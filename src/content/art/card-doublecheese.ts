// Double Cheese's card (Rare: a still and one idle beat; the gate's DC2, the two cows, re-checked in the Rare pilot:
// no foot, a low morning sun behind the cows rimming their backs, the cheese pull glowing, round necks; painted fresh in
// Rare batch 21, 2026-12-17). The card regrows a slice on your weakest pizza, so: a flat polder meadow at sunrise, two
// big friendly cows either side of a milk churn with a pepperoni pizza on its lid. A slice has just popped back up out of
// its gap, a long cheese pull stretched gold between it and the pizza (the double), and the brown cow throws her head
// back and MOOs while the black-and-white one gazes at it.
//
// Lit with the kit's lighting pass (keyLight): the one light is the low sun just over the horizon behind the
// black-and-white cow's back, so every form is rimmed gold on its sunward edges, the fur along the backs glows in a fuzz,
// the ears glow through, and the shade sides take the cool morning sky; the cheese pull, translucent and backlit, is
// the brightest thing. Shadows run long towards us across the dewy grass.
//
// The cows and the churn are painted pixel by pixel: each cow one outline (Tron's drawing rule, 2026-12-22), a set of
// round masses melted together (a smooth union of ellipses and tapered capsules, inflated into a height field): the
// barrel, the haunch and the shoulder flowing down into her near legs (the hind leg back to its hock), her body ending
// at her shoulder so her neck shows, running from the withers on into the back of her head (down to the pizza, the
// Holstein's; up to moo, the brown cow's) with the dewlap under it into the brisket, then her head and muzzle (redrawn
// in the final review's R1, 2026-12-23), the udder; the hooves, the muzzle, the face's blaze and patches colour zones within it; her far legs behind it (their
// tops under her belly), her ears and horns behind her poll (the Holstein's near ear lying over her neck). Lit from the
// sun behind (wrap and rim), the sky above and the grass below; the churn a surface of revolution in galvanised steel.
//
// Far to near: the sky, the sun's halo, the poplars and a windmill on the horizon, the shining ditch, the meadow
// (still); the cows; the churn and the pizza with its gap (still); the cheese pull (a sprite that stretches); the slice
// (a sprite that pops). Live: the moo's rings and the pop's sparkle (top); and all loop (the ambient, so it never
// pauses) pollen drifting up through the sun's rays, the rays breathing, steam curling off the pizza, the pull's glow.

import { type CardSceneSpec } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, ambientMotes, bump, flash, rareLive, spring } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { ribbon } from '../../art/scene/warp';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';
import { reliefTop } from './cardBits';

const C = cardCache('doublecheese');
const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#16120e';
/** The horizon. */
const HZ = 132;
/** The sun, just over the horizon behind the black-and-white cow's back. */
const SUN: [number, number] = [168, 124];
/** The churn: its axis, its foot on the grass and its lid's top. */
const CHURN = { x: 300, foot: 292, lid: 186 };
/** The pizza on the lid: its centre, its width, how squashed (the eye's height), its crust's thickness. */
const PIZ = { x: 300, y: 182, w: 158, sq: 0.36, t: 10 };
/** The gap: the front slice's middle angle (down the screen: towards us) and its half width. */
const GAP = { a: Math.PI / 2 + 0.12, half: Math.PI / 8 };
/** How high the slice hovers over its gap in the still. */
const LIFT = 76;
/** The slice drawn a little bigger than its gap (it reads at a row's size). */
const SL_K = 1.22;

/** The one light: the low sun behind the cows. */
const L = keyLight({ x: SUN[0], y: SUN[1], col: '#ffb24c', reach: 330, dark: '#0c1826', fill: '#56708e', hot: '#fff6dc', rimCol: '#ffe2a2' });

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
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// ——— the round masses: a smooth union of ellipses and tapered capsules, inflated and lit pixel by pixel ———

/** An ellipse (centre, radii, turn) or a tapered capsule (two ends, their radii). */
type Prim = ({ e: [number, number, number, number, number] } | { c: [number, number, number, number, number, number] }) & {
  /** How softly this mass melts into the ones before it (units; default the part's k). */
  k?: number;
};

function primSdf(p: Prim, x: number, y: number): number {
  if ('e' in p) {
    const [cx, cy, rx, ry, rot] = p.e;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const px = c * (x - cx) + s * (y - cy);
    const py = -s * (x - cx) + c * (y - cy);
    const q = Math.hypot(px / rx, py / ry);
    const g = Math.hypot(px / (rx * rx), py / (ry * ry));
    return g > 1e-6 ? ((q - 1) * q) / g : -Math.min(rx, ry);
  }
  const [ax, ay, bx, by, ra, rb] = p.c;
  const dx = bx - ax;
  const dy = by - ay;
  const t = sat(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t) - (ra + (rb - ra) * t);
}

function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

interface Part {
  prims: Prim[];
  /** How softly the masses melt together (units). */
  k?: number;
  /** How far in the form rounds over (units): a leg's radius, a body's. */
  R: number;
  /** Its colour at a point (the hide's patches, a muzzle's pink). */
  col: (x: number, y: number) => RGB;
  /** The ink line's width (units), the backlit fuzz outside its sunward edge (units), the sun through it (ears). */
  ink?: number;
  fur?: number;
  glow?: number;
  /** Darker (a far leg in the body's shade): 0 … 1. */
  dim?: number;
  /** The sun's rim on it (0…1+), default 1. */
  rim?: number;
  /** A form of the part that stands in front of the rest of it (a muzzle thrown back across the chest): its edge is
   *  drawn where it lies over the part (the jaw's line over the chest: an edge in front, not a join) and casts a soft
   *  shade on what's behind, except where it runs into `join` (the rest of the head it grows from). */
  front?: { prims: Prim[]; join: Prim[] };
}

const SKY_FILL = hex('#c4d2ea');
const GROUND_FILL = hex('#9aa65a');
const SUN_C = hex('#ffbe62');
const RIM_C = hex('#ffe6b0');
const INK_C = hex(INK);

