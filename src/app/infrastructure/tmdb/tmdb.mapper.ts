import type {
  CastMember,
  Genre,
  MediaDetails,
  MediaImage,
  MediaSummary,
  Paged,
  Video,
} from '../../domain/models/media.model';
import type { PersonCredit, PersonDetails } from '../../domain/models/person.model';
import type { MediaReview } from '../../domain/models/review.model';
import type {
  TmdbCastDto,
  TmdbCombinedCreditDto,
  TmdbCreditsDto,
  TmdbGenreDto,
  TmdbImageSetDto,
  TmdbMixedDto,
  TmdbMovieDetailsDto,
  TmdbMovieDto,
  TmdbPagedResponse,
  TmdbPersonDetailsDto,
  TmdbReviewDto,
  TmdbTvDetailsDto,
  TmdbTvDto,
  TmdbVideoDto,
  TmdbVideosDto,
} from './tmdb.dto';

function stringOrNull(value: string | null | undefined): string | null {
  return value === undefined || value === null || value === '' ? null : value;
}

function numberOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function mapGenres(genres: readonly TmdbGenreDto[] | undefined): readonly Genre[] {
  return (genres ?? []).map((genre) => ({ id: genre.id, name: genre.name }));
}

/** Keeps the deck light and the payload predictable. */
const MAX_IMAGES = 12;

/**
 * Stills for the poster deck: the hero backdrop leads so opening the deck
 * continues the page image, then the best-rated backdrops follow.
 */
