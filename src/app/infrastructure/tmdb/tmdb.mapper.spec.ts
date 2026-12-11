import { describe, expect, it } from 'vitest';

import {
  dedupePersonCredits,
  mapCast,
  mapCredits,
  mapImages,
  mapMixed,
  mapMovie,
  mapMovieDetails,
  mapPaged,
  mapPersonCredit,
  mapPersonDetails,
  mapReview,
  mapTv,
  mapTvDetails,
  mapVideo,
  mapVideos,
} from './tmdb.mapper';
import type {
  TmdbCastDto,
  TmdbCombinedCreditDto,
  TmdbImageDto,
  TmdbMixedDto,
  TmdbMovieDetailsDto,
  TmdbMovieDto,
  TmdbPersonDetailsDto,
  TmdbReviewDto,
  TmdbTvDetailsDto,
  TmdbTvDto,
  TmdbVideoDto,
  TmdbVideosDto,
} from './tmdb.dto';

const movie: TmdbMovieDto = {
  id: 1,
  title: 'Dune',
  original_title: 'Dune',
  overview: 'Spice.',
  poster_path: '/poster.jpg',
  backdrop_path: null,
  release_date: '2021-10-22',
  vote_average: 8.1,
  vote_count: 1000,
  popularity: 42,
  genre_ids: [878],
  adult: false,
};

const tv: TmdbTvDto = {
  id: 2,
  name: 'Severance',
  original_name: 'Severance',
  overview: 'Work.',
  poster_path: null,
  backdrop_path: '/backdrop.jpg',
  first_air_date: '2022-02-18',
  vote_average: 8.7,
  vote_count: 500,
  popularity: 30,
  genre_ids: [18],
};

describe('tmdb mapper', () => {
  it('maps a movie to a normalized summary', () => {
    expect(mapMovie(movie)).toMatchObject({
      id: 1,
      type: 'movie',
      title: 'Dune',
      posterPath: '/poster.jpg',
      backdropPath: null,
      releaseDate: '2021-10-22',
      voteAverage: 8.1,
    });
  });

  it('maps a tv show to a normalized summary', () => {
    expect(mapTv(tv)).toMatchObject({
      id: 2,
      type: 'tv',
      title: 'Severance',
      releaseDate: '2022-02-18',
    });
  });

  it('infers the media type of mixed results', () => {
    const dto: TmdbMixedDto = { id: 3, media_type: 'tv', name: 'The Bear' };
    expect(mapMixed(dto)).toMatchObject({ id: 3, type: 'tv', title: 'The Bear' });
  });

  it('maps paged responses', () => {
    const page = mapPaged(
      { page: 2, total_pages: 5, total_results: 100, results: [movie] },
      mapMovie,
    );

    expect(page.page).toBe(2);
    expect(page.totalPages).toBe(5);
    expect(page.totalResults).toBe(100);
    expect(page.items).toHaveLength(1);
  });

  it('maps movie details including runtime and genres', () => {
    const dto: TmdbMovieDetailsDto = {
      id: 1,
      title: 'Dune',
      overview: 'Spice.',
      poster_path: '/poster.jpg',
      backdrop_path: null,
      vote_average: 8.1,
      vote_count: 1000,
      runtime: 155,
      status: 'Released',
      tagline: 'Beyond fear.',
      release_date: '2021-10-22',
      genres: [{ id: 878, name: 'Science Fiction' }],
      credits: {
        cast: [
          { id: 1, name: 'Zendaya', character: 'Chani', profile_path: '/z.jpg', order: 0 },
          { id: 2, name: 'Extra', character: 'Aldeano', profile_path: null, order: 1 },
        ],
      },
      videos: {
        results: [
          {
            id: 'en',
            key: 'en-key',
            name: 'Trailer',
            site: 'YouTube',
            type: 'Trailer',
            official: true,
            iso_639_1: 'en',
          },
          {
            id: 'es',
            key: 'es-key',
            name: 'Tráiler oficial',
            site: 'YouTube',
            type: 'Trailer',
            official: true,
            iso_639_1: 'es',
          },
        ],
      },
    };

    const details = mapMovieDetails(dto);

    expect(details).toMatchObject({
      type: 'movie',
      runtimeMinutes: 155,
      seasons: null,
      genres: [{ id: 878, name: 'Science Fiction' }],
    });
    // Portraits only: the Elenco tab renders profile photos.
    expect(details.cast).toHaveLength(1);
    expect(details.cast[0]).toMatchObject({ name: 'Zendaya' });
    // Spanish wins when it exists.
    expect(details.videos.map((video) => video.language)).toEqual(['es']);
  });

  it('keeps English videos when there is no Spanish trailer', () => {
    const videos: TmdbVideosDto = {
      results: [
        {
          id: 'en',
          key: 'en-key',
          name: 'Trailer',
          site: 'YouTube',
          type: 'Trailer',
          official: true,
          iso_639_1: 'en',
        },
      ],
    };

    expect(mapVideos(videos).map((video) => video.language)).toEqual(['en']);
    expect(mapCredits(undefined)).toEqual([]);
  });

  it('maps tv details including seasons', () => {
    const dto: TmdbTvDetailsDto = {
      id: 2,
      name: 'Severance',
      overview: 'Work.',
      poster_path: null,
      backdrop_path: '/backdrop.jpg',
      vote_average: 8.7,
      vote_count: 500,
      number_of_seasons: 2,
      number_of_episodes: 19,
      status: 'Returning Series',
      tagline: null,
      first_air_date: '2022-02-18',
      last_air_date: '2025-03-21',
      genres: [{ id: 18, name: 'Drama' }],
    };

    expect(mapTvDetails(dto)).toMatchObject({
      type: 'tv',
      seasons: 2,
      episodes: 19,
      endDate: '2025-03-21',
    });
  });

  it('maps cast and videos', () => {
    const cast: TmdbCastDto = {
      id: 9,
      name: 'Zendaya',
      character: 'Chani',
      profile_path: '/z.jpg',
      order: 2,
    };
    const video: TmdbVideoDto = {
      id: 'v1',
      key: 'abc',
      name: 'Trailer',
      site: 'YouTube',
      type: 'Trailer',
      official: true,
      iso_639_1: 'es',
    };

    expect(mapCast(cast)).toMatchObject({ name: 'Zendaya', character: 'Chani' });
    expect(mapVideo(video)).toMatchObject({ key: 'abc', site: 'YouTube', official: true });
  });

  it('maps person details and combined credits', () => {
    const personDto: TmdbPersonDetailsDto = {
      id: 1190668,
      name: 'Timothée Chalamet',
      biography: 'Actor.',
      profile_path: '/person.jpg',
      birthday: '1995-12-27',
      deathday: null,
      place_of_birth: 'Nueva York',
      known_for_department: 'Acting',
    };

    const creditDto: TmdbCombinedCreditDto = {
      id: 438631,
      media_type: 'movie',
      title: 'Dune',
      release_date: '2021-10-22',
      poster_path: '/poster.jpg',
      vote_average: 8.1,
      popularity: 50,
      genre_ids: [878],
      character: 'Paul Atreides',
    };

    expect(mapPersonDetails(personDto)).toMatchObject({
      name: 'Timothée Chalamet',
      profilePath: '/person.jpg',
      knownForDepartment: 'Acting',
    });
    expect(mapPersonCredit(creditDto)).toMatchObject({
      character: 'Paul Atreides',
      media: { type: 'movie', title: 'Dune', id: 438631 },
    });
  });

  it('dedupes person credits by media type and id', () => {
    const credit = (type: 'movie' | 'tv', id: number) =>
      mapPersonCredit({ id, media_type: type, title: 'X', name: 'X' });

    const deduped = dedupePersonCredits([
      credit('tv', 1667),
      credit('tv', 1667),
      credit('movie', 438631),
    ]);

    expect(deduped).toHaveLength(2);
  });
});

