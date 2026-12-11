# movies-challenge — agent guide

Operating manual for AI agents working on **movies-challenge**: an Angular 22 Movies & TV
explorer (standalone, zoneless, signals) fed by TMDB through a serverless proxy.
`README.md` is the human-facing deep dive (stack, migration notes, deploy details); this file
is the short version every session loads. Keep both in sync when the architecture changes.

## Commands

| Task                                           | Command                                                          |
| ---------------------------------------------- | ---------------------------------------------------------------- |
| Dev server (TMDB proxy included)               | `npm start` → `https://localhost:4200` (mkcert cert in `certs/`) |
| Production build (PWA service worker)          | `npm run build` → `dist/movies-challenge/browser`                |
| Unit tests (Vitest, official Angular runner)   | `npm test`                                                       |
| Lint (ESLint + angular-eslint, with templates) | `npm run lint`                                                   |
| E2E smoke tests (Playwright, Chromium)         | `npx playwright install chromium` once, `npm run e2e`            |
| Format                                         | `npm run format` (write) · `npm run format:check` (verify)       |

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
  application/      # use cases; orchestrate ports.
  infrastructure/   # adapters: TMDB HTTP repository, mappers, localStorage history.
  presentation/
    core/           # shell: nav bar, footer, toast container
    shared/         # dumb UI: media card, slides row, tabs, dialog, rating
    features/       # home, movies, tv, details, search, person pages
  app.config.ts      # composition root
  app.routes.ts      # lazy standalone routes
src/styles/          # in-house SCSS design system: abstracts → base → components → layout
netlify/functions/   # Netlify Function adapter
netlify/shared/      # framework-agnostic TMDB proxy handler
```

Dependency rule: `domain ← application ← infrastructure / presentation`.

- Ports live in `domain`, adapters in `infrastructure`. A new external service follows the
  same split.
- TV port methods are TV-specific (`getPopularTv`, `getAiringTodayTv`, `getTopRatedTv`,
  `getTvDetails`) so a shared adapter cannot satisfy them with movie endpoints.
- TMDB DTOs are `snake_case` and never leave `infrastructure`; the UI only sees camelCase
  domain models. Mappers own the conversion.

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
  (`hasSynopsis` / `isBrowsable` in `presentation/shared/util/media-quality.ts`). The
  overview ships with every list response, so the rule costs no extra request. Search and
  a person's filmography stay unfiltered on purpose.
- The TMDB details response appends `images,credits,videos`: one round-trip fills the poster
  deck, the Elenco and the Tráilers tab. Do not add separate `/credits` or `/videos` calls
  for the details page.

## TMDB proxy — security boundary

- The browser only calls `/api/tmdb/*`. Credentials never reach the client bundle.
- One shared handler: `netlify/shared/tmdb-proxy.ts`; the adapter is
  `netlify/functions/tmdb.ts` (Netlify).
- Local dev: `proxy.conf.cjs` reads `.env` (copy from `.env.example`, set `TMDB_API_KEY` or
  `TMDB_TOKEN`). `.env` is gitignored — never commit, echo, or print it.
- A historical TMDB key exists in old commits (see README). Never copy credentials from
  git history.

## Deploy

- Netlify: publish `dist/movies-challenge/browser`; env vars in site settings (scope Functions,
  all deploy contexts). Deploy Previews run automatically for pull requests.
- Platform-specific env scoping and details: see README ("Serverless proxy", "Deploy").

## Generated files — never edit

`dist/`, `node_modules/`, `.angular/` (cache), `.netlify/`.
