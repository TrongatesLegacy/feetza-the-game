// Doomsday Crust's card (Legendary: full art, layered, tilting): the avalanche (batch 5's concept gate, D3). A high
// Alpine couloir at a hard blue-white noon, the far peaks white against a deep sky, the sun's glare above; a rope team
// of five feet (the game's own, roped together) is coming carefully down the snow slope towards us. On the cornice at
// its head Skier Skip is about to drop in; a giant peel swings in and smacks him off (the kill: a KO star). He lands on
// the slope, a crack runs across the snowfield from where he hit, the whole slab lets go and pours down the couloir as
// a billowing wall of powder that buries the rope team (every foot hit at once). The powder settles over the debris
// and five sets of toes wiggle up out of the snow, Skip's ski sticking out beside them. Then spindrift blows off the
// ridge, the snow lies smooth again, the five burst out of their heaps and the next skier steps onto the cornice.
//
// Far to near: the sky and the far peaks (0.95), the slope's bed and the debris fan (0.6), the couloir's rock ribs and
// the cornice (0.5), the slab (a sprite: it lets go); live: the rope team, Skip, the peel, the crack, the powder, the
// heaps and the toes, the spindrift.

import { PEEL_HEAD, type PeelLook, drawPeelSkin } from '../../art/peelArt';
import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { billows, dizzy } from '../../art/scene/fx';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly } from '../../art/scene/paint';
import { sun } from '../../art/scene/sky';
import { type Ground, groundShade, massif } from '../../art/scene/world';
import { pose, vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('doomsday');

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
/** Seconds since t0 round the loop (0 … LOOP). */
const since = (t: number, t0: number) => (((t - t0) % LOOP) + LOOP) % LOOP;

/** The sun, high on the left: hard noon. */
const SUN = { x: 86, y: 30 };
/** The slope seen up its fall line: a plane rising away (its vanishing line high above the card). */
const SLOPE: Ground = { horizon: -300, vx: 290, foot: H, w: W };
/** The ridge (the slope's top edge, where the cornice overhangs) and the crack's line below it. */
const RIDGE: [number, number][] = [
  [92, 166],
  [150, 160],
  [215, 156],
  [280, 146],
  [350, 142],
  [420, 130],
  [478, 126],
];
const ridgeY = (x: number) => ridgeBase(x) + (vnoise(x / 22, 9, 31) - 0.5) * 8;
const ridgeBase = (x: number) => {
  for (let i = 0; i < RIDGE.length - 1; i++) {
    const [x0, y0] = RIDGE[i];
    const [x1, y1] = RIDGE[i + 1];
    if (x >= x0 && x <= x1) return lerp(y0, y1, (x - x0) / (x1 - x0));
  }
  return x < RIDGE[0][0] ? RIDGE[0][1] : RIDGE[RIDGE.length - 1][1];
};
const crackY = (x: number) => {
  for (let i = 0; i < CRACK.length - 1; i++) {
    const [x0, y0] = CRACK[i];
    const [x1, y1] = CRACK[i + 1];
    if (x >= x0 && x <= x1) return lerp(y0, y1, (x - x0) / (x1 - x0));
  }
  return x < CRACK[0][0] ? CRACK[0][1] : CRACK[CRACK.length - 1][1];
};
const CRACK: [number, number][] = [
  [96, 197],
  [130, 200],
  [158, 191],
  [196, 195],
  [232, 184],
  [262, 187],
  [300, 176],
  [338, 181],
  [372, 169],
  [410, 170],
  [448, 159],
  [474, 164],
];
/** Where Skip lands (the crack runs out both ways from it). */
const HIT = { x: 262, y: 187 };
/** The couloir between its rock ribs: the left rib's inner edge and the right's, top to bottom. */
const LEFT_RIB: [number, number][] = [
  [-10, 70],
  [60, 104],
  [104, 142],
  [96, 196],
  [76, 262],
  [40, 330],
  [-10, 372],
];
const RIGHT_RIB: [number, number][] = [
  [570, 62],
  [520, 96],
  [478, 132],
  [470, 190],
  [492, 256],
  [530, 318],
  [570, 350],
];

// ——— the sky and the far peaks ———

function sky(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, 190);
  g.addColorStop(0, '#1a5ab8');
  g.addColorStop(0.45, '#3c86d8');
  g.addColorStop(1, '#c4e0f8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 190);
  sun(ctx, SUN.x, SUN.y, 14, { disc: '#ffffff', glow: '#fffaf0', a: 0.95, bloom: 14 });
  // the glare's star: short spikes off the disc
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI + 0.3;
    const g2 = ctx.createLinearGradient(SUN.x - Math.cos(a) * 90, SUN.y - Math.sin(a) * 90, SUN.x + Math.cos(a) * 90, SUN.y + Math.sin(a) * 90);
    g2.addColorStop(0, rgba('#ffffff', 0));
    g2.addColorStop(0.5, rgba('#ffffff', 0.5));
    g2.addColorStop(1, rgba('#ffffff', 0));
    ctx.strokeStyle = g2;
    ctx.lineWidth = i % 2 ? 1.2 : 2.2;
    ctx.beginPath();
    ctx.moveTo(SUN.x - Math.cos(a) * 90, SUN.y - Math.sin(a) * 90);
    ctx.lineTo(SUN.x + Math.cos(a) * 90, SUN.y + Math.sin(a) * 90);
    ctx.stroke();
  }
  ctx.restore();
}

/** The far peaks behind the ridge: a great horn and its shoulders, rock and snow by how each part faces, the sun
 *  from the upper left, the air thick and blue towards their feet. */
const PEAKS: [number, number][] = [
  [0, 168],
  [0, 118],
  [36, 96],
  [70, 108],
  [120, 70],
  [150, 84],
  [196, 64],
  [250, 92],
  [300, 46],
  [332, 14],
  [356, 38],
  [400, 60],
  [436, 52],
  [470, 78],
  [520, 58],
  [560, 70],
  [560, 168],
];
function peaks(ctx: Ctx): void {
  const tops: [number, number, number][] = [
    [332, 14, 160],
    [196, 64, 90],
    [120, 70, 80],
    [436, 52, 100],
    [520, 58, 90],
    [36, 96, 70],
  ];
  massif(ctx, { x: 0, y: 0, w: W, h: 170 }, {
    outline: PEAKS,
    height: (x, y) => {
      let h = 0;
      for (const [px, py, s] of tops) h = Math.max(h, s - Math.abs(x - px) * 1.05 - Math.max(0, py - y) * 3 + (y - py) * 0.25);
      return h;
    },
    rough: 12,
    grain: 40,
    light: [-0.6, -0.55, 0.58],
    lightCol: '#fff8ec',
    sky: '#4a7ac8',
    rock: '#3e4658',
    snow: '#fbfdff',
    snowy: 0.62,
    foot: 170,
    air: '#9cc0e8',
    seed: 23,
  });
  // the sun's glare over them, the air between
  const hg = ctx.createLinearGradient(0, 90, 0, 170);
  hg.addColorStop(0, rgba('#c8e0f8', 0));
  hg.addColorStop(1, rgba('#c8e0f8', 0.55));
  ctx.fillStyle = hg;
  ctx.fillRect(0, 90, W, 80);
}

// ——— the snow ———

const rgbOf = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** fbm whose fine octaves fade as a pixel's footprint grows (far snow goes smooth, not sparkly). */
function fbmL(x: number, y: number, oct: number, fw: number, seed: number): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    const k = sat(1.6 - fw * f * 2.2);
    s += (vnoise(x * f, y * f, seed + i * 17) * k + 0.5 * (1 - k)) * a;
    n += a;
    a *= 0.5;
    f *= 2;
  }
  return s / n;
}

