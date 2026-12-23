// Haggler's card (Rare: a still and one idle beat; the gate's HG5, the brass scales; painted in Rare batch 4, relit in
// Rare batch 5, 2026-12-15). Each topping bought takes 10% off the next, so the price is weighed and talked down: a
// merchant's stall in a bazaar at night, and filling it a big polished brass balance on the counter, a heap of
// pepperoni slices on one pan and stacks of coins on the other. The coins are hopping off: the coin pan has risen, the
// pepperoni sunk, a coin is in the air beside the stack and the ones before it lie in a heap on the counter. Every few
// seconds that coin lands on the heap, the next hops off and the lightened pan bobs up on its chains.
//
// Lit with the kit's lighting pass (keyLight): the brass is the light, polished to a blaze with its heart at the
// column's head; the stall (a kilim on the wall, the walnut counter) falls away into a plum dark round it, every brass
// form rimmed in its gold, the night through the arch a cool fill from the right. The coins are plain (no stamp).
//
// Far to near: the stall, the arch, the counter and the coins on it, the pillar (all still); the beam and the two pans
// (sprites: the beam tips on its pivot, the pans ride up and down with its ends), the still's hopping coin (a sprite,
// hidden in the beat). Live: the hopping coins and their glints (top).

import { CARD_LINE, type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type R, glowAt, glowFast, lightPool, solid } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { RARE_BUDGET, type RareAmbient, bump, rareLive, rise, spring } from '../../art/scene/rare';
import { texture } from '../../art/scene/texture';
import { coin, polish, twinkle } from '../../art/scene/treasure';
import { type Ctx, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#120812';
const BRASS = '#ecb848';
const BRASS_INK = '#3a1c06';
/** The counter: its top's back edge, its front lip, its face below. */
const CT = { back: 206, lip: 278 };
/** The balance: the pillar's foot on the counter, the beam's pivot, its arms, its tilt at rest (the pepperoni's side
 *  down), how far the chains hang the pans' rims below the beam's ends. */
const SC = { x: 288, foot: 252, pivot: 60, arm: 142, tilt: 0.16 };
const CHAIN = { l: 104, r: 98 };
/** A pan's rim (half-width, its ellipse's depth) and its bowl's depth. */
const PAN = { rx: 80, ry: 17, deep: 28 };
/** The coins' hop: from the top of the coin stack, out past the pan's rim, down onto the heap on the counter; the
 *  still's coin is HOP_REST of the way along. */
const HOP = { x1: 388, y1: 250, cx: 498, cy: -8 };
const HOP_REST = 0.45;
/** The hopping coin's radius. */
const HOP_R = 17;

/** The night outside the stall's arch: a cool fill rimming the far sides of things. */
const NIGHT = { x: 520, y: 120, col: '#6a8cff', a: 0.45, reach: 340, rim: 0.85, rimW: 2.5 };
/** The arch in the back wall at the right, open onto the night bazaar. */
const ARCH = { x0: 368, x1: 548, top: 26, foot: CT.back };
/** The one light: the brass itself, polished to a blaze, its heart at the column's head under the beam. */
const L = keyLight({ x: SC.x, y: SC.pivot + 52, col: '#ffb43a', reach: 250, dark: '#08040e', fill: '#2e2448', hot: '#fff6d8' });

type P = Path2D | CanvasRenderingContext2D;

/** A beam end at the rest tilt (side -1 left, 1 right), and its hook's eye where the chains hang. */
function endAt(side: -1 | 1): [number, number] {
  return [SC.x + side * SC.arm * Math.cos(SC.tilt), SC.pivot - side * SC.arm * Math.sin(SC.tilt)];
}
/** A pan's rim centre at the rest tilt. */
function panAt(side: -1 | 1): [number, number] {
  const [x, y] = endAt(side);
  return [x, y + (side < 0 ? CHAIN.l : CHAIN.r)];
}
/** The top of the coin stack on the right pan, where each coin hops from. */
function stackTop(): [number, number] {
  const [x, y] = panAt(1);
  return [x + 16, y - 44];
}
/** The hop's path at s (0 the stack's top … 1 the heap): up and out past the pan's rim, then down onto the heap. */
function hopAt(s: number): [number, number] {
  const [x0, y0] = stackTop();
  const t = 1 - s;
  return [t * t * x0 + 2 * t * s * HOP.cx + s * s * HOP.x1, t * t * y0 + 2 * t * s * HOP.cy + s * s * HOP.y1];
}

/** A turned or rounded form's shading over what's painted in `path`: the side towards the brass's heart hot, the far side falling to a
 *  deep shade, the night's cool rim along its far edge (across x for a column or a bowl, down y for a bar). */
function form(c: Ctx, path: (p: P) => void, box: { x: number; y: number; w: number; h: number }, across: 'x' | 'y' = 'x', a = 1, flip = false): void {
  c.save();
  c.beginPath();
  path(c);
  c.clip();
  const g = across === 'x' ? c.createLinearGradient(flip ? box.x + box.w : box.x, 0, flip ? box.x : box.x + box.w, 0) : c.createLinearGradient(0, box.y, 0, box.y + box.h);
  g.addColorStop(0, rgba('#fff4c8', 0.3 * a));
  g.addColorStop(0.2, rgba('#fff4c8', 0.42 * a));
  g.addColorStop(0.36, rgba('#fff4c8', 0));
  g.addColorStop(0.6, rgba('#1a0804', 0.3 * a));
  g.addColorStop(0.8, rgba('#140408', 0.62 * a));
  g.addColorStop(0.9, rgba('#3a3a7a', 0.4 * a));
  g.addColorStop(1, rgba(NIGHT.col, 0.7 * a));
  c.fillStyle = g;
  c.fillRect(box.x, box.y, box.w, box.h);
  c.restore();
}

/** A hot specular on polished brass (added): a soft streak along a line, its white core. */
function spec(c: Ctx, pts: [number, number][], w: number, a = 0.8): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [ww, col, aa] of [[w * 2.4, '#ffb848', a * 0.35], [w, '#fff0b8', a]] as const) {
    c.strokeStyle = rgba(col, aa);
    c.lineWidth = ww;
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }
  c.restore();
}

// ——— the stall ———

function stall(ctx: Ctx, r: R): void {
  // the back wall: rough plaster in a plum dark
  surface(ctx, r, { x: 0, y: 0, w: W, h: CT.back + 4 }, '#3a2436', { vary: 0.5, cells: 6, strokes: 1, warm: '#5a3030', cool: '#1c1232', mottle: 0.45, seed: 21 });
  texture(ctx, 'stone', (c) => c.rect(0, 0, W, CT.back + 4), { x: 0, y: 0, w: W, h: CT.back + 4 }, { scale: 140, alpha: 0.3 });
  kilim(ctx, r);
  // the stall's roof beam across the top
  solid(ctx, (p) => p.rect(-4, -4, W + 8, 14), { x: -4, y: -4, w: W + 8, h: 14 }, 'wood', '#4a2e22', { line: CARD_LINE * 0.8, ink: INK, depth: 0.3 });
  // the brass's blaze over the wall behind it, before the surround
  glowAt(ctx, L.x, L.y + 20, 260, '#ff9a3a', 0.22, 0.8);
}

