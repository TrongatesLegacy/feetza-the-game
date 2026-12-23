// Crust Armour's card (Rare: a still and one idle beat). The card is a stomp shield in boss waves, so: a medieval tilt
// yard on a bright afternoon just after a boss stomp. A huge round crater is punched into the raked sand (its rim heaped
// and cracked, cracks running out across the yard, clods still in the air, the tilt rail snapped and its boards flung, a
// pennant pole bent flat), and at its middle, on a pillar of untouched raked sand, a pizza in polished plate armour (a
// great helm with a plume, pauldrons, a domed cuirass over its face, faulds; the crust and pepperoni round the steel)
// stands unmoved and gleaming, sparks still skittering off its helm and pauldrons, its spent shield a fading gold dome.
// No foot, shadow, print or silhouette: the crater is a round bowl (the feet budget; Rare batch 41's concept gate picked
// CA4, the crater, after three passes of a boss toe failed in Rare batch 25, `archive/rare-25-crustarmour`, whose
// knight and yard are kept).
//
// Lit with the kit's lighting pass (keyLight): the one light is a low afternoon sun off the frame to the right, gold; it
// lights the crater's far wall where it turns to the sun, the pillar's right side and the knight's right edges, and
// blazes in the armour's polish (a mirror of the yard, pixel by pixel). The sparks are the brightest thing.
//
// Far to near: the sky, the castle and the stands, the snapped rail, the sand, the crater and the pillar, the bent pole
// and flung boards, the knight, the clods (still); the shield's dome (a boxed still); the sparks (a sprite). Live (a 2 s
// beat in a 5 s loop): the sparks die down and flare again off the helm with a flash; a late clod drops back into the
// crater. All loop (the ambient): the blast's dust settling through the sun on the wind, sparks still skittering off
// the armour, a shimmer running round the spent shield's rim.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, flash, rareLive } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#1a1018';

/** The horizon (the eye at about a pizza's height). */
const HY = 150;

/** The sun: off the frame to the right, low, in front of the picture (the one light). */
const SUN = { x: 640, y: 30 };
const L = keyLight({ x: SUN.x, y: SUN.y, col: '#ffb54a', reach: 520, dark: '#1c1a3a', fill: '#5c6aa0', hot: '#fff4d6', rimCol: '#ffe0a0' });
/** The sun as a direction (x right, y down, z towards us). */
const SD = norm3(0.72, -0.36, 0.6);

/** The pizza knight: the pizza's middle and radius (it stands on its crust in the sand). */
const PZ = { x: 345, y: 168, r: 88 };
/** Its cuirass (an ellipse over the pizza's face), its helm (a barrel on top), its pauldrons. */
const CU = { x: PZ.x, y: 162, rx: 57, ry: 58 };
const HELM = { x: PZ.x, top: 44, bot: 104, hw: 28 };
const PAUL = [
  { x: PZ.x - 50, y: 112, rx: 25, ry: 16, rot: -0.6 },
  { x: PZ.x + 50, y: 112, rx: 25, ry: 16, rot: 0.6 },
];
const GROUND = PZ.y + PZ.r - 2;


function norm3(x: number, y: number, z: number): [number, number, number] {
  const n = Math.hypot(x, y, z) || 1;
  return [x / n, y / n, z / n];
}

/** Pepperoni round the plate, where the pizza shows (angles). */
const PEPS = [-2.5, -0.62, 0.1, 0.75, 1.45, 2.2, 2.95];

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
const put = (o: Float32Array, c: RGB, a = 1): void => {
  o[0] = c[0];
  o[1] = c[1];
  o[2] = c[2];
  o[3] = a;
};

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…255, alpha 0…1); the result is laid over what's painted. */
function pixels(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, px: (x: number, y: number, out: Float32Array) => void): void {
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
  for (let j = 0; j < NJ; j++) {
    const y = (J0 + j + 0.5 - m.f) / k;
    for (let i = 0; i < NI; i++) {
      const x = (I0 + i + 0.5 - m.e) / k;
      out[3] = 0;
      px(x, y, out);
      if (out[3] <= 0) continue;
      const q = (j * NI + i) * 4;
      d[q] = out[0];
      d[q + 1] = out[1];
      d[q + 2] = out[2];
      d[q + 3] = out[3] * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

// ——— the yard: sky, castle and stands, the rail, the sand ———

/** The sky: a clear late-afternoon blue, paling and warming down to the horizon and towards the sun, a few high
 *  clouds lit gold on their sunward side. */
function sky(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: HY + 4 }, (x, y, o) => {
    const t = y / HY;
    const sunw = smooth(120, 640, x) * (0.4 + 0.6 * t);
    let r = 70 + 150 * t * t + 40 * sunw;
    let g = 128 + 100 * t * t + 22 * sunw;
    let b = 214 + 20 * t - 50 * sunw * t;
    // clouds: soft streaks, lit warm from the right, a cool shade underneath
    const c = smooth(0.56, 0.8, fbm(x * 0.008 + 3, y * 0.03, 4)) * smooth(HY, 40, y) * smooth(0, 30, y);
    const lit = 0.5 + 0.5 * (fbm((x + 5) * 0.008 + 3, y * 0.03, 4) - fbm((x - 5) * 0.008 + 3, (y + 4) * 0.03, 4)) * 8;
    const cr = mix('#b8c2e0', '#fff0d4', sat(lit));
    const cc = [parseInt(cr.slice(1, 3), 16), parseInt(cr.slice(3, 5), 16), parseInt(cr.slice(5, 7), 16)];
    r += (cc[0] - r) * c * 0.8;
    g += (cc[1] - g) * c * 0.8;
    b += (cc[2] - b) * c * 0.8;
    o[0] = r;
    o[1] = g;
    o[2] = b;
    o[3] = 1;
  });
}

/** A pennant on a pole: a long swallow-tailed streamer flying left from the pole's top (the wind from the right). */
function pennant(ctx: Ctx, x: number, top: number, len: number, h: number, a: string, b: string, phase: number, pole = 1.4): void {
  ctx.strokeStyle = '#3a2a24';
  ctx.lineWidth = pole;
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x, top + len * 1.8);
  ctx.stroke();
  const wave = (t: number) => Math.sin(t * 5 + phase) * h * 0.35 * t;
  ctx.beginPath();
  ctx.moveTo(x, top);
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    ctx.lineTo(x - len * t, top + wave(t) + t * h * 0.15);
  }
  ctx.lineTo(x - len * 0.86, top + wave(0.93) + h * 0.5);
  for (let i = 10; i >= 0; i--) {
    const t = i / 10;
    ctx.lineTo(x - len * t, top + wave(t) + h * (1 - t * 0.55) + t * h * 0.15);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(x, top, x - len, top);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  ctx.fillStyle = g;
  ctx.fill();
}

/** The far side of the yard: a castle's curtain wall and towers in warm sunlit stone, hazed; in front of it the stands
 *  under striped canopies, flags and pennants flying from every peak; the tilt rail across the yard. */
