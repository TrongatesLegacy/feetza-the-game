// Pepper Spray's card (Rare: a still and one idle beat; the gate's PS6, the pepper field, re-pitched in the Rare pilot's
// re-check: the low sun backlighting a pepper cloud, the brightest thing, rimming the feet; painted in Rare batch 20,
// 2026-12-17). The card stuns the feet round a smack now and then, so: a pepper plantation in Kerala at golden hour, the
// harvest drying on woven mats. A gust has lifted a cloud of pepper off the mats and rolled it over three feet standing
// on the front mat, and they sneeze and freeze: each jolted mid-sneeze, a puff of pepper blasted off the mat at its
// toes, dizzy stars circling its ankle. Every few seconds the sneeze ripples along them again, left to right.
//
// Lit with the kit's lighting pass (keyLight): the one light is the low sun behind the cloud. The cloud is shaded per
// texel as a volume (its density marched towards the sun), so its thin edges blaze and its thick heart is a warm dusk;
// the feet are lit on the side we see by the cloud's warm bounce (from above and in front), rimmed gold by the sun
// behind, and split by the kit's hard terminator down their far sides. The pepper vines on their standards and the
// mats of black peppercorns are the dark behind the feet.
//
// Far to near: the sky and the sun, the far plantation, the mats and the red earth, the cloud (its lower part; still);
// the three feet, each with its stars and its puff (sprites that jolt); the cloud over their legs (a still piece in a
// box, so each leg rises into the cloud inside the frame, never from the top edge). Live: the gust's specks, the
// sneezes' flashes (top).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot, terminatorOn } from '../../art/scene/litFoot';
import { RARE_BUDGET, ambientMotes, bump, rareLive, spring } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { STANCES, type StanceId } from '../../art/style/figure';
import { pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#140608';

/** The sun, low behind the cloud. */
const SUN: [number, number] = [292, 58];
/** The plantation's foot (the horizon behind the mats). */
const HORIZON = 174;

const L = keyLight({ x: SUN[0], y: SUN[1], col: '#ffb040', reach: 250, dark: '#1c0a14', fill: '#4a3a6a', hot: '#fff8e0', rimCol: '#ffe0a0' });

/** The three feet: their soles, widths, stances and which side is away from the light. */
const FEET: { id: string; x: number; y: number; w: number; st: StanceId; far: 'left' | 'right'; tilt: number }[] = [
  { id: 'baby', x: 172, y: 266, w: 96, st: 'flinch', far: 'left', tilt: 0.05 },
  { id: 'patty', x: 292, y: 258, w: 92, st: 'struck', far: 'right', tilt: -0.04 },
  { id: 'flipflop', x: 412, y: 268, w: 96, st: 'awe', far: 'right', tilt: -0.06 },
];
/** Where a foot's ankle is (its foot frame's top) at its stance. */
const ankleY = (f: (typeof FEET)[number]): number => f.y - (STANCES[f.st].lift + 250) * (f.w / 220);

/** The cloud over the legs, painted above the feet: a box drawn once and only there (the world's cloud leaves it out). */
const VEIL = { x: 112, y: 76, w: 360, h: 84 };
/** The cloud's lower edge over the feet (it thins out to nothing here, so the legs come out of it softly). */
const SKIRT = 144;

// ——— noise ———

function hash(i: number, j: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function vnoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbm(x: number, y: number, oct = 4): number {
  let s = 0;
  let a = 0.5;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    s += vnoise(x, y) * a;
    n += a;
    a *= 0.5;
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 9.7;
  }
  return s / n;
}

// ——— the pepper cloud: a density field shaded as a volume ———

/** A billow of the cloud: a ball of dust (centre, radius), how near it is (z, card units towards us) and how thick. */
interface Puff {
  x: number;
  y: number;
  r: number;
  z: number;
  a: number;
}

/** The cloud's billows, laid along its path: up off the mats at the left, swelling as it rolls over the feet and away
 *  right; a thin fringe along its top round the sun; a skirt of billows hanging over the legs. */
const PUFFS: Puff[] = (() => {
  const out: Puff[] = [];
  const path: [number, number, number][] = [
    [36, 226, 14],
    [52, 196, 20],
    [80, 160, 26],
    [124, 128, 32],
    [184, 108, 40],
    [256, 98, 42],
    [336, 96, 44],
    [416, 100, 44],
    [496, 104, 42],
    [580, 110, 40],
  ];
  let n = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const [x0, y0, r0] = path[i];
    const [x1, y1, r1] = path[i + 1];
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (i < 3 ? 12 : 24));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      const r = r0 + (r1 - r0) * t;
      for (let k = 0; k < 2; k++) {
        n++;
        const off = (hash(n, 601) - 0.5) * 2;
        out.push({ x: x + (hash(n, 602) - 0.5) * 20, y: y + off * r * 0.45, r: r * (0.62 + hash(n, 603) * 0.4), z: off * r * 0.4 + hash(n, 604) * 10, a: 1 });
      }
    }
  }
  // the thin fringe along its top, the sun through it
  for (let i = 0; i < 16; i++) {
    const x = 150 + i * 26 + hash(i, 611) * 12;
    out.push({ x, y: 66 - Math.exp(-(((x - SUN[0]) / 110) ** 2)) * 10 + hash(i, 612) * 10, r: 16 + hash(i, 613) * 10, z: -30, a: 0.5 });
  }
  // the skirt over the legs: billows hanging low over each foot, in front, a thick one above each so the leg's top is
  // deep in the dust
  for (let i = 0; i < 3; i++) {
    const fx = [172, 292, 412][i];
    out.push({ x: fx - 14, y: 100, r: 30, z: 34, a: 1 }, { x: fx + 14, y: 96, r: 28, z: 32, a: 1 });
    for (let k = 0; k < 3; k++) out.push({ x: fx - 26 + k * 26 + hash(i * 4 + k, 621) * 8, y: SKIRT - 34 + hash(i * 4 + k, 622) * 10, r: 20 + hash(i * 4 + k, 623) * 8, z: 40 + k, a: 1 });
  }
  // and between the feet it drifts a little lower, in wisps
  for (const x of [232, 352, 470]) out.push({ x, y: SKIRT - 8, r: 18, z: 10, a: 0.7 });
  return out;
})();

