// Pizza Box Lid's card (Common: a still; Common batch 18, the gate's BL1, the snap-back). The card knocks a foot back
// when it stomps, so the picture is the knock: on a parked car's roof at night, under a street lamp, a pizza box's lid
// has sprung up like a trap and batted a stomping foot away. The lid stands open, still quivering; the foot (the game's
// roster foot, Pedicure Patty, front-on) is flung back off it, toes splayed, a cardboard WHAP star where they met.
//
// Lit with the kit's lighting pass (keyLight): the one light is the street lamp at the upper left, warm sodium gold.
// Its cone comes down from above left onto the box: the lid's inside face takes it full (falling off to the right and
// down), the pizza in the box and the foot's near side catch it, and it pools on the car's glossy teal roof round the
// box. The rest of the street is in the night's cool dark; the moon's pale rim down the far sides.
//
// Far to near: the night sky (stars, the moon); a terrace across the street (brick, a few lit windows, chimneys), the
// lamp post and its lantern; the car's roof (glossy teal paint, the lamp's hot streak and the box mirrored in it, roof
// rails, the windscreen's top edge at the bottom), the box traced pixel by pixel with march.ts as solids, every edge
// inked (the base, its printed front, the pizza inside, the open lid with its tuck flap and its corrugated edge); the
// foot, tipped back and whole in the frame, a rolled jeans cuff at her ankle and a short stub of her jeans over it
// fading into the night's dark well inside the frame (no leg from the top edge); then crisp devices: the lid's quiver
// lines, the foot's flight arcs, the WHAP star and kraft scraps.
//
// Scale: the box and the lid about four fifths of the clear band's height; the foot about 106 across.

