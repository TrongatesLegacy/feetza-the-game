// Better Grip's card (Common: a still; Common batch 8's BG1, the grip tape, finished in batch 9). The card makes every
// hit land harder, so the picture is a grip being made better: in a racket stringer's workshop at night a pizza peel
// lies in the stringing machine's clamp like a racket, its handle half wrapped in fresh red grip tape, the spiral done
// from the butt to the middle, the roll hanging off the last wrap on its strip; the old tape, black and cracked, hangs
// in a loose coil on the clamp's post. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the bench lamp just out of frame up on the left, warm,
// its pool on the pegboard. The new tape's sheen is the brightest thing (a long hot streak down the handle's top, the
// overlap ridges lit). The counter-colour is the night's cool blue through a window off the right: its four panes
// thrown on the board low on the right, a cool rim on the edges facing it.
//
// Far to near: the pegboard wall with three rackets hanging on it (painted pixel by pixel as lit solids: a laminated
// wooden frame and a blue one in the lamp's pool, a silver one in the window's panes; strings over and under, wrapped
// handles, an ink edge, their shadows on the board); the peel's shadow; the peel, the clamp, the roll and the coil
// (traced pixel by pixel as solids with march.ts: the beech with its grain, the tape with its perforations and overlap
// ridges, polished steel mirroring the room, every edge inked). All still (a Common has no motion: the shop's pop on buy
// is shared code).
//
// Scale: the handle crosses about 65% of the frame on a rising diagonal; the blade's shoulder fills the top right
// corner.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, sub, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (`hex` parses its string on every call, and these run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0e0808';

const CAM = camera({ cx: 348, cy: 146, k: 660, pitch: (6 * Math.PI) / 180, dist: 9 });

// ——— the peel (world units: z up, y away from us) ———

/** The handle's axis: from its butt (A), rising to the right, to where it meets the blade (at LH along it). */
const A: V3 = [-3.35, 0, -1.25];
const AX = norm([1, 0.12, 0.42]);
const LH = 5.6;
/** Its radius, the butt's flare, the tape's thickness, the spiral's pitch and the tape's width (it overlaps the wrap
 *  before by the difference), where the winding starts and where it has got to. */
const RH = 0.43;
const TH = 0.035;
const PITCH = 0.4;
const S0 = 0.12;
const SEND = 2.95;
/** The handle's cross-section frame: E1 across it in the picture (up), E2 towards us. */
const E1 = norm(cross(AX, [0, -1, 0]));
const E2 = cross(AX, E1);

/** The blade: its half-width at full and its half-thickness; it widens from the shoulder over SH. */
const BW = 1.75;
const BT = 0.11;
const SH = 1.1;

/** A point in the handle's frame: along the axis, across (e1, up in the picture), towards us (e2), and its angle round
 *  the axis. */
function hframe(p: V3): [number, number, number, number] {
  const q = sub(p, A);
  const s = dot(q, AX);
  const u = dot(q, E1);
  const v = dot(q, E2);
  return [s, u, v, Math.atan2(v, u)];
}
/** Where a point round the handle is in the tape's spiral: its position across the wrap's band (0…PITCH) and whether
 *  the tape covers it. */
function spiral(s: number, th: number): [number, boolean] {
  const ph = s - (PITCH * th) / TAU;
  const u = ((ph % PITCH) + PITCH) % PITCH;
  return [u, s > S0 && ph < SEND];
}

/** The stringing machine's clamp: a V-yoke under the handle at SC along it, its post running down out of frame. */
const SC = 4.55;
const CLAMP = addV(A, AX, SC);
const POST_TOP: V3 = [CLAMP[0], CLAMP[1], CLAMP[2] - RH - 0.12];
const POST_BOT: V3 = [CLAMP[0] + 0.05, CLAMP[1], -4];

/** The roll: hanging below the wrap's end on the strip of tape that leaves the handle's underside. */
const LEAVE = addV(addV(A, AX, SEND - 0.05), E1, -(RH + TH));
const ROLL: V3 = [LEAVE[0] + 0.62, LEAVE[1] - 0.25, LEAVE[2] - 1.58];
const ROLL_R = 0.48;
const ROLL_CORE = 0.25;
const ROLL_HW = 0.2;
/** The roll's axis: turned three-quarters to us, so its face (the wound layers, the card core) shows. */
const RAX = norm([0.5, -0.85, 0.1]);

/** The old tape: three loose loops hung over the post below the clamp, each tipped its own way. */
const COIL: { c: V3; n: V3; r: number }[] = [
  { c: [POST_BOT[0] + 0.05, -0.1, -1.25], n: norm([0.25, 0.7, 0.75]), r: 0.58 },
  { c: [POST_BOT[0] + 0.3, -0.02, -1.42], n: norm([-0.45, 0.65, 0.65]), r: 0.66 },
  { c: [POST_BOT[0] + 0.05, 0.06, -1.58], n: norm([0.5, 0.55, 0.7]), r: 0.52 },
];

