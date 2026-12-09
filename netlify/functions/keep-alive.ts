/**
 * Scheduled keep-alive for the Render-hosted backend (fase 2, etapa 1).
 *
 * Render free services sleep after 15 minutes without inbound traffic;
 * one cheap request every 10 minutes keeps the API awake all month —
 * the workspace's 750 free instance-hours cover a 744-hour month
 * exactly once, and we only have this one service.
 *
 * CRITICAL: it must hit a DB-FREE path. Touching /health (which does
 * SELECT 1) would keep Neon's compute awake around the clock and burn
 * the free 100 CU-hours by mid-month. /openapi.json wakes Render
 * without ever reaching Postgres.
 *
 * Scheduled functions only fire on published deploys, so previews stay
 * quiet; the env guard keeps missing configuration harmless.
 */

export default async function handler(): Promise<void> {
  const baseUrl = (process.env.MOVIEREVIEWS_API_URL ?? '').replace(/\/+$/, '');
  if (!baseUrl) {
    return; // not configured (e.g. a preview deploy): nothing to ping
  }

  try {
    await fetch(`${baseUrl}/openapi.json`, { signal: AbortSignal.timeout(10_000) });
  } catch {
    // A missed ping is harmless: the next one runs 10 minutes later.
  }
}

export const config = {
  schedule: '*/10 * * * *', // UTC
};