import { type CardSceneSpec } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFoot, terminatorOn } from '../../art/scene/litFoot';
import { type Sample, type V3, camera, dot, march, norm, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0c0a14';
const C = cardCache('boxlid');
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

// ——— the camera (world units: z up, y away from us; the roof at z = 0) ———

const CAM = camera({ cx: 262, cy: 246, k: 770, pitch: 0.2, dist: 6.5 });
const EYE = CAM.eye;

/** The lamp's light (where it shines from: higher than its lantern is drawn, so its cone falls from above left). */
const LAMP: V3 = [-1.7, -2.2, 2.6];
/** The lantern on the card, and its glass's bottom (where the cone starts). */
const LANTERN = { x: 92, y: 34 };
/** The moon's cool rim, from behind on the right. */
const MOON = norm([0.7, 0.6, 0.5]);

// ——— the box ———

/** The base: its middle's x, its half-width and half-depth, its height, the board's thickness. */
const XC = -0.56;
const HX = 0.7;
const HY = 0.7;
const BH = 0.19;
const T = 0.034;
/** The lid: open past upright (radians from shut), its length (the box's depth), the tuck flap's length. */
const OPEN = 1.98;
const LEN = HY * 2;
const FLAP = 0.17;
/** The lid's frame at its hinge (the base's back top edge): along it towards its free edge, and its inside's normal. */
const HINGE: V3 = [XC, HY, BH];
const LA: V3 = [0, -Math.cos(OPEN), Math.sin(OPEN)];
const LN: V3 = [0, -Math.sin(OPEN), -Math.cos(OPEN)];
/** The pizza in the base: its middle and radius. */
const PZ: V3 = [XC, -0.02, T];
const PR = 0.6;

/** A box's distance (its half sizes, rounded by r). */
function boxD(x: number, y: number, z: number, bx: number, by: number, bz: number, r = 0): number {
  const qx = Math.abs(x) - bx + r;
  const qy = Math.abs(y) - by + r;
  const qz = Math.abs(z) - bz + r;
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}

/** The lid's own coordinates of a point: across (from the box's middle), along (from the hinge), out of its inside. */
function lidUV(p: V3): [number, number, number] {
  const qx = p[0] - HINGE[0];
  const qy = p[1] - HINGE[1];
  const qz = p[2] - HINGE[2];
  return [qx, qy * LA[1] + qz * LA[2], qy * LN[1] + qz * LN[2]];
}

function baseD(p: V3): number {
  const x = p[0] - XC;
  const outer = boxD(x, p[1], p[2] - BH / 2, HX, HY, BH / 2, 0.012);
  const inner = boxD(x, p[1], p[2] - BH / 2 - T, HX - T, HY - T, BH / 2);
  return Math.max(outer, -inner);
}

function lidD(p: V3): number {
  const [u, a, n] = lidUV(p);
  // the board bowed a little by the snap (its middle pushed out towards us)
  const bow = 0.05 * Math.sin((Math.PI * Math.min(LEN, Math.max(0, a))) / LEN) * (1 - (u / HX) ** 2 * 0.5);
  const slab = boxD(u, a - LEN / 2, n - bow + T / 2, HX, LEN / 2, T / 2, 0.008);
  const flap = boxD(u, a - LEN + T / 2, n - FLAP / 2, HX - 0.05, T / 2, FLAP / 2, 0.006);
  return Math.min(slab * 0.8, flap);
}

function pizzaD(p: V3): number {
  const x = p[0] - PZ[0];
  const y = p[1] - PZ[1];
  const z = p[2] - PZ[2];
  const r = len2(x, y);
  const disc = Math.max(r - PR, Math.abs(z - 0.02) - 0.02);
  const crust = len2(r - PR + 0.05, z - 0.045) - 0.055;
  return Math.min(disc, crust);
}

/** The parts: 1 the base, 2 the pizza's top, 3 its crust, 4 the lid, 5 the flap. partAt writes the nearest's distance
 *  and id into D (no array a march step). */
const D = [0, 0];
function partAt(p: V3): void {
  const b = baseD(p);
  const l = lidD(p);
  let d = b;
  let id = 1;
  if (l < d) {
    d = l;
    id = 4;
  }
  // the pizza only inside the base
  if (p[2] < 0.14 && Math.abs(p[0] - XC) < HX && Math.abs(p[1]) < HY) {
    const z = pizzaD(p);
    if (z < d) {
      d = z;
      id = 2;
    }
  }
  D[0] = d;
  D[1] = id;
}
const sdf = (p: V3): number => {
  partAt(p);
  return D[0];
};

/** A part's normal, from its own distance (four samples). */
function partNormal(f: (p: V3) => number, p: V3, e = 0.0015): V3 {
  const a = f([p[0] + e, p[1] - e, p[2] - e]);
  const b = f([p[0] - e, p[1] - e, p[2] + e]);
  const c = f([p[0] - e, p[1] + e, p[2] - e]);
  const d = f([p[0] + e, p[1] + e, p[2] + e]);
  return norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
}

/** The lamp's light at p: its direction, and its strength (falling off with distance and towards the cone's edge). */
function lampAt(p: V3): [V3, number] {
  const dx = LAMP[0] - p[0];
  const dy = LAMP[1] - p[1];
  const dz = LAMP[2] - p[2];
  const l = len3(dx, dy, dz);
  // the cone points down and to the right; its edge is crisp-ish
  const ax = dx / l;
  const ay = dy / l;
  const az = dz / l;
  const inCone = smooth(0.6, 0.8, -(ax * 0.38 + ay * 0.42 + az * -0.82));
  return [[ax, ay, az], (20 / (1 + l * l * 1.2)) * (0.25 + 0.75 * inCone)];
}

// ——— the print on the base's front: "PIZZA" in a mask, read in the wall's own (u, v) ———

const MW = 256;
const MH = 48;
const PRINT = C.slot<Uint8ClampedArray>();
function printMask(): Uint8ClampedArray {
  if (PRINT.v) return PRINT.v;
  const [cv, cx] = makeCanvas(MW, MH);
  cx.fillStyle = '#fff';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.font = `800 ${MH * 0.82}px Fredoka, sans-serif`;
  cx.fillText('PIZZA', MW / 2, MH * 0.56);
  PRINT.v = cx.getImageData(0, 0, MW, MH).data;
  cv.width = cv.height = 0;
  return PRINT.v;
}
/** The print's coverage (0…1) at the front wall's (u, v): u −1…1 across, v 0…1 up. */
function onPrint(u: number, v: number): number {
  const i = Math.floor((u * 0.62 * 0.5 + 0.5) * MW);
  const j = Math.floor((1 - (v - 0.12) / 0.78) * MH);
  if (i < 0 || j < 0 || i >= MW || j >= MH) return 0;
  return printMask()[(j * MW + i) * 4 + 3] / 255;
}

// ——— shading ———

/** Kraft board: warm brown, its liner faintly mottled. */
function kraft(x: number, y: number, k: number): RGB {
  const n = fbm(x * 9, y * 9, 3);
  const fibre = hash(Math.floor(x * 260), Math.floor(y * 260));
  return mul3(lerp3(hx('#a06c3e'), hx('#d09a60'), n), k * (0.94 + 0.1 * fibre));
}

/** Light a surface: the lamp's warm key, the night's cool fill from above, the roof's teal bounce from below, the
 *  moon's rim on the far edges. */
function light(alb: RGB, p: V3, n: V3, rd: V3, spec: number, rough: number): RGB {
  const [ld, li] = lampAt(p);
  const diff = Math.max(0, dot(n, ld));
  const lamp = hx('#ffc070');
  let c: RGB = [(alb[0] * lamp[0] * diff * li) / 255, (alb[1] * lamp[1] * diff * li) / 255, (alb[2] * lamp[2] * diff * li) / 255];
  // the night's cool fill
  const fill = hx('#3a4688');
  const fk = 0.28 + 0.18 * n[2];
  c = add3(c, [(alb[0] * fill[0]) / 255, (alb[1] * fill[1]) / 255, (alb[2] * fill[2]) / 255], fk);
  // the teal roof's bounce under it
  const bounce = Math.max(0, -n[2]) * 0.4;
  c = add3(c, [(alb[0] * 30) / 255, (alb[1] * 110) / 255, (alb[2] * 120) / 255], bounce);
  // the lamp's highlight
  if (spec > 0) {
    const hv = norm([ld[0] - rd[0], ld[1] - rd[1], ld[2] - rd[2]]);
    c = add3(c, hx('#fff0d0'), spec * Math.pow(Math.max(0, dot(n, hv)), rough) * li);
  }
  // the moon's cool rim on the edges turned away from us and towards it
  const fr = 1 - Math.abs(dot(n, rd));
  c = add3(c, hx('#8aa0ff'), Math.pow(fr, 3) * Math.max(0, dot(n, MOON)) * 1.2);
  return c;
}

function shadeBox(id: number, p: V3, rd: V3): RGB {
  if (id === 2) {
    const n = partNormal(pizzaD, p);
    const x = p[0] - PZ[0];
    const y = p[1] - PZ[1];
    const r = len2(x, y);
    let alb: RGB;
    if (r > PR - 0.1) {
      // the crust: golden, blistered, a char fleck
      const b = fbm(x * 30, y * 30, 3);
      alb = lerp3(hx('#c07a34'), hx('#f0b868'), b);
      if (b > 0.72) alb = mul3(alb, 0.55);
    } else {
      // melted cheese over sauce, pepperoni
      const ch = fbm(x * 14 + 3, y * 14, 3);
      alb = mul3(lerp3(hx('#e05428'), hx('#ffe08a'), smooth(0.22, 0.42, ch)), 1.35);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + 0.3;
        const rr = 0.18 + 0.24 * hash(i, 7);
        const d = len2(x - Math.cos(a) * rr, y - Math.sin(a) * rr);
        if (d < 0.1) {
          alb = d > 0.085 ? hx('#6a1a10') : lerp3(hx('#b02818'), hx('#d84a2a'), fbm(x * 40, y * 40, 2));
          break;
        }
      }
    }
    return light(alb, p, n, rd, 0.6, 30);
  }
  if (id === 4) {
    const n = partNormal(lidD, p);
    const [u, a, nn] = lidUV(p);
    const onFlap = a > LEN - T - 0.002 && nn > 0.004;
    let alb: RGB;
    const side = dot(n, LN);
    if (!onFlap && side > 0.7) {
      // the lid's inside: paler board, the flutes faintly ribbed under the liner, grease soaked in
      alb = kraft(u, a, 1.12);
      alb = mul3(alb, 0.92 + 0.12 * Math.sin(u * 110));
      // the lamp's hottest at its upper left, falling off to its lower right
      alb = mul3(alb, 1.3 - 0.55 * smooth(0.1, 1.5, len2(u + HX, LEN - a) / LEN));
      // the board's edge catching the lamp down its left side
      if (u < -HX + 0.035) alb = mul3(alb, 1.35);
      // the score lines where its sides and its flap fold
      if (Math.abs(Math.abs(u) - (HX - 0.11)) < 0.009 || Math.abs(a - (LEN - 0.1)) < 0.009) alb = mul3(alb, 0.55);
      // grease spots where the pizza touched it shut: a few round ones, darker at their rims
      for (let i = 0; i < 3; i++) {
        const gu = (hash(i, 41) - 0.5) * HX * 1.3;
        const ga = LEN * (0.2 + 0.4 * hash(i, 42));
        const gr = 0.09 + 0.08 * hash(i, 43);
        const d = len2(u - gu, a - ga) / gr + (fbm(u * 20, a * 20, 2) - 0.5) * 0.35;
        if (d < 1) {
          alb = lerp3(alb, hx('#7a4a20'), 0.45 + 0.3 * smooth(0.7, 1, d));
          break;
        }
      }
      // the shop's stamp: a red ring and a heart
      const sd = len2(u - 0.02, a - LEN * 0.78);
      if (Math.abs(sd - 0.16) < 0.022) alb = lerp3(alb, hx('#b8241e'), 0.85);
      const hx0 = (u - 0.02) / 0.09;
      const hy0 = (a - LEN * 0.78) / 0.09 - 0.2;
      const heart = (hx0 * hx0 + hy0 * hy0 - 1) ** 3 - hx0 * hx0 * hy0 * hy0 * hy0;
      if (heart < 0) alb = lerp3(alb, hx('#c82a22'), 0.9);
      // the flap's shadow along its top (the lamp is in front and above), the hinge's dark at its foot
      alb = mul3(alb, 1 - 0.38 * smooth(LEN - 0.2, LEN - 0.17, a) * smooth(LEN - 0.03, LEN - 0.06, a));
      alb = mul3(alb, 0.55 + 0.45 * smooth(0, 0.28, a));
    } else if (onFlap && Math.abs(dot(n, LA)) > 0.7) {
      // the tuck flap's face: the box's printed outside, a red band along it
      alb = kraft(u, nn, 1.05);
      if (Math.abs(nn - FLAP * 0.5) < FLAP * 0.22) alb = lerp3(alb, hx('#b8241e'), 0.85);
    } else if (Math.abs(dot(n, LA)) > 0.7 || (!onFlap && Math.abs(n[0]) > 0.7)) {
      // a cut edge: the flutes showing between the liners
      alb = kraft(u, a, 1.18);
      const mid = nn + T / 2;
      const wave = Math.sin((onFlap ? nn : u) * 260) * T * 0.28;
      if (Math.abs(mid - wave) < T * 0.13) alb = mul3(alb, 0.45);
    } else {
      alb = kraft(u, a, 0.95);
    }
    return light(alb, p, n, rd, 0.12, 8);
  }
  // the base
  const n = partNormal(baseD, p);
  const x = p[0] - XC;
  let alb = kraft(x, p[1] + p[2], 1);
  if (n[1] < -0.8 && p[1] < -HY + 0.02) {
    // its printed front: a red band top and bottom, PIZZA in the middle
    const v = p[2] / BH;
    const u = x / HX;
    if (v > 0.86 || v < 0.1) alb = lerp3(alb, hx('#b8241e'), 0.85);
    const pr = onPrint(u, v);
    if (pr > 0) alb = lerp3(alb, hx('#c42a20'), pr * 0.92);
  } else if (n[2] > 0.8 && p[2] > BH - 0.01) {
    // the wall's top edge: cut board, paler, flutes
    alb = kraft(x, p[1], 1.2);
  } else if (n[2] > 0.8) {
    // the floor of the box round the pizza: a grease shadow
    alb = mul3(alb, 0.8);
  }
  return light(alb, p, n, rd, 0.1, 8);
}

