// Second Oven's card (Legendary: full art, layered, tilting): the matryoshka pizza (run 14's concept gate, SO3). A
// snowy winter market at blue hour, its lamps lit: onion domes floodlit warm against the last of the dusk, wooden
// stalls glowing along the far side of the square (one of them selling nesting dolls), a string of lamps across it,
// snow falling. In the middle of the square on a granite drum stands a giant nesting doll in red lacquer, a whole
// pizza painted on its apron: the last pizza. Barefoot Bob comes down onto its head, taps it twice, twists its top half
// round with his toes, lifts it off and swings it aside; inside stands a smaller doll in gold, beaming, a pizza of three
// slices painted on its apron; it hops up for joy in a flash of warm light. Bob sets the top back on, twists it shut
// and goes. No stomp: he opens it as you open a doll. Far to near: the sky and the domes (depth 1), the square and the
// stalls (0.65), the drum and the doll's bottom half (0.45), the lamp post, the brazier and the sled (0.3–0.26), then
// the top drawing: the small doll, the top half, Bob, the light, the brazier's flames and the snow.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly, surface } from '../../art/scene/paint';
import { skyFill, stars } from '../../art/scene/sky';
import { bump, texture } from '../../art/scene/texture';
import { type RGB, type V3, skyEnv, vinyl } from '../../art/scene/vinyl';
import type { Ground } from '../../art/scene/world';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('secondoven');

const W = 560;
const H = 600;
const LOOP = 8;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Eye level (the far side of the square meets the houses a little under it); the square as a ground plane. */
const HZ = 214;
const G: Ground = { horizon: HZ, vx: 280, foot: H + 60, w: W * 1.5 };
/** The far edge of the square (where the stalls and the houses stand). */
const FAR = 236;
/** The doll: its axis, the top of its head, its base (on the drum), the seam between its halves. */
const DX = 280;
const D_TOP = 128;
const D_BASE = 364;
const SEAM = 246;
/** How much we look down on it: a level circle of radius r shows as an ellipse r × TILT·r. */
const TILT = 0.24;
/** The granite drum it stands on: its top's middle, its radius; its foot. */
const DRUM = { y: D_BASE, r: 124, foot: 432 };
/** The small doll inside: its scale of the big one, where its base stands inside. */
const INNER = { k: 0.66, base: 356 };
/** The chestnut brazier's bowl (its coals' middle), near on the left. */
const BRAZ = { x: 74, y: 472 };

/** The warm lamplight from the left (a street lamp and the stalls), the sky's blue in the shade, a cool rim right. */
const KEY: V3 = [-0.62, -0.42, 0.66];
const ENV = skyEnv('#1a2a66', '#8a74a8', '#e8dcd8', '#ffb060', -0.8);

// ——— the doll's shape ———

/** A nesting doll's radius down its height (doll units from its top, 0…236), as a smooth profile through points: the
 *  round head, a soft shoulder, the full belly, the base drawn in a little. */
const PROFILE: [number, number][] = [
  [0, 0],
  [3, 22],
  [9, 35],
  [20, 45],
  [36, 51],
  [54, 52],
  [72, 56],
  [94, 68],
  [118, 80],
  [146, 87],
  [176, 88],
  [204, 83],
  [224, 76],
  [236, 71],
];
const D_H = 236;
/** Its radius at y (doll units down from its top), Catmull-Rom through the profile. */
function radiusAt(y: number): number {
  if (y <= 0 || y >= D_H) return y <= 0 ? 0 : PROFILE[PROFILE.length - 1][1];
  let i = 0;
  while (i < PROFILE.length - 2 && PROFILE[i + 1][0] < y) i++;
  const p0 = PROFILE[Math.max(0, i - 1)];
  const p1 = PROFILE[i];
  const p2 = PROFILE[i + 1];
  const p3 = PROFILE[Math.min(PROFILE.length - 1, i + 2)];
  const t = (y - p1[0]) / (p2[0] - p1[0]);
  const t2 = t * t;
  const t3 = t2 * t;
  // (the head's top a true dome: a circle's cap over the first span)
  if (i === 0) return Math.sqrt(Math.max(0, 2 * 54 * y - y * y)) * 0.98;
  const r = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return Math.max(0, r);
}
/** Its slope (dr/dy). */
const slopeAt = (y: number) => (radiusAt(y + 0.5) - radiusAt(y - 0.5)) / 1;
const SEAM_Y = SEAM - D_TOP;
const R_SEAM = radiusAt(SEAM_Y);
const R_MAX = 88;

// ——— the dolls' painting (a flat sheet in the surface's own units: across, the arc length round it) ———

interface Decor {
  data: Uint8ClampedArray;
  w: number;
  h: number;
  /** Texels per doll unit. */
  k: number;
  /** The sheet's middle (the doll's front), texels. */
  cx: number;
}

/** A pizza painted in folk style on an apron: crust, sauce, cheese, pepperoni, basil; `slices` of eight left (the rest
 *  gone, the apron showing, a few crumbs), drawn at (x, y) radius `pr`. */
function folkPizza(x: Ctx, cx: number, cy: number, pr: number, slices: number, r: R, mid = -Math.PI / 2): void {
  const a0 = mid - (slices / 8) * Math.PI;
  const a1 = a0 + (slices / 8) * TAU;
  const wedge = () => {
    x.beginPath();
    if (slices < 8) x.moveTo(cx, cy);
    x.arc(cx, cy, pr, a0, a1);
    x.closePath();
  };
  // the gone slices: a pale ghost of the plate and crumbs
  if (slices < 8) {
    x.fillStyle = rgba('#d8b890', 0.35);
    x.beginPath();
    x.arc(cx, cy, pr, 0, TAU);
    x.fill();
    x.fillStyle = '#b07a3a';
    for (let i = 0; i < 14; i++) {
      const a = a1 + r() * (TAU - (a1 - a0));
      const d = pr * (0.3 + r() * 0.65);
      x.beginPath();
      x.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 0.8 + r() * 1.2, 0, TAU);
      x.fill();
    }
  }
  x.save();
  wedge();
  x.clip();
  // crust, sauce, cheese
  x.fillStyle = '#c8822e';
  x.beginPath();
  x.arc(cx, cy, pr, 0, TAU);
  x.fill();
  x.fillStyle = '#f4c070';
  x.beginPath();
  x.arc(cx, cy, pr * 0.94, 0, TAU);
  x.fill();
  x.fillStyle = '#c8281e';
  x.beginPath();
  x.arc(cx, cy, pr * 0.82, 0, TAU);
  x.fill();
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU;
    const d = r() ** 0.7 * pr * 0.72;
    x.fillStyle = r() < 0.5 ? '#ffe7a0' : '#fff2c8';
    x.beginPath();
    x.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, pr * (0.1 + r() * 0.08), pr * (0.07 + r() * 0.05), r() * 3, 0, TAU);
    x.fill();
  }
  // pepperoni: a ring and a middle, each with its painted highlight
  const pep: [number, number][] = [[0, 0]];
  for (let i = 0; i < 7; i++) pep.push([Math.cos((i / 7) * TAU + 0.3) * pr * 0.55, Math.sin((i / 7) * TAU + 0.3) * pr * 0.55]);
  for (const [px, py] of pep) {
    x.fillStyle = '#8a1410';
    x.beginPath();
    x.arc(cx + px, cy + py, pr * 0.13, 0, TAU);
    x.fill();
    x.fillStyle = '#b8281c';
    x.beginPath();
    x.arc(cx + px - pr * 0.02, cy + py - pr * 0.02, pr * 0.1, 0, TAU);
    x.fill();
    x.fillStyle = rgba('#ffd0a0', 0.7);
    x.beginPath();
    x.arc(cx + px - pr * 0.05, cy + py - pr * 0.05, pr * 0.03, 0, TAU);
    x.fill();
  }
  // basil
  x.fillStyle = '#2a7a2a';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 1.1;
    x.beginPath();
    x.ellipse(cx + Math.cos(a) * pr * 0.32, cy + Math.sin(a) * pr * 0.32, pr * 0.09, pr * 0.045, a, 0, TAU);
    x.fill();
  }
  // the cut lines between slices
  x.strokeStyle = rgba('#3a0a04', 0.8);
  x.lineWidth = slices < 8 ? 2.2 : 1.2;
  for (let i = 0; i <= 8; i++) {
    const a = a0 + (i / 8) * TAU;
    x.beginPath();
    x.moveTo(cx, cy);
    x.lineTo(cx + Math.cos(a) * pr, cy + Math.sin(a) * pr);
    x.stroke();
  }
  x.restore();
  // its painted outline, gold
  x.strokeStyle = '#7a4a10';
  x.lineWidth = 1.6;
  wedge();
  x.stroke();
}

/** A painted flower in the folk style: petals round a heart, a curl of leaves. */
function flower(x: Ctx, cx: number, cy: number, s: number, petal: string, heart: string): void {
  x.fillStyle = petal;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    x.beginPath();
    x.ellipse(cx + Math.cos(a) * s * 0.55, cy + Math.sin(a) * s * 0.55, s * 0.42, s * 0.24, a, 0, TAU);
    x.fill();
  }
  x.fillStyle = heart;
  x.beginPath();
  x.arc(cx, cy, s * 0.3, 0, TAU);
  x.fill();
  x.fillStyle = rgba('#ffffff', 0.5);
  x.beginPath();
  x.arc(cx - s * 0.1, cy - s * 0.1, s * 0.1, 0, TAU);
  x.fill();
}

