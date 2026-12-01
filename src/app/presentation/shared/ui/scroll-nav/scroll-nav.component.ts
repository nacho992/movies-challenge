import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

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
        [attr.aria-label]="previousLabel()"
        (click)="previous.emit()"
      >
        ←
      </button>
      <button
        type="button"
        class="btn btn--outline btn--icon"
        [disabled]="nextDisabled()"
        [attr.aria-label]="nextLabel()"
        (click)="next.emit()"
      >
        →
      </button>
    </div>
  `,
  styleUrl: './scroll-nav.component.scss',
})
export class ScrollNavComponent {
  readonly previousDisabled = input(false);
  readonly nextDisabled = input(false);
  readonly previousLabel = input('Ver anteriores');
  readonly nextLabel = input('Ver siguientes');

  readonly previous = output<void>();
  readonly next = output<void>();
}
