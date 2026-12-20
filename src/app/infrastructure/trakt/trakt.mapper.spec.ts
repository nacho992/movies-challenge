import { describe, expect, it } from 'vitest';

import {
  absoluteTraktImage,
  dedupeTraktPersonCredits,
  extractTraktId,
  mapTraktMovieSummary,
  mapTraktPaged,
  mapTraktPersonCredit,
  mapTraktPersonDetails,
  mapTraktReview,
  mapTraktReviews,
  mapTraktSearchResult,
  mapTraktShowSummary,
  mapTraktTrending,
  mapTraktVideos,
} from './trakt.mapper';
import type {
  TraktCommentDto,
  TraktMovieDto,
  TraktPersonDto,
  TraktPersonCreditDto,
  TraktShowDto,
  TraktVideoDto,
} from './trakt.dto';
import {
  backdropImageUrl,
  galleryImageSrcSet,
  imageSrcSet,
  imageUrl,
  originalImageUrl,
} from '../../presentation/shared/util/image-url';

const movie: TraktMovieDto = {
  title: 'Dune',
  year: 2021,
  ids: { trakt: 1, slug: 'dune-2021', imdb: 'tt1160419', tmdb: 438631 },
  tagline: 'Beyond fear.',
  overview: 'Spice.',
  released: '2021-10-22',
  runtime: 155,
  country: 'us',
  status: 'released',
  rating: 8.2,
  votes: 1234,
  genres: ['science-fiction', 'adventure'],
  language: 'en',
  trailer: 'https://youtube.com/watch?v=abc123',
  images: {
    poster: ['media.trakt.tv/images/movies/poster.jpg'],
    fanart: ['media.trakt.tv/images/movies/backdrop.jpg'],
    banner: ['media.trakt.tv/images/movies/banner.jpg'],
    thumb: ['media.trakt.tv/images/movies/thumb.jpg'],
    clearart: ['media.trakt.tv/images/movies/clearart.jpg'],
    logo: ['media.trakt.tv/images/movies/logo.jpg'],
  },
};

const show: TraktShowDto = {
  title: 'Severance',
  year: 2022,
  ids: { trakt: 2, slug: 'severance', tmdb: 84773 },
  overview: 'Work.',
  first_aired: '2022-02-18',
  last_aired: '2025-03-21',
  runtime: 50,
  country: 'us',
  status: 'returning series',
  rating: 8.7,
  votes: 500,
  genres: ['drama', 'mystery'],
  language: 'en',
  images: {
    poster: ['media.trakt.tv/images/shows/poster.jpg'],
    fanart: ['media.trakt.tv/images/shows/backdrop.jpg'],
  },
};

