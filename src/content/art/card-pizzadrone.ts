// Pizza Drone's card (Epic: a window, always moving): the cornfield (the Epic gate, PD2). A cornfield at night under a
// hazy moon, low on the farm track between the rows: the corn running away in rows to the horizon, a tractor and a
// scarecrow in silhouette, the farmhouse's one lit window. A drone like a flying saucer (a pizza for its dome,
// pepperoni and all, a ring of running lights, four little rotors) hums low over the corn, its teal searchlight
// sweeping the rows. It finds Barefoot Bob, Pedicure Patty and Clumsy Clara on the track one by one: the beam narrows,
// a crackling teal bolt runs down it, zap, the foot flashes, jumps and smokes; and it scans on.
//
// Far to near: the sky and the moon, the horizon (tractor, farmhouse), the corn in rows, the track; live: the drone
// (rotors, lights, bob), its beam and its pool on the corn, the zaps, the feet, the fireflies, the moths in the beam.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { bolt } from '../../art/scene/fx';
import { type R, glowAt, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { cloud, stars } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('pizzadrone');

const W = 560;
const H = 300;
const LOOP = 7;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#0e1418';

const HOR = 150;
const VP = 300;
/** The drone hovering (its centre) and its size. */
const DRONE = { x: 322, y: 62, w: 168 };
/** The three feet on the track, near to far: their soles, sizes, and when each is zapped. */
const FEET = [
  { id: 'bob', x: 150, y: 280, w: 84, zap: 1.7 },
  { id: 'patty', x: 452, y: 264, w: 78, zap: 3.3 },
  { id: 'clara', x: 238, y: 222, w: 52, zap: 4.9 },
] as const;
/** The still: Patty zapped. */
const STILL_T = 1.76;

// ——— the still world ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HOR);
  g.addColorStop(0, '#060a18');
  g.addColorStop(0.6, '#14203a');
  g.addColorStop(1, '#2a3a52');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HOR + 4);
  stars(ctx, r, { x: 0, y: 0, w: W, h: 110 }, 70, '#e8f0ff');
  // the moon in its haze, upper left
  glowAt(ctx, 86, 52, 120, '#c8d8e8', 0.35);
  const mg = ctx.createRadialGradient(80, 46, 2, 86, 52, 22);
  mg.addColorStop(0, '#fffbe8');
  mg.addColorStop(1, '#d8dcc8');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(86, 52, 22, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#a8a890', 0.35);
  for (const [x, y, rr] of [[80, 46, 5], [94, 58, 4], [90, 42, 3]] as const) {
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, TAU);
    ctx.fill();
  }
  cloud(ctx, r, 140, 70, 200, 18, { lit: '#a8b8c8', body: '#3a4a5a', shadow: '#1a2434', sunX: 86, sunY: 52, rim: 0.8, kind: 'stratus', a: 0.6 });
  // the haze lying on the horizon
  const hz = ctx.createLinearGradient(0, HOR - 30, 0, HOR + 6);
  hz.addColorStop(0, rgba('#5a6a7a', 0));
  hz.addColorStop(1, rgba('#5a6a7a', 0.5));
  ctx.fillStyle = hz;
  ctx.fillRect(0, HOR - 30, W, 36);
}

