"""Pull operator-approved daily snapshots. Never accept URLs from browser requests."""

import argparse
import csv
import json
import time
from datetime import UTC, datetime
from decimal import Decimal
from io import StringIO
from pathlib import Path
from uuid import UUID

import httpx
import psycopg
from psycopg.rows import dict_row
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    SecretStr,
    ValidationError,
    model_validator,
)

from .config import settings
from .ingestion import MAX_BYTES, MAX_ROWS, inspect_batch, read_csv, write_batch
from .schemas import CsvIssue, Observation


class Feed(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)
    organization: UUID
    name: str = Field(pattern=r"^feed-[a-z0-9-]{1,48}$")
    url: SecretStr
    token: SecretStr | None = None

    @model_validator(mode="after")
    def check_url(self):
        url = httpx.URL(self.url.get_secret_value())
        if url.scheme != "https" or not url.host or url.userinfo or url.fragment:
            raise ValueError("Use HTTPS without embedded credentials or fragments")
        return self


def download(feed, client):
    headers = {"Accept": "text/csv, application/json", "Accept-Encoding": "identity"}
    if feed.token:
        headers["Authorization"] = "Bearer " + feed.token.get_secret_value()
    with client.stream(
        "GET", feed.url.get_secret_value(), headers=headers, follow_redirects=False
    ) as response:
        response.raise_for_status()
        if (
            response.status_code != 200
            or response.headers.get("content-encoding", "identity") != "identity"
        ):
            raise ValueError("Expected complete uncompressed snapshot")
        data = bytearray()
        for chunk in response.iter_raw():
            if len(data) + len(chunk) > MAX_BYTES:
                raise ValueError("Snapshot too large")
            data.extend(chunk)
        return data.decode("utf-8-sig"), response.headers.get("content-type", "").split(
            ";"
        )[0].strip().lower()


def observations(text, kind):
    if kind == "text/csv":
        rows = read_csv(StringIO(text, newline=""))
    elif kind == "application/json":
        data = json.loads(text, parse_float=Decimal)
        if not isinstance(data, list) or not data:
            raise ValueError("Expected an array of observations")
        rows = (
            (index, Observation.model_validate(item))
            for index, item in enumerate(data, 1)
        )
    else:
        raise ValueError("Unsupported format")
    now = datetime.now(UTC)
    for line, offer in rows:
        if isinstance(offer, Observation) and offer.observed_at > now:
            offer = CsvIssue(line=line, message="Future observation")
        yield line, offer


def run(feed, client, *, register=False):
    org = feed.organization
    if org != settings.organization_id:
        raise ValueError("Organization mismatch")
    with psycopg.connect(
        settings.database_url,
        row_factory=dict_row,
        connect_timeout=8,
        prepare_threshold=None,
    ) as db:
        if register:
            db.execute(
                """insert into data_sources(organization_id,name,hour_utc)
                values (%s,%s,6) on conflict do nothing""",
                (org, feed.name),
            )
            return "registered"
        # Claim today's slot and commit the outcome together. A lost worker
        # rolls back the claim so a subsequent tick can safely try again.
        claim = db.execute(
            """insert into collection_runs(organization_id,source,status,scheduled_for)
            select organization_id,name,'running',(now() at time zone 'UTC')::date
            from data_sources where organization_id=%s and name=%s and enabled
            and hour_utc<=extract(hour from now() at time zone 'UTC')
            on conflict do nothing returning id""",
            (org, feed.name),
        ).fetchone()
        if not claim:
            return "idle"
        run_id = claim["id"]
        inserted = duplicates = 0
        issue = None
        try:
            with db.transaction():
                batch = inspect_batch(
                    db, org, observations(*download(feed, client)), limit=MAX_ROWS
                )
                duplicates = batch.preview.duplicates
                if batch.preview.invalid:
                    issue = f"Invalid or conflicting record at line {batch.preview.issues[0].line}"
                else:
                    inserted = write_batch(db, org, run_id, batch)
        except httpx.HTTPStatusError as exc:
            issue = f"Provider HTTP {exc.response.status_code}"
        except httpx.HTTPError:
            issue = "Provider connection failed"
        except (ValueError, csv.Error, RecursionError):
            issue = "Check feed format, size and fields"
        except psycopg.Error:
            issue = "Database rejected snapshot"
        status = "failed" if issue else "completed"
        db.execute(
            """update collection_runs set status=%s,finished_at=clock_timestamp(),
            inserted=%s,duplicates=%s,issue=%s where organization_id=%s and id=%s""",
            (status, inserted, duplicates, issue, org, run_id),
        )
        return status


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("config", type=Path)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--register", action="store_true")
    modes.add_argument("--watch", action="store_true")
    args = parser.parse_args()
    try:
        feeds = [
            Feed.model_validate(row)
            for row in json.loads(args.config.read_text(encoding="utf-8-sig"))
        ]
        if (
            not feeds
            or len({f.name for f in feeds}) != len(feeds)
            or any(f.organization != settings.organization_id for f in feeds)
        ):
            raise ValueError()
    except (OSError, ValueError, TypeError, ValidationError, httpx.InvalidURL):
        parser.error("Check private feed configuration and organization")
    with httpx.Client(timeout=20, trust_env=False) as client:
        while True:
            failed = False
            for feed in feeds:
                try:
                    result = run(feed, client, register=args.register)
                except psycopg.Error:
                    result = "database unavailable"
                print(feed.name, result, flush=True)
                failed |= result in ("failed", "database unavailable")
            if not args.watch:
                return int(failed)
            time.sleep(300)


if __name__ == "__main__":
    raise SystemExit(main())
