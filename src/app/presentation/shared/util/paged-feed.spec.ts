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

  it('resets state and cancels the previous page', () => {
    const feed = new PagedFeed<number>(() => of(page(1, [1, 2])), destroyRef());

    feed.reset();
    feed.reset();

    expect(feed.items()).toEqual([1, 2]);
    expect(feed.page()).toBe(1);
  });
});
