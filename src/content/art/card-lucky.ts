// Lucky Pepperoni's card (Epic: a window, always moving): the wishing well (the Epic gate, LU1). A bluebell wood at
// dusk: the last peach light low between the trunks, violet shade up in the canopy, the ground a haze of bluebells
// running back into the trees, moss and ferns near us and a worn path winding up to an old stone well, mossy, under a
// shingled roof on two posts with its windlass and bucket. Baby Toes stands at its rim, curls and flicks a pepperoni
// up off his toes like a coin: it flips over and over and drops in, plink; the water rings and glows, and a golden foot
// rises out of it in ripples and fireflies, hangs there turning gently while Baby hops, and sinks back; the water
// darkens for the next wish. Fireflies drift through the wood all the while.
//
// Far to near: the sky, the trees, the bluebells, the ground, the path, the well's back and its water: painted once.
// Live: the well's front (over the golden foot as it rises out of the shaft), the coin, the glow, the ripples, the
// golden foot, Baby Toes, the fireflies.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, haze, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { drift, lay } from '../../art/scene/paint';
import { skyFill } from '../../art/scene/sky';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('lucky');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (x: number) => x * x * (3 - 2 * x);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The well: its rim's ellipse, its wall down to the ground, the water down in it. */
const WELL = { x: 250, y: 178, rx: 80, ry: 22, base: 250 };
const WATER = { y: 190, rx: 64, ry: 14 };
/** Its roof: two posts and a gable over it, the windlass across. */
const ROOF = { post: 74, top: 44, peak: 2, eave: 112, crank: 56 };
/** Baby Toes at its rim; the golden foot that rises. */
const BABY = { id: 'baby', x: 400, y: 268, w: 84 };
const GOLD = { id: 'patty', w: 70 };
/** Where the golden foot's sole is: hidden down the shaft, then risen clear of the rim. */
const GOLD_LOW = WELL.y + 40;
const GOLD_HIGH = WELL.y - 34;

/** The beats: the flick, the plink, the glow, the rise, the hover, the sink. */
const FLICK = 0.6;
const PLINK = 1.35;
const RISE0 = 1.75;
const RISE1 = 2.75;
const SINK0 = 4.2;
const SINK1 = 5.15;
const STILL_T = 3.3;

// ——— the world ———

function sky(ctx: Ctx): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: 190 }, [
    [0, '#1e1c48'],
    [0.4, '#4a3a7a'],
    [0.75, '#b0708a'],
    [1, '#f4b088'],
  ]);
}

/** A trunk: a tapered column of bark, lit on its left by the low sun, mossy at its foot. */
function trunk(ctx: Ctx, x: number, base: number, wd: number, depth: number, lean: number): void {
  const top = -20;
  const fog = (c: string) => mix(c, '#9a7aa8', depth);
  const path = (p: Ctx) => {
    p.moveTo(x - wd * 0.62, base);
    p.quadraticCurveTo(x - wd * 0.48, base - 14, x - wd * 0.45 + lean * 0.5, (base + top) / 2);
    p.lineTo(x - wd * 0.4 + lean, top);
    p.lineTo(x + wd * 0.4 + lean, top);
    p.lineTo(x + wd * 0.45 + lean * 0.5, (base + top) / 2);
    p.quadraticCurveTo(x + wd * 0.48, base - 14, x + wd * 0.64, base);
    p.closePath();
  };
  if (depth > 0.45) {
    ctx.fillStyle = fog('#3a2c44');
    ctx.beginPath();
    path(ctx);
    ctx.fill();
    return;
  }
  solid(ctx, path, { x: x - wd * 0.7, y: top, w: wd * 1.4 + Math.abs(lean), h: base - top }, 'wood', fog('#4a3a3a'), { line: 0.8, ink: fog('#1a1020'), formSize: wd });
  // the low sun on its left edge
  ctx.save();
  ctx.beginPath();
  path(ctx);
  ctx.clip();
  const g = ctx.createLinearGradient(x - wd * 0.5, 0, x + wd * 0.1, 0);
  g.addColorStop(0, rgba('#ffb080', 0.4 * (1 - depth)));
  g.addColorStop(1, rgba('#ffb080', 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - wd, top, wd * 2 + Math.abs(lean), base - top);
  // moss at its foot
  const m = ctx.createLinearGradient(0, base - wd * 1.2, 0, base);
  m.addColorStop(0, rgba('#5a8a3a', 0));
  m.addColorStop(1, rgba(fog('#4a7a30'), 0.85));
  ctx.fillStyle = m;
  ctx.fillRect(x - wd, base - wd * 1.2, wd * 2, wd * 1.2);
  ctx.restore();
}

function wood(ctx: Ctx, r: R): void {
  // the far trees, misty, and the canopy over them
  for (let i = 0; i < 16; i++) {
    const x = 20 + i * 36 + (r() - 0.5) * 20;
    trunk(ctx, x, 150 + r() * 6, 5 + r() * 4, 0.75 + r() * 0.15, (r() - 0.5) * 6);
  }
  haze(ctx, 100, 170, '#e0a0a0', 0.35, 0.7);
  for (let i = 0; i < 9; i++) {
    const x = 30 + i * 64 + (r() - 0.5) * 30;
    if (x > 170 && x < 330) continue;
    trunk(ctx, x, 164 + r() * 6, 11 + r() * 6, 0.5 + r() * 0.1, (r() - 0.5) * 10);
  }
  // the canopy: dark leafy masses along the top
  for (let i = 0; i < 40; i++) {
    const x = r() * W;
    const y = -10 + r() * 40;
    const rr = 26 + r() * 34;
    ctx.fillStyle = mix('#1a1838', '#3a2a5a', r());
    ctx.beginPath();
    ctx.ellipse(x, y, rr, rr * 0.7, 0, 0, TAU);
    ctx.fill();
  }
  // a few leaves lit at the canopy's lower edge
  for (let i = 0; i < 70; i++) {
    const x = r() * W;
    const y = 20 + r() * 26;
    ctx.fillStyle = rgba(mix('#6a5a8a', '#c08a8a', r()), 0.6);
    ctx.beginPath();
    ctx.ellipse(x, y, 3 + r() * 3, 1.6 + r(), r() * 3, 0, TAU);
    ctx.fill();
  }
}

/** The ground: bluebells in a haze back into the trees, thicker and nearer down the picture, moss and ferns at the front. */
function ground(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 150, 0, H);
  g.addColorStop(0, '#5a5a9a');
  g.addColorStop(0.25, '#4a4a8a');
  g.addColorStop(0.6, '#3a5a4a');
  g.addColorStop(1, '#2a4a2a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 156);
  ctx.quadraticCurveTo(180, 148, 300, 154);
  ctx.quadraticCurveTo(440, 160, W, 150);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  lay(ctx, drift('#8a8ad0', '#1a2a20', 12, 7, 280, 75), { x: 0, y: 150, w: W, h: 150 }, 0.35, 'soft-light');
  // the bluebell haze: dabs, smaller and paler the further back
  for (let i = 0; i < 850; i++) {
    const t = r() ** 1.6;
    const y = 156 + t * 144;
    const x = r() * W;
    const s = 0.8 + t * 2.6;
    ctx.fillStyle = rgba(mix('#9a9ae0', '#5a4ac8', t + (r() - 0.5) * 0.3), 0.5 + t * 0.2);
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.6, 0, 0, TAU);
    ctx.fill();
  }
}

