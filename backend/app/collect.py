"""Trusted operator CLI for atomic imports."""

import argparse
import json
from collections.abc import Iterator
from itertools import batched
from pathlib import Path
from typing import Protocol
from uuid import UUID

import psycopg
from psycopg.rows import dict_row

from .config import settings
from .ingestion import inspect_batch, read_csv, write_batch
from .schemas import CsvIssue, Observation


class InvalidCsv(ValueError):
    pass


class Provider(Protocol):
    source: str

    def observations(self) -> Iterator[Observation]: ...


class CsvProvider:
    source = "csv"

    def __init__(self, path: Path):
        self.path = path

    def observations(self):
        with self.path.open(encoding="utf-8-sig", newline="") as stream:
            for line, offer in read_csv(stream):
                if isinstance(offer, CsvIssue):
                    raise InvalidCsv(f"Line {line}: {offer.message}")
                yield offer


def collect(provider: Provider, org: UUID) -> int:
    with psycopg.connect(
        settings.database_url, autocommit=True, row_factory=dict_row
    ) as db:
        run = db.execute(
            """insert into collection_runs(organization_id,source,status)
        values (%s,%s,'running') returning id""",
            (org, provider.source),
        ).fetchone()["id"]
        finish = """update collection_runs set status=%s,inserted=%s,finished_at=clock_timestamp()
        where organization_id=%s and id=%s"""
        try:
            with db.transaction():
                count = 0
                for rows in batched(enumerate(provider.observations(), start=2), 2000):
                    batch = inspect_batch(db, org, rows)
                    count += write_batch(db, org, run, batch)
                db.execute(finish, ("completed", count, org, run))
        except Exception:
            db.execute(finish, ("failed", 0, org, run))
            print(json.dumps({"run": str(run), "status": "failed"}))
            raise
        return count


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("file", type=Path)
    args = parser.parse_args()
    if not settings.organization_id or not settings.database_url:
        parser.error("Set ORGANIZATION_ID and DATABASE_URL")
    print(
        json.dumps(
            {"inserted": collect(CsvProvider(args.file), settings.organization_id)}
        )
    )
