import csv
import json
import logging
from contextlib import contextmanager
from io import StringIO
from typing import Annotated
from uuid import UUID

import httpx
import psycopg
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from psycopg.rows import dict_row

from .config import settings
from .ingestion import (
    MAX_BYTES,
    MAX_ROWS,
    inspect_batch,
    read_csv,
    references,
    write_batch,
)
from .repository import history, overview
from .schemas import (
    CollectionRun,
    CsvOptions,
    CsvPreview,
    CsvResult,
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
    allow_methods=["GET", "POST"],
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


@contextmanager
def session(user: UUID, *, write: bool = False):
    if not settings.database_url:
        raise HTTPException(503, "Database not configured")
    with psycopg.connect(
        settings.database_url,
        row_factory=dict_row,
        connect_timeout=4,
        prepare_threshold=None,
    ) as db:
        if write:
            db.execute("set transaction isolation level repeatable read")
        else:
            db.execute("set transaction isolation level repeatable read, read only")
        db.execute("set local role authenticated")
        db.execute("select set_config('request.jwt.claim.sub',%s,true)", (str(user),))
        yield db


def connection(user: Annotated[UUID, Depends(identity)]):
    with session(user) as db:
        yield db


@app.get("/api/v1/organizations")
def organizations(
    db: Annotated[psycopg.Connection, Depends(connection)],
) -> list[Organization]:
    return db.execute(
        "select o.id,o.name,m.member_role as role from organizations o join organization_members m on m.organization_id=o.id where m.user_id=auth.uid() order by o.name,o.id"
    ).fetchall()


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


async def csv_content(request: Request) -> str:
    if (
        request.headers.get("content-type", "").split(";")[0].strip().lower()
        != "text/csv"
    ):
        raise HTTPException(415, "Choose a CSV file.")
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > MAX_BYTES:
            raise HTTPException(413, "Split the file into uploads of at most 1 MiB.")
        data.extend(chunk)
    try:
        return data.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(422, "Save the file as UTF-8 CSV.") from exc


@contextmanager
def import_session(user: UUID, org: UUID, *, write: bool = False):
    with session(user, write=write) as db:
        db.execute("select set_config('app.org',%s,true)", (str(org),))
        if not db.execute(
            """select 1 from organization_members
            where organization_id=%s and user_id=auth.uid() and member_role='admin'""",
            (org,),
        ).fetchone():
            raise HTTPException(
                403, "Only organization administrators can import prices."
            )
        if not db.execute(
            "select 1 from data_sources where organization_id=%s and name='csv'", (org,)
        ).fetchone():
            raise HTTPException(
                409, "The CSV source is not configured for this organization."
            )
        yield db


User = Annotated[UUID, Depends(identity)]
Org = Annotated[UUID, Header(alias="X-Organization-ID")]
CsvText = Annotated[str, Depends(csv_content)]
CSV_DOC = {
    "requestBody": {
        "required": True,
        "content": {"text/csv": {"schema": {"type": "string"}}},
    }
}


@app.get("/api/v1/data-sources/csv")
def csv_options(user: User, org: Org) -> CsvOptions:
    with import_session(user, org) as db:
        return CsvOptions(**references(db))


def review(db, org, text):
    try:
        return inspect_batch(
            db, org, read_csv(StringIO(text, newline="")), limit=MAX_ROWS
        )
    except csv.Error as exc:
        raise HTTPException(
            422, "Malformed CSV. Check quotes and column lengths."
        ) from exc
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@app.post("/api/v1/data-sources/csv/preview", openapi_extra=CSV_DOC)
def preview_csv(user: User, org: Org, text: CsvText) -> CsvPreview:
    with import_session(user, org) as db:
        return review(db, org, text).preview


@app.post("/api/v1/data-sources/csv/commit", openapi_extra=CSV_DOC)
def commit_csv(
    user: User,
    org: Org,
    text: CsvText,
    expected: Annotated[int, Query(ge=1, le=MAX_ROWS)],
) -> CsvResult:
    try:
        with import_session(user, org, write=True) as db:
            batch = review(db, org, text)
            if batch.preview.invalid or batch.preview.new != expected:
                raise HTTPException(
                    409, "File or history changed. Preview the file again."
                )
            run = db.execute(
                """insert into collection_runs(organization_id,source,status,initiated_by)
                values (%s,'csv','running',auth.uid()) returning id""",
                (org,),
            ).fetchone()["id"]
            count = write_batch(db, org, run, batch)
            db.execute(
                """update collection_runs set status='completed',inserted=%s,finished_at=clock_timestamp()
                where organization_id=%s and id=%s""",
                (count, org, run),
            )
            return CsvResult(inserted=count, duplicates=batch.preview.duplicates)
    except (
        psycopg.IntegrityError,
        psycopg.errors.SerializationFailure,
        psycopg.errors.DeadlockDetected,
        ValueError,
    ) as exc:
        raise HTTPException(
            409, "Import cancelled. Reload the preview to check for changes."
        ) from exc