/** The face: cream, rosy cheeks, eyes and a mouth; `beam`: eyes squeezed shut in joy and a wide open smile. */
function face(x: Ctx, cx: number, cy: number, s: number, beam: boolean): void {
  // the face's oval, framed by the scarf
  x.fillStyle = '#fbe4cc';
  x.beginPath();
  x.ellipse(cx, cy, s * 0.62, s * 0.7, 0, 0, TAU);
  x.fill();
  // hair: a parting under the scarf
  x.fillStyle = '#5a2a10';
  x.beginPath();
  x.ellipse(cx - s * 0.22, cy - s * 0.52, s * 0.3, s * 0.16, 0.35, 0, TAU);
  x.ellipse(cx + s * 0.22, cy - s * 0.52, s * 0.3, s * 0.16, -0.35, 0, TAU);
  x.fill();
  // cheeks
  for (const sx of [-1, 1]) {
    const g = x.createRadialGradient(cx + sx * s * 0.34, cy + s * 0.18, 0, cx + sx * s * 0.34, cy + s * 0.18, s * 0.2);
    g.addColorStop(0, rgba('#e8384a', 0.85));
    g.addColorStop(1, rgba('#e8384a', 0));
    x.fillStyle = g;
    x.beginPath();
    x.arc(cx + sx * s * 0.34, cy + s * 0.18, s * 0.2, 0, TAU);
    x.fill();
  }
  x.strokeStyle = '#2a1408';
  x.lineCap = 'round';
  x.lineWidth = s * 0.05;
  if (beam) {
    // eyes shut in joy: two arcs, lashes
    for (const sx of [-1, 1]) {
      x.beginPath();
      x.arc(cx + sx * s * 0.22, cy - s * 0.04, s * 0.11, Math.PI * 1.1, Math.PI * 1.9);
      x.stroke();
    }
    // a wide open smile, its mouth red, a tongue
    x.fillStyle = '#8a1018';
    x.beginPath();
    x.moveTo(cx - s * 0.24, cy + s * 0.2);
    x.quadraticCurveTo(cx, cy + s * 0.62, cx + s * 0.24, cy + s * 0.2);
    x.closePath();
    x.fill();
    x.fillStyle = '#e8606a';
    x.beginPath();
    x.ellipse(cx, cy + s * 0.36, s * 0.1, s * 0.06, 0, 0, TAU);
    x.fill();
    x.stroke();
  } else {
    // eyes open: dark with a catch-light, brows, a small kind mouth
    for (const sx of [-1, 1]) {
      x.fillStyle = '#ffffff';
      x.beginPath();
      x.ellipse(cx + sx * s * 0.22, cy - s * 0.04, s * 0.11, s * 0.09, 0, 0, TAU);
      x.fill();
      x.fillStyle = '#2a4a8a';
      x.beginPath();
      x.arc(cx + sx * s * 0.22, cy - s * 0.03, s * 0.07, 0, TAU);
      x.fill();
      x.fillStyle = '#100808';
      x.beginPath();
      x.arc(cx + sx * s * 0.22, cy - s * 0.03, s * 0.035, 0, TAU);
      x.fill();
      x.fillStyle = '#ffffff';
      x.beginPath();
      x.arc(cx + sx * s * 0.2, cy - s * 0.06, s * 0.02, 0, TAU);
      x.fill();
      x.beginPath();
      x.arc(cx + sx * s * 0.22, cy - s * 0.22, s * 0.11, Math.PI * 1.15, Math.PI * 1.85);
      x.stroke();
    }
    x.fillStyle = '#c8202a';
    x.beginPath();
    x.ellipse(cx, cy + s * 0.32, s * 0.1, s * 0.055, 0, 0, TAU);
    x.fill();
    x.strokeStyle = rgba('#6a0a10', 0.8);
    x.lineWidth = s * 0.025;
    x.beginPath();
    x.moveTo(cx - s * 0.1, cy + s * 0.32);
    x.quadraticCurveTo(cx, cy + s * 0.36, cx + s * 0.1, cy + s * 0.32);
    x.stroke();
  }
  // a tiny nose
  x.fillStyle = rgba('#e89a8a', 0.8);
  x.beginPath();
  x.arc(cx, cy + s * 0.1, s * 0.035, 0, TAU);
  x.fill();
}

/** A doll's painting, unrolled (across: arc length round it, from its front; down: its height), in the folk style:
 *  `big` the red doll (a gold scarf dotted red, a whole pizza on its cream apron, a gold hem), else the small one (a
 *  gold doll, a red scarf, beaming, a pizza of three slices). */
function decor(big: boolean): Decor {
  const k = 2;
  const ww = Math.ceil(TAU * R_MAX * k);
  const hh = Math.ceil(D_H * k);
  const [, x] = makeCanvas(ww, hh);
  const cx = ww / 2;
  const r = rng(big ? 701 : 709);
  x.scale(k, k);
  const X = (u: number) => cx / k + u;
  const body = big ? '#c4141a' : '#e8a818';
  const scarf = big ? '#f0b42a' : '#c4141a';
  const dots = big ? '#c4141a' : '#ffe08a';
  // the body's lacquer
  x.fillStyle = body;
  x.fillRect(0, 0, ww, D_H);
  // the scarf over the head and down the back to the shoulders, its dots, its knot under the chin
  x.fillStyle = scarf;
  x.beginPath();
  x.rect(0, 0, ww, 96);
  x.fill();
  x.fillStyle = dots;
  for (let row = 0; row < 7; row++) {
    for (let i = 0; i < 40; i++) {
      x.beginPath();
      x.arc(X(-280 + i * 14 + (row % 2) * 7), 8 + row * 13, 2.6, 0, TAU);
      x.fill();
    }
  }
  // the scarf's edge, a gold trim
  x.strokeStyle = big ? '#8a5a10' : '#ffd860';
  x.lineWidth = 2.2;
  x.beginPath();
  x.moveTo(0, 96);
  x.lineTo(ww, 96);
  x.stroke();
  // the face (front, on the head)
  face(x, X(0), 40, 46, !big);
  // the scarf's border round the face: a gold line
  x.strokeStyle = big ? '#8a5a10' : '#ffd860';
  x.lineWidth = 2;
  x.beginPath();
  x.ellipse(X(0), 40, 46 * 0.64, 46 * 0.72, 0, 0, TAU);
  x.stroke();
  // the knot and its two ends
  x.fillStyle = shade(scarf, -0.15);
  x.beginPath();
  x.ellipse(X(0), 78, 9, 6, 0, 0, TAU);
  x.fill();
  for (const sx of [-1, 1]) {
    x.beginPath();
    x.moveTo(X(sx * 4), 80);
    x.quadraticCurveTo(X(sx * 16), 92, X(sx * 12), 104);
    x.lineTo(X(sx * 4), 100);
    x.closePath();
    x.fill();
  }
  // the apron: a cream panel down the front from the shoulders to the hem, a gold rim, flowers round it
  // (the big doll's starts under the seam, so the top half lifts off its scarf and shoulders only)
  const a0 = big ? SEAM_Y + 8 : 100;
  const ap = (y: number) => 30 + y * 0.35;
  x.fillStyle = big ? '#f6ead2' : '#1e6a4a';
  x.beginPath();
  x.moveTo(X(-ap(0)), a0);
  x.quadraticCurveTo(X(0), a0 - 6, X(ap(0)), a0);
  x.lineTo(X(ap(214 - a0)), 214);
  x.quadraticCurveTo(X(0), 222, X(-ap(214 - a0)), 214);
  x.closePath();
  x.fill();
  x.strokeStyle = '#c8901a';
  x.lineWidth = 2.4;
  x.stroke();
  // the pizza on it (the small doll's high on its chest: it shows over the big one's lip)
  folkPizza(x, X(0), big ? 170 : 108, big ? 38 : 60, big ? 8 : 3, r, Math.PI / 2);
  // flowers and leaves round the apron and over the body
  for (let i = 0; i < 12; i++) {
    const y = a0 + 8 + (i % 6) * ((206 - a0) / 6);
    const sx = i < 6 ? -1 : 1;
    const x0 = X(sx * (ap(y - a0) + 22 + (i % 2) * 8));
    x.fillStyle = '#2a7a3a';
    x.beginPath();
    x.ellipse(x0 + sx * 6, y + 4, 6, 2.6, sx * 0.6, 0, TAU);
    x.fill();
    flower(x, x0, y, 7, big ? '#f6ead2' : '#c4141a', big ? '#f0b42a' : '#ffe08a');
  }
  // a big flower on its back (seen when it turns)
  for (const sx of [-1, 1]) flower(x, X(sx * 150), 150, 16, big ? '#f0b42a' : '#c4141a', big ? '#2a7a3a' : '#ffffff');
  // the hem: a gold band, a red wave in it
  x.fillStyle = big ? '#e8a828' : '#c4141a';
  x.fillRect(0, 222, ww, 14);
  x.strokeStyle = big ? '#a01010' : '#ffd860';
  x.lineWidth = 1.6;
  x.beginPath();
  for (let u = 0; u < ww / k; u += 2) x.lineTo(u, 229 + Math.sin(u * 0.4) * 3);
  x.stroke();
  // the seam's line (the two halves meet here): a dark hairline
  x.strokeStyle = rgba('#2a0808', 0.5);
  x.lineWidth = 0.8;
  x.beginPath();
  x.moveTo(0, SEAM_Y);
  x.lineTo(ww, SEAM_Y);
  x.stroke();
  return { data: x.getImageData(0, 0, ww, hh).data, w: ww, h: hh, k, cx };
}


type Part = 'top' | 'bottom' | 'whole';

/** A doll painted in its lacquer (vinyl.ts: one glossy material, the stalls' warm light from the left, the sky's blue
 *  in the shade and mirrored in its tops, a cool rim): `part` its top half, its bottom half (its hollow showing: the
 *  pale wood inside, the lip of the tenon) or all of it; `twist` its painting turned (radians, the top half unscrewing).
 *  Painted at `res` texels a unit with its axis at the canvas's `ox`, its top at `oy`. */
