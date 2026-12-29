from decimal import Decimal
from statistics import mean, median, pstdev

from .schemas import CompetitorDay, CompetitorProfile, Point, Quote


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


def competitor_profiles(records, names):
    """Compare each daily close with other available closes on the same UTC day."""
    by_day = {}
    for record in records:
        by_day.setdefault(record["day"], {})[record["competitor"]] = record
    profiles = []
    for name in names:
        days = []
        prices = []
        for day, quotes in sorted(by_day.items()):
            if name not in quotes:
                continue
            current = quotes[name]
            price = current["total"]
            peers = [
                q["total"]
                for other, q in quotes.items()
                if other != name and q["status"] == "available"
            ]
            benchmark = mean(peers) if peers else None
            if price is not None:
                prices.append(price)
            days.append(
                CompetitorDay(
                    day=day.isoformat(),
                    observed_at=current["observed_at"],
                    status=current["status"],
                    price=price,
                    peer_mean=benchmark,
                    peers=len(peers),
                    gap=price - benchmark
                    if price is not None and benchmark is not None
                    else None,
                )
            )
        stats = statistics(prices)
        profiles.append(
            CompetitorProfile(
                name=name,
                days=days,
                minimum=stats["minimum"],
                maximum=stats["maximum"],
                mean=stats["mean"],
                change_pct=change(prices[-1], prices[-2])
                if len(prices) > 1 and days[-1].price is not None
                else None,
            )
        )
    return profiles
