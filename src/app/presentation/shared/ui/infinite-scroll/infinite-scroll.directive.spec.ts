import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { InfiniteScrollDirective } from './infinite-scroll.directive';

@Component({
  imports: [InfiniteScrollDirective],
  template: `<div appInfiniteScroll (scrolled)="onScrolled()"></div>`,
})
class HostComponent {
  scrolledCount = 0;

  onScrolled(): void {
    this.scrolledCount++;
  }
}

/** jsdom ships no IntersectionObserver; this stand-in records instances and lets tests fire entries. */
class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];

  readonly observe = vi.fn<(target: Element) => void>();
  readonly unobserve = vi.fn<(target: Element) => void>();
  readonly disconnect = vi.fn<() => void>();

  constructor(
    readonly callback: IntersectionObserverCallback,
    readonly options?: IntersectionObserverInit,
  ) {
    FakeIntersectionObserver.instances.push(this);
  }

  intersect(isIntersecting: boolean): void {
    this.callback(
      [{ isIntersecting } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
}

function render(): {
  host: HostComponent;
  sentinel: HTMLElement;
  observer: FakeIntersectionObserver;
} {
  FakeIntersectionObserver.instances = [];
  const fixture = TestBed.createComponent(HostComponent);
  fixture.detectChanges();
  return {
    host: fixture.componentInstance,
    sentinel: fixture.nativeElement.querySelector('div') as HTMLElement,
    observer: FakeIntersectionObserver.instances[0],
  };
}

describe('InfiniteScrollDirective', () => {
  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('observes the sentinel with the 400px pre-fetch margin and emits once when it intersects', () => {
    const { host, sentinel, observer } = render();

    expect(observer.options?.rootMargin).toBe('400px 0px');
    expect(observer.observe).toHaveBeenCalledWith(sentinel);
    expect(host.scrolledCount).toBe(0);

    observer.intersect(true);

    expect(host.scrolledCount).toBe(1);
  });

  it('does not emit for entries outside the viewport', () => {
    const { host, observer } = render();

    observer.intersect(false);

    expect(host.scrolledCount).toBe(0);
  });

  it('re-emits every 300ms while the sentinel stays visible', () => {
    vi.useFakeTimers();
    const { host, observer } = render();

    observer.intersect(true);
    expect(host.scrolledCount).toBe(1);

    vi.advanceTimersByTime(300);
    expect(host.scrolledCount).toBe(2);

    vi.advanceTimersByTime(600);
    expect(host.scrolledCount).toBe(4);
  });

  it('stops re-emitting once the sentinel leaves the viewport', () => {
    vi.useFakeTimers();
    const { host, observer } = render();

    observer.intersect(true);
    observer.intersect(false);

    // The tick already in flight may land once; no further re-emission is scheduled.
    vi.advanceTimersByTime(300);
    expect(host.scrolledCount).toBe(2);

    vi.advanceTimersByTime(3000);
    expect(host.scrolledCount).toBe(2);
  });

  it('disconnects the observer and cancels pending re-emissions on destroy', () => {
    vi.useFakeTimers();
    FakeIntersectionObserver.instances = [];
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const observer = FakeIntersectionObserver.instances[0];

    observer.intersect(true);
    expect(fixture.componentInstance.scrolledCount).toBe(1);

    fixture.destroy();

    expect(observer.disconnect).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(3000);
    expect(fixture.componentInstance.scrolledCount).toBe(1);
  });

  it('degrades to a no-op when IntersectionObserver is unavailable', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const fixture = TestBed.createComponent(HostComponent);

    expect(() => fixture.detectChanges()).not.toThrow();
    expect(fixture.componentInstance.scrolledCount).toBe(0);
  });
});
