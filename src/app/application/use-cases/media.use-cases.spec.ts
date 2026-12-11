import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { MediaDetails } from '../../domain/models/media.model';
import { MovieRepository } from '../../domain/ports/movie.repository';
import { TvRepository } from '../../domain/ports/tv.repository';
import { GetMediaDetails } from './media.use-cases';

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
  const movies = {
    getDetails: vi.fn((id: number) => of(details(id, 'movie'))),
  } as unknown as MovieRepository;

  const tv = {
    getTvDetails: vi.fn((id: number) => of(details(id, 'tv'))),
  } as unknown as TvRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: MovieRepository, useValue: movies },
        { provide: TvRepository, useValue: tv },
      ],
    });
  });

  it('routes tv ids to getTvDetails', async () => {
    const useCase = TestBed.inject(GetMediaDetails);

    const result = await firstValueFrom(useCase.execute('tv', 84773));

    expect(result).toMatchObject({ id: 84773, type: 'tv' });
    expect(tv.getTvDetails).toHaveBeenCalledWith(84773);
    expect(movies.getDetails).not.toHaveBeenCalled();
  });

  it('routes movie ids to getDetails', async () => {
    const useCase = TestBed.inject(GetMediaDetails);

    const result = await firstValueFrom(useCase.execute('movie', 438631));

    expect(result).toMatchObject({ id: 438631, type: 'movie' });
    expect(movies.getDetails).toHaveBeenCalledWith(438631);
    expect(tv.getTvDetails).not.toHaveBeenCalled();
  });
});
