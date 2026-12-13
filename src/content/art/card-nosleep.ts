// No Sleep's card (Epic: a window, always moving): counting feet (the Epic gate, NS1). A dreamy night pasture: a deep
// blue sky going lilac low down, small stars, soft clouds drifting (one of them a sheep), rolling hills; cloud-sheep
// asleep in the grass behind; a path of fireflies winding away; a short run of wooden fence across the meadow. Feet
// hop along and over the fence one after another, the way sleepers count sheep: hop, hop, over. The third doesn't
// make it: it clips the top rail, bonks back, sits wobbling dizzy with stars going round it and its Zs blowing away
// on the night air, then gathers itself and hops on over, the next foot already waiting.
//
// Far to near: the sky, the hills, the sheep, the path, the fence, the grass: painted once. Live: the feet, the
// stars and Zs, the fireflies, the drifting clouds.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow, lightPool, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { skyFill, stars } from '../../art/scene/sky';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('nosleep');

const W = 560;
const H = 300;
const LOOP = 8;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (x: number) => x * x * (3 - 2 * x);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The horizon (the hills' feet), the ground the feet hop along. */
const HOR = 150;
const GROUND = 262;
/** The fence: its run, its top rail. */
const FENCE = { x0: 206, x1: 354, top: 190 };
const MID = (FENCE.x0 + FENCE.x1) / 2;
/** The four feet: who, when each sets off (s), how big. The third is the one that bonks. */
const FEET = [
  { id: 'patty', start: 0, w: 70 },
  { id: 'sneaker', start: 1.7, w: 70 },
  { id: 'bob', start: 3.4, w: 74 },
  { id: 'flipflop', start: 6.0, w: 68 },
];
const BONKER = 2;
/** A hop along: crossing the card takes this long. */
const CROSS = 3.6;
const X0 = -50;
const X1 = 610;
const STILL_T = 5.9;

// ——— the world ———

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: HOR + 20 }, [
    [0, '#0e1440'],
    [0.5, '#2a2a6a'],
    [0.85, '#6a5a9a'],
    [1, '#9a80b8'],
  ]);
  stars(ctx, r, { x: 0, y: 0, w: W, h: HOR - 30 }, 110, '#e8e8ff');
  // a few brighter, twinkling-crossed
  for (let i = 0; i < 7; i++) {
    const x = 30 + r() * 500;
    const y = 10 + r() * 90;
    glowFast(ctx, x, y, 6, '#e0e0ff', 0.6);
    ctx.strokeStyle = rgba('#ffffff', 0.7);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.lineTo(x + 4, y);
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x, y + 4);
    ctx.stroke();
  }
  // a soft light from the hidden moon, high off the top right: no disc, just its glow
  lightPool(ctx, 520, -20, 220, 120, '#b8b0ff', 0.3, 'screen');
  // the hills, far to near, lilac to deep blue, a cool rim along their crests
  const hills: [number, string, number][] = [
    [HOR - 26, '#5a4a88', 22],
    [HOR - 10, '#3a3a72', 30],
    [HOR + 6, '#2a3060', 34],
  ];
  for (const [j, [base, col, h]] of hills.entries()) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, base + 30);
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, base - Math.sin(x * 0.012 + j * 2) * h * 0.5 - Math.sin(x * 0.031 + j) * h * 0.25);
    ctx.lineTo(W, base + 40);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#c8b8ff', 0.25 - j * 0.05);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 8) {
      const y = base - Math.sin(x * 0.012 + j * 2) * h * 0.5 - Math.sin(x * 0.031 + j) * h * 0.25;
      if (x) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
}

