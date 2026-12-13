// Hero Hotline's card (Epic: a window, always moving): the butterfly net (the Epic gate, HH3). A sunflower field at
// noon, low on the dirt path between the rows: sunflowers taller than everything at both sides, their faces to the sun,
// the field running off in rows to a farmhouse and a line of poplars, a blue sky with fair-weather clouds. Pedicure
// Patty stands on the path with a big butterfly net, its pole gripped in her toes, waiting. The Lightning Kid (the
// game's hero sighting: a lightning bolt in a little white cape) streaks across the sky in a yellow trail; she swings,
// and the net scoops him out of the air. He fizzes and wriggles in the bag, sparks crackling through the mesh, the
// net jerking her about; then the net tips and he zips out and away, and Patty swings back to wait for the next one.
// Bees, petals on the breeze.
//
// Far to near: the sky, the far field and the farm, the path, the sunflowers at the sides; live: Patty and the net,
// the Kid and his streak, the sparks, the bees and petals.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowAt, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegOn, drawLitFoot, legTop, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { cloud } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, mix, rgba } from '../../art/util';
import { props as heroProps } from '../props/heroes';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('herohotline');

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
const INK = '#2a1a10';

const HZ = 150;
/** Patty on the path (her sole's contact), and where her toes grip the net's pole. */
const FOOT = { x: 196, y: 262, w: 118 };
const GRIP = { dx: 40, dy: -8 };
/** The net: its pole's length and its hoop. */
const POLE = 214;
const HOOP = 62;
/** The pole's angle (from upright, + to our right): waiting, the catch. */
const READY = -0.55;
const CATCH = 0.62;
/** The beats. */
const T = { come: 1.0, swing: 1.45, catch: 1.85, release: 4.7, gone: 5.2, back: 5.6 };
const STILL_T = 2.25;

// ——— the still world ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HZ);
  g.addColorStop(0, '#2a84e0');
  g.addColorStop(0.75, '#70bcf0');
  g.addColorStop(1, '#c8e8f8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 4);
  cloud(ctx, r, 330, 40, 130, 26, { lit: '#ffffff', body: '#eef4fa', shadow: '#a8c0dc', sunX: 280, sunY: -60, rim: 0.6, kind: 'cumulus', a: 0.95 });
  cloud(ctx, r, 470, 96, 90, 18, { lit: '#ffffff', body: '#e8f0f8', shadow: '#b0c4dc', sunX: 280, sunY: -60, rim: 0.6, kind: 'cumulus', a: 0.85 });
  cloud(ctx, r, 120, 110, 70, 14, { lit: '#ffffff', body: '#e8f0f8', shadow: '#b0c4dc', sunX: 280, sunY: -60, rim: 0.6, kind: 'cumulus', a: 0.7 });
}

/** The far field: rows of sunflowers running off to the horizon as dots of yellow, a red farmhouse and its barn, a
 *  line of poplars, the haze. */
