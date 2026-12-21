import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { I18nService } from '../../../../application/i18n/i18n.service';
import {
  NATIVE_TRANSLATOR,
  TRANSLATION_TIMEOUT_MS,
  TRANSLATION_WORKER_FACTORY,
  type NativeTranslatorApi,
} from '../../../../application/i18n/translation.service';
import type { MediaSummary } from '../../../../domain/models/media.model';
import { MediaCardComponent } from './media-card.component';

function media(overrides: Partial<MediaSummary> = {}): MediaSummary {
  return {
    id: 42,
    type: 'movie',
    title: 'Interestelar',
    originalTitle: 'Interstellar',
    overview: 'Una odisea espacial.',
    posterPath: '/poster.jpg',
    backdropPath: '/backdrop.jpg',
    releaseDate: '2014-11-07',
    voteAverage: 8.4,
    voteCount: 34_000,
    popularity: 100,
    genreIds: [878],
    originalLanguage: 'en',
    originCountry: [],
    adult: false,
    ...overrides,
  };
}

async function flushMicrotasks(): Promise<void> {
  for (let index = 0; index < 12; index++) {
    await Promise.resolve();
  }
}

function render(overrides: Partial<MediaSummary> = {}, native?: NativeTranslatorApi) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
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
  const fixture = TestBed.createComponent(MediaCardComponent);
  fixture.componentRef.setInput('media', media(overrides));
  return fixture;
}

describe('MediaCardComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('renders title, year and rating for a movie, linking to its details', () => {
    const fixture = render();
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    const link = element.querySelector('a.media-card__link') as HTMLAnchorElement | null;

    expect(element.querySelector('.media-card__title')?.textContent?.trim()).toBe('Interestelar');
    expect(element.querySelector('.media-card__meta')?.textContent).toContain('2014');
    expect(element.textContent).toContain('8.4');
    expect(link?.getAttribute('aria-label')).toBe('Interestelar');
    expect(link?.getAttribute('href')).toBe('/movies-details/42');
  });

  it('links series to the series details route and labels the meta', () => {
    const fixture = render({ type: 'tv', releaseDate: '2019-02-15' });
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector(
      'a.media-card__link',
    ) as HTMLAnchorElement | null;
    const meta = fixture.nativeElement.querySelector('.media-card__meta');

    expect(link?.getAttribute('href')).toBe('/series-details/42');
    expect(meta?.textContent).toContain('Serie');
  });

  it('hides the meta line when there is no release date', () => {
    const fixture = render({ releaseDate: null });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.media-card__meta')).toBeNull();
  });

  it('falls back to the backdrop and then the not-found image when artwork is missing', () => {
    const fixture = render({ posterPath: null });
    fixture.detectChanges();

    const backdropCard = fixture.nativeElement.querySelector('img') as HTMLImageElement | null;
    expect(backdropCard?.getAttribute('src')).toBe('https://image.tmdb.org/t/p/w500/backdrop.jpg');

    fixture.componentRef.setInput('media', media({ posterPath: null, backdropPath: null }));
    fixture.detectChanges();

    const fallbackCard = fixture.nativeElement.querySelector('img') as HTMLImageElement | null;
    expect(fallbackCard?.getAttribute('src')).toBe('assets/img-notFound.jpg');
  });

  it('keeps movie titles in cards untranslated even in Spanish', async () => {
    const translate = vi.fn(async (text: string) => `ES:${text}`);
    const native: NativeTranslatorApi = {
      availability: vi.fn(async () => 'available' as const),
      create: vi.fn(async () => ({ translate })),
    };
    const fixture = render({ title: 'Interstellar' }, native);
    TestBed.inject(I18nService).setLanguage('es');

    fixture.detectChanges();
    await flushMicrotasks();
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    const link = element.querySelector('a.media-card__link');
    const image = element.querySelector('img');
    expect(element.querySelector('.media-card__title')?.textContent?.trim()).toBe('Interstellar');
    expect(link?.getAttribute('aria-label')).toBe('Interstellar');
    expect(image?.getAttribute('alt')).toBe('Interstellar');
    expect(translate).not.toHaveBeenCalled();
  });

  it('applies the slide variant class only when requested', () => {
    const fixture = render();
    fixture.detectChanges();

    const card = fixture.nativeElement.querySelector('.media-card');
    expect(card.classList).not.toContain('media-card--slide');

    fixture.componentRef.setInput('variant', 'slide');
    fixture.detectChanges();

    expect(card.classList).toContain('media-card--slide');
  });

  it('renders the ranking numeral to the left of the poster, outside its clip', () => {
    const fixture = render();
    fixture.componentRef.setInput('rank', 3);
    fixture.detectChanges();

    const card = fixture.nativeElement.querySelector('.media-card');
    const rank = fixture.nativeElement.querySelector('.media-card__rank');
    expect(card.classList).toContain('media-card--ranked');
    expect(rank?.textContent?.trim()).toBe('3');
    expect(rank.classList).not.toContain('media-card__rank--double');
    expect(fixture.nativeElement.querySelector('.media-card__art .media-card__rank')).toBe(rank);
    expect(fixture.nativeElement.querySelector('.media-card__poster .media-card__rank')).toBeNull();

    fixture.componentRef.setInput('rank', 10);
    fixture.detectChanges();
    expect(rank?.classList).toContain('media-card__rank--double');
  });
});
