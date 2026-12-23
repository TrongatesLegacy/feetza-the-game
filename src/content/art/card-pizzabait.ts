// Pizza Bait's card (Rare: a still and one idle beat; the feet budget re-gate's PB2, the trout; painted in Rare batch
// 30, 2026-12-17). The card hurts feet near pizzas and makes a stomp take an extra slice, so: a little boat on a misty
// lake at dawn has a pizza on its line, and a foot leaps out of the water like a trout to bite it. The foot is the fish:
// Patty (a roster foot, litFoot), front-on, her toes spread on the pizza's crust biting it, no leg at all (her
// ankle ends in the water she dragged out of the lake, her leg fading out inside it), a spray arcing back down to the ring on the lake.
//
// Lit with the kit's lighting pass (keyLight): the one light is the low sun just over the far hills at the right,
// behind the leap; the splash and the spray are backlit gold, the mist warm round the sun and lilac away from it.
// Behind the foot the near headland is in shadow (the dark the foot reads against); the foot's near side is lit by the
// splash under her and the sky's fill, with the kit's hard terminator down her far side and the sun's gold rim on her
// right edge.
//
// Far to near: the sky and the sun, the far hills, the headland, the lake and its glitter, the mist, the boat and its
// rod (still); the splash ring and the spray arc (still); the pizza (a sprite that jerks on its line); Patty (a sprite
// that leaps up into the bite). Live (top): rings spreading on the lake, drops flung off the leap, the bite's flash.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot, terminatorOn } from '../../art/scene/litFoot';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, type RareAmbient, flash, rareLive, rise, spring } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, type CardSprite, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#141022';

type RGB = [number, number, number];
type Pt = [number, number];

const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mixc = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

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
      d[q + 3] = Math.min(1, out[3]) * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

// ——— the layout ———

/** The far shore's line (the lake's horizon) and the sun just over the far hills at the right. */
const HORIZON = 152;
const SUN = { x: 452, y: 136, r: 12 };
/** The one light: the low sun, gold. */
const L = keyLight({ x: SUN.x, y: SUN.y, col: '#ffb45a', reach: 300, dark: '#141838', fill: '#5a62a0', hot: '#fff6dc', rimCol: '#ffd88a' });

/** Patty: her sole's contact (the toe tips, as drawLitFoot takes it), her width, her lean (her toes swung down at the
 *  pizza on her left, her ankle up and back along the leap). */
const FOOT = { id: 'patty', x: 286, y: 212, w: 100, tilt: 0.5 };
/** How far above her sole her ankle's cut is (card units) and her foot's height: the water wraps it. */
const FOOT_H = (282 * FOOT.w) / 220;
/** A point in Patty's own frame (x across, y up from the sole) on the card. */
const footPt = (x: number, y: number): Pt => {
  const c = Math.cos(FOOT.tilt);
  const s = Math.sin(FOOT.tilt);
  return [FOOT.x + x * c + y * s, FOOT.y + x * s - y * c];
};
/** Her ankle's cut: the water wrapped round it. */
const ANKLE = footPt(0, FOOT_H - 4);
/** The ring on the lake she leapt out of, and the spray arcing from it up to her ankle. */
const RING = { x: 424, y: 238, rx: 50, ry: 10 };
const ARC: [Pt, Pt, Pt, Pt] = [
  [RING.x - 6, RING.y - 4],
  [RING.x + 52, RING.y - 120],
  [ANKLE[0] + Math.sin(FOOT.tilt) * 50 + 70, ANKLE[1] - Math.cos(FOOT.tilt) * 50],
  // past the cut, down over her ankle: the sheet fades out on her skin there
  [ANKLE[0] - Math.sin(FOOT.tilt) * 14, ANKLE[1] + Math.cos(FOOT.tilt) * 14],
];
/** The pizza on the line: its middle, its radius and its squash (seen a little from the side), turned. */
const PIZZA = { x: 272, y: 246, r: 48, ry: 0.5, rot: -0.12 };
/** Where round the pizza's rim the toes bite it (its own angle). */
const BITE_A = -1.0;
/** The rod's tip (the boat's rod, from the left), and the hook in the pizza's crust. */
const ROD_TIP: Pt = [214, 44];
const HOOK: Pt = [PIZZA.x + 6, PIZZA.y - 18];
/** The boat at the left on the water. */
const BOAT = { x: 86, y: 246, w: 150, h: 26 };

// ——— the sky, the hills, the lake ———

/** The far hills' skyline (the farther range, misty) and the headland's (near, in shadow, left of the sun). */
const farRidge = (x: number): number => HORIZON - 10 - 16 * fbm(x * 0.012, 3, 3) - 10 * Math.exp(-(((x - 120) / 90) ** 2));
const headland = (x: number): number => {
  // a dark wooded dome rising behind the leap, falling to the water at the left and steeply near the sun at the right
  const d = (x - 316) / (x < 316 ? 190 : 108);
  if (Math.abs(d) >= 1) return 999;
  const top = 46 + (HORIZON - 46) * (1 - Math.sqrt(1 - d * d)) ** 0.9;
  return Math.min(HORIZON, top + 6 * (fbm(x * 0.05, 9, 3) - 0.5));
};

function skyCol(x: number, y: number): RGB {
  const t = y / HORIZON;
  // dawn: deep blue overhead, through violet and rose, to pale gold at the hills
  let c: RGB = mixc([34, 42, 96], [120, 92, 150], smooth(0.05, 0.6, t));
  c = mixc(c, [236, 160, 128], smooth(0.5, 0.92, t));
  c = mixc(c, [255, 214, 150], smooth(0.8, 1.0, t) * 0.8);
  // the sun's glow
  const d = Math.hypot(x - SUN.x, (y - SUN.y) * 1.6);
  c = mixc(c, [255, 236, 190], Math.exp(-d / 70) * 0.85);
  c = mixc(c, [255, 200, 140], Math.exp(-d / 180) * 0.35);
  // thin cloud streaks lit underneath
  const st = smooth(0.55, 0.75, fbm(x * 0.006, y * 0.06, 4)) * smooth(30, 70, y) * (1 - smooth(110, 140, y));
  c = mixc(c, [255, 190, 160], st * 0.35 * (0.4 + 0.6 * Math.exp(-d / 220)));
  return c;
}

