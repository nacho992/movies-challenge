import { DialogModule } from '@angular/cdk/dialog';
import { OverlayModule } from '@angular/cdk/overlay';
import { provideHttpClient, withFetch } from '@angular/common/http';
import {
  ApplicationConfig,
  importProvidersFrom,
  isDevMode,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withViewTransitions,
} from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';

import { routes } from './app.routes';
import { MediaDetailsRepository } from './domain/ports/media-details.repository';
import { MediaRepository } from './domain/ports/media.repository';
import { MovieRepository } from './domain/ports/movie.repository';
import { PersonProfileRepository } from './domain/ports/person-profile.repository';
import { PersonRepository } from './domain/ports/person.repository';
import { ReviewSummaryRepository } from './domain/ports/review-summary.repository';
import { SearchHistoryRepository } from './domain/ports/search-history.repository';
import { SearchRepository } from './domain/ports/search.repository';
import { TvRepository } from './domain/ports/tv.repository';
import { AiHttpRepository } from './infrastructure/ai/ai-http.repository';
import { LocalSearchHistoryRepository } from './infrastructure/storage/local-search-history.repository';
import { TmdbHttpRepository } from './infrastructure/tmdb/tmdb-http.repository';
import { TraktHttpRepository } from './infrastructure/trakt/trakt-http.repository';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
      withViewTransitions(),
    ),
    provideHttpClient(withFetch()),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    importProvidersFrom(OverlayModule, DialogModule),
    { provide: MovieRepository, useExisting: TraktHttpRepository },
    { provide: TvRepository, useExisting: TraktHttpRepository },
    { provide: SearchRepository, useExisting: TraktHttpRepository },
    { provide: MediaRepository, useExisting: TraktHttpRepository },
    { provide: PersonRepository, useExisting: TraktHttpRepository },
    { provide: PersonProfileRepository, useExisting: TmdbHttpRepository },
    { provide: MediaDetailsRepository, useExisting: TmdbHttpRepository },
    { provide: ReviewSummaryRepository, useClass: AiHttpRepository },
    { provide: SearchHistoryRepository, useClass: LocalSearchHistoryRepository },
  ],
};