function far(ctx: Ctx): void {
  // the castle: a wall along the horizon, towers with crenellations, lit on their right faces
  const stone = (x: number, y: number, w: number, h: number, cren: boolean, roof?: string) => {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#a89a9c');
    g.addColorStop(0.55, '#c8b49e');
    g.addColorStop(1, '#ecd2a8');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = rgba('#7a6e80', 0.55);
    ctx.fillRect(x, y, w * 0.3, h);
    if (cren) {
      ctx.fillStyle = '#c4b09c';
      for (let cx = x; cx < x + w - 2; cx += 7) ctx.fillRect(cx, y - 4, 4, 4);
    }
    if (roof) {
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(x - 3, y);
      ctx.lineTo(x + w / 2, y - w * 1.1);
      ctx.lineTo(x + w + 3, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rgba('#ffd8a0', 0.35);
      ctx.beginPath();
      ctx.moveTo(x + w / 2, y - w * 1.1);
      ctx.lineTo(x + w + 3, y);
      ctx.lineTo(x + w * 0.62, y);
      ctx.closePath();
      ctx.fill();
    }
    // an arrow slit
    ctx.fillStyle = rgba('#3a3040', 0.7);
    ctx.fillRect(x + w * 0.55, y + h * 0.3, 1.6, 5);
  };
  stone(0, 108, W, 30, true);
  for (const [x, w, h, roof] of [[18, 26, 58, '#5a6a9a'], [148, 22, 46, ''], [236, 30, 70, '#8a3a40'], [420, 24, 52, ''], [506, 30, 64, '#5a6a9a']] as [number, number, number, string][]) {
    stone(x, 138 - h, w, h, !roof, roof || undefined);
  }
  pennant(ctx, 31, 34, 22, 6, '#e8c040', '#c89020', 0.4, 1);
  pennant(ctx, 251, 22, 26, 7, '#d83a3a', '#a82030', 1.4, 1);
  pennant(ctx, 521, 26, 22, 6, '#e8c040', '#c89020', 2.2, 1);
  // the haze over the far stone
  ctx.fillStyle = rgba('#d8dcef', 0.12);
  ctx.fillRect(0, 20, W, 120);
  // the stands: a long timber gallery under striped canopies, the cloth bright in the sun
  const canopies: [number, number, string, string][] = [[-10, 120, '#c8303a', '#f4ece0'], [110, 108, '#2a4aa0', '#f0c848'], [218, 130, '#c8303a', '#f4ece0'], [348, 104, '#2a7a4a', '#f4ece0'], [452, 120, '#2a4aa0', '#f0c848']];
  for (const [x, w, a, b] of canopies) {
    const top = 106;
    const eave = 120;
    // the gallery under it, in its shade
    ctx.fillStyle = '#4a3a3c';
    ctx.fillRect(x + 4, eave, w - 8, 22);
    ctx.fillStyle = rgba('#6a5248', 1);
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 4, eave + 5 + i * 5, w - 8, 1.2);
    // its posts
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(x + 4, eave, 3, 26);
    ctx.fillRect(x + w - 7, eave, 3, 26);
    // the canopy: stripes, a scalloped valance, lit from the right
    const n = 8;
    for (let i = 0; i < n; i++) {
      const x0 = x + (w * i) / n;
      ctx.fillStyle = i % 2 ? b : a;
      ctx.beginPath();
      ctx.moveTo(x + w / 2, top - 12);
      ctx.lineTo(x0, eave);
      ctx.lineTo(x0 + w / n, eave);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0 + w / n / 2, eave, w / n / 2, 0, Math.PI);
      ctx.fill();
    }
    const sh = ctx.createLinearGradient(x, 0, x + w, 0);
    sh.addColorStop(0, rgba('#3a2a50', 0.4));
    sh.addColorStop(0.6, rgba('#3a2a50', 0));
    sh.addColorStop(1, rgba('#fff0c0', 0.25));
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, top - 12);
    ctx.lineTo(x - 1, eave + w / n / 2);
    ctx.lineTo(x + w + 1, eave + w / n / 2);
    ctx.closePath();
    ctx.fill();
    pennant(ctx, x + w / 2, top - 30, 20, 6, b === '#f0c848' ? '#f0c848' : a, mix(a, '#000000', 0.2), x * 0.05, 1.2);
  }
  // the tilt rail: a long barrier across the yard, boards painted in red and white chevrons, a capping rail; snapped
  // in the middle by the blow, its ends splayed outward
  const GAP: [number, number] = [184, 390];
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, GAP[0], H);
  ctx.rect(GAP[1], 0, W - GAP[1], H);
  ctx.clip();
  const RT = 136;
  const RB = 158;
  ctx.fillStyle = '#5a3a28';
  for (let x = 6; x < W; x += 74) ctx.fillRect(x, RT - 3, 5, RB - RT + 6);
  for (let x = -18; x < W; x += 18) {
    ctx.fillStyle = (x / 18) % 2 ? '#f2e8d8' : '#c22e34';
    ctx.beginPath();
    ctx.moveTo(x, RB);
    ctx.lineTo(x + 18, RB);
    ctx.lineTo(x + 30, RT);
    ctx.lineTo(x + 12, RT);
    ctx.closePath();
    ctx.fill();
  }
  const rg = ctx.createLinearGradient(0, RT, 0, RB);
  rg.addColorStop(0, rgba('#fff4d8', 0.2));
  rg.addColorStop(0.4, rgba('#000000', 0));
  rg.addColorStop(1, rgba('#2a1a30', 0.4));
  ctx.fillStyle = rg;
  ctx.fillRect(0, RT, W, RB - RT);
  ctx.fillStyle = '#7a5434';
  ctx.fillRect(0, RT - 4, W, 4);
  ctx.fillStyle = rgba('#ffe0a8', 0.8);
  ctx.fillRect(0, RT - 4, W, 1.2);
  ctx.fillStyle = rgba('#2a1a20', 0.5);
  ctx.fillRect(0, RB, W, 2);
  ctx.restore();
  // the snapped ends: a board torn up and outward at each side, splinters
  for (const side of [-1, 1]) {
    const x = side < 0 ? GAP[0] : GAP[1];
    ctx.save();
    ctx.translate(x, 158);
    ctx.rotate(side * 0.7);
    ctx.fillStyle = '#c22e34';
    ctx.fillRect(side < 0 ? 0 : -30, -22, 30, 22);
    ctx.fillStyle = '#f2e8d8';
    ctx.fillRect(side < 0 ? 10 : -20, -22, 10, 22);
    ctx.fillStyle = '#7a5434';
    ctx.fillRect(side < 0 ? 0 : -30, -26, 30, 4);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.strokeRect(side < 0 ? 0 : -30, -26, 30, 26);
    // the splintered end
    ctx.fillStyle = '#e8d0a8';
    ctx.beginPath();
    const ex = side < 0 ? 30 : -30;
    ctx.moveTo(ex, -26);
    for (let i = 0; i <= 6; i++) ctx.lineTo(ex + side * (i % 2 ? 7 : 2), -26 + i * 4.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

/** The sand of the yard: raked, a little rutted by hooves, warm where the low sun rakes across it, cooler and darker
 *  towards us and the left; it meets the rail's foot. */
function sand(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 156, w: W, h: H - 156 }, (x, y, o) => {
    const dy = y - HY;
    const z = 260 / dy;
    const X = ((x - W / 2) * z) / 260;
    const n = fbm(X * 6, z * 6, 4);
    // raked furrows across the yard, and hoof scuffs
    const fur = Math.sin(z * 26 + n * 3) * 0.5 + 0.5;
    const scuff = smooth(0.62, 0.78, fbm(X * 2.4 + 9, z * 3.2, 3));
    // grain and pebbles near us, each pebble lit on its sunward side
    const grain = (fbm(x * 0.55, y * 1.1, 2) - 0.5) * 0.22 * smooth(170, 260, y);
    const pb = fbm(x * 0.16 + 31, y * 0.32, 2);
    const peb = smooth(0.74, 0.78, pb) * (0.5 + 0.5 * (fbm(x * 0.16 + 31.3, y * 0.32 - 0.2, 2) - pb) * 30) * smooth(180, 260, y) * 0.3;
    const lit = 0.72 + 0.22 * fur - 0.18 * scuff + 0.25 * (n - 0.5) + grain + peb;
    const warm = smooth(0, W + 80, x) * 0.6 + 0.4;
    const near = smooth(170, 300, y);
    const v = lit * (1 - 0.35 * near) * (0.7 + 0.3 * warm);
    o[0] = 236 * v;
    o[1] = 190 * v;
    o[2] = 128 * v * (0.92 + 0.15 * near);
    o[3] = 1;
  });
  // the rail's shadow along its foot
  ctx.fillStyle = rgba('#4a3048', 0.25);
  ctx.fillRect(0, 158, W, 6);
}