/** A kilim hung on the wall at the left: rows of stepped diamonds in madder, indigo and saffron, hanging in soft folds,
 *  fringed at the foot. */
function kilim(ctx: Ctx, r: R): void {
  const x0 = 14;
  const x1 = 176;
  const y0 = 10;
  const y1 = 150;
  const shape = (p: P) => {
    p.moveTo(x0, y0);
    p.lineTo(x1, y0);
    p.lineTo(x1 + 3, y1);
    p.lineTo(x0 - 2, y1 + 3);
    p.closePath();
  };
  ctx.save();
  ctx.beginPath();
  shape(ctx);
  ctx.clip();
  ctx.fillStyle = '#6a1a1c';
  ctx.fillRect(x0 - 4, y0, x1 - x0 + 8, y1 - y0 + 6);
  // borders and rows of diamonds
  for (const [y, h, col] of [[y0, 12, '#2a2a5a'], [y1 - 12, 14, '#2a2a5a'], [y0 + 12, 4, '#d8a040'], [y1 - 16, 4, '#d8a040']] as const) {
    ctx.fillStyle = col;
    ctx.fillRect(x0 - 4, y, x1 - x0 + 8, h);
  }
  for (let row = 0; row < 3; row++) {
    const cy = y0 + 38 + row * 42;
    for (let i = 0; i < 4; i++) {
      const cx = x0 + 22 + i * 40 + (row % 2) * 20;
      for (const [s, col] of [[17, '#a8742a'], [12, '#22305e'], [7, '#c8b898'], [3, '#6a1a1c']] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        // stepped: a diamond with notched sides
        ctx.moveTo(cx, cy - s);
        ctx.lineTo(cx + s * 0.5, cy - s * 0.5);
        ctx.lineTo(cx + s * 0.5, cy - s * 0.3);
        ctx.lineTo(cx + s, cy);
        ctx.lineTo(cx + s * 0.5, cy + s * 0.3);
        ctx.lineTo(cx + s * 0.5, cy + s * 0.5);
        ctx.lineTo(cx, cy + s);
        ctx.lineTo(cx - s * 0.5, cy + s * 0.5);
        ctx.lineTo(cx - s * 0.5, cy + s * 0.3);
        ctx.lineTo(cx - s, cy);
        ctx.lineTo(cx - s * 0.5, cy - s * 0.3);
        ctx.lineTo(cx - s * 0.5, cy - s * 0.5);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  texture(ctx, 'wool', shape, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, { scale: 30, alpha: 0.8 });
  // the folds: soft vertical bands of shade and light
  for (let i = 0; i < 5; i++) {
    const fx = x0 + 12 + i * 34 + (r() - 0.5) * 8;
    const g = ctx.createLinearGradient(fx - 16, 0, fx + 16, 0);
    g.addColorStop(0, rgba('#1a0610', 0));
    g.addColorStop(0.45, rgba('#1a0610', 0.55));
    g.addColorStop(0.6, rgba('#ffd8a0', 0.12));
    g.addColorStop(1, rgba('#1a0610', 0));
    ctx.fillStyle = g;
    ctx.fillRect(fx - 16, y0, 32, y1 - y0 + 6);
  }
  // in the wall's shade, falling away from the brass to the left
  const fo = ctx.createRadialGradient(L.x, L.y, 60, L.x, L.y, 280);
  fo.addColorStop(0, rgba('#1a0a1e', 0.15));
  fo.addColorStop(1, rgba('#1a0a1e', 0.7));
  ctx.fillStyle = fo;
  ctx.fillRect(x0 - 4, y0, x1 - x0 + 8, y1 - y0 + 6);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE * 0.8;
  ctx.beginPath();
  shape(ctx);
  ctx.stroke();
  // the fringe
  ctx.strokeStyle = '#d8c09a';
  ctx.lineWidth = 1.4;
  for (let x = x0; x < x1; x += 4) {
    ctx.beginPath();
    ctx.moveTo(x, y1 + 1 - (x - x0) * 0.015);
    ctx.lineTo(x + (r() - 0.5) * 2, y1 + 10 + r() * 4);
    ctx.stroke();
  }
  // its shadow on the wall to the right
  const g = ctx.createLinearGradient(x1, 0, x1 + 16, 0);
  g.addColorStop(0, rgba('#0a0410', 0.55));
  g.addColorStop(1, rgba('#0a0410', 0));
  ctx.fillStyle = g;
  ctx.fillRect(x1 + 2, y0 + 6, 16, y1 - y0);
}

/** A horseshoe arch in the back wall at the right, open onto the bazaar at night: a deep blue sky with a few stars,
 *  the domes and rooftops in silhouette, strings of far lanterns blurred to warm dots. Its reveal in shade. */
function archPath(p: P, grow = 0): void {
  const { x0, x1, top, foot } = ARCH;
  const cx = (x0 + x1) / 2;
  const rx = (x1 - x0) / 2 + grow;
  p.moveTo(x0 - grow + 8, foot);
  p.lineTo(x0 - grow + 8, top + rx * 1.05);
  p.bezierCurveTo(x0 - grow - 8, top + rx * 0.55, cx - rx * 0.62, top - grow, cx, top - grow);
  p.bezierCurveTo(cx + rx * 0.62, top - grow, x1 + grow + 8, top + rx * 0.55, x1 + grow - 8, top + rx * 1.05);
  p.lineTo(x1 + grow - 8, foot);
  p.closePath();
}

function arch(ctx: Ctx, r: R): void {
  const { x0, x1, top, foot } = ARCH;
  ctx.save();
  ctx.beginPath();
  archPath(ctx);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, top, 0, foot);
  sky.addColorStop(0, '#0a1238');
  sky.addColorStop(0.6, '#1a2a66');
  sky.addColorStop(1, '#2a3a7a');
  ctx.fillStyle = sky;
  ctx.fillRect(x0 - 20, top - 10, x1 - x0 + 40, foot - top + 10);
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = rgba('#dfe8ff', 0.4 + r() * 0.5);
    ctx.fillRect(x0 + r() * (x1 - x0), top + 6 + r() * 90, 1.3, 1.3);
  }
  // the moon, low, and its haze
  glowAt(ctx, 528, 122, 34, '#9ab4ff', 0.35);
  ctx.fillStyle = '#e8eeff';
  ctx.beginPath();
  ctx.arc(528, 122, 8, 0, TAU);
  ctx.fill();
  // rooftops and domes in silhouette, nearer ones darker
  const roofs = (base: number, col: string, seed: number) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x0 - 10, foot);
    let x = x0 - 10;
    let k = seed;
    while (x < x1 + 10) {
      const w = 24 + ((k * 37) % 30);
      const h = 14 + ((k * 53) % 34);
      if (k % 3 === 0) {
        ctx.lineTo(x, base - h * 0.5);
        ctx.quadraticCurveTo(x + w / 2, base - h * 1.6, x + w, base - h * 0.5);
      } else if (k % 5 === 1) {
        ctx.lineTo(x + w * 0.4, base - h);
        ctx.lineTo(x + w * 0.4, base - h * 2.4);
        ctx.lineTo(x + w * 0.5, base - h * 2.7);
        ctx.lineTo(x + w * 0.6, base - h * 2.4);
        ctx.lineTo(x + w * 0.6, base - h);
        ctx.lineTo(x + w, base - h);
      } else {
        ctx.lineTo(x, base - h);
        ctx.lineTo(x + w, base - h);
      }
      x += w;
      k++;
    }
    ctx.lineTo(x1 + 10, foot);
    ctx.closePath();
    ctx.fill();
  };
  roofs(170, '#1c2452', 3);
  // a string of far lanterns swagged across, blurred warm dots
  for (const [y0, sag, n] of [[132, 16, 9], [158, 12, 11]] as const) {
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = x0 + t * (x1 - x0);
      const y = y0 + Math.sin(t * Math.PI) * sag;
      glowAt(ctx, x, y, 6, i % 3 ? '#ffb050' : '#ff7a40', 0.45);
      ctx.fillStyle = rgba('#ffe0a0', 0.6);
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }
  roofs(214, '#0c1030', 7);
  ctx.restore();
  // the reveal: the wall's thickness in shade round the opening, a cool line where the night catches its edge
  ctx.strokeStyle = '#140a14';
  ctx.lineWidth = 9;
  ctx.beginPath();
  archPath(ctx, 3);
  ctx.stroke();
  ctx.strokeStyle = rgba('#8aa4ff', 0.45);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  archPath(ctx, -1);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE;
  ctx.beginPath();
  archPath(ctx, 7);
  ctx.stroke();
  // the night's cool light spilling onto the counter in front of it
  glowAt(ctx, (x0 + x1) / 2, CT.back + 6, 120, '#4a6acc', 0.25, 0.2);
}