/** The box's screen box (the march runs only there). */
const BOX = { x: 120, y: 52, w: 230, h: 220 };

function boxSample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 4.4, 9.2, 0.0012, 90);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  partAt(p);
  const id = D[1];
  return { id, c: shadeBox(id, p, rd) };
}

// ——— the roof's shadows and mirror ———

/** Where a ray (o, d) meets a box (its middle and half sizes, in its own axes), or -1. */
function slab(o: V3, d: V3, c: V3, h: V3): number {
  let t0 = 0;
  let t1 = 1e9;
  for (let i = 0; i < 3; i++) {
    const oi = o[i] - c[i];
    if (Math.abs(d[i]) < 1e-9) {
      if (Math.abs(oi) > h[i]) return -1;
      continue;
    }
    let a = (-h[i] - oi) / d[i];
    let b = (h[i] - oi) / d[i];
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t0 > t1) return -1;
  }
  return t0;
}

/** How much of the lamp reaches a point of the roof (0 in the box's or the lid's shadow), softened at its edge. */
function lampSeen(p: V3): number {
  const ld = norm([LAMP[0] - p[0], LAMP[1] - p[1], LAMP[2] - p[2]]);
  let s = 1;
  if (slab(p, ld, [XC, 0, BH / 2], [HX, HY, BH / 2]) > 0) s = 0;
  // the lid, in its own axes
  const [u, a, n] = lidUV(p);
  const du = ld[0];
  const da = ld[1] * LA[1] + ld[2] * LA[2];
  const dn = ld[1] * LN[1] + ld[2] * LN[2];
  if (slab([u, a, n], [du, da, dn], [0, LEN / 2, 0], [HX, LEN / 2, FLAP]) > 0) s = 0;
  return s;
}

