import type { Observable } from 'rxjs';

import type { CastMember, MediaSummary, MediaType, Paged, Video } from '../models/media.model';

/** Driven port: cross-media endpoints (trending, credits, videos). */
export abstract class MediaRepository {
  abstract getTrending(): Observable<Paged<MediaSummary>>;
  abstract getCredits(type: MediaType, id: number): Observable<readonly CastMember[]>;
  abstract getVideos(type: MediaType, id: number, language?: string): Observable<readonly Video[]>;
}
