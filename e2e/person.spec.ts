import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';

const person = {
  name: 'Actor 1',
  ids: { trakt: 5, slug: 'actor-1', tmdb: 1 },
  biography: 'Actor de prueba con una filmografía variada.',
  birthday: '1990-01-01',
  death: null,
  birthplace: 'Madrid',
  known_for_department: 'Acting',
  images: { headshot: ['https://media.trakt.tv/images/actor-1.jpg'] },
};

const movieSummary = {
  title: 'Dune',
  year: 2021,
  ids: { trakt: 7, slug: 'dune-2021', tmdb: 438631 },
  overview: 'Paul Atreides viaja al planeta más peligroso del universo.',
  released: '2021-10-22',
  runtime: 155,
  country: 'us',
  status: 'released',
  rating: 8.1,
  votes: 1000,
  genres: ['science-fiction'],
  language: 'en',
  images: {
    poster: ['https://media.trakt.tv/images/poster.jpg'],
    fanart: ['https://media.trakt.tv/images/backdrop.jpg'],
  },
};

const showSummary = {
  title: 'Serie Uno',
  year: 2020,
  ids: { trakt: 8, slug: 'serie-uno', tmdb: 1399 },
  overview: 'Una serie de prueba.',
  first_aired: '2020-01-01',
  country: 'us',
  rating: 7.5,
  votes: 20,
  genres: ['drama'],
  language: 'en',
  images: { poster: ['https://media.trakt.tv/images/tv.jpg'] },
};

const movieDetails = {
  ...movieSummary,
  images: {
    poster: ['https://media.trakt.tv/images/poster.jpg'],
    fanart: ['https://media.trakt.tv/images/backdrop.jpg'],
  },
};

async function mockPersonApi(page: Page): Promise<void> {
  await page.route('**/api/lookup/**', (route) => route.fulfill({ json: {} }));
  await page.route('https://media.trakt.tv/**', (route) =>
    route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64'),
    }),
  );
  await page.route('**/api/trakt/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/trakt/', '');

    if (path === 'search/tmdb/1') {
      return route.fulfill({ json: [{ type: 'person', person }] });
    }

    if (path === 'people/5') {
      return route.fulfill({ json: person });
    }

    if (path === 'people/5/movies') {
      return route.fulfill({
        json: { cast: [{ character: 'Paul Atreides', movie: movieSummary }], crew: {} },
      });
    }

    if (path === 'people/5/shows') {
      return route.fulfill({
        json: { cast: [{ character: 'Rol', show: showSummary }], crew: {} },
      });
    }

    if (path === 'search/tmdb/438631') {
      return route.fulfill({ json: [{ type: 'movie', movie: movieSummary }] });
    }

    if (path === 'movies/7') {
      return route.fulfill({ json: movieDetails });
    }

    if (path === 'movies/7/people') {
      return route.fulfill({ json: { cast: [] } });
    }

    if (path === 'movies/7/videos' || path === 'movies/7/comments/likes') {
      return route.fulfill({ json: [] });
    }

    return route.fulfill({
      json: [],
      headers: {
        'x-pagination-page': '1',
        'x-pagination-page-count': '0',
        'x-pagination-item-count': '0',
      },
    });
  });
}

test('person page lists movies and series and filters by type', async ({ page }) => {
  await mockPersonApi(page);
  await page.goto('/person/1');

  await expect(page.getByRole('heading', { name: 'Actor 1' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Filmografía' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Dune' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Serie Uno' })).toBeVisible();

  await page.getByRole('tab', { name: 'Películas' }).click();
  await expect(page.getByRole('link', { name: 'Dune' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Serie Uno' })).toBeHidden();

  await page.getByRole('tab', { name: 'Series' }).click();
  await expect(page.getByRole('link', { name: 'Serie Uno' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Dune' })).toBeHidden();

  await page.getByRole('tab', { name: 'Todo' }).click();
  await page.getByRole('link', { name: 'Dune' }).click();

  await expect(page).toHaveURL(/\/movies-details\/438631$/);
});

test('person page shows the shared page skeleton while loading', async ({ page }) => {
  await page.route('**/api/lookup/**', (route) => route.fulfill({ json: {} }));
  await page.route('https://media.trakt.tv/**', (route) =>
    route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64'),
    }),
  );
  await page.route('**/api/trakt/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/trakt/', '');

    if (path === 'search/tmdb/1') {
      return route.fulfill({ json: [{ type: 'person', person }] });
    }

    if (path === 'people/5') {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return route.fulfill({ json: person });
    }

    return route.fulfill({ json: [] });
  });

  await page.goto('/person/1');

  await expect(page.locator('app-page-skeleton')).toBeVisible();
});

test('invalid person ids show a friendly error', async ({ page }) => {
  await mockPersonApi(page);
  await page.goto('/person/not-a-number');

  await expect(page.getByRole('heading', { name: 'No pudimos cargar el perfil' })).toBeVisible();
});
