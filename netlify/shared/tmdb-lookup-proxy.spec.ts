import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTmdbLookupProxy } from './tmdb-lookup-proxy';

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

describe('createTmdbLookupProxy', () => {
  it('returns 500 when TMDB credentials are missing', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const proxy = createTmdbLookupProxy(() => ({ apiKey: '  ', bearerToken: '' }));
    const result = await proxy('/api/lookup/find/tt1160419');

    expect(result.status).toBe(500);
    expect(result.headers['cache-control']).toBe('no-store');
    expect(JSON.parse(result.body)).toEqual({
      error: 'TMDB credentials are not configured on the server',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    '',
    '/api/lookup',
    '/api/lookup/',
    '/api/lookup/find',
    '/api/lookup/find/',
    '/api/lookup/find/../movie',
    '/api/lookup/find/tt1160419/extra',
    '/api/lookup/search',
    '/api/lookup/search/movie/extra',
    '/api/lookup/search/person',
    '/api/lookup/search/multi',
    '/api/lookup/movie/438631/extra',
    '/api/lookup/movie/438631/images/extra',
    '/api/lookup/movie/0',
    '/api/lookup/movie/0/images',
    '/api/lookup/tv/abc',
    '/api/lookup/person/1/images',
    '/api/lookup/configuration',
    'https://evil.example/find/tt1160419',
    '//evil.example/find/tt1160419',
    '/api/lookup/find/tt1160419\\evil',
    '/api/lookup/find/tt%2F1160419',
    '/api/lookup/search/movie?query=evil',
  ])('rejects invalid path %j with 400', async (pathname) => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const proxy = createTmdbLookupProxy(() => ({ apiKey: 'server-api-key' }));
    const result = await proxy(pathname);

    expect(result.status).toBe(400);
    expect(result.headers['cache-control']).toBe('no-store');
    expect(JSON.parse(result.body)).toEqual({ error: 'Invalid TMDB lookup path' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['/api/lookup/find/tt1160419', 'find/tt1160419'],
    ['/lookup/find/tt1160419', 'find/tt1160419'],
    ['find/tt1160419', 'find/tt1160419'],
    ['/api/lookup/search/movie', 'search/movie'],
    ['/lookup/search/tv', 'search/tv'],
    ['search/tv', 'search/tv'],
    ['/api/lookup/movie/438631/images', 'movie/438631/images'],
    ['tv/84773/images', 'tv/84773/images'],
    ['/api/lookup/movie/438631', 'movie/438631'],
    ['/api/lookup/tv/84773', 'tv/84773'],
    ['/api/lookup/person/287', 'person/287'],
    ['person/287', 'person/287'],
  ])('sanitizes allowed path %j to %j', async (pathname, expectedPath) => {
    const fetchMock = vi.fn().mockResolvedValue(upstream({}));
    vi.stubGlobal('fetch', fetchMock);

    const proxy = createTmdbLookupProxy(() => ({ apiKey: 'server-api-key' }));
    await proxy(pathname);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `https://api.themoviedb.org/3/${expectedPath}?api_key=server-api-key`,
    );
  });

  it('prefers a Bearer token and strips client-supplied credentials and unknown params', async () => {
    const fetchMock = vi.fn().mockResolvedValue(upstream({}));
    vi.stubGlobal('fetch', fetchMock);

    const proxy = createTmdbLookupProxy(() => ({
      apiKey: 'server-api-key',
      bearerToken: 'server-bearer',
    }));
    await proxy(
      '/api/lookup/find/tt1160419',
      '?external_source=imdb_id&api_key=evil&access_token=evil&language=en-US&redirect=evil',
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://api.themoviedb.org/3/find/tt1160419?external_source=imdb_id&language=en-US',
    );
    expect(init.headers).toEqual({
      Accept: 'application/json',
      Authorization: 'Bearer server-bearer',
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('injects the v3 api key and keeps only allowed search params', async () => {
    const fetchMock = vi.fn().mockResolvedValue(upstream({}));
    vi.stubGlobal('fetch', fetchMock);

    const proxy = createTmdbLookupProxy(() => ({ apiKey: 'server-api-key' }));
    await proxy(
      '/api/lookup/search/movie',
      '?query=Dune&year=2021&include_adult=false&language=en-US&api_key=evil&append_to_response=credits',
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://api.themoviedb.org/3/search/movie?query=Dune&year=2021&include_adult=false&language=en-US&api_key=server-api-key',
    );
    expect(init.headers).toEqual({ Accept: 'application/json' });
  });

  it('keeps only the details allowlist and sanitizes its values', async () => {
    const fetchMock = vi.fn().mockResolvedValue(upstream({}));
    vi.stubGlobal('fetch', fetchMock);

    const proxy = createTmdbLookupProxy(() => ({ apiKey: 'server-api-key' }));
    await proxy(
      '/api/lookup/movie/438631',
      '?language=es-MX&append_to_response=credits,videos,images,account_states' +
        '&include_image_language=es,en,null&include_video_language=es,en,null' +
        '&api_key=evil&redirect=evil',
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsed = new URL(url);
    expect(`${parsed.origin}${parsed.pathname}`).toBe('https://api.themoviedb.org/3/movie/438631');
    expect(parsed.searchParams.get('language')).toBe('es-MX');
    expect(parsed.searchParams.get('append_to_response')).toBe('credits,videos,images');
    expect(parsed.searchParams.get('include_image_language')).toBe('es,en,null');
    expect(parsed.searchParams.get('include_video_language')).toBe('es,en,null');
    expect(parsed.searchParams.get('api_key')).toBe('server-api-key');
    expect(parsed.searchParams.has('redirect')).toBe(false);
  });

  it('allows only the language param for person lookups', async () => {
    const fetchMock = vi.fn().mockResolvedValue(upstream({}));
    vi.stubGlobal('fetch', fetchMock);

    const proxy = createTmdbLookupProxy(() => ({ apiKey: 'server-api-key' }));
    await proxy(
      '/api/lookup/person/287',
      '?language=es-MX&append_to_response=credits&api_key=evil&redirect=evil',
    );

    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsed = new URL(url);
    expect(`${parsed.origin}${parsed.pathname}`).toBe('https://api.themoviedb.org/3/person/287');
    expect(parsed.searchParams.get('language')).toBe('es-MX');
    expect(parsed.searchParams.has('append_to_response')).toBe(false);
    expect(parsed.searchParams.has('redirect')).toBe(false);
    expect(parsed.searchParams.get('api_key')).toBe('server-api-key');
  });

  it('drops invalid detail parameter values', async () => {
    const fetchMock = vi.fn().mockResolvedValue(upstream({}));
    vi.stubGlobal('fetch', fetchMock);

    const proxy = createTmdbLookupProxy(() => ({ apiKey: 'server-api-key' }));
    await proxy(
      '/api/lookup/tv/1396',
      '?language=../../evil&append_to_response=account_states&include_image_language=es,invalid',
    );

    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsed = new URL(url);
    expect(parsed.searchParams.has('language')).toBe(false);
    expect(parsed.searchParams.has('append_to_response')).toBe(false);
    expect(parsed.searchParams.get('include_image_language')).toBe('es');
  });

  it('uses longer cache for find lookups and shorter cache for searches', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() => Promise.resolve(upstream({}))),
    );
    const proxy = createTmdbLookupProxy(() => ({ apiKey: 'server-api-key' }));

    const find = await proxy('/api/lookup/find/tt1160419');
    const images = await proxy(
      '/api/lookup/movie/438631/images',
      '?include_image_language=es,en,null',
    );
    const search = await proxy('/api/lookup/search/movie', '?query=dune');

    expect(find.headers['cache-control']).toBe(
      'public, max-age=3600, stale-while-revalidate=86400',
    );
    expect(images.headers['cache-control']).toBe(
      'public, max-age=3600, stale-while-revalidate=86400',
    );
    expect(search.headers['cache-control']).toBe(
      'public, max-age=300, stale-while-revalidate=3600',
    );
  });

  it('does not cache non-2xx upstream responses and preserves status/body', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(upstream({ status_message: 'not found' }, { status: 404 })),
    );
    const proxy = createTmdbLookupProxy(() => ({ apiKey: 'server-api-key' }));

    const result = await proxy('/api/lookup/find/tt999999999');

    expect(result.status).toBe(404);
    expect(result.headers['cache-control']).toBe('no-store');
    expect(JSON.parse(result.body)).toEqual({ status_message: 'not found' });
  });

  it('returns 502 when the upstream fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    const proxy = createTmdbLookupProxy(() => ({ apiKey: 'server-api-key' }));

    const result = await proxy('/api/lookup/search/tv', '?query=severance');

    expect(result.status).toBe(502);
    expect(JSON.parse(result.body)).toEqual({ error: 'Failed to reach TMDB' });
  });

  it('aborts and returns 502 when the upstream times out', async () => {
    const fetchMock = vi.fn((_url: string, init: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    const proxy = createTmdbLookupProxy(() => ({ apiKey: 'server-api-key' }), { timeoutMs: 5 });

    const result = await proxy('/api/lookup/find/tt1160419');

    expect(result.status).toBe(502);
    expect(JSON.parse(result.body)).toEqual({ error: 'Failed to reach TMDB' });
  });
});
