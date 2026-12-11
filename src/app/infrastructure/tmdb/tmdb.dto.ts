/** Raw TMDB payloads. `snake_case` is contained in this file and the mapper. */

export interface TmdbPagedResponse<T> {
  page: number;
  total_pages: number;
  total_results: number;
  results: T[];
}

export interface TmdbGenreDto {
  id: number;
  name: string;
}

export interface TmdbMovieDto {
  id: number;
  title: string;
  original_title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string | null;
  vote_average: number;
  vote_count: number;
  popularity: number;
  genre_ids: number[];
  adult: boolean;
}

export interface TmdbTvDto {
  id: number;
  name: string;
  original_name: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  first_air_date: string | null;
  vote_average: number;
  vote_count: number;
  popularity: number;
  genre_ids: number[];
}

export interface TmdbMixedDto {
  id: number;
  media_type?: 'movie' | 'tv' | 'person';
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string | null;
  first_air_date?: string | null;
  vote_average?: number;
  vote_count?: number;
  popularity?: number;
  genre_ids?: number[];
  adult?: boolean;
}

export interface TmdbImageDto {
  file_path: string | null;
  width: number;
  height: number;
  iso_639_1: string | null;
  vote_average: number;
  vote_count: number;
  aspect_ratio: number;
}

/** Arrives through `append_to_response=images` on the details endpoints. */
export interface TmdbImageSetDto {
  backdrops?: TmdbImageDto[];
  posters?: TmdbImageDto[];
  logos?: TmdbImageDto[];
}

export interface TmdbMovieDetailsDto {
  id: number;
  title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  vote_count: number;
  runtime: number | null;
  status: string | null;
  tagline: string | null;
  release_date: string | null;
  genres: TmdbGenreDto[];
  images?: TmdbImageSetDto;
  credits?: TmdbCreditsDto;
  videos?: TmdbVideosDto;
}

export interface TmdbTvDetailsDto {
  id: number;
  name: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  vote_count: number;
  number_of_seasons: number | null;
  number_of_episodes: number | null;
  status: string | null;
  tagline: string | null;
  first_air_date: string | null;
  last_air_date: string | null;
  genres: TmdbGenreDto[];
  images?: TmdbImageSetDto;
  credits?: TmdbCreditsDto;
  videos?: TmdbVideosDto;
}

export interface TmdbCastDto {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
}

export interface TmdbCreditsDto {
  cast: TmdbCastDto[];
}

export interface TmdbVideoDto {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official: boolean;
  iso_639_1: string;
}

export interface TmdbVideosDto {
  results: TmdbVideoDto[];
}

export interface TmdbPersonDetailsDto {
  id: number;
  name: string;
  biography: string;
  profile_path: string | null;
  birthday: string | null;
  deathday: string | null;
  place_of_birth: string | null;
  known_for_department: string | null;
}

export interface TmdbCombinedCreditDto extends TmdbMixedDto {
  character?: string;
}

export interface TmdbCombinedCreditsDto {
  cast: TmdbCombinedCreditDto[];
  crew: TmdbCombinedCreditDto[];
}

export interface TmdbReviewAuthorDetailsDto {
  username?: string;
  rating?: number | null;
  avatar_path?: string | null;
}

export interface TmdbReviewDto {
  id?: string;
  author?: string;
  content?: string;
  created_at?: string | null;
  author_details?: TmdbReviewAuthorDetailsDto;
}
