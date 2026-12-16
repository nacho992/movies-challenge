import { type Page, type Route } from '@playwright/test';
import { expect, test } from './fixtures';

const pageHeaders = (page: number, totalPages: number, totalItems: number) => ({
  'x-pagination-page': String(page),
  'x-pagination-page-count': String(totalPages),
  'x-pagination-item-count': String(totalItems),
  'x-pagination-limit': '20',
});

const moviePopular = {
  title: 'Peli Popular',
  year: 2020,
  ids: { trakt: 101, slug: 'peli-popular', tmdb: 1 },
  overview: 'Sinopsis de prueba.',
  released: '2020-01-01',
  rating: 7,
  votes: 1,
  genres: ['drama'],
  language: 'en',
  country: 'us',
  images: {
    poster: ['https://media.trakt.tv/images/movie-popular.jpg'],
  },
};

const movieUpcoming = {
  ...moviePopular,
  ids: { trakt: 102, slug: 'peli-proxima', tmdb: 2 },
  title: 'Peli Próxima',
};

const tvPopular = {
  title: 'Serie Popular',
  year: 2020,
  ids: { trakt: 103, slug: 'serie-popular', tmdb: 3 },
  overview: 'Sinopsis de prueba.',
  first_aired: '2020-01-01',
  rating: 7,
  votes: 1,
  genres: ['drama'],
  language: 'en',
  country: 'us',
  images: {
    poster: ['https://media.trakt.tv/images/tv-popular.jpg'],
  },
};

const tvTrending = {
  ...tvPopular,
  ids: { trakt: 104, slug: 'serie-tendencia', tmdb: 4 },
  title: 'Serie en Tendencia',
};

async function fulfillPage(
  route: Route,
  page: number,
  totalPages: number,
  items: readonly unknown[],
): Promise<void> {
  await route.fulfill({
    json: items,
    headers: pageHeaders(page, totalPages, items.length),
  });
}

async function mockImages(page: Page): Promise<void> {
  await page.route('https://media.trakt.tv/**', (route) =>
    route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64'),
    }),
  );
}

async function mockLists(page: Page): Promise<void> {
  await mockImages(page);
  await page.route('**/api/lookup/**', (route) => route.fulfill({ json: {} }));
  await page.route('**/api/trakt/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/trakt/', '');

    switch (path) {
      case 'movies/popular':
        return fulfillPage(route, 1, 1, [moviePopular]);
      case 'movies/anticipated':
        return fulfillPage(route, 1, 1, [movieUpcoming]);
      case 'shows/popular':
        return fulfillPage(route, 1, 1, [tvPopular]);
      case 'shows/trending':
        return fulfillPage(route, 1, 1, [{ watchers: 12, show: tvTrending }]);
      default:
        return fulfillPage(route, 1, 0, []);
    }
  });
}

