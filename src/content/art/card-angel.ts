// Pizza Angel's card (Legendary: full art, layered, tilting): the leaf angel (run 17's re-gate, PA2). Low in the leaf
// litter of a beech wood on a golden autumn afternoon, the sun low behind the trees on the upper left, its shafts
// slanting through the haze between the grey trunks. A pizza lies in the leaves; Clumsy Clara's foot comes down out of
// the trees and treads it flat (leaves kicked out, cheese squeezed out, her sole printed in it) and goes; a beat on
// the flattened pizza, dim and dead; then a gust comes through the wood, the leaves whirl up round it and gather into
// an angel of copper and gold leaves, two wide wings, a halo of gold leaves, its skirt a whirlwind spinning down to the
// litter; it bends to the pizza and lifts it up, whole again and cut in four, its slices parted and lit; it holds it
// up in the light; then it comes apart from the wingtips in, the leaves rain down, the pizza settles back into the
// litter and the falling leaves cover the stain as the next foot's shadow comes over it.
//
// Far to near: the wood, the litter, the shafts and the mid trunks with the mushrooms and the bracken (depth 0.85: the
// light, the canopy, the far trunks in haze), the near trunk (0.5), the trunk at the card's edge (0.25), the near leaves
// (0.15); live: the pizza, the foot, the angel's leaves, the gust (0.4).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { ambientMotes } from '../../art/scene/rare';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { shaft } from '../../art/scene/light';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly, surface } from '../../art/scene/paint';
import { bump, texture } from '../../art/scene/texture';
import { type Ground, groundZ } from '../../art/scene/world';
import { STANCES } from '../../art/style/figure';
import { fbm } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, rng, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { pizzaSolid, reliefTopSteps } from './cardBits';

const C = cardCache('angel');

const W = 560;
const H = 600;
const LOOP = 9;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (i: number, k: number) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Eye level (low: we lie in the litter), the ground plane. */
const HZ = 214;
const G: Ground = { horizon: HZ, vx: 250, foot: H, w: W };
/** The pizza's place in the litter, its width lying there; where the angel holds it up. */
const SPOT = { x: 282, y: 268 };
const PW = 170;
const HELD = { x: 282, y: 218 };
/** The sun, low behind the trees on the upper left. */
const SUN = { x: 70, y: 30 };

// ——— leaves ———

/** A beech leaf `L` long along +x from its middle: an oval with a short point, wavy edge toothed at its veins' ends,
 *  a midrib and seven pairs of straight parallel veins, a stalk. `back`: lit through from behind (glowing, the veins
 *  dark against it); otherwise lit from above (matte, the near half shaded by its curl). */
function paintLeaf(x: Ctx, cx: number, cy: number, L: number, wd: number, col: string, back: boolean, seed: number): void {
  const r = rng(seed);
  const n = 28;
  const curl = (r() - 0.5) * 0.3;
  const hwAt = (s: number) => {
    const base = Math.pow(Math.sin(Math.PI * Math.pow(s, 0.8)), 0.7);
    const tooth = 1 + 0.08 * Math.abs(Math.sin(s * Math.PI * 7.5));
    return (wd / 2) * base * tooth;
  };
  const p = new Path2D();
  p.moveTo(cx - L / 2, cy);
  for (let i = 1; i <= n; i++) {
    const s = i / n;
    p.lineTo(cx - L / 2 + s * L, cy - hwAt(s));
  }
  for (let i = n - 1; i >= 1; i--) {
    const s = i / n;
    p.lineTo(cx - L / 2 + s * L, cy + hwAt(s) * (0.92 + curl));
  }
  p.closePath();
  // the stalk
  x.strokeStyle = back ? shade(col, -0.45) : shade(col, -0.3);
  x.lineWidth = Math.max(0.7, wd * 0.07);
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(cx - L / 2, cy);
  x.lineTo(cx - L / 2 - L * 0.13, cy + L * 0.03);
  x.stroke();
  if (back) {
    const g = x.createRadialGradient(cx - L * 0.05, cy - wd * 0.1, 0, cx, cy, L * 0.55);
    g.addColorStop(0, mix(col, '#fff2b0', 0.55));
    g.addColorStop(0.55, col);
    g.addColorStop(1, shade(col, -0.28));
    x.fillStyle = g;
  } else {
    const g = x.createLinearGradient(0, cy - wd / 2, 0, cy + wd / 2);
    g.addColorStop(0, shade(col, 0.14));
    g.addColorStop(0.5, col);
    g.addColorStop(0.56, shade(col, -0.18));
    g.addColorStop(1, shade(col, -0.3));
    x.fillStyle = g;
  }
  x.fill(p);
  // blotches of an autumn leaf turning (a darker freckle or two, a paler patch)
  x.save();
  x.clip(p);
  for (let i = 0; i < 3; i++) {
    x.fillStyle = rgba(r() < 0.5 ? '#3a1404' : '#ffe0a0', 0.12 + r() * 0.12);
    x.beginPath();
    x.ellipse(cx + (r() - 0.5) * L * 0.7, cy + (r() - 0.5) * wd * 0.6, L * (0.06 + r() * 0.1), wd * (0.08 + r() * 0.12), r() * 3, 0, TAU);
    x.fill();
  }
  // the veins
  x.strokeStyle = back ? rgba('#5a2004', 0.55) : rgba('#ffe8c0', 0.3);
  x.lineWidth = Math.max(0.5, wd * 0.05);
  x.beginPath();
  x.moveTo(cx - L / 2, cy);
  x.lineTo(cx + L * 0.46, cy);
  x.stroke();
  x.lineWidth = Math.max(0.35, wd * 0.03);
  for (let j = 1; j <= 7; j++) {
    const s = j / 8.6;
    const x0 = cx - L / 2 + s * L;
    for (const side of [-1, 1]) {
      x.beginPath();
      x.moveTo(x0, cy);
      x.lineTo(x0 + L * 0.13, cy + side * hwAt(Math.min(0.98, s + 0.13)) * 0.92);
      x.stroke();
    }
  }
  x.restore();
  // its edge
  x.strokeStyle = back ? rgba('#6a2a06', 0.5) : rgba('#2a1006', 0.55);
  x.lineWidth = 0.6;
  x.stroke(p);
}

/** The leaves' colours: the litter's (lit from above, muted), the angel's (lit through, glowing). */
const LITTER_COLS = ['#8a4020', '#a8522a', '#b07a48', '#6a3a1e', '#c08a3a', '#7a2e16', '#9a6a3a', '#5a2c18'];
const ANGEL_COLS = ['#e07a2a', '#f0b030', '#f59a30', '#ffd060', '#d8602a', '#f8c048', '#e88c34', '#c85424'];
/** A leaf sprite's size (texels: drawn up to about this many units long, a texel a unit). */
const LEAF_L = 30;
const LEAF_W = 17;

function leafSet(cols: string[], back: boolean, seed: number): HTMLCanvasElement[] {
  return cols.map((col, i) => {
    const [c, x] = makeCanvas(LEAF_L + 8, LEAF_W + 4);
    paintLeaf(x, (LEAF_L + 8) / 2 + 2, (LEAF_W + 4) / 2, LEAF_L, LEAF_W, col, back, seed + i * 7);
    return c;
  });
}

// ——— the wood ———

/** A beech trunk: a smooth grey column from out of the card's top to its foot at `base`, swelling into buttress roots
 *  that spread over the litter; lit through from behind on its left edge (gold), cool and grey across its face, moss
 *  on its foot's shaded side, the bark's dark branch scars and creases; through the air at its depth. */
