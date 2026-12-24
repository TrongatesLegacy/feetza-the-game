// All In's card (Legendary: full art, layered, tilting): the cliff dive (run 10's concept gate, A3). Night at a cove
// between two sea cliffs, the moon up over the open sea between them. A path of torches climbs the left-hand cliff in a
// long diagonal to a ledge at its top, where Tattoo Tony crouches at the edge by the last torch; across the cove a
// crowd of feet packs a terrace, flashbulbs popping. He goes: launches off the ledge, somersaults out over the cove in
// a long arc (harder smacks), the crowd's flashes going off all the way down, and enters the water toes first: the
// splash bursts up in a column with a white-gold flash at its foot (more crits). The column falls back, rings run out
// over the cove, the torches' reflections shatter and settle, and the next diver steps up onto the ledge. Everything he
// had rides on it (fewer tips). Far to near: the sky and the moon (depth 1), the open sea (0.9), the far cliff and the
// crowd (0.7), the cove's water (0.6), the near cliff and its torches (0.4), the diver, the splash, the flashes (the
// top drawing).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { billows } from '../../art/scene/fx';
import { type R, SPLIT, glowAt, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { foamLace } from '../../art/scene/materials';
import { reflect } from '../../art/scene/mirror';
import { flameShape } from '../../art/scene/props';
import { stars } from '../../art/scene/sky';
import { twinkle } from '../../art/scene/treasure';
import { crag } from '../../art/scene/world';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('allin');

const W = 560;
const H = 600;
const LOOP = 8;
const TAU = Math.PI * 2;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Everything on the cliffs sits this much lower than they're laid out (under the card's tab and chips); the open sea's
 *  horizon between the cliffs, the cove's water line, the moon. */
const DY = 46;
const HZ = 300;
const WY = 334 + DY;
const MOON = { x: 352, y: 66, r: 17 };
/** The ledge he dives from (his sole's contact there), where he goes in. */
const LEDGE = { x: 150, y: 104 + DY };
const ENTRY = { x: 336, y: WY + 4 };
const FOOT_ID = 'tony';
const FOOT_W = 92;

// ——— the beats (seconds into the 8 s loop) ———
const T = { crouch: 0.2, leap: 1.05, entry: 2.95, fall: 4.6, step0: 5.6, step1: 6.6 };

// ——— the cliffs ———

const NEAR_CLIFF: [number, number][] = [
  [-10, 337],
  [-10, 34],
  [30, 40],
  [72, 60],
  [108, 84],
  [134, 100],
  [168, 104],
  [172, 118],
  [168, 150],
  [176, 196],
  [184, 240],
  [194, 290],
  [200, 316],
  [208, 337],
];
const FAR_CLIFF: [number, number][] = [
  [W + 10, 337],
  [W + 10, 140],
  [536, 150],
  [508, 176],
  [486, 200],
  [462, 214],
  [424, 218],
  [416, 236],
  [404, 268],
  [398, 300],
  [394, 318],
  [390, 337],
];
/** The torches up the near cliff's path (the last at the ledge, by him), and one each end of the far terrace. */
const TORCHES_RAW: { x: number; y: number; s: number }[] = [
  { x: 40, y: 326, s: 0.8 },
  { x: 66, y: 272, s: 0.85 },
  { x: 92, y: 220, s: 0.9 },
  { x: 104, y: 178, s: 0.95 },
  { x: 108, y: 132, s: 1 },
  { x: 116, y: 84, s: 1.15 },
  { x: 430, y: 206, s: 0.7 },
  { x: 548, y: 132, s: 0.6 },
];
const TORCHES = TORCHES_RAW.map((t) => ({ ...t, y: t.y + DY }));

