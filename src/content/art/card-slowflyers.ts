// Slow Flyers' card (Common: a still; Common batch 50, the gate's SF10, the balloon on the ceiling). The card keeps the
// flyers (the tip balloons, the gulls) on screen longer, so the picture is a flyer that won't leave: from a worm's-eye
// view close under the ceiling of a grand old café at night, the Tip Balloon (a fat glossy gold sphere with a big
// stamped coin, its knot at the bottom) has floated up and stuck in the corner where the barrel-vaulted plaster meets a
// deep cornice, its short, thick, curled ribbon hanging out of reach. No foot.
//
// Lit with the kit's lighting pass (keyLight): the balloon is the only light and the brightest read, near-white at its
// crown where it touches the plaster to deep amber at its knot, one hard stretched highlight on the latex. Its light
// lands as hard stepped gold: a pool on the vault round the contact, cut by the shadows of the vault's three broad
// transverse ribs (the nearest pressed against the balloon), rims on the ribs and on the cornice's big mouldings (a
// bead, an ovolo, the corona's nose) and on a ceiling rose's dome, the corona's shadow cut hard across the mouldings
// below it. The counter-colour is the plaster's deep plum shade.
//
// Far to near, per pixel in one 3D scene: the vault and the wall in one analytic ray test (dusty rose plaster in a few
// big planes, the light in hard steps); traced pixel by pixel with march.ts and inked: the cornice (an extruded
// profile), the vault's ribs, the ceiling rose, the balloon (its coin and knot) and the ribbon.
//
// Scale: the balloon about 160 across, the ribbon hanging under it to the clear band's foot.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#120608';
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const nrm = (v: V3): V3 => {
  const l = len3(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const crossV = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ——— the room (world units: z up, y away towards the wall; the balloon's middle at the origin) ———

/** The balloon: a sphere a little taller than wide. */
const BR = 1;
const BZ = 1.06;
/** The wall's face (below the cornice). */
const WY = 1.2;
/** The cornice: from ZB up to ZT on the wall, its corona projecting CO out. */
const ZT = -0.95;
const ZB = ZT - 1.62;
const CO = 0.92;
/** The vault: a barrel along x springing at the cornice's top from the wall's line, its axis at (VY, ZT). */
const VR = 3.3;
const VY = WY - VR;

const CAM0 = camera({ cx: 300, cy: 128, k: 440, pitch: (-14 * Math.PI) / 180, dist: 5.6 });
/** The camera swung round the balloon (about z) so the cornice runs off at a slant: the room turned by YAW. */
const YAW = (-46 * Math.PI) / 180;
const CY = Math.cos(YAW);
const SY = Math.sin(YAW);
const rotZ = (v: V3, s: number): V3 => [CY * v[0] - s * v[1], s * v[0] + CY * v[1], v[2]];
const CAM = {
  eye: rotZ(CAM0.eye, SY),
  ray: (x: number, y: number): V3 => rotZ(CAM0.ray(x, y), SY),
  proj: (p: V3) => CAM0.proj(rotZ(p, -SY)),
};
const EYE = CAM.eye;

// ——— the light: the balloon, an emitting sphere ———

const ORIGIN: V3 = [0, 0, 0];
/** The balloon's lower front, the part of it that faces the cornice: a second, smaller light point there. */
const LOW: V3 = [0, -0.42, -0.72];
/** The balloon's light at p (normal n): N·L (wrapped) over an inverse square from its surface. */
function bLight(p: V3, n: V3, wrap = 0.05, gain = 1, at: V3 = ORIGIN, r = BR): number {
  const dx = at[0] - p[0];
  const dy = at[1] - p[1];
  const dz = at[2] - p[2];
  const dd = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
  const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / dd;
  const s = Math.max(0, dd - r * 0.85);
  return (gain * clamp((nl + wrap) / (1 + wrap), 0, 1)) / (0.25 + 0.3 * s * s);
}

// ——— the cornice: a profile in (u out from the wall, z), extruded along x ———

/** The profile's distance (2D), top to bottom: the corona (a deep slab with a rounded nose), a cove cut up under
 *  it, a big ovolo bulging up and out, a half-round bead, on a backing slab down to the frieze. */
function profD(u: number, z: number): number {
  // the backing
  let d = Math.max(u - 0.2, -u, ZB - z, z - ZT);
  // the corona
  {
    const z0 = ZT - 0.32;
    const box = Math.max(u - (CO - 0.16), -u, z0 - z, z - ZT);
    const nose = len2(u - (CO - 0.16), z - (z0 + 0.16)) - 0.16;
    d = Math.min(d, box, nose);
  }
  // the cove: a slab under the corona with a concave quarter cut from its underside
  {
    const z0 = ZT - 0.64;
    const z1 = ZT - 0.3;
    const box = Math.max(u - 0.74, -u, z0 - z, z - z1);
    const cut = -(len2(u - 0.8, z - z0) - 0.44);
    d = Math.min(d, Math.max(box, cut));
  }
  // the ovolo: a quarter round bulging up and out
  {
    const cz = ZT - 1.06;
    d = Math.min(d, Math.max(len2(u - 0.14, z - cz) - 0.44, cz - z, -u));
  }
  // a fillet and the bead under it
  d = Math.min(d, Math.max(u - 0.34, -u, ZT - 1.14 - z, z - (ZT - 1.06)));
  d = Math.min(d, len2(u - 0.2, z - (ZT - 1.32)) - 0.18);
  return d;
}
const corniceD = (p: V3): number => {
  const u = WY - p[1];
  // far off, a bound
  if (u < -0.3 || p[2] > ZT + 0.3) return Math.max(-u - 0.2, p[2] - ZT - 0.2, 0.05);
  return profD(u, p[2]);
};
/** Which moulding a cornice point is on (for its id and its ink): 1 bead, 2 ovolo, 3 cove, 4 corona. */
function moulding(p: V3): number {
  const z = p[2];
  if (z < ZT - 1.1) return 1;
  if (z < ZT - 0.64) return 2;
  if (z < ZT - 0.32) return 3;
  return 4;
}
/** How lit a point is by the balloon past the cornice: a soft 2D shadow march towards the balloon's middle (the
 *  profile is the same all along x), its penumbra from the balloon's size. */
function corniceShadow(p: V3, at: V3 = ORIGIN): number {
  const u0 = WY - p[1];
  const z0 = p[2];
  // towards the light point in (u, z): u grows towards the wall
  const du = WY - at[1] - u0;
  const dz = at[2] - z0;
  const L = len2(du, dz);
  const eu = du / L;
  const ez = dz / L;
  let s = 1;
  // (start clear of the surface itself, or it shadows itself)
  let t = 0.09;
  for (let i = 0; i < 40 && t < L - 0.3; i++) {
    const h = profD(u0 + eu * t, z0 + ez * t);
    // the light's angular size: the balloon's radius over the distance left
    const cone = (BR * 0.6 * t) / L;
    s = Math.min(s, clamp((h + cone) / (2 * cone + 1e-3), 0, 1));
    if (s <= 0) return 0;
    t += Math.max(0.02, h);
  }
  return s;
}

// ——— the vault's three transverse ribs: broad flat plaster bands springing from the cornice, arching over ———

const RIBS_X = [-2.15, 1.62, 4.3];
const RIB_HW = 0.3;
function ribsD(p: V3): number {
  if (p[2] < ZT - 0.05) return ZT - p[2];
  const r = len2(p[1] - VY, p[2] - ZT);
  // the band: from just inside the vault's surface to 0.16 proud of it
  const ring = Math.max(r - VR - 0.02, VR - 0.16 - r);
  let dx = 1e9;
  for (const x of RIBS_X) dx = Math.min(dx, Math.abs(p[0] - x) - RIB_HW);
  return Math.max(ring, dx, ZT - p[2]);
}

// ——— the ceiling rose: a dome on a ring, set on the vault to the left of the balloon ———

const ROSE_A = 1.0;
const ROSE_X = 2.95;
const ROSE_N: V3 = [0, -Math.cos(ROSE_A), -Math.sin(ROSE_A)];
const ROSE_C: V3 = [ROSE_X, VY + VR * Math.cos(ROSE_A), ZT + VR * Math.sin(ROSE_A)];
const ROSE_U: V3 = [1, 0, 0];
const ROSE_V: V3 = crossV(ROSE_N, ROSE_U);
function roseD(p: V3): number {
  const x = p[0] - ROSE_C[0];
  const y = p[1] - ROSE_C[1];
  const z = p[2] - ROSE_C[2];
  if (x * x + y * y + z * z > 1.6) return Math.sqrt(x * x + y * y + z * z) - 1.0;
  const h = -(x * ROSE_N[0] + y * ROSE_N[1] + z * ROSE_N[2]);
  const a = x * ROSE_U[0] + y * ROSE_U[1] + z * ROSE_U[2];
  const b = x * ROSE_V[0] + y * ROSE_V[1] + z * ROSE_V[2];
  const r = len2(a, b);
  // the ring: a flat round boss with a rounded edge, standing out of the plaster
  const ring = Math.max(r - 0.66, h - 0.08, -h - 0.2);
  // its edge a torus bead
  const bead = len2(r - 0.63, h - 0.08) - 0.08;
  // the dome in its middle
  const dome = len3(a, b, h + 0.08) - 0.48;
  return Math.min(ring, bead, dome);
}

// ——— the balloon: the sphere, its knot and the coin stamped on its face ———

/** The balloon pressed into the vault: its crown flattened where the plaster stops it. */
const ballD = (p: V3): number => {
  const k = len3(p[0], p[1], p[2] / BZ);
  const e = (k - BR) * 0.98;
  if (e > 0.3) return e;
  return Math.max(e, len2(p[1] - VY, p[2] - ZT) - (VR - 0.012));
};
const KNOT_Z = -BR * BZ;
function knotD(p: V3): number {
  // a pinched neck under the balloon and a rolled ring
  const r = len2(p[0], p[1]);
  const z = p[2] - KNOT_Z;
  const neck = Math.max(r - (0.07 + 0.11 * clamp(z / 0.16, 0, 1)), -z - 0.1, z - 0.12);
  const ring = len2(r - 0.07, z + 0.12) - 0.055;
  return Math.min(neck, ring);
}
/** The coin: centred on this direction from the balloon's middle (towards us and a little down and right). */
const COIN_D: V3 = nrm([EYE[0] + 0.6, EYE[1], EYE[2] - 1.2]);
const COIN_U: V3 = nrm(crossV([0, 0, 1], COIN_D));
const COIN_V: V3 = crossV(COIN_D, COIN_U);
const COIN_R = 0.48;
/** The emblem (slice and pepperoni) drawn at this fraction of its unit size on the coin's field. */
const EMBLEM_K = 0.78;
/** Where a balloon normal lies on the coin's face: (u, v) in the coin's plane, and the cosine to its axis. */
function coinUV(n: V3): [number, number, number] {
  return [dot(n, COIN_U), dot(n, COIN_V), dot(n, COIN_D)];
}
/** The coin's emblem: a pizza slice (a point down, its crust a fat arc on top), two pepperoni. < 0 inside. */
function sliceD(u: number, v: number): number {
  // the triangle, point down
  const tip = -0.24;
  const top = 0.16;
  const hw = 0.2;
  const k = (v - tip) / (top - tip);
  const side = Math.abs(u) - hw * clamp(k, 0, 1);
  const tri = Math.max(side * 0.85, tip - v, v - top);
  // the crust: a fat rounded bar across the top
  const crust = len2(Math.max(Math.abs(u) - hw + 0.04, 0), v - top - 0.02) - 0.07;
  return Math.min(tri, crust);
}
const PEPS: [number, number][] = [
  [-0.05, 0.05],
  [0.06, -0.06],
];

// ——— the ribbon: short, thick, curled, out of the knot ———

const RIB_N = 36;
const RIB: V3[] = [];
for (let i = 0; i <= RIB_N; i++) {
  const s = i / RIB_N;
  const a = s * Math.PI * 2 * 1.75 + 0.4;
  const cr = 0.2 + 0.07 * s;
  RIB.push([cr * Math.sin(a) + 0.2 * s, -cr * Math.cos(a) + cr - 0.3 * s, KNOT_Z - 0.16 - 1.0 * s]);
}
// each segment's vector and squared length, worked out once
const RIB_E: number[] = [];
for (let i = 0; i < RIB_N; i++) {
  const ex = RIB[i + 1][0] - RIB[i][0];
  const ey = RIB[i + 1][1] - RIB[i][1];
  const ez = RIB[i + 1][2] - RIB[i][2];
  RIB_E.push(ex, ey, ez, ex * ex + ey * ey + ez * ez);
}
const RIB_R = 0.085;
function ribbonD(p: V3): number {
  // a bound round the whole curl
  if (p[2] > KNOT_Z + 0.1) return p[2] - KNOT_Z;
  const bx = p[0] - 0.09;
  const by = p[1] + 0.05;
  const bz = p[2] - (KNOT_Z - 0.75);
  const bb = len3(bx, by, bz * 0.6) - 0.72;
  if (bb > 0.1) return bb;
  let best = 1e9;
  let ribS = 0;
  for (let i = 0; i < RIB_N; i++) {
    const a = RIB[i];
    const ex = RIB_E[i * 4];
    const ey = RIB_E[i * 4 + 1];
    const ez = RIB_E[i * 4 + 2];
    const t = clamp(((p[0] - a[0]) * ex + (p[1] - a[1]) * ey + (p[2] - a[2]) * ez) / RIB_E[i * 4 + 3], 0, 1);
    const dd = len3(p[0] - a[0] - ex * t, p[1] - a[1] - ey * t, p[2] - a[2] - ez * t);
    if (dd < best) {
      best = dd;
      ribS = (i + t) / RIB_N;
    }
  }
  // the ribbon flattened a little and thinning to its cut end
  return best - RIB_R * (1 - 0.35 * ribS * ribS);
}

// ——— the backdrop: the vault and the wall, one analytic ray test ———

/** Each vault bay's own tone, left to right. */
const BAY_K = [0.8, 1.0, 1.08, 0.94];
/** The plaster's light in hard steps: deep plum shade, dusty rose, rose-orange, gold, pale gold at the contact. */
const RAMP: [number, RGB][] = [
  [0, [40, 16, 40]],
  [0.12, [84, 34, 58]],
  [0.3, [148, 64, 66]],
  [0.62, [206, 106, 52]],
  [1.3, [246, 156, 58]],
  [2.6, [300, 206, 104]],
];
function ramp(w: number, R: [number, RGB][] = RAMP): RGB {
  let i = 0;
  while (i < R.length - 1 && w >= R[i + 1][0]) i++;
  if (i === R.length - 1) return R[i][1];
  // a thin soft edge into the next step (hard pools, no airbrush)
  const e = smooth(R[i + 1][0] - 0.012, R[i + 1][0], w);
  return lerp3(R[i][1], R[i + 1][1], e);
}
/** Dusty rose plaster: the light in hard steps, a faint trowel mottle, the plum fill in its shade. */
function plaster(p: V3, n: V3, sh: number, gain: number, at: V3 = ORIGIN): RGB {
  const m = fbm(p[0] * 1.3 + 4, p[1] * 1.3 + p[2] * 1.3, 3);
  const w = bLight(p, n, 0.08, gain, at) * sh;
  return mul3(ramp(w), 0.9 + 0.16 * m);
}
function backPx(x: number, y: number, o: Float32Array): void {
  const d = CAM.ray(x, y);
  let t = 1e9;
  let kind = -1;
  // the wall below the cornice's top
  if (d[1] > 0) {
    const tw = (WY - EYE[1]) / d[1];
    if (EYE[2] + d[2] * tw <= ZT) {
      t = tw;
      kind = 0;
    }
  }
  {
    // the vault's inside: the far root of the cylinder round (VY, ZT), above the springing
    const oy = EYE[1] - VY;
    const oz = EYE[2] - ZT;
    const a = d[1] * d[1] + d[2] * d[2];
    const b = oy * d[1] + oz * d[2];
    const c = oy * oy + oz * oz - VR * VR;
    const disc = b * b - a * c;
    if (disc > 0) {
      const tv = (-b + Math.sqrt(disc)) / a;
      if (tv < t && EYE[2] + d[2] * tv > ZT) {
        t = tv;
        kind = 1;
      }
    }
  }
  if (kind < 0) {
    put(o, [20, 8, 22]);
    return;
  }
  const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
  if (kind === 0) {
    put(o, plaster(p, [0, -1, 0], corniceShadow(p, LOW), 1.2, LOW));
    return;
  }
  const n: V3 = nrm([0, VY - p[1], ZT - p[2]]);
  // each bay between the ribs its own plane of tone
  let bay = 0;
  for (const rx of RIBS_X) if (p[0] > rx) bay++;
  const c = plaster(p, n, ribShadow(p), 1.25);
  put(o, mul3(c, BAY_K[bay]));
}
/** How lit a vault point is past the ribs: the ray to the balloon's middle runs inside the ribs' band (VR − 0.16 to
 *  VR from the axis) only near its start; it's in shadow if the ray's x crosses a rib there. Hard-edged. */
function ribShadow(p: V3): number {
  const ay = p[1] - VY;
  const az = p[2] - ZT;
  // |A + tB|² = (VR − 0.16)², B = −p (towards the origin)
  const by = -p[1];
  const bz = -p[2];
  const qa = by * by + bz * bz;
  const qb = 2 * (ay * by + az * bz);
  const rr = VR - 0.16;
  const qc = ay * ay + az * az - rr * rr;
  const disc = qb * qb - 4 * qa * qc;
  if (disc < 0) return 1;
  const t1 = (-qb - Math.sqrt(disc)) / (2 * qa);
  if (t1 <= 0) return 1;
  const x0 = p[0];
  const x1 = p[0] * (1 - t1);
  const lo = Math.min(x0, x1);
  const hi = Math.max(x0, x1);
  let s = 1;
  for (const rx of RIBS_X) {
    // the overlap of the ray's run of x with the rib's, softened over a hair
    const ov = Math.min(hi, rx + RIB_HW) - Math.max(lo, rx - RIB_HW);
    s = Math.min(s, 1 - 0.55 * smooth(-0.015, 0.015, ov));
  }
  return s;
}

// ——— shading the solids ———

/** The cornice: plaster a shade paler, its convex faces turned up to the balloon taking hard gold rims. */
function shadeCornice(p: V3, n: V3): RGB {
  const sh = corniceShadow(p);
  const shL = corniceShadow(p, LOW);
  const m = fbm(p[0] * 2 + 9, p[2] * 3, 2);
  const w = 0.6 * bLight(p, n, 0.05, 2.0) * sh + bLight(p, n, 0.05, 1.05, LOW, 0.45) * shL;
  let c = mul3(ramp(w), 0.94 + 0.1 * m);
  // a hard gold rim where a round turns square to the light (the nose, the ovolo's crown, the bead's)
  const tl = nrm([LOW[0] - p[0], LOW[1] - p[1], LOW[2] - p[2]]);
  const face = dot(n, tl);
  const near = 1 / (1 + 0.12 * (p[0] * p[0] + p[1] * p[1] + p[2] * p[2]));
  if (face > 0.32 && shL > 0.4) {
    c = add3(c, [460, 310, 120], 0.95 * near * smooth(0.32, 0.38, face) * smooth(0.4, 0.6, shL));
  }
  return c;
}
/** A rib: the vault's plaster a shade paler, its sides turned to the balloon taking hard gold rims. */
function shadeRib(p: V3, n: V3): RGB {
  let c = mul3(ramp(bLight(p, n, 0.05, 1.5)), 1.06);
  const tl = nrm([-p[0], -p[1], -p[2]]);
  const face = dot(n, tl);
  const near = 1 / (1 + 0.15 * (p[0] * p[0] + p[1] * p[1] + p[2] * p[2]));
  if (face > 0.55) c = add3(c, [460, 300, 120], near * smooth(0.55, 0.6, face));
  return c;
}
function shadeRose(p: V3, n: V3, d: V3): RGB {
  let c = ramp(bLight(p, n, 0.1, 3.6));
  const tl = nrm([-p[0], -p[1], -p[2]]);
  const nv = Math.max(0, -dot(d, n));
  const rim = (1 - nv) ** 2 * Math.max(0, dot(n, tl));
  if (rim > 0.07) c = add3(c, [560, 390, 160], 0.9 * smooth(0.07, 0.12, rim));
  return c;
}

// the camera's view axes at the balloon, to place its crown as we see it
const V_C = CAM.ray(300, 128);
const V_UP = nrm([CAM.ray(300, 118)[0] - V_C[0], CAM.ray(300, 118)[1] - V_C[1], CAM.ray(300, 118)[2] - V_C[2]]);
const V_RT = nrm([CAM.ray(310, 128)[0] - V_C[0], CAM.ray(310, 128)[1] - V_C[1], CAM.ray(310, 128)[2] - V_C[2]]);
/** Up and to the left as we see it, a little towards us. */
const CROWN: V3 = nrm([
  V_UP[0] - 0.55 * V_RT[0] - 0.25 * V_C[0],
  V_UP[1] - 0.55 * V_RT[1] - 0.25 * V_C[1],
  V_UP[2] - 0.55 * V_RT[2] - 0.25 * V_C[2],
]);
/** The balloon's glow at a normal: near-white in a band at its crown (where it presses on the plaster, up and to
 *  the left as we see it), then gold, orange and amber in hard bands to deep amber-brown on its lower right and at
 *  the knot, a dark core band at the turn, a warm bounce off the lit cornice on its lower edge. */
function glow(n: V3, d: V3): RGB {
  const h = 0.5 + 0.5 * dot(n, CROWN);
  let c: RGB;
  if (h > 0.88) c = lerp3([400, 300, 120], [640, 560, 360], smooth(0.88, 0.91, h));
  else if (h > 0.74) c = lerp3([330, 216, 64], [400, 300, 120], smooth(0.74, 0.77, h));
  else if (h > 0.58) c = lerp3([246, 140, 28], [330, 216, 64], smooth(0.58, 0.61, h));
  else if (h > 0.4) c = lerp3([150, 60, 14], [236, 130, 26], smooth(0.4, 0.43, h));
  else c = lerp3([70, 22, 10], [150, 60, 14], smooth(0.08, 0.34, h));
  // the core: a dark band where the body turns from its glow to its shade
  c = mul3(c, 1 - 0.35 * smooth(0.05, 0, Math.abs(h - 0.42)));
  const facing = Math.max(0, -dot(d, n));
  // the limb a step deeper (the latex turning away)
  c = mul3(c, 0.62 + 0.38 * smooth(0.1, 0.3, facing));
  // the bounce: the lit cornice below thrown back up onto its lower edge, a hard warm rim
  if (n[2] < -0.15 && facing < 0.42) {
    c = add3(c, [220, 110, 40], smooth(-0.15, -0.35, n[2]) * smooth(0.42, 0.34, facing));
  }
  return c;
}
/** The one hard stretched highlight: the café's light mirrored as a long curved streak on the upper left. */
const HL: V3 = nrm([-0.55, -0.6, 0.75]);
const HL_T: V3 = nrm(crossV(HL, [0, 1, 0]));
function highlight(n: V3, d: V3): number {
  const r: V3 = [d[0] - 2 * dot(d, n) * n[0], d[1] - 2 * dot(d, n) * n[1], d[2] - 2 * dot(d, n) * n[2]];
  const a = dot(r, HL);
  if (a < 0.6) return 0;
  // the miss along the streak's length counts for 0.2 of itself: a long hard streak
  const along = dot(r, HL_T);
  const ax = r[0] - HL[0] * a - HL_T[0] * along;
  const ay = r[1] - HL[1] * a - HL_T[1] * along;
  const az = r[2] - HL[2] * a - HL_T[2] * along;
  const miss = Math.sqrt(ax * ax + ay * ay + az * az + along * along * 0.04);
  return smooth(0.13, 0.11, miss);
}
function shadeBalloon(p: V3, d: V3): { id: number; c: RGB } {
  const n = nrm([p[0], p[1], p[2] / (BZ * BZ)]);
  let c = glow(n, d);
  let id = ID_BALLOON;
  const [u, v, w] = coinUV(nrm([p[0], p[1], p[2] / BZ]));
  if (w > 0.6) {
    const r = len2(u, v);
    if (r < COIN_R) {
      id = ID_COIN;
      // the stamp pressed into the latex: its rim a raised ring with a bevel lit from above, its field a step deeper,
      // the slice raised and lit
      if (r > COIN_R - 0.09) {
        id = ID_COIN_RIM;
        const up = v / (r || 1);
        c = mul3(c, 1.05 + 0.4 * up);
        c = add3(c, [180, 120, 40], 0.4 * Math.max(0, up));
      } else {
        c = mul3(c, 0.72);
        const sd = sliceD(u / EMBLEM_K, v / EMBLEM_K);
        let pep = 1;
        for (const [pu, pv] of PEPS) pep = Math.min(pep, len2(u / EMBLEM_K - pu, v / EMBLEM_K - pv) - 0.05);
        if (sd < 0) {
          id = ID_SLICE;
          c = mul3(c, 1.5);
          // its top edges catch the light
          if (sd > -0.03 && v > -0.1) c = add3(c, [200, 150, 60], 0.6);
          if (pep < 0) {
            id = ID_PEP;
            c = mul3(c, 0.62);
          }
        }
      }
    }
  }
  const hl = highlight(n, d);
  if (hl > 0) c = lerp3(c, [1000, 980, 900], hl);
  return { id, c };
}
function shadeKnot(p: V3, n: V3): RGB {
  // the knot lit by the balloon above it: its top in the glow, its foot deep amber
  const k = smooth(-0.25, 0.05, p[2] - KNOT_Z);
  const c = lerp3([120, 44, 14], [430, 250, 70], k);
  const side = 0.7 + 0.3 * Math.max(0, -n[1]);
  return mul3(c, side);
}
const RIB_RAMP: [number, RGB][] = [
  [0, [58, 8, 22]],
  [0.12, [120, 18, 34]],
  [0.36, [200, 40, 46]],
  [0.85, [300, 130, 84]],
];
function shadeRibbon(p: V3, n: V3, d: V3): RGB {
  // crimson satin: lit in hard steps from the balloon above, its underside deep wine
  let c = ramp(bLight(p, n, 0.0, 1.3), RIB_RAMP);
  // a satin sheen: a hard band where the curl turns to the light
  const tl = nrm([-p[0], -p[1], -p[2]]);
  const hv = nrm([tl[0] - d[0], tl[1] - d[1], tl[2] - d[2]]);
  c = add3(c, [420, 300, 170], 0.7 * smooth(0.8, 0.86, Math.max(0, dot(n, hv))));
  return c;
}

// ——— tracing ———

const ID_BACK = 1;
const ID_BEAD = 2;
const ID_OVOLO = 3;
const ID_COVE = 4;
const ID_CORONA = 5;
const ID_ROSE = 6;
const ID_RIBBON = 7;
const ID_KNOT = 8;
const ID_BALLOON = 9;
const ID_COIN = 10;
const ID_COIN_RIM = 11;
const ID_SLICE = 12;
const ID_PEP = 13;
const ID_VRIB = 14;

function sceneD(p: V3): number {
  return Math.min(corniceD(p), roseD(p), ribsD(p), ballD(p), knotD(p), ribbonD(p));
}

function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const t = march(sceneD, EYE, d, 0.1, 14, 0.0008, 200);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
  const db = ballD(p);
  const dk = knotD(p);
  const dr = ribbonD(p);
  const dc = corniceD(p);
  const dro = roseD(p);
  const dv = ribsD(p);
  const m = Math.min(db, dk, dr, dc, dro, dv);
  if (m === db) return shadeBalloon(p, d);
  const n = normalAt(sceneD, p, 0.0012);
  if (m === dk) return { id: ID_KNOT, c: shadeKnot(p, n) };
  if (m === dr) return { id: ID_RIBBON, c: shadeRibbon(p, n, d) };
  if (m === dro) return { id: ID_ROSE, c: shadeRose(p, n, d) };
  if (m === dv) return { id: ID_VRIB, c: shadeRib(p, n) };
  const mo = moulding(p);
  const id = mo === 1 ? ID_BEAD : mo === 2 ? ID_OVOLO : mo === 3 ? ID_COVE : mo === 4 ? ID_CORONA : ID_BACK;
  return { id, c: shadeCornice(p, n) };
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 0) return hi >= ID_BALLOON ? 2.8 : hi === ID_RIBBON || hi === ID_KNOT ? 2.4 : 2.2;
  if (lo >= ID_BEAD && hi <= ID_CORONA) return 1.5;
  if (lo === ID_BALLOON && hi === ID_COIN_RIM) return 1.8;
  if (lo === ID_COIN_RIM && hi === ID_COIN) return 1.2;
  if (hi === ID_SLICE || hi === ID_PEP) return 1.6;
  return 2.2;
}

const [LX, LY] = CAM.proj([0, 0, 0]);
const L = keyLight({
  x: LX,
  y: LY - 30,
  col: '#ffbe58',
  reach: 300,
  dark: '#1c0a1e',
  fill: '#4a2440',
  hot: '#fff4d8',
  rimCol: '#ffd890',
});

export const SLOWFLYERS_CARD: CardSceneSpec = {
  id: 'slowflyers',
  frame: 'window',
  motion: 'still',
  focus: { x: Math.round(LX) - 25, y: Math.round(LY + 10), r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
        L.surround(ctx, 0.12);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 3, sample, inkW, hex(INK), 90);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.04, cool: 0.08, sat: 0.05 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(SLOWFLYERS_CARD);
