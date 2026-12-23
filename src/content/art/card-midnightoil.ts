// Midnight Oil's card (Epic: a window, always moving): the genie (the Epic gate, MO2). Deep in a treasure cave at
// midnight: rough rock walls running back, the cave's mouth on the right open on a starry desert night, a red rug laid
// over the sand floor in perspective, heaps of gold coins, tall urns, a chest spilling pearls. On the rug in the lower
// left stands a big brass oil lamp, a little flame at its spout lighting the gold warm. Barefoot Bob has a foot on
// its lid and rubs it, side to side, toes curled: it shivers, puffs, and blue-violet smoke pours out of the spout,
// coiling up into the cave and gathering into a glowing peel that hangs there, turning, a faint smiling genie face in
// the smoke round it. Then it melts back down the coil into the spout, and the lamp settles for the next rub.
//
// Far to near: the cave, its mouth and night, the floor and rug, the treasure: painted once. Live: the lamp's flame and
// its light, Bob, the lamp, the smoke, the peel, the face, the coins' glints, motes.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate, loopTurns, stillMatched } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow, lightPool, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { softly, surface } from '../../art/scene/paint';
import { skyFill, stars } from '../../art/scene/sky';
import { coin, coinPile, goldSolid, twinkle } from '../../art/scene/treasure';
import { crag } from '../../art/scene/world';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('midnightoil');

const W = 560;
const H = 300;
const LOOP = 7;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (x: number) => x * x * (3 - 2 * x);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The floor's far edge (where the back wall meets the sand). */
const FLOOR = 168;
/** The lamp: its belly's centre, its size; the spout's tip (where the flame and the smoke come out). */
const LAMP = { x: 168, y: 240, w: 196 };
const SPOUT = { x: 285, y: 206 };
/** Bob's foot on the lamp's lid. */
const BOB = { id: 'bob', x: 160, y: 212, w: 80 };
/** Where the smoke gathers into the peel. */
const PEEL = { x: 440, y: 112 };
/** The genie's face, faint in the smoke above and behind the peel. */
const FACE = { x: 372, y: 80 };

// the beat (s)
const RUB1 = 1.4;
const PUFF = 1.5;
const FORM0 = 2.1;
const FORM1 = 2.9;
const MELT0 = 5.2;
const MELT1 = 6.4;
const STILL_T = 3.8;

// ——— the world ———

