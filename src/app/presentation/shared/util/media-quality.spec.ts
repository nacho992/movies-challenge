import { describe, expect, it } from 'vitest';

import type { MediaSummary } from '../../../domain/models/media.model';
import { hasSynopsis, isBrowsable } from './media-quality';

const base: MediaSummary = {
  id: 1,
  type: 'movie',
  title: 'Dune',
  originalTitle: 'Dune',
  overview: 'Paul Atreides viaja al planeta más peligroso del universo.',
  posterPath: '/poster.jpg',
  backdropPath: null,
  releaseDate: '2021-10-22',
  voteAverage: 8.1,
  voteCount: 1000,
  popularity: 50,
  genreIds: [878],
  adult: false,
};

describe('media quality', () => {
  it('drops titles without a readable synopsis', () => {
    expect(hasSynopsis({ overview: '' })).toBe(false);
    expect(hasSynopsis({ overview: '   ' })).toBe(false);
    expect(hasSynopsis({ overview: 'Algo que leer.' })).toBe(true);
  });

  it('needs artwork and a synopsis to enter a grid', () => {
    expect(isBrowsable({ ...base, overview: '' })).toBe(false);
    expect(isBrowsable({ ...base, posterPath: null, backdropPath: null })).toBe(false);
    expect(isBrowsable({ ...base, posterPath: null, backdropPath: '/backdrop.jpg' })).toBe(true);
    expect(isBrowsable(base)).toBe(true);
  });
});