// ——— the sky, the moon, the open sea ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HZ);
  g.addColorStop(0, '#060a1e');
  g.addColorStop(0.55, '#141c44');
  g.addColorStop(1, '#2a3260');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 2);
  stars(ctx, r, { x: 0, y: 0, w: W, h: HZ - 40 }, 120);
  // the moon: a disc with its maria, a halo in the thin haze
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, MOON.x, MOON.y, MOON.r * 7, '#8a9ad8', 0.3);
  glowAt(ctx, MOON.x, MOON.y, MOON.r * 2.4, '#dfe6ff', 0.35);
  ctx.restore();
  const mg = ctx.createRadialGradient(MOON.x - 5, MOON.y - 5, 2, MOON.x, MOON.y, MOON.r);
  mg.addColorStop(0, '#fbfaf0');
  mg.addColorStop(1, '#d8dcd0');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, MOON.r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#a8aca8', 0.45);
  for (const [dx, dy, rr] of [
    [-5, -3, 5],
    [4, 4, 4],
    [6, -6, 2.5],
    [-2, 7, 3],
  ]) {
    ctx.beginPath();
    ctx.arc(MOON.x + dx, MOON.y + dy, rr, 0, TAU);
    ctx.fill();
  }
  // a band of cloud low over the sea, lit at its top by the moon
  for (let i = 0; i < 9; i++) {
    const x = 160 + i * 34 + r() * 20;
    const y = HZ - 30 - r() * 20;
    const g2 = ctx.createRadialGradient(x, y, 2, x, y, 40);
    g2.addColorStop(0, rgba('#5a6494', 0.35));
    g2.addColorStop(1, rgba('#5a6494', 0));
    ctx.fillStyle = g2;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.8, 0.4);
    ctx.translate(-x, -y);
    ctx.fillRect(x - 40, y - 40, 80, 80);
    ctx.restore();
  }
  // the open sea to the horizon, the moon's path on it (and a far headland across it)
  ctx.fillStyle = '#1a1e3a';
  ctx.beginPath();
  ctx.moveTo(150, HZ + 1);
  ctx.quadraticCurveTo(210, HZ - 22, 262, HZ - 8);
  ctx.quadraticCurveTo(280, HZ - 4, 300, HZ + 1);
  ctx.closePath();
  ctx.fill();
  const sg = ctx.createLinearGradient(0, HZ, 0, WY);
  sg.addColorStop(0, '#2a3460');
  sg.addColorStop(1, '#0c1430');
  ctx.fillStyle = sg;
  ctx.fillRect(0, HZ, W, WY - HZ + 2);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 140; i++) {
    const y = HZ + 2 + r() ** 1.3 * (WY - HZ);
    const sp = 4 + (y - HZ) * 0.6;
    const x = MOON.x + (r() + r() - 1) * sp;
    ctx.fillStyle = rgba('#dfe6ff', 0.2 + r() * 0.5);
    ctx.fillRect(x, y, 2 + r() * 5, 0.8);
  }
  ctx.restore();
}

// ——— the cliffs and their torches ———


/** The far cliff: moonlit along its top, the terrace cut into it and the crowd of feet packed on it (silhouettes caught
 *  by the torches and the moon), a rail along its front. */
function farCliff(ctx: Ctx, r: R): void {
  ctx.save();
  ctx.translate(0, DY);
  crag(ctx, r, FAR_CLIFF, { col: '#2a2430', light: [0.2, -1], lightCol: '#8090c8', wet: 0.4, facet: 18, strata: 30, dip: 0.18, edgeX: 470 });
  // the torches' warmth on it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const t of TORCHES_RAW.slice(6)) glowFast(ctx, t.x, t.y + 20, 70, '#ff8a3a', 0.25);
  ctx.restore();
  // the crowd on the terrace
  const crowd = crowdImg();
  ctx.drawImage(crowd.c, crowd.x, crowd.y);
  // the rail: posts and a bar, lit on top
  ctx.strokeStyle = '#120c14';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(424, 214);
  ctx.lineTo(W, 186);
  ctx.stroke();
  for (let x = 430; x < W; x += 18) {
    const y = 214 - ((x - 424) / (W - 424)) * 28;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 12);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#ffb070', 0.5);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(424, 213);
  ctx.lineTo(W, 185);
  ctx.stroke();
  ctx.restore();
}

/** The crowd: feet in a row along the terrace, packed, each the game's own, dark against the far cliff with a torch's
 *  warm rim on one side and the moon's on the other. Painted once. */