/** The horizon: a tree line, the farmhouse with one lit window and its windmill, the tractor in silhouette. */
function horizon(ctx: Ctx): void {
  ctx.fillStyle = '#141c24';
  ctx.beginPath();
  ctx.moveTo(0, HOR + 2);
  for (let x = 0; x <= W; x += 6) ctx.lineTo(x, HOR - 4 - Math.abs(Math.sin(x * 0.07)) * 6 - Math.sin(x * 0.021) * 4);
  ctx.lineTo(W, HOR + 2);
  ctx.closePath();
  ctx.fill();
  // the farmhouse and its windmill (right)
  ctx.fillStyle = '#10161c';
  ctx.fillRect(470, HOR - 22, 34, 22);
  ctx.beginPath();
  ctx.moveTo(466, HOR - 22);
  ctx.lineTo(487, HOR - 36);
  ctx.lineTo(508, HOR - 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffc860';
  ctx.fillRect(478, HOR - 15, 5, 5);
  glowAt(ctx, 480, HOR - 12, 12, '#ffb040', 0.5);
  ctx.strokeStyle = '#10161c';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(530, HOR);
  ctx.lineTo(534, HOR - 40);
  ctx.lineTo(538, HOR);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    ctx.beginPath();
    ctx.moveTo(534, HOR - 40);
    ctx.lineTo(534 + Math.cos(a) * 11, HOR - 40 + Math.sin(a) * 11);
    ctx.stroke();
  }
  // the tractor (left), a silhouette with the moon on its cab's glass
  ctx.fillStyle = '#0e141a';
  ctx.fillRect(40, HOR - 16, 30, 10);
  ctx.fillRect(56, HOR - 28, 14, 14);
  ctx.beginPath();
  ctx.arc(64, HOR - 4, 9, 0, TAU);
  ctx.arc(44, HOR - 3, 5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#a8c0d8', 0.4);
  ctx.fillRect(58, HOR - 26, 9, 7);
  ctx.fillStyle = '#0e141a';
  ctx.fillRect(48, HOR - 26, 2, 10);
}

/** A corn plant at (x, y) `h` tall: its stalk, its long arching leaves, its tassel and an ear; lit by the moon from the
 *  upper left, darker going back. */
function corn(ctx: Ctx, r: R, x: number, y: number, h: number, depth: number): void {
  const stalk = mix('#5a7a3a', '#1a2a2a', depth);
  const leaf = mix('#6a8a3a', '#1e2e2e', depth);
  const lit = mix('#b8c890', '#3a4a4a', depth);
  const lean = (r() - 0.5) * 0.15;
  ctx.strokeStyle = stalk;
  ctx.lineWidth = Math.max(0.6, h * 0.035);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + lean * h * 0.5, y - h * 0.5, x + lean * h, y - h);
  ctx.stroke();
  const nl = h > 30 ? 5 : 3;
  for (let i = 0; i < nl; i++) {
    const u = 0.2 + (i / nl) * 0.7;
    const sx = x + lean * h * u;
    const sy = y - h * u;
    const side = i % 2 ? 1 : -1;
    const ll = h * (0.45 - u * 0.15) * (0.8 + r() * 0.4);
    ctx.fillStyle = leaf;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + side * ll * 0.5, sy - ll * 0.35, sx + side * ll, sy + ll * 0.15);
    ctx.quadraticCurveTo(sx + side * ll * 0.45, sy - ll * 0.18, sx, sy + h * 0.03);
    ctx.fill();
    if (depth < 0.6) {
      ctx.strokeStyle = rgba(lit, 0.6);
      ctx.lineWidth = Math.max(0.4, h * 0.01);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + side * ll * 0.5, sy - ll * 0.35, sx + side * ll, sy + ll * 0.15);
      ctx.stroke();
    }
  }
  // the tassel and an ear in its husk
  ctx.strokeStyle = mix('#c8b070', '#2a3030', depth);
  ctx.lineWidth = Math.max(0.5, h * 0.015);
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x + lean * h, y - h);
    ctx.lineTo(x + lean * h + i * h * 0.04, y - h - h * 0.1);
    ctx.stroke();
  }
  if (h > 24) {
    ctx.fillStyle = mix('#a8b060', '#2a3030', depth);
    ctx.beginPath();
    ctx.ellipse(x + lean * h * 0.45 + h * 0.04, y - h * 0.45, h * 0.035, h * 0.1, 0.3, 0, TAU);
    ctx.fill();
  }
}

/** The field: dark soil, rows of corn running away to the horizon either side of the track, nearer rows taller; the
 *  track itself, rutted, pale in the moonlight. */