function trunk(ctx: Ctx, r: R, x: number, base: number, wd: number, depth: number, haze: string): void {
  const air = (c: string) => mix(c, haze, depth);
  const flare = wd * 0.9;
  const lean = (r() - 0.5) * wd * 0.3;
  const p = new Path2D();
  const top = -20;
  const hw = (y: number) => {
    const k = sat((y - (base - wd * 1.6)) / (wd * 1.6));
    return wd / 2 + flare * k * k * 0.7 + (1 - (y - top) / (base - top)) * -wd * 0.06;
  };
  const xs = (y: number) => x + lean * (1 - (y - top) / (base - top));
  p.moveTo(xs(top) - hw(top), top);
  for (let y = top; y <= base; y += 6) p.lineTo(xs(y) - hw(y), y);
  // the roots: lobes spreading on the litter
  p.lineTo(x - wd / 2 - flare * 1.1, base + wd * 0.12);
  p.quadraticCurveTo(x - wd * 0.3, base + wd * 0.04, x - wd * 0.12, base + wd * 0.2);
  p.quadraticCurveTo(x + wd * 0.1, base + wd * 0.05, x + wd * 0.35, base + wd * 0.16);
  p.quadraticCurveTo(x + wd * 0.5, base + wd * 0.05, x + wd / 2 + flare * 1.05, base + wd * 0.1);
  for (let y = base; y >= top; y -= 6) p.lineTo(xs(y) + hw(y), y);
  p.closePath();
  const box = { x: x - wd - flare * 1.3, y: top, w: wd * 2 + flare * 2.6, h: base - top + wd * 0.4 };
  ctx.save();
  ctx.clip(p);
  surface(ctx, r, box, air(depth < 0.2 ? '#5e605e' : '#7e807c'), { warm: air('#c8b08a'), cool: air('#4a5060'), cells: 3, mottle: 0.3, strokes: 0.15, strokeAng: Math.PI / 2, grain: 0.2 });
  if (depth < 0.6) {
    texture(ctx, 'stone', 'alpha', box, { scale: 70, alpha: 0.35 * (1 - depth) });
    bump(ctx, 'stone', 'alpha', box, { scale: 70, alpha: 0.25 * (1 - depth), light: [-1, -0.2] });
  }
  // round: shade across from the lit left edge to the dark right
  const g = ctx.createLinearGradient(x - wd / 2, 0, x + wd / 2, 0);
  g.addColorStop(0, rgba(air('#2a2a34'), 0.1));
  g.addColorStop(0.3, rgba(air('#2a2a34'), 0));
  g.addColorStop(0.75, rgba(air('#1a1a26'), 0.35));
  g.addColorStop(1, rgba(air('#1a1a26'), 0.6));
  ctx.fillStyle = g;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  if (depth < 0.75) {
    // the bark's marks: dark chevrons where branches fell, faint rings of creases
    for (let i = 0; i < (base - top) / (depth < 0.3 ? 45 : 90); i++) {
      const y = top + r() * (base - top - wd);
      const cx = xs(y) + (r() - 0.5) * wd * 0.5;
      const s = wd * (0.05 + r() * 0.12);
      ctx.strokeStyle = rgba(air('#1e1a1c'), 0.3 * (1 - depth));
      ctx.lineWidth = Math.max(0.6, s * 0.3);
      ctx.beginPath();
      ctx.moveTo(cx - s * 1.4, y - s * 0.5);
      ctx.quadraticCurveTo(cx, y + s * 0.6, cx + s * 1.4, y - s * 0.5);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(air('#2a2830'), 0.18 * (1 - depth));
    ctx.lineWidth = 0.8;
    for (let i = 0; i < (base - top) / 14; i++) {
      const y = top + r() * (base - top);
      const cx = xs(y);
      ctx.beginPath();
      ctx.moveTo(cx - hw(y) * (0.3 + r() * 0.5), y);
      ctx.quadraticCurveTo(cx, y + 2, cx + hw(y) * (0.2 + r() * 0.6), y - 1);
      ctx.stroke();
    }
    // lichen: pale grey-green freckles and rosettes
    for (let i = 0; i < (base - top) / 30; i++) {
      const y = top + r() * (base - top);
      const lx = xs(y) + (r() - 0.3) * hw(y) * 1.4;
      ctx.fillStyle = rgba(air(r() < 0.5 ? '#a8b090' : '#c8c8a0'), 0.25 * (1 - depth));
      ctx.beginPath();
      ctx.ellipse(lx, y, 1 + r() * wd * 0.06, 1 + r() * wd * 0.04, 0, 0, TAU);
      ctx.fill();
    }
    // the warm light off the litter reflected up its shaded side
    const rl = ctx.createLinearGradient(x + wd * 0.2, 0, x + wd / 2, 0);
    rl.addColorStop(0, rgba(air('#c87a3a'), 0));
    rl.addColorStop(1, rgba(air('#c87a3a'), 0.25 * (1 - depth)));
    ctx.fillStyle = rl;
    ctx.fillRect(x + wd * 0.2, base - (base - top) * 0.6, wd, (base - top) * 0.6 + wd);
    // moss in patches on the foot's shaded side and over the roots
    for (let i = 0; i < 9; i++) {
      const my = base - r() ** 1.5 * wd * 1.8;
      const mx = x + wd * (0.05 + r() * 0.5);
      ctx.fillStyle = rgba(air(r() < 0.5 ? '#5a6a2a' : '#7a8a3a'), 0.28 * (1 - depth));
      ctx.beginPath();
      ctx.ellipse(mx, my, wd * (0.1 + r() * 0.2), wd * (0.05 + r() * 0.12), 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  // the light through the wood on its left edge (gold, brighter where a shaft reaches it), a cool sky rim on its right
  ctx.save();
  ctx.clip(p);
  ctx.globalCompositeOperation = 'lighter';
  const rimW = Math.max(1.5, wd * 0.14);
  for (let y = top; y < base + wd * 0.1; y += 3) {
    const lit = 0.35 + 0.65 * Math.max(0, Math.sin(y * 0.012 + x * 0.03)) ** 2;
    ctx.fillStyle = rgba(mix('#ffc870', haze, depth * 0.6), 0.5 * lit * (1 - depth * 0.5));
    ctx.fillRect(xs(y) - hw(y) - 1, y, rimW, 3.2);
  }
  ctx.restore();
  // its contact with the litter
  if (depth < 0.8) groundShadow(ctx, x + wd * 0.2, base + wd * 0.12, wd * 1.4, wd * 0.18, 0.45 * (1 - depth), '#1a0c06');
}

/** The trunks: where they stand (x, the foot's y, width). Far ones in rows into the haze; the near ones bigger. */
const FAR_TRUNKS = (() => {
  const r = rng(812);
  const out: [number, number, number, number][] = [];
  for (const [y0, y1, w0, w1, n, d] of [
    [HZ + 1, HZ + 6, 4, 7, 16, 0.88],
    [HZ + 5, HZ + 14, 7, 12, 10, 0.78],
    [HZ + 12, HZ + 26, 12, 20, 6, 0.66],
  ] as [number, number, number, number, number, number][]) {
    for (let i = 0; i < n; i++) out.push([((i + 0.2 + r() * 0.6) / n) * (W + 40) - 20, lerp(y0, y1, r()), lerp(w0, w1, r()), d]);
  }
  return out;
})();
const MID_TRUNKS: [number, number, number, number][] = [
  // x, foot, width, depth
  [452, 252, 26, 0.48],
  [176, 236, 18, 0.55],
  [386, 232, 16, 0.56],
  [530, 296, 44, 0.32],
];
const NEAR_TRUNKS: [number, number, number, number][] = [
  [-6, 640, 104, 0.05],
  [148, 372, 58, 0.18],
];
const HAZE = '#b8885a';

/** The light behind the wood and its air: low gold behind the trees, the sun's bloom high on the left, cooler in the
 *  shade to the right; the canopy overhead, copper and gold, lit through, with the sun breaking through on the left. */
function wood(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, HZ + 40);
  g.addColorStop(0, '#3a2418');
  g.addColorStop(0.35, '#5a3e2e');
  g.addColorStop(0.75, '#8a6448');
  g.addColorStop(1, '#a07450');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 40);
  // the far wood's air: gold towards the sun, cool and in shade to the right
  const hg = ctx.createLinearGradient(0, 0, W, 0);
  hg.addColorStop(0, rgba('#ffd890', 0.4));
  hg.addColorStop(0.3, rgba('#c89060', 0.08));
  hg.addColorStop(0.6, rgba('#2a3040', 0.2));
  hg.addColorStop(1, rgba('#1a2030', 0.45));
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, W, HZ + 40);
  glowFast(ctx, SUN.x, SUN.y + 60, 260, '#ffd890', 0.4);
  // the trunks far off, rows into the haze
  for (const [x, base, wd, d] of FAR_TRUNKS) trunk(ctx, r, x, base, wd, d, HAZE);
  // young beeches along the far floor still holding their leaves: low bushes of bronze and gold in the haze
  {
    const back = leafSet(['#d8823a', '#e8a448', '#c86a30', '#b8784a'], true, 380);
    for (let i = 0; i < 14; i++) {
      const bx = ((i + r() * 0.8) / 14) * (W + 60) - 30;
      const by = HZ + 2 + r() * 8;
      const bw = 30 + r() * 40;
      const bh = 18 + r() * 26;
      for (let j = 0; j < 46; j++) {
        const a = r() * Math.PI;
        const d = Math.sqrt(r());
        const img = back[Math.floor(r() * back.length)];
        const s = 0.28 + r() * 0.2;
        ctx.save();
        ctx.globalAlpha = 0.55 + r() * 0.3;
        ctx.translate(bx + Math.cos(a) * bw * d, by - Math.sin(a) * bh * d);
        ctx.rotate(r() * TAU);
        ctx.scale(s, s);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
        ctx.restore();
      }
    }
  }
  // a low band of mist along the far floor
  const mg = ctx.createLinearGradient(0, HZ - 40, 0, HZ + 30);
  mg.addColorStop(0, rgba('#e8b878', 0));
  mg.addColorStop(0.6, rgba('#e8b878', 0.45));
  mg.addColorStop(1, rgba('#e8b878', 0.2));
  ctx.fillStyle = mg;
  ctx.fillRect(0, HZ - 40, W, 70);
  canopy(ctx, r);
}

/** The canopy across the top: masses of copper and gold leaves lit through, darker where they're thick, the sun
 *  breaking through on the left in a bright gap; a few dark branches. */
function canopy(ctx: Ctx, r: R): void {
  const back = leafSet(ANGEL_COLS, true, 300);
  const dark = leafSet(['#7a3a1a', '#5a2a14', '#8a4a22', '#6a341a'], false, 340);
  // the masses: soft first, then leaves stamped over them
  softly(ctx, { x: -20, y: -20, w: W + 40, h: 130 }, (c) => {
    for (let i = 0; i < 40; i++) {
      const x = r() * (W + 40) - 20;
      if (Math.abs(x - SUN.x) < 90) continue;
      const y = -20 + r() * 50;
      c.fillStyle = rgba(mix('#4a2410', '#a85a24', r() * 0.6), 0.7);
      c.beginPath();
      c.ellipse(x, y, 30 + r() * 40, 16 + r() * 20, r() * 0.6, 0, TAU);
      c.fill();
    }
  }, 0.25);
  // branches, dark against the light
  ctx.strokeStyle = rgba('#2a1a14', 0.75);
  ctx.lineCap = 'round';
  for (const [x0, y0, x1, y1, lw] of [
    [-10, 70, 160, 26, 5],
    [96, 60, 60, -10, 4],
    [600, 96, 400, 30, 6],
    [452, 70, 520, -10, 4],
    [300, -10, 250, 50, 2.5],
  ] as [number, number, number, number, number][]) {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 14, x1, y1);
    ctx.stroke();
  }
  // the leaves: lit through where the light comes, dark where they're thick
  for (let i = 0; i < 700; i++) {
    const x = r() * (W + 40) - 20;
    const mid = Math.abs(x - 282) / 282;
    const edge = 20 + 70 * mid * mid + 25 * fbm(x * 0.01, 1, 2, 5);
    const y = r() ** 1.6 * edge - 10;
    const toSun = Math.hypot(x - SUN.x, y - SUN.y) < 110;
    if (toSun && r() < 0.8) continue;
    const lit = r() < 0.75 - Math.hypot(x - SUN.x, y - SUN.y) / 500;
    const set = lit ? back : dark;
    const img = set[Math.floor(r() * set.length)];
    const s = 0.35 + r() * 0.35;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r() * TAU);
    ctx.scale(s, s * (0.6 + r() * 0.4));
    ctx.globalAlpha = 0.85;
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    ctx.restore();
  }
  // the sun breaking through the gap
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, SUN.x, SUN.y, 110, '#fff0c0', 0.7);
  glowFast(ctx, SUN.x, SUN.y, 36, '#ffffff', 0.8);
  ctx.restore();
}

/** The litter: a ground of fallen beech leaves in perspective (each a leaf stamped flat on the plane, small and
 *  squashed far off, big near), their colours in patches (damp dark, dry pale), lit in pools where the sun gets
 *  through and in long shafts' patches, the trunks' long shadows coming towards us, the air thick far off. Calm and
 *  darker under the text, but still leaves to the card's foot. */
