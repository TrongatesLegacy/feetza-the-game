// Crowd Control's card (Rare: a still and one idle beat; CC6, the crook and the stars, re-pitched in Rare batch 40 after
// the sheepdog's flock of feet failed six passes over batches 34 and 39). The card stuns and chills feet so they stop,
// so: on a Welsh hillside at evening a shepherd's crook stands planted in the frosted turf, and its horn hook has caught
// a spinning ring of gold stun stars and snowflakes like a hoop; below it a slice of pizza that came skidding down the
// hill has stopped dead, rimed with frost, a flake settled on its cheese, its skid scraped through the frost behind it;
// the collie crouches flat in its "eye" at the right, staring it down. No foot (no foot, shadow, print or silhouette).
//
// Lit with the kit's lighting pass (keyLight): the one light is the ring of stars in the hook, gold on the horn's inside
// curve, the hazel shaft, the slice's top, the rimed turf round it and the dog's face; the evening sky behind is cool and
// simple, a low warm afterglow at the left only a rim. The crook is drawn whole and in profile (a hazel shaft, a brass
// collar, a ram's-horn hook with a flared nose) and painted pixel by pixel as a tube; the slice is a height field ray-cast
// pixel by pixel (crust, cheese, pepperoni, frost); the dog is one outline shaded from its distance field.
//
// Far to near: the sky, the far ridges, the bracken slope, the frosted turf with the skid and the slice, the dog (still);
// the ring's back half, the crook (a sprite that tugs on its foot), the ring's front half, a falling flake (a live-only
// sprite). Live: the stars flare; all loop the ring spins round the hook (whipping round once more as it tugs the crook)
// and frost glints (the ambient: loops never pause; the still's ring is a pair of still-only sprites).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, bump, flash, rareLive, spring } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, type CardSprite, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0c0a10';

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

const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
type RGB = [number, number, number];
type V3 = [number, number, number];
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const norm3 = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot3 = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A soft shoulder for bright values (so a hot light rolls off to white rather than clipping). */
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));
const put = (o: Float32Array, c: RGB, a = 1): void => {
  o[0] = tone(c[0]);
  o[1] = tone(c[1]);
  o[2] = tone(c[2]);
  o[3] = a;
};

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…255, alpha 0…1); the result is laid over what's painted. `ss` samples a pixel ss × ss times (for fine edges). */
function pixels(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, px: (x: number, y: number, out: Float32Array) => void, ss = 1): void {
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
  const n = ss * ss;
  for (let j = 0; j < NJ; j++) {
    for (let i = 0; i < NI; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let s = 0; s < n; s++) {
        const x = (I0 + i + ((s % ss) + 0.5) / ss - m.e) / k;
        const y = (J0 + j + (Math.floor(s / ss) + 0.5) / ss - m.f) / k;
        out[3] = 0;
        px(x, y, out);
        const al = Math.min(1, Math.max(0, out[3]));
        if (al <= 0) continue;
        r += out[0] * al;
        g += out[1] * al;
        b += out[2] * al;
        a += al;
      }
      if (a <= 0) continue;
      const q = (j * NI + i) * 4;
      d[q] = r / a;
      d[q + 1] = g / a;
      d[q + 2] = b / a;
      d[q + 3] = (a / n) * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

/** A polygon's signed distance (negative inside). */
function polyDist(pts: [number, number][], x: number, y: number): number {
  let best = 1e9;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j];
    const [bx, by] = pts[i];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const ex = bx - ax;
    const ey = by - ay;
    const t = sat(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1));
    const px = ax + ex * t - x;
    const py = ay + ey * t - y;
    best = Math.min(best, px * px + py * py);
  }
  return inside ? -Math.sqrt(best) : Math.sqrt(best);
}

// ——— the light ———

/** The ring of stars caught in the hook: its centre and radii on screen (the light). */
const RING = { x: 236, y: 122, rx: 92, ry: 22 };
/** The light: the ring of stars (a little in front of the picture, so the crook's near side and the slice's top catch it). */
const L = keyLight({ x: RING.x, y: RING.y, col: '#ffc850', reach: 300, dark: '#0c0e22', fill: '#3c4676', hot: '#fff6d4', rimCol: '#ffe49a' });
/** The ring's light in 3D (card units, z towards us). */
const LZ = 70;
/** The ring's warm gold (0…1). */
const GC: V3 = [1, 0.78, 0.36];

/** The gold light on a point with normal n (screen x right, y down, z towards us): [diffuse, highlight]. */
function ringLight(x: number, y: number, z: number, n: V3, shine = 30): [number, number] {
  const l = norm3([RING.x - x, RING.y - y, LZ - z]);
  const fall = 1.25 / (1 + (Math.hypot(RING.x - x, RING.y - y) / 240) ** 2);
  const dif = Math.max(0, dot3(n, l)) * fall;
  const h = norm3([l[0], l[1], l[2] + 1]);
  const sp = Math.max(0, dot3(n, h)) ** shine * fall;
  return [dif, sp];
}

// ——— the hill ———

/** The far ridges and where the turf begins. */
const ridge1 = (x: number): number => 150 + 10 * Math.sin(x * 0.009 + 0.4) + 5 * Math.sin(x * 0.027 + 2) + x * 0.02;
const ridge2 = (x: number): number => 170 + 7 * Math.sin(x * 0.013 + 2.2) + 4 * Math.sin(x * 0.041 + 1) - x * 0.015;
const turfTop = (x: number): number => 196 + 5 * Math.sin(x * 0.011 + 1.3) + 3 * Math.sin(x * 0.037) - x * 0.012;

/** The ground's plane: screen y = GY0 - z·SIN - h·COS (z away from us, h up). */
const GY0 = 300;
const SIN = 0.53;
const COS = 0.848;

/** The slice: lying flat on the turf, its tip towards us at the right, its crust up the slope behind it at the left
 *  (plane units: x across, z away). */
const TIP = { x: 326, z: (GY0 - 284) / SIN };
const AX: [number, number] = [-0.79, 0.613];
const PX: [number, number] = [-AX[1], AX[0]];
const R = 200;
const HALF = 0.38;
/** Pepperoni on the slice: along the axis from the tip, across, radius. */
const PEP: [number, number, number][] = [
  [66, 3, 17],
  [126, -27, 19],
  [136, 28, 18.5],
];
/** The slice-local coordinates of a plane point: along the axis from the tip, and across it. */
const local = (x: number, z: number): [number, number] => {
  const dx = x - TIP.x;
  const dz = z - TIP.z;
  return [dx * AX[0] + dz * AX[1], dx * PX[0] + dz * PX[1]];
};
/** The slice's half width at r along it. */
const halfW = (r: number): number => Math.tan(HALF) * r;

/** The slice's height at a plane point, and which part is there (0 none, 1 cheese, 2 crust, 3 pepperoni, 4 the cut
 *  side). */
