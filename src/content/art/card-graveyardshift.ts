// Graveyard Shift's card (Legendary: full art, layered, tilting): whack-a-grave (batch 5's concept gate, GS1). A
// churchyard on a hill at midnight, low among the graves: a violet sky with a thin moon, the old church on the hill
// behind with its clock lit and its windows glowing, crooked headstones in rows running down to us, fog lying between
// them. The night watchman (a foot with a lantern hooked on his toes and a peel gripped in them) is on his rounds:
// skeleton feet pop up out of the graves like moles and he bonks each one back down (a puff of bone dust, sparks,
// stars), faster and faster; the clock strikes midnight and all four pop at once, he spins round bonking them; then one
// sneaks up out of the grave behind him, and he gets that one too. Late Menu: the smack, the night shift.
//
// Far to near: the sky and the moon (0.95), the hill and the church (0.85), the graves (0.4); live: the clock's glow
// and its strikes, the fog, the watchman, his lantern's light, the skeletons, the bonks.

import { PEEL_HEAD, type PeelLook, drawPeelSkin } from '../../art/peelArt';
import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { billows, dizzy } from '../../art/scene/fx';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly } from '../../art/scene/paint';
import { cloud, stars } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { pose, vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('graveyardshift');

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
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The hill's crest (where the churchyard's far edge meets the sky) and the moon. */
const HILL = 214;
const MOON = { x: 96, y: 58 };
/** The church's clock face on its tower. */
const CLOCK = { x: 430, y: 112, r: 15 };

// ——— the sky, the hill and the church ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HILL + 20);
  g.addColorStop(0, '#120c2e');
  g.addColorStop(0.55, '#2e1e58');
  g.addColorStop(1, '#5a3a7a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HILL + 20);
  stars(ctx, r, { x: 0, y: 0, w: W, h: 170 }, 70, '#e8e0ff');
  // a thin crescent moon, its glow, its old moon's ashen disc
  glowFast(ctx, MOON.x, MOON.y, 70, '#b8a8ff', 0.25);
  ctx.fillStyle = rgba('#3a3060', 0.9);
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, 15, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, 15, 0, TAU);
  ctx.clip();
  ctx.fillStyle = '#f4ecff';
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, 15, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3a3060';
  ctx.beginPath();
  ctx.arc(MOON.x + 7, MOON.y - 3, 14, 0, TAU);
  ctx.fill();
  ctx.restore();
  // ragged violet clouds drifting under it, their edges silvered
  for (const [x, y, cw, ch] of [
    [200, 92, 220, 22],
    [500, 60, 180, 18],
    [60, 140, 200, 16],
  ] as [number, number, number, number][]) {
    cloud(ctx, r, x, y, cw, ch, { kind: 'stratus', lit: '#b8a8e8', body: '#3e2e6a', shadow: '#1e1640', sunX: MOON.x, sunY: MOON.y, rim: 0.8, a: 0.8 });
  }
}

/** The hill's crest, the church on it (nave, a buttressed tower with its spire, the clock face lit warm, windows
 *  glowing), a dead tree on the left, yews; all a deep silhouette against the sky, edged by the moon. */
