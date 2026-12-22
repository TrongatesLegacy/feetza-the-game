// Second Helping's card (Legendary: full art, layered, tilting): the stork (run 17's concept gate, H1). A canal town on
// a bright spring morning, seen from the water: a row of tall narrow houses with stepped gables against a pale sky, a
// cherry in blossom on the quay, a stork's nest on a chimney with its mate standing in it. High in the middle gable
// the loading door under the hoist beam stands open, and on its sill three pizzas stand in a row like pies set out to
// cool, Pedicure Patty beside them. A stork flies in with a bundle hanging from its beak, flares and swoops down to
// set it on the sill; the cloth falls open on a brand-new little pizza; Patty nudges the end one indoors to the table, the row
// shuffles along and the little one hops in, growing to the size of the others; the cloth flutters down to the canal;
// the stork flies off. Below, the canal mirrors it all, a green boat moored with its pots of tulips, petals adrift.
//
// Far to near: the sky (depth 1), the town and its reflection (0.75), the middle house (0.55), the tree and the boat
// (0.3); live: the stork, the bundle, the pizzas, Patty, the ripples, the petals (0.5).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly, surface } from '../../art/scene/paint';
import { cloud, skyFill } from '../../art/scene/sky';
import { bump, texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { type Ctx, hashStr, makeCanvas, mix, rgba, rng, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { pizzaSolid, reliefTopSteps } from './cardBits';

const C = cardCache('helping');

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

/** The quay's edge (the water's line). */
const QUAY = 380;
/** The middle house: its front, its eaves, its gable's top; the loading door and its sill. */
const HOUSE = { x0: 198, x1: 424, eaves: 214, top: 104 };
/** Its window (open, shutters back) and the stone sill under it, running on past it for Patty. */
const DOOR = { x0: 222, x1: 400, top: 166, sill: 252, sill1: 462 };
/** The pizzas' places on the sill (their middles); their width. */
const SLOTS = [246, 290, 334, 378];
const PZ = 42;
/** Patty on the sill's end outside the door. */
const PATTY = { x: 432, y: 252, w: 62 };
/** The nest on its chimney on the right. */
const NEST = { x: 520, y: 176 };

// ——— the sky and the town ———

function sky(ctx: Ctx, r: R): void {
  skyFill(
    ctx,
    { x: 0, y: 0, w: W, h: QUAY },
    [
      [0, '#7ab4e8'],
      [0.5, '#a8d0f0'],
      [0.85, '#d8ecf8'],
      [1, '#eef6fa'],
    ],
    0.03,
  );
  // soft spring clouds, lit from the upper left
  const co = { lit: '#ffffff', body: '#eef4fa', shadow: '#b8cce0', sunX: -60, sunY: -80, a: 0.9 };
  cloud(ctx, r, 60, 96, 200, 60, co);
  cloud(ctx, r, 450, 70, 170, 46, co);
  cloud(ctx, r, 300, 210, 260, 30, { ...co, kind: 'stratus', a: 0.6 });
  glowFast(ctx, -40, -40, 300, '#fffbe8', 0.5);
}

/** A canal house: a narrow brick or plastered front rising to its gable (stepped, bell or spout), windows with white
 *  frames in rows, a cornice, the sun on its left edges. Drawn with its own seeded stream, so its reflection matches. */
function canalHouse(ctx: Ctx, seed: number, x0: number, x1: number, eaves: number, top: number, kind: 'step' | 'bell' | 'neck', col: string, depth: number): void {
  const r = rng(seed);
  const air = (c: string) => mix(c, '#c8dcec', depth);
  const mid = (x0 + x1) / 2;
  const wd = x1 - x0;
  const p = new Path2D();
  p.moveTo(x0, QUAY);
  p.lineTo(x0, eaves);
  if (kind === 'step') {
    const steps = 4;
    const topW = wd * 0.3;
    for (let i = 0; i < steps; i++) {
      const xa = lerp(x0, mid - topW / 2, i / steps);
      const xb = lerp(x0, mid - topW / 2, (i + 1) / steps);
      const ya = lerp(eaves, top + 14, i / steps);
      const yb = lerp(eaves, top + 14, (i + 1) / steps);
      p.lineTo(xa, yb);
      p.lineTo(xb, yb);
      void ya;
    }
    p.lineTo(mid - topW / 2, top);
    p.lineTo(mid + topW / 2, top);
    for (let i = steps - 1; i >= 0; i--) {
      const xa = lerp(x1, mid + topW / 2, (i + 1) / steps);
      const xb = lerp(x1, mid + topW / 2, i / steps);
      const yb = lerp(eaves, top + 14, (i + 1) / steps);
      p.lineTo(xa, yb);
      p.lineTo(xb, yb);
    }
  } else if (kind === 'bell') {
    p.bezierCurveTo(x0 + wd * 0.05, eaves - (eaves - top) * 0.4, x0 + wd * 0.3, top + 20, mid - wd * 0.18, top + 6);
    p.quadraticCurveTo(mid, top - 10, mid + wd * 0.18, top + 6);
    p.bezierCurveTo(x1 - wd * 0.3, top + 20, x1 - wd * 0.05, eaves - (eaves - top) * 0.4, x1, eaves);
  } else {
    p.quadraticCurveTo(x0 + wd * 0.12, eaves - 10, mid - wd * 0.2, eaves - 18);
    p.lineTo(mid - wd * 0.2, top + 10);
    p.lineTo(mid, top);
    p.lineTo(mid + wd * 0.2, top + 10);
    p.lineTo(mid + wd * 0.2, eaves - 18);
    p.quadraticCurveTo(x1 - wd * 0.12, eaves - 10, x1, eaves);
  }
  p.lineTo(x1, QUAY);
  p.closePath();
  ctx.save();
  ctx.clip(p);
  surface(ctx, r, { x: x0, y: top - 10, w: wd, h: QUAY - top + 10 }, air(col), { warm: air(shade(col, 0.2)), cool: air(shade(col, -0.25)), cells: 3, mottle: 0.3, strokes: 0.15, grain: 0.25 });
  if (depth < 0.5) {
    // brick courses
    ctx.strokeStyle = rgba(air('#3a1a10'), 0.18);
    ctx.lineWidth = 0.6;
    for (let y = top; y < QUAY; y += 4) {
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
    }
  }
  // the sun from the upper left: its left side lit, its right in shade
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, rgba('#fff4d8', 0.18));
  g.addColorStop(0.5, rgba('#fff4d8', 0));
  g.addColorStop(1, rgba('#2a3a5a', 0.22));
  ctx.fillStyle = g;
  ctx.fillRect(x0, top - 10, wd, QUAY - top + 10);
  // windows: rows of tall white-framed sashes
  const rows = Math.max(1, Math.floor((QUAY - eaves) / 46));
  const cols = Math.max(1, Math.round(wd / 34));
  for (let j = 0; j < rows + 1; j++) {
    const wy = eaves + 14 + j * 46 - (j === rows ? 46 * 1.8 : 0);
    if (j === rows && kind === 'neck') continue;
    const n = j === rows ? 1 : cols;
    for (let i = 0; i < n; i++) {
      const wx = n === 1 ? mid - 8 : x0 + ((i + 0.5) * wd) / n - 8;
      if (wy + 30 > QUAY - 6) continue;
      ctx.fillStyle = air('#f4f0e8');
      ctx.fillRect(wx - 2, wy - 2, 20, 32);
      ctx.fillStyle = air(r() < 0.2 ? '#f0d890' : '#3a4a5a');
      ctx.fillRect(wx, wy, 16, 28);
      ctx.fillStyle = air('#f4f0e8');
      ctx.fillRect(wx + 7.3, wy, 1.4, 28);
      ctx.fillRect(wx, wy + 13.3, 16, 1.4);
      // the sky caught in the upper panes
      ctx.fillStyle = rgba('#d8ecff', 0.35);
      ctx.fillRect(wx + 1, wy + 1, 6, 6);
    }
  }
  ctx.restore();
  // its outline and the step caps, the sun on their tops
  ctx.strokeStyle = rgba(air('#3a2a2a'), 0.7);
  ctx.lineWidth = 1;
  ctx.stroke(p);
  ctx.save();
  ctx.clip(p);
  ctx.strokeStyle = rgba('#fff8e8', 0.5 * (1 - depth));
  ctx.lineWidth = 1.6;
  ctx.stroke(p);
  ctx.restore();
}

/** The town along the far bank: houses of brick and plaster, gables stepped, belled and necked, left and right of the
 *  middle one; trees between; chimneys, one with the stork's nest. */
function townRow(ctx: Ctx): void {
  const houses: [number, number, number, number, number, 'step' | 'bell' | 'neck', string, number][] = [
    // seed, x0, x1, eaves, top, kind, colour, depth
    [11, -20, 74, 280, 222, 'bell', '#e8dcc0', 0.35],
    [12, 70, 150, 290, 240, 'neck', '#5a6a5a', 0.3],
    [15, 146, 218, 270, 206, 'step', '#c8a070', 0.3],
    [13, 392, 470, 250, 190, 'step', '#a8584a', 0.25],
    [14, 466, 580, 262, 200, 'bell', '#e0c8a0', 0.3],
  ];
  for (const [seed, x0, x1, eaves, top, kind, col, depth] of houses) canalHouse(ctx, seed, x0, x1, eaves, top, kind, col, depth);
  // the chimney with the nest on the right house
  ctx.fillStyle = '#7a3a2a';
  ctx.fillRect(NEST.x - 9, NEST.y + 4, 18, 36);
  ctx.fillStyle = '#5a2a20';
  ctx.fillRect(NEST.x - 11, NEST.y + 2, 22, 5);
  // the nest: a heap of sticks
  ctx.save();
  const nr = rng(77);
  for (let i = 0; i < 90; i++) {
    const a = nr() * Math.PI;
    const d = nr() * 20;
    const x = NEST.x + Math.cos(a) * d * 1.3;
    const y = NEST.y + 2 - Math.sin(a) * d * 0.35;
    ctx.strokeStyle = nr() < 0.5 ? '#7a5a3a' : '#4a3020';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 6, y + (nr() - 0.5) * 3);
    ctx.lineTo(x + 6, y + (nr() - 0.5) * 3);
    ctx.stroke();
  }
  ctx.restore();
}

