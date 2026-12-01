import { describe, expect, it } from 'vitest';

import { dotWindow } from './dot-window';

describe('dotWindow', () => {
  it('centres the active index with a full window', () => {
    expect(dotWindow(20, 5)).toEqual([2, 3, 4, 5, 6, 7, 8]);
  });

  it('wraps backwards at the first entry', () => {
    expect(dotWindow(20, 0)).toEqual([17, 18, 19, 0, 1, 2, 3]);
  });

  it('wraps forwards at the last entry', () => {
    expect(dotWindow(20, 19)).toEqual([16, 17, 18, 19, 0, 1, 2]);
  });

  it('keeps the active index in the middle of a five dot window', () => {
    const window = dotWindow(20, 3, 5);

    expect(window).toEqual([1, 2, 3, 4, 5]);
    expect(window[Math.floor(window.length / 2)]).toBe(3);
  });

  it('never repeats entries when there are fewer items than slots', () => {
    expect(dotWindow(3, 0)).toEqual([2, 0, 1]);
    expect(dotWindow(2, 0)).toEqual([1, 0]);
    expect(dotWindow(1, 0)).toEqual([0]);
  });

  it('normalises an out of range index', () => {
    expect(dotWindow(20, 22)).toEqual(dotWindow(20, 2));
    expect(dotWindow(20, -1)).toEqual(dotWindow(20, 19));
  });

  it('returns nothing without items', () => {
    expect(dotWindow(0, 0)).toEqual([]);
    expect(dotWindow(20, 0, 0)).toEqual([]);
  });
});