/** The cave: its back wall of rough rock, lit warm low down by the lamp and cool up high, the mouth on the right. */
function cave(ctx: Ctx, r: R): void {
  // the night through the mouth
  skyFill(ctx, { x: 360, y: 0, w: 200, h: FLOOR + 10 }, [
    [0, '#0a0e2a'],
    [0.6, '#1a2050'],
    [1, '#3a3060'],
  ]);
  stars(ctx, r, { x: 380, y: 6, w: 170, h: 110 }, 60, '#e8ecff');
  // the moon's glow low behind the dunes, and the dunes
  lightPool(ctx, 490, 150, 90, 50, '#8a90d0', 0.35, 'screen');
  ctx.fillStyle = '#2a2448';
  ctx.beginPath();
  ctx.moveTo(360, 158);
  ctx.quadraticCurveTo(430, 128, 480, 146);
  ctx.quadraticCurveTo(520, 158, 560, 140);
  ctx.lineTo(560, FLOOR + 10);
  ctx.lineTo(360, FLOOR + 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#8a88c8', 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(400, 140);
  ctx.quadraticCurveTo(440, 129, 480, 146);
  ctx.stroke();
  // the back wall: rock, the mouth cut out of it on the right
  const wall: [number, number][] = [
    [-10, -10], [570, -10], [570, 40], [540, 28], [512, 16], [480, 12], [446, 20], [420, 38], [402, 64], [394, 96], [396, 130], [404, 160], [408, FLOOR + 14], [-10, FLOOR + 14],
  ];
  crag(ctx, r, wall, { col: '#6a4a3a', light: [-0.6, 0.8], lightCol: '#ffb070', facet: 40, strata: 26, dip: -0.08, edgeX: 330 });
  // its far right side round the mouth's rim, the night's cool light on it
  crag(ctx, r, [[520, -10], [570, -10], [570, FLOOR + 14], [540, FLOOR + 14], [532, 120], [520, 60]], { col: '#4a3a4a', light: [-1, 0], lightCol: '#8a90d0', facet: 24 });
  // the cave's dark crown, the lamp's warmth low on the wall
  const g = ctx.createLinearGradient(0, 0, 0, FLOOR);
  g.addColorStop(0, rgba('#0a0610', 0.7));
  g.addColorStop(0.55, rgba('#140a10', 0.25));
  g.addColorStop(1, rgba('#140a10', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 400, FLOOR + 14);
  lightPool(ctx, 210, 190, 240, 120, '#ff9a40', 0.35, 'screen');
}

/** The sand floor and the rug over it, in perspective. */
function floor(ctx: Ctx, r: R): void {
  surface(ctx, r, { x: 0, y: FLOOR, w: W, h: H - FLOOR }, '#8a6a48', { vary: 0.5, cells: 5, warm: '#d8a060', cool: '#4a3a4a', grain: 0.3, seed: 5 });
  const g = ctx.createLinearGradient(0, FLOOR, 0, H);
  g.addColorStop(0, rgba('#1a0e10', 0.55));
  g.addColorStop(0.4, rgba('#1a0e10', 0.1));
  g.addColorStop(1, rgba('#1a0e10', 0.3));
  ctx.fillStyle = g;
  ctx.fillRect(0, FLOOR, W, H - FLOOR);
  // the rug: a trapezoid running back, its field, its border bands and a medallion, its fringe at the near edge
  const near = H + 6;
  const far = 196;
  const q = (u: number, v: number): [number, number] => {
    const y = lerp(far, near, v);
    const half = lerp(150, 250, v);
    const cx = lerp(300, 290, v);
    return [cx + (u - 0.5) * 2 * half, y];
  };
  const quad = (u0: number, v0: number, u1: number, v1: number) => {
    const a = q(u0, v0);
    const b = q(u1, v0);
    const c = q(u1, v1);
    const d = q(u0, v1);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.lineTo(d[0], d[1]);
    ctx.closePath();
  };
  // its shadow on the sand
  quad(-0.01, -0.02, 1.02, 1);
  ctx.fillStyle = rgba('#1a0a08', 0.45);
  ctx.fill();
  quad(0, 0, 1, 1);
  ctx.fillStyle = '#8a1a20';
  ctx.fill();
  // the border bands
  for (const [m, col] of [[0.04, '#d8a040'], [0.08, '#1a2a5a'], [0.13, '#d8a040']] as const) {
    quad(m, m * 1.6, 1 - m, 1 - m * 0.3);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }
  // the border's motif: little diamonds along the band
  for (let i = 0; i <= 24; i++) {
    for (const v of [0.1, 0.95]) {
      const [x, y] = q(0.06 + (i / 24) * 0.88, v);
      ctx.fillStyle = i % 2 ? '#e8c060' : '#2a4a8a';
      ctx.beginPath();
      ctx.moveTo(x, y - 2.4 - v * 2);
      ctx.lineTo(x + 2.4 + v * 2, y);
      ctx.lineTo(x, y + 2.4 + v * 2);
      ctx.lineTo(x - 2.4 - v * 2, y);
      ctx.closePath();
      ctx.fill();
    }
  }
  // the medallion in the field
  const [mx, my] = q(0.55, 0.55);
  for (const [rr, col] of [[64, '#d8a040'], [56, '#1a2a5a'], [40, '#b82a2a'], [26, '#e8c060'], [12, '#1a2a5a']] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(mx, my, rr, rr * 0.36, 0, 0, TAU);
    ctx.fill();
  }
  // the weave: faint rows across, a sheen where the lamp lights it, wear
  ctx.save();
  quad(0, 0, 1, 1);
  ctx.clip();
  for (let k = 0; k < 40; k++) {
    const [, y] = q(0, k / 40);
    ctx.fillStyle = rgba(k % 2 ? '#000000' : '#ffffff', 0.05);
    ctx.fillRect(0, y, W, 1);
  }
  surface(ctx, r, { x: 0, y: far, w: W, h: H - far }, '#000000', { over: true, vary: 0.4, cells: 6, warm: '#ffb070', cool: '#2a0a20', grain: 0.25, seed: 13 });
  lightPool(ctx, 240, 238, 180, 60, '#ffa040', 0.22, 'screen');
  ctx.restore();
  // the near fringe
  ctx.strokeStyle = '#e8d8b0';
  ctx.lineWidth = 1;
  for (let i = 0; i < 90; i++) {
    const [x, y] = q(i / 90, 0.985);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.5, y + 5);
    ctx.stroke();
  }
}

/** A tall urn: a clay amphora, bellied, its neck and lip, painted bands, lit by the lamp. */
function urn(ctx: Ctx, x: number, base: number, h: number, col: string, band: string): void {
  const wd = h * 0.42;
  groundShadow(ctx, x + 10, base, wd * 0.7, 6, 0.5, '#140808');
  const body = (p: Ctx) => {
    p.moveTo(x - wd * 0.16, base - h);
    p.lineTo(x + wd * 0.16, base - h);
    p.bezierCurveTo(x + wd * 0.14, base - h * 0.82, x + wd * 0.62, base - h * 0.7, x + wd * 0.5, base - h * 0.35);
    p.bezierCurveTo(x + wd * 0.42, base - h * 0.12, x + wd * 0.2, base - h * 0.04, x + wd * 0.16, base);
    p.lineTo(x - wd * 0.16, base);
    p.bezierCurveTo(x - wd * 0.2, base - h * 0.04, x - wd * 0.42, base - h * 0.12, x - wd * 0.5, base - h * 0.35);
    p.bezierCurveTo(x - wd * 0.62, base - h * 0.7, x - wd * 0.14, base - h * 0.82, x - wd * 0.16, base - h);
    p.closePath();
  };
  solid(ctx, body, { x: x - wd * 0.6, y: base - h, w: wd * 1.2, h }, 'stone', col, { line: 1, ink: '#2a1008', formSize: wd });
  ctx.save();
  ctx.beginPath();
  body(ctx);
  ctx.clip();
  ctx.strokeStyle = band;
  ctx.lineWidth = h * 0.05;
  for (const v of [0.62, 0.42]) {
    ctx.beginPath();
    ctx.ellipse(x, base - h * v, wd * 0.6, h * 0.05, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();
  solid(ctx, (p) => p.ellipse(x, base - h, wd * 0.22, h * 0.035, 0, 0, TAU), { x: x - wd * 0.22, y: base - h - 4, w: wd * 0.44, h: 8 }, 'stone', mix(col, '#ffffff', 0.15), { line: 0.8, ink: '#2a1008' });
}

/** A chest, open, spilling pearls and coins. */
function chest(ctx: Ctx, r: R, x: number, base: number, w0: number): void {
  const h = w0 * 0.5;
  groundShadow(ctx, x + w0 * 0.55, base, w0 * 0.6, 7, 0.55, '#140808');
  // its lid, thrown back
  solid(ctx, (p) => p.rect(x + 2, base - h - w0 * 0.42, w0 - 4, w0 * 0.42), { x, y: base - h - w0 * 0.42, w: w0, h: w0 * 0.42 }, 'wood', '#6a3a1a', { line: 1 });
  // its gold inside: a heap above the rim
  coinPile(ctx, r, x + w0 / 2, base - h + 4, w0 * 0.9, h * 0.5, 4);
  solid(ctx, (p) => p.rect(x, base - h, w0, h), { x, y: base - h, w: w0, h }, 'wood', '#7a4420', { line: 1.2, formSize: w0 });
  // its iron bands and lock
  for (const fx of [0.12, 0.88]) {
    ctx.fillStyle = '#2a2a30';
    ctx.fillRect(x + w0 * fx - 2.5, base - h, 5, h);
  }
  goldSolid(ctx, (p) => p.rect(x + w0 / 2 - 5, base - h + 6, 10, 12), { x: x + w0 / 2 - 5, y: base - h + 6, w: 10, h: 12 }, { line: 0.8 });
  // pearls spilt over its front
  for (let i = 0; i < 14; i++) {
    const px = x + w0 * 0.3 + i * 3.4 + (r() - 0.5) * 3;
    const py = base - h + 2 + Math.sin(i * 0.7) * 3 + i * 1.6;
    const g = ctx.createRadialGradient(px - 1, py - 1, 0, px, py, 3);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#b8a8c0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, 2.6, 0, TAU);
    ctx.fill();
  }
}

function treasure(ctx: Ctx, r: R): void {
  // heaps of gold against the back wall
  coinPile(ctx, r, 70, 190, 150, 44, 5);
  coinPile(ctx, r, 310, 178, 120, 30, 4);
  urn(ctx, 26, 214, 92, '#a85a3a', '#2a1a10');
  urn(ctx, 360, 182, 54, '#8a4a30', '#d8a040');
  chest(ctx, r, 440, 214, 84);
  urn(ctx, 540, 250, 110, '#9a5232', '#1a2a5a');
  // coins strewn over the rug and the sand
  for (let i = 0; i < 46; i++) {
    const y = 196 + r() ** 1.4 * 100;
    const x = 20 + r() * 520;
    if (Math.abs(x - LAMP.x) < 90 && Math.abs(y - LAMP.y) < 40) continue;
    coin(ctx, x, y, 2.8 + ((y - 190) / 110) * 4, { turn: 1.0 + r() * 0.35, rot: r() * 0.6 - 0.3 });
  }
  // gems among them
  for (let i = 0; i < 6; i++) {
    const x = 40 + r() * 480;
    const y = 200 + r() * 40;
    const col = ['#e8304a', '#30c870', '#3a80f0', '#c060f0'][i % 4];
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x + 3.5, y);
    ctx.lineTo(x, y + 3);
    ctx.lineTo(x - 3.5, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.7);
    ctx.fillRect(x - 1.4, y - 2.4, 1.4, 1.4);
  }
}

function world(ctx: Ctx, r: R): void {
  cave(ctx, r);
  floor(ctx, r);
  treasure(ctx, r);
  // the near floor settles into shade under the text
  const lo = ctx.createLinearGradient(0, 236, 0, H);
  lo.addColorStop(0, rgba('#140810', 0));
  lo.addColorStop(1, rgba('#140810', 0.4));
  ctx.fillStyle = lo;
  ctx.fillRect(0, 236, W, H - 236);
  // the lamp's shadow on the rug
  groundShadow(ctx, LAMP.x + 18, LAMP.y + 22, LAMP.w * 0.5, 10, 0.6, '#1a0806');
}

// ——— the parts ———

/** The cave's light on Bob: the lamp's flame warm below and to his right, the smoke's violet from above. */
const LAMPLIT: FootLight = {
  key: { from: [0.7, 0.5], lit: '#ffd8a0', shade: '#4a3a6a' },
  wash: '#f4e4e8',
  bounce: { col: '#ffa050', a: 0.55, h: 0.45 },
  rims: [{ from: [0.8, -0.6], col: '#b8a0ff', a: 0.6, w: 2 }],
};

interface Parts {
  bob: LitFoot;
  bobCurl: LitFoot;
  bobCol: HTMLCanvasElement;
  lamp: HTMLCanvasElement;
  peel: HTMLCanvasElement;
  puff: HTMLCanvasElement;
  face: HTMLCanvasElement;
}

/** The lamp: polished brass, a fat belly, a long curling spout, a handle, a domed lid with a knob, on a foot. */
const LB = { w: 270, h: 140, ox: 122, oy: 80 };
function lampSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(LB.w, LB.h);
  x.translate(LB.ox, LB.oy);
  const k = LAMP.w / 168;
  x.scale(k, k);
  const brass = '#d8a040';
  // the handle, a loop at the back
  x.strokeStyle = '#7a4a10';
  x.lineWidth = 9;
  x.beginPath();
  x.moveTo(-58, -8);
  x.bezierCurveTo(-96, -30, -96, 18, -60, 14);
  x.stroke();
  x.strokeStyle = brass;
  x.lineWidth = 6;
  x.stroke();
  x.strokeStyle = rgba('#fff0b0', 0.8);
  x.lineWidth = 1.6;
  x.beginPath();
  x.moveTo(-62, -12);
  x.bezierCurveTo(-90, -28, -92, 0, -84, 4);
  x.stroke();
  // the spout: a long tapering curve up to the tip
  const spout = (p: Ctx) => {
    p.moveTo(40, -6);
    p.bezierCurveTo(72, -10, 86, -26, 98, -30);
    p.lineTo(102, -24);
    p.bezierCurveTo(88, -16, 74, 6, 44, 12);
    p.closePath();
  };
  goldSolid(x, spout, { x: 38, y: -32, w: 66, h: 46 }, { line: 1.2, base: brass });
  // the belly: a squat oval
  const belly = (p: Ctx) => p.ellipse(0, 0, 60, 26, 0, 0, TAU);
  goldSolid(x, belly, { x: -60, y: -26, w: 120, h: 52 }, { line: 1.4, base: brass, polish: 0.8 });
  // its engraved band
  x.strokeStyle = rgba('#6a3a08', 0.6);
  x.lineWidth = 1.2;
  x.beginPath();
  x.ellipse(0, 2, 56, 18, 0, 0.1, Math.PI - 0.1);
  x.stroke();
  for (let i = 0; i < 9; i++) {
    const a = 0.25 + (i / 8) * (Math.PI - 0.5);
    x.beginPath();
    x.arc(Math.cos(a) * 52, 2 + Math.sin(a) * 16, 2.4, 0, TAU);
    x.stroke();
  }
  // the foot
  goldSolid(x, (p) => p.ellipse(0, 26, 26, 7, 0, 0, TAU), { x: -26, y: 19, w: 52, h: 14 }, { line: 1.2, base: '#b8802a' });
  // the lid: a dome and its knob
  goldSolid(x, (p) => p.ellipse(-4, -24, 32, 10, 0, Math.PI, TAU), { x: -36, y: -34, w: 64, h: 12 }, { line: 1.2, base: brass });
  goldSolid(x, (p) => p.arc(-4, -36, 5, 0, TAU), { x: -9, y: -41, w: 10, h: 10 }, { line: 1, base: brass });
  // the flame's glow on the brass near the spout
  x.globalCompositeOperation = 'source-atop';
  const g = x.createRadialGradient(100, -28, 2, 100, -28, 70);
  g.addColorStop(0, rgba('#fff0a0', 0.6));
  g.addColorStop(1, rgba('#fff0a0', 0));
  x.fillStyle = g;
  x.fillRect(-110, -70, 230, 120);
  return c;
}

/** The peel the smoke makes: a baker's paddle of violet light, a broad round blade with a flat rim and a short,
 *  thick, tapering handle, lit from inside, its edge breaking into smoke. Its blade's centre at PH. */
const PH = { x: 64, y: 56, r: 40 };
function peelSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(128, 200);
  const ink = '#2a1a6a';
  // the handle: thick, tapering, rounded at its end
  const handle = (p: Ctx) => {
    p.moveTo(PH.x - 13, PH.y + PH.r - 8);
    p.lineTo(PH.x - 9, 188);
    p.quadraticCurveTo(PH.x, 196, PH.x + 9, 188);
    p.lineTo(PH.x + 13, PH.y + PH.r - 8);
    p.closePath();
  };
  const hg = x.createLinearGradient(PH.x - 13, 0, PH.x + 13, 0);
  hg.addColorStop(0, '#eae6ff');
  hg.addColorStop(0.45, '#b0a4ff');
  hg.addColorStop(1, '#5a48c8');
  x.beginPath();
  handle(x);
  x.fillStyle = hg;
  x.fill();
  x.strokeStyle = ink;
  x.lineWidth = 2;
  x.stroke();
  // the blade: a paddle, broad and round at the top, its shoulders sweeping in to the neck
  const blade = (p: Ctx) => {
    p.moveTo(PH.x - 14, PH.y + PH.r);
    p.bezierCurveTo(PH.x - 30, PH.y + 34, PH.x - PH.r, PH.y + 20, PH.x - PH.r, PH.y - 4);
    p.bezierCurveTo(PH.x - PH.r, PH.y - PH.r * 0.95, PH.x + PH.r, PH.y - PH.r * 0.95, PH.x + PH.r, PH.y - 4);
    p.bezierCurveTo(PH.x + PH.r, PH.y + 20, PH.x + 30, PH.y + 34, PH.x + 14, PH.y + PH.r);
    p.closePath();
  };
  const bg = x.createLinearGradient(PH.x - PH.r, PH.y - PH.r, PH.x + PH.r, PH.y + PH.r);
  bg.addColorStop(0, '#f4f2ff');
  bg.addColorStop(0.45, '#bdb2ff');
  bg.addColorStop(1, '#6a58d8');
  x.beginPath();
  blade(x);
  x.fillStyle = bg;
  x.fill();
  // the board's grain, in light, running down it
  x.save();
  x.beginPath();
  blade(x);
  x.clip();
  x.lineWidth = 1.4;
  for (let i = -4; i <= 4; i++) {
    x.strokeStyle = rgba(i % 2 ? '#ffffff' : '#4a38b0', 0.13);
    x.beginPath();
    x.moveTo(PH.x + i * 10, PH.y - PH.r);
    x.quadraticCurveTo(PH.x + i * 10 + 3, PH.y, PH.x + i * 6, PH.y + PH.r);
    x.stroke();
  }
  // its bevelled edge: lit along the top left, shaded down the right
  x.lineWidth = 6;
  x.strokeStyle = rgba('#ffffff', 0.4);
  x.beginPath();
  blade(x);
  x.stroke();
  x.lineWidth = 5;
  x.strokeStyle = rgba('#ffc890', 0.45);
  x.beginPath();
  x.arc(PH.x - 3, PH.y + 2, PH.r, -0.2, 1.0);
  x.stroke();
  x.restore();
  x.beginPath();
  blade(x);
  x.lineWidth = 2.4;
  x.strokeStyle = ink;
  x.stroke();
  return c;
}

