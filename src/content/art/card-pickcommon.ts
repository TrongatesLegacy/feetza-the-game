// Common Pick's card (Common: a still; Common batch 21, the gate's CP2, the shell game). The card hands over a Common
// topping by luck, so the picture is the reveal: on an upturned crate on a pavement at night, three tin cups; the middle
// one has just lifted clear to show a topping glowing under it (a fat button mushroom), the other two tipping up a crack.
// No hand: the cups move by themselves.
//
// Lit with the kit's lighting pass (keyLight): the one light is the revealed mushroom, glowing warm gold from within (a
// white-hot heart in its cap), the brightest thing in the picture. Its light fills the lifted cup's inside (seen as it
// tips back over it), catches every cup's rolled rim and ribs on the side towards it, slips out under the other two
// cups' raised edges as thin lines, and pools on the crate's planks; the night's cool blue is the fill and a rim on the
// cups' far sides (the contrast: warm gold against the street's blue).
//
// Far to near: the street behind (a shop's roller shutter, ribbed, a brick pier, a torn poster, dim and cool), the
// pavement's flags (textured, a kerb, warmed near the crate), the crate (its top's grained planks with nail heads and a
// gap between them, the glow's pool and the cups' shadows; its front a thin band of planks, a steel corner); traced pixel
// by pixel with march.ts as solids, every edge inked: the three tin cups (a tapered shell, a rolled rim, two pressed
// ribs, a flat top with its own rolled edge; dented tin with brushed streaks) and the mushroom (a domed cap, its stalk).
//
// Scale: the cups and the mushroom about three quarters of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0c0a12';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

// ——— the camera (world units: z up, y away from us; the crate's top at z = 0) ———

const CAM = camera({ cx: 278, cy: 246, k: 920, pitch: 0.15, dist: 6 });
const EYE = CAM.eye;

// ——— the cups ———

/** A cup: its mouth's radius, its top's, its height; the tin's thickness. */
const R0 = 0.3;
const R1 = 0.21;
const CH = 0.56;
const T = 0.014;
interface Cup {
  /** Its mouth's middle, and its frame: across, the other way across, up its axis (from the mouth to the top). */
  o: V3;
  u: V3;
  v: V3;
  a: V3;
}
/** A cup at (x, y) on the crate tipped by `tip` about its back rim (its front edge up), or lifted to `z` and tipped
 *  back so its mouth faces us. */
function cup(x: number, y: number, z: number, tip: number, roll: number): Cup {
  const ct = Math.cos(tip);
  const st = Math.sin(tip);
  // tipped about x (its top back), then rolled about y
  const a0: V3 = [0, st, ct];
  const v0: V3 = [0, ct, -st];
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const rot = (p: V3): V3 => [p[0] * cr + p[2] * sr, p[1], -p[0] * sr + p[2] * cr];
  const a = rot(a0);
  const v = rot(v0);
  const u = rot([1, 0, 0]);
  // resting: its back rim stays on the crate, so its mouth's middle rises by its radius times the tip
  const oz = z > 0 ? z : R0 * Math.sqrt(Math.max(0, 1 - a[2] * a[2])) * 0.98;
  return { o: [x, y, oz], u, v, a };
}
const CUPS: Cup[] = [cup(-0.76, 0.14, 0, 0.08, -0.26), cup(0.02, 0.2, 0.72, 0.8, -0.12), cup(0.78, 0.12, 0, 0.08, 0.26)];
/** The mushroom under the lifted cup: its cap's middle, radii, and its stalk. */
const MU = { x: 0.0, y: -0.06, z: 0.25, rx: 0.36, rz: 0.22 };
const GLOW_W: V3 = [MU.x, MU.y - 0.05, MU.z + 0.12];
const GLOW = CAM.proj([MU.x, MU.y, MU.z]);
/** The night's cool fill, from up behind on the left. */
const NIGHT = norm([-0.4, 0.6, 0.7]);