describe('trakt mapper', () => {
  it('maps a movie summary with TMDB id, slugs, country and absolute images', () => {
    expect(mapTraktMovieSummary(movie)).toMatchObject({
      id: 438631,
      type: 'movie',
      title: 'Dune',
      originalTitle: 'Dune',
      overview: 'Spice.',
      posterPath: 'https://media.trakt.tv/images/movies/poster.jpg',
      backdropPath: 'https://media.trakt.tv/images/movies/backdrop.jpg',
      releaseDate: '2021-10-22',
      voteAverage: 8.2,
      voteCount: 1234,
      genreIds: [],
      genreSlugs: ['science-fiction', 'adventure'],
      trailerUrl: 'https://youtube.com/watch?v=abc123',
      originalLanguage: 'en',
      originCountry: ['US'],
      adult: false,
    });
  });

  it('uses first_aired for show summaries and maps lowercase country codes', () => {
    expect(mapTraktShowSummary({ ...show, country: 'in' })).toMatchObject({
      id: 84773,
      type: 'tv',
      title: 'Severance',
      releaseDate: '2022-02-18',
      originCountry: ['IN'],
      genreSlugs: ['drama', 'mystery'],
    });
  });

  it('drops items without ids.tmdb or uses empty slugs', () => {
    expect(mapTraktMovieSummary({ ...movie, ids: { trakt: 1 } })).toBeNull();
    expect(mapTraktShowSummary({ ...show, ids: { trakt: 2, tmdb: null } })).toBeNull();
    expect(mapTraktMovieSummary({ ...movie, genres: null })?.genreSlugs).toEqual([]);
    expect(mapTraktMovieSummary({ ...movie, country: null })?.originCountry).toEqual([]);
  });

  it('maps search wrappers and skips unsupported/missing entries', () => {
    expect(mapTraktSearchResult({ type: 'movie', score: 10, movie })).toMatchObject({
      id: 438631,
      type: 'movie',
    });
    expect(mapTraktSearchResult({ type: 'show', score: 9, show })).toMatchObject({
      id: 84773,
      type: 'tv',
    });
    expect(mapTraktSearchResult({ type: 'movie', movie: { ...movie, ids: {} } })).toBeNull();
    expect(mapTraktSearchResult({ type: 'person' })).toBeNull();
  });

  it('merges trending movie and show lists sorted by watchers', () => {
    const items = mapTraktTrending(
      [
        { watchers: 5, movie },
        { watchers: 1, movie: { ...movie, ids: { trakt: 3, tmdb: 4 } } },
      ],
      [{ watchers: 10, show }],
    );

    expect(items.map((item) => `${item.type}:${item.id}`)).toEqual([
      'tv:84773',
      'movie:438631',
      'movie:4',
    ]);
  });

  it('maps paged responses and filters null items', () => {
    const page = mapTraktPaged(
      [movie, { ...movie, ids: {} }],
      {
        page: 2,
        totalPages: 3,
        totalResults: 20,
      },
      mapTraktMovieSummary,
    );

    expect(page).toMatchObject({ page: 2, totalPages: 3, totalResults: 20 });
    expect(page.items).toHaveLength(1);
  });

  it('maps person details and credits, skipping missing TMDB ids', () => {
    const person: TraktPersonDto = {
      name: 'Timothée Chalamet',
      ids: { trakt: 5, tmdb: 1190668 },
      biography: 'Actor.',
      birthday: '1995-12-27',
      death: null,
      birthplace: 'New York',
      known_for_department: 'acting',
      images: { headshot: ['media.trakt.tv/images/people/timothee.jpg'] },
    };

    expect(mapTraktPersonDetails(person)).toEqual({
      id: 1190668,
      name: 'Timothée Chalamet',
      biography: 'Actor.',
      profilePath: 'https://media.trakt.tv/images/people/timothee.jpg',
      birthday: '1995-12-27',
      deathday: null,
      placeOfBirth: 'New York',
      knownForDepartment: 'acting',
    });
    expect(mapTraktPersonDetails({ ...person, ids: { trakt: 5 } })).toBeNull();

    const credit: TraktPersonCreditDto = {
      character: 'Paul Atreides',
      movie: { ...movie, title: 'Dune' },
    };

    expect(mapTraktPersonCredit(credit, 'movie')).toMatchObject({
      character: 'Paul Atreides',
      media: { type: 'movie', id: 438631, title: 'Dune' },
    });
    expect(mapTraktPersonCredit({ movie: { ...movie, ids: {} } }, 'movie')).toBeNull();
    expect(mapTraktPersonCredit({ show }, 'tv')).toMatchObject({
      character: null,
      media: { type: 'tv', id: 84773 },
    });

    const deduped = dedupeTraktPersonCredits([
      mapTraktPersonCredit(credit, 'movie')!,
      mapTraktPersonCredit(credit, 'movie')!,
      mapTraktPersonCredit({ show }, 'tv')!,
    ]);
    expect(deduped).toHaveLength(2);
  });

  it('maps reviews and filters spoilers, empty bodies and non-English/Spanish comments', () => {
    const dtos: TraktCommentDto[] = [
      {
        id: 1,
        comment: 'Great movie.',
        spoiler: false,
        created_at: '2024-01-02T03:04:05Z',
        rating: 8,
        language: 'en',
        user: { username: 'alice' },
      },
      { id: 2, comment: 'Spoiler!', spoiler: true, language: 'en', user: { username: 'bob' } },
      { id: 3, comment: '   ', spoiler: false, language: 'en', user: { username: 'carol' } },
      {
        id: 4,
        comment: 'Muito bom!',
        spoiler: false,
        language: 'pt',
        user: { username: 'joao' },
      },
      {
        id: 5,
        comment: 'Me encantó.',
        spoiler: false,
        language: 'es',
        user: { username: 'ana' },
      },
    ];

    expect(mapTraktReview(dtos[0]!)).toEqual({
      id: '1',
      author: 'alice',
      content: 'Great movie.',
      createdAt: '2024-01-02T03:04:05Z',
      rating: 8,
      avatarPath: null,
    });
    expect(mapTraktReview(dtos[1]!)).toBeNull();
    expect(mapTraktReview(dtos[3]!)).toBeNull();
    expect(mapTraktReviews(dtos)).toHaveLength(2);
    expect(mapTraktReviews(dtos)[1]?.content).toBe('Me encantó.');
  });

  it('maps videos with Spanish preference and accepts all languages as fallback', () => {
    const allEnglish: TraktVideoDto[] = [
      {
        id: 'v1',
        title: 'Trailer',
        url: 'https://www.youtube.com/watch?v=en-key',
        type: 'trailer',
        official: true,
        language: 'en',
      },
    ];

    expect(mapTraktVideos(allEnglish)).toMatchObject([
      { key: 'en-key', site: 'YouTube', type: 'Trailer', language: 'en' },
    ]);
    expect(mapTraktVideos(undefined)).toEqual([]);
  });

  it('emits absolute image URLs for Trakt artwork fields', () => {
    expect(absoluteTraktImage('media.trakt.tv/a.jpg')).toBe('https://media.trakt.tv/a.jpg');
    expect(absoluteTraktImage('https://media.trakt.tv/a.jpg')).toBe('https://media.trakt.tv/a.jpg');
    expect(absoluteTraktImage('//media.trakt.tv/a.jpg')).toBe('https://media.trakt.tv/a.jpg');
    expect(absoluteTraktImage(null)).toBeNull();
  });

  it('extracts the Trakt id from lookup/search results', () => {
    expect(extractTraktId([{ type: 'movie', movie }], 'movie')).toBe(1);
    expect(extractTraktId([{ type: 'show', show }], 'show')).toBe(2);
    expect(
      extractTraktId([{ type: 'person', person: { name: 'X', ids: { trakt: 5 } } }], 'person'),
    ).toBe(5);
    expect(extractTraktId([], 'movie')).toBeNull();
  });

  it('uses resolved fallback TMDB ids when Trakt omits ids.tmdb', () => {
    const fallbackPerson: TraktPersonDto = {
      name: 'Timothée Chalamet',
      ids: { trakt: 5 },
      images: { headshot: ['media.trakt.tv/images/people/timothee.jpg'] },
    };

    expect(mapTraktMovieSummary({ ...movie, ids: { trakt: 1 } }, 900)).toMatchObject({
      id: 900,
      type: 'movie',
      title: 'Dune',
    });
    expect(mapTraktShowSummary({ ...show, ids: { trakt: 2, tmdb: null } }, 901)).toMatchObject({
      id: 901,
      type: 'tv',
      title: 'Severance',
    });
    expect(
      mapTraktSearchResult({ type: 'movie', movie: { ...movie, ids: {} } }, 902),
    ).toMatchObject({ id: 902, type: 'movie' });
    expect(mapTraktPersonDetails(fallbackPerson, 905)).toMatchObject({ id: 905 });
    expect(mapTraktPersonCredit({ movie: { ...movie, ids: {} } }, 'movie', 906)).toMatchObject({
      media: { id: 906 },
    });
  });
});