function dollImg(dec: Decor, big: boolean, part: Part, twist: number, res: number): { c: HTMLCanvasElement; ox: number; oy: number } {
  const s = big ? 1 : INNER.k;
  const pad = 6;
  const wU = R_MAX * s * 2 + pad * 2;
  const hU = (part === 'top' ? SEAM_Y * s + R_SEAM * s * TILT : D_H * s + R_MAX * s * TILT) + pad * 2;
  const [c, x] = makeCanvas(Math.ceil(wU * res), Math.ceil(hU * res));
  x.scale(res, res);
  const ox = wU / 2;
  const oy = pad;
  x.translate(ox, oy);
  const seam = SEAM_Y * s;
  const rSeam = R_SEAM * s;
  if (part === 'bottom') {
    // the hollow: pale turned wood inside, in shade, the far wall lit a little by the lamps; the tenon's lip standing
    // up round the opening
    x.save();
    x.beginPath();
    x.ellipse(0, seam, rSeam, rSeam * TILT, 0, 0, TAU);
    x.fillStyle = '#e6c898';
    x.fill();
    x.clip();
    const g = x.createLinearGradient(0, seam - rSeam * TILT, 0, seam + rSeam * TILT);
    g.addColorStop(0, rgba('#ffe0b0', 0.2));
    g.addColorStop(0.45, rgba('#3a2010', 0.55));
    g.addColorStop(1, rgba('#1a0c06', 0.85));
    x.fillStyle = g;
    x.fillRect(-rSeam, seam - rSeam, rSeam * 2, rSeam * 2);
    // the turning's rings
    x.strokeStyle = rgba('#8a6038', 0.35);
    x.lineWidth = 0.6;
    for (let i = 1; i < 5; i++) {
      x.beginPath();
      x.ellipse(0, seam + i * 2, rSeam * (1 - i * 0.12), rSeam * TILT * (1 - i * 0.12), 0, Math.PI, TAU);
      x.stroke();
    }
    x.restore();
  }
  const hw = (R_MAX + 2) * s;
  const top = part === 'bottom' ? seam - 2 : -2;
  const bot = part === 'top' ? seam + rSeam * TILT + 2 : D_H * s + R_MAX * s * TILT + 2;
  const L = Math.hypot(...KEY);
  const ca = Math.sqrt(1 - TILT * TILT);
  vinyl(
    x,
    { x: -hw, y: top, w: hw * 2, h: bot - top },
    (px, py) => {
      // the front surface's height y on the doll for this pixel (a level circle at y shows at y + TILT·r·cosθ)
      let y = py;
      for (let i = 0; i < 4; i++) {
        const rr = radiusAt(y / s) * s;
        y = py - TILT * Math.sqrt(Math.max(0, rr * rr - px * px));
      }
      if (y > D_H * s) return null;
      const rr = radiusAt(y / s) * s;
      if (rr <= 0.01) return null;
      const edge = (rr - Math.abs(px)) * res + 0.5;
      if (edge <= 0) return null;
      let a = sat(edge);
      if (part === 'top') a *= sat((seam - y) * res + 0.5);
      else if (part === 'bottom') a *= sat((y - seam) * res + 0.5);
      if (a <= 0) return null;
      const u = Math.max(-1, Math.min(1, px / rr));
      const th = Math.asin(u);
      const cz = Math.cos(th);
      // its painting at (arc length, height)
      const dx = Math.round(dec.cx + (th + twist) * rr / s * dec.k);
      const dy = Math.round((y / s) * dec.k);
      const di = (Math.max(0, Math.min(dec.h - 1, dy)) * dec.w + ((dx % dec.w) + dec.w) % dec.w) * 4;
      const col: RGB = [dec.data[di], dec.data[di + 1], dec.data[di + 2]];
      // the normal of a surface of revolution, seen from a little above
      const sl = slopeAt(y / s);
      let nx = u;
      let ny = -sl;
      let nz = cz;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      const ny2 = ny * ca + nz * TILT;
      const nz2 = nz * ca - ny * TILT;
      // (occlusion under the chin, at the seam and at the base)
      const ao = 1 - 0.25 * Math.exp(-Math.abs(y - seam) * 0.5) - 0.3 * sat((y / s - 224) / 12);
      return { a, col, h: 0, n: [nx, ny2, nz2], ao };
    },
    { light: [KEY[0] / L, KEY[1] / L, KEY[2] / L], lightCol: '#ffd2a0', lightA: 1.05, ambient: '#5a66b0', ambientA: 0.55, env: ENV, gloss: 0.5, shine: big ? 70 : 120, specA: big ? 0.85 : 0.4, rim: [0.85, -0.2, 0.3], rimCol: '#9ab8ff', rimA: 0.55 },
  );
  // the cut edges: the bottom's lip (pale wood, a hairline of shade under it) and the top's rim
  if (part !== 'whole') {
    x.strokeStyle = part === 'bottom' ? '#f2d8a8' : rgba('#f2d8a8', 0.8);
    x.lineWidth = 1.4;
    x.beginPath();
    x.ellipse(0, seam, rSeam - 0.6, rSeam * TILT - 0.3, 0, part === 'bottom' ? 0 : 0.05, part === 'bottom' ? TAU : Math.PI - 0.05);
    x.stroke();
    if (part === 'bottom') {
      x.strokeStyle = rgba('#e8c890', 0.9);
      x.lineWidth = 2.2;
      x.beginPath();
      x.ellipse(0, seam - 2.5, rSeam - 5, (rSeam - 5) * TILT, 0, Math.PI, TAU);
      x.stroke();
    }
  }
  return { c, ox: ox * res, oy: oy * res };
}

// ——— the sky, the domes, the houses ———

function sky(ctx: Ctx, r: R): void {
  skyFill(
    ctx,
    { x: 0, y: 0, w: W, h: FAR + 4 },
    [
      [0, '#0c1438'],
      [0.35, '#1c2c66'],
      [0.62, '#3a4a8a'],
      [0.8, '#7a6a9e'],
      [0.92, '#c88a8e'],
      [1, '#e8a888'],
    ],
    0.05,
  );
  stars(ctx, r, { x: 0, y: 0, w: W, h: 90 }, 40, '#e8ecff');
  // the last of the dusk low on the right, behind the houses
  glowFast(ctx, 470, FAR - 10, 200, '#ffb890', 0.35);
}

/** An onion dome at (x, base) `rw` wide, `h` tall: its drum, the bulb (stripes or scales in its colours), a snow cap,
 *  the floodlights warm up its lower half from below, a gold spire and ball. */
function dome(ctx: Ctx, x: number, base: number, rw: number, h: number, cols: [string, string], kind: 'stripes' | 'scales' | 'plain', depth: number): void {
  const bulb = new Path2D();
  const bw = rw / 2;
  const top = base - h;
  bulb.moveTo(x - bw * 0.62, base);
  bulb.bezierCurveTo(x - bw * 1.25, base - h * 0.28, x - bw * 1.05, base - h * 0.66, x - bw * 0.18, base - h * 0.86);
  bulb.quadraticCurveTo(x - bw * 0.04, base - h * 0.93, x, top);
  bulb.quadraticCurveTo(x + bw * 0.04, base - h * 0.93, x + bw * 0.18, base - h * 0.86);
  bulb.bezierCurveTo(x + bw * 1.05, base - h * 0.66, x + bw * 1.25, base - h * 0.28, x + bw * 0.62, base);
  bulb.closePath();
  ctx.save();
  ctx.fillStyle = cols[0];
  ctx.fill(bulb);
  ctx.clip(bulb);
  if (kind === 'stripes') {
    // spiral stripes winding round it
    ctx.strokeStyle = cols[1];
    ctx.lineWidth = bw * 0.28;
    for (let i = -4; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(x - bw * 1.4 + i * bw * 0.55, base + 4);
      ctx.quadraticCurveTo(x - bw * 0.2 + i * bw * 0.4, base - h * 0.5, x + i * bw * 0.12, top);
      ctx.stroke();
    }
  } else if (kind === 'scales') {
    ctx.fillStyle = cols[1];
    for (let row = 0; row < 9; row++) {
      const y = base - (row + 0.5) * (h / 10);
      for (let i = -6; i <= 6; i++) {
        ctx.beginPath();
        ctx.arc(x + i * bw * 0.26 + (row % 2) * bw * 0.13, y, bw * 0.09, 0, Math.PI);
        ctx.fill();
      }
    }
  }
  // the round of it: lit from the floodlights below and the lamps on the left, the sky's blue on the top right
  const g = ctx.createLinearGradient(x - bw * 1.1, 0, x + bw * 1.1, 0);
  g.addColorStop(0, rgba('#ffe0b0', 0.25));
  g.addColorStop(0.35, rgba('#ffffff', 0.08));
  g.addColorStop(0.7, rgba('#101840', 0.3));
  g.addColorStop(1, rgba('#080c28', 0.65));
  ctx.fillStyle = g;
  ctx.fillRect(x - bw * 1.3, top, bw * 2.6, h);
  const v = ctx.createLinearGradient(0, base, 0, top);
  v.addColorStop(0, rgba('#ffb060', 0.5));
  v.addColorStop(0.45, rgba('#ffb060', 0.08));
  v.addColorStop(0.7, rgba('#2a3a80', 0.15));
  v.addColorStop(1, rgba('#2a3a80', 0.3));
  ctx.fillStyle = v;
  ctx.fillRect(x - bw * 1.3, top, bw * 2.6, h);
  // a glint where the lamps catch it
  ctx.fillStyle = rgba('#fff4d8', 0.35);
  ctx.beginPath();
  ctx.ellipse(x - bw * 0.5, base - h * 0.45, bw * 0.12, h * 0.16, 0.25, 0, TAU);
  ctx.fill();
  // the snow on its shoulders: a cap fallen into the curve, drifts on the upper side
  ctx.fillStyle = rgba('#eef0fa', 0.92);
  ctx.beginPath();
  ctx.moveTo(x - bw * 0.95, base - h * 0.6);
  ctx.bezierCurveTo(x - bw * 0.6, base - h * 0.86, x + bw * 0.6, base - h * 0.86, x + bw * 0.95, base - h * 0.6);
  ctx.bezierCurveTo(x + bw * 0.6, base - h * 0.66, x + bw * 0.2, base - h * 0.62, x, base - h * 0.66);
  ctx.bezierCurveTo(x - bw * 0.3, base - h * 0.6, x - bw * 0.7, base - h * 0.66, x - bw * 0.95, base - h * 0.6);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = inkDepth('#100818', depth);
  ctx.lineWidth = 1;
  ctx.stroke(bulb);
  // the spire and its ball, gold
  ctx.strokeStyle = '#c89030';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, top + 2);
  ctx.lineTo(x, top - h * 0.28);
  ctx.stroke();
  const bg = ctx.createRadialGradient(x - 1.5, top - h * 0.12 - 1.5, 0.5, x, top - h * 0.12, 4.5);
  bg.addColorStop(0, '#fff0b0');
  bg.addColorStop(0.5, '#d8a030');
  bg.addColorStop(1, '#5a3a10');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(x, top - h * 0.12, 4, 0, TAU);
  ctx.fill();
}
const inkDepth = (col: string, depth: number) => mix(col, '#6a6a9a', depth * 0.5);

/** A drum (the tower the dome stands on): plaster, arched windows lit warm, a cornice with snow. */
function drum(ctx: Ctx, r: R, x: number, top: number, bot: number, dw: number, col: string): void {
  const box = { x: x - dw / 2, y: top, w: dw, h: bot - top };
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  surface(ctx, r, box, col, { warm: '#ffe0c0', cool: '#4a4a7a', cells: 3, mottle: 0.3, strokes: 0.15, grain: 0.25, seed: 41 });
  const g = ctx.createLinearGradient(box.x, 0, box.x + box.w, 0);
  g.addColorStop(0, rgba('#ffd8a0', 0.2));
  g.addColorStop(0.5, rgba('#000000', 0));
  g.addColorStop(1, rgba('#0a0c30', 0.55));
  ctx.fillStyle = g;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  // floodlight from below
  const v = ctx.createLinearGradient(0, bot, 0, top);
  v.addColorStop(0, rgba('#ffb060', 0.35));
  v.addColorStop(1, rgba('#ffb060', 0));
  ctx.fillStyle = v;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  // arched windows, lit
  const n = Math.max(2, Math.round(dw / 16));
  for (let i = 0; i < n; i++) {
    const wx = box.x + ((i + 0.5) * dw) / n;
    const ww = Math.min(7, dw / n - 5);
    const wy = top + (bot - top) * 0.3;
    const wh = (bot - top) * 0.45;
    const edge = Math.abs(wx - x) / (dw / 2);
    ctx.fillStyle = mix('#ffc870', '#7a5a50', edge * 0.6);
    ctx.beginPath();
    ctx.moveTo(wx - ww / 2, wy + wh);
    ctx.lineTo(wx - ww / 2, wy + ww / 2);
    ctx.arc(wx, wy + ww / 2, ww / 2, Math.PI, 0);
    ctx.lineTo(wx + ww / 2, wy + wh);
    ctx.closePath();
    ctx.fill();
    glowFast(ctx, wx, wy + wh * 0.5, ww * 1.6, '#ffc070', 0.2 * (1 - edge));
  }
  ctx.restore();
  // its cornice and the snow on it
  ctx.fillStyle = shade(col, -0.25);
  ctx.fillRect(box.x - 3, top - 3, dw + 6, 4);
  ctx.fillStyle = '#eef0fa';
  ctx.beginPath();
  ctx.ellipse(x, top - 3, dw / 2 + 4, 2.4, 0, Math.PI, TAU);
  ctx.fill();
}

