// Second Look's card (Rare: a still, one beat and an ambient; the gate's SL1, the double take, no feet; painted in Rare
// batch 13, 2026-12-15, redrawn as a plain chest to Tron's note on t1, 2026-12-22, its inside made a living mouth to his
// note on t2, 2026-12-22). The card brings a missed wave event back once: look again. A mimic: an oak chest in an autumn
// park at dusk, bound in iron (straps, corner brackets, bands along its top edge and foot, studs), a brass lock plate
// and keyhole, ring handles on its ends, a domed lid of staves on hinges at the back; it stands on the leaf-strewn path
// with a contact shadow. Its lid has lifted a crack and in the dark gap a big eye has opened and is looking straight at
// us between teeth on the lid's lip and the rim. Every few seconds it blinks: an eyelid comes down, the light dims, and
// it opens again, wider (the second look).
//
// The chest is the creature: inside the crack is its mouth, not a lining or a fill. The flesh (the inside walls and the
// lid's underside, its palate) is deep plum-black, ridged across like the roof of a mouth, wet; the only light on it is
// the eye's, green, falling off fast with distance from the eye and darker the deeper into the chest, so the crack's
// ends and its back are black. The green is light: the eye glows, and the flesh, the teeth (bright beside the eye,
// falling into the dark towards the ends), the strings of spit between the jaws and the wet glints on the folds catch
// it. A faint green mist (its breath) curls out from under the lid's lip and drifts up and away all loop.
//
// Solid: the eye, the teeth and the lid's shadow over them are clipped to the crack (GAP: the lid's lip above, the inner
// edge of the body's rim below, the inner walls at the ends), so the lip and the rim are always in front of them; the
// crack's ends are closed by the mimic's dark flesh inside the end walls, so nothing is seen through the chest. The
// mist is drawn outside the crack only (it comes out of it, never over the eye).
//
// Lit with the kit's lighting pass (keyLight): the eye and the mouth are the one light, an eerie lime green; the park
// falls away from it into a violet dusk, a far park lamp only a cool speck. The chest and the path are traced pixel by
// pixel as one scene of rounded boxes (planks and staves with grain, knots and bevels, iron with studs, the mimic's
// flesh), lit by the mouth's light with soft shadows, occlusion and a contact pocket, the eye's own light inside, the
// dusk's fill from above, the afterglow a cool edge from behind, the leaves' warm bounce up the planks.
//
// Far to near: the dusk, the bare oaks and the lamp, the chest and the path (traced), the mouth's glow (outside the
// crack), the crack (the glints on the flesh, the eye, the spit, the teeth, the lid's shadow), the lip's lit edge, a
// few falling leaves and the mist (the still's moment of them, a still-only sprite). Live (the ambient): the mist rises out of the
// crack all loop, swelling with the second look and thinning while the eye is shut, and leaves fall through the light
// (lit lime as they pass the eye, dimmed while it's shut, flaring with the second look); the blink and the second look,
// the eye redrawn inside its almond only (clipped to the crack too), so at the beat's edges it is the still's to the
// pixel.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { smooth } from '../../art/scene/paint';
import { RARE_BUDGET, type RareAmbient, bump, rareLive } from '../../art/scene/rare';
import { pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

type V3 = [number, number, number];
type RGB = [number, number, number];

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
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const fbm = (x: number, y: number): number => vnoise(x, y) * 0.5 + vnoise(x * 2.03 + 5, y * 2.03 + 1) * 0.3 + vnoise(x * 4.1 + 3, y * 4.1 + 7) * 0.2;
const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const norm3 = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));

// ——— the camera (world: x right, y up, z away; the path at y 0) ———

const EYE_AT: V3 = [-3.3, 1.75, -5.4];
const LOOK: V3 = [0.02, 0.72, 0];
const FL = 660;
const CX = 280;
const CY = 160;
const FWD = norm3([LOOK[0] - EYE_AT[0], LOOK[1] - EYE_AT[1], LOOK[2] - EYE_AT[2]]);
const RIGHT = norm3(cross([0, 1, 0], FWD));
const UP = cross(FWD, RIGHT);

/** A world point on screen. */
function proj(p: V3): [number, number] {
  const d: V3 = [p[0] - EYE_AT[0], p[1] - EYE_AT[1], p[2] - EYE_AT[2]];
  const z = dot(d, FWD);
  return [CX + (FL * dot(d, RIGHT)) / z, CY - (FL * dot(d, UP)) / z];
}

// ——— the chest ———

/** The chest: its half-width, its depth's half, its height; the lid's dome (its half-depth A over the box's, its rise B
 *  over a skirt SK high) and how far it has lifted (radians, hinged along the back's top edge): a crack. */
const BW = 1.45;
const BD = 0.66;
const BH = 1.0;
const LID_A = BD + 0.04;
const LID_B = 0.34;
const LID_SK = 0.1;
const LIFT = 0.33;
const CL = Math.cos(LIFT);
const SL = Math.sin(LIFT);
/** The iron straps' middles (either side of the lock), their half-width. */
const STRAP_X = 0.92;
const STRAP_W = 0.075;
/** The lock plate on the front, its middle's height and half-size. */
const LOCK_Y = BH - 0.34;
const LOCK_HW = 0.15;
const LOCK_HH = 0.17;

/** Materials: 1 the body's planks, 2 iron (straps, bands, corners, the lid's lip, the handles), 3 the lid's staves,
 *  6 the path, 7 the maw (the chest's inside, glowing), 8 the brass lock plate. */
const MAT = { m: 0 };

function sdBox(x: number, y: number, z: number, bx: number, by: number, bz: number, r: number): number {
  const qx = Math.abs(x) - bx + r;
  const qy = Math.abs(y) - by + r;
  const qz = Math.abs(z) - bz + r;
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  const oz = Math.max(qz, 0);
  return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - r;
}

/** The lid in its own frame: the hinge at the back's top edge, turned up by LIFT (its front at lz -2 BD). */
function lidLocal(x: number, y: number, z: number): V3 {
  const py = y - BH;
  const pz = z - BD;
  // rotate about the x axis (the front comes up)
  const ly = py * CL + pz * SL;
  const lz = -py * SL + pz * CL;
  return [x, ly, lz];
}

/** A point of the lid (in its own frame) in the world. */
function lidWorld(lx: number, ly: number, lz: number): V3 {
  return [lx, BH + ly * CL - lz * SL, BD + ly * SL + lz * CL];
}

/** The lid's profile (across its depth): a skirt LID_SK high, a half-ellipse dome on it; signed distance (roughly). */
function lidProfile(ly: number, lzc: number, grow: number): number {
  const a = LID_A + grow;
  const b = LID_B + grow;
  const q = Math.hypot(lzc / a, Math.max(ly - LID_SK, 0) / b);
  return Math.max((q - 1) * Math.min(a, b), -ly - grow);
}

/** How far across an iron strap (0 its middle), for a point's x. */
const strapOff = (x: number): number => Math.abs(Math.abs(x) - STRAP_X);

