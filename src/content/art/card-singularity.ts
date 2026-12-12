// Singularity's card (Legendary: full art, layered, tilting). The concept gate's pick (run 6, "the stopped hourglass"):
// a colossal hourglass stands half sunk in desert dunes at sunset, and in its lower bulb a crowd of feet scramble on the
// sand heap while the sand pours down on them. A singularity blinks into being in the hourglass's neck: time stops
// round it. The falling sand stops and hangs, gathered into a slowly turning shell of grains round the dark point
// (hanging, not drawn in), and every foot below freezes mid-scramble and looks up (every foot slowed). Then it gives:
// the point winks out and the whole hanging shell of sand drops on them at once in a burst (every foot hurt), they're
// knocked flying, the dust settles, they pick themselves up and the sand pours again.
//
// Far to near: the sunset sky and the far dunes (1), the near dunes round the glass (0.7), the hourglass's glass and
// its posts with the sand in it (0.5), the feet on the heap (0.45), the stream, the shell and the burst (0.35, live), the
// glass's front light over everything inside it. Reduced motion: the still (the shell hanging, the feet frozen,
// looking up).
//
// One loop, 7 s: pouring and scrambling; the point blinks in; the sand stops and hangs, the feet freeze; the drop and
// the burst; the dust settles; pouring again.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { billows } from '../../art/scene/fx';
import { SPLIT, glowFast } from '../../art/scene/kit';
import { sand } from '../../art/scene/materials';
import { skyLight, wideSky } from '../../art/scene/world';
import { rimLit } from '../../art/scene/burn';
import { STANCES, type Stance, drawFigure } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { H, W } from './cardSky';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('singularity');

const LOOP = 7;
const HORIZON = 236;
const SKY = { horizon: HORIZON, kind: 'dusk' as const, light: [0.16, -0.12] as [number, number] };
const LT = skyLight({ x: 0, y: 0, w: W, h: HORIZON }, SKY);
/** The hourglass: its axis, its neck (the singularity's place), the lower bulb's widest point and the heap's peak. */
const AX = 284;
const NECK = { y: 148, w: 8 };
const BULB = { y: 318, w: 150 };
const PEAK = { y: 262 };

/** The lower bulb's half-width at y (a rounded bulb flaring from the neck). */
function lowerHalf(y: number): number {
  const t = (y - NECK.y) / (BULB.y - NECK.y);
  if (t <= 0) return NECK.w;
  if (t >= 1) return BULB.w * Math.sqrt(Math.max(0, 1 - ((y - BULB.y) / 165) ** 2));
  // (a neck that flares out in a trumpet, then the bulb's round shoulder)
  return NECK.w + (BULB.w - NECK.w) * Math.sin((t * Math.PI) / 2) ** 1.6;
}
/** The upper bulb's half-width at y (it narrows down to the neck from above the card). */
function upperHalf(y: number): number {
  const t = (NECK.y - y) / 160;
  if (t <= 0) return NECK.w;
  return NECK.w + (BULB.w - NECK.w) * Math.sin(Math.min(1, t) * (Math.PI / 2)) ** 1.6;
}
/** The glass's outline: both bulbs, the neck between (made once: it never changes). */
const glassCache = C.slot<Path2D>();
function glassPath(): Path2D {
  if (glassCache.v) return glassCache.v;
  const p = new Path2D();
  p.moveTo(AX - upperHalf(-120), -120);
  for (let y = -120; y <= NECK.y; y += 3) p.lineTo(AX - upperHalf(y), y);
  for (let y = NECK.y; y <= BULB.y + 166; y += 3) p.lineTo(AX - lowerHalf(y), y);
  for (let y = BULB.y + 166; y >= NECK.y; y -= 3) p.lineTo(AX + lowerHalf(y), y);
  for (let y = NECK.y; y >= -120; y -= 3) p.lineTo(AX + upperHalf(y), y);
  p.closePath();
  glassCache.v = p;
  return p;
}

/** The sand heap's surface in the lower bulb at x (a cone under the stream, slumping to the glass). */
const heapY = (x: number) => PEAK.y + Math.abs(x - AX) * 0.24 + Math.sin(x * 0.05) * 2.5 + Math.sin(x * 0.13 + 1) * 1.2;

