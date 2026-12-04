/* eslint-disable @next/next/no-img-element */
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import '@/styles/creations-stack.css';
import { useCinematic, useGsapScope } from '../CinematicProvider';
import type { CinematicData, ProjectItem } from '../types';

/** how much scroll one project costs (in viewport heights) and the hold at the end of the stack */
const STEP_VH = 0.85;
const TAIL = 0.6;

const DocIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 3h7l5 5v13H7z" />
    <path d="M14 3v5h5" />
    <path d="M10 13h6M10 17h6" />
  </svg>
);

/** split a description into sentences without breaking on "Next.js", "Node.js", "OAuth 2.0", "25+ pages." */
function sentences(text?: string): string[] {
  if (!text) return [];
  return text
    .split(/(?<=[.!?])\s+(?=[A-Z(])/)
    .map((x) => x.trim())
    .filter(Boolean);
}

/** "Kalycor — Talent & Workforce Solutions Platform" → ["Kalycor", "Talent & Workforce Solutions Platform"] */
function splitTitle(title: string): [string, string | undefined] {
  const i = title.indexOf(' — ');
  return i === -1 ? [title, undefined] : [title.slice(0, i), title.slice(i + 3)];
}

/** One window-style card in the 3D stack. Content comes only from the project's own data. */
function StackCard({ project, index, active }: { project: ProjectItem; index: number; active: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const { reduced } = useCinematic();
  const rows = (project.tech ?? []).slice(0, 3);
  const points = sentences(project.description).slice(0, 3);
  const hasMedia = Boolean(project.video || project.image);

  // lazy video: load + play only while this card is the front one
  useEffect(() => {
    const v = video.current;
    if (!v || !project.video) return;
    if (reduced) {
      v.controls = true;
      return;
    }
    if (active) {
      if (!v.src) v.src = v.dataset.src ?? '';
      v.play().catch(() => undefined);
    } else {
      v.pause();
    }
  }, [active, project.video, reduced]);

  return (
    <div className="cs-card" data-theme={project.theme ?? 'business'} aria-hidden="true">
      <div className="cs-card-bar">
        <i />
        <i />
        <i />
        <span>{project.title}</span>
      </div>

      {hasMedia ? (
        <div className="cs-card-media">
          {project.video ? (
            <video ref={video} data-src={project.video} poster={project.image} muted loop playsInline preload="none" />
          ) : (
            <img src={project.image} alt="" loading="lazy" decoding="async" />
          )}
        </div>
      ) : (
        <div className="cs-card-body">
          {rows.length > 0 && (
            <ul className="cs-rows">
              {rows.map((t, i) => (
                <li key={t}>
                  <DocIcon />
                  <span>{t}</span>
                  <em>{String(i + 1).padStart(2, '0')}</em>
                </li>
              ))}
            </ul>
          )}
          {points.length > 0 && (
            <ol className="cs-points">
              {points.map((p, i) => (
                <li key={i}>
                  <b>{i + 1}</b>
                  <span>{p}</span>
                </li>
              ))}
            </ol>
          )}
          {rows.length === 0 && points.length === 0 && <div className="cs-card-empty">{String(index + 1).padStart(2, '0')}</div>}
        </div>
      )}
    </div>
  );
}

/** SCENE 04 — THE CREATIONS: pinned scroll, numbered project list on the left, a 3D stack of window cards on the right. */
export default function Creations({ data }: { data: CinematicData }) {
  const projects = data.projects ?? [];
  const n = projects.length;
  const root = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const cards = useRef<Array<HTMLDivElement | null>>([]);
  const trigger = useRef<ScrollTrigger | null>(null);
  const [active, setActive] = useState(0);
  const { lenis, reduced } = useCinematic();

  useGsapScope(
    root,
    ({ reduced: r }) => {
      const pinEl = pin.current;
      const els = cards.current.filter((c): c is HTMLDivElement => Boolean(c));
      if (r || !pinEl || n === 0 || els.length !== n) return;

      let target = 0;
      let cur = 0;
      let shown = -1;
      const clamp = gsap.utils.clamp;

      // place every card on the stack for a (fractional) scroll position
      const place = (pos: number) => {
        els.forEach((el, i) => {
          let d = i - pos; // 0 = front, >0 = waiting below, <0 = already passed above
          // loop: once a card has fully left the top, it re-joins the queue below (so card 1 follows the last card)
          if (n >= 3 && d < -1.4) d += n;
          const ad = Math.abs(d);
          const near = clamp(-1, 1, d);
          gsap.set(el, {
            yPercent: clamp(-1.4, 1.4, d) * 90,
            rotationX: -near * 58,
            scale: 1 - Math.min(ad, 1) * 0.08,
            opacity: ad <= 1 ? 1 - ad * 0.5 : Math.max(0, 0.5 - (ad - 1) * 1.2),
            zIndex: 100 - Math.round(ad * 10),
            transformPerspective: 1300,
            pointerEvents: ad < 0.5 ? 'auto' : 'none',
          });
        });
        const idx = ((Math.round(pos) % n) + n) % n; // wraps: after the last card the first one is active again
        if (idx !== shown) {
          shown = idx;
          setActive(idx);
        }
      };
      place(0);

      const st = ScrollTrigger.create({
        trigger: pinEl,
        start: 'top top',
        end: () => `+=${Math.round(window.innerHeight * STEP_VH * (n + TAIL))}`,
        pin: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          // range runs 0 → n: position n is card 1 again (full loop)
          target = Math.min(n, self.progress * (n + TAIL));
        },
      });
      trigger.current = st;

      // eased follow so the stack glides even between wheel ticks
      const tick = () => {
        if (cur === target) return;
        cur = Math.abs(target - cur) < 0.0004 ? target : cur + (target - cur) * 0.12;
        place(cur);
      };
      gsap.ticker.add(tick);

      // gentle entrance of heading + list + stage as the scene arrives
      gsap.from([pinEl.querySelector('.cs-left'), pinEl.querySelector('.cs-stage')], {
        opacity: 0,
        y: 60,
        duration: 1,
        stagger: 0.12,
        ease: 'power3.out',
        scrollTrigger: { trigger: pinEl, start: 'top 75%', once: true },
      });

      return () => {
        gsap.ticker.remove(tick);
        trigger.current = null;
      };
    },
    [n],
  );

  // clicking a list entry scrolls to that project's slot in the pinned range
  const goTo = useCallback(
    (i: number) => {
      const st = trigger.current;
      if (!st || reduced) {
        cards.current[i]?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
        return;
      }
      const y = st.start + (i / (n + TAIL)) * (st.end - st.start);
      const l = lenis.current;
      if (l) l.scrollTo(y, { duration: 1.2 });
      else window.scrollTo({ top: y, behavior: 'smooth' });
    },
    [lenis, n, reduced],
  );

  return (
    <section
      ref={root}
      id="creations"
      data-scene="creations"
      className="cin-scene cin-creations cs"
      aria-label="The Creations"
    >
      <div ref={pin} className="cs-pin">
        <div className="cs-left">
          <p className="cin-label">Chapter 04 · The Creations</p>
          <h2 className="cs-heading">The Creations</h2>

          <ol className="cs-list">
            {projects.map((p, i) => {
              const [name, sub] = splitTitle(p.title);
              const on = i === active;
              const blurb = sentences(p.description)[0];
              return (
                <li key={`${p.title}-${i}`} className={`cs-item ${on ? 'is-active' : ''}`} data-theme={p.theme ?? 'business'}>
                  <button type="button" className="cs-item-head" onClick={() => goTo(i)} aria-current={on ? 'true' : undefined}>
                    <span className="cs-num">{i + 1}</span>
                    <span className="cs-name">{name}</span>
                  </button>
                  <div className="cs-detail">
                    <div className="cs-detail-in">
                      {sub && <p className="cs-sub">{sub}</p>}
                      {blurb && <p className="cs-blurb">{blurb}</p>}
                      {p.tech && p.tech.length > 0 && (
                        <ul className="cin-chips" aria-label="Technology stack">
                          {p.tech.map((t) => (
                            <li key={t} className="cin-chip">
                              {t}
                            </li>
                          ))}
                        </ul>
                      )}
                      {(p.github || p.live) && (
                        <div className="cin-links">
                          {p.live && (
                            <a href={p.live} target="_blank" rel="noopener noreferrer" className="cin-btn" tabIndex={on ? 0 : -1}>
                              Live demo <span aria-hidden="true">↗</span>
                            </a>
                          )}
                          {p.github && (
                            <a href={p.github} target="_blank" rel="noopener noreferrer" className="cin-btn is-ghost" tabIndex={on ? 0 : -1}>
                              GitHub <span aria-hidden="true">↗</span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="cs-stage">
          {projects.map((p, i) => (
            <div
              key={`${p.title}-card-${i}`}
              ref={(el) => {
                cards.current[i] = el;
              }}
              className="cs-slot"
              data-theme={p.theme ?? 'business'}
            >
              <StackCard project={p} index={i} active={i === active} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}