/** The scene's distance at a point, setting MAT to what's nearest. */
function scene(x: number, y: number, z: number): number {
  // the path, the leaves drifted up against the chest's foot
  const fx = Math.max(Math.abs(x) - BW - 0.14, 0);
  const fz = Math.max(Math.abs(z) - BD - 0.1, 0);
  const drift = 0.08 * Math.exp(-Math.hypot(fx, fz) / 0.16) * (0.5 + 0.8 * vnoise(x * 4, z * 4));
  let d = (y - drift) * 0.85;
  MAT.m = 6;
  // the body: a plank box standing on the path, hollowed at the top (the maw); bound in iron a little proud of it (two
  // straps round it, a band along its top edge and its foot, a bracket over each upright corner), a brass lock plate
  // on its front, a ring handle on each end
  const box = sdBox(x, y - BH * 0.5, z, BW, BH * 0.5, BD, 0.03);
  const hollow = -sdBox(x, y - BH, z, BW - 0.1, 0.5, BD - 0.1, 0.02);
  const straps = sdBox(strapOff(x), y - BH * 0.5, z, STRAP_W, BH * 0.5 + 0.014, BD + 0.02, 0.012);
  const top = sdBox(x, y - (BH - 0.065), z, BW + 0.02, 0.065, BD + 0.02, 0.012);
  const foot = sdBox(x, y - 0.06, z, BW + 0.02, 0.06, BD + 0.02, 0.012);
  const corner = sdBox(Math.abs(x) - (BW - 0.1), y - BH * 0.5, Math.abs(z) - (BD - 0.1), 0.125, BH * 0.5 + 0.014, 0.125, 0.012);
  const lock = sdBox(x, y - LOCK_Y, z + BD + 0.02, LOCK_HW, LOCK_HH, 0.025, 0.015);
  const ax = Math.abs(x) - BW - 0.045;
  const ring = Math.hypot(Math.hypot(y - 0.5, z) - 0.15, ax) - 0.028;
  const mount = sdBox(ax + 0.02, y - 0.66, z, 0.025, 0.06, 0.07, 0.015);
  const iron = Math.min(straps, top, foot, corner, ring, mount);
  const solid = Math.min(box, iron, lock);
  const b = Math.max(solid, hollow);
  if (b < d) {
    d = b;
    MAT.m = hollow > solid ? 7 : lock < 0.004 && lock <= iron ? 8 : iron < 0.004 ? 2 : 1;
  }
  // the lid: a domed lid of oak staves on a skirt, lifted a crack; iron straps over its dome in line with the body's,
  // an iron lip along its front edge
  const [lx, ly, lz] = lidLocal(x, y, z);
  // (the mimic's dark flesh closing the crack at each end, just inside the end walls, up to the lid: nothing seen
  // through the chest)
  const cheek = Math.max(sdBox(Math.abs(x) - (BW - 0.14), y - (BH + 0.3), z, 0.03, 0.4, BD - 0.1, 0.01), ly + 0.01);
  if (cheek < d) {
    d = cheek;
    MAT.m = 7;
  }
  const lzc = lz + BD;
  const ends = Math.abs(lx) - (BW + 0.03);
  const lid = Math.max(lidProfile(ly, lzc, 0) - 0.01, ends);
  const lstrap = Math.max(lidProfile(ly, lzc, 0.016) - 0.008, strapOff(lx) - STRAP_W, ends + 0.01);
  const lip = Math.max(lidProfile(ly, lzc, 0.016) - 0.008, ly - LID_SK - 0.01, lzc + LID_A - 0.09, ends + 0.005);
  const lidD = Math.min(lid, lstrap, lip);
  if (lidD < d) {
    d = lidD;
    // (its underside, inside the skirt, is the mimic's palate: flesh, not wood or iron)
    const palate = ly < 0.012 && Math.abs(lx) < BW - 0.07 && Math.abs(lzc) < LID_A - 0.08;
    MAT.m = palate ? 7 : Math.min(lstrap, lip) < 0.004 ? 2 : 3;
  }
  return d;
}

// ——— the light ———

/** The crack's light: the middle of the gap under the lid's front edge, a little out from it. */
const GLOW_W: V3 = [0.05, BH + 0.16, -BD - 0.2];
const GLOW_COL: RGB = [0.62, 1.0, 0.32];
const SKY: RGB = [0.42, 0.38, 0.72];
const RIM: RGB = [0.55, 0.5, 0.95];
/** The afterglow's direction (behind and to the left, high). */
const DUSK_L = norm3([-0.6, 0.7, 0.5]);
/** The dusk's horizon: the far path fades into it. */
const HAZE: RGB = [92, 58, 92];

function shadowTo(p: V3, to: V3): number {
  const dx = to[0] - p[0];
  const dy = to[1] - p[1];
  const dz = to[2] - p[2];
  const len = Math.hypot(dx, dy, dz);
  let t = 0.04;
  let res = 1;
  for (let i = 0; i < 28 && t < len - 0.05; i++) {
    const h = scene(p[0] + (dx / len) * t, p[1] + (dy / len) * t, p[2] + (dz / len) * t);
    if (h < 0.002) return 0;
    res = Math.min(res, (10 * h) / t);
    t += Math.max(0.02, h);
  }
  return sat(res);
}

function occlusion(p: V3, n: V3): number {
  let o = 0;
  for (let i = 1; i <= 4; i++) {
    const h = 0.06 * i;
    o += (h - scene(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)) / 2 ** i;
  }
  return sat(1 - o * 3.5);
}

const OAK: [RGB, RGB] = [hex('#a8703e'), hex('#5a3418')];
const IRON: RGB = hex('#545462');
const LEAF_COLS: RGB[] = [hex('#c8501e'), hex('#e08a2a'), hex('#a83218'), hex('#d8a83a'), hex('#7a3a1a')];

/** The leaf lying at (x, z) on the path, if any: its colour's index (-1 bare gravel), how near its edge (0 the middle …
 *  1 the rim), and whether on its midrib. Cells of a grid each scatter two leaves; the last laid wins. */
const LEAF = { id: -1, edge: 0, rib: false };
function leafAt(x: number, z: number): typeof LEAF {
  LEAF.id = -1;
  const S = 0.16;
  const ci = Math.floor(x / S);
  const cj = Math.floor(z / S);
  let best = -1;
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) {
      for (let n = 0; n < 2; n++) {
        const i = ci + di;
        const j = cj + dj;
        const seed = i * 7 + n * 131;
        // (fewer out in the open, thick in drifts along the chest and the path's edge)
        if (hash(seed, j) > 0.55 + 0.4 * fbm(i * 0.3, j * 0.3)) continue;
        const lx = (i + hash(seed, j + 1)) * S;
        const lz = (j + hash(seed, j + 2)) * S;
        const ang = hash(seed, j + 3) * TAU;
        const len = S * (0.55 + hash(seed, j + 4) * 0.5);
        const dx = x - lx;
        const dz = z - lz;
        const u = (dx * Math.cos(ang) + dz * Math.sin(ang)) / len;
        const v = (-dx * Math.sin(ang) + dz * Math.cos(ang)) / (len * 0.42);
        if (u < -1 || u > 1) continue;
        // (a pointed oval: its half-width falls to nothing at the tips)
        const half = Math.sqrt(1 - u * u) * (1 - 0.25 * u);
        if (Math.abs(v) > half) continue;
        const order = hash(seed, j + 5);
        if (order < best) continue;
        best = order;
        LEAF.id = Math.floor(hash(seed, j + 6) * LEAF_COLS.length);
        LEAF.edge = Math.abs(v) / Math.max(0.05, half);
        LEAF.rib = Math.abs(v) < 0.07 && u < 0.85;
      }
    }
  }
  return LEAF;
}

/** A ray from the eye through screen (sx, sy): its colour (0…255) into out, the alpha returned (0: the sky behind). */
/** The eye's own light inside the chest (it's the light, down in the crack just behind the front rim): how much of it
 *  reaches p (falling off with distance, wrapped a little round the wet flesh) and its direction. */
const EYE_W: V3 = [0, BH + 0.06, -BD + 0.26];
function eyeLight(p: V3, n: V3): [number, V3] {
  const lv: V3 = [EYE_W[0] - p[0], EYE_W[1] - p[1], EYE_W[2] - p[2]];
  const dl = Math.hypot(lv[0], lv[1], lv[2]) || 1;
  const l: V3 = [lv[0] / dl, lv[1] / dl, lv[2] / dl];
  const wrap = sat((dot(n, l) + 0.35) / 1.35);
  return [(wrap * 1.8) / (1 + (dl / 0.7) ** 2), l];
}