/** Wind-packed snow as a ground shader: sastrugi (wind ripples running across the slope) and broad swells as a height
 *  field, lit by the high sun with the sky's blue in what turns away, glints where a crystal catches the sun. `bed`:
 *  the old icy surface a slab slid off (smoother, greyer, runnels down the fall line). `quiet` (a depth): nearer than
 *  it the ripples settle (under the card's text). */
function snowShader(o: { bed?: boolean; quiet?: number; seed?: number; lumps?: number } = {}): (X: number, Z: number, fw: number) => [number, number, number, number] {
  const sd = o.seed ?? 7;
  const LIT = rgbOf(o.bed ? '#eef4fb' : '#fffdf8');
  const MID = rgbOf(o.bed ? '#c8d8ec' : '#e2ecf8');
  const SHADE = rgbOf(o.bed ? '#7490c4' : '#7c9ed4');
  const qz = o.quiet ?? 0;
  const hAt = (X: number, Z: number, fw: number) => {
    // (ripples stretched across the slope; a slab's bed is scoured smooth, with runnels down it)
    const rip = o.bed ? 0.25 : 1;
    const q = qz > 0 ? 0.35 + 0.65 * sstep(qz * 0.8, qz * 1.6, Z) : 1;
    const wx = (fbmL(X / 120, Z / 60, 2, fw / 60, sd + 3) - 0.5) * 40;
    const ripple = fbmL((X + wx) / 50, (Z + wx * 0.3) / 11, 4, fw / 11, sd) * rip * q * 0.8;
    const swell = fbmL(X / 260, Z / 120, 3, fw / 120, sd + 31) * 4;
    const run = o.bed ? fbmL(X / 60, Z / 200, 2, fw / 60, sd + 51) * 0.4 : 0;
    // (old avalanche debris: rounded lumps of packed snow, settling smaller under the text)
    const lump = o.lumps ? sstep(0.5, 0.8, fbmL(X / 34, Z / 15, 3, fw / 15, sd + 90)) * o.lumps * (0.45 + 0.55 * q) : 0;
    return ripple + swell + run + lump;
  };
  return (X, Z, fw) => {
    const e = Math.max(1.5, fw);
    const h0 = hAt(X, Z, fw);
    const dx = (hAt(X + e, Z, fw) - h0) / e;
    const dz = (hAt(X, Z + e * 0.6, fw) - h0) / (e * 0.6);
    // (the slope faces the sun; a ripple's near side turned to it is lit, its far side falls into the sky's blue)
    // (and the couloir's trough: its left side turned to the sun, its right side away)
    const sx = X / (Z / 504);
    const lit = sat(0.62 - dx * 14 + dz * 22 - Math.tanh(sx / 160) * 0.22);
    let col = lit > 0.5 ? mix3(MID, LIT, (lit - 0.5) * 2) : mix3(SHADE, MID, lit * 2);
    // glints: single crystals catching the sun, more where it's lit, none far off
    if (fw < 3 && lit > 0.55) {
      const gl = vnoise(X * 1.7, Z * 1.7, sd + 77);
      if (gl > 0.93) col = mix3(col, [255, 255, 255], (gl - 0.93) * 14);
    }
    return [col[0], col[1], col[2], 0];
  };
}

/** The slope's bed (the icy surface under the slab, seen once it's gone) and below it the debris fan of old
 *  avalanches, under the rib's long noon shadow. */
function slope(ctx: Ctx): void {
  ctx.save();
  ctx.beginPath();
  couloir(ctx, 0);
  ctx.clip();
  groundShade(ctx, { x: 0, y: 120, w: W, h: H - 120 }, SLOPE, { color: '#b8d0ee', far: 0.4 }, (X, Z, fw) => {
    // (the bed above the old debris, the debris fan's packed snow below)
    const y = SLOPE.horizon + (SLOPE.foot - SLOPE.horizon) / (Z / (SLOPE.w * 0.9));
    // (the snow above the crack stays; under the slab, the bed)
    const x = SLOPE.vx + X / (Z / (SLOPE.w * 0.9));
    return y < crackY(x) - 2 ? SNOW(X, Z, fw) : y < slabFoot(x) - 4 + (vnoise(x / 14, 3, 41) - 0.5) * 8 ? BED(X, Z, fw) : FAN(X, Z, fw);
  }, { bloom: 0 });
  ctx.restore();
}
const BED = snowShader({ bed: true, seed: 11 });
const FAN = snowShader({ seed: 3, quiet: 600 });

/** Where the slab ends down the slope (its toe on the old debris), at x. */
const slabFoot = (x: number) => 334 - Math.sin((x / W) * Math.PI) * 22 - (x / W) * 8;

/** The couloir's outline: between the ribs, from the ridge (lifted `lift`) to the card's foot. */
function couloir(ctx: Ctx, lift: number): void {
  ctx.moveTo(LEFT_RIB[0][0], LEFT_RIB[0][1] - lift);
  for (const [x, y] of RIDGE) ctx.lineTo(x, y - 4 - lift);
  for (const [x, y] of RIGHT_RIB) ctx.lineTo(x, y);
  ctx.lineTo(W + 10, H + 10);
  ctx.lineTo(-10, H + 10);
  for (let i = LEFT_RIB.length - 1; i >= 0; i--) ctx.lineTo(LEFT_RIB[i][0], LEFT_RIB[i][1]);
  ctx.closePath();
}

/** A block of avalanche debris: a rounded chunk of packed snow, its top lit, its shaded side the sky's blue, crumbs
 *  round it and its contact shadow on the snow (falling down-right from the sun). */
function snowBlock(ctx: Ctx, r: R, x: number, y: number, s: number, shadeK = 1): void {
  groundShadow(ctx, x + s * 0.35, y + s * 0.08, s * 0.9, s * 0.22, 0.35 * shadeK, '#3a5a9a');
  const pts: [number, number][] = [];
  const n = 7;
  const tall = 0.55 + r() * 0.35;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i / (n - 1)) * Math.PI;
    const rr = s * (0.75 + r() * 0.35);
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * tall]);
  }
  pts.push([x + s * 0.8, y + s * 0.08], [x - s * 0.8, y + s * 0.08]);
  const path = new Path2D();
  pts.forEach(([px, py], i) => (i ? path.lineTo(px, py) : path.moveTo(px, py)));
  path.closePath();
  const g = ctx.createLinearGradient(x - s * 0.6, y - s * tall, x + s * 0.5, y + s * 0.1);
  g.addColorStop(0, mix('#ffffff', '#c0d4ee', 1 - shadeK));
  g.addColorStop(0.5, mix('#f2f6fc', '#a8c0e4', 1 - shadeK));
  g.addColorStop(0.62, mix('#a8c0e8', '#7a98d0', 1 - shadeK));
  g.addColorStop(1, mix('#7898d4', '#5a7ab8', 1 - shadeK));
  ctx.fillStyle = g;
  ctx.fill(path);
  ctx.save();
  ctx.clip(path);
  // a facet where it broke (a flat face, catching less light) and the packed snow's grain
  ctx.fillStyle = rgba('#7a98cc', 0.35);
  ctx.beginPath();
  ctx.moveTo(x + s * 0.1, y - s * tall * 0.9);
  ctx.lineTo(x + s * 0.85, y - s * tall * 0.2);
  ctx.lineTo(x + s * 0.8, y + s * 0.1);
  ctx.lineTo(x + s * 0.15, y + s * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = rgba('#5a7ab8', 0.3);
  ctx.lineWidth = Math.max(0.5, s * 0.04);
  ctx.stroke(path);
  // crumbs
  for (let i = 0; i < 3; i++) {
    const cx = x + (r() - 0.3) * s * 2;
    const cy = y + s * (0.05 + r() * 0.15);
    ctx.fillStyle = rgba(r() < 0.5 ? '#ffffff' : '#c8d8f0', 0.9);
    ctx.beginPath();
    ctx.ellipse(cx, cy, s * 0.12, s * 0.07, 0, 0, TAU);
    ctx.fill();
  }
}

