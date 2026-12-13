// Second Opinion's card (Epic: a window, always moving): the staircase (the Epic gate, RR1). The grand stair of an
// opera house, from its foot: a flight of white marble climbing away from us under a blue runner held by brass rods,
// gilt balustrades on marble balusters running up both sides from their newel lamps, columns and the gilt fronts of
// the boxes beyond, a crystal chandelier blazing over the flight and, at the top, an arch hung with blue velvet onto
// the warm auditorium. A giant die sits on the top landing showing a 6; it teeters, tumbles down the flight towards
// us step by step, and lands at the foot with a thud showing a 1. Barefoot Bob's foot, standing at the foot of the
// stair, toes to us, taps its toes, winds up and kicks it: the die bounds back up the stairs and comes to rest on the
// landing with its 6 to us again, in a flash of gold. A second opinion.
//
// Far to near: the foyer (the arch and the auditorium beyond, the landing, the columns and boxes, the ceiling, the
// chandelier, the flight of stairs with its runner, the balustrades, the newel lamps, the floor at the foot): painted
// once. Live: the chandelier's crystals and the lamps, motes, the die (modelled as a cube each frame: its faces lit
// by the chandelier, its pips, its shadow on the steps), the foot, the thud, the kick, the gold.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { glowFast, solid } from '../../art/scene/kit';
import { marbleVeins } from '../../art/scene/materials';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { pose } from '../../art/style/kit';
import type { R } from '../../art/scene/kit';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('reroll');

const W = 560;
const H = 300;
const LOOP = 7;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
/** Whole cycles a loop, as cycles a second: for 0..1 phases that wrap at the loop. */
const cyc = (rate: number) => Math.max(1, Math.round(rate * LOOP)) / LOOP;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#1e140e';

// ——— the camera and the stair (metres; the camera at the foot, its eye EYE up, looking along +Z) ———

const EYE = 1.6;
const F = 300;
const HZ = 150;
const CX = 280;
const px = (X: number, Y: number, Z: number): [number, number] => [CX + (F * X) / Z, HZ - (F * (Y - EYE)) / Z];

/** The flight: N steps, each RISE high and RUN deep, from ZS; HALF its half-width; the landing at its top. */
const N = 16;
const RISE = 0.17;
const RUN = 0.32;
const ZS = 4.2;
const HALF = 1.8;
const ZTOP = ZS + N * RUN;
const YTOP = N * RISE;
const ZBACK = 13;
/** The runner's half-width. */
const RUNNER = 0.72;
/** The floor (or step) height at depth Z. */
const floorAt = (Z: number) => (Z < ZS ? 0 : Z >= ZTOP ? YTOP : (Math.floor((Z - ZS) / RUN) + 1) * RISE);

// ——— the beats ———

/** The die: its half-size, where it sits at the top and at the foot. */
const DIE = 0.56;
const TOP = { X: -0.12, Z: ZS + 4.5 * RUN };
const FOOT = { X: -0.3, Z: 3.95 };
/** The foot: where its sole stands, its width. */
const BOB = { X: 1.5, Z: 3.8, w: 92 };
/** The timeline: on the landing till FALL, tumbling down till LAND, at the foot; the kick at KICK; back up till HOME. */
const FALL = 0.6;
const LAND = 2.1;
const KICK = 3.7;
const HOME = 5.2;
/** The landing points of the hops down (Z), top to foot; up is the same path backwards. */
const HOPS = [TOP.Z, ZS + 2.5 * RUN, ZS + 0.5 * RUN, FOOT.Z];
/** The still: the kick, the die showing its 1. */
const STILL_T = KICK + 0.03;

const easeIn = (u: number) => u * u;

/** Where the die is along its path (0 the top … 1 the foot) as hops: the hop's index and its progress. */
function pathAt(s: number): { X: number; Z: number; Y: number } {
  const n = HOPS.length - 1;
  const f = sat(s) * n;
  const i = Math.min(n - 1, Math.floor(f));
  const u = f - i;
  const Z = lerp(HOPS[i], HOPS[i + 1], u);
  const X = lerp(TOP.X, FOOT.X, sat(s));
  const y0 = floorAt(HOPS[i] - 0.01);
  const y1 = floorAt(HOPS[i + 1] - 0.01);
  const arc = Math.sin(Math.PI * u) * (0.35 + 0.15 * (1 - i / n));
  return { X, Z, Y: lerp(y0, y1, u) + arc };
}

interface DieState {
  X: number;
  Y: number;
  Z: number;
  /** Its roll about the X axis (a quarter turn a face), its yaw, a wobble about Z. */
  roll: number;
  yaw: number;
  wob: number;
  /** The gold flash on its 6 (0…1). */
  gold: number;
}

/** The roll: 0 shows the 6 to us, 3π the 1 (six quarter turns down, six back up). */
function dieAt(t: number): DieState {
  const yaw = 0.42;
  if (t < FALL) {
    // on the landing, gleaming, then teetering at the edge
    const k = sat((t - FALL + 0.45) / 0.45);
    const p = pathAt(0);
    return { ...p, Y: p.Y, roll: -Math.sin(k * Math.PI * 2) * 0.1 * k, yaw, wob: 0, gold: Math.max(0, 1 - (t + LOOP - HOME) / 2) };
  }
  if (t < LAND) {
    const u = (t - FALL) / (LAND - FALL);
    const s = easeIn(u) * 0.55 + u * 0.45;
    const p = pathAt(s);
    return { ...p, roll: s * 3 * Math.PI, yaw, wob: Math.sin(s * 9) * 0.12 * (1 - s), gold: 0 };
  }
  if (t < KICK) {
    // landed: rocking to rest on its 1
    const k = t - LAND;
    const rock = Math.exp(-k * 6) * Math.sin(k * 26) * 0.16;
    const p = pathAt(1);
    return { ...p, roll: 3 * Math.PI + rock, yaw, wob: 0, gold: 0 };
  }
  if (t < HOME) {
    // kicked: bounding back up the flight, rolling back, slowing near the top
    const u = (t - KICK) / (HOME - KICK);
    const s = 1 - (1 - (1 - u) * (1 - u)) * 1;
    const p = pathAt(s);
    return { ...p, X: p.X + Math.sin(u * Math.PI) * 0.1, roll: s * 3 * Math.PI, yaw, wob: -Math.sin(u * 8) * 0.14 * (1 - u), gold: 0 };
  }
  // home on the landing, rocking to rest, its 6 flashing gold
  const k = t - HOME;
  const rock = Math.exp(-k * 7) * Math.sin(k * 24) * 0.14;
  const p = pathAt(0);
  return { ...p, roll: rock, yaw, wob: 0, gold: k < 2 ? 1 - k / 2 : 0 };
}

