// Stockroom Key's card (Legendary: full art, layered, tilting): the supply drop (run 14's concept gate, SK3). Up in the
// rainforest canopy at a misty sunrise, the treetops rolling away into the haze, the sun a pale disc low in it. Barefoot
// Bob stands on a mossy branch of a great tree, a knothole in its trunk his stockroom. A crate hangs in front of him
// under a red-and-white parachute, a brass padlock on its lid; the key in the lock turns by itself, the lid pops, a
// pizza box hops out into his toes and he tucks it into the knothole. The empty crate sinks away into the mist under its
// chute, and above, a new chute blooms and the next crate floats down into its place, locked: restocked. Far to near:
// the sky and the far canopy (depth 1), the near canopy (0.7), the tree and its branch (0.35), the crates, the chutes,
// Bob and the mist (the top drawing).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { billows } from '../../art/scene/fx';
import { type R, glowFast } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('stockroom');

const W = 560;
const H = 600;
const LOOP = 8;
const TAU = Math.PI * 2;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The horizon in the haze, the sun low in it (behind the crate: everything is lit from behind). */
const HZ = 300;
const SUN = { x: 400, y: 262 };
const MIST = '#d4d8e2';

/** The crate where it hangs (its top's middle), its size; the chute's middle above it. */
const CRATE = { x: 350, y: 206, w: 108, h: 78 };
const CHUTE_DY = -128;
const CHUTE_W = 246;
/** Bob's sole on the branch, his size; the knothole in the trunk. */
const BOB = { x: 150, y: 317 };
const BOB_W = 104;
const HOLE = { x: 58, y: 268, rx: 21, ry: 29 };

// ——— the beats (seconds into the loop) ———
const T = { turn: 0.6, pop: 1.25, out: 1.45, land: 2.1, tuck0: 2.85, tuck1: 3.55, sink0: 3.0, sink1: 4.9, bloom: 4.45, down0: 4.55, down1: 7.3 };

// ——— the sky and the canopy ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HZ + 40);
  g.addColorStop(0, '#7e92b2');
  g.addColorStop(0.45, '#aab2c8');
  g.addColorStop(0.8, '#dcd2d4');
  g.addColorStop(1, '#f0dccc');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // the sun: a pale disc in the haze, its glow wide and soft (no rays: the mist eats them)
  glowFast(ctx, SUN.x, SUN.y, 240, '#f8d8c0', 0.28);
  glowFast(ctx, SUN.x, SUN.y, 60, '#ffeedc', 0.4);
  ctx.fillStyle = rgba('#fff0dc', 0.9);
  ctx.beginPath();
  ctx.arc(SUN.x, SUN.y, 15, 0, TAU);
  ctx.fill();
  // thin bars of cloud across it
  for (let i = 0; i < 6; i++) {
    const y = 150 + i * 26 + r() * 10;
    const x = r() * W;
    const w = 160 + r() * 200;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w / 20, 1);
    const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, 10);
    cg.addColorStop(0, rgba(i % 2 ? '#c8c0cc' : '#f4e4e0', 0.28));
    cg.addColorStop(1, rgba('#f4e4e0', 0));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, TAU);
    ctx.restore();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w / 20, 0.45);
    ctx.fillStyle = cg;
    ctx.fillRect(-10, -10, 20, 20);
    ctx.restore();
  }
  // the canopy going back to the horizon: rows of crowns, each nearer row bigger and less lost in the mist, mist pooled
  // between them; emergent giants standing up out of it
  const bk = ctx.createLinearGradient(0, HZ, 0, H);
  bk.addColorStop(0, mix('#4a5a58', MIST, 0.6));
  bk.addColorStop(0.5, '#3a4a44');
  bk.addColorStop(1, '#1a2620');
  ctx.fillStyle = bk;
  ctx.fillRect(0, HZ + 6, W, H - HZ);
  const rows = 9;
  for (let i = 0; i < rows; i++) {
    const z = i / (rows - 1);
    const y = HZ + 4 + z ** 1.7 * 170;
    const s = 5 + z ** 1.8 * 36;
    const air = 0.85 - z * 0.78;
    for (let x = -20 + r() * s; x < W + 20; x += s * (0.7 + r() * 0.5)) crown(ctx, r, x, y + (r() - 0.5) * s * 0.9, s * (0.8 + r() * 0.6), air);
    const mg = ctx.createLinearGradient(0, y - s * 0.4, 0, y + s * 0.8);
    mg.addColorStop(0, rgba(MIST, 0));
    mg.addColorStop(1, rgba(MIST, 0.4 - z * 0.25));
    ctx.fillStyle = mg;
    ctx.fillRect(0, y - s * 0.4, W, s * 1.2);
  }
}

/** One tree's crown seen over the canopy: leafy clumps heaped into an irregular dome, each shaded round (lit on the
 *  side towards the low sun behind it, dark underneath), a few leaves catching the light along the crown's top; `air`
 *  (0…1) loses it into the mist. */