function litter(ctx: Ctx, r: R): void {
  const box = { x: 0, y: HZ - 2, w: W, h: H - HZ + 2 };
  const base = ctx.createLinearGradient(0, HZ, 0, H);
  base.addColorStop(0, '#a87048');
  base.addColorStop(0.2, '#6a3a20');
  base.addColorStop(1, '#3a1e10');
  ctx.fillStyle = base;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  const lit = leafSet(LITTER_COLS, false, 500);
  const glow = leafSet(['#e8902a', '#f0b040', '#d86a24'], true, 560);
  // stamped far to near
  let y = HZ + 0.5;
  while (y < H + 30) {
    const z = groundZ(G, y);
    const L = Math.min(52, 120 / z);
    const squash = Math.min(0.62, 0.1 + ((y - HZ) / (H - HZ)) * 0.7);
    const step = Math.max(0.4, L * squash * 0.22);
    const across = Math.max(2.4, L * 0.4);
    for (let x = -20 + r() * across; x < W + 20; x += across * (0.6 + r() * 0.8)) {
      const patch = fbm((x - G.vx) * z * 0.004, z * 0.12, 3, 11);
      const set = r() < 0.06 && patch > 0.5 ? glow : lit;
      let idx = Math.floor(r() * set.length);
      if (set === lit && patch < 0.4 && r() < 0.6) idx = [3, 5, 7][Math.floor(r() * 3)];
      if (set === lit && patch > 0.62 && r() < 0.6) idx = [2, 4, 6][Math.floor(r() * 3)];
      const img = set[idx];
      const s = (L / LEAF_L) * (0.75 + r() * 0.5);
      ctx.save();
      ctx.translate(x + (r() - 0.5) * across * 0.5, y + (r() - 0.5) * step);
      ctx.scale(1, squash);
      ctx.rotate(r() * TAU);
      ctx.scale(s, s * (0.85 + r() * 0.2));
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
    }
    y += step;
  }
  // the near rows out of focus (we lie in the litter: what's under our nose is soft), so the text over them is calm
  {
    const y0 = 400;
    const [c, x] = makeCanvas(W, H - y0);
    x.filter = 'blur(1.3px)';
    // (the canvas under the transform: its pixels for the frame's rows y0…H)
    const m = ctx.getTransform();
    x.drawImage(ctx.canvas, m.e, m.d * y0 + m.f, m.a * W, m.d * (H - y0), 0, 0, W, H - y0);
    x.filter = 'none';
    x.globalCompositeOperation = 'destination-in';
    const mg = x.createLinearGradient(0, 0, 0, H - y0);
    mg.addColorStop(0, 'rgba(0,0,0,0)');
    mg.addColorStop(0.5, 'rgba(0,0,0,1)');
    x.fillStyle = mg;
    x.fillRect(0, 0, W, H - y0);
    ctx.drawImage(c, 0, y0, W, H - y0);
  }
  // the light: pools where the sun gets through, long patches where the shafts land (warm, added)
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  for (let i = 0; i < 22; i++) {
    const yy = lerp(HZ + 4, H - 40, r() ** 1.3);
    const z = groundZ(G, yy);
    const xx = r() * W;
    const rx = (60 + r() * 120) / Math.sqrt(z);
    ctx.fillStyle = rgba('#ffe0a0', 0.5);
    ctx.beginPath();
    ctx.ellipse(xx, yy, rx, rx * 0.16 * (0.5 + (yy - HZ) / (H - HZ)), 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // the shafts' patches on the litter round the pizza's place (where the light comes down)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, SPOT.x - 10, SPOT.y + 6, 150, '#ff9a40', 0.22);
  ctx.restore();
  // the trunks' long shadows coming towards us (the sun behind them), each a soft band widening as it nears
  softly(ctx, box, (c) => {
    for (const [x, base, wd] of [...MID_TRUNKS, ...NEAR_TRUNKS]) {
      if (base > H) continue;
      const toward = (x - SUN.x) * 0.9;
      c.fillStyle = rgba('#1a0a04', 0.38);
      c.beginPath();
      c.moveTo(x - wd * 0.4, base);
      c.lineTo(x + wd * 0.4, base);
      const len = Math.min(H + 20 - base, 90 + wd * 1.4);
      const k = len / (H + 20 - base);
      c.lineTo(x + toward * k + wd * (0.4 + 2 * k), base + len);
      c.lineTo(x + toward * k - wd * 0.2 * k, base + len);
      c.closePath();
      c.fill();
    }
  }, 0.25);
  // far: the air
  const ag = ctx.createLinearGradient(0, HZ, 0, HZ + 70);
  ag.addColorStop(0, rgba('#e0aa6a', 0.85));
  ag.addColorStop(0.4, rgba('#d09a5e', 0.35));
  ag.addColorStop(1, rgba('#d09a5e', 0));
  ctx.fillStyle = ag;
  ctx.fillRect(0, HZ - 2, W, 72);
  // near: calmer and darker under the text, the near leaves out of focus
  const ng = ctx.createLinearGradient(0, 330, 0, H);
  ng.addColorStop(0, rgba('#1a0c06', 0));
  ng.addColorStop(1, rgba('#1a0c06', 0.3));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 330, W, H - 330);
}

/** Bracken turned bronze: a few fronds arching out of the litter, pinnae down each side, lit on their upper edges. */
function bracken(ctx: Ctx, r: R, x: number, y: number, s: number, n: number, flip = 1): void {
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + flip * (0.3 + i * 0.32 + r() * 0.2);
    const len = s * (0.8 + r() * 0.4);
    const ex = x + Math.cos(a) * len;
    const ey = y + Math.sin(a) * len * 0.8;
    const cx = x + Math.cos(a) * len * 0.5 - flip * len * 0.05;
    const cy = y + Math.sin(a) * len * 0.8 - len * 0.25;
    const pt = (k: number): [number, number] => {
      const u = 1 - k;
      return [u * u * x + 2 * u * k * cx + k * k * ex, u * u * y + 2 * u * k * cy + k * k * ey];
    };
    const col = mix('#8a4a1a', '#c8803a', r());
    ctx.strokeStyle = shade(col, -0.3);
    ctx.lineWidth = Math.max(0.8, s * 0.02);
    ctx.beginPath();
    for (let k = 0; k <= 1.001; k += 0.05) ctx.lineTo(...pt(k));
    ctx.stroke();
    for (let k = 0.12; k < 0.98; k += 0.045) {
      const [px, py] = pt(k);
      const [qx, qy] = pt(k + 0.01);
      const ang = Math.atan2(qy - py, qx - px);
      const pl = s * 0.16 * Math.sin(Math.PI * k) * (1.1 - k * 0.4);
      for (const side of [-1, 1]) {
        const pa = ang + side * 1.15;
        ctx.fillStyle = side < 0 ? shade(col, 0.12) : shade(col, -0.15);
        ctx.beginPath();
        ctx.ellipse(px + Math.cos(pa) * pl * 0.5, py + Math.sin(pa) * pl * 0.5, pl * 0.5, Math.max(0.6, pl * 0.14), pa, 0, TAU);
        ctx.fill();
      }
    }
  }
}

/** Mushrooms: a cluster of honey-brown caps on a root, their gills dark under them, their tops lit through on the
 *  edge towards the sun, a soft shadow on the litter. */
function mushrooms(ctx: Ctx, x: number, y: number, s: number): void {
  const caps: [number, number, number, number][] = [
    [-s * 0.6, 0, s * 0.7, 0.1],
    [s * 0.2, s * 0.08, s, -0.08],
    [s * 0.9, -s * 0.04, s * 0.55, 0.2],
    [s * 0.42, s * 0.2, s * 0.42, -0.25],
  ];
  groundShadow(ctx, x + s * 0.3, y + s * 0.25, s * 1.8, s * 0.3, 0.5, '#1a0a04');
  for (const [dx, dy, cs, tilt] of caps) {
    const cx = x + dx;
    const cy = y + dy;
    const stemH = cs * 0.9;
    // the stem
    const sg = ctx.createLinearGradient(cx - cs * 0.14, 0, cx + cs * 0.14, 0);
    sg.addColorStop(0, '#f0d8b0');
    sg.addColorStop(1, '#8a6a4a');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(cx - cs * 0.12, cy);
    ctx.quadraticCurveTo(cx - cs * 0.16 + tilt * cs, cy - stemH * 0.5, cx - cs * 0.1 + tilt * cs * 1.2, cy - stemH);
    ctx.lineTo(cx + cs * 0.1 + tilt * cs * 1.2, cy - stemH);
    ctx.quadraticCurveTo(cx + cs * 0.16 + tilt * cs, cy - stemH * 0.5, cx + cs * 0.14, cy);
    ctx.closePath();
    ctx.fill();
    // the cap: gills under it, the dome over
    const tx = cx + tilt * cs * 1.2;
    const ty = cy - stemH;
    ctx.fillStyle = '#5a3a22';
    ctx.beginPath();
    ctx.ellipse(tx, ty + cs * 0.02, cs * 0.5, cs * 0.12, tilt * 0.5, 0, TAU);
    ctx.fill();
    const cg = ctx.createRadialGradient(tx - cs * 0.2, ty - cs * 0.22, cs * 0.04, tx, ty - cs * 0.1, cs * 0.55);
    cg.addColorStop(0, '#f8c070');
    cg.addColorStop(0.45, '#c07a34');
    cg.addColorStop(1, '#6a3a18');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(tx, ty, cs * 0.5, cs * 0.3, tilt * 0.5, Math.PI, 0);
    ctx.quadraticCurveTo(tx + cs * 0.3, ty + cs * 0.06, tx, ty + cs * 0.04);
    ctx.quadraticCurveTo(tx - cs * 0.3, ty + cs * 0.06, tx - cs * 0.5, ty);
    ctx.fill();
    ctx.strokeStyle = rgba('#3a1a08', 0.6);
    ctx.lineWidth = 0.7;
    ctx.stroke();
    // lit through on its edge towards the sun
    ctx.strokeStyle = rgba('#ffe0a0', 0.75);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(tx, ty, cs * 0.48, cs * 0.28, tilt * 0.5, Math.PI * 1.05, Math.PI * 1.45);
    ctx.stroke();
    // freckles of scale on the cap
    ctx.fillStyle = rgba('#4a2410', 0.35);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(tx + (i - 1.5) * cs * 0.16, ty - cs * 0.15 + Math.abs(i - 1.5) * cs * 0.04, cs * 0.04, cs * 0.025, 0, 0, TAU);
      ctx.fill();
    }
  }
}

/** The mid and near trunks with their roots, the mushrooms on a root, the bracken. */
function midWood(ctx: Ctx, r: R): void {
  for (const [x, base, wd, d] of MID_TRUNKS) trunk(ctx, r, x, base, wd, d, HAZE);
  mushrooms(ctx, 424, 400, 40);
  mushrooms(ctx, 92, 300, 14);
  bracken(ctx, r, 470, 252, 40, 3, -1);
  bracken(ctx, r, 530, 420, 110, 4, -1);
  bracken(ctx, r, 78, 402, 110, 4, 1);
}

/** A near trunk alone (its own depth for the tilt). */
function nearTrunk(ctx: Ctx, r: R, i: number): void {
  const [x, base, wd, d] = NEAR_TRUNKS[i];
  trunk(ctx, r, x, base, wd, d, HAZE);
}

/** The shafts: the low sun through the canopy's gap, slanting down to the right across the wood, one landing on the
 *  pizza's place. */
function shafts(ctx: Ctx, r: R): void {
  shaft(ctx, r, [SUN.x - 30, SUN.y, SUN.x + 30, SUN.y], [SPOT.x - 120, SPOT.y + 10, SPOT.x + 90, SPOT.y + 10], '#ffd898', 0.32, { streaks: 7, motes: 0 });
  shaft(ctx, r, [SUN.x + 10, SUN.y, SUN.x + 40, SUN.y], [470, 330, 540, 330], '#ffd898', 0.16, { streaks: 4, motes: 0 });
  shaft(ctx, r, [SUN.x - 30, SUN.y, SUN.x - 10, SUN.y], [10, 380, 90, 380], '#ffd898', 0.12, { streaks: 3, motes: 0 });
}

