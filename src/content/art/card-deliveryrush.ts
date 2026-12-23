// Delivery Rush's card (Rare: a still and one idle beat; the feet budget re-gate's DR5, the chute; painted in Rare
// batch 30, 2026-12-17). The card pays tips for a wave cleared in under 20 s, so: in a dark parcel depot at night a
// pizza box whips round the last bend of a polished steel spiral chute, the timer on its lid at 19 s, and coins burst
// out of the chute's end. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the timer's red glow on the box's lid. It lights the
// steel round the box (the trough's walls, its rolled lips, the streaks the box has left on the polish) and falls away
// into a blue dark; the depot's one overhead lamp is small and dim, only catching the box's near edges and a cool
// line along the steel. The chute and the box are modelled in 3D and painted pixel by pixel once in the still: a
// small z-buffered rasteriser (two samples a texel each way) over the chute's swept dish section, its rolled lips,
// its guard rail on posts, the spiral's post and brackets, and the box; each pixel shaded as polished steel (the dark
// depot, the red glow, the lamp and the coins' gold reflected in it, brushed along the run) or printed cardboard (a
// pizza beside the timer, a grease spot), an ink line where depth or material jumps.
//
// Far to near: the depot, the lamp, the chute, the speed lines and the coins (still); the box with its shadow and the
// red it spills on the steel (a sprite that whips in round the bend). Live (top): the speed streaks flaring behind it, a
// burst of coins out of the chute's end. All loop (the ambient): streaks of light sliding back up the polish behind
// the box, the timer's red light breathing on the steel, the coins winking as they spin, dust drifting in the lamp's
// cone.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, flash, rareLive, spring } from '../../art/scene/rare';
import { coin, twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, type CardSprite, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

type V3 = [number, number, number];
type RGB = [number, number, number];

const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const mixc = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** A soft shoulder for bright values (a hot light rolls off to white rather than clipping). */
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));

// ——— noise ———

function hash(i: number, j: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function vnoise(x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, oct = 4): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let o = 0; o < oct; o++) {
    s += a * vnoise(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s / (1 - 0.5 ** oct);
}

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…255, alpha 0…1); the result is laid over what's painted. */
function pixels(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, px: (x: number, y: number, out: Float32Array) => void): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const I0 = Math.floor(m.e + box.x * k);
  const J0 = Math.floor(m.f + box.y * k);
  const NI = Math.ceil(box.w * k) + 2;
  const NJ = Math.ceil(box.h * k) + 2;
  const [cv, cx] = makeCanvas(NI, NJ);
  const img = cx.createImageData(NI, NJ);
  const d = img.data;
  const out = new Float32Array(4);
  for (let j = 0; j < NJ; j++) {
    const y = (J0 + j + 0.5 - m.f) / k;
    for (let i = 0; i < NI; i++) {
      const x = (I0 + i + 0.5 - m.e) / k;
      out[3] = 0;
      px(x, y, out);
      if (out[3] <= 0) continue;
      const q = (j * NI + i) * 4;
      d[q] = out[0];
      d[q + 1] = out[1];
      d[q + 2] = out[2];
      d[q + 3] = Math.min(1, out[3]) * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

// ——— the camera ———

/** The camera (metres; up +y): where it stands, what it looks at, its focal length (card units) and the picture's
 *  middle. */
const CAM: V3 = [-0.25, 1.6, 1.95];
const AIM: V3 = [-0.05, 0.05, 0.72];
const FOCAL = 480;
const CX = 246;
const CY = 134;
const FWD = norm(sub(AIM, CAM));
const RIGHT = norm(cross(FWD, [0, 1, 0]));
const UP = cross(RIGHT, FWD);

/** A point on the card: [x, y, depth along the view]. */
function project(p: V3): V3 {
  const d = sub(p, CAM);
  const z = dot(d, FWD);
  return [CX + (FOCAL * dot(d, RIGHT)) / z, CY - (FOCAL * dot(d, UP)) / z, z];
}

// ——— the chute ———

/** The spiral: its centreline's radius about the post (x 0, z 0), how far it drops a radian, the trough's radius and
 *  its walls' height above the round floor, the steel's thickness, and how far it banks on the bend. */
const R = 1.05;
const PITCH = 0.2;
const TR = 0.42;
const THICK = 0.04;
const BANK = 0.08;
/** The run: down the spiral from PHI_TOP to PHI_END (φ 0 nearest us), then straight on for RUN metres to its end. */
const PHI_TOP = 3.6;
const PHI_END = -0.25;
const RUN = 0.12;

/** The centreline at φ, its outward and up section axes (banked) and its direction of travel. */
function spiralFrame(phi: number): { p: V3; a: V3; b: V3; t: V3 } {
  const p: V3 = [R * Math.sin(phi), PITCH * phi, R * Math.cos(phi)];
  const nr: V3 = [Math.sin(phi), 0, Math.cos(phi)];
  const bank = BANK * smooth(PHI_END - 0.05, PHI_END + 0.5, phi);
  const a = add(mul(nr, Math.cos(bank)), [0, Math.sin(bank), 0]);
  const b = add(mul(nr, -Math.sin(bank)), [0, Math.cos(bank), 0]);
  // travel: φ decreasing
  const t = norm([-R * Math.cos(phi), -PITCH, R * Math.sin(phi)]);
  return { p, a, b, t };
}

/** The frame on the run out past the spiral's end, s metres along it. */
function runFrame(s: number): { p: V3; a: V3; b: V3; t: V3 } {
  const f = spiralFrame(PHI_END);
  // flattening out as it runs, its section the spiral's last
  const t = norm([f.t[0], f.t[1] * 0.6, f.t[2]]);
  return { p: add(f.p, mul(t, s)), a: f.a, b: f.b, t };
}

/** The section: a shallow round dish (ARC either side of its floor), the inner face from the left lip down round the
 *  floor and up to the right lip (a, b in metres, with the normal into the trough), the outer face offset THICK behind
 *  it. */
const ARC = 1.2;
const SECTION: { a: number; b: number; na: number; nb: number }[] = Array.from({ length: 29 }, (_, i) => {
  const al = -ARC + (i / 28) * 2 * ARC;
  return { a: TR * Math.sin(al), b: TR - TR * Math.cos(al), na: -Math.sin(al), nb: Math.cos(al) };
});

/** Materials. */
const M_STEEL = 1;
const M_LIP = 2;
const M_OUTER = 3;
const M_POST = 4;
const M_BOX = 5;
const M_LID = 6;

interface Vert {
  p: V3;
  n: V3;
  u: number;
  v: number;
}
interface Tri {
  a: Vert;
  b: Vert;
  c: Vert;
  m: number;
}

/** A strip of quads between two rings of vertices. */
function strip(out: Tri[], r0: Vert[], r1: Vert[], m: number): void {
  for (let i = 0; i + 1 < r0.length; i++) {
    out.push({ a: r0[i], b: r1[i], c: r1[i + 1], m });
    out.push({ a: r0[i], b: r1[i + 1], c: r0[i + 1], m });
  }
}

/** The guard rail along the chute's inner (far) edge: where it runs in the section, and its tube's radius. */
const RAIL_A = -TR * Math.sin(ARC) - 0.02;
const RAIL_B = TR * (1 - Math.cos(ARC)) + 0.17;
const RAIL_R = 0.016;

/** A ring of the rail's tube round its point in a frame. */
function railRing(f: { p: V3; a: V3; b: V3 }, u: number): Vert[] {
  const c = add(f.p, add(mul(f.a, RAIL_A), mul(f.b, RAIL_B)));
  return Array.from({ length: 9 }, (_, i) => {
    const t = (i / 8) * TAU;
    const n = norm(add(mul(f.a, Math.cos(t)), mul(f.b, Math.sin(t))));
    return { p: add(c, mul(n, RAIL_R)), n, u, v: i / 8 };
  });
}

/** A post from the inner lip up to the rail. */
function postAt(tris: Tri[], f: { p: V3; a: V3; b: V3; t: V3 }): void {
  const e = SECTION[0];
  const foot = add(f.p, add(mul(f.a, e.a - 0.01), mul(f.b, e.b)));
  const top = add(f.p, add(mul(f.a, RAIL_A), mul(f.b, RAIL_B)));
  const side = norm(cross(f.t, sub(top, foot)));
  const ring = (c: V3): Vert[] =>
    Array.from({ length: 9 }, (_, i) => {
      const t = (i / 8) * TAU;
      const n = norm(add(mul(side, Math.cos(t)), mul(f.t, Math.sin(t))));
      return { p: add(c, mul(n, 0.011)), n, u: 0, v: i / 8 };
    });
  strip(tris, ring(foot), ring(top), M_POST);
}

/** The chute's mesh: its inner face, its rolled lips and its outer face along the run, the run's open end. */
function chuteTris(): Tri[] {
  const tris: Tri[] = [];
  const frames: { f: { p: V3; a: V3; b: V3; t: V3 }; u: number }[] = [];
  const NS = 260;
  let u = 0;
  let last: V3 | null = null;
  for (let i = 0; i <= NS; i++) {
    const f = spiralFrame(PHI_TOP + (PHI_END - PHI_TOP) * (i / NS));
    if (last) u += Math.hypot(...sub(f.p, last));
    last = f.p;
    frames.push({ f, u });
  }
  for (let i = 1; i <= 8; i++) {
    const f = runFrame((RUN * i) / 8);
    u += RUN / 8;
    frames.push({ f, u });
  }
  const at = (f: { p: V3; a: V3; b: V3 }, a: number, b: number): V3 => add(f.p, add(mul(f.a, a), mul(f.b, b)));
  const dir = (f: { a: V3; b: V3 }, a: number, b: number): V3 => norm(add(mul(f.a, a), mul(f.b, b)));
  let prev: { inner: Vert[]; outer: Vert[]; lipL: Vert[]; lipR: Vert[]; rail: Vert[] } | null = null;
  let lastPost = -1;
  for (const { f, u: uu } of frames) {
    const inner = SECTION.map((s, k) => ({ p: at(f, s.a, s.b), n: dir(f, s.na, s.nb), u: uu, v: k / (SECTION.length - 1) }));
    const outer = SECTION.map((s, k) => ({ p: at(f, s.a - s.na * THICK, s.b - s.nb * THICK), n: dir(f, -s.na, -s.nb), u: uu, v: k / (SECTION.length - 1) }));
    const lip = (side: number): Vert[] => {
      // rolled over the dish's edge: from the inner face, out past the edge, round to the outer face
      const e = SECTION[side < 0 ? 0 : SECTION.length - 1];
      const ta = side * Math.cos(ARC);
      const tb = Math.sin(ARC);
      const ca = e.a - (e.na * THICK) / 2;
      const cb = e.b - (e.nb * THICK) / 2;
      const out: Vert[] = [];
      for (let j = 0; j <= 6; j++) {
        const th = (j / 6) * Math.PI;
        const na = e.na * Math.cos(th) + ta * Math.sin(th);
        const nb = e.nb * Math.cos(th) + tb * Math.sin(th);
        out.push({ p: at(f, ca + (na * THICK) / 2, cb + (nb * THICK) / 2), n: dir(f, na, nb), u: uu, v: j / 6 });
      }
      return out;
    };
    const cur = { inner, outer, lipL: lip(-1), lipR: lip(1), rail: railRing(f, uu) };
    if (prev) {
      strip(tris, prev.inner, cur.inner, M_STEEL);
      strip(tris, prev.outer, cur.outer, M_OUTER);
      strip(tris, prev.lipL, cur.lipL, M_LIP);
      strip(tris, prev.lipR, cur.lipR, M_LIP);
      strip(tris, prev.rail, cur.rail, M_POST);
    }
    // the rail's posts, every so often
    if (uu - lastPost > 0.34) {
      lastPost = uu;
      postAt(tris, f);
    }
    prev = cur;
  }
  // the run's open end: the steel's cut edge
  if (prev) {
    const t = frames[frames.length - 1].f.t;
    const ring = (vs: Vert[]) => vs.map((v) => ({ ...v, n: t }));
    strip(tris, ring(prev.inner), ring(prev.outer), M_LIP);
  }
  return tris;
}

/** The spiral's post (a steel column on the axis) and the brackets out from it to the chute's floor. */
function postTris(): Tri[] {
  const tris: Tri[] = [];
  const ring = (y: number, r: number): Vert[] =>
    Array.from({ length: 17 }, (_, i) => {
      const a = (i / 16) * TAU;
      return { p: [Math.cos(a) * r, y, Math.sin(a) * r], n: [Math.cos(a), 0, Math.sin(a)], u: y, v: i / 16 };
    });
  strip(tris, ring(-2.5, 0.09), ring(4, 0.09), M_POST);
  for (const phi of [Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75, Math.PI * 2.4]) {
    const f = spiralFrame(phi);
    const foot = add(f.p, mul(f.b, -THICK));
    const y = foot[1] - 0.02;
    // a square-ish arm: a thin cylinder along the radius
    const dirr = norm([foot[0], 0, foot[2]]);
    const side = cross(dirr, [0, 1, 0]);
    const tube = (s: number): Vert[] =>
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8) * TAU;
        const n = norm(add(mul(side, Math.cos(a)), [0, Math.sin(a), 0]));
        return { p: add(add(mul(dirr, s), [0, y, 0]), mul(n, 0.03)), n, u: s, v: i / 8 };
      });
    strip(tris, tube(0.05), tube(Math.hypot(foot[0], foot[2])), M_POST);
  }
  return tris;
}