// ——— the world: a sunset over dunes ———

function dune(ctx: Ctx, r: () => number, y0: number, amp: number, phase: number, base: string, depth: number): void {
  const p = new Path2D();
  p.moveTo(-10, H + 10);
  const crest = (x: number) => y0 - amp * (0.6 + 0.4 * Math.sin(x * 0.011 + phase)) * (0.7 + 0.3 * Math.sin(x * 0.029 + phase * 2));
  for (let x = -10; x <= W + 10; x += 4) p.lineTo(x, crest(x));
  p.lineTo(W + 10, H + 10);
  p.closePath();
  ctx.save();
  ctx.clip(p);
  const col = mix(base, LT.air.color, depth);
  sand(ctx, r, { x: -10, y: y0 - amp - 4, w: W + 20, h: H - y0 + amp + 14 }, col, { ripples: Math.round(30 * (1 - depth)), seed: Math.round(phase * 10) });
  // (the sun low on the left: each dune's face towards it gold, its far side in violet shade)
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, rgba('#ffc078', 0.28 * (1 - depth)));
  g.addColorStop(0.55, rgba('#ffc078', 0));
  g.addColorStop(1, rgba('#3a2050', 0.35 * (1 - depth * 0.6)));
  ctx.fillStyle = g;
  ctx.fillRect(0, y0 - amp - 10, W, H);
  ctx.restore();
  // (its crest caught by the sun)
  ctx.strokeStyle = rgba('#ffd8a0', 0.4 * (1 - depth));
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let x = -10; x <= W * 0.6; x += 4) (x === -10 ? ctx.moveTo(x, crest(x)) : ctx.lineTo(x, crest(x)));
  ctx.stroke();
}

// ——— the feet on the heap ———

interface Climber {
  id: string;
  x: number;
  w: number;
  /** Its scramble's beat (0…1 offset). */
  ph: number;
  /** How far down the heap's near face it stands (0: on the crest line; more: nearer us, lower). */
  dz: number;
}
/** The crowd in the lower bulb, in two ranks on the heap either side of the stream: the back rank on its crest, the
 *  front rank on its near face, bigger. */
const CLIMBERS: Climber[] = [
  { id: 'baby', x: 214, w: 38, ph: 0.4, dz: 0 },
  { id: 'garlicgary', x: 256, w: 40, ph: 0.7, dz: 0 },
  { id: 'tony', x: 316, w: 42, ph: 0.95, dz: 0 },
  { id: 'clara', x: 356, w: 38, ph: 0.15, dz: 0 },
  { id: 'tina', x: 182, w: 52, ph: 0.1, dz: 16 },
  { id: 'bob', x: 240, w: 56, ph: 0.55, dz: 22 },
  { id: 'harold', x: 330, w: 56, ph: 0.3, dz: 22 },
  { id: 'patty', x: 386, w: 50, ph: 0.8, dz: 16 },
];
const footY = (c: Climber) => heapY(c.x) + 2 + c.dz;

const figCache = C.map<string, HTMLCanvasElement>();
/** A climber's canvas size (known without painting it: the spec's sprite boxes are made when the module loads). */
const figBox = (c: Climber) => ({ x: 0, y: 0, w: Math.round(c.w * 1.7), h: Math.round(c.w * 2.2) });
/** A climber in a stance on a canvas of its own (its sole's contact at the canvas's bottom centre), lit by the sunset
 *  through the glass from the left, the sky's violet in its shade. */
