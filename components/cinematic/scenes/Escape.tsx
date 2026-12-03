'use client';

import { useRef } from 'react';
import gsap from 'gsap';
import type { ScrollTrigger } from 'gsap/ScrollTrigger';
import SplitText from '../SplitText';
import { useGsapScope } from '../CinematicProvider';
import { normalizeAchievements, type CinematicData } from '../types';

interface Panel {
  kind: 'Experience' | 'Achievement';
  title: string;
  org?: string;
  period?: string;
  body?: string;
}

/** Each panel's content parts (kind, role, organisation, duration, description) enter separately. */
function panelIntro(panel: HTMLElement, i: number, st: ScrollTrigger.Vars): void {
  const $ = gsap.utils.selector(panel);
  const isExp = panel.dataset.kind === 'Experience';
  const tl = gsap.timeline({ scrollTrigger: st });
  tl.from(panel, { opacity: 0, y: i % 2 ? 60 : -40, scale: 0.94, duration: 1, ease: 'power3.out' }, 0)
    .from($('.cin-panel-dot'), { scale: 0, duration: 0.5, ease: 'back.out(3)' }, 0.1)
    .from($('.cin-panel-kind'), { x: -24, opacity: 0, duration: 0.6, ease: 'power3.out' }, 0.2)
    .fromTo($('h3'), { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.9, ease: 'power4.inOut' }, 0.3)
    .from($('.cin-panel-org'), { y: 16, opacity: 0, duration: 0.6, ease: 'power3.out' }, 0.6)
    .from($('.cin-panel-period'), { x: isExp ? 30 : 0, y: isExp ? 0 : 14, opacity: 0, duration: 0.6, ease: 'power3.out' }, 0.75)
    .from($('.cin-panel-body'), { y: 22, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.9);
}

/**
 * SCENE 05 — EXPERIENCE & ACHIEVEMENTS (key "escape"): golden hour sliding into sunset.
 * Desktop: panels travel on a pinned horizontal "camera dolly"; each panel is introduced when it
 * actually enters frame (containerAnimation). Tablet / mobile / reduced motion: vertical timeline.
 */
export default function Escape({ data }: { data: CinematicData }) {
  const root = useRef<HTMLElement>(null);
  const panels: Panel[] = [
    ...(data.experience ?? []).map((e) => ({ kind: 'Experience' as const, title: e.title, org: e.org, period: e.period, body: e.description })),
    ...normalizeAchievements(data.achievements).map((a) => ({ kind: 'Achievement' as const, title: a.title, period: a.date, body: a.description })),
  ];

  useGsapScope(
    root,
    ({ tier, reduced }) => {
      if (reduced) return;
      gsap.fromTo(
        '.cin-escape-head',
        { yPercent: 12 },
        { yPercent: -12, ease: 'none', scrollTrigger: { trigger: '.cin-escape-head', start: 'top bottom', end: 'bottom top', scrub: true } },
      );
      gsap.fromTo(
        '.cin-escape-quote',
        { clipPath: 'inset(0% 100% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'power4.inOut', scrollTrigger: { trigger: '.cin-escape-quote', start: 'top 88%', toggleActions: 'play none none reverse' } },
      );

      const track = root.current?.querySelector<HTMLElement>('.cin-rail-track');
      const rail = root.current?.querySelector<HTMLElement>('.cin-rail');
      const els = gsap.utils.toArray<HTMLElement>('.cin-panel');

      if (tier === 'desktop' && track && rail) {
        const dist = () => Math.max(0, track.scrollWidth - window.innerWidth);
        const move = gsap.to(track, {
          x: () => -dist(),
          ease: 'none', // containerAnimation requires a linear ease
          scrollTrigger: { trigger: rail, pin: true, scrub: 0.7, start: 'top top', end: () => `+=${dist()}`, invalidateOnRefresh: true, anticipatePin: 1 },
        });
        gsap.from('.cin-rail-line', { scaleX: 0, transformOrigin: '0 50%', duration: 1.6, ease: 'power3.inOut', scrollTrigger: { trigger: rail, start: 'top 70%', toggleActions: 'play none none reverse' } });
        els.forEach((el, i) => {
          panelIntro(el, i, { trigger: el, containerAnimation: move, start: 'left 88%', toggleActions: 'play none none reverse' });
        });
      } else {
        els.forEach((el, i) => panelIntro(el, i, { trigger: el, start: 'top 88%', toggleActions: 'play none none reverse' }));
      }
    },
    [panels.length],
  );

  return (
    <section id="escape" data-scene="escape" ref={root} className="cin-scene cin-escape" aria-label="Experience and Achievements">
      <div className="cin-wrap cin-escape-intro">
        <div className="cin-escape-head">
          <p className="cin-label">Chapter 05 · The Escape</p>
          <SplitText as="h2" text="Experience & Achievements" className="cin-big" />
          <p className="cin-escape-quote">The possibilities are endless.</p>
        </div>
      </div>
      {panels.length > 0 && (
        <div className="cin-rail">
          <div className="cin-rail-track">
            <span className="cin-rail-line" aria-hidden="true" />
            {panels.map((p, i) => (
              <article key={`${p.title}-${i}`} className={`cin-panel ${p.kind === 'Experience' ? 'is-exp' : 'is-ach'}`} data-kind={p.kind}>
                <span className="cin-panel-dot" aria-hidden="true" />
                <p className="cin-panel-kind">{p.kind}</p>
                <h3>{p.title}</h3>
                {p.org && <p className="cin-panel-org">{p.org}</p>}
                {p.period && <p className="cin-panel-period">{p.period}</p>}
                {p.body && <p className="cin-panel-body">{p.body}</p>}
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
