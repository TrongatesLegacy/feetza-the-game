// Pepper Grinder's card (Common: a still; Common batch 34, the gate's PG4, the red-hot mill). Every smack has a chance
// to burn the foot it hits and the ones near it, so the picture is a pepper mill so hot it brands: in a dark steakhouse
// booth a tall cast-iron pepper mill glows red-hot from within, and the cracked corns it drops fall as embers onto a
// pizza's edge, scorching three neat rings into the cheese. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the mill itself, dull red at its crown, orange at its
// burrs and white-hot at its mouth, its flutes and the cracks in its black iron skin glowing from within. Its orange
// pools on the pizza round the rings (the rings black against it), throws hard rims along the steak knife's spine and
// the board's front arris, and warms the near tufts of the booth's green-black leather. The counter-colour is the
// booth's cool bottle green, in the iron's shade side and its hard speculars.
//
// Far to near: the booth (a per-pixel plane: deep-buttoned green-black leather in diamond tufts, its top roll, the
// panelled wall over it, the next booth's wing at the right) and the table's dark walnut; then traced pixel by pixel
// with march.ts and inked: the steak board (oiled oak, a juice groove, a lit arris), the pizza (a golden crust, cheese
// and sauce, three big pepperoni, the three scorch rings each with its corn smouldering in the middle), the steak knife,
// the falling corns and the mill (a lathe: a foot ring, a fluted body, a collar, a domed head and a finial). Then the
// corns' short trails and the heat's bloom.
//
// Scale: the mill, finial to mouth, about three quarters of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hex, lerp3, mul3, pixels, put, sat, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0a0606';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

// ——— the camera (world units: z up, y away from us; the table's top at z 0) ———

const CAM = camera({ cx: 280, cy: 245, k: 500, pitch: 0.6, dist: 9 });
const EYE = CAM.eye;

/** The booth's back (a plane at this y) and its top roll; the next booth's wing at the right (its x). */
const BOOTH_Y = 4.5;
const ROLL_Z = 2.95;
const WING_X = 3.3;

/** The board: its middle, half its size (x, y), its corners' radius and its top. */
const BC = [1.05, 0.4];
const BH = [2.95, 2.3];
const BR = 0.3;
const ZB = 0.2;

/** The pizza on the board: its middle, its radius, the crust's tube. */
const PC = [0.6, 0.5];
const PR = 2.2;
const CRUST_R = 0.13;
const ZP = ZB + 0.075;

// ——— the mill: a lathe about a vertical axis at (MX, MY), its mouth at MZ ———

const MX = -0.75;
const MY = 0.1;
const MZ = 1.17;
/** The mill's scale (the profile below is drawn at 1). */
const MS = 0.92;
/** And how much stouter than drawn (its radii only). */
const MR = 1.25;
/** Its profile, (radius, height over the mouth), from the mouth's middle up round the outside to the finial's top. */
const PROFILE: [number, number][] = (
  [
    [0, 0.03],
    [0.15, 0.03],
    [0.2, 0],
    [0.46, 0],
    [0.5, 0.05],
    [0.5, 0.16],
    [0.45, 0.21],
    [0.43, 0.27],
    [0.47, 0.31],
    [0.47, 0.38],
    [0.43, 0.43],
    [0.41, 0.5],
    [0.36, 0.75],
    [0.315, 1.0],
    [0.305, 1.1],
    [0.325, 1.25],
    [0.37, 1.42],
    [0.42, 1.55],
    [0.45, 1.6],
    [0.5, 1.63],
    [0.5, 1.76],
    [0.45, 1.8],
    [0.47, 1.84],
    [0.49, 1.92],
    [0.48, 2.02],
    [0.43, 2.13],
    [0.34, 2.22],
    [0.22, 2.28],
    [0.12, 2.3],
    [0.08, 2.33],
    [0.09, 2.37],
    [0.15, 2.42],
    [0.17, 2.5],
    [0.15, 2.58],
    [0.09, 2.63],
    [0, 2.65],
  ] as [number, number][]
).map(([r, z]) => [r * MS * MR, z * MS]);
const MTOP = 2.65 * MS;
/** The body's flutes: how many round it, how deep, and the band they run in. */
const FLUTES = 14;
const FLUTE_D = 0.03;
const FLUTE_Z0 = 0.52 * MS;
const FLUTE_Z1 = 1.5 * MS;
/** The parts by height (ids): the foot ring 2, the body 1, the collar 3, the head 4, the finial 5. */
const partAt = (z: number): number => (z < 0.46 * MS ? 2 : z < 1.6 * MS ? 1 : z < 1.82 * MS ? 3 : z < 2.31 * MS ? 4 : 5);

/** A closed polygon's signed distance in (r, z) (negative inside). */
function polySdf(r: number, z: number, P: [number, number][]): number {
  let d = (r - P[0][0]) ** 2 + (z - P[0][1]) ** 2;
  let s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i, i++) {
    const ex = P[j][0] - P[i][0];
    const ez = P[j][1] - P[i][1];
    const wx = r - P[i][0];
    const wz = z - P[i][1];
    const h = sat((wx * ex + wz * ez) / (ex * ex + ez * ez));
    const bx = wx - ex * h;
    const bz = wz - ez * h;
    const dd = bx * bx + bz * bz;
    if (dd < d) d = dd;
    const c1 = z >= P[i][1];
    const c2 = z < P[j][1];
    const c3 = ex * wz > ez * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d);
}