describe('mapImages', () => {
  const still = (path: string | null, vote = 0): TmdbImageDto => ({
    file_path: path,
    width: 1920,
    height: 1080,
    iso_639_1: null,
    vote_average: vote,
    vote_count: 1,
    aspect_ratio: 1.78,
  });

  it('puts the hero backdrop first and ranks the rest by rating', () => {
    const images = mapImages('/b.jpg', {
      backdrops: [still('/a.jpg', 1), still('/b.jpg', 9), still('/c.jpg', 5)],
    });

    expect(images.map((image) => image.path)).toEqual(['/b.jpg', '/c.jpg', '/a.jpg']);
  });

  it('drops empty paths and duplicates', () => {
    const images = mapImages(null, {
      backdrops: [still(null), still('/a.jpg'), still('/a.jpg')],
    });

    expect(images.map((image) => image.path)).toEqual(['/a.jpg']);
  });

  it('keeps a hero backdrop that is missing from the image set', () => {
    expect(mapImages('/hero.jpg', { backdrops: [] })).toEqual([
      { path: '/hero.jpg', width: 0, height: 0, language: null, voteAverage: 0 },
    ]);
  });

  it('caps the deck at twelve stills', () => {
    const backdrops = Array.from({ length: 20 }, (_, index) => still(`/s${index}.jpg`, index));

    expect(mapImages(null, { backdrops })).toHaveLength(12);
  });

  it('returns an empty gallery without backdrops or a hero image', () => {
    expect(mapImages(null, undefined)).toEqual([]);
    expect(mapImages(null, { backdrops: [] })).toEqual([]);
  });
});

describe('mapReview', () => {
  it('maps a TMDB review to the camelCase model', () => {
    const dto: TmdbReviewDto = {
      id: '5b1c13b9c3a36848f2026384',
      author: 'Goddard',
      content: 'Pretty awesome movie.',
      created_at: '2018-06-09T17:51:53Z',
      author_details: { username: 'Goddard', rating: 8.5, avatar_path: '/avatar.jpg' },
    };

    expect(mapReview(dto)).toEqual({
      id: '5b1c13b9c3a36848f2026384',
      author: 'Goddard',
      content: 'Pretty awesome movie.',
      createdAt: '2018-06-09T17:51:53Z',
      rating: 8.5,
      avatarPath: '/avatar.jpg',
    });
  });

  it('tolerates missing author details and dates', () => {
    const dto: TmdbReviewDto = { id: 'r1', author: 'anon', content: 'ok' };

    expect(mapReview(dto)).toMatchObject({
      rating: null,
      avatarPath: null,
      createdAt: null,
    });
  });
});
