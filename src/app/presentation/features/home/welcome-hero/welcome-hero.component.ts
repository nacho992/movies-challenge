import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import type { MediaSummary } from '../../../../domain/models/media.model';
import { RatingBadgeComponent } from '../../../shared/ui/rating-badge/rating-badge.component';
import { backdropImageUrl } from '../../../shared/util/image-url';

interface HeroSlide {
  media: MediaSummary;
  route: readonly (string | number)[];
  image: string;
}

@Component({
  selector: 'app-welcome-hero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RatingBadgeComponent],
  templateUrl: './welcome-hero.component.html',
  styleUrl: './welcome-hero.component.scss',
})
export class WelcomeHeroComponent {
  readonly items = input<readonly MediaSummary[]>([]);
  readonly loading = input(false);

  readonly index = signal(0);
  readonly paused = signal(false);

  private readonly current = computed(
    () => this.items()[this.index() % Math.max(this.items().length, 1)] ?? null,
  );

  protected readonly slides = computed<readonly HeroSlide[]>(() => {
    const item = this.current();
    if (!item) {
      return [];
    }

    const path = item.backdropPath ?? item.posterPath;

    return [
      {
        media: item,
        route: ['/', item.type === 'movie' ? 'movies-details' : 'series-details', item.id],
        image: path ? `url(${backdropImageUrl(path)})` : 'none',
      },
    ];
  });

  constructor() {
    const timer = setInterval(() => {
      if (!this.paused() && this.items().length > 1) {
        this.next();
      }
    }, 7000);

    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  next(): void {
    this.index.update((current) => (current + 1) % Math.max(this.items().length, 1));
  }

  prev(): void {
    this.index.update(
      (current) => (current - 1 + this.items().length) % Math.max(this.items().length, 1),
    );
  }

  go(index: number): void {
    this.index.set(index);
  }
}
