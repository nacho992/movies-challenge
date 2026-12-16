# Trakt migration plan — full provider switch

Status: implemented and verified locally via ODD T1–T13 (uncommitted; deployment/push and manual browser translation checks remain). Decisions L4 incorporated.

Goal: Trakt becomes the primary catalog/comments provider for `movies-challenge`;
TMDB stays only as the **fallback comments provider inside `movies-backend`**.
The catalog keeps TMDB ids as internal identity for now, adds English/Spanish
i18n and client-side translation of Trakt text, and renames sections before the
provider switch.

Repos affected:

- `movies-challenge` — Angular frontend, Netlify proxies, docs/deploy.
- `movies-backend` — FastAPI review-summary backend and its providers/settings.
- Netlify/Render/Vite env configuration.

## Locked decisions

1. **Keep TMDB ids as canonical ids for now.**
   - `MediaSummary.id`, person routes, detail routes, backend `/api/ai/{movies|tv}/{id}/summary`
     and PostgreSQL keys stay TMDB ids.
   - Trakt records expose `ids.tmdb`; lookups by TMDB id use
     `GET /search/tmdb/{id}?type=movie|show|person` (verified working for all three types).
   - Trakt's `ids.trakt` may be carried as an optional extra field to avoid repeat lookups,
     but it is not the route/DB identity.
   - No database migration is needed for existing summaries; old versions keep
     `sources: ["tmdb"]`, new ones use `["trakt"]` or both.

2. **i18n + client-side translation.**
   - Fixed UI copy is available in **Spanish and English** through a runtime i18n layer.
   - Trakt-provided dynamic text (titles, overviews, taglines, etc.) is translated
     client-side to Spanish when the UI language is Spanish.
   - Preferred engine: native **Translator API** (Chrome/Edge).
   - Automatic fallback: **Transformers.js** (`@huggingface/transformers`) loaded
     dynamically inside a **Web Worker**, with local model caching and a visible
     "Preparing translator…" state the first time it runs.
   - Translation failures degrade to the original English text; never block the page.

3. **Rename sections first.**
   - Unsupported sections are removed and route/endpoint mappings are fixed before
     switching the provider. See "Section rename (first phase)" below.
4. **English first, translate in the frontend.**
   - Trakt/catalog source text is English-first; fixed UI copy uses i18n (`en`/`es`).
   - Dynamic text is translated client-side to Spanish when needed (Translator API ->
     Transformers.js Web Worker fallback). A small fallback model must be researched
     and chosen before implementation.
5. **Missing `ids.tmdb` fallback lookup.**
   - If a Trakt item does not expose `ids.tmdb`, resolve the TMDB id through a
     server-side fallback lookup instead of dropping the item.

## Verified Trakt API constraints

Probed against `api.trakt.tv` with the `movies-backend` client id:

- Required headers: `trakt-api-key`, `trakt-api-version: 2`, `Content-Type`,
  `User-Agent`.
- Lists return rich `extended=full,images` objects: `title`, `year`, `overview`,
  `language`, `country`, `genres` (slugs), `rating`, `votes`, `runtime`, `tagline`,
  `trailer`, `ids` (including `tmdb`), and images (`poster`, `fanart`, `logo`,
  `banner`, `thumb`, `clearart`).
- Lists are English; `?language=es` and `Accept-Language: es` did not localize them.
  `/{type}/{trakt_id}/translations/es` exists and returns Spanish `overview`/`tagline`,
  but may return `title: null` and costs one request per title.
- Images are absolute `media.trakt.tv/...` URLs (returned without `https:` in the
  payload), not TMDB path tokens.
- Search has no `/search/all`: use separate `/search/movie`, `/search/show`,
  `/search/person` calls and merge client-side.
- No direct equivalents exist for:
  - `movie/top_rated` (`/movies/top_rated` → 404)
  - `tv/top_rated` (`/shows/top_rated` → 404)
  - `tv/airing_today` (`/shows/airing` → 404; calendars exist)
  - `movie/now_playing`