/** The middle house: brick, its stepped gable crowned with a little pediment and a stone ball, white stone caps on
 *  its steps; high in the gable its window stands open (shutters folded back, the warm room inside with the table laid),
 *  and under it the white stone sill runs on a little past it. Lit from the upper left. */
function middleHouse(ctx: Ctx, r: R): void {
  const { x0, x1, eaves, top } = HOUSE;
  canalHouse(ctx, 21, x0, x1, eaves, top, 'step', '#9a4a3a', 0);
  const box = { x: x0, y: top, w: x1 - x0, h: QUAY - top };
  texture(ctx, 'stone', 'alpha', box, { scale: 50, alpha: 0.2 });
  bump(ctx, 'stone', 'alpha', box, { scale: 50, alpha: 0.18, light: [-0.8, -0.6] });
  const mid = (x0 + x1) / 2;
  // the crown: a little pediment and a stone ball, lit on the left
  ctx.fillStyle = '#f0ece0';
  ctx.beginPath();
  ctx.moveTo(mid - 30, top + 2);
  ctx.lineTo(mid, top - 12);
  ctx.lineTo(mid + 30, top + 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#5a4a3a', 0.6);
  ctx.stroke();
  const bg = ctx.createRadialGradient(mid - 2, top - 19, 1, mid, top - 17, 6);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(1, '#a8a090');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(mid, top - 17, 5, 0, TAU);
  ctx.fill();
  // pale sandstone string courses across the front, lit on their tops; a little brick variation between them
  for (const y of [DOOR.sill + 14, DOOR.sill + 64]) {
    const sg2 = ctx.createLinearGradient(0, y, 0, y + 5);
    sg2.addColorStop(0, '#f6eedc');
    sg2.addColorStop(1, '#b8a890');
    ctx.fillStyle = sg2;
    ctx.fillRect(x0, y, x1 - x0, 5);
  }
  const vr = rng(88);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = rgba(vr() < 0.5 ? '#7a3428' : '#b8604a', 0.3);
    ctx.fillRect(x0 + vr() * (x1 - x0 - 10), DOOR.sill + 20 + vr() * 110, 9, 3.5);
  }
  // the window: the warm room inside (the table laid, a lamp's glow), a white frame, the two casements folded back
  const d = DOOR;
  const ig = ctx.createLinearGradient(0, d.top, 0, d.sill);
  ig.addColorStop(0, '#5a3420');
  ig.addColorStop(1, '#7a4a2a');
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.roundRect(d.x0, d.top, d.x1 - d.x0, d.sill - d.top, [30, 30, 0, 0]);
  ctx.fill();
  glowFast(ctx, mid + 14, d.top + 26, 60, '#ffc070', 0.4);
  // the warm room: a lamp's light on the back wall
  ctx.save();
  ctx.clip();
  glowFast(ctx, (d.x0 + d.x1) / 2, d.top + 40, 90, '#ffcc80', 0.45);
  ctx.restore();
  // the table laid inside: its cloth's edge in red check, a jug
  ctx.fillStyle = '#eee6d6';
  ctx.fillRect(d.x0 + 18, d.top + 48, d.x1 - d.x0 - 36, 9);
  ctx.fillStyle = rgba('#c83a2a', 0.65);
  for (let i = 0; i < 6; i++) ctx.fillRect(d.x0 + 22 + i * 17, d.top + 48, 8, 9);
  ctx.fillStyle = '#d8c8a8';
  ctx.beginPath();
  ctx.roundRect(d.x1 - 46, d.top + 30, 12, 18, 3);
  ctx.fill();
  ctx.strokeStyle = '#f4f0e8';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(d.x0 - 2, d.top - 2, d.x1 - d.x0 + 4, d.sill - d.top + 2, [32, 32, 0, 0]);
  ctx.stroke();
  // the casements folded back against the wall either side: green shutters with their panels
  for (const [lx, dir] of [
    [d.x0 - 4, -1],
    [d.x1 + 4, 1],
  ] as [number, number][]) {
    const lw = 20;
    const g = ctx.createLinearGradient(lx, 0, lx + dir * lw, 0);
    g.addColorStop(0, dir < 0 ? '#4a8a5a' : '#2a5a3a');
    g.addColorStop(1, dir < 0 ? '#3a7a4a' : '#1a3a28');
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(lx, lx + dir * lw), d.top + 8, lw, d.sill - d.top - 10);
    ctx.strokeStyle = rgba('#0a1a10', 0.5);
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.min(lx, lx + dir * lw), d.top + 8, lw, d.sill - d.top - 10);
    ctx.strokeRect(Math.min(lx, lx + dir * lw) + 4, d.top + 16, lw - 8, 26);
    ctx.strokeRect(Math.min(lx, lx + dir * lw) + 4, d.top + 48, lw - 8, 26);
  }
  // the sill: white stone, lit on its top, its shadow on the brick under it
  ctx.fillStyle = rgba('#2a1010', 0.35);
  ctx.fillRect(d.x0 - 14, d.sill + 6, d.sill1 - d.x0 + 14, 7);
  const sg = ctx.createLinearGradient(0, d.sill, 0, d.sill + 7);
  sg.addColorStop(0, '#fffaf0');
  sg.addColorStop(1, '#a8a090');
  ctx.fillStyle = sg;
  ctx.fillRect(d.x0 - 14, d.sill, d.sill1 - d.x0 + 14, 7);
  void r;
}

/** The canal: green water in the morning, the town and the sky mirrored in it, broken by the ripples, the quay's stone
 *  edge, a moored boat with tulips in pots, the blossom tree on the quay. */
function canal(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, QUAY, 0, H);
  g.addColorStop(0, '#6a9a8a');
  g.addColorStop(0.5, '#3a6a5e');
  g.addColorStop(1, '#244a44');
  ctx.fillStyle = g;
  ctx.fillRect(0, QUAY, W, H - QUAY);
  // the town and sky mirrored, row by row, darker and greener, a little broken
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, QUAY, W, H - QUAY);
  ctx.clip();
  const src = (() => {
    // (paint the sky and the town again on their own: the canvas under this layer may be cut to its box)
    const [s, sx] = makeCanvas(W, QUAY);
    // (the sky with the sky layer's own stream, so its clouds are the ones mirrored)
    sky(sx, rng(hashStr('card:helping:sky')));
    const rr = rng(5);
    townRow(sx);
    middleHouse(sx, rr);
    trees(sx, rng(9));
    return s;
  })();
  for (let y = 0; y < H - QUAY; y += 2) {
    const sy = QUAY - y * 1.05 - 1;
    if (sy < 0) break;
    const wob = Math.sin(y * 0.18 + Math.sin(y * 0.05) * 2) * (0.6 + y * 0.015);
    ctx.globalAlpha = 0.62;
    ctx.drawImage(src, 0, sy, W, 2, wob, QUAY + y, W, 2);
  }
  ctx.globalAlpha = 1;
  // green of the water over it, deeper near us
  const tg = ctx.createLinearGradient(0, QUAY, 0, H);
  tg.addColorStop(0, rgba('#4a8a7a', 0.24));
  tg.addColorStop(1, rgba('#1a3a34', 0.38));
  ctx.fillStyle = tg;
  ctx.fillRect(0, QUAY, W, H - QUAY);
  // ripple lines catching the sky
  for (let i = 0; i < 60; i++) {
    const y = QUAY + 6 + r() ** 1.3 * (H - QUAY - 10);
    const xw = 10 + (y - QUAY) * 0.25;
    const xx = r() * W;
    ctx.strokeStyle = rgba('#f0f8ff', 0.2 + r() * 0.2);
    ctx.lineWidth = 0.8 + (y - QUAY) * 0.004;
    ctx.beginPath();
    ctx.moveTo(xx - xw, y);
    ctx.quadraticCurveTo(xx, y - 1.5, xx + xw, y);
    ctx.stroke();
  }
  ctx.restore();
  // the quay's edge: dressed stone, a dark wet line at the water
  const qg = ctx.createLinearGradient(0, QUAY - 8, 0, QUAY + 4);
  qg.addColorStop(0, '#c8c0b0');
  qg.addColorStop(0.6, '#8a8478');
  qg.addColorStop(1, '#3a3a34');
  ctx.fillStyle = qg;
  ctx.fillRect(0, QUAY - 8, W, 12);
  ctx.strokeStyle = rgba('#3a3a34', 0.5);
  ctx.lineWidth = 0.7;
  for (let x = 0; x < W; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, QUAY - 8);
    ctx.lineTo(x, QUAY + 3);
    ctx.stroke();
  }
  // the near water calmer and darker under the text
  const ng = ctx.createLinearGradient(0, 470, 0, H);
  ng.addColorStop(0, rgba('#0a1a18', 0));
  ng.addColorStop(1, rgba('#0a1a18', 0.25));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 470, W, H - 470);
}

