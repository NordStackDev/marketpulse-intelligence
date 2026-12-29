"""Shared validation and set-based matching for CLI and browser imports."""

import csv
from collections.abc import Iterator
from dataclasses import dataclass
from typing import TextIO
from uuid import UUID

from psycopg.types.json import Jsonb
from pydantic import ValidationError

from .config import settings
from .schemas import CsvIssue, CsvPreview, Observation

COLUMNS = tuple(Observation.model_fields)
MAX_ROWS = 2000
MAX_BYTES = 1_048_576
TERMS = (
    "country",
    "location",
    "return_location",
    "category",
    "pickup",
    "dropoff",
    "currency",
    "taxes_included",
    "fees_included",
    "insurance",
    "mileage",
    "cancellation",
)


def read_csv(stream: TextIO) -> Iterator[tuple[int, Observation | CsvIssue]]:
    reader = csv.DictReader(stream, strict=True)
    fields = reader.fieldnames or []
    if len(fields) != len(COLUMNS) or set(fields) != set(COLUMNS):
        raise ValueError(
            "CSV headers must match the template. Use commas between columns."
        )
    found = False
    for row in reader:
        found = True
        line = reader.line_num
        if None in row or None in row.values():
            yield line, CsvIssue(line=line, message="Incorrect number of columns.")
            continue
        row["total"] = row["total"].strip() or None
        try:
            yield line, Observation.model_validate(row)
        except ValidationError as exc:
            err = exc.errors(include_input=False, include_url=False)[0]
            field = ".".join(map(str, err["loc"]))
            yield (
                line,
                CsvIssue(
                    line=line, message=f"{field}: {err['msg']}" if field else err["msg"]
                ),
            )
    if not found:
        raise ValueError("Add at least one observation below the header.")


# Column names come only from the fixed product schema. Cast JSON using PostgreSQL
# types to preserve decimal precision and compare equivalent UTC instants.
INPUT = """with incoming as (
  select line,competitor,observed_at,status,total,terms.*
  from jsonb_to_recordset(%(data)s) as item(
      line integer,competitor text,observed_at timestamptz,status text,total numeric,product jsonb)
  cross join lateral jsonb_populate_record(null::rental_products,item.product) terms
) """
MATCH = "p.organization_id=%(org)s and " + " and ".join(
    f"p.{field}=i.{field}" for field in TERMS
)
EXISTING = (
    INPUT
    + f"""
 select i.line, o.status, o.total from incoming i
 join rental_products p on {MATCH}
 join price_observations o on o.organization_id=p.organization_id and o.product_id=p.id
 and o.competitor=i.competitor and o.observed_at=i.observed_at"""
)
PRODUCTS = (
    INPUT
    + f"""
 insert into rental_products (organization_id,{",".join(TERMS)})
 select distinct %(org)s::uuid,{",".join(TERMS)} from incoming
 on conflict do nothing"""
)
PRICES = (
    INPUT
    + f"""
 insert into price_observations
 (organization_id,product_id,competitor,observed_at,run_id,total,status)
 select p.organization_id,p.id,i.competitor,i.observed_at,%(run)s,i.total,i.status
 from incoming i join rental_products p on {MATCH}"""
)


def references(db):
    result = db.execute(
        """select
    array(select name from locations where country=%s) as locations,
    array(select name from competitors) as competitors,
    array(select name from vehicle_categories) as categories""",
        (settings.country,),
    ).fetchone()
    return dict(
        **result,
        columns=COLUMNS,
        currency=settings.currency,
        rental_days=settings.rental_days,
        pickup_horizon=settings.pickup_horizon,
        max_rows=MAX_ROWS,
        max_bytes=MAX_BYTES,
    )


def payload(rows: dict[int, Observation]):
    values = []
    for line, offer in rows.items():
        fields = offer.model_dump(mode="json")
        product = {key: fields.pop(key) for key in TERMS if key != "country"}
        values.append(
            dict(line=line, product={"country": settings.country, **product}, **fields)
        )
    return Jsonb(values)


@dataclass
class Batch:
    preview: CsvPreview
    pending: dict[int, Observation]


def inspect_batch(db, org: UUID, records, limit: int | None = None) -> Batch:
    allowed = references(db)
    issues = []
    seen = {}
    pending = {}
    duplicates = 0
    count = 0
    for count, (line, offer) in enumerate(records, 1):
        if limit and count > limit:
            raise ValueError(f"Upload at most {limit} rows at a time.")
        if isinstance(offer, CsvIssue):
            issues.append(offer)
            continue
        for field, options in (
            ("competitor", "competitors"),
            ("category", "categories"),
            ("location", "locations"),
            ("return_location", "locations"),
        ):
            if getattr(offer, field) not in allowed[options]:
                issues.append(
                    CsvIssue(
                        line=line,
                        message=f"Unknown {field}. Check the accepted values.",
                    )
                )
                break
        else:
            key = tuple(
                getattr(offer, k) for k in COLUMNS if k not in ("total", "status")
            )
            if key in seen:
                first, previous = seen[key]
                if previous == offer:
                    duplicates += 1
                else:
                    issues.append(
                        CsvIssue(
                            line=line,
                            message=f"Conflicting observation with line {first}.",
                        )
                    )
            else:
                seen[key] = (line, offer)
                pending[line] = offer
    if pending:
        for existing in db.execute(EXISTING, {"org": org, "data": payload(pending)}):
            line = existing["line"]
            offer = pending.pop(line)
            if (existing["status"], existing["total"]) == (offer.status, offer.total):
                duplicates += 1
            else:
                issues.append(
                    CsvIssue(
                        line=line, message="Conflicting observation already in history."
                    )
                )
    preview = CsvPreview(
        rows=count,
        new=len(pending),
        duplicates=duplicates,
        invalid=len(issues),
        issues=sorted(issues, key=lambda x: x.line)[:20],
        sample=list(pending.values())[:5],
    )
    return Batch(preview, pending)


def write_batch(db, org: UUID, run: UUID, batch: Batch) -> int:
    if batch.preview.invalid:
        problem = batch.preview.issues[0]
        raise ValueError(f"Line {problem.line}: {problem.message}")
    if not batch.pending:
        return 0
    args = {"org": org, "run": run, "data": payload(batch.pending)}
    db.execute(PRODUCTS, args)
    inserted = db.execute(PRICES, args).rowcount
    if inserted != len(batch.pending):
        raise ValueError("Product catalog changed. Review the file again.")
    return inserted
