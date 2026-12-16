import type { MediaSummary } from '../../../domain/models/media.model';

/** Provider entries without artwork render as broken cards, so drop them. */
export function hasArtwork(media: MediaSummary): boolean {
  return Boolean(media.posterPath || media.backdropPath);
}
