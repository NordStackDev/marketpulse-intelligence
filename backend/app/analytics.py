from datetime import UTC, datetime, timedelta
from decimal import Decimal
from math import isfinite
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
    daily = []
    previous = {}
    for day, offers in sorted(days.items()):
        current = {
            r["competitor"]: r["total"] for r in offers if r["status"] == "available"
        }
        stats = statistics(list(current.values()))
        shared = current.keys() & previous.keys()
        daily.append(
            {
                "date": day.isoformat(),
                "minimum": stats["minimum"],
                "median": stats["median"],
                "maximum": stats["maximum"],
                "available": len(current),
                "observed": len(offers),
                "incomplete": sum(r["status"] in ("unknown", "failed") for r in offers),
                "matched": len(shared),
                "matched_change": change(
                    mean(current[k] for k in shared), mean(previous[k] for k in shared)
                )
                if shared
                else None,
            }
        )
        previous = current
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
        daily=daily,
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


def weekly_outlook(days, today):
    """Four complete prior weeks and four rolling weekly holdouts."""
    errors = []
    naive = []
    for week in range(4, -1, -1):
        origin = today - timedelta(weeks=week)
        training = [days.get(origin - timedelta(days=i)) for i in range(1, 29)]
        if any(not r or r["as_of"] > origin for r in training):
            return None
        estimates = []
        for offset in range(7):
            target = origin + timedelta(days=offset)
            prior = [days[target - timedelta(weeks=i)]["pickups"] for i in range(1, 5)]
            estimate = mean(prior)
            estimates.append(estimate)
            if week:
                if target not in days:
                    return None
                actual = days[target]["pickups"]
                errors.append(abs(actual - estimate))
                naive.append(abs(actual - prior[0]))
    return {
        "pickups": sum(estimates),
        "mae": mean(errors),
        "last_week_mae": mean(naive),
        "days": len(errors),
        "daily": estimates,
    }


def fleet_report(rows, today):
    classes = {}
    for row in rows:
        classes.setdefault(row["category"], {})[row["service_day"]] = row
    result = []
    for category, days in sorted(classes.items()):
        history = [
            r for day, r in days.items() if today - timedelta(days=28) <= day < today
        ]
        upcoming = []
        for i in range(7):
            day = today + timedelta(days=i)
            snapshot = days.get(day)
            upcoming.append(
                {
                    "date": day,
                    "snapshot": snapshot,
                    "balance": snapshot["fleet"] - snapshot["peak_in_use"]
                    if snapshot
                    else None,
                }
            )
        result.append(
            {
                "category": category,
                "actual_days": len(history),
                "actual": sum(r["pickups"] for r in history) if history else None,
                "booked": sum(r["snapshot"]["pickups"] for r in upcoming)
                if all(r["snapshot"] for r in upcoming)
                else None,
                "shortage_days": sum(
                    r["balance"] is not None and r["balance"] < 0 for r in upcoming
                ),
                "covered": sum(r["snapshot"] is not None for r in upcoming),
                "outlook": weekly_outlook(days, today),
                "upcoming": upcoming,
            }
        )
    return result


def airport_series(values):
    """Statbank reports both passenger series in thousands."""
    points = []
    for period, counts in sorted(values.items()):
        prior = values.get(str(int(period[:4]) - 1) + period[4:], {})
        points.append(
            {
                "period": period.replace("K", " Q"),
                **{code: count * 1000 for code, count in counts.items()},
                **{
                    code + "_change": change(count, prior.get(code))
                    for code, count in counts.items()
                },
            }
        )
    return points


def monthly_series(values, today):
    # Statbank returns trailing zeros for months not published yet.
    complete = {
        key: pair
        for key, pair in values.items()
        if key < today.strftime("%Y-%m")
        and len(pair) == 2
        and all(value is not None and value > 0 for value in pair.values())
    }
    if not complete:
        raise ValueError("No complete reporting month")
    result = []
    for key in sorted(complete)[-12:]:
        data = complete[key]
        previous = complete.get(str(int(key[:4]) - 1) + key[4:], {})
        result.append(
            {
                "period": key,
                **data,
                **{
                    region + "_change": change(value, previous.get(region))
                    for region, value in data.items()
                },
            }
        )
    return result


WEIGHT_BANDS = (("small", 1000), ("medium", 1300), ("large", 1700), ("heavy", None))


def fleet_mix(values, years=8):
    """Share of registered rental cars per weight band. Cars of unknown weight are left out."""
    result = []
    for year in sorted(values)[-years:]:
        bands = dict.fromkeys((name for name, _ in WEIGHT_BANDS), 0)
        for upper, count in values[year].items():
            name = next(
                n for n, limit in WEIGHT_BANDS if limit is None or upper <= limit
            )
            bands[name] += count
        total = sum(bands.values())
        if not total:
            raise ValueError("Empty fleet year")
        result.append(
            {
                "year": year,
                "total": total,
                **{name: count * 100 / total for name, count in bands.items()},
            }
        )
    if not result:
        raise ValueError("No fleet years")
    return result


def noon_forecast(timeseries, now):
    result = []
    for point in timeseries:
        instant = datetime.fromisoformat(point["time"])
        if instant.tzinfo is None:
            raise ValueError("Missing timezone")
        instant = instant.astimezone(UTC)
        if instant < now or instant.hour != 12 or instant.minute:
            continue
        temperature = point["data"]["instant"]["details"]["air_temperature"]
        if not isfinite(temperature) or not -100 < temperature < 100:
            raise ValueError("Invalid temperature")
        result.append({"time": instant, "temperature": temperature})
    if not result or len({r["time"] for r in result}) != len(result):
        raise ValueError("Missing or duplicate forecast")
    return sorted(result, key=lambda r: r["time"])
