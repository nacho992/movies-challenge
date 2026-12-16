import { expect, test } from './fixtures';

// Keep the shell tests deterministic: no network, no credentials.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/lookup/**', (route) =>
    route.fulfill({ status: 404, json: { error: 'not mocked' } }),
  );
  await page.route('**/api/trakt/**', (route) =>
    route.fulfill({ status: 401, json: { error: 'Unauthorized' } }),
  );
  await page.route('**/api/ai/**', (route) =>
    route.fulfill({ status: 503, json: { detail: 'unavailable' } }),
  );
});

test('home renders the shell and main sections', async ({ page }) => {
  await page.goto('/home');

  await expect(page.locator('app-nav-bar')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Movies Challenge en Trakt, ir al inicio' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Lo más popular' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tendencias' })).toBeVisible();
});

test('movies grid route resolves', async ({ page }) => {
  await page.goto('/movies/popular');

  await expect(page.getByRole('heading', { name: 'Películas más populares' })).toBeVisible();
});

test('search route resolves with a query', async ({ page }) => {
  await page.goto('/search-result?q=dune');

  await expect(page.getByRole('heading', { name: /Resultados para/ })).toBeVisible();
});

test('details routes show a friendly error when the API fails', async ({ page }) => {
  await page.goto('/movies-details/438631');
  await expect(page.getByRole('heading', { name: 'No pudimos cargar los detalles' })).toBeVisible();

  await page.goto('/series-details/1396');
  await expect(page.getByRole('heading', { name: 'No pudimos cargar los detalles' })).toBeVisible();
});

test('unknown routes fall back to home', async ({ page }) => {
  await page.goto('/this-route-does-not-exist');

  await expect(page).toHaveURL(/\/home$/);
});