/** The blossom trees along the quay: young cherries in flower hiding the houses' lower floors (their crowns lower in
 *  front of the middle house so its sill shows), each crown a soft mass of pink and white blossom lit from the upper
 *  left, speckled with single flowers, dark boughs showing through; their trunks down to the quay. */
const TREES: [number, number, number][] = [
  // x, crown top, crown width
  [24, 250, 130],
  [150, 296, 100],
  [310, 318, 90],
  [470, 300, 100],
  [556, 262, 110],
];
function trees(ctx: Ctx, r: R): void {
  for (const [x, top, cw] of TREES) {
    const by = (top + QUAY) / 2 + 20;
    // the trunk and boughs
    ctx.strokeStyle = '#3a2a26';
    ctx.lineCap = 'round';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, QUAY);
    ctx.lineTo(x + 2, by);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (const dx of [-0.35, 0, 0.3]) {
      ctx.beginPath();
      ctx.moveTo(x + 2, by + 4);
      ctx.quadraticCurveTo(x + dx * cw * 0.4, by - 10, x + dx * cw, top + 18);
      ctx.stroke();
    }
    // the crown: soft masses, then single flowers over them
    softly(ctx, { x: x - cw, y: top - 20, w: cw * 2, h: by - top + 40 }, (c) => {
      for (let i = 0; i < 34; i++) {
        const cx = x + (r() - 0.5) * cw * 0.95;
        const cy = lerp(top + 10, by - 6, r());
        const rad = cw * (0.07 + r() * 0.08);
        const g = c.createRadialGradient(cx - rad * 0.4, cy - rad * 0.5, 1, cx, cy, rad);
        g.addColorStop(0, '#fff4f8');
        g.addColorStop(0.55, '#f6c4d4');
        g.addColorStop(1, rgba('#c87898', 0.85));
        c.fillStyle = g;
        c.beginPath();
        c.arc(cx, cy, rad, 0, TAU);
        c.fill();
      }
    }, 0.5);
    // dark gaps between the clusters, where the boughs show
    for (let i = 0; i < 10; i++) {
      const gx = x + (r() - 0.5) * cw * 0.8;
      const gy = lerp(top + 20, by - 10, r());
      ctx.fillStyle = rgba('#7a4058', 0.35);
      ctx.beginPath();
      ctx.ellipse(gx, gy, 4 + r() * 6, 2 + r() * 3, r() * 3, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < cw * 3.5; i++) {
      const a = r() * TAU;
      const d = Math.sqrt(r());
      const fx = x + Math.cos(a) * d * cw * 0.5;
      const fy = lerp(top + 6, by, 0.5 + Math.sin(a) * d * 0.5);
      const lit = fx < x && fy < (top + by) / 2;
      ctx.fillStyle = rgba(lit ? '#ffffff' : r() < 0.5 ? '#ffd4e0' : '#e8a0b8', 0.85);
      ctx.beginPath();
      ctx.arc(fx, fy, 1 + r() * 1.3, 0, TAU);
      ctx.fill();
    }
  }
}

/** A little red rowboat tied up on the right, its oars shipped. */
function rowboat(ctx: Ctx): void {
  const bx = 470;
  const by = 430;
  const hull = new Path2D();
  hull.moveTo(bx - 56, by - 8);
  hull.quadraticCurveTo(bx - 50, by + 8, bx - 30, by + 10);
  hull.lineTo(bx + 34, by + 10);
  hull.quadraticCurveTo(bx + 54, by + 4, bx + 60, by - 10);
  hull.closePath();
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.translate(0, (by + 10) * 2);
  ctx.scale(1, -1);
  ctx.fillStyle = '#5a1a14';
  ctx.fill(hull);
  ctx.restore();
  const g = ctx.createLinearGradient(0, by - 10, 0, by + 10);
  g.addColorStop(0, '#e05a3a');
  g.addColorStop(1, '#8a2418');
  ctx.fillStyle = g;
  ctx.fill(hull);
  ctx.strokeStyle = '#3a0c08';
  ctx.lineWidth = 1.1;
  ctx.stroke(hull);
  ctx.strokeStyle = '#f4e8d0';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(bx - 54, by - 6);
  ctx.quadraticCurveTo(bx, by - 2, bx + 58, by - 8);
  ctx.stroke();
  ctx.strokeStyle = '#c8a070';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx - 30, by - 12);
  ctx.lineTo(bx + 36, by - 16);
  ctx.stroke();
}

/** The boat moored at the left: a green-painted wooden boat with a pale stripe, pots of tulips along it, its reflection. */
function boat(ctx: Ctx, r: R): void {
  const bx = 120;
  const by = 456;
  const bw = 200;
  const hull = new Path2D();
  hull.moveTo(bx - bw / 2, by - 14);
  hull.quadraticCurveTo(bx - bw / 2 + 6, by + 10, bx - bw / 2 + 30, by + 14);
  hull.lineTo(bx + bw / 2 - 20, by + 14);
  hull.quadraticCurveTo(bx + bw / 2, by + 8, bx + bw / 2 + 12, by - 18);
  hull.closePath();
  // its reflection
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.translate(0, (by + 14) * 2);
  ctx.scale(1, -1);
  ctx.fillStyle = '#1a4a30';
  ctx.fill(hull);
  ctx.restore();
  const g = ctx.createLinearGradient(0, by - 18, 0, by + 14);
  g.addColorStop(0, '#4a9a6a');
  g.addColorStop(0.5, '#2a6a44');
  g.addColorStop(1, '#16402a');
  ctx.fillStyle = g;
  ctx.fill(hull);
  ctx.strokeStyle = '#0a2416';
  ctx.lineWidth = 1.2;
  ctx.stroke(hull);
  ctx.strokeStyle = '#f0e8d0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx - bw / 2 + 6, by - 6);
  ctx.quadraticCurveTo(bx, by - 2, bx + bw / 2 + 4, by - 10);
  ctx.stroke();
  // tulips in pots along its gunwale
  for (let i = 0; i < 5; i++) {
    const px = bx - 70 + i * 34;
    const py = by - 16;
    ctx.fillStyle = '#b8603a';
    ctx.beginPath();
    ctx.moveTo(px - 7, py);
    ctx.lineTo(px + 7, py);
    ctx.lineTo(px + 5, py + 10);
    ctx.lineTo(px - 5, py + 10);
    ctx.closePath();
    ctx.fill();
    for (let k = 0; k < 3; k++) {
      const tx = px - 5 + k * 5;
      ctx.strokeStyle = '#3a7a2a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(tx, py);
      ctx.lineTo(tx + (r() - 0.5) * 3, py - 12);
      ctx.stroke();
      ctx.fillStyle = ['#e83a4a', '#f8c83a', '#e86ab0'][(i + k) % 3];
      ctx.beginPath();
      ctx.ellipse(tx, py - 14, 2.8, 4, 0, 0, TAU);
      ctx.fill();
    }
  }
  // its mooring rope up to a ring on the quay
  ctx.strokeStyle = '#d8c8a0';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(bx + bw / 2 + 8, by - 16);
  ctx.quadraticCurveTo(bx + bw / 2 + 30, by - 30, bx + bw / 2 + 40, QUAY - 2);
  ctx.stroke();
}

// ——— the live parts ———

const PATTY_LIGHT: FootLight = {
  key: { from: [-0.8, -0.6], lit: '#fffaf4', shade: '#e0d0dc' },
  bounce: { col: '#ffd8c0', a: 0.15, h: 0.3 },
  rims: [{ from: [-0.8, -0.6], col: '#ffffff', w: 2, soft: 1, a: 0.6 }],
};

interface Parts {
  face: HTMLCanvasElement;
  patty: LitFoot;
}
const partsC = C.slot<Parts>();

function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  yield* reliefTopSteps('margherita');
  yield;
  const fs = PZ + 6;
  const [face, fx] = makeCanvas(fs, fs);
  pizzaSolid(fx, 'margherita', fs / 2, fs / 2 - 1, PZ, 0.96, { thick: 0.06 });
  fx.globalCompositeOperation = 'source-atop';
  const lg = fx.createLinearGradient(0, 0, fs, fs);
  lg.addColorStop(0, rgba('#fffbe8', 0.2));
  lg.addColorStop(0.5, rgba('#fffbe8', 0));
  lg.addColorStop(1, rgba('#3a2a4a', 0.25));
  fx.fillStyle = lg;
  fx.fillRect(0, 0, fs, fs);
  yield;
  const patty = yield* litFootSteps('patty', STANCES.awe.pose, PATTY.w, { leg: 60, light: { ...PATTY_LIGHT, fade: [270, 222] } });
  return (partsC.v = { face, patty });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The beats (seconds). */