const crowdC = C.slot<{ c: HTMLCanvasElement; x: number; y: number }>();
const CROWD_IDS = ['bob', 'patty', 'tina', 'harold', 'clara', 'tony', 'baby', 'garlicgary', 'sandy', 'lifeguard'];
const CROWD_LIGHT: FootLight = {
  wash: '#7a6a7a',
  rims: [
    { from: [-1, -0.3], col: '#ffb070', w: 3.5, soft: 1, a: 1 },
    { from: [0.6, -1], col: '#c8d8ff', w: 2.5, soft: 0.8, a: 0.9 },
  ],
  fade: [200, 120],
};
function crowdImg(): { c: HTMLCanvasElement; x: number; y: number } {
  if (crowdC.v) return crowdC.v;
  const box = { x: 420, y: 140, w: W - 420, h: 90 };
  const [c, x] = makeCanvas(box.w, box.h);
  x.translate(-box.x, -box.y);
  const r = rng(41);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 4; i++) {
      const id = CROWD_IDS[(i * 3 + row * 5) % CROWD_IDS.length];
      const fx = 446 + i * 32 + row * 16 + (r() - 0.5) * 6;
      const fy = 212 - ((fx - 424) / (W - 424)) * 28 - row * 8;
      const w = 42 - row * 8;
      const f = litFootNow(id, w, CROWD_LIGHT, 'rest', 200);
      drawLitFoot(x, f, { ...STANCES.awe, tilt: (r() - 0.5) * 0.2 }, fx, fy, w);
    }
  }
  return (crowdC.v = { c, x: box.x, y: box.y });
}

/** The near cliff: dark rock, moonlit on its top edges, the torches' light pooled on its face along the path. */
function nearCliff(ctx: Ctx, r: R): void {
  ctx.save();
  ctx.translate(0, DY);
  crag(ctx, r, NEAR_CLIFF, { col: '#2a2226', light: [0.5, -1], lightCol: '#7078a0', wet: 0.5, facet: 20, strata: 34, dip: -0.22, edgeX: 150 });
  // the path: a ledge of steps cut up the face from torch to torch, lit warm
  ctx.save();
  ctx.strokeStyle = rgba('#1a1014', 0.8);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  TORCHES_RAW.slice(0, 6).forEach((t, i) => (i ? ctx.lineTo(t.x, t.y + 14) : ctx.moveTo(t.x - 20, t.y + 20)));
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffb070', 0.45);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  TORCHES_RAW.slice(0, 6).forEach((t, i) => (i ? ctx.lineTo(t.x, t.y + 11) : ctx.moveTo(t.x - 20, t.y + 17)));
  ctx.stroke();
  ctx.restore();
  // each torch's light on the rock round it, and its pole
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const t of TORCHES_RAW.slice(0, 6)) glowFast(ctx, t.x + 6, t.y + 10, 80 * t.s, '#ff8a3a', 0.42);
  ctx.restore();
  for (const t of TORCHES_RAW) torchPole(ctx, t);
  // the ledge's lip: worn smooth, lit by the last torch
  ctx.strokeStyle = rgba('#ffc890', 0.55);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(112, 92);
  ctx.lineTo(134, 100);
  ctx.lineTo(168, 104);
  ctx.stroke();
  ctx.restore();
}

function torchPole(ctx: Ctx, t: { x: number; y: number; s: number }): void {
  const h = 26 * t.s;
  ctx.strokeStyle = '#2a1a10';
  ctx.lineWidth = 2.6 * t.s;
  ctx.beginPath();
  ctx.moveTo(t.x, t.y + h);
  ctx.lineTo(t.x, t.y);
  ctx.stroke();
  // the basket at its top
  ctx.fillStyle = '#3a2414';
  ctx.beginPath();
  ctx.moveTo(t.x - 5 * t.s, t.y - 2 * t.s);
  ctx.lineTo(t.x + 5 * t.s, t.y - 2 * t.s);
  ctx.lineTo(t.x + 3 * t.s, t.y + 4 * t.s);
  ctx.lineTo(t.x - 3 * t.s, t.y + 4 * t.s);
  ctx.closePath();
  ctx.fill();
}

/** A torch's flame at t: flickering, leaning in the night breeze off the sea. */
function torchFlame(ctx: Ctx, t: { x: number; y: number; s: number }, time: number, i: number): void {
  const u = time / LOOP;
  const fl = 0.85 + 0.15 * Math.sin(u * TAU * (7 + i) + i * 2.1) + 0.08 * Math.sin(u * TAU * (13 + i) + i);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, t.x, t.y - 8 * t.s, 34 * t.s, '#ff9a40', 0.32 * fl);
  ctx.restore();
  ctx.save();
  ctx.translate(t.x, t.y - 2 * t.s);
  ctx.rotate(-0.12 + 0.06 * Math.sin(u * TAU * 3 + i));
  flameShape(ctx, 0, 0, 10 * t.s, 22 * t.s * fl);
  ctx.restore();
}

