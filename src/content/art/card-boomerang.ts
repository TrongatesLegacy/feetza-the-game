// Boomerang Peel's card (Rare: a still and one idle beat; the Rare gate, BP1, the outback; its feet and scale rebuilt
// in Rare fix run 5, 2026-12-22, to the re-grade's plan). The red centre at sundown: the great rock low on the plain
// under a violet sky, its sunward end blazing, its far end gone plum; a ghost gum white on the dirt at the left. A
// wooden pizza peel, thrown like a boomerang, has flown its loop: in low from the right to bonk Barefoot Bob on the
// ankle (a star, the stars round his head), up and back over the rock, down out of the sky behind the gum and in low
// again, whirling blade first at Pedicure Patty's ankle. Two roster feet, front-on and whole in the frame: Bob ends at
// his rolled jeans cuff, Patty at her sweatband (no leg from the top edge). Every few seconds it lands: a whole turn
// and a lunge, BONK, a white flash, a ring, a star and a puff of flour; she's knocked over and hops, the dust kicks up,
// Bob's star flares again and he reels, and the peel springs back out to rest.
//
// One key: the low sun off the left edge, gold, so everything has a lit left side, a hard terminator and a plum or
// violet shade side, rimmed on the right by the sky's cool blue, and throws its shadow long to the right. Far to near:
// the world (painted once: the sky, the rock, the plain, the trail, the gum, the shadows); Bob and Patty (sprites that
// squash and reel), the peel (a sprite that spins and lunges). Live: the beat (the flash, the ring, the star, the
// flour, the dust).

