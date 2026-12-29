"""Public tourism and weather feeds. No customer data or browser-provided endpoints."""

import csv
from datetime import UTC, datetime, timedelta
from email.utils import parsedate_to_datetime
from io import StringIO
from zoneinfo import ZoneInfo

import holidays
import httpx

from .analytics import fleet_mix, monthly_series, noon_forecast

DK = ZoneInfo("Europe/Copenhagen")
REGIONS = {"Region Hovedstaden": "capital", "Region Syddanmark": "south"}
MONTHS = [
    "Januar",
    "Februar",
    "Marts",
    "April",
    "Maj",
    "Juni",
    "Juli",
    "August",
    "September",
    "Oktober",
    "November",
    "December",
]
STATIONS = {"CPH": (55.62, 12.65), "BLL": (55.74, 9.15)}
PARAMS = {"TURIST2": {"OVERNATF": "100"}, "HOTEL2": {"TYPE": "120", "TAL": "1030"}}
FLEET = "BIL11"
AREA = "OMR\u00c5DE"


def tourism(client, table, now):
    year = now.astimezone(DK).year
    response = client.get(
        f"https://api.statbank.dk/v1/data/{table}/CSV",
        params={
            **PARAMS[table],
            AREA: "084,083",
            "NATION1": "TOT",
            "PERIODE": ",".join(f"{i:02}" for i in range(1, 13)),
            "Tid": ",".join(str(i) for i in range(year - 3, year + 1)),
            "lang": "da",
        },
    )
    response.raise_for_status()
    rows = csv.DictReader(
        StringIO(response.content.decode("utf-8-sig")), delimiter=";", strict=True
    )
    values = {}
    for row in rows:
        key = f"{int(row['TID']):04}-{MONTHS.index(row['PERIODE']) + 1:02}"
        region = REGIONS[row[AREA]]
        if region in values.setdefault(key, {}):
            raise ValueError("Duplicate region")
        raw = row["INDHOLD"]
        values[key][region] = None if raw in ("..", "...", "-", "") else int(raw)
    return monthly_series(values, now.astimezone(DK).date())


def rental_fleet(client):
    """Passenger cars registered for rental on 1 January, by kerb weight."""
    response = client.get(
        "https://api.statbank.dk/v1/data/BIL11/CSV",
        params={
            "ANVENDELSE": "20105",
            "EGEN": "*",
            "Tid": "*",
            "valuePresentation": "Code",
            "lang": "da",
        },
    )
    response.raise_for_status()
    rows = csv.DictReader(
        StringIO(response.content.decode("utf-8-sig")), delimiter=";", strict=True
    )
    values = {}
    # Published total (0000), unknown weight (2005) and the sum of the bands.
    control = {}
    for row in rows:
        code = row["EGEN"]
        count = int(row["INDHOLD"])
        checks = control.setdefault(int(row["TID"]), {})
        if code in ("0000", "2005"):
            checks[code] = count
            continue
        checks["bands"] = checks.get("bands", 0) + count
        # Codes give the lower bound of a 100 kg step, except 0600 for up to 600 kg.
        upper = 600 if code == "0600" else int(code) + 99
        year = values.setdefault(int(row["TID"]), {})
        if upper in year:
            raise ValueError("Duplicate weight")
        year[upper] = count
    # Some published years do not add up to their own total. Never show those as a mix.
    complete = {
        year: bands
        for year, bands in values.items()
        if control[year]["bands"] + control[year].get("2005", 0)
        == control[year].get("0000")
    }
    return fleet_mix(complete)


def weather(client, station, now, cache):
    lat, lon = STATIONS[station]
    headers = {
        "User-Agent": "MarketPulseAI/0.1 https://github.com/NordStackDev/marketpulse-intelligence"
    }
    if cache.modified:
        headers["If-Modified-Since"] = cache.modified
    response = client.get(
        "https://api.met.no/weatherapi/locationforecast/2.0/compact",
        params={"lat": lat, "lon": lon},
        headers=headers,
    )
    if response.headers.get("expires"):
        cache.next = max(cache.next, parsedate_to_datetime(response.headers["expires"]))
    if response.status_code == 304 and cache.rows:
        return cache.rows
    response.raise_for_status()
    data = response.json()["properties"]
    if data["meta"]["units"]["air_temperature"] != "celsius":
        raise ValueError("Unexpected temperature unit")
    rows = noon_forecast(data["timeseries"], now)
    cache.modified = response.headers.get("last-modified")
    return rows


class PublicSeries:
    def __init__(self, name):
        self.name = name
        self.rows = []
        self.modified = None
        self.synced_at = None
        self.next = datetime.min.replace(tzinfo=UTC)
        self.failed = False

    def sync(self):
        now = datetime.now(UTC)
        if self.next > now:
            return
        self.next = now + timedelta(minutes=5)
        try:
            with httpx.Client(timeout=20) as client:
                if self.name in STATIONS:
                    rows = weather(client, self.name, now, self)
                    hours = 1
                elif self.name == FLEET:
                    rows = rental_fleet(client)
                    hours = 24
                else:
                    rows = tourism(client, self.name, now)
                    hours = 6
            self.rows = rows
            self.synced_at = datetime.now(UTC)
            self.next = max(self.next, now + timedelta(hours=hours))
            self.failed = False
        except (
            httpx.HTTPError,
            ValueError,
            TypeError,
            KeyError,
            IndexError,
            csv.Error,
            OverflowError,
        ):
            self.failed = True

    def report(self, now):
        rows = self.rows
        if self.name in STATIONS:
            rows = [r for r in rows if r["time"] >= now][:7]
        status = "ready" if rows else "loading"
        if self.failed or (self.synced_at and not rows):
            status = "stale" if rows else "unavailable"
        return {"synced_at": self.synced_at, "status": status, "rows": rows}


sources = {name: PublicSeries(name) for name in (*PARAMS, *STATIONS, FLEET)}


def travel_report(now):
    today = now.astimezone(DK).date()
    calendar = holidays.DK(years=[today.year, today.year + 1], language="en_US")
    return {
        **{name: source.report(now) for name, source in sources.items()},
        "holidays": [
            {"date": day, "name": label}
            for day, label in sorted(calendar.items())
            if today <= day < today + timedelta(days=365)
        ],
    }
