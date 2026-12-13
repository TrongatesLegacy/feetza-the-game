// Meteor Pepperoni's card (Epic: a window, always moving): the village cricket (the Epic gate, ME2). A village green
// on a summer afternoon, low at the bowler's end looking down the pitch: the mown outfield in stripes running away, the
// pitch's pale strip with its creases, the wicket at the far crease and two feet batting there in white pads, a bat
// grounded; beyond the boundary rope the white weatherboard pavilion with its clock, bunting strung to the oaks, the
// church spire over the trees, a blue sky of fair-weather cloud. A pepperoni comes in out of the sky as a blazing
// fireball, a long streak of fire and smoke behind it, and bowls the stumps: a flash, a burst of fire, the stumps
// flung end over end and the bails spinning high, clods of turf; the two feet are blown off the crease and tumble
// away; the bails come down and bounce towards us; a sizzling pepperoni lies smoking in the scorched crease. The smoke
// rolls over, the stumps spring back up, the bails drop onto them, and the feet hop back to the crease.
//
// Far to near: the green (sky, trees, spire, pavilion, the boundary, the striped outfield, the pitch): painted once.
// Live: the clouds' drift, the bunting and the flag, the feet and their pads, the meteor and its trail, the blast,
// the stumps and bails, clods, smoke, the crater and its pepperoni.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { wideSky } from '../../art/scene/world';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('meteor');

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
const INK = '#14200e';
/** Where a pad's foot sits over its foot (in foot widths above the sole). */
const PAD_AT = 1.15;

/** The horizon, the boundary, the far crease where the wicket stands (its foot), the near (bowler's) crease. */
const HOR = 132;
const BOUND = 150;
const WICKET = { x: 300, y: 222, h: 116 };
const NEAR_CREASE = 284;
/** The pitch's vanishing point and its half-widths at the wicket and at the frame's foot. */
const VP = { x: 300, y: HOR };
const pitchHalf = (y: number) => 14 + ((y - HOR) / (H - HOR)) * 120;

/** The batting feet (id, where its sole stands, its width). */
const FEET = [
  { id: 'clara', x: 246, y: 234, w: 62, flip: false },
  { id: 'patty', x: 356, y: 236, w: 60, flip: true },
];

/** The beats: the meteor in from STREAK to HIT; the feet blown away, back by BACK; the stumps up again at RESET. */
const STREAK = 0.75;
const HIT = 2.15;
const BACK = 5.6;
const RESET = 5.85;
const STILL_T = HIT + 0.22;

// ——— the green ———

function trees(ctx: Ctx, x: number, y: number, s: number, dark: string, lit: string): void {
  ctx.fillStyle = '#3a2a1a';
  ctx.fillRect(x - 3 * s, y - 14 * s, 6 * s, 14 * s);
  for (const [dx, dy, r] of [
    [0, -30, 22],
    [-16, -22, 16],
    [16, -22, 17],
    [-6, -44, 15],
    [10, -40, 14],
  ]) {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
    ctx.fill();
  }
  for (const [dx, dy, r] of [
    [-6, -36, 12],
    [-18, -26, 9],
    [4, -46, 9],
    [10, -30, 10],
  ]) {
    ctx.fillStyle = lit;
    ctx.beginPath();
    ctx.arc(x + dx * s - 2, y + dy * s - 2, r * s, 0, TAU);
    ctx.fill();
  }
}

function church(ctx: Ctx): void {
  const x = 120;
  const y = BOUND - 6;
  ctx.fillStyle = '#b8b0a0';
  ctx.fillRect(x - 10, y - 46, 20, 46);
  ctx.fillStyle = '#d8d0c0';
  ctx.fillRect(x - 10, y - 46, 8, 46);
  ctx.fillStyle = '#8a8478';
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 46);
  ctx.lineTo(x, y - 96);
  ctx.lineTo(x + 11, y - 46);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b8b0a0';
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 46);
  ctx.lineTo(x, y - 96);
  ctx.lineTo(x - 2, y - 46);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a3a3a';
  ctx.fillRect(x - 3, y - 38, 6, 9);
  ctx.strokeStyle = '#4a4a4a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y - 96);
  ctx.lineTo(x, y - 104);
  ctx.moveTo(x - 3, y - 101);
  ctx.lineTo(x + 3, y - 101);
  ctx.stroke();
}

/** The pavilion: white weatherboard under a green roof, a veranda with its posts, a clock in a little cupola, its flag
 *  pole (the flag is live). */
