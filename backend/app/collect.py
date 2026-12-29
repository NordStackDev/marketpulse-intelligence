"""Trusted operator CLI for atomic imports."""

import argparse
import csv
import json
from collections.abc import Iterator
from pathlib import Path
from typing import Protocol
from uuid import UUID

import psycopg

from .config import settings
from .schemas import Observation


class Provider(Protocol):
    source: str

    def observations(self) -> Iterator[Observation]: ...


class CsvProvider:
    source = "csv"

    def __init__(self, path: Path):
        self.path = path

    def observations(self):
        with self.path.open(encoding="utf-8-sig", newline="") as stream:
            reader = csv.DictReader(stream)
            fields = reader.fieldnames or []
            if len(fields) != len(Observation.model_fields) or set(fields) != set(
                Observation.model_fields
            ):
                raise ValueError("CSV headers must match sample.csv")
            for row in reader:
                if None in row or None in row.values():
                    raise ValueError(
                        f"Incorrect column count at line {reader.line_num}"
                    )
                row["total"] = row["total"].strip() or None
                try:
                    yield Observation.model_validate(row)
                except ValueError as exc:
                    raise ValueError(
                        f"Invalid observation at line {reader.line_num}: {exc}"
                    ) from exc
            if reader.line_num < 2:
                raise ValueError("No observations")


def insert(db, org: UUID, run: UUID, item: Observation) -> int:
    terms = (
        org,
        settings.country,
        item.location,
        item.return_location,
        item.category,
        item.pickup,
        item.dropoff,
        item.currency,
        item.taxes_included,
        item.fees_included,
        item.insurance,
        item.mileage,
        item.cancellation,
    )
    # Column names come exclusively from the schema, never from CSV input.
    columns = "organization_id,country,location,return_location,category,pickup,dropoff,currency,taxes_included,fees_included,insurance,mileage,cancellation"
    params = ",".join(["%s"] * len(terms))
    product = db.execute(
        f"insert into rental_products ({columns}) values ({params}) on conflict do nothing returning id",
        terms,
    ).fetchone()
    if not product:
        product = db.execute(
            f"select id from rental_products where ({columns})=({params})", terms
        ).fetchone()
    key = (org, product[0], item.competitor, item.observed_at)
    inserted = db.execute(
        """insert into price_observations
    (organization_id,product_id,competitor,observed_at,run_id,total,status)
    values (%s,%s,%s,%s,%s,%s,%s) on conflict do nothing""",
        (*key, run, item.total, item.status),
    ).rowcount
    if not inserted:
        existing = db.execute(
            """select total,status from price_observations where
        (organization_id,product_id,competitor,observed_at)=(%s,%s,%s,%s)""",
            key,
        ).fetchone()
        if existing != (item.total, item.status):
            raise ValueError(
                "Conflicting observation for the same product, competitor and timestamp"
            )
    return inserted


def collect(provider: Provider, org: UUID) -> int:
    with psycopg.connect(settings.database_url, autocommit=True) as db:
        run = db.execute(
            """insert into collection_runs(organization_id,source,status)
        values (%s,%s,'running') returning id""",
            (org, provider.source),
        ).fetchone()[0]
        finish = """update collection_runs set status=%s,inserted=%s,finished_at=clock_timestamp()
        where organization_id=%s and id=%s"""
        try:
            with db.transaction():
                count = sum(
                    insert(db, org, run, item) for item in provider.observations()
                )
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