// ——— the cove ———

/** The sky, the far cliff and the near one as one image, for the cove to mirror (painted for the still only). */
function upperImg(): HTMLCanvasElement {
  const [c, x] = makeCanvas(W, WY + 4);
  sky(x, rng(1));
  farCliff(x, rng(2));
  nearCliff(x, rng(3));
  x.save();
  x.globalCompositeOperation = 'lighter';
  for (const t of TORCHES) glowFast(x, t.x, t.y - 8 * t.s, 30 * t.s, '#ffb060', 0.9);
  x.restore();
  return c;
}

/** The cove's water: black and still, the cliffs mirrored in it, the torches' reflections running down it in long
 *  broken streaks, the moon's path; its edge foaming against the rocks. */
function cove(ctx: Ctx, r: R): void {
  ctx.fillStyle = '#060a18';
  ctx.fillRect(0, WY, W, H - WY);
  const up = upperImg();
  reflect(ctx, up, { x: 0, y: 0, w: W, h: WY + 4 }, WY, { a: 0.7, row: 2, squash: (H - WY) / (WY + 4) + 0.02, wobble: (y) => Math.sin(y * 0.22) * (0.8 + (y - WY) * 0.02) + Math.sin(y * 0.07) * 1.5, clip: { x: 0, y: WY, w: W, h: H - WY } });
  up.width = 0;
  // the water's own dark over it, deeper nearer
  const dg = ctx.createLinearGradient(0, WY, 0, H);
  dg.addColorStop(0, rgba('#060a18', 0.2));
  dg.addColorStop(1, rgba('#03050c', 0.55));
  ctx.fillStyle = dg;
  ctx.fillRect(0, WY, W, H - WY);
  // the torches' streaks: dashes of fire down the water under each one
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const t of TORCHES) {
    const ry = 2 * WY - t.y;
    for (let i = 0; i < 40; i++) {
      const y = WY + 6 + r() * Math.min(H - WY - 6, (ry - WY) * 1.5);
      const near = 1 - Math.abs(y - ry) / 200;
      if (near <= 0) continue;
      const x = t.x + (r() - 0.5) * (6 + (y - WY) * 0.06);
      ctx.fillStyle = rgba(r() < 0.6 ? '#ff9a40' : '#ffd890', 0.35 * near * t.s);
      ctx.fillRect(x - 3, y, 6 + r() * 6, 1.1);
    }
  }
  ctx.restore();
  // swell lines, soft
  for (let j = 0; j < 12; j++) {
    const v = (j + 0.5) / 12;
    const y = WY + 6 + v ** 1.6 * (H - WY);
    ctx.strokeStyle = rgba('#8a9ad0', 0.05 + v * 0.03);
    ctx.lineWidth = 1 + v * 2;
    ctx.beginPath();
    for (let x = -10; x <= W + 10; x += 12) {
      const yy = y + Math.sin(x * 0.02 + j * 1.7) * (1.5 + v * 4);
      x < 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // where the water meets the cliffs: a lace of foam
  foamLace(ctx, r, () => WY + 1, 0, 214, 4, { a: 0.5, col: '#c8d4f0', shadow: '#03050c', seed: 3 });
  foamLace(ctx, r, () => WY + 1, 384, W, 4, { a: 0.5, col: '#c8d4f0', shadow: '#03050c', seed: 5 });
  // calmer under the text
  const ng = ctx.createLinearGradient(0, 440, 0, H);
  ng.addColorStop(0, rgba('#02040a', 0));
  ng.addColorStop(1, rgba('#02040a', 0.45));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 440, W, H - 440);
}

// ——— the diver ———

