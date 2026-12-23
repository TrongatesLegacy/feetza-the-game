// Echo Smack's card (Rare: a still and one idle beat; pick EC5 from the feet budget re-gate, the woodpecker; painted in
// Rare batch 31, 2026-12-17). The card gives every hit a chance to land twice, so: in a misty pine wood at dawn a pizza
// is nailed to a pine trunk and a woodpecker clinging to the trunk's side double-taps its crust; two rings of sound are
// thrown off the pizza and two chips of crust fly. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the pizza itself, struck like a drum: its two rings are
// pale-gold arcs of light thrown off it, warming the bird's breast and crest, the chips and the bark round it; the
// wood falls away into a cool blue-grey haze of misty trunks; the dawn shaft is only a thin rim down the bird's back and
// the trunk's right edge. The bird is painted pixel by pixel as one form from one outline (a spine from the tail's tip
// up the body, the neck curving forward into the head and the head's line running on down the bill, the crest and the
// primaries melted into it; the crest, the face's stripes and the wing colour zones within it; feathers in scalloped
// rows that follow it, with a lit side and a shade side), the trunk's plated bark as a lit cylinder.
//
// Far to near: the haze and the far trunks, the boughs, the trunk with its old peck holes, the pizza and its nail, the
// rings (still); the bird (a sprite: it drums by swinging back and forth from its tail's tip, propped on the bark, as a
// woodpecker does). Live: tap, tap: the bird swings back and strikes twice, each strike a flash, a ring thrown off the
// pizza and a chip flying; and all loop (the ambient, so it never pauses) mist drifting through the wood, dust rising
// in the pizza's light and the drum's echo humming on in faint rings spreading off the pizza.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, ambientMotes, flash, rareLive } from '../../art/scene/rare';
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
//
// One bird from one outline (Tron's drawing rule, 2026-12-22): a spine (a smooth curve from the tail's tip up the body,
// the neck curving forward into the head and on down the bill to its tip) with a radius along it, the bird the round
// tube round it; the crest a short spine swept back off the crown and the folded wing's long primaries a spine down over
// the rump, each melted into the main one (a smooth union), so there's one silhouette and the ink only round it. The
// crest, the face's stripes, the wing and the bill are colour zones within it, never shapes laid on it. The bill is the
// spine's tapering end in profile: its near side only, a gape line from the tip back to the mouth's corner.

type Key = [number, number, number];
/** A spine sampled along a Catmull-Rom curve through its keys (x, y, radius), with its arc length at each sample. */
interface Spine {
  x: number[];
  y: number[];
  r: number[];
  s: number[];
  box: [number, number, number, number];
}
const cr = (a: number, b: number, c: number, d: number, t: number): number =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function spine(keys: Key[], per = 10): Spine {
  const sp: Spine = { x: [], y: [], r: [], s: [], box: [1e9, 1e9, -1e9, -1e9] };
  const n = keys.length;
  for (let i = 0; i < n - 1; i++) {
    const [a, b, c, d] = [keys[Math.max(0, i - 1)], keys[i], keys[i + 1], keys[Math.min(n - 1, i + 2)]];
    for (let j = 0; j < per; j++) {
      const t = j / per;
      sp.x.push(cr(a[0], b[0], c[0], d[0], t));
      sp.y.push(cr(a[1], b[1], c[1], d[1], t));
      sp.r.push(Math.max(0.4, cr(a[2], b[2], c[2], d[2], t)));
    }
  }
  const e = keys[n - 1];
  sp.x.push(e[0]);
  sp.y.push(e[1]);
  sp.r.push(e[2]);
  let len = 0;
  for (let i = 0; i < sp.x.length; i++) {
    if (i) len += Math.hypot(sp.x[i] - sp.x[i - 1], sp.y[i] - sp.y[i - 1]);
    sp.s.push(len);
    const m = sp.r[i];
    sp.box = [Math.min(sp.box[0], sp.x[i] - m), Math.min(sp.box[1], sp.y[i] - m), Math.max(sp.box[2], sp.x[i] + m), Math.max(sp.box[3], sp.y[i] + m)];
  }
  return sp;
}
/** The nearest point of a spine's tube: d the signed distance to its surface (negative inside), s the arc length
 *  there, v the side (−1 … 1 across the tube: + to the right of the spine's travel, so the back going up, the top going
 *  forward), r the radius there. */
