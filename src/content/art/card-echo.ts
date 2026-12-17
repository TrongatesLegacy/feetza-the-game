// Echo Smack's card (Rare: a still and one idle beat; pick EC5 from the feet budget re-gate, the woodpecker; painted in
// Rare batch 31, 2026-12-17). The card gives every hit a chance to land twice, so: in a misty pine wood at dawn a pizza
// is nailed to a pine trunk and a woodpecker clinging to the trunk's side double-taps its crust; two rings of sound are
// thrown off the pizza and two chips of crust fly. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the pizza itself, struck like a drum: its two rings are
// pale-gold arcs of light thrown off it, warming the bird's breast and crest, the chips and the bark round it; the
// wood falls away into a cool blue-grey haze of misty trunks; the dawn shaft is only a thin rim down the bird's back and
// the trunk's right edge. The bird is painted pixel by pixel as one form (head, neck, body and tail melted together,
// feathers in scalloped rows with a lit side and a shade side), the trunk's plated bark as a lit cylinder.
//
// Far to near: the haze and the far trunks, the boughs, the trunk with its old peck holes, the pizza and its nail, the
// rings, the bird's body and tail (still); the head, crest and beak (a sprite, turning at the neck). Live: tap, tap:
// the head draws back and strikes twice, each strike a flash, a ring thrown off the pizza and a chip flying.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, flash, rareLive } from '../../art/scene/rare';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0a0e14';

/** The trunk: its middle and its half-width at y (a little wider towards the bottom). */
const TX = 242;
const trunkW = (y: number): number => 60 + y * 0.03;
/** The pizza nailed to the trunk's face: its middle and radius. */
const PZ = { x: 242, y: 146, r: 66 };
/** Where the beak strikes the crust (card units). */
const SP: [number, number] = [PZ.x + Math.cos(-0.16) * PZ.r - 1, PZ.y + Math.sin(-0.16) * PZ.r];
/** The light: the pizza, struck (a little towards the strike). */
const L = keyLight({ x: PZ.x + 26, y: PZ.y - 4, col: '#ffc860', reach: 220, dark: '#0c1420', fill: '#3a4a5e', hot: '#fff6d8', rimCol: '#ffe4a0' });
/** The dawn's direction (a thin shaft from high at the right, behind). */
const DAWN: [number, number] = [0.6, -0.8];

// ——— noise ———

function hash(i: number, j: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function vnoise(x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, oct = 4): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let o = 0; o < oct; o++) {
    s += a * vnoise(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s / (1 - 0.5 ** oct);
}

const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
type RGB = [number, number, number];
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const norm3 = (v: [number, number, number]): [number, number, number] => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
/** A soft shoulder for bright values (so a hot light rolls off to white rather than clipping). */
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…255, alpha 0…1); the result is laid over what's painted. `ss` samples a pixel ss × ss times (for fine edges). */
function pixels(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, px: (x: number, y: number, out: Float32Array) => void, ss = 1): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const I0 = Math.floor(m.e + box.x * k);
  const J0 = Math.floor(m.f + box.y * k);
  const NI = Math.ceil(box.w * k) + 2;
  const NJ = Math.ceil(box.h * k) + 2;
  const [cv, cx] = makeCanvas(NI, NJ);
  const img = cx.createImageData(NI, NJ);
  const d = img.data;
  const out = new Float32Array(4);
  const n = ss * ss;
  for (let j = 0; j < NJ; j++) {
    for (let i = 0; i < NI; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let s = 0; s < n; s++) {
        const x = (I0 + i + ((s % ss) + 0.5) / ss - m.e) / k;
        const y = (J0 + j + (Math.floor(s / ss) + 0.5) / ss - m.f) / k;
        out[3] = 0;
        px(x, y, out);
        const al = Math.min(1, Math.max(0, out[3]));
        if (al <= 0) continue;
        r += out[0] * al;
        g += out[1] * al;
        b += out[2] * al;
        a += al;
      }
      if (a <= 0) continue;
      const q = (j * NI + i) * 4;
      d[q] = r / a;
      d[q + 1] = g / a;
      d[q + 2] = b / a;
      d[q + 3] = (a / n) * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

// ——— the wood ———

/** The far wood's pine trunks: x, half-width, depth (0 near … 1 far). */
const FAR_TRUNKS: [number, number, number][] = [
  [34, 9, 0.85],
  [96, 6, 0.95],
  [150, 13, 0.6],
  [356, 7, 0.9],
  [420, 16, 0.55],
  [488, 8, 0.85],
  [530, 22, 0.35],
  [70, 24, 0.3],
];
/** The far wood in mist: a cool blue-grey haze, lighter low down where the mist lies, pine trunks at three depths
 *  (fainter and paler the further, broken by drifting mist), the dawn a pale band high at the right; the thin shaft of it
 *  slanting down. */
function wood(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, (x, y, o) => {
    const t = y / H;
    let c = lerp3(hex('#2a3446'), hex('#6a7a8a'), smooth(0.1, 0.9, t));
    // the dawn's glow high at the right, through the trees
    const dawn = Math.exp(-((x - 560) ** 2) / (2 * 200 * 200) - ((y + 20) ** 2) / (2 * 140 * 140));
    c = lerp3(c, hex('#d8c8b0'), dawn * 0.55);
    // drifting mist
    const mist = smooth(0.4, 0.75, fbm(x * 0.008 + y * 0.002, y * 0.02, 3)) * smooth(0.2, 0.8, t);
    c = lerp3(c, hex('#9aa8b6'), mist * 0.35);
    // the far trunks: dark columns fading into the haze with their depth, their dawn side a touch lighter
    for (const [tx, hw, dz] of FAR_TRUNKS) {
      const w = hw * (1 + 0.15 * t);
      const d = Math.abs(x - tx - 2 * Math.sin(y * 0.02 + tx));
      if (d > w + 1) continue;
      const cov = 1 - smooth(w - 0.6, w + 0.6, d);
      // mist drifting across them in wisps, thicker in patches up their height, so they aren't flat bands
      const wisp = smooth(0.35, 0.8, fbm(x * 0.01 + tx, y * 0.012 + dz * 5, 3));
      const haze = 0.15 + dz * 0.7 + mist * 0.2 + smooth(0.6, 1, t) * 0.25 + wisp * 0.3 * dz;
      let tc = lerp3(hex('#1c1a22'), c, Math.min(0.94, haze));
      // round: darker on the shadow side, the dawn side lighter and warm
      const side = (x - tx) / w;
      tc = tc.map((v) => v * (1 - 0.12 * smooth(0, -1, side) * (1 - dz * 0.5))) as RGB;
      tc = lerp3(tc, hex('#d8c8b0'), smooth(0.3, 1, side) * (0.12 + 0.2 * (1 - dz)) * (0.5 + dawn));
      const bark = (vnoise(x * 0.4, y * 0.06) - 0.5) * 0.15 * (1 - dz);
      tc = tc.map((v) => v * (1 + bark)) as RGB;
      c = lerp3(c, tc, cov);
    }
    o[0] = c[0];
    o[1] = c[1];
    o[2] = c[2];
    o[3] = 1;
  });
  // the dawn shaft: a thin pale beam slanting in from the top right, behind the trunk
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(520, 0, 330, 300);
  g.addColorStop(0, rgba('#ffe8c0', 0.22));
  g.addColorStop(1, rgba('#ffe8c0', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(470, 0);
  ctx.lineTo(520, 0);
  ctx.lineTo(380, 300);
  ctx.lineTo(340, 300);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A pine bough: a dark twig sagging along, clumps of drooping needle tufts off it (layered, the back ones paler in the
 *  mist). */
function bough(ctx: Ctx, x0: number, y0: number, len: number, ang: number, droop: number, seed: number): void {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    pts.push([x0 + Math.cos(ang) * len * t, y0 + Math.sin(ang) * len * t + droop * t * t]);
  }
  ctx.save();
  ctx.lineCap = 'round';
  for (const [layer, col, a] of [
    [0, '#46545a', 0.8],
    [1, '#1e2a2a', 1],
    [2, '#0e1616', 1],
  ] as const) {
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i];
      const t = i / 24;
      const n = 22;
      for (let k = 0; k < n; k++) {
        const h = hash(i * 31 + k, seed + layer * 7);
        const a2 = Math.PI * 0.5 + (k / (n - 1) - 0.5) * (2.6 - layer * 0.3) + (h - 0.5) * 0.4 + (ang > 1.6 ? 0.2 : -0.2);
        const l = (12 + h * 10) * (1 - t * 0.35) * (1 - layer * 0.12);
        ctx.strokeStyle = rgba(col, a);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(x, y + layer);
        ctx.quadraticCurveTo(x + Math.cos(a2) * l * 0.5, y + Math.sin(a2) * l * 0.5, x + Math.cos(a2) * l, y + Math.sin(a2) * l + 4);
        ctx.stroke();
      }
    }
  }
  ctx.strokeStyle = '#120c10';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.restore();
}