/** The debris fan's edges at y: a tongue of old avalanche debris widening down the card from under the team. */
const fanL = (y: number) => 236 - (y - 300) * 0.42 - ((y - 300) / 300) ** 2 * 60 + (vnoise(y / 26, 1, 13) - 0.5) * 34;
const fanR = (y: number) => 344 + (y - 300) * 0.4 + ((y - 300) / 300) ** 2 * 60 + (vnoise(y / 22, 4, 17) - 0.5) * 34;

/** The debris fan: a tongue of churned snow running down the card from under the team, its raised edges lit on the
 *  sunward side and casting a blue shadow on the other, blocks heaped along its edges and its toe, smaller rubble
 *  over it (sparse under the text), old crack lines in the smooth snow either side. */
function debris(ctx: Ctx, r: R): void {
  ctx.save();
  ctx.beginPath();
  couloir(ctx, 0);
  ctx.clip();
  const y0 = 300;
  const fan = new Path2D();
  fan.moveTo(fanL(y0), y0);
  for (let y = y0; y <= H + 10; y += 6) fan.lineTo(fanL(y), y);
  for (let y = H + 10; y >= y0; y -= 6) fan.lineTo(fanR(y), y);
  fan.closePath();
  // its shadow on the snow beside its right edge (the sun on the left)
  softly(ctx, { x: 280, y: 290, w: 300, h: 320 }, (c) => {
    c.fillStyle = rgba('#3a5ca8', 0.32);
    c.beginPath();
    for (let y = y0; y <= H + 10; y += 6) c.lineTo(fanR(y) + 2, y);
    for (let y = H + 10; y >= y0; y -= 6) c.lineTo(fanR(y) + 8 + (y - y0) * 0.04, y + 3);
    c.closePath();
    c.fill();
  }, 0.4);
  // its churned surface: paler, lumpy
  ctx.save();
  ctx.clip(fan);
  const g = ctx.createLinearGradient(0, y0, 0, H);
  g.addColorStop(0, rgba('#f6f9fe', 0.75));
  g.addColorStop(1, rgba('#e4ecf8', 0.6));
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, W, H - y0 + 10);
  for (let i = 0; i < 90; i++) {
    const y = y0 + r() ** 0.8 * 300;
    const x = lerp(fanL(y), fanR(y), r());
    const sz = 3 + (y - y0) * 0.035 + r() * 4;
    ctx.fillStyle = rgba('#8aa8dc', 0.28);
    ctx.beginPath();
    ctx.ellipse(x + sz * 0.5, y + sz * 0.25, sz * 1.3, sz * 0.4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.55);
    ctx.beginPath();
    ctx.ellipse(x - sz * 0.3, y - sz * 0.1, sz * 1.1, sz * 0.35, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // long wind ridges across the slope: soft blue bands in the lee of each, the big shapes under the rubble
  for (const [yy, a] of [
    [352, 0.16],
    [410, 0.12],
    [488, 0.16],
    [556, 0.2],
  ] as [number, number][]) {
    softly(ctx, { x: -20, y: yy - 30, w: W + 40, h: 70 }, (c) => {
      c.fillStyle = rgba('#4a6cb0', a);
      c.beginPath();
      c.moveTo(-20, yy);
      for (let x = -20; x <= W + 20; x += 20) c.lineTo(x, yy + Math.sin(x / 70 + yy) * 6 + (x - 280) * 0.05);
      for (let x = W + 20; x >= -20; x -= 20) c.lineTo(x, yy + 14 + Math.sin(x / 50 + yy) * 5 + (x - 280) * 0.05);
      c.closePath();
      c.fill();
      c.fillStyle = rgba('#ffffff', a * 1.6);
      c.fillRect(-20, yy - 5, W + 40, 4);
    }, 0.4);
  }
  // old crack lines in the smooth snow either side
  ctx.strokeStyle = rgba('#4a6aa8', 0.4);
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const left = i % 2 === 0;
    let y = 320 + r() * 250;
    let x = left ? 40 + r() * 60 : 480 + r() * 40;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 5; j++) {
      x += (left ? 1 : -1) * (6 + r() * 10);
      y += (r() - 0.5) * 8 + 3;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // the blocks: the whole fan and the slope either side strewn with them, bigger towards us (big chunks at the card's
  // foot and corners), heaped along the fan's edges, smaller and fewer under the text
  const blocks: [number, number, number][] = [];
  const under = (x: number, y: number) => y > 338 && y < 476 && x > 100 && x < 460;
  for (let i = 0; i < 80; i++) {
    const y = y0 + 6 + r() ** 0.7 * 300;
    const x = (r() < 0.5 ? fanL(y) : fanR(y)) + (r() - 0.5) * 30;
    blocks.push([x, y, (3 + (y - y0) * 0.05) * (0.6 + r() * 0.9) * (under(x, y) ? 0.6 : 1)]);
  }
  for (let i = 0; i < 420; i++) {
    const y = y0 + r() ** 0.8 * 305;
    const x = -10 + r() * 580;
    const inFan = x > fanL(y) && x < fanR(y);
    if (!inFan && r() < 0.45) continue;
    if (under(x, y) && r() < 0.5) continue;
    blocks.push([x, y, (1.6 + (y - y0) * 0.04) * (0.4 + r() * 0.9) * (under(x, y) ? 0.6 : 1)]);
  }
  // (big chunks near us, out of the text's way)
  for (const [x, y, sz] of [
    [24, 520, 26],
    [70, 578, 34],
    [500, 506, 24],
    [540, 570, 36],
    [456, 590, 22],
    [140, 600, 24],
    [30, 430, 16],
    [530, 420, 15],
  ] as [number, number, number][])
    blocks.push([x, y, sz]);
  blocks.sort((a, b) => a[1] - b[1]);
  for (const [x, y, sz] of blocks) snowBlock(ctx, r, x, y, sz);
  ctx.restore();
}

// ——— the ribs and the cornice ———

function ribs(ctx: Ctx): void {
  for (const [rib, side] of [
    [LEFT_RIB, -1],
    [RIGHT_RIB, 1],
  ] as [[number, number][], number][]) {
    const out: [number, number][] = side < 0 ? [[-10, 40], ...rib, [-10, H + 10]] : [[W + 10, 30], ...rib, [W + 10, H + 10]];
    massif(ctx, { x: side < 0 ? -10 : 440, y: 30, w: 130, h: H - 20 }, {
      outline: out,
      // (a crest down each rib: the left one's inner face turned from the sun, the right one's towards it)
      height: (x, y) => {
        const crest = side < 0 ? 24 + y * 0.05 : 536 - y * 0.05;
        return 90 - Math.abs(x - crest) * 0.9 + Math.sin(y / 46) * 8;
      },
      rough: 28,
      grain: 60,
      light: [-0.6, -0.55, 0.58],
      lightCol: '#fff4e4',
      sky: '#4a76c0',
      rock: side < 0 ? '#4a4656' : '#6a6070',
      snow: '#f8fbff',
      snowy: 0.42,
      foot: H,
      air: '#aac8ee',
      seed: side < 0 ? 41 : 43,
    });
  }
  // occlusion where the snow meets each rib
  ctx.save();
  ctx.lineCap = 'round';
  for (const [rib, dx] of [
    [LEFT_RIB, 4],
    [RIGHT_RIB, -4],
  ] as [[number, number][], number][]) {
    softly(ctx, { x: 0, y: 40, w: W, h: H - 40 }, (c) => {
      c.strokeStyle = rgba('#2a3e74', 0.4);
      c.lineWidth = 10;
      c.beginPath();
      rib.forEach(([x, y], i) => (i ? c.lineTo(x + dx, y) : c.moveTo(x + dx, y)));
      c.stroke();
    }, 0.25);
  }
  ctx.restore();
}

/** The cornice along the ridge: a wind-sculpted lip of snow overhanging the slope, its top lit by the high sun, the
 *  blue shadow under its lip, icicles of rime; the sky over it. */
/** The cornice's overhang under the ridge line at x (the wind built it thicker in places). */
const cornTh = (x: number) => 12 + vnoise(x / 30, 3, 71) * 16;

function cornice(ctx: Ctx): void {
  // column by column: its top lit by the high sun, a bright rim where it turns over, then the overhang's underside
  // curling back in the sky's blue, thicker and thinner along the ridge as the wind built it
  const x0 = RIDGE[0][0] - 24;
  const x1 = RIDGE[RIDGE.length - 1][0] + 24;
  for (let x = x0; x < x1; x += 1) {
    const y = ridgeY(x);
    const th = cornTh(x);
    const top = y - 12 - vnoise(x / 40, 7, 73) * 6;
    const bot = y + th;
    const edge = sat(Math.min(x - x0, x1 - x) / 24);
    const g = ctx.createLinearGradient(0, top, 0, bot);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.42, '#f4f8fe');
    g.addColorStop(0.5, '#ffffff');
    g.addColorStop(0.56, '#a8c0e8');
    g.addColorStop(0.8, '#6a8cd0');
    g.addColorStop(1, '#4a6cb8');
    ctx.fillStyle = g;
    ctx.globalAlpha = edge;
    ctx.fillRect(x, top + (1 - edge) * 6, 1.2, (bot - top) * (0.6 + 0.4 * edge));
  }
  ctx.globalAlpha = 1;
  // the shadow it casts on the slope just under it
  softly(ctx, { x: 60, y: 110, w: 440, h: 80 }, (c) => {
    c.fillStyle = rgba('#3a5ca0', 0.4);
    c.beginPath();
    c.moveTo(RIDGE[0][0], RIDGE[0][1] + 8);
    for (const [x, y] of RIDGE) c.lineTo(x + 8, y + 30);
    for (let i = RIDGE.length - 1; i >= 0; i--) c.lineTo(RIDGE[i][0], RIDGE[i][1] + 6);
    c.closePath();
    c.fill();
  }, 0.3);
  // rime icicles under its lip
  const r = rng(61);
  for (let x = RIDGE[0][0]; x < RIDGE[RIDGE.length - 1][0]; x += 7 + r() * 9) {
    const y = ridgeY(x) + cornTh(x) - 1;
    const len = 3 + r() * 6;
    ctx.fillStyle = rgba('#e8f4ff', 0.85);
    ctx.beginPath();
    ctx.moveTo(x - 1.4, y);
    ctx.lineTo(x + 1.4, y);
    ctx.lineTo(x, y + len);
    ctx.closePath();
    ctx.fill();
  }
}

