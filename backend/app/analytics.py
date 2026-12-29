from decimal import Decimal
from statistics import mean, median, pstdev

from .schemas import Point, Quote


def change(current, previous):
    return (
        (current - previous) * 100 / previous
        if previous and current is not None
        else None
    )


def statistics(prices: list[Decimal]):
    if not prices:
        return dict.fromkeys(
            ("mean", "median", "minimum", "maximum", "deviation", "volatility")
        )
    avg = mean(prices)
    deviation = pstdev(prices)
    return {
        "mean": avg,
        "median": median(prices),
        "minimum": min(prices),
        "maximum": max(prices),
        "deviation": deviation,
        "volatility": deviation * 100 / avg if avg else None,
    }


def moving_average(values, window=7):
    if window < 1:
        raise ValueError("Positive window required")
    recent = values[-window:]
    return mean(recent) if len(recent) == window and None not in recent else None


def summarize(records):
    days = {}
    for row in records:
        days.setdefault(row["day"], []).append(row)
    series = []
    averages = []
    for day, offers in sorted(days.items()):
        stats = statistics([r["total"] for r in offers if r["status"] == "available"])
        avg = stats["mean"]
        averages.append(avg)
        series.append(Point(date=day.isoformat(), price=avg))
    if not series:
        return {}
    known = [r for r in offers if r["status"] in ("available", "unavailable")]
    availability = (
        100 * sum(r["status"] == "available" for r in known) / len(known)
        if known
        else None
    )
    rows = [
        Quote(
            name=r["competitor"],
            status=r["status"],
            price=r["total"],
            difference=r["total"] - avg if r["total"] is not None else None,
        )
        for r in offers
    ]
    return dict(
        **stats,
        availability=availability,
        series=series,
        rows=rows,
        change_pct=change(avg, averages[-2]) if len(averages) > 1 else None,
        moving_average=moving_average(averages),
    )