const seg = (p: V3, a: V3, b: V3): number => {
  const ab = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab)));
  const q = sub(p, addV(a, ab, t));
  return Math.hypot(q[0], q[1], q[2]);
};
const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
  return b + (a - b) * h - k * h * (1 - h);
};

/** The parts' distances: 1 the handle's wood, 2 the new tape, 3 the blade, 4 the strip, 5 the roll's tape, 6 the roll's
 *  core, 7 the clamp, 8 its rubber pads, 9 the old coil. */
const D: number[] = new Array(10).fill(9);
// (the fixed points of the strip and the clamp, worked out once)
const RT: V3 = [ROLL[0], ROLL[1], ROLL[2] + ROLL_R];
const STRIP = sub(RT, LEAVE);
const STRIP_LL = dot(STRIP, STRIP);
const STRIP_N = norm(STRIP);
const ARM_L = addV(addV(CLAMP, AX, -0.25), E1, -0.15);
const ARM_R = addV(addV(CLAMP, AX, 0.25), E1, -0.15);
const YOKE_L: V3 = [POST_TOP[0] - 0.5, POST_TOP[1] - 0.1, POST_TOP[2] + 0.35];
const YOKE_R: V3 = [POST_TOP[0] + 0.5, POST_TOP[1] - 0.1, POST_TOP[2] + 0.35];
const SCREW_A = addV(CLAMP, E1, RH + 0.08);
const SCREW_B = addV(CLAMP, E1, RH + 0.36);
const THUMB = addV(CLAMP, E1, RH + 0.42);
const HANDLE_END = addV(A, AX, LH);
const SCREW_MID = addV(CLAMP, E1, RH + 0.3);
function parts(p: V3): void {
  const [s, u, v, th] = hframe(p);
  const rq = Math.hypot(u, v);
  const flare = 1 + 0.16 * smooth(0.3, 0, s);
  const [, taped] = spiral(s, th);
  const handle = Math.max(rq - RH * flare, -s, s - LH);
  D[1] = taped ? 9 : handle;
  D[2] = taped ? Math.max(rq - RH * flare - TH, -s) : 9;
  // the blade: flat in the picture's plane, widening from the shoulder
  const bw = RH + (BW - RH) * smooth(LH, LH + SH, s);
  const blade = Math.max(Math.abs(u) - bw, Math.abs(v) - BT * smooth(LH - 0.2, LH + 0.6, s) - 0.02, LH - s);
  // (the handle's root swells into the blade at the shoulder and stops there; the blade's width grows faster than its
  // distance, so its distance is taken shorter to march safely past the shoulder's sides)
  D[3] = smin(blade * 0.6, Math.max(rq - RH, LH - 0.6 - s, s - LH - 0.3), 0.25);
  if (s < LH - 0.6) D[3] = Math.max(D[3], LH - 0.65 - s);
  // (each group of parts only where a point is near it; further off its bound stands for it)
  const rb = seg(p, LEAVE, ROLL) - ROLL_R - 0.3;
  if (rb > 0.25) D[4] = D[5] = D[6] = rb;
  else rollParts(p);
  const pb = seg(p, POST_TOP, POST_BOT) - 1.15;
  const sm = sub(p, SCREW_MID);
  const collar = Math.max(Math.abs(s - SC) - 0.17, rq - RH - 0.1, RH - 0.02 - rq);
  const cb = Math.min(pb, Math.hypot(sm[0], sm[1], sm[2]) - 0.55);
  if (cb > 0.25) {
    D[7] = Math.min(cb, collar);
    D[8] = D[9] = cb;
  } else clampParts(p, collar);
}
function rollParts(p: V3): void {
  // the strip: a flat ribbon from the handle's underside down to the roll's top
  const t = Math.max(0, Math.min(1, dot(sub(p, LEAVE), STRIP) / STRIP_LL));
  const q = sub(p, addV(LEAVE, STRIP, t));
  // (it twists from the handle's line to the roll's on the way down)
  const tw = norm([AX[0] + (RAX[0] - AX[0]) * t, AX[1] + (RAX[1] - AX[1]) * t, AX[2] + (RAX[2] - AX[2]) * t]);
  const across = dot(q, tw);
  const thick = dot(q, norm(cross(STRIP, tw)));
  const past = Math.abs(dot(q, STRIP_N));
  D[4] = Math.max(Math.abs(across) - ROLL_HW, Math.abs(thick) - 0.018, past);
  // the roll: its axis along the handle's, its tape wound round a card core
  const r: V3 = sub(p, ROLL);
  const ra = dot(r, RAX);
  const rr = Math.hypot(r[0] - RAX[0] * ra, r[1] - RAX[1] * ra, r[2] - RAX[2] * ra);
  const slab = Math.abs(ra) - ROLL_HW;
  D[5] = Math.max(rr - ROLL_R, ROLL_CORE + 0.04 - rr, slab);
  D[6] = Math.max(rr - ROLL_CORE - 0.04, ROLL_CORE - 0.04 - rr, slab - 0.01);
}
function clampParts(p: V3, collar: number): void {
  // the clamp: a V-yoke's two arms under the handle, the post, a locking knob
  const armL = seg(p, POST_TOP, ARM_L);
  const armR = seg(p, POST_TOP, ARM_R);
  const yoke = Math.min(seg(p, POST_TOP, YOKE_L), seg(p, POST_TOP, YOKE_R)) - 0.09;
  const post = seg(p, POST_TOP, POST_BOT) - 0.15;
  const knob = Math.hypot(p[0] - POST_TOP[0] - 0.26, p[1] - POST_TOP[1] + 0.18, p[2] - POST_TOP[2] + 0.45) - 0.15;
  // the clamp's jaw: a steel collar round the handle (collar), a thumbscrew on its top
  const screw = seg(p, SCREW_A, SCREW_B) - 0.07;
  const tq = sub(p, THUMB);
  const thumb = Math.max(Math.hypot(tq[0], tq[1], tq[2]) - 0.2, Math.abs(dot(tq, E1)) - 0.06);
  D[7] = Math.min(yoke, post, knob, Math.min(armL, armR) - 0.06, collar, screw, thumb);
  D[8] = Math.min(Math.hypot(p[0] - POST_TOP[0] + 0.42, p[1] - POST_TOP[1] + 0.1, p[2] - POST_TOP[2] - 0.32), Math.hypot(p[0] - POST_TOP[0] - 0.42, p[1] - POST_TOP[1] + 0.1, p[2] - POST_TOP[2] - 0.32)) - 0.13;
  // the old coil: flat loops (a ribbon's section swept round a circle)
  let coil = 9;
  for (const k of COIL) {
    const w = sub(p, k.c);
    const h = dot(w, k.n);
    const pr = Math.hypot(w[0] - k.n[0] * h, w[1] - k.n[1] * h, w[2] - k.n[2] * h);
    coil = Math.min(coil, Math.max(Math.abs(pr - k.r) - 0.022, Math.abs(h) - 0.12));
  }
  D[9] = coil;
}
const IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
/** Bounds round the parts (each holds its parts whole, so the distance to it never overshoots): the handle's capsule,
 *  the thumbscrew's ball, the blade's slab, the roll and its strip, the clamp's post and the coil. Far from all of
 *  them, march by them alone. */