/** The near leaves at the card's foot, out of focus, and a curl of bracken: framing, calm. */
function nearLeaves(ctx: Ctx, r: R): void {
  const lit = leafSet(LITTER_COLS, false, 900);
  softly(ctx, { x: 0, y: 470, w: W, h: 130 }, (c) => {
    for (let i = 0; i < 14; i++) {
      const left = i % 2 === 0;
      const x = left ? r() * 150 - 20 : W - r() * 150 + 20;
      const y = 540 + r() * 70;
      const img = lit[Math.floor(r() * lit.length)];
      const s = 2.2 + r() * 1.2;
      c.save();
      c.translate(x, y);
      c.scale(1, 0.6);
      c.rotate(r() * TAU);
      c.scale(s, s);
      c.drawImage(img, -img.width / 2, -img.height / 2);
      c.restore();
    }
  }, 0.5);
}

// ——— the live parts ———

/** The foot (Clumsy Clara's, the game's own) in the wood's light: lit through from the upper left, the shade warm from
 *  the litter. */
const FOOT_W = 186;
const FOOT_LIGHT: FootLight = {
  key: { from: [-0.8, -0.6], lit: '#fff0d8', shade: '#a88a90' },
  bounce: { col: '#ff9a50', a: 0.25, h: 0.35 },
  rims: [{ from: [-0.7, -0.7], col: '#ffd890', w: 3, soft: 1.4, a: 0.85 }],
};

interface Parts {
  foot: LitFoot;
  /** The pizza whole and cut in four, seen from a little above (its quarters apart, for parting). */
  quarters: HTMLCanvasElement[];
  /** The flattened pizza: squashed wide, its cheese squeezed out, her sole pressed in, dim. */
  flat: HTMLCanvasElement;
  /** The sauce and cheese left on the leaves where it was trodden, her sole's print in the litter. */
  stain: HTMLCanvasElement;
  /** Leaves lit through (the angel's), and the litter's. */
  gold: HTMLCanvasElement[];
  /** The angel's leaves in the shade of its own wings (their trailing rows), and lit brightest (the leading edge). */
  goldShade: HTMLCanvasElement[];
  goldBright: HTMLCanvasElement[];
  brown: HTMLCanvasElement[];
}
const partsC = C.slot<Parts>();

/** The pizza's quarters: painted at a squash, each on a canvas of the whole (the gap moves them apart). */
const Q_SQUASH = 0.5;
const QW = PW + 24;
const QH = Math.round(PW * Q_SQUASH + PW * 0.2);
const QCY = QH / 2 - PW * 0.04;

/** Her sole pressed in, toes towards us (she faced us), on a pizza or the litter seen low: heel, arch, ball, toes. */
function solePrint(c: Ctx, x: number, y: number, k: number): void {
  c.beginPath();
  c.ellipse(x + 3 * k, y - 15 * k, 19 * k, 6 * k, 0, 0, TAU);
  c.fill();
  c.beginPath();
  c.ellipse(x - 4 * k, y - 6 * k, 13 * k, 5 * k, 0.1, 0, TAU);
  c.fill();
  c.beginPath();
  c.ellipse(x, y + 3 * k, 33 * k, 8.5 * k, 0, 0, TAU);
  c.fill();
  for (let i = 0; i < 5; i++) {
    const tx = x - 30 * k + i * 14.5 * k + (i === 0 ? -2 * k : 0);
    const ts = (i === 0 ? 8 : 6.2 - i * 0.5) * k;
    c.beginPath();
    c.ellipse(tx, y + 15 * k - Math.abs(i - 1.2) * 1.2 * k, ts, ts * 0.55, 0, 0, TAU);
    c.fill();
  }
}

function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  yield* reliefTopSteps('pepperoni');
  yield;
  const [whole, wx] = makeCanvas(QW, QH);
  pizzaSolid(wx, 'pepperoni', QW / 2, QCY, PW, Q_SQUASH, { thick: 0.07 });
  const cx = QW / 2;
  const quarters: HTMLCanvasElement[] = [];
  for (let q = 0; q < 4; q++) {
    const [c, x] = makeCanvas(QW, QH);
    x.save();
    x.beginPath();
    x.moveTo(cx, QCY);
    const a0 = (q / 4) * TAU;
    for (let k = 0; k <= 12; k++) {
      const a = a0 + (k / 12) * (TAU / 4);
      x.lineTo(cx + Math.cos(a) * QW, QCY + Math.sin(a) * QW * Q_SQUASH + (Math.sin(a) > 0 ? PW * 0.1 : 0));
    }
    x.closePath();
    x.clip();
    x.drawImage(whole, 0, 0);
    x.restore();
    // its cut faces: dark along the cuts (bread and cheese in shadow), a lit lip of cheese on the near one
    x.save();
    x.globalCompositeOperation = 'source-atop';
    x.lineWidth = 2.4;
    x.strokeStyle = rgba('#5a2a0a', 0.55);
    x.beginPath();
    for (const a of [a0, a0 + TAU / 4]) {
      x.moveTo(cx, QCY);
      x.lineTo(cx + Math.cos(a) * PW * 0.5, QCY + Math.sin(a) * PW * 0.5 * Q_SQUASH);
    }
    x.stroke();
    // the cheese's lit lip along each cut
    x.lineWidth = 1;
    x.strokeStyle = rgba('#fff2c0', 0.75);
    x.beginPath();
    for (const [a, o] of [
      [a0, 1],
      [a0 + TAU / 4, -1],
    ]) {
      const nx = -Math.sin(a) * o * 1.6;
      const ny = Math.cos(a) * o * 1.6 * Q_SQUASH;
      x.moveTo(cx + nx, QCY + ny);
      x.lineTo(cx + Math.cos(a) * PW * 0.46 + nx, QCY + Math.sin(a) * PW * 0.46 * Q_SQUASH + ny);
    }
    x.stroke();
    x.restore();
    quarters.push(c);
  }
  yield;
  // the flattened pizza: the top squashed wide, ragged, cheese squeezed out round it, her sole pressed in
  const fw = PW * 1.55;
  const [flat, fx] = makeCanvas(Math.round(fw + 40), Math.round(fw * 0.56 + 24));
  const fcx = flat.width / 2;
  const fcy = flat.height / 2;
  const r = rng(77);
  // sauce splashed out from under it, then cheese squeezed out in thick tongues from its rim, lit along their tops
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU;
    const d = 0.42 + r() * 0.14;
    fx.fillStyle = rgba('#b02a12', 0.85);
    fx.beginPath();
    fx.ellipse(fcx + Math.cos(a) * fw * d, fcy + Math.sin(a) * fw * d * 0.24, 5 + r() * 8, 2 + r() * 3, a * 0.3, 0, TAU);
    fx.fill();
  }
  fx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + r() * 0.3;
    const x0 = fcx + Math.cos(a) * fw * 0.43;
    const y0 = fcy + Math.sin(a) * fw * 0.43 * 0.27;
    const len = 8 + r() * 14;
    const x1 = x0 + Math.cos(a) * len;
    const y1 = y0 + Math.sin(a) * len * 0.3 + 2;
    const th = 6 + r() * 4;
    fx.strokeStyle = '#c89a30';
    fx.lineWidth = th + 1.4;
    fx.beginPath();
    fx.moveTo(x0, y0);
    fx.quadraticCurveTo((x0 + x1) / 2 + (r() - 0.5) * 6, (y0 + y1) / 2, x1, y1);
    fx.stroke();
    fx.strokeStyle = '#f6da7c';
    fx.lineWidth = th;
    fx.stroke();
    fx.strokeStyle = rgba('#fff8d8', 0.7);
    fx.lineWidth = th * 0.3;
    fx.beginPath();
    fx.moveTo(x0, y0 - th * 0.25);
    fx.lineTo(x1, y1 - th * 0.25);
    fx.stroke();
  }
  fx.save();
  fx.translate(fcx, fcy);
  fx.scale(1.55, 1.15);
  pizzaSolid(fx, 'pepperoni', 0, 0, PW, 0.32, { thick: 0.012 });
  fx.restore();
  // pressed: the print darker, a lit lip along its far edges
  fx.save();
  fx.globalCompositeOperation = 'source-atop';
  // (the cheese pushed up round the print catches the light: a pale lip, then the print pressed in, sauce dark in it)
  fx.fillStyle = rgba('#fff4c8', 0.6);
  fx.translate(0, -2.4);
  solePrint(fx, fcx, fcy + 2, 1.66);
  fx.translate(0, 2.4);
  fx.fillStyle = rgba('#6a1808', 0.75);
  solePrint(fx, fcx, fcy + 2, 1.6);
  fx.fillStyle = rgba('#2a0804', 0.4);
  solePrint(fx, fcx, fcy + 3.2, 1.5);
  // dim and flat: no light in it any more
  fx.fillStyle = rgba('#2a1810', 0.12);
  fx.fillRect(0, 0, flat.width, flat.height);
  fx.restore();
  yield;
  // the stain on the leaves: sauce and cheese where it was, her sole's print pressed into the litter
  const [stain, sx] = makeCanvas(flat.width, flat.height);
  for (let i = 0; i < 30; i++) {
    const a = r() * TAU;
    const d = r() ** 0.7 * 0.5;
    sx.fillStyle = rgba(r() < 0.55 ? '#a0200e' : '#e8c860', 0.75);
    sx.beginPath();
    sx.ellipse(fcx + Math.cos(a) * fw * d, fcy + Math.sin(a) * fw * d * 0.3, 4 + r() * 9, 2 + r() * 3.5, a, 0, TAU);
    sx.fill();
  }
  sx.fillStyle = rgba('#1a0804', 0.5);
  solePrint(sx, fcx, fcy + 2, 1.6);
  yield;
  const gold = leafSet(ANGEL_COLS, true, 700);
  const tint = (img: HTMLCanvasElement, col: string, a: number, op: GlobalCompositeOperation) => {
    const [c, x] = makeCanvas(img.width, img.height);
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = op;
    x.fillStyle = rgba(col, a);
    x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(img, 0, 0);
    return c;
  };
  const goldShade = gold.map((g) => tint(g, '#8a3a1a', 0.55, 'multiply'));
  const goldBright = gold.map((g) => tint(g, '#fff0c0', 0.35, 'screen'));
  const brown = leafSet(LITTER_COLS, false, 740);
  yield;
  const foot = yield* litFootSteps('clara', STANCES.stomp.pose, FOOT_W, { leg: 200, light: FOOT_LIGHT, res: 0.85 });
  return (partsC.v = { foot, quarters, flat, stain, gold, goldShade, goldBright, brown });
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
  footIn: 0.05,
  wind: 0.42,
  slam: 0.58,
  tread: 0.7,
  footOut0: 1.25,
  footOut1: 1.75,
  gust0: 2.55,
  gust1: 3.9,
  gather0: 2.75,
  gather1: 4.2,
  wings0: 4.05,
  wings1: 4.85,
  take: 4.5,
  whole: 4.85,
  up1: 5.7,
  hold1: 6.85,
  rain0: 6.85,
  rain1: 7.7,
  down0: 7.0,
  down1: 7.95,
  land1: 8.6,
  shadow0: 8.0,
};

