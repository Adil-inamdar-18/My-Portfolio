import gsap from 'gsap';

/**
 * Glass-break effect used by the opening loader.
 *
 * The loader's dark curtain is replaced by a pane of "glass" built from ~100 shards laid out like a real
 * impact fracture (rings radiating from the point of impact, jittered so no two shards look alike).
 *
 *   createGlass()  -> builds the shards (DOM only, nothing moves yet)
 *   addCrack()     -> impact flash + screen shake + hairline cracks spreading outward from the impact
 *   addBurst()     -> shards blow outward, tumble in 3D and fall away, revealing the page
 *
 * Framework-free: the only dependency is gsap. Nothing here touches React state.
 */

interface Pt {
  x: number;
  y: number;
}

interface Shard {
  el: HTMLDivElement;
  cx: number; // centroid (viewport px)
  cy: number;
  dist: number; // distance from impact point
}

export interface Glass {
  layer: HTMLDivElement;
  flash: HTMLDivElement;
  shards: Shard[];
  far: number; // distance from impact to the farthest corner
  w: number;
  h: number;
  ix: number;
  iy: number;
  destroy: () => void;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

const MIDNIGHT = 'rgb(3,4,10)';
const RIM = '214,232,255'; // icy edge highlight

/* ---------- geometry helpers ---------- */

function clipEdge(poly: Pt[], inside: (p: Pt) => boolean, cut: (a: Pt, b: Pt) => Pt): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const ia = inside(a);
    const ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) out.push(cut(a, b));
  }
  return out;
}

/** Sutherland–Hodgman clip of a polygon against the viewport rectangle. */
function clipToRect(poly: Pt[], w: number, h: number): Pt[] {
  let p = poly;
  const steps: Array<[(q: Pt) => boolean, (a: Pt, b: Pt) => Pt]> = [
    [(q) => q.x >= 0, (a, b) => ({ x: 0, y: a.y + ((b.y - a.y) * (0 - a.x)) / (b.x - a.x) })],
    [(q) => q.x <= w, (a, b) => ({ x: w, y: a.y + ((b.y - a.y) * (w - a.x)) / (b.x - a.x) })],
    [(q) => q.y >= 0, (a, b) => ({ x: a.x + ((b.x - a.x) * (0 - a.y)) / (b.y - a.y), y: 0 })],
    [(q) => q.y <= h, (a, b) => ({ x: a.x + ((b.x - a.x) * (h - a.y)) / (b.y - a.y), y: h })],
  ];
  for (const [inside, cut] of steps) {
    if (p.length < 3) return [];
    p = clipEdge(p, inside, cut);
  }
  return p.length >= 3 ? p : [];
}

