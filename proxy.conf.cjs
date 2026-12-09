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

if (!apiKey && !bearerToken) {
  console.warn(
    '\n[dev-proxy] No TMDB credentials found. Create a .env file (see .env.example) with:\n' +
      '  TMDB_API_KEY=your_v3_key\n' +
      'or use `netlify dev` to run the serverless proxy locally.\n',
  );
}

/**
 * Dev-only proxy (Vite). Production traffic goes through the serverless
 * function at /api/tmdb, which applies the same credential logic.
 */
module.exports = {
  '/api/tmdb': {
    target: 'https://api.themoviedb.org/3',
    secure: true,
    changeOrigin: true,
    rewrite: (requestPath) => requestPath.replace(/^\/api\/tmdb/, ''),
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

  // movies-backend (Python/FastAPI, local dev): AI review summaries.
  '/api/ai': {
    target: 'http://localhost:8000',
    secure: true,
    changeOrigin: true,
  },
};
