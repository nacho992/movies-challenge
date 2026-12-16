import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

import { I18nService } from '../../../../application/i18n/i18n.service';
import type { MediaSummary } from '../../../../domain/models/media.model';
import { PagedFeed } from '../../util/paged-feed';
import { BackToTopComponent } from '../back-to-top/back-to-top.component';
import { EmptyStateComponent } from '../empty-state/empty-state.component';
import { InfiniteScrollDirective } from '../infinite-scroll/infinite-scroll.directive';
import { MediaCardComponent } from '../media-card/media-card.component';
import { SkeletonComponent } from '../skeleton/skeleton.component';

/**
 * Shared catalog page structure: head row, media grid, loading skeletons,
 * error/empty states and the infinite-scroll sentinel. The host page owns the
 * `PagedFeed` (creation, category switch and reset) and passes it in.
 */
@Component({
  selector: 'app-catalog-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MediaCardComponent,
    InfiniteScrollDirective,
    BackToTopComponent,
    EmptyStateComponent,
    SkeletonComponent,
  ],
  templateUrl: './catalog-grid.component.html',
  styleUrl: './catalog-grid.component.scss',
})
export class CatalogGridComponent {
  protected readonly i18n = inject(I18nService);

  /** Heading shown in the head row. */
  readonly title = input.required<string>();

  /** Incremental list driving the grid; the host owns its lifecycle. */
  readonly feed = input.required<PagedFeed<MediaSummary>>();
}
