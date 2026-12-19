// Day-Old Deals' card (Common: a still; Common batch 31, the gate's DO3, the closed café, rebuilt from scratch). The
// card takes 20% off the shop's consumables, so the picture is the last one, marked down: a café closed for the night,
// the chairs up, and on the counter's thin ledge, under a glass cloche on a cake stand, one last thick waffle still
// glowing gold, a "20% OFF" tag hung off the cloche's knob on a string. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the waffle's own gold, white-hot in its middle pockets
// through gold to a toasted brown at its edges, the brightest thing in the picture. Its light pools on the stand's
// porcelain and the ledge (the cloche's lip throws a hot ring of it round its foot), glows on the glass's inner back
// wall and its lip, lands on the tiles behind, the tag and the edges of the upturned chairs. The counter-colour is the
// street's blue through the window at the left: a chair silhouetted against it, the panes' hard reflection in the
// glass.
//
// Far to near: the café wall (a teal plaster wall, a dado rail, cream metro tiles, the window onto the night street
// with a lamp and the building opposite), the chairs upturned (crisp silhouettes, rimmed gold and blue); then traced
// pixel by pixel with march.ts and inked: the ledge (walnut, a lit front edge), the counter's front panels, the stand,
// the waffle (deep square pockets, crisp ridges, a toasted rim, a pat of butter) and the cloche's brass knob; then
// the glass over them per pixel (its edges darker and tinted, the window's panes and a hard highlight band in it, a
// bright rim, the waffle's gold on its inner back wall and its lip), the tag on its string.
//
// Scale: the cloche, knob to lip, about three quarters of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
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

// ——— the camera (world units: z up, y away from us; the stand's middle on the ledge at the origin) ———

const CAM = camera({ cx: 278, cy: 238, k: 1125, pitch: (7 * Math.PI) / 180, dist: 9 });
const EYE = CAM.eye;

/** The ledge: its top (z 0) from its front edge to the wall, its front lip's depth. */
const LF = -1.2;
const LB = 1.25;
const LIP = 0.11;

/** The cake stand: a porcelain disc, its top, its radius. */
const ST = 0.07;
const SR = 1.17;

/** The cloche: an upright half-ellipsoid on the stand ([radius, height]), its base's z. */
const GR = 1.05;
const GH = 1.1;
const GZ = ST;

// ——— the waffle: a thick square one, leant back on the stand against the glass, its pockets towards us ———

const WS = 0.6;
const WT = 0.1;
const TILT = (34 * Math.PI) / 180;
const TURN = (-11 * Math.PI) / 180;
const WU: V3 = [Math.cos(TURN), Math.sin(TURN), 0];
const WV: V3 = norm([-Math.sin(TURN) * Math.cos(TILT), Math.cos(TURN) * Math.cos(TILT), Math.sin(TILT)]);
const WN = norm(cross(WU, WV));
/** Its bottom edge's middle, resting on the stand, and its centre. */
const WB: V3 = [0.02, -0.46, ST + WT * Math.cos(TILT) + 0.01];
const WC = addV(addV(WB, WV, WS), WN, 0);
/** The pockets: a 5 × 5 grid, each this far apart, this half-wide, this deep. */
const PK = { step: 0.235, half: 0.082, depth: 0.07 };

function toWaffle(p: V3): V3 {
  const q: V3 = [p[0] - WC[0], p[1] - WC[1], p[2] - WC[2]];
  return [dot(q, WU), dot(q, WV), dot(q, WN)];
}
function waffleD(p: V3): number {
  const [u, v, n] = toWaffle(p);
  if (Math.abs(u) > WS + 0.15 || Math.abs(v) > WS + 0.15 || Math.abs(n) > 0.3) return Math.max(Math.abs(u) - WS - 0.1, Math.abs(v) - WS - 0.1, Math.abs(n) - 0.25, 0.03);
  // a thick slab, its corners and edges rounded
  const bu = Math.abs(u) - WS + 0.06;
  const bv = Math.abs(v) - WS + 0.06;
  const bn = Math.abs(n) - WT + 0.03;
  const slab = len3(Math.max(bu, 0), Math.max(bv, 0), Math.max(bn, 0)) + Math.min(Math.max(bu, bv, bn), 0) - 0.045;
  // the pockets, sunk into its face
  const cu = u - PK.step * clamp(Math.round(u / PK.step), -2, 2);
  const cv = v - PK.step * clamp(Math.round(v / PK.step), -2, 2);
  const pu = Math.abs(cu) - PK.half;
  const pv = Math.abs(cv) - PK.half;
  const pn = WT - PK.depth - n;
  const pocket = len2(Math.max(pu, 0), Math.max(pv, 0)) + Math.min(Math.max(pu, pv), 0) - 0.012;
  return Math.max(slab, -Math.max(pocket, pn));
}
/** The butter: a pat melting in the middle pocket. */
function butterD(p: V3): number {
  const [u, v, n] = toWaffle(p);
  const bu = Math.abs(u + 0.01) - 0.075;
  const bv = Math.abs(v - 0.02) - 0.07;
  const bn = Math.abs(n - WT - 0.02) - 0.045;
  return len3(Math.max(bu, 0), Math.max(bv, 0), Math.max(bn, 0)) + Math.min(Math.max(bu, bv, bn), 0) - 0.022;
}