// ——— the pizza knight ———

/** What the polish mirrors in a direction (x right, y down, z towards us; from the knight): the sky above, the far
 *  stands' band at the horizon, the sand below; the sun a hot point. */
function env(rx: number, ry: number, rz: number): RGB {
  const up = -ry;
  let r: number;
  let g: number;
  let b: number;
  if (up > 0.05) {
    const t = smooth(0.05, 0.8, up);
    const sw = smooth(-0.2, 0.9, rx) * (1 - t * 0.5);
    r = 0.95 - 0.68 * t + 0.1 * sw;
    g = 0.88 - 0.45 * t + 0.02 * sw;
    b = 0.86 - 0.06 * t - 0.1 * sw;
  } else if (up > -0.06) {
    // the band of the stands and the crowd's colours behind us: dark timber, a stripe of colour
    const s = Math.sin(rx * 30 + rz * 9);
    r = 0.3 + 0.14 * s;
    g = 0.22 + 0.04 * s;
    b = 0.26 - 0.06 * s;
  } else {
    const t = smooth(-0.06, -0.9, up);
    r = 0.78 - 0.4 * t;
    g = 0.6 - 0.34 * t;
    b = 0.4 - 0.24 * t;
  }
  const s = rx * SD[0] + ry * SD[1] + rz * SD[2];
  const sun = Math.pow(Math.max(0, s), 500) * 4 + Math.pow(Math.max(0, s), 24) * 0.45;
  return [r + sun, g + sun * 0.9, b + sun * 0.65];
}

/** Steel at a normal: a mirror of the yard, a little dark and cool, with the sun's diffuse; brass when `brass`. */
function steel(nx: number, ny: number, nz: number, brass: number, rough: number, out: RGB): void {
  const rx = 2 * nz * nx;
  const ry = 2 * nz * ny;
  const rz = 2 * nz * nz - 1;
  const e = env(rx, ry, rz);
  const dif = Math.max(0, nx * SD[0] + ny * SD[1] + nz * SD[2]);
  const k = 0.82 * rough;
  const tint: RGB = brass > 0 ? [1.0, 0.74, 0.34] : [0.86, 0.9, 0.98];
  out[0] = (e[0] * k * tint[0] + dif * 0.1 * tint[0] + 0.03) * 255;
  out[1] = (e[1] * k * tint[1] + dif * 0.09 * tint[1] + 0.03) * 255;
  out[2] = (e[2] * k * tint[2] + dif * 0.07 * tint[2] + 0.04) * 255;
}

/** The pizza (its crust, cheese and toppings, where the steel doesn't cover it) at a point, lit by the sun. */
function pizzaAt(x: number, y: number, out: RGB): void {
  const dx = x - PZ.x;
  const dy = y - PZ.y;
  const r = Math.hypot(dx, dy);
  const ux = dx / (r || 1);
  const uy = dy / (r || 1);
  if (r > PZ.r - 13) {
    // the crust: a rolled rim, its normal turning out across it; browned in patches, a sheen of oil
    const t = (r - (PZ.r - 13)) / 13;
    const a = (t - 0.45) * 2.2;
    const nz = Math.sqrt(Math.max(0.05, 1 - a * a));
    const nx = ux * a;
    const ny = uy * a;
    const dif = Math.max(0, nx * SD[0] + ny * SD[1] + nz * SD[2]);
    const brown = smooth(0.45, 0.8, fbm(x * 0.12, y * 0.12, 3));
    const base: RGB = [0.86 - brown * 0.28, 0.56 - brown * 0.22, 0.26 - brown * 0.12];
    const amb = 0.42;
    const sp = Math.pow(Math.max(0, nx * 0.42 + ny * -0.2 + nz * 0.88), 30) * 0.35;
    out[0] = Math.min(255, (base[0] * (amb + dif * 0.95) + sp) * 255);
    out[1] = Math.min(255, (base[1] * (amb * 0.95 + dif * 0.88) + sp * 0.9) * 255);
    out[2] = Math.min(255, (base[2] * (amb * 1.1 + dif * 0.7) + sp * 0.7) * 255);
    return;
  }
  // inside: molten cheese over sauce, pepperoni peeking out from under the plate
  const n = fbm(x * 0.07, y * 0.07, 4);
  // the sauce where the cheese has slid off it, blended softly
  const sauce = smooth(0.58, 0.68, n);
  const cheese: RGB = [1.0, 0.86 - n * 0.16, 0.42 - n * 0.1];
  let c: RGB = [cheese[0] + (0.78 - cheese[0]) * sauce, cheese[1] + (0.2 - cheese[1]) * sauce, cheese[2] + (0.1 - cheese[2]) * sauce];
  // the cheese's own bubbles: small bright domes
  const bub = smooth(0.7, 0.8, fbm(x * 0.3 + 7, y * 0.3, 2)) * (1 - sauce);
  let gloss = bub * 0.35;
  for (const a of PEPS) {
    const pd = Math.hypot(dx - Math.cos(a) * 69, dy - Math.sin(a) * 69);
    if (pd < 10.5) {
      // a pepperoni: a cupped disc, its rim darker and crisped, a few flecks, an oily sheen towards the sun
      const t = pd / 10.5;
      const rim = smooth(0.72, 0.95, t);
      const fleck = fbm(x * 0.8, y * 0.8, 2) > 0.66 ? 0.8 : 1;
      c = [(0.78 - rim * 0.3) * fleck, (0.2 - rim * 0.08) * fleck, (0.12 - rim * 0.05) * fleck];
      gloss = smooth(0.5, 0.2, Math.hypot(dx - Math.cos(a) * 69 - 3, dy - Math.sin(a) * 69 + 3) / 10.5) * 0.5;
      break;
    }
  }
  const dif = 0.68 + 0.32 * sat(ux * 0.7 - uy * 0.3);
  out[0] = Math.min(255, (c[0] * dif + gloss) * 255);
  out[1] = Math.min(255, (c[1] * dif + gloss * 0.95) * 255);
  out[2] = Math.min(255, (c[2] * dif + gloss * 0.8) * 255);
}

/** An ellipse's signed distance (approximate, card units) and its normalised coordinates. */
function ell(x: number, y: number, cx: number, cy: number, rx: number, ry: number, rot = 0): { sd: number; u: number; v: number } {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const dx = x - cx;
  const dy = y - cy;
  const u = (dx * c + dy * s) / rx;
  const v = (-dx * s + dy * c) / ry;
  const q = Math.hypot(u, v);
  return { sd: (q - 1) * Math.min(rx, ry), u, v };
}

/** The knight pixel by pixel: front to back, the helm, the pauldrons, the gorget, the cuirass and its faulds, then the
 *  pizza; an ink line round each piece; the steel a mirror of the yard. */