/** Torchlight from the cliff on his left, warm; the moon's cool rim on his right and top. */
const LIGHT_TORCH: FootLight = {
  key: { from: [-1, 0.1], lit: '#ffc890', shade: '#34346a' },
  rims: [
    { from: [-1, 0], col: '#ffa050', w: 8, soft: 1.4, a: 1 },
    { from: [0.6, -0.8], col: '#c8d8ff', w: 5, soft: 1, a: 0.9 },
  ],
  bounce: { col: '#ff9a50', a: 0.15, h: 0.3 },
  fade: [190, 120],
};
const feetC = C.map<string, LitFoot>();
function* footSteps(id: string, w: number, light: FootLight, stance: keyof typeof STANCES, leg: number): Generator<void, LitFoot> {
  const key = `${id}|${w}|${stance}`;
  const got = feetC.get(key);
  if (got) return got;
  const f = yield* litFootSteps(id, STANCES[stance].pose, w, { leg, light });
  feetC.set(key, f);
  return f;
}
function litFootNow(id: string, w: number, light: FootLight, stance: keyof typeof STANCES, leg = 190): LitFoot {
  const g = footSteps(id, w, light, stance, leg);
  let s = g.next();
  while (!s.done) s = g.next();
  return s.value;
}
const diver = (stance: 'poised' | 'thrown' | 'rest' | 'sneak') => litFootNow(FOOT_ID, FOOT_W, LIGHT_TORCH, stance);

/** How far through the flight he is at t (0 at the leap, 1 at the entry), eased: quick off the ledge, hanging at the
 *  top of the arc, fast into the water. */
function flightK(t: number): number {
  const k = sat((t - T.leap) / (T.entry - T.leap));
  return k < 0.5 ? 0.5 * (1 - Math.cos(k * Math.PI)) * 0.92 : 0.46 + 0.54 * ((k - 0.5) / 0.5) ** 1.6;
}
/** Where he is along the arc (his middle), k 0 … 1. */
function arcAt(k: number): { x: number; y: number } {
  const x0 = LEDGE.x + 4;
  const y0 = LEDGE.y - FOOT_W * 0.5;
  const x = x0 + (ENTRY.x - x0) * k;
  const y = y0 + (ENTRY.y - y0) * k * k - 150 * k * (1 - k);
  return { x, y };
}

/** The diver at t: crouched at the edge, the leap, the somersault down the arc, gone into the water, the next one
 *  stepping up. */
function diverLive(ctx: Ctx, t: number): void {
  if (t < T.leap) {
    // crouching at the edge, rocking forward on his toes, then springing
    const c = sstep(T.crouch, T.leap - 0.25, t);
    const spring = sstep(T.leap - 0.2, T.leap, t);
    const f = diver('sneak');
    const st = { ...STANCES.rest, sy: 1 - 0.2 * c + 0.3 * spring, sx: 1 + 0.08 * c - 0.1 * spring, tilt: 0.16 * c };
    groundShadow(ctx, LEDGE.x + 4, LEDGE.y + 1, FOOT_W * 0.45, 4, 0.6, '#0a0406', 1);
    drawLitFoot(ctx, f, st, LEDGE.x, LEDGE.y, FOOT_W);
    return;
  }
  if (t < T.entry) {
    const k = flightK(t);
    const p = arcAt(k);
    // a somersault and a half, toes first into the water
    const rot = 3 * Math.PI * sstep(0, 1, k) + 0.1;
    const f = k < 0.75 ? diver('thrown') : diver('rest');
    // (a little stretched as he leaves and as he goes in)
    const sy = 1 + 0.12 * Math.max(sat(1 - k * 6), sat((k - 0.85) * 6));
    // his arc: a thin streak of torchlight along the way he's come, fading behind him
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const k0 = Math.max(0, k - (i + 1) * 0.02);
      const k1 = Math.max(0, k - i * 0.02);
      if (k1 <= 0) break;
      const a0 = arcAt(k0);
      const a1 = arcAt(k1);
      ctx.strokeStyle = rgba('#ffd8a0', 0.22 * (1 - i / 10));
      ctx.lineWidth = 3 - i * 0.2;
      ctx.beginPath();
      ctx.moveTo(a0.x, a0.y);
      ctx.lineTo(a1.x, a1.y);
      ctx.stroke();
    }
    ctx.restore();
    // the torches' light on the water under him, growing as he nears it
    ctx.save();
    ctx.translate(p.x, WY + 4);
    ctx.scale(1, 0.2);
    glowFast(ctx, 0, 0, 50, '#ffb070', 0.12 + 0.3 * k * k);
    ctx.restore();
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(rot);
    drawLitFoot(ctx, f, { tilt: 0, sx: 1 / Math.sqrt(sy), sy, lift: 0 }, 0, FOOT_W * 0.55, FOOT_W);
    ctx.restore();
    return;
  }
  // the next diver steps up from behind the torch and settles at the edge
  if (t > T.step0) {
    const k = sstep(T.step0, T.step1, t);
    const f = diver('sneak');
    ctx.save();
    ctx.globalAlpha = sat(k * 4);
    const hop = Math.abs(Math.sin(k * Math.PI * 2)) * 6 * (1 - k);
    // (his shadow on the ledge with him, as the crouch at the loop's start has it)
    groundShadow(ctx, LEDGE.x + 4 - 30 * (1 - k), LEDGE.y + 1, FOOT_W * 0.45, 4, 0.6, '#0a0406', 1);
    drawLitFoot(ctx, f, STANCES.rest, LEDGE.x - 30 * (1 - k), LEDGE.y - hop, FOOT_W);
    ctx.restore();
  }
}