function field(ctx: Ctx, r: R): void {
  surface(ctx, r, { x: 0, y: HOR, w: W, h: H - HOR }, '#2a2420', { vary: 0.5, warm: '#4a3a2a', cool: '#1a1a24', seed: 13 });
  texture(ctx, 'stone', (c) => c.rect(0, HOR, W, H - HOR), { x: 0, y: HOR, w: W, h: H - HOR }, { scale: 40, alpha: 0.35 });
  // the track: a pale wedge from the foot of the frame to the vanishing point, its ruts and its grass crown
  const tr = (c: Ctx) => {
    c.moveTo(VP - 6, HOR);
    c.lineTo(VP + 6, HOR);
    c.lineTo(420, H);
    c.lineTo(120, H);
    c.closePath();
  };
  ctx.save();
  ctx.beginPath();
  tr(ctx);
  ctx.clip();
  const tg = ctx.createLinearGradient(0, HOR, 0, H);
  tg.addColorStop(0, '#5a5a58');
  tg.addColorStop(1, '#8a7e6a');
  ctx.fillStyle = tg;
  ctx.fillRect(0, HOR, W, H - HOR);
  texture(ctx, 'stone', tr, { x: 120, y: HOR, w: 300, h: H - HOR }, { scale: 30, alpha: 0.5 });
  for (const off of [-0.55, 0.55]) {
    ctx.strokeStyle = rgba('#3a3228', 0.5);
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(VP + off * 6, HOR);
    ctx.lineTo(270 + off * 150, H);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#4a5a3a', 0.55);
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(VP, HOR);
  ctx.lineTo(270, H);
  ctx.stroke();
  // gravel and grit, bigger nearer
  for (let i = 0; i < 260; i++) {
    const z = r();
    const y = HOR + z * z * (H - HOR);
    const half = 6 + (z * z) * 150;
    const x = VP + (r() - 0.5) * 2 * half - z * z * 30;
    const s2 = 0.4 + z * z * 2.2;
    ctx.fillStyle = r() < 0.5 ? rgba('#2a2420', 0.5) : rgba('#c8c0b0', 0.4);
    ctx.fillRect(x, y, s2, s2 * 0.6);
  }
  ctx.restore();
  // the rows of corn either side, far to near
  const plants: { x: number; y: number; h: number; d: number }[] = [];
  for (const side of [-1, 1]) {
    for (let row = 1; row <= 8; row++) {
      // each row a line from the vanishing point out to the frame's foot
      const xEnd = side < 0 ? 120 - row * 70 : 420 + row * 70;
      for (let j = 0; j < 26; j++) {
        const u = (j + r() * 0.5) / 26;
        const z = u * u;
        const y = HOR + 2 + z * (H - HOR + 30);
        const x = VP + side * 8 + (xEnd - VP - side * 8) * z;
        if (y > H + 30 || x < -20 || x > W + 20) continue;
        plants.push({ x, y, h: 12 + z * 160, d: 1 - z });
      }
    }
  }
  plants.sort((a, b) => a.y - b.y);
  for (const p of plants) corn(ctx, r, p.x, p.y, p.h, Math.min(0.9, p.d * 1.1));
  // the scarecrow among the rows at the right
  const sx = 392;
  const sy = 200;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(1.35, 1.35);
  ctx.translate(-sx, -sy);
  ctx.strokeStyle = '#2a2018';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx, sy - 62);
  ctx.moveTo(sx - 24, sy - 44);
  ctx.lineTo(sx + 24, sy - 44);
  ctx.stroke();
  ctx.fillStyle = '#3a2a1e';
  ctx.beginPath();
  ctx.moveTo(sx - 12, sy - 46);
  ctx.lineTo(sx + 12, sy - 46);
  ctx.lineTo(sx + 9, sy - 18);
  ctx.lineTo(sx - 9, sy - 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a4a2a';
  ctx.beginPath();
  ctx.arc(sx, sy - 56, 7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2a1e14';
  ctx.beginPath();
  ctx.ellipse(sx, sy - 62, 13, 3, 0, 0, TAU);
  ctx.fill();
  ctx.fillRect(sx - 6, sy - 70, 12, 8);
  // the moon's rim along its left side
  ctx.strokeStyle = rgba('#c8d8e8', 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sx - 12, sy - 46);
  ctx.lineTo(sx - 9, sy - 18);
  ctx.moveTo(sx - 24, sy - 45);
  ctx.lineTo(sx - 6, sy - 45);
  ctx.stroke();
  ctx.restore();
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  horizon(ctx);
  field(ctx, r);
}

// ——— the live parts ———

/** Where the beam points at t: scanning the rows, then fixed on each foot in turn as it's zapped. */
function beamAt(t: number): { x: number; y: number; narrow: number; on: number } {
  // the scan: a slow sweep across the field
  const sx = 280 + Math.sin(t * w(0.9)) * 190;
  const sy = 236 + Math.sin(t * w(1.8)) * 20;
  let x = sx;
  let y = sy;
  let narrow = 0;
  for (const f of FEET) {
    const k = t - f.zap;
    // swing onto it, hold, swing back to the scan
    const lock = sstep(-0.55, -0.15, k) * (1 - sstep(0.45, 0.85, k));
    if (lock > 0) {
      x = lerp(x, f.x, lock);
      y = lerp(y, f.y - 4, lock);
      narrow = Math.max(narrow, lock);
    }
  }
  const on = 1;
  return { x, y, narrow, on };
}

/** The drone: a saucer of brushed steel with a pizza for its dome (crust rim, sauce, cheese, pepperoni), four little
 *  rotors on arms, a ring of running lights, the searchlight's lens under it. Painted once; the rotors and lights are
 *  live. */
function droneCanvas(): HTMLCanvasElement {
  const dw = DRONE.w;
  const pad = 8;
  const [c, x] = makeCanvas(dw + pad * 2, 80 + pad * 2);
  const cx = dw / 2 + pad;
  const cy = 46 + pad;
  // the arms out to the rotors
  x.strokeStyle = '#3a4048';
  x.lineWidth = 4;
  x.beginPath();
  x.moveTo(cx - dw * 0.5, cy - 6);
  x.lineTo(cx + dw * 0.5, cy - 6);
  x.stroke();
  // the saucer: a lens of brushed steel, lit from the moon (upper left), its underside dark with the light's lens
  const body = (g: Ctx) => g.ellipse(cx, cy, dw * 0.42, 13, 0, 0, TAU);
  solid(x, body, { x: cx - dw * 0.42, y: cy - 13, w: dw * 0.84, h: 26 }, 'chrome', '#8a96a4', { line: CARD_LINE, ink: INK });
  // (brushed lines painted, not the texture: this is painted live, when the textures may have been let go)
  x.save();
  x.beginPath();
  body(x);
  x.clip();
  for (let i = 0; i < 18; i++) {
    x.strokeStyle = rgba(i % 2 ? '#ffffff' : '#3a4450', 0.12);
    x.lineWidth = 1;
    x.beginPath();
    x.ellipse(cx, cy, dw * 0.42 - i * 2.2, 13 - i * 0.6, 0, Math.PI * 1.05, Math.PI * 1.95);
    x.stroke();
  }
  x.restore();
  x.fillStyle = rgba('#0a1014', 0.45);
  x.beginPath();
  x.ellipse(cx, cy + 4, dw * 0.4, 8, 0, 0, Math.PI);
  x.fill();
  x.fillStyle = '#9af8f0';
  x.beginPath();
  x.ellipse(cx, cy + 10, 10, 3.5, 0, 0, TAU);
  x.fill();
  // the pizza dome on top: crust ring, sauce, cheese blisters, pepperoni
  const pz = (g: Ctx) => g.ellipse(cx, cy - 10, dw * 0.3, 12, 0, Math.PI, TAU);
  const pg = x.createLinearGradient(0, cy - 22, 0, cy - 8);
  pg.addColorStop(0, '#f8d870');
  pg.addColorStop(1, '#d89a3a');
  x.beginPath();
  pz(x);
  x.closePath();
  x.fillStyle = pg;
  x.fill();
  x.strokeStyle = INK;
  x.lineWidth = CARD_LINE * 0.8;
  x.stroke();
  x.save();
  x.beginPath();
  pz(x);
  x.closePath();
  x.clip();
  const r = rng(5);
  for (let i = 0; i < 7; i++) {
    const px = cx + (r() - 0.5) * dw * 0.5;
    const py = cy - 12 - r() * 8;
    x.fillStyle = '#b82a1a';
    x.beginPath();
    x.ellipse(px, py, 5, 3, 0, 0, TAU);
    x.fill();
    x.fillStyle = rgba('#ff8a6a', 0.6);
    x.beginPath();
    x.ellipse(px - 1.5, py - 1, 2, 1, 0, 0, TAU);
    x.fill();
  }
  for (let i = 0; i < 12; i++) {
    x.fillStyle = rgba('#fff4c0', 0.7);
    x.beginPath();
    x.arc(cx + (r() - 0.5) * dw * 0.55, cy - 10 - r() * 10, 1.2 + r(), 0, TAU);
    x.fill();
  }
  x.restore();
  // the crust where the dome meets the saucer
  x.strokeStyle = '#a86a2a';
  x.lineWidth = 4;
  x.beginPath();
  x.ellipse(cx, cy - 10, dw * 0.3, 4, 0, 0, Math.PI);
  x.stroke();
  // the rotor hubs
  for (const s of [-1, 1]) {
    x.fillStyle = '#2a3038';
    x.beginPath();
    x.ellipse(cx + s * dw * 0.5, cy - 8, 6, 3, 0, 0, TAU);
    x.fill();
  }
  return c;
}

const NIGHT: FootLight = {
  key: { from: [-0.7, -0.7], lit: '#f4f8ff', shade: '#3a4660' },
  wash: '#e4eaf2',
  bounce: { col: '#5a5040', a: 0.25 },
  rims: [{ from: [-0.8, -0.6], col: '#d8ecff', a: 1, w: 3.5 }, { from: [0.6, -0.8], col: '#6af0e0', a: 0.5, w: 2.5 }],
};
interface Parts {
  drone: HTMLCanvasElement;
  feet: { rest: LitFoot; hit: LitFoot; col: HTMLCanvasElement }[];
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const feet: Parts['feet'] = [];
  for (const f of FEET) {
    const rest = legTop(yield* litFootSteps(f.id, pose({ curl: -0.3, wiggle: [0.2, -0.1, 0.15, -0.1, 0.2] }), f.w, { leg: 120, light: NIGHT }));
    yield;
    const hit = legTop(yield* litFootSteps(f.id, STANCES.struck.pose, f.w, { leg: 120, light: NIGHT }));
    yield;
    feet.push({ rest, hit, col: legColumn(rest, { col: '#060a14', a: 0.85 }) });
  }
  return (partsC.v = { drone: droneCanvas(), feet });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The drone's hover at t: a slow bob and sway, a tilt towards where its beam points. */
function hoverAt(t: number): { x: number; y: number; tilt: number } {
  const b = beamAt(t);
  return { x: DRONE.x + Math.sin(t * w(0.6)) * 10, y: DRONE.y + Math.sin(t * w(1.7)) * 4, tilt: (b.x - DRONE.x) * 0.0006 };
}

/** The searchlight: a teal cone from the drone's lens to the corn, its pool on the rows, moths in it. */
function beam(ctx: Ctx, t: number): void {
  const d = hoverAt(t);
  const b = beamAt(t);
  const x0 = d.x;
  const y0 = d.y + 18;
  const spread = lerp(46, 18, b.narrow);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(x0, y0, b.x, b.y);
  g.addColorStop(0, rgba('#6af0e0', 0.38));
  g.addColorStop(1, rgba('#3ad8c8', 0.14));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x0 - 7, y0);
  ctx.lineTo(x0 + 7, y0);
  ctx.lineTo(b.x + spread, b.y);
  ctx.lineTo(b.x - spread, b.y);
  ctx.closePath();
  ctx.fill();
  // its pool on the corn
  glowFast(ctx, b.x, b.y, spread * 1.6, '#4af0d8', 0.35 + b.narrow * 0.2);
  // moths and dust caught in it
  for (let i = 0; i < 10; i++) {
    const u = hash(i);
    const ph = ((t / LOOP) * (3 + (i % 3)) + hash(i + 4)) % 1;
    const px = lerp(x0, b.x, u) + Math.sin(ph * TAU * 2 + i) * spread * u * 0.6;
    const py = lerp(y0, b.y, u) + Math.cos(ph * TAU * 3 + i) * 4;
    ctx.fillStyle = rgba('#e8fff8', 0.7);
    ctx.fillRect(px, py, 1.6, 1.6);
  }
  ctx.restore();
}

/** The drone itself: its painted body, spinning rotor discs, running lights chasing round its rim. */
function drone(ctx: Ctx, P: Parts, t: number): void {
  const d = hoverAt(t);
  const c = P.drone;
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.tilt);
  ctx.drawImage(c, -c.width / 2, -46 - 8);
  // the rotors: blurred discs flickering
  for (const s of [-1, 1]) {
    const rx = s * DRONE.w * 0.5;
    ctx.fillStyle = rgba('#c8d8e8', 0.22 + 0.1 * Math.sin(t * w(50) + s));
    ctx.beginPath();
    ctx.ellipse(rx, -10, 22, 4, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.5);
    ctx.lineWidth = 1;
    const a = t * w(40) * s;
    ctx.beginPath();
    ctx.moveTo(rx + Math.cos(a) * 22, -10 + Math.sin(a) * 4);
    ctx.lineTo(rx - Math.cos(a) * 22, -10 - Math.sin(a) * 4);
    ctx.stroke();
  }
  // the running lights round the rim
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const lx = Math.cos(a) * DRONE.w * 0.42;
    const ly = Math.sin(a) * 13;
    if (ly < -4) continue;
    // (4 runs round a second, 28 a loop; a hair on (0.008 of a run, 2 ms), so no light turns on or off just at the loop
    // point, and the still's lights are as they were)
    const on = ((t * 4 + i / 10 + 0.008) % 1) < 0.35;
    glowFast(ctx, lx, ly, on ? 7 : 3, i % 2 ? '#ff4a5a' : '#4af0d8', on ? 0.9 : 0.35);
  }
  ctx.restore();
}

