import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTraktProxy } from './trakt-proxy';

function upstream(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8' },
    ...init,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('createTraktProxy', () => {
  it('returns 500 when TRAKT_CLIENT_ID is missing', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const proxy = createTraktProxy(() => ({ clientId: '  ' }));
    const result = await proxy('/api/trakt/movies/popular');

    expect(result.status).toBe(500);
    expect(result.headers['cache-control']).toBe('no-store');
    expect(JSON.parse(result.body)).toEqual({
      error: 'Trakt credentials are not configured on the server',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    '',
    '/api/trakt',
    '/api/trakt/',
    '/trakt',
    '/api/trakt/../movies/popular',
    '/api/trakt/movies/../../secret',
    'https://evil.example/movies/popular',
    '//evil.example/movies/popular',
    '/api/trakt//evil.example/movies/popular',
    '/api/trakt/movies\\popular',
  ])('rejects invalid path %j with 400', async (pathname) => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const proxy = createTraktProxy(() => ({ clientId: 'client-id' }));
    const result = await proxy(pathname);

    expect(result.status).toBe(400);
    expect(JSON.parse(result.body)).toEqual({ error: 'Invalid Trakt path' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['/api/trakt/movies/popular', 'movies/popular'],
    ['/trakt/shows/trending', 'shows/trending'],
    ['/movies/123', 'movies/123'],
    ['shows/456', 'shows/456'],
  ])('sanitizes %j to %j', async (pathname, expectedPath) => {
    const fetchMock = vi.fn().mockResolvedValue(upstream([]));
    vi.stubGlobal('fetch', fetchMock);

    const proxy = createTraktProxy(() => ({ clientId: 'client-id' }));
    await proxy(pathname);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`https://api.trakt.tv/${expectedPath}`);
  });

  it('injects required Trakt headers and strips client-supplied credentials', async () => {
    const fetchMock = vi.fn().mockResolvedValue(upstream({}));
    vi.stubGlobal('fetch', fetchMock);

    const proxy = createTraktProxy(() => ({ clientId: 'server-client-id' }));
    await proxy(
      '/api/trakt/movies/popular',
      '?limit=10&trakt-api-key=evil&client_id=evil&api_key=evil',
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.trakt.tv/movies/popular?limit=10');
    expect(init.headers).toEqual({
      'trakt-api-key': 'server-client-id',
      'trakt-api-version': '2',
      'content-type': 'application/json',
      accept: 'application/json',
      'user-agent': 'movies-challenge/1.0 (portfolio demo)',
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('uses longer cache for details and shorter cache for lists', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() => Promise.resolve(upstream({}))),
    );
    const proxy = createTraktProxy(() => ({ clientId: 'client-id' }));

    const detail = await proxy('/api/trakt/movies/123');
    const list = await proxy('/api/trakt/movies/popular');

    expect(detail.headers['cache-control']).toBe(
      'public, max-age=3600, stale-while-revalidate=86400',
    );
    expect(list.headers['cache-control']).toBe('public, max-age=300, stale-while-revalidate=3600');
  });

  it('forwards Trakt pagination headers when present', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        upstream([], {
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'x-pagination-page': '2',
            'x-pagination-page-count': '5',
            'x-pagination-item-count': '100',
            'x-pagination-limit': '20',
          },
        }),
      ),
    );
    const proxy = createTraktProxy(() => ({ clientId: 'client-id' }));

    const result = await proxy('/api/trakt/search/movie', '?query=dune&page=2');

    expect(result.headers).toMatchObject({
      'x-pagination-page': '2',
      'x-pagination-page-count': '5',
      'x-pagination-item-count': '100',
      'x-pagination-limit': '20',
    });
  });

  it('omits pagination headers the upstream did not send', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(upstream({})));
    const proxy = createTraktProxy(() => ({ clientId: 'client-id' }));

    const result = await proxy('/api/trakt/movies/123');

    expect(result.headers['x-pagination-page']).toBeUndefined();
    expect(result.headers['x-pagination-page-count']).toBeUndefined();
    expect(result.headers['x-pagination-item-count']).toBeUndefined();
    expect(result.headers['x-pagination-limit']).toBeUndefined();
  });

  it('does not cache non-2xx upstream responses and preserves status/body', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(upstream({ error: 'not found' }, { status: 404 })),
    );
    const proxy = createTraktProxy(() => ({ clientId: 'client-id' }));

    const result = await proxy('/api/trakt/movies/999');

    expect(result.status).toBe(404);
    expect(result.headers['cache-control']).toBe('no-store');
    expect(JSON.parse(result.body)).toEqual({ error: 'not found' });
  });

  it('returns 502 when the upstream fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    const proxy = createTraktProxy(() => ({ clientId: 'client-id' }));

    const result = await proxy('/api/trakt/movies/popular');

    expect(result.status).toBe(502);
    expect(JSON.parse(result.body)).toEqual({ error: 'Failed to reach Trakt' });
  });

  it('aborts and returns 502 when the upstream times out', async () => {
    const fetchMock = vi.fn((_url: string, init: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    const proxy = createTraktProxy(() => ({ clientId: 'client-id' }), { timeoutMs: 5 });

    const result = await proxy('/api/trakt/movies/popular');

    expect(result.status).toBe(502);
    expect(JSON.parse(result.body)).toEqual({ error: 'Failed to reach Trakt' });
  });
});
