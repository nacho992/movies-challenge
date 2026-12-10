import { expect, test, type Page } from '@playwright/test';

const movieSummary = {
  id: 438631,
  title: 'Dune',
  original_title: 'Dune',
  overview: 'Paul Atreides viaja al planeta más peligroso del universo.',
  poster_path: '/poster.jpg',
  backdrop_path: '/backdrop.jpg',
  release_date: '2021-10-22',
  vote_average: 8.1,
  vote_count: 1000,
  popularity: 50,
  genre_ids: [878],
  adult: false,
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
  tagline: 'El miedo es el asesino de la mente.',
  release_date: '2021-10-22',
  genres: [{ id: 878, name: 'Ciencia ficción' }],
  images: {
    backdrops: [
      {
        file_path: '/backdrop.jpg',
        width: 1920,
        height: 1080,
        iso_639_1: null,
        vote_average: 9,
        vote_count: 12,
        aspect_ratio: 1.78,
      },
      {
        file_path: '/still-2.jpg',
        width: 1920,
        height: 1080,
        iso_639_1: null,
        vote_average: 7,
        vote_count: 8,
        aspect_ratio: 1.78,
      },
      {
        file_path: '/still-3.jpg',
        width: 1920,
        height: 1080,
        iso_639_1: 'es',
        vote_average: 5,
        vote_count: 3,
        aspect_ratio: 1.78,
      },
    ],
  },
};

const tvDetails = {
  id: 84773,
  name: 'Serie Correcta',
  overview: 'Una serie de prueba.',
  poster_path: '/tv-poster.jpg',
  backdrop_path: '/tv-backdrop.jpg',
  vote_average: 8,
  vote_count: 100,
  number_of_seasons: 1,
  number_of_episodes: 8,
  status: 'Returning Series',
  tagline: null,
  first_air_date: '2022-09-01',
  last_air_date: '2024-08-29',
  genres: [{ id: 10765, name: 'Sci-Fi & Fantasy' }],
};

const paged = (results: unknown[]) => ({
  page: 1,
  total_pages: 1,
  total_results: results.length,
  results,
});

async function mockTmdb(page: Page): Promise<void> {
  await page.route('**/api/tmdb/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/tmdb/', '');

    if (path.startsWith('movie/438631/videos')) {
      return route.fulfill({
        json: {
          results: [
            {
              id: 'v1',
              key: 'abc123',
              name: 'Trailer oficial',
              site: 'YouTube',
              type: 'Trailer',
              official: true,
              iso_639_1: 'es',
            },
          ],
        },
      });
    }

    if (path.startsWith('movie/438631/credits')) {
      return route.fulfill({
        json: {
          cast: Array.from({ length: 12 }, (_, index) => ({
            id: index + 1,
            name: `Actor ${index + 1}`,
            character: `Personaje ${index + 1}`,
            profile_path: `/profile-${index + 1}.jpg`,
            order: index,
          })),
        },
      });
    }

    if (path === 'person/1/combined_credits') {
      return route.fulfill({
        json: {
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
        },
      });
    }

    if (path === 'person/1') {
      return route.fulfill({
        json: {
          id: 1,
          name: 'Actor 1',
          biography: 'Actor de prueba.',
          profile_path: '/actor-1.jpg',
          birthday: '1990-01-01',
          deathday: null,
          place_of_birth: 'Madrid',
          known_for_department: 'Acting',
        },
      });
    }

    if (path.startsWith('tv/84773/videos')) {
      return route.fulfill({ json: { results: [] } });
    }

    if (path.startsWith('tv/84773/credits')) {
      return route.fulfill({ json: { cast: [] } });
    }

    if (path === 'tv/84773') {
      return route.fulfill({ json: tvDetails });
    }

    if (path === 'movie/84773') {
      return route.fulfill({
        json: { ...movieDetails, id: 84773, title: 'Película Incorrecta' },
      });
    }

    if (path === 'movie/438631') {
      return route.fulfill({ json: movieDetails });
    }

    if (path.startsWith('movie/438631/reviews')) {
      return route.fulfill({
        json: paged([
          {
            id: 'r1',
            author: 'Crítico Uno',
            content: 'Una obra maestra del cine moderno.',
            created_at: '2026-11-20T14:32:11Z',
            author_details: { username: 'critico1', rating: 9, avatar_path: null },
          },
          {
            id: 'r2',
            author: 'Crítica Dos',
            content: 'Me pareció irregular pero memorable.',
            created_at: '2026-10-02T10:00:00Z',
            author_details: { username: 'critica2', rating: null, avatar_path: null },
          },
        ]),
      });
    }

    if (path.startsWith('tv/84773/reviews')) {
      return route.fulfill({
        json: paged([
          {
            id: 'r3',
            author: 'Espectador',
            content: 'Buen episodio piloto.',
            created_at: '2026-09-15T08:00:00Z',
            author_details: { username: 'espectador', rating: 7, avatar_path: null },
          },
        ]),
      });
    }

    if (path.startsWith('trending/all/day')) {
      return route.fulfill({ json: paged([{ ...movieSummary, media_type: 'movie' }]) });
    }

    if (path.startsWith('movie/')) {
      return route.fulfill({ json: paged([movieSummary]) });
    }

    return route.fulfill({ json: paged([]) });
  });
}

