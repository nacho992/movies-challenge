import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

import { I18nService } from '../../../../application/i18n/i18n.service';
import type { MediaImage } from '../../../../domain/models/media.model';
import { gsap, motion, prefersReducedMotion } from '../../anim/gsap';
import { imageUrl } from '../../util/image-url';
import { IMAGE_FLIP_ID } from '../image-viewer/image-viewer.model';

/**
 * Poster slot turned into a small photo deck: the poster sits on top of the
 * first stills, tilts under the cursor and opens the full viewer on click.
 * Without at least two images it degrades to a plain poster.
 */
@Component({
  selector: 'app-poster-deck',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './poster-deck.component.html',
  styleUrl: './poster-deck.component.scss',
})
export class PosterDeckComponent {
  protected readonly i18n = inject(I18nService);
  readonly poster = input.required<string>();
  readonly title = input.required<string>();
  readonly images = input<readonly MediaImage[]>([]);

  /** Emits the poster image so the viewer can Flip into it. */
  readonly openGallery = output<HTMLElement>();

  protected readonly flipId = IMAGE_FLIP_ID;
  protected readonly hasGallery = computed(() => this.images().length > 1);

  /** Two stills peek from behind the poster; more would read as clutter. */
  protected readonly leaves = computed(() =>
    this.images()
      .slice(1, 3)
      .map((image, index) => ({
        key: image.path,
        depth: index + 1,
        url: imageUrl(image.path, 'w300'),
      })),
  );

  private readonly deck = viewChild.required<ElementRef<HTMLElement>>('deck');
  private readonly destroyRef = inject(DestroyRef);

  private readonly canTilt =
    typeof window !== 'undefined' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  private tilt?: {
    element: HTMLElement;
    x: ReturnType<typeof gsap.quickTo>;
    y: ReturnType<typeof gsap.quickTo>;
  };

  constructor() {
    afterNextRender(() => this.dealIn());

    this.destroyRef.onDestroy(() => {
      if (this.tilt) {
        gsap.killTweensOf(this.tilt.element);
      }
    });
  }

  protected leafTransform(depth: number): string {
    return `translate(${depth * 8}px, ${depth * -8}px) rotate(${depth * 2.5}deg)`;
  }

  protected requestOpen(event: MouseEvent): void {
    const button = event.currentTarget as HTMLElement;
    const image = button.querySelector<HTMLElement>('.poster-deck__image') ?? button;

    // A tilted card would give Flip a rotated source rect.
    gsap.set(button, { rotationX: 0, rotationY: 0 });
    this.openGallery.emit(image);
  }

  protected onPointerMove(event: PointerEvent): void {
    if (!this.canTilt || prefersReducedMotion()) {
      return;
    }

    const element = event.currentTarget as HTMLElement;
    const rect = element.getBoundingClientRect();

    if (!rect.width || !rect.height) {
      return;
    }

    if (!this.tilt || this.tilt.element !== element) {
      this.tilt = {
        element,
        x: gsap.quickTo(element, 'rotationX', { duration: motion.base, ease: motion.easeOut }),
        y: gsap.quickTo(element, 'rotationY', { duration: motion.base, ease: motion.easeOut }),
      };
    }

    const dx = (event.clientX - rect.left) / rect.width - 0.5;
    const dy = (event.clientY - rect.top) / rect.height - 0.5;

    this.tilt.x(dy * -10);
    this.tilt.y(dx * 10);
  }

  protected onPointerLeave(event: PointerEvent): void {
    if (!this.canTilt || prefersReducedMotion()) {
      return;
    }

    gsap.to(event.currentTarget as HTMLElement, {
      rotationX: 0,
      rotationY: 0,
      duration: motion.base,
      ease: motion.easeOut,
    });
  }

  /** Deals the deck once on mount: the only motion that runs unattended. */
  private dealIn(): void {
    if (!this.hasGallery() || prefersReducedMotion()) {
      return;
    }

    const host = this.deck().nativeElement;
    const front = host.querySelector('.poster-deck__front');
    const leaves = host.querySelectorAll('.poster-deck__leaf');
    const timeline = gsap.timeline({
      defaults: { duration: motion.slow, ease: motion.easeOut },
    });

    if (front) {
      timeline.from(front, { y: 16, opacity: 0 });
    }

    if (leaves.length) {
      timeline.from(leaves, { x: 0, y: 0, rotation: 0, opacity: 0, stagger: 0.07 }, '-=0.34');
    }
  }
}
