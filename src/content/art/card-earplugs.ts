// Earplugs' card (Common: a still; Common batch 30, the gate's EP3, the owl). The card hits a little harder and halves
// what the events do to you, so the picture is the one who can't be bothered: up in a church belfry at night a barn owl
// sleeps on a beam with two orange foam earplugs in, while the great bronze bell beside it is mid-swing, its sound
// rings rolling off it at the owl, who sleeps on, content. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the moon, but only as a pale shaft through the
// louvres high on the left (no moon disc). The shaft crosses the bell (a hard cool highlight down its bronze, the
// moon's window glint) and lands on the owl (its white face the brightest read, its buff back lit on the near side, a
// hard terminator down its far side) and the beam under it (a pool, the owl's shadow). The warm contrast is the two
// orange earplugs and the bell's bronze; the rest of the belfry is a cool navy dark, its timbers and stone textured.
//
// Far to near: the belfry's stone walls (pixel by pixel: ashlar, mortar, the shaft's spill) and the louvred opening;
// the bell frame's timbers; the shaft itself (crisp blades of light between the louvres' slats, dust in it); then
// traced pixel by pixel with march.ts, every edge inked: the bell (a bronze shell mid-swing, its rings, its lip, the
// clapper inside, its headstock), the beam (oak, its grain, cracks and a bolt), the owl (body, head with its flat
// heart-shaped face, folded wings, feathers in tiers by part, a hooked beak, talons over the beam's edge) and the
// earplugs (squashed foam, fine pores, a hot sheen); then its shut eyes (content curves) and the bell's sound rings.
//
// Scale: the owl about 65% of the clear band's height, right of middle (x 260–370), inside the shop's 1.3:1 crop; the
// bell up to its left, behind.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const TAU = Math.PI * 2;
/** A smooth union of two distances (k the blend's width). */
const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
  return b + (a - b) * h - k * h * (1 - h);
};

const W = 560;
const H = 300;
const INK = '#0a0c16';

// ——— the camera (world units: z up, y away from us; the beam's top at z 0) ———

const CAM = camera({ cx: 280, cy: 250, k: 900, pitch: 0.03, dist: 12 });

// ——— the moon's shaft (screen space: where its light falls) ———

/** The shaft's start (the louvres, top left), its direction down to the right, its half-width at the start and its
 *  spread. */
const SH: [number, number] = [36, 26];
const SD: [number, number] = (() => {
  const l = Math.hypot(0.86, 0.5);
  return [0.86 / l, 0.5 / l];
})();
const SH_W = 34;
const SH_SPREAD = 0.2;
/** How much of the shaft lands at a screen point: 0 outside, 1 inside, a crisp edge. */
function shaft(x: number, y: number): number {
  const dx = x - SH[0];
  const dy = y - SH[1];
  const along = dx * SD[0] + dy * SD[1];
  if (along < 0) return 0;
  const perp = -dx * SD[1] + dy * SD[0];
  const hw = SH_W + SH_SPREAD * along;
  return smooth(hw + 3, hw - 5, Math.abs(perp));
}
/** The moon's direction (towards it) for the solids: from the upper left, a little in front. */
const MOON = norm([-0.82, -0.42, 0.42]);
const MOON_C = hex('#d8e6ff');

// ——— the owl ———

/** Where the owl sits on the beam (its x), its body and head. */
const OX = 0.42;
const BODY: V3 = [OX, 0, 0.8];
const BODY_R: V3 = [0.6, 0.48, 0.8];
const HEAD: V3 = [OX, -0.04, 1.76];
const HEAD_R: V3 = [0.62, 0.5, 0.52];
/** The folded wings either side of the body. */
const WING_C: V3[] = [
  [OX - 0.44, -0.02, 0.88],
  [OX + 0.44, -0.02, 0.88],
];
const WING_R: V3 = [0.28, 0.46, 0.8];
/** The facial disc's plane (its y): the head is cut flat here, the heart-shaped face. */
const FACE_Y = -0.36;

