'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useCinematic } from './CinematicProvider';

/**
 * Global scene-to-scene transition: a light streak sweeps across the frame when a new scene
 * is entered at speed. It only fires when the viewer is actually moving fast (|velocity| > 4), so
 * every streak has a reason (a "cut" between two scenes) and never appears while reading.
 * Off for reduced motion and on mobile. Everything is created inside one gsap.context (auto cleanup).
 */
export default function Transitions() {
  const { ready, reduced, tier, world } = useCinematic();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!ready || reduced || tier === 'mobile' || !el) return;
    const ctx = gsap.context(() => {
      const streak = el.querySelector<HTMLElement>('.cin-streak');
      if (!streak) return;
      const fire = (dir: 1 | -1) => {
        if (Math.abs(world.vel) < 4) return;
        gsap.fromTo(
          streak,
          { xPercent: dir > 0 ? -120 : 220, opacity: 0.85, skewX: -18 * dir },
          { xPercent: dir > 0 ? 220 : -120, opacity: 0, duration: 0.75, ease: 'power3.in', overwrite: true },
        );
      };
      document.querySelectorAll<HTMLElement>('[data-scene]').forEach((sec, i) => {
        if (i === 0) return;
        ScrollTrigger.create({ trigger: sec, start: 'top 80%', onEnter: () => fire(1), onEnterBack: () => fire(-1) });
      });
    }, el);
    return () => ctx.revert();
  }, [ready, reduced, tier, world]);

  return (
    <div ref={box} className="cin-streaks" aria-hidden="true">
      <div className="cin-streak" />
    </div>
  );
}
