import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, of, shareReplay, switchMap, throwError, type Observable } from 'rxjs';

import type {
  MediaDetails,
  MediaSummary,
  MediaType,
  Paged,
  Video,
} from '../../domain/models/media.model';
import type { PersonCredit, PersonDetails } from '../../domain/models/person.model';
import type { MediaReview } from '../../domain/models/review.model';
import { MediaRepository } from '../../domain/ports/media.repository';
import { MovieRepository } from '../../domain/ports/movie.repository';
import { PersonRepository } from '../../domain/ports/person.repository';
import { SearchRepository } from '../../domain/ports/search.repository';
import { TvRepository } from '../../domain/ports/tv.repository';
import { DEFAULT_LANGUAGE, TMDB_API_BASE } from './tmdb.constants';
import type {
  TmdbCombinedCreditsDto,
  TmdbMixedDto,
  TmdbMovieDetailsDto,
  TmdbMovieDto,
  TmdbPagedResponse,
  TmdbPersonDetailsDto,
  TmdbReviewDto,
  TmdbTvDetailsDto,
  TmdbTvDto,
  TmdbVideosDto,
} from './tmdb.dto';
import {
  dedupePersonCredits,
  mapMixed,
  mapMovie,
  mapMovieDetails,
  mapPaged,
  mapPersonCredit,
  mapPersonDetails,
  mapReview,
  mapTv,
  mapTvDetails,
  mapVideo,
} from './tmdb.mapper';

type QueryParams = Record<string, string | number | boolean>;

/**
 * Details carry their stills, cast and trailers inline: one round-trip fills
 * the poster deck, the Elenco tab and the Tráilers tab. `null` in either
 * language list keeps textless art and silent clips.
 */
const DETAILS_PARAMS: QueryParams = {
  language: DEFAULT_LANGUAGE,
  append_to_response: 'images,credits,videos',
  include_image_language: 'es,en,null',
  include_video_language: 'es,en,null',
};

/** Catalog data barely moves: 5 minutes keeps navigation instant without stale shelves. */
const CACHE_TTL_MS = 5 * 60_000;

/** Enough for a few pages of a session; the oldest request is evicted first. */
const CACHE_MAX_ENTRIES = 40;