const ROOF_FAR = 1.35;
const ROOF_NEAR = -1.12;
/** The roof's far edge on the card (the street mirrored about it). */
const ROOF_Y = CAM.proj([0, ROOF_FAR, 0])[1];

function roofPx(x: number, y: number, rd: V3): RGB | null {
  if (rd[2] >= 0) return null;
  const t = -EYE[2] / rd[2];
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, 0];
  if (p[1] > ROOF_FAR) return null;
  // the paint: deep teal, a fine metallic fleck; mostly a mirror of the night (car paint is its gloss)
  const fl = hash(Math.floor(x * 1.7), Math.floor(y * 1.7));
  let alb = mul3(hx('#1a6270'), 0.94 + fl * 0.12);
  const crest = smooth(ROOF_FAR - 0.3, ROOF_FAR, p[1]);
  const [ld, li] = lampAt(p);
  const lit = lampSeen(p);
  let c: RGB = mul3([alb[0], (alb[1] * 200) / 255, (alb[2] * 120) / 255], Math.max(0, ld[2]) * li * lit * 1.1);
  c = add3(c, mul3(alb, 0.22));
  // the street mirrored in it, stronger towards the far edge (a glancing look)
  const fres = 0.4 + 0.5 * smooth(ROOF_NEAR, ROOF_FAR, p[1]);
  const my = 2 * ROOF_Y - y;
  c = lerp3(c, mul3(postAt(x, my) ?? streetPx(x, my), 0.9), fres * 0.55);
  // the lamp's hot streak and its warm spread
  const rz = -rd[2];
  const rdir: V3 = [rd[0], rd[1], rz];
  const hv = dot(rdir, ld);
  c = add3(c, hx('#ffe0b0'), Math.pow(Math.max(0, hv), 160) * 3 * lit);
  c = add3(c, hx('#ff9a40'), Math.pow(Math.max(0, hv), 18) * 0.45 * lit);
  // the box mirrored in it (a march along the bounced ray, only under the box)
  if (x > BOX.x - 4 && x < BOX.x + BOX.w + 4 && p[1] < HY + 0.6 && p[1] > -HY - 0.4) {
    const tm = march(sdf, p, rdir, 0.002, 3.4, 0.002, 50);
    if (tm > 0) {
      const q: V3 = [p[0] + rdir[0] * tm, p[1] + rdir[1] * tm, p[2] + rdir[2] * tm];
      partAt(q);
      const id = D[1];
      const m = shadeBox(id, q, rdir);
      const k = 0.72 * (1 - smooth(0.1, 1.2, tm));
      c = lerp3(c, mul3(m, 0.8), k);
    }
  }
  // the crest where it rounds down at the back: a cool sheen of the sky, a crisp line of light along it
  c = lerp3(c, hx('#4a5a8a'), crest * 0.5);
  c = add3(c, hx('#a8c0ff'), smooth(ROOF_FAR - 0.1, ROOF_FAR - 0.03, p[1]) * smooth(ROOF_FAR, ROOF_FAR - 0.03, p[1]) * 0.9);
  // the roof's ends rounding down at the sides
  const side = smooth(1.9, 2.4, Math.abs(p[0]));
  c = lerp3(c, hx('#0a1a24'), side * 0.7);
  // the windscreen's top edge at the very front: a chrome trim, then the dark glass with the lamp in it
  if (p[1] < ROOF_NEAR) {
    const g = smooth(ROOF_NEAR, ROOF_NEAR - 0.04, p[1]);
    alb = lerp3(hx('#c8d0e0'), hx('#060a14'), g);
    c = lerp3(c, alb, smooth(ROOF_NEAR, ROOF_NEAR - 0.015, p[1]));
    // the lamp's sheen across the glass, in a diagonal band
    const band = Math.exp(-(((x + (y - 280) * 2.2 - 150) / 40) ** 2));
    c = add3(c, hx('#ffb060'), smooth(ROOF_NEAR - 0.05, ROOF_NEAR - 0.2, p[1]) * (0.1 + 0.35 * band));
  }
  return c;
}

// ——— the street behind ———

/** The terrace across the street: each house's x span, its eaves' height, a chimney. */
interface House {
  x0: number;
  x1: number;
  top: number;
  ch: number;
  tone: number;
}
const HOUSES: House[] = (() => {
  const out: House[] = [];
  let x = -30;
  for (let i = 0; x < W + 20; i++) {
    const w = 104 + 40 * hash(i, 31);
    out.push({ x0: x, x1: x + w, top: 96 + 34 * hash(i, 32), ch: x + w * (0.2 + 0.6 * hash(i, 33)), tone: hash(i, 34) });
    x += w;
  }
  return out;
})();
const STREET_Y = 206;

