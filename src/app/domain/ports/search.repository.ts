import type { Observable } from 'rxjs';

import type { MediaSummary, Paged } from '../models/media.model';

/** Driven port: multi-search. Implemented in infrastructure. */
export abstract class SearchRepository {
  abstract search(query: string, page: number): Observable<Paged<MediaSummary>>;
}