/** A cup's local coordinates of p: across, across, up its axis from the mouth. */
const CL: V3 = [0, 0, 0];
function cupLocal(c: Cup, p: V3): void {
  const qx = p[0] - c.o[0];
  const qy = p[1] - c.o[1];
  const qz = p[2] - c.o[2];
  CL[0] = qx * c.u[0] + qy * c.u[1] + qz * c.u[2];
  CL[1] = qx * c.v[0] + qy * c.v[1] + qz * c.v[2];
  CL[2] = qx * c.a[0] + qy * c.a[1] + qz * c.a[2];
}
/** The cup's radius at height h. */
const rAt = (h: number): number => R0 + (R1 - R0) * (h / CH);
const SLOPE = Math.cos(Math.atan((R0 - R1) / CH));

/** A cup's distance at local (x, y, h): its tapered tin shell (open at the mouth), the rolled rim, two ribs, and the
 *  top's rolled edge. */
function cupD(x: number, y: number, h: number): number {
  const r = len2(x, y);
  if (r > R0 + 0.12 || h < -0.1 || h > CH + 0.1) return Math.max(r - R0 - 0.06, -h - 0.06, h - CH - 0.06);
  const side = (r - rAt(h)) * SLOPE;
  const outer = Math.max(side, h - CH, -h);
  const inner = Math.max(side + T, h - CH + T, -h - 1);
  let d = Math.max(outer, -inner);
  d = Math.min(d, len2(r - R0 - 0.004, h - 0.012) - 0.024);
  d = Math.min(d, len2(r - rAt(0.2) - 0.004, h - 0.2) - 0.013, len2(r - rAt(0.38) - 0.004, h - 0.38) - 0.013);
  d = Math.min(d, len2(r - R1 + 0.01, h - CH) - 0.016);
  return d;
}

/** The parts: the nearest's distance and which (0–2 a cup, 3 the mushroom's cap, 4 its stalk). */
const D = [0, 0];
function nearest(p: V3): void {
  let d = 9;
  let who = -1;
  for (let i = 0; i < 3; i++) {
    cupLocal(CUPS[i], p);
    const dc = cupD(CL[0], CL[1], CL[2]);
    if (dc < d) {
      d = dc;
      who = i;
    }
  }
  // the mushroom: a domed cap (its rim rolled under), a stout stalk
  const mx = p[0] - MU.x;
  const my = p[1] - MU.y;
  const mz = p[2] - MU.z;
  const ml = len2(mx, my);
  const cap = Math.max(len2(ml / MU.rx, mz / MU.rz) * Math.min(MU.rx, MU.rz) - Math.min(MU.rx, MU.rz), -mz - 0.03);
  if (cap < d) {
    d = cap;
    who = 3;
  }
  const stalk = Math.max(ml - 0.14 - 0.025 * sat(-mz / 0.25), mz, -p[2]);
  if (stalk < d) {
    d = stalk;
    who = 4;
  }
  D[0] = d;
  D[1] = who;
}
const sdf = (p: V3): number => {
  nearest(p);
  return D[0];
};
function normalAtP(p: V3): V3 {
  const e = 0.0015;
  const a = sdf([p[0] + e, p[1] - e, p[2] - e]);
  const b = sdf([p[0] - e, p[1] - e, p[2] + e]);
  const c = sdf([p[0] - e, p[1] + e, p[2] - e]);
  const d = sdf([p[0] + e, p[1] + e, p[2] + e]);
  return norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
}

// ——— shading ———

/** The mushroom's light at p: its direction and strength (a small warm source). */
function glowAt3(p: V3): [V3, number] {
  const dx = GLOW_W[0] - p[0];
  const dy = GLOW_W[1] - p[1];
  const dz = GLOW_W[2] - p[2];
  const l = len3(dx, dy, dz);
  return [[dx / l, dy / l, dz / l], 2.4 / (1 + l * l * 2.4)];
}