function hill(ctx: Ctx, r: R): void {
  // the hill
  const hp = new Path2D();
  hp.moveTo(-10, HILL + 4);
  for (let x = -10; x <= W + 10; x += 10) hp.lineTo(x, HILL - Math.sin((x / W) * Math.PI) * 14 - 8 + vnoise(x / 30, 2, 5) * 6);
  hp.lineTo(W + 10, H);
  hp.lineTo(-10, H);
  hp.closePath();
  ctx.fillStyle = '#1c1430';
  ctx.fill(hp);
  // the church: nave, porch, tower and spire
  const ch = new Path2D();
  ch.moveTo(286, HILL - 6);
  ch.lineTo(286, 160);
  ch.lineTo(330, 132);
  ch.lineTo(392, 132);
  ch.lineTo(392, 150);
  ch.lineTo(406, 150);
  ch.lineTo(406, 74);
  ch.lineTo(430, 22);
  ch.lineTo(454, 74);
  ch.lineTo(454, HILL - 10);
  ch.closePath();
  ctx.fillStyle = '#140e24';
  ctx.fill(ch);
  // its stones: courses faintly in the moonlight on the side towards it
  ctx.save();
  ctx.clip(ch);
  texture(ctx, 'stone', 'alpha', { x: 280, y: 20, w: 180, h: 200 }, { scale: 60, alpha: 0.4 });
  ctx.strokeStyle = rgba('#3a2e5a', 0.5);
  ctx.lineWidth = 0.6;
  for (let y = 80; y < HILL; y += 7) {
    ctx.beginPath();
    ctx.moveTo(280, y);
    ctx.lineTo(460, y);
    ctx.stroke();
  }
  ctx.restore();
  // the moon's edge on its left-facing edges
  ctx.strokeStyle = rgba('#a898d8', 0.6);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(286, HILL - 6);
  ctx.lineTo(286, 160);
  ctx.lineTo(330, 132);
  ctx.moveTo(406, 150);
  ctx.lineTo(406, 74);
  ctx.lineTo(430, 22);
  ctx.stroke();
  // the spire's cross
  ctx.fillStyle = '#140e24';
  ctx.fillRect(428.5, 8, 3, 16);
  ctx.fillRect(424, 12, 12, 3);
  // windows: tall lancets glowing warm and coloured (a service of candles inside)
  for (const [x, y, ww, hh] of [
    [298, 168, 8, 22],
    [318, 160, 8, 26],
    [340, 154, 8, 28],
    [362, 154, 8, 28],
    [416, 150, 10, 30],
  ] as [number, number, number, number][]) {
    glowFast(ctx, x + ww / 2, y + hh / 2, 18, '#ffb050', 0.35);
    const wg = ctx.createLinearGradient(0, y, 0, y + hh);
    wg.addColorStop(0, '#ffd070');
    wg.addColorStop(0.5, '#e86a3a');
    wg.addColorStop(1, '#7a3aa8');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(x, y + hh);
    ctx.lineTo(x, y + ww / 2);
    ctx.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0);
    ctx.lineTo(x + ww, y + hh);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#140e24', 0.8);
    ctx.fillRect(x + ww / 2 - 0.5, y + 2, 1, hh - 2);
  }
  // the clock face: a lit dial, its numerals, its hands near twelve, a stone surround
  ctx.fillStyle = '#2a2040';
  ctx.beginPath();
  ctx.arc(CLOCK.x, CLOCK.y, CLOCK.r + 4, 0, TAU);
  ctx.fill();
  const cg = ctx.createRadialGradient(CLOCK.x - 3, CLOCK.y - 3, 2, CLOCK.x, CLOCK.y, CLOCK.r);
  cg.addColorStop(0, '#fff4c8');
  cg.addColorStop(1, '#e8b860');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(CLOCK.x, CLOCK.y, CLOCK.r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3a2410';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.fillRect(CLOCK.x + Math.sin(a) * (CLOCK.r - 3) - 0.8, CLOCK.y - Math.cos(a) * (CLOCK.r - 3) - 0.8, 1.6, 1.6);
  }
  ctx.strokeStyle = '#2a1808';
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(CLOCK.x, CLOCK.y);
  ctx.lineTo(CLOCK.x - 1, CLOCK.y - CLOCK.r * 0.55);
  ctx.moveTo(CLOCK.x, CLOCK.y);
  ctx.lineTo(CLOCK.x - 2, CLOCK.y - CLOCK.r * 0.82);
  ctx.stroke();
  // a dead tree on the hill's left: a trunk and twisting branches, black against the sky
  ctx.strokeStyle = '#0e0a1a';
  ctx.lineCap = 'round';
  const branch = (x: number, y: number, a: number, len: number, wd: number, d: number) => {
    const x1 = x + Math.cos(a) * len;
    const y1 = y + Math.sin(a) * len;
    ctx.lineWidth = wd;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo((x + x1) / 2 + (r() - 0.5) * len * 0.4, (y + y1) / 2, x1, y1);
    ctx.stroke();
    if (d > 0) {
      branch(x1, y1, a - 0.4 - r() * 0.4, len * 0.7, wd * 0.62, d - 1);
      branch(x1, y1, a + 0.3 + r() * 0.4, len * 0.66, wd * 0.6, d - 1);
    }
  };
  branch(150, HILL - 2, -Math.PI / 2 - 0.1, 44, 7, 4);
  // yews: dark rounded cones by the church
  for (const [x, hh] of [
    [268, 46],
    [470, 56],
    [500, 40],
  ] as [number, number][]) {
    ctx.fillStyle = '#100c1e';
    ctx.beginPath();
    ctx.moveTo(x - 14, HILL - 4);
    ctx.quadraticCurveTo(x - 16, HILL - hh * 0.6, x, HILL - hh);
    ctx.quadraticCurveTo(x + 16, HILL - hh * 0.6, x + 14, HILL - 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#8a7ab8', 0.4);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 14, HILL - 4);
    ctx.quadraticCurveTo(x - 16, HILL - hh * 0.6, x, HILL - hh);
    ctx.stroke();
  }
}

// ——— the churchyard ———

/** The ground falling towards us from the hill: dark turf, paths, its own hollows; the moonlight across it from the
 *  left, cooler and deeper towards us. */