function ell(p: V3, c: V3, r: V3): number {
  const x = (p[0] - c[0]) / r[0];
  const y = (p[1] - c[1]) / r[1];
  const z = (p[2] - c[2]) / r[2];
  return (Math.sqrt(x * x + y * y + z * z) - 1) * Math.min(r[0], r[1], r[2]);
}
function headD(p: V3): number {
  let h = ell(p, HEAD, HEAD_R);
  // the heart's dip at the top of the face, the head a little wider at the brow
  h += 0.06 * smooth(0.25, 0, len2(p[0] - OX, p[2] - HEAD[2] - 0.42)) * smooth(-0.1, -0.5, p[1]);
  return h;
}
/** The owl's body, head and wings (without its face's cut, beak, talons or plugs). */
function owlShell(p: V3): number {
  const b = ell(p, BODY, BODY_R);
  const h = headD(p);
  let m = smin(b, h, 0.18);
  for (const c of WING_C) m = smin(m, ell(p, c, WING_R), 0.05);
  return m;
}
/** The face: the head's front cut flat (the heart-shaped disc), returned with which side won. */
function owlD(p: V3): number {
  const shell = owlShell(p);
  // cut the face flat only round the head
  if (p[2] > 1.3) return Math.max(shell, FACE_Y - p[1]);
  return shell;
}
function beakD(p: V3): number {
  // a hooked cone down from the middle of the face
  const q: V3 = [p[0] - OX, p[1] - FACE_Y, p[2] - 1.66];
  const t = Math.max(0, Math.min(1, (-q[2] + 0.02) / 0.26));
  const cx = 0;
  const cy = -0.11 * Math.sin(t * Math.PI * 0.8) - 0.02;
  const r = 0.075 * (1 - t) + 0.008;
  return len2(q[0] - cx, q[1] - cy) - r + Math.max(0, q[2] - 0.02, -q[2] - 0.26) * 1.0;
}
/** The talons: three a foot curled over the beam's front edge. */
const TOES: [V3, V3][] = [];
for (const s of [-1, 1]) {
  for (const k of [-1, 0, 1]) {
    const x = OX + s * 0.2 + k * 0.075;
    TOES.push([
      [x, -0.28, 0.08],
      [x + k * 0.03, -0.47, -0.03],
    ]);
  }
}
function seg(p: V3, a: V3, b: V3): [number, number] {
  const ab: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / dot(ab, ab)));
  return [len3(p[0] - a[0] - ab[0] * t, p[1] - a[1] - ab[1] * t, p[2] - a[2] - ab[2] * t), t];
}
function toesD(p: V3): number {
  if (Math.abs(p[0] - OX) > 0.45 || p[1] > -0.15 || p[2] > 0.2) return Math.max(Math.abs(p[0] - OX) - 0.4, p[1] + 0.2, p[2] - 0.15, 0.04);
  let m = 9;
  for (const [a, b] of TOES) {
    const [d, t] = seg(p, a, b);
    m = Math.min(m, d - (0.048 - 0.034 * t));
  }
  return m;
}
/** The earplugs: squashed foam cylinders out of either side of the head. */
const PLUGS: [V3, V3][] = [
  [
    [OX - 0.52, -0.16, 1.8],
    [OX - 0.84, -0.26, 1.84],
  ],
  [
    [OX + 0.52, -0.16, 1.8],
    [OX + 0.84, -0.26, 1.84],
  ],
];
function plugD(p: V3): number {
  let m = 9;
  for (const [a, b] of PLUGS) {
    const [d, t] = seg(p, a, b);
    // narrow where it goes into the ear, swelling to its outer end, which is cut flat with a softened edge
    const r = 0.1 + 0.06 * t;
    const ab: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const L = Math.sqrt(dot(ab, ab));
    const along = ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / L;
    const cap = Math.max(-along - 0.04, along - L);
    const side = d - r;
    m = Math.min(m, len2(Math.max(side, 0), Math.max(cap, 0)) + Math.min(Math.max(side, cap), 0) - 0.015);
  }
  return m;
}

// ——— the beam ———

const BEAM_Y0 = -0.44;
const BEAM_Y1 = 0.44;
const BEAM_Z0 = -0.62;
function beamD(p: V3): number {
  const dy = Math.max(BEAM_Y0 - p[1], p[1] - BEAM_Y1);
  const dz = Math.max(BEAM_Z0 - p[2], p[2]);
  return len2(Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dy, dz), 0) - 0.02;
}

// ——— the bell ———

/** The bell hangs from its headstock's pivot, swung by SWING (radians, its mouth towards the owl). */
const PV: V3 = [-3.2, 8.5, 5.0];
const SWING = 0.42;
const CS = Math.cos(SWING);
const SS = Math.sin(SWING);
/** Its crown's depth below the pivot, its height, its radii at the crown and mouth. */
const CROWN = 0.42;
const HB = 2.3;
const R_TOP = 0.56;
const R_MOUTH = 1.28;
/** A point in the bell's own frame: [radial x, radial y, h down from the crown]. */
function bellFrame(p: V3): [number, number, number] {
  const qx = p[0] - PV[0];
  const qy = p[1] - PV[1];
  const qz = p[2] - PV[2];
  // rotate about y by −SWING (the bell's mouth swung right, towards the owl)
  const lx = qx * CS + qz * SS;
  const lz = -qx * SS + qz * CS;
  return [lx, qy, -lz - CROWN];
}
const bellR = (h: number): number => {
  const t = Math.max(0, Math.min(1, h / HB));
  return R_TOP + (R_MOUTH - R_TOP) * t ** 1.9 + 0.1 * smooth(0.86, 1, t);
};
function bellD(p: V3): number {
  const [lx, ly, h] = bellFrame(p);
  const r = len2(lx, ly);
  if (r > R_MOUTH + 0.4 || h < -1 || h > HB + 0.4) return Math.max(r - R_MOUTH - 0.3, -h - 0.9, h - HB - 0.3, 0.05);
  let solid: number;
  if (h < 0) solid = len2(r, h * 1.15) - R_TOP;
  else solid = Math.max((r - bellR(h)) * 0.86, h - HB);
  // hollow below the shoulder, the wall thicker at its sound bow
  const wall = 0.07 + 0.06 * smooth(0.7, 1, h / HB);
  const inner = Math.max((r - bellR(h) + wall) * 0.86, h - HB - 0.02, 0.25 - h);
  const shell = Math.max(solid, -inner);
  // the lip: a rounded ring at the mouth
  const lip = len2(r - bellR(HB) + 0.03, h - HB + 0.04) - 0.075;
  // the headstock: an oak block across its top
  const hs = Math.max(Math.abs(lx) - 0.9, Math.abs(ly) - 0.24, Math.abs(h + 0.62) - 0.2);
  return Math.min(shell, lip, hs);
}
function clapperD(p: V3): number {
  const [lx, ly, h] = bellFrame(p);
  // lagging behind the swing, near the lip
  return Math.min(len3(lx + 0.38, ly, h - HB + 0.32) - 0.2, Math.max(len2(lx + 0.19 * Math.min(1, Math.max(0, h) / HB), ly) - 0.05, -h + 0.2, h - HB + 0.3));
}

// ——— the scene ———

let want = 0;
const W_OWL = 1;
const W_BELL = 2;
function sdf(p: V3): number {
  let m = beamD(p);
  if (want & W_OWL) m = Math.min(m, owlD(p), beakD(p), toesD(p), plugD(p));
  if (want & W_BELL) m = Math.min(m, bellD(p), clapperD(p));
  return m;
}

