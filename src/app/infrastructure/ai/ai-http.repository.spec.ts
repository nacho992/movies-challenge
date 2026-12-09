import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { AiHttpRepository } from './ai-http.repository';

describe('AiHttpRepository', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [AiHttpRepository, provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('requests the summary from the ai backend and maps the payload', async () => {
    const repository = TestBed.inject(AiHttpRepository);

    const pending = firstValueFrom(repository.getSummary(550));
    http
      .expectOne(
        (request) => request.url === '/api/ai/movies/550/summary' && request.method === 'GET',
      )
      .flush({
        movieId: 550,
        content: 'Resumen en español.',
        version: 1,
        generatedAt: '2026-12-09T13:00:00Z',
        reviewCount: 14,
        model: 'gemini-3.5-flash-lite',
      });

    const result = await pending;
    expect(result).toEqual({
      movieId: 550,
      content: 'Resumen en español.',
      version: 1,
      generatedAt: '2026-12-09T13:00:00Z',
      reviewCount: 14,
      model: 'gemini-3.5-flash-lite',
    });
  });
});
