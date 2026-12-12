// Storm Caller's card (Epic: a window, always moving): the pet cloud (the Epic gate, SC3). A suburban street at dusk,
// low on the pavement: Pedicure Patty walks a little thundercloud on a leash looped round her toe, the way you'd walk a
// dog. It rains on her the whole way (she's soaked, it doesn't care), and as they pass each house it growls, darkens
// and zaps the neighbour waiting on the doorstep with a short kinked bolt: Clumsy Clara, Hairy Harold, Toe-Sock Tina
// jump in turn, smoking. Around them: the houses' gables and lit windows against an orange-violet sky, front hedges, a
// letterbox on its post, a street lamp coming on, parked cars along the kerb; below, the pavement's slabs with their
// cracks and puddles holding the sky and the lamps, the rain's splashes round Patty.
//
// Far to near: the sky, the houses and hedges, the street and the cars, the pavement; live: the cloud (its face, its
// rain, its zaps), Patty, the neighbours, the splashes, the lamp.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowAt, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegOn, drawLitFoot, legTop, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { cloud } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('stormcaller');

const W = 560;
const H = 300;
const LOOP = 8;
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
const INK = '#1e1420';

/** The pavement's near edge (the kerb) runs from the lower left up to the far right; the garden walls along its
 *  other side. In card units, as lines y = a + b·x. */
const KERB = (x: number) => 300 - x * 0.24;
const WALL = (x: number) => 228 - x * 0.2;
/** Patty (walking) and her cloud. */
const WALKER = { x: 170, y: 274, w: 112 };
const CLOUD = { x: 246, y: 150, w: 128, h: 74 };
/** The neighbours on their doorsteps (soles), nearest first, and when each is zapped. */
const NB = [
  { id: 'clara', x: 392, y: 206, w: 76, zap: 1.8 },
  { id: 'harold', x: 452, y: 188, w: 62, zap: 3.6 },
  { id: 'tina', x: 516, y: 172, w: 50, zap: 5.4 },
] as const;
/** The still: Clara zapped, jumping. */
const STILL_T = 1.9;

// ——— the still world ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, 200);
  g.addColorStop(0, '#3a2c64');
  g.addColorStop(0.5, '#8a5a8a');
  g.addColorStop(0.85, '#e8906a');
  g.addColorStop(1, '#f8b878');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 210);
  cloud(ctx, r, 470, 60, 170, 22, { lit: '#ffb890', body: '#7a5a8a', shadow: '#4a3a64', sunX: 560, sunY: 240, rim: 0.8, kind: 'stratus', a: 0.7 });
  cloud(ctx, r, 90, 40, 140, 16, { lit: '#ffa880', body: '#6a4a7a', shadow: '#3a2a54', sunX: 560, sunY: 240, rim: 0.8, kind: 'stratus', a: 0.5 });
}

/** The houses up the far side: gables, tiled roofs, warm windows, front doors with their steps (the neighbours stand on
 *  them), hedges in front, a letterbox on its post. */