/** A cloud-sheep: a soft woolly body of puffs, a dark little face and ears, stubby legs (tucked when asleep). */
function sheep(ctx: Ctx, x: number, y: number, s: number, asleep: boolean, light = 1, face = '#2a2440'): void {
  if (asleep) groundShadow(ctx, x + s * 0.1, y + s * 0.42, s * 0.75, s * 0.12, 0.45, '#0a0a20');
  else {
    ctx.fillStyle = face;
    for (const lx of [-0.4, -0.15, 0.2, 0.42]) ctx.fillRect(x + lx * s - s * 0.04, y + s * 0.2, s * 0.08, s * 0.28);
  }
  const puffs: [number, number, number][] = [
    [-0.42, 0.05, 0.26], [-0.18, -0.12, 0.3], [0.12, -0.14, 0.3], [0.38, 0.0, 0.26], [0.0, 0.1, 0.34], [-0.28, 0.16, 0.24], [0.28, 0.16, 0.24],
  ];
  for (const [px, py, pr] of puffs) {
    const g = ctx.createRadialGradient(x + (px - 0.08) * s, y + (py - 0.1) * s, 0, x + px * s, y + py * s, pr * s);
    g.addColorStop(0, mix('#ffffff', '#c8c0f0', 1 - light));
    g.addColorStop(0.7, mix('#d8d0f8', '#8a82c0', 1 - light));
    g.addColorStop(1, mix('#a098d8', '#5a5290', 1 - light));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x + px * s, y + py * s, pr * s, 0, TAU);
    ctx.fill();
  }
  // the face
  const fx = x - s * 0.55;
  const fy = y + (asleep ? s * 0.12 : -s * 0.02);
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.ellipse(fx, fy, s * 0.13, s * 0.16, 0.3, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(fx + s * 0.06, fy - s * 0.15, s * 0.09, s * 0.04, 0.6, 0, TAU);
  ctx.fill();
  // closed eyes when asleep
  if (asleep) {
    ctx.strokeStyle = rgba('#c8c0ff', 0.8);
    ctx.lineWidth = Math.max(0.8, s * 0.02);
    ctx.beginPath();
    ctx.arc(fx - s * 0.02, fy - s * 0.02, s * 0.04, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
}

/** The meadow: lilac-blue grass, the fireflies' path winding away, sleeping sheep, tufts and flowers near. */
function meadow(ctx: Ctx, r: R): void {
  surface(ctx, r, { x: 0, y: HOR, w: W, h: H - HOR }, '#34466a', { vary: 0.5, cells: 5, warm: '#5a6aa0', cool: '#1a2040', grain: 0.3, seed: 41 });
  const g = ctx.createLinearGradient(0, HOR, 0, H);
  g.addColorStop(0, rgba('#8a80c0', 0.35));
  g.addColorStop(0.4, rgba('#8a80c0', 0));
  g.addColorStop(1, rgba('#0a0a20', 0.35));
  ctx.fillStyle = g;
  ctx.fillRect(0, HOR, W, H - HOR);
  // the path: a paler track winding from the bottom left up over the hill
  ctx.save();
  ctx.lineCap = 'round';
  for (const [lw, a] of [[30, 0.22], [18, 0.28]] as const) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = rgba('#a8a8d8', a);
    ctx.beginPath();
    ctx.moveTo(-10, H + 10);
    ctx.bezierCurveTo(120, 250, 40, 200, 150, 180);
    ctx.bezierCurveTo(230, 166, 170, 156, 236, HOR + 4);
    ctx.stroke();
  }
  ctx.restore();
  // sheep asleep in the grass behind the fence, small and far
  sheep(ctx, 410, HOR + 22, 40, true, 0.75);
  sheep(ctx, 540, HOR + 34, 50, true, 0.8);
  sheep(ctx, 92, HOR + 14, 28, true, 0.65);
  // grass: tufts, bigger near, catching the moon's lilac on their tips
  for (let i = 0; i < 140; i++) {
    const v = r() ** 1.2;
    const y = HOR + 8 + v * (H - HOR);
    const x = r() * W;
    const h = 3 + v * 14;
    ctx.strokeStyle = mix('#2a3a58', '#6a78b0', r());
    ctx.lineWidth = 0.8 + v * 0.8;
    for (let j = -2; j <= 2; j++) {
      ctx.beginPath();
      ctx.moveTo(x + j * (1 + v), y);
      ctx.quadraticCurveTo(x + j * 1.6, y - h * 0.6, x + j * 3 + (r() - 0.5) * 3, y - h);
      ctx.stroke();
    }
    if (v > 0.5 && r() < 0.12) {
      ctx.fillStyle = r() < 0.5 ? '#e8e0ff' : '#c8a8f0';
      ctx.beginPath();
      ctx.arc(x, y - h, 1.8, 0, TAU);
      ctx.fill();
    }
  }
  // the near ground darker under the text
  const lo = ctx.createLinearGradient(0, 250, 0, H);
  lo.addColorStop(0, rgba('#05081a', 0));
  lo.addColorStop(1, rgba('#05081a', 0.4));
  ctx.fillStyle = lo;
  ctx.fillRect(0, 250, W, H - 250);
}

/** The fence: three posts and two rails of weathered wood, the moon's light along their tops. */
function fence(ctx: Ctx): void {
  groundShadow(ctx, MID + 10, GROUND + 2, (FENCE.x1 - FENCE.x0) * 0.6, 6, 0.5, '#05081a');
  for (const x of [FENCE.x0, MID, FENCE.x1]) {
    solid(ctx, (p) => p.rect(x - 6, FENCE.top - 10, 12, GROUND - FENCE.top + 12), { x: x - 6, y: FENCE.top - 10, w: 12, h: GROUND - FENCE.top + 12 }, 'wood', '#9a88a8', { line: 1.4, formSize: 12 });
  }
  for (const y of [FENCE.top, FENCE.top + 34]) {
    solid(ctx, (p) => p.rect(FENCE.x0 - 14, y - 5, FENCE.x1 - FENCE.x0 + 28, 10), { x: FENCE.x0 - 14, y: y - 5, w: FENCE.x1 - FENCE.x0 + 28, h: 10 }, 'wood', '#b8a0c8', { line: 1.4 });
    ctx.fillStyle = rgba('#d8d0ff', 0.35);
    ctx.fillRect(FENCE.x0 - 12, y - 4, FENCE.x1 - FENCE.x0 + 24, 1.6);
  }
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  meadow(ctx, r);
  // a soft lilac light where the bonked foot sits, so it holds up small
  lightPool(ctx, FENCE.x0 - 50, GROUND - 36, 70, 56, '#c8c0ff', 0.3, 'screen');
  fence(ctx);
}

// ——— the parts ———

/** The night on the feet: a cool lilac key from the moon high on the right, the fireflies' warm bounce from below. */
const NIGHT: FootLight = {
  key: { from: [0.6, -0.8], lit: '#ffffff', shade: '#5a5a9a' },
  wash: '#e4e0ff',
  bounce: { col: '#ffd890', a: 0.25, h: 0.3 },
  rims: [{ from: [0.8, -0.6], col: '#e8e0ff', a: 0.9, w: 2 }],
  fade: [276, 214],
};

interface Parts {
  feet: LitFoot[];
  star: HTMLCanvasElement;
  cloudSheep: HTMLCanvasElement;
}

/** A small dizzy star: five points, pale gold. */
function starSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(24, 24);
  x.translate(12, 12);
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * TAU;
    const rr = i % 2 ? 4 : 10;
    x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  x.closePath();
  x.fillStyle = '#fff4b0';
  x.fill();
  x.strokeStyle = '#6a5a20';
  x.lineWidth = 1.2;
  x.stroke();
  return c;
}