/** The cloud at (x, y): its coverage (`o[0]`), its surface's normal towards us (`o[1..3]`, blended over the billows in
 *  front) and how thick it is there (`o[4]`). */
function cloudAt(x: number, y: number, o: number[]): void {
  // ragged edges drawn out along the wind
  const jx = x + (fbm(x / 26, y / 9, 3) - 0.5) * 12;
  const jy = y + (fbm(x / 26 + 5.1, y / 7 + 1.7, 3) - 0.5) * 9;
  let c = 0;
  let wsum = 0;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  let th = 0;
  let top = -1e9;
  for (const p of PUFFS) {
    const dx = jx - p.x;
    const dy = (jy - p.y) * 1.15;
    const q = (dx * dx + dy * dy) / (p.r * p.r);
    if (q >= 1.6) continue;
    const e = Math.sqrt(q);
    const soft = (e < 0.78 ? 1 : e > 1.14 ? 0 : (1 - (e - 0.78) / 0.36) ** 1.3) * p.a;
    c = 1 - (1 - c) * (1 - soft * 0.85);
    if (q < 1) {
      const hz = Math.sqrt(1 - q);
      const h = p.z + p.r * hz;
      top = Math.max(top, h);
      // a soft maximum: the front billow's normal, blended into the ones just behind it
      const wgt = Math.exp((h - top) / 2.5) * soft;
      wsum += wgt;
      nx += (dx / p.r) * wgt;
      ny += (dy / p.r) * wgt;
      nz += hz * wgt;
      th += hz * wgt;
    }
  }
  // over the feet it thins out downwards, so each leg dissolves into the dust rather than ending at an edge
  // (the underside's edge slopes down to the left along the cloud's rise off the mats, so the billows there keep their
  // own underside rather than meeting a column cut)
  const edge =
    SKIRT + (fbm(x / 22, 3.3, 3) - 0.5) * 30 + Math.max(0, Math.sin(x / 9 + fbm(x / 40, 9, 2) * 6)) * 10 + Math.max(0, 140 - x) * 1.3;
  // its underside broken into wisps and curls hanging down round the legs
  const t = Math.min(1, Math.max(0, (edge - y) / 34));
  const fade = t * t * (3 - 2 * t);
  o[0] = Math.min(1, c * 1.15) * fade;
  if (wsum > 0) {
    const l = Math.hypot(nx, ny, nz) || 1;
    o[1] = nx / l;
    o[2] = ny / l;
    o[3] = nz / l;
    o[4] = th / wsum;
  } else {
    o[1] = o[2] = 0;
    o[3] = 0.3;
    o[4] = 0.1;
  }
}

/** The cloud at k texels a unit, shaded per texel: each billow a ball of dust lit from behind by the sun (a hot rim on
 *  the edges facing it, light through its thin parts), the cloud between it and the sun shading it, the sky's violet on
 *  the tops, the dust's umber in the shade, streaks along the wind. */
