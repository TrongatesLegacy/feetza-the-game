// Endless Feast's card (Legendary: full art, layered, tilting). The concept gate's pick (run 8, "the pizza hydra"): a
// cave lake lit by glow-worms, their threads hanging from the roof like strings of beads, a shaft of evening light
// through a hole in it. Out of the still black water rises a hydra of pizza: a great pie's back for its body, necks of
// baked crust with melted cheese running down them, and for each head a slice (its jaws two slices, olive eyes on its
// crust, cheese strung between its jaws when it opens them). Pedicure Patty leaps off her rock and stomps the nearest
// head clean off: it tumbles into the lake. The stump thrashes; cheese stretches out of it and two new slices unfold
// at the ends of it (every pizza regrows), and the smallest neck sprouts an extra one of its own (the weakest +1 more).
// The new heads snap; Patty and Hairy Harold back off on their rocks. The hydra sinks its new heads under the water and
// raises the neck again, one head on it, as it was.
//
// Far to near: the cave, its roof and the far shore (1), the shaft of light and its motes (0.8), the lake with the
// reflections of the cave (0.6), the hydra's body and the rocks (0.45); live (drawn on a canvas of their own, then laid
// in and reflected upside down in the lake, its ripples over the reflection): the necks and heads, the feet, the
// splashes; the glow-worms' threads twinkling.
// Reduced motion: the still (the regrowth: the two new slices unfolding out of the stump on strings of cheese, the
// severed head falling, Patty springing back).
//
// One loop, 7 s: sway; Patty leaps; the stomp; the head falls; regrowth; the bud; the snap; the feet back off; the
// hydra ducks the new heads and rises again.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { loopRate } from '../../art/scene/cardLive';
import { SPLIT, glowAt, glowFast } from '../../art/scene/kit';
import { shaft } from '../../art/scene/light';
import { reflect } from '../../art/scene/mirror';
import { lay, noiseMask, surface } from '../../art/scene/paint';
import { type RGB, skyEnv, vinyl } from '../../art/scene/vinyl';
import { ribbon } from '../../art/scene/warp';
import { crag } from '../../art/scene/world';
import { STANCES, type Stance } from '../../art/style/figure';
import { vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn } from './cardBits';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('feast');

const W = 560;
const H = 600;
const LOOP = 7;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
type P = [number, number];

/** The lake's surface (where the hydra and the rocks meet it) and the far shore. */
const WL = 300;
const SHORE = 262;
/** The light: from a hole in the roof at the top right, warm; the glow-worms' teal everywhere else. */
const KEY: [number, number, number] = [0.5, -0.62, 0.6];
const KEY_COL = '#ffd9a0';
const AMB = '#3a8a8e';

// ——— the timeline ———

const T = { leap: 1.15, hit: 1.85, back: 2.55, grow0: 2.2, grow1: 3.4, bud0: 2.9, bud1: 3.9, snap: 3.75, duck0: 5.25, duck1: 6.05, rise: 6.15 };

// ——— the hydra ———

/** A neck: where it leaves the body, where its head rests, the way its head faces (1 right, −1 left), its size. */
interface Neck {
  base: P;
  head: P;
  face: 1 | -1;
  s: number;
  w0: number;
  ph: number;
}
const NECKS: Neck[] = [
  // (0: the nearest, the one Patty stomps; 4: the smallest, the one that sprouts an extra)
  // (the stomped and the smallest come straight up out of the lake; the rest out of the body)
  { base: [216, 302], head: [196, 200], face: -1, s: 1.06, w0: 34, ph: 0 },
  { base: [272, 262], head: [242, 132], face: -1, s: 1.1, w0: 38, ph: 1.7 },
  { base: [306, 258], head: [338, 116], face: 1, s: 1.15, w0: 42, ph: 3.1 },
  { base: [336, 266], head: [412, 168], face: 1, s: 1.05, w0: 36, ph: 4.4 },
  { base: [382, 302], head: [412, 236], face: 1, s: 0.7, w0: 22, ph: 5.6 },
];
const BODY = { x: 300, rx: 96, ry: 50 };
/** The hydra is drawn this much bigger about its body's middle at the waterline (it towers over the feet). */
const HS = 1.2;
const toS = (p: P): P => [BODY.x + (p[0] - BODY.x) * HS, WL + (p[1] - WL) * HS];
const scaled = (ctx: Ctx, fn: () => void) => {
  ctx.save();
  ctx.translate(BODY.x, WL);
  ctx.scale(HS, HS);
  ctx.translate(-BODY.x, -WL);
  fn();
  ctx.restore();
};
const BODY_PEP: [number, number, number][] = [
  [250, 262, 13],
  [300, 248, 15],
  [352, 264, 12],
  [214, 284, 10],
  [390, 284, 10],
  [276, 286, 11],
  [330, 284, 9],
];

/** Where a neck's head is at time t (swaying, thrashing after the stomp, ducking under the water and rising again). */
function headAt(i: number, t: number): { p: P; open: number; gone: boolean } {
  const n = NECKS[i];
  const sw = n.s * 7;
  let x = n.head[0] + Math.sin(t * w(1.1) + n.ph) * sw;
  let y = n.head[1] + Math.sin(t * w(0.9) + n.ph * 1.3) * sw * 0.7;
  // jaws: idle chewing, wide at the snap
  let open = 0.15 + 0.15 * Math.max(0, Math.sin(t * w(2.2) + n.ph * 2)) ** 3;
  const snap = Math.max(0, Math.sin(sat((t - T.snap - (i % 2) * 0.15) / 0.7) * Math.PI));
  open = Math.max(open, snap);
  // the stomped neck: forced down under the foot, then thrashing (a damped whip) as the head comes off
  if (i === 0) {
    const tau = t - T.hit;
    if (tau > -0.05 && tau < 0.08) y += 14 * sat((tau + 0.05) / 0.08);
    else if (tau >= 0.08) {
      const d = Math.exp(-(tau - 0.08) * 2.4);
      y += 14 * d * Math.cos((tau - 0.08) * 9);
      x += 10 * d * Math.sin((tau - 0.08) * 11);
    }
  }
  // the new heads lunge at the feet as they snap
  if (i === 0 || i === 4) x += n.face * 16 * snap;
  // the ducking: the neck (and whatever grew on it) bends down into the lake; then rises out of it again
  const dk = duckK(i, t);
  if (dk > 0) {
    x = lerp(x, n.base[0] + n.face * 30, dk * 0.7);
    y = lerp(y, WL + 70, dk);
  }
  return { p: [x, y], open, gone: i === 0 && t > T.hit && t < T.duck1 };
}
/** How far under a neck is (0 up … 1 under): the stomped and the smallest duck their new heads, and rise again. */
function duckK(i: number, t: number): number {
  if (i !== 0 && i !== 4) return 0;
  const down = sstep(T.duck0 + (i === 4 ? 0.15 : 0), T.duck1, t);
  const up = 1 - sstep(T.rise, LOOP - 0.05, t);
  return t < T.rise ? down : up;
}

