'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useCinematic } from './CinematicProvider';
import { mixRGB, rgbTriplet } from './world';

interface Drop { x: number; y: number; l: number; v: number }
interface Mote { x: number; y: number; r: number; vx: number; vy: number; ph: number }
interface Star { x: number; y: number; r: number; ph: number; sp: number }

const COUNTS = {
  desktop: { dust: 70, rain: 460, stars: 240 },
  tablet: { dust: 40, rain: 240, stars: 150 },
  mobile: { dust: 22, rain: 120, stars: 90 },
} as const;

const WHITE: [number, number, number] = [255, 255, 255];

/**
 * One 2D canvas for all particle FX: floating dust, rain, lightning bolts, twinkling stars.
 * Counts scale with device tier; with reduced motion only static stars are drawn.
 */
export default function FXCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  const { world, tier, reduced, ready } = useCinematic();

  useEffect(() => {
    const canvas = ref.current;
    if (!ready || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const N = COUNTS[tier];
    const dprCap = tier === 'desktop' ? 1.5 : 1;
    let w = 0;
    let h = 0;
    let drops: Drop[] = [];
    let motes: Mote[] = [];
    let stars: Star[] = [];
    let bolt: { pts: [number, number][]; life: number } | null = null;
    let nextStrike = 3 + Math.random() * 3;
    let time = 0;

    const seed = () => {
      drops = Array.from({ length: N.rain }, () => ({
        x: Math.random() * (w + 200) - 100,
        y: Math.random() * h,
        l: 12 + Math.random() * 18,
        v: 900 + Math.random() * 600,
      }));
      motes = Array.from({ length: N.dust }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.6 + Math.random() * 1.8,
        vx: 4 + Math.random() * 10,
        vy: -(2 + Math.random() * 8),
        ph: Math.random() * Math.PI * 2,
      }));
      stars = Array.from({ length: N.stars }, () => ({
        x: Math.random() * w,
        y: Math.random() * h * 0.68,
        r: Math.random() < 0.12 ? 1.6 : 0.8 + Math.random() * 0.6,
        ph: Math.random() * Math.PI * 2,
        sp: 0.8 + Math.random() * 2.2,
      }));
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };
    resize();
    let rt: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      if (rt) clearTimeout(rt);
      rt = setTimeout(resize, 200);
    };
    window.addEventListener('resize', onResize);

    const makeBolt = () => {
      const pts: [number, number][] = [];
      let x = w * (0.15 + Math.random() * 0.7);
      let y = 0;
      pts.push([x, y]);
      while (y < h * 0.58) {
        y += 28 + Math.random() * 40;
        x += (Math.random() - 0.5) * 70;
        pts.push([x, y]);
      }
      bolt = { pts, life: 0.2 };
    };

    const tick = (_t: number, dtMs: number) => {
      if (document.hidden) return;
      const dt = Math.min(dtMs, 50) / 1000;
      const f = world.frame;
      if (!reduced) time += dt;
      ctx.clearRect(0, 0, w, h);

      // stars
      if (f.stars > 0.01) {
        for (const s of stars) {
          const a = reduced ? f.stars * 0.8 : f.stars * (0.45 + 0.55 * Math.sin(time * s.sp + s.ph));
          if (a <= 0.02) continue;
          ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
          ctx.fillRect(s.x, s.y, s.r, s.r);
        }
      }
      if (reduced) return;

      // floating dust / atmospheric particles
      const dustA = (1 - f.rain) * (1 - f.stars * 0.6) * (1 - f.dim * 0.5);
      if (dustA > 0.02) {
        const c = rgbTriplet(mixRGB(f.haze, WHITE, 0.55));
        for (const m of motes) {
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          if (m.x > w + 10) m.x = -10;
          if (m.y < -10) m.y = h + 10;
          const a = dustA * 0.4 * (0.5 + 0.5 * Math.sin(time * 0.8 + m.ph));
          ctx.fillStyle = `rgba(${c},${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // rain
      if (f.rain > 0.02) {
        const n = Math.floor(N.rain * f.rain);
        const wind = 0.18;
        ctx.strokeStyle = `rgba(190,210,235,${(0.3 * f.rain).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const d = drops[i];
          d.y += d.v * dt;
          d.x += d.v * dt * wind;
          if (d.y > h) {
            d.y = -d.l;
            d.x = Math.random() * (w + 200) - 100;
          }
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + d.l * wind, d.y + d.l);
        }
        ctx.stroke();
      }

      // lightning (rate-limited: never more than ~1 flash / 3.5s — photosensitivity safe)
      if (f.rain > 0.6) {
        nextStrike -= dt;
        if (nextStrike <= 0) {
          makeBolt();
          world.strike(0.8);
          nextStrike = 3.5 + Math.random() * 5;
        }
      }
      if (bolt) {
        bolt.life -= dt;
        if (bolt.life <= 0) {
          bolt = null;
        } else {
          ctx.save();
          ctx.strokeStyle = `rgba(225,238,255,${Math.min(1, bolt.life / 0.12).toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.shadowColor = 'rgba(170,200,255,0.9)';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          bolt.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
          ctx.stroke();
          ctx.restore();
        }
      }
    };

    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener('resize', onResize);
      if (rt) clearTimeout(rt);
      ctx.clearRect(0, 0, w, h);
    };
  }, [ready, tier, reduced, world]);

  return <canvas ref={ref} className="cin-fx" aria-hidden="true" />;
}