// ——— the splash: the crit ———

const splashC = C.slot<HTMLCanvasElement>();
function splashImg(): HTMLCanvasElement {
  if (splashC.v) return splashC.v;
  const S = 96;
  const [c, x] = makeCanvas(S, S);
  const r = rng(55);
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r()) * S * 0.24;
    const bx = S / 2 + Math.cos(a) * d;
    const by = S / 2 + Math.sin(a) * d * 0.85;
    const br = S * (0.12 + r() * 0.14);
    const g = x.createRadialGradient(bx - br * 0.3, by - br * 0.3, 0, bx, by, br);
    g.addColorStop(0, rgba('#ffffff', 0.6));
    g.addColorStop(0.5, rgba('#e8f0ff', 0.35));
    g.addColorStop(1, rgba('#c8d8f8', 0));
    x.fillStyle = g;
    x.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  // the torches' warmth on its left, the moon's blue on its right
  x.globalCompositeOperation = 'source-atop';
  const lg = x.createLinearGradient(0, 0, S, 0);
  lg.addColorStop(0, rgba('#ffa860', 0.4));
  lg.addColorStop(0.5, rgba('#ffffff', 0));
  lg.addColorStop(1, rgba('#8aa0e8', 0.35));
  x.fillStyle = lg;
  x.fillRect(0, 0, S, S);
  return (splashC.v = c);
}

/** The crown's drops: each its own throw (worked out once, so a drop keeps its path as the splash plays). */
const DROPS = Array.from({ length: 40 }, () => 0).map((_, i) => {
  const r = rng(91 + i * 7);
  return { vx: (r() - 0.5) * 260, vy: -(160 + r() * 240), d0: r() * 0.15, lw: 1.2 + r() * 1.6 };
});

/** The column: white water thrown straight up where he went in, a crown of drops round it, a white-gold flash at its
 *  foot (the crit: a star of light and a ring over the water); it falls back and leaves foam and rings. */