function houses(ctx: Ctx, r: R): void {
  const list = [
    { x: 300, w: 140, h: 120, col: '#c89a80', roof: '#5a3a3a' },
    { x: 420, w: 108, h: 96, col: '#a8b0b8', roof: '#3a3a4a' },
    { x: 500, w: 84, h: 80, col: '#d8c098', roof: '#5a4030' },
    { x: 560, w: 70, h: 66, col: '#b89aa0', roof: '#3a2a3a' },
  ];
  for (const hs of list) {
    const base = WALL(hs.x) - 4;
    const x0 = hs.x - hs.w / 2;
    const top = base - hs.h;
    // the wall, warm on its sunset side
    surface(ctx, r, { x: x0, y: top, w: hs.w, h: hs.h }, hs.col, { vary: 0.5, mottle: 0.4, strokes: 0.3, seed: hs.x });
    const sg = ctx.createLinearGradient(x0, 0, x0 + hs.w, 0);
    sg.addColorStop(0, rgba('#2a1a3a', 0.35));
    sg.addColorStop(1, rgba('#ffb070', 0.18));
    ctx.fillStyle = sg;
    ctx.fillRect(x0, top, hs.w, hs.h);
    // the roof: a gable, tiles in rows
    ctx.fillStyle = hs.roof;
    ctx.beginPath();
    ctx.moveTo(x0 - 8, top + 2);
    ctx.lineTo(hs.x, top - hs.w * 0.42);
    ctx.lineTo(x0 + hs.w + 8, top + 2);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let y = top - hs.w * 0.42; y < top; y += 5) {
      ctx.strokeStyle = rgba('#140a10', 0.35);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x0 - 8, y);
      ctx.lineTo(x0 + hs.w + 8, y);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = rgba('#ffc890', 0.5);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(hs.x, top - hs.w * 0.42);
    ctx.lineTo(x0 + hs.w + 8, top + 2);
    ctx.stroke();
    // a chimney
    ctx.fillStyle = shade(hs.roof, -0.2);
    ctx.fillRect(hs.x + hs.w * 0.2, top - hs.w * 0.36, hs.w * 0.08, hs.w * 0.2);
    // windows, lit warm, and the front door
    const sc = hs.w / 140;
    for (const [wx, wy] of [[-0.3, 0.25], [0.28, 0.25], [0.28, 0.62]] as const) {
      const x = hs.x + wx * hs.w;
      const y = top + wy * hs.h;
      ctx.fillStyle = '#3a2418';
      ctx.fillRect(x - 15 * sc, y - 12 * sc, 30 * sc, 24 * sc);
      const wg = ctx.createLinearGradient(0, y - 11 * sc, 0, y + 11 * sc);
      wg.addColorStop(0, '#ffe2a0');
      wg.addColorStop(1, '#f09a50');
      ctx.fillStyle = wg;
      ctx.fillRect(x - 13 * sc, y - 10 * sc, 26 * sc, 20 * sc);
      ctx.fillStyle = rgba('#5a2a1a', 0.8);
      ctx.fillRect(x - 0.7, y - 10 * sc, 1.4, 20 * sc);
      ctx.fillRect(x - 13 * sc, y - 0.7, 26 * sc, 1.4);
      glowAt(ctx, x, y + 14 * sc, 22 * sc, '#ffc070', 0.25);
    }
    const dx = hs.x - hs.w * 0.3;
    ctx.fillStyle = mix('#2a4a6a', hs.col, 0.15);
    ctx.fillRect(dx - 12 * sc, base - 46 * sc, 24 * sc, 46 * sc);
    ctx.fillStyle = '#e8c070';
    ctx.beginPath();
    ctx.arc(dx + 7 * sc, base - 22 * sc, 1.6 * sc, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(INK, 0.8);
    ctx.lineWidth = CARD_LINE * 0.6;
    ctx.strokeRect(x0, top, hs.w, hs.h);
    ctx.strokeRect(dx - 12 * sc, base - 46 * sc, 24 * sc, 46 * sc);
  }
}

/** The front gardens' hedges and the garden wall along the pavement, the doorsteps' paths (gaps in the hedge), the
 *  letterbox. */