type Box4 = [number, number, number, number];
function boxOf(pts: V3[], pad: number): Box4 {
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (const q of pts) {
    const [x, y] = CAM.proj(q);
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
}
const corners = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): V3[] => [
  [x0, y0, z0],
  [x1, y0, z0],
  [x0, y1, z0],
  [x1, y1, z0],
  [x0, y0, z1],
  [x1, y0, z1],
  [x0, y1, z1],
  [x1, y1, z1],
];
const inBox = (b: Box4, x: number, y: number): boolean => x > b[0] && x < b[2] && y > b[1] && y < b[3];
const OWL_BOX = boxOf(corners(OX - 1, OX + 1, -0.7, 0.6, -0.2, 2.4), 4);
/** The bell's middle on the card (its warm bounce on the stone). */
const [BELL_SX, BELL_SY] = CAM.proj(addV(PV, [SS, 0, -CS], CROWN + HB * 0.6));
const BELL_BOX = boxOf(corners(PV[0] - 2.6, PV[0] + 2.6, PV[1] - 1.6, PV[1] + 1.6, PV[2] - 3.6, PV[2] + 0.4), 4);

/** Part ids: 1 the owl, 2 its face, 3 the beak, 4 the talons, 5 the plugs, 6 the beam, 7 the bell, 8 the clapper, 9 the
 *  headstock. */
const ID_OWL = 1;
const ID_FACE = 2;
const ID_BEAK = 3;
const ID_TOES = 4;
const ID_PLUG = 5;
const ID_BEAM = 6;
const ID_BELL = 7;
const ID_CLAP = 8;
const ID_HS = 9;

function partOf(p: V3): number {
  // the nearest part, unrolled (no per-pixel array)
  let id = 0;
  let m = 9;
  let d: number;
  d = beamD(p);
  if (d < m) {
    m = d;
    id = ID_BEAM;
  }
  d = owlD(p);
  if (d < m) {
    m = d;
    id = ID_OWL;
  }
  d = beakD(p);
  if (d < m) {
    m = d;
    id = ID_BEAK;
  }
  d = toesD(p);
  if (d < m) {
    m = d;
    id = ID_TOES;
  }
  d = plugD(p);
  if (d < m) {
    m = d;
    id = ID_PLUG;
  }
  d = bellD(p);
  if (d < m) {
    m = d;
    id = ID_BELL;
  }
  d = clapperD(p);
  if (d < m) {
    m = d;
    id = ID_CLAP;
  }
  if (id === ID_OWL && p[2] > 1.3 && p[1] < FACE_Y + 0.004) return ID_FACE;
  if (id === ID_BELL) {
    const [lx, ly, h] = bellFrame(p);
    if (Math.abs(h + 0.62) < 0.21 && Math.abs(lx) < 0.92 && Math.abs(ly) < 0.26) return ID_HS;
  }
  return id;
}

// ——— shading ———

/** The bell's two dark creases, each between a pair of its raised rings. */
const CREASE_HI = 0.47;
const CREASE_LO = HB - 0.52;

/** A raised ring round the bell at height `c` (in its frame), `w` wide: 1 on it, falling to 0. */
const ringAt = (h: number, c: number, w: number): number => smooth(w, w * 0.4, Math.abs(h - c));
/** A specular band down the bell at azimuth `c0`, `w` wide. */
const bandAt = (az: number, c0: number, w: number): number => smooth(w, w * 0.45, Math.abs(az - c0));

/** The cool dark's fill on everything out of the shaft: a navy from above and in front. */
const FILL_D = norm([0.3, -0.6, 0.75]);
/** The moon's light on a solid at a screen point through a normal: [its lambert in the shaft, the shaft there]. */
function moonOn(sx: number, sy: number, n: V3, wrap = 0.1): [number, number] {
  const s = shaft(sx, sy);
  return [s * smooth(-wrap, 1, dot(n, MOON)), s];
}

/** Feathers in tiers: a scalloped row pattern over (a, b) (a across, b down the form), rows `row` apart, feathers `wd`
 *  wide: [how far into its feather (0 its base, 1 its tip edge), whether on the tip's dark edge]. */
function scallop(a: number, b: number, row: number, wd: number): [number, number] {
  const r = Math.floor(b / row);
  const off = (r % 2) * 0.5;
  const fa = a / wd + off;
  const ca = fa - Math.floor(fa) - 0.5;
  const tip = (b / row - r) + 0.35 * (1 - (2 * ca) ** 2) - 0.35;
  const k = tip - Math.floor(tip);
  return [k, smooth(0.86, 0.95, k)];
}

/** The owl: golden buff over its head, back and wings, peppered with grey and fine dots, its feathers in tiers (small on
 *  its crown, rows of coverts on its wings, long barred flight feathers below), its chest cream with sparse dark
 *  spots; lit by the shaft on its near side, a hard terminator, the navy fill beyond. */