function sliceH(x: number, z: number): [number, number] {
  const [r, w] = local(x, z);
  if (r < 2 || r > R + 3) return [0, 0];
  const hw = halfW(r) - 0.6 * Math.max(0, r - R + 14);
  const edge = hw - Math.abs(w);
  if (edge < 0) return [0, 0];
  const wall = smooth(0, 1.6, edge);
  // the crust: a rolled lip at the back, swelling up out of the cheese, its ends tucked round at the sides
  const cr = (r - (R - 8)) / 10;
  if (cr > -1) {
    const roll = Math.sqrt(Math.max(0, 1 - cr * cr));
    const ch = (4 + 9 * roll) * smooth(0, 5, edge) + 1.2 * (fbm(x * 0.3, z * 0.3, 2) - 0.5);
    if (cr > -0.35 || ch > 7) return [Math.max(ch, 3.6 * wall), 2];
  }
  // the cheese: a molten layer with bubbles, sagging to the sides and thinning towards the tip
  let h = 3.4 + 2.1 * smooth(0, 6, edge) * smooth(0, 30, r) + 1.3 * (fbm(x * 0.12, z * 0.12, 3) - 0.5);
  h += 1.1 * smooth(0.62, 0.8, vnoise(x * 0.35, z * 0.35));
  for (const [pr, pw, rad] of PEP) {
    const d = Math.hypot(r - pr, w - pw) / rad;
    if (d < 1) return [(h + 1.1 + 0.9 * d * d) * wall, 3];
  }
  return [h * wall, edge < 1.6 ? 4 : 1];
}

/** The slice's normal (plane: x across, z away, h up). */
function sliceN(x: number, z: number): V3 {
  const e = 0.5;
  const hx = (sliceH(x + e, z)[0] - sliceH(x - e, z)[0]) / (2 * e);
  const hz = (sliceH(x, z + e)[0] - sliceH(x, z - e)[0]) / (2 * e);
  return norm3([-hx, -hz, 1]);
}

/** Frost on the slice and the turf: how rimed a point is (0…1) from its plane position and how much it faces up. */
const rime = (x: number, z: number, up: number, k: number): number => smooth(0.4 - 0.25 * k, 0.75 - 0.2 * k, fbm(x * 0.09 + 11, z * 0.09, 4) * 0.7 + up * 0.4);

/** The sky, the far ridges, the bracken and the frosted turf (with the skid and the slice's contact), pixel by pixel. */
function hillPx(x: number, y: number, o: Float32Array): void {
  const r1 = ridge1(x);
  let c: RGB;
  if (y < r1) {
    // the evening sky: deep violet-blue above, a dusky warm glow low at the left where the sun went down, a few thin
    // clouds lit rose from below
    const t = y / r1;
    c = lerp3(hex('#0c0e2a'), hex('#2c3062'), smooth(0, 1, t) ** 1.4);
    const ag = Math.exp(-Math.hypot((x + 40) * 0.45, y - r1) / 120);
    c = lerp3(c, hex('#c87a62'), ag * 0.65);
    c = lerp3(c, hex('#ffd2a0'), Math.exp(-Math.hypot((x + 30) * 0.6, y - r1 - 4) / 34) * 0.55);
    const cl = smooth(0.6, 0.76, fbm(x * 0.004, y * 0.07 + 3, 4)) * smooth(30, 70, y) * (1 - smooth(110, 140, y));
    c = lerp3(c, lerp3(hex('#3a3060'), hex('#e09a88'), ag * 1.8), cl * 0.6);
    // the ring's warmth in the sky round it
    c = lerp3(c, hex('#6a5070'), Math.exp(-Math.hypot(x - RING.x, (y - RING.y) * 1.3) / 120) * 0.35);
    put(o, c);
    return;
  }
  const r2 = ridge2(x);
  const tt = turfTop(x);
  if (y < r2) {
    c = lerp3(hex('#3c4470'), hex('#343c62'), (y - r1) / Math.max(1, r2 - r1));
    c = lerp3(c, hex('#c8907a'), (1 - smooth(0, 2.5, y - r1)) * 0.6 * smooth(420, 0, x));
    c = c.map((v) => v * (0.94 + 0.1 * fbm(x * 0.04, y * 0.12, 3))) as RGB;
    put(o, c);
    return;
  }
  if (y < tt) {
    // the nearer slope: bracken gone rust, heather, in the dusk
    const t = (y - r2) / Math.max(1, tt - r2);
    const br = fbm(x * 0.022, y * 0.09, 4);
    c = lerp3(hex('#262a40'), hex('#3e3238'), smooth(0.3, 0.75, br));
    c = lerp3(c, hex('#5e3a2a'), smooth(0.55, 0.8, br) * 0.45);
    c = lerp3(c, hex('#c88a60'), (1 - smooth(0, 2, y - r2)) * 0.5 * smooth(380, 0, x));
    c = c.map((v) => v * (0.75 + 0.35 * t)) as RGB;
    c = lerp3(c, hex('#8a6a50'), Math.exp(-Math.hypot(x - RING.x, (y - 200) * 2) / 90) * 0.4);
    // a dry stone wall running along the far slope (the Welsh hill's own), its coping catching the afterglow at the left
    const wy = r2 + 0.5 * (tt - r2) + 2 * Math.sin(x * 0.02);
    const wd = y - wy;
    if (wd > -2.6 && wd < 1.4 && vnoise(x * 0.03, 7) > 0.28) {
      const st = vnoise(x * 0.9, y * 1.4);
      c = lerp3(hex('#1a1c2a'), hex('#3a3a4a'), st * 0.8);
      c = lerp3(c, hex('#c89a7a'), (1 - smooth(-2.6, -1.4, wd)) * 0.7 * (0.3 + 0.7 * smooth(400, 0, x)));
    }
    put(o, c);
    return;
  }
  // the turf: short frosted grass on the plane, tufts, rime catching the ring's gold near it and cool blue away
  const z = (GY0 - y) / SIN;
  const near = smooth(tt, H, y);
  const sc = 0.05 - 0.02 * near;
  const tu = fbm(x * sc, z * sc * 1.2, 4);
  const tuB = fbm(x * sc, (z + 3) * sc * 1.2, 4);
  const up = sat(0.5 + (tuB - tu) * 6);
  c = lerp3(hex('#1e3428'), hex('#3a5a3a'), smooth(0.3, 0.75, tu));
  c = lerp3(c, hex('#4a4030'), smooth(0.62, 0.8, fbm(x * 0.02 + 5, z * 0.03, 3)) * 0.4);
  let fr = rime(x, z, up, 0.3) * 0.6;
  // the skid: a lane scraped through the frost behind the slice, the turf torn dark, frost ploughed up along its edges;
  // and the frost heaped in front of its tip where it stopped
  const [lr, lw] = local(x, z);
  let lip = 0;
  if (lr > R - 6 && lr < R + 110) {
    const sw = halfW(R) * (0.5 - 0.2 * smooth(R, R + 110, lr)) + 2 * (vnoise(lr * 0.1, 3) - 0.5);
    const ins = sw - Math.abs(lw);
    const fade = 1 - smooth(R + 50, R + 110, lr);
    if (ins > 0) {
      const scr = smooth(0, 3, ins) * fade;
      c = lerp3(c, lerp3(hex('#0e1810'), hex('#1e2a16'), vnoise(lw * 0.8, lr * 0.08)), scr * 0.95);
      c = c.map((v) => v * (1 - 0.3 * scr * smooth(0.4, 0.7, vnoise(lw * 1.2, lr * 0.04)))) as RGB;
      fr *= 1 - scr * 0.92;
    }
    lip = Math.max(lip, Math.exp(-((ins / 2) ** 2)) * fade);
  }
  if (lr > -14 && lr < 6) lip = Math.max(lip, smooth(-14, -4, lr) * (1 - smooth(1, 6, lr)) * (1 - smooth(halfW(4) + 6, halfW(4) + 14, Math.abs(lw))));
  fr = Math.max(fr, lip * 0.95);
  // the ring's light on the turf, and the slice's contact (a soft dark round its footprint)
  const g = Math.exp(-Math.hypot((x - RING.x) * 0.9, (y - 252) * 2.2) / 110);
  const sideD = Math.abs(lw) - halfW(Math.max(2, lr));
  const inFoot = lr > -2 && lr < R + 4 ? Math.max(sideD, -lr, lr - R - 2) : 99;
  const ao = 1 - 0.9 * Math.exp(-Math.max(0, inFoot) / 3.6);
  const frC = lerp3(hex('#9ab4d8'), hex('#fff0c8'), g);
  const spark = smooth(0.94, 0.985, hash(Math.floor(x * 1.3), Math.floor(y * 1.6))) * fr;
  c = lerp3(c, frC, fr * (0.55 + 0.3 * up));
  c = c.map((v, i) => v * (0.5 + 0.2 * near + 1.0 * g * [1.1, 0.95, 0.7][i]) * ao) as RGB;
  c = lerp3(c, hex('#fff8e0'), spark * (0.4 + 0.6 * g));
  // the far turf hazed blue
  c = lerp3(c, hex('#3a4268'), (1 - near) * 0.35);
  put(o, c);
}

