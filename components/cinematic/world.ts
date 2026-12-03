/**
 * The "world": one mutable state object that every layer (sky, mountains, ocean, rain, stars, audio)
 * reads each frame. Scroll position -> interpolated palette -> visuals. Framework-free and testable.
 */
export type SceneId = 'awakening' | 'journey' | 'storm' | 'creations' | 'escape' | 'horizon';
export const SCENE_ORDER: SceneId[] = ['awakening', 'journey', 'storm', 'creations', 'escape', 'horizon'];

export type RGB = [number, number, number];

export interface Palette {
  top: RGB;
  mid: RGB;
  bottom: RGB;
  haze: RGB;
  mountain: RGB;
  cloud: RGB;
  sun: RGB;
  sunI: number; // sun intensity 0..1
  sunY: number; // sun centre, fraction of viewport height from top
  cloudO: number;
  mountainO: number;
  oceanO: number;
  rain: number;
  stars: number;
  dim: number; // darkness overlay (studio / intro)
}

const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];

interface PaletteSpec {
  top: string; mid: string; bottom: string; haze: string; mountain: string; cloud: string; sun: string;
  sunI: number; sunY: number; cloudO: number; mountainO: number; oceanO: number; rain: number; stars: number; dim: number;
}

const make = (s: PaletteSpec): Palette => ({
  top: hex(s.top), mid: hex(s.mid), bottom: hex(s.bottom), haze: hex(s.haze),
  mountain: hex(s.mountain), cloud: hex(s.cloud), sun: hex(s.sun),
  sunI: s.sunI, sunY: s.sunY, cloudO: s.cloudO, mountainO: s.mountainO, oceanO: s.oceanO,
  rain: s.rain, stars: s.stars, dim: s.dim,
});

/** Tweak these to re-grade the whole film. */
export const PALETTES: Record<SceneId, Palette> = {
  // golden sunrise over mountains
  awakening: make({ top: '#0a0f2c', mid: '#5b3f73', bottom: '#f2a65a', haze: '#f6c386', mountain: '#1d2a3a', cloud: '#f5c9a0', sun: '#ffd28a', sunI: 1, sunY: 0.58, cloudO: 0.55, mountainO: 1, oceanO: 0, rain: 0, stars: 0.3, dim: 0 }),
  // green mountains, daylight
  journey: make({ top: '#2f6fb5', mid: '#79b9e6', bottom: '#dbeef5', haze: '#cfe6ee', mountain: '#2e5a3a', cloud: '#ffffff', sun: '#fff1c4', sunI: 0.55, sunY: 0.22, cloudO: 0.75, mountainO: 1, oceanO: 0, rain: 0, stars: 0, dim: 0 }),
  // heavy rain + lightning
  storm: make({ top: '#04070c', mid: '#121a25', bottom: '#26303d', haze: '#2a3542', mountain: '#0b1117', cloud: '#1b2330', sun: '#000000', sunI: 0, sunY: 0.3, cloudO: 0.95, mountainO: 1, oceanO: 0, rain: 1, stars: 0, dim: 0.15 }),
  // dark studio, warm natural light
  creations: make({ top: '#050609', mid: '#0a0c12', bottom: '#14120f', haze: '#1a1713', mountain: '#0b0d12', cloud: '#10131a', sun: '#ffb878', sunI: 0.12, sunY: 0.9, cloudO: 0.25, mountainO: 0.25, oceanO: 0, rain: 0, stars: 0, dim: 0.45 }),
  // golden sunset over the ocean
  escape: make({ top: '#1c1b4d', mid: '#c9553f', bottom: '#f9b45c', haze: '#f6a45a', mountain: '#2b1d30', cloud: '#f7a96b', sun: '#ffd089', sunI: 1, sunY: 0.6, cloudO: 0.7, mountainO: 0, oceanO: 1, rain: 0, stars: 0.15, dim: 0 }),
  // peaceful night, stars, mountains
  horizon: make({ top: '#01020a', mid: '#0a1230', bottom: '#2a1f5c', haze: '#232a5e', mountain: '#05070f', cloud: '#1a2147', sun: '#000000', sunI: 0, sunY: 1, cloudO: 0.25, mountainO: 1, oceanO: 0, rain: 0, stars: 1, dim: 0 }),
};

const COLOR_KEYS = ['top', 'mid', 'bottom', 'haze', 'mountain', 'cloud', 'sun'] as const;
const NUM_KEYS = ['sunI', 'sunY', 'cloudO', 'mountainO', 'oceanO', 'rain', 'stars', 'dim'] as const;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
const smooth = (t: number): number => t * t * (3 - 2 * t);

