import { describe, expect, it } from 'vitest';

import { mapTmdbImages, mapTmdbMovieDetails, mapTmdbTvDetails, mapTmdbVideos } from './tmdb.mapper';
import type { TmdbMovieDetailsDto, TmdbTvDetailsDto } from './tmdb.dto';

const movieDto: TmdbMovieDetailsDto = {
  id: 438631,
  title: 'Duna',
  original_title: 'Dune',
  overview: 'Paul Atreides viaja al planeta más peligroso del universo.',
  tagline: 'Más allá del miedo, el destino aguarda.',
  poster_path: '/poster.jpg',
  backdrop_path: '/backdrop.jpg',
  genres: [
    { id: 878, name: 'Ciencia ficción' },
    { id: 12, name: 'Aventura' },
    { id: 878, name: 'Ciencia ficción duplicada' },
  ],
  vote_average: 8.2,
  vote_count: 1234,
  status: 'Released',
  release_date: '2021-10-22',
  runtime: 155,
  credits: {
    cast: [
      {
        id: 20,
        name: 'Zendaya',
        character: 'Chani',
        profile_path: '/zendaya.jpg',
        order: 1,
      },
      {
        id: 21,
        name: 'Sin foto',
        character: 'Extra',
        profile_path: null,
        order: 2,
      },
    ],
  },
  videos: {
    results: [
      {
        id: 'v-en',
        key: 'en-key',
        name: 'Official Trailer',
        site: 'YouTube',
        type: 'trailer',
        official: true,
        iso_639_1: 'en',
      },
      {
        id: 'v-es',
        key: 'es-key',
        name: 'Tráiler oficial',
        site: 'YouTube',
        type: 'teaser',
        official: true,
        iso_639_1: 'es',
      },
    ],
  },
  images: {
    backdrops: [
      {
        file_path: '/still.jpg',
        width: 1920,
        height: 1080,
        iso_639_1: null,
        vote_average: 9,
      },
      {
        file_path: '/poster-backdrop.jpg',
        width: 1080,
        height: 1920,
        iso_639_1: null,
        vote_average: 10,
      },
    ],
    posters: [
      { file_path: '/poster.jpg', width: 1000, height: 1500, iso_639_1: null, vote_average: 8 },
    ],
  },
};

const tvDto: TmdbTvDetailsDto = {
  id: 1396,
  name: 'Breaking Bad',
  original_name: 'Breaking Bad',
  overview: 'Un profesor de química con cáncer terminal.',
  tagline: 'Vive libre o muere.',
  poster_path: '/bb-poster.jpg',
  backdrop_path: '/bb-backdrop.jpg',
  genres: [{ id: 18, name: 'Drama' }],
  vote_average: 9.5,
  vote_count: 15000,
  status: 'Ended',
  first_air_date: '2008-01-20',
  last_air_date: '2013-09-29',
  episode_run_time: [45],
  number_of_seasons: 5,
  number_of_episodes: 62,
  credits: { cast: [] },
  videos: { results: [] },
  images: { backdrops: [] },
};