const B = {
  hover: 1.7,
  lower: 1.95,
  set: 2.6,
  letGo: 2.85,
  gone: 5.0,
  back: 5.4,
  open0: 2.9,
  open1: 3.5,
  nudge0: 3.9,
  nudge1: 4.5,
  shuffle0: 4.5,
  shuffle1: 6.1,
  cloth0: 4.4,
  cloth1: 5.35,
};

/** Where the stork comes to brake by the window, and how far the bundle hangs below its bill. */
const HOVER = { x: 116, y: 140 };
const ROPE = 40;
/** The wingbeat: slow and deep, nine a loop (1.1 a second; a real white stork's are a little quicker). */
const FLAP = w(7.07);
/** The flier's nose-up pitch as it flares to set the bundle down (a stork can't hover: it brakes). */
const FLARE_TILT = -0.3;
/** The wingbeat's phase at the loop point: the bottom of the stroke (0 is the top). */
const TH0 = 3.4;

/** The stork's path: far off and small in the sky on the left, coming in on a long descending approach with slow deep
 *  wingbeats, growing; flaring by the window (body pitched up, wings beating forward, legs dropping), settling lower
 *  until the bundle touches the sill; then up and away over the roofs to the right, small again and gone; and back far
 *  off on the left for the next. Its scale, its flare (`brake`), its wingbeat's phase (`th`, the wing at the top of
 *  its stroke at 0) and the body's rise and fall with the beat (`bob`). */
function storkAt(t: number): { x: number; y: number; s: number; th: number; bob: number; brake: number; tilt: number; on: boolean; a: number } {
  // (the approach runs over the loop's end into its start)
  const ta = t >= B.back ? t - B.back : t + LOOP - B.back;
  const inSpan = LOOP - B.back + B.hover;
  let x: number;
  let y: number;
  let sc: number;
  let a = 1;
  if (t < B.hover || t >= B.back) {
    const u = sat(ta / inSpan);
    // (always forwards, easing in to the flare but still moving at its end, at the speed the flare carries on at: it
    // never stops, drifts back or pops)
    const e = 0.5 * u + 0.5 * (1 - (1 - u) ** 2);
    x = lerp(20, HOVER.x, e);
    y = lerp(56, HOVER.y, e) - Math.sin(u * Math.PI) * 20;
    sc = lerp(0.28, 1, 1 - (1 - u) ** 2);
    a = Math.min(1, u * 8);
  } else {
    const low = sstep(B.lower, B.set, t);
    // (away as soon as the bundle's down)
    const off = sstep(B.set, B.gone, t);
    // (never still: it creeps on as it flares, then settles to where the bundle meets the sill)
    const dr = t - B.hover;
    const bx = lerp(HOVER.x + (dr * 0.5 * (HOVER.x - 20)) / inSpan, SET[0], low);
    const by = lerp(HOVER.y + (dr * (0.5 * (HOVER.y - 56) + 20 * Math.PI)) / inSpan, SET[1], low);
    x = lerp(bx, 500, off ** 1.2);
    y = by - off * 150;
    sc = lerp(1, 0.3, off ** 0.8);
    a = 1 - sstep(B.gone - 0.4, B.gone, t);
  }
  const brake = sstep(B.hover - 0.7, B.hover, t) * (1 - sstep(B.letGo, B.letGo + 0.5, t)) * (t < B.back ? 1 : 0);
  // (at the loop point the wings are at the bottom of a beat, turning: the moment the whole wing moves least)
  const th = t * FLAP + TH0;
  // (the body rises on the downstroke and sinks on the upstroke: lowest as the wings top out)
  const bob = 2.6 * Math.cos(th - 0.4);
  // (nose a touch down on the approach, up in the flare, up again as it climbs away)
  const climb = sstep(B.letGo, B.letGo + 0.6, t) * (1 - sstep(B.gone - 1.2, B.gone, t)) * (t < B.back ? 1 : 0);
  return { x, y, s: sc, th, bob, brake, tilt: 0.05 + brake * (FLARE_TILT - 0.05) - climb * 0.18, on: a > 0.01, a };
}

/** Where the stork sits when the bundle touches the sill: the bundle (ROPE below the bill's tip) on the first slot. */
const SET: [number, number] = (() => {
  const [lx, ly] = flierPose(1, 0).tip;
  const c = Math.cos(FLARE_TILT);
  const n = Math.sin(FLARE_TILT);
  return [SLOTS[0] - (lx * c - ly * n), DOOR.sill - 20 - ROPE - (lx * n + ly * c)];
})();

/** How much the bundle swings while carried: from soon after the stork turns back for the next, until it's lowered. */
const carried = (t: number) => (t < B.set ? 1 - sstep(B.lower, B.set, t) : sstep(B.back, LOOP, t));

/** Where the bundle is: hanging from the bill (swinging with the wingbeat's rise and fall, and a slower sway) until
 *  it's set on the sill at the first slot. */
function bundleAt(t: number, s: ReturnType<typeof storkAt>): { x: number; y: number; swing: number; held: boolean; k: number } {
  const [tx, ty] = billTip(s);
  const swing = (Math.cos(t * w(2.2)) * 0.1 + Math.sin(s.th - 1.1) * 0.09) * carried(t);
  if (t < B.set || t >= B.back) {
    const k = t >= B.back ? 0 : sstep(B.lower, B.set, t);
    const bk = Math.max(0.55, s.s);
    return { x: lerp(tx + Math.sin(swing) * ROPE * bk, SLOTS[0], k), y: lerp(ty + Math.cos(swing) * ROPE * bk, DOOR.sill - 20, k), swing, held: true, k: lerp(bk, 1, k) };
  }
  return { x: SLOTS[0], y: DOOR.sill - 20, swing: 0, held: false, k: 1 };
}

/** The tip of the stork's bill (where the bundle's knot hangs). */
function billTip(s: ReturnType<typeof storkAt>): [number, number] {
  const [lx, ly] = flierPose(s.brake, s.bob).tip;
  const c = Math.cos(s.tilt);
  const n = Math.sin(s.tilt);
  return [s.x + (lx * c - ly * n) * s.s, s.y + (lx * n + ly * c) * s.s];
}

// ---- the storks' bodies: one outline along a spine ----
// Each stork is one shape: discs strung along a Catmull-Rom spine from the tail's tip, through the body, up the neck,
// into the skull and out along the bill to its tip, their radius easing along it, so the body, neck, head and bill
// share one continuous outline (inked once, round the outside) with nothing stamped on anything. The neck runs into
// the back-underside of the skull; the bill grows straight out of the face. Colour (the red bill, the black wing on
// the mate) is painted inside that outline as zones, never as separate inked shapes.

/** A knot on a spine: its point and the body's radius there. */
type Knot = [number, number, number];

const cr = (a: number, b: number, c: number, d: number, u: number) =>
  0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);

/** Discs along the spine through `k`, close enough (well under their radius) that their union reads as one smooth
 *  shape. */
function spine(k: Knot[]): Knot[] {
  const out: Knot[] = [];
  for (let i = 0; i < k.length - 1; i++) {
    const p0 = k[Math.max(0, i - 1)];
    const p1 = k[i];
    const p2 = k[i + 1];
    const p3 = k[Math.min(k.length - 1, i + 2)];
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.min(48, Math.max(2, Math.ceil(len / (0.35 * Math.max(0.6, Math.min(p1[2], p2[2]))))));
    for (let j = i ? 1 : 0; j <= n; j++) {
      const u = j / n;
      out.push([cr(p0[0], p1[0], p2[0], p3[0], u), cr(p0[1], p1[1], p2[1], p3[1], u), Math.max(0.4, cr(p0[2], p1[2], p2[2], p3[2], u))]);
    }
  }
  return out;
}

/** The union of the discs (grown by `grow`, shifted, their radii scaled by `kr`) as one path (nonzero: one shape). */
function discs(d: Knot[], grow = 0, dx = 0, dy = 0, kr = 1): Path2D {
  const p = new Path2D();
  for (const [x, y, r] of d) {
    const rr = r * kr + grow;
    if (rr <= 0) continue;
    p.moveTo(x + dx + rr, y + dy);
    p.arc(x + dx, y + dy, rr, 0, TAU);
  }
  return p;
}

const STORK_INK = '#2a2a34';

/** A stork's body from its spine's discs: inked round the outside only, white, the light from the upper left (the
 *  shade left along its lower edges all the way from tail to bill), then its zones painted inside the outline. */
function storkShape(ctx: Ctx, d: Knot[], ink: number, lit: number, zones: () => void, under?: () => void): void {
  ctx.fillStyle = STORK_INK;
  ctx.fill(discs(d, ink));
  // (what grows out of the body (a wing, a leg) inks here, under its fill, so the outline runs on round it unbroken)
  under?.();
  const body = discs(d);
  ctx.fillStyle = '#a8b4ca';
  ctx.fill(body);
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = '#e8edf5';
  ctx.fill(discs(d, 0, -lit * 0.45, -lit));
  ctx.fillStyle = '#ffffff';
  ctx.fill(discs(d, -lit * 0.9, -lit * 0.9, -lit * 1.7));
  zones();
  ctx.restore();
}

/** A head on the neck's end `n`, looking along `ang`; `side` 1 faces left, -1 right (which way is the skull's top).
 *  The neck runs into the back-underside of the skull: its centre sits forward of and above the neck's end; the bill
 *  grows from the face, straight, `bill` long. */
