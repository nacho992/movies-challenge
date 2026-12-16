import { HttpClient, HttpParams, type HttpHeaders, type HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  catchError,
  forkJoin,
  map,
  of,
  shareReplay,
  switchMap,
  throwError,
  type Observable,
} from 'rxjs';

import {
  type MediaDetails,
  type MediaSummary,
  type MediaType,
  type Paged,
  type Video,
} from '../../domain/models/media.model';
import type { PersonCredit, PersonDetails } from '../../domain/models/person.model';
import type { MediaReview } from '../../domain/models/review.model';
import { MediaRepository } from '../../domain/ports/media.repository';
import { MovieRepository } from '../../domain/ports/movie.repository';
import { PersonRepository } from '../../domain/ports/person.repository';
import { SearchRepository } from '../../domain/ports/search.repository';
import { TvRepository } from '../../domain/ports/tv.repository';
import {
  TMDB_LOOKUP_API_BASE,
  TRAKT_API_BASE,
  TRAKT_DEFAULT_LIMIT,
  TRAKT_EXTENDED,
} from './trakt.constants';
import type {
  TmdbLookupFindResponseDto,
  TmdbLookupSearchResponseDto,
  TmdbLookupSearchResultDto,
  TraktAnticipatedItemDto,
  TraktCommentDto,
  TraktMediaDto,
  TraktMovieDto,
  TraktPeopleDto,
  TraktPersonCreditDto,
  TraktPersonCreditsDto,
  TraktPersonDto,
  TraktSearchResultDto,
  TraktSearchTarget,
  TraktSeasonDto,
  TraktShowDto,
  TraktTrendingItemDto,
  TraktVideoDto,
  TmdbImagesDto,
} from './trakt.dto';
import {
  dedupeTraktPersonCredits,
  extractTraktId,
  mapTraktMovieDetails,
  mapTraktPersonCredit,
  mapTraktPersonDetails,
  mapTraktReviews,
  mapTraktShowDetails,
  mapTraktSummary,
  mapTraktVideos,
  mapTmdbImages,
  traktTmdbId,
  type TraktPaginationMeta,
} from './trakt.mapper';

type QueryParams = Record<string, string | number | boolean>;

/** Catalog data barely moves: 5 minutes keeps navigation instant without stale shelves. */
const CACHE_TTL_MS = 5 * 60_000;

/** Enough for a few pages of a session; the oldest request is evicted first. */
const CACHE_MAX_ENTRIES = 40;

/** Lookup answers share the catalog TTL with a slightly larger bounded set. */
const LOOKUP_CACHE_MAX_ENTRIES = 100;

/**
 * Trakt catalog/person/review adapter behind the existing repository ports.
 *
 * TMDB ids remain the canonical identity (S1): every item is read from
 * `ids.tmdb`, and detail/person/review/video routes resolve a TMDB id through
 * `/search/tmdb/{id}?type=...` to get the Trakt id first.
 *
 * When a list/search/trending/credit item omits `ids.tmdb` (S7), the missing id
 * is resolved asynchronously through the server-side `/api/lookup` proxy:
 * IMDB `find` first, then title/year search. Items that cannot be resolved are
 * dropped without failing the rest of the request.
 */