// ——— the slice ———

/** The slice pixel by pixel: the height field ray-cast from the camera (looking down the slope at about 32°), lit by
 *  the ring above it (gold on the tops) and the cool sky; a frost crust rimed over its leading side and its crust. */
function slicePx(x: number, y: number, o: Float32Array): void {
  // march down from the top of the field: the first height the slice reaches along this ray
  let hit = -1;
  let part = 0;
  let zh = 0;
  for (let h = 15; h >= 0; h -= 0.35) {
    const z = (GY0 - y - h * COS) / SIN;
    const [sh, p] = sliceH(x, z);
    if (p && sh >= h) {
      hit = h;
      part = p;
      zh = z;
      break;
    }
  }
  if (hit < 0) return;
  const n = sliceN(x, zh);
  // the normal on screen (x right, y down, z towards us)
  const ns: V3 = norm3([n[0], -(n[1] * SIN + n[2] * COS), n[2] * SIN - n[1] * COS]);
  const [r, w] = local(x, zh);
  let base: RGB;
  let shine = 24;
  let spk = 0.4;
  if (part === 2) {
    // the crust: baked gold to brown, darker on the top of the roll, flour, blisters
    const bake = smooth(0.3, 0.9, n[2]) * 0.5 + 0.5 * fbm(r * 0.25, w * 0.25, 3);
    base = lerp3(hex('#e0a050'), hex('#8a4a1c'), bake);
    base = lerp3(base, hex('#5a2c10'), smooth(0.72, 0.85, vnoise(r * 0.6, w * 0.5)) * 0.6);
    base = lerp3(base, hex('#f4e0c0'), smooth(0.7, 0.85, vnoise(r * 1.4 + 9, w * 1.4)) * 0.3);
    shine = 12;
    spk = 0.15;
  } else if (part === 3) {
    // pepperoni: deep red, darker freckles, its rim curled and charred, grease pooled in the cup
    const [pr, pw, rad] = PEP.reduce((b, p) => (Math.hypot(r - p[0], w - p[1]) < Math.hypot(r - b[0], w - b[1]) ? p : b));
    const d = Math.hypot(r - pr, w - pw) / rad;
    base = lerp3(hex('#c8301c'), hex('#8a160a'), smooth(0.5, 1, d));
    base = lerp3(base, hex('#4a0a04'), smooth(0.86, 1, d) * 0.8);
    base = lerp3(base, hex('#e05a3a'), smooth(0.7, 0.85, vnoise(r * 0.9, w * 0.9)) * 0.3 * (1 - d));
    shine = 60;
    spk = 1.1;
  } else if (part === 4) {
    // the cut side: pale dough under a lip of sauce
    base = lerp3(hex('#d8b884'), hex('#b02a18'), smooth(2.2, 4, hit));
  } else {
    // the cheese: pale gold, browned leopard spots, sauce showing through thin places
    const sp = smooth(0.66, 0.8, fbm(r * 0.16 + 4, w * 0.16, 3));
    base = lerp3(hex('#ffc850'), hex('#f09a28'), fbm(r * 0.08, w * 0.08, 3));
    base = lerp3(base, hex('#c07a2a'), sp * 0.7);
    base = lerp3(base, hex('#c03a1a'), smooth(0.72, 0.86, vnoise(r * 0.22 + 20, w * 0.22)) * 0.35);
    shine = 40;
    spk = 0.6;
  }
  // frost: rimed over the crust and the slice's left side (the side it skidded on), hoar beads on the tops
  const fk = (part === 2 ? 0.9 : 0.25) + 0.6 * smooth(0, -halfW(Math.max(r, 1)), w) * (part === 2 ? 0.3 : 1);
  const fr = rime(x * 1.6, zh * 1.6, n[2], fk) * (0.45 + 0.55 * smooth(0.6, 0.95, n[2])) * (part === 2 ? 0.9 : 0.5);
  // the crust's roll rimed white along its top, thinning down its sides into crystals
  const crustFr = part === 2 ? smooth(0.45, 0.85, n[2] + 0.35 * (fbm(x * 0.7, zh * 0.7, 3) - 0.5)) * 0.85 : 0;
  base = lerp3(base, hex('#d4e4f4'), Math.max(fr * 0.75, crustFr));
  const z3 = hit * 0.9;
  const [dif, sp] = ringLight(x, y, z3, ns, shine);
  const sky = Math.max(0, -ns[1]) * 0.4 + 0.25;
  // the cool sky and the turf's bounce, the gold key, its highlight
  let R2 = base[0] * (0.16 + 1.05 * dif * GC[0] + 0.2 * sky * 0.7);
  let G2 = base[1] * (0.16 + 1.05 * dif * GC[1] + 0.2 * sky * 0.8);
  let B2 = base[2] * (0.22 + 1.05 * dif * GC[2] + 0.2 * sky * 1.3);
  R2 += 255 * sp * spk;
  G2 += 235 * sp * spk;
  B2 += 190 * sp * spk;
  // the frost's sparkle
  const glint = smooth(0.95, 0.99, hash(Math.floor(x * 1.8), Math.floor(y * 1.8))) * fr;
  R2 += 230 * glint;
  G2 += 230 * glint;
  B2 += 220 * glint;
  // a cool rim on the edges away from the light, a dark ink at the outline
  const out = sliceH(x, (GY0 - y + 1.2 - hit * COS) / SIN)[1] === 0 ? 1 : 0;
  const k = out ? 0.55 : 1;
  put(o, [R2 * k + 10 * (1 - k), G2 * k + 8 * (1 - k), B2 * k + 14 * (1 - k)]);
}

/** Icicles hanging off the slice's near cut edge and its tip (the cheese frozen as it dripped): tapered, pale blue,
 *  inked, a gold glint from the ring on their tops. */
