import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AiHttpRepository, SUMMARY_POLL_ATTEMPTS } from './ai-http.repository';

const SUMMARY_URL = '/api/ai/movies/550/summary?language=es';
const TV_SUMMARY_URL = '/api/ai/tv/550/summary?language=es';

const summaryDto = {
  mediaId: 550,
  language: 'es',
  content: 'Resumen en español.',
  version: 1,
  generatedAt: '2026-12-09T13:00:00Z',
  reviewCount: 14,
  model: 'gemini-3.5-flash-lite',
  highlights: null,
  criticisms: null,
  divided: null,
  sources: ['tmdb'],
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
    const pending = firstValueFrom(repository.getSummary('movie', 550, 'es'));
    http
      .expectOne((request) => request.url === SUMMARY_URL && request.method === 'GET')
      .flush(summaryDto);

    const result = await pending;
    expect(result).toEqual(summaryDto);
  });

  it('polls while the backend reports the generation as pending', async () => {
    vi.useFakeTimers();

    const pending = firstValueFrom(repository.getSummary('movie', 550, 'es'));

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

    const pending = firstValueFrom(repository.getSummary('movie', 550, 'es'));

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
    const settled = firstValueFrom(repository.getSummary('movie', 550, 'es')).then(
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

  it('maps the structured sections and their sources', async () => {
    const pending = firstValueFrom(repository.getSummary('movie', 550, 'es'));
    http.expectOne(SUMMARY_URL).flush({
      ...summaryDto,
      version: 3,
      highlights: [
        {
          text: 'La banda sonora.',
          sources: [{ author: 'Ana', excerpt: 'Música brillante.' }],
        },
      ],
      criticisms: [],
      divided: [],
    });

    const result = await pending;

    if (typeof result === 'string') {
      throw new Error('expected a summary');
    }
    expect(result.highlights?.[0].text).toBe('La banda sonora.');
    expect(result.highlights?.[0].sources[0]).toEqual({
      author: 'Ana',
      excerpt: 'Música brillante.',
    });
    expect(result.criticisms).toEqual([]);
  });

  it('sends the requested language and maps the served language', async () => {
    const pending = firstValueFrom(repository.getSummary('movie', 550, 'en'));
    const request = http.expectOne('/api/ai/movies/550/summary?language=en');
    request.flush({ ...summaryDto, language: 'en', content: 'English summary.' });

    await expect(pending).resolves.toMatchObject({
      language: 'en',
      content: 'English summary.',
    });
  });

  it('defaults legacy payloads without language to English', async () => {
    const legacyDto = { ...summaryDto, language: undefined };
    const pending = firstValueFrom(repository.getSummary('movie', 550, 'es'));
    http.expectOne(SUMMARY_URL).flush({ ...legacyDto, content: 'English summary.' });

    await expect(pending).resolves.toMatchObject({ language: 'en' });
  });

  it('maps a 404 to the explicit empty state (no material is not an error)', async () => {
    const pending = firstValueFrom(repository.getSummary('movie', 550, 'es'));
    http
      .expectOne(SUMMARY_URL)
      .flush({ detail: 'no_reviews_for_media' }, { status: 404, statusText: 'Not Found' });

    await expect(pending).resolves.toBe('empty');
  });

  it('keeps technical failures as errors for the silent degradation', async () => {
    const settled = firstValueFrom(repository.getSummary('movie', 550, 'es')).then(
      () => 'resolved',
      (error: unknown) => error,
    );
    http
      .expectOne(SUMMARY_URL)
      .flush({ detail: 'x' }, { status: 503, statusText: 'Service Unavailable' });

    const outcome = await settled;

    expect(outcome).not.toBe('resolved');
    expect(outcome).not.toBe('empty');
  });

  it('maps a 503 summary_generation_overloaded to the high-demand state', async () => {
    const pending = firstValueFrom(repository.getSummary('movie', 550, 'es'));
    http
      .expectOne(SUMMARY_URL)
      .flush(
        { detail: 'summary_generation_overloaded' },
        { status: 503, statusText: 'Service Unavailable' },
      );

    await expect(pending).resolves.toBe('overloaded');
  });

  it('hits the tv route when the title is a series', async () => {
    const pending = firstValueFrom(repository.getSummary('tv', 550, 'es'));
    http.expectOne(TV_SUMMARY_URL).flush(summaryDto);

    await expect(pending).resolves.toEqual(summaryDto);
  });
});
