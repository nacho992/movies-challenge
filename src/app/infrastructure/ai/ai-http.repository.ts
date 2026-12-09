import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, type Observable } from 'rxjs';

import type { ReviewSummary } from '../../domain/models/review.model';
import { ReviewSummaryRepository } from '../../domain/ports/review-summary.repository';

/** Wire shape of movies-backend's summary response. */
interface ReviewSummaryDto {
  movieId: number;
  content: string;
  version: number;
  generatedAt: string;
  reviewCount: number;
  model: string;
}

const AI_API_BASE = '/api/ai';

@Injectable({ providedIn: 'root' })
export class AiHttpRepository implements ReviewSummaryRepository {
  private readonly http = inject(HttpClient);

  getSummary(movieId: number): Observable<ReviewSummary> {
    return this.http
      .get<ReviewSummaryDto>(`${AI_API_BASE}/movies/${movieId}/summary`)
      .pipe(map(mapSummary));
  }
}

// The wire shape is owned here even though the backend already sends
// camelCase — adapters, never the app, decide what crosses the boundary.
function mapSummary(dto: ReviewSummaryDto): ReviewSummary {
  return {
    movieId: dto.movieId,
    content: dto.content,
    version: dto.version,
    generatedAt: dto.generatedAt,
    reviewCount: dto.reviewCount,
    model: dto.model,
  };
}