function backdrop(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, (x, y, o) => {
    let c: RGB;
    const hl = headland(x);
    const fr = farRidge(x);
    if (y < HORIZON) {
      c = skyCol(x, y);
      // the far range: misty lilac, paler nearer the sun
      if (y > fr) {
        const near = Math.exp(-Math.hypot(x - SUN.x, y - SUN.y) / 140);
        c = mixc([118, 104, 156], [236, 186, 160], near * 0.9);
        c = mixc(c, skyCol(x, HORIZON - 2), 0.45 * (1 - (y - fr) / 30));
        // the sun's gold on its crest
        if (y - fr < 1.6) c = mixc(c, [255, 226, 170], 0.6 * near + 0.1);
      }
      // the headland: dark blue-violet in its own shadow, a gold rim on its crest towards the sun, pines on it
      const pine = pines(x);
      const top = Math.min(hl, pine);
      if (y > top) {
        const depth = sat((y - top) / 60);
        c = mixc([34, 30, 64], [22, 22, 48], depth);
        c = mixc(c, [52, 46, 90], fbm(x * 0.04, y * 0.05, 3) * 0.35);
        const toSun = smooth(250, 430, x);
        if (y - top < 1.8) c = mixc(c, [255, 200, 130], 0.85 * toSun + 0.1);
        // mist pooled along its foot
        c = mixc(c, [150, 124, 170], smooth(HORIZON - 22, HORIZON, y) * 0.5);
      }
    } else {
      c = lake(x, y);
    }
    o[0] = c[0];
    o[1] = c[1];
    o[2] = c[2];
    o[3] = 1;
  });
}

/** Pines along the headland's crest: their tops (a jagged line, each tree a narrow cone). */
function pines(x: number): number {
  let top = 999;
  for (let i = -1; i <= 1; i++) {
    const k = Math.floor(x / 9) + i;
    const cx = k * 9 + hash(k, 3) * 6;
    if (headland(cx) > HORIZON - 4 || hash(k, 4) > 0.8) continue;
    const h = 12 + hash(k, 5) * 16;
    const base = headland(cx) + 2;
    const w = 4 + h * 0.18;
    const d = Math.abs(x - cx);
    if (d < w) top = Math.min(top, base - h + (d / w) * h);
  }
  return top;
}

/** The lake: the sky mirrored, darker and bluer nearer; the headland's reflection; the sun's glitter path; ripples. */
function lake(x: number, y: number): RGB {
  const t = (y - HORIZON) / (H - HORIZON);
  // the ripples: compressed noise, finer near the horizon
  const rip = fbm(x * 0.03 / (0.2 + t), y * 0.7 / (0.25 + t), 3);
  const my = HORIZON - (y - HORIZON) * (0.9 + 0.2 * (rip - 0.5));
  let c = skyCol(x + (rip - 0.5) * 10, Math.max(0, my));
  // the headland's dark mirrored
  if (my > Math.min(headland(x), pines(x))) c = mixc(c, [40, 38, 76], 0.85);
  // the far range's reflection
  else if (my > farRidge(x)) c = mixc(c, [120, 104, 150], 0.5);
  c = mixc(c, [26, 34, 74], smooth(0.1, 1, t) * 0.55);
  // the glitter path under the sun, broken into dashes by the ripples
  const gx = Math.abs(x - SUN.x) / (18 + t * 70);
  const gl = Math.exp(-gx * gx) * smooth(0.55, 0.8, rip + 0.25 * vnoise(x * 0.2, y * 1.5));
  c = mixc(c, [255, 230, 170], gl * 0.9);
  // the ripple crests catching the sky
  c = mixc(c, [200, 180, 220], smooth(0.62, 0.75, rip) * 0.15);
  return c;
}

/** Bands of mist on the water and across the hills' feet: warm round the sun, lilac away. */
function mist(ctx: Ctx): void {
  softly(ctx, { x: 0, y: 80, w: W, h: 220 }, (g) => {
    for (let i = 0; i < 9; i++) {
      const y = HORIZON - 4 + i * 14 + hash(i, 1) * 8;
      const x = hash(i, 2) * W;
      const rx = 140 + hash(i, 3) * 160;
      const near = Math.exp(-Math.abs(x - SUN.x) / 200);
      const gr = g.createRadialGradient(x, y, 0, x, y, rx);
      const col = near > 0.4 ? '#ffd8b8' : '#c8b4e0';
      gr.addColorStop(0, rgba(col, 0.32 - i * 0.02));
      gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr;
      g.save();
      g.translate(x, y);
      g.scale(1, 0.12);
      g.translate(-x, -y);
      g.beginPath();
      g.arc(x, y, rx, 0, TAU);
      g.fill();
      g.restore();
    }
  });
}

/** The sun: its disc just over the far hills, the haze round it. */
function sun(ctx: Ctx): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, farRidge(SUN.x) + 0.5);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, SUN.x, SUN.y, 60, '#ffc070', 0.5);
  ctx.fillStyle = '#fff6dc';
  ctx.beginPath();
  ctx.arc(SUN.x, SUN.y, SUN.r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ——— the boat and its rod ———

function boat(ctx: Ctx): void {
  const { x, y, w, h } = BOAT;
  ctx.save();
  // its reflection, broken
  ctx.fillStyle = rgba('#141634', 0.5);
  for (let i = 0; i < 6; i++) ctx.fillRect(x - w / 2 + 8 + hash(i, 1) * 10, y + 4 + i * 3, w - 20 - hash(i, 2) * 30, 1.5);
  // the hull: a little rowboat seen from the side, its bow up at the right
  const p = new Path2D();
  p.moveTo(x - w / 2, y - h * 0.55);
  p.quadraticCurveTo(x - w * 0.1, y - h * 0.4, x + w / 2, y - h);
  p.quadraticCurveTo(x + w * 0.42, y - h * 0.1, x + w * 0.22, y + 2);
  p.lineTo(x - w * 0.38, y + 2);
  p.quadraticCurveTo(x - w * 0.48, y - h * 0.1, x - w / 2, y - h * 0.55);
  const g = ctx.createLinearGradient(x, y - h, x, y);
  g.addColorStop(0, '#3a3058');
  g.addColorStop(1, '#1a1834');
  ctx.fillStyle = g;
  ctx.fill(p);
  // the planks' lines and the gunwale lit by the sun on its far edge
  ctx.strokeStyle = rgba('#0c0a1c', 0.6);
  ctx.lineWidth = 1;
  for (const k of [0.35, 0.65]) {
    ctx.beginPath();
    ctx.moveTo(x - w * 0.46, y - h * 0.55 + h * 0.55 * k);
    ctx.quadraticCurveTo(x, y - h * 0.35 + h * 0.4 * k, x + w * 0.44, y - h * 0.9 + h * 0.8 * k);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffd494';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - h * 0.55);
  ctx.quadraticCurveTo(x - w * 0.1, y - h * 0.4, x + w / 2, y - h);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke(p);
  // an oar shipped along it and a tackle box, dark
  ctx.strokeStyle = '#2a2440';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.42, y - h * 0.75);
  ctx.lineTo(x + w * 0.2, y - h * 0.9);
  ctx.stroke();
  ctx.fillStyle = '#4a2a34';
  ctx.fillRect(x - 14, y - h * 0.75 - 9, 22, 10);
  ctx.strokeStyle = rgba('#ffc078', 0.8);
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 14, y - h * 0.75 - 9, 22, 10);
  ctx.restore();
}

