// Dough Spinner's card (Rare: a still and one idle beat). The card charges the meter as you swirl the peel in circles,
// so: over the Bay of Naples at blue hour (pizza's home town: Vesuvius dark across the water, the shore's lights strung
// along it) a pizzaiolo's wooden peel, whole and in clean profile, sweeps round the top of a circle with a disc of dough
// lifting off its blade, and the circle it has swept is drawn behind it in flung flour: one broad ribbon round the whole
// ring, thin, cool and scattered at its tail, thickening and turning gold as it comes round to the blade, a gauge nearly
// full; where it meets the blade it's white-gold, the one light. No foot (re-pitched in Rare batch 46 after the dust
// devil's dough disc failed fidelity in batches 36 and 38 and a dough pilot in 45: the gate's DS7, the charging swirl).
//
// Lit with the kit's lighting pass (keyLight): the ring's hot end at the blade lights the peel's wood, its charred rim
// and the dough's underside from below; the rest of the ring lights what's near it by how charged it is; the blue hour
// is the cool fill, a cool rim from the sky on the peel's upper edges, the surround navy.
//
// Far to near: the sky, Vesuvius, the shore's lights, the bay (pixel by pixel, the ring's gold and the lights laid on
// the water); the ring's glow, the ribbon (pixel by pixel) and the flour flung off it (still); the peel (a sprite:
// blade, neck and handle painted pixel by pixel from one outline); the dough (a sprite). Live: a pulse of gold runs
// round the ring from its tail to the blade, the ring flares charged and its gap closes, the peel rocks on along its
// swing and back, the dough lifts and tips, a puff of flour flies off its rim. All loop the peel rocks on along its
// swing with the dough turning on it, glints run round the ribbon, flour sheds off it and the shore's lights twinkle
// (the ambient: loops never pause).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, bump, rareLive, rise } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#120c1e';

// ——— noise and colour ———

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
type V3 = [number, number, number];
type Pt = [number, number];
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul3 = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
const add3 = (a: RGB, b: RGB, k = 1): RGB => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** Each channel of a times b's (0…255 as 0…1): a colour lit by a light. */
const tint3 = (a: RGB, b: RGB, k = 1): RGB => [(a[0] * b[0] * k) / 255, (a[1] * b[1] * k) / 255, (a[2] * b[2] * k) / 255];
function norm3(v: V3): V3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
const dot3 = (a: readonly number[], b: readonly number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A soft shoulder for bright values (a hot light rolls off to white rather than clipping). */
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));
const put = (o: Float32Array, c: RGB, a = 1): void => {
  o[0] = tone(c[0]);
  o[1] = tone(c[1]);
  o[2] = tone(c[2]);
  o[3] = a;
};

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

// ——— the ring: the circle the peel has swept ———

/** The ring's middle, half axes and tilt (radians): the circle the blade's middle has swept, seen a little from below. */
const C: Pt = [302, 160];
const RX = 116;
const RY = 86;
const TILT = -0.1;
const CT = Math.cos(TILT);
const ST = Math.sin(TILT);
/** Where the blade is on the ring (its angle; the peel travels clockwise, towards a larger angle) and the gap ahead of
 *  it, still to sweep (radians): the gauge nearly full. */
const PHB = 3.5;
const GAP = 0.3;
/** A point on the ring at angle a (and `out` units outward). */
function ringAt(a: number, out = 0): Pt {
  const ex = RX * Math.cos(a);
  const ey = RY * Math.sin(a);
  const l = Math.hypot(ex / RX, ey / RY) || 1;
  // the outward normal of the ellipse
  const nx = Math.cos(a) / RX;
  const ny = Math.sin(a) / RY;
  const nl = Math.hypot(nx, ny) || 1;
  const x = ex / l + (out * nx) / nl;
  const y = ey / l + (out * ny) / nl;
  return [C[0] + x * CT - y * ST, C[1] + x * ST + y * CT];
}
/** How charged the ring is at angle a (0 at its tail, just ahead of the blade, … 1 at the blade), or -1 in the gap. */
function chargeAt(a: number): number {
  const back = (((PHB - a) % TAU) + TAU) % TAU;
  if (back > TAU - GAP) return -1;
  return 1 - back / (TAU - GAP);
}
/** The ribbon's half width at charge s (card units). */
const halfW = (s: number): number => (9.5 + 8.5 * s) * (0.4 + 0.6 * smooth(0, 0.16, s));

/** The blade's middle (on the ring) and the handle's end; the peel's axis from the blade to the handle. */
const B: Pt = ringAt(PHB, 2);
/** The peel's axis: its angle (down and to the right, out of the ring) and length, blade middle to handle end. */
const AX_ANG = 0.46;
const AX = { ux: Math.cos(AX_ANG), uy: Math.sin(AX_ANG), len: 222 };
const E: Pt = [B[0] + AX.ux * AX.len, B[1] + AX.uy * AX.len];
/** Across the peel: a unit normal (pointing up and right of the axis). */
const NX = AX.uy;
const NY = -AX.ux;

/** The ring's hot end where it meets the blade (the card's one light): at the blade's trailing edge, on our side of it. */
const HOT: Pt = ringAt(PHB - 0.62, 2);
const L = keyLight({ x: HOT[0], y: HOT[1], col: '#ffbc4c', reach: 250, dark: '#070b28', fill: '#2c3a7a', hot: '#fffbe6', rimCol: '#ffe2a0' });
const KEY_COL: RGB = hex('#ffc463');
const GOLD: RGB = hex('#ffbe50');

/** Points along the ring from its tail to the blade (x, y, charge), for its glow, its light on the peel and the beat. */
const RING = Array.from({ length: 160 }, (_, i) => {
  const s = i / 159;
  const a = PHB - (1 - s) * (TAU - GAP);
  const [x, y] = ringAt(a);
  return { x, y, s, a };
});
/** The ring as a few lights for the peel: the warm half, strength by charge. */
const RING_LIGHTS = RING.filter((_, i) => i % 12 === 6 && i > 50).map((p) => ({ x: p.x, y: p.y, k: 0.7 * p.s ** 2.2 }));

// ——— the background, pixel by pixel ———

/** The sea's far edge (the horizon) and Vesuvius's outline. */
const SEA_Y = 202;
function vesuvius(x: number): number {
  // the Gran Cono (steep, its crater's top cut flat) and Monte Somma's older ridge to its left, out of the bay at the right
  const cone = 76 * Math.max(0, 1 - Math.max(0, Math.abs(x - 478) - 11) / 120) ** 1.6;
  const somma = 54 * Math.max(0, 1 - Math.abs(x - 404) / 112) ** 1.35;
  const h = Math.max(cone, somma, 0) + 2.5 * (fbm(x * 0.06, 7, 3) - 0.5) * smooth(0, 10, Math.max(cone, somma));
  return SEA_Y - h;
}
/** The far shore at the left (Posillipo and the city's waterfront): its top. */
const shoreY = (x: number): number => SEA_Y - 4 - 6 * smooth(170, 0, x) - 3 * fbm(x * 0.06, 2, 3);

/** A light on the shore: where it is and how bright. */
const SHORE_LIGHTS = Array.from({ length: 90 }, (_, i) => {
  const x = hash(i, 1) < 0.62 ? hash(i, 2) * 230 : 300 + hash(i, 3) * 250;
  const top = x < 260 ? shoreY(x) : Math.min(vesuvius(x), SEA_Y);
  const y = x < 260 ? top + 1 + hash(i, 4) * (SEA_Y - top - 1.5) : SEA_Y - 1 - hash(i, 5) * Math.min(14, (SEA_Y - top) * 0.5);
  return { x, y, k: 0.4 + 0.6 * hash(i, 6), warm: hash(i, 7) < 0.8 };
});

const SKY_TOP: RGB = hex('#0b1144');
const SKY_MID: RGB = hex('#22359c');
const SKY_LOW: RGB = hex('#5a6ad0');
const AFTER: RGB = hex('#f4906c');
function skyPx(x: number, y: number): RGB {
  const t = sat(y / SEA_Y);
  let c = t < 0.55 ? lerp3(SKY_TOP, SKY_MID, t / 0.55) : lerp3(SKY_MID, SKY_LOW, (t - 0.55) / 0.45);
  // the last of the afterglow low at the left
  const g = smooth(0.62, 1, t) * smooth(420, 0, x);
  c = lerp3(c, AFTER, 0.55 * g * g);
  // the haze along the horizon
  c = lerp3(c, hex('#5a64a8'), 0.3 * smooth(150, SEA_Y, y));
  // a thin high cloud streak or two, dark against the sky
  const cl = smooth(0.6, 0.78, fbm(x * 0.006 + 9, y * 0.06, 4)) * smooth(40, 80, y) * (1 - smooth(130, 165, y));
  c = lerp3(c, lerp3(hex('#141e52'), hex('#8a6a90'), 0.3 * smooth(300, 0, x)), 0.5 * cl);
  // stars, sparse and faint, high up
  if (y < 110) {
    const h = hash(Math.floor(x * 0.7), Math.floor(y * 0.7));
    if (h > (x > 340 ? 0.993 : 0.9965)) c = lerp3(c, [220, 230, 255], (x > 340 ? 0.65 : 0.5) * (1 - y / 110));
  }
  return c;
}

/** The water's level under the ring, its mirror line. */
const MIRROR_Y = 263;
/** The ribbon's charge at a point if the point is on the ribbon (its middle band), else -1. */
function ringBand(x: number, y: number): number {
  const dx = x - C[0];
  const dy = y - C[1];
  const qx = (dx * CT + dy * ST) / RX;
  const qy = (-dx * ST + dy * CT) / RY;
  const a = Math.atan2(qy, qx);
  const s = chargeAt(a);
  if (s < 0) return -1;
  const d = (Math.hypot(qx, qy) - 1) * Math.hypot(RX * Math.cos(a), RY * Math.sin(a));
  return Math.abs(d) < halfW(s) * 0.8 ? s : -1;
}

