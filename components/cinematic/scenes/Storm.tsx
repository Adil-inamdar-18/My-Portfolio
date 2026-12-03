'use client';

import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SplitText from '../SplitText';
import { useGsapScope, useVelocityFx } from '../CinematicProvider';
import { categoryChoreography } from '../animation/choreo';
import { normalizeSkills, type CinematicData } from '../types';

/** display-only titles; unknown categories are shown exactly as supplied */
const DISPLAY: Record<string, string> = {
  Languages: 'Programming Languages',
  Frontend: 'Frontend Development',
  'Backend & APIs': 'Backend Development',
  Databases: 'Databases',
  'Cloud & DevOps': 'Cloud & DevOps',
  Tools: 'Tools & Technologies',
};

interface Group {
  name: string;
  skills: string[];
}

function group(skills: ReturnType<typeof normalizeSkills>): Group[] {
  const map = new Map<string, string[]>();
  for (const s of skills) {
    const k = s.category?.trim() || 'More';
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(s.name);
  }
  return Array.from(map, ([name, list]) => ({ name, skills: list }));
}

/**
 * SCENE 03 — THE STORM: rain + lightning. Skills are grouped by their real category; each category
 * has its own accent, title introduction and item choreography (see categoryChoreography).
 */
export default function Storm({ data }: { data: CinematicData }) {
  const root = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const groups = group(normalizeSkills(data.skills));
  useVelocityFx(body, { skew: 0.08, max: 3, blur: false });

  useGsapScope(
    root,
    ({ reduced, world, tier }) => {
      if (reduced) return;
      // AMV impact when the storm breaks: flash + camera shake
      ScrollTrigger.create({ trigger: root.current, start: 'top 60%', once: true, onEnter: () => world.strike(0.9) });
      // heading: velocity zoom out of the dark
      gsap.fromTo(
        '.cin-storm-head',
        { scale: 1.5, opacity: 0.2 },
        { scale: 1, opacity: 1, ease: 'none', scrollTrigger: { trigger: '.cin-storm-head', start: 'top 95%', end: 'top 45%', scrub: true } },
      );
      root.current?.querySelectorAll<HTMLElement>('.cin-cat').forEach((el, i) => {
        categoryChoreography(
          {
            root: el,
            num: el.querySelector('.cin-cat-num'),
            title: el.querySelector('.cin-cat-title'),
            list: el.querySelector('.cin-cat-list'),
            items: Array.from(el.querySelectorAll<HTMLElement>('.cin-skill')),
          },
          i,
          { light: tier !== 'desktop' },
        );
      });
    },
    [groups.length],
  );

  return (
    <section id="storm" data-scene="storm" ref={root} className="cin-scene cin-storm" aria-label="The Storm">
      <div className="cin-wrap">
        <p className="cin-label">Chapter 03 · The Storm</p>
        <SplitText as="h2" text="Pressure creates power." className="cin-big cin-storm-head" />
      </div>
      {groups.length > 0 && (
        <div className="cin-wrap cin-cats" ref={body}>
          {groups.map((g, i) => (
            <article key={g.name} className="cin-cat" data-v={i % 6} aria-label={DISPLAY[g.name] ?? g.name}>
              <header className="cin-cat-head">
                <span className="cin-cat-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="cin-cat-title">{DISPLAY[g.name] ?? g.name}</h3>
              </header>
              <ul className="cin-cat-list">
                {g.skills.map((s, j) => (
                  <li key={`${s}-${j}`} className={`cin-skill${j % 2 ? ' is-outline' : ''}`}>
                    {s}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
