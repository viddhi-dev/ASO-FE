# ASO Toolkit: frontend

Next.js (App Router, TypeScript strict, Tailwind CSS v4) for the free ASO tools.

This repo (ASO-FE) is cloned into the `frontend/` folder of the backend repo
[ASO-BE](https://github.com/viddhi-dev/ASO-BE), which holds the API, Docker Compose and the docs.
Paths like `../docs/setup-guide.md` below refer to that layout:

```bash
git clone https://github.com/viddhi-dev/ASO-BE.git aso-toolkit
cd aso-toolkit
git clone https://github.com/viddhi-dev/ASO-FE.git frontend
```
The UI theme (tokens, fonts, components) is ported from the existing `D:/frontend` project.

## Run locally (recommended)

Prerequisites: Node 24, pnpm 11 (`npm i -g pnpm@11.9.0`, or `corepack enable` in an Administrator
PowerShell), and the backend running in Docker (`docker compose up -d` from the repo root, API on
http://localhost:8100). If PowerShell blocks `pnpm` ("running scripts is disabled"), run
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once. Full walkthrough: `../docs/setup-guide.md`.

```bash
cp .env.example .env.local   # first time only
pnpm install
pnpm dev                     # http://localhost:3100
```

The footer badge shows **API connected v0.1.0** when the backend is reachable through
the `/api` rewrite, or **API offline** when it is not.

## Scripts

| Command          | What it does                                      |
| ---------------- | ------------------------------------------------- |
| `pnpm dev`       | Dev server with hot reload on port 3100           |
| `pnpm build`     | Production build (`output: 'standalone'`)         |
| `pnpm start`     | Serve the production build on port 3100           |
| `pnpm lint`      | ESLint (Next.js core-web-vitals + TypeScript)     |
| `pnpm typecheck` | Generate route types, then `tsc --noEmit`         |
| `pnpm test`      | Vitest + Testing Library (jsdom)                  |
| `pnpm test:e2e`  | Playwright e2e specs in `e2e/` (headless)         |
| `pnpm test:e2e:headed` | Same, in a visible Chromium window (PowerShell: `$env:PW_SLOWMO=500; pnpm test:e2e:headed` slows it down) |
| `pnpm test:e2e:ui`     | Playwright UI mode                          |

First time only, before `pnpm test:e2e`: `pnpm exec playwright install chromium` (without it Playwright fails
with "Executable doesn't exist"). Full e2e guide, including how to reproduce the CI run:
`../docs/setup-guide.md`, "End-to-end tests (Playwright)".

## How API calls work

Browser code calls relative paths only, for example `apiGet('/v1/health')` from `src/lib/api.ts`
requests `/api/v1/health`. `next.config.ts` rewrites `/api/:path*` to
`${API_INTERNAL_URL}/api/:path*`, so there is no CORS setup and no API URL in browser code.
The readiness probe `/api/v1/health/ready` is internal only: through this proxy it returns 404
(call it on the API port, http://localhost:8100, instead). `next.config.ts` also sets the
security headers (X-Frame-Options, CSP frame-ancestors, nosniff, ...; HSTS in production only).
Every API error has the shape `{"error": {"code": "...", "message": "..."}}` and is thrown
as an `ApiError`.

## Environment

| Variable               | Where       | Default                 | Notes                                     |
| ---------------------- | ----------- | ----------------------- | ----------------------------------------- |
| `API_INTERNAL_URL`     | server only | `http://localhost:8100` | Use `http://api:8000` inside compose      |
| `NEXT_PUBLIC_SITE_URL` | public      | `http://localhost:3100` | Canonical URLs, sitemap, robots           |
| `NEXT_WATCH_POLL_MS`   | dev only    | unset                   | File polling for Docker on Windows mounts |

`API_INTERNAL_URL` and `NEXT_PUBLIC_SITE_URL` are read when `next dev` starts and are baked
in by `next build`; pass them as build args to the `prod` Docker stage.

## Layout

```
src/app/            routes: /, /tools, /tools/<tool>, not-found, robots.txt, sitemap.xml
src/components/     ui.tsx (Button, Badge, Panel, ...), Select, CountrySelect, AppSearch,
                    ResultsTable, ToastProvider, ApiStatus, header/footer, sections
src/components/keyword-density/
                    KeywordDensityTool (form + results) and its parts: mode tabs, store toggle,
                    field inputs with counters, target keyword chips, density/target tables,
                    warnings, highlighted text
src/lib/            api.ts, tools.ts (tool catalog), site.ts, countries.ts, csv.ts
src/lib/keyword-density/
                    stores.ts (field limits, languages, caps; mirror GET /api/v1/keyword-density/config),
                    schema.ts (zod form schema + request builder), api.ts (analyze call + hook),
                    normalize.ts + highlight.ts (the engine's text rules; phrase occurrences for <mark>),
                    segments.ts, content.ts (hints, examples)
src/types/          shared TypeScript types (keywordDensity.ts mirrors the keyword density API)
src/test/           Vitest setup, renderWithQuery/mockFetch, fixtures/ (mock API responses, also used by e2e)
```

API JSON keys are camelCase (for example `targetKeywords`, `fullDescription`).

## Docker

`Dockerfile` stages: `dev` (runs `pnpm dev` on 3100) and `prod` (standalone `node server.js`
on 3100, non-root). The compose `web` service uses the `dev` stage under the `web` profile;
day to day, run the frontend with `pnpm dev` on the host instead.
