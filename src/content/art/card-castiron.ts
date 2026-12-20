// Cast-Iron Peel's card (Common: a still; Common batch 43, the gate's CI10, the batted cannonball). The card makes the
// peel heavy (more damage, a big knock-back, slower to charge the super), so the picture is the hit: in a sea fort's
// vaulted gun casemate at night a heavy black cast-iron peel has just batted a red-hot cannonball back, the ball just
// off the blade's face, a hard dent in the iron where it struck. No foot.
//
// Lit with the kit's lighting pass (keyLight): the cannonball is the light and the brightest read, yellow-white with
// only a thin cherry rim. Its light lands as it would: a hard white-gold hot spot mirrored in the peel's seasoned
// black face (one hot band and a faint rainbow at its edge), the blade's rim and the dent; the cannon's barrel, its
// carriage and wheel; the dressed blocks of the wall, the vault and the flagstones close round it, with the peel's
// and the cannon barrel's shadows thrown away from it. The counter-colour is the casemate's cool grey-blue night.
//
// Far to near, per pixel in one 3D scene: the casemate (its back wall of big dressed blocks under an impost course,
// the barrel vault running across over it, the flagstone floor) in one analytic ray test, lit by the ball (with the
// peel's and the barrel's shadows), a faint cold fill and a moonlight that catches only the blocks' pitched edges;
// traced pixel by pixel with march.ts and inked: the cannon (barrel, carriage, wheel), the peel (blade, neck, handle)
// and the ball.
//
// Scale: the blade about 180 tall, the ball about 76 across; the peel and ball filling the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0a0708';
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const nrm = (v: V3): V3 => {
  const l = len3(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const reflect = (d: V3, n: V3): V3 => {
  const k = 2 * dot(d, n);
  return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]];
};
const crossV = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ——— the camera (world units: z up, y away; the ball near the origin) ———

const CAM = camera({ cx: 236, cy: 160, k: 700, pitch: (12 * Math.PI) / 180, dist: 7 });
const EYE = CAM.eye;

// ——— the peel's blade: its frame (middle, across, up its face, out of its face towards the ball) ———

const BC: V3 = [0.95, 0.35, 0.12];
const BN: V3 = nrm([-0.62, -0.78, 0.06]);
const BU0: V3 = nrm(crossV([0, 0, 1], BN));
const BV0: V3 = crossV(BN, BU0);
/** The blade swung over: its top leaning left, the handle away down to the right. */
const TILT = (24 * Math.PI) / 180;
const BU: V3 = nrm([
  Math.cos(TILT) * BU0[0] + Math.sin(TILT) * BV0[0],
  Math.cos(TILT) * BU0[1] + Math.sin(TILT) * BV0[1],
  Math.cos(TILT) * BU0[2] + Math.sin(TILT) * BV0[2],
]);
const BV: V3 = crossV(BN, BU);
const BLU = 0.8;
const BLV = 0.96;
const BLT = 0.05;
/** The dent: where the ball struck, a little off the blade's middle (in the blade's u, v). */
const DENT_U = -0.08;
const DENT_V = 0.08;
const DENT_R = 0.34;

// ——— the ball: just off the dent, flying back off the face ———

const BALL_R = 0.37;
const BALL: V3 = [
  BC[0] + BU[0] * DENT_U + BV[0] * DENT_V + BN[0] * 1.12,
  BC[1] + BU[1] * DENT_U + BV[1] * DENT_V + BN[1] * 1.12,
  BC[2] + BU[2] * DENT_U + BV[2] * DENT_V + BN[2] * 1.12 + 0.04,
];
const BALL_COL: RGB = [1.0, 0.8, 0.5];

