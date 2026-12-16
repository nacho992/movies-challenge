import { createTmdbLookupProxy } from '../shared/tmdb-lookup-proxy';

const proxy = createTmdbLookupProxy(() => ({
  apiKey: process.env.TMDB_API_KEY,
  bearerToken: process.env.TMDB_TOKEN,
}));

export default async function handler(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const result = await proxy(url.pathname, url.searchParams.toString());

  return new Response(result.body, {
    status: result.status,
    headers: result.headers,
  });
}

export const config = {
  path: '/api/lookup/*',
};
