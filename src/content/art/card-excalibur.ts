// Excalibur's card (Legendary: full art, layered, tilting): the perfect cut (batch 5's concept gate, EX2). A bamboo
// grove at night under a full moon, its light cold green-teal through the stalks, fireflies drifting. A pizza comes
// spinning up out of the dark; Tattoo Tony stands to the right with Excalibur gripped in his toes; one flash: a white
// arc of the blade across the frame. A held beat. Then the pizza falls apart in eight perfect slices, and the bamboo
// behind it, cut on the same diagonal, slides apart along the cut and topples. He turns the blade and slides it home
// into its scabbard hung on a stalk: click, a glint. The night wind brings a gust of leaves through the grove, and
// when it has passed the grove stands whole again, waiting.
//
// Far to near: the sky and the moon (0.95), the far grove (0.8), the near grove and the ground (0.55); live: the
// cuttable stalks, the pizza and its slices, Tony, the sword and its arc, fireflies, the gust.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly } from '../../art/scene/paint';
import { stars } from '../../art/scene/sky';
import { pose, vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { reliefTopSteps } from './cardBits';

const C = cardCache('excalibur');

const W = 560;
const H = 600;
const LOOP = 8;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The moon, high on the left. */
const MOON = { x: 150, y: 112, r: 50 };
/** The grove floor's horizon. */
const HZ = 330;
/** The cut: a straight line through the pizza at its height, from upper right to lower left. */
const CUT = { x0: 560, y0: 118, x1: 0, y1: 296 };
const cutY = (x: number) => lerp(CUT.y0, CUT.y1, (CUT.x0 - x) / (CUT.x0 - CUT.x1));
/** Where the pizza hangs when it's cut (its middle), its width. */
const PZ = { x: 304, y: cutY(304), w: 178 };
/** Tony: his sole, his width. */
const TONY = { x: 136, y: 410, w: 146 };
/** The scabbard hung on a stalk at his side. */
const SCAB = { x: 50, y: 250 };

// ——— the sky, the moon, the far grove ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HZ + 40);
  g.addColorStop(0, '#08121c');
  g.addColorStop(0.5, '#10242c');
  g.addColorStop(1, '#1e3a3a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 40);
  stars(ctx, r, { x: 0, y: 0, w: W, h: 220 }, 90, '#e0f4ff');
  // the moon's halo and the moon: a pale disc, its maria soft, its limb a little darker
  const hg = ctx.createRadialGradient(MOON.x, MOON.y, MOON.r * 0.8, MOON.x, MOON.y, MOON.r * 4.5);
  hg.addColorStop(0, rgba('#cff4e8', 0.45));
  hg.addColorStop(0.3, rgba('#7ac0b0', 0.16));
  hg.addColorStop(1, rgba('#7ac0b0', 0));
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, W, HZ + 40);
  const mg = ctx.createRadialGradient(MOON.x - 12, MOON.y - 12, 4, MOON.x, MOON.y, MOON.r);
  mg.addColorStop(0, '#fbfff4');
  mg.addColorStop(0.8, '#dceee0');
  mg.addColorStop(1, '#b8d0c4');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, MOON.r, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, MOON.r, 0, TAU);
  ctx.clip();
  for (const [dx, dy, rr, a] of [
    [-14, -10, 16, 0.16],
    [12, 6, 20, 0.12],
    [-4, 22, 10, 0.14],
    [20, -20, 8, 0.1],
  ]) {
    ctx.fillStyle = rgba('#7a9a90', a);
    ctx.beginPath();
    ctx.arc(MOON.x + dx, MOON.y + dy, rr, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // thin clouds drifting across the moon's lower half
  softly(ctx, { x: 0, y: 60, w: W, h: 160 }, (c) => {
    c.fillStyle = rgba('#5a7a7a', 0.35);
    for (const [x, y, rw, rh] of [
      [120, 140, 160, 10],
      [300, 120, 200, 8],
      [440, 160, 140, 9],
    ]) {
      c.beginPath();
      c.ellipse(x, y, rw, rh, 0, 0, TAU);
      c.fill();
    }
  }, 0.25);
}

/** A bamboo stalk from its foot (x, y) up out of the card, `wd` wide: a cylinder shaded round with the moon on its left,
 *  nodes ringed every so often, a sheath at a node or two, sprays of leaves; `depth` takes it into the night's haze. */
function stalk(ctx: Ctx, r: R, x: number, y: number, wd: number, lean: number, depth: number, top = -40): void {
  const col = (c: string) => mix(c, '#123030', depth * 0.75);
  ctx.save();
  const len = y - top;
  ctx.translate(x, y);
  ctx.rotate(lean);
  const g = ctx.createLinearGradient(-wd / 2, 0, wd / 2, 0);
  g.addColorStop(0, col('#d8f0d0'));
  g.addColorStop(0.25, col('#7aa868'));
  g.addColorStop(0.7, col('#2e5a36'));
  g.addColorStop(1, col('#163020'));
  ctx.fillStyle = g;
  ctx.fillRect(-wd / 2, -len, wd, len);
  // the nodes: a dark groove with a lit ridge above it, a little swelling
  const seg = wd * (3.4 + r() * 1.2);
  for (let ny = -seg * (0.3 + r() * 0.7); ny > -len; ny -= seg) {
    ctx.fillStyle = col('#0e2418');
    ctx.fillRect(-wd / 2 - 0.5, ny, wd + 1, Math.max(1, wd * 0.07));
    ctx.fillStyle = rgba(mix('#e8ffe0', '#123030', depth * 0.75), 0.6);
    ctx.fillRect(-wd / 2 - 0.5, ny - Math.max(1, wd * 0.06), wd * 0.45, Math.max(0.8, wd * 0.05));
    // a spray of leaves from some nodes
    if (r() < 0.32) leaves(ctx, r, r() < 0.5 ? -1 : 1, ny, wd, depth);
  }
  ctx.restore();
}

/** Bamboo leaves: long thin blades hanging from a twig off a node, lit by the moon on their upper side. */
function leaves(ctx: Ctx, r: R, side: number, ny: number, wd: number, depth: number): void {
  const col = (c: string) => mix(c, '#123030', depth * 0.75);
  const n = 4 + Math.floor(r() * 4);
  const s = 0.6 + (1 - depth) * 0.8;
  ctx.strokeStyle = col('#3a5a30');
  ctx.lineWidth = Math.max(0.6, s);
  const tx = side * (wd / 2 + 14 * s);
  const ty = ny - 10 * s;
  ctx.beginPath();
  ctx.moveTo(side * wd * 0.4, ny);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  for (let i = 0; i < n; i++) {
    const a = side > 0 ? -0.3 + r() * 1.4 : Math.PI + 0.3 - r() * 1.4;
    const L = (22 + r() * 16) * s;
    const ex = tx + Math.cos(a) * L;
    const ey = ty + Math.sin(a) * L * 0.6 + L * 0.35;
    const nx = -Math.sin(a) * 3 * s;
    const ny2 = Math.cos(a) * 3 * s;
    ctx.fillStyle = col(r() < 0.5 ? '#4a7a40' : '#2e5a30');
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo((tx + ex) / 2 + nx, (ty + ey) / 2 + ny2, ex, ey);
    ctx.quadraticCurveTo((tx + ex) / 2 - nx, (ty + ey) / 2 - ny2, tx, ty);
    ctx.fill();
    ctx.strokeStyle = rgba(mix('#c8f0d0', '#123030', depth * 0.75), 0.4);
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo((tx + ex) / 2 + nx * 0.5, (ty + ey) / 2 + ny2 * 0.5, ex, ey);
    ctx.stroke();
  }
}

/** The far grove: rows of stalks fading into the dark teal mist, a pale haze where the moonlight lies in it. */
function farGrove(ctx: Ctx, r: R): void {
  for (let row = 0; row < 3; row++) {
    const depth = 0.95 - row * 0.15;
    const foot = HZ + row * 22;
    for (let i = 0; i < 8 + row * 2; i++) {
      const x = r() * W;
      // (a clearing round the moon)
      if (Math.abs(x - MOON.x) < MOON.r + 10 && row < 2) continue;
      stalk(ctx, r, x, foot + r() * 10, 3 + row * 2 + r() * 2, (r() - 0.5) * 0.05, depth);
    }
    const hg = ctx.createLinearGradient(0, foot - 160, 0, foot + 10);
    hg.addColorStop(0, rgba('#2a5048', 0.12));
    hg.addColorStop(1, rgba('#2a5048', 0.55));
    ctx.fillStyle = hg;
    ctx.fillRect(0, foot - 160, W, 170);
  }
}

/** The grove's floor: dark earth under fallen leaves, moss and low ferns, the moonlight lying in pale patches between
 *  the stalks' shadows; stalk bases in rows going back. */
function ground(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, HZ + 30, 0, H);
  g.addColorStop(0, '#1e3a34');
  g.addColorStop(1, '#0a1614');
  ctx.fillStyle = g;
  ctx.fillRect(0, HZ + 30, W, H - HZ - 30);
  // moon patches between long shadows (the moon on the upper left: the shadows run down to the right)
  softly(ctx, { x: 0, y: HZ + 30, w: W, h: H - HZ - 30 }, (c) => {
    for (let i = 0; i < 26; i++) {
      const x = r() * W;
      const y = HZ + 50 + r() * (H - HZ - 60);
      c.fillStyle = rgba('#8ac8b0', 0.08 + r() * 0.1);
      c.beginPath();
      c.ellipse(x, y, 30 + r() * 50, 6 + r() * 8, 0.1, 0, TAU);
      c.fill();
    }
  }, 0.25);
  // the litter: fallen bamboo leaves lying in every direction, paler near the moon's patches
  for (let i = 0; i < 650; i++) {
    const y = HZ + 36 + r() ** 0.7 * (H - HZ - 36);
    const x = r() * W;
    const s = 0.5 + ((y - HZ) / (H - HZ)) * 1.6;
    const a = r() * TAU;
    const L = 7 * s;
    const lit = vnoise(x * 0.02, y * 0.04, 3);
    ctx.strokeStyle = mix(r() < 0.6 ? '#4a5a3a' : '#6a6446', '#0e1c18', 0.68 - lit * 0.25);
    ctx.lineWidth = 1.4 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * L, y - Math.sin(a) * L * 0.4);
    ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L * 0.4);
    ctx.stroke();
  }
  // ferns and moss tufts low along the near edge
  for (let i = 0; i < 14; i++) {
    const x = r() * W;
    const y = 520 + r() * 80;
    fern(ctx, r, x, y, 0.8 + r() * 0.6);
  }
}

