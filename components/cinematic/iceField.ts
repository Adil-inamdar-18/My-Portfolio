/**
 * iceField — a dependency-free "frozen fly-through" renderer for Chapter 05 (Escape).
 *
 * Inspired by the immersive, scroll-driven ice world feel of igloo.inc, but written from scratch with the
 * 2D canvas (no three.js / WebGL needed, so no new npm packages and it stays light on mobile):
 *   - a real perspective projection: the camera moves forward along Z as you scroll
 *   - snow + glowing ice dust that stream past (turn into speed streaks when you scroll fast)
 *   - tumbling crystal shards that drift by on both sides of the tunnel
 *   - drifting fog banks, and a glowing portal at the end of the tunnel that brightens with progress
 *   - cursor interaction: parallax camera, particles pushed away + dragged along, a glowing cursor trail
 *   - burst(): a ring + sparkle explosion (used when a glass card reaches focus)
 *
 * Framework-free: the React scene owns the clock and calls frame() once per tick.
 */

export interface IceCamera {
  /** camera position along Z (world units) */
  z: number;
  /** camera speed in world units / second (signed) */
  speed: number;
  /** overall chapter progress 0..1 (drives the portal glow) */
  progress: number;
}

export interface IcePointer {
  /** pointer position in CSS px, relative to the canvas */
  x: number;
  y: number;
  /** smoothed, normalised pointer position (-1..1) used for camera parallax */
  nx: number;
  ny: number;
  /** pointer velocity in px / second */
  vx: number;
  vy: number;
  active: boolean;
}

export interface IceFieldOptions {
  flakes: number;
  shards: number;
  dprCap: number;
  /** sparkles per burst */
  bursts: number;
}

export interface IceField {
  resize(): void;
  frame(dt: number, cam: IceCamera, pointer: IcePointer): void;
  burst(x: number, y: number): void;
  destroy(): void;
}

const TAU = Math.PI * 2;
const RANGE = 1700; // depth of the tunnel; everything wraps inside it
const NEAR = 60;
const AREA = 1150; // half-size of the world cross-section

const mod = (v: number, m: number) => ((v % m) + m) % m;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sprite(size: number, stops: Array<[number, string]>): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    stops.forEach(([o, col]) => gr.addColorStop(o, col));
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
  }
  return c;
}

interface Flake {
  x: number; y: number; z: number;
  r: number; fall: number; sway: number; ph: number; a: number; cyan: boolean;
}
interface Shard {
  x: number; y: number; z: number;
  h: number; w: number; rot: number; spin: number; ph: number; tumble: number;
}
interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; cyan: boolean }
interface Ring { x: number; y: number; life: number }
interface Trail { x: number; y: number; life: number }

