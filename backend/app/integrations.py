"""Public airport statistics and organization-bound, read-only provider probes."""

import csv
import re
from datetime import UTC, datetime, timedelta
from io import StringIO
from threading import Lock

import httpx

from .analytics import airport_series
from .avis import check
from .config import settings

TABLES = {
    "arrivals": ("FLYV31", {"PASSAGER": "7055"}, ["PASSAGER"], r"[0-9]{4}"),
    "departures": (
        "FLYV91",
        {"TRANSPORT": "0000", "FLYVNING": "20080"},
        ["TRANSPORT", "FLYVNING"],
        r"[0-9]{4}K[1-4]",
    ),
}
AIRPORTS = {"K\u00f8benhavn": "CPH", "Billund": "BLL"}


def load_table(client, metric):
    table, filters, columns, pattern = TABLES[metric]
    response = client.get(
        f"https://api.statbank.dk/v1/data/{table}/CSV",
        params={"LUFTHAVN": "10015,10020", **filters, "Tid": "*", "lang": "da"},
    )
    response.raise_for_status()
    reader = csv.DictReader(
        StringIO(response.content.decode("utf-8-sig")), delimiter=";", strict=True
    )
    if reader.fieldnames != ["LUFTHAVN", *columns, "TID", "INDHOLD"]:
        raise ValueError("Unexpected columns")
    values = {}
    for row in reader:
        if None in row or None in row.values():
            raise ValueError("Incomplete row")
        period = row["TID"]
        airport = AIRPORTS[row["LUFTHAVN"]]
        value = row["INDHOLD"]
        if (
            not re.fullmatch(pattern, period)
            or not value.isdecimal()
            or airport in values.get(period, {})
        ):
            raise ValueError("Unexpected observation")
        values.setdefault(period, {})[airport] = int(value)
    if not values or any(len(v) != 2 for v in values.values()):
        raise ValueError("Incomplete airport coverage")
    return airport_series(values)


class Statistics:
    """Only public statistics are shared across tenants. Publish complete refreshes."""

    def __init__(self):
        self.lock = Lock()
        self.snapshot = None
        self.retry_at = None
        self.failed = False

    def sync(self):
        with self.lock:
            now = datetime.now(UTC)
            if self.retry_at and now < self.retry_at:
                return
            try:
                with httpx.Client(timeout=12) as client:
                    tables = {metric: load_table(client, metric) for metric in TABLES}
                self.snapshot = {**tables, "synced_at": datetime.now(UTC)}
                self.failed = False
                self.retry_at = now + timedelta(hours=6)
            except (httpx.HTTPError, ValueError, csv.Error, KeyError):
                self.failed = True
                self.retry_at = now + timedelta(minutes=5)


statistics_cache = Statistics()


def configured(org):
    owned = org == settings.organization_id
    return {
        "hq": bool(
            owned
            and settings.hq_encoded_token
            and settings.hq_region in ("global", "europe")
        ),
        "avis": bool(
            owned
            and settings.avis_sandbox_client_id
            and settings.avis_sandbox_client_secret
        ),
    }


def probe(provider):
    with httpx.Client(timeout=12, trust_env=False, follow_redirects=False) as client:
        if provider == "avis":
            check(
                client,
                settings.avis_sandbox_client_id,
                settings.avis_sandbox_client_secret.get_secret_value(),
            )
            return {"message": "Sandbox responded. Station coverage unverified."}
        suffix = "-europe" if settings.hq_region == "europe" else ""
        response = client.get(
            f"https://api{suffix}.hqrentals.app/api{suffix}/fleets/locations",
            headers={
                "Authorization": "Basic "
                + settings.hq_encoded_token.get_secret_value(),
                "Accept": "application/json",
            },
        )
        response.raise_for_status()
        data = response.json()
        if (
            not isinstance(data, dict)
            or data.get("success") is False
            or not isinstance(data.get("fleets_locations"), list)
        ):
            raise ValueError("Unexpected HQ response")
        return {"message": "HQ locations endpoint verified. No reservations imported."}