function bound(p: V3): number {
  const [s, u, v] = hframe(p);
  const bx = Math.max(LH - 0.9 - s, s - LH - 3.6);
  const by = Math.abs(u) - BW - 0.1;
  const bz = Math.abs(v) - 0.3;
  const blade = Math.hypot(Math.max(bx, 0), Math.max(by, 0), Math.max(bz, 0)) + Math.min(Math.max(bx, by, bz), 0);
  const sm = sub(p, SCREW_MID);
  return Math.min(seg(p, A, HANDLE_END) - RH * 1.16 - 0.2, Math.hypot(sm[0], sm[1], sm[2]) - 0.55, blade, seg(p, LEAVE, ROLL) - ROLL_R - 0.3, seg(p, POST_TOP, POST_BOT) - 1.15);
}
function sdf(p: V3): number {
  const b = bound(p);
  if (b > 0.25) return b;
  parts(p);
  let m = 9;
  for (const i of IDS) m = Math.min(m, D[i]);
  return m;
}
function partAt(p: V3): number {
  parts(p);
  let m = 9;
  let id = 0;
  for (const i of IDS) {
    if (D[i] < m) {
      m = D[i];
      id = i;
    }
  }
  return id;
}

// ——— the light ———

/** The bench lamp (towards it: up, left, towards us), warm; the night's cool rim from the right and behind. */
const KEY = norm([-0.28, -0.5, 0.82]);
/** The lamp's place (world units), for its falloff: the near end of the handle gets the most of it. */
const LAMP: V3 = [-3.2, -3.5, 4.2];
const RIM = norm([0.85, 0.2, -0.3]);
const KEY_C = hx('#ffc27a');
const FILL_C = hx('#3a3050');
const RIM_C = hx('#8abcff');

const L = keyLight({ x: -60, y: -40, col: '#ffaa50', reach: 560, dark: '#120a0c', fill: '#3a2a3a', hot: '#fff0d0', rimCol: '#ffd8a0' });

/** A lit surface: the key with a firm terminator, the fill in its shade, the cool rim on the far edge; `gloss` the
 *  sheen's strength and `tight` its tightness. */
