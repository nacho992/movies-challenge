import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { GetTrending } from '../../../application/use-cases/media.use-cases';
import { GetNowPlaying, GetPopularMovies } from '../../../application/use-cases/movie.use-cases';
import { GetPopularTv } from '../../../application/use-cases/tv.use-cases';
import type { MediaSummary } from '../../../domain/models/media.model';
import { SlidesRowComponent } from '../../shared/ui/slides-row/slides-row.component';
import { TabItemDirective } from '../../shared/ui/tabs/tab-item.directive';
import { TabsComponent } from '../../shared/ui/tabs/tabs.component';
import { hasSynopsis } from '../../shared/util/media-quality';
import { SlidesVideosComponent } from './slides-videos/slides-videos.component';
import { WelcomeHeroComponent } from './welcome-hero/welcome-hero.component';

@Component({
  selector: 'app-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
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
  private readonly getNowPlaying = inject(GetNowPlaying);
  private readonly getPopularMovies = inject(GetPopularMovies);
  private readonly getPopularTv = inject(GetPopularTv);
  private readonly getTrending = inject(GetTrending);

  readonly popularTab = signal<'tv' | 'movie'>('tv');
  readonly trendingTab = signal<'all' | 'movie' | 'tv'>('all');

  readonly nowPlaying = rxResource({
    stream: () => this.getNowPlaying.execute(),
  });

  readonly popular = rxResource({
    params: () => this.popularTab(),
    stream: ({ params }) =>
      params === 'tv' ? this.getPopularTv.execute(1) : this.getPopularMovies.execute(1),
  });

  readonly trending = rxResource({
    stream: () => this.getTrending.execute(),
  });

  readonly latest = rxResource({
    stream: () => this.getPopularMovies.execute(1),
  });

  /** Browse rows only show titles a reader can actually open. */
  private withSynopsis(items: readonly MediaSummary[]): readonly MediaSummary[] {
    return items.filter(hasSynopsis);
  }

  readonly nowPlayingItems = computed<readonly MediaSummary[]>(() => {
    const items = this.nowPlaying.hasValue() ? this.nowPlaying.value()!.items : [];
    const curated = this.withSynopsis(items);
    // A fresh release may not have an overview yet; never leave the hero empty.
    return curated.length > 0 ? curated : items;
  });

  readonly popularItems = computed<readonly MediaSummary[]>(() =>
    this.withSynopsis(this.popular.hasValue() ? this.popular.value()!.items : []),
  );

  readonly trendingItems = computed<readonly MediaSummary[]>(() => {
    const items = this.trending.hasValue() ? this.trending.value()!.items : [];
    const tab = this.trendingTab();
    return this.withSynopsis(tab === 'all' ? items : items.filter((item) => item.type === tab));
  });

  readonly latestItems = computed<readonly MediaSummary[]>(() =>
    this.withSynopsis(this.latest.hasValue() ? this.latest.value()!.items : []).slice(0, 8),
  );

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
}
