import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { TraktHttpRepository } from './trakt-http.repository';
import type {
  TraktCommentDto,
  TraktMovieDto,
  TraktPersonDto,
  TraktSearchResultDto,
  TraktShowDto,
  TraktVideoDto,
} from './trakt.dto';

const paginationHeaders = (page: number, totalPages: number, totalItems: number) => ({
  headers: {
    'x-pagination-page': String(page),
    'x-pagination-page-count': String(totalPages),
    'x-pagination-item-count': String(totalItems),
    'x-pagination-limit': '20',
  },
});

const movie: TraktMovieDto = {
  title: 'Dune',
  ids: { trakt: 7, slug: 'dune-2021', tmdb: 438631 },
  overview: 'Spice.',
  released: '2021-10-22',
  runtime: 155,
  country: 'us',
  status: 'released',
  rating: 8.2,
  votes: 1234,
  genres: ['science-fiction'],
  language: 'en',
  images: {
    poster: ['media.trakt.tv/images/movies/poster.jpg'],
    fanart: ['media.trakt.tv/images/movies/backdrop.jpg'],
  },
};

const show: TraktShowDto = {
  title: 'Severance',
  ids: { trakt: 8, slug: 'severance', tmdb: 84773 },
  overview: 'Work.',
  first_aired: '2022-02-18',
  last_aired: '2025-03-21',
  runtime: 50,
  country: 'us',
  status: 'returning series',
  rating: 8.7,
  votes: 500,
  genres: ['drama'],
  language: 'en',
  images: {
    poster: ['media.trakt.tv/images/shows/poster.jpg'],
    fanart: ['media.trakt.tv/images/shows/backdrop.jpg'],
  },
};

const person: TraktPersonDto = {
  name: 'Timothée Chalamet',
  ids: { trakt: 5, slug: 'timothee-chalamet', tmdb: 1190668 },
  biography: 'Actor.',
  birthday: '1995-12-27',
  birthplace: 'New York',
  known_for_department: 'acting',
  images: { headshot: ['media.trakt.tv/images/people/timothee.jpg'] },
};

