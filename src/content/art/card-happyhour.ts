// Happy Hour's card (Common: a still; Common batch 35, the gate's HP4, the volcano bowl). Every fifth wave's shop is
// 25% off, so the picture is the deal hour itself: in a dim brick-vaulted cellar bar, the clock over the bar at five,
// a glazed ceramic volcano bowl on the bar with its crater full of flaming rum, a "25% OFF" tag on a swizzle stick
// stood in the punch. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the rum's fire, a few big hard tongues of flame out of
// the crater (white-gold at the core to orange at the tips, inked), the brightest thing in the picture. Its light
// lands: a hot rim along the bowl's rim and the cone's lips on the side turned to it, the glaze's gloss throwing back
// the flames, a pool on the bar's thin strip with the bowl's shadow, the brass rail's hot streak, the vault's bricks
// warm near it, each brick lit on its face and bevel, falling away to black. The counter-colour is a cool brown-black
// shade under the bowl and in the vault's far corners.
//
// Far to near, all per pixel in one 3D scene: the cellar (a brick back wall and a barrel vault over the bar, aged
// bricks in dark mortar), the clock on the wall; then traced pixel by pixel with march.ts and inked: the bar top (a
// strip of polished wood) and its brass rail, the volcano bowl (a fat dark glaze with big lava-red drips running
// down from the rim, a punch of amber rum in it, a volcano cone rising out of the middle to the crater), two thick
// straws, the swizzle stick; then the flames, and the tag.
//
// Scale: the bowl with its flames about two thirds of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0c0806';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);

// ——— the camera (world units: z up, y away from us; the bowl's foot on the bar at the origin) ———

const CAM = camera({ cx: 262, cy: 236, k: 760, pitch: (17 * Math.PI) / 180, dist: 9 });
const EYE = CAM.eye;

// ——— the cellar ———

/** The bar top's front edge (y), the back wall (y), the vault: its axis's height and y, and radius (a barrel vault
 *  running across the cellar, its crown over the bar). */
const BAR_F = -1.05;
const BACK = 1.9;
const VZ = 0.5;
const VY = 0.6;
const VR = 2.2;
/** The brass rail along the bar's front edge: its axis (y, z) and radius. */
const RAIL: [number, number, number] = [-1.13, -0.04, 0.075];

// ——— the bowl: a body of revolution, its profile's outer radius by height ———

/** The bowl: its foot's radius, its rim's radius and height, its wall's thickness, the punch's level. */
const BOWL = { foot: 0.58, rim: 1.08, belly: 1.2, h: 0.72, wall: 0.07, punch: 0.6 };
/** The volcano cone in its middle: its base radius on the bowl's floor, its crater's radius and height, the crater's
 *  depth. */
const CONE = { base: 0.56, top: 0.24, h: 1.2, crater: 0.17 };

/** The bowl's outer radius at height z (a fat curve: a narrow foot swelling to a wide rolled rim). */
function bowlR(z: number): number {
  // a fat belly low down, turning in a little to the rim
  const t = clamp(z / BOWL.h, 0, 1);
  const swell = BOWL.foot + (BOWL.belly - BOWL.foot) * Math.sin(Math.min(1, t / 0.62) * (Math.PI / 2)) ** 0.7;
  return t < 0.62 ? swell : BOWL.belly + (BOWL.rim - BOWL.belly) * ((t - 0.62) / 0.38) ** 1.4;
}
function bowlD(px: number, py: number, pz: number): number {
  const r = len2(px, py);
  // the wall: a shell round the profile, closed at the foot, rolled at the rim
  const R = bowlR(pz);
  const outer = Math.max((r - R) * 0.7, -pz, pz - BOWL.h);
  const inner = Math.max(r - (R - BOWL.wall), 0.1 - pz);
  let d = Math.max(outer, -inner);
  // the rolled lip
  d = Math.min(d, len2(r - BOWL.rim + 0.035, pz - BOWL.h) - 0.06);
  // a foot ring
  d = Math.min(d, len2(Math.max(r - BOWL.foot - 0.02, 0), Math.max(Math.abs(pz - 0.03) - 0.03, 0)) - 0.02);
  return d;
}
/** The cone: a frustum from the bowl's floor to the crater, its top hollowed. */
function coneD(px: number, py: number, pz: number): number {
  const r = len2(px, py);
  const t = clamp(pz / CONE.h, 0, 1);
  // a slightly concave flank (a volcano's), widening to the base
  const R = CONE.top + (CONE.base - CONE.top) * (1 - t) ** 1.5;
  let d = Math.max((r - R) * 0.75, pz - CONE.h, 0.05 - pz);
  // the crater: a bowl cut into the top, and a rounded lip
  d = Math.max(d, -(len2(r, pz - CONE.h - 0.02) - CONE.crater));
  d = Math.min(d, len2(r - CONE.top + 0.03, pz - CONE.h) - 0.035);
  return d;
}
/** The punch: a disc at its level, inside the bowl, round the cone. */
function punchD(px: number, py: number, pz: number): number {
  const r = len2(px, py);
  return Math.max(r - bowlR(BOWL.punch) + BOWL.wall + 0.005, pz - BOWL.punch, BOWL.punch - 0.1 - pz);
}
/** The rum in the crater: a pool of fire at its brim. */
const RUM_Z = CONE.h - 0.03;
function rumD(px: number, py: number, pz: number): number {
  return Math.max(len2(px, py) - CONE.crater + 0.01, pz - RUM_Z, RUM_Z - 0.06 - pz);
}

