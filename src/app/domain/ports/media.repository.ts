import type { Observable } from 'rxjs';

import type { CastMember, MediaSummary, MediaType, Paged, Video } from '../models/media.model';
import type { MediaReview } from '../models/review.model';

/** Driven port: cross-media endpoints (trending, credits, videos, reviews). */
export abstract class MediaRepository {
  abstract getTrending(): Observable<Paged<MediaSummary>>;
  abstract getCredits(type: MediaType, id: number): Observable<readonly CastMember[]>;
  abstract getVideos(type: MediaType, id: number, language?: string): Observable<readonly Video[]>;
  abstract getReviews(type: MediaType, id: number, page: number): Observable<Paged<MediaReview>>;
}