@Injectable({ providedIn: 'root' })
export class TmdbHttpRepository
  implements MovieRepository, TvRepository, SearchRepository, MediaRepository, PersonRepository
{
  private readonly http = inject(HttpClient);

  /**
   * The home asks for the same list from two sections (e.g. "En cine" and
   * "Últimos avances"), and a route revisit re-asks for details. Sharing the
   * in-flight response keeps that to one request without a global store.
   */
  private readonly requests = new Map<
    string,
    { expiresAt: number; response$: Observable<unknown> }
  >();

  getNowPlaying(): Observable<Paged<MediaSummary>> {
    return this.get<TmdbPagedResponse<TmdbMovieDto>>('movie/now_playing', {
      language: DEFAULT_LANGUAGE,
      page: 1,
    }).pipe(map((response) => mapPaged(response, mapMovie)));
  }

  getPopular(page: number): Observable<Paged<MediaSummary>> {
    return this.get<TmdbPagedResponse<TmdbMovieDto>>('movie/popular', {
      language: DEFAULT_LANGUAGE,
      page,
    }).pipe(map((response) => mapPaged(response, mapMovie)));
  }

  getTopRated(page: number): Observable<Paged<MediaSummary>> {
    return this.get<TmdbPagedResponse<TmdbMovieDto>>('movie/top_rated', {
      language: DEFAULT_LANGUAGE,
      page,
    }).pipe(map((response) => mapPaged(response, mapMovie)));
  }

  getUpcoming(page: number): Observable<Paged<MediaSummary>> {
    return this.get<TmdbPagedResponse<TmdbMovieDto>>('movie/upcoming', {
      language: DEFAULT_LANGUAGE,
      page,
    }).pipe(map((response) => mapPaged(response, mapMovie)));
  }

  getDetails(id: number): Observable<MediaDetails> {
    return this.get<TmdbMovieDetailsDto>(`movie/${id}`, DETAILS_PARAMS).pipe(map(mapMovieDetails));
  }

  getPopularTv(page: number): Observable<Paged<MediaSummary>> {
    return this.get<TmdbPagedResponse<TmdbTvDto>>('tv/popular', {
      language: DEFAULT_LANGUAGE,
      page,
    }).pipe(map((response) => mapPaged(response, mapTv)));
  }

  getAiringTodayTv(page: number): Observable<Paged<MediaSummary>> {
    return this.get<TmdbPagedResponse<TmdbTvDto>>('tv/airing_today', {
      language: DEFAULT_LANGUAGE,
      page,
    }).pipe(map((response) => mapPaged(response, mapTv)));
  }

  getTopRatedTv(page: number): Observable<Paged<MediaSummary>> {
    return this.get<TmdbPagedResponse<TmdbTvDto>>('tv/top_rated', {
      language: DEFAULT_LANGUAGE,
      page,
    }).pipe(map((response) => mapPaged(response, mapTv)));
  }

  getTvDetails(id: number): Observable<MediaDetails> {
    return this.get<TmdbTvDetailsDto>(`tv/${id}`, DETAILS_PARAMS).pipe(map(mapTvDetails));
  }

  search(query: string, page: number): Observable<Paged<MediaSummary>> {
    return this.get<TmdbPagedResponse<TmdbMixedDto>>('search/multi', {
      query,
      page,
      include_adult: false,
      language: DEFAULT_LANGUAGE,
    }).pipe(map((response) => mapPaged(response, mapMixed)));
  }

  getTrending(): Observable<Paged<MediaSummary>> {
    return this.get<TmdbPagedResponse<TmdbMixedDto>>('trending/all/day', {
      language: DEFAULT_LANGUAGE,
      page: 1,
    }).pipe(map((response) => mapPaged(response, mapMixed)));
  }

  getVideos(
    type: MediaType,
    id: number,
    language = DEFAULT_LANGUAGE,
  ): Observable<readonly Video[]> {
    return this.getVideosForLanguage(type, id, language).pipe(
      switchMap((videos) =>
        videos.length > 0 ? of(videos) : this.getVideosForLanguage(type, id, 'en-US'),
      ),
    );
  }

  getReviews(type: MediaType, id: number, page: number): Observable<Paged<MediaReview>> {
    // No language filter: reviews arrive in whatever language their authors wrote.
    return this.get<TmdbPagedResponse<TmdbReviewDto>>(`${type}/${id}/reviews`, {
      page,
    }).pipe(map((response) => mapPaged(response, mapReview)));
  }

  getPersonDetails(id: number): Observable<PersonDetails> {
    return this.get<TmdbPersonDetailsDto>(`person/${id}`, { language: DEFAULT_LANGUAGE }).pipe(
      map(mapPersonDetails),
    );
  }

  getPersonCredits(id: number): Observable<readonly PersonCredit[]> {
    return this.get<TmdbCombinedCreditsDto>(`person/${id}/combined_credits`, {
      language: DEFAULT_LANGUAGE,
    }).pipe(
      map((response) =>
        dedupePersonCredits(
          (response.cast ?? [])
            .filter((credit) => credit.media_type === 'movie' || credit.media_type === 'tv')
            .map(mapPersonCredit),
        ),
      ),
    );
  }

  private getVideosForLanguage(
    type: MediaType,
    id: number,
    language: string,
  ): Observable<readonly Video[]> {
    return this.get<TmdbVideosDto>(`${type}/${id}/videos`, { language }).pipe(
      map((response) => (response.results ?? []).map(mapVideo)),
    );
  }

  private get<T>(path: string, params: QueryParams = {}): Observable<T> {
    const httpParams = new HttpParams({ fromObject: params });
    const key = `${path}?${httpParams.toString()}`;
    const cached = this.requests.get(key);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.response$ as Observable<T>;
    }

    const response$ = this.http.get<T>(`${TMDB_API_BASE}/${path}`, { params: httpParams }).pipe(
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
}
