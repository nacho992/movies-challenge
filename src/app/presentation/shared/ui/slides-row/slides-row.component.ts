import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

import { I18nService } from '../../../../application/i18n/i18n.service';

import type { MediaSummary } from '../../../../domain/models/media.model';
import { HorizontalScrollerComponent } from '../horizontal-scroller/horizontal-scroller.component';
import { MediaCardComponent } from '../media-card/media-card.component';

@Component({
  selector: 'app-slides-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MediaCardComponent, HorizontalScrollerComponent],
  templateUrl: './slides-row.component.html',
  styleUrl: './slides-row.component.scss',
})
export class SlidesRowComponent {
  protected readonly i18n = inject(I18nService);
  readonly items = input.required<readonly MediaSummary[]>();
  readonly loading = input(false);
  readonly ranked = input(false);

  protected readonly skeletons = [0, 1, 2, 3, 4, 5];
}