/** The waffle's light: points over its face (the middle brightest). */
const WL: [V3, number][] = [
  [addV(WC, WN, 0.12), 1.3],
  [addV(addV(WC, WV, 0.35), WN, 0.1), 0.7],
  [addV(addV(WC, WV, -0.35), WN, 0.1), 0.8],
  [addV(addV(WC, WU, 0.38), WN, 0.1), 0.65],
  [addV(addV(WC, WU, -0.38), WN, 0.1), 0.65],
];
function waffleLight(p: V3, n: V3, wrap: number): [number, number] {
  let lit = 0;
  let s = 0;
  for (const [q, k] of WL) {
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const dz = q[2] - p[2];
    const l = len3(dx, dy, dz) || 1;
    const a = (k * 0.6) / (1 + 1.1 * l * l);
    s += a;
    lit += a * smooth(-wrap, 1, (n[0] * dx + n[1] * dy + n[2] * dz) / l);
  }
  return [lit, s];
}
const [LX, LY] = CAM.proj(addV(WC, WN, 0.12));

// ——— the stand and the knob ———

function standD(p: V3): number {
  const r = len2(p[0], p[1]);
  if (r > SR + 0.1 || p[2] > 0.25) return Math.max(r - SR - 0.05, p[2] - 0.2, 0.03);
  // the disc, its edge rounded; a raised rim round it
  const disc = len2(Math.max(r - SR + 0.03, 0), Math.max(Math.abs(p[2] - ST / 2) - ST / 2 + 0.03, 0)) - 0.03;
  const rim = len2(r - SR + 0.07, p[2] - ST - 0.005) - 0.035;
  return Math.min(disc, rim);
}
const KNOB: V3 = [0, 0, GZ + GH + 0.1];
function knobD(p: V3): number {
  const ball = len3(p[0] - KNOB[0], p[1] - KNOB[1], p[2] - KNOB[2]) - 0.105;
  const neck = Math.max(len2(p[0], p[1]) - 0.05, Math.abs(p[2] - (GZ + GH + 0.01)) - 0.04);
  return Math.min(ball, neck);
}

// ——— the scene ———

const ID_WAFFLE = 1;
const ID_BUTTER = 2;
const ID_STAND = 3;
const ID_KNOB = 4;
const ID_POCKET = 5;
const ID_LEDGE = 20;
const ID_LIP = 21;
const ID_FRONT = 22;

const solidsD = (p: V3): number => Math.min(waffleD(p), butterD(p), standD(p));
function sdf(p: V3): number {
  return Math.min(solidsD(p), knobD(p));
}

/** A view ray's entry and exit through a sphere ([−1, −1] if it misses). */
function hitSphere(c: V3, r: number, d: V3): [number, number] {
  const ox = EYE[0] - c[0];
  const oy = EYE[1] - c[1];
  const oz = EYE[2] - c[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2];
  const h = b * b - (ox * ox + oy * oy + oz * oz - r * r);
  if (h < 0) return [-1, -1];
  const sq = Math.sqrt(h);
  return [-b - sq, -b + sq];
}
/** The cloche's ellipsoid along a view ray: [entry, exit] (−1 if it misses). */
function hitDome(d: V3): [number, number] {
  const ox = EYE[0] / GR;
  const oy = EYE[1] / GR;
  const oz = (EYE[2] - GZ) / GH;
  const dx = d[0] / GR;
  const dy = d[1] / GR;
  const dz = d[2] / GH;
  const a = dx * dx + dy * dy + dz * dz;
  const b = ox * dx + oy * dy + oz * dz;
  const c = ox * ox + oy * oy + oz * oz - 1;
  const h = b * b - a * c;
  if (h < 0) return [-1, -1];
  const sq = Math.sqrt(h);
  return [(-b - sq) / a, (-b + sq) / a];
}
const domeN = (p: V3): V3 => norm([p[0] / (GR * GR), p[1] / (GR * GR), (p[2] - GZ) / (GH * GH)]);

// ——— shading ———

/** The café's cool fill: the street's blue from the window at the left, a little above. */
const FILL = norm([-0.8, -0.3, 0.4]);

/** The waffle: golden batter, its ridges' tops crisp and toasted, its pockets glowing from within (white-hot in the
 *  middle ones, deep orange to the edges), its rim toasted brown; the café's blue on the faces turned to the window. */