/** The figure, in its own frame (its origin where it holds the pizza, y down): its head, its shoulders, its hem; the
 *  wing's leading edge from the shoulder (x out), through the elbow and the wrist to the tip. */
const HEAD = { x: 0, y: -110, r: 27 };
const SHOULDER = { x: 30, y: -72 };
const HEM = 100;
const EDGE: [number, number][] = [
  [0, 0],
  [44, -38],
  [90, -56],
  [124, -52],
  [166, -28],
];
const EDGE_LEN = (() => {
  const out = [0];
  for (let i = 1; i < EDGE.length; i++) out.push(out[i - 1] + Math.hypot(EDGE[i][0] - EDGE[i - 1][0], EDGE[i][1] - EDGE[i - 1][1]));
  return out;
})();
/** A point on the wing's leading edge (u 0 at the shoulder … 1 at the tip) and its direction there. */
function edgeAt(u: number): [number, number, number] {
  const d = u * EDGE_LEN[EDGE_LEN.length - 1];
  let i = 1;
  while (i < EDGE.length - 1 && EDGE_LEN[i] < d) i++;
  const k = (d - EDGE_LEN[i - 1]) / (EDGE_LEN[i] - EDGE_LEN[i - 1]);
  const [x0, y0] = EDGE[i - 1];
  const [x1, y1] = EDGE[i];
  return [lerp(x0, x1, k), lerp(y0, y1, k), Math.atan2(y1 - y0, x1 - x0)];
}
/** The feathers' direction along the wing (down by the body, sweeping out to the tip) and their length. */
const pw = (u: number, pts: [number, number][]) => {
  let i = 1;
  while (i < pts.length - 1 && pts[i][0] < u) i++;
  const [u0, v0] = pts[i - 1];
  const [u1, v1] = pts[i];
  return lerp(v0, v1, sat((u - u0) / (u1 - u0)));
};
const featherDir = (u: number) => pw(u, [[0, 1.72], [0.5, 1.28], [0.75, 0.9], [1, 0.5]]);
const featherLen = (u: number) => pw(u, [[0, 60], [0.5, 100], [0.78, 104], [1, 64]]);

interface Leaf {
  /** Where it ends up in the figure (in its part's own frame), its turn and its size (along, across), its colour. */
  part: 'wingL' | 'wingR' | 'head' | 'robe' | 'tail' | 'armL' | 'armR' | 'halo';
  tx: number;
  ty: number;
  ang: number;
  sx: number;
  sy: number;
  img: number;
  /** Where it comes from (the gust's side, or the litter round the pizza), when it gathers and when it lets go. */
  fx: number;
  fy: number;
  g0: number;
  g1: number;
  d0: number;
  /** Where it lands, and whether it stays there (on the pizza, burying it) or sinks into the litter. */
  lx: number;
  ly: number;
  stays: boolean;
  /** Its own flutter's phase. */
  ph: number;
  /** Its depth order (small first). */
  zi: number;
  /** Lit as the rest (0), in its wing's shade (1), lit brightest (2); its place along the wing (for the ripple). */
  tone: number;
  wave: number;
}

/** The angel's colours by part (indices into ANGEL_COLS): coverts and face pale gold, inner feathers gold, the
 *  primaries copper. */
const PALE = [3, 5];
const GOLDS = [1, 2, 6];
const COPPER = [0, 4, 7];

/** The figure's leaves, made once (seeded: the same every time). */
const LEAVES: Leaf[] = (() => {
  const r = rng(4242);
  const out: Leaf[] = [];
  const pick = (set: number[]) => set[Math.floor(r() * set.length)];
  const add = (part: Leaf['part'], tx: number, ty: number, ang: number, sx: number, sy: number, img: number, zi: number) => {
    const fromGround = r() < 0.4;
    const fx = fromGround ? SPOT.x + (r() - 0.5) * 260 : -40 - r() * 90;
    const fy = fromGround ? SPOT.y + (r() - 0.5) * 30 : 110 + r() * 210;
    const g0 = B.gather0 + (fromGround ? 0.25 : 0) + r() * 0.5;
    // landing: round the pizza's place, a few on it
    const onPizza = r() < 0.05;
    const la = onPizza ? Math.PI * (1.1 + r() * 0.8) : r() * TAU;
    const ld = onPizza ? 0.36 + r() * 0.12 : 0.5 + r() * 1.3;
    const lx = SPOT.x + Math.cos(la) * PW * ld;
    const ly = SPOT.y + Math.sin(la) * PW * ld * 0.24;
    out.push({ part, tx, ty, ang, sx, sy, img, fx: onPizza ? lx : fx, fy: onPizza ? ly : fy, g0, g1: g0 + 0.75 + r() * 0.45, d0: 0, lx, ly, stays: onPizza, ph: r() * TAU, zi, tone: 0, wave: 0 });
  };
  // the wings: a fan of feathers along the leading edge, each feather three leaves laid end to end along it (long
  // copper primaries at the tip, gold secondaries hanging by the body), then a row of pale coverts along the edge;
  // built for the right wing, mirrored for the left
  for (const side of [-1, 1] as const) {
    const part = side < 0 ? 'wingL' : 'wingR';
    const n = 18;
    for (let i = n - 1; i >= 0; i--) {
      const u = i / (n - 1);
      const [ex, ey] = edgeAt(u);
      const th = featherDir(u) + (r() - 0.5) * 0.06;
      const len = featherLen(u);
      for (const [j, d] of [0.14, 0.38, 0.62, 0.86].entries()) {
        const x = ex + Math.cos(th) * len * d;
        const y = ey + Math.sin(th) * len * d;
        const set = u > 0.5 ? (j >= 2 ? COPPER : pick([0, 1]) ? COPPER : GOLDS) : j >= 2 ? GOLDS : pick([0, 1, 2]) ? GOLDS : PALE;
        add(part, x * side, y, side > 0 ? th : Math.PI - th, (len * 0.36) / LEAF_L, 1.3 + r() * 0.15, pick(set), u > 0.5 ? 1 : 1.5);
        const L = out[out.length - 1];
        L.tone = j >= 2 && u > 0.12 && u < 0.92 ? 1 : 0;
        L.wave = u + d * 0.3;
      }
    }
    for (let i = 0; i < 12; i++) {
      const u = 0.03 + (i / 11) * 0.8;
      const [ex, ey, ea] = edgeAt(u);
      const th = ea + 0.9;
      const x = ex + Math.cos(th) * 9;
      const y = ey + Math.sin(th) * 9;
      add(part, x * side, y, side > 0 ? ea + 0.5 : Math.PI - ea - 0.5, 0.85, 0.85, pick(PALE), 3);
      out[out.length - 1].tone = 2;
      out[out.length - 1].wave = u;
    }
  }
  // the robe: a bell of leaves from the shoulders down to the hem, hanging (behind the pizza, showing under it)
  for (let row = 0; row < 8; row++) {
    const v = row / 7;
    const y = lerp(SHOULDER.y + 6, HEM - 6, v);
    const hw = lerp(24, 84, v ** 1.3);
    const n = 3 + Math.round(v * 7);
    for (let i = 0; i < n; i++) {
      const x = (n === 1 ? 0 : (i / (n - 1)) * 2 - 1) * hw + (r() - 0.5) * 6;
      add('robe', x, y, Math.PI / 2 + x * 0.008 + (r() - 0.5) * 0.3, 1.15, 1, pick(row > 3 ? GOLDS : [...GOLDS, ...COPPER]), 4);
    }
  }
  // the torso: shoulders and a chest of leaves from the neck down behind the pizza (lit on its left, in its own shade
  // on the right)
  for (let row = 0; row < 4; row++) {
    const y = SHOULDER.y + 2 + row * 11;
    const hw = SHOULDER.x + 4 - row * 3;
    const n = 5;
    for (let i = 0; i < n; i++) {
      const x = ((i / (n - 1)) * 2 - 1) * hw + (r() - 0.5) * 4;
      add('robe', x, y, Math.PI / 2 + x * 0.02 + (r() - 0.5) * 0.4, 1.0, 1.15, pick(row === 0 ? PALE : GOLDS), 4.4);
      out[out.length - 1].tone = x > hw * 0.4 ? 1 : row === 0 && x < 0 ? 2 : 0;
    }
  }
  // the head: a hood of leaves hanging round it, then a face of small pale ones
  for (let i = 0; i < 4; i++) add('head', (i % 2 ? 7 : -7) + (r() - 0.5) * 3, HEAD.y + HEAD.r * 0.7 + 4 + Math.floor(i / 2) * 7, Math.PI / 2 + (r() - 0.5) * 0.5, 0.7, 0.8, pick(GOLDS), 4.5);
  for (let i = 0; i < 18; i++) {
    const a = Math.PI * 0.85 + (i / 17) * Math.PI * 1.3;
    add('head', HEAD.x + Math.cos(a) * HEAD.r * 0.8, HEAD.y + Math.sin(a) * HEAD.r * 0.8, a + Math.PI * 0.55, 0.9, 0.95, pick(GOLDS), 5);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 9) * TAU;
    const d = i === 9 ? 0 : HEAD.r * 0.38;
    add('head', HEAD.x + Math.cos(a) * d, HEAD.y + 3 + Math.sin(a) * d * 0.9, a + Math.PI / 2, 0.66, 0.85, pick(PALE), 6);
    out[out.length - 1].tone = 2;
  }
  // the whirlwind under the hem, spinning down to the litter (its place round the axis set live)
  for (let i = 0; i < 16; i++) add('tail', r(), (i + 0.5) / 16, r() * TAU, 0.7, 0.8, pick([...GOLDS, ...COPPER]), 4);
  // the arms: sleeves from the shoulders out to its hands at the pizza's rim
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const u = (i + 0.5) / 14;
      add(side < 0 ? 'armL' : 'armR', u, (r() - 0.5) * 0.6, 0, 0.75 + Math.sin(u * Math.PI) * 0.35, 0.95 + Math.sin(u * Math.PI) * 0.3, pick(u > 0.8 ? PALE : GOLDS), 7);
      if (u > 0.8) out[out.length - 1].tone = 2;
    }
  }
  // the halo: small pale gold leaves in a ring over its head
  for (let i = 0; i < 14; i++) add('halo', (i / 14) * TAU, 0, 0, 0.62, 0.7, pick(PALE), 8);
  // they let go from the wingtips in: the further from the middle, the sooner
  for (const L of out) {
    const far = L.part === 'wingL' || L.part === 'wingR' ? Math.hypot(L.tx, L.ty) / 230 : L.part === 'halo' ? 0.7 : 0.2;
    L.d0 = B.rain0 + (1 - far) * 0.5 + r() * 0.25;
  }
  return out.sort((a, b) => a.zi - b.zi);
})();