function figImg(c: Climber, st: Stance, key: string): HTMLCanvasElement {
  const k = `${c.id}:${key}`;
  const got = figCache.get(k);
  if (got) return got;
  const { w: cw, h: ch } = figBox(c);
  const [cv, x] = makeCanvas(cw, ch);
  drawFigure(x, c.id, st, cw / 2, ch - c.w * 0.12, c.w, { leg: ch });
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, 0, cw, 0);
  g.addColorStop(0, 'rgba(255,190,120,0.16)');
  g.addColorStop(0.5, 'rgba(255,190,120,0)');
  g.addColorStop(1, 'rgba(60,30,90,0.35)');
  x.fillStyle = g;
  x.fillRect(0, 0, cw, ch);
  x.globalCompositeOperation = 'destination-out';
  const lg = x.createLinearGradient(0, 0, 0, ch * 0.6);
  lg.addColorStop(0, 'rgba(0,0,0,1)');
  lg.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = lg;
  x.fillRect(0, 0, cw, ch * 0.6);
  const lit = rimLit(cv, [{ from: [-1, -0.4], col: '#ffc080', w: 2, soft: 1, a: 0.8 }]);
  figCache.set(k, lit);
  return lit;
}
const scrambleImg = (c: Climber) => figImg(c, STANCES.stomp, 'stomp');
const aweImg = (c: Climber) => figImg(c, STANCES.awe, 'awe');