interface Near {
  d: number;
  s: number;
  v: number;
  r: number;
}
function near(sp: Spine, x: number, y: number): Near {
  const b = sp.box;
  if (x < b[0] - 12 || y < b[1] - 12 || x > b[2] + 12 || y > b[3] + 12) return { d: 12, s: 0, v: 0, r: 1 };
  // (the surface from the nearest tube, d; the frame from the nearest point of the spine itself, so s and v run on
  // smoothly however the radius changes)
  let best: Near = { d: 1e9, s: 0, v: 0, r: 1 };
  let bdd = 1e9;
  for (let i = 0; i < sp.x.length - 1; i++) {
    const ax = sp.x[i];
    const ay = sp.y[i];
    const dx = sp.x[i + 1] - ax;
    const dy = sp.y[i + 1] - ay;
    const ll = dx * dx + dy * dy || 1;
    const t = sat(((x - ax) * dx + (y - ay) * dy) / ll);
    const qx = x - ax - dx * t;
    const qy = y - ay - dy * t;
    const dd = Math.hypot(qx, qy);
    const r = sp.r[i] + (sp.r[i + 1] - sp.r[i]) * t;
    const d = dd - r;
    if (d < best.d) best.d = d;
    if (dd < bdd) {
      bdd = dd;
      best.s = sp.s[i] + (sp.s[i + 1] - sp.s[i]) * t;
      best.v = (Math.sign(dx * qy - dy * qx) * dd) / r;
      best.r = r;
    }
  }
  return best;
}
function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

/** The bird at rest (the still: struck forward, the bill's tip on the crust), clinging upright to the trunk's side: the
 *  stiff tail propped on the bark, the body upright, the neck rising and curving forward into the head, the head's
 *  line running on straight down the bill. */
const MAIN = spine([
  [311, 303, 3.5],
  [318, 278, 9],
  [329, 250, 16],
  [340, 221, 30],
  [347, 189, 34],
  [351, 160, 26],
  [353, 140, 17],
  [349, 118, 21.5],
  [334, 120, 8.5],
  [320, 127.5, 4.2],
  [SP[0] + 0.5, SP[1], 0.5],
]);
/** The crest: a pointed red tuft swept back and up off the crown. */
const CREST = spine([
  [346, 101, 9],
  [362, 92, 8],
  [380, 87, 5],
  [396, 86, 1],
]);
/** The folded wing's primaries: long and dark, down over the rump past the tail's root. */
const PRIM = spine([
  [370, 200, 13],
  [363, 232, 10],
  [347, 258, 5],
  [334, 271, 1],
]);
/** Where the bill starts (arc length on the main spine) and the head's frame: its middle, the bill's direction (A), its
 *  top (U). */
const BILL_S = (() => {
  // (the sample nearest the bill-base key)
  let bi = 0;
  for (let i = 0; i < MAIN.x.length; i++) if (Math.hypot(MAIN.x[i] - 334, MAIN.y[i] - 120) < Math.hypot(MAIN.x[bi] - 334, MAIN.y[bi] - 120)) bi = i;
  return MAIN.s[bi] + 1;
})();
const HC: [number, number] = [349, 117];
const HR = 21;
const HA: [number, number] = (() => {
  const dx = SP[0] - 334;
  const dy = SP[1] - 120;
  const l = Math.hypot(dx, dy);
  return [dx / l, dy / l];
})();
const HU: [number, number] = [-HA[1], HA[0]];
/** The eye (in the black band between the red crown and the white face stripe). */
const EYE: [number, number] = [HC[0] + HA[0] * 6 + HU[0] * 3, HC[1] + HA[1] * 6 + HU[1] * 3];

/** A polyline's distance and how far along it (0…1) the nearest point is. */
function along(pts: [number, number][], x: number, y: number): [number, number] {
  let bd = 1e9;
  let bt = 0;
  let acc = 0;
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const dx = pts[i + 1][0] - ax;
    const dy = pts[i + 1][1] - ay;
    const l = Math.hypot(dx, dy) || 1;
    const t = sat(((x - ax) * dx + (y - ay) * dy) / (l * l));
    const d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
    if (d < bd) {
      bd = d;
      bt = (acc + t * l) / total;
    }
    acc += l;
  }
  return [bd, bt];
}
/** The white stripe: from the bill's root under the eye, back across the cheek and down the neck's side to the
 *  shoulder. The red moustache: from the lower bill's root back under it. */
