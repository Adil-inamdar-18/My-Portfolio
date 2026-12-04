/**
 * iceField (Igloo Edition) â€” WebGL2 3D + GLSL post-processing + 3D-to-2D HUD projection engine
 * for Chapter 05 (Escape â€” Experience & Achievements), modeled after https://www.igloo.inc/.
 *
 * Visual architecture:
 *   1. Cool glacial slate-grey atmosphere with procedural FBM mist & dotted coordinate grid.
 *   2. Intro stage (0.00 -> 0.16): 3D faceted Igloo dome of floating blocks with glowing inner core,
 *      snowy mountain ridge, and dynamic constellation lines + vertex numbers.
 *   3. Showcase stage (0.16 -> 0.84): N craggy, refractive 3D ice monoliths rising from the mist into
 *      center focus with rotating 3D wireframe bounding cages, '+' vertex markers, cursor parallax,
 *      and exact 3D->2D projected anchor points for technical HUD callout lines.
 *   4. Outro stage (0.84 -> 1.00): Concentric segmented stone/ice arc rings spinning up into a glowing
 *      rotational vortex portal that melts into Chapter 06.
 *   5. Full-screen FBO post-processing pass: scroll/transition-driven RGB chromatic aberration,
 *      pixel-block glitch dispersion, rotational radial motion blur, film grain, and vignette.
 */

export interface IceCamera {
  /** Normalized chapter scroll progress 0..1 */
  progress: number;
  /** Scroll velocity (signed) used to drive chromatic aberration & glitch intensity */
  speed: number;
  /** Number of portfolio monoliths (experiences + achievements) */
  count: number;
}

export interface IcePointer {
  x: number;
  y: number;
  /** Smoothed normalized pointer (-1..1) */
  nx: number;
  ny: number;
  active: boolean;
}

export interface MonolithProjection {
  /** Monolith index 0..N-1 */
  index: number;
  /** Focus weight 0..1 (1 when centered) */
  focus: number;
  /** Visibility 0..1 */
  alpha: number;
  /** Hovered state from 3D screen-space hit test */
  hovered: boolean;
  /** Screen-space center (CSS px) */
  cx: number;
  cy: number;
  /** Approximate hit radius (CSS px) */
  radius: number;
  /** Top-left wireframe anchor for title/org callout */
  tl: { x: number; y: number };
  /** Upper-right anchor for live TEMP telemetry */
  tr: { x: number; y: number };
  /** Bottom-right anchor for D / CLICK TO EXPLORE */
  br: { x: number; y: number };
}

export interface IceFrameState {
  /** Current stage: 'igloo' | 'monolith' | 'rings' */
  stage: 'igloo' | 'monolith' | 'rings';
  /** Closest monolith index */
  activeIndex: number;
  /** Focus strength of the active monolith 0..1 */
  activeFocus: number;
  /** Intro fade 1..0 */
  introAlpha: number;
  /** Rings vortex progress 0..1 */
  ringAlpha: number;
  /** Active glitch/transition amount 0..1 */
  glitch: number;
  /** Projections for all monoliths */
  monoliths: MonolithProjection[];
  /** Live telemetry temperature values */
  tempA: string;
  tempB: string;
  /** Whether WebGL2 is active (false = 2D graceful fallback) */
  webgl: boolean;
}

export interface IceFieldOptions {
  dprCap: number;
  detail: 'high' | 'medium' | 'low';
  count: number;
  kinds: Array<'Experience' | 'Achievement'>;
}

export interface IceField {
  resize(): void;
  frame(dt: number, cam: IceCamera, pointer: IcePointer, inspectedIndex: number | null): IceFrameState;
  destroy(): void;
}

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ---------------- Deterministic PRNG & 3D Value Noise ----------------
function mulberry32(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash3(ix: number, iy: number, iz: number, seed: number): number {
  let n = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + seed * 1597334677) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function noise3(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const n000 = hash3(ix, iy, iz, seed);
  const n100 = hash3(ix + 1, iy, iz, seed);
  const n010 = hash3(ix, iy + 1, iz, seed);
  const n110 = hash3(ix + 1, iy + 1, iz, seed);
  const n001 = hash3(ix, iy, iz + 1, seed);
  const n101 = hash3(ix + 1, iy, iz + 1, seed);
  const n011 = hash3(ix, iy + 1, iz + 1, seed);
  const n111 = hash3(ix + 1, iy + 1, iz + 1, seed);

  const nx00 = lerp(n000, n100, ux);
  const nx10 = lerp(n010, n110, ux);
  const nx01 = lerp(n001, n101, ux);
  const nx11 = lerp(n011, n111, ux);
  const nxy0 = lerp(nx00, nx10, uy);
  const nxy1 = lerp(nx01, nx11, uy);
  return lerp(nxy0, nxy1, uz) * 2 - 1;
}

function fbm3(x: number, y: number, z: number, seed: number): number {
  return (
    0.55 * noise3(x, y, z, seed) +
    0.3 * noise3(x * 2.13, y * 2.13, z * 2.13, seed + 17) +
    0.15 * noise3(x * 4.41, y * 4.41, z * 4.41, seed + 53)
  );
}

// ---------------- Column-Major Mat4 Math ----------------
type Mat4 = Float32Array;

function mat4Identity(): Mat4 {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

function mat4Mul(a: Mat4, b: Mat4, out = new Float32Array(16)): Mat4 {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4];
    const b1 = b[c * 4 + 1];
    const b2 = b[c * 4 + 2];
    const b3 = b[c * 4 + 3];
    out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function mat4Perspective(fovRad: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / Math.max(0.1, aspect);
  m[5] = f;
  m[10] = (far + near) * nf;
  m[11] = -1;
  m[14] = 2 * far * near * nf;
  return m;
}

function mat4LookAt(eye: [number, number, number], target: [number, number, number], up: [number, number, number]): Mat4 {
  let zx = eye[0] - target[0];
  let zy = eye[1] - target[1];
  let zz = eye[2] - target[2];
  let zl = Math.hypot(zx, zy, zz) || 1;
  zx /= zl; zy /= zl; zz /= zl;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  let xl = Math.hypot(xx, xy, xz) || 1;
  xx /= xl; xy /= xl; xz /= xl;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  const m = new Float32Array(16);
  m[0] = xx; m[4] = xy; m[8] = xz; m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  m[1] = yx; m[5] = yy; m[9] = yz; m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  m[2] = zx; m[6] = zy; m[10] = zz; m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  m[15] = 1;
  return m;
}

function mat4Model(tx: number, ty: number, tz: number, rx: number, ry: number, rz: number, sx = 1, sy = 1, sz = 1): Mat4 {
  const cx = Math.cos(rx), sxr = Math.sin(rx);
  const cy = Math.cos(ry), syr = Math.sin(ry);
  const cz = Math.cos(rz), szr = Math.sin(rz);

  // R = Rz * Ry * Rx
  const r00 = cy * cz;
  const r01 = sxr * syr * cz - cx * szr;
  const r02 = cx * syr * cz + sxr * szr;

  const r10 = cy * szr;
  const r11 = sxr * syr * szr + cx * cz;
  const r12 = cx * syr * szr - sxr * cz;

  const r20 = -syr;
  const r21 = sxr * cy;
  const r22 = cx * cy;

  const m = new Float32Array(16);
  m[0] = r00 * sx; m[4] = r01 * sy; m[8] = r02 * sz;  m[12] = tx;
  m[1] = r10 * sx; m[5] = r11 * sy; m[9] = r12 * sz;  m[13] = ty;
  m[2] = r20 * sx; m[6] = r21 * sy; m[10] = r22 * sz; m[14] = tz;
  m[15] = 1;
  return m;
}

function projectPoint(p: [number, number, number], mvp: Mat4, W: number, H: number): { x: number; y: number; z: number } {
  const x = mvp[0] * p[0] + mvp[4] * p[1] + mvp[8] * p[2] + mvp[12];
  const y = mvp[1] * p[0] + mvp[5] * p[1] + mvp[9] * p[2] + mvp[13];
  const z = mvp[2] * p[0] + mvp[6] * p[1] + mvp[10] * p[2] + mvp[14];
  const w = mvp[3] * p[0] + mvp[7] * p[1] + mvp[11] * p[2] + mvp[15];
  const invW = Math.abs(w) > 1e-5 ? 1 / w : 1;
  return {
    x: (x * invW * 0.5 + 0.5) * W,
    y: (0.5 - y * invW * 0.5) * H,
    z: z * invW,
  };
}

// ---------------- Procedural 3D Mesh Builders ----------------
interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  vertexCount: number;
}

function buildTriangleMeshFromIndexed(
  verts: number[],
  indices: number[],
  uvsIn?: number[],
  facetBlend = 0.68,
): MeshData {
  const vertCount = verts.length / 3;
  const smoothN = new Float32Array(verts.length);

  // Pass 1: accumulate smooth vertex normals
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i] * 3;
    const ib = indices[i + 1] * 3;
    const ic = indices[i + 2] * 3;
    const ux = verts[ib] - verts[ia];
    const uy = verts[ib + 1] - verts[ia + 1];
    const uz = verts[ib + 2] - verts[ia + 2];
    const vx = verts[ic] - verts[ia];
    const vy = verts[ic + 1] - verts[ia + 1];
    const vz = verts[ic + 2] - verts[ia + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    smoothN[ia] += nx; smoothN[ia + 1] += ny; smoothN[ia + 2] += nz;
    smoothN[ib] += nx; smoothN[ib + 1] += ny; smoothN[ib + 2] += nz;
    smoothN[ic] += nx; smoothN[ic + 1] += ny; smoothN[ic + 2] += nz;
  }
  for (let i = 0; i < vertCount; i++) {
    const k = i * 3;
    const len = Math.hypot(smoothN[k], smoothN[k + 1], smoothN[k + 2]) || 1;
    smoothN[k] /= len; smoothN[k + 1] /= len; smoothN[k + 2] /= len;
  }

  // Pass 2: expand into flat/blended triangles for crisp glacial facets
  const triVerts = indices.length;
  const positions = new Float32Array(triVerts * 3);
  const normals = new Float32Array(triVerts * 3);
  const uvs = new Float32Array(triVerts * 2);

  for (let i = 0; i < indices.length; i += 3) {
    const idx = [indices[i], indices[i + 1], indices[i + 2]];
    const ia = idx[0] * 3;
    const ib = idx[1] * 3;
    const ic = idx[2] * 3;
    const ux = verts[ib] - verts[ia];
    const uy = verts[ib + 1] - verts[ia + 1];
    const uz = verts[ib + 2] - verts[ia + 2];
    const vx = verts[ic] - verts[ia];
    const vy = verts[ic + 1] - verts[ia + 1];
    const vz = verts[ic + 2] - verts[ia + 2];
    let fnx = uy * vz - uz * vy;
    let fny = uz * vx - ux * vz;
    let fnz = ux * vy - uy * vx;
    const fl = Math.hypot(fnx, fny, fnz) || 1;
    fnx /= fl; fny /= fl; fnz /= fl;

    for (let j = 0; j < 3; j++) {
      const vi = idx[j];
      const outV = (i + j) * 3;
      const inV = vi * 3;
      positions[outV] = verts[inV];
      positions[outV + 1] = verts[inV + 1];
      positions[outV + 2] = verts[inV + 2];

      let nx = lerp(smoothN[inV], fnx, facetBlend);
      let ny = lerp(smoothN[inV + 1], fny, facetBlend);
      let nz = lerp(smoothN[inV + 2], fnz, facetBlend);
      const nl = Math.hypot(nx, ny, nz) || 1;
      normals[outV] = nx / nl;
      normals[outV + 1] = ny / nl;
      normals[outV + 2] = nz / nl;

      const outU = (i + j) * 2;
      if (uvsIn) {
        uvs[outU] = uvsIn[vi * 2];
        uvs[outU + 1] = uvsIn[vi * 2 + 1];
      } else {
        uvs[outU] = verts[inV] * 0.5 + 0.5;
        uvs[outU + 1] = verts[inV + 1] * 0.5 + 0.5;
      }
    }
  }

  return { positions, normals, uvs, vertexCount: triVerts };
}

