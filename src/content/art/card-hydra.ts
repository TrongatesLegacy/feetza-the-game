// Hydra Peel's card (Epic: a window, always moving): the plasma globe (the Epic gate, HY2). A dark rec room at night:
// a plasma globe as big as a sofa stands on its black base on a round shag rug, its violet-pink filaments writhing out
// from the glowing ball at its heart to the glass. Three feet have come to touch it: Barefoot Bob leaning in from the
// left, Pedicure Patty from the right, Clumsy Clara standing on top of it. When a foot's toes touch the glass every
// filament swings round to that spot and gathers into one fat bright streamer; zap: the foot jumps back, sparks off its
// toes, then leans in again. Bob, then Clara, then Patty; then all three at once, the globe's light splitting three ways
// (the chain: one more target each time). Around it: wood-panelled walls with one blacklight poster glowing, an orange
// beanbag, a lava lamp's blobs rising on a side table, a games controller and a can on the rug.
//
// Far to near: the walls and the poster, the lava lamp's table, the beanbag, the rug; the globe's glass and its base;
// live: the filaments, the heart, the feet and their zaps, the globe's light on the room, the lava lamp's blobs.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowAt, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps, shapedLeg } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { bump, texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('hydra');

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
const INK = '#120a1a';

/** The globe: its centre and radius; the ball at its heart. */
const G = { x: 326, y: 150, r: 108 };
const CORE = 15;
/** The floor line (where the walls meet the floor) and the rug's centre. */
const FLOOR = 196;
const RUG = { x: 326, y: 268, rx: 290, ry: 46 };

interface Toucher {
  id: string;
  /** The sole (standing), width, whether mirrored (the big toe on the globe's side), its lean in. */
  x: number;
  y: number;
  w: number;
  flip: boolean;
  lean: number;
  /** Where its toes meet the glass (touching), and which way it jumps back. */
  cx: number;
  cy: number;
  back: [number, number];
  /** When it's zapped. */
  zaps: number[];
}
const ALL = 5.55;
const FEET: Toucher[] = [
  { id: 'bob', x: 192, y: 222, w: 84, flip: true, lean: -0.08, cx: 226, cy: 206, back: [-36, 46], zaps: [1.1, ALL] },
  { id: 'clara', x: 364, y: 238, w: 66, flip: false, lean: 0, cx: 364, cy: 216, back: [0, 34], zaps: [2.6, ALL] },
  { id: 'patty', x: 462, y: 226, w: 84, flip: false, lean: 0.08, cx: 428, cy: 208, back: [36, 46], zaps: [4.1, ALL] },
];
/** How long a touch draws the filaments in before the zap, and how long the jump back and the lean in again take. */
const DRAW = 0.55;
const AWAY = 0.75;
/** The still: Clara zapped on top, the filament gathered to her toes. */
const STILL_T = ALL - 0.07;

// ——— the still world ———

/** The walls: dark wood panelling (vertical boards, grooves, a sheen), a skirting board, the globe's violet light
 *  pooled on them behind it. */
function walls(ctx: Ctx, r: R): void {
  const box = { x: 0, y: 0, w: W, h: FLOOR };
  surface(ctx, r, box, '#2a1a22', { vary: 0.6, warm: '#5a3020', cool: '#1a1430', mottle: 0.4, strokes: 0.8, strokeAng: Math.PI / 2, strokeLen: 80, seed: 31 });
  texture(ctx, 'wood', (c) => c.rect(0, 0, W, FLOOR), box, { scale: 90, rot: Math.PI / 2, alpha: 0.45, map: 'c' });
  for (let x = 14; x < W; x += 34) {
    ctx.fillStyle = rgba('#0a0610', 0.55);
    ctx.fillRect(x, 0, 2, FLOOR);
    const near = Math.max(0, 1 - Math.abs(x - G.x) / 260);
    ctx.fillStyle = rgba(near > 0.2 ? '#d090ff' : '#8a5a5a', 0.18 + near * 0.3);
    ctx.fillRect(x + 2, 0, 1, FLOOR);
  }
  // the globe's light on the wall behind it
  glowAt(ctx, G.x, G.y, 300, '#a04ae0', 0.45, 0.85);
  // the skirting board
  solid(ctx, (c) => c.rect(0, FLOOR - 12, W, 12), { x: 0, y: FLOOR - 12, w: W, h: 12 }, 'wood', '#3a2420', { line: CARD_LINE * 0.6, ink: INK });
}