/** A neck's spine from its base to its head (a cubic: up out of the body, curving over to the head). */
function spine(i: number, head: P, n = 12): P[] {
  const nk = NECKS[i];
  const [bx, by] = nk.base;
  const [hx, hy] = head;
  const len = Math.hypot(hx - bx, hy - by);
  const c1: P = [bx + (hx - bx) * 0.05, by - len * 0.55];
  const c2: P = [hx - nk.face * len * 0.4, hy + len * 0.1];
  const pts: P[] = [];
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    const a = (1 - u) ** 3;
    const b = 3 * (1 - u) ** 2 * u;
    const c = 3 * (1 - u) * u * u;
    const d = u ** 3;
    pts.push([a * bx + b * c1[0] + c * c2[0] + d * hx, a * by + b * c1[1] + c * c2[1] + d * hy]);
  }
  return pts;
}

// ——— painted once: the neck's crust, the head's jaws ———

const RES = 2;
const neckTexC = C.slot<HTMLCanvasElement>();
/** A neck's skin, straight, its foot at the bottom: baked crust shaded round (lit from the right), blistered and
 *  charred, flour dusting it, a run of melted cheese down its front. */
function neckTex(): HTMLCanvasElement {
  if (neckTexC.v) return neckTexC.v;
  const nw = 48;
  const nh = 320;
  const [c, x] = makeCanvas(nw * RES, nh * RES);
  x.scale(RES, RES);
  const r = rng(77);
  const img = x.createImageData(nw * RES, nh * RES);
  const d = img.data;
  for (let j = 0; j < nh * RES; j++) {
    for (let i = 0; i < nw * RES; i++) {
      const u = (i / (nw * RES)) * 2 - 1;
      const v = j / RES;
      // (round: its normal across, lit from the right and above, the cave's teal in the shade)
      const nz = Math.sqrt(Math.max(0, 1 - u * u));
      const lit = Math.max(0, u * 0.62 + nz * 0.7) * 0.95;
      const bub = vnoise(u * 4, v / 7, 3);
      const char = Math.pow(vnoise(u * 9, v / 5, 8), 8) * 1.4;
      const base: RGB = [200 - bub * 46, 122 - bub * 36, 52 - bub * 20];
      const p = (j * nw * RES + i) * 4;
      for (let k = 0; k < 3; k++) {
        const amb = [58, 138, 142][k] / 255;
        let v2 = base[k] * (0.15 * amb * 2.2 + lit * [1, 0.85, 0.62][k] * 1.12);
        v2 *= 1 - Math.min(0.75, char);
        // (a blister's lit top)
        v2 += Math.pow(sat(bub - 0.62) * 2.6, 2) * 60 * lit;
        d[p + k] = Math.max(0, Math.min(255, v2));
      }
      d[p + 3] = 255 * sat((1 - Math.abs(u)) * 20);
    }
  }
  x.putImageData(img, 0, 0);
  x.setTransform(RES, 0, 0, RES, 0, 0);
  // the cheese: a molten run down its front (a little to the lit side), its edges dripping, glossy
  x.save();
  x.globalCompositeOperation = 'source-atop';
  const cheese = new Path2D();
  cheese.moveTo(nw * 0.5, 0);
  for (let y = 0; y <= nh; y += 8) cheese.lineTo(nw * 0.5 + Math.sin(y * 0.05) * 3, y);
  for (let y = nh; y >= 0; y -= 8) cheese.lineTo(nw * 0.66 + Math.sin(y * 0.07 + 1) * 3 + (r() < 0.15 ? 4 : 0), y);
  cheese.closePath();
  const cg = x.createLinearGradient(nw * 0.35, 0, nw * 0.8, 0);
  cg.addColorStop(0, '#c88a2a');
  cg.addColorStop(0.5, '#f4c048');
  cg.addColorStop(1, '#ffe08a');
  x.fillStyle = cg;
  x.globalAlpha = 0.6;
  x.fill(cheese);
  x.globalAlpha = 1;
  x.strokeStyle = rgba('#fff4c8', 0.5);
  x.lineWidth = 1;
  x.beginPath();
  for (let y = 0; y <= nh; y += 8) x.lineTo(nw * 0.62 + Math.sin(y * 0.07 + 1) * 2, y);
  x.stroke();
  // flour and sesame
  for (let k = 0; k < 160; k++) {
    x.fillStyle = rgba('#fff4e0', 0.15 + r() * 0.25);
    x.beginPath();
    x.ellipse(r() * nw, r() * nh, 0.9, 0.5, r() * 3, 0, Math.PI * 2);
    x.fill();
  }
  x.restore();
  neckTexC.v = c;
  return c;
}

/** A head's jaw, painted once (pixel by pixel: volume, one light): its hinge at the canvas's (HX, HY), facing `face`.
 *  The upper jaw is a slice seen from above (its crust at the back with an olive for an eye, cheese, pepperoni); the
 *  lower its baked underside. */
