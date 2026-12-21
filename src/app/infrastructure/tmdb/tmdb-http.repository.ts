import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, of, shareReplay, throwError, type Observable } from 'rxjs';

import type { MediaDetails, MediaType } from '../../domain/models/media.model';
import {
  MediaDetailsRepository,
  type MediaDetailsLanguage,
} from '../../domain/ports/media-details.repository';
import { PersonProfileRepository } from '../../domain/ports/person-profile.repository';
import { TMDB_LOOKUP_API_BASE } from './tmdb.constants';
import type { TmdbMovieDetailsDto, TmdbPersonDto, TmdbTvDetailsDto } from './tmdb.dto';
import { mapTmdbMovieDetails, mapTmdbTvDetails } from './tmdb.mapper';

type QueryParams = Record<string, string | number | boolean>;

/** Detail metadata changes slowly: share recent responses per language. */
const CACHE_TTL_MS = 5 * 60_000;

/** Enough for recent titles, including both UI languages. */
const CACHE_MAX_ENTRIES = 40;

const DETAIL_APPEND = 'credits,videos,images';

/**
 * TMDB adapter for localized movie/TV details.
 *
 * One request per detail returns localized metadata plus cast, videos and
 * gallery images through `append_to_response`. `language=es-MX` serves the
 * Spanish UI and `en-US` the English one.
 */
@Injectable({ providedIn: 'root' })
export class TmdbHttpRepository implements MediaDetailsRepository, PersonProfileRepository {
  private readonly http = inject(HttpClient);

  /** Shares in-flight and recent responses to dedupe repeated detail requests. */
  private readonly requests = new Map<
    string,
    { expiresAt: number; response$: Observable<unknown> }
  >();

  getDetails(
    type: MediaType,
    id: number,
    language: MediaDetailsLanguage,
  ): Observable<MediaDetails> {
    const path = `${type === 'movie' ? 'movie' : 'tv'}/${id}`;
    const params: QueryParams = {
      language: language === 'es' ? 'es-MX' : 'en-US',
      append_to_response: DETAIL_APPEND,
      include_image_language: 'es,en,null',
      include_video_language: 'es,en,null',
    };

    return this.request<TmdbMovieDetailsDto | TmdbTvDetailsDto>(path, params).pipe(
      map((dto) => {
        const mapped =
          type === 'movie'
            ? mapTmdbMovieDetails(dto as TmdbMovieDetailsDto, id)
            : mapTmdbTvDetails(dto as TmdbTvDetailsDto, id);

        if (!mapped) {
          throw new Error(`TMDB ${type} ${id} returned no id`);
        }

        return mapped;
      }),
    );
  }

  getOverview(
    type: MediaType,
    id: number,
    language: MediaDetailsLanguage,
  ): Observable<string | null> {
    const path = `${type === 'movie' ? 'movie' : 'tv'}/${id}`;
    const params: QueryParams = {
      language: language === 'es' ? 'es-MX' : 'en-US',
    };

    return this.request<TmdbMovieDetailsDto | TmdbTvDetailsDto>(path, params).pipe(
      map((dto) => {
        const overview = dto.overview?.trim();
        return overview ? overview : null;
      }),
      catchError(() => of(null)),
    );
  }

  getBiography(id: number, language: MediaDetailsLanguage): Observable<string | null> {
    const params: QueryParams = {
      language: language === 'es' ? 'es-MX' : 'en-US',
    };

    return this.request<TmdbPersonDto>(`person/${id}`, params).pipe(
      map((dto) => {
        const biography = dto.biography?.trim();
        return biography ? biography : null;
      }),
      catchError(() => of(null)),
    );
  }

  private request<T>(path: string, params: QueryParams): Observable<T> {
    const httpParams = new HttpParams({ fromObject: params });
    const key = `${path}?${httpParams.toString()}`;
    const cached = this.requests.get(key);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.response$ as Observable<T>;
    }

    const response$ = this.http
      .get<T>(`${TMDB_LOOKUP_API_BASE}/${path}`, { params: httpParams })
      .pipe(
        // A failed request must not poison the cache until the TTL expires.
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