export function createIceField(canvas: HTMLCanvasElement, opts: IceFieldOptions): IceField {
  const ctx = canvas.getContext('2d');
  const rand = rng(20261204);

  const dotWhite = sprite(64, [
    [0, 'rgba(255,255,255,1)'],
    [0.25, 'rgba(225,245,255,0.85)'],
    [0.6, 'rgba(150,215,255,0.18)'],
    [1, 'rgba(120,200,255,0)'],
  ]);
  const dotCyan = sprite(64, [
    [0, 'rgba(210,248,255,1)'],
    [0.3, 'rgba(110,220,255,0.7)'],
    [1, 'rgba(40,160,255,0)'],
  ]);
  const fog = sprite(256, [
    [0, 'rgba(120,200,255,0.55)'],
    [0.5, 'rgba(60,140,210,0.18)'],
    [1, 'rgba(30,90,170,0)'],
  ]);
  const portal = sprite(256, [
    [0, 'rgba(235,250,255,1)'],
    [0.18, 'rgba(160,225,255,0.55)'],
    [0.5, 'rgba(60,150,230,0.16)'],
    [1, 'rgba(20,80,180,0)'],
  ]);

  const flakes: Flake[] = Array.from({ length: opts.flakes }, () => ({
    x: (rand() * 2 - 1) * AREA,
    y: (rand() * 2 - 1) * AREA,
    z: rand() * RANGE,
    r: 1.1 + rand() * 2.6,
    fall: 22 + rand() * 46,
    sway: 0.4 + rand() * 1.1,
    ph: rand() * TAU,
    a: 0.45 + rand() * 0.55,
    cyan: rand() < 0.28,
  }));

  const shards: Shard[] = Array.from({ length: opts.shards }, () => {
    const side = rand() < 0.5 ? -1 : 1;
    const centre = rand() < 0.18; // a few crystals hang far down the tunnel
    const h = 150 + rand() * 300;
    return {
      x: centre ? (rand() * 2 - 1) * 260 : side * (330 + rand() * 820),
      y: (rand() * 2 - 1) * 760,
      z: rand() * RANGE,
      h,
      w: h * (0.28 + rand() * 0.16),
      rot: (rand() * 2 - 1) * 0.7,
      spin: (rand() * 2 - 1) * 0.12,
      ph: rand() * TAU,
      tumble: 0.18 + rand() * 0.45,
    };
  });

  const sparks: Spark[] = [];
  const rings: Ring[] = [];
  const trail: Trail[] = [];

  let W = 1;
  let H = 1;
  let dpr = 1;
  let bg: CanvasGradient | null = null;
  let t = 0;
  let lastTx = -999;
  let lastTy = -999;

  function resize() {
    if (!ctx) return;
    W = Math.max(1, canvas.clientWidth);
    H = Math.max(1, canvas.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, opts.dprCap);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#020611');
    g.addColorStop(0.5, '#06142a');
    g.addColorStop(1, '#0b2a44');
    bg = g;
  }

  function burst(x: number, y: number) {
    rings.push({ x, y, life: 0 });
    for (let i = 0; i < opts.bursts; i++) {
      const a = rand() * TAU;
      const sp = 60 + rand() * 360;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 20,
        life: 0,
        max: 0.9 + rand() * 0.9,
        size: 8 + rand() * 26,
        cyan: rand() < 0.5,
      });
    }
    if (sparks.length > 400) sparks.splice(0, sparks.length - 400);
  }

  function frame(dt: number, cam: IceCamera, pointer: IcePointer) {
    if (!ctx || !bg) return;
    t += dt;
    const f = H * 0.95;
    const camX = pointer.nx * 110;
    const camY = pointer.ny * 70;
    const cx = W / 2;
    const cy = H / 2;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // everything below is light, so it is added on top of the dark gradient
    ctx.globalCompositeOperation = 'lighter';

    // ---- fog banks ----
    const big = Math.max(W, H);
    for (let i = 0; i < 4; i++) {
      const size = big * (0.75 + i * 0.22);
      const fx = W * (0.15 + i * 0.28) + Math.sin(t * 0.07 + i * 2.1) * W * 0.12 - pointer.nx * 22 * (i + 1);
      const fy = H * (0.28 + ((i * 0.23) % 0.5)) + Math.cos(t * 0.06 + i * 1.3) * H * 0.08 - pointer.ny * 14 * (i + 1);
      ctx.globalAlpha = 0.17 - i * 0.025;
      ctx.drawImage(fog, fx - size / 2, fy - size / 2, size, size);
    }

    // ---- portal at the end of the tunnel (grows with progress) ----
    const p = clamp(cam.progress, 0, 1);
    const pr = big * (0.32 + 0.7 * p * p);
    ctx.globalAlpha = clamp(0.2 + 0.7 * Math.pow(p, 2.2) + Math.sin(t * 1.3) * 0.02, 0, 1);
    ctx.drawImage(portal, cx - camX * 0.15 - pr / 2, cy - camY * 0.15 - H * 0.02 - pr / 2, pr, pr);

    // ---- crystal shards ----
    for (const sh of shards) {
      sh.z += 10 * dt;
      const zr = mod(sh.z - cam.z, RANGE);
      if (zr < NEAR * 2) continue;
      const k = f / zr;
      const sx = cx + (sh.x - camX) * k;
      const sy = cy + (sh.y - camY) * k;
      const hp = sh.h * k;
      if (sx < -hp || sx > W + hp || sy < -hp || sy > H + hp) continue;
      const a = smooth(160, 560, zr) * Math.pow(1 - zr / RANGE, 1.05) * 0.95;
      if (a < 0.01) continue;
      const ang = sh.ph + t * sh.tumble;
      const cosA = Math.cos(ang);
      const sq = Math.max(0.24, Math.abs(cosA));
      const wp = sh.w * k * sq;
      const facing = cosA > 0 ? 1 : -1;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sh.rot + t * sh.spin);

      ctx.globalAlpha = a * 0.2;
      ctx.drawImage(dotCyan, -hp * 0.9, -hp * 0.9, hp * 1.8, hp * 1.8);

      ctx.globalAlpha = 1;
      // left facet
      ctx.beginPath();
      ctx.moveTo(0, -hp / 2);
      ctx.lineTo(-wp / 2, -hp * 0.28);
      ctx.lineTo(-wp / 2, hp * 0.28);
      ctx.lineTo(0, hp / 2);
      ctx.closePath();
      ctx.fillStyle = `rgba(110,195,255,${(a * (facing > 0 ? 0.14 : 0.3)).toFixed(3)})`;
      ctx.fill();
      // right facet
      ctx.beginPath();
      ctx.moveTo(0, -hp / 2);
      ctx.lineTo(wp / 2, -hp * 0.28);
      ctx.lineTo(wp / 2, hp * 0.28);
      ctx.lineTo(0, hp / 2);
      ctx.closePath();
      ctx.fillStyle = `rgba(205,242,255,${(a * (facing > 0 ? 0.3 : 0.14)).toFixed(3)})`;
      ctx.fill();
      // glowing outline + centre ridge
      ctx.beginPath();
      ctx.moveTo(0, -hp / 2);
      ctx.lineTo(wp / 2, -hp * 0.28);
      ctx.lineTo(wp / 2, hp * 0.28);
      ctx.lineTo(0, hp / 2);
      ctx.lineTo(-wp / 2, hp * 0.28);
      ctx.lineTo(-wp / 2, -hp * 0.28);
      ctx.closePath();
      ctx.lineWidth = Math.max(0.7, k * 2.4);
      ctx.strokeStyle = `rgba(190,238,255,${(a * 0.85).toFixed(3)})`;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -hp / 2);
      ctx.lineTo(0, hp / 2);
      ctx.lineWidth = Math.max(0.5, k * 1.1);
      ctx.strokeStyle = `rgba(230,250,255,${(a * 0.45).toFixed(3)})`;
      ctx.stroke();
      ctx.restore();
    }

    // ---- snow / ice dust ----
    const streak = cam.speed * 0.06; // world units a flake travelled "just now"
    const useStreaks = Math.abs(streak) > 14;
    const R = Math.min(190, Math.max(120, W * 0.14)); // cursor influence radius (px)
    const R2 = R * R;
    ctx.lineCap = 'round';
    for (const s of flakes) {
      s.y += s.fall * dt;
      if (s.y > AREA) s.y -= AREA * 2;
      s.x += Math.sin(t * s.sway + s.ph) * 10 * dt;
      s.z += 16 * dt;
      const zr = mod(s.z - cam.z, RANGE);
      if (zr < NEAR) continue;
      const k = f / zr;
      let sx = cx + (s.x - camX) * k;
      let sy = cy + (s.y - camY) * k;
      if (sx < -50 || sx > W + 50 || sy < -50 || sy > H + 50) continue;
      let a = smooth(NEAR, NEAR + 160, zr) * Math.pow(1 - zr / RANGE, 1.3) * s.a;

      // cursor: push flakes away and drag them along with the pointer
      if (pointer.active) {
        const dx = sx - pointer.x;
        const dy = sy - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < R2 && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const fo = 1 - d / R;
          const push = fo * fo * 60;
          sx += (dx / d) * push + clamp(pointer.vx, -1800, 1800) * fo * 0.022;
          sy += (dy / d) * push + clamp(pointer.vy, -1800, 1800) * fo * 0.022;
          a = Math.min(1, a + fo * 0.5);
        }
      }
      if (a < 0.015) continue;
      const dia = Math.max(1.8, s.r * k * 5);
      ctx.globalAlpha = a;
      if (useStreaks) {
        const zp = Math.max(NEAR, zr + streak);
        const kp = f / zp;
        const px = cx + (s.x - camX) * kp;
        const py = cy + (s.y - camY) * kp;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(sx, sy);
        ctx.lineWidth = clamp(dia * 0.2, 0.8, 2.6);
        ctx.strokeStyle = s.cyan ? 'rgba(140,225,255,1)' : 'rgba(225,246,255,1)';
        ctx.stroke();
      } else {
        ctx.drawImage(s.cyan ? dotCyan : dotWhite, sx - dia / 2, sy - dia / 2, dia, dia);
      }
    }

    // ---- cursor trail ----
    if (pointer.active) {
      const mx = pointer.x - lastTx;
      const my = pointer.y - lastTy;
      if (mx * mx + my * my > 36) {
        trail.push({ x: pointer.x, y: pointer.y, life: 0 });
        lastTx = pointer.x;
        lastTy = pointer.y;
        if (trail.length > 28) trail.shift();
      }
    }
    for (let i = trail.length - 1; i >= 0; i--) {
      const tr = trail[i];
      tr.life += dt;
      const u = 1 - tr.life / 0.8;
      if (u <= 0) {
        trail.splice(i, 1);
        continue;
      }
      const size = 20 + 70 * u;
      ctx.globalAlpha = 0.34 * u;
      ctx.drawImage(dotCyan, tr.x - size / 2, tr.y - size / 2, size, size);
    }

    // ---- bursts (sparkles + shock ring) ----
    const drag = Math.exp(-2.6 * dt);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life += dt;
      const u = 1 - sp.life / sp.max;
      if (u <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      sp.vx *= drag;
      sp.vy *= drag;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      const size = sp.size * (0.5 + u * 0.5);
      ctx.globalAlpha = Math.pow(u, 1.6);
      ctx.drawImage(sp.cyan ? dotCyan : dotWhite, sp.x - size / 2, sp.y - size / 2, size, size);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.life += dt;
      const u = rg.life / 0.9;
      if (u >= 1) {
        rings.splice(i, 1);
        continue;
      }
      const e = 1 - Math.pow(1 - u, 3);
      ctx.globalAlpha = (1 - u) * 0.6;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, 20 + e * 280, 0, TAU);
      ctx.lineWidth = 0.6 + (1 - u) * 2;
      ctx.strokeStyle = 'rgba(190,240,255,1)';
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  resize();

  return {
    resize,
    frame,
    burst,
    destroy() {
      flakes.length = 0;
      shards.length = 0;
      sparks.length = 0;
      rings.length = 0;
      trail.length = 0;
    },
  };
}