// ——— the box ———

/** The box rides the bend at φ BOX_PHI, thrown up the far wall by the turn (leaning BOX_LEAN, rad, across the
 *  section), skewed BOX_YAW off the run; its size (along, across, high). Flat across a round trough, it rides on its
 *  two edges (a chord of the floor's circle). */
const BOX_PHI = 0.2;
const BOX_LEAN = -0.16;
const BOX_YAW = 0.2;
const BOX_SIZE: V3 = [0.6, 0.58, 0.11];

/** The box's frame: its middle (on its bottom), its long axis, across, up. */
const BOXF = (() => {
  const f = spiralFrame(BOX_PHI);
  const al = BOX_LEAN;
  // its bottom a chord of the floor's circle (the section's middle at b = TR), its corners just clear of the steel
  const half = (BOX_SIZE[1] / 2) * Math.cos(BOX_YAW) + (BOX_SIZE[0] / 2) * Math.abs(Math.sin(BOX_YAW));
  const dist = Math.sqrt(TR * TR - half * half) - 0.01;
  const up = norm(add(mul(f.a, -Math.sin(al)), mul(f.b, Math.cos(al))));
  const acr0 = norm(add(mul(f.a, Math.cos(al)), mul(f.b, Math.sin(al))));
  const t0 = norm(cross(acr0, up));
  const cy = Math.cos(BOX_YAW);
  const sy = Math.sin(BOX_YAW);
  const along = norm(add(mul(t0, cy), mul(acr0, sy)));
  const across = norm(cross(up, along));
  const o = add(f.p, add(mul(f.a, dist * Math.sin(al)), mul(f.b, TR - dist * Math.cos(al))));
  return { o, along, across, up, travel: f.t };
})();

/** A point of the box from its own coordinates (x along −½…½, y across −½…½, z 0…1 up) in metres. */
function boxPt(x: number, y: number, z: number): V3 {
  return add(BOXF.o, add(mul(BOXF.along, x * BOX_SIZE[0]), add(mul(BOXF.across, y * BOX_SIZE[1]), mul(BOXF.up, z * BOX_SIZE[2]))));
}