import { type CardSceneSpec, cardVignette } from '../../art/scene/card';
import { dizzy, shockRing } from '../../art/scene/fx';
import { keyLight } from '../../art/scene/keyLight';
import { type R, glowAt, glowFast } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFoot, terminatorOn } from '../../art/scene/litFoot';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, type RareAmbient, bump, rareLive, rise, spring, squash } from '../../art/scene/rare';
import { STANCES } from '../../art/style/figure';
import { pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, type CardSprite, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#140a16';
/** The plain's horizon (the rock's foot). */
const HY = 200;
/** The rock: its middle, half its length and its height. */
const ROCK = { x: 392, rx: 162, h: 50 };
/** The gum's trunk at the dirt. */
const GUM = { x: 74, y: 228 };
/** The two feet: Patty (next, in the middle) and Bob (already bonked, on the right), soles on the dirt. */
const BOB = { id: 'bob', x: 428, y: 256, w: 90 };
const PATTY = { id: 'patty', x: 330, y: 264, w: 98 };
type Foot = typeof BOB;
/** Where the peel bonked Bob: his ankle's far side (it came in from the right). */
const HIT_BOB: [number, number] = [452, 174];
/** The peel at rest, whirling in at Patty from the left: its blade's middle and the way its blade points (radians). */
const PEEL = { x: 244, y: 170, ang: 0.6 };
/** How far its blade's middle lunges in the beat (into Patty's ankle), and the bonk there. */
const DIVE: [number, number] = [20, 11];
const HIT_PATTY: [number, number] = [288, 196];

/** The key: the low sun just off the left edge, gold; the shade's fill the evening sky's violet. */
const L = keyLight({ x: -110, y: 168, col: '#ffa858', reach: 760, dark: '#1a0c26', fill: '#4a4894', rimCol: '#ffd59a' });
/** The sun's way on the card (towards it), its light on a surface turned that way, and its colour. */
const SUN: [number, number, number] = (() => {
  const v = [-0.98, -0.14, 0.12];
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
})();
const SUNC = hex('#ffc890');
const SKYC = hex('#6a70c0');

// ——— the sky ———

const skyStops: [number, RGB][] = [
  [0, hex('#0c1440')],
  [0.4, hex('#28307a')],
  [0.68, hex('#6a4c8c')],
  [0.86, hex('#d07a6a')],
  [1, hex('#ffb870')],
];
function skyAt(t: number): RGB {
  for (let i = 1; i < skyStops.length; i++) {
    if (t <= skyStops[i][0]) {
      const [a, ca] = skyStops[i - 1];
      const [b, cb] = skyStops[i];
      return lerp3(ca, cb, smooth(0, 1, (t - a) / (b - a)));
    }
  }
  return skyStops[skyStops.length - 1][1];
}

/** The sky: violet overhead to a gold band on the horizon, hottest towards the sun; long thin clouds lit pink-gold
 *  from under; a few first stars at the top right. */
function skyPx(x: number, y: number, o: Float32Array): void {
  let c = skyAt(y / HY);
  const ds = Math.hypot((x + 60) * 0.7, (y - 196) * 1.6);
  c = add3(c, hex('#ffb060'), 0.55 * Math.exp(-ds / 170));
  c = add3(c, hex('#fff0c0'), 0.35 * Math.exp(-ds / 60));
  // clouds: long streaks
  const band = smooth(30, 60, y) * (1 - smooth(110, 150, y));
  const n = fbm(x / 150 + 3, y / 9, 4) + 0.12 * fbm(x / 30, y / 4, 2);
  const cl = smooth(0.58, 0.74, n) * band;
  if (cl > 0) {
    // lit from under by the sun: gold-pink on the left, rose-violet to the right, a darker crown
    const under = smooth(-3, 4, (vnoise(x / 150 + 3, (y + 4) / 9) - vnoise(x / 150 + 3, y / 9)) * 30);
    const lit = lerp3(hex('#ffc08a'), hex('#c87a9a'), smooth(0, 520, x));
    const top = lerp3(hex('#7a5a90'), hex('#4a3a78'), smooth(0, 520, x));
    c = lerp3(c, lerp3(top, lit, 0.35 + 0.65 * under), cl * 0.9);
  }
  // stars: the darker sky only
  const sx = Math.floor(x / 3);
  const sy = Math.floor(y / 3);
  const h = hash(sx + 911, sy + 37);
  if (h > 0.985 && y < 90 && x > 220) {
    const k = (1 - y / 90) * smooth(220, 400, x) * (h - 0.985) * 66 * (1 - cl);
    c = add3(c, hex('#eef0ff'), k);
  }
  put(o, c);
}

/** The far ranges along the horizon: low hazy domes, violet, lit gold on their sunward slopes. */
function rangeTop(x: number): number {
  return HY - 4 - 9 * fbm(x / 70 + 11, 0.5, 3) - 8 * Math.max(0, Math.sin((x - 470) / 26)) * smooth(440, 480, x);
}

// ——— the rock ———

function rockProfile(x: number): number {
  const u = (x - ROCK.x) / ROCK.rx;
  if (Math.abs(u) >= 1) return 0;
  const s = (1 - Math.abs(u) ** 3.2) ** 0.42;
  // a steeper, higher sunward end; the far end sloping off; a little roughness along its crest
  return ROCK.h * s * (1 + 0.1 * -u) + 1.6 * (fbm(x / 16, 2, 3) - 0.5);
}

/** A gully: a groove down the rock's face. Its depth across x (−1 in its floor) and its walls' slope. */
const GULLIES = [196, 214, 236, 252, 270, 291, 312, 330, 350, 372, 393, 412, 436, 452, 470];
function gully(x: number, y: number): [number, number] {
  let d = 0;
  let s = 0;
  for (const [i, gx] of GULLIES.entries()) {
    const w = 2.2 + hash(i, 4) * 2.2;
    const wig = gx + 3 * (vnoise(i * 7, y / 9) - 0.5);
    const t = (x - wig) / w;
    const fade = smooth(0, 0.4, (HY - y) / ROCK.h) * (0.5 + 0.5 * hash(i, 9));
    const e = Math.exp(-t * t);
    d -= e * fade;
    s += 2 * t * e * fade / w;
  }
  return [d, s];
}

/** The rock: a long red dome, its sunward end and face blazing gold-orange, a hard terminator, its far end plum in the
 *  shade, gullies down its flanks (a lit wall and a shaded one), strata, caves at its foot, a gold rim on its crest. */
function rockPx(x: number, y: number, o: Float32Array): void {
  const hgt = rockProfile(x);
  if (hgt <= 0) return;
  const top = HY - hgt;
  if (y < top - 1) return;
  const a = smooth(top - 0.6, top + 0.6, y);
  const u = (x - ROCK.x) / ROCK.rx;
  const v = Math.min(1, (HY - y) / Math.max(1, hgt));
  // its normal: across like a flattened barrel, up near its crest
  const us = Math.sign(u) * Math.abs(u) ** 1.3;
  const [gd, gs] = gully(x, y);
  let nx = us * 1.5 + gs * 0.5;
  let ny = -(v ** 3) * 0.8;
  const nz = Math.max(0.05, 1 - Math.abs(us) * 0.6);
  const nl = Math.hypot(nx, ny, nz);
  nx /= nl;
  ny /= nl;
  const d = nx * SUN[0] + ny * SUN[1] + (nz / nl) * SUN[2];
  // the terminator: hard, a few units wide
  const lit = smooth(-0.03, 0.07, d) * (0.5 + 0.75 * Math.max(0, d));
  // the rock's own colour: red ochre, banded strata, a fine grain, darker in the gullies
  const strata = 0.86 + 0.14 * Math.sin((y + x * 0.18) / 2.6 + fbm(x / 30, y / 12, 3) * 5);
  const grain = 0.78 + 0.42 * fbm(x / 4, y / 2.5, 3);
  let alb = mul3(lerp3(hex('#c4502a'), hex('#d8683a'), fbm(x / 60, y / 20, 2)), strata * grain);
  alb = mul3(alb, 1 + gd * 0.25);
  // the caves at its foot: dark hollows with a lit lower lip
  for (const [cx, cy, cw] of [[226, 190, 9], [284, 192, 6], [398, 188, 11], [450, 191, 7]] as const) {
    const q = ((x - cx) / cw) ** 2 + ((y - cy) / (cw * 0.5)) ** 2;
    if (q < 1) alb = mul3(alb, 0.25 + 0.5 * q);
    else if (q < 1.6 && y > cy) alb = mul3(alb, 1.15);
  }
  let c: RGB = [
    (alb[0] / 255) * (SKYC[0] * 0.5 + SUNC[0] * 1.25 * lit),
    (alb[1] / 255) * (SKYC[1] * 0.5 + SUNC[1] * 1.25 * lit),
    (alb[2] / 255) * (SKYC[2] * 0.5 + SUNC[2] * 1.25 * lit),
  ];
  // its crest's gold rim where the sun catches it, and the haze at its foot
  c = add3(c, hex('#ffd08a'), smooth(2.2, 0, y - top) * lit * 0.8);
  c = lerp3(c, hex('#b86a7a'), 0.22 * smooth(HY - 18, HY, y));
  put(o, c, a);
}

// ——— the plain ———

/** The dirt's bumps (for the sun's raking light). */
const dirtH = (x: number, y: number) => {
  const z = 80 / (y - HY + 6);
  return fbm((x - 280) * (z / 22) * 0.25 + 50, (z * 14) * 0.9, 4);
};

/** The plain: red dirt and sand in the raking last light, lit gold near the horizon on the sun's side, darker towards
 *  us, its bumps lit on their sunward sides; pebbles; the rock's shadow lying out to its right. */
function groundPx(x: number, y: number, o: Float32Array): void {
  const z = 80 / (y - HY + 6);
  const t = (y - HY) / (H - HY);
  const h0 = dirtH(x, y);
  const slope = (dirtH(x - 1.2, y) - h0) * 10;
  const sand = fbm(x * z * 0.012 + 7, z * 1.6, 3);
  let alb = lerp3(hex('#b04424'), hex('#d0784a'), smooth(0.45, 0.75, sand));
  // pebbles (bigger near us): a dark speck with a lit top-left
  const ps = 2 + 6 * (1 - Math.min(1, z / 6));
  const pi = Math.floor(x / ps);
  const pj = Math.floor(y / (ps * 0.55));
  const ph = hash(pi + 300, pj);
  if (ph > 0.94) {
    const cx = (pi + 0.5) * ps;
    const cy = (pj + 0.5) * ps * 0.55;
    const q = ((x - cx) / (ps * 0.3)) ** 2 + ((y - cy) / (ps * 0.18)) ** 2;
    if (q < 1) alb = mul3(alb, x < cx - ps * 0.06 ? 1.35 : 0.55);
  }
  alb = mul3(alb, 0.86 + 0.28 * fbm(x * z * 0.09 + 3, y * 0.6, 3));
  const lit = Math.max(0.15, 0.55 + slope * 0.9);
  const near = 1 - 0.45 * smooth(0.25, 1, t);
  let c: RGB = [
    (alb[0] / 255) * (SKYC[0] * 0.45 + SUNC[0] * lit * near),
    (alb[1] / 255) * (SKYC[1] * 0.45 + SUNC[1] * lit * near),
    (alb[2] / 255) * (SKYC[2] * 0.45 + SUNC[2] * lit * near),
  ];
  // the sun's glow on the plain towards it, and the rock's shadow thrown long to the right of it
  c = add3(c, hex('#ffa060'), 0.35 * Math.exp(-Math.hypot(x / 2.4, (y - HY) * 1.5) / 60));
  const sh = smooth(ROCK.x + ROCK.rx - 30, ROCK.x + ROCK.rx + 10, x) * (1 - smooth(4, 16, y - HY));
  c = mul3(c, 1 - 0.4 * sh);
  // the haze on the horizon
  c = lerp3(c, hex('#d0807a'), 0.35 * (1 - smooth(0, 14, y - HY)));
  put(o, c);
}

function world(ctx: Ctx, r: R): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: HY + 2 }, skyPx);
  // the far ranges
  pixels(ctx, { x: 0, y: HY - 30, w: W, h: 32 }, (x, y, o) => {
    const t = rangeTop(x);
    if (y < t - 1) return;
    const a = smooth(t - 0.6, t + 0.6, y);
    const lit = smooth(1.5, -1.5, rangeTop(x + 2) - rangeTop(x - 2));
    put(o, lerp3(hex('#5c4a8a'), hex('#c07888'), 0.25 + 0.4 * lit * smooth(560, 0, x)), a);
  });
  pixels(ctx, { x: 0, y: HY - 2, w: W, h: H - HY + 2 }, groundPx);
  pixels(ctx, { x: ROCK.x - ROCK.rx - 2, y: HY - ROCK.h * 1.25, w: ROCK.rx * 2 + 4, h: ROCK.h * 1.25 + 1 }, rockPx, 2);
  // the sun's haze lying along the horizon
  glowAt(ctx, -40, HY - 6, 220, '#ffb060', 0.35, 0.3);
  // the flight's far loop: up from Bob, back over the rock and down out of the sky behind the gum
  trail(ctx, r, LOOP, 0.5, 0.35);
  trail(ctx, r, OVER, 0.35, 0.55);
  gum(ctx, r);
  tufts(ctx, r);
  // the feet's shadows: long to the right of each, a firm contact under it
  for (const f of [BOB, PATTY]) {
    longShadow(ctx, f.x + f.w * 0.1, f.y, f.w * 1.5, f.w * 0.1, 0.55);
    L.contact(ctx, f.x + 2, f.y + 2, f.w * 0.52, f.w * 0.09, 1);
    L.contact(ctx, f.x + 2, f.y + 1, f.w * 0.4, f.w * 0.045, 1);
    L.contact(ctx, f.x + 2, f.y, f.w * 0.3, f.w * 0.02, 1);
  }
  // the peel's shadow on the dirt under it, thrown right
  longShadow(ctx, PEEL.x - 50, 262, 100, 5, 0.5);
  // its near stretches: in low to Bob's ankle, and in low again to the peel
  trail(ctx, r, IN, 0.3, 0.6);
  trail(ctx, r, BACK, 0.55, 1);
}