const STRIPE: [number, number][] = [
  [335, 123],
  [346, 125],
  [355, 128],
  [358, 137],
  [357, 149],
  [354, 161],
];
const TACHE: [number, number][] = [
  [337, 127],
  [345, 130.5],
  [351, 132],
];
/** The folded wing on the body's back: an ellipse (its leading edge down the body's side). */
const WING = { x: 367, y: 193, rx: 21, ry: 50, ang: 0.16 };
const wingQ = (x: number, y: number): number => {
  const c = Math.cos(-WING.ang);
  const s = Math.sin(-WING.ang);
  const dx = x - WING.x;
  const dy = y - WING.y;
  return Math.hypot((dx * c - dy * s) / WING.rx, (dx * s + dy * c) / WING.ry);
};

/** The bird at (x, y): its signed distance (one outline: the spines melted together), how deep in it is (e, card
 *  units), the radius it rounds over with there, which spine is nearest (0 main, 1 crest, 2 primaries) and that spine's
 *  frame. */
interface BirdAt {
  d: number;
  R: number;
  part: number;
  n: Near;
  /** how near the primaries' own edge is (for their overlap shade on the body) */
  pd: number;
}
function birdAt(x: number, y: number): BirdAt {
  const a = near(MAIN, x, y);
  const b = near(CREST, x, y);
  const c = near(PRIM, x, y);
  const d = smin(smin(a.d, b.d, 7), c.d, 6);
  const ds = [a.d, b.d, c.d];
  const ns = [a, b, c];
  let part = 0;
  for (let i = 1; i < 3; i++) if (ds[i] < ds[part]) part = i;
  // the radius the form rounds over with: blended softly between the spines, so the height has no step at a join
  let wsum = 0;
  let R = 0;
  for (let i = 0; i < 3; i++) {
    const w = Math.exp(-(ds[i] - ds[part]) / 3);
    wsum += w;
    R += w * ns[i].r;
  }
  return { d, R: R / wsum, part, n: ns[part], pd: c.d };
}
/** The form's height out of the picture (a round tube over the outline). */
const heightOf = (f: BirdAt): number => {
  const e = Math.min(-f.d, f.R);
  return e > 0 ? Math.sqrt(e * (2 * f.R - e)) : 0;
};

/** The feathers' rows: scallops in a frame (cu across, rv along); f 0 at a feather's tip … 1 at its root. */
const feathers = (cu: number, rv: number): number => {
  const row = Math.floor(rv);
  const c0 = cu + (row & 1) * 0.5;
  const c = c0 - Math.floor(c0) - 0.5;
  const v = rv - 0.55 * Math.sqrt(Math.max(0, 1 - 4 * c * c));
  return v - Math.floor(v);
};

/** The bird pixel by pixel: one form from one outline (normals from its height's slopes), feathered in scallops that
 *  follow its spine, coloured as a pileated woodpecker (sooty black, the red crest over the crown, a white stripe from
 *  the bill under the eye and down the neck, a red moustache, a white chin), lit gold from the pizza on its breast and
 *  face, cool in the shade, the dawn's thin rim down its back. */