function streetPx(x: number, y: number): RGB {
  // the sky: deep navy, paler low, a few stars, a crescent moon
  const sky = lerp3(hx('#070a1e'), hx('#1c2450'), smooth(0, 200, y));
  let h: House | null = null;
  for (const o of HOUSES) if (x >= o.x0 && x < o.x1) h = o;
  if (!h) return sky;
  const chim = Math.abs(x - h.ch) < 9 && y > h.top - 22;
  // a slate roof's slope above the eaves
  const roofTop = h.top - 18 + Math.abs(x - (h.x0 + h.x1) / 2) * 0.04;
  if (y < roofTop && !chim) {
    let c = sky;
    const md = len2(x - 512, y - 28);
    c = lerp3(c, hx('#e8ecff'), (1 - smooth(10, 11.5, md)) * smooth(7, 9, len2(x - 518, y - 25)));
    c = add3(c, hx('#5060b0'), 0.35 * Math.exp(-md / 30));
    const st = hash(Math.floor(x / 2), Math.floor(y / 2));
    if (st > 0.996) c = add3(c, hx('#c0c8ff'), (st - 0.996) * 180);
    return c;
  }
  // the lamp's light on the brick, falling off from it
  const lk = Math.exp(-len2(x - LANTERN.x, (y - LANTERN.y) * 0.9) / 120);
  if (chim) {
    const c = lerp3(hx('#1a1220'), hx('#4a2a24'), lk);
    return y < h.top - 18 ? mul3(c, 1.15) : c;
  }
  if (y < h.top) {
    // slates
    const row = Math.floor((y - roofTop) / 4);
    const sl = hash(Math.floor((x + row * 7) / 9), row);
    const c = lerp3(hx('#141828'), hx('#3a3448'), lk * 0.8 + sl * 0.15);
    return (y - roofTop) % 4 < 0.9 ? mul3(c, 0.6) : c;
  }
  if (y > STREET_Y) {
    // the pavement and the kerb, the lamp's pool on them
    const c = lerp3(hx('#141620'), hx('#5a4838'), lk * 1.2);
    return y < STREET_Y + 3 ? mul3(c, 1.5) : c;
  }
  // brick: courses, mortar, the house's own tone
  const course = Math.floor(y / 5);
  const bx = (x + (course % 2) * 6) / 12;
  const mortar = y % 5 < 1 || bx - Math.floor(bx) < 0.08;
  let c = lerp3(hx('#22161e'), hx('#3a2228'), h.tone * 0.6 + hash(Math.floor(bx), course) * 0.4);
  c = lerp3(c, hx('#9a5a3a'), lk);
  if (mortar) c = mul3(c, 0.7);
  // darker behind the foot, so her lit edge stands off it
  c = mul3(c, 1 - 0.35 * smooth(300, 420, x));
  // the windows: two up, one down beside a door; a few lit warm behind curtains
  const w = h.x1 - h.x0;
  const cols = [h.x0 + w * 0.28, h.x0 + w * 0.72];
  for (let k = 0; k < 2; k++) {
    for (const [wy0, wy1, up] of [
      [h.top + 14, h.top + 44, 1],
      [h.top + 62, STREET_Y - 18, 0],
    ] as const) {
      const wx = cols[k];
      if (Math.abs(x - wx) < 15 && y > wy0 && y < wy1) {
        const seed = Math.floor(h.x0) * 3 + k * 2 + up;
        const on = hash(seed, 5) > 0.62;
        if (Math.abs(x - wx) > 13 || y < wy0 + 2 || y > wy1 - 2) return mul3(lerp3(hx('#3a3440'), hx('#8a7a6a'), lk), 0.9);
        if (Math.abs(x - wx) < 1 || Math.abs(y - (wy0 + wy1) / 2) < 1) return hx('#141018');
        if (on) {
          const curtain = Math.abs(x - wx) > 8 ? 0.7 : 1;
          return mul3(lerp3(hx('#c87a30'), hx('#ffc070'), (y - wy0) / (wy1 - wy0)), 0.62 * curtain);
        }
        return lerp3(hx('#0a1020'), hx('#2a3460'), smooth(wy1, wy0, y) * 0.5 + lk * 0.3);
      }
    }
  }
  return c;
}

/** The lamp post: an iron column left of the box, its swan-neck arm out to the lantern. */
const POST_X = 34;
function postAt(x: number, y: number): RGB | null {
  if (Math.abs(x - POST_X) < 5.5 && y > 46) {
    const u = (x - POST_X) / 5.5;
    const k = Math.sqrt(1 - u * u);
    if (Math.abs(u) > 0.78) return hx('#05060c');
    return add3(lerp3(hx('#101420'), hx('#3a4050'), k * 0.5), hx('#ffb060'), smooth(0.1, 0.6, u) * 0.5 * Math.exp(-(y - 40) / 90));
  }
  // the arm: an arc from the post's top over to the lantern
  const ax = (POST_X + LANTERN.x) / 2;
  const d = len2((x - ax) / ((LANTERN.x - POST_X) / 2 + 0.01), (y - 40) / 20);
  if (y < 40 && y > 14 && Math.abs(d - 1) < 0.1) return Math.abs(d - 1) > 0.06 ? hx('#05060c') : hx('#2a3040');
  return null;
}

function backPx(x: number, y: number, o: Float32Array): void {
  const rd = CAM.ray(x, y);
  const roof = roofPx(x, y, rd);
  if (roof) {
    put(o, roof);
    return;
  }
  put(o, postAt(x, y) ?? streetPx(x, y));
}