function cloudCanvas(k: number, only: boolean): HTMLCanvasElement {
  const gs = 2;
  const gw = Math.ceil(W / gs) + 1;
  const gh = Math.ceil(H / gs) + 1;
  const C = new Float32Array(gw * gh);
  const o = [0, 0, 0, 0, 0];
  for (let j = 0; j < gh; j++) {
    for (let i = 0; i < gw; i++) {
      cloudAt(i * gs, j * gs, o);
      C[j * gw + i] = o[0];
    }
  }
  const at = (x: number, y: number): number => {
    const fx = x / gs;
    const fy = y / gs;
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    if (i < 0 || j < 0 || i >= gw - 1 || j >= gh - 1) return 0;
    const u = fx - i;
    const v = fy - j;
    const p = j * gw + i;
    return C[p] * (1 - u) * (1 - v) + C[p + 1] * u * (1 - v) + C[p + gw] * (1 - u) * v + C[p + gw + 1] * u * v;
  };
  const w = Math.ceil(W * k);
  const h = Math.ceil(H * k);
  const [cv, cg] = makeCanvas(w, h);
  const img = cg.createImageData(w, h);
  const d = img.data;
  const SH = [76, 38, 28];
  const SKY = [120, 86, 104];
  const SUNC = [255, 186, 98];
  for (let j = 0; j < h; j++) {
    const y = (j + 0.5) / k;
    for (let i = 0; i < w; i++) {
      const x = (i + 0.5) / k;
      if (inVeil(x, y, only ? 2 : -2) !== only) continue;
      if (at(x, y) <= 0 && at(x + 6, y) <= 0 && at(x - 6, y) <= 0 && at(x, y + 6) <= 0 && at(x, y - 6) <= 0) continue;
      cloudAt(x, y, o);
      const a = o[0];
      if (a <= 0.003) continue;
      const [, nx, ny, nz, thick] = o;
      const sx = SUN[0] - x;
      const sy = SUN[1] - y;
      const sl = Math.hypot(sx, sy) || 1;
      const ux = sx / sl;
      const uy = sy / sl;
      let tau = 0;
      const jit = hash(i, j + 77);
      for (let s = 1; s <= 8; s++) {
        const t = (s - jit) * 7;
        if (t > sl) break;
        tau += at(x + ux * t, y + uy * t);
      }
      const Ts = Math.exp(-tau * 0.2);
      const phase = 0.5 + 2.4 * Math.exp(-sl / 110) + 0.9 * Math.exp(-sl / 200);
      // the sun behind: the edges facing it blaze, it shines through where the dust is thin
      const ndl = nx * ux * 0.9 + ny * uy * 0.9 - nz * 0.35;
      const rim = Math.max(0, ndl + 0.18) ** 1.8 * 3.2;
      const through = (1 - thick) ** 2.5 * 1.2 + (1 - a) * 1.2 + 0.22;
      // streaks along the wind in the dust's own brightness
      const streak = 0.78 + 0.44 * fbm(x / 40 + (fbm(x / 80, y / 30, 2) - 0.5) * 2, y / 5, 3);
      const li = (rim + through) * Ts * phase * streak;
      const skyK = Math.max(0, -ny) * nz * 0.28;
      const sh = (0.72 + 0.28 * nz) * streak;
      let r = SH[0] * sh + SKY[0] * skyK + SUNC[0] * li;
      let g = SH[1] * sh + SKY[1] * skyK + SUNC[1] * li;
      let b = SH[2] * sh + SKY[2] * skyK + SUNC[2] * li * 0.85;
      // past white, towards the sun's hot white (a soft shoulder, not a clip)
      const m = Math.max(r, g, b);
      if (m > 225) {
        const t = Math.min(1, (m - 225) / 220);
        r += (255 - r) * t;
        g += (248 - g) * t;
        b += (226 - b) * t;
      }
      const q = (j * w + i) * 4;
      d[q] = Math.min(255, r);
      d[q + 1] = Math.min(255, g);
      d[q + 2] = Math.min(255, b);
      d[q + 3] = Math.round(a * 255);
    }
  }
  cg.putImageData(img, 0, 0);
  return cv;
}

/** Whether (x, y) is in the veil's box grown by `m` (a margin either side of its edge is shaded for both layers). */
function inVeil(x: number, y: number, m: number): boolean {
  return x > VEIL.x - m && x < VEIL.x + VEIL.w + m && y > VEIL.y - m && y < VEIL.y + VEIL.h + m;
}

/** The cloud, all of it but the veil's box (`only`: just the veil's box). Each shades only its own texels. */
function cloud(ctx: Ctx, only = false): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const cv = cloudCanvas(k, only);
  ctx.save();
  ctx.beginPath();
  if (only) ctx.rect(VEIL.x, VEIL.y, VEIL.w, VEIL.h);
  else {
    ctx.rect(0, 0, W, H);
    ctx.rect(VEIL.x + VEIL.w, VEIL.y, -VEIL.w, VEIL.h);
  }
  ctx.clip('evenodd');
  ctx.drawImage(cv, 0, 0, W, H);
  // peppercorns tumbling in it, black against the glow, a few glinting gold
  for (let i = 0; i < 160; i++) {
    const t = hash(i, 901);
    const x = 20 + t * 540 + (hash(i, 902) - 0.5) * 30;
    const y = 214 - Math.min(1, t * 2.2) * 120 + (hash(i, 903) - 0.5) * (50 + t * 40);
    const r = 0.8 + hash(i, 904) * 1.4;
    ctx.fillStyle = rgba('#1a0c0a', 0.75);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    if (hash(i, 905) > 0.6) {
      const [tx, ty] = L.towards(x, y);
      ctx.fillStyle = rgba('#ffd890', 0.85);
      ctx.beginPath();
      ctx.arc(x + tx * r * 0.5, y + ty * r * 0.5, r * 0.45, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  cv.width = cv.height = 0;
}

// ——— the sky and the plantation ———

function sky(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON);
  g.addColorStop(0, '#5a3a5e');
  g.addColorStop(0.35, '#c8705a');
  g.addColorStop(0.7, '#f4a860');
  g.addColorStop(1, '#ffd890');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HORIZON + 4);
  // the sun: a white-hot disc in a wide gold haze
  glowAt(ctx, SUN[0], SUN[1], 220, '#ffb040', 0.55);
  glowAt(ctx, SUN[0], SUN[1], 70, '#ffe8b0', 0.8);
  ctx.fillStyle = '#fffbf0';
  ctx.beginPath();
  ctx.arc(SUN[0], SUN[1], 17, 0, TAU);
  ctx.fill();
  // far hills in the haze, lower and bluer away
  for (const [y0, col, amp, f] of [
    [146, '#c07a68', 10, 0.011],
    [158, '#9a5a5a', 7, 0.017],
  ] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, HORIZON + 2);
    for (let x = 0; x <= W; x += 5) ctx.lineTo(x, y0 - Math.sin(x * f + y0) * amp - fbm(x / 40, y0) * amp);
    ctx.lineTo(W, HORIZON + 2);
    ctx.closePath();
    ctx.fill();
  }
}