function hedges(ctx: Ctx, r: R): void {
  for (let x = 250; x < W + 10; x += 3) {
    if (NB.some((n) => Math.abs(x - (n.x - 4)) < n.w * 0.5)) continue;
    const y = WALL(x) - 2;
    const h = 22 * (1 - (x - 250) / 600);
    const c = r();
    ctx.fillStyle = mix('#1e3a22', '#3a6a32', c);
    ctx.beginPath();
    ctx.arc(x, y - h * (0.5 + r() * 0.5), h * 0.45, 0, TAU);
    ctx.fill();
    if (r() < 0.3) {
      ctx.fillStyle = rgba('#ffb878', 0.35);
      ctx.beginPath();
      ctx.arc(x + 1, y - h, h * 0.18, 0, TAU);
      ctx.fill();
    }
  }
  // each neighbour's doorstep: a worn stone step at their gate, its front lit by the sunset
  for (const n of NB) {
    const sw = n.w * 0.95;
    const sh = n.w * 0.12;
    ctx.fillStyle = '#b8a8a0';
    ctx.beginPath();
    ctx.moveTo(n.x - sw / 2 + 4, n.y - sh);
    ctx.lineTo(n.x + sw / 2 + 4, n.y - sh);
    ctx.lineTo(n.x + sw / 2, n.y + 2);
    ctx.lineTo(n.x - sw / 2, n.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7a6a70';
    ctx.fillRect(n.x - sw / 2, n.y + 2, sw, sh * 0.7);
    ctx.strokeStyle = rgba(INK, 0.8);
    ctx.lineWidth = CARD_LINE * 0.6;
    ctx.strokeRect(n.x - sw / 2, n.y + 2, sw, sh * 0.7);
  }
  // the low garden wall's coping along the pavement
  ctx.strokeStyle = '#8a7a7a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(240, WALL(240));
  ctx.lineTo(W, WALL(W));
  ctx.stroke();
  // the letterbox: a red box on a post at the near house's gate
  const lx = 300;
  const ly = WALL(lx);
  ctx.fillStyle = '#4a3020';
  ctx.fillRect(lx - 2, ly - 34, 4, 34);
  ctx.fillStyle = '#c8282a';
  ctx.beginPath();
  ctx.roundRect(lx - 10, ly - 48, 20, 15, 4);
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.9);
  ctx.lineWidth = CARD_LINE * 0.7;
  ctx.stroke();
  ctx.fillStyle = rgba('#ffb0a0', 0.6);
  ctx.fillRect(lx - 8, ly - 46, 16, 2);
}

/** The street at the left: the road's asphalt, two parked cars along the kerb, a street lamp. */
function street(ctx: Ctx, r: R): void {
  ctx.fillStyle = '#3a3448';
  ctx.beginPath();
  ctx.moveTo(0, 150);
  ctx.lineTo(W, 120);
  ctx.lineTo(W, KERB(W));
  ctx.lineTo(0, KERB(0));
  ctx.closePath();
  ctx.fill();
  // a far row of houses' lights and roofs across the road, small
  for (let i = 0; i < 9; i++) {
    const x = i * 30 + r() * 10;
    const y = 150 - x * 0.12;
    ctx.fillStyle = mix('#3a2a48', '#6a4a6a', r());
    ctx.fillRect(x, y - 24, 26, 24);
    ctx.fillStyle = rgba('#ffd890', 0.8);
    ctx.fillRect(x + 6, y - 16, 4, 4);
    ctx.fillRect(x + 16, y - 16, 4, 4);
  }
  // parked cars: rounded bodies, glass catching the sky, wheels
  car(ctx, 104, 212, 0.92, '#2a6a8a');
  car(ctx, 520, 128, 0.42, '#a83a3a');
  // the street lamp, on
  const sx = 30;
  ctx.strokeStyle = '#1a1420';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sx, KERB(sx) + 4);
  ctx.lineTo(sx, 30);
  ctx.quadraticCurveTo(sx, 20, sx + 16, 22);
  ctx.stroke();
  glowAt(ctx, sx + 18, 26, 60, '#ffd890', 0.45);
  ctx.fillStyle = '#fff2c8';
  ctx.beginPath();
  ctx.ellipse(sx + 18, 26, 7, 3.5, 0, 0, TAU);
  ctx.fill();
}

