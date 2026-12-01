import { ChangeDetectionStrategy, Component } from '@angular/core';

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
            <p class="footer__copy">Datos de películas y series por TMDB.</p>
          </div>
        </div>

        <nav class="footer__links" aria-label="Enlaces externos">
          <a href="https://developers.themoviedb.org/" target="_blank" rel="noopener noreferrer">
            Documentación de TMDB
          </a>
          <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer">
            themoviedb.org
          </a>
        </nav>

        <p class="footer__legal">© {{ year }} Movies Challenge</p>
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
  protected readonly year = new Date().getFullYear();
}
