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

import { GetPopularMovies } from '../../../application/use-cases/movie.use-cases';
import { GetTopRatedMovies } from '../../../application/use-cases/movie.use-cases';
import { GetUpcomingMovies } from '../../../application/use-cases/movie.use-cases';
import type { MediaSummary } from '../../../domain/models/media.model';
import { BackToTopComponent } from '../../shared/ui/back-to-top/back-to-top.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { InfiniteScrollDirective } from '../../shared/ui/infinite-scroll/infinite-scroll.directive';
import { MediaCardComponent } from '../../shared/ui/media-card/media-card.component';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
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
  imports: [
    MediaCardComponent,
    InfiniteScrollDirective,
    BackToTopComponent,
    EmptyStateComponent,
    SkeletonComponent,
  ],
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
