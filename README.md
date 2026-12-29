# MarketPulse AI

Monitor Danish car rental offers. Overview, Competitors and Data Sources read organization data from FastAPI. The application starts with no prices. Six other navigation destinations remain placeholders.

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
2. On a fresh project run [the migration](supabase/migrations/20261229000100_foundation.sql) once and [reference data](supabase/seed.sql) in the SQL Editor. Review existing tables for name conflicts first. Supabase already provides auth.users and auth.uid(). Never run scripts/local-*.sql against Supabase.
3. Create or choose a confirmed email/password user in Supabase Auth. Substitute the user UUID and company name in [create-workspace.sql](scripts/create-workspace.sql) and execute it once. Copy the returned UUID into ORGANIZATION_ID for CLI imports. The UI lists authorized organizations after login.
4. Start both processes below. An empty workspace is expected until the first import.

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

For the optional browser smoke test, use an isolated standalone stack, import backend/tests/sample.csv there only, install Playwright locally with `npm install --no-save --package-lock=false playwright`, run `npx playwright install chromium`, then `node scripts/smoke.cjs`. Set CHECK_LOGIN=true to test the login screen alone against a configured Supabase frontend.

See [architecture](docs/architecture.md), [API](docs/api.md), [database](docs/database.md), [roadmap](ROADMAP.md) and [original product direction](docs/product.md).

## Hosted development API

Follow the [Render Free setup](docs/render.md) to use the local frontend with a hosted FastAPI service.
