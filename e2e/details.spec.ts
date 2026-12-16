import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';

const posterUrl = 'https://media.trakt.tv/images/poster.jpg';
const backdropUrl = 'https://media.trakt.tv/images/backdrop.jpg';
const still2Url = 'https://media.trakt.tv/images/still-2.jpg';

const movieSummary = {
  title: 'Dune',
  year: 2021,
  ids: { trakt: 7, slug: 'dune-2021', imdb: 'tt1160419', tmdb: 438631 },
  overview: 'Paul Atreides viaja al planeta más peligroso del universo.',
  released: '2021-10-22',
  runtime: 155,
  country: 'us',
  status: 'released',
  rating: 8.1,
  votes: 1000,
  genres: ['science-fiction'],
  language: 'en',
  trailer: 'https://www.youtube.com/watch?v=abc123',
  images: {
    poster: [posterUrl],
    fanart: [backdropUrl, still2Url],
  },
};

const movieDetails = {
  ...movieSummary,
  tagline: 'El miedo es el asesino de la mente.',
};

const castFixture = Array.from({ length: 12 }, (_, index) => ({
  character: `Personaje ${index + 1}`,
  person: {
    name: `Actor ${index + 1}`,
    ids: { trakt: 100 + index, tmdb: index + 1 },
    images: {
      headshot: [`https://media.trakt.tv/images/profile-${index + 1}.jpg`],
    },
  },
}));

const videosFixture = [
  {
    id: 'v1',
    title: 'Trailer oficial',
    url: 'https://www.youtube.com/watch?v=abc123',
    type: 'trailer',
    official: true,
    language: 'es',
  },
];

const tvDetails = {
  title: 'Serie Correcta',
  year: 2022,
  ids: { trakt: 8, slug: 'serie-correcta', tmdb: 84773 },
  overview: 'Una serie de prueba.',
  first_aired: '2022-09-01',
  last_aired: '2024-08-29',
  runtime: 45,
  country: 'us',
  status: 'returning series',
  rating: 8,
  votes: 100,
  genres: ['drama'],
  language: 'en',
  images: {
    poster: ['https://media.trakt.tv/images/tv-poster.jpg'],
  },
};

const tvSeasons = [
  {
    number: 1,
    episodes: Array.from({ length: 8 }, (_, index) => ({ number: index + 1, season: 1 })),
  },
];

const personDto = {
  name: 'Actor 1',
  ids: { trakt: 5, slug: 'actor-1', tmdb: 1 },
  biography: 'Actor de prueba.',
  birthday: '1990-01-01',
  death: null,
  birthplace: 'Madrid',
  known_for_department: 'Acting',
  images: { headshot: ['https://media.trakt.tv/images/actor-1.jpg'] },
};

const commentsMovie = [
  {
    id: 11,
    comment: 'Una obra maestra del cine moderno.',
    spoiler: false,
    created_at: '2026-11-20T14:32:11Z',
    rating: 9,
    user: { username: 'Crítico Uno' },
  },
  {
    id: 12,
    comment: 'Me pareció irregular pero memorable.',
    spoiler: false,
    created_at: '2026-10-02T10:00:00Z',
    rating: null,
    user: { username: 'Crítica Dos' },
  },
];

const commentsTv = [
  {
    id: 13,
    comment: 'Buen episodio piloto.',
    spoiler: false,
    created_at: '2026-09-15T08:00:00Z',
    rating: 7,
    user: { username: 'Espectador' },
  },
];

function pagedHeaders(page: number, totalPages: number, totalItems: number) {
  return {
    'x-pagination-page': String(page),
    'x-pagination-page-count': String(totalPages),
    'x-pagination-item-count': String(totalItems),
    'x-pagination-limit': '20',
  };
}

