import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { I18nService } from '../../../../application/i18n/i18n.service';
import {
  NATIVE_TRANSLATOR,
  TRANSLATION_TIMEOUT_MS,
  TRANSLATION_WORKER_FACTORY,
  type NativeTranslatorApi,
} from '../../../../application/i18n/translation.service';
import { TranslateDirective } from './translate.directive';

@Component({
  imports: [TranslateDirective],
  template: `
    <span class="first" [appTranslate]="text()" #firstT="appTranslate">{{
      firstT.translated()
    }}</span>
    <span class="second" [appTranslate]="text()" #secondT="appTranslate">{{
      secondT.translated()
    }}</span>
  `,
})
class HostComponent {
  readonly text = signal('The movie');
}

async function flushMicrotasks(): Promise<void> {
  for (let index = 0; index < 12; index++) {
    await Promise.resolve();
  }
}

function deferredNative() {
  let resolveTranslation: ((value: string) => void) | null = null;
  const translate = vi.fn(
    () =>
      new Promise<string>((resolve) => {
        resolveTranslation = resolve;
      }),
  );
  const api: NativeTranslatorApi = {
    availability: vi.fn(async () => 'available' as const),
    create: vi.fn(async () => ({ translate })),
  };
  return {
    api,
    translate,
    resolve: (value: string) => resolveTranslation?.(value),
  };
}

function setup(native?: NativeTranslatorApi) {
  TestBed.configureTestingModule({
    imports: [HostComponent],
    providers: [
      { provide: NATIVE_TRANSLATOR, useValue: native },
      {
        provide: TRANSLATION_WORKER_FACTORY,
        useValue: () => {
          throw new Error('worker disabled in unit tests');
        },
      },
      { provide: TRANSLATION_TIMEOUT_MS, useValue: 1_000 },
    ],
  });
  const fixture = TestBed.createComponent(HostComponent);
  const i18n = TestBed.inject(I18nService);
  const element = fixture.nativeElement as HTMLElement;
  const text = (selector: string) => element.querySelector(selector)?.textContent?.trim() ?? '';
  return { fixture, i18n, text };
}

describe('TranslateDirective', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
  });

  it('shows the original text in English without requesting a translation', async () => {
    const native = deferredNative();
    const { fixture, i18n, text } = setup(native.api);
    i18n.setLanguage('en');

    fixture.detectChanges();
    await flushMicrotasks();
    fixture.detectChanges();

    expect(text('.first')).toBe('The movie');
    expect(text('.second')).toBe('The movie');
    expect(native.translate).not.toHaveBeenCalled();
    expect(native.api.availability).not.toHaveBeenCalled();
  });

  it('shows the original first in Spanish, then re-renders the translation and dedupes calls', async () => {
    const native = deferredNative();
    const { fixture, i18n, text } = setup(native.api);
    i18n.setLanguage('es');

    fixture.detectChanges();
    expect(text('.first')).toBe('The movie');

    await flushMicrotasks();
    fixture.detectChanges();
    expect(native.translate).toHaveBeenCalledTimes(1);
    expect(native.translate).toHaveBeenCalledWith('The movie');
    expect(text('.first')).toBe('The movie');
    const first = (fixture.nativeElement as HTMLElement).querySelector('.first');
    expect(first?.classList.contains('is-translating')).toBe(true);
    expect(first?.getAttribute('aria-busy')).toBe('true');

    native.resolve('La película');
    await flushMicrotasks();
    fixture.detectChanges();

    expect(text('.first')).toBe('La película');
    expect(text('.second')).toBe('La película');
    expect(first?.classList.contains('is-translating')).toBe(false);
    expect(first?.getAttribute('aria-busy')).toBeNull();
  });

  it('updates visible text when switching languages and reuses the cached translation', async () => {
    const native = deferredNative();
    const { fixture, i18n, text } = setup(native.api);
    i18n.setLanguage('es');

    fixture.detectChanges();
    await flushMicrotasks();
    native.resolve('La película');
    await flushMicrotasks();
    fixture.detectChanges();
    expect(text('.first')).toBe('La película');

    i18n.setLanguage('en');
    fixture.detectChanges();
    expect(text('.first')).toBe('The movie');
    expect(text('.second')).toBe('The movie');

    i18n.setLanguage('es');
    fixture.detectChanges();
    expect(text('.first')).toBe('La película');
    expect(text('.second')).toBe('La película');
    expect(native.translate).toHaveBeenCalledTimes(1);
  });

  it('keeps the original text when translation fails', async () => {
    const translate = vi.fn(async () => {
      throw new Error('engine failed');
    });
    const api: NativeTranslatorApi = {
      availability: vi.fn(async () => 'available' as const),
      create: vi.fn(async () => ({ translate })),
    };
    const { fixture, i18n, text } = setup(api);
    i18n.setLanguage('es');

    fixture.detectChanges();
    await flushMicrotasks();
    fixture.detectChanges();

    expect(text('.first')).toBe('The movie');
    expect(text('.second')).toBe('The movie');
    expect(translate).toHaveBeenCalledTimes(1);
  });

  it('keeps the original text when the engine returns an empty translation', async () => {
    const translate = vi.fn(async () => '');
    const api: NativeTranslatorApi = {
      availability: vi.fn(async () => 'available' as const),
      create: vi.fn(async () => ({ translate })),
    };
    const { fixture, i18n, text } = setup(api);
    i18n.setLanguage('es');

    fixture.detectChanges();
    await flushMicrotasks();
    fixture.detectChanges();

    expect(text('.first')).toBe('The movie');
    expect(text('.second')).toBe('The movie');
    expect(translate).toHaveBeenCalledTimes(1);
  });
});
