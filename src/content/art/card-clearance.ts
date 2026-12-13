// Clearance Rack's card (Epic: a window, always moving): the bargain bin (the Epic gate, CL3). Down the end of a shop
// at closing-down time: aisles of shelves run away soft behind, strip lights overhead, a red CLEARANCE banner hung
// across and 50% OFF signs on the shelf ends, the shop's glossy tiles under it all. In front stands a big red bargain
// bin heaped over its rim with topping cards like a ball pit: card backs in every colour and a few faces up, a 50% OFF
// sticker on its front and a price tag swinging off its rim. Three feet (Sneaker, Toe-Sock Tina, Dad) are diving into
// it in turn: each pops up out of the heap shedding cards, tucks at the top of its hop, and dives back in toes first
// in a splash of cards, half buried, wriggling, then up again.
//
// Far to near: the shop, its aisles and lights and banner, the floor, the bin's back and the heap: painted once. Live:
// the feet, the heap's front ridge and the bin's front over them, the cards in the air, the swinging tag.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { softly } from '../../art/scene/paint';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('clearance');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The shop's vanishing point (down the middle aisle) and the floor's far edge. */
const VP = { x: 300, y: 118 };
/** The bin: its rim's ellipse and its foot. */
const BIN = { x: 272, y: 184, rx: 188, ry: 30, base: 276 };
/** The heap's top over the rim at x (a mound, highest in the middle). */
const heapTop = (x: number) => BIN.y - 8 - 34 * Math.max(0, 1 - ((x - BIN.x) / (BIN.rx * 0.95)) ** 2);
/** The three divers: where they go in, their size, their turn (a third of the cycle apart). */
const DIVERS = [
  { id: 'sneaker', x: 172, w: 72, ph: 0 },
  { id: 'tina', x: 286, w: 76, ph: 1 / 3 },
  { id: 'dad', x: 392, w: 72, ph: 2 / 3 },
];
/** A dive's cycle (s): two to a loop. */
const CYCLE = 3;
/** The bin's front sprite's box. */
const FRONT = { x: 76, y: 120, w: 400, h: 180 };
const STILL_T = 1.28;

// the card colours: backs in the game's rarity colours, the odd face up
const BACKS = [
  { base: '#d8343f', edge: '#ffd8a0' },
  { base: '#2f6fd8', edge: '#d0e4ff' },
  { base: '#8a3ad8', edge: '#ecd8ff' },
  { base: '#2a9a5a', edge: '#d8ffe0' },
  { base: '#f0a020', edge: '#fff0c0' },
  { base: '#1a8ab0', edge: '#d0f4ff' },
];
const CW = 30;
const CH = 42;

// ——— the world ———