function headAt(n: [number, number], ang: number, side: number, rc: number, bill: number) {
  const d: [number, number] = [Math.cos(ang), Math.sin(ang)];
  const u: [number, number] = [-d[1] * side, d[0] * side];
  const at = (f: number, g: number, o: [number, number] = n): [number, number] => [o[0] + d[0] * f + u[0] * g, o[1] + d[1] * f + u[1] * g];
  const c = at(rc * 0.55, rc * 0.5);
  const base = at(rc * 0.85, -rc * 0.1, c);
  const tip = at(bill, 0, base);
  return { d, u, c, base, tip, at };
}

/** The bill's zone (red, a darker lower mandible, the culmen's light) and its closed gape, with the eye. */
function billAndEye(ctx: Ctx, h: ReturnType<typeof headAt>, rc: number, len: number, eye: number): void {
  const { at, base, c } = h;
  // (the bill from the face on: a half-plane across the spine at the bill's root)
  const p0 = at(-rc * 0.15, -rc * 2, base);
  const p1 = at(-rc * 0.15, rc * 2, base);
  const p2 = at(len + 4, rc * 2, base);
  const p3 = at(len + 4, -rc * 2, base);
  ctx.fillStyle = '#d8402c';
  ctx.beginPath();
  ctx.moveTo(...p0);
  ctx.lineTo(...p1);
  ctx.lineTo(...p2);
  ctx.lineTo(...p3);
  ctx.closePath();
  ctx.fill();
  // the lower mandible a shade darker, below the gape
  ctx.fillStyle = '#a8241a';
  ctx.beginPath();
  ctx.moveTo(...at(-rc * 0.1, -rc * 0.12, base));
  ctx.lineTo(...at(len * 0.97, -rc * 0.02, base));
  ctx.lineTo(...at(len + 4, -rc * 2, base));
  ctx.lineTo(...at(-rc * 0.15, -rc * 2, base));
  ctx.closePath();
  ctx.fill();
  // the culmen's light along its top, the closed gape from the mouth's corner nearly to the tip
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#ffb090', 0.85);
  ctx.lineWidth = Math.max(0.6, rc * 0.14);
  ctx.beginPath();
  ctx.moveTo(...at(rc * 0.1, rc * 0.3, base));
  ctx.lineTo(...at(len * 0.85, rc * 0.1, base));
  ctx.stroke();
  ctx.strokeStyle = rgba('#4a0c08', 0.85);
  ctx.lineWidth = Math.max(0.5, rc * 0.09);
  ctx.beginPath();
  ctx.moveTo(...at(-rc * 0.25, -rc * 0.14, base));
  ctx.lineTo(...at(len * 0.96, -rc * 0.02, base));
  ctx.stroke();
  // the eye: dark, in its bit of bare dark skin, a catchlight
  const e = at(rc * 0.25, rc * 0.18, c);
  ctx.fillStyle = rgba('#3a3440', 0.55);
  ctx.beginPath();
  ctx.ellipse(e[0], e[1], eye * 1.7, eye * 1.3, Math.atan2(h.d[1], h.d[0]), 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#141418';
  ctx.beginPath();
  ctx.arc(e[0], e[1], eye, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(e[0] - eye * 0.35, e[1] - eye * 0.4, eye * 0.35, 0, TAU);
  ctx.fill();
}

/** The flying stork's pose (local, facing right; `b` how hard it's flaring, `bob` the body's rise and fall, screen
 *  down): its spine from tail to bill tip, its head, its legs. In flight the neck is stretched straight forward a little
 *  below the back's line, the head in line with it and the bill straight on; the legs trail straight back past the
 *  tail. Flaring, the body pitches nose-up, so the neck reaches forward and down from it to keep the bill level over the
 *  sill, and the legs swing down and forward. The body takes the whole bob, the neck less and less towards the head,
 *  which a flying bird holds steady. */
function flierPose(b: number, bob: number) {
  const kb = (x: number) => (x < 24 ? 1 : lerp(1, 0.35, sat((x - 24) / 46)));
  const k = (x: number, y: number, r: number): Knot => [x, y + bob * kb(x), r];
  const n = k(lerp(69, 66, b), lerp(-10, 6, b), 4.4);
  const h = headAt([n[0], n[1]], 0.2 + 0.45 * b, -1, 7, 31);
  const knots: Knot[] = [
    k(-67, -3.5, 3.2),
    k(-58, -4, 6),
    k(-42, -5, 12),
    k(-20, -6, 16.5),
    k(4, -6, 16),
    k(22, -7, 11.5),
    k(lerp(34, 33, b), lerp(-8.2, -3.5, b), 6.8),
    k(lerp(46, 44, b), lerp(-9.2, 0.5, b), 5.1),
    k(lerp(58, 55, b), lerp(-9.8, 3.5, b), 4.6),
    n,
    [...h.at(-1.8, 0.4, h.c), 6.4] as Knot,
    [...h.at(1.6, -0.3, h.c), 6.2] as Knot,
    [...h.base, 3.5] as Knot,
    [...h.at(10, 0, h.base), 2.6] as Knot,
    [...h.tip, 0.7] as Knot,
  ];
  // the legs out of the belly's feathers: trailing straight back past the tail, or dropped in the flare
  const leg = (dx: number, dy: number, fx: number): Knot[] =>
    (
      [
        [-14, 7, 2.5, -10, 8],
        [-34, 9.5, 1.9, -14, 27],
        [-60, 11.5, 1.6, -11, 45],
        [-86, 13, 1.5, -3, 58],
        [-97, 15.5, 1.1, 3, 62],
      ] as [number, number, number, number, number][]
    ).map(([x, y, r, x2, y2], i) => k(lerp(x + dx, x2 + fx * i, b), lerp(y + dy, y2 + dy, b), r));
  return { knots, h, tip: h.tip, legNear: leg(0, 0, 0), legFar: leg(2, -2.6, 1.6) };
}

// ---- the flier's wings ----
// Each wing is worked out in 3D from its shoulder in the body: the arm out to the wrist, the hand on from it, the
// secondaries along the arm's trailing edge, eight primaries fanned from the hand (the outer six emarginated, so they
// part into the stork's fingers). The beat raises and lowers it about the body's long axis; the hand lags the arm (so
// on the downstroke, under load, the tips bend up, and on the upstroke they trail); on the upstroke the wrist flexes
// and the hand folds back, the primaries closing up; on the downstroke the wing is spread full, the fingers apart.
// We look a little up at the stork from the canal, so the far wing shows below the body on the downstroke and over
// it, foreshortened, on the upstroke; each face takes the card's light from the upper left (the underside in shade).

type V3 = [number, number, number];
/** The view: a little from below (`PITCH`), a little from behind (`YAW`). */
const PITCH = -0.24;
const CPI = Math.cos(PITCH);
const SPI = Math.sin(PITCH);
const YAW = -0.12;
/** Local 3D (x forward, y up, z towards us) to the card (x right, y down). */
const pr = (v: V3): [number, number] => [v[0] + v[2] * YAW, -(v[1] * CPI + v[2] * SPI)];
const add = (a: V3, d: V3, k: number): V3 => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
/** A direction in a wing's plane, raised `phi` about the body's long axis, `beta` forward of straight out. */
const wdir = (side: number, phi: number, beta: number): V3 => [Math.sin(beta), Math.cos(beta) * Math.sin(phi), side * Math.cos(beta) * Math.cos(phi)];
const LIGHT: V3 = (() => {
  const v: V3 = [-0.55, 0.7, 0.45];
  const m = Math.hypot(...v);
  return [v[0] / m, v[1] / m, v[2] / m];
})();
const TO_CAM: V3 = (() => {
  const v: V3 = [-YAW, -SPI / CPI, 1];
  const m = Math.hypot(...v);
  return [v[0] / m, v[1] / m, v[2] / m];
})();
/** How lit the face of a wing raised `phi` is that we see (the underside, in shade, still lifted by the light off
 *  the sky and the town: 0.6 .. 1 full sun). */
function faceLight(side: number, phi: number): number {
  const n: V3 = [0, Math.cos(phi), -side * Math.sin(phi)];
  const sgn = n[1] * TO_CAM[1] + n[2] * TO_CAM[2] >= 0 ? 1 : -1;
  return 0.6 + 0.4 * Math.max(0, sgn * (n[1] * LIGHT[1] + n[2] * LIGHT[2]));
}
/** How open to us the face of a wing raised `phi` is (0 edge-on .. 1 face-on). */
const faceOpen = (side: number, phi: number) => Math.abs(Math.cos(phi) * TO_CAM[1] - side * Math.sin(phi) * TO_CAM[2]);

/** The wingbeat at phase `th` (`b` the flare): the arm's raise, the hand's, how folded and how spread, the tips' bend,
 *  how far forward the stroke reaches. */
function wingbeat(th: number, b: number) {
  const sn = Math.sin(th);
  // (eased in and out, never clipped: a kink here is a jolt in the wing, and at the top of the stroke the loop point)
  const down = sstep(-0.25, 1, sn);
  // (the wrist flexes through the upstroke and opens again over the top, as the downstroke begins)
  const up = sstep(-0.25, 0.9, -Math.sin(th - 0.55));
  const phi = lerp(0.12, 0.3, b) + lerp(0.72, 0.8, b) * Math.cos(th);
  return {
    phi,
    phiH: phi + 0.3 * sn,
    fold: up * lerp(0.7, 0.45, b),
    spread: 0.2 + 0.8 * down,
    bend: 0.38 * down - 0.1 * up,
    fwd: b * (0.32 + 0.22 * sn),
  };
}

const PRIM_LEN = [0.36, 0.41, 0.42, 0.4, 0.37, 0.34, 0.31, 0.29];

/** A wing's shape, projected: the wing's body (arm, hand, the secondaries' scalloped trailing edge), its primaries
 *  (inner to outer), the white coverts, the lines between the secondaries, its leading edge; and its light. */
function wingGeom(side: number, wb: ReturnType<typeof wingbeat>, L: number, bob: number) {
  const { phi, phiH, fold, spread, bend, fwd } = wb;
  const S: V3 = [6, 12 - bob, side * 6];
  const bA = 0.08 + fwd - 0.18 * fold;
  const dA = wdir(side, phi, bA);
  const back = wdir(side, phi, bA - Math.PI / 2);
  const arm = 0.42 * L * (1 - 0.14 * fold);
  const Wr = add(S, dA, arm);
  const bH = -(0.12 + 0.95 * fold) + fwd * 0.6;
  const dH = wdir(side, phiH, bH);
  const backH = wdir(side, phiH, bH - Math.PI / 2);
  const hl = 0.27 * L * (1 - 0.15 * fold);
  const Hn = add(Wr, dH, hl);
  // (the chord: broad along the arm, narrowing into the body at the root, where the innermost feathers lie over the back)
  const chord = (u: number) => L * (0.2 + 0.15 * sstep(0, 0.4, u));
  const along = (u: number, c: number): V3 => add(add(S, dA, arm * u), back, c);
  const body = new Path2D();
  // the leading edge, bowed a little forward along the arm (the skin from shoulder to wrist), then the hand
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    const p = pr(along(u, -0.05 * L * Math.sin(Math.PI * u)));
    if (i) body.lineTo(...p);
    else body.moveTo(...p);
  }
  body.lineTo(...pr(Hn));
  body.lineTo(...pr(add(Hn, backH, 0.08 * L)));
  body.lineTo(...pr(add(Wr, backH, 0.17 * L)));
  // the secondaries' tips, wrist to body, each a shallow round
  const NS = 11;
  const lines: [[number, number], [number, number]][] = [];
  for (let j = 0; j <= NS; j++) {
    const u = 1 - j / NS;
    const tip = along(u, chord(u) * (j === 0 ? 0.92 : 1));
    if (j === 0) body.lineTo(...pr(tip));
    else {
      const um = 1 - (j - 0.5) / NS;
      body.quadraticCurveTo(...pr(along(um, chord(um) * 1.07)), ...pr(tip));
    }
    if (j > 0 && j < NS) lines.push([pr(along(u, chord(u) * 0.52)), pr(along(u, chord(u) * 0.97))]);
  }
  body.closePath();
  // the primaries: fanned from along the hand, the outer six parting into fingers at their ends
  const prims: Path2D[] = [];
  for (let i = 7; i >= 0; i--) {
    const fi = i / 7;
    const base = add(add(Wr, dH, hl * (1 - fi * 0.92)), backH, 0.03 * L);
    const ang = bH + (0.1 - 0.17 * i * lerp(0.6, 1, spread));
    const len = L * PRIM_LEN[i] * (1 - 0.1 * fold);
    const wd = L * 0.056;
    const a: [number, number][] = [];
    const c: [number, number][] = [];
    for (let f = 0; f <= 1.0001; f += 1 / 7) {
      const ph = phiH + bend * f * f;
      const d = wdir(side, ph, ang);
      const q = wdir(side, ph, ang - Math.PI / 2);
      const m = add(base, d, len * f);
      const hw = wd * (f < 0.45 || i > 5 ? 1 : lerp(1, 0.62, (f - 0.45) / 0.55)) * (f > 0.86 ? Math.sqrt(Math.max(0, 1 - ((f - 0.86) / 0.18) ** 2)) * 0.6 + 0.4 : 1);
      a.push(pr(add(m, q, hw * 0.65)));
      c.push(pr(add(m, q, -hw * 0.35)));
      if (f > 0.999) c.push(pr(add(m, d, wd * 0.35)));
    }
    const p = new Path2D();
    p.moveTo(...c[0]);
    for (const v of c.slice(1)) p.lineTo(...v);
    for (const v of a.reverse()) p.lineTo(...v);
    p.closePath();
    prims.push(p);
  }
  // the white coverts over the arm's front half, ending in a row of rounds over the black
  const white = new Path2D();
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    const p = pr(along(u, -0.05 * L * Math.sin(Math.PI * u)));
    if (i) white.lineTo(...p);
    else white.moveTo(...p);
  }
  white.lineTo(...pr(add(Wr, dH, 0.06 * L)));
  white.lineTo(...pr(add(Wr, backH, 0.1 * L)));
  const NC = 9;
  for (let j = 0; j <= NC; j++) {
    const u = 1 - j / NC;
    // (the white reaching further back by the body: the axillaries and the innermost coverts)
    const pt = along(u, chord(u) * lerp(0.85, 0.48, sstep(0, 0.35, u)));
    if (j === 0) white.lineTo(...pr(pt));
    else {
      const um = 1 - (j - 0.5) / NC;
      white.quadraticCurveTo(...pr(along(um, chord(um) * lerp(0.9, 0.56, sstep(0, 0.35, um)))), ...pr(pt));
    }
  }
  white.closePath();
  const le: [number, number][] = [];
  for (let i = 2; i <= 8; i++) le.push(pr(along(i / 8, -0.05 * L * Math.sin((Math.PI * i) / 8))));
  le.push(pr(Hn));
  return { body, prims, white, lines, le, root: pr(S), span: L, lit: faceLight(side, phi), litH: faceLight(side, phiH), open: faceOpen(side, phi) };
}

