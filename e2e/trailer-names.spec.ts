import { expect, test } from './fixtures';

const LONG_NAME =
  'Tráiler oficial final extendido en 4K con subtítulos en español latino — Combo promocional exclusivo Parte 1 de 3: la historia completa hasta ahora resumida';

const movieDto = {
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

test('the trailers tab ellipsizes long names without breaking the layout', async ({ page }) => {
  await page.route('**/api/lookup/**', (route) => route.fulfill({ json: {} }));
  await page.route('**/api/trakt/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/trakt/', '');

    if (path === 'search/tmdb/438631') {
      return route.fulfill({ json: [{ type: 'movie', movie: movieDto }] });
    }
    if (path === 'movies/7') {
      return route.fulfill({ json: movieDto });
    }
    if (path === 'movies/7/people') {
      return route.fulfill({ json: { cast: [] } });
    }
    if (path === 'movies/7/videos') {
      return route.fulfill({
        json: [
          {
            id: 'v1',
            title: LONG_NAME,
            url: 'https://www.youtube.com/watch?v=abc123',
            type: 'trailer',
            official: true,
            language: 'es',
          },
        ],
      });
    }
    return route.fulfill({ json: [] });
  });

  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/movies-details/438631');
  await page.getByRole('tab', { name: 'Tráilers' }).click();

  const name = page.locator('.details__trailer-name');
  await expect(name).toHaveCount(1);

  // The visible text must be ellipsized: the span hides overflow.
  const spanBox = await name.evaluate((el: HTMLElement) => ({
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  }));
  expect(spanBox.scrollWidth).toBeGreaterThan(spanBox.clientWidth);

  // The page must not overflow horizontally because of the trailer row.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);

  // The play badge must stay a circle: flex may not squeeze it.
  const playBox = await page.locator('.details__play').evaluate((el: HTMLElement) => {
    const { width, height } = el.getBoundingClientRect();
    return { width, height };
  });
  expect(Math.abs(playBox.width - playBox.height)).toBeLessThanOrEqual(1);
});