/** The lantern: a cast-iron cap and a glass box glowing white-hot, the brightest thing in the picture. */
function lantern(ctx: Ctx): void {
  const { x, y } = LANTERN;
  ctx.save();
  ctx.lineJoin = 'round';
  // the glass
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 8);
  ctx.lineTo(x + 11, y - 8);
  ctx.lineTo(x + 8, y + 10);
  ctx.lineTo(x - 8, y + 10);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, y - 8, 0, y + 10);
  g.addColorStop(0, '#ffe8b0');
  g.addColorStop(1, '#ffffff');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // its frame's bars
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y - 8);
  ctx.lineTo(x, y + 10);
  ctx.stroke();
  // the cap and its finial
  ctx.beginPath();
  ctx.moveTo(x - 15, y - 8);
  ctx.lineTo(x, y - 19);
  ctx.lineTo(x + 15, y - 8);
  ctx.closePath();
  ctx.fillStyle = '#1a1e2a';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = rgba('#ffb060', 0.8);
  ctx.beginPath();
  ctx.moveTo(x - 13, y - 9);
  ctx.lineTo(x - 2, y - 17);
  ctx.lineTo(x - 4, y - 13);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y - 21, 2.6, 0, TAU);
  ctx.fillStyle = '#1a1e2a';
  ctx.fill();
  ctx.stroke();
  // the base under the glass
  ctx.fillStyle = '#1a1e2a';
  ctx.fillRect(x - 9, y + 10, 18, 3);
  ctx.restore();
}

/** The lamp's cone: a crisp wedge of faint warm light down from the lantern onto the box, motes in it. */
function cone(ctx: Ctx): void {
  const { x, y } = LANTERN;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  ctx.moveTo(x - 8, y + 11);
  ctx.lineTo(x + 8, y + 11);
  ctx.lineTo(470, 236);
  ctx.lineTo(40, 272);
  ctx.closePath();
  const g = ctx.createLinearGradient(x, y, 220, 260);
  g.addColorStop(0, rgba('#ffc070', 0.26));
  g.addColorStop(1, rgba('#ff9a40', 0.08));
  ctx.fillStyle = g;
  ctx.fill();
  // motes in it
  for (let i = 0; i < 26; i++) {
    const t = hash(i, 61);
    const s = hash(i, 62);
    const py = y + 20 + t * 200;
    const px = x + (py - y) * (-0.3 + s * 1.5);
    ctx.fillStyle = rgba('#ffe0a0', 0.25 + 0.4 * hash(i, 63));
    ctx.fillRect(px, py, 1.4, 1.4);
  }
  ctx.restore();
}

/** Roof rails along the car's roof each side: dark chrome bars on feet, the lamp's glint along them. */
function rails(ctx: Ctx): void {
  for (const sx of [-1.95, 1.95]) {
    const a = CAM.proj([sx, ROOF_NEAR + 0.1, 0.09]);
    const b = CAM.proj([sx, ROOF_FAR - 0.15, 0.09]);
    const fa = CAM.proj([sx, ROOF_NEAR + 0.15, 0]);
    const fb = CAM.proj([sx, ROOF_FAR - 0.2, 0]);
    ctx.save();
    ctx.lineCap = 'round';
    // feet
    for (const [p, q] of [
      [fa, CAM.proj([sx, ROOF_NEAR + 0.15, 0.09])],
      [fb, CAM.proj([sx, ROOF_FAR - 0.2, 0.09])],
    ] as const) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(q[0], q[1]);
      ctx.stroke();
      ctx.strokeStyle = '#2a3038';
      ctx.lineWidth = 5.5;
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
    ctx.strokeStyle = '#3a4250';
    ctx.lineWidth = 6.4;
    ctx.stroke();
    ctx.strokeStyle = sx < 0 ? rgba('#ffd090', 0.9) : rgba('#9ab0ff', 0.6);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1] - 1.4);
    ctx.lineTo(b[0], b[1] - 1.4);
    ctx.stroke();
    ctx.restore();
  }
}

// ——— the foot ———

const FOOT = { id: 'patty', x: 364, y: 206, w: 106 };
const STANCE = { tilt: 0.38, sx: 1, sy: 1, lift: 0 };
/** Her jeans' cuff's bottom over her sole (card units). */
const CUFF_Y = 121;
/** A way on the card in the foot's own (unturned) frame. */
const local = (x: number, y: number): [number, number] => [x * Math.cos(STANCE.tilt) + y * Math.sin(STANCE.tilt), -x * Math.sin(STANCE.tilt) + y * Math.cos(STANCE.tilt)];
/** Patty, batted off the lid: the lamp's gold on her near side (towards the lid and the lantern), the night's cool
 *  shade and the moon's rim down her far side. */
const LIGHT: FootLight = {
  key: { from: local(-0.75, -0.65), lit: '#fff0d8', shade: '#7a76b8' },
  wash: '#fff6f0',
  bounce: { col: '#4ab0b0', a: 0.18, h: 0.2 },
  rims: [
    { from: local(-0.9, -0.4), col: '#ffc070', a: 1, w: 4.5 },
    { from: local(0.8, -0.5), col: '#b0c0ff', a: 1, w: 5.5 },
  ],
  // her jeans above the cuff run on up into the night's dark
  fade: [268 + 40, 268 + 12],
};

/** Her leg's half-width and centre at `ly` card units above her sole (local, before her lean), read off her canvas. */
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

/** Her jeans' rolled cuff round her ankle, `ly` above her sole and `h` tall: the front of a ring seen a little from
 *  below, lit from the left (the lamp), denim with a pale rolled hem and orange stitching, inked. */
