from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator

from .config import settings


class Observation(BaseModel):
    model_config = ConfigDict(
        extra="forbid", str_strip_whitespace=True, str_min_length=1, str_max_length=120
    )
    competitor: str
    location: str
    return_location: str
    category: str
    observed_at: AwareDatetime
    pickup: AwareDatetime
    dropoff: AwareDatetime
    currency: str
    total: Decimal | None = Field(ge=0, max_digits=12, decimal_places=2)
    status: Literal["available", "unavailable", "unknown", "failed"]
    taxes_included: bool
    fees_included: bool
    insurance: str
    mileage: str
    cancellation: str

    @model_validator(mode="after")
    def validate_offer(self):
        for key in ("observed_at", "pickup", "dropoff"):
            setattr(self, key, getattr(self, key).astimezone(UTC))
        if any(isinstance(v, str) and chr(0) in v for v in vars(self).values()):
            raise ValueError("Text cannot contain null bytes")
        if (self.status == "available") != (self.total is not None):
            raise ValueError("Only available offers must have a price")
        self.currency = self.currency.upper()
        if (
            self.currency != settings.currency
            or self.dropoff - self.pickup != timedelta(days=settings.rental_days)
        ):
            raise ValueError("Unexpected currency or duration")
        if (
            not timedelta(0)
            < self.pickup - self.observed_at
            <= timedelta(days=settings.pickup_horizon)
        ):
            raise ValueError("Pickup outside collection horizon")
        return self


class Product(BaseModel):
    id: str
    label: str


class Point(BaseModel):
    date: str
    price: float | None


class Quote(BaseModel):
    name: str
    price: float | None
    difference: float | None
    status: str


class DailyMarket(BaseModel):
    date: str
    minimum: float | None
    median: float | None
    maximum: float | None
    available: int
    incomplete: int
    observed: int
    matched: int
    matched_change: float | None


class Overview(BaseModel):
    daily: list[DailyMarket] = []
    locations: list[str] = []
    categories: list[str] = []
    brands: list[str] = []
    products: list[Product] = []
    location: str = ""
    category: str = ""
    product: str = ""
    currency: str = ""
    as_of: str = ""
    median: float | None = None
    deviation: float | None = None
    volatility: float | None = None
    change_pct: float | None = None
    moving_average: float | None = None
    mean: float | None = None
    minimum: float | None = None
    maximum: float | None = None
    availability: float | None = None
    series: list[Point] = []
    rows: list[Quote] = []


class Filters(BaseModel):
    model_config = ConfigDict(extra="forbid")
    location: str = Field("", max_length=120)
    category: str = Field("", max_length=120)
    competitor: str = Field("", max_length=120)
    product: str = Field("", pattern=r"^([1-9][0-9]{0,18})?$")
    range: int = Field(30, ge=1, le=90)


class History(Filters):
    limit: int = Field(100, ge=1, le=500)
    offset: int = Field(0, ge=0)


class Record(BaseModel):
    observed_at: datetime
    competitor: str
    status: str
    total: Decimal | None


class HistoryPage(BaseModel):
    product: str
    currency: str
    items: list[Record]


class Organization(BaseModel):
    role: Literal["viewer", "admin"]
    id: UUID
    name: str


class CollectionRun(BaseModel):
    id: UUID
    source: str
    status: str
    started_at: datetime
    finished_at: datetime | None
    inserted: int | None
    issue: str | None = None
    duplicates: int | None = None


class Schedule(BaseModel):
    enabled: bool = Field(strict=True)
    hour_utc: int = Field(ge=0, le=23, strict=True)


class ScheduledFeed(Schedule):
    name: str


class CsvIssue(BaseModel):
    line: int
    message: str


class CsvPreview(BaseModel):
    rows: int
    new: int
    duplicates: int
    invalid: int
    issues: list[CsvIssue]
    sample: list[Observation]


class CsvResult(BaseModel):
    inserted: int
    duplicates: int


class CsvOptions(BaseModel):
    columns: list[str]
    competitors: list[str]
    categories: list[str]
    locations: list[str]
    currency: str
    rental_days: int
    pickup_horizon: int
    max_rows: int
    max_bytes: int


class CompetitorDay(BaseModel):
    day: str
    observed_at: datetime
    price: float | None
    status: str
    peer_mean: float | None
    peers: int
    gap: float | None


class CompetitorProfile(BaseModel):
    name: str
    days: list[CompetitorDay]
    minimum: float | None
    maximum: float | None
    mean: float | None
    change_pct: float | None


class RentalTerms(BaseModel):
    location: str
    return_location: str
    category: str
    pickup: datetime
    dropoff: datetime
    taxes_included: bool
    fees_included: bool
    insurance: str
    mileage: str
    cancellation: str
    currency: str


class CompetitorReport(BaseModel):
    selection: Overview
    terms: RentalTerms | None
    profiles: list[CompetitorProfile]


class SavedOffer(BaseModel):
    product: str
    location: str
    category: str
    competitor: str
