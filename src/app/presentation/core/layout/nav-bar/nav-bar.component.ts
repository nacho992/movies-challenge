import { type ConnectedPosition } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  fromEvent,
  map,
  of,
  switchMap,
} from 'rxjs';

import { I18nService } from '../../../../application/i18n/i18n.service';
import {
  AddSearchHistory,
  ClearSearchHistory,
  GetSearchHistory,
} from '../../../../application/use-cases/search-history.use-cases';
import { SearchMulti } from '../../../../application/use-cases/search.use-cases';
import { emptyPage, type MediaSummary } from '../../../../domain/models/media.model';
import { PopoverComponent } from '../../../shared/ui/popover/popover.component';
import { imageUrl } from '../../../shared/util/image-url';
import { ToastService } from '../../toast/toast.service';

type Menu = 'movies' | 'tv';

@Component({
  selector: 'app-nav-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PopoverComponent],
  templateUrl: './nav-bar.component.html',
  styleUrl: './nav-bar.component.scss',
})
export class NavBarComponent {
  private readonly router = inject(Router);
  private readonly searchMulti = inject(SearchMulti);
  private readonly getSearchHistory = inject(GetSearchHistory);
  private readonly addSearchHistory = inject(AddSearchHistory);
  private readonly clearSearchHistory = inject(ClearSearchHistory);
  private readonly toast = inject(ToastService);
  protected readonly i18n = inject(I18nService);

  readonly query = signal('');
  readonly history = signal<readonly string[]>(this.getSearchHistory.execute());
  readonly menu = signal<Menu | null>(null);
  readonly searchOpen = signal(false);
  readonly mobileOpen = signal(false);
  readonly stuck = signal(false);

  readonly menuPositions: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 8 },
  ];

  readonly searchPositions: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 8 },
    { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -8 },
  ];

  readonly suggestions = toSignal(
    toObservable(this.query).pipe(
      map((value) => value.trim()),
      debounceTime(300),
      distinctUntilChanged(),
      switchMap((value) =>
        value.length >= 2
          ? this.searchMulti.execute(value, 1).pipe(catchError(() => of(emptyPage<MediaSummary>())))
          : of(emptyPage<MediaSummary>()),
      ),
      map((page) => page.items.filter((item) => item.posterPath || item.backdropPath).slice(0, 6)),
      takeUntilDestroyed(),
    ),
    { initialValue: [] as MediaSummary[] },
  );

  constructor() {
    /* (window:scroll) host listeners are non-passive; a passive listener
     * cannot block the browser's scroll thread (S11). */
    fromEvent(window, 'scroll', { passive: true })
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.onScroll());
  }

  toggleLanguage(): void {
    this.i18n.toggleLanguage();
    if (this.i18n.language() === 'es') {
      this.toast.show(this.i18n.t('toast.aiTranslations'));
    }
  }

  onScroll(): void {
    this.stuck.set(window.scrollY > 8);
  }

  onInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.searchOpen.set(true);
  }

  openSearch(): void {
    this.searchOpen.set(true);
    this.menu.set(null);
  }

  toggleMenu(menu: Menu): void {
    this.menu.update((current) => (current === menu ? null : menu));
    this.searchOpen.set(false);
  }

  setMenu(menu: Menu, open: boolean): void {
    if (open) {
      this.menu.set(menu);
      this.searchOpen.set(false);
      return;
    }

    if (this.menu() === menu) {
      this.menu.set(null);
    }
  }

  closeMenus(): void {
    this.menu.set(null);
  }

  closeMobile(): void {
    this.mobileOpen.set(false);
  }

  submitSearch(): void {
    const value = this.query().trim();
    if (value.length < 2) {
      return;
    }

    this.history.set(this.addSearchHistory.execute(value));
    this.searchOpen.set(false);
    this.mobileOpen.set(false);
    void this.router.navigate(['/search-result'], { queryParams: { q: value } });
  }

  searchHistory(title: string): void {
    this.query.set(title);
    this.submitSearch();
  }

  openSuggestion(item: MediaSummary): void {
    this.history.set(this.addSearchHistory.execute(item.title));
    this.searchOpen.set(false);
    this.mobileOpen.set(false);
    void this.router.navigate([
      '/',
      item.type === 'movie' ? 'movies-details' : 'series-details',
      item.id,
    ]);
  }

  removeHistory(): void {
    this.history.set(this.clearSearchHistory.execute());
  }

  thumbnail(item: MediaSummary): string {
    return imageUrl(item.posterPath ?? item.backdropPath, 'w185');
  }
}
