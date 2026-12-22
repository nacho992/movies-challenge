# movies-challenge — agent guide

Operating manual for AI agents working on **movies-challenge**: an Angular 22 Movies & TV
explorer (standalone, zoneless, signals) fed by Trakt through serverless proxies. TMDB stays
server-side only for the `/api/lookup` missing-id fallback, detail gallery images and the Spanish
person biography, and as fallback
comments provider in `movies-backend`. `README.md` is the human-facing deep dive (stack, migration notes, deploy
details); this file is the short version every session loads. Keep both in sync when the
architecture changes.

Movies Challenge is not endorsed or certified by Trakt.

## Commands

| Task                                           | Command                                                          |
| ---------------------------------------------- | ---------------------------------------------------------------- |
| Dev server (Trakt + lookup proxies included)   | `npm start` → `https://localhost:4200` (mkcert cert in `certs/`) |
| Production build (PWA service worker)          | `npm run build` → `dist/movies-challenge/browser`                |
| Unit tests (Vitest, official Angular runner)   | `npm test`                                                       |
| Lint (ESLint + angular-eslint, with templates) | `npm run lint`                                                   |
| E2E smoke tests (Playwright, Chromium)         | `npx playwright install chromium` once, `npm run e2e`            |
| Format                                         | `npm run format` (write) · `npm run format:check` (verify)       |
| Regenerate PWA icons + iOS splash set          | `npm run pwa:assets`                                             |

- Node 24 (`.nvmrc`).
- Playwright starts the dev server itself (`webServer.command: npm start`) and reuses an
  already-running one outside CI. E2E specs live in `e2e/` (`smoke.spec.ts`, `details.spec.ts`,
  `person.spec.ts`, `ui.spec.ts`).

## Verify before finishing

- `npm run lint`, `npm test`, and `npm run format:check` pass.
- `npm run build` succeeds when the app shell, routes, or build config changed.
- Run `npm run e2e` when presentation behavior (`presentation/`, routes) changed.

## Architecture

Hexagonal. Folder boundaries are the boundaries — respect them:

```
src/app/
  domain/           # models + ports. No Angular, no HttpClient.
  application/      # use cases + i18n/translation services; orchestrate ports.
  infrastructure/   # adapters: Trakt HTTP repository/mappers, AI, localStorage history.
  presentation/
    core/           # shell: nav bar, footer, toast container
    shared/         # dumb UI: media card, slides row, tabs, dialog, rating
    features/       # home, movies, tv, details, search, person pages
  app.config.ts      # composition root
  app.routes.ts      # lazy standalone routes
src/styles/          # in-house SCSS design system: abstracts → base → components → layout
netlify/functions/   # Netlify Function adapters
netlify/shared/      # framework-agnostic Trakt, TMDB lookup and AI proxy handlers
```

Dependency rule: `domain ← application ← infrastructure / presentation`.

- Ports live in `domain`, adapters in `infrastructure`. A new external service follows the
  same split.
- TV port methods are TV-specific (`getPopularTv`, `getTvDetails`) so a shared adapter cannot
  satisfy them with movie endpoints.
- Trakt DTOs are `snake_case` and never leave `infrastructure`; the UI only sees camelCase
  domain models. Mappers own the conversion.
- TMDB ids remain the canonical route/backend/DB identity (`ids.tmdb`); `/api/lookup` resolves
  items that omit it, serves the restricted TMDB image gallery endpoints for details and the
  Spanish `person/{id}` biography (automatic client translation is only a Spanish fallback
  when TMDB has no Spanish biography).
- Rating and vote count always come from Trakt (`MediaRepository.getRating`), including on the
  details page; localized TMDB details only supply localized metadata. Never render the TMDB
  vote fields.

## Conventions

- State: signals + `rxResource` + use cases. No NgRx, no global store, no NgModules —
  standalone components with lazy `loadComponent` routes.
- TypeScript 6 with strict templates.
- Styling: use the design system in `src/styles/` (tokens and mixins in `abstracts`,
  component classes in `components`). Prefer its classes and mixins over ad-hoc CSS;
  component-specific SCSS lives next to its component. The visual language, glass levels and
  motion rules live in `docs/design.md`; extend `_tokens.scss` instead of adding raw hex values.
- Dumb/presentational UI goes in `presentation/shared`; pages in `presentation/features`.
- Catalog quality: home rows and the movie/TV grids hide titles without a synopsis
  (`hasSynopsis` / `isCatalogAllowed` / `isBrowsable` in
  `presentation/shared/util/media-quality.ts`). The catalog also hides productions from
  India (`originCountry` includes `IN`, with `originalLanguage` as defensive fallback) and news,
  reality, talk and soap series (`genreSlugs`). The overview, country/language and genres ship
  with every Trakt list response, so the rules cost no extra request. Search and a person's
  filmography stay unfiltered on purpose.
- Trakt details are composed from `/movies|shows/{id}?extended=full,images`, `/people`,
  `/videos` and, for shows, `/seasons?extended=full`; the poster deck / image viewer gallery
  comes **only** from `/api/lookup/{movie|tv}/{tmdb_id}/images` (TMDB). Trakt images are never
  used for the detail gallery, only for card/hero artwork, poster/backdrop covers and people/cast
  photos. Do not add extra details calls for Elenco or Tráilers tab.
- Attribution/legal: the footer and README carry the Trakt attribution and the notice
  "not endorsed or certified by Trakt". Keep them when touching copy/i18n.

## Trakt proxy and TMDB lookup — security boundary

- The browser only calls same-origin `/api/trakt/*` (catalog), `/api/lookup/*` (missing-id
  fallback + detail gallery images) and `/api/ai/*` (backend). Credentials never reach the client bundle.
- Shared handlers: `netlify/shared/trakt-proxy.ts` (adapter `netlify/functions/trakt.ts`),
  `netlify/shared/tmdb-lookup-proxy.ts` (adapter `netlify/functions/lookup.ts`) and
  `netlify/shared/ai-proxy.ts` (adapter `netlify/functions/ai.ts`).
- Local dev: `proxy.conf.cjs` reads `.env` (copy from `.env.example`; set `TRAKT_CLIENT_ID` and,
  for the `/api/lookup` fallback, `TMDB_API_KEY` or `TMDB_TOKEN`). `.env` is gitignored — never
  commit, echo, or print it.
- `movies-backend` (Render) keeps Trakt as primary comments provider and TMDB as fallback, so it
  needs `TRAKT_CLIENT_ID` plus `TMDB_TOKEN` or `TMDB_API_KEY` in its backend environment.
- A historical TMDB key exists in old commits (see README). Never copy credentials from
  git history.

## Deploy

- Netlify: publish `dist/movies-challenge/browser`; env vars in site settings (scope Functions,
  all deploy contexts) for `TRAKT_CLIENT_ID`, `TMDB_TOKEN`/`TMDB_API_KEY` (lookup fallback) and
  `MOVIEREVIEWS_API_URL` (AI). Deploy Previews run automatically for pull requests.
- Platform-specific env scoping and details: see README ("Serverless proxies", "Deploy").

## Generated files — never edit

`dist/`, `node_modules/`, `.angular/` (cache), `.netlify/`, the generated PWA icon/og-image PNGs/JPEGs, `src/assets/splash/` and the `pwa:splash` block in `src/index.html`. Edit `src/assets/icons/icon.svg` / `icon-maskable.svg` or `scripts/generate-pwa-assets.mjs` and run `npm run pwa:assets`.