/** A puff of smoke: a soft blue-violet ball, lighter on top. */
function puffSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(64, 64);
  const g = x.createRadialGradient(28, 26, 2, 32, 32, 31);
  g.addColorStop(0, rgba('#d8d0ff', 0.9));
  g.addColorStop(0.45, rgba('#8a78e8', 0.6));
  g.addColorStop(1, rgba('#3a2a8a', 0));
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return c;
}

/** The genie's face in the smoke: a big soft cartoon of light, a smoky head, two almond eyes, raised brows, a broad
 *  grin and a curl of a beard, all soft. */
const FW = 220;
const FH = 170;
function faceSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(FW, FH);
  softly(
    x,
    { x: 0, y: 0, w: FW, h: FH },
    (g) => {
      // the head: a cloud of smoke, brighter in the middle
      const hg = g.createRadialGradient(110, 80, 10, 110, 84, 92);
      hg.addColorStop(0, rgba('#9a88ff', 0.55));
      hg.addColorStop(0.7, rgba('#5a48c8', 0.3));
      hg.addColorStop(1, rgba('#3a2a8a', 0));
      g.fillStyle = hg;
      g.fillRect(0, 0, FW, FH);
      g.lineCap = 'round';
      g.fillStyle = '#f0eaff';
      g.strokeStyle = '#f0eaff';
      for (const s of [-1, 1]) {
        // the eyes: almonds, slanted, glowing
        g.save();
        g.translate(110 + s * 34, 70);
        g.rotate(s * 0.18);
        g.beginPath();
        g.ellipse(0, 0, 16, 9, 0, 0, TAU);
        g.fill();
        g.fillStyle = '#3a2a8a';
        g.beginPath();
        g.arc(s * -3, 1, 5, 0, TAU);
        g.fill();
        g.fillStyle = '#f0eaff';
        g.restore();
        // the brows, raised
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(110 + s * 18, 50);
        g.quadraticCurveTo(110 + s * 36, 36, 110 + s * 56, 46);
        g.stroke();
      }
      // the grin: a broad crescent
      g.beginPath();
      g.moveTo(70, 98);
      g.quadraticCurveTo(110, 140, 150, 98);
      g.quadraticCurveTo(110, 118, 70, 98);
      g.fill();
      // the beard's curl
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(110, 130);
      g.quadraticCurveTo(112, 152, 124, 150);
      g.quadraticCurveTo(132, 146, 126, 140);
      g.stroke();
    },
    0.5,
  );
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const bob = legTop(yield* litFootSteps(BOB.id, pose({ curl: 0.25, wiggle: [0.2, -0.1, 0.15, -0.1, 0.2] }), BOB.w, { leg: 40, light: LAMPLIT }));
  yield;
  const bobCurl = legTop(yield* litFootSteps(BOB.id, pose({ curl: 0.45, wiggle: [0.35, 0.2, 0.25, 0.2, 0.3] }), BOB.w, { leg: 40, light: LAMPLIT }));
  const bobCol = roundLeg(legColumn(bob, { col: '#2a1a30', a: 0.1 }, 60));
  yield;
  const lamp = lampSprite();
  yield;
  const pl = peelSprite();
  yield;
  const puff = puffSprite();
  const face = faceSprite();
  yield;
  return (partsC.v = { bob, bobCurl, bobCol, lamp, peel: pl, puff, face });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The leg rounded: the flame's warm light down its right side, its left falling into the cave's shade. */
