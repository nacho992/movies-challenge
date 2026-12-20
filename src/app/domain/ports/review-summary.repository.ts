import type { Observable } from 'rxjs';

import type { MediaType } from '../models/media.model';
import type { ReviewSummaryState, SummaryLanguage } from '../models/review.model';

/**
 * Driven port: AI-generated review analysis (movies-backend).
 *
 * The type is part of the request since fase 2 etapa 3: TMDB movie and tv
 * ids are separate id spaces, so an id alone does not identify a title.
 *
 * Since etapa 4 the result is a small union: a summary, the backend's
 * explicit "no material" answer (404), or its temporary high-demand answer
 * (503 `summary_generation_overloaded`). Other technical failures are not
 * part of it — the use case degrades those to null.
 */
export abstract class ReviewSummaryRepository {
  abstract getSummary(
    type: MediaType,
    id: number,
    language: SummaryLanguage,
  ): Observable<ReviewSummaryState>;
}
