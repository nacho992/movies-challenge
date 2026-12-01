import { describe, expect, it } from 'vitest';

import { swipeDirection } from './swipe-gesture';

const at = (x: number, y: number, time = 0) => ({ x, y, time });

describe('swipeDirection', () => {
  it('moves to the next slide when dragging left', () => {
    expect(swipeDirection(at(300, 300), at(200, 300, 200))).toBe('next');
  });

  it('moves to the previous slide when dragging right', () => {
    expect(swipeDirection(at(200, 300), at(300, 300, 200))).toBe('prev');
  });

  it('ignores a slow drag under the distance threshold', () => {
    expect(swipeDirection(at(300, 300), at(270, 300, 800))).toBeNull();
  });

  it('accepts a short, fast flick', () => {
    expect(swipeDirection(at(300, 300), at(275, 300, 20))).toBe('next');
  });

  it('accepts a drag that lands exactly on the distance threshold', () => {
    expect(swipeDirection(at(300, 300), at(252, 300, 900))).toBe('next');
  });

  it('rejects vertical gestures so the page keeps scrolling', () => {
    expect(swipeDirection(at(300, 400), at(290, 200, 200))).toBeNull();
  });

  it('rejects diagonal gestures', () => {
    expect(swipeDirection(at(300, 400), at(220, 320, 200))).toBeNull();
  });

  it('rejects a gesture with no horizontal travel', () => {
    expect(swipeDirection(at(300, 400), at(300, 400, 200))).toBeNull();
  });

  it('scores the axis as dominant only above the ratio', () => {
    expect(swipeDirection(at(300, 300), at(300 - 60, 300 + 60, 200))).toBeNull();
    expect(swipeDirection(at(300, 300), at(300 - 60, 300 + 40, 200))).toBe('next');
  });

  it('honours custom thresholds', () => {
    expect(swipeDirection(at(300, 300), at(280, 300, 900), { distance: 10 })).toBe('next');
    expect(swipeDirection(at(300, 300), at(200, 300, 900), { distance: 150 })).toBeNull();
  });
});