function shadeOwl(p: V3, n: V3, d: V3, sx: number, sy: number): RGB {
  const x = p[0] - OX;
  const z = p[2];
  const side = Math.abs(x);
  const wd = Math.min(ell(p, WING_C[0], WING_R), ell(p, WING_C[1], WING_R));
  const wing = wd < ell(p, BODY, BODY_R) + 0.012 && z < 1.5;
  const chest = !wing && n[1] < -0.3 && z < 1.42 && side < 0.36;
  let alb: RGB;
  if (chest) {
    // the chest: cream, soft scallops, sparse small dark arrowhead spots, each in its own place
    const [k, e] = scallop(x * 3, -z * 3, 0.24, 0.18);
    alb = lerp3(hx('#e4d2b4'), hx('#f4e8d2'), k);
    alb = mul3(alb, 1 - 0.12 * e);
    const gx = Math.floor(x * 7 + 10);
    const gz = Math.floor(z * 7);
    if (hash(gx + 7, gz) > 0.55) {
      const cx = gx + 0.25 + 0.5 * hash(gx, gz + 3);
      const cz = gz + 0.25 + 0.5 * hash(gz, gx + 5);
      const dx = x * 7 + 10 - cx;
      const dz = z * 7 - cz;
      if (len2(dx * (1 + 0.8 * Math.max(0, dz) * 4), dz * 0.75) < 0.1) alb = hx('#3a2418');
    }
  } else if (wing) {
    const sd = x < 0 ? -1 : 1;
    if (z < 0.6) {
      // the long flight feathers below: each its own strip, dark-edged, barred, a grey tip
      const fa = (x * sd + 0.04 * z) / 0.085;
      const ca = Math.abs(fa - Math.floor(fa) - 0.5);
      alb = lerp3(hx('#b07a38'), hx('#e2b066'), 1 - 2 * ca);
      if (Math.abs(((z * 5 + 0.5 * hash(Math.floor(fa), 2)) % 1) - 0.5) < 0.05) alb = mul3(alb, 0.7);
      alb = lerp3(alb, hx('#aeb0b8'), 0.6 * smooth(0.3, 0.12, z));
      if (ca > 0.42) alb = hx('#3a2614');
    } else {
      // the coverts in rows: each feather a rounded tip, a crisp dark edge, grey with a white dot near its tip
      const [k, e] = scallop(x * sd * 3 + 7, -z * 3, 0.42, 0.34);
      alb = lerp3(hx('#c08a44'), hx('#ecc07a'), k);
      alb = lerp3(alb, hx('#a8aab4'), 0.55 * smooth(0.5, 0.78, k) * smooth(0.45, 0.6, fbm(x * 5, z * 5, 2)));
      if (k > 0.66 && k < 0.74 && hash(Math.floor((x * sd * 3 + 7) / 0.34), Math.floor(-z * 3 / 0.42)) > 0.4) alb = hx('#fff6e6');
      alb = lerp3(alb, hx('#4a3018'), 0.75 * e);
    }
  } else {
    // the crown, nape and back: small scallops with crisp edges, grey peppering
    const [k, e] = scallop(x * 3, -z * 3 + 0.4 * Math.cos(x * 4), 0.17, 0.15);
    alb = lerp3(hx('#c48c48'), hx('#eab872'), k);
    alb = lerp3(alb, hx('#a4a6ae'), 0.5 * smooth(0.55, 0.72, fbm(x * 7 + 3, z * 7, 2)));
    alb = lerp3(alb, hx('#5a3a1c'), 0.6 * e);
  }
  // fine white and black dots over the buff (the barn owl's pepper)
  if (!chest) {
    const gx = Math.floor((x + 3) * 16);
    const gz = Math.floor(z * 16);
    const h = hash(gx, gz + 31);
    if (h > 0.86 && len2((x + 3) * 16 - gx - 0.5, z * 16 - gz - 0.5) < 0.22) alb = h > 0.93 ? hx('#fff8ea') : hx('#2a2018');
  }
  // the belly's roundness: darker low down and towards its shaded side, so the chest turns
  alb = mul3(alb, 1 - 0.28 * smooth(0.9, 0.15, z) * smooth(-0.2, 0.45, x) - 0.12 * smooth(0.7, 0.1, z));
  return litForm(alb, n, d, sx, sy, 1);
}

/** A form lit by the shaft (the moon's cool white on its near side, a firm terminator) and the navy fill elsewhere, a
 *  cool rim on its edges turned up to the louvres. */
function litForm(alb: RGB, n: V3, d: V3, sx: number, sy: number, a: number): RGB {
  const [m, s] = moonOn(sx, sy, n, 0.0);
  // a hard terminator: the lit side full, the turn short, the shade side in the navy fill
  const key = smooth(0.06, 0.2, m) * (0.5 + 0.7 * m);
  const f = smooth(-0.4, 1, dot(n, FILL_D));
  let c: RGB = [alb[0] * (0.1 + 0.1 * f), alb[1] * (0.12 + 0.12 * f), alb[2] * (0.2 + 0.18 * f)];
  c = add3(c, [alb[0] * (MOON_C[0] / 255), alb[1] * (MOON_C[1] / 255), alb[2] * (MOON_C[2] / 255)], 1.3 * a * key);
  const nv = Math.max(0, -dot(n, d));
  // the moon's rim on the edges turned to it, crisp and bright
  const edge = (1 - nv) ** 2;
  c = add3(c, hx('#e8f0ff'), 1.1 * a * smooth(0.35, 0.6, edge) * smooth(0.05, 0.4, dot(n, MOON)) * s);
  // the belfry's faint cool on the far edges
  c = add3(c, hx('#5a78b8'), 0.3 * (1 - nv) ** 2.5 * smooth(-0.1, 0.6, -n[0]));
  return c;
}

/** The face: a white heart-shaped disc, fine feathers rayed out from round the eyes, its rim a ruff of buff with a dark
 *  edge. */