function lit(alb: RGB, n: V3, d: V3, gloss: number, tight: number, p: V3): RGB {
  const view: V3 = [-d[0], -d[1], -d[2]];
  const nl = dot(n, KEY);
  // the lamp is near: it falls off along the peel, strongest at the butt
  const dl = Math.hypot(p[0] - LAMP[0], p[1] - LAMP[1], p[2] - LAMP[2]);
  const fall = Math.max(0.75, 1.5 / (1 + (dl / 8) ** 2));
  const key = (smooth(-0.08, 0.3, nl) * 0.75 + 0.5 * Math.max(0, nl)) * fall;
  let c: RGB = [(alb[0] * KEY_C[0] * key * 1.5) / 255, (alb[1] * KEY_C[1] * key * 1.5) / 255, (alb[2] * KEY_C[2] * key * 1.5) / 255];
  c = add3(c, [(alb[0] * FILL_C[0]) / 255, (alb[1] * FILL_C[1]) / 255, (alb[2] * FILL_C[2]) / 255], 0.4);
  const nv = Math.max(0, dot(n, view));
  c = add3(c, RIM_C, 1.6 * (1 - nv) ** 1.6 * smooth(0, 0.4, dot(n, RIM)));
  // the lamp's warm bounce off the board below, up into the undersides
  c = add3(c, [(alb[0] * 0xa0) / 255, (alb[1] * 0x60) / 255, (alb[2] * 0x30) / 255], 0.3 * Math.max(0, -n[2]));
  const r = reflect(d, n);
  const rk = Math.max(0, dot(r, KEY));
  c = add3(c, hx('#ffe8c8'), fall * gloss * (0.35 * rk ** (tight / 5) + 1.4 * rk ** tight));
  return c;
}

// ——— the shading ———

function shade(id: number, p: V3, n0: V3, d: V3): RGB {
  const [s, u, v, th] = hframe(p);
  if (id === 2) {
    // the new tape: glossy red, perforated in rows, each wrap's edge standing proud over the one before (a dark step
    // under it, a lit lip on it)
    const [w] = spiral(s, th);
    let n = n0;
    // the overlap's step: the band's leading edge rolls up
    const lip = smooth(0.06, 0.0, w);
    n = norm(addV(n, AX, -0.9 * lip));
    let c = lit(hx('#d81c26'), n, d, 1.5, 40, p);
    // the perforations: little holes in rows along the tape
    const along = (th * RH) / 0.1;
    const acr = (w - 0.06) / 0.1;
    const hu = along - Math.round(along);
    const hv = acr - Math.round(acr);
    if (w > 0.08 && w < PITCH - 0.03 && Math.hypot(hu, hv * 1.2) < 0.22) c = mul3(c, 0.45);
    // its fine embossed grain
    c = mul3(c, 0.9 + 0.14 * fbm(along * 3, acr * 3, 2));
    // the step's shadow just behind each edge
    if (w > PITCH - 0.04) c = mul3(c, 0.45);
    if (w < 0.025) c = add3(c, hx('#ff9a80'), 0.4);
    return c;
  }
  if (id === 1 || id === 3) {
    // beech: its grain along the handle and the blade, a varnish's sheen; the blade's face darker towards its middle
    // where years of bakes have browned it
    const g = fbm(s * 1.2, (id === 1 ? th * 2 : u * 3) + 5, 3);
    const streak = fbm(s * 0.4, (id === 1 ? th * 9 : u * 14) + 2, 2);
    let alb = lerp3(hx('#c08448'), hx('#e0b070'), g);
    alb = mul3(alb, 0.82 + 0.3 * smooth(0.3, 0.7, streak));
    // the grain's lines: late wood in thin dark bands along the length, wandering a little, closer where the handle
    // turns away
    const a0 = id === 1 ? th * RH : u;
    const gl = a0 / 0.085 + 2.4 * fbm(s * 0.32 + 3, a0 * 0.5 + 1, 2) + s * 0.06;
    const gf = gl - Math.floor(gl);
    alb = lerp3(alb, hx('#6a3816'), 0.55 * smooth(0.0, 0.08, gf) * smooth(0.34, 0.18, gf));
    // and a few long darker streaks (the ray flecks of beech)
    alb = mul3(alb, 1 - 0.18 * smooth(0.62, 0.7, fbm(s * 2.2, a0 * 30 + 4, 2)));
    if (id === 3) alb = mul3(lerp3(alb, hx('#7a4a22'), 0.25 * smooth(LH + 1.2, LH + 2.6, s) * smooth(1.4, 0.4, Math.abs(u))), 0.82 + 0.25 * smooth(0.35, 0.65, fbm(s * 0.6, u * 18, 2)));
    // (the blade, further from the lamp, lifted so the peel's face reads beyond the shoulder)
    let c = lit(id === 3 ? mul3(alb, 1.25) : alb, n0, d, id === 1 ? 1.0 : 0.5, id === 1 ? 24 : 30, p);
    // the blade's edge: a bevel catching the lamp
    if (id === 3 && Math.abs(v) < BT && Math.abs(u) > 0.5) c = add3(c, hx('#ffd8a0'), 0.2);
    // the blade's lamp-side edges rimmed warm
    if (id === 3) c = add3(c, hx('#ffd8a0'), 0.9 * (1 - Math.max(0, -dot(n0, d))) ** 2 * smooth(0, 0.4, dot(n0, KEY)));
    return c;
  }
  if (id === 4 || id === 5) {
    // the strip and the roll: the same red; the roll's side face shows its wound layers as rings
    let c = lit(hx('#c81a24'), n0, d, 0.6, 40, p);
    if (id === 5) {
      const r = sub(p, ROLL);
      const ra = dot(r, RAX);
      if (Math.abs(Math.abs(ra) - ROLL_HW) < 0.02) {
        const rr = Math.hypot(r[0] - RAX[0] * ra, r[1] - RAX[1] * ra, r[2] - RAX[2] * ra);
        c = mul3(c, 0.7 + 0.3 * Math.sin(rr * 120));
      }
    }
    return c;
  }
  if (id === 6) return lit(hx('#d8c8a0'), n0, d, 0.1, 10, p);
  if (id === 7 || id === 8) {
    // the clamp: dark blued steel (a hard sheen) and black rubber pads
    if (id === 8) return lit(hx('#1a1616'), n0, d, 0.25, 12, p);
    // (polished steel: dark in itself, the room in its mirror: the lamp-lit board above, the dark floor below, the
    // window's blue to the right, the lamp's hot streak)
    let c = lit(hx('#4a505c'), n0, d, 2.2, 50, p);
    const r = reflect(d, n0);
    c = add3(c, hx('#b07848'), 0.55 * smooth(-0.1, 0.5, r[2]) * smooth(0.3, -0.4, r[0]));
    c = add3(c, hx('#6a9ae8'), 0.7 * smooth(0.1, 0.7, r[0]));
    c = add3(c, hx('#5a6a90'), 0.25 * Math.max(0, -n0[2]));
    return c;
  }
  // the old tape: black, its gloss gone to a dull sheen, cracked straight across every little way (pale lines with a
  // dark gap), its edges frayed lighter
  let c = lit(hx('#201e24'), n0, d, 1.6, 30, p);
  // (a warm rim on its lamp side, so the black reads off the dark)
  c = add3(c, KEY_C, 0.7 * (1 - Math.max(0, -dot(n0, d))) ** 2 * smooth(0, 0.5, dot(n0, KEY)));
  let k = COIL[0];
  let best = 9;
  for (const q of COIL) {
    const dd = Math.abs(Math.hypot(...sub(p, q.c)) - q.r);
    if (dd < best) {
      best = dd;
      k = q;
    }
  }
  const w = sub(p, k.c);
  const ang = Math.atan2(dot(w, norm(cross(k.n, [0, 0, 1]))), w[2]);
  // (irregular: some stretches crazed, some whole, each crack jagged across the tape)
  const ct = (ang * k.r) / 0.22 + 1.4 * fbm(ang * 2 + k.r * 7, dot(w, k.n) * 20, 2);
  const seg0 = Math.floor(ct);
  const f = ct - seg0;
  if (hash(seg0, Math.round(k.r * 100)) > 0.45) {
    if (f < 0.06) c = add3(c, hx('#f0e4dc'), 1.25);
    else if (f < 0.1) c = mul3(c, 0.3);
  }
  return c;
}

