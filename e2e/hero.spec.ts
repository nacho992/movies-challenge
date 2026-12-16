import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';

const heroItem = (id: number, title: string) => ({
  title,
  year: 2024,
  ids: { trakt: 1000 + id, slug: `hero-${id}`, tmdb: id },
  overview: `Sinopsis de ${title}.`,
  released: '2024-01-01',
  rating: 8,
  votes: 100,
  genres: ['science-fiction'],
  language: 'en',
  country: 'us',
  trailer: `https://www.youtube.com/watch?v=trailer${id}`,
  images: {
    poster: [`https://media.trakt.tv/images/poster-${id}.jpg`],
    fanart: [`https://media.trakt.tv/images/backdrop-${id}.jpg`],
  },
});

async function mockHeroFeed(page: Page, count = 2): Promise<void> {
  await page.route('https://media.trakt.tv/**', (route) =>
    route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64'),
    }),
  );
  await page.route('**/api/lookup/**', (route) => route.fulfill({ json: {} }));
  await page.route('**/api/trakt/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/trakt/', '');

    if (path === 'movies/popular') {
      const titles = ['Primera', 'Segunda'];
      const items = Array.from({ length: count }, (_, index) =>
        heroItem(index + 1, titles[index] ?? `Titulo ${index + 1}`),
      );
      return route.fulfill({
        json: items,
        headers: {
          'x-pagination-page': '1',
          'x-pagination-page-count': '1',
          'x-pagination-item-count': String(items.length),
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
}

async function openHero(page: Page, count = 2): Promise<void> {
  await mockHeroFeed(page, count);
  await page.goto('/home');
  await expect(page.locator('.hero__title').first()).toHaveText('Primera');
  await expect(page.locator('.hero__dot')).toHaveCount(Math.min(count, 7));

  // Trusted input needs a painted hit-test tree; before the first frame
  // Chromium dispatches to <html> and the hero never sees the gesture.
  await page.waitForFunction(
    () => {
      const link = document.querySelector<HTMLElement>('.hero__link');
      if (!link) {
        return false;
      }

      const rect = link.getBoundingClientRect();
      const target = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height * 0.4);
      return !!target && (target === link || link.contains(target));
    },
    undefined,
    { timeout: 10_000 },
  );
}

/**
 * The leaving slide stays mounted for the 480ms crossfade, so the title
 * locator matches two nodes mid-transition. Poll until exactly one remains.
 */
async function expectSlide(page: Page, title: string): Promise<void> {
  await expect
    .poll(
      async () => {
        const titles = await page.locator('.hero__title').allTextContents();
        return titles.length === 1 ? titles[0] : `transition:${titles.join('|')}`;
      },
      { timeout: 5_000 },
    )
    .toBe(title);
}

/**
 * Pointer samples plus the click a browser may still deliver afterwards.
 * That click is what the stretched link would navigate on.
 */
async function pointerDrag(page: Page, fromX: number, toX: number, y = 300): Promise<void> {
  const hero = page.locator('.hero');
  const base = { pointerType: 'touch', isPrimary: true, button: 0, pointerId: 1, clientY: y };

  await hero.dispatchEvent('pointerdown', { ...base, clientX: fromX });
  await hero.dispatchEvent('pointerup', { ...base, clientX: toX });
  await page.locator('.hero__link').first().dispatchEvent('click');
}

test.describe('hero swipe', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('dragging left advances and never navigates', async ({ page }) => {
    await openHero(page);

    await pointerDrag(page, 320, 140);

    await expectSlide(page, 'Segunda');
    await expect(page).toHaveURL(/\/home$/);
  });

  test('dragging right goes back to the previous slide', async ({ page }) => {
    await openHero(page);

    await pointerDrag(page, 320, 140);
    await expectSlide(page, 'Segunda');

    await pointerDrag(page, 140, 320);
    await expectSlide(page, 'Primera');
  });

  test('a vertical drag keeps the slide', async ({ page }) => {
    await openHero(page);

    const hero = page.locator('.hero');
    const base = { pointerType: 'touch', isPrimary: true, button: 0, pointerId: 1, clientX: 200 };

    await hero.dispatchEvent('pointerdown', { ...base, clientY: 420 });
    await hero.dispatchEvent('pointerup', { ...base, clientY: 200 });

    await expect(page.locator('.hero__title')).toHaveCount(1);
    await expect(page.locator('.hero__title')).toHaveText('Primera');
  });

  test('a tap without movement still opens the featured title', async ({ page }) => {
    await openHero(page);

    const hero = page.locator('.hero');
    const base = { pointerType: 'touch', isPrimary: true, button: 0, pointerId: 1, clientX: 195 };

    await hero.dispatchEvent('pointerdown', { ...base, clientY: 380 });
    await hero.dispatchEvent('pointerup', { ...base, clientY: 380 });
    await page.locator('.hero__link').first().dispatchEvent('click');

    await expect(page).toHaveURL(/\/movies-details\/1$/);
  });
});

test.describe('hero with a mouse', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  // Chrome DevTools device mode reports mouse pointer events, so this is the
  // path most people use to check the mobile layout in a desktop browser.
  test('dragging with the mouse advances and never navigates', async ({ page }) => {
    await openHero(page);

    await page.mouse.move(320, 320);
    await page.mouse.down();
    await page.mouse.move(140, 324, { steps: 8 });
    await page.mouse.up();

    await expectSlide(page, 'Segunda');
    await expect(page).toHaveURL(/\/home$/);
  });
});

