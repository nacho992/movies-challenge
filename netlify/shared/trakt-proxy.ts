/**
 * Framework-agnostic Trakt proxy.
 *
 * Keeps the Trakt client id on the server. The Netlify Function adapter
 * (`netlify/functions/trakt.ts`) calls into this handler.
 *
 * The browser never supplies credentials: the proxy injects
 * `trakt-api-key` and `trakt-api-version: 2` on every upstream request.
 */

export interface TraktProxyResult {
  status: number;
  headers: Record<string, string>;
  body: string;
}

export interface TraktCredentials {
  clientId?: string;
}

export interface TraktProxyOptions {
  baseUrl?: string;
  timeoutMs?: number;
}

export type TraktProxyHandler = (pathname: string, search?: string) => Promise<TraktProxyResult>;

const USER_AGENT = 'movies-challenge/1.0 (portfolio demo)';

/** Trakt pagination headers forwarded so the browser can build Paged metadata. */
const PAGINATION_HEADERS = [
  'x-pagination-page',
  'x-pagination-page-count',
  'x-pagination-item-count',
  'x-pagination-limit',
] as const;

export function createTraktProxy(
  getCredentials: () => TraktCredentials,
  options: TraktProxyOptions = {},
): TraktProxyHandler {
  const baseUrl = (options.baseUrl ?? 'https://api.trakt.tv').replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? 10_000;

  return async (pathname, search = '') => {
    const clientId = getCredentials().clientId?.trim();

    if (!clientId) {
      return json(500, { error: 'Trakt credentials are not configured on the server' });
    }

    const path = sanitizePath(pathname);

    if (!path) {
      return json(400, { error: 'Invalid Trakt path' });
    }

    const rawQuery = search.startsWith('?') ? search.slice(1) : search;
    const params = new URLSearchParams(rawQuery);

    // Never trust a client-supplied credential.
    params.delete('trakt-api-key');
    params.delete('client_id');
    params.delete('api_key');

    const query = params.toString();
    const target = `${baseUrl}/${path}${query ? `?${query}` : ''}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const upstream = await fetch(target, {
        headers: {
          'trakt-api-key': clientId,
          'trakt-api-version': '2',
          'content-type': 'application/json',
          accept: 'application/json',
          'user-agent': USER_AGENT,
        },
        signal: controller.signal,
      });

      const headers: Record<string, string> = {
        'content-type': upstream.headers.get('content-type') ?? 'application/json; charset=utf-8',
        'cache-control': upstream.ok ? successCacheControl(path) : 'no-store',
      };

      for (const name of PAGINATION_HEADERS) {
        const value = upstream.headers.get(name);
        if (value !== null) {
          headers[name] = value;
        }
      }

      return {
        status: upstream.status,
        headers,
        body: await upstream.text(),
      };
    } catch {
      return json(502, { error: 'Failed to reach Trakt' });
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
  return /^(movies|shows)\/\d+(?:\/|$)/.test(path)
    ? 'public, max-age=3600, stale-while-revalidate=86400'
    : 'public, max-age=300, stale-while-revalidate=3600';
}

/** Accepts `/api/trakt/movies/popular`, `/trakt/movies/popular` or `movies/popular`. */
function sanitizePath(pathname: string): string {
  let rest = pathname.trim();

  if (/^\/?api\/trakt(?:\/|$)/.test(rest)) {
    rest = rest.replace(/^\/?api\/trakt/, '');
  } else if (/^\/?trakt(?:\/|$)/.test(rest)) {
    rest = rest.replace(/^\/?trakt/, '');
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

  return rest;
}

function json(status: number, payload: unknown): TraktProxyResult {
  return {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
    body: JSON.stringify(payload),
  };
}
