import type { MediaSummary, MediaType, Paged, Video } from '../../domain/models/media.model';
import type { PersonCredit, PersonDetails } from '../../domain/models/person.model';
import type { MediaReview } from '../../domain/models/review.model';
import type {
  TraktCommentDto,
  TraktMediaDto,
  TraktMovieDto,
  TraktPersonCreditDto,
  TraktPersonDto,
  TraktSearchResultDto,
  TraktSearchTarget,
  TraktShowDto,
  TraktTrendingItemDto,
  TraktVideoDto,
} from './trakt.dto';

function stringOrNull(value: string | null | undefined): string | null {
  return value === undefined || value === null || value === '' ? null : value;
}

function numberOr(value: number | null | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Trakt list payloads omit the scheme (`media.trakt.tv/...`). Always emit `https://`. */
export function absoluteTraktImage(path: string | null | undefined): string | null {
  const value = stringOrNull(path)?.trim();

  if (!value) {
    return null;
  }

  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  if (value.startsWith('//')) {
    return `https:${value}`;
  }

  return `https://${value.replace(/^\/+/, '')}`;
}

function positiveTmdbId(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

export function traktTmdbId(ids: TraktMediaDto['ids'] | undefined): number | null {
  return positiveTmdbId(ids?.tmdb);
}

function resolvedTmdbId(
  ids: TraktMediaDto['ids'] | undefined,
  fallbackId: number | null | undefined,
): number | null {
  return traktTmdbId(ids) ?? positiveTmdbId(fallbackId);
}

function firstImage(paths: readonly string[] | null | undefined): string | null {
  for (const path of paths ?? []) {
    const absolute = absoluteTraktImage(path);
    if (absolute) {
      return absolute;
    }
  }
  return null;
}

function mapSummaryWithType(
  type: MediaType,
  dto: TraktMediaDto,
  fallbackId?: number | null,
): MediaSummary | null {
  const id = resolvedTmdbId(dto.ids, fallbackId);

  if (id === null) {
    return null;
  }

  const posterPath = firstImage(dto.images?.poster);
  const backdropPath = firstImage(dto.images?.fanart);
  const releaseDate = stringOrNull(
    type === 'tv' ? ((dto as TraktShowDto).first_aired ?? dto.released) : dto.released,
  );
  const genreSlugs = (dto.genres ?? []).map((slug) => slug.trim().toLowerCase()).filter(Boolean);

  return {
    id,
    type,
    title: dto.title ?? '',
    originalTitle: dto.title ?? '',
    overview: dto.overview ?? '',
    posterPath,
    backdropPath,
    releaseDate,
    voteAverage: numberOr(dto.rating, 0),
    voteCount: numberOr(dto.votes, 0),
    // No direct Trakt equivalent; keep 0 until the UI stops sorting by popularity.
    popularity: 0,
    // Numeric TMDB genre ids are not available from Trakt; use `genreSlugs`.
    genreIds: [],
    genreSlugs,
    trailerUrl: stringOrNull(dto.trailer) ?? undefined,
    originalLanguage: dto.language ?? '',
    originCountry: dto.country ? [dto.country.toUpperCase()] : [],
    adult: false,
  };
}

export function mapTraktMovieSummary(
  dto: TraktMovieDto,
  fallbackId?: number | null,
): MediaSummary | null {
  return mapSummaryWithType('movie', dto, fallbackId);
}

export function mapTraktShowSummary(
  dto: TraktShowDto,
  fallbackId?: number | null,
): MediaSummary | null {
  return mapSummaryWithType('tv', dto, fallbackId);
}

export function mapTraktSummary(
  type: MediaType,
  dto: TraktMediaDto,
  fallbackId?: number | null,
): MediaSummary | null {
  return mapSummaryWithType(type, dto, fallbackId);
}

export function mapTraktSearchResult(
  result: TraktSearchResultDto,
  fallbackId?: number | null,
): MediaSummary | null {
  if (result.type === 'movie' || (!result.type && result.movie)) {
    return result.movie ? mapTraktMovieSummary(result.movie, fallbackId) : null;
  }
  if (result.type === 'show' || (!result.type && result.show)) {
    return result.show ? mapTraktShowSummary(result.show, fallbackId) : null;
  }
  return null;
}

/**
 * Trending endpoints wrap items with watcher counts. Merge both media types
 * sorted by watchers so the combined "Tendencias" feed keeps Trakt's ranking.
 */
export function mapTraktTrending(
  movies: readonly TraktTrendingItemDto[] | null | undefined,
  shows: readonly TraktTrendingItemDto[] | null | undefined,
): readonly MediaSummary[] {
  const entries: { watchers: number; media: MediaSummary }[] = [];

  for (const item of movies ?? []) {
    const dto = item.movie ?? (item as unknown as TraktMovieDto);
    const media = dto ? mapTraktMovieSummary(dto) : null;
    if (media) {
      entries.push({ watchers: numberOr(item.watchers, 0), media });
    }
  }

  for (const item of shows ?? []) {
    const dto = item.show ?? (item as unknown as TraktShowDto);
    const media = dto ? mapTraktShowSummary(dto) : null;
    if (media) {
      entries.push({ watchers: numberOr(item.watchers, 0), media });
    }
  }

  return entries.sort((a, b) => b.watchers - a.watchers).map((entry) => entry.media);
}

export interface TraktPaginationMeta {
  page: number;
  totalPages: number;
  totalResults: number;
}

export function mapTraktPaged<TDto, TModel>(
  dtos: readonly TDto[] | null | undefined,
  meta: TraktPaginationMeta,
  mapper: (dto: TDto) => TModel | null,
): Paged<TModel> {
  const items: TModel[] = [];

  for (const dto of dtos ?? []) {
    const mapped = mapper(dto);
    if (mapped !== null) {
      items.push(mapped);
    }
  }

  return {
    page: meta.page,
    totalPages: meta.totalPages,
    totalResults: meta.totalResults,
    items,
  };
}

export function mapTraktPersonDetails(
  dto: TraktPersonDto,
  fallbackId?: number | null,
): PersonDetails | null {
  const id = resolvedTmdbId(dto.ids, fallbackId);

  if (id === null) {
    return null;
  }

  return {
    id,
    name: dto.name ?? '',
    biography: dto.biography ?? '',
    profilePath: firstImage(dto.images?.headshot),
    birthday: stringOrNull(dto.birthday),
    deathday: stringOrNull(dto.death),
    placeOfBirth: stringOrNull(dto.birthplace),
    knownForDepartment: stringOrNull(dto.known_for_department),
  };
}

export function mapTraktPersonCredit(
  dto: TraktPersonCreditDto,
  type: MediaType,
  fallbackId?: number | null,
): PersonCredit | null {
  const mediaDto = type === 'movie' ? dto.movie : dto.show;

  if (!mediaDto) {
    return null;
  }

  const media = mapSummaryWithType(type, mediaDto, fallbackId);
  if (!media) {
    return null;
  }

  return {
    media,
    character: stringOrNull(dto.character ?? dto.characters?.[0] ?? dto.job ?? dto.jobs?.[0]),
  };
}

export function dedupeTraktPersonCredits(
  credits: readonly PersonCredit[],
): readonly PersonCredit[] {
  const seen = new Set<string>();

  return credits.filter((credit) => {
    const key = `${credit.media.type}:${credit.media.id}`;
    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

export function mapTraktVideos(
  videos: readonly TraktVideoDto[] | null | undefined,
): readonly Video[] {
  const all: Video[] = [];

  for (const dto of videos ?? []) {
    const key = youtubeKey(dto.url) ?? stringOrNull(dto.id);
    if (!key) {
      continue;
    }

    all.push({
      id: stringOrNull(dto.id) ?? key,
      key,
      name: dto.title ?? '',
      site: 'YouTube',
      type: normalizeVideoType(dto.type),
      official: dto.official ?? false,
      language: dto.language ?? '',
    });
  }

  const spanish = all.filter((video) => video.language.toLowerCase().startsWith('es'));
  return spanish.length > 0 ? spanish : all;
}

function youtubeKey(url: string | null | undefined): string | null {
  const value = stringOrNull(url);

  if (!value) {
    return null;
  }

  const match =
    /[?&]v=([A-Za-z0-9_-]{6,})/.exec(value) ??
    /youtu\.be\/([A-Za-z0-9_-]{6,})/.exec(value) ??
    /\/embed\/([A-Za-z0-9_-]{6,})/.exec(value) ??
    /\/shorts\/([A-Za-z0-9_-]{6,})/.exec(value);

  return match?.[1] ?? null;
}

function normalizeVideoType(type: string | null | undefined): string {
  const value = (type ?? '').trim();
  if (!value) {
    return 'Trailer';
  }
  return value[0].toUpperCase() + value.slice(1).toLowerCase();
}

export function isAllowedReviewLanguage(language: string | null | undefined): boolean {
  if (!language) {
    return true;
  }
  const normalized = language.trim().toLowerCase();
  return normalized.startsWith('en') || normalized.startsWith('es');
}

export function mapTraktReview(dto: TraktCommentDto): MediaReview | null {
  const content = dto.comment ?? '';

  if (dto.spoiler === true || !content.trim() || !isAllowedReviewLanguage(dto.language)) {
    return null;
  }

  return {
    id: dto.id === undefined || dto.id === null ? '' : String(dto.id),
    author: dto.user?.username ?? '',
    content,
    createdAt: stringOrNull(dto.created_at),
    rating: typeof dto.rating === 'number' && Number.isFinite(dto.rating) ? dto.rating : null,
    avatarPath: null,
  };
}

export function mapTraktReviews(
  dtos: readonly TraktCommentDto[] | null | undefined,
): readonly MediaReview[] {
  const reviews: MediaReview[] = [];

  for (const dto of dtos ?? []) {
    const review = mapTraktReview(dto);
    if (review) {
      reviews.push(review);
    }
  }

  return reviews;
}

export function extractTraktId(
  response: readonly TraktSearchResultDto[] | TraktSearchResultDto | null | undefined,
  target: TraktSearchTarget,
): number | null {
  const list = Array.isArray(response) ? response : response ? [response] : [];

  for (const result of list) {
    const payload =
      target === 'movie' ? result.movie : target === 'show' ? result.show : result.person;
    const ids = payload?.ids ?? (result as unknown as { ids?: { trakt?: number } }).ids;

    if (typeof ids?.trakt === 'number' && Number.isFinite(ids.trakt)) {
      return ids.trakt;
    }
  }

  return null;
}
