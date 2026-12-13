// Feast or Famine's card (Epic: a window, always moving): the allotment (the Epic gate, FF1). A town allotment on a
// soft green spring morning: a hedge and a neighbour's plot behind, a tarred shed with a water butt, a wigwam of bean
// canes twined with runner beans, a pallet trellis on the right; dug earth in rows running away, stakes and string,
// seedlings coming up, a stack of clay pots. Off the trellis, on a thick green vine, hangs a giant pizza grown like a
// pumpkin, big leaves round it. It hangs ripe, swaying; then it shrivels (famine), going small and dry and dull, two
// of its slices withering and dropping off into the earth. Hairy Harold, a watering can gripped in his toes, tips it
// and waters the vine's root; a green light runs up the vine, the pizza plumps back up, and two new slices sprout into
// the gaps with a pop of leaves (feast). It hangs ripe again, swaying, as the dropped slices sink into the soil.
//
// Far to near: the sky, the hedge, the shed and the canes, the trellis, the earth: painted once. Live: the vine and
// its leaves, the pizza and its slices, Harold and his can, the water, the sprouting light.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow, lightPool, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { cloud, skyFill } from '../../art/scene/sky';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { pizzaSolid, reliefTopSteps } from './cardBits';

const C = cardCache('feastfamine');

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

/** The horizon (the hedge's foot). */
const HOR = 150;
/** Where the vine hangs from (the trellis's top bar), the pizza's centre and size. */
const HANG = { x: 380, y: 18 };
const PIZZA = { x: 380, y: 122, w: 150 };
/** The vine's root in the earth. */
const ROOT = { x: 432, y: 250 };
/** Harold, his can's grip (the toes), the can's spout when tipped. */
const HAROLD = { id: 'harold', x: 196, y: 196, w: 84 };
/** The two slices that wither and come back (indices of eight, from the top going clockwise). */
const LOST = [4, 5];

// the beat (s)
const SHRIVEL0 = 1.0;
const SHRIVEL1 = 2.2;
const TIP0 = 2.5;
const POUR0 = 2.9;
const POUR1 = 4.0;
const TIP1 = 4.4;
const PLUMP0 = 3.7;
const PLUMP1 = 4.6;
const STILL_T = 4.9;

// ——— the world ———

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: HOR + 10 }, [
    [0, '#8ab8d8'],
    [0.55, '#c8e0d8'],
    [1, '#eef0c8'],
  ]);
  cloud(ctx, r, 140, 40, 200, 44, { lit: '#ffffff', body: '#e0e8ee', shadow: '#a8b8c8', sunX: 60, sunY: 10, kind: 'cumulus', soft: 0.5 });
  cloud(ctx, r, 300, 70, 130, 26, { lit: '#ffffff', body: '#e4ecf0', shadow: '#b0c0cc', sunX: 60, sunY: 10, kind: 'stratus', soft: 0.6 });
  // far trees over the hedge, hazy
  for (let i = 0; i < 16; i++) {
    const x = i * 38 + hash(i) * 20;
    const rr = 22 + hash(i + 5) * 18;
    ctx.fillStyle = mix('#7a9a78', '#a8c0a0', hash(i + 9));
    ctx.beginPath();
    ctx.arc(x, HOR - 30 - hash(i + 2) * 12, rr, 0, TAU);
    ctx.fill();
  }
  // the hedge
  ctx.fillStyle = '#4a6a3a';
  ctx.fillRect(0, HOR - 34, W, 36);
  for (let i = 0; i < 90; i++) {
    const x = r() * W;
    const y = HOR - 34 + r() * 34;
    ctx.fillStyle = mix('#3a5a2a', '#8ab060', r());
    ctx.beginPath();
    ctx.arc(x, y, 2 + r() * 3, 0, TAU);
    ctx.fill();
  }
  const hg = ctx.createLinearGradient(0, HOR - 40, 0, HOR);
  hg.addColorStop(0, rgba('#d8f0a0', 0.3));
  hg.addColorStop(1, rgba('#1a2a10', 0.35));
  ctx.fillStyle = hg;
  ctx.fillRect(0, HOR - 40, W, 42);
}