function knightPx(x: number, y: number, o: Float32Array): void {
  const col: RGB = [0, 0, 0];
  let ink = 0;
  let done = false;
  // the helm: a barrel with a domed crown, an eye slit with a cross of brass, breaths on its right cheek
  {
    const hx = (x - HELM.x) / HELM.hw;
    const dome = HELM.top + 12;
    let sd: number;
    if (y < dome) sd = Math.hypot(x - HELM.x, ((y - dome) * HELM.hw) / 12) - HELM.hw;
    else sd = Math.max(Math.abs(x - HELM.x) - HELM.hw, y - HELM.bot);
    if (sd < 0.5) {
      let nx = Math.max(-0.98, Math.min(0.98, hx));
      let ny = 0;
      if (y < dome) ny = -0.85 * smooth(dome, HELM.top, y);
      // a slight taper in towards its foot
      ny -= 0.1;
      const slit = y > 70 && y < 76 && Math.abs(x - HELM.x) < HELM.hw - 4 && Math.abs(x - HELM.x) > 3;
      const cross = Math.abs(x - HELM.x) < 3 && y > dome - 6 && y < HELM.bot - 4;
      const band = (y > 64 && y < 69) || (y > 77 && y < 81);
      const rimB = y > HELM.bot - 5;
      let brass = 0;
      if (cross || ((band || rimB) && Math.abs(x - HELM.x) < HELM.hw)) brass = 1;
      if (cross) nx = (x - HELM.x) / 3.2;
      if (band) ny += y < 70 ? -0.4 + (y - 64) * 0.16 : -0.4 + (y - 77) * 0.2;
      const nz = Math.sqrt(Math.max(0.02, 1 - nx * nx - ny * ny));
      steel(nx, ny, nz, brass, 1, col);
      if (slit) {
        col[0] = 14;
        col[1] = 10;
        col[2] = 16;
        // the slit's lower lip catches the sun
        if (y > 74.6) col[0] = col[1] = col[2] = 120;
      }
      // breaths: a few holes on the right cheek
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        if (Math.hypot(x - (HELM.x + 12 + i * 5), y - (86 + j * 4.5)) < 1.3) col[0] = col[1] = col[2] = 20;
      }
      ink = smooth(-1.6, -0.5, sd);
      done = true;
      o[3] = sat(0.5 - sd);
    }
  }
  // the pauldrons: domed shoulder plates, each with two lames, over the pizza's shoulders
  if (!done) {
    for (const p of PAUL) {
      const e = ell(x, y, p.x, p.y, p.rx, p.ry, p.rot);
      if (e.sd < 0.5) {
        const c = Math.cos(p.rot);
        const s = Math.sin(p.rot);
        const nx = (e.u * c - e.v * s) * 0.9;
        let ny = (e.u * s + e.v * c) * 0.9;
        // the lames: steps across it
        const lame = e.v > 0.15 ? (e.v > 0.55 ? 2 : 1) : 0;
        const lv = lame === 0 ? 0 : e.v - (lame === 1 ? 0.15 : 0.55);
        if (lame) ny += 0.35 - lv * 1.2;
        const nz = Math.sqrt(Math.max(0.03, 1 - Math.min(0.97, nx * nx + ny * ny)));
        steel(nx, ny, nz, Math.abs(lv) < 0.05 && lame ? 1 : 0, 0.95, col);
        // the lame's edge: an ink step
        if (lame && lv < 0.05) {
          col[0] *= 0.35;
          col[1] *= 0.35;
          col[2] *= 0.4;
        }
        ink = smooth(-1.6, -0.5, e.sd);
        o[3] = sat(0.5 - e.sd);
        done = true;
        break;
      }
    }
  }
  // the gorget: a collar of steel under the helm
  if (!done) {
    const e = ell(x, y, HELM.x, HELM.bot + 2, HELM.hw + 6, 9);
    if (e.sd < 0.5) {
      const nx = e.u * 0.85;
      const ny = e.v * 0.7 - 0.2;
      steel(nx, ny, Math.sqrt(Math.max(0.03, 1 - nx * nx - ny * ny)), 0, 0.9, col);
      ink = smooth(-1.6, -0.5, e.sd);
      o[3] = sat(0.5 - e.sd);
      done = true;
    }
  }
  // the cuirass: a domed breastplate with a keel down its middle, brass edging, rivets round it; a brass boss with a
  // pizza slice on it
  if (!done) {
    const e = ell(x, y, CU.x, CU.y, CU.rx, CU.ry);
    // cut flat along its foot, where the faulds take over
    const sd = Math.max(e.sd, y - (CU.y + CU.ry * 0.78));
    if (sd < 0.5) {
      const q2 = Math.min(0.96, e.u * e.u + e.v * e.v);
      let nx = e.u * 0.86;
      let ny = e.v * 0.8 - 0.06;
      // the keel: a crease down the middle, each side turned away from it
      const kx = (x - CU.x) / 6;
      if (Math.abs(kx) < 1) nx += Math.sign(kx) * 0.22 * (1 - Math.abs(kx)) * 2 * Math.abs(kx);
      else nx += Math.sign(kx) * 0.22 * smooth(4, 1, Math.abs(kx));
      const nz = Math.sqrt(Math.max(0.03, 1 - Math.min(0.97, nx * nx + ny * ny)));
      let brass = 0;
      // brass edging
      if (sd > -4.5) brass = 1;
      // the boss
      const bd = Math.hypot(x - CU.x, y - (CU.y + 6));
      let bnx = nx;
      let bny = ny;
      let bnz = nz;
      if (bd < 17) {
        brass = 1;
        const t = bd / 17;
        bnx = ((x - CU.x) / 17) * 0.75;
        bny = ((y - CU.y - 6) / 17) * 0.75;
        bnz = Math.sqrt(Math.max(0.05, 1 - t * t * 0.56));
      }
      steel(bnx, bny, bnz, brass, 1 - 0.06 * fbm(x * 0.4, y * 0.05, 2) - 0.04 * q2, col);
      // its volume: the side turned from the sun a little darker and cooler, the foot of the dome in its own shade
      const turn = 0.72 + 0.28 * smooth(-0.9, 0.6, nx) - 0.12 * smooth(0.3, 0.9, ny);
      col[0] *= turn;
      col[1] *= turn;
      col[2] *= 0.1 + turn * 0.9;
      // the slice embossed on the boss: a red-gold wedge, its crust a raised lip
      if (bd < 13) {
        const ax = x - CU.x;
        const ay = y - (CU.y + 6);
        const inWedge = ay > -9 && ay < 9 && Math.abs(ax) < (ay + 9) * 0.55;
        if (inWedge) {
          const lip = ay < -5.5;
          col[0] = lip ? col[0] * 1.05 : col[0] * 0.9 + 30;
          col[1] = lip ? col[1] : col[1] * 0.55;
          col[2] = lip ? col[2] * 0.8 : col[2] * 0.4;
          if (!lip && (Math.hypot(ax - 1.5, ay - 1) < 2.2 || Math.hypot(ax + 1.5, ay + 4) < 1.8)) {
            col[0] *= 0.6;
            col[1] *= 0.35;
            col[2] *= 0.35;
          }
        }
        if (Math.abs(bd - 13.5) < 0.6) {
          col[0] *= 0.6;
          col[1] *= 0.55;
          col[2] *= 0.5;
        }
      }
      // rivets round the plate, just inside the brass
      const ang = Math.atan2((y - CU.y) / CU.ry, (x - CU.x) / CU.rx);
      const ri = Math.round((ang / TAU) * 22);
      const ra = (ri / 22) * TAU;
      const rpx = CU.x + Math.cos(ra) * (CU.rx - 7.5);
      const rpy = CU.y + Math.sin(ra) * (CU.ry - 7.5);
      const rd = Math.hypot(x - rpx, y - rpy);
      if (rd < 2 && rpy < CU.y + CU.ry * 0.7) {
        const rnx = (x - rpx) / 2.2;
        const rny = (y - rpy) / 2.2;
        steel(rnx, rny, Math.sqrt(Math.max(0.05, 1 - rnx * rnx - rny * rny)), 1, 1, col);
      }
      // the edge between steel and brass
      if (Math.abs(sd + 4.6) < 0.5 && bd >= 17) {
        col[0] *= 0.45;
        col[1] *= 0.42;
        col[2] *= 0.45;
      }
      ink = smooth(-1.6, -0.5, sd);
      o[3] = sat(0.5 - sd);
      done = true;
    }
  }
  // the faulds: three hooped lames below the cuirass, each overlapping the next
  if (!done) {
    const top0 = CU.y + CU.ry * 0.78 - 2;
    for (let i = 0; i < 3; i++) {
      const dx = (x - CU.x) / (46 - i * 5);
      const y0 = top0 + i * 10 + 7 * dx * dx;
      const y1 = y0 + 12;
      const sd = Math.max(Math.abs(x - CU.x) - (46 - i * 5), Math.max(y0 - y, y - y1));
      if (sd < 0.5) {
        const t = (y - y0) / 12;
        const nx = dx * 0.7;
        const ny = -0.45 + t * 0.9;
        steel(nx, ny, Math.sqrt(Math.max(0.03, 1 - nx * nx - ny * ny)), t > 0.82 ? 1 : 0, 0.92, col);
        ink = smooth(-1.4, -0.5, sd);
        o[3] = sat(0.5 - sd);
        done = true;
        break;
      }
    }
  }
  // the pizza
  if (!done) {
    const sd = Math.hypot(x - PZ.x, y - PZ.y) - PZ.r;
    if (sd < 0.5) {
      pizzaAt(x, y, col);
      ink = smooth(-1.6, -0.5, sd);
      // the plates' shadow on the cheese round them, thrown left and down (the sun up on the right and in front)
      const e = ell(x + 5, y - 3, CU.x, CU.y, CU.rx, CU.ry);
      const shadow = e.sd < 4 ? 0.45 : 0;
      col[0] *= 1 - shadow;
      col[1] *= 1 - shadow;
      col[2] *= 1 - shadow * 0.8;
      o[3] = sat(0.5 - sd);
      done = true;
    }
  }
  if (!done) return;
  o[0] = Math.min(255, col[0] * (1 - ink) + 26 * ink);
  o[1] = Math.min(255, col[1] * (1 - ink) + 16 * ink);
  o[2] = Math.min(255, col[2] * (1 - ink) + 24 * ink);
}

