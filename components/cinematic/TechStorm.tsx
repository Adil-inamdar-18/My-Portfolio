'use client';

import { useEffect, useRef } from 'react';
import CircularCarousel from './CircularCarousel';
import { useCinematic } from './CinematicProvider';
import type { TechCard } from './techCards';

/** max rain streaks per device tier */
const RAIN = { desktop: 340, tablet: 200, mobile: 100 } as const;

/** tuning — all in one place */
const SPIN_FLOOR = 20; // deg/s — slower than this (the idle drift is 14) adds no charge
const SPIN_FULL = 100; // deg/s — at/above this the ring charges at full rate
const CHARGE_RATE = 0.2; // per second at full spin  → ~5s of hard spinning for a full storm
const DISCHARGE = 0.035; // per second when left alone → the storm fades slowly (~28s)
const BOLT_FROM = 0.2; // storm strength where lightning begins

interface Drop {
  x: number;
  y: number;
  v: number;
  l: number;
  a: number;
}
interface Bolt {
  main: Array<[number, number]>;
  branches: Array<Array<[number, number]>>;
  life: number;
  max: number;
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function makeBolt(w: number, h: number): Bolt {
  let x = w * (0.28 + Math.random() * 0.44);
  let y = h * 0.2;
  const endY = h * (0.6 + Math.random() * 0.14);
  const main: Array<[number, number]> = [[x, y]];
  const branches: Array<Array<[number, number]>> = [];
  while (y < endY) {
    y += 14 + Math.random() * 22;
    x += (Math.random() - 0.5) * 46;
    main.push([x, y]);
    if (Math.random() < 0.14) {
      const b: Array<[number, number]> = [[x, y]];
      let bx = x;
      let by = y;
      const dir = Math.random() < 0.5 ? -1 : 1;
      for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i++) {
        by += 10 + Math.random() * 16;
        bx += dir * (6 + Math.random() * 22);
        b.push([bx, by]);
      }
      branches.push(b);
    }
  }
  return { main, branches, life: 0.34, max: 0.34 };
}

