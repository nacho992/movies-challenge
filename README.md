# Movies Challenge

Movies and TV explorer built with **Angular 22**, a **hexagonal architecture**, and an in-house
**SCSS design system**. Data comes from [TMDB](https://www.themoviedb.org/), which is proxied by a
serverless function so the API token never reaches the browser.

Features: home feed with a clickable hero carousel, movie/TV grids with infinite scroll, details
with cast and trailers, search with history, and a **person filmography** page at `/person/:id`
built from TMDB's `combined_credits` (deduped client-side).

## Stack

| Layer       | Choice                                              |
| ----------- | --------------------------------------------------- |
| Framework   | Angular 22 (standalone, zoneless, signals)          |
| Language    | TypeScript 6, strict templates                      |
| Styling     | Own SCSS design system + Angular CDK primitives     |
| State       | Signals, `rxResource`, use cases. No global store   |
| API         | TMDB v3, proxied at `/api/tmdb/*`                   |
| Unit tests  | Vitest (official `@angular/build:unit-test` runner) |
| E2E         | Playwright                                          |
| Lint/format | ESLint (`angular-eslint`) + Prettier                |
| Runtime     | Node 24 LTS                                         |

## Architecture

```
src/app/
  domain/            # models + ports. No Angular, no HttpClient.
  application/       # use cases. Orchestrate ports.
  infrastructure/    # adapters: TMDB HTTP repository, localStorage history.
  presentation/
    core/            # shell: nav bar, footer, toast container
    shared/          # dumb UI: media card, slides row, tabs, dialog, rating…
    features/        # home, movies, tv, details, search
  app.config.ts      # composition root
  app.routes.ts      # lazy standalone routes
src/styles/          # design system: abstracts, base, components, layout
functions/           # shared proxy handler + Firebase Function
netlify/functions/   # Netlify Function adapter
```

Dependency rule: `domain ← application ← infrastructure / presentation`. TMDB DTOs (`snake_case`)
never leave `infrastructure`; the UI only sees normalized camelCase models.

## Getting started

Requirements: **Node 24** (see `.nvmrc`) and npm.

```bash
npm install
cp .env.example .env    # set TMDB_API_KEY (v3 key) or TMDB_TOKEN (v4 bearer token)
npm start               # http://localhost:4200
```

`proxy.conf.cjs` loads `.env` automatically. The dev server proxies `/api/tmdb/*` to TMDB, adding
either `?api_key=` or the `Authorization: Bearer` header. Credentials are never compiled into the
bundle, and `.env` is gitignored.

> The historical TMDB key is still present in old commits. Rotating it in the TMDB dashboard is
> recommended when you have a moment.

## Scripts

| Script                 | Purpose                                                              |
| ---------------------- | -------------------------------------------------------------------- |
| `npm start`            | Dev server with the TMDB proxy                                       |
| `npm run build`        | Production build (PWA service worker included)                       |
| `npm test`             | Vitest unit tests                                                    |
| `npm run lint`         | ESLint over TS and Angular templates                                 |
| `npm run e2e`          | Playwright smoke tests (run `npx playwright install chromium` first) |
| `npm run format`       | Prettier write                                                       |
| `npm run format:check` | Prettier check                                                       |

## Serverless proxy

The frontend only calls `/api/tmdb/*`. Both adapters share the same framework-agnostic handler in
`functions/src/shared/tmdb-proxy.ts`, which:

- validates the path (no absolute URLs, no `..`),
- uses `TMDB_TOKEN` as `Authorization: Bearer` when present, otherwise `TMDB_API_KEY` as `?api_key=`,
- strips any client-supplied `api_key`,
- forwards the query string and response,
- returns `500` when no credential is configured and `502` when TMDB is unreachable.

Adapters:

- **Netlify** — `netlify/functions/tmdb.ts`, routed with `config.path = '/api/tmdb/*'`.
- **Firebase** — `functions/src/index.ts`, exposed as the `tmdb` function and rewritten in
  `firebase.json`.

Set the credential in each platform:

- **Netlify**: site settings → Environment variables → `TMDB_API_KEY` (v3 key). Scope it to
  Functions (and Builds if you run the function locally with `netlify dev`).
- **Firebase**: `firebase functions:secrets:set TMDB_API_KEY`, then deploy. The function declares
  the secret, so a missing value fails the deploy instead of leaking a broken proxy.

Keep `.env` out of git; it only exists for local development.

## Deploy

- Netlify: build `npm run build`, publish `dist/movies-challenge/browser`.
  The function lives in `netlify/functions/tmdb.ts` and is routed by its `config.path`.
- Firebase: `npm --prefix functions run build` then `firebase deploy`.
  Cloud Functions requires the Blaze plan.

## Tests

Unit tests cover the TMDB mappers, the paginated feed, movie use cases, and the rating badge.
Playwright covers the shell, routes, multi-column loading skeletons, nav/search popovers (outside
click + Escape), hero navigation, the cast scroller, person filmography, and a mocked-API run of the
home feed, details, tabs and trailer dialog.

```bash
npm test
npx playwright install chromium
npm run e2e
```

## Notes on the migration

This project was rewritten from an Angular 11 / Bootstrap 5 / NgRx codebase:

- NgModules → standalone components, lazy `loadComponent`, `withComponentInputBinding`.
- Bootstrap + ng-bootstrap + Bootstrap JS → own SCSS tokens/components, CDK for overlay/dialog.
- 4 duplicated card components → one `MediaCard`.
- 3 overlapping API services → repositories behind ports.
- NgRx (used only for search history) → `SearchHistoryRepository` over `localStorage`.
- `window.onscroll`/`document.querySelector` hacks → signals, host listeners, `IntersectionObserver`.
- Protractor/Karma/TSLint → Playwright/Vitest/ESLint.
- Hardcoded TMDB token → serverless proxy.