async function mockTrakt(page: Page): Promise<void> {
  await page.route('**/api/lookup/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/lookup/', '');

    if (path === 'movie/438631/images') {
      return route.fulfill({
        json: {
          backdrops: [
            {
              file_path: '/tmdb-backdrop-1.jpg',
              width: 1920,
              height: 1080,
              iso_639_1: null,
              vote_average: 9,
            },
            {
              file_path: '/tmdb-backdrop-2.jpg',
              width: 1920,
              height: 1080,
              iso_639_1: null,
              vote_average: 8,
            },
          ],
          posters: [{ file_path: '/tmdb-poster.jpg', width: 1000, height: 1500, vote_average: 7 }],
        },
      });
    }

    if (path === 'tv/84773/images') {
      return route.fulfill({
        json: {
          backdrops: [
            {
              file_path: '/tmdb-tv-backdrop.jpg',
              width: 1920,
              height: 1080,
              iso_639_1: null,
              vote_average: 8,
            },
          ],
          posters: [],
        },
      });
    }

    return route.fulfill({ json: {} });
  });
  await page.route('https://media.trakt.tv/**', (route) =>
    route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64'),
    }),
  );
  await page.route('https://image.tmdb.org/**', (route) =>
    route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64'),
    }),
  );
  await page.route('**/api/trakt/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/trakt/', '');

    if (path === 'search/tmdb/438631') {
      return route.fulfill({ json: [{ type: 'movie', movie: movieSummary }] });
    }

    if (path === 'search/tmdb/84773') {
      return route.fulfill({ json: [{ type: 'show', show: tvDetails }] });
    }

    if (path === 'search/tmdb/1') {
      return route.fulfill({ json: [{ type: 'person', person: personDto }] });
    }

    if (path === 'movies/7') {
      return route.fulfill({ json: movieDetails });
    }

    if (path === 'movies/7/people') {
      return route.fulfill({ json: { cast: castFixture } });
    }

    if (path === 'movies/7/videos') {
      return route.fulfill({ json: videosFixture });
    }

    if (path === 'movies/7/comments/likes') {
      return route.fulfill({
        json: commentsMovie,
        headers: pagedHeaders(1, 1, commentsMovie.length),
      });
    }

    if (path === 'movies/8') {
      return route.fulfill({
        json: { ...movieDetails, title: 'Película Incorrecta' },
      });
    }

    if (path === 'shows/8') {
      return route.fulfill({ json: tvDetails });
    }

    if (path === 'shows/8/people') {
      return route.fulfill({ json: { cast: [] } });
    }

    if (path === 'shows/8/videos') {
      return route.fulfill({ json: [] });
    }

    if (path === 'shows/8/seasons') {
      return route.fulfill({ json: tvSeasons });
    }

    if (path === 'shows/8/comments/likes') {
      return route.fulfill({
        json: commentsTv,
        headers: pagedHeaders(1, 1, commentsTv.length),
      });
    }

    if (path === 'people/5') {
      return route.fulfill({ json: personDto });
    }

    if (path === 'people/5/movies') {
      return route.fulfill({
        json: { cast: [{ character: 'Paul Atreides', movie: movieSummary }], crew: {} },
      });
    }

    if (path === 'people/5/shows') {
      return route.fulfill({
        json: { cast: [{ character: 'Rol', show: tvDetails }], crew: {} },
      });
    }

    if (path === 'movies/popular') {
      return route.fulfill({ json: [movieSummary], headers: pagedHeaders(1, 1, 1) });
    }

    if (path === 'movies/anticipated') {
      return route.fulfill({ json: [], headers: pagedHeaders(1, 0, 0) });
    }

    if (path === 'shows/popular') {
      return route.fulfill({ json: [], headers: pagedHeaders(1, 0, 0) });
    }

    if (path === 'movies/trending') {
      return route.fulfill({ json: [{ watchers: 50, movie: movieSummary }] });
    }

    if (path === 'shows/trending') {
      return route.fulfill({ json: [] });
    }

    if (path === 'search/movie' || path === 'search/show') {
      return route.fulfill({ json: [], headers: pagedHeaders(1, 0, 0) });
    }

    return route.fulfill({ json: [], headers: pagedHeaders(1, 0, 0) });
  });
}