/** A pepper vine's heart-shaped leaf at (x, y), r across, turned `rot`; `rimA` 0…1 how much the sun rims it. */
function leaf(ctx: Ctx, x: number, y: number, r: number, rot: number, body: string, rimA: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, r * 0.9);
  ctx.bezierCurveTo(-r * 1.1, r * 0.1, -r * 0.7, -r * 0.9, 0, -r * 0.45);
  ctx.bezierCurveTo(r * 0.7, -r * 0.9, r * 1.1, r * 0.1, 0, r * 0.9);
  ctx.fillStyle = body;
  ctx.fill();
  if (rimA > 0.02) {
    ctx.strokeStyle = rgba('#ffd890', rimA);
    ctx.lineWidth = Math.max(0.6, r * 0.18);
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, -r * 0.35);
    ctx.bezierCurveTo(-r * 0.5, -r * 0.95, 0, -r * 0.6, 0, -r * 0.45);
    ctx.bezierCurveTo(0, -r * 0.6, r * 0.5, -r * 0.95, r * 0.75, -r * 0.35);
    ctx.stroke();
  }
  ctx.restore();
}

/** A pepper standard: a straight trunk with the vine climbing it, a column of heart leaves with spikes of green and red
 *  berries hanging, silhouetted against the sun and rimmed gold. `depth` 0 near … 1 far (lighter, hazier, smaller). */
function standard(ctx: Ctx, x: number, top: number, base: number, wide: number, depth: number, seed: number): void {
  const haze = mix('#1a1a10', '#a86058', depth * 0.85);
  const trunk = mix('#120c0a', '#9a5850', depth * 0.85);
  // the trunk
  ctx.fillStyle = trunk;
  ctx.fillRect(x - wide * 0.12, top, wide * 0.24, base - top);
  // the foliage hugging it, thicker in the middle, leaves overlapping
  const n = Math.round((base - top) / (5 + depth * 6) * (1.2 - depth * 0.5));
  for (let i = 0; i < n * 6; i++) {
    const u = hash(i, seed);
    const y = top + u * (base - top - 8);
    const bulge = Math.sin(Math.min(1, (y - top) / (base - top) * 1.3) * Math.PI) * 0.6 + 0.4;
    const lx = x + (hash(i, seed + 1) - 0.5) * wide * bulge * 1.5;
    const r = (3.2 + hash(i, seed + 2) * 2.6) * (1 - depth * 0.45);
    const [tx] = L.towards(lx, y);
    const rimA = (1 - depth) * 0.6 * Math.max(0, 0.4 + tx * (lx - x) / wide);
    leaf(ctx, lx, y, r, (hash(i, seed + 3) - 0.5) * 1.6, mix(haze, '#2a3418', (1 - depth) * hash(i, seed + 4) * 0.4), rimA);
  }
  // hanging spikes of berries (green ripening red), near ones only
  if (depth < 0.5) {
    for (let i = 0; i < 9; i++) {
      const y = top + 20 + hash(i, seed + 5) * (base - top - 50);
      const sx = x + (hash(i, seed + 6) - 0.5) * wide * 1.1;
      for (let b = 0; b < 8; b++) {
        const by = y + b * 2.6;
        ctx.fillStyle = hash(i * 8 + b, seed + 7) > 0.7 ? '#8a1a10' : '#2a3a10';
        ctx.beginPath();
        ctx.arc(sx + Math.sin(b * 0.8) * 0.6, by, 1.5 - b * 0.08, 0, TAU);
        ctx.fill();
        ctx.fillStyle = rgba('#ffd890', 0.55 * (1 - depth));
        ctx.fillRect(sx - 0.4, by - 1.4, 0.9, 0.7);
      }
    }
  }
}

function plantation(ctx: Ctx): void {
  // far rows, in the haze
  for (let i = 0; i < 12; i++) {
    const x = 10 + i * 48 + hash(i, 51) * 20;
    standard(ctx, x, 70 + hash(i, 52) * 20, HORIZON + 2, 22, 0.8, 100 + i * 13);
  }
  // middle rows, darker: the dark the feet stand against
  for (let i = 0; i < 8; i++) {
    const x = -10 + i * 80 + hash(i, 61) * 30;
    standard(ctx, x, 20 + hash(i, 62) * 30, HORIZON + 6, 34, 0.42, 300 + i * 17);
  }
  // two near standards framing the picture, big, leafy, with their spikes of berries
  standard(ctx, 14, -10, HORIZON + 10, 56, 0.08, 701);
  standard(ctx, 548, -10, HORIZON + 10, 52, 0.08, 709);
  // a low hedge of vines along the plantation's foot, dark, behind the mats
  for (let i = 0; i < 220; i++) {
    const x = hash(i, 71) * W;
    const y = HORIZON - 14 + hash(i, 72) * 18;
    const [tx] = L.towards(x, y);
    leaf(ctx, x, y, 5 + hash(i, 73) * 4, (hash(i, 74) - 0.5) * 1.6, mix('#141a0c', '#3a2a1a', hash(i, 75) * 0.5), 0.25 * Math.max(0, 1 - Math.abs(tx) * 0.5) * hash(i, 76));
  }
}