/** The tarred shed on the left, its door and window, a water butt by it. */
function shed(ctx: Ctx, r: R): void {
  const x = 18;
  const top = 72;
  const ww = 110;
  const base = HOR + 12;
  groundShadow(ctx, x + ww * 0.6, base, ww * 0.6, 6, 0.5, '#1a2010');
  // the roof
  solid(ctx, (p) => {
    p.moveTo(x - 8, top + 10);
    p.lineTo(x + ww / 2, top - 14);
    p.lineTo(x + ww + 8, top + 10);
    p.closePath();
  }, { x: x - 8, y: top - 14, w: ww + 16, h: 24 }, 'wood', '#3a3a3a', { line: 1.4 });
  solid(ctx, (p) => p.rect(x, top + 10, ww, base - top - 10), { x, y: top + 10, w: ww, h: base - top - 10 }, 'wood', '#5a4030', { line: 1.4, formSize: ww });
  // its boards
  ctx.strokeStyle = rgba('#1a0e08', 0.4);
  ctx.lineWidth = 1;
  for (let i = 1; i < 10; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * 11, top + 12);
    ctx.lineTo(x + i * 11, base);
    ctx.stroke();
  }
  // the door, the window with a geranium in it
  solid(ctx, (p) => p.rect(x + 14, top + 30, 34, base - top - 30), { x: x + 14, y: top + 30, w: 34, h: base - top - 30 }, 'wood', '#3a6a5a', { line: 1.2 });
  ctx.fillStyle = '#d8c080';
  ctx.beginPath();
  ctx.arc(x + 42, top + 62, 2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2a3a40';
  ctx.fillRect(x + 64, top + 30, 32, 24);
  ctx.fillStyle = rgba('#d8f0ff', 0.4);
  ctx.fillRect(x + 66, top + 32, 12, 10);
  ctx.strokeStyle = '#e8e0d0';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 64, top + 30, 32, 24);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = '#e8304a';
    ctx.beginPath();
    ctx.arc(x + 72 + i * 4.5, top + 50 - (i % 2) * 3, 2.4, 0, TAU);
    ctx.fill();
  }
  // the water butt
  solid(ctx, (p) => p.rect(x + ww - 4, base - 40, 26, 40), { x: x + ww - 4, y: base - 40, w: 26, h: 40 }, 'plastic', '#2a4a2a', { line: 1.2, formSize: 26 });
  ctx.fillStyle = '#1a2a1a';
  ctx.beginPath();
  ctx.ellipse(x + ww + 9, base - 40, 13, 3.5, 0, 0, TAU);
  ctx.fill();
  void r;
}

/** A wigwam of bean canes twined with runner beans, their red flowers. */
function canes(ctx: Ctx, r: R, cx: number, base: number, h: number): void {
  groundShadow(ctx, cx + 10, base, 40, 6, 0.45, '#1a2010');
  const feet = [-36, -16, 12, 34];
  const top: [number, number] = [cx, base - h];
  ctx.strokeStyle = '#b89a60';
  ctx.lineWidth = 2.6;
  for (const f of feet) {
    ctx.beginPath();
    ctx.moveTo(cx + f, base);
    ctx.lineTo(top[0] + f * 0.1, top[1] - 8);
    ctx.stroke();
  }
  // the beans twining up them: leaves in a spiral up each cane, red flowers, a few pods hanging
  for (const f of feet) {
    for (let i = 0; i < 12; i++) {
      const k = i / 12;
      const x = lerp(cx + f, top[0], k) + Math.sin(i * 1.7) * 6;
      const y = lerp(base, top[1], k);
      leaf(ctx, x, y, 6 - k * 2, r() * TAU, mix('#2a5a20', '#7ab050', r()));
      if (r() < 0.3) {
        ctx.fillStyle = '#e83a2a';
        ctx.beginPath();
        ctx.arc(x + 3, y - 2, 1.8, 0, TAU);
        ctx.fill();
      }
      if (r() < 0.15) {
        ctx.strokeStyle = '#5a8a30';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 2, y + 8, x - 1, y + 14);
        ctx.stroke();
      }
    }
  }
}

function leaf(ctx: Ctx, x: number, y: number, s: number, a: number, col: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(-s, 0);
  ctx.quadraticCurveTo(0, -s * 0.6, s, 0);
  ctx.quadraticCurveTo(0, s * 0.6, -s, 0);
  ctx.fill();
  ctx.strokeStyle = rgba('#0a2010', 0.35);
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(-s * 0.9, 0);
  ctx.lineTo(s * 0.9, 0);
  ctx.stroke();
  ctx.restore();
}