function fern(ctx: Ctx, r: R, x: number, y: number, s: number): void {
  for (let f = 0; f < 5; f++) {
    const a = -Math.PI / 2 + (f - 2) * 0.45 + (r() - 0.5) * 0.2;
    const L = (30 + r() * 20) * s;
    ctx.strokeStyle = mix('#3a6a40', '#0e1c18', 0.35);
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const ex = x + Math.cos(a) * L;
    const ey = y + Math.sin(a) * L * 0.8;
    ctx.quadraticCurveTo(x + Math.cos(a) * L * 0.5, y + Math.sin(a) * L * 0.4 - 6 * s, ex, ey);
    ctx.stroke();
    for (let k = 1; k < 8; k++) {
      const u = k / 8;
      const px = lerp(x, ex, u);
      const py = lerp(y, ey, u) - Math.sin(u * Math.PI) * 4 * s;
      const pl = (1 - u) * 8 * s + 2;
      ctx.strokeStyle = rgba(u < 0.5 ? '#5a9a58' : '#3a6a40', 0.8);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - Math.sin(a) * pl, py + Math.cos(a) * pl * 0.5);
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.sin(a) * pl, py - Math.cos(a) * pl * 0.5);
      ctx.stroke();
    }
  }
}

/** The near grove's still stalks (the ones the cut doesn't reach): thick ones at the sides framing it. */
function nearGrove(ctx: Ctx, r: R): void {
  for (const [x, wd, y] of [
    [18, 30, 610],
    [62, 18, 470],
    [540, 30, 620],
    [470, 16, 450],
    [324, 12, 440],
  ]) {
    groundShadow(ctx, x + 10, y - 2, wd * 1.2, 5, 0.5, '#040a08');
    stalk(ctx, r, x, y, wd, (r() - 0.5) * 0.03, 0.4);
  }
}