/** The foot: idle, taps its toes twice, winds up, kicks, settles. */
function footAt(t: number): { tilt: number; sx: number; sy: number; lift: number; dx: number; kick: boolean } {
  const idle = Math.sin(t * w(TAU * 0.5)) * 0.015;
  const k = t - (LAND + 0.45);
  if (k >= 0 && k < 0.7) {
    // two impatient taps
    const tap = Math.max(0, Math.sin(((k % 0.35) / 0.35) * Math.PI));
    return { tilt: idle - tap * 0.04, sx: 1, sy: 1 - tap * 0.03, lift: tap * 14, dx: 0, kick: false };
  }
  const kk = t - KICK;
  if (kk >= -0.4 && kk < 0) {
    // the wind-up: drawn back and up
    const u = (kk + 0.4) / 0.4;
    const e = Math.sin((u * Math.PI) / 2);
    return { tilt: idle + e * 0.16, sx: 1, sy: 1, lift: e * 26, dx: e * 14, kick: false };
  }
  if (kk >= 0 && kk < 0.7) {
    // the kick: swung in hard to the die, held a beat, then back to rest
    const sq = kk < 0.12 ? Math.sin((kk / 0.12) * Math.PI) : 0;
    if (kk < 0.06) {
      // swung straight on from the top of the wind-up, no dip back to rest between
      const u = kk / 0.06;
      return { tilt: idle + 0.16 - u * 0.36, sx: 1 + sq * 0.08, sy: 1 - sq * 0.06, lift: 26 - u * 4, dx: 14 - u * 72, kick: true };
    }
    const e = sat(kk < 0.2 ? 1 : 1 - (kk - 0.2) / 0.5);
    return { tilt: idle - e * 0.2, sx: 1 + sq * 0.08, sy: 1 - sq * 0.06, lift: e * 22, dx: -e * 58, kick: kk < 0.3 };
  }
  return { tilt: idle, sx: 1, sy: 1, lift: 0, dx: 0, kick: false };
}

// ——— the foyer ———