/** The one poster: a blacklight print of a peel among stars, glowing on the wall upper left in its frame. */
function poster(ctx: Ctx, r: R): void {
  const x = 34;
  const y = 30;
  const pw = 92;
  const ph = 120;
  groundShadow(ctx, x + pw / 2 + 4, y + ph + 3, pw * 0.5, 4, 0.4, '#05030a');
  ctx.fillStyle = '#0c0818';
  ctx.fillRect(x, y, pw, ph);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 4, y + 4, pw - 8, ph - 8);
  ctx.clip();
  const g = ctx.createRadialGradient(x + pw / 2, y + ph * 0.45, 4, x + pw / 2, y + ph * 0.45, ph * 0.7);
  g.addColorStop(0, '#3a1a6a');
  g.addColorStop(1, '#0a0618');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, pw, ph);
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = rgba(['#5affd8', '#ff5ad8', '#fff27a'][i % 3], 0.8);
    ctx.fillRect(x + r() * pw, y + r() * ph, 1.4, 1.4);
  }
  // rings of fluorescent colour round a pizza peel
  for (const [rr, col] of [[38, '#ff3ad0'], [30, '#3affc8'], [22, '#fff03a']] as const) {
    ctx.strokeStyle = rgba(col, 0.85);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + pw / 2, y + ph * 0.42, rr, 0, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = '#ff9a3a';
  ctx.beginPath();
  ctx.arc(x + pw / 2, y + ph * 0.42, 14, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f0e8c0';
  ctx.fillRect(x + pw / 2 - 3, y + ph * 0.42 + 12, 6, 34);
  ctx.fillStyle = rgba('#3affc8', 0.9);
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FAR OUT', x + pw / 2, y + ph - 12);
  ctx.restore();
  ctx.fillStyle = rgba('#0a0614', 0.3);
  ctx.fillRect(x, y, pw, ph);
  // its glow on the wall
  glowAt(ctx, x + pw / 2, y + ph / 2, 90, '#c03ae0', 0.18);
  ctx.strokeStyle = '#d8c8a8';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x + 1.5, y + 1.5, pw - 3, ph - 3);
}

/** The floor: dark carpet in perspective, the round shag rug (bands of orange, mustard and plum) under the globe. */
function floor(ctx: Ctx, r: R): void {
  const box = { x: 0, y: FLOOR, w: W, h: H - FLOOR };
  surface(ctx, r, box, '#2a1e2a', { vary: 0.5, warm: '#4a2a2a', cool: '#14102a', mottle: 0.5, seed: 9 });
  texture(ctx, 'wool', (c) => c.rect(0, FLOOR, W, H - FLOOR), box, { scale: 40, alpha: 0.5 });
  // the rug: bands from the rim in
  const bands: [number, string][] = [[1, '#c86a2a'], [0.84, '#e8a83a'], [0.7, '#7a2a5a'], [0.55, '#c86a2a'], [0.4, '#e8a83a'], [0.25, '#7a2a5a']];
  for (const [k, col] of bands) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(RUG.x, RUG.y, RUG.rx * k, RUG.ry * k, 0, 0, TAU);
    ctx.fill();
  }
  // shag: a thousand short tufts, lit on top
  const rug = (c: Ctx) => c.ellipse(RUG.x, RUG.y, RUG.rx, RUG.ry, 0, 0, TAU);
  texture(ctx, 'wool', rug, { x: RUG.x - RUG.rx, y: RUG.y - RUG.ry, w: RUG.rx * 2, h: RUG.ry * 2 }, { scale: 26, alpha: 0.7 });
  bump(ctx, 'wool', rug, { x: RUG.x - RUG.rx, y: RUG.y - RUG.ry, w: RUG.rx * 2, h: RUG.ry * 2 }, { scale: 26, alpha: 0.6 });
  ctx.save();
  ctx.beginPath();
  rug(ctx);
  ctx.clip();
  for (let i = 0; i < 900; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r());
    const x = RUG.x + Math.cos(a) * RUG.rx * d;
    const y = RUG.y + Math.sin(a) * RUG.ry * d;
    ctx.strokeStyle = r() < 0.5 ? rgba('#1a0a10', 0.22) : rgba('#ffd8a0', 0.18);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (r() - 0.5) * 2, y - 2 - r() * 2);
    ctx.stroke();
  }
  // the dark towards us and at the rug's far edge (the light comes from the globe)
  const g = ctx.createLinearGradient(0, RUG.y - RUG.ry, 0, H);
  g.addColorStop(0, rgba('#1a0a20', 0.35));
  g.addColorStop(0.5, rgba('#1a0a20', 0));
  g.addColorStop(1, rgba('#0a0410', 0.45));
  ctx.fillStyle = g;
  ctx.fillRect(0, RUG.y - RUG.ry, W, RUG.ry * 2 + 20);
  ctx.restore();
  ctx.strokeStyle = rgba('#1a0a10', 0.6);
  ctx.lineWidth = 2;
  ctx.beginPath();
  rug(ctx);
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  rug(ctx);
  ctx.clip();
  ctx.fillStyle = rgba('#2a0a24', 0.22);
  ctx.fillRect(RUG.x - RUG.rx, RUG.y - RUG.ry, RUG.rx * 2, RUG.ry * 2);
  ctx.restore();
  // the globe's violet pool on the rug
  glowAt(ctx, G.x, RUG.y - 6, 220, '#c060ff', 0.35, 0.22);
}

