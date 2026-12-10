// Carved figures: a statue (or any carved form) modelled as a height field and shaded pixel by pixel, so it reads as
// one solid of stone rather than shapes laid on shapes.
//
// A figure is a list of forms in its own frame (metres: u across, v up from its feet, w towards us): tapered limbs
// (a capsule from a to b), masses (an ellipsoid at a), cloth laid over what's under it (pushed out by the knee, the
// breast, the arm beneath; its folds fanning from where it's pinned or gathered, its hem rising and falling with
// them), hollows cut into the forms (eye sockets, the mouth, the gaps between the toes) and hair worked into curls.
// Each form melts into the ones before it (a smooth union, `blend`), so a shoulder runs into the arm and the neck
// into the jaw with no seam. Then the stone is lit: by any number of lamps (a direction, or a point: a brazier, a
// glowing pool), wrapped a little round the form as marble's light is, with occlusion where forms meet; weathered
// (rain streaks running down from what faces the sky, moss on its tops and in its hollows, lichen) and outlined once.
//
// Paint it at its size on the screen: it costs a pass over its box per form, then one to light it.

import { fbm, vnoise } from '../style/kit';
import { makeCanvas } from '../util';
import type { Box } from './kit';
import { smooth } from './paint';

export type V2 = [number, number];
export type V3 = [number, number, number];

/** Folds fanning out from a point (where cloth is pinned, belted or gathered), or a crest's or a lock's strands. */
export interface Folds {
  src: V2;
  /** Folds per radian round `src`. */
  n: number;
  /** How deep they are (m). */
  amp: number;
  seed?: number;
  /** How far a limb's open end (a hem) rises and falls with them (m). */
  hem?: number;
}

/** What a form is: stone, hair, cloth, a fracture (rough fresh stone), or iron (a shackle: sculpt() lights it as
 * stone; a figure lit its own way gives it its own look). */
export type Mat = 'stone' | 'hair' | 'cloth' | 'break' | 'metal';
const MAT: Record<Mat, number> = { stone: 0, hair: 1, cloth: 2, break: 3, metal: 4 };

export interface Form {
  a: V2;
  /** A limb's far end (else it's a mass at a). */
  b?: V2;
  /** A limb's radius at a (r1 at b); a mass's half-width (ry its half-height, rot its tilt). */
  r: number;
  r1?: number;
  ry?: number;
  rot?: number;
  /** How far forward its axis stands (m): at a, and at b. */
  w?: number;
  w1?: number;
  /** How far it swells towards us (default: as round as it is wide). Less for flat forms and cloth. */
  rz?: number;
  /** How softly it melts into the forms under it (m). */
  blend?: number;
  mat?: Mat;
  folds?: Folds;
  /** Curls (their size, m): hair worked into knots. */
  curl?: number;
  /** A hollow this deep cut into the forms already there. */
  cut?: number;
  /** Cloth laid over the forms already there: they push it out where they stand more than this far proud of its own
   * surface (a knee, a breast under it), so it clings to them without swallowing them. */
  drape?: number;
  /** A limb ends flat at both ends (a skirt from its belt to its hem; a shaft snapped off). */
  open?: boolean;
  /** A disc's raised rim: its width (a fraction of the radius) and height (m). */
  rim?: [number, number];
  /** A limb's muscle: how far along it swells most (0…1), and by how much (m). */
  bulge?: [number, number];
  /** A mass's profile: 0.5 is round (a ball); more swells gently out of what's round it (a muscle, a knee). */
  prof?: number;
}

export interface Lamp {
  /** A direction to the light (screen: x right, y down, z towards us)… */
  dir?: V3;
  /** …or a point (screen px; z px towards us). */
  at?: V3;
  col: V3;
  /** How far it wraps round the form (marble's soft light). */
  wrap?: number;
  /** A point's reach (px): its light falls off past it. */
  reach?: number;
}