// ——— the cut stalks, the pizza, Tony, the sword ———

/** The stalks the cut goes through (behind the pizza): each painted once and split along the cut line. */
const CUTS = [
  { x: 236, wd: 13, y: 430 },
  { x: 274, wd: 10, y: 408 },
  { x: 410, wd: 15, y: 446 },
  { x: 448, wd: 11, y: 414 },
  { x: 500, wd: 13, y: 436 },
];
interface CutStalk {
  /** The whole stalk's canvas and its place; the part above the cut and the part below, each its own canvas. */
  top: HTMLCanvasElement;
  bot: HTMLCanvasElement;
  x0: number;
  y0: number;
  /** Where its lower part's canvas starts. */
  botY: number;
  /** Where the cut crosses it. */
  cy: number;
  side: number;
}
interface Parts {
  stalks: CutStalk[];
  pizza: HTMLCanvasElement;
  tony: LitFoot;
  sword: HTMLCanvasElement;
  scabbard: HTMLCanvasElement;
}
const partsC = C.slot<Parts>();

function cutStalk(i: number): CutStalk {
  const s = CUTS[i];
  const r = rng(300 + i);
  const cw = 76;
  const x0 = s.x - cw / 2;
  const y0 = -60;
  const [c, x] = makeCanvas(cw, s.y - y0 + 4);
  x.translate(-x0, -y0);
  stalk(x, r, s.x, s.y, s.wd, 0, 0.25, -60);
  const cy = cutY(s.x);
  // split along the cut (the line's slope across the stalk); each part kept in a canvas just tall enough for it
  const slope = (CUT.y1 - CUT.y0) / (CUT.x1 - CUT.x0);
  const ya = cy + (x0 - s.x) * slope - y0;
  const yb = cy + (x0 + cw - s.x) * slope - y0;
  const yHi = Math.max(ya, yb);
  const yLo = Math.min(ya, yb);
  const [top, tx] = makeCanvas(cw, Math.ceil(yHi + 6));
  tx.beginPath();
  tx.moveTo(0, ya);
  tx.lineTo(cw, yb);
  tx.lineTo(cw, 0);
  tx.lineTo(0, 0);
  tx.closePath();
  tx.clip();
  tx.drawImage(c, 0, 0);
  const botY = Math.floor(yLo - 6);
  const [bot, bx] = makeCanvas(cw, c.height - botY);
  bx.translate(0, -botY);
  bx.beginPath();
  bx.moveTo(0, ya);
  bx.lineTo(cw, yb);
  bx.lineTo(cw, c.height);
  bx.lineTo(0, c.height);
  bx.closePath();
  bx.clip();
  bx.drawImage(c, 0, 0);
  // the cut faces: pale fresh wood, a dark hollow in the middle
  for (const cx of [bx, tx]) {
    const ly = cy - y0;
    cx.fillStyle = '#e8f0c0';
    cx.beginPath();
    cx.ellipse(s.x - x0, ly, s.wd / 2, Math.max(1.5, s.wd * 0.14), Math.atan(slope), 0, TAU);
    cx.fill();
    cx.fillStyle = '#2a3a1a';
    cx.beginPath();
    cx.ellipse(s.x - x0, ly, s.wd * 0.3, Math.max(0.8, s.wd * 0.08), Math.atan(slope), 0, TAU);
    cx.fill();
  }
  return { top, bot, x0, y0, botY: y0 + botY, cy, side: i % 2 ? 1 : -1 };
}

/** Excalibur: a long straight double-edged blade, its fuller, a gold cross-guard, a leather grip and a jewelled
 *  pommel; the moon along its edge. Drawn pointing right from its grip at the origin. */