/** A sheep-shaped cloud for the sky: a woolly cloud with a faint face and legs, soft. */
function cloudSheepSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(120, 76);
  x.globalAlpha = 0.85;
  sheep(x, 64, 34, 80, false, 0.85, '#6a60a0');
  x.globalAlpha = 1;
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const feet: LitFoot[] = [];
  for (const f of FEET) {
    feet.push(yield* litFootSteps(f.id, pose({ curl: 0.15, wiggle: [0.2, -0.1, 0.1, -0.1, 0.2] }), f.w, { leg: 60, light: NIGHT }));
    yield;
  }
  return (partsC.v = { feet, star: starSprite(), cloudSheep: cloudSheepSprite() });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

interface FootState {
  x: number;
  lift: number;
  tilt: number;
  sq: number;
  dizzy: number;
  on: boolean;
}

/** The fence hop's height over the fence at x (0 away from it). */
const over = (x: number) => (x > FENCE.x0 - 20 && x < FENCE.x1 + 20 ? Math.sin(((x - (FENCE.x0 - 20)) / (FENCE.x1 - FENCE.x0 + 40)) * Math.PI) * 118 : 0);
/** The little hops along the way. */
const bob = (u: number) => Math.abs(Math.sin((u / 0.6) * Math.PI)) * 12;

