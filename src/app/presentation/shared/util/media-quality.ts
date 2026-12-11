import type { MediaSummary } from '../../../domain/models/media.model';
import { hasArtwork } from './has-artwork';

/**
 * A card without a synopsis opens a details page with nothing to read, so it
 * does not earn a slot in the catalog. The overview already arrives with every
 * list response, so this rule costs no extra request.
 */
export function hasSynopsis(media: Pick<MediaSummary, 'overview'>): boolean {
  return Boolean(media.overview?.trim());
}

/** What the browse grids accept: artwork to render and copy to read. */
export function isBrowsable(media: MediaSummary): boolean {
  return hasArtwork(media) && hasSynopsis(media);
}