/** The pallet trellis the vine climbs: weathered slats, lattice, posts in the ground. */
function trellis(ctx: Ctx): void {
  const x0 = 306;
  const x1 = 496;
  const y0 = 8;
  const y1 = ROOT.y + 4;
  ctx.save();
  // posts
  for (const x of [x0, x1]) {
    solid(ctx, (p) => p.rect(x - 6, y0, 12, y1 - y0), { x: x - 6, y: y0, w: 12, h: y1 - y0 }, 'wood', '#8a7050', { line: 1.2, formSize: 12 });
  }
  // the top bar
  solid(ctx, (p) => p.rect(x0 - 12, y0, x1 - x0 + 24, 12), { x: x0 - 12, y: y0, w: x1 - x0 + 24, h: 12 }, 'wood', '#9a8058', { line: 1.2 });
  // lattice: thin slats crossing, inside the frame
  ctx.beginPath();
  ctx.rect(x0 + 6, y0 + 12, x1 - x0 - 12, y1 - y0 - 40);
  ctx.clip();
  ctx.strokeStyle = '#9a8262';
  ctx.lineWidth = 2.6;
  ctx.globalAlpha = 0.42;
  for (let i = -6; i < 10; i++) {
    ctx.beginPath();
    ctx.moveTo(x0 + i * 26, y0 + 12);
    ctx.lineTo(x0 + i * 26 + (y1 - y0 - 40), y1 - 28);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x1 - i * 26, y0 + 12);
    ctx.lineTo(x1 - i * 26 - (y1 - y0 - 40), y1 - 28);
    ctx.stroke();
  }
  ctx.restore();
  // its shade cast back
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0 + 12, x1 - x0, y1 - y0 - 40);
  ctx.clip();
  ctx.fillStyle = rgba('#1a2a10', 0.12);
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  ctx.restore();
}

/** The dug earth: rows running away in perspective, stakes and string, seedlings, label sticks, a stack of pots. */
function earth(ctx: Ctx, r: R): void {
  surface(ctx, r, { x: 0, y: HOR, w: W, h: H - HOR }, '#6a4a30', { vary: 0.5, cells: 5, warm: '#a87a4a', cool: '#3a2a20', grain: 0.4, seed: 31 });
  // the morning's soft light low over it
  lightPool(ctx, 200, HOR + 30, 300, 40, '#f0ffc0', 0.18, 'screen');
  const VX = 300;
  // the rows: ridges of earth running to the far hedge
  for (let i = -6; i <= 6; i++) {
    const xn = VX + i * 110;
    const xf = VX + i * 18;
    ctx.strokeStyle = rgba('#a07a50', 0.4);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(xf, HOR + 2);
    ctx.lineTo(xn, H + 10);
    ctx.stroke();
    ctx.strokeStyle = rgba('#2a1a10', 0.3);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(xf + 5, HOR + 2);
    ctx.lineTo(xn + 26, H + 10);
    ctx.stroke();
    // seedlings along each ridge
    for (let k = 0; k < 9; k++) {
      const v = (k + 0.5) / 9;
      const z = v * v;
      const x = lerp(xf, xn, z);
      const y = lerp(HOR + 2, H + 10, z);
      if (x < -10 || x > W + 10 || (Math.abs(x - HAROLD.x) < 50 && y > 220)) continue;
      const s = 1.5 + z * 6;
      leaf(ctx, x - s * 0.6, y - s * 0.4, s, -0.6, mix('#3a7a2a', '#8ac050', r()));
      leaf(ctx, x + s * 0.6, y - s * 0.4, s, 0.6, mix('#3a7a2a', '#8ac050', r()));
    }
  }
  // stakes and string along a row, label sticks
  ctx.strokeStyle = rgba('#e8e0c0', 0.8);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(VX - 54, HOR + 14);
  ctx.lineTo(VX - 280, H);
  ctx.stroke();
  for (const [x, y, hh] of [[VX - 54, HOR + 14, 12], [VX - 140, HOR + 70, 22], [VX - 240, H - 20, 34]] as const) {
    ctx.fillStyle = '#8a6a40';
    ctx.fillRect(x - 1.5, y - hh, 3, hh);
  }
  for (const [x, y] of [[150, 214], [342, 196], [84, 262]] as const) {
    ctx.fillStyle = '#f0f0e8';
    ctx.fillRect(x - 3, y - 12, 6, 12);
    ctx.fillStyle = '#3a3a3a';
    ctx.fillRect(x - 2, y - 10, 4, 1);
  }
  // the near ground settles under the text
  const g = ctx.createLinearGradient(0, 240, 0, H);
  g.addColorStop(0, rgba('#1a100a', 0));
  g.addColorStop(1, rgba('#1a100a', 0.35));
  ctx.fillStyle = g;
  ctx.fillRect(0, 240, W, H - 240);
  // a stack of clay pots, lower right
  for (const [x, y, s] of [[516, 280, 22], [540, 270, 18], [526, 258, 16]] as const) pot(ctx, x, y, s);
}