/** Where a foot is, `u` seconds after it set off. */
function plainAt(u: number): FootState {
  if (u < 0 || u > CROSS) return { x: 0, lift: 0, tilt: 0, sq: 0, dizzy: 0, on: false };
  const x = lerp(X0, X1, u / CROSS);
  const big = over(x);
  const small = bob(u);
  const lift = Math.max(big, small);
  return { x, lift, tilt: big > 0 ? 0.1 * Math.sin(((x - FENCE.x0 + 20) / (FENCE.x1 - FENCE.x0 + 40)) * TAU) : 0, sq: lift < 2 ? 0.06 : 0, dizzy: 0, on: true };
}

// the bonker's beats, in seconds after it sets off
const B_HIT = ((FENCE.x0 + 30 - X0) / (X1 - X0)) * CROSS;
const B_DOWN = B_HIT + 0.4;
const B_UP = B_DOWN + 1.1;
const B_OVER = B_UP + 0.5;

function bonkerAt(u: number): FootState {
  const vx = (X1 - X0) / CROSS;
  const hitX = FENCE.x0 + 30;
  const backX = FENCE.x0 - 50;
  if (u < 0) return { x: 0, lift: 0, tilt: 0, sq: 0, dizzy: 0, on: false };
  if (u < B_HIT) {
    // the run-up: like the others, then rising into the jump, not high enough
    const x = X0 + vx * u;
    const big = over(x) * 0.62;
    const lift = Math.max(big, bob(u));
    // (leaning into it as it rises, upright again as it meets the rail: no pop either side)
    const lean = Math.sin(sat((x - FENCE.x0 + 20) / (hitX - FENCE.x0 + 20)) * Math.PI) * 0.06;
    return { x, lift, tilt: lean, sq: lift < 2 ? 0.06 : 0, dizzy: 0, on: true };
  }
  if (u < B_DOWN) {
    // the bonk: knocked back off the rail and down, spinning a little
    const k = (u - B_HIT) / (B_DOWN - B_HIT);
    const x = lerp(hitX, backX, ease(k));
    const lift = over(hitX) * 0.62 * (1 - k * k) + Math.sin(k * Math.PI) * 10;
    return { x, lift, tilt: -0.5 * Math.sin(k * Math.PI), sq: 0, dizzy: k, on: true };
  }
  if (u < B_UP) {
    // sitting there wobbling, dizzy
    const k = (u - B_DOWN) / (B_UP - B_DOWN);
    const wob = Math.sin(k * Math.PI * 5) * 0.16 * (1 - k * 0.5);
    return { x: backX, lift: 0, tilt: wob, sq: k < 0.1 ? 0.12 * (1 - k / 0.1) : 0, dizzy: 1, on: true };
  }
  if (u < B_OVER) {
    // gathers itself and hops on over
    const k = (u - B_UP) / (B_OVER - B_UP);
    const x = lerp(backX, FENCE.x1 + 30, k);
    return { x, lift: Math.sin(k * Math.PI) * 122, tilt: 0.1 * Math.sin(k * TAU), sq: 0, dizzy: 1 - sat(k * 2), on: true };
  }
  const v = u - B_OVER;
  const x = FENCE.x1 + 30 + vx * v;
  if (x > X1) return { x: 0, lift: 0, tilt: 0, sq: 0, dizzy: 0, on: false };
  const lift = bob(v);
  return { x, lift, tilt: 0, sq: lift < 2 ? 0.06 : 0, dizzy: 0, on: true };
}