/** A quad through four world points. */
function quad(ctx: Ctx, pts: [number, number, number][]): void {
  ctx.beginPath();
  for (const [i, [X, Y, Z]] of pts.entries()) {
    const [x, y] = px(X, Y, Z);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** The far end: the back wall in cream marble, the arch onto the auditorium (its warm glow, a sweep of boxes, blue
 *  velvet drapes tied back), the landing's floor, the ceiling's gilt coffers. */
function farEnd(ctx: Ctx): void {
  // the ceiling and the upper walls: a warm cream gloom, gilt coffers in perspective
  const cg = ctx.createLinearGradient(0, 0, 0, 120);
  cg.addColorStop(0, '#3a2a20');
  cg.addColorStop(1, '#7a6048');
  ctx.fillStyle = cg;
  ctx.fillRect(0, 0, W, H);
  for (let k = 0; k < 6; k++) {
    const Z = 5 + k * 1.6;
    const [, y] = px(0, 5.6, Z);
    ctx.strokeStyle = rgba('#e8c060', 0.5 - k * 0.06);
    ctx.lineWidth = 2.4 - k * 0.3;
    ctx.beginPath();
    ctx.moveTo(px(-4, 5.6, Z)[0], y);
    ctx.lineTo(px(4, 5.6, Z)[0], y);
    ctx.stroke();
  }
  for (const X of [-2.4, -0.8, 0.8, 2.4]) {
    const [x0, y0] = px(X, 5.6, 4);
    const [x1, y1] = px(X, 5.6, ZBACK);
    ctx.strokeStyle = rgba('#e8c060', 0.35);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  // the back wall
  const [bx0, by0] = px(-4, 5.6, ZBACK);
  const [bx1, by1] = px(4, YTOP, ZBACK);
  const wg = ctx.createLinearGradient(0, by0, 0, by1);
  wg.addColorStop(0, '#8a7058');
  wg.addColorStop(1, '#d8c4a4');
  ctx.fillStyle = wg;
  ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
  // the arch: the auditorium beyond, warm and deep (the far boxes' gilt curves, the red-gold glow of the house)
  const [ax0, ay1] = px(-1.25, YTOP, ZBACK);
  const [ax1] = px(1.25, YTOP, ZBACK);
  const [, ayS] = px(0, YTOP + 2.3, ZBACK);
  const r = (ax1 - ax0) / 2;
  const arch = (p: Ctx) => {
    p.moveTo(ax0, ay1);
    p.lineTo(ax0, ayS);
    p.arc(ax0 + r, ayS, r, Math.PI, 0);
    p.lineTo(ax1, ay1);
    p.closePath();
  };
  ctx.save();
  ctx.beginPath();
  arch(ctx);
  ctx.clip();
  const hg = ctx.createRadialGradient(CX, ay1 - 10, 4, CX, ay1 - 10, 90);
  hg.addColorStop(0, '#ffd890');
  hg.addColorStop(0.5, '#c8783a');
  hg.addColorStop(1, '#4a2018');
  ctx.fillStyle = hg;
  ctx.fillRect(ax0, ayS - r, ax1 - ax0, ay1 - ayS + r);
  for (let k = 0; k < 3; k++) {
    ctx.strokeStyle = rgba('#ffe0a0', 0.6);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(CX, ay1 - 6 - k * 10, r * (1.2 - k * 0.1), 6, 0, Math.PI, TAU);
    ctx.stroke();
    for (let q = 0; q < 9; q++) {
      ctx.fillStyle = rgba('#ffe8b0', 0.8);
      ctx.fillRect(CX - r + q * ((r * 2) / 8) - 1, ay1 - 8 - k * 10, 2, 2);
    }
  }
  ctx.restore();
  // the drapes: blue velvet tied back to each side of the arch, gold tassels
  for (const sd of [-1, 1]) {
    const xo = sd < 0 ? ax0 : ax1;
    const dr = (p: Ctx) => {
      p.moveTo(xo - sd * 6, ayS - r - 4);
      p.quadraticCurveTo(xo + sd * 24, ayS + 6, xo + sd * 6, ay1 - 18);
      p.quadraticCurveTo(xo - sd * 2, ay1 - 6, xo - sd * 10, ay1);
      p.lineTo(xo - sd * 16, ay1);
      p.lineTo(xo - sd * 16, ayS - r - 4);
      p.closePath();
    };
    solid(ctx, dr, { x: Math.min(xo - sd * 16, xo + sd * 24), y: ayS - r - 4, w: 40, h: ay1 - ayS + r + 4 }, 'plush', '#20307a', { line: 1, ink: INK });
    ctx.strokeStyle = rgba('#7a90e0', 0.45);
    ctx.lineWidth = 1;
    for (let q = 0; q < 3; q++) {
      ctx.beginPath();
      ctx.moveTo(xo - sd * (2 + q * 4), ayS - r);
      ctx.quadraticCurveTo(xo + sd * (16 - q * 4), ayS + 6, xo + sd * (2 - q * 3), ay1 - 18);
      ctx.stroke();
    }
    glowFast(ctx, xo + sd * 6, ay1 - 18, 4, '#ffd060', 0.9);
  }
  // the arch's gilt frame
  ctx.strokeStyle = '#c89a3a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ax0 - 3, ay1);
  ctx.lineTo(ax0 - 3, ayS);
  ctx.arc(ax0 + r, ayS, r + 3, Math.PI, 0);
  ctx.lineTo(ax1 + 3, ay1);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff0b0', 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ax0 + r, ayS, r + 3.5, Math.PI * 1.05, Math.PI * 1.6);
  ctx.stroke();
  // the landing's floor: cream marble catching the house's glow
  const lg = ctx.createLinearGradient(0, ay1, 0, px(0, YTOP, ZTOP)[1]);
  lg.addColorStop(0, '#c8a880');
  lg.addColorStop(1, '#e8d4b4');
  ctx.fillStyle = lg;
  quad(ctx, [
    [-4, YTOP, ZBACK],
    [4, YTOP, ZBACK],
    [4, YTOP, ZTOP],
    [-4, YTOP, ZTOP],
  ]);
  ctx.fill();
  ctx.fillStyle = rgba('#ffc870', 0.35);
  ctx.beginPath();
  ctx.ellipse(CX, ay1 + 4, r * 1.3, 4, 0, 0, TAU);
  ctx.fill();
}

/** The sides beyond the balustrades: the foyer's columns in marble with gilt capitals, the gilt fronts of the boxes
 *  between them hung with blue, sconces lit; the floor at the stair's foot. */
function sides(ctx: Ctx, r: R): void {
  for (const sd of [-1, 1]) {
    // the side wall, running back
    const wall: [number, number, number][] = [
      [sd * 3.4, 0, 2.6],
      [sd * 3.4, 0, ZBACK],
      [sd * 3.4, 5.6, ZBACK],
      [sd * 3.4, 5.6, 2.6],
    ];
    const g = ctx.createLinearGradient(sd < 0 ? 0 : W, 0, CX + sd * 60, 0);
    g.addColorStop(0, '#9a8068');
    g.addColorStop(1, '#c8b090');
    ctx.fillStyle = g;
    quad(ctx, wall);
    ctx.fill();
    // the boxes: gilt-fronted balconies, a band of blue velvet over each, a glow inside
    for (const Z of [5.2, 7.4, 9.6]) {
      const yb = 3.1;
      const f: [number, number, number][] = [
        [sd * 3.4, yb, Z - 0.8],
        [sd * 3.4, yb, Z + 0.8],
        [sd * 3.4, yb + 0.6, Z + 0.8],
        [sd * 3.4, yb + 0.6, Z - 0.8],
      ];
      ctx.fillStyle = '#3a2418';
      quad(ctx, [
        [sd * 3.4, yb + 0.6, Z - 0.8],
        [sd * 3.4, yb + 0.6, Z + 0.8],
        [sd * 3.4, yb + 1.9, Z + 0.8],
        [sd * 3.4, yb + 1.9, Z - 0.8],
      ]);
      ctx.fill();
      const [gx, gy] = px(sd * 3.4, yb + 1.1, Z);
      glowFast(ctx, gx, gy, 18 * (5 / Z), '#ffb060', 0.5);
      ctx.fillStyle = '#20307a';
      quad(ctx, [
        [sd * 3.4, yb + 1.6, Z - 0.8],
        [sd * 3.4, yb + 1.6, Z + 0.8],
        [sd * 3.4, yb + 1.9, Z + 0.8],
        [sd * 3.4, yb + 1.9, Z - 0.8],
      ]);
      ctx.fill();
      const bg = ctx.createLinearGradient(0, px(0, yb + 0.6, Z)[1], 0, px(0, yb, Z)[1]);
      bg.addColorStop(0, '#f0c860');
      bg.addColorStop(1, '#8a5a1a');
      ctx.fillStyle = bg;
      quad(ctx, f);
      ctx.fill();
      ctx.strokeStyle = rgba('#fff0b0', 0.6);
      ctx.lineWidth = 1;
      const [lx0, ly0] = px(sd * 3.4, yb + 0.6, Z - 0.8);
      const [lx1, ly1] = px(sd * 3.4, yb + 0.6, Z + 0.8);
      ctx.beginPath();
      ctx.moveTo(lx0, ly0);
      ctx.lineTo(lx1, ly1);
      ctx.stroke();
    }
    // the columns: marble shafts, gilt capitals and bases, lit on the side towards the chandelier
    for (const Z of [4.1, 6.3, 8.5, 10.7]) {
      const [x0, yb] = px(sd * 3.3, 0, Z);
      const [, yt] = px(sd * 3.3, 4.6, Z);
      const cw = (0.32 * F) / Z;
      const xs = x0 - cw / 2;
      const col = (p: Ctx) => p.rect(xs, yt, cw, yb - yt);
      solid(ctx, col, { x: xs, y: yt, w: cw, h: yb - yt }, 'stone', '#e8dcc8', { line: 1, ink: INK });
      ctx.fillStyle = rgba('#fff4e0', 0.45);
      ctx.fillRect(sd < 0 ? xs + cw * 0.62 : xs + cw * 0.12, yt, cw * 0.18, yb - yt);
      // fluting
      ctx.strokeStyle = rgba('#8a7a60', 0.3);
      ctx.lineWidth = 0.7;
      for (let q = 1; q < 4; q++) {
        ctx.beginPath();
        ctx.moveTo(xs + (cw * q) / 4, yt);
        ctx.lineTo(xs + (cw * q) / 4, yb);
        ctx.stroke();
      }
      solid(ctx, (p) => p.rect(xs - cw * 0.18, yt - cw * 0.5, cw * 1.36, cw * 0.5), { x: xs - cw * 0.18, y: yt - cw * 0.5, w: cw * 1.36, h: cw * 0.5 }, 'chrome', '#d8a840', { line: 1, ink: INK });
      solid(ctx, (p) => p.rect(xs - cw * 0.12, yb - cw * 0.3, cw * 1.24, cw * 0.3), { x: xs - cw * 0.12, y: yb - cw * 0.3, w: cw * 1.24, h: cw * 0.3 }, 'chrome', '#c89a3a', { line: 1, ink: INK });
    }
  }
  // the floor at the foot: polished marble in big squares, the stair and the lamps lying in it
  const fl: [number, number, number][] = [
    [-6, 0, 2.6],
    [6, 0, 2.6],
    [6, 0, ZS],
    [-6, 0, ZS],
  ];
  ctx.fillStyle = '#d8c8b0';
  quad(ctx, fl);
  ctx.fill();
  for (let i = -6; i <= 6; i++) {
    for (let j = 0; j < 3; j++) {
      if ((i + j) % 2 === 0) continue;
      const Z0 = 2.6 + j * 0.55;
      const Z1 = Math.min(ZS, Z0 + 0.55);
      ctx.fillStyle = '#b8a890';
      quad(ctx, [
        [i * 0.6, 0, Z0],
        [i * 0.6 + 0.6, 0, Z0],
        [i * 0.6 + 0.6, 0, Z1],
        [i * 0.6, 0, Z1],
      ]);
      ctx.fill();
    }
  }
  const [fx0, fy0] = px(-6, 0, 2.6);
  const [fx1, fy1] = px(6, 0, ZS);
  marbleVeins(ctx, r, { x: 0, y: fy1, w: W, h: H - fy1 }, (u, v) => px(lerp(-3.5, 3.5, u), 0, lerp(ZS, 2.6, v)), { n: 8, col: '#7a6a58', a: 0.3, w: 2 });
  void fx0;
  void fy0;
  void fx1;
}

/** The flight: far to near, each step's riser and tread in white marble (the tread's bullnose lit), the blue runner
 *  down the middle with its gold borders, held at each riser's foot by a brass rod. */
function stairs(ctx: Ctx, r: R): void {
  for (let i = N - 1; i >= 0; i--) {
    const Z = ZS + i * RUN;
    const y0 = i * RISE;
    const y1 = (i + 1) * RISE;
    const dark = 0.1 + 0.25 * (1 - i / N);
    // the tread (seen only while below the eye)
    if (y1 < EYE) {
      const tg = ctx.createLinearGradient(0, px(0, y1, Z + RUN)[1], 0, px(0, y1, Z)[1]);
      tg.addColorStop(0, '#f4ead8');
      tg.addColorStop(1, '#e0d0b8');
      ctx.fillStyle = tg;
      quad(ctx, [
        [-HALF, y1, Z],
        [HALF, y1, Z],
        [HALF, y1, Z + RUN],
        [-HALF, y1, Z + RUN],
      ]);
      ctx.fill();
    }
    // the riser: in a little shade
    ctx.fillStyle = `rgb(${Math.round(220 - dark * 80)},${Math.round(206 - dark * 80)},${Math.round(184 - dark * 80)})`;
    quad(ctx, [
      [-HALF, y0, Z],
      [HALF, y0, Z],
      [HALF, y1, Z],
      [-HALF, y1, Z],
    ]);
    ctx.fill();
    // the runner over both
    const blue = ctx.createLinearGradient(0, px(0, y1, Z)[1], 0, px(0, y0, Z)[1]);
    blue.addColorStop(0, '#2a3e9a');
    blue.addColorStop(1, '#1a2868');
    ctx.fillStyle = blue;
    quad(ctx, [
      [-RUNNER, y0, Z],
      [RUNNER, y0, Z],
      [RUNNER, y1, Z],
      [-RUNNER, y1, Z],
    ]);
    ctx.fill();
    if (y1 < EYE) {
      ctx.fillStyle = '#3448aa';
      quad(ctx, [
        [-RUNNER, y1, Z],
        [RUNNER, y1, Z],
        [RUNNER, y1, Z + RUN],
        [-RUNNER, y1, Z + RUN],
      ]);
      ctx.fill();
    }
    // the runner's gold borders
    for (const sd of [-1, 1]) {
      ctx.fillStyle = '#d8a840';
      quad(ctx, [
        [sd * RUNNER, y0, Z],
        [sd * (RUNNER - 0.06), y0, Z],
        [sd * (RUNNER - 0.06), y1, Z],
        [sd * RUNNER, y1, Z],
      ]);
      ctx.fill();
    }
    // the brass rod at the riser's foot
    const [rx0, ry] = px(-RUNNER - 0.06, y0 + 0.02, Z - 0.01);
    const [rx1] = px(RUNNER + 0.06, y0 + 0.02, Z - 0.01);
    ctx.strokeStyle = '#a87a28';
    ctx.lineWidth = Math.max(0.8, 9 / Z);
    ctx.beginPath();
    ctx.moveTo(rx0, ry);
    ctx.lineTo(rx1, ry);
    ctx.stroke();
    ctx.strokeStyle = rgba('#fff0b0', 0.8);
    ctx.lineWidth = Math.max(0.4, 3 / Z);
    ctx.beginPath();
    ctx.moveTo(rx0, ry - 1);
    ctx.lineTo(rx1, ry - 1);
    ctx.stroke();
    // the bullnose: a bright line along the tread's front edge, its shadow under it
    const [nx0, ny] = px(-HALF, y1, Z);
    const [nx1] = px(HALF, y1, Z);
    ctx.fillStyle = rgba('#fffaf0', 0.8);
    ctx.fillRect(nx0, ny - 0.5, nx1 - nx0, Math.max(0.8, 5 / Z));
    ctx.fillStyle = rgba('#5a4030', 0.35);
    ctx.fillRect(nx0, ny + Math.max(0.8, 5 / Z), nx1 - nx0, Math.max(0.8, 6 / Z));
  }
  // veins through the marble of the steps (on either side of the runner)
  for (const sd of [-1, 1]) {
    const [, yTop] = px(0, YTOP, ZTOP);
    marbleVeins(ctx, r, { x: 0, y: yTop, w: W, h: H - yTop }, (u, v) => {
      const Z = lerp(ZTOP, ZS, v);
      const X = sd * lerp(RUNNER + 0.08, HALF, u);
      return px(X, floorAt(Z - 0.001), Z);
    }, { n: 4, col: '#8a7a68', a: 0.22, w: 1.6, hair: 6 });
  }
}

/** A balustrade: the marble string along the flight, balusters at every step, the gilt handrail over them; the newel at
 *  its foot with its lamp, a frosted globe on a gilt stem. */
function balustrade(ctx: Ctx, sd: number): void {
  const X = sd * (HALF + 0.12);
  for (let i = N - 1; i >= -1; i--) {
    const Z = ZS + Math.max(0, i) * RUN + RUN * 0.5;
    const y = Math.max(0, i + 1) * RISE;
    const [bx, byb] = px(X, y, Z);
    const [, byt] = px(X, y + 0.8, Z);
    const bw = (0.11 * F) / Z;
    const bal = (p: Ctx) => {
      p.moveTo(bx - bw * 0.5, byb);
      p.lineTo(bx + bw * 0.5, byb);
      p.quadraticCurveTo(bx + bw * 0.9, byb - (byb - byt) * 0.35, bx + bw * 0.25, byb - (byb - byt) * 0.7);
      p.lineTo(bx + bw * 0.3, byt);
      p.lineTo(bx - bw * 0.3, byt);
      p.lineTo(bx - bw * 0.25, byb - (byb - byt) * 0.7);
      p.quadraticCurveTo(bx - bw * 0.9, byb - (byb - byt) * 0.35, bx - bw * 0.5, byb);
      p.closePath();
    };
    solid(ctx, bal, { x: bx - bw, y: byt, w: bw * 2, h: byb - byt }, 'stone', '#ece2d0', { line: Math.max(0.5, 3 / Z), ink: INK });
  }
  // the string under them and the rail over them
  const rail = (Y: number, col: string, wdt: number) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = wdt;
    ctx.beginPath();
    const [a0, b0] = px(X, Y, ZS - 0.4);
    ctx.moveTo(a0, b0);
    const [a1, b1] = px(X, Y, ZS + RUN * 0.5);
    ctx.lineTo(a1, b1);
    const [a2, b2] = px(X, Y + YTOP, ZTOP + RUN * 0.5);
    ctx.lineTo(a2, b2);
    ctx.stroke();
  };
  rail(0.86, '#6a4818', 8);
  rail(0.86, '#d8a840', 5);
  rail(0.88, rgba('#fff0b0', 0.8), 1.4);
  // the newel and its lamp
  const [nx, nyb] = px(X, 0, ZS - 0.4);
  const [, nyt] = px(X, 1.25, ZS - 0.4);
  const nw = (0.3 * F) / (ZS - 0.4);
  solid(ctx, (p) => p.rect(nx - nw / 2, nyt, nw, nyb - nyt), { x: nx - nw / 2, y: nyt, w: nw, h: nyb - nyt }, 'stone', '#ece2d0', { line: 1.2, ink: INK });
  ctx.fillStyle = rgba('#fff4e0', 0.4);
  ctx.fillRect(sd < 0 ? nx + nw * 0.1 : nx - nw * 0.4, nyt, nw * 0.3, nyb - nyt);
  solid(ctx, (p) => p.rect(nx - nw * 0.62, nyt - 5, nw * 1.24, 7), { x: nx - nw * 0.62, y: nyt - 5, w: nw * 1.24, h: 7 }, 'chrome', '#d8a840', { line: 1, ink: INK });
  const [, ly] = px(X, 1.7, ZS - 0.4);
  ctx.strokeStyle = '#b8862a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(nx, nyt - 5);
  ctx.lineTo(nx, ly + 8);
  ctx.stroke();
  glowFast(ctx, nx, ly, 46, '#ffc870', 0.55);
  ctx.fillStyle = '#fff4dc';
  ctx.beginPath();
  ctx.arc(nx, ly, 9, 0, TAU);
  ctx.fill();
  glowFast(ctx, nx, ly, 12, '#ffffff', 0.8);
}

/** The chandelier: tiers of gilt arms hung with crystal, its bulbs blazing, painted once (its glints are live). */
const CHAND = { x: CX + 4, y: 34 };
function chandelier(ctx: Ctx): void {
  const { x, y } = CHAND;
  ctx.strokeStyle = '#6a4a20';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, y - 14);
  ctx.stroke();
  glowFast(ctx, x, y + 4, 150, '#ffd890', 0.35);
  for (const [ty, rx, ry, n] of [
    [y + 16, 58, 9, 12],
    [y, 40, 6, 9],
    [y - 12, 22, 4, 6],
  ] as const) {
    // the drops hanging from the tier
    for (let q = 0; q < n * 2; q++) {
      const a = (q / (n * 2)) * TAU;
      const dx = Math.cos(a) * rx;
      const dy = Math.sin(a) * ry;
      ctx.strokeStyle = rgba('#fff8e8', 0.55);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x + dx, ty + dy);
      ctx.lineTo(x + dx, ty + dy + 7 + (q % 3) * 3);
      ctx.stroke();
      ctx.fillStyle = rgba('#ffffff', 0.85);
      ctx.beginPath();
      ctx.ellipse(x + dx, ty + dy + 8 + (q % 3) * 3, 1.3, 2.2, 0, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = '#c89a3a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(x, ty, rx, ry, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba('#fff0b0', 0.8);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(x, ty, rx, ry, 0, Math.PI * 1.1, Math.PI * 1.7);
    ctx.stroke();
    for (let q = 0; q < n; q++) {
      const a = (q / n) * TAU;
      const bx = x + Math.cos(a) * rx;
      const by = ty + Math.sin(a) * ry - 4;
      glowFast(ctx, bx, by, 8, '#ffe0a0', 0.9);
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.arc(bx, by, 1.6, 0, TAU);
      ctx.fill();
    }
  }
  solid(ctx, (p) => p.ellipse(x, y + 22, 8, 12, 0, 0, TAU), { x: x - 8, y: y + 10, w: 16, h: 24 }, 'chrome', '#d8a840', { line: 1, ink: INK });
}

function world(ctx: Ctx, r: R): void {
  farEnd(ctx);
  sides(ctx, r);
  stairs(ctx, r);
  balustrade(ctx, -1);
  balustrade(ctx, 1);
  chandelier(ctx);
  // the warm light from the chandelier lying down the flight, the gloom at our end
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const lg = ctx.createRadialGradient(CX, 150, 10, CX, 150, 240);
  lg.addColorStop(0, rgba('#ffc878', 0.22));
  lg.addColorStop(1, rgba('#ffc878', 0));
  ctx.fillStyle = lg;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  const ng = ctx.createLinearGradient(0, 200, 0, H);
  ng.addColorStop(0, rgba('#2a1810', 0));
  ng.addColorStop(1, rgba('#2a1810', 0.4));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 200, W, H - 200);
}

// ——— the die ———

/** The pips on a face (0…1 face units): each number's places. */
const PIPS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [
    [0.28, 0.28],
    [0.72, 0.72],
  ],
  3: [
    [0.25, 0.25],
    [0.5, 0.5],
    [0.75, 0.75],
  ],
  4: [
    [0.28, 0.28],
    [0.72, 0.28],
    [0.28, 0.72],
    [0.72, 0.72],
  ],
  5: [
    [0.26, 0.26],
    [0.74, 0.26],
    [0.5, 0.5],
    [0.26, 0.74],
    [0.74, 0.74],
  ],
  6: [
    [0.28, 0.24],
    [0.28, 0.5],
    [0.28, 0.76],
    [0.72, 0.24],
    [0.72, 0.5],
    [0.72, 0.76],
  ],
};