describe('tmdb mapper', () => {
  it('maps movie details with localized text, base title, cast, videos and gallery', () => {
    const details = mapTmdbMovieDetails(movieDto);

    expect(details).toMatchObject({
      id: 438631,
      type: 'movie',
      // Base/original title stays invariant across UI languages.
      title: 'Dune',
      overview: 'Paul Atreides viaja al planeta más peligroso del universo.',
      tagline: 'Más allá del miedo, el destino aguarda.',
      posterPath: '/poster.jpg',
      backdropPath: '/backdrop.jpg',
      voteAverage: 8.2,
      voteCount: 1234,
      genres: [
        { id: 878, name: 'Ciencia ficción' },
        { id: 12, name: 'Aventura' },
      ],
      releaseDate: '2021-10-22',
      endDate: null,
      runtimeMinutes: 155,
      seasons: null,
      episodes: null,
      status: 'Released',
    });
    expect(details?.cast).toEqual([
      {
        id: 20,
        name: 'Zendaya',
        character: 'Chani',
        profilePath: '/zendaya.jpg',
        order: 1,
      },
    ]);
    expect(details?.videos).toEqual([
      {
        id: 'v-es',
        key: 'es-key',
        name: 'Tráiler oficial',
        site: 'YouTube',
        type: 'Teaser',
        official: true,
        language: 'es',
      },
    ]);
    expect(details?.images).toEqual([
      {
        path: '/still.jpg',
        width: 1920,
        height: 1080,
        language: null,
        voteAverage: 9,
      },
    ]);
  });

  it('falls back to title when original_title is missing and rejects missing ids', () => {
    expect(mapTmdbMovieDetails({ id: 1, title: 'Solo título' })?.title).toBe('Solo título');
    expect(mapTmdbMovieDetails({ id: 1 }, undefined)?.overview).toBe('');
    expect(mapTmdbMovieDetails({ id: 1 }, 99)).toMatchObject({ id: 1 });
    expect(mapTmdbMovieDetails({}, undefined)).toBeNull();
  });

  it('maps show details with dates, episode runtime and season/episode counts', () => {
    const details = mapTmdbTvDetails(tvDto);

    expect(details).toMatchObject({
      id: 1396,
      type: 'tv',
      title: 'Breaking Bad',
      overview: 'Un profesor de química con cáncer terminal.',
      tagline: 'Vive libre o muere.',
      genres: [{ id: 18, name: 'Drama' }],
      releaseDate: '2008-01-20',
      endDate: '2013-09-29',
      runtimeMinutes: 45,
      seasons: 5,
      episodes: 62,
      status: 'Ended',
    });
    expect(mapTmdbTvDetails({ id: 2, original_name: 'Show', name: 'Nombre' })?.title).toBe('Show');
    expect(mapTmdbTvDetails({ id: 2, name: 'Nombre' })?.title).toBe('Nombre');
  });

  it('maps videos with Spanish preference and accepts all YouTube languages as fallback', () => {
    expect(
      mapTmdbVideos({
        results: [
          { id: '1', key: 'en-key', name: 'Trailer', site: 'YouTube', iso_639_1: 'en' },
          { id: '2', key: 'fr-key', name: 'Trailer', site: 'Vimeo', iso_639_1: 'es' },
        ],
      }),
    ).toMatchObject([{ key: 'en-key', site: 'YouTube', language: 'en' }]);

    expect(
      mapTmdbVideos({
        results: [{ id: '1', key: 'en-key', name: 'Trailer', site: 'YouTube', iso_639_1: 'en' }],
      }),
    ).toEqual([
      {
        id: '1',
        key: 'en-key',
        name: 'Trailer',
        site: 'YouTube',
        type: 'Trailer',
        official: false,
        language: 'en',
      },
    ]);
    expect(mapTmdbVideos(undefined)).toEqual([]);
  });
});

describe('TMDB gallery image filtering', () => {
  it('keeps only high-resolution horizontal textless backdrops, deduped by path', () => {
    const stills = mapTmdbImages({
      backdrops: [
        {
          file_path: '/good.jpg',
          width: 1920,
          height: 1080,
          iso_639_1: null,
          vote_average: 9,
        },
        {
          file_path: '/good.jpg',
          width: 1920,
          height: 1080,
          iso_639_1: null,
          vote_average: 9,
        },
        {
          file_path: '/localized.jpg',
          width: 1920,
          height: 1080,
          iso_639_1: 'en',
          vote_average: 10,
        },
        {
          file_path: '/small.jpg',
          width: 640,
          height: 360,
          iso_639_1: null,
          vote_average: 10,
        },
        {
          file_path: '/poster-backdrop.jpg',
          width: 1080,
          height: 1920,
          iso_639_1: null,
          vote_average: 10,
        },
      ],
      posters: [
        {
          file_path: '/poster.jpg',
          width: 1000,
          height: 1500,
          iso_639_1: null,
          vote_average: 10,
        },
      ],
    });

    expect(stills).toEqual([
      {
        path: '/good.jpg',
        width: 1920,
        height: 1080,
        language: null,
        voteAverage: 9,
      },
    ]);
  });

  it('falls back to one language group when no textless backdrop exists', () => {
    const stills = mapTmdbImages({
      backdrops: [
        {
          file_path: '/en.jpg',
          width: 1920,
          height: 1080,
          iso_639_1: 'en',
          vote_average: 8,
        },
        {
          file_path: '/es.jpg',
          width: 1920,
          height: 1080,
          iso_639_1: 'es',
          vote_average: 9,
        },
      ],
      posters: [],
    });

    expect(stills.map((still) => still.path)).toEqual(['/en.jpg']);
  });
});