function roundLeg(c: HTMLCanvasElement): HTMLCanvasElement {
  const x = c.getContext('2d')!;
  const a = c.width * 0.27;
  const b = c.width * 0.73;
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(a, 0, b, 0);
  g.addColorStop(0, rgba('#1a0a20', 0.22));
  g.addColorStop(0.3, rgba('#2a1020', 0.08));
  g.addColorStop(0.6, rgba('#000000', 0));
  g.addColorStop(0.85, rgba('#ffc890', 0.3));
  g.addColorStop(1, rgba('#ffe0b0', 0.5));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return c;
}

// ——— live ———

/** The rub: Bob's foot side to side on the lid, three strokes, and the lamp's shiver as it wakes. */
function rubAt(t: number): { dx: number; curl: boolean; shiver: number; lift: number } {
  if (t < RUB1) {
    const k = t / RUB1;
    const dx = Math.sin(k * TAU * 3) * 18 * Math.sin(k * Math.PI) ** 0.5;
    return { dx, curl: k > 0.06 && k < 0.94, shiver: (k > 0.7 ? Math.sin(t * 90) * (k - 0.7) * 3 : 0) + dx * 0.12, lift: 0 };
  }
  if (t < PUFF + 0.4) {
    // the puff: he hops back off the lid in surprise
    const k = (t - RUB1) / (PUFF + 0.4 - RUB1);
    return { dx: -Math.sin(k * Math.PI) * 6, curl: false, shiver: Math.sin(t * 70) * (1 - k) * 1.5, lift: Math.sin(k * Math.PI) * 22 };
  }
  return { dx: 0, curl: false, shiver: 0, lift: 0 };
}

