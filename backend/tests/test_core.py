from datetime import UTC, datetime, timedelta
from decimal import Decimal
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app.analytics import change, moving_average, statistics
from backend.app.collect import CsvProvider
from backend.app.forecasting import Persistence
from backend.app.main import app, settings
from backend.app.schemas import Observation


def test_metrics():
    stats = statistics([Decimal(10), Decimal(30)])
    assert stats == {
        "mean": 20,
        "median": 20,
        "minimum": 10,
        "maximum": 30,
        "deviation": 10,
        "volatility": 50,
    }
    assert statistics([])["mean"] is None
    assert statistics([Decimal(0)])["volatility"] is None
    assert change(12, 10) == 20 and change(1, 0) is None
    assert moving_average([1, 2, 4], 2) == 3
    assert moving_average([None, 1], 2) is None
    assert moving_average([1]) is None


def test_cutoff():
    now = datetime.now(UTC)
    tomorrow = now + timedelta(days=1)
    model = Persistence()
    assert (
        model.predict([(now, Decimal(50)), (tomorrow, Decimal(60))], now, tomorrow)
        == 50
    )
    assert model.predict([], now, tomorrow) is None


@pytest.mark.parametrize(
    "patch",
    [
        {"total": "-1"},
        {"total": "1.001"},
        {"status": "failed"},
        {"observed_at": "2026-12-23T12:00:00"},
        {"currency": "EUR"},
        {"dropoff": "2027-01-08T10:00Z"},
    ],
)
def test_bad_row(patch, monkeypatch):
    for key, value in {
        "currency": "DKK",
        "rental_days": 3,
        "pickup_horizon": 30,
    }.items():
        monkeypatch.setattr(settings, key, value)
    row = next(CsvProvider(Path(__file__).with_name("sample.csv")).observations())
    with pytest.raises(ValueError):
        Observation.model_validate(row.model_dump() | patch)


def test_auth_required(monkeypatch):
    monkeypatch.setattr(settings, "local_user_id", None)
    client = TestClient(app)
    assert client.get("/api/v1/health").json() == {"status": "ok"}
    assert client.get("/api/v1/organizations").status_code == 401
    assert client.get("/openapi.json").status_code == 200


def test_matched_market_change():
    from backend.app.analytics import summarize

    def quote(day, name, price):
        return {
            "day": datetime(2025, 1, day).date(),
            "competitor": name,
            "total": Decimal(price) if price else None,
            "status": "available" if price else "unknown",
        }

    daily = summarize(
        [
            quote(1, "A", 100),
            quote(1, "B", 200),
            quote(2, "A", 110),
            quote(2, "B", None),
            quote(3, "B", 220),
        ]
    )["daily"]
    assert daily[0]["median"] == 150 and daily[0]["matched_change"] is None
    assert daily[1]["matched_change"] == 10 and daily[1]["incomplete"] == 1
    assert daily[2]["matched"] == 0 and daily[2]["matched_change"] is None


def test_feed_json():
    from backend.app.feeds import Feed, observations

    row = next(CsvProvider(Path(__file__).with_name("sample.csv")).observations())
    sample = row.model_dump_json().replace("2026-", "2020-").replace("2027-", "2021-")
    assert (
        next(iter(observations("[" + sample + "]", "application/json")))[1].total
        == row.total
    )
    with pytest.raises(ValueError):
        list(observations("[]", "application/json"))
    with pytest.raises(ValueError):
        Feed(
            organization="00000000-0000-4000-8000-000000000002",
            name="feed-dk",
            url="http://example.invalid",
        )


def test_airport_cache(monkeypatch):
    import httpx

    from backend.app.integrations import Statistics

    calls = []

    def download(client, path, params):
        calls.append(path)
        annual = "FLYV31" in path
        columns = "PASSAGER" if annual else "TRANSPORT;FLYVNING"
        labels = "Arrivals" if annual else "Total;Total"
        quarter = "" if annual else "K3"
        lines = [f"LUFTHAVN;{columns};TID;INDHOLD"]
        for airport in ("K\u00f8benhavn", "Billund"):
            lines.extend(
                [
                    f"{airport};{labels};2024{quarter};10",
                    f"{airport};{labels};2025{quarter};12",
                ]
            )
        if len(calls) > 2:
            lines.pop()
        return httpx.Response(
            200, request=httpx.Request("GET", path), text="\n".join(lines)
        )

    monkeypatch.setattr(httpx.Client, "get", download)
    cache = Statistics()
    cache.sync()
    cache.sync()
    assert len(calls) == 2 and not cache.failed
    assert cache.snapshot["arrivals"][0]["CPH_change"] is None
    assert cache.snapshot["departures"][1]["period"] == "2025 Q3"
    assert cache.snapshot["departures"][1]["BLL_change"] == 20
    cache.retry_at = None
    cache.sync()
    assert cache.failed and cache.snapshot["arrivals"][1]["CPH"] == 12000


def test_monthly_tourism():
    from backend.app.analytics import monthly_series

    values = {
        "2025-11": {"capital": 60, "south": 70},
        "2025-12": {"capital": 1, "south": 5},
        "2026-11": {"capital": 90, "south": 63},
        "2026-12": {"capital": 0, "south": 0},
    }
    points = monthly_series(values, datetime(2027, 1, 1).date())
    assert points[-1] == {
        "period": "2026-11",
        "capital": 90,
        "south": 63,
        "capital_change": 50,
        "south_change": -10,
    }
    assert points[0]["south_change"] is None


def test_weather_series():
    from backend.app.analytics import noon_forecast

    now = datetime(2026, 12, 31, 13, tzinfo=UTC)
    series = [
        {"time": t, "data": {"instant": {"details": {"air_temperature": 0}}}}
        for t in ("2026-12-31T12:00Z", "2027-01-01T06:00Z", "2027-01-01T12:00Z")
    ]
    assert noon_forecast(series, now) == [
        {"time": datetime(2027, 1, 1, 12, tzinfo=UTC), "temperature": 0}
    ]
    with pytest.raises(ValueError):
        noon_forecast([], now)


def test_danish_year_boundary():
    from backend.app.travel import travel_report

    result = travel_report(datetime(2026, 12, 31, 23, 30, tzinfo=UTC))
    assert result["holidays"][0]["date"].isoformat() == "2027-01-01"
    assert len(result["holidays"]) == 10


def test_rental_fleet_mix():
    import httpx

    from backend.app.travel import rental_fleet

    def reply(request):
        assert request.url.params["ANVENDELSE"] == "20105"
        lines = ["ANVENDELSE;EGEN;TID;INDHOLD"]
        counts = {"0000": 105, "0600": 10, "901": 20, "1001": 30, "1701": 40}
        lines += [f"20105;{code};2026;{n}" for code, n in {**counts, "2005": 5}.items()]
        # This year misses cars, so the source contradicts itself.
        lines += ["20105;0000;2025;900", "20105;0600;2025;10"]
        return httpx.Response(200, text="\n".join(lines))

    with httpx.Client(transport=httpx.MockTransport(reply)) as client:
        assert rental_fleet(client) == [
            {
                "year": 2026,
                "total": 100,
                "small": 30,
                "medium": 30,
                "large": 0,
                "heavy": 40,
            }
        ]


def test_fleet_mix_rejects_empty_years():
    from backend.app.analytics import fleet_mix

    with pytest.raises(ValueError):
        fleet_mix({})
    with pytest.raises(ValueError):
        fleet_mix({2026: {1000: 0}})
