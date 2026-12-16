import { describe, expect, it } from 'vitest';

import type { MediaSummary } from '../../../domain/models/media.model';
import { hasSynopsis, isBrowsable, isCatalogAllowed } from './media-quality';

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
  originalLanguage: 'en',
  originCountry: [],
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

  it('drops titles from India for both movies and series', () => {
    expect(isCatalogAllowed({ ...base, originCountry: ['IN'] })).toBe(false);
    expect(isCatalogAllowed({ ...base, type: 'tv', originCountry: ['IN'] })).toBe(false);
    expect(isCatalogAllowed({ ...base, originCountry: ['US', 'IN'] })).toBe(false);
    expect(isCatalogAllowed({ ...base, originCountry: ['US'] })).toBe(true);
  });

  it('uses the original language when a movie list omits origin_country', () => {
    for (const originalLanguage of [
      'hi',
      'ta',
      'te',
      'ml',
      'kn',
      'bn',
      'mr',
      'gu',
      'pa',
      'ur',
      'or',
      'as',
    ]) {
      expect(isCatalogAllowed({ ...base, originalLanguage, originCountry: [] })).toBe(false);
    }
    expect(isCatalogAllowed({ ...base, originalLanguage: 'en', originCountry: [] })).toBe(true);
    expect(isCatalogAllowed({ ...base, originalLanguage: 'es', originCountry: [] })).toBe(true);
  });

  it('drops news, reality, talk and soap series', () => {
    for (const genreId of [10763, 10764, 10767, 10766]) {
      expect(isCatalogAllowed({ ...base, type: 'tv', genreIds: [18, genreId] })).toBe(false);
    }
    expect(isCatalogAllowed({ ...base, type: 'tv', genreIds: [18] })).toBe(true);
    // The rule targets series only, never movies.
    expect(isCatalogAllowed({ ...base, type: 'movie', genreIds: [10763] })).toBe(true);
  });

  it('drops Trakt slug genres news, reality, talk-show and soap series', () => {
    for (const slug of ['news', 'reality', 'talk-show', 'soap']) {
      expect(
        isCatalogAllowed({ ...base, type: 'tv', genreIds: [], genreSlugs: ['drama', slug] }),
      ).toBe(false);
    }
    expect(isCatalogAllowed({ ...base, type: 'tv', genreIds: [], genreSlugs: ['drama'] })).toBe(
      true,
    );
    // The rule targets series only, never movies.
    expect(isCatalogAllowed({ ...base, type: 'movie', genreIds: [], genreSlugs: ['news'] })).toBe(
      true,
    );
    // Existing TMDB genre ids still work when slugs are absent.
    expect(isCatalogAllowed({ ...base, type: 'tv', genreIds: [10763], genreSlugs: [] })).toBe(
      false,
    );
  });

  it('rejects lowercase Trakt country codes as India too', () => {
    expect(isCatalogAllowed({ ...base, originCountry: ['in'] })).toBe(false);
    expect(isCatalogAllowed({ ...base, type: 'tv', originCountry: ['in'] })).toBe(false);
    expect(isCatalogAllowed({ ...base, originCountry: ['us'] })).toBe(true);
  });
});