/** The box's six faces (the lid its own material, its uv across the lid; the sides' uv round them for the print). */
function boxTris(): Tri[] {
  const tris: Tri[] = [];
  const face = (c: [V3, V3, V3, V3], n: V3, m: number, uv: [number, number][]) => {
    const vs = c.map((p, i) => ({ p, n, u: uv[i][0], v: uv[i][1] }));
    tris.push({ a: vs[0], b: vs[1], c: vs[2], m });
    tris.push({ a: vs[0], b: vs[2], c: vs[3], m });
  };
  const P = boxPt;
  const sq: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
  face([P(-0.5, -0.5, 1), P(0.5, -0.5, 1), P(0.5, 0.5, 1), P(-0.5, 0.5, 1)], BOXF.up, M_LID, sq);
  face([P(-0.5, -0.5, 0), P(0.5, -0.5, 0), P(0.5, -0.5, 1), P(-0.5, -0.5, 1)], mul(BOXF.across, -1), M_BOX, sq);
  face([P(-0.5, 0.5, 0), P(0.5, 0.5, 0), P(0.5, 0.5, 1), P(-0.5, 0.5, 1)], BOXF.across, M_BOX, sq);
  face([P(-0.5, -0.5, 0), P(-0.5, 0.5, 0), P(-0.5, 0.5, 1), P(-0.5, -0.5, 1)], mul(BOXF.along, -1), M_BOX, sq);
  face([P(0.5, -0.5, 0), P(0.5, 0.5, 0), P(0.5, 0.5, 1), P(0.5, -0.5, 1)], BOXF.along, M_BOX, sq);
  face([P(-0.5, -0.5, 0), P(0.5, -0.5, 0), P(0.5, 0.5, 0), P(-0.5, 0.5, 0)], mul(BOXF.up, -1), M_BOX, sq);
  return tris;
}

// ——— the lights ———

/** The timer's glow (the one light): just over the lid's display. */
const TIMER_UV: [number, number] = [0.38, 0.5];
/** The printed pizza on the lid, beside the timer (uv, radius). */
const LOGO = { u: 0.81, v: 0.5, r: 0.11 };
const LIGHT_P: V3 = add(boxPt(TIMER_UV[0] - 0.5, TIMER_UV[1] - 0.5, 1), mul(BOXF.up, 0.12));
const LIGHT_C: RGB = [1.0, 0.16, 0.08];
/** The overhead lamp (small, dim, cool-white), high up and to the left. */
const LAMP_P: V3 = [-1.2, 3.4, 1.4];
const LAMP_C: RGB = [0.62, 0.7, 0.86];
/** The dark's fill from above (a blue night through the roof lights). */
const FILL_C: RGB = [0.05, 0.09, 0.2];

const LIT = project(LIGHT_P);
const L = keyLight({ x: LIT[0], y: LIT[1], col: '#ff3a26', reach: 230, dark: '#030818', fill: '#1a2c58', hot: '#ffe2d8', rimCol: '#ff8a70' });
/** The lamp on the card. */
const LAMP_S = { x: 120, y: 10 };

/** The run (metres along) where the box sits, for the streaks it leaves behind it. */
const BOX_U = (() => {
  let u = 0;
  let last: V3 | null = null;
  const NS = 600;
  for (let i = 0; i <= NS; i++) {
    const phi = PHI_TOP + (BOX_PHI - PHI_TOP) * (i / NS);
    const p = spiralFrame(phi).p;
    if (last) u += Math.hypot(...sub(p, last));
    last = p;
  }
  return u;
})();

/** Is the way from p to the lamp blocked by the box (a slab test in the box's frame)? */
function boxShadow(p: V3, to: V3): number {
  const d = sub(to, p);
  const o = sub(p, BOXF.o);
  let t0 = 0;
  let t1 = 1;
  const axes: [V3, number, number][] = [
    [BOXF.along, -BOX_SIZE[0] / 2, BOX_SIZE[0] / 2],
    [BOXF.across, -BOX_SIZE[1] / 2, BOX_SIZE[1] / 2],
    [BOXF.up, 0, BOX_SIZE[2]],
  ];
  for (const [ax, lo, hi] of axes) {
    const od = dot(o, ax);
    const dd = dot(d, ax);
    if (Math.abs(dd) < 1e-9) {
      if (od < lo || od > hi) return 0;
      continue;
    }
    let a = (lo - od) / dd;
    let b = (hi - od) / dd;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t0 > t1) return 0;
  }
  return 1;
}

/** How near the box p is (0 far … 1 under its edge): the contact's occlusion on the trough. */
function boxOcclusion(p: V3): number {
  const o = sub(p, BOXF.o);
  const x = Math.abs(dot(o, BOXF.along)) - BOX_SIZE[0] / 2;
  const y = Math.abs(dot(o, BOXF.across)) - BOX_SIZE[1] / 2;
  const z = dot(o, BOXF.up);
  const d = Math.hypot(Math.max(0, x), Math.max(0, y)) + Math.max(0, z - BOX_SIZE[2]) * 0.5;
  // under it (its bottom faces the floor a hand's width away): the shadow, firm at its footprint, soft past it
  return (1 - smooth(0, 0.1, d)) * (z < 0 ? 1 - smooth(0.12, 0.34, -z) : 1 - smooth(0.02, 0.1, z));
}

/** Just outside the box's footprint on the floor under it (0…1): where its glow spills down round its edges. */
function boxRing(p: V3): number {
  const o = sub(p, BOXF.o);
  const x = Math.abs(dot(o, BOXF.along)) - BOX_SIZE[0] / 2;
  const y = Math.abs(dot(o, BOXF.across)) - BOX_SIZE[1] / 2;
  const z = dot(o, BOXF.up);
  if (z > 0.02 || z < -0.4) return 0;
  const d = Math.hypot(Math.max(0, x), Math.max(0, y));
  return smooth(0, 0.03, d) * (1 - smooth(0.04, 0.22, d));
}

// ——— shading ———

/** The depot's light reflected in polished steel along a direction: the blue dark (lighter up towards the roof
 *  lights), the lamp's small hot spot and its long strip lights, the timer's red. */
function envAt(r: V3, p: V3, aniso: number): RGB {
  const up = r[1];
  let c: RGB = mixc([6, 10, 24], [34, 52, 96], smooth(-0.3, 0.9, up));
  // the roof's long strip windows: bands across the reflection, smeared by the brushing
  const band = Math.sin(r[0] * 9 + r[2] * 4 + aniso * 2.2);
  c = mixc(c, [70, 96, 150], smooth(0.75, 0.98, band) * smooth(0.1, 0.6, up) * 0.6);
  // the lamp
  const tl = norm(sub(LAMP_P, p));
  const sl = Math.max(0, dot(r, tl));
  c = [c[0] + 255 * LAMP_C[0] * sl ** 90 * 1.2, c[1] + 255 * LAMP_C[1] * sl ** 90 * 1.2, c[2] + 255 * LAMP_C[2] * sl ** 90 * 1.2];
  // the timer's red: a wide lobe, stronger the nearer the box
  const dl = sub(LIGHT_P, p);
  const dd = Math.hypot(...dl);
  const tr = mul(dl, 1 / dd);
  const sr = Math.max(0, dot(r, tr));
  const fall = 1 / (1 + (dd / 0.55) ** 2);
  const lobe = sr ** 14 * 2.4 + sr ** 3 * 0.5;
  c = [c[0] + 255 * LIGHT_C[0] * lobe * fall * 1.5, c[1] + 255 * LIGHT_C[1] * lobe * fall * 1.5, c[2] + 255 * LIGHT_C[2] * lobe * fall * 1.5];
  return c;
}