test('home renders data from the API', async ({ page }) => {
  await mockTrakt(page);
  await page.goto('/home');

  await expect(page.getByRole('heading', { name: 'Dune' }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Dune' }).first()).toBeVisible();
});

test('details page shows the shared page skeleton while loading', async ({ page }) => {
  await page.route('**/api/lookup/**', (route) => route.fulfill({ json: {} }));
  await page.route('https://media.trakt.tv/**', (route) =>
    route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64'),
    }),
  );
  await page.route('**/api/trakt/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/trakt/', '');

    if (path === 'search/tmdb/438631') {
      return route.fulfill({ json: [{ type: 'movie', movie: movieSummary }] });
    }

    if (path === 'movies/7') {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return route.fulfill({ json: movieDetails });
    }

    if (path === 'movies/7/people') {
      return route.fulfill({ json: { cast: [] } });
    }

    if (path === 'movies/7/videos') {
      return route.fulfill({ json: [] });
    }

    return route.fulfill({
      json: [],
      headers: pagedHeaders(1, 0, 0),
    });
  });

  await page.goto('/movies-details/438631');

  await expect(page.locator('app-page-skeleton')).toBeVisible();
});

test('details page renders metadata, tabs and the trailer dialog', async ({ page }) => {
  await mockTrakt(page);
  await page.goto('/movies-details/438631');

  await expect(page.getByRole('heading', { name: 'Dune' })).toBeVisible();
  await expect(page.getByText('Science Fiction')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Sinopsis' })).toBeVisible();

  await page.getByRole('tab', { name: 'Tráilers' }).click();
  await page.getByRole('button', { name: /Trailer oficial/ }).click();

  await expect(page.locator('iframe.trailer-dialog__frame')).toBeVisible();
});

test('poster deck opens the still viewer with keyboard navigation', async ({ page }) => {
  await mockTrakt(page);
  await page.goto('/movies-details/438631');

  const deck = page.getByRole('button', { name: 'Ver 2 fotos de Dune' });

  await expect(deck).toBeVisible();
  await expect(page.locator('.poster-deck__badge')).toContainText('2 fotos');

  await deck.click();

  await expect(page.locator('.viewer__counter')).toHaveText('1 / 2');

  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.viewer__counter')).toHaveText('2 / 2');

  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.viewer__counter')).toHaveText('1 / 2');

  await page.keyboard.press('Escape');
  await expect(page.locator('.viewer')).toHaveCount(0);
});

test('a title without extra stills keeps a plain poster', async ({ page }) => {
  await mockTrakt(page);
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
    await mockTrakt(page);
    await page.goto('/movies-details/438631');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    await page.getByRole('button', { name: 'Ver 2 fotos de Dune' }).click();
    await expect(page.locator('.viewer__stage')).toBeVisible();

    const box = (await page.locator('.viewer__stage').boundingBox())!;
    const y = box.y + box.height / 2;

    await page.mouse.move(box.x + box.width - 40, y);
    await page.mouse.down();
    await page.mouse.move(box.x + 40, y, { steps: 6 });
    await page.mouse.up();

    await expect(page.locator('.viewer__counter')).toHaveText('2 / 2');
  });
});

test('cast panel exposes horizontal scroll controls', async ({ page }) => {
  await mockTrakt(page);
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
  await mockTrakt(page);
  await page.goto('/home');

  await page.getByRole('link', { name: 'Ver Dune' }).click();

  await expect(page).toHaveURL(/\/movies-details\/438631$/);
});

