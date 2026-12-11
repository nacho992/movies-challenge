import { expect, test, type Page } from '@playwright/test';

const pagedAt = (page: number, totalPages: number, results: unknown[]) => ({
  page,
  total_pages: totalPages,
  total_results: results.length,
  results,
});

const paged = (results: unknown[]) => pagedAt(1, 1, results);

const moviePopular = {
  id: 1,
  title: 'Peli Popular',
  original_title: 'Peli Popular',
  overview: 'Sinopsis de prueba.',
  poster_path: '/movie-popular.jpg',
  backdrop_path: null,
  release_date: '2020-01-01',
  vote_average: 7,
  vote_count: 1,
  popularity: 10,
  genre_ids: [],
  adult: false,
};

const movieTop = { ...moviePopular, id: 2, title: 'Peli Top' };

const tvPopular = {
  id: 3,
  name: 'Serie Popular',
  original_name: 'Serie Popular',
  overview: 'Sinopsis de prueba.',
  poster_path: '/tv-popular.jpg',
  backdrop_path: null,
  first_air_date: '2020-01-01',
  vote_average: 7,
  vote_count: 1,
  popularity: 10,
  genre_ids: [],
};

const tvTop = { ...tvPopular, id: 4, name: 'Serie Top' };
const tvAiring = { ...tvPopular, id: 5, name: 'Serie Airing' };

async function mockLists(page: Page): Promise<void> {
  await page.route('**/api/tmdb/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/tmdb/', '');

    switch (path) {
      case 'movie/popular':
        return route.fulfill({ json: paged([moviePopular]) });
      case 'movie/top_rated':
        return route.fulfill({ json: paged([movieTop]) });
      case 'tv/popular':
        return route.fulfill({ json: paged([tvPopular]) });
      case 'tv/top_rated':
        return route.fulfill({ json: paged([tvTop]) });
      case 'tv/airing_today':
        return route.fulfill({ json: paged([tvAiring]) });
      default:
        return route.fulfill({ json: paged([]) });
    }
  });
}

test('movie and tv list routes use their own endpoints', async ({ page }) => {
  await mockLists(page);

  await page.goto('/movies/popular');
  await expect(page.getByRole('link', { name: 'Peli Popular' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Serie Popular' })).toBeHidden();

  await page.goto('/movies/top-rate');
  await expect(page.getByRole('link', { name: 'Peli Top' })).toBeVisible();

  await page.goto('/tv-series/popular');
  await expect(page.getByRole('link', { name: 'Serie Popular' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Peli Popular' })).toBeHidden();

  await page.goto('/tv-series/top-rate');
  await expect(page.getByRole('link', { name: 'Serie Top' })).toBeVisible();

  await page.goto('/tv-series/airing-today');
  await expect(page.getByRole('link', { name: 'Serie Airing' })).toBeVisible();
});

test('grids drop titles without a synopsis', async ({ page }) => {
  await page.route('**/api/tmdb/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/tmdb/', '');

    if (path === 'movie/popular') {
      return route.fulfill({
        json: paged([
          moviePopular,
          { ...moviePopular, id: 9, title: 'Peli Sin Sinopsis', overview: '' },
        ]),
      });
    }

    return route.fulfill({ json: paged([]) });
  });

  await page.goto('/movies/popular');

  await expect(page.getByRole('link', { name: 'Peli Popular' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Peli Sin Sinopsis' })).toHaveCount(0);
});

test('grid loads the second page when the sentinel scrolls into view', async ({ page }) => {
  const movieSecondPage = { ...moviePopular, id: 999, title: 'Peli Página Dos' };
  // Enough cards to push the sentinel below the fold, so the second page only
  // arrives after scrolling.
  const firstPage = Array.from({ length: 24 }, (_, i) => ({
    ...moviePopular,
    id: 100 + i,
    title: `Peli Primera Página ${i + 1}`,
  }));

  await page.route('**/api/tmdb/**', (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/api/tmdb/', '');
    const pageNo = Number(url.searchParams.get('page') ?? '1');

    if (path === 'movie/popular') {
      return route.fulfill({
        json: pageNo >= 2 ? pagedAt(2, 2, [movieSecondPage]) : pagedAt(1, 2, firstPage),
      });
    }

    return route.fulfill({ json: paged([]) });
  });

  await page.goto('/movies/popular');

  await expect(
    page.getByRole('link', { name: 'Peli Primera Página 1', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Peli Página Dos' })).toHaveCount(0);

  await page.locator('.sentinel').scrollIntoViewIfNeeded();

  await expect(page.getByRole('link', { name: 'Peli Página Dos' })).toBeVisible();
});

test('nav popover links load the right movie and tv lists', async ({ page }) => {
  await mockLists(page);
  await page.goto('/movies/popular');
  await expect(page.getByRole('link', { name: 'Peli Popular' })).toBeVisible();

  await page.getByRole('button', { name: 'Películas' }).click();
  await page
    .getByRole('menu', { name: 'Películas' })
    .getByRole('menuitem', { name: 'Mejor calificadas' })
    .click();

  await expect(page).toHaveURL(/\/movies\/top-rate$/);
  await expect(page.getByRole('link', { name: 'Peli Top' })).toBeVisible();

  await page.getByRole('button', { name: 'Series' }).click();
  await page
    .getByRole('menu', { name: 'Series' })
    .getByRole('menuitem', { name: 'Populares' })
    .click();

  await expect(page).toHaveURL(/\/tv-series\/popular$/);
  await expect(page.getByRole('link', { name: 'Serie Popular' })).toBeVisible();
});