const FLAG = { x: 476, y: 52 };
function pavilion(ctx: Ctx): void {
  const x0 = 380;
  const x1 = 540;
  const yb = BOUND - 2;
  // the body
  solid(ctx, (p) => p.rect(x0, yb - 34, x1 - x0, 34), { x: x0, y: yb - 34, w: x1 - x0, h: 34 }, 'enamel', '#f2eee4', { line: 1, ink: INK });
  ctx.strokeStyle = rgba('#8a8478', 0.5);
  ctx.lineWidth = 0.6;
  for (let y = yb - 32; y < yb; y += 3) {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
  }
  // the veranda's shade and its posts
  ctx.fillStyle = rgba('#3a3a40', 0.5);
  ctx.fillRect(x0 + 6, yb - 20, x1 - x0 - 12, 18);
  for (let x = x0 + 10; x < x1; x += 18) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, yb - 22, 2.5, 20);
  }
  ctx.fillStyle = '#e8e0d0';
  ctx.fillRect(x0 + 4, yb - 4, x1 - x0 - 8, 3);
  // the roof
  solid(
    ctx,
    (p) => {
      p.moveTo(x0 - 8, yb - 32);
      p.lineTo(x0 + 22, yb - 56);
      p.lineTo(x1 - 22, yb - 56);
      p.lineTo(x1 + 8, yb - 32);
      p.closePath();
    },
    { x: x0 - 8, y: yb - 56, w: x1 - x0 + 16, h: 24 },
    'enamel',
    '#3a6a4a',
    { line: 1, ink: INK },
  );
  ctx.fillStyle = rgba('#c8e8c8', 0.35);
  ctx.beginPath();
  ctx.moveTo(x0 - 8, yb - 32);
  ctx.lineTo(x0 + 22, yb - 56);
  ctx.lineTo(x0 + 60, yb - 56);
  ctx.lineTo(x0 + 30, yb - 32);
  ctx.closePath();
  ctx.fill();
  // the cupola and its clock
  const cx = (x0 + x1) / 2;
  solid(ctx, (p) => p.rect(cx - 9, yb - 72, 18, 17), { x: cx - 9, y: yb - 72, w: 18, h: 17 }, 'enamel', '#f2eee4', { line: 1, ink: INK });
  solid(
    ctx,
    (p) => {
      p.moveTo(cx - 12, yb - 72);
      p.lineTo(cx, yb - 82);
      p.lineTo(cx + 12, yb - 72);
      p.closePath();
    },
    { x: cx - 12, y: yb - 82, w: 24, h: 10 },
    'enamel',
    '#3a6a4a',
    { line: 1, ink: INK },
  );
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, yb - 63.5, 5.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, yb - 63.5);
  ctx.lineTo(cx, yb - 67.5);
  ctx.moveTo(cx, yb - 63.5);
  ctx.lineTo(cx + 3, yb - 62.5);
  ctx.stroke();
  // the flag pole
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(FLAG.x, yb - 56);
  ctx.lineTo(FLAG.x, FLAG.y);
  ctx.stroke();
  // the scoreboard beside it
  solid(ctx, (p) => p.rect(344, yb - 30, 30, 26), { x: 344, y: yb - 30, w: 30, h: 26 }, 'wood', '#2a3a2a', { line: 1, ink: INK });
  ctx.fillStyle = '#f0f0e8';
  ctx.font = 'bold 7px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('142', 359, yb - 22);
  ctx.fillText('7', 359, yb - 12);
}

/** The outfield and the pitch: the grass mown in broad stripes running away from us, the pitch a paler worn strip with
 *  its white creases, the boundary rope, a roller parked by it. */
function field(ctx: Ctx, r: R): void {
  // the outfield, in stripes that converge on the vanishing point
  const g = ctx.createLinearGradient(0, BOUND, 0, H);
  g.addColorStop(0, '#6a9a3a');
  g.addColorStop(1, '#3e7a24');
  ctx.fillStyle = g;
  ctx.fillRect(0, BOUND - 2, W, H - BOUND + 2);
  for (let k = -14; k <= 14; k++) {
    if (k % 2 === 0) continue;
    const xa = VP.x + k * 22;
    const xb = VP.x + k * 22 + 22;
    const sc = (H - VP.y) / (BOUND - VP.y);
    ctx.fillStyle = rgba('#a8d060', 0.22);
    ctx.beginPath();
    ctx.moveTo(VP.x + (xa - VP.x), BOUND);
    ctx.lineTo(VP.x + (xb - VP.x), BOUND);
    ctx.lineTo(VP.x + (xb - VP.x) * sc, H);
    ctx.lineTo(VP.x + (xa - VP.x) * sc, H);
    ctx.closePath();
    ctx.fill();
  }
  // across them, the fainter bands of the cross-cut, closer together into the distance
  for (let k = 0; k < 9; k++) {
    const y0 = HOR + (BOUND - HOR) * (1 + k * k * 0.5) + k * 2;
    if (y0 > H) break;
    ctx.fillStyle = rgba('#203a10', 0.06);
    ctx.fillRect(0, y0, W, 2 + k * 1.5);
  }
  // grass texture: short strokes, finer with distance
  for (let i = 0; i < 1400; i++) {
    const y = BOUND + (r() ** 1.6) * (H - BOUND);
    const x = r() * W;
    const s = 0.6 + ((y - BOUND) / (H - BOUND)) * 2.6;
    ctx.strokeStyle = rgba(r() < 0.5 ? '#c8e880' : '#1e3a10', 0.25);
    ctx.lineWidth = 0.6 + s * 0.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (r() - 0.5) * s, y - s * 1.6);
    ctx.stroke();
  }
  // daisies and clover in the near outfield
  for (let i = 0; i < 70; i++) {
    const y = 190 + r() * (H - 190);
    const x = r() * W;
    if (Math.abs(x - VP.x) < pitchHalf(y) + 6) continue;
    const s = 0.6 + ((y - 190) / (H - 190)) * 1.4;
    ctx.fillStyle = rgba('#ffffff', 0.85);
    for (let q = 0; q < 5; q++) {
      const a = (q / 5) * TAU;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * 1.6 * s, y + Math.sin(a) * 0.9 * s, 1.1 * s, 0.6 * s, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#f0c020';
    ctx.beginPath();
    ctx.arc(x, y, 0.8 * s, 0, TAU);
    ctx.fill();
  }
  // the pitch: a pale worn strip, browner where the bowlers run in and at the creases
  const top = BOUND + 6;
  ctx.beginPath();
  ctx.moveTo(VP.x - pitchHalf(top), top);
  ctx.lineTo(VP.x + pitchHalf(top), top);
  ctx.lineTo(VP.x + pitchHalf(H), H);
  ctx.lineTo(VP.x - pitchHalf(H), H);
  ctx.closePath();
  const pg = ctx.createLinearGradient(0, top, 0, H);
  pg.addColorStop(0, '#c8c08a');
  pg.addColorStop(1, '#a8a066');
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 400; i++) {
    const y = top + r() ** 1.5 * (H - top);
    const x = VP.x + (r() - 0.5) * 2 * pitchHalf(y);
    ctx.fillStyle = rgba(r() < 0.5 ? '#e8e0b0' : '#6a6438', 0.3);
    ctx.fillRect(x, y, 1 + (y - top) / 60, 0.8);
  }
  // the worn patches at the creases
  for (const y of [WICKET.y + 4, NEAR_CREASE]) {
    const wg = ctx.createRadialGradient(VP.x, y, 2, VP.x, y, pitchHalf(y) * 0.9);
    wg.addColorStop(0, rgba('#8a7040', 0.55));
    wg.addColorStop(1, rgba('#8a7040', 0));
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.ellipse(VP.x, y, pitchHalf(y) * 0.9, 6 + (y - top) * 0.05, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // the creases: white lines across, the return creases
  for (const y of [WICKET.y + 10, NEAR_CREASE]) {
    const hw = pitchHalf(y) * 0.95;
    ctx.fillStyle = '#f8f8f0';
    ctx.fillRect(VP.x - hw, y, hw * 2, Math.max(1.2, (y - HOR) / 40));
    ctx.fillRect(VP.x - hw * 0.62, y - 10 * ((y - HOR) / 100), 1.4, 14 * ((y - HOR) / 100));
    ctx.fillRect(VP.x + hw * 0.62, y - 10 * ((y - HOR) / 100), 1.4, 14 * ((y - HOR) / 100));
  }
  // the boundary rope
  ctx.strokeStyle = '#f0f0e8';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, BOUND + 3);
  ctx.quadraticCurveTo(W / 2, BOUND - 1, W, BOUND + 3);
  ctx.stroke();
}