function swordImg(): HTMLCanvasElement {
  const [c, x] = makeCanvas(250, 40);
  x.translate(42, 20);
  // the blade
  const bg = x.createLinearGradient(0, -8, 0, 8);
  bg.addColorStop(0, '#f4fffc');
  bg.addColorStop(0.45, '#a8c8c4');
  bg.addColorStop(0.55, '#5a7a7a');
  bg.addColorStop(1, '#cfe8e4');
  x.fillStyle = bg;
  x.beginPath();
  x.moveTo(14, -7);
  x.lineTo(186, -6);
  x.lineTo(204, 0);
  x.lineTo(186, 6);
  x.lineTo(14, 7);
  x.closePath();
  x.fill();
  x.strokeStyle = '#1e2a2e';
  x.lineWidth = 1.4;
  x.stroke();
  x.fillStyle = rgba('#3a5a5a', 0.7);
  x.fillRect(16, -1.4, 150, 2.8);
  x.fillStyle = '#ffffff';
  x.fillRect(16, -6.6, 170, 1.8);
  x.fillStyle = rgba('#e8fff8', 0.7);
  x.fillRect(16, 4.6, 168, 1.2);
  // the cross-guard, the grip, the pommel
  const gg = x.createLinearGradient(0, -16, 0, 16);
  gg.addColorStop(0, '#fff0a0');
  gg.addColorStop(0.5, '#d8a030');
  gg.addColorStop(1, '#7a4a10');
  x.fillStyle = gg;
  x.beginPath();
  x.roundRect(6, -17, 9, 34, 4);
  x.fill();
  x.stroke();
  x.fillStyle = '#4a2a1a';
  x.fillRect(-26, -4.5, 32, 9);
  x.strokeRect(-26, -4.5, 32, 9);
  x.strokeStyle = rgba('#c89060', 0.6);
  for (let i = -22; i < 4; i += 5) {
    x.beginPath();
    x.moveTo(i, -4.5);
    x.lineTo(i + 3, 4.5);
    x.stroke();
  }
  x.fillStyle = gg;
  x.beginPath();
  x.arc(-31, 0, 7, 0, TAU);
  x.fill();
  x.strokeStyle = '#1e2a2e';
  x.stroke();
  x.fillStyle = '#3ad8ff';
  x.beginPath();
  x.arc(-31, 0, 3, 0, TAU);
  x.fill();
  return c;
}

/** Its scabbard: dark leather, gold chape and locket, hung by a strap round a stalk. Drawn mouth up. */
function scabbardImg(): HTMLCanvasElement {
  const [c, x] = makeCanvas(30, 200);
  x.translate(15, 10);
  x.fillStyle = '#2a1e2a';
  x.beginPath();
  x.moveTo(-8, 0);
  x.lineTo(8, 0);
  x.lineTo(6, 176);
  x.lineTo(0, 186);
  x.lineTo(-6, 176);
  x.closePath();
  x.fill();
  x.fillStyle = rgba('#b8f0e0', 0.55);
  x.fillRect(-7, 0, 2.5, 174);
  x.strokeStyle = '#0e0a10';
  x.lineWidth = 1.2;
  x.beginPath();
  x.moveTo(-8, 0);
  x.lineTo(-6, 176);
  x.lineTo(0, 186);
  x.lineTo(6, 176);
  x.lineTo(8, 0);
  x.stroke();
  x.fillStyle = '#d8a030';
  x.fillRect(-9, 0, 18, 10);
  x.beginPath();
  x.moveTo(-6, 170);
  x.lineTo(6, 170);
  x.lineTo(0, 188);
  x.closePath();
  x.fill();
  return c;
}

const TONY_LIGHT: FootLight = {
  key: { from: [-0.6, -1], lit: '#effff8', shade: '#4a6a84' },
  wash: '#c4e4e2',
  bounce: { col: '#3a6a5a', a: 0.2 },
  rims: [
    { from: [-1, -0.8], col: '#e0fff4', a: 1, w: 3.5 },
    { from: [1, -0.3], col: '#7affe0', a: 0.5, w: 2.5 },
  ],
  fade: [300, 236],
};

function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const stalks: CutStalk[] = [];
  for (let i = 0; i < CUTS.length; i++) {
    stalks.push(cutStalk(i));
    yield;
  }
  const top = yield* reliefTopSteps('pepperoni');
  const [pizza, px] = makeCanvas(PZ.w, PZ.w);
  px.drawImage(top, 0, 0, PZ.w, PZ.w * (top.height / top.width));
  // the moon's cold light over it
  px.globalCompositeOperation = 'source-atop';
  px.fillStyle = rgba('#3a7a8a', 0.25);
  px.fillRect(0, 0, PZ.w, PZ.w);
  yield;
  const tony = yield* litFootSteps('tony', pose({ curl: 0.3, wiggle: [0.2, -0.1, 0.1, -0.1, 0.2] }), TONY.w, { leg: 200, light: TONY_LIGHT });
  return (partsC.v = { stalks, pizza, tony, sword: swordImg(), scabbard: scabbardImg() });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The beats. */
const B = {
  toss0: 0.3,
  apex: 1.25,
  slash: 1.25,
  hold1: 2.0,
  fall1: 3.1,
  sheath0: 3.4,
  sheath1: 4.4,
  gust0: 6.6,
  gust1: 7.7,
};

/** When the grove is put back: the gust's thickest moment. */
const RESET = (B.gust0 + B.gust1 + 0.2) / 2;
/** The pizza's squash at its apex (where the cut finds it). */
const SQ0 = 0.42 + 0.1 * Math.sin(B.apex * 9);

/** The pizza (whole, then its slices): up out of the dark spinning to its apex, hanging there through the cut, then
 *  its eight slices parting along their cuts and falling, turning, to the floor. */
