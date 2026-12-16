import { createTraktProxy } from '../shared/trakt-proxy';

const proxy = createTraktProxy(() => ({
  clientId: process.env.TRAKT_CLIENT_ID,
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
  path: '/api/trakt/*',
};