function inkW(a: number, b: number): number {
  const hero = (i: number): boolean => i >= 1 && i <= 6;
  if (!a || !b) return hero(a || b) ? 3.6 : 2.6;
  if ((a === 1 && b === 2) || (a === 2 && b === 1)) return 2;
  if (hero(a) && hero(b)) return 1.6;
  return 1.8;
}

function paintPeel(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 5, 14, 0.005, 90);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    const id = partAt(p);
    // (on the handle's and the tape's round, past the butt's flare and short of the blade, the normal is the radius)
    let n: V3;
    const [s, u, v] = hframe(p);
    if ((id === 1 || id === 2) && s > 0.35 && s < LH - 0.9) n = norm([E1[0] * u + E2[0] * v, E1[1] * u + E2[1] * v, E1[2] * u + E2[2] * v]);
    else n = normalAt(sdf, p);
    return { id, c: shade(id, p, n, d) };
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 110);
}

// ——— the workshop ———

/** The lamp's pool on the pegboard: a warm oval with a firm edge (the shade's rim), hottest towards the lamp. 0…1. */
function poolAt(x: number, y: number): number {
  const pe = Math.hypot((x - 130) / 300, (y - 30) / 290);
  const pool = 1 - smooth(0.9, 1.0, pe);
  const hot = Math.exp(-((Math.hypot(x + 10, y + 10) / 250) ** 2));
  return pool * (0.55 + 0.75 * hot);
}
/** The night's light through the window off the right: a cool patch of four panes thrown down-left on the board, its
 *  glazing bars dark. 0…1. */
function moonAt(x: number, y: number): number {
  const u = (x - 372 + (y - 120) * 0.32) / 196;
  const v = (y - 128) / 182;
  const edge = smooth(-0.01, 0.01, u) * smooth(1.01, 0.99, u) * smooth(-0.01, 0.01, v) * smooth(1.01, 0.99, v);
  const bars = smooth(0.024, 0.04, Math.abs(u - 0.5)) * smooth(0.024, 0.04, Math.abs(v - 0.5));
  return edge * bars * (0.75 + 0.25 * v);
}

/** A racket hanging on the board: where it is, how it's turned and sized, its frame's colours (base, a stripe) and its
 *  handle's wrap. */