/** The red light's diffuse reach at p with normal n. */
function redAt(p: V3, n: V3): number {
  const dl = sub(LIGHT_P, p);
  const dd = Math.hypot(...dl);
  return Math.max(0, dot(n, mul(dl, 1 / dd))) / (1 + (dd / 0.5) ** 2);
}

/** Shade one pixel: its point, normal, uv, material and the view's direction to it. */
function shade(p: V3, n0: V3, u: number, v: number, m: number, view: V3): RGB {
  let n = n0;
  // a face turned away from us is its back: light its other side
  if (dot(n, view) > 0) n = mul(n, -1);
  const r = sub(view, mul(n, 2 * dot(view, n)));
  const fres = 0.55 + 0.45 * (1 - Math.max(0, -dot(view, n))) ** 3;
  const lampDir = norm(sub(LAMP_P, p));
  const lampLam = Math.max(0, dot(n, lampDir));
  const red = redAt(p, n);
  if (m === M_STEEL || m === M_LIP || m === M_OUTER || m === M_POST) {
    // polished steel: brushed along the run (u), the box's streaks on it behind the box
    const aniso = m === M_POST ? fbm(v * 30, p[1] * 2, 2) : fbm(u * 1.2, v * 90, 3);
    let c = envAt(r, p, aniso);
    const brush = 0.82 + 0.36 * vnoise(u * 2.5, v * 140);
    c = [c[0] * brush * fres, c[1] * brush * fres, c[2] * brush * fres];
    // a little diffuse: the red on the walls round the box, the dark's fill
    const amb = 0.5 + 0.5 * Math.max(0, n[1]);
    c = [c[0] + 70 * red + 255 * FILL_C[0] * amb * 0.5, c[1] + 12 * red + 255 * FILL_C[1] * amb * 0.5, c[2] + 8 * red + 255 * FILL_C[2] * amb * 0.5];
    if (m === M_STEEL) {
      // the streaks the box has left: hot red lines along the run behind it, fading back up the bend
      const back = u - (BOX_U - BOX_SIZE[0] * 0.3);
      if (back < 0 && back > -1.6) {
        const fade = smooth(-1.6, -0.15, back) * (1 - smooth(-0.15, 0.05, back));
        const lane = Math.abs(v - 0.5);
        const lines = smooth(0.5, 0.95, vnoise(v * 70, 0.3)) * smooth(0.36, 0.1, lane);
        const s = lines * fade;
        c = [c[0] + 255 * s * 1.0, c[1] + 120 * s * 0.8, c[2] + 90 * s * 0.6];
      }
    }
    if (m === M_LIP) {
      // the rolled lip: a crisp lamp line and the red along its top
      const top = Math.max(0, n[1]);
      c = [c[0] + 110 * top * lampLam + 120 * red, c[1] + 130 * top * lampLam + 20 * red, c[2] + 170 * top * lampLam + 14 * red];
    }
    if (m === M_OUTER) c = [c[0] * 0.55, c[1] * 0.6, c[2] * 0.7];
    // the coins' burst at the run's end: a warm gold light on the steel round the mouth
    {
      const dg = sub(END_P, p);
      const dd = Math.hypot(...dg);
      const lam = 0.35 + 0.65 * Math.max(0, dot(n, mul(dg, 1 / dd)));
      const g = lam / (1 + (dd / 0.22) ** 2);
      const sp = Math.max(0, dot(r, mul(dg, 1 / dd))) ** 12 * 2;
      c = [c[0] + 255 * (0.55 * g + sp * g), c[1] + 170 * (0.55 * g + sp * g), c[2] + 60 * (0.55 * g + sp * g)];
    }
    return [tone(c[0]), tone(c[1]), tone(c[2])];
  }
  // cardboard
  return boxShade(p, n, u, v, m, view, lampLam, red);
}

/** The box's cardboard (white board printed red, its sides corrugated kraft) and the lid's timer. */
function boxShade(p: V3, n: V3, u: number, v: number, m: number, view: V3, lampLam: number, red: number): RGB {
  let alb: RGB;
  let emit: RGB = [0, 0, 0];
  const edge = Math.min(u, 1 - u, v, 1 - v);
  if (m === M_LID) {
    alb = mixc([214, 200, 178], [184, 168, 142], fbm(u * 14, v * 14, 4));
    // the board's fibres and a scuff or two from the chute
    alb = mixc(alb, [150, 130, 104], smooth(0.62, 0.8, fbm(u * 3 + 7, v * 30, 3)) * 0.35);
    // a little darker towards its edges (the board's bow)
    alb = mixc(alb, [120, 104, 84], (1 - smooth(0, 0.3, edge)) * 0.25);
    // the print: a red border and a thin red line inside it, a pizza printed beside the timer's panel
    if (edge < 0.07) alb = [200, 40, 34];
    else if (edge > 0.1 && edge < 0.12) alb = [196, 44, 36];
    const lr = Math.hypot(u - LOGO.u, v - LOGO.v) / LOGO.r;
    if (lr < 1) {
      // crust, cheese, pepperoni: printed in two inks on the board
      alb = lr > 0.8 ? [214, 140, 52] : [236, 196, 86];
      if (lr > 0.97 || (lr > 0.78 && lr < 0.82)) alb = [120, 40, 24];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.4;
        const rr = i % 2 ? 0.48 : 0.3;
        if (Math.hypot(u - LOGO.u - Math.cos(a) * rr * LOGO.r, v - LOGO.v - Math.sin(a) * rr * LOGO.r) < LOGO.r * 0.16) alb = [190, 38, 30];
      }
      // a slice's cuts
      const ang = Math.atan2(v - LOGO.v, u - LOGO.u);
      if (lr < 0.8 && Math.abs(Math.sin(ang * 3)) * lr < 0.035) alb = [150, 70, 30];
    }
    // the lid's hinge crease along its back edge, and a grease spot soaked through
    if (Math.abs(v - 0.05) < 0.008) alb = mixc(alb, [70, 40, 30], 0.6);
    const gs = Math.hypot((u - 0.22) * 1.2, v - 0.8);
    alb = mixc(alb, [150, 110, 50], (1 - smooth(0.03, 0.08, gs + 0.02 * fbm(u * 30, v * 30, 2))) * 0.45);
    const [e, panel] = timer(u, v);
    if (panel) {
      alb = [22, 18, 22];
      emit = e;
    }
  } else {
    // the sides: kraft board with its flutes showing
    alb = mixc([196, 150, 98], [170, 124, 76], vnoise(u * 40, v * 4));
    if (v > 0.45 && v < 0.55) alb = [150, 106, 64];
  }
  const fill = 0.55 + 0.45 * Math.max(0, n[1]);
  const lampK = lampLam * (m === M_LID ? 0.5 : 0.95);
  let c: RGB = [
    alb[0] * (LAMP_C[0] * lampK + FILL_C[0] * fill * 2.2 + 0.9 * red),
    alb[1] * (LAMP_C[1] * lampK + FILL_C[1] * fill * 2.2 + 0.15 * red),
    alb[2] * (LAMP_C[2] * lampK + FILL_C[2] * fill * 2.2 + 0.1 * red),
  ];
  // the lid's own glow from the display, falling off across it
  if (m === M_LID) {
    const d = Math.hypot(u - TIMER_UV[0], (v - TIMER_UV[1]) * 1.2);
    const g = 1 / (1 + (d / 0.26) ** 2);
    c = [c[0] + alb[0] * 1.5 * g, c[1] + alb[1] * 0.2 * g, c[2] + alb[2] * 0.14 * g];
  }
  // the lamp catching its near edges: a crisp cool-white line
  if (m === M_LID && edge < 0.035) {
    const out = edge === u ? mul(BOXF.along, -1) : edge === 1 - u ? BOXF.along : edge === v ? mul(BOXF.across, -1) : BOXF.across;
    const k = (1 - edge / 0.035) * smooth(-0.1, 0.4, dot(out, norm(sub(LAMP_P, p))));
    c = [c[0] + 230 * k, c[1] + 240 * k, c[2] + 255 * k];
  } else if (m === M_BOX) {
    c = [c[0] + 60 * lampLam, c[1] + 64 * lampLam, c[2] + 72 * lampLam];
  }
  // a glossy sheen on the printed lid
  if (m === M_LID) {
    const r = sub(view, mul(n, 2 * dot(view, n)));
    const s = Math.max(0, dot(r, norm(sub(LAMP_P, p)))) ** 40;
    c = [c[0] + 120 * s, c[1] + 130 * s, c[2] + 150 * s];
  }
  return [tone(c[0] + emit[0]), tone(c[1] + emit[1]), tone(c[2] + emit[2])];
}