- Details require more calls than TMDB:
  - movie: lookup + `/movies/{id}?extended=full,images` + `/people` + `/videos`
  - show: lookup + `/shows/{id}?extended=full,images` + `/people` + `/videos` +
    `/seasons?extended=full`
  - optional `/translations/es`.
- Trakt comments: `/movies|shows/{trakt_id}/comments/likes` (paginated), with
  `spoiler`, `comment`, `user.username`, timestamps and likes. No avatar field.
- The existing `TraktReviewProvider` only fetches one page (max 20 comments) and has
  no retry/backoff; it must be hardened before becoming the primary provider.

## Section rename (first phase, still on TMDB)

Decisions from review (L4):

| Current route/section                               | New route / behavior                                      | Trakt endpoint after migration              |
| --------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------- |
| `/movies/popular`                                   | Keep                                                      | `movies/popular`                            |
| `/movies/upcoming`                                  | Keep route; label/semantics align with anticipated        | `movies/anticipated`                        |
| `/movies/top-rate`                                  | **Remove route, nav entry and grid category**             | —                                           |
| `/tv-series/popular`                                | Keep                                                      | `shows/popular`                             |
| "Transmitiendo hoy" (`/tv-series/airing-today`)     | **Remove route, nav entry and grid category**             | —                                           |
| "Mejor calificadas" (Series, `/tv-series/top-rate`) | **Remove route, nav entry and grid category**             | —                                           |
| "Lo más popular" → En televisión / En Cine          | Keep tabs                                                 | `shows/popular` / `movies/popular`          |
| "Tendencias" → Todas / Películas / Series           | Keep tabs, merge sources                                  | `movies/trending` + `shows/trending` merged |
| "Últimos avances"                                   | Keep section title for now; resolve Trakt videos endpoint | TBD (`Videos de trakt`)                     |
| Hero `now_playing`                                  | Keep hero; change source                                  | `movies/popular`                            |

Tasks for this phase:

- [x] Remove `/movies/top-rate`, `/tv-series/airing-today` and `/tv-series/top-rate`
      from routes, nav menus, grid page switches/titles and tests.
- [x] Add runtime i18n foundation (English first) and move fixed labels/titles into it.
- [ ] Update remaining route labels/titles where needed and update e2e tests.
- [ ] Keep redirects for removed routes if product wants old links to resolve.

## i18n and client-side translation design

### Fixed copy (Spanish + English)

- Add a runtime i18n service (`I18nService` with a `language` signal and `es`/`en`
  dictionaries) rather than Angular compile-time i18n, because the language must
  switch at runtime and integrate with dynamic translation.
- English first: English is the canonical source language for catalog data and the
  first dictionary; Spanish is the translated target. Persist the user's language
  choice in `localStorage` (initial locale from `navigator.language`/default to confirm).
- Cover all fixed text: nav, menus, home sections/tabs, buttons, empty/error/toast
  messages, details tabs, review summary labels, footer/attribution, aria-labels and
  document metadata.
- Use `Intl.DateTimeFormat` / `Intl.NumberFormat` per active language for dates and
  ratings.
- Keep error/toast copy out of hardcoded templates and components.

### Dynamic text translation

- Create a `TranslationService` used from the presentation/application layer (not
  inside the HTTP mapper, so raw Trakt data and original English text stay available).
- English-first: render/store English metadata as the source of truth, then translate
  Trakt dynamic text from English to Spanish when the UI language is `es`: titles/names,
  overviews, taglines, genre labels if not handled by the static map, and optionally
  display labels in search/person credits.

- Research task before implementation: find a **small** Transformers.js-compatible
  translation model for `en → es` and `es → en` (size, quality, license, quantized
  WASM/WebGPU support, exact Hugging Face model id).
- Do not translate: cast/person names, original titles, user review comments by
  default, or the AI summary (already generated in Spanish).
- Search implication: Spanish queries (e.g. "El padrino") need translation to English
  before Trakt search; use the same service with `es → en`, or document the limitation
  if deferred. This requires both language pairs (`en-es` and `es-en`).
