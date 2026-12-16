import type {
  CastMember,
  Genre,
  MediaDetails,
  MediaImage,
  MediaSummary,
  MediaType,
  Paged,
  Video,
} from '../../domain/models/media.model';
import type { PersonCredit, PersonDetails } from '../../domain/models/person.model';
import type { MediaReview } from '../../domain/models/review.model';
import type {
  TraktCastDto,
  TraktCommentDto,
  TraktMediaDto,
  TraktMovieDto,
  TraktPeopleDto,
  TraktPersonCreditDto,
  TraktPersonDto,
  TraktSearchResultDto,
  TraktSearchTarget,
  TraktSeasonDto,
  TraktShowDto,
  TraktTrendingItemDto,
  TraktVideoDto,
  TmdbImageDto,
  TmdbImagesDto,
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

/** Trakt returns genre slugs; map the known vocabulary to display names. */
const TRAKT_GENRE_NAMES: Readonly<Record<string, string>> = {
  action: 'Action',
  adventure: 'Adventure',
  animation: 'Animation',
  anime: 'Anime',
  biography: 'Biography',
  comedy: 'Comedy',
  crime: 'Crime',
  documentary: 'Documentary',
  drama: 'Drama',
  family: 'Family',
  fantasy: 'Fantasy',
  history: 'History',
  holiday: 'Holiday',
  horror: 'Horror',
  indie: 'Indie',
  music: 'Music',
  musical: 'Musical',
  mystery: 'Mystery',
  romance: 'Romance',
  'science-fiction': 'Science Fiction',
  short: 'Short',
  sport: 'Sport',
  thriller: 'Thriller',
  war: 'War',
  western: 'Western',
  news: 'News',
  reality: 'Reality',
  'talk-show': 'Talk Show',
  soap: 'Soap',
};

function genreName(slug: string): string {
  const normalized = slug.trim().toLowerCase();
  return (
    TRAKT_GENRE_NAMES[normalized] ??
    normalized
      .split('-')
      .filter(Boolean)
      .map((word) => word[0].toUpperCase() + word.slice(1))
      .join(' ')
  );
}

function genreId(slug: string): number {
  let hash = 0;
  for (const char of slug.toLowerCase()) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }
  return Math.abs(hash);
}

export function mapTraktGenres(slugs: readonly string[] | null | undefined): readonly Genre[] {
  const seen = new Set<string>();
  const genres: Genre[] = [];

  for (const raw of slugs ?? []) {
    const slug = raw.trim().toLowerCase();
    if (!slug || seen.has(slug)) {
      continue;
    }
    seen.add(slug);
    genres.push({ id: genreId(slug), name: genreName(slug) });
  }

  return genres;
}

/** Keeps detail galleries light and the payload predictable. */
const MAX_IMAGES = 12;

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

export function mapTraktCast(
  cast: readonly TraktCastDto[] | null | undefined,
): readonly CastMember[] {
  const members: CastMember[] = [];

  for (const [index, member] of (cast ?? []).entries()) {
    const person = member.person;
    const id = person ? traktTmdbId(person.ids) : null;
    const profilePath = firstImage(person?.images?.headshot);

    // Route identity is the TMDB person id; T7 will resolve items missing it.
    if (!person || id === null || !profilePath) {
      continue;
    }

    members.push({
      id,
      name: person.name ?? '',
      character: member.character ?? member.characters?.[0] ?? '',
      profilePath,
      order: index,
    });
  }

  return members;
}

/** Backdrops below this width look soft in the full-screen 16:9 viewer. */
const MIN_GALLERY_WIDTH = 1280;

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

export function mapTraktReview(dto: TraktCommentDto): MediaReview | null {
  const content = dto.comment ?? '';

  if (dto.spoiler === true || !content.trim()) {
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

function seasonTotals(
  seasons: readonly TraktSeasonDto[] | null | undefined,
  fallbackEpisodes: number | null | undefined,
): { seasons: number | null; episodes: number | null } {
  if (!seasons) {
    return {
      seasons: null,
      episodes:
        typeof fallbackEpisodes === 'number' && Number.isFinite(fallbackEpisodes)
          ? fallbackEpisodes
          : null,
    };
  }

  const episodeCount = seasons.reduce((total, season) => {
    if (season.episodes && season.episodes.length > 0) {
      return total + season.episodes.length;
    }
    return total + numberOr(season.episode_count ?? season.aired_episodes, 0);
  }, 0);

  return {
    seasons: seasons.length,
    episodes:
      episodeCount > 0
        ? episodeCount
        : typeof fallbackEpisodes === 'number' && Number.isFinite(fallbackEpisodes)
          ? fallbackEpisodes
          : null,
  };
}

export function mapTraktMovieDetails(
  dto: TraktMovieDto,
  people?: TraktPeopleDto | null,
  videos?: readonly TraktVideoDto[] | null,
  fallbackId?: number | null,
): MediaDetails | null {
  const summary = mapTraktMovieSummary(dto, fallbackId);

  if (!summary) {
    return null;
  }

  return {
    id: summary.id,
    type: 'movie',
    title: summary.title,
    overview: summary.overview,
    posterPath: summary.posterPath,
    backdropPath: summary.backdropPath,
    images: [],
    cast: mapTraktCast(people?.cast),
    videos: mapTraktVideos(videos),
    voteAverage: summary.voteAverage,
    voteCount: summary.voteCount,
    genres: mapTraktGenres(dto.genres),
    releaseDate: summary.releaseDate,
    endDate: null,
    runtimeMinutes:
      typeof dto.runtime === 'number' && Number.isFinite(dto.runtime) ? dto.runtime : null,
    seasons: null,
    episodes: null,
    status: stringOrNull(dto.status),
    tagline: stringOrNull(dto.tagline),
  };
}

export function mapTraktShowDetails(
  dto: TraktShowDto,
  extras: {
    people?: TraktPeopleDto | null;
    videos?: readonly TraktVideoDto[] | null;
    seasons?: readonly TraktSeasonDto[] | null;
  } = {},
  fallbackId?: number | null,
): MediaDetails | null {
  const summary = mapTraktShowSummary(dto, fallbackId);

  if (!summary) {
    return null;
  }

  const totals = seasonTotals(extras.seasons, dto.aired_episodes);

  return {
    id: summary.id,
    type: 'tv',
    title: summary.title,
    overview: summary.overview,
    posterPath: summary.posterPath,
    backdropPath: summary.backdropPath,
    images: [],
    cast: mapTraktCast(extras.people?.cast),
    videos: mapTraktVideos(extras.videos),
    voteAverage: summary.voteAverage,
    voteCount: summary.voteCount,
    genres: mapTraktGenres(dto.genres),
    releaseDate: summary.releaseDate,
    endDate: stringOrNull(dto.last_aired),
    runtimeMinutes:
      typeof dto.runtime === 'number' && Number.isFinite(dto.runtime) ? dto.runtime : null,
    seasons: totals.seasons,
    episodes: totals.episodes,
    status: stringOrNull(dto.status),
    tagline: stringOrNull(dto.tagline),
  };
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