function car(ctx: Ctx, x: number, y: number, s: number, col: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  groundShadow(ctx, 0, 2, 90, 8, 0.6, '#0a0610');
  const body = new Path2D();
  body.moveTo(-86, 0);
  body.quadraticCurveTo(-90, -24, -70, -26);
  body.lineTo(-44, -28);
  body.quadraticCurveTo(-30, -54, 0, -56);
  body.quadraticCurveTo(34, -56, 46, -30);
  body.lineTo(74, -26);
  body.quadraticCurveTo(90, -22, 88, 0);
  body.closePath();
  const g = ctx.createLinearGradient(0, -56, 0, 0);
  g.addColorStop(0, shade(col, 0.3));
  g.addColorStop(0.5, col);
  g.addColorStop(1, shade(col, -0.4));
  ctx.fillStyle = g;
  ctx.fill(body);
  ctx.strokeStyle = rgba(INK, 0.9);
  ctx.lineWidth = CARD_LINE / s;
  ctx.stroke(body);
  // the windows, the sky in them
  ctx.fillStyle = '#c88aa0';
  ctx.beginPath();
  ctx.moveTo(-36, -30);
  ctx.quadraticCurveTo(-26, -50, -2, -51);
  ctx.lineTo(-2, -30);
  ctx.closePath();
  ctx.moveTo(4, -30);
  ctx.lineTo(4, -51);
  ctx.quadraticCurveTo(30, -50, 40, -30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#fff0d8', 0.5);
  ctx.fillRect(-26, -46, 6, 14);
  // the sunset's streak along its roof, the wheels
  ctx.strokeStyle = rgba('#ffd0a0', 0.7);
  ctx.lineWidth = 2 / s;
  ctx.beginPath();
  ctx.moveTo(-28, -50);
  ctx.quadraticCurveTo(0, -56, 30, -52);
  ctx.stroke();
  for (const wx of [-56, 56]) {
    ctx.fillStyle = '#141018';
    ctx.beginPath();
    ctx.arc(wx, 0, 15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#8a8a9a';
    ctx.beginPath();
    ctx.arc(wx, 0, 6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The pavement: slabs in perspective along the kerb, cracks, weeds in the joints, puddles holding the sky. */
function pavement(ctx: Ctx, r: R): void {
  const p = new Path2D();
  p.moveTo(0, KERB(0));
  p.lineTo(W, KERB(W));
  p.lineTo(W, WALL(W));
  p.lineTo(240, WALL(240));
  p.lineTo(-40, WALL(-40) + 30);
  p.lineTo(-40, H);
  p.lineTo(W, H);
  p.closePath();
  // (the pavement is everything below the garden wall's line and right of the kerb's)
  ctx.save();
  const pv = new Path2D();
  pv.moveTo(0, KERB(0) - 6);
  pv.lineTo(240, KERB(240) - 6);
  pv.lineTo(W, WALL(W));
  pv.lineTo(W, H);
  pv.lineTo(0, H);
  pv.closePath();
  void p;
  ctx.clip(pv);
  const g = ctx.createLinearGradient(0, 150, 0, H);
  g.addColorStop(0, '#6a5e78');
  g.addColorStop(1, '#3a3248');
  ctx.fillStyle = g;
  ctx.fillRect(0, 100, W, 200);
  surface(ctx, r, { x: 0, y: 100, w: W, h: 200 }, '#544a62', { over: true, vary: 0.3, mottle: 0.3, strokes: 0.15, seed: 12 });
  texture(ctx, 'stone', pv, { x: 0, y: 100, w: W, h: 200 }, { scale: 60, alpha: 0.25 });
  // the wet: the lamp's and the windows' light lying in it in long streaks
  for (const [lx, col, a] of [[48, '#ffd890', 0.4], [262, '#ffc070', 0.25], [330, '#ffc070', 0.2], [430, '#ffc070', 0.18]] as const) {
    const sg = ctx.createLinearGradient(0, KERB(lx) - 40, 0, H);
    sg.addColorStop(0, rgba(col, a));
    sg.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = sg;
    ctx.fillRect(lx - 6, KERB(lx) - 60, 12, H);
  }
  // the slabs' joints: across the pavement, and along it
  ctx.strokeStyle = rgba('#2a1e2a', 0.55);
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 12; i++) {
    const x = -20 + i * 54;
    ctx.beginPath();
    ctx.moveTo(x, KERB(x));
    ctx.lineTo(x + 70, WALL(x + 70) + 40);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 268);
  ctx.lineTo(W, 268 - W * 0.22);
  ctx.stroke();
  // cracks with their lit lips
  for (let i = 0; i < 6; i++) {
    let x = 40 + r() * 480;
    let y = 200 + r() * 90;
    ctx.strokeStyle = rgba('#1e141e', 0.7);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      x += (r() - 0.3) * 16;
      y += (r() - 0.5) * 8;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // puddles: the sky lying in them, ragged edges
  for (const [px, py, pw] of [[110, 286, 70], [300, 252, 52], [450, 230, 40]] as const) {
    const pg = ctx.createLinearGradient(0, py - 8, 0, py + 8);
    pg.addColorStop(0, '#b87a8a');
    pg.addColorStop(0.5, '#6a5080');
    pg.addColorStop(1, '#3a2c54');
    ctx.fillStyle = pg;
    ctx.beginPath();
    for (let k = 0; k <= 16; k++) {
      const a = (k / 16) * TAU;
      const rr = 1 + (hash(px + k) - 0.5) * 0.3;
      const x = px + Math.cos(a) * pw * 0.5 * rr;
      const y = py + Math.sin(a) * pw * 0.16 * rr;
      if (k) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#2a1e2a', 0.6);
    ctx.lineWidth = 1;
    ctx.stroke();
    // the far lip catching the sky, a streak of the sunset across it
    ctx.strokeStyle = rgba('#ffc8a0', 0.55);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(px, py, pw * 0.46, pw * 0.13, 0, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.fillStyle = rgba('#ffd8b0', 0.45);
    ctx.fillRect(px - pw * 0.25, py - 1, pw * 0.3, 1.4);
  }
  ctx.restore();
  // the kerb's stone edge
  ctx.strokeStyle = '#b8a8b0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, KERB(0) - 6);
  ctx.lineTo(W, KERB(W) - 6);
  ctx.stroke();
}

// ——— the live parts ———

const DUSK: FootLight = {
  key: { from: [0.8, -0.5], lit: '#ffe0c0', shade: '#4a3a6a' },
  wash: '#f0e0ec',
  bounce: { col: '#a87a9a', a: 0.3 },
  rims: [{ from: [0.9, -0.3], col: '#ffb070', a: 1, w: 3.5 }, { from: [-0.9, -0.3], col: '#ffd890', a: 0.6, w: 2.5 }],
};
const WET: FootLight = {
  key: { from: [-0.8, -0.5], lit: '#fff0d8', shade: '#5a4470' },
  wash: '#f4ecf4',
  bounce: { col: '#8a7ab8', a: 0.3 },
  rims: [
    { from: [-0.9, -0.4], col: '#ffd890', a: 0.9, w: 3.5 },
    { from: [0.9, -0.4], col: '#c8d0ff', a: 0.6, w: 2.5 },
  ],
};

interface Parts {
  walker: LitFoot;
  rest: LitFoot[];
  hit: LitFoot[];
  cloud: HTMLCanvasElement;
  /** The same cloud gone dark with its temper (laid over it as it growls). */
  dark: HTMLCanvasElement;
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const walker = legTop(yield* litFootSteps('patty', STANCES.rest.pose, WALKER.w, { leg: 120, light: WET }));
  yield;
  const rest: LitFoot[] = [];
  const hit: LitFoot[] = [];
  for (const n of NB) {
    rest.push(yield* litFootSteps(n.id, STANCES.rest.pose, n.w, { leg: 40, light: { ...DUSK, fade: [306, 290] } }));
    yield;
    hit.push(yield* litFootSteps(n.id, STANCES.struck.pose, n.w, { leg: 40, light: { ...DUSK, fade: [306, 290] } }));
    yield;
  }
  // the cloud: a soft grey cumulus, its top lit by the sunset, its belly dark with rain
  const [cc, cx] = makeCanvas(CLOUD.w + 80, CLOUD.h + 80);
  cloud(cx, rng(31), (CLOUD.w + 80) / 2, CLOUD.h + 30, CLOUD.w, CLOUD.h, { lit: '#d8c4d4', body: '#6a6a84', shadow: '#2e2c46', sunX: 600, sunY: 300, rim: 0.9, kind: 'cumulus', res: 1 });
  const [dc, dx] = makeCanvas(cc.width, cc.height);
  dx.drawImage(cc, 0, 0);
  dx.globalCompositeOperation = 'source-atop';
  dx.fillStyle = 'rgba(30, 24, 52, 0.6)';
  dx.fillRect(0, 0, cc.width, cc.height);
  return (partsC.v = { walker, rest, hit, cloud: cc, dark: dc });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** Which neighbour the cloud is after at t, and how far into its zap (−1 … 0 the growl, 0 … 1 the zap and the jump). */
function zapAt(t: number): { i: number; k: number } | null {
  for (let i = 0; i < NB.length; i++) {
    const k = t - NB[i].zap;
    if (k > -0.6 && k < 1.2) return { i, k };
  }
  return null;
}

/** The cloud's place: bobbing on its leash, tugging towards whoever it's about to zap. */
function cloudAt(t: number): { x: number; y: number; dark: number; puff: number } {
  const z = zapAt(t);
  let tug = 0;
  let dark = 0;
  let puff = 0;
  if (z) {
    const lean = sstep(-0.6, -0.1, z.k) * (1 - sstep(0.3, 1.1, z.k));
    tug = lean * (NB[z.i].x - CLOUD.x) * 0.25;
    dark = lean;
    puff = z.k > -0.15 && z.k < 0.25 ? Math.sin(((z.k + 0.15) / 0.4) * Math.PI) : 0;
  }
  return { x: CLOUD.x + tug + Math.sin(t * w(0.9)) * 6, y: CLOUD.y + Math.sin(t * w(1.6)) * 5 - puff * 4, dark, puff };
}

function drawCloud(ctx: Ctx, P: Parts, t: number): void {
  const c = cloudAt(t);
  const s = 1 + c.puff * 0.08;
  const img = P.cloud;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(s, s * (1 - c.puff * 0.04));
  ctx.drawImage(img, -img.width / 2, -img.height + 30);
  // darker as it growls
  if (c.dark > 0) {
    ctx.globalAlpha = c.dark;
    ctx.drawImage(P.dark, -img.width / 2, -img.height + 30);
    ctx.globalAlpha = 1;
  }
  // its face: two round eyes (narrowed and browed when it growls), a little mouth
  const fy = -CLOUD.h * 0.42;
  const look = Math.sin(t * w(0.5)) * 2 + c.dark * 6;
  const blink = Math.max(0, Math.sin(t * w(0.75) + 1)) > 0.985 ? 0.15 : 1;
  for (const ex of [-18, 18]) {
    ctx.fillStyle = '#fffaf4';
    ctx.beginPath();
    ctx.ellipse(ex, fy, 9, 10 * blink * (1 - c.dark * 0.4), 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(INK, 0.9);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#1a1420';
    ctx.beginPath();
    ctx.arc(ex + look, fy + 2, 4.2 * Math.min(1, blink * 2), 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ex + look - 2, fy - 1, 1.6, 1.6);
    if (c.dark > 0.05) {
      ctx.strokeStyle = rgba('#1a1420', c.dark);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ex - 9, fy - 12 + (ex > 0 ? 4 : 0) * c.dark);
      ctx.lineTo(ex + 9, fy - 12 + (ex < 0 ? 4 : 0) * c.dark);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = rgba(INK, 0.9);
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (c.dark > 0.3) ctx.arc(0, fy + 22, 6, Math.PI * 1.15, Math.PI * 1.85);
  else ctx.arc(0, fy + 13, 5, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  // the leash's clip on its fluff: a little red tag and a brass ring
  ctx.fillStyle = '#c83a4a';
  ctx.beginPath();
  ctx.roundRect(-40, -34, 14, 9, 3);
  ctx.fill();
  ctx.strokeStyle = '#e8c070';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-34, -24, 3, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** Patty's walk on the spot (a step a half second: a bob, a lean), soaked: drips off her toes. */
function walkerAt(t: number): { lift: number; tilt: number; sy: number } {
  const ph = t * w(TAU);
  return { lift: Math.abs(Math.sin(ph / 2)) * 10, tilt: Math.sin(ph / 2) * 0.06 + 0.04, sy: 1 - Math.max(0, -Math.cos(ph)) * 0.04 };
}

/** The leash: from her toes up to the cloud's collar, a sag when slack, taut when it tugs. */
function leash(ctx: Ctx, t: number): void {
  const c = cloudAt(t);
  const tn = walkerAt(t);
  const k = WALKER.w / 220;
  const x0 = WALKER.x + 74 * k;
  const y0 = WALKER.y - tn.lift - 30 * k;
  const x1 = c.x - 34;
  const y1 = c.y - 24;
  const sag = 26 * (1 - c.dark);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2 + 10, (y0 + y1) / 2 + sag, x1, y1);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.4;
  ctx.stroke();
  ctx.strokeStyle = '#ffcc30';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff8d0', 0.8);
  ctx.lineWidth = 1;
  ctx.stroke();
  // (a loop of it round her big toe)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.ellipse(x0, y0 + 3, 7, 4, 0.2, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#ffcc30';
  ctx.lineWidth = 2.6;
  ctx.stroke();
}

/** Rain from the cloud's belly falling on Patty (and only on her), splashing round her toes. */
function rain(ctx: Ctx, t: number): void {
  const c = cloudAt(t);
  ctx.strokeStyle = rgba('#e0e8ff', 0.8);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 36; i++) {
    const h = hash(i + 11);
    const ph = (t * 1.625 + h) % 1;
    const sx = c.x - 60 + hash(i + 2) * 100;
    const x = lerp(sx, sx - 26, ph);
    const y = lerp(c.y + 10, WALKER.y - 2, ph);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 2, y - 9);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const ph = (t * 2.25 + hash(i + 40)) % 1;
    const x = WALKER.x - 60 + hash(i + 50) * 120;
    const y = WALKER.y + 6 + hash(i + 60) * 14;
    ctx.strokeStyle = rgba('#e8ecff', 0.6 * (1 - ph));
    ctx.beginPath();
    ctx.ellipse(x, y, 3 + ph * 10, 1 + ph * 3, 0, 0, TAU);
    ctx.stroke();
  }
}

/** The zap: from the cloud's belly down to the neighbour's toes, a short crackling zigzag, a flash on them. */
function zap(ctx: Ctx, t: number): void {
  const z = zapAt(t);
  if (!z || z.k < 0 || z.k > 0.3) return;
  const c = cloudAt(t);
  const n = NB[z.i];
  const x0 = c.x + 30;
  const y0 = c.y + 8;
  const x1 = n.x;
  const y1 = n.y - n.w * 0.4;
  const a = 1 - z.k / 0.3;
  const seg = 4;
  const pts: [number, number][] = [[x0, y0]];
  for (let k = 1; k < seg; k++) {
    const u = k / seg;
    const j = (k % 2 ? 1 : -1) * (16 + hash(z.i * 31 + k + Math.floor(z.k * 30) * 7) * 12);
    pts.push([lerp(x0, x1, u) + j, lerp(y0, y1, u) + j * 0.3]);
  }
  pts.push([x1, y1]);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [lw, col, al] of [[9, '#8ab0ff', 0.35], [4, '#d8e8ff', 0.8], [1.6, '#ffffff', 1]] as const) {
    ctx.strokeStyle = rgba(col, al * a);
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  glowFast(ctx, x1, y1, 50, '#c8d8ff', 0.7 * a);
  glowFast(ctx, x0, y0, 30, '#c8d8ff', 0.5 * a);
  ctx.restore();
}

/** A neighbour: waiting on the step, zapped (a jump, toes spread, a puff of smoke), landing, smoking. */
function neighbour(ctx: Ctx, P: Parts, i: number, t: number): void {
  const n = NB[i];
  const k = t - n.zap;
  const hit = k > 0 && k < 1.0;
  const jump = k > 0 && k < 0.7 ? Math.sin((k / 0.7) * Math.PI) * 75 * (n.w / 78) : 0;
  // (the jolt's shake dying away into its idle sway, so there's no step where one hands over to the other)
  const idle = Math.sin(t * w(0.7) + i) * 0.02;
  const shake = hit ? Math.sin(k * 60) * 0.06 * (1 - k) + idle * sstep(0.6, 1, k) : idle;
  groundShadow(ctx, n.x + 3, n.y + 1, n.w * 0.36 * (1 - jump / 80), 3, 0.55, '#140a14');
  const st = { tilt: shake, lift: (jump * 220) / n.w, sx: 1, sy: 1 };
  // (the struck pose easing back into the resting one as it settles)
  const back = hit ? sstep(0.75, 1, k) : 1;
  if (back < 1) drawLitFoot(ctx, P.hit[i], st, n.x, n.y, n.w);
  if (back > 0) {
    ctx.globalAlpha = back;
    drawLitFoot(ctx, P.rest[i], st, n.x, n.y, n.w);
    ctx.globalAlpha = 1;
  }
  // smoke curling off after
  if (k > 0.1 && k < 2.2) {
    const sk = k - 0.1;
    for (let j = 0; j < 4; j++) {
      const ph = sk * 0.8 + j * 0.2;
      if (ph > 1.5) continue;
      const x = n.x + Math.sin(ph * 4 + j) * 5;
      const y = n.y - n.w * 0.9 - ph * 40;
      ctx.fillStyle = rgba('#5a5060', 0.55 * (1 - ph / 1.5) * sat(sk * 4));
      ctx.beginPath();
      ctx.arc(x, y, 6 + ph * 11, 0, TAU);
      ctx.fill();
    }
  }
}

function walker(ctx: Ctx, P: Parts, t: number): void {
  const tn = walkerAt(t);
  groundShadow(ctx, WALKER.x + 6, WALKER.y + 2, WALKER.w * 0.4 * (1 - tn.lift / 60), 6, 0.6, '#140a14');
  const st = { tilt: tn.tilt, lift: (tn.lift * 220) / WALKER.w, sx: 1, sy: tn.sy };
  drawLegOn(ctx, P.walker, st, WALKER.x, WALKER.y, WALKER.w);
  drawLitFoot(ctx, P.walker, st, WALKER.x, WALKER.y, WALKER.w);
  // drips off her toes
  for (let i = 0; i < 4; i++) {
    const ph = (t * 1.25 + i * 0.25) % 1;
    ctx.fillStyle = rgba('#e0e8ff', 0.8 * (1 - ph));
    ctx.beginPath();
    ctx.arc(WALKER.x - 30 + i * 20, WALKER.y - tn.lift + ph * 14, 1.6, 0, TAU);
    ctx.fill();
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  // the lamp's flicker coming on
  glowFast(ctx, 48, 26, 40, '#ffe0a0', 0.15 + 0.1 * Math.sin(t * w(7)) * Math.sin(t * w(3)));
  for (let i = NB.length - 1; i >= 0; i--) neighbour(ctx, P, i, t);
  rain(ctx, t);
  walker(ctx, P, t);
  leash(ctx, t);
  drawCloud(ctx, P, t);
  zap(ctx, t);
}

export const STORMCALLER_CARD: CardSceneSpec = {
  id: 'stormcaller',
  frame: 'window',
  motion: 'moving',
  focus: { x: 250, y: 160, r: 110 },
  budget: 2.25 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => {
      sky(ctx, r);
      street(ctx, r);
      houses(ctx, r);
      hedges(ctx, r);
      pavement(ctx, r);
    } },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0f0', 0.03, { warm: '#ffb070', cool: '#6a5ac8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.4, '#0a0610', 0.5),
};

registerCardScene(STORMCALLER_CARD, (k) => {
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