interface Racket {
  x: number;
  y: number;
  cos: number;
  sin: number;
  k: number;
  frame: RGB;
  stripe: RGB;
  wrap: RGB;
  wood: boolean;
}
const racketOf = (x: number, y: number, rot: number, k: number, frame: string, stripe: string, wrap: string, wood = false): Racket => ({
  x,
  y,
  cos: Math.cos(rot),
  sin: Math.sin(rot),
  k,
  frame: hex(frame),
  stripe: hex(stripe),
  wrap: hex(wrap),
  wood,
});
/** An old laminated wooden one, a blue one (the card's cool note in the lamp's warm), and a silver one in the window's
 *  light low on the right. */
const RACKETS: Racket[] = [
  racketOf(74, 70, -0.35, 1.02, '#94683e', '#4a2814', '#5a3020', true),
  racketOf(192, 52, 0.18, 0.95, '#2a6ae0', '#f4f4f0', '#f0ece4'),
  racketOf(490, 226, 0.42, 0.95, '#e0e6f0', '#e0302a', '#22222a'),
];
const RA = 44;
const RB = 58;
/** The frame's half-thickness, the throat's and the handle's, and the ink's width (local units). */
const RHW = 5.2;
const INK_W = 1.7;

/** A capsule's distance from (x, y) and the across direction (unit) at the nearest point. */
function capsule(x: number, y: number, ax: number, ay: number, bx: number, by: number): [number, number, number] {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  const qx = x - ax - dx * t;
  const qy = y - ay - dy * t;
  const l = Math.hypot(qx, qy) || 1e-6;
  return [l, qx / l, qy / l];
}

/** What of a racket is at a point of the board: its part (0 none, 1 the frame, 2 the throat, 3 the handle, 4 a string,
 *  5 ink), across the part (-1…1) and the across direction in the board's axes; `a` the coverage. */
interface RHit {
  part: number;
  across: number;
  dx: number;
  dy: number;
  a: number;
  ly: number;
  str: number;
}
const RH_: RHit = { part: 0, across: 0, dx: 0, dy: 0, a: 0, ly: 0, str: 0 };
/** A racket's throat (two arms and the shaft) and its handle: from, to, half-width, part. */
const ARMS: [number, number, number, number, number, number][] = [
  [-13, 54, -3.5, 86, 3.2, 2],
  [13, 54, 3.5, 86, 3.2, 2],
  [0, 84, 0, 106, 3.8, 2],
  [0, 104, 0, 150, 7.2, 3],
];
function racketHit(r: Racket, x: number, y: number): RHit {
  const h = RH_;
  h.part = 0;
  h.a = 0;
  const gx = x - r.x;
  const gy = y - r.y;
  const lx = (gx * r.cos + gy * r.sin) / r.k;
  const ly = (-gx * r.sin + gy * r.cos) / r.k;
  if (lx < -RA - 12 || lx > RA + 12 || ly < -RB - 12 || ly > 162) return h;
  h.ly = ly;
  // (a local direction back to the board's axes)
  const toB = (ux: number, uy: number): void => {
    h.dx = ux * r.cos - uy * r.sin;
    h.dy = ux * r.sin + uy * r.cos;
  };
  // the frame: an elliptical hoop, its distance from the centre line by the ellipse's gradient
  const e = Math.hypot(lx / RA, ly / RB);
  const gxl = lx / (RA * RA);
  const gyl = ly / (RB * RB);
  const gl = Math.hypot(gxl, gyl) / Math.max(e, 1e-6);
  const fd = (e - 1) / Math.max(gl, 1e-6);
  // the throat's two arms, the shaft and the handle (nearest of them)
  let best = 9;
  let bp = 0;
  let bdx = 0;
  let bdy = 0;
  for (const [ax, ay, bx, by, w, part] of ARMS) {
    const [l, ux, uy] = capsule(lx, ly, ax, ay, bx, by);
    const d = l - w;
    if (d < best) {
      best = d;
      bp = part;
      bdx = ux;
      bdy = uy;
      h.across = l / w;
    }
  }
  const frameD = Math.abs(fd) - RHW;
  const solid = Math.min(frameD, best);
  if (solid < INK_W + 0.6) {
    // inside a part: the part, darkening into its ink over its last texel; past its edge, the ink
    if (solid < 0) {
      if (frameD <= best) {
        h.part = 1;
        h.across = fd / RHW;
        toB(gxl / (gl * Math.max(e, 1e-6)), gyl / (gl * Math.max(e, 1e-6)));
      } else {
        h.part = bp;
        toB(bdx, bdy);
      }
      h.a = 1;
      h.str = smooth(0, -1, solid);
      return h;
    }
    h.part = 5;
    h.a = 1 - smooth(INK_W - 0.5, INK_W + 0.5, solid);
    return h;
  }
  // the strings: a grid inside the hoop
  if (fd < -RHW) {
    const sx = lx / 6.2 + 0.5;
    const sy = ly / 6.2 + 0.5;
    const fx = Math.abs(sx - Math.floor(sx) - 0.5);
    const fy = Math.abs(sy - Math.floor(sy) - 0.5);
    const vx = 1 - smooth(0.1, 0.17, fx);
    const vy = 1 - smooth(0.1, 0.17, fy);
    const a = Math.max(vx, vy);
    if (a > 0) {
      h.part = 4;
      h.a = a;
      // across the string that's on top here (over and under in turn)
      const top = (Math.floor(sx) + Math.floor(sy)) % 2 === 0 ? vx >= vy * 0.5 : vy < vx * 0.5;
      h.across = (top ? sx - Math.floor(sx) - 0.5 : sy - Math.floor(sy) - 0.5) / 0.17;
      h.str = vx > 0 && vy > 0 ? (top ? 1 : 0.7) : 1;
      if (top) toB(1, 0);
      else toB(0, 1);
    }
  }
  return h;
}

