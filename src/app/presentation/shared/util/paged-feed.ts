import { DestroyRef, computed, signal, type Signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, type Observable, type Subscription } from 'rxjs';

import { es } from '../../../application/i18n/i18n.service';
import type { Paged } from '../../../domain/models/media.model';

/** Consecutive pages with zero fresh items (post filter/dedup) allowed before paging stops. */
const MAX_EMPTY_STREAK = 2;

export interface PagedFeedOptions<T> {
  filter?: (item: T) => boolean;
  key?: (item: T) => string | number;
  errorMessage?: () => string;
}

/**
 * Signal-based incremental list. Loads page 1 on `reset()` and appends each
 * subsequent page. Owns its subscriptions and cancels them on destroy/reset.
 */
export class PagedFeed<T> {
  private readonly itemsSignal = signal<readonly T[]>([]);
  private readonly pageSignal = signal(0);
  private readonly totalPagesSignal = signal(0);
  private readonly totalResultsSignal = signal(0);
  private readonly loadingSignal = signal(false);
  private readonly doneSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);

  readonly items: Signal<readonly T[]> = this.itemsSignal.asReadonly();
  readonly page: Signal<number> = this.pageSignal.asReadonly();
  readonly totalPages: Signal<number> = this.totalPagesSignal.asReadonly();
  readonly totalResults: Signal<number> = this.totalResultsSignal.asReadonly();
  readonly loading: Signal<boolean> = this.loadingSignal.asReadonly();
  readonly done: Signal<boolean> = this.doneSignal.asReadonly();
  readonly error: Signal<string | null> = this.errorSignal.asReadonly();
  readonly hasMore = computed(() => !this.doneSignal());

  private inFlight?: Subscription;
  private readonly seen = new Set<string | number>();
  /** Consecutive pages that contributed zero fresh items after the caller's filter/dedup. */
  private emptyStreak = 0;

  constructor(
    private readonly loader: (page: number) => Observable<Paged<T>>,
    private readonly destroyRef: DestroyRef,
    private readonly options: PagedFeedOptions<T> = {},
  ) {}

  reset(): void {
    this.inFlight?.unsubscribe();
    this.itemsSignal.set([]);
    this.pageSignal.set(0);
    this.totalPagesSignal.set(0);
    this.totalResultsSignal.set(0);
    this.loadingSignal.set(false);
    this.doneSignal.set(false);
    this.errorSignal.set(null);
    this.seen.clear();
    this.emptyStreak = 0;
    this.loadNext();
  }

  loadNext(): void {
    if (this.loadingSignal() || this.doneSignal()) {
      return;
    }

    const nextPage = this.pageSignal() + 1;
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    this.inFlight = this.loader(nextPage)
      .pipe(
        finalize(() => this.loadingSignal.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (paged) => this.append(paged),
        error: () =>
          this.errorSignal.set(this.options.errorMessage?.() ?? es['errors.loadContent']),
      });
  }

  private append(paged: Paged<T>): void {
    const isFirstPage = this.pageSignal() === 0;
    const filtered = paged.items.filter((item) => this.options.filter?.(item) ?? true);
    const fresh = this.options.key
      ? filtered.filter((item) => {
          const key = this.options.key!(item);
          if (this.seen.has(key)) {
            return false;
          }
          this.seen.add(key);
          return true;
        })
      : filtered;

    this.itemsSignal.update((current) => [...current, ...fresh]);
    this.pageSignal.set(paged.page);
    this.totalPagesSignal.set(paged.totalPages);
    if (isFirstPage) {
      this.totalResultsSignal.set(paged.totalResults);
    }

    this.emptyStreak = fresh.length === 0 ? this.emptyStreak + 1 : 0;

    if (
      paged.items.length === 0 ||
      paged.totalPages <= paged.page ||
      this.emptyStreak >= MAX_EMPTY_STREAK
    ) {
      this.doneSignal.set(true);
    }
  }
}