function crown(ctx: Ctx, r: R, x: number, y: number, s: number, air: number): void {
  const fog = (c: string) => mix(c, MIST, air);
  const n = Math.max(5, Math.round(s / 2));
  const clumps: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.PI + r() * Math.PI;
    const d = Math.sqrt(r());
    clumps.push([x + Math.cos(a) * s * d, y + Math.sin(a) * s * 0.55 * d + s * 0.2, s * (0.22 + r() * 0.26)]);
  }
  clumps.sort((a, b) => a[1] - b[1]);
  const hue = r();
  const lit = fog(mix(mix('#2e4a2e', '#46582e', hue), '#c8b890', 0.12));
  const dark = fog(mix('#06100c', '#0e1a12', hue));
  for (const [cx, cy, cr] of clumps) {
    const towards = cx < SUN.x ? 0.3 : -0.3;
    const g = ctx.createRadialGradient(cx + cr * towards, cy - cr * 0.45, cr * 0.1, cx, cy, cr * 1.05);
    g.addColorStop(0, lit);
    g.addColorStop(0.55, mix(lit, dark, 0.55));
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let k = 0; k <= 10; k++) {
      const a = (k / 10) * TAU;
      const rr = cr * (0.85 + r() * 0.2);
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr * 0.9;
      k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  // leaves catching the sun along the crown's top edge
  if (s > 10) {
    ctx.fillStyle = rgba(fog('#e8dcb0'), 0.35 * (1 - air));
    for (let k = 0; k < n; k++) {
      const a = Math.PI * (1.1 + r() * 0.8);
      ctx.fillRect(x + Math.cos(a) * s * 0.9, y + Math.sin(a) * s * 0.5 + s * 0.15, 1.6, 1);
    }
  }
}

/** The near canopy under the card's text: big crowns in soft focus, darker, mist drifting between, calm. */
function nearCanopy(ctx: Ctx, r: R): void {
  // the canopy's depths between the near crowns: dark green-black
  const dg = ctx.createLinearGradient(0, 450, 0, H);
  dg.addColorStop(0, rgba('#0a1612', 0));
  dg.addColorStop(0.4, rgba('#0a1612', 0.5));
  dg.addColorStop(1, rgba('#0a1612', 0.8));
  ctx.fillStyle = dg;
  ctx.fillRect(60, 450, W - 60, H - 450);
  for (let i = 0; i < 3; i++) {
    const y = 470 + i * 52;
    const s = 46 + i * 22;
    for (let x = 160 - i * 60 + r() * 40; x < W + 60; x += s * (0.9 + r() * 0.4)) crown(ctx, r, x, y + (r() - 0.5) * 20, s * (0.8 + r() * 0.4), Math.max(0, 0.12 - i * 0.08));
    const mg = ctx.createLinearGradient(0, y - 30, 0, y + 20);
    mg.addColorStop(0, rgba(MIST, 0));
    mg.addColorStop(0.7, rgba(MIST, 0.28 - i * 0.07));
    mg.addColorStop(1, rgba(MIST, 0));
    ctx.fillStyle = mg;
    ctx.fillRect(0, y - 30, W, 50);
  }
}

// ——— the great tree ———

const TRUNK = (y: number) => 70 + (y > 300 ? (y - 300) * 0.12 : 0);
/** The branch's top edge, out from the trunk. */
const branchTop = (x: number) => 306 + (x - 60) * 0.05 + Math.sin(x * 0.03) * 3;
const BRANCH_END = 262;

/** The trunk at the card's left edge (bark in ridges, moss, a knothole: Bob's stockroom) and the branch he stands on,
 *  thick and mossy, an air plant and a fern on it, lianas hanging off it; lit from behind, its near faces in cool shade. */