function splash(ctx: Ctx, t: number): void {
  const u = t - T.entry;
  if (u < 0 || t > T.fall + 1.4) return;
  const SP = splashImg();
  const B = billows('#f4f8ff');
  const up = sstep(0, 0.45, u);
  const down = sstep(0.7, T.fall - T.entry, u);
  const hgt = 240 * up * (1 - down);
  const a = 1 - sstep(T.fall - T.entry - 0.6, T.fall - T.entry + 0.4, u);
  // the flash: the crit
  const fl = Math.exp(-u * 5);
  if (fl > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, ENTRY.x, ENTRY.y - 10, 120 * (0.6 + u), '#ffe8a0', 0.7 * fl);
    glowFast(ctx, ENTRY.x, ENTRY.y - 6, 40, '#ffffff', 0.9 * fl);
    // a star of light: four long rays and four short
    ctx.translate(ENTRY.x, ENTRY.y - 8);
    for (let i = 0; i < 8; i++) {
      const len = (i % 2 ? 60 : 140) * (0.6 + u * 2) * fl;
      ctx.rotate(Math.PI / 4);
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, rgba('#fff6d0', 0.9 * fl));
      g.addColorStop(1, rgba('#ffc860', 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.lineTo(len, 0);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // the ring over the water
    const rr = 20 + u * 260;
    ctx.strokeStyle = rgba('#fff0c0', 0.6 * Math.exp(-u * 2.5));
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(ENTRY.x, ENTRY.y, rr, rr * 0.14, 0, 0, TAU);
    ctx.stroke();
  }
  // the column: blobs of white water stacked up it, thinning towards its top, swaying
  if (hgt > 2) {
    // (the last of it sinks into the water thinning, not cut out as it goes under)
    const sink = sat((hgt - 2) / 40);
    for (let i = 0; i < 16; i++) {
      const v = i / 15;
      const y = ENTRY.y - v * hgt;
      const w = (96 - v * 52) * (0.7 + up * 0.5) * (1 + down * 0.3);
      const x = ENTRY.x + Math.sin(v * 5 + u * 3) * 4 * v + Math.sin(i * 2.3) * 8 * v;
      ctx.globalAlpha = a * sink * (0.9 - v * 0.3);
      ctx.drawImage(SP, x - w / 2, y - w / 2, w, w);
      ctx.globalAlpha = a * sink * 0.4;
      ctx.drawImage(B[i % B.length], x - w * 0.4, y - w * 0.4, w * 0.8, w * 0.8);
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(ENTRY.x, ENTRY.y - hgt * 0.35);
    ctx.scale(0.45, 1.4);
    glowFast(ctx, 0, 0, hgt * 0.42, '#ffcc70', 0.6 * a * sink * (1 - down));
    ctx.restore();
  }
  // its skirt: white water thrown out low round its foot, spreading
  if (hgt > 2) {
    const SPk = splashImg();
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * TAU;
      const rr = (20 + u * 70) * (0.8 + (i % 3) * 0.15);
      const x = ENTRY.x + Math.cos(ang) * rr;
      const y = ENTRY.y - 6 + Math.sin(ang) * rr * 0.16;
      const w = 34 * (1 - down * 0.5);
      ctx.globalAlpha = 0.7 * a * (1 - sstep(0.4, 1.2, u));
      ctx.drawImage(SPk, x - w / 2, y - w * 0.4, w, w * 0.6);
    }
    ctx.globalAlpha = 1;
    // (its light on the water)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(ENTRY.x, ENTRY.y + 30);
    ctx.scale(0.5, 1.4);
    glowFast(ctx, 0, 0, 50, '#c8d8ff', 0.25 * a * (1 - down));
    ctx.restore();
  }
  // the crown: drops thrown out in arcs, streaks of light
  ctx.save();
  ctx.lineCap = 'round';
  for (const [i, { vx, vy, d0, lw }] of DROPS.entries()) {
    const uu = u - d0;
    if (uu < 0) continue;
    const x = ENTRY.x + vx * uu;
    const y = ENTRY.y + vy * uu + 320 * uu * uu;
    if (y > ENTRY.y + 4) continue;
    const vyN = vy + 640 * uu;
    ctx.strokeStyle = rgba(i % 3 ? '#f0f4ff' : '#ffd8a0', 0.7 * a);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x - vx * 0.025, y - vyN * 0.025);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  ctx.restore();
  // the foam it leaves, spreading and fading
  const fo = sstep(0.2, 0.8, u) * a;
  if (fo > 0.01) {
    ctx.save();
    ctx.translate(ENTRY.x, ENTRY.y + 2);
    ctx.scale(1, 0.18);
    glowFast(ctx, 0, 0, 40 + u * 30, '#e8f0ff', 0.5 * fo);
    ctx.restore();
  }
}

/** Rings spreading over the cove from where he went in (three, one after another), and the torches' streaks
 *  shimmering. */
function coveLive(ctx: Ctx, t: number): void {
  const u0 = t - T.entry;
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const k = (u0 - i * 0.5) / 3.2;
    if (k <= 0 || k >= 1) continue;
    const rx = 30 + k * 240;
    const a = (1 - k) ** 1.5 * 0.4;
    ctx.strokeStyle = rgba('#c8d4f8', a);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(ENTRY.x, ENTRY.y + 2, rx, rx * 0.13, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  // the streaks shimmer: a few dashes of fire flaring and going out under each torch
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const u = t / LOOP;
  for (const [j, tc] of TORCHES.entries()) {
    const ry = 2 * WY - tc.y;
    for (let i = 0; i < 5; i++) {
      const ph = (i * 0.37 + j * 0.21) % 1;
      const k = Math.max(0, Math.sin((u * (3 + (i % 3)) + ph) * TAU)) ** 4;
      if (k < 0.05) continue;
      const y = WY + 8 + ((i * 53 + j * 31) % Math.max(20, Math.min(240, ry - WY)));
      ctx.fillStyle = rgba('#ffc070', 0.5 * k * tc.s);
      ctx.fillRect(tc.x - 6 + ((i * 7) % 9), y, 10, 1.2);
    }
  }
  ctx.restore();
}

// ——— the crowd's flashbulbs ———

/** Flashes popping across the crowd: now and then, and all at once while he's in the air (each bulb's place and beat
 *  worked out once). */
const BULBS = Array.from({ length: 18 }, (_, i) => {
  const r = rng(700 + i);
  const x = 436 + r() * 116;
  return { x, y: 160 + DY + r() * 40 - ((x - 424) / (W - 424)) * 24, ph: r(), rate: 2 + (i % 3) };
});
function flashes(ctx: Ctx, t: number): void {
  const inAir = sstep(T.leap - 0.1, T.leap + 0.2, t) * (1 - sstep(T.entry + 0.3, T.entry + 1, t));
  for (const { x, y, ph, rate } of BULBS) {
    // each bulb's own beat: two to four times a loop, brighter while he's in the air
    const k = ((t / LOOP) * rate + ph) % 1;
    const pop = Math.exp(-k * 14) * (0.35 + 0.65 * inAir);
    if (pop < 0.04) continue;
    twinkle(ctx, x, y, 22 * pop, pop);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y, 34, '#ffffff', 0.65 * pop);
    ctx.restore();
  }
}

/** Sparks rising off each torch, drifting inland on the breeze, winking out (each spark's life a whole fraction of
 *  the loop: seamless). */
function sparks(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [j, tc] of TORCHES.entries()) {
    for (let i = 0; i < 4; i++) {
      const ph = ((t / LOOP) * 4 + i * 0.25 + j * 0.13) % 1;
      const x = tc.x + ph * (14 + i * 4) * tc.s - Math.sin(ph * 9 + i) * 3;
      const y = tc.y - 10 * tc.s - ph * 46 * tc.s;
      const a = Math.sin(ph * Math.PI) * 0.8;
      ctx.fillStyle = rgba(i % 2 ? '#ffd080' : '#ff9a40', a);
      ctx.fillRect(x, y, 1.6, 1.6);
    }
  }
  ctx.restore();
}