function ground(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, HILL, 0, H);
  g.addColorStop(0, '#2a2040');
  g.addColorStop(0.5, '#1e1830');
  g.addColorStop(1, '#120e1e');
  ctx.fillStyle = g;
  ctx.fillRect(0, HILL - 4, W, H - HILL + 4);
  // the moon's light lying across the turf in soft bands, hollows dark between
  for (let i = 0; i < 9; i++) {
    const y = HILL + 10 + i * 44 + r() * 10;
    softly(ctx, { x: -40, y: y - 20, w: W + 80, h: 50 }, (c) => {
      c.fillStyle = rgba('#5a4a8a', 0.18);
      c.beginPath();
      c.ellipse(120 + r() * 320, y, 260, 10 + i * 1.5, 0, 0, TAU);
      c.fill();
    }, 0.3);
  }
  // grass: tufts of a few curved blades, the moon on the tips of some, more and bigger towards us
  for (let i = 0; i < 170; i++) {
    const y = HILL + r() ** 0.7 * (H - HILL);
    const x = r() * W;
    const s = 0.8 + (y - HILL) * 0.01;
    const n = 3 + Math.floor(r() * 3);
    for (let j = 0; j < n; j++) {
      const lean = (j - n / 2) * 0.35 + (r() - 0.5) * 0.3;
      const len = (3 + r() * 3) * s;
      ctx.strokeStyle = rgba(r() < 0.25 ? '#5a4a8a' : '#241e3a', 0.8);
      ctx.lineWidth = Math.max(0.5, s * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + j * 0.8 * s, y);
      ctx.quadraticCurveTo(x + j * 0.8 * s + lean * len * 0.3, y - len * 0.6, x + j * 0.8 * s + lean * len, y - len);
      ctx.stroke();
    }
  }
  // the path winding down from the church
  ctx.fillStyle = rgba('#2e2644', 0.55);
  ctx.beginPath();
  ctx.moveTo(300, HILL + 2);
  ctx.bezierCurveTo(290, 300, 210, 420, 230, H + 10);
  ctx.lineTo(330, H + 10);
  ctx.bezierCurveTo(300, 420, 320, 300, 316, HILL + 2);
  ctx.closePath();
  ctx.fill();
}

/** A headstone: a slab with a rounded or pointed top (or a cross), leaning, mossy and weathered, the moon on its left
 *  edge, its contact shadow and its grave's mound in front. */
function headstone(ctx: Ctx, r: R, x: number, y: number, s: number, kind: number, lean: number): void {
  const hw = 15 * s;
  const hh = 34 * s;
  groundShadow(ctx, x + hw * 0.6, y + 2, hw * 1.4, 3 * s, 0.45, '#06040c');
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  const p = new Path2D();
  if (kind === 2) {
    // a cross
    p.rect(-hw * 0.2, -hh * 1.15, hw * 0.4, hh * 1.15);
    p.rect(-hw * 0.7, -hh * 0.9, hw * 1.4, hw * 0.38);
  } else {
    p.moveTo(-hw, 0);
    p.lineTo(-hw, -hh * 0.72);
    if (kind === 0) p.arc(0, -hh * 0.72, hw, Math.PI, 0);
    else {
      p.lineTo(-hw * 0.5, -hh);
      p.lineTo(hw * 0.5, -hh);
    }
    p.lineTo(hw, -hh * 0.72);
    p.lineTo(hw, 0);
    p.closePath();
  }
  const g = ctx.createLinearGradient(-hw, 0, hw, 0);
  g.addColorStop(0, '#8a80a8');
  g.addColorStop(0.35, '#5a5276');
  g.addColorStop(1, '#2a2440');
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  texture(ctx, 'stone', p, { x: -hw * 1.5, y: -hh * 1.3, w: hw * 3, h: hh * 1.4 }, { scale: 40 * s, alpha: 0.5 });
  // moss and lichen at its foot and on its top
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = rgba(i % 2 ? '#4a6a3a' : '#7a8a5a', 0.35);
    ctx.beginPath();
    ctx.ellipse((r() - 0.5) * hw * 1.8, -r() * hh * 0.2, (2 + r() * 4) * s, (1 + r() * 2) * s, 0, 0, TAU);
    ctx.fill();
  }
  // an inscription's worn lines
  if (kind !== 2) {
    ctx.fillStyle = rgba('#1a1428', 0.5);
    for (let i = 0; i < 3; i++) ctx.fillRect(-hw * 0.55, -hh * (0.6 - i * 0.14), hw * (1.1 - i * 0.2), Math.max(0.6, 1.2 * s));
  }
  ctx.restore();
  ctx.strokeStyle = rgba('#c8b8f0', 0.55);
  ctx.lineWidth = Math.max(0.6, 1.1 * s);
  ctx.beginPath();
  ctx.moveTo(-hw, 0);
  ctx.lineTo(-hw, -hh * 0.72);
  ctx.stroke();
  ctx.strokeStyle = rgba('#0a0814', 0.8);
  ctx.lineWidth = Math.max(0.5, 0.8 * s);
  ctx.stroke(p);
  ctx.restore();
}

