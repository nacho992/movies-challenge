import type { MediaImage } from '../../../../domain/models/media.model';

/**
 * Shared by the poster deck and the viewer so GSAP Flip can morph the poster
 * card into the full-size still.
 */
export const IMAGE_FLIP_ID = 'media-details-poster';

export interface ImageViewerData {
  images: readonly MediaImage[];
  title: string;
  index: number;
  /** Poster element the viewer should fly back to when closing. */
  origin: HTMLElement | null;
  /** State captured by `Flip.getState` before the dialog opens; null under reduced motion. */
  state: Flip.FlipState | null;
}