/** A shadow lying long across the dirt to the right of (x, y), away from the low sun. */
function longShadow(ctx: Ctx, x: number, y: number, len: number, h: number, a: number): void {
  ctx.save();
  const g = ctx.createLinearGradient(x, 0, x + len, 0);
  g.addColorStop(0, rgba(L.dark, a));
  g.addColorStop(0.6, rgba(L.dark, a * 0.5));
  g.addColorStop(1, rgba(L.dark, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x + len * 0.45, y + h * 0.2, len * 0.55, h, 0.02, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ——— the trail ———

type P = [number, number];
const bez = (p: P[], t: number): P => {
  const m = 1 - t;
  return [m ** 3 * p[0][0] + 3 * m * m * t * p[1][0] + 3 * m * t * t * p[2][0] + t ** 3 * p[3][0], m ** 3 * p[0][1] + 3 * m * m * t * p[1][1] + 3 * m * t * t * p[2][1] + t ** 3 * p[3][1]];
};
/** The peel's spin centre (a little behind its blade's middle): where the trail runs into it. */
const pivot = (): P => [PEEL.x - Math.cos(PEEL.ang) * 30, PEEL.y - Math.sin(PEEL.ang) * 30];
/** The boomerang's flight: thrown in low from off the right, bonking Bob's ankle, up and round behind the gum, back
 *  high over the rock and down out of the sky at the left, then in low at Patty: where the peel is now. */
const IN: P[] = [
  [590, 240],
  [540, 214],
  [500, 190],
  HIT_BOB,
];
const LOOP: P[] = [HIT_BOB, [520, 150], [490, 40], [330, 42]];
const OVER: P[] = [
  [330, 38],
  [170, 40],
  [40, 62],
  [60, 116],
];
const BACK: P[] = [[60, 116], [76, 150], [140, 132], pivot()];

/** A stretch of the trail: a gold ribbon with a white-hot core, wider and brighter towards the peel, sparkles. */
function trail(ctx: Ctx, r: R, p: P[], a0: number, a1: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  const N = 48;
  for (const [w, col, a] of [
    [22, '#ff9a40', 0.14],
    [11, '#ffc870', 0.35],
    [5, '#fff0c0', 0.75],
    [1.8, '#ffffff', 0.95],
  ] as const) {
    for (let i = 0; i < N; i++) {
      const [x0, y0] = bez(p, i / N);
      const [x1, y1] = bez(p, (i + 1) / N);
      const k = a0 + (a1 - a0) * (i / N);
      ctx.strokeStyle = rgba(col, a * k);
      ctx.lineWidth = w * (0.45 + k * 0.7);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }
  ctx.restore();
  for (let i = 0; i < 18; i++) {
    const t = r();
    const [x, y] = bez(p, t);
    const k = a0 + (a1 - a0) * t;
    glowFast(ctx, x + (r() - 0.5) * 14, y + (r() - 0.5) * 14, 2 + k * 3, '#fff4d0', 0.75 * k);
  }
}

// ——— the gum and the spinifex ———

/** The ghost gum: a white trunk forking up, lit gold down its sunward side with a hard terminator to the sky's blue,
 *  olive leaf clouds lit gold on their left, its shadow long on the dirt. */
function gum(ctx: Ctx, r: R): void {
  const { x, y } = GUM;
  longShadow(ctx, x + 10, y + 1, 150, 5, 0.5);
  L.contact(ctx, x, y + 1, 10, 3, 0.9);
  const limb = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w0: number, w1: number) => {
    const n = 16;
    const q = (t: number): P => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1];
    for (const [dx, col, k] of [
      [0, INK, 1.3],
      [0, '#8a8cb8', 1],
      [-0.28, '#f4ecdc', 0.5],
      [-0.42, '#ffd49a', 0.22],
    ] as const) {
      for (let i = 0; i < n; i++) {
        const [ax, ay] = q(i / n);
        const [bx, by] = q((i + 1) / n);
        const w = (w0 + (w1 - w0) * (i / n)) * 2;
        ctx.strokeStyle = col;
        ctx.lineWidth = w * k;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ax + dx * w, ay);
        ctx.lineTo(bx + dx * w, by);
        ctx.stroke();
      }
    }
  };
  limb(x, y, x - 5, 196, x - 1, 160, 6, 4.6);
  limb(x - 1, 164, x - 8, 128, x - 32, 104, 4, 1.8);
  limb(x - 1, 164, x + 8, 124, x + 26, 96, 4, 1.8);
  limb(x + 14, 126, x + 30, 112, x + 50, 104, 2.2, 1.1);
  // leaf clouds: olive clumps, dark under, lit gold-green on their sunward tops
  for (const [cx, cy, s] of [[x - 36, 98, 24], [x + 28, 88, 27], [x + 54, 98, 17], [x - 6, 80, 21], [x + 4, 104, 15]] as const) {
    for (let i = 0; i < 10; i++) {
      const lx = cx + (r() - 0.5) * s * 1.4;
      const ly = cy + (r() - 0.5) * s * 0.55;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(lx, ly, s * 0.42 + 1.2, s * 0.27 + 1.2, 0, 0, TAU);
      ctx.fill();
    }
  }
  for (const [cx, cy, s] of [[x - 36, 98, 24], [x + 28, 88, 27], [x + 54, 98, 17], [x - 6, 80, 21], [x + 4, 104, 15]] as const) {
    for (let i = 0; i < 10; i++) {
      const lx = cx + (r() - 0.5) * s * 1.4;
      const ly = cy + (r() - 0.5) * s * 0.55;
      ctx.fillStyle = '#2e3e3a';
      ctx.beginPath();
      ctx.ellipse(lx, ly, s * 0.42, s * 0.27, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#5a6a3e';
      ctx.beginPath();
      ctx.ellipse(lx - s * 0.06, ly - s * 0.05, s * 0.32, s * 0.18, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#e8c870', 0.75);
      ctx.beginPath();
      ctx.ellipse(lx - s * 0.18, ly - s * 0.1, s * 0.16, s * 0.08, -0.3, 0, TAU);
      ctx.fill();
    }
  }
}

/** Spinifex: a few hummocks, small and far along the horizon, a couple nearer at the sides; spiky, lit gold on their
 *  sunward tips, a dark base, a long shadow to the right. */
function tufts(ctx: Ctx, r: R): void {
  const spots: [number, number, number][] = [];
  for (let i = 0; i < 26; i++) spots.push([r() * W, HY + 3 + r() * 16, 3 + r() * 4]);
  spots.push([40, 262, 22], [92, 284, 16], [520, 276, 24], [488, 236, 12], [70, 226, 10], [190, 274, 10]);
  spots.sort((a, b) => a[1] - b[1]);
  for (const [x, y, s] of spots) {
    if ((Math.abs(x - BOB.x) < 60 || Math.abs(x - PATTY.x) < 60) && y > 236) continue;
    longShadow(ctx, x, y + 1, s * 3.4, s * 0.22, 0.45);
    ctx.fillStyle = '#3a2a1e';
    ctx.beginPath();
    ctx.ellipse(x, y, s * 1.05, s * 0.3, 0, 0, TAU);
    ctx.fill();
    ctx.lineCap = 'round';
    const n = Math.round(10 + s);
    for (let j = 0; j < n; j++) {
      const a = -Math.PI / 2 + ((j / (n - 1)) - 0.5) * 2.2 + (r() - 0.5) * 0.2;
      const len = s * (0.8 + r() * 0.5);
      const sunward = Math.cos(a) < -0.1;
      ctx.strokeStyle = sunward ? '#d8b860' : j % 2 ? '#6a6a3a' : '#8a7a44';
      ctx.lineWidth = Math.max(0.7, s * 0.09);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * s * 0.3, y);
      ctx.lineTo(x + Math.cos(a) * len * 1.1, y + Math.sin(a) * len * 0.9);
      ctx.stroke();
    }
  }
}

// ——— the feet ———

/** A foot's light: the sun's gold on its left with a rim, the sky's violet in its shade and a cool rim on its right,
 *  the red dirt's bounce under it; its skin gone just under the top of its band (a sock top ends it, whole in the
 *  frame: no leg from the top edge). */
function footLight(f: Foot): FootLight {
  const from = L.towards(f.x, f.y - f.w * 0.6);
  return {
    key: { from, lit: '#ffdcae', shade: '#7c76c0' },
    wash: '#fff2e6',
    bounce: { col: '#e0603a', a: 0.3, h: 0.3 },
    rims: [
      { from, col: '#ffc070', a: 1, w: 5.5 },
      { from: [0.85, -0.45], col: '#a8b8ff', a: 1, w: 4.5 },
    ],
    fade: f === BOB ? [349, 336] : [363, 350],
  };
}
/** Each band's bottom and its height (design units over the sole), up the shin over the ankle so the foot reads as a
 *  foot and a leg, not a bottle: Bob's jeans rolled into a cuff, Patty's sweatband. Each ends its leg (the skin or
 *  the jeans gone just under its top, the `fade` above). */
const BAND = { bob: { from: 314, h: 36 }, patty: { from: 328, h: 36 } };

/** A leg's half-width and centre at `ly` card units above the sole (before any lean), read off its canvas. */
function legSpan(f: LitFoot, ly: number): [number, number] {
  const row = Math.max(0, Math.round(f.oy - ly * f.k));
  const px = f.canvas.getContext('2d')!.getImageData(0, row, f.canvas.width, 1).data;
  let l = -1;
  let r = -1;
  for (let i = 0; i < f.canvas.width; i++) {
    if (px[i * 4 + 3] > 120) {
      if (l < 0) l = i;
      r = i;
    }
  }
  if (l < 0) return [0, 0];
  return [(r - l + 1) / 2 / f.k, ((l + r + 1) / 2 - f.ox) / f.k];
}

/** A band round a leg at `ly` card units above the sole, `h` tall: the front half of a ring seen from a little below,
 *  lit from the left (the sun) with a hard split, the cool rim on its right. `fill(u, v)` its colour across and up. */
function band(ctx: Ctx, f: LitFoot, ly: number, h: number, puff: number, fill: (u: number, v: number) => RGB): void {
  const [hw, cx] = legSpan(f, ly + h * 0.3);
  const r = hw + puff;
  const bow = 3.2;
  const S = 2;
  const x0 = Math.floor(cx - r - 1);
  const y0 = Math.floor(-ly - h - 1);
  const img = ctx.createImageData(Math.ceil(r * 2 + 3) * S, Math.ceil(h + bow + 3) * S);
  for (let j = 0; j < img.height; j++) {
    for (let i = 0; i < img.width; i++) {
      const x = x0 + (i + 0.5) / S;
      const y = y0 + (j + 0.5) / S;
      const u = (x - cx) / r;
      if (Math.abs(u) >= 1) continue;
      const c = Math.sqrt(1 - u * u);
      const top = -ly - h + bow * c;
      const bot = -ly + bow * c;
      if (y < top - 1.2 || y > bot + 1.2 || Math.abs(u) > 1 - 0.3 / r) continue;
      const q = (j * img.width + i) * 4;
      if (y < top || y > bot || Math.abs(u) > 1 - 1.4 / r) {
        img.data[q] = 20;
        img.data[q + 1] = 10;
        img.data[q + 2] = 22;
        img.data[q + 3] = 255;
        continue;
      }
      const v = (bot - y) / (bot - top);
      const k = smooth(-0.1, 0.1, -u * 0.8 + c * 0.25) * (0.55 + 0.45 * c);
      const base = fill(u, v);
      const lit: RGB = [255, 222, 176];
      const sh: RGB = [104, 96, 170];
      let col: RGB = [
        (base[0] * (sh[0] + (lit[0] - sh[0]) * k)) / 255,
        (base[1] * (sh[1] + (lit[1] - sh[1]) * k)) / 255,
        (base[2] * (sh[2] + (lit[2] - sh[2]) * k)) / 255,
      ];
      col = mul3(col, 0.74 + 0.26 * Math.sin(Math.PI * Math.min(1, Math.max(0, v))) ** 0.5);
      col = add3(col, hex('#ffc070'), smooth(-0.75, -0.97, u) * 0.6);
      col = add3(col, hex('#98a8ff'), smooth(0.75, 0.97, u) * 0.45);
      img.data[q] = Math.min(255, col[0]);
      img.data[q + 1] = Math.min(255, col[1]);
      img.data[q + 2] = Math.min(255, col[2]);
      img.data[q + 3] = 255;
    }
  }
  const [cv, cc] = makeCanvas(img.width, img.height);
  cc.putImageData(img, 0, 0);
  ctx.drawImage(cv, x0, y0, img.width / S, img.height / S);
  cv.width = cv.height = 0;
}

/** Bob's jeans rolled up into a thick cuff: denim twill, the paler inside turned out on top, a fold, orange stitching. */
function denim(u: number, v: number): RGB {
  const tw = 0.9 + 0.12 * Math.sin((u * 40 + v * 12) * 2.2);
  let c: RGB = mul3(v > 0.38 ? hex('#cfe0f8') : hex('#86a8dc'), tw);
  if (Math.abs(v - 0.38) < 0.05) c = mul3(c, 0.55);
  if (Math.abs(v - 0.2) < 0.035 && Math.floor((u + 1) * 26) % 2 === 0) c = lerp3(c, hex('#e89a40'), 0.8);
  return c;
}

/** Patty's terry sweatband: white loops, a teal and a pink stripe. */
function terry(u: number, v: number): RGB {
  const loops = hash(Math.floor((u + 1) * 40), Math.floor(v * 9)) * 0.16;
  let c: RGB = mul3(hex('#f6f2ec'), 0.88 + loops);
  if (Math.abs(v - 0.27) < 0.13) c = mul3(hex('#1ab8b0'), 0.92 + loops);
  if (Math.abs(v - 0.73) < 0.13) c = mul3(hex('#ff4a8a'), 0.92 + loops);
  return c;
}

const STANCE = {
  bob: { tilt: 0.07, sx: 1, sy: 1, lift: 0 },
  patty: { tilt: -0.04, sx: 1, sy: 1, lift: 0 },
};

/** A foot standing on the dirt: the roster's own at 2× texels, inked, a hard terminator down its shade side, its band
 *  ending it. Bob gets his bonk: a star at his ankle and stars going round his head. */
function foot(ctx: Ctx, f: Foot, pose: keyof typeof STANCES, fill: (u: number, v: number) => RGB): void {
  const res = Math.min(3, Math.max(2, pxPerUnit(ctx)));
  const lf = litFoot(f.id, STANCES[pose].pose, f.w, { leg: f === BOB ? 150 : 160, light: footLight(f), res });
  terminatorOn(lf.canvas, { at: 0.55, soft: 0.04, depth: 0.62, shade: [0.5, 0.48, 0.86], lift: 0.4, far: 'right' });
  const st = f === BOB ? STANCE.bob : STANCE.patty;
  // a bold ink outline: its silhouette stamped round it in ink, then it
  const [sc, sx] = makeCanvas(lf.canvas.width, lf.canvas.height);
  sx.drawImage(lf.canvas, 0, 0);
  sx.globalCompositeOperation = 'source-in';
  sx.fillStyle = INK;
  sx.fillRect(0, 0, lf.canvas.width, lf.canvas.height);
  const inked: LitFoot = { ...lf, canvas: sc };
  for (let a = 0; a < 12; a++) drawLitFoot(ctx, inked, st, f.x + Math.cos((a / 12) * TAU) * 2.2, f.y + Math.sin((a / 12) * TAU) * 2.2, f.w);
  sc.width = sc.height = 0;
  drawLitFoot(ctx, lf, st, f.x, f.y, f.w);
  const k = f.w / 220;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(st.tilt);
  const b = f === BOB ? BAND.bob : BAND.patty;
  band(ctx, lf, b.from * k, b.h * k, f === BOB ? 5 : 3, fill);
  ctx.restore();
  lf.canvas.width = lf.canvas.height = 0;
  if (f === BOB) {
    bonkStar(ctx, HIT_BOB[0], HIT_BOB[1], 17, 0);
    // (his dizzy stars: their own still-only sprite, so live they circle: boomerangAmbient)
  }
}

/** A comic impact star: a jagged burst, white-hot in its heart to gold, inked, its spikes thrown out round it. */
function bonkStar(ctx: Ctx, x: number, y: number, s: number, rot: number): void {
  glowAt(ctx, x, y, s * 1.7, '#ffd070', 0.4);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const pts: P[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const rr = i % 2 ? s * 0.48 : s * (0.95 + 0.18 * Math.sin(i * 2.7));
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  const path = () => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
  };
  path();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.4, '#fff4b0');
  g.addColorStop(1, '#ffb030');
  ctx.fillStyle = g;
  path();
  ctx.fill();
  // its spikes: short strokes thrown out between its points
  ctx.strokeStyle = '#fff4c8';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * s * 1.25, Math.sin(a) * s * 1.25);
    ctx.lineTo(Math.cos(a) * s * 1.7, Math.sin(a) * s * 1.7);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the peel ———

/** A rounded box's signed distance (half sizes bx, by; corner r). */
function sdBox(x: number, y: number, bx: number, by: number, r: number): number {
  const qx = Math.abs(x) - bx + r;
  const qy = Math.abs(y) - by + r;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r;
}
const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
/** The handle's end (local units behind the blade's middle) and its radius. */
const HANDLE = { from: -44, to: -112, r: 5 };
/** The peel's shape in its own frame (the blade's middle at 0, +x out to its front edge): a broad flat blade with a
 *  rounded front and square shoulders narrowing to its neck, a long round handle with a knob and a hang hole. */
function peelSd(x: number, y: number): number {
  const blade = sdBox(x - 2, y, 34, 31, x > 0 ? 17 : 8);
  // its neck: the shoulders narrowing to the handle
  const t = Math.min(1, Math.max(0, (-x - 30) / 18));
  const hw = 26 + (7 - 26) * t;
  const neck = Math.max(Math.abs(y) - hw, x + 30, -x - 50);
  const hx = Math.min(HANDLE.from, Math.max(HANDLE.to, x));
  const handle = Math.hypot(x - hx, y) - HANDLE.r * (1 + 0.25 * smooth(HANDLE.to + 10, HANDLE.to, x));
  const hole = 2 - Math.hypot(x - (HANDLE.to + 6), y);
  return Math.max(smin(smin(blade, neck, 6), handle, 5), hole);
}

/** The peel at (cx, cy) with its blade pointing `ang`: per pixel, worn beech, its grain along its length; the flat blade
 *  facing us lit gold towards the sun's side, its bevelled edges catching the sun on the left and the sky's blue on the
 *  right; the handle round with a hard terminator; flour dusted on the blade, scorch at its front edge; inked. */
function peelPx(cx: number, cy: number, ang: number) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  // the sun's way in the peel's own frame
  const slx = SUN[0] * ca + SUN[1] * sa;
  const sly = -SUN[0] * sa + SUN[1] * ca;
  return (x: number, y: number, o: Float32Array): void => {
    const dx = x - cx;
    const dy = y - cy;
    const lx = dx * ca + dy * sa;
    const ly = -dx * sa + dy * ca;
    const d = peelSd(lx, ly);
    if (d > 1.6) return;
    if (d > 0) {
      put(o, hex(INK), smooth(1.6, 0.9, d));
      return;
    }
    const e = 0.9;
    const gx = (peelSd(lx + e, ly) - peelSd(lx - e, ly)) / (2 * e);
    const gy = (peelSd(lx, ly + e) - peelSd(lx, ly - e)) / (2 * e);
    const onHandle = lx < HANDLE.from + 2 && Math.abs(ly) < HANDLE.r * 1.4;
    // the wood: beech, grain running along its length, a few darker lines
    const warp = fbm(lx / 40, ly / 10, 3) * 3;
    const gr = fbm(lx / 70, ly / 2.4 + warp, 4);
    let alb = lerp3(hex('#c48848'), hex('#e8b878'), smooth(0.3, 0.75, gr));
    alb = mul3(alb, 0.92 + 0.08 * Math.sin(ly * 1.7 + warp * 4));
    if (Math.abs(Math.sin(ly * 0.55 + warp * 2.2)) < 0.05) alb = mul3(alb, 0.78);
    let lit: number;
    if (onHandle) {
      // round: its normal across it, a hard split to the shade
      const nyy = Math.max(-1, Math.min(1, ly / HANDLE.r));
      const nzz = Math.sqrt(1 - nyy * nyy);
      const dd = nyy * sly + nzz * 0.5;
      lit = 0.35 + 0.95 * smooth(-0.05, 0.08, dd) * (0.6 + 0.4 * dd);
      alb = mul3(alb, 0.92);
    } else {
      // the flat blade, lit more towards the sun's side; its bevel along the edges
      const side = (lx * slx + ly * sly) / 40;
      lit = 0.95 + 0.25 * side;
      const bev = smooth(-4.5, -0.6, d);
      const face = gx * slx + gy * sly;
      lit += bev * face * 0.9;
      // scorch along the front edge and in patches; flour dusted over the middle
      const sc = smooth(10, 30, lx) * smooth(0.5, 0.72, fbm(lx / 12 + 5, ly / 12, 3));
      alb = lerp3(alb, hex('#4a2410'), sc * 0.75 + smooth(-3, 0, d) * smooth(20, 34, lx) * 0.5);
      const fl = smooth(0.45, 0.7, fbm(lx / 16 + 9, ly / 16 + 2, 3)) * (1 - smooth(10, 30, Math.hypot(lx + 4, ly)));
      alb = lerp3(alb, hex('#f4ecdc'), fl * 0.45 + (hash(Math.floor(lx * 2.2), Math.floor(ly * 2.2)) > 0.94 ? 0.5 : 0) * (1 - smooth(16, 30, Math.hypot(lx, ly))));
    }
    let c: RGB = [(alb[0] / 255) * (SKYC[0] * 0.42 + SUNC[0] * lit), (alb[1] / 255) * (SKYC[1] * 0.42 + SUNC[1] * lit), (alb[2] / 255) * (SKYC[2] * 0.42 + SUNC[2] * lit)];
    // its rims: the sun's gold on the edges facing it, the sky's blue on the far ones
    const rimS = smooth(-2.6, -0.2, d) * Math.max(0, gx * slx + gy * sly);
    const rimF = smooth(-2.2, -0.2, d) * Math.max(0, -(gx * slx + gy * sly));
    c = add3(c, hex('#ffd49a'), rimS * 0.9);
    c = add3(c, hex('#8ea0ff'), rimF * 0.45);
    put(o, c);
  };
}