/** The shop behind: ceiling, strip lights, aisles of shelves running away, soft as if out of focus. */
function shop(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, VP.y);
  g.addColorStop(0, '#c8ccd8');
  g.addColorStop(1, '#e8e4dc');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, VP.y + 4);
  softly(ctx, { x: 0, y: 0, w: W, h: 200 }, (x) => {
    // the ceiling's strip lights converging
    for (let i = 0; i < 7; i++) {
      const t = i / 7;
      const y = lerp(6, VP.y - 30, t);
      const half = lerp(150, 20, t);
      x.fillStyle = '#ffffff';
      x.fillRect(VP.x - half, y, half * 2, lerp(6, 1.5, t));
    }
    // the aisles: shelf units either side of each aisle, running to the vanishing point
    for (const [ax, sd] of [[-250, -1], [-120, 1], [130, -1], [260, 1]] as const) {
      const nx = VP.x + ax;
      const top = 30;
      const bot = 200;
      const fx = VP.x + ax * 0.15;
      const ft = VP.y - 30;
      const fb = VP.y + 6;
      // the unit's side, a slab of shelves in perspective
      x.fillStyle = '#5a6a80';
      x.beginPath();
      x.moveTo(nx, top);
      x.lineTo(fx, ft);
      x.lineTo(fx, fb);
      x.lineTo(nx, bot);
      x.closePath();
      x.fill();
      // its shelves, stocked
      for (let s = 0; s < 5; s++) {
        const k = (s + 0.5) / 5;
        const y0 = lerp(top, bot, k);
        const y1 = lerp(ft, fb, k);
        for (let j = 0; j < 14; j++) {
          const t0 = j / 14;
          const t1 = (j + 0.8) / 14;
          const xa = lerp(nx, fx, t0);
          const xb = lerp(nx, fx, t1);
          const ya = lerp(y0, y1, t0);
          const yb = lerp(y0, y1, t1);
          const hh = lerp(26, 5, t0);
          x.fillStyle = BACKS[(j + s * 3 + (ax > 0 ? 2 : 0)) % BACKS.length].base;
          x.beginPath();
          x.moveTo(xa, ya);
          x.lineTo(xb, yb);
          x.lineTo(xb, yb - hh * 0.95);
          x.lineTo(xa, ya - hh);
          x.closePath();
          x.fill();
        }
        x.strokeStyle = '#e8ecf4';
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(nx, y0 + 2);
        x.lineTo(fx, y1 + 1);
        x.stroke();
      }
      void sd;
    }
    // the far wall at the end of the aisles
    x.fillStyle = '#d8d0c0';
    x.fillRect(VP.x - 60, VP.y - 40, 120, 46);
  }, 0.25);
  // the shelf ends' 50% OFF signs, soft too but readable as signs
  for (const [sx, sy, s] of [[52, 96, 1], [492, 92, 1]] as const) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(s, s);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#e8262e';
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      const rr = i % 2 ? 19 : 24;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff4c0';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('50%', 0, 0);
    ctx.font = 'bold 8px sans-serif';
    ctx.fillText('OFF', 0, 10);
    ctx.restore();
  }
  void r;
}