function birdPx(x: number, y: number, o: Float32Array): void {
  const f0 = birdAt(x, y);
  if (f0.d >= 0.5) return;
  const e = 0.7;
  const h0 = heightOf(f0);
  const gx = (heightOf(birdAt(x + e, y)) - heightOf(birdAt(x - e, y))) / (2 * e);
  const gy = (heightOf(birdAt(x, y + e)) - heightOf(birdAt(x, y - e))) / (2 * e);
  const { part, n: sn } = f0;
  // the head's frame (in head radii): hx along the bill, hy up over the crown
  const hx = ((x - HC[0]) * HA[0] + (y - HC[1]) * HA[1]) / HR;
  const hy = ((x - HC[0]) * HU[0] + (y - HC[1]) * HU[1]) / HR;
  const isBill = part === 0 && sn.s > BILL_S + 2.2 * sn.v * sn.v;
  const wq = wingQ(x, y);
  const onWing = part === 0 && wq < 1 && !isBill;
  // the feathers: small scallops on the head and neck, bigger on the breast, long on the wing, the primaries and the crest
  let ff: number;
  // (scallops a fixed size in card units: smaller up the neck and over the head)
  const small = smooth(120, 160, sn.s);
  const across = sn.v * sn.r;
  if (part === 1) ff = feathers(sn.v * 1.6, sn.s / 9);
  else if (part === 2) ff = feathers(sn.v * 1.2, sn.s / 14);
  else if (onWing) ff = feathers(across / 9, sn.s / 11);
  else ff = feathers(across / (8 - 3 * small), sn.s / (8 - 3.5 * small));
  // the head's and the throat's feathers are velvet-fine: no scallops near the head (where the spine turns from the neck
  // into the head, so the rows would meet at an angle under the jaw)
  const velvet = 1 - smooth(1.25, 1.75, Math.hypot(hx, hy));
  if (part === 0) ff += (0.5 - ff) * velvet * 0.92;
  if (isBill) ff = 0.5;
  const tip = smooth(0.0, 0.18, ff) * (1 - smooth(0.85, 1, ff));
  const fcol = 1 - smooth(0, 0.12, ff);
  const n = norm3([-gx * 1.1, -gy * 1.1 - (1 - tip) * 0.12, 1]);
  // its colours
  let col: RGB = lerp3(hex('#24242c'), hex('#34343e'), fcol);
  if (onWing) {
    col = lerp3(hex('#18181f'), hex('#282832'), fcol);
    // the white underwing flash at the shoulder
    const fl = (1 - smooth(0.1, 0.24, Math.hypot((x - WING.x + 12) / 4, (y - WING.y + 30) / 10) / 2.2)) * 0.9;
    col = lerp3(col, hex('#e6e2da'), fl);
  }
  if (part === 2) col = lerp3(hex('#14141a'), hex('#22222a'), fcol);
  if (part === 0 && sn.s < 60) col = lerp3(hex('#14141a'), hex('#1e1e26'), fcol);
  // the head: the red crown and crest, the black band through the eye, the white stripe from the bill down the neck,
  // the red moustache, the white chin
  let red = 0;
  if (part === 1) red = 1;
  else if (part === 0 && sn.s > 150 && !isBill) red = smooth(0.12, 0.3, hy - 0.08 * hx) * smooth(-1.6, -1.1, hx);
  const [sd, st] = along(STRIPE, x, y);
  const white = part === 0 && !isBill ? (1 - smooth(2.6 - st * 1.2, 4.4 - st * 1.6, sd)) * smooth(1, 0.8, st) : 0;
  const [td] = along(TACHE, x, y);
  const tache = part === 0 && !isBill ? 1 - smooth(1.4, 2.8, td) : 0;
  const nearHead = 1 - smooth(1.05, 1.35, Math.hypot(hx, hy));
  const chin = part === 0 && !isBill ? smooth(-0.7, -0.95, hy) * smooth(0.45, 0.8, hx) * (1 - tache) * nearHead : 0;
  if (red > 0) col = lerp3(col, lerp3(hex('#c41810'), hex('#ee3a22'), fcol * 0.6), red);
  col = lerp3(col, hex('#ece8e0'), Math.max(white, chin) * (1 - red));
  col = lerp3(col, hex('#c81e16'), tache * (1 - white));
  if (isBill) {
    // the bill: horn grey, the upper mandible lit, the lower darker under the gape (its near side only)
    col = sn.v > 0 ? lerp3(hex('#8a8476'), hex('#d8ccb0'), smooth(0.1, 0.9, sn.v)) : lerp3(hex('#4a4640'), hex('#6a6458'), smooth(-0.9, -0.2, sn.v));
  }
  // lit from the pizza (to the left, in front) and the strike's glow
  const Lx = L.x - x;
  const Ly = L.y - y;
  const Lz = 50;
  const ll = Math.hypot(Lx, Ly, Lz);
  const fall = 1 / (1 + (ll / 120) ** 2);
  const nd = (n[0] * Lx + n[1] * Ly + n[2] * Lz) / ll;
  const key = smooth(0.02, 0.3, nd) * (0.45 + 0.55 * nd) * fall;
  const dark = col[0] < 80 ? 1 : 0;
  // (the pale feathers stay pale in the shade: a cool grey, not a black)
  const amb = 0.3 + 0.18 * Math.max(0, -n[1]) + (dark ? 0 : 0.3);
  const kg = dark ? 1.4 : 2.2;
  // black plumage stays black: the light shows as gold edges on the feather tips and a sheen, not a brown wash
  const edgeLit = smooth(0.0, 0.08, ff) * (1 - smooth(0.08, 0.3, ff)) * 1.5 * (isBill ? 0 : 1);
  let R = col[0] * (amb * 0.75 + key * kg) + (14 + 120 * edgeLit) * key * dark;
  let G = col[1] * (amb * 0.85 + key * kg * 0.8) + (9 + 84 * edgeLit) * key * dark;
  let B = col[2] * (amb * 1.15 + key * kg * 0.45) + (3 + 30 * edgeLit) * key * dark;
  // the shade side's cool blue-grey sheen off the sky
  const skyK = Math.max(0, n[0] * 0.5 - n[1] * 0.6 + n[2] * 0.3) * (1 - key) * dark;
  R += 22 * skyK;
  G += 30 * skyK;
  B += 44 * skyK;
  // a sheen: gold on the lit side
  const hv = norm3([Lx / ll, Ly / ll, Lz / ll + 1]);
  const sp = Math.pow(Math.max(0, n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]), 16) * fall * 1.6 * (isBill ? 1.3 : tip);
  R += 255 * sp;
  G += 210 * sp;
  B += 140 * sp;
  // feather tips catch a little light; their roots under the next row are dark
  const ridge = (1 - tip) * 0.35;
  R *= 1 - ridge;
  G *= 1 - ridge;
  B *= 1 - ridge * 0.8;
  // shade, not lines: the folded wing's edge lies over the body (a soft shade on the body just outside it, a lit lip
  // just inside), and the primaries over the rump (the same)
  if (part === 0 && !isBill) {
    const lip = smooth(0.84, 0.97, wq) * (1 - smooth(0.97, 1.0, wq));
    const under = smooth(1.0, 1.04, wq) * (1 - smooth(1.04, 1.2, wq));
    const ov = f0.pd > 0 ? (1 - smooth(0, 3.5, f0.pd)) * smooth(200, 230, y) : 0;
    const dk = 1 - 0.55 * Math.max(under, ov);
    R = R * dk + 26 * lip * key;
    G = G * dk + 19 * lip * key;
    B = B * dk + 10 * lip * key;
  }
  // the gape: the bill's one dark line, from its tip back to the mouth's corner (the near side only)
  if (isBill) {
    const g = 1 - smooth(0.06, 0.2, Math.abs(sn.v + 0.05));
    R *= 1 - 0.85 * g;
    G *= 1 - 0.85 * g;
    B *= 1 - 0.8 * g;
  }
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
  // the ink line, round the silhouette only
  const ink = 1 - smooth(0.15, 0.95, -f0.d);
  o[0] = tone(R * (1 - ink) + 8 * ink);
  o[1] = tone(G * (1 - ink) + 8 * ink);
  o[2] = tone(B * (1 - ink) + 12 * ink);
  o[3] = smooth(0.5, -0.3, f0.d) * (h0 >= 0 ? 1 : 1);
}