/** The smoke's coil from the spout up to the peel: a point along it (0 at the spout, 1 at the peel). */
function coil(u: number, t: number): [number, number] {
  const a = u * Math.PI * 1.6;
  const sway = Math.sin(t * w(TAU * 0.5) + u * 4) * 6 * u;
  const x = lerp(SPOUT.x + 4, PEEL.x - 34, ease(u)) + Math.sin(a) * 34 * (1 - u * 0.4) + sway;
  const y = lerp(SPOUT.y - 8, PEEL.y + 34, u) - Math.sin(u * Math.PI) * 18;
  return [x, y];
}

/** How much smoke there is along the coil (its reach 0…1 and its strength), the peel's form, and the face. */
function smokeAt(t: number): { reach: number; base: number; a: number; peel: number; face: number } {
  if (t < PUFF) return { reach: 0, base: 0, a: 0, peel: 0, face: 0 };
  if (t < FORM0) {
    const k = (t - PUFF) / (FORM0 - PUFF);
    return { reach: ease(k), base: 0, a: 1, peel: 0, face: 0 };
  }
  if (t < FORM1) {
    const k = (t - FORM0) / (FORM1 - FORM0);
    return { reach: 1, base: 0, a: 1 - k * 0.4, peel: ease(k), face: ease(k) * 0.8 };
  }
  if (t < MELT0) return { reach: 1, base: 0, a: 0.6, peel: 1, face: 0.8 };
  if (t < MELT1) {
    // melting back: the peel thins to smoke and the smoke runs back down the coil into the spout
    const k = (t - MELT0) / (MELT1 - MELT0);
    return { reach: 1 - ease(k), base: 0, a: 0.6 + 0.4 * sat(k * 3) * (1 - k), peel: 1 - ease(sat(k * 1.15)), face: 0.8 * (1 - ease(sat(k * 1.4))) };
  }
  return { reach: 0, base: 0, a: 0, peel: 0, face: 0 };
}

