'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { World, type SceneId } from './world';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
}

export type Tier = 'desktop' | 'tablet' | 'mobile';

interface CinematicContextValue {
  world: World;
  tier: Tier;
  reduced: boolean;
  /** true once client-side detection (tier, reduced-motion) has run */
  ready: boolean;
  lenis: RefObject<Lenis | null>;
  scrollToId: (id: string) => void;
}

const CinematicContext = createContext<CinematicContextValue | null>(null);

export function useCinematic(): CinematicContextValue {
  const ctx = useContext(CinematicContext);
  if (!ctx) throw new Error('useCinematic must be used inside <CinematicProvider>');
  return ctx;
}

function detectTier(): Tier {
  const w = window.innerWidth;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const mem = nav.deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency ?? 8;
  if (w < 768) return 'mobile';
  if (w < 1100 || mem <= 4 || cores <= 4) return 'tablet';
  return 'desktop';
}

export function CinematicProvider({ children }: { children: ReactNode }) {
  const [world] = useState(() => new World());
  const [tier, setTier] = useState<Tier>('desktop');
  const [reduced, setReduced] = useState(false);
  const [ready, setReady] = useState(false);
  const lenisRef = useRef<Lenis | null>(null);

  // 1) device capability + reduced-motion detection
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      setTier(detectTier());
      setReduced(mq.matches);
    };
    apply();
    setReady(true);
    let t: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      if (t) clearTimeout(t);
      t = setTimeout(apply, 250);
    };
    window.addEventListener('resize', onResize);
    mq.addEventListener('change', apply);
    return () => {
      if (t) clearTimeout(t);
      window.removeEventListener('resize', onResize);
      mq.removeEventListener('change', apply);
    };
  }, []);

  // 2) smooth scroll + world clock + scene stops
  useEffect(() => {
    if (!ready) return;
    world.calm = reduced;

    let lenis: Lenis | null = null;
    let raf: ((time: number) => void) | null = null;
    let onNativeScroll: (() => void) | null = null;

    if (!reduced) {
      lenis = new Lenis({
        duration: 1.15,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });
      lenisRef.current = lenis;
      lenis.on('scroll', (l: Lenis) => {
        world.y = l.scroll;
        world.vel = l.velocity;
        ScrollTrigger.update();
      });
      const instance = lenis;
      raf = (time: number) => instance.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
    } else {
      onNativeScroll = () => {
        world.y = window.scrollY;
        world.vel = 0;
      };
      window.addEventListener('scroll', onNativeScroll, { passive: true });
      onNativeScroll();
    }

    const tick = (_time: number, dt: number) => world.update(Math.min(dt, 100) / 1000);
    gsap.ticker.add(tick, false, true);

    const buildStops = () => {
      const els = Array.from(document.querySelectorAll<HTMLElement>('[data-scene]'));
      const vh = window.innerHeight;
      const max = document.documentElement.scrollHeight - vh;
      world.setStops(
        els.map((el) => ({
          id: el.dataset.scene as SceneId,
          top: el.getBoundingClientRect().top + window.scrollY,
          height: el.offsetHeight,
        })),
        vh,
        max,
      );
    };
    ScrollTrigger.addEventListener('refresh', buildStops);
    buildStops();

    // layout shifts (images/video/backend content arriving) -> debounced refresh
    let lastH = document.body.scrollHeight;
    let rt: ReturnType<typeof setTimeout> | undefined;
    const ro = new ResizeObserver(() => {
      if (rt) clearTimeout(rt);
      rt = setTimeout(() => {
        const h = document.body.scrollHeight;
        if (Math.abs(h - lastH) > 2) {
          lastH = h;
          ScrollTrigger.refresh();
        }
      }, 400);
    });
    ro.observe(document.body);
    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener('load', onLoad);
    if (document.fonts?.ready) document.fonts.ready.then(() => ScrollTrigger.refresh()).catch(() => undefined);
    const first = setTimeout(() => ScrollTrigger.refresh(), 300);

    return () => {
      clearTimeout(first);
      if (rt) clearTimeout(rt);
      ro.disconnect();
      window.removeEventListener('load', onLoad);
      ScrollTrigger.removeEventListener('refresh', buildStops);
      gsap.ticker.remove(tick);
      if (raf) gsap.ticker.remove(raf);
      if (onNativeScroll) window.removeEventListener('scroll', onNativeScroll);
      if (lenis) {
        lenis.destroy();
        lenisRef.current = null;
      }
    };
  }, [ready, reduced, world]);

  const scrollToId = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenisRef.current) lenisRef.current.scrollTo(el, { duration: 1.6 });
    else el.scrollIntoView({ behavior: 'auto' });
  }, []);

  const value = useMemo<CinematicContextValue>(
    () => ({ world, tier, reduced, ready, lenis: lenisRef, scrollToId }),
    [world, tier, reduced, ready, scrollToId],
  );

  const cls = ['cin-root', ready ? 'cin-ready' : '', reduced ? 'cin-reduced' : '', `cin-${tier}`]
    .filter(Boolean)
    .join(' ');

  return (
    <CinematicContext.Provider value={value}>
      <div className={cls}>{children}</div>
    </CinematicContext.Provider>
  );
}

