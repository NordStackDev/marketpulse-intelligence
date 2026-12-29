# Initial audit · 2026-12-29

The working tree already contained local edits, removals of Lovable files, new routes and an npm lockfile. Preserve these. Node 24, npm, Vite 8, Nitro, React 19, TanStack Start and Query, Tailwind 4, Radix UI and Recharts are installed. Bun files also exist. Keep the frontend in place.

All nine routes rendered PagePlaceholder. The shared shell had hardcoded demo identities, four unread alerts and a static update time. market-data.ts contains deterministic simulations. Numeric URL ranges could disappear during search parsing. Shell and data functions were compressed into long lines. No backend, migrations or import pipeline existed.

Baseline on Windows: one Vitest route match passed, TypeScript and production build succeeded. ESLint reported 4,731 fixable formatting errors including CRLF and seven warnings. Docker Desktop was offline.

Sequence: separate demo and HTTP reads, connect Overview and Competitors, implement a typed API, add tenant-scoped PostgreSQL storage, import and exercise CSV data, then test analytics and a persistence baseline.
