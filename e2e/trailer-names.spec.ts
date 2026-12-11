import { expect, test } from '@playwright/test';

const LONG_NAME =
  'Tráiler oficial final extendido en 4K con subtítulos en español latino — Combo promocional exclusivo Parte 1 de 3: la historia completa hasta ahora resumida';

const detailsPayload = {
  id: 438631,
  title: 'Dune',
  overview: 'Paul Atreides viaja al planeta más peligroso del universo.',
  poster_path: '/poster.jpg',
  backdrop_path: '/backdrop.jpg',
  vote_average: 8.1,
  vote_count: 1000,
  runtime: 155,
  status: 'Released',
  release_date: '2021-10-22',
  genres: [{ id: 878, name: 'Ciencia ficción' }],
  images: { backdrops: [], posters: [], logos: [] },
  credits: { cast: [] },
  videos: {
    results: [
      {
        id: 'v1',
        key: 'abc123',
        name: LONG_NAME,
        site: 'YouTube',
        type: 'Trailer',
        official: true,
        iso_639_1: 'es',
      },
    ],
  },
};

test('the trailers tab ellipsizes long names without breaking the layout', async ({ page }) => {
  await page.route('**/api/tmdb/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/tmdb/', '');
    if (path.startsWith('movie/438631')) {
      return route.fulfill({ json: detailsPayload });
    }
    return route.fulfill({ json: {} });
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