- Cache translations in memory (keyed by `language|text`), deduplicate in-flight
  requests, persist recent entries in Cache Storage/IndexedDB, and provide a service
  worker/navigation-safe fallback to the original text on error/timeout.
- Performance/UX:
  - Do not translate long lists synchronously; queue/batch titles/overviews and render
    original English immediately, then replace when translations resolve.
  - Show a non-blocking loading state if a visible translation is pending.
  - Respect `prefers-reduced-data`/offline by keeping the original English text.

### Translator strategy

1. **Native Translator API (Chrome/Edge)**
   - Check `globalThis.Translator` and `Translator.availability({ sourceLanguage, targetLanguage })`.
   - Handle `available`, `downloadable`, `downloading`, `unavailable`; if downloadable,
     surface an explicit "Preparing translator…" state and use `Translator.create`
     with a download monitor where supported.
   - Cache one translator instance per language pair.
   - Fall through to the Transformers.js path if availability/creation/translation fails.

2. **Transformers.js fallback (Firefox/Safari)**
   - Import `@huggingface/transformers` dynamically only when native Translator is
     unavailable or fails.
   - Run the pipeline in a dedicated module **Web Worker** to avoid freezing the UI.
   - Recommended lightweight models: `Xenova/opus-mt-en-es` and `Xenova/opus-mt-es-en`
     (verify exact model availability/quantization before shipping; consider NLLB only
     if quality requires it).
   - Pin the library/version and actual ESM/CDN URL; add the dependency or approved CDN
     import and update CSP/service-worker rules. Do not ship the placeholder
     `https://jsdelivr.net` URL.
   - First use downloads a sizeable model (tens of MB); cache it via the browser Cache
     Storage (Transformers.js cache) and show "Preparing translator…" with progress.
   - One worker queues requests; handle worker errors/timeouts by returning original text
     and surfacing a quiet retry state, never a blocking loop.

### Verification for translation

- Unit tests for i18n dictionaries/key coverage and `TranslationService` fallback,
  cache and failure behavior.
- Browser/manual checks on Chromium (native path) and Firefox/Safari (Transformers.js
  worker path), including first-load progress, cached second load, offline behaviour
  and UI responsiveness.
- Verify long overviews do not block interactions and that lists remain readable while
  translations resolve.

## Frontend migration (`movies-challenge`)

### Proxy and configuration

- Add `netlify/functions/trakt.ts` and `netlify/shared/trakt-proxy.ts` with
  `TRAKT_CLIENT_ID` injected as `trakt-api-key` plus `trakt-api-version: 2`,
  `Content-Type`, `User-Agent`; sanitize paths, reject client-supplied credentials,
  keep timeouts and cache headers.
- Add `/api/trakt` to `proxy.conf.cjs` for local dev (read `TRAKT_CLIENT_ID`).
- Remove TMDB from the frontend path: `TmdbHttpRepository`, `infrastructure/tmdb/`,
  `netlify/functions/tmdb.ts`, `netlify/shared/tmdb-proxy.ts`, `/api/tmdb` proxy
  config and TMDB env vars on Netlify. TMDB credentials remain only on Render for
  `movies-backend`.
- Update `netlify.toml`, README, AGENTS and deploy env docs.

### Domain models and mappers

- Keep extra repos behind existing ports; implement `TraktHttpRepository` for
  `MovieRepository`, `TvRepository`, `SearchRepository`, `MediaRepository`,
  `PersonRepository`; bind it in `app.config.ts`.
- `MediaSummary`:
  - `id` from `ids.tmdb`; when `ids.tmdb` is missing, use the server-side fallback
    lookup (T7) instead of dropping the item
  - `genres` as Trakt slugs/strings (replace or add alongside numeric `genreIds`;
    UI/filters must use the new representation)
  - `originalLanguage` from `language`; `originCountry` from single `country`
    (normalized into array or model changed consistently)
  - image fields become Trakt URLs; `popularity`/`adult` have no direct Trakt
    equivalents (remove or default with documented semantics)
- `MediaDetails`: map `rating`/`votes`, `runtime`, `tagline`, overview/translated
  text, `first_aired`/`last_aired`/`released`, `status`, genres, cast from `/people`,
  videos from `/videos` (parse YouTube URL), images from `images`; show seasons and
  episode counts from `/seasons?extended=full`.