function traceAt(sx: number, sy: number, out: RGB): number {
  const a = (sx - CX) / FL;
  const b = -(sy - CY) / FL;
  const dir = norm3([FWD[0] + RIGHT[0] * a + UP[0] * b, FWD[1] + RIGHT[1] * a + UP[1] * b, FWD[2] + RIGHT[2] * a + UP[2] * b]);
  let t = 0;
  let hit = false;
  for (let i = 0; i < 120; i++) {
    const p0 = EYE_AT[0] + dir[0] * t;
    const p1 = EYE_AT[1] + dir[1] * t;
    const p2 = EYE_AT[2] + dir[2] * t;
    const h = scene(p0, p1, p2);
    if (h < 0.0015 * (1 + t * 0.3)) {
      hit = true;
      break;
    }
    t += h * 0.9;
    if (t > 60) break;
  }
  if (!hit) return 0;
  const p: V3 = [EYE_AT[0] + dir[0] * t, EYE_AT[1] + dir[1] * t, EYE_AT[2] + dir[2] * t];
  const e = 0.002;
  const n = norm3([
    scene(p[0] + e, p[1], p[2]) - scene(p[0] - e, p[1], p[2]),
    scene(p[0], p[1] + e, p[2]) - scene(p[0], p[1] - e, p[2]),
    scene(p[0], p[1], p[2] + e) - scene(p[0], p[1], p[2] - e),
  ]);
  scene(p[0], p[1], p[2]);
  const m = MAT.m;
  // the material's colour
  let alb: RGB;
  let ks = 0.1;
  let pw = 12;
  if (m === 1 || m === 3) {
    // oak planks: grain running along x, dark gaps between the planks, weathered pale on the edges; the lid's staves run
    // round its dome (its plank the angle round it), the body's planks are laid up its sides
    const along = p[0] * 3;
    let across = p[1] / 0.2;
    if (m === 3) {
      const [, ly, lz] = lidLocal(p[0], p[1], p[2]);
      across = 0.4 + (Math.atan2(Math.max(ly - LID_SK, 0) / LID_B, (lz + BD) / LID_A) / Math.PI) * 6;
    }
    const plank = Math.floor(across);
    const f = across - plank;
    const gap = smooth(0, 0.06, f) * smooth(1, 0.94, f);
    // (long streaks of grain, its rings drawn out along the plank, a knot now and then)
    const gx = along * 0.22 + plank * 3.1;
    const ring = Math.sin((f * 5 + fbm(gx, plank * 2.3) * 6) * TAU * 0.5);
    const grain = fbm(gx, f * 7 + plank) * 0.55 + vnoise(along * 5 + plank * 3, f * 26) * 0.25 + ring * 0.12;
    const kx = along * 0.5 - Math.floor(along * 0.5) - 0.5;
    const knot = hash(Math.floor(along * 0.5), plank + m * 17) > 0.86 ? Math.exp(-((kx * 6) ** 2 + ((f - 0.5) * 5) ** 2)) : 0;
    let k = sat(0.2 + grain * 0.85 + (hash(plank, m) - 0.5) * 0.35 - knot * 0.6);
    // (each plank's top edge bevelled and catching the light, its bottom edge in shade)
    k = sat(k + 0.35 * smooth(0.06, 0.1, f) * smooth(0.16, 0.1, f) - 0.25 * smooth(0.86, 0.92, f) * smooth(0.95, 0.92, f));
    alb = [OAK[1][0] + (OAK[0][0] - OAK[1][0]) * k, OAK[1][1] + (OAK[0][1] - OAK[1][1]) * k, OAK[1][2] + (OAK[0][2] - OAK[1][2]) * k];
    alb = [alb[0] * (0.12 + 0.88 * gap), alb[1] * (0.12 + 0.88 * gap), alb[2] * (0.12 + 0.88 * gap)];
    // (the iron's dark shadow on the wood right beside it)
    const nearIron = m === 1 ? Math.min(strapOff(p[0]) - STRAP_W, BH - 0.13 - p[1], p[1] - 0.12) : strapOff(p[0]) - STRAP_W;
    const cs = 0.55 + 0.45 * smooth(0, 0.05, nearIron);
    alb = [alb[0] * cs, alb[1] * cs, alb[2] * cs];
    ks = 0.25;
    pw = 20;
  } else if (m === 2) {
    // iron: dark, a little rust, its round-headed studs in rows (down the straps, along the bands, up the corners)
    const rust = fbm(p[0] * 9 + p[2] * 4, p[1] * 9) * 0.35;
    alb = [IRON[0] + 60 * rust, IRON[1] + 30 * rust, IRON[2] + 10 * rust];
    // (where a stud is: the nearest stud's middle in the iron's own run)
    let su = 9;
    if (p[1] > BH + 0.02 || p[2] > BD + 0.03) {
      // the lid's straps: studs round the dome
      const [, ly, lz] = lidLocal(p[0], p[1], p[2]);
      const th = Math.atan2(Math.max(ly - LID_SK, 0) / LID_B, (lz + BD) / LID_A) * 2.8;
      su = Math.hypot(strapOff(p[0]), (th - Math.round(th)) * 0.3);
    } else if (strapOff(p[0]) < STRAP_W + 0.01 && p[1] > 0.12 && p[1] < BH - 0.13) {
      su = Math.hypot(strapOff(p[0]), ((p[1] + 0.07) % 0.19) - 0.095);
    } else if (p[1] > BH - 0.14 || p[1] < 0.13) {
      // the bands: studs along their middles
      const along = Math.abs(p[0]) > BW ? p[2] : p[0];
      su = Math.hypot(p[1] > 0.5 ? p[1] - (BH - 0.065) : p[1] - 0.06, ((along + 10.05) % 0.2) - 0.1);
    } else if (Math.abs(p[0]) > BW - 0.24) {
      // the corner brackets: a row up each, on the front and on the end
      const onEnd = Math.abs(p[0]) > BW;
      su = Math.hypot(onEnd ? Math.abs(p[2]) - (BD - 0.07) : Math.abs(p[0]) - (BW - 0.07), ((p[1] + 0.07) % 0.19) - 0.095);
    }
    const stud = sat(1 - su / 0.024);
    if (stud > 0) {
      const sk = 0.7 + 0.9 * stud;
      alb = [alb[0] * sk, alb[1] * sk, alb[2] * sk];
    }
    ks = stud > 0 ? 1.6 : 0.6;
    pw = stud > 0 ? 60 : 30;
  } else if (m === 8) {
    // the lock plate: worn brass, its corners riveted, a keyhole in its middle (a round top, a slot under it)
    const u = p[0];
    const v = p[1] - LOCK_Y;
    const wear = fbm(u * 14, v * 14);
    alb = [150 + 60 * wear, 108 + 44 * wear, 40 + 20 * wear];
    const rv = Math.hypot(Math.abs(u) - (LOCK_HW - 0.04), Math.abs(v) - (LOCK_HH - 0.04)) < 0.02;
    const hole = Math.hypot(u, v - 0.035) < 0.034 || (Math.abs(u) < 0.012 + (0.035 - v) * 0.1 && v < 0.035 && v > -0.075);
    const rimHole = !hole && (Math.hypot(u, v - 0.035) < 0.05 || (Math.abs(u) < 0.03 && v < 0.04 && v > -0.09));
    if (hole) alb = [8, 6, 4];
    else if (rimHole) alb = [alb[0] * 0.65, alb[1] * 0.6, alb[2] * 0.55];
    if (rv) alb = [alb[0] * 1.2, alb[1] * 1.15, alb[2] * 1.1];
    ks = hole ? 0 : rv ? 1.6 : 0.9;
    pw = rv ? 60 : 24;
  } else if (m === 7) {
    // the maw: the mimic's own flesh, not a lining. Deep plum-black, wet, ridged across like the roof of a mouth; the
    // only light on it is the eye's, green, falling off fast with distance, with wet glints where it catches it; the
    // deeper into the chest (back and down from the crack), the darker, until it's black
    const ridge = p[0] * 15 + Math.sin(p[2] * 7 + p[1] * 4) * 1.6 + fbm(p[0] * 3 + 4, p[1] * 5 + p[2] * 5) * 6;
    const fold = 0.5 + 0.5 * Math.sin(ridge);
    // (the folds tilt the wet surface: a bump along the ridge's run)
    const nb = norm3([n[0] + 0.45 * Math.cos(ridge), n[1] + 0.12 * (vnoise(p[0] * 30, p[2] * 30) - 0.5), n[2]]);
    const mott = 0.75 + 0.5 * fbm(p[0] * 8 + p[2] * 6, p[1] * 8);
    const fa: RGB = [(48 + 56 * fold) * mott, (10 + 14 * fold) * mott, (30 + 32 * fold) * mott];
    const [li, ld] = eyeLight(p, nb);
    const deep = sat((p[2] + BD - 0.1) / (2 * BD - 0.2)) * 0.55 + sat((BH - p[1]) / 0.25) * 0.45;
    const lit = li * (1 - 0.8 * deep);
    const vv = norm3([EYE_AT[0] - p[0], EYE_AT[1] - p[1], EYE_AT[2] - p[2]]);
    const hh = norm3([ld[0] + vv[0], ld[1] + vv[1], ld[2] + vv[2]]);
    // (wet: small glints on the folds' crests, here and there, never a sheet)
    const beads = smooth(0.62, 0.8, vnoise(p[0] * 14 + 3, p[1] * 14 + p[2] * 14));
    const wet = Math.max(0, dot(nb, hh)) ** 90 * lit * fold ** 4 * beads * 1.8;
    const k = 0.1 * (1 - deep) + 0.95 * lit;
    out[0] = tone(fa[0] * k + 6 * lit + 150 * wet * GLOW_COL[0]);
    out[1] = tone(fa[1] * k + 40 * lit * GLOW_COL[1] + 255 * wet * GLOW_COL[1]);
    out[2] = tone(fa[2] * k + 140 * wet * GLOW_COL[2]);
    return 1;
  } else {
    // the path: fallen leaves over gravel, each leaf a pointed oval with a midrib, curled a little, lying every way
    const lf = leafAt(p[0], p[2]);
    const gk = 0.7 + 0.5 * vnoise(p[0] * 40, p[2] * 40);
    if (lf.id >= 0) {
      const lc = LEAF_COLS[lf.id];
      // (the midrib dark, the blade lighter towards its edges where it curls up to the light, its own speckle)
      const k = (0.75 + 0.35 * lf.edge) * (lf.rib ? 0.55 : 1) * (0.85 + 0.3 * vnoise(p[0] * 60, p[2] * 60));
      alb = [lc[0] * k, lc[1] * k, lc[2] * k];
      ks = 0.2;
    } else {
      alb = [70 * gk, 64 * gk, 70 * gk];
      ks = 0.05;
    }
    pw = 10;
  }
  // the crack's light: its colour falling off with distance, shadowed (the lid casts the light down and out)
  const lv: V3 = [GLOW_W[0] - p[0], GLOW_W[1] - p[1], GLOW_W[2] - p[2]];
  const dist = Math.hypot(lv[0], lv[1], lv[2]);
  const l: V3 = [lv[0] / dist, lv[1] / dist, lv[2] / dist];
  const ndl = Math.max(0, dot(n, l));
  const fall = 3.2 / (1 + (dist / 1.3) ** 2);
  // (the light comes out under the lid: nothing above the lid's plane at the front gets it)
  const below = m === 3 ? 1 : sat((GLOW_W[1] + 0.15 - p[1]) * 3 + (p[2] > 0 ? 1 : 0));
  const sh = ndl > 0 && fall > 0.05 ? shadowTo([p[0] + n[0] * 0.01, p[1] + n[1] * 0.01, p[2] + n[2] * 0.01], GLOW_W) : 0;
  const key = ndl * fall * sh * below * (m === 3 ? 0.45 : 1);
  const v = norm3([EYE_AT[0] - p[0], EYE_AT[1] - p[1], EYE_AT[2] - p[2]]);
  const hv = norm3([l[0] + v[0], l[1] + v[1], l[2] + v[2]]);
  const spec = Math.max(0, dot(n, hv)) ** pw * ks * fall * sh * below;
  // the dusk's fill from above and its rim from behind
  const ao = occlusion(p, n);
  const sky = (0.5 + 0.5 * n[1]) * ao;
  const rim = Math.max(0, n[2] * 0.6 + n[1] * 0.4) * (1 - Math.max(0, dot(n, v))) ** 2 * ao;
  // the afterglow behind, high on the left: a cool edge on the bench's back, its ends and the lid's top
  const cool = Math.max(0, dot(n, DUSK_L)) * ao * 0.6;
  const cspec = Math.max(0, dot(n, norm3([DUSK_L[0] + v[0], DUSK_L[1] + v[1], DUSK_L[2] + v[2]]))) ** pw * ks * 0.6 * ao;
  // the lit leaves' warm bounce up the chest's lower planks and the ends
  const bounce = m !== 6 ? sat(0.4 - n[1] * 0.6) * sat(1 - p[1] / 0.9) * 0.45 * ao : 0;
  // the eye's own light on the lid's underside over the crack (the wood and iron facing down into the chest)
  const under = (m === 3 || m === 2) && p[1] > BH - 0.02 && n[1] < -0.1 ? eyeLight(p, n)[0] * sat(-n[1] * 2) * 1.4 : 0;
  let r = alb[0] * (SKY[0] * sky + GLOW_COL[0] * (key + under) + RIM[0] * rim * 1.3 + 0.5 * cool + 0.8 * bounce) + 255 * (spec * GLOW_COL[0] + cspec * 0.55);
  let g = alb[1] * (SKY[1] * sky + GLOW_COL[1] * (key + under) + RIM[1] * rim * 1.3 + 0.44 * cool + 0.62 * bounce) + 255 * (spec * GLOW_COL[1] + cspec * 0.5);
  let bl = alb[2] * (SKY[2] * sky + GLOW_COL[2] * (key + under) + RIM[2] * rim * 1.3 + 0.8 * cool + 0.22 * bounce) + 255 * (spec * GLOW_COL[2] + cspec * 0.85);
  // the chest's contact shadow on the leaves: darker the nearer its foot
  if (m === 6) {
    const qx = Math.max(Math.abs(p[0]) - BW - 0.16, 0);
    const qz = Math.max(Math.abs(p[2]) - BD - 0.1, 0);
    const c = 0.12 + 0.88 * smooth(0, 0.6, Math.hypot(qx, qz));
    r *= c;
    g *= c;
    bl *= c;
  }
  // the far path into the dusk's haze, the same colour as the sky at the horizon
  const haze = smooth(4, 22, t);
  r = r * (1 - haze) + HAZE[0] * haze;
  g = g * (1 - haze) + HAZE[1] * haze;
  bl = bl * (1 - haze) + HAZE[2] * haze;
  out[0] = tone(r);
  out[1] = tone(g);
  out[2] = tone(bl);
  return 1;
}