/** The zap: a bolt crackling down the beam to the foot, a flash at it. */
function zap(ctx: Ctx, t: number): void {
  const d = hoverAt(t);
  for (const [i, f] of FEET.entries()) {
    const k = t - f.zap;
    if (k < 0 || k > 0.35) continue;
    const a = 1 - k / 0.35;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a;
    bolt(ctx, rng(i * 31 + Math.floor(t * 24)), d.x, d.y + 20, f.x, f.y - f.w * 0.5, { w: 2.2, segs: 9, amp: 18, forks: 2, live: true, col: { glow: '#3ad8c8', body: '#b8fff4', core: '#ffffff' } });
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, f.x, f.y - f.w * 0.5, f.w * 0.9, '#8af8ec', 0.3 * a);
    ctx.restore();
  }
}

/** The zap's impact on its foot (drawn over it): sparks thrown off, a teal rim along its edge, dust kicked up off the
 *  track. */
function impact(ctx: Ctx, t: number): void {
  for (const [i, f] of FEET.entries()) {
    const k = t - f.zap;
    if (k < 0 || k > 0.6) continue;
    const a = 1 - k / 0.6;
    const jump = k < 0.7 ? Math.sin((k / 0.7) * Math.PI) * f.w * 0.55 : 0;
    const cy = f.y - jump - f.w * 0.5;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#c8fff8', a);
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let j = 0; j < 10; j++) {
      const ang = hash(i * 17 + j) * TAU;
      const r0 = f.w * 0.45 + k * f.w * 0.8;
      const r1 = r0 + 6 + hash(j + i) * 10;
      ctx.beginPath();
      ctx.moveTo(f.x + Math.cos(ang) * r0, cy + Math.sin(ang) * r0 * 0.8);
      ctx.lineTo(f.x + Math.cos(ang) * r1, cy + Math.sin(ang) * r1 * 0.8);
      ctx.stroke();
    }
    ctx.restore();
    // dust off the track where it jumped from
    for (let j = 0; j < 6; j++) {
      const dx = (j - 2.5) * f.w * 0.18;
      ctx.fillStyle = rgba('#a8a090', 0.45 * a);
      ctx.beginPath();
      ctx.arc(f.x + dx * (1 + k * 2), f.y - k * 12 - Math.abs(dx) * 0.1, f.w * 0.08 + k * f.w * 0.15, 0, TAU);
      ctx.fill();
    }
  }
}

