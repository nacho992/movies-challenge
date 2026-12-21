import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { TmdbHttpRepository } from './tmdb-http.repository';
import type { TmdbMovieDetailsDto, TmdbTvDetailsDto } from './tmdb.dto';

const movieResponse: TmdbMovieDetailsDto = {
  id: 438631,
  title: 'Duna',
  original_title: 'Dune',
  overview: 'Paul Atreides viaja al planeta más peligroso del universo.',
  tagline: 'Más allá del miedo, el destino aguarda.',
  poster_path: '/poster.jpg',
  backdrop_path: '/backdrop.jpg',
  genres: [{ id: 878, name: 'Ciencia ficción' }],
  vote_average: 8.2,
  vote_count: 1234,
  status: 'Released',
  release_date: '2021-10-22',
  runtime: 155,
  credits: {
    cast: [{ id: 20, name: 'Zendaya', character: 'Chani', profile_path: '/zendaya.jpg', order: 0 }],
  },
  videos: {
    results: [
      {
        id: 'v-es',
        key: 'es-key',
        name: 'Tráiler oficial',
        site: 'YouTube',
        type: 'trailer',
        official: true,
        iso_639_1: 'es',
      },
    ],
  },
  images: {
    backdrops: [
      { file_path: '/still.jpg', width: 1920, height: 1080, iso_639_1: null, vote_average: 9 },
    ],
  },
};

const tvResponse: TmdbTvDetailsDto = {
  id: 1396,
  name: 'Breaking Bad',
  original_name: 'Breaking Bad',
  overview: 'Un profesor de química con cáncer terminal.',
  tagline: 'Vive libre o muere.',
  genres: [{ id: 18, name: 'Drama' }],
  vote_average: 9.5,
  vote_count: 15000,
  status: 'Ended',
  first_air_date: '2008-01-20',
  last_air_date: '2013-09-29',
  episode_run_time: [45],
  number_of_seasons: 5,
  number_of_episodes: 62,
};

