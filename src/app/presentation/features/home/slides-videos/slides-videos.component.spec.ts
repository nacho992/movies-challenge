import { Dialog } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';

import { GetVideos } from '../../../../application/use-cases/media.use-cases';
import type { MediaSummary, Video } from '../../../../domain/models/media.model';
import { ToastService } from '../../../core/toast/toast.service';
import { SlidesVideosComponent } from './slides-videos.component';

function mediaItem(overrides: Partial<MediaSummary> = {}): MediaSummary {
  return {
    id: 1,
    type: 'movie',
    title: 'Test Movie',
    originalTitle: 'Test Movie',
    overview: 'Overview',
    posterPath: '/poster.jpg',
    backdropPath: '/backdrop.jpg',
    releaseDate: '2026-01-01',
    voteAverage: 7.5,
    voteCount: 100,
    popularity: 50,
    genreIds: [],
    originalLanguage: 'en',
    originCountry: [],
    adult: false,
    ...overrides,
  };
}

const video: Video = {
  id: 'v1',
  key: 'abc123',
  name: 'Official Trailer',
  site: 'YouTube',
  type: 'Trailer',
  official: true,
  language: 'es',
};

describe('SlidesVideosComponent', () => {
  let videos$: Subject<readonly Video[]>;
  let dialogOpen: MockInstance;
  let getVideosExecute: MockInstance;

  beforeEach(() => {
    videos$ = new Subject<readonly Video[]>();
    dialogOpen = vi.fn();
    getVideosExecute = vi.fn(() => videos$.asObservable());

    TestBed.configureTestingModule({
      imports: [SlidesVideosComponent],
      providers: [
        { provide: GetVideos, useValue: { execute: getVideosExecute } },
        { provide: Dialog, useValue: { open: dialogOpen } },
        { provide: ToastService, useValue: { show: vi.fn(), error: vi.fn() } },
      ],
    });
  });

  async function render(items: readonly MediaSummary[]) {
    const fixture = TestBed.createComponent(SlidesVideosComponent);
    fixture.componentRef.setInput('items', items);
    fixture.componentRef.setInput('loading', false);
    await fixture.whenStable();
    return fixture;
  }

  it('renders only items that have artwork (S3: image is mandatory)', async () => {
    const withArtwork = mediaItem({ id: 1 });
    const withoutArtwork = mediaItem({ id: 2, posterPath: null, backdropPath: null });
    const fixture = await render([withArtwork, withoutArtwork]);

    const cards = fixture.nativeElement.querySelectorAll('.video-card');
    expect(cards.length).toBe(1);
    expect(
      fixture.nativeElement.querySelectorAll('app-horizontal-scroller .video-card').length,
    ).toBe(1);

    const images = Array.from<HTMLImageElement>(fixture.nativeElement.querySelectorAll('img'));
    expect(images.length).toBe(1);
    expect(images.every((image) => image.getAttribute('src'))).toBe(true);
  });

  it('falls back to the empty state when no item has artwork', async () => {
    const fixture = await render([mediaItem({ posterPath: null, backdropPath: null })]);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('No hay avances disponibles.');
  });

  it('opens the trailer dialog when the response arrives while active', async () => {
    const fixture = await render([mediaItem()]);
    fixture.componentInstance.play(mediaItem({ id: 9 }));
    videos$.next([video]);

    expect(dialogOpen).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.loadingId()).toBeNull();
  });

  it('opens directly from the Trakt trailerUrl without requesting videos', async () => {
    const fixture = await render([
      mediaItem({ trailerUrl: 'https://www.youtube.com/watch?v=direct123' }),
    ]);

    fixture.componentInstance.play(
      mediaItem({ trailerUrl: 'https://www.youtube.com/watch?v=direct123' }),
    );

    expect(getVideosExecute).not.toHaveBeenCalled();
    expect(dialogOpen).toHaveBeenCalledTimes(1);
    expect(dialogOpen.mock.calls[0]?.[1]?.data).toMatchObject({ key: 'direct123' });
  });

  it('does not open the dialog when destroyed before the response (S4)', async () => {
    const fixture = await render([mediaItem()]);
    fixture.componentInstance.play(mediaItem({ id: 9 }));
    fixture.destroy();
    videos$.next([video]);

    expect(dialogOpen).not.toHaveBeenCalled();
  });
});