function footAt(i: number, t: number): FootState {
  const u = (((t - FEET[i].start) % LOOP) + LOOP) % LOOP;
  return i === BONKER ? bonkerAt(u) : plainAt(u);
}

function stars2(ctx: Ctx, P: Parts, st: FootState, f: (typeof FEET)[number], t: number): void {
  if (st.dizzy <= 0) return;
  const cy = GROUND - f.w * 1.25 - st.lift;
  for (let i = 0; i < 4; i++) {
    const a = t * 5 + (i / 4) * TAU;
    const x = st.x + Math.cos(a) * 32;
    const y = cy + Math.sin(a) * 7;
    const s = 11 * st.dizzy * (0.85 + 0.15 * Math.sin(a));
    ctx.globalAlpha = st.dizzy * (Math.sin(a) > 0 ? 1 : 0.7);
    ctx.drawImage(P.star, x - s, y - s, s * 2, s * 2);
  }
  ctx.globalAlpha = 1;
}

/** A Z, drawn as three strokes. */
function zed(ctx: Ctx, x: number, y: number, s: number, a: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = rgba('#2a2a5a', a * 0.8);
  ctx.lineWidth = s * 0.34;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, -s * 0.5);
    ctx.lineTo(s * 0.5, -s * 0.5);
    ctx.lineTo(-s * 0.5, s * 0.5);
    ctx.lineTo(s * 0.5, s * 0.5);
  };
  path();
  ctx.stroke();
  ctx.strokeStyle = rgba('#e8e4ff', a);
  ctx.lineWidth = s * 0.2;
  path();
  ctx.stroke();
  ctx.restore();
}

/** The bonked foot's Zs blowing away on the night air, up and to the left. */
function zs(ctx: Ctx, t: number): void {
  const u = (((t - FEET[BONKER].start) % LOOP) + LOOP) % LOOP;
  const f = FEET[BONKER];
  for (let i = 0; i < 5; i++) {
    const born = B_DOWN - 0.1 + i * 0.22;
    const d = u - born;
    if (d < 0 || d > 1.4) continue;
    const k = d / 1.4;
    // blown off up and away to the left, into the sky
    const x = FENCE.x0 - 66 - d * 46 + Math.sin(d * 4 + i) * 6;
    const y = GROUND - f.w * 1.3 - d * 44;
    zed(ctx, x, y, 11 + k * 12, Math.sin(k * Math.PI) * 0.95, -0.2 + Math.sin(d * 3) * 0.2);
  }
}

/** The fireflies along the path and over the grass, blinking, drifting. */
function fireflies(ctx: Ctx, t: number): void {
  for (let i = 0; i < 16; i++) {
    const k = hash(i);
    // along the path's curve
    const p = (k + t / LOOP) % 1;
    const bx = lerp(20, 236, p) + Math.sin(p * 9 + i) * 30;
    const by = lerp(282, HOR + 6, p) - 8 - hash(i + 3) * 18;
    const x = bx + Math.sin(t * w(TAU * 0.5) + i) * 6;
    const y = by + Math.cos(t * w(TAU * 0.75) + i * 2) * 4;
    const blink = Math.max(0, Math.sin(t * w(TAU * (1 + (i % 3))) + i * 1.7)) ** 2;
    const near = 0.5 + (1 - p) * 0.8;
    // (fading in and out at the path's ends, so none pops as it wraps round)
    const ends = Math.sin(p * Math.PI);
    glowFast(ctx, x, y, 7 * near, '#ffe890', 0.5 * blink * ends);
    glowFast(ctx, x, y, 1.8 * near, '#ffffe0', 0.9 * blink * ends);
  }
  // a few out over the meadow on the right
  for (let i = 0; i < 6; i++) {
    const x = 380 + hash(i + 50) * 170 + Math.sin(t * w(TAU * 0.25) + i) * 14;
    const y = 190 + hash(i + 60) * 60 + Math.cos(t * w(TAU * 0.5) + i) * 8;
    const blink = Math.max(0, Math.sin(t * w(TAU * 2) + i * 2.3)) ** 2;
    glowFast(ctx, x, y, 7, '#ffe890', 0.45 * blink);
    glowFast(ctx, x, y, 1.8, '#ffffe0', 0.9 * blink);
  }
}

