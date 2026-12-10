import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AiHttpRepository, SUMMARY_POLL_ATTEMPTS } from './ai-http.repository';

const SUMMARY_URL = '/api/ai/movies/550/summary';
const TV_SUMMARY_URL = '/api/ai/tv/550/summary';

const summaryDto = {
  mediaId: 550,
  content: 'Resumen en español.',
  version: 1,
  generatedAt: '2026-12-09T13:00:00Z',
  reviewCount: 14,
  model: 'gemini-3.5-flash-lite',
};

const pendingBody = { detail: 'summary_generation_in_progress' };

describe('AiHttpRepository', () => {
  let http: HttpTestingController;
  let repository: AiHttpRepository;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [AiHttpRepository, provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    repository = TestBed.inject(AiHttpRepository);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  it('requests the summary from the ai backend and maps the payload', async () => {
    const pending = firstValueFrom(repository.getSummary('movie', 550));
    http
      .expectOne((request) => request.url === SUMMARY_URL && request.method === 'GET')
      .flush(summaryDto);

    const result = await pending;
    expect(result).toEqual(summaryDto);
  });

  it('polls while the backend reports the generation as pending', async () => {
    vi.useFakeTimers();

    const pending = firstValueFrom(repository.getSummary('movie', 550));

    http.expectOne(SUMMARY_URL).flush(pendingBody, {
      status: 202,
      statusText: 'Accepted',
      headers: { 'Retry-After': '1' },
    });

    // Nothing happens before the server's Retry-After elapses.
    expect(http.match(SUMMARY_URL)).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(1000);
    http.expectOne(SUMMARY_URL).flush(pendingBody, {
      status: 202,
      statusText: 'Accepted',
      headers: { 'Retry-After': '1' },
    });

    await vi.advanceTimersByTimeAsync(1000);
    http.expectOne(SUMMARY_URL).flush(summaryDto);

    await expect(pending).resolves.toEqual(summaryDto);
  });

  it('falls back to the default cadence when Retry-After is missing or junk', async () => {
    vi.useFakeTimers();

    const pending = firstValueFrom(repository.getSummary('movie', 550));

    http.expectOne(SUMMARY_URL).flush(pendingBody, { status: 202, statusText: 'Accepted' });
    await vi.advanceTimersByTimeAsync(1999);
    expect(http.match(SUMMARY_URL)).toHaveLength(0); // still waiting

    await vi.advanceTimersByTimeAsync(1);
    http.expectOne(SUMMARY_URL).flush(summaryDto);

    await expect(pending).resolves.toEqual(summaryDto);
  });

  it('gives up after the polling budget and lets the use case degrade', async () => {
    vi.useFakeTimers();

    // Catch the rejection immediately: it may happen mid-timer-advance.
    const settled = firstValueFrom(repository.getSummary('movie', 550)).then(
      () => ({ ok: true as const }),
      (error: unknown) => ({ ok: false as const, error }),
    );

    for (let attempt = 1; attempt <= SUMMARY_POLL_ATTEMPTS; attempt += 1) {
      http.expectOne(SUMMARY_URL).flush(pendingBody, {
        status: 202,
        statusText: 'Accepted',
        headers: { 'Retry-After': '1' },
      });
      if (attempt < SUMMARY_POLL_ATTEMPTS) {
        await vi.advanceTimersByTimeAsync(1000);
      }
    }

    const outcome = await settled;
    expect(outcome.ok).toBe(false);
    expect(outcome.ok ? null : (outcome.error as Error).message).toContain('still pending');
  });

  it('hits the tv route when the title is a series', async () => {
    const pending = firstValueFrom(repository.getSummary('tv', 550));
    http.expectOne(TV_SUMMARY_URL).flush(summaryDto);

    await expect(pending).resolves.toEqual(summaryDto);
  });
});
