// Tickle Feather's card (Rare: a still and one idle beat; the Rare gate, TF1, the skywalk). From under a glass skywalk
// cantilevered out over a red canyon: Barefoot Bob stands on the glass at its front edge, his toes pressed flat on it
// (their pads pale where they touch), the canyon's far wall in bands of sandstone below, eagles soaring under the deck.
// A long feather drifts up underneath the glass to his toes. Every few seconds it sweeps across them: his toes curl
// tight, he squirms and giggles (sparkles), then settles.
//
// Far to near: the sky, the far wall and the eagles, the near cliff and the deck's underside (painted once); Bob (a
// sprite, and his curled pose live only); the deck's front edge and the toe pads (a strip over him); the feather (a
// sprite the beat sways). Live: the beat.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, glowFast, lightPool } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { RARE_BUDGET, bump, rareLive, spring, squash } from '../../art/scene/rare';
import { cloud, skyFill } from '../../art/scene/sky';
import { flyer } from '../../art/scene/flyers';
import { pose } from '../../art/style/kit';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The deck: the top of the glass at its front edge (where Bob's sole is), the front face below it, the underside
 *  running back (up the picture) to its back edge. */
const TOP = 160;
const FACE = 12;
const BACK = 118;
/** Bob: his sole's contact and his width. */
const BOB = { x: 270, w: 150 };
/** The feather: its quill's end (the pivot) and its tip, just under his toes. */
const QUILL = { x: 400, y: 288 };
const TIP = { x: 292, y: 170 };
/** The far rim of the canyon (its top edge across the picture). */
const RIM = 206;

/** The canyon's light: a high sun from the upper left, the sandstone's warm bounce from below, the sky's rim. */
const LIGHT: FootLight = {
  key: { from: [-0.7, -0.6], lit: '#fff4e6', shade: '#b69aa8' },
  wash: '#fff6ee',
  bounce: { col: '#ff9a5a', a: 0.38, h: 0.42 },
  rims: [{ from: [0.8, -0.5], col: '#dff0ff', a: 0.8, w: 2 }],
  fade: [200, 128],
};

// ——— the world ———

/** A ragged rim line across x0…x1 at y (mesas and notches), as points. */
function rimLine(r: R, x0: number, x1: number, y: number, rough: number): [number, number][] {
  const pts: [number, number][] = [];
  let h = 0;
  for (let x = x0; x <= x1 + 1; x += 6) {
    if (r() < 0.06) h = (r() - 0.3) * rough;
    pts.push([x, y + h + (r() - 0.5) * 1.6]);
  }
  return pts;
}

/** A canyon wall below a rim: sandstone in bands (cream, rust, plum), its face lit warm from the left, eroded runnels,
 *  darkening into the depth below. */
function wall(ctx: Ctx, r: R, pts: [number, number][], bottom: number, o: { lit: number; air: number; seed: number }): void {
  const path = new Path2D();
  path.moveTo(pts[0][0], bottom);
  for (const [x, y] of pts) path.lineTo(x, y);
  path.lineTo(pts[pts.length - 1][0], bottom);
  path.closePath();
  const top = Math.min(...pts.map((p) => p[1]));
  const x0 = pts[0][0];
  const x1 = pts[pts.length - 1][0];
  ctx.save();
  ctx.clip(path);
  surface(ctx, r, { x: x0, y: top, w: x1 - x0, h: bottom - top }, '#c4673e', { vary: 0.5, cells: 6, warm: '#e8935a', cool: '#7a3a46', grain: 0.25, seed: o.seed });
  // the strata: wavy bands of different stone, thicker and fewer near the top (the cliff-forming layers)
  const bands = ['#e8c79a', '#b8553a', '#d98a52', '#8a4a5a', '#e0a870', '#a44a34', '#c97a4c', '#7a4256'];
  let y = top + 6;
  let i = 0;
  while (y < bottom) {
    const h = 5 + r() * 12;
    const col = bands[(i + o.seed) % bands.length];
    ctx.fillStyle = rgba(col, 0.55);
    ctx.beginPath();
    ctx.moveTo(x0, y);
    for (let x = x0; x <= x1; x += 10) ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 1.5);
    for (let x = x1; x >= x0; x -= 10) ctx.lineTo(x, y + h + Math.sin(x * 0.025 + i * 2) * 1.5);
    ctx.closePath();
    ctx.fill();
    // a ledge's lit lip on a hard band
    if (i % 3 === 0) {
      ctx.fillStyle = rgba('#ffe2b8', 0.35);
      ctx.fillRect(x0, y - 0.6, x1 - x0, 1.2);
    }
    y += h;
    i++;
  }
  // runnels: vertical gullies down the face, shaded on their right (the sun's on the left)
  for (let k = 0; k < (x1 - x0) / 14; k++) {
    const gx = x0 + r() * (x1 - x0);
    const gy = top + 4 + r() * 10;
    const gl = 20 + r() * (bottom - gy);
    const g = ctx.createLinearGradient(0, gy, 0, gy + gl);
    g.addColorStop(0, rgba('#4a1e2a', 0.32));
    g.addColorStop(1, rgba('#4a1e2a', 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.5 + r() * 3;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + (r() - 0.5) * 8, gy + gl * 0.5, gx + (r() - 0.5) * 10, gy + gl);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffd2a0', 0.18);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gx - 2, gy);
    ctx.quadraticCurveTo(gx - 2 + (r() - 0.5) * 8, gy + gl * 0.5, gx - 2, gy + gl * 0.7);
    ctx.stroke();
  }
  // the sun across the face from the left, and the depth falling into shade and violet air below
  const lg = ctx.createLinearGradient(x0, 0, x1, 0);
  lg.addColorStop(0, rgba('#ffcf8a', 0.22 * o.lit));
  lg.addColorStop(1, rgba('#ffcf8a', 0));
  ctx.fillStyle = lg;
  ctx.fillRect(x0, top, x1 - x0, bottom - top);
  const dg = ctx.createLinearGradient(0, top, 0, bottom);
  dg.addColorStop(0, rgba('#9ab8e0', o.air * 0.5));
  dg.addColorStop(0.35, rgba('#7a5a8a', o.air * 0.25));
  dg.addColorStop(1, rgba('#2a1830', 0.55));
  ctx.fillStyle = dg;
  ctx.fillRect(x0, top, x1 - x0, bottom - top);
  ctx.restore();
  // the rim catching the sun
  ctx.strokeStyle = rgba('#ffe8c0', 0.6);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  pts.forEach(([x, y2], j) => (j ? ctx.lineTo(x, y2) : ctx.moveTo(x, y2)));
  ctx.stroke();
}

function world(ctx: Ctx, r: R): void {
  // the sky: deep overhead (we look up), paling to the far rim
  skyFill(ctx, { x: 0, y: 0, w: W, h: RIM + 10 }, [
    [0, '#2c64b4'],
    [0.5, '#5a96d8'],
    [1, '#b8d8f0'],
  ]);
  lightPool(ctx, 40, -30, 260, 160, '#fff2d0', 0.35, 'screen');
  cloud(ctx, r, 470, 70, 150, 40, { lit: '#ffffff', body: '#dce8f6', shadow: '#8aa0c8', sunX: 0, sunY: 0, rim: 0.4 });
  cloud(ctx, r, 140, 40, 110, 28, { lit: '#ffffff', body: '#e2ecf8', shadow: '#9ab0d0', sunX: 0, sunY: 0, rim: 0.4, a: 0.8 });
  // the far rim beyond, hazy, then the far wall
  wall(ctx, r, rimLine(r, 0, W, RIM - 14, 10), RIM + 30, { lit: 0.6, air: 0.9, seed: 3 });
  wall(ctx, r, rimLine(r, 0, W, RIM, 16), H, { lit: 1, air: 0.35, seed: 0 });
  // eagles soaring in the gulf under the deck, lit from below by the canyon
  const eagles: [number, number, number, number, number][] = [
    [150, 250, 0.7, 0.3, 1],
    [480, 226, 0.45, 0.7, -1],
    [90, 214, 0.22, 0.1, 1],
  ];
  for (const [x, y, s, beat, face] of eagles)
    flyer(ctx, x, y, s, beat, { kind: 'bird', face, col: '#4a2a1e', rimCol: '#ffb070', rim: 0.6, skyCol: '#c8dcf0', bank: face * 0.15 });
  // a spur of the canyon nearer on the right, in the shade below the rim, for depth
  const spur = new Path2D();
  spur.moveTo(W, 228);
  spur.bezierCurveTo(520, 232, 470, 250, 430, 268);
  spur.bezierCurveTo(400, 282, 380, 292, 370, H);
  spur.lineTo(W, H);
  spur.closePath();
  ctx.save();
  ctx.clip(spur);
  surface(ctx, r, { x: 360, y: 220, w: 200, h: 80 }, '#7a3a3e', { vary: 0.5, cells: 3, warm: '#a8584a', cool: '#3a1e30', grain: 0.3, seed: 5 });
  for (let y = 232; y < H; y += 6 + r() * 6) {
    ctx.fillStyle = rgba(r() < 0.5 ? '#c07050' : '#3a1a28', 0.3);
    ctx.fillRect(360, y, 200, 1.5 + r() * 2);
  }
  ctx.restore();
  ctx.strokeStyle = rgba('#ffc898', 0.55);
  ctx.lineWidth = 1.4;
  ctx.stroke(spur);
  // the depth's violet haze along the bottom, and a thread of river glinting far down
  const dg = ctx.createLinearGradient(0, 250, 0, H);
  dg.addColorStop(0, rgba('#3a2040', 0));
  dg.addColorStop(1, rgba('#3a2040', 0.35));
  ctx.fillStyle = dg;
  ctx.fillRect(0, 250, W, H - 250);
  // the near cliff on the left, in shade: the deck's anchor, its strata catching the warm bounce on their lips
  const near = new Path2D();
  near.moveTo(0, 0);
  near.lineTo(64, 0);
  near.bezierCurveTo(78, 30, 70, 70, 88, 104);
  near.lineTo(96, 176);
  near.bezierCurveTo(84, 210, 92, 246, 74, 272);
  near.lineTo(64, H);
  near.lineTo(0, H);
  near.closePath();
  ctx.save();
  ctx.clip(near);
  surface(ctx, r, { x: 0, y: 0, w: 100, h: H }, '#5a2c3a', { vary: 0.6, cells: 3, warm: '#8a4448', cool: '#2a1424', grain: 0.35, seed: 9 });
  for (let y = 6; y < H; y += 8 + r() * 12) {
    const h = 2 + r() * 4;
    ctx.fillStyle = rgba('#2a1220', 0.45);
    ctx.fillRect(0, y + h, 100, 1.6);
    ctx.fillStyle = rgba('#d0806a', 0.28);
    ctx.fillRect(0, y, 100, 1.2);
  }
  const cg = ctx.createLinearGradient(0, 0, 100, 0);
  cg.addColorStop(0, rgba('#1a0a18', 0.4));
  cg.addColorStop(1, rgba('#1a0a18', 0));
  ctx.fillStyle = cg;
  ctx.fillRect(0, 0, 100, H);
  ctx.restore();
  ctx.strokeStyle = rgba('#ffb888', 0.5);
  ctx.lineWidth = 1.6;
  ctx.stroke(near);
  deckUnder(ctx);
}

/** The deck's underside, seen from below as it runs back from the front edge: green-tinted glass in panes between
 *  steel ribs converging to the back beam, the sky and Bob's foot showing through it; the cantilever's steel box beam
 *  along the back, bolted to the cliff. */
function deckUnder(ctx: Ctx): void {
  const front = TOP + FACE;
  // the glass underside: a band from the front face up to the back beam, a little narrower at the back (perspective)
  const band = new Path2D();
  band.moveTo(0, front);
  band.lineTo(W, front);
  band.lineTo(W, BACK);
  band.lineTo(0, BACK);
  band.closePath();
  ctx.save();
  ctx.clip(band);
  const g = ctx.createLinearGradient(0, BACK, 0, front);
  g.addColorStop(0, rgba('#5aa8a0', 0.28));
  g.addColorStop(1, rgba('#7ad0c0', 0.16));
  ctx.fillStyle = g;
  ctx.fillRect(0, BACK, W, front - BACK);
  // reflections of the canyon's warm light in the glass, slanting streaks
  for (let i = 0; i < 6; i++) {
    const x = 30 + i * 96;
    const sg = ctx.createLinearGradient(x, BACK, x + 50, front);
    sg.addColorStop(0, rgba('#ffffff', 0));
    sg.addColorStop(0.5, rgba('#fff0e0', 0.12));
    sg.addColorStop(1, rgba('#ffffff', 0));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(x, BACK);
    ctx.lineTo(x + 26, BACK);
    ctx.lineTo(x + 70, front);
    ctx.lineTo(x + 44, front);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // the steel ribs under the glass, converging up towards a vanishing point high above
  const vx = 280;
  ctx.lineCap = 'round';
  for (let i = -3; i <= 3; i++) {
    const xf = vx + i * 150;
    const xb = vx + i * 112;
    ctx.strokeStyle = '#3a3a44';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(xf, front);
    ctx.lineTo(xb, BACK + 8);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffb880', 0.55);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(xf - 2, front);
    ctx.lineTo(xb - 2, BACK + 8);
    ctx.stroke();
  }
  // the deck's back edge: a slim steel frame, its underside caught by the canyon's warm bounce
  ctx.fillStyle = '#3a3a46';
  ctx.fillRect(0, BACK - 4, W, 6);
  ctx.fillStyle = rgba('#ffc8a0', 0.6);
  ctx.fillRect(0, BACK + 1.5, W, 1.2);
  // the anchor plate where the deck meets the cliff, bolted
  ctx.fillStyle = '#4a4a56';
  ctx.fillRect(70, BACK - 8, 30, TOP + FACE - BACK + 12);
  ctx.fillStyle = rgba('#ffc8a0', 0.4);
  ctx.fillRect(98, BACK - 8, 2, TOP + FACE - BACK + 12);
  for (let y = BACK; y < TOP + FACE; y += 14) {
    ctx.fillStyle = '#22222a';
    ctx.beginPath();
    ctx.arc(78, y, 2, 0, Math.PI * 2);
    ctx.arc(92, y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // the glass railing along the back edge: slim lit posts, a handrail, the panes faintly green against the sky
  ctx.fillStyle = rgba('#e8f8f0', 0.1);
  ctx.fillRect(0, 58, W, BACK - 62);
  for (let x = 24; x < W; x += 106) {
    ctx.fillStyle = '#5a5a66';
    ctx.fillRect(x, 58, 3, BACK - 60);
    ctx.fillStyle = rgba('#fff0e0', 0.6);
    ctx.fillRect(x, 58, 1, BACK - 60);
  }
  ctx.fillStyle = '#6a6a76';
  ctx.fillRect(0, 54, W, 4);
  ctx.fillStyle = rgba('#ffffff', 0.6);
  ctx.fillRect(0, 54, W, 1.2);
}

/** The pads of his toes pressed pale and flat on the glass, seen through the slab (with him: they go when he curls). */
function pads(ctx: Ctx): void {
  // the toes' pads flattened on the glass (seen through the slab)
  const toes: [number, number, number][] = [
    [-0.33, 0.12, 0.13],
    [-0.13, 0.1, 0.105],
    [0.04, 0.09, 0.095],
    [0.19, 0.08, 0.085],
    [0.31, 0.07, 0.07],
  ];
  for (const [dx, , rr] of toes) {
    const x = BOB.x + dx * BOB.w;
    const rx = rr * BOB.w * 0.75;
    const pg = ctx.createRadialGradient(x - rx * 0.2, TOP + 4, 0, x, TOP + 5, rx);
    pg.addColorStop(0, rgba('#fff4ec', 0.95));
    pg.addColorStop(0.6, rgba('#f6d4c8', 0.8));
    pg.addColorStop(1, rgba('#e8b0a8', 0));
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(x, TOP + 5, rx, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba('#c48080', 0.45);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(x, TOP + 5, rx * 0.8, 3.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // the ball of the foot, a wider flat pad behind them
  const bg = ctx.createRadialGradient(BOB.x, TOP + 9, 0, BOB.x, TOP + 9, BOB.w * 0.36);
  bg.addColorStop(0, rgba('#f8dcd0', 0.55));
  bg.addColorStop(1, rgba('#f8dcd0', 0));
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(BOB.x, TOP + 9, BOB.w * 0.36, 3, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** The deck's front edge (in front of Bob's toes): the thick glass slab's face, green at its edge, a bright line where
 *  the sun catches it, and the pads of his toes pressed pale and flat on the glass, seen through it. */
function deckFront(ctx: Ctx): void {
  const front = TOP + FACE;
  // the face of the slab
  const g = ctx.createLinearGradient(0, TOP, 0, front);
  g.addColorStop(0, rgba('#bff0e0', 0.55));
  g.addColorStop(0.3, rgba('#5ab8a0', 0.45));
  g.addColorStop(1, rgba('#2a7a70', 0.6));
  ctx.fillStyle = g;
  ctx.fillRect(0, TOP, W, FACE);
  // the sun along the top edge, the face's edge line
  ctx.fillStyle = rgba('#ffffff', 0.85);
  ctx.fillRect(0, TOP - 0.8, W, 1.6);
  ctx.fillStyle = rgba('#103a38', 0.75);
  ctx.fillRect(0, front - 1.2, W, 1.6);
  for (let x = 40; x < W; x += 140) glowFast(ctx, x, TOP, 10, '#ffffff', 0.35);
}

/** The feather: a long white plume with a rosy blush, its quill curving down to QUILL, its tip at TIP; two soft vanes
 *  either side of the shaft (filled, then combed with fine barbs, split here and there), the canyon's warm light on its
 *  underside and the sky's cool on its top. */
function feather(ctx: Ctx, r: R): void {
  const at = (k: number): [number, number] => {
    // a gentle S along its length
    const mx = (QUILL.x + TIP.x) / 2 + 30;
    const my = (QUILL.y + TIP.y) / 2 + 6;
    const u = 1 - k;
    const bend = Math.sin(k * Math.PI * 2) * 4;
    return [u * u * QUILL.x + 2 * u * k * mx + k * k * TIP.x + bend, u * u * QUILL.y + 2 * u * k * my + k * k * TIP.y];
  };
  const normal = (k: number): [number, number, number, number] => {
    const [x, y] = at(k);
    const [x2, y2] = at(Math.min(1, k + 0.01));
    const l = Math.hypot(x2 - x, y2 - y) || 1;
    return [(x2 - x) / l, (y2 - y) / l, -(y2 - y) / l, (x2 - x) / l];
  };
  /** The vane's half-width at k (0 at the quill's bare end, widest two thirds up, rounded to the tip). */
  const width = (k: number, side: number) => (k < 0.12 ? 0 : Math.sin(((k - 0.12) / 0.88) ** 0.8 * Math.PI) ** 0.7 * (side > 0 ? 30 : 24));
  for (const side of [1, -1]) {
    const edge: [number, number][] = [];
    for (let i = 0; i <= 40; i++) {
      const k = 0.12 + (i / 40) * 0.88;
      const [x, y] = at(k);
      const [tx, ty, nx, ny] = normal(k);
      const w = width(k, side);
      // the barbs sweep towards the tip, so the vane's edge sits a little ahead of where it leaves the shaft
      edge.push([x + nx * w * side + tx * w * 0.5, y + ny * w * side + ty * w * 0.5]);
    }
    const vane = new Path2D();
    const [sx, sy] = at(0.12);
    vane.moveTo(sx, sy);
    for (const [x, y] of edge) vane.lineTo(x, y);
    for (let i = 40; i >= 0; i--) {
      const [x, y] = at(0.12 + (i / 40) * 0.88);
      vane.lineTo(x, y);
    }
    vane.closePath();
    const [ax, ay] = at(0.2);
    const [bx, by] = at(1);
    const g = ctx.createLinearGradient(ax, ay, bx, by);
    g.addColorStop(0, side > 0 ? '#f6c8d4' : '#fbe4ea');
    g.addColorStop(0.5, '#fff6f8');
    g.addColorStop(1, '#ffffff');
    ctx.save();
    ctx.filter = 'blur(0.6px)';
    ctx.fillStyle = g;
    ctx.fill(vane);
    ctx.restore();
    // combed: fine barbs across it, lighter along their tips; a few splits
    ctx.save();
    ctx.clip(vane);
    for (let i = 0; i < 90; i++) {
      const k = 0.12 + (i / 90) * 0.88;
      const [x, y] = at(k);
      const [tx, ty, nx, ny] = normal(k);
      const w = width(k, side) + 4;
      ctx.strokeStyle = rgba(i % 7 === 0 ? '#c89aac' : '#ffffff', i % 7 === 0 ? 0.45 : 0.35);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + nx * w * 0.6 * side, y + ny * w * 0.6 * side, x + nx * w * side + tx * w * 0.55, y + ny * w * side + ty * w * 0.55);
      ctx.stroke();
      if (r() < 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }
    }
    // the shade on its underside (the canyon's warm bounce) and the sky on its top
    const sg = ctx.createLinearGradient(0, TIP.y, 0, QUILL.y);
    sg.addColorStop(0, rgba('#cfe4ff', side > 0 ? 0.1 : 0.25));
    sg.addColorStop(1, rgba('#ff9a6a', side > 0 ? 0.35 : 0.15));
    ctx.fillStyle = sg;
    ctx.fillRect(TIP.x - 60, TIP.y - 20, QUILL.x - TIP.x + 120, QUILL.y - TIP.y + 40);
    ctx.restore();
    ctx.strokeStyle = rgba('#b8889a', 0.5);
    ctx.lineWidth = 0.8;
    ctx.stroke(vane);
  }
  // the shaft, pale and glossy
  ctx.lineCap = 'round';
  for (const [col, lw] of [['#c8a8a0', 2.6], ['#fff8f0', 1.2]] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const [x, y] = at(i / 40);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  // the downy fluff at its base
  for (let i = 0; i < 22; i++) {
    const [x, y] = at(0.08 + r() * 0.1);
    const a = r() * Math.PI * 2;
    ctx.strokeStyle = rgba('#ffffff', 0.55);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6 - 3, x + Math.cos(a) * 12, y + Math.sin(a) * 9);
    ctx.stroke();
  }
}

// ——— the foot ———

const REST_POSE = pose({ curl: -0.55, wiggle: [0.5, -0.3, 0.3, -0.3, 0.45] });
const CURL_POSE = pose({ curl: 0.9, wiggle: [0.6, -0.4, 0.5, -0.5, 0.4] });

function bob(ctx: Ctx, p: typeof REST_POSE): void {
  const f = litFoot('bob', p, BOB.w, { leg: 120, light: LIGHT });
  drawLitFoot(ctx, f, { tilt: 0, sx: 1, sy: 1, lift: 0 }, BOB.x, TOP, BOB.w);
  if (p === REST_POSE) pads(ctx);
}

export const TICKLE_CARD: CardSceneSpec = {
  id: 'tickle',
  frame: 'window',
  motion: 'idle',
  focus: { x: 280, y: 128, r: 100 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'bob', motion: 'sprite', box: { x: BOB.x - 92, y: 8, w: 184, h: TOP + 6 }, draw: (ctx) => bob(ctx, REST_POSE) },
    { id: 'curl', motion: 'sprite', liveOnly: true, box: { x: BOB.x - 92, y: 8, w: 184, h: TOP - 4 }, draw: (ctx) => bob(ctx, CURL_POSE) },
    { id: 'front', box: { x: 0, y: TOP - 4, w: W, h: FACE + 8 }, draw: (ctx) => deckFront(ctx) },
    { id: 'feather', motion: 'sprite', box: { x: TIP.x - 40, y: TIP.y - 16, w: QUILL.x - TIP.x + 80, h: QUILL.y - TIP.y + 30 }, draw: (ctx, r) => feather(ctx, r) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0e0', 0.04, { warm: '#ffc890', cool: '#7aa0d8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.32, '#1a0e1c', 0.5),
};

registerCardScene(
  TICKLE_CARD,
  rareLive({
    loop: 5,
    at: 2.6,
    dur: 1.6,
    sprites: { bob: 1, curl: 0, feather: 1 },
    setup(k) {
      const bobS = k.sprite('bob');
      const curlS = k.sprite('curl');
      const fe = k.sprite('feather');
      fe.pivot = [QUILL.x, QUILL.y];
      bobS.pivot = curlS.pivot = [BOB.x, TOP];
      let giggle = 0;
      return {
        beat(u) {
          // the feather rises and sweeps to and fro under the toes
          const sweep = bump(u, 0.5);
          fe.y = -10 * sweep;
          fe.rotation = Math.sin(u * Math.PI * 6) * 0.12 * sweep;
          // the toes curl tight while it tickles, a squirm of squash and a wriggle
          const c = bump(u, 0.3);
          const curled = c > 0.3;
          bobS.alpha = curled ? 0 : 1;
          curlS.alpha = curled ? 1 : 0;
          const w = spring(u, 7, 0.12) * 0.6 + Math.sin(u * Math.PI * 10) * 0.3 * c;
          for (const s of [bobS, curlS]) {
            squash(s, w, 0.07);
            s.rotation = Math.sin(u * Math.PI * 8) * 0.05 * c;
          }
          giggle = c;
        },
        rest() {
          giggle = 0;
        },
        draw(ctx, u) {
          // the giggle: sparkles popping round his toes
          if (giggle <= 0.05) return;
          for (let i = 0; i < 6; i++) {
            // either side of his toes, popping and fading in turn
            const side = i % 2 ? 1 : -1;
            const ph = (u * 3 + i / 6) % 1;
            const x = BOB.x + side * (BOB.w * 0.5 + 10 + (i >> 1) * 12);
            const y = TOP - 18 - (i >> 1) * 22 - ph * 10;
            const s = (5 + (i % 3) * 2) * Math.sin(ph * Math.PI);
            const a = giggle * Math.sin(ph * Math.PI);
            glowFast(ctx, x, y, s * 1.6, '#fff2b0', 0.5 * a);
            ctx.fillStyle = rgba('#ffffff', a);
            ctx.beginPath();
            ctx.moveTo(x, y - s);
            ctx.quadraticCurveTo(x, y, x + s, y);
            ctx.quadraticCurveTo(x, y, x, y + s);
            ctx.quadraticCurveTo(x, y, x - s, y);
            ctx.quadraticCurveTo(x, y, x, y - s);
            ctx.fill();
          }
        },
      };
    },
  }),
);