/** The path: worn earth and a few flat stones, winding up from us to the well's foot. */
function path(ctx: Ctx, r: R): void {
  const pts: [number, number, number][] = [
    [340, 310, 84],
    [324, 286, 66],
    [300, 266, 50],
    [280, 252, 36],
  ];
  ctx.fillStyle = '#6a5038';
  ctx.beginPath();
  ctx.moveTo(pts[0][0] - pts[0][2], pts[0][1]);
  for (const [x, y, wd] of pts) ctx.lineTo(x - wd, y);
  for (const [x, y, wd] of [...pts].reverse()) ctx.lineTo(x + wd, y);
  ctx.closePath();
  ctx.fill();
  const g = ctx.createLinearGradient(0, 250, 0, H);
  g.addColorStop(0, rgba('#9a7a5a', 0.5));
  g.addColorStop(1, rgba('#3a2a1a', 0.3));
  ctx.fillStyle = g;
  ctx.fill();
  // stepping stones
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const x = lerp(328, 282, t) + (r() - 0.5) * 16;
    const y = lerp(294, 254, t);
    const s = lerp(18, 8, t);
    solid(ctx, (p) => p.ellipse(x, y, s, s * 0.42, (r() - 0.5) * 0.3, 0, TAU), { x: x - s, y: y - s * 0.5, w: s * 2, h: s }, 'stone', '#8a8a92', { line: 0.6, ink: '#2a2a30', formSize: s });
  }
}