type Wing = ReturnType<typeof wingGeom>;

/** A wing's ink: the whole of it a size larger, under its fill (so the primaries' slots and the outline are one line). */
function inkWing(ctx: Ctx, g: Wing, ink: number): void {
  ctx.fillStyle = STORK_INK;
  ctx.strokeStyle = STORK_INK;
  ctx.lineWidth = ink * 2;
  ctx.lineJoin = 'round';
  for (const p of [g.body, ...g.prims]) {
    ctx.fill(p);
    ctx.stroke(p);
  }
}

/** A wing's fill: the black flight feathers in the light of their face, the primaries each with its edge, the white
 *  coverts, the lines between the secondaries, the leading edge's light; `far` dims it (the far wing, in the body's
 *  shadow). */
function paintWing(ctx: Ctx, g: Wing, far: number): void {
  const blk = (l: number) => mix(mix('#08080e', '#525466', l), '#08080e', far * 0.5);
  const wht = (l: number) => mix(mix('#8492ae', '#ffffff', l), '#6a7890', far * 0.45);
  ctx.fillStyle = blk(g.lit);
  ctx.fill(g.body);
  ctx.lineJoin = 'round';
  for (const p of g.prims) {
    ctx.fillStyle = blk(g.litH);
    ctx.fill(p);
    ctx.strokeStyle = rgba('#000000', 0.55);
    ctx.lineWidth = 0.7;
    ctx.stroke(p);
  }
  // (the lines between the secondaries fade as the wing turns edge-on, where they'd crowd into stripes)
  ctx.strokeStyle = rgba(blk(Math.min(1, g.lit + 0.35)), 0.8 * sstep(0.2, 0.55, g.open));
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (const [a, b] of g.lines) {
    ctx.moveTo(...a);
    ctx.lineTo(...b);
  }
  ctx.stroke();
  // (the coverts unstroked: at the root they run on into the white of the back with no line between)
  // (towards the shoulder the coverts take the body's own white, so the wing grows out of it with no seam)
  const rg = ctx.createRadialGradient(...g.root, 0, ...g.root, g.span * 0.4);
  rg.addColorStop(0, mix('#eef2f8', '#6a7890', far * 0.45));
  rg.addColorStop(0.35, mix('#eef2f8', '#6a7890', far * 0.45));
  rg.addColorStop(1, wht(g.lit));
  ctx.fillStyle = rg;
  ctx.fill(g.white);
  // the leading edge catching the sun
  ctx.strokeStyle = rgba('#ffffff', 0.55 * g.lit * (1 - far));
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  g.le.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
  ctx.stroke();
}

/** A leg's red, lit along its top (its ink is drawn with the body's, or before it for the far leg). */
function legFill(ctx: Ctx, d: Knot[], col: string, lit: string): void {
  ctx.fillStyle = col;
  ctx.fill(discs(d));
  ctx.fillStyle = lit;
  ctx.fill(discs(d, -0.7, -0.3, -0.6));
}

/** The flier: its far wing behind all, beating with the near; its far leg; then one white shape from its tail to its
 *  bill's tip with the near leg growing out of the belly, inked as one; its near wing rooted in the shoulder over it.
 *  Slow deep beats on the approach and the flight away; in the flare, the body pitched up, the wings beating forward,
 *  the legs down. */