function icicles(ctx: Ctx): void {
  const onSlice = (r: number, w: number, h: number): [number, number] => {
    const x = TIP.x + r * AX[0] + w * PX[0];
    const z = TIP.z + r * AX[1] + w * PX[1];
    return [x, GY0 - z * SIN - h * COS];
  };
  const drops: [number, number, number][] = [];
  for (let i = 0; i < 6; i++) drops.push([26 + i * 28 + 8 * hash(i, 3), halfW(26 + i * 28) - 0.5, 9 + 8 * hash(i, 4)]);
  drops.push([5, 0, 12]);
  ctx.save();
  ctx.lineJoin = 'round';
  for (const [r, w, len] of drops) {
    const [x, y] = onSlice(r, w, 3.2);
    const hw = 1.3 + len * 0.16;
    ctx.beginPath();
    ctx.moveTo(x - hw, y);
    ctx.quadraticCurveTo(x - hw * 0.4, y + len * 0.5, x, y + len);
    ctx.quadraticCurveTo(x + hw * 0.4, y + len * 0.5, x + hw, y);
    ctx.closePath();
    const g = ctx.createLinearGradient(x - hw, 0, x + hw, 0);
    g.addColorStop(0, '#fff6d8');
    g.addColorStop(0.45, '#c8e4ff');
    g.addColorStop(1, '#5a80b8');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba('#18305a', 0.9);
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
  ctx.restore();
}

const SLICE_BOX = { x: 108, y: 168, w: 236, h: 130 };

/** A snowflake: six arms with two pairs of branches, an ink outline, ice-white, a glint. */
function flake(ctx: Ctx, x: number, y: number, r: number, rot: number, sy = 1, a = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, sy);
  ctx.rotate(rot);
  ctx.globalAlpha = a;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const arms = (c: Ctx) => {
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const an = (i / 6) * TAU;
      const ca = Math.cos(an);
      const sa = Math.sin(an);
      c.moveTo(0, 0);
      c.lineTo(ca * r, sa * r);
      for (const [t, l] of [
        [0.45, 0.34],
        [0.72, 0.24],
      ]) {
        const bx = ca * r * t;
        const by = sa * r * t;
        for (const s of [-1, 1]) {
          const ba = an + s * 0.9;
          c.moveTo(bx, by);
          c.lineTo(bx + Math.cos(ba) * r * l, by + Math.sin(ba) * r * l);
        }
      }
    }
  };
  ctx.strokeStyle = '#18305a';
  ctx.lineWidth = Math.max(1.6, r * 0.3);
  arms(ctx);
  ctx.stroke();
  ctx.strokeStyle = '#cfe8ff';
  ctx.lineWidth = Math.max(0.9, r * 0.16);
  arms(ctx);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.95);
  ctx.lineWidth = Math.max(0.5, r * 0.07);
  arms(ctx);
  ctx.stroke();
  // the hexagonal heart, faceted
  ctx.beginPath();
  for (let i = 0; i < 6; i++) ctx.lineTo(Math.cos((i / 6) * TAU + 0.52) * r * 0.24, Math.sin((i / 6) * TAU + 0.52) * r * 0.24);
  ctx.closePath();
  ctx.fillStyle = '#e8f6ff';
  ctx.fill();
  ctx.strokeStyle = '#18305a';
  ctx.lineWidth = Math.max(0.7, r * 0.08);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.06, -r * 0.08, r * 0.08, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ——— the crook ———

/** The crook's foot in the turf, and how high its brass collar stands (the shaft below it, the horn above). */
const FOOT: [number, number] = [352, 280];
const COLLAR = 150;
/** The crook's centreline (screen), foot to nose, and its radius along it: the hazel shaft planted in the turf, a brass
 *  collar, then the ram's-horn hook over the top and down to its flared nose. */
function crookLine(): { p: [number, number][]; r: number[]; s: number[] } {
  const p: [number, number][] = [];
  const r: number[] = [];
  // the shaft: foot to the top of the hook's back, a slight lean and a little bow
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const y = FOOT[1] + (96 - FOOT[1]) * t;
    p.push([FOOT[0] - 14 * t + 3 * Math.sin(t * Math.PI), y]);
    r.push(10 - 1 * t);
  }
  // the hook: an arc over the top and round, its radius closing a little like a horn's curl
  const cx = 292;
  const cy = 96;
  for (let i = 1; i <= 48; i++) {
    const t = i / 48;
    const a = -Math.PI * t;
    const rr = 46 - 5 * t;
    p.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    r.push(9.2 + 3.2 * Math.sin(t * Math.PI * 0.9) - 0.5 * t);
  }
  // down to the nose, flaring out a little
  const [ex, ey] = p[p.length - 1];
  for (let i = 1; i <= 14; i++) {
    const t = i / 14;
    p.push([ex - 5 * t * t + 0.8 * t, ey + 28 * t]);
    r.push(10.4 + 1.1 * t);
  }
  const s: number[] = [0];
  for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return { p, r, s };
}
const CL = crookLine();
/** The collar's arclength up the centreline (the shaft is near upright, so its height above the foot). */
const COLLAR_S = FOOT[1] - COLLAR;

/** The nearest point of the crook's centreline: [distance, arclength, radius there, the normal's x, y]. */
function nearCrook(x: number, y: number): [number, number, number, number, number] {
  let best = 1e9;
  let bs = 0;
  let br = 5;
  let bnx = 0;
  let bny = 0;
  for (let i = 1; i < CL.p.length; i++) {
    const [ax, ay] = CL.p[i - 1];
    const [bx, by] = CL.p[i];
    const ex = bx - ax;
    const ey = by - ay;
    const l2 = ex * ex + ey * ey || 1;
    const t = sat(((x - ax) * ex + (y - ay) * ey) / l2);
    const px = x - (ax + ex * t);
    const py = y - (ay + ey * t);
    const rr = CL.r[i - 1] + (CL.r[i] - CL.r[i - 1]) * t;
    const d = Math.hypot(px, py) - rr;
    if (d < best) {
      best = d;
      bs = CL.s[i - 1] + (CL.s[i] - CL.s[i - 1]) * t;
      br = rr;
      const l = Math.hypot(px, py) || 1;
      bnx = px / l;
      bny = py / l;
    }
  }
  return [best, bs, br, bnx, bny];
}

/** The crook pixel by pixel as a round tube: hazel bark below the collar (red-brown, pale lenticels, a node), a brass
 *  collar, polished horn above (cream to amber with growth ridges, darker towards the nose); lit gold from the ring on
 *  its inside and near side, the cool sky's sheen on its back, an ink line round it. */
function crookPx(x: number, y: number, o: Float32Array): void {
  const [d, s, rr, nx, ny] = nearCrook(x, y);
  if (d > 0.8) return;
  const q = sat((d + rr) / rr);
  const nz = Math.sqrt(Math.max(0, 1 - q * q));
  const n: V3 = norm3([nx * q, ny * q, nz]);
  let base: RGB;
  let shine = 30;
  let spk = 0.5;
  // along the length: up to the collar's arclength the shaft, then the collar, then horn
  if (s < COLLAR_S - 3) {
    base = lerp3(hex('#5a2e1a'), hex('#7a4426'), fbm(s * 0.05, q * 3, 3));
    base = lerp3(base, hex('#c8a078'), smooth(0.86, 0.93, vnoise(s * 0.5, q * 6 + nx * 3)) * 0.6);
    const node = Math.exp(-(((s - 58) / 3) ** 2)) + Math.exp(-(((s - 104) / 2.6) ** 2));
    base = lerp3(base, hex('#3a1a10'), node * 0.6);
    shine = 18;
    spk = 0.35;
  } else if (s < COLLAR_S + 3) {
    base = lerp3(hex('#c89a40'), hex('#6a4a18'), q * 0.6);
    base = lerp3(base, hex('#3a2808'), Math.exp(-(((s - COLLAR_S) / 0.6) ** 2)) * 0.5);
    shine = 70;
    spk = 1.4;
  } else {
    const hs = s - COLLAR_S;
    const ridge = 0.5 + 0.5 * Math.sin(hs * 0.7 + 2 * vnoise(hs * 0.1, 0));
    base = lerp3(hex('#f0dcae'), hex('#c89a5a'), smooth(20, 150, hs) * 0.8 + 0.25 * fbm(hs * 0.06, q * 4 + nx, 3));
    base = lerp3(base, hex('#5a3a20'), smooth(150, 190, hs) * 0.75);
    base = base.map((v) => v * (0.95 + 0.06 * ridge)) as RGB;
    base = lerp3(base, hex('#8a6038'), smooth(0.6, 0.8, vnoise(hs * 0.25, q * 2)) * 0.25);
    shine = 50;
    spk = 0.9;
  }
  const [dif, sp] = ringLight(x, y, n[2] * rr, n, shine);
  const sky = Math.max(0, -n[1] * 0.5 + n[0] * 0.5) * 0.6;
  const after = Math.max(0, -n[0]) * smooth(200, 60, y) * 0.5;
  let R2 = base[0] * (0.16 + 1.6 * dif * GC[0]) + 30 * sky + 90 * after * dif;
  let G2 = base[1] * (0.16 + 1.6 * dif * GC[1]) + 36 * sky + 50 * after * dif;
  let B2 = base[2] * (0.2 + 1.6 * dif * GC[2]) + 70 * sky + 30 * after * dif;
  R2 += 255 * sp * spk;
  G2 += 236 * sp * spk;
  B2 += 190 * sp * spk;
  // a hot rim where the inside of the hook faces the ring
  const rim = smooth(0.7, 0.98, q) * Math.max(0, dot3([nx, ny, 0], norm3([RING.x - x, RING.y - y, 0]))) * smooth(0, 100, s - COLLAR_S);
  R2 += 255 * rim * 0.9;
  G2 += 210 * rim * 0.9;
  B2 += 120 * rim * 0.9;
  const ink = smooth(-1.3, 0.2, d) * (1 - rim);
  o[0] = tone(R2 * (1 - ink) + 12 * ink);
  o[1] = tone(G2 * (1 - ink) + 10 * ink);
  o[2] = tone(B2 * (1 - ink) + 14 * ink);
  o[3] = smooth(0.8, -0.2, d);
}