/** The slab: the snowfield from the crack down to the debris fan, fresh and wind-rippled, the rope team's track down
 *  it. A sprite: it lets go. */
function slab(ctx: Ctx, r: R): void {
  ctx.save();
  const p = new Path2D();
  p.moveTo(CRACK[0][0] - 8, CRACK[0][1] - 4);
  for (const [x, y] of CRACK) p.lineTo(x, y);
  p.lineTo(CRACK[CRACK.length - 1][0] + 10, CRACK[CRACK.length - 1][1]);
  for (let i = 3; i < RIGHT_RIB.length; i++) p.lineTo(RIGHT_RIB[i][0], RIGHT_RIB[i][1]);
  for (let x = 560; x >= 0; x -= 10) p.lineTo(x, slabFoot(x));
  for (let i = LEFT_RIB.length - 2; i >= 2; i--) p.lineTo(LEFT_RIB[i][0], LEFT_RIB[i][1]);
  p.closePath();
  ctx.clip(p);
  groundShade(ctx, { x: 0, y: 150, w: W, h: 190 }, SLOPE, { color: '#b8d0ee', far: 0.4 }, SNOW, { bloom: 0 });
  // the slab's toe: a soft step onto the old debris (it's fresh snow lying on top)
  softly(ctx, { x: 0, y: 290, w: W, h: 50 }, (c) => {
    c.fillStyle = rgba('#5a7cc0', 0.3);
    c.beginPath();
    c.moveTo(0, 336);
    c.bezierCurveTo(200, 336, 400, 306, 560, 326);
    c.lineTo(560, 336);
    c.bezierCurveTo(400, 316, 200, 346, 0, 346);
    c.closePath();
    c.fill();
  }, 0.3);
  // the rope team's track down it from the ridge: kicked steps, a blue shadow in each
  for (const [x0, y0, x1, y1] of [
    [432, 160, 410, 190],
    [410, 190, 352, 212],
    [352, 212, 290, 236],
    [290, 236, 225, 262],
    [225, 262, 162, 296],
  ]) {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 9);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      const x = lerp(x0, x1, k) + (i % 2 ? 4 : -4);
      const y = lerp(y0, y1, k);
      const s = 1.6 + (y - 150) * 0.018;
      ctx.fillStyle = rgba('#5a7cc0', 0.45);
      ctx.beginPath();
      ctx.ellipse(x, y, s * 1.6, s * 0.7, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.7);
      ctx.beginPath();
      ctx.ellipse(x - s * 0.5, y + s * 0.5, s * 1.2, s * 0.3, 0, 0, TAU);
      ctx.fill();
    }
  }
  // a few small blocks kicked loose
  for (let i = 0; i < 6; i++) snowBlock(ctx, r, 120 + r() * 320, 190 + r() * 110, 2.5 + r() * 2.5);
  ctx.restore();
}
const SNOW = snowShader({ seed: 5 });

// ——— the feet ———

/** The noon sun on the left and high, the snow's blue bounce from below, a white rim off the glare. */
const SNOW_LIGHT: FootLight = {
  key: { from: [-0.6, -0.9], lit: '#fffaf2', shade: '#8aa0cc' },
  wash: '#f4f8ff',
  bounce: { col: '#d8e8ff', a: 0.4, h: 0.5 },
  rims: [{ from: [-0.7, -0.7], col: '#ffffff', a: 0.55, w: 2 }],
  fade: [320, 262],
};

/** The rope team, top (the last down) to bottom (the lead, nearest): each foot's place at t = 0, its width, its
 *  kind. They come down a step every so often, 14 units over the climb down before the slide. */
const TEAM: { id: string; x: number; y: number; w: number }[] = [
  { id: 'hottub', x: 436, y: 206, w: 76 },
  { id: 'fireside', x: 372, y: 230, w: 82 },
  { id: 'moose', x: 302, y: 254, w: 88 },
  { id: 'snowshoe', x: 226, y: 280, w: 94 },
  { id: 'hiking', x: 146, y: 306, w: 100 },
];
/** Skip on the cornice. */
const SKIP = { id: 'skier', x: 340, y: 137, w: 62 };

interface Parts {
  /** Each team foot (painted once: upright as it comes down, upside down in the snow). */
  team: LitFoot[];
  skip: LitFoot;
  peel: HTMLCanvasElement;
  puffs: HTMLCanvasElement[];
  shade: HTMLCanvasElement[];
}
const partsC = C.slot<Parts>();