function stork(ctx: Ctx, t: number): void {
  const s = storkAt(t);
  if (!s.on) return;
  ctx.save();
  ctx.globalAlpha = s.a;
  ctx.translate(s.x, s.y);
  ctx.rotate(s.tilt);
  ctx.scale(s.s, s.s);
  const pose = flierPose(s.brake, s.bob);
  const wb = wingbeat(s.th, s.brake);
  const L = 128;
  const far = wingGeom(-1, wb, L, s.bob);
  const near = wingGeom(1, wb, L, s.bob);
  inkWing(ctx, far, 1.4);
  paintWing(ctx, far, 1);
  const legF = spine(pose.legFar);
  ctx.fillStyle = STORK_INK;
  ctx.fill(discs(legF, 1.3));
  legFill(ctx, legF, '#a8302a', '#c8483a');
  const legN = spine(pose.legNear);
  const bodyD = spine(pose.knots);
  storkShape(
    ctx,
    bodyD,
    1.6,
    2.6,
    () => billAndEye(ctx, pose.h, 7, 31, 1.9),
    () => {
      ctx.fill(discs(legN, 1.6));
      inkWing(ctx, near, 1.6);
      legFill(ctx, legN, '#d8402c', '#f2765a');
    },
  );
  paintWing(ctx, near, 0);
  // the near wing's root: where it lies over the body by the shoulder it melts into the body's white, so it grows out
  // of the back rather than sitting on it with a ruled edge
  ctx.save();
  ctx.clip(discs(bodyD));
  const wingAll = new Path2D(near.body);
  for (const p of near.prims) wingAll.addPath(p);
  ctx.clip(wingAll);
  const rg = ctx.createRadialGradient(...near.root, 0, ...near.root, L * 0.3);
  rg.addColorStop(0, rgba('#f6f8fc', 0.95));
  rg.addColorStop(0.5, rgba('#f2f5fa', 0.6));
  rg.addColorStop(1, rgba('#eef2f8', 0));
  ctx.fillStyle = rg;
  ctx.fillRect(near.root[0] - L * 0.3, near.root[1] - L * 0.3, L * 0.6, L * 0.6);
  ctx.restore();
  ctx.restore();
}

/** The bundle: a white cloth knotted at its top, hanging from the bill; set on the sill, its corners fall open on the
 *  little pizza. */