/** Light a surface: the mushroom's warm key, the night's cool fill and rim; a sheen. */
function light(alb: RGB, p: V3, n: V3, rd: V3, spec: number, rough: number): RGB {
  const [ld, li] = glowAt3(p);
  const nd = dot(n, ld);
  const diff = Math.max(0, nd) * 0.85 + 0.15 * Math.max(0, nd + 0.4);
  const key = hx('#ffaa50');
  let c: RGB = [(alb[0] * key[0] * diff * li) / 255, (alb[1] * key[1] * diff * li) / 255, (alb[2] * key[2] * diff * li) / 255];
  c = add3(c, [(alb[0] * 70) / 255, (alb[1] * 90) / 255, (alb[2] * 140) / 255], 0.3 + 0.3 * Math.max(0, dot(n, NIGHT)));
  const fr = 1 - Math.abs(dot(n, rd));
  c = add3(c, hx('#6a8ad0'), smooth(0.5, 0.9, fr) * Math.max(0, dot(n, NIGHT) + 0.3) * 1.1);
  if (spec > 0) {
    const hv = norm([ld[0] - rd[0], ld[1] - rd[1], ld[2] - rd[2]]);
    c = add3(c, hx('#fff0d0'), spec * Math.pow(Math.max(0, dot(n, hv)), rough) * li * 1.5);
    const hn = norm([NIGHT[0] - rd[0], NIGHT[1] - rd[1], NIGHT[2] - rd[2]]);
    c = add3(c, hx('#b0c8ff'), spec * 0.4 * Math.pow(Math.max(0, dot(n, hn)), rough));
  }
  return c;
}

/** The parts' ids: cup i's tin 1 + i, its inside 4 + i, its rims 7 + i; the mushroom's cap 10, its stalk 11. */
function idAt(p: V3, who: number): number {
  if (who === 3) return 10;
  if (who === 4) return 11;
  const c = CUPS[who];
  cupLocal(c, p);
  const [x, y, h] = CL;
  const r = len2(x, y);
  if (h < 0.04 && r > R0 - 0.03) return 7 + who;
  const outer = r > rAt(h) - T * 0.5;
  if ((outer && (Math.abs(h - 0.2) < 0.016 || Math.abs(h - 0.38) < 0.016)) || h > CH - T * 0.5) return 7 + who;
  return r < rAt(h) - T * 0.5 && h < CH - T * 0.5 ? 4 + who : 1 + who;
}

function shade(id: number, p: V3, rd: V3): RGB {
  const n = normalAtP(p);
  if (id === 10) {
    // the cap: warm gold from within, a white-hot heart on its crown, freckled, its rim deeper orange
    const mx = (p[0] - MU.x) / MU.rx;
    const my = (p[1] - MU.y) / MU.rx;
    const mz = (p[2] - MU.z) / MU.rz;
    const hot = smooth(0.2, 1.0, mz) * (1 - 0.4 * len2(mx, my + 0.3));
    let c = lerp3(hx('#e8781e'), hx('#ffe08a'), sat(0.3 + hot));
    if (fbm(mx * 5 + 3, my * 5 + mz * 3, 2) > 0.68) c = lerp3(c, hx('#c05a18'), 0.5);
    c = lerp3(c, hx('#fffaf0'), smooth(0.55, 0.95, hot) * 0.85);
    if (mz < 0.15) c = lerp3(c, hx('#b84e14'), 0.65);
    // a crisp shine on the cap's upper left
    if (len2(mx + 0.35, (mz - 0.7) * 1.4) < 0.16) c = lerp3(c, hx('#ffffff'), 0.85);
    return mul3(c, 1.3);
  }
  if (id === 11) {
    // the stalk: cream, warm with the cap's light
    const st = lerp3(hx('#e8c890'), hx('#fff0c8'), fbm(p[0] * 40, p[2] * 40, 2));
    // darker where it turns from us and under the cap's rim
    return mul3(st, (0.75 + 0.4 * Math.max(0, -dot(n, rd))) * (p[2] > MU.z - 0.06 ? 0.6 : 1.1));
  }
  const ci = id >= 7 ? id - 7 : id >= 4 ? id - 4 : id - 1;
  const c = CUPS[ci];
  cupLocal(c, p);
  const [x, y, h] = CL;
  const th = Math.atan2(y, x);
  if (id >= 4 && id < 7) {
    // the inside: darker tin, filled with the mushroom's gold (the lifted cup's); the others' a deep dark
    const alb = mul3(hx('#8a8a90'), 0.8 + 0.2 * fbm(th * 4, h * 10, 2));
    const lit = light(alb, p, n, rd, 0.9, 30);
    return ci === 1 ? add3(mul3(lit, 1.2), hx('#ff9a40'), 0.6 * (1 - 0.6 * h / CH)) : mul3(lit, 0.5);
  }
  // tin: grey with a warm cast, brushed streaks down it, a few dents (darker dimples), rust freckles near the rim
  const streak = fbm(th * 18 + ci * 5, h * 1.5, 3);
  let alb = lerp3(hx('#8a8e96'), hx('#c8ccd4'), streak);
  const dent = fbm(th * 3 + ci * 11, h * 4, 2);
  if (dent > 0.66) alb = mul3(alb, 0.82);
  if (h < 0.08 && fbm(th * 30, h * 60, 2) > 0.7) alb = lerp3(alb, hx('#7a4a2a'), 0.5);
  if (id >= 7) alb = mul3(alb, 1.12);
  let lit = light(alb, p, n, rd, 1.4, 34);
  // the glow's hot rim down each cup's side towards it
  {
    const [ld, li] = glowAt3(p);
    const fr = 1 - Math.abs(dot(n, rd));
    lit = add3(lit, hx('#ffb060'), smooth(0.35, 0.85, fr) * Math.max(0, dot(n, ld)) * li * 0.9);
  }
  // tin's mirror: the dark street below its horizon, the night sky's cool band above
  const rz = rd[2] - 2 * dot(rd, n) * n[2];
  lit = add3(lit, hx('#4a5a7a'), smooth(0.0, 0.6, rz) * 0.35);
  lit = mul3(lit, 1 - 0.25 * smooth(0.0, -0.5, rz));
  return lit;
}