function tree(ctx: Ctx, r: R): void {
  // the trunk
  ctx.save();
  const trunk = new Path2D();
  trunk.moveTo(-10, -10);
  trunk.lineTo(64, -10);
  for (let y = 0; y <= H + 10; y += 20) trunk.lineTo(TRUNK(y) + Math.sin(y * 0.05) * 3, y);
  trunk.lineTo(-10, H + 10);
  trunk.closePath();
  const tg = ctx.createLinearGradient(0, 0, 90, 0);
  tg.addColorStop(0, '#1a1612');
  tg.addColorStop(0.7, '#3a3028');
  tg.addColorStop(1, '#6a5a48');
  ctx.fillStyle = tg;
  ctx.fill(trunk);
  ctx.clip(trunk);
  bark(ctx, r, { x: -10, y: -10, w: 110, h: H + 20 }, true);
  // the knothole: a lipped oval of bark round a dark hollow
  ctx.fillStyle = '#4a3c30';
  ctx.beginPath();
  ctx.ellipse(HOLE.x, HOLE.y, HOLE.rx + 6, HOLE.ry + 7, 0, 0, TAU);
  ctx.fill();
  const hg = ctx.createRadialGradient(HOLE.x + 3, HOLE.y + 4, 2, HOLE.x, HOLE.y, HOLE.ry);
  hg.addColorStop(0, '#020100');
  hg.addColorStop(1, '#1a120c');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.ellipse(HOLE.x, HOLE.y, HOLE.rx, HOLE.ry, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#d8c0a0', 0.4);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(HOLE.x, HOLE.y, HOLE.rx + 3, HOLE.ry + 4, 0, -0.4, 1.2);
  ctx.stroke();
  ctx.restore();
  // the sun's rim down the trunk's right edge
  ctx.strokeStyle = rgba('#f4dcb8', 0.55);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = 0; y <= H; y += 20) (y ? ctx.lineTo : ctx.moveTo).call(ctx, TRUNK(y) + Math.sin(y * 0.05) * 3 - 1, y);
  ctx.stroke();
  // the branch: out from the trunk to the right, tapering, its underside in shade
  const br = new Path2D();
  br.moveTo(50, branchTop(50) - 6);
  for (let x = 50; x <= BRANCH_END; x += 8) br.lineTo(x, branchTop(x));
  br.quadraticCurveTo(BRANCH_END + 14, branchTop(BRANCH_END) + 8, BRANCH_END, branchTop(BRANCH_END) + 18);
  for (let x = BRANCH_END; x >= 50; x -= 8) br.lineTo(x, branchTop(x) + 16 + (BRANCH_END - x) * 0.16 + Math.sin(x * 0.07) * 2);
  br.closePath();
  const bg = ctx.createLinearGradient(0, 300, 0, 345);
  bg.addColorStop(0, '#5a4a3a');
  bg.addColorStop(0.35, '#3a3028');
  bg.addColorStop(1, '#14100c');
  ctx.fillStyle = bg;
  ctx.fill(br);
  ctx.save();
  ctx.clip(br);
  bark(ctx, r, { x: 40, y: 290, w: 240, h: 60 }, false);
  ctx.restore();
  // moss along its top, lit from behind
  for (let x = 54; x < BRANCH_END - 4; x += 3) {
    const y = branchTop(x);
    const h = 3 + r() * 4;
    ctx.fillStyle = mix('#2a4a20', '#6a8a3a', r());
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 3 + r() * 2, h * 0.6, 0, Math.PI, TAU);
    ctx.fill();
    if (r() < 0.6) {
      ctx.fillStyle = rgba('#d8e0a0', 0.5);
      ctx.fillRect(x - 1, y - h * 0.55, 2, 1);
    }
  }
  // an air plant (a bromeliad rosette) near the trunk, a fern by the tip
  bromeliad(ctx, r, 96, branchTop(96));
  // lianas hanging off it, swinging nothing: still
  ctx.lineCap = 'round';
  for (const [x, len] of [
    [120, 150],
    [226, 110],
  ] as const) {
    ctx.strokeStyle = rgba('#1e2418', 0.8);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, branchTop(x) + 14);
    ctx.bezierCurveTo(x + 8, branchTop(x) + len * 0.4, x - 6, branchTop(x) + len * 0.7, x + 4, branchTop(x) + len);
    ctx.stroke();
    ctx.strokeStyle = rgba('#c8b890', 0.35);
    ctx.lineWidth = 0.7;
    ctx.stroke();
    // leaves along it
    for (let k = 0; k < 6; k++) {
      const yy = branchTop(x) + 30 + (k / 6) * len * 0.9;
      ctx.fillStyle = mix('#1e3a1e', '#3a5a2a', r());
      ctx.beginPath();
      ctx.ellipse(x + (k % 2 ? 5 : -5), yy, 5, 2.4, k % 2 ? 0.6 : -0.6, 0, TAU);
      ctx.fill();
    }
  }
}

/** Bark: ridges running along it, dark furrows, lichen, the trunk's or the branch's grain. */
function bark(ctx: Ctx, r: R, box: { x: number; y: number; w: number; h: number }, vertical: boolean): void {
  for (let i = 0; i < 70; i++) {
    const a = vertical ? box.x + r() * box.w : box.y + r() * box.h;
    const b0 = (vertical ? box.y : box.x) + r() * (vertical ? box.h : box.w);
    const len = 30 + r() * 120;
    ctx.strokeStyle = rgba(r() < 0.6 ? '#0a0806' : '#8a7660', 0.25 + r() * 0.3);
    ctx.lineWidth = 0.8 + r() * 1.6;
    ctx.beginPath();
    if (vertical) {
      ctx.moveTo(a, b0);
      ctx.bezierCurveTo(a + 3, b0 + len * 0.3, a - 3, b0 + len * 0.6, a + 1, b0 + len);
    } else {
      ctx.moveTo(b0, a);
      ctx.bezierCurveTo(b0 + len * 0.3, a + 2, b0 + len * 0.6, a - 2, b0 + len, a + 1);
    }
    ctx.stroke();
  }
  texture(ctx, 'wood', 'alpha', box, { scale: 120, alpha: 0.4, rot: vertical ? Math.PI / 2 : 0 });
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = rgba(mix('#7a8a6a', '#a8a888', r()), 0.25);
    ctx.beginPath();
    ctx.ellipse(box.x + r() * box.w, box.y + r() * box.h, 2 + r() * 6, 1 + r() * 3, 0, 0, TAU);
    ctx.fill();
  }
}

/** A bromeliad rosette: stiff leaves fanning up and out, red at its heart. */
function bromeliad(ctx: Ctx, r: R, x: number, y: number): void {
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI / 2 + (i - 5) * 0.24 + (r() - 0.5) * 0.1;
    const len = 18 + r() * 8 - Math.abs(i - 5) * 1.5;
    const ex = x + Math.cos(a) * len;
    const ey = y + Math.sin(a) * len * 0.8;
    ctx.fillStyle = mix('#2a5a2a', '#6a9a48', (i % 3) / 2);
    ctx.beginPath();
    ctx.moveTo(x - 2, y);
    ctx.quadraticCurveTo((x + ex) / 2 - 3, (y + ey) / 2, ex, ey);
    ctx.quadraticCurveTo((x + ex) / 2 + 3, (y + ey) / 2, x + 2, y);
    ctx.fill();
  }
  ctx.fillStyle = '#c8301e';
  ctx.beginPath();
  ctx.ellipse(x, y - 4, 4, 5, 0, 0, TAU);
  ctx.fill();
}

