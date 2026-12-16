import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';

import { I18nService } from '../../../application/i18n/i18n.service';
import { GetTrending } from '../../../application/use-cases/media.use-cases';
import {
  GetPopularMovies,
  GetUpcomingMovies,
} from '../../../application/use-cases/movie.use-cases';
import { GetPopularTv } from '../../../application/use-cases/tv.use-cases';
import type { MediaSummary } from '../../../domain/models/media.model';
import { SlidesRowComponent } from '../../shared/ui/slides-row/slides-row.component';
import { TabItemDirective } from '../../shared/ui/tabs/tab-item.directive';
import { TabsComponent } from '../../shared/ui/tabs/tabs.component';
import { mediaGenreLabel } from '../../shared/util/media-genre';
import { isCatalogAllowed } from '../../shared/util/media-quality';
import { SlidesVideosComponent } from './slides-videos/slides-videos.component';
import { WelcomeHeroComponent } from './welcome-hero/welcome-hero.component';

@Component({
  selector: 'app-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    WelcomeHeroComponent,
    TabsComponent,
    TabItemDirective,
    SlidesRowComponent,
    SlidesVideosComponent,
  ],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
})
export class HomePage {
  private readonly getPopularMovies = inject(GetPopularMovies);
  private readonly getUpcomingMovies = inject(GetUpcomingMovies);
  private readonly getPopularTv = inject(GetPopularTv);
  private readonly getTrending = inject(GetTrending);
  protected readonly i18n = inject(I18nService);

  readonly popularTab = signal<'tv' | 'movie'>('tv');
  readonly trendingTab = signal<'all' | 'movie' | 'tv'>('all');
  readonly selectedGenre = signal<string | null>(null);

  readonly popularMovies = rxResource({
    stream: () => this.getPopularMovies.execute(1),
  });

  readonly popularTv = rxResource({
    stream: () => this.getPopularTv.execute(1),
  });

  readonly upcoming = rxResource({
    stream: () => this.getUpcomingMovies.execute(1),
  });

  readonly trending = rxResource({
    stream: () => this.getTrending.execute(),
  });

  /** Browse rows only show titles a reader can actually open. */
  private withSynopsis(items: readonly MediaSummary[]): readonly MediaSummary[] {
    return items.filter(isCatalogAllowed);
  }

  readonly popularRoute = computed<readonly string[]>(() =>
    this.popularTab() === 'tv' ? ['/tv-series', 'popular'] : ['/movies', 'popular'],
  );
  readonly trendingRoute = computed<readonly string[]>(() =>
    this.trendingTab() === 'tv' ? ['/tv-series', 'trending'] : ['/movies', 'trending'],
  );

  readonly upcomingItems = computed<readonly MediaSummary[]>(() =>
    this.withSynopsis(this.upcoming.hasValue() ? this.upcoming.value()!.items : []),
  );

  readonly availableGenres = computed<readonly string[]>(() => {
    const items = this.withSynopsis(this.trending.hasValue() ? this.trending.value()!.items : []);
    const counts = new Map<string, number>();

    for (const item of items) {
      for (const slug of item.genreSlugs ?? []) {
        const normalized = slug.trim().toLowerCase();
        if (normalized) {
          counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
        }
      }
    }

    return [...counts.entries()]
      .sort(
        ([left, leftCount], [right, rightCount]) =>
          rightCount - leftCount || left.localeCompare(right),
      )
      .slice(0, 6)
      .map(([slug]) => slug);
  });

  readonly heroLoading = computed(
    () => this.popularMovies.isLoading() || this.popularTv.isLoading(),
  );

  readonly heroItems = computed<readonly MediaSummary[]>(() => {
    const movies = this.popularMovies.hasValue() ? this.popularMovies.value()!.items : [];
    const shows = this.popularTv.hasValue() ? this.popularTv.value()!.items : [];
    const curated = interleave(this.withSynopsis(movies), this.withSynopsis(shows));
    // A fresh release may not have an overview yet; never leave the hero empty.
    return curated.length > 0 ? curated : interleave(movies, shows);
  });

  readonly popularLoading = computed(() =>
    this.popularTab() === 'tv' ? this.popularTv.isLoading() : this.popularMovies.isLoading(),
  );

  readonly popularItems = computed<readonly MediaSummary[]>(() => {
    const source = this.popularTab() === 'tv' ? this.popularTv : this.popularMovies;
    return this.withSynopsis(source.hasValue() ? source.value()!.items : []);
  });

  readonly trendingItems = computed<readonly MediaSummary[]>(() => {
    const items = this.withSynopsis(this.trending.hasValue() ? this.trending.value()!.items : []);
    const tab = this.trendingTab();
    const genre = this.selectedGenre();
    return items.filter(
      (item) =>
        (tab === 'all' || item.type === tab) &&
        (!genre || (item.genreSlugs ?? []).some((slug) => slug.toLowerCase() === genre)),
    );
  });

  /** T8/S9: "Últimos avances" is built from movies/trending items that carry a trailer. */
  readonly latestItems = computed<readonly MediaSummary[]>(() => {
    const items = this.trending.hasValue() ? this.trending.value()!.items : [];
    return this.withSynopsis(items)
      .filter((item) => item.type === 'movie' && Boolean(item.trailerUrl))
      .slice(0, 8);
  });

  setPopularTab(value: string): void {
    if (value === 'tv' || value === 'movie') {
      this.popularTab.set(value);
    }
  }

  setTrendingTab(value: string): void {
    if (value === 'all' || value === 'movie' || value === 'tv') {
      this.trendingTab.set(value);
    }
  }

  setGenre(slug: string | null): void {
    this.selectedGenre.set(slug);
  }

  genreLabel(slug: string): string {
    return mediaGenreLabel(slug, this.i18n.language());
  }
}

function interleave<T>(first: readonly T[], second: readonly T[]): readonly T[] {
  const result: T[] = [];
  const length = Math.max(first.length, second.length);

  for (let index = 0; index < length; index++) {
    if (index < first.length) {
      result.push(first[index]);
    }
    if (index < second.length) {
      result.push(second[index]);
    }
  }

  return result;
}
