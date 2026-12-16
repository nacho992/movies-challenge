import { expect, test } from './fixtures';

const movie = {
  title: 'English Title',
  year: 2024,
  ids: { trakt: 501, slug: 'english-title', tmdb: 501 },
  overview: 'English overview.',
  released: '2024-01-01',
  rating: 8,
  votes: 100,
  genres: ['science-fiction'],
  language: 'en',
  country: 'us',
  images: {
    poster: ['https://media.trakt.tv/images/translation-poster.jpg'],
    fanart: ['https://media.trakt.tv/images/translation-backdrop.jpg'],
  },
};

test('fake translator updates dynamic metadata in Spanish and restores English', async ({
  page,
}) => {
  const fallbackRequests: string[] = [];
  page.on('request', (request) => {
    if (/huggingface\.co|cdn\.jsdelivr\.net/.test(request.url())) {
      fallbackRequests.push(request.url());
    }
  });

  await page.addInitScript(() => {
    const scope = globalThis as typeof globalThis & {
      __fakeTranslationMap?: Record<string, string>;
    };
    scope.__fakeTranslationMap = {
      'English Title': 'Título Traducido',
      'English overview.': 'Sinopsis traducida.',
    };
  });

  await page.route('**/api/lookup/**', (route) => route.fulfill({ json: {} }));
  await page.route('https://media.trakt.tv/**', (route) =>
    route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64'),
    }),
  );
  await page.route('**/api/trakt/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/trakt/', '');

    if (path === 'movies/popular') {
      return route.fulfill({
        json: [movie],
        headers: {
          'x-pagination-page': '1',
          'x-pagination-page-count': '1',
          'x-pagination-item-count': '1',
        },
      });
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

  await page.goto('/home');

  // Titles stay in their original language; dynamic overviews are translated.
  await expect(page.locator('.hero__title').first()).toHaveText('English Title');
  await expect(page.getByRole('link', { name: 'Ver English Title' })).toBeVisible();
  await expect(page.locator('.hero__overview').first()).toHaveText('Sinopsis traducida.');

  await page.getByRole('button', { name: 'Cambiar idioma a inglés' }).click();

  await expect(page.locator('.hero__title').first()).toHaveText('English Title');
  await expect(page.locator('.hero__overview').first()).toHaveText('English overview.');
  expect(fallbackRequests).toEqual([]);

  await page.getByRole('button', { name: 'Switch language to Spanish' }).click();
  await expect(page.getByText('Las traducciones son automáticas con IA.')).toBeVisible();
});