function shadeFace(p: V3, n: V3, d: V3, sx: number, sy: number): RGB {
  const x = p[0] - OX;
  const z = p[2] - 1.74;
  const r = len2(x, z);
  const a = Math.atan2(z, x);
  let alb: RGB = lerp3(hx('#efe6da'), hx('#fffaf2'), smooth(0.45, 0.1, r));
  // rays round each eye
  for (const s of [-1, 1]) {
    const er = len2(x - s * 0.2, z - 0.04);
    const ea = Math.atan2(z - 0.04, x - s * 0.2);
    if (er < 0.24 && Math.abs(((ea * 9) / TAU + 10) % 1 - 0.5) < 0.12) alb = mul3(alb, 0.93);
  }
  // the ruff: the disc's rim, buff, with a darker band just inside
  const rimK = smooth(0.38, 0.46, r + 0.06 * Math.cos(a * 2));
  alb = lerp3(alb, hx('#c88a48'), rimK);
  alb = lerp3(alb, hx('#e8d8c8'), smooth(0.3, 0.38, r + 0.06 * Math.cos(a * 2)) * (1 - rimK) * 0.6);
  // the dish of the face: shadowed towards its rim away from the moon, brightest round the eyes on the near side
  alb = mul3(alb, 1 - 0.22 * smooth(0.05, 0.42, len2(x + 0.12, z * 1.2)));
  // a faint pink-buff blush down the middle of the face, by the beak
  alb = lerp3(alb, hx('#e8c8b0'), 0.4 * smooth(0.1, 0, Math.abs(x)) * smooth(0.1, -0.2, z));
  return litForm(alb, n, d, sx, sy, 1.1);
}

function shadeBeak(n: V3, d: V3, sx: number, sy: number): RGB {
  const c = litForm(hx('#e8cfb8'), n, d, sx, sy, 1);
  const r = reflect(d, n);
  return add3(c, hx('#ffffff'), 0.8 * smooth(0.85, 0.95, dot(r, MOON)));
}

function shadeToes(p: V3, n: V3, d: V3, sx: number, sy: number): RGB {
  let best = 1;
  for (const [a, b] of TOES) {
    const [dd, t] = seg(p, a, b);
    if (dd < 0.08) best = Math.min(best, 1 - t);
  }
  const claw = best < 0.3;
  return litForm(claw ? hx('#2a2420') : hx('#a89490'), n, d, sx, sy, 1);
}

/** The earplugs: orange foam, squashed; fine pores, a warm glow of their own colour so they read in the dark, a hot
 *  sheen where the shaft catches them. */
function shadePlug(p: V3, n: V3, d: V3, sx: number, sy: number): RGB {
  const pore = fbm(p[0] * 70, p[2] * 70 + p[1] * 40, 1);
  let alb: RGB = lerp3(hx('#ff6a0a'), hx('#ff9a30'), fbm(p[0] * 8, p[2] * 8, 2));
  if (pore > 0.66) alb = mul3(alb, 0.7);
  if (pore < 0.3) alb = lerp3(alb, hx('#ffc070'), 0.4);
  // the flat outer end: paler, its pores open
  const endFace = Math.abs(n[0]) > 0.8;
  if (endFace) alb = lerp3(alb, hx('#ffb050'), 0.35);
  const [m] = moonOn(sx, sy, n, 0.3);
  // its own colour carries in the dark (foam glows orange against the navy), darker underneath
  let c: RGB = mul3(alb, (0.68 + 0.35 * smooth(-0.3, 1, dot(n, FILL_D))) * (1 - 0.35 * smooth(0, -0.8, n[2])));
  c = add3(c, alb, 0.75 * m);
  const r = reflect(d, n);
  // a soft sheen band along its top and a hot point where the moon catches it
  c = add3(c, hx('#ffd8a0'), 0.45 * smooth(0.45, 0.85, n[2]));
  c = add3(c, hx('#fff6e8'), 1.2 * smooth(0.8, 0.93, dot(r, MOON)) * (0.3 + 0.7 * smooth(0, 0.3, m)));
  return c;
}

/** The beam: old oak, its grain along it, cracks, a bolt; the shaft's pool on its top and face round the owl, the owl's
 *  shadow thrown down to the right of it. */
function shadeBeam(p: V3, n: V3, d: V3, sx: number, sy: number): RGB {
  const x = p[0];
  const top = n[2] > 0.7;
  const v = top ? p[1] : p[2];
  const g = fbm(x * 0.9, v * 9, 3);
  let alb: RGB = lerp3(hx('#3e2818'), hx('#9a6c44'), g);
  // the grain: long dark lines along it that bend round knots, paler streaks between
  const knot = Math.exp(-len2((x - 2.1) * 1.4, (v + 0.32) * 5)) + Math.exp(-len2((x + 3.3) * 1.4, (v + 0.2) * 5));
  const gl = Math.abs(((v * 13 + 0.6 * fbm(x * 0.6, 3, 2) + 1.4 * knot) % 1) - 0.5);
  if (gl < 0.06) alb = mul3(alb, 0.55);
  else if (gl > 0.44) alb = lerp3(alb, hx('#b88a5a'), 0.35);
  if (knot > 0.5) alb = lerp3(alb, hx('#2a1a10'), smooth(0.5, 0.8, knot));
  if (!top && Math.abs(p[2] + 0.3 + 0.05 * Math.sin(x * 1.3)) < 0.012 && fbm(x * 0.8, 7, 2) > 0.45) alb = hx('#140c08');
  // a square-headed bolt through its face
  for (const bx of [-1.8, 3.4]) {
    const q = Math.max(Math.abs(x - bx), Math.abs(p[2] + 0.31));
    if (!top && q < 0.09) alb = q > 0.07 ? hx('#141418') : lerp3(hx('#3a3a44'), hx('#6a6a78'), smooth(0.07, -0.07, x - bx + p[2] + 0.31));
  }
  let c = litForm(alb, n, d, sx, sy, 0.9);
  // the belfry's dim cool fill on its face, so its far end isn't lost in the dark
  if (!top) c = add3(c, [alb[0] * 0.22, alb[1] * 0.24, alb[2] * 0.34]);
  // its top arris catching the shaft: a crisp cool line where the moon lands
  if (!top && p[2] > -0.05) c = add3(c, hx('#c8d8ff'), 0.9 * shaft(sx, sy) * smooth(-0.05, -0.01, p[2]));
  // the owl's shadow on its top: thrown down and right, away from the shaft
  if (top) {
    const ox = x - OX - 0.35;
    const sh = smooth(0.62, 0.42, len2(ox * 0.85, (p[1] - 0.1) * 1.6));
    c = mul3(c, 1 - 0.7 * sh);
    // the talons' contact
    for (const s2 of [-1, 1]) c = mul3(c, 1 - 0.6 * smooth(0.16, 0.04, len2(x - OX - s2 * 0.2, (p[1] + 0.36) * 1.5)));
  } else {
    const sh = smooth(0.7, 0.45, Math.abs(x - OX - 0.45)) * smooth(-0.62, -0.05, p[2]);
    c = mul3(c, 1 - 0.55 * sh);
  }
  return c;
}

