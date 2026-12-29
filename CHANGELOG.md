# Changelog

## Unreleased · 2026-12-29

- Fixed local Market Intelligence when the configured Render API lacks the airport and travel endpoints. The optional local API retains Supabase session and organization checks.

- Added monthly Danish tourism and hotel comparisons, MET Norway forecasts and Danish holidays to Market Intelligence with source status in Data Sources.

- Added automatic Statistics Denmark airport trends, freshness indicators and admin-only HQ and Avis connection tests.

- Added daily booking and fleet imports, a seven-day pickup baseline with historical errors, and a standalone Avis sandbox connectivity check.
- Replaced illustrative data and dashboard placeholders with authenticated price monitoring, competitor comparisons and import history.
- Added a FastAPI service, Supabase migration, reference data and local PostgreSQL setup.
- Added atomic CSV import, analytics, a persistence baseline and test automation.
- Kept TanStack Start routes and npm. Removed application dependence on simulated offers.
- Added a Render Free Blueprint for the development API and documented deployment.
- Added Vercel frontend output with same-origin routing to Render, development notices and noindex metadata.
- Added local admin CSV upload with read-only previews, conflict checks, a downloadable template and dashboard refresh.
- Added a profile menu and a Settings page for name, password, theme, compact layout and signing out of all devices.
- Added a Fleet Planner that estimates cars per class from the company's own rentals, official Danish travel growth and seasonality, beside the national rental fleet by weight. It replaces the Scenario Simulator placeholder.
- Added key points for the chosen airport to the top of Market Intelligence: cheapest supplier, last season, next long break and travel direction.
- Redesigned Market Intelligence with separate scales per airport and region, year-on-year comparisons, holiday breaks, a daily price range chart and plain-language labels. Exact figures stay available in tables.
- Added password reset by email, sortable price tables, readable rental periods with separate terms, and overview cards that name the cheapest supplier and the latest change.
- Grouped unfinished pages under More with a Soon badge, kept results on screen while filters update, and remembered the organization and sidebar per browser.
- Added light, dark and system themes, bordered loading skeletons, clearer empty and error states, larger text and a labelled sign-in form.
- Added a separate RLS migration for browser imports and shared set-based matching with the operator CLI.
- Added competitor profiles with peer comparisons, closing price history and reviewed admin entry of individual offers. Manual runs appear in Data Sources.