/** The plume: a fan of red and white feathers off the helm's crown, blowing back to the left, lit from the right. */
function plume(ctx: Ctx): void {
  const bx = HELM.x + 4;
  const by = HELM.top + 2;
  const fs: [number, number, number, string][] = [
    [-3.1, 50, 8, '#b01e28'],
    [-2.9, 58, 9, '#f2ece4'],
    [-2.7, 54, 10, '#c8242e'],
    [-2.5, 42, 9, '#f2ece4'],
    [-2.3, 32, 8, '#d8303a'],
  ];
  for (const [a, len, w, c] of fs) {
    const tx = bx + Math.cos(a) * len;
    const ty = by + Math.sin(a) * len;
    const mx = bx + Math.cos(a) * len * 0.5 + 6;
    const my = by + Math.sin(a) * len * 0.5 - 6;
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(mx + nx * w, my + ny * w, tx, ty);
    ctx.quadraticCurveTo(mx - nx * w * 0.6, my - ny * w * 0.6, bx, by);
    ctx.closePath();
    const g = ctx.createLinearGradient(mx - nx * w, my - ny * w, mx + nx * w, my + ny * w);
    g.addColorStop(0, mix(c, '#3a1030', 0.45));
    g.addColorStop(0.6, c);
    g.addColorStop(1, mix(c, '#fff0c0', 0.45));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // the barbs
    ctx.strokeStyle = rgba(mix(c, '#000000', 0.3), 0.5);
    ctx.lineWidth = 0.6;
    for (let t = 0.3; t < 0.95; t += 0.12) {
      const px = bx + (tx - bx) * t + nx * 2;
      const py = by + (ty - by) * t + ny * 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + nx * w * 0.6 - 2, py + ny * w * 0.6);
      ctx.stroke();
    }
  }
  // the brass socket it sits in
  ctx.fillStyle = '#c8962e';
  ctx.beginPath();
  ctx.ellipse(bx, by + 2, 5, 3.5, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.stroke();
}

/** The breastplate's seams: the plackart's upswept edge across its belly and the keel down its middle, each a dark
 *  line with a sunlit lip below it. */
function seams(ctx: Ctx): void {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(CU.x, CU.y, CU.rx - 5, CU.ry - 5, 0, 0, TAU);
  ctx.clip();
  const arc = (dy: number) => {
    ctx.beginPath();
    ctx.moveTo(CU.x - CU.rx, CU.y + 8 + dy);
    ctx.quadraticCurveTo(CU.x, CU.y - 22 + dy, CU.x + CU.rx, CU.y + 8 + dy);
  };
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = rgba('#fff4dc', 0.7);
  arc(1.6);
  ctx.stroke();
  ctx.strokeStyle = rgba('#1a1420', 0.75);
  arc(0);
  ctx.stroke();
  ctx.strokeStyle = rgba('#1a1420', 0.4);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(CU.x - 0.5, CU.y - CU.ry);
  ctx.lineTo(CU.x - 0.5, CU.y - 18);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff4dc', 0.55);
  ctx.beginPath();
  ctx.moveTo(CU.x + 1, CU.y - CU.ry);
  ctx.lineTo(CU.x + 1, CU.y - 18);
  ctx.stroke();
  ctx.restore();
}

// ——— the crater ———

/** Where the knight stands in the picture (its crust's contact on the pillar) and its scale (the knight is drawn at
 *  its own size round PZ, then scaled into place). */
const KN = { x: 286, y: 248, s: 0.92 };
/** A point of the knight's own drawing in the picture. */
const kn = (x: number, y: number): [number, number] => [KN.x + (x - PZ.x) * KN.s, KN.y + (y - GROUND) * KN.s];
/** The crater: a round bowl punched into the sand (seen low, an ellipse), its middle, radii, depth. */
const CR = { x: KN.x, y: 258, rx: 246, ry: 50, d: 54 };
/** The pillar of untouched sand the knight stands on, in the crater's middle: its top's half-width and half-depth. */
const PIL = { rx: 82, ry: 11 };

/** The crater pixel by pixel: the bowl's floor and walls (the left wall, facing the sun at the right, lit; the right
 *  wall in shade; the floor in the bowl's shadow), the heaped rim (a ridge of thrown sand, raked furrows gone, cracks
 *  radiating out across it), and the pillar of raked sand left standing under the knight (its sunlit right side, its
 *  shaded left, its raked top). Never a print: a round bowl. */
function craterPx(x: number, y: number, o: Float32Array): void {
  const u = (x - CR.x) / CR.rx;
  const v = (y - CR.y) / CR.ry;
  const q = Math.hypot(u, v);
  if (Math.abs(u) > 1.3) return;
  const n = fbm(x * 0.1, y * 0.2, 3);
  const su = Math.sqrt(Math.max(0, 1 - u * u));
  const far = CR.y - CR.ry * su;
  const near = CR.y + CR.ry * su;
  const ridge = 16 * Math.sqrt(su) + 2;
  const sand: RGB = [(200 + 40 * n), (154 + 32 * n), (100 + 22 * n)];
  let c: RGB | null = null;
  let a = 1;
  if (Math.abs(u) < 1 && y >= far - ridge && y < far) {
    // the far rim: a ridge of thrown sand standing up behind the bowl, its crest lit, its face to us lit on the left
    const t = (y - (far - ridge)) / ridge;
    c = lerp3(hex('#fff0c8'), sand, smooth(0, 0.3, t));
    c = lerp3(c, hex('#8a5a52'), smooth(0.4, 1, t) * (0.3 + 0.4 * sat(u + 0.3)));
    c = lerp3(c, hex('#5a3a30'), smooth(0.72, 0.78, fbm(x * 0.2 + 5, y * 0.4, 2)) * 0.5);
    a = smooth(0, 1.4, y - (far - ridge));
  } else if (Math.abs(u) < 1 && y >= far && y < near) {
    const wallH = CR.d * su;
    if (y < far + wallH) {
      // the far wall, facing us: lit where it turns to the sun (its left part faces right), shaded at the right
      const t = (y - far) / (wallH || 1);
      const facing = sat(0.55 - u * 0.8);
      const base: RGB = [168 + 40 * n, 120 + 30 * n, 86 + 22 * n];
      c = lerp3(lerp3(base, hex('#3a2840'), 0.6), hex('#f0b880'), facing * (1 - t * 0.55));
      const streak = smooth(0.75, 0.92, Math.abs(Math.sin(x * 0.35 + n * 4))) * 0.3;
      c = lerp3(c, hex('#ffd8a0'), streak * facing);
      c = lerp3(c, hex('#1c1424'), smooth(2.4, 0, y - far) * 0.9);
    } else {
      // the floor in the bowl's shadow, darkest under the near rim
      const t = (y - far - wallH) / Math.max(1, near - far - wallH);
      c = lerp3(hex('#7a5660'), hex('#2e2036'), 0.25 + 0.6 * t);
      c = lerp3(c, hex('#8a6a6a'), smooth(0.72, 0.78, fbm(x * 0.15, y * 0.3, 2)) * 0.35);
    }
  }
  if (Math.abs(u) < 1 && y >= near - ridge * 1.2 && y < near + 6) {
    // the near rim: a ridge towards us we look over; its face in its own shade, its crest lit
    const top = near - ridge * 1.2;
    const t = (y - top) / (ridge * 1.2 + 6);
    let r = lerp3(hex('#ffe4b0'), hex('#a8705a'), smooth(0, 0.25, t));
    r = lerp3(r, hex('#4a3040'), smooth(0.3, 1, t) * 0.7);
    r = lerp3(r, hex('#5a3a30'), smooth(0.72, 0.78, fbm(x * 0.2 + 9, y * 0.4, 2)) * 0.5);
    c = r;
    a = 1;
  }
  if (!c) {
    // the rim's ends and its outer skirt: heaped sand fading into the yard
    if (q < 1 || q > 1.3) return;
    const t = (q - 1) / 0.3;
    c = lerp3(lerp3(sand, hex('#fff0c8'), 0.3), sand, t);
    a = smooth(1, 0.4, t);
  }
  put(o, c, a);
}