// ——— the ring ———

/** A five-pointed star, bevelled: ten facets lit from the ring's heart (its own light) and the upper left, an ink
 *  outline, a hot glint. */
function star(ctx: Ctx, x: number, y: number, r: number, rot: number, a = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = a;
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.47 : r;
    const an = (i / 10) * TAU - Math.PI / 2;
    pts.push([Math.cos(an) * rr, Math.sin(an) * rr]);
  }
  // the light's way in the star's own turn
  const la = -2.3 - rot;
  const lx = Math.cos(la);
  const ly = Math.sin(la);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const p of pts) ctx.lineTo(p[0], p[1]);
  ctx.closePath();
  ctx.fillStyle = '#4a2204';
  ctx.strokeStyle = '#3a1804';
  ctx.lineWidth = Math.max(1.2, r * 0.22);
  ctx.stroke();
  for (let i = 0; i < 10; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % 10];
    const mx = (p[0] + q[0]) / 2;
    const my = (p[1] + q[1]) / 2;
    const ml = Math.hypot(mx, my) || 1;
    const k = 0.5 + 0.5 * ((mx / ml) * lx + (my / ml) * ly);
    ctx.fillStyle = k > 0.62 ? '#fff4a8' : k > 0.4 ? '#ffd23a' : k > 0.2 ? '#f0a01c' : '#c46a0a';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(p[0], p[1]);
    ctx.lineTo(q[0], q[1]);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = rgba('#fffef0', 0.95);
  ctx.beginPath();
  ctx.arc(-r * 0.12, -r * 0.16, r * 0.16, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** What rides the ring: stars and flakes in turn, spaced round it. */
const RIDERS: ('s' | 'f')[] = ['s', 'f', 's', 's', 'f', 's'];
const PHASE = 0.35;
/** A rider's place on the ring at angle a: x, y, and how near it is (−1 back … 1 front). */
const onRing = (a: number): [number, number, number] => [RING.x + Math.cos(a) * RING.rx, RING.y + Math.sin(a) * RING.ry, Math.sin(a)];

/** The ring's half behind the hook (`front` false) or in front: its spin trail (arcs of light behind each rider, the
 *  way it spins) and its riders, bigger and brighter at the front. */
/** Live, `orbit` turns the ring on from the still's moment and `spin` turns each star (`spinF` each flake) on its own
 *  middle (each in whole turns a loop: the glint on each comes round with it). */
function ring(ctx: Ctx, front: boolean, orbit = 0, spin = 0, spinF = 0, glow: (ctx: Ctx, x: number, y: number, r: number, col: string, a: number) => void = glowAt): void {
  const phase = PHASE + orbit;
  // the trail: a bright arc following each rider round, fading behind it
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < RIDERS.length; i++) {
    const a0 = phase + (i / RIDERS.length) * TAU;
    for (let k = 0; k < 10; k++) {
      const a = a0 - 0.05 - k * 0.05;
      if (Math.sin(a) >= 0 !== front) continue;
      const [x1, y1] = onRing(a);
      const [x2, y2] = onRing(a - 0.05);
      const f = 1 - k / 10;
      ctx.strokeStyle = rgba(RIDERS[i] === 's' ? '#ffe680' : '#d8f0ff', 0.55 * f * (front ? 1 : 0.6));
      ctx.lineWidth = (front ? 5.5 : 4) * f + 0.8;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }
  // a faint whole orbit
  ctx.strokeStyle = rgba('#fff0b0', front ? 0.6 : 0.35);
  ctx.lineWidth = front ? 2.2 : 1.6;
  ctx.beginPath();
  if (front) ctx.ellipse(RING.x, RING.y, RING.rx, RING.ry, 0, 0.02, Math.PI - 0.02);
  else ctx.ellipse(RING.x, RING.y, RING.rx, RING.ry, 0, Math.PI + 0.02, TAU - 0.02);
  ctx.stroke();
  ctx.restore();
  // the riders, back to front
  const order = RIDERS.map((t, i) => [t, phase + (i / RIDERS.length) * TAU] as const)
    .filter(([, a]) => Math.sin(a) >= 0 === front)
    .sort((p, q) => Math.sin(p[1]) - Math.sin(q[1]));
  for (const [t, a] of order) {
    const [x, y, dz] = onRing(a);
    const k = 0.82 + 0.22 * dz;
    if (t === 's') {
      glow(ctx, x, y, 42 * k, '#ffd860', 0.6 * k);
      star(ctx, x, y, 29 * k, (a - orbit) * 0.9 + 0.2 + spin, 0.78 + 0.22 * k);
    } else {
      glow(ctx, x, y, 32 * k, '#bfe4ff', 0.5 * k);
      flake(ctx, x, y, 23 * k, (a - orbit) * 0.5 + spinF, 1, 0.8 + 0.2 * k);
    }
  }
}

const CROOK_BOX = { x: 228, y: 34, w: 140, h: 266 };

/** The crook's sprite: the crook alone (the ring spins round it live; the still's moment of it is a pair of still-only
 *  sprites, its back half under the crook and its front half over it). */
function crook(ctx: Ctx): void {
  pixels(ctx, CROOK_BOX, crookPx, 2);
}
/** The ring's box (its riders and their glows, round the hook). */
const RING_BOX = { x: 104, y: 30, w: 270, h: 200 };

/** The crook's outline as a path (its tube from the foot to the nose, `pad` wider), for what passes behind it. */
function crookOutline(pad: number): Path2D {
  const n = CL.p.length;
  const side = (sd: number): [number, number][] =>
    CL.p.map(([x, y], i) => {
      const [ax, ay] = CL.p[Math.max(0, i - 1)];
      const [bx, by] = CL.p[Math.min(n - 1, i + 1)];
      const l = Math.hypot(bx - ax, by - ay) || 1;
      const r = CL.r[i] + pad;
      return [x + (sd * -(by - ay) * r) / l, y + (sd * (bx - ax) * r) / l];
    });
  const pth = new Path2D();
  const l = side(1);
  const rgt = side(-1).reverse();
  pth.moveTo(l[0][0], l[0][1]);
  for (const q of l) pth.lineTo(q[0], q[1]);
  // the nose's round end
  const [ex, ey] = CL.p[n - 1];
  pth.arc(ex, ey, CL.r[n - 1] + pad, Math.atan2(l[n - 1][1] - ey, l[n - 1][0] - ex), Math.atan2(rgt[0][1] - ey, rgt[0][0] - ex), false);
  for (const q of rgt) pth.lineTo(q[0], q[1]);
  pth.closePath();
  return pth;
}

// ——— the dog ———

/** The dog: a border collie in its "eye", crouched flat facing left at the slice, head low and level with its
 *  shoulders, forelegs out on the turf, hind legs folded under, tail low; drawn in its own units (DS card units each)
 *  round DOG, the ground at 35. */
const DOG = { x: 556, y: 238 };
const DS = 1.5;
type P = [number, number];
/** The ring's way from the dog (on screen). */
const RING_DIR: [number, number] = [-0.84, -0.54];

/** A closed Catmull-Rom curve through `pts`, sampled `n` points a span. */
function curve(pts: P[], n = 6): P[] {
  const out: P[] = [];
  const m = pts.length;
  for (let i = 0; i < m; i++) {
    const p0 = pts[(i - 1 + m) % m];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % m];
    const p3 = pts[(i + 2) % m];
    for (let s = 0; s < n; s++) {
      const t = s / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}

/** Its outline, nose first, round under the chin, the forelegs and belly, the hind paw, the tail, and back over the rump,
 *  the back, the neck and the skull. */
const DOG_OUT = curve([
  [-121, 3], [-114, 9], [-98, 12], [-80, 12], [-66, 19], [-76, 25], [-98, 26], [-114, 28], [-121, 32], [-114, 36],
  [-80, 36], [-46, 35], [-22, 27], [8, 27], [28, 34], [62, 36], [74, 31], [82, 20], [92, 26], [104, 33], [100, 37],
  [86, 33], [76, 32], [88, 14], [84, -8], [64, -23], [32, -20], [0, -22], [-28, -24], [-46, -21], [-57, -21],
  // the back of the skull flowing up into the ears (semi-erect, the far one behind, the near one's tip folded over
  // towards the nose) and down the forehead: one line, no ear stuck on
  [-59, -26], [-61, -32], [-63, -30], [-65.5, -36], [-68.5, -40.5], [-71, -38], [-71.8, -31], [-73.5, -25], [-79, -22],
  [-88, -18], [-99, -8], [-111, -3],
]);
/** The white: the blaze down its face, its muzzle, the ruff round its neck and down its chest, its forelegs, a hind
 *  paw, its tail's tip. */
const DOG_WHITE: P[][] = [
  curve([[-96, -17], [-90, -21], [-86, -19], [-93, -7], [-101, -4]], 4),
  // the muzzle, its white running back along the lower jaw into the throat
  curve([[-124, 2], [-110, -3], [-100, -1], [-92, 5], [-85, 8], [-84, 13], [-100, 13], [-114, 12]], 4),
  // the collar: from behind the ears it sweeps down and forward round the neck to the throat, one curve
  curve([[-62, -19], [-56, -12], [-53, 4], [-50, 24], [-64, 27], [-80, 22], [-90, 14], [-84, 7], [-76, -3], [-68, -13]], 4),
  curve([[-124, 26], [-96, 24], [-66, 24], [-56, 30], [-58, 38], [-124, 38]], 4),
  curve([[26, 30], [44, 28], [64, 32], [64, 38], [26, 38]], 4),
  curve([[96, 26], [110, 30], [108, 40], [92, 36]], 4),
];
/** The grid its distances are kept in (its units, 0.5 a cell): inside distance and whiteness, made while it paints and
 *  let go after. */
const DG = { x0: -130, y0: -46, step: 0.5, nx: 520, ny: 176 };
function dogGrid(): { d: Float32Array; w: Float32Array } {
  const d = new Float32Array(DG.nx * DG.ny);
  const w = new Float32Array(DG.nx * DG.ny);
  for (let j = 0; j < DG.ny; j++) {
    for (let i = 0; i < DG.nx; i++) {
      const x = DG.x0 + i * DG.step;
      const y = DG.y0 + j * DG.step;
      const k = j * DG.nx + i;
      d[k] = -polyDist(DOG_OUT, x, y);
      if (d[k] < -2) continue;
      let wd = 1e9;
      for (const p of DOG_WHITE) wd = Math.min(wd, polyDist(p, x, y));
      w[k] = wd;
    }
  }
  return { d, w };
}
/** A grid's value at (x, y) in the dog's units (bilinear). */
function at(g: Float32Array, x: number, y: number, out = -9): number {
  const u = (x - DG.x0) / DG.step;
  const v = (y - DG.y0) / DG.step;
  const i = Math.floor(u);
  const j = Math.floor(v);
  if (i < 0 || j < 0 || i >= DG.nx - 1 || j >= DG.ny - 1) return out;
  const fx = u - i;
  const fy = v - j;
  const k = j * DG.nx + i;
  return (g[k] * (1 - fx) + g[k + 1] * fx) * (1 - fy) + (g[k + DG.nx] * (1 - fx) + g[k + DG.nx + 1] * fx) * fy;
}
/** Its form's height at (x, y) (its units): a rounded pillow from the outline in, the shoulder, the haunch and the
 *  skull swelling out of it. */
function height(d: number, x: number, y: number): number {
  const pillow = Math.sqrt(Math.max(0, Math.min(d, 22)) / 22) * 14;
  const g = (cx: number, cy: number, r: number, a: number) => a * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r));
  return pillow + g(-36, -10, 16, 6) + g(60, -6, 20, 8) + g(-82, -10, 12, 5) + g(-108, 4, 8, 2) - g(-58, -4, 7, 3);
}

