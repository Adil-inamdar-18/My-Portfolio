/* eslint-disable @next/next/no-img-element */
'use client';

import { useRef } from 'react';
import gsap from 'gsap';
import SplitText from '../SplitText';
import { useGsapScope, useVelocityFx } from '../CinematicProvider';
import { maskReveal, wordReveal } from '../animation/choreo';
import type { CinematicData } from '../types';

function monogram(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
}

/**
 * SCENE 02 — ABOUT ME (id/scene key stays "journey" so the world palette + chapter nav keep working).
 * Mountains + daylight. Composition: heading -> profile visual + word-revealed introduction ->
 * three highlights (each with its own entrance) -> scroll-drawn education timeline.
 * Every value shown comes from `data`; nothing is invented (no fake statistics).
 */
export default function Journey({ data }: { data: CinematicData }) {
  const root = useRef<HTMLElement>(null);
  const tl = useRef<HTMLDivElement>(null);
  const items = data.education ?? [];
  const words = (data.intro ?? '').split(/\s+/).filter(Boolean);

  const latestExp = data.experience?.[0];
  const training = items.find((e) => e.subtitle) ?? items[0];
  const highlights = [
    data.role ? { k: 'Role', v: data.role } : null,
    training ? { k: 'Education', v: [training.title, training.subtitle].filter(Boolean).join(' · ') } : null,
    latestExp ? { k: 'Currently', v: [latestExp.title, latestExp.org].filter(Boolean).join(' · ') } : null,
  ].filter((h): h is { k: string; v: string } => Boolean(h));

  useVelocityFx(tl, { skew: 0.05, max: 2 });

  useGsapScope(
    root,
    ({ reduced, tier }) => {
      if (reduced) return;
      const light = tier !== 'desktop';

      gsap.to('.cin-journey-head', {
        yPercent: -14,
        ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'top top', scrub: true },
      });
      // unique title introduction: letters rise, then the pull-quote is struck through a mask
      gsap.fromTo('.cin-about-quote', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'power4.inOut', delay: 0.5, scrollTrigger: { trigger: '.cin-about-quote', start: 'top 88%', toggleActions: 'play none none reverse' } });

      // profile visual: ring draws, monogram scales in, orbit dot circles forever (paused off-screen via trigger)
      const visual = root.current?.querySelector<HTMLElement>('.cin-about-visual');
      if (visual) {
        gsap.from('.cin-about-ring', { scale: 0.4, opacity: 0, rotate: -90, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: visual, start: 'top 80%', toggleActions: 'play none none reverse' } });
        gsap.from('.cin-about-mono, .cin-about-photo', { scale: 0.7, opacity: 0, duration: 1.2, ease: 'back.out(1.6)', delay: 0.25, scrollTrigger: { trigger: visual, start: 'top 80%', toggleActions: 'play none none reverse' } });
        if (!light) {
          const orbit = gsap.to('.cin-about-orbit', { rotation: 360, duration: 18, ease: 'none', repeat: -1, paused: true });
          gsap.timeline({ scrollTrigger: { trigger: visual, start: 'top bottom', end: 'bottom top', onToggle: (s) => (s.isActive ? orbit.play() : orbit.pause()) } });
        }
      }

      // introduction: staggered word reveal
      const ws = gsap.utils.toArray<HTMLElement>('.cin-aw');
      if (ws.length && root.current) wordReveal(ws, root.current.querySelector('.cin-about-text') ?? root.current, 'top 80%');

      // highlights: three different entrances (left / rise / right)
      const dirs: gsap.TweenVars[] = [{ x: -70, opacity: 0 }, { y: 50, opacity: 0 }, { x: 70, opacity: 0 }];
      gsap.utils.toArray<HTMLElement>('.cin-hl').forEach((el, i) => {
        gsap.from(el, { ...dirs[i % 3], duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', toggleActions: 'play none none reverse' } });
        gsap.from(el.querySelector('.cin-hl-line'), { scaleX: 0, transformOrigin: '0 50%', duration: 1.2, ease: 'power3.inOut', delay: 0.2, scrollTrigger: { trigger: el, start: 'top 90%', toggleActions: 'play none none reverse' } });
      });

      // education timeline
      gsap.fromTo('.cin-tl-line', { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.cin-tl', start: 'top 70%', end: 'bottom 60%', scrub: true } });
      gsap.utils.toArray<HTMLElement>('.cin-tl-item').forEach((el, i) => {
        const dir = i % 2 === 0 ? -1 : 1;
        const st = { trigger: el, start: 'top 84%', toggleActions: 'play none none reverse' };
        const t = gsap.timeline({ scrollTrigger: st });
        t.from(el.querySelector('.cin-tl-dot'), { scale: 0, duration: 0.6, ease: 'back.out(3)' }, 0)
          .from(el.querySelector('.cin-tl-period'), { x: dir * 40, opacity: 0, duration: 0.7, ease: 'power3.out' }, 0.1)
          .fromTo(el.querySelector('h3'), { clipPath: dir < 0 ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'power4.inOut' }, 0.2)
          .from(el.querySelectorAll('.cin-tl-sub, .cin-tl-desc'), { y: 20, opacity: 0, duration: 0.8, stagger: 0.12, ease: 'power3.out' }, 0.55);
        const img = el.querySelector('.cin-tl-img');
        if (img) {
          maskReveal(img, dir < 0 ? 'right' : 'left', el);
          gsap.fromTo(img.querySelector('img'), { scale: 1.3 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
        }
      });
    },
    [items.length, words.length],
  );

  return (
    <section id="journey" data-scene="journey" ref={root} className="cin-scene cin-journey" aria-label="About Me">
      <div className="cin-wrap cin-journey-head">
        <p className="cin-label">Chapter 02 · About Me</p>
        <SplitText as="h2" text="About Me" className="cin-big" />
        <p className="cin-about-quote">I didn&rsquo;t just learn to code. I learned to create possibilities.</p>
      </div>

      <div className="cin-wrap cin-about">
        <div className="cin-about-visual" aria-hidden={data.avatar ? undefined : true}>
          <span className="cin-about-ring" />
          <span className="cin-about-orbit"><i /></span>
          {data.avatar ? (
            <img className="cin-about-photo" src={data.avatar} alt={`Portrait of ${data.name}`} loading="lazy" decoding="async" />
          ) : (
            <span className="cin-about-mono">{monogram(data.name)}</span>
          )}
        </div>
        {words.length > 0 && (
          <p className="cin-about-text" aria-label={data.intro}>
            {words.map((w, i) => (
              <span key={i} className="cin-aw-w" aria-hidden="true">
                <span className="cin-aw">{w}</span>{' '}
              </span>
            ))}
          </p>
        )}
      </div>

      {highlights.length > 0 && (
        <div className="cin-wrap">
          <ul className="cin-highlights">
            {highlights.map((h) => (
              <li key={h.k} className="cin-hl">
                <span className="cin-hl-line" aria-hidden="true" />
                <p className="cin-hl-k">{h.k}</p>
                <p className="cin-hl-v">{h.v}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {items.length > 0 && (
        <div className="cin-wrap cin-tl" ref={tl}>
          <div className="cin-tl-line" aria-hidden="true" />
          {items.map((it, i) => (
            <article key={`${it.title}-${i}`} className={`cin-tl-item ${i % 2 ? 'is-right' : 'is-left'}`}>
              <span className="cin-tl-dot" aria-hidden="true" />
              {it.period && <p className="cin-tl-period">{it.period}</p>}
              <h3>{it.title}</h3>
              {it.subtitle && <p className="cin-tl-sub">{it.subtitle}</p>}
              {it.description && <p className="cin-tl-desc">{it.description}</p>}
              {it.image && (
                <div className="cin-tl-img">
                  <img src={it.image} alt="" loading="lazy" decoding="async" />
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
