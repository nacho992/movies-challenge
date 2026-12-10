import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { of, switchMap, throwError, timer, type Observable } from 'rxjs';

import type { MediaType } from '../../domain/models/media.model';
import type { ReviewSummary } from '../../domain/models/review.model';
import { ReviewSummaryRepository } from '../../domain/ports/review-summary.repository';

/** Wire shape of movies-backend's summary response. */
interface ReviewSummaryDto {
  mediaId: number;
  content: string;
  version: number;
  generatedAt: string;
  reviewCount: number;
  model: string;
}

const AI_API_BASE = '/api/ai';

/** The backend has literal routes per kind (its movie/tv id spaces differ). */
const KIND_SEGMENT: Record<MediaType, string> = {
  movie: 'movies',
  tv: 'tv',
};

/**
 * Async generation (backend fase 2): the endpoint answers 202 + Retry-After
 * while Gemini works server-side, then 200 once the summary is persisted.
 * Polling lives in the adapter — the port contract stays
 * `Observable<ReviewSummary>`: callers see one summary or one error.
 *
 * ~12 polls at the server's cadence (~25s with the current Retry-After: 2)
 * covers the typical 8-35s generation. Exhaustion is an error the use case
 * maps to the existing silent degradation — never a toast.
 */
export const SUMMARY_POLL_ATTEMPTS = 12;
export const SUMMARY_DEFAULT_RETRY_AFTER_MS = 2000;

const MIN_RETRY_AFTER_MS = 250;
const MAX_RETRY_AFTER_MS = 10_000;
const PENDING_STATUS = 202;

@Injectable({ providedIn: 'root' })
export class AiHttpRepository implements ReviewSummaryRepository {
  private readonly http = inject(HttpClient);

  getSummary(type: MediaType, id: number): Observable<ReviewSummary> {
    const url = `${AI_API_BASE}/${KIND_SEGMENT[type]}/${id}/summary`;
    return this.poll(url, 1);
  }

  private poll(url: string, attempt: number): Observable<ReviewSummary> {
    return this.http.get<ReviewSummaryDto>(url, { observe: 'response' }).pipe(
      switchMap((response) => {
        if (response.status !== PENDING_STATUS) {
          return response.body
            ? of(mapSummary(response.body))
            : throwError(() => new Error('empty summary payload'));
        }

        if (attempt >= SUMMARY_POLL_ATTEMPTS) {
          return throwError(
            () => new Error(`summary generation still pending after ${attempt} polls`),
          );
        }

        return timer(retryAfterMs(response.headers.get('Retry-After'))).pipe(
          switchMap(() => this.poll(url, attempt + 1)),
        );
      }),
    );
  }
}

/** `Retry-After` is seconds in this API; clamp against junk and hot loops. */
function retryAfterMs(header: string | null): number {
  const seconds = header === null ? Number.NaN : Number(header);
  if (!Number.isFinite(seconds) || seconds < 0) {
    return SUMMARY_DEFAULT_RETRY_AFTER_MS;
  }
  return Math.min(Math.max(seconds * 1000, MIN_RETRY_AFTER_MS), MAX_RETRY_AFTER_MS);
}

// The wire shape is owned here even though the backend already sends
// camelCase — adapters, never the app, decide what crosses the boundary.
function mapSummary(dto: ReviewSummaryDto): ReviewSummary {
  return {
    mediaId: dto.mediaId,
    content: dto.content,
    version: dto.version,
    generatedAt: dto.generatedAt,
    reviewCount: dto.reviewCount,
    model: dto.model,
  };
}