/** Its body drawn shorter than its outline's design (behind the shoulder, BODY_K as long): from the picture's x
 *  (its units) back to the design's. */
const BODY_K = 0.8;
const unwarp = (x: number): number => (x > -40 ? -40 + (x + 40) / BODY_K : x);

/** The dog pixel by pixel (card units in): one form, black and white, its coat in long strands running back along the
 *  body and down the legs, its outline eaten into by the fur; lit gold from the ring up at the left with a hard
 *  terminator, a gold rim along the edges facing it, the cool sky's sheen on its black, the frost's pale bounce under
 *  it, an ink line round it. */
function dogPx(G: { d: Float32Array; w: Float32Array }, cx: number, cy: number, o: Float32Array): void {
  const x = unwarp((cx - DOG.x) / DS);
  const y = (cy - DOG.y) / DS;
  const d = at(G.d, x, y);
  if (d < -1.5) return;
  // the face's short coat blends into the body's long strands over the cheek (no seam where one meets the other)
  const fc = smooth(-74, -96, x);
  const strand = fc * vnoise(x * 0.6, y * 0.6) + (1 - fc) * vnoise(x * 0.2 + vnoise(x * 0.06, y * 0.06) * 3, y * 0.7);
  const hang = vnoise(x * 0.7, y * 0.08);
  // (the ears' edges kept clean: short fur)
  const ear = smooth(-24, -29, y) * smooth(-57, -62, x) * smooth(-80, -76, x);
  const shag = fc * 0.25 + (1 - fc) * (y > 18 && x > -50 && x < 26 ? 2.4 : 1.3 * (1 - 0.9 * ear));
  const edge = d + 1.2 - shag * (hang * 0.6 + strand * 0.4) * 1.4;
  if (edge <= 0) return;
  const e = 0.6;
  const hgt = (u: number, v: number) => height(at(G.d, u, v), u, v);
  const gx = (hgt(x + e, y) - hgt(x - e, y)) / (2 * e);
  const gy = (hgt(x, y + e) - hgt(x, y - e)) / (2 * e);
  const n = norm3([-gx * 1.1 + (strand - 0.5) * 0.25, -gy * 1.1, 1]);
  const wd = at(G.w, x, y, 9);
  const wt = 1 - smooth(-0.6, 0.6, wd + (vnoise(x * 0.5, y * 0.9) - 0.5) * 2.2);
  let col = lerp3(hex('#121016'), hex('#f2ebe0'), wt);
  // (the ears a shade darker than the skull: thin leather under short fur)
  col = col.map((v) => v * (0.86 + 0.24 * strand) * (1 - 0.3 * ear)) as RGB;
  // the ring's light: strongest on its head and forequarters, falling off along its back
  const fall = 0.45 + 0.75 * smooth(60, -110, x);
  const nd = n[0] * RING_DIR[0] + n[1] * RING_DIR[1] * 0.7 + n[2] * 0.42;
  const key = smooth(0.14, 0.3, nd) * (0.5 + 0.5 * nd) * fall;
  const dark = 1 - wt;
  let Rc = col[0] * (0.36 + key * 1.3) + key * dark * (40 + 34 * strand);
  let Gc = col[1] * (0.36 + key * 1.05) + key * dark * (30 + 26 * strand);
  let B = col[2] * (0.5 + key * 0.7) + key * dark * (18 + 16 * strand);
  const sky = Math.max(0, -n[1] * 0.7 + n[2] * 0.3) * (1 - key);
  Rc += (14 + 10 * wt) * sky;
  Gc += (18 + 16 * wt) * sky;
  B += (46 + 34 * wt) * sky;
  const bounce = Math.max(0, n[1]) * 0.5;
  Rc += 26 * bounce * (0.3 + wt);
  Gc += 34 * bounce * (0.3 + wt);
  B += 48 * bounce * (0.3 + wt);
  // the ring's rim along its edges facing up and left, fringed by the fur
  const ex = at(G.d, x - 1.2, y - 0.6) - d;
  const ey2 = at(G.d, x - 0.5, y - 1.2) - d;
  const rim = Math.max(smooth(-0.2, -0.9, ex), smooth(-0.3, -1, ey2) * (0.4 + 0.4 * smooth(30, -60, x))) * smooth(4, 0.5, d) * (0.6 + 0.6 * strand) * 1.2 * fall;
  Rc += 255 * rim;
  Gc += 200 * rim;
  B += 110 * rim;
  const ink = (1 - smooth(0.2, 1.1, edge)) * (1 - Math.min(1, rim));
  o[0] = tone(Rc * (1 - ink) + 10 * ink);
  o[1] = tone(Gc * (1 - ink) + 8 * ink);
  o[2] = tone(B * (1 - ink) + 12 * ink);
  o[3] = smooth(0, 0.45, edge);
}