function pot(ctx: Ctx, x: number, base: number, s: number): void {
  groundShadow(ctx, x + s * 0.3, base, s * 0.7, s * 0.18, 0.5, '#1a100a');
  solid(ctx, (p) => {
    p.moveTo(x - s * 0.5, base - s);
    p.lineTo(x + s * 0.5, base - s);
    p.lineTo(x + s * 0.36, base);
    p.lineTo(x - s * 0.36, base);
    p.closePath();
  }, { x: x - s * 0.5, y: base - s, w: s, h: s }, 'stone', '#c06a3a', { line: 1, formSize: s });
  solid(ctx, (p) => p.rect(x - s * 0.56, base - s - s * 0.18, s * 1.12, s * 0.2), { x: x - s * 0.56, y: base - s * 1.18, w: s * 1.12, h: s * 0.2 }, 'stone', '#c87a48', { line: 1 });
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  earth(ctx, r);
  shed(ctx, r);
  canes(ctx, r, 292, HOR + 30, 120);
  trellis(ctx);
  // the vine's root mound
  ctx.fillStyle = '#4a3020';
  ctx.beginPath();
  ctx.ellipse(ROOT.x, ROOT.y + 2, 30, 8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#a87a4a', 0.5);
  ctx.beginPath();
  ctx.ellipse(ROOT.x - 6, ROOT.y - 1, 20, 4, 0, 0, TAU);
  ctx.fill();
}

// ——— the parts ———

const MORNING: FootLight = {
  key: { from: [-0.7, -0.5], lit: '#fff8e8', shade: '#6a7a8a' },
  wash: '#f4f8ec',
  bounce: { col: '#a8c080', a: 0.25, h: 0.3 },
  rims: [{ from: [-1, -0.4], col: '#fffbe0', a: 0.85, w: 2.2 }],
};

interface Parts {
  harold: LitFoot;
  haroldCol: HTMLCanvasElement;
  can: HTMLCanvasElement;
  /** The pizza without its two lost slices, and each lost slice on its own (same size canvases, centred). */
  body: HTMLCanvasElement;
  dryBody: HTMLCanvasElement;
  slices: HTMLCanvasElement[];
  drySlices: HTMLCanvasElement[];
  bigLeaf: HTMLCanvasElement;
}

const PS = 176;
function* pizzaParts(): Generator<void, { body: HTMLCanvasElement; dryBody: HTMLCanvasElement; slices: HTMLCanvasElement[]; drySlices: HTMLCanvasElement[] }> {
  yield* reliefTopSteps('pepperoni');
  yield;
  const [full, fx] = makeCanvas(PS, PS);
  pizzaSolid(fx, 'pepperoni', PS / 2, PS / 2, PIZZA.w, 0.96, { thick: 0.05 });
  yield;
  // its stalk's knot at the top, where the vine holds it
  const wedge = (x: Ctx, i: number) => {
    const a0 = -Math.PI / 2 + (i / 8) * TAU;
    x.beginPath();
    x.moveTo(PS / 2, PS / 2);
    x.arc(PS / 2, PS / 2, PS, a0, a0 + TAU / 8);
    x.closePath();
  };
  const [body, bx] = makeCanvas(PS, PS);
  bx.drawImage(full, 0, 0);
  bx.globalCompositeOperation = 'destination-out';
  for (const i of LOST) {
    wedge(bx, i);
    bx.fill();
  }
  bx.globalCompositeOperation = 'source-over';
  yield;
  // the pizza dried up: browned, dulled, wrinkled (only where it still is)
  const [dryBody, dx] = makeCanvas(PS, PS);
  dx.drawImage(body, 0, 0);
  dx.globalCompositeOperation = 'source-atop';
  dx.fillStyle = rgba('#6a5a3a', 0.62);
  dx.fillRect(0, 0, PS, PS);
  dx.strokeStyle = rgba('#4a2a10', 0.7);
  dx.lineWidth = 1.6;
  const pr = PIZZA.w / 2;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.3;
    dx.beginPath();
    dx.moveTo(PS / 2 + Math.cos(a) * pr * 0.25, PS / 2 + Math.sin(a) * pr * 0.25);
    dx.quadraticCurveTo(PS / 2 + Math.cos(a + 0.25) * pr * 0.6, PS / 2 + Math.sin(a + 0.25) * pr * 0.6, PS / 2 + Math.cos(a) * pr * 0.9, PS / 2 + Math.sin(a) * pr * 0.9);
    dx.stroke();
  }
  dx.globalCompositeOperation = 'source-over';
  const slices = LOST.map((i) => {
    const [c, x] = makeCanvas(PS, PS);
    x.save();
    wedge(x, i);
    x.clip();
    x.drawImage(full, 0, 0);
    x.restore();
    return c;
  });
  yield;
  // the same slices withered: browned and dulled
  const drySlices = slices.map((sl) => {
    const [c, x] = makeCanvas(PS, PS);
    x.drawImage(sl, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = rgba('#6a4a20', 0.62);
    x.fillRect(0, 0, PS, PS);
    return c;
  });
  return { body, dryBody, slices, drySlices };
}

/** The watering can: galvanised, a round body, a long spout with its rose, a handle over the top. Its grip (the
 *  handle's top, where Harold's toes hold it) at (40, 10). */
const CAN = { w: 130, h: 90, gx: 40, gy: 12 };
function canSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(CAN.w, CAN.h);
  // the spout: long, angled up-right, the rose at its end
  x.strokeStyle = '#3a4a50';
  x.lineWidth = 9;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(62, 60);
  x.lineTo(112, 26);
  x.stroke();
  x.strokeStyle = '#d8503a';
  x.lineWidth = 6;
  x.stroke();
  solid(x, (p) => p.ellipse(116, 22, 8, 6, -0.6, 0, TAU), { x: 108, y: 16, w: 16, h: 12 }, 'chrome', '#b8c8d0', { line: 1 });
  // the body
  solid(
    x,
    (p) => {
      p.moveTo(14, 42);
      p.bezierCurveTo(18, 26, 58, 26, 62, 42);
      p.lineTo(68, 78);
      p.quadraticCurveTo(68, 86, 60, 86);
      p.lineTo(16, 86);
      p.quadraticCurveTo(8, 86, 8, 78);
      p.closePath();
    },
    { x: 8, y: 28, w: 60, h: 58 },
    'plastic',
    '#c0392b',
    { line: 1.6, formSize: 58 },
  );
  // its domed top's rim, bright
  x.strokeStyle = rgba('#ffd0c0', 0.7);
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(17, 41);
  x.bezierCurveTo(22, 30, 54, 30, 59, 41);
  x.stroke();
  // its ribs
  x.strokeStyle = rgba('#5a1008', 0.5);
  x.lineWidth = 1.2;
  for (const y of [44, 70]) {
    x.beginPath();
    x.moveTo(12, y);
    x.lineTo(64, y);
    x.stroke();
  }
  // the handle over the top
  x.strokeStyle = '#3a4a50';
  x.lineWidth = 6;
  x.beginPath();
  x.moveTo(18, 32);
  x.quadraticCurveTo(CAN.gx, -2, 58, 32);
  x.stroke();
  x.strokeStyle = '#e8604a';
  x.lineWidth = 3;
  x.stroke();
  return c;
}

