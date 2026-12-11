/**
 * Framework-agnostic TMDB proxy.
 *
 * Keeps TMDB credentials on the server. The Netlify Function adapter
 * (`netlify/functions/tmdb.ts`) calls into this handler.
 *
 * Credentials can be either a v4 read access token (Bearer) or a v3 API key
 * sent as the `api_key` query parameter.
 */

export interface TmdbProxyResult {
  status: number;
  headers: Record<string, string>;
  body: string;
}

export interface TmdbCredentials {
  bearerToken?: string;
  apiKey?: string;
}

export interface TmdbProxyOptions {
  baseUrl?: string;
  timeoutMs?: number;
}

export type TmdbProxyHandler = (pathname: string, search?: string) => Promise<TmdbProxyResult>;

export function createTmdbProxy(
  getCredentials: () => TmdbCredentials,
  options: TmdbProxyOptions = {},
): TmdbProxyHandler {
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
      return json(400, { error: 'Invalid TMDB path' });
    }

    const rawQuery = search.startsWith('?') ? search.slice(1) : search;
    const params = new URLSearchParams(rawQuery);

    // Never trust a client-supplied credential.
    params.delete('api_key');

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

/**
 * Details are heavy and stable; lists move faster. Both windows are short
 * enough that the catalog still feels current.
 */
function successCacheControl(path: string): string {
  return /^(movie|tv)\/\d+$/.test(path)
    ? 'public, max-age=3600, stale-while-revalidate=86400'
    : 'public, max-age=300, stale-while-revalidate=3600';
}

/** Accepts `/api/tmdb/movie/1`, `/movie/1` or `movie/1`. Rejects anything exotic. */
function sanitizePath(pathname: string): string {
  const withoutPrefix = pathname
    .replace(/^\/?api\/tmdb\/?/, '')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '');

  if (
    !withoutPrefix ||
    withoutPrefix.includes('..') ||
    /^[a-z][a-z0-9+.-]*:\/\//i.test(withoutPrefix)
  ) {
    return '';
  }

  return withoutPrefix;
}

function json(status: number, payload: unknown): TmdbProxyResult {
  return {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
    body: JSON.stringify(payload),
  };
}
