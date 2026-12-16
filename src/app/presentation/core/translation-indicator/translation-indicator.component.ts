import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { I18nService } from '../../../application/i18n/i18n.service';
import { TranslationService } from '../../../application/i18n/translation.service';
import { drawTranslationOrb, type OrbRenderState } from './translation-orb.canvas';

/**
 * Global liquid-glass orb shown while dynamic metadata is being translated.
 * It stretches into a pill reading "Traduciendo...", contracts back into a
 * sphere, and disappears as soon as no translation is pending.
 *
 * The CSS orb remains the baseline/fallback; a DPR-scaled canvas layer adds the
 * liquid silhouette morph, internal refraction, caustics and particles.
 */
@Component({
  selector: 'app-translation-indicator',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './translation-indicator.component.html',
  styleUrl: './translation-indicator.component.scss',
})
export class TranslationIndicatorComponent {
  private static readonly ENTRY_MS = 380;
  private static readonly EXIT_MS = 420;

  protected readonly i18n = inject(I18nService);
  protected readonly translation = inject(TranslationService);

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('orbCanvas');
  protected readonly canvasActive = signal(false);
  protected readonly visible = signal(false);
  protected readonly leaving = signal(false);

  private readonly destroyRef = inject(DestroyRef);
  private exitTimer: ReturnType<typeof setTimeout> | null = null;
  private shownAt = 0;
  private exitStartedAt = 0;

  constructor() {
    this.destroyRef.onDestroy(() => this.clearExitTimer());

    effect(() => {
      const translating = this.translation.translating();
      untracked(() => this.syncVisibility(translating));
    });

    effect((onCleanup) => {
      const canvas = this.canvasRef()?.nativeElement;
      if (!canvas) {
        return;
      }
      onCleanup(this.attachCanvas(canvas));
    });
  }

  private syncVisibility(translating: boolean): void {
    if (translating) {
      this.clearExitTimer();
      if (!this.visible()) {
        this.visible.set(true);
        this.shownAt = performance.now();
      } else if (this.leaving()) {
        // A new translation started mid-exit: re-enter from the spark instead of snapping.
        this.shownAt = performance.now();
      }
      this.leaving.set(false);
      return;
    }

    if (!this.visible() || this.leaving()) {
      return;
    }

    this.leaving.set(true);
    if (this.prefersReducedMotion()) {
      this.visible.set(false);
      this.leaving.set(false);
      return;
    }

    this.exitStartedAt = performance.now();
    this.exitTimer = setTimeout(() => {
      this.exitTimer = null;
      if (!this.translation.translating()) {
        this.visible.set(false);
        this.leaving.set(false);
      }
    }, TranslationIndicatorComponent.EXIT_MS);
  }

  private clearExitTimer(): void {
    if (this.exitTimer !== null) {
      clearTimeout(this.exitTimer);
      this.exitTimer = null;
    }
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  private attachCanvas(canvas: HTMLCanvasElement): () => void {
    const context = this.getCanvasContext(canvas);
    if (!context) {
      return () => {};
    }
    this.canvasActive.set(true);
    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let reducedMotion = motionQuery?.matches ?? false;
    let cssWidth = 0;
    let cssHeight = 0;
    let dpr = 1;
    let rafId: number | null = null;
    let startTime = performance.now();
    let disposed = false;

    const stateAt = (now: number): OrbRenderState => {
      if (reducedMotion) {
        return { entryProgress: 1, exitProgress: 0 };
      }
      return {
        entryProgress: clamp01((now - this.shownAt) / TranslationIndicatorComponent.ENTRY_MS),
        exitProgress: this.leaving()
          ? clamp01((now - this.exitStartedAt) / TranslationIndicatorComponent.EXIT_MS)
          : 0,
      };
    };

    const draw = (elapsedMs: number, state: OrbRenderState): void => {
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawTranslationOrb(context, cssWidth, cssHeight, elapsedMs, reducedMotion, state);
    };

    const render = (now: number): void => {
      if (disposed) {
        return;
      }
      draw(now - startTime, stateAt(now));
      rafId = reducedMotion ? null : requestAnimationFrame(render);
    };

    const stopLoop = (): void => {
      if (rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
      rafId = null;
    };

    const startLoop = (): void => {
      stopLoop();
      if (disposed || cssWidth <= 0 || cssHeight <= 0) {
        return;
      }
      if (reducedMotion || typeof requestAnimationFrame !== 'function') {
        draw(0, stateAt(performance.now()));
        return;
      }
      startTime = performance.now();
      rafId = requestAnimationFrame(render);
    };

    const resize = (): void => {
      if (disposed) {
        return;
      }
      const rect = canvas.getBoundingClientRect();
      cssWidth = rect.width;
      cssHeight = rect.height;
      if (cssWidth <= 0 || cssHeight <= 0) {
        return;
      }

      dpr = Math.min(window.devicePixelRatio || 1, 3);
      const targetWidth = Math.max(1, Math.round(cssWidth * dpr));
      const targetHeight = Math.max(1, Math.round(cssHeight * dpr));
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }

      if (reducedMotion) {
        stopLoop();
        draw(0, stateAt(performance.now()));
      } else if (rafId === null) {
        startLoop();
      } else {
        // Transform reset after resizing: wait for the next scheduled frame.
        draw(performance.now() - startTime, stateAt(performance.now()));
      }
    };

    const onMotionChange = (): void => {
      reducedMotion = motionQuery?.matches ?? false;
      startLoop();
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
    resizeObserver?.observe(canvas);
    motionQuery?.addEventListener('change', onMotionChange);
    resize();

    return () => {
      disposed = true;
      stopLoop();
      resizeObserver?.disconnect();
      motionQuery?.removeEventListener('change', onMotionChange);
      this.canvasActive.set(false);
    };
  }

  private getCanvasContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
    if (typeof canvas.getContext !== 'function') {
      return null;
    }
    try {
      return canvas.getContext('2d');
    } catch {
      return null;
    }
  }
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