const HL = 80;
const HX = 30;
const HY = 46;
const HCW = HL + HX + 12;
const HCH = 92;
const jawCache = C.map<string, HTMLCanvasElement>();
function jaw(face: 1 | -1, upper: boolean): HTMLCanvasElement {
  const key = `${face}${upper}`;
  const got = jawCache.get(key);
  if (got) return got;
  const [c, x] = makeCanvas(HCW * RES, HCH * RES);
  x.scale(RES, RES);
  const ox = face > 0 ? HX : HCW - HX;
  const env = skyEnv('#2a6a70', '#5ab0a8', '#0a1a1c', '#ffd9a0', 0.5);
  const PEP: [number, number, number][] = [
    [0.3, -14, 10],
    [0.55, -6, 8.5],
    [0.24, 1, 7.5],
    [0.76, -1, 5.5],
  ];
  vinyl(x, { x: 0, y: 0, w: HCW, h: HCH }, (px, py) => {
    const u = (px - ox) * face;
    const v = py - HY;
    if (upper) {
      // the crust: a rounded bulb at the back
      const cq = ((u + 4) / 17) ** 2 + ((v + 12) / 26) ** 2;
      // the face: a broad wedge from the crust to the tip (seen from above and the side), its top edge falling to the
      // tip, its bottom edge level
      const top = -34 + (u / HL) * 32;
      const bot = 10 - (u / HL) * 8;
      const inFace = u > 4 && u < HL && v > top + Math.pow(u / HL, 2) * 6 && v < bot;
      // the slice's side: its thickness under the face (sauce over dough), cheese dripping over it
      const drip = [0.3, 0.52, 0.7].some((dk) => Math.abs(u - dk * HL) < 2.4) ? 5 : 0;
      if (!inFace && u > 8 && u < HL - 4 && v >= bot && v < bot + 5 + drip * (1 - u / HL)) {
        const k = (v - bot) / 5;
        const onDrip = drip > 0 && k > 0.4;
        return { a: 1, col: onDrip || k < 0.3 ? [246, 200, 80] : k < 0.55 ? [180, 40, 26] : [214, 160, 90], h: 4 - k * 4, ao: 0.85 };
      }
      const eye = Math.hypot(u - 3, v + 20);
      if (cq < 1 || inFace) {
        let h = 0;
        let col: RGB = [246, 196, 76];
        let ao = 1;
        if (cq < 1 && (!inFace || u < 10)) {
          // crust: golden, blistered, a char fleck
          h = Math.sqrt(1 - cq) * 16 + 2;
          const b = vnoise(u / 5, v / 5, 4);
          col = [222 - b * 50, 146 - b * 44, 64 - b * 24];
          if (vnoise(u / 3, v / 3, 9) > 0.78) col = [90, 50, 24];
          // the olive eye: a black ring, the eye inside it with its pupil (looking ahead)
          if (eye < 10) {
            if (eye > 5.6) {
              col = [26, 28, 30];
              h += 3 * Math.sin(((eye - 5.6) / 4.4) * Math.PI);
            } else {
              const pu = Math.hypot(u - 5, v + 20.5);
              col = pu < 2.8 ? [20, 14, 10] : [250, 246, 230];
              h += Math.sqrt(Math.max(0, 1 - (eye / 5.6) ** 2)) * 4;
            }
          }
        } else {
          // the face: melted cheese, rounded across, its edges dropping off; sauce showing at its lower edge
          const de = Math.min(v - top, bot - v, (HL - u) * 0.4);
          h = Math.min(12, de * 1.1) + 1.5 * vnoise(u / 4, v / 4, 2);
          const b = vnoise(u / 6, v / 6, 5);
          col = [248 - b * 30, 200 - b * 40, 80 - b * 30];
          if (bot - v < 2.6) col = [196, 52, 30];
          if (vnoise(u / 2.5, v / 2.5, 12) > 0.8) col = [196, 120, 40];
          for (const [pu, pv, pr] of PEP) {
            const dd = Math.hypot(u - pu * HL, v - pv);
            if (dd < pr) {
              // pepperoni: a cupped round, its rim up, charred at the edge
              const k = dd / pr;
              col = k > 0.86 ? [110, 20, 12] : [200 - k * 50, 50 + (1 - k) * 18, 34];
              h += 1.8 + (k > 0.7 ? 1.2 : 0);
            }
          }
          ao = 1 - 0.3 * sat((4 - (v - top)) / 4);
        }
        return { a: 1, col, h, ao };
      }
      return null;
    }
    // the lower jaw: the slice's baked underside (dark, charred) seen from below and the side
    const top = 10 - (u / HL) * 8;
    const bot = 24 - (u / HL) * 20;
    if (u > 2 && u < HL * 0.96 && v > top && v < bot) {
      const de = Math.min(v - top, bot - v, (HL * 0.96 - u) * 0.4);
      const b = vnoise(u / 5, v / 4, 6);
      const char = vnoise(u / 3, v / 3, 14) > 0.72;
      return { a: sat(de * 2), col: char ? [70, 36, 18] : [200 - b * 40, 130 - b * 30, 62 - b * 14], h: Math.min(5, de) + b * 1.5, ao: 0.9 };
    }
    return null;
  }, { light: [KEY[0] * face, KEY[1], KEY[2]], lightCol: KEY_COL, lightA: 1.05, ambient: AMB, ambientA: 0.5, env, gloss: 0.42, shine: 38, specA: 0.8, rim: [-0.6 * face, -0.3, -0.6], rimCol: '#7ad8d0', rimA: 0.6 });
  // a glint in its eye
  if (upper) {
    x.fillStyle = rgba('#ffffff', 0.95);
    x.beginPath();
    x.arc(ox + face * 2.4, HY - 22.2, 1.5, 0, Math.PI * 2);
    x.fill();
  }
  jawCache.set(key, c);
  return c;
}

/** A head at its hinge (x, y), its jaws open by `open` (0 shut … 1 wide), scaled `s`, unfolding (`unf` 0 a bud … 1
 *  whole), at an angle. Between the jaws: its mouth and strings of cheese. */
function head(ctx: Ctx, x: number, y: number, face: 1 | -1, s: number, open: number, ang = 0, unf = 1): void {
  const up = jaw(face, true);
  const lo = jaw(face, false);
  const ox = face > 0 ? HX : HCW - HX;
  const jawA = open * 0.55;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(s * (0.3 + 0.7 * unf), s * unf);
  // the mouth inside (dark sauce red), the lower jaw swung down, strings of cheese across
  if (open > 0.05) {
    const tip = HL * 0.9;
    ctx.fillStyle = '#3a0a08';
    ctx.beginPath();
    ctx.moveTo(face * 4, 9);
    ctx.lineTo(face * tip, 3 - tip * Math.sin(jawA * 0.35));
    ctx.lineTo(face * tip * Math.cos(jawA), 10 + tip * Math.sin(jawA));
    ctx.closePath();
    ctx.fill();
  }
  ctx.save();
  ctx.rotate(face * jawA);
  ctx.drawImage(lo, -ox, -HY, HCW, HCH);
  ctx.restore();
  if (open > 0.05) {
    ctx.strokeStyle = rgba('#f8d060', 0.9);
    ctx.lineCap = 'round';
    for (const k of [0.3, 0.55, 0.78]) {
      const ux = HL * k;
      const ax = face * ux;
      const ay = 10 - k * 8 - ux * Math.sin(jawA * 0.35);
      const bx = face * ux * Math.cos(jawA);
      const by = 11 - k * 6 + ux * Math.sin(jawA);
      ctx.lineWidth = 2.2 * (1 - open * 0.5);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 6 * open, bx, by);
      ctx.stroke();
    }
  }
  ctx.save();
  ctx.rotate(-face * jawA * 0.35);
  ctx.drawImage(up, -ox, -HY, HCW, HCH);
  ctx.restore();
  ctx.restore();
}

/** A neck drawn along its spine (its crust skin laid along it), from the body up, narrowing. */
function neck(ctx: Ctx, pts: P[], w0: number, s: number): void {
  const tex = neckTex();
  ribbon(ctx, tex, { x: 0, y: 0, w: tex.width, h: tex.height * Math.min(1, 0.5 + pts.length / 26) }, pts, { width: (u) => w0 * (1 - 0.42 * u) * (0.85 + 0.15 * s), bleed: 0.25 });
}

// ——— the feet ———