function pizza(ctx: Ctx, P: Parts, t: number): void {
  if (t < B.toss0 || t > RESET) return;
  const img = P.pizza;
  const pw = PZ.w;
  if (t < B.hold1) {
    // the toss: from below the card up to its apex, slowing, turning; held there after the cut, its two halves
    // sliding apart along the cut with a glint in the gap
    const k = sstep(B.toss0, B.apex, t);
    const y = lerp(H + 60, PZ.y, 1 - (1 - k) ** 2);
    const x = lerp(PZ.x - 90, PZ.x, k);
    const spin = (t < B.apex ? (t - B.apex) * 6 : 0) + 0.3;
    const sq = 0.42 + 0.1 * Math.sin(Math.min(t, B.apex) * 9);
    const part = t > B.slash ? sstep(B.slash + 0.05, B.hold1, t) * 16 : 0;
    // its shadow on the floor below
    groundShadow(ctx, x + 10, 470, pw * 0.42 * (0.6 + k * 0.4), 9, 0.35 * k, '#040a08');
    const slope = Math.atan2(CUT.y1 - CUT.y0, CUT.x1 - CUT.x0) + Math.PI;
    const half = (up: boolean) => {
      ctx.save();
      // (the cut's line through the middle, the half on one side of it slid along it)
      const d = up ? part : -part;
      ctx.translate(x + Math.cos(slope) * d, y + Math.sin(slope) * d);
      if (part > 0) {
        ctx.beginPath();
        const nx = -Math.sin(slope) * (up ? -1 : 1);
        const ny = Math.cos(slope) * (up ? -1 : 1);
        ctx.moveTo(-Math.cos(slope) * pw, -Math.sin(slope) * pw);
        ctx.lineTo(Math.cos(slope) * pw, Math.sin(slope) * pw);
        ctx.lineTo(Math.cos(slope) * pw + nx * pw, Math.sin(slope) * pw + ny * pw);
        ctx.lineTo(-Math.cos(slope) * pw + nx * pw, -Math.sin(slope) * pw + ny * pw);
        ctx.closePath();
        ctx.clip();
      }
      ctx.rotate(spin * 0.2);
      ctx.scale(1, sq);
      ctx.rotate(spin);
      // its crust's edge (the thickness, seen from a little below), then its top
      ctx.fillStyle = '#6a3a1a';
      ctx.beginPath();
      ctx.arc(0, pw * 0.06, pw / 2, 0, TAU);
      ctx.fill();
      ctx.drawImage(img, -pw / 2, -pw / 2);
      ctx.restore();
    };
    half(true);
    if (part > 0) half(false);
    if (t > B.slash) {
      const g = 1 - (t - B.slash) / (B.hold1 - B.slash);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba('#ffffff', 0.8 * g + 0.2);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - pw * 0.6, cutY(x - pw * 0.6));
      ctx.lineTo(x + pw * 0.6, cutY(x + pw * 0.6));
      ctx.stroke();
      star(ctx, x - pw * 0.48, cutY(x - pw * 0.48), 16 * g + 4, '#f4fffa');
      ctx.restore();
    }
    return;
  }
  // the slices: parting outwards, then falling, turning, to the floor in a scatter (the parted halves fading into
  // them over the first moment)
  const k = sat((t - B.hold1) / (B.fall1 - B.hold1));
  const fadeIn = Math.min(1, k / 0.1);
  if (fadeIn < 1) {
    ctx.save();
    ctx.globalAlpha = 1 - fadeIn;
    pizza(ctx, P, B.hold1 - 1e-3);
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = fadeIn;
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * (TAU / 8) + 0.3;
    const part = Math.min(1, k * 3) * 10;
    const fall = sstep(0.15, 1, k);
    const landX = PZ.x + Math.cos(a) * (40 + (i % 3) * 18) + (i - 3.5) * 8;
    const landY = 470 + Math.sin(a) * 16 + (i % 2) * 10;
    const x = lerp(PZ.x + Math.cos(a) * (pw * 0.3 + part), landX, fall);
    const y = lerp(PZ.y + Math.sin(a) * (pw * 0.3 + part) * 0.46, landY, fall * fall);
    const rot = 0.3 + fall * (i % 2 ? 1.6 : -1.3);
    // (the slice's tip at the pizza's middle: it turns round its own middle as it falls)
    const mx = Math.cos(a) * pw * 0.3;
    const my = Math.sin(a) * pw * 0.3;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.06);
    ctx.scale(1, lerp(SQ0, 0.56, fall));
    ctx.rotate(rot);
    ctx.translate(-mx, -my);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, pw / 2, a - TAU / 16, a + TAU / 16);
    ctx.closePath();
    ctx.clip();
    // its crust's edge under it, then its top
    ctx.fillStyle = '#6a3a1a';
    ctx.beginPath();
    ctx.arc(0, pw * 0.06, pw / 2, 0, TAU);
    ctx.fill();
    ctx.drawImage(img, -pw / 2, -pw / 2);
    ctx.restore();
  }
  ctx.restore();
}

/** The slices lying on the floor (once fallen) until the gust; their small shadows. */
function slicesShadow(ctx: Ctx, t: number): void {
  if (t < B.hold1 || t > RESET) return;
  groundShadow(ctx, PZ.x + 10, 478, 90, 12, 0.4 * sstep(B.hold1, B.fall1, t), '#040a08');
}

