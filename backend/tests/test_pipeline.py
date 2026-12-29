import os
from pathlib import Path
from uuid import UUID, uuid4

import httpx
import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg import sql
from psycopg.conninfo import make_conninfo

from backend.app.collect import CsvProvider, collect
from backend.app.main import app, settings

ROOT = Path(__file__).resolve().parents[2]
CSV = Path(__file__).with_name("sample.csv")
ORG = UUID("00000000-0000-4000-8000-000000000002")
USER = UUID("00000000-0000-4000-8000-000000000001")


@pytest.fixture
def database(monkeypatch):
    admin = os.getenv("TEST_DATABASE_URL")
    if not admin:
        pytest.skip("Set TEST_DATABASE_URL to a disposable local PostgreSQL cluster")
    name = "mpai_test_" + uuid4().hex
    target = make_conninfo(admin, dbname=name)
    with psycopg.connect(admin, autocommit=True) as db:
        db.execute(sql.SQL("create database {}").format(sql.Identifier(name)))
        try:
            with psycopg.connect(target) as setup:
                for file in [
                    ROOT / "scripts/local-auth.sql",
                    *sorted((ROOT / "supabase/migrations").glob("*.sql")),
                    ROOT / "supabase/seed.sql",
                    ROOT / "scripts/local-workspace.sql",
                ]:
                    setup.execute(file.read_text(encoding="utf-8"))
            for key, value in {
                "database_url": target,
                "organization_id": ORG,
                "local_user_id": USER,
                "supabase_url": "",
                "country": "DK",
                "currency": "DKK",
                "rental_days": 3,
                "pickup_horizon": 30,
            }.items():
                monkeypatch.setattr(settings, key, value)
            yield target
        finally:
            db.execute(sql.SQL("drop database {}").format(sql.Identifier(name)))


def test_csv_dashboard_and_rls(database, tmp_path):
    api = TestClient(app)
    overview = "/api/v1/dashboard/overview"
    assert api.get(overview).json()["rows"] == []
    assert collect(CsvProvider(CSV), ORG) == 210
    assert collect(CsvProvider(CSV), ORG) == 0
    params = {"location": "Copenhagen Airport", "category": "Economy", "range": 7}
    data = api.get(overview, params=params).json()
    assert data["mean"] == 1281 and data["availability"] == 80
    assert len(data["series"]) == 7 and len(data["rows"]) == 5
    assert data["rows"][1]["price"] is None
    assert data["rows"][3]["difference"] == -81
    params["competitor"] = "Hertz"
    assert api.get(overview, params=params).json()["mean"] == 1200
    page = api.get(
        "/api/v1/prices/history", params={**params, "limit": 1, "offset": 1}
    ).json()
    assert page["items"][0]["total"] == "1175.00"
    assert api.get(overview, params={"range": 0}).status_code == 422
    assert (
        api.get(
            overview,
            params={
                **params,
                "location": "Billund Airport",
                "product": data["product"],
            },
        ).status_code
        == 422
    )

    # A conflict after a valid new quote rolls back the complete file.
    bad = tmp_path / "conflict.csv"
    header, row = CSV.read_text().splitlines()[:2]
    bad.write_text(
        "\n".join(
            [
                header,
                row.replace("10:00:00", "10:01:00", 1),
                row.replace(",1100,", ",999,"),
            ]
        )
    )
    with pytest.raises(ValueError, match="Conflicting"):
        collect(CsvProvider(bad), ORG)
    other = uuid4()
    with psycopg.connect(database) as db:
        assert (
            db.execute("select count(*) from price_observations").fetchone()[0] == 210
        )
        assert (
            db.execute(
                "select count(*) from collection_runs where status='failed'"
            ).fetchone()[0]
            == 1
        )
        db.execute("insert into organizations(id,name) values(%s,'Other')", (other,))
        db.execute(
            "insert into data_sources(organization_id,name) values(%s,'csv')", (other,)
        )
    assert collect(CsvProvider(CSV), other) == 210
    runs = api.get("/api/v1/data-sources/runs").json()
    assert [r["inserted"] for r in runs] == [0, 0, 210]
    assert runs[0]["status"] == "failed"
    assert (
        api.get(overview, headers={"X-Organization-ID": str(other)}).status_code == 403
    )
    assert [r["id"] for r in api.get("/api/v1/organizations").json()] == [str(ORG)]
    with psycopg.connect(database) as db:
        db.execute("set local role authenticated")
        db.execute("select set_config('request.jwt.claim.sub',%s,true)", (str(USER),))
        assert db.execute(
            "select distinct organization_id from price_observations"
        ).fetchall() == [(ORG,)]
        assert db.execute(
            "select distinct organization_id from rental_products"
        ).fetchall() == [(ORG,)]
        with pytest.raises(psycopg.errors.InsufficientPrivilege), db.transaction():
            db.execute("delete from price_observations where false")