/** The bell: old bronze, warm, its rings (raised bands at its shoulder and above its lip); the moon down its near side as
 *  a hard highlight and a window glint, the belfry's dark mirrored in its far side, verdigris in its crown's creases;
 *  inside, a dark mouth with the bronze's warm sheen. */
function shadeBell(p: V3, n: V3, d: V3, sx: number, sy: number): RGB {
  const [lx, ly, h] = bellFrame(p);
  const r = len2(lx, ly);
  const inside = h > 0.25 && r < bellR(h) - 0.05 && h < HB - 0.02;
  if (inside) {
    let c: RGB = lerp3(hx('#140c06'), hx('#3a2410'), smooth(HB * 0.5, HB, h));
    c = add3(c, hx('#c08a40'), 0.25 * smooth(HB - 0.4, HB, h));
    return c;
  }
  let alb: RGB = lerp3(hx('#7a4a1c'), hx('#b07a36'), fbm(lx * 3 + ly, h * 3, 2));
  // verdigris in its crown and in the rings' creases
  if (h < 0.5 && fbm(lx * 4, h * 6 + ly, 2) > 0.58) alb = lerp3(alb, hx('#4a8a7a'), 0.6);
  const rings = Math.max(ringAt(h, 0.38, 0.06), ringAt(h, 0.55, 0.03), ringAt(h, HB - 0.42, 0.05), ringAt(h, HB - 0.62, 0.03));
  alb = lerp3(alb, hx('#d8a050'), 0.5 * rings);
  if (Math.abs(h - CREASE_HI) < 0.012 || Math.abs(h - CREASE_LO) < 0.01) alb = mul3(alb, 0.5);
  const [m, s] = moonOn(sx, sy, n, 0.1);
  const f = smooth(-0.4, 1, dot(n, FILL_D));
  let c: RGB = mul3(alb, 0.18 + 0.16 * f);
  c = add3(c, alb, 0.8 * m);
  const rf = reflect(d, n);
  // its mirror: the belfry's dark, the stone's dim warmth low down, the shaft as a crisp cool band
  c = add3(c, hx('#2a3448'), 0.35 * smooth(0, 0.6, rf[2]));
  // hard speculars down its flank, as on a turned bronze: a broad one on its lit side, a thin one beside it, a warm
  // one on its far side
  const nlx = n[0] * CS + n[2] * SS;
  const az = Math.atan2(n[1], nlx) + Math.PI / 2;
  c = add3(c, hx('#fff6e0'), (1.5 * bandAt(az, -0.62, 0.11) + 1.0 * bandAt(az, -0.3, 0.04)) * (0.4 + 0.6 * s) * smooth(0.05, 0.3, h / HB));
  c = add3(c, hx('#ffb860'), 0.8 * bandAt(az, 0.75, 0.07));
  // its lip's underside dark
  c = mul3(c, 1 - 0.5 * smooth(HB - 0.15, HB + 0.05, h) * smooth(0, -0.6, n[2]));
  const glint = smooth(0.9, 0.96, dot(rf, MOON));
  c = add3(c, hx('#f4f8ff'), (1.4 * glint + 0.3 * smooth(0.6, 0.85, dot(rf, MOON))) * (0.25 + 0.75 * s));
  // the cool rim on its far edge
  const nv = Math.max(0, -dot(n, d));
  c = add3(c, hx('#6a8ac8'), 0.4 * (1 - nv) ** 3 * smooth(0.2, -0.4, nlx));
  // the bronze's warm edge on its far side
  c = add3(c, hx('#e8a050'), 0.7 * (1 - nv) ** 3 * smooth(-0.2, 0.5, nlx));
  return c;
}

function shadeClapper(n: V3, d: V3, sx: number, sy: number): RGB {
  return litForm(hx('#3a3438'), n, d, sx, sy, 0.6);
}
function shadeHeadstock(p: V3, n: V3, d: V3, sx: number, sy: number): RGB {
  const [lx, , h] = bellFrame(p);
  const g = fbm(lx * 1.5, h * 12, 2);
  return litForm(lerp3(hx('#3a2616'), hx('#6a4a2e'), g), n, d, sx, sy, 0.8);
}

function shade(id: number, p: V3, n: V3, d: V3, sx: number, sy: number): RGB {
  switch (id) {
    case ID_OWL:
      return shadeOwl(p, n, d, sx, sy);
    case ID_FACE:
      return shadeFace(p, n, d, sx, sy);
    case ID_BEAK:
      return shadeBeak(n, d, sx, sy);
    case ID_TOES:
      return shadeToes(p, n, d, sx, sy);
    case ID_PLUG:
      return shadePlug(p, n, d, sx, sy);
    case ID_BEAM:
      return shadeBeam(p, n, d, sx, sy);
    case ID_BELL:
      return shadeBell(p, n, d, sx, sy);
    case ID_CLAP:
      return shadeClapper(n, d, sx, sy);
    default:
      return shadeHeadstock(p, n, d, sx, sy);
  }
}

