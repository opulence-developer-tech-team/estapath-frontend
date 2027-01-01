**File: `README.md`**

# estapath-frontend

**Estapath: the AI sales and collections assistant for property developers.**

This is its web app (Next.js 16). The API, the project spec, progress, the runbook and the architecture docs live in the backend repository, **estapath-backend**. Start there:

- `estapath-backend/PROJECT_SPEC.md`: what Estapath is
- `estapath-backend/PROGRESS.md`: what is built
- `estapath-backend/RUNBOOK.md`: how to run everything
- `estapath-backend/docs/architecture/`: design and conventions

Clone both repositories side by side (`estapath-backend/` and `estapath-frontend/` in the same folder). `docker compose up` in estapath-backend builds this app from `../estapath-frontend` (change it with `FRONTEND_PATH`).

## Run locally

```bash
nvm use                      # Node 24
npm ci
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:4000, APP_URL=http://localhost:3000
npm run dev                  # http://localhost:3000
```

The API must be running: `npm run dev:memory` in estapath-backend gives you one with demo accounts and no Docker (see its RUNBOOK.md).

## Checks

```bash
npm run typecheck            # generates Next's route types first, so it works on a fresh clone
npm run lint
npm test                     # unit tests (Vitest, tests/unit)
npm run build
npm run test:e2e             # Playwright, phone-sized viewport
```

`npm run test:e2e` starts the backend's in-memory API on :4100 (from `../estapath-backend`, or `BACKEND_PATH`) and this app on :3100, then runs `e2e/`. The first time, install the browser with `npx playwright install chromium`.

## Conventions

These follow conversion-tool:

- `src/app` holds route groups: `(auth)`, `(dashboard)` and `platform-admin`.
- `src/components/<area>` holds the components.
- `src/hooks/useHttp.ts` sends every request. Paths are relative to `/api/v1`. `src/lib/axios.ts` (our own, over `fetch`) refreshes the session once on a 401.
- `src/constants` holds routes, API paths and rules. `src/resources` holds all UI text. `src/types/*.d.ts` holds all types.
- `src/utils/enums/` holds enums, passed on by `src/utils/enum.ts`. Enums shared with the API say "Mirrors … in estapath-backend/…".
- `src/store/redux` creates one store per tab.
- `src/proxy.ts` sends signed-out visitors to sign in, using the session hint cookie.
- `process.env` is read only in `src/lib/config.ts`.
