import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { MediaSummary, Paged } from '../../domain/models/media.model';
import { TvRepository } from '../../domain/ports/tv.repository';
import { GetAiringTodayTv, GetPopularTv, GetTopRatedTv } from './tv.use-cases';

const paged: Paged<MediaSummary> = {
  page: 1,
  totalPages: 1,
  totalResults: 0,
  items: [],
};

describe('tv use cases', () => {
  const repository = {
    getPopularTv: vi.fn(() => of(paged)),
    getAiringTodayTv: vi.fn(() => of(paged)),
    getTopRatedTv: vi.fn(() => of(paged)),
    getTvDetails: vi.fn(),
  } as unknown as TvRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [{ provide: TvRepository, useValue: repository }],
    });
  });

  it('GetPopularTv calls the tv-specific method', async () => {
    const useCase = TestBed.inject(GetPopularTv);

    await expect(firstValueFrom(useCase.execute(2))).resolves.toEqual(paged);
    expect(repository.getPopularTv).toHaveBeenCalledWith(2);
  });

  it('GetAiringTodayTv calls the tv-specific method', async () => {
    const useCase = TestBed.inject(GetAiringTodayTv);

    await firstValueFrom(useCase.execute());

    expect(repository.getAiringTodayTv).toHaveBeenCalledWith(1);
  });

  it('GetTopRatedTv calls the tv-specific method', async () => {
    const useCase = TestBed.inject(GetTopRatedTv);

    await firstValueFrom(useCase.execute(3));

    expect(repository.getTopRatedTv).toHaveBeenCalledWith(3);
  });
});
