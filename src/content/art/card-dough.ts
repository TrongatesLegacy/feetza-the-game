// Emergency Dough's card (Rare: a still and one idle beat; the Rare gate, ED1, Clear!). Straight down on an ambulance
// stretcher in the bay at night: on it, on a steel tray, a pizza down to its last slice, crumbs where the rest were.
// Two little pizza peels on coiled leads are the defibrillator's paddles, either side of it, the machine's screen
// flatlining at the foot of the stretcher; the ambulance's open back throws red over one corner, the bay's cold lamps
// over the rest. Every few seconds the paddles whine, CLEAR: a white flash, three slices ease back in and the screen
// blips.
//
// Lit with the kit's lighting pass (keyLight): one cold blue-white key, the bay's lamp overhead and a little left, its
// hot spot on the pizza; every form lit on its side towards it with a crisp edge of shade, a red rim from the
// ambulance's lamps at the top right on the edges turned to them, and a firm shadow under each thing thrown away from
// the lamp. No feet (the paramedics' sneakers were filler, removed in the Rare fix run, 2026-12-22).
//
// Far to near: the bay's wet tarmac, the ambulance's corner, the stretcher, the board, the pizza and its last slice,
// the machine (painted once); the paddles (a sprite that presses down) and the three slices (a sprite that eases in).
// Live: the beat (the charge, the flash, the blips).

import { CARD_LINE, type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Box, type PathFn, type R, glowFast, innerEdge, lightPool, solid, within } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { RARE_BUDGET, type RareAmbient, bump, flash, rareLive, rise, spring } from '../../art/scene/rare';
import { type Ctx, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The stretcher: its middle, half length, half width and angle. */
const BED = { x: 276, y: 166, hl: 300, hw: 92, a: -0.08 };
/** The pizza on its board. */
const PIE = { x: 268, y: 164, r: 92 };
/** Where the last slice is (its middle angle); the other three are the ones that come back. */
const LAST = 2.25;
/** The paddles: where each presses (card units) and the angle its handle runs off at. */
const PADS = [
  { x: 206, y: 100, a: Math.PI * 1.12 },
  { x: 344, y: 178, a: Math.PI * 0.06 },
];
/** The defibrillator at the stretcher's foot (its screen). */
const SCREEN = { x: 392, y: 52, w: 66, h: 44 };

/** The one light: the bay's lamp overhead, a little left of the pizza, cold blue-white. */
const L = keyLight({ x: 236, y: -30, col: '#d6eaff', reach: 340, dark: '#05081a', fill: '#2e3e74', rimCol: '#f2f8ff', hot: '#ffffff' });
/** The ambulance's red lamps at the top right: a rim on the edges turned to them. */
const RED = { x: W + 30, y: 60, col: '#ff2a40', a: 0.36, reach: 300, rim: 1, rimW: 3 };
/** A form lit by the key (its own rim) with the red rim from the ambulance. */
const lit = (ctx: Ctx, box: Box, paint: (c: Ctx) => void, a = 1, red = 1): void =>
  L.lit(ctx, box, paint, { a, rim: 0.95, rimW: 3, shadeK: 0.8, also: [{ ...RED, a: RED.a * red, rim: RED.rim * red }] });
/** A form's shadow on what's under it, thrown away from the lamp (down and to the right). */
const shadow = (ctx: Ctx, path: PathFn, at: [number, number], dist = 9, soft = 7, a = 0.75): void => L.cast(ctx, path, at, dist, soft, a);

// ——— the bay ———

function bay(ctx: Ctx, r: R): void {
  // wet tarmac under the bay's lamp: dark, speckled, sheened
  surface(ctx, r, { x: 0, y: 0, w: W, h: H }, '#262a38', { vary: 0.6, cells: 5, warm: '#40424e', cool: '#10121c', grain: 0.7, grainKind: 'speckle', seed: 71 });
  // the bay's yellow hatching, worn and wet
  ctx.save();
  ctx.strokeStyle = rgba('#b8a050', 0.3);
  ctx.lineWidth = 12;
  for (let k = 0; k < 10; k++) {
    const x = -200 + k * 80;
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + 260, 0);
    ctx.stroke();
  }
  ctx.restore();
  // a puddle at the bottom left with the lamp in it
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(70, 276, 80, 22, -0.1, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = rgba('#070910', 0.6);
  ctx.fillRect(0, 240, 170, 60);
  lightPool(ctx, 86, 270, 46, 10, '#e0f0ff', 0.55, 'screen');
  ctx.restore();
  // the world falls away from the lamp, then the ambulance's red over its corner of the tarmac
  L.surround(ctx, 0.85);
  // the ambulance's red lamps just off the right edge, washing that side of the bay
  lightPool(ctx, W + 30, 60, 260, 170, '#ff2a3a', 0.34, 'screen');
}

// ——— the stretcher ———

function bedPath(p: Path2D | CanvasPath, grow = 0): void {
  p.roundRect(-BED.hl - grow, -BED.hw - grow, (BED.hl + grow) * 2, (BED.hw + grow) * 2, 26 + grow);
}
/** The stretcher's outline in card units (for its shadow). */
const bedOutline: PathFn = (p) => {
  const c = Math.cos(BED.a);
  const s = Math.sin(BED.a);
  const pts: [number, number][] = [[-BED.hl - 10, -BED.hw - 10], [BED.hl + 10, -BED.hw - 10], [BED.hl + 10, BED.hw + 10], [-BED.hl - 10, BED.hw + 10]];
  pts.forEach(([x, y], i) => (i ? p.lineTo(BED.x + x * c - y * s, BED.y + x * s + y * c) : p.moveTo(BED.x + x * c - y * s, BED.y + x * s + y * c)));
  p.closePath();
};

function stretcher(ctx: Ctx, r: R): void {
  ctx.save();
  ctx.translate(BED.x, BED.y);
  ctx.rotate(BED.a);
  // the frame's rails
  solid(ctx, (p) => bedPath(p, 10), { x: -BED.hl - 10, y: -BED.hw - 10, w: (BED.hl + 10) * 2, h: (BED.hw + 10) * 2 }, 'chrome', '#b8c0cc', { line: CARD_LINE });
  // the mattress: navy vinyl, quilted
  solid(ctx, (p) => bedPath(p), { x: -BED.hl, y: -BED.hw, w: BED.hl * 2, h: BED.hw * 2 }, 'rubber', '#24407a', { line: CARD_LINE * 0.9 });
  within(ctx, (p) => bedPath(p), () => {
    ctx.strokeStyle = rgba('#0e1e40', 0.6);
    ctx.lineWidth = 2;
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 76, -BED.hw);
      ctx.lineTo(k * 76, BED.hw);
      ctx.stroke();
    }
    // the sheet: pale cotton, creased, over the middle
    const sheet = (p: Path2D | CanvasPath) => p.roundRect(-BED.hl + 70, -BED.hw + 8, BED.hl * 1.6, BED.hw * 2 - 16, 10);
    solid(ctx, sheet, { x: -BED.hl + 70, y: -BED.hw + 8, w: BED.hl * 1.6, h: BED.hw * 2 - 16 }, 'canvas', '#e6eefa', { line: 1.4, texA: 0.25 });
    within(ctx, sheet, () => {
      // creases: a shaded fold with a lit lip
      for (let k = 0; k < 9; k++) {
        const x = -BED.hl + 90 + r() * BED.hl * 1.5;
        const bx = (r() - 0.5) * 40;
        const ex = (r() - 0.5) * 30;
        const ey = -BED.hw + 30 + r() * 40;
        ctx.strokeStyle = rgba('#5a6a8a', 0.4);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x, -BED.hw + 10);
        ctx.quadraticCurveTo(x + bx, 0, x + ex, ey);
        ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', 0.35);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - 2, -BED.hw + 10);
        ctx.quadraticCurveTo(x + bx - 2, 0, x + ex - 2, ey);
        ctx.stroke();
      }
    });
  });
  // a pillow at its head, dented
  solid(ctx, (p) => p.roundRect(-BED.hl + 12, -BED.hw + 14, 66, BED.hw * 2 - 28, 22), { x: -BED.hl + 12, y: -BED.hw + 14, w: 66, h: BED.hw * 2 - 28 }, 'plush', '#f4f6fa', { line: CARD_LINE * 0.8 });
  // the straps across it: orange webbing with buckles
  for (const sx of [-130, 196]) {
    solid(ctx, (p) => p.rect(sx, -BED.hw - 12, 22, BED.hw * 2 + 24), { x: sx, y: -BED.hw - 12, w: 22, h: BED.hw * 2 + 24 }, 'canvas', '#f07a20', { line: 1.6 });
    solid(ctx, (p) => p.roundRect(sx - 3, -10, 28, 20, 3), { x: sx - 3, y: -10, w: 28, h: 20 }, 'chrome', '#c8ccd4', { line: 1.4 });
  }
  ctx.restore();
}