/** The rod: from its holder in the boat up to its tip, bent by the catch; the line down from the tip to the hook,
 *  catching the sun. */
function rod(ctx: Ctx): void {
  const base: Pt = [BOAT.x + 24, BOAT.y - BOAT.h * 0.7];
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(base[0], base[1]);
    ctx.quadraticCurveTo(base[0] + 30, ROD_TIP[1] + 40, ROD_TIP[0], ROD_TIP[1]);
  };
  path();
  ctx.stroke();
  ctx.strokeStyle = '#7a4a2a';
  ctx.lineWidth = 2.4;
  path();
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffd090', 0.8);
  ctx.lineWidth = 0.8;
  path();
  ctx.stroke();
  // the reel
  ctx.fillStyle = '#c0c4d8';
  ctx.beginPath();
  ctx.arc(base[0] + 8, base[1] - 22, 4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
  // the line, taut, a gold thread
  ctx.strokeStyle = rgba('#fff0c8', 0.9);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ROD_TIP[0], ROD_TIP[1]);
  ctx.quadraticCurveTo(ROD_TIP[0] + 30, ROD_TIP[1] + 60, HOOK[0], HOOK[1]);
  ctx.stroke();
  ctx.restore();
}

// ——— the splash ———

/** A point on the spray's arc at t (0 the ring … 1 the ankle). */
function arcAt(t: number): Pt {
  const [a, b, c, d] = ARC;
  const u = 1 - t;
  return [
    u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
    u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
  ];
}