/** The cut stalks: whole before the cut; after it their tops slide down along the cut and topple away. */
function stalks(ctx: Ctx, P: Parts, t: number): void {
  P.stalks.forEach((s, i) => {
    const after = t > B.slash + 0.05 && t < RESET;
    ctx.drawImage(s.bot, s.x0, s.botY);
    if (!after) {
      ctx.drawImage(s.top, s.x0, s.y0);
      return;
    }
    const k = sat((t - B.hold1 - i * 0.05) / 1.3);
    const slide = sstep(B.slash + 0.05, B.hold1, t) * 16 + sstep(0, 0.4, k) * 6;
    const slope = (CUT.y1 - CUT.y0) / (CUT.x1 - CUT.x0);
    const dx = -slide;
    const dy = -slide * slope;
    const tip = sstep(0.25, 1, k) ** 2 * 1.3 * s.side;
    const drop = sstep(0.5, 1, k) ** 2 * 260;
    ctx.save();
    ctx.translate(CUTS[i].x + dx, s.cy + dy + drop);
    ctx.rotate(tip);
    ctx.translate(-CUTS[i].x, -s.cy);
    ctx.drawImage(s.top, s.x0, s.y0);
    ctx.restore();
  });
}

/** Tony and the sword: the sword held in his toes at guard, the flash of the cut, the follow-through, then turning it
 *  and sliding it down into the scabbard on the stalk at his side; a click and a glint. */
function tonyAndSword(ctx: Ctx, P: Parts, t: number): void {
  const T = TONY;
  // his stance: a crouch before the cut, a lunge with it (a hop towards the pizza), standing after
  const lunge = t > B.slash - 0.15 && t < B.slash + 0.6 ? Math.sin(((t - B.slash + 0.15) / 0.75) * Math.PI) : 0;
  const tilt = 0.14 * lunge + Math.sin(t * w(1.4)) * 0.012;
  const tx = T.x + lunge * 22;
  const lift = lunge * 30;
  groundShadow(ctx, tx + 12, T.y + 3, T.w * 0.56 * (1 - lunge * 0.2), 10, 0.9, '#020604');
  // the sword's turn round his toes' grip: at guard (raised high on his right, point up), whipped forward through
  // the cut, held out along the cut's line (up and right, the moon on its edge), then turned point down and slid
  // home into the scabbard on the stalk behind him
  const gx = tx + 34;
  const gy = T.y - 20 - lift * 2.2;
  const along = Math.atan2(CUT.y0 - CUT.y1, CUT.x0 - CUT.x1);
  let a: number;
  let sheathed = 0;
  if (t < B.slash - 0.15) a = -1.35 + Math.sin(t * w(2)) * 0.03;
  else if (t < B.slash + 0.05) a = lerp(-1.35, along + 0.3, sstep(B.slash - 0.15, B.slash + 0.05, t));
  else if (t < B.sheath0) a = along + 0.3 - sstep(B.slash + 0.05, B.slash + 0.4, t) * 0.75;
  else if (t < B.sheath1) {
    a = lerp(along - 0.45, -Math.PI / 2, sstep(B.sheath0, B.sheath0 + 0.4, t));
    sheathed = sstep(B.sheath0 + 0.4, B.sheath1, t);
  } else if (t < B.gust1) {
    a = -Math.PI / 2;
    sheathed = 1;
  } else {
    // drawn again behind the gust, back to guard
    const k = sstep(B.gust1, LOOP, t);
    a = lerp(-Math.PI / 2, -1.35, k);
    sheathed = 1 - sstep(0, 0.6, k);
  }
  // the scabbard hung on the stalk by its strap
  const sc = P.scabbard;
  ctx.save();
  const sway = t > B.sheath1 && t < B.gust1 ? Math.sin((t - B.sheath1) * 3.2) * Math.exp(-(t - B.sheath1) * 0.5) * 0.05 * (1 - sstep(B.gust0, B.gust1, t)) : 0;
  ctx.translate(SCAB.x, SCAB.y);
  ctx.rotate(-0.05 + sway);
  ctx.drawImage(sc, -15, -10);
  ctx.restore();
  ctx.strokeStyle = '#3a2418';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SCAB.x - 18, SCAB.y - 4);
  ctx.lineTo(SCAB.x + 8, SCAB.y + 6);
  ctx.stroke();
  const sw = P.sword;
  const drawSword = (x: number, y: number, ang: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.drawImage(sw, -42, -20);
    ctx.restore();
  };
  if (sheathed > 0) {
    // lifted over to the scabbard, point down, and slid in to the hilt
    const k = sstep(0, 0.45, sheathed);
    const sx = lerp(gx, SCAB.x - 2, k);
    const sy = lerp(gy, SCAB.y - 214, k) + sstep(0.45, 1, sheathed) * 176;
    ctx.save();
    if (sheathed > 0.45) {
      ctx.beginPath();
      ctx.rect(0, 0, W, SCAB.y - 4);
      ctx.clip();
    }
    drawSword(sx, sy, lerp(a, Math.PI / 2, k));
    ctx.restore();
    if (t > B.sheath1 - 0.05 && t < B.sheath1 + 0.45) star(ctx, SCAB.x, SCAB.y - 34, 16 * Math.sin(((t - B.sheath1 + 0.05) / 0.5) * Math.PI), '#f4fff8');
  } else {
    drawSword(gx, gy, a);
    // the moon running along the blade after the cut
    const gk = (t - B.slash - 0.1) / 0.8;
    if (gk > 0 && gk < 1) star(ctx, gx + Math.cos(a) * (30 + gk * 150), gy + Math.sin(a) * (30 + gk * 150), 10 * Math.sin(gk * Math.PI), '#f4fffa');
  }
  drawLitFoot(ctx, P.tony, { tilt, lift: 0, sx: 1 + lunge * 0.04, sy: 1 - lunge * 0.04 }, tx, T.y - lift, T.w);
}

