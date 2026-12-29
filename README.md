# MarketPulse AI

Monitor Danish car rental offers. Overview, Market Intelligence, Competitors, Forecasting and Data Sources read organization data from FastAPI. The application starts with no prices. The Fleet Planner estimates the cars needed per class next season. Two other navigation destinations remain placeholders. See [rental operations](docs/rental-days.md) for booking and fleet imports, historical evaluation and the Avis sandbox check. See [daily price feeds](docs/feeds.md) for private worker setup and licensing checks. Settings and sign-out are in the profile menu. Password reset emails link back to the app, so add each app origin (for example http://localhost:8080/) under Authentication, URL Configuration, Redirect URLs in Supabase.

## API connections

When the local UI uses a hosted API that lacks the new integrations, put `VITE_LOCAL_INTEGRATIONS=true` in the ignored `.env.development.local` and restart `npm run dev`. This requires the repository Python environment and matching server-side Supabase configuration. Open http://localhost:8080. Only integration requests use the loopback API on port 8185. Other requests still use VITE_API_URL. Remove the flag after the hosted API is updated. The standalone preview and production build ignore this override.

Market Intelligence also shows monthly guests and hotel nights in the Capital Region and Southern Denmark, seven upcoming temperature forecasts per airport and a Danish holiday calendar. No file upload or provider key is needed. See [travel data](docs/architecture.md#travel-data) for coverage.

Open Fleet Planner, choose an airport and month, then enter cars owned and cars rented on a normal day last year. See [fleet planning](docs/architecture.md#fleet-planning) for the method and its limits.

Open Market Intelligence for Statistics Denmark airport trends, even without price imports. Data Sources shows the last sync and provider checks. Use the [isolated rental preview](docs/rental-days.md) for local evaluation. See [integration access](docs/architecture.md#api-connections) before configuring any secrets.

## Install from the repository root

Use Node 24, npm and Python 3.12. PowerShell example with uv (or use a Python virtual environment with pip).

```powershell
npm ci
uv venv --python 3.12
uv pip install -r backend/requirements.txt
.\.venv\Scripts\Activate.ps1
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

On Unix activate with `source .venv/bin/activate`. Keep existing values when adding missing keys from [.env.example](.env.example). Restart both processes after changing configuration.

## Connect a development Supabase project

1. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY. Put the PostgreSQL connection URI from the same project in DATABASE_URL. Use the direct connection or session pooler with TLS and URL-encode password characters. Keep credentials server-side. Leave LOCAL_USER_ID blank and VITE_LOCAL_AUTH false.
2. On a fresh project apply all [migrations](supabase/migrations/) in filename order and [reference data](supabase/seed.sql) in the SQL Editor. Review existing tables for name conflicts first. Supabase already provides auth.users and auth.uid(). Never run scripts/local-*.sql against Supabase.
3. Create or choose a confirmed email/password user in Supabase Auth. Substitute the user UUID and company name in [create-workspace.sql](scripts/create-workspace.sql) and execute it once. Copy the returned UUID into ORGANIZATION_ID for CLI imports. The UI lists authorized organizations after login.
4. Start both processes below. An empty workspace is expected until the first import.

## Try browser imports in an isolated workspace

With the dependencies installed, run `python scripts/local_preview.py` from the activated environment. PostgreSQL 17 tools must be on PATH or set PG_BIN to their bin directory. On this Windows development machine the temporary tools are available via the following PowerShell command while the temporary directory exists.

```powershell
$env:PG_BIN = "$env:TEMP\mpai-tools\node_modules\@embedded-postgres\windows-x64\native\bin"
.\.venv\Scripts\python.exe scripts/local_preview.py
```

Open [local Data Sources](http://127.0.0.1:5182/data-sources). The preview runs a local administrator on loopback with FastAPI on 8182 and PostgreSQL on 55472. It uses no hosted credentials. It stores data under ~/.marketpulse-preview and initializes migrations only on first start. Stop with Ctrl+C. Keep the ports private. Use non-sensitive development files only.

## Import prices

An organization admin can download the empty CSV template in Data Sources. Expand the format guide for valid names, then select a file. Review counts and up to five new offers before choosing Import. Fix any reported lines in the source file and select it again. The dashboard and collection history refresh on success. See [data strategy](docs/data-strategy.md). A deployed workspace needs the [CSV migration](supabase/migrations/20261229000200_csv_import.sql) and the matching API before enabling the UI.

## Run locally

```sh
python -m uvicorn backend.app.main:app --reload
# In another terminal
npm run dev
```

Open [the app](http://localhost:8080), [API docs](http://127.0.0.1:8000/docs) or [health](http://127.0.0.1:8000/api/v1/health). WEB_ORIGIN must match the browser origin exactly. VITE_API_URL is the API origin without a trailing slash. Only public values may use VITE_.

From an activated shell run `python -m backend.app.collect path/to/prices.csv`. Use the [CSV contract](docs/data-strategy.md). Check Data Sources, then Overview. The operator connection needs write access. For deployment separate the writer process from the read API and use a restricted database login with permission to assume authenticated.

## Optional standalone PostgreSQL for local development

Use a separate local environment with both Supabase variables empty. Set POSTGRES_PASSWORD and DATABASE_URL (`postgresql://postgres:ENCODED_PASSWORD@127.0.0.1:54329/postgres`). Set VITE_LOCAL_AUTH=true, LOCAL_USER_ID=00000000-0000-4000-8000-000000000001 and ORGANIZATION_ID=00000000-0000-4000-8000-000000000002. Run `docker compose up -d --wait db`. Initialization runs only on a fresh volume. This creates one local identity and workspace without offers. Keep both servers on loopback. Never enable this identity on a shared server.

## Checks

```sh
npm run lint
npx tsc --noEmit
npm test
npm run build
ruff check backend
ruff format --check backend
python -m pytest backend/tests
```

Set TEST_DATABASE_URL to an isolated local PostgreSQL admin URI for integration tests. They create and drop randomly named test databases and may create the authenticated role. Without it, database tests skip. Never use hosted project credentials for these tests.

For the optional browser smoke test, use an isolated standalone stack, import backend/tests/sample.csv there only, install Playwright locally with `npm install --no-save --package-lock=false playwright`, run `npx playwright install chromium`, then `node scripts/smoke.cjs`. Set CHECK_CSV=true only on an empty isolated standalone workspace to exercise the browser upload using the fixture instead of preloading it. Set CHECK_LOGIN=true to test the login screen alone against a configured Supabase frontend.

See [architecture](docs/architecture.md), [API](docs/api.md), [database](docs/database.md), [roadmap](ROADMAP.md) and [original product direction](docs/product.md).

## Hosted development API

Follow the [Render Free setup](docs/render.md) to use the local frontend with a hosted FastAPI service.

## Vercel frontend

The personal test site is [mpai-marketpulse.vercel.app](https://mpai-marketpulse.vercel.app). It was deployed manually from prebuilt output. To publish an approved update from the linked project in PowerShell, run `$env:NITRO_PRESET="vercel"`, then `npm run build` and, on success, `vercel deploy --prebuilt --prod --archive=tgz`. Use the intended public Supabase configuration locally for prebuilt deploys. Remove the shell override afterwards with `Remove-Item Env:NITRO_PRESET`.

Use the repository root, Node 24 and `npm run build`. Vercel sets VERCEL=1, which selects Nitro's Vercel preset. Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for each deployment environment. Keep database credentials, import settings and local identity overrides off Vercel.

The browser uses same-origin /api/v1 requests. Nitro generates a private, uncached rewrite to the MPAI Render service in vite.config.ts. Direct local development still uses VITE_API_URL. To check the Vercel output locally, set NITRO_PRESET=vercel for one build and inspect .vercel/output/config.json.

After deployment check /api/v1/health and confirm /api/v1/organizations returns 401 without a session. On a phone, sign in, open the mobile menu and reload a nested route. Remove the development notice and noindex tag when the application is ready for public discovery.

## Manual competitor offers

In Competitors, an admin can choose Add offer, enter a full rental price or availability, review the details and save. Enter times in the browser's local zone. The comparison and history use UTC. Reuse the selected terms for another provider or clear the checkbox for a different product. Select a competitor to see its chart and latest 100 observations. The peer mean excludes the selected competitor. See [calculation rules](docs/data-strategy.md).

Use CHECK_MANUAL=true with scripts/smoke.cjs only on an empty isolated standalone workspace. This writes two test offers.