test.describe('hero controls layout', () => {
  test.use({ viewport: { width: 400, height: 820 } });

  test('both arrows stay inside the viewport with twenty slides', async ({ page }) => {
    await openHero(page, 20);

    const previous = await page.getByRole('button', { name: 'Estreno anterior' }).boundingBox();
    const next = await page.getByRole('button', { name: 'Estreno siguiente' }).boundingBox();
    const width = page.viewportSize()!.width;

    expect(previous).not.toBeNull();
    expect(next).not.toBeNull();
    expect(previous!.x).toBeGreaterThanOrEqual(0);
    expect(previous!.x + previous!.width).toBeLessThanOrEqual(width);
    expect(next!.x).toBeGreaterThanOrEqual(0);
    expect(next!.x + next!.width).toBeLessThanOrEqual(width);
  });

  test('the hero never scrolls the page sideways', async ({ page }) => {
    await openHero(page, 20);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );

    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('shows five dots with the active one in the middle', async ({ page }) => {
    await openHero(page, 20);

    await expect(page.locator('.hero__dot:visible')).toHaveCount(5);
    expect(await visibleActivePosition(page)).toBe(2);
  });

  test('the dot window wraps around at the first slide', async ({ page }) => {
    await openHero(page, 20);

    const labels = await page
      .locator('.hero__dot:visible')
      .evaluateAll((dots) => dots.map((dot) => dot.getAttribute('aria-label')));

    expect(labels).toEqual([
      'Ver Titulo 19',
      'Ver Titulo 20',
      'Ver Primera',
      'Ver Segunda',
      'Ver Titulo 3',
    ]);
  });

  test('swiping keeps the active dot in the middle', async ({ page }) => {
    await openHero(page, 20);

    await pointerDrag(page, 320, 140);
    await expectSlide(page, 'Segunda');

    expect(await visibleActivePosition(page)).toBe(2);
  });
});

test.describe('hero pager on desktop', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('shows seven dots with the active one in the middle', async ({ page }) => {
    await openHero(page, 20);

    await expect(page.locator('.hero__dot:visible')).toHaveCount(7);
    expect(await visibleActivePosition(page)).toBe(3);
  });
});

test.describe('hero still', () => {
  test('renders a responsive image with no continuous motion', async ({ page }) => {
    await openHero(page, 2);

    const image = page.locator('.hero__image').first();

    await expect(image).toHaveAttribute('srcset', 'https://media.trakt.tv/images/backdrop-1.jpg');
    await expect(image).toHaveAttribute('sizes', '100vw');
    expect(await image.evaluate((element) => getComputedStyle(element).animationName)).toBe('none');
  });
});

test.describe('hero still on a wide retina screen', () => {
  test.use({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });

  test('serves the full-resolution still through the picture source', async ({ page }) => {
    await expectFullResolutionStill(page);
  });
});

test.describe('hero still on a wide 1x screen', () => {
  test.use({ viewport: { width: 1680, height: 900 }, deviceScaleFactor: 1 });

  test('serves the full-resolution still from 1600px up', async ({ page }) => {
    await expectFullResolutionStill(page);
  });
});

async function expectFullResolutionStill(page: Page): Promise<void> {
  // The CDN is out of scope here; a 1x1 gif keeps currentSrc deterministic.
  await openHero(page, 2);

  const source = page.locator('.hero picture source');

  await expect(source).toHaveAttribute(
    'media',
    '(min-width: 1600px), (min-width: 1024px) and (min-resolution: 2dppx)',
  );
  await expect(source).toHaveAttribute('srcset', 'https://media.trakt.tv/images/backdrop-1.jpg');
  await expect
    .poll(() =>
      page
        .locator('.hero__image')
        .first()
        .evaluate((element) => (element as HTMLImageElement).currentSrc),
    )
    .toContain('media.trakt.tv/images/backdrop-1.jpg');
}

/** Position of the active dot among the dots that are actually displayed. */
async function visibleActivePosition(page: Page): Promise<number> {
  return page.evaluate(() => {
    const visible = Array.from(document.querySelectorAll('.hero__dot')).filter(
      (dot) => getComputedStyle(dot).display !== 'none',
    );

    return visible.findIndex((dot) => dot.classList.contains('hero__dot--active'));
  });
}