const PATTY = { rock: [66, 286] as P, w: 56 };
const HAROLD = { rock: [492, 288] as P, w: 58 };
/** Texels a unit the feet are painted at (small on their rocks: a texel a unit is all the live canvas holds). */
const FOOT_RES = 1;
const footCache = C.map<string, { img: HTMLCanvasElement; ox: number; oy: number }>();
function footImg(id: string, st: Stance, key: string, fw: number): { img: HTMLCanvasElement; ox: number; oy: number } {
  const k = `${id}:${key}`;
  const got = footCache.get(k);
  if (got) return got;
  const cw = fw * 1.8;
  const ch = fw * 3.4;
  const [c, x] = makeCanvas(cw * FOOT_RES, ch * FOOT_RES);
  x.scale(FOOT_RES, FOOT_RES);
  const ox = cw / 2;
  const oy = ch - fw * 0.5;
  footIn(x, id, { ...st, lift: 0 }, ox, oy, fw, (g) => {
    // (the cave's teal over it, the shaft's warm light on its right)
    g.fillStyle = rgba('#12404c', 0.12);
    g.fillRect(0, 0, cw, ch);
    const lg = g.createLinearGradient(ox - fw * 0.5, 0, ox + fw * 0.6, 0);
    lg.addColorStop(0, rgba('#ffd9a0', 0));
    lg.addColorStop(1, rgba('#ffd9a0', 0.38));
    g.fillStyle = lg;
    g.fillRect(0, 0, cw, ch);
  }, { leg: 70, rim: { from: [0.8, -0.6], col: '#ffe0b0', a: 0.75, w: 2.5 } });
  // (its leg faded out above: the foot is what reads, small, on its rock)
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'destination-in';
  const g = x.createLinearGradient(0, (oy - fw * 1.9) * FOOT_RES, 0, (oy - fw * 1.35) * FOOT_RES);
  g.addColorStop(0, rgba('#000000', 0));
  g.addColorStop(1, rgba('#000000', 1));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  const out = { img: c, ox, oy };
  footCache.set(k, out);
  return out;
}
function drawFoot(ctx: Ctx, id: string, st: Stance, key: string, fw: number, x: number, y: number, tilt = 0, sq = 0, ground?: number): void {
  const f = footImg(id, st, key, fw);
  if (ground !== undefined) {
    // its shadow on the rock, tighter as it lands
    const up = Math.max(0, ground - y);
    ctx.fillStyle = rgba('#020808', 0.55 / (1 + up / 20));
    ctx.beginPath();
    ctx.ellipse(x + 3, ground + 1, fw * 0.42, fw * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt + st.tilt * 0.5);
  ctx.scale(1 + sq * 0.12, 1 - sq * 0.12);
  ctx.drawImage(f.img, -f.ox, -f.oy, f.img.width / FOOT_RES, f.img.height / FOOT_RES);
  ctx.restore();
}

/** Patty at time t: on her rock, crouching, the leap onto the head, the stomp, back to her rock, backing off. */
function pattyAt(t: number): { p: P; st: Stance; key: string; tilt: number; sq: number } {
  const [rx, ry] = PATTY.rock;
  const back = sstep(T.snap, T.snap + 0.35, t) * (1 - sstep(T.duck0, LOOP - 0.2, t));
  if (t < T.leap - 0.35) return { p: [rx, ry], st: STANCES.rest, key: 'rest', tilt: 0, sq: Math.max(0, Math.sin(t * w(1.6))) * 0.04 };
  if (t < T.leap) return { p: [rx, ry], st: STANCES.rest, key: 'rest', tilt: 0, sq: sstep(T.leap - 0.35, T.leap, t) * 0.4 };
  const target = toS(headAt(0, T.hit).p);
  const land: P = [target[0] + 4, target[1] - 12];
  if (t < T.hit) {
    const u = (t - T.leap) / (T.hit - T.leap);
    return { p: [lerp(rx, land[0], u), lerp(ry, land[1], u) - Math.sin(u * Math.PI) * 70], st: STANCES.poised, key: 'poised', tilt: 0.2 * (1 - u), sq: -0.3 * Math.sin(u * Math.PI) };
  }
  if (t < T.hit + 0.16) return { p: [land[0], land[1] + 8 * sat((t - T.hit) / 0.08)], st: STANCES.stomp, key: 'stomp', tilt: 0, sq: 0.5 };
  if (t < T.back) {
    const u = sat((t - T.hit - 0.16) / (T.back - T.hit - 0.16));
    return { p: [lerp(land[0], rx, u), lerp(land[1] + 8, ry, u) - Math.sin(u * Math.PI) * 60], st: STANCES.flinch, key: 'flinch', tilt: -0.3 * Math.sin(u * Math.PI), sq: 0 };
  }
  const settle = Math.max(0, Math.sin(sat((t - T.back) / 0.25) * Math.PI)) * 0.35;
  return { p: [rx - 10 * back, ry], st: back > 0.1 ? STANCES.flinch : STANCES.rest, key: back > 0.1 ? 'flinch' : 'rest', tilt: -0.22 * back, sq: settle };
}
function haroldAt(t: number): { tilt: number; dx: number; flinch: boolean } {
  const back = sstep(T.snap + 0.1, T.snap + 0.4, t) * (1 - sstep(T.duck0, LOOP - 0.3, t));
  return { tilt: 0.24 * back, dx: 10 * back, flinch: back > 0.1 };
}

// ——— the moment ———

/** The severed head's fall: off the stump, tumbling, into the lake (its splash at SPL). */
const SPL = 0.76;
/** The regrowth: two necks out of the stump in a V, a slice unfolding at each, cheese stretched between. */
function regrowth(ctx: Ctx, stump: P, t: number, ang: number, s: number): void {
  const k = sstep(T.grow0, T.grow1, t);
  if (k <= 0) return;
  const snap = Math.max(0, Math.sin(sat((t - T.snap) / 0.7) * Math.PI));
  const tips: P[] = [];
  for (const [j, da] of [
    [0, 0.05],
    [1, 0.5],
  ] as [number, number][]) {
    const kj = sstep(T.grow0 + j * 0.25, T.grow1 + j * 0.2, t);
    if (kj <= 0) continue;
    const a = ang + da + Math.sin(t * w(1.3) + j * 2) * 0.08;
    const len = 52 * kj * s;
    const tip: P = [stump[0] + Math.cos(a) * len - 12 * snap, stump[1] + Math.sin(a) * len];
    tips.push(tip);
    const mid: P = [stump[0] + Math.cos(a - da * 0.4) * len * 0.5, stump[1] + Math.sin(a - da * 0.4) * len * 0.5];
    const pts: P[] = [];
    for (let q = 0; q <= 6; q++) {
      const u = q / 6;
      pts.push([(1 - u) ** 2 * stump[0] + 2 * (1 - u) * u * mid[0] + u * u * tip[0], (1 - u) ** 2 * stump[1] + 2 * (1 - u) * u * mid[1] + u * u * tip[1]]);
    }
    neck(ctx, pts, 22 * s * (0.6 + 0.4 * kj), s);
    // the slice unfolding at its end: a bud, then a fan opening out to a head
    const unf = sstep(T.grow0 + 0.25 + j * 0.25, T.grow1 + 0.1 + j * 0.2, t);
    head(ctx, tip[0], tip[1], -1, s * 0.88 * (0.35 + 0.65 * unf), (j ? snap * 0.8 : snap) * 0.7 + 0.1, (a - Math.PI) * 0.35, unf);
  }
  // cheese stretched out of the stump to each new neck, thinning as it pulls, a drip hanging
  ctx.lineCap = 'round';
  for (const tip of tips) {
    const pull = sat(1 - k * 0.8);
    ctx.strokeStyle = rgba('#fff4c4', 0.9 * pull + 0.25);
    ctx.lineWidth = 2 + 6 * pull;
    ctx.beginPath();
    ctx.moveTo(stump[0], stump[1] + 4);
    ctx.quadraticCurveTo((stump[0] + tip[0]) / 2, (stump[1] + tip[1]) / 2 + 16 * pull, tip[0], tip[1] + 6);
    ctx.stroke();
  }
  if (tips.length === 2 && k < 0.95) {
    ctx.strokeStyle = rgba('#fff0b8', 0.85 * (1 - k));
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(tips[0][0], tips[0][1] + 6);
    ctx.quadraticCurveTo((tips[0][0] + tips[1][0]) / 2, Math.max(tips[0][1], tips[1][1]) + 24, tips[1][0], tips[1][1] + 6);
    ctx.stroke();
  }
}

/** The stump's raw end: torn dough with cheese hanging off it. */
function stumpEnd(ctx: Ctx, p: P, s: number, t: number): void {
  ctx.fillStyle = '#f0d8a8';
  ctx.beginPath();
  ctx.ellipse(p[0], p[1], 10 * s, 7 * s, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8321a';
  ctx.beginPath();
  ctx.ellipse(p[0], p[1], 6 * s, 4 * s, -0.4, 0, Math.PI * 2);
  ctx.fill();
  const drip = 10 + 8 * Math.sin(t * w(3));
  ctx.strokeStyle = rgba('#f6c84a', 0.9);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(p[0] - 3, p[1] + 3);
  ctx.quadraticCurveTo(p[0] - 5, p[1] + drip * 0.6, p[0] - 2, p[1] + drip);
  ctx.stroke();
}

/** Everything that moves at time t (and, for the still, its parts at their own moments), above the waterline. */
function hydra(ctx: Ctx, t: number, still = false): void {
  ctx.save();
  ctx.translate(BODY.x, WL);
  ctx.scale(HS, HS);
  ctx.translate(-BODY.x, -WL);
  // the far necks first, the stomped one (nearest) last
  for (const i of [2, 1, 3, 4, 0]) {
    const n = NECKS[i];
    const h = headAt(i, t);
    const pts = spine(i, h.p);
    ctx.save();
    if (duckK(i, t) > 0) {
      ctx.beginPath();
      ctx.rect(-40, -40, W + 80, WL + 40);
      ctx.clip();
    }
    neck(ctx, pts, n.w0, n.s);
    collar(ctx, n.base, n.w0);
    const end = pts[pts.length - 1];
    const prev = pts[pts.length - 3];
    const ang = Math.atan2(end[1] - prev[1], end[0] - prev[0]);
    if (i === 0 && h.gone) {
      stumpEnd(ctx, end, n.s, t);
      regrowth(ctx, end, t, ang, n.s);
    } else {
      const tilt = n.face > 0 ? ang * 0.35 : (ang - Math.PI) * 0.35;
      // (squashed under Patty's stomp the instant before it comes away)
      const sq = i === 0 ? Math.max(0, 1 - Math.abs(t - T.hit + 0.02) / 0.06) : 0;
      ctx.save();
      ctx.translate(end[0], end[1]);
      ctx.scale(1 + sq * 0.15, 1 - sq * 0.3);
      ctx.translate(-end[0], -end[1]);
      head(ctx, end[0], end[1], n.face, n.s, h.open, tilt);
      ctx.restore();
    }
    // the smallest neck's bud: a short neck out of its middle, a small slice unfolding on it
    if (i === 4) {
      // (gone again while the neck's under the water, so it rises bare at the loop's start)
      const kb = sstep(T.bud0, T.bud1, t) * (1 - sstep(T.duck1 - 0.05, T.rise, t));
      if (kb > 0) {
        const m = pts[6];
        const snap = Math.max(0, Math.sin(sat((t - T.snap - 0.2) / 0.7) * Math.PI));
        const tip: P = [m[0] + 34 * kb + 10 * snap, m[1] - 30 * kb];
        neck(ctx, [m, [m[0] + 14 * kb, m[1] - 20 * kb], tip], 14 * (0.5 + 0.5 * kb), 0.5);
        head(ctx, tip[0], tip[1], 1, 0.42 * (0.4 + 0.6 * kb), 0.15 + snap, -0.2, sstep(T.bud0 + 0.3, T.bud1, t));
      }
    }
    ctx.restore();
  }
  // the severed head falling into the lake
  const ft = still ? T.hit + 0.32 : t;
  const fu = ft - T.hit;
  if (fu > 0 && fu < SPL + 0.1) {
    const p0 = headAt(0, T.hit).p;
    const x = p0[0] - 34 * fu;
    const y = p0[1] - 60 * fu + 0.5 * 520 * fu * fu;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-40, -40, W + 80, WL + 40);
    ctx.clip();
    head(ctx, x, y, -1, NECKS[0].s, 0.6, -fu * 3.2);
    ctx.restore();
  }
  burst(ctx, still ? T.hit + 0.12 : t);
  ctx.restore();
  // the feet on their rocks (Patty's leap)
  const pt = pattyAt(still ? T.back + 0.12 : t);
  drawFoot(ctx, 'patty', pt.st, pt.key, PATTY.w, pt.p[0], pt.p[1], pt.tilt, pt.sq, pt.p[0] < PATTY.rock[0] + 30 ? PATTY.rock[1] : undefined);
  const to = haroldAt(still ? T.snap + 0.4 : t);
  drawFoot(ctx, 'harold', to.flinch ? STANCES.flinch : STANCES.rest, to.flinch ? 'flinch' : 'rest', HAROLD.w, HAROLD.rock[0] + to.dx, HAROLD.rock[1], to.tilt, 0, HAROLD.rock[1]);
  // the light on all of it: the shaft's warm light down its right side, the lake's teal up from under
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const bg = ctx.createLinearGradient(180, 0, 420, 60);
  bg.addColorStop(0, rgba('#ffd9a0', 0));
  bg.addColorStop(1, rgba('#ffd9a0', 0.22));
  ctx.fillStyle = bg;
  ctx.fillRect(-40, -40, W + 80, WL + 80);
  const ug = ctx.createLinearGradient(0, WL - 60, 0, WL + 4);
  ug.addColorStop(0, rgba('#3ab8b0', 0));
  ug.addColorStop(1, rgba('#3ab8b0', 0.28));
  ctx.fillStyle = ug;
  ctx.fillRect(-40, WL - 60, W + 80, 70);
  ctx.restore();
}

/** Melted cheese pooled where a neck leaves the body, running down it. */
function collar(ctx: Ctx, p: P, w0: number): void {
  if (p[1] >= WL - 2) {
    // out of the lake: the water rising round it in a lit lip, a dark ring under
    ctx.strokeStyle = rgba('#8ae8dc', 0.55);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(p[0], WL, w0 * 0.75, w0 * 0.14, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.strokeStyle = rgba('#02090a', 0.6);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(p[0], WL + 1, w0 * 0.7, w0 * 0.12, 0, Math.PI * 0.05, Math.PI * 0.95);
    ctx.stroke();
    return;
  }
  const g = ctx.createRadialGradient(p[0] + 3, p[1] - 3, 0, p[0], p[1], w0 * 0.75);
  g.addColorStop(0, '#ffe08a');
  g.addColorStop(0.5, '#e8a838');
  g.addColorStop(1, '#a8661a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(p[0], p[1] + 2, w0 * 0.6, w0 * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const dx of [-0.45, 0.1, 0.5]) {
    ctx.beginPath();
    ctx.ellipse(p[0] + dx * w0, p[1] + 6 + Math.abs(dx) * 4, w0 * 0.08, w0 * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = rgba('#ffffff', 0.5);
  ctx.beginPath();
  ctx.ellipse(p[0] + w0 * 0.15, p[1] - 1, w0 * 0.22, w0 * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** The stomp's burst: crumbs of crust, sauce and cheese thrown off the head as it comes away. */
const BURST = Array.from({ length: 18 }, (_, i) => {
  const r = rng(700 + i);
  return { a: -Math.PI * (0.15 + r() * 0.85), v: 60 + r() * 110, s: 1.6 + r() * 2.4, col: ['#c8321a', '#f6c84a', '#d8964a', '#fff0c0'][i % 4] };
});
function burst(ctx: Ctx, t: number): void {
  const u = t - T.hit;
  if (u <= 0 || u > 0.7) return;
  const [x0, y0] = headAt(0, T.hit).p;
  for (const b of BURST) {
    const x = x0 + Math.cos(b.a) * b.v * u;
    const y = y0 - 6 + Math.sin(b.a) * b.v * u + 0.5 * 420 * u * u;
    ctx.fillStyle = rgba(b.col, 1 - u / 0.7);
    ctx.beginPath();
    ctx.ellipse(x, y, b.s, b.s * 0.75, b.a, 0, Math.PI * 2);
    ctx.fill();
  }
  // the flash of the stomp on the crown of the head
  if (u < 0.12) glowFast(ctx, x0, y0 - 10, 34, '#fff2c8', 0.6 * (1 - u / 0.12));
}

/** The splashes (the head landing, the necks ducking and rising): rings on the water and drops thrown up. */
function splashes(ctx: Ctx, t: number): void {
  const at: [number, number, number][] = [
    [toS([headAt(0, T.hit).p[0] - 30 * SPL, WL])[0], T.hit + SPL, 1],
    [toS(NECKS[0].base)[0] - 24, T.duck0 + 0.45, 0.8],
    [toS(NECKS[4].base)[0] + 48, T.duck0 + 0.6, 0.6],
    [toS(NECKS[0].base)[0] - 12, T.rise + 0.05, 0.7],
  ];
  for (const [x, t0, s] of at) {
    // (round the loop: a splash late in it plays out at its start)
    const u = (((t - t0) % LOOP) + LOOP) % LOOP;
    if (u > 1.4) continue;
    const k = u / 1.4;
    for (let j = 0; j < 3; j++) {
      const rr = (8 + 70 * (1 - (1 - k) ** 2)) * s * (1 - j * 0.25);
      ctx.strokeStyle = rgba('#bfeee8', 0.45 * (1 - k) * (1 - j * 0.3));
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(x, WL + 2, rr, rr * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // drops: thrown up and falling back
    if (u < 0.8) {
      for (let d = 0; d < 9; d++) {
        const a = -Math.PI / 2 + (d - 4) * 0.28;
        const v = 120 + (d % 3) * 40;
        const dx = Math.cos(a) * v * u * 0.5;
        const dy = Math.sin(a) * v * u + 0.5 * 600 * u * u;
        if (dy > 0) continue;
        ctx.fillStyle = rgba('#e0fff8', 0.8 * (1 - u / 0.8));
        ctx.beginPath();
        ctx.ellipse(x + dx * s, WL + dy * s, 1.8, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

// ——— the cave ———

/** The glow-worms: specks over the roof, threads hanging from it beaded with light. */
const WORMS = (() => {
  const r = rng(5);
  return Array.from({ length: 22 }, () => ({ x: r() * W, y: 2 + r() ** 2 * 30, len: 8 + r() * 34, ph: r() * 6 }));
})();
function cave(ctx: Ctx, r: () => number): void {
  // the back wall and the roof: wet dark rock, teal where the worms light it, warm where the shaft does
  surface(ctx, r, { x: 0, y: 0, w: W, h: SHORE + 10 }, '#0c1c22', { vary: 0.5, cells: 6, mottle: 0.5, strokes: 0.2, grain: 0.3, seed: 3 });
  const g = ctx.createLinearGradient(0, 0, 0, SHORE);
  g.addColorStop(0, rgba('#0a3a40', 0.6));
  g.addColorStop(0.5, rgba('#06161a', 0.2));
  g.addColorStop(1, rgba('#020a0c', 0.5));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, SHORE + 10);
  lay(ctx, noiseMask(7, 13, { cover: 0.45, soft: 0.35, col: '#1e3a40' }), { x: 0, y: 40, w: W, h: SHORE - 40 }, 0.5);
  // the hole in the roof at the top right, the evening sky in it
  const hg = ctx.createRadialGradient(470, 8, 0, 470, 8, 60);
  hg.addColorStop(0, '#fff0c8');
  hg.addColorStop(0.35, '#ffc070');
  hg.addColorStop(1, rgba('#ff9040', 0));
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.ellipse(470, 4, 40, 14, -0.1, 0, Math.PI * 2);
  ctx.fill();
  // stalactites hanging from the roof, lit on their right, dripping
  for (let i = 0; i < 16; i++) {
    const x = r() * W;
    const len = 20 + r() * 70;
    const wd = 6 + r() * 12;
    const sg = ctx.createLinearGradient(x - wd, 0, x + wd, 0);
    sg.addColorStop(0, '#081418');
    sg.addColorStop(0.7, '#1e3a3e');
    sg.addColorStop(1, '#3a6a64');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(x - wd, -2);
    ctx.quadraticCurveTo(x - wd * 0.3, len * 0.6, x, len);
    ctx.quadraticCurveTo(x + wd * 0.4, len * 0.5, x + wd, -2);
    ctx.closePath();
    ctx.fill();
  }
  // the worms: a sky of teal specks on the roof (glowing), thick at the top
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 900; i++) {
    const y = r() ** 2.2 * 170;
    const x = r() * W;
    const s = 0.5 + r() * 1.1;
    ctx.fillStyle = rgba(mix('#5ae8d8', '#b8fff0', r()), 0.35 + r() * 0.5);
    ctx.fillRect(x, y, s, s);
  }
  for (let i = 0; i < 60; i++) glowAt(ctx, r() * W, r() ** 2 * 100, 20 + r() * 30, '#2ab8b0', 0.12, 1);
  // their threads: silk beaded with drops of light
  for (const wm of WORMS) {
    ctx.strokeStyle = rgba('#7ae8dc', 0.18);
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(wm.x, wm.y);
    ctx.lineTo(wm.x + 1, wm.y + wm.len);
    ctx.stroke();
    for (let k = 5; k < wm.len; k += 7 + (k % 4)) {
      glowAt(ctx, wm.x + k / wm.len, wm.y + k, 3.2, '#7ae8dc', 0.35);
      ctx.fillStyle = rgba('#d8fff8', 0.85 - (k / wm.len) * 0.4);
      ctx.beginPath();
      ctx.arc(wm.x + k / wm.len, wm.y + k, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  // the far shore: a low shelf of rock along the back of the lake, its edge wet and lit
  crag(ctx, r, [
    [-10, SHORE + 8],
    [-10, SHORE - 18],
    [60, SHORE - 26],
    [130, SHORE - 12],
    [210, SHORE - 20],
    [280, SHORE - 8],
    [380, SHORE - 22],
    [470, SHORE - 14],
    [570, SHORE - 28],
    [570, SHORE + 8],
  ], { col: '#2a3e40', light: [0.7, -0.7], lightCol: '#ffd9a0', wet: 0.6, facet: 14 });
}

/** The shaft of evening light from the hole down onto the hydra (added light: it stays in the base). */
function light(ctx: Ctx, r: () => number): void {
  shaft(ctx, r, [440, 0, 500, 0], [170, WL - 10, 360, WL - 10], '#ffd9a0', 0.26, { motes: 30, streaks: 7 });
  glowAt(ctx, 310, 200, 160, '#ffc888', 0.16, 0.8);
}

/** The hydra's body: a great pie's back rising out of the lake, its crust round its waterline (pixel by pixel). */
function body(ctx: Ctx): void {
  const env = skyEnv('#2a6a70', '#5ab0a8', '#0a1a1c', '#ffd9a0', 0.5);
  vinyl(ctx, { x: BODY.x - BODY.rx - 4, y: WL - BODY.ry - 4, w: BODY.rx * 2 + 8, h: BODY.ry + 8 }, (x, y) => {
    const u = (x - BODY.x) / BODY.rx;
    const v = (WL - y) / BODY.ry;
    const q = u * u + v * v;
    if (q > 1 || y > WL + 1) return null;
    const hh = Math.sqrt(1 - q) * BODY.ry;
    // the crust's rim: a fat ring near its edge; cheese and toppings over the middle
    const rimK = sat((Math.sqrt(q) - 0.8) / 0.2);
    const b = vnoise(x / 7, y / 7, 21);
    let col: RGB = [246 - b * 40, 192 - b * 50, 78 - b * 30];
    let h = hh;
    if (rimK > 0) {
      col = [214 - b * 50, 140 - b * 44, 60 - b * 20];
      h += Math.sin(rimK * Math.PI) * 8;
    } else {
      // pepperoni across its back (rounds, cupped, charred at the rim), a few leaves of basil
      for (const [px, py, pr] of BODY_PEP) {
        const dd = Math.hypot(x - px, (y - py) * 1.5);
        if (dd < pr) {
          const k = dd / pr;
          col = k > 0.85 ? [100, 18, 10] : [196 - k * 40, 48 + (1 - k) * 16, 30];
          h += 2.5 + (k > 0.7 ? 1.5 : 0);
        }
      }
      if (vnoise(x / 7, y / 5, 41) > 0.84) col = [44, 84, 34];
    }
    return { a: sat((1 - Math.sqrt(q)) * BODY.rx + 0.5) * sat(WL - y + 1), col, h, ao: 1 - 0.4 * sat(1 - v * 4) };
  }, { light: KEY, lightCol: KEY_COL, lightA: 0.95, ambient: AMB, ambientA: 0.5, env, gloss: 0.3, shine: 24, specA: 0.5, rim: [-0.6, -0.3, -0.6], rimCol: '#7ad8d0', rimA: 0.6 });
}

/** The two rocks the feet stand on, wet, half in the water. */
function rocks(ctx: Ctx, r: () => number): void {
  const rock = (cx: number, top: number, wd: number) =>
    crag(ctx, r, [
      [cx - wd * 0.62, WL + 6],
      [cx - wd * 0.55, top + 10],
      [cx - wd * 0.2, top],
      [cx + wd * 0.25, top + 2],
      [cx + wd * 0.58, top + 12],
      [cx + wd * 0.66, WL + 6],
    ], { col: '#34484a', light: [0.7, -0.7], lightCol: '#ffd9a0', wet: 0.8, facet: 10 });
  rock(PATTY.rock[0], PATTY.rock[1] - 2, 84);
  rock(HAROLD.rock[0], HAROLD.rock[1] - 2, 80);
}

/** The lake: black water, the cave reflected in it (rippled), darkening towards us; glints of the worms. */
function lake(ctx: Ctx, upper: HTMLCanvasElement): void {
  const g = ctx.createLinearGradient(0, SHORE, 0, H);
  g.addColorStop(0, '#0a2a2e');
  g.addColorStop(1, '#020a0c');
  ctx.fillStyle = g;
  ctx.fillRect(0, SHORE, W, H - SHORE);
  reflect(ctx, upper, { x: 0, y: 0, w: W, h: WL }, WL, { a: 0.3, row: 2, wobble: (y) => Math.sin(y * 0.45) * (0.8 + (y - WL) * 0.03) + Math.sin(y * 0.13 + 2) * (y - WL) * 0.02, clip: { x: 0, y: WL, w: W, h: H - WL } });
  // the water's own sheen and a few long glints, darker near us
  const dg = ctx.createLinearGradient(0, WL, 0, H);
  dg.addColorStop(0, rgba('#0a2a30', 0));
  dg.addColorStop(0.35, rgba('#04141a', 0.25));
  dg.addColorStop(1, rgba('#020608', 0.6));
  ctx.fillStyle = dg;
  ctx.fillRect(0, WL, W, H - WL);
  // the glow-worms in the water: their specks, bigger and softer nearer us, and the hydra's warm belly under it
  const r = rng(91);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, BODY.x, WL + 30, 150, '#ffb870', 0.12, 0.35);
  for (let i = 0; i < 260; i++) {
    const y = WL + 4 + r() ** 0.8 * (H - WL - 8);
    const x = r() * W;
    const k = (y - WL) / (H - WL);
    ctx.fillStyle = rgba('#7ae8dc', (0.12 + r() * 0.3) * (1 - k * 0.6));
    ctx.beginPath();
    ctx.ellipse(x, y, 0.6 + k * 2.2, 0.4 + k * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  for (let i = 0; i < 26; i++) {
    const y = WL + 6 + (i * 37) % (H - WL - 20);
    const x = (i * 211) % W;
    ctx.fillStyle = rgba('#7ae8dc', 0.08);
    ctx.fillRect(x, y, 30 + (i % 5) * 12, 0.8);
  }
}

const upperC = C.slot<HTMLCanvasElement>();
/** The cave over the water, painted once on a canvas of its own (for the lake's reflection; let go once painted). */
function upperImg(): HTMLCanvasElement {
  if (upperC.v) return upperC.v;
  const [c, x] = makeCanvas(W, WL);
  cave(x, rng(31));
  light(x, rng(32));
  scaled(x, () => body(x));
  rocks(x, rng(33));
  upperC.v = c;
  return c;
}

/** The live parts, drawn on a canvas of their own and laid in, and upside down in the lake. */
function layIn(ctx: Ctx, hy: HTMLCanvasElement, px: number): void {
  const hh = WL + 14;
  ctx.drawImage(hy, 0, 0, hy.width, hy.height, -20, -40, W + 40, hh + 40);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, WL, W, H - WL);
  ctx.clip();
  ctx.globalAlpha = 0.22;
  ctx.translate(0, WL * 2);
  ctx.scale(1, -1);
  // (only the rows the lake shows: from the waterline up as far as the lake goes down, H − WL; the canvas's top rows,
  // above the card, would land below it)
  const up = Math.min(WL, H - WL);
  ctx.drawImage(hy, 0, (40 + WL - up) * px, hy.width, up * px, -20, WL - up, W + 40, up);
  ctx.restore();
  // the lake's ripples breaking the reflection into bands
  ctx.drawImage(ripples(), 0, WL, W, H - WL);
}

const rippleC = C.slot<HTMLCanvasElement>();
/** Dark ripple lines across the water, closer together far off (painted once). */
function ripples(): HTMLCanvasElement {
  if (rippleC.v) return rippleC.v;
  // (at half a texel a unit: soft lines drawn stretched, a quarter of the memory)
  const [c, x] = makeCanvas(W / 2, (H - WL) / 2);
  x.scale(0.5, 0.5);
  const r = rng(61);
  for (let y = 2; y < H - WL; y += 2 + y * 0.035) {
    for (let k = 0; k < 6; k++) {
      const x0 = r() * W;
      const len = 40 + r() * 160;
      x.strokeStyle = rgba('#03161a', 0.35 + r() * 0.25);
      x.lineWidth = 0.8 + y * 0.012;
      x.beginPath();
      x.moveTo(x0, y + r() * 2);
      x.quadraticCurveTo(x0 + len / 2, y + 1.5, x0 + len, y + r() * 2);
      x.stroke();
    }
  }
  rippleC.v = c;
  return c;
}

export const ENDLESS_FEAST_CARD: CardSceneSpec = {
  id: 'feast',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 250, y: 190, r: 110 },
  // (5.25: its live code's jaws, neck crust, feet and ripples, 1.6 MB, counted since run 10)
  budget: 5.25 * 1048576,
  layers: [
    { id: 'cave', depth: 1, box: { x: 0, y: 0, w: W, h: SHORE + 12 }, draw: (ctx, r) => cave(ctx, r) },
    { id: 'light', depth: 0.8, box: { x: 0, y: 0, w: W, h: WL }, draw: (ctx, r) => light(ctx, r) },
    {
      id: 'lake',
      depth: 0.6,
      box: { x: 0, y: SHORE - 2, w: W, h: H - SHORE + 2 },
      draw: (ctx) => {
        lake(ctx, upperImg());
        upperC.v = null;
      },
    },
    {
      id: 'body',
      depth: 0.45,
      box: { x: 0, y: SHORE - 40, w: W, h: WL - SHORE + 50 },
      draw: (ctx, r) => {
        scaled(ctx, () => body(ctx));
        rocks(ctx, r);
      },
    },
    {
      // the regrowth, for the still (the live drawing replaces it)
      id: 'moment', stillOnly: true,
      depth: 0.4,
      motion: 'sprite',
      box: { x: 0, y: 0, w: W, h: H },
      draw: (ctx) => {
        const m = ctx.getTransform();
        const px = Math.hypot(m.a, m.b) || 1;
        const [c, x] = makeCanvas(Math.ceil((W + 40) * px), Math.ceil((WL + 54) * px));
        x.setTransform(px, 0, 0, px, 20 * px, 40 * px);
        hydra(x, T.grow1 - 0.15, true);
        splashes(x, T.hit + SPL + 0.25);
        layIn(ctx, c, px);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#a8e0d8', 0.04, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.5, '#020808', 0.45),
};

registerCardScene(ENDLESS_FEAST_CARD, (k) => {
  const still = k.sprite('moment');
  still.visible = k.calm;
  let hy: [HTMLCanvasElement, Ctx] | null = null;
  let t = 0;
  return {
    loop: LOOP,
    // (what it paints for itself, a slice at a time in idle moments before it first moves: src/ui/cardArt.ts)
    *prepare() {
      neckTex();
      yield;
      for (const f of [1, -1] as const)
        for (const u of [true, false]) {
          jaw(f, u);
          yield;
        }
      ripples();
      yield;
      // (the feet at the stances the story uses)
      for (const [st, key] of [
        [STANCES.rest, 'rest'],
        [STANCES.poised, 'poised'],
        [STANCES.stomp, 'stomp'],
        [STANCES.flinch, 'flinch'],
      ] as const) {
        footImg('patty', st, key, PATTY.w);
        yield;
      }
      footImg('harold', STANCES.rest, 'rest', HAROLD.w);
      yield;
      footImg('harold', STANCES.flinch, 'flinch', HAROLD.w);
    },
    update(_dt, time) {
      still.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      const m = ctx.getTransform();
      // (no finer than a texel a unit: the live hydra is laid in twice, itself and the rows of its reflection the lake
      // shows)
      const px = Math.min(1, Math.hypot(m.a, m.b) || 1);
      const cw = Math.ceil((W + 40) * px);
      const ch = Math.ceil((WL + 54) * px);
      if (!hy || hy[0].width !== cw || hy[0].height !== ch) hy = makeCanvas(cw, ch);
      const [c, x] = hy;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, cw, ch);
      x.setTransform(px, 0, 0, px, 20 * px, 40 * px);
      hydra(x, t);
      splashes(x, t);
      // the glow-worms' threads twinkling
      ctx.save();
      ctx.translate(...k.shift(0.95));
      ctx.globalCompositeOperation = 'lighter';
      WORMS.forEach((wm, i) => {
        const a = Math.max(0, Math.sin(t * w(1.2 + (i % 4) * 0.4) + wm.ph));
        if (a > 0.3) glowFast(ctx, wm.x, wm.y + wm.len * 0.6, 6, '#7ae8dc', 0.25 * a);
      });
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.42));
      layIn(ctx, c, px);
      ctx.restore();
    },
  };
});
