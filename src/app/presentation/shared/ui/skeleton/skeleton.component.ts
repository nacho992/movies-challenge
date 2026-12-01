import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (item of items(); track item) {
      <div class="skeleton" [class.skeleton--card]="variant() === 'card'"></div>
    }
  `,
  styles: [
    `
      /* Let the skeleton placeholders participate in the parent grid. */
      :host {
        display: contents;
      }
    `,
  ],
})
export class SkeletonComponent {
  readonly count = input(6);
  readonly variant = input<'card' | 'block'>('card');

  readonly items = computed(() => Array.from({ length: this.count() }, (_, index) => index));
}