function smoke(ctx: Ctx, P: Parts, t: number): void {
  const S = smokeAt(t);
  // a thread of smoke always curls off the wick
  for (let i = 0; i < 6; i++) {
    const u = (t / LOOP * 4 + i / 6) % 1;
    const x = SPOUT.x + 2 + Math.sin(u * 7 + i) * 4 * u;
    const y = SPOUT.y - 10 - u * 40;
    const s = 4 + u * 10;
    ctx.globalAlpha = 0.28 * Math.sin(u * Math.PI);
    ctx.drawImage(P.puff, x - s, y - s, s * 2, s * 2);
  }
  ctx.globalAlpha = 1;
  if (S.reach <= 0) return;
  // the coil: puffs along it to its reach, swelling as they rise, rolling
  const n = 40;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    if (u > S.reach) break;
    const [x, y] = coil(u, t);
    const roll = Math.sin(t * w(TAU * 1.5) - u * 9);
    const s = (16 + u * 30) * (1 + roll * 0.12);
    const edge = sat((S.reach - u) / 0.25);
    ctx.globalAlpha = S.a * (0.5 + 0.3 * (1 - u)) * edge;
    ctx.drawImage(P.puff, x - s + roll * 3, y - s, s * 2, s * 2);
    // its bright core
    if (i % 3 === 1) {
      const k2 = s * 0.45;
      ctx.globalAlpha = S.a * 0.5 * edge;
      ctx.drawImage(P.puff, x - k2, y - k2 - 2, k2 * 2, k2 * 2);
    }
    // its billow: a wider, fainter roll round the stream, rolling the other way
    if (i % 2 === 0) {
      const b = s * 1.9;
      ctx.globalAlpha *= 0.32;
      ctx.drawImage(P.puff, x - b - roll * 6, y - b + roll * 2, b * 2, b * 2);
    }
  }
  ctx.globalAlpha = 1;
}