/** The sheep-cloud, drifting a little to and fro. */
function clouds(ctx: Ctx, P: Parts, t: number): void {
  const x = 150 + Math.sin(t * w(TAU)) * 14;
  ctx.globalAlpha = 0.7;
  ctx.drawImage(P.cloudSheep, x, 26);
  ctx.globalAlpha = 1;
}

/** The bonk: a flash and a few stars knocked off the rail where the foot hits it. */
function bonk(ctx: Ctx, P: Parts, t: number): void {
  const u = (((t - FEET[BONKER].start) % LOOP) + LOOP) % LOOP;
  const d = u - B_HIT;
  if (d < 0 || d > 0.6) return;
  const k = d / 0.6;
  // where his toes meet the rail
  const x = FENCE.x0 + 26;
  const y = FENCE.top + 8;
  glowFast(ctx, x, y, 30, '#ffffff', 0.95 * (1 - k * k));
  ctx.strokeStyle = rgba('#fff4c0', 0.9 * (1 - k));
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(x, y, 10 + k * 34, 5 + k * 15, 0, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i - 3.5) * 0.42;
    const rr = 10 + k * 38;
    const s = 12 * (1 - k * 0.5);
    ctx.globalAlpha = 1 - k;
    ctx.drawImage(P.star, x + Math.cos(a) * rr - s, y + Math.sin(a) * rr - s, s * 2, s * 2);
  }
  ctx.globalAlpha = 1;
}

function drawFoot(ctx: Ctx, P: Parts, i: number, st: FootState, t: number): void {
  const f = FEET[i];
  groundShadow(ctx, st.x + 6, GROUND, f.w * 0.46 * (1 - sat(st.lift / 120) * 0.5), 6, 0.7 * (1 - sat(st.lift / 100) * 0.55), '#05081a');
  const s = { tilt: st.tilt, sx: 1 + st.sq * 0.6, sy: 1 - st.sq, lift: (st.lift * 220) / f.w };
  drawLitFoot(ctx, P.feet[i], s, st.x, GROUND, f.w);
  stars2(ctx, P, st, f, t);
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  clouds(ctx, P, t);
  fireflies(ctx, t);
  // the feet: drawn left to right so the one hopping over is in front of the one behind
  const order = FEET.map((_f, i) => ({ i, st: footAt(i, t) }))
    .filter((o) => o.st.on)
    .sort((a, b) => a.st.x - b.st.x);
  for (const { i, st } of order) drawFoot(ctx, P, i, st, t);
  bonk(ctx, P, t);
  zs(ctx, t);
}

/** The still: the count at its best moment, three feet at once: Patty landed beyond the fence, Steve in the air over
 *  it, Bob sat back before it, dizzy, his stars going round and his Zs blowing off. */
function still(ctx: Ctx, P: Parts): void {
  const t = STILL_T;
  clouds(ctx, P, t);
  fireflies(ctx, t);
  const states: [number, FootState][] = [
    [0, plainAt(((470 - X0) / (X1 - X0)) * CROSS)],
    [1, { ...plainAt(((MID + 10 - X0) / (X1 - X0)) * CROSS), lift: 92 }],
    [2, bonkerAt(B_DOWN + 0.5)],
  ];
  for (const [i, st] of states.sort((a, b) => a[1].x - b[1].x)) drawFoot(ctx, P, i, st, t);
  zs(ctx, FEET[BONKER].start + B_DOWN + 0.75);
}

export const NOSLEEP_CARD: CardSceneSpec = {
  id: 'nosleep',
  frame: 'window',
  motion: 'moving',
  focus: { x: 280, y: 180, r: 120 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => still(ctx, partsAt()) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#eeeaff', 0.04, { warm: '#ffd890', cool: '#6a6ad8', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#05081a', 0.5),
};

registerCardScene(NOSLEEP_CARD, (k) => {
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