/** The domed palace across the back of the square: two clusters of towers and onion domes either side of the doll
 *  (the near ones bigger), a long arcaded front between them with its windows lit, snow on every ledge. */
function domes(ctx: Ctx, r: R): void {
  // the long front of the arcade and the houses, far, across the whole back
  const fy = FAR - 2;
  const box = { x: 0, y: 150, w: W, h: fy - 150 };
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 176);
  ctx.lineTo(70, 176);
  ctx.lineTo(70, 160);
  ctx.lineTo(130, 160);
  ctx.lineTo(130, 172);
  ctx.lineTo(220, 172);
  ctx.lineTo(220, 150);
  ctx.lineTo(340, 150);
  ctx.lineTo(340, 170);
  ctx.lineTo(440, 170);
  ctx.lineTo(440, 158);
  ctx.lineTo(W, 158);
  ctx.lineTo(W, fy);
  ctx.lineTo(0, fy);
  ctx.closePath();
  ctx.clip();
  surface(ctx, r, box, '#a88a8a', { warm: '#ffd8b0', cool: '#3a3a6a', cells: 4, mottle: 0.3, strokes: 0.15, grain: 0.25, seed: 43 });
  ctx.fillStyle = rgba('#1a1a44', 0.35);
  ctx.fillRect(0, 150, W, fy - 150);
  // windows in rows, warm, a few dark; an arcade at the foot
  const rr = rng(77);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 46; i++) {
      const wx = 4 + i * 12.2;
      const wy = 164 + row * 18;
      if (rr() < 0.22) continue;
      ctx.fillStyle = rr() < 0.8 ? mix('#ffc878', '#ff9a50', rr()) : '#3a3050';
      ctx.fillRect(wx, wy, 5, 8);
      glowFast(ctx, wx + 2.5, wy + 4, 9, '#ffb060', 0.12);
    }
  }
  ctx.fillStyle = rgba('#1a0c10', 0.5);
  for (let i = 0; i < 30; i++) {
    const ax = 6 + i * 19;
    ctx.beginPath();
    ctx.moveTo(ax, fy);
    ctx.lineTo(ax, fy - 12);
    ctx.arc(ax + 6, fy - 12, 6, Math.PI, 0);
    ctx.lineTo(ax + 12, fy);
    ctx.fill();
  }
  ctx.restore();
  // snow along the roofline
  ctx.fillStyle = '#e8ecf8';
  for (const [x0, x1, y] of [
    [0, 70, 176],
    [70, 130, 160],
    [130, 220, 172],
    [220, 340, 150],
    [340, 440, 170],
    [440, W, 158],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x0, y + 1);
    for (let x = x0; x <= x1; x += 6) ctx.lineTo(x, y - 1.5 - Math.sin(x * 0.7) * 0.8);
    ctx.lineTo(x1, y + 2);
    ctx.closePath();
    ctx.fill();
  }
  // the towers and their domes: the left cluster, the right cluster; far ones first
  const T: [number, number, number, number, number, [string, string], 'stripes' | 'scales' | 'plain', string, number][] = [
    // x, drum top, drum width, dome width, dome height, colours, kind, drum colour, depth
    [160, 118, 30, 40, 50, ['#2a8a5a', '#f0d070'], 'stripes', '#c8a890', 0.8],
    [400, 112, 32, 42, 54, ['#2a5ab0', '#e8e0f0'], 'stripes', '#c8b0a0', 0.8],
    [40, 108, 44, 58, 70, ['#c82a2a', '#f4ecd8'], 'stripes', '#d8c0a8', 0.6],
    [100, 128, 36, 50, 58, ['#e8b030', '#a8781a'], 'scales', '#c8a890', 0.65],
    [500, 96, 48, 62, 78, ['#2a8a5a', '#e8c040'], 'scales', '#d8c0a8', 0.55],
    [452, 132, 34, 46, 56, ['#c82a2a', '#e8c040'], 'stripes', '#c8a890', 0.65],
  ];
  for (const [x, top, dw, bw, bh, cols, kind, dc, depth] of T) {
    drum(ctx, r, x, top, FAR - 40, dw, dc);
    dome(ctx, x, top - 2, bw, bh, cols, kind, depth);
  }
  // the dusk's air over the far ones
  const ha = ctx.createLinearGradient(0, 40, 0, FAR);
  ha.addColorStop(0, rgba('#6a6aa0', 0));
  ha.addColorStop(1, rgba('#8a7aa8', 0.18));
  ctx.fillStyle = ha;
  ctx.fillRect(0, 40, W, FAR - 40);
}

// ——— the stalls, the lamps, the square ———

/** A market stall: a little wooden chalet, its counter open and lit gold inside, a steep roof heavy with snow, a
 *  garland, goods on its shelves (`dolls`: rows of little nesting dolls). Front-on, at (x, base) `sw` wide. */