function cuff(ctx: Ctx, f: LitFoot, ly: number, h: number, puff: number): void {
  const [hw, cx] = legSpan(f, ly - h / 2);
  const r = hw + puff;
  const bow = 3;
  const S = 2;
  const x0 = Math.floor(cx - r - 2);
  const y0 = Math.floor(-ly - h - 2);
  const img = ctx.createImageData(Math.ceil(r * 2 + 5) * S, Math.ceil(h + bow + 5) * S);
  for (let j = 0; j < img.height; j++) {
    for (let i = 0; i < img.width; i++) {
      const x = x0 + (i + 0.5) / S;
      const y = y0 + (j + 0.5) / S;
      const u = (x - cx) / r;
      if (Math.abs(u) >= 1) continue;
      const c = Math.sqrt(1 - u * u);
      const top = -ly - h + bow * c;
      const bot = -ly + bow * c;
      if (y < top - 1.4 || y > bot + 1.4) continue;
      const q = (j * img.width + i) * 4;
      if (y < top || y > bot || Math.abs(u) > 1 - 1.6 / r) {
        img.data[q] = 12;
        img.data[q + 1] = 10;
        img.data[q + 2] = 20;
        img.data[q + 3] = 255;
        continue;
      }
      const v = (bot - y) / (bot - top);
      const k = Math.max(0, -u * 0.55 + c * 0.8);
      // denim twill, a pale worn roll along the hem's top, a line of orange stitching
      const tw = 0.9 + 0.12 * Math.sin((x + y) * 2.4);
      let col: RGB = mul3(lerp3(hx('#26365e'), hx('#4a6aa8'), v > 0.55 ? 0.8 : 0.35), tw);
      col = [(col[0] * (70 + 210 * k)) / 255, (col[1] * (74 + 186 * k)) / 255, (col[2] * (110 + 130 * k)) / 255];
      if (Math.abs(v - 0.55) < 0.06) col = mul3(col, 0.45);
      if (Math.abs(v - 0.3) < 0.04 && Math.floor((u + 1) * 26) % 2 === 0) col = lerp3(col, hx('#e89a40'), 0.8);
      col = add3(col, hx('#9ab0ff'), smooth(0.6, 0.95, u) * 0.5);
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

/** Her jeans' leg just over the cuff: dark indigo, widening, lit down its left, gone into the night's dark 18 units
 *  up, well inside the frame (painted on a canvas of its own so the fade takes only the jeans). */
function jeans(ctx: Ctx, f: LitFoot, ly: number): void {
  const [hw, cx] = legSpan(f, ly - 26);
  const r0 = hw + 7;
  const tall = 18;
  const S = 2;
  const cw = Math.ceil(r0 * 2 + 30);
  const ch = tall + 8;
  const [cv, c] = makeCanvas(cw * S, ch * S);
  c.scale(S, S);
  // its own frame: x from cx - r0 - 12, y from the top (-ly - tall) down
  c.translate(-(cx - r0 - 12), ly + tall + 2);
  const top = -ly - tall;
  const g = c.createLinearGradient(cx - r0, 0, cx + r0 + 8, 0);
  g.addColorStop(0, '#7a8ab8');
  g.addColorStop(0.22, '#3e4e80');
  g.addColorStop(0.7, '#1a2240');
  g.addColorStop(1, '#34407a');
  c.beginPath();
  c.moveTo(cx - r0, -ly + 4);
  c.lineTo(cx - r0 - 6, top);
  c.lineTo(cx + r0 + 8, top);
  c.lineTo(cx + r0, -ly + 4);
  c.closePath();
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 2.6;
  c.stroke();
  // its twill and outseam
  c.save();
  c.clip();
  c.strokeStyle = rgba('#000000', 0.12);
  c.lineWidth = 0.6;
  for (let i = -20; i < 40; i++) {
    c.beginPath();
    c.moveTo(cx - r0 - 10 + i * 2.2, -ly + 4);
    c.lineTo(cx - r0 - 10 + i * 2.2 + 12, top);
    c.stroke();
  }
  c.restore();
  c.strokeStyle = rgba('#e89a40', 0.55);
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(cx + r0 * 0.55, -ly);
  c.lineTo(cx + r0 * 0.62, top);
  c.stroke();
  // into the dark
  c.globalCompositeOperation = 'destination-out';
  const fg = c.createLinearGradient(0, top, 0, -ly - 2);
  fg.addColorStop(0, 'rgba(0,0,0,1)');
  fg.addColorStop(0.25, 'rgba(0,0,0,0.85)');
  fg.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = fg;
  c.fillRect(cx - r0 - 14, top - 4, r0 * 2 + 30, tall + 4);
  ctx.drawImage(cv, cx - r0 - 12, -ly - tall - 2, cw, ch);
  cv.width = cv.height = 0;
}

function foot(ctx: Ctx): void {
  const f = litFoot(FOOT.id, STANCES.thrown.pose, FOOT.w, { leg: 150, light: LIGHT, res: 2 });
  terminatorOn(f.canvas, { at: 0.62, depth: 0.5, shade: [0.5, 0.48, 0.86], lift: 0.5, far: 'right' });
  // a bold ink outline: her silhouette stamped round her in ink, then her
  const [sc, sx] = makeCanvas(f.canvas.width, f.canvas.height);
  sx.drawImage(f.canvas, 0, 0);
  sx.globalCompositeOperation = 'source-in';
  sx.fillStyle = INK;
  sx.fillRect(0, 0, f.canvas.width, f.canvas.height);
  const inked: LitFoot = { ...f, canvas: sc };
  for (let a = 0; a < 12; a++) drawLitFoot(ctx, inked, STANCE, FOOT.x + Math.cos((a / 12) * TAU) * 3.6, FOOT.y + Math.sin((a / 12) * TAU) * 3.6, FOOT.w);
  sc.width = sc.height = 0;
  drawLitFoot(ctx, f, STANCE, FOOT.x, FOOT.y, FOOT.w);
  ctx.save();
  ctx.translate(FOOT.x, FOOT.y - STANCE.lift * (FOOT.w / 220));
  ctx.rotate(STANCE.tilt);
  jeans(ctx, f, CUFF_Y + 22);
  cuff(ctx, f, CUFF_Y, 24, 6);
  ctx.restore();
  f.canvas.width = f.canvas.height = 0;
}

// ——— the devices ———

/** The lid's top corners on the card. */
const LID_TL = CAM.proj([XC - HX, HY + LA[1] * LEN, BH + LA[2] * LEN]);
const LID_TR = CAM.proj([XC + HX, HY + LA[1] * LEN, BH + LA[2] * LEN]);
const HIT = { x: LID_TR[0] + 18, y: LID_TR[1] + 64 };

/** Crisp lines: a dark stroke under a light one. */
function crisp(ctx: Ctx, path: () => void, col: string, w: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  path();
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + 2.4;
  ctx.stroke();
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.restore();
}

function devices(ctx: Ctx): void {
  // the lid quivering: short double strokes off its top corners
  for (const [x, y, s] of [
    [LID_TL[0] - 6, LID_TL[1] + 4, -1],
    [LID_TR[0] - 24, LID_TR[1] - 4, 1],
  ] as const) {
    for (let i = 0; i < 3; i++) {
      crisp(ctx, () => {
        ctx.beginPath();
        const ox = x + s * (i * 9 - 8);
        const oy = y - 8 - i * 4;
        ctx.moveTo(ox, oy);
        ctx.quadraticCurveTo(ox + s * 6, oy - 10, ox + s * 1.5, oy - 19);
      }, '#fff6e0', 2.4);
    }
  }
  // the foot's flight: arcs under her toes, trailing back towards the lid
  for (const [dx, dy, len] of [
    [20, 100, 74],
    [34, 113, 56],
  ] as const) {
    crisp(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(HIT.x + dx, HIT.y + dy);
      ctx.quadraticCurveTo(HIT.x + dx + len * 0.6, HIT.y + dy + 4, HIT.x + dx + len, HIT.y + dy - 14);
    }, '#e8f0ff', 2.2);
  }
  whap(ctx);
  // kraft scraps knocked off at the hit: small inked shards
  for (let i = 0; i < 5; i++) {
    const a = -2.4 + i * 0.75 + hash(i, 71) * 0.3;
    const r = 56 + hash(i, 72) * 14;
    const x = HIT.x + Math.cos(a) * r;
    const y = HIT.y + Math.sin(a) * r * 0.85;
    const sz = 4 + 3 * hash(i, 73);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(hash(i, 74) * 6);
    ctx.beginPath();
    ctx.moveTo(-sz, -sz * 0.6);
    ctx.lineTo(sz, -sz * 0.3);
    ctx.lineTo(sz * 0.2, sz * 0.8);
    ctx.closePath();
    ctx.fillStyle = '#d8a060';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function starPath(ctx: Ctx, x: number, y: number, r: number, n: number, inner: number, rot: number): void {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i / (n * 2)) * TAU;
    const rr = i % 2 ? r * inner : r * (0.82 + 0.32 * hash(i, n + 3));
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

/** The WHAP: a star cut out of cardboard (kraft, its corrugated edge), WHAP! stamped on it in inked red. */
function whap(ctx: Ctx): void {
  const { x, y } = HIT;
  glowAt(ctx, x, y, 80, '#ffd080', 0.35);
  ctx.save();
  ctx.lineJoin = 'round';
  starPath(ctx, x, y, 46, 10, 0.62, -0.15);
  ctx.fillStyle = INK;
  ctx.save();
  ctx.translate(2.5, 3);
  ctx.fill();
  ctx.restore();
  const g = ctx.createRadialGradient(x - 10, y - 12, 4, x, y, 48);
  g.addColorStop(0, '#ffe6b0');
  g.addColorStop(0.6, '#e8b470');
  g.addColorStop(1, '#b07840');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  // the corrugated edge: a paler band inside the outline with the flutes' dashes
  starPath(ctx, x, y, 41, 10, 0.6, -0.15);
  ctx.strokeStyle = rgba('#7a4a20', 0.75);
  ctx.lineWidth = 1.6;
  ctx.setLineDash([2.2, 2.2]);
  ctx.stroke();
  ctx.setLineDash([]);
  // the word
  ctx.translate(x, y + 1);
  ctx.rotate(-0.14);
  ctx.font = '800 25px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = INK;
  ctx.strokeText('WHAP!', 0, 0);
  ctx.fillStyle = '#e8302a';
  ctx.fillText('WHAP!', 0, 0);
  ctx.fillStyle = rgba('#ffffff', 0.45);
  ctx.fillText('WHAP!', -0.8, -1.4);
  ctx.fillStyle = '#e8302a';
  ctx.fillText('WHAP!', 0, 0.6);
  ctx.restore();
}

const L = keyLight({ x: LANTERN.x, y: LANTERN.y + 4, col: '#ffb45a', reach: 320, dark: '#05071a', fill: '#2a3470', hot: '#fff6dc', rimCol: '#ffd890' });

export const BOXLID_CARD: CardSceneSpec = {
  id: 'boxlid',
  frame: 'window',
  motion: 'still',
  focus: { x: 304, y: 150, r: 118 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
        L.surround(ctx, 0.3);
        rails(ctx);
        cone(ctx);
        // the box's contact on the roof
        const [cx, cy] = CAM.proj([XC, -HY * 0.2, 0]);
        L.contact(ctx, cx, cy + 6, 120, 10, 0.95);
        const [fx, fy] = CAM.proj([XC, -HY, 0]);
        L.contact(ctx, fx, fy + 1, 112, 4, 1);
        // the lamp's pool on the paint round the box's front, warm
        L.pool(ctx, cx - 30, cy + 22, 200, 18, 0.58);
      },
    },
    {
      id: 'box',
      draw: (ctx) => traceSolid(ctx, BOX, 2, boxSample, (a, b) => (a === 0 || b === 0 ? 3 : 1.5), hex(INK), 70),
    },
    { id: 'foot', draw: (ctx) => foot(ctx) },
    {
      id: 'fx',
      draw: (ctx) => {
        lantern(ctx);
        L.bloom(ctx, 0.85, 58);
        devices(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.22, cool: 0.3, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.55),
};

registerCardScene(BOXLID_CARD);