/** The giant peel that smacks him: the game's classic wooden peel. */
const PEEL: PeelLook = {
  shape: 'round',
  head: ['#f0c48a', '#d9a066', '#8a5a2a'],
  handle: ['#c08a50', '#6a4220'],
  pattern: 'grain',
  patternColor: '#7a4a22',
  trail: '#f6cf94',
  seed: 'doomsdaypeel',
};
/** The peel drawn at this many texels a unit (its head 108 units across). */
const PEEL_K = 0.6;

function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const team: Parts['team'] = [];
  for (const f of TEAM) {
    const foot = yield* litFootSteps(f.id, pose({ curl: 0.12, wiggle: [0.1, -0.1, 0.1, -0.05, 0.1] }), f.w, { leg: 100, light: SNOW_LIGHT });
    team.push(foot);
  }
  const skip = yield* litFootSteps(SKIP.id, pose({ curl: 0.2 }), SKIP.w, { leg: 100, light: SNOW_LIGHT });
  yield;
  const src = drawPeelSkin(PEEL);
  const [peel, px] = makeCanvas(Math.round(src.width * PEEL_K), Math.round(src.height * PEEL_K));
  px.drawImage(src, 0, 0, peel.width, peel.height);
  yield;
  const puffs = billows('#ffffff', true);
  const shade = billows('#6a86c0', true);
  return (partsC.v = { team, skip, peel, puffs, shade });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the beats ———

const T = {
  swing0: 1.55,
  hit: 2.0,
  land: 2.85,
  crack1: 3.3,
  go: 3.45,
  bury: 5.0,
  clear0: 5.25,
  clear1: 6.4,
  toes0: 6.45,
  reset0: 7.9,
  pop: 8.35,
};

/** The peel's swing: its angle from hanging straight down off its pivot (off the card, up and right). */
const PIVOT = { x: 640, y: -170 };
const ARM = 420;
function peelAngle(t: number): number | null {
  if (t < T.swing0 || t > T.hit + 0.9) return null;
  if (t < T.hit) return lerp(-0.35, 0.86, ((t - T.swing0) / (T.hit - T.swing0)) ** 2);
  if (t < T.hit + 0.18) return lerp(0.86, 1.02, sstep(T.hit, T.hit + 0.18, t));
  return lerp(1.02, -0.35, sstep(T.hit + 0.18, T.hit + 0.9, t));
}

/** Skip: rocking on the cornice's edge, smacked off in a tumbling arc down onto the slope, dizzy there until the slab
 *  takes him; the next skier walking onto the cornice from the right. */
function skipAt(t: number): { x: number; y: number; rot: number; a: number; dizzy: number } | null {
  if (t < T.hit) return { x: SKIP.x + Math.sin(t * w(1.6)) * 1.5, y: SKIP.y, rot: Math.sin(t * w(1.6)) * 0.05, a: 1, dizzy: 0 };
  if (t < T.land) {
    const k = (t - T.hit) / (T.land - T.hit);
    return { x: lerp(SKIP.x, HIT.x, k), y: lerp(SKIP.y, HIT.y, k) - Math.sin(k * Math.PI) * 60, rot: -k * TAU * 1.25, a: 1, dizzy: 0 };
  }
  if (t < T.go + 0.9) {
    // (dizzy on the slope, then swept off down it with the slab, under the powder)
    const s = sstep(T.go, T.go + 0.9, t);
    return { x: HIT.x + s * 30, y: HIT.y + s * 90, rot: -0.25 - s * 3, a: 1 - sstep(T.go + 0.4, T.go + 0.9, t), dizzy: 1 - s };
  }
  if (t > T.reset0) {
    const k = sstep(T.reset0, LOOP - 0.15, t);
    return { x: lerp(600, SKIP.x, k), y: SKIP.y - Math.abs(Math.sin(k * Math.PI * 4)) * 5 * (1 - k), rot: 0, a: 1, dizzy: 0 };
  }
  return null;
}

/** A team foot at t: where it is (it steps down now and then), its lean and squash, and whether it's up (before the
 *  slide, and again once it bursts out of its heap) or buried. */
function teamAt(i: number, t: number): { x: number; y: number; lift: number; tilt: number; sx: number; sy: number; up: boolean } {
  const f = TEAM[i];
  // the climb down: a step every 1.1 s, each one 2.8 units down and a little across, the first at its own beat
  const stepAt = (tt: number) => {
    const ph = tt / 1.1 - i * 0.17;
    const n = Math.floor(ph);
    return Math.max(0, n) + (ph > 0 ? sstep(0.2, 0.7, ph - n) : 0);
  };
  const tt = Math.min(t, T.go);
  const steps = t < T.pop ? stepAt(tt) : 0;
  const x = f.x - steps * 2.2;
  const y = f.y + steps * 2.8;
  const ph = tt / 1.1 - i * 0.17;
  const lift = t < T.go && ph > 0 ? Math.sin(sat(ph - Math.floor(ph)) * Math.PI) * 2.2 : 0;
  // looking up at the crack (a lean back), then a startled hop as the slab goes
  const look = sstep(T.crack1 - 0.2, T.go, t) * (t < T.bury ? 1 : 0);
  const hop = t > T.go && t < T.go + 0.3 ? Math.sin(((t - T.go) / 0.3) * Math.PI) * 6 : 0;
  const pop = since(t, T.pop);
  const bounce = pop < 0.5 ? Math.sin((pop / 0.5) * Math.PI) * 10 * (1 - pop / 0.5) : 0;
  const up = t < T.bury || t >= T.pop;
  return { x, y: y - lift - hop - bounce, lift: 0, tilt: -look * 0.08 + Math.sin(t * w(2.2) + i) * 0.015, sx: 1 + look * 0.03, sy: 1 - look * 0.03 + (hop ? 0.05 : 0), up };
}

/** The crack's progress (0…1 from Skip's landing out to both ends) and the slab's slide (0…1). */
const crackK = (t: number) => (t < T.land ? 0 : sstep(T.land, T.crack1, t));
const slideK = (t: number) => (t < T.go ? 0 : sat((t - T.go) / (T.bury - T.go)) ** 2.2);

// ——— the live drawing ———