// ——— the pizza ———

/** A slice of the pizza from above: the wedge from `a0` to `a1` at the pizza's middle, sauce, cheese browned in
 *  blisters, cupped pepperoni, basil, the crust's puffed rim browned and charred in spots. */
function wedge(ctx: Ctx, r: R, a0: number, a1: number, shrink = 1.5): void {
  const { x, y, r: R0 } = PIE;
  const m = (a0 + a1) / 2;
  const ox = Math.cos(m) * shrink + x;
  const oy = Math.sin(m) * shrink + y;
  const path = (p: Path2D | CanvasPath) => {
    p.moveTo(ox, oy);
    p.arc(ox, oy, R0, a0, a1);
    p.closePath();
  };
  const at = (a: number, d: number): [number, number] => [ox + Math.cos(a) * d, oy + Math.sin(a) * d];
  solid(ctx, path, { x: x - R0, y: y - R0, w: R0 * 2, h: R0 * 2 }, 'skin', '#e8b064', { line: CARD_LINE * 0.8 });
  within(ctx, path, () => {
    // the sauce, deep red, darker where it's thick
    ctx.fillStyle = '#c4301a';
    ctx.beginPath();
    ctx.arc(ox, oy, R0 * 0.84, 0, Math.PI * 2);
    ctx.fill();
    for (let k = 0; k < 6; k++) {
      const [px, py] = at(a0 + r() * (a1 - a0), R0 * (0.2 + r() * 0.6));
      ctx.fillStyle = rgba('#8a1a0c', 0.35);
      ctx.beginPath();
      ctx.ellipse(px, py, 5 + r() * 5, 3 + r() * 3, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // the cheese: melted pools run together, browned blisters on them, oil beading
    for (let k = 0; k < 9; k++) {
      const [px, py] = at(a0 + r() * (a1 - a0), R0 * (0.12 + r() * 0.62));
      ctx.fillStyle = mix('#fff0b8', '#f6d070', r());
      ctx.beginPath();
      ctx.ellipse(px, py, 10 + r() * 6, 8 + r() * 5, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let k = 0; k < 10; k++) {
      const [px, py] = at(a0 + r() * (a1 - a0), R0 * (0.15 + r() * 0.62));
      ctx.fillStyle = rgba(mix('#c87a2a', '#9a5018', r()), 0.75);
      ctx.beginPath();
      ctx.ellipse(px, py, 1.6 + r() * 2.4, 1.2 + r() * 1.8, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // pepperoni: cupped, a dark rim, a bead of oil in the cup
    for (let k = 0; k < 2; k++) {
      const [px, py] = at(a0 + (0.3 + k * 0.4) * (a1 - a0), R0 * (0.36 + k * 0.24));
      ctx.fillStyle = '#5a0e08';
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a82418';
      ctx.beginPath();
      ctx.arc(px + 0.6, py + 0.6, 6.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba('#d8502e', 0.7);
      ctx.beginPath();
      ctx.arc(px + 1.4, py + 1.4, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba('#fff4d0', 0.85);
      ctx.beginPath();
      ctx.arc(px - 2.6, py - 2.8, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // basil, folded along its vein
    const [bx, by] = at(m + 0.12, R0 * 0.55);
    ctx.fillStyle = '#2a7a30';
    ctx.beginPath();
    ctx.ellipse(bx, by, 7, 3.4, m + 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba('#a8e070', 0.7);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(bx - Math.cos(m + 0.6) * 6, by - Math.sin(m + 0.6) * 6);
    ctx.lineTo(bx + Math.cos(m + 0.6) * 6, by + Math.sin(m + 0.6) * 6);
    ctx.stroke();
  });
  // the crust's rim: puffed and browned, darker underneath its crown, charred spots, a pale floury edge
  ctx.lineCap = 'butt';
  for (const [w, col, rr] of [[12, '#9a5a24', R0 - 6], [8, '#cc8a40', R0 - 6.6], [3, '#f2c27a', R0 - 8]] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(ox, oy, rr, a0 + 0.02, a1 - 0.02);
    ctx.stroke();
  }
  for (let k = 0; k < 14; k++) {
    const [px, py] = at(a0 + 0.04 + r() * (a1 - a0 - 0.08), R0 - 6 + (r() - 0.5) * 7);
    ctx.fillStyle = rgba(r() < 0.35 ? '#2a1208' : '#7a3a12', 0.7);
    ctx.beginPath();
    ctx.ellipse(px, py, 1.2 + r() * 2, 1 + r() * 1.4, r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // the slice's form: its far edges turned into shade, a bright lip on the edges towards the lamp
  const [tx, ty] = L.towards(ox, oy);
  innerEdge(ctx, path, rgba('#3a0c02', 0.55), 2.4, tx * 5, ty * 5);
  innerEdge(ctx, path, rgba('#fff4dc', 0.75), 0.8, -tx * 1.8, -ty * 1.8);
  ctx.strokeStyle = rgba('#2a1208', 0.9);
  ctx.lineWidth = CARD_LINE * 0.9;
  ctx.beginPath();
  path(ctx);
  ctx.stroke();
}

/** The board's round and its handle. */
const boardPath: PathFn = (p) => p.arc(PIE.x, PIE.y, PIE.r + 12, 0, Math.PI * 2);

/** The wooden board on the sheet, crumbs and a smear of sauce where three slices were. */
function board(ctx: Ctx, r: R): void {
  const { x, y, r: R0 } = PIE;
  // a round walnut pizza board (darker than the pizza, so the slice stands off it)
  solid(ctx, (p) => p.arc(x, y, R0 + 12, 0, Math.PI * 2), { x: x - R0 - 12, y: y - R0 - 12, w: R0 * 2 + 24, h: R0 * 2 + 24 }, 'wood', '#84502a', { line: CARD_LINE });
  within(ctx, (p) => p.arc(x, y, R0 + 12, 0, Math.PI * 2), () => {
    // its grain, running across
    for (let k = 0; k < 22; k++) {
      const yy = y - R0 - 12 + k * 8.6 + (r() - 0.5) * 3;
      ctx.strokeStyle = rgba(k % 3 ? '#4a2810' : '#a8703c', 0.35);
      ctx.lineWidth = 1 + r();
      ctx.beginPath();
      ctx.moveTo(x - R0 - 14, yy);
      ctx.bezierCurveTo(x - 30, yy + (r() - 0.5) * 8, x + 30, yy + (r() - 0.5) * 8, x + R0 + 14, yy + (r() - 0.5) * 4);
      ctx.stroke();
    }
  });
  // knife scratches across it, pale in the wood
  ctx.strokeStyle = rgba('#d8a870', 0.3);
  ctx.lineWidth = 0.6;
  for (let k = 0; k < 16; k++) {
    const a = r() * Math.PI * 2;
    const d = r() * R0 * 0.9;
    const sx = x + Math.cos(a) * d;
    const sy = y + Math.sin(a) * d;
    const ang = r() * Math.PI;
    const len = 10 + r() * 22;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    ctx.stroke();
  }
  // its edge: a dark, worn rim, lit along the side towards the lamp and turned into shade on the far side
  const [tx, ty] = L.towards(x, y);
  innerEdge(ctx, boardPath, rgba('#1a0a02', 0.75), 2, tx * 7, ty * 7);
  innerEdge(ctx, boardPath, rgba('#ffe2b8', 0.7), 0.8, -tx * 2.2, -ty * 2.2);
  ctx.strokeStyle = rgba('#3a1a06', 0.6);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, R0 + 7, 0, Math.PI * 2);
  ctx.stroke();
  // where the pizza was: a greasy round, the knife's cuts across it, a smear of sauce, crumbs
  ctx.fillStyle = rgba('#4a2008', 0.35);
  ctx.beginPath();
  ctx.arc(x, y, R0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba('#2a1006', 0.55);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    const a = LAST + Math.PI / 4 + (k * Math.PI) / 2;
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * R0, y + Math.sin(a) * R0);
  }
  ctx.stroke();
  ctx.fillStyle = rgba('#b8301a', 0.45);
  ctx.beginPath();
  ctx.ellipse(x + 18, y - 14, 26, 12, 0.6, 0, Math.PI * 2);
  ctx.fill();
  for (let k = 0; k < 30; k++) {
    const a = r() * Math.PI * 2;
    const d = r() * R0;
    ctx.fillStyle = mix('#8a4e1e', '#c8904a', r());
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.7 + r() * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The last slice's outline (for its shadow on the board). */
const lastPath: PathFn = (p) => {
  p.moveTo(PIE.x, PIE.y);
  p.arc(PIE.x, PIE.y, PIE.r, LAST - Math.PI / 4, LAST + Math.PI / 4);
  p.closePath();
};

/** The three slices that come back. */
function slices(ctx: Ctx, r: R): void {
  for (let k = 1; k < 4; k++) {
    const m = LAST + (k * Math.PI) / 2;
    wedge(ctx, r, m - Math.PI / 4, m + Math.PI / 4);
  }
}

// ——— the machine ———

const CASE = { x: SCREEN.x - 10, y: SCREEN.y - 10, w: SCREEN.w + 20, h: SCREEN.h + 50 };
const casePath: PathFn = (p) => p.roundRect(CASE.x, CASE.y, CASE.w, CASE.h, 10);

function machine(ctx: Ctx): void {
  const { x, y, w, h } = SCREEN;
  solid(ctx, casePath, CASE, 'plastic', '#f0d040', { line: CARD_LINE });
  solid(ctx, (p) => p.roundRect(x, y, w, h, 4), { x, y, w, h }, 'plastic', '#0e1a14', { line: 1.6 });
  // the flat line, and its glow
  ctx.strokeStyle = '#40ff90';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + h * 0.62);
  ctx.lineTo(x + w - 4, y + h * 0.62);
  ctx.stroke();
  ctx.fillStyle = '#ff4050';
  ctx.font = 'bold 14px Fredoka, sans-serif';
  ctx.fillText('0 bpm', x + 5, y + 15);
  // its dials and the big red button
  for (let k = 0; k < 2; k++) {
    solid(ctx, (p) => p.arc(x + 10 + k * 22, y + h + 22, 7.5, 0, Math.PI * 2), { x: x + 2 + k * 22, y: y + h + 14, w: 16, h: 16 }, 'plastic', '#3a3a44', { line: 1.4 });
  }
  solid(ctx, (p) => p.arc(x + w - 6, y + h + 22, 10, 0, Math.PI * 2), { x: x + w - 16, y: y + h + 12, w: 20, h: 20 }, 'plastic', '#e8283a', { line: 1.6 });
}

function scene(ctx: Ctx, r: R): void {
  bay(ctx, r);
  // the stretcher on the tarmac, its shadow thrown down and right
  shadow(ctx, bedOutline, [BED.x, BED.y], 16, 12, 0.85);
  lit(ctx, { x: -40, y: 50, w: W + 80, h: 240 }, (c) => stretcher(c, r), 1.05);
  // the board on the sheet, its shadow tight under it; the last slice on it, its own shadow on the wood
  shadow(ctx, boardPath, [PIE.x, PIE.y], 9, 6, 0.95);
  lit(ctx, { x: PIE.x - PIE.r - 16, y: PIE.y - PIE.r - 16, w: PIE.r * 2 + 32, h: PIE.r * 2 + 32 }, (c) => board(c, r), 1.1, 0.6);
  shadow(ctx, lastPath, [PIE.x, PIE.y], 5, 3, 0.9);
  lit(ctx, { x: PIE.x - PIE.r - 4, y: PIE.y - PIE.r - 4, w: PIE.r * 2 + 8, h: PIE.r * 2 + 8 }, (c) => wedge(c, r, LAST - Math.PI / 4, LAST + Math.PI / 4), 1.55, 0.6);
  // the machine at the stretcher's foot
  shadow(ctx, casePath, [CASE.x + CASE.w / 2, CASE.y + CASE.h / 2], 8, 6, 0.8);
  lit(ctx, { x: CASE.x - 4, y: CASE.y - 4, w: CASE.w + 8, h: CASE.h + 8 }, (c) => machine(c), 0.9, 1.2);
  glowFast(ctx, SCREEN.x + SCREEN.w / 2, SCREEN.y + SCREEN.h * 0.62, 34, '#40ff90', 0.22);
  // the leads from the machine, coiled, to the paddles' handle ends: the left one round under the board
  ctx.save();
  ctx.lineCap = 'round';
  const ends = PADS.map((pd) => [pd.x + Math.cos(pd.a) * 116, pd.y + Math.sin(pd.a) * 116] as const);
  const runs = [
    [[CASE.x + 6, CASE.y + 8], [300, 34], [160, 36], ends[0]],
    [[CASE.x + CASE.w - 14, CASE.y + CASE.h - 2], [CASE.x + CASE.w + 4, 180], [ends[1][0] + 26, ends[1][1] - 20], ends[1]],
  ] as const;
  for (const [p0, p1, p2, p3] of runs) {
    for (const [col, w, off] of [['#0a0a10', 4.6, 0], ['#4a4e5a', 2.6, 0], ['#a8b0c0', 0.8, -0.9]] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      const n = 70;
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const q = 1 - t;
        const bx = q * q * q * p0[0] + 3 * q * q * t * p1[0] + 3 * q * t * t * p2[0] + t * t * t * p3[0];
        const by = q * q * q * p0[1] + 3 * q * q * t * p1[1] + 3 * q * t * t * p2[1] + t * t * t * p3[1];
        // coiled in the middle of its run, straight where it leaves the machine and the handle
        const coil = Math.sin(t * Math.PI) * 3.2;
        const cx = bx + Math.cos(t * 70) * coil + off;
        const cy = by + Math.sin(t * 70) * coil + off;
        if (k) ctx.lineTo(cx, cy);
        else ctx.moveTo(cx, cy);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
  // the lamp's hot spot on the pizza
  L.pool(ctx, PIE.x - 6, PIE.y + 6, 130, 104, 0.42);
  lightPool(ctx, PIE.x + Math.cos(LAST) * PIE.r * 0.5, PIE.y + Math.sin(LAST) * PIE.r * 0.5, 44, 34, '#ffffff', 0.22);
  // the paddles' charge at rest: a faint cold glow round each blade (the machine is armed)
  for (const pd of PADS) glowFast(ctx, pd.x - Math.cos(pd.a) * 6, pd.y - Math.sin(pd.a) * 6, 62, '#7ab8ff', 0.28);
}

// ——— the paddles ———

/** A pizza peel as a defibrillator paddle: a wide wooden blade pressed to the board's rim, its handle running off
 *  with a red grip and a thumb button. Drawn at (0, 0) along +x. */
function peelShape(ctx: Ctx, r: R, tx: number, ty: number): void {
  // the handle: long, turned wood, a red rubber grip with the yellow shock button
  const handle: PathFn = (p) => p.roundRect(30, -7, 84, 14, 6);
  solid(ctx, handle, { x: 30, y: -7, w: 84, h: 14 }, 'wood', '#d8a462', { line: CARD_LINE * 0.8 });
  // a round handle: lit along the side towards the lamp, a crisp edge of shade down its far side
  innerEdge(ctx, handle, rgba('#2a1406', 0.7), 1.2, tx * 6, ty * 6);
  innerEdge(ctx, handle, rgba('#fff0d0', 0.6), 1, -tx * 2, -ty * 2);
  solid(ctx, (p) => p.roundRect(76, -10, 42, 20, 8), { x: 76, y: -10, w: 42, h: 20 }, 'rubber', '#e02c3e', { line: CARD_LINE * 0.8 });
  solid(ctx, (p) => p.arc(88, 0, 5, 0, Math.PI * 2), { x: 83, y: -5, w: 10, h: 10 }, 'plastic', '#f8d830', { line: 1 });
  // the blade: a wide flat paddle of pale beech, square-fronted, rounded at the shoulders, grain along it
  solid(ctx, bladePath, { x: -46, y: -34, w: 82, h: 68 }, 'wood', '#f8dcaa', { line: CARD_LINE * 1.1 });
  within(ctx, bladePath, () => {
    ctx.strokeStyle = rgba('#8a5a2a', 0.4);
    ctx.lineWidth = 1;
    for (let k = 0; k < 11; k++) {
      const yy = -32 + k * 6.2 + (r() - 0.5) * 2;
      ctx.beginPath();
      ctx.moveTo(-46, yy);
      ctx.bezierCurveTo(-10, yy + (r() - 0.5) * 4, 10, yy + (r() - 0.5) * 4, 36, yy * 0.8);
      ctx.stroke();
    }
    // a charred front edge, and a dusting of flour on the face
    ctx.strokeStyle = rgba('#3a1a08', 0.55);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-44, -34);
    ctx.quadraticCurveTo(-48, 0, -44, 34);
    ctx.stroke();
    for (let k = 0; k < 40; k++) {
      ctx.fillStyle = rgba('#fffdf6', 0.35 + 0.4 * r());
      ctx.beginPath();
      ctx.arc(-34 + r() * 56, -26 + r() * 52, 0.5 + r() * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  // the defibrillator's steel electrode set into the blade's face, a sheen of gel on it
  const plate: PathFn = (p) => p.roundRect(-36, -22, 50, 44, 9);
  solid(ctx, plate, { x: -36, y: -22, w: 50, h: 44 }, 'chrome', '#d4dce6', { line: 1.6 });
  within(ctx, plate, () => {
    lightPool(ctx, -18 - tx * 8, -ty * 8, 22, 14, '#e8f4ff', 0.55, 'screen');
    ctx.fillStyle = rgba('#bfe0ff', 0.12);
    ctx.fillRect(-36, -22, 50, 44);
  });
  innerEdge(ctx, plate, rgba('#1a2030', 0.6), 1.2, tx * 3, ty * 3);
  // the blade's bevelled edges: a bright lip on the edges towards the lamp, the far edges turned into shade
  innerEdge(ctx, bladePath, rgba('#3a1e08', 0.6), 1.6, tx * 4.5, ty * 4.5);
  innerEdge(ctx, bladePath, rgba('#fffaf0', 0.85), 0.8, -tx * 1.8, -ty * 1.8);
  // a steel collar where the blade meets the handle
  solid(ctx, (p) => p.roundRect(30, -9, 10, 18, 2), { x: 30, y: -9, w: 10, h: 18 }, 'chrome', '#c8d0dc', { line: 1.4 });
}
const bladePath: PathFn = (p) => {
  p.moveTo(-42, -34);
  p.lineTo(4, -34);
  p.quadraticCurveTo(30, -34, 34, -10);
  p.lineTo(36, -6);
  p.lineTo(36, 6);
  p.lineTo(34, 10);
  p.quadraticCurveTo(30, 34, 4, 34);
  p.lineTo(-42, 34);
  p.quadraticCurveTo(-46, 0, -42, -34);
  p.closePath();
};
/** The whole paddle's outline at (x, y) turned by a (for its shadow). */
const paddleOutline = (x: number, y: number, a: number): PathFn => (p) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const T = (u: number, v: number): [number, number] => [x + u * c - v * s, y + u * s + v * c];
  const pts: [number, number][] = [T(-44, -34), T(30, -34), T(36, -8), T(118, -9), T(118, 9), T(36, 8), T(30, 34), T(-44, 34)];
  pts.forEach(([px, py], i) => (i ? p.lineTo(px, py) : p.moveTo(px, py)));
  p.closePath();
};

function peel(ctx: Ctx, r: R, x: number, y: number, a: number, box: Box): void {
  shadow(ctx, paddleOutline(x, y, a), [x, y], 9, 7, 0.8);
  lit(ctx, box, (c) => {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    const [tx, ty] = L.towards(x, y);
    peelShape(c, r, tx, ty);
    c.restore();
  }, 1.15, 1);
}


/** The paddles' sprite boxes (each paddle, its shadow and its rims) and the three slices'. */
const PAD_BOXES: Box[] = PADS.map(({ x, y, a }) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const pts = [[-46, -34], [-46, 34], [36, -34], [36, 34], [118, -10], [118, 10]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
  const x0 = Math.floor(Math.min(...pts.map((p) => p[0]))) - 14;
  const y0 = Math.floor(Math.min(...pts.map((p) => p[1]))) - 14;
  return { x: x0, y: y0, w: Math.ceil(Math.max(...pts.map((p) => p[0]))) + 16 - x0, h: Math.ceil(Math.max(...pts.map((p) => p[1]))) + 16 - y0 };
});
const SLICES_BOX: Box = { x: PIE.x - PIE.r - 6, y: PIE.y - PIE.r - 6, w: PIE.r * 2 + 18, h: PIE.r * 2 + 18 };

/** The three slices that come back, each with its shadow on the board, lit as the last one is. */
function slicesLit(ctx: Ctx, r: R): void {
  for (let k = 1; k < 4; k++) {
    const m = LAST + (k * Math.PI) / 2;
    shadow(ctx, (p) => {
      p.moveTo(PIE.x, PIE.y);
      p.arc(PIE.x, PIE.y, PIE.r, m - Math.PI / 4, m + Math.PI / 4);
      p.closePath();
    }, [PIE.x, PIE.y], 5, 3, 0.9);
  }
  lit(ctx, SLICES_BOX, (c) => slices(c, r), 1.55, 0.6);
}

// ——— the ambient: what keeps moving between the shocks (loops never pause) ———

const TAU = Math.PI * 2;
/** A fixed hash of (i, j) in 0…1 (the ambient never draws crand: the same every loop). */
const h01 = (i: number, j: number): number => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** The ambulance's beacon, off the picture at the top right (behind its red lamps): it turns BEACON_N times a loop. */
const BEACON = { x: W + 26, y: 46, n: 4 };
/** The monitor's sweep: the flat line redrawn left to right, SWEEP_N times a loop. */
const SWEEP_N = 2;
/** The sparks crawling over each paddle's steel plate (the machine is armed): where on the plate's rim (0…1 round it),
 *  how often each strikes a loop, and when. */
const SPARKS = Array.from({ length: 7 }, (_, i) => ({ s: h01(i, 1), n: 3 + Math.floor(h01(i, 2) * 4), ph: h01(i, 3) }));
/** A point on a paddle's plate rim (its rounded rect, -36…14 by -22…22 along the paddle) at s (0…1 round it), out by
 *  `out` (paddle units). */
function plateAt(s: number, out: number): [number, number] {
  const per = 2 * (50 + 44);
  let d = (((s % 1) + 1) % 1) * per;
  if (d < 50) return [-36 + d, -22 - out];
  d -= 50;
  if (d < 44) return [14 + out, -22 + d];
  d -= 44;
  if (d < 50) return [14 - d, 22 + out];
  d -= 50;
  return [-36 - out, 22 - d];
}

/** The ambient: the ambulance's beacon keeps turning, its red sweeping over the bay's top right corner and pulsing on
 *  the corner when it faces us; the monitor's sweep keeps redrawing the flat line; and the armed paddles hum, their
 *  cold glow breathing, little blue sparks crawling over their plates (busier as they charge). The shock rides on top. */
function doughAmbient(k: CardLive): RareAmbient {
  const sparks = k.calm ? SPARKS.slice(0, 3) : SPARKS;
  return {
    draw(ctx, p, u) {
      ctx.save();
      // the beacon: a soft red beam turning round off the top right, and the corner glowing as it faces us
      const th = TAU * BEACON.n * p;
      const face = Math.max(0, Math.cos(th - 2.6));
      glowFast(ctx, W + 6, 40, 210, '#ff2a40', 0.3 * face ** 3);
      glowFast(ctx, W - 4, 30, 70, '#ff8090', 0.25 * face ** 6);
      const dir = th + Math.PI * 0.5;
      const along = Math.cos(dir - 2.65);
      if (along > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const len = 360;
        const g = ctx.createRadialGradient(BEACON.x, BEACON.y, 0, BEACON.x, BEACON.y, len);
        g.addColorStop(0, rgba('#ff3044', 0.3 * along));
        g.addColorStop(0.5, rgba('#ff3044', 0.1 * along));
        g.addColorStop(1, rgba('#ff3044', 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(BEACON.x, BEACON.y);
        ctx.arc(BEACON.x, BEACON.y, len, dir - 0.13, dir + 0.13);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // the monitor's sweep: a bright head running along the flat line, its trace fading behind it
      const { x, y, w, h } = SCREEN;
      const ly = y + h * 0.62;
      const f = (SWEEP_N * p) % 1;
      const hx = x + 4 + f * (w - 8);
      // (hidden under the shock's flash while the beat's heartbeat has the screen, back as it fades to the flat line)
      const busy = u < 0.22 ? 1 : u < 0.3 ? 1 - (u - 0.22) / 0.08 : u > 0.9 ? (u - 0.9) / 0.1 : 0;
      const on = Math.sin(Math.PI * f) ** 0.5 * busy;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 2, y + 2, w - 4, h - 4);
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      const tg = ctx.createLinearGradient(hx - 26, 0, hx, 0);
      tg.addColorStop(0, rgba('#60ffa0', 0));
      tg.addColorStop(1, rgba('#a0ffc8', 0.85 * on));
      ctx.strokeStyle = tg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx - 26, ly);
      ctx.lineTo(hx, ly);
      ctx.stroke();
      glowFast(ctx, hx, ly, 9, '#80ffb0', 0.8 * on);
      glowFast(ctx, hx, ly, 2.5, '#ffffff', 0.9 * on);
      ctx.restore();
      // the paddles' hum: the cold glow breathing on each blade, sparks crawling over its plate
      // (rising to the shock and easing off after it: no step at the shock)
      const charge = u >= 0 && u < 0.3 ? Math.sin((Math.PI * u) / 0.3) : 0;
      ctx.lineCap = 'round';
      for (let i = 0; i < PADS.length; i++) {
        const pd = PADS[i];
        const c = Math.cos(pd.a);
        const s = Math.sin(pd.a);
        const T = (a: number, b: number): [number, number] => [pd.x + a * c - b * s, pd.y + a * s + b * c];
        const br = 0.5 + 0.5 * Math.sin(TAU * (3 * p + i * 0.37)) * Math.sin(TAU * (7 * p + i * 0.21));
        const [gx, gy] = T(-11, 0);
        glowFast(ctx, gx, gy, 46, '#7ab8ff', 0.1 + 0.1 * br);
        for (let j = 0; j < sparks.length; j++) {
          const sp = sparks[j];
          const q = sp.n * p + sp.ph + i * 0.5;
          const cyc = Math.floor(q);
          const fr = q - cyc;
          // each strike lasts a tenth of its cycle, flickering, and lands somewhere new round the rim each time
          const life = 0.12 * (1 + charge);
          if (fr > life) continue;
          const a = Math.sin((Math.PI * fr) / life) * (0.7 + 0.3 * charge);
          const kk = ((cyc % sp.n) + sp.n) % sp.n;
          const s0 = sp.s + h01(j * 7 + i, kk) * 0.3;
          const pts: [number, number][] = [];
          for (let m = 0; m <= 3; m++) {
            const out = m === 0 || m === 3 ? 0 : 4 + h01(j + m * 13 + i, kk + 5) * 7;
            pts.push(T(...plateAt(s0 + m * 0.03, out)));
          }
          ctx.strokeStyle = rgba('#5aa8ff', 0.75 * a);
          ctx.lineWidth = 4;
          ctx.beginPath();
          pts.forEach(([px, py], m) => (m ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
          ctx.stroke();
          ctx.strokeStyle = rgba('#f4fbff', 0.95 * a);
          ctx.lineWidth = 1.4;
          ctx.stroke();
          glowFast(ctx, pts[1][0], pts[1][1], 18, '#9ad0ff', 0.9 * a);
        }
      }
      ctx.restore();
    },
  };
}

export const DOUGH_CARD: CardSceneSpec = {
  id: 'dough',
  frame: 'window',
  motion: 'idle',
  focus: { x: 282, y: 164, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'bay', draw: (ctx, r) => scene(ctx, r) },
    { id: 'slices', motion: 'sprite', liveOnly: true, box: SLICES_BOX, draw: (ctx, r) => slicesLit(ctx, r) },
    { id: 'padL', motion: 'sprite', box: PAD_BOXES[0], draw: (ctx, r) => peel(ctx, r, PADS[0].x, PADS[0].y, PADS[0].a, PAD_BOXES[0]) },
    { id: 'padR', motion: 'sprite', box: PAD_BOXES[1], draw: (ctx, r) => peel(ctx, r, PADS[1].x, PADS[1].y, PADS[1].a, PAD_BOXES[1]) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.14, cool: 0.22, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.42, 0.4),
};

/** The beat's length (s): its ramps at the edges are 0.1 s of it. */
const DUR = 2.8;

registerCardScene(
  DOUGH_CARD,
  rareLive({
    loop: 5.6,
    at: 2.4,
    dur: DUR,
    sprites: { slices: 0, padL: 1, padR: 1 },
    ambient: doughAmbient,
    setup(k) {
      const sl = k.sprite('slices');
      const pads = [k.sprite('padL'), k.sprite('padR')];
      sl.pivot = [PIE.x, PIE.y];
      pads.forEach((p, i) => (p.pivot = [PADS[i].x, PADS[i].y]));
      let u0 = -1;
      /** The shock, in the beat. */
      const HIT = 0.22;
      return {
        beat(u) {
          u0 = u;
          // the paddles lift as they charge, then slam down on the shock and ease back
          const charge = Math.min(1, u / HIT);
          const after = Math.max(0, (u - HIT) / (1 - HIT));
          const s = u < HIT ? 1 + 0.06 * charge : 1 + 0.06 * (1 - Math.min(1, after * 12)) - 0.04 * bump(after, 0.04) * (after < 0.2 ? 1 : 0);
          for (const p of pads) p.scaleX = p.scaleY = s;
          // the three slices pop in just after, spring, then fade at the end so the loop comes round to the last slice
          const pop = Math.max(0, (u - HIT - 0.03) / (1 - HIT - 0.03));
          if (pop <= 0) {
            sl.alpha = 0;
            return;
          }
          // they ease in (fading up over about 0.17 s while they swell from a little smaller to just past full size),
          // then settle with one soft wobble
          const g = Math.min(1, pop * 2.2);
          const e = 1 - (1 - Math.min(1, g / 0.3)) ** 3;
          sl.scaleX = sl.scaleY = g < 0.3 ? 0.6 + 0.47 * e : 1 + 0.07 * spring((g - 0.3) / 0.7, 2, 0.12);
          sl.alpha = rise(pop, 0.08) * (pop > 0.82 ? Math.max(0, 1 - (pop - 0.82) / 0.18) : 1);
        },
        rest() {
          u0 = -1;
          sl.scaleX = sl.scaleY = 1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the charge: a whine of blue light building on both peels
          if (u < HIT) {
            const c = u / HIT;
            // (on over the beat's first 0.1 s)
            const on = rise(u, 0.1 / DUR);
            for (const p of PADS) glowFast(ctx, p.x, p.y, 20 + c * 30, '#9ad0ff', on * (0.3 + c * 0.5 * (0.8 + 0.2 * Math.sin(u * 200))));
            return;
          }
          // CLEAR: the flash over everything, an arc between the peels through the pizza
          const f = flash((u - HIT) / (1 - HIT), 0.18);
          if (f > 0) {
            ctx.fillStyle = rgba('#f4faff', 0.75 * f);
            ctx.fillRect(0, 0, W, H);
            glowFast(ctx, PIE.x, PIE.y, 150, '#ffffff', f);
          }
          // the screen blips: a heartbeat trace running across
          const t = Math.max(0, (u - HIT - 0.1) / (1 - HIT - 0.1));
          if (t > 0) {
            const { x, y, w, h } = SCREEN;
            // (it fades over the beat's last tenth, back to the still's flat line, so the loop has no pop)
            const fade = Math.min(1, (1 - u) / 0.1);
            ctx.save();
            ctx.globalAlpha = fade;
            ctx.beginPath();
            ctx.rect(x + 2, y + 2, w - 4, h - 4);
            ctx.clip();
            ctx.fillStyle = '#0e1a14';
            ctx.fillRect(x, y, w, h);
            ctx.strokeStyle = '#60ffa0';
            ctx.lineWidth = 2;
            ctx.beginPath();
            const end = Math.min(1, t * 1.6);
            for (let i = 0; i <= 60; i++) {
              const q = i / 60;
              if (q > end) break;
              const ph = (q * 2.5) % 1;
              const yy = ph > 0.4 && ph < 0.46 ? -18 : ph > 0.46 && ph < 0.52 ? 10 : ph > 0.55 && ph < 0.62 ? -4 : 0;
              const px = x + 4 + q * (w - 8);
              if (i) ctx.lineTo(px, y + h * 0.6 + yy);
              else ctx.moveTo(px, y + h * 0.6 + yy);
            }
            ctx.stroke();
            ctx.fillStyle = '#60ffa0';
            ctx.font = 'bold 14px Fredoka, sans-serif';
            ctx.fillText('♥ 72', x + 5, y + 15);
            ctx.restore();
            glowFast(ctx, x + w / 2, y + h * 0.6, 50, '#40ff90', 0.35 * (1 - t * 0.5) * fade);
          }
        },
      };
    },
  }),
);