/** The flash of the cut: a white arc along the cut line, wide and blinding for an instant, thinning to a hair. */
function slashArc(ctx: Ctx, t: number): void {
  const k = (t - (B.slash - 0.08)) / 0.6;
  if (k <= 0 || k >= 1) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // a crescent swept along the cut from his blade to the far side: its head racing ahead, its tail thinning
  const head = Math.min(1, k * 3.5);
  const tail = Math.max(0, k * 1.6 - 0.5);
  const fade = (1 - k) ** 1.5;
  const N = 24;
  for (const [wd, col, a] of [
    [26, '#7affe0', 0.25],
    [10, '#e8fff8', 0.7],
    [3, '#ffffff', 1],
  ] as [number, string, number][]) {
    ctx.fillStyle = rgba(col, a * fade);
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const u = lerp(tail, head, i / N);
      const x = lerp(CUT.x1 + 40, CUT.x0, u);
      const bow = Math.sin(u * Math.PI) * 14;
      const thick = Math.sin((i / N) * Math.PI) * wd * (1 - k * 0.5);
      ctx.lineTo(x, cutY(x) - bow - thick / 2);
    }
    for (let i = N; i >= 0; i--) {
      const u = lerp(tail, head, i / N);
      const x = lerp(CUT.x1 + 40, CUT.x0, u);
      const bow = Math.sin(u * Math.PI) * 14;
      const thick = Math.sin((i / N) * Math.PI) * wd * (1 - k * 0.5);
      ctx.lineTo(x, cutY(x) - bow + thick / 2);
    }
    ctx.closePath();
    ctx.fill();
  }
  // the grove lit for a blink
  ctx.fillStyle = rgba('#c8fff0', 0.22 * (1 - k) ** 4);
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/** Fireflies drifting low among the stalks, blinking (whole drifts and blinks a loop). */
function fireflies(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) {
    const ph = i * 2.3;
    const x = ((i * 97) % W) + Math.sin(t * w(0.5 + (i % 3) * 0.25) + ph) * 26;
    const y = 300 + ((i * 53) % 220) + Math.cos(t * w(0.75 + (i % 2) * 0.25) + ph) * 18;
    const on = 0.5 + 0.5 * Math.sin(t * w(1.5 + (i % 4) * 0.5) + ph);
    if (on < 0.2) continue;
    glowFast(ctx, x, y, 7, '#d8ff7a', 0.45 * on);
    ctx.fillStyle = rgba('#f4ffc0', on);
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }
  ctx.restore();
}

/** A hash: a number from 0 to 1 for a number (the falling leaves' lanes, the mist's banks). */
const hashX = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Where single leaves come down (x lanes clear of the near stalks, which are in front of everything), how far down the
 *  floor they land (deeper lanes land higher), and how many times each falls in a loop. */
const LEAF_FALLS: [number, number, number][] = [
  [104, 470, 2],
  [168, 500, 2],
  [214, 452, 1],
  [262, 488, 2],
  [298, 440, 2],
  [356, 462, 2],
  [400, 506, 2],
  [436, 448, 2],
  [130, 530, 1],
  [190, 476, 1],
  [240, 512, 2],
  [282, 456, 2],
  [384, 440, 1],
  [420, 530, 2],
];

/** One bamboo leaf at (x, y): long and narrow, a midrib, turned `ang`; `flip` (−1…1) its tumble (its width foreshortened,
 *  the moonlit top or the darker underside towards us). */
function fallingLeaf(ctx: Ctx, x: number, y: number, len: number, ang: number, flip: number, a: number): void {
  const wd = 5.6 * Math.max(0.18, Math.abs(flip));
  // (how much of its top is turned to us: blended through the edge-on moment, so nothing switches)
  const up = sstep(-0.35, 0.35, flip);
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate(x, y);
  ctx.rotate(ang);
  // (its face catching the moon as it turns to it)
  const shine = Math.max(0, flip) ** 4;
  ctx.fillStyle = mix('#5a8a52', mix('#a8d07e', '#e4fcc8', shine * 0.75), up);
  ctx.beginPath();
  ctx.moveTo(-len / 2, 0);
  ctx.quadraticCurveTo(-len * 0.1, -wd, len / 2, 0);
  ctx.quadraticCurveTo(-len * 0.1, wd, -len / 2, 0);
  ctx.fill();
  // (the moon on its upper edge, the midrib)
  ctx.strokeStyle = rgba(mix('#9ac8a8', '#e8fff0', up), 0.55 + shine * 0.4);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-len / 2, 0);
  ctx.quadraticCurveTo(-len * 0.1, -wd, len / 2, 0);
  ctx.stroke();
  ctx.strokeStyle = rgba('#1a3420', 0.5);
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(-len * 0.45, 0);
  ctx.lineTo(len * 0.45, 0);
  ctx.stroke();
  ctx.restore();
}

/** The grove never still: single leaves letting go up in the canopy and coming down through the moonlight all loop,
 *  tumbling and swaying side to side, landing on the litter and fading into it (whole falls a loop; the gust's own
 *  drift rides over them). */
