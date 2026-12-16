import type { MediaSummary } from '../../../domain/models/media.model';
import { hasArtwork } from './has-artwork';

/** Legacy numeric TV genre ids banned from the catalog. */
const EXCLUDED_TV_GENRE_IDS: ReadonlySet<number> = new Set([10763, 10764, 10766, 10767]);

/** Trakt TV genre slugs banned from the catalog (news, reality, talk, soap). */
const EXCLUDED_TV_GENRE_SLUGS: ReadonlySet<string> = new Set([
  'news',
  'reality',
  'talk-show',
  'soap',
]);

/** Production country codes banned from the catalog (India). */
const EXCLUDED_ORIGIN_COUNTRIES: ReadonlySet<string> = new Set(['IN']);

/**
 * Country is the primary India signal; original language stays as a defensive
 * fallback. Languages of India (ISO 639-1); English is excluded on purpose
 * because it is used worldwide.
 */
const EXCLUDED_LANGUAGES: ReadonlySet<string> = new Set([
  'hi',
  'bn',
  'ta',
  'te',
  'mr',
  'gu',
  'kn',
  'ml',
  'pa',
  'ur',
  'or',
  'as',
  'ks',
  'sd',
  'sa',
  'bh',
]);

/**
 * A card without a synopsis opens a details page with nothing to read, so it
 * does not earn a slot in the catalog. The overview already arrives with every
 * list response, so this rule costs no extra request.
 */
export function hasSynopsis(media: Pick<MediaSummary, 'overview'>): boolean {
  return Boolean(media.overview?.trim());
}

/**
 * Content the catalog refuses to list: Indian productions (movies and series)
 * and series in the news, reality, talk or soap genres.
 */
export function isExcludedContent(
  media: Pick<
    MediaSummary,
    'type' | 'genreIds' | 'originCountry' | 'originalLanguage' | 'genreSlugs'
  >,
): boolean {
  if (
    media.originCountry.some((country) => EXCLUDED_ORIGIN_COUNTRIES.has(country.toUpperCase())) ||
    EXCLUDED_LANGUAGES.has(media.originalLanguage.toLowerCase())
  ) {
    return true;
  }

  if (media.type !== 'tv') {
    return false;
  }

  return (
    media.genreIds.some((id) => EXCLUDED_TV_GENRE_IDS.has(id)) ||
    (media.genreSlugs ?? []).some((slug) => EXCLUDED_TV_GENRE_SLUGS.has(slug.toLowerCase()))
  );
}

/** Readable and allowed: the rule shared by home rows and browse grids. */
export function isCatalogAllowed(
  media: Pick<
    MediaSummary,
    'type' | 'overview' | 'genreIds' | 'originCountry' | 'originalLanguage' | 'genreSlugs'
  >,
): boolean {
  return hasSynopsis(media) && !isExcludedContent(media);
}

/** What the browse grids accept: artwork to render, copy to read and allowed content. */
export function isBrowsable(media: MediaSummary): boolean {
  return hasArtwork(media) && isCatalogAllowed(media);
}
