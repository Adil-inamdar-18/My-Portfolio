'use client';

import { useLayoutEffect, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useCinematic } from './CinematicProvider';

const SEEN_KEY = 'cin-loader-seen';

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w[0].toUpperCase())
    .join('');
}

function readSeen(): boolean {
  try {
    return window.sessionStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}
function writeSeen(): void {
  try {
    window.sessionStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* storage can be blocked — loader then simply plays again, which is harmless */
  }
}

/**
 * Cinematic opening loader.
 *  - Progress is REAL: fonts + window load + eager images. It can never get stuck (6.5 s hard cap).
 *  - The short opening sequence (ray -> initials) runs in parallel with loading, so once the content is
 *    ready the curtain opens immediately instead of waiting for a fixed timer.
 *  - Skipped for reduced motion and for repeat visits within the same browser session.
 *  - When it opens it sets `world.loaded` and fires `cin:loaded`, which starts the hero sequence.
 */
export default function Loader({ name }: { name: string }) {
  const { ready, reduced, world } = useCinematic();
  const root = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(false);

  // decide before first paint so a repeat visit never flashes the loader
  useLayoutEffect(() => {
    if (reduced && ready) {
      world.loaded = true;
      setGone(true);
      window.dispatchEvent(new Event('cin:loaded'));
    } else if (ready && readSeen()) {
      world.fast = true;
      world.loaded = true;
      setGone(true);
      window.dispatchEvent(new Event('cin:loaded'));
    }
  }, [ready, reduced, world]);

  useEffect(() => {
    const el = root.current;
    if (!ready || reduced || gone || !el) return;

    const q = <T extends Element>(s: string) => el.querySelector<T>(s);
    const bar = q<HTMLElement>('.cin-loader-bar i');
    const pct = q<HTMLElement>('.cin-loader-pct');
    const state = { v: 0 };
    const done = { fonts: false, load: false, imgs: false, intro: false };
    let finished = false;
    const disposers: Array<() => void> = [];

    const paint = () => {
      if (bar) bar.style.transform = `scaleX(${state.v.toFixed(3)})`;
      if (pct) pct.textContent = `${Math.round(state.v * 100)}`;
    };

    const exit = () => {
      if (finished) return;
      finished = true;
      gsap
        .timeline({
          onComplete: () => {
            writeSeen();
            setGone(true);
          },
        })
        .to(state, { v: 1, duration: 0.25, ease: 'none', onUpdate: paint }, 0)
        .to('.cin-loader-ui', { opacity: 0, y: -12, duration: 0.45, ease: 'power2.in' }, 0.3)
        .to('.cin-ray', { scaleY: 5, duration: 0.6, ease: 'power2.in' }, 0.35)
        .call(() => {
          world.loaded = true;
          window.dispatchEvent(new Event('cin:loaded'));
        }, undefined, 0.6)
        .to('.cin-loader-top', { yPercent: -101, duration: 1.7, ease: 'power3.inOut' }, 0.6)
        .to('.cin-loader-bot', { yPercent: 101, duration: 1.7, ease: 'power3.inOut' }, 0.6)
        .to('.cin-ray', { opacity: 0, duration: 0.6 }, 1.2)
        .to('.cin-loader-glow', { opacity: 0, duration: 1, ease: 'power1.out' }, 0.9);
    };

    const target = () =>
      (done.fonts ? 0.35 : 0) + (done.load ? 0.4 : 0) + (done.imgs ? 0.25 : 0);

    const check = () => {
      gsap.to(state, { v: Math.max(state.v, target() * 0.98), duration: 0.5, ease: 'power1.out', overwrite: true, onUpdate: paint });
      if (done.fonts && done.load && done.imgs && done.intro) exit();
    };

    // --- real measurements --------------------------------------------------
    if (document.fonts?.ready) document.fonts.ready.then(() => { done.fonts = true; check(); }).catch(() => { done.fonts = true; check(); });
    else done.fonts = true;

    if (document.readyState === 'complete') done.load = true;
    else {
      const onLoad = () => { done.load = true; check(); };
      window.addEventListener('load', onLoad, { once: true });
      disposers.push(() => window.removeEventListener('load', onLoad));
    }

    const eager = Array.from(document.images).filter((i) => i.loading !== 'lazy' && !i.complete);
    if (eager.length === 0) done.imgs = true;
    else {
      let left = eager.length;
      const hit = () => { if (--left <= 0) { done.imgs = true; check(); } };
      eager.forEach((i) => {
        i.addEventListener('load', hit, { once: true });
        i.addEventListener('error', hit, { once: true });
      });
    }

    // --- opening sequence (runs while loading) -------------------------------
    const intro = gsap.timeline({ onComplete: () => { done.intro = true; check(); } });
    intro
      .fromTo('.cin-loader-glow', { scale: 0.2, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.2, ease: 'power2.out' }, 0)
      .fromTo('.cin-ray', { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.9, ease: 'power3.inOut' }, 0.1)
      .fromTo('.cin-loader-dot', { opacity: 0, y: 20 }, { opacity: 0.9, y: -20, duration: 1.4, ease: 'sine.inOut', stagger: 0.06 }, 0.3)
      .fromTo('.cin-loader-initials span', { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.8, ease: 'power4.out', stagger: 0.12 }, 0.5)
      .fromTo('.cin-loader-sub, .cin-loader-bar, .cin-loader-count', { opacity: 0 }, { opacity: 1, duration: 0.6, stagger: 0.1 }, 0.9);

    // never get stuck
    const cap = window.setTimeout(() => {
      done.fonts = done.load = done.imgs = done.intro = true;
      intro.progress(1);
      exit();
    }, 6500);

    check();
    return () => {
      window.clearTimeout(cap);
      disposers.forEach((d) => d());
      intro.kill();
      gsap.killTweensOf(state);
      gsap.killTweensOf(el.querySelectorAll('*'));
    };
  }, [ready, reduced, gone, world]);

  if (gone) return null;

  const dots = Array.from({ length: 14 }, (_, i) => i);
  return (
    <div ref={root} className="cin-loader" role="status" aria-live="polite" aria-label="Loading">
      <div className="cin-loader-half cin-loader-top" />
      <div className="cin-loader-half cin-loader-bot" />
      <div className="cin-loader-glow" aria-hidden="true" />
      <div className="cin-ray" />
      <div className="cin-loader-dots" aria-hidden="true">
        {dots.map((i) => (
          <i key={i} className="cin-loader-dot" style={{ left: `${8 + ((i * 37) % 84)}%`, top: `${40 + ((i * 17) % 22)}%` }} />
        ))}
      </div>
      <div className="cin-loader-ui">
        <p className="cin-loader-initials" aria-hidden="true">
          {initialsOf(name).split('').map((c, i) => (
            <span key={i}>{c}</span>
          ))}
        </p>
        <p className="cin-loader-sub">{name}</p>
        <div className="cin-loader-bar" aria-hidden="true">
          <i />
        </div>
        <p className="cin-loader-count" aria-hidden="true">
          <span className="cin-loader-pct">0</span>%
        </p>
      </div>
    </div>
  );
}