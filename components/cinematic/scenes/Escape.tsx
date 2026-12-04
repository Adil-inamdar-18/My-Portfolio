'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SplitText from '../SplitText';
import { useCinematic, useGsapScope } from '../CinematicProvider';
import { createIceField, type IceCamera, type IcePointer } from '../iceField';
import { normalizeAchievements, type CinematicData } from '../types';
import '@/styles/escape-ice.css';

interface Panel {
  kind: 'Experience' | 'Achievement';
  code: string;
  title: string;
  org?: string;
  period?: string;
  body?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/**
 * SCENE 05 â€” EXPERIENCE & ACHIEVEMENTS (key "escape").
 * Modeled after https://www.igloo.inc/:
 *   1. Intro: 3D faceted glowing Igloo dome on glacial ridges with dynamic constellation lines.
 *   2. Showcase: Floating 3D craggy refractive ice monoliths with rotating wireframe cages,
 *      chromatic-aberration / pixel-block glitch transitions, live telemetry, and interactive inspection.
 *   3. Outro: Concentric shattered stone/ice arc rings spinning into a glowing vortex portal.
 */
export default function Escape({ data }: { data: CinematicData }) {
  const root = useRef<HTMLElement>(null);
  const { lenis } = useCinematic();

  const panels: Panel[] = [
    ...(data.experience ?? []).map((e, i) => ({
      kind: 'Experience' as const,
      code: `EXP_${pad(i + 1)}`,
      title: e.title,
      org: e.org,
      period: e.period,
      body: e.description,
    })),
    ...normalizeAchievements(data.achievements).map((a, i) => ({
      kind: 'Achievement' as const,
      code: `ACH_${pad(i + 1)}`,
      title: a.title,
      period: a.date,
      body: a.description,
    })),
  ];

  const N = panels.length;
  const [active, setActive] = useState(0);
  const [stageMode, setStageMode] = useState<'igloo' | 'monolith' | 'rings'>('igloo');
  const [inspected, setInspected] = useState<number | null>(null);

  const inspectedRef = useRef<number | null>(null);
  inspectedRef.current = inspected;

  const panelsRef = useRef(panels);
  panelsRef.current = panels;

  // Close dossier with Escape / navigate with Arrow keys
  useEffect(() => {
    if (inspected === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInspected(null);
      else if (e.key === 'ArrowRight' && N > 0) setInspected((v) => (v === null ? 0 : (v + 1) % N));
      else if (e.key === 'ArrowLeft' && N > 0) setInspected((v) => (v === null ? 0 : (v - 1 + N) % N));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspected, N]);

  // Smoothly scroll to a specific monolith slot when user clicks bottom index pills
  const jumpToMonolith = useCallback(
    (index: number) => {
      const runway = root.current?.querySelector<HTMLElement>('.cin-ice-runway');
      if (!runway) return;
      const rect = runway.getBoundingClientRect();
      const top = rect.top + window.scrollY;
      const travel = Math.max(1, runway.offsetHeight - window.innerHeight);
      const slotSpan = 0.68 / Math.max(1, N);
      const targetProgress = 0.16 + (index + 0.5) * slotSpan;
      const targetY = top + targetProgress * travel;

      if (lenis.current) {
        lenis.current.scrollTo(targetY, { duration: 1.35 });
      } else {
        window.scrollTo({ top: targetY, behavior: 'smooth' });
      }
    },
    [N, lenis],
  );

  useGsapScope(
    root,
    ({ tier, reduced }) => {
      const el = root.current;
      if (!el) return;
      const runway = el.querySelector<HTMLElement>('.cin-ice-runway');
      const stage = el.querySelector<HTMLElement>('.cin-ice-stage');
      const glCanvas = el.querySelector<HTMLCanvasElement>('.cin-ice-gl');
      const hudCanvas = el.querySelector<HTMLCanvasElement>('.cin-ice-hud-canvas');
      const introEl = el.querySelector<HTMLElement>('.cin-igloo-intro');
      const calloutLayer = el.querySelector<HTMLElement>('.cin-igloo-callouts');
      const tlEl = el.querySelector<HTMLElement>('.cin-igloo-tl');
      const trEl = el.querySelector<HTMLElement>('.cin-igloo-tr');
      const brEl = el.querySelector<HTMLElement>('.cin-igloo-br');
      const tempAEl = el.querySelector<HTMLElement>('.cin-igloo-tempa');
      const tempBEl = el.querySelector<HTMLElement>('.cin-igloo-tempb');
      const bar = el.querySelector<HTMLElement>('.cin-ice-bar i');
      const hint = el.querySelector<HTMLElement>('.cin-ice-hint');
      const vortexText = el.querySelector<HTMLElement>('.cin-igloo-vortex-cue');
      if (!runway || !stage || !glCanvas || !hudCanvas) return;

      const field = createIceField(glCanvas, hudCanvas, {
        dprCap: tier === 'desktop' ? 1.65 : 1.25,
        detail: tier === 'desktop' ? 'high' : tier === 'tablet' ? 'medium' : 'low',
        count: Math.max(1, N),
        kinds: panelsRef.current.map((p) => p.kind),
      });

      const pointer: IcePointer = { x: 0, y: 0, nx: 0, ny: 0, active: false };
      const cam: IceCamera = { progress: 0, speed: 0, count: Math.max(1, N) };

      // Reduced motion: render one still glacial frame
      if (reduced) {
        const still = () => {
          field.resize();
          field.frame(0, { progress: 0.25, speed: 0, count: Math.max(1, N) }, pointer, null);
        };
        still();
        const ro = new ResizeObserver(still);
        ro.observe(stage);
        return () => {
          ro.disconnect();
          field.destroy();
        };
      }

      let W = stage.clientWidth;
      let H = stage.clientHeight;
      let target = 0;
      let sp = 0;
      let visible = true;
      let tnx = 0;
      let tny = 0;
      let shownActive = -1;
      let shownStage: 'igloo' | 'monolith' | 'rings' = 'igloo';
      let lastHit = false;
      let latestMonoliths: Array<{ cx: number; cy: number; radius: number; alpha: number; index: number }> = [];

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
        { rootMargin: '140px' },
      );
      io.observe(runway);

      const ro = new ResizeObserver(() => {
        W = stage.clientWidth;
        H = stage.clientHeight;
        field.resize();
      });
      ro.observe(stage);

      const onMove = (e: PointerEvent) => {
        const r = stage.getBoundingClientRect();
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
      const onClickStage = (e: MouseEvent) => {
        // Ignore clicks on UI buttons or dossier panel
        if ((e.target as HTMLElement)?.closest('button, a, .cin-igloo-dossier')) return;
        const r = stage.getBoundingClientRect();
        const cx = e.clientX - r.left;
        const cy = e.clientY - r.top;
        for (const m of latestMonoliths) {
          if (m.alpha > 0.45 && Math.hypot(cx - m.cx, cy - m.cy) < m.radius * 1.15) {
            setInspected((prev) => (prev === m.index ? null : m.index));
            return;
          }
        }
        if (inspectedRef.current !== null) {
          setInspected(null);
        }
      };

      stage.addEventListener('pointermove', onMove);
      stage.addEventListener('pointerdown', onMove);
      stage.addEventListener('pointerleave', onLeave);
      stage.addEventListener('pointercancel', onLeave);
      stage.addEventListener('click', onClickStage);

      const tick = (_time: number, deltaMs: number) => {
        if (!visible) return;
        const dt = Math.min(deltaMs / 1000, 0.05);
        if (dt <= 0) return;

        const prevSp = sp;
        sp += (target - sp) * (1 - Math.exp(-dt * 5.2));
        cam.speed = clamp((sp - prevSp) / dt, -2.5, 2.5);
        cam.progress = sp;

        const pk = 1 - Math.exp(-dt * 4.5);
        pointer.nx += (tnx - pointer.nx) * pk;
        pointer.ny += (tny - pointer.ny) * pk;

        const res = field.frame(dt, cam, pointer, inspectedRef.current);
        latestMonoliths = res.monoliths;

        if (res.activeIndex !== shownActive) {
          shownActive = res.activeIndex;
          setActive(res.activeIndex);
        }
        if (res.stage !== shownStage) {
          shownStage = res.stage;
          setStageMode(res.stage);
          if (res.stage !== 'monolith' && inspectedRef.current !== null) {
            setInspected(null);
          }
        }

        // Update cursor style when hovering 3D monolith
        const anyHover = res.monoliths.some((m) => m.hovered);
        if (anyHover !== lastHit) {
          lastHit = anyHover;
          stage.classList.toggle('is-crystal-hover', anyHover);
        }

        // Intro overlay fade + subtle RGB aberration feel
        if (introEl) {
          introEl.style.opacity = res.introAlpha.toFixed(3);
          const sc = 1 + (1 - res.introAlpha) * 0.14;
          const blur = (1 - res.introAlpha) * 10;
          introEl.style.transform = `scale(${sc.toFixed(3)})`;
          introEl.style.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : 'none';
          introEl.style.pointerEvents = res.introAlpha > 0.4 ? 'auto' : 'none';
        }

        // Position 3D-projected HUD callouts around active monolith
        const cur = res.monoliths[res.activeIndex];
        const calloutAlpha =
          cur && res.stage === 'monolith' && inspectedRef.current === null
            ? clamp((cur.focus - 0.18) / 0.45, 0, 1) * cur.alpha
            : 0;

        if (calloutLayer) {
          calloutLayer.style.opacity = calloutAlpha.toFixed(3);
          calloutLayer.style.pointerEvents = calloutAlpha > 0.35 ? 'auto' : 'none';
        }

        if (cur && calloutAlpha > 0.01) {
          const narrow = W < 768;
          if (tlEl) {
            const x = narrow ? Math.max(20, W * 0.06) : clamp(cur.tl.x - 172, 24, W * 0.42);
            const y = narrow ? Math.max(76, H * 0.14) : clamp(cur.tl.y - 44, 76, H * 0.5);
            tlEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
          }
          if (trEl) {
            const x = narrow ? W - 150 : clamp(cur.tr.x + 18, W * 0.54, W - 210);
            const y = narrow ? Math.max(84, H * 0.14) : clamp(cur.tr.y - 24, 96, H * 0.56);
            trEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
          }
          if (brEl) {
            const x = narrow ? W - 188 : clamp(cur.br.x - 6, W * 0.48, W - 220);
            const y = narrow ? H - 140 : clamp(cur.br.y - 28, H * 0.52, H - 120);
            brEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
          }
        }

        if (tempAEl) tempAEl.textContent = res.tempA;
        if (tempBEl) tempBEl.textContent = res.tempB;
        if (bar) bar.style.transform = `scaleX(${sp.toFixed(4)})`;
        if (hint) hint.style.opacity = (1 - clamp(sp / 0.06, 0, 1)).toFixed(3);
        if (vortexText) {
          const va = clamp((res.ringAlpha - 0.25) / 0.6, 0, 1);
          vortexText.style.opacity = va.toFixed(3);
        }
      };

      gsap.ticker.add(tick);
      tick(0, 16);

      return () => {
        gsap.ticker.remove(tick);
        st.kill();
        io.disconnect();
        ro.disconnect();
        stage.removeEventListener('pointermove', onMove);
        stage.removeEventListener('pointerdown', onMove);
        stage.removeEventListener('pointerleave', onLeave);
        stage.removeEventListener('pointercancel', onLeave);
        stage.removeEventListener('click', onClickStage);
        field.destroy();
      };
    },
    [N],
  );

  const curPanel = panels[Math.min(active, Math.max(0, N - 1))];
  const inspectedPanel = inspected !== null ? panels[inspected] : null;

  return (
    <section
      id="escape"
      data-scene="escape"
      ref={root}
      className="cin-scene cin-escape cin-ice cin-igloo-theme"
      aria-label="Experience and Achievements"
    >
      <div className="cin-ice-runway" style={{ '--ice-n': Math.max(1, N) } as CSSProperties}>
        <div className="cin-ice-stage">
          <canvas className="cin-ice-gl" aria-hidden="true" />
          <canvas className="cin-ice-hud-canvas" aria-hidden="true" />

          {/* Stage 1: Igloo Intro Overlay */}
          <div className="cin-igloo-intro">
            <div className="cin-igloo-intro-left">
              <p className="cin-igloo-mono">// CHAPTER 05 Â· THE ESCAPE</p>
              <SplitText as="h2" text="Experience & Achievements" className="cin-igloo-title" />
            </div>
            <div className="cin-igloo-intro-right">
              <p className="cin-igloo-mono">////// MANIFESTO</p>
              <p className="cin-igloo-manifesto">
                The possibilities are endless. Engineering scalable full-stack platforms, interactive systems, and
                real-world digital products.
              </p>
            </div>
          </div>

          {/* Stage 2: 3D-Projected Monolith Technical HUD */}
          {curPanel && (
            <div className="cin-igloo-callouts" aria-live="polite">
              <div className="cin-igloo-tl">
                <p className="cin-igloo-tag">
                  PORTFOLIO_{curPanel.code}
                </p>
                <h3 className="cin-igloo-role">{curPanel.title}</h3>
                {curPanel.org && <p className="cin-igloo-org">{curPanel.org}</p>}
                {curPanel.body && (
                  <p className="cin-igloo-snippet">
                    {curPanel.body.length > 110 ? `${curPanel.body.slice(0, 108).trim()}â€¦` : curPanel.body}
                  </p>
                )}
              </div>

              <div className="cin-igloo-tr" aria-hidden="true">
                <span className="cin-igloo-temp-row">
                  <em>TEMP</em>
                  <b className="cin-igloo-tempa">27.12</b>
                </span>
                <span className="cin-igloo-temp-sub cin-igloo-tempb">- 02.71</span>
                {curPanel.period && <span className="cin-igloo-period">{curPanel.period}</span>}
              </div>

              <div className="cin-igloo-br">
                <span className="cin-igloo-date">
                  D {pad(active + 1)}.{pad(N)}
                </span>
                <button
                  type="button"
                  className="cin-igloo-explore"
                  onClick={() => setInspected(active)}
                >
                  CLICK TO EXPLORE
                </button>
              </div>
            </div>
          )}

          {/* Interactive Crystal Dossier Modal when clicking a monolith */}
          {inspectedPanel && inspected !== null && (
            <div
              className="cin-igloo-dossier"
              role="dialog"
              aria-modal="false"
              aria-label={`${inspectedPanel.kind}: ${inspectedPanel.title}`}
            >
              <div className="cin-igloo-dossier-head">
                <span className="cin-igloo-mono">
                  {inspectedPanel.code} // {inspectedPanel.kind.toUpperCase()}
                </span>
                <button
                  type="button"
                  className="cin-igloo-close"
                  onClick={() => setInspected(null)}
                  aria-label="Close details"
                >
                  CLOSE [ESC]
                </button>
              </div>
              <h3>{inspectedPanel.title}</h3>
              {inspectedPanel.org && <p className="cin-igloo-dossier-org">{inspectedPanel.org}</p>}
              {inspectedPanel.period && <p className="cin-igloo-dossier-period">{inspectedPanel.period}</p>}
              {inspectedPanel.body && <p className="cin-igloo-dossier-body">{inspectedPanel.body}</p>}
              <div className="cin-igloo-dossier-nav">
                <button
                  type="button"
                  onClick={() => setInspected((inspected - 1 + N) % N)}
                  disabled={N <= 1}
                >
                  â† PREV
                </button>
                <span>
                  {pad(inspected + 1)} / {pad(N)}
                </span>
                <button
                  type="button"
                  onClick={() => setInspected((inspected + 1) % N)}
                  disabled={N <= 1}
                >
                  NEXT â†’
                </button>
              </div>
            </div>
          )}

          {/* Stage 3: Outro Vortex Cue */}
          <div className="cin-igloo-vortex-cue" aria-hidden="true">
            <p className="cin-igloo-mono">// NEXT PORTAL Â· THE FINAL HORIZON</p>
          </div>

          {/* Reduced Motion & Semantic Fallback Cards */}
          <div className="cin-ice-cards-reduced">
            {panels.map((p, i) => (
              <article key={`${p.title}-${i}`} className={`cin-ice-card ${p.kind === 'Experience' ? 'is-exp' : 'is-ach'}`}>
                <span className="cin-ice-num" aria-hidden="true">{pad(i + 1)}</span>
                <p className="cin-ice-kind">{p.code} Â· {p.kind}</p>
                <h3>{p.title}</h3>
                {p.org && <p className="cin-ice-org">{p.org}</p>}
                {p.period && <p className="cin-ice-period">{p.period}</p>}
                {p.body && <p className="cin-ice-body">{p.body}</p>}
              </article>
            ))}
          </div>

          {/* Bottom Igloo HUD */}
          {N > 0 && (
            <div className="cin-ice-hud">
              <div className="cin-igloo-pills" role="navigation" aria-label="Chapter 5 milestones">
                {panels.map((p, i) => (
                  <button
                    key={p.code}
                    type="button"
                    className={i === active && stageMode === 'monolith' ? 'is-on' : ''}
                    onClick={() => jumpToMonolith(i)}
                    aria-label={`Jump to ${p.title}`}
                  >
                    {pad(i + 1)}
                  </button>
                ))}
              </div>
              <span className="cin-ice-bar" aria-hidden="true">
                <i />
              </span>
              <span className="cin-ice-kindnow" aria-hidden="true">
                {stageMode === 'igloo'
                  ? 'SECTOR 00 Â· IGLOO'
                  : stageMode === 'rings'
                    ? 'PORTAL Â· HORIZON'
                    : `${curPanel?.code} Â· ${curPanel?.kind.toUpperCase()}`}
              </span>
            </div>
          )}

          <p className="cin-ice-hint" aria-hidden="true">
            Scroll down to discover.
          </p>
        </div>
      </div>
    </section>
  );
}