/** The timer's display on the lid at (u, v): its emitted light, and whether (u, v) is on the panel. Two red seven-
 *  segment digits reading 19 and a small s, the panel's glass dark round them. */
function timer(u: number, v: number): [RGB, boolean] {
  // the panel: a rounded box in the lid's middle (u along the box's run, v across; the digits read along u)
  const pu = (u - TIMER_UV[0]) / 0.3;
  const pv = (v - TIMER_UV[1]) / 0.19;
  const q = Math.max(Math.abs(pu) - 0.86, 0) ** 2 + Math.max(Math.abs(pv) - 0.7, 0) ** 2;
  if (Math.abs(pu) > 1 || Math.abs(pv) > 1 || q > 0.02) return [[0, 0, 0], false];
  // the digits' segments: in the panel's units, digit cells 0.62 wide (x) and 1.3 tall (y)
  const x = -pu * 1.9;
  const y = -pv * 1.0;
  let d = 9;
  const seg = (x0: number, y0: number, x1: number, y1: number) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const t = sat(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy));
    d = Math.min(d, Math.hypot(x - x0 - dx * t, y - y0 - dy * t));
  };
  // a "1": its right segments
  const one = (cx: number) => {
    seg(cx + 0.24, 0.08, cx + 0.24, 0.62);
    seg(cx + 0.24, -0.08, cx + 0.24, -0.62);
  };
  // a "9": top, upper sides, middle, lower right, bottom
  const nine = (cx: number) => {
    seg(cx - 0.18, 0.7, cx + 0.18, 0.7);
    seg(cx - 0.26, 0.08, cx - 0.26, 0.62);
    seg(cx + 0.26, 0.08, cx + 0.26, 0.62);
    seg(cx - 0.18, 0, cx + 0.18, 0);
    seg(cx + 0.26, -0.08, cx + 0.26, -0.62);
    seg(cx - 0.18, -0.7, cx + 0.18, -0.7);
  };
  one(-0.95);
  nine(-0.15);
  // a small "s"
  {
    const sx = 0.85;
    seg(sx - 0.1, 0.0, sx + 0.12, 0.0);
    seg(sx - 0.12, 0.0, sx - 0.12, -0.28);
    seg(sx - 0.1, -0.3, sx + 0.12, -0.3);
    seg(sx + 0.12, -0.3, sx + 0.12, -0.58);
    seg(sx - 0.1, -0.6, sx + 0.12, -0.6);
  }
  const core = smooth(0.1, 0.065, d);
  const halo = Math.exp(-d / 0.14);
  const e: RGB = [255 * (core * 1.1 + halo * 0.9), 255 * (core * 0.55 + halo * 0.12), 255 * (core * 0.4 + halo * 0.06)];
  // the glass's own faint sheen
  return [[e[0] + 12, e[1] + 6, e[2] + 8], true];
}

// ——— the rasteriser ———

/** The ink test's neighbours (a texel each way). */
const INK_OFFS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** The chute and box painted through a z-buffer, SS samples a texel each way, over the context's own texels; `keep`
 *  chooses which materials are laid down (everything is drawn for depth). An ink line where depth or material jumps. */
