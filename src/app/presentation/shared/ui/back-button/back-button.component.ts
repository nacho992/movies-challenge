import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

/** Consistent back navigation for detail-like pages. */
@Component({
  selector: 'app-back-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="btn btn--outline" (click)="goBack()">
      <span aria-hidden="true">←</span>
      {{ label() }}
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
  readonly label = input('Regresar');

  private readonly location = inject(Location);

  goBack(): void {
    this.location.back();
  }
}