export interface SculptOpts {
  /** Screen px per metre, and where the figure's origin (between its feet) is on the screen. */
  k: number;
  x: number;
  y: number;
  /** Turned (a toppled figure), squashed (lying on the ground: its height on the screen × squash), mirrored. */
  rot?: number;
  squash?: number;
  flip?: boolean;
  lamps: Lamp[];
  ambient: V3;
  /** The stone's colour (0…1). */
  stone: V3;
  /** Its colour point by point instead (the figure's own frame, m; its material): a creature's markings, a painted
   * statue. The light and the sheen go over it as over the stone. It may return one scratch array (read at once). */
  albedo?: (u: number, v: number, mat: number) => V3;
  seed: number;
  /** Weathering (0…1): black rain streaks, moss on the tops and in the hollows, lichen. */
  streaks?: number;
  moss?: number;
  mossCol?: V3;
  lichen?: number;
  /** The air between us and it. */
  air?: V3;
  airK?: number;
  /** The outline's strength, and the occlusion's. */
  ink?: number;
  ao?: number;
  /** The stone's fine grain, and how pitted it is (0…1). */
  grain?: number;
  pits?: number;
  /** A sheen off the first lamp with a direction (polished stone). */
  sheen?: number;
  /** How tight the sheen is (its exponent: 18 by default, polished stone; 60 or more for a wet skin's hard glint). */
  gloss?: number;
  /** A second, hard glint on top of the sheen (wet things: a broad sheen and a pin-sharp highlight): its strength,
   * and its exponent. */
  wet?: [number, number];
  /** Relief worked into the surface (m, at the figure's point (u, v), its material): scales, plates, rivets. It is
   *  carved before the light and the occlusion, so its edges catch the lamps and its grooves fill with shadow. */
  relief?: (u: number, v: number, mat: number) => number;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smax = (a: number, b: number, k: number) => {
  if (k <= 0) return Math.max(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
};
const smin = (a: number, b: number, k: number) => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const norm3 = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** Curls: a jittered lattice of little knots (0…1 at a knot's crown). */
function knots(u: number, v: number, seed: number): number {
  const ui = Math.floor(u);
  const vi = Math.floor(v);
  let best = 9;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cu = ui + i + 0.2 + vnoise((ui + i) * 7.31, (vi + j) * 3.17, seed) * 0.6;
      const cv = vi + j + 0.2 + vnoise((ui + i) * 5.13, (vi + j) * 9.71, seed + 1) * 0.6;
      const d = (u - cu) * (u - cu) + (v - cv) * (v - cv);
      if (d < best) best = d;
    }
  return Math.sqrt(Math.max(0, 1 - best / 0.36));
}

/** Folds' ridges at (u, v): -0.64…0.36 or so, scaled by the folds' own noise. */
function folds(fo: Folds, u: number, v: number, fseed: number): number {
  const du = u - fo.src[0];
  const dv = v - fo.src[1];
  const th = Math.atan2(du, -dv);
  const dist = Math.sqrt(du * du + dv * dv);
  const ph = th * fo.n * Math.PI + (vnoise(dist * 3.2, th * 2.1, fseed) - 0.5) * 2.4;
  return (Math.abs(Math.sin(ph)) - 0.64) * (0.45 + vnoise(th * fo.n * 1.1, dist * 2.3, fseed + 5) * 1.1);
}
/** How far outside a form (past its blend, m) its folds can't change what's carved: its height there has fallen
 * away by more than any form's blend. */
const FAR = 0.05;

/** A figure's frame on the screen: its point (u, v) in screen px, and back. */
export function sculptFrame(o: Pick<SculptOpts, 'k' | 'x' | 'y' | 'rot' | 'squash' | 'flip'>) {
  const c = Math.cos(o.rot ?? 0);
  const s = Math.sin(o.rot ?? 0);
  const sq = o.squash ?? 1;
  const fl = o.flip ? -1 : 1;
  const at = (u: number, v: number): V2 => {
    const dx = fl * u * o.k;
    const dy = -v * o.k;
    return [o.x + dx * c - dy * s, o.y + (dx * s + dy * c) * sq];
  };
  const uvOf = (px: number, py: number): V2 => {
    const dx = px - o.x;
    const dy = (py - o.y) / sq;
    return [(fl * (dx * c + dy * s)) / o.k, (dx * s - dy * c) / o.k];
  };
  return { at, uvOf };
}

/** Where a form reaches (its own frame), with a margin. */
function reach(f: Form, pad: number): V2[] {
  const r = Math.max(f.r, f.r1 ?? 0, f.ry ?? 0) + (f.blend ?? 0) + pad + (f.folds?.hem ?? 0) + (f.bulge?.[1] ?? 0);
  const out: V2[] = [];
  for (const [u, v] of f.b ? [f.a, f.b] : [f.a]) out.push([u - r, v - r], [u + r, v + r], [u - r, v + r], [u + r, v - r]);
  return out;
}

/** A box blur of a field (radius r px). */
export function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const n = r * 2 + 1;
  for (let j = 0; j < h; j++) {
    const row = j * w;
    let s = 0;
    for (let i = -r; i <= r; i++) s += src[row + Math.max(0, Math.min(w - 1, i))];
    for (let i = 0; i < w; i++) {
      tmp[row + i] = s / n;
      s += src[row + Math.min(w - 1, i + r + 1)] - src[row + Math.max(0, i - r)];
    }
  }
  for (let i = 0; i < w; i++) {
    let s = 0;
    for (let j = -r; j <= r; j++) s += tmp[Math.max(0, Math.min(h - 1, j)) * w + i];
    for (let j = 0; j < h; j++) {
      out[j * w + i] = s / n;
      s += tmp[Math.min(h - 1, j + r + 1) * w + i] - tmp[Math.max(0, j - r) * w + i];
    }
  }
  return out;
}

type FrameOpts = Pick<SculptOpts, 'k' | 'x' | 'y' | 'rot' | 'squash' | 'flip'>;

/** The box the forms fill on the screen (what sculpt() and carve() paint). */
export function sculptBox(forms: Form[], o: FrameOpts): Box {
  const { at } = sculptFrame(o);
  const pts = forms.flatMap((f) => reach(f, 0.02).map(([u, v]) => at(u, v)));
  const x0 = Math.floor(Math.min(...pts.map((p) => p[0])));
  const y0 = Math.floor(Math.min(...pts.map((p) => p[1])));
  const bw = Math.ceil(Math.max(...pts.map((p) => p[0]))) - x0 + 1;
  const bh = Math.ceil(Math.max(...pts.map((p) => p[1]))) - y0 + 1;
  return { x: x0, y: y0, w: bw, h: bh };
}

/** The forms carved, unlit: over its box (row by row), each pixel's height towards us (m), how far inside the stone
 * it is (m, negative inside), its material (MATS) and its point (u, v) of the figure. For a figure lit its own way
 * (sculpt() lights the rest). */
export interface Carving {
  box: Box;
  Hf: Float32Array;
  Sf: Float32Array;
  Mf: Uint8Array;
  U: Float32Array;
  V: Float32Array;
}
/** The materials' numbers in a Carving's Mf. */
export const MATS = MAT;

export function carve(forms: Form[], o: FrameOpts): Carving {
  const { at, uvOf } = sculptFrame(o);
  const box = sculptBox(forms, o);
  const { x: x0, y: y0, w: bw, h: bh } = box;
  const N = bw * bh;
  const NONE = -1e9;
  const Hf = new Float32Array(N).fill(NONE);
  const Sf = new Float32Array(N).fill(1e9);
  const Mf = new Uint8Array(N);
  const U = new Float32Array(N);
  const V = new Float32Array(N);
  for (let j = 0; j < bh; j++)
    for (let i = 0; i < bw; i++) {
      const [u, v] = uvOf(x0 + i + 0.5, y0 + j + 0.5);
      U[j * bw + i] = u;
      V[j * bw + i] = v;
    }

  for (const f of forms) {
    const fp = reach(f, 0.01).map(([u, v]) => at(u, v));
    const i0 = Math.max(0, Math.floor(Math.min(...fp.map((p) => p[0]))) - x0);
    const i1 = Math.min(bw, Math.ceil(Math.max(...fp.map((p) => p[0]))) - x0 + 1);
    const j0 = Math.max(0, Math.floor(Math.min(...fp.map((p) => p[1]))) - y0);
    const j1 = Math.min(bh, Math.ceil(Math.max(...fp.map((p) => p[1]))) - y0 + 1);
    const mat = MAT[f.mat ?? 'stone'];
    const bl = f.blend ?? 0;
    const w0 = f.w ?? 0;
    const ca = Math.cos(f.rot ?? 0);
    const sa = Math.sin(f.rot ?? 0);
    const ry = f.ry ?? f.r;
    const fo = f.folds;
    const fseed = fo?.seed ?? 0;
    const lb = f.b ? Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]) || 1e-6 : 0;
    const hemmed = !!(f.b && f.open && fo?.hem);
    for (let j = j0; j < j1; j++)
      for (let i = i0; i < i1; i++) {
        const o2 = j * bw + i;
        const u = U[o2];
        const v = V[o2];
        let q: number;
        let sd: number;
        let h: number;
        let ridge = 0;
        // (the folds' ridges, worked out first only where they move a hem; elsewhere only once we know the pixel is
        // near enough the form for them to matter)
        if (fo && hemmed) ridge = folds(fo, u, v, fseed);
        if (f.b) {
          const du = f.b[0] - f.a[0];
          const dv = f.b[1] - f.a[1];
          const sRaw = ((u - f.a[0]) * du + (v - f.a[1]) * dv) / (lb * lb);
          const s = clamp01(sRaw);
          const eu = u - f.a[0] - du * s;
          const ev = v - f.a[1] - dv * s;
          const d = Math.sqrt(eu * eu + ev * ev);
          const r = f.r + ((f.r1 ?? f.r) - f.r) * s + (f.bulge ? f.bulge[1] * Math.exp(-(((s - f.bulge[0]) / 0.3) ** 2)) : 0);
          const w = w0 + ((f.w1 ?? w0) - w0) * s;
          const rz = (f.rz ?? f.r) * (r / f.r);
          q = d / r;
          sd = d - r;
          if (f.open) {
            const lim = 1 + ((fo?.hem ?? 0) * ridge) / lb;
            sd = Math.max(sd, (sRaw - lim) * lb, -sRaw * lb);
          }
          h = q < 1 && sd <= 0 ? w + rz * Math.sqrt(1 - q * q) : w - rz * Math.max(0, q - 1) * 1.6 - Math.max(0, sd - bl) * 30;
        } else {
          const du = u - f.a[0];
          const dv = v - f.a[1];
          const xx = (du * ca + dv * sa) / f.r;
          const yy = (-du * sa + dv * ca) / ry;
          q = Math.sqrt(xx * xx + yy * yy);
          sd = (q - 1) * Math.min(f.r, ry);
          const rz = f.rz ?? Math.min(f.r, ry);
          h = q < 1 ? w0 + rz * (1 - q * q) ** (f.prof ?? 0.5) : w0 - rz * (q - 1) * 1.6 - Math.max(0, sd - bl) * 30;
          if (f.rim && q < 1 && q > 1 - f.rim[0]) h += f.rim[1] * Math.sin((Math.PI * (q - 1 + f.rim[0])) / f.rim[0]);
        }
        if (fo && !hemmed && sd < bl + FAR) ridge = folds(fo, u, v, fseed);
        if (fo) h += fo.amp * ridge;
        if (f.curl && q < 1) h += f.curl * 0.45 * knots(u / f.curl, v / f.curl, fseed + 31) * Math.min(1, (1 - q) * 4);
        if (f.cut) {
          if (q < 1 && Hf[o2] > NONE) Hf[o2] -= f.cut * (1 - q * q) * (1 - q * q);
          continue;
        }
        const prev = Hf[o2];
        if (f.drape !== undefined && prev > NONE) {
          // (only where the cloth is: past its edge what's under it shows as it was)
          if (sd >= 0) continue;
          Hf[o2] = smax(prev - f.drape, h, bl);
          Mf[o2] = mat;
        } else {
          if (h > prev) Mf[o2] = mat;
          Hf[o2] = prev > NONE ? smax(prev, h, bl) : h;
        }
        Sf[o2] = smin(Sf[o2], sd, bl * 0.5);
      }
  }
  return { box, Hf, Sf, Mf, U, V };
}

