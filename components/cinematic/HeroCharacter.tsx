'use client';

import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGsapScope } from './CinematicProvider';
import { whenLoaded } from './animation/loaded';

/**
 * Layered 2.5D hero character: an original anime-inspired traveller silhouette (no copyrighted
 * likeness, no placeholder robot). Built from separate SVG layers so it can really move:
 *   - idle: breathing, scarf + hair sway (paused whenever the hero is off-screen)
 *   - scroll: walks along the ridge, legs swing with scroll progress, recedes into the clouds,
 *             turns into a silhouette and dissolves in mist instead of popping out
 *   - reveal: rises out of the dark with the loader hand-off
 * It lives in the sticky hero, on the right, away from the text column.
 */
export default function HeroCharacter() {
  const root = useRef<HTMLDivElement>(null);

  useGsapScope(root, ({ reduced, tier, world, add }) => {
    const el = root.current;
    const section = el?.closest('section');
    if (!el || !section) return;
    const $ = gsap.utils.selector(el);

    // reduced motion: static, fully visible pose
    if (reduced) return;

    // ---------- reveal (after the loader hands over) ----------
    // (runs on an inner wrapper so it never fights the scroll timeline that drives the outer element)
    const inner = $('.cin-hc-in');
    gsap.set(inner, { opacity: 0, filter: 'brightness(0)', x: 60 });
    const stopWaiting = whenLoaded(world, () =>
      // created from the loader event -> add() keeps it inside the scope so cleanup reverts it
      add(() => {
        const k = world.fast ? 0.4 : 1; // repeat visit / re-run: no long wait
        gsap
          .timeline({ delay: world.fast ? 0.2 : 1.6 })
          .to(inner, { opacity: 1, x: 0, duration: 2.2 * k, ease: 'power3.out' }, 0)
          .to(inner, { filter: 'brightness(1)', duration: 2.6 * k, ease: 'power2.inOut' }, 0.5 * k)
          .set(inner, { clearProps: 'filter' });
      }),
    );

    // ---------- idle ----------
    const idle = gsap.timeline({ repeat: -1, yoyo: true, defaults: { ease: 'sine.inOut' } });
    idle
      .to($('.cin-hc-body'), { scaleY: 1.012, svgOrigin: '150 300', duration: 2.4 }, 0)
      .to($('.cin-hc-scarf'), { rotation: 7, svgOrigin: '172 148', duration: 1.9 }, 0)
      .to($('.cin-hc-scarf2'), { rotation: -6, svgOrigin: '172 150', duration: 2.4 }, 0.15)
      .to($('.cin-hc-hair'), { rotation: 5, svgOrigin: '168 100', duration: 2.1 }, 0.2)
      .to($('.cin-hc-cloak'), { skewX: 1.6, svgOrigin: '150 352', duration: 2.8 }, 0);

    // ---------- scroll-driven walk + camera follow ----------
    const legA = $('.cin-hc-legA');
    const legB = $('.cin-hc-legB');
    const bob = $('.cin-hc-walk');
    const arm = $('.cin-hc-armF');
    const strideCount = tier === 'mobile' ? 16 : 26;

    const mist = el.parentElement?.querySelector<HTMLElement>('.cin-hero-mist') ?? null;
    ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
      animation: gsap
        .timeline()
        // the traveller walks away along the ridge and recedes (camera follows via sticky scale in Awakening)
        .to(el, { xPercent: tier === 'mobile' ? -10 : 34, yPercent: -9, scale: 0.62, ease: 'none', duration: 1 }, 0)
        .to(el, { filter: 'brightness(0.18) contrast(1.1)', ease: 'none', duration: 0.5 }, 0.45) // silhouette during transition
        .to(el, { opacity: 0, ease: 'none', duration: 0.28 }, 0.74),
      onUpdate: (self) => {
        const ph = self.progress * strideCount;
        const s = Math.sin(ph);
        gsap.set(legA, { rotation: s * 17, svgOrigin: '154 300' });
        gsap.set(legB, { rotation: -s * 17, svgOrigin: '154 300' });
        gsap.set(bob, { y: Math.abs(Math.cos(ph)) * -4 });
        gsap.set(arm, { rotation: -s * 5, svgOrigin: '182 160' });
      },
    });
    if (mist) {
      gsap.fromTo(
        mist,
        { opacity: 0, xPercent: -12 },
        { opacity: 1, xPercent: 8, ease: 'none', scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: true } },
      );
    }

    // idle only runs while the hero is on screen
    ScrollTrigger.create({
      trigger: section,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => (self.isActive ? idle.play() : idle.pause()),
    });

    return () => stopWaiting();
  });

  return (
    <div ref={root} className="cin-hero-char" aria-hidden="true">
      <div className="cin-hc-in">
      <svg viewBox="0 0 300 520" focusable="false" role="presentation">
        <defs>
          <radialGradient id="cinHcHalo" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffd28a" stopOpacity="0.38" />
            <stop offset="0.6" stopColor="#f08a4b" stopOpacity="0.1" />
            <stop offset="1" stopColor="#f08a4b" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="cinHcCoat" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#1c2742" />
            <stop offset="1" stopColor="#0a0f1d" />
          </linearGradient>
          <linearGradient id="cinHcRim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffe2a8" stopOpacity="0.95" />
            <stop offset="1" stopColor="#f08a4b" stopOpacity="0.15" />
          </linearGradient>
        </defs>

        {/* sun halo behind the traveller + rising embers */}
        <ellipse cx="150" cy="270" rx="170" ry="230" fill="url(#cinHcHalo)" />
        <g className="cin-hc-embers">
          <circle cx="70" cy="430" r="2" /><circle cx="236" cy="400" r="1.6" /><circle cx="48" cy="350" r="1.4" />
          <circle cx="262" cy="320" r="2" /><circle cx="110" cy="470" r="1.5" /><circle cx="200" cy="450" r="1.8" />
        </g>

        {/* ridge she/he stands on */}
        <path d="M0 520 L24 492 Q70 470 118 482 L196 477 Q246 470 276 492 L300 520 Z" fill="#070b12" />

        <g className="cin-hc-walk">
          {/* staff */}
          <path d="M214 120 L225 488" stroke="#5a4630" strokeWidth="5" strokeLinecap="round" fill="none" />
          <path d="M214 120 L218 232" stroke="url(#cinHcRim)" strokeWidth="1.6" fill="none" />

          {/* legs */}
          <g className="cin-hc-legB">
            <path d="M146 298 L134 392 L126 476 Q124 484 134 484 L152 484 L158 396 L164 298 Z" fill="#0a0f1c" />
          </g>
          <g className="cin-hc-legA">
            <path d="M140 298 L136 390 L142 476 Q142 484 152 484 L170 484 L166 392 L170 298 Z" fill="#141c32" />
            <path d="M166 300 L170 392 L168 470" stroke="url(#cinHcRim)" strokeWidth="1.6" fill="none" />
          </g>

          <g className="cin-hc-body">
            {/* backpack */}
            <path d="M106 168 Q92 190 96 262 Q100 284 120 282 L124 170 Z" fill="#1d3a2a" />
            <path d="M106 168 Q96 186 97 214" stroke="#79b97f" strokeOpacity="0.35" strokeWidth="1.5" fill="none" />

            {/* back arm */}
            <path d="M120 160 Q104 212 116 264 L130 264 Q124 214 136 168 Z" fill="#0d1426" />

            {/* coat + cloak */}
            <g className="cin-hc-cloak">
              <path d="M116 150 Q150 136 184 150 L190 250 Q196 322 204 356 Q150 368 102 356 Q110 300 118 250 Z" fill="url(#cinHcCoat)" />
              <path d="M184 150 L190 250 Q196 322 204 356" stroke="url(#cinHcRim)" strokeWidth="2.2" fill="none" />
              <path d="M150 190 L150 340" stroke="#000" strokeOpacity="0.25" strokeWidth="1.5" />
              {/* sun-side rim light + hem folds */}
              <path d="M116 152 Q110 250 102 356" stroke="url(#cinHcRim)" strokeWidth="2.2" fill="none" />
              <path d="M128 300 Q124 330 120 358 M172 300 Q176 330 182 358" stroke="#000" strokeOpacity="0.22" strokeWidth="1.4" fill="none" />
            </g>

            {/* front arm holding the staff */}
            <g className="cin-hc-armF">
              <path d="M180 158 Q214 196 224 250 L210 258 Q202 214 174 176 Z" fill="#141c32" />
              <path d="M180 158 Q214 196 224 250" stroke="url(#cinHcRim)" strokeWidth="1.8" fill="none" />
              <circle cx="218" cy="254" r="8" fill="#0d1426" />
            </g>

            {/* scarf */}
            <path d="M128 140 Q150 158 174 140 L178 154 Q150 172 126 154 Z" fill="#f08a4b" />
            <g className="cin-hc-scarf2">
              <path d="M172 152 Q222 168 262 224 Q226 206 178 168 Z" fill="#d9692f" />
              <path d="M172 152 Q222 168 262 224" stroke="#ffd28a" strokeOpacity="0.55" strokeWidth="1.2" fill="none" />
            </g>
            <g className="cin-hc-scarf">
              <path d="M170 146 Q208 148 230 180 Q208 172 176 160 Z" fill="#f08a4b" />
              <path d="M170 146 Q208 148 230 180" stroke="#ffd28a" strokeOpacity="0.7" strokeWidth="1.4" fill="none" />
            </g>

            {/* head */}
            <circle cx="150" cy="112" r="24" fill="#171d33" />
            <path d="M172 102 Q176 118 170 130" stroke="url(#cinHcRim)" strokeWidth="2" fill="none" />
            <path d="M125 110 Q126 78 152 76 Q180 80 177 110 Q168 96 158 101 Q150 90 140 99 Q131 95 125 110 Z" fill="#080a13" />
            <g className="cin-hc-hair">
              <path d="M170 96 Q194 86 208 102 Q190 100 172 108 Z" fill="#080a13" />
              <path d="M164 90 Q184 74 198 80 Q184 86 168 98 Z" fill="#080a13" />
            </g>
          </g>
        </g>
      </svg>
      </div>
    </div>
  );
}
