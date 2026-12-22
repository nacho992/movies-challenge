# Movies Challenge

Movies and TV explorer built with **Angular 22**, a **hexagonal architecture**, and an in-house
**SCSS design system**. Catalog data comes from [Trakt](https://trakt.tv/), proxied by Netlify
Functions so the API credentials never reach the browser. TMDB stays server-side: the
`/api/lookup/*` proxy resolves a missing Trakt `ids.tmdb`, enriches detail galleries with TMDB
images and serves the Spanish person biography, and `movies-backend` keeps TMDB as the fallback
comments provider.

Features: home feed with a clickable hero carousel, movie/TV grids with infinite scroll, details
with cast and trailers, search with history, i18n (English/Spanish) with client-side translation of
Trakt text, and a **person filmography** page at `/person/:id` built from Trakt people plus their
movies and shows (deduped client-side).

Movies Challenge is not endorsed or certified by Trakt.

## Stack

| Layer       | Choice                                                         |
| ----------- | -------------------------------------------------------------- |
| Framework   | Angular 22 (standalone, zoneless, signals)                     |
| Language    | TypeScript 6, strict templates                                 |
| Styling     | Own SCSS design system + Angular CDK primitives                |
| Animation   | CSS/Web Animations for chrome; GSAP (Flip) in details          |
| State       | Signals, `rxResource`, use cases. No global store              |
| API         | Trakt API v2 at `/api/trakt/*`; TMDB lookup at `/api/lookup/*` |
| Backend     | `movies-backend` (Trakt primary comments, TMDB fallback)       |
| Unit tests  | Vitest (official `@angular/build:unit-test` runner)            |
| E2E         | Playwright                                                     |
| Lint/format | ESLint (`angular-eslint`) + Prettier                           |
| Runtime     | Node 24 LTS                                                    |

## Architecture

```
src/app/
  domain/            # models + ports. No Angular, no HttpClient.
  application/       # use cases, i18n + translation services.
  infrastructure/    # adapters: Trakt HTTP repository/mappers, AI, localStorage history.
  presentation/
    core/            # shell: nav bar, footer, toast container
    shared/          # dumb UI: media card, slides row, tabs, dialog, rating…
    features/        # home, movies, tv, details, search, person
  app.config.ts      # composition root
  app.routes.ts      # lazy standalone routes
src/styles/          # design system: abstracts, base, components, layout
docs/design.md       # design language: tokens, glass levels, motion, rules
netlify/functions/   # Netlify Function adapters
netlify/shared/      # framework-agnostic Trakt, lookup and AI proxy handlers
```

Dependency rule: `domain ← application ← infrastructure / presentation`. Trakt DTOs (`snake_case`)
never leave `infrastructure`; the UI only sees normalized camelCase models.

## Getting started

Requirements: **Node 24** (see `.nvmrc`) and npm.

```bash
npm install
cp .env.example .env    # set TRAKT_CLIENT_ID, plus TMDB_TOKEN or TMDB_API_KEY for /api/lookup
npm start               # https://localhost:4200 (mkcert)
```

`proxy.conf.cjs` loads `.env` automatically. The dev server proxies:

- `/api/trakt/*` to Trakt, injecting `trakt-api-key` from `TRAKT_CLIENT_ID` and `trakt-api-version: 2`.
- `/api/lookup/*` to TMDB only for the missing-`ids.tmdb` fallback, adding either `?api_key=` or the
  `Authorization: Bearer` header.
- `/api/ai/*` to the local `movies-backend` (Trakt primary comments, TMDB fallback).

Credentials are never compiled into the bundle, and `.env` is gitignored. Do not commit, echo or
print `.env`.

> The historical TMDB key is still present in old commits. Rotating it in the TMDB dashboard is
> recommended when you have a moment.

## Scripts

| Script                 | Purpose                                                              |
| ---------------------- | -------------------------------------------------------------------- |
| `npm start`            | Dev server with the Trakt, lookup and AI proxies                     |
| `npm run build`        | Production build (PWA service worker included)                       |
| `npm test`             | Vitest unit tests                                                    |
| `npm run lint`         | ESLint over TS and Angular templates                                 |
| `npm run e2e`          | Playwright smoke tests (run `npx playwright install chromium` first) |
| `npm run format`       | Prettier write                                                       |
| `npm run format:check` | Prettier check                                                       |
| `npm run pwa:assets`   | Regenerate PWA icons and the iOS startup-image set                   |

### PWA assets

PWA art is generated from vector sources; never edit the generated PNGs or the
`pwa:splash` block in `src/index.html` by hand.

- Sources: `src/assets/icons/icon.svg` (app icon, maskable mark and splash mark) and
  `src/assets/icons/icon-maskable.svg` (art scaled into the maskable safe zone).
- Device profiles: the `IOS_DEVICES` list in `scripts/generate-pwa-assets.mjs` covers current
  iPhones and iPads in portrait and landscape.
- Run `npm run pwa:assets` after changing either SVG or the device list. The script regenerates
  `src/assets/icons/*` (72–512 `any`, maskable 192/512, `apple-touch-icon.png`), `src/assets/logo.jpg`,
  `src/assets/og-image.jpg` (1200×630 social preview), the complete `src/assets/splash/*` set, and
  rewrites the `apple-touch-startup-image` links between the `pwa:splash:start` /
  `pwa:splash:end` markers in `src/index.html`.
- `src/robots.txt` is copied to the site root so social crawlers get a real allow-all robots file
  instead of the SPA fallback HTML. The Open Graph/Twitter tags in `src/index.html` point to the
  1200×630 `og-image.jpg`; after a metadata change, re-scrape with Facebook Sharing Debugger
  because failed previews stay cached per URL.
- Android uses the manifest maskable icons with `background_color`; iOS only honours
  `apple-touch-startup-image` links, which the script emits with device-width, device-height,
  pixel ratio and orientation media queries.

## Serverless proxies

The browser only calls same-origin `/api/trakt/*`, `/api/lookup/*` and `/api/ai/*`.

### Trakt catalog proxy

`netlify/functions/trakt.ts` delegates to `netlify/shared/trakt-proxy.ts`, which:

- validates the path (no absolute URLs, no `..`, no backslashes),
- injects `trakt-api-key` (`TRAKT_CLIENT_ID`), `trakt-api-version: 2`, `Content-Type`, `Accept`
  and a `User-Agent`,
- strips any client-supplied `trakt-api-key`, `client_id` or `api_key`,
- forwards the query string, response and Trakt pagination headers,
- returns `500` when no client id is configured and `502` when Trakt is unreachable.

Set `TRAKT_CLIENT_ID` in Netlify → **Site configuration → Environment variables**, scoped to
**Functions** and **All deploy contexts**.

### TMDB fallback lookup

`netlify/functions/lookup.ts` delegates to `netlify/shared/tmdb-lookup-proxy.ts`. It is restricted
to the minimal TMDB endpoints needed to resolve a missing Trakt `ids.tmdb` (`find` by IMDB id and
`search/movie` or `search/tv` by title/year), to enrich details with TMDB images
(`movie/{id}/images`, `tv/{id}/images`) and to serve the localized Spanish person biography
(`person/{id}?language=es-MX`; only `language` is accepted for that path). It:

- uses `TMDB_TOKEN` as `Authorization: Bearer` when present, otherwise `TMDB_API_KEY` as `?api_key=`,
- strips client-supplied credentials and arbitrary upstream query params,
- returns `500` when no TMDB credential is configured and `502` when TMDB is unreachable.

`/api/lookup` still requires `TMDB_TOKEN` or `TMDB_API_KEY` server-side in Netlify, scoped to
**Functions** and **All deploy contexts**. Trakt catalog traffic never uses these credentials.

### AI summary proxy

`netlify/functions/ai.ts` forwards `/api/ai/*` to `MOVIEREVIEWS_API_URL` (the deployed
`movies-backend`), preserving the real client IP for rate limiting. In `movies-backend`, Trakt is
the primary comments provider and TMDB is the fallback comments provider; Render therefore keeps
`TRAKT_CLIENT_ID` plus `TMDB_TOKEN` or `TMDB_API_KEY` in its backend environment. Routes and
database keys remain TMDB ids.

Keep `.env` out of git; it only exists for local development.

## Deploy

- Netlify: build `npm run build`, publish `dist/movies-challenge/browser`.
  Functions live in `netlify/functions/` and route via their `config.path`: `trakt.ts` (`/api/trakt/*`),
  `lookup.ts` (`/api/lookup/*`), `ai.ts` (`/api/ai/*`) and `keep-alive.ts`.
  Configure `TRAKT_CLIENT_ID`, `TMDB_TOKEN` or `TMDB_API_KEY` (lookup fallback), and
  `MOVIEREVIEWS_API_URL` for Functions on all deploy contexts. Deploy Previews are built
  automatically for pull requests; merging to the production branch publishes the site.
- Render (`movies-backend`): configure `TRAKT_CLIENT_ID` (primary comments) and `TMDB_TOKEN` or
  `TMDB_API_KEY` (TMDB fallback comments).

## Data source and attribution

Movie, TV, people, images and raw comments data are provided by [Trakt](https://trakt.tv/) through
the Trakt API ([API docs](https://trakt.docs.apiary.io/)). This product is not endorsed or certified
by Trakt. TMDB is used server-side only for the missing-id lookup fallback, the detail image viewer gallery
(exclusively TMDB; Trakt still supplies card/hero artwork, covers and cast photos), and fallback
comments in `movies-backend`.

## Tests

Unit tests cover the Trakt mappers, i18n dictionaries and translation fallback, the paginated feed,
use cases, and the rating badge. Playwright covers the shell, routes, multi-column loading
skeletons, nav/search popovers (outside click + Escape), hero navigation, the cast scroller, person
filmography, the poster deck and still viewer, and a mocked-API run of the home feed, details, tabs
and trailer dialog.

```bash
npm test
npx playwright install chromium
npm run e2e
```

Proxy handler tests run directly with Vitest:

```bash
npx vitest run netlify/shared/trakt-proxy.spec.ts netlify/shared/tmdb-lookup-proxy.spec.ts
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
- Hardcoded TMDB token → server-side proxies (Trakt catalog + TMDB fallback lookup).