function traced(ctx: Ctx): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const y0 = 40;
  const w = Math.ceil(W * k);
  const h = Math.ceil((H - y0) * k);
  const [cv, cg] = makeCanvas(w, h);
  const img = cg.createImageData(w, h);
  const d = img.data;
  const rgb: RGB = [0, 0, 0];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const a = traceAt((i + 0.5) / k, y0 + (j + 0.5) / k, rgb);
      const q = (j * w + i) * 4;
      d[q] = rgb[0];
      d[q + 1] = rgb[1];
      d[q + 2] = rgb[2];
      d[q + 3] = a * 255;
    }
  }
  cg.putImageData(img, 0, 0);
  ctx.drawImage(cv, 0, y0, W, H - y0);
  cv.width = cv.height = 0;
}

// ——— the dusk and the park ———

/** Where the path meets the sky on screen. */
const HORIZON = proj([EYE_AT[0] + FWD[0] * 2000, 0, EYE_AT[2] + FWD[2] * 2000])[1];

/** A limb and its branches, down to twigs with a few last leaves on them (seeded, so the same every paint). */
function limb(ctx: Ctx, x: number, y: number, ang: number, len: number, w: number, depth: number, seed: number, col: string, leaf: string): void {
  const x1 = x + Math.cos(ang) * len;
  const y1 = y + Math.sin(ang) * len;
  const bend = (hash(seed, 1) - 0.5) * len * 0.25;
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo((x + x1) / 2 - Math.sin(ang) * bend, (y + y1) / 2 + Math.cos(ang) * bend, x1, y1);
  ctx.stroke();
  if (depth === 0 || len < 3) {
    ctx.fillStyle = leaf;
    for (let i = 0; i < 3; i++) {
      if (hash(seed, 10 + i) < 0.45) continue;
      ctx.beginPath();
      ctx.ellipse(x1 + (hash(seed, 20 + i) - 0.5) * 6, y1 + (hash(seed, 30 + i) - 0.5) * 5, 1.6, 1, hash(seed, 40 + i) * 3, 0, TAU);
      ctx.fill();
    }
    return;
  }
  const n = hash(seed, 2) < 0.4 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const spread = (i - (n - 1) / 2) * (0.45 + hash(seed, 3 + i) * 0.3);
    limb(ctx, x1, y1, ang + spread + (hash(seed, 6 + i) - 0.5) * 0.3, len * (0.68 + hash(seed, 8 + i) * 0.14), w * 0.66, depth - 1, seed * 3 + i + 1, col, leaf);
  }
}

/** The park's trees: autumn oaks nearly bare, their limbs black against the afterglow, a last few leaves on the twigs;
 *  the far row hazed into the dusk, the near pair darker, framing the bench. */
const TREES = [
  { x: 150, base: HORIZON + 4, len: 26, w: 5, depth: 6, far: true },
  { x: 262, base: HORIZON + 2, len: 22, w: 4, depth: 6, far: true },
  { x: 388, base: HORIZON + 3, len: 28, w: 5, depth: 6, far: true },
  { x: 488, base: HORIZON + 5, len: 24, w: 4.5, depth: 6, far: true },
  { x: 26, base: HORIZON + 40, len: 46, w: 11, depth: 7, far: false },
  { x: 540, base: HORIZON + 34, len: 42, w: 10, depth: 7, far: false },
];