/** Whether a point on the waffle is inside one of its pockets (its floor or walls). */
function pocketAt(p: V3, n: V3): boolean {
  const [u, v, nn] = toWaffle(p);
  return nn < WT - 0.008 && Math.abs(u) < WS - 0.04 && Math.abs(v) < WS - 0.04 && dot(n, WN) > -0.5;
}
function shadeWaffle(p: V3, n: V3, d: V3): RGB {
  const [u, v, nn] = toWaffle(p);
  const nv = Math.max(0, -dot(n, d));
  const top = dot(n, WN);
  const mid = smooth(0.66, 0.04, len2(u, v * 1.05));
  const inPocket = pocketAt(p, n);
  let alb: RGB = lerp3(hx('#d88a28'), hx('#f4b848'), fbm(u * 14 + 3, v * 14, 2));
  // the batter's bake: speckles of darker brown, finer pale bubbles
  if (fbm(u * 40, v * 40 + nn * 20, 2) > 0.66) alb = lerp3(alb, hx('#9a4c14'), 0.55);
  if (fbm(u * 70 + 5, v * 70, 1) > 0.72) alb = lerp3(alb, hx('#ffe0a0'), 0.5);
  // toasted deeper towards its edges, away from the glowing middle
  alb = lerp3(alb, hx('#a05216'), 0.6 * (1 - mid));
  let c: RGB;
  if (inPocket) {
    // the pocket: its floor and walls glowing, hottest deep in the middle ones
    const depth = smooth(WT, WT - PK.depth, nn);
    c = mul3(alb, 0.75 + 0.4 * depth);
    c = add3(c, hx('#ffc860'), (0.15 + 0.35 * depth) * (0.15 + 0.95 * mid));
    c = add3(c, hx('#fff6dc'), 2.1 * mid * mid * (0.3 + 0.7 * depth));
    // the walls' sides a deeper amber, so each pocket has its form
    c = lerp3(c, mul3(hx('#c0601a'), 1.1), 0.45 * smooth(0.8, 0.2, Math.abs(top)) * (1 - 0.5 * mid));
  } else if (top > 0.6) {
    // the ridges' tops: crisp, toasted a shade darker, lit by the café
    c = mul3(lerp3(alb, hx('#b86a20'), 0.35), 0.7 + 0.4 * mid);
    c = add3(c, hx('#ffc860'), 0.08 + 0.5 * mid);
  } else {
    // its rim and sides: toasted brown, crisp
    c = mul3(lerp3(alb, hx('#8a4210'), 0.45), 0.85 + 0.3 * nv);
    c = add3(c, hx('#ff9a30'), 0.3 * nv);
  }
  // the café's blue on the faces turned to the window, so it keeps its form
  c = add3(c, hx('#3a5a9a'), 0.35 * smooth(0.1, 0.8, dot(n, FILL)) * (1 - 0.6 * mid));
  // a glint of the window on the crisp tops
  const r = reflect(d, n);
  c = add3(c, hx('#e8f0ff'), 0.9 * smooth(0.9, 0.97, dot(r, FILL)));
  return c;
}

function shadeButter(n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(n, d));
  // its top pale, its sides a deeper butter yellow, softened where it melts
  const top = dot(n, WN);
  let c: RGB = lerp3(hx('#e8b440'), hx('#fff0a0'), smooth(0.2, 0.9, top));
  c = mul3(c, 0.85 + 0.25 * nv);
  c = add3(c, hx('#ff9a30'), 0.35 * (1 - nv));
  const r = reflect(d, n);
  c = add3(c, hx('#ffffff'), 1.6 * smooth(0.86, 0.95, dot(r, FILL)));
  c = add3(c, hx('#ffffff'), 0.8 * smooth(0.9, 0.97, dot(r, norm([0.3, -0.6, 0.7]))));
  return c;
}

/** The stand: white porcelain, a gold band on its rim; the waffle's gold pooled on it, the window's blue glint. */
function shadeStand(p: V3, n: V3, d: V3): RGB {
  const r = len2(p[0], p[1]);
  const [lit, s] = waffleLight(p, n, 0.4);
  let alb: RGB = hx('#e8e4dc');
  if (r > SR - 0.11 && r < SR - 0.085) alb = hx('#c89030');
  let c: RGB = [alb[0] * (0.18 + lit * 2.4), alb[1] * (0.2 + lit * 1.9), alb[2] * (0.28 + lit * 1.2)];
  c = add3(c, mul3(alb, 0.25), smooth(-0.2, 1, dot(n, FILL)));
  // the waffle's shadow under its front edge: a crisp dark crescent where it meets the porcelain
  const [u, v, nn] = toWaffle(p);
  if (Math.abs(u) < WS + 0.02 && v < -WS + 0.18 && v > -WS - 0.12 && nn < 0) c = mul3(c, 0.5 + 0.5 * smooth(-WS - 0.12, -WS + 0.1, v));
  const rr = reflect(d, n);
  c = add3(c, hx('#e0ecff'), 1.1 * smooth(0.9, 0.97, dot(rr, FILL)));
  c = add3(c, hx('#ffd890'), 0.6 * s * smooth(0.3, 1, dot(rr, norm([0, 0.6, 0.8]))));
  return c;
}

/** The knob: polished brass, the window's glint and the waffle's gold under it. */
function shadeKnob(n: V3, d: V3): RGB {
  const r = reflect(d, n);
  let c: RGB = lerp3(hx('#3a2410'), hx('#c08a38'), smooth(-0.6, 0.6, r[2]));
  c = add3(c, hx('#ffb040'), 0.8 * smooth(0, -0.8, n[2]));
  c = add3(c, hx('#e8f0ff'), 1.6 * smooth(0.88, 0.96, dot(r, FILL)));
  c = add3(c, hx('#3a5a9a'), 0.3 * smooth(0, 0.8, dot(n, FILL)));
  return c;
}

/** The ledge's top: walnut, its grain running across; the waffle's gold pooled round the stand, the cloche's lip
 *  throwing a hot ring of it round its foot; the stand's contact shadow. */
