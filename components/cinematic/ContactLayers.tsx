'use client';

import { useRef, type CSSProperties, type ReactNode } from 'react';
import gsap from 'gsap';
import type { ScrollTrigger as ScrollTriggerType } from 'gsap/ScrollTrigger';
import '@/styles/contact-layers.css';
import { useGsapScope } from './CinematicProvider';

export interface ContactLayersProps {
  linkedin?: string;
  github?: string;
  youtube?: string;
}

/** "https://github.com/Adil-inamdar-18" -> "Adil-inamdar-18", "https://www.linkedin.com/in/adil-inamdar/" -> "in/adil-inamdar" */
function handleOf(url?: string): string {
  if (!url) return '';
  try {
    const path = new URL(url).pathname.split('/').filter(Boolean).join('/');
    return path || new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

const Arrow = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 17 17 7M8 7h9v9" />
  </svg>
);

/** Wraps a card in a link when it has a URL, otherwise renders a "coming soon" tile (e.g. YouTube until its link exists). */
function Card({ id, name, url, children }: { id: string; name: string; url?: string; children: ReactNode }) {
  const handle = handleOf(url);
  const body = (
    <>
      {children}
      <span className="cl-name">
        <b>{name}</b>
        <small>{url ? handle : 'Link coming soon'}</small>
      </span>
      {url ? (
        <span className="cl-go" aria-hidden="true">
          <Arrow />
        </span>
      ) : (
        <span className="cl-soon">Soon</span>
      )}
    </>
  );
  return url ? (
    <a className={`cl-card cl-card--${id}`} href={url} target="_blank" rel="noopener noreferrer" aria-label={`${name} (opens in a new tab)`}>
      {body}
    </a>
  ) : (
    <div className={`cl-card cl-card--${id} is-soon`} role="group" aria-label={`${name} — link coming soon`}>
      {body}
    </div>
  );
}

/**
 * Three isometric cards (LinkedIn / GitHub / YouTube) stacked like layers.
 * The block pins to the viewport and scrolling scrubs it: scroll forward and the layers open one by one,
 * scroll back and they close again. Reduced motion: no pin, the stack is simply shown open.
 */
export default function ContactLayers({ linkedin, github, youtube }: ContactLayersProps) {
  const root = useRef<HTMLDivElement>(null);

  useGsapScope(root, ({ reduced }) => {
    const stage = root.current;
    if (!stage || reduced) return;

    const shift = stage.querySelector<HTMLElement>('.cl-shift');
    if (!shift) return;
    // spacing between layers, relative to the card width so it scales on every screen
    const gap = () => shift.offsetWidth * 0.42;
    // how far the open stack is pushed down so it ends up centred (CSS token --shift, × gap)
    const push = () => gap() * (parseFloat(getComputedStyle(stage).getPropertyValue('--shift')) || 0.5);

    const tl = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      scrollTrigger: {
        trigger: stage,
        start: 'top top',
        end: () => `+=${Math.round(window.innerHeight * 1.8)}`,
        pin: true,
        scrub: 0.6,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        // only let people click the cards once the stack is (almost) fully open
        onUpdate: (self: ScrollTriggerType) => stage.classList.toggle('is-open', self.progress > 0.9),
        onRefresh: (self: ScrollTriggerType) => stage.classList.toggle('is-open', self.progress > 0.9),
      },
    });

    // camera: stack eases from a tighter, flatter pile into the full isometric view
    tl.fromTo(shift, { scale: 0.84, y: 0 }, { scale: 1, y: () => push(), duration: 1.8 }, 0);
    tl.fromTo('.cl-stack', { '--rx': '46deg', '--rz': '-8deg' }, { '--rx': '58deg', '--rz': '-22deg', duration: 1.8 }, 0);

    // layers lift apart one after the other: middle first, then the top one
    tl.fromTo('.cl-layer--mid', { z: 6 }, { z: () => gap(), duration: 1 }, 0.25);
    tl.fromTo('.cl-layer--top', { z: 12 }, { z: () => gap() * 2, duration: 1 }, 0.8);

    // glow wakes up on the top layer once it has lifted
    tl.fromTo('.cl-layer--top .cl-glow', { opacity: 0 }, { opacity: 1, duration: 0.7, ease: 'power1.out' }, 1.4);

    // contents of the lower layers draw in as they get uncovered
    tl.fromTo('.cl-layer--base .cl-art, .cl-layer--base .cl-name, .cl-layer--base .cl-go, .cl-layer--base .cl-soon', { opacity: 0 }, { opacity: 1, duration: 0.7, stagger: 0.05 }, 0.7);
    tl.fromTo('.cl-tile', { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.07, ease: 'power3.out' }, 0.8);
    tl.fromTo('.cl-layer--mid .cl-art, .cl-layer--mid .cl-name, .cl-layer--mid .cl-go, .cl-layer--mid .cl-soon', { opacity: 0 }, { opacity: 1, duration: 0.7, stagger: 0.05 }, 1.0);
    tl.fromTo('.cl-dot', { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, stagger: 0.09, ease: 'back.out(2.2)' }, 1.15);
    tl.fromTo('.cl-line', { scaleX: 0 }, { scaleX: 1, duration: 0.8, stagger: 0.07, ease: 'power3.out', transformOrigin: '0% 50%' }, 0.1);

    // copy on the left: legend lights up per layer, the scroll hint fades away
    tl.fromTo('.cl-legend li[data-id="github"]', { opacity: 0.35 }, { opacity: 1, duration: 0.5 }, 0.9);
    tl.fromTo('.cl-legend li[data-id="youtube"]', { opacity: 0.35 }, { opacity: 1, duration: 0.5 }, 0.55);
    tl.fromTo('.cl-hint', { opacity: 1 }, { opacity: 0, duration: 0.5 }, 0.5);

    // short hold at the end so the open stack rests on screen before the page continues
    tl.to({}, { duration: 0.35 });

    // on teardown (resize tier change, reduced-motion toggle) go back to the always-clickable open state
    return () => stage.classList.add('is-open');
  });

  const items = [
    { id: 'linkedin', name: 'LinkedIn', url: linkedin, note: 'Experience & network' },
    { id: 'github', name: 'GitHub', url: github, note: 'Code & repositories' },
    { id: 'youtube', name: 'YouTube', url: youtube, note: 'Videos' },
  ];

  return (
    <div className="cin-wrap cl-section">
      <div ref={root} className="cl-stage is-open">
        <div className="cl-copy">
          <p className="cin-label">Find me online</p>
          <h3 className="cl-title">Three layers. One place to start a conversation.</h3>
          <ol className="cl-legend">
            {items.map((it) => (
              <li key={it.id} data-id={it.id}>
                <span>{it.name}</span>
                <em>{it.note}</em>
              </li>
            ))}
          </ol>
          <p className="cl-hint" aria-hidden="true">
            Keep scrolling to open the layers
          </p>
        </div>

        <div className="cl-scene">
          <div className="cl-shift">
            <div className="cl-stack">
              {/* base (bottom) layer: YouTube */}
              <div className="cl-layer cl-layer--base" style={{ '--n': 0 } as CSSProperties}>
                <Card id="youtube" name="YouTube" url={youtube}>
                  <div className="cl-art cl-art--tiles" aria-hidden="true">
                    <i className="cl-tile" />
                    <i className="cl-tile" />
                    <i className="cl-tile" />
                    <i className="cl-tile" />
                    <i className="cl-tile is-hot" />
                    <i className="cl-tile" />
                  </div>
                </Card>
              </div>

              {/* middle layer: GitHub */}
              <div className="cl-layer cl-layer--mid" style={{ '--n': 1 } as CSSProperties}>
                <Card id="github" name="GitHub" url={github}>
                  <div className="cl-art cl-art--dots" aria-hidden="true">
                    <i className="cl-dot" style={{ left: '22%', top: '30%' }} />
                    <i className="cl-dot" style={{ left: '44%', top: '34%' }} />
                    <i className="cl-dot" style={{ left: '38%', top: '58%' }} />
                    <i className="cl-dot" style={{ left: '66%', top: '18%' }} />
                    <i className="cl-dot" style={{ left: '82%', top: '38%' }} />
                  </div>
                </Card>
              </div>

              {/* top layer: LinkedIn */}
              <div className="cl-layer cl-layer--top" style={{ '--n': 2 } as CSSProperties}>
                <span className="cl-glow" aria-hidden="true" />
                <Card id="linkedin" name="LinkedIn" url={linkedin}>
                  <div className="cl-art cl-art--lines" aria-hidden="true">
                    <i className="cl-line cl-line--accent" />
                    <i className="cl-line" style={{ width: '90%' }} />
                    <i className="cl-line" style={{ width: '82%' }} />
                    <i className="cl-line" style={{ width: '70%' }} />
                    <i className="cl-line" style={{ width: '94%' }} />
                    <i className="cl-line" style={{ width: '52%' }} />
                  </div>
                </Card>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}