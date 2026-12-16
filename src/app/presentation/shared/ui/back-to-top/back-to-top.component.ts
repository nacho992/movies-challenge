import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent } from 'rxjs';

import { I18nService } from '../../../../application/i18n/i18n.service';

@Component({
  selector: 'app-back-to-top',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'back-to-top',
  },
  template: `
    @if (visible()) {
      <button type="button" class="btn btn--primary btn--icon" (click)="scrollTop()">
        <span aria-hidden="true">↑</span>
        <span class="visually-hidden">{{ i18n.t('common.backToTop') }}</span>
      </button>
    }
  `,
  styles: [
    `
      :host {
        position: fixed;
        right: var(--space-4);
        bottom: var(--space-4);
        z-index: var(--z-header);
      }

      .btn {
        width: 2.75rem;
        height: 2.75rem;
        font-size: 1.1rem;
        box-shadow: var(--shadow-md);
      }
    `,
  ],
})
export class BackToTopComponent {
  protected readonly i18n = inject(I18nService);
  readonly visible = signal(false);

  constructor() {
    /* (window:scroll) host listeners are non-passive; a passive listener
     * cannot block the browser's scroll thread (S11). */
    fromEvent(window, 'scroll', { passive: true })
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.onScroll());
  }

  onScroll(): void {
    this.visible.set(window.scrollY > 600);
  }

  scrollTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