function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === ID_OWL && hi === ID_FACE) return 3.2;
  if (lo === 0) return hi === ID_BEAM ? 2.4 : 3.6;
  if (hi === ID_PLUG) return 2.6;
  return 2.2;
}

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    want = (inBox(OWL_BOX, x, y) ? W_OWL : 0) | (inBox(BELL_BOX, x, y) ? W_BELL : 0);
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 6, 24, 0.0012, 150);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    want = W_OWL | W_BELL;
    const id = partOf(p);
    if (!id) return null;
    return { id, c: shade(id, p, normalAt(sdf, p, 0.0018), d, x, y) };
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 80);
}

// ——— the belfry behind ———

/** The louvred opening's box (top left, behind the bell) and its slats' spacing. */
const LV = { x0: 6, x1: 92, y0: -10, y1: 112 };

function belfryPx(x: number, y: number, o: Float32Array): void {
  let c: RGB;
  const inLv = x > LV.x0 && x < LV.x1 && y > LV.y0 && y < LV.y1 + 14 * Math.cos(((x - LV.x0) / (LV.x1 - LV.x0) - 0.5) * Math.PI);
  if (inLv) {
    // the louvres: slanted slats, the night's pale blue between them
    const sl = (y - LV.y0 + (x - LV.x0) * 0.18) % 13;
    if (sl < 8.5) {
      c = lerp3(hx('#1a1a22'), hx('#3a3a48'), smooth(0, 8.5, sl));
      c = add3(c, hx('#a8c0f0'), 0.6 * smooth(7, 8.5, sl));
    } else c = lerp3(hx('#8ab0f0'), hx('#dce8ff'), smooth(8.5, 13, sl) * 0.6 + 0.3);
    if (x < LV.x0 + 6 || x > LV.x1 - 6) c = hx('#24242e');
  } else {
    // the stone: rough ashlar courses, blocks of uneven length, each its own cool grey, chisel-pecked, their arrises
    // chipped, the mortar deep; grime run down from the joints
    const course = Math.floor(y / 26);
    const fy = (y % 26) / 26;
    const lenK = 38 + 22 * hash(course, 3);
    const bx = (x + hash(course, 1) * 60) / lenK;
    const blk = Math.floor(bx);
    const fx = bx - blk;
    const t = hash(blk, course);
    c = lerp3(hx('#262c3c'), hx('#4a5468'), 0.45 * t + 0.55 * fbm(x * 0.03, y * 0.05, 3));
    // the pecked face: fine pits and a coarser swell, lighter towards each block's top
    const peck = fbm(x * 0.45, y * 0.45, 2);
    c = mul3(c, 0.8 + 0.34 * peck + 0.1 * fbm(x * 0.08 + blk, y * 0.08, 2));
    c = mul3(c, 1 + 0.22 * smooth(0.2, 0.03, fy) - 0.25 * smooth(0.78, 0.96, fy));
    c = mul3(c, 1 + 0.12 * smooth(0.12, 0.02, fx) - 0.18 * smooth(0.85, 0.98, fx));
    // chipped arrises: ragged dark bites along the joints
    const chip = fbm(x * 0.2 + course * 7, y * 0.2, 2);
    const joint = fy > 0.92 || fx < 0.035 || (fy < 0.05 && chip > 0.6) || (fx > 0.96 && chip > 0.55);
    if (joint) c = hx('#0c0e16');
    // grime: dark streaks run down from the joints
    c = mul3(c, 1 - 0.3 * smooth(0.55, 0.75, fbm(x * 0.12, y * 0.012, 2)) * smooth(0.1, 0.6, fy));
    // the louvres' deep reveal round the opening
    if (x < LV.x1 + 14 && y < LV.y1 + 26) c = mul3(c, 0.7);
  }
  // the shaft's spill on the wall: a soft cool wash where it passes, brightest near the louvres
  const s = shaft(x, y);
  c = mul3(c, 0.62 + 0.38 * s);
  // the bell's bronze bouncing a little warmth onto the stone round its mouth
  c = add3(c, hx('#8a5a28'), 0.3 * Math.exp(-len2(x - BELL_SX, y - BELL_SY) / 70));
  c = add3(c, hx('#6a84bc'), 0.55 * s * smooth(460, 60, x));
  put(o, c);
}

/** The bell frame's timbers behind: a post at the right, a brace, a cross-beam high up; oak lit at their edges where the
 *  shaft's spill reaches. */
