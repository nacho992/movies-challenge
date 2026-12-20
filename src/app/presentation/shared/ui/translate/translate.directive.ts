import { Directive, input } from '@angular/core';

import { injectUiTranslation } from '../../../../application/i18n/ui-translation';
import type { TranslationSourceLanguage } from '../../../../application/i18n/translation.worker.protocol';

/**
 * Exposes an English-first translated signal for dynamic Trakt metadata.
 * Attach it to any element and consume the exported `translated` signal:
 *
 * <h3 [appTranslate]="media().title" #title="appTranslate">{{ title.translated() }}</h3>
 */
@Directive({
  selector: '[appTranslate]',
  exportAs: 'appTranslate',
  host: {
    '[class.is-translating]': 'translating()',
    '[attr.aria-busy]': 'translating() ? "true" : null',
  },
})
export class TranslateDirective {
  readonly appTranslate = input.required<string>();
  readonly appTranslateFrom = input<TranslationSourceLanguage>('en');
  readonly appTranslateEnabled = input(true);

  private readonly translateText = injectUiTranslation();
  readonly translated = this.translateText(
    () => this.appTranslate(),
    () => this.appTranslateFrom(),
    () => this.appTranslateEnabled(),
  );
  readonly translating = this.translated.pending;
}