/** Ferns and moss clumps at the front corners, bluebells standing up in them, so the near ground isn't bare. */
function front(ctx: Ctx, r: R): void {
  const fern = (x: number, y: number, len: number, ang: number) => {
    ctx.strokeStyle = '#3a6a2a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;
    const mx = x + Math.cos(ang) * len * 0.5;
    const my = y + Math.sin(ang) * len * 0.5 - len * 0.2;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();
    for (let i = 1; i < 12; i++) {
      const t = i / 12;
      const px = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * mx + t * t * ex;
      const py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * my + t * t * ey;
      const l = len * 0.2 * (1 - t * 0.7);
      for (const sd of [-1, 1]) {
        ctx.fillStyle = mix('#4a8a34', '#7ab04a', hash(i + x));
        ctx.beginPath();
        ctx.ellipse(px + Math.cos(ang + sd * 1.3) * l * 0.5, py + Math.sin(ang + sd * 1.3) * l * 0.5, l * 0.55, l * 0.16, ang + sd * 1.3, 0, TAU);
        ctx.fill();
      }
    }
  };
  for (const [x, y, s] of [[30, 300, 1], [110, 304, 0.8], [520, 302, 0.9], [470, 306, 0.7]] as const) {
    for (let i = 0; i < 5; i++) fern(x + (r() - 0.5) * 20, y, 60 * s * (0.7 + r() * 0.4), -Math.PI / 2 + (i - 2) * 0.45 + (r() - 0.5) * 0.2);
  }
  // near bluebells: stems arching, bells hanging along them
  for (let i = 0; i < 26; i++) {
    const x = r() < 0.5 ? r() * 200 : 440 + r() * 120;
    const y = 270 + r() * 30;
    const h = 22 + r() * 18;
    ctx.strokeStyle = '#3a6a2a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x, y - h, x + h * 0.4, y - h * 0.9);
    ctx.stroke();
    for (let j = 0; j < 4; j++) {
      const t = 0.55 + j * 0.13;
      const bx = x + h * 0.4 * t * t;
      const by = y - h * (0.6 + t * 0.35) + j * 2;
      ctx.fillStyle = mix('#6a5ad8', '#4a3aa8', j / 4);
      ctx.beginPath();
      ctx.ellipse(bx + 1.5, by + 4, 2.6, 3.4, 0.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#c0b8ff', 0.6);
      ctx.beginPath();
      ctx.ellipse(bx + 0.8, by + 2.8, 0.8, 1.4, 0.2, 0, TAU);
      ctx.fill();
    }
  }
}

/** A stone course of the well's round wall between two angles (0 at its front), rows of mossy rounded stones. */
function stones(ctx: Ctx, front: boolean): void {
  const rows = 5;
  const y0 = WELL.y;
  const y1 = WELL.base;
  for (let row = 0; row < rows; row++) {
    const ya = lerp(y0, y1, row / rows);
    const yb = lerp(y0, y1, (row + 1) / rows);
    const n = 9;
    const off = (row % 2) * 0.5;
    for (let i = 0; i < n; i++) {
      // round the front half: angles from -90° to 90° across the front
      const a0 = -Math.PI / 2 + ((i + off) / n) * Math.PI;
      const a1 = -Math.PI / 2 + ((i + off + 0.94) / n) * Math.PI;
      if (a1 > Math.PI / 2 + 0.01) continue;
      const x0 = WELL.x + Math.sin(a0) * WELL.rx;
      const x1 = WELL.x + Math.sin(a1) * WELL.rx;
      const sag = (a: number) => Math.cos(a) * WELL.ry;
      const p = (c: Ctx) => {
        c.moveTo(x0, ya + sag(a0) + 1);
        c.quadraticCurveTo((x0 + x1) / 2, ya + sag((a0 + a1) / 2) + 1, x1, ya + sag(a1) + 1);
        c.lineTo(x1, yb + sag(a1) - 1);
        c.quadraticCurveTo((x0 + x1) / 2, yb + sag((a0 + a1) / 2) - 1, x0, yb + sag(a0) - 1);
        c.closePath();
      };
      const tone = mix('#8a8a84', '#6a7068', hash(row * 13 + i));
      // darker round the sides (the wall turning away), lit on the left
      const side = Math.abs(Math.sin((a0 + a1) / 2));
      const lit = Math.sin((a0 + a1) / 2) < 0 ? 0.1 : -0.15;
      solid(ctx, p, { x: Math.min(x0, x1), y: ya, w: Math.abs(x1 - x0), h: yb - ya + WELL.ry }, 'stone', mix(tone, side > 0.7 ? '#3a3a48' : tone, side * 0.6 - lit), { line: 0.7, ink: '#2a2a26', formSize: 12 });
      if (hash(row * 7 + i + 3) > 0.55 || row === 0) {
        ctx.fillStyle = rgba('#5a8a34', 0.75);
        ctx.beginPath();
        ctx.ellipse((x0 + x1) / 2, ya + sag((a0 + a1) / 2) + 3, Math.abs(x1 - x0) * 0.4, 3, 0, 0, TAU);
        ctx.fill();
      }
    }
  }
  if (!front) return;
  // the rim's coping round the front, mossy
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#7a7a72';
  ctx.beginPath();
  ctx.ellipse(WELL.x, WELL.y, WELL.rx, WELL.ry, 0, 0, Math.PI);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#a8a89a';
  ctx.beginPath();
  ctx.ellipse(WELL.x, WELL.y - 3, WELL.rx - 1, WELL.ry - 1, 0, Math.PI * 0.05, Math.PI * 0.95);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = rgba('#5a8a30', 0.8);
  ctx.beginPath();
  ctx.ellipse(WELL.x, WELL.y - 2, WELL.rx, WELL.ry, 0, Math.PI * 0.15, Math.PI * 0.55);
  ctx.stroke();
  // a shadow on the ground round its foot (the low sun on the left)
}

/** The well's back: its inner wall, the water, the far half of its rim, its posts and roof and windlass. */
function wellBack(ctx: Ctx): void {
  const { x, y, rx, ry } = WELL;
  // its shadow on the ground, thrown right
  ctx.fillStyle = rgba('#14102a', 0.4);
  ctx.beginPath();
  ctx.ellipse(x + 40, WELL.base + 2, rx * 1.3, 14, 0, 0, TAU);
  ctx.fill();
  // the posts
  for (const sd of [-1, 1]) {
    const px = x + sd * ROOF.post;
    solid(ctx, (p) => p.rect(px - 5, ROOF.top - 4, 10, y - ROOF.top + 8), { x: px - 5, y: ROOF.top, w: 10, h: y - ROOF.top }, 'wood', '#6a4a30', { line: 0.8, ink: '#1a1008', formSize: 10 });
  }
  // the windlass across, its rope coiled, the crank on the right
  solid(ctx, (p) => p.rect(x - ROOF.post, ROOF.crank - 5, ROOF.post * 2, 10), { x: x - ROOF.post, y: ROOF.crank - 5, w: ROOF.post * 2, h: 10 }, 'wood', '#7a5434', { line: 0.8, ink: '#1a1008', formSize: 10 });
  ctx.strokeStyle = '#c8a870';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 9; i++) {
    const cx = x - 24 + i * 6;
    ctx.beginPath();
    ctx.ellipse(cx, ROOF.crank, 2, 5.5, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + ROOF.post + 5, ROOF.crank);
  ctx.lineTo(x + ROOF.post + 16, ROOF.crank);
  ctx.lineTo(x + ROOF.post + 16, ROOF.crank + 14);
  ctx.stroke();
  // the roof: a shingled gable, mossy, lit on its left
  const roof = (p: Ctx) => {
    p.moveTo(x - ROOF.eave, ROOF.top + 6);
    p.lineTo(x, ROOF.peak);
    p.lineTo(x + ROOF.eave, ROOF.top + 6);
    p.lineTo(x + ROOF.eave - 6, ROOF.top + 14);
    p.lineTo(x - ROOF.eave + 6, ROOF.top + 14);
    p.closePath();
  };
  solid(ctx, roof, { x: x - ROOF.eave, y: ROOF.peak, w: ROOF.eave * 2, h: ROOF.top - ROOF.peak + 14 }, 'wood', '#5a3a2a', { line: 1, ink: '#140a08', formSize: 40 });
  ctx.save();
  ctx.beginPath();
  roof(ctx);
  ctx.clip();
  for (let row = 0; row < 6; row++) {
    const yy = ROOF.peak + 8 + row * 8;
    const half = ((yy - ROOF.peak) / (ROOF.top + 6 - ROOF.peak)) * ROOF.eave;
    ctx.strokeStyle = rgba('#140a08', 0.6);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - half, yy);
    ctx.lineTo(x + half, yy);
    ctx.stroke();
    for (let s = -half; s < half; s += 9) {
      ctx.beginPath();
      ctx.moveTo(x + s + (row % 2) * 4, yy - 8);
      ctx.lineTo(x + s + (row % 2) * 4, yy);
      ctx.stroke();
    }
  }
  const lg = ctx.createLinearGradient(x - ROOF.eave, 0, x, 0);
  lg.addColorStop(0, rgba('#ffb080', 0.35));
  lg.addColorStop(1, rgba('#ffb080', 0));
  ctx.fillStyle = lg;
  ctx.fillRect(x - ROOF.eave, ROOF.peak, ROOF.eave, ROOF.top);
  ctx.fillStyle = rgba('#5a8a30', 0.7);
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.ellipse(x - ROOF.eave + 20 + hash(i) * ROOF.eave * 1.6, ROOF.top + 2 - hash(i + 4) * 26, 7 + hash(i + 8) * 6, 3, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // the inner wall, dark, and the water down in it
  ctx.fillStyle = '#1e1c26';
  ctx.beginPath();
  ctx.ellipse(x, y, rx - 4, ry - 2, 0, 0, TAU);
  ctx.fill();
  const ig = ctx.createLinearGradient(0, y - ry, 0, y + ry);
  ig.addColorStop(0, '#4a4a50');
  ig.addColorStop(0.6, '#24222c');
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.ellipse(x, y, rx - 4, ry - 2, 0, Math.PI, TAU);
  ctx.lineTo(x + rx - 4, WATER.y);
  ctx.ellipse(x, WATER.y, WATER.rx, WATER.ry, 0, 0, Math.PI, true);
  ctx.closePath();
  ctx.fill();
  const wg = ctx.createRadialGradient(x - 10, WATER.y - 2, 2, x, WATER.y, WATER.rx);
  wg.addColorStop(0, '#2a4a5a');
  wg.addColorStop(1, '#0a1418');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.ellipse(x, WATER.y, WATER.rx, WATER.ry, 0, 0, TAU);
  ctx.fill();
  // the sky's glint on it
  ctx.fillStyle = rgba('#d0a0c0', 0.25);
  ctx.beginPath();
  ctx.ellipse(x - 18, WATER.y - 3, 20, 2.4, 0, 0, TAU);
  ctx.fill();
  // the back half of the rim's coping
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#6a6a64';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, Math.PI, TAU);
  ctx.stroke();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#a8a89a';
  ctx.beginPath();
  ctx.ellipse(x, y - 3, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
}

/** The bucket on the rim's right, on its rope. */
function bucket(ctx: Ctx): void {
  const bx = WELL.x + 62;
  const by = WELL.y + 2;
  ctx.strokeStyle = '#c8a870';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(WELL.x + 20, ROOF.crank + 4);
  ctx.quadraticCurveTo(bx - 10, ROOF.crank + 50, bx, by - 22);
  ctx.stroke();
  const body = (p: Ctx) => {
    p.moveTo(bx - 12, by - 18);
    p.lineTo(bx + 12, by - 18);
    p.lineTo(bx + 9, by);
    p.lineTo(bx - 9, by);
    p.closePath();
  };
  solid(ctx, body, { x: bx - 12, y: by - 18, w: 24, h: 18 }, 'wood', '#7a5434', { line: 0.8, ink: '#1a1008', formSize: 14 });
  ctx.strokeStyle = '#4a4a50';
  ctx.lineWidth = 1.6;
  for (const yy of [by - 14, by - 4]) {
    ctx.beginPath();
    ctx.moveTo(bx - 11.5 + (yy - by + 18) * 0.15, yy);
    ctx.lineTo(bx + 11.5 - (yy - by + 18) * 0.15, yy);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(bx, by - 18, 11, Math.PI, TAU);
  ctx.stroke();
}

function world(ctx: Ctx, r: R): void {
  sky(ctx);
  wood(ctx, r);
  ground(ctx, r);
  path(ctx, r);
  wellBack(ctx);
  front(ctx, r);
}

// ——— the parts ———

const DUSK: FootLight = {
  key: { from: [-0.8, -0.4], lit: '#ffd8c0', shade: '#5a4a8a' },
  wash: '#f0e4f0',
  bounce: { col: '#6a7ab0', a: 0.25, h: 0.3 },
  rims: [{ from: [-0.9, -0.3], col: '#ffb080', a: 0.55, w: 2 }],
};
/** The golden foot: gilded all over, glowing at its edges. */
const GILT: FootLight = {
  key: { from: [-0.5, -0.8], lit: '#fff0a0', shade: '#a05a10' },
  wash: '#ffd060',
  bounce: { col: '#fff0b0', a: 0.4, h: 0.4 },
  rims: [{ from: [0, -1], col: '#fff8d0', a: 0.9, w: 3 }, { from: [0.9, 0.2], col: '#ffe080', a: 0.7, w: 2 }],
};

interface Parts {
  baby: LitFoot;
  babyCurl: LitFoot;
  babyCol: HTMLCanvasElement;
  gold: LitFoot;
  goldCol: HTMLCanvasElement;
  front: HTMLCanvasElement;
  coin: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
}

/** The well's front: its wall's front half and the coping, painted once, laid over whatever rises in the shaft. */
function frontSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(W, H);
  stones(x, true);
  bucket(x);
  // its foot in the moss and bluebells
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI;
    const px = WELL.x - Math.cos(a) * WELL.rx * 1.02;
    const py = WELL.base + Math.sin(a) * WELL.ry - 2;
    x.fillStyle = mix('#3a6a2a', '#5a8a34', hash(i));
    x.beginPath();
    x.ellipse(px, py, 6, 3, 0, 0, TAU);
    x.fill();
    if (i % 3 === 0) {
      x.fillStyle = '#6a5ad8';
      x.beginPath();
      x.ellipse(px + 2, py - 4, 2.2, 2.8, 0, 0, TAU);
      x.fill();
    }
  }
  return c;
}

/** A pepperoni coin, face on. */
function coinSprite(): HTMLCanvasElement {
  const S = 32;
  const [c, x] = makeCanvas(S, S);
  const g = x.createRadialGradient(S * 0.4, S * 0.38, 1, S / 2, S / 2, S / 2 - 1);
  g.addColorStop(0, '#e85a40');
  g.addColorStop(0.7, '#b02a1c');
  g.addColorStop(1, '#5a0c08');
  x.fillStyle = g;
  x.beginPath();
  x.arc(S / 2, S / 2, S / 2 - 1, 0, TAU);
  x.fill();
  for (let i = 0; i < 8; i++) {
    const a = hash(i + 2) * TAU;
    const d = Math.sqrt(hash(i + 5)) * S * 0.32;
    x.fillStyle = rgba('#f4c0a8', 0.7);
    x.beginPath();
    x.ellipse(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, 1.4, 1, a, 0, TAU);
    x.fill();
  }
  x.fillStyle = rgba('#ffffff', 0.6);
  x.beginPath();
  x.ellipse(S * 0.36, S * 0.32, 4, 1.8, -0.6, 0, TAU);
  x.fill();
  return c;
}

/** A leg column rounded by the dusk light (from the left). */
function roundLeg(c: HTMLCanvasElement, warm: string): HTMLCanvasElement {
  const x = c.getContext('2d')!;
  const a = c.width * 0.27;
  const b = c.width * 0.73;
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(a, 0, b, 0);
  g.addColorStop(0, rgba(warm, 0.35));
  g.addColorStop(0.2, rgba(warm, 0.08));
  g.addColorStop(0.45, rgba('#000000', 0));
  g.addColorStop(0.8, rgba('#1a1040', 0.35));
  g.addColorStop(1, rgba('#1a1040', 0.6));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return c;
}

/** A leg column faded out at its top (the golden foot's leg melting into the light). */
function fadeUp(c: HTMLCanvasElement): HTMLCanvasElement {
  const x = c.getContext('2d')!;
  x.globalCompositeOperation = 'destination-in';
  const g = x.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, rgba('#000000', 0));
  g.addColorStop(0.5, rgba('#000000', 0.5));
  g.addColorStop(1, rgba('#000000', 1));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return c;
}