function stall(ctx: Ctx, r: R, x: number, base: number, sw: number, dolls: boolean): void {
  const h = sw * 0.62;
  const roof = sw * 0.42;
  const x0 = x - sw / 2;
  const top = base - h;
  // its body: dark stained boards, lit at the left by the lamps
  surface(ctx, r, { x: x0, y: top, w: sw, h }, '#5a3420', { warm: '#a86a3a', cool: '#2a1a20', cells: 3, mottle: 0.3, strokes: 0.4, grain: 0.3, seed: 51 });
  ctx.strokeStyle = rgba('#1a0c08', 0.5);
  ctx.lineWidth = 0.6;
  for (let bx = x0 + 4; bx < x0 + sw; bx += 5) {
    ctx.beginPath();
    ctx.moveTo(bx, top);
    ctx.lineTo(bx, base);
    ctx.stroke();
  }
  // the open counter: warm light inside, its shelves
  const ix = x0 + sw * 0.12;
  const iw = sw * 0.76;
  const iy = top + h * 0.18;
  const ih = h * 0.5;
  const g = ctx.createLinearGradient(0, iy, 0, iy + ih);
  g.addColorStop(0, '#ffd890');
  g.addColorStop(1, '#d87a30');
  ctx.fillStyle = g;
  ctx.fillRect(ix, iy, iw, ih);
  if (dolls) {
    // little nesting dolls in rows on the shelves, each a red or gold or blue body with a cream face
    for (let row = 0; row < 2; row++) {
      const sy = iy + ih * (0.48 + row * 0.42);
      ctx.fillStyle = rgba('#5a2a10', 0.8);
      ctx.fillRect(ix, sy, iw, 1.2);
      for (let i = 0; i < 9; i++) {
        const dx = ix + 4 + i * ((iw - 8) / 8);
        const ds = 3.2 - (i % 3) * 0.6;
        ctx.fillStyle = ['#c41e1e', '#e8a818', '#2a5ab0'][i % 3];
        ctx.beginPath();
        ctx.ellipse(dx, sy - ds * 1.2, ds, ds * 1.3, 0, 0, TAU);
        ctx.ellipse(dx, sy - ds * 2.9, ds * 0.72, ds * 0.72, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#fbe4cc';
        ctx.beginPath();
        ctx.arc(dx, sy - ds * 2.9, ds * 0.4, 0, TAU);
        ctx.fill();
      }
    }
  } else {
    // jars, loaves, mugs
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = ['#8a4a2a', '#c87a3a', '#e8d0a0', '#6a3a5a'][i % 4];
      ctx.fillRect(ix + 3 + i * (iw / 10), iy + ih * 0.55 - (i % 3), iw / 14, 5 + (i % 3));
    }
    ctx.fillStyle = rgba('#5a2a10', 0.8);
    ctx.fillRect(ix, iy + ih * 0.55 + 5, iw, 1.2);
  }
  // the counter board, its snow
  ctx.fillStyle = '#3a2014';
  ctx.fillRect(ix - 3, iy + ih, iw + 6, 4);
  ctx.fillStyle = '#eef0fa';
  ctx.fillRect(ix - 3, iy + ih - 1.5, iw + 6, 1.8);
  // the roof: steep, its eaves overhanging, thick snow on it with a soft edge hanging over
  ctx.fillStyle = '#2a1810';
  ctx.beginPath();
  ctx.moveTo(x0 - 6, top + 2);
  ctx.lineTo(x, top - roof);
  ctx.lineTo(x0 + sw + 6, top + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e4e8f6';
  ctx.beginPath();
  ctx.moveTo(x0 - 8, top + 1);
  ctx.lineTo(x, top - roof - 3);
  ctx.lineTo(x0 + sw + 8, top + 1);
  ctx.quadraticCurveTo(x0 + sw * 0.75, top + 5, x0 + sw * 0.5, top + 2);
  ctx.quadraticCurveTo(x0 + sw * 0.25, top + 6, x0 - 8, top + 1);
  ctx.closePath();
  ctx.fill();
  const sg = ctx.createLinearGradient(x0, 0, x0 + sw, 0);
  sg.addColorStop(0, rgba('#ffe0c0', 0.3));
  sg.addColorStop(0.5, rgba('#ffffff', 0));
  sg.addColorStop(1, rgba('#3a4a8a', 0.35));
  ctx.fillStyle = sg;
  ctx.fill();
  // icicles
  ctx.fillStyle = rgba('#dce8ff', 0.8);
  for (let i = 0; i < 6; i++) {
    const ix2 = x0 + 4 + r() * (sw - 8);
    ctx.beginPath();
    ctx.moveTo(ix2 - 1, top + 2);
    ctx.lineTo(ix2 + 1, top + 2);
    ctx.lineTo(ix2, top + 4 + r() * 5);
    ctx.fill();
  }
  // its light spilling out onto the snow in front
  glowFast(ctx, x, base + 4, sw * 0.8, '#ffb060', 0.3);
}

/** A string of lamps on a sagging wire. */
function lampString(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, sag: number, n: number): [number, number][] {
  ctx.strokeStyle = rgba('#0a0818', 0.8);
  ctx.lineWidth = 0.8;
  const at = (t: number): [number, number] => [lerp(x0, x1, t), lerp(y0, y1, t) + Math.sin(t * Math.PI) * sag];
  ctx.beginPath();
  for (let i = 0; i <= 30; i++) ctx.lineTo(...at(i / 30));
  ctx.stroke();
  const pts: [number, number][] = [];
  for (let i = 1; i < n; i++) pts.push(at(i / n));
  for (const [x, y] of pts) {
    glowFast(ctx, x, y + 2, 10, '#ffc070', 0.45);
    ctx.fillStyle = '#fff0c0';
    ctx.beginPath();
    ctx.arc(x, y + 2, 1.6, 0, TAU);
    ctx.fill();
  }
  return pts;
}

/** The stalls along the far side of the square, the shoppers among them (soft roster feet), the lamp strings across. */
function market(ctx: Ctx, r: R): void {
  stall(ctx, r, 52, FAR + 22, 92, true);
  stall(ctx, r, 150, FAR + 10, 66, false);
  stall(ctx, r, 412, FAR + 10, 66, false);
  stall(ctx, r, 510, FAR + 22, 92, false);
  lampString(ctx, -10, 196, 290, 214, 26, 14);
  lampString(ctx, 290, 214, W + 10, 190, 24, 13);
}

/** The square under snow: soft drifts in perspective (lit warm towards the lamps and stalls, blue in their lee), a ring
 *  of wet setts cleared round the drum and catching the warm light, trails of bare footprints (the market's shoppers)
 *  and a sled's runners crossing it, the lamps' and the stalls' pools of light, the snow's sparkle. */
function square(ctx: Ctx, r: R): void {
  const box = { x: 0, y: FAR - 2, w: W, h: H - FAR + 2 };
  const zOf = (y: number) => Math.max(1, (G.foot - G.horizon) / Math.max(1, y - G.horizon));
  const g = ctx.createLinearGradient(0, FAR, 0, H);
  g.addColorStop(0, '#a29ec4');
  g.addColorStop(0.35, '#8086b4');
  g.addColorStop(1, '#40467a');
  ctx.fillStyle = g;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  surface(ctx, r, box, '#8086b4', { over: true, warm: '#d8c4d8', cool: '#2a2e66', cells: 5, mottle: 0.3, strokes: 0.1, grain: 0.18, seed: 61 });
  // the drifts: long soft swells across the square, each lit on its near-the-lamps face and shaded in its lee,
  // flatter and closer together as they go back
  softly(ctx, box, (c) => {
    for (let i = 0; i < 46; i++) {
      const y = FAR + 6 + r() ** 1.15 * (H - FAR);
      const z = zOf(y);
      const len = (90 + r() * 160) / z;
      const x = r() * (W + 100) - 50;
      const th = (10 + r() * 10) / z;
      c.fillStyle = rgba('#e8d8e8', 0.22 + r() * 0.12);
      c.beginPath();
      c.ellipse(x, y - th * 0.4, len, th * 0.55, 0, 0, TAU);
      c.fill();
      c.fillStyle = rgba('#20245a', 0.16 + r() * 0.1);
      c.beginPath();
      c.ellipse(x + len * 0.15, y + th * 0.5, len * 0.9, th * 0.45, 0, 0, TAU);
      c.fill();
    }
  }, 0.25);
  // the drum's and the doll's long shadow laid across the snow to the right by the warm light on the left
  softly(ctx, box, (c) => {
    c.fillStyle = rgba('#1a1a48', 0.4);
    c.beginPath();
    c.moveTo(DX - 20, DRUM.foot + 10);
    c.lineTo(DX + 60, DRUM.foot - 12);
    c.lineTo(W + 40, DRUM.foot + 40);
    c.lineTo(W + 40, DRUM.foot + 110);
    c.closePath();
    c.fill();
  }, 0.2);
  // the ring of wet setts cleared round the drum (a narrow band, its edge banked with snow)
  const ring = (k: number) => {
    const p = new Path2D();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * TAU;
      const wob = 1 + (Math.sin(a * 5 + 1) * 0.012 + Math.sin(a * 11) * 0.008) * k;
      const px = DX + Math.cos(a) * DRUM.r * (1 + 0.22 * k) * wob;
      const py = DRUM.foot + 4 + Math.sin(a) * (DRUM.r * TILT + 14 * k) * wob;
      if (i) p.lineTo(px, py);
      else p.moveTo(px, py);
    }
    p.closePath();
    return p;
  };
  const outer = ring(1);
  ctx.save();
  ctx.clip(outer);
  ctx.fillStyle = '#3a3654';
  ctx.fillRect(DX - DRUM.r * 1.4, DRUM.foot - 50, DRUM.r * 2.8, 110);
  for (let row = 0; row < 9; row++) {
    const y = DRUM.foot - 30 + row * 6.5;
    const sw = 11;
    const sh = 5.5;
    for (let x = DX - DRUM.r * 1.3 + (row % 2) * 5; x < DX + DRUM.r * 1.3; x += sw) {
      ctx.fillStyle = mix('#4e4a6a', '#2a283e', r());
      ctx.beginPath();
      ctx.ellipse(x, y, sw * 0.46, sh * 0.44, 0, 0, TAU);
      ctx.fill();
      // the wet top catching the lamps on the left, the sky on the right
      ctx.fillStyle = x < DX ? rgba('#ffc890', 0.14 + 0.16 * r()) : rgba('#a8b8ff', 0.08 + 0.1 * r());
      ctx.beginPath();
      ctx.ellipse(x - 1, y - 1.2, sw * 0.28, sh * 0.16, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  // its banked edge: a soft lit lip of snow
  ctx.save();
  ctx.strokeStyle = rgba('#dcd8f0', 0.55);
  ctx.lineWidth = 3;
  ctx.filter = 'blur(1.2px)';
  ctx.stroke(outer);
  ctx.restore();
  // trails of bare footprints across the snow: toes and a ball and a heel each, alternating, in perspective
  const trail = (pts: [number, number][], sd: number) => {
    const rr = rng(sd);
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 18));
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const y = lerp(y0, y1, t);
        const z = zOf(y);
        const s = 24 / z;
        const side = (i * n + k) % 2 ? 1 : -1;
        const x = lerp(x0, x1, t) + side * s * 0.45;
        ctx.fillStyle = rgba('#262a60', 0.62);
        ctx.beginPath();
        ctx.ellipse(x, y, s * 0.3, s * 0.13, 0, 0, TAU);
        ctx.ellipse(x, y - s * 0.32, s * 0.2, s * 0.1, 0, 0, TAU);
        ctx.fill();
        for (let tq = 0; tq < 5; tq++) {
          ctx.beginPath();
          ctx.arc(x - s * 0.24 + tq * s * 0.12, y - s * 0.52 + (tq === 0 ? 0 : tq * 0.01 * s), s * (tq === 0 ? 0.075 : 0.05), 0, TAU);
          ctx.fill();
        }
        // (the lit rim of each print, towards the lamps)
        ctx.fillStyle = rgba('#f0e0e8', 0.25 + rr() * 0.1);
        ctx.fillRect(x - s * 0.3, y + s * 0.11, s * 0.5, Math.max(0.6, s * 0.04));
      }
    }
  };
  trail([[60, FAR + 30], [120, 340], [170, 400], [200, 470], [190, 560], [150, H + 10]], 3);
  trail([[500, FAR + 30], [450, 330], [420, 380], [400, 440], [330, 500], [300, H + 10]], 5);
  trail([[250, H + 10], [262, 540], [258, 490], [250, DRUM.foot + 26]], 7);
  // the sled's runners: two tracks from where it stands (the right, near) curving away to the right edge
  for (const off of [0, -10]) {
    ctx.strokeStyle = rgba('#262a60', 0.42);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(502, 552 + off);
    ctx.bezierCurveTo(545, 550 + off, 552, 530 + off * 0.8, W + 20, 512 + off * 0.6);
    ctx.stroke();
    ctx.strokeStyle = rgba('#eae4f4', 0.3);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(502, 554 + off);
    ctx.bezierCurveTo(545, 552 + off, 552, 532 + off * 0.8, W + 20, 514 + off * 0.6);
    ctx.stroke();
  }
  // the snow's sparkle: tiny glints where it catches a lamp
  for (let i = 0; i < 260; i++) {
    const y = FAR + 4 + r() * (H - FAR);
    ctx.fillStyle = rgba(r() < 0.5 ? '#ffffff' : '#ffe0b0', 0.25 + r() * 0.45);
    ctx.fillRect(r() * W, y, 1, 1);
  }
  // the lamps' pools and the stalls' light on the snow, warm
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, rx, a] of [
    [52, 540, 170, 0.24],
    [520, 560, 120, 0.14],
    [DX, DRUM.foot + 10, 230, 0.14],
    [60, FAR + 30, 110, 0.16],
    [500, FAR + 30, 110, 0.14],
  ] as [number, number, number, number][]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.32);
    glowFast(ctx, 0, 0, rx, '#ff9a50', a);
    ctx.restore();
  }
  ctx.restore();
  // calmer and deeper under the text, the near snow falling into the blue
  const ng = ctx.createLinearGradient(0, 450, 0, H);
  ng.addColorStop(0, rgba('#141838', 0));
  ng.addColorStop(1, rgba('#141838', 0.4));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 450, W, H - 450);
}

/** A street lamp at the left, near: an iron post up out of the card, its lantern lit, snow on its cap; and a brazier
 *  of chestnuts in the bottom left corner, its coals glowing. */
function lampPost(ctx: Ctx): void {
  // the lamp post at the right edge, near: iron, its lantern up in the band, snow on its arm
  const px = 520;
  const pg = ctx.createLinearGradient(px - 7, 0, px + 7, 0);
  pg.addColorStop(0, '#5a4a5a');
  pg.addColorStop(0.35, '#2a2030');
  pg.addColorStop(1, '#0a0810');
  ctx.fillStyle = pg;
  ctx.fillRect(px - 6, 120, 12, 470);
  ctx.fillRect(px - 11, 560, 22, 50);
  ctx.fillStyle = '#e8ecf8';
  ctx.fillRect(px - 11, 558, 22, 3);
  // its lantern: a glass box, the flame's glow, a peaked cap with snow
  ctx.fillStyle = '#1a1420';
  ctx.beginPath();
  ctx.moveTo(px - 18, 98);
  ctx.lineTo(px, 80);
  ctx.lineTo(px + 18, 98);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#eef0fa';
  ctx.beginPath();
  ctx.moveTo(px - 19, 97);
  ctx.lineTo(px, 78);
  ctx.lineTo(px + 19, 97);
  ctx.quadraticCurveTo(px, 92, px - 19, 97);
  ctx.fill();
  const lg = ctx.createLinearGradient(0, 98, 0, 124);
  lg.addColorStop(0, '#fff4c8');
  lg.addColorStop(1, '#ffb050');
  ctx.fillStyle = lg;
  ctx.fillRect(px - 12, 98, 24, 24);
  ctx.strokeStyle = '#1a1420';
  ctx.lineWidth = 2;
  ctx.strokeRect(px - 12, 98, 24, 24);
  ctx.beginPath();
  ctx.moveTo(px, 98);
  ctx.lineTo(px, 122);
  ctx.stroke();
  glowFast(ctx, px, 110, 90, '#ffb060', 0.35);
  glowFast(ctx, px, 110, 30, '#fff0c0', 0.5);
}

/** A child's sled left in the near snow at the right, loaded with a nest of little dolls roped on (red, gold, blue),
 *  snow on them, its runners' tracks behind it. */
