import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';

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
    adult: false,
    ...overrides,
  };
}

function render(overrides: Partial<MediaSummary> = {}) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(MediaCardComponent);
  fixture.componentRef.setInput('media', media(overrides));
  return fixture;
}

describe('MediaCardComponent', () => {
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

  it('applies the slide variant class only when requested', () => {
    const fixture = render();
    fixture.detectChanges();

    const card = fixture.nativeElement.querySelector('.media-card');
    expect(card.classList).not.toContain('media-card--slide');

    fixture.componentRef.setInput('variant', 'slide');
    fixture.detectChanges();

    expect(card.classList).toContain('media-card--slide');
  });
});