function render(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, tris: Tri[], keep: (m: number) => boolean, shadows = false): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const SS = 2;
  const I0 = Math.floor(m.e + box.x * k);
  const J0 = Math.floor(m.f + box.y * k);
  const NI = Math.ceil(box.w * k) + 2;
  const NJ = Math.ceil(box.h * k) + 2;
  const GW = NI * SS;
  const GH = NJ * SS;
  const N = GW * GH;
  const zbuf = new Float32Array(N);
  const tri = new Int32Array(N).fill(-1);
  const bw = new Float32Array(N * 2);
  // card units → sample grid
  const toG = (x: number, y: number): [number, number] => [((m.e + x * k) - I0) * SS, ((m.f + y * k) - J0) * SS];
  const proj = tris.map((t) => [t.a, t.b, t.c].map((vv) => {
    const [x, y, z] = project(vv.p);
    const [gx, gy] = toG(x, y);
    return [gx, gy, z] as V3;
  }));
  for (let ti = 0; ti < tris.length; ti++) {
    const [A, B, C] = proj[ti];
    if (A[2] < 0.05 || B[2] < 0.05 || C[2] < 0.05) continue;
    const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
    if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0])));
    const x1 = Math.min(GW - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
    const y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1])));
    const y1 = Math.min(GH - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
    if (x0 > x1 || y0 > y1) continue;
    const iza = 1 / A[2];
    const izb = 1 / B[2];
    const izc = 1 / C[2];
    for (let j = y0; j <= y1; j++) {
      const py = j + 0.5;
      for (let i = x0; i <= x1; i++) {
        const px = i + 0.5;
        const w0 = ((B[0] - px) * (C[1] - py) - (B[1] - py) * (C[0] - px)) / area;
        const w1 = ((C[0] - px) * (A[1] - py) - (C[1] - py) * (A[0] - px)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
        const iz = w0 * iza + w1 * izb + w2 * izc;
        const q = j * GW + i;
        if (iz <= zbuf[q]) continue;
        zbuf[q] = iz;
        tri[q] = ti;
        // perspective-correct weights for b and c
        bw[q * 2] = (w1 * izb) / iz;
        bw[q * 2 + 1] = (w2 * izc) / iz;
      }
    }
  }
  // shade every sample, then the ink, then down to texels
  const col = new Float32Array(N * 3);
  const al = new Float32Array(N);
  const mat = new Uint8Array(N);
  for (let q = 0; q < N; q++) {
    const ti = tri[q];
    if (ti < 0) continue;
    const t = tris[ti];
    mat[q] = t.m;
    const kept = keep(t.m);
    if (!kept && !(shadows && t.m === M_STEEL)) continue;
    const wb = bw[q * 2];
    const wc = bw[q * 2 + 1];
    const wa = 1 - wb - wc;
    const p: V3 = [
      t.a.p[0] * wa + t.b.p[0] * wb + t.c.p[0] * wc,
      t.a.p[1] * wa + t.b.p[1] * wb + t.c.p[1] * wc,
      t.a.p[2] * wa + t.b.p[2] * wb + t.c.p[2] * wc,
    ];
    const n = norm([
      t.a.n[0] * wa + t.b.n[0] * wb + t.c.n[0] * wc,
      t.a.n[1] * wa + t.b.n[1] * wb + t.c.n[1] * wc,
      t.a.n[2] * wa + t.b.n[2] * wb + t.c.n[2] * wc,
    ]);
    const u = t.a.u * wa + t.b.u * wb + t.c.u * wc;
    const v = t.a.v * wa + t.b.v * wb + t.c.v * wc;
    if (!kept) {
      // the box's shadow on the steel under it, and its lid's red spilling down round its edges (with the box, so
      // they go where it goes)
      const A = Math.min(0.85, 0.8 * boxOcclusion(p) + 0.35 * boxShadow(p, LAMP_P));
      const Rg = boxRing(p) * 0.55;
      const c: RGB = Rg > A ? [255, 70, 50] : [3, 5, 14];
      col[q * 3] = c[0];
      col[q * 3 + 1] = c[1];
      col[q * 3 + 2] = c[2];
      al[q] = Math.max(A, Rg) * 0.999;
      continue;
    }
    al[q] = 1;
    const view = norm(sub(p, CAM));
    let c = shade(p, n, u, v, t.m, view);
    // the depot's air: far steel sinks into the blue dark
    const z = 1 / zbuf[q];
    const air = smooth(2.2, 5.5, z) * 0.85;
    c = mixc(c, [8, 14, 32], air);
    col[q * 3] = c[0];
    col[q * 3 + 1] = c[1];
    col[q * 3 + 2] = c[2];
  }
  const [cv, cx] = makeCanvas(NI, NJ);
  const img = cx.createImageData(NI, NJ);
  const d = img.data;
  for (let j = 0; j < NJ; j++) {
    for (let i = 0; i < NI; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sj = 0; sj < SS; sj++) {
        for (let si = 0; si < SS; si++) {
          const gx = i * SS + si;
          const gy = j * SS + sj;
          const q = gy * GW + gx;
          const ti = tri[q];
          if (ti < 0 || al[q] <= 0) continue;
          let cr = col[q * 3];
          let cg = col[q * 3 + 1];
          let cb = col[q * 3 + 2];
          // the ink: a neighbour nearer by a jump in depth, or of another part
          const z = 1 / zbuf[q];
          let ink = 0;
          if (al[q] >= 1) for (const [dx, dy] of INK_OFFS) {
            const nx = gx + dx;
            const ny = gy + dy;
            if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
            const q2 = ny * GW + nx;
            if (tri[q2] < 0) {
              ink = 1;
              continue;
            }
            const z2 = 1 / zbuf[q2];
            const m2 = mat[q2];
            const boxy = (mm: number) => mm === M_BOX || mm === M_LID;
            if (z2 < z - 0.06 * z) ink = 1;
            else if (boxy(m2) !== boxy(mat[q]) && z2 < z) ink = 1;
          }
          if (ink) {
            cr = cr * 0.15 + 4;
            cg = cg * 0.15 + 4;
            cb = cb * 0.15 + 8;
          }
          const w = al[q];
          r += cr * w;
          g += cg * w;
          b += cb * w;
          a += w;
        }
      }
      if (!a) continue;
      const o = (j * NI + i) * 4;
      d[o] = r / a;
      d[o + 1] = g / a;
      d[o + 2] = b / a;
      d[o + 3] = (255 * a) / (SS * SS);
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

// ——— the depot ———

/** The depot behind: a blue dark, the roof's trusses faint high up, a row of tall racking far back, its columns
 *  catching the lamp; haze low down. */
function backdrop(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, (x, y, o) => {
    const t = y / H;
    let c: RGB = mixc([10, 18, 44], [4, 8, 22], t);
    // the roof: trusses' diagonals and a long roof light
    if (y < 90) {
      const tx = ((x + y * 0.8) % 90) / 90;
      const ty = ((x - y * 0.8 + 900) % 90) / 90;
      const chord = Math.abs(y - 34) < 2.2 || Math.abs(y - 78) < 1.6;
      if (Math.abs(tx - 0.5) < 0.012 || Math.abs(ty - 0.5) < 0.012 || chord) c = mixc(c, [26, 40, 74], 0.7 * (1 - y / 90));
      if (y > 14 && y < 26 && x > 300) c = mixc(c, [36, 58, 108], 0.55 * smooth(300, 380, x));
    }
    // far racking: uprights and beams in the haze
    if (y > 70 && y < 250) {
      const col = (x + 18) % 76;
      const up = col < 4;
      const beam = (y - 70) % 44 < 3;
      if (up || beam) c = mixc(c, [24, 36, 66], 0.65);
      if (up && col < 1.5) c = mixc(c, [48, 66, 110], 0.35);
    }
    // the haze along the floor
    c = mixc(c, [18, 30, 62], smooth(170, 300, y) * 0.5 * fbm(x * 0.01, y * 0.03, 3));
    // grain
    const n = (hash(Math.floor(x * 2), Math.floor(y * 2)) - 0.5) * 4;
    o[0] = c[0] + n;
    o[1] = c[1] + n;
    o[2] = c[2] + n;
    o[3] = 1;
  });
}

/** The overhead lamp: a small enamel shade on its flex, its bulb a dim cool-white, a faint cone down through the air. */
function lamp(ctx: Ctx): void {
  const { x, y } = LAMP_S;
  ctx.save();
  // the cone of light, faint
  const g = ctx.createLinearGradient(x, y, x + 30, y + 200);
  g.addColorStop(0, rgba('#b8c8ff', 0.12));
  g.addColorStop(1, rgba('#b8c8ff', 0));
  ctx.fillStyle = g;
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  ctx.moveTo(x - 8, y + 6);
  ctx.lineTo(x + 8, y + 6);
  ctx.lineTo(x + 110, y + 230);
  ctx.lineTo(x - 70, y + 230);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // the flex
  ctx.strokeStyle = '#05070e';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, -4);
  ctx.lineTo(x, y - 6);
  ctx.stroke();
  // the shade
  const sg = ctx.createLinearGradient(x - 12, 0, x + 12, 0);
  sg.addColorStop(0, '#3a4a6a');
  sg.addColorStop(0.4, '#1c2640');
  sg.addColorStop(1, '#0a0e1c');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(x - 3, y - 7);
  ctx.lineTo(x + 3, y - 7);
  ctx.lineTo(x + 13, y + 5);
  ctx.lineTo(x - 13, y + 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#04060c';
  ctx.lineWidth = 1;
  ctx.stroke();
  // the bulb
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x, y + 6, 16, '#c8d6ff', 0.35);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#e8eeff';
  ctx.beginPath();
  ctx.ellipse(x, y + 5.5, 5, 2.2, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ——— the coins ———

/** The run's end on the card (its mouth's middle) and the way out of it. */
const END_P = (() => {
  const f = runFrame(RUN);
  return add(f.p, mul(f.b, TR * 0.6));
})();
const END = project(END_P);
const OUT = (() => {
  const f = runFrame(RUN);
  const a = project(add(END_P, mul(f.t, 0.3)));
  return norm([a[0] - END[0], a[1] - END[1], 0]);
})();

/** The coins bursting out of the end: fanned along the way out and up, nearer ones bigger, each turned. */
const COINS = Array.from({ length: 9 }, (_, i) => {
  const t = i / 8;
  // fanned out of the mouth: up and out, and some towards us (down the card)
  const a = Math.atan2(OUT[1], OUT[0]) + (t - 0.55) * 1.9 + (hash(i, 3) - 0.5) * 0.25;
  const d = 30 + hash(i, 7) * 56 + t * 14;
  return {
    x: END[0] + Math.cos(a) * d,
    y: END[1] + Math.sin(a) * d - 16,
    r: 10 + hash(i, 4) * 5 + (t > 0.6 ? 4 : 0),
    turn: 0.15 + hash(i, 5) * 1.15,
    rot: (hash(i, 6) - 0.5) * 2,
  };
}).sort((p, q) => p.r - q.r);

function coins(ctx: Ctx): void {
  ctx.save();
  // the burst's flash at the mouth
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, END[0], END[1], 60, '#ffb040', 0.28);
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round';
  for (const [i, c] of COINS.entries()) {
    // its motion trail back towards the mouth
    const dx = END[0] - c.x;
    const dy = END[1] - c.y;
    const l = Math.hypot(dx, dy) || 1;
    ctx.globalCompositeOperation = 'lighter';
    const tg = ctx.createLinearGradient(c.x, c.y, c.x + (dx / l) * c.r * 3.4, c.y + (dy / l) * c.r * 3.4);
    tg.addColorStop(0, rgba('#ffcf60', 0.5));
    tg.addColorStop(1, rgba('#ffcf60', 0));
    ctx.strokeStyle = tg;
    ctx.lineWidth = c.r * 0.9;
    ctx.beginPath();
    ctx.moveTo(c.x + (dx / l) * c.r * 0.4, c.y + (dy / l) * c.r * 0.4);
    ctx.lineTo(c.x + (dx / l) * (c.r * 3.4), c.y + (dy / l) * (c.r * 3.4));
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    coin(ctx, c.x, c.y, c.r, { turn: c.turn, rot: c.rot, stamp: false });
    // the red light from the box on its side towards it
    ctx.globalCompositeOperation = 'lighter';
    glowAt(ctx, c.x + 2, c.y - 1, c.r * 1.1, '#ff5030', 0.18);
    ctx.globalCompositeOperation = 'source-over';
    if (i % 3 === 0) twinkle(ctx, c.x - c.r * 0.3, c.y - c.r * 0.4, c.r * 1.2, 0.8);
  }
  ctx.restore();
}

// ——— the picture ———

/** The chute's mesh (its post and brackets, the trough and rail), made in each paint that needs it. */
const chuteMesh = (): Tri[] => [...postTris(), ...chuteTris()];

/** The box's sprite: the lid's screen box padded for the shadow and red spill on the steel round it, carried with it. */
const BOX_BOX = (() => {
  const pts: V3[] = [];
  for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) for (const z of [0, 1]) pts.push(project(boxPt(x, y, z)));
  const x0 = Math.floor(Math.min(...pts.map((p) => p[0]))) - 24;
  const y0 = Math.floor(Math.min(...pts.map((p) => p[1]))) - 10;
  return { x: x0, y: y0, w: Math.ceil(Math.max(...pts.map((p) => p[0]))) + 24 - x0, h: Math.ceil(Math.max(...pts.map((p) => p[1]))) + 30 - y0 };
})();