/** Its face (its own units): the ears (semi-erect, the tips folded over, the near one catching the gold through it), the
 *  eye fixed on the slice (amber, a glint, under a hard brow), the nose, the line of its mouth. */
function face(ctx: Ctx): void {
  // the ears are in the outline: here only the near ear's fold (a crease where its tip turns over) and the gold coming
  // through its thin edge, both on the one form
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#000000', 0.55);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-66, -36.5);
  ctx.quadraticCurveTo(-68.5, -35.5, -71, -36);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffc878', 0.5);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-72.6, -26.5);
  ctx.quadraticCurveTo(-72, -32, -70.9, -37);
  ctx.stroke();
  const eyeX = -91;
  const eyeY = -10;
  ctx.fillStyle = '#100a0a';
  ctx.beginPath();
  ctx.ellipse(eyeX, eyeY, 4.8, 3.6, -0.15, 0, TAU);
  ctx.fill();
  const eg = ctx.createRadialGradient(eyeX - 0.6, eyeY - 0.2, 0.3, eyeX, eyeY, 3.6);
  eg.addColorStop(0, '#ffd878');
  eg.addColorStop(0.7, '#cc7a1e');
  eg.addColorStop(1, '#5a3008');
  ctx.fillStyle = eg;
  ctx.beginPath();
  ctx.ellipse(eyeX, eyeY, 3.6, 2.8, -0.15, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#060408';
  ctx.beginPath();
  ctx.ellipse(eyeX - 1.4, eyeY + 0.4, 1.6, 2.2, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eyeX - 1.8, eyeY - 0.6, 0.65, 0, TAU);
  ctx.fill();
  // the brow: a hard frown down towards the slice
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(eyeX - 5, eyeY - 3);
  ctx.quadraticCurveTo(eyeX, eyeY - 6, eyeX + 5, eyeY - 5);
  ctx.stroke();
  const nx = -120;
  const ny = 2.5;
  const ng = ctx.createRadialGradient(nx - 1, ny - 1.2, 0.3, nx, ny, 3.6);
  ng.addColorStop(0, '#8a7a70');
  ng.addColorStop(1, '#0a080c');
  ctx.fillStyle = ng;
  ctx.beginPath();
  ctx.ellipse(nx, ny, 3.6, 3, 0.2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#2a2026', 0.9);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(nx + 2, ny + 5.5);
  ctx.quadraticCurveTo(nx + 9, ny + 9, nx + 17, ny + 7);
  ctx.stroke();
}

/** Frosted blades of grass along the near turf, a stroke each: rimed white at the tip, gold where the ring reaches. */
function blades(ctx: Ctx, y0: number, y1: number, n: number, seed: number, x0 = 0, x1 = W): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = x0 + hash(i, seed) * (x1 - x0);
    const y = y0 + (y1 - y0) * hash(i, seed + 1) ** 0.7;
    const d = smooth(y0, y1, y);
    const h = (3 + 6 * hash(i, seed + 2)) * (0.6 + 0.7 * d);
    const lean = (hash(i, seed + 3) - 0.5) * h * 0.7;
    const g = Math.exp(-Math.hypot((x - RING.x) * 0.9, (y - 252) * 2.2) / 110);
    ctx.strokeStyle = rgba(hash(i, seed + 4) < 0.5 ? '#1a3024' : '#2e4a32', 0.85);
    ctx.lineWidth = 0.9 + 0.6 * d;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * 0.3, y - h * 0.6, x + lean, y - h);
    ctx.stroke();
    ctx.strokeStyle = rgba(g > 0.3 ? '#fff0c8' : '#cfe0f4', 0.35 + 0.5 * Math.max(g, 0.3));
    ctx.lineWidth = 0.6 + 0.4 * d;
    ctx.beginPath();
    ctx.moveTo(x + lean * 0.55, y - h * 0.7);
    ctx.lineTo(x + lean, y - h);
    ctx.stroke();
  }
  ctx.restore();
}

const DOG_BOX = { x: DOG.x - 132 * DS, y: DOG.y - 47 * DS, w: W + 6 - (DOG.x - 132 * DS), h: 87 * DS };

function dog(ctx: Ctx): void {
  const G = dogGrid();
  pixels(ctx, DOG_BOX, (x, y, o) => dogPx(G, x, y, o), 2);
  ctx.save();
  ctx.translate(DOG.x, DOG.y);
  ctx.scale(DS, DS);
  face(ctx);
  ctx.restore();
}

// ——— the picture ———