@Injectable({ providedIn: 'root' })
export class TraktHttpRepository
  implements MovieRepository, TvRepository, SearchRepository, MediaRepository, PersonRepository
{
  private readonly http = inject(HttpClient);

  /** Shares in-flight and recent responses to dedupe repeated page requests. */
  private readonly requests = new Map<
    string,
    { expiresAt: number; response$: Observable<unknown> }
  >();

  /** Shares in-flight and recent TMDB fallback resolutions per item key. */
  private readonly lookups = new Map<
    string,
    { expiresAt: number; value$: Observable<number | null> }
  >();

  getPopular(page: number): Observable<Paged<MediaSummary>> {
    return this.paged('movies/popular', page, 'movie');
  }

  getUpcoming(page: number): Observable<Paged<MediaSummary>> {
    return this.paged('movies/anticipated', page, 'movie', (raw) => {
      const item = raw as TraktAnticipatedItemDto;
      return item.movie ?? (item as unknown as TraktMovieDto);
    });
  }

  getPopularTv(page: number): Observable<Paged<MediaSummary>> {
    return this.paged('shows/popular', page, 'tv');
  }

  getTrendingTv(page: number): Observable<Paged<MediaSummary>> {
    return this.paged('shows/trending', page, 'tv', (raw) => {
      const item = raw as TraktTrendingItemDto;
      return item.show ?? (item as unknown as TraktShowDto);
    });
  }

  getDetails(id: number): Observable<MediaDetails> {
    return this.resolveTraktId('movie', id).pipe(
      switchMap((traktId) =>
        forkJoin({
          details: this.body<TraktMovieDto>(`movies/${traktId}`, {
            extended: TRAKT_EXTENDED,
          }),
          people: this.body<TraktPeopleDto>(`movies/${traktId}/people`, {
            extended: TRAKT_EXTENDED,
          }),
          videos: this.body<readonly TraktVideoDto[]>(`movies/${traktId}/videos`),
          tmdbImages: this.lookupJson<TmdbImagesDto>(`movie/${id}/images`, {
            include_image_language: 'es,en,null',
          }),
        }).pipe(
          map(({ details, people, videos, tmdbImages }) => {
            const mapped = mapTraktMovieDetails(details, people, videos, id);
            if (!mapped) {
              throw new Error(`Trakt movie ${traktId} has no TMDB id`);
            }
            return { ...mapped, images: mapTmdbImages(tmdbImages) };
          }),
        ),
      ),
    );
  }

  getTvDetails(id: number): Observable<MediaDetails> {
    return this.resolveTraktId('tv', id).pipe(
      switchMap((traktId) =>
        forkJoin({
          details: this.body<TraktShowDto>(`shows/${traktId}`, {
            extended: TRAKT_EXTENDED,
          }),
          people: this.body<TraktPeopleDto>(`shows/${traktId}/people`, {
            extended: TRAKT_EXTENDED,
          }),
          videos: this.body<readonly TraktVideoDto[]>(`shows/${traktId}/videos`),
          seasons: this.body<readonly TraktSeasonDto[]>(`shows/${traktId}/seasons`, {
            extended: 'full',
          }),
          tmdbImages: this.lookupJson<TmdbImagesDto>(`tv/${id}/images`, {
            include_image_language: 'es,en,null',
          }),
        }).pipe(
          map(({ details, people, videos, seasons, tmdbImages }) => {
            const mapped = mapTraktShowDetails(details, { people, videos, seasons }, id);
            if (!mapped) {
              throw new Error(`Trakt show ${traktId} has no TMDB id`);
            }
            return { ...mapped, images: mapTmdbImages(tmdbImages) };
          }),
        ),
      ),
    );
  }

  search(query: string, page: number): Observable<Paged<MediaSummary>> {
    const params: QueryParams = {
      query,
      page,
      limit: TRAKT_DEFAULT_LIMIT,
      extended: TRAKT_EXTENDED,
    };

    return forkJoin({
      movies: this.request<readonly TraktSearchResultDto[]>('search/movie', params),
      shows: this.request<readonly TraktSearchResultDto[]>('search/show', params),
    }).pipe(
      switchMap(({ movies, shows }) => {
        const movieDtos = movies.body ?? [];
        const showDtos = shows.body ?? [];
        const results = [...movieDtos, ...showDtos];

        return forkJoin(results.map((result) => this.resolveSearchResult(result))).pipe(
          map((resolved) => {
            const entries = resolved.filter(
              (entry): entry is { score: number; media: MediaSummary } => entry !== null,
            );
            entries.sort((a, b) => b.score - a.score);

            const moviePage = headerNumber(movies.headers, 'x-pagination-page') ?? page;
            const moviePages =
              headerNumber(movies.headers, 'x-pagination-page-count') ??
              (movieDtos.length > 0 ? 1 : 0);
            const movieItems =
              headerNumber(movies.headers, 'x-pagination-item-count') ?? movieDtos.length;
            const showPages =
              headerNumber(shows.headers, 'x-pagination-page-count') ??
              (showDtos.length > 0 ? 1 : 0);
            const showItems =
              headerNumber(shows.headers, 'x-pagination-item-count') ?? showDtos.length;

            return {
              page: moviePage,
              totalPages: Math.max(moviePages, showPages),
              totalResults: movieItems + showItems,
              items: entries.map((entry) => entry.media),
            };
          }),
        );
      }),
    );
  }

  getTrending(): Observable<Paged<MediaSummary>> {
    const params: QueryParams = { extended: TRAKT_EXTENDED, limit: 20 };

    return forkJoin({
      movies: this.body<readonly TraktTrendingItemDto[]>('movies/trending', params),
      shows: this.body<readonly TraktTrendingItemDto[]>('shows/trending', params),
    }).pipe(
      switchMap(({ movies, shows }) => {
        const entries: { watchers: number; type: MediaType; dto: TraktMediaDto }[] = [];

        for (const item of movies ?? []) {
          const dto = item.movie ?? (item as unknown as TraktMovieDto);
          if (dto) {
            entries.push({
              watchers: numberOr(item.watchers, 0),
              type: 'movie',
              dto,
            });
          }
        }

        for (const item of shows ?? []) {
          const dto = item.show ?? (item as unknown as TraktShowDto);
          if (dto) {
            entries.push({
              watchers: numberOr(item.watchers, 0),
              type: 'tv',
              dto,
            });
          }
        }

        return forkJoin(
          entries.map((entry) =>
            this.resolveTmdbId(entry.type, entry.dto).pipe(
              map((id) => {
                const media = mapTraktSummary(entry.type, entry.dto, id);
                return media ? { watchers: entry.watchers, media } : null;
              }),
            ),
          ),
        ).pipe(
          map((resolved) => {
            const ranked = resolved
              .filter((entry): entry is { watchers: number; media: MediaSummary } => entry !== null)
              .sort((a, b) => b.watchers - a.watchers);

            return {
              page: 1,
              totalPages: 1,
              totalResults: ranked.length,
              items: ranked.map((entry) => entry.media),
            };
          }),
        );
      }),
    );
  }

  getVideos(type: MediaType, id: number, _language?: string): Observable<readonly Video[]> {
    void _language;
    return this.resolveTraktId(type, id).pipe(
      switchMap((traktId) =>
        this.body<readonly TraktVideoDto[]>(`${mediaSegment(type)}/${traktId}/videos`).pipe(
          map(mapTraktVideos),
        ),
      ),
    );
  }

  getReviews(type: MediaType, id: number, page: number): Observable<Paged<MediaReview>> {
    return this.resolveTraktId(type, id).pipe(
      switchMap((traktId) =>
        this.request<readonly TraktCommentDto[]>(
          `${mediaSegment(type)}/${traktId}/comments/likes`,
          { page, limit: TRAKT_DEFAULT_LIMIT },
        ).pipe(
          map((response) => {
            const dtos = response.body ?? [];
            return {
              ...this.paginationMeta(response.headers, page, dtos.length),
              items: mapTraktReviews(dtos),
            };
          }),
        ),
      ),
    );
  }

  getPersonDetails(id: number): Observable<PersonDetails> {
    return this.resolveTraktId('person', id).pipe(
      switchMap((traktId) =>
        this.body<TraktPersonDto>(`people/${traktId}`, { extended: TRAKT_EXTENDED }).pipe(
          map((dto) => {
            const mapped = mapTraktPersonDetails(dto, id);
            if (!mapped) {
              throw new Error(`Trakt person ${traktId} has no TMDB id`);
            }
            return mapped;
          }),
        ),
      ),
    );
  }

  getPersonCredits(id: number): Observable<readonly PersonCredit[]> {
    return this.resolveTraktId('person', id).pipe(
      switchMap((traktId) =>
        forkJoin({
          movies: this.body<TraktPersonCreditsDto>(`people/${traktId}/movies`, {
            extended: TRAKT_EXTENDED,
          }),
          shows: this.body<TraktPersonCreditsDto>(`people/${traktId}/shows`, {
            extended: TRAKT_EXTENDED,
          }),
        }).pipe(
          switchMap(({ movies, shows }) => {
            const entries = dedupePersonCreditEntries([
              ...personCreditEntries(movies, 'movie'),
              ...personCreditEntries(shows, 'tv'),
            ]);

            return forkJoin(
              entries.map((entry) => {
                const mediaDto = entry.type === 'movie' ? entry.dto.movie : entry.dto.show;
                if (!mediaDto) {
                  return of(null);
                }

                return this.resolveTmdbId(entry.type, mediaDto).pipe(
                  map((tmdbId) => mapTraktPersonCredit(entry.dto, entry.type, tmdbId)),
                );
              }),
            ).pipe(
              map((resolved) =>
                dedupeTraktPersonCredits(
                  resolved.filter((credit): credit is PersonCredit => credit !== null),
                ),
              ),
            );
          }),
        ),
      ),
    );
  }

  private paged(
    path: string,
    page: number,
    type: MediaType,
    unwrap?: (raw: unknown) => TraktMediaDto | null,
  ): Observable<Paged<MediaSummary>> {
    return this.request<readonly unknown[]>(path, {
      page,
      limit: TRAKT_DEFAULT_LIMIT,
      extended: TRAKT_EXTENDED,
    }).pipe(
      switchMap((response) => {
        const dtos = (response.body ?? [])
          .map((raw) => (unwrap ? unwrap(raw) : (raw as TraktMediaDto)))
          .filter((dto): dto is TraktMediaDto => Boolean(dto));
        const meta = this.paginationMeta(response.headers, page, dtos.length);

        return forkJoin(
          dtos.map((dto) =>
            this.resolveTmdbId(type, dto).pipe(map((tmdbId) => mapTraktSummary(type, dto, tmdbId))),
          ),
        ).pipe(
          map((items) => ({
            ...meta,
            items: items.filter((item): item is MediaSummary => item !== null),
          })),
        );
      }),
    );
  }

  private resolveSearchResult(
    result: TraktSearchResultDto,
  ): Observable<{ score: number; media: MediaSummary } | null> {
    const type: MediaType | null =
      result.type === 'movie' || (!result.type && result.movie)
        ? 'movie'
        : result.type === 'show' || (!result.type && result.show)
          ? 'tv'
          : null;

    if (!type) {
      return of(null);
    }

    const dto = type === 'movie' ? result.movie : result.show;
    if (!dto) {
      return of(null);
    }

    const score = typeof result.score === 'number' ? result.score : 0;

    return this.resolveTmdbId(type, dto).pipe(
      map((tmdbId) => {
        const media = mapTraktSummary(type, dto, tmdbId);
        return media ? { score, media } : null;
      }),
    );
  }

  /**
   * Resolves a missing `ids.tmdb` through the server-side lookup proxy.
   * A direct `ids.tmdb` never triggers a request. Failed or empty lookups
   * produce `null` so only the affected item is dropped.
   */
  private resolveTmdbId(type: MediaType, dto: TraktMediaDto): Observable<number | null> {
    const direct = traktTmdbId(dto.ids);
    if (direct !== null) {
      return of(direct);
    }

    const key = lookupKey(type, dto);
    if (!key) {
      return of(null);
    }

    const cached = this.lookups.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value$;
    }

    const value$ = this.lookupTraktMedia(type, dto).pipe(
      catchError(() => of(null)),
      shareReplay({ bufferSize: 1, refCount: false }),
    );

    this.rememberLookup(key, value$);
    return value$;
  }

  private lookupTraktMedia(type: MediaType, dto: TraktMediaDto): Observable<number | null> {
    const imdb = dto.ids?.imdb?.trim();
    const byImdb$ = imdb ? this.lookupByImdb(type, imdb) : of(null);

    return byImdb$.pipe(
      switchMap((tmdbId) => (tmdbId !== null ? of(tmdbId) : this.lookupByTitle(type, dto))),
    );
  }

  private lookupByImdb(type: MediaType, imdb: string): Observable<number | null> {
    return this.lookupJson<TmdbLookupFindResponseDto>(`find/${encodeURIComponent(imdb)}`, {
      external_source: 'imdb_id',
    }).pipe(
      map((response) => {
        const results = type === 'movie' ? response?.movie_results : response?.tv_results;
        return firstTmdbId(results);
      }),
    );
  }

  private lookupByTitle(type: MediaType, dto: TraktMediaDto): Observable<number | null> {
    const title = dto.title?.trim();
    if (!title) {
      return of(null);
    }

    const year = traktReleaseYear(dto);
    const params: QueryParams = { query: title };
    if (year !== null) {
      params.year = year;
    }
    params.include_adult = false;
    params.language = 'en-US';

    const path = type === 'movie' ? 'search/movie' : 'search/tv';

    return this.lookupJson<TmdbLookupSearchResponseDto>(path, params).pipe(
      map((response) => pickBestTmdbId(response?.results ?? [], type, title, year)),
    );
  }

  private lookupJson<T>(path: string, params: QueryParams): Observable<T | null> {
    const httpParams = new HttpParams({ fromObject: params });

    return this.http
      .get<T>(`${TMDB_LOOKUP_API_BASE}/${path}`, { params: httpParams })
      .pipe(catchError(() => of(null)));
  }

  private paginationMeta(
    headers: HttpHeaders,
    requestedPage: number,
    fallbackItems: number,
  ): TraktPaginationMeta {
    return {
      page: headerNumber(headers, 'x-pagination-page') ?? requestedPage,
      totalPages: headerNumber(headers, 'x-pagination-page-count') ?? (fallbackItems > 0 ? 1 : 0),
      totalResults: headerNumber(headers, 'x-pagination-item-count') ?? fallbackItems,
    };
  }

  private resolveTraktId(type: MediaType | 'person', tmdbId: number): Observable<number> {
    const target: TraktSearchTarget = type === 'tv' ? 'show' : type;

    return this.body<readonly TraktSearchResultDto[]>(`search/tmdb/${tmdbId}`, {
      type: target,
    }).pipe(
      map((response) => extractTraktId(response, target)),
      switchMap((traktId) =>
        traktId !== null
          ? of(traktId)
          : throwError(() => new Error(`No Trakt ${target} found for TMDB id ${tmdbId}`)),
      ),
    );
  }

  private body<T>(path: string, params: QueryParams = {}): Observable<T> {
    return this.request<T>(path, params).pipe(map((response) => response.body as T));
  }

  private request<T>(path: string, params: QueryParams = {}): Observable<HttpResponse<T>> {
    const httpParams = new HttpParams({ fromObject: params });
    const key = `${path}?${httpParams.toString()}`;
    const cached = this.requests.get(key);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.response$ as Observable<HttpResponse<T>>;
    }

    const response$ = this.http
      .get<T>(`${TRAKT_API_BASE}/${path}`, { params: httpParams, observe: 'response' })
      .pipe(
        // A failed request must not poison the shelf until the TTL expires.
        catchError((error: unknown) => {
          this.requests.delete(key);
          return throwError(() => error);
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );

    this.remember(key, response$);
    return response$;
  }

  private remember(key: string, response$: Observable<unknown>): void {
    if (this.requests.size >= CACHE_MAX_ENTRIES) {
      const oldest = this.requests.keys().next().value;

      if (oldest !== undefined) {
        this.requests.delete(oldest);
      }
    }

    this.requests.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, response$ });
  }

  private rememberLookup(key: string, value$: Observable<number | null>): void {
    if (this.lookups.size >= LOOKUP_CACHE_MAX_ENTRIES) {
      const oldest = this.lookups.keys().next().value;

      if (oldest !== undefined) {
        this.lookups.delete(oldest);
      }
    }

    this.lookups.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value$ });
  }
}

