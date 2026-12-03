import type { World } from '../world';

/**
 * Runs `cb` once the loader has finished (or immediately if it already has).
 * Returns a disposer so callers can clean up inside gsap.context / effects.
 */
export function whenLoaded(world: World, cb: () => void): () => void {
  if (world.loaded) {
    cb();
    return () => undefined;
  }
  const fn = () => cb();
  window.addEventListener('cin:loaded', fn, { once: true });
  return () => window.removeEventListener('cin:loaded', fn);
}