function worldPx(x: number, y: number, o: Float32Array): void {
  let c: RGB;
  if (y < SEA_Y) {
    c = skyPx(x, y);
    // Vesuvius: dark slate in the haze, its foot paler, a faint cool rim along its crest
    const vy = vesuvius(x);
    if (y > vy) {
      const d = y - vy;
      // the haze thickening towards its foot, the slopes facing the afterglow (left) a touch rosier
      const haze = smooth(130, SEA_Y, y);
      const slope = vesuvius(x + 2) - vesuvius(x - 2);
      c = lerp3(hex('#11143c'), hex('#2e3a7a'), 0.6 * haze);
      c = lerp3(c, hex('#4a3a6a'), 0.35 * smooth(0, 1.5, slope) * (1 - haze));
      c = lerp3(c, hex('#11163c'), 0.35 * smooth(0, -1.5, slope) * (1 - haze));
      // gullies down the cone and lava ridges, fading into the haze
      const gul = Math.sin(x * 0.55 + 4 * fbm(x * 0.03, y * 0.03, 3) + (y - vy) * 0.05);
      c = mul3(c, 1 + 0.1 * gul * (1 - haze) * smooth(0, 8, d));
      // a crisp cool rim along the crest, and on the flank turned to the ring (its left) the ring's gold, fading down
      c = lerp3(c, lerp3(hex('#a8b0ec'), hex('#d8a8c0'), smooth(0, 1.5, slope)), 0.9 * Math.exp(-d / 0.8));
      const toRing = smooth(0, -1.2, slope) * smooth(300, 400, x);
      c = lerp3(c, hex('#ffb860'), 0.55 * toRing * Math.exp(-d / 1.6));
      c = add3(c, [120, 70, 30], 0.25 * toRing * Math.exp(-d / 12) * (1 - haze));
    }
    // the far shore at the left: a low dark strip
    if (x < 260 && y > shoreY(x)) c = lerp3(hex('#141a46'), hex('#26306a'), 0.4 * fbm(x * 0.1, y * 0.2, 3));
  } else {
    // the bay: the sky laid on the water, darker towards us, ripples across it
    const t = (y - SEA_Y) / (H - SEA_Y);
    c = lerp3(hex('#4050a0'), hex('#0b1236'), smooth(0, 0.7, t));
    c = lerp3(c, AFTER, 0.22 * (1 - smooth(0, 0.25, t)) * smooth(380, 0, x));
    const rip = fbm(x * 0.03 / (0.3 + t), y * 0.55, 4);
    c = mul3(c, 0.82 + 0.36 * rip);
    // glints of sky light on the ripples' crests
    const cr = smooth(0.66, 0.74, fbm(x * 0.06 / (0.3 + t) + 4, y * 0.9, 3));
    c = lerp3(c, hex('#9aa8e4'), 0.4 * cr * (1 - 0.7 * t));
    // the ring's gold on the water, in broken ripples below it
    const rx = Math.abs(x - (C[0] - 26)) / (70 + 40 * t);
    const gold = Math.exp(-rx * rx) * (0.25 + 0.75 * t) * smooth(0.56, 0.66, fbm((x * 0.035) / (0.4 + t) + 2, y * 1.1, 3));
    c = lerp3(c, hex('#ffb04a'), 0.75 * gold);
    // the blade's hot edge laid on the water under it, a narrow broken column of white-gold
    const hx = Math.abs(x - HOT[0]) / (14 + 26 * t);
    const hotW = Math.exp(-hx * hx) * smooth(0.5, 0.62, fbm((x * 0.05) / (0.4 + t) + 7, y * 1.3, 3));
    c = lerp3(c, hex('#ffe0a0'), 0.8 * hotW);
    // the ring's lower arc mirrored in the water under it, broken by the ripples
    if (y > MIRROR_Y) {
      const wob = 3 * (fbm(x * 0.02, y * 0.6, 3) - 0.5) * (y - MIRROR_Y) * 0.15;
      const rs = ringBand(x + wob, 2 * MIRROR_Y - y);
      if (rs >= 0) c = lerp3(c, lerp3(hex('#e8d8b8'), hex('#ffb848'), smooth(0.35, 0.8, rs)), (0.25 + 0.5 * rs) * smooth(0.35, 0.6, rip));
    }
  }
  put(o, c);
}

/** The shore's lights and their broken reflections down the bay. */
function lights(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of SHORE_LIGHTS) {
    const col = p.warm ? '#ffcf86' : '#d8e4ff';
    glowAt(ctx, p.x, p.y, 2.6, col, 0.5 * p.k);
    ctx.fillStyle = rgba(col, 0.9 * p.k);
    ctx.fillRect(p.x - 0.5, p.y - 0.5, 1, 1);
    // its reflection: dashes down the water, wider and fainter nearer
    for (let k = 0; k < 7; k++) {
      const y = SEA_Y + 2 + k * k * 1.8 + hash(Math.floor(p.x), k) * 2;
      if (y > H) break;
      const w = 1.2 + k * 0.7;
      ctx.fillStyle = rgba(col, 0.35 * p.k * (1 - k / 7) * (0.5 + hash(k, Math.floor(p.x * 3))));
      ctx.fillRect(p.x - w / 2 + (hash(k, 9) - 0.5) * 2, y, w, 0.8);
    }
  }
  ctx.restore();
}

/** The city's waterfront at the left: blocks of houses along the shore with lit windows, and Castel dell'Ovo, low on
 *  its islet. */
const HOUSES = Array.from({ length: 26 }, (_, i) => {
  const x = i * 9 + hash(i, 81) * 4 - 4;
  return { x, w: 7 + hash(i, 82) * 7, h: 5 + hash(i, 83) * 10 * smooth(250, 60, x) + 3 };
});
function waterfront(ctx: Ctx): void {
  ctx.save();
  for (const hs of HOUSES) {
    const top = SEA_Y - 3 - hs.h;
    ctx.fillStyle = '#161c4a';
    ctx.fillRect(hs.x, top, hs.w, hs.h + 3);
    // its roof line lit faintly by the afterglow
    ctx.fillStyle = rgba('#b08aa0', 0.35);
    ctx.fillRect(hs.x, top, hs.w, 0.7);
    // lit windows
    for (let r = 0; r < hs.h / 3.2 - 1; r++) {
      for (let k = 0; k < hs.w / 2.6 - 1; k++) {
        if (hash(Math.floor(hs.x * 5) + k, r + 90) < 0.55) continue;
        ctx.fillStyle = rgba(hash(k, r) < 0.8 ? '#ffd08a' : '#e0e8ff', 0.75);
        ctx.fillRect(hs.x + 1.4 + k * 2.6, top + 2 + r * 3.2, 1, 1.2);
      }
    }
  }
  // Castel dell'Ovo: a low fortress on the water, its walls and a squat tower
  ctx.fillStyle = '#141944';
  ctx.beginPath();
  ctx.moveTo(196, SEA_Y);
  ctx.lineTo(198, SEA_Y - 7);
  ctx.lineTo(214, SEA_Y - 8);
  ctx.lineTo(215, SEA_Y - 13);
  ctx.lineTo(222, SEA_Y - 13);
  ctx.lineTo(223, SEA_Y - 8);
  ctx.lineTo(240, SEA_Y - 6);
  ctx.lineTo(244, SEA_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#ffcf86', 0.8);
  for (const [x, y] of [[203, -4], [209, -5], [218, -10], [229, -4], [235, -3]]) ctx.fillRect(x, SEA_Y + y, 1, 1);
  ctx.restore();
}

/** A fishing boat (a gozzo) far out on the bay at the right, its lantern lit, the lantern's streak on the water. */
const BOAT: Pt = [452, 224];
function boat(ctx: Ctx): void {
  const [x, y] = BOAT;
  ctx.save();
  ctx.fillStyle = '#0c1132';
  ctx.beginPath();
  ctx.moveTo(x - 15, y - 3);
  ctx.quadraticCurveTo(x - 6, y + 2.5, x + 12, y + 1);
  ctx.lineTo(x + 16, y - 4);
  ctx.quadraticCurveTo(x, y - 1.5, x - 15, y - 3);
  ctx.fill();
  // its gunwale caught by the sky, a mast
  ctx.strokeStyle = rgba('#8a96d0', 0.55);
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(x - 14, y - 2.8);
  ctx.quadraticCurveTo(x, y - 1.3, x + 15, y - 3.8);
  ctx.stroke();
  ctx.strokeStyle = '#0c1132';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(x + 2, y - 2);
  ctx.lineTo(x + 2, y - 15);
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x + 4, y - 8, 7, '#ffbe60', 0.7);
  ctx.fillStyle = '#fff0c8';
  ctx.fillRect(x + 3.4, y - 8.6, 1.3, 1.3);
  for (let k = 0; k < 6; k++) {
    ctx.fillStyle = rgba('#ffbe60', 0.4 * (1 - k / 6));
    ctx.fillRect(x + 2 + (hash(k, 77) - 0.5) * 3, y + 3 + k * 2.6, 2 + k * 0.6, 0.8);
  }
  ctx.restore();
}

