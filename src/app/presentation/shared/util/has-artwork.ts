import type { MediaSummary } from '../../../domain/models/media.model';

/** TMDB returns entries without artwork; they render as broken cards, so drop them. */
export function hasArtwork(media: MediaSummary): boolean {
  return Boolean(media.posterPath || media.backdropPath);
}
