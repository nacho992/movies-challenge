/**
 * Real indexes for a cyclic dot pager.
 *
 * The active index always lands in the middle of the returned window, and the
 * neighbours wrap around the list, so the strip reads as an infinite loop: at
 * the first entry the window starts with the last ones.
 */
export function dotWindow(total: number, index: number, size = 7): number[] {
  if (total <= 0 || size <= 0) {
    return [];
  }

  const count = Math.min(total, size);
  const center = Math.floor(count / 2);
  const current = ((index % total) + total) % total;

  return Array.from({ length: count }, (_, position) => {
    const offset = position - center;
    return (((current + offset) % total) + total) % total;
  });
}
