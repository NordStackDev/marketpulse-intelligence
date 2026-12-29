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
