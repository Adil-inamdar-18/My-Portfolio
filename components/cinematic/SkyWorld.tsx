'use client';

import { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { useCinematic } from './CinematicProvider';
import { clamp, mixRGB, rgbTriplet } from './world';

/* ---------- procedural mountain ridges (deterministic => SSR safe) ---------- */
function mulberry32(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ridge(seed: number, base: number, amp: number, W = 1600, H = 600): string {
  const rnd = mulberry32(seed);
  const n = 128;
  const pts = new Array<number>(n + 1).fill(0);
  pts[0] = rnd() - 0.5;
  pts[n] = rnd() - 0.5;
  let step = n;
  let scale = 1;
  while (step > 1) {
    const half = step / 2;
    for (let i = half; i < n; i += step) {
      pts[i] = (pts[i - half] + pts[i + half]) / 2 + (rnd() - 0.5) * scale;
    }
    step = half;
    scale *= 0.55;
  }
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  let d = `M0,${H} `;
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * W;
    const y = base - ((pts[i] - min) / (max - min || 1)) * amp;
    d += `L${x.toFixed(1)},${y.toFixed(1)} `;
  }
  return `${d}L${W},${H} Z`;
}

// far (atmospheric / light) -> near (dark)
const LAYERS = [
  { d: ridge(11, 330, 240), haze: 0.6, depth: 0.35 },
  { d: ridge(47, 400, 210), haze: 0.32, depth: 0.7 },
  { d: ridge(93, 480, 170), haze: 0.0, depth: 1.1 },
];

const CLOUD_COUNT = { desktop: 7, tablet: 5, mobile: 3 } as const;

export default function SkyWorld() {
  const { world, tier, reduced, ready } = useCinematic();
  const root = useRef<HTMLDivElement>(null);
  const sun = useRef<HTMLDivElement>(null);
  const flares = useRef<HTMLDivElement>(null);
  const clouds = useRef<HTMLDivElement>(null);
  const mtn = useRef<HTMLDivElement>(null);
  const layerEls = useRef<(HTMLDivElement | null)[]>([]);
  const pathEls = useRef<(SVGPathElement | null)[]>([]);
  const ocean = useRef<HTMLDivElement>(null);
  const shine = useRef<HTMLDivElement>(null);
  const dim = useRef<HTMLDivElement>(null);
  const shaft = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);

  const clouds_ = useMemo(
    () =>
      Array.from({ length: CLOUD_COUNT[tier] }, (_, i) => ({
        top: 3 + ((i * 13) % 44),
        w: 42 + ((i * 11) % 34),
        h: 16 + ((i * 7) % 12),
        dur: 120 + i * 21,
        delay: -(i * 37),
        o: 0.55 + ((i * 5) % 4) * 0.1,
      })),
    [tier],
  );

  useEffect(() => {
    if (!ready) return;
    const f = world.frame;
    const flashMax = tier === 'desktop' ? 0.5 : 0.32;
    let lastBeat = 0;

    const update = () => {
      const r = root.current;
      if (!r) return;
      const s = r.style;
      s.setProperty('--top', rgbTriplet(f.top));
      s.setProperty('--mid', rgbTriplet(f.mid));
      s.setProperty('--bottom', rgbTriplet(f.bottom));
      s.setProperty('--haze', rgbTriplet(f.haze));
      s.setProperty('--sun', rgbTriplet(f.sun));
      s.setProperty('--cloud', rgbTriplet(f.cloud));

      // sun (+ beat pulse when audio is on)
      if (sun.current) {
        const pulse = 1 + world.beat * 0.06;
        sun.current.style.opacity = String(clamp(f.sunI));
        sun.current.style.top = `${f.sunY * 100}%`;
        sun.current.style.transform = `translate(-50%,-50%) scale(${pulse})`;
      }
      if (flares.current) {
        flares.current.style.opacity = String(clamp(f.sunI * 0.8));
        flares.current.style.top = `${f.sunY * 100}%`;
      }

      if (clouds.current) {
        clouds.current.style.opacity = String(clamp(f.cloudO));
        clouds.current.style.transform = `translateY(${(-f.rain * 6).toFixed(2)}vh) scale(${(1 + f.rain * 0.3).toFixed(3)})`;
      }

      // mountains: parallax + atmospheric perspective colour
      if (mtn.current) mtn.current.style.opacity = String(clamp(f.mountainO));
      const rise = (1 - world.intro) * 70;
      LAYERS.forEach((L, i) => {
        const el = layerEls.current[i];
        const path = pathEls.current[i];
        if (el) {
          const y = world.p * L.depth * 46 + rise * L.depth;
          el.style.transform = `translate3d(0,${y.toFixed(1)}px,0) scale(${(1 + world.p * 0.06 * L.depth).toFixed(4)})`;
        }
        if (path) path.style.fill = `rgb(${rgbTriplet(mixRGB(f.mountain, f.haze, L.haze))})`;
      });

      if (ocean.current) ocean.current.style.opacity = String(clamp(f.oceanO));
      if (shine.current) shine.current.style.opacity = String(clamp(f.sunI * 0.9));
      if (dim.current) dim.current.style.opacity = String(clamp(f.dim));
      if (shaft.current) shaft.current.style.opacity = String(clamp((f.dim - 0.2) / 0.25) * 0.5);

      if (flash.current) flash.current.style.opacity = String(world.flash * flashMax);

      // camera shake (whole sky only — text stays readable)
      if (world.shake > 0 && !reduced) {
        const k = world.shake * 7;
        s.transform = `translate3d(${((Math.random() - 0.5) * k).toFixed(1)}px,${((Math.random() - 0.5) * k).toFixed(1)}px,0)`;
        lastBeat = 1;
      } else if (lastBeat) {
        s.transform = '';
        lastBeat = 0;
      }
    };

    update();
    gsap.ticker.add(update);
    return () => {
      gsap.ticker.remove(update);
    };
  }, [ready, world, tier, reduced]);

  return (
    <div ref={root} className="cin-sky" aria-hidden="true">
      <div className="cin-sky-bg" />
      <div ref={sun} className="cin-sun" />
      <div ref={flares} className="cin-flares">
        <i className="cin-flare cin-flare-1" />
        <i className="cin-flare cin-flare-2" />
        <i className="cin-flare cin-flare-3" />
      </div>

      <div ref={clouds} className="cin-clouds">
        {clouds_.map((c, i) => (
          <i
            key={i}
            className="cin-cloud"
            style={{
              top: `${c.top}%`,
              width: `${c.w}vw`,
              height: `${c.h}vh`,
              animationDuration: `${c.dur}s`,
              animationDelay: `${c.delay}s`,
              ['--co' as string]: c.o,
            }}
          />
        ))}
      </div>

      <div ref={mtn} className="cin-mtn">
        {LAYERS.map((L, i) => (
          <div key={i} ref={(el) => { layerEls.current[i] = el; }} className="cin-mtn-layer">
            <svg viewBox="0 0 1600 600" preserveAspectRatio="xMidYMax slice" focusable="false">
              <path ref={(el) => { pathEls.current[i] = el; }} d={L.d} />
            </svg>
          </div>
        ))}
      </div>

      <div ref={ocean} className="cin-ocean">
        <div ref={shine} className="cin-ocean-shine" />
      </div>

      <div ref={shaft} className="cin-shaft" />
      <div ref={dim} className="cin-dim" />
      <div className="cin-vignette" />
      <div className="cin-grain" />
      <div ref={flash} className="cin-flash" />
    </div>
  );
}
