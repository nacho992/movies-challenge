import { Location } from '@angular/common';
import { Dialog } from '@angular/cdk/dialog';
import { Overlay } from '@angular/cdk/overlay';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import type { MediaDetails, Video } from '../../../domain/models/media.model';
import { MediaDetailsViewComponent } from './media-details.component';

const trailer: Video = {
  id: 'v1',
  key: 'abc123',
  name: 'Official Trailer',
  site: 'YouTube',
  type: 'Trailer',
  official: true,
  language: 'es',
};

function details(overrides: Partial<MediaDetails> = {}): MediaDetails {
  return {
    id: 438631,
    type: 'movie',
    title: 'Dune',
    overview: 'Overview',
    posterPath: '/poster.jpg',
    backdropPath: '/backdrop.jpg',
    images: [],
    cast: [],
    videos: [trailer],
    voteAverage: 8.2,
    voteCount: 1234,
    genres: [],
    releaseDate: '2021-10-22',
    endDate: null,
    runtimeMinutes: 155,
    seasons: null,
    episodes: null,
    status: null,
    tagline: null,
    ...overrides,
  };
}

describe('MediaDetailsViewComponent trailers tab', () => {
  it('renders trailer cards with YouTube thumbnails and opens the trailer dialog', async () => {
    window.matchMedia =
      window.matchMedia ??
      ((() => ({
        matches: false,
        media: '',
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      })) as unknown as typeof window.matchMedia);
    const open = vi.fn();

    await TestBed.configureTestingModule({
      imports: [MediaDetailsViewComponent],
      providers: [
        { provide: Dialog, useValue: { open } },
        { provide: Location, useValue: { back: vi.fn() } },
        { provide: Overlay, useValue: { scrollStrategies: { block: () => null } } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(MediaDetailsViewComponent);
    fixture.componentRef.setInput('details', details());
    fixture.componentRef.setInput('videos', [trailer]);
    fixture.componentRef.setInput('tab', 'trailers');
    await fixture.whenStable();

    const card = fixture.nativeElement.querySelector('.video-card') as HTMLButtonElement | null;
    expect(card).toBeTruthy();
    expect(card!.querySelector('img')?.getAttribute('src')).toContain(
      'https://img.youtube.com/vi/abc123/hqdefault.jpg',
    );
    expect(card!.querySelector('.video-card__title')?.textContent?.trim()).toBe('Official Trailer');

    card!.click();
    expect(open).toHaveBeenCalledTimes(1);
    expect(open.mock.calls[0]?.[1]?.data).toBe(trailer);
  });
});