function leafFall(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  LEAF_FALLS.forEach(([lx, land, n], i) => {
    const per = LOOP / n;
    const u = (((t + hashX(i * 3.1) * per) % per) + per) % per / per;
    const fall = 0.78;
    const sw = hashX(i * 7.7) * TAU;
    const len = 24 + hashX(i * 5.3) * 9;
    if (u < fall) {
      const k = u / fall;
      const y = lerp(-60, land, k);
      // (side to side as it comes down, tipping into each swing)
      const osc = 2 + (i % 2);
      const swing = Math.sin(k * TAU * osc + sw);
      const x = lx + swing * 16;
      const ang = 0.5 * Math.cos(k * TAU * osc + sw) + (i % 2 ? 0.3 : -0.3);
      // (settling flat, top up, as it comes to the floor)
      const flip = lerp(Math.cos(k * TAU * (3 + (i % 3)) + sw), 0.3, sstep(0.86, 1, k));
      fallingLeaf(ctx, x, y, len, ang, flip, Math.min(1, k * 10));
    } else {
      // landed: lying on the litter, settling into it
      const k = (u - fall) / (1 - fall);
      const x = lx + Math.sin(TAU * (2 + (i % 2)) + sw) * 16;
      fallingLeaf(ctx, x, land, len, (i % 2 ? 0.3 : -0.3) + 0.5 * Math.cos(sw), 0.3, 1 - sstep(0.2, 1, k));
    }
  });
  ctx.restore();
}

/** The night mist lying low over the floor, drifting slowly through the stalks, thickening and thinning, the moonlight
 *  in it (a whole crossing a loop). */
function floorMist(ctx: Ctx, t: number): void {
  const p = t / LOOP;
  ctx.save();
  for (let i = 0; i < 8; i++) {
    const h1 = hashX(i * 2.7 + 1);
    const rx = 120 + hashX(i * 6.1) * 90;
    // (wrapping well off the card either side, its soft edge with it)
    const x = -rx * 1.2 + ((h1 + p) % 1) * (W + rx * 2.4);
    const y = 372 + hashX(i * 4.3 + 2) * 150 + Math.sin(p * TAU * 2 + i) * 5;
    const a = 0.3 + 0.09 * Math.sin(p * TAU * (1 + (i % 3)) + h1 * 6);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.32);
    glowFast(ctx, 0, 0, rx, '#8ac8b0', a);
    ctx.restore();
  }
  ctx.restore();
}

/** The night wind's gust of leaves through the grove: a dense drift from the right, the scene put back under it. */
function gust(ctx: Ctx, t: number): void {
  const k = (t - B.gust0) / (B.gust1 + 0.2 - B.gust0);
  if (k <= 0 || k >= 1) return;
  // a veil of night mist carried with it
  ctx.fillStyle = rgba('#1e3a34', 0.4 * Math.sin(k * Math.PI));
  ctx.fillRect(0, 0, W, H);
  const r = rng(41);
  ctx.save();
  for (let i = 0; i < 110; i++) {
    // (every leaf's numbers drawn whether it shows or not, so each keeps its own from frame to frame)
    const sp = 0.7 + r() * 0.6;
    const off = r() * 0.6;
    const y = 60 + r() * 500 + Math.sin(k * 8 + i) * 16;
    const turn = r() < 0.5 ? 1 : -1;
    const col = r() < 0.5 ? '#4a7a40' : '#7a9a50';
    const len = 11 + r() * 8;
    const x = W + 80 - (k * sp * 1.6 - off) * (W + 200);
    if (x < -40 || x > W + 40) continue;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(x, y, len, 2.8, k * 12 * turn + i, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function star(ctx: Ctx, x: number, y: number, s: number, col: string): void {
  if (s <= 0.3) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x, y, s * 1.6, col, 0.5);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x + s * 0.18, y - s * 0.18);
  ctx.lineTo(x + s, y);
  ctx.lineTo(x + s * 0.18, y + s * 0.18);
  ctx.lineTo(x, y + s);
  ctx.lineTo(x - s * 0.18, y + s * 0.18);
  ctx.lineTo(x - s, y);
  ctx.lineTo(x - s * 0.18, y - s * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function scene(ctx: Ctx, t: number, live = false): void {
  const P = partsAt();
  if (live) floorMist(ctx, t);
  stalks(ctx, P, t);
  slicesShadow(ctx, t);
  pizza(ctx, P, t);
  tonyAndSword(ctx, P, t);
  // (every leaf lands on the floor nearer than Tony stands, so they come down in front of him and the pizza: one
  // coming down onto the fallen slices lies on them)
  if (live) leafFall(ctx, t);
  slashArc(ctx, t);
  fireflies(ctx, t);
  gust(ctx, t);
}

/** The still: the held beat just after the cut: the pizza hanging with the bright line across it, the bamboo cut, Tony
 *  in his follow-through. */
const STILL_T = 1.78;

export const EXCALIBUR_CARD: CardSceneSpec = {
  id: 'excalibur',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 300, y: 196, r: 108 },
  row: { x: 60, y: 110, w: 400, h: 310 },
  budget: 4.75 * 1048576,
  layers: [
    { id: 'sky', depth: 0.9, box: { x: 0, y: 0, w: W, h: HZ + 40 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'far', depth: 0.9, box: { x: 0, y: 0, w: W, h: HZ + 50 }, draw: (ctx, r) => farGrove(ctx, r) },
    { id: 'ground', depth: 0.5, box: { x: 0, y: HZ + 30, w: W, h: H - HZ - 30 }, draw: (ctx, r) => ground(ctx, r) },
    { id: 'near', depth: 0.5, box: { x: 0, y: 0, w: W, h: H }, draw: (ctx, r) => nearGrove(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.45, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#c8f0e8', 0.05, { warm: '#e8ffd8', cool: '#1a3a5a', a: 0.12 }),
  shade: cardVignette({ frame: 'full' }, 0.45, '#020806', 0.5),
};

registerCardScene(EXCALIBUR_CARD, (k) => {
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
      ctx.save();
      ctx.translate(...k.shift(0.45));
      scene(ctx, t, true);
      ctx.restore();
    },
  };
});