/** The lamp (towards it, in the board's axes: x right, y down, z out of the board) and the window's cool light from
 *  the right. */
const LS: V3 = norm([-0.55, -0.6, 0.6]);
const MS: V3 = norm([0.85, -0.25, 0.45]);
/** A racket's surface lit: the lamp by where it hangs in the pool, the window's cool light on its right-hand edges, a
 *  hard sheen. */
function racketLit(alb: RGB, nx: number, ny: number, nz: number, x: number, y: number, gloss: number): RGB {
  const pool = poolAt(x, y);
  const moon = moonAt(x, y);
  const nl = nx * LS[0] + ny * LS[1] + nz * LS[2];
  const key = (smooth(-0.1, 0.35, nl) * 0.8 + 0.4 * Math.max(0, nl)) * (0.25 + 1.15 * pool);
  let c: RGB = [(alb[0] * KEY_C[0] * key * 1.15) / 255, (alb[1] * KEY_C[1] * key * 1.15) / 255, (alb[2] * KEY_C[2] * key * 1.15) / 255];
  c = add3(c, [(alb[0] * FILL_C[0]) / 255, (alb[1] * FILL_C[1]) / 255, (alb[2] * FILL_C[2]) / 255], 0.45);
  const nm = nx * MS[0] + ny * MS[1] + nz * MS[2];
  c = add3(c, RIM_C, (0.25 + 1.6 * moon) * smooth(0.25, 0.75, nm) * (1 - nz) * 1.3);
  // (in the window's light, its faces lit cool too)
  c = add3(c, [(alb[0] * RIM_C[0]) / 255, (alb[1] * RIM_C[1]) / 255, (alb[2] * RIM_C[2]) / 255], 1.6 * moon * Math.max(0, nm + 0.3));
  // the lamp's sheen: the mirror of the view (straight out of the board) off the surface, towards the lamp
  const rz = 2 * nz * nz - 1;
  const rx = 2 * nz * nx;
  const ry = 2 * nz * ny;
  const rk = Math.max(0, rx * LS[0] + ry * LS[1] + rz * LS[2]);
  c = add3(c, hx('#fff0d8'), gloss * (0.3 + 1.2 * pool) * rk ** 24);
  return c;
}

/** The pegboard behind: warm brown hardboard, its holes in a grid (each lit on its lower lip), the lamp's pool with a
 *  firm edge, the workshop's dark past it, the window's cool panes low on the right; the rackets hanging on it, painted
 *  pixel by pixel as lit solids (a frame with its stripe, the strings over and under, a wrapped handle) with an ink
 *  edge, and their shadows thrown on the board away from the lamp. */
function wallPx(x: number, y: number, o: Float32Array): void {
  // a racket in front?
  for (const r of RACKETS) {
    const h = racketHit(r, x, y);
    if (!h.part || h.a <= 0) continue;
    // (the hit is shared: take what's needed before the board's shadows ask again)
    const ha = h.a;
    if (h.part === 5) {
      put(o, lerp3(boardPx(x, y), hex(INK), ha));
      return;
    }
    const ac = Math.max(-1, Math.min(1, h.across));
    const nz = Math.sqrt(Math.max(0, 1 - ac * ac));
    const nx = h.dx * ac;
    const ny = h.dy * ac;
    let c: RGB;
    if (h.part === 4) {
      c = racketLit(hex(r.wood ? '#e8dcc0' : '#f0ece0'), nx, ny, nz, x, y, 0.4);
      c = mul3(c, h.str);
      put(o, lerp3(boardPx(x, y), c, ha));
      return;
    }
    let alb = r.frame;
    if (h.part === 1) {
      if (r.wood) {
        // a laminated wooden frame: plies along the hoop, light and dark
        const ply = Math.sin(ac * 7.5 + 1.2);
        alb = lerp3(r.frame, r.stripe, smooth(0.55, 0.85, ply) * 0.75);
      } else if (Math.abs(ac + 0.15) < 0.22) alb = r.stripe;
    } else if (h.part === 3) {
      // the handle: wrapped grip in a spiral, a groove between turns, the butt cap
      const turn = (h.ly + ac * 4) / 6;
      const f = turn - Math.floor(turn);
      alb = mul3(r.wrap, 0.75 + 0.35 * smooth(0.0, 0.35, f) * smooth(1.0, 0.75, f));
      if (h.ly > 146) alb = mul3(r.frame, 0.7);
    }
    c = racketLit(alb, nx, ny, nz, x, y, r.wood ? 0.6 : 1.3);
    c = lerp3(c, hex(INK), 1 - h.str);
    put(o, c);
    return;
  }
  put(o, boardPx(x, y));
}

