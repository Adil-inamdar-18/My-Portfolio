'use client';

import { createElement, Fragment, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useCinematic } from './CinematicProvider';
import { whenLoaded } from './animation/loaded';

interface SplitTextProps {
  text: string;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'div';
  className?: string;
  /** ScrollTrigger start position */
  start?: string;
  stagger?: number;
  delay?: number;
  /** hero title: start only after the loader has opened (instead of on scroll) */
  waitForLoad?: boolean;
}

/**
 * Cinematic text splitting without GSAP's paid SplitText plugin.
 * Accessible: the wrapper carries the full text as aria-label, glyph spans are aria-hidden.
 */
export default function SplitText({
  text,
  as = 'h2',
  className,
  start = 'top 82%',
  stagger = 0.028,
  delay = 0,
  waitForLoad = false,
}: SplitTextProps) {
  const ref = useRef<HTMLElement>(null);
  const { ready, reduced, world } = useCinematic();

  useEffect(() => {
    const el = ref.current;
    if (!ready || !el) return;
    const chars = el.querySelectorAll('.cin-char');
    if (reduced) {
      gsap.set(chars, { opacity: 1, yPercent: 0 });
      return;
    }
    let stop: (() => void) | undefined;
    let ctx: ReturnType<typeof gsap.context> | undefined;
    ctx = gsap.context(() => {
      const from = { yPercent: 115, opacity: 0, rotate: 6 };
      const to = { yPercent: 0, opacity: 1, rotate: 0, duration: 1.1, ease: 'power4.out', stagger };
      if (waitForLoad) {
        if (el.dataset.shown === '1') {
          gsap.set(chars, { yPercent: 0, opacity: 1, rotate: 0 }); // already played (e.g. tier change)
        } else {
          gsap.set(chars, from);
          stop = whenLoaded(world, () => {
            el.dataset.shown = '1';
            const play = () => gsap.to(chars, { ...to, delay: world.fast ? delay * 0.35 : delay });
            if (ctx) ctx.add(play); // fired later by the loader event: keep it inside the context so cleanup reverts it
            else play(); // already loaded: we are still inside the context callback
          });
        }
      } else {
        gsap.fromTo(chars, from, { ...to, delay, scrollTrigger: { trigger: el, start, toggleActions: 'play none none reverse' } });
      }
    }, el);
    return () => {
      stop?.();
      ctx?.revert();
    };
  }, [ready, reduced, text, start, stagger, delay, waitForLoad, world]);

  const words = text.split(' ');
  return createElement(
    as,
    { ref, className: `cin-split ${className ?? ''}`.trim(), 'aria-label': text },
    words.map((w, wi) => (
      <Fragment key={wi}>
        <span className="cin-word" aria-hidden="true">
          {Array.from(w).map((c, ci) => (
            <span key={ci} className="cin-char">
              {c}
            </span>
          ))}
        </span>
        {/* the separator lives OUTSIDE the clipped word box: inside it, it could wrap onto an empty line */}
        {wi < words.length - 1 ? ' ' : null}
      </Fragment>
    )),
  );
}