function shadeLedge(p: V3, d: V3): RGB {
  const x = p[0];
  const y = p[1];
  const g = fbm(x * 1.2, y * 14, 3);
  let alb: RGB = lerp3(hx('#3a2214'), hx('#7a4a2a'), g);
  if (Math.abs(Math.sin(y * 40 + 6 * fbm(x * 0.8, y * 3, 2))) > 0.95) alb = mul3(alb, 0.65);
  const n: V3 = [0, 0, 1];
  const [lit, s] = waffleLight(p, n, 0.3);
  let c: RGB = [alb[0] * (0.2 + lit * 2.4), alb[1] * (0.2 + lit * 2.0), alb[2] * (0.28 + lit * 1.4)];
  // the window's blue from the left
  c = add3(c, hx('#2a3c6a'), 0.4 * smooth(2.5, -2.5, x));
  // the varnish: the waffle's glare and the window in it
  const r = reflect(d, n);
  c = add3(c, hx('#ffb860'), 0.9 * s * smooth(0.4, 1, dot(r, norm([0, 0.7, 0.7]))));
  c = add3(c, hx('#fff0c8'), 0.6 * s * smooth(0.9, 0.99, dot(r, norm([0.05, 0.75, 0.66]))));
  c = add3(c, hx('#8aa8e0'), 0.35 * smooth(0.85, 0.97, dot(r, FILL)));
  // the stand's shadow under its rim, and the glass's caustic: a hot ring just outside the cloche's foot, at the front
  const rp = len2(x, y);
  c = mul3(c, 0.3 + 0.7 * smooth(SR - 0.05, SR + 0.12, rp));
  const ring = smooth(0.04, 0, Math.abs(rp - SR - 0.18)) * smooth(0.4, -0.8, y);
  // the planks' joint running along it
  if (Math.abs(y - 0.55) < 0.012) c = mul3(c, 0.4);
  c = add3(c, hx('#ffd070'), 0.55 * ring);
  return c;
}

/** The ledge's front lip: a rounded walnut edge, lit along its top by the waffle, and the counter's front below. */
function shadeLip(p: V3): RGB {
  const x = p[0];
  const z = p[2];
  const g = fbm(x * 1.5, z * 30, 2);
  let c: RGB = lerp3(hx('#2a1810'), hx('#5a3620'), g);
  const k = smooth(-LIP, 0, z);
  c = add3(c, hx('#ffb860'), 0.9 * k * k * Math.exp(-x * x * 0.5));
  if (z > -0.018) c = add3(c, hx('#ffe0a0'), 0.5 + 0.5 * Math.exp(-x * x * 0.4));
  c = add3(c, hx('#3a4c7a'), 0.3 * smooth(1, -3, x));
  return c;
}
/** The counter's front under the ledge: dark painted panels with a moulding, the waffle's warmth falling down them,
 *  the window's blue at the left. */
function shadeFront(p: V3): RGB {
  const x = p[0];
  const z = p[2];
  const g = fbm(x * 1.4, z * 24, 2);
  let c: RGB = lerp3(hx('#24160e'), hx('#3e2818'), g);
  // a moulding under the lip: a rounded bead lit along its top, a dark groove under it
  const m = z + LIP + 0.03;
  if (m < 0.012 && m > -0.035) c = lerp3(hx('#6a4228'), hx('#2a180e'), smooth(0.012, -0.035, m));
  if (m < -0.035 && m > -0.05) c = hx('#0e0806');
  // the panels' joints
  const px = ((x + 10) % 1.3) - 0.65;
  if (Math.abs(px) < 0.012 && m < -0.05) c = hx('#0e0806');
  c = add3(c, hx('#ff9a40'), 0.55 * Math.exp(-x * x * 0.35) * smooth(-0.5, -LIP, z));
  c = add3(c, hx('#2a4070'), 0.3 * smooth(0, -3, x));
  return c;
}

function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 0) return hi === ID_WAFFLE || hi === ID_POCKET ? 3.6 : hi >= ID_LEDGE ? 0 : 3;
  if (lo === ID_WAFFLE && hi === ID_POCKET) return 1.3;
  if (lo <= ID_BUTTER && (hi === ID_BUTTER || hi === ID_POCKET)) return 2.2;
  if (hi >= ID_LEDGE && lo >= ID_LEDGE) return 1.8;
  if (lo === ID_WAFFLE) return 3.2;
  return 2.4;
}

/** Which card pixels show the waffle, the butter or the stand (written as they're traced): the glass's back wall
 *  isn't seen through them. */
const SOLID_MASK = new Uint8Array(W * H);
const markSolid = (x: number, y: number): void => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  if (i >= 0 && i < W && j >= 0 && j < H) SOLID_MASK[j * W + i] = 1;
};

