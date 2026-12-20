import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, of, switchMap, throwError, timer, type Observable } from 'rxjs';

import type { AnalysisItem, AnalysisSource } from '../../domain/models/review.model';
import type { MediaType } from '../../domain/models/media.model';
import type {
  ReviewSummary,
  ReviewSummaryState,
  SummaryLanguage,
} from '../../domain/models/review.model';
import { ReviewSummaryRepository } from '../../domain/ports/review-summary.repository';

/** Wire shape of movies-backend's summary response. */
interface AnalysisSourceDto {
  author: string;
  excerpt: string;
}

interface AnalysisItemDto {
  text: string;
  sources: AnalysisSourceDto[];
}

interface ReviewSummaryDto {
  mediaId: number;
  language?: SummaryLanguage;
  content: string;
  version: number;
  generatedAt: string;
  reviewCount: number;
  model: string;
  highlights?: AnalysisItemDto[] | null;
  criticisms?: AnalysisItemDto[] | null;
  divided?: AnalysisItemDto[] | null;
  sources?: string[];
}

const AI_API_BASE = '/api/ai';

/** The backend has literal routes per kind (its movie/tv id spaces differ). */
const KIND_SEGMENT: Record<MediaType, string> = {
  movie: 'movies',
  tv: 'tv',
};

/**
 * Async generation (backend fase 2): the endpoint answers 202 + Retry-After
 * while Gemini works server-side, then 200 once the analysis is persisted.
 * Polling lives in the adapter — the port contract stays "one result": a
 * summary or the explicit `empty` state.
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
const NO_MATERIAL_STATUS = 404;
const OVERLOADED_DETAIL = 'summary_generation_overloaded';

@Injectable({ providedIn: 'root' })
export class AiHttpRepository implements ReviewSummaryRepository {
  private readonly http = inject(HttpClient);

  getSummary(
    type: MediaType,
    id: number,
    language: SummaryLanguage,
  ): Observable<ReviewSummaryState> {
    const url = `${AI_API_BASE}/${KIND_SEGMENT[type]}/${id}/summary?language=${language}`;
    return this.poll(url, 1).pipe(
      // 404 is a product answer ("no material yet"), and 503
      // summary_generation_overloaded is a temporary capacity answer: both
      // must reach the UI so it can tell the user what happened. Everything
      // else degrades silently.
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === NO_MATERIAL_STATUS) {
          return of<ReviewSummaryState>('empty');
        }
        if (isOverloadedResponse(error)) {
          return of<ReviewSummaryState>('overloaded');
        }
        return throwError(() => error);
      }),
    );
  }

  private poll(url: string, attempt: number): Observable<ReviewSummaryState> {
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
    language: dto.language ?? 'en',
    content: dto.content,
    version: dto.version,
    generatedAt: dto.generatedAt,
    reviewCount: dto.reviewCount,
    model: dto.model,
    highlights: mapItems(dto.highlights),
    criticisms: mapItems(dto.criticisms),
    divided: mapItems(dto.divided),
    sources: dto.sources ?? [],
  };
}

function mapItems(items: AnalysisItemDto[] | null | undefined): readonly AnalysisItem[] | null {
  if (!items) {
    return null;
  }
  return items.map((item) => ({
    text: item.text,
    sources: item.sources.map((source): AnalysisSource => ({
      author: source.author,
      excerpt: source.excerpt,
    })),
  }));
}

function isOverloadedResponse(error: unknown): boolean {
  if (!(error instanceof HttpErrorResponse) || error.status !== 503) {
    return false;
  }
  return (error.error as { detail?: unknown } | null)?.detail === OVERLOADED_DETAIL;
}
