import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

import { I18nService } from '../../../../application/i18n/i18n.service';

/** Consistent back navigation for detail-like pages. */
@Component({
  selector: 'app-back-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="btn btn--outline" (click)="goBack()">
      <span aria-hidden="true">←</span>
      {{ label() ?? i18n.t('common.back') }}
    </button>
  `,
  styles: [
    `
      :host {
        display: inline-block;
      }
    `,
  ],
})
export class BackButtonComponent {
  readonly label = input<string | null>(null);
  protected readonly i18n = inject(I18nService);

  private readonly location = inject(Location);

  goBack(): void {
    this.location.back();
  }
}