function paintSolids(ctx: Ctx): void {
  SOLID_MASK.fill(0);
  const sample = (x: number, y: number): Sample | null => {
    const d = CAM.ray(x, y);
    // the planes: the ledge's top, its front lip, the counter's front under it
    let tp = 1e9;
    let pid = 0;
    if (d[2] < 0) {
      const t = -EYE[2] / d[2];
      const py = EYE[1] + d[1] * t;
      if (py > LF && py < LB) {
        tp = t;
        pid = ID_LEDGE;
      }
    }
    if (d[1] > 0 && !pid) {
      const t = (LF - EYE[1]) / d[1];
      const pz = EYE[2] + d[2] * t;
      if (pz < 0) {
        tp = t;
        pid = pz > -LIP ? ID_LIP : ID_FRONT;
      }
    }
    const [t0, t1] = hitSphere([0, 0, 0.5], 1.35, d);
    const [k0] = hitSphere(KNOB, 0.16, d);
    if (t1 > 0 || k0 > 0) {
      const from = Math.min(t1 > 0 ? t0 : 99, k0 > 0 ? k0 : 99);
      const t = march(sdf, EYE, d, from, Math.min(tp, 12), 0.001, 120);
      if (t > 0) {
        const p = addV(EYE, d, t);
        const n = normalAt(sdf, p, 0.0012);
        const dw = waffleD(p);
        const db = butterD(p);
        const ds = standD(p);
        const dk = knobD(p);
        const m = Math.min(dw, db, ds, dk);
        if (m !== dk) markSolid(x, y);
        if (m === dk) return { id: ID_KNOB, c: shadeKnob(n, d) };
        if (m === db) return { id: ID_BUTTER, c: shadeButter(n, d) };
        if (m === dw) return { id: pocketAt(p, n) ? ID_POCKET : ID_WAFFLE, c: shadeWaffle(p, n, d) };
        return { id: ID_STAND, c: shadeStand(p, n, d) };
      }
    }
    if (!pid) return null;
    const p = addV(EYE, d, tp);
    if (pid === ID_LEDGE) return { id: pid, c: shadeLedge(p, d) };
    if (pid === ID_LIP) return { id: pid, c: shadeLip(p) };
    return { id: pid, c: shadeFront(p) };
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 3, sample, inkW, hex(INK), 120);
}

// ——— the glass ———

/** The cloche's glass at a pixel: [the front surface's point and normal, the back's], or null off it. */
function domeAt(x: number, y: number): { d: V3; pf: V3; nf: V3; pb: V3; nb: V3; front: boolean; back: boolean } | null {
  const d = CAM.ray(x, y);
  const [t0, t1] = hitDome(d);
  if (t1 < 0) return null;
  const pf = addV(EYE, d, t0);
  const pb = addV(EYE, d, t1);
  const front = pf[2] > GZ;
  const back = pb[2] > GZ;
  if (!front && !back) return null;
  return { d, pf, nf: domeN(pf), pb, nb: domeN(pb), front, back };
}

/** The glass's body: a cool tint, deeper towards its edges where the light goes through more glass. */
function glassTint(x: number, y: number, o: Float32Array): void {
  const g = domeAt(x, y);
  if (!g || !g.front) return;
  const nv = Math.max(0, -dot(g.d, g.nf));
  const edge = 1 - nv;
  put(o, hx('#0c1e2c'), 0.12 + 0.55 * edge ** 3);
}

/** The glass's light (added): the window's panes and a hard band in its front, a bright rim at its silhouette, the
 *  waffle's gold on its inner back wall and round its lip, a hot spot. */
function glassLight(x: number, y: number, o: Float32Array): void {
  const g = domeAt(x, y);
  if (!g) return;
  let c: RGB = [0, 0, 0];
  if (g.back && !SOLID_MASK[Math.floor(y) * W + Math.floor(x)]) {
    // the inner back wall, lit by the waffle in front of it: gold, hottest low down near the lip
    const [lit] = waffleLight(g.pb, mul3(g.nb, -1) as V3, 0.2);
    c = add3(c, hx('#ff9a30'), 0.22 * lit);
    c = add3(c, hx('#ffc060'), 0.45 * smooth(GZ + 0.14, GZ, g.pb[2]) * Math.min(1, 0.4 + lit));
  }
  if (g.front) {
    const nv = Math.max(0, -dot(g.d, g.nf));
    const edge = 1 - nv;
    const r = reflect(g.d, g.nf);
    // the window: its panes reflected on the left, crisp, a dark bar between them
    if (r[0] < -0.5 && r[0] > -0.74 && r[2] > 0.12 && r[2] < 0.55) {
      const bar = Math.abs(r[2] - 0.33) < 0.025 || Math.abs(r[0] + 0.62) < 0.018;
      if (!bar) c = add3(c, hx('#8ab4f0'), 0.12 + 0.12 * smooth(0.12, 0.55, r[2]));
    }
    // the hard highlight band: a long vertical streak down the left of the front, a thin one beside it
    const az = Math.atan2(g.nf[0], -g.nf[1]);
    const up = g.nf[2];
    if (up < 0.82) {
      // the bands follow the dome's curve, taper to points at their ends and are crisp along their sides
      const ends = smooth(0.82, 0.6, up) * smooth(0.04, 0.3, up);
      const wide = 0.045 * ends;
      c = add3(c, hx('#ffffff'), 0.85 * ends * smooth(wide, wide * 0.6, Math.abs(az + 0.675)));
      c = add3(c, hx('#ffffff'), 0.5 * ends * smooth(0.014 * ends, 0.008 * ends, Math.abs(az + 0.545)));
      // a warm band on the right, the waffle's glow caught in the glass
      if (az > 0.58 && az < 0.66) c = add3(c, hx('#ffc060'), 0.4 * smooth(0.8, 0.5, up));
    }
    // the rim: a bright line along the silhouette (blue-white on the window's side, gold on the other)
    const rim = smooth(0.82, 0.92, edge) * smooth(1.0, 0.97, edge);
    c = add3(c, lerp3(hx('#c8dcff'), hx('#ffc870'), smooth(-0.4, 0.5, g.nf[0])), 1.6 * rim);
    // the ceiling's cool sheen on its crown, and a crisp arc of light along its top left
    c = add3(c, hx('#6a8ab8'), 0.16 * smooth(0.55, 0.95, g.nf[2]));
    const arcK = smooth(-0.62, -0.42, g.nf[0]) * smooth(-0.05, -0.25, g.nf[0]);
    c = add3(c, hx('#ffffff'), 0.7 * arcK * smooth(0.018, 0.008, Math.abs(g.nf[2] - 0.7)));
    // the lip: the glass thick at its foot, a bright band of the waffle's gold and a hard white line
    const lip = smooth(GZ + 0.09, GZ + 0.02, g.pf[2]);
    c = add3(c, hx('#ffb850'), 0.55 * lip);
    if (g.pf[2] < GZ + 0.035) c = add3(c, hx('#fff4d8'), 0.9);
  }
  put(o, c, 1);
}

