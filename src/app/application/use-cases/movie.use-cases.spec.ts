import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { MediaSummary, Paged } from '../../domain/models/media.model';
import { MovieRepository } from '../../domain/ports/movie.repository';
import { GetPopularMovies, GetTopRatedMovies, GetUpcomingMovies } from './movie.use-cases';

const summary: MediaSummary = {
  id: 1,
  type: 'movie',
  title: 'Dune',
  originalTitle: 'Dune',
  overview: '',
  posterPath: '/poster.jpg',
  backdropPath: null,
  releaseDate: '2021-10-22',
  voteAverage: 8.1,
  voteCount: 100,
  popularity: 10,
  genreIds: [878],
  adult: false,
};

const paged: Paged<MediaSummary> = {
  page: 2,
  totalPages: 4,
  totalResults: 80,
  items: [summary],
};

describe('movie use cases', () => {
  const repository = {
    getPopular: vi.fn(() => of(paged)),
    getTopRated: vi.fn(() => of(paged)),
    getUpcoming: vi.fn(() => of(paged)),
  } as unknown as MovieRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [{ provide: MovieRepository, useValue: repository }],
    });
  });

  it('GetPopularMovies delegates the requested page', async () => {
    const useCase = TestBed.inject(GetPopularMovies);

    await expect(firstValueFrom(useCase.execute(2))).resolves.toEqual(paged);
    expect(repository.getPopular).toHaveBeenCalledWith(2);
  });

  it('GetTopRatedMovies defaults to page 1', async () => {
    const useCase = TestBed.inject(GetTopRatedMovies);

    await firstValueFrom(useCase.execute());

    expect(repository.getTopRated).toHaveBeenCalledWith(1);
  });

  it('GetUpcomingMovies delegates to the repository', async () => {
    const useCase = TestBed.inject(GetUpcomingMovies);

    await expect(firstValueFrom(useCase.execute(3))).resolves.toEqual(paged);
    expect(repository.getUpcoming).toHaveBeenCalledWith(3);
  });
});
