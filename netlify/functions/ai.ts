import { createAiProxy } from '../shared/ai-proxy';

const proxy = createAiProxy({ baseUrl: process.env.MOVIEREVIEWS_API_URL });

export default async function handler(request: Request): Promise<Response> {
  const url = new URL(request.url);
  // Netlify injects the real connection IP; forward it so the backend
  // rate-limits per visitor instead of per proxy.
  const clientIp =
    request.headers.get('x-nf-client-connection-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    '0.0.0.0';

  const result = await proxy(url.pathname, clientIp, url.searchParams.toString());

  return new Response(result.body, {
    status: result.status,
    headers: result.headers,
  });
}

export const config = {
  path: '/api/ai/*',
};
