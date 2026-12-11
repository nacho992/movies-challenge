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
  GetAiringTodayTv,
  GetPopularTv,
  GetTopRatedTv,
} from '../../../application/use-cases/tv.use-cases';
import type { MediaSummary } from '../../../domain/models/media.model';
import { BackToTopComponent } from '../../shared/ui/back-to-top/back-to-top.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { InfiniteScrollDirective } from '../../shared/ui/infinite-scroll/infinite-scroll.directive';
import { MediaCardComponent } from '../../shared/ui/media-card/media-card.component';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { isBrowsable } from '../../shared/util/media-quality';
import { PagedFeed } from '../../shared/util/paged-feed';

const TITLES: Record<string, string> = {
  popular: 'Series más populares',
  'airing-today': 'Series transmitiendo hoy',
  'top-rate': 'Series mejor calificadas',
};

@Component({
  selector: 'app-tv-grid-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MediaCardComponent,
    InfiniteScrollDirective,
    BackToTopComponent,
    EmptyStateComponent,
    SkeletonComponent,
  ],
  templateUrl: './tv-grid.page.html',
  styleUrl: './tv-grid.page.scss',
})
export class TvGridPage {
  private readonly getPopular = inject(GetPopularTv);
  private readonly getAiringToday = inject(GetAiringTodayTv);
  private readonly getTopRated = inject(GetTopRatedTv);

  readonly category = input.required<string>();

  readonly feed = new PagedFeed<MediaSummary>((page) => this.load(page), inject(DestroyRef), {
    filter: isBrowsable,
    key: (item) => `${item.type}:${item.id}`,
  });

  readonly title = computed(() => TITLES[this.category()] ?? 'Series');

  constructor() {
    effect(() => {
      this.category();
      untracked(() => this.feed.reset());
    });
  }

  private load(page: number) {
    switch (this.category()) {
      case 'airing-today':
        return this.getAiringToday.execute(page);
      case 'top-rate':
        return this.getTopRated.execute(page);
      default:
        return this.getPopular.execute(page);
    }
  }
}
