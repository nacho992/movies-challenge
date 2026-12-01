import { AfterViewInit, Directive, ElementRef, OnDestroy, inject, output } from '@angular/core';

/**
 * Emits `scrolled` while the host sentinel stays near the viewport. Re-checks
 * after each emission so incremental content can chain the next page.
 */
@Directive({ selector: '[appInfiniteScroll]' })
export class InfiniteScrollDirective implements AfterViewInit, OnDestroy {
  readonly scrolled = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private observer?: IntersectionObserver;
  private timer?: ReturnType<typeof setTimeout>;
  private intersecting = false;

  ngAfterViewInit(): void {
    if (typeof IntersectionObserver === 'undefined') {
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        this.intersecting = entries.some((entry) => entry.isIntersecting);
        if (this.intersecting) {
          this.emit();
        }
      },
      { rootMargin: '400px 0px' },
    );
    this.observer.observe(this.host.nativeElement);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    clearTimeout(this.timer);
  }

  private emit(): void {
    this.scrolled.emit();

    clearTimeout(this.timer);
    if (this.intersecting) {
      this.timer = setTimeout(() => this.emit(), 300);
    }
  }
}
