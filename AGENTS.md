# MarketPulse AI

Build trustworthy Danish car rental intelligence incrementally. Read README.md and docs/architecture.md before changing boundaries. Preserve the restrained enterprise design in light and dark mode and existing local work.

- Use TanStack Start file-based routes and the shared root shell. Keep navigation filters, search, sort and tabs in URL state. Keep session preferences and read state in root context. Theme, compact layout, the collapsed sidebar, the chosen organization and Fleet Planner inputs are the exceptions and persist in localStorage.
- Take colors from the tokens in src/styles.css instead of fixed palette classes, so both themes work. Use the skeletons in src/components/market/loading.tsx for loading states, src/lib/format.ts for dates and numbers, and StatusBadge and SortHeader in src/components/market/table.tsx for tables.
- Keep URL parsing in src/lib/market-data.ts, shared presentation in src/components/market, API contracts in src/services and frontend tests in src/test.
- Use only authorized API data. Keep synthetic prices confined to automated tests. Never fall back to fixtures on error.
- Keep calculations in backend/app/analytics.py. Validate product equivalence and never overwrite historical observations. Include migration, access and calculation tests for changes.
- Use versioned SQL migrations and RLS. Keep secrets server-side. Do not deploy or modify production data without approval.
- Treat applied migrations as immutable. The foundation and CSV import migrations have already run on MPAI. Add a new timestamped file under supabase/migrations for every schema change. Verify the target project against VITE_SUPABASE_URL before using any machine-wide credentials.
- Use npm and Python 3.12. Run the README checks and update documentation, ROADMAP.md and CHANGELOG.md. Write source and documentation in English.