// ——— the chute and the crate (painted once, drawn live) ———

/** The parachute seen from a little below: its gores red and white from the vent, lit through by the low sun behind it,
 *  the inside of its skirt darker, its rigging lines' loops along the hem. */
const chuteC = C.slot<HTMLCanvasElement>();
function chuteImg(): HTMLCanvasElement {
  if (chuteC.v) return chuteC.v;
  const cw = CHUTE_W + 10;
  const ch = 96;
  const [c, x] = makeCanvas(cw, ch);
  x.translate(cw / 2, 10);
  const R2 = CHUTE_W / 2;
  const dome = new Path2D();
  dome.moveTo(-R2, 60);
  dome.bezierCurveTo(-R2, 0, R2, 0, R2, 60);
  // the skirt: scalloped between the lines
  const n = 12;
  for (let i = n; i > 0; i--) {
    const x0 = -R2 + (i / n) * CHUTE_W;
    const x1 = -R2 + ((i - 1) / n) * CHUTE_W;
    dome.quadraticCurveTo((x0 + x1) / 2, 66 + 4 * Math.sin((i / n) * Math.PI), x1, 60);
  }
  dome.closePath();
  x.save();
  x.clip(dome);
  // gores: wedges from the vent, alternating
  for (let i = 0; i < n; i++) {
    const x0 = -R2 + (i / n) * CHUTE_W;
    const x1 = -R2 + ((i + 1) / n) * CHUTE_W;
    x.fillStyle = i % 2 ? '#e8e2d8' : '#c42a22';
    x.beginPath();
    x.moveTo(0, 4);
    x.lineTo(x0 * 1.02, 70);
    x.lineTo(x1 * 1.02, 70);
    x.closePath();
    x.fill();
  }
  // lit through from behind: brighter and warmer low and to the sun's side, the crown in shade
  const lg = x.createLinearGradient(0, 0, 0, 70);
  lg.addColorStop(0, rgba('#1a1028', 0.4));
  lg.addColorStop(0.5, rgba('#1a1028', 0.1));
  lg.addColorStop(1, rgba('#ffd8b0', 0.2));
  x.fillStyle = lg;
  x.fillRect(-R2, 0, CHUTE_W, 72);
  const sg = x.createLinearGradient(-R2, 0, R2, 0);
  sg.addColorStop(0, rgba('#202850', 0.3));
  sg.addColorStop(0.6, rgba('#202850', 0));
  sg.addColorStop(1, rgba('#fff0d8', 0.25));
  x.fillStyle = sg;
  x.fillRect(-R2, 0, CHUTE_W, 72);
  // the seams, and the folds between them
  x.strokeStyle = rgba('#3a1010', 0.35);
  x.lineWidth = 0.8;
  for (let i = 0; i <= n; i++) {
    const xx = -R2 + (i / n) * CHUTE_W;
    x.beginPath();
    x.moveTo(0, 4);
    x.quadraticCurveTo(xx * 0.8, 20, xx * 1.02, 70);
    x.stroke();
  }
  // the skirt's inside showing under the hem
  const ig = x.createLinearGradient(0, 52, 0, 70);
  ig.addColorStop(0, rgba('#100808', 0));
  ig.addColorStop(1, rgba('#100808', 0.45));
  x.fillStyle = ig;
  x.fillRect(-R2, 52, CHUTE_W, 20);
  x.restore();
  // the vent, and a rim of sun along the top
  x.fillStyle = '#5a1810';
  x.beginPath();
  x.ellipse(0, 7, 8, 3, 0, 0, TAU);
  x.fill();
  x.strokeStyle = rgba('#fff0dc', 0.7);
  x.lineWidth = 1.4;
  x.beginPath();
  x.moveTo(-R2 * 0.7, 22);
  x.bezierCurveTo(-R2 * 0.4, 6, R2 * 0.4, 6, R2 * 0.9, 34);
  x.stroke();
  return (chuteC.v = c);
}

/** The crate: planks with their grain, a Z brace, rope slings round it; shut with a brass padlock (the key in it), or
 *  open, its lid thrown back. Painted once each. */