// ——— the café behind ———

/** The window onto the street (card units). */
const WIN = { x0: -4, x1: 146, y0: 18, y1: 188 };
const DADO = 104;
const TILE_TOP = 112;

function cafePx(x: number, y: number, o: Float32Array): void {
  let c: RGB;
  const dl = Math.hypot(x - LX, (y - LY) * 1.2);
  const warm = Math.exp(-dl / 105);
  const reach = Math.exp(-dl / 190);
  if (x > WIN.x0 && x < WIN.x1 && y > WIN.y0 && y < WIN.y1) {
    // the street at night: deep blue, the building opposite with a few lit windows, a lamp's head and its halo
    const t = (y - WIN.y0) / (WIN.y1 - WIN.y0);
    c = lerp3(hx('#1c3c70'), hx('#3a64a8'), t);
    // the building opposite: brick-dark, its windows
    if (y > 46 + 12 * fbm(x * 0.05, 1, 1)) {
      c = lerp3(hx('#1a2440'), hx('#24304e'), fbm(x * 0.1, y * 0.1, 2));
      const wx = (x + 200) % 30;
      const wy = (y + 2) % 34;
      if (wx > 8 && wx < 22 && wy > 8 && wy < 26) c = hash(Math.floor((x + 200) / 30), Math.floor((y + 2) / 34)) > 0.55 ? hx('#f0c878') : hx('#2a3a5a');
    }
    // the pavement and the kerb at the bottom, wet, the lamp in it
    if (y > 160) c = lerp3(hx('#2a3c60'), hx('#4a6490'), fbm(x * 0.1, y * 0.4, 2));
    // the lamp: a head on a post at the right of the window, its cool halo
    const lh = Math.hypot(x - 34, y - 58);
    c = add3(c, hx('#a8c8ff'), 0.55 * Math.exp(-lh / 22));
    if (Math.abs(x - 36) < 2.2 && y > 62) c = hx('#0e1628');
    if (lh < 7) c = hx('#f0f6ff');
    // the panes' frame: a crossbar and a mullion, dark, lit gold on the edges towards the waffle
    if (Math.abs(x - 104) < 3.5 || Math.abs(y - 100) < 3.5) c = lerp3(hx('#141210'), hx('#3a2a1c'), smooth(-3.5, 3.5, x - 104));
    // a streak of the room's gold on the glass
    if (Math.abs(x - y * 0.4 - 60) < 3) c = add3(c, hx('#ffb060'), 0.18);
  } else {
    if (y < DADO) {
      // the plaster above: a deep teal, brushed
      c = lerp3(hx('#0a1c1e'), hx('#14302e'), fbm(x * 0.02, y * 0.05, 3));
      c = add3(c, hx('#2a5a54'), 0.12 * (fbm(x * 0.006 + y * 0.004, y * 0.04, 2) - 0.4));
      c = mul3(c, 0.7 + 1.2 * reach);
    } else if (y < TILE_TOP) {
      // the dado rail: a rounded wooden moulding
      const k = (y - DADO) / (TILE_TOP - DADO);
      c = lerp3(hx('#5a3820'), hx('#2a1810'), k);
      if (k < 0.25) c = add3(c, hx('#ffc070'), 0.4 + 0.6 * warm);
    } else {
      // cream metro tiles, bevelled: each lit along its top and left, dark along its bottom, the grout between
      const th = 13;
      const tw = 26;
      const row = Math.floor((y - TILE_TOP) / th);
      const tx = (x + (row % 2) * tw * 0.5) / tw;
      const fx = tx - Math.floor(tx);
      const fy = (y - TILE_TOP) / th - row;
      const t = hash(Math.floor(tx), row);
      c = lerp3(hx('#a8a088'), hx('#c8c0a4'), 0.5 * t + 0.5 * fbm(x * 0.05, y * 0.05, 2));
      // warmer course by course towards the waffle
      c = lerp3(c, hx('#f0c888'), 0.6 * warm);
      if (fy < 0.16 || fx < 0.07) c = add3(c, hx('#ffffff'), 0.25);
      if (fy > 0.82 || fx > 0.94) c = mul3(c, 0.62);
      if (fy > 0.92 || fx > 0.975) c = hx('#24201c');
      // each tile's glaze: the waffle's glare caught in it
      c = add3(c, hx('#ffd890'), 0.6 * warm * smooth(0.3, 0.05, Math.abs(fy - 0.3)) * smooth(0.1, 0.4, fx) * smooth(0.95, 0.6, fx));
      c = mul3(c, 0.14 + 0.75 * reach);
    }
    // the window's casing round it
    if (x > WIN.x0 - 10 && x < WIN.x1 + 10 && y > WIN.y0 - 10 && y < WIN.y1 + 8) {
      c = lerp3(hx('#2a1c14'), hx('#4a3020'), fbm(x * 0.3, y * 0.05, 1));
      if (x > WIN.x1 + 6 || y < WIN.y0 - 6) c = add3(c, hx('#ffb060'), 0.3 + 0.5 * warm);
    }
    // the street's blue spilling onto the wall beside the window
    c = add3(c, hx('#3a5a9a'), 0.3 * Math.exp(-Math.max(0, x - WIN.x1) / 50) * smooth(WIN.y0, WIN.y1, y));
  }
  // the waffle's warmth carried into the room round it
  c = add3(c, hx('#ff9a3a'), 0.6 * warm);
  c = add3(c, hx('#6a3a1a'), 0.25 * reach);
  put(o, c);
}