/** A crisp water drop: a bead with an ink edge, a pale body, the sun's gold rim on its right and a glint. */
function drop(ctx: Ctx, x: number, y: number, r: number, stretch = 1, ang = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(1, stretch);
  ctx.fillStyle = rgba('#d4e2ff', 0.6);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#24203c', 0.7);
  ctx.lineWidth = Math.max(0.6, r * 0.2);
  ctx.stroke();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = Math.max(0.8, r * 0.35);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, -1.2, 1.2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.3, -r * 0.3, r * 0.28, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The ring on the lake where she broke the surface: a crown of water round a churned hole, backlit gold, its ripples
 *  spreading; the spray arcing from it up to her ankle, thinning to a string of drops. */
function splash(ctx: Ctx): void {
  const { x, y, rx, ry } = RING;
  ctx.save();
  // the ripples spreading round it
  for (let i = 0; i < 4; i++) {
    const k = 1.3 + i * 0.45;
    ctx.strokeStyle = rgba('#ffe0a8', 0.55 - i * 0.11);
    ctx.lineWidth = 1.6 - i * 0.25;
    ctx.beginPath();
    ctx.ellipse(x, y + 2, rx * k, ry * k, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba('#20204a', 0.4 - i * 0.08);
    ctx.beginPath();
    ctx.ellipse(x, y + 3.5, rx * k, ry * k, 0, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  // the churned hole, dark with a lit rim
  ctx.fillStyle = '#20224a';
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 0.8, ry * 0.8, 0, 0, TAU);
  ctx.fill();
  // its glow: backlit by the sun
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x, y - 18, 80, '#ffb050', 0.4, 0.6);
  ctx.globalCompositeOperation = 'source-over';
  // the crown: a wall of water thrown up round the hole, flaring out, its rim breaking into points and beads; the back
  // half first, then the front half over the hole
  crownWall(ctx, Math.PI, TAU);
  crownWall(ctx, 0, Math.PI);
  ctx.restore();
}

/** The crown's height round the ring at angle a (its rim: points where it breaks into beads). */
const crownH = (a: number): number => 16 + 14 * Math.abs(Math.sin(a * 3.5 + 0.6)) ** 2 + 6 * hash(Math.floor(a * 7), 3);

/** Half the crown's wall, from angle a0 to a1 round the ring: a flaring sheet, see-through blue low down and backlit
 *  gold-white up to a foam rim, beads on its points. */
function crownWall(ctx: Ctx, a0: number, a1: number): void {
  const { x, y, rx, ry } = RING;
  const N = 48;
  const base: Pt[] = [];
  const rim: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const a = a0 + ((a1 - a0) * i) / N;
    const flare = 1.25;
    base.push([x + Math.cos(a) * rx * 0.8, y + Math.sin(a) * ry * 0.8]);
    rim.push([x + Math.cos(a) * rx * 0.8 * flare, y + Math.sin(a) * ry * 0.8 * flare - crownH(a)]);
  }
  const p = new Path2D();
  p.moveTo(base[0][0], base[0][1]);
  for (const q of base) p.lineTo(q[0], q[1]);
  for (let i = N; i >= 0; i--) p.lineTo(rim[i][0], rim[i][1]);
  p.closePath();
  const g = ctx.createLinearGradient(0, y + ry, 0, y - 34);
  g.addColorStop(0, rgba('#8ca4e0', 0.35));
  g.addColorStop(0.5, rgba('#e8e6f8', 0.6));
  g.addColorStop(1, rgba('#ffe4a8', 0.92));
  ctx.fillStyle = g;
  ctx.fill(p);
  // the sun through it: gold towards its right
  const sg = ctx.createLinearGradient(x - rx, 0, x + rx * 1.3, 0);
  sg.addColorStop(0, rgba('#ffd080', 0));
  sg.addColorStop(1, rgba('#ffd080', 0.45));
  ctx.fillStyle = sg;
  ctx.fill(p);
  // the foam rim and a fine ink line along it
  ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba('#2a2448', 0.55);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (const [i, q] of rim.entries()) {
    if (i) ctx.lineTo(q[0], q[1]);
    else ctx.moveTo(q[0], q[1]);
  }
  ctx.stroke();
  ctx.strokeStyle = '#fff8ea';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // streaks up the sheet
  ctx.strokeStyle = rgba('#ffffff', 0.4);
  ctx.lineWidth = 1;
  for (let i = 3; i < N; i += 6) {
    ctx.beginPath();
    ctx.moveTo(base[i][0], base[i][1] - 2);
    ctx.lineTo(base[i][0] + (rim[i][0] - base[i][0]) * 0.8, base[i][1] + (rim[i][1] - base[i][1]) * 0.8);
    ctx.stroke();
  }
  // beads flung off its points
  for (let i = 2; i < N; i += 5) {
    const a = a0 + ((a1 - a0) * i) / N;
    if (Math.abs(Math.sin(a * 3.5 + 0.6)) < 0.8) continue;
    const [px, py] = rim[i];
    drop(ctx, px + Math.cos(a) * 5, py - 7 - hash(i, 17) * 6, 1.8 + hash(i, 18) * 1.4);
  }
}

/** The spray: a stream of water along the arc from the ring to her ankle, broken into dashes, thick at the ankle,
 *  breaking into drops back down to the ring; backlit gold along its sun side. */
function spray(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  // the stream broken into dashes of water, thick near her ankle, thinning back to the ring
  for (let i = 0; i < 34; i++) {
    const t0 = 0.3 + (i / 34) * 0.62;
    const t1 = t0 + 0.012 + 0.008 * hash(i, 25);
    const [x0, y0] = arcAt(t0);
    const [x1, y1] = arcAt(t1);
    const o = (hash(i, 26) - 0.5) * 6 * t0;
    const w = 1.4 + 4 * smooth(0.4, 0.95, t0);
    ctx.strokeStyle = rgba('#24203c', 0.45);
    ctx.lineWidth = w + 1.4;
    ctx.beginPath();
    ctx.moveTo(x0 + o, y0 + o);
    ctx.lineTo(x1 + o, y1 + o);
    ctx.stroke();
    ctx.strokeStyle = hash(i, 27) > 0.5 ? rgba('#ffe2a8', 0.85) : rgba('#e6ecff', 0.75);
    ctx.lineWidth = w;
    ctx.stroke();
  }
  ctx.restore();
}

/** The drops breaking off the spray back down to the ring, as the still holds them (a still-only sprite: live they
 *  fall: pizzaBaitAmbient). */
function sprayDrops(ctx: Ctx): void {
  ctx.save();
  // the drops breaking off it, back down to the ring
  for (let i = 0; i < 26; i++) {
    const t = hash(i, 21) * 0.62;
    const [x, y] = arcAt(t);
    const off = (hash(i, 22) - 0.5) * 26;
    drop(ctx, x + off, y + (hash(i, 23) - 0.5) * 14, 1.6 + hash(i, 24) * 2.6 * (1 - t * 0.6), 1.2, 0.4);
  }
  ctx.restore();
}
/** Their sprite's box: round the arc's low part, with the drops' scatter. */
const DROPS_BOX = (() => {
  let x0 = W;
  let y0 = H;
  let x1 = 0;
  let y1 = 0;
  for (let i = 0; i <= 40; i++) {
    const [x, y] = arcAt((i / 40) * 0.62);
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x: Math.floor(x0 - 22), y: Math.floor(y0 - 16), w: Math.ceil(x1 - x0 + 44), h: Math.ceil(y1 - y0 + 32) };
})();

// ——— the pizza ———

const PIZZA_BOX = { x: PIZZA.x - 62, y: PIZZA.y - 58, w: 128, h: 100 };

/** The pizza on its hook: a small pepperoni pizza seen a little edge-on, hanging tipped from the hook in its crust, a
 *  bite out of its near rim where the toes close on it; the sun's gold rim on its right, the sky's fill on its face. */
function pizza(ctx: Ctx): void {
  const { x, y, r, ry, rot } = PIZZA;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  // the bite: a scalloped notch out of the rim at the right (towards the toes)
  const bite = new Path2D();
  for (let i = 0; i < 3; i++) {
    const a = BITE_A + (i - 1) * 0.24;
    bite.moveTo(r * Math.cos(a) + r * 0.17, r * ry * Math.sin(a));
    bite.ellipse(r * Math.cos(a), r * ry * Math.sin(a), r * 0.17, r * 0.17 * 1.1, 0, 0, TAU);
  }
  const body = (rad: number, ryk: number) => {
    const p = new Path2D();
    p.ellipse(0, 0, rad, rad * ryk, 0, 0, TAU);
    return p;
  };
  ctx.save();
  // cut the bite out: clip to everything but it (an even-odd clip with a frame round the pizza)
  const clip = new Path2D();
  clip.rect(-r * 2, -r * 2, r * 4, r * 4);
  clip.addPath(bite);
  ctx.clip(clip, 'evenodd');
  // the crust's edge below (its thickness)
  ctx.fillStyle = '#7a3e1a';
  ctx.beginPath();
  ctx.ellipse(0, 4, r, r * ry, 0, 0, TAU);
  ctx.fill();
  // the crust
  const cg = ctx.createLinearGradient(-r, 0, r, 0);
  cg.addColorStop(0, '#b06a34');
  cg.addColorStop(0.7, '#d89048');
  cg.addColorStop(1, '#ffcf7a');
  ctx.fillStyle = cg;
  ctx.fill(body(r, ry));
  // the cheese and sauce
  const ch = ctx.createRadialGradient(r * 0.3, -r * ry * 0.3, 0, 0, 0, r * 0.82);
  ch.addColorStop(0, '#ffe7a0');
  ch.addColorStop(0.6, '#f2bd58');
  ch.addColorStop(1, '#c8743a');
  ctx.fillStyle = ch;
  ctx.fill(body(r * 0.8, ry));
  // pepperoni
  for (const [px, py] of [[-0.4, -0.2], [0.1, -0.45], [0.35, 0.15], [-0.15, 0.4], [-0.5, 0.35]] as const) {
    ctx.fillStyle = '#b8321e';
    ctx.beginPath();
    ctx.ellipse(px * r * 0.8, py * r * ry * 0.8, r * 0.16, r * 0.16 * ry, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ff9a70', 0.6);
    ctx.beginPath();
    ctx.ellipse(px * r * 0.8 + 1.5, py * r * ry * 0.8 - 1, r * 0.06, r * 0.04, 0, 0, TAU);
    ctx.fill();
  }
  // the toes' shadow on the cheese where they clamp it
  {
    const bx = r * 0.68 * Math.cos(BITE_A) - 6;
    const by = r * ry * 0.68 * Math.sin(BITE_A) + 3;
    const sg = ctx.createRadialGradient(bx, by, 0, bx, by, r * 0.42);
    sg.addColorStop(0, rgba('#3a1408', 0.55));
    sg.addColorStop(1, rgba('#3a1408', 0));
    ctx.fillStyle = sg;
    ctx.fill(body(r, ry));
  }
  // the sun's gold rim on its right edge
  ctx.strokeStyle = '#ffe0a0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, r - 1, r * ry - 1, 0, -1.2, 1.0);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * ry, 0, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 4, r, r * ry, 0, 0.1, Math.PI - 0.1);
  ctx.stroke();
  ctx.restore();
  // the bite's ragged edge: crumb and a string of cheese
  ctx.save();
  ctx.clip(body(r + 1, ry));
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke(bite);
  ctx.restore();
  ctx.restore();
  // crumbs flying off the bite
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const a = -0.6 + hash(i, 31) * 1.8;
    const d = 10 + hash(i, 32) * 22;
    const bx = BITE[0] + Math.cos(a) * d;
    const by = BITE[1] + Math.sin(a) * d * 0.8 - 4;
    ctx.fillStyle = hash(i, 33) > 0.5 ? '#e0a050' : '#c86a30';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.rect(bx - 1.6, by - 1.4, 3.2, 2.8);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  // the hook through the crust
  ctx.strokeStyle = '#d8dce8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(HOOK[0], HOOK[1] + 4, 4, -Math.PI / 2, Math.PI * 0.9);
  ctx.stroke();
}

/** Where the bite is on the card (the pizza's rim under the toes). */
const BITE: Pt = (() => {
  const lx = PIZZA.r * Math.cos(BITE_A);
  const ly = PIZZA.r * PIZZA.ry * Math.sin(BITE_A);
  return [PIZZA.x + lx * Math.cos(PIZZA.rot) - ly * Math.sin(PIZZA.rot), PIZZA.y + lx * Math.sin(PIZZA.rot) + ly * Math.cos(PIZZA.rot)];
})();

// ——— Patty ———

/** Patty in the dawn: the splash under her and the sky's fill on her near side (from the lower right on the card, her
 *  toes swung left), her far side in the hills' cool shade; the sun's gold rim along her right edge and a cool rim off
 *  the sky on her left. */
const FOOT_LIGHT: FootLight = {
  key: { from: [0.55, 0.6], lit: '#ffe6c8', shade: '#5a5a90' },
  wash: '#f4e4dc',
  bounce: { col: '#ffc070', a: 0.3, h: 0.35 },
  rims: [
    { from: [0.9, -0.3], col: '#ffd078', a: 0.9, w: 5 },
    { from: [-0.9, -0.4], col: '#b0b4ff', a: 0.6, w: 3 },
  ],
};
/** Toes spread on the crust (the mouth): the struck stance's pose, no lean of its own (FOOT.tilt is hers). */
const ST = STANCES.struck;
const STANCE = { tilt: FOOT.tilt, sx: ST.sx, sy: ST.sy, lift: 0 };
/** Her sprite's box: her foot, the water sheet on her ankle (its top about y 40) and the drops off it. */
const FOOT_BOX = { x: FOOT.x - 90, y: 24, w: 260, h: FOOT.y + 16 };

function pattyLeap(ctx: Ctx): void {
  // her leg running on a little above the ankle and fading out inside the water wrapped round it (no leg shows)
  const f = litFoot(FOOT.id, ST.pose, FOOT.w, { leg: 60, light: { ...FOOT_LIGHT, fade: [318, 272] }, res: 2 });
  // the instep's form: the fill's highlight on the top of her foot
  {
    const fx = f.canvas.getContext('2d')!;
    const u = (FOOT.w / 220) * f.k;
    fx.save();
    fx.globalCompositeOperation = 'source-atop';
    const hg = fx.createRadialGradient(f.ox + 10 * u, f.oy - 130 * u, 0, f.ox + 10 * u, f.oy - 130 * u, 100 * u);
    hg.addColorStop(0, rgba('#fff4e8', 0.35));
    hg.addColorStop(1, rgba('#fff4e8', 0));
    fx.fillStyle = hg;
    fx.fillRect(0, 0, f.canvas.width, f.canvas.height);
    // wet: a sheen down her near side
    const wg = fx.createLinearGradient(f.ox + 60 * u, 0, f.ox + 100 * u, 0);
    wg.addColorStop(0, rgba('#ffffff', 0));
    wg.addColorStop(0.6, rgba('#fff0d8', 0.22));
    wg.addColorStop(1, rgba('#ffffff', 0));
    fx.fillStyle = wg;
    fx.fillRect(0, 0, f.canvas.width, f.canvas.height);
    // the sky's cool bounce up her shadow side
    const cg = fx.createLinearGradient(f.ox - 100 * u, 0, f.ox - 30 * u, 0);
    cg.addColorStop(0, rgba('#9aa4e8', 0.3));
    cg.addColorStop(1, rgba('#9aa4e8', 0));
    fx.fillStyle = cg;
    fx.fillRect(0, 0, f.canvas.width, f.canvas.height);
    // skin: a faint mottle
    for (let i = 0; i < 70; i++) {
      const mx = f.ox + (hash(i, 75) - 0.5) * 180 * u;
      const my = f.oy - hash(i, 76) * 260 * u;
      fx.fillStyle = rgba(hash(i, 77) > 0.5 ? '#c86a50' : '#fff0e0', 0.07);
      fx.beginPath();
      fx.arc(mx, my, (4 + hash(i, 78) * 8) * u, 0, TAU);
      fx.fill();
    }
    fx.restore();
  }
  terminatorOn(f.canvas, { at: 0.6, depth: 0.42, shade: [0.42, 0.4, 0.7], far: 'left', lift: 0.35 });
  ctx.save();
  ctx.filter = `drop-shadow(0px 0px 0.7px ${INK}) drop-shadow(0px 0px 0.7px ${INK})`;
  drawLitFoot(ctx, f, STANCE, FOOT.x, FOOT.y, FOOT.w);
  ctx.restore();
  f.canvas.width = f.canvas.height = 0;
  waterSheet(ctx);
}

/** The water she dragged up out of the lake, still streaming off her: the spray's stream widening into a see-through
 *  sheet over her ankle, her leg fading out inside it, its near end thinning to nothing on her skin (no edge to read as
 *  a cuff); gold on the sun's side, glints, a ragged sky-side edge shedding drops, runnels down her instep. */
function waterSheet(ctx: Ctx): void {
  const N = 36;
  const t0 = 0.72;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const t = t0 + (i / N) * (1 - t0);
    const [x, y] = arcAt(t);
    const [x2, y2] = arcAt(Math.min(1, t + 0.01));
    const [x1, y1] = arcAt(Math.max(0, t - 0.01));
    const l = Math.hypot(x2 - x1, y2 - y1) || 1;
    const nx = -(y2 - y1) / l;
    const ny = (x2 - x1) / l;
    const k = (t - t0) / (1 - t0);
    const w = 4 + FOOT.w * 0.33 * smooth(0, 0.75, k) + 2.2 * Math.sin(i * 0.55) * (0.4 + k);
    left.push([x + nx * (w + 2 * hash(i, 66)), y + ny * (w + 2 * hash(i, 66))]);
    right.push([x - nx * w, y - ny * w]);
  }
  const p = new Path2D();
  p.moveTo(left[0][0], left[0][1]);
  for (const q of left) p.lineTo(q[0], q[1]);
  for (let i = N; i >= 0; i--) p.lineTo(right[i][0], right[i][1]);
  p.closePath();
  // the sheet on a scratch canvas (over her box, at the sprite's own resolution), faded out along its last stretch onto
  // her skin
  const B = FOOT_BOX;
  const m = ctx.getTransform();
  const res = Math.hypot(m.a, m.b) || 1;
  const [sc, sx] = makeCanvas(B.w * res, B.h * res);
  sx.scale(res, res);
  sx.translate(-B.x, -B.y);
  const mid = N >> 1;
  const across = sx.createLinearGradient(right[mid][0], right[mid][1], left[mid][0], left[mid][1]);
  across.addColorStop(0, rgba('#ffd28a', 0.75));
  across.addColorStop(0.3, rgba('#c8d2f0', 0.5));
  across.addColorStop(0.7, rgba('#6c7cb8', 0.52));
  across.addColorStop(1, rgba('#8ea2dc', 0.7));
  sx.fillStyle = across;
  sx.fill(p);
  sx.strokeStyle = rgba('#24203c', 0.55);
  sx.lineWidth = 0.9;
  sx.stroke(p);
  // flow lines and glints along it
  sx.save();
  sx.clip(p);
  sx.lineCap = 'round';
  for (let j = 0; j < 4; j++) {
    sx.strokeStyle = rgba(j === 0 ? '#fff0c8' : '#ffffff', 0.6);
    sx.lineWidth = 1 + hash(j, 67);
    sx.beginPath();
    for (let i = 4; i <= N; i += 2) {
      const f = 0.2 + j * 0.2 + 0.04 * Math.sin(i * 0.22 + j);
      const x = right[i][0] + (left[i][0] - right[i][0]) * f;
      const y = right[i][1] + (left[i][1] - right[i][1]) * f;
      if (i > 4) sx.lineTo(x, y);
      else sx.moveTo(x, y);
    }
    sx.stroke();
  }
  // the sun breaking through it in gold patches
  for (let i = 6; i < N; i += 7) {
    const x = right[i][0] + (left[i][0] - right[i][0]) * 0.3;
    const y = right[i][1] + (left[i][1] - right[i][1]) * 0.3;
    const g = sx.createRadialGradient(x, y, 0, x, y, 9);
    g.addColorStop(0, rgba('#ffe0a0', 0.55));
    g.addColorStop(1, rgba('#ffe0a0', 0));
    sx.fillStyle = g;
    sx.fillRect(x - 9, y - 9, 18, 18);
  }
  sx.restore();
  // its crest: a rim of beads along the sky-side edge
  for (let i = 3; i < N - 4; i += 3) drop(sx, left[i][0], left[i][1], 1.2 + hash(i, 74) * 1.2);
  const [ax, ay] = arcAt(0.86);
  const [ex, ey] = arcAt(1);
  sx.globalCompositeOperation = 'destination-in';
  const along = sx.createLinearGradient(ax, ay, ex, ey);
  along.addColorStop(0, 'rgba(0,0,0,1)');
  along.addColorStop(0.55, 'rgba(0,0,0,0.85)');
  along.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = along;
  sx.fillRect(B.x, B.y, B.w, B.h);
  ctx.drawImage(sc, B.x, B.y, B.w, B.h);
  sc.width = sc.height = 0;
  // drops shed off its ragged sky-side edge, and thin runnels down her instep
  for (let i = 4; i < N; i += 6) drop(ctx, left[i][0] - 4 - hash(i, 68) * 8, left[i][1] - 3 - hash(i, 69) * 8, 1.3 + hash(i, 70) * 1.5);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const [x0, y0] = footPt(-22 + i * 20, FOOT_H - 14 - hash(i, 71) * 6);
    const [x1, y1] = footPt(-24 + i * 20, FOOT_H - 34 - hash(i, 72) * 16);
    ctx.strokeStyle = rgba('#dce6ff', 0.6);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2 + 2, (y0 + y1) / 2, x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

/** The pizza's reflection on the lake under it (gold, broken by the ripples) and the boat's wake. */
function reflections(ctx: Ctx): void {
  ctx.save();
  const y = PIZZA.y + 40;
  ctx.fillStyle = rgba('#0e1030', 0.4);
  ctx.beginPath();
  ctx.ellipse(PIZZA.x, y + 6, PIZZA.r * 1.1, 7, 0, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    const w = PIZZA.r * (1.2 - i * 0.14) * (0.8 + 0.3 * hash(i, 81));
    ctx.fillStyle = rgba(i % 2 ? '#ffb860' : '#d8703a', 0.5 - i * 0.06);
    ctx.beginPath();
    ctx.ellipse(PIZZA.x + (hash(i, 82) - 0.5) * 8, y + i * 3.2, w, 1.2, 0, 0, TAU);
    ctx.fill();
  }
  // the boat's wake: lit ripple lines off its bow and stern
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = rgba('#ffd8a0', 0.5 - i * 0.1);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(BOAT.x + 10, BOAT.y + 3 + i * 2.5, BOAT.w * (0.55 + i * 0.12), 3 + i * 2, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }
  ctx.restore();
}

function world(ctx: Ctx): void {
  backdrop(ctx);
  sun(ctx);
  mist(ctx);
  L.surround(ctx, 0.35);
  L.bloom(ctx, 0.45, 70);
  reflections(ctx);
  boat(ctx);
  rod(ctx);
  splash(ctx);
  spray(ctx);
}

export const PIZZABAIT_CARD: CardSceneSpec = {
  id: 'pizzabait',
  frame: 'window',
  motion: 'idle',
  focus: { x: 300, y: 150, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    // the spray's drops as the still holds them (live they fall: pizzaBaitAmbient)
    { id: 'drops', motion: 'sprite', stillOnly: true, box: DROPS_BOX, draw: (ctx) => sprayDrops(ctx) },
    { id: 'pizza', motion: 'sprite', box: PIZZA_BOX, draw: (ctx) => pizza(ctx) },
    { id: 'foot', motion: 'sprite', box: FOOT_BOX, draw: (ctx) => pattyLeap(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.16, cool: 0.24, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.4, 0.3),
};

/** The beat (0…1): Patty drops back a little towards the lake, then leaps up into the bite (at BITE_U): a flash at her
 *  toes, the pizza yanked on its line, crumbs; rings spread on the lake and drops fly off the leap. */
const BITE_U = 0.42;
/** The drops flung off the leap: each one's velocity (card units over the throw) and size. */
const FLUNG = Array.from({ length: 8 }, (_, i) => {
  const a = -Math.PI / 2 + (hash(i, 71) - 0.2) * 2;
  const v = 40 + hash(i, 72) * 50;
  return [Math.cos(a) * v, Math.sin(a) * v, 4 + 2 * hash(i, 73)] as const;
});

// ——— the ambient: what keeps moving between the bites (loops never pause) ———

const LOOP = 5;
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
/** The card with the rod cut out of it (an even-odd clip: the mist drifts behind the rod). */
const ROD_HOLE = (() => {
  const base: Pt = [BOAT.x + 24, BOAT.y - BOAT.h * 0.7];
  const c: Pt = [base[0] + 30, ROD_TIP[1] + 40];
  const at = (t: number): Pt => {
    const u = 1 - t;
    return [u * u * base[0] + 2 * u * t * c[0] + t * t * ROD_TIP[0], u * u * base[1] + 2 * u * t * c[1] + t * t * ROD_TIP[1]];
  };
  const l: Pt[] = [];
  const r: Pt[] = [];
  for (let i = 0; i <= 32; i++) {
    const [x0, y0] = at(Math.max(0, i / 32 - 0.01));
    const [x1, y1] = at(Math.min(1, i / 32 + 0.01));
    const [x, y] = at(i / 32);
    const d = Math.hypot(x1 - x0, y1 - y0) || 1;
    const nx = -(y1 - y0) / d;
    const ny = (x1 - x0) / d;
    l.push([x + nx * 3.5, y + ny * 3.5]);
    r.push([x - nx * 3.5, y - ny * 3.5]);
  }
  const p = new Path2D();
  p.rect(0, 0, W, H);
  [...l, ...r.reverse()].forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  // and its reel
  p.moveTo(base[0] + 8 + 5.5, base[1] - 22);
  p.arc(base[0] + 8, base[1] - 22, 5.5, 0, TAU);
  return p;
})();
/** Mist drifting along the water: soft long banks, each drifting left a little as it thickens and thins away; on the
 *  open water either side of the leap (the boat's side, and under the sun past the spray), never over her, the pizza
 *  or the spray. */
const MIST = Array.from({ length: 10 }, (_, i) => {
  const right = i % 3 === 2;
  const rx = right ? 40 + hash(i, 93) * 24 : 60 + hash(i, 93) * 46;
  const x = right ? 520 + hash(i, 91) * 50 : -20 + hash(i, 91) * (200 - rx);
  return { x, y: HORIZON + 6 + hash(i, 92) * (right ? 22 : 46), rx, ph: i / 10 + hash(i, 94) * 0.05, drift: 20 + hash(i, 95) * 16 };
});
/** The drops falling back down the spray to the ring: each one's lane off the arc, its size and its pace. */
const FALL = Array.from({ length: 22 }, (_, i) => ({ off: (hash(i, 101) - 0.5) * 24, dy: (hash(i, 102) - 0.5) * 12, r: 1.6 + hash(i, 103) * 2.2, c: 2 + (i % 2), ph: hash(i, 104) }));
/** Glints on the sun's path across the lake. */
const GLINT = Array.from({ length: 14 }, (_, i) => ({ t: 0.08 + hash(i, 111) * 0.85, s: hash(i, 112) - 0.5, tw: 2 + Math.floor(hash(i, 113) * 3), ph: hash(i, 114) }));

/** The ambient: mist drifts along the water, rings keep spreading from where she broke the surface, the spray's drops
 *  keep falling back down to the ring, and the sun glints on its path across the lake. The bite rides on top. */
function pizzaBaitAmbient(k: CardLive): RareAmbient {
  const foot = k.sprite('foot');
  const pz = k.sprite('pizza');
  const footCover = coverOf(k, 'foot', foot);
  const pizzaCover = coverOf(k, 'pizza', pz);
  const mist = k.calm ? MIST.slice(0, 4) : MIST;
  const fall = k.calm ? FALL.slice(0, 8) : FALL;
  /** Behind the crown of water round the ring (its wall stands in front of the far water). */
  const crown = (x: number, y: number) => Math.abs(x - RING.x) < RING.rx * 1.05 && y > RING.y - 36 && y < RING.y + 2;
  return {
    draw(ctx, p) {
      // the mist (behind the rod: cut round it)
      ctx.save();
      ctx.clip(ROD_HOLE, 'evenodd');
      for (const m of mist) {
        const q = (((p + m.ph) % 1) + 1) % 1;
        const a = Math.sin(Math.PI * q) ** 2 * 0.4;
        if (a < 0.01) continue;
        const x = m.x - m.drift * q;
        const near = Math.exp(-Math.abs(x - SUN.x) / 200);
        ctx.save();
        ctx.translate(x, m.y);
        ctx.scale(1, 0.18);
        glowFast(ctx, 0, 0, m.rx, near > 0.4 ? '#ffdcc0' : '#cdbbe4', a);
        ctx.restore();
      }
      ctx.restore();
      // the rings spreading from the splash (behind the crown at the back, behind the pizza)
      ctx.save();
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const q = (((p * 3 + i / 3) % 1) + 1) % 1;
        const kk = 1.3 + q * 1.5;
        const a = 0.7 * Math.sin(Math.PI * q) ** 1.2 * (1 - q * 0.5);
        if (a < 0.01) continue;
        const N = 56;
        for (let j = 0; j < N; j++) {
          const a0 = (j / N) * TAU;
          const a1 = ((j + 1) / N) * TAU;
          const am = (a0 + a1) / 2;
          const mx = RING.x + Math.cos(am) * RING.rx * kk;
          const my = RING.y + 2 + Math.sin(am) * RING.ry * kk;
          if (crown(mx, my) || pizzaCover(mx, my) > 0.1 || footCover(mx, my) > 0.1) continue;
          ctx.strokeStyle = rgba('#ffe0a8', a);
          ctx.beginPath();
          ctx.ellipse(RING.x, RING.y + 2, RING.rx * kk, RING.ry * kk, 0, a0, a1);
          ctx.stroke();
        }
      }
      ctx.restore();
      // the glints on the sun's path
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const g of GLINT) {
        const y = HORIZON + 3 + g.t * (H - HORIZON - 6);
        const x = SUN.x + g.s * 2 * (18 + g.t * 70) * 0.8;
        if (crown(x, y) || footCover(x, y) > 0.05) continue;
        const a = Math.max(0, Math.sin(TAU * g.tw * p + g.ph * TAU)) ** 3;
        if (a < 0.02) continue;
        glowFast(ctx, x, y, 3 + 3 * a, '#fff2c8', 0.7 * a);
        ctx.fillStyle = rgba('#fffaf0', 0.8 * a);
        ctx.fillRect(x - 2.5 * a, y - 0.4, 5 * a, 0.8);
      }
      ctx.restore();
      // the drops falling back down the spray into the ring
      for (const d of fall) {
        const q = (((p * d.c + d.ph) % 1) + 1) % 1;
        const t = 0.62 * (1 - q);
        const [ax, ay] = arcAt(t);
        const x = ax + d.off * (0.4 + t);
        const y = ay + d.dy * (0.4 + t);
        // (gone before it reaches the crown: it falls in behind the crown's front wall)
        if (footCover(x, y) > 0.1 || crown(x, y)) continue;
        const a = smooth(0, 0.12, q) * smooth(0.92, 0.8, q);
        if (a < 0.02) continue;
        ctx.save();
        ctx.globalAlpha = a;
        drop(ctx, x, y, d.r * (1 - t * 0.4), 1.25, 0.4);
        ctx.restore();
      }
    },
  };
}

registerCardScene(
  PIZZABAIT_CARD,
  rareLive({
    loop: LOOP,
    at: 1,
    dur: 2.4,
    sprites: { pizza: 1, foot: 1 },
    ambient: pizzaBaitAmbient,
    setup(k) {
      const foot = k.sprite('foot');
      const pz = k.sprite('pizza');
      foot.pivot = [ANKLE[0], ANKLE[1]];
      pz.pivot = [HOOK[0], HOOK[1]];
      return {
        beat(u) {
          if (u < BITE_U) {
            // sinking back along the leap, then springing up into the bite
            const t = u / BITE_U;
            const back = Math.sin(t * Math.PI) * (t < 0.5 ? 1 : 1 - (t - 0.5) * 0.4);
            foot.x = 22 * back;
            foot.y = 20 * back;
            foot.rotation = 0.08 * back;
          } else {
            const s = spring((u - BITE_U) / (1 - BITE_U), 3, 0.04);
            foot.x = -5 * s;
            foot.y = -4 * s;
            foot.rotation = -0.03 * s;
            pz.x = 6 * s;
            pz.y = -3 * s;
            pz.rotation = 0.12 * s;
          }
        },
        draw(ctx, u) {
          // the bite's flash
          const f = flash(u - BITE_U, 0.3);
          if (f > 0) {
            glowFast(ctx, BITE[0], BITE[1], 60, '#ffc060', 0.55 * f);
            twinkle(ctx, BITE[0] + 4, BITE[1] - 6, 20 * f, f);
          }
          // rings spreading on the lake from the splash
          ctx.save();
          ctx.strokeStyle = '#ffe4b0';
          ctx.lineWidth = 1.6;
          for (let i = 0; i < 2; i++) {
            const r = (u - i * 0.3) / 0.7;
            if (r <= 0 || r >= 1) continue;
            // (each in over 0.1 s)
            ctx.globalAlpha = 0.6 * (1 - r) * rise(r, 0.06);
            ctx.beginPath();
            ctx.ellipse(RING.x, RING.y + 2, RING.rx * (1.2 + r * 1.6), RING.ry * (1.2 + r * 1.6), 0, 0, TAU);
            ctx.stroke();
          }
          ctx.restore();
          // drops flung off the leap as she springs
          const t = (u - BITE_U + 0.1) / 0.5;
          if (t > 0 && t < 1) {
            for (const [dx, dy, r] of FLUNG) {
              glowFast(ctx, ANKLE[0] + dx * t, ANKLE[1] + dy * t + 70 * t * t, r, '#ffe0a0', 0.9 * (1 - t));
            }
          }
        },
      };
    },
  }),
);