const crateC = C.map<string, HTMLCanvasElement>();
const CRATE_PAD = 30;
function crateImg(open: boolean): HTMLCanvasElement {
  const key = open ? 'open' : 'shut';
  const got = crateC.get(key);
  if (got) return got;
  const { w, h } = CRATE;
  const [c, x] = makeCanvas(w + CRATE_PAD * 2, h + CRATE_PAD * 2);
  x.translate(CRATE_PAD, CRATE_PAD);
  const r = rng(open ? 7 : 5);
  // the planks
  const planks = 4;
  for (let i = 0; i < planks; i++) {
    const y = (i / planks) * h;
    const ph = h / planks - 1.5;
    const g = x.createLinearGradient(0, y, 0, y + ph);
    g.addColorStop(0, mix('#a07a50', '#8a6640', r()));
    g.addColorStop(1, '#5a4028');
    x.fillStyle = g;
    x.fillRect(0, y, w, ph);
    x.fillStyle = rgba('#ffe4c0', 0.35);
    x.fillRect(0, y, w, 1);
    for (let k = 0; k < 6; k++) {
      x.strokeStyle = rgba('#3a2814', 0.3);
      x.lineWidth = 0.6;
      x.beginPath();
      const yy = y + 2 + r() * (ph - 4);
      x.moveTo(0, yy);
      x.bezierCurveTo(w * 0.3, yy + (r() - 0.5) * 3, w * 0.6, yy + (r() - 0.5) * 3, w, yy);
      x.stroke();
    }
  }
  texture(x, 'wood', 'alpha', { x: 0, y: 0, w, h }, { scale: 60, alpha: 0.5 });
  // the frame and the Z brace
  x.fillStyle = '#6a4c30';
  x.fillRect(0, 0, 7, h);
  x.fillRect(w - 7, 0, 7, h);
  x.save();
  x.beginPath();
  x.rect(7, 0, w - 14, h);
  x.clip();
  x.strokeStyle = '#6a4c30';
  x.lineWidth = 7;
  x.beginPath();
  x.moveTo(7, h - 4);
  x.lineTo(w - 7, 4);
  x.stroke();
  x.restore();
  // a stencilled slice on it, faded red
  x.fillStyle = rgba('#8a1e14', 0.55);
  x.beginPath();
  x.moveTo(w * 0.62, h * 0.62);
  x.lineTo(w * 0.8, h * 0.28);
  x.quadraticCurveTo(w * 0.9, h * 0.36, w * 0.94, h * 0.5);
  x.closePath();
  x.fill();
  // backlit: its left face in cool shade, a warm rim down its right edge and along its top
  const sg = x.createLinearGradient(0, 0, w, 0);
  sg.addColorStop(0, rgba('#141a30', 0.4));
  sg.addColorStop(0.7, rgba('#141a30', 0.1));
  sg.addColorStop(1, rgba('#141a30', 0));
  x.fillStyle = sg;
  x.fillRect(0, 0, w, h);
  x.fillStyle = rgba('#ffe0b8', 0.6);
  x.fillRect(w - 2, 0, 2, h);
  const ug = x.createLinearGradient(0, h * 0.6, 0, h);
  ug.addColorStop(0, rgba('#0a0604', 0));
  ug.addColorStop(1, rgba('#0a0604', 0.45));
  x.fillStyle = ug;
  x.fillRect(0, h * 0.6, w, h * 0.4);
  x.fillStyle = '#2a1a0c';
  x.fillRect(0, h, w, 3);
  // the rope slings: round it and up to the rigging
  x.strokeStyle = '#c8b48a';
  x.lineWidth = 2;
  for (const sx of [w * 0.22, w * 0.78]) {
    x.beginPath();
    x.moveTo(sx, h + 1);
    x.lineTo(sx, -1);
    x.stroke();
  }
  // its right side, turned from us into the sun: a narrow plane, warm along its far edge
  x.fillStyle = '#4a3420';
  x.beginPath();
  x.moveTo(w, 0);
  x.lineTo(w + 9, -5);
  x.lineTo(w + 9, h - 5);
  x.lineTo(w, h);
  x.closePath();
  x.fill();
  x.fillStyle = rgba('#ffd8a8', 0.55);
  x.fillRect(w + 7.5, -5, 1.5, h);
  if (open) {
    // the lid thrown back: its underside above the crate, the inside dark with straw
    x.fillStyle = '#1a120a';
    x.fillRect(4, -4, w - 8, 6);
    x.strokeStyle = rgba('#d8b868', 0.7);
    x.lineWidth = 1;
    for (let k = 0; k < 14; k++) {
      x.beginPath();
      const sx = 8 + r() * (w - 16);
      x.moveTo(sx, 0);
      x.lineTo(sx + (r() - 0.5) * 10, -4 - r() * 6);
      x.stroke();
    }
    x.fillStyle = '#7a5a38';
    x.beginPath();
    x.moveTo(2, -6);
    x.lineTo(w - 2, -6);
    x.lineTo(w + 6, -26);
    x.lineTo(-4, -26);
    x.closePath();
    x.fill();
    x.fillStyle = rgba('#2a1a0c', 0.5);
    x.fillRect(-4, -26, w + 10, 6);
  } else {
    // the lid's edge along the top, the hasp and the padlock (the key's turning is drawn live)
    x.fillStyle = '#7a5a38';
    x.fillRect(-2, -6, w + 4, 7);
    x.fillStyle = '#8a6a44';
    x.beginPath();
    x.moveTo(-2, -6);
    x.lineTo(w + 2, -6);
    x.lineTo(w + 11, -11);
    x.lineTo(7, -11);
    x.closePath();
    x.fill();
    x.fillStyle = rgba('#ffe0b8', 0.5);
    x.fillRect(7, -11, w + 4, 1.2);
  }
  crateC.set(key, c);
  return c;
}

/** The brass padlock on the crate's front, and its key: shut, the key turning, then the shackle sprung. `k` 0 (shut,
 *  the key's bow flat to us) … 1 (turned and sprung). */