function sled(ctx: Ctx): void {
  const x = 412;
  const y = 552;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.3, 1.3);
  ctx.translate(-x, -y);
  groundShadow(ctx, x + 14, y + 8, 84, 9, 0.5, '#101030');
  // the runners: bent wood curling up at the front (the left), iron shoes catching the lamp
  for (const [dy, a] of [
    [-10, 0.75],
    [0, 1],
  ] as [number, number][]) {
    ctx.strokeStyle = rgba('#3a2010', a);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 70, y + dy);
    ctx.lineTo(x - 50, y + dy);
    ctx.quadraticCurveTo(x - 76, y + dy, x - 72, y + dy - 22);
    ctx.stroke();
    ctx.strokeStyle = rgba('#c8c0d0', 0.6 * a);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 70, y + dy + 1.5);
    ctx.lineTo(x - 50, y + dy + 1.5);
    ctx.stroke();
  }
  // the deck: slats, lit on the left
  for (let i = 0; i < 5; i++) {
    const sx = x - 44 + i * 23;
    const g = ctx.createLinearGradient(sx, 0, sx + 20, 0);
    g.addColorStop(0, '#c88a4a');
    g.addColorStop(1, '#7a4a24');
    ctx.fillStyle = g;
    ctx.fillRect(sx, y - 24, 20, 10);
    ctx.strokeStyle = '#2a1408';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(sx, y - 24, 20, 10);
  }
  for (const lx of [x - 36, x + 48]) {
    ctx.fillStyle = '#4a2a14';
    ctx.fillRect(lx, y - 15, 4, 14);
  }
  // the little dolls: biggest at the back, each a lacquered body and head, a cream face, a highlight on the left
  const dolls: [number, number, string, string][] = [
    [x + 30, 1.0, '#2a5ab0', '#e8c040'],
    [x - 4, 0.82, '#e8a818', '#c4141a'],
    [x - 32, 0.66, '#c4141a', '#f0b42a'],
  ];
  for (const [dx, k, body, scarf] of dolls) {
    const by = y - 22;
    const bh = 46 * k;
    const bw = 20 * k;
    const g = ctx.createRadialGradient(dx - bw * 0.4, by - bh * 0.5, 1, dx, by - bh * 0.4, bw * 1.3);
    g.addColorStop(0, shade(body, 0.35));
    g.addColorStop(0.55, body);
    g.addColorStop(1, shade(body, -0.5));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(dx, by - bh * 0.32, bw, bh * 0.36, 0, 0, TAU);
    ctx.fill();
    const hg = ctx.createRadialGradient(dx - bw * 0.3, by - bh * 0.78, 1, dx, by - bh * 0.72, bw * 0.9);
    hg.addColorStop(0, shade(scarf, 0.35));
    hg.addColorStop(0.6, scarf);
    hg.addColorStop(1, shade(scarf, -0.5));
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(dx, by - bh * 0.74, bw * 0.72, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fbe4cc';
    ctx.beginPath();
    ctx.ellipse(dx, by - bh * 0.72, bw * 0.4, bw * 0.46, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2a1408';
    ctx.fillRect(dx - bw * 0.18, by - bh * 0.75, 1.2, 1.2);
    ctx.fillRect(dx + bw * 0.12, by - bh * 0.75, 1.2, 1.2);
    ctx.fillStyle = rgba('#e8384a', 0.6);
    ctx.fillRect(dx - bw * 0.06, by - bh * 0.64, bw * 0.12, 1);
    // snow on its head
    ctx.fillStyle = '#eef0fa';
    ctx.beginPath();
    ctx.ellipse(dx, by - bh * 0.74 - bw * 0.6, bw * 0.5, bw * 0.18, 0, 0, TAU);
    ctx.fill();
  }
  // the rope tying them on
  ctx.strokeStyle = '#d8c090';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - 46, y - 22);
  ctx.quadraticCurveTo(x, y - 40, x + 52, y - 22);
  ctx.stroke();
  // its pull rope trailing off in the snow
  ctx.strokeStyle = rgba('#d8c090', 0.8);
  ctx.beginPath();
  ctx.moveTo(x - 72, y - 22);
  ctx.bezierCurveTo(x - 100, y - 4, x - 120, y + 10, x - 150, y + 6);
  ctx.stroke();
  ctx.restore();
}

function brazier(ctx: Ctx, r: R): void {
  // the chestnut seller's brazier in the bottom left corner: a deep iron bowl on three legs, red coals heaped in it,
  // chestnuts on a grill over them, its glow on the snow (the flames and sparks are live)
  const bx = BRAZ.x;
  const by = BRAZ.y;
  groundShadow(ctx, bx + 8, by + 62, 52, 8, 0.5, '#0a0a20');
  ctx.lineCap = 'round';
  for (const [lx, a] of [
    [-30, 1],
    [30, 0.8],
    [4, 0.6],
  ] as [number, number][]) {
    ctx.strokeStyle = rgba('#1a1018', a);
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(bx + lx * 0.6, by + 20);
    ctx.quadraticCurveTo(bx + lx * 0.95, by + 42, bx + lx, by + 62);
    ctx.stroke();
  }
  // the bowl: its outside dark iron, lit warm on its left, its rim catching the fire
  const bowl = new Path2D();
  bowl.moveTo(bx - 44, by);
  bowl.quadraticCurveTo(bx - 40, by + 26, bx, by + 28);
  bowl.quadraticCurveTo(bx + 40, by + 26, bx + 44, by);
  bowl.closePath();
  const g = ctx.createLinearGradient(bx - 44, 0, bx + 44, 0);
  g.addColorStop(0, '#6a3a2a');
  g.addColorStop(0.3, '#3a2420');
  g.addColorStop(1, '#0e080c');
  ctx.fillStyle = g;
  ctx.fill(bowl);
  ctx.strokeStyle = '#0a0608';
  ctx.lineWidth = 1.2;
  ctx.stroke(bowl);
  // rivets round it
  ctx.fillStyle = rgba('#ffb070', 0.5);
  for (let i = 0; i < 7; i++) ctx.fillRect(bx - 36 + i * 12, by + 6 + Math.abs(i - 3) * 0.6, 1.4, 1.4);
  // the coals: deep red, hot spots
  const cg = ctx.createRadialGradient(bx, by, 2, bx, by, 42);
  cg.addColorStop(0, '#ffd070');
  cg.addColorStop(0.35, '#ff5a10');
  cg.addColorStop(0.75, '#8a1408');
  cg.addColorStop(1, '#3a0806');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.ellipse(bx, by, 43, 9, 0, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 30; i++) {
    const a = r() * TAU;
    const d = r() ** 0.6;
    ctx.fillStyle = r() < 0.6 ? rgba('#2a0806', 0.7) : rgba('#ffe090', 0.8);
    ctx.beginPath();
    ctx.ellipse(bx + Math.cos(a) * d * 38, by + Math.sin(a) * d * 7, 2 + r() * 3, 1 + r() * 1.5, 0, 0, TAU);
    ctx.fill();
  }
  // the grill over it and the chestnuts on it, scored, shining
  ctx.strokeStyle = '#1a1018';
  ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(bx + i * 11 - 6, by - 5);
    ctx.lineTo(bx + i * 11 + 6, by + 5);
    ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const cx = bx - 28 + (i % 5) * 14 + (i > 4 ? 7 : 0);
    const cy = by - 2 + (i > 4 ? 4 : -2);
    const ng = ctx.createRadialGradient(cx - 1.5, cy - 2, 0.5, cx, cy, 6);
    ng.addColorStop(0, '#c87a4a');
    ng.addColorStop(0.5, '#6a2a14');
    ng.addColorStop(1, '#2a0c06');
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 5.5, 4.2, 0.3, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#f0d8b0', 0.7);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy - 2);
    ctx.lineTo(cx + 2, cy + 1);
    ctx.stroke();
  }
  // a paper cone of them on the bowl's edge
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.moveTo(bx + 40, by - 2);
  ctx.lineTo(bx + 56, by - 22);
  ctx.lineTo(bx + 66, by - 12);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, bx, by - 8, 110, '#ff7020', 0.3);
  ctx.restore();
}

/** The granite drum the doll stands on: rough dressed stone in courses, its top snowed over round the doll's base, its
 *  near face lit warm on the left and blue on the right, its shadow on the snow. */
function drumStone(ctx: Ctx, r: R): void {
  const { y, r: rr, foot } = DRUM;
  const ry = rr * TILT;
  groundShadow(ctx, DX + 30, foot + 4, rr * 1.35, 20, 0.5, '#101030');
  const body = new Path2D();
  body.moveTo(DX - rr, y);
  body.lineTo(DX - rr, foot);
  body.ellipse(DX, foot, rr, ry, 0, Math.PI, 0, true);
  body.lineTo(DX + rr, y);
  body.ellipse(DX, y, rr, ry, 0, 0, Math.PI);
  body.closePath();
  const box = { x: DX - rr, y: y - ry, w: rr * 2, h: foot + ry - y + ry };
  ctx.save();
  ctx.clip(body);
  surface(ctx, r, box, '#8a8494', { warm: '#d8b8a8', cool: '#3a3a60', cells: 3, mottle: 0.4, strokes: 0.2, grain: 0.35, seed: 71 });
  texture(ctx, 'stone', 'alpha', box, { scale: 50, alpha: 0.5, form: 'cyl' });
  bump(ctx, 'stone', 'alpha', box, { scale: 50, alpha: 0.4, light: [-0.8, -0.5] });
  const g = ctx.createLinearGradient(DX - rr, 0, DX + rr, 0);
  g.addColorStop(0, rgba('#ffc890', 0.3));
  g.addColorStop(0.3, rgba('#ffc890', 0.05));
  g.addColorStop(0.7, rgba('#101840', 0.35));
  g.addColorStop(1, rgba('#080c28', 0.7));
  ctx.fillStyle = g;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  // the courses: joints curving round it, blocks staggered
  ctx.strokeStyle = rgba('#1a1a30', 0.55);
  ctx.lineWidth = 1;
  for (const cy of [y + 22, y + 46]) {
    ctx.beginPath();
    ctx.ellipse(DX, cy, rr, ry, 0, 0, Math.PI);
    ctx.stroke();
  }
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * ((i + (row % 2) * 0.5 + 0.5) / 7);
      const jx = DX + Math.cos(a) * rr;
      const jy = y + row * 24 + Math.sin(a) * ry;
      ctx.beginPath();
      ctx.moveTo(jx, jy + 2);
      ctx.lineTo(jx, jy + 22);
      ctx.stroke();
    }
  }
  // a carved band and a little plaque with a slice on it
  ctx.restore();
  // its top: snow heaped round the doll's base, lit by the lamps
  const tg = ctx.createLinearGradient(DX - rr, 0, DX + rr, 0);
  tg.addColorStop(0, '#f8e8e0');
  tg.addColorStop(0.5, '#d8d8f0');
  tg.addColorStop(1, '#8a90c0');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.ellipse(DX, y, rr + 2, ry + 1, 0, 0, TAU);
  ctx.fill();
  // the snow's lip hanging over the edge
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI * (i / 40);
    ctx.lineTo(DX + Math.cos(a) * (rr + 2), y + Math.sin(a) * (ry + 1) + 3 + Math.sin(i * 1.7) * 1.4);
  }
  for (let i = 40; i >= 0; i--) {
    const a = Math.PI * (i / 40);
    ctx.lineTo(DX + Math.cos(a) * (rr + 2), y + Math.sin(a) * (ry + 1) - 1);
  }
  ctx.fill();
  // the snow's front edge, crisp: lit warm on the left, cool on the right
  const eg = ctx.createLinearGradient(DX - rr, 0, DX + rr, 0);
  eg.addColorStop(0, rgba('#fff4e8', 0.95));
  eg.addColorStop(0.6, rgba('#e8e8ff', 0.6));
  eg.addColorStop(1, rgba('#a8b0e0', 0.3));
  ctx.strokeStyle = eg;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(DX, y + 1, rr + 2, ry + 1, 0, 0.05, Math.PI - 0.05);
  ctx.stroke();
  // the doll's contact: a ring of shade where it presses into the snow
  ctx.fillStyle = rgba('#3a3060', 0.5);
  ctx.beginPath();
  ctx.ellipse(DX + 6, y + 2, 76, 76 * TILT, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#1a1438', 0.6);
  ctx.beginPath();
  ctx.ellipse(DX + 3, y + 1, 72, 72 * TILT, 0, 0, TAU);
  ctx.fill();
}