// ——— the trunk ———

/** The pine trunk pixel by pixel: a cylinder of plated bark (irregular plates split by deep dark fissures running up
 *  it), red-brown where the pizza's light warms it, cool grey away from it, the dawn's thin rim down its right edge; old
 *  peck holes in a row below the pizza. */
function trunkPx(x: number, y: number, o: Float32Array): void {
  const hw = trunkW(y);
  const dx = x - TX - 3 * Math.sin(y * 0.012);
  const w = dx / hw;
  if (Math.abs(w) > 1.02) return;
  const wc = Math.max(-1, Math.min(1, w));
  const nz = Math.sqrt(1 - wc * wc);
  const a = Math.asin(wc) * hw; // round the trunk
  // the plates: irregular cells (a stretched Voronoi round the trunk), split by deep fissures between them
  const gu = a / 15;
  const gv = y / 30;
  const iu = Math.floor(gu);
  const iv = Math.floor(gv);
  let d1 = 9;
  let d2 = 9;
  let cu = 0;
  let cv = 0;
  let px1 = 0;
  let py1 = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = iu + i + 0.15 + 0.7 * hash(iu + i, iv + j);
      const cy = iv + j + 0.15 + 0.7 * hash(iv + j + 71, iu + i);
      const dd = Math.hypot((gu - cx) * 1.0, (gv - cy) * 1.0);
      if (dd < d1) {
        d2 = d1;
        d1 = dd;
        cu = iu + i;
        cv = iv + j;
        px1 = gu - cx;
        py1 = gv - cy;
      } else if (dd < d2) d2 = dd;
    }
  }
  const gap = (d2 - d1) * 15;
  const fis = 1 - smooth(0.5, 2.4, gap * (0.8 + 0.5 * vnoise(y * 0.15, a * 0.1)));
  const plate = hash(cu, cv);
  let col = lerp3(hex('#7a4a32'), hex('#9a6644'), plate);
  col = lerp3(col, hex('#5a5452'), smooth(0.5, 0.8, fbm(a * 0.05, y * 0.03, 2)) * 0.5);
  col = lerp3(col, hex('#c49a74'), smooth(0.7, 0.95, vnoise(a * 0.3, y * 0.15)) * 0.25);
  // flaky layers on the plate's face
  col = lerp3(col, hex('#5a3420'), smooth(0.4, 0.5, Math.abs(Math.sin(d1 * 18 + plate * 6))) * 0.12);
  // the plate's surface bulges: a normal tilted away from its middle, steeper towards its edge
  const bx = px1 * 0.8 * smooth(0, 0.6, d1);
  const by = py1 * 0.5 * smooth(0, 0.6, d1);
  const n = norm3([wc + bx * nz, by, nz]);
  // the pizza's light: from in front of the trunk, at the pizza
  const Lx = L.x - x;
  const Ly = L.y - y;
  const Lz = 60;
  const ll = Math.hypot(Lx, Ly, Lz);
  const fall = 1 / (1 + (ll / 120) ** 2);
  const nd = Math.max(0, (n[0] * Lx + n[1] * Ly + n[2] * Lz) / ll);
  const key = smooth(0.05, 0.4, nd) * (0.5 + 0.5 * nd) * fall;
  const amb = 0.2 + 0.12 * Math.max(0, -wc);
  let R = col[0] * (amb * 0.8 + key * 2.4);
  let G = col[1] * (amb * 0.95 + key * 1.9);
  let B = col[2] * (amb * 1.25 + key * 1.1);
  // fissures dark
  R *= 1 - fis * 0.8;
  G *= 1 - fis * 0.8;
  B *= 1 - fis * 0.75;
  // the dawn's rim down the right edge
  const rim = smooth(0.8, 0.98, wc) * (1 - fis * 0.6);
  R += 190 * rim;
  G += 170 * rim;
  B += 140 * rim;
  // old peck holes in a row below the pizza
  for (let i = 0; i < 4; i++) {
    const hx = TX + 14 + i * 3;
    const hy = 236 + i * 14;
    const d = Math.hypot((x - hx) * 1.1, y - hy);
    if (d < 4.2) {
      const k = 1 - smooth(2.6, 4.2, d);
      R = R * (1 - k) + 18 * k;
      G = G * (1 - k) + 12 * k;
      B = B * (1 - k) + 10 * k;
      if (d > 3 && y < hy) {
        R += 40;
        G += 30;
        B += 20;
      }
    }
  }
  const ink = smooth(0.95, 1.0, Math.abs(w));
  o[0] = tone(R * (1 - ink) + 10 * ink);
  o[1] = tone(G * (1 - ink) + 10 * ink);
  o[2] = tone(B * (1 - ink) + 14 * ink);
  o[3] = 1 - smooth(1.0, 1.02, Math.abs(w));
}