function world(ctx: Ctx, r: R): void {
  wideSky(ctx, r, { x: 0, y: 0, w: W, h: HOR }, { horizon: HOR, kind: 'noon', light: [0.78, -0.72], rows: 4, clouds: 0.8 });
  // the far trees and hills along the horizon
  ctx.fillStyle = '#7a9a7a';
  ctx.beginPath();
  ctx.moveTo(0, HOR + 4);
  for (let x = 0; x <= W; x += 10) ctx.lineTo(x, HOR - 6 - Math.sin(x / 40) * 4 - hash(x) * 5);
  ctx.lineTo(W, BOUND);
  ctx.lineTo(0, BOUND);
  ctx.closePath();
  ctx.fill();
  church(ctx);
  trees(ctx, 40, BOUND, 1.2, '#2e5a2a', '#5a8a3a');
  trees(ctx, 180, BOUND - 2, 1.0, '#34602e', '#64944a');
  trees(ctx, 240, BOUND - 4, 0.8, '#3a6634', '#6a9a50');
  trees(ctx, 560, BOUND, 1.1, '#2e5a2a', '#5a8a3a');
  pavilion(ctx);
  field(ctx, r);
}

// ——— the feet, their pads ———

const SUN: FootLight = {
  key: { from: [0.6, -0.7], lit: '#fffaf0', shade: '#7a8a9a' },
  wash: '#fffcf4',
  bounce: { col: '#a8d070', a: 0.3 },
  rims: [{ from: [0.7, -0.6], col: '#fff8e0', a: 0.8, w: 2.5 }],
};

interface Parts {
  rest: LitFoot[];
  hit: LitFoot[];
  col: HTMLCanvasElement[];
  pad: HTMLCanvasElement;
  whites: HTMLCanvasElement;
}

/** A cricketer's whites: a column of cream flannel, lit from the right, shaded at the left, a pressed crease. */
function whitesSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(48, 64);
  const g = x.createLinearGradient(0, 0, 48, 0);
  g.addColorStop(0, '#a8a490');
  g.addColorStop(0.35, '#e8e4d4');
  g.addColorStop(0.75, '#fbf8ee');
  g.addColorStop(1, '#d8d4c0');
  x.fillStyle = g;
  x.fillRect(1, 0, 46, 64);
  x.strokeStyle = rgba('#8a8670', 0.5);
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(26, 0);
  x.lineTo(26, 64);
  x.stroke();
  x.strokeStyle = rgba(INK, 0.9);
  x.lineWidth = 1.6;
  x.beginPath();
  x.moveTo(1, 0);
  x.lineTo(1, 64);
  x.moveTo(47, 0);
  x.lineTo(47, 64);
  x.stroke();
  return c;
}

/** A batting pad: white canvas in vertical bolsters, three buckled straps, its knee roll; painted once, about its
 *  foot (its bottom edge over the instep). */
function padSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(64, 110);
  x.translate(32, 0);
  const body = (p: Ctx) => {
    p.moveTo(-26, 104);
    p.quadraticCurveTo(-30, 50, -24, 18);
    p.quadraticCurveTo(0, 6, 24, 18);
    p.quadraticCurveTo(30, 50, 26, 104);
    p.quadraticCurveTo(0, 110, -26, 104);
    p.closePath();
  };
  solid(x, body, { x: -30, y: 6, w: 60, h: 104 }, 'canvas', '#f4f2ea', { line: 1.4, ink: INK });
  // the bolsters
  for (const dx of [-14, -5, 5, 14]) {
    x.strokeStyle = rgba('#8a8a80', 0.55);
    x.lineWidth = 1.2;
    x.beginPath();
    x.moveTo(dx, 22);
    x.lineTo(dx * 1.08, 104);
    x.stroke();
    x.strokeStyle = rgba('#ffffff', 0.7);
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(dx - 3, 22);
    x.lineTo(dx * 1.08 - 3, 104);
    x.stroke();
  }
  // the knee roll
  solid(x, (p) => p.ellipse(0, 20, 24, 9, 0, 0, TAU), { x: -24, y: 11, w: 48, h: 18 }, 'canvas', '#f8f6f0', { line: 1.2, ink: INK });
  // the straps
  for (const y of [44, 70, 94]) {
    x.fillStyle = '#e8e4d8';
    x.fillRect(-28, y, 56, 5);
    x.strokeStyle = rgba('#6a6458', 0.7);
    x.lineWidth = 0.8;
    x.strokeRect(-28, y, 56, 5);
    x.fillStyle = '#c8a040';
    x.fillRect(16, y - 0.5, 5, 6);
  }
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const rest: LitFoot[] = [];
  const hit: LitFoot[] = [];
  const col: HTMLCanvasElement[] = [];
  for (const [i, f] of FEET.entries()) {
    const a = legTop(yield* litFootSteps(f.id, pose({ curl: 0.08, wiggle: [0.1, 0, 0.1, -0.05, 0.12 + i * 0.05] }), f.w, { leg: 34, light: SUN, flip: f.flip }));
    yield;
    const b = legTop(yield* litFootSteps(f.id, pose({ curl: -0.3, wiggle: [-0.5, 0.4, -0.4, 0.5, -0.4] }), f.w, { leg: 34, light: SUN, flip: f.flip }));
    yield;
    rest.push(a);
    hit.push(b);
    col.push(legColumn(a, { col: '#3a4a3a', a: 0.15 }, 60));
  }
  const pad = padSprite();
  yield;
  const whites = whitesSprite();
  fireSprite();
  puffSprite();
  pepSprite();
  yield;
  return (partsC.v = { rest, hit, col, pad, whites });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the beats ———

/** The meteor's place along its streak (0…1): out of the sky at the upper left, down onto the stumps. */
function meteorAt(u: number): { x: number; y: number; s: number } {
  const e = u * 0.55 + u * u * 0.45;
  const x = lerp(-50, WICKET.x, e) + Math.sin(e * Math.PI) * 40;
  const y = lerp(-50, WICKET.y - WICKET.h * 0.45, e) - Math.sin(e * Math.PI) * 26;
  return { x, y, s: 0.6 + 0.4 * e };
}

/** Foot i: blown off the crease at the hit, tumbling away and landing in a hop, standing dazed, hopping back. */
function footAt(i: number, t: number): { x: number; y: number; tilt: number; sx: number; sy: number; lift: number; hit: boolean } {
  const f = FEET[i];
  const sd = i ? 1 : -1;
  const idle = Math.sin(t * w(TAU * 0.6) + i * 2) * 0.02;
  // looking up as the streak comes in: a flinch
  const look = sat((t - STREAK - 0.5) / 0.5) * (t < HIT ? 1 : 0);
  if (t < HIT) return { x: f.x - sd * look * 4, y: f.y, tilt: idle - sd * look * 0.1, sx: 1 + look * 0.05, sy: 1 - look * 0.08, lift: look * Math.abs(Math.sin(t * 40)) * 10, hit: look > 0.4 };
  const k = t - HIT;
  if (k < 0.9) {
    // blown away: up and out, tumbling, landing
    const u = k / 0.9;
    const dx = sd * 90 * Math.sin((u * Math.PI) / 2);
    const lift = Math.sin(u * Math.PI) * 460;
    return { x: f.x + dx, y: f.y + u * 6, tilt: sd * Math.sin(u * Math.PI) * 0.2, sx: 1, sy: 1, lift, hit: true };
  }
  const bx = f.x + sd * 90;
  if (t < BACK - 1.1) {
    // dazed where it landed: a squash as it lands, then a wobble
    const kk = k - 0.9;
    const sq = kk < 0.2 ? Math.sin((kk / 0.2) * Math.PI) : 0;
    return { x: bx, y: f.y + 6, tilt: Math.sin(kk * 7) * 0.08 * Math.exp(-kk), sx: 1 + sq * 0.12, sy: 1 - sq * 0.14, lift: 0, hit: kk < 0.6 };
  }
  if (t < BACK) {
    // hopping back to the crease in three hops
    const u = (t - (BACK - 1.1)) / 1.1;
    const hop = Math.abs(Math.sin(u * Math.PI * 3)) * 120;
    return { x: lerp(bx, f.x, u), y: lerp(f.y + 6, f.y, u), tilt: idle - sd * 0.06 * Math.sin(u * Math.PI * 3), sx: 1, sy: 1, lift: hop, hit: false };
  }
  return { x: f.x, y: f.y, tilt: idle, sx: 1, sy: 1, lift: 0, hit: false };
}

// ——— live ———

/** The bunting along the boundary from the oaks to the pavilion, fluttering; the pavilion's flag. */
function bunting(ctx: Ctx, t: number): void {
  const cols = ['#d8302a', '#2a5ab8', '#f0d040', '#f0f0f0'];
  for (const [x0, y0, x1, y1, n] of [
    [60, 108, 240, 118, 12],
    [250, 118, 400, 104, 10],
  ] as const) {
    ctx.strokeStyle = rgba('#3a3a3a', 0.6);
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + 10, x1, y1);
    ctx.stroke();
    for (let q = 0; q < n; q++) {
      const u = (q + 0.5) / n;
      const x = lerp(x0, x1, u);
      const y = lerp(y0, y1, u) + Math.sin(u * Math.PI) * 10 * 0.5 * 2 * (1 - Math.abs(u - 0.5));
      const fl = Math.sin(t * w(TAU * 1.4) + q * 0.8 + x0) * 1.4;
      ctx.fillStyle = cols[q % 4];
      ctx.beginPath();
      ctx.moveTo(x - 3, y);
      ctx.lineTo(x + 3, y);
      ctx.lineTo(x + fl, y + 7);
      ctx.closePath();
      ctx.fill();
    }
  }
  // the flag: the cross of St George, rippling
  ctx.save();
  ctx.translate(FLAG.x, FLAG.y);
  const fw = 22;
  const fh = 13;
  ctx.beginPath();
  for (let q = 0; q <= 8; q++) {
    const u = q / 8;
    ctx.lineTo(u * fw, Math.sin(t * w(TAU * 1.2) - u * 4) * 2 * u);
  }
  for (let q = 8; q >= 0; q--) {
    const u = q / 8;
    ctx.lineTo(u * fw, fh + Math.sin(t * w(TAU * 1.2) - u * 4) * 2 * u);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = '#d8202a';
  ctx.fillRect(fw * 0.42, -4, 3.5, fh + 8);
  ctx.fillRect(0, fh / 2 - 1.8, fw + 4, 3.6);
  ctx.restore();
}