function timbers(ctx: Ctx): void {
  const beams: [number, number, number, number, number][] = [
    // x0, y0, x1, y1, width
    [470, -10, 470, 300, 34],
    [380, 300, 520, 150, 20],
    [130, 16, 580, 16, 22],
    [520, 210, 600, 140, 18],
  ];
  ctx.save();
  for (const [x0, y0, x1, y1, w] of beams) {
    const a = Math.atan2(y1 - y0, x1 - x0);
    const nx = -Math.sin(a) * (w / 2);
    const ny = Math.cos(a) * (w / 2);
    ctx.beginPath();
    ctx.moveTo(x0 + nx, y0 + ny);
    ctx.lineTo(x1 + nx, y1 + ny);
    ctx.lineTo(x1 - nx, y1 - ny);
    ctx.lineTo(x0 - nx, y0 - ny);
    ctx.closePath();
    const g = ctx.createLinearGradient(x0 + nx, y0 + ny, x0 - nx, y0 - ny);
    g.addColorStop(0, '#4a3826');
    g.addColorStop(0.25, '#3a2a1c');
    g.addColorStop(1, '#1a120c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // grain: a few long crisp lines along it
    ctx.strokeStyle = 'rgba(10,6,4,0.55)';
    ctx.lineWidth = 1.2;
    for (let i = 1; i < 4; i++) {
      const k = (i / 4 - 0.5) * 2;
      ctx.beginPath();
      ctx.moveTo(x0 + nx * k, y0 + ny * k);
      ctx.lineTo(x1 + nx * k, y1 + ny * k);
      ctx.stroke();
    }
    // its edge towards the shaft lit cool: +n is the side facing it for each of these (the post's left, the cross-beam's
    // underside, the braces' lower sides, which the shaft passes below)
    ctx.strokeStyle = 'rgba(150,180,230,0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x0 + nx * 0.85, y0 + ny * 0.85);
    ctx.lineTo(x1 + nx * 0.85, y1 + ny * 0.85);
    ctx.stroke();
  }
  ctx.restore();
}

/** The shaft itself in the air: crisp blades of light between the louvres' slats, merging as they spread, dust in it. */
function shaftAir(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const L0 = 520;
  for (let i = -3; i <= 3; i++) {
    const off = i * 11;
    const w0 = 4.2;
    const spread = SH_SPREAD * (i / 3.5);
    const p0x = SH[0] - SD[1] * off;
    const p0y = SH[1] + SD[0] * off;
    const ex = p0x + SD[0] * L0 - SD[1] * (spread * L0);
    const ey = p0y + SD[1] * L0 + SD[0] * (spread * L0);
    const g = ctx.createLinearGradient(p0x, p0y, ex, ey);
    g.addColorStop(0, 'rgba(190,215,255,0.34)');
    g.addColorStop(0.5, 'rgba(160,190,250,0.16)');
    g.addColorStop(1, 'rgba(140,170,240,0)');
    ctx.fillStyle = g;
    const w1 = w0 + 7;
    ctx.beginPath();
    ctx.moveTo(p0x - SD[1] * w0, p0y + SD[0] * w0);
    ctx.lineTo(ex - SD[1] * w1, ey + SD[0] * w1);
    ctx.lineTo(ex + SD[1] * w1, ey - SD[0] * w1);
    ctx.lineTo(p0x + SD[1] * w0, p0y - SD[0] * w0);
    ctx.closePath();
    ctx.fill();
  }
  // dust: crisp small motes in it
  for (let i = 0; i < 70; i++) {
    const al = 30 + hash(i, 3) * 380;
    const pe = (hash(i, 7) - 0.5) * 2 * (SH_W + SH_SPREAD * al) * 0.9;
    const x = SH[0] + SD[0] * al - SD[1] * pe;
    const y = SH[1] + SD[1] * al + SD[0] * pe;
    const r = 0.7 + hash(i, 11) * 1.1;
    ctx.fillStyle = `rgba(235,244,255,${0.65 + 0.35 * hash(i, 13)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ——— the owl's shut eyes and the bell's sound ———

function eyes(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    const [x, y] = CAM.proj([OX + s * 0.2, FACE_Y, 1.79]);
    // the dark smudge round the eye a barn owl has, soft, under the lid's ink
    ctx.fillStyle = 'rgba(90,60,40,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 12, 7, 0, 0, TAU);
    ctx.fill();
    // a content curve: a shut lid bowed down, a lash flick at its outer end
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 1);
    ctx.quadraticCurveTo(x, y + 8, x + 9, y - 1);
    ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x + s * 9, y - 1);
    ctx.lineTo(x + s * 13, y - 4);
    ctx.stroke();
  }
  ctx.restore();
}

/** The sound rings: crisp arcs rolling off the bell's lip at the owl's near plug, a faint warm glow along them. */
function soundRings(ctx: Ctx): void {
  const [mx, my] = CAM.proj(addV(PV, [SS, 0, -CS], CROWN + HB));
  ctx.save();
  ctx.lineCap = 'round';
  const arcs: [number, number, number, number][] = [
    // radius, from, to (radians), strength
    [30, -0.75, 0.75, 1],
    [47, -0.62, 0.62, 0.9],
    [64, -0.5, 0.5, 0.75],
  ];
  const [px, py] = CAM.proj(PLUGS[0][1]);
  const aim = Math.atan2(py - my, px - mx);
  // a faint warm glow along them
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [r, a0, a1] of arcs) {
    ctx.strokeStyle = 'rgba(255,210,140,0.18)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(mx, my, r, aim + a0, aim + a1);
    ctx.stroke();
  }
  ctx.restore();
  for (const [r, a0, a1, k] of arcs) {
    for (const [col, w] of [
      [INK, 7.5],
      ['#f8e2b0', 4.4],
      ['#fffaf0', 1.8],
    ] as const) {
      ctx.globalAlpha = k;
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(mx, my, r, aim + a0, aim + a1);
      ctx.stroke();
    }
  }
  ctx.restore();
}

const [KX, KY] = CAM.proj([OX, FACE_Y, 1.6]);
/** The grade's light sits up and to the left of the owl's face, towards the shaft it stands in (the shaft itself is
 *  drawn by shaftAir and litForm; keyLight here only grades and shades the card round it). */
const L = keyLight({ x: KX - 40, y: KY - 20, col: '#b8ccff', reach: 280, dark: '#060a18', fill: '#26345a', hot: '#eef4ff', rimCol: '#d8e4ff' });

export const EARPLUGS_CARD: CardSceneSpec = {
  id: 'earplugs',
  frame: 'window',
  motion: 'still',
  focus: { x: 290, y: 160, r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, belfryPx);
        timbers(ctx);
        L.surround(ctx, 0.5);
        shaftAir(ctx);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        paintSolids(ctx);
        eyes(ctx);
        soundRings(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.04, cool: 0.08, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.4, 0.45),
};

registerCardScene(EARPLUGS_CARD);