/** Cracks radiating out across the yard from the rim: jagged dark lines, each with a sunlit lip. */
function cracks(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU + hash(i, 81) * 0.25;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    let x = CR.x + ca * CR.rx * 1.02;
    let y = CR.y + sa * CR.ry * 1.02;
    if (y > H || x < 0 || x > W) continue;
    const pts: [number, number][] = [[x, y]];
    const len = 46 + hash(i, 82) * 70;
    for (let k = 1; k <= 5; k++) {
      x += ca * (len / 5) + (hash(i, 83 + k) - 0.5) * 8;
      y += sa * (len / 5) * 0.3 + (hash(i, 90 + k) - 0.5) * 3;
      pts.push([x, y]);
    }
    for (const [col, w, dy] of [['#fff0c8', 1.8, 1.2], ['#2a1828', 2.6, 0]] as const) {
      ctx.strokeStyle = rgba(col, col === '#2a1828' ? 0.95 : 0.8);
      ctx.lineWidth = w;
      ctx.beginPath();
      pts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py + dy) : ctx.moveTo(px, py + dy)));
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The pillar of raked sand under the knight: untouched (its top still raked), cut sheer by the blow round it. */
function pillarPx(x: number, y: number, o: Float32Array): void {
  const dx = (x - KN.x) / PIL.rx;
  if (Math.abs(dx) > 1) return;
  const top = KN.y + 2 - PIL.ry * Math.sqrt(1 - dx * dx);
  const bot = CR.y + 18 + 6 * Math.sqrt(1 - dx * dx);
  if (y < top || y > bot) return;
  const onTop = y < KN.y + 2 + PIL.ry * Math.sqrt(1 - dx * dx);
  let c: RGB;
  if (onTop) {
    const fur = Math.sin(((y - KN.y) / PIL.ry) * 9 + fbm(x * 0.05, y * 0.2, 2) * 2) * 0.5 + 0.5;
    c = [(214 + 30 * fur) * 0.98, (172 + 22 * fur) * 0.98, (112 + 14 * fur) * 0.98];
  } else {
    // its side: lit on the right (the sun), shaded on the left, sand strata and a crumbling foot
    const lit = smooth(-0.6, 0.8, dx);
    const n = fbm(x * 0.14, y * 0.3, 3);
    c = lerp3(hex('#5a3a48'), hex('#f0b47a'), lit * (0.7 + 0.3 * n));
    c = lerp3(c, hex('#2a1a30'), smooth(bot - 14, bot, y) * 0.6);
    const band = smooth(0.85, 0.95, Math.abs(Math.sin(y * 0.5 + n * 2)));
    c = lerp3(c, hex('#3a2638'), band * 0.25);
    c = lerp3(c, hex('#fff0c8'), smooth(top + PIL.ry * 2 + 2, top + PIL.ry * 2 - 1, y) * smooth(0.2, 0.9, dx) * 0.6);
  }
  // its edge rimmed by the sun on the right
  put(o, c, smooth(-1, 0.5, Math.min(y - top, bot - y)) * smooth(1, 0.985, Math.abs(dx)));
}

/** Clods of sand still in the air over the crater, thrown up and out: dark lumps lit on their sunward (right) tops,
 *  with a little trail of grains. Placed once; the live draw lets one fall. */
const CLODS: [number, number, number][] = [
  [82, 150, 9],
  [146, 96, 7],
  [196, 186, 5.5],
  [446, 104, 8.5],
  [512, 168, 7],
  [394, 190, 5],
  [236, 46, 5],
  [352, 40, 6],
];
function clod(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.fillStyle = rgba('#c89a68', 0.45);
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(x + (x < KN.x ? 1 : -1) * i * r * 0.9, y + i * r * 0.7, r * (0.35 - i * 0.07), 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#6a4632';
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.quadraticCurveTo(x - r * 0.8, y - r, x, y - r * 0.9);
  ctx.quadraticCurveTo(x + r * 1.1, y - r * 0.7, x + r, y + r * 0.2);
  ctx.quadraticCurveTo(x + r * 0.3, y + r, x - r * 0.6, y + r * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.fillStyle = rgba('#ffd8a0', 0.9);
  ctx.beginPath();
  ctx.ellipse(x + r * 0.3, y - r * 0.5, r * 0.5, r * 0.25, 0.3, 0, TAU);
  ctx.fill();
}
function clods(ctx: Ctx): void {
  for (const [x, y, r] of CLODS) clod(ctx, x, y, r);
}

/** A pennant pole by the yard, bent flat away from the crater by the blast, its pennant streaming. */
function bentPole(ctx: Ctx): void {
  const x0 = 486;
  const y0 = 236;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + 4, y0 - 44);
    ctx.quadraticCurveTo(x0 + 10, y0 - 66, x0 + 52, y0 - 78);
    ctx.lineTo(x0 + 86, y0 - 86);
  };
  path();
  ctx.stroke();
  ctx.strokeStyle = '#e8dccc';
  ctx.lineWidth = 3.6;
  path();
  ctx.stroke();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = '#c22e34';
  path();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  L.contact(ctx, x0 - 2, y0 + 1, 10, 3, 0.8);
  pennant(ctx, x0 + 86, y0 - 90, 40, 14, '#c8242e', '#8a1824', 0.8, 0);
}

/** Boards of the snapped tilt rail flung across the crater's near rim and one still in the air: chevron-painted
 *  planks, splintered at their ends, lit on their sunward edges. */
function planks(ctx: Ctx): void {
  const plank = (x: number, y: number, len: number, ang: number, wd = 13) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    for (let k = 0; k < len; k += 13) {
      ctx.fillStyle = (k / 13) % 2 ? '#f2e8d8' : '#c22e34';
      ctx.beginPath();
      ctx.moveTo(k, wd / 2);
      ctx.lineTo(Math.min(len, k + 13), wd / 2);
      ctx.lineTo(Math.min(len, k + 20), -wd / 2);
      ctx.lineTo(k + 7, -wd / 2);
      ctx.closePath();
      ctx.fill();
    }
    const g = ctx.createLinearGradient(0, -wd / 2, 0, wd / 2);
    g.addColorStop(0, rgba('#fff4d8', 0.35));
    g.addColorStop(0.5, rgba('#000000', 0));
    g.addColorStop(1, rgba('#2a1a30', 0.45));
    ctx.fillStyle = g;
    ctx.fillRect(0, -wd / 2, len, wd);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -wd / 2);
    ctx.lineTo(len, -wd / 2);
    for (let i = 0; i <= 5; i++) ctx.lineTo(len + (i % 2 ? 7 : 1), -wd / 2 + (i * wd) / 5);
    ctx.lineTo(0, wd / 2);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  };
  L.contact(ctx, 112, 286, 50, 4, 0.8);
  plank(70, 284, 86, -0.12);
  L.contact(ctx, 470, 290, 34, 3, 0.7);
  plank(436, 296, 64, -0.32, 11);
  plank(64, 70, 50, 0.6, 10);
}