/** What a carved field is at a point of the figure (its own frame, m): its height towards us, how far inside it the
 *  point is (negative inside: its edge is where this crosses 0) and its material (MATS). */
export interface FieldPt {
  h: number;
  sd: number;
  m: number;
}

/** A figure carved from a field instead of forms (a creature's head lofted along its length, its profile and its
 *  thickness changing smoothly as it goes, so it reads as one body, not shapes joined): `field` at each pixel's point
 *  of the figure in `uv` (its own frame, m; a box round it), or null where there's nothing. Light it with sculpt()'s
 *  light (`sculptCarving`). */
export function carveField(uv: Box, o: FrameOpts, field: (u: number, v: number) => FieldPt | null): Carving {
  const { at, uvOf } = sculptFrame(o);
  const pts = [at(uv.x, uv.y), at(uv.x + uv.w, uv.y), at(uv.x, uv.y + uv.h), at(uv.x + uv.w, uv.y + uv.h)];
  const x0 = Math.floor(Math.min(...pts.map((p) => p[0])));
  const y0 = Math.floor(Math.min(...pts.map((p) => p[1])));
  const box: Box = { x: x0, y: y0, w: Math.ceil(Math.max(...pts.map((p) => p[0]))) - x0 + 1, h: Math.ceil(Math.max(...pts.map((p) => p[1]))) - y0 + 1 };
  const N = box.w * box.h;
  const Hf = new Float32Array(N).fill(-1e9);
  const Sf = new Float32Array(N).fill(1e9);
  const Mf = new Uint8Array(N);
  const U = new Float32Array(N);
  const V = new Float32Array(N);
  for (let j = 0; j < box.h; j++)
    for (let i = 0; i < box.w; i++) {
      const o2 = j * box.w + i;
      const [u, v] = uvOf(x0 + i + 0.5, y0 + j + 0.5);
      U[o2] = u;
      V[o2] = v;
      const f = field(u, v);
      if (!f) continue;
      Hf[o2] = f.h;
      Sf[o2] = f.sd;
      Mf[o2] = f.m;
    }
  return { box, Hf, Sf, Mf, U, V };
}

