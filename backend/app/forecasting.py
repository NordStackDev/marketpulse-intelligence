"""One fixed product per series. Inputs are ordered by availability time."""

from datetime import datetime
from decimal import Decimal
from typing import Protocol

Series = list[tuple[datetime, Decimal]]


class PriceModel(Protocol):
    def predict(
        self, history: Series, as_of: datetime, target: datetime
    ) -> Decimal | None: ...


class Persistence:
    def predict(
        self, history: Series, as_of: datetime, target: datetime
    ) -> Decimal | None:
        if target <= as_of:
            raise ValueError("Future target required")
        return next((price for time, price in reversed(history) if time <= as_of), None)