/** The feet: standing on the track, each jumping when zapped (a flash on it, smoke after). */
function feet(ctx: Ctx, P: Parts, t: number): void {
  // far to near
  const order = [2, 1, 0];
  for (const i of order) {
    const f = FEET[i];
    const p = P.feet[i];
    const k = t - f.zap;
    const hit = k > 0 && k < 0.9;
    const jump = k > 0 && k < 0.7 ? Math.sin((k / 0.7) * Math.PI) * f.w * 0.55 : 0;
    const st = { tilt: hit ? Math.sin(k * 30) * 0.06 : Math.sin(t * w(1) + i) * 0.02, sx: 1, sy: 1, lift: (jump * 220) / f.w };
    groundShadow(ctx, f.x + 4, f.y + 1, f.w * 0.48 * (1 - jump / 100), f.w * 0.1, 0.8 * (1 - jump / 90), '#06060a');
    drawLegColumn(ctx, hit ? p.hit : p.rest, p.col, st, f.x, f.y, f.w, 320);
    drawLitFoot(ctx, hit ? p.hit : p.rest, st, f.x, f.y, f.w);
    // the beam's teal on it when it's in it, the zap's flash
    const b = beamAt(t);
    const inBeam = Math.max(0, 1 - Math.hypot(b.x - f.x, b.y - f.y) / 60);
    if (inBeam > 0 || hit) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, f.x, f.y - jump - f.w * 0.75, f.w * 0.6, '#4af0d8', 0.2 * inBeam + (hit ? 0.12 * (1 - k / 0.9) : 0));
      ctx.restore();
    }
    // smoke curling off after
    if (k > 0.2 && k < 1.6) {
      for (let j = 0; j < 3; j++) {
        const ph = ((k - 0.2) / 1.4 + j * 0.2) % 1;
        ctx.fillStyle = rgba('#b8c0c8', 0.4 * (1 - ph));
        ctx.beginPath();
        ctx.arc(f.x + (j - 1) * f.w * 0.2 + Math.sin(ph * 6 + j) * 4, f.y - jump - f.w * 0.7 - ph * 40, 4 + ph * 8, 0, TAU);
        ctx.fill();
      }
    }
  }
}

/** Fireflies drifting over the corn. */
function fireflies(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 12; i++) {
    const ph = ((t / LOOP) * (1 + (i % 2)) + hash(i)) % 1;
    const x = hash(i + 3) * W + Math.sin(ph * TAU + i) * 20;
    const y = HOR + 20 + hash(i + 5) * 90 + Math.cos(ph * TAU * 2 + i) * 8;
    const on = Math.max(0, Math.sin(ph * TAU * 3 + i));
    glowFast(ctx, x, y, 5, '#d8ff6a', 0.6 * on);
  }
  ctx.restore();
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  fireflies(ctx, t);
  beam(ctx, t);
  zap(ctx, t);
  feet(ctx, P, t);
  impact(ctx, t);
  drone(ctx, P, t);
}

export const PIZZADRONE_CARD: CardSceneSpec = {
  id: 'pizzadrone',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 150, r: 120 },
  budget: 2.25 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#e8f4f8', 0.03, { warm: '#ffc080', cool: '#3a6ac8', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.45, '#04060c', 0.5),
};

registerCardScene(PIZZADRONE_CARD, (k) => {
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