/** Subdivided box with craggy glacial displacement â€” matches Igloo's floating ice monoliths. */
function createCraggyMonolithMesh(seed: number, segX: number, segY: number, segZ: number): MeshData {
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const sx = 1.05;
  const sy = 1.48;
  const sz = 0.72;

  const addFace = (
    uAxis: [number, number, number],
    vAxis: [number, number, number],
    normal: [number, number, number],
    nu: number,
    nv: number,
  ) => {
    const base = verts.length / 3;
    for (let j = 0; j <= nv; j++) {
      const fv = j / nv;
      const cv = fv * 2 - 1;
      for (let i = 0; i <= nu; i++) {
        const fu = i / nu;
        const cu = fu * 2 - 1;
        let px = (uAxis[0] * cu + vAxis[0] * cv + normal[0]) * sx;
        let py = (uAxis[1] * cu + vAxis[1] * cv + normal[1]) * sy;
        let pz = (uAxis[2] * cu + vAxis[2] * cv + normal[2]) * sz;

        // Taper slightly & add craggy glacial fracture displacement (stronger on edges/ridges)
        const edge = Math.max(Math.abs(cu), Math.abs(cv));
        const n1 = fbm3(px * 1.45, py * 1.3, pz * 1.45, seed);
        const n2 = fbm3(px * 3.1, py * 2.6, pz * 3.1, seed + 91);
        const crag = (0.14 + 0.24 * edge * edge) * n1 + 0.065 * n2;
        const bevel = 1 - 0.08 * Math.pow(edge, 4);

        const len = Math.hypot(px, py, pz) || 1;
        px = px * bevel + (px / len) * crag;
        py = py * bevel + (py / len) * crag * 1.15;
        pz = pz * bevel + (pz / len) * crag;

        verts.push(px, py, pz);
        uvs.push(fu, fv);
      }
    }
    const stride = nu + 1;
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = base + j * stride + i;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }
  };

  addFace([1, 0, 0], [0, 1, 0], [0, 0, 1], segX, segY);
  addFace([-1, 0, 0], [0, 1, 0], [0, 0, -1], segX, segY);
  addFace([0, 0, -1], [0, 1, 0], [1, 0, 0], segZ, segY);
  addFace([0, 0, 1], [0, 1, 0], [-1, 0, 0], segZ, segY);
  addFace([1, 0, 0], [0, 0, -1], [0, 1, 0], segX, segZ);
  addFace([1, 0, 0], [0, 0, 1], [0, -1, 0], segX, segZ);

  return buildTriangleMeshFromIndexed(verts, indices, uvs, 0.72);
}

/** Single beveled stone/ice block mesh for Igloo dome & rings. */
function createBlockMesh(w: number, h: number, d: number, seed: number): MeshData {
  const verts: number[] = [];
  const indices: number[] = [];
  const seg = 2;
  const addFace = (
    uA: [number, number, number],
    vA: [number, number, number],
    nA: [number, number, number],
  ) => {
    const base = verts.length / 3;
    for (let j = 0; j <= seg; j++) {
      const cv = (j / seg) * 2 - 1;
      for (let i = 0; i <= seg; i++) {
        const cu = (i / seg) * 2 - 1;
        let px = (uA[0] * cu + vA[0] * cv + nA[0]) * w * 0.5;
        let py = (uA[1] * cu + vA[1] * cv + nA[1]) * h * 0.5;
        let pz = (uA[2] * cu + vA[2] * cv + nA[2]) * d * 0.5;
        const edge = Math.max(Math.abs(cu), Math.abs(cv));
        const bev = 1 - 0.07 * edge * edge;
        const n = fbm3(px * 2.8, py * 2.8, pz * 2.8, seed) * 0.032;
        verts.push(px * bev + n, py * bev + n, pz * bev + n);
      }
    }
    const stride = seg + 1;
    for (let j = 0; j < seg; j++) {
      for (let i = 0; i < seg; i++) {
        const a = base + j * stride + i;
        const b = a + 1;
        const c = a + stride;
        const dIdx = c + 1;
        indices.push(a, b, dIdx, a, dIdx, c);
      }
    }
  };
  addFace([1, 0, 0], [0, 1, 0], [0, 0, 1]);
  addFace([-1, 0, 0], [0, 1, 0], [0, 0, -1]);
  addFace([0, 0, -1], [0, 1, 0], [1, 0, 0]);
  addFace([0, 0, 1], [0, 1, 0], [-1, 0, 0]);
  addFace([1, 0, 0], [0, 0, -1], [0, 1, 0]);
  addFace([1, 0, 0], [0, 0, 1], [0, -1, 0]);
  return buildTriangleMeshFromIndexed(verts, indices, undefined, 0.78);
}

