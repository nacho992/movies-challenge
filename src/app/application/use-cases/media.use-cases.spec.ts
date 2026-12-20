import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { MediaDetails } from '../../domain/models/media.model';
import { MediaDetailsRepository } from '../../domain/ports/media-details.repository';
import { GetMediaDetails, GetMediaOverview } from './media.use-cases';

function details(id: number, type: 'movie' | 'tv'): MediaDetails {
  return {
    id,
    type,
    title: type === 'movie' ? 'Movie' : 'Show',
    overview: '',
    posterPath: null,
    backdropPath: null,
    voteAverage: 0,
    voteCount: 0,
    genres: [],
    releaseDate: null,
    endDate: null,
    runtimeMinutes: null,
    seasons: null,
    episodes: null,
    status: null,
    tagline: null,
    images: [],
    cast: [],
    videos: [],
  };
}

describe('GetMediaDetails', () => {
  const repository = {
    getDetails: vi.fn((type: 'movie' | 'tv', id: number) => of(details(id, type))),
    getOverview: vi.fn(() => of('Overview')),
  } as unknown as MediaDetailsRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [{ provide: MediaDetailsRepository, useValue: repository }],
    });
  });

  it('forwards tv details with the active language', async () => {
    const useCase = TestBed.inject(GetMediaDetails);

    const result = await firstValueFrom(useCase.execute('tv', 84773, 'es'));

    expect(result).toMatchObject({ id: 84773, type: 'tv' });
    expect(repository.getDetails).toHaveBeenCalledWith('tv', 84773, 'es');
  });

  it('forwards movie details with the active language', async () => {
    const useCase = TestBed.inject(GetMediaDetails);

    const result = await firstValueFrom(useCase.execute('movie', 438631, 'en'));

    expect(result).toMatchObject({ id: 438631, type: 'movie' });
    expect(repository.getDetails).toHaveBeenCalledWith('movie', 438631, 'en');
  });

  it('forwards localized overview lookups', async () => {
    const useCase = TestBed.inject(GetMediaOverview);

    await expect(firstValueFrom(useCase.execute('tv', 1396, 'es'))).resolves.toBe('Overview');
    expect(repository.getOverview).toHaveBeenCalledWith('tv', 1396, 'es');
  });
});
