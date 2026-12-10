import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, of, switchMap, type Observable } from 'rxjs';

import type {
  CastMember,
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
  TmdbCreditsDto,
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
  mapCast,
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
 * Details carry their stills inline, so opening the poster deck never waits
 * for a second round-trip. `null` in the language list keeps textless art.
 */
const DETAILS_PARAMS: QueryParams = {
  language: DEFAULT_LANGUAGE,
  append_to_response: 'images',
  include_image_language: 'es,en,null',
};

@Injectable({ providedIn: 'root' })
export class TmdbHttpRepository
  implements MovieRepository, TvRepository, SearchRepository, MediaRepository, PersonRepository
{
  private readonly http = inject(HttpClient);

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

  getCredits(type: MediaType, id: number): Observable<readonly CastMember[]> {
    return this.get<TmdbCreditsDto>(`${type}/${id}/credits`, {
      language: DEFAULT_LANGUAGE,
    }).pipe(
      map((response) => (response.cast ?? []).filter((member) => member.profile_path).map(mapCast)),
    );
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
    return this.http.get<T>(`${TMDB_API_BASE}/${path}`, {
      params: new HttpParams({ fromObject: params }),
    });
  }
}