test('clicking a cast member opens their filmography', async ({ page }) => {
  await mockTrakt(page);
  await page.goto('/movies-details/438631');

  await page.getByRole('tab', { name: 'Elenco' }).click();
  await page.getByRole('link', { name: 'Ver filmografía de Actor 1', exact: true }).click();

  await expect(page).toHaveURL(/\/person\/1$/);
  await expect(page.getByRole('heading', { name: 'Actor 1' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Filmografía' })).toBeVisible();
});

test('tv details use the tv endpoint', async ({ page }) => {
  await mockTrakt(page);
  await page.goto('/series-details/84773');

  await expect(page.getByRole('heading', { name: 'Serie Correcta' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Película Incorrecta' })).toHaveCount(0);
});

test('comments tab shows the AI summary and the reviews behind it', async ({ page }) => {
  await mockTrakt(page);
  await page.route('**/api/ai/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/ai/movies/438631/summary') {
      return route.fulfill({
        json: {
          mediaId: 438631,
          content: 'The audience praises its visual style.',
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
  await expect(page.getByText('The audience praises its visual style.')).toBeVisible();
  await expect(page.getByText('Crítico Uno')).toBeVisible();
  await expect(page.getByText('Me pareció irregular pero memorable.')).toBeVisible();
});

test('the summary block arrives after the backend finishes an async generation', async ({
  page,
}) => {
  await mockTrakt(page);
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
        content: 'The audience praises its visual style.',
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
  await expect(page.getByText('The audience praises its visual style.')).toBeVisible();
  expect(calls).toBe(3);
});

test('tv details summarize through the tv endpoint', async ({ page }) => {
  await mockTrakt(page);
  const aiPaths: string[] = [];
  await page.route('**/api/ai/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    aiPaths.push(path);
    if (path === '/api/ai/tv/84773/summary') {
      return route.fulfill({
        json: {
          mediaId: 84773,
          content: 'The series wins over the audience.',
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

  await expect(page.getByText('The series wins over the audience.')).toBeVisible();
  expect(aiPaths).toEqual(['/api/ai/tv/84773/summary']);
});

test('back button returns to the previous page from details', async ({ page }) => {
  await mockTrakt(page);
  await page.goto('/home');

  await page.getByRole('link', { name: 'Dune' }).first().click();
  await expect(page).toHaveURL(/\/movies-details\/438631$/);

  await page.getByRole('button', { name: 'Regresar' }).click();
  await expect(page).toHaveURL(/\/home$/);
});

test('back button returns to the details page from a person profile', async ({ page }) => {
  await mockTrakt(page);
  await page.goto('/movies-details/438631');

  await page.getByRole('tab', { name: 'Elenco' }).click();
  await page.getByRole('link', { name: 'Ver filmografía de Actor 1', exact: true }).click();
  await expect(page).toHaveURL(/\/person\/1$/);

  await page.getByRole('button', { name: 'Regresar' }).click();
  await expect(page).toHaveURL(/\/movies-details\/438631$/);
});

test('the analysis renders its sections with expandable sources', async ({ page }) => {
  await mockTrakt(page);
  await page.route('**/api/ai/**', (route) =>
    route.fulfill({
      json: {
        mediaId: 438631,
        content: 'Positive reception with reservations.',
        version: 3,
        generatedAt: '2026-12-10T13:00:00Z',
        reviewCount: 9,
        model: 'gemini-3.5-flash-lite',
        highlights: [
          {
            text: 'The soundtrack is the most praised.',
            sources: [{ author: 'Ana', excerpt: 'Brilliant music.' }],
          },
        ],
        criticisms: [
          {
            text: 'Pacing drops in the second act.',
            sources: [{ author: 'Beto', excerpt: 'Too long.' }],
          },
        ],
        divided: [],
        sources: ['trakt'],
      },
    }),
  );

  await page.goto('/movies-details/438631');
  await page.getByRole('tab', { name: 'Comentarios' }).click();

  await expect(page.getByText('Aspectos destacados')).toBeVisible();
  await expect(page.getByText('Críticas recurrentes')).toBeVisible();
  await expect(page.getByText('Opiniones divididas')).toHaveCount(0);

  await page.getByText('1 fuente').first().click();
  await expect(page.getByText('Brilliant music.')).toBeVisible();
});

test('a title without reviews shows the empty-state message, not a hidden block', async ({
  page,
}) => {
  await mockTrakt(page);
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
  await mockTrakt(page);
  await page.route('**/api/ai/**', (route) =>
    route.fulfill({
      json: {
        mediaId: 438631,
        content: 'Positive reception with reservations.',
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