/** A big vine leaf: three-lobed, veined, a soft green. */
function bigLeafSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(60, 50);
  x.translate(30, 46);
  x.beginPath();
  x.moveTo(0, 0);
  x.bezierCurveTo(-26, -6, -30, -30, -14, -34);
  x.bezierCurveTo(-10, -46, 10, -46, 14, -34);
  x.bezierCurveTo(30, -30, 26, -6, 0, 0);
  x.closePath();
  const g = x.createLinearGradient(-20, -40, 20, 0);
  g.addColorStop(0, '#9ad060');
  g.addColorStop(1, '#3a7a2a');
  x.fillStyle = g;
  x.fill();
  x.strokeStyle = '#1a4010';
  x.lineWidth = 1.2;
  x.stroke();
  x.strokeStyle = rgba('#e0ffb0', 0.6);
  x.lineWidth = 1;
  for (const a of [-0.6, 0, 0.6]) {
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(Math.sin(a) * 30, -Math.cos(a) * 34);
    x.stroke();
  }
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const harold = legTop(yield* litFootSteps(HAROLD.id, pose({ curl: 0.3, wiggle: [0.35, 0.15, 0.2, 0.15, 0.25] }), HAROLD.w, { leg: 40, light: MORNING }));
  yield;
  const haroldCol = roundLeg(legColumn(harold, { col: '#2a3a2a', a: 0.22 }, 60));
  yield;
  const { body, dryBody, slices, drySlices } = yield* pizzaParts();
  yield;
  const can = canSprite();
  yield;
  const bigLeaf = bigLeafSprite();
  yield;
  return (partsC.v = { harold, haroldCol, can, body, dryBody, slices, drySlices, bigLeaf });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The leg rounded: the morning's light down its left side, its right falling into shade. */
function roundLeg(c: HTMLCanvasElement): HTMLCanvasElement {
  const x = c.getContext('2d')!;
  const a = c.width * 0.27;
  const b = c.width * 0.73;
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(a, 0, b, 0);
  g.addColorStop(0, rgba('#fffbe8', 0.4));
  g.addColorStop(0.18, rgba('#fffbe8', 0.14));
  g.addColorStop(0.45, rgba('#000000', 0));
  g.addColorStop(0.78, rgba('#2a3020', 0.3));
  g.addColorStop(1, rgba('#1a2010', 0.55));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return c;
}

