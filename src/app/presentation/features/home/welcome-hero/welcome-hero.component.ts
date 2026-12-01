import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import type { MediaSummary } from '../../../../domain/models/media.model';
import { RatingBadgeComponent } from '../../../shared/ui/rating-badge/rating-badge.component';
import { backdropImageUrl } from '../../../shared/util/image-url';
import { swipeDirection, type SwipePoint } from '../../../shared/util/swipe-gesture';
import { dotWindow } from './dot-window';

interface HeroSlide {
  media: MediaSummary;
  route: readonly (string | number)[];
  image: string;
}

interface HeroDot {
  item: MediaSummary;
  index: number;
  position: number;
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

  private dragStart: SwipePoint | null = null;
  private lastGestureAt = 0;
  private suppressClick = false;
  private suppressTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly dotsRef = viewChild<ElementRef<HTMLElement>>('dotStrip');

  /** Seven slots; mobile hides the outer two through CSS, leaving five. */
  protected readonly dots = computed<readonly HeroDot[]>(() => {
    const items = this.items();

    return dotWindow(items.length, this.index()).map((itemIndex, position) => ({
      item: items[itemIndex],
      index: itemIndex,
      position,
    }));
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    // RouterLink does not honour preventDefault(), so a click that follows a
    // swipe must be stopped in the capture phase, before it reaches the link.
    const guardSwipeClick = (event: MouseEvent) => {
      if (!this.suppressClick) {
        return;
      }

      const target = event.target as Element | null;
      if (!target?.closest('.hero__link')) {
        return;
      }

      this.clearSwipeClick();
      event.preventDefault();
      event.stopPropagation();
    };

    host.addEventListener('click', guardSwipeClick, { capture: true });

    const timer = setInterval(() => {
      // Hold autoplay briefly after a gesture so a swipe never double-advances.
      const idle = Date.now() - this.lastGestureAt > 1500;

      if (!this.paused() && idle && this.items().length > 1) {
        this.next();
      }
    }, 7000);

    destroyRef.onDestroy(() => {
      clearInterval(timer);
      clearTimeout(this.suppressTimer);
      host.removeEventListener('click', guardSwipeClick, { capture: true });
    });
  }

  onPointerDown(event: PointerEvent): void {
    // Left button only. Accepts touch, pen and mouse: Chrome DevTools device
    // mode reports mouse pointer events, so rejecting mouse breaks mobile QA.
    if (!event.isPrimary || event.button !== 0) {
      return;
    }

    this.dragStart = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    this.lastGestureAt = Date.now();
  }

  onPointerUp(event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0) {
      return;
    }

    const start = this.dragStart;
    this.endDrag();
    if (!start) {
      return;
    }

    const direction = swipeDirection(start, {
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
    });

    if (!direction) {
      return;
    }

    if (direction === 'next') {
      this.next();
    } else {
      this.prev();
    }

    this.blockNextClick();
  }

  onPointerCancel(): void {
    this.endDrag();
  }

  private endDrag(): void {
    this.dragStart = null;
    this.lastGestureAt = Date.now();
  }

  /**
   * Swallows the click a gesture would otherwise fire on the stretched link.
   * The timer is a safety net for browsers that never dispatch that click.
   */
  private blockNextClick(): void {
    this.suppressClick = true;
    clearTimeout(this.suppressTimer);
    this.suppressTimer = setTimeout(() => {
      this.suppressClick = false;
    }, 400);
  }

  private clearSwipeClick(): void {
    this.suppressClick = false;
    clearTimeout(this.suppressTimer);
    this.suppressTimer = undefined;
  }

  next(): void {
    this.index.update((current) => (current + 1) % Math.max(this.items().length, 1));
    this.rollDots('next');
  }

  prev(): void {
    this.index.update(
      (current) => (current - 1 + this.items().length) % Math.max(this.items().length, 1),
    );
    this.rollDots('prev');
  }

  go(index: number): void {
    const current = this.index();

    if (index === current) {
      return;
    }

    this.index.set(index);
    this.rollDots(index > current ? 'next' : 'prev');
  }

  /**
   * Slides the strip one step towards the direction of travel. The active dot
   * always sits in the middle, so this is the only movement the pager shows.
   */
  private rollDots(direction: 'next' | 'prev'): void {
    const element = this.dotsRef()?.nativeElement;

    if (!element || typeof element.animate !== 'function') {
      return;
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const step = 16; // dot 8px + gap 8px
    const offset = direction === 'next' ? step : -step;

    element.animate([{ transform: `translateX(${offset}px)` }, { transform: 'translateX(0)' }], {
      duration: 220,
      easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    });
  }
}