/** The peel at rest (the sprite), with the whirl round it: thin arcs swept the way it spins. */
function peel(ctx: Ctx): void {
  const { x, y, ang } = PEEL;
  // the whirl: arcs round its spin centre (a little behind the blade)
  const ox = x - Math.cos(ang) * 30;
  const oy = y - Math.sin(ang) * 30;
  ctx.save();
  ctx.lineCap = 'round';
  for (const [rx, a0, a1, w, al] of [
    [80, 2.3, 3.3, 2.4, 0.5],
    [74, 0.4, 1.3, 2, 0.4],
    [64, -1.0, -0.2, 1.6, 0.35],
  ] as const) {
    ctx.strokeStyle = rgba('#fff4d8', al);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.ellipse(ox, oy, rx, rx * 0.5, ang, a0, a1);
    ctx.stroke();
  }
  ctx.restore();
  glowAt(ctx, x, y, 70, '#ffc070', 0.22);
  pixels(ctx, { x: x - 110, y: y - 94, w: 162, h: 146 }, peelPx(x, y, ang), 2);
}

/** Bob's dizzy stars: the ring's middle over his cuff and its width, and the box round it. */
const DIZZY = { x: BOB.x + 2, y: BOB.y - BOB.w * 1.74, r: 32 };
const DIZZY_BOX = { x: DIZZY.x - DIZZY.r - 12, y: DIZZY.y - DIZZY.r * 0.3 - 12, w: DIZZY.r * 2 + 24, h: DIZZY.r * 0.6 + 24 };