// ——— live ———

/** The pizza's state: its size (1 ripe), how dry (0…1), the lost slices' fall (0 on, 1 gone) and their sprout. */
function pizzaAt(t: number): { size: number; dry: number; fall: number; sprout: number; glow: number } {
  const dry = t < SHRIVEL0 ? 0 : t < SHRIVEL1 ? ease((t - SHRIVEL0) / (SHRIVEL1 - SHRIVEL0)) : t < PLUMP0 ? 1 : t < PLUMP1 ? 1 - ease((t - PLUMP0) / (PLUMP1 - PLUMP0)) : 0;
  const fall = t < SHRIVEL1 - 0.3 ? 0 : sat((t - (SHRIVEL1 - 0.3)) / 1.1);
  // the new slices: popping in with an overshoot near the end of the plump
  const sp = sat((t - (PLUMP1 - 0.35)) / 0.45);
  const sprout = t < PLUMP1 - 0.35 ? 0 : sp < 1 ? 1 + Math.sin(sp * Math.PI) * 0.18 - (1 - sp) * (1 - sp) : 1;
  const glow = t > POUR0 + 0.4 && t < PLUMP1 + 0.6 ? Math.sin(((t - POUR0 - 0.4) / (PLUMP1 + 0.2 - POUR0)) * Math.PI) : 0;
  return { size: 1 - dry * 0.24, dry, fall, sprout: Math.max(0, sprout), glow: Math.max(0, glow) };
}

/** The vine: from the top bar down to the pizza's stalk, and from the root up the post's side to the top bar; leaves
 *  along it, all swaying a little with the pizza. */
