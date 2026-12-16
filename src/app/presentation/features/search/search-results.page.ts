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
import { Location } from '@angular/common';
import { of } from 'rxjs';

import { I18nService } from '../../../application/i18n/i18n.service';
import { SearchMulti } from '../../../application/use-cases/search.use-cases';
import { emptyPage, type MediaSummary } from '../../../domain/models/media.model';
import { BackToTopComponent } from '../../shared/ui/back-to-top/back-to-top.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { InfiniteScrollDirective } from '../../shared/ui/infinite-scroll/infinite-scroll.directive';
import { MediaCardComponent } from '../../shared/ui/media-card/media-card.component';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { hasArtwork } from '../../shared/util/has-artwork';
import { PagedFeed } from '../../shared/util/paged-feed';

@Component({
  selector: 'app-search-results-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MediaCardComponent,
    InfiniteScrollDirective,
    BackToTopComponent,
    EmptyStateComponent,
    SkeletonComponent,
  ],
  templateUrl: './search-results.page.html',
  styleUrl: './search-results.page.scss',
})
export class SearchResultsPage {
  private readonly search = inject(SearchMulti);
  private readonly location = inject(Location);
  protected readonly i18n = inject(I18nService);

  readonly q = input('');

  readonly feed = new PagedFeed<MediaSummary>(
    (page) => {
      const query = this.q().trim();
      return query.length >= 2 ? this.search.execute(query, page) : of(emptyPage<MediaSummary>());
    },
    inject(DestroyRef),
    {
      filter: hasArtwork,
      key: (item) => `${item.type}:${item.id}`,
      errorMessage: () => this.i18n.t('errors.loadContent'),
    },
  );

  constructor() {
    effect(() => {
      this.q();
      untracked(() => this.feed.reset());
    });
  }

  /** Provider total count when known; the loaded count while the first page is missing it. */
  readonly totalResults = computed(() => this.feed.totalResults() || this.feed.items().length);

  goBack(): void {
    this.location.back();
  }
}