/** The gust's loose leaves: blown through the wood past the pizza and on, never gathering (they carry the wind). */
const LOOSE = (() => {
  const r = rng(99);
  return Array.from({ length: 22 }, () => ({ y: 90 + r() * 240, t0: B.gust0 + r() * 0.9, dur: 0.9 + r() * 0.6, amp: 20 + r() * 40, ph: r() * TAU, img: Math.floor(r() * 8), s: 0.55 + r() * 0.4 }));
})();

interface Pose {
  /** The foot: its sole's y (above the card while it's away), its squash. */
  foot: { y: number; squash: number; on: boolean };
  /** The pizza: lying ('whole' or 'flat'), or carried; its middle; its squash, its quarters' gap; how much light. */
  pizza: { mode: 'whole' | 'flat' | 'held'; x: number; y: number; squash: number; scale: number; gap: number; glow: number; flatK: number };
  /** The angel: where it holds the pizza (its frame's origin), its wings' opening, the flap, how formed it is. */
  angel: { x: number; y: number; open: number; flap: number; on: number };
  /** The stain left on the leaves (its alpha); the foot's shadow (its alpha). */
  stain: number;
  shadow: number;
}

function poseAt(t: number): Pose {
  // the foot: down out of the trees to hover over it, a wind-up, the tread, up and away
  const hover = sstep(B.footIn, B.wind, t);
  const wind = sstep(B.wind, B.slam, t);
  const slam = sat((t - B.slam) / (B.tread - B.slam));
  const away = sstep(B.footOut0, B.footOut1, t);
  let fy = lerp(-260, SPOT.y - 96, hover) - Math.sin(wind * Math.PI * 0.5) * 22;
  fy = lerp(fy, SPOT.y + 8, slam * slam);
  fy = lerp(fy, -320, away * away);
  const hit = t > B.tread ? Math.exp(-(t - B.tread) * 9) : 0;
  const footOn = t > B.footIn && t < B.footOut1;
  // the pizza: whole and lying; flat from the tread; taken up at `take`, whole again at `whole`, raised; set down
  const raised = sstep(B.take, B.up1, t);
  const lowered = sstep(B.down0, B.down1, t);
  const up = raised * (1 - lowered);
  let mode: Pose['pizza']['mode'] = 'whole';
  if (t >= B.tread && t < B.whole) mode = 'flat';
  else if (t >= B.whole && t < B.down1) mode = 'held';
  const py = lerp(SPOT.y, HELD.y, up) + (t > B.up1 && t < B.down0 ? Math.sin((t - B.up1) * w(1.4)) * 2.5 * sstep(B.up1, B.up1 + 0.3, t) * (1 - sstep(B.down0 - 0.3, B.down0, t)) : 0);
  const squash = lerp(0.32, Q_SQUASH, up);
  const scale = lerp(1, 1.15, up);
  const gap = 3 * sstep(B.whole, B.whole + 0.5, t) * (1 - sstep(B.hold1 - 0.2, B.down0 + 0.4, t));
  const glow = sstep(B.whole - 0.1, B.whole + 0.3, t) * (1 - sstep(B.down0, B.down1 + 0.3, t));
  const flatK = t >= B.tread && t < B.whole ? 1 - sstep(B.whole - 0.25, B.whole, t) : 0;
  // the angel: forms low over the pizza, rises with it; its wings open and beat
  const on = sstep(B.gather0 + 0.6, B.gather1, t) * (1 - sstep(B.rain0, B.rain1, t));
  const ay = lerp(SPOT.y - 40, HELD.y, raised) + Math.sin(t * w(1.4)) * 2 * raised;
  const open = sstep(B.wings0, B.wings1, t);
  const flap = Math.sin(t * w(4.2)) * open;
  // the stain: from the tread until the falling leaves cover it
  const stain = t >= B.tread ? 1 - sstep(B.rain1, B.land1, t) : 0;
  // the foot's shadow: over the pizza as it comes down, gone with it; the next one's coming over at the end
  const shadow = t < B.tread ? 1 : t < B.footOut1 ? 1 - away : sstep(B.shadow0, LOOP - 0.3, t);
  return {
    foot: { y: fy, squash: hit, on: footOn },
    pizza: { mode, x: SPOT.x, y: py, squash, scale, gap, glow, flatK },
    angel: { x: HELD.x, y: ay, open, flap, on },
    stain,
    shadow,
  };
}

/** A sprite at (x, y) turned and scaled (sx along it, sy across), drawn with the base transform `m` (the card's). */
function stamp(ctx: Ctx, m: DOMMatrix, img: HTMLCanvasElement, x: number, y: number, ang: number, sx: number, sy: number): void {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const a = c * sx;
  const b = s * sx;
  const cc = -s * sy;
  const d = c * sy;
  ctx.setTransform(m.a * a + m.c * b, m.b * a + m.d * b, m.a * cc + m.c * d, m.b * cc + m.d * d, m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
}

/** Where a leaf sits in the formed figure now (its wing turned by the opening and the flap). */
function formed(L: Leaf, p: Pose, t: number): [number, number, number] {
  const A = p.angel;
  const fl = Math.sin(t * w(2.1) + L.ph) * 1.2;
  switch (L.part) {
    case 'wingL':
    case 'wingR': {
      const side = L.part === 'wingL' ? -1 : 1;
      // folded: swept down behind its back; open: spread; the flap turns it round the shoulder
      const rot = side * (lerp(1.2, 0, A.open) + A.flap * 0.1 + Math.sin(t * w(3.1) - L.wave * 5) * 0.035 * A.open);
      const sq = lerp(0.4, 1, A.open);
      const x0 = L.tx * sq;
      const y0 = L.ty;
      const cx = Math.cos(rot);
      const sn = Math.sin(rot);
      const x = A.x + side * SHOULDER.x + x0 * cx - y0 * sn;
      const y = A.y + SHOULDER.y + x0 * sn + y0 * cx;
      return [x + fl * 0.3, y + fl * 0.6, L.ang + rot];
    }
    case 'head':
      return [A.x + L.tx, A.y + L.ty + fl * 0.2, L.ang];
    case 'robe': {
      const sway = Math.sin(t * w(1.6) + L.ty * 0.05) * (L.ty - SHOULDER.y) * 0.05;
      return [A.x + L.tx + sway, A.y + L.ty + fl * 0.4, L.ang + sway * 0.02];
    }
    case 'tail': {
      // a funnel from the hem (wide) down to the litter (narrow), each leaf going round it
      const v = L.ty;
      const top = A.y + HEM - 6;
      const bot = Math.max(A.y + HEM + 34, SPOT.y + 66);
      const y = lerp(top, bot, v);
      const rad = lerp(64, 14, v);
      const a = L.tx * TAU + t * w(3.5) * (1 + v);
      return [A.x + Math.cos(a) * rad, y + Math.sin(a) * rad * 0.2, -Math.sin(a) * 0.6 + Math.PI / 2 * Math.cos(a)];
    }
    case 'armL':
    case 'armR': {
      // from its shoulder out round the pizza's side (the elbow) and in under its rim (the hand): cradling it
      const side = L.part === 'armL' ? -1 : 1;
      const half = PW * 0.5 * p.pizza.scale;
      const pts: [number, number][] = [
        [A.x + side * (SHOULDER.x + 4), A.y + SHOULDER.y + 6],
        [p.pizza.x + side * (half + 18), p.pizza.y - 8],
        [p.pizza.x + side * (half + 6), p.pizza.y + half * p.pizza.squash + 4],
        [p.pizza.x + side * half * 0.45, p.pizza.y + half * p.pizza.squash + 10],
      ];
      const u = L.tx * 3;
      const i = Math.min(2, Math.floor(u));
      const k = u - i;
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const bulge = Math.sin(k * Math.PI) * 6 * side;
      return [lerp(x0, x1, k) + bulge, lerp(y0, y1, k) + L.ty * 5, Math.atan2(y1 - y0, x1 - x0) + L.ty * 0.4 + fl * 0.05];
    }
    case 'halo': {
      const a = L.tx + t * w(0.7);
      return [A.x + Math.cos(a) * 30, A.y + HEAD.y - HEAD.r - 9 + Math.sin(a) * 7, a + Math.PI / 2];
    }
  }
}

/** Where a leaf is at t: blown in on the gust and whirled round the pizza's place into the figure; held there; let go
 *  and falling, tumbling, to the litter; lying (and, unless it stays on the pizza, sinking into the litter). Its
 *  alpha and how much it's lit through (1 in the figure and the air, 0 lying). */
function leafAt(L: Leaf, p: Pose, t: number): { x: number; y: number; ang: number; s: number; flipK: number; a: number; lit: number } | null {
  const lie = { x: L.lx, y: L.ly, ang: L.ph, s: 0.55, flipK: 1, a: 1, lit: 0 };
  if (t < L.g0) return L.stays ? lie : null;
  const [fx, fy, fa] = formed(L, p, t);
  if (t < L.g1) {
    // whirled in: round the axis over the pizza, closing in on its place in the figure
    const u = (t - L.g0) / (L.g1 - L.g0);
    const e = u * u * (3 - 2 * u);
    const swirl = Math.sin(Math.PI * u) * (60 + L.ph * 8);
    const a = L.ph + u * 9;
    const x = lerp(L.fx, fx, e) + Math.cos(a) * swirl;
    const y = lerp(L.fy, fy, e) + Math.sin(a) * swirl * 0.35 - Math.sin(Math.PI * u) * 40;
    return { x, y, ang: lerp(L.ph * 3, fa, e) + (1 - e) * u * 12, s: lerp(0.6, 1, e), flipK: lerp(Math.cos(u * 14 + L.ph), 1, e * e), a: 1, lit: L.stays ? e : 1 };
  }
  if (t < L.d0) return { x: fx, y: fy, ang: fa, s: 1, flipK: 0.88 + 0.12 * Math.sin(t * w(2.6) + L.ph), a: 1, lit: 1 };
  const fall = 0.95 + (L.ph / TAU) * 0.3;
  const u = (t - L.d0) / fall;
  if (u < 1) {
    // falling: drifting down, swinging side to side, turning over
    const e = u * u * 0.4 + u * 0.6;
    const sway = Math.sin(u * 7 + L.ph) * 34 * (1 - u);
    // (one that won't stay sinks into the litter on the same fade as those already lying, so none pops on landing)
    const fa2 = L.stays ? 1 : 1 - sstep(B.land1 - 0.2, LOOP - 0.05, t);
    return { x: lerp(fx, L.lx, e) + sway, y: lerp(fy, L.ly, e), ang: fa + u * 5 + Math.sin(u * 7 + L.ph) * 0.8, s: lerp(1, 0.55, u), flipK: Math.cos(u * 9 + L.ph), a: fa2, lit: 1 - u };
  }
  if (L.stays) return lie;
  const a = 1 - sstep(B.land1 - 0.2, LOOP - 0.05, t);
  return a > 0.01 ? { ...lie, a } : null;
}

/** The foot: Clara's coming down out of the trees on the pizza, a squash as she treads, gone up again. */
function footAt(ctx: Ctx, P: Parts, p: Pose): void {
  if (!p.foot.on || p.foot.y < -10) return;
  const sq = p.foot.squash;
  drawLitFoot(ctx, P.foot, { tilt: 0, lift: 0, sx: 1 + sq * 0.07, sy: 1 - sq * 0.07 }, SPOT.x + 4, p.foot.y, FOOT_W);
}

/** The pizza: lying whole (cut in four), flattened, or carried up (its quarters parted, lit and glowing). */
function pizzaAt(ctx: Ctx, P: Parts, p: Pose, t: number): void {
  const z = p.pizza;
  if (z.flatK > 0.001) {
    ctx.save();
    ctx.globalAlpha = z.flatK;
    groundShadow(ctx, z.x + 4, z.y + 8, PW * 0.78, PW * 0.1, 0.4, '#1a0804');
    const f = P.flat;
    ctx.drawImage(f, z.x - f.width / 2, z.y - f.height / 2 + 2);
    ctx.restore();
    if (z.flatK > 0.999) return;
  }
  const alpha = z.mode === 'flat' ? 1 - z.flatK : 1;
  if (alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  // the light behind it as it's lifted (the brightest thing in the wood): a ring round its rim, its underside dark
  if (z.glow > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, z.x, z.y - 6, 200, '#ffb850', 0.42 * z.glow);
    ctx.restore();
  }
  const sc = z.scale;
  const ky = z.squash / Q_SQUASH;
  // its shadow on the litter while it's lying; held, the dark of its underside between the slices
  if (z.y > SPOT.y - 20) groundShadow(ctx, z.x + 6, SPOT.y + 10, PW * 0.5, PW * 0.08, 0.45, '#1a0804');
  if (z.gap > 0.2) {
    ctx.fillStyle = rgba('#b8682a', 0.9);
    ctx.beginPath();
    ctx.ellipse(z.x, z.y + PW * 0.03 * sc, PW * 0.47 * sc, PW * 0.47 * z.squash * sc, 0, 0, TAU);
    ctx.fill();
  }
  for (let q = 0; q < 4; q++) {
    const a = (q / 4) * TAU + TAU / 8;
    const ox = Math.cos(a) * z.gap;
    const oy = Math.sin(a) * z.gap * ky;
    ctx.drawImage(P.quarters[q], z.x - (QW / 2) * sc + ox, z.y - QCY * ky * sc + oy, QW * sc, QH * ky * sc);
  }
  // the cheese's sheen in the light from the upper left
  if (z.glow > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    glowFast(ctx, z.x - PW * 0.15 * sc, z.y - PW * 0.08 * sc, PW * 0.36 * sc, '#ffffff', 0.28 * z.glow);
    ctx.restore();
  }
  // each slice lit: a warm glint on its crust as it turns in the light, and a rim of light from the sun behind
  if (z.glow > 0.01) {
    ctx.globalCompositeOperation = 'lighter';
    for (let q = 0; q < 4; q++) {
      const a = (q / 4) * TAU + TAU / 8;
      const gx = z.x + Math.cos(a) * (PW * 0.3 * sc + z.gap);
      const gy = z.y + Math.sin(a) * (PW * 0.3 * sc + z.gap) * z.squash;
      const tw = 0.5 + 0.5 * Math.sin(t * w(2.2) + q * 1.7);
      glowFast(ctx, gx, gy, 30, '#ffe8a0', 0.22 * z.glow * (0.5 + tw));
    }
    ctx.strokeStyle = rgba('#fff4c8', 0.85 * z.glow);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(z.x, z.y - 2, PW * 0.48 * sc + z.gap, PW * 0.48 * z.squash * sc + z.gap * 0.5, 0, Math.PI * 0.95, Math.PI * 1.85);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffd070', 0.35 * z.glow);
    ctx.lineWidth = 7;
    ctx.stroke();
  }
  ctx.restore();
}

/** The flash as it comes whole again: a ring of light and a burst of gold motes. */
function wholeFlash(ctx: Ctx, p: Pose, t: number): void {
  const k = (t - B.whole + 0.1) / 0.7;
  if (k <= 0 || k >= 1) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, p.pizza.x, p.pizza.y, 90 + k * 60, '#fff0c0', 0.7 * (1 - k) * (1 - k));
  ctx.strokeStyle = rgba('#ffe8a0', 0.8 * (1 - k));
  ctx.lineWidth = 3 * (1 - k) + 0.5;
  ctx.beginPath();
  ctx.ellipse(p.pizza.x, p.pizza.y, 70 + k * 110, (70 + k * 110) * 0.35, 0, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.2;
    const d = 40 + k * (70 + (i % 3) * 20);
    const s = 3 * (1 - k);
    ctx.fillStyle = rgba('#fff4c8', 0.9 * (1 - k));
    ctx.fillRect(p.pizza.x + Math.cos(a) * d - s, p.pizza.y + Math.sin(a) * d * 0.45 - 0.6, s * 2, 1.2);
  }
  ctx.restore();
}

