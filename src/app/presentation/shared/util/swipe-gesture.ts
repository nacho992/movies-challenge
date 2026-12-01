/** A pointer sample in viewport coordinates plus its timestamp (ms). */
export interface SwipePoint {
  x: number;
  y: number;
  time: number;
}

export interface SwipeOptions {
  /** Minimum horizontal travel for a deliberate drag, in px. */
  distance?: number;
  /** Minimum travel for a fast flick, in px. */
  flickDistance?: number;
  /** Minimum speed (px/ms) that turns a short drag into a flick. */
  flickSpeed?: number;
  /** How much horizontal travel must dominate vertical travel. */
  axisRatio?: number;
}

export type SwipeDirection = 'next' | 'prev';

/**
 * Resolves a pointer gesture into a carousel direction.
 *
 * Returns `null` for vertical or diagonal gestures so the page keeps its
 * scroll: a carousel must never steal a vertical pan.
 */
export function swipeDirection(
  start: SwipePoint,
  end: SwipePoint,
  options: SwipeOptions = {},
): SwipeDirection | null {
  const { distance = 48, flickDistance = 20, flickSpeed = 0.5, axisRatio = 1.2 } = options;

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const travelX = Math.abs(dx);
  const travelY = Math.abs(dy);

  if (travelX <= travelY * axisRatio) {
    return null;
  }

  const elapsed = Math.max(end.time - start.time, 1);
  const isFlick = travelX >= flickDistance && travelX / elapsed >= flickSpeed;

  if (travelX < distance && !isFlick) {
    return null;
  }

  return dx < 0 ? 'next' : 'prev';
}