/** The straws: thick tubes from the punch out over the rim at the left; the swizzle stick at the right. */
const STRAWS: readonly { a: V3; b: V3; r: number }[] = [
  { a: [-0.42, 0.18, 0.3], b: [-1.12, 0.26, 1.32], r: 0.075 },
  { a: [-0.52, -0.08, 0.3], b: [-1.22, -0.26, 1.1], r: 0.072 },
];
const STICK = { a: [0.44, -0.2, 0.3] as V3, b: [1.04, -0.42, 1.34] as V3, r: 0.036 };
function capsule(px: number, py: number, pz: number, a: V3, b: V3, r: number): number {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const qx = px - a[0];
  const qy = py - a[1];
  const qz = pz - a[2];
  const h = clamp((qx * bx + qy * by + qz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return len3(qx - bx * h, qy - by * h, qz - bz * h) - r;
}

// ——— the flames' light ———

/** The flames' lights: points over the crater (the middle one tall and the brightest). */
const FL: readonly [V3, number][] = [
  [[0, -0.02, CONE.h + 0.42], 1.0],
  [[-0.14, -0.02, CONE.h + 0.28], 0.45],
  [[0.14, -0.02, CONE.h + 0.28], 0.45],
  [[0, -0.02, CONE.h + 0.95], 0.5],
];
const FIRE_C: V3 = [0, -0.02, CONE.h + 0.4];

const ID_BOWL = 1;
const ID_CONE = 2;
const ID_PUNCH = 3;
const ID_RUM = 4;
const ID_STRAW = 5;
const ID_STICK = 7;
const ID_BAR = 10;
const ID_RAIL = 11;
const ID_FRONT = 12;

/** The bowl and everything in it: its bound first. */
const BOUND_C: V3 = [0, -0.05, 0.6];
const BOUND_R = 1.75;
function solidsD(px: number, py: number, pz: number): number {
  let d = Math.min(bowlD(px, py, pz), coneD(px, py, pz), punchD(px, py, pz), rumD(px, py, pz));
  for (const s of STRAWS) d = Math.min(d, capsule(px, py, pz, s.a, s.b, s.r));
  return Math.min(d, capsule(px, py, pz, STICK.a, STICK.b, STICK.r));
}
/** What throws a shadow (the bowl, the cone's flanks, the straws): checked against the bound first. */
function casterD(px: number, py: number, pz: number): number {
  const b = len3(px - BOUND_C[0], py - BOUND_C[1], pz - BOUND_C[2]) - BOUND_R;
  if (b > 0.2) return b;
  let d = Math.min(bowlD(px, py, pz), coneD(px, py, pz));
  for (const s of STRAWS) d = Math.min(d, capsule(px, py, pz, s.a, s.b, s.r));
  return d;
}
/** The fire's top, high over the crater: its light reaches the bar closer in, past the bowl's rim. */
const FIRE_TOP: V3 = [0, -0.02, CONE.h + 1.0];
function shadowTo(p: V3, L: V3): number {
  let dx = L[0] - p[0];
  let dy = L[1] - p[1];
  let dz = L[2] - p[2];
  const dist = len3(dx, dy, dz);
  dx /= dist;
  dy /= dist;
  dz /= dist;
  let res = 1;
  let t = 0.03;
  const tMax = dist - 0.42;
  for (let s = 0; s < 48 && t < tMax; s++) {
    const h = casterD(p[0] + dx * t, p[1] + dy * t, p[2] + dz * t);
    if (h < 0.002) return 0;
    res = Math.min(res, (7 * h) / t);
    t += clamp(h, 0.02, 0.4);
  }
  return clamp(res, 0, 1);
}
/** The fire's light at p (normal n): [lit (N·L, falloff, optionally shadowed), its reach]. */
function fireLight(p: V3, n: V3, shadowed: boolean, wrap = 0): [number, number] {
  let lit = 0;
  let reach = 0;
  for (const [L, k] of FL) {
    const dx = L[0] - p[0];
    const dy = L[1] - p[1];
    const dz = L[2] - p[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    const d = Math.sqrt(d2);
    const fall = (k * 1.6) / (1 + 1.5 * d2);
    reach += fall;
    const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / d;
    lit += fall * clamp((nl + wrap) / (1 + wrap), 0, 1);
  }
  if (shadowed && lit > 0.002) lit *= 0.45 * shadowTo(p, FIRE_C) + 0.55 * shadowTo(p, FIRE_TOP);
  return [lit, reach];
}
/** The flames seen in a mirror: the reflected ray's closest pass by the fire's axis. */
function fireGlint(p: V3, r: V3, width: number): number {
  const wx = p[0] - FIRE_C[0];
  const wy = p[1] - FIRE_C[1];
  const a = r[0] * r[0] + r[1] * r[1];
  if (a < 1e-6) return 0;
  const t = -(wx * r[0] + wy * r[1]) / a;
  if (t < 0) return 0;
  const z = p[2] + r[2] * t - (CONE.h - 0.02);
  if (z < 0 || z > 1.25) return 0;
  const h = z / 1.25;
  const dd = len2(wx + r[0] * t, wy + r[1] * t);
  const hw = width * (h < 0.3 ? 0.6 + 1.33 * h : 1.0 * (1 - (h - 0.3) / 0.7) ** 1.1);
  return smooth(hw, hw * 0.55, dd) * (1 - 0.4 * h);
}
const reflectV = (d: V3, n: V3): V3 => {
  const k = -2 * (n[0] * d[0] + n[1] * d[1] + n[2] * d[2]);
  return [d[0] + k * n[0], d[1] + k * n[1], d[2] + k * n[2]];
};

// ——— shading ———

/** The cellar's shade: a deep cool brown-black. */
const SHADE: RGB = [14, 12, 20];

/** The glaze: a deep chocolate-black, with big lava-red drips running down from the rim (and down the cone from
 *  the crater); the fire's hot rim on the edges turned to it, its tongues in the gloss, the bar's warm bounce under
 *  the belly. */
function glaze(p: V3, n: V3, d: V3, onCone: boolean): RGB {
  const nv = Math.max(0, -(n[0] * d[0] + n[1] * d[1] + n[2] * d[2]));
  const ang = Math.atan2(p[1], p[0]);
  // the drips: tongues of red glaze from the top edge down, each its own length, rounded at the end
  const top = onCone ? CONE.h : BOWL.h;
  const k = onCone ? 7 : 12;
  const cell = Math.floor(((ang / TAU) * k + 10) % k);
  const fa = (((ang / TAU) * k + 10) % 1) - 0.5;
  const len = (onCone ? 0.25 : 0.16) + (onCone ? 0.45 : 0.42) * hash(cell, onCone ? 5 : 2);
  const wid = (onCone ? 0.3 : 0.2) + 0.1 * hash(cell, 9);
  const down = top - p[2];
  const tongue = Math.abs(fa) < wid * (down > len - wid * 0.4 ? Math.sqrt(Math.max(0, 1 - ((down - len + wid * 0.4) / (wid * 0.4)) ** 2)) : 1) && down < len;
  const band = down < (onCone ? 0.1 : 0.07);
  const red = tongue || band;
  let alb: RGB = red ? lerp3(hx('#d8300c'), hx('#ff6a18'), fbm(ang * 4, p[2] * 9, 2)) : lerp3(hx('#2a1810'), hx('#4a2a18'), fbm(ang * 3 + 2, p[2] * 6, 2));
  if (!red) alb = lerp3(alb, hx('#6a3a1c'), 0.3 * smooth(0.6, 0.85, fbm(ang * 8, p[2] * 14, 2)));
  // the drips thicker in the middle than at their edges: hotter and paler along their spines
  if (tongue && !band) alb = lerp3(alb, hx('#ff9a3a'), 0.5 * smooth(wid * 0.8, 0, Math.abs(fa)));
  // the cone's glaze crackled: a web of fine dark lines
  if (onCone && !red) {
    const cr = Math.abs(fbm(ang * 5 + 3, p[2] * 7, 3) - 0.5);
    if (cr < 0.014) alb = mul3(alb, 0.65);
  }
  const [lit] = fireLight(p, n, !onCone, onCone ? 0.6 : 0.1);
  let c: RGB = [alb[0] * (0.12 + 3.4 * lit) + SHADE[0], alb[1] * (0.1 + 2.7 * lit) + SHADE[1], alb[2] * (0.12 + 1.9 * lit) + SHADE[2]];
  // the drips stand proud of the glaze: a thin dark edge round each one
  if (tongue && !band) {
    const edge = wid - Math.abs(fa);
    if (edge < 0.05) c = mul3(c, 0.6);
  }
  // the lava glaze's own colour holds in the shade (a bright glaze), the dark glaze falls away
  if (red) c = add3(c, alb, 0.4);
  // each drip's end a glossy bead: a hard glint high on its rounded end
  if (tongue && !band) {
    const bead = len2((fa + 0.08) / wid, (down - len + wid * 0.32) / 0.05);
    if (bead < 0.32) c = add3(c, hx('#ffe8c0'), 1.4 * smooth(0.32, 0.12, bead));
  }
  // the gloss mirrors the cellar: the fire-lit bricks above and behind, warm, the dark bar below
  const rv = reflectV(d, n);
  c = add3(c, hx('#c0602a'), (0.25 + 0.75 * (1 - nv) ** 2.5) * smooth(-0.2, 0.5, rv[2]) * (red ? 0.6 : 1));
  // the bar's warm light thrown back up under the belly
  c = add3(c, mul3(alb, 0.5), 0.6 * smooth(0, -0.8, n[2]) * smooth(0.4, 0, p[2]));
  // the rim: the fire's gold hard along the edges turned to it; cool on the far side
  const lx = FIRE_C[0] - p[0];
  const ly = FIRE_C[1] - p[1];
  const lz = FIRE_C[2] - p[2];
  const ll = len3(lx, ly, lz);
  const side = smooth(-0.1, 0.6, (n[0] * lx + n[1] * ly + n[2] * lz) / ll);
  const fres = (1 - nv) ** 2.5;
  c = add3(c, hx('#ffb850'), 2.2 * fres * side / (1 + 0.25 * ll * ll));
  c = add3(c, hx('#3a4a7a'), 0.55 * fres * (1 - side));
  // the gloss: the fire in it, hard, and a broad sheen
  const r = reflectV(d, n);
  c = add3(c, hx('#fff0c8'), 3.2 * fireGlint(p, r, 0.32));
  let hx0 = lx / ll - d[0];
  let hy0 = ly / ll - d[1];
  let hz0 = lz / ll - d[2];
  const hl = len3(hx0, hy0, hz0);
  hx0 /= hl;
  hy0 /= hl;
  hz0 /= hl;
  const nh = Math.max(0, n[0] * hx0 + n[1] * hy0 + n[2] * hz0);
  c = add3(c, hx('#ffc070'), 1.1 * nh ** 40);
  // the glaze's two hard window glints, high on the shoulders either side (the fire-lit vault in the gloss): crisp
  // tapered streaks, gold-white
  if (!onCone) {
    for (const sx of [-1, 1]) {
      const wx = sx * 0.5;
      const k0 = n[0] * wx + n[1] * -0.72 + n[2] * 0.48;
      const kk = k0 / len3(wx, 0.72, 0.48);
      // tall and narrow: tight across the bowl, looser up and down it
      const across = Math.abs(n[0] * 0.82 - sx * 0.48 * 0.82);
      const streak = smooth(0.94, 0.965, kk) * smooth(0.07, 0.03, across);
      c = add3(c, hx('#ffe8c0'), 1.0 * streak);
      c = add3(c, hx('#ffb060'), 0.3 * smooth(0.9, 0.96, kk));
    }
  } else {
    // the crater's lip hot where the fire sits on it
    c = add3(c, hx('#ffb040'), 1.6 * smooth(CONE.h - 0.22, CONE.h, p[2]));
    // an ember ring right at the lip, white-gold, hard-edged
    c = add3(c, hx('#fff0c0'), 1.4 * smooth(CONE.h - 0.07, CONE.h - 0.05, p[2]));
  }
  return c;
}

/** The punch: amber rum and fruit juice, lit through from the fire above, ice and a slice of orange in it, the
 *  flames' reflection in its surface. */
function shadePunch(p: V3, d: V3): RGB {
  const r = len2(p[0], p[1]);
  let c: RGB = lerp3(hx('#8a2a08'), hx('#ff9a28'), smooth(bowlR(BOWL.punch) - BOWL.wall, CONE.base, r));
  // ripples
  c = mul3(c, 0.85 + 0.3 * fbm(p[0] * 9, p[1] * 9, 2));
  // ice: pale facets floating
  const ix = p[0] * 5.5 + 3;
  const iy = p[1] * 5.5;
  const ci = Math.floor(ix);
  const cj = Math.floor(iy);
  if (hash(ci, cj) > 0.7 && Math.max(Math.abs(ix - ci - 0.5), Math.abs(iy - cj - 0.5)) < 0.27) c = lerp3(c, hx('#ffe8c8'), 0.6);
  const rr = reflectV(d, [0, 0, 1]);
  c = add3(c, hx('#fff4d0'), 2.6 * fireGlint(p, rr, 0.18));
  return c;
}
/** The rum in the crater: white-hot, the fire's root. */
function shadeRum(p: V3): RGB {
  const r = len2(p[0], p[1]);
  return lerp3(hx('#fff8e0'), hx('#ffb040'), smooth(0, CONE.crater, r));
}

function shadeStraw(p: V3, n: V3, d: V3, i: number): RGB {
  const s = STRAWS[i];
  const bx = s.b[0] - s.a[0];
  const by = s.b[1] - s.a[1];
  const bz = s.b[2] - s.a[2];
  const along = ((p[0] - s.a[0]) * bx + (p[1] - s.a[1]) * by + (p[2] - s.a[2]) * bz) / (bx * bx + by * by + bz * bz);
  // candy stripes, spiralling
  const stripe = Math.sin(along * 40 + Math.atan2(n[2], n[0]) * 2) > 0;
  const alb = i === 0 ? (stripe ? hx('#e8e0d0') : hx('#d0201a')) : stripe ? hx('#e8e0d0') : hx('#1a8a5a');
  const [lit] = fireLight(p, n, false, 0.2);
  let c: RGB = [alb[0] * (0.1 + 2.4 * lit) + SHADE[0], alb[1] * (0.1 + 2.0 * lit) + SHADE[1], alb[2] * (0.1 + 1.4 * lit) + SHADE[2]];
  const r = reflectV(d, n);
  c = add3(c, hx('#fff0c8'), 1.6 * fireGlint(p, r, 0.4));
  // the fire's rim on the side turned to it
  const lx = FIRE_C[0] - p[0];
  const lz = FIRE_C[2] - p[2];
  const side = smooth(0, 0.5, (n[0] * lx + n[2] * lz) / len2(lx, lz));
  c = add3(c, hx('#ffb850'), 1.6 * side * (1 - Math.max(0, -(n[0] * d[0] + n[1] * d[1] + n[2] * d[2]))) ** 1.5);
  return c;
}
function shadeStick(p: V3, n: V3): RGB {
  const [lit] = fireLight(p, n, false, 0.3);
  const alb = hx('#c89040');
  return [alb[0] * (0.15 + 2.6 * lit) + SHADE[0], alb[1] * (0.12 + 2.1 * lit) + SHADE[1], alb[2] * (0.1 + 1.4 * lit) + SHADE[2]];
}

/** The bar top: a strip of dark polished wood, its grain along it; the fire's pool and its streak in the varnish,
 *  the bowl's shadow thrown forward. */
function shadeBar(p: V3, d: V3): RGB {
  const n: V3 = [0, 0, 1];
  const g = fbm(p[0] * 1.2, p[1] * 16, 3);
  let alb: RGB = lerp3(hx('#3a1c0e'), hx('#7a4220'), g);
  if (Math.abs(Math.sin(p[1] * 50 + 6 * fbm(p[0] * 0.7, p[1] * 3, 2))) > 0.96) alb = mul3(alb, 0.6);
  const [lit] = fireLight(p, n, true);
  let c: RGB = [alb[0] * (0.12 + 8 * lit) + SHADE[0], alb[1] * (0.1 + 5.6 * lit) + SHADE[1], alb[2] * (0.12 + 3.2 * lit) + SHADE[2]];
  // the varnish: the fire's streak, hard, down the bar towards us
  const r = reflectV(d, n);
  c = add3(c, hx('#ffd080'), 1.8 * fireGlint(p, r, 0.22));
  c = add3(c, hx('#ff9a40'), 0.5 * fireGlint(p, r, 0.6));
  // the varnish's long streaks along the grain, lit where the fire reaches
  const streak = smooth(0.82, 0.95, fbm(p[0] * 0.6 + 7, p[1] * 30, 2));
  c = add3(c, hx('#ffb060'), 2.2 * lit * streak);
  // contact under the foot
  const ao = clamp(bowlD(p[0], p[1], p[2] + 0.001) / 0.18, 0, 1);
  c = mul3(c, 0.3 + 0.7 * ao);
  // the bar's front edge: a rounded nosing catching the fire
  c = add3(c, hx('#ffb060'), 0.7 * smooth(BAR_F + 0.08, BAR_F, p[1]) * Math.exp(-p[0] * p[0] * 0.3));
  return c;
}
/** The brass rail: a polished tube, the fire's hot streak along its top, the dark bar below in it. */
function shadeRail(p: V3, n: V3, d: V3): RGB {
  const r = reflectV(d, n);
  let c: RGB = lerp3(hx('#2a1808'), hx('#b07a2a'), smooth(-0.5, 0.5, r[2]));
  const [lit] = fireLight(p, n, true, 0.2);
  c = add3(c, hx('#ffb040'), 1.6 * lit);
  // the fire in it: a hard bright streak along its top near the bowl
  c = add3(c, hx('#fff0c0'), 2.6 * smooth(0.55, 0.85, n[2]) * smooth(0.4, 0.9, n[1] * -0.2 + n[2]) * Math.exp(-p[0] * p[0] * 0.35));
  c = add3(c, hx('#fff6d8'), 3 * fireGlint(p, r, 0.5));
  return c;
}
/** The bar's front below the rail: dark panelled wood, falling into the dark. */
function shadeFront(p: V3): RGB {
  const g = fbm(p[0] * 1.3, p[2] * 18, 2);
  let c: RGB = lerp3(hx('#1a0e08'), hx('#34200e'), g);
  const px = (((p[0] + 10) % 1.4) + 1.4) % 1.4;
  if (px < 0.03) c = mul3(c, 0.4);
  if (px > 0.03 && px < 0.07) c = add3(c, hx('#5a3418'), 0.5);
  c = add3(c, hx('#a05a24'), 0.5 * smooth(-0.35, -0.12, p[2]) * Math.exp(-p[0] * p[0] * 0.25));
  return c;
}

function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  // the bar's planes: its top (z 0, in front of the back wall), the rail, the front
  let tb = 1e9;
  let bid = 0;
  if (d[2] < 0) {
    const t = -EYE[2] / d[2];
    const py = EYE[1] + d[1] * t;
    if (py > BAR_F && py < BACK) {
      tb = t;
      bid = ID_BAR;
    }
  }
  // the rail: a cylinder along x
  {
    const oy = EYE[1] - RAIL[0];
    const oz = EYE[2] - RAIL[1];
    const a = d[1] * d[1] + d[2] * d[2];
    const b = oy * d[1] + oz * d[2];
    const c = oy * oy + oz * oz - RAIL[2] * RAIL[2];
    const h = b * b - a * c;
    if (h > 0) {
      const t = (-b - Math.sqrt(h)) / a;
      if (t > 0 && t < tb) {
        tb = t;
        bid = ID_RAIL;
      }
    }
  }
  if (!bid && d[1] > 0) {
    const t = (BAR_F - EYE[1]) / d[1];
    if (EYE[2] + d[2] * t < 0) {
      tb = t;
      bid = ID_FRONT;
    }
  }
  // the bowl and all in it
  const ox = EYE[0] - BOUND_C[0];
  const oy = EYE[1] - BOUND_C[1];
  const oz = EYE[2] - BOUND_C[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2];
  const h = b * b - (ox * ox + oy * oy + oz * oz - BOUND_R * BOUND_R);
  if (h > 0) {
    const t0 = Math.max(0, -b - Math.sqrt(h));
    const t = march((p) => solidsD(p[0], p[1], p[2]), EYE, d, t0, Math.min(tb, 16), 0.0008, 160);
    if (t > 0) {
      const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
      const n = normalAt((q) => solidsD(q[0], q[1], q[2]), p, 0.0012);
      const db = bowlD(p[0], p[1], p[2]);
      const dc = coneD(p[0], p[1], p[2]);
      const dp = punchD(p[0], p[1], p[2]);
      const dr = rumD(p[0], p[1], p[2]);
      const ds0 = capsule(p[0], p[1], p[2], STRAWS[0].a, STRAWS[0].b, STRAWS[0].r);
      const ds1 = capsule(p[0], p[1], p[2], STRAWS[1].a, STRAWS[1].b, STRAWS[1].r);
      const dk = capsule(p[0], p[1], p[2], STICK.a, STICK.b, STICK.r);
      const m = Math.min(db, dc, dp, dr, ds0, ds1, dk);
      if (m === dr) return { id: ID_RUM, c: shadeRum(p) };
      if (m === dk) return { id: ID_STICK, c: shadeStick(p, n) };
      if (m === ds0) return { id: ID_STRAW, c: shadeStraw(p, n, d, 0) };
      if (m === ds1) return { id: ID_STRAW + 1, c: shadeStraw(p, n, d, 1) };
      if (m === dp) return { id: ID_PUNCH, c: shadePunch(p, d) };
      if (m === dc) return { id: ID_CONE, c: glaze(p, n, d, true) };
      return { id: ID_BOWL, c: glaze(p, n, d, false) };
    }
  }
  if (!bid) return null;
  const p: V3 = [EYE[0] + d[0] * tb, EYE[1] + d[1] * tb, EYE[2] + d[2] * tb];
  if (bid === ID_BAR) return { id: bid, c: shadeBar(p, d) };
  if (bid === ID_RAIL) return { id: bid, c: shadeRail(p, [0, (p[1] - RAIL[0]) / RAIL[2], (p[2] - RAIL[1]) / RAIL[2]], d) };
  return { id: bid, c: shadeFront(p) };
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 0) return hi >= ID_BAR ? (hi === ID_RAIL ? 2.4 : 0) : 3.6;
  if (lo >= ID_BAR) return hi === ID_RAIL ? 2.2 : 1.6;
  if (hi >= ID_BAR) return lo === ID_BOWL ? 3.6 : 2.6;
  if (lo === ID_PUNCH || hi === ID_PUNCH) return 2;
  if (lo === ID_CONE && hi === ID_RUM) return 1.6;
  return 2.6;
}

// ——— the cellar's bricks ———

/** A brick wall's colour at [u, v] (world units across and up), lit by the fire with normal n (tu, tv its axes). */
function brick(p: V3, n: V3, u: number, v: number, tu: V3, tv: V3): RGB {
  const BH = 0.17;
  const BW = 0.42;
  const row = Math.floor(v / BH);
  const fv = v / BH - row;
  const uu = u / BW + (row % 2) * 0.5;
  const col = Math.floor(uu);
  const fu = uu - col;
  const id = hash(col, row);
  // aged red-brown bricks, some darker and sooty, some paler; pitted
  let alb: RGB = lerp3(hx('#5a2414'), hx('#9a4a28'), 0.5 * id + 0.5 * fbm(u * 6 + id * 7, v * 8, 2));
  if (hash(col + 7, row) > 0.8) alb = mul3(alb, 0.55);
  alb = mul3(alb, 0.85 + 0.25 * fbm(u * 22, v * 22, 2));
  const du = Math.min(fu, 1 - fu) * BW;
  const dv = Math.min(fv, 1 - fv) * BH;
  const edge = Math.min(du, dv);
  // each brick's face bevelled: near an edge the normal turns towards it
  let nn = n;
  const bev = 0.035;
  if (edge < bev) {
    const k = (1 - edge / bev) * 0.8;
    const ax = du < dv ? 0 : fv < 0.5 ? -1 : 1;
    const au = du < dv ? (fu < 0.5 ? -1 : 1) : 0;
    nn = [n[0] + k * (au * tu[0] + ax * tv[0]), n[1] + k * (au * tu[1] + ax * tv[1]), n[2] + k * (au * tu[2] + ax * tv[2])];
    const l = len3(nn[0], nn[1], nn[2]);
    nn = [nn[0] / l, nn[1] / l, nn[2] / l];
  }
  // the light: a little per brick (so each face reads flat) and a little per pixel
  const mid: V3 = [p[0] + tu[0] * (0.5 - fu) * BW, p[1] + tu[1] * (0.5 - fu) * BW, p[2] + tv[2] * (0.5 - fv) * BH];
  const [l1] = fireLight(mid, n, false);
  const [l2] = fireLight(p, nn, false);
  const lit = 0.6 * l1 + 0.4 * l2 + 0.6 * Math.max(0, l2 - l1);
  let c: RGB = [alb[0] * (0.14 + 2.6 * lit) + SHADE[0] * 0.6, alb[1] * (0.12 + 1.9 * lit) + SHADE[1] * 0.6, alb[2] * (0.14 + 1.2 * lit) + SHADE[2] * 0.6];
  // the mortar: dark, recessed
  if (edge < 0.016) c = mul3(lerp3(c, hx('#2a1c14'), 0.5), 0.35 + 0.3 * lit);
  return c;
}

function cellarPx(x: number, y: number, o: Float32Array): void {
  const d = CAM.ray(x, y);
  // the back wall, unless the ray meets the vault first
  const tw = (BACK - EYE[1]) / d[1];
  let p: V3 = [EYE[0] + d[0] * tw, BACK, EYE[2] + d[2] * tw];
  let c: RGB;
  // the vault: the cylinder round the x axis at (VY, VZ), radius VR; only where it's above the wall's top
  const oy = EYE[1] - VY;
  const oz = EYE[2] - VZ;
  const a = d[1] * d[1] + d[2] * d[2];
  const b = oy * d[1] + oz * d[2];
  const cc = oy * oy + oz * oz - VR * VR;
  const tv = (-b + Math.sqrt(Math.max(0, b * b - a * cc))) / a;
  const pv: V3 = [EYE[0] + d[0] * tv, EYE[1] + d[1] * tv, EYE[2] + d[2] * tv];
  if (tv < tw && pv[2] > VZ) {
    p = pv;
    const ang = Math.atan2(pv[1] - VY, pv[2] - VZ);
    const n: V3 = [0, -Math.sin(ang), -Math.cos(ang)];
    c = brick(p, n, p[0], ang * VR + 5, [1, 0, 0], [0, Math.cos(ang), -Math.sin(ang)]);
  } else {
    c = brick(p, [0, -1, 0], p[0], p[2], [1, 0, 0], [0, 0, 1]);
  }
  put(o, c);
}

// ——— the flames: a few big hard tongues, white-gold at the core to orange at the tips, inked ———

interface Tongue {
  bx: number;
  by: number;
  h: number;
  w: number;
  lean: number;
}
const [CRX, CRY] = CAM.proj([0, -0.02, RUM_Z]);
const PX_U = CRY - CAM.proj([0, -0.02, RUM_Z + 1])[1];
const TONGUES: Tongue[] = [
  { bx: CRX - 20, by: CRY + 1, h: PX_U * 1.0, w: PX_U * 0.19, lean: -0.13 },
  { bx: CRX + 21, by: CRY + 1, h: PX_U * 1.1, w: PX_U * 0.2, lean: 0.12 },
  { bx: CRX, by: CRY + 7, h: PX_U * 1.58, w: PX_U * 0.28, lean: 0.02 },
];
function tear(f: Tongue, x: number, y: number, scale: number, lift: number): [number, number] {
  const h = f.h * scale;
  const w = f.w * scale;
  const by = f.by - lift * f.h;
  const v = (by - y) / h;
  const xc = f.bx + f.lean * f.h * v * v + 0.04 * f.h * Math.sin(v * 4.5 + f.bx) * v;
  const vb = 0.24;
  if (v <= vb) return [len2(x - f.bx - f.lean * f.h * vb * vb, y - (by - vb * h)) - w, v];
  if (v > 1) return [9, v];
  return [Math.abs(x - xc) - w * (1 - (v - vb) / (1 - vb)) ** 1.3, v];
}
function flamesPx(x: number, y: number, o: Float32Array): void {
  // the tongues back to front (the side ones, then the tall middle one over them), each inked
  let out: RGB | null = null;
  let alpha = 0;
  for (const f of TONGUES) {
    if (Math.abs(x - f.bx) > f.w * 2 + f.h * 0.3 || y > f.by + f.w * 1.2 || y < f.by - f.h * 1.1) continue;
    const [sd, v] = tear(f, x, y, 1, 0);
    if (sd > 1.4) continue;
    // the skin: orange, deepening to a red-orange at the tip; the body gold; the core white-hot
    let c: RGB = lerp3(hx('#ff8a1c'), hx('#f0501a'), smooth(0.45, 0.95, v));
    const [s2] = tear(f, x, y, 0.74, 0.03);
    if (s2 < 0.6) c = lerp3(c, lerp3(hx('#ffd850'), hx('#ffb030'), smooth(0.3, 0.9, v)), smooth(0.6, -0.6, s2));
    const [s3] = tear(f, x, y, 0.48, 0.06);
    if (s3 < 0.6) c = lerp3(c, lerp3(hx('#ffffff'), hx('#fff0b0'), smooth(0.1, 0.7, v)), smooth(0.6, -0.8, s3));
    c = lerp3(c, hx('#5a1606'), smooth(-1.6, -0.6, sd));
    const a = smooth(1.4, 0.4, sd);
    out = out ? lerp3(out, c, a) : c;
    alpha = Math.max(alpha, a);
  }
  if (out) put(o, out, alpha);
}

// ——— the clock over the bar, at five ———

const CLOCK = { x: 452, y: 70, r: 46 };
function clock(ctx: Ctx): void {
  const { x, y, r } = CLOCK;
  const [fx, fy] = [TONGUES[2].bx, TONGUES[2].by - TONGUES[2].h * 0.4];
  const ang = Math.atan2(fy - y, fx - x);
  ctx.save();
  // its shadow on the bricks, thrown away from the fire
  ctx.fillStyle = 'rgba(8,4,2,0.55)';
  ctx.beginPath();
  ctx.arc(x - Math.cos(ang) * 8, y - Math.sin(ang) * 6, r + 2, 0, TAU);
  ctx.fill();
  // the case: dark wood, a brass bezel lit on the side towards the fire
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  const bg = ctx.createLinearGradient(x + Math.cos(ang) * r, y + Math.sin(ang) * r, x - Math.cos(ang) * r, y - Math.sin(ang) * r);
  bg.addColorStop(0, '#ffd070');
  bg.addColorStop(0.35, '#a06a24');
  bg.addColorStop(1, '#2a1808');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // the face: cream, warmed towards the fire
  ctx.beginPath();
  ctx.arc(x, y, r - 7, 0, TAU);
  const fg = ctx.createRadialGradient(x + Math.cos(ang) * r * 0.5, y + Math.sin(ang) * r * 0.5, 2, x, y, r);
  fg.addColorStop(0, '#fff0cc');
  fg.addColorStop(0.6, '#d8b888');
  fg.addColorStop(1, '#6a5038');
  ctx.fillStyle = fg;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // the numerals' marks: bold bars at the quarters, the 5 marked red
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU - Math.PI / 2;
    const q = i % 3 === 0;
    ctx.strokeStyle = i === 5 ? '#c81a10' : '#2a1a10';
    ctx.lineWidth = q || i === 5 ? 3.6 : 1.8;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 11), y + Math.sin(a) * (r - 11));
    ctx.lineTo(x + Math.cos(a) * (r - (q || i === 5 ? 18 : 15)), y + Math.sin(a) * (r - (q || i === 5 ? 18 : 15)));
    ctx.stroke();
  }
  // the hands at five: the hour hand on the 5, the minute hand straight up
  ctx.lineCap = 'round';
  const hand = (a: number, l: number, w: number, col: string): void => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l);
    ctx.stroke();
  };
  hand((5 / 12) * TAU, 21, 6, INK);
  hand((5 / 12) * TAU, 20, 3.2, '#3a2416');
  hand(0, 30, 4.6, INK);
  hand(0, 29, 2.2, '#3a2416');
  ctx.fillStyle = '#c89040';
  ctx.beginPath();
  ctx.arc(x, y, 3.4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // the glass: one hard glint of the fire on the side towards it
  ctx.strokeStyle = 'rgba(255,236,190,0.85)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(x, y, r - 12, ang - 0.5, ang + 0.2);
  ctx.stroke();
  ctx.restore();
}

