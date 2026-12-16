import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';

import { I18nService } from '../../../../application/i18n/i18n.service';

@Component({
  selector: 'app-rating-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe],
  template: `
    <span
      class="rating-badge"
      role="img"
      [attr.aria-label]="i18n.t('rating.aria', { value: clamped() })"
      [style.--value]="clamped()"
      [style.--color]="color()"
    >
      <span class="rating-badge__value">{{ clamped() | number: '1.0-1' }}</span>
    </span>
  `,
  styles: [
    `
      .rating-badge {
        --value: 0;
        --color: #ffd43b;
        position: relative;
        display: grid;
        place-items: center;
        width: 2.5rem;
        height: 2.5rem;
        border-radius: 50%;
        background: conic-gradient(
          var(--color) calc(var(--value) * 10%),
          rgba(255, 255, 255, 0.16) 0
        );
        font-variant-numeric: tabular-nums;
      }

      .rating-badge::before {
        content: '';
        position: absolute;
        inset: 3px;
        border-radius: 50%;
        background: var(--color-surface);
      }

      .rating-badge__value {
        position: relative;
        font-size: 0.72rem;
        font-weight: 700;
        color: var(--color-text);
      }
    `,
  ],
})
export class RatingBadgeComponent {
  protected readonly i18n = inject(I18nService);
  readonly value = input.required<number>();

  readonly clamped = computed(() => Math.max(0, Math.min(10, this.value())));

  readonly color = computed(() => {
    const value = this.clamped();
    if (value < 5) {
      return 'var(--color-danger)';
    }
    if (value < 7) {
      return 'var(--color-warning)';
    }
    return 'var(--color-success)';
  });
}
