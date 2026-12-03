'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useCinematic } from './CinematicProvider';
import AmbientAudio from './AmbientAudio';
import type { SceneId } from './world';

export const CHAPTERS: { id: SceneId; title: string }[] = [
  { id: 'awakening', title: 'The Awakening' },
  { id: 'journey', title: 'About Me' },
  { id: 'storm', title: 'The Storm' },
  { id: 'creations', title: 'The Creations' },
  { id: 'escape', title: 'Experience & Achievements' },
  { id: 'horizon', title: 'The Final Horizon' },
];

/**
 * Minimal transparent navigation: name, chapter dots, "03 / 06 — The Storm" indicator,
 * scroll progress line and the audio toggle. Always keyboard reachable.
 */
export default function ChapterNav({ name, audioSrc }: { name: string; audioSrc?: string }) {
  const { world, ready, scrollToId } = useCinematic();
  const [active, setActive] = useState(0);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready) return;
    const triggers: ScrollTrigger[] = [];
    CHAPTERS.forEach((c, i) => {
      const el = document.getElementById(c.id);
      if (!el) return;
      triggers.push(
        ScrollTrigger.create({
          trigger: el,
          start: 'top 50%',
          end: 'bottom 50%',
          onToggle: (self) => {
            if (self.isActive) setActive(i);
          },
        }),
      );
    });
    const fn = () => {
      if (bar.current) bar.current.style.transform = `scaleX(${world.p.toFixed(4)})`;
    };
    gsap.ticker.add(fn);
    return () => {
      gsap.ticker.remove(fn);
      triggers.forEach((t) => t.kill());
    };
  }, [ready, world]);

  return (
    <>
      <div className="cin-progress" aria-hidden="true">
        <div ref={bar} className="cin-progress-bar" />
      </div>

      <header className="cin-nav">
        <a
          className="cin-nav-name"
          href="#awakening"
          onClick={(e) => {
            e.preventDefault();
            scrollToId('awakening');
          }}
        >
          {name}
        </a>
        <AmbientAudio src={audioSrc} />
      </header>

      <nav className="cin-dots" aria-label="Chapters">
        {CHAPTERS.map((c, i) => (
          <button
            key={c.id}
            type="button"
            className={i === active ? 'is-active' : ''}
            aria-label={`Go to chapter ${i + 1}: ${c.title}`}
            aria-current={i === active ? 'true' : undefined}
            onClick={() => scrollToId(c.id)}
          >
            <span className="cin-dot-label">{c.title}</span>
            <span className="cin-dot" />
          </button>
        ))}
      </nav>

      <p className="cin-chapter" aria-live="polite">
        <b>{String(active + 1).padStart(2, '0')}</b> / 06 — {CHAPTERS[active].title}
      </p>
    </>
  );
}