/** The orange beanbag slumped at the left, lit violet on its right. */
function beanbag(ctx: Ctx): void {
  const x = 168;
  const y = 248;
  groundShadow(ctx, x + 8, y + 26, 74, 12, 0.6, '#05030a');
  const path = (c: Ctx) => {
    c.moveTo(x - 74, y + 22);
    c.bezierCurveTo(x - 86, y + 4, x - 70, y - 20, x - 46, y - 30);
    c.bezierCurveTo(x - 30, y - 56, x - 2, y - 46, x + 10, y - 38);
    c.bezierCurveTo(x + 30, y - 44, x + 64, y - 36, x + 70, y - 6);
    c.bezierCurveTo(x + 76, y + 10, x + 70, y + 20, x + 62, y + 24);
    c.quadraticCurveTo(x - 4, y + 38, x - 74, y + 22);
    c.closePath();
  };
  solid(ctx, path, { x: x - 80, y: y - 52, w: 152, h: 88 }, 'leather', '#d0641e', { line: CARD_LINE, ink: INK });
  ctx.save();
  ctx.beginPath();
  path(ctx);
  ctx.clip();
  // the dent where someone sat, its creases
  // the hollow where Bob stands: a soft shade, its rim catching the light
  ctx.fillStyle = rgba('#5a1a0a', 0.22);
  ctx.beginPath();
  ctx.ellipse(x + 20, y - 30, 30, 10, -0.05, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#ffb070', 0.35);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x + 20, y - 29, 30, 10, -0.05, Math.PI * 0.1, Math.PI * 0.9);
  ctx.stroke();
  ctx.strokeStyle = rgba('#3a1006', 0.5);
  ctx.lineWidth = 1.6;
  for (const [a, b, c2, d] of [[-40, -30, -10, -8], [20, -36, 36, -4], [-30, 6, 10, 18]] as const) {
    ctx.beginPath();
    ctx.moveTo(x + a, y + b);
    ctx.quadraticCurveTo(x + (a + c2) / 2 + 6, y + (b + d) / 2 + 6, x + c2, y + d);
    ctx.stroke();
  }
  // its seams (the panels it's sewn from) and a soft gloss on its shoulder
  ctx.strokeStyle = rgba('#6a2a0a', 0.55);
  ctx.lineWidth = 1.2;
  for (const sx of [-44, -8, 30]) {
    ctx.beginPath();
    ctx.moveTo(x + sx * 0.5, y - 50);
    ctx.quadraticCurveTo(x + sx * 1.2, y - 10, x + sx * 1.4, y + 30);
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#ffd8a0', 0.35);
  ctx.beginPath();
  ctx.ellipse(x - 36, y - 30, 16, 7, -0.5, 0, TAU);
  ctx.fill();
  const g = ctx.createLinearGradient(x - 60, 0, x + 70, 0);
  g.addColorStop(0, rgba('#1a0610', 0.3));
  g.addColorStop(0.7, rgba('#c070ff', 0));
  g.addColorStop(1, rgba('#c070ff', 0.4));
  ctx.fillStyle = g;
  ctx.fillRect(x - 80, y - 60, 160, 100);
  ctx.restore();
}

/** The side table at the right with the lava lamp's body on it (its blobs are live). */
const LAVA = { x: 540, base: 214, h: 74 };
function lavaTable(ctx: Ctx): void {
  const { x, base, h } = LAVA;
  // the table
  groundShadow(ctx, x + 4, 258, 34, 6, 0.6, '#05030a');
  solid(ctx, (c) => c.rect(x - 34, base, 68, 8), { x: x - 34, y: base, w: 68, h: 8 }, 'wood', '#5a3424', { line: CARD_LINE * 0.8, ink: INK });
  for (const lx of [x - 28, x + 24]) solid(ctx, (c) => c.rect(lx, base + 8, 5, 50), { x: lx, y: base + 8, w: 5, h: 50 }, 'wood', '#4a2a1c', { line: CARD_LINE * 0.6, ink: INK });
  // the lamp: a chrome cone foot, the glass bottle tapering up, a chrome cap
  solid(ctx, (c) => {
    c.moveTo(x - 16, base);
    c.lineTo(x - 9, base - 20);
    c.lineTo(x + 9, base - 20);
    c.lineTo(x + 16, base);
    c.closePath();
  }, { x: x - 16, y: base - 20, w: 32, h: 20 }, 'chrome', '#a8a0b8', { line: CARD_LINE * 0.8, ink: INK });
  ctx.fillStyle = '#e83a5a';
  ctx.beginPath();
  ctx.moveTo(x - 9, base - 20);
  ctx.lineTo(x - 5, base - h + 8);
  ctx.lineTo(x + 5, base - h + 8);
  ctx.lineTo(x + 9, base - 20);
  ctx.closePath();
  ctx.fill();
  glowAt(ctx, x, base - 44, 70, '#ff4a6a', 0.45);
  solid(ctx, (c) => {
    c.moveTo(x - 5, base - h + 8);
    c.lineTo(x - 4, base - h);
    c.lineTo(x + 4, base - h);
    c.lineTo(x + 5, base - h + 8);
    c.closePath();
  }, { x: x - 5, y: base - h, w: 10, h: 8 }, 'chrome', '#a8a0b8', { line: CARD_LINE * 0.6, ink: INK });
}

/** A games controller and a fizzy can on the rug, toppled popcorn. */
function rugThings(ctx: Ctx, r: R): void {
  // the controller
  const cx = 0;
  const cy = 0;
  ctx.save();
  ctx.translate(250, 284);
  ctx.scale(1.5, 1.5);
  ctx.rotate(-0.15);
  groundShadow(ctx, cx + 3, cy + 5, 22, 4, 0.6, '#05030a');
  solid(ctx, (c) => {
    c.moveTo(cx - 20, cy - 2);
    c.bezierCurveTo(cx - 24, cy + 8, cx - 12, cy + 10, cx - 8, cy + 3);
    c.lineTo(cx + 8, cy + 3);
    c.bezierCurveTo(cx + 12, cy + 10, cx + 24, cy + 8, cx + 20, cy - 2);
    c.quadraticCurveTo(cx, cy - 10, cx - 20, cy - 2);
    c.closePath();
  }, { x: cx - 24, y: cy - 10, w: 48, h: 20 }, 'plastic', '#3a3a48', { line: CARD_LINE * 0.7, ink: INK });
  for (const [bx, col] of [[8, '#ff3a5a'], [12, '#3aff8a'], [14, '#3a8aff']] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx + bx, cy - 2 + (bx - 11), 1.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // the can, on its side
  const ax = 404;
  const ay = 286;
  groundShadow(ctx, ax, ay + 6, 16, 3, 0.6, '#05030a');
  solid(ctx, (c) => c.rect(ax - 18, ay - 8, 36, 16), { x: ax - 18, y: ay - 8, w: 36, h: 16 }, 'chrome', '#3a8ad8', { line: CARD_LINE * 0.7, ink: INK });
  // popcorn spilt
  for (let i = 0; i < 16; i++) {
    const x = 360 + r() * 40;
    const y = 276 + r() * 18;
    ctx.fillStyle = '#f8ecc8';
    ctx.beginPath();
    ctx.arc(x, y, 2 + r() * 1.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#c89a4a', 0.6);
    ctx.fillRect(x - 0.5, y, 1.2, 1);
  }
}

/** The globe's black base: a stepped plinth with a chrome band, its switch's tiny light. */
function base(ctx: Ctx): void {
  const y0 = G.y + G.r - 12;
  groundShadow(ctx, G.x + 8, y0 + 44, 110, 12, 0.75, '#05030a');
  solid(ctx, (c) => {
    c.moveTo(G.x - 70, y0);
    c.lineTo(G.x + 70, y0);
    c.lineTo(G.x + 92, y0 + 40);
    c.lineTo(G.x - 92, y0 + 40);
    c.closePath();
  }, { x: G.x - 92, y: y0, w: 184, h: 40 }, 'plastic', '#1a1620', { line: CARD_LINE, ink: INK });
  solid(ctx, (c) => c.rect(G.x - 82, y0 + 20, 164, 5), { x: G.x - 82, y: y0 + 20, w: 164, h: 5 }, 'chrome', '#b8b0c8', { line: CARD_LINE * 0.5, ink: INK });
  ctx.fillStyle = '#3aff6a';
  ctx.beginPath();
  ctx.arc(G.x + 60, y0 + 32, 2, 0, TAU);
  ctx.fill();
  glowAt(ctx, G.x + 60, y0 + 32, 8, '#3aff6a', 0.5);
}

/** The glass sphere: the dark gas inside (violet deepening to the rim), the room reflected in it (a window of the
 *  poster's glow upper left, the rug's orange in its lower part), a fresnel rim, a hard highlight. */
function glass(ctx: Ctx): void {
  const { x, y, r } = G;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.clip();
  const g = ctx.createRadialGradient(x, y, 4, x, y, r);
  g.addColorStop(0, '#5a2a8a');
  g.addColorStop(0.5, '#2a1450');
  g.addColorStop(0.92, '#1a0c34');
  g.addColorStop(1, '#4a2a7a');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  // the rug in its lower glass, warm and bent
  const rg = ctx.createLinearGradient(0, y + r * 0.4, 0, y + r);
  rg.addColorStop(0, rgba('#c86a2a', 0));
  rg.addColorStop(1, rgba('#c86a2a', 0.35));
  ctx.fillStyle = rg;
  ctx.fillRect(x - r, y + r * 0.4, r * 2, r * 0.6);
  // the poster's colours caught small and bent in its upper left, the lava lamp's red at its right
  ctx.fillStyle = rgba('#ff5ad8', 0.16);
  ctx.beginPath();
  ctx.ellipse(x - r * 0.62, y - r * 0.28, r * 0.1, r * 0.16, 0.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#ff4a6a', 0.14);
  ctx.beginPath();
  ctx.ellipse(x + r * 0.78, y + r * 0.1, r * 0.05, r * 0.14, -0.3, 0, TAU);
  ctx.fill();
  // the glass's thickness: a darker band inside its edge, a refracted bright ring inside that
  ctx.strokeStyle = rgba('#0a0418', 0.45);
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(x, y, r - 5, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba('#b070ff', 0.25);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r - 11, Math.PI * 0.1, Math.PI * 0.9);
  ctx.stroke();
  ctx.restore();
  // its glow spilling on the wall and rug round it
  glowAt(ctx, x, y + r * 0.85, r * 1.3, '#b060ff', 0.2, 0.35);
}

/** The glass's front: its fresnel rim and the window highlights (drawn over the filaments). */
function glassFront(ctx: Ctx): void {
  const { x, y, r } = G;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#d8a8ff', 0.35);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, r - 3, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.25);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r - 1, Math.PI * 1.05, Math.PI * 1.6);
  ctx.stroke();
  // the room's light caught in it: a soft window upper left, a hard glint
  ctx.fillStyle = rgba('#ffffff', 0.12);
  ctx.beginPath();
  ctx.ellipse(x - r * 0.45, y - r * 0.5, r * 0.28, r * 0.14, -0.6, 0, TAU);
  ctx.fill();
  // a bright rim along the edge facing the room's light, the curve of the glass catching it
  ctx.strokeStyle = rgba('#ffe8ff', 0.4);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r - 6, Math.PI * 1.1, Math.PI * 1.45);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffd0ff', 0.2);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r - 7, Math.PI * 0.15, Math.PI * 0.4);
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.55);
  ctx.beginPath();
  ctx.ellipse(x - r * 0.52, y - r * 0.56, r * 0.08, r * 0.035, -0.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#ff9ae8', 0.1);
  ctx.beginPath();
  ctx.ellipse(x + r * 0.55, y + r * 0.4, r * 0.18, r * 0.07, 0.8, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.lineWidth = CARD_LINE;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
}

/** The pouffe Patty stands on: a round mustard leather footstool, buttoned, lit violet on its left. */
function pouffe(ctx: Ctx): void {
  const x = 466;
  const top = 226;
  const bot = 266;
  const rx = 46;
  groundShadow(ctx, x + 6, bot + 2, rx * 1.15, 9, 0.65, '#05030a');
  const side = (c: Ctx) => {
    c.moveTo(x - rx, top);
    c.bezierCurveTo(x - rx - 9, top + 12, x - rx - 6, bot - 8, x - rx + 6, bot);
    c.ellipse(x, bot, rx - 6, 9, 0, Math.PI, 0, true);
    c.bezierCurveTo(x + rx + 6, bot - 8, x + rx + 9, top + 12, x + rx, top);
    c.closePath();
  };
  solid(ctx, side, { x: x - rx, y: top, w: rx * 2, h: bot - top + 9 }, 'leather', '#c8902a', { line: CARD_LINE, ink: INK });
  // its piping and pleats
  ctx.strokeStyle = rgba('#5a3a0a', 0.5);
  ctx.lineWidth = 1.4;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * 13, top + 6);
    ctx.quadraticCurveTo(x + i * 15.5, (top + bot) / 2, x + i * 13, bot + 4);
    ctx.stroke();
  }
  solid(ctx, (c) => c.ellipse(x, top, rx, 11, 0, 0, TAU), { x: x - rx, y: top - 11, w: rx * 2, h: 22 }, 'leather', '#e0a83a', { line: CARD_LINE, ink: INK });
  // tufts: buttons in a ring, the leather puckered round each, a gloss on the near rim
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const bx = x + Math.cos(a) * rx * 0.55;
    const by = top + Math.sin(a) * 6;
    ctx.fillStyle = rgba('#6a4210', 0.5);
    ctx.beginPath();
    ctx.ellipse(bx, by, 5, 2, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#5a3208';
    ctx.beginPath();
    ctx.arc(bx, by, 1.6, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = rgba('#fff0c0', 0.45);
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.3, top + 5, rx * 0.45, 2.2, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#fff0c0', 0.3);
  ctx.fillRect(x - rx + 6, top + 12, 5, bot - top - 14);
  const g = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
  g.addColorStop(0, rgba('#c070ff', 0.35));
  g.addColorStop(0.5, rgba('#c070ff', 0));
  g.addColorStop(1, rgba('#0a0410', 0.3));
  ctx.fillStyle = g;
  ctx.fillRect(x - rx, top - 11, rx * 2, bot - top + 20);
}

function world(ctx: Ctx, r: R): void {
  walls(ctx, r);
  poster(ctx, r);
  floor(ctx, r);
  lavaTable(ctx);
  rugThings(ctx, r);
  base(ctx);
  glass(ctx);
  beanbag(ctx);
  pouffe(ctx);
}

// ——— the live parts ———

/** Foot i's touch at t: how far it's leaning in (0 … 1 touching), whether the filaments are gathered to it (0…1), the
 *  zap's flash, and the jump back (0…1). */
function touchAt(f: Toucher, t: number): { pull: number; flash: number; away: number; lean: number } {
  let pull = 0;
  let flash = 0;
  let away = 0;
  for (const z of f.zaps) {
    const k = t - z;
    // reaching in and the filaments gathering
    if (k > -DRAW && k < 0) pull = Math.max(pull, sstep(-DRAW, -0.05, k));
    if (k >= 0 && k < 0.18) {
      flash = Math.max(flash, 1 - k / 0.18);
      pull = Math.max(pull, 1 - k / 0.18);
    }
    if (k >= 0 && k < AWAY + 0.6) away = Math.max(away, k < 0.18 ? sstep(0, 0.18, k) : 1 - sstep(0.3, AWAY + 0.6, k));
  }
  // between zaps it rests against the glass, leaning in
  const lean = 1 - away;
  return { pull, flash, away, lean };
}

/** A filament from the heart out to a point on (or just inside) the glass: a wandering, forking streamer of plasma,
 *  its glow, body and white core. */
function filament(ctx: Ctx, tx: number, ty: number, t: number, seed: number, fat: number): void {
  const n = 12;
  const pts: [number, number][] = [];
  const dx = tx - G.x;
  const dy = ty - G.y;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const wob = Math.sin(u * 7 + t * w(9) + seed * 3.1) * 8 + Math.sin(u * 15 - t * w(17) + seed) * 4;
    const env = Math.sin(u * Math.PI) * (1 - fat * 0.5);
    pts.push([G.x + dx * (CORE / len + u * (1 - CORE / len)) + nx * wob * env, G.y + dy * (CORE / len + u * (1 - CORE / len)) + ny * wob * env]);
  }
  const stroke = (lw: number, col: string, a: number) => {
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  };
  stroke(9 + fat * 10, '#c03aff', 0.16 + fat * 0.14);
  stroke(3.2 + fat * 4, '#ff6ad8', 0.55 + fat * 0.2);
  stroke(1.1 + fat * 1.6, '#fff0ff', 0.85);
  // its forks near the glass: two short branches splaying, and a bloom where it meets it
  for (let b = 0; b < 2; b++) {
    const i0 = n - 3 - b * 2;
    const [px, py] = pts[i0];
    const ang = Math.atan2(dy, dx) + (b ? 0.5 : -0.5) + Math.sin(t * w(11) + seed + b) * 0.25;
    const bl = len * (0.16 + hash(seed + b) * 0.1);
    ctx.strokeStyle = rgba('#ff8ae8', 0.45);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + Math.cos(ang) * bl * 0.6 + nx * 4, py + Math.sin(ang) * bl * 0.6 + ny * 4, px + Math.cos(ang) * bl, py + Math.sin(ang) * bl);
    ctx.stroke();
  }
  glowFast(ctx, tx, ty, 10 + fat * 14, '#ff8af0', 0.5 + fat * 0.4);
}

/** Where ambient filament i ends at t: a slowly wandering point on the glass. */
function wander(i: number, t: number): [number, number] {
  const a = (i / 9) * TAU + Math.sin(t * w(0.9) + i * 1.7) * 0.7 + Math.sin(t * w(2.7) + i) * 0.25;
  const rr = G.r * (0.9 + 0.06 * Math.sin(t * w(3.6) + i * 2.3));
  return [G.x + Math.cos(a) * rr, G.y + Math.sin(a) * rr];
}

/** The plasma: the ambient streamers (those near a touch swing round to it and gather), the gathered streamer to each
 *  touching foot, the heart. */
function plasma(ctx: Ctx, t: number): void {
  const tc = FEET.map((f) => ({ f, s: touchAt(f, t) }));
  ctx.save();
  ctx.beginPath();
  ctx.arc(G.x, G.y, G.r - 2, 0, TAU);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  // the gas's glow
  glowFast(ctx, G.x, G.y, G.r * 0.95, '#8a3ae0', 0.35 + 0.05 * Math.sin(t * w(5)));
  const pulled = tc.reduce((m, c) => Math.max(m, c.s.pull), 0);
  for (let i = 0; i < 9; i++) {
    let [ex, ey] = wander(i, t);
    // swing towards the nearest touching foot's point
    let best: (typeof tc)[number] | null = null;
    let bd = 1e9;
    for (const c of tc) {
      if (c.s.pull <= 0) continue;
      const d = Math.hypot(ex - c.f.cx, ey - c.f.cy);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    if (best) {
      const k = best.s.pull * 0.85;
      ex = lerp(ex, best.f.cx, k);
      ey = lerp(ey, best.f.cy, k);
    }
    filament(ctx, ex, ey, t, i, 0);
  }
  // the gathered streamer to each touching foot (fat, white-hot at the zap)
  for (const c of tc) if (c.s.pull > 0.05) filament(ctx, c.f.cx, c.f.cy, t, 20 + c.f.x, c.s.pull * (0.6 + c.s.flash * 0.4));
  // the heart: a glowing ball, brighter as the light gathers
  glowFast(ctx, G.x, G.y, CORE * 3.2, '#ff7ae8', 0.55 + pulled * 0.3);
  ctx.restore();
  const cg = ctx.createRadialGradient(G.x - 4, G.y - 5, 1, G.x, G.y, CORE);
  cg.addColorStop(0, '#ffffff');
  cg.addColorStop(0.4, '#ffc8f8');
  cg.addColorStop(1, '#a050d0');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(G.x, G.y, CORE, 0, TAU);
  ctx.fill();
}

const VIOLET = (flip: boolean): FootLight => ({
  key: { from: flip ? [1, -0.3] : [-1, -0.3], lit: '#fff0ff', shade: '#4a3060' },
  wash: '#f4ecf8',
  bounce: { col: '#e8903a', a: 0.25 },
  rims: [{ from: flip ? [0.9, -0.4] : [-0.9, -0.4], col: '#f0c0ff', a: 1, w: 5 }, { from: flip ? [0.6, 0.8] : [-0.6, 0.8], col: '#e080ff', a: 0.7, w: 3 }],
});
const TOP: FootLight = {
  key: { from: [0, 1], lit: '#fff0e8', shade: '#8a5a8a' },
  wash: '#fff4ee',
  bounce: { col: '#d070ff', a: 0.5, h: 0.4 },
  rims: [{ from: [-0.7, -0.6], col: '#ffc8f0', a: 1, w: 4 }, { from: [0.7, -0.6], col: '#ffc8f0', a: 1, w: 4 }],
};

interface Parts {
  feet: { rest: LitFoot; zap: LitFoot; col: HTMLCanvasElement }[];
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const feet: Parts['feet'] = [];
  for (const f of FEET) {
    const light = f.id === 'clara' ? TOP : VIOLET(f.flip);
    const rest = legTop(yield* litFootSteps(f.id, pose({ curl: -0.25, wiggle: [0.2, -0.1, 0.1, -0.1, 0.15] }), f.w, { leg: 120, light, flip: f.flip }));
    yield;
    const zap = legTop(yield* litFootSteps(f.id, STANCES.struck.pose, f.w, { leg: 120, light, flip: f.flip }));
    yield;
    // Clara's leg, seen through the glass, a round column lit violet by the plasma on its left with a pink rim and a
    // calf (not a post); the two in front keep their dark columns, silhouettes against the room
    const col =
      f.id === 'clara'
        ? shapedLeg(rest, 260, { key: -1, lit: '#ffd0ff', litA: 0.35, shade: '#24103a', shadeA: 0.7, rim: { col: '#ff9af0', a: 0.85 }, dark: { col: '#3a1a5a', a: 0.3 }, calf: 0.2 })
        : legColumn(rest, { col: '#080410', a: 0.82 });
    feet.push({ rest, zap, col });
  }
  return (partsC.v = { feet });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The feet: leaning in to the glass, jumping back when zapped (sparks off their toes), leaning in again. */
function feet(ctx: Ctx, P: Parts, t: number, behind: boolean): void {
  for (const [i, f] of FEET.entries()) {
    if ((f.id === 'clara') !== behind) continue;
    const s = touchAt(f, t);
    const p = P.feet[i];
    const lf = s.away > 0.2 ? p.zap : p.rest;
    const jx = f.back[0] * s.away;
    const lift = f.back[1] * s.away + Math.sin(t * w(2) + i) * 1.5;
    const st = { tilt: f.lean * s.lean - (f.lean || 0.08) * s.away * 1.2 + (f.flip ? 0 : 0), sx: 1 + s.flash * 0.05, sy: 1 - s.flash * 0.04, lift: (lift * 220) / f.w };
    groundShadow(ctx, f.x + jx + 4, f.y + 2, f.w * 0.42 * (1 - lift / 120), 5, 0.6 * (1 - lift / 100), '#05030a');
    drawLegColumn(ctx, p.rest, p.col, st, f.x + jx, f.y, f.w, 260);
    drawLitFoot(ctx, lf, st, f.x + jx, f.y, f.w);
    // the globe's light on the side towards it, stronger as it gathers to it
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, f.cx + jx * 0.6, f.cy - lift * 0.6, f.w * 0.5, '#d070ff', 0.25 + s.pull * 0.35 + s.flash * 0.4);
    // where the toes press the glass: a little bright patch on it, breathing
    if (s.away < 0.3) glowFast(ctx, f.cx, f.cy, 9, '#ffd8ff', (0.45 + 0.15 * Math.sin(t * w(6) + i)) * (1 - s.away / 0.3));
    ctx.restore();
    if (s.flash > 0) zapFx(ctx, f.cx + jx * 0.4, f.cy - lift * 0.4, s.flash, i);
  }
}

/** The zap: a white flash at the toes, sparks thrown off in a burst, a crackle of tiny forks. */
function zapFx(ctx: Ctx, x: number, y: number, k: number, seed: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x, y, 22, '#ffffff', 0.6 * k);
  glowFast(ctx, x, y, 54, '#e070ff', 0.4 * k);
  ctx.strokeStyle = rgba('#ffe8ff', 0.95 * k);
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (let j = 0; j < 12; j++) {
    const a = hash(seed * 31 + j) * TAU;
    const l0 = 8 + (1 - k) * 30;
    const l1 = l0 + 10 + hash(seed * 7 + j) * 22;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * l0, y + Math.sin(a) * l0);
    ctx.lineTo(x + Math.cos(a) * l1, y + Math.sin(a) * l1);
    ctx.stroke();
  }
  // a little forked crackle
  ctx.strokeStyle = rgba('#ffb0ff', 0.9 * k);
  ctx.lineWidth = 1.2;
  for (let j = 0; j < 3; j++) {
    let px = x;
    let py = y;
    ctx.beginPath();
    ctx.moveTo(px, py);
    const a = hash(seed + j * 5) * TAU;
    for (let s = 0; s < 4; s++) {
      px += Math.cos(a + (hash(seed + j + s) - 0.5) * 1.6) * 9;
      py += Math.sin(a + (hash(seed + j + s) - 0.5) * 1.6) * 9;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** The globe's light on the room breathing with the plasma (and flaring at each zap), the lava lamp's blobs rising. */
function room(ctx: Ctx, t: number): void {
  const flash = FEET.reduce((m, f) => Math.max(m, touchAt(f, t).flash), 0);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, G.x, RUG.y - 4, 230, '#b050ff', 0.1 + 0.04 * Math.sin(t * w(5)) + flash * 0.25);
  glowFast(ctx, G.x, G.y, 330, '#9040e0', 0.05 + flash * 0.18);
  ctx.restore();
  // the lava lamp's blobs: wax rising, stretching, sinking (inside its bottle)
  const { x, base, h } = LAVA;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 9, base - 20);
  ctx.lineTo(x - 5, base - h + 8);
  ctx.lineTo(x + 5, base - h + 8);
  ctx.lineTo(x + 9, base - 20);
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < 4; i++) {
    const ph = ((t / LOOP) * (i % 2 ? 1 : 2) + i * 0.27) % 1;
    const yy = base - 22 - Math.sin(ph * Math.PI) * (h - 34);
    const rr = 3.5 + hash(i) * 2.5;
    ctx.fillStyle = '#ffd23a';
    ctx.beginPath();
    ctx.ellipse(x + Math.sin(ph * TAU + i) * 2, yy, rr, rr * (1.1 + 0.4 * Math.cos(ph * TAU)), 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  room(ctx, t);
  feet(ctx, P, t, true);
  // the glass between us and the foot behind it
  ctx.save();
  ctx.beginPath();
  ctx.arc(G.x, G.y, G.r - 1, 0, TAU);
  ctx.clip();
  ctx.fillStyle = rgba('#3a1a6a', 0.12);
  ctx.fillRect(G.x - G.r, G.y - G.r, G.r * 2, G.r * 2);
  ctx.restore();
  plasma(ctx, t);
  glassFront(ctx);
  feet(ctx, P, t, false);
}

export const HYDRA_CARD: CardSceneSpec = {
  id: 'hydra',
  frame: 'window',
  motion: 'moving',
  focus: { x: 326, y: 150, r: 118 },
  budget: 2.25 * 1048576,
  textures: ['wood', 'wool', 'leather'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#f0e8ff', 0.03, { warm: '#ffa060', cool: '#5a3ad8', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.45, '#06030e', 0.5),
};

registerCardScene(HYDRA_CARD, (k) => {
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