/** The peel of smoke: gathering out of a swirl, hanging and turning gently, glowing; the face round it. */
function peelAndFace(ctx: Ctx, P: Parts, t: number): void {
  const S = smokeAt(t);
  if (S.peel <= 0 && S.face <= 0) return;
  const bob = Math.sin(t * w(TAU * 0.5)) * 6;
  // the cloud it hangs in
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + t * w(TAU * 0.25);
    const rr = 70 + Math.sin(i * 2.3) * 12;
    const s = 30 + hash(i) * 14;
    ctx.globalAlpha = 0.24 * Math.max(S.peel, S.face);
    ctx.drawImage(P.puff, FACE.x + Math.cos(a) * rr - s, FACE.y + bob * 0.5 + Math.sin(a) * rr * 0.55 - s, s * 2, s * 2);
  }
  // the face, faint, big, behind the peel
  if (S.face > 0) {
    ctx.globalAlpha = 0.62 * S.face;
    ctx.globalCompositeOperation = 'screen';
    const fs = 1.2;
    ctx.drawImage(P.face, FACE.x - (FW * fs) / 2, FACE.y - (FH * fs) / 2 + bob * 0.5, FW * fs, FH * fs);
    ctx.globalCompositeOperation = 'source-over';
  }
  // the peel itself: swirling into shape (a spin and a scale up), then hanging, tilted, turning a little
  if (S.peel > 0) {
    const form = S.peel;
    glowFast(ctx, PEEL.x, PEEL.y + bob, 90 * form, '#7a6aff', 0.4 * form);
    ctx.save();
    ctx.translate(PEEL.x, PEEL.y + bob);
    ctx.rotate(0.3 + (1 - form) * 2.4 + Math.sin(t * w(TAU * 0.75)) * 0.07);
    const sc = 0.5 + 0.5 * form;
    ctx.scale(sc, sc * (0.9 + Math.sin(t * w(TAU * 0.5)) * 0.08));
    ctx.globalAlpha = form;
    const ox = -PH.x;
    const oy = -PH.y;
    ctx.drawImage(P.peel, ox, oy);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.3 * form * (0.8 + 0.2 * Math.sin(t * w(TAU * 2)));
    ctx.drawImage(P.peel, ox, oy);
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    // sparkles drawn into it
    for (let i = 0; i < 8; i++) {
      // (0.6 a second came round 4.2 times a loop: now 4, matched at the still's moment to where they were)
      // (the match's offset is negative: kept in 0…1 whatever the hash)
      const u = (((stillMatched(t, loopTurns(LOOP, 0.6), 0.6, STILL_T) + hash(i + 3)) % 1) + 1) % 1;
      const a = hash(i + 7) * TAU;
      const rr = (1 - u) * 70;
      glowFast(ctx, PEEL.x + Math.cos(a) * rr, PEEL.y + bob + Math.sin(a) * rr * 0.6, 3, '#e8e0ff', 0.7 * Math.sin(u * Math.PI) * form);
    }
  }
  ctx.globalAlpha = 1;
}

