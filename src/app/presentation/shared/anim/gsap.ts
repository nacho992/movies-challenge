import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

export { Flip, gsap };

/**
 * Numeric mirror of the motion tokens in `src/styles/abstracts/_tokens.scss`.
 * CSS owns the transition tokens; GSAP needs the same language so the two
 * systems never drift apart.
 */
export const motion = {
  fast: 0.16,
  base: 0.24,
  slow: 0.48,
  easeOut: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
} as const;

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