function dusk(ctx: Ctx): void {
  // the sky: night overhead, the afterglow low down behind the trees
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON);
  g.addColorStop(0, '#0c0822');
  g.addColorStop(0.45, '#241843');
  g.addColorStop(0.8, '#55305a');
  g.addColorStop(1, '#8a4c5e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HORIZON + 1);
  ctx.fillStyle = rgba(HAZE_HEX, 1);
  ctx.fillRect(0, HORIZON, W, H - HORIZON);
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = rgba('#e8e4ff', 0.2 + hash(i, 5) * 0.5);
    ctx.fillRect(hash(i, 3) * W, hash(i, 4) * HORIZON * 0.5, 1, 1);
  }
  ctx.save();
  ctx.lineCap = 'round';
  for (const t of TREES) {
    const col = t.far ? '#3a2448' : '#120a18';
    const leaf = t.far ? '#6a3448' : '#5a2014';
    limb(ctx, t.x, t.base, -Math.PI / 2 + (hash(t.x, 1) - 0.5) * 0.15, t.len, t.w, t.depth, t.x | 0, col, leaf);
  }
  ctx.restore();
  // a park lamp far down the path, its glass dim and cool
  const lx = 478;
  const lb = HORIZON + 14;
  ctx.fillStyle = '#1a1028';
  ctx.fillRect(lx - 1.2, lb - 62, 2.4, 62);
  ctx.fillRect(lx - 3.5, lb - 4, 7, 4);
  ctx.beginPath();
  ctx.moveTo(lx - 6, lb - 62);
  ctx.lineTo(lx + 6, lb - 62);
  ctx.lineTo(lx + 4, lb - 74);
  ctx.lineTo(lx - 4, lb - 74);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a90c8';
  ctx.fillRect(lx - 3, lb - 72, 6, 8);
  glowAt(ctx, lx, lb - 68, 22, '#8a90e0', 0.18);
  ctx.fillStyle = '#1a1028';
  ctx.beginPath();
  ctx.moveTo(lx - 7, lb - 74);
  ctx.lineTo(lx, lb - 80);
  ctx.lineTo(lx + 7, lb - 74);
  ctx.closePath();
  ctx.fill();
  // the mist along the ground at the horizon
  const mg = ctx.createLinearGradient(0, HORIZON - 26, 0, HORIZON + 8);
  mg.addColorStop(0, rgba(HAZE_HEX, 0));
  mg.addColorStop(1, rgba(HAZE_HEX, 0.85));
  ctx.fillStyle = mg;
  ctx.fillRect(0, HORIZON - 26, W, 34);
}
const HAZE_HEX = `#${HAZE.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

// ——— the eye and the teeth ———

/** The crack on screen: the lid's lip (its front edge's underside) above, the inner edge of the body's front rim below,
 *  between the box's inner walls: the opening the eye looks out of. The eye and the teeth are inside the chest, behind
 *  it, so they're clipped to it (the lip and the rim in front of them, every frame). */
const GAP_X = BW - 0.12;
const GAP: [number, number][] = [
  proj(lidWorld(-GAP_X, -0.004, -2 * BD - 0.04)),
  proj(lidWorld(GAP_X, -0.004, -2 * BD - 0.04)),
  proj([GAP_X, BH, -BD + 0.115]),
  proj([-GAP_X, BH, -BD + 0.115]),
];
const LIP = proj(lidWorld(0, -0.004, -2 * BD - 0.04));
const RIMTOP = proj([0, BH, -BD + 0.115]);
/** The eye at rest fills the crack's middle, a dark margin of the maw above and below it. */
const EYE = { x: (LIP[0] + RIMTOP[0]) / 2, y: (LIP[1] + RIMTOP[1]) / 2 + 1, rx: 78, ry: (RIMTOP[1] - LIP[1]) * 0.34 };

/** Clip to the crack. */
function clipGap(ctx: Ctx): void {
  ctx.beginPath();
  GAP.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.clip();
}

/** Clip to everything but the crack. */
function clipOutsideGap(ctx: Ctx): void {
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  GAP.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.clip('evenodd');
}

/** The dark round the inside of the crack: the lid's shadow cast down over the eye from the lip (deep), a thinner one up
 *  from the rim, and the dark at the crack's ends (drawn clipped to it). */
function gapShade(ctx: Ctx, dim: number): void {
  const band = (a: [number, number], b: [number, number], c: [number, number], depth: number, alpha: number) => {
    // (a gradient across the edge a-b, into the crack towards c)
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const el = Math.hypot(ex, ey);
    let nx = -ey / el;
    let ny = ex / el;
    if ((c[0] - mx) * nx + (c[1] - my) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    const g = ctx.createLinearGradient(mx, my, mx + nx * depth, my + ny * depth);
    g.addColorStop(0, rgba('#06020a', alpha));
    g.addColorStop(0.45, rgba('#06020a', alpha * 0.45));
    g.addColorStop(1, rgba('#06020a', 0));
    ctx.fillStyle = g;
    ctx.fillRect(EYE.x - 260, EYE.y - 80, 520, 160);
  };
  const c: [number, number] = [EYE.x, EYE.y];
  band(GAP[0], GAP[1], c, 13, 0.92 * dim);
  band(GAP[3], GAP[2], c, 6, 0.75 * dim);
  // (the ends: the dark deepening towards the inner walls)
  for (const s of [-1, 1]) {
    const g = ctx.createLinearGradient(EYE.x + s * 100, 0, EYE.x + s * 175, 0);
    g.addColorStop(0, rgba('#06020a', 0));
    g.addColorStop(0.6, rgba('#06020a', 0.75 * dim));
    g.addColorStop(1, rgba('#06020a', 0.95 * dim));
    ctx.fillStyle = g;
    ctx.fillRect(s < 0 ? EYE.x - 260 : EYE.x + 95, EYE.y - 80, 165, 160);
  }
}

/** Everything in the crack, clipped to it: the wet glints on the flesh, the eye (as `eye`), the spit, the teeth, the
 *  lid's shadow over them, the eye's own glow. Live (`live`), only inside the eye's almond as it is now, which it paints whole (the still's crack is left as it
 *  is round it, so nothing in it is drawn twice: at the beat's edges the live eye is the still's to the pixel). */
function mouth(ctx: Ctx, open = 1, shut = 0, flare = 0, live = false, look: readonly [number, number] = [0, 0]): void {
  ctx.save();
  clipGap(ctx);
  if (live) {
    almond(ctx, EYE.x, EYE.y, EYE.rx * (1 + (open - 1) * 0.5), EYE.ry * open);
    ctx.clip();
  }
  // (the glints are on the flesh, behind the eye; the spit hangs between the jaws, in front of it)
  glints(ctx);
  eye(ctx, open, shut, flare, look);
  strands(ctx);
  teeth(ctx);
  gapShade(ctx, 1);
  glowAt(ctx, EYE.x, EYE.y, 64, '#c8ff70', 0.16 * (1 - shut), 0.6);
  ctx.restore();
}

/** The almond of the eye at (x, y), half-width rx, its lids' curves bowing about ry*1.1 above and ry*0.9 below. */
function almond(ctx: Ctx, x: number, y: number, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.moveTo(x - rx, y + ry * 0.1);
  ctx.bezierCurveTo(x - rx * 0.5, y - ry * 1.45, x + rx * 0.45, y - ry * 1.5, x + rx, y - ry * 0.05);
  ctx.bezierCurveTo(x + rx * 0.5, y + ry * 1.25, x - rx * 0.45, y + ry * 1.2, x - rx, y + ry * 0.1);
  ctx.closePath();
}

/** The eye: a wet almond, its white veined and shaded as a ball, a big lime iris with fibres and a dark limbal ring, a
 *  slit pupil (narrowing as it flares), glints and the leaves' warm reflection; fleshy lids round it, the upper lid's
 *  shadow on it. `shut` brings the upper lid down over it (0 open … 1 shut), `open` scales it (the second look, wider). */
function eye(ctx: Ctx, open = 1, shut = 0, flare = 0, look: readonly [number, number] = [0, 0]): void {
  const { x, y } = EYE;
  // (where it's looking: the iris, the slit and the cornea's glints move together across the white)
  const ix = x + look[0];
  const iy = y + look[1];
  const rx = EYE.rx * (1 + (open - 1) * 0.5);
  const ry = EYE.ry * open;
  ctx.save();
  // the socket: dark flesh round the almond, sunk into the maw's dark
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, (ry * 1.5) / (rx * 1.1));
  const sk = ctx.createRadialGradient(0, 0, rx * 0.5, 0, 0, rx * 1.1);
  sk.addColorStop(0, rgba('#12040c', 0.7));
  sk.addColorStop(1, rgba('#12040c', 0));
  ctx.fillStyle = sk;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.1, 0, TAU);
  ctx.fill();
  ctx.restore();
  almond(ctx, x, y, rx, ry);
  const wg = ctx.createRadialGradient(x - rx * 0.1, y - ry * 0.2, 2, x, y, rx);
  wg.addColorStop(0, '#f6ffe4');
  wg.addColorStop(0.5, '#dcf0b8');
  wg.addColorStop(0.85, '#86a460');
  wg.addColorStop(1, '#3a4a1e');
  ctx.fillStyle = wg;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // veins from the corners
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const y0 = y + (hash(i, 61) - 0.5) * ry * 1.4;
    ctx.strokeStyle = rgba('#a8402a', 0.25 + hash(i, 62) * 0.25);
    ctx.beginPath();
    ctx.moveTo(x + side * rx, y0);
    const mx = x + side * rx * (0.55 + hash(i, 63) * 0.15);
    ctx.quadraticCurveTo(mx, y0 + (hash(i, 64) - 0.5) * ry, x + side * rx * (0.3 + hash(i, 65) * 0.12), y0 + (hash(i, 66) - 0.5) * ry * 0.8);
    ctx.stroke();
  }
  // the iris and the slit, looking straight at us (still), or glancing about (live: `look`)
  const ir = ry * 1.2;
  const ig = ctx.createRadialGradient(ix - ir * 0.15, iy - ir * 0.2, 1, ix, iy, ir);
  ig.addColorStop(0, '#fbffb0');
  ig.addColorStop(0.3, '#d8ff58');
  ig.addColorStop(0.62, '#7acc22');
  ig.addColorStop(0.88, '#2e7a0c');
  ig.addColorStop(1, '#0e2a04');
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.arc(ix, iy, ir, 0, TAU);
  ctx.fill();
  // (the fibres, dark and light alternately: one path for each)
  for (const odd of [1, 0]) {
    ctx.strokeStyle = odd ? rgba('#1e5a06', 0.5) : rgba('#f0ffa0', 0.35);
    ctx.lineWidth = odd ? 0.9 : 0.6;
    ctx.beginPath();
    for (let i = odd; i < 40; i += 2) {
      const an = (i / 40) * TAU + hash(i, 70) * 0.1;
      const r0 = ir * (0.3 + hash(i, 71) * 0.1);
      ctx.moveTo(ix + Math.cos(an) * r0, iy + Math.sin(an) * r0);
      ctx.lineTo(ix + Math.cos(an + 0.08) * ir * 0.93, iy + Math.sin(an + 0.08) * ir * 0.93);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#e8ff90', 0.45);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ix, iy, ir * 0.42, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba('#081a02', 0.8);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(ix, iy, ir - 1, 0, TAU);
  ctx.stroke();
  const pw = ir * 0.17 * (1 - flare * 0.45);
  const pg = ctx.createRadialGradient(ix, iy, 0, ix, iy, ir * 0.85);
  pg.addColorStop(0, '#000000');
  pg.addColorStop(1, '#0a1a04');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.ellipse(ix, iy, pw, ir * 0.86, 0, 0, TAU);
  ctx.fill();
  // wet: a soft sheen, a hard glint, a second glint, the leaves' warm light along the bottom
  ctx.fillStyle = rgba('#ffffff', 0.22);
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.25, y - ry * 0.55, rx * 0.42, ry * 0.3, -0.12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.beginPath();
  ctx.ellipse(ix - ir * 0.38, iy - ir * 0.42, ir * 0.17, ir * 0.11, -0.4, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ix + ir * 0.3, iy + ir * 0.32, ir * 0.05, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#e8902a', 0.35);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y + ry * 0.2, rx * 0.6, ry * 0.75, 0, 0.25 * Math.PI, 0.75 * Math.PI);
  ctx.stroke();
  // the upper lid's shadow
  const sg = ctx.createLinearGradient(0, y - ry * 1.3, 0, y - ry * 0.2);
  sg.addColorStop(0, rgba('#0a1404', 0.8));
  sg.addColorStop(1, rgba('#0a1404', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(x - rx, y - ry * 1.4, rx * 2, ry * 1.2);
  // the upper lid coming down (the blink)
  if (shut > 0) {
    const e = y - ry * 1.5 + ry * 2.7 * shut;
    const lg = ctx.createLinearGradient(0, y - ry * 1.5, 0, e);
    lg.addColorStop(0, '#1c0812');
    lg.addColorStop(1, '#4a2a26');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(x - rx - 2, y - ry * 2);
    ctx.lineTo(x + rx + 2, y - ry * 2);
    ctx.lineTo(x + rx + 2, y);
    ctx.quadraticCurveTo(x, e + ry * 0.4 * shut, x - rx - 2, y + ry * 0.1);
    ctx.closePath();
    ctx.fill();
    // (a crease above the lid's edge, as it comes down)
    ctx.strokeStyle = rgba('#12040c', 0.6 * shut);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + rx * 0.75, y - ry * 0.35);
    ctx.quadraticCurveTo(x, e + ry * 0.4 * shut - ry * 0.75, x - rx * 0.75, y - ry * 0.3);
    ctx.stroke();
    ctx.strokeStyle = '#0a0306';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + rx + 2, y);
    ctx.quadraticCurveTo(x, e + ry * 0.4 * shut, x - rx - 2, y + ry * 0.1);
    ctx.stroke();
  }
  ctx.restore();
  // the lids' rims: dark flesh, a wet line along the lower lid
  almond(ctx, x, y, rx, ry);
  ctx.strokeStyle = '#16060f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = rgba('#c8e890', 0.4);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - rx * 0.8, y + ry * 0.6);
  ctx.quadraticCurveTo(x, y + ry * 1.25, x + rx * 0.8, y + ry * 0.55);
  ctx.stroke();
  ctx.restore();
}

/** Where the teeth are rooted, u 0…1 along the crack: just inside it, under the lid behind its lip and on the front
 *  wall's top behind the rim's edge. */
const lipAt = (u: number): [number, number] => proj(lidWorld(-GAP_X * 0.96 + u * GAP_X * 1.92, 0, -2 * BD + 0.02));
const rimAt = (u: number): [number, number] => proj([-GAP_X * 0.96 + u * GAP_X * 1.92, BH, -BD + 0.13]);

/** Strings of spit between the jaws, out past the eye on each side (never inside the widest almond): a thin wet thread
 *  sagging from gum to gum, a bead on it, catching the eye's light faintly. */
const STRANDS: [number, number, number][] = [
  [0.1, 0.13, 0.55],
  [0.9, 0.88, 0.45],
];
function strands(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [ua, ub, t] of STRANDS) {
    const [x0, y0] = lipAt(ua);
    const [x1, y1] = rimAt(ub);
    const lit = 1 / (1 + (((x0 + x1) / 2 - EYE.x) / 110) ** 2);
    // (it sags towards the eye's side a little, thinning where it stretches)
    const cx = (x0 + x1) / 2 + (EYE.x > x0 ? 3 : -3);
    const cy = y0 + (y1 - y0) * 0.7;
    ctx.strokeStyle = rgba('#2a0a1a', 0.85);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();
    ctx.strokeStyle = rgba('#d8ff9a', 0.25 + 0.5 * lit);
    ctx.lineWidth = 0.6;
    ctx.stroke();
    // (the bead: where it hangs heaviest)
    const bx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    const by = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    ctx.fillStyle = rgba('#3a1028', 0.9);
    ctx.beginPath();
    ctx.ellipse(bx, by, 1.3, 1.7, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#efffc8', 0.4 + 0.5 * lit);
    ctx.beginPath();
    ctx.arc(bx - 0.4, by - 0.5, 0.55, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** Wet glints on the flesh round the eye: little highlights where its light catches the spit on the folds. */
function glints(ctx: Ctx): void {
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1;
    const x = EYE.x + side * (EYE.rx + 6 + hash(i, 41) * 50);
    const y = EYE.y + (hash(i, 42) - 0.5) * EYE.ry * 3.2;
    const lit = 1 / (1 + ((x - EYE.x) / 110) ** 2);
    ctx.fillStyle = rgba('#e4ffb8', 0.25 + 0.55 * lit);
    ctx.beginPath();
    ctx.ellipse(x, y, 1.1 + hash(i, 43) * 1.4, 0.55, (hash(i, 44) - 0.5) * 0.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The teeth along the lid's lip (fangs down) and the body's rim (pegs up), bone lit green by the eye (falling into the
 *  dark towards the crack's ends), a dark gum behind each row; a couple of long fangs near the corners, each tooth curved and shaded on one side. */
function teeth(ctx: Ctx): void {
  const row = (at: (u: number) => [number, number], down: boolean, n: number, len: number) => {
    const s = down ? 1 : -1;
    // the gum
    ctx.strokeStyle = '#300a18';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const [px, py] = at(i / 20);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    for (let i = 0; i < n; i++) {
      const u0 = (i + 0.08) / n;
      const u1 = (i + 0.92) / n;
      const [x0, y0] = at(u0);
      const [x1, y1] = at(u1);
      const mx = (x0 + x1) / 2;
      const my = (y0 + y1) / 2;
      const fang = i === 1 || i === n - 2;
      const l = len * (fang ? 1.7 : 0.6 + hash(i, down ? 1 : 2) * 0.5);
      const lean = (hash(i, down ? 3 : 4) - 0.5) * (x1 - x0) * 0.5;
      const tx = mx + lean;
      const ty = my + s * l;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.1, my + s * l * 0.7, tx, ty);
      ctx.quadraticCurveTo(x1 - (x1 - x0) * 0.05, my + s * l * 0.5, x1, y1);
      ctx.closePath();
      const g = ctx.createLinearGradient(x0, my, x1, my);
      g.addColorStop(0, '#5a6a34');
      g.addColorStop(0.45, '#e8f8c0');
      g.addColorStop(0.7, '#f8ffe4');
      g.addColorStop(1, '#8a9a5a');
      ctx.fillStyle = g;
      ctx.fill();
      const rg = ctx.createLinearGradient(mx, my, mx, ty);
      rg.addColorStop(0, rgba('#2a1a08', 0.55));
      rg.addColorStop(0.4, rgba('#2a1a08', 0));
      ctx.fillStyle = rg;
      ctx.fill();
      // (lit by the eye: bright beside it, falling into the dark towards the crack's ends)
      const dark = 1 - 1 / (1 + ((mx - EYE.x) / 105) ** 2);
      ctx.fillStyle = rgba('#14060e', 0.78 * dark);
      ctx.fill();
      ctx.strokeStyle = rgba('#140810', 0.7);
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
  };
  row(lipAt, true, 11, 9);
  row(rimAt, false, 11, 6);
}

function world(ctx: Ctx): void {
  dusk(ctx);
  traced(ctx);
  L.surround(ctx, 0.6);
  // the crack's glow: a band of light out from under the lid, and its spill on the leaves (on the chest and the park
  // round the crack, not in it: inside, the eye lights the flesh itself, traced)
  ctx.save();
  clipOutsideGap(ctx);
  glowAt(ctx, EYE.x, EYE.y, 170, '#9aff40', 0.3, 0.45);
  glowAt(ctx, EYE.x, EYE.y + 110, 200, '#7adf30', 0.14, 0.3);
  ctx.restore();
  mouth(ctx);
  // the lid's lip lit from the crack: a thin lime edge along its underside, parting it from the dark inside
  ctx.save();
  ctx.lineCap = 'round';
  const lg = ctx.createLinearGradient(GAP[0][0], 0, GAP[1][0], 0);
  lg.addColorStop(0, rgba('#c8ff70', 0.15));
  lg.addColorStop(0.5, rgba('#d8ff90', 0.6));
  lg.addColorStop(1, rgba('#c8ff70', 0.15));
  ctx.strokeStyle = lg;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(GAP[0][0] + 6, GAP[0][1] - 0.8);
  ctx.lineTo(GAP[1][0] - 6, GAP[1][1] - 0.8);
  ctx.stroke();
  ctx.restore();
}

/** The leaves in the air at the still's moment (a still-only sprite: live, the ambient's leaves fall instead). */
const FALLING_BOX = { x: 120, y: 0, w: 400, h: 215 };

/** Leaves in the air: where, how big, their turn, their colour. */
const FALLING: [number, number, number, number, string][] = [
  [452, 62, 6, 0.6, '#d88a2a'],
  [168, 196, 5, 2.2, '#c8501e'],
  [500, 150, 7, -0.9, '#e0a83a'],
];

/** A falling leaf: a pointed oval, lit on the side towards the eye, its midrib dark. */
function fallingLeaf(ctx: Ctx, x: number, y: number, sz: number, a: number, col: string, flip = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  if (flip !== 1) ctx.scale(1, flip);
  ctx.beginPath();
  ctx.moveTo(-sz, 0);
  ctx.quadraticCurveTo(0, -sz * 0.55, sz, 0);
  ctx.quadraticCurveTo(0, sz * 0.55, -sz, 0);
  ctx.closePath();
  const g = ctx.createLinearGradient(-sz, -sz, sz, sz);
  g.addColorStop(0, col);
  g.addColorStop(1, '#3a1a10');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = rgba('#2a1008', 0.7);
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(-sz, 0);
  ctx.lineTo(sz * 1.2, 0);
  ctx.stroke();
  ctx.restore();
}

// ——— live: leaves falling through the light (the ambient) ———

/** The blink's shut (0 open … 1 shut) and the second look's widening at the beat's progress u (-1: at rest). */
const shutAt = (u: number): number => (u < 0.04 ? 0 : u < 0.14 ? smooth(0.04, 0.14, u) : u < 0.3 ? 1 : 1 - smooth(0.3, 0.4, u));
const wideAt = (u: number): number => (u < 0.36 ? 0 : bump((u - 0.36) / 0.64, 0.22));

/** The mimic alive between its blinks (the ambient's, a function of the loop's phase p): the eye glancing about, a slow
 *  look to one side and over to the other with a dwell at each, dropping back to us for the second look; and its breath,
 *  two a loop, the eye's lids parting a little wider as it breathes in (never narrower than the still's), the crack's
 *  light swelling with it and the mist puffing out as it breathes out. */
const sgnPow = (v: number, e: number): number => Math.sign(v) * Math.abs(v) ** e;
const lookAt = (p: number, wide: number): [number, number] => [
  20 * sgnPow(Math.sin(TAU * (p - 0.44)), 0.55) * (1 - wide),
  1.6 * Math.sin(TAU * 2 * p + 0.6) * (1 - wide),
];
/** The breath at p: 0 out … 1 in. */
const breathAt = (p: number): number => 0.5 - 0.5 * Math.cos(TAU * 2 * p);
/** The eye's opening for a breath (1 the still's: the lids only ever part wider). */
const breathOpen = (b: number): number => 1 + 0.14 * b;
/** This frame's look and breath, set by the ambient (drawn first each frame) for the beat's own eye. */
const now = { look: [0, 0] as [number, number], open: 1 };

/** The falling leaves' colours: the path's autumn reds and golds, a little dusk-dimmed (they aren't graded as the still is). */
const LEAF_FALL = ['#b8742a', '#a8461c', '#c08c34', '#8c3418', '#b05a22'];

/** The ambient: the mist out of the crack (mist), and leaves coming down through the dusk all loop, a function of its
 *  phase p: each leaf crosses the card top to bottom a whole number of times a loop (it comes round off the card, above
 *  and below it), drifting with the breeze, swaying and
 *  tumbling in whole cycles; lit lime as it passes the mouth's light, dimmed while the eye is shut, flaring with the
 *  second look. */
function leavesAmbient(k: CardLive): RareAmbient {
  const n = k.calm ? 4 : 11;
  const ls = Array.from({ length: n }, (_, i) => ({
    x0: 20 + hash(i, 91) * 470,
    f0: (i + hash(i, 92) * 0.6) / n,
    c: hash(i, 99) < 0.3 ? 2 : 1,
    sz: 4.5 + hash(i, 93) * 4,
    sway: 1 + Math.floor(hash(i, 94) * 2),
    amp: 10 + hash(i, 95) * 16,
    ph: hash(i, 96) * TAU,
    spin: 3 + Math.floor(hash(i, 97) * 3),
    turn: (hash(i, 98) - 0.5) * 3,
    col: LEAF_FALL[i % LEAF_FALL.length],
  }));
  return {
    draw(ctx, p, u) {
      const shut = u < 0 ? 0 : shutAt(u);
      const wide = u < 0 ? 0 : wideAt(u);
      const b = breathAt(p);
      now.look = lookAt(p, wide);
      now.open = breathOpen(b);
      // the crack's light breathing (outside the crack, as the still's glow), and the eye alive in it: glancing about,
      // its lids parting as it breathes in (the beat draws its own eye while it blinks and looks again)
      ctx.save();
      clipOutsideGap(ctx);
      glowFast(ctx, EYE.x, EYE.y + 6, 150, '#9aff40', (0.04 + 0.14 * b) * (1 - shut * 0.8));
      ctx.restore();
      if (shut <= 0.01 && wide <= 0.01) mouth(ctx, now.open, 0, 0, true, now.look);
      mist(ctx, k.calm ? WISPS_CALM : WISPS, p, shut, wide, 1 - b);
      for (const l of ls) {
        // (from just above the card to just below it: where it comes round, it's off the card)
        const f = (l.f0 + l.c * p) % 1;
        const y = -18 + f * (H + 36);
        const x = l.x0 + f * 70 + Math.sin(TAU * l.sway * p + l.ph) * l.amp;
        const a = l.turn + Math.sin(TAU * l.spin * p + l.ph) * 0.9;
        // (tumbling: its face turns to edge-on and over, never quite flat to nothing)
        const c = Math.cos(TAU * l.spin * p + l.ph * 1.7);
        const flip = Math.sign(c || 1) * Math.max(0.22, Math.abs(c));
        fallingLeaf(ctx, x, y, l.sz, a, l.col, flip);
        // the mouth's light on it, near the eye
        const dx = x - EYE.x;
        const dy = y - EYE.y;
        const lit = Math.exp(-(dx * dx + dy * dy) / (2 * 140 * 140)) * (1 - shut * 0.85) * (1 + wide * 1.2);
        if (lit > 0.02) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(1, lit * 0.55);
          ctx.translate(x, y);
          ctx.rotate(a);
          ctx.scale(1, flip);
          ctx.fillStyle = '#6ac828';
          ctx.beginPath();
          ctx.moveTo(-l.sz, 0);
          ctx.quadraticCurveTo(0, -l.sz * 0.55, l.sz, 0);
          ctx.quadraticCurveTo(0, l.sz * 0.55, -l.sz, 0);
          ctx.fill();
          ctx.restore();
        }
      }
    },
  };
}

/** The mist out of the crack: wisps of the mimic's breath, lit green by the eye, curling up out from under the lid's lip
 *  and drifting up and away over the lid, a function of the loop's phase p (each rises a whole number of times a loop,
 *  born and gone at nothing, so the loop point is seamless); it swells with the second look and thins while the eye is
 *  shut. Never in the crack itself (it's drawn outside it: the eye is redrawn there in the beat). */
interface Wisp {
  x0: number;
  f0: number;
  c: number;
  rise: number;
  drift: number;
  curl: number;
  ph: number;
  a: number;
}
const wisps = (n: number): Wisp[] =>
  Array.from({ length: n }, (_, i) => ({
    x0: EYE.x - 125 + ((i + hash(i, 81) * 0.7) / n) * 250,
    f0: hash(i, 82),
    c: hash(i, 83) < 0.45 ? 2 : 1,
    rise: 55 + hash(i, 84) * 45,
    drift: (hash(i, 85) - 0.35) * 40,
    curl: 10 + hash(i, 86) * 10,
    ph: hash(i, 87) * TAU,
    a: 0.6 + hash(i, 88) * 0.4,
  }));
const WISPS = wisps(8);
const WISPS_CALM = wisps(4);

/** The lip's underside edge on screen at x (where the mist comes out). */
function lipY(x: number): number {
  const [ax, ay] = GAP[0];
  const [bx, by] = GAP[1];
  return ay + ((by - ay) * (x - ax)) / (bx - ax);
}

function mist(ctx: Ctx, ws: Wisp[], p: number, shut: number, wide: number, out = 0.5): void {
  // (out: the breath going out, 0…1, puffing the mist; the still's is half)
  const k = (1 - 0.6 * shut) * (1 + 1.4 * wide) * (0.7 + 0.6 * out);
  ctx.save();
  clipOutsideGap(ctx);
  // a low haze of it pooling along the lip, breathing (whole cycles a loop)
  for (let i = 0; i < 5; i++) {
    const x = EYE.x - 120 + i * 60 + Math.sin(TAU * p + i * 1.3) * 10;
    const br = 0.75 + 0.25 * Math.sin(TAU * (p + i * 0.21));
    glowFast(ctx, x, lipY(x) - 5, 34, '#a8f060', 0.07 * br * k * (0.5 + 0.5 / (1 + ((x - EYE.x) / 120) ** 2)));
  }
  for (const w of ws) {
    const f = (w.f0 + w.c * p) % 1;
    // (in at nothing, out at nothing: a soft rise and a long fade as it thins)
    const life = Math.sin(Math.PI * f) ** 1.3 * (1 - f * 0.4);
    if (life < 0.01) continue;
    // (lit by the eye: brighter near it)
    const lit = 0.45 + 0.55 / (1 + ((w.x0 - EYE.x) / 120) ** 2);
    const a = 0.26 * w.a * life * lit * k;
    // a wisp: a thin ribbon of soft puffs from where it's got to back down towards the lip, curling as it goes (the
    // curl travels up it), thinning and spreading as it rises
    const top = w.rise * f * (1 + wide * 0.25);
    const len = Math.min(top, 16 + 26 * f);
    for (let j = 0; j < 6; j++) {
      const s = j / 5;
      const h = top - len * s;
      const q = h / w.rise;
      const x = w.x0 + w.drift * q + Math.sin(w.ph + h * 0.09 - TAU * w.c * p) * w.curl * (0.25 + q);
      glowFast(ctx, x, lipY(w.x0) + 2 - h, 6 + 16 * q, '#a8f060', a * (1 - s * 0.6) * (0.5 + 0.5 * (1 - q)));
    }
  }
  ctx.restore();
}

/** The one light: the eye and the crack's glow, lime green; the dusk a deep violet, the shade a cool violet. */
const L = keyLight({ x: EYE.x, y: EYE.y, col: '#a8ff48', reach: 270, dark: '#0a0618', fill: '#3a2e6a', hot: '#f4ffd8', rimCol: '#d8ffa0' });

export const SECONDLOOK_CARD: CardSceneSpec = {
  id: 'secondlook',
  frame: 'window',
  motion: 'idle',
  focus: { x: EYE.x, y: EYE.y + 20, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    // a few leaves still coming down through the light, and the mist out of the crack as it is at the loop's start
    // (the still's; live the leaves fall and the mist rises: leavesAmbient)
    {
      id: 'falling',
      motion: 'sprite',
      stillOnly: true,
      box: FALLING_BOX,
      draw(ctx) {
        mist(ctx, WISPS, 0, 0, 0);
        FALLING.forEach(([x, y, sz, a, c]) => fallingLeaf(ctx, x, y, sz, a, c));
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.15 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.3),
};

registerCardScene(
  SECONDLOOK_CARD,
  rareLive({
    loop: 5.5,
    at: 1.6,
    dur: 1.6,
    setup() {
      return {
        beat() {},
        draw(ctx, u) {
          // the blink: the lid comes down (u 0.04…0.14), stays shut, lifts (u 0.3…0.4), the light dying while it's shut;
          // then the second look: the eye opens wider, its slit narrowing, and the light flares out over the leaves
          const shut = shutAt(u);
          const wide = wideAt(u);
          if (shut > 0.01) {
            ctx.save();
            ctx.globalAlpha = 0.5 * shut;
            const dg = ctx.createRadialGradient(EYE.x, EYE.y, 10, EYE.x, EYE.y, 150);
            dg.addColorStop(0, '#060a04');
            dg.addColorStop(1, rgba('#060a04', 0));
            ctx.fillStyle = dg;
            ctx.fillRect(EYE.x - 150, EYE.y - 150, 300, 300);
            ctx.restore();
          }
          if (shut > 0.01 || wide > 0.01) {
            // (the eye over the still's, then the fangs and the glow back over it, as in the still)
            mouth(ctx, (1 + wide * 0.45) * now.open, shut, wide, true, now.look);
          }
          if (wide > 0.01) {
            glowFast(ctx, EYE.x, EYE.y, 130, '#b8ff50', 0.4 * wide);
            glowFast(ctx, EYE.x - 70, EYE.y, 45, '#e8ffb0', 0.22 * wide);
            glowFast(ctx, EYE.x + 70, EYE.y, 45, '#e8ffb0', 0.22 * wide);
            glowFast(ctx, EYE.x, EYE.y + 130, 190, '#8aef40', 0.28 * wide);
          }
        },
      };
    },
    ambient: leavesAmbient,
  }),
);
