/** Raw TMDB detail payloads. `snake_case` stays contained in this file and the mapper. */

export interface TmdbGenreDto {
  id?: number | null;
  name?: string | null;
}

export interface TmdbCastDto {
  id?: number | null;
  name?: string | null;
  character?: string | null;
  profile_path?: string | null;
  order?: number | null;
}

export interface TmdbCreditsDto {
  cast?: readonly TmdbCastDto[] | null;
}

export interface TmdbVideoDto {
  id?: string | null;
  key?: string | null;
  name?: string | null;
  site?: string | null;
  type?: string | null;
  official?: boolean | null;
  iso_639_1?: string | null;
}

export interface TmdbVideosDto {
  results?: readonly TmdbVideoDto[] | null;
}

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

export interface TmdbPersonDto {
  biography?: string | null;
}

export interface TmdbDetailsBaseDto {
  id?: number | null;
  overview?: string | null;
  tagline?: string | null;
  poster_path?: string | null;
  backdrop_path?: string | null;
  genres?: readonly TmdbGenreDto[] | null;
  vote_average?: number | null;
  vote_count?: number | null;
  status?: string | null;
  credits?: TmdbCreditsDto | null;
  videos?: TmdbVideosDto | null;
  images?: TmdbImagesDto | null;
}

export interface TmdbMovieDetailsDto extends TmdbDetailsBaseDto {
  title?: string | null;
  original_title?: string | null;
  release_date?: string | null;
  runtime?: number | null;
}

export interface TmdbTvDetailsDto extends TmdbDetailsBaseDto {
  name?: string | null;
  original_name?: string | null;
  first_air_date?: string | null;
  last_air_date?: string | null;
  episode_run_time?: readonly number[] | null;
  number_of_seasons?: number | null;
  number_of_episodes?: number | null;
}