/** The signs hung from the ceiling either side of the divers: CLEARANCE on the left, SALE on the right. */
function banner(ctx: Ctx): void {
  const sign = (x0: number, x1: number, y: number, text: string, size: number, base: string) => {
    ctx.strokeStyle = '#4a4a54';
    ctx.lineWidth = 1;
    for (const x of [x0 + 10, x1 - 10]) {
      ctx.beginPath();
      ctx.moveTo(x, -4);
      ctx.lineTo(x, y + 2);
      ctx.stroke();
    }
    const path = (p: Ctx) => {
      p.moveTo(x0, y);
      p.quadraticCurveTo((x0 + x1) / 2, y + 4, x1, y);
      p.lineTo(x1, y + 28);
      p.quadraticCurveTo((x0 + x1) / 2, y + 32, x0, y + 28);
      p.closePath();
    };
    solid(ctx, path, { x: x0, y, w: x1 - x0, h: 32 }, 'canvas', base, { line: 1, ink: '#5a0a10', formSize: 24 });
    ctx.fillStyle = '#fff0b0';
    ctx.font = `bold ${size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, (x0 + x1) / 2, y + 16);
    ctx.textBaseline = 'alphabetic';
  };
  sign(14, 130, 18, 'CLEARANCE', 15, '#d8262e');
  sign(440, 546, 22, 'SALE!', 19, '#d8262e');
}

/** The shop's floor: glossy tiles running away, the strip lights mirrored in it. */
function floor(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, VP.y, 0, H);
  g.addColorStop(0, '#d8d4cc');
  g.addColorStop(1, '#b8b0a4');
  ctx.fillStyle = g;
  ctx.fillRect(0, VP.y, W, H - VP.y);
  // tile lines running to the vanishing point, and across
  ctx.strokeStyle = rgba('#7a7468', 0.35);
  ctx.lineWidth = 1;
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo(VP.x + i * 6, VP.y);
    ctx.lineTo(VP.x + i * 70, H);
    ctx.stroke();
  }
  for (let j = 1; j < 9; j++) {
    const y = VP.y + (H - VP.y) * (j / 9) ** 1.8;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // every other tile a shade darker
  for (let i = -12; i < 12; i++) {
    for (let j = 0; j < 9; j++) {
      if ((i + j) % 2) continue;
      const y0 = VP.y + (H - VP.y) * (j / 9) ** 1.8;
      const y1 = VP.y + (H - VP.y) * ((j + 1) / 9) ** 1.8;
      const at = (k: number, y: number) => VP.x + k * (6 + (64 * (y - VP.y)) / (H - VP.y));
      ctx.fillStyle = rgba('#8a8070', 0.12);
      ctx.beginPath();
      ctx.moveTo(at(i, y0), y0);
      ctx.lineTo(at(i + 1, y0), y0);
      ctx.lineTo(at(i + 1, y1), y1);
      ctx.lineTo(at(i, y1), y1);
      ctx.closePath();
      ctx.fill();
    }
  }
  // the lights' gloss
  for (const x of [190, 300, 410]) glowFast(ctx, x, VP.y + 40, 60, '#ffffff', 0.18);
}

/** A card: a back (rarity colour, a border, a pizza-slice crest) or, now and then, a face. */
function cardSprite(i: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(CW + 4, CH + 4);
  const b = BACKS[i % BACKS.length];
  const face = i >= BACKS.length;
  x.translate(2, 2);
  x.fillStyle = rgba('#000000', 0.25);
  x.beginPath();
  x.roundRect(1, 1.5, CW, CH, 3);
  x.fill();
  x.fillStyle = face ? '#fbf2e0' : b.base;
  x.beginPath();
  x.roundRect(0, 0, CW, CH, 3);
  x.fill();
  x.strokeStyle = face ? b.base : b.edge;
  x.lineWidth = 2;
  x.beginPath();
  x.roundRect(2, 2, CW - 4, CH - 4, 2);
  x.stroke();
  if (face) {
    // a face: its picture, its name bar, its lines of text
    x.fillStyle = mix(b.base, '#ffffff', 0.35);
    x.fillRect(4, 5, CW - 8, 16);
    x.fillStyle = b.base;
    x.beginPath();
    x.arc(CW / 2, 13, 5, 0, TAU);
    x.fill();
    x.fillStyle = '#4a3a2a';
    x.fillRect(6, 24, CW - 12, 2.4);
    x.fillStyle = rgba('#4a3a2a', 0.5);
    x.fillRect(6, 29, CW - 12, 1.4);
    x.fillRect(6, 32, CW - 16, 1.4);
  } else {
    // a back: a diamond lattice and the crest, a slice of pizza
    x.strokeStyle = rgba('#ffffff', 0.18);
    x.lineWidth = 1;
    for (let k = -CH; k < CW + CH; k += 6) {
      x.beginPath();
      x.moveTo(k, 0);
      x.lineTo(k - CH, CH);
      x.moveTo(k - CH, 0);
      x.lineTo(k, CH);
      x.stroke();
    }
    x.fillStyle = '#ffd890';
    x.beginPath();
    x.moveTo(CW / 2, CH / 2 + 8);
    x.lineTo(CW / 2 - 7, CH / 2 - 6);
    x.quadraticCurveTo(CW / 2, CH / 2 - 10, CW / 2 + 7, CH / 2 - 6);
    x.closePath();
    x.fill();
    x.fillStyle = '#c8402a';
    for (const [px, py] of [[-2, -3], [2, 1], [-1, 3]]) {
      x.beginPath();
      x.arc(CW / 2 + px, CH / 2 + py, 1.4, 0, TAU);
      x.fill();
    }
  }
  // a gloss across it
  const g = x.createLinearGradient(0, 0, CW, CH);
  g.addColorStop(0, rgba('#ffffff', 0.3));
  g.addColorStop(0.4, rgba('#ffffff', 0));
  x.fillStyle = g;
  x.beginPath();
  x.roundRect(0, 0, CW, CH, 3);
  x.fill();
  return c;
}

/** Cards strewn: n of them between y0 and y1 inside the mound's shape, back to front. */
function strew(ctx: Ctx, cards: HTMLCanvasElement[], n: number, seed: number, y0: (x: number) => number, y1: number, x0 = BIN.x - BIN.rx * 0.95, x1 = BIN.x + BIN.rx * 0.95, big = 1): void {
  const list: { x: number; y: number; a: number; i: number; s: number }[] = [];
  for (let k = 0; k < n; k++) {
    const x = lerp(x0, x1, hash(seed + k * 3));
    const top = y0(x);
    if (top > y1) continue;
    list.push({ x, y: lerp(top, y1, hash(seed + k * 3 + 1)), a: (hash(seed + k * 3 + 2) - 0.5) * 2.6, i: Math.floor(hash(seed + k * 7) * 9), s: (0.7 + hash(seed + k * 5) * 0.35) * big });
  }
  list.sort((p, q) => p.y - q.y);
  for (const p of list) {
    const c = cards[p.i % cards.length];
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.a);
    ctx.scale(p.s, p.s * (0.55 + 0.45 * Math.abs(Math.cos(p.a * 0.7))));
    ctx.drawImage(c, -c.width / 2, -c.height / 2);
    ctx.restore();
  }
}

/** The bin's back: its inner wall over the far rim, the heap of cards in it. */
function binBack(ctx: Ctx, cards: HTMLCanvasElement[]): void {
  // its shadow on the floor
  ctx.fillStyle = rgba('#3a3028', 0.55);
  ctx.beginPath();
  ctx.ellipse(BIN.x + 10, BIN.base, BIN.rx * 1.08, 20, 0, 0, TAU);
  ctx.fill();
  // the far rim and the inner wall
  ctx.fillStyle = '#8a1418';
  ctx.beginPath();
  ctx.ellipse(BIN.x, BIN.y, BIN.rx, BIN.ry, 0, Math.PI, TAU);
  ctx.lineTo(BIN.x + BIN.rx, BIN.y + 4);
  ctx.ellipse(BIN.x, BIN.y + 4, BIN.rx, BIN.ry, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#e8343a';
  ctx.beginPath();
  ctx.ellipse(BIN.x, BIN.y, BIN.rx, BIN.ry, 0, Math.PI, TAU);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ff9a90';
  ctx.beginPath();
  ctx.ellipse(BIN.x, BIN.y - 2.5, BIN.rx, BIN.ry, 0, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  // the heap: a deep pile of cards, the top layer last
  strew(ctx, cards, 180, 11, heapTop, BIN.y + 20, BIN.x - BIN.rx * 0.95, BIN.x + BIN.rx * 0.95, 1.2);
}

function world(ctx: Ctx, r: R): void {
  const cards = Array.from({ length: 9 }, (_, i) => cardSprite(i));
  shop(ctx, r);
  floor(ctx);
  banner(ctx);
  binBack(ctx, cards);
  // cards spilled on the floor round its foot
  strew(ctx, cards, 30, 91, () => BIN.base - 4, BIN.base + 18, 60, 500);
}

// ——— the parts ———

const SHOP: FootLight = {
  key: { from: [-0.3, -1], lit: '#fffaf0', shade: '#6a6a8a' },
  wash: '#f8f4ee',
  bounce: { col: '#e06a5a', a: 0.22, h: 0.35 },
  rims: [{ from: [0.8, -0.6], col: '#ffffff', a: 0.45, w: 2 }],
};

interface Parts {
  feet: LitFoot[];
  tuck: LitFoot[];
  cols: HTMLCanvasElement[];
  cards: HTMLCanvasElement[];
  front: HTMLCanvasElement;
  tag: HTMLCanvasElement;
}

/** The bin's front: its red wall with its 50% OFF sticker and a ridge of cards along its rim, laid over the divers. */
function frontSprite(cards: HTMLCanvasElement[]): HTMLCanvasElement {
  const [c, x] = makeCanvas(FRONT.w, FRONT.h);
  x.translate(-FRONT.x, -FRONT.y);
  // the ridge of cards along the near rim, in front of where the feet go in
  strew(x, cards, 110, 51, (px) => heapTop(px) + 14, BIN.y + 26, BIN.x - BIN.rx * 0.95, BIN.x + BIN.rx * 0.95, 1.4);
  // the wall
  const wall = (p: Ctx) => {
    p.ellipse(BIN.x, BIN.y, BIN.rx, BIN.ry, 0, 0, Math.PI);
    p.lineTo(BIN.x - BIN.rx * 0.94, BIN.base);
    p.ellipse(BIN.x, BIN.base, BIN.rx * 0.94, BIN.ry * 0.94, 0, Math.PI, 0, true);
    p.closePath();
  };
  solid(x, wall, { x: BIN.x - BIN.rx, y: BIN.y, w: BIN.rx * 2, h: BIN.base - BIN.y + BIN.ry }, 'plastic', '#d8262e', { line: 1, ink: '#4a0a0e', formSize: 120 });
  // its ribs
  x.strokeStyle = rgba('#7a0a10', 0.35);
  x.lineWidth = 3;
  for (let i = 1; i < 12; i++) {
    const a = Math.PI * (i / 12);
    const xa = BIN.x - Math.cos(a) * BIN.rx;
    const ya = BIN.y + Math.sin(a) * BIN.ry + 10;
    const xb = BIN.x - Math.cos(a) * BIN.rx * 0.94;
    const yb = BIN.base + Math.sin(a) * BIN.ry * 0.94 - 6;
    x.beginPath();
    x.moveTo(xa, ya);
    x.lineTo(xb, yb);
    x.stroke();
  }
  // the near rim, a rolled lip
  x.lineWidth = 9;
  x.strokeStyle = '#e8343a';
  x.beginPath();
  x.ellipse(BIN.x, BIN.y, BIN.rx, BIN.ry, 0, 0, Math.PI);
  x.stroke();
  x.lineWidth = 2.5;
  x.strokeStyle = '#ffb0a8';
  x.beginPath();
  x.ellipse(BIN.x, BIN.y - 3, BIN.rx - 1, BIN.ry, 0, Math.PI * 0.2, Math.PI * 0.8);
  x.stroke();
  // BARGAIN BIN in white across it
  x.fillStyle = '#fff6e8';
  x.font = 'bold 20px sans-serif';
  x.textAlign = 'center';
  x.fillText('BARGAIN BIN', BIN.x - 30, BIN.base - 26);
  // the big sticker, slapped on at a slant
  x.save();
  x.translate(BIN.x + 108, BIN.y + 52);
  x.rotate(-0.2);
  x.fillStyle = '#ffd820';
  x.beginPath();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    const rr = i % 2 ? 26 : 32;
    if (i === 0) x.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  x.closePath();
  x.fill();
  x.strokeStyle = '#b8860a';
  x.lineWidth = 1;
  x.stroke();
  x.fillStyle = '#d8162a';
  x.font = 'bold 17px sans-serif';
  x.textAlign = 'center';
  x.fillText('50%', 0, 2);
  x.font = 'bold 11px sans-serif';
  x.fillText('OFF', 0, 15);
  x.restore();
  return c;
}

/** The price tag on its string. */
function tagSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(44, 70);
  x.strokeStyle = '#e8e0d0';
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(22, 0);
  x.lineTo(22, 22);
  x.stroke();
  const tag = (p: Ctx) => {
    p.moveTo(10, 24);
    p.lineTo(22, 18);
    p.lineTo(34, 24);
    p.lineTo(34, 66);
    p.lineTo(10, 66);
    p.closePath();
  };
  solid(x, tag, { x: 10, y: 18, w: 24, h: 48 }, 'canvas', '#fff4d8', { line: 0.8, ink: '#6a5030', formSize: 20 });
  x.fillStyle = '#6a5030';
  x.beginPath();
  x.arc(22, 25, 2, 0, TAU);
  x.fill();
  x.fillStyle = '#8a8070';
  x.font = 'bold 8px sans-serif';
  x.textAlign = 'center';
  x.fillText('$10', 22, 40);
  x.strokeStyle = '#d8162a';
  x.lineWidth = 1.4;
  x.beginPath();
  x.moveTo(13, 38);
  x.lineTo(31, 34);
  x.stroke();
  x.fillStyle = '#d8162a';
  x.font = 'bold 12px sans-serif';
  x.fillText('$5', 22, 56);
  return c;
}

/** A leg column rounded by the strip lights overhead. */
function roundLeg(c: HTMLCanvasElement): HTMLCanvasElement {
  const x = c.getContext('2d')!;
  const a = c.width * 0.27;
  const b = c.width * 0.73;
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(a, 0, b, 0);
  g.addColorStop(0, rgba('#ffffff', 0.25));
  g.addColorStop(0.2, rgba('#ffffff', 0.05));
  g.addColorStop(0.45, rgba('#000000', 0));
  g.addColorStop(0.8, rgba('#1a1a30', 0.3));
  g.addColorStop(1, rgba('#1a1a30', 0.55));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const feet: LitFoot[] = [];
  const tuck: LitFoot[] = [];
  const cols: HTMLCanvasElement[] = [];
  for (const d of DIVERS) {
    feet.push(legTop(yield* litFootSteps(d.id, pose({ curl: -0.2, wiggle: [-0.3, 0.2, -0.2, 0.25, -0.3] }), d.w, { leg: 40, light: SHOP })));
    yield;
    tuck.push(legTop(yield* litFootSteps(d.id, pose({ curl: 0.75, wiggle: [0.4, 0.3, 0.3, 0.3, 0.4] }), d.w, { leg: 40, light: SHOP })));
    cols.push(roundLeg(legColumn(feet[feet.length - 1], { col: '#1a1a30', a: 0.25 }, 60)));
    yield;
  }
  const cards = Array.from({ length: 9 }, (_, i) => cardSprite(i));
  yield;
  const front = frontSprite(cards);
  yield;
  const tag = tagSprite();
  return (partsC.v = { feet, tuck, cols, cards, front, tag });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** Where a diver is in its cycle (0…1): buried and wriggling, popping up, tucked at the top, diving, splash. */
const UP0 = 0.12;
const TOP = 0.42;
const DIVE = 0.56;
const SPLASH = 0.66;
/** Its sole's depth below the heap: buried deep, or up out of it at the top of its hop (design units of lift). */
function diverAt(t: number, i: number): { lift: number; tilt: number; sx: number; sy: number; tuck: boolean; k: number } {
  const D = DIVERS[i];
  const k = (((t / CYCLE + D.ph) % 1) + 1) % 1;
  const wig = Math.sin(t * w(TAU * 3) + i * 2) * 0.05;
  if (k < UP0) return { lift: 0, tilt: wig, sx: 1, sy: 1, tuck: false, k };
  if (k < TOP) {
    // popping up out of the heap, decelerating to the top
    const u = (k - UP0) / (TOP - UP0);
    const e = 1 - (1 - u) ** 2;
    return { lift: e * 190, tilt: Math.sin(u * Math.PI) * 0.08 * (i % 2 ? 1 : -1), sx: 1 - 0.06 * (1 - u), sy: 1 + 0.1 * (1 - u), tuck: u > 0.6, k };
  }
  if (k < DIVE) {
    // tucked at the top: toes curled, a little squash, hanging
    const u = (k - TOP) / (DIVE - TOP);
    return { lift: 190 + Math.sin(u * Math.PI) * 12, tilt: Math.sin(u * Math.PI) * 0.1 * (i % 2 ? -1 : 1), sx: 1.06, sy: 0.92, tuck: true, k };
  }
  if (k < SPLASH) {
    // the dive: stretched, toes first, straight down into the cards
    const u = (k - DIVE) / (SPLASH - DIVE);
    return { lift: 190 * (1 - u * u), tilt: 0, sx: 0.92, sy: 1.14, tuck: false, k };
  }
  // in: a squash at the splash, then wriggling half buried
  const u = (k - SPLASH) / (1 - SPLASH);
  const sq = u < 0.12 ? Math.sin((u / 0.12) * Math.PI) * 0.14 : 0;
  return { lift: 0, tilt: wig * sat(u * 4), sx: 1 + sq * 0.7, sy: 1 - sq, tuck: false, k };
}

/** A diver's sole: buried below the heap's top. */
const soleOf = (i: number, k: number) => {
  // under: plunged to its ankle just after the splash, working back up to half buried before it pops out
  let d = 0.5;
  if (k >= SPLASH) d = lerp(0.5, 0.98, 1 - (1 - sat((k - SPLASH) / 0.1)) ** 2);
  else if (k < UP0) d = lerp(0.98, 0.5, k / UP0);
  return heapTop(DIVERS[i].x) + DIVERS[i].w * d;
};

function divers(ctx: Ctx, P: Parts, t: number): void {
  for (const [i, D] of DIVERS.entries()) {
    const s = diverAt(t, i);
    const st = { tilt: s.tilt, sx: s.sx, sy: s.sy, lift: s.lift };
    const f = s.tuck ? P.tuck[i] : P.feet[i];
    const y = soleOf(i, s.k);
    drawLegColumn(ctx, f, P.cols[i], st, D.x, y, D.w, y + 40);
    drawLitFoot(ctx, f, st, D.x, y, D.w);
  }
}

/** Cards in the air: a splash flung up where each diver goes in, a few shed as it pops up. */
function flying(ctx: Ctx, P: Parts, t: number): void {
  for (const [i, D] of DIVERS.entries()) {
    const k = (((t / CYCLE + D.ph) % 1) + 1) % 1;
    const top = heapTop(D.x);
    // the splash
    const u = (k - SPLASH) * CYCLE;
    const v = (k - UP0) * CYCLE;
    for (let j = 0; j < 20; j++) {
      const splash = j < 16;
      const age = splash ? u : v - 0.05 * (j - 16);
      if (age < 0 || age > 1.1) continue;
      const a = -Math.PI / 2 + (hash(i * 31 + j) - 0.5) * (splash ? 3 : 1.2);
      const sp = (splash ? 210 : 100) + hash(i * 17 + j) * 140;
      const x = D.x + Math.cos(a) * sp * age;
      const y = top + 6 + Math.sin(a) * sp * age + 300 * age * age;
      if (y > top + 30 && age > 0.3) continue;
      const c = P.cards[(i * 5 + j) % P.cards.length];
      ctx.globalAlpha = 1 - sat((age - 0.65) / 0.3);
      const sc = (splash ? 1.25 : 0.9) + hash(i * 13 + j) * 0.4;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(age * (5 + j) * (j % 2 ? 1 : -1));
      ctx.scale(sc * Math.cos(age * (4 + j * 0.5)), sc);
      ctx.drawImage(c, -c.width / 2, -c.height / 2);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

/** The price tag swinging off the rim on its string. */
function tag(ctx: Ctx, P: Parts, t: number): void {
  const x = BIN.x - BIN.rx * 0.72;
  const y = BIN.y + BIN.ry * 0.7;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * w(TAU)) * 0.25);
  ctx.drawImage(P.tag, -22, 0);
  ctx.restore();
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  divers(ctx, P, t);
  ctx.drawImage(P.front, FRONT.x, FRONT.y);
  flying(ctx, P, t);
  tag(ctx, P, t);
}

export const CLEARANCE_CARD: CardSceneSpec = {
  id: 'clearance',
  frame: 'window',
  motion: 'moving',
  focus: { x: 280, y: 160, r: 120 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff8f0', 0.03, { warm: '#ffb070', cool: '#6a7ab8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.26, '#1a1018', 0.55),
};

registerCardScene(CLEARANCE_CARD, (k) => {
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