/** The solids' screen box. */
const BOX = { x: 70, y: 30, w: 420, h: 230 };

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 3.5, 8.0, 0.0012, 110);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  nearest(p);
  const id = idAt(p, D[1]);
  return { id, c: shade(id, p, rd) };
}

// ——— the crate and the street ———

/** The crate: its top's extent and its front's place; the pavement below it; the shutter's line far behind. */
const CRATE = { x0: -1.75, x1: 1.75, y0: -0.62, y1: 0.95, h: 0.62 };
const SHUT_Y = 3.6;

function crateTop(px: number, py: number): RGB {
  // planks running across, each its own tone, a dark gap between them, grain, nail heads at their ends
  const PW = 0.26;
  const k = Math.floor((py - CRATE.y0) / PW);
  const f = (py - CRATE.y0) / PW - k;
  const g = fbm(px * 1.6 + k * 7, f * 3 + k, 3);
  const ring = Math.abs(Math.sin((px * 9 + g * 5 + k * 3) * 1.2));
  let alb = lerp3(hx('#8a6034'), hx('#c89458'), 0.35 + 0.5 * g + 0.15 * hash(k, 3));
  if (ring < 0.12) alb = mul3(alb, 0.78);
  if (f < 0.05 || f > 0.96) alb = mul3(alb, 0.25);
  for (const nx of [CRATE.x0 + 0.12, CRATE.x1 - 0.12]) {
    const nd = len2(px - nx, (f - 0.5) * PW);
    if (nd < 0.025) alb = nd < 0.016 ? lerp3(hx('#3a3a40'), hx('#a0a0a8'), 0.5) : mul3(alb, 0.5);
  }
  const p: V3 = [px, py, 0];
  const [ld, li] = glowAt3(p);
  let c = add3(mul3(alb, 0.28), [(alb[0] * 255 * ld[2] * li * 1.6) / 255, (alb[1] * 176 * ld[2] * li * 1.6) / 255, (alb[2] * 96 * ld[2] * li * 1.6) / 255]);
  c = add3(c, [(alb[0] * 60) / 255, (alb[1] * 80) / 255, (alb[2] * 130) / 255], 0.3);
  // the cups' shadows: each a soft dark round its foot, thrown away from the glow; the lifted cup's a faint ring
  for (let i = 0; i < 3; i++) {
    const cu = CUPS[i];
    if (i === 1) continue;
    const sx = cu.o[0] + Math.sign(cu.o[0]) * 0.12;
    const r = len2((px - sx) / (R0 + 0.12), (py - cu.o[1] - 0.04) / (R0 + 0.06));
    c = mul3(c, 1 - 0.6 * smooth(1.1, 0.75, r));
    // a tight dark contact right under the rim that still touches (its outer side)
    const rim = Math.abs(len2(px - cu.o[0], py - cu.o[1]) - R0);
    if ((px - cu.o[0]) * Math.sign(cu.o[0]) > 0) c = mul3(c, 1 - 0.75 * smooth(0.05, 0.0, rim));
    // light slipping out under the raised inner edge: a thin warm crescent on the planks just outside it
    const inward = (MU.x - cu.o[0]) > 0 ? 1 : -1;
    const fl = Math.abs(len2(px - cu.o[0], py - cu.o[1]) - R0 - 0.025);
    const kk = sat(((px - cu.o[0]) * inward) / R0);
    if ((px - cu.o[0]) * inward > 0.03 && fl < 0.022) c = add3(c, lerp3(hx('#ffa040'), hx('#fff0c0'), smooth(0.012, 0.0, fl)), 1.1 * smooth(0.022, 0.006, fl) * kk);
  }
  // the crate's near edge falls off into the dark
  c = mul3(c, 1 - 0.35 * smooth(CRATE.y0 + 0.3, CRATE.y0, py));
  // under the mushroom: its dark contact
  const md = len2(px - MU.x, py - MU.y);
  c = mul3(c, 1 - 0.7 * smooth(0.17, 0.1, md));
  return c;
}