function padlock(ctx: Ctx, x: number, y: number, k: number): void {
  const spring = sstep(0.7, 1, k);
  // the shackle
  ctx.strokeStyle = '#8a6a2a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(x, y - 4 - spring * 5, 5, Math.PI, TAU);
  ctx.moveTo(x + 5, y - 4 - spring * 5);
  ctx.lineTo(x + 5, y - spring * 5);
  ctx.moveTo(x - 5, y - 4 - spring * 5);
  ctx.lineTo(x - 5, y + 1 - spring * 5 * (1 - spring));
  ctx.stroke();
  // the body: brass, lit along its top and right by the sun behind
  const g = ctx.createLinearGradient(x - 8, y - 2, x + 8, y + 12);
  g.addColorStop(0, '#6a4a14');
  g.addColorStop(0.5, '#c8a040');
  g.addColorStop(1, '#f4d890');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x - 8, y - 2, 16, 14, 3);
  ctx.fill();
  ctx.strokeStyle = rgba('#3a2808', 0.7);
  ctx.lineWidth = 0.7;
  ctx.stroke();
  // the key in it: its bow out of the keyhole, turning a quarter (seen edge-on half way)
  const turn = sstep(0, 0.7, k);
  const sx = Math.cos(turn * Math.PI * 0.5);
  ctx.save();
  ctx.translate(x, y + 8);
  ctx.fillStyle = '#d8b050';
  ctx.fillRect(-1.2, 0, 2.4, 7);
  ctx.translate(0, 11);
  ctx.scale(Math.max(0.15, sx), 1);
  ctx.strokeStyle = '#e8c868';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, TAU);
  ctx.stroke();
  ctx.restore();
  // a glint as it turns
  const gl = Math.sin(sat(k / 0.7) * Math.PI);
  if (gl > 0.05) glowFast(ctx, x + 2, y + 18, 10, '#fff4c8', 0.7 * gl);
}

/** The pizza box: a flat cardboard box in three-quarter view, a red slice printed on its lid. Painted once. */
const boxC = C.slot<HTMLCanvasElement>();
function boxImg(): HTMLCanvasElement {
  if (boxC.v) return boxC.v;
  const [c, x] = makeCanvas(56, 30);
  x.translate(4, 4);
  // the lid's top, seen a little from above
  x.fillStyle = '#e0c8a0';
  x.beginPath();
  x.moveTo(6, 0);
  x.lineTo(48, 0);
  x.lineTo(44, 12);
  x.lineTo(2, 12);
  x.closePath();
  x.fill();
  // its front edge, in shade
  x.fillStyle = '#9a7a52';
  x.fillRect(2, 12, 42, 8);
  x.fillStyle = '#7a5a38';
  x.beginPath();
  x.moveTo(44, 12);
  x.lineTo(48, 0);
  x.lineTo(48, 8);
  x.lineTo(44, 20);
  x.closePath();
  x.fill();
  // the printed slice
  x.fillStyle = '#c42a22';
  x.beginPath();
  x.moveTo(20, 10);
  x.lineTo(30, 2);
  x.quadraticCurveTo(34, 4, 34, 8);
  x.closePath();
  x.fill();
  x.strokeStyle = rgba('#ffe8c8', 0.8);
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(6, 0.5);
  x.lineTo(48, 0.5);
  x.stroke();
  return (boxC.v = c);
}

// ——— Bob ———

/** Lit from behind by the low sun: a warm rim round him, his front in the sky's cool shade, the mist's light below. */
const BOB_LIGHT: FootLight = {
  key: { from: [0.7, -0.3], lit: '#ffe8cc', shade: '#6a74a0' },
  bounce: { col: '#d4d8e2', a: 0.25, h: 0.3 },
  rims: [
    { from: [0.9, -0.3], col: '#ffd8a8', w: 5, soft: 1.2, a: 1 },
    { from: [-0.6, -0.8], col: '#dce4f4', w: 2.5, soft: 1, a: 0.5 },
  ],
  fade: [760, 700],
};
const feetC = C.map<string, LitFoot>();
type Stance = 'rest' | 'awe';
function* footSteps(stance: Stance): Generator<void, LitFoot> {
  const got = feetC.get(stance);
  if (got) return got;
  const f = yield* litFootSteps('bob', STANCES[stance].pose, BOB_W, { leg: 740, light: BOB_LIGHT });
  feetC.set(stance, f);
  return f;
}
function footNow(stance: Stance): LitFoot {
  const g = footSteps(stance);
  let s = g.next();
  while (!s.done) s = g.next();
  return s.value;
}

// ——— the live scene ———

/** How a hanging crate swings at t (radians): both crates swing on the same slow beat, so the new one arrives in the
 *  old one's place and phase. */
function swayAt(t: number): number {
  return 0.035 * Math.sin((t / LOOP) * TAU * 2);
}

