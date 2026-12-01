import { expect, test, type Page } from '@playwright/test';

const person = {
  id: 1,
  name: 'Actor 1',
  biography: 'Actor de prueba con una filmografía variada.',
  profile_path: '/actor-1.jpg',
  birthday: '1990-01-01',
  deathday: null,
  place_of_birth: 'Madrid',
  known_for_department: 'Acting',
};

const movieDetails = {
  id: 438631,
  title: 'Dune',
  overview: 'Paul Atreides viaja al planeta más peligroso del universo.',
  poster_path: '/poster.jpg',
  backdrop_path: '/backdrop.jpg',
  vote_average: 8.1,
  vote_count: 1000,
  runtime: 155,
  status: 'Released',
  tagline: null,
  release_date: '2021-10-22',
  genres: [],
};

const combinedCredits = {
  cast: [
    {
      id: 438631,
      media_type: 'movie',
      title: 'Dune',
      release_date: '2021-10-22',
      poster_path: '/poster.jpg',
      vote_average: 8.1,
      popularity: 50,
      genre_ids: [878],
      character: 'Paul Atreides',
    },
    {
      id: 1399,
      media_type: 'tv',
      name: 'Serie Uno',
      first_air_date: '2020-01-01',
      poster_path: '/tv.jpg',
      vote_average: 7.5,
      popularity: 20,
      genre_ids: [18],
      character: 'Rol',
    },
  ],
};

async function mockPersonApi(page: Page): Promise<void> {
  await page.route('**/api/tmdb/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/tmdb/', '');

    if (path === 'person/1/combined_credits') {
      return route.fulfill({ json: combinedCredits });
    }

    if (path === 'person/1') {
      return route.fulfill({ json: person });
    }

    if (path === 'movie/438631') {
      return route.fulfill({ json: movieDetails });
    }

    if (path.startsWith('movie/438631/credits')) {
      return route.fulfill({ json: { cast: [] } });
    }

    if (path.startsWith('movie/438631/videos')) {
      return route.fulfill({ json: { results: [] } });
    }

    return route.fulfill({
      json: { page: 1, total_pages: 1, total_results: 0, results: [] },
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
  await page.route('**/api/tmdb/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/api/tmdb/', '');

    if (path === 'person/1') {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return route.fulfill({ json: person });
    }

    return route.fulfill({
      json: { page: 1, total_pages: 1, total_results: 0, results: [] },
    });
  });

  await page.goto('/person/1');

  await expect(page.locator('app-page-skeleton')).toBeVisible();
});

test('invalid person ids show a friendly error', async ({ page }) => {
  await mockPersonApi(page);
  await page.goto('/person/not-a-number');

  await expect(page.getByRole('heading', { name: 'No pudimos cargar el perfil' })).toBeVisible();
});