/** The gust: streaks of moving air and loose leaves blown through from the left. */
function gustAt(ctx: Ctx, m: DOMMatrix, P: Parts, t: number): void {
  const k = (t - B.gust0) / (B.gust1 - B.gust0);
  if (k > 0 && k < 1) {
    const env = Math.sin(Math.PI * k);
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const y = 110 + i * 26 + Math.sin(i * 2.3) * 12;
      const x = -80 + ((k * 1.5 + i * 0.13) % 1.2) * (W + 160);
      const len = 60 + (i % 3) * 30;
      ctx.strokeStyle = rgba('#ffe8c0', 0.22 * env);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - len, y + 6);
      ctx.quadraticCurveTo(x - len * 0.4, y - 4, x, y + Math.sin(i + k * 6) * 4);
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const [i, L] of LOOSE.entries()) {
    const u = (t - L.t0) / L.dur;
    if (u <= 0 || u >= 1) continue;
    const x = lerp(-30, W + 30, u);
    const y = L.y + Math.sin(u * 6 + L.ph) * L.amp * 0.4 + u * 30;
    stamp(ctx, m, P.gold[L.img], x, y, u * 9 + L.ph, L.s, L.s * Math.cos(u * 11 + i));
  }
  ctx.setTransform(m);
}

/** The whirlwind's wind round its skirt: a few arcs of moving air turning with it. */
function whirl(ctx: Ctx, p: Pose, t: number): void {
  const on = Math.max(p.angel.on, sstep(B.gather0, B.gather0 + 0.5, t) * (1 - sstep(B.gather1, B.wings1, t)) * 1.6);
  if (on < 0.01) return;
  const A = p.angel;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const v = (i + 0.5) / 4;
    const y = lerp(A.y + HEM - 4, Math.max(A.y + HEM + 34, SPOT.y + 66), v);
    const rad = lerp(70, 18, v);
    const a0 = t * w(3.5) * (1 + v) + i * 1.9;
    ctx.strokeStyle = rgba('#ffe0a0', 0.3 * on);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(A.x, y, rad, rad * 0.2, 0, a0, a0 + 1.6);
    ctx.stroke();
  }
  ctx.restore();
}

/** The angel's leaves: lying ones and the figure behind the pizza (its wings, robe, head, whirl), or its hands'
 *  sleeves and its halo over it. */
function leavesAt(ctx: Ctx, m: DOMMatrix, P: Parts, p: Pose, t: number, pass: 'haloBack' | 'behind' | 'front' | 'down'): void {
  for (const L of LEAVES) {
    const down = t >= L.d0 || (t < L.g0 && L.stays);
    const haloBack = L.part === 'halo' && Math.sin(L.tx + t * w(0.7)) < 0;
    const which = down ? 'down' : haloBack ? 'haloBack' : ((L.part === 'armL' || L.part === 'armR') && L.tx > 0.45) || L.part === 'halo' ? 'front' : 'behind';
    if (which !== pass) continue;
    const s = leafAt(L, p, t);
    if (!s) continue;
    const img = s.lit > 0.5 ? (L.tone === 1 ? P.goldShade : L.tone === 2 ? P.goldBright : P.gold)[L.img] : P.brown[L.img % P.brown.length];
    ctx.globalAlpha = s.a;
    stamp(ctx, m, img, s.x, s.y, s.ang, L.sx * s.s, L.sy * s.s * (0.25 + 0.75 * Math.abs(s.flipK)));
  }
  ctx.globalAlpha = 1;
  ctx.setTransform(m);
}

/** The glow of the formed angel: warm light behind its body and along its wings, and the pool it throws on the
 *  litter. */
function angelGlow(ctx: Ctx, p: Pose): void {
  const on = p.angel.on;
  if (on < 0.01) return;
  const A = p.angel;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, A.x, A.y - 40, 160, '#ff9a3a', 0.3 * on);
  for (const side of [-1, 1]) glowFast(ctx, A.x + side * 120 * A.open, A.y - 90, 100, '#ffb850', 0.16 * on * A.open);
  glowFast(ctx, A.x, A.y + HEAD.y, 46, '#fff0b8', 0.35 * on);
  glowFast(ctx, SPOT.x, SPOT.y + 50, 130, '#ffa040', 0.1 * on);
  ctx.restore();
}

/** Its face over the leaves of its head: two closed eyes and a small smile, as the game draws a face (ink lines),
 *  and its halo's glow. */
