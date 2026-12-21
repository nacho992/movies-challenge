export type MediaType = 'movie' | 'tv';

export interface Genre {
  id: number;
  name: string;
}

/** Normalized view of a movie or a TV show used across the UI. */
export interface MediaSummary {
  id: number;
  type: MediaType;
  title: string;
  originalTitle: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  voteAverage: number;
  voteCount: number;
  popularity: number;
  genreIds: readonly number[];
  /** Trakt genre slugs (e.g. `science-fiction`, `talk-show`). */
  genreSlugs?: readonly string[];
  /** Trailer URL supplied by Trakt list endpoints (e.g. YouTube link). */
  trailerUrl?: string;
  /** ISO 639-1 original language code (empty when unknown). */
  originalLanguage: string;
  /** ISO 3166-1 codes of the production countries. */
  originCountry: readonly string[];
  adult: boolean;
}

/** Community score for one title; always sourced from Trakt. */
export interface MediaRating {
  rating: number;
  votes: number;
}

/** A still offered by the provider; backdrops and posters share the shape. */
export interface MediaImage {
  path: string;
  width: number;
  height: number;
  language: string | null;
  voteAverage: number;
}

/** Normalized details for a movie or a TV show. */
export interface MediaDetails {
  id: number;
  type: MediaType;
  title: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  /** Hero backdrop first, then the best-rated stills. Empty when unavailable. */
  images: readonly MediaImage[];
  /** Leading cast with a portrait; empty when the provider has none. */
  cast: readonly CastMember[];
  /** Trailers and clips, Spanish first. */
  videos: readonly Video[];
  voteAverage: number;
  voteCount: number;
  genres: readonly Genre[];
  releaseDate: string | null;
  endDate: string | null;
  runtimeMinutes: number | null;
  seasons: number | null;
  episodes: number | null;
  status: string | null;
  tagline: string | null;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profilePath: string | null;
  order: number;
}

export interface Video {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official: boolean;
  language: string;
}

export interface Paged<T> {
  page: number;
  totalPages: number;
  totalResults: number;
  items: readonly T[];
}

export function emptyPage<T>(): Paged<T> {
  return { page: 1, totalPages: 0, totalResults: 0, items: [] };
}