/** Curved segmented torus arc for the concentric shattered rings in the Outro stage. */
function createArcSegmentMesh(
  radius: number,
  tube: number,
  arcStart: number,
  arcSpan: number,
  segArc = 10,
  segTube = 8,
  seed = 7,
): MeshData {
  const verts: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segArc; i++) {
    const u = i / segArc;
    const theta = arcStart + u * arcSpan;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    // Bevel the ends of each arc segment
    const endCap = Math.min(u, 1 - u);
    const taper = endCap < 0.08 ? 0.72 + (endCap / 0.08) * 0.28 : 1;

    for (let j = 0; j <= segTube; j++) {
      const phi = (j / segTube) * TAU;
      // Squircle cross-section (beveled square-ish stone ring like igloo.inc)
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      const sq = Math.pow(Math.pow(Math.abs(cp), 3) + Math.pow(Math.abs(sp), 3), -1 / 3);
      const rx = cp * sq * tube * taper;
      const ry = sp * sq * tube * 0.85 * taper;

      const r = radius + rx;
      let px = r * ct;
      let py = r * st;
      let pz = ry;
      const n = fbm3(px * 1.8, py * 1.8, pz * 1.8, seed) * 0.025;
      verts.push(px + n, py + n, pz + n);
    }
  }
  const stride = segTube + 1;
  for (let i = 0; i < segArc; i++) {
    for (let j = 0; j < segTube; j++) {
      const a = i * stride + j;
      const b = a + stride;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, b, d, a, d, c);
    }
  }
  // Cap ends
  const addCap = (ringOffset: number, flip: boolean) => {
    const cxIdx = verts.length / 3;
    let sx = 0, sy = 0, sz = 0;
    for (let j = 0; j < segTube; j++) {
      const k = (ringOffset + j) * 3;
      sx += verts[k]; sy += verts[k + 1]; sz += verts[k + 2];
    }
    verts.push(sx / segTube, sy / segTube, sz / segTube);
    for (let j = 0; j < segTube; j++) {
      const a = ringOffset + j;
      const b = ringOffset + j + 1;
      if (flip) indices.push(cxIdx, b, a);
      else indices.push(cxIdx, a, b);
    }
  };
  addCap(0, true);
  addCap(segArc * stride, false);

  return buildTriangleMeshFromIndexed(verts, indices, undefined, 0.72);
}

/** Glacial snowy terrain / mountain ridge mesh beneath the Igloo dome. */
function createTerrainMesh(segX: number, segZ: number): MeshData {
  const verts: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= segZ; j++) {
    const fz = j / segZ;
    const z = lerp(-14, 4.5, fz);
    for (let i = 0; i <= segX; i++) {
      const fx = i / segX;
      const x = lerp(-13, 13, fx);
      const dist = Math.hypot(x, z);
      // Flat basin under igloo, dramatic mountain ridges behind
      const ridge = smooth(2.6, 12.5, -z) * (1.2 + 2.8 * (0.5 + 0.5 * Math.sin(x * 0.35 + 1.2)));
      const sideH = smooth(2.8, 11.0, Math.abs(x)) * 0.9;
      const detail = fbm3(x * 0.45, 0.5, z * 0.45, 42) * (0.18 + 0.55 * smooth(1.6, 7.0, dist));
      const y = -1.25 + ridge + sideH + detail;
      verts.push(x, y, z);
    }
  }
  const stride = segX + 1;
  for (let j = 0; j < segZ; j++) {
    for (let i = 0; i < segX; i++) {
      const a = j * stride + i;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, d, a, d, b);
    }
  }
  return buildTriangleMeshFromIndexed(verts, indices, undefined, 0.45);
}

/** Glowing core sphere inside the Igloo dome. */
function createSphereMesh(lat = 10, lon = 14): MeshData {
  const verts: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= lat; i++) {
    const th = (i / lat) * Math.PI;
    const st = Math.sin(th);
    const ct = Math.cos(th);
    for (let j = 0; j <= lon; j++) {
      const ph = (j / lon) * TAU;
      verts.push(st * Math.cos(ph), ct, st * Math.sin(ph));
    }
  }
  const stride = lon + 1;
  for (let i = 0; i < lat; i++) {
    for (let j = 0; j < lon; j++) {
      const a = i * stride + j;
      const b = a + stride;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return buildTriangleMeshFromIndexed(verts, indices, undefined, 0.15);
}

// ---------------- WebGL2 Shaders ----------------
const QUAD_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID & 1) * 2 - 1, (gl_VertexID & 2) - 1);
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}`;

const BG_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform float uTime;
uniform float uProgress;
uniform vec2 uPointer;
uniform vec2 uResolution;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / max(1.0, uResolution.y);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

  // Cool glacial slate-grey gradient matching igloo.inc
  vec3 topCol = vec3(0.54, 0.59, 0.65);
  vec3 midCol = vec3(0.65, 0.70, 0.76);
  vec3 botCol = vec3(0.57, 0.62, 0.68);
  vec3 col = mix(botCol, midCol, smoothstep(0.0, 0.52, uv.y));
  col = mix(col, topCol, smoothstep(0.52, 1.0, uv.y));

  // Drifting volumetric mist layers
  vec2 drift1 = p * 1.45 + vec2(uTime * 0.025, -uProgress * 1.2) - uPointer * 0.08;
  vec2 drift2 = p * 2.6 + vec2(-uTime * 0.018 + 4.2, -uProgress * 1.8) - uPointer * 0.14;
  float mist = fbm(drift1) * 0.62 + fbm(drift2) * 0.38;

  // Soft diagonal glacial light bloom
  float diag = smoothstep(1.2, -0.3, length(p - vec2(0.35, 0.32)));
  col += vec3(0.16, 0.19, 0.23) * mist;
  col += vec3(0.14, 0.17, 0.21) * diag;

  // Subtle central aura behind active monolith / ring
  float centerGlow = exp(-dot(p, p) * 2.2);
  col += vec3(0.09, 0.12, 0.15) * centerGlow;

  // Vortex core bloom in outro
  float vortex = smoothstep(0.85, 1.0, uProgress);
  float core = exp(-dot(p, p) * mix(4.5, 1.8, vortex));
  col = mix(col, vec3(0.95, 0.98, 1.0), vortex * core * 0.85);

  fragColor = vec4(col, 1.0);
}`;

const MESH_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in vec2 aUv;

uniform mat4 uMVP;
uniform mat4 uModel;
uniform vec3 uCamPos;