// ——— the counter ———

/** The merchant's counter: a deep top of polished walnut running towards us, its planks and grain catching the brass's
 *  blaze, the balance and the pans mirrored in its shine, a brass edge strip along its front lip. */
function counter(ctx: Ctx, r: R): void {
  const box = { x: -4, y: CT.back, w: W + 8, h: H - CT.back + 4 };
  const top = (p: P) => p.rect(box.x, box.y, box.w, CT.lip - CT.back);
  surface(ctx, r, { x: 0, y: CT.back, w: W, h: CT.lip - CT.back }, '#6a3a22', { vary: 0.4, cells: 5, strokes: 1.2, strokeAng: Math.PI / 2, warm: '#a0602a', cool: '#2a1830', seed: 31 });
  texture(ctx, 'wood', top, { x: 0, y: CT.back, w: W, h: CT.lip - CT.back }, { scale: 80, rot: Math.PI / 2, alpha: 0.55, map: 'c' });
  // the planks' joints, running back to a point high over the balance
  ctx.strokeStyle = rgba('#140608', 0.7);
  ctx.lineWidth = 1.5;
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(SC.x + i * 52, CT.back);
    ctx.lineTo(SC.x + i * 74, CT.lip);
    ctx.stroke();
  }
  // its back edge in shadow against the wall
  const g = ctx.createLinearGradient(0, CT.back, 0, CT.back + 10);
  g.addColorStop(0, rgba('#0a0410', 0.8));
  g.addColorStop(1, rgba('#0a0410', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, CT.back, W, 10);
  // the shine: the brass mirrored in the polish, blurred streaks under the column and each pan
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = 'blur(5px)';
  for (const [x, y0, w, h, a] of [[SC.x, SC.foot + 4, 26, 34, 0.4], [panAt(-1)[0], 232, 90, 18, 0.22], [panAt(1)[0], 224, 90, 14, 0.2]] as const) {
    const sg = ctx.createLinearGradient(0, y0, 0, y0 + h);
    sg.addColorStop(0, rgba('#ffc060', a));
    sg.addColorStop(1, rgba('#ffc060', 0));
    ctx.fillStyle = sg;
    ctx.fillRect(x - w / 2, y0, w, h);
  }
  ctx.restore();
  // the front lip: a brass strip catching the blaze, then the counter's carved front falling away below it
  solid(ctx, (p) => p.rect(-4, CT.lip, W + 8, 7), { x: -4, y: CT.lip, w: W + 8, h: 7 }, 'chrome', '#c8963e', { line: CARD_LINE * 0.6, ink: BRASS_INK });
  ctx.fillStyle = rgba('#fff0c0', 0.7);
  ctx.fillRect(-4, CT.lip + 1.5, W + 8, 1.2);
  const fbox = { x: -4, y: CT.lip + 7, w: W + 8, h: H - CT.lip };
  surface(ctx, r, fbox, '#3a1c14', { vary: 0.4, cells: 4, warm: '#6a3a1a', cool: '#1a0c1a', seed: 33 });
  texture(ctx, 'wood', (c) => c.rect(fbox.x, fbox.y, fbox.w, fbox.h), fbox, { scale: 60, alpha: 0.45, map: 'c' });
  const fg = ctx.createLinearGradient(0, CT.lip + 7, 0, H);
  fg.addColorStop(0, rgba('#0a0408', 0.6));
  fg.addColorStop(1, rgba('#0a0408', 0.2));
  ctx.fillStyle = fg;
  ctx.fillRect(fbox.x, fbox.y, fbox.w, fbox.h);
  // the blaze caught along the top of the front, under the lip
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  lightPool(ctx, SC.x, CT.lip + 9, 220, 7, '#ff9a40', 0.35);
  ctx.restore();
  for (let x = SC.x - 330; x < W; x += 110) {
    ctx.strokeStyle = rgba('#120608', 0.75);
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x + 10, CT.lip + 12, 90, 24);
    ctx.strokeStyle = rgba('#e8a060', 0.22);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 11, CT.lip + 13);
    ctx.lineTo(x + 99, CT.lip + 13);
    ctx.stroke();
  }
}

/** The heap of coins that have hopped off, on the counter at the right of the column (its strays: spill). */
function heap(ctx: Ctx, r: R): void {
  const [hx, hy] = [HOP.x1, HOP.y1 + 6];
  L.contact(ctx, hx + 4, hy + 6, 62, 9, 1);
  // the heap's own gleam: gold throws the brass's blaze back
  glowAt(ctx, hx, hy - 8, 80, '#ffb43a', 0.35, 0.6);
  // the mound's dark body, so the gaps between coins read as depth
  ctx.fillStyle = '#5a3004';
  ctx.beginPath();
  ctx.ellipse(hx, hy + 2, 50, 22, 0, Math.PI, TAU);
  ctx.ellipse(hx, hy + 2, 50, 7, 0, 0, Math.PI);
  ctx.fill();
  const pts: [number, number, number, number][] = [];
  for (let i = 0; i < 52; i++) {
    const u = (r() - 0.5) * 2;
    pts.push([hx + u * 50, hy + 4 - Math.sqrt(1 - u * u) * 24 * (0.3 + r() * 0.7), 0.85 + r() * 0.55, (r() - 0.5) * 0.9]);
  }
  pts.sort((a, b) => a[1] - b[1]);
  for (const [x, y, t, ro] of pts) coin(ctx, x, y, 11, { turn: t, rot: ro, stamp: false });
  // the last to land, on top: the beat's coin lands here
  coin(ctx, HOP.x1, HOP.y1, 11, { turn: 1.05, rot: 0.2, stamp: false });
  for (const [x, y] of [[hx - 22, hy - 8], [hx + 18, hy - 12], [hx + 2, hy - 2]] as const) twinkle(ctx, x, y, 9, 0.85);
}