type V3 = [number, number, number];
const rot = (v: V3, roll: number, yaw: number, wob: number): V3 => {
  // roll about X, then wobble about Z, then yaw about Y
  let [x, y, z] = v;
  let c = Math.cos(roll);
  let s = Math.sin(roll);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(wob);
  s = Math.sin(wob);
  [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(yaw);
  s = Math.sin(yaw);
  [x, z] = [x * c + z * s, -x * s + z * c];
  return [x, y, z];
};

/** The faces: their number, their normal and two in-face axes (die units). Opposites sum to 7; the 6 faces us (−Z). */
const FACES: { n: number; c: V3; u: V3; v: V3 }[] = [
  { n: 6, c: [0, 0, -1], u: [1, 0, 0], v: [0, -1, 0] },
  { n: 1, c: [0, 0, 1], u: [-1, 0, 0], v: [0, -1, 0] },
  { n: 5, c: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: 2, c: [0, -1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { n: 3, c: [1, 0, 0], u: [0, 0, 1], v: [0, -1, 0] },
  { n: 4, c: [-1, 0, 0], u: [0, 0, -1], v: [0, -1, 0] },
];
/** The chandelier's light (towards it, world). */
const LIT: V3 = (() => {
  const v: V3 = [0.1, 0.85, -0.5];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();

/** The die at a state: its shadow on the steps under it, then each face turned towards us, lit, its pips. Its 1 is red,
 *  the rest black; the faces' edges rounded by drawing each a little inside a darker body. */
function drawDie(ctx: Ctx, d: DieState): void {
  const a = DIE;
  const ctr: V3 = [d.X, d.Y + a, d.Z];
  const P = (v: V3): [number, number] => {
    const r = rot(v, d.roll, d.yaw, d.wob);
    return px(ctr[0] + r[0] * a, ctr[1] + r[1] * a, ctr[2] + r[2] * a);
  };
  // the shadow on the step under it, fading as it rises
  const gy = floorAt(d.Z - 0.001);
  const up = Math.max(0, d.Y - gy);
  const [sx, sy] = px(d.X + 0.12, gy, d.Z + 0.1);
  const sr = ((a * 1.5 * F) / d.Z) * (1 + up * 0.4);
  const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, sr);
  sg.addColorStop(0, rgba('#2a1808', 0.7 / (1 + up * 2)));
  sg.addColorStop(1, rgba('#2a1808', 0));
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(sx, sy, sr, sr * 0.28, 0, 0, TAU);
  ctx.fill();
  // on the polished marble, its reflection: a pale smear of its faces under it, red where the 1 looks down
  if (gy === 0 && up < 0.6) {
    const [rx, ry] = px(d.X, 0, d.Z - a);
    const rw = (a * 2 * F) / d.Z;
    const rg = ctx.createLinearGradient(0, ry, 0, ry + rw * 0.55);
    rg.addColorStop(0, rgba('#fff4e0', 0.32 * (1 - up / 0.6)));
    rg.addColorStop(1, rgba('#fff4e0', 0));
    ctx.fillStyle = rg;
    ctx.fillRect(rx - rw * 0.5, ry, rw, rw * 0.55);
  }
  // the body: its silhouette (all eight corners' hull) in the shade colour, so the rounded faces leave dark edges
  const corners: [number, number][] = [];
  for (const sx2 of [-1, 1]) for (const sy2 of [-1, 1]) for (const sz of [-1, 1]) corners.push(P([sx2 * 0.96, sy2 * 0.96, sz * 0.96]));
  const hull = convexHull(corners);
  ctx.fillStyle = '#8a7a6a';
  ctx.beginPath();
  for (const [i, [x, y]] of hull.entries()) {
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // the faces turned to us, far to near
  const vis: { f: (typeof FACES)[number]; o: [number, number]; ex: [number, number]; ey: [number, number]; light: number; depth: number }[] = [];
  for (const f of FACES) {
    const nW = rot(f.c, d.roll, d.yaw, d.wob);
    const cW: V3 = [ctr[0] + nW[0] * a, ctr[1] + nW[1] * a, ctr[2] + nW[2] * a];
    // towards the camera at the origin, eye height
    const toCam: V3 = [-cW[0], EYE - cW[1], -cW[2]];
    if (nW[0] * toCam[0] + nW[1] * toCam[1] + nW[2] * toCam[2] <= 0) continue;
    const corner = (cu: number, cv: number): [number, number] =>
      P([f.c[0] + f.u[0] * cu + f.v[0] * cv, f.c[1] + f.u[1] * cu + f.v[1] * cv, f.c[2] + f.u[2] * cu + f.v[2] * cv]);
    const o = corner(-1, -1);
    const p1 = corner(1, -1);
    const p3 = corner(-1, 1);
    const light = Math.max(0, nW[0] * LIT[0] + nW[1] * LIT[1] + nW[2] * LIT[2]);
    vis.push({ f, o, ex: [p1[0] - o[0], p1[1] - o[1]], ey: [p3[0] - o[0], p3[1] - o[1]], light, depth: cW[2] });
  }
  vis.sort((p, q) => q.depth - p.depth);
  for (const v of vis) {
    ctx.save();
    ctx.transform(v.ex[0], v.ex[1], v.ey[0], v.ey[1], v.o[0], v.o[1]);
    const L = 0.5 + 0.5 * v.light;
    const base = (k: number) => Math.round(Math.min(255, k));
    const g = ctx.createLinearGradient(0, 0, 1, 1);
    g.addColorStop(0, `rgb(${base(255 * L + 10)},${base(248 * L + 6)},${base(232 * L)})`);
    g.addColorStop(1, `rgb(${base(232 * L)},${base(220 * L)},${base(200 * L)})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(0.04, 0.04, 0.92, 0.92, 0.16);
    ctx.fill();
    // the gold of a 6 coming up: a warm sheen on its face, the pips left black and clear on it
    if (v.f.n === 6 && d.gold > 0.01) {
      const gg = ctx.createRadialGradient(0.5, 0.5, 0.05, 0.5, 0.5, 0.75);
      gg.addColorStop(0, rgba('#fff0a0', 0.6 * d.gold));
      gg.addColorStop(1, rgba('#ffb020', 0.3 * d.gold));
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.roundRect(0.04, 0.04, 0.92, 0.92, 0.16);
      ctx.fill();
    }
    // the pips: dished, a shadow on their upper lip and a glint
    const red = v.f.n === 1;
    const pr = red ? 0.17 : 0.085;
    for (const [qx, qy] of PIPS[v.f.n]) {
      ctx.fillStyle = red ? '#b8141c' : '#1a1418';
      ctx.beginPath();
      ctx.arc(qx, qy, pr, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#000000', 0.35);
      ctx.beginPath();
      ctx.arc(qx, qy - pr * 0.25, pr * 0.8, Math.PI, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.45 * L);
      ctx.beginPath();
      ctx.arc(qx + pr * 0.35, qy + pr * 0.35, pr * 0.22, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  // a glint on its top edge from the chandelier
  const [gx, gy2] = P([-0.6, 1, -1]);
  glowFast(ctx, gx, gy2, 6, '#ffffff', 0.6);
}

/** The convex hull of some points (gift wrapping: the die has eight). */
function convexHull(pts: [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: [number, number][] = [];
  for (const q of [...p].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

// ——— the foot ———

const FOYER: FootLight = {
  key: { from: [-0.4, -0.9], lit: '#fff0d8', shade: '#8a6a58' },
  wash: '#fff6ea',
  bounce: { col: '#ffd8a8', a: 0.35 },
  rims: [{ from: [-0.6, -0.8], col: '#ffe0a8', a: 0.9, w: 3 }],
};

interface Parts {
  rest: LitFoot;
  kick: LitFoot;
  col: HTMLCanvasElement;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const rest = legTop(yield* litFootSteps('bob', pose({ curl: 0.05, wiggle: [0.1, 0, 0.1, -0.05, 0.15] }), BOB.w, { leg: 34, light: FOYER }));
  yield;
  const kick = legTop(yield* litFootSteps('bob', pose({ curl: -0.25, wiggle: [-0.5, 0.4, -0.3, 0.5, -0.4] }), BOB.w, { leg: 34, light: FOYER }));
  yield;
  const col = legColumn(rest, { col: '#2a1810', a: 0.4 }, 60);
  return (partsC.v = { rest, kick, col });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

function foot(ctx: Ctx, P: Parts, t: number): void {
  const st = footAt(t);
  const [x0, y0] = px(BOB.X, 0, BOB.Z);
  const x = x0 + st.dx;
  // its shadow on the marble
  const g = ctx.createRadialGradient(x - 6, y0 + 2, 1, x - 6, y0 + 2, BOB.w * 0.55);
  g.addColorStop(0, rgba('#2a1808', 0.5 * (1 - st.lift / 60)));
  g.addColorStop(1, rgba('#2a1808', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x - 6, y0 + 2, BOB.w * 0.55, 8, 0, 0, TAU);
  ctx.fill();
  const lf = st.kick ? P.kick : P.rest;
  drawLegColumn(ctx, lf, P.col, st, x, y0, BOB.w, 240);
  drawLitFoot(ctx, lf, st, x, y0, BOB.w);
}

// ——— live ———

/** The chandelier's crystals glinting and its bulbs breathing; the newel lamps. */
function sparkle(ctx: Ctx, t: number): void {
  const { x, y } = CHAND;
  for (let q = 0; q < 14; q++) {
    const ph = (t * cyc(0.7 + hash(q) * 0.6) + hash(q + 3)) % 1;
    const a = Math.max(0, Math.sin(ph * TAU)) ** 6;
    if (a < 0.02) continue;
    const ang = hash(q + 5) * TAU;
    const rx = [58, 40, 22][q % 3];
    const ty = [y + 16, y, y - 12][q % 3];
    const gx = x + Math.cos(ang) * rx;
    const gy = ty + Math.sin(ang) * rx * 0.15 + 9;
    glowFast(ctx, gx, gy, 7, '#ffffff', a);
    ctx.strokeStyle = rgba('#ffffff', a * 0.9);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(gx - 5, gy);
    ctx.lineTo(gx + 5, gy);
    ctx.moveTo(gx, gy - 5);
    ctx.lineTo(gx, gy + 5);
    ctx.stroke();
  }
  glowFast(ctx, x, y + 6, 60, '#ffe0a0', 0.12 + 0.04 * Math.sin(t * w(TAU * 0.8)));
  // motes drifting down through the chandelier's light
  for (let q = 0; q < 16; q++) {
    const ph = (t * cyc(0.1 + hash(q + 20) * 0.06) + hash(q + 21)) % 1;
    const mx = CX - 120 + hash(q + 22) * 240 + Math.sin(ph * TAU + q) * 8;
    const my = 50 + ph * 150;
    glowFast(ctx, mx, my, 2, '#ffe8c0', Math.sin(ph * Math.PI) * 0.5);
  }
}

/** The thud at the foot (dust off the marble, a ring), the kick's star, the 6's gold burst. */
function beats(ctx: Ctx, t: number): void {
  // the thud as it lands on its 1
  const kl = t - LAND;
  if (kl >= 0 && kl < 0.7) {
    const [x, y] = px(FOOT.X, 0, FOOT.Z);
    const u = kl / 0.7;
    for (let q = 0; q < 8; q++) {
      const sd = q % 2 ? 1 : -1;
      const dx = sd * (50 + q * 6) * (0.3 + u);
      const r = 6 + u * 12;
      ctx.fillStyle = rgba('#f0e0c8', 0.45 * (1 - u));
      ctx.beginPath();
      ctx.ellipse(x + dx, y - 4 - u * 10 - (q % 3) * 3, r, r * 0.6, 0, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = rgba('#3a2810', 0.6 * (1 - u));
    ctx.lineWidth = 1.6;
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + sd * 70, y - 34);
      ctx.lineTo(x + sd * (82 + u * 10), y - 40);
      ctx.moveTo(x + sd * 72, y - 18);
      ctx.lineTo(x + sd * (88 + u * 10), y - 18);
      ctx.stroke();
    }
  }
  // while it sits on its 1: a glint sliding over the red pip
  if (t > LAND + 0.3 && t < KICK) {
    const [x, y] = px(FOOT.X, DIE, FOOT.Z - DIE);
    const u = ((t - LAND - 0.3) / 0.7) % 1;
    const a = Math.sin(u * Math.PI) ** 3;
    glowFast(ctx, x - 6 + u * 10, y - 4, 9, '#ffffff', 0.8 * a);
  }
  // the kick: a star where the toes meet the die
  const kk = t - KICK;
  if (kk >= 0 && kk < 0.25) {
    const [x0, y0] = px(BOB.X, 0, BOB.Z);
    const x = x0 - 82;
    const y = y0 - 34;
    const f = 1 - kk / 0.25;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y, 26 * f + 6, '#fff0c0', 0.6 * f);
    ctx.fillStyle = rgba('#ffffff', f);
    ctx.beginPath();
    for (let q = 0; q < 14; q++) {
      const an = (q / 14) * TAU;
      const r = q % 2 ? 3 : 14 + (q % 4 === 0 ? 7 : 0);
      ctx.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // the 6 home: a ring of gold sparks off the landing, the chandelier answering
  const kh = t - HOME;
  if (kh >= 0 && kh < 1.2) {
    const d = dieAt(HOME);
    const [x, y] = px(d.X, d.Y + DIE, d.Z);
    const u = kh / 1.2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y, 40 + u * 30, '#ffd060', 0.7 * (1 - u));
    for (let q = 0; q < 16; q++) {
      const an = (q / 16) * TAU + 0.2;
      const r = 14 + u * 46;
      const sx = x + Math.cos(an) * r;
      const sy = y + Math.sin(an) * r * 0.8 + u * u * 20;
      ctx.strokeStyle = rgba(q % 2 ? '#fff0b0' : '#ffc040', 1 - u);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - Math.cos(an) * 5, sy - Math.sin(an) * 5);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  sparkle(ctx, t);
  const d = dieAt(t);
  // the die is behind the foot unless it's nearer than it
  if (d.Z >= BOB.Z) {
    drawDie(ctx, d);
    foot(ctx, P, t);
  } else {
    foot(ctx, P, t);
    drawDie(ctx, d);
  }
  beats(ctx, t);
}

export const REROLL_CARD: CardSceneSpec = {
  id: 'reroll',
  frame: 'window',
  motion: 'moving',
  focus: { x: 290, y: 190, r: 110 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff4e8', 0.03, { warm: '#ffc878', cool: '#3a4a9a', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.38, '#0a0604', 0.5),
};

registerCardScene(REROLL_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* partsSteps();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      scene(ctx, partsAt(), t);
    },
  };
});
