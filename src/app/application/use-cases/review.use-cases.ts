import { inject, Injectable } from '@angular/core';
import { catchError, of, type Observable } from 'rxjs';

import type { MediaType, Paged } from '../../domain/models/media.model';
import type { MediaReview, ReviewSummary } from '../../domain/models/review.model';
import { MediaRepository } from '../../domain/ports/media.repository';
import { ReviewSummaryRepository } from '../../domain/ports/review-summary.repository';

@Injectable({ providedIn: 'root' })
export class GetMovieReviews {
  private readonly repository = inject(MediaRepository);

  execute(type: MediaType, id: number, page = 1): Observable<Paged<MediaReview>> {
    return this.repository.getReviews(type, id, page);
  }
}

@Injectable({ providedIn: 'root' })
export class GetReviewSummary {
  private readonly repository = inject(ReviewSummaryRepository);

  /**
   * Silent degradation (product rule): the AI block is optional. Any
   * failure — 503/502, timeout, an exhausted polling budget while the
   * backend generated asynchronously, or a production where the backend
   * is not deployed yet — becomes null and the block simply does not
   * render. Never a toast: it is not a user error.
   */
  execute(type: MediaType, id: number): Observable<ReviewSummary | null> {
    return this.repository.getSummary(type, id).pipe(catchError(() => of(null)));
  }
}