/** Coins strayed from the heap towards us across the counter. */
function spill(ctx: Ctx): void {
  for (const [x, y, t, ro] of [[326, 268, 1.2, 0.15], [346, 258, 1.2, 0.4], [458, 264, 1.15, -0.25], [424, 274, 1.25, 0.5]] as const) {
    L.contact(ctx, x, y + 3, 11, 3, 0.8);
    coin(ctx, x, y, 10.5, { turn: t, rot: ro, stamp: false });
  }
}

// ——— the balance ———

/** The pillar's outline: the domed foot, the tapering column with its two knops, up to the yoke. */
function pillarShape(p: P): void {
  const { x, foot, pivot } = SC;
  p.moveTo(x - 64, foot);
  p.bezierCurveTo(x - 66, foot - 9, x - 58, foot - 13, x - 44, foot - 15);
  p.bezierCurveTo(x - 32, foot - 19, x - 24, foot - 28, x - 19, foot - 34);
  p.lineTo(x - 22, foot - 40);
  p.lineTo(x - 13, foot - 47);
  // the column, tapering, with two knops
  p.lineTo(x - 10, pivot + 100);
  p.bezierCurveTo(x - 17, pivot + 97, x - 17, pivot + 89, x - 10, pivot + 86);
  p.lineTo(x - 9, pivot + 64);
  p.bezierCurveTo(x - 21, pivot + 60, x - 21, pivot + 44, x - 9, pivot + 40);
  p.lineTo(x - 7, pivot + 14);
  p.lineTo(x + 7, pivot + 14);
  p.lineTo(x + 9, pivot + 40);
  p.bezierCurveTo(x + 21, pivot + 44, x + 21, pivot + 60, x + 9, pivot + 64);
  p.lineTo(x + 10, pivot + 86);
  p.bezierCurveTo(x + 17, pivot + 89, x + 17, pivot + 97, x + 10, pivot + 100);
  p.lineTo(x + 13, foot - 47);
  p.lineTo(x + 22, foot - 40);
  p.lineTo(x + 19, foot - 34);
  p.bezierCurveTo(x + 24, foot - 28, x + 32, foot - 19, x + 44, foot - 15);
  p.bezierCurveTo(x + 58, foot - 13, x + 66, foot - 9, x + 64, foot);
  p.closePath();
}

/** The pillar: a round stepped foot, a turned column with collars, the yoke at its head and the brass arc the pointer
 *  reads against. Still: only the beam and pans move. */
function pillar(ctx: Ctx): void {
  const { x, foot, pivot } = SC;
  L.contact(ctx, x + 6, foot + 2, 76, 10, 1);
  L.contact(ctx, x + 2, foot, 60, 5, 1);
  const shape = pillarShape;
  const box = { x: x - 68, y: pivot - 60, w: 136, h: foot - pivot + 66 };
  L.lit(ctx, box, (c) => {
    // the arc behind the pointer: a brass half-ring with ticks, on a stem from the yoke
    const arc = (p: P) => {
      p.arc(x, pivot, 46, Math.PI * 1.25, Math.PI * 1.75);
      p.arc(x, pivot, 36, Math.PI * 1.75, Math.PI * 1.25, true);
      p.closePath();
    };
    solid(c, arc, { x: x - 34, y: pivot - 46, w: 68, h: 20 }, 'chrome', BRASS, { line: CARD_LINE * 0.7, ink: BRASS_INK });
    c.strokeStyle = rgba(BRASS_INK, 0.85);
    c.lineWidth = 1.2;
    for (let i = -4; i <= 4; i++) {
      const a = -Math.PI / 2 + i * 0.09;
      c.beginPath();
      c.moveTo(x + Math.cos(a) * 38, pivot + Math.sin(a) * 38);
      c.lineTo(x + Math.cos(a) * (i === 0 ? 46 : 43), pivot + Math.sin(a) * (i === 0 ? 46 : 43));
      c.stroke();
    }
    // the yoke: a fork up either side of the pivot
    solid(c, (p) => {
      p.moveTo(x - 7, pivot + 16);
      p.lineTo(x - 12, pivot - 2);
      p.lineTo(x - 8, pivot - 12);
      p.lineTo(x - 4, pivot - 2);
      p.lineTo(x + 4, pivot - 2);
      p.lineTo(x + 8, pivot - 12);
      p.lineTo(x + 12, pivot - 2);
      p.lineTo(x + 7, pivot + 16);
      p.closePath();
    }, { x: x - 12, y: pivot - 12, w: 24, h: 28 }, 'chrome', BRASS, { line: CARD_LINE * 0.7, ink: BRASS_INK });
    solid(c, shape, { x: x - 66, y: pivot + 14, w: 132, h: foot - pivot - 14 }, 'chrome', BRASS, { line: CARD_LINE, ink: BRASS_INK });
    form(c, shape, { x: x - 21, y: pivot + 14, w: 42, h: foot - pivot - 50 }, 'x', 0.55);
    form(c, shape, { x: x - 60, y: foot - 46, w: 120, h: 48 }, 'x', 0.5);
    polish(c, shape, { x: x - 66, y: pivot + 14, w: 132, h: foot - pivot - 14 }, 0.55);
    // engraved rings round the foot
    c.strokeStyle = rgba(BRASS_INK, 0.6);
    c.lineWidth = 1.1;
    for (const [ry, rx] of [[foot - 7, 52], [foot - 20, 30]] as const) {
      c.beginPath();
      c.ellipse(x, ry, rx, 4, 0, 0, Math.PI);
      c.stroke();
    }
  }, { a: 1.9, rim: 1, rimW: 3.5, shadeK: 0.85, also: [NIGHT] });
  // the blaze's speculars down the column's lit side, on the knop, round the foot's domes
  spec(ctx, [[x - 4, pivot + 18], [x - 5, pivot + 38]], 1.8);
  spec(ctx, [[x - 13, pivot + 46], [x - 14, pivot + 58]], 2.4);
  spec(ctx, [[x - 6, pivot + 68], [x - 6.5, pivot + 84]], 1.8, 0.75);
  spec(ctx, [[x - 11, pivot + 89], [x - 11.5, pivot + 97]], 2, 0.75);
  spec(ctx, [[x - 7, pivot + 104], [x - 8.5, foot - 50]], 1.8, 0.7);
  spec(ctx, [[x - 30, foot - 17], [x - 20, foot - 24], [x - 14, foot - 31]], 2, 0.75);
  spec(ctx, [[x - 52, foot - 9], [x - 40, foot - 13]], 2, 0.6);
  spec(ctx, [[x - 30, pivot - 40], [x - 14, pivot - 45]], 1.4, 0.7);
}

/** The beam's bar, level about the pivot (its own frame): tapering from the boss out to the scrolled ends. */
function barShape(p: P): void {
  const arm = SC.arm;
  p.moveTo(-arm, -4);
  p.quadraticCurveTo(-arm * 0.5, -5.5, -16, -9);
  p.lineTo(16, -9);
  p.quadraticCurveTo(arm * 0.5, -5.5, arm, -4);
  p.lineTo(arm, 4);
  p.quadraticCurveTo(arm * 0.5, 5.5, 16, 9);
  p.lineTo(-16, 9);
  p.quadraticCurveTo(-arm * 0.5, 5.5, -arm, 4);
  p.closePath();
}

