import type { Observable } from 'rxjs';

import type { ReviewSummary } from '../models/review.model';

/**
 * Driven port: AI-generated review summaries (movies-backend).
 *
 * Movies only for now — the backend resolves the id against TMDB's movie
 * reviews, so calling it with a TV id would summarize the wrong title.
 * TV support lands with the backend's fase 2.
 */
export abstract class ReviewSummaryRepository {
  abstract getSummary(movieId: number): Observable<ReviewSummary | null>;
}