export function mapImages(
  primaryPath: string | null,
  images: TmdbImageSetDto | undefined,
): readonly MediaImage[] {
  const seen = new Set<string>();
  const stills: MediaImage[] = [];

  for (const dto of images?.backdrops ?? []) {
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

  stills.sort((a, b) => b.voteAverage - a.voteAverage);

  const ordered = primaryPath
    ? [
        stills.find((image) => image.path === primaryPath) ?? {
          path: primaryPath,
          width: 0,
          height: 0,
          language: null,
          voteAverage: 0,
        },
        ...stills.filter((image) => image.path !== primaryPath),
      ]
    : stills;

  return ordered.slice(0, MAX_IMAGES);
}

export function mapMovie(dto: TmdbMovieDto): MediaSummary {
  return {
    id: dto.id,
    type: 'movie',
    title: dto.title,
    originalTitle: dto.original_title,
    overview: dto.overview,
    posterPath: stringOrNull(dto.poster_path),
    backdropPath: stringOrNull(dto.backdrop_path),
    releaseDate: stringOrNull(dto.release_date),
    voteAverage: numberOr(dto.vote_average, 0),
    voteCount: numberOr(dto.vote_count, 0),
    popularity: numberOr(dto.popularity, 0),
    genreIds: dto.genre_ids ?? [],
    adult: dto.adult ?? false,
  };
}

export function mapTv(dto: TmdbTvDto): MediaSummary {
  return {
    id: dto.id,
    type: 'tv',
    title: dto.name,
    originalTitle: dto.original_name,
    overview: dto.overview,
    posterPath: stringOrNull(dto.poster_path),
    backdropPath: stringOrNull(dto.backdrop_path),
    releaseDate: stringOrNull(dto.first_air_date),
    voteAverage: numberOr(dto.vote_average, 0),
    voteCount: numberOr(dto.vote_count, 0),
    popularity: numberOr(dto.popularity, 0),
    genreIds: dto.genre_ids ?? [],
    adult: false,
  };
}

export function mapMixed(dto: TmdbMixedDto): MediaSummary {
  const type = dto.media_type === 'tv' ? 'tv' : 'movie';
  const title = dto.title ?? dto.name ?? dto.original_title ?? dto.original_name ?? '';

  return {
    id: dto.id,
    type,
    title,
    originalTitle: dto.original_title ?? dto.original_name ?? title,
    overview: dto.overview ?? '',
    posterPath: stringOrNull(dto.poster_path),
    backdropPath: stringOrNull(dto.backdrop_path),
    releaseDate: stringOrNull(dto.release_date ?? dto.first_air_date),
    voteAverage: numberOr(dto.vote_average, 0),
    voteCount: numberOr(dto.vote_count, 0),
    popularity: numberOr(dto.popularity, 0),
    genreIds: dto.genre_ids ?? [],
    adult: dto.adult ?? false,
  };
}

export function mapPaged<TDto, TModel>(
  response: TmdbPagedResponse<TDto>,
  mapper: (dto: TDto) => TModel,
): Paged<TModel> {
  return {
    page: numberOr(response.page, 1),
    totalPages: numberOr(response.total_pages, 0),
    totalResults: numberOr(response.total_results, 0),
    items: (response.results ?? []).map(mapper),
  };
}

/**
 * Details append `credits`, so the Elenco tab no longer needs its own call.
 * Members without a portrait are dropped: the tab renders profile photos.
 */
export function mapCredits(credits: TmdbCreditsDto | undefined): readonly CastMember[] {
  return (credits?.cast ?? []).filter((member) => member.profile_path).map(mapCast);
}

/** Spanish trailers win; English and silent clips are the fallback. */
export function mapVideos(videos: TmdbVideosDto | undefined): readonly Video[] {
  const all = (videos?.results ?? []).map(mapVideo);
  const spanish = all.filter((video) => video.language === 'es');
  return spanish.length > 0 ? spanish : all;
}

export function mapMovieDetails(dto: TmdbMovieDetailsDto): MediaDetails {
  return {
    id: dto.id,
    type: 'movie',
    title: dto.title,
    overview: dto.overview,
    posterPath: stringOrNull(dto.poster_path),
    backdropPath: stringOrNull(dto.backdrop_path),
    images: mapImages(stringOrNull(dto.backdrop_path), dto.images),
    cast: mapCredits(dto.credits),
    videos: mapVideos(dto.videos),
    voteAverage: numberOr(dto.vote_average, 0),
    voteCount: numberOr(dto.vote_count, 0),
    genres: mapGenres(dto.genres),
    releaseDate: stringOrNull(dto.release_date),
    endDate: null,
    runtimeMinutes: dto.runtime ?? null,
    seasons: null,
    episodes: null,
    status: stringOrNull(dto.status),
    tagline: stringOrNull(dto.tagline),
  };
}

export function mapTvDetails(dto: TmdbTvDetailsDto): MediaDetails {
  return {
    id: dto.id,
    type: 'tv',
    title: dto.name,
    overview: dto.overview,
    posterPath: stringOrNull(dto.poster_path),
    backdropPath: stringOrNull(dto.backdrop_path),
    images: mapImages(stringOrNull(dto.backdrop_path), dto.images),
    cast: mapCredits(dto.credits),
    videos: mapVideos(dto.videos),
    voteAverage: numberOr(dto.vote_average, 0),
    voteCount: numberOr(dto.vote_count, 0),
    genres: mapGenres(dto.genres),
    releaseDate: stringOrNull(dto.first_air_date),
    endDate: stringOrNull(dto.last_air_date),
    runtimeMinutes: null,
    seasons: dto.number_of_seasons ?? null,
    episodes: dto.number_of_episodes ?? null,
    status: stringOrNull(dto.status),
    tagline: stringOrNull(dto.tagline),
  };
}

export function mapCast(dto: TmdbCastDto): CastMember {
  return {
    id: dto.id,
    name: dto.name,
    character: dto.character,
    profilePath: stringOrNull(dto.profile_path),
    order: numberOr(dto.order, 0),
  };
}

export function mapVideo(dto: TmdbVideoDto): Video {
  return {
    id: dto.id,
    key: dto.key,
    name: dto.name,
    site: dto.site,
    type: dto.type,
    official: dto.official ?? false,
    language: dto.iso_639_1,
  };
}

export function mapReview(dto: TmdbReviewDto): MediaReview {
  return {
    id: dto.id ?? '',
    author: dto.author ?? '',
    content: dto.content ?? '',
    createdAt: stringOrNull(dto.created_at ?? null),
    rating: typeof dto.author_details?.rating === 'number' ? dto.author_details.rating : null,
    avatarPath: stringOrNull(dto.author_details?.avatar_path),
  };
}

export function mapPersonDetails(dto: TmdbPersonDetailsDto): PersonDetails {
  return {
    id: dto.id,
    name: dto.name,
    biography: dto.biography ?? '',
    profilePath: stringOrNull(dto.profile_path),
    birthday: stringOrNull(dto.birthday),
    deathday: stringOrNull(dto.deathday),
    placeOfBirth: stringOrNull(dto.place_of_birth),
    knownForDepartment: stringOrNull(dto.known_for_department),
  };
}

export function mapPersonCredit(dto: TmdbCombinedCreditDto): PersonCredit {
  return {
    media: mapMixed(dto),
    character: stringOrNull(dto.character),
  };
}

export function dedupePersonCredits(credits: readonly PersonCredit[]): readonly PersonCredit[] {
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
