**File:** `estapath-frontend/AGENTS.md`

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Working on Estapath (frontend)

**Read first:** `../estapath-backend/CLAUDE.md`. It covers the source of truth (spec, PROGRESS, RUNBOOK, docs), the standing rules, testing, the money rule and the speed budgets. They all apply here.

Frontend conventions:
- **Words and placeholders live in `src/resources/`**, never inline. Placeholders start "e.g.", with phone examples from the market file.
- **Enums in `src/utils/enums/`, one file per part of the app, imported from `@/utils/enum`** (it passes them all on), never string unions. A new enum goes in its part's file, so a page brings only its own. Types go in `src/types/*.d.ts`.
- **`cn` only joins classes; the last one doesn't win.** Two classes for the same property never meet: a look a screen may change is a `ui-…` class in the components layer of `src/app/globals.css` (`tests/unit/classNames.test.ts` checks every list).
- **Links inside the signed-in app use `components/shared/PageLink`**, not `next/link`, so that the menu's screens are fetched ahead first (doc 18 §B).
- **Requests go through `useHttp`.** Every write gets an Idempotency-Key automatically. A write that times out shows "This may have been saved. Check below." and the form reads the record again (`onTimeout`). Payment and sale forms keep their key across a reload (`useIdempotencyKey(persistAs)`).
- **Design system:** the tokens in `src/app/globals.css` and the shared components in `src/components/shared/`; never a raw `<select>` (use `Select`). Touch targets are at least 48 px. Estapath AI uses the violet tokens. The UI-M rules are in `../estapath-backend/docs/design/`.
- **Money is shown from integer minor units** (`src/utils/money.ts`), with tabular figures. Never optimistic updates for money.
- **Tests:**
  - `npm test` (Vitest);
  - `npm run test:e2e`: the e2e suite, on the backend's in-memory server;
  - `npm run walkthrough`, `npm run design:shots` and `npm run perf:pages` run against the Docker stack on the local test database (RUNBOOK §3).
- **Lint and types:** `npm run lint` and `npm run typecheck` must be clean.