// ——— the pizza ———

/** The pepperoni slices (from the pizza's centre). */
const PEPS: [number, number][] = [
  [-26, -24],
  [18, -34],
  [36, 8],
  [-8, 18],
  [-38, 20],
  [10, 42],
  [-20, -2],
];
/** The pizza pixel by pixel, nailed flat to the trunk: a puffed crust ring (blistered, browned), the sauce, melted
 *  cheese with bubbles, pepperoni cups; glowing warm from the strike, brightest at the struck rim; a firm shadow round
 *  it on the bark (it stands off the trunk a little at its edge); the nail through its middle. */
function pizzaPx(x: number, y: number, o: Float32Array): void {
  const dx = x - PZ.x;
  const dy = y - PZ.y;
  const rr = Math.hypot(dx, dy) / PZ.r;
  const edgeR = 1 + 0.02 * Math.sin(Math.atan2(dy, dx) * 7);
  if (rr > edgeR + 0.02) return;
  const ang = Math.atan2(dy, dx);
  let col: RGB;
  let nx = 0;
  let ny = 0;
  if (rr > 0.8) {
    // the crust: a puffed ring
    const t = (rr - 0.8) / (edgeR - 0.8);
    const sl = -Math.sin((t - 0.45) * Math.PI) * 1.2;
    nx = Math.cos(ang) * sl;
    ny = Math.sin(ang) * sl;
    col = lerp3(hex('#d89a4e'), hex('#9a5a26'), smooth(0.4, 1, t));
    const blister = smooth(0.6, 0.85, vnoise(ang * 14, t * 3 + 5));
    col = lerp3(col, hex('#5a2a12'), blister * 0.6);
    col = lerp3(col, hex('#f0c478'), smooth(0.1, 0.4, t) * (1 - smooth(0.4, 0.6, t)) * 0.5);
  } else {
    // sauce at the rim of the topping, cheese over most of it, pepperoni
    const cheese = smooth(0.74, 0.68, rr + (vnoise(ang * 6, rr * 4) - 0.5) * 0.12);
    const mott = fbm(dx * 0.06 + 11, dy * 0.06, 3);
    col = lerp3(hex('#a82410'), lerp3(hex('#f8d47a'), hex('#ffe8a8'), smooth(0.4, 0.7, mott)), cheese);
    const bub = smooth(0.7, 0.9, vnoise(dx * 0.25 + 3, dy * 0.25));
    col = lerp3(col, hex('#c87a2a'), bub * cheese * 0.55);
    // browned spots and an orange sheen of grease
    col = lerp3(col, hex('#a8601e'), smooth(0.72, 0.85, fbm(dx * 0.12, dy * 0.12 + 4, 2)) * cheese * 0.6);
    col = lerp3(col, hex('#f09a30'), smooth(0.6, 0.75, vnoise(dx * 0.08 + 20, dy * 0.08)) * cheese * 0.3);
    for (const [px, py] of PEPS) {
      const d = Math.hypot(dx - px, dy - py);
      if (d < 11) {
        const k = 1 - smooth(9.5, 11, d);
        const cup = d / 11;
        const rimP = smooth(0.75, 0.95, cup);
        col = lerp3(col, lerp3(lerp3(hex('#d83a22'), hex('#9a1a0c'), cup * cup), hex('#5a0a04'), rimP * 0.7), k);
        col = lerp3(col, hex('#3a0804'), smooth(0.7, 0.9, vnoise(dx * 0.6, dy * 0.6)) * k * 0.35);
        nx -= ((dx - px) / 11) * 0.9 * k * (1 - rimP) - ((dx - px) / 11) * 1.4 * k * rimP;
        ny -= ((dy - py) / 11) * 0.9 * k * (1 - rimP) - ((dy - py) / 11) * 1.4 * k * rimP;
      }
    }
  }
  const n = norm3([nx, ny, 1]);
  // lit by its own glow from the struck rim (up and right) and a little from in front
  const Lx = SP[0] - 10 - x;
  const Ly = SP[1] - 10 - y;
  const Lz = 70;
  const ll = Math.hypot(Lx, Ly, Lz);
  const nd = Math.max(0, (n[0] * Lx + n[1] * Ly + n[2] * Lz) / ll);
  const glow = 0.55 + 0.6 * Math.exp(-Math.hypot(x - SP[0], y - SP[1]) / 60);
  let R = col[0] * (0.35 + nd * 0.9 * glow);
  let G = col[1] * (0.33 + nd * 0.85 * glow);
  let B = col[2] * (0.3 + nd * 0.6 * glow);
  // a sheen on the cheese and the crust's top
  const sp = Math.pow(nd, 14) * 0.5 * glow;
  R += 255 * sp;
  G += 230 * sp;
  B += 170 * sp;
  // the struck rim: hot, and a rim of light round the crust's outer edge
  const hot = Math.exp(-Math.hypot(x - SP[0], y - SP[1]) / 14);
  R += 255 * hot;
  G += 220 * hot;
  B += 150 * hot;
  const outer = smooth(edgeR - 0.06, edgeR - 0.02, rr) * (1 - smooth(edgeR - 0.01, edgeR + 0.01, rr));
  const ink = smooth(edgeR - 0.01, edgeR + 0.01, rr);
  R += 120 * outer;
  G += 90 * outer;
  B += 40 * outer;
  o[0] = tone(R * (1 - ink) + 16 * ink);
  o[1] = tone(G * (1 - ink) + 10 * ink);
  o[2] = tone(B * (1 - ink) + 8 * ink);
  o[3] = 1 - smooth(edgeR + 0.01, edgeR + 0.025, rr);
}

