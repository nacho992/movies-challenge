/**
 * Framework-agnostic TMDB fallback lookup proxy.
 *
 * Keeps TMDB credentials on the server while allowing only the minimal
 * paths needed to resolve a missing TMDB id from an IMDB id or a title/year
 * search, plus localized movie/TV/person metadata and gallery images.
 */

export interface TmdbLookupProxyResult {
  status: number;
  headers: Record<string, string>;
  body: string;
}

export interface TmdbLookupCredentials {
  bearerToken?: string;
  apiKey?: string;
}

export interface TmdbLookupProxyOptions {
  baseUrl?: string;
  timeoutMs?: number;
}

export type TmdbLookupProxyHandler = (
  pathname: string,
  search?: string,
) => Promise<TmdbLookupProxyResult>;

const ALLOWED_PARAMS = {
  find: ['external_source', 'language'],
  movie: ['query', 'year', 'primary_release_year', 'include_adult', 'language', 'page'],
  tv: ['query', 'year', 'first_air_date_year', 'include_adult', 'language', 'page'],
  images: ['include_image_language', 'language'],
  details: ['language', 'append_to_response', 'include_image_language', 'include_video_language'],
  person: ['language'],
} as const;

const DETAIL_APPEND_FIELDS: readonly string[] = ['credits', 'videos', 'images'];
const DETAIL_LANGUAGE_PATTERN = /^[a-z]{2}(?:-[A-Z]{2})?$/;
const IMAGE_LANGUAGE_PATTERN = /^(?:[a-z]{2}|null)$/;

export function createTmdbLookupProxy(
  getCredentials: () => TmdbLookupCredentials,
  options: TmdbLookupProxyOptions = {},
): TmdbLookupProxyHandler {
  const baseUrl = (options.baseUrl ?? 'https://api.themoviedb.org/3').replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? 10_000;

  return async (pathname, search = '') => {
    const bearerToken = getCredentials().bearerToken?.trim();
    const apiKey = getCredentials().apiKey?.trim();

    if (!bearerToken && !apiKey) {
      return json(500, { error: 'TMDB credentials are not configured on the server' });
    }

    const path = sanitizePath(pathname);

    if (!path) {
      return json(400, { error: 'Invalid TMDB lookup path' });
    }

    const rawQuery = search.startsWith('?') ? search.slice(1) : search;
    const incoming = new URLSearchParams(rawQuery);

    // Never trust client-supplied credentials or arbitrary upstream params.
    incoming.delete('api_key');
    incoming.delete('access_token');

    const isDetailPath = /^(?:movie|tv)\/[1-9]\d*$/.test(path);
    const isPersonPath = /^person\/[1-9]\d*$/.test(path);
    const allowed: readonly string[] = path.startsWith('find/')
      ? ALLOWED_PARAMS.find
      : isDetailPath
        ? ALLOWED_PARAMS.details
        : isPersonPath
          ? ALLOWED_PARAMS.person
          : path.endsWith('/images')
            ? ALLOWED_PARAMS.images
            : path === 'search/movie'
              ? ALLOWED_PARAMS.movie
              : ALLOWED_PARAMS.tv;
    const params = new URLSearchParams();

    for (const [key, value] of incoming) {
      if (!allowed.includes(key)) {
        continue;
      }
      const sanitized = isDetailPath || isPersonPath ? sanitizeDetailParam(key, value) : value;
      if (sanitized !== null) {
        params.append(key, sanitized);
      }
    }

    const headers: Record<string, string> = { Accept: 'application/json' };
    if (bearerToken) {
      headers.Authorization = `Bearer ${bearerToken}`;
    } else if (apiKey) {
      params.set('api_key', apiKey);
    }

    const query = params.toString();
    const target = `${baseUrl}/${path}${query ? `?${query}` : ''}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const upstream = await fetch(target, { headers, signal: controller.signal });

      return {
        status: upstream.status,
        headers: {
          'content-type': upstream.headers.get('content-type') ?? 'application/json; charset=utf-8',
          'cache-control': upstream.ok ? successCacheControl(path) : 'no-store',
        },
        body: await upstream.text(),
      };
    } catch {
      return json(502, { error: 'Failed to reach TMDB' });
    } finally {
      clearTimeout(timer);
    }
  };
}

function successCacheControl(path: string): string {
  return path.startsWith('find/') || path.endsWith('/images')
    ? 'public, max-age=3600, stale-while-revalidate=86400'
    : 'public, max-age=300, stale-while-revalidate=3600';
}

/**
 * Accepts `/api/lookup/find/tt123`, `/lookup/search/movie`, `find/tt123` or
 * `search/tv`. Only the lookup allowlist is exposed; everything else is invalid.
 */
function sanitizePath(pathname: string): string {
  let rest = pathname.trim();

  if (/^\/?api\/lookup(?:\/|$)/.test(rest)) {
    rest = rest.replace(/^\/?api\/lookup/, '');
  } else if (/^\/?lookup(?:\/|$)/.test(rest)) {
    rest = rest.replace(/^\/?lookup/, '');
  }

  if (rest.startsWith('/')) {
    rest = rest.slice(1);
  }

  // Reject protocol-relative URLs and double-slash smuggling.
  if (rest.startsWith('/')) {
    return '';
  }

  rest = rest.replace(/\/+$/, '');

  if (
    !rest ||
    rest.includes('..') ||
    rest.includes('\\') ||
    /[?#]/.test(rest) ||
    /^[a-z][a-z0-9+.-]*:/i.test(rest) ||
    /\s/.test(rest)
  ) {
    return '';
  }

  const findMatch = /^find\/([A-Za-z0-9_-]{1,64})$/.exec(rest);

  if (findMatch) {
    return `find/${findMatch[1]}`;
  }

  if (rest === 'search/movie' || rest === 'search/tv') {
    return rest;
  }

  if (/^(movie|tv)\/[1-9]\d*\/images$/.test(rest)) {
    return rest;
  }

  if (/^(movie|tv)\/[1-9]\d*$/.test(rest)) {
    return rest;
  }

  if (/^person\/[1-9]\d*$/.test(rest)) {
    return rest;
  }

  return '';
}

function sanitizeDetailParam(key: string, value: string): string | null {
  if (key === 'language') {
    const trimmed = value.trim();
    return DETAIL_LANGUAGE_PATTERN.test(trimmed) ? trimmed : null;
  }

  if (key === 'append_to_response') {
    const tokens = value
      .split(',')
      .map((token) => token.trim())
      .filter((token) => DETAIL_APPEND_FIELDS.includes(token));
    return tokens.length > 0 ? [...new Set(tokens)].join(',') : null;
  }

  if (key === 'include_image_language' || key === 'include_video_language') {
    const tokens = value
      .split(',')
      .map((token) => token.trim())
      .filter((token) => IMAGE_LANGUAGE_PATTERN.test(token));
    return tokens.length > 0 ? [...new Set(tokens)].join(',') : null;
  }

  return null;
}

function json(status: number, payload: unknown): TmdbLookupProxyResult {
  return {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
    body: JSON.stringify(payload),
  };
}
