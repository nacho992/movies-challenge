import { DestroyRef, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';

import type { Paged } from '../../../domain/models/media.model';
import { PagedFeed } from './paged-feed';

function page(pageNumber: number, items: number[], totalPages = 2): Paged<number> {
  return { page: pageNumber, totalPages, totalResults: totalPages * 2, items };
}

function destroyRef(): DestroyRef {
  return TestBed.runInInjectionContext(() => inject(DestroyRef));
}

describe('PagedFeed', () => {
  it('loads the first page on reset', () => {
    const feed = new PagedFeed<number>(() => of(page(1, [1, 2])), destroyRef());

    feed.reset();

    expect(feed.items()).toEqual([1, 2]);
    expect(feed.page()).toBe(1);
    expect(feed.loading()).toBe(false);
    expect(feed.done()).toBe(false);
  });

  it('appends pages and deduplicates by key', () => {
    const pages: Record<number, Paged<number>> = {
      1: page(1, [1, 2]),
      2: page(2, [2, 3]),
    };
    const feed = new PagedFeed<number>((current) => of(pages[current]), destroyRef(), {
      key: (item) => item,
    });

    feed.reset();
    feed.loadNext();

    expect(feed.items()).toEqual([1, 2, 3]);
    expect(feed.done()).toBe(true);
  });

  it('filters items', () => {
    const feed = new PagedFeed<number>(() => of(page(1, [1, 2, 3], 1)), destroyRef(), {
      filter: (item) => item > 1,
    });

    feed.reset();

    expect(feed.items()).toEqual([2, 3]);
    expect(feed.done()).toBe(true);
  });

  it('exposes an error and allows a retry', () => {
    let shouldFail = true;
    const feed = new PagedFeed<number>(
      () => (shouldFail ? throwError(() => new Error('boom')) : of(page(1, [1], 1))),
      destroyRef(),
    );

    feed.reset();
    expect(feed.error()).toContain('No pudimos cargar');

    shouldFail = false;
    feed.loadNext();
    expect(feed.error()).toBeNull();
    expect(feed.items()).toEqual([1]);
  });

  it('still stops immediately on a raw empty page', () => {
    const calls: number[] = [];
    const pages: Record<number, Paged<number>> = {
      1: page(1, [1], 5),
      2: page(2, [], 5),
    };
    const feed = new PagedFeed<number>((current) => {
      calls.push(current);
      return of(pages[current]);
    }, destroyRef());

    feed.reset();
    feed.loadNext();

    expect(feed.items()).toEqual([1]);
    expect(feed.done()).toBe(true);
    expect(calls).toEqual([1, 2]);
  });

  it('stops after two consecutive pages that contribute no fresh items, even when the raw pages are non-empty', () => {
    const calls: number[] = [];
    const pages: Record<number, Paged<number>> = {
      1: page(1, [1, 2], 5),
      2: page(2, [10, 11], 5),
      3: page(3, [12], 5),
      4: page(4, [13, 14], 5),
    };
    const feed = new PagedFeed<number>(
      (current) => {
        calls.push(current);
        return of(pages[current]);
      },
      destroyRef(),
      { filter: (item) => item < 10 },
    );

    feed.reset();
    feed.loadNext();
    feed.loadNext();

    expect(feed.items()).toEqual([1, 2]);
    expect(feed.page()).toBe(3);
    expect(feed.totalPages()).toBe(5);
    expect(feed.done()).toBe(true);
    expect(calls).toEqual([1, 2, 3]);

    // The sentinel cannot chain further requests once done.
    feed.loadNext();
    expect(calls).toEqual([1, 2, 3]);
  });

  it('resumes the fresh-item streak when a later page contributes items again', () => {
    const calls: number[] = [];
    const pages: Record<number, Paged<number>> = {
      1: page(1, [1], 7),
      2: page(2, [10], 7),
      3: page(3, [2], 7),
      4: page(4, [11], 7),
      5: page(5, [12], 7),
      6: page(6, [3], 7),
    };
    const feed = new PagedFeed<number>(
      (current) => {
        calls.push(current);
        return of(pages[current]);
      },
      destroyRef(),
      { filter: (item) => item < 10 },
    );

    feed.reset(); // page 1: fresh [1]
    feed.loadNext(); // page 2: nothing fresh (streak 1)
    feed.loadNext(); // page 3: fresh [2] resets the streak
    feed.loadNext(); // page 4: nothing fresh (streak 1)
    feed.loadNext(); // page 5: nothing fresh (streak 2) -> done

    expect(feed.items()).toEqual([1, 2]);
    expect(feed.page()).toBe(5);
    expect(feed.done()).toBe(true);
    expect(calls).toEqual([1, 2, 3, 4, 5]);
  });

  it('still retries a failed page in the middle of the feed', () => {
    let failPageTwo = false;
    const feed = new PagedFeed<number>(
      (current) =>
        current === 2 && failPageTwo
          ? throwError(() => new Error('boom'))
          : of(page(current, current === 1 ? [1] : [current + 10], 4)),
      destroyRef(),
    );

    feed.reset();
    failPageTwo = true;
    feed.loadNext();

    expect(feed.error()).toContain('No pudimos cargar');
    expect(feed.items()).toEqual([1]);
    expect(feed.done()).toBe(false);

    failPageTwo = false;
    feed.loadNext();

    expect(feed.error()).toBeNull();
    expect(feed.items()).toEqual([1, 12]);
    expect(feed.page()).toBe(2);
    expect(feed.done()).toBe(false);
  });

  it('exposes the first page total_results and keeps it for later pages', () => {
    const first = { ...page(1, [1], 3), totalResults: 42 };
    const second = { ...page(2, [2], 3), totalResults: 999 };
    const feed = new PagedFeed<number>(
      (current) => of(current === 1 ? first : second),
      destroyRef(),
    );

    feed.reset();
    expect(feed.totalResults()).toBe(42);

    feed.loadNext();
    expect(feed.totalResults()).toBe(42);
  });

  it('clears totalResults on reset', () => {
    let fail = false;
    const feed = new PagedFeed<number>(
      () =>
        fail ? throwError(() => new Error('boom')) : of({ ...page(1, [1], 1), totalResults: 42 }),
      destroyRef(),
    );

    feed.reset();
    expect(feed.totalResults()).toBe(42);

    fail = true;
    feed.reset();
    expect(feed.totalResults()).toBe(0);
  });

  it('resets state and cancels the previous page', () => {
    const feed = new PagedFeed<number>(() => of(page(1, [1, 2])), destroyRef());

    feed.reset();
    feed.reset();

    expect(feed.items()).toEqual([1, 2]);
    expect(feed.page()).toBe(1);
  });
});