/** The stumps and bails: standing; or flung end over end out of the blast, the bails spinning high and coming down to
 *  bounce towards us; springing back up at the reset. */
function wicket(ctx: Ctx, t: number, front: boolean): void {
  const { x, y, h } = WICKET;
  const k = t - HIT;
  const stump = (sx: number, sy: number, ang: number, a = 1) => {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang);
    ctx.globalAlpha *= a;
    solid(ctx, (p) => p.rect(-3.4, -h, 6.8, h), { x: -3.4, y: -h, w: 6.8, h }, 'wood', '#e8d8b0', { line: 1.1, ink: INK });
    ctx.fillStyle = rgba('#fff8e8', 0.75);
    ctx.fillRect(0.6, -h, 1.8, h);
    ctx.restore();
  };
  const bail = (bx: number, by: number, ang: number) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(ang);
    solid(ctx, (p) => p.rect(-9, -2.4, 18, 4.8), { x: -9, y: -2.4, w: 18, h: 4.8 }, 'wood', '#e0c890', { line: 0.9, ink: INK });
    ctx.restore();
  };
  // standing (before the hit, and sprung back at the reset)
  if (k < 0 || t >= RESET) {
    if (front) return;
    const sp = t >= RESET ? sat((t - RESET) / 0.25) : 1;
    const boing = t >= RESET && t < RESET + 0.6 ? Math.sin((t - RESET) * 30) * 0.06 * (1 - (t - RESET) / 0.6) : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, sp);
    ctx.translate(-x, -y);
    for (const dx of [-14, 0, 14]) stump(x + dx, y, boing);
    ctx.restore();
    // the bails, dropping back onto the stumps at the reset
    const by = t >= RESET ? y - h - 2 - Math.max(0, 1 - (t - RESET - 0.2) / 0.35) * 60 : y - h - 2;
    if (t < RESET || t > RESET + 0.2) {
      bail(x - 7, by, 0);
      bail(x + 7, by, 0);
    }
    // its shadow on the pitch
    ctx.fillStyle = rgba('#3a3a20', 0.35);
    ctx.beginPath();
    ctx.moveTo(x + 16, y + 1);
    ctx.lineTo(x - 16, y + 1);
    ctx.lineTo(x - 40, y + 10);
    ctx.lineTo(x - 8, y + 10);
    ctx.closePath();
    ctx.fill();
    return;
  }
  if (!front) return;
  // the middle stump knocked flat back in the scorched ground, quivering; the off and leg stumps flung end over end, out
  // and up, falling back down off the sides
  const kn = Math.min(1, k / 0.08);
  stump(x, y, -0.62 * kn + Math.exp(-k * 5) * Math.sin(k * 40) * 0.1 * kn);
  for (const dx of [-14, 14]) {
    const sd = dx < 0 ? -1 : 1;
    const life = Math.min(k, 1.6);
    const sx = x + dx + sd * 200 * life;
    const sy = y - h * 0.5 - (300 - 260 * life) * life;
    if (sy > H + 60) continue;
    stump(sx, sy + h / 2, sd * life * 9);
  }
  // the bails: spinning high, coming down towards us and bouncing on the pitch
  for (const [i, sd] of [-1, 1].entries()) {
    const life = Math.min(k, 2.2);
    let bx = x + sd * (30 + 60 * life);
    const V = 250;
    const G = 210;
    let by = y - h - (V * life - G * life * life);
    const ground = 250 + i * 22;
    if (by > ground) {
      // a bounce
      const over = life - (V + Math.sqrt(V * V + 4 * G * (ground - y + h))) / (2 * G);
      by = ground - Math.max(0, Math.sin(Math.min(1, over / 0.5) * Math.PI)) * 30;
      bx = x + sd * (30 + 60 * life);
    }
    bail(bx, by, life * (i ? -14 : 12));
  }
}

/** A pepperoni: a deep red disc, its rim curled up and charred, flecks of fat, a grease sheen; painted once. */
const pepC = C.slot<HTMLCanvasElement>();
function pepSprite(): HTMLCanvasElement {
  if (pepC.v) return pepC.v;
  const [c, x] = makeCanvas(64, 64);
  const g = x.createRadialGradient(26, 24, 2, 32, 32, 30);
  g.addColorStop(0, '#e2503a');
  g.addColorStop(0.7, '#b02a1c');
  g.addColorStop(0.9, '#7a1810');
  g.addColorStop(1, '#3a0c08');
  x.fillStyle = g;
  x.beginPath();
  x.arc(32, 32, 30, 0, TAU);
  x.fill();
  // fat flecks
  for (let q = 0; q < 14; q++) {
    const a = hash(q + 90) * TAU;
    const r = Math.sqrt(hash(q + 91)) * 22;
    x.fillStyle = rgba('#f4c8a8', 0.85);
    x.beginPath();
    x.ellipse(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 2 + hash(q + 92) * 1.6, 1.4 + hash(q + 93), a, 0, TAU);
    x.fill();
  }
  // charred blisters on the rim
  for (let q = 0; q < 9; q++) {
    const a = (q / 9) * TAU + hash(q) * 0.4;
    x.fillStyle = rgba('#1a0604', 0.7);
    x.beginPath();
    x.arc(32 + Math.cos(a) * 26, 32 + Math.sin(a) * 26, 2.4 + hash(q + 5) * 2, 0, TAU);
    x.fill();
  }
  // the grease sheen
  const sh = x.createRadialGradient(40, 22, 1, 40, 22, 14);
  sh.addColorStop(0, rgba('#ffffff', 0.7));
  sh.addColorStop(1, rgba('#ffffff', 0));
  x.fillStyle = sh;
  x.fillRect(20, 6, 40, 34);
  x.strokeStyle = INK;
  x.lineWidth = 1.6;
  x.beginPath();
  x.arc(32, 32, 30, 0, TAU);
  x.stroke();
  return (pepC.v = c);
}