test('movie and tv list routes use their own endpoints', async ({ page }) => {
  await mockLists(page);

  await page.goto('/movies/popular');
  await expect(page.getByRole('link', { name: 'Peli Popular' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Serie Popular' })).toBeHidden();

  await page.goto('/movies/upcoming');
  await expect(page.getByRole('link', { name: 'Peli Próxima' })).toBeVisible();

  await page.goto('/tv-series/popular');
  await expect(page.getByRole('link', { name: 'Serie Popular' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Peli Popular' })).toBeHidden();

  await page.goto('/tv-series/trending');
  await expect(page.getByRole('link', { name: 'Serie en Tendencia' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Serie Popular' })).toBeHidden();

  // Removed sections redirect to the surviving list for their media type.
  await page.goto('/movies/top-rate');
  await expect(page).toHaveURL(/\/movies\/popular$/);
  await expect(page.getByRole('link', { name: 'Peli Popular' })).toBeVisible();

  await page.goto('/tv-series/top-rate');
  await expect(page).toHaveURL(/\/tv-series\/popular$/);

  await page.goto('/tv-series/airing-today');
  await expect(page).toHaveURL(/\/tv-series\/popular$/);
});

test('grids drop titles without a synopsis', async ({ page }) => {
  await mockImages(page);
  await page.route('**/api/lookup/**', (route) => route.fulfill({ json: {} }));
  await page.route('**/api/trakt/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/trakt/', '');

    if (path === 'movies/popular') {
      return fulfillPage(route, 1, 1, [
        moviePopular,
        {
          ...moviePopular,
          ids: { trakt: 109, slug: 'peli-sin-sinopsis', tmdb: 9 },
          title: 'Peli Sin Sinopsis',
          overview: '',
        },
      ]);
    }

    return fulfillPage(route, 1, 0, []);
  });

  await page.goto('/movies/popular');

  await expect(page.getByRole('link', { name: 'Peli Popular' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Peli Sin Sinopsis' })).toHaveCount(0);
});

test('grid loads the second page when the sentinel scrolls into view', async ({ page }) => {
  const movieSecondPage = {
    ...moviePopular,
    ids: { trakt: 1999, slug: 'peli-pagina-dos', tmdb: 999 },
    title: 'Peli Página Dos',
  };
  // Enough cards to push the sentinel below the fold, so the second page only
  // arrives after scrolling.
  const firstPage = Array.from({ length: 24 }, (_, i) => ({
    ...moviePopular,
    ids: { trakt: 1100 + i, slug: `peli-primera-${i}`, tmdb: 100 + i },
    title: `Peli Primera Página ${i + 1}`,
  }));

  await mockImages(page);
  await page.route('**/api/lookup/**', (route) => route.fulfill({ json: {} }));
  await page.route('**/api/trakt/**', (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/api/trakt/', '');
    const pageNo = Number(url.searchParams.get('page') ?? '1');

    if (path === 'movies/popular') {
      return pageNo >= 2
        ? fulfillPage(route, 2, 2, [movieSecondPage])
        : fulfillPage(route, 1, 2, firstPage);
    }

    return fulfillPage(route, 1, 0, []);
  });

  await page.goto('/movies/popular');

  await expect(
    page.getByRole('link', { name: 'Peli Primera Página 1', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Peli Página Dos' })).toHaveCount(0);

  await page.locator('.sentinel').scrollIntoViewIfNeeded();

  await expect(page.getByRole('link', { name: 'Peli Página Dos' })).toBeVisible();
});

test('search page renders merged movie and show results from Trakt', async ({ page }) => {
  await mockImages(page);
  await page.route('**/api/lookup/**', (route) => route.fulfill({ json: {} }));
  await page.route('**/api/trakt/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/trakt/', '');

    if (path === 'search/movie') {
      return route.fulfill({
        json: [
          {
            type: 'movie',
            score: 90,
            movie: { ...moviePopular, title: 'Duna' },
          },
        ],
        headers: pageHeaders(1, 1, 1),
      });
    }

    if (path === 'search/show') {
      return route.fulfill({
        json: [
          {
            type: 'show',
            score: 80,
            show: { ...tvPopular, title: 'Duna Serie' },
          },
        ],
        headers: pageHeaders(1, 1, 1),
      });
    }

    return fulfillPage(route, 1, 0, []);
  });

  await page.goto('/search-result?q=duna');

  await expect(page.getByRole('link', { name: 'Duna', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Duna Serie', exact: true })).toBeVisible();
});

test('nav popover links load the right movie and tv lists', async ({ page }) => {
  await mockLists(page);
  await page.goto('/movies/popular');
  await expect(page.getByRole('link', { name: 'Peli Popular' })).toBeVisible();

  await page.getByRole('button', { name: 'Películas' }).click();
  const moviesMenu = page.getByRole('menu', { name: 'Películas' });
  await expect(moviesMenu.getByRole('menuitem')).toHaveText(['Populares', 'Próximos estrenos']);

  await moviesMenu.getByRole('menuitem', { name: 'Próximos estrenos' }).click();
  await expect(page).toHaveURL(/\/movies\/upcoming$/);
  await expect(page.getByRole('link', { name: 'Peli Próxima' })).toBeVisible();

  await page.getByRole('button', { name: 'Series' }).click();
  const seriesMenu = page.getByRole('menu', { name: 'Series' });
  await expect(seriesMenu.getByRole('menuitem')).toHaveText(['Populares', 'Tendencias']);
  await seriesMenu.getByRole('menuitem', { name: 'Tendencias' }).click();

  await expect(page).toHaveURL(/\/tv-series\/trending$/);
  await expect(page.getByRole('link', { name: 'Serie en Tendencia' })).toBeVisible();
});