function bundle(ctx: Ctx, P: Parts, t: number): void {
  const s = storkAt(t);
  const b = bundleAt(t, s);
  const open = t >= B.back ? 0 : sstep(B.open0, B.open1, t);
  // the cloth flutters down off the sill into the canal once the little one has hopped out
  const fall = t >= B.back ? 0 : sat((t - B.cloth0) / (B.cloth1 - B.cloth0));
  if (fall >= 1 || (t > B.cloth1 && t < B.back) || !s.on) {
    if (!b.held || fall >= 1) return;
  }
  ctx.save();
  if (b.held) {
    // the knot to the bill
    const [tipX, tipY] = billTip(s);
    ctx.globalAlpha = s.a;
    ctx.strokeStyle = '#f0f0f0';
    ctx.lineWidth = 3 * b.k;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(b.x, b.y - 18 * b.k);
    ctx.stroke();
  }
  let x = b.x;
  let y = b.y;
  let a = 1;
  if (fall > 0) {
    x += fall * 40 + Math.sin(fall * 9) * 10;
    y += fall * fall * (QUAY + 40 - y);
    a = 1 - sstep(0.8, 1, fall);
  }
  ctx.globalAlpha = a * (b.held ? s.a : 1);
  ctx.translate(x, y);
  ctx.rotate(b.swing + (fall > 0 ? Math.sin(fall * 7) * 0.6 : 0));
  ctx.scale(b.k, b.k);
  if (open < 0.02 || fall > 0) {
    // closed: a round sack with two knotted ears, soft folds, lit from the upper left
    const g = ctx.createRadialGradient(-6, -6, 2, 0, 0, 24);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#c8d0dc');
    ctx.fillStyle = g;
    ctx.beginPath();
    if (fall > 0) {
      ctx.ellipse(0, 0, 22, 8, 0, 0, TAU);
    } else {
      ctx.moveTo(-6, -16);
      ctx.bezierCurveTo(-26, -10, -26, 18, 0, 19);
      ctx.bezierCurveTo(26, 18, 26, -10, 6, -16);
      ctx.closePath();
    }
    ctx.fill();
    ctx.strokeStyle = '#4a4a5a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (fall <= 0) {
      ctx.fillStyle = '#f4f4f8';
      ctx.beginPath();
      ctx.ellipse(-6, -19, 4, 6, -0.6, 0, TAU);
      ctx.ellipse(6, -19, 4, 6, 0.6, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = rgba('#8a90a0', 0.5);
      ctx.beginPath();
      ctx.moveTo(-10, -6);
      ctx.quadraticCurveTo(-4, 4, -8, 14);
      ctx.moveTo(8, -6);
      ctx.quadraticCurveTo(4, 6, 8, 14);
      ctx.stroke();
    }
  } else {
    // opening: four corners falling outward round the little one, the cloth spread on the sill
    ctx.fillStyle = '#f4f6fa';
    ctx.strokeStyle = '#4a4a5a';
    ctx.lineWidth = 1.2;
    for (const [dx, dy, rot] of [
      [-1, 0, -1],
      [1, 0, 1],
    ] as [number, number, number][]) {
      ctx.save();
      ctx.translate(dx * 8, 18);
      ctx.rotate(rot * open * 1.3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(dx * 18, -18, dx * 4, -36 + dy);
      ctx.lineTo(dx * -2, -30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.ellipse(0, 18, 26 * (0.6 + open * 0.4), 4, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  void P;
}

/** The pizzas on the sill: three in a row standing up like pies set out to cool; the little new one out of the cloth
 *  (a hop of hello, a sparkle), the end one nudged indoors by Patty to the table, the row shuffling along a place, the
 *  little one hopping in and growing to the others' size. */
function pizzas(ctx: Ctx, P: Parts, t: number): void {
  const sill = DOOR.sill;
  // (each one is queued and they're drawn from right to left (the end one, going indoors, under the rest), so where
  // they overlap the order is the same at the loop's end as at its start, whichever pizza stands where)
  const queue: [number, () => void][] = [];
  const draw = (x: number, k: number, lift: number, a = 1, dark = 0) => queue.push([x, () => paint(x, k, lift, a, dark)]);
  const paint = (x: number, k: number, lift: number, a: number, dark: number) => {
    const s = PZ * k;
    const fw = P.face.width * k;
    ctx.save();
    ctx.globalAlpha = a;
    groundShadow(ctx, x + 2, sill, s * 0.45, 2.5, 0.45 * a, '#2a1010');
    ctx.drawImage(P.face, x - fw / 2, sill - s - lift - 2, fw, fw);
    if (dark > 0) {
      ctx.fillStyle = rgba('#1a0c08', dark);
      ctx.beginPath();
      ctx.arc(x, sill - s / 2 - lift - 2, s / 2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  };
  const sh = sstep(B.shuffle0, B.shuffle1, t);
  const hop = (k: number) => Math.abs(Math.sin(k * Math.PI * 2)) * 13;
  // the end one, nudged in: slides back into the room, smaller and darker, gone
  const nudge = sstep(B.nudge0, B.nudge1, t);
  if (nudge < 1) {
    const k = 1 - nudge * 0.4;
    draw(SLOTS[3] - nudge * 18, k, nudge * 18, 1 - sstep(0.7, 1, nudge), nudge * 0.6);
  }
  // the middle two shuffle along a place
  for (const i of [1, 2]) draw(lerp(SLOTS[i], SLOTS[i + 1], sh), 1, hop(sh) * 0.6);
  // the little new one: out of the cloth (a hop of hello), then into the row, growing up
  const open = sstep(B.open0, B.open1, t);
  if (t >= B.open0) {
    const grow = lerp(0.9, 1, sh);
    const hello = t > B.open1 && t < B.open1 + 0.6 ? Math.abs(Math.sin(((t - B.open1) / 0.6) * Math.PI * 2)) * 12 : 0;
    const nx = lerp(SLOTS[0], SLOTS[1], sh);
    const nk = grow * (0.7 + open * 0.3);
    const ny = hello + hop(sh) + (1 - open) * 4;
    // (new: a warm light round it while it's still little)
    if (sh < 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, nx, sill - (PZ * nk) / 2 - ny, PZ * 1.2, '#fff0c0', 0.5 * open * (1 - sh));
      // a twinkle over it: new
      const tw = 0.6 + 0.4 * Math.sin(t * w(3));
      const gx = nx + PZ * 0.32;
      const gy = sill - PZ * nk - ny - 4;
      ctx.fillStyle = rgba('#ffffff', 0.9 * open * (1 - sh) * tw);
      ctx.fillRect(gx - 6, gy - 0.6, 12, 1.2);
      ctx.fillRect(gx - 0.6, gy - 6, 1.2, 12);
      ctx.restore();
    }
    draw(nx, nk, ny);
    for (const [, f] of queue.sort((a, b) => b[0] - a[0])) f();
    queue.length = 0;
    // a sparkle as it appears
    const k = (t - B.open1 + 0.1) / 0.6;
    if (k > 0 && k < 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, SLOTS[0], sill - 20, 26 + k * 20, '#fff4c8', 0.5 * (1 - k));
      ctx.restore();
    }
  }
  for (const [, f] of queue.sort((a, b) => b[0] - a[0])) f();
  // (at the loop's end the row is three again, in the same places: the start)
}

/** Patty beside the row on the sill's end: a little hop of delight at the new one; the nudge of the end pizza indoors
 *  (she leans over and gives it a push with her toes). */
function patty(ctx: Ctx, P: Parts, t: number): void {
  const n = sstep(B.nudge0 - 0.2, B.nudge0 + 0.2, t) * (1 - sstep(B.nudge1 - 0.1, B.nudge1 + 0.3, t));
  const joy = t > B.open1 && t < B.open1 + 0.7 ? Math.abs(Math.sin(((t - B.open1) / 0.7) * Math.PI * 2)) * 10 : 0;
  const breathe = Math.cos(t * w(1.5)) * 0.015;
  groundShadow(ctx, PATTY.x + 4, DOOR.sill + 1, PATTY.w * 0.42, 3, 0.5, '#2a1010');
  drawLitFoot(ctx, P.patty, { tilt: -n * 0.35, lift: 0, sx: 1 - breathe, sy: 1 + breathe }, PATTY.x - n * 14, DOOR.sill + 1 - joy, PATTY.w);
}

/** The mate on the nest: standing in it side-on, looking out over the town, one shape from its tail to its bill like
 *  the flier (the black of its folded wing a zone in it); now and then it throws its head right back over its
 *  shoulders, bill to the sky, to clatter (whole clatters a loop), the neck bending back into the S. */
function mate(ctx: Ctx, t: number): void {
  const c = Math.max(0, Math.sin(t * w(0.75))) ** 4;
  ctx.save();
  ctx.translate(NEST.x, NEST.y);
  // its legs down into the nest
  ctx.strokeStyle = '#c8302a';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-1, -8);
  ctx.lineTo(-1.5, -1);
  ctx.moveTo(3, -8);
  ctx.lineTo(3.5, -1);
  ctx.stroke();
  const n: [number, number] = [lerp(-9.5, -5, c), lerp(-39, -36.5, c)];
  const h = headAt(n, lerp(Math.PI - 0.3, TAU - 1.3, c), 1, 3.6, 15);
  const knots: Knot[] = [
    [14, -14.5, 1.6],
    [9, -14.5, 4.6],
    [2, -13, 8],
    [-5, -15, 7.6],
    [-9, -20.5, 5.2],
    [-10.5, -27, 3.4],
    [lerp(-7.5, -10.5, c), lerp(-33, -32.5, c), 3],
    [n[0], n[1], 3.1],
    [...h.at(-0.9, 0.2, h.c), 3.3] as Knot,
    [...h.at(0.8, -0.15, h.c), 3.2] as Knot,
    [...h.base, 1.75] as Knot,
    [...h.at(5, 0, h.base), 1.3] as Knot,
    [...h.tip, 0.45] as Knot,
  ];
  // its folded wing's black flight feathers: along its lower back, crossing over the tail to a point
  const wing = spine([
    [-1, -11.5, 3.6],
    [7, -11.5, 3.6],
    [17, -12.5, 1],
  ]);
  const d = spine(knots).concat(wing);
  storkShape(ctx, d, 1.1, 1.2, () => {
    ctx.fillStyle = '#16161e';
    ctx.fill(discs(wing));
    ctx.strokeStyle = rgba('#5a5a6a', 0.8);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(1, -14.2);
    ctx.quadraticCurveTo(8, -14.8, 15, -13);
    ctx.stroke();
    billAndEye(ctx, h, 3.6, 15, 0.85);
  });
  ctx.restore();
}


/** Petals drifting down off the blossom and floating on the canal (falling ones on whole paths a loop). */
function petals(ctx: Ctx, t: number): void {
  for (let i = 0; i < 16; i++) {
    const r = rng(300 + i);
    const t0 = r() * LOOP;
    const u = (((t - t0) / LOOP) % 1 + 1) % 1;
    const x0 = 20 + r() * 150;
    const x = x0 + u * 160 + Math.sin(u * 12 + i) * 12;
    const y = 200 + u * (QUAY + 60 - 200) + (u > 0.78 ? -(u - 0.78) * 260 : 0);
    const spin = Math.cos(u * 18 + i);
    ctx.fillStyle = rgba(i % 2 ? '#ffd8e4' : '#ffffff', 0.9 * Math.min(1, u * 8) * Math.min(1, (1 - u) * 6));
    ctx.beginPath();
    ctx.ellipse(x, y, 2.4, 1.6 * Math.abs(spin) + 0.4, u * 6, 0, TAU);
    ctx.fill();
  }
}

/** Ripples spreading on the canal here and there (each on its own beat, whole a loop). */
function ripples(ctx: Ctx, t: number): void {
  for (let i = 0; i < 4; i++) {
    const r = rng(400 + i);
    const x = 80 + r() * 420;
    const y = QUAY + 30 + r() * 140;
    const k = (((t / LOOP) * 2 + r()) % 1 + 1) % 1;
    const rad = 6 + k * 40;
    ctx.strokeStyle = rgba('#e8f4ff', 0.3 * (1 - k) * sat(k * 6));
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y, rad, rad * 0.22, 0, 0, TAU);
    ctx.stroke();
  }
}

function scene(ctx: Ctx, t: number, still = false): void {
  const P = partsAt();
  // (the still leaves the canal's passing life to the live card)
  if (!still) {
    ripples(ctx, t);
    ducks(ctx, t);
  }
  mate(ctx, t);
  const held = t < B.set || t >= B.back;
  if (!held) bundle(ctx, P, t);
  pizzas(ctx, P, t);
  patty(ctx, P, t);
  if (held) bundle(ctx, P, t);
  stork(ctx, t);
  petals(ctx, t);
}

/** Two ducks paddling slowly along the canal, their wakes spreading behind them (across the card a loop). */
function ducks(ctx: Ctx, t: number): void {
  for (let i = 0; i < 2; i++) {
    const u = (t / LOOP + i * 0.08) % 1;
    const x = lerp(640, -80, u) + i * 34;
    const y = 508 + i * 12;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.5, 1.5);
    ctx.translate(-x, -y);
    const bob = Math.sin(t * w(2) + i) * 1;
    // the wake: a V of ripples behind it
    ctx.strokeStyle = rgba('#e8f4ff', 0.25);
    ctx.lineWidth = 1;
    for (let k = 1; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(x + 8 + k * 10, y + 2 - k * 2.2);
      ctx.lineTo(x + 2, y + 3);
      ctx.lineTo(x + 8 + k * 10, y + 4 + k * 2.2);
      ctx.stroke();
    }
    // the body, the head, the bill
    ctx.fillStyle = i ? '#8a6a4a' : '#6a5a48';
    ctx.beginPath();
    ctx.ellipse(x + 8, y + bob, 10, 5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = i ? '#7a5a3a' : '#2a6a4a';
    ctx.beginPath();
    ctx.arc(x - 1, y - 5 + bob, 4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f0b030';
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 5 + bob);
    ctx.lineTo(x - 9, y - 4 + bob);
    ctx.lineTo(x - 4, y - 3 + bob);
    ctx.fill();
    ctx.restore();
  }
}

/** The still: the little one just out of the cloth beside the row, the stork flying off over the roofs. */
const STILL_T = 3.62;

export const HELPING_CARD: CardSceneSpec = {
  id: 'helping',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 270, y: 186, r: 104 },
  // (the list row: the stork with its bundle and the sill with its row)
  row: { x: 40, y: 80, w: 440, h: 200 },
  budget: 4.5 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'sky', depth: 1, box: { x: 0, y: 0, w: W, h: QUAY }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'town', depth: 0.75, box: { x: 0, y: 120, w: W, h: QUAY - 110 }, draw: (ctx) => townRow(ctx) },
    { id: 'canal', depth: 0.75, box: { x: 0, y: QUAY - 10, w: W, h: H - QUAY + 10 }, draw: (ctx, r) => canal(ctx, r) },
    { id: 'house', depth: 0.55, box: { x: HOUSE.x0 - 4, y: HOUSE.top - 30, w: HOUSE.x1 - HOUSE.x0 + 50, h: QUAY - HOUSE.top + 32 }, draw: (ctx, r) => middleHouse(ctx, r) },
    { id: 'trees', depth: 0.45, box: { x: -120, y: 200, w: W + 240, h: QUAY - 196 }, draw: (ctx) => trees(ctx, rng(9)) },
    { id: 'near', depth: 0.3, box: { x: 0, y: 380, w: W, h: 120 }, draw: (ctx, r) => { boat(ctx, r); rowboat(ctx); } },
    { id: 'moment', stillOnly: true, depth: 0.5, motion: 'sprite', box: { x: 0, y: 40, w: W, h: 400 }, draw: (ctx) => scene(ctx, STILL_T, true) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#fff4e0', 0.03, { warm: '#ffd0a0', cool: '#6a8ac8', a: 0.1 }),
  shade: cardVignette({ frame: 'full' }, 0.3, '#0a1418', 0.55),
};

registerCardScene(HELPING_CARD, (k) => {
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
      ctx.translate(...k.shift(0.5));
      scene(ctx, t);
      ctx.restore();
    },
  };
});