out vec3 vWorldPos;
out vec3 vWorldNorm;
out vec2 vUv;
out float vViewDist;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNorm = normalize(mat3(uModel) * aNorm);
  vUv = aUv;
  vViewDist = length(uCamPos - wp.xyz);
  gl_Position = uMVP * vec4(aPos, 1.0);
}`;

const MESH_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vWorldNorm;
in vec2 vUv;
in float vViewDist;

out vec4 fragColor;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uAlpha;
uniform int uMode;       // 0 = terrain, 1 = igloo block, 2 = igloo core, 3 = ice monolith, 4 = shattered ring
uniform float uAccent;   // 0 = cool glacial cyan (Experience), 1 = warm frosted amber-ice (Achievement)
uniform float uFocus;    // 0..1 hover/focus energy
uniform float uSeed;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3d(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
        mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
        mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

void main() {
  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L1 = normalize(vec3(0.65, 0.85, 0.55));
  vec3 L2 = normalize(vec3(-0.7, -0.35, 0.4));

  if (uMode == 2) {
    // Glowing inner core of Igloo dome
    float fres = pow(1.0 - max(dot(N, V), 0.0), 1.4);
    vec3 coreCol = mix(vec3(0.92, 0.97, 1.0), vec3(0.68, 0.86, 1.0), fres);
    fragColor = vec4(coreCol * 1.25, uAlpha);
    return;
  }

  float ndl1 = max(dot(N, L1), 0.0);
  float ndl2 = max(dot(N, L2), 0.0);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

  // Fine surface ice/stone micro-grain
  float micro = noise3d(vWorldPos * 8.5 + uSeed) * 0.6 + noise3d(vWorldPos * 22.0) * 0.4;
  float striation = noise3d(vec3(vWorldPos.x * 18.0, vWorldPos.y * 2.2, vWorldPos.z * 18.0) + uSeed);

  vec3 fogCol = vec3(0.63, 0.69, 0.75);
  vec3 col = vec3(0.0);
  float outAlpha = uAlpha;

  if (uMode == 0) {
    // Glacial terrain ridge
    vec3 rock = mix(vec3(0.34, 0.39, 0.45), vec3(0.68, 0.74, 0.80), smoothstep(0.15, 0.85, ndl1 * 0.8 + micro * 0.35));
    // Core rim bounce light near center (0,0,0)
    float coreDist = length(vWorldPos.xz);
    float bounce = exp(-coreDist * 0.48) * 0.55;
    rock += vec3(0.75, 0.88, 1.0) * bounce;
    float fog = smoothstep(4.5, 16.5, vViewDist);
    col = mix(rock, fogCol, fog * 0.92);
  } else if (uMode == 1) {
    // Igloo floating ice/stone block with bright inner-facing rim glow
    vec3 toCenter = normalize(-vWorldPos + vec3(0.0, 0.15, 0.0));
    float innerGlow = pow(max(dot(N, -toCenter), 0.0), 1.8) + max(0.0, 1.0 - length(vWorldPos) * 0.35) * 0.5;
    vec3 stone = mix(vec3(0.32, 0.37, 0.43), vec3(0.62, 0.68, 0.75), ndl1 * 0.85 + micro * 0.25);
    stone += vec3(0.85, 0.94, 1.0) * innerGlow * 0.65;
    stone += vec3(0.75, 0.88, 1.0) * fresnel * 0.45;
    float fog = smoothstep(6.0, 18.0, vViewDist);
    col = mix(stone, fogCol, fog * 0.65);
  } else if (uMode == 3) {
    // Refractive floating ice monolith (Igloo portfolio cube style)
    vec3 R = reflect(-V, N);
    float env = smoothstep(-0.4, 0.8, R.y) * 0.65 + smoothstep(-0.6, 0.6, R.x) * 0.25;
    vec3 H = normalize(L1 + V);
    float spec = pow(max(dot(N, H), 0.0), 36.0);

    // Base frozen crystal tone
    vec3 shadowIce = vec3(0.26, 0.33, 0.42);
    vec3 midIce = vec3(0.56, 0.64, 0.73);
    vec3 brightIce = vec3(0.84, 0.92, 0.98);
    col = mix(shadowIce, midIce, ndl1 * 0.7 + ndl2 * 0.25 + micro * 0.18);
    col = mix(col, brightIce, env * 0.45 + striation * 0.14);

    // Internal refracted glowing emblem / core depth (iridescent cyan vs warm amber-frost)
    vec3 refractUV = vWorldPos * 0.7 - V * 0.32;
    float coreDist = length(refractUV.xy * vec2(1.15, 0.85));
    float innerShape = smoothstep(0.62, 0.18, coreDist);
    float ringBand = smoothstep(0.14, 0.02, abs(coreDist - 0.34));
    vec3 tintCool = vec3(0.52, 0.84, 1.0);
    vec3 tintWarm = vec3(1.0, 0.78, 0.56);
    vec3 innerTint = mix(tintCool, tintWarm, uAccent);
    // Chromatic internal refraction
    float prism = sin(refractUV.x * 9.0 + refractUV.y * 5.0 + uTime * 0.6) * 0.5 + 0.5;
    vec3 prismCol = mix(vec3(0.45, 0.82, 0.98), vec3(0.95, 0.72, 0.58), prism * 0.65 + uAccent * 0.35);

    float thickness = max(dot(N, V), 0.0);
    col = mix(col, mix(shadowIce * 0.75, prismCol, 0.58), innerShape * thickness * 0.72);
    col += innerTint * ringBand * thickness * (0.45 + 0.35 * uFocus);

    // Crisp icy specular + Fresnel rim
    col += vec3(0.92, 0.97, 1.0) * spec * 0.75;
    col += mix(vec3(0.78, 0.91, 1.0), vec3(1.0, 0.95, 0.88), uAccent * 0.35) * fresnel * (0.68 + 0.25 * uFocus);
    // Subtle frost edge sparkle
    col += vec3(0.88, 0.95, 1.0) * smoothstep(0.76, 0.95, micro) * 0.18;
  } else {
    // Mode 4: Concentric shattered stone/ice ring segments
    vec3 base = mix(vec3(0.40, 0.46, 0.53), vec3(0.72, 0.78, 0.85), ndl1 * 0.78 + ndl2 * 0.22 + micro * 0.22);
    base += vec3(0.82, 0.92, 1.0) * fresnel * 0.55;
    // Inner glowing rim facing center of vortex
    float centerFace = smoothstep(0.0, 1.0, max(dot(N, normalize(-vWorldPos)), 0.0));
    base += vec3(0.85, 0.94, 1.0) * centerFace * 0.45;
    col = base;
  }

  fragColor = vec4(col, outAlpha);
}`;