/** The beam: a tapering brass bar with scrolled ends and a boss at its pivot, the pointer standing up from it, the
 *  hooks at its ends. Drawn level about the pivot and turned by `tilt`. */
function beam(ctx: Ctx): void {
  const { x, pivot: y, arm } = SC;
  const t = SC.tilt;
  const box = { x: x - arm - 20, y: y - 70, w: arm * 2 + 40, h: 110 };
  L.lit(ctx, box, (c) => {
    c.save();
    c.translate(x, y);
    c.rotate(-t);
    const bar = barShape;
    // the pointer, up from the pivot to the arc
    solid(c, (p) => {
      p.moveTo(-3, -6);
      p.lineTo(0, -44);
      p.lineTo(3, -6);
      p.closePath();
    }, { x: -3, y: -44, w: 6, h: 38 }, 'chrome', '#e8c070', { line: CARD_LINE * 0.6, ink: BRASS_INK });
    solid(c, bar, { x: -arm, y: -9, w: arm * 2, h: 18 }, 'chrome', BRASS, { line: CARD_LINE, ink: BRASS_INK });
    form(c, bar, { x: -arm, y: -9, w: arm * 2, h: 18 }, 'y', 0.6);
    c.fillStyle = rgba('#fff4c8', 0.55);
    c.fillRect(-arm * 0.85, -3.2, arm * 1.7, 1.6);
    // an engraved line along the bar, cut dark with a lit lower lip
    c.strokeStyle = rgba(BRASS_INK, 0.7);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-arm + 12, 1);
    c.lineTo(-20, 2.5);
    c.moveTo(20, 2.5);
    c.lineTo(arm - 12, 1);
    c.stroke();
    c.strokeStyle = rgba('#fff0b8', 0.45);
    c.beginPath();
    c.moveTo(-arm + 12, 2.2);
    c.lineTo(-20, 3.7);
    c.moveTo(20, 3.7);
    c.lineTo(arm - 12, 2.2);
    c.stroke();
    // the scrolled ends and their hooks
    for (const s of [-1, 1]) {
      solid(c, (p) => {
        p.arc(s * arm, 0, 7, 0, TAU);
        p.moveTo(s * arm + 3, 0);
        p.arc(s * arm, 0, 3, 0, TAU, true);
      }, { x: s * arm - 7, y: -7, w: 14, h: 14 }, 'chrome', BRASS, { line: CARD_LINE * 0.7, ink: BRASS_INK });
      solid(c, (p) => {
        p.arc(s * (arm - 14), -9, 5, 0, TAU);
      }, { x: s * (arm - 14) - 5, y: -14, w: 10, h: 10 }, 'chrome', '#e0b050', { line: CARD_LINE * 0.6, ink: BRASS_INK });
    }
    // the boss at the pivot
    solid(c, (p) => p.arc(0, 0, 11, 0, TAU), { x: -11, y: -11, w: 22, h: 22 }, 'chrome', '#e0aa48', { line: CARD_LINE * 0.8, ink: BRASS_INK });
    c.fillStyle = '#2a1404';
    c.beginPath();
    c.arc(0, 0, 3.5, 0, TAU);
    c.fill();
    // the blaze's specular along the bar's top edge, hottest over the column
    spec(c, [[-arm * 0.92, -3], [-arm * 0.3, -5.8], [arm * 0.1, -7]], 1.6, 0.85);
    spec(c, [[-6, -8], [4, -9]], 2, 0.9);
    c.restore();
    // the hooks hang straight down from the ends, whatever the tilt
    for (const s of [-1, 1] as const) {
      const [ex, ey] = endAt(s);
      c.strokeStyle = BRASS_INK;
      c.lineWidth = 4.4;
      c.beginPath();
      c.moveTo(ex, ey + 4);
      c.lineTo(ex, ey + 12);
      c.arc(ex - 4, ey + 12, 4, 0, Math.PI);
      c.stroke();
      c.strokeStyle = '#f0c060';
      c.lineWidth = 2;
      c.stroke();
    }
  }, { a: 1.9, reach: 300, rim: 1, rimW: 3, shadeK: 0.85, also: [NIGHT] });
}

/** A pan on its three chains from a beam end (side -1 the pepperoni's, 1 the coins'), at the rest tilt, and what's on
 *  it. Drawn whole into its own sprite, so the beat can ride it up and down with the beam's end. */