/** The nail: a big iron head through the middle, its shank's shadow; a split in the crust under it. */
function nail(ctx: Ctx): void {
  const { x, y } = PZ;
  ctx.fillStyle = rgba('#1a0a04', 0.5);
  ctx.beginPath();
  ctx.ellipse(x - 2, y + 3, 7, 6, 0, 0, TAU);
  ctx.fill();
  const g = ctx.createRadialGradient(x + 2, y - 2, 0.5, x, y, 6.5);
  g.addColorStop(0, '#f4e6c8');
  g.addColorStop(0.4, '#8a8478');
  g.addColorStop(1, '#2a2622');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

// ——— the woodpecker ———

/** One of the bird's parts: an ellipsoid (centre, radii, its turn) melted into the others. */
interface Blob {
  x: number;
  y: number;
  rx: number;
  ry: number;
  ang: number;
  /** what it is (its colours) */
  part: 'body' | 'tail' | 'neck' | 'head' | 'wing';
}
/** The head (in the still: struck forward, the beak's tip on the crust). */
const HEAD = { x: SP[0] + 50, y: SP[1] - 22, r: 27 };
/** The bird's parts, each melted into the next: the body clinging upright to the trunk's side, its belly to the bark;
 *  the stiff tail propped on the bark; the folded wing over the body's back. The head's own sprite has the neck thrust
 *  forward and the head. */
const BODY: Blob[] = [
  { x: 346, y: 200, rx: 36, ry: 72, ang: 0.1, part: 'body' },
  { x: 326, y: 280, rx: 12, ry: 40, ang: 0.5, part: 'tail' },
  { x: 364, y: 192, rx: 26, ry: 62, ang: 0.14, part: 'wing' },
];
const HEADS: Blob[] = [
  { x: HEAD.x - 8, y: HEAD.y + 36, rx: 22, ry: 32, ang: -0.3, part: 'neck' },
  { x: HEAD.x, y: HEAD.y, rx: HEAD.r, ry: HEAD.r * 0.9, ang: -0.1, part: 'head' },
];

/** A union of blobs: its height (soft max of their domes), which part wins, and its local frame there. */
function field(blobs: Blob[], x: number, y: number): { h: number; i: number; lx: number; ly: number } {
  let sum = 0;
  let best = -1;
  let bh = -1;
  let blx = 0;
  let bly = 0;
  for (let i = 0; i < blobs.length; i++) {
    const b = blobs[i];
    const c = Math.cos(-b.ang);
    const s = Math.sin(-b.ang);
    const dx = x - b.x;
    const dy = y - b.y;
    const lx = (dx * c - dy * s) / b.rx;
    const ly = (dx * s + dy * c) / b.ry;
    const q = lx * lx + ly * ly;
    if (q >= 1) continue;
    const h = Math.sqrt(1 - q) * Math.min(b.rx, b.ry);
    sum += Math.exp(h * 0.25);
    if (h > bh) {
      bh = h;
      best = i;
      blx = lx;
      bly = ly;
    }
  }
  if (best < 0) return { h: -1, i: -1, lx: 0, ly: 0 };
  return { h: Math.log(sum) / 0.25, i: best, lx: blx, ly: bly };
}

/** The feathers' rows: scallops in the part's own frame; f 0 at a feather's tip … 1 at its root (under the next). */
const feathers = (lx: number, ly: number, sx: number, sy: number): number => {
  const row = Math.floor(ly * sy);
  const cu = lx * sx + (row & 1) * 0.5;
  const c = cu - Math.floor(cu) - 0.5;
  const v = ly * sy - 0.55 * Math.sqrt(Math.max(0, 1 - 4 * c * c));
  return v - Math.floor(v);
};

/** The bird pixel by pixel: its form from the melted field (normals from its slopes), feathered in scallops, coloured
 *  as a pileated woodpecker (sooty black, a white stripe down the neck, a red crest and moustache, a white chin), lit
 *  gold from the pizza on its breast and face, cool in the shade, the dawn's thin rim down its back. */
function birdPx(blobs: Blob[]): (x: number, y: number, o: Float32Array) => void {
  return (x, y, o) => {
    const f0 = field(blobs, x, y);
    if (f0.i < 0) return;
    const e = 0.7;
    const fx1 = field(blobs, x + e, y).h;
    const fx0 = field(blobs, x - e, y).h;
    const fy1 = field(blobs, x, y + e).h;
    const fy0 = field(blobs, x, y - e).h;
    const gx = (Math.max(0, fx1) - Math.max(0, fx0)) / (2 * e);
    const gy = (Math.max(0, fy1) - Math.max(0, fy0)) / (2 * e);
    const b = blobs[f0.i];
    const { lx, ly } = f0;
    // the feathers: small scallops on the head and breast, long ones on the wing and tail
    let ff = 0;
    let fcol = 0;
    if (b.part === 'wing') ff = feathers(lx, ly, 2.2, 4.5);
    else if (b.part === 'tail') ff = feathers(lx * 0.4, ly, 0.6, 1.8);
    else if (b.part === 'body') ff = feathers(lx, ly, 4.5, 8);
    else if (b.part === 'neck') ff = feathers(lx, ly, 4, 6);
    else ff = feathers(lx, ly, 6, 7);
    const tip = smooth(0.0, 0.18, ff) * (1 - smooth(0.85, 1, ff));
    fcol = 1 - smooth(0, 0.12, ff);
    const n = norm3([-gx * 1.1, -gy * 1.1 - (1 - tip) * 0.15, 1]);
    // its colours
    let col: RGB = hex('#22222a');
    if (b.part === 'wing') col = lerp3(hex('#1a1a22'), hex('#2a2a34'), fcol);
    if (b.part === 'tail') col = hex('#16161c');
    if (b.part === 'body') col = lerp3(hex('#2a2a32'), hex('#3a3a44'), fcol);
    if (b.part === 'neck') {
      // the white stripe from the bill down the neck's side, the black below it
      const stripe = 1 - smooth(0.12, 0.22, Math.abs(lx + 0.42 - ly * 0.1));
      col = lerp3(hex('#22222a'), hex('#eeeae2'), stripe * smooth(0.8, 0.3, ly));
    }
    if (b.part === 'head') {
      // the red crest over the crown, the white face stripe through the cheek, a black eye-stripe, a red moustache,
      // a white chin
      const crown = smooth(-0.15, -0.35, ly);
      col = lerp3(hex('#22222a'), hex('#d8241a'), crown);
      const cheek = (1 - smooth(0.1, 0.2, Math.abs(ly - 0.3 + lx * 0.15))) * smooth(0.7, 0.1, lx);
      const chin = smooth(0.55, 0.75, ly) * smooth(0.2, -0.5, lx);
      col = lerp3(col, hex('#eeeae2'), Math.max(cheek, chin));
      const tache = (1 - smooth(0.06, 0.16, Math.abs(ly - 0.48 + lx * 0.2))) * smooth(0.2, -0.6, lx);
      col = lerp3(col, hex('#c81e16'), tache);
    }
    // lit from the pizza (to the left, in front) and the strike's glow
    const Lx = L.x - x;
    const Ly = L.y - y;
    const Lz = 50;
    const ll = Math.hypot(Lx, Ly, Lz);
    const fall = 1 / (1 + (ll / 120) ** 2);
    const nd = (n[0] * Lx + n[1] * Ly + n[2] * Lz) / ll;
    const key = smooth(0.02, 0.3, nd) * (0.45 + 0.55 * nd) * fall;
    const amb = 0.3 + 0.18 * Math.max(0, -n[1]);
    const dark = col[0] < 80 ? 1 : 0;
    const kg = dark ? 1.4 : 2.2;
    // black plumage stays black: the light shows as gold edges on the feather tips and a sheen, not a brown wash
    const edgeLit = (smooth(0.0, 0.08, ff) * (1 - smooth(0.08, 0.3, ff))) * 1.5;
    let R = col[0] * (amb * 0.75 + key * kg) + (14 + 120 * edgeLit) * key * dark;
    let G = col[1] * (amb * 0.85 + key * kg * 0.8) + (9 + 84 * edgeLit) * key * dark;
    let B = col[2] * (amb * 1.15 + key * kg * 0.45) + (3 + 30 * edgeLit) * key * dark;
    // the shade side's cool blue-grey sheen off the sky
    const skyK = Math.max(0, n[0] * 0.5 - n[1] * 0.6 + n[2] * 0.3) * (1 - key) * dark;
    R += 22 * skyK;
    G += 30 * skyK;
    B += 44 * skyK;
    // a sheen on the black: blue-grey on the shade side, gold on the lit
    const hv = norm3([Lx / ll, Ly / ll, Lz / ll + 1]);
    const sp = Math.pow(Math.max(0, n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]), 16) * fall * 1.6 * tip;
    R += 255 * sp;
    G += 210 * sp;
    B += 140 * sp;
    // feather tips catch a little light; their roots under the next row are dark
    const ridge = (1 - tip) * 0.35;
    R *= 1 - ridge;
    G *= 1 - ridge;
    B *= 1 - ridge * 0.8;
    // the dawn's thin rim down its back (the edges facing up and right)
    const slope = Math.hypot(gx, gy);
    const edgeK = smooth(0.8, 2.5, slope);
    const face = slope > 0 ? (-gx * DAWN[0] - gy * DAWN[1]) / slope : 0;
    const rim = edgeK * smooth(0.15, 0.75, face) * 1.9;
    // the pizza's warm rim on the edges facing it, and a bounce off the lit bark up the lower belly
    const tl = Math.hypot(Lx, Ly) || 1;
    const faceL = slope > 0 ? (-gx * Lx - gy * Ly) / (slope * tl) : 0;
    const warmRim = edgeK * smooth(0.1, 0.7, faceL) * (0.4 + 2.2 * fall);
    R += 255 * warmRim;
    G += 180 * warmRim;
    B += 80 * warmRim;
    const bounce = Math.max(0, -n[0]) * smooth(150, 260, y) * 0.5;
    R += 60 * bounce;
    G += 34 * bounce;
    B += 14 * bounce;
    R += 200 * rim;
    G += 190 * rim;
    B += 170 * rim;
    // the ink line at the silhouette
    const ink = f0.h < 1.2 ? 1 - smooth(0.2, 1.2, f0.h) : 0;
    o[0] = tone(R * (1 - ink) + 8 * ink);
    o[1] = tone(G * (1 - ink) + 8 * ink);
    o[2] = tone(B * (1 - ink) + 12 * ink);
    o[3] = smooth(0, 0.35, f0.h);
  };
}