/** The flame at the spout's tip and its light over the treasure: steadier when the lamp's quiet, flaring at the puff. */
function flame(ctx: Ctx, t: number): void {
  const flick = 0.85 + Math.sin(t * w(TAU * 5)) * 0.08 + Math.sin(t * w(TAU * 9) + 1) * 0.05;
  // it gathers as the rub ends, then flares with the puff
  // (and after the puff it dies back into the flare over 0.45 s, the spark guttering, rather than out in one frame)
  const gather =
    t > RUB1 - 0.7 && t < PUFF
      ? ease(sat((t - (RUB1 - 0.7)) / (PUFF - RUB1 + 0.7))) * 0.9
      : t >= PUFF && t < PUFF + 0.45
        ? 0.9 * (1 - ease(sat((t - PUFF) / 0.45)))
        : 0;
  // (the puff's flare rising out of the dying gather: no dip between them, its peak as before)
  const puff = t >= PUFF && t < PUFF + 0.6 ? Math.sin(((t - PUFF) / 0.6) * Math.PI) : 0;
  const flare = puff + (1 - puff) * gather;
  const k = flick + flare * 0.6;
  glowFast(ctx, SPOUT.x, SPOUT.y - 6, 70 * k, '#ff9a40', 0.32 * k);
  if (gather > 0) {
    // the lamp waking: its lid and spout glow, a spark at the tip
    glowFast(ctx, LAMP.x - 4, LAMP.y - 34, 60, '#ffd890', 0.4 * gather);
    glowFast(ctx, SPOUT.x, SPOUT.y - 2, 14, '#ffffff', 0.9 * gather);
  }
  ctx.save();
  ctx.translate(SPOUT.x + 1, SPOUT.y - 2);
  const h = 15 * k;
  const g = ctx.createLinearGradient(0, -h, 0, 0);
  g.addColorStop(0, rgba('#ffe0a0', 0));
  g.addColorStop(0.35, '#ffb040');
  g.addColorStop(1, '#fff8e0');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -h);
  ctx.quadraticCurveTo(5 + Math.sin(t * w(TAU * 4)) * 1.5, -h * 0.3, 0, 1);
  ctx.quadraticCurveTo(-5, -h * 0.3, 0, -h);
  ctx.fill();
  ctx.restore();
}

function lampAndBob(ctx: Ctx, P: Parts, t: number): void {
  const R = rubAt(t);
  // the lamp, shivering as it wakes
  ctx.drawImage(P.lamp, LAMP.x - LB.ox + R.shiver, LAMP.y - LB.oy);
  // the toes' contact on the lid
  if (R.lift < 4) groundShadow(ctx, BOB.x + R.dx + R.shiver, BOB.y - 2, BOB.w * 0.42, 4, 0.5, '#3a1a04');
  // Bob's foot on its lid
  const s = { tilt: R.dx * 0.006, sx: 1 + (R.curl ? 0.04 : 0), sy: 1 - (R.curl ? 0.07 : 0), lift: R.lift };
  const f = R.curl ? P.bobCurl : P.bob;
  drawLegColumn(ctx, f, P.bobCol, s, BOB.x + R.dx, BOB.y, BOB.w, BOB.y + 40);
  drawLitFoot(ctx, f, s, BOB.x + R.dx, BOB.y, BOB.w);
  // the polish he's rubbing up: a glint chasing his toes
  if (t < RUB1) {
    const k = t / RUB1;
    twinkle(ctx, LAMP.x + R.dx * 1.6 + 12, LAMP.y - 12, 8 + 5 * Math.sin(k * Math.PI * 6) ** 2, 0.8 * Math.sin(k * Math.PI));
    // a little puff of polish dust off the lid at each turn of the stroke (each glowing up as it leaves: the first
    // leaves at the loop point)
    for (let j = 0; j < 6; j++) {
      const p = (k * 6 - j) / 1.2;
      if (p <= 0 || p >= 1) continue;
      const side = j % 2 ? 1 : -1;
      const px = BOB.x + side * (26 + p * 22);
      const py = BOB.y - 6 - p * 14;
      glowFast(ctx, px, py, 4 + p * 4, '#fff0c0', 0.7 * (1 - p) * sat(p / 0.15));
    }
  }
}

/** The coins catching the light: soft glints, never rays. */
function glints(ctx: Ctx, t: number): void {
  const spots: [number, number][] = [[52, 176], [90, 182], [300, 166], [330, 170], [470, 194], [452, 200], [210, 262], [380, 250]];
  for (const [i, [x, y]] of spots.entries()) {
    const p = (t / LOOP + hash(i + 40)) % 1;
    const a = Math.max(0, Math.sin(p * TAU * 2)) ** 6;
    if (a > 0.05) glowFast(ctx, x, y, 6 + a * 4, '#fff0c0', 0.7 * a);
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  glints(ctx, t);
  peelAndFace(ctx, P, t);
  smoke(ctx, P, t);
  lampAndBob(ctx, P, t);
  flame(ctx, t);
}

export const MIDNIGHTOIL_CARD: CardSceneSpec = {
  id: 'midnightoil',
  frame: 'window',
  motion: 'moving',
  focus: { x: 280, y: 160, r: 130 },
  budget: 2.25 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#f0e8ff', 0.04, { warm: '#ffa860', cool: '#5a5ac8', a: 0.16 }),
  shade: cardVignette({ frame: 'window' }, 0.4, '#0a0610', 0.5),
};

registerCardScene(MIDNIGHTOIL_CARD, (k) => {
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