/** A grave's mound of earth in front of its stone: turned soil, a few clods, grass round its edge. */
function mound(ctx: Ctx, r: R, x: number, y: number, s: number, fresh: boolean): void {
  const mw = 30 * s;
  const mh = 8 * s;
  const g = ctx.createLinearGradient(0, y - mh, 0, y + mh);
  g.addColorStop(0, fresh ? '#5a4238' : '#3a3048');
  g.addColorStop(1, '#1a1220');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, mw, mh, 0, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = rgba('#6a5248', 0.7);
    ctx.beginPath();
    ctx.arc(x + (r() - 0.5) * mw * 1.6, y + (r() - 0.6) * mh, (1 + r() * 2) * s, 0, TAU);
    ctx.fill();
  }
}

/** The popping graves: where each skeleton comes up (the sole's line at ground level) and its size. */
const GRAVES: { x: number; y: number; s: number }[] = [
  { x: 118, y: 306, s: 0.95 },
  { x: 432, y: 300, s: 0.92 },
  { x: 168, y: 254, s: 0.74 },
  { x: 388, y: 250, s: 0.74 },
  { x: 352, y: 232, s: 0.7 },
  { x: 64, y: 500, s: 1.3 },
  { x: 498, y: 508, s: 1.35 },
];

/** The churchyard's headstones (still): rows running down to us, crooked, some crosses; the popping graves' stones
 *  among them, their mounds fresh-turned. */
function graves(ctx: Ctx, r: R): void {
  const stones: [number, number, number, number, number][] = [];
  // the rows, far to near
  for (const [y, s, n] of [
    [232, 0.5, 7],
    [258, 0.62, 6],
    [290, 0.8, 5],
    [340, 1.0, 4],
    [420, 1.3, 3],
    [540, 2.0, 3],
  ] as [number, number, number][]) {
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5 + (r() - 0.5) * 0.4) / n) * W;
      // (the text's lane under the middle of the card kept clear of the near stones)
      if (y > 330 && x > 130 && x < 430) continue;
      stones.push([x, y + (r() - 0.5) * 8, s, Math.floor(r() * 3), (r() - 0.5) * 0.3]);
    }
  }
  for (const g of GRAVES) stones.push([g.x + 4, g.y - 6 * g.s, g.s, 0, (r() - 0.5) * 0.2]);
  stones.sort((a, b) => a[1] - b[1]);
  for (const [x, y, s, kind, lean] of stones) {
    headstone(ctx, r, x, y, s, kind, lean);
    const pop = GRAVES.find((g) => Math.abs(g.x + 4 - x) < 1);
    mound(ctx, r, x - 2, y + 10 * s, s, !!pop);
  }
  // an iron railing along the far side under the church
  ctx.strokeStyle = rgba('#0e0a1a', 0.9);
  ctx.lineWidth = 1.2;
  for (let x = 10; x < W; x += 9) {
    const y = HILL + 6 + Math.sin(x / 90) * 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 14);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(10, HILL - 2);
  ctx.lineTo(W, HILL - 2);
  ctx.stroke();
}

// ——— the live parts ———

/** The watchman: the lantern on his toes warming his front and the ground, the moon's cool rim from behind left. */
const WATCH_LIGHT: FootLight = {
  key: { from: [0.4, 1], lit: '#ffe0b0', shade: '#7a6aa8' },
  wash: '#e8e0f8',
  bounce: { col: '#ffb060', a: 0.3, h: 0.5 },
  rims: [{ from: [-0.8, -0.6], col: '#c8b8ff', a: 0.6, w: 2.5 }],
  fade: [330, 240],
};
/** The skeletons: bone-white in the moonlight, the lantern's warmth when near. */
const BONE_LIGHT: FootLight = {
  key: { from: [-0.7, -0.7], lit: '#ffffff', shade: '#b0a8d0' },
  rims: [
    { from: [-0.8, -0.6], col: '#ffffff', a: 0.8, w: 2.4 },
    { from: [0.8, 0.6], col: '#ffc080', a: 0.4, w: 1.6 },
  ],
  fade: [280, 200],
};
const WATCH = { id: 'bob', w: 92, x: 270, y: 326 };
const SKEL_IDS = ['hoplite'];
const SKEL_W = 104;

interface Parts {
  watch: LitFoot;
  skel: LitFoot[];
  peel: HTMLCanvasElement;
  puffs: HTMLCanvasElement[];
  fog: HTMLCanvasElement[];
}
const partsC = C.slot<Parts>();