/** An umbrella pine at the far left, its flat crown dark against the afterglow, rimmed cool on top. */
function pine(ctx: Ctx): void {
  ctx.save();
  ctx.fillStyle = '#0a0e2c';
  ctx.strokeStyle = '#0a0e2c';
  ctx.lineCap = 'round';
  // the trunk leaning in from the left edge, forking into the crown
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(14, SEA_Y + 2);
  ctx.quadraticCurveTo(22, 150, 44, 98);
  ctx.stroke();
  ctx.lineWidth = 2.6;
  for (const [x1, y1, x2, y2] of [[34, 122, 12, 96], [42, 104, 74, 88], [44, 98, 50, 82]]) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2, Math.min(y1, y2) - 4, x2, y2);
    ctx.stroke();
  }
  // the crown: a flat cloud of clumps, flatter underneath
  for (let i = 0; i < 70; i++) {
    const t = hash(i, 91);
    const cx = -14 + t * 104;
    const cy = 86 - 14 * Math.sin(t * Math.PI) + (hash(i, 92) - 0.5) * 14;
    const r = 6 + hash(i, 93) * 8;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.3, r * 0.8, 0, 0, TAU);
    ctx.fill();
  }
  // its underside flat: one dark slab under the clumps
  ctx.beginPath();
  ctx.ellipse(38, 92, 56, 9, 0, 0, TAU);
  ctx.fill();
  // a cool rim of sky along the crown's top
  ctx.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 70; i++) {
    const t = hash(i, 91);
    const cx = -14 + t * 104;
    const cy = 86 - 14 * Math.sin(t * Math.PI) + (hash(i, 92) - 0.5) * 14;
    const r = 6 + hash(i, 93) * 8;
    ctx.fillStyle = rgba('#3c4a8c', 0.38);
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.45, r * 1.2, r * 0.3, 0, Math.PI, TAU);
    ctx.fill();
  }
  // the trunk's lit edge
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rgba('#5a68b0', 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(16.5, SEA_Y + 2);
  ctx.quadraticCurveTo(24.5, 150, 46, 99);
  ctx.stroke();
  ctx.restore();
}

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, worldPx);
  waterfront(ctx);
  lights(ctx);
  boat(ctx);
  L.surround(ctx, 0.84);
}

// ——— the terrace's parapet across the bottom right corner (the foreground), pixel by pixel ———

/** The parapet's coping: the back edge of its top face, rising to the right as it comes towards us; the top face's
 *  depth (seen from above) and the coping's front face below it. */
const capY = (x: number): number => 292 - 0.27 * (x - 248);
const TOP_D = 14;
const FACE_D = 8;
const NEAR_X = 248;
const NEAR_BOX = { x: NEAR_X, y: 170, w: W - NEAR_X, h: H - 170 };
/** The warm light on the terrace: the ring's gold bottom arc, low and to the left. */
const NEAR_KEY: Pt = [292, 252];
const nearWarm = (x: number, y: number): number => 1 / (1 + (Math.hypot(x - NEAR_KEY[0], y - NEAR_KEY[1]) / 110) ** 2);
/** The basil pot standing on the coping. */
const POT = { x: 430, w: 70, h: 52 };
/** Where the pot stands: its foot's middle, a little in on the coping's top. */
const POT_Y0 = capY(POT.x + POT.w / 2) + TOP_D * 0.6;

function nearPx(x: number, y: number, o: Float32Array): void {
  if (x < NEAR_X) return;
  const top = capY(x);
  if (y < top) return;
  const d = y - top;
  const warm = nearWarm(x, y);
  let c: RGB;
  if (d < TOP_D) {
    // the coping's top: terracotta tiles laid across it, worn and floury, facing the sky and the ring's light
    const tu = x + 0.2 * d;
    const tj = Math.abs((tu % 22) - 11);
    const tile = Math.floor(tu / 22);
    c = lerp3(hex('#b0583a'), hex('#d88458'), 0.45 + 0.4 * fbm(x * 0.12, y * 0.25, 3) + 0.25 * (hash(tile, 5) - 0.5));
    // each tile's rounded top: lit along the middle, darker at its joints
    c = mul3(c, 0.85 + 0.15 * smooth(11, 4, tj));
    c = tint3(c, add3(mul3(hex('#ffc27a'), 2.2 * warm), hex('#98a4e4'), 0.85));
    // the joints, dark mortar lines
    c = mul3(c, 1 - 0.4 * smooth(0.9, 0.2, 11 - tj));
    // flour blown across it from the ring
    const fl = smooth(0.58, 0.75, fbm(x * 0.07 + 3, y * 0.4, 3)) * smooth(420, 300, x);
    c = lerp3(c, hex('#f0e6d4'), 0.5 * fl);
    // the pot's contact shadow on it
    const pd = Math.hypot((x - (POT.x + POT.w / 2)) / (POT.w * 0.62), (y - POT_Y0) / 5);
    c = mul3(c, 1 - 0.6 * smooth(1.1, 0.5, pd));
    // and its shadow thrown right along the coping, away from the ring's light
    const ps = Math.hypot((x - (POT.x + POT.w / 2 + 34)) / (POT.w * 0.75), (y - POT_Y0 - 0.5) / 4.2);
    c = mul3(c, 1 - 0.42 * smooth(1, 0.35, ps) * smooth(POT.x + POT.w / 2, POT.x + POT.w / 2 + 14, x));
    // its far edge catches the sky
    c = add3(c, [150, 170, 240], 0.35 * smooth(1.6, 0.2, d));
  } else if (d < TOP_D + FACE_D) {
    // the coping's front face: the tiles' ends, in shade, the ring's warm light on the left
    const tj = Math.abs((x % 22) - 11);
    c = lerp3(hex('#7a3424'), hex('#a24c32'), 0.5 + 0.5 * fbm(x * 0.2, y * 0.3, 2));
    c = tint3(c, add3(mul3(hex('#ffb070'), 0.9 * warm), hex('#4a5498'), 0.42));
    c = mul3(c, 1 - 0.4 * smooth(0.9, 0.2, 11 - tj));
  } else {
    // old lime plaster on the wall under the lip, stained and patched, a few cracks, in the blue hour
    const dd = d - TOP_D - FACE_D;
    const pl = fbm(x * 0.06, y * 0.06, 4);
    c = lerp3(hex('#3a3866'), hex('#5a4c78'), pl);
    c = lerp3(c, hex('#2a2850'), 0.5 * smooth(0.6, 0.75, fbm(x * 0.03 + 7, y * 0.12, 3)));
    const crack = Math.abs(fbm(x * 0.05 + 3, y * 0.05, 3) - 0.5);
    c = mul3(c, 1 - 0.45 * smooth(0.01, 0.002, crack) * smooth(0.5, 0.7, fbm(x * 0.02, y * 0.02, 2)));
    c = add3(c, [200, 120, 60], 0.55 * warm);
    // the lip's cast shadow along its top
    c = mul3(c, 0.45 + 0.55 * smooth(0, 7, dd));
  }
  // the bold outlines: along the back edge, the fold from top to face, and the lip
  const fold = Math.min(Math.abs(d), Math.abs(d - TOP_D), Math.abs(d - TOP_D - FACE_D));
  c = lerp3(c, hex(INK), 0.85 * smooth(1.2, 0.3, fold));
  put(o, c);
}