/** One crate and its chute at (x, y) (the crate's top middle), `bloom` how open its chute is, `a` its alpha. */
function drop(ctx: Ctx, x: number, y: number, rot: number, bloom: number, open: boolean, lockK: number, a: number): void {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(x, y + CHUTE_DY);
  ctx.rotate(rot);
  // the rigging: lines from the hem to the slings
  const sx = lerp(0.12, 1, bloom);
  const sy = lerp(0.5, 1, bloom);
  const hemY = 60 * sy;
  ctx.strokeStyle = rgba('#f0e4d0', 0.85);
  ctx.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const hx = (-CHUTE_W / 2 + (i / 8) * CHUTE_W) * sx;
    ctx.beginPath();
    ctx.moveTo(hx, hemY);
    ctx.lineTo(i < 4 ? -CRATE.w * 0.28 : CRATE.w * 0.28, -CHUTE_DY - 6);
    ctx.stroke();
  }
  // the chute
  const ci = chuteImg();
  ctx.save();
  ctx.scale(sx, sy);
  ctx.drawImage(ci, -ci.width / 2, -10);
  ctx.restore();
  // the crate
  const cr = crateImg(open);
  ctx.drawImage(cr, -CRATE.w / 2 - CRATE_PAD, -CHUTE_DY - CRATE_PAD);
  if (!open || lockK < 1) {
    ctx.save();
    ctx.translate(0, -CHUTE_DY + 6);
    ctx.scale(1.6, 1.6);
    padlock(ctx, 0, 0, lockK);
    ctx.restore();
  }
  ctx.restore();
}

function crates(ctx: Ctx, t: number): void {
  const rot = swayAt(t);
  // the one hanging there: unlocked, opened, then sinking away into the mist
  const sink = sstep(T.sink0, T.sink1, t);
  const lockK = sat((t - T.turn) / (T.pop - T.turn));
  const open = t >= T.pop;
  if (t < T.sink1) {
    drop(ctx, CRATE.x - sink * 30, CRATE.y + sink * sink * 300, rot * (1 - sink) - sink * 0.08, 1, open, lockK, 1 - sstep(0.6, 1, sink));
    // the mist closing over it as it goes down
    if (sink > 0.2) {
      const B = billows('#dfe2ea');
      const my = CRATE.y + sink * sink * 300 + 40;
      ctx.globalAlpha = 0.6 * Math.sin(sat((sink - 0.2) / 0.8) * Math.PI);
      for (let i = 0; i < 3; i++) ctx.drawImage(B[i], CRATE.x - 130 + i * 70 - sink * 30, my - 30, 140, 60);
      ctx.globalAlpha = 1;
    }
  }
  // the next: its bundle tumbling in from above, the chute blooming, floating down into place
  if (t > T.bloom - 0.3) {
    const bl = sstep(T.bloom, T.bloom + 0.45, t);
    const over = bl < 1 ? 1 + 0.12 * Math.sin(bl * Math.PI) : 1;
    // (it blooms up at the top right, in view, and glides down and across into the old one's place)
    const fall = sstep(T.bloom - 0.3, T.bloom, t);
    const down = sstep(T.down0, T.down1, t);
    const x = lerp(470, CRATE.x, down);
    const y = lerp(CRATE.y - 24 - (1 - fall) * 50, CRATE.y, down);
    const settle = Math.exp(-Math.max(0, t - T.down1) * 3) * 0.05 * Math.sin((t - T.down1) * 9) * (t > T.down1 ? 1 : 0);
    const a = sstep(T.bloom - 0.3, T.bloom, t);
    drop(ctx, x, y, rot + settle - 0.08 * Math.sin(down * Math.PI), Math.min(1.12, bl * over), false, 0, a);
  }
}

/** The box: out of the crate as the lid pops, over in an arc into Bob's toes, then tucked into the knothole. */
function pizzaBox(ctx: Ctx, t: number): void {
  if (t < T.out || t > T.tuck1) return;
  const b = boxImg();
  let x: number;
  let y: number;
  let rot = 0;
  let clip = false;
  if (t < T.land) {
    const u = (t - T.out) / (T.land - T.out);
    x = lerp(CRATE.x, BOB.x + 4, u);
    y = lerp(CRATE.y - 8, BOB.y - 16, u) - 100 * u * (1 - u);
    rot = -u * TAU;
  } else if (t < T.tuck0) {
    x = BOB.x + 4;
    y = BOB.y - 16 + Math.sin(sat((t - T.land) / 0.3) * Math.PI) * 4;
  } else {
    const u = sstep(T.tuck0, T.tuck1, t);
    x = lerp(BOB.x + 4, HOLE.x + 8, u);
    y = lerp(BOB.y - 16, HOLE.y + 4, u) - Math.sin(u * Math.PI) * 14;
    rot = -0.2 * u;
    clip = u > 0.5;
  }
  ctx.save();
  if (clip) {
    // into the hollow: only what's still outside it shows
    ctx.beginPath();
    ctx.rect(HOLE.x, -10, W, H);
    ctx.clip();
  }
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1.5, 1.5);
  ctx.drawImage(b, -b.width / 2, -b.height / 2);
  ctx.restore();
}

/** The knothole as the box goes in: a warm glow from inside, a puff of dust and bark crumbs at its lip. */
function holeGlow(ctx: Ctx, t: number): void {
  const k = t - (T.tuck1 - 0.15);
  if (k < 0 || k > 1.2) return;
  const a = Math.sin(sat(k / 1.2) * Math.PI);
  glowFast(ctx, HOLE.x, HOLE.y + 4, 30, '#ffc070', 0.45 * a);
  const B = billows('#dfe2ea');
  ctx.globalAlpha = 0.5 * (1 - sat(k / 0.8));
  const s = 20 + k * 40;
  ctx.drawImage(B[3], HOLE.x + 8 - s / 2, HOLE.y - s * 0.4, s, s * 0.7);
  ctx.globalAlpha = 1;
}