/** soft cloud puff, drawn once and reused */
function makePuff(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(128, 128, 4, 128, 128, 128);
  gr.addColorStop(0, 'rgba(104,124,172,0.95)');
  gr.addColorStop(0.45, 'rgba(62,78,118,0.6)');
  gr.addColorStop(1, 'rgba(24,30,54,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  return c;
}

/**
 * "Built with" ring + a storm that lives inside it.
 * The longer / faster the ring is spun, the more charge it builds: clouds start to swirl, rain falls,
 * lightning cracks (and the page's sky flashes with it). Stop spinning and the storm slowly dies down.
 */
export default function TechStorm({ items }: { items: TechCard[] }) {
  const { tier, reduced, ready, world } = useCinematic();
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const flashEl = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLSpanElement>(null);
  const angle = useRef<number | null>(null); // latest ring angle reported by the carousel

  useEffect(() => {
    const host = wrap.current;
    const cv = canvas.current;
    if (!ready || reduced || !host || !cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const scope = host.parentElement ?? host; // meter lives next to the ring, so share the CSS var with the parent

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const puff = makePuff();
    const MAX = RAIN[tier];
    let w = 0;
    let h = 0;
    let drops: Drop[] = [];

    const spawn = (initial: boolean): Drop => ({
      x: w * (0.1 + Math.random() * 0.8),
      y: initial ? h * (0.2 + Math.random() * 0.6) : h * 0.2,
      v: 620 + Math.random() * 560,
      l: 10 + Math.random() * 16,
      a: 0.5 + Math.random() * 0.5,
    });

    const resize = () => {
      const r = host.getBoundingClientRect();
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drops = Array.from({ length: MAX }, () => spawn(true));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (!visible) angle.current = null;
    });
    io.observe(host);

    let raf = 0;
    let last = performance.now();
    let t = 0;
    let speed = 0; // smoothed ring speed, deg/s
    let prev: number | null = null;
    let charge = 0; // 0..1, the slow build-up
    let level = 0; // eased strength actually drawn
    let flash = 0;
    let shake = 0;
    let bolt: Bolt | null = null;
    let nextBolt = 2;
    let label = '';

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const real = Math.max((now - last) / 1000, 0.001); // true elapsed time, for measuring speed
      const dt = Math.min(real, 0.05);
      last = now;
      if (!visible || document.hidden) return;
      t += dt;

      // 1) how fast is the ring turning right now?
      const a = angle.current;
      const raw = a !== null && prev !== null && dt > 0 ? Math.abs(a - prev) / real : 0;
      prev = a;
      speed = lerp(speed, raw, 1 - Math.exp(-dt / 0.09));
      const input = clamp((speed - SPIN_FLOOR) / (SPIN_FULL - SPIN_FLOOR));

      // 2) slow build-up / slow fade
      charge = clamp(charge + input * CHARGE_RATE * dt - DISCHARGE * dt);
      const target = clamp(charge + input * 0.1);
      level = lerp(level, target, 1 - Math.exp(-dt / 0.45));
      const I = level;

      // 3) draw
      ctx.clearRect(0, 0, w, h);

      // swirling cloud mass orbiting the ring's centre — spins faster as the storm grows
      if (I > 0.01) {
        const orbit = 0.12 + I * 1.1;
        const cx = w / 2;
        const cy = h * 0.3;
        for (let i = 0; i < 10; i++) {
          const th = (i / 10) * Math.PI * 2 + t * orbit * (i % 2 ? 1 : 0.8);
          const x = cx + Math.cos(th) * w * (0.2 + (i % 3) * 0.07);
          const y = cy + Math.sin(th) * h * (0.05 + (i % 2) * 0.03);
          const size = h * (0.34 + I * 0.16 + (i % 3) * 0.04);
          ctx.globalAlpha = clamp((0.1 + I * 0.8) * (0.65 + 0.35 * Math.sin(th)));
          ctx.drawImage(puff, x - size, y - size * 0.62, size * 2, size * 1.24);
        }
        ctx.globalAlpha = 1;
      }

      // rain
      const wind = 0.1 + I * 0.32 + Math.sin(t * 0.7) * 0.05 * I;
      const active = Math.floor(MAX * Math.pow(I, 0.9));
      if (active > 0) {
        ctx.lineWidth = 1 + I * 0.6;
        ctx.lineCap = 'round';
        for (let i = 0; i < active; i++) {
          const d = drops[i];
          d.y += d.v * (0.65 + I * 0.7) * dt;
          d.x += d.v * wind * dt * 0.5;
          if (d.y > h * 0.8 || d.x > w * 0.95) {
            drops[i] = spawn(false);
            continue;
          }
          const len = d.l * (0.8 + I * 0.9);
          ctx.strokeStyle = `rgba(185,208,255,${(d.a * (0.12 + I * 0.4)).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + len * wind, d.y + len);
          ctx.stroke();
        }
      }

      // lightning — never more than one strike every ~3s (photosensitivity-safe)
      if (I > BOLT_FROM) {
        nextBolt -= dt;
        if (nextBolt <= 0) {
          bolt = makeBolt(w, h);
          flash = 1;
          shake = I;
          if (I > 0.45) world.strike(0.25 + I * 0.3);
          nextBolt = lerp(8, 3.2, I) + Math.random() * 2.5;
        }
      }
      if (bolt) {
        bolt.life -= dt;
        if (bolt.life <= 0) bolt = null;
        else {
          const k = clamp(bolt.life / bolt.max);
          ctx.save();
          ctx.lineJoin = 'round';
          ctx.shadowColor = 'rgba(150,185,255,0.95)';
          ctx.shadowBlur = tier === 'desktop' ? 18 : 0;
          const path = (pts: Array<[number, number]>) => {
            ctx.beginPath();
            pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
            ctx.stroke();
          };
          ctx.strokeStyle = `rgba(120,160,255,${(k * 0.55).toFixed(3)})`;
          ctx.lineWidth = 6;
          path(bolt.main);
          ctx.strokeStyle = `rgba(235,244,255,${k.toFixed(3)})`;
          ctx.lineWidth = 2;
          path(bolt.main);
          ctx.lineWidth = 1.2;
          bolt.branches.forEach(path);
          ctx.restore();
        }
      }

      // flash over the cards + tiny tremor while it's raging
      flash *= Math.exp(-dt * 7);
      shake *= Math.exp(-dt * 9);
      if (flashEl.current) flashEl.current.style.opacity = (flash * (0.1 + I * 0.14)).toFixed(3);
      if (stage.current) {
        stage.current.style.transform =
          shake > 0.02 ? `translate(${((Math.random() - 0.5) * shake * 4).toFixed(2)}px, ${((Math.random() - 0.5) * shake * 3).toFixed(2)}px)` : '';
      }

      // meter + caption
      scope.style.setProperty('--storm', I.toFixed(3));
      const next = I < 0.04 ? 'Spin the ring — wake the storm' : I < 0.35 ? 'A storm is stirring…' : I < 0.75 ? 'The storm is building' : 'Full storm';
      if (next !== label && hint.current) {
        label = next;
        hint.current.textContent = next;
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      ctx.clearRect(0, 0, w, h);
      scope.style.removeProperty('--storm');
    };
  }, [ready, reduced, tier, world]);

  return (
    <>
      <div ref={wrap} className="cin-tech-ring">
        <canvas ref={canvas} className="cin-tech-storm" aria-hidden="true" />
        <div ref={stage} className="cin-tech-stage">
          <CircularCarousel
            items={items}
            preset="cylinder"
            intro="rise"
            cardWidth={170}
            aspectRatio={1}
            gap={4}
            tilt={-11}
            curve={1}
            perspective={2500}
            speed={14}
            autoplay="drift"
            direction="left"
            momentum={0.6}
            snap
            pauseOnHover
            focusOnClick
            draggable
            parallax={0.3}
            stretch={0.5}
            fadeColor="#000000"
            depthFade={0.55}
            innerShade={0.6}
            cornerRadius={14}
            captions={false}
            onSpin={(a: number) => {
              angle.current = a;
            }}
          />
        </div>
        <div ref={flashEl} className="cin-tech-flash" aria-hidden="true" />
      </div>
      {!reduced && (
        <div className="cin-tech-hint" aria-hidden="true">
          <span ref={hint}>Spin the ring — wake the storm</span>
          <span className="cin-tech-meter">
            <i />
          </span>
        </div>
      )}
    </>
  );
}