function vine(ctx: Ctx, P: Parts, t: number, sway: number, top: number): void {
  const S = pizzaAt(t);
  const col = mix('#3a7a2a', '#7a7a3a', S.dry * 0.7);
  ctx.lineCap = 'round';
  // the main stem: root to the bar, then along it to the hang
  ctx.strokeStyle = '#1a3a10';
  ctx.lineWidth = 8;
  const stem = (c: Ctx) => {
    c.beginPath();
    c.moveTo(ROOT.x, ROOT.y);
    c.bezierCurveTo(ROOT.x + 30, ROOT.y - 70, ROOT.x + 54, 120, ROOT.x + 40, 50);
    c.bezierCurveTo(ROOT.x + 30, 14, HANG.x + 30, 16, HANG.x, HANG.y + 4);
  };
  stem(ctx);
  ctx.stroke();
  ctx.strokeStyle = col;
  ctx.lineWidth = 5;
  stem(ctx);
  ctx.stroke();
  // the sprouting light running up it while he waters
  if (S.glow > 0) {
    const along = sat((t - POUR0) / (PLUMP1 - POUR0));
    for (let i = 0; i < 5; i++) {
      const k = sat(along - i * 0.06);
      const x = lerp(ROOT.x, ROOT.x + 44, Math.sin(k * Math.PI * 0.5)) + Math.sin(k * 5) * 8;
      const y = lerp(ROOT.y, HANG.y + 10, k);
      glowFast(ctx, x, y, 18 - i * 2, '#a8ff70', 0.85 * S.glow * (1 - i * 0.15));
    }
  }
  // the pizza's stalk: from the hang to its top edge, swaying
  ctx.strokeStyle = '#1a3a10';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(HANG.x, HANG.y + 4);
  ctx.quadraticCurveTo(HANG.x - 8 + sway * 0.4, (HANG.y + top) / 2, PIZZA.x + sway, top + 4);
  ctx.stroke();
  ctx.strokeStyle = col;
  ctx.lineWidth = 4;
  ctx.stroke();
  // a curl of tendril by the stalk
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const a = i * 0.5;
    const rr = 10 - i * 0.4;
    const x = HANG.x + 16 + Math.cos(a) * rr + sway * 0.3;
    const y = HANG.y + 30 + Math.sin(a) * rr;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  // leaves: along the stem and round the stalk, drooping when it's dry
  const leaves: [number, number, number, number][] = [
    [ROOT.x + 28, ROOT.y - 50, 0.5, 0.9],
    [ROOT.x + 46, 150, -0.3, 1],
    [ROOT.x + 40, 86, 0.6, 0.9],
    [ROOT.x + 20, 30, -0.9, 1],
    [HANG.x + 34, 28, 0.9, 1.1],
    [HANG.x - 30, 26, -1.0, 1.1],
    [HANG.x - 12, 44, -2.4, 0.8],
  ];
  for (const [i, [x, y, a, s]] of leaves.entries()) {
    const droop = S.dry * (a > 0 ? 0.6 : -0.6);
    const sz = s * (1 - S.dry * 0.25);
    ctx.save();
    ctx.translate(x + (i >= 4 ? sway * 0.3 : 0), y);
    ctx.rotate(a + droop + Math.sin(t * w(TAU) + i) * 0.04);
    ctx.scale(sz, sz);
    ctx.drawImage(P.bigLeaf, -30, -46);
    if (S.dry > 0.05) {
      ctx.globalAlpha = S.dry * 0.55;
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = '#a8803a';
      ctx.fillRect(-30, -46, 60, 50);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}

function pizza(ctx: Ctx, P: Parts, t: number): void {
  const S = pizzaAt(t);
  const sway = Math.sin(t * w(TAU * 0.5)) * 5;
  const R = (PIZZA.w / 2) * S.size;
  const cx = PIZZA.x + sway;
  const cy = HANG.y + (PIZZA.y - HANG.y - PIZZA.w / 2) + R;
  vine(ctx, P, t, sway, cy - R);
  // its shadow on the trellis behind it
  ctx.fillStyle = rgba('#1a2a10', 0.45);
  ctx.beginPath();
  ctx.ellipse(cx + 10, cy + 12, R * 0.98, R * 0.96, 0, 0, TAU);
  ctx.fill();
  // the sprouting light round it, and a ring of green light going out as it plumps
  if (S.glow > 0) glowFast(ctx, cx, cy, R * 1.6, '#c8ff80', 0.45 * S.glow);
  const ring = (t - PLUMP0) / (PLUMP1 + 0.3 - PLUMP0);
  if (ring > 0 && ring < 1) {
    ctx.strokeStyle = rgba('#7cff6b', 1 - ring);
    ctx.lineWidth = 9 * (1 - ring) + 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 20 + ring * 90, 0, TAU);
    ctx.stroke();
  }
  const k = S.size;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(sway * 0.01);
  ctx.scale(k, k);
  ctx.drawImage(P.body, -PS / 2, -PS / 2);
  if (S.dry > 0.01) {
    ctx.globalAlpha = S.dry;
    ctx.drawImage(P.dryBody, -PS / 2, -PS / 2);
    ctx.globalAlpha = 1;
  }
  // the lost slices: withering and falling, then sprouting new
  for (const [j, sl] of P.slices.entries()) {
    const a = -Math.PI / 2 + ((LOST[j] + 0.5) / 8) * TAU;
    if (S.fall < 1) {
      const f = S.fall;
      ctx.save();
      ctx.translate(Math.cos(a) * f * 20, Math.sin(a) * f * 20 + f * f * 220);
      ctx.rotate(f * (j ? 1.4 : -1.2));
      const fade = 1 - sat((f - 0.7) / 0.3);
      ctx.globalAlpha = fade;
      ctx.drawImage(sl, -PS / 2, -PS / 2);
      ctx.globalAlpha = fade * Math.max(S.dry, sat(f * 2));
      ctx.drawImage(P.drySlices[j], -PS / 2, -PS / 2);
      ctx.restore();
    }
    if (S.sprout > 0) {
      ctx.save();
      const off = PIZZA.w * 0.22;
      ctx.translate(Math.cos(a) * off * (1 - S.sprout), Math.sin(a) * off * (1 - S.sprout));
      ctx.scale(S.sprout, S.sprout);
      ctx.drawImage(sl, -PS / 2, -PS / 2);
      ctx.restore();
    }
  }
  ctx.restore();
  // the pop: a burst of little leaves where the new slices come in
  const pop = t - (PLUMP1 - 0.35);
  if (pop > 0 && pop < 0.25) {
    const a = -Math.PI / 2 + ((LOST[0] + 1) / 8) * TAU;
    glowFast(ctx, cx + Math.cos(a) * R * 0.5, cy + Math.sin(a) * R * 0.5, 50, '#f0ffd0', 0.9 * (1 - pop / 0.25));
  }
  if (pop > 0 && pop < 0.8) {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + ((LOST[0] + 1) / 8) * TAU + (i - 4.5) * 0.28;
      const rr = R * 0.7 + pop * 70;
      leaf(ctx, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr + pop * pop * 30, 5 * (1 - pop / 0.8), a + pop * 6, i % 2 ? '#8ad050' : '#c8ff80');
    }
  }
  // the dropped slices lying on the earth, sinking in
  const lie = t - (SHRIVEL1 + 0.8);
  if (lie > 0 && lie < 3.6) {
    ctx.save();
    ctx.globalAlpha = 1 - sat((lie - 2.6) / 1);
    for (const j of P.slices.keys()) {
      ctx.save();
      ctx.translate(ROOT.x - 112 + j * 50, ROOT.y + 10 - lie * 2);
      ctx.scale(0.96, 0.44);
      ctx.rotate(j ? 0.6 : -0.4);
      ctx.drawImage(P.drySlices[j], -PS / 2, -PS / 2);
      ctx.restore();
    }
    ctx.restore();
  }
}

