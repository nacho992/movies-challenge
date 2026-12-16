import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { Router } from '@angular/router';

import { I18nService, type TranslationKey } from '../../../application/i18n/i18n.service';
import { GetTrending } from '../../../application/use-cases/media.use-cases';
import {
  GetPopularMovies,
  GetUpcomingMovies,
} from '../../../application/use-cases/movie.use-cases';
import type { MediaSummary } from '../../../domain/models/media.model';
import { CatalogGridComponent } from '../../shared/ui/catalog-grid/catalog-grid.component';
import { isBrowsable } from '../../shared/util/media-quality';
import { PagedFeed } from '../../shared/util/paged-feed';

const TITLE_KEYS: Record<string, TranslationKey> = {
  popular: 'moviesGrid.popular',
  upcoming: 'moviesGrid.upcoming',
  trending: 'moviesGrid.trending',
};

@Component({
  selector: 'app-movies-grid-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CatalogGridComponent],
  templateUrl: './movies-grid.page.html',
  styleUrl: './movies-grid.page.scss',
})
export class MoviesGridPage {
  private readonly getPopular = inject(GetPopularMovies);
  private readonly getUpcoming = inject(GetUpcomingMovies);
  private readonly getTrending = inject(GetTrending);
  private readonly router = inject(Router);
  protected readonly i18n = inject(I18nService);

  readonly category = input.required<string>();

  readonly feed = new PagedFeed<MediaSummary>((page) => this.load(page), inject(DestroyRef), {
    filter: (item) => item.type === 'movie' && isBrowsable(item),
    key: (item) => `${item.type}:${item.id}`,
    errorMessage: () => this.i18n.t('errors.loadContent'),
  });

  readonly title = computed(() =>
    this.i18n.t(TITLE_KEYS[this.category()] ?? 'moviesGrid.fallback'),
  );

  constructor() {
    effect(() => {
      if (!(this.category() in TITLE_KEYS)) {
        untracked(() => void this.router.navigate(['/movies/popular'], { replaceUrl: true }));
        return;
      }
      untracked(() => this.feed.reset());
    });
  }

  private load(page: number) {
    if (this.category() === 'upcoming') {
      return this.getUpcoming.execute(page);
    }
    if (this.category() === 'trending') {
      return this.getTrending.execute();
    }
    return this.getPopular.execute(page);
  }
}
