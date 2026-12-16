const IMAGE_BASE = 'https://image.tmdb.org/t/p';
const FALLBACK_POSTER = 'assets/img-notFound.jpg';

export type ImageSize = 'w185' | 'w300' | 'w500' | 'w780' | 'w1280';

/** Trakt already returns absolute image URLs; TMDB returns relative path tokens. */
function isAbsoluteUrl(path: string): boolean {
  return /^https?:\/\//i.test(path);
}

export function imageUrl(path: string | null | undefined, size: ImageSize = 'w500'): string {
  if (!path) {
    return FALLBACK_POSTER;
  }
  return isAbsoluteUrl(path) ? path : `${IMAGE_BASE}/${size}${path}`;
}

export function backdropImageUrl(path: string | null | undefined): string {
  if (!path) {
    return '';
  }
  if (isAbsoluteUrl(path)) {
    return traktImageVariant(path, 'full') ?? path;
  }
  return `${IMAGE_BASE}/w1280${path}`;
}

/** Full-resolution backdrop; only worth it on wide or high-density screens. */
export function originalImageUrl(path: string): string {
  if (!isAbsoluteUrl(path)) {
    return `${IMAGE_BASE}/original${path}`;
  }
  return traktImageVariant(path, 'full') ?? path;
}

/** Responsive candidates for gallery stills; `sizes` decides which one wins. */
export function imageSrcSet(path: string): string {
  if (isAbsoluteUrl(path)) {
    return traktBackdropSrcSet(path) ?? path;
  }
  return `${IMAGE_BASE}/w300${path} 300w, ${IMAGE_BASE}/w780${path} 780w, ${IMAGE_BASE}/w1280${path} 1280w`;
}

/**
 * High-resolution responsive candidates for the full-screen still viewer.
 * TMDB has no `w1920` bucket: the next step above `w1280` is `original`, whose
 * real width comes from the DTO so the browser only picks it when it pays off.
 */
export function galleryImageSrcSet(path: string, width?: number | null): string {
  if (!path) {
    return '';
  }
  if (isAbsoluteUrl(path)) {
    return path;
  }
  const candidates = [`${IMAGE_BASE}/w780${path} 780w`, `${IMAGE_BASE}/w1280${path} 1280w`];
  if (typeof width === 'number' && Number.isFinite(width) && width > 1280) {
    candidates.push(`${IMAGE_BASE}/original${path} ${Math.round(width)}w`);
  }
  return candidates.join(', ');
}

/**
 * Trakt serves backdrops as `/medium/` (1280x720) or `/full/` (1920x1080).
 * Lists return the medium variant; desktop hero and detail backgrounds need
 * the full one. Absolute URLs without a Trakt variant stay untouched.
 */
function traktImageVariant(path: string, variant: 'medium' | 'full'): string | null {
  if (!/^https?:\/\/media\.trakt\.tv\//i.test(path)) {
    return null;
  }
  if (!/\/(medium|full)\//i.test(path)) {
    return null;
  }
  return path.replace(/\/(medium|full)\//i, `/${variant}/`);
}

function traktBackdropSrcSet(path: string): string | null {
  const medium = traktImageVariant(path, 'medium');
  const full = traktImageVariant(path, 'full');
  if (!medium || !full) {
    return null;
  }
  return `${medium} 1280w, ${full} 1920w`;
}