function pan(ctx: Ctx, r: R, side: -1 | 1): void {
  const [ex, ey] = endAt(side);
  const [px, py] = panAt(side);
  const hookY = ey + 14;
  const box = { x: px - PAN.rx - 30, y: hookY - 4, w: PAN.rx * 2 + 70, h: py - hookY + PAN.deep + 14 };
  // the chains behind the contents (the back one), then the bowl, the contents, the front chains
  const chain = (c: Ctx, tx: number, ty: number) => {
    const n = Math.max(4, Math.round(Math.hypot(tx - ex, ty - hookY) / 6));
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      const cx = ex + (tx - ex) * k;
      const cy = hookY + (ty - hookY) * k;
      const ang = Math.atan2(ty - hookY, tx - ex) - Math.PI / 2;
      c.save();
      c.translate(cx, cy);
      c.rotate(ang);
      c.beginPath();
      c.ellipse(0, 0, i % 2 ? 1.1 : 2.6, 3.4, 0, 0, TAU);
      c.strokeStyle = '#1a0c04';
      c.lineWidth = 2.6;
      c.stroke();
      c.strokeStyle = '#d8a848';
      c.lineWidth = 1.1;
      c.stroke();
      c.restore();
    }
  };
  L.lit(ctx, box, (c) => {
    chain(c, px, py - PAN.ry + 2);
    // the bowl: hammered brass, its far rim inside darker
    const bowl = (p: P) => {
      p.ellipse(px, py, PAN.rx, PAN.ry, 0, Math.PI, TAU);
      p.quadraticCurveTo(px + PAN.rx * 0.9, py + PAN.deep, px, py + PAN.deep);
      p.quadraticCurveTo(px - PAN.rx * 0.9, py + PAN.deep, px - PAN.rx, py);
      p.closePath();
    };
    solid(c, bowl, { x: px - PAN.rx, y: py - PAN.ry, w: PAN.rx * 2, h: PAN.ry + PAN.deep }, 'chrome', BRASS, { line: CARD_LINE, ink: BRASS_INK });
    form(c, bowl, { x: px - PAN.rx, y: py - PAN.ry, w: PAN.rx * 2, h: PAN.ry + PAN.deep }, 'x', 0.6, px < L.x);
    polish(c, bowl, { x: px - PAN.rx, y: py - PAN.ry, w: PAN.rx * 2, h: PAN.ry + PAN.deep }, 0.5);
    // the inside: a dish seen from above, darker at the far side
    const inner = c.createLinearGradient(0, py - PAN.ry, 0, py + PAN.ry);
    inner.addColorStop(0, '#5a3010');
    inner.addColorStop(0.7, '#b07a2a');
    inner.addColorStop(1, '#e8b860');
    c.fillStyle = inner;
    c.beginPath();
    c.ellipse(px, py, PAN.rx - 3, PAN.ry - 2.5, 0, 0, TAU);
    c.fill();
    // hammer dimples
    for (let i = 0; i < 20; i++) {
      const a = r() * TAU;
      const d = Math.sqrt(r());
      c.fillStyle = rgba(r() < 0.5 ? '#ffe0a0' : '#4a2008', 0.25);
      c.beginPath();
      c.ellipse(px + Math.cos(a) * d * (PAN.rx - 8), py + 3 + Math.sin(a) * d * (PAN.deep - 6) * 0.7, 3, 1.4, 0, 0, TAU);
      c.fill();
    }
    c.strokeStyle = '#f8d888';
    c.lineWidth = 1.4;
    c.beginPath();
    c.ellipse(px, py, PAN.rx - 1, PAN.ry - 0.8, 0, 0.1, Math.PI - 0.1);
    c.stroke();
  }, { a: 1.9, reach: 320, rim: 1, rimW: 3, shadeK: 0.85, also: [NIGHT] });
  // the blaze's speculars on the bowl's front and its near rim
  const lx = px < L.x ? 1 : -1;
  spec(ctx, [[px + lx * PAN.rx * 0.75, py + 4], [px + lx * PAN.rx * 0.45, py + PAN.deep * 0.72]], 2, 0.6);
  spec(ctx, [[px - PAN.rx * 0.5, py + PAN.ry * 0.88], [px + PAN.rx * 0.3, py + PAN.ry * 0.92]], 1.2, 0.55);
  // what's in it: the pepperoni lit by the blaze as a form of its own; the coins gold in their own right, glinting
  if (side < 0) {
    // painted in the blaze's light as it is: only the pan's shade low on the heap
    pepperoni(ctx, px, py);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(px, py, PAN.rx - 2, PAN.ry + 30, 0, 0, TAU);
    ctx.clip();
    const sh = ctx.createLinearGradient(0, py - 30, 0, py + 14);
    sh.addColorStop(0, rgba('#1a0410', 0));
    sh.addColorStop(1, rgba('#1a0410', 0.4));
    ctx.fillStyle = sh;
    ctx.fillRect(px - PAN.rx, py - 30, PAN.rx * 2, 44);
    ctx.restore();
    // its greasy gloss: glints on the slices' near rims, the blaze's streak along the heap
    for (const [gx, gy] of [[px - 48, py - 10], [px - 24, py - 14], [px + 2, py - 13], [px - 38, py - 2], [px - 13, py], [px + 13, py - 1], [px - 26, py - 24], [px + 4, py - 27]] as const) spec(ctx, [[gx - 1.5, gy], [gx + 2.5, gy - 0.8]], 1.6, 0.55);
  }
  else coins(ctx, r, px, py);
  // the two front chains, over the contents
  L.lit(ctx, box, (c) => {
    chain(c, px - PAN.rx + 4, py + 2);
    chain(c, px + PAN.rx - 4, py + 2);
  }, { a: 1.5, reach: 320, rim: 0.8, rimW: 2, shadeK: 0.7 });
}

/** The topping: a heap of pepperoni slices piled in the pan, glossy and orange-red with their fat flecks. */
function pepperoni(c: Ctx, px: number, py: number): void {
  // the heap: slices shingled in a mound, back rows higher, a few leaning up on top
  const slices: [number, number, number, number, number][] = [
    [-44, -6, 15, -0.2, 0.5], [-20, -10, 15, 0.05, 0.5], [6, -9, 15, 0.12, 0.5], [30, -6, 14, 0.25, 0.5],
    [-34, 2, 16, -0.12, 0.52], [-8, 4, 16.5, 0.04, 0.52], [18, 3, 16, 0.16, 0.52], [42, 1, 14, 0.3, 0.52],
    [-22, -16, 15, -0.5, 0.8], [8, -19, 15.5, 0.42, 0.8],
  ];
  for (const [dx, dy, rr, tilt, k] of slices) {
    c.save();
    c.translate(px + dx, py + dy);
    c.rotate(tilt);
    const ry = rr * k;
    // the edge: the skin's thickness under the face
    c.fillStyle = '#6a1408';
    c.beginPath();
    c.ellipse(0, 3, rr, ry, 0, 0, TAU);
    c.fill();
    const face = (p: P) => p.ellipse(0, 0, rr, ry, 0, 0, TAU);
    solid(c, face, { x: -rr, y: -ry, w: rr * 2, h: ry * 2 }, 'enamel', '#f06038', { line: CARD_LINE * 0.7, ink: '#2a0806', texA: 0.1 });
    c.fillStyle = '#fbe0cc';
    for (const [fx, fy] of [[-0.45, -0.3], [0.2, -0.45], [0.5, 0.15], [-0.1, 0.4], [-0.55, 0.25], [0.05, -0.02], [0.35, -0.1]] as const) {
      c.beginPath();
      c.ellipse(fx * rr, fy * ry, 2, 1.3 * (k / 0.5) ** 0.5, 0, 0, TAU);
      c.fill();
    }
    c.strokeStyle = rgba('#8a1a10', 0.85);
    c.lineWidth = 1.8;
    c.beginPath();
    c.ellipse(0, 0, rr - 1.6, ry - 1.2, 0, 0, TAU);
    c.stroke();
    c.restore();
  }
}

/** The coins left in the pan: two stacks and a few loose, the top of the taller stack where each coin hops from. */
function coins(c: Ctx, r: R, px: number, py: number): void {
  for (const [x, y, t, ro] of [[px - 40, py + 1, 1.15, 0.3], [px + 40, py + 2, 1.2, -0.2], [px - 4, py + 5, 1.25, 0.1]] as const) coin(c, x, y, 11, { turn: t, rot: ro, stamp: false });
  // stacks: coins lying flat one on another (their milled edges a ribbed column), each a touch off true
  for (const [sx, n] of [[px - 20, 7], [px + 16, 12]] as const) {
    for (let i = 0; i < n; i++) coin(c, sx + (r() - 0.5) * 2, py - 1 - i * 3.6, 13, { turn: 1.28, rot: (r() - 0.5) * 0.05, glint: i === n - 1 ? 1 : 0, stamp: false });
    // the blaze down the stack's left side, the dark on its right
    const top = py - 1 - (n - 1) * 3.6;
    const g = c.createLinearGradient(sx - 13, 0, sx + 13, 0);
    g.addColorStop(0, rgba('#fff0b0', 0.4));
    g.addColorStop(0.35, rgba('#fff0b0', 0));
    g.addColorStop(0.7, rgba('#2a1004', 0));
    g.addColorStop(1, rgba('#2a1004', 0.5));
    c.fillStyle = g;
    c.fillRect(sx - 13, top + 2, 26, py - top + 2);
  }
  twinkle(c, px + 10, py - 46, 10, 0.9);
}