function world(ctx: Ctx): void {
  backdrop(ctx);
  L.surround(ctx, 0.5);
  lamp(ctx);
  // the chute whole (the box is a sprite over it: what's under it shows as it whips in)
  render(ctx, { x: 0, y: 0, w: W, h: H }, chuteMesh(), () => true);
  // the red light thrown into the air round the box
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, LIT[0], LIT[1], 210, '#ff2a1a', 0.16, 0.8);
  ctx.restore();
  speedLines(ctx);
  coins(ctx);
}

/** Speed lines off the box's trailing corners, back up the run (the way it came). */
function speedLines(ctx: Ctx): void {
  const [fx, fy] = FROM;
  const l = Math.hypot(fx, fy) || 1;
  const ux = fx / l;
  const uy = fy / l;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const [x0, y0] = project(boxPt(0.5 - hash(i, 41) * 0.3, -0.5 + (i / 6), 0.6));
    const len = 50 + hash(i, 42) * 70;
    const g = ctx.createLinearGradient(x0, y0, x0 + ux * len, y0 + uy * len);
    g.addColorStop(0, rgba('#ffd8d0', 0.55));
    g.addColorStop(1, rgba('#ff5a40', 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.6 + hash(i, 43) * 1.4;
    ctx.beginPath();
    ctx.moveTo(x0 + ux * 6, y0 + uy * 6);
    ctx.lineTo(x0 + ux * len, y0 + uy * len);
    ctx.stroke();
  }
  ctx.restore();
}

/** The box alone (its pixels where it shows in front of the chute; the timer's glow is in its lid's shading), and its
 *  shadow and red spill on the steel under it. */
function boxLayer(ctx: Ctx): void {
  render(ctx, BOX_BOX, [...chuteMesh(), ...boxTris()], (m) => m === M_BOX || m === M_LID, true);
}

export const DELIVERYRUSH_CARD: CardSceneSpec = {
  id: 'deliveryrush',
  frame: 'window',
  motion: 'idle',
  focus: { x: 272, y: 160, r: 125 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'box', motion: 'sprite', box: BOX_BOX, draw: (ctx) => boxLayer(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.1, cool: 0.32, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.4),
};

/** The beat (0…1): the box whips away up the chute from where it rests (to AWAY), whips back in round the bend (to
 *  ARRIVE), settles with a jolt; coins burst out of the end. */
const AWAY = 0.09;
const ARRIVE = 0.3;
/** The coins flung out of the chute's end in the burst: each one's velocity (card units over the throw) and radius. */
const BURST = Array.from({ length: 9 }, (_, i) => {
  const a = Math.atan2(OUT[1], OUT[0]) + (hash(i, 21) - 0.5) * 1.4 - 0.3;
  const v = 60 + hash(i, 22) * 70;
  return [Math.cos(a) * v, Math.sin(a) * v, 7 + 4 * hash(i, 23)] as const;
});
/** Where it comes from on the card (up the run, the way it travels reversed). */
const FROM = (() => {
  const a = project(spiralFrame(BOX_PHI + 0.5).p);
  const b = project(spiralFrame(BOX_PHI).p);
  return [a[0] - b[0], a[1] - b[1]];
})();

// ——— live: the rush never stops (the ambient) ———

/** A sprite's coverage at a card point (0…1), with its live placing: its baked image's alpha sampled once on a coarse
 *  grid (a few kB, no canvas kept), the point taken back through the sprite's offset, turn and scale round its pivot. */
function coverOf(k: CardLive, id: string, s: CardSprite, step = 2): (x: number, y: number) => number {
  const { img, box } = k.image(id);
  const gw = Math.ceil(box.w / step);
  const gh = Math.ceil(box.h / step);
  let a: Uint8Array | null = null;
  return (x, y) => {
    if (!a) {
      const [c, g] = makeCanvas(gw, gh);
      g.drawImage(img, 0, 0, gw, gh);
      const d = g.getImageData(0, 0, gw, gh).data;
      c.width = c.height = 0;
      a = new Uint8Array(gw * gh);
      for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
    }
    const [px, py] = s.pivot;
    const dx = x - px - s.x;
    const dy = y - py - s.y;
    const cs = Math.cos(-s.rotation);
    const sn = Math.sin(-s.rotation);
    const lx = (dx * cs - dy * sn) / s.scaleX + px;
    const ly = (dx * sn + dy * cs) / s.scaleY + py;
    const gx = Math.floor((lx - box.x) / step);
    const gy = Math.floor((ly - box.y) / step);
    if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) return 0;
    return a[gy * gw + gx] / 255;
  };
}

/** The ambient (all loop, under the beat): the rush, streaks of light sliding back up the trough's polish away from
 *  the box (never over the box itself); the timer's red light breathing on the steel round it; the flying coins
 *  winking in turn as they spin; and dust drifting down through the lamp's faint cone (in front of the dark depot only,
 *  never over the coins or the chute). A function of the loop's phase p only, so the loop is seamless. */
function deliveryRushAmbient(k: CardLive): RareAmbient {
  const bx = k.sprite('box');
  const onBox = coverOf(k, 'box', bx);
  // the streaks: lines of light running back up the trough's polish behind the box (each at its own place across the
  // dish, kept to the near side of it, clear of the guard rail on the far lip), where the inner face looks at us
  const NL = k.calm ? 5 : 11;
  const streaks = Array.from({ length: NL }, (_, i) => ({
    al: -0.55 + (i / (NL - 1)) * 1.5 + (hash(i, 45) - 0.5) * 0.1,
    c: 2 + (i % 3),
    ph: hash(i, 46),
    len: 0.3 + hash(i, 47) * 0.25,
    w: 2.1 + hash(i, 48) * 1.8,
  }));
  /** A point of the trough's inner face at φ and section angle al, on the card, and whether it faces us. */
  const onFace = (phi: number, al: number): [number, number, boolean] => {
    const f = spiralFrame(phi);
    const q = add(f.p, add(mul(f.a, TR * Math.sin(al)), mul(f.b, TR - TR * Math.cos(al))));
    const n = add(mul(f.a, -Math.sin(al)), mul(f.b, Math.cos(al)));
    const [x, y] = project(q);
    return [x, y, dot(n, sub(CAM, q)) > 0];
  };
  /** The run of φ they slide up: from the box's trailing edge to well up the spiral. */
  const PH0 = BOX_PHI + 0.15;
  const PH1 = BOX_PHI + 1.9;
  const { x: lx, y: ly } = LAMP_S;
  const NM = k.calm ? 10 : 30;
  const motes = Array.from({ length: NM }, (_, i) => ({
    s: hash(i, 51),
    f0: hash(i, 52),
    sway: 1 + Math.floor(hash(i, 53) * 2),
    amp: 3 + hash(i, 54) * 6,
    glint: 2 + Math.floor(hash(i, 55) * 3),
    ph: hash(i, 56) * TAU,
    r: 1 + hash(i, 57) * 0.8,
  }));
  /** How clear of the coins and the chute's near lip a point is. */
  const clear = (x: number, y: number): number => {
    let c = smooth(186 - (y - 40) * 0.17, 176 - (y - 40) * 0.17, x);
    for (const q of COINS) c *= smooth(q.r + 1, q.r + 5, Math.hypot(x - q.x, y - q.y));
    return c;
  };
  return {
    draw(ctx, p) {
      // the timer's light breathing on the steel (scaled, so the dark stays dark)
      const br = 0.6 * Math.sin(TAU * 2 * p) + 0.4 * Math.sin(TAU * (5 * p + 0.3));
      ctx.save();
      const g = ctx.createRadialGradient(LIT[0], LIT[1], 0, LIT[0], LIT[1], 230);
      const col = br > 0 ? '#4a0c06' : '#8a8090';
      const a = Math.min(1, Math.abs(br) * 0.14);
      g.addColorStop(0, rgba(col, a));
      g.addColorStop(0.5, rgba(col, a * 0.6));
      g.addColorStop(1, rgba(col, 0));
      ctx.globalCompositeOperation = br > 0 ? 'color-dodge' : 'multiply';
      ctx.fillStyle = g;
      ctx.fillRect(LIT[0] - 230, LIT[1] - 230, 460, 460);
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      // the rush: streaks of light sliding back up the polish away from the box, faded in and out along their run
      for (const q of streaks) {
        const f = (q.ph + q.c * p) % 1;
        const fade = Math.sin(Math.PI * f) ** 1.2;
        const head = PH0 + f * (PH1 - PH0);
        const SEG = 8;
        let prev = onFace(head - q.len, q.al);
        for (let m = 1; m <= SEG; m++) {
          const cur = onFace(head - q.len + (q.len * m) / SEG, q.al);
          // (brightest at its head, tapering back; never over the box, nor where the face turns away)
          const t = m / SEG;
          const al = 0.9 * fade * t * (prev[2] && cur[2] ? 1 : 0) * (1 - onBox(prev[0], prev[1])) * (1 - onBox(cur[0], cur[1]));
          if (al > 0.02) {
            ctx.strokeStyle = rgba(t > 0.6 ? '#ffe6e0' : '#ff7a64', al);
            ctx.lineWidth = q.w * (0.5 + 0.5 * t);
            ctx.beginPath();
            ctx.moveTo(prev[0], prev[1]);
            ctx.lineTo(cur[0], cur[1]);
            ctx.stroke();
          }
          prev = cur;
        }
      }
      // the coins winking as they spin, each in its turn
      COINS.forEach((c, i) => {
        const w = Math.max(0, Math.sin(TAU * (2 * p + i * 0.37))) ** 6;
        if (w > 0.02) twinkle(ctx, c.x - c.r * 0.25, c.y - c.r * 0.35, c.r * 0.9 * w, 0.9 * w, 0.3 * i);
      });
      // the dust in the lamp's cone
      for (const m of motes) {
        const f = (m.f0 + p) % 1;
        const y = ly + 12 + f * 218;
        const t = (y - ly - 6) / 224;
        const x = lx - 8 - 62 * t + m.s * (16 + 164 * t) + Math.sin(TAU * m.sway * p + m.ph) * m.amp;
        const al = (1 - t) ** 1.3 * clear(x, y) * Math.sin(Math.PI * f) * (0.45 + 0.55 * Math.sin(TAU * m.glint * p + m.ph) ** 2);
        if (al < 0.02) continue;
        ctx.fillStyle = rgba('#dce6ff', al);
        ctx.beginPath();
        ctx.arc(x, y, m.r, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    },
  };
}

registerCardScene(
  DELIVERYRUSH_CARD,
  rareLive({
    loop: 5,
    at: 1,
    dur: 2.2,
    sprites: { box: 1 },
    setup(k) {
      const bx = k.sprite('box');
      bx.pivot = [LIT[0], LIT[1]];
      return {
        beat(u) {
          if (u < AWAY) {
            // (yanked up the chute from the still's place, faster and faster: the streaks hide where it goes)
            const e = (u / AWAY) ** 2;
            bx.x = FROM[0] * e;
            bx.y = FROM[1] * e;
            bx.rotation = -0.2 * e;
          } else if (u < ARRIVE) {
            const t = (u - AWAY) / (ARRIVE - AWAY);
            const e = 1 - (1 - t) ** 2;
            bx.x = FROM[0] * (1 - e);
            bx.y = FROM[1] * (1 - e);
            bx.rotation = -0.2 * (1 - e);
          } else {
            const s = spring((u - ARRIVE) / (1 - ARRIVE), 3, 0.04);
            bx.x = -6 * s;
            bx.y = 2 * s;
            bx.rotation = 0.04 * s;
          }
        },
        draw(ctx, u) {
          // the streaks flaring behind the box as it comes
          const fl = u < ARRIVE + 0.2 ? Math.sin(Math.min(1, u / (ARRIVE + 0.2)) * Math.PI) : 0;
          if (fl > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.lineCap = 'round';
            ctx.strokeStyle = '#ff6a4a';
            ctx.globalAlpha = 0.45 * fl;
            ctx.lineWidth = 2.2;
            for (let i = 0; i < 5; i++) {
              const off = (i - 2) * 9;
              ctx.beginPath();
              ctx.moveTo(LIT[0] + 40 + off * 0.3, LIT[1] + off);
              ctx.lineTo(LIT[0] + 40 + FROM[0] * 0.9, LIT[1] + off + FROM[1] * 0.9);
              ctx.stroke();
            }
            ctx.restore();
          }
          // the burst at the end: a flash and coins flying out on their arcs
          const t = (u - ARRIVE - 0.05) / 0.5;
          const f = flash(u - ARRIVE - 0.05, 0.25);
          if (f > 0) {
            glowFast(ctx, END[0], END[1], 110, '#ffb040', 0.6 * f);
            glowFast(ctx, END[0], END[1], 40, '#fff4d0', 0.9 * f);
          }
          if (t > 0 && t < 1) {
            ctx.save();
            ctx.strokeStyle = '#5a2e00';
            ctx.lineWidth = 1.2;
            for (const [i, [vx, vy, r]] of BURST.entries()) {
              const x = END[0] + vx * t;
              const y = END[1] + vy * t - 50 * t + 80 * t * t;
              const ry = r * Math.abs(Math.cos(t * 9 + i)) + 1;
              glowFast(ctx, x, y, r * 3, '#ffc040', 0.5 * (1 - t));
              ctx.globalAlpha = 1 - t * t;
              ctx.fillStyle = '#e8a010';
              ctx.beginPath();
              ctx.ellipse(x, y, r, ry, 0, 0, TAU);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#ffe680';
              ctx.beginPath();
              ctx.ellipse(x - r * 0.15, y - ry * 0.15, r * 0.7, ry * 0.7, 0, 0, TAU);
              ctx.fill();
            }
            ctx.restore();
          }
        },
      };
    },
    ambient: deliveryRushAmbient,
  }),
);