test('home renders data from the API', async ({ page }) => {
  await mockTmdb(page);
  await page.goto('/home');

  await expect(page.getByRole('heading', { name: 'Dune' }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Dune' }).first()).toBeVisible();
});

test('details page shows the shared page skeleton while loading', async ({ page }) => {
  await page.route('**/api/tmdb/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/tmdb/', '');

    if (path === 'movie/438631') {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return route.fulfill({ json: movieDetails });
    }

    return route.fulfill({
      json: { page: 1, total_pages: 1, total_results: 0, results: [] },
    });
  });

  await page.goto('/movies-details/438631');

  await expect(page.locator('app-page-skeleton')).toBeVisible();
});

test('details page renders metadata, tabs and the trailer dialog', async ({ page }) => {
  await mockTmdb(page);
  await page.goto('/movies-details/438631');

  await expect(page.getByRole('heading', { name: 'Dune' })).toBeVisible();
  await expect(page.getByText('Ciencia ficción')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Sinopsis' })).toBeVisible();

  await page.getByRole('tab', { name: 'Tráilers' }).click();
  await page.getByRole('button', { name: /Trailer oficial/ }).click();

  await expect(page.locator('iframe.trailer-dialog__frame')).toBeVisible();
});

test('poster deck opens the still viewer with keyboard navigation', async ({ page }) => {
  await mockTmdb(page);
  await page.goto('/movies-details/438631');

  const deck = page.getByRole('button', { name: 'Ver 3 fotos de Dune' });

  await expect(deck).toBeVisible();
  await expect(page.locator('.poster-deck__badge')).toContainText('3 fotos');

  await deck.click();

  await expect(page.locator('.viewer__counter')).toHaveText('1 / 3');

  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.viewer__counter')).toHaveText('2 / 3');

  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.viewer__counter')).toHaveText('1 / 3');

  await page.keyboard.press('Escape');
  await expect(page.locator('.viewer')).toHaveCount(0);
});

test('a title without extra stills keeps a plain poster', async ({ page }) => {
  await mockTmdb(page);
  await page.goto('/series-details/84773');

  await expect(page.locator('.poster-deck__image')).toBeVisible();
  await expect(page.locator('.poster-deck__front')).toHaveCount(0);
  await expect(page.locator('.poster-deck__badge')).toHaveCount(0);
});

test.describe('poster deck on mobile', () => {
  test.use({ viewport: { width: 400, height: 820 } });

  test('swiping the viewer moves to the next still without sideways page scroll', async ({
    page,
  }) => {
    await mockTmdb(page);
    await page.goto('/movies-details/438631');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    await page.getByRole('button', { name: 'Ver 3 fotos de Dune' }).click();
    await expect(page.locator('.viewer__stage')).toBeVisible();

    const box = (await page.locator('.viewer__stage').boundingBox())!;
    const y = box.y + box.height / 2;

    await page.mouse.move(box.x + box.width - 40, y);
    await page.mouse.down();
    await page.mouse.move(box.x + 40, y, { steps: 6 });
    await page.mouse.up();

    await expect(page.locator('.viewer__counter')).toHaveText('2 / 3');
  });
});

test('cast panel exposes horizontal scroll controls', async ({ page }) => {
  await mockTmdb(page);
  await page.goto('/movies-details/438631');

  await page.getByRole('tab', { name: 'Elenco' }).click();

  const track = page.locator('.horizontal-scroller__track');
  const next = page.getByRole('button', { name: 'Ver siguientes' });

  await expect(track).toBeVisible();
  await expect(next).toBeVisible();

  const start = await track.evaluate((element) => element.scrollLeft);
  await next.click();

  await expect.poll(() => track.evaluate((element) => element.scrollLeft)).toBeGreaterThan(start);
});

test('the hero content navigates to the featured title', async ({ page }) => {
  await mockTmdb(page);
  await page.goto('/home');

  await page.getByRole('link', { name: 'Ver Dune' }).click();

  await expect(page).toHaveURL(/\/movies-details\/438631$/);
});

test('clicking a cast member opens their filmography', async ({ page }) => {
  await mockTmdb(page);
  await page.goto('/movies-details/438631');

  await page.getByRole('tab', { name: 'Elenco' }).click();
  await page.getByRole('link', { name: 'Ver filmografía de Actor 1', exact: true }).click();

  await expect(page).toHaveURL(/\/person\/1$/);
  await expect(page.getByRole('heading', { name: 'Actor 1' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Filmografía' })).toBeVisible();
});

test('tv details use the tv endpoint', async ({ page }) => {
  await mockTmdb(page);
  await page.goto('/series-details/84773');

  await expect(page.getByRole('heading', { name: 'Serie Correcta' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Película Incorrecta' })).toHaveCount(0);
});

test('comments tab shows the AI summary and the reviews behind it', async ({ page }) => {
  await mockTmdb(page);
  await page.route('**/api/ai/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/ai/movies/438631/summary') {
      return route.fulfill({
        json: {
          mediaId: 438631,
          content: 'La audiencia elogia su propuesta visual.',
          version: 1,
          generatedAt: '2026-12-09T13:00:00Z',
          reviewCount: 2,
          model: 'gemini-3.5-flash-lite',
        },
      });
    }
    return route.fulfill({ status: 503, json: { detail: 'unavailable' } });
  });

  await page.goto('/movies-details/438631');
  await page.getByRole('tab', { name: 'Comentarios' }).click();

  await expect(page.getByText('Análisis de la comunidad')).toBeVisible();
  await expect(page.getByText('basado en 2 comentarios')).toBeVisible();
  await expect(page.getByText('La audiencia elogia su propuesta visual.')).toBeVisible();
  await expect(page.getByText('Crítico Uno')).toBeVisible();
  await expect(page.getByText('Me pareció irregular pero memorable.')).toBeVisible();
});

test('the summary block arrives after the backend finishes an async generation', async ({
  page,
}) => {
  await mockTmdb(page);
  let calls = 0;
  await page.route('**/api/ai/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path !== '/api/ai/movies/438631/summary') {
      return route.fulfill({ status: 503, json: { detail: 'unavailable' } });
    }
    calls += 1;
    // Two pending polls, then the persisted summary: the 202 + polling
    // contract of fase 2 etapa 2.
    if (calls < 3) {
      return route.fulfill({
        status: 202,
        headers: { 'Retry-After': '1' },
        json: { detail: 'summary_generation_in_progress' },
      });
    }
    return route.fulfill({
      json: {
        mediaId: 438631,
        content: 'La audiencia elogia su propuesta visual.',
        version: 1,
        generatedAt: '2026-12-10T13:00:00Z',
        reviewCount: 2,
        model: 'gemini-3.5-flash-lite',
      },
    });
  });

  await page.goto('/movies-details/438631');
  await page.getByRole('tab', { name: 'Comentarios' }).click();

  await expect(page.getByText('Análisis de la comunidad')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('La audiencia elogia su propuesta visual.')).toBeVisible();
  expect(calls).toBe(3);
});

test('tv details summarize through the tv endpoint', async ({ page }) => {
  await mockTmdb(page);
  const aiPaths: string[] = [];
  await page.route('**/api/ai/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    aiPaths.push(path);
    if (path === '/api/ai/tv/84773/summary') {
      return route.fulfill({
        json: {
          mediaId: 84773,
          content: 'La serie convence a la audiencia.',
          version: 1,
          generatedAt: '2026-12-10T13:00:00Z',
          reviewCount: 1,
          model: 'gemini-3.5-flash-lite',
        },
      });
    }
    return route.fulfill({ status: 404, json: { detail: 'no_reviews_for_media' } });
  });

  await page.goto('/series-details/84773');
  await page.getByRole('tab', { name: 'Comentarios' }).click();

  await expect(page.getByText('La serie convence a la audiencia.')).toBeVisible();
  expect(aiPaths).toEqual(['/api/ai/tv/84773/summary']);
});

test('back button returns to the previous page from details', async ({ page }) => {
  await mockTmdb(page);
  await page.goto('/home');

  await page.getByRole('link', { name: 'Dune' }).first().click();
  await expect(page).toHaveURL(/\/movies-details\/438631$/);

  await page.getByRole('button', { name: 'Regresar' }).click();
  await expect(page).toHaveURL(/\/home$/);
});

test('back button returns to the details page from a person profile', async ({ page }) => {
  await mockTmdb(page);
  await page.goto('/movies-details/438631');

  await page.getByRole('tab', { name: 'Elenco' }).click();
  await page.getByRole('link', { name: 'Ver filmografía de Actor 1', exact: true }).click();
  await expect(page).toHaveURL(/\/person\/1$/);

  await page.getByRole('button', { name: 'Regresar' }).click();
  await expect(page).toHaveURL(/\/movies-details\/438631$/);
});

test('the analysis renders its sections with expandable sources', async ({ page }) => {
  await mockTmdb(page);
  await page.route('**/api/ai/**', (route) =>
    route.fulfill({
      json: {
        mediaId: 438631,
        content: 'Recepción positiva con reparos.',
        version: 3,
        generatedAt: '2026-12-10T13:00:00Z',
        reviewCount: 9,
        model: 'gemini-3.5-flash-lite',
        highlights: [
          {
            text: 'La banda sonora es lo más elogiado.',
            sources: [{ author: 'Ana', excerpt: 'Música brillante.' }],
          },
        ],
        criticisms: [
          {
            text: 'El ritmo decae en el segundo acto.',
            sources: [{ author: 'Beto', excerpt: 'Demasiado larga.' }],
          },
        ],
        divided: [],
        sources: ['tmdb'],
      },
    }),
  );

  await page.goto('/movies-details/438631');
  await page.getByRole('tab', { name: 'Comentarios' }).click();

  await expect(page.getByText('Aspectos destacados')).toBeVisible();
  await expect(page.getByText('Críticas recurrentes')).toBeVisible();
  await expect(page.getByText('Opiniones divididas')).toHaveCount(0);

  await page.getByText('1 fuente').first().click();
  await expect(page.getByText('Música brillante.')).toBeVisible();
});

test('a title without reviews shows the empty-state message, not a hidden block', async ({
  page,
}) => {
  await mockTmdb(page);
  await page.route('**/api/ai/**', (route) =>
    route.fulfill({
      status: 404,
      json: { detail: 'no_reviews_for_media' },
    }),
  );

  await page.goto('/movies-details/438631');
  await page.getByRole('tab', { name: 'Comentarios' }).click();

  await expect(
    page.getByText('Todavía no hay suficientes comentarios para generar un análisis.'),
  ).toBeVisible();
  await expect(page.locator('app-review-summary')).toHaveCount(0);
});

test('the analysis credits Trakt when it provided the reviews', async ({ page }) => {
  await mockTmdb(page);
  await page.route('**/api/ai/**', (route) =>
    route.fulfill({
      json: {
        mediaId: 438631,
        content: 'Recepción positiva con reparos.',
        version: 1,
        generatedAt: '2026-12-10T13:00:00Z',
        reviewCount: 4,
        model: 'gemini-3.5-flash-lite',
        highlights: null,
        criticisms: null,
        divided: null,
        sources: ['trakt'],
      },
    }),
  );

  await page.goto('/movies-details/438631');
  await page.getByRole('tab', { name: 'Comentarios' }).click();

  await expect(page.getByText(/basado en 4 comentarios de Trakt/)).toBeVisible();
});
