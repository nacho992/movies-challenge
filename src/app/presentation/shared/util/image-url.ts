const IMAGE_BASE = 'https://image.tmdb.org/t/p';
const FALLBACK_POSTER = 'assets/img-notFound.jpg';

export type ImageSize = 'w185' | 'w300' | 'w500' | 'w780' | 'w1280';

export function imageUrl(path: string | null | undefined, size: ImageSize = 'w500'): string {
  return path ? `${IMAGE_BASE}/${size}${path}` : FALLBACK_POSTER;
}

export function backdropImageUrl(path: string | null | undefined): string {
  return path ? `${IMAGE_BASE}/w1280${path}` : '';
}
