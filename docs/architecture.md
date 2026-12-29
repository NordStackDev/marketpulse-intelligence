# Architecture

See the [audit](audit.md) and [decision record](decisions/001-platform.md). The root TanStack Start layout owns the session, organization and per-request QueryClient. Supabase Auth provides password login. The browser sends the access token and selected organization to FastAPI. Logout clears cached data. Overview and Competitors share the monitor, chart and table. Data Sources reads collection runs.

FastAPI verifies the token through Supabase Auth, starts a read-only transaction, switches to authenticated, binds the verified user ID for auth.uid(), then checks membership. Tenant queries also restrict the active organization. PostgreSQL RLS enforces membership independently. The operator CLI owns ingestion. No HTTP endpoint can write prices.

The repository resolves one product and a UTC time window. Analytics consumes one latest quote per competitor per observed day. The forecasting and analyst modules are internal interfaces only.

Before production, separate database logins, validate hosted Auth and RLS end to end, paginate the product catalog, add connection pooling and measure query plans under expected load. The current CLI issues per-record statements. A terminated process can leave a running collection record.