/** How deep a flute's channel is at this angle and height (0 on the ridges between them, 1 down a channel's middle). */
function fluteAt(th: number, z: number): number {
  const band = smooth(FLUTE_Z0 - 0.04, FLUTE_Z0 + 0.06, z) * smooth(FLUTE_Z1 + 0.04, FLUTE_Z1 - 0.06, z);
  if (band <= 0) return 0;
  const g = 0.5 + 0.5 * Math.cos(th * FLUTES);
  return band * smooth(0.25, 0.95, g);
}

function millSdf(p: V3): number {
  const x = p[0] - MX;
  const y = p[1] - MY;
  const z = p[2] - MZ;
  const r = len2(x, y);
  const bound = Math.max(r - 0.5 * MS * MR - 0.02, -z - 0.03, z - MTOP - 0.03);
  if (bound > 0.08) return bound;
  let d = polySdf(r, z, PROFILE);
  if (z > FLUTE_Z0 - 0.06 && z < FLUTE_Z1 + 0.06) d += FLUTE_D * fluteAt(Math.atan2(y, x), z);
  return d * 0.85;
}

// ——— the corns: three falling, three come to rest in the rings they burned ———

/** [x, y, z, radius]. */
const CORNS: [number, number, number, number][] = [
  [MX + 0.12, MY - 0.1, MZ - 0.3, 0.14],
  [MX + 0.42, MY - 0.3, MZ - 0.58, 0.15],
  [MX + 0.62, MY - 0.6, MZ - 0.82, 0.14],
];
/** The scorch rings on the cheese: [x, y] and the ring's radius; each holds a corn. */
const RINGS: [number, number, number][] = [
  [-0.3, -0.72, 0.42],
  [0.55, -0.55, 0.42],
  [0.35, 0.35, 0.4],
];
for (const [x, y] of RINGS) CORNS.push([x, y, ZP + 0.09, 0.14]);

function cornSdf(p: V3): number {
  let d = 1e9;
  for (const c of CORNS) {
    const dx = p[0] - c[0];
    const dy = p[1] - c[1];
    const dz = p[2] - c[2];
    const e = Math.sqrt(dx * dx + dy * dy + dz * dz) - c[3];
    if (e < d) d = e;
  }
  if (d > 0.05) return d;
  // a peppercorn's wrinkles
  return d + 0.009 * Math.sin(p[0] * 90 + Math.sin(p[2] * 70) * 2) * Math.sin(p[1] * 85 + p[2] * 60);
}

// ——— the board, the pizza, the knife ———