- `PersonDetails` / `PersonCredit`: map `biography`, `birthday`, `death`, `birthplace`,
  `known_for_department`, person images; credits from `/people/{id}/movies` and
  `/people/{id}/shows`; merge/dedupe credits.
- `MediaReview`: map Trakt comment fields; decide spoiler filtering in the raw list;
  avatar becomes optional/placeholder.
- Image utility: replace `image.tmdb.org/t/p/{size}{path}` assumptions with Trakt
  URL resolution (including `https:` prefix and Trakt size variants); update
  `index.html` preconnect, gallery/poster deck/hero fallbacks and image srcset.
- Catalog filters (`media-quality.ts`):
  - India: Trakt `country` is present for movies and shows; use `country === 'in'`
    as the primary rule and keep language fallback only as defensive.
  - TV genres: map to Trakt genre slugs (`news`, `reality`, `talk-show`, `soap`;
    verify exact slugs in Trakt vocabulary) and update tests.
  - Keep the filters minimal; decide whether any seasonal/old-title rule is still
    needed for `trending` (Trakt trending still contains Home Alone/seasonal titles).

### Pages and use cases

- Home:
  - Hero: replace `now_playing` with the chosen Trakt source.
  - "Lo más popular": `shows/popular` / `movies/popular`.
  - Trending: merge `movies/trending` and `shows/trending` for "all", filter by type
    for tabs; preserve order/limit.
  - "Últimos avances": choose `movies/popular` or `movies/anticipated`; rename.
- Grid pages:
  - Movies: `popular`, `anticipated`, `trending`; Shows: `popular`, `trending`,
    `anticipated` (or calendar for airing) with renamed routes/labels.
  - Update `TITLES`, switch cases, `category` inputs and tests.
- Search:
  - Implement multi-source search inside `SearchRepository` adapter: call
    `/search/movie` + `/search/show` (and person if needed), merge by score,
    normalize paging using Trakt pagination headers; keep only media items for the
    existing search results feed; translate Spanish query to English when needed.
- Person page:
  - Resolve TMDB person id via `/search/tmdb/{id}?type=person`; fetch details + movies
    - shows; keep route id as TMDB id.
- Details page:
  - Compose Trakt requests with caching/dedup (lookup, details, people, videos,
    seasons, translations if used); keep one `MediaDetails` domain object.
  - Verify extras: trailers parsed to YouTube keys, images gallery, cast portraits,
    show seasons/episodes, runtime/status/tagline, translated overview/title.
- Raw reviews (Comentarios tab):
  - Switch `getReviews` from TMDB `/reviews` to Trakt comments (through the Trakt
    proxy or a new backend endpoint); map author/date/content/rating, handle
    pagination/limit and spoiler policy; avatar optional.
  - Keep AI summary endpoint unchanged (`/api/ai/...` with TMDB id).
- UI/legal/docs:
  - Replace "TMDB" branding/nav label/footer/index/manifest/README/AGENTS with
    Trakt attribution and required "not endorsed or certified by Trakt" notice.
  - Update tests/e2e mocks from `/api/tmdb` to `/api/trakt` and source captions from
    `['tmdb']` to `['trakt']`.

## Backend migration (`movies-backend`)

- Composition root (`api/app.py`):
  - `provider = build_trakt_provider(...)` (primary)
  - `fallback_provider = build_tmdb_provider(...)` (fallback)
  - Keep routes, response contract, media id identity (TMDB id) and DB schema.
- Harden `TraktReviewProvider` to be primary:
  - Configurable pagination/limit (currently one page, max 20), local UTC sort,
    dedupe by Trakt comment id, spoiler filtering, retries/backoff for 429/5xx and
    timeouts, handling 401/403 configuration errors.
  - Keep `trakt-{comment_id}` external ids and `source="trakt"`.