// ——— the tag on the swizzle stick ———

const [TGX, TGY] = CAM.proj(STICK.b);
function tag(ctx: Ctx): void {
  ctx.save();
  // the stick's top: a little ball
  ctx.fillStyle = '#e8b050';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(TGX, TGY, 5, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // the tag hangs off it on a loop of string, swung out to the right
  const w = 92;
  const h = 56;
  const cx = TGX + 54;
  const cy = TGY + 34;
  const rot = 0.2;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(TGX + 3, TGY + 2);
  ctx.quadraticCurveTo(TGX + 14, TGY + 18, cx - (w / 2 - 12) * Math.cos(rot), cy - (w / 2 - 12) * Math.sin(rot));
  ctx.stroke();
  ctx.strokeStyle = '#e8d8b0';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  // its shadow on the bricks behind, thrown away from the fire
  ctx.fillStyle = 'rgba(8,4,2,0.5)';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 9, -h / 2 + 6, w, h, 6);
  ctx.fill();
  const shape = (): void => {
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 16, -h / 2);
    ctx.lineTo(w / 2 - 5, -h / 2);
    ctx.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + 5);
    ctx.lineTo(w / 2, h / 2 - 5);
    ctx.quadraticCurveTo(w / 2, h / 2, w / 2 - 5, h / 2);
    ctx.lineTo(-w / 2 + 16, h / 2);
    ctx.lineTo(-w / 2, 0);
    ctx.closePath();
  };
  shape();
  const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, '#fff4d0');
  g.addColorStop(0.55, '#f0d8a0');
  g.addColorStop(1, '#a88a62');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // the fire's gold along its edges towards it
  ctx.strokeStyle = 'rgba(255,190,90,0.95)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 3, 1);
  ctx.lineTo(-w / 2 + 16, -h / 2 + 2.5);
  ctx.lineTo(w / 2 - 7, -h / 2 + 2.5);
  ctx.stroke();
  // the hole, ringed
  ctx.beginPath();
  ctx.arc(-w / 2 + 12, 0, 4.4, 0, TAU);
  ctx.fillStyle = '#c8a870';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-w / 2 + 12, 0, 2, 0, TAU);
  ctx.fillStyle = '#1a1208';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 26px Fredoka, sans-serif';
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = '#5a0c08';
  ctx.strokeText('25%', 9, -9);
  ctx.fillStyle = '#d8241a';
  ctx.fillText('25%', 9, -9);
  ctx.font = '800 17px Fredoka, sans-serif';
  ctx.fillStyle = '#2a1a10';
  ctx.fillText('OFF', 9, 15);
  ctx.restore();
}

const FIRE_S: [number, number] = [CRX, CRY - PX_U * 0.45];
const L = keyLight({ x: FIRE_S[0], y: FIRE_S[1], col: '#ff9a30', reach: 280, dark: '#0e0806', fill: '#3a2a3a', hot: '#fff4d8', rimCol: '#ffd090' });

export const HAPPYHOUR_CARD: CardSceneSpec = {
  id: 'happyhour',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 160, r: 124 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, cellarPx);
        L.surround(ctx, 0.22);
        clock(ctx);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 3, sample, inkW, hex(INK), 120);
        glowAt(ctx, FIRE_S[0], FIRE_S[1], PX_U * 0.9, '#ff9a30', 0.22, 1.3);
        pixels(ctx, { x: CRX - 90, y: 0, w: 180, h: CRY + 20 }, flamesPx, 3);
        tag(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.1, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.2, 0.55),
};

registerCardScene(HAPPYHOUR_CARD);
