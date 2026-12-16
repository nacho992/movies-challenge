import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  I18nService,
  dictionaries,
  en,
  es,
} from './i18n.service';

describe('I18nService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('defaults to Spanish when no language is stored', () => {
    const service = TestBed.inject(I18nService);

    expect(DEFAULT_LANGUAGE).toBe('es');
    expect(service.language()).toBe('es');
    expect(service.t('nav.movies')).toBe('Películas');
  });

  it('switches language at runtime and translates fixed copy', () => {
    const service = TestBed.inject(I18nService);

    service.setLanguage('en');

    expect(service.language()).toBe('en');
    expect(service.t('nav.movies')).toBe('Movies');
    expect(service.t('details.tabReviews')).toBe('Reviews');

    service.setLanguage('es');

    expect(service.language()).toBe('es');
    expect(service.t('nav.movies')).toBe('Películas');
    expect(service.t('details.tabReviews')).toBe('Comentarios');
  });

  it('toggles between Spanish and English', () => {
    const service = TestBed.inject(I18nService);

    service.toggleLanguage();
    expect(service.language()).toBe('en');

    service.toggleLanguage();
    expect(service.language()).toBe('es');
  });

  it('persists the selected language in localStorage and restores it on start', () => {
    const first = TestBed.inject(I18nService);

    first.setLanguage('en');

    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');

    TestBed.resetTestingModule();
    const restored = TestBed.inject(I18nService);

    expect(restored.language()).toBe('en');
    expect(restored.t('home.popular')).toBe('Most popular');
  });

  it('ignores unsupported persisted values', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'fr');

    const service = TestBed.inject(I18nService);

    expect(service.language()).toBe('es');
  });

  it('interpolates named parameters', () => {
    const service = TestBed.inject(I18nService);

    expect(service.t('nav.searchCta', { query: 'dune' })).toBe('Buscar “dune”');

    service.setLanguage('en');
    expect(service.t('hero.viewTitle', { title: 'Dune' })).toBe('View Dune');
    expect(service.t('summary.basedOn', { count: 4 })).toBe('based on 4 reviews');
  });
});

describe('i18n dictionaries', () => {
  it('covers every English key in Spanish and vice versa', () => {
    const englishKeys = Object.keys(en).sort();
    const spanishKeys = Object.keys(es).sort();

    expect(spanishKeys).toEqual(englishKeys);
    expect(Object.keys(dictionaries.en).sort()).toEqual(englishKeys);
    expect(Object.keys(dictionaries.es).sort()).toEqual(englishKeys);
  });

  it('includes the translator preparing indicator copy in both languages', () => {
    expect(en['translation.preparing']).toBe('Preparing translator...');
    expect(es['translation.preparing']).toBe('Preparando traductor...');
    expect(en['translation.preparingProgress']).toBe('Preparing translator... {percent}%');
    expect(es['translation.preparingProgress']).toBe('Preparando traductor... {percent}%');
    expect(en['translation.translating']).toBe('Translating...');
    expect(es['translation.translating']).toBe('Traduciendo...');
    expect(en['toast.aiTranslations']).toBe('Translations are automatic with AI.');
    expect(es['toast.aiTranslations']).toBe('Las traducciones son automáticas con IA.');
  });

  it('has non-empty values and matching interpolation placeholders for every key', () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      const english = en[key];
      const spanish = es[key];

      expect(english.trim(), `${key} (en)`).not.toBe('');
      expect(spanish.trim(), `${key} (es)`).not.toBe('');

      const placeholders = (value: string) => [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      expect(placeholders(spanish).sort(), `${key} placeholders`).toEqual(
        placeholders(english).sort(),
      );
    }
  });
});