const POST_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uScene;
uniform float uTime;
uniform float uGlitch;     // 0..1 transition glitch & pixel block dispersion
uniform float uChromatic;  // 0..1 RGB chromatic aberration
uniform float uVortex;     // 0..1 rotational radial blur for outro rings
uniform vec2 uResolution;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 uv = vUv;
  vec2 center = vec2(0.5);
  vec2 delta = uv - center;
  float dist = length(delta);

  // 1. Pixel-block glitch dispersion (Igloo transition effect)
  vec2 gUv = uv;
  if (uGlitch > 0.01) {
    float tStep = floor(uTime * 18.0);
    vec2 gridA = floor(uv * vec2(26.0, 18.0));
    vec2 gridB = floor(uv * vec2(52.0, 34.0));
    float hA = hash21(gridA + tStep);
    float hB = hash21(gridB + tStep * 1.7);
    float mask = step(1.0 - uGlitch * 0.52, hA) + step(1.0 - uGlitch * 0.35, hB) * 0.6;
    if (mask > 0.0) {
      vec2 shift = vec2((hA - 0.5) * 0.085, (hB - 0.5) * 0.055) * uGlitch;
      gUv = clamp(uv + shift, 0.002, 0.998);
    }
  }

  // 2. Rotational radial motion blur during concentric ring vortex outro
  vec3 col;
  if (uVortex > 0.02) {
    vec3 acc = vec3(0.0);
    const int SAMPLES = 10;
    float spin = uVortex * 0.16 * (0.35 + dist);
    for (int i = 0; i < SAMPLES; i++) {
      float f = (float(i) / float(SAMPLES - 1)) - 0.5;
      float ang = f * spin;
      float ca = cos(ang);
      float sa = sin(ang);
      vec2 rDelta = vec2(delta.x * ca - delta.y * sa, delta.x * sa + delta.y * ca);
      vec2 sUv = clamp(center + rDelta * (1.0 - f * uVortex * 0.05), 0.002, 0.998);
      acc += texture(uScene, sUv).rgb;
    }
    col = acc / float(SAMPLES);
  } else {
    // 3. RGB Chromatic Aberration (subtle ambient + strong during scroll transitions)
    float caAmt = (0.0018 + uChromatic * 0.016 + uGlitch * 0.018) * (0.35 + dist * 1.15);
    vec2 dir = dist > 1e-4 ? normalize(delta) : vec2(1.0, 0.0);
    // Add slight vertical stretch during fast scroll transitions
    vec2 caVec = dir * caAmt + vec2(0.0, uGlitch * 0.009);
    float r = texture(uScene, clamp(gUv + caVec, 0.001, 0.999)).r;
    float g = texture(uScene, gUv).g;
    float b = texture(uScene, clamp(gUv - caVec, 0.001, 0.999)).b;
    col = vec3(r, g, b);
  }

  // 4. Subtle animated film grain + soft vignette for HUD contrast
  float grain = (hash21(uv * uResolution + fract(uTime * 13.7) * 100.0) - 0.5) * 0.038;
  col += grain;

  float vig = smoothstep(0.95, 0.35, dist);
  col *= mix(0.84, 1.02, vig);

  // Subtle top/bottom darkening strip so ChapterNav remains readable over pale glacial sky
  float topEdge = smoothstep(0.84, 1.0, uv.y) * 0.14;
  float botEdge = smoothstep(0.14, 0.0, uv.y) * 0.12;
  col *= (1.0 - topEdge - botEdge);

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type);
  if (!s) throw new Error('Failed to create shader');
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s) || 'Shader compile error';
    gl.deleteShader(s);
    throw new Error(log);
  }
  return s;
}

function createProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const p = gl.createProgram();
  if (!p) throw new Error('Failed to create program');
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p) || 'Program link error';
    gl.deleteProgram(p);
    throw new Error(log);
  }
  return p;
}

interface GPUMesh {
  vao: WebGLVertexArrayObject;
  vboPos: WebGLBuffer;
  vboNorm: WebGLBuffer;
  vboUv: WebGLBuffer;
  count: number;
}

function uploadMesh(gl: WebGL2RenderingContext, data: MeshData): GPUMesh {
  const vao = gl.createVertexArray()!;
  gl.bindVertexArray(vao);

  const vboPos = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, vboPos);
  gl.bufferData(gl.ARRAY_BUFFER, data.positions, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  const vboNorm = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, vboNorm);
  gl.bufferData(gl.ARRAY_BUFFER, data.normals, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  const vboUv = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, vboUv);
  gl.bufferData(gl.ARRAY_BUFFER, data.uvs, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);

  gl.bindVertexArray(null);
  return { vao, vboPos, vboNorm, vboUv, count: data.vertexCount };
}

function deleteGPUMesh(gl: WebGL2RenderingContext, m: GPUMesh) {
  gl.deleteBuffer(m.vboPos);
  gl.deleteBuffer(m.vboNorm);
  gl.deleteBuffer(m.vboUv);
  gl.deleteVertexArray(m.vao);
}

// ---------------- Igloo Dome & Ring Layout Data ----------------
interface IglooBlockSpec {
  pos: [number, number, number];
  rot: [number, number, number];
  scale: [number, number, number];
  phase: number;
}

function buildIglooBlocks(): IglooBlockSpec[] {
  const blocks: IglooBlockSpec[] = [];
  const rand = mulberry32(202605);
  const rings = [
    { y: -0.92, r: 2.05, n: 12, h: 0.44, tilt: 0.12 },
    { y: -0.44, r: 1.92, n: 11, h: 0.42, tilt: 0.34 },
    { y: 0.04, r: 1.66, n: 9, h: 0.40, tilt: 0.58 },
    { y: 0.50, r: 1.24, n: 7, h: 0.38, tilt: 0.85 },
    { y: 0.88, r: 0.65, n: 4, h: 0.32, tilt: 1.18 },
  ];
  rings.forEach((ring, ri) => {
    for (let i = 0; i < ring.n; i++) {
      const ang = (i / ring.n) * TAU + ri * 0.26;
      // Leave an entrance gap in front (+z, +x slightly)
      if (ri <= 1 && Math.abs(Math.sin(ang) - 0.92) < 0.25 && Math.cos(ang) > -0.2) continue;
      const jitterR = ring.r + (rand() - 0.5) * 0.14;
      const x = Math.cos(ang) * jitterR;
      const z = Math.sin(ang) * jitterR;
      const arcW = (TAU * ring.r) / ring.n * 0.78;
      blocks.push({
        pos: [x, ring.y + (rand() - 0.5) * 0.05, z],
        rot: [ring.tilt * Math.sin(ang) + (rand() - 0.5) * 0.12, -ang + Math.PI * 0.5, (rand() - 0.5) * 0.1],
        scale: [arcW, ring.h, 0.48],
        phase: rand() * TAU,
      });
    }
  });
  return blocks;
}

// ---------------- Wireframe Cage Geometry (for 2D crisp projection) ----------------
const CAGE_VERTS: [number, number, number][] = [
  [-1.38, 1.85, 0.95],
  [1.32, 1.78, 0.88],
  [1.42, -1.78, 0.82],
  [-1.35, -1.85, 0.92],
  [-1.28, 1.72, -0.95],
  [1.36, 1.82, -0.88],
  [1.25, -1.72, -0.92],
  [-1.40, -1.80, -0.86],
  [0.0, 2.15, 0.0],
  [0.0, -2.12, 0.0],
  [-1.65, 0.1, 0.15],
  [1.65, -0.1, -0.15],
];

const CAGE_EDGES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
  [0, 8], [1, 8], [4, 8], [5, 8],
  [2, 9], [3, 9], [6, 9], [7, 9],
  [0, 10], [3, 10], [4, 10], [7, 10],
  [1, 11], [2, 11], [5, 11], [6, 11],
  [0, 2], [1, 5], [10, 8], [11, 9],
];