describe('TmdbHttpRepository', () => {
  let repository: TmdbHttpRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [TmdbHttpRepository, provideHttpClient(), provideHttpClientTesting()],
    });

    repository = TestBed.inject(TmdbHttpRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('fetches movie details in es-MX with one appended request', () => {
    let result: unknown;
    repository.getDetails('movie', 438631, 'es').subscribe((value) => (result = value));

    const request = http.expectOne(
      (req) =>
        req.url.endsWith('/api/lookup/movie/438631') &&
        req.params.get('language') === 'es-MX' &&
        req.params.get('append_to_response') === 'credits,videos,images' &&
        req.params.get('include_image_language') === 'es,en,null' &&
        req.params.get('include_video_language') === 'es,en,null',
    );
    request.flush(movieResponse);

    expect(result).toMatchObject({
      id: 438631,
      type: 'movie',
      title: 'Dune',
      overview: 'Paul Atreides viaja al planeta más peligroso del universo.',
      tagline: 'Más allá del miedo, el destino aguarda.',
      genres: [{ id: 878, name: 'Ciencia ficción' }],
      cast: [{ id: 20, name: 'Zendaya', character: 'Chani' }],
      videos: [{ key: 'es-key', language: 'es' }],
      images: [{ path: '/still.jpg' }],
    });
    http.expectNone(() => true);
  });

  it('fetches show details in en-US', () => {
    let result: unknown;
    repository.getDetails('tv', 1396, 'en').subscribe((value) => (result = value));

    const request = http.expectOne(
      (req) =>
        req.url.endsWith('/api/lookup/tv/1396') &&
        req.params.get('language') === 'en-US' &&
        req.params.get('append_to_response') === 'credits,videos,images',
    );
    request.flush(tvResponse);

    expect(result).toMatchObject({
      id: 1396,
      type: 'tv',
      title: 'Breaking Bad',
      seasons: 5,
      episodes: 62,
      releaseDate: '2008-01-20',
      endDate: '2013-09-29',
      runtimeMinutes: 45,
    });
  });

  it('fetches only the localized overview and caches it per language', () => {
    let first: unknown;
    let second: unknown;
    repository.getOverview('movie', 687163, 'es').subscribe((value) => (first = value));
    repository.getOverview('movie', 687163, 'es').subscribe((value) => (second = value));

    const request = http.expectOne(
      (req) =>
        req.url.endsWith('/api/lookup/movie/687163') &&
        req.params.get('language') === 'es-MX' &&
        !req.params.has('append_to_response'),
    );
    request.flush({ id: 687163, overview: '  Sinopsis localizada  ' });

    expect(first).toBe('Sinopsis localizada');
    expect(second).toBe('Sinopsis localizada');

    let tv: unknown;
    repository.getOverview('tv', 1396, 'en').subscribe((value) => (tv = value));
    http
      .expectOne(
        (req) => req.url.endsWith('/api/lookup/tv/1396') && req.params.get('language') === 'en-US',
      )
      .flush({ id: 1396, overview: 'English synopsis.' });
    expect(tv).toBe('English synopsis.');
  });

  it('returns null when the overview is empty or the request fails', () => {
    let empty: unknown;
    repository.getOverview('movie', 1, 'es').subscribe((value) => (empty = value));
    http
      .expectOne((req) => req.url.endsWith('/api/lookup/movie/1'))
      .flush({ id: 1, overview: '   ' });
    expect(empty).toBeNull();

    let failed: unknown;
    repository.getOverview('tv', 2, 'es').subscribe((value) => (failed = value));
    http
      .expectOne((req) => req.url.endsWith('/api/lookup/tv/2'))
      .flush({ status_message: 'not found' }, { status: 404, statusText: 'Not Found' });
    expect(failed).toBeNull();
  });

  it('fetches a localized person biography and returns null when unavailable', () => {
    let result: unknown;
    repository.getBiography(287, 'es').subscribe((value) => (result = value));
    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/lookup/person/287') && req.params.get('language') === 'es-MX',
      )
      .flush({ biography: '  Biografía en español  ' });
    expect(result).toBe('Biografía en español');

    let empty: unknown;
    repository.getBiography(288, 'es').subscribe((value) => (empty = value));
    http.expectOne((req) => req.url.endsWith('/api/lookup/person/288')).flush({ biography: '   ' });
    expect(empty).toBeNull();

    let failed: unknown;
    repository.getBiography(289, 'en').subscribe((value) => (failed = value));
    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/lookup/person/289') && req.params.get('language') === 'en-US',
      )
      .flush({ status_message: 'not found' }, { status: 404, statusText: 'Not Found' });
    expect(failed).toBeNull();
  });

  it('caches details per language and clears a failed response from the cache', () => {
    let first: unknown;
    let second: unknown;
    repository.getDetails('movie', 438631, 'es').subscribe((value) => (first = value));
    repository.getDetails('movie', 438631, 'es').subscribe((value) => (second = value));

    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/lookup/movie/438631') && req.params.get('language') === 'es-MX',
      )
      .flush(movieResponse);

    expect(first).toMatchObject({ id: 438631 });
    expect(second).toMatchObject({ id: 438631 });

    let english: unknown;
    repository.getDetails('movie', 438631, 'en').subscribe((value) => (english = value));
    http
      .expectOne(
        (req) =>
          req.url.endsWith('/api/lookup/movie/438631') && req.params.get('language') === 'en-US',
      )
      .flush({ ...movieResponse, tagline: 'Fear is the mind-killer.' });

    expect(english).toMatchObject({ tagline: 'Fear is the mind-killer.' });

    let failed = false;
    repository.getDetails('movie', 999, 'es').subscribe({
      error: () => (failed = true),
    });
    http
      .expectOne((req) => req.url.endsWith('/api/lookup/movie/999'))
      .flush({ status_message: 'not found' }, { status: 404, statusText: 'Not Found' });
    expect(failed).toBe(true);

    let retried = false;
    repository.getDetails('movie', 999, 'es').subscribe({
      error: () => (retried = true),
    });
    http
      .expectOne((req) => req.url.endsWith('/api/lookup/movie/999'))
      .flush({ status_message: 'not found' }, { status: 404, statusText: 'Not Found' });
    expect(retried).toBe(true);
  });
});
