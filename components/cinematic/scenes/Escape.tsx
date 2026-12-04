'use client';

import { useRef, useState } from 'react';
import gsap from 'gsap';
import SplitText from '../SplitText';
import { useGsapScope } from '../CinematicProvider';
import { normalizeAchievements, type CinematicData } from '../types';
import '@/styles/escape-carousel.css';

interface Panel {
  kind: 'Experience' | 'Achievement';
  title: string;
  org?: string;
  period?: string;
  body?: string;
}

interface CarouselApi {
  go: (i: number) => void;
}

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * SCENE 05 — EXPERIENCE & ACHIEVEMENTS (key "escape").
 * Cards sit side by side in a swipeable carousel (2 per view on desktop, 1 on mobile).
 * Swiping / dragging / arrows / arrow keys / horizontal trackpad scroll all slide the track
 * right → left. Works on every device tier (no pinning), and degrades to instant moves
 * with prefers-reduced-motion.
 */
export default function Escape({ data }: { data: CinematicData }) {
  const root = useRef<HTMLElement>(null);
  const api = useRef<CarouselApi | null>(null);

  const panels: Panel[] = [
    ...(data.experience ?? []).map((e) => ({ kind: 'Experience' as const, title: e.title, org: e.org, period: e.period, body: e.description })),
    ...normalizeAchievements(data.achievements).map((a) => ({ kind: 'Achievement' as const, title: a.title, period: a.date, body: a.description })),
  ];

  const [index, setIndex] = useState(0);
  const [count, setCount] = useState(Math.max(1, panels.length));

  useGsapScope(
    root,
    ({ reduced }) => {
      const el = root.current;
      if (!el) return;

      // ---- heading (same behaviour as before) ----
      if (!reduced) {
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
      }

      // ---- carousel ----
      const viewport = el.querySelector<HTMLElement>('.cin-xc-viewport');
      const track = el.querySelector<HTMLElement>('.cin-xc-track');
      const cards = gsap.utils.toArray<HTMLElement>('.cin-xc-card', el);
      if (!viewport || !track || !cards.length) return;

      let snaps: number[] = [0];
      let cur = 0;
      let nudge: gsap.core.Timeline | null = null;
      const slide = reduced ? 0 : 0.9;

      const updateInView = () => {
        const left = snaps[cur];
        const right = left + viewport.clientWidth;
        cards.forEach((c) => {
          const inView = c.offsetLeft >= left - 4 && c.offsetLeft + c.offsetWidth <= right + 4;
          c.classList.toggle('is-in-view', inView);
        });
      };

      const measure = () => {
        const max = Math.max(0, track.scrollWidth - viewport.clientWidth);
        const s: number[] = [];
        cards.forEach((c) => {
          const p = Math.min(c.offsetLeft, max);
          if (!s.length || p - s[s.length - 1] > 2) s.push(p);
        });
        snaps = s.length ? s : [0];
        setCount(snaps.length);
        cur = Math.min(cur, snaps.length - 1);
        setIndex(cur);
      };

      const go = (i: number, instant = false) => {
        nudge?.kill();
        nudge = null;
        cur = gsap.utils.clamp(0, snaps.length - 1, i);
        setIndex(cur);
        gsap.to(track, { x: -snaps[cur], duration: instant ? 0 : slide, ease: 'power3.out', overwrite: true });
        updateInView();
      };
      api.current = { go: (i) => go(i) };

      measure();
      gsap.set(track, { x: -snaps[cur] });
      updateInView();

      // ---- drag / swipe (mouse, touch, pen) ----
      let dragging = false;
      let moved = false;
      let startX = 0;
      let startPos = 0;
      let lastX = 0;
      let lastT = 0;
      let vel = 0;

      const onDown = (e: PointerEvent) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        nudge?.kill();
        nudge = null;
        dragging = true;
        moved = false;
        startX = lastX = e.clientX;
        lastT = performance.now();
        vel = 0;
        gsap.killTweensOf(track);
        startPos = Number(gsap.getProperty(track, 'x')) || 0;
      };
      const onMove = (e: PointerEvent) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        if (!moved) {
          if (Math.abs(dx) < 6) return;
          moved = true;
          try { viewport.setPointerCapture(e.pointerId); } catch { /* ignore */ }
          viewport.classList.add('is-dragging');
        }
        const now = performance.now();
        vel = (e.clientX - lastX) / Math.max(1, now - lastT); // px per ms
        lastX = e.clientX;
        lastT = now;
        const min = -snaps[snaps.length - 1];
        let x = startPos + dx;
        if (x > 0) x *= 0.35; // rubber-band at the edges
        else if (x < min) x = min + (x - min) * 0.35;
        gsap.set(track, { x });
      };
      const onUp = (e: PointerEvent) => {
        if (!dragging) return;
        dragging = false;
        viewport.classList.remove('is-dragging');
        if (!moved) return;
        try { viewport.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
        const x = Number(gsap.getProperty(track, 'x')) || 0;
        const projected = -(x + vel * 240); // flick momentum
        let best = 0;
        snaps.forEach((s, i) => {
          if (Math.abs(s - projected) < Math.abs(snaps[best] - projected)) best = i;
        });
        go(best);
      };

      // ---- horizontal trackpad scroll + keyboard ----
      let wheelLock = 0;
      const onWheel = (e: WheelEvent) => {
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 12) return;
        e.preventDefault();
        const now = performance.now();
        if (now < wheelLock) return;
        wheelLock = now + 700;
        go(cur + (e.deltaX > 0 ? 1 : -1));
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
      };
      const noDrag = (e: Event) => e.preventDefault();

      viewport.addEventListener('pointerdown', onDown);
      viewport.addEventListener('pointermove', onMove);
      viewport.addEventListener('pointerup', onUp);
      viewport.addEventListener('pointercancel', onUp);
      viewport.addEventListener('wheel', onWheel, { passive: false });
      viewport.addEventListener('keydown', onKey);
      viewport.addEventListener('dragstart', noDrag);

      const ro = new ResizeObserver(() => {
        measure();
        gsap.set(track, { x: -snaps[cur] });
        updateInView();
      });
      ro.observe(viewport);

      // ---- entrance: cards fly in from the right, staggered; then a small "swipe me" nudge ----
      if (!reduced) {
        const master = gsap.timeline({
          scrollTrigger: { trigger: viewport, start: 'top 85%', toggleActions: 'play none none reverse' },
        });
        cards.forEach((card, i) => {
          const $ = gsap.utils.selector(card);
          const t = i * 0.14;
          master
            .from(card, { x: 220, opacity: 0, duration: 1.1, ease: 'power3.out' }, t)
            .fromTo($('h3'), { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.9, ease: 'power4.inOut' }, t + 0.35)
            .from($('.cin-xc-kind, .cin-xc-org, .cin-xc-period, .cin-xc-body'), { y: 18, opacity: 0, duration: 0.7, stagger: 0.08, ease: 'power3.out' }, t + 0.45);
        });
        let nudged = false;
        master.eventCallback('onComplete', () => {
          if (nudged || snaps.length < 2 || cur !== 0) return;
          nudged = true;
          nudge = gsap
            .timeline({ delay: 0.4 })
            .to(track, { x: -64, duration: 0.6, ease: 'power2.out' })
            .to(track, { x: 0, duration: 1, ease: 'elastic.out(1, 0.55)' });
        });
      }

      return () => {
        api.current = null;
        nudge?.kill();
        ro.disconnect();
        gsap.killTweensOf(track);
        viewport.removeEventListener('pointerdown', onDown);
        viewport.removeEventListener('pointermove', onMove);
        viewport.removeEventListener('pointerup', onUp);
        viewport.removeEventListener('pointercancel', onUp);
        viewport.removeEventListener('wheel', onWheel);
        viewport.removeEventListener('keydown', onKey);
        viewport.removeEventListener('dragstart', noDrag);
      };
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
        <div className="cin-wrap cin-xc">
          <div
            className="cin-xc-viewport"
            tabIndex={0}
            role="region"
            aria-roledescription="carousel"
            aria-label="Experience and achievements — swipe or use arrow keys"
          >
            <div className="cin-xc-track">
              {panels.map((p, i) => (
                <article
                  key={`${p.title}-${i}`}
                  className={`cin-xc-card is-in-view ${p.kind === 'Experience' ? 'is-exp' : 'is-ach'}`}
                  data-n={pad(i + 1)}
                >
                  <p className="cin-xc-kind">{p.kind}</p>
                  <h3>{p.title}</h3>
                  {p.org && <p className="cin-xc-org">{p.org}</p>}
                  {p.period && <p className="cin-xc-period">{p.period}</p>}
                  {p.body && <p className="cin-xc-body">{p.body}</p>}
                </article>
              ))}
            </div>
          </div>

          <div className="cin-xc-controls">
            <div className="cin-xc-dots" role="group" aria-label="Choose position">
              {Array.from({ length: count }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  className={i === index ? 'is-on' : ''}
                  aria-label={`Go to position ${i + 1} of ${count}`}
                  aria-current={i === index}
                  onClick={() => api.current?.go(i)}
                />
              ))}
            </div>
            <span className="cin-xc-bar" aria-hidden="true">
              <i style={{ transform: `scaleX(${(index + 1) / count})` }} />
            </span>
            <div className="cin-xc-arrows">
              <button type="button" aria-label="Previous" disabled={index <= 0} onClick={() => api.current?.go(index - 1)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
              </button>
              <button type="button" aria-label="Next" disabled={index >= count - 1} onClick={() => api.current?.go(index + 1)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}