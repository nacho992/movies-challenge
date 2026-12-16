import { Dialog } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { GetTrending } from '../../../application/use-cases/media.use-cases';
import {
  GetPopularMovies,
  GetUpcomingMovies,
} from '../../../application/use-cases/movie.use-cases';
import { GetPopularTv } from '../../../application/use-cases/tv.use-cases';
import { GetVideos } from '../../../application/use-cases/media.use-cases';
import type { MediaSummary, Paged } from '../../../domain/models/media.model';
import { ToastService } from '../../core/toast/toast.service';
import { HomePage } from './home.page';

function mediaItem(overrides: Partial<MediaSummary> = {}): MediaSummary {
  return {
    id: 1,
    type: 'movie',
    title: 'Movie',
    originalTitle: 'Movie',
    overview: 'A synopsis.',
    posterPath: 'https://media.trakt.tv/poster.jpg',
    backdropPath: 'https://media.trakt.tv/backdrop.jpg',
    releaseDate: '2024-01-01',
    voteAverage: 8,
    voteCount: 100,
    popularity: 0,
    genreIds: [],
    originalLanguage: 'en',
    originCountry: ['US'],
    adult: false,
    ...overrides,
  };
}

const page = (items: readonly MediaSummary[]): Paged<MediaSummary> => ({
  page: 1,
  totalPages: 1,
  totalResults: items.length,
  items,
});

describe('HomePage', () => {
  async function render(options: {
    popularMovies?: readonly MediaSummary[];
    popularTv?: readonly MediaSummary[];
    upcoming?: readonly MediaSummary[];
    trending?: readonly MediaSummary[];
  }) {
    const getPopularMovies = vi.fn(() => of(page(options.popularMovies ?? [])));
    const getPopularTv = vi.fn(() => of(page(options.popularTv ?? [])));
    const getUpcoming = vi.fn(() => of(page(options.upcoming ?? [])));
    const getTrending = vi.fn(() => of(page(options.trending ?? [])));

    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [
        provideRouter([]),
        { provide: GetPopularMovies, useValue: { execute: getPopularMovies } },
        { provide: GetPopularTv, useValue: { execute: getPopularTv } },
        { provide: GetUpcomingMovies, useValue: { execute: getUpcoming } },
        { provide: GetTrending, useValue: { execute: getTrending } },
        { provide: GetVideos, useValue: { execute: () => of([]) } },
        { provide: Dialog, useValue: { open: vi.fn() } },
        { provide: ToastService, useValue: { show: vi.fn(), error: vi.fn() } },
      ],
    });

    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, getPopularMovies, getPopularTv, getUpcoming, getTrending };
  }

  it('loads the hero from popular movies instead of now playing', async () => {
    const hero = mediaItem({ id: 7, title: 'Hero Movie' });
    const { fixture, getPopularMovies } = await render({ popularMovies: [hero] });

    expect(getPopularMovies).toHaveBeenCalledWith(1);
    const title = fixture.nativeElement.querySelector('.hero__title') as HTMLElement | null;
    expect(title?.textContent?.trim()).toBe('Hero Movie');
  });

  it('mixes popular movies and series in the hero', async () => {
    const movie = mediaItem({ id: 1, title: 'Hero Movie' });
    const show = mediaItem({ id: 2, type: 'tv', title: 'Hero Show' });
    const { fixture } = await render({ popularMovies: [movie], popularTv: [show] });

    const titles = Array.from<HTMLElement>(
      fixture.nativeElement.querySelectorAll('.hero__title'),
    ).map((element) => element.textContent?.trim());
    expect(titles).toEqual(['Hero Movie']);
    const meta = fixture.nativeElement.querySelector('.hero__meta')?.textContent ?? '';
    expect(meta).toContain('Película');
  });

  it('loads and renders Próximos estrenos from the upcoming use case', async () => {
    const upcoming = [mediaItem({ id: 30, title: 'Upcoming One' })];
    const { fixture, getUpcoming } = await render({ upcoming });

    expect(getUpcoming).toHaveBeenCalledWith(1);
    expect(fixture.nativeElement.textContent).toContain('Próximos estrenos');
    expect(fixture.nativeElement.textContent).toContain('Upcoming One');
  });

  it('filters tendencias by genre chip', async () => {
    const items = [
      mediaItem({ id: 40, title: 'Sci Fi Hit', genreSlugs: ['science-fiction'] }),
      mediaItem({ id: 41, title: 'Drama Hit', genreSlugs: ['drama'] }),
    ];
    const { fixture } = await render({ trending: items });
    fixture.detectChanges();

    const chips = Array.from<HTMLButtonElement>(
      fixture.nativeElement.querySelectorAll('.home-genre'),
    );
    expect(chips.map((chip) => chip.textContent?.trim())).toContain('Ciencia ficción');
    expect(chips[0]?.textContent?.trim()).toBe('Todos los géneros');
    const sciFiChip = chips.find((chip) => chip.textContent?.includes('Ciencia ficción'))!;
    sciFiChip.click();
    fixture.detectChanges();

    const cards = Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('.media-card'));
    expect(cards.some((card) => card.textContent?.includes('Sci Fi Hit'))).toBe(true);
    expect(cards.some((card) => card.textContent?.includes('Drama Hit'))).toBe(false);
  });

  it('shows only trailer-bearing movie trending items in Últimos avances, capped at 8', async () => {
    const eligible = Array.from({ length: 10 }, (_, index) =>
      mediaItem({
        id: 100 + index,
        title: `Trailer Movie ${index + 1}`,
        trailerUrl: `https://www.youtube.com/watch?v=trailer${index + 10}`,
      }),
    );
    const trending = [
      ...eligible,
      mediaItem({ id: 2, title: 'No Trailer' }),
      mediaItem({
        id: 3,
        type: 'tv',
        title: 'TV Trailer',
        trailerUrl: 'https://www.youtube.com/watch?v=tvtrailer1',
      }),
      mediaItem({
        id: 4,
        title: 'No Synopsis',
        overview: '',
        trailerUrl: 'https://www.youtube.com/watch?v=nosynopsis1',
      }),
    ];

    const { fixture } = await render({ trending });

    const titles = Array.from<HTMLElement>(
      fixture.nativeElement.querySelectorAll('.video-card__title'),
    ).map((element) => element.textContent?.trim());

    expect(titles).toEqual(eligible.slice(0, 8).map((item) => item.title));
  });
});
