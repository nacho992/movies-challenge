const fs = require('node:fs');
const path = require('node:path');

/** Minimal .env loader so `npm start` works without extra tooling. */
function loadEnv() {
  const file = path.join(__dirname, '.env');
  if (!fs.existsSync(file)) {
    return;
  }

  for (const rawLine of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    const separator = line.indexOf('=');
    if (separator === -1) {
      continue;
    }

    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadEnv();

const apiKey = (process.env.TMDB_API_KEY ?? '').trim();
const bearerToken = (process.env.TMDB_TOKEN ?? '').trim();
const traktClientId = (process.env.TRAKT_CLIENT_ID ?? '').trim();

if (!apiKey && !bearerToken) {
  console.warn(
    '\n[dev-proxy] No TMDB credentials found for the /api/lookup fallback. Add to .env:\n' +
      '  TMDB_API_KEY=your_v3_key\n' +
      'or `TMDB_TOKEN` (v4 bearer) to resolve missing Trakt `ids.tmdb` server-side.\n' +
      'Catalog traffic uses /api/trakt; `netlify dev` runs all proxies locally.\n',
  );
}

if (!traktClientId) {
  console.warn(
    '\n[dev-proxy] No Trakt client id found. Add to .env:\n' +
      '  TRAKT_CLIENT_ID=your_client_id\n' +
      'or use `netlify dev` to run the serverless proxy locally.\n',
  );
}

/**
 * Dev-only proxy (Vite). Production traffic goes through the serverless
 * functions at /api/trakt, /api/lookup and /api/ai.
 */
module.exports = {
  '/api/lookup': {
    target: 'https://api.themoviedb.org/3',
    secure: true,
    changeOrigin: true,
    rewrite: (requestPath) => requestPath.replace(/^\/api\/lookup/, ''),
    headers: bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {},
    configure: (proxy) => {
      if (bearerToken || !apiKey) {
        return;
      }

      proxy.on('proxyReq', (proxyRequest) => {
        const url = new URL(proxyRequest.path, 'https://local.invalid');
        url.searchParams.set('api_key', apiKey);
        proxyRequest.path = `${url.pathname}${url.search}`;
      });
    },
  },

  '/api/trakt': {
    target: 'https://api.trakt.tv',
    secure: true,
    changeOrigin: true,
    rewrite: (requestPath) => requestPath.replace(/^\/api\/trakt/, '') || '/',
    headers: traktClientId
      ? {
          'trakt-api-key': traktClientId,
          'trakt-api-version': '2',
          'content-type': 'application/json',
          accept: 'application/json',
          'user-agent': 'movies-challenge/1.0 (portfolio demo)',
        }
      : {},
    configure: (proxy) => {
      if (!traktClientId) {
        return;
      }

      proxy.on('proxyReq', (proxyRequest) => {
        // Never forward a client-supplied Trakt credential.
        proxyRequest.removeHeader('trakt-api-key');
        proxyRequest.setHeader('trakt-api-key', traktClientId);
        proxyRequest.setHeader('trakt-api-version', '2');
        proxyRequest.setHeader('content-type', 'application/json');
        proxyRequest.setHeader('accept', 'application/json');
        proxyRequest.setHeader('user-agent', 'movies-challenge/1.0 (portfolio demo)');
      });
    },
  },

  // movies-backend (Python/FastAPI, local dev): AI review summaries.
  '/api/ai': {
    target: 'http://localhost:8000',
    secure: true,
    changeOrigin: true,
  },
};
