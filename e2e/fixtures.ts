import { test as base, expect } from '@playwright/test';

/**
 * Deterministic native Translator stub: no model downloads or network requests.
 * Individual specs can populate `globalThis.__fakeTranslationMap` via
 * `page.addInitScript` to assert translated UI text.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      const scope = globalThis as typeof globalThis & {
        Translator?: {
          availability: (options: {
            sourceLanguage: string;
            targetLanguage: string;
          }) => Promise<string>;
          create: (options: {
            sourceLanguage: string;
            targetLanguage: string;
          }) => Promise<{ translate: (text: string) => Promise<string>; destroy: () => void }>;
        };
        __fakeTranslationMap?: Record<string, string>;
      };

      scope.__fakeTranslationMap ??= {};
      scope.Translator = {
        availability: async () => 'available',
        create: async () => ({
          translate: async (text: string) => scope.__fakeTranslationMap?.[text] ?? text,
          destroy: () => {},
        }),
      };
    });

    await use(page);
  },
});

export { expect };