// ——— the ground: red earth and the mats of drying pepper ———

/** A mat on the ground: a quad (far left, far right, near right, near left) woven of split bamboo, heaped with black
 *  peppercorns. */
function mat(ctx: Ctx, q: [number, number][], seed: number, heap: number): void {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(q[0][0], q[0][1]);
    for (const p of q.slice(1)) ctx.lineTo(p[0], p[1]);
    ctx.closePath();
  };
  // its shadow on the earth, thrown towards us
  ctx.save();
  ctx.translate(0, 3);
  path();
  ctx.fillStyle = rgba('#1c0a0a', 0.6);
  ctx.fill();
  ctx.restore();
  path();
  const g = ctx.createLinearGradient(0, q[0][1], 0, q[3][1]);
  g.addColorStop(0, '#c09050');
  g.addColorStop(1, '#6a4a2a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  // the weave: a twill of split bamboo, each strip lit along its top
  const y0 = Math.min(q[0][1], q[1][1]);
  const y1 = Math.max(q[2][1], q[3][1]);
  const x0 = Math.min(q[0][0], q[3][0]);
  const x1 = Math.max(q[1][0], q[2][0]);
  for (let y = y0, row = 0; y < y1; row++) {
    const v = (y - y0) / (y1 - y0);
    const rh = 2.2 + v * 3.4;
    const s = 3 + v * 5;
    for (let x = x0 - s * 2 + ((row % 4) * s) / 2; x < x1; x += s * 2) {
      // the strip over (lit along its top, shaded under) and the strip under, between
      ctx.fillStyle = rgba('#e0b070', 0.5);
      ctx.fillRect(x, y, s, rh);
      ctx.fillStyle = rgba('#fff0c0', 0.35);
      ctx.fillRect(x, y, s, rh * 0.25);
      ctx.fillStyle = rgba('#2a1608', 0.45);
      ctx.fillRect(x, y + rh * 0.8, s, rh * 0.2);
      ctx.fillStyle = rgba('#5a3a1c', 0.55);
      ctx.fillRect(x + s, y, s, rh);
    }
    y += rh;
  }
  // the peppercorns: raked into long low ridges across the mat, a dark bed with the sun along each ridge's crest
  const rows = Math.max(2, Math.round((y1 - y0) / 11));
  for (let r = 0; r < rows; r++) {
    const v = (r + 0.5) / rows;
    const cy = y0 + v * (y1 - y0);
    const th = (3 + v * 7) * heap;
    for (let x = x0 - 10; x < x1 + 10; x += 6) {
      const wob = (fbm(x / 30, r + seed, 2) - 0.5) * th * 1.4;
      const yy = cy + wob;
      const rr = th * (0.9 + hash(x | 0, seed + r) * 0.3);
      const g = ctx.createLinearGradient(0, yy - rr, 0, yy + rr * 0.6);
      g.addColorStop(0, '#6a3a22');
      g.addColorStop(0.3, '#2a1510');
      g.addColorStop(1, '#140a08');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, yy, 7, rr, 0, 0, TAU);
      ctx.fill();
    }
    // the crest catching the sun: single corns glinting along it
    for (let i = 0; i < (x1 - x0) / (5 - v * 2); i++) {
      const x = x0 + hash(i, seed + r * 7) * (x1 - x0);
      const yy = cy + (fbm(x / 30, r + seed, 2) - 0.5) * th * 1.4 - th * (0.5 + hash(i, seed + 3) * 0.4);
      const cr = 0.8 + v * 1.6;
      ctx.fillStyle = '#1a0c0a';
      ctx.beginPath();
      ctx.arc(x, yy, cr, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#ffc880', 0.55 + hash(i, seed + 9) * 0.4);
      ctx.beginPath();
      ctx.arc(x + 0.2, yy - cr * 0.45, cr * 0.42, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  // its near edge: the bound rim, lit along its top
  ctx.strokeStyle = rgba('#2a1608', 0.9);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(q[3][0], q[3][1]);
  ctx.lineTo(q[2][0], q[2][1]);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffd890', 0.5);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(q[3][0], q[3][1] - 1.5);
  ctx.lineTo(q[2][0], q[2][1] - 1.5);
  ctx.stroke();
}

function ground(ctx: Ctx): void {
  // red laterite earth, the sun's sheen along it far off, darker towards us
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, '#b0603a');
  g.addColorStop(0.25, '#7a3622');
  g.addColorStop(1, '#3a1612');
  ctx.fillStyle = g;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);
  for (let i = 0; i < 500; i++) {
    const y = HORIZON + hash(i, 81) ** 0.7 * (H - HORIZON);
    ctx.fillStyle = rgba(hash(i, 82) > 0.5 ? '#d08050' : '#2a0e0a', 0.25);
    ctx.fillRect(hash(i, 83) * W, y, 1 + hash(i, 84) * 3, 0.8 + hash(i, 85));
  }
  // the mats: two far, the feet's own near
  mat(ctx, [[-20, 184], [236, 182], [250, 208], [-20, 212]], 1100, 1);
  mat(ctx, [[318, 186], [580, 188], [580, 214], [306, 212]], 1300, 1);
  mat(ctx, [[40, 226], [528, 224], [584, 304], [-10, 304]], 1500, 0.55);
  // a wooden rake left on the far left mat
  ctx.strokeStyle = '#3a2010';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(96, 196);
  ctx.lineTo(232, 176);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffd890', 0.6);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(96, 195);
  ctx.lineTo(232, 175);
  ctx.stroke();
  ctx.fillStyle = '#4a2a14';
  ctx.save();
  ctx.translate(92, 197);
  ctx.rotate(1.35);
  ctx.fillRect(-14, -2, 28, 4);
  for (let t = -12; t <= 12; t += 4) ctx.fillRect(t - 0.6, 2, 1.2, 4);
  ctx.restore();
}

// ——— the feet ———

/** A foot lit by the cloud's warm bounce on the side we see (from above, leaning towards the sun), rimmed gold along its
 *  edges towards the sun behind, the dusk's violet in its shade and down its far side. */
function footLight(f: (typeof FEET)[number]): FootLight {
  const s = f.far === 'left' ? 1 : -1;
  return {
    key: { from: [s * 0.45, -0.9], lit: '#ffe4c0', shade: '#5a4a7a' },
    wash: '#fff0e4',
    bounce: { col: '#ff9a50', a: 0.3, h: 0.3 },
    rims: [
      { from: [s * 0.85, -0.5], col: '#ffd890', a: 1, w: 6 },
      { from: [s * 0.2, -1], col: '#ffe0a0', a: 0.7, w: 4 },
      { from: [-s * 0.95, -0.1], col: '#b8a0ff', a: 0.6, w: 4 },
    ],
  };
}

/** A five-pointed star. */
function star(ctx: Ctx, x: number, y: number, r: number, rot: number, a: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const ang = (i / 10) * TAU - Math.PI / 2;
    ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.globalAlpha = a;
  ctx.fillStyle = '#ffe24a';
  ctx.fill();
  ctx.strokeStyle = '#3a1a04';
  ctx.lineWidth = Math.max(1.1, r * 0.24);
  ctx.stroke();
  ctx.fillStyle = rgba('#fffbe0', 0.9);
  ctx.beginPath();
  ctx.arc(-r * 0.18, -r * 0.22, r * 0.22, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The dizzy stars round a stunned foot's ankle: the half behind it (`front` false) or in front. */
function stars(ctx: Ctx, cx: number, cy: number, rx: number, phase: number, front: boolean): void {
  const ry = rx * 0.26;
  // the orbit's trail
  ctx.strokeStyle = rgba('#fff0b0', 0.45);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (front) ctx.ellipse(cx, cy, rx, ry, 0, 0.05, Math.PI - 0.05);
  else ctx.ellipse(cx, cy, rx, ry, 0, Math.PI + 0.05, TAU - 0.05);
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const a = phase + (i / 5) * TAU;
    const s = Math.sin(a);
    if (s >= 0 !== front) continue;
    glowAt(ctx, cx + Math.cos(a) * rx, cy + s * ry, 10, '#fff4b0', 0.7);
    star(ctx, cx + Math.cos(a) * rx, cy + s * ry, 7 + s * 1.8, a, 1);
  }
}

/** The sneeze's blast at the toes: puffs of pepper dust kicked off the mat either side, lit gold by the sun behind,
 *  peppercorns bouncing out, and shake marks either side of the foot. */
function sneeze(ctx: Ctx, x: number, y: number, w: number, seed: number): void {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      const px = x + s * w * (0.42 + t * 0.36);
      const py = y - 3 - t * 7 - hash(i, seed * 9 + s) * 4;
      const r = 9 + t * 10;
      const g = ctx.createRadialGradient(px - s * r * 0.2, py - r * 0.45, r * 0.1, px, py, r);
      g.addColorStop(0, rgba('#fff0c8', 1 - t * 0.25));
      g.addColorStop(0.55, rgba('#d89058', 0.75 - t * 0.3));
      g.addColorStop(1, rgba('#8a4a2a', 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, TAU);
      ctx.fill();
    }
    // the blast's hot core either side of the toes
    glowAt(ctx, x + s * w * 0.52, y - 6, 20, '#fff4c8', 0.85);
    // speed lines along the mat, out from the toes
    ctx.strokeStyle = rgba('#fff0d0', 0.85);
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 3; k++) {
      const yy = y - 2 - k * 5;
      const x0 = x + s * w * (0.5 + k * 0.06);
      ctx.beginPath();
      ctx.moveTo(x0, yy);
      ctx.lineTo(x0 + s * (14 - k * 3), yy - 1);
      ctx.stroke();
    }
    // peppercorns bounced out
    for (let k = 0; k < 5; k++) {
      const px = x + s * w * (0.55 + hash(k, seed + s * 3) * 0.4);
      const py = y - 6 - hash(k, seed + 5) * 18;
      ctx.fillStyle = '#1a0c0a';
      ctx.beginPath();
      ctx.arc(px, py, 1.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#ffd890', 0.9);
      ctx.fillRect(px - 0.4, py - 1.3, 0.9, 0.8);
    }
    // shake marks beside the foot
    ctx.strokeStyle = rgba('#fff4d8', 0.9);
    ctx.lineWidth = 1.8;
    for (let k = 0; k < 2; k++) {
      const yy = y - w * (0.62 + k * 0.2);
      const xx = x + s * w * (0.56 + k * 0.02);
      ctx.beginPath();
      ctx.arc(xx - s * 10, yy, 12, s > 0 ? -0.5 : Math.PI - 0.5, s > 0 ? 0.5 : Math.PI + 0.5);
      ctx.stroke();
    }
  }
}

function foot(ctx: Ctx, i: number): void {
  const f = FEET[i];
  const st = STANCES[f.st];
  // its leg runs up into the cloud (inside the frame): to about y 98, deep in the veil
  const leg = Math.ceil((f.y - 98) / (f.w / 220) - 268);
  const lf = litFoot(f.id, st.pose, f.w, { leg, light: footLight(f), res: 2 });
  terminatorOn(lf.canvas, { at: 0.58, depth: 0.5, shade: [0.56, 0.48, 0.66], far: f.far, lift: 0.4, bend: { mid: lf.oy - 100 * (f.w / 220) * lf.k, half: 120, k: 0.08 } });
  const ay = ankleY(f);
  stars(ctx, f.x, ay + 6, f.w * 0.56, 0.4 + i * 1.3, false);
  ctx.save();
  ctx.filter = `drop-shadow(0px 0px 0.7px ${INK}) drop-shadow(0px 0px 0.7px ${INK})`;
  drawLitFoot(ctx, lf, { tilt: f.tilt, sx: st.sx, sy: st.sy, lift: st.lift }, f.x, f.y, f.w);
  ctx.restore();
  lf.canvas.width = lf.canvas.height = 0;
  stars(ctx, f.x, ay + 6, f.w * 0.56, 0.4 + i * 1.3, true);
}

/** The feet's shadows on the mat (thrown towards us, the sun behind), and the cloud's warm light pooled round them. */
function footShadows(ctx: Ctx): void {
  for (const f of FEET) {
    L.contact(ctx, f.x, f.y + 4, f.w * 0.55, 7, 0.95);
    L.contact(ctx, f.x, f.y + 2, f.w * 0.38, 3.5, 0.9);
  }
}

/** Each sneeze's blast along the mat (in front of the mats, beside the feet). */
function sneezes(ctx: Ctx): void {
  FEET.forEach((f, i) => sneeze(ctx, f.x, f.y - STANCES[f.st].lift * (f.w / 220) + 2, f.w, i));
}

// ——— the picture ———

function world(ctx: Ctx): void {
  sky(ctx);
  plantation(ctx);
  ground(ctx);
  // the shade's cool violet over the near mat and the earth, away from the sun (the warm cloud and sun pop against it)
  {
    const cg = ctx.createLinearGradient(0, 230, 0, H);
    cg.addColorStop(0, rgba('#5a4a9a', 0));
    cg.addColorStop(1, rgba('#5a4a9a', 0.35));
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = cg;
    ctx.fillRect(0, 230, W, H - 230);
    ctx.restore();
  }
  L.surround(ctx, 0.9);
  // the cloud's warm light falling on the mats under it, and the sun's sheen along the far earth
  L.pool(ctx, SUN[0], HORIZON + 8, 260, 18, 0.35);
  glowAt(ctx, 290, 236, 220, '#ff9a50', 0.16, 0.35);
  L.bloom(ctx, 0.7, 46);
  footShadows(ctx);
  sneezes(ctx);
  cloud(ctx);
}

const BOX = (i: number) => {
  const f = FEET[i];
  return { x: Math.round(f.x - f.w * 0.68), y: 94, w: Math.round(f.w * 1.36), h: Math.round(f.y + 8 - 94) };
};

export const PEPPERSPRAY_CARD: CardSceneSpec = {
  id: 'pepperspray',
  frame: 'window',
  motion: 'idle',
  focus: { x: 292, y: 172, r: 140 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'fa', motion: 'sprite', box: BOX(0), draw: (ctx) => foot(ctx, 0) },
    { id: 'fb', motion: 'sprite', box: BOX(1), draw: (ctx) => foot(ctx, 1) },
    { id: 'fc', motion: 'sprite', box: BOX(2), draw: (ctx) => foot(ctx, 2) },
    { id: 'veil', box: VEIL, draw: (ctx) => cloud(ctx, true) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.22, cool: 0.4, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.42, 0.34),
};

/** Each foot's sneeze in the beat: it starts `i · LAG` in, the in-breath to IN of its span, then the jolt. */
const LAG = 0.2;
const SPAN = 0.6;
const IN = 0.4;

const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
/** How hidden (x, y) is behind a foot (0 clear … 1): the legs come clear of the veil's thick heart from about y 118
 *  down (the cloud thins to nothing over them there), and the feet stand in front of its lower edge. */
function behindFoot(x: number, y: number): number {
  const below = sat((y - 116) / 10);
  let h = 0;
  for (const f of FEET) {
    const half = f.w * (y < 160 ? 0.4 : 0.56);
    h = Math.max(h, sat((half - Math.abs(x - f.x)) / 8));
  }
  return below * h;
}

/** The ambient (all loop, under the beat): the gust still rolling the pepper along, peppercorns tumbling up the cloud's
 *  tail from the left and on along it to the right, black against the glow and flashing gold as they turn to the sun;
 *  and fine pepper dust glittering up through the cloud's lit top, in front of the sun. */
function pepperAmbient(k: CardLive) {
  const corns = Array.from({ length: k.calm ? 16 : 48 }, (_, i) => ({
    ph: hash(i, 951),
    off: hash(i, 952) - 0.5,
    r: 1 + hash(i, 953) * 1.6,
    spin: 3 + Math.floor(hash(i, 954) * 4),
    swirl: 1 + Math.floor(hash(i, 955) * 3),
    sw: 3 + hash(i, 956) * 6,
    sph: hash(i, 957) * TAU,
  }));
  const glitter = ambientMotes({
    box: { x: 150, y: 36, w: 300, h: 110 },
    n: 30,
    cross: 1,
    size: [0.6, 1.2],
    col: '#ffe2a0',
    a: 0.95,
    // lit round the sun, through the cloud's thin top (none on the sun's white-hot heart, where it wouldn't show)
    lit: (x, y) => {
      const d = Math.hypot(x - SUN[0], (y - SUN[1]) * 1.4);
      return sat((d - 22) / 18) * sat(1 - d / 150);
    },
    calm: k.calm,
  });
  return {
    draw(ctx: Ctx, p: number) {
      glitter.draw?.(ctx, p, -1);
      for (const c of corns) {
        // along the cloud as the still's peppercorns lie (up its tail from the left, then on along it), once a loop,
        // swirling round the way it rolls
        const t = (p + c.ph) % 1;
        const x = 20 + t * 540 + Math.sin(TAU * c.swirl * p + c.sph) * c.sw;
        const y = 214 - Math.min(1, t * 2.2) * 120 + c.off * (50 + t * 40) + Math.cos(TAU * c.swirl * p + c.sph) * c.sw * 0.7;
        // (in from the left edge and out past the right: never a pop; hidden behind the feet below the veil)
        const a = sat(t / 0.05) * sat((1 - t) / 0.05) * (1 - behindFoot(x, y));
        if (a < 0.02) continue;
        // (thinned a little in the sun's white-hot heart, where the haze round it swallows them)
        const heart = sat(1 - Math.hypot(x - SUN[0], y - SUN[1]) / 40);
        ctx.fillStyle = rgba('#1a0c0a', (0.8 - 0.25 * heart) * a);
        ctx.beginPath();
        ctx.arc(x, y, c.r, 0, TAU);
        ctx.fill();
        // its sunlit side flashing as it tumbles
        const g = Math.max(0, Math.cos(TAU * c.spin * p + c.sph)) ** 3;
        if (g > 0.05) {
          const [tx, ty] = L.towards(x, y);
          ctx.fillStyle = rgba('#ffd890', 0.9 * g * a);
          ctx.beginPath();
          ctx.arc(x + tx * c.r * 0.5, y + ty * c.r * 0.5, c.r * 0.5, 0, TAU);
          ctx.fill();
        }
      }
    },
  };
}

registerCardScene(
  PEPPERSPRAY_CARD,
  rareLive({
    loop: 5.5,
    at: 1.2,
    dur: 2.4,
    sprites: { fa: 1, fb: 1, fc: 1 },
    ambient: pepperAmbient,
    setup(k) {
      const sp = ['fa', 'fb', 'fc'].map((id) => k.sprite(id));
      FEET.forEach((f, i) => (sp[i].pivot = [f.x, f.y]));
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          for (let i = 0; i < FEET.length; i++) {
            const v = (u - i * LAG) / SPAN;
            const s = sp[i];
            if (v <= 0 || v >= 1) {
              s.scaleX = s.scaleY = 1;
              s.rotation = 0;
              s.y = 0;
              continue;
            }
            // the in-breath: drawn up tall; then the sneeze: slammed down and wide, shaking
            const ah = v < IN ? bump(v / IN, 0.85) : 0;
            const choo = v >= IN ? spring((v - IN) / (1 - IN), 4, 0.04) : 0;
            s.scaleY = 1 + 0.07 * ah - 0.1 * choo;
            s.scaleX = 1 - 0.03 * ah + 0.07 * choo;
            s.rotation = 0.05 * choo * (i % 2 ? -1 : 1);
            s.y = -4 * ah;
          }
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the gust's specks sweeping right along the mats, ahead of the sneezes
          const gx = -40 + u * 780;
          for (let i = 0; i < 26; i++) {
            const x = gx - hash(i, 801) * 120;
            const y = 150 + hash(i, 802) * 110 - (x / W) * 20;
            if (x < 0 || x > W) continue;
            ctx.fillStyle = i % 3 ? 'rgba(30,14,12,0.8)' : 'rgba(255,224,160,0.9)';
            ctx.fillRect(x, y, 3 + hash(i, 803) * 6, 1.2);
          }
          // each sneeze's flash at the toes and a burst of stars
          for (let i = 0; i < FEET.length; i++) {
            const f = FEET[i];
            const v = (u - i * LAG) / SPAN;
            if (v < IN || v > 1) continue;
            const t = (v - IN) / (1 - IN);
            const a = (1 - t) ** 1.5;
            glowFast(ctx, f.x, f.y - 6, f.w * (0.5 + t * 0.4), '#ffd8a0', 0.5 * a);
            for (let s = 0; s < 6; s++) {
              const ang = (s / 6) * TAU + i;
              const r = f.w * (0.3 + t * 0.5);
              twinkle(ctx, f.x + Math.cos(ang) * r, f.y - 8 + Math.sin(ang) * r * 0.3, 8 * a, a);
            }
          }
        },
      };
    },
  }),
);