def test_token_to_membership(database, monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "https://example.invalid")
    monkeypatch.setattr(settings, "supabase_publishable_key", "test")

    def verify(url, headers, timeout):
        assert url == "https://example.invalid/auth/v1/user"
        assert headers["apikey"] == "test"
        assert headers["Authorization"] == "Bearer test"
        return httpx.Response(
            200, json={"id": str(USER)}, request=httpx.Request("GET", url)
        )

    monkeypatch.setattr(httpx, "get", verify)
    client = TestClient(app)
    assert client.get("/api/v1/organizations").status_code == 401
    assert client.get(
        "/api/v1/organizations", headers={"Authorization": "Bearer test"}
    ).json()[0]["id"] == str(ORG)


def test_admin_workflow(database):
    client = TestClient(app)
    path = "/api/v1/data-sources/csv"
    headers = {"X-Organization-ID": str(ORG), "Content-Type": "text/csv"}

    def send(text, action="preview"):
        return client.post(path + "/" + action, headers=headers, content=text)

    raw = CSV.read_bytes()
    assert client.get(path, headers=headers).json()[
        "columns"
    ] == CSV.read_text().splitlines()[0].split(",")
    assert send(raw).json()["new"] == 210
    assert client.get("/api/v1/data-sources/runs").json() == []
    assert client.get("/api/v1/dashboard/overview").json()["rows"] == []
    assert send(raw, "commit?expected=1").status_code == 409
    assert send(raw, "commit?expected=210").json() == {"inserted": 210, "duplicates": 0}
    assert send(raw, "commit?expected=210").status_code == 409
    assert send(raw).json()["duplicates"] == 210
    assert client.get("/api/v1/dashboard/overview").json()["mean"] == 1461
    assert len(client.get("/api/v1/data-sources/runs").json()) == 1
    assert send(raw.replace(b",1100,", b",1234,", 1)).json()["invalid"] == 1
    with psycopg.connect(database) as db:
        assert (
            db.execute("select initiated_by from collection_runs").fetchone()[0] == USER
        )


def test_invalid_and_forbidden_imports(database):
    client = TestClient(app)
    path = "/api/v1/data-sources/csv/"
    headers = {"X-Organization-ID": str(ORG), "Content-Type": "text/csv"}
    header, row = CSV.read_text().splitlines()[:2]
    content = "\n".join(
        [
            header,
            row,
            row,
            row.replace("1100", "1111"),
            row.replace("Hertz", "Invalid"),
            row.replace("1100", "-1"),
        ]
    )
    result = client.post(path + "preview", headers=headers, content=content).json()
    assert (result["new"], result["duplicates"], result["invalid"]) == (1, 1, 3)
    assert [issue["line"] for issue in result["issues"]] == [4, 5, 6]
    assert (
        client.post(
            path + "commit?expected=1", headers=headers, content=content
        ).status_code
        == 409
    )
    assert client.get("/api/v1/data-sources/runs").json() == []
    for data, code in [
        (b"", 422),
        (b"\xff", 422),
        (b"x" * 1048577, 413),
        ((header + "\n" + (row + "\n") * 2001).encode(), 422),
    ]:
        assert (
            client.post(path + "preview", headers=headers, content=data).status_code
            == code
        )
    assert (
        client.post(
            path + "preview",
            headers={"Content-Type": "text/csv", "X-Organization-ID": str(uuid4())},
            content=content,
        ).status_code
        == 403
    )
    with psycopg.connect(database) as db:
        db.execute(
            "update organization_members set member_role='viewer' where user_id=%s",
            (USER,),
        )
    for action in ["preview", "commit?expected=1"]:
        assert (
            client.post(path + action, headers=headers, content=content).status_code
            == 403
        )
    with psycopg.connect(database) as db:
        db.execute("set local role authenticated")
        db.execute(
            "select set_config('request.jwt.claim.sub',%s,true), set_config('app.org',%s,true)",
            (str(USER), str(ORG)),
        )
        with pytest.raises(psycopg.errors.InsufficientPrivilege), db.transaction():
            db.execute(
                "insert into collection_runs(organization_id,source,status,initiated_by) values(%s,'csv','running',auth.uid())",
                (ORG,),
            )