function area(p: Pt[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
}

const polygonCss = (p: Pt[]) => `polygon(${p.map((q) => `${q.x.toFixed(1)}px ${q.y.toFixed(1)}px`).join(',')})`;

function setClip(el: HTMLElement, value: string) {
  el.style.clipPath = value;
  el.style.setProperty('-webkit-clip-path', value);
}

/* ---------- build ---------- */

export function createGlass(host: HTMLElement, before: Element | null, w: number, h: number): Glass {
  const small = w < 700;
  const M = small ? 12 : 18; // spokes
  const radii = small ? [0, 0.07, 0.16, 0.3, 0.5, 0.78] : [0, 0.055, 0.12, 0.21, 0.34, 0.52, 0.76];
  const K = radii.length; // ring index K is the outermost (beyond the screen corners)

  // impact point: just above centre, where the light ray / initials sit
  const ix = w * 0.5;
  const iy = h * 0.5;
  const far = Math.hypot(Math.max(ix, w - ix), Math.max(iy, h - iy));
  const ringR = [...radii.map((r) => r * far), far * 1.2];

  // shared jittered vertex grid, so neighbouring shards meet exactly
  const step = (Math.PI * 2) / M;
  const colAngle = Array.from({ length: M }, (_, j) => j * step + rnd(-0.32, 0.32) * step);
  const V: Pt[][] = ringR.map((r, k) =>
    colAngle.map((a) => {
      if (k === 0) return { x: ix, y: iy };
      const outer = k === ringR.length - 1;
      const rr = outer ? r : r * (1 + rnd(-0.1, 0.1));
      const aa = a + (outer ? 0 : rnd(-0.18, 0.18) * step);
      return { x: ix + Math.cos(aa) * rr, y: iy + Math.sin(aa) * rr };
    }),
  );

  const layer = document.createElement('div');
  layer.className = 'cin-glass';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.perspectiveOrigin = `${ix}px ${iy}px`;

  const flash = document.createElement('div');
  flash.className = 'cin-glass-flash';
  flash.style.left = `${ix}px`;
  flash.style.top = `${iy}px`;

  const shards: Shard[] = [];
  const frag = document.createDocumentFragment();

  for (let k = 0; k < ringR.length - 1; k++) {
    for (let j = 0; j < M; j++) {
      const j2 = (j + 1) % M;
      const raw = [V[k][j], V[k][j2], V[k + 1][j2], V[k + 1][j]];
      // ring 0 collapses to a point -> triangle
      const pts = raw.filter((p, i) => i === 0 || Math.hypot(p.x - raw[i - 1].x, p.y - raw[i - 1].y) > 0.01);
      const poly = clipToRect(pts, w, h);
      if (poly.length < 3 || area(poly) < 30) continue;

      const minX = Math.floor(Math.min(...poly.map((p) => p.x)));
      const minY = Math.floor(Math.min(...poly.map((p) => p.y)));
      const maxX = Math.ceil(Math.max(...poly.map((p) => p.x)));
      const maxY = Math.ceil(Math.max(...poly.map((p) => p.y)));
      const local = poly.map((p) => ({ x: p.x - minX, y: p.y - minY }));
      const lcx = local.reduce((s, p) => s + p.x, 0) / local.length;
      const lcy = local.reduce((s, p) => s + p.y, 0) / local.length;

      // inset copy of the polygon -> the gap between the two layers is the glowing crack line
      const inset = local.map((p) => {
        const dx = lcx - p.x;
        const dy = lcy - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const m = Math.min(1.1, d * 0.35);
        return { x: p.x + (dx / d) * m, y: p.y + (dy / d) * m };
      });

      const el = document.createElement('div');
      el.className = 'cin-shard';
      el.style.left = `${minX}px`;
      el.style.top = `${minY}px`;
      el.style.width = `${maxX - minX}px`;
      el.style.height = `${maxY - minY}px`;
      el.style.transformOrigin = `${lcx}px ${lcy}px`;
      el.style.backgroundColor = MIDNIGHT;
      setClip(el, polygonCss(local));

      const face = document.createElement('div');
      face.className = 'cin-shard-face';
      face.style.backgroundColor = MIDNIGHT;
      setClip(face, polygonCss(inset));
      // glassy sheen: invisible until the impact, so the pane looks like a plain dark curtain at first
      const sheen = document.createElement('div');
      sheen.className = 'cin-shard-sheen';
      sheen.style.background = `linear-gradient(${Math.round(rnd(0, 360))}deg, rgba(255,255,255,${rnd(0.05, 0.11).toFixed(3)}), rgba(255,255,255,0) 55%, rgba(150,200,255,${rnd(0.03, 0.08).toFixed(3)}))`;
      face.appendChild(sheen);
      el.appendChild(face);
      frag.appendChild(el);

      const cx = minX + lcx;
      const cy = minY + lcy;
      shards.push({ el, cx, cy, dist: Math.hypot(cx - ix, cy - iy) });
    }
  }

  layer.appendChild(frag);
  layer.appendChild(flash);
  host.insertBefore(layer, before);

  return { layer, flash, shards, far, w, h, ix, iy, destroy: () => layer.remove() };
}

/* ---------- animation ---------- */

/** Impact: flash, shake and cracks racing outward from the impact point. Adds to `tl` at time `t`. */
export function addCrack(tl: gsap.core.Timeline, g: Glass, t: number, shakeTarget: Element): void {
  tl.fromTo(g.flash, { opacity: 0, scale: 0.15 }, { opacity: 1, scale: 1, duration: 0.14, ease: 'power2.out' }, t).to(
    g.flash,
    { opacity: 0, duration: 0.55, ease: 'power2.in' },
    t + 0.14,
  );

  tl.to(
    shakeTarget,
    {
      keyframes: [
        { x: -7, y: 4, duration: 0.04 },
        { x: 6, y: -5, duration: 0.04 },
        { x: -4, y: 3, duration: 0.05 },
        { x: 3, y: -2, duration: 0.05 },
        { x: 0, y: 0, duration: 0.07 },
      ],
      ease: 'none',
    },
    t,
  );

  for (const s of g.shards) {
    const at = t + 0.02 + (s.dist / g.far) * 0.55 + rnd(0, 0.06);
    tl.fromTo(
      s.el,
      { backgroundColor: MIDNIGHT },
      { backgroundColor: `rgba(${RIM},${rnd(0.4, 0.9).toFixed(2)})`, duration: 0.12, ease: 'none' },
      at,
    );
    const sheen = s.el.querySelector('.cin-shard-sheen');
    if (sheen) tl.to(sheen, { opacity: 1, duration: 0.2, ease: 'none' }, at);
  }
}

/** Shatter: shards fly out from the impact, tumble in 3D and fall away. Adds to `tl` at time `t`. */
export function addBurst(tl: gsap.core.Timeline, g: Glass, t: number): void {
  const span = Math.max(g.w, g.h);
  for (const s of g.shards) {
    const d = s.dist || 1;
    const nx = (s.cx - g.ix) / d;
    const ny = (s.cy - g.iy) / d;
    const near = 1.2 - 0.8 * Math.min(1, s.dist / g.far); // shards close to the impact are thrown hardest
    const push = rnd(0.12, 0.34) * span * near;

    const delay = t + (s.dist / g.far) * 0.32 + rnd(0, 0.12);
    const dur = rnd(1.15, 1.85);
    const x = nx * push + rnd(-30, 30);
    const up = ny * push * 0.55;
    const fall = g.h * rnd(0.7, 1.25);

    tl.to(s.el, { x, duration: dur, ease: 'power1.out' }, delay)
      .to(s.el, { y: up, duration: dur * 0.3, ease: 'power1.out' }, delay)
      .to(s.el, { y: up + fall, duration: dur * 0.7, ease: 'power2.in' }, delay + dur * 0.3)
      .to(
        s.el,
        { rotation: rnd(-200, 200), rotationX: rnd(-320, 320), rotationY: rnd(-320, 320), duration: dur, ease: 'none' },
        delay,
      )
      .to(s.el, { opacity: 0, duration: dur * 0.3, ease: 'power1.in' }, delay + dur * 0.7);
  }
}