describe('TraktHttpRepository', () => {
  let repository: TraktHttpRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [TraktHttpRepository, provideHttpClient(), provideHttpClientTesting()],
    });

    repository = TestBed.inject(TraktHttpRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('maps movie lists with pagination headers and drops items without ids.tmdb', () => {
    let result: unknown;
    repository.getPopular(2).subscribe((value) => (result = value));

    const request = http.expectOne(
      (req) =>
        req.url.endsWith('/api/trakt/movies/popular') &&
        req.params.get('page') === '2' &&
        req.params.get('limit') === '20' &&
        req.params.get('extended') === 'full,images',
    );
    request.flush([movie, { ...movie, title: 'No TMDB', ids: { trakt: 99 } }], {
      headers: paginationHeaders(2, 5, 100).headers,
    });

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/lookup/search/movie') &&
          req.params.get('query') === 'No TMDB' &&
          req.params.get('year') === '2021' &&
          req.params.get('include_adult') === 'false' &&
          req.params.get('language') === 'en-US',
      )
      .flush({ results: [] });

    expect(result).toMatchObject({
      page: 2,
      totalPages: 5,
      totalResults: 100,
      items: [
        {
          id: 438631,
          type: 'movie',
          title: 'Dune',
          posterPath: 'https://media.trakt.tv/images/movies/poster.jpg',
          genreSlugs: ['science-fiction'],
        },
      ],
    });
  });

  it('maps upcoming and tv lists correctly', () => {
    let upcoming: unknown;
    repository.getUpcoming(1).subscribe((value) => (upcoming = value));
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/movies/anticipated'))
      .flush([{ list_count: 100, movie }], paginationHeaders(1, 1, 1));
    expect(upcoming).toMatchObject({ items: [{ id: 438631, title: 'Dune' }] });

    repository.getPopularTv(1).subscribe();
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/shows/popular'))
      .flush([show], paginationHeaders(1, 1, 1));
  });

  it('loads tv trending shows preserving Trakt order and pagination', () => {
    let result: unknown;
    repository.getTrendingTv(2).subscribe((value) => (result = value));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/trakt/shows/trending') &&
          req.params.get('page') === '2' &&
          req.params.get('limit') === '20' &&
          req.params.get('extended') === 'full,images',
      )
      .flush(
        [
          { watchers: 10, show },
          { watchers: 5, show: { ...show, ids: { trakt: 80, tmdb: 800 } } },
        ],
        paginationHeaders(2, 4, 60),
      );

    expect(result).toMatchObject({
      page: 2,
      totalPages: 4,
      totalResults: 60,
      items: [
        { type: 'tv', id: 84773 },
        { type: 'tv', id: 800 },
      ],
    });
  });

  it('merges movie and show trending lists sorted by watchers', () => {
    let result: unknown;
    repository.getTrending().subscribe((value) => (result = value));

    const movies = http.expectOne(
      (req) =>
        req.url.endsWith('/api/trakt/movies/trending') &&
        req.params.get('limit') === '20' &&
        req.params.get('extended') === 'full,images',
    );
    const shows = http.expectOne(
      (req) =>
        req.url.endsWith('/api/trakt/shows/trending') &&
        req.params.get('limit') === '20' &&
        req.params.get('extended') === 'full,images',
    );

    movies.flush([
      { watchers: 5, movie },
      { watchers: 1, movie: { ...movie, ids: { trakt: 70 } } },
    ]);
    shows.flush([{ watchers: 10, show }]);

    http
      .expectOne(
        (req) => req.url.endsWith('/api/lookup/search/movie') && req.params.get('query') === 'Dune',
      )
      .flush({ results: [] });

    expect(result).toMatchObject({
      page: 1,
      totalPages: 1,
      totalResults: 2,
      items: [
        { type: 'tv', id: 84773 },
        { type: 'movie', id: 438631 },
      ],
    });
  });

  it('merges search movie and show results by score using paging headers', () => {
    let result: unknown;
    repository.search('dune', 2).subscribe((value) => (result = value));

    const movieRequest = http.expectOne(
      (req) =>
        req.url.endsWith('/api/trakt/search/movie') &&
        req.params.get('query') === 'dune' &&
        req.params.get('page') === '2' &&
        req.params.get('limit') === '20' &&
        req.params.get('extended') === 'full,images',
    );
    const showRequest = http.expectOne(
      (req) =>
        req.url.endsWith('/api/trakt/search/show') &&
        req.params.get('query') === 'dune' &&
        req.params.get('page') === '2' &&
        req.params.get('extended') === 'full,images',
    );

    const movieResults: TraktSearchResultDto[] = [
      { type: 'movie', score: 10, movie },
      { type: 'movie', score: 99, movie: { ...movie, title: 'No id', ids: { trakt: 1 } } },
    ];
    const showResults: TraktSearchResultDto[] = [{ type: 'show', score: 50, show }];

    movieRequest.flush(movieResults, paginationHeaders(2, 3, 45));
    showRequest.flush(showResults, paginationHeaders(2, 5, 12));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/lookup/search/movie') && req.params.get('query') === 'No id',
      )
      .flush({ results: [] });

    expect(result).toMatchObject({
      page: 2,
      totalPages: 5,
      totalResults: 57,
      items: [
        { type: 'tv', id: 84773 },
        { type: 'movie', id: 438631 },
      ],
    });
  });

  it('composes movie details from lookup, details, people and videos', () => {
    let result: unknown;
    repository.getDetails(438631).subscribe((value) => (result = value));

    const lookup = http.expectOne(
      (req) =>
        req.url.endsWith('/api/trakt/search/tmdb/438631') && req.params.get('type') === 'movie',
    );
    lookup.flush([{ type: 'movie', movie }]);

    const details = http.expectOne(
      (req) =>
        req.url.endsWith('/api/trakt/movies/7') && req.params.get('extended') === 'full,images',
    );
    const people = http.expectOne((req) => req.url.endsWith('/api/trakt/movies/7/people'));
    const videos = http.expectOne((req) => req.url.endsWith('/api/trakt/movies/7/videos'));
    const images = http.expectOne(
      (req) =>
        req.url.endsWith('/api/lookup/movie/438631/images') &&
        req.params.get('include_image_language') === 'es,en,null',
    );

    details.flush(movie);
    images.flush({
      backdrops: [
        {
          file_path: '/tmdb-backdrop.jpg',
          width: 1920,
          height: 1080,
          iso_639_1: null,
          vote_average: 9,
        },
      ],
      posters: [{ file_path: '/tmdb-poster.jpg', width: 1000, height: 1500, vote_average: 8 }],
    });
    people.flush({
      cast: [
        {
          character: 'Chani',
          person: {
            name: 'Zendaya',
            ids: { trakt: 10, tmdb: 20 },
            images: { headshot: ['media.trakt.tv/images/people/zendaya.jpg'] },
          },
        },
      ],
    });
    const videoList: TraktVideoDto[] = [
      {
        id: 'v1',
        title: 'Trailer',
        url: 'https://www.youtube.com/watch?v=abc123',
        type: 'trailer',
        official: true,
        language: 'es',
      },
    ];
    videos.flush(videoList);

    expect(result).toMatchObject({
      id: 438631,
      type: 'movie',
      title: 'Dune',
      runtimeMinutes: 155,
      genres: [{ name: 'Science Fiction' }],
      cast: [{ id: 20, name: 'Zendaya', character: 'Chani' }],
      videos: [{ key: 'abc123', site: 'YouTube', type: 'Trailer', language: 'es' }],
      images: [{ path: '/tmdb-backdrop.jpg', width: 1920, height: 1080 }],
    });
  });

  it('composes show details including seasons', () => {
    let result: unknown;
    repository.getTvDetails(84773).subscribe((value) => (result = value));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/trakt/search/tmdb/84773') && req.params.get('type') === 'show',
      )
      .flush([{ type: 'show', show }]);

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/trakt/shows/8') && req.params.get('extended') === 'full,images',
      )
      .flush(show);
    http.expectOne((req) => req.url.endsWith('/api/trakt/shows/8/people')).flush({ cast: [] });
    http.expectOne((req) => req.url.endsWith('/api/trakt/shows/8/videos')).flush([]);
    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/trakt/shows/8/seasons') && req.params.get('extended') === 'full',
      )
      .flush([
        { number: 1, episodes: [{ number: 1 }, { number: 2 }] },
        { number: 2, episode_count: 3 },
      ]);
    http
      .expectOne((req) => req.url.endsWith('/api/lookup/tv/84773/images'))
      .flush({
        backdrops: [
          {
            file_path: '/tmdb-show-backdrop.jpg',
            width: 1920,
            height: 1080,
            iso_639_1: null,
            vote_average: 8,
          },
        ],
        posters: [],
      });

    expect(result).toMatchObject({
      id: 84773,
      type: 'tv',
      seasons: 2,
      episodes: 5,
      endDate: '2025-03-21',
      images: [{ path: '/tmdb-show-backdrop.jpg' }],
    });
  });

  it('fetches reviews via likes comments with spoiler filtering and pagination', () => {
    let result: unknown;
    repository.getReviews('movie', 438631, 2).subscribe((value) => (result = value));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/trakt/search/tmdb/438631') && req.params.get('type') === 'movie',
      )
      .flush([{ type: 'movie', movie }]);

    const comments: TraktCommentDto[] = [
      {
        id: 11,
        comment: 'Loved it.',
        spoiler: false,
        created_at: '2024-01-02T03:04:05Z',
        user: { username: 'alice' },
      },
      { id: 12, comment: 'Spoiler!', spoiler: true, user: { username: 'bob' } },
      { id: 13, comment: ' ', spoiler: false, user: { username: 'carol' } },
    ];

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/trakt/movies/7/comments/likes') &&
          req.params.get('page') === '2' &&
          req.params.get('limit') === '20',
      )
      .flush(comments, paginationHeaders(2, 4, 80));

    expect(result).toEqual({
      page: 2,
      totalPages: 4,
      totalResults: 80,
      items: [
        {
          id: '11',
          author: 'alice',
          content: 'Loved it.',
          createdAt: '2024-01-02T03:04:05Z',
          rating: null,
          avatarPath: null,
        },
      ],
    });
  });

  it('fetches videos after resolving the Trakt id and prefers Spanish', () => {
    let result: unknown;
    repository.getVideos('tv', 84773).subscribe((value) => (result = value));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/trakt/search/tmdb/84773') && req.params.get('type') === 'show',
      )
      .flush([{ type: 'show', show }]);

    http
      .expectOne((req) => req.url.endsWith('/api/trakt/shows/8/videos'))
      .flush([
        {
          id: 'en',
          title: 'Trailer',
          url: 'https://youtube.com/watch?v=en-key',
          type: 'trailer',
          language: 'en',
        },
        {
          id: 'es',
          title: 'Tráiler',
          url: 'https://youtube.com/watch?v=es-key',
          type: 'teaser',
          language: 'es',
        },
      ]);

    expect(result).toMatchObject([{ id: 'es', key: 'es-key', language: 'es' }]);
  });

  it('fetches person details and deduped movie/show credits', () => {
    let detailsResult: unknown;
    repository.getPersonDetails(1190668).subscribe((value) => (detailsResult = value));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/trakt/search/tmdb/1190668') && req.params.get('type') === 'person',
      )
      .flush([{ type: 'person', person }]);
    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/trakt/people/5') && req.params.get('extended') === 'full,images',
      )
      .flush(person);

    expect(detailsResult).toMatchObject({
      id: 1190668,
      name: 'Timothée Chalamet',
      profilePath: 'https://media.trakt.tv/images/people/timothee.jpg',
    });

    // Reuse the cached lookup for credits.
    let creditsResult: unknown;
    repository.getPersonCredits(1190668).subscribe((value) => (creditsResult = value));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/trakt/people/5/movies') &&
          req.params.get('extended') === 'full,images',
      )
      .flush({
        cast: [
          { character: 'Paul', movie },
          { character: 'Paul duplicate', movie },
          { character: 'No TMDB', movie: { ...movie, ids: { trakt: 1 } } },
        ],
        crew: {},
      });
    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/trakt/people/5/shows') &&
          req.params.get('extended') === 'full,images',
      )
      .flush({ cast: [{ character: 'Mark', show }], crew: {} });

    http
      .expectOne(
        (req) => req.url.endsWith('/api/lookup/search/movie') && req.params.get('query') === 'Dune',
      )
      .flush({ results: [] });

    expect(creditsResult).toMatchObject([
      { character: 'Paul', media: { type: 'movie', id: 438631 } },
      { character: 'Mark', media: { type: 'tv', id: 84773 } },
    ]);
  });

  it('dedupes a cross-type credit sharing IMDb, keeping the better-voted show', () => {
    let result: unknown;
    repository.getPersonCredits(1190668).subscribe((value) => (result = value));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/trakt/search/tmdb/1190668') && req.params.get('type') === 'person',
      )
      .flush([{ type: 'person', person }]);

    const duplicatedMovie: TraktMovieDto = {
      ...movie,
      title: 'The Miniaturist',
      ids: { trakt: 342107, slug: 'the-miniaturist-2017-12-26', tmdb: 495036, imdb: 'tt6889090' },
      votes: 4,
    };
    const duplicatedShow: TraktShowDto = {
      ...show,
      title: 'The Miniaturist',
      ids: { trakt: 124278, slug: 'the-miniaturist', tmdb: 73000, imdb: 'tt6889090' },
      votes: 398,
    };

    http
      .expectOne((req) => req.url.endsWith('/api/trakt/people/5/movies'))
      .flush({ cast: [{ character: 'Nella', movie: duplicatedMovie }], crew: {} });
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/people/5/shows'))
      .flush({ cast: [{ character: 'Nella', show: duplicatedShow }], crew: {} });

    expect(result).toMatchObject([
      { character: 'Nella', media: { type: 'tv', id: 73000, title: 'The Miniaturist' } },
    ]);
  });

  it('reuses an identical request inside the freshness window', () => {
    repository.getPopular(1).subscribe();
    repository.getPopular(1).subscribe();

    http
      .expectOne((req) => req.url.endsWith('/api/trakt/movies/popular'))
      .flush([movie], paginationHeaders(1, 1, 1));
  });

  it('resolves missing movie ids via imdb find lookup preserving order and pagination', () => {
    let result: unknown;
    repository.getPopular(1).subscribe((value) => (result = value));

    const missing = {
      ...movie,
      title: 'Fallback Film',
      released: '2020-05-01',
      ids: { trakt: 20, imdb: 'tt0099999' },
    };
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/movies/popular'))
      .flush([movie, missing], paginationHeaders(1, 3, 60));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/lookup/find/tt0099999') &&
          req.params.get('external_source') === 'imdb_id',
      )
      .flush({ movie_results: [{ id: 777 }], tv_results: [] });

    expect(result).toMatchObject({
      page: 1,
      totalPages: 3,
      totalResults: 60,
      items: [
        { id: 438631, type: 'movie', title: 'Dune' },
        { id: 777, type: 'movie', title: 'Fallback Film' },
      ],
    });
  });

  it('resolves missing show ids via imdb find tv_results', () => {
    let result: unknown;
    repository.getPopularTv(1).subscribe((value) => (result = value));

    const missing = {
      ...show,
      title: 'Fallback Show',
      ids: { trakt: 21, imdb: 'tt0099998' },
    };
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/shows/popular'))
      .flush([missing], paginationHeaders(1, 1, 1));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/lookup/find/tt0099998') &&
          req.params.get('external_source') === 'imdb_id',
      )
      .flush({ movie_results: [], tv_results: [{ id: 878 }] });

    expect(result).toMatchObject({
      items: [{ id: 878, type: 'tv', title: 'Fallback Show' }],
    });
  });

  it('falls back to title/year search and picks the exact normalized title and year', () => {
    let result: unknown;
    repository.getPopular(1).subscribe((value) => (result = value));

    const missing = {
      ...movie,
      title: 'Amélie',
      released: '2001-04-25',
      ids: { trakt: 30 },
    };
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/movies/popular'))
      .flush([missing], paginationHeaders(1, 1, 1));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/lookup/search/movie') &&
          req.params.get('query') === 'Amélie' &&
          req.params.get('year') === '2001' &&
          req.params.get('include_adult') === 'false' &&
          req.params.get('language') === 'en-US',
      )
      .flush({
        results: [
          { id: 100, title: 'Wrong Film', release_date: '2001-01-01' },
          { id: 200, title: 'Amelie', release_date: '2001-04-25' },
        ],
      });

    expect(result).toMatchObject({ items: [{ id: 200, title: 'Amélie' }] });
  });

  it('chooses the first search result when no title/year matches', () => {
    let result: unknown;
    repository.getPopular(1).subscribe((value) => (result = value));

    const missing = {
      ...movie,
      title: 'No Exact Match',
      year: 2020,
      released: undefined,
      ids: { trakt: 31 },
    };
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/movies/popular'))
      .flush([missing], paginationHeaders(1, 1, 1));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/lookup/search/movie') &&
          req.params.get('query') === 'No Exact Match' &&
          req.params.get('year') === '2020',
      )
      .flush({
        results: [
          { id: 300, title: 'Different', release_date: '1999-01-01' },
          { id: 301, title: 'No Exact Match', release_date: '1998-01-01' },
        ],
      });

    expect(result).toMatchObject({ items: [{ id: 300 }] });
  });

  it('uses search/tv title/year fallback for shows', () => {
    let result: unknown;
    repository.getPopularTv(1).subscribe((value) => (result = value));

    const missing = {
      ...show,
      title: 'Fallback Show Search',
      first_aired: '2022-02-18',
      ids: { trakt: 32 },
    };
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/shows/popular'))
      .flush([missing], paginationHeaders(1, 1, 1));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/lookup/search/tv') &&
          req.params.get('query') === 'Fallback Show Search' &&
          req.params.get('year') === '2022' &&
          req.params.get('include_adult') === 'false' &&
          req.params.get('language') === 'en-US',
      )
      .flush({
        results: [{ id: 909, name: 'Fallback Show Search', first_air_date: '2022-02-18' }],
      });

    expect(result).toMatchObject({ items: [{ id: 909, type: 'tv' }] });
  });

  it('falls back to title search when an imdb find has no match', () => {
    let result: unknown;
    repository.getPopular(1).subscribe((value) => (result = value));

    const missing = {
      ...movie,
      title: 'Imdb Miss',
      released: '2018-03-02',
      ids: { trakt: 33, imdb: 'tt0099997' },
    };
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/movies/popular'))
      .flush([missing], paginationHeaders(1, 1, 1));

    http
      .expectOne((req) => req.url.endsWith('/api/lookup/find/tt0099997'))
      .flush({ movie_results: [], tv_results: [] });
    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/lookup/search/movie') &&
          req.params.get('query') === 'Imdb Miss' &&
          req.params.get('year') === '2018',
      )
      .flush({ results: [{ id: 555, title: 'Imdb Miss', release_date: '2018-03-02' }] });

    expect(result).toMatchObject({ items: [{ id: 555 }] });
  });

  it('drops only items whose lookup fails and preserves pagination', () => {
    let result: unknown;
    repository.getPopular(1).subscribe((value) => (result = value));

    const missing = {
      ...movie,
      title: 'Broken Lookup',
      year: 2020,
      released: undefined,
      ids: { trakt: 34 },
    };
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/movies/popular'))
      .flush([movie, missing], paginationHeaders(1, 4, 80));

    http
      .expectOne((req) => req.url.endsWith('/api/lookup/search/movie'))
      .flush({}, { status: 502, statusText: 'Bad Gateway' });

    expect(result).toMatchObject({
      page: 1,
      totalPages: 4,
      totalResults: 80,
      items: [{ id: 438631, title: 'Dune' }],
    });
  });

  it('caches and dedupes imdb lookups per item', () => {
    const missing = {
      ...movie,
      title: 'Duplicate Film',
      ids: { trakt: 40, imdb: 'tt0404040' },
    };
    const duplicate = { ...missing, ids: { trakt: 41, imdb: 'tt0404040' } };

    let first: unknown;
    repository.getPopular(1).subscribe((value) => (first = value));
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/movies/popular'))
      .flush([missing, duplicate], paginationHeaders(1, 2, 2));

    http
      .expectOne((req) => req.url.endsWith('/api/lookup/find/tt0404040'))
      .flush({ movie_results: [{ id: 444 }], tv_results: [] });

    expect(first).toMatchObject({ items: [{ id: 444 }, { id: 444 }] });

    let second: unknown;
    repository.getPopular(2).subscribe((value) => (second = value));
    http
      .expectOne(
        (req) => req.url.endsWith('/api/trakt/movies/popular') && req.params.get('page') === '2',
      )
      .flush([{ ...duplicate, ids: { trakt: 42, imdb: 'tt0404040' } }], paginationHeaders(2, 2, 2));

    http.expectNone((req) => req.url.includes('/api/lookup'));
    expect(second).toMatchObject({ items: [{ id: 444 }] });
  });

  it('caches and dedupes title/year lookups per item', () => {
    const missing = {
      ...movie,
      title: 'Cached Film',
      year: 2019,
      released: undefined,
      ids: { trakt: 50 },
    };

    let result: unknown;
    repository.getPopular(1).subscribe((value) => (result = value));
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/movies/popular'))
      .flush([missing, { ...missing, ids: { trakt: 51 } }], paginationHeaders(1, 1, 2));

    const lookup = http.expectOne(
      (req) =>
        req.url.endsWith('/api/lookup/search/movie') &&
        req.params.get('query') === 'Cached Film' &&
        req.params.get('year') === '2019',
    );
    http.expectNone((req) => req.url.endsWith('/api/lookup/find/'));
    lookup.flush({ results: [{ id: 888, title: 'Cached Film', release_date: '2019-05-01' }] });

    expect(result).toMatchObject({ items: [{ id: 888 }, { id: 888 }] });
  });

  it('reuses the starting TMDB id for details when the Trakt payload omits it', () => {
    let result: unknown;
    repository.getDetails(438631).subscribe((value) => (result = value));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/trakt/search/tmdb/438631') && req.params.get('type') === 'movie',
      )
      .flush([{ type: 'movie', movie }]);

    http
      .expectOne((req) => req.url.endsWith('/api/trakt/movies/7'))
      .flush({ ...movie, ids: { trakt: 7, slug: 'dune-2021' } });
    http.expectOne((req) => req.url.endsWith('/api/trakt/movies/7/people')).flush({ cast: [] });
    http.expectOne((req) => req.url.endsWith('/api/trakt/movies/7/videos')).flush([]);
    http
      .expectOne((req) => req.url.endsWith('/api/lookup/movie/438631/images'))
      .flush({ backdrops: [], posters: [] });

    expect(result).toMatchObject({ id: 438631, type: 'movie', title: 'Dune' });
    http.expectNone(
      (req) => req.url.includes('/api/lookup/search') || req.url.includes('/api/lookup/find'),
    );
  });

  it('reuses the starting TMDB id for person details when omitted', () => {
    let result: unknown;
    repository.getPersonDetails(1190668).subscribe((value) => (result = value));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/trakt/search/tmdb/1190668') && req.params.get('type') === 'person',
      )
      .flush([{ type: 'person', person }]);
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/people/5'))
      .flush({ ...person, ids: { trakt: 5 } });

    expect(result).toMatchObject({ id: 1190668, name: 'Timothée Chalamet' });
    http.expectNone((req) => req.url.includes('/api/lookup'));
  });

  it('resolves missing ids in search results preserving score order', () => {
    let result: unknown;
    repository.search('fallback', 1).subscribe((value) => (result = value));

    const missing = {
      ...movie,
      title: 'Search Fallback',
      ids: { trakt: 60, imdb: 'tt0606060' },
    };
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/search/movie'))
      .flush(
        [
          { type: 'movie', score: 10, movie },
          { type: 'movie', score: 90, movie: missing },
        ],
        paginationHeaders(1, 1, 2),
      );
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/search/show'))
      .flush([], paginationHeaders(1, 0, 0));

    http
      .expectOne((req) => req.url.endsWith('/api/lookup/find/tt0606060'))
      .flush({ movie_results: [{ id: 666 }], tv_results: [] });

    expect(result).toMatchObject({
      items: [
        { id: 666, type: 'movie', title: 'Search Fallback' },
        { id: 438631, type: 'movie', title: 'Dune' },
      ],
    });
  });

  it('resolves missing ids in trending preserving watcher order', () => {
    let result: unknown;
    repository.getTrending().subscribe((value) => (result = value));

    const missing = {
      ...movie,
      title: 'Trending Fallback',
      ids: { trakt: 70, imdb: 'tt0707070' },
    };
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/movies/trending'))
      .flush([
        { watchers: 5, movie },
        { watchers: 20, movie: missing },
      ]);
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/shows/trending'))
      .flush([{ watchers: 10, show }]);

    http
      .expectOne((req) => req.url.endsWith('/api/lookup/find/tt0707070'))
      .flush({ movie_results: [{ id: 777 }], tv_results: [] });

    expect(result).toMatchObject({
      items: [
        { id: 777, type: 'movie' },
        { id: 84773, type: 'tv' },
        { id: 438631, type: 'movie' },
      ],
    });
  });

  it('resolves missing ids in person credits', () => {
    let result: unknown;
    repository.getPersonCredits(1190668).subscribe((value) => (result = value));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/trakt/search/tmdb/1190668') && req.params.get('type') === 'person',
      )
      .flush([{ type: 'person', person }]);

    const missing = {
      ...movie,
      title: 'Credit Fallback',
      ids: { trakt: 80, imdb: 'tt0808080' },
    };
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/people/5/movies'))
      .flush({
        cast: [
          { character: 'Existing', movie },
          { character: 'Resolved', movie: missing },
        ],
        crew: {},
      });
    http
      .expectOne((req) => req.url.endsWith('/api/trakt/people/5/shows'))
      .flush({ cast: [{ character: 'Show', show }], crew: {} });

    http
      .expectOne((req) => req.url.endsWith('/api/lookup/find/tt0808080'))
      .flush({ movie_results: [{ id: 880 }], tv_results: [] });

    expect(result).toMatchObject([
      { character: 'Existing', media: { id: 438631, type: 'movie' } },
      { character: 'Resolved', media: { id: 880, type: 'movie' } },
      { character: 'Show', media: { id: 84773, type: 'tv' } },
    ]);
  });
});
