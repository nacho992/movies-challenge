import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';

import { I18nService } from '../../../../application/i18n/i18n.service';
import { GetMediaOverview } from '../../../../application/use-cases/media.use-cases';
import type { MediaSummary } from '../../../../domain/models/media.model';
import { prefersReducedMotion } from '../../../shared/anim/gsap';
import { RatingBadgeComponent } from '../../../shared/ui/rating-badge/rating-badge.component';
import { TranslateDirective } from '../../../shared/ui/translate/translate.directive';
import {
  backdropImageUrl,
  imageSrcSet,
  imageUrl,
  originalImageUrl,
} from '../../../shared/util/image-url';
import { swipeDirection, type SwipePoint } from '../../../shared/util/swipe-gesture';
import { dotWindow } from './dot-window';

/**
 * Relative backdrops have no size between `w1280` and `original`. Wide screens
 * and retina laptops both outgrow w1280, so they get the full-resolution still;
 * phones and small 1x desktops keep the light variants. Absolute provider URLs
 * resolve to the same full image in every variant.
 */
const FULL_RES_QUERY = '(min-width: 1600px), (min-width: 1024px) and (min-resolution: 2dppx)';
const AUTOPLAY_MS = 7000;

interface HeroSlide {
  media: MediaSummary;
  route: readonly (string | number)[];
  image: string;
  srcSet: string;
  original: string;
  /** Tiny blurred copy that fills the letterbox on phones. */
  ambient: string;
}

interface HeroDot {
  item: MediaSummary;
  index: number;
  position: number;
}

@Component({
  selector: 'app-welcome-hero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RatingBadgeComponent, TranslateDirective],
  templateUrl: './welcome-hero.component.html',
  styleUrl: './welcome-hero.component.scss',
})
export class WelcomeHeroComponent {
  readonly items = input<readonly MediaSummary[]>([]);
  readonly loading = input(false);
  protected readonly i18n = inject(I18nService);
  private readonly getMediaOverview = inject(GetMediaOverview);

  readonly index = signal(0);
  readonly paused = signal(false);
  protected readonly progressPercent = computed(() => {
    const count = this.items().length;
    return count === 0 ? 100 : (((this.index() % count) + 1) / count) * 100;
  });

  /** Used by the template so the picture source and the preload share one query. */
  protected readonly fullResQuery = FULL_RES_QUERY;

  private readonly current = computed(
    () => this.items()[this.index() % Math.max(this.items().length, 1)] ?? null,
  );

  /** Localized synopsis for the visible slide only; English UI stays on Trakt's overview. */
  private readonly overviewResource = rxResource({
    params: () => {
      const item = this.current();
      if (!item || this.i18n.language() !== 'es') {
        return null;
      }
      return {
        key: heroMediaKey(item),
        type: item.type,
        id: item.id,
        language: 'es' as const,
      };
    },
    stream: ({ params }) =>
      this.getMediaOverview
        .execute(params!.type, params!.id, params!.language)
        .pipe(map((overview) => ({ key: params!.key, overview }))),
  });

  protected readonly localizedOverview = computed<string | null>(() => {
    const item = this.current();
    if (!item || this.i18n.language() !== 'es' || !this.overviewResource.hasValue()) {
      return null;
    }
    const result = this.overviewResource.value();
    if (!result || result.key !== heroMediaKey(item)) {
      return null;
    }
    const overview = result.overview?.trim();
    return overview ? overview : null;
  });

  protected readonly overviewSource = computed(
    () => this.localizedOverview() ?? this.current()?.overview ?? '',
  );

  /**
   * Automatic translation is only a fallback: while Spanish TMDB is loading we
   * keep the base overview, and once localized text exists the translator stays off.
   */
  protected readonly overviewTranslateEnabled = computed(() => {
    const item = this.current();
    if (!item || this.i18n.language() !== 'es' || this.localizedOverview() !== null) {
      return false;
    }
    return !this.overviewResource.isLoading();
  });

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
        image: path ? backdropImageUrl(path) : '',
        srcSet: path ? imageSrcSet(path) : '',
        original: path ? originalImageUrl(path) : '',
        ambient: path ? imageUrl(path, 'w300') : '',
      },
    ];
  });

  private dragStart: SwipePoint | null = null;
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

    effect((onCleanup) => {
      const items = this.items();
      this.index();
      this.paused();

      if (items.length <= 1 || this.paused() || prefersReducedMotion()) {
        return;
      }

      const timer = setTimeout(() => this.next(), AUTOPLAY_MS);
      onCleanup(() => clearTimeout(timer));
    });

    // Warm the next still so the crossfade never lands on an empty frame.
    /* effect(() => {
      const items = this.items();
      const at = this.index();

      untracked(() => this.preloadNext(items, at));
    }); */

    destroyRef.onDestroy(() => {
      clearTimeout(this.suppressTimer);
      host.removeEventListener('click', guardSwipeClick, { capture: true });
    });
  }

  setPosterTransition(event: MouseEvent): void {
    if (typeof document === 'undefined') {
      return;
    }
    const hero = (event.currentTarget as HTMLElement | null)?.closest('.hero');
    hero
      ?.querySelector<HTMLElement>('.hero__media')
      ?.style.setProperty('view-transition-name', 'media-poster');
  }

  onPointerDown(event: PointerEvent): void {
    // Left button only. Accepts touch, pen and mouse: Chrome DevTools device
    // mode reports mouse pointer events, so rejecting mouse breaks mobile QA.
    if (!event.isPrimary || event.button !== 0) {
      return;
    }

    this.dragStart = { x: event.clientX, y: event.clientY, time: event.timeStamp };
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
  }

  /* private preloadNext(items: readonly MediaSummary[], at: number): void {
    if (items.length < 2) {
      return;
    }

    const next = items[(at + 1) % items.length];
    const path = next.backdropPath ?? next.posterPath;

    if (!path) {
      return;
    }

    const image = new Image();

    if (window.matchMedia(FULL_RES_QUERY).matches) {
      image.src = originalImageUrl(path);
      return;
    }

    image.sizes = '100vw';
    image.srcset = imageSrcSet(path);
    image.src = backdropImageUrl(path);
  } */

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

  releaseYear(media: MediaSummary): string {
    return media.releaseDate?.slice(0, 4) ?? '';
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

function heroMediaKey(item: Pick<MediaSummary, 'type' | 'id'>): string {
  return `${item.type}:${item.id}`;
}