const BODY_BOX = { x: 296, y: 122, w: 110, h: 180 };
const HEAD_BOX = { x: HEAD.x - 56, y: HEAD.y - 62, w: 112, h: 132 };

/** The crest: a pointed red tuft swept back off the crown, feathered, lit gold on its leading edge. */
function crest(ctx: Ctx): void {
  const { x, y, r } = HEAD;
  const p = new Path2D();
  p.moveTo(x - r * 0.7, y - r * 0.55);
  p.bezierCurveTo(x - r * 0.4, y - r * 1.5, x + r * 0.6, y - r * 1.55, x + r * 1.75, y - r * 1.05);
  p.lineTo(x + r * 1.05, y - r * 0.82);
  p.lineTo(x + r * 1.45, y - r * 0.55);
  p.bezierCurveTo(x + r * 0.9, y - r * 0.4, x + r * 0.4, y - r * 0.75, x + r * 0.3, y - r * 0.55);
  p.closePath();
  const g = ctx.createLinearGradient(x - r, y - r * 1.4, x + r * 1.2, y - r * 0.5);
  g.addColorStop(0, '#ff8a4a');
  g.addColorStop(0.35, '#e82a1a');
  g.addColorStop(1, '#7a0c08');
  ctx.fillStyle = g;
  ctx.fill(p);
  // its feather lines
  ctx.save();
  ctx.clip(p);
  ctx.strokeStyle = rgba('#5a0804', 0.55);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.5 + t * r * 0.9, y - r * 0.6);
    ctx.quadraticCurveTo(x + t * r * 0.6, y - r * (1.2 - t * 0.1), x + r * (0.6 + t * 1.1), y - r * (1.0 - t * 0.1));
    ctx.stroke();
  }
  // the gold catching its front edge
  ctx.strokeStyle = rgba('#ffe0a0', 0.85);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.7, y - r * 0.55);
  ctx.bezierCurveTo(x - r * 0.4, y - r * 1.5, x + r * 0.2, y - r * 1.55, x + r * 0.7, y - r * 1.45);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.stroke(p);
}

