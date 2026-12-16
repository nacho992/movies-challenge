import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';

import { I18nService } from '../../../../application/i18n/i18n.service';
import { ScrollNavComponent } from '../scroll-nav/scroll-nav.component';

/**
 * Horizontal track with edge-aware navigation arrows. Content is projected
 * directly into the scrolling container, so consumers only style their items.
 */
@Component({
  selector: 'app-horizontal-scroller',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ScrollNavComponent],
  templateUrl: './horizontal-scroller.component.html',
  styleUrl: './horizontal-scroller.component.scss',
})
export class HorizontalScrollerComponent implements AfterViewInit {
  readonly showNav = input(true);
  readonly snap = input(true);
  readonly previousLabel = input<string | null>(null);
  readonly nextLabel = input<string | null>(null);
  protected readonly i18n = inject(I18nService);

  protected readonly canScrollPrevious = signal(false);
  protected readonly canScrollNext = signal(false);
  protected readonly overflowing = signal(false);

  private readonly track = viewChild.required<ElementRef<HTMLDivElement>>('track');
  private readonly destroyRef = inject(DestroyRef);

  private resizeObserver?: ResizeObserver;
  private mutationObserver?: MutationObserver;

  ngAfterViewInit(): void {
    const element = this.track().nativeElement;

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.updateEdges());
      this.resizeObserver.observe(element);
    }

    if (typeof MutationObserver !== 'undefined') {
      this.mutationObserver = new MutationObserver(() => this.updateEdges());
      this.mutationObserver.observe(element, { childList: true });
    }

    this.updateEdges();

    this.destroyRef.onDestroy(() => {
      this.resizeObserver?.disconnect();
      this.mutationObserver?.disconnect();
    });
  }

  protected updateEdges(): void {
    const element = this.track().nativeElement;
    const maxScroll = element.scrollWidth - element.clientWidth;

    this.overflowing.set(maxScroll > 1);
    this.canScrollPrevious.set(element.scrollLeft > 1);
    this.canScrollNext.set(element.scrollLeft < maxScroll - 1);
  }

  protected scroll(direction: -1 | 1): void {
    const element = this.track().nativeElement;
    element.scrollBy({
      left: direction * element.clientWidth * 0.8,
      behavior: 'smooth',
    });
  }
}
