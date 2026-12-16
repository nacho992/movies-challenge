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
import { GetPopularTv, GetTrendingTv } from '../../../application/use-cases/tv.use-cases';
import type { MediaSummary } from '../../../domain/models/media.model';
import { CatalogGridComponent } from '../../shared/ui/catalog-grid/catalog-grid.component';
import { isBrowsable } from '../../shared/util/media-quality';
import { PagedFeed } from '../../shared/util/paged-feed';

const TITLE_KEYS: Record<string, TranslationKey> = {
  popular: 'tvGrid.popular',
  trending: 'tvGrid.trending',
};

@Component({
  selector: 'app-tv-grid-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CatalogGridComponent],
  templateUrl: './tv-grid.page.html',
  styleUrl: './tv-grid.page.scss',
})
export class TvGridPage {
  private readonly getPopular = inject(GetPopularTv);
  private readonly getTrending = inject(GetTrendingTv);
  private readonly router = inject(Router);
  protected readonly i18n = inject(I18nService);

  readonly category = input.required<string>();

  readonly feed = new PagedFeed<MediaSummary>((page) => this.load(page), inject(DestroyRef), {
    filter: isBrowsable,
    key: (item) => `${item.type}:${item.id}`,
    errorMessage: () => this.i18n.t('errors.loadContent'),
  });

  readonly title = computed(() => this.i18n.t(TITLE_KEYS[this.category()] ?? 'tvGrid.fallback'));

  constructor() {
    effect(() => {
      if (!(this.category() in TITLE_KEYS)) {
        untracked(() => void this.router.navigate(['/tv-series/popular'], { replaceUrl: true }));
        return;
      }
      untracked(() => this.feed.reset());
    });
  }

  private load(page: number) {
    return this.category() === 'trending'
      ? this.getTrending.execute(page)
      : this.getPopular.execute(page);
  }
}