def test_manual_competitor_workflow(database):
    api = TestClient(app)
    headers = {"X-Organization-ID": str(ORG)}
    assert len(api.get("/api/v1/competitors").json()["profiles"]) == 5
    assert api.get("/api/v1/prices/options", headers=headers).status_code == 200
    offer = next(CsvProvider(CSV).observations()).model_dump(mode="json")

    def save(**fields):
        return api.post("/api/v1/prices", json=offer | fields, headers=headers)

    first = save()
    assert first.status_code == 201
    assert save().status_code == 409
    assert save(total=222).status_code == 409
    assert save(competitor="invalid").status_code == 422
    assert save(total=-1).status_code == 422
    assert save(competitor="Avis", total=1000).status_code == 201
    assert save(competitor="Sixt", total=None, status="unavailable").status_code == 201
    assert save(observed_at="2026-12-24T09:00:00Z", total=1150).status_code == 201
    assert save(observed_at="2026-12-24T11:00:00Z", total=1210).status_code == 201
    assert save(insurance="Other").json()["product"] != first.json()["product"]
    data = api.get("/api/v1/competitors", params=first.json()).json()
    assert data["terms"]["insurance"] == "Standard"
    profile = next(p for p in data["profiles"] if p["name"] == "Hertz")
    assert len(profile["days"]) == 2 and profile["change_pct"] == 10
    assert profile["days"][0]["gap"] == 100 and profile["days"][0]["peers"] == 1
    assert profile["days"][1]["peer_mean"] is None
    assert profile["mean"] == 1155
    runs = api.get("/api/v1/data-sources/runs").json()
    assert len(runs) == 6 and all(run["source"] == "manual" for run in runs)
    with psycopg.connect(database) as db:
        db.execute(
            "update organization_members set member_role='viewer' where user_id=%s",
            (USER,),
        )
    assert save(competitor="Budget").status_code == 403
    assert api.get("/api/v1/competitors").status_code == 200
    assert (
        api.get(
            "/api/v1/competitors", headers={"X-Organization-ID": str(uuid4())}
        ).status_code
        == 403
    )


def test_feed_schedule(database):
    from backend.app.feeds import Feed, run

    api = TestClient(app)
    feeds = "/api/v1/data-sources/feeds"
    headers = {"X-Organization-ID": str(ORG)}
    schedule = {"enabled": True, "hour_utc": 0}
    calls = []

    def provider(request):
        calls.append(request)
        return httpx.Response(
            200,
            headers={"content-type": "text/csv"},
            stream=httpx.ByteStream(
                CSV.read_bytes().replace(b"2026-", b"2020-").replace(b"2027-", b"2021-")
            ),
        )

    feed = Feed(
        organization=ORG,
        name="feed-dk",
        url="https://example.invalid/prices",
        token="private",
    )
    with httpx.Client(transport=httpx.MockTransport(provider)) as client:
        assert run(feed, client, register=True) == "registered"
        assert run(feed, client) == "idle"
        assert api.get(feeds).json() == [
            {"name": feed.name, "hour_utc": 6, "enabled": False}
        ]
        path = feeds + "/" + feed.name
        assert (
            api.post(
                path, json=schedule, headers={"X-Organization-ID": str(uuid4())}
            ).status_code
            == 403
        )
        assert (
            api.post(feeds + "/csv", json=schedule, headers=headers).status_code == 403
        )
        assert api.post(path, json=schedule, headers=headers).status_code == 200
        assert run(feed, client) == "completed"
        assert run(feed, client) == "idle"
        assert len(calls) == 1 and calls[0].headers["authorization"] == "Bearer private"
        assert api.get("/api/v1/data-sources/runs").json()[0]["inserted"] == 210
        data = api.get("/api/v1/dashboard/overview").json()["daily"]
        assert data[-1]["available"] == 4 and data[-1]["matched"] > 0
        with psycopg.connect(database) as db:
            db.execute("update organization_members set member_role='viewer'")
        assert api.post(path, json=schedule, headers=headers).status_code == 403


def test_feed_failure(database):
    from backend.app.feeds import Feed, run

    feed = Feed(
        organization=ORG, name="feed-bad", url="https://example.invalid/?key=secret"
    )
    with httpx.Client(
        transport=httpx.MockTransport(lambda r: httpx.Response(403, text="secret"))
    ) as client:
        run(feed, client, register=True)
        with psycopg.connect(database) as db:
            db.execute(
                "update data_sources set enabled=true,hour_utc=0 where name='feed-bad'"
            )
        assert run(feed, client) == "failed"
        result = TestClient(app).get("/api/v1/data-sources/runs")
        assert (
            result.json()[0]["issue"] == "Provider HTTP 403"
            and "secret" not in result.text
        )


