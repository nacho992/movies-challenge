import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { I18nService } from '../../../application/i18n/i18n.service';
import { ToastService } from './toast.service';

@Component({
  selector: 'app-toast-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toast-stack" role="status" aria-live="polite">
      @for (toast of toasts(); track toast.id) {
        <div class="toast" [class.toast--error]="toast.kind === 'error'">
          <span>{{ toast.message }}</span>
          <button
            type="button"
            class="toast__close"
            (click)="dismiss(toast.id)"
            [attr.aria-label]="i18n.t('toast.close')"
          >
            ✕
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  private readonly service = inject(ToastService);
  protected readonly i18n = inject(I18nService);

  protected readonly toasts = this.service.toasts;

  protected dismiss(id: number): void {
    this.service.dismiss(id);
  }
}
