/** Raw Trakt API payloads. `snake_case` stays contained in this file and the mapper. */

export type TraktSearchTarget = 'movie' | 'show' | 'person';

export interface TraktIdsDto {
  trakt?: number;
  slug?: string;
  imdb?: string | null;
  tmdb?: number | null;
}

export interface TraktImagesDto {
  fanart?: string[] | null;
  poster?: string[] | null;
  logo?: string[] | null;
  clearart?: string[] | null;
  banner?: string[] | null;
  thumb?: string[] | null;
  headshot?: string[] | null;
  screenshot?: string[] | null;
}

/**
 * Fields shared by the Trakt movie/show full objects (`extended=full,images`).
 * `ids.tmdb` is the canonical identity in this app (S1).
 */
export interface TraktMediaDto {
  title: string;
  year?: number | null;
  ids: TraktIdsDto;
  tagline?: string | null;
  overview?: string | null;
  released?: string | null;
  runtime?: number | null;
  country?: string | null;
  status?: string | null;
  rating?: number | null;
  votes?: number | null;
  genres?: string[] | null;
  language?: string | null;
  trailer?: string | null;
  images?: TraktImagesDto | null;
}

export type TraktMovieDto = TraktMediaDto;

export interface TraktShowDto extends TraktMediaDto {
  first_aired?: string | null;
  last_aired?: string | null;
  aired_episodes?: number | null;
}

export interface TraktSearchResultDto {
  type?: TraktSearchTarget | string;
  score?: number | null;
  movie?: TraktMovieDto;
  show?: TraktShowDto;
  person?: TraktPersonDto;
}

/** `/movies/trending` and `/shows/trending` wrap the media with watcher counts. */
export interface TraktTrendingItemDto {
  watchers?: number | null;
  movie?: TraktMovieDto;
  show?: TraktShowDto;
}

/** `/movies|shows/anticipated` wrap the media with a `list_count`. */
export interface TraktAnticipatedItemDto {
  list_count?: number | null;
  movie?: TraktMovieDto | null;
  show?: TraktShowDto | null;
}

export interface TraktEpisodeDto {
  number?: number | null;
  season?: number | null;
  ids?: TraktIdsDto;
}

export interface TraktSeasonDto {
  number?: number | null;
  ids?: TraktIdsDto;
  episode_count?: number | null;
  aired_episodes?: number | null;
  episodes?: TraktEpisodeDto[] | null;
}

export interface TraktPersonDto {
  name: string;
  ids: TraktIdsDto;
  biography?: string | null;
  birthday?: string | null;
  death?: string | null;
  birthplace?: string | null;
  gender?: string | null;
  known_for_department?: string | null;
  images?: TraktImagesDto | null;
}

export interface TraktCastDto {
  character?: string | null;
  characters?: string[] | null;
  person?: TraktPersonDto | null;
}

export interface TraktPeopleDto {
  cast?: TraktCastDto[] | null;
  crew?: unknown[] | null;
}

export interface TraktPersonCreditDto {
  character?: string | null;
  characters?: string[] | null;
  job?: string | null;
  jobs?: string[] | null;
  movie?: TraktMovieDto | null;
  show?: TraktShowDto | null;
}

export interface TraktPersonCrewCreditDto {
  job?: string | null;
  jobs?: string[] | null;
  movie?: TraktMovieDto | null;
  show?: TraktShowDto | null;
}

export interface TraktPersonCreditsDto {
  cast?: TraktPersonCreditDto[] | null;
  crew?: Record<string, TraktPersonCrewCreditDto[] | null> | null;
}

export interface TraktVideoDto {
  id?: string | null;
  title?: string | null;
  url?: string | null;
  site?: string | null;
  type?: string | null;
  size?: number | null;
  official?: boolean | null;
  language?: string | null;
  country?: string | null;
}

export interface TraktCommentUserDto {
  username?: string | null;
  ids?: {
    slug?: string;
  };
}

export interface TraktCommentDto {
  id?: number | null;
  parent_id?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
  comment?: string | null;
  spoiler?: boolean | null;
  review?: boolean | null;
  likes?: number | null;
  replies?: number | null;
  rating?: number | null;
  user?: TraktCommentUserDto | null;
}

/** Minimal TMDB lookup payloads used to resolve a missing `ids.tmdb`. */
export interface TmdbLookupSearchResultDto {
  id?: number | null;
  title?: string | null;
  name?: string | null;
  original_title?: string | null;
  original_name?: string | null;
  release_date?: string | null;
  first_air_date?: string | null;
}

export interface TmdbLookupFindResponseDto {
  movie_results?: readonly TmdbLookupSearchResultDto[] | null;
  tv_results?: readonly TmdbLookupSearchResultDto[] | null;
}

export interface TmdbLookupSearchResponseDto {
  results?: readonly TmdbLookupSearchResultDto[] | null;
}

/** Restricted TMDB images payload used only to enrich detail galleries. */
export interface TmdbImageDto {
  file_path?: string | null;
  width?: number | null;
  height?: number | null;
  iso_639_1?: string | null;
  vote_average?: number | null;
}

export interface TmdbImagesDto {
  backdrops?: readonly TmdbImageDto[] | null;
  posters?: readonly TmdbImageDto[] | null;
}