const PEEL: PeelLook = {
  shape: 'round',
  head: ['#f0c48a', '#d9a066', '#8a5a2a'],
  handle: ['#c08a50', '#6a4220'],
  pattern: 'grain',
  patternColor: '#7a4a22',
  trail: '#f6cf94',
  seed: 'graveyardpeel',
};
const PEEL_K = 0.38;

function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const watch = yield* litFootSteps(WATCH.id, pose({ curl: 0.2 }), WATCH.w, { leg: 140, light: WATCH_LIGHT });
  const skel: LitFoot[] = [];
  for (const id of SKEL_IDS) skel.push(yield* litFootSteps(id, pose({ curl: -0.2, wiggle: [0.3, -0.3, 0.3, -0.2, 0.3] }), SKEL_W, { leg: 120, light: BONE_LIGHT }));
  const src = drawPeelSkin(PEEL);
  const [peel, px] = makeCanvas(Math.round(src.width * PEEL_K), Math.round(src.height * PEEL_K));
  px.drawImage(src, 0, 0, peel.width, peel.height);
  yield;
  return (partsC.v = { watch, skel, peel, puffs: billows('#f4f0ff', true), fog: billows('#8a7ab8', true) });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The pops: which grave, when it comes up, when it's bonked. Slow at first, faster and faster; at midnight all four
 *  at once; then the sneak from the grave behind him. */
const POPS: [number, number, number][] = [
  [0, 0.35, 1.05],
  [1, 1.35, 1.95],
  [2, 2.2, 2.7],
  [3, 2.95, 3.38],
  [0, 3.55, 3.88],
  [1, 4.0, 4.28],
  [2, 4.38, 4.62],
  [3, 4.7, 4.92],
  [0, 5.55, 5.82],
  [1, 5.55, 5.98],
  [2, 5.55, 6.14],
  [3, 5.55, 6.3],
  [4, 6.45, 7.32],
];
/** The two in the near corners peek up on their own and duck back when he looks their way (no bonk). */
const PEEKS: [number, number, number][] = [
  [5, 0.9, 2.2],
  [6, 2.0, 3.4],
  [5, 3.6, 4.8],
  [6, 4.6, 6.0],
  [5, 5.6, 7.0],
  [6, 6.6, 7.8],
];
/** The clock strikes twelve (its bell's rings over the tower): the first stroke. */
const STRIKE = 5.25;

/** A skeleton at a grave at t: how far up out of the ground (0…1), its rattle, its squash as it's bonked. */
function popAt(p: [number, number, number], t: number): { up: number; rattle: number; squash: number } | null {
  const [, t0, tb] = p;
  if (t < t0 || t > tb + 0.35) return null;
  const rise = sstep(t0, t0 + 0.22, t);
  const down = t > tb ? sstep(tb, tb + 0.28, t) : 0;
  const squash = t > tb && t < tb + 0.12 ? Math.sin(((t - tb) / 0.12) * Math.PI) : 0;
  return { up: rise * (1 - down), rattle: t < tb ? Math.sin(t * w(31)) : 0, squash };
}

/** The watchman at t: where he is (he hops to the grave he's about to bonk), his lean into the swing, the peel's
 *  angle (raised back, then down on the bonk). */
