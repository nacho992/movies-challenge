import type { Observable } from 'rxjs';

import type { MediaDetails, MediaSummary, Paged } from '../models/media.model';

/**
 * Driven port: TV catalog. Implemented in infrastructure.
 *
 * Method names are TV-specific on purpose: a shared adapter also implements
 * `MovieRepository`, whose `getPopular`/`getDetails` hit movie endpoints.
 * Matching signatures would silently satisfy this port with movies.
 */
export abstract class TvRepository {
  abstract getPopularTv(page: number): Observable<Paged<MediaSummary>>;
  abstract getTrendingTv(page: number): Observable<Paged<MediaSummary>>;
  abstract getTvDetails(id: number): Observable<MediaDetails>;
}
