const IMAGE_BASE = 'https://image.tmdb.org/t/p';
const FALLBACK_POSTER = 'assets/img-notFound.jpg';

export type ImageSize = 'w185' | 'w300' | 'w500' | 'w780' | 'w1280';

export function imageUrl(path: string | null | undefined, size: ImageSize = 'w500'): string {
  return path ? `${IMAGE_BASE}/${size}${path}` : FALLBACK_POSTER;
}

export function backdropImageUrl(path: string | null | undefined): string {
  return path ? `${IMAGE_BASE}/w1280${path}` : '';
}

/** Full-resolution backdrop; only worth it on wide or high-density screens. */
export function originalImageUrl(path: string): string {
  return `${IMAGE_BASE}/original${path}`;
}

/** Responsive candidates for gallery stills; `sizes` decides which one wins. */
export function imageSrcSet(path: string): string {
  return `${IMAGE_BASE}/w300${path} 300w, ${IMAGE_BASE}/w780${path} 780w, ${IMAGE_BASE}/w1280${path} 1280w`;
}