/** The wall clock, upper right: a brass bezel, a cream face, its hands at ten to midnight; the waffle's gold on the
 *  bezel's lower left. */
function clock(ctx: Ctx): void {
  const x = 470;
  const y = 50;
  const r = 27;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  const bg = ctx.createLinearGradient(x - r, y + r, x + r, y - r);
  bg.addColorStop(0, '#ffc060');
  bg.addColorStop(0.45, '#8a5a24');
  bg.addColorStop(1, '#3a2410');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r - 6, 0, TAU);
  const fg = ctx.createRadialGradient(x - 8, y + 8, 2, x, y, r);
  fg.addColorStop(0, '#d8c8a0');
  fg.addColorStop(1, '#8a7a5a');
  ctx.fillStyle = fg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = '#2a1e14';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.lineWidth = i % 3 ? 1.2 : 2.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.lineTo(x + Math.cos(a) * (r - 12), y + Math.sin(a) * (r - 12));
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  const hand = (a: number, l: number, w: number): void => {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l);
    ctx.stroke();
  };
  ctx.strokeStyle = '#140c08';
  hand(-0.06 * TAU * 0.5 - 0.06, 12, 3.2);
  hand(-(10 / 60) * TAU, 17, 2);
  ctx.fillStyle = '#140c08';
  ctx.beginPath();
  ctx.arc(x, y, 2.4, 0, TAU);
  ctx.fill();
  // the glass over the face: one hard glint
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r - 10, Math.PI * 1.15, Math.PI * 1.45);
  ctx.stroke();
  ctx.restore();
}

/** The chairs up on the tables: a bentwood chair upside down on each table's top, its legs in the air; crisp dark
 *  silhouettes, rimmed gold on the side towards the waffle and blue on the window's side. */
function chairs(ctx: Ctx): void {
  const one = (x: number, top: number, s: number, flip: number): void => {
    const warmSide = x < LX ? 1 : -1;
    const path = (): void => {
      ctx.beginPath();
      // the table's top and its pedestal
      ctx.moveTo(x - 60 * s, top);
      ctx.lineTo(x + 60 * s, top);
      ctx.moveTo(x, top);
      ctx.lineTo(x, top + 60 * s);
      ctx.moveTo(x - 24 * s, top + 60 * s);
      ctx.lineTo(x + 24 * s, top + 60 * s);
      // the seat on it, upside down; its four legs splayed up
      ctx.moveTo(x - 34 * s, top - 6 * s);
      ctx.lineTo(x + 34 * s, top - 6 * s);
      for (const [bx, tx] of [
        [-28, -40],
        [-12, -16],
        [12, 18],
        [28, 42],
      ]) {
        ctx.moveTo(x + bx * s, top - 8 * s);
        ctx.lineTo(x + tx * s, top - 92 * s);
      }
      // the leg ring
      ctx.moveTo(x - 33 * s, top - 52 * s);
      ctx.lineTo(x + 34 * s, top - 52 * s);
      // the back's hoop hanging down past the table's edge
      ctx.moveTo(x + 30 * s * flip, top - 6 * s);
      ctx.bezierCurveTo(x + 56 * s * flip, top + 10 * s, x + 50 * s * flip, top + 50 * s, x + 30 * s * flip, top + 54 * s);
      ctx.bezierCurveTo(x + 12 * s * flip, top + 50 * s, x + 10 * s * flip, top + 20 * s, x + 14 * s * flip, top - 6 * s);
    };
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    path();
    ctx.strokeStyle = '#05080e';
    ctx.lineWidth = 9 * s;
    ctx.stroke();
    path();
    ctx.strokeStyle = '#221c18';
    ctx.lineWidth = 5.8 * s;
    ctx.stroke();
    // the rims: gold towards the waffle, blue from the window
    ctx.save();
    ctx.translate(warmSide * 1.8, -0.8);
    path();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,170,80,0.9)';
    ctx.lineWidth = 2.2 * s;
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(-warmSide * 1.8, -0.8);
    path();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(110,160,255,0.75)';
    ctx.lineWidth = 1.8 * s;
    ctx.stroke();
    ctx.restore();
  };
  ctx.save();
  one(52, 168, 0.95, 1);
  one(492, 172, 1, -1);
  ctx.restore();
}

