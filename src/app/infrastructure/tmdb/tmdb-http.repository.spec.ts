import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { TmdbHttpRepository } from './tmdb-http.repository';

const pagedResponse = {
  page: 1,
  total_pages: 1,
  total_results: 0,
  results: [],
};

const movieDetails = {
  id: 438631,
  title: 'Dune',
  overview: 'Spice.',
  poster_path: null,
  backdrop_path: null,
  vote_average: 8,
  vote_count: 1000,
  runtime: 155,
  status: 'Released',
  tagline: null,
  release_date: '2021-10-22',
  genres: [],
};

describe('TmdbHttpRepository endpoints', () => {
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

  it('uses tv endpoints for the tv port methods', () => {
    repository.getPopularTv(1).subscribe();
    http
      .expectOne(
        (request) =>
          request.url.endsWith('/api/tmdb/tv/popular') && request.params.get('page') === '1',
      )
      .flush(pagedResponse);

    repository.getAiringTodayTv(1).subscribe();
    http
      .expectOne((request) => request.url.endsWith('/api/tmdb/tv/airing_today'))
      .flush(pagedResponse);

    repository.getTopRatedTv(1).subscribe();
    http
      .expectOne((request) => request.url.endsWith('/api/tmdb/tv/top_rated'))
      .flush(pagedResponse);

    repository.getTvDetails(84773).subscribe();
    http
      .expectOne((request) => request.url.endsWith('/api/tmdb/tv/84773'))
      .flush({
        id: 84773,
        name: 'El Señor de los Anillos: Los Anillos de Poder',
        overview: '',
        poster_path: null,
        backdrop_path: null,
        vote_average: 0,
        vote_count: 0,
        number_of_seasons: 1,
        number_of_episodes: 1,
        status: 'Returning Series',
        tagline: null,
        first_air_date: null,
        last_air_date: null,
        genres: [],
      });
  });

  it('keeps movie endpoints for the movie port methods', () => {
    repository.getPopular(1).subscribe();
    http
      .expectOne(
        (request) =>
          request.url.endsWith('/api/tmdb/movie/popular') && request.params.get('page') === '1',
      )
      .flush(pagedResponse);

    repository.getTopRated(1).subscribe();
    http
      .expectOne((request) => request.url.endsWith('/api/tmdb/movie/top_rated'))
      .flush(pagedResponse);

    repository.getDetails(438631).subscribe();
    http
      .expectOne((request) => request.url.endsWith('/api/tmdb/movie/438631'))
      .flush({
        id: 438631,
        title: 'Dune',
        overview: '',
        poster_path: null,
        backdrop_path: null,
        vote_average: 0,
        vote_count: 0,
        runtime: null,
        status: null,
        tagline: null,
        release_date: null,
        genres: [],
      });
  });

  it('asks details for stills, cast and trailers in a single request', () => {
    repository.getDetails(438631).subscribe();

    http
      .expectOne((request) => {
        expect(request.url.endsWith('/api/tmdb/movie/438631')).toBe(true);
        expect(request.params.get('append_to_response')).toBe('images,credits,videos');
        expect(request.params.get('include_video_language')).toBe('es,en,null');
        return true;
      })
      .flush({ ...movieDetails });
  });

  it('reuses an identical request inside the freshness window', () => {
    repository.getPopular(1).subscribe();
    repository.getPopular(1).subscribe();

    // The second subscriber joins the first request instead of asking again.
    http
      .expectOne(
        (request) =>
          request.url.endsWith('/api/tmdb/movie/popular') && request.params.get('page') === '1',
      )
      .flush(pagedResponse);
  });

  it('fetches reviews through the tmdb proxy without a language filter', () => {
    repository.getReviews('movie', 550, 2).subscribe();
    http
      .expectOne(
        (request) =>
          request.url.endsWith('/api/tmdb/movie/550/reviews') &&
          request.params.get('page') === '2' &&
          request.params.get('language') === null,
      )
      .flush(pagedResponse);
  });
});
