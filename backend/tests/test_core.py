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