function watchAt(t: number): { x: number; y: number; tilt: number; peel: number; side: number; target: [number, number] } {
  // the next bonk coming, and the one just done: he turns to the next once his follow-through is over (sooner when the
  // next comes quickly); after the last he stays put and the walk home below takes him back
  const idx = POPS.findIndex((p, i) => p[2] + followThrough(i) >= t);
  const prev = idx > 0 ? POPS[idx - 1] : idx < 0 ? POPS[POPS.length - 1] : null;
  const next = idx >= 0 ? POPS[idx] : POPS[POPS.length - 1];
  // (where he stands to bonk a grave: beside it, near enough to swing; the one behind him from where he is)
  const stand = (p: [number, number, number]) => {
    const g = GRAVES[p[0]];
    if (p[0] === 4) return { x: WATCH.x, y: WATCH.y };
    const side = Math.sign(g.x - WATCH.x);
    return { x: g.x - side * (p[0] < 2 ? 96 : 84), y: p[0] < 2 ? WATCH.y : WATCH.y - 14 };
  };
  const a = prev ? stand(prev) : { x: WATCH.x, y: WATCH.y };
  const b = idx >= 0 ? stand(next) : a;
  const t0 = prev ? prev[2] + followThrough(POPS.indexOf(prev)) : 0;
  const t1 = Math.max(t0 + 0.1, next[2] - 0.24);
  const k = sstep(t0, t1, t);
  const hop = Math.sin(sat((t - t0) / (t1 - t0)) * Math.PI) * 14 * (Math.hypot(b.x - a.x, b.y - a.y) > 8 ? 1 : 0.3);
  // at the loop's end he walks back to where he started
  const home = sstep(7.5, LOOP, t);
  const x = lerp(lerp(a.x, b.x, k), WATCH.x, home);
  const y = lerp(lerp(a.y, b.y, k), WATCH.y, home) - hop * (1 - home);
  // (the grave he's after; on the walk home he turns to the loop's first, so the loop comes round without a jump)
  const aim = (p: [number, number, number]): [number, number] => [GRAVES[p[0]].x, GRAVES[p[0]].y - SKEL_W * GRAVES[p[0]].s * 0.36];
  const now = aim(next);
  const first = aim(POPS[0]);
  const target: [number, number] = [lerp(now[0], first[0], home), lerp(now[1], first[1], home)];
  const side = lerp(Math.sign(now[0] - x) || 1, Math.sign(first[0] - WATCH.x) || 1, home);
  // the swing: 0 raised behind him, 1 down on the skeleton's head (a little past it, then back up)
  const dt = t - next[2];
  const swing = dt < -0.3 ? 0 : dt < 0 ? sstep(-0.3, 0, dt) ** 2 * 1.08 : 1.08 - sstep(0.05, 0.4, dt) * 1.08;
  const startle = next[0] === 4 ? sstep(6.95, 7.05, t) * (1 - sstep(7.4, 7.6, t)) : 0;
  return { x, y, tilt: side * (0.04 + swing * 0.08) + Math.sin(t * w(1.5)) * 0.02 - startle * 0.12, peel: swing * (1 - home), side, target };
}

/** How long after bonk i he keeps on that grave: his follow-through, cut short when the next bonk is close. */
const followThrough = (i: number) => (i + 1 < POPS.length ? Math.min(0.4, (POPS[i + 1][2] - POPS[i][2]) * 0.5) : 0.4);
/** How long a bonk's puff and stars last (the last one gone before the loop wraps). */
const bonkLife = (p: [number, number, number]) => Math.min(0.8, LOOP - p[2] - 0.02);

/** The bonk where the peel lands: a puff of bone dust, sparks and a star. */
function bonk(ctx: Ctx, P: Parts, x: number, y: number, k: number, s: number): void {
  if (k <= 0 || k >= 1) return;
  ctx.save();
  for (let j = 0; j < 6; j++) {
    const a = -Math.PI * (0.1 + (j / 5) * 0.8);
    const d = (10 + k * 30) * s;
    const rr = (8 + k * 12) * s;
    ctx.globalAlpha = (1 - k) * 0.85;
    ctx.drawImage(P.puffs[j % 4], x + Math.cos(a) * d - rr, y + Math.sin(a) * d * 0.7 - rr, rr * 2, rr * 2);
  }
  ctx.globalAlpha = 1 - k;
  ctx.strokeStyle = '#ffe680';
  ctx.lineWidth = 2 * s;
  ctx.lineCap = 'round';
  for (let j = 0; j < 7; j++) {
    const a = (j / 7) * TAU + 0.3;
    const r0 = (8 + k * 20) * s;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * 0.8);
    ctx.lineTo(x + Math.cos(a) * (r0 + 9 * s), y + Math.sin(a) * (r0 + 9 * s) * 0.8);
    ctx.stroke();
  }
  // the star
  const ss = 16 * s * (0.6 + sstep(0, 0.15, k) * 0.5);
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = '#7a3a0a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let j = 0; j < 10; j++) {
    const a = -Math.PI / 2 + (j * Math.PI) / 5;
    const rr = j % 2 ? ss * 0.45 : ss;
    ctx.lineTo(x + Math.cos(a) * rr, y - 10 * s + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** A skeleton coming up out of its grave (cut off at the ground), clods of earth thrown up as it breaks out. */
function skeleton(ctx: Ctx, P: Parts, gi: number, i: number, st: { up: number; rattle: number; squash: number }): void {
  const g = GRAVES[gi];
  const fw = SKEL_W * g.s;
  const img = P.skel[i % P.skel.length];
  ctx.save();
  ctx.beginPath();
  ctx.rect(g.x - fw, g.y - fw * 3, fw * 2, fw * 3);
  ctx.clip();
  // (it claws its way out toes first, like a hand out of a grave: its bony toes up, splayed, the rest of it, shield
  // and greave, still in the earth)
  // (the near corners' have more room: further out)
  const out = st.up * fw * (gi >= 5 ? 0.4 : 0.31) * (1 - st.squash * 0.45);
  ctx.translate(g.x + st.rattle * 1.5, g.y + 2 - out);
  ctx.rotate(Math.PI + st.rattle * 0.08);
  drawLitFoot(ctx, img, { tilt: 0, lift: 0, sx: 1 + st.squash * 0.2, sy: 1 - st.squash * 0.2 }, 0, 0, fw, SKEL_W);
  ctx.restore();
  // the earth breaking as it comes up: clods flung out
  if (st.up > 0.05 && st.up < 0.98) {
    ctx.fillStyle = '#4a3630';
    for (let j = 0; j < 6; j++) {
      const a = -Math.PI * (0.15 + (j / 5) * 0.7);
      const d = st.up * 26 * g.s;
      ctx.beginPath();
      ctx.arc(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d * 0.8 + st.up * st.up * 10, 2.2 * g.s, 0, TAU);
      ctx.fill();
    }
  }
  // the hole it comes out of (in front of its foot)
  ctx.fillStyle = rgba('#0a0608', 0.8);
  ctx.beginPath();
  ctx.ellipse(g.x, g.y + 1, fw * 0.5 * Math.min(1, st.up * 3 + 0.3), 4 * g.s, 0, 0, TAU);
  ctx.fill();
}

/** The lantern hooked on his big toe: a brass hurricane lantern, its glass, its flame flickering, and its light. */
function lantern(ctx: Ctx, x0: number, y0: number, t: number): void {
  const fl = 0.85 + Math.sin(t * w(13)) * 0.06 + Math.sin(t * w(29) + 1) * 0.05;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x0, y0 + 12, 90 * fl, '#ffaa50', 0.45);
  ctx.restore();
  ctx.save();
  ctx.translate(x0, y0);
  ctx.scale(2, 2);
  const x = 0;
  const y = 0;
  // the bail over his toe
  ctx.strokeStyle = '#3a2a14';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, y - 6, 6, Math.PI, 0);
  ctx.stroke();
  // the cap and base
  ctx.fillStyle = '#7a5a28';
  ctx.fillRect(x - 6, y - 6, 12, 4);
  ctx.fillRect(x - 7, y + 14, 14, 4);
  // the glass globe with the flame
  const gg = ctx.createRadialGradient(x, y + 7, 1, x, y + 6, 9);
  gg.addColorStop(0, '#fff8d8');
  gg.addColorStop(0.4, rgba('#ffc060', 0.9));
  gg.addColorStop(1, rgba('#c86a2a', 0.6));
  ctx.fillStyle = gg;
  ctx.beginPath();
  ctx.ellipse(x, y + 6, 6, 8, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#4a3418';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 2);
  ctx.lineTo(x - 6, y + 14);
  ctx.moveTo(x + 6, y - 2);
  ctx.lineTo(x + 6, y + 14);
  ctx.stroke();
  ctx.restore();
}

