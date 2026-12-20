import { computed, effect, inject, type Signal } from '@angular/core';

import { I18nService } from './i18n.service';
import { TranslationService } from './translation.service';
import type { TranslationSourceLanguage } from './translation.worker.protocol';

export type TranslationSource = Signal<string> | (() => string);

/** Translated text signal with its per-text pending state for inline UI indicators. */
export interface UiTranslationSignal extends Signal<string> {
  readonly pending: Signal<boolean>;
}

/**
 * Creates a reactive English-first translation signal factory.
 *
 * The returned signal immediately exposes the source text (or a cached
 * translation), and requests the active-language translation in the background
 * when needed. Translation failures keep the original source text. `pending`
 * reports whether this exact text is being translated for the active UI language.
 */
export function injectUiTranslation(): (
  source: TranslationSource,
  from?: TranslationSourceLanguage | (() => TranslationSourceLanguage),
  enabled?: () => boolean,
) => UiTranslationSignal {
  const translation = inject(TranslationService);
  const i18n = inject(I18nService);

  return (source, from = 'en', enabled) => {
    const read = () => source();
    const readFrom = (): TranslationSourceLanguage => (typeof from === 'function' ? from() : from);
    const readEnabled = () => (enabled ? enabled() : true);

    const pending = computed(() => {
      if (!readEnabled()) {
        return false;
      }
      const text = read();
      const fromLanguage = readFrom();
      return translation.isPending(text, fromLanguage, i18n.language());
    });

    const translated = computed(() => {
      const text = read();
      const fromLanguage = readFrom();
      if (!readEnabled()) {
        return text;
      }
      // Re-evaluate whenever a new translation is cached.
      translation.revision();
      const cached = translation.peekForUi(text, fromLanguage);
      return cached ?? text;
    });

    effect(() => {
      if (!readEnabled()) {
        return;
      }
      const text = read();
      const fromLanguage = readFrom();
      const to = i18n.language();
      if (!text || !text.trim()) {
        return;
      }
      if (fromLanguage !== 'auto' && to === fromLanguage) {
        return;
      }
      if (translation.peek(text, fromLanguage, to) !== undefined) {
        return;
      }
      void translation.translate(text, fromLanguage, to);
    });

    return Object.assign(translated, { pending }) as UiTranslationSignal;
  };
}