/** How much of each pixel the stone covers (its edge antialiased), and a soft blur of its height for the occlusion
 * (deep in a crease the blur stands above it). */
export function coverage(cv: Carving, k: number): { alpha: Float32Array; blur: Float32Array } {
  const { Hf, Sf, box } = cv;
  const bw = box.w;
  const bh = box.h;
  const N = bw * bh;
  const alpha = new Float32Array(N);
  const Hc = new Float32Array(N);
  let floorH = 1e9;
  for (let o2 = 0; o2 < N; o2++) {
    alpha[o2] = clamp01(0.5 - Sf[o2] * k);
    if (alpha[o2] > 0) floorH = Math.min(floorH, Hf[o2]);
  }
  for (let o2 = 0; o2 < N; o2++) Hc[o2] = alpha[o2] > 0 ? Hf[o2] : floorH;
  const rb = Math.max(1, Math.round(0.045 * k));
  const blur = boxBlur(boxBlur(Hc, bw, bh, rb), bw, bh, rb);
  return { alpha, blur };
}

/** The forms carved and lit: a canvas the size of the box they fill on the screen (draw it at box.x, box.y). */
export function sculpt(forms: Form[], o: SculptOpts): { canvas: HTMLCanvasElement; box: Box } {
  return sculptCarving(carve(forms, o), o);
}