/** A peel sprite's box. */
const PEEL_BOX = { x: PEEL.x - 112, y: PEEL.y - 96, w: 166, h: 150 };

export const BOOMERANG_CARD: CardSceneSpec = {
  id: 'boomerang',
  frame: 'window',
  motion: 'idle',
  focus: { x: 340, y: 180, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'bob', motion: 'sprite', box: { x: 366, y: 76, w: 118, h: 190 }, draw: (ctx) => foot(ctx, BOB, 'struck', denim) },
    // the stars round Bob's head as the still holds them (live they circle: boomerangAmbient)
    { id: 'dizzy', motion: 'sprite', stillOnly: true, box: DIZZY_BOX, draw: (ctx) => dizzy(ctx, DIZZY.x, DIZZY.y, DIZZY.r, 3, 0.6, '#ffe066') },
    { id: 'patty', motion: 'sprite', box: { x: 270, y: 84, w: 124, h: 188 }, draw: (ctx) => foot(ctx, PATTY, 'awe', terry) },
    { id: 'peel', motion: 'sprite', box: PEEL_BOX, draw: (ctx) => peel(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.18, cool: 0.2, sat: 0.08 }),
  shade: cardVignette({ frame: 'window' }, 0.34, '#0c0618', 0.5),
};

// ——— the ambient: what keeps moving between the bonks (loops never pause) ———