function cratePx(x: number, rd: V3): RGB | null {
  // the crate's top
  if (rd[2] < 0) {
    const t = -EYE[2] / rd[2];
    const px = EYE[0] + rd[0] * t;
    const py = EYE[1] + rd[1] * t;
    if (px > CRATE.x0 && px < CRATE.x1 && py > CRATE.y0 && py < CRATE.y1) return crateTop(px, py);
  }
  // its front: the plane y = y0 down to the pavement
  if (rd[1] > 0) {
    const t = (CRATE.y0 - EYE[1]) / rd[1];
    const px = EYE[0] + rd[0] * t;
    const pz = EYE[2] + rd[2] * t;
    if (px > CRATE.x0 && px < CRATE.x1 && pz < 0 && pz > -CRATE.h) {
      // two planks across, a gap, grain, a steel corner plate at each end, in the shade but warm under the glow
      const k = Math.floor(-pz / (CRATE.h / 2));
      const f = -pz / (CRATE.h / 2) - k;
      const g = fbm(px * 0.8 + k * 5, f * 4, 3);
      let alb = lerp3(hx('#5a3a20'), hx('#8a5a30'), g);
      // the grain runs along the planks: long thin streaks, a knot here and there
      const gr = Math.abs(Math.sin((f * 14 + fbm(px * 1.2, f * 2 + k, 2) * 4) * Math.PI));
      if (gr < 0.14) alb = mul3(alb, 0.72);
      if (len2((px - 0.6 * k + 0.4) * 2.2, f - 0.5) < 0.12) alb = mul3(alb, 0.6);
      if (f < 0.06 || f > 0.97) alb = mul3(alb, 0.25);
      // the nails along each plank's ends
      for (const nx of [CRATE.x0 + 0.2, CRATE.x1 - 0.2]) if (len2((px - nx) * 3, f - 0.5) < 0.08) alb = hx('#8a8a90');
      if (Math.min(px - CRATE.x0, CRATE.x1 - px) < 0.12) alb = lerp3(hx('#3a3e48'), hx('#6a7080'), f);
      let c = mul3(alb, 0.3);
      c = add3(c, hx('#a05a24'), Math.exp(-Math.abs(x - GLOW[0]) / 110) * 0.35 * (1 - f * 0.3) * (k === 0 ? 1 : 0.6));
      return c;
    }
  }
  return null;
}

