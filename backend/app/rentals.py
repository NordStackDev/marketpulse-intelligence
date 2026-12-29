"""Tenant-scoped daily rental snapshots with no customer or reservation fields."""

import csv
from datetime import date
from io import StringIO

from fastapi import HTTPException
from psycopg.types.json import Jsonb

from .ingestion import references

COLUMNS = [
    "as_of",
    "service_day",
    "location",
    "category",
    "pickups",
    "peak_in_use",
    "fleet",
]
INPUT = """with incoming as (select * from jsonb_to_recordset(%(data)s) as r(
 as_of date, service_day date, location text, category text, pickups int, peak_in_use int, fleet int)) """
TODAY = "(now() at time zone 'Europe/Copenhagen')::date"


def review_days(db, org, text, commit=False):
    refs = references(db)
    today = db.execute(f"select {TODAY} as today").fetchone()["today"]
    rows = {}
    count = 0
    reader = csv.DictReader(StringIO(text, newline=""), strict=True)
    try:
        if reader.fieldnames != COLUMNS:
            raise HTTPException(
                422, "Use the rental operations template without extra columns."
            )
        for count, row in enumerate(reader, 1):
            if count > 10000:
                raise HTTPException(422, "Split the file into at most 10,000 rows.")
            if None in row or None in row.values():
                raise ValueError()
            for field in ("as_of", "service_day"):
                value = date.fromisoformat(row[field])
                if (
                    value.isoformat() != row[field]
                    or value.year < 2000
                    or value.year > 2100
                ):
                    raise ValueError()
            if (
                date.fromisoformat(row["as_of"]) > today
                or row["location"] not in refs["locations"]
                or row["category"] not in refs["categories"]
            ):
                raise ValueError()
            for field in COLUMNS[4:]:
                if (
                    not row[field].isascii()
                    or not row[field].isdigit()
                    or int(row[field]) > 1000000
                ):
                    raise ValueError()
                row[field] = int(row[field])
            key = tuple(row[k] for k in COLUMNS[:4])
            if rows.setdefault(key, row) != row:
                raise HTTPException(
                    409, f"Conflicting snapshot on line {reader.line_num}."
                )
    except (csv.Error, ValueError) as exc:
        raise HTTPException(
            422,
            f"Check line {reader.line_num}. Use registered names, ISO dates, a snapshot no later than today and whole counts.",
        ) from exc
    if not rows:
        raise HTTPException(422, "Add at least one rental day.")
    args = {"org": org, "data": Jsonb(list(rows.values()))}
    matches = db.execute(
        INPUT
        + """select count(*) as existing,
       bool_or((d.pickups,d.peak_in_use,d.fleet)<>(i.pickups,i.peak_in_use,i.fleet)) as conflict
       from incoming i join rental_days d using(location,category,service_day,as_of)
       where d.organization_id=%(org)s""",
        args,
    ).fetchone()
    if matches["conflict"]:
        raise HTTPException(
            409,
            "A saved snapshot differs. Review the export or supply a later snapshot.",
        )
    new = len(rows) - matches["existing"]
    if commit and new:
        written = db.execute(
            INPUT
            + """insert into rental_days
           (organization_id,as_of,service_day,location,category,pickups,peak_in_use,fleet)
           select %(org)s,as_of,service_day,location,category,pickups,peak_in_use,fleet from incoming
           on conflict do nothing""",
            args,
        ).rowcount
        if written != new:
            raise HTTPException(409, "History changed. Preview again.")
    return {"new": new, "duplicates": count - new, "sample": list(rows.values())[:3]}


def rental_data(db, station):
    locations = [
        r["location"]
        for r in db.execute("""select distinct location from rental_days
       where organization_id=current_setting('app.org')::uuid order by location""")
    ]
    today = db.execute(f"select {TODAY} as today").fetchone()["today"]
    location = station if station in locations else next(iter(locations), "")
    rows = db.execute(
        """select distinct on(category,service_day) category,service_day,as_of,pickups,peak_in_use,fleet
       from rental_days where organization_id=current_setting('app.org')::uuid and location=%s
       and service_day between %s::date-56 and %s::date+6
       and (service_day >= %s or as_of>service_day)
       order by category,service_day,as_of desc""",
        (location, today, today, today),
    ).fetchall()
    return today, locations, location, rows