// ——— the tag ———

/** The tag's string runs from the knob over the dome's shoulder to the tag hanging at its right. */
const [KX, KY] = CAM.proj(KNOB);
const TAG = { x: 398, y: 126, w: 72, h: 45, rot: 0.24 };
function tag(ctx: Ctx): void {
  ctx.save();
  // the string
  const hx0 = TAG.x - 30 * Math.cos(TAG.rot);
  const hy0 = TAG.y - 30 * Math.sin(TAG.rot) - 2;
  const str = (): void => {
    ctx.beginPath();
    ctx.moveTo(KX + 4, KY + 2);
    ctx.bezierCurveTo(KX + 60, KY + 4, hx0 - 30, hy0 - 40, hx0, hy0);
  };
  str();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  str();
  ctx.strokeStyle = '#e8d8b0';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.translate(TAG.x, TAG.y);
  ctx.rotate(TAG.rot);
  const w = TAG.w;
  const h = TAG.h;
  // its shadow on the wall behind, thrown away from the waffle
  ctx.fillStyle = 'rgba(10,6,4,0.45)';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 10, -h / 2 + 8, w, h, 6);
  ctx.fill();
  const shape = (): void => {
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 14, -h / 2);
    ctx.lineTo(w / 2 - 4, -h / 2);
    ctx.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + 4);
    ctx.lineTo(w / 2, h / 2 - 4);
    ctx.quadraticCurveTo(w / 2, h / 2, w / 2 - 4, h / 2);
    ctx.lineTo(-w / 2 + 14, h / 2);
    ctx.lineTo(-w / 2, 0);
    ctx.closePath();
  };
  // its card: cream, lit warm on the side towards the waffle, cooler away
  shape();
  const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, '#fff2cc');
  g.addColorStop(0.5, '#f4dcaa');
  g.addColorStop(1, '#b8a68a');
  ctx.fillStyle = g;
  ctx.fill();
  // a darker underside band (its thickness) and the ink
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,190,90,0.9)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 2, -1);
  ctx.lineTo(-w / 2 + 14, -h / 2 + 2);
  ctx.lineTo(w / 2 - 6, -h / 2 + 2);
  ctx.stroke();
  // the hole, ringed
  ctx.beginPath();
  ctx.arc(-w / 2 + 11, 0, 4, 0, TAU);
  ctx.fillStyle = '#c8a870';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-w / 2 + 11, 0, 1.8, 0, TAU);
  ctx.fillStyle = '#1a1208';
  ctx.fill();
  // the price: 20% in red, OFF under it; a dashed rule
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 21px Fredoka, sans-serif';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#5a0c08';
  ctx.strokeText('20%', 8, -8);
  ctx.fillStyle = '#d8241a';
  ctx.fillText('20%', 8, -8);
  ctx.font = '800 15px Fredoka, sans-serif';
  ctx.fillStyle = '#2a1a10';
  ctx.fillText('OFF', 8, 12);
  ctx.restore();
}

/** Crumbs on the stand round the waffle (day-old: it's been cut from), each a lit fleck. */
const CRUMBS: readonly (readonly [number, number, number])[] = [
  [-0.75, -0.55, 0.022],
  [-0.62, -0.72, 0.016],
  [0.7, -0.6, 0.02],
  [0.82, -0.4, 0.015],
  [-0.4, -0.86, 0.014],
];
function crumbs(ctx: Ctx): void {
  ctx.save();
  for (const [x, y, r] of CRUMBS) {
    const [sx, sy] = CAM.proj([x, y, ST + 0.01]);
    const pr = r * 125;
    ctx.beginPath();
    ctx.ellipse(sx, sy, pr * 1.3, pr, 0.3, 0, TAU);
    ctx.fillStyle = '#e09a40';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = '#fff0c0';
    ctx.beginPath();
    ctx.arc(sx - pr * 0.3, sy - pr * 0.3, pr * 0.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

const L = keyLight({ x: LX, y: LY, col: '#ffa83a', reach: 300, dark: '#0a141c', fill: '#2a4a6a', hot: '#fff4d8', rimCol: '#ffd890' });

export const DAYOLD_CARD: CardSceneSpec = {
  id: 'dayold',
  frame: 'window',
  motion: 'still',
  focus: { x: 300, y: 160, r: 125 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, cafePx);
        chairs(ctx);
        clock(ctx);
        L.surround(ctx, 0.62);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        paintSolids(ctx);
        crumbs(ctx);
        pixels(ctx, { x: 130, y: 40, w: 300, h: 210 }, glassTint);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        pixels(ctx, { x: 130, y: 40, w: 300, h: 210 }, glassLight, 2);
        ctx.restore();
        glowAt(ctx, LX, LY, 110, '#ffb040', 0.18);
        tag(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.16, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.36, 0.45),
};

registerCardScene(DAYOLD_CARD);
