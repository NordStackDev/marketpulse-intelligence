# Architecture

## API connections

FastAPI fetches [annual terminal arrivals](https://www.statistikbanken.dk/FLYV31) and [quarterly departures](https://www.statistikbanken.dk/FLYV91) at startup and every six hours while running. The app converts thousands to passengers and compares each period with the same period one year earlier. Each process caches the last complete pair in memory. An upstream failure marks the cache stale and triggers a retry after five minutes. A cold start without data returns 503. These figures do not enter rental forecasts.

Members can read /api/v1/integrations/airports. Provider checks require an admin of the configured organization. Set credentials in a trusted server environment and restart the API. Keep private credentials out of standalone previews.

- [HQ](https://api-docs.hqrentalsoftware.com/) requires PRO or Enterprise. Use an authorized account with minimal privileges. Set HQ_ENCODED_TOKEN without the Basic prefix. Set HQ_REGION to europe or global according to the [regional base URL guide](https://api-docs.hqrentalsoftware.com/doc-2501868). The check reads locations only.
- [Avis](https://developer.avis.com/getting-started) requires approved sandbox credentials. The check tests authentication and location responses only.

Neither check imports booking, price or fleet records.

## Travel data

Members can read /api/v1/integrations/travel. FastAPI refreshes each public source independently in memory. Data Sources shows the last successful checks. Stale results are labelled and missing observations stay blank. A restart reloads the feeds. These indicators stay separate from booking estimates and prices. Historical model training would require stored, timestamped versions of forecasts and releases.

- [TURIST2](https://www.statistikbanken.dk/TURIST2) covers guests across accommodation types excluding holiday cottages and marinas. [HOTEL2](https://www.statistikbanken.dk/HOTEL2) covers overnight stays at hotels with at least 40 beds. Both use all nationalities, region 084 and region 083. The service checks every six hours and shows up to twelve completed months with positive figures in both regions. Change compares the same month one year earlier, with no interpolation. Zero placeholders are omitted.
- [MET Norway](https://api.met.no/weatherapi/locationforecast/2.0/documentation) provides hourly and longer-range forecasts under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The app selects up to seven upcoming 12 UTC air temperatures near CPH and BLL. They are point forecasts, not daily highs. Refreshes are hourly or later if required by the provider's expiry header. Use a shared cache and an up-to-date contact in the User-Agent before scaling out.
- [BIL11](https://www.statistikbanken.dk/BIL11) counts passenger cars registered for rental in Denmark on 1 January, by weight. Years where the weight bands do not add up to the published total are omitted, currently 2023 and 2024. Refreshed daily.
- The Python holidays package generates the upcoming 365 days of Danish public holidays using Europe/Copenhagen dates. School closures and local events are excluded.

## Fleet planning

The Fleet Planner runs in the browser on public travel data and figures the user types in. Inputs stay in localStorage per organization and airport and are never sent to the API.

- Cars needed = rented cars on a normal day in the same month last year × (1 + growth) ÷ target share rented out, rounded up per class.
- Low and high growth are the smaller and larger of two official year-on-year changes: latest quarterly departures and overnight guests in the chosen month. The expected value is their average unless the user enters another.
- The yearly chart scales total rentals with monthly overnight guests in the region.

This is a planning estimate, not a trained forecast. Travellers are not rentals, sold-out days hide demand, and weight only approximates car size. Accuracy has not been tested against operator data.

## Application

See the [audit](audit.md) and [decision record](decisions/001-platform.md). The root TanStack Start layout owns the session, organization and per-request QueryClient. Supabase Auth provides password login. The browser sends the access token and selected organization to FastAPI. Logout clears cached data. Overview and Competitors share the product controls. Data Sources reads collection runs.

FastAPI verifies the token through Supabase Auth, starts a read-only transaction, switches to authenticated, binds the verified user ID for auth.uid(), then checks membership. Tenant queries also restrict the active organization. PostgreSQL RLS enforces membership independently. The CLI and browser share validation and batch matching. The CSV commit endpoint opens a separate read-write transaction. It requires explicit organization scope and checks admin membership again under RLS. The preview does not write or retain the uploaded file.

The repository resolves one product and a UTC time window. Analytics consumes one latest quote per competitor per observed day. Price forecasting and analyst modules are internal interfaces only. The Forecasting route uses separate tenant-scoped rental snapshots and weekly pickup baselines. See [rental operations](rental-days.md).

Before production, separate database logins, validate hosted Auth and RLS end to end, paginate the product catalog, add connection pooling and measure query plans under expected load. The CLI processes batches within a single transaction. A terminated process can leave a running collection record.

The Competitors route uses its own profile report plus the shared product filters and price history. Manual and CSV intake share validation, immutable batch matching and run recording. The server verifies admin membership inside the same transaction that writes a manual offer.
