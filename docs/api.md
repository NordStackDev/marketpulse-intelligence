# API v1

Run FastAPI and open /docs or /openapi.json. All routes use GET. Send Authorization with a Bearer access token except for health. Use X-Organization-ID with an organization UUID for scoped reads. ORGANIZATION_ID is the server default if omitted. The server verifies membership either way.

| Path under /api/v1 | Contract |
| --- | --- |
| /health | Process liveness only |
| /organizations | Authorized ids and names |
| /dashboard/overview | Filter options, current metrics, daily series and competitor rows |
| /prices/history | Product id, currency and raw items ordered newest first. Decimal totals are strings. Limit defaults to 100, maximum 500. Offset starts at zero |
| /data-sources/runs | Source, timestamps, status and inserted count. Limit defaults to 25, maximum 100. Offset starts at zero |

Price queries accept location, category, product, competitor and range (1–90 days, default 30). Select an exact product using the returned id and matching location/category. Defaults select the first alphabetical location/category and latest pickup. The window ends on the latest observation date for that product. For example, request /api/v1/dashboard/overview?location=Billund%20Airport&category=Compact&range=7. Null indicates missing numeric evidence.

Errors use detail. Missing organization gives 400, invalid authentication 401, denied membership 403, invalid filters 422 and unavailable dependencies 503.

Planned contracts cover market trends and volatility, competitor details, comparison, forecast accuracy, alerts, scenario simulation and analyst chat. No public import endpoint exists.