const LOOP_S = 5.2;
const h01 = (i: number, j: number): number => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Draw in a sprite's frame (as the card draws it: about its pivot, moved, turned, scaled), so what rides on it moves
 *  with it. */
function inSprite(ctx: Ctx, sp: CardSprite, fn: () => void): void {
  const [px, py] = sp.pivot;
  ctx.save();
  ctx.translate(px + sp.x, py + sp.y);
  ctx.rotate(sp.rotation);
  ctx.scale(sp.scaleX, sp.scaleY);
  ctx.translate(-px, -py);
  fn();
  ctx.restore();
}
/** A sprite's alpha at a card point (sampled from its image on a coarse grid, through its placing): 0 where it isn't. */
function coverOf(k: CardLive, id: string, s: CardSprite, step = 3): (x: number, y: number) => number {
  const { img, box } = k.image(id);
  const gw = Math.ceil(box.w / step);
  const gh = Math.ceil(box.h / step);
  let a: Uint8Array | null = null;
  return (x, y) => {
    if (!a) {
      const [c, g] = makeCanvas(gw, gh);
      g.drawImage(img, 0, 0, gw, gh);
      const d = g.getImageData(0, 0, gw, gh).data;
      c.width = c.height = 0;
      a = new Uint8Array(gw * gh);
      for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
    }
    const [px, py] = s.pivot;
    const dx = x - px - s.x;
    const dy = y - py - s.y;
    const cs = Math.cos(-s.rotation);
    const sn = Math.sin(-s.rotation);
    const lx = (dx * cs - dy * sn) / s.scaleX + px;
    const ly = (dx * sn + dy * cs) / s.scaleY + py;
    const gx = Math.floor((lx - box.x) / step);
    const gy = Math.floor((ly - box.y) / step);
    if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) return 0;
    return a[gy * gw + gx] / 255;
  };
}
/** Glints running along the near stretches of the trail the way the peel flew (in from the right to Bob; in low from
 *  the gum to the peel), kept off the feet and the peel where the trail runs into them. */
