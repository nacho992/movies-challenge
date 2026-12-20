import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { emptyPage } from '../../domain/models/media.model';
import type { ReviewSummary } from '../../domain/models/review.model';
import { MediaRepository } from '../../domain/ports/media.repository';
import { ReviewSummaryRepository } from '../../domain/ports/review-summary.repository';
import { GetMovieReviews, GetReviewSummary } from './review.use-cases';

const summary: ReviewSummary = {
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

describe('GetReviewSummary', () => {
  it('passes the movie id through the port', async () => {
    const port = { getSummary: vi.fn(() => of(summary)) } as unknown as ReviewSummaryRepository;
    TestBed.configureTestingModule({
      providers: [{ provide: ReviewSummaryRepository, useValue: port }],
    });

    const result = await firstValueFrom(
      TestBed.inject(GetReviewSummary).execute('movie', 550, 'es'),
    );

    expect(result).toEqual(summary);
    expect(port.getSummary).toHaveBeenCalledWith('movie', 550, 'es');
  });

  it("passes the backend's explicit 'empty' answer through", async () => {
    const port = {
      getSummary: vi.fn(() => of('empty' as const)),
    } as unknown as ReviewSummaryRepository;
    TestBed.configureTestingModule({
      providers: [{ provide: ReviewSummaryRepository, useValue: port }],
    });

    const result = await firstValueFrom(
      TestBed.inject(GetReviewSummary).execute('movie', 550, 'es'),
    );

    // Absence of material is a product state the UI must show — not null.
    expect(result).toBe('empty');
  });

  it('degrades silently to null on any backend failure', async () => {
    const port = {
      getSummary: vi.fn(() => throwError(() => new Error('HTTP 503'))),
    } as unknown as ReviewSummaryRepository;
    TestBed.configureTestingModule({
      providers: [{ provide: ReviewSummaryRepository, useValue: port }],
    });

    const result = await firstValueFrom(
      TestBed.inject(GetReviewSummary).execute('movie', 550, 'es'),
    );

    expect(result).toBeNull(); // silent degradation: no throw, no toast, no block
  });
});

describe('GetMovieReviews', () => {
  it('delegates type, id and page to the media repository', async () => {
    const port = { getReviews: vi.fn(() => of(emptyPage())) } as unknown as MediaRepository;
    TestBed.configureTestingModule({
      providers: [{ provide: MediaRepository, useValue: port }],
    });

    await firstValueFrom(TestBed.inject(GetMovieReviews).execute('tv', 84773, 3));

    expect(port.getReviews).toHaveBeenCalledWith('tv', 84773, 3);
  });
});
