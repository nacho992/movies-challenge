/**
 * Framework-agnostic passthrough proxy for the moviereviews backend.
 *
 * The browser only ever talks to `/api/ai/*` on its own origin: this
 * handler forwards the call to the deployed backend and propagates the
 * REAL client IP, which the backend's rate limiter keys on. No
 * credentials live here — the backend holds them all.
 */

export interface AiProxyResult {
  status: number;
  headers: Record<string, string>;
  body: string;
}

export interface AiProxyOptions {
  baseUrl?: string;
  timeoutMs?: number;
}

export type AiProxyHandler = (
  pathname: string,
  clientIp: string,
  search?: string,
) => Promise<AiProxyResult>;

export function createAiProxy(options: AiProxyOptions = {}): AiProxyHandler {
  const baseUrl = (options.baseUrl ?? '').replace(/\/+$/, '');
  // Netlify kills synchronous functions at 60s; fail cleanly before that.
  const timeoutMs = options.timeoutMs ?? 55_000;

  return async (pathname, clientIp, search = '') => {
    if (!baseUrl) {
      return json(500, { detail: 'MOVIEREVIEWS_API_URL is not configured' });
    }

    const path = sanitizePath(pathname);
    if (!path) {
      return json(400, { detail: 'Invalid API path' });
    }

    const rawQuery = search.startsWith('?') ? search.slice(1) : search;
    const query = new URLSearchParams(rawQuery).toString();
    // Unlike the Trakt and lookup proxies, the backend KEEPS the /api/ai prefix in its
    // routes: sanitizePath only guards the input — re-add the prefix the
    // router actually answers on.
    const target = `${baseUrl}/api/ai/${path}${query ? `?${query}` : ''}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const upstream = await fetch(target, {
        headers: {
          Accept: 'application/json',
          // The backend rate-limits per real client IP — without this
          // every visitor would share the proxy's single bucket.
          'x-forwarded-for': clientIp,
        },
        signal: controller.signal,
      });

      const retryAfter = upstream.headers.get('retry-after');

      return {
        status: upstream.status,
        headers: {
          'content-type': upstream.headers.get('content-type') ?? 'application/json; charset=utf-8',
          // Summaries mutate (regenerations); never cache them at the edge.
          'cache-control': 'no-store',
          // Async generation: the 202 cadence is the backend's decision —
          // dropping this header would silently pin every client to its
          // local default.
          ...(retryAfter ? { 'retry-after': retryAfter } : {}),
        },
        body: await upstream.text(),
      };
    } catch {
      return json(504, { detail: 'summary_backend_unreachable' });
    } finally {
      clearTimeout(timer);
    }
  };
}

/** Accepts `/api/ai/movies/1/summary`, `/movies/1/summary` or `movies/1/summary`. */
function sanitizePath(pathname: string): string {
  const withoutPrefix = pathname
    .replace(/^\/?api\/ai\/?/, '')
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

function json(status: number, payload: unknown): AiProxyResult {
  return {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
    body: JSON.stringify(payload),
  };
}