/** Fog lying low between the graves, drifting (whole drifts a loop). */
function fog(ctx: Ctx, P: Parts, t: number, y0: number, y1: number): void {
  ctx.save();
  for (let i = 0; i < 14; i++) {
    const y = lerp(y0, y1, hash(i * 3));
    const s = 0.6 + (y - HILL) / 260;
    const span = W + 240;
    const x = ((hash(i) * span + (t / LOOP) * span * (i % 2 ? 1 : -1)) % span + span) % span - 120;
    ctx.globalAlpha = 0.28;
    ctx.drawImage(P.fog[i % 4], x - 90 * s, y - 14 * s, 180 * s, 28 * s);
  }
  ctx.restore();
}

/** The clock striking: the dial flaring, rings of its bell spreading off the tower. */
function strike(ctx: Ctx, t: number): void {
  for (let n = 0; n < 3; n++) {
    const k = (t - STRIKE - n * 0.32) / 0.9;
    if (k <= 0 || k >= 1) continue;
    ctx.strokeStyle = rgba('#ffe0a0', 0.6 * (1 - k));
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(CLOCK.x, CLOCK.y, CLOCK.r + 6 + k * 50, -Math.PI * 0.9, -Math.PI * 0.1);
    ctx.stroke();
  }
  const fl = sstep(STRIKE - 0.05, STRIKE + 0.1, t) * (1 - sstep(STRIKE + 0.8, STRIKE + 1.4, t));
  if (fl > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, CLOCK.x, CLOCK.y, 60, '#ffd070', 0.7 * fl);
    // (midnight's first stroke: a pulse of the dial's light over the churchyard)
    const k = sat((t - STRIKE) / 0.5);
    if (k > 0 && k < 1) {
      ctx.fillStyle = rgba('#b8a0ff', 0.12 * (1 - k));
      ctx.fillRect(0, 0, W, HILL + 40);
    }
    ctx.restore();
  }
}