// ---------------- Main Factory ----------------
export function createIceField(
  glCanvas: HTMLCanvasElement,
  hudCanvas: HTMLCanvasElement,
  opts: IceFieldOptions,
): IceField {
  const hudCtx = hudCanvas.getContext('2d');
  const gl = glCanvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
    premultipliedAlpha: false,
  });

  const N = Math.max(1, opts.count);
  const rand = mulberry32(90210);
  const bgTags = ['001', '002', '003', '004', 'TOKEN', 'EXP', 'ACH', '2026', 'NODE', 'STACK'].map((label, i) => ({
    label,
    x: 0.08 + ((i * 0.23) % 0.84),
    y: 0.14 + ((i * 0.31) % 0.72),
    depth: 0.4 + rand() * 0.8,
  }));

  const motes = Array.from({ length: opts.detail === 'low' ? 35 : 70 }, () => ({
    x: rand(),
    y: rand(),
    r: 0.8 + rand() * 1.6,
    sp: 0.015 + rand() * 0.035,
    ph: rand() * TAU,
  }));

  let W = Math.max(1, glCanvas.clientWidth);
  let H = Math.max(1, glCanvas.clientHeight);
  let dpr = 1;
  let time = 0;
  let smoothGlitch = 0;

  // WebGL resources (initialized only if WebGL2 succeeds)
  let bgProg: WebGLProgram | null = null;
  let meshProg: WebGLProgram | null = null;
  let postProg: WebGLProgram | null = null;
  let emptyVao: WebGLVertexArrayObject | null = null;
  let fbo: WebGLFramebuffer | null = null;
  let fboTex: WebGLTexture | null = null;
  let fboDepth: WebGLRenderbuffer | null = null;
  let fboW = 1;
  let fboH = 1;

  let terrainMesh: GPUMesh | null = null;
  let blockMesh: GPUMesh | null = null;
  let coreMesh: GPUMesh | null = null;
  let monolithMeshes: GPUMesh[] = [];
  let ringMeshes: GPUMesh[] = [];

  const iglooBlocks = buildIglooBlocks();

  const initGL = () => {
    if (!gl) return false;
    try {
      bgProg = createProgram(gl, QUAD_VS, BG_FS);
      meshProg = createProgram(gl, MESH_VS, MESH_FS);
      postProg = createProgram(gl, QUAD_VS, POST_FS);
      emptyVao = gl.createVertexArray();

      const segX = opts.detail === 'high' ? 12 : opts.detail === 'medium' ? 9 : 7;
      const segY = opts.detail === 'high' ? 16 : opts.detail === 'medium' ? 12 : 9;
      const segZ = opts.detail === 'high' ? 8 : 6;

      terrainMesh = uploadMesh(gl, createTerrainMesh(opts.detail === 'low' ? 20 : 32, opts.detail === 'low' ? 18 : 26));
      blockMesh = uploadMesh(gl, createBlockMesh(1, 1, 1, 19));
      coreMesh = uploadMesh(gl, createSphereMesh(10, 14));
      monolithMeshes = Array.from({ length: N }, (_, i) =>
        uploadMesh(gl, createCraggyMonolithMesh(100 + i * 71, segX, segY, segZ)),
      );

      // Outer 6 segments + Inner 5 fragmented arcs
      const outerArcs = Array.from({ length: 6 }, (_, i) =>
        uploadMesh(gl, createArcSegmentMesh(2.05, 0.34, (i * TAU) / 6 + 0.05, TAU / 6 - 0.1, 9, 8, 300 + i)),
      );
      const innerArcs = [
        uploadMesh(gl, createArcSegmentMesh(1.18, 0.2, 0.1, 1.45, 9, 7, 401)),
        uploadMesh(gl, createArcSegmentMesh(1.18, 0.2, 1.85, 0.72, 6, 7, 402)),
        uploadMesh(gl, createArcSegmentMesh(1.18, 0.2, 2.85, 2.15, 11, 7, 403)),
        uploadMesh(gl, createArcSegmentMesh(0.76, 0.14, 0.5, 1.85, 8, 6, 404)),
        uploadMesh(gl, createArcSegmentMesh(0.76, 0.14, 3.1, 1.25, 7, 6, 405)),
      ];
      ringMeshes = [...outerArcs, ...innerArcs];
      return true;
    } catch {
      return false;
    }
  };

  const hasGL = initGL();

  const allocFBO = (w: number, h: number) => {
    if (!gl || !hasGL) return;
    if (fbo) gl.deleteFramebuffer(fbo);
    if (fboTex) gl.deleteTexture(fboTex);
    if (fboDepth) gl.deleteRenderbuffer(fboDepth);

    fboW = Math.max(1, w);
    fboH = Math.max(1, h);

    fboTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, fboTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, fboW, fboH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    fboDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, fboDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, fboW, fboH);

    fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fboDepth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  function resize() {
    W = Math.max(1, glCanvas.clientWidth);
    H = Math.max(1, glCanvas.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, opts.dprCap);
    const pw = Math.round(W * dpr);
    const ph = Math.round(H * dpr);

    glCanvas.width = pw;
    glCanvas.height = ph;
    hudCanvas.width = pw;
    hudCanvas.height = ph;

    if (hasGL) allocFBO(pw, ph);
  }

  resize();

  const drawHUD = (
    p: number,
    iglooAlpha: number,
    proj: Mat4,
    iglooCenter: [number, number, number],
    monoliths: MonolithProjection[],
    cages: Array<{ pts: Array<{ x: number; y: number }>; alpha: number; focus: number }>,
    pointer: IcePointer,
  ) => {
    if (!hudCtx) return;
    hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    hudCtx.clearRect(0, 0, W, H);

    // 1. Crisp dotted coordinate grid (signature igloo.inc detail)
    const step = W < 700 ? 52 : 68;
    const ox = ((W % step) * 0.5) - pointer.nx * 10;
    const oy = ((H % step) * 0.5) - pointer.ny * 10 - (p * 120) % step;
    hudCtx.fillStyle = 'rgba(235, 245, 255, 0.34)';
    for (let x = ox; x < W; x += step) {
      for (let y = oy - step; y < H + step; y += step) {
        if (y < 0 || y > H) continue;
        hudCtx.fillRect(x, y, 1.5, 1.5);
      }
    }

    // 2. Subtle atmospheric snow motes
    hudCtx.fillStyle = 'rgba(245, 252, 255, 0.42)';
    for (const m of motes) {
      const mx = ((m.x + Math.sin(time * 0.25 + m.ph) * 0.02 - pointer.nx * 0.015) * W + W) % W;
      const my = ((m.y + time * m.sp - p * 0.6) % 1 + 1) % 1 * H;
      hudCtx.beginPath();
      hudCtx.arc(mx, my, m.r, 0, TAU);
      hudCtx.fill();
    }

    // 3. Blurred out-of-focus background telemetry labels in monolith stage
    const monoStageAlpha = smooth(0.12, 0.2, p) * (1 - smooth(0.8, 0.88, p));
    if (monoStageAlpha > 0.02) {
      hudCtx.save();
      hudCtx.font = '700 28px ui-monospace, SFMono-Regular, Menlo, monospace';
      hudCtx.fillStyle = `rgba(225, 238, 250, ${(0.12 * monoStageAlpha).toFixed(3)})`;
      hudCtx.filter = 'blur(4px)';
      for (const tag of bgTags) {
        const tx = tag.x * W - pointer.nx * 36 * tag.depth;
        const ty = (((tag.y - p * 1.4 * tag.depth) % 1 + 1) % 1) * H - pointer.ny * 24 * tag.depth;
        hudCtx.fillText(tag.label, tx, ty);
      }
      hudCtx.restore();
    }

    // 4. Igloo Dome constellation lines + dynamic numbers (Intro stage)
    if (iglooAlpha > 0.04) {
      const pts = iglooBlocks.slice(0, 7).map((b, i) => {
        const bob = Math.sin(time * 0.9 + b.phase) * 0.05;
        const sc = projectPoint([b.pos[0], b.pos[1] + bob, b.pos[2]], proj, W, H);
        const val = 18 + ((i * 7 + Math.floor(time * 0.45 + i)) % 31);
        return { x: sc.x, y: sc.y, val };
      });
      hudCtx.save();
      hudCtx.globalAlpha = iglooAlpha;
      hudCtx.strokeStyle = 'rgba(235, 245, 255, 0.55)';
      hudCtx.lineWidth = 0.9;
      hudCtx.beginPath();
      const pairs = [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 2], [4, 6]];
      for (const [a, b] of pairs) {
        if (!pts[a] || !pts[b]) continue;
        hudCtx.moveTo(pts[a].x, pts[a].y);
        hudCtx.lineTo(pts[b].x, pts[b].y);
      }
      hudCtx.stroke();

      hudCtx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      hudCtx.fillStyle = 'rgba(245, 252, 255, 0.92)';
      for (const pt of pts) {
        hudCtx.fillText('+', pt.x - 3.5, pt.y + 4);
        hudCtx.fillText(String(pt.val), pt.x + 8, pt.y - 6);
      }
      void iglooCenter;
      hudCtx.restore();
    }

    // 5. 3D Wireframe triangulation cages & callout leader lines around monoliths
    cages.forEach((cage, idx) => {
      if (cage.alpha < 0.03) return;
      const m = monoliths[idx];
      hudCtx.save();
      hudCtx.globalAlpha = cage.alpha * (0.45 + 0.55 * cage.focus);

      // Wireframe cage edges
      hudCtx.strokeStyle = m?.hovered ? 'rgba(255, 255, 255, 0.72)' : 'rgba(235, 246, 255, 0.42)';
      hudCtx.lineWidth = m?.hovered ? 1.15 : 0.85;
      hudCtx.setLineDash([12, 8]);
      hudCtx.beginPath();
      for (const [a, b] of CAGE_EDGES) {
        const pa = cage.pts[a];
        const pb = cage.pts[b];
        if (!pa || !pb) continue;
        hudCtx.moveTo(pa.x, pa.y);
        hudCtx.lineTo(pb.x, pb.y);
      }
      hudCtx.stroke();
      hudCtx.setLineDash([]);

      // '+' markers on key vertices
      hudCtx.fillStyle = 'rgba(248, 253, 255, 0.88)';
      hudCtx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      for (let v = 0; v < 8; v++) {
        const pt = cage.pts[v];
        if (pt) hudCtx.fillText('+', pt.x - 3, pt.y + 3.5);
      }

      // Crisp HUD callout leader lines matching igloo.inc
      if (m && cage.focus > 0.2) {
        hudCtx.globalAlpha = cage.alpha * smooth(0.2, 0.65, cage.focus);
        hudCtx.strokeStyle = 'rgba(248, 253, 255, 0.82)';
        hudCtx.lineWidth = 1;
        // Top-left leader line
        const lx = m.tl.x - 42;
        const ly = m.tl.y - 38;
        hudCtx.beginPath();
        hudCtx.moveTo(m.tl.x, m.tl.y);
        hudCtx.lineTo(lx, ly);
        hudCtx.lineTo(lx - 130, ly);
        hudCtx.stroke();

        // Bottom-right underline leader
        hudCtx.beginPath();
        hudCtx.moveTo(m.br.x - 10, m.br.y + 8);
        hudCtx.lineTo(m.br.x + 125, m.br.y + 8);
        hudCtx.stroke();
      }
      hudCtx.restore();
    });
  };

  function frame(dt: number, cam: IceCamera, pointer: IcePointer, inspectedIndex: number | null): IceFrameState {
    time += dt;
    const p = clamp(cam.progress, 0, 1);
    const aspect = W / Math.max(1, H);
    const proj = mat4Perspective((44 * Math.PI) / 180, aspect, 0.2, 60);

    // Camera subtle cursor orbit
    const camEye: [number, number, number] = [
      pointer.nx * 0.55,
      0.18 - pointer.ny * 0.35,
      6.4,
    ];
    const camTarget: [number, number, number] = [pointer.nx * 0.12, -pointer.ny * 0.08, 0];
    const view = mat4LookAt(camEye, camTarget, [0, 1, 0]);
    const viewProj = mat4Mul(proj, view);

    // Stage timing
    const introAlpha = 1 - smooth(0.08, 0.18, p);
    const slotSpan = 0.68 / N;
    const ringAlpha = smooth(0.81, 0.9, p);
    const vortexAmount = smooth(0.89, 1.0, p);

    // Compute glitch spikes at transitions & high scroll velocity
    let transitionSpike = smooth(0.08, 0.13, p) * (1 - smooth(0.14, 0.2, p));
    for (let i = 0; i < N - 1; i++) {
      const boundary = 0.16 + (i + 1) * slotSpan;
      const dist = Math.abs(p - boundary);
      transitionSpike = Math.max(transitionSpike, 1 - smooth(0.0, 0.055, dist));
    }
    transitionSpike = Math.max(
      transitionSpike,
      smooth(0.8, 0.84, p) * (1 - smooth(0.85, 0.91, p)),
    );
    const velSpike = clamp(Math.abs(cam.speed) * 2.2, 0, 1);
    const targetGlitch = clamp(transitionSpike * 0.68 + velSpike * 0.52, 0, 1);
    smoothGlitch += (targetGlitch - smoothGlitch) * (1 - Math.exp(-dt * 12));

    // Monolith transforms + 3D->2D projections
    const monoliths: MonolithProjection[] = [];
    const cages: Array<{ pts: Array<{ x: number; y: number }>; alpha: number; focus: number }> = [];
    const monolithModels: Mat4[] = [];

    let activeIndex = 0;
    let activeFocus = 0;
    let bestD = Infinity;

    for (let i = 0; i < N; i++) {
      const centerP = 0.16 + (i + 0.5) * slotSpan;
      const d = (p - centerP) / slotSpan; // -0.5 entering, 0 focused, +0.5 exiting
      const ad = Math.abs(d);
      if (ad < bestD) {
        bestD = ad;
        activeIndex = i;
      }

      const vis = 1 - smooth(0.45, 0.92, ad);
      const focus = clamp(1 - ad / 0.42, 0, 1);
      if (i === activeIndex) activeFocus = focus;

      // Vertical rise & exit path
      let y = 0;
      if (d < 0) {
        const t = clamp(-d / 0.85, 0, 1);
        y = -Math.pow(t, 1.35) * 4.4;
      } else {
        const t = clamp(d / 0.85, 0, 1);
        y = Math.pow(t, 1.55) * 4.6;
      }

      // When user clicks "CLICK TO EXPLORE", smoothly push crystal slightly left to frame dossier
      const inspectedShift = inspectedIndex === i ? -1.15 : 0;
      const scale = inspectedIndex === i ? 0.92 : 0.84 + 0.16 * focus;
      const rx = 0.16 + Math.sin(time * 0.55 + i * 1.3) * 0.08 + pointer.ny * 0.24 * focus;
      const ry = time * 0.24 + i * 1.1 + d * 1.25 + pointer.nx * 0.42 * focus;
      const rz = -0.1 + Math.cos(time * 0.42 + i) * 0.06;

      const model = mat4Model(inspectedShift, y, -ad * 1.4, rx, ry, rz, scale, scale, scale);
      monolithModels.push(model);

      const mvp = mat4Mul(viewProj, model);
      const c2d = projectPoint([0, 0, 0], mvp, W, H);
      const topEdge = projectPoint([0, 1.55, 0], mvp, W, H);
      const radius = clamp(Math.abs(c2d.y - topEdge.y) * 1.05, 80, 220);

      const tl = projectPoint([-0.92, 1.18, 0.5], mvp, W, H);
      const tr = projectPoint([1.05, 0.55, 0.4], mvp, W, H);
      const br = projectPoint([0.85, -1.05, 0.5], mvp, W, H);

      const hovered =
        vis > 0.35 &&
        pointer.active &&
        Math.hypot(pointer.x - c2d.x, pointer.y - c2d.y) < radius * 1.15;

      monoliths.push({
        index: i,
        focus,
        alpha: vis,
        hovered,
        cx: c2d.x,
        cy: c2d.y,
        radius,
        tl,
        tr,
        br,
      });

      // Project rotating wireframe cage
      const cageModel = mat4Model(
        inspectedShift,
        y,
        -ad * 1.4,
        rx * 0.7 - time * 0.08,
        ry * 0.85 + time * 0.11,
        rz * 0.5,
        scale,
        scale,
        scale,
      );
      const cageMvp = mat4Mul(viewProj, cageModel);
      cages.push({
        pts: CAGE_VERTS.map((v) => projectPoint(v, cageMvp, W, H)),
        alpha: vis,
        focus,
      });
    }

    // ---------------- Render WebGL2 3D Scene ----------------
    if (gl && hasGL && bgProg && meshProg && postProg && fbo && fboTex && emptyVao) {
      // Pass 1: Render 3D scene into FBO
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, fboW, fboH);
      gl.clearColor(0.58, 0.64, 0.70, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // 1A: Glacial sky/mist quad
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(bgProg);
      gl.uniform1f(gl.getUniformLocation(bgProg, 'uTime'), time);
      gl.uniform1f(gl.getUniformLocation(bgProg, 'uProgress'), p);
      gl.uniform2f(gl.getUniformLocation(bgProg, 'uPointer'), pointer.nx, pointer.ny);
      gl.uniform2f(gl.getUniformLocation(bgProg, 'uResolution'), fboW, fboH);
      gl.bindVertexArray(emptyVao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // 1B: 3D Meshes
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(meshProg);
      gl.uniform3f(gl.getUniformLocation(meshProg, 'uCamPos'), camEye[0], camEye[1], camEye[2]);
      gl.uniform1f(gl.getUniformLocation(meshProg, 'uTime'), time);

      const uMVPLoc = gl.getUniformLocation(meshProg, 'uMVP');
      const uModelLoc = gl.getUniformLocation(meshProg, 'uModel');
      const uAlphaLoc = gl.getUniformLocation(meshProg, 'uAlpha');
      const uModeLoc = gl.getUniformLocation(meshProg, 'uMode');
      const uAccentLoc = gl.getUniformLocation(meshProg, 'uAccent');
      const uFocusLoc = gl.getUniformLocation(meshProg, 'uFocus');
      const uSeedLoc = gl.getUniformLocation(meshProg, 'uSeed');

      const drawMesh = (
        mesh: GPUMesh,
        model: Mat4,
        mode: number,
        alpha: number,
        accent = 0,
        focus = 0,
        seed = 0,
      ) => {
        if (alpha <= 0.01) return;
        const mvp = mat4Mul(viewProj, model);
        gl.uniformMatrix4fv(uMVPLoc, false, mvp);
        gl.uniformMatrix4fv(uModelLoc, false, model);
        gl.uniform1f(uAlphaLoc, alpha);
        gl.uniform1i(uModeLoc, mode);
        gl.uniform1f(uAccentLoc, accent);
        gl.uniform1f(uFocusLoc, focus);
        gl.uniform1f(uSeedLoc, seed);
        gl.bindVertexArray(mesh.vao);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
      };

      // Stage 1: Igloo Dome + Mountain Ridge
      if (introAlpha > 0.01) {
        const panUp = smooth(0.06, 0.18, p) * 2.8;
        const domeBaseY = -0.35 + panUp;
        if (terrainMesh) {
          drawMesh(
            terrainMesh,
            mat4Model(0, domeBaseY, 0, 0, pointer.nx * 0.06, 0, 1, 1, 1),
            0,
            introAlpha,
          );
        }
        if (coreMesh) {
          const pulse = 1.05 + Math.sin(time * 2.0) * 0.04;
          drawMesh(
            coreMesh,
            mat4Model(0, domeBaseY - 0.15, 0, 0, time * 0.15, 0, pulse * 1.25, pulse * 1.1, pulse * 1.25),
            2,
            introAlpha * 0.92,
          );
        }
        if (blockMesh) {
          iglooBlocks.forEach((b, bi) => {
            const floatY = Math.sin(time * 0.9 + b.phase) * 0.05;
            const explode = smooth(0.08, 0.18, p) * 1.1;
            const bx = b.pos[0] * (1 + explode * 0.35);
            const by = b.pos[1] + domeBaseY + floatY + explode * (bi % 3) * 0.25;
            const bz = b.pos[2] * (1 + explode * 0.35);
            const bm = mat4Model(
              bx,
              by,
              bz,
              b.rot[0] + explode * 0.4,
              b.rot[1] + pointer.nx * 0.06,
              b.rot[2],
              b.scale[0],
              b.scale[1],
              b.scale[2],
            );
            drawMesh(blockMesh!, bm, 1, introAlpha, 0, 0, bi * 0.7);
          });
        }
      }

      // Stage 2: Floating 3D Refractive Ice Monoliths
      monolithMeshes.forEach((mesh, i) => {
        const m = monoliths[i];
        if (!m || m.alpha <= 0.01) return;
        const accent = opts.kinds[i] === 'Achievement' ? 1 : 0;
        drawMesh(mesh, monolithModels[i], 3, m.alpha, accent, m.hovered ? 1 : m.focus, i * 3.17);
      });

      // Stage 3: Concentric Shattered Rings + Vortex Portal
      if (ringAlpha > 0.01 && ringMeshes.length > 0) {
        const spinSpeed = 0.28 + vortexAmount * 4.8;
        const riseY = lerp(-3.6, 0.05, ringAlpha);
        const rScale = lerp(0.78, 1.15, vortexAmount);
        ringMeshes.forEach((rm, idx) => {
          const isInner = idx >= 6;
          const dir = isInner ? -1 : 1;
          const zOff = isInner ? -0.35 : 0.25;
          const rotZ = time * spinSpeed * dir + idx * 0.15;
          const rotX = (isInner ? 0.25 : 0.12) * Math.cos(time * 0.6 + idx) + pointer.ny * 0.2;
          const rotY = pointer.nx * 0.25 + (isInner ? time * 0.35 : 0);
          const model = mat4Model(0, riseY, zOff, rotX, rotY, rotZ, rScale, rScale, rScale);
          drawMesh(rm, model, 4, ringAlpha, 0, vortexAmount, idx * 1.9);
        });
      }

      // Pass 2: Full-screen Post-Processing Shader -> Default Screen Framebuffer
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, fboW, fboH);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(postProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fboTex);
      gl.uniform1i(gl.getUniformLocation(postProg, 'uScene'), 0);
      gl.uniform1f(gl.getUniformLocation(postProg, 'uTime'), time);
      gl.uniform1f(gl.getUniformLocation(postProg, 'uGlitch'), smoothGlitch);
      gl.uniform1f(gl.getUniformLocation(postProg, 'uChromatic'), clamp(smoothGlitch * 0.8 + velSpike * 0.4, 0, 1));
      gl.uniform1f(gl.getUniformLocation(postProg, 'uVortex'), vortexAmount);
      gl.uniform2f(gl.getUniformLocation(postProg, 'uResolution'), fboW, fboH);
      gl.bindVertexArray(emptyVao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else if (hudCtx) {
      // Graceful 2D fallback if WebGL2 context is unavailable
      const g = hudCtx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#8996a4');
      g.addColorStop(0.5, '#a8b4c2');
      g.addColorStop(1, '#8c99a7');
      hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      hudCtx.fillStyle = g;
      hudCtx.fillRect(0, 0, W, H);
    }

    // Draw crisp 2D HUD overlay (grid, motes, blurred tags, constellations, wireframe cages, leader lines)
    drawHUD(p, introAlpha, viewProj, [0, 0, 0], monoliths, cages, pointer);

    // Live Igloo-style telemetry readout
    const baseTemp = 26.4 + Math.sin(time * 0.7 + activeIndex * 1.9) * 3.8 + (monoliths[activeIndex]?.hovered ? -1.4 : 0);
    const subTemp = -1.2 - Math.cos(time * 0.9 + activeIndex) * 2.1 - smoothGlitch * 2.4;

    const stage: IceFrameState['stage'] =
      p < 0.14 ? 'igloo' : p > 0.84 ? 'rings' : 'monolith';

    return {
      stage,
      activeIndex,
      activeFocus,
      introAlpha,
      ringAlpha,
      glitch: smoothGlitch,
      monoliths,
      tempA: baseTemp.toFixed(2),
      tempB: `${subTemp < 0 ? '- ' : '+ '}${Math.abs(subTemp).toFixed(2).padStart(5, '0')}`,
      webgl: hasGL,
    };
  }

  function destroy() {
    if (gl && hasGL) {
      if (bgProg) gl.deleteProgram(bgProg);
      if (meshProg) gl.deleteProgram(meshProg);
      if (postProg) gl.deleteProgram(postProg);
      if (emptyVao) gl.deleteVertexArray(emptyVao);
      if (fbo) gl.deleteFramebuffer(fbo);
      if (fboTex) gl.deleteTexture(fboTex);
      if (fboDepth) gl.deleteRenderbuffer(fboDepth);
      if (terrainMesh) deleteGPUMesh(gl, terrainMesh);
      if (blockMesh) deleteGPUMesh(gl, blockMesh);
      if (coreMesh) deleteGPUMesh(gl, coreMesh);
      monolithMeshes.forEach((m) => deleteGPUMesh(gl, m));
      ringMeshes.forEach((m) => deleteGPUMesh(gl, m));
    }
    monolithMeshes = [];
    ringMeshes = [];
  }

  return { resize, frame, destroy };
}