// ——— the doll's bottom half (still) ———

function dollBottom(ctx: Ctx): void {
  const res = Math.max(1, ctx.getTransform().a || 1);
  const im = dollImg(decor(true), true, 'bottom', 0, res);
  ctx.drawImage(im.c, DX - im.ox / res, D_TOP - im.oy / res, im.c.width / res, im.c.height / res);
}

// ——— the live parts: the small doll, the top half at its twists, Bob ———

const TWISTS = 5;
const TWIST_MAX = 0.62;
interface Parts {
  inner: { c: HTMLCanvasElement; ox: number; oy: number };
  tops: { c: HTMLCanvasElement; ox: number; oy: number }[];
  grip: LitFoot;
}
const partsC = C.slot<Parts>();

const BOB_LIGHT: FootLight = {
  key: { from: [-0.8, -0.3], lit: '#ffdcb8', shade: '#44447e' },
  bounce: { col: '#ffc890', a: 0.3, h: 0.3 },
  rims: [
    { from: [1, -0.1], col: '#a8c0ff', w: 3, soft: 1.5, a: 0.6 },
    { from: [-1, 0.2], col: '#ffc888', w: 3, soft: 1.5, a: 0.75 },
  ],
  fade: [580, 500],
};
const BOB_W = 132;

function* partsSteps(res = 1): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  // (the paintings are let go once the dolls are lacquered: only the dolls are kept)
  const small = decor(false);
  yield;
  const inner = dollImg(small, false, 'whole', 0, res);
  yield;
  const big = decor(true);
  yield;
  const tops: Parts['tops'] = [];
  for (let i = 0; i < TWISTS; i++) {
    tops.push(dollImg(big, true, 'top', (i / (TWISTS - 1)) * TWIST_MAX, res));
    yield;
  }
  const grip = yield* litFootSteps('bob', STANCES.sneak.pose, BOB_W, { leg: 330, light: BOB_LIGHT, res });
  return (partsC.v = { inner, tops, grip });
}
function partsAt(res = 1): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps(res);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The beats (seconds): Bob comes down, taps twice, twists the top half round, lifts it off and swings it aside; the
 *  small doll hops up and stands beaming; it sinks back; he swings the top back over, sets it down, twists it shut
 *  and lifts away. */
const B = { land: 0.85, tap: 1.35, twist0: 1.4, twist1: 2.1, up0: 2.15, up1: 2.6, aside0: 2.6, aside1: 3.15, hop: 3.1, sink0: 5.7, sink1: 6.0, back0: 6.02, back1: 6.45, down0: 6.45, down1: 6.8, shut0: 6.85, shut1: 7.3, away0: 7.35, away1: 7.98 };
/** The top half lifted clear (up), then swung aside to the left and a little down, hanging from his toes. */
const UP = 62;
const ASIDE = { x: -150, y: 76, tilt: 0.12 };
/** How far the small doll rises out of the big one's bottom half while it beams. */
const RISE = 76;

interface Pose {
  /** Bob's sole above where he stands on the top half's head (coming and going), his lean, his grip. */
  footUp: number;
  tilt: number;
  /** The top half: its head's offset from where it sits, its twist (0…1), its swing. */
  lx: number;
  ly: number;
  twist: number;
  lidTilt: number;
  /** Off the bottom half at all (0…1). */
  open: number;
  /** The small doll: how far it has risen, squash, rock; the light from it (0…1). */
  rise: number;
  sq: number;
  rock: number;
  beam: number;
}

function poseAt(t: number): Pose {
  // Bob coming down out of the sky and going back up
  const come = 1 - sstep(0, B.land, t);
  const go = sstep(B.away0, B.away1, t);
  let footUp = (come * come + go * go) * 380;
  // the taps: two little lifts
  const tp = (t - B.land) / (B.tap - B.land);
  if (tp > 0 && tp < 1) footUp += Math.abs(Math.sin(tp * Math.PI * 2)) * 9;
  // (a landing's give)
  if (t > B.land && t < B.land + 0.2) footUp -= Math.sin(((t - B.land) / 0.2) * Math.PI) * 3;
  const tw = sstep(B.twist0, B.twist1, t) * (1 - sstep(B.shut0, B.shut1, t));
  const up = sstep(B.up0, B.up1, t) * (1 - sstep(B.down0, B.down1, t));
  const aside = sstep(B.aside0, B.aside1, t) * (1 - sstep(B.back0, B.back1, t));
  // (it swings over in an arc; held aside it sways a little on his toes; it lands with a bump)
  const arc = Math.sin(aside * Math.PI) * 14;
  const held = Math.sin((t - B.aside1) * w(2.4)) * sstep(B.aside1, B.aside1 + 0.3, t) * (1 - sstep(B.back0 - 0.4, B.back0, t));
  const land = t > B.down1 && t < B.down1 + 0.25 ? Math.sin(((t - B.down1) / 0.25) * Math.PI) * 2.5 : 0;
  const lx = ASIDE.x * aside;
  const ly = -UP * up + ASIDE.y * aside - arc + held * 1.5 + land;
  // the twist turns his foot with it (screwing it round), and back when he shuts it
  const tw1 = (t - B.twist0) / (B.twist1 - B.twist0);
  const tw2 = (t - B.shut0) / (B.shut1 - B.shut0);
  const screw = tw1 > 0 && tw1 < 1 ? Math.sin(tw1 * Math.PI) * 0.1 : tw2 > 0 && tw2 < 1 ? -Math.sin(tw2 * Math.PI) * 0.1 : 0;
  const lidTilt = ASIDE.tilt * aside + held * 0.03;
  // the small doll: a hop for joy as the top swings clear (stretched going up, squashed landing), up and beaming,
  // rocking, then sinking back
  const hp = (t - B.hop) / 0.5;
  const riseK = sstep(B.hop, B.hop + 0.3, t) * (1 - sstep(B.sink0, B.sink1, t));
  const bump = hp > 0 && hp < 1 ? Math.sin(hp * Math.PI) * 26 : 0;
  const sq = hp > 0 && hp < 0.6 ? 1 + 0.07 * Math.sin((hp / 0.6) * Math.PI) : hp >= 0.85 && hp < 1.35 ? 1 - Math.sin(((hp - 0.85) / 0.5) * Math.PI) * 0.07 : 1;
  const beam = sstep(B.up0 + 0.2, B.up1, t) * (1 - sstep(B.sink0, B.back0, t));
  const rock = Math.sin((t - B.hop - 0.7) * w(3.2)) * 0.05 * sstep(B.hop + 0.7, B.hop + 1, t) * (1 - sstep(B.sink0 - 0.4, B.sink0, t));
  return { footUp, tilt: screw, lx, ly, twist: tw, lidTilt, open: up, rise: riseK * RISE + bump, sq, rock, beam };
}

/** The front arc of the seam (the bottom half's lip nearest us): the small doll shows only above it. */
function aboveSeam(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(0, -60);
  ctx.lineTo(W, -60);
  ctx.lineTo(W, SEAM);
  ctx.lineTo(DX + R_SEAM, SEAM);
  ctx.ellipse(DX, SEAM, R_SEAM - 1, (R_SEAM - 1) * TILT, 0, 0, Math.PI);
  ctx.lineTo(0, SEAM);
  ctx.closePath();
}

/** The live scene at t (also the still's moment): the warm light out of the open doll, the small doll, the top half,
 *  Bob, the snow and the sparkles. */