/** The flake settled on the slice's cheese (lying flat, so squashed), where the falling one lands. */
const SETTLED: [number, number] = [252, 246];
/** Where the falling flake starts (on the ring's front, below the hook). */
const FALL0: [number, number] = [236, 150];
const FALL_BOX = { x: FALL0[0] - 18, y: FALL0[1] - 18, w: 36, h: 36 };

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, hillPx);
  L.surround(ctx, 0.7);
  // the ring's light pooled on the turf under it, round the slice
  L.pool(ctx, RING.x, 252, 170, 34, 0.35);
  blades(ctx, 214, H, 260, 11);
  // the crook's foot in the turf, its contact, a few rimed tufts round it
  L.contact(ctx, FOOT[0], FOOT[1], 18, 4, 1);
  L.contact(ctx, FOOT[0] + 1, FOOT[1] + 0.5, 11, 2.2, 1);
  L.contact(ctx, FOOT[0] + 1, FOOT[1] + 0.5, 8, 1.4, 1);
  // the slice
  pixels(ctx, SLICE_BOX, slicePx, 2);
  icicles(ctx);
  flake(ctx, SETTLED[0], SETTLED[1], 11, 0.3, 0.55);
  glowAt(ctx, SETTLED[0], SETTLED[1], 16, '#cfe8ff', 0.25, 0.55);
  // the dog, its long contact on the turf
  L.contact(ctx, DOG.x - 20, DOG.y + 35 * DS, 140, 7, 0.9);
  dog(ctx);
  blades(ctx, DOG.y + 30 * DS, H, 80, 23, DOG.x - 140, W);
  blades(ctx, 255, H, 60, 31, SLICE_BOX.x, SLICE_BOX.x + SLICE_BOX.w);
  L.bloom(ctx, 0.4, 90);
  // the ring's gold thrown wide: on the turf and the slice below it, the dog's muzzle, the sky round the hook
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, RING.x, RING.y, 190, '#ffb040', 0.16);
  glowAt(ctx, RING.x + 10, 238, 150, '#ffb848', 0.12, 0.4);
  glowAt(ctx, DOG.x - 112 * DS, DOG.y - 4, 50, '#ffb848', 0.12);
  ctx.restore();
}

export const CROWD_CARD: CardSceneSpec = {
  id: 'crowd',
  frame: 'window',
  motion: 'idle',
  focus: { x: 250, y: 165, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    // the still's moment of the ring (live, the ambient spins it): its back half under the crook, its front over it
    { id: 'ringBack', motion: 'sprite', stillOnly: true, box: RING_BOX, draw: (ctx) => ring(ctx, false) },
    { id: 'crook', motion: 'sprite', box: CROOK_BOX, draw: (ctx) => crook(ctx) },
    { id: 'ringFront', motion: 'sprite', stillOnly: true, box: RING_BOX, draw: (ctx) => ring(ctx, true) },
    {
      id: 'fall',
      motion: 'sprite',
      liveOnly: true,
      box: FALL_BOX,
      draw: (ctx) => flake(ctx, FALL0[0], FALL0[1], 11, 0.2),
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.18, cool: 0.34, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.4),
};

/** The ring's turns a loop (it whips round one more through the beat, as it tugs the crook). */
const TURNS = 2;
const LOOP = 5;
const AT = 1.2;
const DUR = 2.4;

/** Lay a sprite's placing on the context (as the page draws it), so what's drawn next rides it. */
function onSprite(ctx: Ctx, sp: CardSprite): void {
  ctx.translate(sp.pivot[0] + sp.x, sp.pivot[1] + sp.y);
  ctx.rotate(sp.rotation);
  ctx.scale(sp.scaleX, sp.scaleY);
  ctx.translate(-sp.pivot[0], -sp.pivot[1]);
}

/** Frost on the turf and the slice round the crook's foot, glinting in the ring's light: where, how big, how often. */
const FROST = Array.from({ length: 40 }, (_, i) => ({ x: 120 + hash(i, 501) * 225, y: 222 + hash(i, 502) * 74, r: 3 + hash(i, 503) * 4, n: 2 + Math.floor(hash(i, 504) * 3), ph: hash(i, 505) }))
  // (clear of the crook's shaft and the dog)
  .filter((q) => Math.abs(q.x - FOOT[0]) > 16);

/** The ambient (all loop, under the beat): the ring keeps spinning round the hook, its stars and snowflakes riding round
 *  it (behind the crook on its far side, in front on its near side; one more turn, whipped, through the beat), each star
 *  turning as it goes; and frost glints on the turf and the slice in the ring's light. Whole cycles a loop. */
function crowdAmbient(k: CardLive): RareAmbient {
  const ck = k.sprite('crook');
  // behind the crook: everything but its outline (even-odd against a frame round the picture)
  const behind = new Path2D();
  behind.rect(-60, -60, W + 120, H + 120);
  behind.addPath(crookOutline(1));
  const frost = k.calm ? FROST.filter((_, i) => i % 3 === 0) : FROST;
  return {
    draw(ctx, p, u) {
      const whip = u < 0 ? 0 : u * u * u * (u * (6 * u - 15) + 10);
      const orbit = TAU * (TURNS * p + whip);
      // (each turns on its middle in whole turns: its glint comes round too; the beat's whip is a whole turn of each)
      const spin = TAU * (2 * p + whip);
      const spinF = TAU * (p + whip);
      ctx.save();
      onSprite(ctx, ck);
      ctx.save();
      ctx.clip(behind, 'evenodd');
      ring(ctx, false, orbit, spin, spinF, glowFast);
      ctx.restore();
      ring(ctx, true, orbit, spin, spinF, glowFast);
      ctx.restore();
      // frost glinting
      for (const q of frost) {
        const a = Math.max(0, Math.sin(TAU * (q.n * p + q.ph))) ** 6;
        if (a > 0.05) twinkle(ctx, q.x, q.y, q.r * (0.6 + 0.6 * a), 0.85 * a, 0.3, '#eaf6ff');
      }
    },
  };
}

registerCardScene(
  CROWD_CARD,
  rareLive({
    loop: LOOP,
    at: AT,
    dur: DUR,
    sprites: { crook: 1, fall: 0 },
    setup(k) {
      const ck = k.sprite('crook');
      const fl = k.sprite('fall');
      ck.pivot = [FOOT[0], FOOT[1]];
      fl.pivot = [FALL0[0], FALL0[1]];
      return {
        beat(u) {
          // the ring tugs the crook: it rocks on its foot and settles
          ck.rotation = -0.03 * spring(sat(u / 0.8), 3, 0.12);
          ck.scaleY = 1 - 0.01 * bump(u, 0.1);
          // a flake shaken off the ring flutters down onto the slice and melts into the settled one
          const t = smooth(0.05, 0.85, u);
          fl.alpha = smooth(0.02, 0.1, u) * (1 - smooth(0.8, 0.95, u));
          fl.x = (SETTLED[0] - FALL0[0]) * t + 8 * Math.sin(t * 9) * (1 - t);
          fl.y = (SETTLED[1] - FALL0[1]) * t;
          fl.rotation = 1.8 * t;
          fl.scaleY = 1 - 0.45 * smooth(0.6, 0.85, u);
        },
        draw(ctx, u) {
          const f = flash(u - 0.02, 0.5);
          if (f > 0) {
            glowFast(ctx, RING.x, RING.y, 90, '#ffd860', 0.45 * f);
            glowFast(ctx, RING.x, RING.y, 30, '#fff6d0', 0.5 * f);
          }
        },
      };
    },
    ambient: crowdAmbient,
  }),
);