/** The still's coin, in mid-hop over the counter (the beat carries it on to the heap and sends the next after it). */
function hopCoin(ctx: Ctx): void {
  const [x, y] = hopAt(HOP_REST);
  // a streak of light behind it along its arc, from the stack
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let s = 0.06; s < HOP_REST - 0.02; s += 0.02) {
    const [ax, ay] = hopAt(s);
    const [bx, by] = hopAt(s + 0.02);
    const k = (s - 0.06) / (HOP_REST - 0.08);
    ctx.strokeStyle = rgba('#ffc860', 0.5 * k);
    ctx.lineWidth = 2 + k * 7;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  ctx.restore();
  glowAt(ctx, x, y, 40, '#ffb43a', 0.4);
  glowAt(ctx, x, y, 20, '#fff0c0', 0.35);
  coin(ctx, x, y, HOP_R, { turn: 0.5, rot: 0.6, stamp: false });
  // the blaze's rim along its top edge, a hot glint
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#fff4c8', 0.9);
  ctx.lineWidth = 2;
  ctx.translate(x, y);
  ctx.rotate(0.6);
  ctx.beginPath();
  ctx.ellipse(0, 0, HOP_R, HOP_R * Math.cos(0.5), 0, Math.PI * 1.05, Math.PI * 1.7);
  ctx.stroke();
  ctx.restore();
  twinkle(ctx, x - 7, y - 10, 15, 1);
}

function world(ctx: Ctx, r: R): void {
  stall(ctx, r);
  counter(ctx, r);
  // the brass's blaze across the counter, hottest under the balance
  L.pool(ctx, SC.x, SC.foot + 6, 300, 46, 0.6);
  L.surround(ctx, 1);
  // the night through the arch has its own light: painted after the surround
  arch(ctx, r);
  // the blaze itself, behind the balance: the brass is the light
  L.bloom(ctx, 0.6, 104);
  // the pans' soft shadows on the counter below them
  for (const side of [-1, 1] as const) L.contact(ctx, panAt(side)[0] + side * 10, side < 0 ? 236 : 226, PAN.rx * 0.85, 5, side < 0 ? 0.5 : 0.3);
  heap(ctx, r);
  spill(ctx);
  pillar(ctx);
}

const BEAM_BOX = (() => {
  const [, yr] = endAt(1);
  const [, yl] = endAt(-1);
  return { x: SC.x - SC.arm - 14, y: Math.min(yr - 14, SC.pivot - 54), w: SC.arm * 2 + 28, h: yl + 22 - Math.min(yr - 14, SC.pivot - 54) };
})();
const panBox = (side: -1 | 1) => {
  const [, ey] = endAt(side);
  const [px, py] = panAt(side);
  return { x: px - PAN.rx - 18, y: ey + 8, w: PAN.rx * 2 + 32, h: py - ey + PAN.deep + 6 };
};

const HOP_BOX = (() => {
  const [x0, y0] = hopAt(0.1);
  const [x1, y1] = hopAt(HOP_REST);
  // the coin's glow (radius 40) round both ends of its streak
  return { x: Math.min(x0, x1) - 42, y: Math.min(y0, y1) - 42, w: Math.abs(x1 - x0) + 84, h: Math.abs(y1 - y0) + 84 };
})();

export const HAGGLER_CARD: CardSceneSpec = {
  id: 'haggler',
  frame: 'window',
  motion: 'idle',
  focus: { x: 290, y: 150, r: 165 },
  budget: RARE_BUDGET,
  textures: ['wood', 'wool', 'stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'panL', motion: 'sprite', box: panBox(-1), draw: (ctx, r) => pan(ctx, r, -1) },
    { id: 'panR', motion: 'sprite', box: panBox(1), draw: (ctx, r) => pan(ctx, r, 1) },
    { id: 'beam', motion: 'sprite', box: BEAM_BOX, draw: (ctx) => beam(ctx) },
    { id: 'hop', motion: 'sprite', box: HOP_BOX, draw: (ctx) => hopCoin(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.18 }),
  shade: L.shade({ w: W, h: H }, 0.5),
};

/** The far lanterns strung across the arch (as the still has them: x, y, their colour). */
const LANTERNS: [number, number, string][] = [[132, 16, 9], [158, 12, 11]].flatMap(([y0, sag, n]) =>
  Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n;
    return [ARCH.x0 + t * (ARCH.x1 - ARCH.x0), y0 + Math.sin(t * Math.PI) * sag, i % 3 ? '#ffb050' : '#ff7a40'] as [number, number, string];
  }),
);

/** Whether the right pan (moved by dx, dropped by dy), its chains or its coins stand in front of (x, y). */
function behindPanR(x0: number, y: number, dx0: number, dy: number): boolean {
  const x = x0 - dx0;
  const [ex, ey] = endAt(1);
  const [px, py0] = panAt(1);
  const py = py0 + dy;
  // the chains' fan from the hook down to the rim, the coins stacked inside it
  if (y > ey && y < py) {
    const f = (y - ey) / (py - ey);
    if (Math.abs(x - px - (ex - px) * (1 - f)) < (PAN.rx + 4) * f + 4) return true;
  }
  // the rim and the bowl under it
  const dx = (x - px) / (PAN.rx + 5);
  return y >= py - PAN.ry - 3 && y <= py + PAN.deep + 6 && dx * dx < 1 - Math.max(0, (y - py) / (PAN.deep + 8)) ** 2;
}

/** A lamp-like flicker (0…1), whole cycles of the loop only: three waves at once, never repeating within it. */
const flicker = (p: number, ph: number): number => 0.5 + 0.26 * Math.sin(TAU * (3 * p + ph)) + 0.15 * Math.sin(TAU * (7 * p + ph * 2.3)) + 0.09 * Math.sin(TAU * (13 * p + ph * 4.1));

/** The balance never quite settles (all loop, under the beat): the beam rocking on its pivot (the pointer ticking to
 *  and fro over the dial, the pans riding up and down with the arms' ends), each pan swinging a little on its chains,
 *  its own way. Whole cycles of the loop only: [the beam's turn, the left pan's swing, the right's] at phase p. */
function rockAt(p: number): [number, number, number] {
  const beam = 0.024 * Math.sin(TAU * (3 * p + 0.1)) + 0.008 * Math.sin(TAU * (5 * p + 0.4));
  return [beam, 0.03 * Math.sin(TAU * (2 * p + 0.3)) + 0.01 * Math.sin(TAU * (5 * p)), 0.026 * Math.sin(TAU * (2 * p + 0.75)) + 0.01 * Math.sin(TAU * (4 * p + 0.2))];
}
/** Where a pan hangs from: its chains' hook under the beam's end (it swings about it). */
const hookOf = (side: -1 | 1): [number, number] => {
  const [ex, ey] = endAt(side);
  return [ex, ey + 14];
};
/** How far a pan's stack top moves when the pan swings by `a` (about its hook) and rides by `dy`: the hopping coin's
 *  start goes with it. */
function swungBy(side: -1 | 1, a: number, dy: number, at: [number, number]): [number, number] {
  const [hx, hy] = hookOf(side);
  const dx = at[0] - hx;
  const dyy = at[1] - hy;
  return [dx * Math.cos(a) - dyy * Math.sin(a) - dx, dx * Math.sin(a) + dyy * Math.cos(a) - dyy + dy];
}

/** The ambient (all loop, under the beat): the balance rocking gently, never quite settling (rockAt); the brass's
 *  blaze flickering as the bazaar's lamplight does; a gleam sliding out along each arm of the beam and one gliding down
 *  the column, as the light moves on the polish; the far lanterns across the arch twinkling (behind the right pan
 *  where it hangs in front of them). */
