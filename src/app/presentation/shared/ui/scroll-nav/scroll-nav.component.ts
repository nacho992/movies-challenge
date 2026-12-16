import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';

import { I18nService } from '../../../../application/i18n/i18n.service';

/** Presentational arrows for a horizontal scroller. */
@Component({
  selector: 'app-scroll-nav',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="scroll-nav">
      <button
        type="button"
        class="btn btn--outline btn--icon"
        [disabled]="previousDisabled()"
        [attr.aria-label]="previousLabel() ?? i18n.t('common.previous')"
        (click)="previous.emit()"
      >
        ←
      </button>
      <button
        type="button"
        class="btn btn--outline btn--icon"
        [disabled]="nextDisabled()"
        [attr.aria-label]="nextLabel() ?? i18n.t('common.next')"
        (click)="next.emit()"
      >
        →
      </button>
    </div>
  `,
  styleUrl: './scroll-nav.component.scss',
})
export class ScrollNavComponent {
  protected readonly i18n = inject(I18nService);
  readonly previousDisabled = input(false);
  readonly nextDisabled = input(false);
  readonly previousLabel = input<string | null>(null);
  readonly nextLabel = input<string | null>(null);

  readonly previous = output<void>();
  readonly next = output<void>();
}