/** A carving (carve(), carveField()) lit and weathered as sculpt() lights its forms. */
export function sculptCarving(cv: Carving, o: SculptOpts): { canvas: HTMLCanvasElement; box: Box } {
  const { k } = o;
  if (o.relief) {
    const rel = o.relief;
    const Hr = new Float32Array(cv.Hf);
    for (let o2 = 0; o2 < Hr.length; o2++) if (cv.Sf[o2] < 0.5 / k) Hr[o2] += rel(cv.U[o2], cv.V[o2], cv.Mf[o2]);
    cv = { ...cv, Hf: Hr };
  }
  const { box, Hf, Sf, Mf, U, V } = cv;
  const { x: x0, y: y0, w: bw, h: bh } = box;
  const { alpha, blur } = coverage(cv, k);
  const lamps = o.lamps.map((l) => ({ ...l, dir: l.dir ? norm3(l.dir) : undefined, wrap: l.wrap ?? 0.35 }));
  // (the sheen is off the first lamp that has a direction)
  const keyLamp = lamps.find((l) => l.dir);
  const key = keyLamp?.dir ?? norm3([-0.5, -0.6, 0.6]);
  const keyCol = keyLamp?.col ?? [1, 1, 1];
  const half = norm3([key[0], key[1], key[2] + 1]);
  const [c, g] = makeCanvas(bw, bh);
  const img = g.createImageData(bw, bh);
  const d = img.data;
  const seed = o.seed;
  const air = o.air ?? [0, 0, 0];
  const airK = o.airK ?? 0;
  const ink = o.ink ?? 0.5;
  const aoK = o.ao ?? 1;
  const mossC = o.mossCol ?? [0.3, 0.36, 0.16];
  const edgeDrop = 2.5 / k;
  for (let j = 0; j < bh; j++)
    for (let i = 0; i < bw; i++) {
      const o2 = j * bw + i;
      const a = alpha[o2];
      if (a <= 0) continue;
      const u = U[o2];
      const v = V[o2];
      const m = Mf[o2];
      const h0 = Hf[o2];
      const hl = i > 0 && alpha[o2 - 1] > 0 ? Hf[o2 - 1] : h0 - edgeDrop;
      const hr = i < bw - 1 && alpha[o2 + 1] > 0 ? Hf[o2 + 1] : h0 - edgeDrop;
      const ht = j > 0 && alpha[o2 - bw] > 0 ? Hf[o2 - bw] : h0 - edgeDrop;
      const hd = j < bh - 1 && alpha[o2 + bw] > 0 ? Hf[o2 + bw] : h0 - edgeDrop;
      let gx = ((hl - hr) / 2) * k;
      let gy = ((ht - hd) / 2) * k;
      if (m === 3) {
        // a fracture: rough, fresh stone
        gx += (vnoise(u * 90, v * 90, seed + 7) - 0.5) * 1.4;
        gy += (vnoise(u * 90 + 5, v * 90, seed + 8) - 0.5) * 1.4;
      }
      const nl = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      const nx = gx * nl;
      const ny = gy * nl;
      const nz = nl;
      const occ = Math.max(0.35, Math.min(1.12, 1 + (h0 - blur[o2]) * 9 * aoK));
      // the stone: mottled, weathered
      // (mottled at two scales, a fine grain, and pitted where the weather has eaten into it)
      let alb = 0.86 + (fbm(u * 3.1 + seed, v * 3.1, 3, seed) - 0.5) * 0.36 + (vnoise(u * 40, v * 40, seed + 2) - 0.5) * 0.1 + (vnoise(u * 160, v * 160, seed + 3) - 0.5) * 0.14 * (o.grain ?? 1);
      if (m !== 3) alb *= 1 - 0.45 * smooth(0.78, 0.86, vnoise(u * 70 + seed, v * 70, seed + 4)) * (o.pits ?? 0);
      if (m === 1) alb *= 0.9;
      if (m === 3) alb *= 1.12;
      const base = o.albedo ? o.albedo(u, v, m) : o.stone;
      let R = base[0] * alb;
      let G = base[1] * alb;
      let B = base[2] * alb;
      if (m !== 3) {
        // (thin, running down a little way and fading: rain off the tops)
        const st = smooth(0.6, 0.86, vnoise(u * 42 + seed, v * 1.6, seed + 11)) * smooth(0.4, 0.75, vnoise(u * 11, v * 3.2, seed + 12)) * (o.streaks ?? 0);
        const dk = 1 - 0.45 * st;
        R *= dk;
        G *= dk;
        B *= dk;
        const top = clamp01(-ny * 1.6 - 0.15) + clamp01((0.92 - occ) * 3);
        const mo = smooth(0.45, 0.72, fbm(u * 7 + seed, v * 7, 3, seed + 13)) * clamp01(top) * (o.moss ?? 0);
        R += (mossC[0] - R) * mo;
        G += (mossC[1] - G) * mo;
        B += (mossC[2] - B) * mo;
        const li = smooth(0.74, 0.8, vnoise(u * 22 + seed, v * 22, seed + 17)) * (o.lichen ?? 0);
        R += (0.82 - R) * li;
        G += (0.76 - G) * li;
        B += (0.56 - B) * li;
      }
      // the light
      let LR = o.ambient[0];
      let LG = o.ambient[1];
      let LB = o.ambient[2];
      for (const l of lamps) {
        let lx: number;
        let ly: number;
        let lz: number;
        let fall = 1;
        if (l.dir) [lx, ly, lz] = l.dir;
        else {
          const p = l.at!;
          lx = p[0] - (x0 + i);
          ly = p[1] - (y0 + j);
          lz = p[2] - h0 * k;
          const dd = Math.sqrt(lx * lx + ly * ly + lz * lz) || 1;
          lx /= dd;
          ly /= dd;
          lz /= dd;
          const rr = dd / (l.reach ?? 300);
          fall = 1 / (1 + rr * rr);
        }
        const nd = Math.max(0, (nx * lx + ny * ly + nz * lz + l.wrap) / (1 + l.wrap)) * fall;
        LR += l.col[0] * nd;
        LG += l.col[1] * nd;
        LB += l.col[2] * nd;
      }
      R *= LR * occ;
      G *= LG * occ;
      B *= LB * occ;
      if (o.sheen || o.wet) {
        const nh = Math.max(0, nx * half[0] + ny * half[1] + nz * half[2]);
        const sp = ((o.sheen ? nh ** (o.gloss ?? 18) * o.sheen : 0) + (o.wet ? nh ** o.wet[1] * o.wet[0] : 0)) * occ;
        R += sp * keyCol[0];
        G += sp * keyCol[1];
        B += sp * keyCol[2];
      }
      R += (air[0] - R) * airK;
      G += (air[1] - G) * airK;
      B += (air[2] - B) * airK;
      const e = (1 - smooth(0.4, 1.5, -Sf[o2] * k)) * ink;
      R *= 1 - e;
      G *= 1 - e;
      B *= 1 - e;
      const q4 = o2 * 4;
      d[q4] = Math.min(255, R * 255);
      d[q4 + 1] = Math.min(255, G * 255);
      d[q4 + 2] = Math.min(255, B * 255);
      d[q4 + 3] = a * 255;
    }
  g.putImageData(img, 0, 0);
  return { canvas: c, box };
}