const GLINTS = Array.from({ length: 16 }, (_, i) => ({ path: i % 2 ? IN : BACK, ph: h01(i, 1), c: 1 + (i % 2), off: (h01(i, 2) - 0.5) * 8, r: 2 + h01(i, 3) * 2, tw: 3 + Math.floor(h01(i, 4) * 4) }));
/** Dust blowing low across the plain from the left (the evening breeze off the sun), lit gold. */
const DUST = Array.from({ length: 26 }, (_, i) => ({ y: 210 + h01(i, 11) * 72, ph: h01(i, 12), c: 1 + Math.floor(h01(i, 13) * 2), bob: 1 + (i % 3), amp: 2 + h01(i, 14) * 4, r: 0.9 + h01(i, 15) * 1.3 }));
/** Whether (x, y) is behind a foot or the peel (the dust and the glints pass behind them). */
function behind(x: number, y: number): boolean {
  if (Math.abs(x - BOB.x) < 48 && y > 100 && y < BOB.y + 4) return true;
  if (Math.abs(x - PATTY.x) < 52 && y > 100 && y < PATTY.y + 4) return true;
  return false;
}

/** The ambient: the stars keep circling Bob's head; the peel hangs in its whirl, bobbing and rocking as it flies in;
 *  glints keep running along the trail the way it flew; dust blows low across the plain in the sun. The bonk rides on
 *  top. */
function boomerangAmbient(k: CardLive): RareAmbient {
  const bob = k.sprite('bob');
  const pl = k.sprite('peel');
  // (the peel's alpha where it is now, over its soft glow: the dust and the glints pass behind the peel)
  const peelCover = coverOf(k, 'peel', pl);
  const glints = k.calm ? GLINTS.slice(0, 6) : GLINTS;
  const dust = k.calm ? DUST.slice(0, 9) : DUST;
  return {
    update(p) {
      // hanging in its flight: a slow bob and rock on top of the beat's lunge (none at rest)
      pl.y += 2.6 * Math.sin(TAU * 2 * p);
      pl.x += 1.2 * Math.sin(TAU * 2 * p + 1.3);
      pl.rotation += 0.05 * Math.sin(TAU * 3 * p + 0.4);
    },
    draw(ctx, p) {
      // the dust, behind the feet
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const d of dust) {
        const q = (((p * d.c + d.ph) % 1) + 1) % 1;
        const x = -20 + q * (W + 40);
        const y = d.y + Math.sin(TAU * d.bob * p + d.ph * TAU) * d.amp - q * 10;
        if (behind(x, y) || peelCover(x, y) > 0.3) continue;
        // lit by the low sun from the left, fading where it comes round
        const a = 0.7 * Math.sin(Math.PI * q) ** 0.6 * (1 - 0.5 * (x / W));
        ctx.fillStyle = rgba('#ffd8a0', a);
        ctx.beginPath();
        ctx.arc(x, y, d.r, 0, TAU);
        ctx.fill();
      }
      // the glints along the trail
      for (const g of glints) {
        const q = (((p * g.c + g.ph) % 1) + 1) % 1;
        // the near end only, faded out before the trail runs into Bob or the peel
        const t = q * (g.path === IN ? 0.72 : 0.82);
        const [x, y] = bez(g.path, t);
        const gx = x + g.off;
        const gy = y + g.off * 0.6;
        if (behind(gx, gy) || peelCover(gx, gy) > 0.3) continue;
        const a = Math.sin(Math.PI * q) * (0.6 + 0.4 * Math.sin(TAU * g.tw * p + g.ph * TAU));
        if (a < 0.02) continue;
        glowFast(ctx, gx, gy, g.r * 2.4, '#fff4d0', a);
      }
      ctx.restore();
      // the stars round Bob's head (riding on him as he reels)
      inSprite(ctx, bob, () => dizzy(ctx, DIZZY.x, DIZZY.y, DIZZY.r, 3, 0.6 + TAU * 3 * p, '#ffe066'));
    },
  };
}