function boardSdf(p: V3): number {
  const qx = Math.abs(p[0] - BC[0]) - (BH[0] - BR);
  const qy = Math.abs(p[1] - BC[1]) - (BH[1] - BR);
  const d2 = len2(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - BR;
  const dz = Math.abs(p[2] - ZB / 2) - ZB / 2;
  return len2(Math.max(d2 + 0.025, 0), Math.max(dz + 0.025, 0)) + Math.min(Math.max(d2, dz), 0) - 0.025;
}

function pizzaSdf(p: V3): number {
  const r = len2(p[0] - PC[0], p[1] - PC[1]);
  // the base and its cheese: a low disc
  const dr = r - (PR - CRUST_R);
  const dz = Math.abs(p[2] - (ZB + ZP) / 2) - (ZP - ZB) / 2;
  const disc = len2(Math.max(dr, 0), Math.max(dz, 0)) + Math.min(Math.max(dr, dz), 0);
  // the crust: a tube round its edge, a little lumpy
  const ang = Math.atan2(p[1] - PC[1], p[0] - PC[0]);
  const tube = len2(r - (PR - CRUST_R), p[2] - (ZB + CRUST_R * 0.85)) - CRUST_R * (1 + 0.12 * Math.sin(ang * 9) * Math.sin(ang * 4 + 1));
  return Math.min(disc, tube);
}

/** The knife: lying on the board in front of the pizza, its bolster at K0, its blade along KU towards the left. */
const K0 = [3.45, -1.2];
const KU = norm([-0.4, 1, 0]);
const KV = [-KU[1], KU[0]];
const BLADE_L = 1.95;
const HANDLE_L = 0.95;
/** The blade's half-width along it (u from the bolster): straight, then the belly curving up to the point. */
function bladeW(u: number): number {
  if (u < 1.3) return 0.13 - u * 0.01;
  const t = (u - 1.3) / (BLADE_L - 1.3);
  return 0.117 * Math.sqrt(Math.max(0, 1 - t * t));
}
/** The knife's local frame: [u along, v across]. */
function knifeUV(p: V3): [number, number] {
  const dx = p[0] - K0[0];
  const dy = p[1] - K0[1];
  return [dx * KU[0] + dy * KU[1], dx * KV[0] + dy * KV[1]];
}
/** Its distance, and which part (9 the blade, 10 the handle, 12 the bolster). */
const KD = [0, 0];
function knife(p: V3): void {
  const [u, v] = knifeUV(p);
  // the blade: thin, its spine on the far side (+v), the edge's belly curving up to the point
  const vc = v - 0.0 - (u > 1.3 ? (bladeW(1.3) - bladeW(u)) : 0);
  const bw = Math.max(Math.abs(vc) - bladeW(u), -u, u - BLADE_L);
  const bz = Math.abs(p[2] - (ZB + 0.018)) - 0.018;
  const blade = len2(Math.max(bw, 0), Math.max(bz, 0)) + Math.min(Math.max(bw, bz), 0);
  // the handle: a rounded slab of dark wood behind the bolster
  const hu = Math.max(-u - HANDLE_L, u + 0.08);
  const hw = Math.abs(v) - 0.105;
  const hz = Math.abs(p[2] - (ZB + 0.065)) - 0.065;
  const handle = len3(Math.max(hu, 0), Math.max(hw, 0), Math.max(hz, 0));
  const hin = Math.min(Math.max(hu, hw, hz), 0);
  // the bolster: a short steel collar
  const bu = Math.abs(u + 0.04) - 0.045;
  const bv = Math.abs(v) - 0.125;
  const bzz = Math.abs(p[2] - (ZB + 0.07)) - 0.07;
  const bol = len3(Math.max(bu, 0), Math.max(bv, 0), Math.max(bzz, 0)) + Math.min(Math.max(bu, bv, bzz), 0);
  KD[0] = blade;
  KD[1] = 9;
  if (handle + hin - 0.02 < KD[0]) {
    KD[0] = handle + hin - 0.02;
    KD[1] = 10;
  }
  if (bol < KD[0]) {
    KD[0] = bol;
    KD[1] = 12;
  }
  KD[0] *= 0.8;
}

/** The scene's nearest part: its distance and id. */
const D = [0, 0];
function nearest(p: V3): void {
  let d = millSdf(p);
  let id = 1;
  if (d < 0.02) id = partAt(p[2] - MZ);
  const dc = cornSdf(p) * 0.85;
  if (dc < d) {
    d = dc;
    id = 11;
  }
  if (p[2] < 0.5) {
    const db = boardSdf(p);
    if (db < d) {
      d = db;
      id = 8;
    }
    const dp = pizzaSdf(p);
    if (dp < d) {
      d = dp;
      id = len2(p[0] - PC[0], p[1] - PC[1]) > PR - CRUST_R * 1.6 ? 6 : 7;
    }
    knife(p);
    if (KD[0] < d) {
      d = KD[0];
      id = KD[1];
    }
  } else d = Math.min(d, p[2] - 0.45);
  D[0] = d;
  D[1] = id;
}
const sdf = (p: V3): number => {
  nearest(p);
  return D[0];
};

// ——— the light: the mill's heat as three points down its axis, the mouth the hottest ———

/** [x, y, z, strength, reach] and its colour. */
const HEATS: { at: V3; k: number; reach: number; col: RGB }[] = [
  { at: [MX, MY, MZ - 0.05], k: 1.35, reach: 1.3, col: hex('#ffb060') },
  { at: [MX, MY, MZ + 0.5], k: 0.55, reach: 1.5, col: hex('#ff6a1c') },
  { at: [MX, MY, MZ + 1.9], k: 0.16, reach: 1.6, col: hex('#d0280c') },
];
/** The heat landing on a point with normal n (an RGB to multiply an albedo by, 0…several). */
function heatOn(p: V3, n: V3): RGB {
  let r = 0;
  let g = 0;
  let b = 0;
  for (const h of HEATS) {
    const dx = h.at[0] - p[0];
    const dy = h.at[1] - p[1];
    const dz = h.at[2] - p[2];
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    const lam = Math.max(0, (n[0] * dx + n[1] * dy + n[2] * dz) / l);
    const f = (h.k * (lam * 0.9 + 0.1)) / (1 + (l / h.reach) ** 2);
    r += (h.col[0] / 255) * f;
    g += (h.col[1] / 255) * f;
    b += (h.col[2] / 255) * f;
  }
  return [r, g, b];
}
/** The direction to the mouth from a point. */
function toMouth(p: V3): V3 {
  return norm([MX - p[0], MY - p[1], MZ + 0.15 - p[2]]);
}
/** The booth's cool light (an unseen lamp far up the room at the left): the iron's cool rims and speculars. */
const COOL: V3 = norm([-0.65, -0.35, 0.68]);
const COOL_COL = hex('#5a9a88');
/** Towards the glowing rings on the pizza, from the mill (front right and down). */
const POOL_DIR: V3 = norm([0.75, -0.55, -0.35]);
/** The fill: the room's bottle-green dark. */
const FILL = hex('#1a3a30');

/** Heat's colour: black through dull red, orange and gold to white-hot (t 0…1+). */
function heatCol(t: number): RGB {
  if (t < 0.25) return lerp3(hx('#000000'), hx('#5a0a04'), t / 0.25);
  if (t < 0.5) return lerp3(hx('#5a0a04'), hx('#c0240a'), (t - 0.25) / 0.25);
  if (t < 0.72) return lerp3(hx('#c0240a'), hx('#ff6a14'), (t - 0.5) / 0.22);
  if (t < 0.88) return lerp3(hx('#ff6a14'), hx('#ffb848'), (t - 0.72) / 0.16);
  return lerp3(hx('#ffb848'), hx('#fff4d8'), sat((t - 0.88) / 0.14));
}

// ——— shading ———

function shadeMill(id: number, p: V3, rd: V3): Sample {
  const n0 = normalAt(millSdf, p, 0.002);
  const x = p[0] - MX;
  const y = p[1] - MY;
  const z = p[2] - MZ;
  // cast iron's pitted skin: a fine bump in the light, so its highlights break up
  const pa = Math.atan2(y, x) * 3;
  const n = norm([n0[0] + (fbm(pa * 6, z * 22, 2) - 0.5) * 0.35, n0[1] + (fbm(pa * 6 + 7, z * 22, 2) - 0.5) * 0.35, n0[2]]);
  const th = Math.atan2(y, x);
  const fl = fluteAt(th, z);
  // the heat: white-hot at the mouth, orange at the burrs, dying up the body into black iron; the crown a dull red
  const hz = 1 - smooth(0, 0.95, z);
  let t = 0.5 + 0.5 * hz;
  // the black oxide skin over it, crazed: hot cracks through it, hotter low down
  const cr = Math.abs(fbm(th * 2.6 + 3, z * 3.2, 3) - 0.5);
  const crack = smooth(0.03, 0.008, cr) * (0.45 + 0.55 * smooth(2.3, 0.6, z));
  // the body glows through low down (hotter in its flutes) and is black iron above, but for its cracks
  let glow = hz ** 1.6 * (0.7 + 0.4 * fl) + crack * 0.95;
  let knurl = 1;
  if (id === 3) {
    // the collar: two knurled beads with a hot groove between
    const gz = Math.abs(z - 1.695 * MS);
    if (gz < 0.022) {
      glow = 1.0;
      t = 0.72;
    } else {
      glow = crack * 0.6;
      knurl = 0.55 + 0.45 * Math.abs(Math.sin(th * 36 + z * 160) * Math.sin(th * 36 - z * 160));
    }
  }
  if (id === 4 || id === 5) {
    // the crown: a dull red heat through the black, darker up the dome
    t = 0.42;
    glow = 0.1 + 0.12 * smooth(2.4, 1.9, z) + crack * 0.95;
  }
  if (id === 2) {
    t = Math.max(t, 0.98 - 0.22 * smooth(0.04, 0.42, z));
    glow = Math.max(glow, 0.95 - 0.3 * smooth(0.08, 0.42, z));
  }
  const face = Math.max(0, -dot(n0, rd));
  glow *= 0.62 + 0.38 * face;
  const skin = (id === 1 ? 1 - fl * 0.7 : 1) * (1 - Math.min(1, glow) * 0.8);
  t += fl * 0.1 + crack * 0.12;
  let c = mul3(heatCol(t), 1.15 * glow);
  // the iron itself: near black, lit cool from the booth's side, deep in its shade side, warm from the pool below
  const ironA = mul3(lerp3(hx('#1a1614'), hx('#2e2824'), fbm(th * 6, z * 9, 2)), knurl);
  const dif = Math.max(0, dot(n, COOL));
  c = add3(c, mul3(ironA, (0.1 + 0.85 * dif) * skin));
  const rf = reflect(rd, n);
  const fr = 1 - Math.abs(dot(n, rd));
  // hard speculars: the cool lamp up at the left (a crisp line down each ridge and the beads), the pool's orange
  // mirrored in its lower faces
  const sp = smooth(0.93, 0.98, dot(rf, COOL));
  c = add3(c, hx('#c8f4e8'), sp * 0.75 * knurl * skin);
  c = add3(c, hx('#ff8a3a'), smooth(-0.1, -0.7, rf[2]) * (0.3 + 0.5 * fr) * 0.6 * skin);
  // rims: a hard orange one where it turns to the glowing pizza at the front right, a cool one round the left
  const toPool = dot(n0, POOL_DIR);
  c = add3(c, hx('#ff8a34'), smooth(0.5, 0.8, fr) * smooth(0.0, 0.5, toPool) * 1.1 * skin);
  c = add3(c, COOL_COL, smooth(0.55, 0.9, fr) * Math.max(0, -n0[0] * 0.9 + n0[2] * 0.2) * 0.7 * skin);
  return { id, c };
}

/** A pepperoni on the pizza: [x, y, radius]. */
const PEPS: [number, number, number][] = [
  [0.75, 1.5, 0.32],
  [1.85, 0.75, 0.3],
  [1.3, 0.05, 0.3],
  [-0.4, 1.45, 0.3],
  [1.55, 1.55, 0.28],
];

function lit(alb: RGB, p: V3, n: V3, ao = 1): RGB {
  const h = heatOn(p, n);
  return [
    alb[0] * (h[0] * 2.6 + (FILL[0] / 255) * 0.6 * ao) + 4,
    alb[1] * (h[1] * 2.6 + (FILL[1] / 255) * 0.6 * ao) + 4,
    alb[2] * (h[2] * 2.6 + (FILL[2] / 255) * 0.6 * ao) + 4,
  ];
}

function shadePizza(id: number, p: V3, rd: V3): Sample {
  const n = normalAt(pizzaSdf, p, 0.003);
  const lx = p[0] - PC[0];
  const ly = p[1] - PC[1];
  if (id === 6) {
    // the crust: golden brown, a paler blistered top, charred freckles
    let alb = lerp3(hx('#8a4a1a'), hx('#d89448'), smooth(-0.2, 0.9, n[2]));
    alb = lerp3(alb, hx('#f0c070'), smooth(0.75, 1, n[2]) * fbm(lx * 12, ly * 12, 2));
    if (fbm(lx * 22 + 5, ly * 22, 2) > 0.7) alb = mul3(alb, 0.45);
    let c = lit(alb, p, n);
    c = add3(c, hx('#ffd0a0'), smooth(0.85, 0.97, dot(reflect(rd, n), toMouth(p))) * 0.35);
    return { id, c };
  }
  // the top: cheese over sauce, the pepperoni, the scorch rings
  let alb = lerp3(hx('#e8b048'), hx('#f6dc90'), fbm(lx * 5, ly * 5, 3));
  const sauce = fbm(lx * 3.2 + 7, ly * 3.2, 3);
  if (sauce < 0.33) alb = lerp3(alb, hx('#b8361a'), smooth(0.33, 0.25, sauce));
  // the cheese's browned bubbles
  const bub = fbm(lx * 16, ly * 16, 2);
  if (bub > 0.66) alb = lerp3(alb, hx('#b86a28'), smooth(0.66, 0.76, bub));
  let rid = 7;
  for (const [px, py, pr] of PEPS) {
    const d = len2(p[0] - px, p[1] - py) / pr;
    if (d < 1) {
      alb = lerp3(hx('#b02a16'), hx('#6a1008'), smooth(0.75, 1, d));
      if (fbm(p[0] * 30, p[1] * 30, 2) > 0.66) alb = lerp3(alb, hx('#e8a080'), 0.35);
      rid = 13;
    }
  }
  let c = lit(alb, p, n);
  // the scorch rings: a black charred ring, browned blistered cheese inside it, its corn's bed charred, an ember
  // seam still glowing on the ring's outer edge
  for (const [rx, ry, rr] of RINGS) {
    const d = len2(p[0] - rx, p[1] - ry);
    if (d > rr * 1.7) continue;
    const k = d / rr;
    // toasted cheese round it
    if (k > 1.04) {
      c = mul3(lerp3(c, hx('#a85a1c'), 0.55 * smooth(1.6, 1.04, k)), 0.55 + 0.45 * smooth(1.04, 1.6, k));
      continue;
    }
    rid = 14;
    if (k > 0.88) {
      // the ember seam on its edge, still glowing
      c = lerp3(hx('#ff5a10'), hx('#ffd070'), smooth(1.04, 0.96, k) * smooth(0.88, 0.94, k));
    } else if (k > 0.52) {
      // the char: black, crazed
      c = lerp3(hx('#0c0604'), hx('#24100a'), fbm(p[0] * 40, p[1] * 40, 2));
      if (Math.abs(fbm(p[0] * 26 + 3, p[1] * 26, 2) - 0.5) < 0.03) c = hx('#c83a0c');
    } else if (k > 0.45) {
      c = lerp3(hx('#ff6a14'), hx('#7a2c0c'), smooth(0.45, 0.52, k));
    } else {
      // toasted, blistered cheese inside it
      c = mul3(lit(lerp3(hx('#a85a1c'), hx('#d89040'), fbm(p[0] * 30, p[1] * 30, 2)), p, n), 1.1);
    }
  }
  // the cheese's sheen: the mill's glow mirrored in its oil
  c = add3(c, hx('#ffe0a0'), smooth(0.9, 0.985, dot(reflect(rd, n), toMouth(p))) * 0.25);
  return { id: rid, c };
}

function shadeBoard(p: V3, rd: V3): Sample {
  const n = normalAt(boardSdf, p, 0.003);
  const [x, y] = p;
  // oiled oak along x: grain, a juice groove round the top
  const g = fbm(x * 1.2, y * 14, 3);
  let alb = lerp3(hx('#3a2212'), hx('#7a4a26'), g);
  alb = mul3(alb, 0.85 + 0.25 * Math.sin(y * 60 + g * 8) * 0.5);
  const qx = Math.abs(x - BC[0]) - (BH[0] - BR);
  const qy = Math.abs(y - BC[1]) - (BH[1] - BR);
  const ed = -(len2(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - BR);
  let ao = 1;
  if (n[2] > 0.9 && Math.abs(ed - 0.2) < 0.035) {
    alb = mul3(alb, 0.5 + 0.4 * smooth(0, 0.035, ed - 0.2 + 0.035) * 0);
    ao = 0.5;
  }
  if (n[2] < 0.5) alb = lerp3(alb, hx('#2a160a'), 0.3);
  // contact: the pizza's and the knife's occlusion on it
  const pr = len2(x - PC[0], y - PC[1]) - PR;
  if (n[2] > 0.9) ao *= 0.45 + 0.55 * smooth(0, 0.22, pr);
  let c = lit(alb, p, n, ao);
  if (n[2] > 0.9) {
    c = mul3(c, 0.4 + 0.6 * smooth(0, 0.22, pr));
    const [u, v] = knifeUV(p);
    if (u > -HANDLE_L - 0.05 && u < BLADE_L && Math.abs(v + 0.04) < 0.2) c = mul3(c, 0.5 + 0.5 * smooth(0.12, 0.2, Math.abs(v + 0.04)));
  }
  // its oiled finish: the mill's glow mirrored along the top, a hard rim on the arris facing it
  const rf = reflect(rd, n);
  c = add3(c, hx('#ff9a4a'), smooth(0.8, 0.98, dot(rf, toMouth(p))) * 0.4);
  if (n[2] < 0.97 && n[2] > 0.15) c = add3(c, hx('#ffb070'), (smooth(0.2, 0.7, dot(n, toMouth(p))) + 0.35 * smooth(0.6, 0.9, n[2])) * 0.9);
  return { id: 8, c };
}

function shadeKnife(id: number, p: V3, rd: V3): Sample {
  const n = normalAt((q) => (knife(q), KD[0]), p, 0.002);
  const [u, v] = knifeUV(p);
  if (id === 10) {
    // the handle: dark rosewood, three brass rivets
    let alb = lerp3(hx('#2a120a'), hx('#5a2a16'), fbm(u * 8, v * 30, 2));
    for (const ru of [-0.2, -0.48, -0.76]) if (len2(u - ru, v) < 0.035 && n[2] > 0.8) alb = hx('#d8a040');
    let c = lit(alb, p, n);
    c = add3(c, hx('#ffb070'), smooth(0.9, 0.985, dot(reflect(rd, n), toMouth(p))) * 0.6);
    return { id, c };
  }
  // the steel: a dark mirror of the room, its spine and the bevel's edge catching the mill's orange hard
  let c = lerp3(hx('#1a2a28'), hx('#3a4a48'), sat(0.5 + n[0] * 0.5));
  if (id === 9) {
    const vc = v - (u > 1.3 ? bladeW(1.3) - bladeW(u) : 0);
    const w = bladeW(u);
    const toEdge = w - Math.abs(vc);
    // the ground bevel along the edge (the near side): a brighter band
    if (vc < 0 && toEdge < 0.05) c = lerp3(c, hx('#6a7a78'), 0.6);
    // the mill's orange laid along it: hot along the spine (the far edge) and a thin line at the bevel's top
    const near = heatOn(p, [0, 0, 1]);
    const hot = 0.55 + Math.min(1, near[0] * 2.4);
    if (vc > 0 && toEdge < 0.026) c = add3(c, hx('#ffc080'), hot * 1.6);
    if (vc < 0 && Math.abs(toEdge - 0.05) < 0.008) c = add3(c, hx('#ff9a50'), hot * 1.1);
    // a long soft streak of the glow down the flat
    c = add3(c, hx('#ff7a30'), hot * 0.5 * smooth(0.2, 1.4, u) * smooth(1.9, 1.2, u));
  } else {
    c = add3(c, hx('#ffb070'), Math.min(1.6, heatOn(p, n)[0] * 3));
  }
  return { id, c };
}

function shadeCorn(p: V3, rd: V3): Sample {
  const n = normalAt(cornSdf, p, 0.002);
  // an ember: a hot gold heart, orange, dark crusted wrinkles; brightest on the side facing us
  const face = Math.max(0, -dot(n, rd));
  const w = fbm(p[0] * 34, p[1] * 34 + p[2] * 26, 2);
  let c = lerp3(hx('#8a1606'), hx('#ff7a1c'), smooth(0.05, 0.6, face));
  c = lerp3(c, hx('#fff0c0'), smooth(0.55, 0.95, face) * smooth(0.4, 0.7, w));
  // its cracked black husk: a net of wrinkles over the glow, a cool glint on its top
  if (Math.abs(w - 0.5) < 0.08) c = lerp3(c, hx('#1a0604'), 0.85);
  c = add3(c, hx('#ffffff'), smooth(0.9, 0.97, dot(reflect(rd, n), COOL)) * 0.5);
  return { id: 11, c: mul3(c, 1.25) };
}

/** The traced box: the board, the pizza, the knife, the corns and the mill. */
const TBOX = { x: 120, y: 30, w: 400, h: 270 };

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  // stop at the table's plane
  const tt = rd[2] < 0 ? (0 - EYE[2]) / rd[2] : 30;
  const t = march(sdf, EYE, rd, 4, Math.min(30, tt + 0.02), 0.0012, 160);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  nearest(p);
  const id = D[1];
  if (id <= 5) return shadeMill(id, p, rd);
  if (id === 6 || id === 7) return shadePizza(id, p, rd);
  if (id === 8) return shadeBoard(p, rd);
  if (id === 11) return shadeCorn(p, rd);
  return shadeKnife(id, p, rd);
}

// ——— the booth and the table, per pixel ———

/** The booth's leather at (x, z): deep-buttoned diamond tufts. Its albedo and a normal. */
function tuft(x: number, z: number): { alb: RGB; n: V3; ao: number } {
  const su = 0.62;
  const sz = 0.5;
  const u = x / su + z / sz;
  const v = x / su - z / sz;
  const fu = u - Math.floor(u) - 0.5;
  const fv = v - Math.floor(v) - 0.5;
  // the pillow: highest in the middle of each diamond, creased along its edges, pulled in to the buttons
  const hgt = Math.cos(Math.PI * fu) * Math.cos(Math.PI * fv);
  const gu = -Math.PI * Math.sin(Math.PI * fu) * Math.cos(Math.PI * fv);
  const gv = -Math.PI * Math.cos(Math.PI * fu) * Math.sin(Math.PI * fv);
  // d/dx and d/dz of the height (u and v both run with x; with z, u up and v down)
  const dx = (gu + gv) / su;
  const dz = (gu - gv) / sz;
  const n = norm([-dx * 0.09, -1, -dz * 0.09]);
  let alb = lerp3(hx('#0a2018'), hx('#16382a'), fbm(x * 3, z * 3, 3));
  // creases: dark folds along the diamond's edges, each pleat fanning from a button
  const edge = Math.min(0.5 - Math.abs(fu), 0.5 - Math.abs(fv));
  let ao = 0.35 + 0.65 * smooth(0, 0.16, edge);
  // the buttons at the corners: a leather-covered dome, a glint
  const bd = len2((Math.abs(fu) - 0.5) * su, (Math.abs(fv) - 0.5) * sz) / 0.055;
  let bn: V3 | null = null;
  if (bd < 1) {
    const bu = (Math.abs(fu) - 0.5) * su;
    const bv = (Math.abs(fv) - 0.5) * sz;
    bn = norm([bu * 6, -1, bv * 6]);
    alb = hx('#1c4434');
    ao = 1;
  }
  void hgt;
  return { alb, n: bn ?? n, ao };
}

/** The light on the room's surfaces: the heat (it falls off over the room), the green fill, a cool sheen. */
function roomLit(alb: RGB, p: V3, n: V3, ao: number, gloss: number, rd: V3, hk = 3.4): RGB {
  const h = heatOn(p, n);
  let c: RGB = [alb[0] * (h[0] * hk + 0.68 * ao) + 3, alb[1] * (h[1] * hk + 0.68 * ao) + 5, alb[2] * (h[2] * hk + 0.68 * ao) + 5];
  const rf = reflect(rd, n);
  const toM = toMouth(p);
  c = add3(c, hx('#ff8a40'), smooth(0.9, 0.99, dot(rf, toM)) * gloss * Math.min(1.2, h[0] * 2.5) * ao);
  c = add3(c, hx('#4a8a78'), smooth(0.8, 0.97, dot(rf, COOL)) * gloss * 0.3 * ao);
  return c;
}

function roomCol(x: number, y: number): RGB {
  const rd = CAM.ray(x, y);
  const tb = (BOOTH_Y - EYE[1]) / rd[1];
  const tt = rd[2] < 0 ? (0 - EYE[2]) / rd[2] : Infinity;
  if (tt < tb) {
    // the table: dark walnut, polished; the heat's pool and the mill's long reflection
    const p: V3 = [EYE[0] + rd[0] * tt, EYE[1] + rd[1] * tt, 0];
    const g = fbm(p[0] * 0.6, p[1] * 11, 3);
    let alb = lerp3(hx('#120804'), hx('#4a2814'), g);
    alb = mul3(alb, 0.8 + 0.4 * Math.abs(Math.sin(p[1] * 40 + g * 12)));
    if (((p[1] / 0.9) % 1 + 1) % 1 < 0.025) alb = mul3(alb, 0.3);
    let c = roomLit(alb, p, [0, 0, 1], 1, 1, rd);
    // the board's shadow on it (it sits on the table)
    const qx = Math.abs(p[0] - BC[0]) - BH[0];
    const qy = Math.abs(p[1] - BC[1]) - BH[1];
    const od = len2(Math.max(qx, 0), Math.max(qy, 0));
    c = mul3(c, 0.35 + 0.65 * smooth(0, 0.35, od));
    return c;
  }
  const p: V3 = [EYE[0] + rd[0] * tb, BOOTH_Y, EYE[2] + rd[2] * tb];
  const [px, , pz] = p;
  // the next booth's wing at the right: a vertical roll, studded with brass nails, the booth beyond it darker
  if (px > WING_X) {
    const wx = px - WING_X;
    if (wx < 0.34) {
      const a = wx / 0.34;
      const n: V3 = norm([Math.cos(a * Math.PI) * -1, -Math.sin(a * Math.PI) - 0.2, 0]);
      let alb = lerp3(hx('#0e281e'), hx('#1a3c2e'), fbm(px * 4, pz * 2, 2));
      // brass nailheads in a line down its face
      const nz = ((pz * 9) % 1 + 1) % 1;
      if (Math.abs(a - 0.18) < 0.07 && Math.abs(nz - 0.5) < 0.3) {
        alb = hx('#a07830');
        return add3(roomLit(alb, p, n, 1, 1.2, rd), hx('#ffc070'), Math.abs(nz - 0.5) < 0.1 ? 0.25 : 0);
      }
      return add3(roomLit(alb, p, n, 0.6 + 0.4 * Math.sin(a * Math.PI), 1.2, rd, 7), hx('#ff8a40'), smooth(0.5, 0.0, a) * 0.18);
    }
    const t = tuft(px - 0.12, pz + 0.21);
    return roomLit(t.alb, p, t.n, t.ao, 1.2, rd, 7);
  }
  if (pz > ROLL_Z + 0.42) {
    // the wall over the booth: walnut panels, a brass rail along the top of the booth
    const pw = 1.3;
    const ps = ((px % pw) + pw) % pw;
    const pzz = pz - (ROLL_Z + 0.42);
    let alb = lerp3(hx('#140c08'), hx('#2a1810'), fbm(px * 2, pz * 12, 2));
    if (pzz < 0.05) alb = hx('#8a6428');
    else if (Math.min(ps, pw - ps) < 0.06) alb = mul3(alb, 0.5);
    return roomLit(alb, p, [0, -1, 0], 1, pzz < 0.05 ? 1.4 : 0.3, rd);
  }
  if (pz > ROLL_Z) {
    // the top roll: a fat channel-tufted roll along the booth's back
    const a = (pz - ROLL_Z) / 0.42;
    const n: V3 = norm([0, -Math.sin(a * Math.PI) - 0.1, -Math.cos(a * Math.PI)]);
    const ch = ((px / 0.45) % 1 + 1) % 1;
    const alb = lerp3(hx('#0e281e'), hx('#1c4232'), fbm(px * 3, pz * 4, 2));
    const ao = 0.45 + 0.55 * smooth(0, 0.12, Math.min(ch, 1 - ch));
    return roomLit(alb, p, n, ao, 0.9, rd, 7);
  }
  const t = tuft(px, pz);
  return roomLit(t.alb, p, t.n, t.ao, 0.7, rd, 7);
}

function roomPx(x: number, y: number, o: Float32Array): void {
  put(o, roomCol(x, y));
}

// ——— the corns' trails ———

/** The falling corns on the card: where they are and their radius there. */
const CORN_S = CORNS.slice(0, 3).map((c) => {
  const s = CAM.proj([c[0], c[1], c[2]]);
  const e = CAM.proj([c[0] + c[3], c[1], c[2]]);
  return [s[0], s[1], e[0] - s[0]] as const;
});

function trails(ctx: Ctx): void {
  ctx.save();
  for (const [x, y, r] of CORN_S) {
    // a tapered streak of heat up behind each, the way it fell: hot at the corn, fading up; inked at its root
    const len = r * 4.2;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.62, y - r * 0.3);
    ctx.quadraticCurveTo(x - r * 0.3, y - len * 0.5, x, y - len);
    ctx.quadraticCurveTo(x + r * 0.3, y - len * 0.5, x + r * 0.62, y - r * 0.3);
    ctx.closePath();
    const g = ctx.createLinearGradient(x, y, x, y - len);
    g.addColorStop(0, 'rgba(255,214,130,0.95)');
    g.addColorStop(0.45, 'rgba(255,120,30,0.6)');
    g.addColorStop(1, 'rgba(255,70,10,0)');
    ctx.fillStyle = g;
    ctx.fill();
  }
  ctx.restore();
}

