import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';

import type { MediaSummary } from '../../../../domain/models/media.model';
import { SlidesRowComponent } from './slides-row.component';

function media(id: number, overrides: Partial<MediaSummary> = {}): MediaSummary {
  return {
    id,
    type: 'movie',
    title: `Película ${id}`,
    originalTitle: `Movie ${id}`,
    overview: 'Sinopsis.',
    posterPath: `/poster-${id}.jpg`,
    backdropPath: null,
    releaseDate: '2024-01-01',
    voteAverage: 7,
    voteCount: 100,
    popularity: 10,
    genreIds: [],
    originalLanguage: 'en',
    originCountry: [],
    adult: false,
    ...overrides,
  };
}

function render(items: readonly MediaSummary[], loading = false) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(SlidesRowComponent);
  fixture.componentRef.setInput('items', items);
  fixture.componentRef.setInput('loading', loading);
  return fixture;
}

describe('SlidesRowComponent', () => {
  it('renders one slide card per item', () => {
    const fixture = render([media(1), media(2, { type: 'tv' }), media(3)]);
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;

    expect(element.querySelectorAll('app-media-card')).toHaveLength(3);
    expect(element.querySelectorAll('.media-card--slide')).toHaveLength(3);
    expect(element.textContent).toContain('Película 1');
    expect(element.textContent).toContain('Película 3');
  });

  it('shows skeleton placeholders while loading instead of cards', () => {
    const fixture = render([media(1)], true);
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;

    expect(element.querySelectorAll('.skeleton--card')).toHaveLength(6);
    expect(element.querySelector('app-media-card')).toBeNull();
  });

  it('explains the empty state when there are no items and it is not loading', () => {
    const fixture = render([]);
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;

    expect(element.querySelector('app-horizontal-scroller')).toBeNull();
    expect(element.querySelector('app-media-card')).toBeNull();
    expect(element.querySelector('.slides-row__empty')?.textContent).toContain(
      'No hay títulos disponibles por ahora.',
    );
  });
});