function hagglerAmbient(k: CardLive): RareAmbient {
  const beamS = k.sprite('beam');
  const panL = k.sprite('panL');
  const panR = k.sprite('panR');
  panL.pivot = hookOf(-1);
  panR.pivot = hookOf(1);
  return {
    update(p) {
      // (added to the beat's tip and bob, or to the rest: both set these each frame; the swing is the ambient's own)
      const [b, sl, sr] = rockAt(p);
      beamS.rotation -= b;
      const dy = SC.arm * Math.cos(SC.tilt) * Math.sin(b);
      panL.y += dy;
      panR.y -= dy;
      panL.rotation = sl;
      panR.rotation = sr;
    },
    draw(ctx, p) {
      // the far lanterns, each its own flicker
      ctx.save();
      ctx.beginPath();
      archPath(ctx, -2);
      ctx.clip();
      LANTERNS.forEach(([x, y, col], i) => {
        // (how much of its halo is clear of the pan: sampled across it, so it fades behind the rim as the pan bobs)
        let clear = 0;
        for (const dx of [-6, 0, 6]) for (const dy of [-5, 0, 5]) clear += behindPanR(x + dx, y + dy, panR.x, panR.y) ? 0 : 1 / 9;
        if (clear < 0.05) return;
        const f = flicker(p, i * 0.137);
        glowFast(ctx, x, y, 7, col, 0.55 * f * f * clear);
        glowFast(ctx, x, y, 2.2, '#fff0c8', 0.7 * f * clear * clear);
      });
      ctx.restore();
      // the blaze breathing at the column's head
      glowFast(ctx, SC.x, SC.pivot + 52, 170, '#ffb43a', 0.1 * flicker(p, 0.6));
      // a gleam out along each arm of the beam (the right twice a loop, the left three times), on its top face's highlight
      ctx.save();
      ctx.translate(SC.x, SC.pivot);
      ctx.rotate(-SC.tilt + beamS.rotation);
      ctx.beginPath();
      barShape(ctx);
      ctx.clip();
      for (const side of [-1, 1]) {
        const v = ((side > 0 ? 2 : 3) * p + (side > 0 ? 0 : 0.5)) % 1;
        const a = Math.sin(Math.PI * v) ** 2;
        const gx = side * (20 + v * (SC.arm - 26));
        ctx.save();
        ctx.translate(gx, -2.4);
        ctx.scale(1, 0.22);
        glowFast(ctx, 0, 0, 26, '#fff4c8', 0.8 * a);
        glowFast(ctx, 0, 0, 9, '#ffffff', 0.7 * a);
        ctx.restore();
      }
      ctx.restore();
      // a gleam gliding down the column's lit side and over the foot's dome, once a loop
      ctx.save();
      ctx.beginPath();
      pillarShape(ctx);
      ctx.clip();
      const v = p;
      const gy = SC.pivot + 16 + v * (SC.foot - SC.pivot - 26);
      const a = Math.sin(Math.PI * v) ** 2;
      ctx.translate(SC.x - 6 - (gy > SC.foot - 40 ? (gy - SC.foot + 40) * 1.1 : 0), gy);
      ctx.scale(0.55, 1);
      glowFast(ctx, 0, 0, 22, '#fff4c8', 0.95 * a);
      glowFast(ctx, 0, 0, 8, '#ffffff', 0.8 * a);
      ctx.restore();
    },
  };
}

/** The beat's length (s): its ramps at the edges are 0.1 s of it. */
const DUR = 1.9;

registerCardScene(
  HAGGLER_CARD,
  rareLive({
    loop: 5.5,
    at: 2,
    dur: DUR,
    sprites: { panL: 1, panR: 1, beam: 1, hop: 1 },
    ambient: hagglerAmbient,
    setup(k) {
      const beamS = k.sprite('beam');
      const panL = k.sprite('panL');
      const panR = k.sprite('panR');
      const hop = k.sprite('hop');
      beamS.pivot = [SC.x, SC.pivot];
      /** 0.1 s of the beat. */
      const IN = 0.1 / DUR;
      /** The live coin's alpha: in over the beat's first 0.1 s, out over its last (the sprite's the rest of it). */
      const live = (u: number) => rise(u, IN) * (1 - rise(u - (1 - IN), IN));
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // the still's coin is drawn live while the beat plays (top), from where it hangs to the heap: the sprite (its
          // streak, glow and glint) crossfades to the live coin over the beat's first 0.1 s, and back from the next coin
          // over its last 0.1 s as that one comes to the still's place
          hop.alpha = 1 - live(u);
          // the next coin pushes off at 0.62: the pan dips under the push, then the lightened pan bobs up and rings
          // down to rest; the beam tips with it (more tilt: the pepperoni's side lower)
          const push = u > 0.58 && u < 0.66 ? -bump((u - 0.58) / 0.08, 0.5) * 0.4 : 0;
          const d = 0.06 * (push + spring(Math.max(0, (u - 0.64) / 0.36), 3, 0.1));
          beamS.rotation = -d;
          const dy = SC.arm * Math.cos(SC.tilt) * Math.sin(d);
          panL.y = dy;
          panR.y = -dy;
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the still's coin carries on from mid-hop down onto the heap (u 0 … 0.34), bounces and settles
          if (u < 0.5) {
            const s = HOP_REST + (1 - HOP_REST) * Math.min(1, (u / 0.34) ** 1.15);
            let [x, y] = hopAt(s);
            const b = u > 0.34 ? bump((u - 0.34) / 0.16, 0.4) * 7 : 0;
            y -= b;
            if (s >= 1) x = HOP.x1;
            ctx.globalAlpha = live(u);
            glowFast(ctx, x, y, 40, '#ffb43a', 0.5 * (1 - u * 2));
            coin(ctx, x, y, u < 0.34 ? HOP_R - 6.5 * (u / 0.34) : 10.5, { turn: u < 0.34 ? 0.5 + Math.abs(Math.sin(u * 22)) * 0.9 : 1.05, rot: 0.6 - u, stamp: false });
            ctx.globalAlpha = 1;
            if (u > 0.32) twinkle(ctx, HOP.x1 + 6, HOP.y1 - 6, 12, bump((u - 0.32) / 0.2, 0.3));
          }
          // the next hops off the stack (u 0.62 … 1), up and over to where the still's coin is
          if (u > 0.62) {
            const v = (u - 0.62) / 0.38;
            const s = HOP_REST * (1 - (1 - v) ** 1.6);
            let [x, y] = hopAt(s);
            // (it leaves the stack where the rocking pan has it now, and flies free of it as it goes)
            const [ox, oy] = swungBy(1, panR.rotation, panR.y, stackTop());
            x += ox * (1 - v) ** 2;
            y += oy * (1 - v) ** 2;
            ctx.globalAlpha = live(u);
            glowFast(ctx, x, y, 46, '#ffb43a', 0.55 * v);
            coin(ctx, x, y, HOP_R, { turn: 1.2 - 0.7 * v + Math.sin(v * 9) * 0.25 * (1 - v), rot: 0.6 * v, stamp: false });
            ctx.globalAlpha = 1;
          }
        },
      };
    },
  }),
);
