'use client';

import { useRef, useState, type CSSProperties } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SplitText from '../SplitText';
import { useGsapScope } from '../CinematicProvider';
import { createIceField, type IceCamera, type IcePointer } from '../iceField';
import { normalizeAchievements, type CinematicData } from '../types';
import '@/styles/escape-ice.css';

interface Panel {
  kind: 'Experience' | 'Achievement';
  title: string;
  org?: string;
  period?: string;
  body?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** distance between two cards along the flight path (world units, same scale as iceField) */
const SP = 700;

/**
 * SCENE 05 — EXPERIENCE & ACHIEVEMENTS (key "escape").
 * An ice-world fly-through: the section is a tall scroll runway with a sticky stage. Scrolling moves a camera
 * forward through a frozen tunnel (snow, crystal shards, fog, glowing portal — see iceField.ts) and each
 * experience / achievement is a frosted-glass card that approaches out of the haze, reaches focus with a glowing
 * particle burst, then passes through the camera. The cursor bends the camera, pushes the snow and tilts the card.
 * Pinning is pure CSS (position: sticky) so scroll never gets blocked. prefers-reduced-motion gets a static ice
 * backdrop with the cards stacked in a grid (see styles/escape-ice.css).
 */
export default function Escape({ data }: { data: CinematicData }) {
  const root = useRef<HTMLElement>(null);

  const panels: Panel[] = [
    ...(data.experience ?? []).map((e) => ({ kind: 'Experience' as const, title: e.title, org: e.org, period: e.period, body: e.description })),
    ...normalizeAchievements(data.achievements).map((a) => ({ kind: 'Achievement' as const, title: a.title, period: a.date, body: a.description })),
  ];
  const N = panels.length;
  const [active, setActive] = useState(0);

  useGsapScope(
    root,
    ({ tier, reduced }) => {
      const el = root.current;
      if (!el) return;
      const runway = el.querySelector<HTMLElement>('.cin-ice-runway');
      const stage = el.querySelector<HTMLElement>('.cin-ice-stage');
      const canvas = el.querySelector<HTMLCanvasElement>('.cin-ice-canvas');
      const head = el.querySelector<HTMLElement>('.cin-ice-head');
      const bar = el.querySelector<HTMLElement>('.cin-ice-bar i');
      const hint = el.querySelector<HTMLElement>('.cin-ice-hint');
      const flare = el.querySelector<HTMLElement>('.cin-ice-flare');
      const cards = gsap.utils.toArray<HTMLElement>('.cin-ice-card', el);
      const inners = cards.map((c) => c.querySelector<HTMLElement>('.cin-ice-card-in'));
      if (!runway || !stage || !canvas) return;

      const field = createIceField(canvas, {
        flakes: tier === 'desktop' ? 720 : tier === 'tablet' ? 420 : 240,
        shards: tier === 'desktop' ? 16 : tier === 'tablet' ? 10 : 6,
        dprCap: tier === 'desktop' ? 1.75 : 1.25,
        bursts: tier === 'mobile' ? 26 : 56,
      });
      const pointer: IcePointer = { x: 0, y: 0, nx: 0, ny: 0, vx: 0, vy: 0, active: false };
      const cam: IceCamera = { z: 0, speed: 0, progress: 0 };

      // ---------- reduced motion: one still frame, no scroll flight ----------
      if (reduced) {
        const still = () => {
          field.resize();
          field.frame(0, { z: 900, speed: 0, progress: 0.25 }, pointer);
        };
        still();
        const ro = new ResizeObserver(still);
        ro.observe(stage);
        return () => {
          ro.disconnect();
          field.destroy();
        };
      }

      // ---------- flight ----------
      const Zt = (N + 0.95) * SP; // total camera travel
      const zc = panels.map((_, i) => (i + 1.25) * SP); // card positions along the path
      const side = panels.map((_, i) => (i % 2 === 0 ? -1 : 1));
      const fired = panels.map(() => false);
      const focused = panels.map(() => false);

      let W = stage.clientWidth;
      let H = stage.clientHeight;
      let target = 0;
      let sp = 0;
      let visible = true;
      let tnx = 0;
      let tny = 0;
      let lastPx = 0;
      let lastPy = 0;
      let shown = 0;

      const st = ScrollTrigger.create({
        trigger: runway,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => {
          target = self.progress;
        },
      });
      target = sp = st.progress;

      const io = new IntersectionObserver(
        (entries) => {
          visible = entries.some((e) => e.isIntersecting);
        },
        { rootMargin: '120px' },
      );
      io.observe(runway);

      const ro = new ResizeObserver(() => {
        W = stage.clientWidth;
        H = stage.clientHeight;
        field.resize();
      });
      ro.observe(stage);

      const onMove = (e: PointerEvent) => {
        const r = canvas.getBoundingClientRect();
        pointer.x = e.clientX - r.left;
        pointer.y = e.clientY - r.top;
        pointer.active = true;
        tnx = clamp((pointer.x / Math.max(1, r.width) - 0.5) * 2, -1, 1);
        tny = clamp((pointer.y / Math.max(1, r.height) - 0.5) * 2, -1, 1);
      };
      const onLeave = () => {
        pointer.active = false;
        tnx = 0;
        tny = 0;
      };
      stage.addEventListener('pointermove', onMove);
      stage.addEventListener('pointerdown', onMove);
      stage.addEventListener('pointerleave', onLeave);
      stage.addEventListener('pointercancel', onLeave);
      const onUp = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') onLeave();
      };
      stage.addEventListener('pointerup', onUp);

      const layout = (z: number) => {
        // chapter title: grows and dissolves as the camera flies through it
        if (head) {
          const hd = z / (0.85 * SP);
          const o = clamp(1 - hd, 0, 1);
          head.style.opacity = o.toFixed(3);
          head.style.transform = `scale(${(1 + hd * 0.9).toFixed(3)})`;
          head.style.filter = hd > 0.02 ? `blur(${Math.min(12, hd * 10).toFixed(1)}px)` : 'none';
        }

        const narrow = W < 800;
        let nearest = 0;
        let nearestD = Infinity;

        cards.forEach((card, i) => {
          const d = (zc[i] - z) / SP; // >0: ahead of the camera, <0: already passed
          let o = 0;
          let s = 1;
          let blur = 0;
          let ox = 0;
          let oy = 0;
          const baseX = narrow ? 0 : side[i] * W * 0.17;

          if (d > 1.7) {
            o = 0;
            s = 0.3;
            ox = baseX * 0.35;
          } else if (d > 0) {
            const t = clamp(1 - d / 1.7, 0, 1);
            const e = 1 - Math.pow(1 - t, 3);
            s = 0.3 + 0.7 * e;
            o = clamp((1.7 - d) / 1.15, 0, 1);
            blur = (1 - clamp((1.5 - d) / 1.2, 0, 1)) * 14;
            ox = baseX * (0.35 + 0.65 * e);
            oy = (1 - e) * -H * 0.04;
          } else {
            const u = clamp(-d / 0.75, 0, 1);
            s = 1 + 1.35 * u * u;
            o = 1 - smooth(0.15, 1, u);
            blur = u * 10;
            ox = baseX * (1 + u * 1.8);
            oy = u * H * 0.05;
          }

          const focus = clamp(1 - Math.abs(d) / 0.6, 0, 1);
          const par = 14 + 16 * (1 - clamp(d, 0, 1));
          ox += -pointer.nx * par;
          oy += -pointer.ny * par * 0.6;
          const ry = pointer.nx * 5 * focus;
          const rx = -pointer.ny * 4 * focus;

          card.style.transform = `translate3d(${ox.toFixed(1)}px,${oy.toFixed(1)}px,0) scale(${s.toFixed(3)}) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
          card.style.opacity = o.toFixed(3);
          card.style.zIndex = String(Math.round(500 - d * 100));
          const inner = inners[i];
          if (inner) inner.style.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : 'none';

          const isFocus = Math.abs(d) < 0.3;
          if (isFocus !== focused[i]) {
            focused[i] = isFocus;
            card.classList.toggle('is-focus', isFocus);
          }

          // glowing particle burst the first time a card reaches focus
          if (d < 0.55 && d > -0.1 && !fired[i]) {
            fired[i] = true;
            const r = card.getBoundingClientRect();
            const c = canvas.getBoundingClientRect();
            field.burst(r.left + r.width / 2 - c.left, r.top + r.height / 2 - c.top);
          } else if (d > 1) {
            fired[i] = false;
          }

          if (Math.abs(d) < nearestD) {
            nearestD = Math.abs(d);
            nearest = i;
          }
        });

        if (nearest !== shown) {
          shown = nearest;
          setActive(nearest);
        }
        if (bar) bar.style.transform = `scaleX(${sp.toFixed(4)})`;
        if (hint) hint.style.opacity = (1 - clamp(sp / 0.05, 0, 1)).toFixed(3);
        if (flare) flare.style.opacity = (smooth(0.9, 1, sp) * 0.35).toFixed(3);
      };

      const tick = (_time: number, deltaMs: number) => {
        if (!visible) return;
        const dt = Math.min(deltaMs / 1000, 0.05);
        if (dt <= 0) return;

        sp += (target - sp) * (1 - Math.exp(-dt * 4.5)); // glide: the camera eases toward the scroll position
        const z = sp * Zt;
        cam.speed += ((z - cam.z) / dt - cam.speed) * 0.25;
        cam.z = z;
        cam.progress = sp;

        const k = 1 - Math.exp(-dt * 3);
        pointer.nx += (tnx - pointer.nx) * k;
        pointer.ny += (tny - pointer.ny) * k;
        pointer.vx = pointer.active ? (pointer.x - lastPx) / dt : 0;
        pointer.vy = pointer.active ? (pointer.y - lastPy) / dt : 0;
        lastPx = pointer.x;
        lastPy = pointer.y;

        field.frame(dt, cam, pointer);
        layout(z);
      };
      gsap.ticker.add(tick);
      layout(0);

      return () => {
        gsap.ticker.remove(tick);
        st.kill();
        io.disconnect();
        ro.disconnect();
        stage.removeEventListener('pointermove', onMove);
        stage.removeEventListener('pointerdown', onMove);
        stage.removeEventListener('pointerleave', onLeave);
        stage.removeEventListener('pointercancel', onLeave);
        stage.removeEventListener('pointerup', onUp);
        field.destroy();
      };
    },
    [N],
  );

  return (
    <section
      id="escape"
      data-scene="escape"
      ref={root}
      className="cin-scene cin-escape cin-ice"
      aria-label="Experience and Achievements"
    >
      <div className="cin-ice-runway" style={{ '--ice-n': N } as CSSProperties}>
        <div className="cin-ice-stage">
          <canvas className="cin-ice-canvas" aria-hidden="true" />
          <div className="cin-ice-vignette" aria-hidden="true" />
          <div className="cin-ice-frost" aria-hidden="true" />

          <div className="cin-ice-head">
            <p className="cin-label">Chapter 05 · The Escape</p>
            <SplitText as="h2" text="Experience & Achievements" className="cin-big" />
            <p className="cin-escape-quote">The possibilities are endless.</p>
          </div>

          <div className="cin-ice-cards">
            {panels.map((p, i) => (
              <article
                key={`${p.title}-${i}`}
                className={`cin-ice-card ${p.kind === 'Experience' ? 'is-exp' : 'is-ach'}`}
              >
                <div className="cin-ice-card-in">
                  <span className="cin-ice-num" aria-hidden="true">{pad(i + 1)}</span>
                  <p className="cin-ice-kind">{p.kind}</p>
                  <h3>{p.title}</h3>
                  {p.org && <p className="cin-ice-org">{p.org}</p>}
                  {p.period && <p className="cin-ice-period">{p.period}</p>}
                  {p.body && <p className="cin-ice-body">{p.body}</p>}
                </div>
              </article>
            ))}
          </div>

          <div className="cin-ice-flare" aria-hidden="true" />

          {N > 0 && (
            <div className="cin-ice-hud" aria-hidden="true">
              <span className="cin-ice-count">
                <b>{pad(Math.min(active, N - 1) + 1)}</b> / {pad(N)}
              </span>
              <span className="cin-ice-bar">
                <i />
              </span>
              <span className="cin-ice-kindnow">{panels[Math.min(active, N - 1)]?.kind}</span>
            </div>
          )}
          <p className="cin-ice-hint" aria-hidden="true">
            Scroll to fly
          </p>
        </div>
      </div>
    </section>
  );
}