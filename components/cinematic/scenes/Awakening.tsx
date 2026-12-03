'use client';

import { useRef } from 'react';
import gsap from 'gsap';
import SplitText from '../SplitText';
import HeroCharacter from '../HeroCharacter';
import { useGsapScope } from '../CinematicProvider';
import { whenLoaded } from '../animation/loaded';
import { sentences, type CinematicData } from '../types';

/**
 * SCENE 01 — THE AWAKENING: dark screen -> ray of light (Loader) -> sunrise over mountains ->
 * traveller appears -> name -> role -> introduction. Scrolling walks the traveller away through the
 * clouds while the camera pushes in.
 */
export default function Awakening({ data }: { data: CinematicData }) {
  const root = useRef<HTMLElement>(null);
  // hero only carries the first sentence; the full introduction lives in About Me
  const lines = sentences(data.intro).slice(0, 1);

  useGsapScope(root, ({ reduced, world, add }) => {
    let stop: (() => void) | undefined;

    if (reduced || world.introPlayed) {
      world.intro = 1;
      world.introPlayed = true;
    } else {
      world.introPlayed = true;
      world.intro = 0; // sky stays dark under the loader
      stop = whenLoaded(world, () =>
        // fired by the loader event, i.e. outside the build callback -> add() keeps it inside the scope
        add(() => {
          const k = world.fast ? 0.4 : 1; // repeat visits: shorter reveal
          gsap
            .timeline()
            .to(world, { intro: 1, duration: 3.4 * k, ease: 'power2.inOut' }, 0)
            .from('.cin-awk-sticky .cin-label', { y: 16, opacity: 0, duration: 1 * k }, 1.2 * k)
            .from('.cin-role', { y: 20, opacity: 0, duration: 1 * k }, 2.4 * k)
            .from('.cin-intro-line', { y: 28, opacity: 0, duration: 1.1 * k, stagger: 0.22, ease: 'power3.out' }, 2.8 * k)
            .from('.cin-quote', { opacity: 0, letterSpacing: '0.5em', duration: 1.8 * k, ease: 'power2.out' }, 3.4 * k)
            .from('.cin-scrollcue', { opacity: 0, duration: 1 * k }, 4 * k);
        }),
      );
    }

    if (!reduced) {
      // scroll pushes the camera through the scene
      gsap
        .timeline({ scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: true } })
        .to('.cin-awk-sticky', { scale: 1.18, ease: 'none', duration: 1 }, 0)
        .to('.cin-awk-sticky', { opacity: 0, ease: 'none', duration: 0.4 }, 0.62);
    }

    return () => stop?.();
  });

  return (
    <section id="awakening" data-scene="awakening" ref={root} className="cin-scene cin-awakening" aria-label="The Awakening">
      <div className="cin-sticky cin-awk-sticky">
        <HeroCharacter />
        <div className="cin-hero-mist" aria-hidden="true" />
        <div className="cin-hero-copy">
          <p className="cin-label">Chapter 01 · The Awakening</p>
          <SplitText as="h1" text={data.name} className="cin-name" delay={1.6} waitForLoad />
          {data.role && <p className="cin-role">{data.role}</p>}
          {lines.length > 0 && (
            <div className="cin-intro">
              {lines.map((l, i) => (
                <p key={i} className="cin-intro-line">
                  {l}
                </p>
              ))}
            </div>
          )}
          <p className="cin-quote">Every journey begins with a vision.</p>
        </div>
        <div className="cin-scrollcue" aria-hidden="true">
          <span />
          Scroll
        </div>
      </div>
    </section>
  );
}