function farField(ctx: Ctx, r: R): void {
  // poplars and the farm on the horizon
  for (let i = 0; i < 9; i++) {
    const x = 330 + i * 26 + r() * 8;
    const h = 30 + r() * 14;
    ctx.fillStyle = mix('#5a8a5a', '#8ab08a', 0.5 + r() * 0.3);
    ctx.beginPath();
    ctx.ellipse(x, HZ - h / 2, 6, h / 2, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#c8504a';
  ctx.fillRect(250, HZ - 22, 34, 22);
  ctx.fillStyle = '#8a3a3a';
  ctx.beginPath();
  ctx.moveTo(246, HZ - 22);
  ctx.lineTo(267, HZ - 36);
  ctx.lineTo(288, HZ - 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4f0e8';
  ctx.fillRect(292, HZ - 16, 22, 16);
  ctx.fillStyle = '#6a5a5a';
  ctx.beginPath();
  ctx.moveTo(289, HZ - 16);
  ctx.lineTo(303, HZ - 26);
  ctx.lineTo(317, HZ - 16);
  ctx.fill();
  // the field: rows converging on the far path, sunflower heads dotted along them smaller with distance
  const g = ctx.createLinearGradient(0, HZ, 0, H);
  g.addColorStop(0, '#9ab85a');
  g.addColorStop(1, '#4a7a2a');
  ctx.fillStyle = g;
  ctx.fillRect(0, HZ, W, H - HZ);
  for (let row = 0; row < 44; row++) {
    const z = 1 + row * 0.22;
    const y = HZ + 150 / z;
    const n = Math.round(30 + row * 6);
    for (let i = 0; i < n; i++) {
      const x = (i / n) * (W + 40) - 20 + (r() - 0.5) * 8;
      if (Math.abs(x - pathX(y)) < pathW(y) * 0.7) continue;
      const s = 9 / z;
      ctx.fillStyle = mix('#3a6a2a', '#6a9a3a', r());
      ctx.beginPath();
      ctx.arc(x, y - s * 0.4, s * 0.9, 0, TAU);
      ctx.fill();
      ctx.fillStyle = mix('#f8c020', '#ffe060', r());
      ctx.beginPath();
      ctx.arc(x, y - s * 1.3, s * 0.7, 0, TAU);
      ctx.fill();
      if (s > 2.5) {
        ctx.fillStyle = '#6a3a1a';
        ctx.beginPath();
        ctx.arc(x, y - s * 1.3, s * 0.28, 0, TAU);
        ctx.fill();
      }
    }
  }
  // the haze at the horizon
  const hz = ctx.createLinearGradient(0, HZ - 10, 0, HZ + 24);
  hz.addColorStop(0, rgba('#e8f4fa', 0));
  hz.addColorStop(0.4, rgba('#e8f4fa', 0.55));
  hz.addColorStop(1, rgba('#e8f4fa', 0));
  ctx.fillStyle = hz;
  ctx.fillRect(0, HZ - 10, W, 34);
}

/** The dirt path: from under Patty off to the horizon, its two wheel ruts, a grassy hump down the middle, stones. */
const pathX = (y: number) => lerp(300, 214, (y - HZ) / (H - HZ));
const pathW = (y: number) => lerp(6, 210, ((y - HZ) / (H - HZ)) ** 1.1);
function path(ctx: Ctx, r: R): void {
  const p = (c: Ctx) => {
    c.moveTo(pathX(HZ) - pathW(HZ) / 2, HZ);
    for (let y = HZ; y <= H + 2; y += 4) c.lineTo(pathX(y) - pathW(y) / 2, y);
    for (let y = H + 2; y >= HZ; y -= 4) c.lineTo(pathX(y) + pathW(y) / 2, y);
    c.closePath();
  };
  ctx.save();
  ctx.beginPath();
  p(ctx);
  ctx.clip();
  surface(ctx, r, { x: 0, y: HZ, w: W, h: H - HZ }, '#c8a070', { vary: 0.5, mottle: 0.4, strokes: 0.3, seed: 6 });
  texture(ctx, 'stone', p, { x: 0, y: HZ, w: W, h: H - HZ }, { scale: 50, alpha: 0.3 });
  // the ruts, darker, and the grass hump between
  for (const s of [-0.28, 0.28]) {
    ctx.strokeStyle = rgba('#7a5a3a', 0.45);
    ctx.lineWidth = 1;
    for (let y = HZ; y < H; y += 2) {
      ctx.lineWidth = Math.max(0.5, pathW(y) * 0.12);
      ctx.beginPath();
      ctx.moveTo(pathX(y) + s * pathW(y), y);
      ctx.lineTo(pathX(y + 2) + s * pathW(y + 2), y + 2);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 70; i++) {
    const y = lerp(HZ + 4, H, r() ** 0.7);
    const x = pathX(y) + (r() - 0.5) * pathW(y) * 0.2;
    ctx.strokeStyle = mix('#5a8a2a', '#8ab04a', r());
    ctx.lineWidth = 1;
    const h = pathW(y) * 0.04 + 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (r() - 0.5) * h, y - h * 1.5);
    ctx.stroke();
  }
  // stones and pebbles, lit on top
  for (let i = 0; i < 26; i++) {
    const y = lerp(HZ + 20, H, r());
    const x = pathX(y) + (r() - 0.5) * pathW(y) * 0.9;
    const s = pathW(y) * 0.02 + 0.8;
    ctx.fillStyle = '#8a7a6a';
    ctx.beginPath();
    ctx.ellipse(x, y, s * 1.4, s, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#fff4e0', 0.6);
    ctx.beginPath();
    ctx.ellipse(x - s * 0.3, y - s * 0.4, s * 0.6, s * 0.35, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** A sunflower: its stem, two big leaves, its head (a ring of yellow petals round a brown face of seeds in their
 *  spiral), turned to the sun up behind us, lit from above. */
function sunflower(ctx: Ctx, r: R, x: number, y: number, s: number, lean: number): void {
  const hx = x + lean * 60 * s;
  const hy = y - 230 * s;
  // stem
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9 * s + 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x, y - 140 * s, hx, hy + 30 * s);
  ctx.stroke();
  ctx.strokeStyle = '#4a8a2a';
  ctx.lineWidth = 9 * s;
  ctx.stroke();
  ctx.strokeStyle = rgba('#a8d070', 0.7);
  ctx.lineWidth = 2.4 * s;
  ctx.stroke();
  // leaves
  for (const [ly, side] of [[0.4, -1], [0.62, 1], [0.8, -1]] as const) {
    const lx = x + lean * 60 * s * ly * ly;
    const lyy = y - 230 * s * ly;
    const leaf = (c: Ctx) => {
      c.moveTo(lx, lyy);
      c.bezierCurveTo(lx + side * 50 * s, lyy - 30 * s, lx + side * 90 * s, lyy - 4 * s, lx + side * 96 * s, lyy + 14 * s);
      c.bezierCurveTo(lx + side * 70 * s, lyy + 20 * s, lx + side * 30 * s, lyy + 16 * s, lx, lyy);
      c.closePath();
    };
    solid(ctx, leaf, { x: lx - 100 * s, y: lyy - 40 * s, w: 200 * s, h: 70 * s }, 'canvas', '#4a8a2a', { line: Math.max(1, 2 * s), ink: INK, texA: 0.15 });
    ctx.strokeStyle = rgba('#a8d070', 0.7);
    ctx.lineWidth = Math.max(0.6, 1.4 * s);
    ctx.beginPath();
    ctx.moveTo(lx, lyy);
    ctx.quadraticCurveTo(lx + side * 50 * s, lyy - 14 * s, lx + side * 92 * s, lyy + 12 * s);
    ctx.stroke();
  }
  // petals: two rings, the back ones darker
  const R0 = 46 * s;
  for (const [ring, col, len] of [[0, '#e8a010', 1.0], [1, '#ffd030', 0.9]] as const) {
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU + ring * 0.14 + (r() - 0.5) * 0.06;
      const l = R0 * (0.95 + len * 0.6 + (r() - 0.5) * 0.15);
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(R0 * 0.55, -R0 * 0.12);
      ctx.quadraticCurveTo(l * 0.8, -R0 * 0.2, l, 0);
      ctx.quadraticCurveTo(l * 0.8, R0 * 0.2, R0 * 0.55, R0 * 0.12);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = rgba('#8a5a10', 0.7);
      ctx.lineWidth = Math.max(0.5, 1.1 * s);
      ctx.stroke();
      ctx.restore();
    }
  }
  // the face: brown seeds in their spiral, darker at the middle, a lit rim
  const fg = ctx.createRadialGradient(hx - R0 * 0.2, hy - R0 * 0.25, 0, hx, hy, R0 * 0.62);
  fg.addColorStop(0, '#8a5a2a');
  fg.addColorStop(1, '#3a2010');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.arc(hx, hy, R0 * 0.62, 0, TAU);
  ctx.fill();
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < 140; i++) {
    const d = Math.sqrt(i / 140) * R0 * 0.58;
    const a = i * golden;
    ctx.fillStyle = i % 3 ? rgba('#c88a4a', 0.55) : rgba('#1a0a04', 0.5);
    ctx.beginPath();
    ctx.arc(hx + Math.cos(a) * d, hy + Math.sin(a) * d, Math.max(0.5, 1.6 * s), 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1, 2 * s);
  ctx.beginPath();
  ctx.arc(hx, hy, R0 * 0.62, 0, TAU);
  ctx.stroke();
}

/** The tall sunflowers at both sides of the path, near and big, a few behind them smaller. */
function sides(ctx: Ctx, r: R): void {
  for (const [x, y, s, lean] of [[40, 300, 0.62, 0.3], [92, 296, 0.5, -0.1], [470, 300, 0.66, -0.3], [530, 296, 0.52, 0.2], [418, 286, 0.42, 0.1], [140, 284, 0.38, 0.2]] as const) {
    sunflower(ctx, r, x, y, s, lean);
  }
  // the near grass at the path's edges
  for (let i = 0; i < 90; i++) {
    const x = r() < 0.5 ? r() * 110 : 380 + r() * 180;
    const y = 280 + r() * 22;
    ctx.strokeStyle = mix('#3a7a2a', '#8ab84a', r());
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 8, y - 10, x + (r() - 0.5) * 14, y - 18 - r() * 10);
    ctx.stroke();
  }
}

// ——— the live parts ———

const NOON: FootLight = {
  key: { from: [-0.3, -1], lit: '#fffaf0', shade: '#8a9aa8' },
  wash: '#fffcf4',
  bounce: { col: '#d8b880', a: 0.3 },
  rims: [{ from: [0.8, -0.6], col: '#fff0c0', a: 0.7, w: 3 }],
};

interface Parts {
  stand: LitFoot;
  /** Gripping hard on the swing and the catch. */
  grip: LitFoot;
  kid: HTMLCanvasElement;
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const stand = legTop(yield* litFootSteps('patty', STANCES.rest.pose, FOOT.w, { leg: 120, light: NOON }));
  yield;
  const grip = legTop(yield* litFootSteps('patty', pose({ curl: 0.25, wiggle: [0.35, -0.15, 0.15, -0.15, 0.25] }), FOOT.w, { leg: 120, light: NOON }));
  yield;
  const kid = heroProps.s_kid();
  return (partsC.v = { stand, grip, kid });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The pole's angle at t: waiting (a little bob), the swing (anticipation back, then fast), held up through the catch
 *  with jerks as he wriggles, tipping to let him go, easing back. */
function poleAt(t: number): number {
  const wait = READY + Math.sin(t * w(2)) * 0.03;
  if (t < T.swing - 0.35) return wait;
  if (t < T.swing) return lerp(wait, READY - 0.18, sstep(T.swing - 0.35, T.swing, t));
  if (t < T.catch) return lerp(READY - 0.18, CATCH, sstep(T.swing, T.catch, t) ** 0.7);
  if (t < T.release) {
    const k = t - T.catch;
    const over = Math.exp(-k * 5) * Math.sin(k * 14) * 0.12;
    const jerk = sstep(T.catch + 0.3, T.catch + 0.6, t) * Math.sin(t * w(9)) * 0.05 * (1 - sstep(T.release - 0.4, T.release, t));
    return CATCH + over + jerk;
  }
  if (t < T.back) return lerp(CATCH, CATCH + 0.25, sstep(T.release, T.gone, t));
  // (back to the ready, swaying as it waits there: the loop's start)
  const k = sstep(T.back, LOOP - 0.2, t);
  return lerp(CATCH + 0.25, READY + Math.sin(t * w(2)) * 0.03, k);
}

/** The grip on the card, and the hoop's centre for a pole angle. */
function grip(): [number, number] {
  return [FOOT.x + GRIP.dx, FOOT.y + GRIP.dy];
}
function hoopAt(a: number): [number, number] {
  const [gx, gy] = grip();
  return [gx + Math.sin(a) * POLE, gy - Math.cos(a) * POLE];
}

/** Where the Kid is at t, and whether he's in the net. */
function kidAt(t: number): { x: number; y: number; ang: number; inNet: boolean; streak: number } | null {
  if (t < T.come) return null;
  if (t < T.catch) {
    // streaking in from the left across the sky, a little wave in his flight, into the net's mouth
    const k = sstep(T.come, T.catch, t);
    const [hx, hy] = hoopAt(poleAt(T.catch));
    const x = lerp(-80, hx, k);
    const y = lerp(60, hy, k) + Math.sin(k * 7) * 8 * (1 - k);
    return { x, y, ang: 0.1, inNet: false, streak: 1 };
  }
  if (t < T.release + 0.2) {
    const [hx, hy] = hoopAt(poleAt(t));
    return { x: hx + 16, y: hy + 34, ang: Math.sin(t * w(12)) * 0.4, inNet: true, streak: 0 };
  }
  if (t < T.gone + 0.6) {
    // out of the net and away, up and off to the right
    const k = sstep(T.release + 0.2, T.gone + 0.6, t);
    const [hx, hy] = hoopAt(poleAt(T.release + 0.2));
    return { x: lerp(hx + 16, W + 120, k), y: lerp(hy + 34, -40, k) - Math.sin(k * Math.PI) * 20, ang: -0.5, inNet: false, streak: 1 };
  }
  return null;
}

/** The net: its wooden pole from her toes, the steel hoop seen a little edge-on, the mesh bag trailing behind the
 *  swing (or bulging with the Kid). */
function net(ctx: Ctx, t: number, bulge: number): void {
  const a = poleAt(t);
  // (its swing's speed, round the loop's end)
  const wrap = (x: number) => ((x % LOOP) + LOOP) % LOOP;
  const da = (poleAt(wrap(t + 0.03)) - poleAt(wrap(t - 0.03))) / 0.06;
  const [gx, gy] = grip();
  const [hx, hy] = hoopAt(a);
  // the pole
  const px = Math.sin(a);
  const py = -Math.cos(a);
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(gx - px * 14, gy - py * 14);
  ctx.lineTo(hx - px * HOOP, hy - py * HOOP);
  ctx.stroke();
  ctx.strokeStyle = '#c8904a';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffe0a8', 0.8);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(gx - px * 14 - 1.5, gy - py * 14);
  ctx.lineTo(hx - px * HOOP - 1.5, hy - py * HOOP);
  ctx.stroke();
  // the bag: from the hoop's rim to its tip, trailing against the swing and hanging under gravity, fuller with him in
  const trail = Math.max(-1, Math.min(1, -da * 0.25));
  const tipX = hx + Math.cos(a) * trail * 60 + bulge * 10;
  const tipY = hy + 92 + Math.sin(a) * trail * 20 - Math.abs(trail) * 20 + bulge * 10;
  const ex = Math.cos(a) * HOOP;
  const ey = Math.sin(a) * HOOP;
  const bag = (c: Ctx) => {
    c.moveTo(hx - ex, hy - ey);
    c.quadraticCurveTo(tipX - 40 - bulge * 24, tipY - 10, tipX, tipY);
    c.quadraticCurveTo(tipX + 40 + bulge * 24, tipY - 20, hx + ex, hy + ey);
    c.closePath();
  };
  ctx.save();
  ctx.beginPath();
  bag(ctx);
  ctx.fillStyle = rgba('#ffffff', 0.12);
  ctx.fill();
  ctx.clip();
  // mesh: two sets of lines across it
  ctx.strokeStyle = rgba('#e8eef8', 0.85);
  ctx.lineWidth = 1.2;
  for (let i = -10; i <= 10; i++) {
    ctx.beginPath();
    ctx.moveTo(hx + i * 8 - 60, hy - 60);
    ctx.lineTo(hx + i * 8 + 60, hy + 120);
    ctx.moveTo(hx + i * 8 + 60, hy - 60);
    ctx.lineTo(hx + i * 8 - 60, hy + 120);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = rgba('#5a6478', 0.9);
  ctx.lineWidth = 2;
  ctx.beginPath();
  bag(ctx);
  ctx.stroke();
  // the hoop: an ellipse turned with the pole
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(a);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(0, 0, HOOP, HOOP * 0.34, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#d8dee8';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, HOOP, HOOP * 0.34, 0, Math.PI * 1.1, Math.PI * 1.7);
  ctx.stroke();
  ctx.restore();
}

/** The Kid: his bolt-and-cape picture, a yellow streak behind him while he flies, a glow; in the net, fizzing. */
function kid(ctx: Ctx, P: Parts, t: number): void {
  const k = kidAt(t);
  if (!k) return;
  const img = P.kid;
  const s = (k.inNet ? 118 : 136) / img.width;
  if (k.streak > 0) {
    // the streak: a tapering yellow trail back along where he's been
    const pts: [number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      const p = kidAt(Math.max(T.come, t - i * 0.03));
      if (p && !p.inNet) pts.push([p.x, p.y]);
    }
    ctx.save();
    ctx.lineCap = 'round';
    for (const [col, wd, a] of [['#ff9a20', 1.25, 0.55], ['#ffd23f', 1, 0.9], ['#fffbe0', 0.35, 0.9]] as const) {
      for (let i = 0; i < pts.length - 1; i++) {
        const u = i / (pts.length - 1);
        ctx.strokeStyle = rgba(col, a * (1 - u));
        ctx.lineWidth = (30 * (1 - u) + 2) * wd;
        ctx.beginPath();
        ctx.moveTo(pts[i][0], pts[i][1]);
        ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  glowFast(ctx, k.x, k.y, 70, '#ffc820', k.inNet ? 0.45 + 0.25 * Math.sin(t * w(40)) : 0.4);
  ctx.save();
  ctx.translate(k.x, k.y);
  ctx.rotate(k.ang);
  ctx.drawImage(img, (-img.width * s) / 2, (-img.height * s) / 2, img.width * s, img.height * s);
  ctx.restore();
  // in the net: sparks crackling out through the mesh
  if (k.inNet) {
    ctx.strokeStyle = rgba('#fff4a0', 0.9);
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const fr = Math.floor(t * 14) + i * 7;
      const a = hash(fr) * TAU;
      const l = 18 + hash(fr + 1) * 22;
      ctx.beginPath();
      ctx.moveTo(k.x, k.y);
      ctx.lineTo(k.x + Math.cos(a) * l * 0.5 + (hash(fr + 2) - 0.5) * 8, k.y + Math.sin(a) * l * 0.5);
      ctx.lineTo(k.x + Math.cos(a) * l, k.y + Math.sin(a) * l);
      ctx.stroke();
    }
  }
}

/** A few strands of the net's mesh across him where he's caught. */
function meshOver(ctx: Ctx, x: number, y: number, t: number): void {
  const a = poleAt(t);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.beginPath();
  ctx.ellipse(0, 4, 44, 36, 0, 0, TAU);
  ctx.clip();
  ctx.strokeStyle = rgba('#f4f8ff', 0.6);
  ctx.lineWidth = 1.4;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 16 - 40, -50);
    ctx.lineTo(i * 16 + 40, 50);
    ctx.moveTo(i * 16 + 40, -50);
    ctx.lineTo(i * 16 - 40, 50);
    ctx.stroke();
  }
  ctx.restore();
}

/** Patty: standing on the path gripping the pole, leaning into the swing, jerked about by the catch. */
function patty(ctx: Ctx, P: Parts, t: number): void {
  const a = poleAt(t);
  // (planted: only a lean into the swing and a jolt as he wriggles)
  const tilt = (a - READY) * 0.03 + (t > T.catch && t < T.release ? Math.sin(t * w(9)) * 0.012 : 0);
  const hard = sstep(T.swing - 0.4, T.swing - 0.2, t) * (1 - sstep(T.gone, T.back, t));
  const st = { tilt, sx: 1, sy: 1 - hard * 0.03, lift: 0 };
  groundShadow(ctx, FOOT.x + 12, FOOT.y + 3, FOOT.w * 0.5, 8, 0.65, '#3a2a10');
  drawLegOn(ctx, P.stand, st, FOOT.x, FOOT.y, FOOT.w);
  drawLitFoot(ctx, P.stand, st, FOOT.x, FOOT.y, FOOT.w);
  if (hard > 0) {
    ctx.globalAlpha = hard;
    drawLitFoot(ctx, P.grip, st, FOOT.x, FOOT.y, FOOT.w);
    ctx.globalAlpha = 1;
  }
}

/** Bees about the sunflowers and petals blowing across. */
function life(ctx: Ctx, t: number): void {
  for (let i = 0; i < 4; i++) {
    const cx = [70, 480, 120, 520][i];
    const cy = [150, 140, 210, 200][i];
    // (each wobble a whole number of times a loop)
    const r = 2 + (i % 2);
    const x = cx + Math.cos(t * w(r) + i) * 26 + Math.sin(t * w(r * 2.3) + i * 2.3) * 8;
    const y = cy + Math.sin(t * w(r * 1.4) + i * 1.4) * 14;
    ctx.fillStyle = '#ffd020';
    ctx.beginPath();
    ctx.ellipse(x, y, 4.4, 3, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillRect(x - 1, y - 3, 1.6, 6);
    ctx.fillStyle = rgba('#ffffff', 0.7);
    const fl = Math.sin(t * w(60) + i) > 0 ? 1 : 0.6;
    ctx.beginPath();
    ctx.ellipse(x - 1, y - 4, 3 * fl, 1.8, -0.4, 0, TAU);
    ctx.ellipse(x + 2, y - 4, 3 * fl, 1.8, 0.4, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 6; i++) {
    const ph = ((t / LOOP) * (1 + (i % 2)) + hash(i)) % 1;
    const x = lerp(-20, W + 20, ph);
    const y = 60 + hash(i + 5) * 160 + Math.sin(ph * 12 + i) * 12;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ph * 12 + i);
    ctx.fillStyle = '#ffc828';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5, 2, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  const k = kidAt(t);
  const bulge = k?.inNet ? 1 : 0;
  // (the net behind her, so her toes close over its pole; in the net he's drawn over the bag and a few strands of
  // its mesh over him, so he stays bright)
  net(ctx, t, bulge);
  patty(ctx, P, t);
  kid(ctx, P, t);
  if (k?.inNet) meshOver(ctx, k.x, k.y, t);
  life(ctx, t);
}

export const HEROHOTLINE_CARD: CardSceneSpec = {
  id: 'herohotline',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 130, r: 110 },
  budget: 2.25 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => {
      sky(ctx, r);
      farField(ctx, r);
      path(ctx, r);
      sides(ctx, r);
      glowAt(ctx, 280, -40, 200, '#fff8d0', 0.25);
    } },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff8e8', 0.04, { warm: '#ffc060', cool: '#5a90d0', a: 0.1 }),
  shade: cardVignette({ frame: 'window' }, 0.25, '#2a1a08', 0.5),
};

registerCardScene(HEROHOTLINE_CARD, (k) => {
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

