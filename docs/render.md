# Render Free development API

1. Complete [Supabase setup](../README.md#connect-a-development-supabase-project). Keep database credentials out of Git.
2. In the Render dashboard choose New → Blueprint. Connect NordStackDev/marketpulse-intelligence, branch main, with render.yaml at the repository root. Check that the plan is Free and the region is Frankfurt.
3. Enter DATABASE_URL for the Supabase session pooler with TLS, VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY when prompted. Use a dedicated API login allowed to assume authenticated. Never set LOCAL_USER_ID. No new database or background worker is required.
4. Apply the Blueprint. Check /api/v1/health for HTTP 200 and /api/v1/organizations for HTTP 401 without a session. Health checks process liveness only. Sign in to confirm membership and database access.
5. Copy the actual HTTPS origin from Render into VITE_API_URL in the local .env and restart npm run dev. WEB_ORIGIN on Render must match the browser origin exactly. It defaults to http://localhost:8080. Replace it when hosting the frontend.

The Blueprint deploys after passing main branch checks. Confirm the GitHub integration can see checks. The free instance sleeps when idle, so the first request can take about a minute. Run CSV imports from a trusted local shell. Do not rely on the service filesystem for storage.

See [Render Blueprints](https://render.com/docs/blueprint-spec) and [Free instance limits](https://render.com/docs/free).