/** The beak: a long grey chisel from the face to the strike, its upper mandible lit, the gape line; the eye: a pale
 *  iris round a black pupil, a glint. */
function beakAndEye(ctx: Ctx): void {
  const { x, y, r } = HEAD;
  const bx = x - r * 0.82;
  const by = y + r * 0.05;
  const tx = SP[0] + 1;
  const ty = SP[1];
  const dx = tx - bx;
  const dy = ty - by;
  const l = Math.hypot(dx, dy);
  const nx = -dy / l;
  const ny = dx / l;
  const up = new Path2D();
  up.moveTo(bx + nx * 7, by + ny * 7);
  up.quadraticCurveTo(bx + dx * 0.6 + nx * 3, by + dy * 0.6 + ny * 3, tx, ty);
  up.lineTo(bx, by);
  up.closePath();
  const lo = new Path2D();
  lo.moveTo(bx - nx * 6, by - ny * 6);
  lo.quadraticCurveTo(bx + dx * 0.6 - nx * 2.4, by + dy * 0.6 - ny * 2.4, tx, ty);
  lo.lineTo(bx, by);
  lo.closePath();
  const g1 = ctx.createLinearGradient(bx + nx * 7, by + ny * 7, bx, by);
  g1.addColorStop(0, '#f0e2c0');
  g1.addColorStop(1, '#8a8274');
  ctx.fillStyle = g1;
  ctx.fill(up);
  ctx.fillStyle = '#4a4640';
  ctx.fill(lo);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.stroke(up);
  ctx.stroke(lo);
  // the eye
  const ex = x - r * 0.15;
  const ey = y - r * 0.12;
  ctx.fillStyle = '#f4ecd0';
  ctx.beginPath();
  ctx.arc(ex, ey, 4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#0a0806';
  ctx.beginPath();
  ctx.arc(ex - 0.6, ey, 2.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ex - 1.6, ey - 1.2, 0.9, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ex, ey, 4, 0, TAU);
  ctx.stroke();
}

function head(ctx: Ctx): void {
  pixels(ctx, HEAD_BOX, birdPx(HEADS), 2);
  crest(ctx);
  beakAndEye(ctx);
}

function body(ctx: Ctx): void {
  L.contact(ctx, 322, 228, 10, 30, 0.5);
  // the tail propped on the bark: a firm dark contact where it presses
  L.contact(ctx, 316, 296, 9, 6, 0.8);
  pixels(ctx, BODY_BOX, birdPx(BODY), 2);
  wingEdge(ctx);
}

/** The folded wing's edge: its leading edge down the side (a dark crease, a gold rim on its lit lip), the primaries'
 *  long tips stacked at its foot over the tail, a white flash of the underwing at the shoulder. */
function wingEdge(ctx: Ctx): void {
  const w = BODY[2];
  const c = Math.cos(w.ang);
  const s2 = Math.sin(w.ang);
  const at = (lx: number, ly: number): [number, number] => [w.x + lx * w.rx * c - ly * w.ry * s2, w.y + lx * w.rx * s2 + ly * w.ry * c];
  const edge: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const t = -0.75 + (i / 24) * 1.6;
    edge.push(at(-Math.sqrt(Math.max(0, 1 - t * t)) * 0.92, t));
  }
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#050608', 0.85);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  edge.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.strokeStyle = rgba('#e8c88a', 0.55);
  ctx.lineWidth = 1;
  ctx.beginPath();
  edge.forEach(([x, y], i) => (i ? ctx.lineTo(x - 2, y) : ctx.moveTo(x - 2, y)));
  ctx.stroke();
  // the primaries: long dark feathers fanned at the wing's foot
  for (let k = 0; k < 4; k++) {
    const [x0, y0] = at(-0.4 + k * 0.28, 0.72);
    const [x1, y1] = at(-0.55 + k * 0.22, 1.18 + k * 0.03);
    const p = new Path2D();
    p.moveTo(x0 - 5, y0);
    p.quadraticCurveTo(x1 - 4, (y0 + y1) / 2, x1, y1);
    p.quadraticCurveTo(x1 + 5, (y0 + y1) / 2, x0 + 5, y0);
    p.closePath();
    ctx.fillStyle = k % 2 ? '#15161c' : '#1e1f26';
    ctx.fill(p);
    ctx.strokeStyle = rgba('#6a6e80', 0.6);
    ctx.lineWidth = 0.8;
    ctx.stroke(p);
  }
  // the white underwing flash at the shoulder
  const [sx, sy] = at(-0.6, -0.55);
  ctx.fillStyle = rgba('#eeeae2', 0.85);
  ctx.beginPath();
  ctx.ellipse(sx + 2, sy + 4, 3.2, 9, 0.2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ——— the rings and chips ———

/** The two rings thrown off the pizza (the double tap): pale-gold arcs round it, the first close and bright, the second
 *  further and fainter, broken where the bird is; each a glow, a crisp line and a thin inner echo. */
function rings(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const [rr, a, lw] of [
    [PZ.r + 18, 0.95, 4],
    [PZ.r + 38, 0.65, 3],
  ] as const) {
    // the arc: all round but where the bird hides it (its right side)
    const far = rr > PZ.r + 30;
    const spans: [number, number][] = [
      [-Math.PI * (far ? 0.86 : 0.95), -0.55],
      [0.5, Math.PI * (far ? 0.86 : 0.97)],
    ];
    for (const [a0, a1] of spans) {
      ctx.strokeStyle = rgba('#ffc860', 0.25 * a);
      ctx.lineWidth = lw * 4;
      ctx.beginPath();
      ctx.arc(PZ.x, PZ.y, rr, a0, a1);
      ctx.stroke();
      ctx.strokeStyle = rgba('#fff0c0', a);
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(PZ.x, PZ.y, rr, a0, a1);
      ctx.stroke();
      ctx.strokeStyle = rgba('#ffe0a0', 0.4 * a);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(PZ.x, PZ.y, rr - 7, a0 + 0.1, a1 - 0.1);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** A chip's outline at size 1 (made once, on first use: no Path2D at load, where there is no page). */
let chipPath: Path2D | null = null;
const chipOutline = (): Path2D => (chipPath ??= new Path2D('M-1 -0.4 L-0.2 -0.8 L1 -0.3 L0.6 0.6 L-0.6 0.5 Z'));
/** A chip of crust flying off: a jagged golden-brown fleck, lit on its near side, a short speed streak. */
function chip(ctx: Ctx, x: number, y: number, s: number, rot: number, dir: number): void {
  ctx.save();
  ctx.strokeStyle = rgba('#ffe8b0', 0.55);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - Math.cos(dir) * s * 2.4, y - Math.sin(dir) * s * 2.4);
  ctx.stroke();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  const g = ctx.createLinearGradient(-1, -1, 1, 1);
  g.addColorStop(0, '#ffe0a0');
  g.addColorStop(0.5, '#d8903e');
  g.addColorStop(1, '#6a3a16');
  ctx.fillStyle = g;
  ctx.fill(chipOutline());
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9 / s;
  ctx.stroke(chipOutline());
  ctx.restore();
}

/** The two chips of the still: flung up and down off the strike. */
const CHIPS: [number, number, number, number, number][] = [
  [SP[0] - 4, SP[1] - 38, 8, 0.6, -1.9],
  [SP[0] - 18, SP[1] + 34, 7, -0.4, 2.0],
];

/** The strike: a white-gold flash where the beak meets the crust, impact ticks. */
function strike(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, SP[0], SP[1], 46, '#ffc860', 0.8);
  glowAt(ctx, SP[0], SP[1], 13, '#fffbe8', 0.8);
  ctx.restore();
  ctx.strokeStyle = '#fff4d0';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2;
  for (const a of [-2.3, -1.8, 1.8, 2.3]) {
    ctx.beginPath();
    ctx.moveTo(SP[0] + Math.cos(a) * 12, SP[1] + Math.sin(a) * 12);
    ctx.lineTo(SP[0] + Math.cos(a) * 22, SP[1] + Math.sin(a) * 22);
    ctx.stroke();
  }
}

// ——— the picture ———

function world(ctx: Ctx): void {
  wood(ctx);
  ctx.save();
  ctx.globalAlpha = 0.6;
  bough(ctx, 560, 10, 200, 2.9, 30, 1);
  bough(ctx, 0, 40, 130, 0.2, 26, 2);
  ctx.restore();
  L.surround(ctx, 0.4);
  // the mist a little paler behind the bird, so its dark back stands off it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, 400, 190, 120, '#4a5866', 0.5);
  ctx.restore();
  // the trunk, the pizza's shadow on it, the pizza and its nail
  pixels(ctx, { x: TX - 80, y: 0, w: 160, h: H }, trunkPx);
  softly(ctx, { x: PZ.x - 90, y: PZ.y - 80, w: 180, h: 180 }, (c) => {
    c.fillStyle = rgba('#100604', 0.7);
    c.beginPath();
    c.arc(PZ.x - 5, PZ.y + 6, PZ.r + 3, 0, TAU);
    c.fill();
  }, 0.25);
  L.bloom(ctx, 0.45, 70);
  pixels(ctx, { x: PZ.x - PZ.r - 4, y: PZ.y - PZ.r - 4, w: PZ.r * 2 + 8, h: PZ.r * 2 + 8 }, pizzaPx, 2);
  nail(ctx);
  rings(ctx);
  body(ctx);
}

/** The still's strike and its two chips, each a sprite of its own: they fade out as the head draws back and the beat's
 *  own flashes and chips take over, and fade back in as it settles on the crust. */
const CHIPS_BOX = { x: SP[0] - 32, y: SP[1] - 52, w: 44, h: 100 };
const STRIKE_BOX = { x: SP[0] - 48, y: SP[1] - 48, w: 96, h: 96 };

export const ECHO_CARD: CardSceneSpec = {
  id: 'echo',
  frame: 'window',
  motion: 'idle',
  focus: { x: 286, y: 146, r: 112 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'chips', motion: 'sprite', box: CHIPS_BOX, draw: (ctx) => CHIPS.forEach((c) => chip(ctx, c[0], c[1], c[2], c[3], c[4])) },
    { id: 'strike', motion: 'sprite', box: STRIKE_BOX, blend: 'lighter', draw: (ctx) => strike(ctx) },
    { id: 'head', motion: 'sprite', box: HEAD_BOX, draw: (ctx) => head(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.12, cool: 0.3, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.45),
};

/** The beat (0…1): the head draws back, strikes (TAP1), draws back, strikes again (TAP2), each a flash, a ring thrown
 *  off the pizza and a chip; then rests on the crust (the still). */
const TAP1 = 0.3;
const TAP2 = 0.58;
/** The neck's pivot (the head turns about it). */
const PIV: [number, number] = [HEAD.x + 6, HEAD.y + 42];

registerCardScene(
  ECHO_CARD,
  rareLive({
    loop: 4.5,
    at: 1.2,
    dur: 2,
    sprites: { head: 1, chips: 1, strike: 1 },
    setup(k) {
      const headS = k.sprite('head');
      const stillFx = [k.sprite('chips'), k.sprite('strike')];
      headS.pivot = PIV;
      /** the head's pull back (rad) at u: back, strike, back, strike, rest on the crust */
      const back = (u: number): number => {
        if (u < TAP1) return 0.32 * Math.sin((u / TAP1) * Math.PI) ** 0.7;
        if (u < TAP2) return 0.26 * Math.sin(((u - TAP1) / (TAP2 - TAP1)) * Math.PI) ** 0.7;
        return 0;
      };
      return {
        beat(u) {
          headS.rotation = back(u);
          // the still's strike and chips: out as the head draws back, in again as it settles after the second tap
          const a = u < 0.1 ? 1 - u / 0.1 : smooth(TAP2 + 0.1, TAP2 + 0.35, u);
          for (const s of stillFx) s.alpha = a;
        },
        draw(ctx, u) {
          for (const [tap, i] of [
            [TAP1, 0],
            [TAP2, 1],
          ] as const) {
            const q = u - tap;
            if (q < 0) continue;
            const f = flash(q, 0.18);
            if (f > 0) {
              glowFast(ctx, SP[0], SP[1], 44, '#ffc860', 0.8 * f);
              glowFast(ctx, SP[0], SP[1], 11, '#fffbe8', 0.7 * f);
            }
            // a ring thrown off the pizza, spreading and fading
            const rq = q / 0.4;
            if (rq < 1) {
              ctx.save();
              ctx.globalAlpha = (1 - rq) * 0.9;
              ctx.strokeStyle = '#fff0c0';
              ctx.lineWidth = 3 - rq * 2;
              ctx.beginPath();
              ctx.arc(PZ.x, PZ.y, PZ.r + 8 + rq * 70, -Math.PI * 0.95, -0.55);
              ctx.moveTo(PZ.x + Math.cos(0.5) * (PZ.r + 8 + rq * 70), PZ.y + Math.sin(0.5) * (PZ.r + 8 + rq * 70));
              ctx.arc(PZ.x, PZ.y, PZ.r + 8 + rq * 70, 0.5, Math.PI * 0.97);
              ctx.stroke();
              ctx.restore();
            }
            // a chip flying
            const cq = q / 0.45;
            if (cq < 1) {
              const c = CHIPS[i];
              const dx = Math.cos(c[4]) * 90 * cq;
              const dy = Math.sin(c[4]) * 70 * cq + 80 * cq * cq;
              ctx.save();
              ctx.globalAlpha = 1 - cq * cq;
              chip(ctx, SP[0] + dx, SP[1] + dy, c[2], c[3] + cq * 6, c[4]);
              ctx.restore();
            }
          }
        },
      };
    },
  }),
);