function boardPx(x: number, y: number): RGB {
  let c = lerp3(hx('#7a4c32'), hx('#62402e'), fbm(x * 0.01, y * 0.01, 3));
  // the board's fibre: faint streaks
  c = mul3(c, 0.92 + 0.12 * fbm(x * 0.05, y * 0.4, 2));
  const gx = x / 18 - Math.floor(x / 18);
  const gy = y / 18 - Math.floor(y / 18);
  const hole = Math.hypot(gx - 0.5, gy - 0.5) * 18;
  if (hole < 2.4) c = mul3(c, 0.3);
  else if (hole < 3.6 && gy > 0.5) c = add3(c, hx('#ffc890'), 0.14);
  // old marks: darker patches where tools hung for years
  c = mul3(c, 1 - 0.25 * smooth(0.6, 0.72, fbm(x * 0.008 + 9, y * 0.012, 3)));
  // the rackets' shadows: thrown down-right away from the lamp, up-left of the window's panes
  let sh = 1;
  let msh = 1;
  for (const r of RACKETS) {
    const h = racketHit(r, x - 9, y - 12);
    if (h.part) sh = Math.min(sh, 1 - (h.part === 4 ? 0.35 : 0.6) * h.a);
    const m = racketHit(r, x + 10, y - 8);
    if (m.part) msh = Math.min(msh, 1 - (m.part === 4 ? 0.5 : 0.85) * m.a);
  }
  const pool = poolAt(x, y);
  c = mul3(c, 0.16 + 0.9 * pool * sh);
  // the shade's rim: a warm line at the pool's edge
  const pe = Math.hypot((x - 130) / 300, (y - 30) / 290);
  c = add3(c, hx('#ffb060'), 0.45 * smooth(0.97, 0.9, pe) * smooth(0.82, 0.9, pe) * sh);
  // the window's cool panes
  c = add3(c, hx('#5a8ae8'), 2.6 * moonAt(x, y) * msh);
  // the dark falls cool towards the right
  c = add3(c, hx('#1a2a5a'), 0.2 * smooth(300, 560, x) * (1 - pool));
  return c;
}

/** The peel's and the roll's shadows on the pegboard, thrown down and right away from the lamp: a firm core and a
 *  softer edge. */
function castShadows(ctx: Ctx): void {
  const a = CAM.proj(A);
  const b = CAM.proj(addV(A, AX, LH + 3));
  const r = CAM.proj(ROLL);
  const px = CAM.proj(addV(A, E1, RH))[1] - a[1];
  const off: [number, number] = [16, 26];
  ctx.save();
  ctx.lineCap = 'round';
  for (const [wk, al] of [
    [2.4, 0.3],
    [1.9, 0.62],
    [1.25, 0.55],
  ] as const) {
    ctx.strokeStyle = rgba('#080404', al);
    // (the tightest, darkest core sits nearest: a contact under the tape)
    const ok = Math.min(1, wk / 1.9);
    ctx.lineWidth = Math.abs(px) * wk;
    ctx.beginPath();
    ctx.moveTo(a[0] + off[0] * ok, a[1] + off[1] * ok);
    ctx.lineTo(b[0] + off[0] * ok, b[1] + off[1] * ok);
    ctx.stroke();
    ctx.fillStyle = rgba('#080404', al);
    ctx.beginPath();
    ctx.arc(r[0] + off[0] * 0.7 * ok, r[1] + off[1] * 0.7 * ok, 34 * (wk / 2.2), 0, TAU);
    ctx.fill();
  }
  // a tight, dark contact right under the roll
  ctx.fillStyle = rgba('#050202', 0.75);
  ctx.beginPath();
  ctx.arc(r[0] + 6, r[1] + 9, 27, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** A pegboard hook: a bent steel wire out of a hole, lit on top. */
function peg(ctx: Ctx, x: number, y: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#000000', 0.4);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + 5);
  ctx.lineTo(x + 4, y + 17);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + 10);
  ctx.quadraticCurveTo(x, y + 14, x + 4, y + 13);
  ctx.stroke();
  ctx.strokeStyle = '#b8b0a8';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, wallPx);
  for (const r of RACKETS) {
    const rot = Math.atan2(r.sin, r.cos);
    peg(ctx, r.x + Math.sin(rot) * 64 * r.k - 2, r.y - Math.cos(rot) * 64 * r.k - 6);
  }
  castShadows(ctx);
  L.surround(ctx, 0.45);
}

export const GRIP_CARD: CardSceneSpec = {
  id: 'grip',
  frame: 'window',
  motion: 'still',
  focus: { x: 300, y: 156, r: 110 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'peel', draw: (ctx) => paintPeel(ctx) },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2, cool: 0.25, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.42),
};

registerCardScene(GRIP_CARD);