function scene(ctx: Ctx, t: number): void {
  const P = partsAt();
  strike(ctx, t);
  fog(ctx, P, t, HILL + 10, 300);
  const wt = watchAt(t);
  // what to draw, back to front: the skeletons at their graves, the watchman
  const items: [number, () => void][] = [];
  POPS.forEach((p, i) => {
    const st = popAt(p, t);
    if (!st) return;
    const g = GRAVES[p[0]];
    items.push([g.y, () => skeleton(ctx, P, p[0], i, st)]);
  });
  PEEKS.forEach((p, i) => {
    const [, t0, t1] = p;
    if (t < t0 || t > t1) return;
    // (up slowly, a look round, down quick)
    const up = sstep(t0, t0 + 0.4, t) * (1 - sstep(t1 - 0.2, t1, t)) * 0.8;
    const g = GRAVES[p[0]];
    items.push([g.y, () => skeleton(ctx, P, p[0], i + 1, { up, rattle: Math.sin(t * w(4)) * 0.6, squash: 0 })]);
  });
  items.push([
    wt.y,
    () => {
      // his lantern's light on the ground round him
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const lg = ctx.createRadialGradient(wt.x + 20, wt.y, 4, wt.x + 20, wt.y, 110);
      lg.addColorStop(0, rgba('#ff9a40', 0.28));
      lg.addColorStop(1, rgba('#ff9a40', 0));
      ctx.fillStyle = lg;
      ctx.fillRect(wt.x - 100, wt.y - 110, 240, 190);
      ctx.restore();
      groundShadow(ctx, wt.x - 6, wt.y + 2, WATCH.w * 0.46, 5, 0.6, '#06040c');
      // the peel in his toes, swung towards the grave he's after
      peelIn(ctx, P, wt.x + wt.side * WATCH.w * 0.2, wt.y - 12, wt.side, wt.peel, wt.target);
      drawLitFoot(ctx, P.watch, { tilt: wt.tilt, lift: 0, sx: 1, sy: 1 }, wt.x, wt.y, WATCH.w);
      lantern(ctx, wt.x - wt.side * WATCH.w * 0.3, wt.y - 22, t);
    },
  ]);
  items.sort((a, b) => a[0] - b[0]);
  for (const [, d] of items) d();
  // the bonks
  POPS.forEach((p) => {
    const g = GRAVES[p[0]];
    const k = (t - p[2]) / bonkLife(p);
    bonk(ctx, P, g.x, g.y - SKEL_W * g.s * 0.36, k, g.s * 1.4);
    if (k > 0.2 && k < 1) dizzy(ctx, g.x, g.y - SKEL_W * g.s * 0.5, 16 * g.s, 3, t * w(7), '#ffe066');
  });
  fog(ctx, P, t + 3, 300, 420);
}

/** The peel gripped in his toes: raised up behind him, swung down onto the skeleton's head (its head's centre 105
 *  units out from his toes). */
function peelIn(ctx: Ctx, P: Parts, x: number, y: number, side: number, swing: number, target: [number, number]): void {
  const hit = Math.atan2(target[1] - y, target[0] - x) + Math.PI / 2;
  // (raised up and out over the grave's side, not over his own head)
  let raised = side * 0.8;
  while (raised - hit > Math.PI) raised -= TAU;
  while (hit - raised > Math.PI) raised += TAU;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lerp(raised, hit, swing));
  const k = PEEL_K;
  ctx.drawImage(P.peel, -PEEL_HEAD.x * k, -(PEEL_HEAD.y + 250) * k);
  ctx.restore();
}

/** The still: midnight striking, all four up out of their graves and him mid-bonk on the first. */
const STILL_T = 5.7;

export const GRAVEYARDSHIFT_CARD: CardSceneSpec = {
  id: 'graveyardshift',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 262, y: 228, r: 100 },
  // (the list row: the watchman among the graves, the church behind)
  row: { x: 70, y: 110, w: 420, h: 220 },
  budget: 4.5 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'sky', depth: 0.95, box: { x: 0, y: 0, w: W, h: HILL + 20 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'hill', depth: 0.85, box: { x: 0, y: 0, w: W, h: HILL + 10 }, draw: (ctx, r) => hill(ctx, r) },
    { id: 'ground', depth: 0.4, box: { x: 0, y: HILL - 30, w: W, h: H - HILL + 30 }, draw: (ctx, r) => ground(ctx, r) },
    { id: 'graves', depth: 0.4, box: { x: 0, y: HILL - 30, w: W, h: H - HILL + 30 }, draw: (ctx, r) => graves(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.4, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#e8e0ff', 0.03, { warm: '#ffb060', cool: '#4a3a9a', a: 0.14 }),
  shade: cardVignette({ frame: 'full' }, 0.45, '#08040e', 0.5),
};

registerCardScene(GRAVEYARDSHIFT_CARD, (k) => {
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
      ctx.translate(...k.shift(0.4));
      scene(ctx, t);
      ctx.restore();
    },
  };
});