/** The meteor's smoke trail, hanging in the sky after the hit and drifting apart. */
function trail(ctx: Ctx, t: number): void {
  const k = t - HIT;
  if (k < 0 || k > 3) return;
  const ps = puffSprite();
  const a = (1 - k / 3) * 0.85;
  for (let q = 0; q < 10; q++) {
    const p = meteorAt(0.15 + (q / 10) * 0.75);
    const r = (12 + q * 2) * (1 + k * 0.5);
    ctx.globalAlpha = a * (0.4 + q / 16);
    ctx.drawImage(ps, p.x - r + k * 8, p.y - r - k * 6, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
}

/** The meteor: a blazing pepperoni, its fire streaming back along its path, smoke behind; the ground lit as it comes. */
function meteor(ctx: Ctx, t: number): void {
  const u = (t - STREAK) / (HIT - STREAK);
  if (u < 0 || u >= 1) return;
  const m = meteorAt(u);
  ctx.save();
  // the trail: smoke far back, then fire, then the white-hot head
  for (let q = 14; q >= 1; q--) {
    const uq = Math.max(0, u - q * 0.035);
    const p = meteorAt(uq);
    const a = 1 - q / 15;
    ctx.fillStyle = rgba('#6a6460', 0.22 * a);
    ctx.beginPath();
    ctx.arc(p.x + Math.sin(q * 1.7) * 4, p.y - 6 + Math.cos(q) * 4, (6 + q * 1.8) * p.s, 0, TAU);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'lighter';
  // the flame: a tapered tongue back along the path, white-hot at the head, orange, then red
  const back = meteorAt(Math.max(0, u - 0.3));
  const ang = Math.atan2(m.y - back.y, m.x - back.x);
  const len = Math.hypot(m.x - back.x, m.y - back.y) + 30;
  const hw = 34 * m.s;
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(ang);
  const fg = ctx.createLinearGradient(0, 0, -len, 0);
  fg.addColorStop(0, rgba('#fff4c0', 0.95));
  fg.addColorStop(0.15, rgba('#ffb030', 0.85));
  fg.addColorStop(0.5, rgba('#ff5a14', 0.5));
  fg.addColorStop(1, rgba('#a01a08', 0));
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(hw * 0.6, 0);
  ctx.quadraticCurveTo(hw * 0.4, -hw, 0, -hw);
  ctx.quadraticCurveTo(-len * 0.4, -hw * 0.7, -len, Math.sin(t * w(TAU * 6)) * 3);
  ctx.quadraticCurveTo(-len * 0.4, hw * 0.7, 0, hw);
  ctx.quadraticCurveTo(hw * 0.4, hw, hw * 0.6, 0);
  ctx.fill();
  ctx.restore();
  glowFast(ctx, m.x, m.y, 80 * m.s, '#ff9a40', 0.55);
  ctx.restore();
  // the pepperoni at its head, tumbling, its rim glowing white-hot
  const r = 30 * m.s;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, m.x, m.y, r * 1.5, '#ffd080', 0.8);
  ctx.restore();
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(t * 5);
  ctx.drawImage(pepSprite(), -r, -r * 0.8, r * 2, r * 1.6);
  ctx.restore();
}

/** The blast at the stumps: a white flash, a ball of fire swelling and lifting into smoke, clods of turf; the crater and
 *  the pepperoni sizzling in it until the smoke covers the reset. */
const smokeC = C.slot<HTMLCanvasElement>();
function puffSprite(): HTMLCanvasElement {
  if (smokeC.v) return smokeC.v;
  const [c, x] = makeCanvas(48, 48);
  const g = x.createRadialGradient(20, 18, 2, 24, 24, 23);
  g.addColorStop(0, rgba('#f0ece4', 1));
  g.addColorStop(0.6, rgba('#a8a49c', 0.8));
  g.addColorStop(1, rgba('#8a867e', 0));
  x.fillStyle = g;
  x.fillRect(0, 0, 48, 48);
  return (smokeC.v = c);
}

/** A billow of fire: a lit yellow core, orange body, a sooty red rim; painted once. */
const fireC = C.slot<HTMLCanvasElement>();
function fireSprite(): HTMLCanvasElement {
  if (fireC.v) return fireC.v;
  const [c, x] = makeCanvas(64, 64);
  const g = x.createRadialGradient(26, 24, 2, 32, 32, 31);
  g.addColorStop(0, '#fffbe0');
  g.addColorStop(0.25, '#ffd060');
  g.addColorStop(0.55, rgba('#ff8a20', 0.85));
  g.addColorStop(0.8, rgba('#d0401a', 0.35));
  g.addColorStop(1, rgba('#8a2a10', 0));
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return (fireC.v = c);
}

/** The pepperoni after the hit: bounced up out of the blast, spinning, down into the crater, where it sits and sizzles,
 *  spitting sparks of fat, till the smoke bank covers it at the reset. */
function pepperoni(ctx: Ctx, t: number): void {
  const k = t - HIT;
  if (k < 0 || t > RESET + 0.1) return;
  const { x, y } = WICKET;
  const fade = t > RESET - 0.3 ? sat(1 - (t - RESET + 0.3) / 0.4) : 1;
  let px = x;
  let py = y - 4;
  let rot = 0;
  let sq = 0.42;
  let hot = 0.35;
  if (k < 0.6) {
    const u = k / 0.6;
    px = x + u * 10;
    py = y - 4 - Math.sin(u * Math.PI) * 110;
    rot = -0.3 + u * 0.6;
    sq = 0.42 + 0.5 * Math.abs(Math.cos((u - 0.37) * Math.PI * 1.5)) * Math.sin(u * Math.PI);
    hot = 1;
  } else if (k < 0.8) {
    sq = 0.42 + Math.sin(((k - 0.6) / 0.2) * Math.PI) * 0.08;
    px = x + 10;
  } else px = x + 10;
  const r = k < 0.6 ? 32 : 22;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, px, py, r * 2.2, '#ff9a30', 0.7 * hot * fade);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(px, py);
  ctx.rotate(rot);
  ctx.drawImage(pepSprite(), -r, -r * sq, r * 2, r * 2 * sq);
  // its rim glowing hot
  ctx.strokeStyle = rgba('#ffb040', 0.8 * hot);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, r - 1, r * sq - 1, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
  if (k >= 0.6) {
    // spitting fat: sparks hopping off it
    for (let q = 0; q < 6; q++) {
      const ph = (t * cyc(1.3) + hash(q + 40)) % 1;
      const an = -Math.PI / 2 + (hash(q + 41) - 0.5) * 2.2;
      const sx = px + Math.cos(an) * ph * 26;
      const sy = py - 3 + Math.sin(an) * ph * 30 + ph * ph * 30;
      glowFast(ctx, sx, sy, 3, '#ffc060', fade * (1 - ph));
    }
  }
}

function blast(ctx: Ctx, t: number): void {
  const k = t - HIT;
  const { x, y, h } = WICKET;
  // the crater and its pepperoni, from the hit to the reset
  if (k >= 0 && t < RESET + 0.1) {
    const fade = t > RESET - 0.3 ? 1 - (t - RESET + 0.3) / 0.4 : 1;
    ctx.save();
    ctx.globalAlpha = sat(fade);
    const cg = ctx.createRadialGradient(x, y + 2, 2, x, y + 2, 46);
    cg.addColorStop(0, rgba('#1a1208', 0.85));
    cg.addColorStop(0.6, rgba('#3a2a10', 0.5));
    cg.addColorStop(1, rgba('#3a2a10', 0));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 46, 11, 0, 0, TAU);
    ctx.fill();
    // scorch rays fanning out over the pitch
    ctx.strokeStyle = rgba('#2a1a08', 0.45);
    ctx.lineCap = 'round';
    for (let q = 0; q < 11; q++) {
      const an = (q / 11) * TAU + 0.2;
      const L = 30 + hash(q + 60) * 34;
      ctx.lineWidth = 2.5 + hash(q + 61) * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(an) * 18, y + 2 + Math.sin(an) * 5);
      ctx.lineTo(x + Math.cos(an) * L, y + 2 + Math.sin(an) * L * 0.26);
      ctx.stroke();
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y, 46, '#ff7020', 0.5 + 0.15 * Math.sin(t * w(TAU * 4)));
    // embers glowing on the turf round it
    for (let q = 0; q < 8; q++) {
      const an = hash(q + 80) * TAU;
      const rr = 20 + hash(q + 81) * 30;
      glowFast(ctx, x + Math.cos(an) * rr, y + 3 + Math.sin(an) * rr * 0.26, 3.5, '#ffa040', 0.5 + 0.4 * Math.sin(t * w(TAU * (1 + (q % 3))) + q));
    }
    ctx.restore();
    // wisps of smoke curling off it
    for (let q = 0; q < 3; q++) {
      const ph = (t * cyc(0.9) + q / 3) % 1;
      ctx.fillStyle = rgba('#d8d4cc', 0.35 * Math.sin(ph * Math.PI));
      ctx.beginPath();
      ctx.arc(x + Math.sin(ph * 6 + q) * 6, y - 6 - ph * 40, 4 + ph * 8, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  if (k < 0 || k > 4) return;
  // the flash and the fireball (the pepperoni itself is drawn over it: pepperoni())
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (k < 0.12) {
    ctx.fillStyle = rgba('#fff8e0', 0.6 * (1 - k / 0.12));
    ctx.fillRect(0, 0, W, H);
  }
  if (k < 0.7) {
    const u = k / 0.7;
    glowFast(ctx, x, y - h * 0.4 - u * 30, 90 + u * 80, '#ff8a2a', 0.8 * (1 - u));
  }
  ctx.restore();
  // the fireball: billows swelling out of the crease in a dome and rolling up, darkening into the smoke
  if (k < 1.1) {
    const fs = fireSprite();
    const u = k / 1.1;
    for (let q = 0; q < 14; q++) {
      const an = Math.PI + (q / 13) * Math.PI;
      const sp = 0.2 + hash(q + 70) * 0.6;
      const rr = (24 + 56 * Math.sqrt(u)) * sp;
      const bx = x + Math.cos(an) * rr * 1.2;
      const by = y - 18 + Math.sin(an) * rr * 0.9 - u * u * 50;
      const br = (30 + 34 * Math.sqrt(u)) * (0.75 + hash(q + 71) * 0.5);
      ctx.globalAlpha = Math.min(1, (1 - u) * 1.6);
      ctx.drawImage(fs, bx - br, by - br, br * 2, br * 2);
    }
    ctx.globalAlpha = 1;
  }
  // the smoke: a column rising and spreading, then a low bank rolling over the crease that hides the reset
  const ps = puffSprite();
  for (let q = 0; q < 12; q++) {
    const kq = k - 0.15 - q * 0.04;
    if (kq < 0) continue;
    const life = 3.6;
    if (kq > life) continue;
    const u = kq / life;
    const sx = x + (hash(q) - 0.5) * 60 * (0.4 + u) + u * 20;
    const sy = y - h * 0.5 - u * 120 - hash(q + 3) * 30;
    const r = 22 + u * 50;
    ctx.globalAlpha = 0.7 * Math.sin(Math.min(1, u * 4) * Math.PI * 0.5) * (1 - u);
    ctx.drawImage(ps, sx - r, sy - r, r * 2, r * 2);
  }
  // the low bank at the crease, swelling over the reset
  const bank = Math.max(0, 1 - Math.abs(t - RESET) / 0.9);
  if (bank > 0) {
    for (let q = 0; q < 7; q++) {
      const sx = x - 90 + q * 30;
      const sy = y - 14 - (q % 2) * 10;
      const r = 26 + (q % 3) * 6;
      ctx.globalAlpha = 0.85 * bank;
      ctx.drawImage(ps, sx - r, sy - r, r * 2, r * 2);
    }
  }
  ctx.globalAlpha = 1;
  // clods of turf thrown out and falling
  for (let q = 0; q < 14; q++) {
    if (k > 1.4) break;
    const an = -Math.PI * 0.9 + hash(q + 50) * Math.PI * 0.8;
    const sp = 120 + hash(q + 51) * 180;
    const cx = x + Math.cos(an) * sp * k;
    const cy = y - 20 + Math.sin(an) * sp * k + 420 * k * k;
    if (cy > H) continue;
    ctx.fillStyle = q % 3 ? '#5a3a1a' : '#4a7a2a';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 3 + (q % 3), 2.4, k * 8 + q, 0, TAU);
    ctx.fill();
  }
}

/** The ground lit orange as the meteor comes in and in the blast. */
function glare(ctx: Ctx, t: number): void {
  const u = (t - STREAK) / (HIT - STREAK);
  let a = u > 0 && u < 1 ? u * u * 0.35 : 0;
  const k = t - HIT;
  if (k >= 0 && k < 1) a = Math.max(a, 0.5 * (1 - k));
  if (a < 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.scale(1, 0.35);
  glowFast(ctx, WICKET.x, (WICKET.y + 4) / 0.35, 260, '#ff9040', a);
  ctx.restore();
}

/** A foot's soft shadow on the grass, made once and stretched to each foot (its alpha set as it lifts). */
const footShadowC = C.slot<HTMLCanvasElement>();
function footShadow(): HTMLCanvasElement {
  if (footShadowC.v) return footShadowC.v;
  const [c, x] = makeCanvas(64, 64);
  const g = x.createRadialGradient(32, 32, 0.5, 32, 32, 32);
  g.addColorStop(0, rgba('#1a2a10', 0.62));
  g.addColorStop(0.55, rgba('#1a2a10', 0.4));
  g.addColorStop(1, rgba('#1a2a10', 0));
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return (footShadowC.v = c);
}

function foot(ctx: Ctx, P: Parts, i: number, t: number): void {
  const f = FEET[i];
  const s = footAt(i, t);
  const lf = s.hit ? P.hit[i] : P.rest[i];
  const up = s.lift * (f.w / 220);
  ctx.globalAlpha = 1 / (1 + up / 30);
  ctx.drawImage(footShadow(), s.x - 8 - f.w * 0.55, s.y + 2 - 7, f.w * 1.1, 14);
  ctx.globalAlpha = 1;
  drawLegColumn(ctx, lf, P.col[i], s, s.x, s.y, f.w, 260);
  drawLitFoot(ctx, lf, s, s.x, s.y, f.w);
  // the pad strapped over the shin, its foot over the ankle, running on up out of the picture
  ctx.save();
  ctx.translate(s.x, s.y - up);
  ctx.rotate(s.tilt);
  const pw = f.w * 0.86;
  const ph = pw * (110 / 64) * 1.2;
  const py = -f.w * PAD_AT - ph;
  // the whites above it: cream flannel, lit from the right, a pressed crease
  ctx.drawImage(P.whites, -pw * 0.46, py - 300 + 12, pw * 0.92, 300);
  ctx.drawImage(P.pad, -pw / 2, py, pw, ph);
  ctx.restore();
}

/** The clouds drifting (a soft lobe or two crossing the sky), whole loops. */
function drift(ctx: Ctx, t: number): void {
  const ps = puffSprite();
  for (let q = 0; q < 4; q++) {
    const ph = (t * cyc(0.05) + q / 4) % 1;
    const x = -80 + ph * (W + 160);
    const y = 30 + q * 16;
    ctx.globalAlpha = 0.35;
    ctx.drawImage(ps, x - 40, y - 14, 80, 28);
    ctx.drawImage(ps, x - 10, y - 20, 60, 30);
  }
  ctx.globalAlpha = 1;
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  drift(ctx, t);
  trail(ctx, t);
  bunting(ctx, t);
  glare(ctx, t);
  wicket(ctx, t, false);
  foot(ctx, P, 0, t);
  foot(ctx, P, 1, t);
  blast(ctx, t);
  pepperoni(ctx, t);
  wicket(ctx, t, true);
  meteor(ctx, t);
}

export const METEOR_CARD: CardSceneSpec = {
  id: 'meteor',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 170, r: 110 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fffaf0', 0.02, { warm: '#ffd890', cool: '#4a7ab8', a: 0.1 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#08100a', 0.55),
};

registerCardScene(METEOR_CARD, (k) => {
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