/** The ball's light at p (normal n): N·L (wrapped) over an inverse square from its surface. */
function ballLight(p: V3, n: V3, wrap = 0.1, gain = 1): RGB {
  const dx = BALL[0] - p[0];
  const dy = BALL[1] - p[1];
  const dz = BALL[2] - p[2];
  const dd = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
  const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / dd;
  const s = Math.max(0, dd - BALL_R * 0.6);
  const k = (gain * clamp((nl + wrap) / (1 + wrap), 0, 1)) / (0.12 + 0.7 * s * s);
  return [BALL_COL[0] * k, BALL_COL[1] * k, BALL_COL[2] * k];
}
/** The night's cold fill from the embrasure (upper left, faint). */
const FILL_D: V3 = nrm([-0.5, -0.3, 0.8]);
const FILL_COL: RGB = [25, 33, 58];
/** How strongly the ball lights the stone. */
const STONE_GAIN = 3.2;
/** And the moon's cold through the embrasures behind us (upper right): it catches only the faces turned hard to it,
 *  the blocks' pitched edges, so the stone in the peel's shadow keeps its shapes. */
const MOON_D: V3 = nrm([0.75, -0.35, 0.55]);
const MOON_COL: RGB = [84, 112, 170];
/** A material lit by the ball, the night's fill and the moon. */
function lit(alb: RGB, w: RGB, n: V3, amb = 1): RGB {
  const f = (0.35 + 0.65 * Math.max(0, dot(n, FILL_D))) * amb;
  const m = Math.max(0, dot(n, MOON_D) - 0.35) ** 1.5 * amb;
  return [
    alb[0] * (2.2 * w[0]) + ((FILL_COL[0] * f + MOON_COL[0] * m) * alb[0]) / 100,
    alb[1] * (2.2 * w[1]) + ((FILL_COL[1] * f + MOON_COL[1] * m) * alb[1]) / 100,
    alb[2] * (2.2 * w[2]) + ((FILL_COL[2] * f + MOON_COL[2] * m) * alb[2]) / 100,
  ];
}

// ——— shadows: the blade (a plane, its outline) and the cannon's barrel (a tapered segment) between p and the ball ———

const CAN_Y = 0.75;
const CAN_Z = -0.42;
const CAN_X0 = -3.9;
const CAN_X1 = -0.95;
/** How lit p is by the ball (0 in the peel's or the cannon's shadow, soft at the edge). */
function shadowAt(p: V3): number {
  const lx = BALL[0] - p[0];
  const ly = BALL[1] - p[1];
  const lz = BALL[2] - p[2];
  let s = 1;
  // the blade's plane
  const den = lx * BN[0] + ly * BN[1] + lz * BN[2];
  if (Math.abs(den) > 1e-4) {
    const t = ((BC[0] - p[0]) * BN[0] + (BC[1] - p[1]) * BN[1] + (BC[2] - p[2]) * BN[2]) / den;
    if (t > 0.001 && t < 0.98) {
      const qx = p[0] + lx * t - BC[0];
      const qy = p[1] + ly * t - BC[1];
      const qz = p[2] + lz * t - BC[2];
      const u = qx * BU[0] + qy * BU[1] + qz * BU[2];
      const v = qx * BV[0] + qy * BV[1] + qz * BV[2];
      const out = boxOut(u, v);
      // the penumbra widens with the distance from the blade
      const pen = 0.04 + 0.25 * (1 - t);
      s = Math.min(s, smooth(-pen, pen, out));
    }
  }
  // the barrel: the segment p→ball's nearest approach to the barrel's axis (x from CAN_X0 to CAN_X1)
  const ax = CAN_X1 - CAN_X0;
  const ox = p[0] - CAN_X0;
  const oy = p[1] - CAN_Y;
  const oz = p[2] - CAN_Z;
  // solve for the closest points of the two segments (the axis along x)
  const a = lx * lx + ly * ly + lz * lz;
  const b = lx * ax;
  const c = ax * ax;
  const dd = lx * ox + ly * oy + lz * oz;
  const e = ax * ox;
  const D = a * c - b * b;
  let tt = D > 1e-6 ? (b * e - c * dd) / D : 0;
  tt = clamp(tt, 0, 0.98);
  const uu = clamp((b * tt + e) / c, 0, 1);
  const dist = len3(ox + lx * tt - ax * uu, oy + ly * tt, oz + lz * tt);
  const rad = 0.3 + 0.1 * uu;
  if (tt > 0.002) s = Math.min(s, smooth(rad - 0.06, rad + 0.12 + 0.3 * (1 - tt), dist));
  return s;
}
/** How far (u, v) lies outside the blade's outline (< 0 inside): a peel's paddle, its top broad and rounded, its
 *  sides drawn in towards the shoulders at its foot. */
