import type { Observable } from 'rxjs';

import type { MediaDetails, MediaSummary, Paged } from '../models/media.model';

/** Driven port: movie catalog. Implemented in infrastructure. */
export abstract class MovieRepository {
  abstract getPopular(page: number): Observable<Paged<MediaSummary>>;
  abstract getUpcoming(page: number): Observable<Paged<MediaSummary>>;
  abstract getDetails(id: number): Observable<MediaDetails>;
}
