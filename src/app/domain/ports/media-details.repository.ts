import type { Observable } from 'rxjs';

import type { MediaDetails, MediaType } from '../models/media.model';

/** Language requested for localized detail metadata; infrastructure maps it to a TMDB locale. */
export type MediaDetailsLanguage = 'en' | 'es';

/** Driven port: localized movie/TV detail. Implemented in infrastructure. */
export abstract class MediaDetailsRepository {
  abstract getDetails(
    type: MediaType,
    id: number,
    language: MediaDetailsLanguage,
  ): Observable<MediaDetails>;

  /** Lightweight localized overview lookup (used when only the synopsis is needed). */
  abstract getOverview(
    type: MediaType,
    id: number,
    language: MediaDetailsLanguage,
  ): Observable<string | null>;
}
