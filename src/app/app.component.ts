import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { I18nService } from './application/i18n/i18n.service';
import { TranslationService } from './application/i18n/translation.service';
import { FooterComponent } from './presentation/core/layout/footer/footer.component';
import { NavBarComponent } from './presentation/core/layout/nav-bar/nav-bar.component';
import { ToastContainerComponent } from './presentation/core/toast/toast-container.component';
import { TranslationIndicatorComponent } from './presentation/core/translation-indicator/translation-indicator.component';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet,
    NavBarComponent,
    FooterComponent,
    ToastContainerComponent,
    TranslationIndicatorComponent,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly translation = inject(TranslationService);
  protected readonly i18n = inject(I18nService);

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationStart),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.translation.cancelPending());

    effect(() => {
      const language = this.i18n.language();
      const title = this.i18n.t('meta.title');
      const description = this.i18n.t('meta.description');

      this.document.documentElement.lang = language;
      this.document.title = title;
      this.setMeta('name', 'description', description);
      this.setMeta('property', 'og:title', title);
      this.setMeta('property', 'og:description', description);
      this.setMeta('name', 'twitter:title', title);
      this.setMeta('name', 'twitter:description', description);
    });
  }

  private setMeta(attribute: 'name' | 'property', key: string, content: string): void {
    this.document.querySelector(`meta[${attribute}="${key}"]`)?.setAttribute('content', content);
  }
}