function streetPx(x: number, y: number, rd: V3): RGB {
  // the pavement: square flags, their joins, a speckle, a kerb far behind; warm near the crate
  if (rd[2] < 0) {
    const t = (-CRATE.h - EYE[2]) / rd[2];
    const px = EYE[0] + rd[0] * t;
    const py = EYE[1] + rd[1] * t;
    if (py < SHUT_Y) {
      const F = 0.6;
      const fx = (((px / F) % 1) + 1) % 1;
      const fy = (((py / F) % 1) + 1) % 1;
      const g = fbm(px * 3, py * 3, 3);
      let alb = lerp3(hx('#3a3e48'), hx('#5a5e68'), g);
      alb = mul3(alb, 0.85 + 0.3 * hash(Math.floor(px * 60), Math.floor(py * 60)));
      if (fx < 0.03 || fy < 0.03) alb = mul3(alb, 0.5);
      if (fbm(px * 6 + 2, py * 6, 2) > 0.72) alb = mul3(alb, 0.8);
      let c = mul3(alb, 0.55);
      c = add3(c, hx('#c07030'), Math.exp(-len2(px - MU.x, (py - CRATE.y1) * 0.8) / 0.9) * 0.22);
      // a damp sheen: the glow's streak on the flags behind the crate
      c = add3(c, hx('#ffa050'), Math.exp(-Math.abs(x - GLOW[0]) / 24) * smooth(CRATE.y1, CRATE.y1 + 1.4, py) * smooth(SHUT_Y, CRATE.y1 + 1.4, py) * 0.25);
      return c;
    }
  }
  // the shutter: a ribbed roller shutter (its slats lit along their crowns), a brick pier at each side, a poster
  const t = (SHUT_Y - EYE[1]) / rd[1];
  const wx = EYE[0] + rd[0] * t;
  const wz = EYE[2] + rd[2] * t;
  let c: RGB;
  if (Math.abs(wx) < 2.1) {
    const f = (((wz * 9) % 1) + 1) % 1;
    const crown = Math.exp(-(((f - 0.35) / 0.18) ** 2));
    c = lerp3(hx('#10141c'), hx('#2c3446'), 0.3 + 0.6 * crown);
    if (f > 0.9) c = mul3(c, 0.5);
    c = mul3(c, 0.85 + 0.2 * fbm(wx * 2, wz * 0.5, 2));
    // rust runs down from the slats' joins, scuffs and a dent or two
    const rr = fbm(wx * 6, wz * 0.8, 3);
    if (rr > 0.64) c = lerp3(c, hx('#7a4424'), 0.6 * smooth(0.64, 0.8, rr));
    if (fbm(wx * 14 + 5, wz * 14, 2) > 0.74) c = mul3(c, 1.25);
    // its depth: darker to its top and its sides, the glow rising up it from the crate
    c = mul3(c, (1 - 0.45 * smooth(0.6, 2.6, wz)) * (1 - 0.35 * smooth(0.9, 2.1, Math.abs(wx))));
    // the poster, torn, on the shutter's left
    if (wx > -1.9 && wx < -1.35 && wz > 0.7 && wz < 1.45 + 0.08 * Math.sin(wx * 14)) {
      const pf = (wz - 0.55) / 1.05;
      // a fly-poster for a magic show: a red band with a white star, lines of print, a blue foot; creased, torn at the top
      const qx = (wx + 1.9) / 0.55;
      c = pf > 0.7 ? hx('#a8402a') : pf > 0.25 ? hx('#d8c8a0') : hx('#3a6a8a');
      if (pf > 0.7 && len2(qx - 0.5, (pf - 0.85) * 2.6) < 0.16) c = hx('#f0e8d0');
      if (pf > 0.3 && pf < 0.66 && (pf * 12) % 1 < 0.45 && qx > 0.12 && qx < 0.88 - 0.3 * hash(Math.floor(pf * 12), 1)) c = hx('#3a2a20');
      const crease = Math.abs(qx - 0.52 + 0.1 * pf);
      c = mul3(c, (0.3 + 0.1 * fbm(wx * 8, wz * 8, 2)) * (crease < 0.02 ? 0.7 : 1));
    }
  } else {
    // brick
    const bh = 0.16;
    const row = Math.floor(wz / bh);
    const bx = (wx + (row % 2) * 0.17) / 0.34;
    const fb = bx - Math.floor(bx);
    const fz = wz / bh - row;
    c = lerp3(hx('#241210'), hx('#3e1e18'), fbm(Math.floor(bx) * 3, row * 3, 2));
    c = mul3(c, 0.85 + 0.3 * fbm(wx * 12, wz * 12, 2));
    if (fb < 0.06 || fz < 0.1) c = hx('#0e0a0e');
    c = mul3(c, 1 - 0.4 * smooth(0.6, 2.4, wz));
  }
  // the night: a cool cast, a little warmth from the glow on the shutter behind the cups
  c = add3(c, hx('#1a2850'), 0.25);
  c = add3(c, hx('#a06030'), Math.exp(-len2(x - GLOW[0], (y - GLOW[1]) * 1.4) / 120) * 0.3);
  c = add3(c, hx('#c06a28'), Math.exp(-Math.abs(x - GLOW[0]) / 150) * Math.exp(-Math.max(0, wz + CRATE.h) / 0.9) * 0.25);
  return c;
}