function face(ctx: Ctx, p: Pose): void {
  if (p.angel.on < 0.3) return;
  const A = p.angel;
  const x = A.x + HEAD.x;
  const y = A.y + HEAD.y + 4;
  ctx.save();
  ctx.globalAlpha = sat((p.angel.on - 0.3) / 0.5);
  // its head round: lit from the sun behind on the upper left, its own shade on the lower right
  const hg = ctx.createRadialGradient(x - HEAD.r * 0.4, y - HEAD.r * 0.5, 2, x, y - 4, HEAD.r * 1.05);
  hg.addColorStop(0, rgba('#fff4c8', 0.35));
  hg.addColorStop(0.55, rgba('#fff4c8', 0));
  hg.addColorStop(0.8, rgba('#7a2a08', 0.18));
  hg.addColorStop(1, rgba('#7a2a08', 0));
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(x, y - 4, HEAD.r * 1.05, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#6a2a08';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + side * 8, y - 3, 5, Math.PI * 0.12, Math.PI * 0.88);
    ctx.stroke();
    // its lashes
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + side * 12.5, y - 1);
    ctx.lineTo(x + side * 14.5, y - 3);
    ctx.stroke();
    ctx.lineWidth = 2;
  }
  ctx.beginPath();
  ctx.arc(x, y + 5, 4.2, Math.PI * 0.18, Math.PI * 0.82);
  ctx.stroke();
  ctx.fillStyle = rgba('#ff7a50', 0.5);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + side * 13, y + 4, 3.6, 2.4, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = rgba('#fffbe8', 0.7);
  ctx.beginPath();
  ctx.ellipse(x - 9, y - 11, 4, 2.2, -0.5, 0, TAU);
  ctx.fill();
  // the halo's ring of light under its leaves
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffe8a0', 0.5);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(A.x, A.y + HEAD.y - HEAD.r - 9, 30, 7, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** While it holds the pizza up, a leaf now and then lets go of a wingtip and drifts down to the litter. */
const SHED = (() => {
  const r = rng(515);
  return Array.from({ length: 9 }, (_, i) => ({ t0: B.up1 - 0.4 + i * 0.17 + r() * 0.1, side: i % 2 ? 1 : -1, img: Math.floor(r() * 8), ph: r() * TAU, lx: SPOT.x + (r() - 0.5) * 380, ly: SPOT.y + 10 + r() * 50 }));
})();
function shed(ctx: Ctx, m: DOMMatrix, P: Parts, p: Pose, t: number): void {
  const A = p.angel;
  for (const L of SHED) {
    const u = (t - L.t0) / 1.6;
    if (u <= 0 || u >= 1) continue;
    const x0 = A.x + L.side * (SHOULDER.x + 190 * A.open);
    const y0 = A.y + SHOULDER.y - 20;
    const x = lerp(x0, L.lx, u) + Math.sin(u * 8 + L.ph) * 16 * (1 - u);
    const y = lerp(y0, L.ly, u * u * 0.5 + u * 0.5);
    ctx.globalAlpha = Math.min(1, (1 - u) * 4);
    stamp(ctx, m, (u < 0.6 ? P.gold : P.brown)[L.img], x, y, u * 6 + L.ph, 0.7, 0.7 * Math.cos(u * 10 + L.ph));
  }
  ctx.globalAlpha = 1;
  ctx.setTransform(m);
}

/** The light along each wing's leading edge (its bone, lit from the sun behind): a soft warm line breathing. */
function wingLight(ctx: Ctx, p: Pose, t: number): void {
  const A = p.angel;
  if (A.on < 0.05 || A.open < 0.05) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const side of [-1, 1]) {
    const rot = side * (lerp(1.2, 0, A.open) + A.flap * 0.1);
    const cx = Math.cos(rot);
    const sn = Math.sin(rot);
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) {
      const [ex, ey] = edgeAt(i / 16);
      const x0 = ex * lerp(0.4, 1, A.open) * side;
      const y0 = ey - 4;
      ctx.lineTo(A.x + side * SHOULDER.x + x0 * cx - y0 * sn, A.y + SHOULDER.y + x0 * sn + y0 * cx);
    }
    const breathe = 0.75 + 0.25 * Math.sin(t * w(1.4));
    ctx.strokeStyle = rgba('#ffc860', 0.22 * A.on * breathe);
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = rgba('#fff4d0', 0.35 * A.on * breathe);
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}

/** Motes turning in the shaft over the pizza's place. */
function motes(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 22; i++) {
    const u = (hash(i, 1) + t / LOOP) % 1;
    const x = lerp(SUN.x + 40, SPOT.x + 60, hash(i, 2)) + Math.sin(t * w(0.8) + i) * 10;
    const y = lerp(SUN.y + 60, SPOT.y, (hash(i, 3) + u * 0.3) % 1);
    const a = 0.5 * Math.sin(Math.PI * u);
    ctx.fillStyle = rgba('#fff0c8', a);
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.restore();
}

/** Beech leaves coming down from the canopy all through the loop (the wood's own fall, whatever the pizza's doing):
 *  each lets go above the frame, tumbles and swings down through the light, and settles into the litter where it
 *  lands, one fall a loop; kept clear of the two near trunks (they'd be in front of them, too small for it), and
 *  behind whatever the loop brings in (the foot, the angel, the pizza): the ones that come down behind the pizza's
 *  place settle in the litter beyond it. */
const FALL = [
  { x: 72, land: 300, s: 0.5, ph: 0.05, sw: 2, amp: 12 },
  { x: 252, land: 236, s: 0.5, ph: 0.62, sw: 1, amp: 16 },
  { x: 318, land: 244, s: 0.55, ph: 0.3, sw: 2, amp: 26 },
  { x: 390, land: 300, s: 0.55, ph: 0.85, sw: 1, amp: 26 },
  { x: 452, land: 380, s: 0.78, ph: 0.45, sw: 2, amp: 26 },
  { x: 520, land: 330, s: 0.6, ph: 0.15, sw: 1, amp: 26 },
  { x: 270, land: 228, s: 0.45, ph: 0.75, sw: 1, amp: 22 },
];
function falling(ctx: Ctx, P: Parts, t: number): void {
  const m = ctx.getTransform();
  const p = t / LOOP;
  FALL.forEach((L, i) => {
    const u = (p + L.ph) % 1;
    // (a little slower at the start, as it lets go; then drifting down at its own pace)
    const v = u * u * 0.25 + u * 0.75;
    const y = lerp(-20, L.land, v);
    // its swing: whole cycles a fall, wide where it falls freely, settling as it lands
    const swing = Math.sin(TAU * (L.sw + 1) * u + i);
    const x = L.x + swing * L.amp * (1 - 0.6 * u);
    const ang = swing * 0.9 + i;
    const flip = Math.cos(TAU * (L.sw + 2) * u + i * 1.7);
    const a = sat(u / 0.08) * (1 - sstep(0.9, 1, u));
    if (a < 0.01) return;
    // (lit gold where the sun comes through it, browner where it turns its face away: it changes face edge on, as
    // it turns over)
    const img = (flip > 0 ? P.gold : P.brown)[i % P.brown.length];
    ctx.globalAlpha = a;
    stamp(ctx, m, img, x, y, ang, L.s * 1.5, L.s * 1.5 * (0.2 + 0.8 * Math.abs(flip)));
  });
  ctx.globalAlpha = 1;
  ctx.setTransform(m);
}

/** The light in the main shaft (0…1) at (x, y): the dust turning in it shows only there. */
function inShaft(x: number, y: number): number {
  const u = sat((y - SUN.y) / (SPOT.y + 10 - SUN.y));
  const l = lerp(SUN.x - 30, SPOT.x - 120, u);
  const r = lerp(SUN.x + 30, SPOT.x + 90, u);
  return sat(Math.min(x - l, r - x) / 24) * (1 - 0.6 * u);
}
const shaftMotes = ambientMotes({ box: { x: 20, y: 40, w: 400, h: 260 }, n: 90, down: true, cross: 2, size: [0.7, 1.7], col: '#fff0c8', a: 0.85, lit: inShaft });

function scene(ctx: Ctx, t: number): void {
  const P = partsAt();
  const p = poseAt(t);
  const m = ctx.getTransform();
  motes(ctx, t);
  // the foot's shadow on the litter (soft, cast towards us)
  const footShadow = () => {
    if (p.shadow < 0.01) return;
    // (the next foot's comes in over the litter from the upper right and settles over the pizza)
    const slide = t > B.footOut1 ? 1 - sstep(B.shadow0, LOOP - 0.3, t) : 0;
    ctx.save();
    ctx.globalAlpha = p.shadow;
    groundShadow(ctx, SPOT.x + 8 + slide * 140, SPOT.y + 6 - slide * 14, PW * 0.85, PW * 0.2, 0.62, '#1a0804');
    groundShadow(ctx, SPOT.x + 8 + slide * 140, SPOT.y + 6 - slide * 14, PW * 0.5, PW * 0.11, 0.4, '#0a0402');
    ctx.restore();
  };
  const lying = t < B.tread || t > B.down1;
  if (!lying) footShadow();
  if (p.stain > 0.01 && p.pizza.mode !== 'flat') {
    ctx.save();
    ctx.globalAlpha = p.stain * 0.9;
    ctx.drawImage(P.stain, SPOT.x - P.stain.width / 2, SPOT.y - P.stain.height / 2 + 2);
    ctx.restore();
  }
  angelGlow(ctx, p);
  whirl(ctx, p, t);
  leavesAt(ctx, m, P, p, t, 'haloBack');
  leavesAt(ctx, m, P, p, t, 'behind');
  wingLight(ctx, p, t);
  face(ctx, p);
  pizzaAt(ctx, P, p, t);
  leavesAt(ctx, m, P, p, t, 'front');
  if (lying) footShadow();
  leavesAt(ctx, m, P, p, t, 'down');
  shed(ctx, m, P, p, t);
  wholeFlash(ctx, p, t);
  footAt(ctx, P, p);
  gustAt(ctx, m, P, t);
}

/** The still: the angel holding the pizza up whole, the stain where it was trodden below. */
const STILL_T = 5.6;

export const ANGEL_CARD: CardSceneSpec = {
  id: 'angel',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 282, y: 180, r: 100 },
  // (the list row: the angel's wings and the pizza it holds up)
  row: { x: 60, y: 70, w: 444, h: 236 },
  // (raised from 4.5: the foot, the pizza's quarters, its flattened self and its stain, the leaves, painted when it
  // goes live)
  budget: 4.75 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'wood', depth: 0.85, box: { x: 0, y: 0, w: W, h: HZ + 40 }, draw: (ctx, r) => wood(ctx, r) },
    { id: 'litter', depth: 0.85, box: { x: 0, y: HZ - 2, w: W, h: H - HZ + 2 }, draw: (ctx, r) => litter(ctx, r) },
    { id: 'shafts', depth: 0.85, box: { x: 0, y: 0, w: W, h: H }, draw: (ctx, r) => shafts(ctx, r) },
    { id: 'mid', depth: 0.85, box: { x: 0, y: -20, w: W, h: H + 20 }, draw: (ctx, r) => midWood(ctx, r) },
    { id: 'trunk', depth: 0.5, box: { x: 50, y: -20, w: 192, h: 420 }, draw: (ctx, r) => nearTrunk(ctx, r, 1) },
    { id: 'edge', depth: 0.25, box: { x: -40, y: -20, w: 192, h: H + 20 }, draw: (ctx, r) => nearTrunk(ctx, r, 0) },
    { id: 'near', depth: 0.15, box: { x: 0, y: 470, w: W, h: 130 }, draw: (ctx, r) => nearLeaves(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.4, motion: 'sprite', box: { x: 0, y: 40, w: W, h: 330 }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#ffd8a0', 0.05, { warm: '#ffb060', cool: '#4a5a8a', a: 0.14 }),
  shade: cardVignette({ frame: 'full' }, 0.4, '#140804', 0.5),
};

registerCardScene(ANGEL_CARD, (k) => {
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
      // the wood going on all the time: dust turning in the sun's shaft, leaves coming down
      shaftMotes.draw?.(ctx, t / LOOP, 0);
      falling(ctx, partsAt(), t);
      scene(ctx, t);
      ctx.restore();
    },
  };
});
