import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import { I18nService } from '../../../../application/i18n/i18n.service';
import type { MediaImage } from '../../../../domain/models/media.model';
import { Flip, gsap, motion, prefersReducedMotion } from '../../anim/gsap';
import { galleryImageSrcSet, imageUrl, originalImageUrl } from '../../util/image-url';
import { swipeDirection, type SwipePoint } from '../../util/swipe-gesture';
import { IMAGE_FLIP_ID, type ImageViewerData } from './image-viewer.model';

/**
 * Full-screen still viewer. Opens by morphing the poster card into the first
 * image with GSAP Flip, closes by flying back to the same card.
 */
@Component({
  selector: 'app-image-viewer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(keydown)': 'onKeydown($event)' },
  templateUrl: './image-viewer.component.html',
  styleUrl: './image-viewer.component.scss',
})
export class ImageViewerComponent {
  protected readonly data = inject<ImageViewerData>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef);
  protected readonly i18n = inject(I18nService);

  protected readonly images = this.data.images;
  protected readonly title = this.data.title;
  protected readonly flipId = IMAGE_FLIP_ID;
  protected readonly hasMultiple = this.images.length > 1;

  protected readonly index = signal(this.data.index);
  protected readonly current = computed<MediaImage | undefined>(() => this.images[this.index()]);
  protected readonly currentUrl = computed(() => {
    const image = this.current();
    return image ? originalImageUrl(image.path) : imageUrl(null, 'w1280');
  });
  protected readonly currentSrcSet = computed(() => {
    const image = this.current();
    return image ? galleryImageSrcSet(image.path, image.width) : '';
  });
  protected readonly ambient = computed(() => {
    const image = this.current();
    return image ? `url(${imageUrl(image.path, 'w300')})` : 'none';
  });
  protected readonly thumbs = computed(() =>
    this.images.map((image) => ({ path: image.path, url: imageUrl(image.path, 'w300') })),
  );
  protected readonly label = computed(() =>
    this.i18n.t('viewer.frameLabel', {
      title: this.title,
      index: this.index() + 1,
      total: this.images.length,
    }),
  );

  private readonly media = viewChild<ElementRef<HTMLImageElement>>('media');
  private readonly viewer = viewChild<ElementRef<HTMLElement>>('viewer');

  private dragStart: SwipePoint | null = null;

  constructor() {
    afterNextRender(() => this.enter());

    // disableClose routes Escape and backdrop clicks through `close()` so the
    // poster receives the media back instead of the dialog vanishing.
    this.dialogRef.keydownEvents.subscribe((event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.close();
      }
    });
    this.dialogRef.backdropClick.subscribe(() => this.close());
  }

  protected next(): void {
    this.move(1);
  }

  protected prev(): void {
    this.move(-1);
  }

  protected goTo(index: number): void {
    if (index === this.index()) {
      return;
    }

    this.swap(index, index > this.index() ? 1 : -1);
  }

  protected close(): void {
    const media = this.media()?.nativeElement;
    const origin = this.data.origin;

    if (!media || !origin || !origin.isConnected || prefersReducedMotion()) {
      this.dialogRef.close();
      return;
    }

    Flip.fit(media, origin, {
      absolute: true,
      duration: motion.base,
      ease: motion.easeOut,
      onComplete: () => this.dialogRef.close(),
    });
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.next();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.prev();
    }
  }

  protected onPointerDown(event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0) {
      return;
    }

    this.dragStart = { x: event.clientX, y: event.clientY, time: event.timeStamp };
  }

  protected onPointerUp(event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0) {
      return;
    }

    const start = this.dragStart;
    this.dragStart = null;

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
  }

  protected onPointerCancel(): void {
    this.dragStart = null;
  }

  private move(delta: 1 | -1): void {
    if (!this.hasMultiple) {
      return;
    }

    const length = this.images.length;
    this.swap((this.index() + delta + length) % length, delta);
  }

  /**
   * Crossfades to the next still: a clone keeps the outgoing bitmap on screen
   * while the same `<img>` swaps its source underneath.
   */
  private swap(target: number, direction: 1 | -1): void {
    const media = this.media()?.nativeElement;

    if (media && !prefersReducedMotion()) {
      const leaving = media.cloneNode(true) as HTMLImageElement;
      leaving.classList.add('viewer__image--leaving');
      leaving.removeAttribute('data-flip-id');
      leaving.setAttribute('aria-hidden', 'true');
      leaving.alt = '';

      media.after(leaving);
      gsap.to(leaving, {
        opacity: 0,
        x: direction * 28,
        duration: motion.base,
        ease: motion.easeOut,
        onComplete: () => leaving.remove(),
      });

      gsap.fromTo(
        media,
        { opacity: 0, x: direction * -28 },
        { opacity: 1, x: 0, duration: motion.base, ease: motion.easeOut },
      );
    }

    this.index.set(target);
    this.preload(target + 1);
    this.preload(target - 1);
  }

  private enter(): void {
    const media = this.media()?.nativeElement;
    const reduced = prefersReducedMotion();

    if (media && this.data.state && !reduced) {
      Flip.from(this.data.state, {
        targets: media,
        absolute: true,
        duration: motion.slow,
        ease: motion.easeOut,
      });
    } else if (media && !reduced) {
      gsap.from(media, { opacity: 0, scale: 0.97, duration: motion.base, ease: motion.easeOut });
    }

    const chrome = this.viewer()?.nativeElement.querySelectorAll('[data-viewer-chrome]');
    if (chrome?.length && !reduced) {
      gsap.from(chrome, {
        opacity: 0,
        duration: motion.base,
        delay: motion.fast,
        stagger: 0.04,
        ease: motion.easeOut,
      });
    }

    this.preload(this.data.index - 1);
    this.preload(this.data.index + 1);
  }

  /** Warms the neighbours so the crossfade never waits on the network. */
  private preload(index: number): void {
    const image = this.images[(index + this.images.length) % this.images.length];

    if (!image) {
      return;
    }

    const preload = new Image();
    preload.src = imageUrl(image.path, 'w1280');
  }
}