describe('image-url provider compatibility', () => {
  it('passes absolute Trakt URLs through unchanged', () => {
    const absolute = 'https://media.trakt.tv/images/movies/backdrop.jpg';

    expect(imageUrl(absolute)).toBe(absolute);
    expect(backdropImageUrl(absolute)).toBe(absolute);
    expect(originalImageUrl(absolute)).toBe(absolute);
    expect(imageSrcSet(absolute)).toBe(absolute);
  });

  it('upgrades Trakt medium backdrops to the full 1920 variant', () => {
    const medium = 'https://media.trakt.tv/movies/7/medium/fanart.webp';
    const full = 'https://media.trakt.tv/movies/7/full/fanart.webp';

    expect(backdropImageUrl(medium)).toBe(full);
    expect(originalImageUrl(medium)).toBe(full);
    expect(backdropImageUrl(full)).toBe(full);
    expect(imageSrcSet(medium)).toBe(`${medium} 1280w, ${full} 1920w`);
    expect(imageSrcSet(full)).toBe(`${medium} 1280w, ${full} 1920w`);
  });

  it('keeps existing TMDB path behavior intact', () => {
    expect(imageUrl('/poster.jpg', 'w500')).toBe('https://image.tmdb.org/t/p/w500/poster.jpg');
    expect(imageUrl(null)).toBe('assets/img-notFound.jpg');
    expect(backdropImageUrl('/backdrop.jpg')).toBe('https://image.tmdb.org/t/p/w1280/backdrop.jpg');
    expect(backdropImageUrl(null)).toBe('');
    expect(originalImageUrl('/backdrop.jpg')).toBe(
      'https://image.tmdb.org/t/p/original/backdrop.jpg',
    );
    expect(imageSrcSet('/still.jpg')).toBe(
      'https://image.tmdb.org/t/p/w300/still.jpg 300w, ' +
        'https://image.tmdb.org/t/p/w780/still.jpg 780w, ' +
        'https://image.tmdb.org/t/p/w1280/still.jpg 1280w',
    );
  });
});

describe('gallery image srcset', () => {
  it('adds original only when the source is wider than w1280', () => {
    expect(galleryImageSrcSet('/still.jpg', 1920)).toBe(
      'https://image.tmdb.org/t/p/w780/still.jpg 780w, ' +
        'https://image.tmdb.org/t/p/w1280/still.jpg 1280w, ' +
        'https://image.tmdb.org/t/p/original/still.jpg 1920w',
    );
    expect(galleryImageSrcSet('/still.jpg', 1280)).not.toContain('/original/');
    expect(galleryImageSrcSet('https://media.trakt.tv/still.jpg', 1920)).toBe(
      'https://media.trakt.tv/still.jpg',
    );
  });
});
