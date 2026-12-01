import { defineSecret } from 'firebase-functions/params';
import { onRequest } from 'firebase-functions/v2/https';

import { createTmdbProxy } from './shared/tmdb-proxy';

// Created with: firebase functions:secrets:set TMDB_API_KEY
const tmdbApiKey = defineSecret('TMDB_API_KEY');

const proxy = createTmdbProxy(() => ({
  apiKey: process.env.TMDB_API_KEY,
  bearerToken: process.env.TMDB_TOKEN,
}));

export const tmdb = onRequest(
  { region: 'us-central1', secrets: [tmdbApiKey] },
  async (request, response) => {
    const original = request.originalUrl || request.url || '/';
    const queryIndex = original.indexOf('?');
    const pathname = queryIndex === -1 ? original : original.slice(0, queryIndex);
    const search = queryIndex === -1 ? '' : original.slice(queryIndex + 1);

    const result = await proxy(pathname, search);
    response.status(result.status).set(result.headers).send(result.body);
  },
);