function backPx(x: number, y: number, o: Float32Array): void {
  const rd = CAM.ray(x, y);
  put(o, cratePx(x, rd) ?? streetPx(x, y, rd));
}

/** The light slipping out under each outer cup's raised inner edge: a thin hot sliver along the gap, a spill below. */
function slivers(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const i of [0, 2]) {
    const c = CUPS[i];
    const inward = MU.x - c.o[0] > 0 ? 1 : -1;
    const pts: [number, number][] = [];
    for (let k = 0; k <= 16; k++) {
      // the rim's inner front quarter: from straight towards us round to the side facing the mushroom
      const t = -Math.PI / 2 + (inward > 0 ? 1 : -1) * (k / 16) * (Math.PI * 0.62);
      const rx = c.o[0] + R0 * (Math.cos(t) * c.u[0] + Math.sin(t) * c.v[0]);
      const ry = c.o[1] + R0 * (Math.cos(t) * c.u[1] + Math.sin(t) * c.v[1]);
      const rz = c.o[2] + R0 * (Math.cos(t) * c.u[2] + Math.sin(t) * c.v[2]);
      // halfway down the gap between the lifted rim and the planks
      pts.push(CAM.proj([rx, ry, rz * 0.45]));
    }
    for (const [w, col, a] of [
      [7, '#ff9a30', 0.35],
      [3.2, '#ffd080', 0.8],
      [1.4, '#fffae8', 0.95],
    ] as const) {
      ctx.beginPath();
      pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.strokeStyle = rgba(col, a);
      ctx.lineWidth = w;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** A crisp four-point sparkle. */
function sparkle(ctx: Ctx, x: number, y: number, r: number): void {
  glowAt(ctx, x, y, r * 2.2, '#ffd890', 0.35);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r * 0.55, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r * 0.55, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fillStyle = '#fffaf0';
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.6);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

/** The lift: crisp short strokes under the lifted cup's rim (it has just jumped clear). */
function lift(ctx: Ctx): void {
  const c = CUPS[1];
  ctx.save();
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    const [x, y] = CAM.proj([c.o[0] + s * (R0 + 0.06), c.o[1], c.o[2] - 0.08]);
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x + s * i * 9, y + 6 + i * 4);
      ctx.lineTo(x + s * (i * 9 + 8), y + 22 + i * 4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.6;
      ctx.stroke();
      ctx.strokeStyle = '#ffe0a8';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  ctx.restore();
}

const L = keyLight({ x: GLOW[0], y: GLOW[1], col: '#ffa040', reach: 300, dark: '#0a0c18', fill: '#2a3a6a', hot: '#fff4d0', rimCol: '#ffd890' });

export const PICKCOMMON_CARD: CardSceneSpec = {
  id: 'pickcommon',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 158, r: 118 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
        L.surround(ctx, 0.45);
        glowAt(ctx, GLOW[0], GLOW[1] - 40, 210, '#c06a28', 0.18, 1.3);
        L.pool(ctx, GLOW[0], GLOW[1] + 14, 170, 34, 0.45);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => traceSolid(ctx, BOX, 2, sample, (a, b) => (a === 0 || b === 0 ? 3 : (a - 1) % 3 === (b - 1) % 3 && a < 10 && b < 10 ? 1.3 : 2), hex(INK), 60),
    },
    {
      id: 'fx',
      draw: (ctx) => {
        glowAt(ctx, GLOW[0], GLOW[1], 150, '#ff9a40', 0.34);
        L.bloom(ctx, 0.3, 26);
        slivers(ctx);
        lift(ctx);
        sparkle(ctx, GLOW[0] + 40, GLOW[1] - 20, 9);
        sparkle(ctx, GLOW[0] - 44, GLOW[1] - 6, 6);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.22, cool: 0.28, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.55),
};

registerCardScene(PICKCOMMON_CARD);
