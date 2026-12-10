import type { Observable } from 'rxjs';

import type { MediaType } from '../models/media.model';
import type { ReviewSummary } from '../models/review.model';

/**
 * Driven port: AI-generated review summaries (movies-backend).
 *
 * The type is part of the request since fase 2 etapa 3: TMDB movie and tv
 * ids are separate id spaces, so an id alone does not identify a title.
 */
export abstract class ReviewSummaryRepository {
  abstract getSummary(type: MediaType, id: number): Observable<ReviewSummary | null>;
}
