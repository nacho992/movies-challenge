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

import {
  GetPopularMovies,
  GetTopRatedMovies,
  GetUpcomingMovies,
} from '../../../application/use-cases/movie.use-cases';
import type { MediaSummary } from '../../../domain/models/media.model';
import { CatalogGridComponent } from '../../shared/ui/catalog-grid/catalog-grid.component';
import { isBrowsable } from '../../shared/util/media-quality';
import { PagedFeed } from '../../shared/util/paged-feed';

const TITLES: Record<string, string> = {
  popular: 'Películas más populares',
  'top-rate': 'Películas mejor calificadas',
  upcoming: 'Próximos estrenos',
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
  private readonly getTopRated = inject(GetTopRatedMovies);
  private readonly getUpcoming = inject(GetUpcomingMovies);

  readonly category = input.required<string>();

  readonly feed = new PagedFeed<MediaSummary>((page) => this.load(page), inject(DestroyRef), {
    filter: isBrowsable,
    key: (item) => `${item.type}:${item.id}`,
  });

  readonly title = computed(() => TITLES[this.category()] ?? 'Películas');

  constructor() {
    effect(() => {
      this.category();
      untracked(() => this.feed.reset());
    });
  }

  private load(page: number) {
    switch (this.category()) {
      case 'top-rate':
        return this.getTopRated.execute(page);
      case 'upcoming':
        return this.getUpcoming.execute(page);
      default:
        return this.getPopular.execute(page);
    }
  }
}
