from fastapi import HTTPException

from .analytics import competitor_profiles, summarize
from .schemas import CompetitorReport, HistoryPage, Overview, Product, RentalTerms

TENANT = "organization_id=current_setting('app.org')::uuid"


def choose(value, options):
    if value and value not in options:
        raise HTTPException(422, "Unknown filter combination")
    return value or options[0]


def label(p):
    taxes = "included" if p["taxes_included"] else "excluded"
    fees = "included" if p["fees_included"] else "excluded"
    return (
        f"{p['pickup']:%Y-%m-%d %H:%M} to {p['dropoff']:%Y-%m-%d %H:%M} UTC"
        f" · Return {p['return_location']} · {p['currency']} · Taxes {taxes}, fees {fees}"
        f" · {p['insurance']} · {p['mileage']} · {p['cancellation']}"
    )


def catalog(db, f):
    db.execute("set local time zone 'UTC'")
    products = db.execute(
        f"select * from rental_products where {TENANT} order by pickup desc,id"
    ).fetchall()
    if not products:
        return Overview()
    locations = sorted({p["location"] for p in products})
    location = choose(f.location, locations)
    categories = sorted({p["category"] for p in products if p["location"] == location})
    category = choose(f.category, categories)
    options = {
        str(p["id"]): p
        for p in products
        if p["location"] == location and p["category"] == category
    }
    product = choose(f.product, list(options))
    brands = db.execute(
        f"""select competitor,max(observed_at) as latest from price_observations
        where {TENANT} and product_id=%s group by competitor order by competitor""",
        (int(product),),
    ).fetchall()
    names = [r["competitor"] for r in brands]
    if f.competitor:
        choose(f.competitor, names)
    return Overview(
        locations=locations,
        location=location,
        categories=categories,
        category=category,
        currency=options[product]["currency"],
        product=product,
        brands=names,
        products=[Product(id=k, label=label(v)) for k, v in options.items()],
        as_of=max((r["latest"].date().isoformat() for r in brands), default=""),
    )


SCOPE = f"""from price_observations where {TENANT} and product_id=%(id)s
 and observed_at >= %(anchor)s::date - (%(days)s::integer-1)
 and (%(brand)s='' or competitor=%(brand)s)"""


def params(data, f):
    return {
        "id": int(data.product),
        "anchor": data.as_of,
        "days": f.range,
        "brand": f.competitor,
    }


def overview(db, f):
    data = catalog(db, f)
    if not data.as_of:
        return data
    records = daily_quotes(db, data, f)
    summary = summarize(records)
    if summary:
        data.as_of = summary["series"][-1].date
    return Overview(**(data.model_dump() | summary))


def history(db, f):
    data = catalog(db, f)
    items = (
        db.execute(
            f"""select observed_at,competitor,total,status {SCOPE}
        order by observed_at desc,competitor limit %(limit)s offset %(offset)s""",
            dict(**params(data, f), limit=f.limit, offset=f.offset),
        ).fetchall()
        if data.as_of
        else []
    )
    return HistoryPage(product=data.product, currency=data.currency, items=items)


def daily_quotes(db, data, f):
    return db.execute(
        f"""select distinct on (observed_at::date,competitor)
        observed_at::date as day,observed_at,competitor,total,status {SCOPE}
        order by observed_at::date,competitor,observed_at desc""",
        params(data, f),
    ).fetchall()


def competitor_report(db, f):
    data = catalog(db, f)
    if not data.product:
        data.brands = [
            row["name"]
            for row in db.execute("select name from competitors order by name")
        ]
        return CompetitorReport(
            selection=data, terms=None, profiles=competitor_profiles([], data.brands)
        )
    # Keep all brands in the benchmark even on a filtered profile.
    quotes = daily_quotes(db, data, f.model_copy(update={"competitor": ""}))
    terms = db.execute(
        f"select * from rental_products where {TENANT} and id=%s", (int(data.product),)
    ).fetchone()
    return CompetitorReport(
        selection=data,
        terms=RentalTerms(**terms),
        profiles=competitor_profiles(quotes, data.brands),
    )