/** A climber at its place: lifted, tilted, squashed. */
function drawClimber(ctx: Ctx, c: Climber, img: HTMLCanvasElement, lift: number, tilt: number, sy = 1): void {
  const y = footY(c);
  // (its shadow on the sand, shrinking as it's lifted)
  ctx.fillStyle = rgba('#2a1420', 0.35 * Math.max(0.2, 1 - lift / 60));
  ctx.beginPath();
  ctx.ellipse(c.x + c.w * 0.12, y + 1, c.w * 0.5 * Math.max(0.4, 1 - lift / 80), c.w * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(c.x, y - lift);
  ctx.rotate(tilt);
  ctx.scale(1 / Math.sqrt(sy), sy);
  ctx.drawImage(img, -img.width / 2, -img.height + c.w * 0.12);
  ctx.restore();
}

// ——— the glass ———

/** The glass's back: the world through it a little darker and cooler, its far wall's light. */
function glassBack(ctx: Ctx): void {
  const p = glassPath();
  ctx.save();
  ctx.clip(p);
  ctx.fillStyle = rgba('#20142a', 0.14);
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/** The sand: what's left in the upper bulb (a funnel dipping to the neck) and the heap in the lower. */
function sandInGlass(ctx: Ctx, r: () => number): void {
  const p = glassPath();
  ctx.save();
  ctx.clip(p);
  // the upper bulb's sand, its surface dipping in a funnel to the neck
  const up = new Path2D();
  up.moveTo(AX - 300, -10);
  for (let x = AX - 300; x <= AX + 300; x += 4) up.lineTo(x, 66 + Math.max(0, 34 - Math.abs(x - AX) * 0.45) ** 1.2 * 0.6);
  up.lineTo(AX + 300, NECK.y + 4);
  up.lineTo(AX - 300, NECK.y + 4);
  up.closePath();
  ctx.save();
  ctx.clip(up);
  sand(ctx, r, { x: AX - 260, y: -20, w: 520, h: NECK.y + 30 }, '#f0d8a8', { ripples: 0, seed: 3 });
  ctx.restore();
  // the heap
  const heap = new Path2D();
  heap.moveTo(AX - 300, H + 20);
  for (let x = AX - 300; x <= AX + 300; x += 4) heap.lineTo(x, heapY(x));
  heap.lineTo(AX + 300, H + 20);
  heap.closePath();
  ctx.save();
  ctx.clip(heap);
  sand(ctx, r, { x: AX - 260, y: PEAK.y - 6, w: 520, h: H - PEAK.y + 10 }, '#d8ac74', { ripples: 70, seed: 7, sparkle: 1.2 });
  // (the heap's left slope towards the sun gold, its right in the glass's shade)
  const g = ctx.createLinearGradient(AX - 200, 0, AX + 200, 0);
  g.addColorStop(0, rgba('#ffd090', 0.25));
  g.addColorStop(0.5, rgba('#ffd090', 0));
  g.addColorStop(1, rgba('#3a1a40', 0.35));
  ctx.fillStyle = g;
  ctx.fillRect(0, PEAK.y - 10, W, H);
  // (deeper in the bulb, darker: the glass's own shade and the heap's weight)
  const dg = ctx.createLinearGradient(0, PEAK.y, 0, BULB.y + 160);
  dg.addColorStop(0, rgba('#5a3020', 0));
  dg.addColorStop(1, rgba('#4a2418', 0.6));
  ctx.fillStyle = dg;
  ctx.fillRect(0, PEAK.y, W, H);
  ctx.restore();
  // the heap's surface: a lit lip along it, its shadow just under
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = rgba('#fff0c8', 0.6);
  ctx.beginPath();
  for (let x = AX - 300; x <= AX + 300; x += 4) (x === AX - 300 ? ctx.moveTo(x, heapY(x)) : ctx.lineTo(x, heapY(x)));
  ctx.stroke();
  ctx.restore();
}

/** The glass's front: its edge thick and bright, the sunset's highlights in long streaks down each bulb, the far side's
 *  rim of light, a faint reflection over it all. */
function glassFront(ctx: Ctx): void {
  const p = glassPath();
  ctx.save();
  ctx.clip(p);
  // (the thickness of the glass along its edges: darker, then a bright line inside)
  ctx.strokeStyle = rgba('#1a0e18', 0.45);
  ctx.lineWidth = 16;
  ctx.stroke(p);
  ctx.strokeStyle = rgba('#ffe8c8', 0.35);
  ctx.lineWidth = 2.4;
  ctx.stroke(p);
  // highlights: long soft streaks following the bulbs' curve on the sun's side, a sharp one inside it
  for (const [dx, wd, a] of [
    [-0.72, 26, 0.12],
    [-0.62, 6, 0.32],
    [0.8, 12, 0.08],
  ]) {
    ctx.strokeStyle = rgba('#fff0d8', a);
    ctx.lineWidth = wd;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let y = NECK.y + 30; y <= BULB.y + 140; y += 6) {
      const x = AX + lowerHalf(y) * dx;
      if (y === NECK.y + 30) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.beginPath();
    for (let y = -20; y <= NECK.y - 24; y += 6) {
      const x = AX + upperHalf(y) * dx;
      if (y === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  // (its outer edge: a hard bright line on the sun side, dark on the other)
  ctx.save();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = rgba('#ffd8a8', 0.55);
  ctx.stroke(p);
  ctx.restore();
}

/** The frame's posts: two turned wooden posts either side of the glass, rising out of the sand, lit on the sun's side. */
/** The top of the hourglass's base, half sunk in the dune. */
const PLINTH = 476;

/** The base: a slab of dark wood half sunk in the sand, its top edge lit, its shadow on the dune. */
function plinth(ctx: Ctx): void {
  const x0 = AX - BULB.w - 52;
  const x1 = AX + BULB.w + 52;
  ctx.fillStyle = rgba('#3a1c20', 0.4);
  ctx.beginPath();
  ctx.ellipse((x0 + x1) / 2 + 40, PLINTH + 40, (x1 - x0) * 0.6, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(0, PLINTH, 0, PLINTH + 50);
  g.addColorStop(0, '#9a5a30');
  g.addColorStop(0.15, '#5a2e1a');
  g.addColorStop(1, '#2a140e');
  ctx.fillStyle = g;
  ctx.fillRect(x0, PLINTH, x1 - x0, 50);
  ctx.fillStyle = rgba('#ffc888', 0.5);
  ctx.fillRect(x0, PLINTH, x1 - x0, 2);
  // (the sand drifted up against it)
  ctx.fillStyle = '#c89260';
  ctx.beginPath();
  ctx.moveTo(x0 - 40, PLINTH + 52);
  ctx.quadraticCurveTo((x0 + x1) / 2, PLINTH + 22, x1 + 40, PLINTH + 52);
  ctx.lineTo(x1 + 40, H + 10);
  ctx.lineTo(x0 - 40, H + 10);
  ctx.closePath();
  ctx.fill();
}

function posts(ctx: Ctx): void {
  for (const x of [AX - BULB.w - 34, AX + BULB.w + 34]) {
    const g = ctx.createLinearGradient(x - 12, 0, x + 12, 0);
    g.addColorStop(0, '#c8844a');
    g.addColorStop(0.35, '#8a4e2a');
    g.addColorStop(1, '#2a140e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.rect(x - 11, -10, 22, PLINTH + 10);
    ctx.fill();
    // (turned rings along it)
    for (let y = 30; y < PLINTH; y += 70) {
      ctx.fillStyle = 'rgba(30,14,10,0.5)';
      ctx.fillRect(x - 13, y, 26, 4);
      ctx.fillStyle = 'rgba(255,200,140,0.35)';
      ctx.fillRect(x - 13, y - 2, 26, 2);
    }
  }
}

// ——— the sand that falls, hangs, drops ———

/** The stream's grains (each its own place along it and its own wobble). */
const STREAM = 70;
/** The shell's grains: spread over a sphere round the point (a golden spiral), turning slowly. */
const SHELL = 520;
const SHELL_R = 44;
/** A grain's colours by how near it is (its body in shade, its lit side): a few steps, worked out once. */
const GRAIN_SHADES = 8;
const GRAIN_BODY = Array.from({ length: GRAIN_SHADES }, (_, i) => mix('#6a3e24', '#d8a060', 0.25 + ((i + 0.5) / GRAIN_SHADES) * 0.6));
const GRAIN_LIT = Array.from({ length: GRAIN_SHADES }, (_, i) => mix('#ffd8a0', '#fff4dc', (i + 0.5) / GRAIN_SHADES));
const shellPts = Array.from({ length: SHELL }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / SHELL;
  const r = Math.sqrt(1 - y * y);
  const a = i * 2.39996;
  return [Math.cos(a) * r, y, Math.sin(a) * r] as const;
});
/** Where the shell hangs (its centre: just under the neck, the point inside it). */
const SHELL_C = { x: AX, y: NECK.y + SHELL_R + 6 };

/** When things happen (seconds in the loop). */
const T = {
  /** The point blinks in. */
  point: 2.1,
  /** The sand stops; the shell gathers. */
  stop: 2.35,
  gathered: 3.1,
  /** It gives: the drop. */
  drop: 4.7,
  /** The burst on the heap. */
  hit: 5.05,
  /** The stream pours again. */
  pour: 5.7,
};
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (i: number, k: number) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The falling stream at time t (s): thick at the neck, grains scattering a little as they fall, splashing at the
 *  heap. `cut`: the stream's top has stopped here (y), grains below still falling; `on`: how much of it pours. */
function stream(ctx: Ctx, t: number, on: number, cut: number): void {
  if (on <= 0) return;
  const top = Math.max(NECK.y, cut);
  const bot = PEAK.y;
  if (top < bot) {
    // the body of the stream: a narrow bright band
    const g = ctx.createLinearGradient(0, top, 0, bot);
    g.addColorStop(0, rgba('#e8b878', 0.95 * on));
    g.addColorStop(1, rgba('#c89050', 0.8 * on));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(AX - 3.5, top);
    ctx.lineTo(AX + 3.5, top);
    ctx.lineTo(AX + 5, bot);
    ctx.lineTo(AX - 5, bot);
    ctx.closePath();
    ctx.fill();
  }
  // grains along it, falling
  ctx.fillStyle = rgba('#f4d098', 0.9 * on);
  for (let i = 0; i < STREAM; i++) {
    const p = (hash(i, 1) + t * (11 / LOOP)) % 1;
    const y = NECK.y + p * p * (bot - NECK.y);
    if (y < top) continue;
    const x = AX + (hash(i, 2) - 0.5) * (3 + p * 10);
    ctx.fillRect(x, y, 1.6, 2.2);
  }
  // the splash where it lands: a little crown of grains, a puff
  ctx.fillStyle = rgba('#e8c088', 0.7 * on);
  for (let i = 0; i < 12; i++) {
    const p = (hash(i, 5) + t * 3) % 1;
    const a = Math.PI * (0.1 + hash(i, 6) * 0.8);
    ctx.fillRect(AX - Math.cos(a) * p * 16, PEAK.y - Math.sin(a) * p * 10 + p * p * 8, 1.4, 1.4);
  }
}

/** The shell: its grains hanging round the point, turning slowly (gathered `g` of the way from the stream), or falling
 *  (`fall` seconds into the drop). */
function shell(ctx: Ctx, t: number, g: number, fall: number): void {
  const rot = t * 0.5;
  const tilt = 0.35;
  ctx.save();
  for (let i = 0; i < SHELL; i++) {
    const [px, py, pz] = shellPts[i];
    // (turned about its upright axis, tipped towards us)
    const cx = px * Math.cos(rot) - pz * Math.sin(rot);
    const cz = px * Math.sin(rot) + pz * Math.cos(rot);
    const cy = py * Math.cos(tilt) - cz * Math.sin(tilt);
    const dz = py * Math.sin(tilt) + cz * Math.cos(tilt);
    let x = SHELL_C.x + cx * SHELL_R * (0.86 + hash(i, 41) * 0.24);
    let y = SHELL_C.y + cy * SHELL_R * (0.86 + hash(i, 41) * 0.24);
    // gathering: from its place in the stream (falling) out to the shell
    const k = sstep(0, 1, g * 1.15 - hash(i, 9) * 0.15);
    const sy = NECK.y + hash(i, 10) * (PEAK.y - NECK.y);
    x = AX + (x - AX) * k + (hash(i, 11) - 0.5) * 4 * (1 - k);
    y = sy + (y - sy) * k;
    // falling: dropping as one mass, spreading as it goes
    if (fall > 0) {
      const ff = Math.max(0, fall - hash(i, 44) * 0.08);
      y += 0.5 * 1500 * ff * ff;
      x += (x - AX) * ff * 1.2 + (hash(i, 45) - 0.5) * ff * 60;
    }
    if (y > heapY(x) + 2) continue;
    // a grain: its size its own, nearer ones bigger and brighter; its body in shade, its sunward side lit (the sun low
    // on the left), the odd one catching the sun in a glint
    const near = (dz + 1) / 2;
    const s = (1.6 + near * 2.2) * (0.7 + hash(i, 42) * 0.7);
    // (falling, the grains run together into clumps: bigger)
    const r0 = (s / 2) * (fall > 0 ? 1.6 : 1);
    const shadeI = Math.min(GRAIN_SHADES - 1, Math.floor(near * GRAIN_SHADES));
    ctx.fillStyle = GRAIN_BODY[shadeI];
    ctx.beginPath();
    ctx.arc(x, y, r0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = GRAIN_LIT[shadeI];
    ctx.fillRect(x - r0, y - r0, r0 * 1.1, r0 * 1.1);
    if (hash(i, 43) < 0.04 * (0.5 + near)) {
      ctx.fillStyle = rgba('#ffffff', 0.5 + 0.5 * Math.abs(Math.sin(t * 5 + i)));
      ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
    }
  }
  ctx.restore();
}

/** The singularity: a dark point with the light bent round it (a ring), flickering in, holding, winking out. */
function point(ctx: Ctx, a: number, t: number): void {
  if (a <= 0) return;
  const x = AX;
  const y = SHELL_C.y;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x, y, 26 * a, '#ffd8a0', 0.35 * a);
  ctx.restore();
  // (a soft dark core: the light round it bent away, darkest at its heart)
  const g = ctx.createRadialGradient(x, y, 0, x, y, 9 * a);
  g.addColorStop(0, rgba('#000000', 0.98 * a));
  g.addColorStop(0.45, rgba('#000000', 0.9 * a));
  g.addColorStop(1, rgba('#1a0810', 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - 10, y - 10, 20, 20);
  ctx.strokeStyle = rgba('#fff4e0', 0.8 * a * (0.8 + 0.2 * Math.sin(t * 40)));
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, 6.5 * a, 0, Math.PI * 2);
  ctx.stroke();
}

// ——— the still: the shell hanging, the point in it, the feet frozen looking up ———

function stillMoment(ctx: Ctx): void {
  for (const c of CLIMBERS) drawClimber(ctx, c, aweImg(c), 0, 0);
  // the last of the stream below the stop, falling away
  stream(ctx, 3.0, 1, PEAK.y - 30);
  shell(ctx, 3.6, 1, 0);
  point(ctx, 1, 0);
  glassFront(ctx);
}

// ——— the card ———

export const SINGULARITY_CARD: CardSceneSpec = {
  id: 'singularity',
  frame: 'full',
  motion: 'tilt',
  focus: { x: AX, y: 196, r: 100 },
  budget: 6 * 1048576,
  layers: [
    {
      id: 'sky',
      depth: 1,
      box: { x: 0, y: 0, w: W, h: HORIZON + 6 },
      draw(ctx, r) {
        wideSky(ctx, r, { x: 0, y: 0, w: W, h: HORIZON }, SKY);
      },
    },
    {
      id: 'dunes',
      depth: 0.75,
      box: { x: 0, y: HORIZON - 60, w: W, h: H - HORIZON + 60 },
      draw(ctx, r) {
        dune(ctx, r, HORIZON + 2, 26, 1.3, '#c88a58', 0.6);
        dune(ctx, r, HORIZON + 30, 34, 2.9, '#d49860', 0.35);
        dune(ctx, r, HORIZON + 90, 50, 4.1, '#d8a066', 0.1);
      },
    },
    {
      id: 'glass',
      depth: 0.5,
      draw(ctx, r) {
        plinth(ctx);
        posts(ctx);
        glassBack(ctx);
        sandInGlass(ctx, r);
      },
    },
    {
      // the feet frozen, the shell hanging, the glass's front (live, the top drawing plays all of it)
      id: 'moment', stillOnly: true,
      depth: 0.45,
      motion: 'sprite',
      box: { x: 0, y: 0, w: W, h: H },
      draw(ctx) {
        stillMoment(ctx);
      },
    },
    ...CLIMBERS.flatMap((c) => [
      { id: `a-${c.id}`, depth: 0.45, motion: 'sprite' as const, liveOnly: true, box: figBox(c), draw: (ctx: Ctx) => ctx.drawImage(aweImg(c), 0, 0) },
      { id: `s-${c.id}`, depth: 0.45, motion: 'sprite' as const, liveOnly: true, box: figBox(c), draw: (ctx: Ctx) => ctx.drawImage(scrambleImg(c), 0, 0) },
    ]),
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffc090', 0.05, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.45, '#140a10', 0.5),
};

/** A canvas of a sprite's image. */
function canvasOf(img: CanvasImageSource, w0: number, h0: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(w0, h0);
  x.drawImage(img, 0, 0, w0, h0);
  return c;
}

registerCardScene(SINGULARITY_CARD, (k) => {
  const moment = k.sprite('moment');
  moment.visible = k.calm;
  for (const c of CLIMBERS) {
    for (const [p, key] of [
      ['a', 'awe'],
      ['s', 'stomp'],
    ] as const) {
      const i = k.image(`${p}-${c.id}`);
      figCache.set(`${c.id}:${key}`, canvasOf(i.img, i.box.w, i.box.h));
    }
  }
  const dust = billows('#d8b080', true);
  let t = 0;
  return {
    loop: LOOP,
    update(_dt, tt) {
      moment.visible = k.calm;
      t = ((tt % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      const u = t / LOOP;
      ctx.save();
      ctx.translate(...k.shift(0.45));
      // (the impact shakes the glass and all in it)
      const sh = t > T.hit && t < T.hit + 0.4 ? Math.sin((t - T.hit) * 70) * (1 - (t - T.hit) / 0.4) * 3 : 0;
      ctx.translate(sh, 0);
      // time slowing round the point: the feet's scramble runs at this rate (1, then nearly 0, then back)
      const slow = sstep(T.stop - 0.1, T.gathered, t) * (1 - sstep(T.drop, T.drop + 0.05, t));
      const knocked = (c: Climber) => {
        const d = t - T.hit - Math.abs(c.x - AX) * 0.0012;
        return d > 0 && d < 1.3 ? d : -1;
      };
      for (const c of [...CLIMBERS].sort((a, b) => a.dz - b.dz)) {
        const kd = knocked(c);
        if (kd >= 0) {
          // knocked flying by the burst, landing, picking itself up
          const fly = kd < 0.55 ? Math.sin((kd / 0.55) * Math.PI) : 0;
          const side = c.x < AX ? -1 : 1;
          const down = kd > 0.55 && kd < 1.0 ? 1 - (kd - 0.55) / 0.45 : 0;
          drawClimber(ctx, c, aweImg(c), fly * c.w * 0.7, side * (fly * 0.6 + down * 1.1), 1);
          continue;
        }
        // scrambling (hopping on its beat, eight a loop: seamless), slowed and frozen while time stops, looking up
        const beat = (u * 8 + c.ph) % 1;
        const hop = Math.abs(Math.sin(beat * Math.PI)) * (1 - slow);
        const frozen = slow > 0.5;
        // (frozen, each still trembles a hair and leans back a little more, looking up at it)
        const held = slow * (Math.sin(t * 2.3 + c.ph * 7) * 0.03 - 0.04) + slow * Math.sin(t * 29 + c.ph * 11) * 0.008;
        drawClimber(ctx, c, frozen ? aweImg(c) : scrambleImg(c), hop * c.w * 0.18 + slow * (1 + Math.sin(t * 1.7 + c.ph * 5)) * 1.2, Math.sin(beat * Math.PI * 2) * 0.08 * (1 - slow) + held, 1 - hop * 0.04);
      }
      // the stream: pouring; its top stopped at the neck when the point comes (the rest falls away); pouring again
      const cut = t > T.stop && t < T.pour ? NECK.y + (t - T.stop) ** 2 * 900 : NECK.y;
      const on = t < T.pour ? 1 : sstep(T.pour, T.pour + 0.25, t);
      if (!(t > T.stop && cut > PEAK.y && t < T.pour)) stream(ctx, t, on, t >= T.pour ? NECK.y : cut);
      // the shell: gathering, hanging and turning, then dropping
      if (t > T.stop && t < T.hit + 0.2) shell(ctx, t, sstep(T.stop, T.gathered, t), Math.max(0, t - T.drop));
      // the point: flickering in, holding, winking out as it gives
      const pa = t > T.point && t < T.drop + 0.05 ? sstep(T.point, T.point + 0.15, t) * (t < T.stop ? (Math.sin(t * 70) > 0 ? 1 : 0.3) : 1) * (1 - sstep(T.drop - 0.05, T.drop + 0.05, t)) : 0;
      point(ctx, pa, t);
      // the burst on the heap: sand thrown up, a cloud of dust spreading and settling
      const b = t - T.hit;
      if (b > 0 && b < 1.8) {
        const k1 = b / 1.8;
        ctx.fillStyle = rgba('#f0c890', 0.9 * (1 - k1));
        for (let i = 0; i < 150; i++) {
          const a = Math.PI * (0.05 + hash(i, 31) * 0.9);
          const v = 120 + hash(i, 32) * 220;
          const x = AX - Math.cos(a) * v * b;
          const y = PEAK.y - Math.sin(a) * v * b * 0.8 + 260 * b * b;
          if (y > heapY(x) + 4) continue;
          ctx.fillRect(x, y, 2.6, 2.6);
        }
        for (let i = 0; i < 9; i++) {
          const rad = 40 + k1 * 110 + hash(i, 33) * 30;
          ctx.globalAlpha = 0.8 * Math.sin(Math.min(1, k1 * 1.4) * Math.PI);
          const dx = (hash(i, 34) - 0.5) * 260 * Math.min(1, k1 * 2);
          ctx.drawImage(dust[i % dust.length], AX + dx - rad, PEAK.y + 10 - rad * 0.8 - k1 * 30, rad * 2, rad * 1.4);
        }
        ctx.globalAlpha = 1;
      }
      glassFront(ctx);
      // (the impact: the glass flashes with the sun thrown off the burst)
      const fl = t > T.hit && t < T.hit + 0.1 ? 1 - (t - T.hit) / 0.1 : 0;
      if (fl > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rgba('#ffd0a0', 0.15 * fl);
        ctx.fill(glassPath());
        ctx.restore();
      }
      ctx.restore();
    },
  };
});
