# Rental operations

Apply migration 20261229000500 after the feed migration. The isolated Windows preview starts with the README PostgreSQL settings and the following commands.

```powershell
$env:MPAI_RENTAL_PREVIEW="1"
.\.venv\Scripts\python.exe scripts/local_preview.py
```

Open http://127.0.0.1:5184/data-sources. This loopback preview uses ports 8184 and 55474 and a separate local administrator. Use only non-sensitive development exports. No external API or scheduler is required.

## Export contract

Export daily aggregates from an authorized rental management system. Never include contact details, vehicle plates or booking identifiers. Use UTF-8 CSV, up to 1 MiB and 10,000 rows, with this exact header.

```csv
as_of,service_day,location,category,pickups,peak_in_use,fleet
```

- Use Danish local calendar dates in YYYY-MM-DD. The snapshot date as_of is when the numbers became available. Use a single consistent reporting time. Do not backdate an export.
- Use Billund Airport or Copenhagen Airport and Economy, Compact or SUV. Map the operator's class and station codes consistently before upload.
- When service_day precedes as_of, count actual rental starts. Otherwise count confirmed starts after cancellations, including same-day pickups already served.
- peak_in_use counts simultaneous active rentals at the busiest point in the service day including carryovers. Use actuals for completed days and confirmed overlaps for open dates. fleet counts all serviceable vehicles assigned to the station and class, including occupied vehicles. Account for transfers before aggregation. Use the same class definition throughout.
- Include zeros for known quiet days. Omit unknown days. Submit revised figures under a later snapshot date. A later plan never becomes an actual without a closed-day record.

POST /api/v1/rentals/import with text/csv and an explicit X-Organization-ID for admin preview. Repeat with commit=true to store all validated rows in one transaction. Duplicate snapshots are ignored and conflicts abort. GET /api/v1/rentals accepts station and requires membership. The schema stores an import timestamp and user on each snapshot.

## Interpretation

Forecasting shows the past 28 days, upcoming confirmed pickups and daily fleet balances. Confirmed weekly totals require all seven dates. Capacity warnings use the latest supplied booking snapshot for each day, which may be stale. Car shortages refer to concurrent reservations. No inference about unmet demand is possible from fulfilled rentals alone.

The experimental seven-day baseline requires 56 consecutive completed service days. For each of four previous weekly origins and today, take the four previous values for each weekday. Compare rolling predictions against the previous week's same-day value using mean absolute error over 28 held-out days. The report uses the latest actual per day and suppresses the baseline if a training snapshot postdates its cutoff. A single retrospective export can show totals but cannot reconstruct those historical snapshots. This is a retrospective check based on declared source dates. It does not measure live accuracy, uncertainty, holiday effects or lost sales.

## Access options

The [Avis sandbox](https://developer.avis.com/getting-started) is separate from the application database. Set AVIS_SANDBOX_CLIENT_ID and AVIS_SANDBOX_CLIENT_SECRET in the operator process environment and run `python -m backend.app.avis`. It requests an access token and tests Danish location searches for Copenhagen and Billund. HTTP success does not confirm station coverage. Check the [developer terms](https://developer.avis.com/terms-of-use) and obtain separate approval for production use, data retention and analytics.

For a rental company using [HQ Rental Software](https://api-docs.hqrentalsoftware.com/), request a company-authorized read-only integration or an aggregate export. Verify class mapping, booking status transitions, operational capacity, original snapshot times and storage rights with the operator before integrating. No third-party reservation system is connected by default.