// ——— everything that moves ———

function scene(ctx: Ctx, t: number): void {
  coveLive(ctx, t);
  sparks(ctx, t);
  TORCHES.forEach((tc, i) => torchFlame(ctx, tc, t, i));
  flashes(ctx, t);
  diverLive(ctx, t);
  splash(ctx, t);
}

/** The still: the moment before the hit, him somersaulting over the cove. */
const STILL_T = 2.45;

export const ALL_IN_CARD: CardSceneSpec = {
  id: 'allin',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 272, y: 192, r: 112 },
  budget: 4.75 * 1048576,
  // (a material it paints with lays the stone map: listed, so it's loaded whatever was painted before it)
  textures: ['stone'],
  layers: [
    { id: 'sky', depth: 1, box: { x: 0, y: 0, w: W, h: WY + 4 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'far', depth: 0.75, box: { x: 330, y: 60 + DY, w: W - 330, h: WY - 56 - DY }, draw: (ctx, r) => farCliff(ctx, r) },
    { id: 'cove', depth: 0.6, box: { x: 0, y: WY - 4, w: W, h: H - WY + 4 }, draw: (ctx, r) => cove(ctx, r) },
    { id: 'near', depth: 0.4, box: { x: 0, y: 0, w: 340, h: WY + 6 }, draw: (ctx, r) => nearCliff(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.45, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#8a90c8', 0.04, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.45, '#02030a', 0.5),
};

registerCardScene(ALL_IN_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* footSteps(FOOT_ID, FOOT_W, LIGHT_TORCH, 'poised', 190);
      yield* footSteps(FOOT_ID, FOOT_W, LIGHT_TORCH, 'sneak', 190);
      yield* footSteps(FOOT_ID, FOOT_W, LIGHT_TORCH, 'thrown', 190);
      yield* footSteps(FOOT_ID, FOOT_W, LIGHT_TORCH, 'rest', 190);
      splashImg();
      billows('#f4f8ff');
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.45));
      scene(ctx, t);
      ctx.restore();
    },
  };
});