/** The bird's box (the whole bird: it's one sprite, rocking on its tail as it drums). */
const BIRD_BOX = { x: SP[0] - 4, y: 76, w: 404 - SP[0], h: 232 };

/** The eye: a pale iris round a black pupil, a glint, a thin dark ring. */
function eye(ctx: Ctx): void {
  const [ex, ey] = EYE;
  ctx.fillStyle = '#f4ecd0';
  ctx.beginPath();
  ctx.arc(ex, ey, 3.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#0a0806';
  ctx.beginPath();
  ctx.arc(ex - 0.5, ey, 2.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ex - 1.4, ey - 1.1, 0.85, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(ex, ey, 3.6, 0, TAU);
  ctx.stroke();
}

function bird(ctx: Ctx): void {
  // where it presses on the bark (its belly, its tail's tip): with it, so they go as it swings off
  L.contact(ctx, 322, 228, 10, 30, 0.5);
  L.contact(ctx, 314, 297, 9, 6, 0.8);
  pixels(ctx, BIRD_BOX, birdPx, 2);
  eye(ctx);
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
    { id: 'bird', motion: 'sprite', box: BIRD_BOX, draw: (ctx) => bird(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.12, cool: 0.3, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.45),
};

/** The beat (0…1): the bird draws back, strikes (TAP1), draws back, strikes again (TAP2), each a flash, a ring thrown
 *  off the pizza and a chip; then rests on the crust (the still). */
const TAP1 = 0.3;
const TAP2 = 0.58;
/** How long a chip flies (of the beat): the second's is down and gone before the beat ends (no pop at its end). */
const CHIP_T = 0.38;
/** What the bird rocks on as it drums: its tail's tip, propped on the bark (the whole bird swings from it, as a
 *  woodpecker's does, so the head and neck stay one with the body). */
const PIV: [number, number] = [313, 299];

/** The ambient (all loop, under the beat): mist drifting slowly through the wood, each wisp swelling in and thinning out
 *  as it goes; dust rising through the pizza's light; and the drum's echo humming on: faint rings spreading slowly off
 *  the pizza, one after another. */
function echoAmbient(calm: boolean) {
  const h = (i: number, j: number): number => {
    const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const wisps = Array.from({ length: calm ? 3 : 7 }, (_, i) => ({
    x: h(i, 1) * W,
    y: 150 + h(i, 2) * 140,
    w: 60 + h(i, 3) * 70,
    ph: h(i, 4),
    a: 0.05 + h(i, 5) * 0.05,
  }));
  const motes = ambientMotes({
    box: { x: PZ.x - 110, y: 30, w: 220, h: 250 },
    n: 18,
    cross: 2,
    size: [0.6, 1.3],
    col: '#ffe0a0',
    a: 0.7,
    lit: (x, y) => 1 / (1 + ((x - L.x) ** 2 + (y - L.y) ** 2) / 90 ** 2),
    calm,
  });
  return {
    draw(ctx: Ctx, p: number) {
      // the mist: each wisp drifts 50 units right over the loop, in and out again
      ctx.save();
      for (const m of wisps) {
        const f = (p + m.ph) % 1;
        const a = m.a * Math.sin(Math.PI * f) ** 2;
        ctx.save();
        ctx.translate(m.x + f * 50, m.y);
        ctx.scale(m.w / 20, 1);
        glowFast(ctx, 0, 0, 20, '#7a8a9c', a);
        ctx.restore();
      }
      ctx.restore();
      motes.draw?.(ctx, p, -1);
      // the echo's hum: three faint rings a loop spreading off the pizza (broken where the bird is), fading as they go
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const q = (p * 3 + i / 3) % 1;
        const r = PZ.r + 24 + q * 70;
        const a = 0.16 * Math.sin(Math.PI * q) ** 1.5;
        ctx.strokeStyle = rgba('#ffd890', a);
        ctx.lineWidth = 1.4;
        // (broken short of the bird: it ends where the arc would reach the trunk's right edge)
        const a0 = Math.acos(Math.min(1, 58 / r));
        ctx.beginPath();
        ctx.arc(PZ.x, PZ.y, r, -Math.PI * 0.92, -a0);
        ctx.moveTo(PZ.x + Math.cos(a0) * r, PZ.y + Math.sin(a0) * r);
        ctx.arc(PZ.x, PZ.y, r, a0, Math.PI * 0.92);
        ctx.stroke();
      }
      ctx.restore();
    },
  };
}

registerCardScene(
  ECHO_CARD,
  rareLive({
    loop: 4.5,
    at: 1.2,
    dur: 2,
    sprites: { bird: 1, chips: 1, strike: 1 },
    setup(k) {
      const birdS = k.sprite('bird');
      const stillFx = [k.sprite('chips'), k.sprite('strike')];
      birdS.pivot = PIV;
      /** the bird's swing back off the crust (rad) at u: back, strike, back, strike, rest on the crust */
      const back = (u: number): number => {
        if (u < TAP1) return 0.075 * Math.sin((u / TAP1) * Math.PI) ** 0.7;
        if (u < TAP2) return 0.06 * Math.sin(((u - TAP1) / (TAP2 - TAP1)) * Math.PI) ** 0.7;
        return 0;
      };
      return {
        beat(u) {
          birdS.rotation = back(u);
          // the still's strike and chips: out as the bird draws back, in again as it settles after the second tap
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
            const cq = q / CHIP_T;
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
    ambient: (k) => echoAmbient(k.calm),
  }),
);
