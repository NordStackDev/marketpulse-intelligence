import json
import logging
from typing import Annotated
from uuid import UUID

import httpx
import psycopg
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from psycopg.rows import dict_row

from .config import settings
from .repository import history, overview
from .schemas import (
    CollectionRun,
    Filters,
    History,
    HistoryPage,
    Organization,
    Overview,
)

app = FastAPI(title="MarketPulse AI", version="1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.web_origin],
    allow_headers=["Authorization", "X-Organization-ID"],
)
log = logging.getLogger("uvicorn.error")


@app.middleware("http")
async def access_log(request: Request, call_next):
    response = await call_next(request)
    log.info(json.dumps({"path": request.url.path, "status": response.status_code}))
    return response


@app.exception_handler(psycopg.Error)
async def unavailable(request: Request, error: psycopg.Error):
    log.error(json.dumps({"event": "database_error", "code": error.sqlstate}))
    return JSONResponse({"detail": "Database unavailable"}, 503)


def identity(authorization: str | None = Header(None)) -> UUID:
    if settings.local_user_id and not settings.supabase_url and not authorization:
        return settings.local_user_id
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Bearer token required")
    if not settings.supabase_url or not settings.supabase_publishable_key:
        raise HTTPException(503, "Auth unavailable")
    try:
        response = httpx.get(
            settings.supabase_url.rstrip("/") + "/auth/v1/user",
            headers={
                "apikey": settings.supabase_publishable_key,
                "Authorization": authorization,
            },
            timeout=5,
        )
        if response.status_code in (401, 403):
            raise HTTPException(401, "Invalid token")
        response.raise_for_status()
        return UUID(response.json()["id"])
    except (httpx.HTTPError, ValueError, KeyError) as exc:
        raise HTTPException(503, "Auth unavailable") from exc


def connection(user: Annotated[UUID, Depends(identity)]):
    if not settings.database_url:
        raise HTTPException(503, "Database not configured")
    with psycopg.connect(
        settings.database_url,
        row_factory=dict_row,
        connect_timeout=4,
        prepare_threshold=None,
    ) as db:
        db.execute("set transaction isolation level repeatable read, read only")
        db.execute("set local role authenticated")
        db.execute("select set_config('request.jwt.claim.sub',%s,true)", (str(user),))
        yield db


@app.get("/api/v1/organizations")
def organizations(
    db: Annotated[psycopg.Connection, Depends(connection)],
) -> list[Organization]:
    return db.execute("select id,name from organizations order by name,id").fetchall()


def tenant(
    db: Annotated[psycopg.Connection, Depends(connection)],
    x_organization_id: Annotated[UUID | None, Header()] = None,
):
    org = x_organization_id or settings.organization_id
    if not org:
        raise HTTPException(400, "Organization required")
    db.execute("select set_config('app.org',%s,true)", (str(org),))
    if not db.execute(
        "select 1 from organization_members where organization_id=%s and user_id=auth.uid()",
        (org,),
    ).fetchone():
        raise HTTPException(403, "Membership required")
    return db


@app.get("/api/v1/health")
def health():
    return {"status": "ok"}


@app.get("/api/v1/dashboard/overview")
def dashboard(
    filters: Annotated[Filters, Query()],
    db: Annotated[psycopg.Connection, Depends(tenant)],
) -> Overview:
    return overview(db, filters)


@app.get("/api/v1/prices/history")
def prices(
    filters: Annotated[History, Query()],
    db: Annotated[psycopg.Connection, Depends(tenant)],
) -> HistoryPage:
    return history(db, filters)


@app.get("/api/v1/data-sources/runs")
def runs(
    db: Annotated[psycopg.Connection, Depends(tenant)],
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[CollectionRun]:
    return db.execute(
        """select id,source,status,started_at,finished_at,inserted from collection_runs
        where organization_id=current_setting('app.org')::uuid
        order by started_at desc,id limit %s offset %s""",
        (limit, offset),
    ).fetchall()