/** Gild a foot: its hue and saturation taken to gold, its shading kept, a warm sheen over it. */
function gild(c: HTMLCanvasElement): void {
  const [o, ox] = makeCanvas(c.width, c.height);
  ox.drawImage(c, 0, 0);
  const x = c.getContext('2d')!;
  x.globalCompositeOperation = 'color';
  x.fillStyle = '#f0b020';
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'soft-light';
  const g = x.createLinearGradient(0, 0, c.width, c.height);
  g.addColorStop(0, '#fff8d0');
  g.addColorStop(1, '#a06010');
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  // deeper amber round its edges and down at its sole, so it turns like metal
  x.globalCompositeOperation = 'multiply';
  const am = x.createRadialGradient(c.width * 0.45, c.height * 0.62, c.width * 0.12, c.width * 0.5, c.height * 0.7, c.width * 0.55);
  am.addColorStop(0, '#ffffff');
  am.addColorStop(1, '#c8842a');
  x.fillStyle = am;
  x.fillRect(0, 0, c.width, c.height);
  // a polished sheen: a broad highlight high on its left, the metal's own
  x.globalCompositeOperation = 'screen';
  const sp = x.createRadialGradient(c.width * 0.36, c.height * 0.62, 1, c.width * 0.36, c.height * 0.62, c.width * 0.34);
  sp.addColorStop(0, rgba('#fffbe0', 0.55));
  sp.addColorStop(0.4, rgba('#ffe890', 0.2));
  sp.addColorStop(1, rgba('#ffe890', 0));
  x.fillStyle = sp;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(o, 0, 0);
  // its ankle melting away into light (a spirit foot, no leg)
  x.globalCompositeOperation = 'destination-out';
  const f = x.createLinearGradient(0, 0, 0, c.height * 0.6);
  f.addColorStop(0, rgba('#000000', 1));
  f.addColorStop(1, rgba('#000000', 0));
  x.fillStyle = f;
  x.fillRect(0, 0, c.width, c.height * 0.6);
  x.globalCompositeOperation = 'source-over';
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const baby = legTop(yield* litFootSteps(BABY.id, pose({ curl: 0.05, wiggle: [0.15, -0.05, 0.1, -0.05, 0.1] }), BABY.w, { leg: 40, light: DUSK }));
  yield;
  const babyCurl = legTop(yield* litFootSteps(BABY.id, pose({ curl: 0.7, wiggle: [0.5, 0.3, 0.3, 0.3, 0.3] }), BABY.w, { leg: 40, light: DUSK }));
  const babyCol = roundLeg(legColumn(baby, { col: '#1a1040', a: 0.22 }, 60), '#ffb080');
  yield;
  const gold = legTop(yield* litFootSteps(GOLD.id, pose({ curl: -0.2, wiggle: [-0.2, 0.15, -0.1, 0.15, -0.2] }), GOLD.w, { leg: 40, light: GILT }));
  gild(gold.canvas);
  const goldCol = fadeUp(legColumn(gold, { col: '#a06010', a: 0.2 }, 60));
  yield;
  const front = frontSprite();
  yield;
  const coin = coinSprite();
  const [shadow, sx] = makeCanvas(64, 20);
  const sg = sx.createRadialGradient(32, 10, 0, 32, 10, 32);
  sg.addColorStop(0, rgba('#0e0a20', 0.8));
  sg.addColorStop(1, rgba('#0e0a20', 0));
  sx.save();
  sx.scale(1, 20 / 64);
  sx.fillStyle = sg;
  sx.fillRect(0, 0, 64, 64);
  sx.restore();
  return (partsC.v = { baby, babyCurl, babyCol, gold, goldCol, front, coin, shadow });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** How the well's water glows (0 … 1): lit at the plink, full as the foot rises, dark again after it sinks. */
function glowAt(t: number): number {
  if (t < PLINK) return 0;
  if (t < RISE0) return 0.5 * sat((t - PLINK) / 0.2) + 0.5 * sat((t - PLINK) / (RISE0 - PLINK));
  if (t < SINK1) return 1;
  return 1 - ease(sat((t - SINK1) / 0.7));
}

/** The golden foot's sole height (y) and its turn. */
function goldAt(t: number): { y: number; tilt: number; on: boolean } {
  if (t < RISE0 || t >= SINK1) return { y: GOLD_LOW, tilt: 0, on: false };
  const bob = Math.sin(t * w(TAU)) * 5;
  if (t < RISE1) {
    // rising, overshooting a touch and settling
    const k = (t - RISE0) / (RISE1 - RISE0);
    const back = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
    return { y: lerp(GOLD_LOW, GOLD_HIGH, back), tilt: 0, on: true };
  }
  if (t < SINK0) {
    // (the bob and turn eased in and out, so the rise and the sink meet them still)
    const k = sat((t - RISE1) / 0.3) * (1 - sat((t - (SINK0 - 0.3)) / 0.3));
    return { y: GOLD_HIGH + bob * k, tilt: Math.sin((t - RISE1) * 2.4) * 0.06 * k, on: true };
  }
  return { y: lerp(GOLD_HIGH, GOLD_LOW, ease((t - SINK0) / (SINK1 - SINK0))), tilt: 0, on: true };
}

/** How much of the golden foot's company to show (its ripples, its motes): eased in as it rises, out as it sinks. */
const onWindow = (t: number) => sat((t - RISE0) / 0.4) * (1 - sat((t - (SINK1 - 0.4)) / 0.4));

function water(ctx: Ctx, t: number): void {
  const g = glowAt(t);
  if (g > 0) {
    // the water lit from below: gold at its heart, green-gold at its edge
    ctx.save();
    ctx.globalAlpha = g * 0.85;
    const wg = ctx.createRadialGradient(WELL.x, WATER.y, 2, WELL.x, WATER.y, WATER.rx);
    wg.addColorStop(0, '#fff0a0');
    wg.addColorStop(0.5, '#e0b040');
    wg.addColorStop(1, '#6a8a30');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.ellipse(WELL.x, WATER.y, WATER.rx, WATER.ry, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    // its light up the inner wall
    glowFast(ctx, WELL.x, WATER.y - 6, WATER.rx * 0.9, '#ffd070', 0.35 * g);
  }
  // the ripples: from the plink, and round the golden foot's ankle while it's in the water
  // (each ring its age and its strength: the foot's eased in and out with it, so none pops on or off)
  const rings: [number, number][] = [];
  for (let i = 0; i < 3; i++) rings.push([t - PLINK - i * 0.22, 1]);
  const G = goldAt(t);
  if (G.on) for (let i = 0; i < 3; i++) rings.push([((t * 1.2 + i / 3) % 1) * 1.6, onWindow(t)]);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(WELL.x, WATER.y, WATER.rx, WATER.ry, 0, 0, TAU);
  ctx.clip();
  for (const [u, str] of rings) {
    if (u < 0 || u > 1.6) continue;
    const k = u / 1.6;
    ctx.strokeStyle = rgba(g > 0.2 ? '#fffbe0' : '#a0c0d0', (1 - k) * 0.9 * str);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(WELL.x, WATER.y, 6 + k * WATER.rx, 1.5 + k * WATER.ry, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

/** The golden foot: rising out of the water, its leg melting into the glow under it, a soft light round it. */
function golden(ctx: Ctx, P: Parts, t: number): void {
  const G = goldAt(t);
  if (!G.on) return;
  const s = { tilt: G.tilt, sx: 1, sy: 1, lift: 0 };
  glowFast(ctx, WELL.x, G.y - GOLD.w * 0.5, GOLD.w * 0.9, '#ffd070', 0.32);
  ctx.save();
  // below the water it's hidden by the shaft (the front wall covers the rest)
  ctx.beginPath();
  ctx.rect(0, 0, W, WATER.y + 2);
  ctx.ellipse(WELL.x, WATER.y, WATER.rx, WATER.ry, 0, 0, TAU);
  ctx.clip();
  drawLitFoot(ctx, P.gold, s, WELL.x, G.y, GOLD.w);
  ctx.restore();
  // motes rising off the water up to its sole
  for (let i = 0; i < 10; i++) {
    const u = ((t * 0.8 + hash(i + 200)) % 1);
    const x = WELL.x + (hash(i + 210) - 0.5) * GOLD.w * 0.8 + Math.sin(u * 6 + i) * 4;
    const y = lerp(WATER.y, G.y - 2, u);
    const a = Math.sin(u * Math.PI) * 0.8 * onWindow(t);
    glowFast(ctx, x, y, 4, '#fff0a0', a);
    ctx.fillStyle = rgba('#fffff0', a);
    ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
  }
}

/** The coin: flicked up off Baby's toes, flipping over and over, dropping into the well. */
function coin(ctx: Ctx, P: Parts, t: number): void {
  const u = t - FLICK;
  const T = PLINK - FLICK;
  if (u < 0 || u > T) return;
  const k = u / T;
  const x = lerp(BABY.x - BABY.w * 0.3, WELL.x + 6, k);
  const y = lerp(BABY.y - BABY.w * 0.55, WATER.y, k) - Math.sin(k * Math.PI) * 120;
  const flip = Math.cos(u * 26);
  const r = 12;
  for (let i = 1; i <= 5; i++) {
    const kk = Math.max(0, k - i * 0.035);
    const tx = lerp(BABY.x - BABY.w * 0.3, WELL.x + 6, kk);
    const ty = lerp(BABY.y - BABY.w * 0.55, WATER.y, kk) - Math.sin(kk * Math.PI) * 120;
    glowFast(ctx, tx, ty, 6 - i * 0.6, '#fff0b0', 0.5 * (1 - i / 6));
  }
  glowFast(ctx, x, y, r * 1.6, '#ffc080', 0.35);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(u * 3);
  ctx.scale(1, Math.max(0.12, Math.abs(flip)));
  ctx.drawImage(P.coin, -r, -r, r * 2, r * 2);
  ctx.restore();
  // a glint as it turns face on
  if (Math.abs(flip) > 0.95) glowFast(ctx, x - 3, y - 3, 7, '#ffffff', 0.5);
}

/** The plink: a little crown of drops out of the water. */
function plink(ctx: Ctx, t: number): void {
  const u = t - PLINK;
  if (u < 0 || u > 0.6) return;
  ctx.fillStyle = rgba('#d8ecff', 1 - u / 0.6);
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i - 3.5) * 0.28;
    const v = 70 + hash(i) * 40;
    const x = WELL.x + 6 + Math.cos(a) * v * u * 0.6;
    const y = WATER.y + Math.sin(a) * v * u + 200 * u * u;
    if (y > WATER.y + 2) continue;
    ctx.beginPath();
    ctx.arc(x, y, 1.6, 0, TAU);
    ctx.fill();
  }
}

/** Baby Toes at the rim: winding up, flicking, watching, hopping for joy while the foot hangs there. */
function babyAt(t: number): { s: { tilt: number; sx: number; sy: number; lift: number }; curl: boolean } {
  const sway = Math.sin(t * w(TAU * 0.5)) * 0.03;
  if (t > FLICK - 0.3 && t < FLICK) {
    const k = (t - (FLICK - 0.3)) / 0.3;
    return { s: { tilt: -0.2 * k, sx: 1 + 0.08 * k, sy: 1 - 0.12 * k, lift: 0 }, curl: true };
  }
  if (t >= FLICK && t < FLICK + 0.35) {
    const k = (t - FLICK) / 0.35;
    return { s: { tilt: -0.12 * (1 - k), sx: 1 - 0.04 * Math.sin(k * Math.PI), sy: 1 + 0.08 * Math.sin(k * Math.PI), lift: Math.sin(k * Math.PI) * 44 }, curl: false };
  }
  if (t >= RISE1 && t < SINK0) {
    // hopping for joy: two hops a beat
    const v = t - RISE1;
    const hop = Math.abs(Math.sin(v * w(TAU * 1.5)));
    return { s: { tilt: sway - 0.06, sx: 1 + (1 - hop) ** 4 * 0.1, sy: 1 - (1 - hop) ** 4 * 0.12, lift: hop * 64 * sat(v / 0.2) * (1 - sat((t - SINK0 + 0.3) / 0.3)) }, curl: false };
  }
  // leaning in to watch the well while it glows
  const lean = t >= PLINK && t < SINK1 ? -0.1 * sat((t - PLINK) / 0.3) : -0.1 * (1 - sat((t - SINK1) / 0.5)) * (t >= SINK1 ? 1 : 0);
  return { s: { tilt: sway + lean, sx: 1, sy: 1, lift: 0 }, curl: false };
}

function baby(ctx: Ctx, P: Parts, t: number): void {
  const { s, curl } = babyAt(t);
  ctx.globalAlpha = 0.95 * (1 - sat(s.lift / 120) * 0.5);
  ctx.drawImage(P.shadow, BABY.x - BABY.w * 0.55 + 6, BABY.y - 9, BABY.w * 1.3, 18);
  ctx.globalAlpha = 1;
  const f = curl ? P.babyCurl : P.baby;
  drawLegColumn(ctx, f, P.babyCol, s, BABY.x, BABY.y, BABY.w, BABY.y + 40);
  drawLitFoot(ctx, f, s, BABY.x, BABY.y, BABY.w);
  // the golden light on him while the foot's up
  const g = glowAt(t) * (goldAt(t).on ? 1 : 0.4);
  if (g > 0) glowFast(ctx, BABY.x - BABY.w * 0.35, BABY.y - BABY.w * 0.6, BABY.w * 0.5, '#ffc060', 0.18 * g);
}

/** The fireflies: drifting through the wood all the while; round the golden foot, a ring of them circling it. */
function fireflies(ctx: Ctx, t: number): void {
  for (let i = 0; i < 22; i++) {
    const ph = hash(i + 100);
    const x = (hash(i + 110) * W + Math.sin(t * w(TAU * (i % 2 ? 0.5 : 1)) + ph * TAU) * 30 + W) % W;
    const y = 110 + hash(i + 120) * 160 + Math.cos(t * w(TAU) + ph * TAU) * 12;
    const blink = 0.5 + 0.5 * Math.sin(t * w(TAU * (2 + (i % 3))) + ph * TAU);
    glowFast(ctx, x, y, 7, '#d8ff80', 0.5 * blink);
    ctx.fillStyle = rgba('#f8ffc0', 0.9 * blink);
    ctx.beginPath();
    ctx.arc(x, y, 1.2, 0, TAU);
    ctx.fill();
  }
  const G = goldAt(t);
  if (!G.on) return;
  const k = sat((t - RISE0) / 0.6) * (1 - sat((t - SINK0) / (SINK1 - SINK0)));
  for (let i = 0; i < 12; i++) {
    const a = t * w(TAU * 0.5) * (i % 2 ? 1 : -1) + (i / 12) * TAU;
    const rr = 56 + (i % 3) * 12;
    const x = WELL.x + Math.cos(a) * rr;
    const y = G.y - GOLD.w * 0.5 + Math.sin(a) * rr * 0.4 - (i % 4) * 8;
    const blink = 0.6 + 0.4 * Math.sin(t * w(TAU * 3) + i);
    glowFast(ctx, x, y, 8, '#fff080', 0.55 * k * blink);
    ctx.fillStyle = rgba('#fffff0', k * blink);
    ctx.beginPath();
    ctx.arc(x, y, 1.4, 0, TAU);
    ctx.fill();
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  water(ctx, t);
  golden(ctx, P, t);
  ctx.drawImage(P.front, 0, 0);
  const gl = glowAt(t);
  if (gl > 0) {
    glowFast(ctx, WELL.x, WELL.y + 4, WELL.rx * 1.1, '#ffc060', 0.2 * gl);
    glowFast(ctx, WELL.x + 60, WELL.base + 6, 90, '#ffc060', 0.12 * gl);
  }
  plink(ctx, t);
  coin(ctx, P, t);
  baby(ctx, P, t);
  fireflies(ctx, t);
}

export const LUCKY_CARD: CardSceneSpec = {
  id: 'lucky',
  frame: 'window',
  motion: 'moving',
  focus: { x: 280, y: 160, r: 120 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#f0e8ff', 0.03, { warm: '#ffb070', cool: '#5a5aa8', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#0a0818', 0.55),
};

registerCardScene(LUCKY_CARD, (k) => {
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