function boxOut(u: number, v: number): number {
  const hw = BLU * (1 - 0.42 * smooth(0.05, -BLV, v));
  const r = 0.5 * smooth(-0.2, 0.5, v) + 0.18;
  const qx = Math.abs(u) - hw + r;
  const qy = Math.abs(v) - BLV + r;
  return len2(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

// ——— the casemate: its back wall, the barrel vault running across over it and the floor, one analytic ray test ———

/** The vault: a half-cylinder along x, its axis at (y VAULT_Y, z SPRING_Z), radius VAULT_R; the back wall stands
 *  under its far springing (y = VAULT_Y + VAULT_R). */
const FLOOR_Z = -1.35;
const SPRING_Z = 0.0;
const VAULT_Y = 0.55;
const VAULT_R = 1.75;
const WALL_Y = VAULT_Y + VAULT_R;

function backPx(x: number, y: number, o: Float32Array): void {
  const d = CAM.ray(x, y);
  // the nearest of: the back wall (below the springing), the floor, the vault's inside (above the springing)
  let t = 1e9;
  let kind = -1;
  const tw = (WALL_Y - EYE[1]) / d[1];
  if (EYE[2] + d[2] * tw <= SPRING_Z) {
    t = tw;
    kind = 0;
  }
  if (d[2] < 0) {
    const tf = (FLOOR_Z - EYE[2]) / d[2];
    if (tf < t) {
      t = tf;
      kind = 1;
    }
  }
  {
    const oy = EYE[1] - VAULT_Y;
    const oz = EYE[2] - SPRING_Z;
    const a = d[1] * d[1] + d[2] * d[2];
    const b = oy * d[1] + oz * d[2];
    const c = oy * oy + oz * oz - VAULT_R * VAULT_R;
    const disc = b * b - a * c;
    if (disc > 0) {
      // the far root: the vault's inside, seen from under it
      const tv = (-b + Math.sqrt(disc)) / a;
      if (tv < t && EYE[2] + d[2] * tv > SPRING_Z) {
        t = tv;
        kind = 2;
      }
    }
  }
  const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
  // (a ray that meets none of them can't happen at this camera; if it did, it gets the dark)
  put(o, kind === 0 ? backWall(p) : kind === 1 ? floor(p) : kind === 2 ? vault(p) : [6, 8, 14]);
}

/** A dressed block's colour and its face's normal: cool grey-brown, each block its own tone, its face a little
 *  pitched (its normal leaning out near its edges), its joints deep. `fu`, `fv` the place in the block (0…1), `bw`,
 *  `bh` its size, `id` its own random, `sx`, `sy` the face's own coordinates, `n0` its normal, `eu`, `ev` its axes. */
function block(
  fu: number,
  fv: number,
  bw: number,
  bh: number,
  id: number,
  sx: number,
  sy: number,
  n0: V3,
  eu: V3,
  ev: V3,
): { alb: RGB; n: V3; joint: number } {
  let alb: RGB = lerp3([56, 58, 66], [124, 112, 98], 0.2 + 0.65 * id + 0.3 * (fbm(sx * 1.2 + id * 9, sy * 1.2, 3) - 0.5));
  alb = mul3(alb, 0.78 + 0.34 * fbm(sx * 4 + id * 3, sy * 4, 3));
  const du = Math.min(fu, 1 - fu) * bw;
  const dv = Math.min(fv, 1 - fv) * bh;
  const e = Math.min(du, dv);
  let n = n0;
  // the face pitched: its normal leans out towards its edges (a chisel-dressed margin)
  const k = 0.9 * smooth(0.13, 0.0, e);
  const s = du < dv ? (fu < 0.5 ? -1 : 1) : fv < 0.5 ? -1 : 1;
  const ax = du < dv ? eu : ev;
  // and a broad bulge across the whole face
  const bu = (fu - 0.5) * 0.7;
  const bv = (fv - 0.5) * 0.7;
  n = nrm([
    n0[0] + ax[0] * s * k + eu[0] * bu + ev[0] * bv,
    n0[1] + ax[1] * s * k + eu[1] * bu + ev[1] * bv,
    n0[2] + ax[2] * s * k + eu[2] * bu + ev[2] * bv,
  ]);
  return { alb, n, joint: e };
}
/** A wall's or floor's point lit: the ball's light (shadowed), the night's fill, the joints dark. */
function stone(p: V3, b: { alb: RGB; n: V3; joint: number }, gain: number): RGB {
  const w = ballLight(p, b.n, 0.2, gain);
  const sh = shadowAt(p);
  let c = lit(b.alb, [w[0] * sh, w[1] * sh, w[2] * sh], b.n, 1);
  c = add3(c, [3, 5, 12], 1);
  if (b.joint < 0.028) c = mul3(c, 0.12 + 0.5 * (b.joint / 0.028));
  return c;
}

/** The back wall: big dressed blocks in courses. */
function backWall(p: V3): RGB {
  const u = p[0];
  const v = p[2] - FLOOR_Z;
  // the impost: a plain projecting course where the vault springs, its top lit, a dark shadow line under it
  const iz = SPRING_Z - p[2];
  if (iz < 0.16) {
    const top = iz < 0.05;
    const n: V3 = top ? nrm([0, -0.4, 1]) : [0, -1, 0];
    const alb: RGB = mul3([118, 108, 98], 0.8 + 0.3 * fbm(u * 4, iz * 9, 2));
    const b = { alb, n, joint: iz > 0.145 ? 0 : Math.min(0.2, Math.abs(u + 0.6 - 2.1 * Math.floor((u + 0.6) / 2.1) - 1.05) * 8) };
    return stone(p, b, STONE_GAIN);
  }
  const ch = 0.86;
  const row = Math.floor(v / ch);
  const bw = 1.5 + 0.9 * hash(row, 4);
  const off = hash(row, 7) * bw;
  const col = Math.floor((u + off) / bw);
  const b = block((u + off) / bw - col, v / ch - row, bw, ch, hash(col, row + 30), u, v, [0, -1, 0], [1, 0, 0], [0, 0, 1]);
  return stone(p, b, STONE_GAIN);
}

/** The barrel vault: voussoirs in courses running across, their joints along the vault and across it. */
function vault(p: V3): RGB {
  const ang = Math.atan2(p[2] - SPRING_Z, p[1] - VAULT_Y);
  const arc = (Math.PI / 2 - ang) * VAULT_R;
  const ch = 0.78;
  const row = Math.floor(arc / ch);
  const bw = 1.4 + 0.8 * hash(row, 54);
  const off = hash(row, 57) * bw;
  const col = Math.floor((p[0] + off) / bw);
  const nIn: V3 = [0, -Math.cos(ang), -Math.sin(ang)];
  const ev: V3 = [0, -Math.sin(ang), Math.cos(ang)];
  const b = block((p[0] + off) / bw - col, arc / ch - row, bw, ch, hash(col + 9, row + 70), p[0], arc, nIn, [1, 0, 0], ev);
  return stone(p, b, STONE_GAIN);
}

/** The floor: big worn flagstones, the ball's pool on them. */
function floor(p: V3): RGB {
  const ch = 0.95;
  const row = Math.floor(p[1] / ch);
  const bw = 1.3 + 0.5 * hash(row, 24);
  const off = hash(row, 27) * bw;
  const col = Math.floor((p[0] + off) / bw);
  const b = block((p[0] + off) / bw - col, p[1] / ch - row, bw, ch, hash(col + 3, row + 90), p[0], p[1], [0, 0, 1], [1, 0, 0], [0, 1, 0]);
  b.alb = mul3(b.alb, 0.85);
  return stone(p, b, STONE_GAIN);
}

// ——— the peel: a broad cast-iron blade, a raised rim round it, a dent where the ball struck; a neck and a long iron
// handle out to the lower right ———

const bq: V3 = [0, 0, 0];
function bladeF(p: V3, o: V3): void {
  const x = p[0] - BC[0];
  const y = p[1] - BC[1];
  const z = p[2] - BC[2];
  o[0] = x * BU[0] + y * BU[1] + z * BU[2];
  o[1] = x * BV[0] + y * BV[1] + z * BV[2];
  o[2] = x * BN[0] + y * BN[1] + z * BN[2];
}
/** The dent's depth at (u, v) (> 0 sunk into the face), and its raised lip. */
function dentH(u: number, v: number): number {
  const r = len2(u - DENT_U, v - DENT_V) / DENT_R;
  const pit = r < 1 ? 0.11 * (1 - r * r) ** 2 : 0;
  const lip = 0.032 * Math.exp(-(((r - 1.02) / 0.14) ** 2));
  return pit - lip;
}
function bladeD(p: V3): number {
  // far off, a bound
  const dc = len3(p[0] - BC[0], p[1] - BC[1], p[2] - BC[2]);
  if (dc > 1.6) return dc - 1.3;
  bladeF(p, bq);
  const out = boxOut(bq[0], bq[1]);
  // the face: flat, the dent pressed into it; the rim a rolled bead all round the edge, standing proud on the face
  const rimK = smooth(-0.14, -0.03, out);
  const dent = out < -0.1 ? dentH(bq[0], bq[1]) : 0;
  const face = bq[2] - (BLT + 0.05 * rimK - 0.1 * (bq[0] / BLU) ** 2 - dent);
  // the back pushed out behind the dent (the blow went through the iron)
  const back = -bq[2] - BLT - Math.max(0, dent);
  return Math.max(out, Math.max(face, back) * 0.6);
}
const NECK0: V3 = [BC[0] - BV[0] * (BLV - 0.05), BC[1] - BV[1] * (BLV - 0.05), BC[2] - BV[2] * (BLV - 0.05)];
const NECK1: V3 = [NECK0[0] + 0.32, NECK0[1] - 0.22, NECK0[2] - 0.34];
const HAND1: V3 = [NECK1[0] + 1.8, NECK1[1] - 1.6, NECK1[2] - 1.1];
let segT = 0;
function segD(p: V3, a: V3, b: V3): number {
  const ex = b[0] - a[0];
  const ey = b[1] - a[1];
  const ez = b[2] - a[2];
  const t = clamp(((p[0] - a[0]) * ex + (p[1] - a[1]) * ey + (p[2] - a[2]) * ez) / (ex * ex + ey * ey + ez * ez), 0, 1);
  segT = t;
  return len3(p[0] - a[0] - ex * t, p[1] - a[1] - ey * t, p[2] - a[2] - ez * t);
}
const neckD = (p: V3): number => segD(p, NECK0, NECK1) - (0.17 - 0.05 * segT);
const handleD = (p: V3): number => segD(p, NECK1, HAND1) - 0.12;

/** Seasoned black iron: near-black, mottled, mirror-glossy; the ball mirrored in it as one hard white-gold hot spot
 *  with a faint rainbow round its edge; the ball's warm on the face near it; hot rims where the edges turn to it. */
function shadeIron(p: V3, n: V3, d: V3, rough: number, edgeHot: number, stretch: V3 | null = null): RGB {
  const mott = fbm(p[0] * 7 + 3, p[2] * 7 + p[1] * 3, 3);
  const alb: RGB = lerp3([12, 11, 14], [26, 23, 24], mott);
  // seasoned iron is mostly mirror: a little of the ball's warm in its body, the night's fill faint
  const w = ballLight(p, n, 0.0, 0.35);
  let c = lit(alb, w, n, 0.8);
  const rv = reflect(d, n);
  // the casemate mirrored in it: the dark vault above, the lit floor's warm below, near-black between
  const env: RGB = rv[2] > 0.3 ? [16, 18, 28] : rv[2] < -0.35 ? [46, 32, 22] : [8, 8, 11];
  c = add3(c, env, 1);
  // the ball mirrored: where the mirror ray meets it, white-gold, falling to gold at its edge; a rainbow ring round it
  const ox = p[0] - BALL[0];
  const oy = p[1] - BALL[1];
  const oz = p[2] - BALL[2];
  const bb = ox * rv[0] + oy * rv[1] + oz * rv[2];
  if (bb < 0) {
    // how far the mirror ray passes from the ball's middle (in its radii); with `stretch`, the miss along that axis
    // counts for 0.3 of itself, so the hot spot draws out into a band along it
    const mx = ox - rv[0] * bb;
    const my = oy - rv[1] * bb;
    const mz = oz - rv[2] * bb;
    let m2 = mx * mx + my * my + mz * mz;
    if (stretch) {
      const ma = mx * stretch[0] + my * stretch[1] + mz * stretch[2];
      m2 -= ma * ma * (1 - 0.3);
    }
    const miss = Math.sqrt(Math.max(0, m2)) / BALL_R;
    // blurred by the seasoning's roughness
    const r1 = 1 + 0.25 * rough;
    if (miss < r1) {
      const k = smooth(r1, r1 - 0.08 - 0.25 * rough, miss);
      const core = lerp3([620, 420, 150], [900, 840, 640], smooth(0.9, 0.3, miss));
      c = lerp3(c, mul3(core, 1 - 0.35 * rough), k);
    } else if (miss < r1 + 0.4) {
      // the seasoning's thin-film rainbow: gold, magenta, blue outwards, faint
      const h = (miss - r1) / 0.4;
      const rb: RGB = h < 0.33 ? [150, 100, 30] : h < 0.66 ? [100, 30, 96] : [24, 50, 120];
      c = add3(c, rb, 0.5 * Math.sin(h * Math.PI) * (0.5 + 0.5 * mott) * (1 - rough));
    }
    // and a tight gloss round it
    c = add3(c, [300, 210, 110], 0.35 * Math.max(0, 1 - miss / 2.2) ** 4);
    // and the seasoning's broad warm sheen, falling to near-black at the edges
    c = add3(c, [130, 84, 40], 0.3 * Math.max(0, 1 - miss / 4.5) ** 2 * (0.7 + 0.6 * mott));
  }
  // hot rims on the edges turned to the light
  const nv = Math.max(0, -dot(d, n));
  const tl = nrm([BALL[0] - p[0], BALL[1] - p[1], BALL[2] - p[2]]);
  c = add3(c, [700, 470, 190], edgeHot * (1 - nv) ** 2.5 * Math.max(0, dot(n, tl) + 0.1));
  return c;
}

function shadeBlade(p: V3, n: V3, d: V3): RGB {
  bladeF(p, bq);
  const u = bq[0];
  const v = bq[1];
  const out = boxOut(u, v);
  const front = bq[2] > 0;
  // the rim's bead and the dent take the edge's heat; the face is smoother (more mirror)
  const onRim = out > -0.14;
  let c = shadeIron(p, n, d, onRim ? 0.7 : 0.2, onRim ? 1.4 : 0.5, onRim ? null : BV);
  // the rim's bead catches the ball's light square on where it faces it
  if (onRim) {
    const w = ballLight(p, n, 0, 1);
    c = add3(c, [w[0] * 200, w[1] * 160, w[2] * 110], smooth(-0.14, -0.06, out));
  }
  if (front) {
    const r = len2(u - DENT_U, v - DENT_V) / DENT_R;
    if (r < 1.1) {
      // the dent: the iron struck bright, a dull red heat-mark at its heart where the ball touched
      const heat = smooth(0.55, 0, r);
      c = add3(c, [380, 130, 30], heat * 0.85);
      // its lip scuffed bright
      c = add3(c, [140, 110, 80], Math.exp(-(((r - 1.0) / 0.08) ** 2)) * 0.5);
    }
    // a cast maker's mark low on the blade (a raised ring and a bar), barely proud
    const mr = len2(u - 0.3, v + 0.55);
    if (Math.abs(mr - 0.12) < 0.018 || (Math.abs(v + 0.55) < 0.016 && Math.abs(u - 0.3) < 0.08)) c = mul3(c, 1.5);
  }
  return c;
}

/** The red-hot ball: yellow-white at its heart, yellow to a thin cherry rim at its edge, a crust of darker scale. */
function shadeBall(n: V3, d: V3): RGB {
  const facing = Math.max(0, -dot(d, n));
  const sx = n[0] * 3 + 5;
  const sy = n[2] * 3 + n[1] * 2;
  const scale = fbm(sx * 2.2, sy * 2.2, 3);
  // the side that struck the iron (turned to the blade) is hotter still
  const heat = facing * (0.9 + 0.2 * scale) + 0.1 * Math.max(0, -dot(n, BN));
  let c: RGB;
  if (heat > 0.7) c = lerp3([560, 420, 140], [860, 820, 640], smooth(0.7, 1.0, heat));
  else if (heat > 0.4) c = lerp3([470, 250, 60], [560, 420, 140], smooth(0.4, 0.7, heat));
  else c = lerp3([150, 24, 14], [430, 170, 40], smooth(0.12, 0.4, heat));
  // dark flakes of scale on the crust
  if (scale < 0.34) c = mul3(c, 0.62 + 0.38 * smooth(0.24, 0.34, scale));
  return c;
}

// ——— the cannon: a black iron barrel on its oak carriage, its breech and knob turned to the ball, a wheel ———

const ringX = [-1.25, -2.05, -3.0];
function barrelD(p: V3): number {
  const x = p[0];
  if (x > CAN_X1 + 1.2) return x - CAN_X1 - 0.6;
  const r = len2(p[1] - CAN_Y, p[2] - CAN_Z);
  // far off, a bound: all of it lies within 0.55 of its axis
  if (r > 1) return r - 0.6;
  const k = clamp((x - CAN_X0) / (CAN_X1 - CAN_X0), 0, 1);
  let rad = 0.3 + 0.1 * k;
  for (const rx of ringX) rad += 0.05 * smooth(0.09, 0.05, Math.abs(x - rx));
  // the base ring at the breech
  rad += 0.06 * smooth(0.12, 0.06, Math.abs(x - CAN_X1 + 0.08));
  const body = Math.max(r - rad, x - CAN_X1, CAN_X0 - x);
  // the cascabel: a neck and a knob out of the breech's rounded back
  // (the breech's round back only: cut off just inside the barrel's end)
  const breech = Math.max(len3(Math.max(0, x - CAN_X1) * 1.8, p[1] - CAN_Y, p[2] - CAN_Z) - 0.4, CAN_X1 - 0.12 - x);
  const knob = len3(x - CAN_X1 - 0.38, p[1] - CAN_Y, p[2] - CAN_Z) - 0.11;
  const neck = Math.max(len2(p[1] - CAN_Y, p[2] - CAN_Z) - 0.06, Math.abs(x - CAN_X1 - 0.24) - 0.12);
  return Math.min(body, breech * 0.6, knob, neck);
}
/** The carriage: a heavy oak block (cheeks) under the barrel. */
const CAR_X0 = -3.8;
const CAR_X1 = -1.05;
function carriageD(p: V3): number {
  const qx = Math.abs(p[0] - (CAR_X0 + CAR_X1) / 2) - (CAR_X1 - CAR_X0) / 2;
  const qy = Math.abs(p[1] - CAN_Y) - 0.42;
  // its top just under the barrel, its foot on the floor
  const top = CAN_Z - 0.22;
  const qz = Math.max(p[2] - top, FLOOR_Z + 0.24 - p[2]);
  return Math.max(qx, qy, qz);
}
const WHEEL_C: V3 = [-1.55, CAN_Y - 0.5, FLOOR_Z + 0.42];
function wheelD(p: V3): number {
  const r = len2(p[0] - WHEEL_C[0], p[2] - WHEEL_C[2]);
  const t = Math.abs(p[1] - WHEEL_C[1]) - 0.09;
  return Math.max(r - 0.42, t);
}

function shadeOak(p: V3, n: V3, wheel: boolean): RGB {
  let alb: RGB;
  if (wheel) {
    const r = len2(p[0] - WHEEL_C[0], p[2] - WHEEL_C[2]);
    if (r > 0.35) alb = [40, 38, 42];
    else {
      // the wheel's face: planks, the grain across, a hub
      const g = fbm(p[0] * 2, p[2] * 30, 2);
      alb = lerp3([60, 38, 24], [104, 70, 44], g);
      if (r < 0.1) alb = [36, 32, 34];
      if (Math.abs(p[2] - WHEEL_C[2] - 0.12) < 0.012 || Math.abs(p[2] - WHEEL_C[2] + 0.12) < 0.012) alb = mul3(alb, 0.4);
    }
  } else {
    const g = fbm(p[0] * 1.5, (p[2] + p[1]) * 26, 3);
    alb = lerp3([56, 36, 24], [108, 72, 44], g);
    // iron straps
    if (Math.abs(p[0] + 1.35) < 0.05 || Math.abs(p[0] + 2.4) < 0.05) alb = [40, 38, 42];
  }
  const w = ballLight(p, n, 0.15, 2);
  const sh = shadowAt(p);
  return add3(lit(alb, mul3(w, sh), n, 0.8), [4, 6, 12], 1);
}

// ——— tracing ———

const ID_BARREL = 1;
const ID_CAR = 2;
const ID_WHEEL = 3;
const ID_BLADE = 4;
const ID_NECK = 5;
const ID_HANDLE = 6;
const ID_BALL = 7;

const ballD = (p: V3): number => len3(p[0] - BALL[0], p[1] - BALL[1], p[2] - BALL[2]) - BALL_R;
/** The cannon (barrel, carriage, wheel): all of it lies left of x = −0.4, so to the right of x = 0 a bound. */
const cannonD = (p: V3): number => (p[0] > 0 ? p[0] + 0.4 : Math.min(barrelD(p), carriageD(p), wheelD(p)));
function sceneD(p: V3): number {
  return Math.min(cannonD(p), bladeD(p), neckD(p), handleD(p), ballD(p));
}
const PARTS: [number, (p: V3) => number][] = [
  [ID_CAR, carriageD],
  [ID_WHEEL, wheelD],
  [ID_BLADE, bladeD],
  [ID_NECK, neckD],
  [ID_HANDLE, handleD],
  [ID_BALL, ballD],
];
/** Which part a hit point is on: the nearest. */
function partAt(p: V3): number {
  let best = ID_BARREL;
  let bd = barrelD(p);
  for (const [id, f] of PARTS) {
    const dd = f(p);
    if (dd < bd) {
      bd = dd;
      best = id;
    }
  }
  return best;
}

function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const t = march(sceneD, EYE, d, 3, 14, 0.0008, 220);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
  const id = partAt(p);
  if (id === ID_BALL) {
    const n = nrm([p[0] - BALL[0], p[1] - BALL[1], p[2] - BALL[2]]);
    return { id, c: shadeBall(n, d) };
  }
  const n = normalAt(sceneD, p, 0.0012);
  if (id === ID_BLADE) return { id, c: shadeBlade(p, n, d) };
  if (id === ID_NECK || id === ID_HANDLE) return { id, c: shadeIron(p, n, d, 0.5, 1.0) };
  if (id === ID_BARREL) return { id, c: shadeIron(p, n, d, 0.5, 2.2, [1, 0, 0]) };
  return { id, c: shadeOak(p, n, id === ID_WHEEL) };
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 0) return hi === ID_BALL ? 2.2 : 2.8;
  if (lo === ID_BLADE && hi === ID_NECK) return 1.4;
  if (lo === ID_NECK && hi === ID_HANDLE) return 1.4;
  if (hi === ID_BALL) return 2;
  return 2.2;
}

const [LX, LY] = CAM.proj(BALL);
const L = keyLight({
  x: LX,
  y: LY,
  col: '#ffd070',
  reach: 300,
  dark: '#080a12',
  fill: '#26304a',
  hot: '#fff6dc',
  rimCol: '#ffe0a0',
});

export const CASTIRON_CARD: CardSceneSpec = {
  id: 'castiron',
  frame: 'window',
  motion: 'still',
  focus: { x: Math.round(LX + 30), y: Math.round(LY), r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
        L.surround(ctx, 0.15);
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

registerCardScene(CASTIRON_CARD);
