# API v1

Run FastAPI and open /docs or /openapi.json. Use GET unless noted below. Send Authorization with a Bearer access token except for health. Use X-Organization-ID with an organization UUID for scoped reads. ORGANIZATION_ID is the server default if omitted. The server verifies membership either way.

| Path under /api/v1 | Contract |
| --- | --- |
| /health | Process liveness only |
| /organizations | Authorized ids, names and roles |
| /dashboard/overview | Filter options, current metrics, daily series and competitor rows |
| /prices/history | Product id, currency and raw items ordered newest first. Decimal totals are strings. Limit defaults to 100, maximum 500. Offset starts at zero |
| /data-sources/runs | Source, timestamps, status and inserted count. Limit defaults to 25, maximum 100. Offset starts at zero |

Price queries accept location, category, product, competitor and range (1–90 days, default 30). Select an exact product using the returned id and matching location/category. Defaults select the first alphabetical location/category and latest pickup. The window ends on the latest observation date for that product. For example, request /api/v1/dashboard/overview?location=Billund%20Airport&category=Compact&range=7. Null indicates missing numeric evidence.

Errors use detail. Missing organization gives 400, invalid authentication 401, denied membership 403, invalid filters 422 and unavailable dependencies 503.

Planned contracts cover market trends and volatility, forecast accuracy, alerts, scenario simulation and analyst chat.

## CSV import

All three endpoints require an authenticated admin, an explicit X-Organization-ID and an enabled csv source. POST the raw UTF-8 bytes with Content-Type text/csv. The file limit is 1 MiB and 2,000 observations.

- GET /api/v1/data-sources/csv returns template columns, accepted names and collection rules.
- POST /api/v1/data-sources/csv/preview returns rows, new, duplicates, invalid, the first 20 line issues and up to five new observations. It writes nothing.
- POST /api/v1/data-sources/csv/commit?expected=N resends the file with the previously reviewed new-row count. The server independently validates all rows, compares the count and stores the run and its new prices atomically. It returns inserted and duplicates. Only successful browser commits create runs. A stale count, conflicting row or concurrent write returns 409. Recheck the file before retrying.

Oversize bodies return 413. Unsupported media types return 415. Structural CSV errors return 422. Individual issues appear in the preview. Users cannot correct existing quotes by uploading changed prices.

## Competitors and manual entry

GET /api/v1/competitors accepts the dashboard filters and returns selection, exact rental terms and daily profiles. A selected competitor never removes the other providers from its benchmark. GET /api/v1/prices/history provides the intraday records.

GET /api/v1/prices/options returns permitted reference names and rental constraints. POST /api/v1/prices accepts a JSON Observation with the same fields as a CSV record, including timezone-aware timestamps and a nullable decimal total. Both operations require an admin, explicit X-Organization-ID and manual source. A successful write returns 201 with the product and selection filters. Invalid terms return 422 and duplicate or conflicting observations return 409.