/** Bob on the branch: waiting, rocking up on his toes as the lid pops, the catch's squash, a lean to tuck it away. */
function bob(ctx: Ctx, t: number): void {
  const awe = t > T.pop - 0.1 && t < T.land + 0.1;
  const catchK = Math.exp(-Math.max(0, t - T.land) * 8) * (t > T.land ? 1 : 0);
  const lean = Math.sin(sstep(T.tuck0 - 0.1, T.tuck1 + 0.2, t) * Math.PI) * -0.03;
  const breathe = Math.sin((t / LOOP) * TAU * 4) * 0.012;
  // his contact on the moss
  ctx.save();
  ctx.translate(BOB.x, BOB.y + 1);
  ctx.scale(1, 0.16);
  const cg = ctx.createRadialGradient(0, 0, 4, 0, 0, BOB_W * 0.55);
  cg.addColorStop(0, rgba('#0a0806', 0.8));
  cg.addColorStop(1, rgba('#0a0806', 0));
  ctx.fillStyle = cg;
  ctx.fillRect(-BOB_W, -BOB_W, BOB_W * 2, BOB_W * 2);
  ctx.restore();
  const f = footNow(awe ? 'awe' : 'rest');
  drawLitFoot(ctx, f, { tilt: lean, sx: 1 + 0.06 * catchK, sy: 1 - 0.07 * catchK + breathe, lift: 0 }, BOB.x, BOB.y, BOB_W);
}

/** Mist drifting up through the canopy and across in front of the crate's fall (whole drifts a loop). */
function mist(ctx: Ctx, t: number): void {
  const B = billows('#dfe2ea');
  const u = t / LOOP;
  for (let i = 0; i < 10; i++) {
    const ph = (u * (1 + (i % 2)) + i * 0.31) % 1;
    const x = ((i * 0.37 + ph * 0.3) % 1) * (W + 160) - 80;
    const y = 520 - ph * 160 - (i % 3) * 30;
    const s = 120 + (i % 3) * 50;
    ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.22;
    ctx.drawImage(B[i % B.length], x - s / 2, y - s / 2, s, s * 0.45);
  }
  ctx.globalAlpha = 1;
}

/** Leaves loosed from the canopy, drifting down and across, turning (each a whole number of falls a loop). */
function leaves(ctx: Ctx, t: number): void {
  const u = t / LOOP;
  for (let i = 0; i < 5; i++) {
    const ph = (u * (1 + (i % 2)) + i * 0.21) % 1;
    const x = 120 + i * 90 + Math.sin(ph * TAU * 2 + i) * 18;
    const y = -10 + ph * (H + 20);
    const turn = Math.sin(ph * TAU * 3 + i);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn * 0.8);
    ctx.scale(1, Math.max(0.2, Math.abs(turn)));
    ctx.fillStyle = i % 2 ? '#4a6a2a' : '#6a7a34';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5, 2.4, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

/** A pair of parrots crossing far off over the canopy, once a loop. */
function birds(ctx: Ctx, t: number): void {
  const u = t / LOOP;
  for (let i = 0; i < 2; i++) {
    const x = -20 + ((u + i * 0.03) % 1) * (W + 40);
    const y = 236 + i * 6 + Math.sin(u * TAU * 3 + i) * 4;
    const flap = Math.sin(u * TAU * 18 + i * 2);
    ctx.strokeStyle = rgba('#3a2a30', 0.7);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x - 5, y - flap * 3);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 5, y - flap * 3);
    ctx.stroke();
  }
}

function scene(ctx: Ctx, t: number): void {
  birds(ctx, t);
  crates(ctx, t);
  bob(ctx, t);
  pizzaBox(ctx, t);
  holeGlow(ctx, t);
  leaves(ctx, t);
  mist(ctx, t);
}

/** The still: the lid just popped, the box in the air over to Bob, the key turned. */
const STILL_T = 1.75;

export const STOCKROOM_CARD: CardSceneSpec = {
  id: 'stockroom',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 274, y: 210, r: 118 },
  // (the list row: Bob on his branch and the crate under its chute)
  row: { x: 100, y: 90, w: 340, h: 220 },
  // (4.75: Bob's two stances with his whole leg up out of the card, the chute and both crates painted for the live code)
  budget: 4.75 * 1048576,
  textures: ['wood'],
  layers: [
    { id: 'sky', depth: 1, box: { x: 0, y: 0, w: W, h: H }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'near', depth: 0.7, box: { x: 60, y: 400, w: W - 60, h: H - 400 }, draw: (ctx, r) => nearCanopy(ctx, r) },
    { id: 'tree', depth: 0.35, box: { x: 0, y: 0, w: 300, h: H }, draw: (ctx, r) => tree(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.5, motion: 'sprite', box: { x: 0, y: 0, w: W, h: 550 }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#b8a8c8', 0.05, { warm: '#ffd8b0', cool: '#5a6aa0', a: 0.2 }),
  shade: cardVignette({ frame: 'full' }, 0.4, '#0a0c16', 0.55),
};

registerCardScene(STOCKROOM_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* footSteps('rest');
      yield* footSteps('awe');
      chuteImg();
      yield;
      crateImg(false);
      crateImg(true);
      boxImg();
      billows('#dfe2ea');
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