/** Where the mouth and the rings land on the card. */
const MOUTH_S = CAM.proj([MX, MY, MZ]);
const BURR_S = CAM.proj([MX, MY, MZ + 0.35]);
const RING_S = RINGS.map(([x, y]) => CAM.proj([x, y, ZP]));

const L = keyLight({ x: MOUTH_S[0], y: MOUTH_S[1], col: '#ff6a1c', reach: 240, dark: '#04100c', fill: '#1a3a30', hot: '#fff2d0', rimCol: '#ffc890' });

export const GRINDER_CARD: CardSceneSpec = {
  id: 'grinder',
  frame: 'window',
  motion: 'still',
  focus: { x: 255, y: 150, r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, roomPx, 1);
        L.surround(ctx, 0.35);
        // the heat's glow on the booth behind the mill
        glowAt(ctx, BURR_S[0], BURR_S[1] - 40, 150, '#ff5a1a', 0.16);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        traceSolid(ctx, TBOX, 2, sample, (a, b) => (a === 0 || b === 0 ? 3 : a <= 5 && b <= 5 ? 1.4 : a === 14 || b === 14 ? 1.2 : 1.8), hex(INK), 40);
      },
    },
    {
      id: 'fx',
      draw: (ctx) => {
        // the pool where the corns land, and their own glow in the rings
        L.pool(ctx, MOUTH_S[0] + 10, RING_S[0][1] + 4, 90, 26, 0.35);
        for (const [x, y] of RING_S) glowAt(ctx, x, y - 3, 20, '#ff7a20', 0.55);
        trails(ctx);
        // the heat's bloom at the mouth: an orange haze and a white-hot heart
        glowAt(ctx, MOUTH_S[0], MOUTH_S[1] + 4, 48, '#ff6a1c', 0.3);
        glowAt(ctx, MOUTH_S[0], MOUTH_S[1] + 4, 16, '#fff0c8', 0.5);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.14, cool: 0.2, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(GRINDER_CARD);