/** A mass's height out of the picture (units): an ellipsoid over an ellipse, a round tube over a capsule; 0 outside. */
function primH(p: Prim, x: number, y: number): number {
  if ('e' in p) {
    const [cx, cy, rx, ry, rot] = p.e;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const px = (c * (x - cx) + s * (y - cy)) / rx;
    const py = (-s * (x - cx) + c * (y - cy)) / ry;
    const q = 1 - px * px - py * py;
    return q > 0 ? Math.sqrt(q) * Math.min(rx, ry) : 0;
  }
  const [ax, ay, bx, by, ra, rb] = p.c;
  const dx = bx - ax;
  const dy = by - ay;
  const t = sat(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
  const r = ra + (rb - ra) * t;
  const q = r * r - (x - ax - dx * t) ** 2 - (y - ay - dy * t) ** 2;
  return q > 0 ? Math.sqrt(q) : 0;
}

/** A part's height: its masses' heights melted together (a smooth maximum), so the joins round over. */
function partH(pt: Part, x: number, y: number): number {
  let h = 0;
  const k = pt.k ?? 6;
  for (const p of pt.prims) h = -smin(-h, -primH(p, x, y), (p.k ?? k) * 0.8);
  return h;
}

/** A part's signed distance (units; negative inside). */
function partSdf(pt: Part, x: number, y: number): number {
  let d = 1e9;
  const k = pt.k ?? 6;
  for (const p of pt.prims) d = smin(d, primSdf(p, x, y), p.k ?? k);
  return d;
}

/** Paint a part pixel by pixel in the context's own scale: its form rounded from its outline, lit from the sun behind
 *  (a wrap on the sunward edges, a rim, a fuzz of backlit hair outside them), the sky on its top and the grass's green
 *  on its underside, an ink line round it that turns gold where the sun catches it. */
function paintPart(ctx: Ctx, pt: Part): void {
  const { cv, gv, I0, J0 } = partCanvases(ctx.getTransform(), pt);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(gv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
  gv.width = gv.height = 0;
}

/** A part painted on canvases of its own in device pixels for the transform `m` (paintPart's): its form, and the sun's
 *  light through its hair and along its rim to lay on with 'lighter'; at (I0, J0) in device pixels (or only over
 *  `region`, device pixels). */
function partCanvases(m: DOMMatrix, pt: Part, region?: Region): Region & { cv: HTMLCanvasElement; gv: HTMLCanvasElement } {
  const k = Math.hypot(m.a, m.b) || 1;
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (const p of pt.prims) {
    if ('e' in p) {
      const r = Math.max(p.e[2], p.e[3]);
      x0 = Math.min(x0, p.e[0] - r);
      x1 = Math.max(x1, p.e[0] + r);
      y0 = Math.min(y0, p.e[1] - r);
      y1 = Math.max(y1, p.e[1] + r);
    } else {
      const r = Math.max(p.c[4], p.c[5]);
      x0 = Math.min(x0, p.c[0] - r, p.c[2] - r);
      x1 = Math.max(x1, p.c[0] + r, p.c[2] + r);
      y0 = Math.min(y0, p.c[1] - r, p.c[3] - r);
      y1 = Math.max(y1, p.c[1] + r, p.c[3] + r);
    }
  }
  const pad = (pt.fur ?? 0) + 3;
  const I0 = region?.I0 ?? Math.floor(m.e + (x0 - pad) * k);
  const J0 = region?.J0 ?? Math.floor(m.f + (y0 - pad) * k);
  const Wp = region?.Wp ?? Math.ceil((x1 - x0 + pad * 2) * k) + 2;
  const Hp = region?.Hp ?? Math.ceil((y1 - y0 + pad * 2) * k) + 2;
  const [cv, cx] = makeCanvas(Wp, Hp);
  const img = cx.createImageData(Wp, Hp);
  const d = img.data;
  // (the sun's light through the hair and along the rim, laid on with 'lighter' so it outshines the sky behind)
  const [gv, gc] = makeCanvas(Wp, Hp);
  const gimg = gc.createImageData(Wp, Hp);
  const gd = gimg.data;
  const R = pt.R;
  const e = 0.6;
  const fur = pt.fur ?? 0;
  const ink = pt.ink ?? 1.1;
  const dim = pt.dim ?? 0;
  const rimK = pt.rim ?? 1;
  const hOf = (sd: number) => {
    if (sd >= 0) return 0;
    const t = Math.min(1, -sd / R);
    return R * Math.sqrt(1 - (1 - t) * (1 - t));
  };
  for (let j = 0; j < Hp; j++) {
    const y = (J0 + j + 0.5 - m.f) / k;
    for (let i = 0; i < Wp; i++) {
      const x = (I0 + i + 0.5 - m.e) / k;
      const sd = partSdf(pt, x, y);
      if (sd > fur + 1) continue;
      // the way to the sun across the picture, and how near it is
      let sx = SUN[0] - x;
      let sy = SUN[1] - y;
      const sl = Math.hypot(sx, sy) || 1;
      sx /= sl;
      sy /= sl;
      const near = 0.5 + 0.5 * sat(1 - sl / 420);
      // the outline's normal (outward), from the distance's slope
      const gx = partSdf(pt, x + e, y) - partSdf(pt, x - e, y);
      const gy = partSdf(pt, x, y + e) - partSdf(pt, x, y - e);
      const gl = Math.hypot(gx, gy) || 1;
      const ox = gx / gl;
      const oy = gy / gl;
      // how much an edge facing (ox, oy) catches the sun low behind everything: its top edges most (the halo over the
      // backs), the edges turned towards the sun more, its underside not at all
      const facing = sat(0.55 * sat(-oy * 0.9 + 0.35) + 0.45 * (ox * sx + oy * sy));
      const p = (j * Wp + i) * 4;
      if (sd > 0) {
        // the backlit fuzz outside the sunward edge
        if (fur <= 0 || facing <= 0.05) continue;
        const hair = vnoise(x * 1.7 + y * 0.3, y * 1.7 - x * 0.3) * vnoise(x * 0.5, y * 0.5);
        const a = Math.min(1, (1 - sd / fur) * smooth(0.08, 0.45, facing) * (0.45 + hair * 1.2) * near * 1.4 * rimK);
        if (a <= 0) continue;
        gd[p] = RIM_C[0];
        gd[p + 1] = RIM_C[1];
        gd[p + 2] = RIM_C[2];
        gd[p + 3] = Math.min(255, a * 255);
        continue;
      }
      // the rounded form's normal
      const hc = Math.max(partH(pt, x, y), hOf(sd));
      const hx = (Math.max(partH(pt, x + e, y), hOf(partSdf(pt, x + e, y))) - Math.max(partH(pt, x - e, y), hOf(partSdf(pt, x - e, y)))) / (2 * e);
      const hy = (Math.max(partH(pt, x, y + e), hOf(partSdf(pt, x, y + e))) - Math.max(partH(pt, x, y - e), hOf(partSdf(pt, x, y - e)))) / (2 * e);
      let nx = -hx;
      let ny = -hy;
      let nz = 1;
      const nl = Math.hypot(nx, ny, nz);
      nx /= nl;
      ny /= nl;
      nz /= nl;
      const A = pt.col(x, y);
      // fur: a fine grain along the hair, a little darker in the hollows
      const grain = 0.84 + 0.14 * vnoise(x * 1.6 + y * 0.5, y * 3.2) + 0.12 * vnoise(x * 0.45, y * 2.4) + 0.06 * vnoise(x * 0.3, y * 0.3);
      const ao = 0.72 + 0.28 * sat(hc / (R * 0.5));
      // the sky above and the grass below on its shade, a soft light from our side
      const up = sat(0.68 - 0.6 * ny);
      const amb = 0.4 + 0.3 * nz;
      const fr = (GROUND_FILL[0] + (SKY_FILL[0] - GROUND_FILL[0]) * up) / 255;
      const fg = (GROUND_FILL[1] + (SKY_FILL[1] - GROUND_FILL[1]) * up) / 255;
      const fb = (GROUND_FILL[2] + (SKY_FILL[2] - GROUND_FILL[2]) * up) / 255;
      const lum = (A[0] * 0.3 + A[1] * 0.59 + A[2] * 0.11) / 255;
      // the sun behind: a wrap round the sunward edges and a rim at the silhouette
      const n2 = Math.hypot(nx, ny) || 1;
      const ux = nx / n2;
      const uy = ny / n2;
      const toward = sat(0.55 * sat(-uy * 0.9 + 0.35) + 0.45 * (ux * sx + uy * sy));
      const edge = 1 - nz;
      const wrap = toward * Math.pow(edge, 0.9) * 1.3;
      const rim = toward * Math.pow(edge, 1.7) * 2.6;
      // and through it, where it's thin (an ear)
      const thru = (pt.glow ?? 0) * sat(0.6 + 0.4 * toward);
      const sun = (wrap * (0.45 + 0.75 * lum) + rim + thru) * near * rimK;
      // (away from the sun the forms fall into the morning's cool shade)
      const kk = ao * grain * amb * (0.66 + 0.5 * up) * (0.72 + 0.28 * sat(1 - sl / 380)) * (1 - dim * 0.55);
      let r = A[0] * fr * kk + SUN_C[0] * sun * (0.45 + 0.55 * (A[0] / 255));
      let g = A[1] * fg * kk + SUN_C[1] * sun * (0.45 + 0.55 * (A[1] / 255));
      let b = A[2] * fb * kk + SUN_C[2] * sun * (0.4 + 0.5 * (A[2] / 255));
      // a form in front of the rest (the muzzle over the chest): its edge, and its soft shade on what's behind
      if (pt.front) {
        let fd = 1e9;
        for (const q of pt.front.prims) fd = Math.min(fd, primSdf(q, x, y));
        let jd = 1e9;
        for (const q of pt.front.join) jd = Math.min(jd, primSdf(q, x, y));
        const away = smooth(0, 3, jd);
        const edgeL = (1 - smooth(0.25, 1.1, Math.abs(fd))) * away;
        const shade = fd > 0 ? (1 - smooth(0, 8, fd)) * away * 0.42 : 0;
        r = r * (1 - shade) + (INK_C[0] - r) * edgeL * 0.55;
        g = g * (1 - shade) + (INK_C[1] - g) * edgeL * 0.55;
        b = b * (1 - shade) + (INK_C[2] - b) * edgeL * 0.55;
      }
      // the ink line, gold where the sun catches the edge
      const il = smooth(ink, ink * 0.25, -sd);
      if (il > 0) {
        const gold = sat(facing * 1.5) * near * rimK;
        const ir = INK_C[0] + (RIM_C[0] - INK_C[0]) * gold;
        const ig = INK_C[1] + (RIM_C[1] - INK_C[1]) * gold;
        const ib = INK_C[2] + (RIM_C[2] - INK_C[2]) * gold;
        r += (ir - r) * il * 0.9;
        g += (ig - g) * il * 0.9;
        b += (ib - b) * il * 0.9;
      }
      d[p] = r > 255 ? 255 : r;
      d[p + 1] = g > 255 ? 255 : g;
      d[p + 2] = b > 255 ? 255 : b;
      d[p + 3] = Math.min(255, sat(0.5 - sd * k) * 255);
      const ga = sat(rim * near * rimK * 0.5);
      if (ga > 0.01) {
        gd[p] = RIM_C[0];
        gd[p + 1] = RIM_C[1];
        gd[p + 2] = RIM_C[2];
        gd[p + 3] = ga * 255;
      }
    }
  }
  cx.putImageData(img, 0, 0);
  gc.putImageData(gimg, 0, 0);
  return { cv, gv, I0, J0, Wp, Hp };
}

/** A box of device pixels: from (I0, J0), Wp × Hp. */
type Region = { I0: number; J0: number; Wp: number; Hp: number };

/** A part's coverage (its edge's alpha, as paintPart gives it) over Wp × Hp device pixels from (I0, J0) for the
 *  transform `m`: to cut what lies behind it out of a part painted after it (a tail behind the rump). */
function coverOf(m: DOMMatrix, pt: Part, I0: number, J0: number, Wp: number, Hp: number): HTMLCanvasElement {
  const k = Math.hypot(m.a, m.b) || 1;
  const [cv, cx] = makeCanvas(Wp, Hp);
  const img = cx.createImageData(Wp, Hp);
  const d = img.data;
  for (let j = 0; j < Hp; j++) {
    const y = (J0 + j + 0.5 - m.f) / k;
    for (let i = 0; i < Wp; i++) {
      const x = (I0 + i + 0.5 - m.e) / k;
      const a = sat(0.5 - partSdf(pt, x, y) * k);
      if (a > 0) d[(j * Wp + i) * 4 + 3] = a * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  return cv;
}

/** Cut a cover (coverOf, at (ci, cj) in device pixels) out of a canvas at (I0, J0). */
function cutOut(c: HTMLCanvasElement, I0: number, J0: number, cover: HTMLCanvasElement, ci: number, cj: number): void {
  const x = c.getContext('2d')!;
  x.save();
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'destination-out';
  x.drawImage(cover, ci - I0, cj - J0);
  x.restore();
}

/** A part as a pair of sprites, its form (`light` false) and the light that adds on it (`light`: a sprite with blend
 *  'lighter'), so each lies as paintPart lays it. With `front`, a part behind another painted after it (a tail behind
 *  its cow's rump): the one in front cut out of it, and that one's backlit fuzz laid over it, so it lies behind as if
 *  painted first (the still as it was, to an edge pixel's antialiasing). `more` adds light that fell on it after (the
 *  pizza's glow on the ear), on its form only. */
function paintSplit(ctx: Ctx, pt: Part, light: boolean, front?: Part, more?: (c: Ctx) => void): void {
  const m = ctx.getTransform();
  const r = partCanvases(m, pt);
  const { cv, gv, I0, J0 } = r;
  const tmp: HTMLCanvasElement[] = [];
  if (front) {
    const cover = coverOf(m, front, I0, J0, r.Wp, r.Hp);
    cutOut(cv, I0, J0, cover, I0, J0);
    cutOut(gv, I0, J0, cover, I0, J0);
    const fur = partCanvases(m, front, r).gv;
    onlyOn(fur, cv);
    addOn(gv, fur);
    tmp.push(cover, fur);
  }
  if (light && more) {
    const [mv, mc] = makeCanvas(r.Wp, r.Hp);
    mc.setTransform(m.a, m.b, m.c, m.d, m.e - I0, m.f - J0);
    more(mc);
    onlyOn(mv, cv);
    addOn(gv, mv);
    tmp.push(mv);
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(light ? gv : cv, I0, J0);
  ctx.restore();
  for (const c of [cv, gv, ...tmp]) c.width = c.height = 0;
}

/** Keep `c` only where `on` is (its alpha), same size. */
function onlyOn(c: HTMLCanvasElement, on: HTMLCanvasElement): void {
  const x = c.getContext('2d')!;
  x.save();
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(on, 0, 0);
  x.restore();
}

/** Add `src`'s light onto `c` ('lighter'), same size. */
function addOn(c: HTMLCanvasElement, src: HTMLCanvasElement): void {
  const x = c.getContext('2d')!;
  x.save();
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'lighter';
  x.drawImage(src, 0, 0);
  x.restore();
}

// ——— the meadow ———

/** The morning sky: a clear blue high up, warming through peach to gold at the horizon, a few long lit stratus. */
function sky(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, HZ);
  g.addColorStop(0, '#4c6a9e');
  g.addColorStop(0.45, '#9a9cba');
  g.addColorStop(0.75, '#f0b890');
  g.addColorStop(1, '#ffdca0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 2);
  // long morning stratus, their undersides lit by the sun below them
  for (let i = 0; i < 7; i++) {
    const y = 18 + i * 12 + hash(i, 1) * 8;
    const x = hash(i, 2) * W;
    const w = 120 + hash(i, 3) * 160;
    const h = 3 + hash(i, 4) * 4;
    const dist = Math.abs(x - SUN[0]) / W;
    ctx.fillStyle = rgba(mix('#7a7ca8', '#a88aa0', i / 7), 0.55);
    ctx.beginPath();
    ctx.ellipse(x, y, w / 2, h, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffd0a0', 0.55 * (1 - dist));
    ctx.beginPath();
    ctx.ellipse(x, y + h * 0.6, w / 2 - 6, h * 0.45, 0, 0, TAU);
    ctx.fill();
  }
  // the sun's halo over the horizon (its disc behind the cow)
  glowAt(ctx, SUN[0], SUN[1] + 6, 260, '#ffb060', 0.35);
  glowAt(ctx, SUN[0], SUN[1] + 6, 110, '#ffd890', 0.55);
  glowAt(ctx, SUN[0], SUN[1] + 6, 40, '#fff8e0', 0.9);
  ctx.fillStyle = '#fffbea';
  ctx.beginPath();
  ctx.arc(SUN[0], SUN[1] + 6, 15, 0, TAU);
  ctx.fill();
  // rays fanning up from it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI + 0.12 + (i / 13) * (Math.PI - 0.24) + (hash(i, 9) - 0.5) * 0.08;
    const len = 150 + hash(i, 8) * 140;
    const wd = 0.03 + hash(i, 7) * 0.03;
    const gr = ctx.createRadialGradient(SUN[0], SUN[1] + 6, 10, SUN[0], SUN[1] + 6, len);
    gr.addColorStop(0, rgba('#ffd8a0', 0.08));
    gr.addColorStop(1, rgba('#ffd8a0', 0));
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(SUN[0], SUN[1] + 6);
    ctx.arc(SUN[0], SUN[1] + 6, len, a - wd, a + wd);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** A Lombardy poplar on the horizon: a tall narrow flame of leaves, dark against the dawn, a gold edge on its sun side. */
function poplar(ctx: Ctx, x: number, h: number, w: number, haze: number): void {
  const base = HZ + 1;
  ctx.beginPath();
  ctx.moveTo(x, base - h);
  ctx.bezierCurveTo(x + w * 0.7, base - h * 0.7, x + w * 0.55, base - h * 0.2, x + w * 0.2, base);
  ctx.lineTo(x - w * 0.2, base);
  ctx.bezierCurveTo(x - w * 0.55, base - h * 0.2, x - w * 0.7, base - h * 0.7, x, base - h);
  ctx.closePath();
  ctx.fillStyle = mix('#24343a', '#c8a088', haze);
  ctx.fill();
  const side = x < SUN[0] ? 1 : -1;
  ctx.save();
  ctx.clip();
  ctx.fillStyle = rgba('#ffcf8a', 0.5 * (1 - haze * 0.5));
  for (let i = 0; i < 9; i++) {
    const yy = base - h * (0.1 + i * 0.1);
    ctx.beginPath();
    ctx.ellipse(x + side * w * 0.45, yy, w * 0.18, h * 0.04, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** A polder windmill far off on the right, in the haze: its tower, cap and sails. */
function windmill(ctx: Ctx, x: number, s: number): void {
  const base = HZ + 1;
  const col = '#7a6c80';
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x - 8 * s, base);
  ctx.lineTo(x - 5 * s, base - 26 * s);
  ctx.lineTo(x + 5 * s, base - 26 * s);
  ctx.lineTo(x + 8 * s, base);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 6 * s, base - 26 * s);
  ctx.quadraticCurveTo(x, base - 34 * s, x + 6 * s, base - 26 * s);
  ctx.fill();
  const hx = x - 1 * s;
  const hy = base - 28 * s;
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.4 * s;
  for (let i = 0; i < 4; i++) {
    const a = 0.5 + (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + Math.cos(a) * 22 * s, hy + Math.sin(a) * 22 * s);
    ctx.stroke();
    ctx.fillStyle = rgba(col, 0.6);
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(a);
    ctx.fillRect(6 * s, 0, 15 * s, 4 * s);
    ctx.restore();
  }
}

/** The horizon: poplars in a row along a dyke, a farm's roofs, the windmill; all in the dawn haze. */
function horizon(ctx: Ctx): void {
  // the far dyke's line and the land
  ctx.fillStyle = '#6a7462';
  ctx.fillRect(0, HZ - 2, W, 6);
  for (let i = 0; i < 26; i++) {
    const x = 6 + i * 22 + hash(i, 21) * 10;
    if (Math.abs(x - SUN[0]) < 26) continue;
    const near = Math.abs(x - SUN[0]) / W;
    poplar(ctx, x, 26 + hash(i, 22) * 22, 7 + hash(i, 23) * 4, 0.35 + 0.4 * (1 - near) * 0.6);
  }
  // a farm under the poplars on the left
  ctx.fillStyle = '#4a4650';
  ctx.beginPath();
  ctx.moveTo(40, HZ);
  ctx.lineTo(48, HZ - 12);
  ctx.lineTo(70, HZ - 12);
  ctx.lineTo(78, HZ);
  ctx.fill();
  windmill(ctx, 512, 1);
  // the mist lying along the land
  const g = ctx.createLinearGradient(0, HZ - 22, 0, HZ + 14);
  g.addColorStop(0, rgba('#ffd8b0', 0));
  g.addColorStop(0.6, rgba('#ffe0c0', 0.55));
  g.addColorStop(1, rgba('#f0d0b8', 0.2));
  ctx.fillStyle = g;
  ctx.fillRect(0, HZ - 22, W, 36);
}

/** The meadow: the ditch shining across the middle distance, then grass in perspective, backlit, each tuft's blades
 *  dark with gold tips, dew glinting, the cows' and the churn's long shadows running towards us. */
function meadow(ctx: Ctx): void {
  // the ground's base: a deep green, the haze near the horizon
  const g = ctx.createLinearGradient(0, HZ, 0, H);
  g.addColorStop(0, '#8a9a6a');
  g.addColorStop(0.12, '#5a7040');
  g.addColorStop(0.4, '#3a5a2a');
  g.addColorStop(1, '#22401e');
  ctx.fillStyle = g;
  ctx.fillRect(0, HZ + 2, W, H - HZ);
  // the ditch: a straight band of water, the sky's gold in it, reeds on its banks
  const dy = HZ + 10;
  const dg = ctx.createLinearGradient(0, 0, W, 0);
  dg.addColorStop(0, '#e8a878');
  dg.addColorStop(SUN[0] / W, '#ffe8b8');
  dg.addColorStop(0.45, '#a88a80');
  dg.addColorStop(0.62, '#8a8090');
  dg.addColorStop(1, '#8a90a8');
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.moveTo(0, dy);
  ctx.lineTo(W, dy - 2);
  ctx.lineTo(W, dy + 3);
  ctx.lineTo(0, dy + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#2a3a22', 0.85);
  for (let x = 0; x < W; x += 3) {
    const h = 2 + hash(x, 31) * 5;
    ctx.fillRect(x, dy - 1 - h, 1, h);
  }
  // the grass in rows, far to near: a tuft of blades a step, the rows bigger nearer
  for (let row = 0; row < 46; row++) {
    const t = row / 45;
    const y = HZ + 16 + (H - HZ - 4) * t * t * 0.95 + t * 8;
    const s = 0.4 + t * 2.6;
    const step = 5 + s * 3;
    for (let x = -10 + hash(row, 1) * step; x < W + 10; x += step * (0.7 + hash(row, Math.floor(x)) * 0.6)) {
      const n = 3 + Math.floor(hash(Math.floor(x), row) * 3);
      for (let b = 0; b < n; b++) {
        const bx = x + (hash(b, Math.floor(x) + row) - 0.5) * step;
        const bh = (4 + hash(b * 7, row + Math.floor(x)) * 5) * s;
        const lean = (hash(b * 3, row * 5 + Math.floor(x)) - 0.5) * bh * 0.6;
        const sunward = bx < SUN[0] + 60 ? 1 : 0.6;
        ctx.strokeStyle = mix('#1e3418', '#4a6a2a', hash(b, row * 13 + Math.floor(x)));
        ctx.lineWidth = 0.5 + s * 0.35;
        ctx.beginPath();
        ctx.moveTo(bx, y);
        ctx.quadraticCurveTo(bx + lean * 0.3, y - bh * 0.6, bx + lean, y - bh);
        ctx.stroke();
        // the blade's tip lit from behind
        ctx.strokeStyle = rgba('#ffd890', (0.35 + 0.4 * (1 - t)) * sunward);
        ctx.lineWidth = 0.4 + s * 0.2;
        ctx.beginPath();
        ctx.moveTo(bx + lean * 0.75, y - bh * 0.75);
        ctx.lineTo(bx + lean, y - bh);
        ctx.stroke();
      }
    }
  }
  // dew: glints on the near grass
  for (let i = 0; i < 70; i++) {
    const x = hash(i, 41) * W;
    const y = HZ + 40 + hash(i, 42) * (H - HZ - 40);
    ctx.fillStyle = rgba('#fff4d0', 0.4 + hash(i, 43) * 0.5);
    ctx.fillRect(x, y, 1.2, 1.2);
  }
}

/** A long shadow on the grass towards us from a foot at (x, y): the sun behind, so it runs down and to the right. */
function longShadow(ctx: Ctx, x: number, y: number, w: number, len: number, a: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, 0, 0.42, 1, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, len);
  g.addColorStop(0, rgba('#0a1a10', a));
  g.addColorStop(1, rgba('#0a1a10', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, len * 0.45, w / 2, len * 0.55, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function world(ctx: Ctx): void {
  sky(ctx);
  horizon(ctx);
  meadow(ctx);
  // the near meadow in the cows' and the dyke's shade: the sun is behind everything, so the grass towards us is dark
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const sh = ctx.createLinearGradient(0, HZ + 30, 0, H);
  sh.addColorStop(0, '#ffffff');
  sh.addColorStop(1, '#5a6a88');
  ctx.fillStyle = sh;
  ctx.fillRect(0, HZ + 30, W, H - HZ - 30);
  ctx.restore();
  L.surround(ctx, 0.8);
  // the cows' and the churn's long shadows, towards us
  longShadow(ctx, 118, 252, 220, 70, 0.72);
  longShadow(ctx, 460, 252, 220, 70, 0.66);
  longShadow(ctx, CHURN.x, CHURN.foot - 2, 80, 26, 0.6);
  // the sun's light along the grass towards it
  L.pool(ctx, SUN[0] + 20, HZ + 18, 260, 18, 0.35);
}

// ——— the cows ———

const HOL_W = hex('#f2ece4');
const HOL_B = hex('#2a2626');
const PINK = hex('#f0a0a0');
const BROWN = hex('#b8682e');
const BROWN_L = hex('#e8b880');
const HOOF = hex('#3a2a22');
const HORN = hex('#f0e2c0');

/** The Holstein's patches: big rounded black islands on white. */
const holstein = (x: number, y: number): RGB => {
  const n = fbm(x * 0.022 + 3.1, y * 0.026 + 1.7, 3) + 0.25 * vnoise(x * 0.08, y * 0.08);
  const t = smooth(0.6, 0.625, n);
  return [HOL_W[0] + (HOL_B[0] - HOL_W[0]) * t, HOL_W[1] + (HOL_B[1] - HOL_W[1]) * t, HOL_W[2] + (HOL_B[2] - HOL_W[2]) * t];
};

/** The brown cow's hide: a warm chestnut, paler on her belly and inside her legs. */
const brown = (x: number, y: number): RGB => {
  const t = smooth(150, 190, y) * 0.5 + 0.1 * fbm(x * 0.05, y * 0.05, 2);
  // a darker saddle over her back and rump, mottled
  const dk = 0.3 * smooth(140, 100, y) * (0.6 + 0.4 * fbm(x * 0.03, y * 0.03, 2)) + 0.18 * smooth(0.55, 0.75, fbm(x * 0.04 + 7, y * 0.04, 3));
  const c = (i: number) => (BROWN[i] + (BROWN_L[i] - BROWN[i]) * t) * (1 - dk);
  return [c(0), c(1), c(2)];
};

const flat = (c: RGB) => (): RGB => c;

/** A leg's masses from its top to its hoof (a round tapered capsule to the knee, the knee, the shin to the hoof), each
 *  melting into the one before with `k`; the hoof is a colour zone at its foot (cowHide), not a piece. */
function legPrims(top: [number, number], foot: [number, number], r0: number, r1: number, k = 9): Prim[] {
  const kx = (top[0] + foot[0]) / 2;
  const ky = top[1] + (foot[1] - top[1]) * 0.55;
  return [
    { c: [top[0], top[1], kx, ky, r0, r1 * 1.15], k },
    { c: [kx, ky, foot[0], foot[1] - 3, r1 * 1.15, r1], k: 5 },
    { e: [kx, ky, r1 * 1.3, r1 * 1.1, 0], k: 5 },
    { e: [foot[0], foot[1] - 4, r1 * 1.08, 5.5, 0], k: 3 },
  ];
}
/** A near hind leg grown out of the haunch: the thigh running down and back from the rump's curve (melting into it
 *  wide, so the back of the thigh continues the rump's line) to the hock, the cannon down and a little forward to the
 *  hoof. `dir` is which way she faces (1 right). The hoof is a colour zone at its foot (cowHide). */
function hindLeg(top: [number, number], hock: [number, number], foot: [number, number], r0: number, dir: number): Prim[] {
  return [
    { c: [top[0], top[1], hock[0], hock[1], r0, 9], k: 18 },
    { e: [hock[0], hock[1], 8.5, 8, 0], k: 5 },
    { c: [hock[0], hock[1] + 2, foot[0], foot[1] - 4, 8, 7.4], k: 5 },
    { e: [foot[0] + dir * 0.5, foot[1], 8.8, 5.5, 0], k: 3 },
  ];
}
/** A near foreleg grown out of the shoulder: the forearm (melting into the shoulder and chest wide) to the knee, the
 *  cannon down to the hoof. */
function foreLeg(elbow: [number, number], knee: [number, number], foot: [number, number], r0: number): Prim[] {
  return [
    { c: [elbow[0], elbow[1], knee[0], knee[1], r0, 9.5], k: 16 },
    { e: [knee[0], knee[1], 10, 9, 0], k: 5 },
    { c: [knee[0], knee[1] + 2, foot[0], foot[1] - 4, 8, 7.4], k: 5 },
    { e: [foot[0], foot[1], 8.8, 5.5, 0], k: 3 },
  ];
}
/** A far leg (behind the body, in its shade): its own part, its top hidden under the belly. */
function farLeg(top: [number, number], foot: [number, number], r0: number, r1: number, col: (x: number, y: number) => RGB): Part {
  return { prims: legPrims(top, foot, r0, r1, 5), k: 5, R: r1 * 1.2, col: cowHide(col, foot[1] - 8), dim: 0.5, fur: 1.6 };
}
/** A hide with its hooves: below `hoofY` the dark horn of the hoof, blended over a unit. */
const cowHide =
  (col: (x: number, y: number) => RGB, hoofY: number) =>
  (x: number, y: number): RGB => {
    const t = smooth(hoofY - 0.6, hoofY + 0.6, y);
    if (t <= 0) return col(x, y);
    const c = col(x, y);
    return [c[0] + (HOOF[0] - c[0]) * t, c[1] + (HOOF[1] - c[1]) * t, c[2] + (HOOF[2] - c[2]) * t];
  };
const mixC = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** How deep in an ellipse (cx, cy, rx, ry, turn) a point is: 1 well inside, 0 outside, soft over `soft` of its radius. */
const inEll = (x: number, y: number, e: [number, number, number, number, number], soft = 0.12): number => {
  const c = Math.cos(e[4]);
  const s2 = Math.sin(e[4]);
  const dx = x - e[0];
  const dy = y - e[1];
  const q = Math.hypot((dx * c + dy * s2) / e[2], (-dx * s2 + dy * c) / e[3]);
  return smooth(1 + soft, 1 - soft, q);
};

/** Where the cows stand: the grass line under their near hooves. */
const G = 256;

/** The Holstein's head: where it hangs off her neck, lowered towards the pizza and turned to us. */
const HH: [number, number] = [232, 160];
const HOL_MUZZLE: [number, number, number, number, number] = [HH[0], HH[1] + 28, 24, 16, 0];
const HOL_UDDER: [number, number, number, number, number] = [78, 201, 16, 10, 0];
/** Her hide: the patches; her head's own colouring (a white blaze, the far side of her face black) blended in over
 *  her poll, the pink muzzle and udder, the hooves. */
const holsteinHide = cowHide((x: number, y: number): RGB => {
  let c = holstein(x, y);
  const hw = smooth(40, 30, Math.hypot(x - HH[0], (y - HH[1]) * 1.1));
  if (hw > 0) {
    const head: RGB = Math.abs(x - HH[0]) < 8 - (y - HH[1] + 30) * 0.12 && y < HH[1] + 16 ? HOL_W : x < HH[0] ? HOL_B : holstein(x, y);
    c = mixC(c, head, hw);
  }
  c = mixC(c, PINK, Math.max(inEll(x, y, HOL_MUZZLE), inEll(x, y, HOL_UDDER), smooth(204, 207, y) * smooth(92, 88, Math.abs(x - 78) + 75) * smooth(220, 214, y)));
  return c;
}, 251);

/** The black-and-white cow, side-on facing right, her head lowered towards the pizza and turned to us: one outline
 *  (Tron's drawing rule): the barrel, the haunch and the shoulder flowing down into her near legs, the neck running on
 *  into her head and muzzle, the udder; her far legs behind, their tops under her belly; her ears and horns behind her
 *  poll; the tail behind the rump. */
function holsteinCow(ctx: Ctx): void {
  // far legs first, in the body's shade
  paintPart(ctx, farLeg([86, 176], [96, G - 2], 15, 9, holstein));
  paintPart(ctx, farLeg([150, 178], [160, G - 2], 14, 9, holstein));
  // (her tail, hanging off the rump behind her, is a sprite of its own: it swishes live, holTail)
  // ears out to the sides (the sun glowing through them) and short horns, behind her poll
  paintPart(ctx, { prims: [{ e: [HH[0] + 33, HH[1] - 19, 15, 7.5, 0.35] }], R: 6, col: (x, y) => mixC(HOL_W, PINK, inEll(x, y, [HH[0] + 32, HH[1] - 19, 8.5, 3.8, 0.35], 0.4) * 0.9), glow: 0.5, fur: 1.4 });
  paintPart(ctx, { prims: [{ c: [HH[0] - 14, HH[1] - 26, HH[0] - 20, HH[1] - 40, 4, 2] }], R: 3, col: flat(HORN), ink: 0.8 });
  paintPart(ctx, { prims: [{ c: [HH[0] + 14, HH[1] - 26, HH[0] + 19, HH[1] - 40, 4, 2] }], R: 3, col: flat(HORN), ink: 0.8 });
  paintPart(ctx, HOL_BODY);
  // (her near ear, the flap lying out over her neck in front of it, is a sprite of its own: it flicks live, holEar)
  face(ctx, HH[0], HH[1], 0.25, 0.6, false);
}

/** The Holstein's tail, hanging off the rump, its tuft the end of it (behind her: holTail cuts her out of it). */
const HOL_TAIL: Part = {
  prims: [{ c: [18, 120, 8, 168, 4, 3] }, { c: [8, 168, 12, 206, 3, 2.5] }, { e: [12, 214, 6, 11, 0.1], k: 4 }],
  k: 3,
  R: 3,
  col: (x, y) => mixC(holstein(x, y), HOL_B, smooth(201, 205, y)),
  fur: 1.4,
};
/** Her near ear, the flap lying out over her neck (in front of it, as an ear is), the sun glowing through it. */
const HOL_EAR: Part = { prims: [{ e: [HH[0] - 30, HH[1] - 19, 15, 7.5, -0.35] }], R: 6, col: (x, y) => mixC(HOL_B, PINK, inEll(x, y, [HH[0] - 32, HH[1] - 20, 8.5, 3.8, -0.35], 0.4) * 0.9), glow: 0.8, fur: 1.6 };
/** Her: rump, barrel, chest and belly as one round mass; the haunch flowing down into the near hind leg and the
 *  shoulder into the near foreleg; the neck on into the head, the brow narrowing to the muzzle; the udder. */
const HOL_BODY: Part = {
    prims: [
      // the rump and hip bones, the barrel and belly, the chest and withers: a body as long as a cow's, ending at her
      // shoulder, so her neck shows before her head
      { e: [52, 142, 44, 40, -0.1] },
      { e: [100, 150, 70, 40, 0] },
      { e: [140, 152, 32, 38, 0.12] },
      { e: [104, 172, 62, 28, 0] },
      { e: [58, 114, 20, 12, 0] },
      { e: [140, 116, 22, 12, 0.1] },
      // the neck: from her withers and shoulder down and forward to the back of her head (its top line running on into
      // her poll, its underside into her jaw), the dewlap under it running down into her brisket
      { c: [150, 140, 210, 154, 25, 17], k: 14 },
      { e: [176, 184, 12, 14, 0.4], k: 12 },
      // the haunch, the thigh running down from the rump's curve, back to the hock, the cannon down to the hoof
      { e: [60, 166, 24, 30, 0.12], k: 14 },
      ...hindLeg([62, 176], [50, 226], [56, G], 20, 1),
      // the shoulder, the forearm down from it, the knee, the cannon to the hoof
      { e: [160, 170, 18, 26, -0.1], k: 14 },
      ...foreLeg([162, 186], [170, 226], [174, G + 2], 14),
      // the udder between the hind legs, its teats
      { e: HOL_UDDER, k: 7 },
      { c: [70, 205, 70, 215, 3, 2.4], k: 2 },
      { c: [86, 205, 87, 215, 3, 2.4], k: 2 },
      // the head on the neck's end: a broad brow, narrowing to the muzzle
      { e: [HH[0], HH[1] - 8, 26, 24, 0], k: 14 },
      { e: [HH[0], HH[1] + 10, 21, 22, 0], k: 12 },
      { e: HOL_MUZZLE, k: 8 },
    ],
    k: 22,
    R: 14,
    col: holsteinHide,
    fur: 4.6,
    ink: 1.3,
};

/** A cow's eyes, nostrils and mouth on her head at (x, y): eyes looking (lx, ly); `moo` shuts them happily and opens
 *  the mouth wide. */
function face(ctx: Ctx, x: number, y: number, lx: number, ly: number, moo: boolean): void {
  // nostrils
  ctx.fillStyle = '#7a3a40';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + s * 9, y + 26, 3.6, 2.4, s * 0.4, 0, TAU);
    ctx.fill();
  }
  if (!moo) {
    // a smile
    ctx.strokeStyle = '#6a2a30';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y + 30, 9, 0.25 * Math.PI, 0.75 * Math.PI);
    ctx.stroke();
    // eyes: big whites, dark irises looking at the slice, a sparkle each
    for (const s of [-1, 1]) {
      const ex = x + s * 11;
      const ey = y - 6;
      ctx.fillStyle = '#fbf6ee';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 6.5, 7.5, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#2a1a12';
      ctx.beginPath();
      ctx.ellipse(ex + lx * 3, ey + ly * 3, 4.2, 5, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + lx * 3 - 1.4, ey + ly * 3 - 2, 1.5, 0, TAU);
      ctx.fill();
      // lashes
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + s * (0.3 + i * 0.3);
        ctx.beginPath();
        ctx.moveTo(ex + Math.cos(a) * 6.5, ey + Math.sin(a) * 7.5);
        ctx.lineTo(ex + Math.cos(a) * 9.5, ey + Math.sin(a) * 10.5);
        ctx.stroke();
      }
    }
  }
}

/** The brown cow's head: its centre and its tilt (thrown back to the left). */
const BH: [number, number] = [386, 82];
const BROT = 0.2;
/** Her open mouth (the moo's rings roll out of it). */
const MOUTH: [number, number] = [BH[0] - 36 * Math.sin(BROT), BH[1] + 36 * Math.cos(BROT)];

/** The moo's rings rolling out of her mouth at progress t (0…1 each), up and to the left. */
function mooRings(ctx: Ctx, ts: number[], a = 1): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const t of ts) {
    if (t <= 0 || t >= 1) continue;
    ctx.strokeStyle = rgba('#fff0d0', 0.8 * a * (1 - t));
    ctx.lineWidth = 3 * (1 - t) + 0.8;
    ctx.beginPath();
    ctx.arc(MOUTH[0] + 10, MOUTH[1] - 4, 20 + t * 54, -Math.PI * 0.32, Math.PI * 0.12);
    ctx.stroke();
  }
  ctx.restore();
}

/** Her head's own frame (its centre BH, turned BROT): a point dx across, dy down it in card units. */
const bAt = (dx: number, dy: number): [number, number] => [BH[0] + dx * Math.cos(BROT) - dy * Math.sin(BROT), BH[1] + dx * Math.sin(BROT) + dy * Math.cos(BROT)];
const BRN_MUZZLE: [number, number, number, number, number] = [...bAt(0, 28), 24, 17, BROT];
const MUZ_C = hex('#e8a090');
/** Her hide, her head's own colouring (paler, a white blaze down her face) blended in over her poll, the muzzle, the
 *  hooves. */
const brownHide = cowHide((x: number, y: number): RGB => {
  let c = brown(x, y);
  const hw = smooth(40, 30, Math.hypot(x - BH[0], y - BH[1]));
  if (hw > 0) {
    const lx = (x - BH[0]) * Math.cos(-BROT) - (y - BH[1]) * Math.sin(-BROT);
    const ly = (x - BH[0]) * Math.sin(-BROT) + (y - BH[1]) * Math.cos(-BROT);
    const head = Math.abs(lx) < 4.5 + (ly + 26) * 0.12 && ly > -26 && ly < 16 ? HOL_W : brown(x, y + 60);
    c = mixC(c, head, hw);
  }
  return mixC(c, MUZ_C, inEll(x, y, BRN_MUZZLE));
}, 251);

/** The brown cow, side-on facing left, her head thrown back to moo: one outline, as the Holstein's (the neck running
 *  up into her head and muzzle, her haunch and shoulder flowing into her near legs). */
function brownCow(ctx: Ctx): void {
  paintPart(ctx, farLeg([476, 176], [470, G - 2], 15, 9, brown));
  paintPart(ctx, farLeg([412, 178], [404, G - 2], 14, 9, brown));
  // (her tail, behind her rump, is a sprite of its own: it swishes live, brnTail)
  const rot = BROT;
  const [e1x, e1y] = bAt(-30, -14);
  const [e2x, e2y] = bAt(30, -14);
  paintPart(ctx, { prims: [{ e: [e1x, e1y, 16, 8, rot - 0.4] }], R: 6, col: brown, glow: 0.9, fur: 1.6 });
  paintPart(ctx, { prims: [{ e: [e2x, e2y, 15, 7.5, rot + 0.4] }], R: 6, col: brown, glow: 0.6, fur: 1.4 });
  const [h1x, h1y] = bAt(-14, -24);
  const [h1tx, h1ty] = bAt(-22, -38);
  const [h2x, h2y] = bAt(14, -24);
  const [h2tx, h2ty] = bAt(20, -38);
  paintPart(ctx, { prims: [{ c: [h1x, h1y, h1tx, h1ty, 4, 2] }], R: 3, col: flat(HORN), ink: 0.8 });
  paintPart(ctx, { prims: [{ c: [h2x, h2y, h2tx, h2ty, 4, 2] }], R: 3, col: flat(HORN), ink: 0.8 });
  paintPart(ctx, BRN_BODY);
}

/** The brown cow's tail, behind her rump (brnTail cuts her out of it). */
const BRN_TAIL: Part = {
  prims: [{ c: [546, 120, 556, 170, 4, 3] }, { c: [556, 170, 552, 206, 3, 2.5] }, { e: [552, 214, 6, 11, -0.1], k: 4 }],
  k: 3,
  R: 3,
  col: (x, y) => mixC(brown(x, y), hex('#4a2410'), smooth(201, 205, y)),
  fur: 1.4,
};
const [b1x, b1y] = bAt(0, -6);
const [b2x, b2y] = bAt(0, 10);
/** Her body, neck, head and near legs as one outline. */
const BRN_BODY: Part = {
    prims: [
      { e: [510, 142, 44, 40, 0.1] },
      { e: [464, 150, 68, 38, 0] },
      { e: [428, 160, 28, 34, -0.12] },
      { e: [460, 170, 60, 25, 0] },
      { e: [504, 114, 20, 12, 0] },
      { e: [428, 122, 20, 11, -0.1] },
      // the neck: up and forward from her withers and shoulder to the back of her head thrown up to moo (its top line
      // on into her poll, its underside up into her jaw), the dewlap under it down into her brisket
      { c: [424, 142, 398, 100, 23, 17], k: 14 },
      { e: [400, 178, 11, 15, -0.35], k: 12 },
      // the haunch and the near hind leg (back to the hock), the shoulder and the near foreleg
      { e: [500, 166, 24, 30, -0.12], k: 14 },
      ...hindLeg([500, 176], [512, 226], [506, G], 20, -1),
      { e: [408, 176, 15, 22, 0.1], k: 14 },
      ...foreLeg([400, 186], [390, 226], [384, G + 2], 14),
      // the head thrown back on the neck's end, the muzzle
      { e: [b1x, b1y, 26, 24, BROT], k: 14 },
      { e: [b2x, b2y, 21, 22, BROT], k: 12 },
      { e: BRN_MUZZLE, k: 8 },
    ],
    k: 22,
    R: 14,
    front: { prims: [{ e: BRN_MUZZLE }], join: [{ e: [b1x, b1y, 26, 24, BROT] }, { e: [b2x, b2y, 21, 22, BROT] }] },
    col: brownHide,
    fur: 4.6,
    ink: 1.3,
};

/** Her face on her head, thrown back, eyes shut, mouth wide: MOO. */
function brownHead(ctx: Ctx): void {
  const rot = BROT;
  const at = bAt;
  // mouth wide open: a dark oval with a pink tongue, on the muzzle's lower half
  const [ox, oy] = at(0, 34);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.rotate(rot);
  ctx.fillStyle = '#3a0e14';
  ctx.beginPath();
  ctx.ellipse(0, 2, 13, 9, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = '#e86a7a';
  ctx.beginPath();
  ctx.ellipse(0, 6, 8, 4, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // nostrils, high on the muzzle
  for (const s of [-1, 1]) {
    const [nx, ny] = at(s * 10, 20);
    ctx.fillStyle = '#7a3a40';
    ctx.beginPath();
    ctx.ellipse(nx, ny, 3.4, 2.2, rot + s * 0.4, 0, TAU);
    ctx.fill();
  }
  // eyes shut happily: curved lids with lashes
  for (const s of [-1, 1]) {
    const [ex, ey] = at(s * 11, -6);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(rot);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -2, 6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const a = 0.25 * Math.PI + i * 0.25 * Math.PI;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 6, -2 + Math.sin(a) * 6);
      ctx.lineTo(Math.cos(a) * 9, -2 + Math.sin(a) * 9);
      ctx.stroke();
    }
    ctx.restore();
  }
  // her breath in the cold morning air, backlit
  const [bx, by] = at(4, 42);
  for (let i = 0; i < 6; i++) glowAt(ctx, bx + 12 + i * 9, by - 4 - i * 7, 9 + i * 3, '#ffe8c8', 0.26 - i * 0.03);
}

/** Where the cows' hooves meet the grass: a firm contact under each. */
const HOOVES: [number, number, number][] = [[96, 254, 0.7], [160, 254, 0.7], [56, 260, 1], [174, 262, 1], [470, 254, 0.7], [404, 254, 0.7], [506, 260, 1], [384, 262, 1]];

function cows(ctx: Ctx): void {
  for (const [x, y, a] of HOOVES) L.contact(ctx, x + 2, y, 15, 4, 0.8 * a);
  holsteinCow(ctx);
  brownCow(ctx);
  brownHead(ctx);
}

// ——— the churn and the pizza ———

/** The churn's radius at a height above its foot (units): a foot ring, the barrel, the shoulder, the neck, the collar. */
function churnR(h: number): number {
  if (h < 4) return 33;
  if (h < 52) return 31 + Math.sin((h / 52) * Math.PI) * 1.5;
  if (h < 66) return 31 - ((h - 52) / 14) ** 0.8 * 13;
  if (h < 78) return 18;
  if (h < 82) return 21;
  return 19;
}

/** The milk churn, galvanised steel, pixel by pixel: a surface of revolution with the sky's blue on its top half, the
 *  grass's green low down, the sun's hard rim down its left edge, a dented, scuffed barrel, a brass plate, two handles. */
function churn(ctx: Ctx): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const top = CHURN.foot - (CHURN.foot - CHURN.lid);
  const x0 = CHURN.x - 52;
  const I0 = Math.floor(m.e + x0 * k);
  const J0 = Math.floor(m.f + top * k);
  const Wp = Math.ceil(104 * k);
  const Hp = Math.ceil((CHURN.foot - top + 2) * k);
  const [cv, cx] = makeCanvas(Wp, Hp);
  const img = cx.createImageData(Wp, Hp);
  const d = img.data;
  const span = CHURN.foot - CHURN.lid;
  for (let j = 0; j < Hp; j++) {
    const y = (J0 + j + 0.5 - m.f) / k;
    const h = ((CHURN.foot - y) / span) * 86;
    if (h < 0 || h > 86) continue;
    const r = churnR(h) * 1.45;
    const slope = (churnR(h + 1) - churnR(h - 1)) / 2;
    for (let i = 0; i < Wp; i++) {
      const x = (I0 + i + 0.5 - m.e) / k;
      const dx = (x - CHURN.x) / r;
      if (Math.abs(dx) > 1) continue;
      const nz0 = Math.sqrt(1 - dx * dx);
      // the normal: round the axis, tipped up where the profile narrows
      let nx = dx;
      let ny = slope * 0.9;
      let nz = nz0;
      const nl = Math.hypot(nx, ny, nz);
      nx /= nl;
      ny /= nl;
      nz /= nl;
      // what it reflects: the sky above (gold towards the sun on the left), the green below
      const ry = -ny * 2 * nz;
      const up = ry - 0.15 + nx * 0.0;
      let cr: number;
      let cg: number;
      let cb: number;
      if (up > 0) {
        const t = Math.min(1, up * 1.5);
        cr = 226 + (120 - 226) * t;
        cg = 200 + (138 - 200) * t;
        cb = 176 + (178 - 176) * t;
      } else {
        const t = Math.min(1, -up * 2);
        cr = 104 + (54 - 104) * t;
        cg = 112 + (64 - 112) * t;
        cb = 108 + (60 - 108) * t;
      }
      // brushed, scuffed steel: streaks round the barrel, a dent, grime low down
      const streak = 0.9 + 0.18 * vnoise(x * 0.2, y * 3);
      const scuff = 1 - 0.25 * smooth(0.6, 0.8, fbm(x * 0.15, y * 0.15, 3)) - 0.25 * smooth(20, 0, h);
      const dent = Math.exp(-((x - CHURN.x + 12) ** 2 + (y - (CHURN.foot - 30)) ** 2) / 50) * 0.35;
      // a dark core band where it turns from the sky, the steel's own contrast
      const core = 1 - 0.45 * Math.exp(-((dx - 0.5) ** 2) / 0.04);
      const shade = (0.4 + 0.6 * nz0) * core * streak * scuff * (1 - dent);
      cr *= shade;
      cg *= shade;
      cb *= shade;
      // the sun's hard rim down its left edge, and a softer one on the right from the sky
      const rimL = smooth(-0.72, -0.96, dx);
      const rimR = smooth(0.82, 0.98, dx) * 0.35;
      cr += 255 * rimL * 0.95 + 180 * rimR;
      cg += 210 * rimL * 0.95 + 190 * rimR;
      cb += 140 * rimL * 0.95 + 210 * rimR;
      // a vertical highlight where the sky's gold catches the front
      const hl = Math.exp(-((dx + 0.38) ** 2) / 0.004) * 0.85 + Math.exp(-((dx + 0.6) ** 2) / 0.02) * 0.2;
      cr += 255 * hl;
      cg += 230 * hl;
      cb += 190 * hl;
      // the ribs at the foot ring, the shoulder and the collar
      const rib = h < 4 || (h > 78 && h < 82) || Math.abs(h - 52) < 1.2 ? 0.75 : 1;
      const p = (j * Wp + i) * 4;
      const edge = smooth(1, 0.94, Math.abs(dx));
      d[p] = Math.min(255, cr * rib);
      d[p + 1] = Math.min(255, cg * rib);
      d[p + 2] = Math.min(255, cb * rib);
      d[p + 3] = 255 * (0.3 + 0.7 * edge);
      // its ink edge
      if (Math.abs(dx) > 0.965) {
        const ink = rimL > 0.5 ? 0.15 : 0.8;
        d[p] *= 1 - ink;
        d[p + 1] *= 1 - ink;
        d[p + 2] *= 1 - ink;
        d[p + 3] = 255;
      }
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
  const yAt = (h: number) => CHURN.foot - (h / 86) * span;
  // the handles: two steel loops either side of the shoulder
  for (const s of [-1, 1]) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.ellipse(CHURN.x + s * 37, yAt(58), 11, 9, 0, s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, s < 0 ? Math.PI * 1.5 : Math.PI * 0.5);
    ctx.stroke();
    ctx.strokeStyle = s < 0 ? '#ffe0a8' : '#9aa4b0';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // the brass plate on the barrel
  const py = yAt(32);
  ctx.fillStyle = '#b08840';
  ctx.beginPath();
  ctx.ellipse(CHURN.x - 4, py, 15, 9, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = rgba('#fff0c0', 0.7);
  ctx.beginPath();
  ctx.ellipse(CHURN.x - 9, py - 3.5, 7, 2, -0.2, 0, TAU);
  ctx.fill();
  // milk dribbled down from the neck
  ctx.fillStyle = rgba('#f8f4ee', 0.85);
  for (const [dx, len] of [[-12, 18], [7, 12], [14, 26]] as const) {
    const y0 = yAt(64);
    ctx.beginPath();
    ctx.moveTo(CHURN.x + dx - 1.6, y0);
    ctx.lineTo(CHURN.x + dx + 1.6, y0);
    ctx.lineTo(CHURN.x + dx + 1.2, y0 + len);
    ctx.arc(CHURN.x + dx, y0 + len, 1.6, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  }
  // its contact on the grass
  L.contact(ctx, CHURN.x + 4, CHURN.foot, 54, 6, 0.9);
}

// ——— the pizza ———

/** The pizza's top made once: the kit's relief pepperoni top (its toppings standing off it). */
function topOf(): HTMLCanvasElement {
  return reliefTop('pepperoni');
}

/** The top with the front slice cut out (`keep`) or only the slice (`!keep`). */
function cutTop(keep: boolean): HTMLCanvasElement {
  const t = topOf();
  const S = t.width;
  const [c, x] = makeCanvas(S, S);
  x.drawImage(t, 0, 0);
  x.globalCompositeOperation = keep ? 'destination-out' : 'destination-in';
  x.beginPath();
  x.moveTo(S / 2, S / 2);
  x.arc(S / 2, S / 2, S, GAP.a - GAP.half, GAP.a + GAP.half);
  x.closePath();
  x.fill();
  return c;
}

const RX = PIZ.w * 0.47;
const RY = PIZ.w * PIZ.sq * 0.47;
/** A point on the pizza's rim (or `f` of the way out) at angle a, on its top (or `dz` below). */
const onPie = (a: number, f = 1, dz = 0): [number, number] => [PIZ.x + Math.cos(a) * RX * f, PIZ.y + Math.sin(a) * RY * f + dz];

/** The crust's edge: the band under the top's front rim, from angle a0 to a1, lit gold on the sun's side. */
function crustEdge(ctx: Ctx, a0: number, a1: number, cx0: number, cy0: number, rx: number, ry: number, t: number): void {
  ctx.beginPath();
  ctx.ellipse(cx0, cy0, rx, ry, 0, a0, a1);
  ctx.ellipse(cx0, cy0 + t, rx, ry, 0, a1, a0, true);
  ctx.closePath();
  const g = ctx.createLinearGradient(cx0 - rx, 0, cx0 + rx, 0);
  g.addColorStop(0, '#f0b060');
  g.addColorStop(0.3, '#b86a2a');
  g.addColorStop(1, '#5a2a10');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const vg = ctx.createLinearGradient(0, cy0, 0, cy0 + ry + t);
  vg.addColorStop(0, rgba('#000000', 0));
  vg.addColorStop(1, rgba('#2a0c02', 0.5));
  ctx.fillStyle = vg;
  ctx.fillRect(cx0 - rx, cy0 - ry, rx * 2, ry * 2 + t * 2);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** A cut face of the pizza (a wall from its middle out to its rim at angle a): bread, sauce and cheese in layers. */
function cutFace(ctx: Ctx, a: number, cx0: number, cy0: number, rx: number, ry: number, t: number, lit: number): void {
  const ex = cx0 + Math.cos(a) * rx;
  const ey = cy0 + Math.sin(a) * ry;
  const layer = (z0: number, z1: number, col: string) => {
    ctx.beginPath();
    ctx.moveTo(cx0, cy0 + z0);
    ctx.lineTo(ex, ey + z0);
    ctx.lineTo(ex, ey + z1);
    ctx.lineTo(cx0, cy0 + z1);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
  };
  layer(0, t, mix('#a86a34', '#e8b878', lit));
  layer(0, t * 0.35, mix('#c88a1a', '#ffe070', lit));
  layer(t * 0.35, t * 0.5, mix('#8a1a10', '#d84020', lit));
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(cx0, cy0);
  ctx.lineTo(ex, ey);
  ctx.lineTo(ex, ey + t);
  ctx.lineTo(cx0, cy0 + t);
  ctx.closePath();
  ctx.stroke();
}

/** The pizza on the churn's lid with its gap at the front: its crust's edge, the cut faces, the top. */
function pizza(ctx: Ctx): void {
  const yAt = (h: number) => CHURN.foot - (h / 86) * (CHURN.foot - CHURN.lid);
  // the lid: a steel dome on the collar under the pizza
  ctx.fillStyle = '#6a7480';
  ctx.beginPath();
  ctx.ellipse(CHURN.x, yAt(86), 30, 8, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
  // the pizza's shadow on the lid and the churn's shoulder
  glowAt(ctx, PIZ.x + 4, PIZ.y + 16, 50, '#0a1018', 0.5, 0.35);
  const a0 = GAP.a - GAP.half;
  const a1 = GAP.a + GAP.half;
  // the crust's edge round the front, broken at the gap
  crustEdge(ctx, 0, a0, PIZ.x, PIZ.y, RX, RY, PIZ.t);
  crustEdge(ctx, a1, Math.PI, PIZ.x, PIZ.y, RX, RY, PIZ.t);
  // the cut faces into the gap, the right one towards us in shade, the left catching the sun
  cutFace(ctx, a0, PIZ.x, PIZ.y, RX, RY, PIZ.t, 0.2);
  cutFace(ctx, a1, PIZ.x, PIZ.y, RX, RY, PIZ.t, 0.6);
  // the top, the slice cut out
  const top = cutTop(true);
  const S = top.width;
  ctx.drawImage(top, PIZ.x - PIZ.w / 2, PIZ.y - (PIZ.w * PIZ.sq) / 2, PIZ.w, PIZ.w * PIZ.sq * (top.height / S));
  top.width = top.height = 0;
  // the sun's rim along the back crust
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffc870', 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(PIZ.x, PIZ.y - 1, RX - 1, RY - 1, 0, Math.PI * 1.02, Math.PI * 1.75);
  ctx.stroke();
  ctx.restore();
  // the pull's glow on everything round it (the strands themselves are the sprite above)
  const [gx, gy] = onPie(GAP.a, 0.5);
  glowAt(ctx, gx, gy - LIFT * 0.45, 110, '#ffa830', 0.4);
  glowAt(ctx, gx, gy - LIFT * 0.4, 46, '#ffd060', 0.45);
}

// ——— the slice and its pull ———

/** The slice's home on the pizza: the gap's middle point (its middle out at half the radius). */
const HOME = onPie(GAP.a, 0.5);
/** Where the slice is drawn (its local frame's origin, the pizza's centre, lifted). */
const SLICE_AT: [number, number] = [PIZ.x + 6, PIZ.y - LIFT];

/** The slice, popping back up: drawn as the cut wedge from the pizza, tipped a little more towards us, its crust's
 *  edge and its cut sides under it, a pop of light round it. */
function slice(ctx: Ctx): void {
  const [sx, sy] = SLICE_AT;
  const sq = PIZ.sq * 1.25;
  const rx = RX;
  const ry = PIZ.w * sq * 0.47;
  const a0 = GAP.a - GAP.half;
  const a1 = GAP.a + GAP.half;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.08);
  ctx.scale(SL_K, SL_K);
  ctx.translate(-sx, -sy);
  glowAt(ctx, sx + Math.cos(GAP.a) * rx * 0.55, sy + Math.sin(GAP.a) * ry * 0.6, 60, '#ffd070', 0.4);
  // its underside's walls: the two cut faces seen from below them, the crust's front edge
  cutFace(ctx, a0, sx, sy, rx, ry, PIZ.t, 0.35);
  cutFace(ctx, a1, sx, sy, rx, ry, PIZ.t, 0.75);
  crustEdge(ctx, a0, a1, sx, sy, rx, ry, PIZ.t);
  const top = cutTop(false);
  const S = top.width;
  ctx.drawImage(top, sx - PIZ.w / 2, sy - (PIZ.w * sq) / 2, PIZ.w, PIZ.w * sq * (top.height / S));
  top.width = top.height = 0;
  // the sun's rim along its crust
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffd890', 0.7);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + Math.cos(a1) * rx, sy + Math.sin(a1) * ry);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/** The cheese pull: strands from the slice's cut sides down to the gap's, sagging, thick at the ends and drawn thin in
 *  the middle, two snapped and dripping; translucent and backlit, gold with white-hot cores, the brightest thing. */
function pull(ctx: Ctx): void {
  const [sx, sy] = SLICE_AT;
  const sq = PIZ.sq * 1.25;
  const ry = PIZ.w * sq * 0.47;
  const a0 = GAP.a - GAP.half;
  const a1 = GAP.a + GAP.half;
  const strands: [number, number, number, number, number][] = [];
  // along each cut side, a strand every so often, plus a few across the slice's underside
  for (const [a, side] of [[a0, -1], [a1, 1]] as const) {
    for (const f of [0.25, 0.48, 0.7, 0.9]) {
      const tx = sx + Math.cos(a) * RX * f * SL_K;
      const ty = sy + (Math.sin(a) * ry * f + PIZ.t) * SL_K;
      const [bx, by] = onPie(a, f);
      strands.push([tx, ty, bx, by, side]);
    }
  }
  for (const f of [0.35, 0.65]) {
    const a = GAP.a + (f - 0.5) * GAP.half * 1.4;
    const tx = sx + Math.cos(a) * RX * 0.75 * SL_K;
    const ty = sy + (Math.sin(a) * ry * 0.75 + PIZ.t) * SL_K;
    const [bx, by] = onPie(a, 0.75, 0);
    strands.push([tx, ty, bx, by, 0]);
  }
  glowAt(ctx, (sx + HOME[0]) / 2, (sy + HOME[1]) / 2 + 10, 74, '#ffb040', 0.6);
  glowAt(ctx, (sx + HOME[0]) / 2, (sy + HOME[1]) / 2 + 10, 36, '#ffe080', 0.5);
  strands.forEach(([tx, ty, bx, by, side], i) => {
    const broken = i === 2 || i === 7;
    const sag = side * (4 + hash(i, 5) * 5);
    const thick = 3.2 + hash(i, 6) * 2.2;
    const n = 26;
    for (const pass of [0, 1, 2]) {
      for (let s = 0; s <= n; s++) {
        const t = s / n;
        if (broken && t > 0.42 && t < 0.62) continue;
        const x = tx + (bx - tx) * t + Math.sin(t * Math.PI) * sag;
        const y = ty + (by - ty) * t;
        const w = thick * (0.35 + 0.65 * Math.abs(1 - 2 * t) ** 1.6) * (broken && (t > 0.3 && t < 0.75) ? 0.6 : 1);
        if (pass === 0) {
          ctx.fillStyle = rgba('#c86a10', 0.9);
          ctx.beginPath();
          ctx.arc(x, y, w + 0.7, 0, TAU);
          ctx.fill();
        } else if (pass === 1) {
          ctx.fillStyle = '#ffc838';
          ctx.beginPath();
          ctx.arc(x - 0.2, y, w, 0, TAU);
          ctx.fill();
        } else {
          ctx.fillStyle = rgba('#fffbe6', 0.95);
          ctx.beginPath();
          ctx.arc(x - w * 0.3, y, w * 0.45, 0, TAU);
          ctx.fill();
        }
      }
    }
    if (broken) {
      // a drip hanging off each broken end
      const t = 0.42;
      const x = tx + (bx - tx) * t + Math.sin(t * Math.PI) * sag;
      const y = ty + (by - ty) * t;
      ctx.fillStyle = '#ffd040';
      ctx.beginPath();
      ctx.ellipse(x, y + 3, 1.8, 3, 0, 0, TAU);
      ctx.fill();
    }
  });
}

// ——— the picture ———

/** The pizza's warm glow where it reaches the Holstein's near ear (pizza's own, laid on the ear sprite's light). */
function pullGlow(ctx: Ctx): void {
  glowAt(ctx, HOME[0], HOME[1] - LIFT * 0.45, 110, '#ffa830', 0.4);
}

/** The tails' boxes (each with its fur and its pad, inside the frame) and the near ear's. */
const HOL_TAIL_BOX = { x: 0, y: 111, w: 28, h: 120 };
const BRN_TAIL_BOX = { x: 536, y: 111, w: 24, h: 120 };
const EAR_BOX = { x: 182, y: 121, w: 40, h: 40 };
const PULL_BOX = { x: PIZ.x - 72, y: SLICE_AT[1] - 8, w: 150, h: HOME[1] - SLICE_AT[1] + 30 };
const SLICE_BOX = { x: PIZ.x - 64, y: SLICE_AT[1] - 40, w: 140, h: 136 };

export const DOUBLECHEESE_CARD: CardSceneSpec = {
  id: 'doublecheese',
  frame: 'window',
  motion: 'idle',
  focus: { x: 300, y: 170, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'cows', draw: (ctx) => cows(ctx) },
    { id: 'churn', draw: (ctx) => churn(ctx) },
    { id: 'pizza', draw: (ctx) => pizza(ctx) },
    // (the tails and the Holstein's near ear: sprites after the last flat layer, so they don't split it; the tails
    // behind their cows, cut out where the rump lies over them; live, the tails swish and the ear flicks)
    { id: 'holTail', motion: 'sprite', box: HOL_TAIL_BOX, draw: (ctx) => paintSplit(ctx, HOL_TAIL, false, HOL_BODY) },
    { id: 'holTailLit', motion: 'sprite', blend: 'lighter', box: HOL_TAIL_BOX, draw: (ctx) => paintSplit(ctx, HOL_TAIL, true, HOL_BODY) },
    { id: 'brnTail', motion: 'sprite', box: BRN_TAIL_BOX, draw: (ctx) => paintSplit(ctx, BRN_TAIL, false, BRN_BODY) },
    { id: 'brnTailLit', motion: 'sprite', blend: 'lighter', box: BRN_TAIL_BOX, draw: (ctx) => paintSplit(ctx, BRN_TAIL, true, BRN_BODY) },
    { id: 'holEar', motion: 'sprite', box: EAR_BOX, draw: (ctx) => paintSplit(ctx, HOL_EAR, false) },
    { id: 'holEarLit', motion: 'sprite', blend: 'lighter', box: EAR_BOX, draw: (ctx) => paintSplit(ctx, HOL_EAR, true, undefined, pullGlow) },
    { id: 'pull', motion: 'sprite', box: PULL_BOX, draw: (ctx) => pull(ctx) },
    { id: 'slice', motion: 'sprite', box: SLICE_BOX, draw: (ctx) => slice(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.26, cool: 0.26, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.52, 0.32),
};

/** The beat (0…1): the slice dips into its gap (the pull bunching), POP, it springs back up on its stretching pull;
 *  the brown cow moos as it pops. */
const POP = 0.3;

/** Where each tail hangs from (its root, under the rump's edge) to its tuft's end, which way is in, under her, how hard
 *  its swishes swing (the Holstein's more: hers goes in behind her haunch and leg), its sway's phase, its swishes'
 *  starts (shares of the loop). */
const TAILS = [
  { id: 'holTail', body: HOL_BODY, root: 118, tip: 226, inward: 1, amp: 0.78, sway: 0.1, flicks: [0.04, 0.7] },
  { id: 'brnTail', body: BRN_BODY, root: 118, tip: 226, inward: -1, amp: 0.62, sway: 0.62, flicks: [0.2, 0.84] },
] as const;
/** How long a tail's swish (or an ear's flick) takes: a share of the loop (0.8 s). */
const SWISH = 0.16;
/** The near ear's root (it turns about it, where it meets her poll) and its flicks (shares of the loop). */
const EAR_PIVOT: [number, number] = [214, 138];
const EAR_FLICKS = [0.12, 0.92];
/** An ear's flick (0…1 over SWISH): snapped up in 0.15 s, then ringing back down two swings, damped to rest. */
const earFlick = (u: number): number => {
  if (u <= 0 || u >= 1) return 0;
  if (u < 0.18) return smooth(0, 0.18, u);
  const v = (u - 0.18) / 0.82;
  return Math.cos(v * 2.5 * Math.PI) * (1 - v) ** 1.5;
};
/** The brown cow's breaths (two a loop): the out-breaths' starts. */
const BREATHS = [0.02, 0.52];

/** A tail laid along its bend: the tail's picture (its sprite's, `img` over `box`) cut in slices down from its root,
 *  each turned by the bend at its length `bend(s)` (s 0 at the root … 1 at the tuft), so it swishes as one rope, its
 *  root still under the rump. Points from the tuft's end up to the box's top (ribbon's way). */
function tailPath(box: { x: number; y: number; w: number; h: number }, root: number, tip: number, bend: (s: number) => number): [number, number][] {
  const N = 30;
  const seg = box.h / N;
  const pts: [number, number][] = [[box.x + box.w / 2, box.y]];
  let [x, y] = pts[0];
  for (let j = 0; j < N; j++) {
    const s = sat((box.y + (j + 0.5) * seg - root) / (tip - root));
    const th = bend(s);
    x += Math.sin(th) * seg;
    y += Math.cos(th) * seg;
    pts.push([x, y]);
  }
  return pts.reverse();
}

/** The ambient (all loop, under the beat): pollen and dew drifting up through the low sun's rays, the rays themselves
 *  breathing, and the cheese pull's warm glow with wisps of steam curling up off the hot pizza; the cows' tails swishing
 *  at flies (a lazy sway and a whip in now and then, under their rumps), the Holstein's near ear flicking, and the
 *  brown cow's breath puffing out of her open mouth into the cold morning air. */
function cheeseAmbient(k: CardLive) {
  const calm = k.calm;
  const TAU2 = Math.PI * 2;
  const ears = [k.sprite('holEar'), k.sprite('holEarLit')];
  for (const e of ears) e.pivot = [EAR_PIVOT[0], EAR_PIVOT[1]];
  const tails = TAILS.map((t) => ({ ...t, spr: [k.sprite(t.id), k.sprite(`${t.id}Lit`)], form: k.image(t.id), lit: k.image(`${t.id}Lit`).img }));
  /** The cover each tail is cut by (its cow's rump and haunch), per device scale and offset, and two scratch canvases
   *  (the tail's form, its light). */
  const covers = C.map<string, HTMLCanvasElement>();
  const scratch = [C.slot<[HTMLCanvasElement, Ctx]>(), C.slot<[HTMLCanvasElement, Ctx]>()];
  /** A swish at loop phase p: 0 … 1 … 0 over SWISH from each start, the whip's wave running down it as it goes. */
  const swishAt = (p: number, starts: readonly number[]): number => {
    for (const f of starts) {
      const u = (p - f + 1) % 1;
      if (u < SWISH) return u / SWISH;
    }
    return -1;
  };
  const motes = ambientMotes({
    box: { x: 20, y: 30, w: 520, h: 200 },
    n: 36,
    cross: 1,
    size: [0.7, 1.6],
    col: '#ffe8b0',
    a: 0.95,
    lit: (x, y) => 0.3 + 0.7 / (1 + ((x - SUN[0]) ** 2 + (y - SUN[1]) ** 2) / 160 ** 2),
    calm,
  });
  const wisps = calm ? 3 : 6;
  /** A tail live: laid along its bend into the scratch, cut where its cow lies over it, then onto the card. */
  const drawTail = (ctx: Ctx, t: (typeof tails)[number], p: number) => {
    const m = ctx.getTransform();
    const kd = Math.hypot(m.a, m.b) || 1;
    const box = t.form.box;
    // (room for the swish: far in under her, a little out)
    const R = { x: t.inward > 0 ? box.x - 6 : box.x - 36, y: box.y, w: box.w + 42, h: box.h + 6 };
    const I0 = Math.floor(m.e + R.x * kd);
    const J0 = Math.floor(m.f + R.y * kd);
    const Wp = Math.ceil(R.w * kd) + 2;
    const Hp = Math.ceil(R.h * kd) + 2;
    const key = `${t.id} ${m.a} ${m.e} ${m.f}`;
    let cover = covers.get(key);
    if (!cover) {
      if (covers.size > 6) covers.clear();
      covers.set(key, (cover = coverOf(m, t.body, I0, J0, Wp, Hp)));
    }
    // the bend: a lazy sway (whole cycles) leaning in a little, and the swishes: in and back, a whip running down it
    const sway = 0.05 + 0.06 * Math.sin(TAU2 * (p + t.sway)) + 0.025 * Math.sin(TAU2 * (3 * p + t.sway * 2));
    const u = swishAt(p, t.flicks);
    const sw = u < 0 ? 0 : Math.sin(Math.PI * u) ** 2 * (1 - 0.35 * u);
    const whip = u < 0 ? 0 : Math.sin(Math.PI * u) * 0.32;
    const bend = (s: number) => t.inward * s * (sway + t.amp * sw) + whip * s * Math.sin(TAU2 * (1.2 * s - 2 * u));
    const path = tailPath(box, t.root, t.tip, bend);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < 2; i++) {
      const s = scratch[i];
      if (!s.v || s.v[0].width < Wp || s.v[0].height < Hp) s.v = makeCanvas(Math.max(Wp, s.v?.[0].width ?? 0), Math.max(Hp, s.v?.[0].height ?? 0));
      const [sc, sx] = s.v;
      sx.setTransform(1, 0, 0, 1, 0, 0);
      sx.globalCompositeOperation = 'source-over';
      sx.clearRect(0, 0, Wp, Hp);
      const img = (i ? t.lit : t.form.img) as HTMLCanvasElement;
      sx.setTransform(kd, 0, 0, kd, m.e - I0, m.f - J0);
      ribbon(sx, img, { x: 0, y: 0, w: img.width, h: img.height }, path, { width: box.w });
      sx.setTransform(1, 0, 0, 1, 0, 0);
      sx.globalCompositeOperation = 'destination-out';
      sx.drawImage(cover, 0, 0);
      // (its form, then the light on it adding, as the still lays them)
      ctx.globalCompositeOperation = i ? 'lighter' : 'source-over';
      ctx.drawImage(sc, 0, 0, Wp, Hp, I0, J0, Wp, Hp);
    }
    ctx.restore();
  };
  return {
    update(p: number) {
      // the tails are drawn live (bent), their sprites only in the still
      for (const t of tails) for (const s of t.spr) s.visible = false;
      // the near ear: a slow twitch, and a flick up and ringing back down at each fly
      const u = swishAt(p, EAR_FLICKS);
      for (const e of ears) e.rotation = 0.04 * Math.sin(TAU2 * 2 * p) + 0.42 * (u < 0 ? 0 : earFlick(u));
    },
    draw(ctx: Ctx, p: number) {
      for (const t of tails) drawTail(ctx, t, p);
      // her breath: two out-breaths a loop, puffs rolling out of her mouth and up into the low sun, thinning
      for (const b of BREATHS) {
        for (let i = 0; i < (calm ? 2 : 4); i++) {
          const f = (p - b - i * 0.045 + 2) % 1;
          const life = f / 0.42;
          if (life >= 1) continue;
          const a = Math.sin(Math.PI * life) ** 1.4;
          const [mx, my] = MOUTH;
          glowFast(ctx, mx + 6 + life * 40 + i * 3, my - 6 - life * 34 - i * 2, 7 + life * 16, '#fff1dc', 0.3 * a);
        }
      }
      // the rays: a slow swell, each its own phase (whole cycles)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI + 0.25 + i * 0.36;
        const k = 0.035 * (0.5 + 0.5 * Math.sin(TAU2 * (p * (1 + (i % 2)) + i * 0.37)));
        const g = ctx.createLinearGradient(SUN[0], SUN[1], SUN[0] + Math.cos(a) * 260, SUN[1] + Math.sin(a) * 260);
        g.addColorStop(0, rgba('#ffd890', k));
        g.addColorStop(1, rgba('#ffd890', 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(SUN[0], SUN[1]);
        ctx.arc(SUN[0], SUN[1], 260, a - 0.05, a + 0.05);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      motes.draw?.(ctx, p, -1);
      // steam off the pizza: wisps rising, swaying and thinning out, each once a loop
      for (let i = 0; i < wisps; i++) {
        const f = (p + i / wisps) % 1;
        const x = PIZ.x - 50 + (i * 37) % 100 + Math.sin(TAU2 * (p * 2 + i * 0.3)) * 6;
        const y = PIZ.y - 6 - f * 60;
        glowFast(ctx, x, y, 7 + f * 10, '#fff4e4', 0.24 * Math.sin(Math.PI * f));
      }
      // the pull's warm glow, breathing
      glowFast(ctx, HOME[0], (HOME[1] + SLICE_AT[1]) / 2, 46, '#ffc850', 0.1 + 0.06 * Math.sin(TAU2 * 2 * p));
    },
  };
}

registerCardScene(
  DOUBLECHEESE_CARD,
  rareLive({
    loop: 5,
    at: 1.4,
    dur: 1.8,
    sprites: { pull: 1, slice: 1 },
    setup(k) {
      const pl = k.sprite('pull');
      const sl = k.sprite('slice');
      pl.pivot = [HOME[0], HOME[1]];
      sl.pivot = [SLICE_AT[0], SLICE_AT[1]];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // down into the gap, then a spring back up past the still's height and settling
          const down = u < POP ? bump(u / POP, 0.85) : 0;
          const up = u >= POP ? spring((u - POP) / (1 - POP), 3, 0.08) : 0;
          const dy = LIFT * 0.8 * down - 16 * up;
          sl.y = dy;
          sl.scaleX = 1 + 0.06 * down;
          sl.scaleY = 1 - 0.08 * down;
          const len = HOME[1] - SLICE_AT[1];
          pl.scaleY = Math.max(0.15, (len - dy) / len);
          pl.scaleX = 1 + 0.25 * (1 - pl.scaleY);
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the pop: a flash and a twinkle where the slice met its gap
          const f = flash(Math.max(0, u - POP + 0.02), 0.35);
          if (f > 0) {
            glowFast(ctx, HOME[0], HOME[1] - 10, 70, '#ffd060', 0.55 * f);
            twinkle(ctx, HOME[0] + 26, HOME[1] - 24, 16 * f, f);
            twinkle(ctx, HOME[0] - 30, HOME[1] - 8, 11 * f, f);
          }
          // the moo: rings rolling out of the brown cow's open mouth
          const m = u > POP ? (u - POP) / (1 - POP) : 0;
          if (m > 0) {
            mooRings(ctx, [m * 1.4, m * 1.4 - 0.2, m * 1.4 - 0.4]);
          }
        },
      };
    },
    ambient: (k) => cheeseAmbient(k),
  }),
);