export const mixRGB = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const rgbTriplet = (c: RGB): string => `${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])}`;
export const rgbString = (c: RGB, a = 1): string => `rgba(${rgbTriplet(c)},${a})`;

export function clonePalette(p: Palette): Palette {
  return {
    ...p,
    top: [...p.top], mid: [...p.mid], bottom: [...p.bottom], haze: [...p.haze],
    mountain: [...p.mountain], cloud: [...p.cloud], sun: [...p.sun],
  };
}

export function mixPalette(a: Palette, b: Palette, t: number, out: Palette): Palette {
  for (const k of COLOR_KEYS) out[k] = mixRGB(a[k], b[k], t);
  for (const k of NUM_KEYS) out[k] = lerp(a[k], b[k], t);
  return out;
}

export interface Stop {
  pos: number; // scrollY in px
  id: SceneId;
}

export interface SceneRect {
  id: SceneId;
  top: number; // absolute document top
  height: number;
}

export class World {
  /** scroll position (px) and overall progress 0..1 */
  y = 0;
  max = 1;
  p = 0;
  /** scroll velocity (Lenis units) */
  vel = 0;
  /** 0 -> 1 during the opening reveal */
  intro = 1;
  introPlayed = false;
  /** true once the loader has finished (or was skipped) and the hero may play */
  loaded = false;
  /** repeat visit in this session: the hero plays a shortened intro */
  fast = false;
  /** transient effects */
  flash = 0;
  shake = 0;
  beat = 0;
  /** reduced motion: no flashes, no shake */
  calm = false;
  scene: SceneId = 'awakening';
  stops: Stop[] = [];
  frame: Palette = clonePalette(PALETTES.awakening);

  /** AMV-style impact: white flash + camera shake. */
  strike(power = 1): void {
    if (this.calm) return;
    this.flash = Math.max(this.flash, power);
    this.shake = Math.max(this.shake, power);
  }

  /**
   * Each scene holds its own palette through the middle of its section and
   * cross-fades during the overlap, so long scenes (projects) stay "in the studio"
   * for as long as they last.
   */
  setStops(rects: SceneRect[], vh: number, max: number): void {
    this.max = Math.max(1, max);
    const stops: Stop[] = [];
    rects.forEach((r, i) => {
      const a = i === 0 ? 0 : r.top + r.height * 0.25 - vh * 0.5;
      const b = i === rects.length - 1 ? this.max : r.top + r.height * 0.75 - vh * 0.5;
      stops.push({ pos: Math.max(0, a), id: r.id }, { pos: Math.max(0, b), id: r.id });
    });
    for (let i = 1; i < stops.length; i++) {
      if (stops[i].pos <= stops[i - 1].pos) stops[i].pos = stops[i - 1].pos + 1;
    }
    this.stops = stops;
  }

  update(dt: number): void {
    this.p = clamp(this.y / this.max);
    const s = this.stops;
    const out = this.frame;
    if (s.length === 0) {
      mixPalette(PALETTES.awakening, PALETTES.awakening, 0, out);
    } else if (this.y <= s[0].pos) {
      mixPalette(PALETTES[s[0].id], PALETTES[s[0].id], 0, out);
      this.scene = s[0].id;
    } else if (this.y >= s[s.length - 1].pos) {
      const last = s[s.length - 1].id;
      mixPalette(PALETTES[last], PALETTES[last], 0, out);
      this.scene = last;
    } else {
      let i = 0;
      while (i < s.length - 2 && this.y > s[i + 1].pos) i++;
      const t = smooth(clamp((this.y - s[i].pos) / (s[i + 1].pos - s[i].pos)));
      mixPalette(PALETTES[s[i].id], PALETTES[s[i + 1].id], t, out);
      this.scene = t < 0.5 ? s[i].id : s[i + 1].id;
    }

    // opening reveal: darkness lifts and the sun climbs
    const intro = this.intro;
    if (intro < 1) {
      out.dim = 1 - (1 - out.dim) * intro;
      out.sunI *= intro;
      out.sunY += (1 - intro) * 0.28;
    }

    this.flash = this.flash < 0.01 ? 0 : this.flash * Math.exp(-dt * 9);
    this.shake = this.shake < 0.01 ? 0 : this.shake * Math.exp(-dt * 7);
    this.beat = this.beat < 0.01 ? 0 : this.beat * Math.exp(-dt * 3.2);
  }
}
