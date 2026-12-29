"""Future read-only tools receive the current authenticated request context."""

from typing import Protocol

from .schemas import Filters, Overview


class AnalystTools(Protocol):
    def get_market_overview(self, filters: Filters) -> Overview: ...
