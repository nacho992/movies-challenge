import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { I18nService } from '../../../../application/i18n/i18n.service';

@Component({
  selector: 'app-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="footer">
      <div class="footer__inner container">
        <div class="footer__brand">
          <span class="footer__logo" aria-hidden="true">M</span>
          <div>
            <p class="footer__title">Movies Challenge</p>
            <p class="footer__copy">{{ i18n.t('footer.copy') }}</p>
          </div>
        </div>

        <nav class="footer__links" [attr.aria-label]="i18n.t('footer.externalLinks')">
          <a href="https://trakt.docs.apiary.io/" target="_blank" rel="noopener noreferrer">
            {{ i18n.t('footer.traktDocs') }}
          </a>
          <a href="https://trakt.tv/" target="_blank" rel="noopener noreferrer"> trakt.tv </a>
        </nav>

        <div class="footer__legal">
          <p>{{ i18n.t('footer.traktNotice') }}</p>
          <p>{{ i18n.t('footer.legal', { year }) }}</p>
        </div>
      </div>
    </footer>
  `,
  styles: [
    `
      .footer {
        margin-top: var(--space-9);
        padding-block: var(--space-7);
        border-top: 1px solid var(--color-border);
        background: rgba(0, 0, 0, 0.18);
      }

      .footer__inner {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-5);
      }

      .footer__brand {
        display: flex;
        align-items: center;
        gap: var(--space-3);
      }

      .footer__logo {
        display: grid;
        place-items: center;
        width: 2.5rem;
        height: 2.5rem;
        border-radius: var(--radius-sm);
        background: var(--color-primary);
        color: var(--color-primary-contrast);
        font-weight: 700;
      }

      .footer__title {
        color: var(--color-text);
        font-weight: 600;
      }

      .footer__copy,
      .footer__legal {
        font-size: var(--font-size-xs);
        color: var(--color-text-dim);
      }

      .footer__links {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-4);
        font-size: var(--font-size-sm);
        color: var(--color-text-muted);
      }

      .footer__links a:hover {
        color: var(--color-primary);
      }
    `,
  ],
})
export class FooterComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly year = new Date().getFullYear();
}