function scene(ctx: Ctx, t: number): void {
  const P = partsAt();
  const p = poseAt(t);
  const innerTop = INNER.base - D_H * INNER.k;
  // the light out of the opening: warm, beaming up
  if (p.open > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const a = p.open * (0.3 + p.beam * 0.4);
    ctx.translate(DX, SEAM);
    ctx.scale(1, 0.75);
    glowFast(ctx, 0, -70, 170, '#ffc060', a * 0.42);
    ctx.restore();
  }
  // the small doll (only while the top is off it), its beam a halo of warm light behind it
  if (p.open > 0.02) {
    if (p.beam > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, DX, innerTop + 20 - p.rise, 130, '#ffd890', 0.22 * p.beam);
      // the hop's burst: a flash and soft rays of warm light fanning out behind it, turning a little as they fade
      const kf = (t - B.hop) / 1.1;
      if (kf > 0 && kf < 1) {
        const f = (1 - kf) * (1 - kf);
        glowFast(ctx, DX, innerTop + 30 - p.rise, 120 + kf * 90, '#fff0b8', 0.55 * f);
        ctx.translate(DX, innerTop + 40 - p.rise);
        ctx.rotate(kf * 0.25);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          const len = 90 + kf * 120 + (i % 2) * 30;
          ctx.fillStyle = rgba('#ffe0a0', 0.22 * f);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a - 0.07) * len, Math.sin(a - 0.07) * len);
          ctx.lineTo(Math.cos(a + 0.07) * len, Math.sin(a + 0.07) * len);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
      // its light on the drum's snow and the square round it
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(DX, DRUM.y + 4);
      ctx.scale(1, TILT * 1.2);
      glowFast(ctx, 0, 0, 170, '#ffc070', 0.2 * p.beam + 0.25 * (kf > 0 && kf < 1 ? (1 - kf) : 0));
      ctx.restore();
    }
    ctx.save();
    aboveSeam(ctx);
    ctx.clip();
    const baseY = INNER.base - p.rise;
    ctx.translate(DX, baseY);
    ctx.rotate(p.rock);
    ctx.scale(2 - p.sq, p.sq);
    ctx.translate(0, -(INNER.base - innerTop));
    ctx.drawImage(P.inner.c, -P.inner.ox, -P.inner.oy);
    ctx.restore();
    // its three slices glinting: four-point twinkles round them while it beams
    if (p.beam > 0.01) {
      const py = INNER.base - p.rise - (D_H - 112) * INNER.k + 18;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const ph = ((t / LOOP) * 6 + i / 4) % 1;
        const a = Math.sin(ph * Math.PI) * p.beam;
        if (a < 0.05) continue;
        const gx = DX + [-44, 42, -30, 34][i];
        const gy = py + [-8, -4, 26, 30][i];
        const sz = 1.5 + a * 3.5;
        ctx.fillStyle = rgba('#ffe8a0', a * 0.85);
        ctx.fillRect(gx - sz, gy - 0.6, sz * 2, 1.2);
        ctx.fillRect(gx - 0.6, gy - sz, 1.2, sz * 2);
      }
      ctx.restore();
    }
  }
  // the open shell's lip glowing warm with the light inside while it beams
  if (p.open > 0.02 && p.beam > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#ffc870', 0.45 * p.beam);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(DX, SEAM, R_SEAM - 2, (R_SEAM - 2) * TILT, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }
  // the top half, lifted, swung and twisted, hanging from his toes (it turns about its head's top)
  const ti = Math.round(p.twist * (TWISTS - 1));
  const top = P.tops[Math.max(0, Math.min(TWISTS - 1, ti))];
  const hx = DX + p.lx;
  const hy = D_TOP + p.ly;
  if (p.lx < -4) {
    // (its shadow on the snow beyond, soft)
    groundShadow(ctx, hx + 20, FAR + 40, 70, 8, 0.18 * (-p.lx / -ASIDE.x), '#141838');
  }
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(p.lidTilt);
  ctx.drawImage(top.c, -top.ox, -top.oy);
  ctx.restore();
  // Bob on its head
  // (his toes' shadow on the doll's head, as he comes down onto it)
  const near = sat(1 - p.footUp / 40);
  if (near > 0.01) {
    ctx.fillStyle = rgba('#2a0a10', 0.35 * near);
    ctx.beginPath();
    ctx.ellipse(hx + 8, hy + 6, 34 - near * 6, 6, p.lidTilt, 0, TAU);
    ctx.fill();
  }
  drawLitFoot(ctx, P.grip, { ...STANCES.sneak, tilt: p.tilt + p.lidTilt, lift: 0 }, hx + 4, hy + 10 - p.footUp, BOB_W);
  // a puff of snow off the doll's head where he lands, and off the seam where the top comes back down
  for (const [t0, y0] of [
    [B.land, D_TOP + 6],
    [B.down1, SEAM],
  ] as [number, number][]) {
    const k = (t - t0) / 0.7;
    if (k <= 0 || k >= 1) continue;
    ctx.fillStyle = rgba('#eef0ff', 0.7 * (1 - k));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const d = 10 + k * 46;
      ctx.beginPath();
      ctx.arc(DX + Math.cos(a) * d * 1.4, y0 + Math.sin(a) * d * 0.35 - k * 10, 2.2 * (1 - k * 0.5), 0, TAU);
      ctx.fill();
    }
  }
  // the hop's burst: sparkles and a ring of warm light thrown out as the small doll jumps
  const kb = (t - B.hop) / 0.9;
  if (kb > 0 && kb < 1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#ffe0a0', 0.32 * (1 - kb));
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(DX, SEAM, 60 + kb * 140, (60 + kb * 140) * TILT, 0, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + 0.3;
      const d = 30 + kb * (90 + (i % 3) * 30);
      const sx = DX + Math.cos(a) * d;
      const sy = innerTop + 40 + Math.sin(a) * d * 0.7 - kb * 20;
      const s = 4 * (1 - kb);
      ctx.fillStyle = rgba('#fff4c8', 0.9 * (1 - kb));
      ctx.fillRect(sx - s, sy - 0.5, s * 2, 1);
      ctx.fillRect(sx - 0.5, sy - s, 1, s * 2);
    }
    ctx.restore();
  }
}

/** The snow falling: three depths, each flake a whole number of falls a loop (seamless), drifting. */
const FLAKES = Array.from({ length: 90 }, (_, i) => {
  const r = rng(900 + i);
  const d = i % 3;
  return { x: r() * W, y: r(), d, laps: [1, 2, 3][d], ph: r() * TAU, s: [1.1, 1.8, 2.8][d] };
});
function snow(ctx: Ctx, t: number): void {
  // (one path a depth, its colour set once)
  for (let d = 0; d < 3; d++) {
    ctx.fillStyle = rgba('#f4f4ff', 0.45 + d * 0.2);
    ctx.beginPath();
    for (const f of FLAKES) {
      if (f.d !== d) continue;
      const y = (((f.y + (t / LOOP) * f.laps) % 1) + 1) % 1;
      const yy = -10 + y * (H + 20);
      const x = f.x + Math.sin(t * w(0.8 + f.d * 0.4) + f.ph) * (6 + f.d * 4) + y * 30;
      const xx = ((x % W) + W) % W;
      ctx.moveTo(xx + f.s, yy);
      ctx.arc(xx, yy, f.s, 0, TAU);
    }
    ctx.fill();
  }
}

/** The lamps' flicker and the brazier's glow breathing (whole cycles a loop). */
function lamps(ctx: Ctx, t: number): void {
  const { x: bx, y: by } = BRAZ;
  // the brazier's smoke: soft wisps rising and leaning off to the right, each a whole number of rises a loop
  for (let i = 0; i < 4; i++) {
    const k = ((t / LOOP) * 2 + i / 4) % 1;
    const sx = bx - 6 + i * 4 + k * 40 + Math.sin(k * 5 + i) * 6;
    const sy = by - 14 - k * 110;
    ctx.fillStyle = rgba('#b8b0c8', 0.16 * Math.sin(k * Math.PI));
    ctx.beginPath();
    ctx.ellipse(sx, sy, 7 + k * 16, 5 + k * 10, 0.4, 0, TAU);
    ctx.fill();
  }
  // its flames: low tongues licking up off the coals, each on its own flicker
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const fx = bx - 28 + i * 11;
    const h = 10 + 7 * (0.5 + 0.5 * Math.sin(t * w(6 + i * 1.3) + i * 2)) + 4 * Math.sin(t * w(11 + i) + i);
    const sway = Math.sin(t * w(4 + i * 0.7) + i) * 3;
    // (flat fills: an orange tongue and a hot yellow core, no gradient a frame)
    ctx.fillStyle = rgba('#ff6a18', 0.45);
    ctx.beginPath();
    ctx.moveTo(fx - 5, by - 2);
    ctx.quadraticCurveTo(fx - 4 + sway * 0.3, by - 2 - h * 0.6, fx + sway, by - 2 - h);
    ctx.quadraticCurveTo(fx + 4 + sway * 0.3, by - 2 - h * 0.6, fx + 5, by - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#ffd060', 0.6);
    ctx.beginPath();
    ctx.moveTo(fx - 2.5, by - 2);
    ctx.quadraticCurveTo(fx - 2 + sway * 0.2, by - 2 - h * 0.35, fx + sway * 0.5, by - 2 - h * 0.55);
    ctx.quadraticCurveTo(fx + 2 + sway * 0.2, by - 2 - h * 0.35, fx + 2.5, by - 2);
    ctx.closePath();
    ctx.fill();
  }
  // its glow breathing on the snow and the feet beside it; the lantern's flicker; the floodlights on the domes
  glowFast(ctx, bx, by - 6, 90, '#ff7020', 0.12 + 0.06 * Math.sin(t * w(5.3)) + 0.04 * Math.sin(t * w(9.1)));
  ctx.save();
  ctx.translate(bx + 30, by + 40);
  ctx.scale(1, 0.3);
  glowFast(ctx, 0, 0, 150, '#ff7a30', 0.1 + 0.05 * Math.sin(t * w(5.3)));
  ctx.restore();
  glowFast(ctx, 520, 110, 46, '#ffc070', 0.08 + 0.04 * Math.sin(t * w(7.2)));
  ctx.restore();
  // sparks off the brazier
  for (let i = 0; i < 7; i++) {
    const k = ((t / LOOP) * (3 + (i % 3)) + i * 0.17) % 1;
    const x = bx - 20 + i * 7 + Math.sin(k * 6 + i) * 8 + k * 14;
    const y = by - 6 - k * 100;
    ctx.fillStyle = rgba('#ffc060', 0.85 * (1 - k));
    ctx.fillRect(x, y, 1.6, 1.6);
  }
}

const STILL_T = 4.3;

export const SECOND_OVEN_CARD: CardSceneSpec = {
  id: 'secondoven',
  frame: 'full',
  motion: 'tilt',
  focus: { x: DX, y: 196, r: 104 },
  // (the list row: the small doll beaming, the top half swung aside on Bob's toes)
  row: { x: 50, y: 40, w: 350, h: 230 },
  budget: 4.75 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'sky', depth: 1, box: { x: 0, y: 0, w: W, h: FAR + 4 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'domes', depth: 1, box: { x: 0, y: 30, w: W, h: FAR - 28 }, draw: (ctx, r) => domes(ctx, r) },
    { id: 'square', depth: 0.65, box: { x: 0, y: FAR - 4, w: W, h: H - FAR + 4 }, draw: (ctx, r) => square(ctx, r) },
    { id: 'market', depth: 0.65, box: { x: 0, y: 150, w: W, h: 160 }, draw: (ctx, r) => market(ctx, r) },
    { id: 'drum', depth: 0.45, box: { x: DX - 190, y: DRUM.y - 40, w: 380, h: DRUM.foot - DRUM.y + 70 }, draw: (ctx, r) => drumStone(ctx, r) },
    { id: 'doll', depth: 0.45, box: { x: DX - 100, y: SEAM - 30, w: 200, h: D_BASE - SEAM + 60 }, draw: (ctx) => dollBottom(ctx) },
    { id: 'post', depth: 0.3, box: { x: 490, y: 70, w: 70, h: H - 70 }, draw: (ctx) => lampPost(ctx) },
    { id: 'sled', depth: 0.26, box: { x: 170, y: 470, w: 380, h: 120 }, draw: (ctx) => sled(ctx) },
    { id: 'brazier', depth: 0.28, box: { x: 0, y: 340, w: 200, h: 220 }, draw: (ctx, r) => brazier(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.4, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => {
        scene(ctx, STILL_T);
        lamps(ctx, STILL_T);
        snow(ctx, STILL_T);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#ffd8b0', 0.04, { warm: '#ffc890', cool: '#4a5ab0', a: 0.12 }),
  shade: cardVignette({ frame: 'full' }, 0.4, '#0a0c24', 0.5),
};

registerCardScene(SECOND_OVEN_CARD, (k) => {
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
      scene(ctx, t);
      lamps(ctx, t);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.2));
      snow(ctx, t);
      ctx.restore();
    },
  };
});
