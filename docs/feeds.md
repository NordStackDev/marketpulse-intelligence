# Daily price feeds

Data Sources includes a sample request and provider links. No account or license is bundled. Ask for CPH and BLL coverage, availability, timestamped historical offers, permitted retention, forecasting rights, quota and fees. Verify the supplier and sales channel, driver profile, fuel terms and rate plan before combining data. Keep those conditions fixed within the workspace. Separate channels or products with different terms require a schema review before import.

## Operator setup

1. Apply migrations through 20261229000400_scheduled_feeds.sql in an approved workspace. Run the matching API. Configure DATABASE_URL and ORGANIZATION_ID for a trusted writer on a private host.
2. Keep the following JSON array outside the web root and repository in a file readable only by the worker account. Replace the placeholders. Use a distinct feed name for every delivery. Omit token if the provider uses a private signed URL. Each organization must match ORGANIZATION_ID.

```json
[
  {
    "organization": "<workspace UUID>",
    "name": "feed-dk",
    "url": "https://provider.invalid/approved-snapshot",
    "token": "<bearer token>"
  }
]
```

3. Register once with the following command. This stores only the display name and a paused schedule at 06 UTC. Registering again preserves settings.

```sh
python -m backend.app.feeds /private/feeds.json --register
```

4. In Data Sources, an administrator chooses an hour in UTC, enables the source and saves. Start the worker on an always-on host or run without --watch from an external scheduler. No worker starts with the web service. Restart the worker after changing the file.

```sh
python -m backend.app.feeds /private/feeds.json --watch
```

The worker checks every five minutes and attempts one snapshot per enabled source per UTC date at or after the selected hour. Pausing stops future attempts. A failed run consumes that day's slot. There is no automatic backfill. A process crash before commit can repeat the HTTP request. Use read-only, repeatable downloads. A unique index guards concurrent runs. Check Import history for outcomes, duplicates and sanitized errors. Database connection failures go to worker output.

## Delivery contract

An HTTPS GET must return 200 and an uncompressed UTF-8 body up to 1 MiB and 2,000 observations. Redirects are disabled. Acceptable content types are text/csv using the [CSV contract](data-strategy.md) and application/json containing a nonempty array of objects with the same keys. Use explicit timezone offsets, JSON booleans and null for absent totals. Preserve the actual time of capture. Future observations, unknown reference values, invalid or conflicting records reject the entire snapshot.

The provider must supply all requested dates and locations in the snapshot. A search API requiring individual POST requests, pagination or a different schema needs a dedicated adapter after sample review. Never invent missing insurance terms, availability or tax flags.

## API and analysis

GET /api/v1/data-sources/feeds returns registered schedules for members. POST /api/v1/data-sources/feeds/{name} requires an admin, an explicit X-Organization-ID and a JSON object with enabled and hour_utc (0–23). Neither endpoint accepts a destination or credentials.

The overview response includes daily distribution and coverage for the selected product. Matched change compares arithmetic means over suppliers available on both adjacent observed UTC dates. Missing overlap or a zero base gives no percentage. Relative spread is the population standard deviation divided by the mean as a percentage. It measures dispersion across offers on one day. It does not estimate future demand.