interface ScopeEnv {
  tier: Tier;
  reduced: boolean;
  world: World;
  /**
   * Runs `fn` inside this scope's gsap.context. Use it for tweens that are created LATER (e.g. from the
   * loader's `cin:loaded` event): anything created outside the context is never reverted on cleanup.
   */
  add: (fn: () => void) => void;
}

/**
 * Runs `build` inside a gsap.context scoped to `scope` once the provider is ready.
 * Every timeline / ScrollTrigger created inside is reverted automatically on cleanup
 * (unmount, tier change, reduced-motion toggle) — no leaks.
 */
export function useGsapScope(
  scope: RefObject<HTMLElement | null>,
  build: (env: ScopeEnv) => void | (() => void),
  deps: ReadonlyArray<unknown> = [],
): void {
  const { ready, tier, reduced, world } = useCinematic();
  useEffect(() => {
    const el = scope.current;
    if (!ready || !el) return;
    let cleanup: void | (() => void);
    const ctx = gsap.context(() => undefined, el);
    ctx.add(() => {
      cleanup = build({ tier, reduced, world, add: (fn) => { ctx.add(fn); } });
    });
    return () => {
      if (typeof cleanup === 'function') cleanup(); // e.g. remove the `cin:loaded` listener
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, tier, reduced, world, ...deps]);
}

/**
 * Velocity-driven AMV feel: skews (and optionally motion-blurs) an element with scroll velocity.
 * Disabled on mobile and for reduced motion.
 */
export function useVelocityFx(
  ref: RefObject<HTMLElement | null>,
  opts: { skew?: number; max?: number; blur?: boolean } = {},
): void {
  const { world, ready, tier, reduced } = useCinematic();
  const { skew = 0.1, max = 5, blur = false } = opts;
  useEffect(() => {
    const el = ref.current;
    if (!ready || reduced || tier === 'mobile' || !el) return;
    const setSkew = gsap.quickSetter(el, 'skewY', 'deg') as (v: number) => void;
    let blurred = false;
    const fn = () => {
      setSkew(gsap.utils.clamp(-max, max, -world.vel * skew));
      if (blur) {
        const b = Math.abs(world.vel) > 10 ? Math.min(3, (Math.abs(world.vel) - 10) * 0.12) : 0;
        if (b > 0) {
          el.style.filter = `blur(${b.toFixed(2)}px)`;
          blurred = true;
        } else if (blurred) {
          el.style.filter = '';
          blurred = false;
        }
      }
    };
    gsap.ticker.add(fn);
    return () => {
      gsap.ticker.remove(fn);
      gsap.set(el, { skewY: 0 });
      el.style.filter = '';
    };
  }, [ready, reduced, tier, world, ref, skew, max, blur]);
}