- Keep `TmdbReviewProvider` as fallback:
  - Trigger when Trakt returns fewer than the configured threshold (same business
    rule as today, names inverted); fallback failure degrades to "no material".
  - Both providers' credentials are required in production (`TRAKT_CLIENT_ID` primary;
    `TMDB_TOKEN`/`TMDB_API_KEY` fallback); settings/docs/env examples updated.
- Generalize naming/logging where it currently hardcodes TMDB primary / Trakt fallback:
  - event fields `trakt_ms`, `trakt_fallback_used`, `trakt_fetch_failed`,
    `fallback_tmdb_threshold`, docstrings and README data-source table.
  - Keep `sources` provenance values `trakt`/`tmdb`; update `SummaryResponse`/UI
    captions and e2e expectations ("de Trakt", "de Trakt y TMDB" when both).
- Tests:
  - Reverse provider fakes/tests; add Trakt-primary + TMDB-fallback integration
    coverage; verify existing cached summaries stay readable with TMDB ids.

## Phases / work units

1. **Phase 0 — Rename/remove sections + i18n foundation (still TMDB)**
   - Remove unsupported routes/sections per the table above; update nav/tests/docs.
   - Add i18n service/dictionaries with English first and language switch.
2. **Phase 1 — Trakt proxy + adapter + mappers**
   - Add Trakt proxy/dev config, `TraktHttpRepository`, DTOs/mappers, model changes,
     image URL strategy, filters, unit tests.
3. **Phase 2 — Client translation service + worker**
   - Native Translator path, Transformers.js worker fallback, caching, loading state,
     search-query reverse translation, tests/manual browser checks.
4. **Phase 3 — Pages and use cases on Trakt**
   - Home, grids, search, person, details composition/caching, raw reviews; e2e updates.
5. **Phase 4 — Backend provider reversal**
   - [x] Trakt primary + TMDB fallback, provider hardening, settings/logs/docs/tests (T10, 150 backend tests green).
6. **Phase 5 — Cleanup and deploy**
   - [x] Removed TMDB frontend proxy/adapter, Trakt branding/legal notice, docs/deploy env guidance, PWA data groups + lazy translator group (T11).

## Open questions / pending research

- [x] Resolve the Trakt endpoint(s) for "Últimos avances": no global videos list;
      use `movies/trending?extended=full` items with `trailer` (also verify
      movies/popular/shows/trending) and `/videos` on play; cache in T9.
- [x] Confirm delivery of the Transformers.js fallback: **Xenova/opus-mt-en-es**
      (rev `4b002a4c…`) and **Xenova/opus-mt-es-en** (rev `eadfd7c6…`), `q8` on
      `wasm`, ~122 MB per direction; pinned `@huggingface/transformers@4.3.2`.
      License discrepancy Apache-2.0 vs CC-BY-4.0 remains a manual legal check.
- [x] Server-side fallback lookup for Trakt items missing `ids.tmdb`: Netlify `/api/lookup` restricted to TMDB `find`/`search`; resolve IMDB then title/year, cache/dedupe, drop item only on failure.
- [x] Raw user comments are left in their original language; metadata translation is the implemented scope.
- [ ] Confirm default UI locale behavior with English-first dictionaries (currently Spanish default + nav switch).

## Remaining manual / deployment items

- [ ] Manual browser check of native Translator (Chrome/Edge) and Transformers.js Web Worker fallback (Firefox/Safari) with real model download/cache.
- [ ] Update user-owned environment files/examples (frontend: `TRAKT_CLIENT_ID`, `TMDB_TOKEN`/`TMDB_API_KEY` for `/api/lookup`; backend: `TRAKT_CLIENT_ID` + TMDB credentials; raise/remove legacy `TRAKT_MAX_COMMENTS=20`).
- [ ] Configure Netlify (`TRAKT_CLIENT_ID`, `TMDB_TOKEN`/`TMDB_API_KEY`, `MOVIEREVIEWS_API_URL`) and Render backend (`TRAKT_CLIENT_ID`, `TMDB_TOKEN`/`TMDB_API_KEY`) before deploy.
- [ ] Resolve opus-mt model license discrepancy before shipping.
- [ ] Commit/review units and deploy (user-owned).
