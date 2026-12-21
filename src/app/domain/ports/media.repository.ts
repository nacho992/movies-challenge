import type { Observable } from 'rxjs';

import type { MediaRating, MediaSummary, MediaType, Paged, Video } from '../models/media.model';
import type { MediaReview } from '../models/review.model';

/** Driven port: cross-media endpoints (trending, videos, reviews). */
export abstract class MediaRepository {
  abstract getTrending(): Observable<Paged<MediaSummary>>;
  abstract getVideos(type: MediaType, id: number, language?: string): Observable<readonly Video[]>;
  abstract getReviews(type: MediaType, id: number, page: number): Observable<Paged<MediaReview>>;
  abstract getRating(type: MediaType, id: number): Observable<MediaRating>;
}
