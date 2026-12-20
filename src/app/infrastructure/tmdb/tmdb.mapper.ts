import type {
  CastMember,
  Genre,
  MediaDetails,
  MediaImage,
  Video,
} from '../../domain/models/media.model';
import type {
  TmdbCastDto,
  TmdbGenreDto,
  TmdbImageDto,
  TmdbImagesDto,
  TmdbMovieDetailsDto,
  TmdbTvDetailsDto,
  TmdbVideosDto,
} from './tmdb.dto';

function stringOrNull(value: string | null | undefined): string | null {
  return value === undefined || value === null || value === '' ? null : value;
}

function numberOr(value: number | null | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function positiveNumber(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

function mapTmdbCast(cast: readonly TmdbCastDto[] | null | undefined): readonly CastMember[] {
  const members: CastMember[] = [];

  for (const [index, member] of (cast ?? []).entries()) {
    const id = positiveNumber(member.id);
    const name = stringOrNull(member.name);
    const profilePath = stringOrNull(member.profile_path);

    if (id === null || name === null || profilePath === null) {
      continue;
    }

    members.push({
      id,
      name,
      character: member.character ?? '',
      profilePath,
      order: numberOr(member.order, index),
    });
  }

  return members;
}

function mapTmdbGenres(genres: readonly TmdbGenreDto[] | null | undefined): readonly Genre[] {
  const seen = new Set<number>();
  const result: Genre[] = [];

  for (const genre of genres ?? []) {
    const id = positiveNumber(genre.id);
    const name = stringOrNull(genre.name);

    if (id === null || name === null || seen.has(id)) {
      continue;
    }

    seen.add(id);
    result.push({ id, name });
  }

  return result;
}

function normalizeVideoType(type: string | null | undefined): string {
  const value = (type ?? '').trim();
  if (!value) {
    return 'Trailer';
  }
  return value[0].toUpperCase() + value.slice(1).toLowerCase();
}

export function mapTmdbVideos(videos: TmdbVideosDto | null | undefined): readonly Video[] {
  const all: Video[] = [];

  for (const dto of videos?.results ?? []) {
    const key = stringOrNull(dto.key);

    if (!key) {
      continue;
    }

    all.push({
      id: stringOrNull(dto.id) ?? key,
      key,
      name: dto.name ?? '',
      site: dto.site ?? '',
      type: normalizeVideoType(dto.type),
      official: dto.official ?? false,
      language: dto.iso_639_1 ?? '',
    });
  }

  const youTube = all.filter((video) => video.site === 'YouTube');
  const candidates = youTube.length > 0 ? youTube : all;
  const spanish = candidates.filter((video) => video.language.toLowerCase().startsWith('es'));

  return spanish.length > 0 ? spanish : candidates;
}

/** Backdrops below this width look soft in the full-screen 16:9 viewer. */
const MIN_GALLERY_WIDTH = 1280;

/** Keeps detail galleries light and the payload predictable. */
const MAX_IMAGES = 12;

function isGalleryBackdrop(dto: TmdbImageDto): boolean {
  const width = numberOr(dto.width, 0);
  const height = numberOr(dto.height, 0);

  return width >= MIN_GALLERY_WIDTH && height > 0 && width > height;
}

/** Without textless art, keep one language group so localized copies do not repeat. */
function pickSingleLanguageBackdrops(candidates: readonly TmdbImageDto[]): readonly TmdbImageDto[] {
  const groups = new Map<string, TmdbImageDto[]>();

  for (const dto of candidates) {
    const language = stringOrNull(dto.iso_639_1) ?? 'und';
    const group = groups.get(language);
    if (group) {
      group.push(dto);
    } else {
      groups.set(language, [dto]);
    }
  }

  const english = groups.get('en');
  if (english?.length) {
    return english;
  }

  let largest: TmdbImageDto[] = [];
  for (const group of groups.values()) {
    if (group.length > largest.length) {
      largest = group;
    }
  }
  return largest;
}

/**
 * Maps TMDB gallery backdrops only: horizontal, high-resolution stills. Posters
 * stay out of the 16:9 viewer (they get cropped), and textless stills are
 * preferred so language variants of the same artwork do not duplicate.
 */
export function mapTmdbImages(images: TmdbImagesDto | null | undefined): readonly MediaImage[] {
  const seen = new Set<string>();
  const stills: MediaImage[] = [];

  const candidates = (images?.backdrops ?? []).filter(isGalleryBackdrop);
  const textless = candidates.filter((dto) => stringOrNull(dto.iso_639_1) === null);
  const selected = textless.length > 0 ? textless : pickSingleLanguageBackdrops(candidates);
  const ordered = [...selected].sort(
    (a, b) =>
      numberOr(b.vote_average, 0) - numberOr(a.vote_average, 0) ||
      numberOr(b.width, 0) - numberOr(a.width, 0),
  );

  for (const dto of ordered) {
    const path = stringOrNull(dto.file_path);
    if (!path || seen.has(path)) {
      continue;
    }
    seen.add(path);
    stills.push({
      path,
      width: numberOr(dto.width, 0),
      height: numberOr(dto.height, 0),
      language: stringOrNull(dto.iso_639_1),
      voteAverage: numberOr(dto.vote_average, 0),
    });
  }

  return stills.slice(0, MAX_IMAGES);
}

export function mapTmdbMovieDetails(
  dto: TmdbMovieDetailsDto,
  fallbackId?: number | null,
): MediaDetails | null {
  const id = positiveNumber(dto.id) ?? positiveNumber(fallbackId);

  if (id === null) {
    return null;
  }

  return {
    id,
    type: 'movie',
    // Keep the base/original title invariant across UI languages.
    title: stringOrNull(dto.original_title) ?? stringOrNull(dto.title) ?? '',
    overview: dto.overview ?? '',
    posterPath: stringOrNull(dto.poster_path),
    backdropPath: stringOrNull(dto.backdrop_path),
    images: mapTmdbImages(dto.images),
    cast: mapTmdbCast(dto.credits?.cast),
    videos: mapTmdbVideos(dto.videos),
    voteAverage: numberOr(dto.vote_average, 0),
    voteCount: numberOr(dto.vote_count, 0),
    genres: mapTmdbGenres(dto.genres),
    releaseDate: stringOrNull(dto.release_date),
    endDate: null,
    runtimeMinutes: positiveNumber(dto.runtime),
    seasons: null,
    episodes: null,
    status: stringOrNull(dto.status),
    tagline: stringOrNull(dto.tagline),
  };
}

export function mapTmdbTvDetails(
  dto: TmdbTvDetailsDto,
  fallbackId?: number | null,
): MediaDetails | null {
  const id = positiveNumber(dto.id) ?? positiveNumber(fallbackId);

  if (id === null) {
    return null;
  }

  const runtime =
    (dto.episode_run_time ?? []).find(
      (value): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0,
    ) ?? null;

  return {
    id,
    type: 'tv',
    // Keep the base/original title invariant across UI languages.
    title: stringOrNull(dto.original_name) ?? stringOrNull(dto.name) ?? '',
    overview: dto.overview ?? '',
    posterPath: stringOrNull(dto.poster_path),
    backdropPath: stringOrNull(dto.backdrop_path),
    images: mapTmdbImages(dto.images),
    cast: mapTmdbCast(dto.credits?.cast),
    videos: mapTmdbVideos(dto.videos),
    voteAverage: numberOr(dto.vote_average, 0),
    voteCount: numberOr(dto.vote_count, 0),
    genres: mapTmdbGenres(dto.genres),
    releaseDate: stringOrNull(dto.first_air_date),
    endDate: stringOrNull(dto.last_air_date),
    runtimeMinutes: runtime,
    seasons: positiveNumber(dto.number_of_seasons),
    episodes: positiveNumber(dto.number_of_episodes),
    status: stringOrNull(dto.status),
    tagline: stringOrNull(dto.tagline),
  };
}