function crackLine(ctx: Ctx, k: number, open: number): void {
  if (k <= 0) return;
  // (spreading both ways from the landing point: the segments within k of it)
  const hi = CRACK.findIndex(([x]) => x >= HIT.x);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [col, wd, dy] of [
    ['#ffffff', 2.4 + open * 2, 1.4],
    ['#2a4a8a', 1.6 + open * 3, 0],
  ] as [string, number, number][]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = wd;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(HIT.x, HIT.y + dy);
      const last = dir < 0 ? 0 : CRACK.length - 1;
      const n = Math.abs(last - hi) + 1;
      for (let j = 0; j < n; j++) {
        const idx = hi + dir * j - (dir < 0 ? 1 : 0);
        if (idx < 0 || idx >= CRACK.length) break;
        const kk = (j + 1) / n;
        const [x, y] = CRACK[idx];
        if (kk <= k) ctx.lineTo(x, y + dy);
        else {
          const [px, py] = j ? CRACK[idx - dir] : [HIT.x, HIT.y];
          const f = (k - j / n) * n;
          if (f > 0) ctx.lineTo(lerp(px, x, f), lerp(py, y, f) + dy);
          break;
        }
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The rope between the team, ankle to ankle, sagging. */
function rope(ctx: Ctx, pts: [number, number][], alpha: number[] = []): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < pts.length - 1; i++) {
    // (a stretch of it goes with the feet at its ends, swallowed by the powder)
    const a = Math.min(alpha[i] ?? 1, alpha[i + 1] ?? 1);
    if (a <= 0) continue;
    ctx.globalAlpha = a;
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    for (const [col, wd, dy] of [
      ['#5a1414', 6, 1],
      ['#e23434', 4.2, 0],
      ['#ffb8a8', 1.3, -1],
    ] as [string, number, number][]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = wd;
      ctx.beginPath();
      ctx.moveTo(x0, y0 + dy);
      ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + 10 + dy, x1, y1 + dy);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The avalanche's deposit over the rope team: a long lumpy tongue of churned snow along their line, its crest lit,
 *  its front in the sky's blue, blocks tumbled on it. */
function tongue(ctx: Ctx, a: number): void {
  if (a <= 0) return;
  const x0 = 96;
  const x1 = 480;
  const crest = (x: number) => {
    // (tapering into the slope at both ends)
    const e = sstep(0, 60, Math.min(x - x0, x1 - x));
    return lerp(crest0(x) + 26, crest0(x), e);
  };
  const crest0 = (x: number) => {
    // (through the feet's bases, heaped higher over each)
    let y = 0;
    let wsum = 0;
    for (const f of TEAM) {
      const d = Math.exp(-(((x - f.x) / 50) ** 2));
      y += (f.y + 14 - f.w * 0.36 * d) * (d + 0.05);
      wsum += d + 0.05;
    }
    return y / wsum + (vnoise(x / 14, 2, 91) - 0.5) * 7;
  };
  ctx.save();
  ctx.globalAlpha = a;
  const p = new Path2D();
  p.moveTo(x0, crest(x0) + 30);
  for (let x = x0; x <= x1; x += 4) p.lineTo(x, crest(x));
  for (let x = x1; x >= x0; x -= 8) p.lineTo(x, crest0(x) + 26 + (vnoise(x / 18, 5, 93) - 0.5) * 10 * sstep(0, 60, Math.min(x - x0, x1 - x)));
  p.closePath();
  groundShadow(ctx, 290, crest0(290) + 32, 190, 9, 0.3, '#2a4a8a');
  const g = ctx.createLinearGradient(0, 180, 0, 340);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#dbe6f6');
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  // (its front face, under the crest, turned from the sun)
  ctx.strokeStyle = rgba('#7c9cd4', 0.55);
  ctx.lineWidth = 20;
  ctx.beginPath();
  for (let x = x0; x <= x1; x += 8) ctx.lineTo(x, crest0(x) + 30);
  ctx.stroke();
  const r = rng(17);
  for (let i = 0; i < 22; i++) {
    const x = x0 + 10 + r() * (x1 - x0 - 20);
    snowBlock(ctx, r, x, crest(x) + 6 + r() * 14, (3 + r() * 5) * sstep(0, 50, Math.min(x - x0, x1 - x)), 0.8);
  }
  ctx.restore();
  ctx.restore();
}

/** A heap of avalanche snow over a buried foot: a rounded mound lit on top, the sky's blue in its shade. */
function heap(ctx: Ctx, x: number, y: number, s: number, a: number): void {
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  groundShadow(ctx, x + s * 0.3, y + 2, s * 0.9, s * 0.14, 0.35, '#2a4a8a');
  // (a mound of churned snow: lumps heaped on each other, each lit on its sunward side)
  const r = rng(Math.round(x * 7 + y));
  const lumps: [number, number, number][] = [
    [-0.5, 0.04, 0.36],
    [0.45, 0.05, 0.34],
    [-0.05, -0.06, 0.56],
  ];
  for (const [dx, dy, rr] of lumps) {
    const lx = x + dx * s + (r() - 0.5) * s * 0.1;
    const ly = y + dy * s;
    const rad = rr * s * (0.9 + r() * 0.2);
    const g = ctx.createRadialGradient(lx - rad * 0.45, ly - rad * 0.5, rad * 0.1, lx, ly, rad * 1.05);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#eaf1fa');
    g.addColorStop(1, '#a4bce4');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(lx, ly, rad, rad * 0.78, 0, Math.PI * 1.02, Math.PI * 1.98);
    ctx.lineTo(lx + rad, ly + rad * 0.2);
    ctx.lineTo(lx - rad, ly + rad * 0.2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** A foot upside down in a heap, toes up and wiggling (the splayed pose against the rest), cut off at the heap. */
function toesUp(ctx: Ctx, lf: LitFoot, x: number, y: number, wd: number, k: number, t: number, i: number): void {
  if (k <= 0) return;
  // (the wiggle: a quick shiver and a squash, as if its toes were working)
  const wig = Math.sin(t * w(7) + i * 1.3);
  // (how far out: its toes and a third of the foot at most)
  const out = k * wd * 1.0;
  // (its foot in the heap: the heap is drawn over it after; nothing shows below the heap's foot)
  const top = y - wd * 0.3;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - wd, y - wd * 3, wd * 2, wd * 3);
  ctx.clip();
  ctx.translate(x, top - out);
  ctx.rotate(Math.PI + wig * 0.16);
  drawLitFoot(ctx, lf, { tilt: 0, lift: 0, sx: 1 + wig * 0.04, sy: 1 - wig * 0.04 }, 0, 0, wd);
  ctx.restore();
  // (a few flecks of snow shaken off it)
  if (k > 0.9) {
    ctx.fillStyle = rgba('#ffffff', 0.8);
    for (let j = 0; j < 3; j++) {
      const ph = (t * 2.2 + j / 3 + i * 0.37) % 1;
      ctx.beginPath();
      ctx.arc(x + (j - 1) * wd * 0.35 + wig * 3, top - out - 4 - ph * 14, 1.6 * (1 - ph), 0, TAU);
      ctx.fill();
    }
  }
}

/** The powder cloud: billows born along the slab's front as it pours down, rising and swelling into a wall, lit on
 *  their sunward side with the sky's blue in their shade, then sinking and thinning as it settles. */
interface Billow {
  x: number;
  y: number;
  rad: number;
  a: number;
  img: number;
  /** How high up the wall it is (0 at its foot, 1 at its crown). */
  h: number;
  /** Where it sits on the slope (for drawing it in front of or behind a foot). */
  base: number;
}
/** The powder's front: how far down the slope it has poured (y). */
const frontY = (t: number) => 182 + slideK(t) * 190;

/** The veil of fine powder behind the wall's front, over the slope it has already swept. */
function veil(ctx: Ctx, t: number): void {
  if (t < T.go || t > T.clear1 + 0.3) return;
  const settle = sstep(T.clear0, T.clear1, t);
  const front = frontY(t);
  const vg = ctx.createLinearGradient(0, front - 160, 0, front + 16);
  vg.addColorStop(0, rgba('#eef4fc', 0));
  vg.addColorStop(0.7, rgba('#eef4fc', 0.32 * (1 - settle)));
  vg.addColorStop(0.92, rgba('#f4f8fe', 0.5 * (1 - settle)));
  vg.addColorStop(1, rgba('#f4f8fe', 0));
  ctx.save();
  ctx.beginPath();
  couloir(ctx, 0);
  ctx.clip();
  ctx.fillStyle = vg;
  ctx.fillRect(0, front - 160, W, 176);
  ctx.restore();
}

function billowsAt(t: number): Billow[] {
  const out: Billow[] = [];
  if (t < T.go || t > T.clear1 + 0.3) return out;
  const settle = sstep(T.clear0, T.clear1, t);
  const r = rng(97);
  const N = 64;
  for (let i = 0; i < N; i++) {
    const birth = T.go + (i / N) * (T.bury - T.go) * 0.95 + r() * 0.1;
    const x0 = 120 + r() * 340;
    // (the wall: some billows hug the front, most tower up out of it)
    const rise = (i % 3 === 0 ? 16 : 80) + r() * 70;
    const grow = 28 + r() * 22;
    const age = t - birth;
    if (age < 0) continue;
    const base = frontY(birth) + 22 * age + settle * 70;
    const rad = (14 + grow * Math.min(1.25, age)) * (1 + settle * 0.25);
    const x = x0 + Math.sin(age * 1.3 + i) * 8;
    const y = base - rise * (1 - Math.exp(-age * 1.4));
    const a = Math.min(0.88, age * 4) * (1 - settle) ** 1.3;
    if (a > 0.01) out.push({ x, y, rad, a, img: i % 4, base, h: sat((base - y) / 190) });
  }
  return out;
}

/** One billow of the powder cloud: its shaded body (the sky's blue) under its sunlit face. */
function billow(ctx: Ctx, P: Parts, b: Billow): void {
  // (its foot in the wall's own shadow, its crown in the sun: the lit face smaller and further up-left lower down)
  ctx.globalAlpha = b.a * 0.95;
  ctx.drawImage(P.shade[b.img], b.x - b.rad * 0.8, b.y - b.rad * 0.6, b.rad * 2, b.rad * 2);
  const lit = 0.55 + 0.45 * b.h;
  ctx.globalAlpha = b.a * lit;
  ctx.drawImage(P.puffs[(b.img + 1) % 4], b.x - b.rad * (1.05 + 0.15 * b.h), b.y - b.rad * (1.1 + 0.15 * b.h), b.rad * (1.7 + 0.35 * b.h), b.rad * (1.7 + 0.35 * b.h));
  ctx.globalAlpha = 1;
}

/** Spindrift off the ridge (the wind lifting the loose snow off the cornice and across the slope), and the puffs as
 *  the team burst out of their heaps: both cover the slope being made new. */
function spindrift(ctx: Ctx, P: Parts, t: number): void {
  const s = since(t, T.reset0 - 0.2);
  if (s > 1.3) return;
  const env = sstep(0, 0.6, s) * (1 - sstep(0.85, 1.28, s));
  const r = rng(131);
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const y0 = 120 + r() * 60;
    const sp = 140 + r() * 90;
    const x = 620 - ((s * sp + r() * 300) % 760);
    const rad = 16 + r() * 20;
    ctx.globalAlpha = env * (0.35 + r() * 0.3);
    ctx.drawImage(P.puffs[i % 4], x - rad, y0 - rad * 0.5 + Math.sin(s * 2 + i) * 4, rad * 2.6, rad);
  }
  ctx.restore();
}

function burst(ctx: Ctx, P: Parts, x: number, y: number, s: number, t: number): void {
  const k = since(t, T.pop - 0.05);
  if (k > 0.7) return;
  ctx.save();
  for (let j = 0; j < 6; j++) {
    const a = -Math.PI * (0.15 + (j / 5) * 0.7);
    const d = s * (0.35 + k * 1.0);
    const rad = s * (0.22 + k * 0.35);
    ctx.globalAlpha = (1 - k / 0.7) * 0.75;
    ctx.drawImage(P.puffs[j % 4], x + Math.cos(a) * d - rad, y - s * 0.3 + Math.sin(a) * d * 0.6 - rad, rad * 2, rad * 2);
  }
  ctx.restore();
}

/** The KO star where the peel connects: a jagged burst, white-hot inside, popping and fading. */
function koStar(ctx: Ctx, x: number, y: number, t: number): void {
  const k = t - T.hit;
  if (k < 0 || k > 0.55) return;
  const s = 30 * (0.6 + sstep(0, 0.12, k) * 0.6) * (1 + k * 0.4);
  const a = 1 - sstep(0.3, 0.55, k);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(x, y);
  ctx.rotate(k * 1.5);
  glowFast(ctx, 0, 0, s * 1.6, '#fff4c0', 0.7);
  for (const [col, sc] of [
    ['#e83a1a', 1],
    ['#ffd23f', 0.78],
    ['#fffbe8', 0.45],
  ] as [string, number][]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let j = 0; j < 18; j++) {
      const an = (j / 18) * TAU;
      const rr = s * sc * (j % 2 ? 0.48 : 1) * (j % 4 === 0 ? 1.15 : 1);
      ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#7a1a0a';
  ctx.font = `900 ${Math.round(s * 0.55)}px Fredoka, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.rotate(-k * 1.5 - 0.15);
  ctx.fillText('KO', 0, 1);
  ctx.restore();
}

/** The peel on its swing. */
function peel(ctx: Ctx, P: Parts, t: number): void {
  const a = peelAngle(t);
  if (a === null) return;
  const hx = PIVOT.x - Math.sin(a) * ARM;
  const hy = PIVOT.y + Math.cos(a) * ARM;
  ctx.save();
  ctx.translate(hx, hy);
  // (its handle up towards the pivot, its head out; a motion smear on the fast part of the swing)
  ctx.rotate(a + Math.PI);
  const k = PEEL_K;
  const speed = t < T.hit ? ((t - T.swing0) / (T.hit - T.swing0)) ** 1.5 : 0;
  if (speed > 0.2) {
    for (let j = 1; j <= 3; j++) {
      ctx.save();
      ctx.rotate(-j * 0.05 * speed);
      ctx.globalAlpha = 0.18 * speed;
      ctx.drawImage(P.peel, -PEEL_HEAD.x * k, -PEEL_HEAD.y * k);
      ctx.restore();
    }
  }
  ctx.drawImage(P.peel, -PEEL_HEAD.x * k, -PEEL_HEAD.y * k);
  ctx.restore();
}

/** What the live code draws over the stack (and the still at its moment). */
function scene(ctx: Ctx, t: number): void {
  const P = partsAt();
  // the crack across the slab, opening as it goes
  const slide = slideK(t);
  if (slide < 0.25) crackLine(ctx, crackK(t), sstep(T.crack1, T.go + 0.2, t));
  // the rope team (or their heaps and toes)
  const st = TEAM.map((_, i) => teamAt(i, t));
  const up = st[0].up;
  veil(ctx, t);
  const bl = billowsAt(t);
  if (up && t < T.bury) {
    // (each foot in front of the billows behind it and under those that reach it; swallowed as the front passes)
    rope(
      ctx,
      st.map((s, i) => [s.x + 4, s.y - TEAM[i].w * 0.42]),
      st.map((s) => 1 - sstep(s.y - 30, s.y + 14, frontY(t))),
    );
    const items: [number, () => void][] = bl.map((b) => [b.base, () => billow(ctx, P, b)]);
    st.forEach((s, i) => {
      items.push([
        s.y,
        () => {
          const a = 1 - sstep(s.y - 30, s.y + 14, frontY(t));
          if (a <= 0) return;
          ctx.save();
          ctx.globalAlpha = a;
          groundShadow(ctx, s.x + TEAM[i].w * 0.2, s.y + 1, TEAM[i].w * 0.5, 5, 0.5, '#2a4a8a');
          drawLitFoot(ctx, P.team[i], s, s.x, s.y, TEAM[i].w);
          ctx.restore();
        },
      ]);
    });
    items.sort((a, b) => a[0] - b[0]);
    for (const [, d] of items) d();
  } else if (up) {
    // (out again: the puffs of their bursting from the heaps hide the swap)
    rope(ctx, st.map((s, i) => [s.x + 4, s.y - TEAM[i].w * 0.42]));
    st.forEach((s, i) => {
      groundShadow(ctx, s.x + TEAM[i].w * 0.2, TEAM[i].y + 1, TEAM[i].w * 0.5, 5, 0.5, '#2a4a8a');
      drawLitFoot(ctx, P.team[i], s, s.x, s.y, TEAM[i].w);
    });
  }
  // the heaps where they were buried, the toes coming up out of them
  if (t >= T.bury - 0.2) {
    const ha = t >= T.bury - 0.2 ? sstep(T.clear0 - 0.3, T.clear0 + 0.3, t) * (t > T.pop ? 1 - sstep(T.pop, T.pop + 0.25, t) : 1) : 0;
    TEAM.forEach((f, i) => {
      const bx = f.x - 9 + (i % 2) * 6;
      const by = f.y + 14;
      if (t < T.pop + 0.05) toesUp(ctx, P.team[i], bx + 2, by, f.w, sstep(T.toes0 + i * 0.12, T.toes0 + 0.35 + i * 0.12, t) * ha, t, i);
    });
    tongue(ctx, ha);
    // Skip's ski sticking up out of the debris below them
    const sa = sstep(T.clear0, T.clear0 + 0.6, t) * (1 - sstep(T.reset0 + 0.2, T.reset0 + 0.8, t));
    if (sa > 0 && t >= T.bury) ski(ctx, 300, 328, sa, t);
  }
  TEAM.forEach((f) => burst(ctx, P, f.x, f.y + 6, f.w, t));
  // Skip, dizzy stars over him on the slope
  const sk = skipAt(t);
  if (sk && sk.a > 0) {
    ctx.save();
    ctx.globalAlpha = sk.a;
    // (his shadow on the cornice while he's on it: rocking there, and walking back on at the loop's end, lighter as he
    // hops; it was missing as he walked on, so it popped on at the loop point)
    if (t < T.hit || t > T.reset0) {
      groundShadow(ctx, sk.x + 10, SKIP.y + 1, SKIP.w * 0.4, 3, 0.4 * sat(1 - (SKIP.y - sk.y) / 6), '#2a4a8a');
    }
    ctx.translate(sk.x, sk.y - SKIP.w * 0.5);
    ctx.rotate(sk.rot);
    drawLitFoot(ctx, P.skip, { tilt: 0, lift: 0, sx: 1, sy: 1 }, 0, SKIP.w * 0.5, SKIP.w);
    ctx.restore();
    if (sk.dizzy > 0) dizzy(ctx, sk.x, sk.y - SKIP.w * 1.1, 20, 3, t * w(6), '#ffe066');
  }
  if (!(up && t < T.bury)) for (const b of bl) billow(ctx, P, b);
  koStar(ctx, SKIP.x + 14, SKIP.y - 30, t);
  peel(ctx, P, t);
  spindrift(ctx, P, t);
}

/** Skip's ski: red, its tip curled, standing up out of the snow at an angle, quivering. */
function ski(ctx: Ctx, x: number, y: number, a: number, t: number): void {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(x, y);
  ctx.rotate(0.35 + Math.sin(t * w(9)) * 0.03 * (1 - sstep(T.clear0, T.clear1 + 0.5, t)));
  ctx.fillStyle = '#c81e2a';
  ctx.beginPath();
  ctx.moveTo(-3.5, 0);
  ctx.lineTo(-3.5, -46);
  ctx.quadraticCurveTo(-3.5, -56, 4, -58);
  ctx.lineTo(3.5, -46);
  ctx.lineTo(3.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffcf1a';
  ctx.fillRect(-3.5, -30, 7, 4);
  ctx.fillStyle = rgba('#ffffff', 0.55);
  ctx.fillRect(-3.5, -46, 1.6, 46);
  ctx.restore();
  heap(ctx, x, y + 2, 18, a);
}

/** The still, a moment made for it: the crack open, the powder wall already towering up out of it behind the
 *  team as they look up at it in full colour, Skip dizzy on the slope in front of it. */
function stillMoment(ctx: Ctx): void {
  const P = partsAt();
  crackLine(ctx, 1, 0.9);
  const tw = 4.7;
  const dy = 192 - frontY(tw);
  const bl = billowsAt(tw).map((b) => ({ ...b, y: b.y + dy, base: b.base + dy }));
  for (const b of bl) billow(ctx, P, b);
  const sk = skipAt(3.2)!;
  ctx.save();
  ctx.translate(sk.x, sk.y - SKIP.w * 0.5);
  ctx.rotate(sk.rot);
  drawLitFoot(ctx, P.skip, { tilt: 0, lift: 0, sx: 1, sy: 1 }, 0, SKIP.w * 0.5, SKIP.w);
  ctx.restore();
  dizzy(ctx, sk.x, sk.y - SKIP.w * 1.1, 20, 3, 1.3, '#ffe066');
  const st = TEAM.map((_, i) => teamAt(i, 3.62));
  rope(ctx, st.map((s, i) => [s.x + 4, s.y - TEAM[i].w * 0.42]));
  st.forEach((s, i) => {
    groundShadow(ctx, s.x + TEAM[i].w * 0.2, TEAM[i].y + 1, TEAM[i].w * 0.5, 5, 0.5, '#2a4a8a');
    drawLitFoot(ctx, P.team[i], s, s.x, s.y, TEAM[i].w);
  });
}

export const DOOMSDAY_CARD: CardSceneSpec = {
  id: 'doomsday',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 290, y: 200, r: 110 },
  // (the list row: the cornice, the team on the slope)
  row: { x: 110, y: 110, w: 380, h: 200 },
  budget: 5.4 * 1048576,
  layers: [
    { id: 'sky', depth: 0.95, box: { x: 0, y: 0, w: W, h: 190 }, draw: (ctx) => sky(ctx) },
    { id: 'peaks', depth: 0.95, box: { x: 0, y: 0, w: W, h: 172 }, draw: (ctx) => peaks(ctx) },
    { id: 'slope', depth: 0.6, box: { x: 0, y: 110, w: W, h: H - 110 }, draw: (ctx) => slope(ctx) },
    { id: 'debris', depth: 0.6, box: { x: 0, y: 290, w: W, h: H - 290 }, draw: (ctx, r) => debris(ctx, r) },
    { id: 'ribs', depth: 0.5, box: { x: 0, y: 30, w: W, h: H - 30 }, draw: (ctx) => ribs(ctx) },
    { id: 'cornice', depth: 0.5, box: { x: 60, y: 100, w: 450, h: 100 }, draw: (ctx) => cornice(ctx) },
    { id: 'slab', depth: 0.55, motion: 'sprite', box: { x: 0, y: 150, w: W, h: 200 }, draw: (ctx, r) => slab(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.45, motion: 'sprite', box: { x: 0, y: 0, w: W, h: 350 }, draw: (ctx) => stillMoment(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#e8f0ff', 0.03, { warm: '#fff0d8', cool: '#2a4aa0', a: 0.16 }),
  shade: cardVignette({ frame: 'full' }, 0.4, '#0a1838', 0.5),
};

registerCardScene(DOOMSDAY_CARD, (k) => {
  const moment = k.sprite('moment');
  const slabS = k.sprite('slab');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* partsSteps();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
      // the slab: a jolt as it cracks, sliding off down the couloir under the powder, made new under the spindrift
      const s = slideK(t);
      const jolt = t > T.crack1 && t < T.go ? 2 : 0;
      slabS.y = t < T.reset0 ? jolt + s * 70 : 0;
      slabS.alpha = t < T.go ? 1 : t < T.reset0 ? 1 - sstep(T.go + 0.15, T.go + 0.9, t) : sstep(T.reset0 + 0.1, T.reset0 + 0.7, t);
      if (k.calm) {
        slabS.y = 0;
        slabS.alpha = 1;
      }
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.45));
      scene(ctx, t);
      ctx.restore();
    },
  };
});
