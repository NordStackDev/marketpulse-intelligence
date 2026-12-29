# MarketPulse AI roadmap

## Completed locally

- [x] Audit, shared routing, typed API client, URL filters and error states
- [x] Supabase sign-in integration, organization selection and PostgreSQL RLS
- [x] CSV ingestion, immutable history, market comparisons and collection history
- [x] Analytics tests, persistence baseline, CI configuration and browser smoke script
- [x] Local admin CSV upload, template, validation, duplicate detection and atomic import

- [x] Competitor profiles, daily peer comparisons, intraday history and manual offer entry

## Active milestone

- [ ] Connect a development Supabase database and verify two real users across isolated workspaces
- [ ] Import a licensed CSV and review rental terms and totals with a rental operator
- [x] Verify the CSV migration in MPAI Supabase
- [ ] Verify a signed-in CSV import from localhost against the hosted API with authorized data

## Planned

- [ ] Add scheduled authorized providers, quality monitoring and alerts
- [ ] Extend market intelligence, organization settings and role administration
- [ ] Measure baseline errors in walk-forward tests before releasing forecasts
- [ ] Add booking and capacity data before demand scenarios
- [ ] Introduce a read-only analyst with source citations and explicit approval for actions

## Hosting

- [x] Prepare Vercel frontend output and show development notices on sign-in and workspace pages
- [x] Publish personal test frontend on Vercel and verify the Render proxy and unauthenticated access controls
- [ ] Verify the hosted login and organization data on a physical phone

- [x] Prepare Render Free Blueprint
- [x] Connect Render to GitHub and verify the hosted API with Supabase
