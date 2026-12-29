# MarketPulse AI

## Goal and agreed scope

Create a polished, functional enterprise SaaS demo for predictive car rental market intelligence, initially focused on Copenhagen airport and city markets with prices in DKK.

The first release uses coherent sample market data and sample analyst responses, with no external integrations, real AI inference, sign-in, or persistent organization accounts. Show a discreet but clear “Demo data” indicator, and label analyst responses and forecasts as illustrative. Do not present simulated collection statuses as live connections.

The project currently has no application; the initial implementation will scaffold a web app.

## Visual direction

Use the supplied references for information hierarchy, compact KPI rows, geographical analysis, restrained line charts, and historical-versus-forecast uncertainty bands—not as embedded screenshots or a copied design.

- Background #F8FAFC; surfaces #FFFFFF; primary text #0F172A.
- Accent #2563EB; positive indicators #10B981; borders #E2E8F0.
- Inter typography, Lucide icons, compact headings, subtle dividers, restrained corners, and consistent spacing.
- Desktop-first density with readable tables and charts; adapt to smaller screens with a drawer navigation, stacked panels, and deliberate table scrolling.
- No gradients, glassmorphism, oversized headings, excessive rounded cards, generic AI imagery, or marketing filler.

## Build order

### 1. Shared application foundation

Scaffold the web app and establish reusable navigation, filter controls, KPI tiles, chart panels, badges, data tables, empty states, and detail drawers.

Create a collapsible sidebar containing all nine pages, an understated MarketPulse AI identity, and a compact organization area. Add a shared header with location, vehicle category, and date-range filters, plus a clear demo indicator. Filters retain their values across navigation and update relevant charts, tables, KPIs, forecasts, and insights consistently.

Use one deterministic sample dataset covering Copenhagen Airport and Copenhagen City, multiple vehicle categories, competitor observations, daily availability, market pricing, demand, and historical trends. Use a fixed dataset “as of” date so sample history and forecast windows remain coherent.

### 2. Overview — primary showcase

Deliver a carefully composed dashboard with:

- Compact market KPI row: average daily rental price, demand index, fleet availability, and market price movement, with period comparisons.
- Large market pricing trend chart comparing your illustrative organization with the market, using readable axes, legends, and hover details.
- Competitor pricing snapshot with price differences and availability.
- Demand forecast preview with an uncertainty band.
- Compact Copenhagen geographic market panel with airport and city markers; marker selection changes the location filter. Include wheel/pinch zoom and pan if the panel is an interactive spatial map.
- Concise illustrative intelligence cards and recent alerts with links to their relevant pages.

### 3. Competitors — primary showcase

Provide competitor comparison KPIs, a sortable and searchable pricing table, category and availability details, differences against your organization, and clear positioning indicators.

Selecting a competitor opens its historical pricing and availability detail. Allow selected competitors to be compared in a shared trend chart. Search and sort have visible effects; empty results receive a useful reset action.

Competitor names may represent familiar rental brands, but every observation is explicitly synthetic and makes no claim about their actual prices or availability.

### 4. Forecasting — primary showcase

Provide working 7-, 14-, and 30-day controls and a price/demand metric switch. Display historical observations as a solid line, future estimates as a dashed line, and illustrative uncertainty bounds as a shaded band.

Include hover details, forecast summary KPIs, explanatory drivers, and a compact forecast table. Changes to horizon, metric, category, and location update the view coherently. Explain that uncertainty bands are illustrative rather than statistically validated prediction accuracy.

### 5. Supporting pages

- **Market Intelligence:** Historical pricing and demand trends, volatility summaries, category breakdowns, and the same geographic context. Use interactive chart legends and shared filters.
- **Scenario Simulator:** Controls for price adjustment, demand shift, and fleet availability. Compare baseline and simulated price, bookings, utilization, and revenue; include reset and an explanation of assumptions. Clearly state this is a simplified illustrative model.
- **AI Analyst:** A polished conversational interface with suggested prompts, markdown-rendered sample responses, and structured observations grounded in the currently filtered demo data. Support follow-up prompts and clear conversation. Unsupported questions receive an honest demo limitation, not fabricated live analysis.
- **Alerts:** Filterable anomaly, competitor-change, and emerging-trend alerts with severity, timestamps, readable details, and working mark-read actions for the current session.
- **Data Sources:** Sample source inventory with coverage, collection cadence, last sample update, and demo status. Details explain the illustrated source; no fake connection or synchronization success.
- **Settings:** Organization display preferences, DKK formatting, appearance density, and notification preferences with working session-level apply/reset feedback. Clearly indicate preferences reset on refresh; do not imply saved account settings.

### 6. Polish and verification

Check all nine pages, navigation, sidebar collapse, cross-page filters, table sorting/search, competitor details, forecast horizons, simulator reset and calculations, analyst prompts, and alert actions.

Add small tests for the deterministic filtering, forecast horizons and ordered uncertainty bounds, competitor comparison calculations, and scenario assumptions. Verify baseline scenarios match baseline outputs and increasing price decreases estimated bookings when other assumptions are unchanged.

Exercise the main workflows in the running app at desktop and narrow widths. Fix build and runtime errors, and check chart readability, keyboard access, focus states, horizontal overflow, and consistency across pages.

## Technical details

- Use the scaffolded TanStack Start web stack, React, TypeScript, Tailwind, Lucide icons, and a reusable chart library such as Recharts.
- Use file-based pages and shared presentation elements; keep data generation, calculations, and tests outside the routes folder.
- Keep filter, search, sort, and tab state in URL parameters. Carry shared filters through navigation.
- Generate sample observations deterministically from one shared data module. Derive KPIs, comparisons, forecasts, alerts, and sample analyst observations from it rather than unrelated hard-coded numbers.
- Keep temporary interaction state in memory. No browser/device persistence or Cloud database is required for this agreed demo release.
- Use a lightweight, original local geographic presentation rather than requiring a paid map service or API key. If interactive, implement accessible location selection and controlled wheel/pinch zoom and pan.
- Do not install or call AI model services for sample analyst responses.

## Acceptance criteria

The initial view feels like a finished enterprise dashboard, not a landing page. All nine pages are reachable and visually cohesive. Overview, Competitors, and Forecasting receive the highest level of polish. Filters and controls meaningfully update the demo, figures agree across pages, and every simulated data source, analyst answer, and forecast is transparently labeled. No external credentials are required.

## Deferred

Live competitor collection, actual forecasting validation, real AI analysis, authentication, persistent preferences, scheduled alerts, and external integrations are outside this release.