/** The fading shield bubble: one clean gold ring round the knight (the stomp shield, spent), a thin dome. */
function bubble(ctx: Ctx): void {
  const [cx, cy] = kn(PZ.x, (HELM.top + GROUND) / 2 + 14);
  const rx = 140;
  const ry = 112;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineWidth = 7;
  ctx.strokeStyle = rgba('#ffa020', 0.45);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, Math.PI * 0.94, Math.PI * 2.06);
  ctx.stroke();
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = '#ffd860';
  ctx.stroke();
  const fill = ctx.createRadialGradient(cx, cy, rx * 0.5, cx, cy, rx);
  fill.addColorStop(0, rgba('#ffc040', 0));
  fill.addColorStop(1, rgba('#ffb030', 0.3));
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, TAU);
  ctx.fill();
  // ripples where the stomp struck it, over the helm
  for (const [k, al] of [[1, 0.8], [2, 0.5]] as const) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = rgba('#fff4c0', al);
    ctx.beginPath();
    ctx.ellipse(cx, cy - ry, 18 + k * 16, 5 + k * 4, 0, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

/** Where the stomp's sparks fly from: the helm's crown and both pauldrons; [x, y, size]. The helm's (bigger than BIG_BURST) throws every streak, the pauldrons a third each. */
const BURSTS: [number, number, number][] = [
  [...kn(HELM.x, HELM.top + 2), 1.35],
  [...kn(PAUL[0].x - 8, PAUL[0].y - 10), 0.85],
  [...kn(PAUL[1].x + 8, PAUL[1].y - 10), 0.95],
];
/** The sparks' streaks: each one's way out (a fan thrown up and out from its burst) and length, worked out once. */
const SPARKS: [number, number, number, number][] = Array.from({ length: 34 }, (_, i) => {
  const a = -Math.PI / 2 + (hash(i, 11) - 0.5) * 3.0;
  return [Math.cos(a), Math.sin(a), 20 + hash(i, 12) * 52, 0.9 + hash(i, 13) * 0.9];
});

/** A burst this big or bigger throws every streak. */
const BIG_BURST = 1.2;
/** How far along their flight the still shows the streaks (0 leaving the armour, 1 at full length). */
const T = 0.5;

/** The sparks still skittering off the armour, brightest at the helm's crown where the blow came down. */
function sparks(ctx: Ctx): void {
  BURSTS.forEach(([hx, hy, s], b) => {
    glowAt(ctx, hx, hy, 46 * s, '#ffb030', 0.7);
    glowAt(ctx, hx, hy, 20 * s, '#fffbe8', 1);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter';
    SPARKS.forEach(([cx, cy, sp, w], i) => {
      if (i % 3 !== b && s < BIG_BURST) return;
      const reach = sp * s;
      const d0 = reach * Math.max(0, T - 0.3);
      const d1 = reach * T;
      const x0 = hx + cx * d0;
      const y0 = hy + cy * d0 + 40 * (T - 0.3) ** 2;
      const x1 = hx + cx * d1;
      const y1 = hy + cy * d1 + 40 * T * T;
      ctx.strokeStyle = rgba('#ff9a20', 0.75);
      ctx.lineWidth = w * 2.6;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.strokeStyle = '#fffbe8';
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo((x0 + x1) / 2, (y0 + y1) / 2);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    });
    ctx.restore();
    twinkle(ctx, hx, hy, 30 * s, 1, 0.3 + b);
  });
}

/** The sun's glint in the polish: a star on the breastplate's upper right and on the helm. */
function glints(ctx: Ctx): void {
  const [gx, gy] = kn(CU.x + 26, CU.y - 22);
  glowAt(ctx, gx, gy, 14, '#fff6d8', 0.7);
  twinkle(ctx, gx, gy, 13, 1, 0.2);
}

function knight(ctx: Ctx): void {
  // its contact on the pillar's top, and its short shadow to the left (the sun low on the right)
  ctx.save();
  ctx.fillStyle = rgba('#3a2a52', 0.4);
  ctx.beginPath();
  ctx.ellipse(KN.x - 34, KN.y + 2, 62, 7, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  L.contact(ctx, KN.x - 4, KN.y + 1, 44, 5, 1);
  ctx.save();
  ctx.translate(KN.x, KN.y);
  ctx.scale(KN.s, KN.s);
  ctx.translate(-PZ.x, -GROUND);
  pixels(ctx, { x: PZ.x - PZ.r - 30, y: HELM.top - 4, w: (PZ.r + 30) * 2, h: GROUND - HELM.top + 8 }, knightPx);
  seams(ctx);
  plume(ctx);
  // the low sun's hard warm rim down the right edges: the crust, the pauldron, the helm
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#ffb850', 0.75);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(PZ.x, PZ.y, PZ.r - 2, -0.9, 0.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(PAUL[1].x, PAUL[1].y, PAUL[1].rx - 1.5, PAUL[1].ry - 1.5, PAUL[1].rot, -1.3, 0.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(HELM.x + HELM.hw - 1.5, HELM.top + 12);
  ctx.lineTo(HELM.x + HELM.hw - 1.5, HELM.bot - 4);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function world(ctx: Ctx): void {
  sky(ctx);
  far(ctx);
  ctx.fillStyle = rgba('#c8c4d8', 0.18);
  ctx.fillRect(0, 60, W, 100);
  sand(ctx);
  pixels(ctx, { x: 0, y: CR.y - CR.ry - 22, w: W, h: H - (CR.y - CR.ry - 22) }, craterPx);
  cracks(ctx);
  // dust hanging over the far rim, lit by the sun
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 9; i++) {
    const x = 40 + i * 60 + hash(i, 71) * 20;
    glowAt(ctx, x, CR.y - CR.ry - 6 + hash(i, 72) * 8, 30 + hash(i, 73) * 20, '#e8c8a0', 0.22);
  }
  ctx.restore();
  // the pillar's and the knight's long shadow thrown left across the crater's floor (the sun low on the right)
  ctx.fillStyle = rgba('#1a1028', 0.45);
  ctx.beginPath();
  ctx.ellipse(KN.x - 120, CR.y + 20, 110, 9, -0.02, 0, TAU);
  ctx.fill();
  pixels(ctx, { x: KN.x - PIL.rx - 2, y: KN.y - PIL.ry - 4, w: PIL.rx * 2 + 4, h: CR.y + 40 - KN.y + PIL.ry }, pillarPx);
  // the pillar's foot: a dark gap and loose sand where it meets the floor
  L.contact(ctx, KN.x, CR.y + 22, PIL.rx * 0.95, 4, 1);
  // the sun catching the rim's crest on the right, where it faces the light
  ctx.save();
  ctx.lineCap = 'round';
  for (const [w, al] of [[5, 0.25], [2, 0.7]] as const) {
    ctx.lineWidth = w;
    ctx.strokeStyle = rgba('#fff0c8', al);
    ctx.beginPath();
    ctx.ellipse(CR.x, CR.y, CR.rx * 1.01, CR.ry * 1.01, 0, -Math.PI * 0.42, -Math.PI * 0.06);
    ctx.stroke();
  }
  ctx.restore();
  L.surround(ctx, 0.9);
  bentPole(ctx);
  planks(ctx);
  knight(ctx);
  glints(ctx);
  clods(ctx);
}

const SPARK_BOX = { x: 150, y: 0, w: 276, h: 184 };

export const CRUSTARMOUR_CARD: CardSceneSpec = {
  id: 'crustarmour',
  frame: 'window',
  motion: 'idle',
  focus: { x: 286, y: 166, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'bubble', box: { x: 136, y: 10, w: 300, h: 184 }, draw: (ctx) => bubble(ctx) },
    { id: 'sparks', motion: 'sprite', box: SPARK_BOX, draw: (ctx) => sparks(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.3, cool: 0.32, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.7, 0.42),
};

// ——— live: the dust settling (the ambient) ———

/** The knight on the card (its pizza, its helm and plume): the dust is never drawn over it. How clear of it a point is
 *  (0 on it … 1 clear of it by `m`). */
function clearOfKnight(x: number, y: number, m = 6): number {
  const [cx, cy] = kn(PZ.x, PZ.y);
  const r = PZ.r * KN.s;
  const body = Math.hypot(x - cx, y - cy) - r;
  const [hx, ht] = kn(HELM.x, HELM.top - 4);
  const [, hb] = kn(HELM.x, HELM.bot);
  const helm = Math.max(Math.abs(x - hx) - HELM.hw * KN.s - 2, ht - y, y - hb);
  // the plume: streaming up and left off the helm's crown
  const plume = Math.max(hx - 62 - x, x - hx - 6, ht - 22 - y, y - ht - 14);
  // the pillar under it
  const pillar = Math.max(Math.abs(x - KN.x) - PIL.rx, KN.y - y);
  return smooth(0, m, Math.min(body, helm, plume, pillar));
}

/** The bent pennant pole at the right (its line, as bentPole draws it): how clear of it a point is (0 on it … 1 clear
 *  of it by 8). */
function clearOfPole(x: number, y: number): number {
  const pts: [number, number][] = [[486, 238], [490, 192], [496, 170], [538, 158], [572, 150]];
  let d = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    d = Math.min(d, Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t));
  }
  return smooth(4, 10, d);
}

/** The ambient (all loop, under the beat): the stomp's dust settling through the low sun, sinking and carried left on
 *  the wind the pennants fly in (bright where the sun catches it, dim over the crater's shade; never over the knight);
 *  sparks still skittering off the helm's crown and the pauldrons, little streaks flicked out on arcs and dying; and a
 *  shimmer running round the spent shield's rim, as its gold fades and gathers. A function of the loop's phase p only
 *  (whole cycles), so the loop is seamless. */
function crustArmourAmbient(k: CardLive): RareAmbient {
  const NM = k.calm ? 24 : 74;
  const motes = Array.from({ length: NM }, (_, i) => ({
    x: hash(i, 201) * (W + 60),
    f0: hash(i, 202),
    c: 1 + Math.floor(hash(i, 203) * 2),
    sway: 1 + Math.floor(hash(i, 204) * 2),
    amp: 3 + hash(i, 205) * 6,
    glint: 2 + Math.floor(hash(i, 206) * 3),
    ph: hash(i, 207) * TAU,
    r: 1.3 + hash(i, 208) * 1.6,
  }));
  const NS = k.calm ? 6 : 16;
  const sk = Array.from({ length: NS }, (_, i) => {
    const a = -Math.PI / 2 + (hash(i, 211) - 0.5) * 2.8;
    return { b: i % 3, cx: Math.cos(a), cy: Math.sin(a), sp: 44 + hash(i, 212) * 52, f0: (i + hash(i, 213) * 0.7) / NS, c: 2 + Math.floor(hash(i, 214) * 2), w: 0.8 + hash(i, 215) * 0.6 };
  });
  const [bx, by] = kn(PZ.x, (HELM.top + GROUND) / 2 + 14);
  return {
    draw(ctx, p) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // the dust
      for (const m of motes) {
        const f = (m.f0 + m.c * p) % 1;
        const y = 16 + f * 214;
        const x = ((m.x - f * 60 + Math.sin(TAU * m.sway * p + m.ph) * m.amp) % (W + 60) + W + 60) % (W + 60) - 30;
        // (the sun low on the right: brighter there, dimmer down in the crater)
        const sun = (0.45 + 0.55 * smooth(60, 520, x)) * (1 - 0.5 * smooth(200, 240, y));
        const a = Math.min(1, 1.2 * sun) * clearOfKnight(x, y) * clearOfPole(x, y) * Math.sin(Math.PI * f) * (0.65 + 0.35 * Math.sin(TAU * m.glint * p + m.ph) ** 2);
        if (a < 0.02) continue;
        ctx.fillStyle = rgba('#ffe6bc', a);
        ctx.beginPath();
        ctx.arc(x, y, m.r, 0, TAU);
        ctx.fill();
      }
      // the shield's rim: a shimmer running round it each way
      ctx.lineCap = 'round';
      for (const [n, o] of [[1, 0], [-1, 0.5]] as const) {
        const c = ((n * p + o) % 1 + 1) % 1;
        const ang = Math.PI * (0.94 + 1.12 * c);
        const fade = Math.sin(Math.PI * c) ** 0.7;
        ctx.strokeStyle = rgba('#fff0b0', 0.75 * fade);
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.ellipse(bx, by, 140, 112, 0, ang - 0.16, ang + 0.16);
        ctx.stroke();
        glowFast(ctx, bx + Math.cos(ang) * 140, by + Math.sin(ang) * 112, 22, '#ffd060', 0.4 * fade);
      }
      // the sparks skittering off the armour
      for (const q of sk) {
        const [hx, hy, s] = BURSTS[q.b];
        const f = (q.f0 + q.c * p) % 1;
        const a = Math.min(1, f / 0.06) * (1 - f) ** 1.6;
        if (a < 0.02) continue;
        const at = (t: number): [number, number] => [hx + q.cx * q.sp * s * t, hy + q.cy * q.sp * s * t + 50 * t * t];
        const [x1, y1] = at(f);
        const [x0, y0] = at(Math.max(0, f - 0.16));
        ctx.strokeStyle = rgba('#ff9a20', 0.7 * a);
        ctx.lineWidth = q.w * 2.4;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
        ctx.strokeStyle = rgba('#fffbe8', a);
        ctx.lineWidth = q.w;
        ctx.beginPath();
        ctx.moveTo((x0 + x1) / 2, (y0 + y1) / 2);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      ctx.restore();
    },
  };
}

registerCardScene(
  CRUSTARMOUR_CARD,
  rareLive({
    loop: 5,
    at: 1.2,
    dur: 2,
    sprites: { sparks: 1 },
    setup(k) {
      const sp = k.sprite('sparks');
      return {
        beat(u) {
          // the sparks die down, then skitter up again off the helm
          sp.alpha = u < 0.3 ? 1 - smooth(0, 0.25, u) * 0.75 : 0.25 + 0.75 * smooth(0.3, 0.42, u);
        },
        draw(ctx, u) {
          // a flash at the crown as the sparks flare again
          const f = flash(u - 0.3, 0.3);
          const [hx, hy] = BURSTS[0];
          if (f > 0) {
            glowFast(ctx, hx, hy, 70, '#ffc050', 0.5 * f);
            glowFast(ctx, hx, hy, 22, '#fffbe8', 0.8 * f);
          }
          // a late clod dropping back into the crater's shade, fading in high up and out as it lands
          const t = smooth(0.1, 0.9, u);
          if (t > 0 && t < 1) {
            ctx.save();
            ctx.globalAlpha = sat(t / 0.15) * sat((1 - t) / 0.15);
            clod(ctx, 178 + 24 * t, 60 + 160 * t * t, 4.5);
            ctx.restore();
          }
        },
      };
    },
    ambient: crustArmourAmbient,
  }),
);
