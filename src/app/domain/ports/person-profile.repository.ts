import type { Observable } from 'rxjs';

import type { MediaDetailsLanguage } from './media-details.repository';

/** Driven port: localized TMDB person profile text. Implemented in infrastructure. */
export abstract class PersonProfileRepository {
  abstract getBiography(id: number, language: MediaDetailsLanguage): Observable<string | null>;
}