/** Harold and his can: he lifts it, tips it, pours, sets it back. */
function harold(ctx: Ctx, P: Parts, t: number): void {
  const tip = t < TIP0 ? 0 : t < POUR0 ? ease((t - TIP0) / (POUR0 - TIP0)) : t < POUR1 ? 1 : t < TIP1 ? 1 - ease((t - POUR1) / (TIP1 - POUR1)) : 0;
  const lift = tip * 18;
  const s = { tilt: tip * 0.06, sx: 1, sy: 1, lift: (lift * 220) / HAROLD.w };
  groundShadow(ctx, HAROLD.x + 20, 278, HAROLD.w * 0.6, 7, 0.4 - tip * 0.15, '#1a100a');
  drawLegColumn(ctx, P.harold, P.haroldCol, s, HAROLD.x, HAROLD.y, HAROLD.w, HAROLD.y + 40);
  // the can, gripped at its handle by his toes (to his right), tipping towards the vine
  const gx = HAROLD.x + 4;
  const gy = HAROLD.y - 10 - lift;
  // the can first, its handle's top under his curled toes, so they wrap it
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(-tip * 0.75 + Math.sin(t * w(TAU)) * 0.03 * (1 - tip));
  ctx.drawImage(P.can, -CAN.gx, -CAN.gy);
  ctx.restore();
  drawLitFoot(ctx, P.harold, s, HAROLD.x, HAROLD.y, HAROLD.w);
  // the water: from the rose, arcing down onto the root, in drops and a sparkle where it lands
  if (t > POUR0 - 0.1 && t < POUR1 + 0.3) {
    const a = -tip * 0.75;
    const rx = gx + Math.cos(a) * (116 - CAN.gx) - Math.sin(a) * (22 - CAN.gy);
    const ry = gy + Math.sin(a) * (116 - CAN.gx) + Math.cos(a) * (22 - CAN.gy);
    const on = sat((t - POUR0 + 0.1) / 0.2) * (1 - sat((t - POUR1) / 0.3));
    // the stream: a bright arc from the rose to the root
    ctx.strokeStyle = rgba('#e8f8ff', 0.75 * on);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) {
      const p = i / 16;
      const x = lerp(rx, ROOT.x - 8, p);
      const y = lerp(ry, ROOT.y - 4, p) - Math.sin(p * Math.PI) * 30 + p * p * 10;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
    for (let i = 0; i < 26; i++) {
      const p = (t * 2.2 + i / 26) % 1;
      const sp = (hash(i) - 0.5) * 16;
      const x = lerp(rx, ROOT.x - 8 + sp, p);
      const y = lerp(ry, ROOT.y - 4, p) - Math.sin(p * Math.PI) * 30 + p * p * 10;
      ctx.fillStyle = rgba('#bfe8ff', 0.9 * on);
      ctx.beginPath();
      ctx.ellipse(x, y, 2.2, 3.6, -0.5, 0, TAU);
      ctx.fill();
    }
    glowFast(ctx, ROOT.x - 6, ROOT.y - 2, 22, '#e0f8ff', 0.6 * on);
    // the splash: drops kicking up off the root
    for (let i = 0; i < 6; i++) {
      const p = (t * 3 + i / 6) % 1;
      const a = -Math.PI / 2 + (i - 2.5) * 0.35;
      ctx.fillStyle = rgba('#e0f8ff', 0.8 * on * (1 - p));
      ctx.beginPath();
      ctx.arc(ROOT.x - 6 + Math.cos(a) * p * 18, ROOT.y - 4 + Math.sin(a) * p * 16 + p * p * 12, 1.6, 0, TAU);
      ctx.fill();
    }
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  pizza(ctx, P, t);
  harold(ctx, P, t);
}

export const FEASTFAMINE_CARD: CardSceneSpec = {
  id: 'feastfamine',
  frame: 'window',
  motion: 'moving',
  focus: { x: 330, y: 150, r: 130 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#f4fff0', 0.03, { warm: '#fff0b0', cool: '#80a8c0', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.2, '#101a10', 0.55),
};

registerCardScene(FEASTFAMINE_CARD, (k) => {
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