registerCardScene(
  BOOMERANG_CARD,
  rareLive({
    loop: LOOP_S,
    at: 2.0,
    dur: 2.6,
    sprites: { bob: 1, patty: 1, peel: 1 },
    ambient: boomerangAmbient,
    setup(k) {
      const bob = k.sprite('bob');
      const pat = k.sprite('patty');
      const pl = k.sprite('peel');
      bob.pivot = [BOB.x, BOB.y];
      pat.pivot = [PATTY.x, PATTY.y];
      pl.pivot = [PEEL.x - Math.cos(PEEL.ang) * 30, PEEL.y - Math.sin(PEEL.ang) * 30];
      /** The bonk: when the peel lands on her (of the beat). */
      const HIT = 0.3;
      let uu = -1;
      return {
        beat(u) {
          uu = u;
          // the peel: a whole whirling turn as it closes in on her, the lunge, BONK, and back out to rest
          const v = Math.max(0, (u - HIT) / (1 - HIT));
          const go = u < HIT ? smooth(0.04, HIT, u) ** 1.6 : Math.max(0, 1 - smooth(HIT, 0.8, u)) - 0.12 * spring(v, 2, 0.15) * smooth(1, 0.7, u);
          pl.x = DIVE[0] * go;
          pl.y = DIVE[1] * go;
          pl.rotation = TAU * smooth(0.04, HIT, u);
          // Patty: knocked over to the right off her toes, a hop, rung back to rest
          pat.rotation = u < HIT ? 0 : 0.2 * spring(v, 3, 0.05);
          squash(pat, u < HIT ? 0 : spring(v, 4, 0.05), 0.16);
          pat.y = -bump(Math.max(0, (v - 0.05) / 0.95), 0.25) * 10;
          // Bob: his bonk flares again, and he reels
          const vb = Math.max(0, (u - HIT - 0.06) / (1 - HIT - 0.06));
          bob.rotation = -0.1 * spring(vb, 3, 0.08);
          squash(bob, 0.6 * spring(vb, 4, 0.08), 0.12);
          bob.y = -bump(vb, 0.25) * 6;
        },
        rest() {
          uu = -1;
        },
        draw(ctx) {
          const u = uu;
          if (u < 0) return;
          const [hx, hy] = HIT_PATTY;
          // the dive's whoosh: streaks behind the peel as it comes down
          const sw = bump(u, 0.7) * (u < HIT ? smooth(0.06, 0.2, u) : 1 - smooth(HIT, HIT + 0.08, u));
          if (sw > 0) {
            ctx.save();
            ctx.lineCap = 'round';
            for (let i = 0; i < 4; i++) {
              ctx.strokeStyle = rgba('#fff4d8', 0.55 * sw);
              ctx.lineWidth = 2.4 - i * 0.4;
              ctx.beginPath();
              ctx.moveTo(PEEL.x - 70 + i * 6, PEEL.y - 24 + i * 16);
              ctx.lineTo(PEEL.x + pl.x - 20, PEEL.y + pl.y - 24 + i * 16);
              ctx.stroke();
            }
            ctx.restore();
          }
          if (u < HIT - 0.02) return;
          const v = (u - HIT + 0.02) / (1 - HIT + 0.02);
          // BONK: a white flash (on over 0.05 s), a gold ring going out, a star, a puff of flour off the blade
          const f = rise(v, 0.03) * (1 - smooth(0.04, 0.4, v));
          glowFast(ctx, hx, hy, 120 * f + 10, '#ffffff', 0.9 * f);
          glowFast(ctx, hx, hy, 40, '#ffe080', 0.7 * f);
          const ring = smooth(0, 0.5, v);
          shockRing(ctx, hx, hy + 8, 20 + 70 * ring, 7 + 22 * ring, '#ffd060', 0.9 * rise(v, 0.04) * (1 - ring));
          const st = rise(v, 0.04) * (1 - smooth(0.25, 0.55, v));
          if (st > 0) {
            ctx.save();
            ctx.globalAlpha = st;
            bonkStar(ctx, hx - 4, hy - 4, 22 + 10 * f, v * 0.6);
            ctx.restore();
          }
          // flour off the blade: pale puffs drifting out and fading
          const fp = rise(v, 0.05) * (1 - smooth(0.2, 0.75, v));
          for (let i = 0; i < 7; i++) {
            const a = -Math.PI * 0.95 + (i / 6) * Math.PI * 0.9;
            const d = 14 + 46 * smooth(0, 0.7, v) * (0.7 + 0.3 * Math.sin(i * 3.1));
            glowAt(ctx, hx + Math.cos(a) * d, hy - 6 + Math.sin(a) * d * 0.6, 9 + 10 * v, '#fff6e8', 0.55 * fp);
          }
          // the dust kicked up off the dirt as she's knocked and lands again
          const dv = smooth(0.05, 0.6, v);
          const da0 = rise(v, 0.08) * (1 - smooth(0.35, 0.9, v));
          for (let i = 0; i < 6; i++) {
            const side = i % 2 ? 1 : -1;
            const d = 18 + 40 * dv * (0.6 + 0.4 * ((i * 7) % 5) / 4);
            glowAt(ctx, PATTY.x + side * d, PATTY.y - 4 - 10 * dv * (0.5 + (i % 3) * 0.3), 12 + 10 * dv, '#e8a878', 0.5 * da0, 0.6);
          }
          // Bob's star flares again
          const bf = rise(v, 0.06) * (1 - smooth(0.1, 0.5, v));
          glowFast(ctx, HIT_BOB[0], HIT_BOB[1], 50, '#fff0c0', 0.6 * bf);
          if (bf > 0) {
            ctx.save();
            ctx.globalAlpha = bf;
            bonkStar(ctx, HIT_BOB[0], HIT_BOB[1], 17 + 9 * bf, 0.3);
            ctx.restore();
          }
          // stars round her head too, fading in and out again
          const da = rise(v, 0.12) * (1 - smooth(0.7, 1, v));
          if (da > 0) {
            ctx.save();
            ctx.globalAlpha = da;
            dizzy(ctx, PATTY.x + 2, PATTY.y - PATTY.w * 1.78 + pat.y, 30, 3, v * TAU, '#ffe066');
            ctx.restore();
          }
        },
      };
    },
  }),
);