def test_rental_days(database):
    from datetime import date, timedelta

    from backend.app.rentals import COLUMNS

    api = TestClient(app)
    url = "/api/v1/rentals"
    today = date.fromisoformat(api.get(url).json()["today"])
    header = ",".join(COLUMNS)
    rows = [header]
    for i in range(-56, 7):
        day = today + timedelta(days=i)
        snapshot = min(day + timedelta(days=1), today)
        rows.append(
            f"{snapshot},{day},Billund Airport,SUV,{day.weekday() + 1 if i < 0 else 2},11,10"
        )

    def send(lines, commit=True, org=ORG):
        return api.post(
            url + "/import",
            params={"commit": commit},
            headers={"X-Organization-ID": str(org), "Content-Type": "text/csv"},
            content="\n".join(lines),
        )

    assert send(rows, False).json()["new"] == 63
    assert api.get(url).json()["classes"] == []
    assert send([*rows, "bad"]).status_code == 422
    assert send(rows, org=uuid4()).status_code == 403
    assert send(rows).json()["new"] == 63
    assert send(rows).json()["duplicates"] == 63
    assert send([header, rows[-1].replace(",11,10", ",11,12")]).status_code == 409
    report = api.get(url).json()["classes"][0]
    assert report["actual"] == 112 and report["booked"] == 14
    assert report["shortage_days"] == 7 and report["upcoming"][0]["balance"] == -1
    assert report["outlook"]["pickups"] == 28 and report["outlook"]["mae"] == 0
    assert (
        send([header, rows[1].replace(rows[1].split(",")[0], str(today))]).json()["new"]
        == 1
    )
    assert api.get(url).json()["classes"][0]["outlook"] is None
    with psycopg.connect(database) as db:
        db.execute("update organization_members set member_role='viewer'")
    assert send(rows).status_code == 403
    assert api.get(url).json()["classes"][0]["booked"] == 14
    with psycopg.connect(database) as db:
        db.execute("set local role authenticated")
        assert db.execute("select count(*) from rental_days").fetchone()[0] == 0


def test_avis_sandbox(capsys):
    from backend.app.avis import check

    def handler(request):
        assert request.url.host == "stage.abgapiservices.com"
        if request.url.path == "/oauth/token/v1":
            assert request.headers["client_secret"] == "private"
            return httpx.Response(200, json={"access_token": "sensitive"})
        assert request.url.params["country_code"] == "DK"
        assert "client_secret" not in request.headers
        assert request.headers["authorization"] == "Bearer sensitive"
        return httpx.Response(200, json={"locations": []})

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        check(client, "id", "private")
    output = capsys.readouterr().out
    assert "Billund" in output and "Copenhagen" in output and "sensitive" not in output


def test_integration_access(database, monkeypatch):
    from pydantic import SecretStr

    from backend.app.integrations import statistics_cache

    api = TestClient(app)
    url = "/api/v1/integrations"
    headers = {"X-Organization-ID": str(ORG)}
    monkeypatch.setattr(settings, "hq_encoded_token", SecretStr("private"))
    monkeypatch.setattr(settings, "hq_region", "europe")
    monkeypatch.setattr(settings, "avis_sandbox_client_id", "")
    monkeypatch.setattr(statistics_cache, "sync", lambda: None)
    monkeypatch.setattr(statistics_cache, "snapshot", None)
    assert api.get(url + "/airports", headers=headers).status_code == 503
    assert (
        api.get(
            url + "/airports", headers={"X-Organization-ID": str(uuid4())}
        ).status_code
        == 403
    )
    assert api.get(url, headers=headers).json() == {"hq": True, "avis": False}
    assert api.post(url + "/avis/check", headers=headers).status_code == 409

    def locations(client, path, headers):
        assert path == "https://api-europe.hqrentals.app/api-europe/fleets/locations"
        assert headers["Authorization"] == "Basic private"
        return httpx.Response(
            200,
            request=httpx.Request("GET", path),
            json={"fleets_locations": [{"name": "private"}]},
        )

    monkeypatch.setattr(httpx.Client, "get", locations)
    result = api.post(url + "/hq/check", headers=headers)
    assert result.status_code == 200 and "private" not in result.text
    monkeypatch.setattr(settings, "organization_id", uuid4())
    assert api.post(url + "/hq/check", headers=headers).status_code == 409
    with psycopg.connect(database) as db:
        db.execute("update organization_members set member_role='viewer'")
    assert api.post(url + "/hq/check", headers=headers).status_code == 403


def test_travel_access(database):
    api = TestClient(app)
    url = "/api/v1/integrations/travel"
    assert api.get(url, headers={"X-Organization-ID": str(uuid4())}).status_code == 403
    data = api.get(url, headers={"X-Organization-ID": str(ORG)}).json()
    assert data["holidays"] and data["TURIST2"]["status"] == "loading"