/** The basil: a terracotta pot on the coping (pixel by pixel), its leaves lit warm on the left, a cool rim on the right. */
const POT_BOX = { x: POT.x - 30, y: POT_Y0 - POT.h - 50, w: POT.w + 60, h: POT.h + 58 };
function potPx(x: number, y: number, o: Float32Array): void {
  const y0 = POT_Y0;
  const top = y0 - POT.h;
  if (y < top - 4 || y > y0 + 3) return;
  const cx = POT.x + POT.w / 2;
  // a tapered tub with a rolled lip; its bottom an ellipse
  const t = sat((y - top) / POT.h);
  const hw = POT.w / 2 - 4 * t;
  const isLip = y < top + 5;
  const w = isLip ? POT.w / 2 + 2.5 : hw;
  const q = (x - cx) / w;
  const bot = y > y0 - 3 ? Math.hypot(q, (y - (y0 - 3)) / 4) : Math.abs(q);
  if (bot > 1 || y < top - 4) return;
  // a cylinder lit from the left (the ring) and the sky above, a cool rim on the right
  const nx = q;
  const nzz = Math.sqrt(Math.max(0, 1 - nx * nx));
  const warm = nearWarm(x, y) * 1.4;
  let c = hex(isLip ? '#c46a40' : '#b25a36');
  c = mul3(c, 0.95 + 0.15 * fbm(x * 0.2, y * 0.2, 3));
  const key = Math.max(0, -nx * 0.8 + nzz * 0.5);
  c = tint3(c, add3(mul3(hex('#ffc080'), 1.6 * key * (0.4 + warm)), hex('#5a66b0'), 0.42));
  c = add3(c, SKY_RIM, 0.55 * smooth(0.7, 0.97, nx));
  c = add3(c, [255, 200, 130], 0.5 * smooth(-0.7, -0.97, nx) * (0.5 + warm));
  // the lip's shadow on the tub
  if (!isLip) c = mul3(c, 0.6 + 0.4 * smooth(top + 5, top + 10, y));
  // a pale bloom of dried lime on the clay, low down
  c = lerp3(c, hex('#d8c8b8'), 0.3 * smooth(0.6, 0.8, fbm(x * 0.1, y * 0.3 + 4, 3)) * t);
  // outlines: its sides, the lip's edge
  const edge = Math.min((1 - Math.abs(q)) * w, Math.abs(y - (top + 5)) * (isLip ? 1 : 3), y - (top - 4) + 0.5);
  c = lerp3(c, hex(INK), 0.85 * smooth(1.3, 0.3, edge) + 0.85 * smooth(0.9, 1, bot) * (y > y0 - 3 ? 1 : 0));
  put(o, c);
}
function basil(ctx: Ctx): void {
  pixels(ctx, POT_BOX, potPx, 2);
  const cx = POT.x + POT.w / 2;
  const top = POT_Y0 - POT.h - 2;
  ctx.save();
  // the leaves: back ones first (darker), front ones over them; each folded along its vein, its outline dark
  const N = 46;
  for (let k = 0; k < N; k++) {
    const i = (k * 17) % N;
    const back = k < N / 2;
    const a = -Math.PI * (0.06 + 0.88 * hash(i, 95));
    const r = (back ? 12 : 4) + 20 * hash(i, 96);
    const lx = cx + Math.cos(a) * r * 1.15;
    const ly = top + Math.sin(a) * r * 0.85 + 2;
    const len = 7 + 3 * hash(i, 97);
    const ang = a + (hash(i, 98) - 0.5) * 0.9;
    const lit = smooth(cx + 22, cx - 18, lx) * (0.6 + 0.4 * nearWarm(lx, ly) * 2) * (back ? 0.6 : 1);
    const c0: RGB = lerp3(hex('#1c4a26'), hex('#6cc04a'), lit);
    const c1: RGB = lerp3(hex('#10301a'), hex('#3a8a30'), lit);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    // the leaf: a pointed oval, its lit half and its shaded half
    const leaf = (): void => {
      ctx.beginPath();
      ctx.moveTo(-len * 0.5, 0);
      ctx.quadraticCurveTo(0, -len * 0.42, len * 0.55, 0);
      ctx.quadraticCurveTo(0, len * 0.42, -len * 0.5, 0);
    };
    leaf();
    ctx.fillStyle = `rgb(${c1[0] | 0},${c1[1] | 0},${c1[2] | 0})`;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.quadraticCurveTo(0, -len * 0.42, len * 0.55, 0);
    ctx.closePath();
    ctx.fillStyle = `rgb(${c0[0] | 0},${c0[1] | 0},${c0[2] | 0})`;
    ctx.fill();
    leaf();
    ctx.strokeStyle = rgba(INK, 0.8);
    ctx.lineWidth = 0.6;
    ctx.stroke();
    // a glint along the vein on the lit ones
    if (lit > 0.5 && !back) {
      ctx.strokeStyle = rgba('#d8f0a0', 0.5 * lit);
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(-len * 0.35, -0.4);
      ctx.lineTo(len * 0.35, -0.4);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

// ——— the ribbon of flour, pixel by pixel ———

const FLOUR_COOL: RGB = hex('#6c8cf6');
const FLOUR: RGB = hex('#f2e6cc');
const FLOUR_GOLD: RGB = hex('#ffc458');
const WHITE_HOT: RGB = hex('#fffbea');
/** The ribbon's own colour at charge s: cool scattered flour → cream → gold → white-hot at the blade. */
function ribbonCol(s: number): RGB {
  if (s < 0.28) return lerp3(FLOUR_COOL, FLOUR, smooth(0.03, 0.28, s));
  if (s < 0.52) return lerp3(FLOUR, FLOUR_GOLD, smooth(0.28, 0.52, s));
  return lerp3(FLOUR_GOLD, WHITE_HOT, smooth(0.82, 1, s));
}

const RING_BOX = { x: C[0] - RX - 30, y: C[1] - RY - 34, w: 2 * RX + 60, h: 2 * RY + 64 };
function ringPx(x: number, y: number, o: Float32Array): void {
  const dx = x - C[0];
  const dy = y - C[1];
  const qx = (dx * CT + dy * ST) / RX;
  const qy = (-dx * ST + dy * CT) / RY;
  const r = Math.hypot(qx, qy);
  const a = Math.atan2(qy, qx);
  const s = chargeAt(a);
  if (s < 0) return;
  const rho = Math.hypot(RX * Math.cos(a), RY * Math.sin(a));
  const d = (r - 1) * rho;
  // the ribbon winds a little in and out along its length, so it reads as a flung band, not a drawn line
  const wob = 2.2 * Math.sin(a * 5 + 1.3) * (0.4 + 0.6 * s);
  const w = halfW(s);
  const t = (d - wob) / w;
  // its edge ragged where the flour is thin (the tail), clean where it's packed (the head)
  const along = a * rho;
  const n1 = fbm(along * 0.06, t * 1.6 + 3, 4);
  const edge = 1 + 0.3 * (n1 - 0.5) * (1 - smooth(0, 0.22, s));
  if (Math.abs(t) > edge) return;
  // at the tail it breaks into clumps and puffs
  const clumps = fbm(along * 0.09 + 11, t * 2.2, 4);
  const thr = 0.62 * (1 - smooth(0.02, 0.16, s));
  let al = smooth(thr - 0.04, thr + 0.08, clumps) * smooth(edge, edge - 0.18, Math.abs(t));
  if (al <= 0) return;
  al *= 0.8 + 0.2 * smooth(0, 0.2, s);
  // a band of flour rounded across: lit along its upper side by the sky, its core glowing as it charges
  const tc = Math.min(1, Math.abs(t));
  const nz = Math.sqrt(1 - tc * tc);
  // streaks along the sweep: the flour's speed
  const streak = 0.6 * fbm(along * 0.01, t * 7 + 7, 3) + 0.4 * fbm(along * 0.03 + 3, t * 13, 2);
  let c = ribbonCol(s);
  // its outer side (away from the middle) turned up to the sky, its inner turned down
  const up = (dy < 0 ? 1 : -1) * Math.sign(t);
  const shadeK = 0.55 + 0.32 * nz + 0.13 * up * (1 - nz);
  c = mul3(c, shadeK * (0.62 + 0.76 * streak - 0.26 * streak * smooth(0.3, 0.8, s)) * (0.85 + 0.15 * smooth(0, 0.6, s)));
  // the charge's own glow: from a cool rim of light at the tail to a molten core at the head
  const glow = s ** 2.2 * (0.35 + 0.65 * nz ** 2);
  c = add3(c, GOLD, 0.55 * glow);
  c = lerp3(c, WHITE_HOT, smooth(0.86, 1, s) * nz ** 3 * 0.85);
  // a bright seam down its middle as it fills
  const seam = Math.exp(-((t * 3.2) ** 2)) * smooth(0.3, 0.9, s);
  c = add3(c, [255, 230, 170], 0.35 * seam);
  // the flour's grain: packed and loose flour mottled fine across the band, clumps catching the light and the gaps
  // between them dark, coarser and darker where it's thin (the tail), finer where it's packed and glowing (the head)
  const coarse = 1 - 0.55 * s;
  const mott = fbm(x * 0.75 * (1.4 - 0.4 * coarse) + 3, y * 0.75 * (1.4 - 0.4 * coarse), 2);
  c = mul3(c, 1 - 0.22 * coarse * (0.5 - mott) * 2 * (mott < 0.5 ? 1 : 0.4));
  const gh = hash(Math.floor(x * 2.6 + 5), Math.floor(y * 2.6));
  if (gh < 0.035 * coarse) c = mul3(c, 0.8);
  // grains of flour catching the light, brighter as it charges
  if (hash(Math.floor(x * 3.1), Math.floor(y * 3.1)) > 0.92) c = add3(c, [255, 240, 200], 0.3 + 0.55 * s);
  // the crisp edge: a thin dark line on the cool part, a hot lip on the gold
  // the bold outline all round: ink on the cool flour, a burnt orange on the gold
  const lip = smooth(0.8, 0.93, tc / edge);
  c = lerp3(c, lerp3(hex('#141640'), hex('#6a2c0a'), smooth(0.45, 0.8, s)), 0.85 * lip);
  put(o, c, al);
}

/** The ribbon's hot end where it leaves the blade, over the blade's edge (so the ring reads as the path the blade swept,
 *  coming off it in front): the ribbon from just before the edge, fading out a little way onto the wood. */
const FRONT_BOX = { x: HOT[0] - 40, y: HOT[1] - 40, w: 80, h: 70 };
function ringFrontPx(x: number, y: number, o: Float32Array): void {
  const dx = x - C[0];
  const dy = y - C[1];
  const a = Math.atan2((-dx * ST + dy * CT) / RY, (dx * CT + dy * ST) / RX);
  const s = chargeAt(a);
  if (s < 0.84 || s > 0.94) return;
  ringPx(x, y, o);
  o[3] *= 0.75 * smooth(0.84, 0.87, s) * smooth(0.93, 0.9, s);
}

/** The ring's glow: a warm haze round its charged half, hottest at the blade, and a pool of it on the peel's blade. */
function ringGlow(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < RING.length; i += 4) {
    const p = RING[i];
    if (p.s < 0.35) continue;
    glowAt(ctx, p.x, p.y, 16 + 22 * p.s, '#ff9a30', 0.06 * p.s ** 3);
  }
  L.bloom(ctx, 0.5, 70);
  ctx.restore();
}

/** Flour flung off the ribbon: specks and short streaks along the sweep, thrown outward, gold near the blade. */
const FLECKS = Array.from({ length: 170 }, (_, i) => {
  const s = Math.sqrt(hash(i, 21));
  const a = PHB - (1 - s) * (TAU - GAP);
  const out = (hash(i, 22) - 0.25) * (14 + 26 * s);
  const [x, y] = ringAt(a, out);
  return { x, y, s, a, len: 2 + 9 * s * hash(i, 23), r: 0.5 + 1.1 * hash(i, 24) };
});
/** The gauge's pips: a row of studs just outside the ring, dim and cool at its tail, lit gold and brighter towards the
 *  blade (the meter filling as the peel comes round); none where the peel lies over the ring. */
let pipsMade: { x: number; y: number; s: number; i: number }[] | undefined;
/** (Made on first use: it needs the peel's outline, set out further down.) */
const pipList = (): { x: number; y: number; s: number; i: number }[] => (pipsMade ??= Array.from({ length: 19 }, (_, i) => {
  const s = 0.03 + (0.94 * i) / 18;
  const a = PHB - (1 - s) * (TAU - GAP);
  const [x, y] = ringAt(a, halfW(s) + 10);
  return { x, y, s, i: Math.round(s * 159) };
}).filter((p) => offPeel(p.x, p.y) > 5));
function pips(ctx: Ctx): void {
  ctx.save();
  for (const p of pipList()) {
    const lit = smooth(0.08, 0.42, p.s);
    if (lit > 0.2) glowAt(ctx, p.x, p.y, 8 + 7 * lit, '#ffb040', 0.6 * lit * lit);
    const c = lerp3(hex('#2c3678'), lerp3(hex('#ffb848'), hex('#fff0c0'), smooth(0.6, 1, p.s)), lit);
    ctx.fillStyle = rgba(INK, 0.9);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.1, 0, TAU);
    ctx.fill();
    // its glint, up and to the left
    ctx.fillStyle = rgba('#ffffff', 0.35 + 0.5 * lit);
    ctx.beginPath();
    ctx.arc(p.x - 1, p.y - 1.1, 1, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function flecks(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const f of FLECKS) {
    // the sweep's direction there (clockwise: along a growing angle), the streak trailing behind it
    const [x2, y2] = ringAt(f.a - f.len / 110, 0);
    const [x1, y1] = ringAt(f.a, 0);
    const tx = x1 - x2;
    const ty = y1 - y2;
    const c = ribbonCol(f.s);
    const col = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
    ctx.globalCompositeOperation = f.s > 0.6 ? 'lighter' : 'source-over';
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.35 + 0.55 * f.s;
    ctx.lineWidth = f.r;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(f.x - tx, f.y - ty);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the peel: blade, shoulders and handle from one outline, pixel by pixel ———

/** A pizzaiolo's wooden peel seen face-on: a broad flat blade of three glued planks with a straight front edge and
 *  rounded corners, narrowing a little to round shoulders that curve into a long round handle (longer than the blade),
 *  its grip wraps and hanging hole near the end. u runs along the axis from the blade's middle (towards the handle),
 *  v across it. */
const FRONT = 66;
const BW0 = 62;
const BW1 = 60;
const CORNER = 9;
const SH0 = 40;
const SH1 = 70;
const NECK_HW = 13;
const HANDLE_HW = 11;
const HANDLE_LEN = AX.len;
/** Where the grip wraps run (along the axis) and the hanging hole. */
const GRIP0 = HANDLE_LEN - 64;
const GRIP1 = HANDLE_LEN - 20;
const HOLE_U = HANDLE_LEN - 10;

/** The peel's half width at u along the axis (the blade, the shoulders and the handle as one outline), or 0 past it. */
function halfWidth(u: number): number {
  if (u < -FRONT || u > HANDLE_LEN) return 0;
  if (u < SH0) {
    let w = BW0 + ((BW1 - BW0) * (u + FRONT)) / (SH0 + FRONT);
    // the front corners rounded
    const cu = -FRONT + CORNER - u;
    if (cu > 0) w += -CORNER + Math.sqrt(Math.max(0, CORNER * CORNER - cu * cu));
    return w;
  }
  if (u < SH1) {
    // square shoulders (a small round at the corner), then a concave sweep into the neck
    const t = (u - SH0) / (SH1 - SH0);
    const corner = 3 * (1 - Math.sqrt(Math.max(0, 1 - (1 - t / 0.12) ** 2))) * (t < 0.12 ? 1 : 0);
    return NECK_HW + (BW1 - NECK_HW) * (1 - t) ** 2.2 - corner;
  }
  let w = NECK_HW + (HANDLE_HW - NECK_HW) * smooth(SH1, SH1 + 34, u);
  // the handle's rounded end
  const du = u - (HANDLE_LEN - HANDLE_HW);
  if (du > 0) w = Math.min(w, Math.sqrt(Math.max(0, HANDLE_HW * HANDLE_HW - du * du)));
  return w;
}

const WOOD: RGB = hex('#dca464');
const WOOD_DARK: RGB = hex('#7a4420');
const CHAR: RGB = hex('#1c0c06');
const FLOUR_DUST: RGB = hex('#f4eee2');
const SKY_FILL: RGB = hex('#5866b0');
const SKY_RIM: RGB = hex('#9cb0f0');
const SKY_DIR = norm3([0.25, -0.75, 0.6]);

const PEEL_BOX = (() => {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [u, v] of [[-FRONT, -BW0], [-FRONT, BW0], [HANDLE_LEN + 2, -12], [HANDLE_LEN + 2, 12], [SH0, BW1], [SH0, -BW1]] as const) {
    xs.push(B[0] + AX.ux * u + NX * v);
    ys.push(B[1] + AX.uy * u + NY * v);
  }
  const x0 = Math.floor(Math.min(...xs)) - 4;
  const y0 = Math.floor(Math.min(...ys)) - 4;
  return { x: x0, y: y0, w: Math.ceil(Math.max(...xs)) + 4 - x0, h: Math.ceil(Math.max(...ys)) + 4 - y0 };
})();

/** The light on a surface at (x, y) with normal n: the ring's hot end (the key), the rest of the ring by its charge,
 *  the blue hour's fill. Returns the light and the key's direction and strength there (for sheens and rims). */
function lightAt(x: number, y: number, n: V3, far: number): { light: RGB; Ld: V3; att: number } {
  const lx = HOT[0] - x;
  const ly = HOT[1] - y;
  // the light sits a little in front of the peel (its direction) and close (its fall-off)
  const ld = Math.hypot(lx, ly, 24);
  const lf = Math.hypot(lx, ly, 52);
  const Ld: V3 = [lx / lf, ly / lf, 52 / lf];
  const att = 2.2 / (1 + (ld / 74) ** 2);
  const diff = Math.max(0, dot3(n, Ld) * 0.85 + 0.15);
  let light: RGB = mul3(KEY_COL, diff * att);
  for (const p of RING_LIGHTS) {
    const rx = p.x - x;
    const ry = p.y - y;
    const rd = Math.hypot(rx, ry, 14);
    const dd = Math.max(0, (n[0] * rx + n[1] * ry + n[2] * 14) / rd);
    light = add3(light, KEY_COL, (p.k * dd) / (1 + (rd / 55) ** 2));
  }
  light = add3(light, SKY_FILL, 0.42 * (0.5 + 0.5 * dot3(n, SKY_DIR)));
  // past the key's reach the wood turns into the blue hour: a firm split rather than a slow fade
  const fz = smooth(60, 78, ld) * far;
  light = add3(mul3(light, 1 - 0.32 * fz), SKY_FILL, 0.14 * fz);
  return { light, Ld, att };
}

/** The rims every lit form gets: the sky's cool rim on edges turned up and away, a cool rim on edges turned from the
 *  key, the key's hot rim on edges turned to it. */
function rims(c: RGB, n: V3, Ld: V3, att: number, k = 1): RGB {
  const edgeOn = 1 - n[2];
  const upish = Math.max(0, n[0] * 0.4 - n[1] * 0.92);
  c = add3(c, SKY_RIM, 0.9 * k * edgeOn ** 1.2 * upish);
  const away = Math.max(0, -(n[0] * Ld[0] + n[1] * Ld[1]));
  c = add3(c, SKY_RIM, 0.6 * k * edgeOn ** 1.2 * away);
  const toward = Math.max(0, n[0] * Ld[0] + n[1] * Ld[1]);
  return add3(c, [255, 210, 130], 1.3 * k * edgeOn ** 1.05 * toward * att);
}

/** The dough on the blade: its middle (lifted just off the blade, towards us and up), its radii along and across. */
const D_U = -6;
const D_V = 3;
const DOUGH = { x: B[0] + AX.ux * D_U + NX * D_V - 3, y: B[1] + AX.uy * D_U + NY * D_V - 9, ru: 35, rv: 45 };
/** Where its shadow falls on the blade (straight under it, where it sat). */
const D_SHADOW: Pt = [DOUGH.x + 6, DOUGH.y + 13];

function peelPx(x: number, y: number, o: Float32Array): void {
  const dx = x - B[0];
  const dy = y - B[1];
  const u = dx * AX.ux + dy * AX.uy;
  const v = dx * NX + dy * NY;
  const hw = halfWidth(u);
  if (hw <= 0 || Math.abs(v) > hw) return;
  // the hanging hole
  if (Math.hypot(u - HOLE_U, v) < 2.4) return;
  const board = u < SH1 - 2;
  const onHandle = u > SH1 + 10;
  // how far in from the edge (card units), and from which edge
  const dFront = u + FRONT;
  const dSide = hw - Math.abs(v);
  const de = board ? Math.min(dFront, dSide) : dSide;
  // the normal: the board flat to us with a bevelled edge and a faint crown across; the handle a round pole
  let nInU = 0;
  let nInV = 0;
  if (board) {
    const bev = 1 - smooth(0, 4.5, de);
    const crown = 0.22 * (v / BW0);
    if (dFront < dSide) nInU = -0.86 * bev;
    else nInV = Math.sign(v) * 0.86 * bev + crown * (1 - bev);
    if (dFront >= dSide) nInU = 0;
  } else if (onHandle) {
    nInV = (v / hw) * 0.97;
  } else {
    const q = v / hw;
    nInV = Math.sign(q) * Math.abs(q) ** 1.6 * 0.94;
  }
  const nz = Math.sqrt(Math.max(0.03, 1 - nInU * nInU - nInV * nInV));
  const n: V3 = [AX.ux * nInU + NX * nInV, AX.uy * nInU + NY * nInV, nz];

  // the wood: beech, three glued planks with flat-sawn grain running along the handle
  const plank = v < -BW0 / 3 ? 0 : v < BW0 / 3 ? 1 : 2;
  const pv = board ? v + plank * 37 : v * 1.2 + 90;
  const warp = 7 * fbm(u * 0.01 + plank * 5, pv * 0.04, 3);
  const arc = Math.sin((pv + warp + 0.0009 * (u - 40 * plank) ** 2) * 0.75);
  const fine = fbm(u * 0.04 + plank, pv * 1.3 + 4, 3);
  let alb = lerp3(WOOD, WOOD_DARK, 0.6 * smooth(0.5, 0.92, arc) + 0.25 * fbm(u * 0.012 + 9 + plank * 3, pv * 0.05, 3) + 0.3 * (fine - 0.5));
  alb = mul3(alb, [0.95, 1.04, 0.98][plank]);
  if (onHandle) alb = lerp3(alb, hex('#b0703e'), 0.3);
  let seamLit = 0;
  if (board) {
    // the glue lines between the planks: a dark crack with a lit lip on its upper side
    for (const sv of [-BW0 / 3, BW0 / 3]) {
      const sd = v - sv;
      alb = mul3(alb, 1 - 0.85 * smooth(1.4, 0.3, Math.abs(sd)) * smooth(0, 3, de));
      seamLit = Math.max(seamLit, smooth(2.6, 1.5, Math.abs(sd - 1.8)) * smooth(0, 3, de));
    }
    // the oven's work: the front edge charred in a ragged band, burn streaks running in along the grain
    const band = 8 + 6 * fbm(v * 0.08, 3, 3);
    const ch = smooth(band, band * 0.45, dFront) * 0.97 + smooth(5, 1.5, dSide) * smooth(-10, -FRONT, u) * 0.5;
    const streakN = fbm(u * 0.03 + 20, pv * 0.35, 3);
    const scorch = smooth(0.62, 0.78, streakN) * smooth(28, 6, dFront);
    alb = lerp3(alb, CHAR, sat(ch + scorch * 0.45));
    // flour and semolina dusted over the face, thickest where the pies sit; specks
    const fl = smooth(0.45, 0.75, fbm(x * 0.05 + 5, y * 0.05, 4)) * smooth(3, 14, de) * (0.35 + 0.65 * smooth(30, -30, u));
    const grain = hash(Math.floor(x * 2.7), Math.floor(y * 2.7));
    alb = lerp3(alb, FLOUR_DUST, 0.5 * fl + (grain > 0.9 ? 0.35 * fl + 0.25 : 0));
    if (hash(Math.floor(x * 2.3), Math.floor(y * 2.3)) > 0.985 && de > 4) alb = lerp3(alb, hex('#f0c870'), 0.7);
  }
  // the grip wraps: pale twine wound tight on the slant, a dark gap between turns; the end dark with handling
  if (onHandle && u > GRIP0 && u < GRIP1) {
    const band = Math.abs(((u + v * 0.45 - GRIP0) % 6) - 3);
    alb = lerp3(hex('#e0cfa4'), hex('#8a7450'), 0.4 * fbm(u * 0.5, v * 0.5, 2));
    alb = lerp3(alb, hex('#2a1810'), smooth(2.2, 2.9, band));
  }
  if (u > HANDLE_LEN - 5) alb = lerp3(alb, hex('#2a1810'), 0.7);

  const { light, Ld, att } = lightAt(x, y, n, board ? 1 : 0.6);
  let lt = light;
  // the handle's underside, turned from the sky, darker
  if (!board) lt = mul3(lt, 1 - 0.4 * Math.max(0, -(n[0] * NX + n[1] * NY)));
  // a crisp terminator down the round handle and round the board's bevels: the side turned from the key drops into shade
  if (!board || de < 4.5) {
    const facing = (n[0] * Ld[0] + n[1] * Ld[1]) / (Math.hypot(Ld[0], Ld[1]) || 1);
    lt = mul3(lt, 0.62 + 0.38 * smooth(-0.12, 0.08, facing));
  }
  // the dough's shadow on the blade: a soft dark under it, darkest at its middle
  const sd = Math.hypot((x - D_SHADOW[0]) / DOUGH.rv, (y - D_SHADOW[1]) / DOUGH.ru);
  lt = mul3(lt, 1 - 0.6 * smooth(1.14, 0.72, sd) - 0.25 * smooth(1.02, 0.9, sd));
  let c = tint3(alb, lt);
  // the plank seams' lit lips
  c = add3(c, [255, 220, 170], 0.4 * seamLit * Math.min(1, att));
  // a varnished sheen towards the key (stronger on the hand-polished handle)
  const hv = norm3([Ld[0], Ld[1], Ld[2] + 1]);
  const sp = Math.max(0, dot3(n, hv)) ** (onHandle ? 30 : 14) * att * (onHandle ? 0.7 : 0.25);
  c = add3(c, [255, 226, 170], sp);
  c = rims(c, n, Ld, att);
  // the outline, bold
  c = lerp3(c, hex(INK), 0.92 * smooth(1.7, 0.45, de));
  put(o, c);
}

// ——— the dough: a disc of raw dough lifting just off the blade, face-on like the blade ———

const DOUGH_BOX = { x: DOUGH.x - 64, y: DOUGH.y - 60, w: 128, h: 124 };
const DOUGH_CREAM: RGB = hex('#f3e4c8');

/** The dough's outline radius at angle ang (hand-stretched, a little lumpy) and where the rim's roll starts. */
const doughLump = (ang: number): number => 1 + 0.035 * Math.sin(ang * 3 + 0.7) + 0.022 * Math.sin(ang * 5 + 2) + 0.012 * Math.sin(ang * 9 + 1);
const RIM0 = 0.6;
/** The pizzaiolo's fingertip dents pressed across the middle, and the gas bubbles risen in the dough (on the rim and a
 *  few in the middle): their places in the dough's local units (over its radii) and their sizes. */
const DIMPLES = Array.from({ length: 11 }, (_, i) => {
  const r = 0.5 * Math.sqrt(hash(i, 131));
  const t = hash(i, 132) * TAU;
  return { a: r * Math.cos(t), b: r * Math.sin(t), r: 0.1 + 0.05 * hash(i, 133) };
});
const BUBBLES = Array.from({ length: 11 }, (_, i) => {
  const r = i < 9 ? 0.66 + 0.24 * hash(i, 141) : 0.2 + 0.3 * hash(i, 141);
  const t = hash(i, 142) * TAU;
  return { a: r * Math.cos(t), b: r * Math.sin(t), r: (i < 9 ? 0.07 : 0.045) + 0.045 * hash(i, 143) };
});
/** The dents' and bubbles' tilt of the surface at (a, b), in screen directions (x, y), and how much of a dent's floor
 *  or a bubble's crest the point is on. */
function doughBumps(a: number, b: number): { tx: number; ty: number; dent: number; dome: number } {
  let ta = 0;
  let tb = 0;
  let dent = 0;
  let dome = 0;
  for (const d of DIMPLES) {
    const da = a - d.a;
    const db = b - d.b;
    const q = Math.hypot(da, db) / d.r;
    if (q >= 1) continue;
    // a dent: its sides slope down into it, so the surface faces in towards its middle
    const k = (0.2 * Math.sin(q * Math.PI)) / (q * d.r || 1);
    ta -= da * k;
    tb -= db * k;
    dent = Math.max(dent, 1 - q);
  }
  for (const d of BUBBLES) {
    const da = a - d.a;
    const db = b - d.b;
    const q = Math.hypot(da, db) / d.r;
    if (q >= 1) continue;
    // a bubble: a dome, its sides facing out
    const k = (0.45 * q) / Math.sqrt(Math.max(0.12, 1 - q * q)) / (q * d.r || 1);
    ta += da * k * 0.6;
    tb += db * k * 0.6;
    dome = Math.max(dome, 1 - q);
  }
  return { tx: ta * AX.ux + tb * NX, ty: ta * AX.uy + tb * NY, dent, dome };
}
/** The dough's local coordinates: along the peel's axis and across it, over its radii. */
function doughLocal(x: number, y: number): [number, number] {
  const dx = x - DOUGH.x;
  const dy = y - DOUGH.y;
  return [(dx * AX.ux + dy * AX.uy) / DOUGH.ru, (dx * NX + dy * NY) / DOUGH.rv];
}

function doughPx(x: number, y: number, o: Float32Array): void {
  const [a, b] = doughLocal(x, y);
  const ang = Math.atan2(b, a);
  const ee = Math.hypot(a, b) / doughLump(ang);
  if (ee > 1) {
    // its thickness: the side of the disc showing under its lower rim (it's lifted), lit gold by the ring below
    const [a2, b2] = doughLocal(x, y - 5.5);
    const e2 = Math.hypot(a2, b2) / doughLump(Math.atan2(b2, a2));
    if (e2 > 1) return;
    let c = lerp3(hex('#f2d4a4'), hex('#c49a72'), smooth(-0.2, 0.8, -(x - DOUGH.x) / 40 + 0.3));
    c = add3(c, GOLD, 0.3);
    c = lerp3(c, hex('#5a3a26'), smooth(0.9, 1, e2) * 0.85 + smooth(0.5, 1, (ee - 1) * 10) * 0.3);
    put(o, c);
    return;
  }
  // the screen direction outward from the middle (for the rim's normal)
  const rx = x - DOUGH.x;
  const ry = y - DOUGH.y;
  const rl = Math.hypot(rx, ry) || 1;
  let n: V3;
  let alb = DOUGH_CREAM;
  if (ee > RIM0) {
    // the rolled rim (the cornicione): a soft puffy roll round the edge
    const tt = (ee - (RIM0 + 1) / 2) / ((1 - RIM0) / 2);
    const ripple = 0.25 * (fbm(ang * 4, 2, 3) - 0.5);
    // a gentle rise from the middle, a full roll down its outer side
    const nr = Math.max(-0.4, Math.min(0.95, (tt < 0 ? 0.4 : 0.95) * tt + ripple));
    const bp = doughBumps(a, b);
    n = norm3([(rx / rl) * nr + bp.tx, (ry / rl) * nr + bp.ty, Math.sqrt(1 - nr * nr)]);
    // blisters on the roll, a little browner, and its crest paler; flour packed along its outer edge
    const bl = smooth(0.68, 0.8, fbm(ang * 9, ee * 6 + 8, 3));
    alb = lerp3(hex('#ecd4ae'), hex('#d4a878'), 0.6 * bl);
    alb = lerp3(alb, hex('#fff8ec'), 0.35 * bp.dome);
    alb = lerp3(alb, FLOUR_DUST, 0.55 * smooth(0.84, 0.97, ee) * smooth(0.35, 0.65, fbm(ang * 14, 3, 2)));
  } else {
    // the stretched middle: thinner and paler, a faint dish into the rim, a few dimples and bubbles
    const dish = smooth(RIM0 - 0.18, RIM0, ee) * 0.12;
    const bp = doughBumps(a, b);
    // the stretched sheet undulates a little where the hands pulled it
    const wv = 0.18;
    const gx = (fbm(a * 3 + 0.05, b * 3, 3) - fbm(a * 3 - 0.05, b * 3, 3)) / 0.1;
    const gy = (fbm(a * 3, b * 3 + 0.05, 3) - fbm(a * 3, b * 3 - 0.05, 3)) / 0.1;
    n = norm3([(-rx / rl) * dish + bp.tx - wv * (gx * AX.ux + gy * NX), (-ry / rl) * dish + bp.ty - wv * (gx * AX.uy + gy * NY), 1]);
    alb = lerp3(hex('#ece0ca'), hex('#f2e8d6'), smooth(RIM0, 0.2, ee));
    // the dents' floors thinner (a little translucent, warmer), flour caught in them; bubbles' crests pale and dry
    alb = lerp3(alb, hex('#e8d0aa'), 0.25 * smooth(0.3, 0.8, bp.dent));
    alb = lerp3(alb, hex('#fffaf0'), 0.45 * bp.dome);
    const dim = fbm(a * 5 + 4, b * 5, 3);
    alb = mul3(alb, 1 - 0.08 * smooth(0.55, 0.75, dim));
    const bu = smooth(0.76, 0.82, fbm(a * 11 + 1, b * 11 + 9, 2));
    alb = lerp3(alb, hex('#fffaf0'), 0.5 * bu);
  }
  // flour, matte, thicker in patches
  const fl = smooth(0.55, 0.78, fbm(a * 6 + 3, b * 6, 3));
  alb = lerp3(alb, FLOUR_DUST, 0.45 * fl);
  if (hash(Math.floor(x * 2.5), Math.floor(y * 2.5)) > 0.96) alb = lerp3(alb, [255, 252, 245], 0.6);
  const { light, Ld, att } = lightAt(x, y, n, 0.4);
  // matte: a broad soft light, no shine; a little light wraps into the shade (the dough scatters it)
  let c = tint3(alb, add3(mul3(light, 1.15), [120, 110, 125], 0.2));
  // the roll's own shade: its inner slope and the middle just inside it darker (the roll stands up over them)
  const ao = ee > RIM0 ? smooth(-0.2, -1, (ee - (RIM0 + 1) / 2) / ((1 - RIM0) / 2)) : smooth(RIM0 - 0.16, RIM0, ee);
  c = mul3(c, 1 - (ee > RIM0 ? 0.14 : 0.06) * ao);
  if (ee > RIM0) {
    // the roll's form, drawn firmer than the light alone gives it: its side to the ring's light warm and bright, its
    // far side in a cool shade, its top catching the sky
    const lxy = Math.hypot(Ld[0], Ld[1]) || 1;
    const facing = (n[0] * Ld[0] + n[1] * Ld[1]) / lxy;
    c = mul3(c, 0.82 + 0.38 * facing);
    c = lerp3(c, hex('#6a6c9c'), 0.45 * Math.max(0, -facing));
    c = add3(c, [200, 210, 255], 0.18 * Math.max(0, -n[1]) * (1 - Math.max(0, facing)));
  }
  c = rims(c, n, Ld, att, 0.45);
  // flour specks over it all, matte white and a few darker semolina grains
  const sp = hash(Math.floor(x * 3.3), Math.floor(y * 3.3));
  if (sp > 0.975) c = lerp3(c, [250, 246, 236], 0.4);
  else if (sp < 0.01) c = mul3(c, 0.85);
  c = lerp3(c, hex('#4a2e1e'), 0.9 * smooth(0.955, 1, ee));
  put(o, c);
}

/** The dough's spin: two thin arcs round it, and flour flicked off its rim, trailing the spin. */
function doughSpin(ctx: Ctx): void {
  ctx.save();
  ctx.translate(DOUGH.x, DOUGH.y);
  ctx.rotate(AX_ANG);
  ctx.lineCap = 'round';
  for (const [k, a0, a1, al] of [[1.16, 3.4, 4.9, 0.7], [1.3, 3.7, 4.6, 0.45], [1.16, 0.3, 1.3, 0.5]] as const) {
    ctx.strokeStyle = rgba('#f6ecd8', al);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, DOUGH.ru * k, DOUGH.rv * k, 0, a0, a1);
    ctx.stroke();
  }
  // flour flicked off the rim's top, trailing back round
  for (let i = 0; i < 30; i++) {
    const t = i / 29;
    const ang = 3.3 + t * 1.6;
    const rr = 1.1 + 0.3 * t + 0.1 * hash(i, 61);
    ctx.fillStyle = rgba('#f8f0e0', 0.9 * (1 - t * 0.6));
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * DOUGH.ru * rr, Math.sin(ang) * DOUGH.rv * rr, 0.7 + 1 * hash(i, 62) * (1 - t), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The blade's hot edge: where the ribbon leaves it, a small white-gold core and a glint (still, under nothing). */
function hotCore(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, HOT[0], HOT[1], 34, '#ffa838', 0.42);
  glowAt(ctx, HOT[0], HOT[1], 13, '#fff6d8', 1);
  twinkle(ctx, HOT[0], HOT[1], 34, 1.2, 0.35, '#fff8e6');
  ctx.restore();
}

export const DOUGHSPINNER_CARD: CardSceneSpec = {
  id: 'doughspinner',
  frame: 'window',
  motion: 'idle',
  focus: { x: 256, y: 140, r: 128 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'pine', box: { x: 0, y: 60, w: 110, h: 150 }, draw: (ctx) => pine(ctx) },
    {
      id: 'near',
      box: NEAR_BOX,
      draw: (ctx) => {
        pixels(ctx, NEAR_BOX, nearPx, 2);
        basil(ctx);
      },
    },
    { id: 'glow', box: { x: RING_BOX.x - 40, y: RING_BOX.y - 40, w: RING_BOX.w + 80, h: RING_BOX.h + 80 }, draw: (ctx) => ringGlow(ctx) },
    { id: 'ring', box: RING_BOX, draw: (ctx) => pixels(ctx, RING_BOX, ringPx, 2) },
    {
      id: 'flecks',
      box: { x: RING_BOX.x - 20, y: RING_BOX.y - 20, w: RING_BOX.w + 40, h: RING_BOX.h + 40 },
      draw: (ctx) => {
        flecks(ctx);
        pips(ctx);
      },
    },
    { id: 'peel', motion: 'sprite', box: PEEL_BOX, draw: (ctx) => pixels(ctx, PEEL_BOX, peelPx, 2) },
    { id: 'front', box: FRONT_BOX, draw: (ctx) => pixels(ctx, FRONT_BOX, ringFrontPx, 2) },
    { id: 'hot', box: { x: HOT[0] - 34, y: HOT[1] - 34, w: 68, h: 68 }, draw: (ctx) => hotCore(ctx) },
    {
      id: 'dough',
      motion: 'sprite',
      box: DOUGH_BOX,
      draw: (ctx) => {
        doughSpin(ctx);
        pixels(ctx, DOUGH_BOX, doughPx, 2);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.16, cool: 0.28, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.8, 0.3),
};

// ——— the beat ———

/** How far a point is from the peel's outline, outside it (card units; 0 on or inside it). */
function offPeel(x: number, y: number): number {
  const dx = x - B[0];
  const dy = y - B[1];
  const u = dx * AX.ux + dy * AX.uy;
  const v = dx * NX + dy * NY;
  const hw = halfWidth(Math.max(-FRONT, Math.min(HANDLE_LEN, u)));
  return Math.max(0, Math.abs(v) - hw, -FRONT - u, u - HANDLE_LEN);
}
/** Each ring point's weight for the beat's glows: 0 over the peel, 1 well clear of it. */
const offBlade = RING.map((p) => smooth(6, 26, offPeel(p.x, p.y)));
/** The ring's points the flare lights, every eighth, weighted off the peel. */
const FLARE = RING.flatMap((p, i) => (i % 8 === 0 && offBlade[i] > 0 ? [{ x: p.x, y: p.y, s: p.s, k: offBlade[i] }] : []));

/** The beat's length (s), the share of it the charge takes to run round the ring, when the blade flares and the
 *  charge's tail (ring points). */
const DUR = 2.4;
const RUN = 0.52;
const FLARE_AT = 0.42;
const TRAIL = 64;
/** The blade's middle, where its flare lights the wood. */
const BLADE_MID: Pt = [B[0] - AX.ux * 12, B[1] - AX.uy * 12];
/** A puff of flour off the dough's rim: headings and speeds. */
const PUFF = Array.from({ length: 12 }, (_, i) => ({ a: -2.7 + 1.1 * hash(i, 71), v: 18 + 26 * hash(i, 72), r: 0.8 + hash(i, 73) * 1.2 }));
/** The dough's rim at its front (up and left), where the puff leaves. */
const PUFF_AT: Pt = [DOUGH.x - AX.ux * DOUGH.ru, DOUGH.y - AX.uy * DOUGH.ru];

/** Off the ribbon (card units: how far outside its band, 0 on it), for what passes behind the ring. */
function offRing(x: number, y: number): number {
  const dx = x - C[0];
  const dy = y - C[1];
  const qx = (dx * CT + dy * ST) / RX;
  const qy = (-dx * ST + dy * CT) / RY;
  const a = Math.atan2(qy, qx);
  const s = chargeAt(a);
  if (s < 0) return 99;
  const rho = Math.hypot(RX * Math.cos(a), RY * Math.sin(a));
  return Math.max(0, Math.abs((Math.hypot(qx, qy) - 1) * rho) - halfW(s));
}
/** The shore's lights that twinkle: those clear of the pine's trunk, the ring, the peel and the parapet. */
const TWINKLERS = SHORE_LIGHTS.filter((q, i) => {
  if (i % 2) return false;
  // the pine's trunk (from the shore up to its fork) and its crown
  const tx = 14 + (44 - 14) * smooth(SEA_Y + 2, 98, q.y);
  if (q.x < 120 && (Math.abs(q.x - tx) < 7 || q.y < 112)) return false;
  return offRing(q.x, q.y) > 6 && offPeel(q.x, q.y) > 8 && !(q.x > NEAR_X && q.y > capY(q.x) - 4) && !(q.x > POT_BOX.x && q.x < POT_BOX.x + POT_BOX.w && q.y > POT_BOX.y);
}).map((q, i) => ({ ...q, n: 2 + (i % 4), ph: hash(i, 301) }));
/** Flour shed off the charged half of the ribbon: where each leaves it and which way it drifts. */
const SHED = Array.from({ length: 22 }, (_, i) => {
  const s = 0.35 + 0.6 * hash(i, 311);
  const a = PHB - (1 - s) * (TAU - GAP);
  return { a, s, f0: hash(i, 312), c: 1 + Math.floor(hash(i, 313) * 2), out: 16 + 20 * hash(i, 314), r: 0.7 + 0.9 * hash(i, 315) };
});

/** The ambient (all loop, under the beat): the peel never stops. It keeps rocking along its swing on the pizzaiolo's
 *  grip (about the handle's end) with the dough riding it, the dough turning and lifting a little on the blade as it
 *  spins; gold glints run round the ribbon from its tail to the blade (the charge still coming in), flour sheds off
 *  the charged half and drifts out, and the shore's lights twinkle across the bay. Whole cycles a loop. */
function doughAmbient(k: CardLive): RareAmbient {
  const peel = k.sprite('peel');
  const dough = k.sprite('dough');
  const glints = k.calm ? 1 : 3;
  const shed = k.calm ? SHED.filter((_, i) => i % 3 === 0) : SHED;
  const tw = k.calm ? TWINKLERS.filter((_, i) => i % 3 === 0) : TWINKLERS;
  return {
    update(p) {
      // the rock along the swing (2 a loop), about the handle's end; the dough riding it round
      const a = 0.02 * Math.sin(TAU * 2 * p) + 0.005 * Math.sin(TAU * 4 * p + 0.9);
      peel.rotation += a;
      const qx = DOUGH.x + dough.x - E[0];
      const qy = DOUGH.y + dough.y - E[1];
      const c = Math.cos(a);
      const sn = Math.sin(a);
      dough.x += qx * c - qy * sn - qx;
      dough.y += qx * sn + qy * c - qy;
      // and its own turn and lift on the blade
      const lift = 0.5 - 0.5 * Math.cos(TAU * 3 * p);
      dough.x += -1.6 * lift;
      dough.y += -3.5 * lift;
      dough.rotation += a - 0.035 * Math.sin(TAU * 3 * p + 0.5);
    },
    draw(ctx, p) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // the shore's lights twinkling
      for (const q of tw) {
        const v = 0.5 + 0.5 * Math.sin(TAU * (q.n * p + q.ph));
        glowFast(ctx, q.x, q.y, 3.4 + 1.2 * q.k, q.warm ? '#ffcf86' : '#d8e4ff', 0.6 * q.k * v * v);
      }
      // glints running round the ribbon to the blade (2 laps a loop), brightening as the ribbon charges
      for (let j = 0; j < glints; j++) {
        const f = (j / glints + 2 * p) % 1;
        const i = Math.round(f ** 1.2 * (RING.length - 1));
        const q = RING[i];
        const a = offBlade[i] * Math.sin(Math.PI * f) * (0.25 + 0.75 * q.s);
        if (a < 0.02) continue;
        glowFast(ctx, q.x, q.y, 16 + 14 * q.s, '#ffbe50', 0.45 * a);
        glowFast(ctx, q.x, q.y, 6 + 4 * q.s, '#fff4d0', 0.7 * a);
      }
      ctx.restore();
      // flour shed off the ribbon, drifting out and down, fading
      ctx.save();
      for (const d of shed) {
        const f = (d.f0 + d.c * p) % 1;
        const [x0, y0] = ringAt(d.a + f * 0.12, 0);
        const [x1, y1] = ringAt(d.a + f * 0.12, d.out);
        const x = x0 + (x1 - x0) * f;
        const y = y0 + (y1 - y0) * f + 8 * f * f;
        const a = Math.sin(Math.PI * f) * smooth(4, 10, offPeel(x, y));
        if (a < 0.03) continue;
        const col = ribbonCol(d.s);
        ctx.globalCompositeOperation = d.s > 0.6 ? 'lighter' : 'source-over';
        ctx.fillStyle = `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${(0.75 * a).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, d.r * (1 + 0.5 * f), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    },
  };
}

registerCardScene(
  DOUGHSPINNER_CARD,
  rareLive({
    loop: 5,
    at: 1.2,
    dur: DUR,
    sprites: { peel: 1, dough: 1 },
    setup(k) {
      const peel = k.sprite('peel');
      const dough = k.sprite('dough');
      peel.pivot = [E[0], E[1]];
      dough.pivot = [DOUGH.x, DOUGH.y];
      return {
        beat(u) {
          // the peel rocks on along its swing and back, the dough lifts and tips
          const sw = bump(u, 0.45);
          const th = 0.025 * sw;
          peel.rotation = th;
          // the dough rides the blade round the handle's end, and lifts and tips off it
          const px = DOUGH.x - E[0];
          const py = DOUGH.y - E[1];
          dough.x = px * Math.cos(th) - py * Math.sin(th) - px - 3 * sw;
          dough.y = px * Math.sin(th) + py * Math.cos(th) - py - 7 * sw;
          dough.rotation = -0.08 * sw;
        },
        draw(ctx, u) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          // the charge: a wave of gold runs the whole way round the ring from its thin cool tail to the blade,
          // quickening as it comes (a comet's head and a long tail lighting the ribbon as it passes)
          const run = u / RUN;
          if (run > 0 && run < 1.12) {
            const a = rise(run, 0.1) * (1 - smooth(0.96, 1.12, run));
            const head = Math.min(1, run) ** 1.35 * (RING.length - 1);
            // the tail in short runs (each one stroke, its strength stepping up towards the head)
            ctx.lineCap = 'butt';
            ctx.lineJoin = 'round';
            const i0 = Math.max(0, Math.floor(head - TRAIL));
            const i1 = Math.min(RING.length - 1, Math.ceil(head));
            for (let j = i0; j < i1; j += 4) {
              const je = Math.min(i1, j + 4);
              const f = 1 - (head - (j + je) / 2) / TRAIL;
              const k = a * f * f * offBlade[Math.round((j + je) / 2)];
              if (f <= 0 || k <= 0.01) continue;
              const p = RING[je];
              ctx.beginPath();
              ctx.moveTo(RING[j].x, RING[j].y);
              for (let i = j + 1; i <= je; i++) ctx.lineTo(RING[i].x, RING[i].y);
              ctx.strokeStyle = rgba('#ffb640', 0.6 * k);
              ctx.lineWidth = 2 * halfW(p.s) * 1.2;
              ctx.stroke();
              ctx.strokeStyle = rgba('#fff2c8', 0.55 * k * f);
              ctx.lineWidth = halfW(p.s) * 0.7;
              ctx.stroke();
            }
            const hi = Math.min(RING.length - 1, Math.round(head));
            const hp = RING[hi];
            const hk = a * offBlade[hi];
            glowFast(ctx, hp.x, hp.y, 42 + 16 * hp.s, '#ffbe50', 0.8 * hk);
            glowFast(ctx, hp.x, hp.y, 15 + 7 * hp.s, '#fffbe8', hk);
            // each pip it passes lights up, and dims back as the tail goes by
            for (const pp of pipList()) {
              const d = head - pp.i;
              if (d < -4 || d > TRAIL) continue;
              const pk = a * rise(d + 4, 6) * (1 - d / TRAIL);
              glowFast(ctx, pp.x, pp.y, 11, '#ffe08a', 0.9 * pk);
            }
          }
          // it reaches the blade: the ring flares charged all round, the blade's edge blazes and the wood lights up
          const fl = bump((u - FLARE_AT) / (1 - FLARE_AT), 0.22);
          if (fl > 0) {
            for (const p of FLARE) glowFast(ctx, p.x, p.y, 18 + 10 * p.s, '#ffb848', fl * p.k * (0.25 + 0.4 * p.s));
            glowFast(ctx, BLADE_MID[0], BLADE_MID[1], 95, '#ff9a2a', 0.38 * fl);
            glowFast(ctx, HOT[0], HOT[1], 58, '#ffc860', 0.85 * fl);
            glowFast(ctx, HOT[0], HOT[1], 22, '#fffbe8', fl);
            twinkle(ctx, HOT[0], HOT[1], 30 + 34 * fl, fl, 0.35 + 0.4 * u, '#fff8e6');
          }
          ctx.restore();
          // a puff of flour off the dough's rim
          const q = (u - 0.2) / 0.6;
          if (q > 0 && q < 1) {
            ctx.save();
            ctx.globalAlpha = rise(q, 0.15) * (1 - smooth(0.55, 1, q));
            ctx.fillStyle = '#f8f0e0';
            for (const p of PUFF) {
              const x = PUFF_AT[0] + Math.cos(p.a) * p.v * q;
              const y = PUFF_AT[1] + Math.sin(p.a) * p.v * q + 10 * q * q;
              ctx.beginPath();
              ctx.arc(x, y, p.r * (1 + q), 0, TAU);
              ctx.fill();
            }
            ctx.restore();
          }
        },
      };
    },
    ambient: doughAmbient,
  }),
);