function mediaSegment(type: MediaType): string {
  return type === 'movie' ? 'movies' : 'shows';
}

function headerNumber(headers: HttpHeaders, name: string): number | null {
  const raw = headers.get(name);
  if (raw === null) {
    return null;
  }

  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function numberOr(value: number | null | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

type PersonCreditEntry = { type: MediaType; dto: TraktPersonCreditDto };

/**
 * Trakt sometimes lists the same title twice, once under movies and once under
 * shows, sharing an IMDb id (e.g. a miniseries misclassified as a movie). Keep
 * the better-voted entry, preferring the show on a tie, so the filmography
 * shows a single clickable card.
 */
function dedupePersonCreditEntries(
  entries: readonly PersonCreditEntry[],
): readonly PersonCreditEntry[] {
  const winners = new Map<string, { index: number; votes: number; isTv: boolean }>();

  entries.forEach((entry, index) => {
    const media = entry.type === 'movie' ? entry.dto.movie : entry.dto.show;
    const imdb = media?.ids?.imdb?.trim().toLowerCase();
    if (!imdb) {
      return;
    }

    const votes =
      typeof media?.votes === 'number' && Number.isFinite(media.votes) ? media.votes : 0;
    const isTv = entry.type === 'tv';
    const current = winners.get(imdb);

    if (!current || votes > current.votes || (votes === current.votes && isTv && !current.isTv)) {
      winners.set(imdb, { index, votes, isTv });
    }
  });

  const kept = new Set([...winners.values()].map((winner) => winner.index));
  return entries.filter((entry, index) => {
    const media = entry.type === 'movie' ? entry.dto.movie : entry.dto.show;
    const imdb = media?.ids?.imdb?.trim().toLowerCase();
    return !imdb || kept.has(index);
  });
}

function personCreditEntries(
  response: TraktPersonCreditsDto | null | undefined,
  type: MediaType,
): PersonCreditEntry[] {
  const cast = (response?.cast ?? []).map((dto) => ({ type, dto }));
  const crew = Object.values(response?.crew ?? {})
    .flatMap((entries) => entries ?? [])
    .map((dto) => ({
      type,
      dto: {
        character: dto.job ?? dto.jobs?.[0] ?? null,
        movie: dto.movie,
        show: dto.show,
      } satisfies TraktPersonCreditDto,
    }));
  return [...cast, ...crew];
}

function lookupKey(type: MediaType, dto: TraktMediaDto): string | null {
  const imdb = dto.ids?.imdb?.trim();
  if (imdb) {
    return `${type}:imdb:${imdb}`;
  }

  const title = dto.title?.trim();
  if (!title) {
    return null;
  }

  return `${type}:title:${normalizeTitle(title)}:${traktReleaseYear(dto) ?? ''}`;
}

function traktReleaseYear(dto: TraktMediaDto): number | null {
  if (typeof dto.year === 'number' && Number.isFinite(dto.year) && dto.year > 0) {
    return dto.year;
  }

  const date = (dto as TraktShowDto).first_aired ?? dto.released;
  return yearFromDate(date);
}

function yearFromDate(date: string | null | undefined): number | null {
  if (typeof date !== 'string') {
    return null;
  }

  const match = /^(\d{4})/.exec(date.trim());
  return match ? Number(match[1]) : null;
}

function normalizeTitle(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function positiveId(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

function firstTmdbId(
  results: readonly TmdbLookupSearchResultDto[] | null | undefined,
): number | null {
  for (const result of results ?? []) {
    const id = positiveId(result?.id);
    if (id !== null) {
      return id;
    }
  }

  return null;
}

function pickBestTmdbId(
  results: readonly TmdbLookupSearchResultDto[],
  type: MediaType,
  title: string,
  year: number | null,
): number | null {
  const candidates: { id: number; title: string; year: number | null }[] = [];

  for (const result of results) {
    const id = positiveId(result?.id);
    if (id === null) {
      continue;
    }

    const candidateTitle =
      type === 'movie'
        ? (result.title ?? result.original_title ?? '')
        : (result.name ?? result.original_name ?? '');
    const date = type === 'movie' ? result.release_date : result.first_air_date;

    candidates.push({
      id,
      title: normalizeTitle(candidateTitle),
      year: yearFromDate(date),
    });
  }

  if (candidates.length === 0) {
    return null;
  }

  const normalizedTitle = normalizeTitle(title);
  const exact =
    normalizedTitle.length > 0
      ? candidates.find(
          (candidate) =>
            candidate.title === normalizedTitle && (year === null || candidate.year === year),
        )
      : undefined;

  return exact ? exact.id : candidates[0].id;
}
