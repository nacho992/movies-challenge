import { expect, test } from './fixtures';

test('grid loading skeletons are laid out in multiple columns', async ({ page }) => {
  await page.route('**/api/lookup/**', (route) => route.fulfill({ json: {} }));
  await page.route('**/api/trakt/**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await route.fulfill({
      json: [],
      headers: {
        'x-pagination-page': '1',
        'x-pagination-page-count': '0',
        'x-pagination-item-count': '0',
      },
    });
  });

  await page.goto('/movies/popular');

  const skeletons = page.locator('.skeleton-grid .skeleton');
  await expect(skeletons).toHaveCount(12);
  await expect(skeletons.first()).toBeVisible();

  const columns = await skeletons.evaluateAll((elements) => {
    const positions = elements.map((element) => Math.round(element.getBoundingClientRect().x));
    return new Set(positions).size;
  });

  expect(columns).toBeGreaterThan(1);
});

test('nav menu closes on outside click and Escape', async ({ page }) => {
  await page.route('**/api/lookup/**', (route) => route.fulfill({ json: {} }));
  await page.route('**/api/trakt/**', (route) =>
    route.fulfill({ status: 401, json: { error: 'Unauthorized' } }),
  );
  await page.goto('/home');

  const trigger = page.getByRole('button', { name: 'Películas' });
  const menu = page.getByRole('menu', { name: 'Películas' });

  await trigger.click();
  await expect(menu).toBeVisible();

  await page.mouse.click(20, 400);
  await expect(menu).toBeHidden();

  await trigger.click();
  await expect(menu).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});

test('search popover stays open inside the input and closes outside', async ({ page }) => {
  await page.route('**/api/lookup/**', (route) => route.fulfill({ json: {} }));
  await page.route('**/api/trakt/**', (route) =>
    route.fulfill({ status: 401, json: { error: 'Unauthorized' } }),
  );
  await page.goto('/home');

  const input = page.getByRole('searchbox', { name: 'Buscar películas y series' });
  const panel = page.getByRole('dialog', { name: 'Buscador' });

  await input.click();
  await expect(panel).toBeVisible();

  await input.click();
  await expect(panel).toBeVisible();

  await page.mouse.click(20, 500);
  await expect(panel).toBeHidden();

  await input.click();
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
});
