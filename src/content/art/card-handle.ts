// Long Handle's card (Common: a still; Tron's round 3 note (2026-12-21): "the window is overlapping the pizza, also it
// looks very jaggedy, and the handle of the peel is coming through the wall"; round 2's on batch 10's window-to-window
// street: "just have it being passed to an open window"). The card gives the peel more reach, so the picture is a
// reach no peel should have: in a narrow old-town street at night, a pizza peel with an absurdly long handle reaches
// out through the middle of the pizzeria's open window down the street on the left, right across the street, and
// holds a hot pizza at the open window opposite, its blade's far corner on the sill, the blade and its pizza wholly
// in front of the opening. Nobody shows: the warm open window is waiting. No foot. The street is painted with its
// edges antialiased (pixelsAA, below) and its finest detail faded out far down the street, so no line stair-steps.
//
// Lit with the kit's lighting pass (keyLight): the one light is the moon, high up behind us on the left, cool white.
// It lights the right-hand façade and a band of the cobbles below (the left-hand roofs' and the peel's shadows crisp
// on them), and draws a long streak down the handle's oil. The counter-colour is warm: the pizzeria's window and the
// open room opposite (lit by its hanging lamp), their warmth on the handle's ends, the blade and the pizza, and the
// pizza's own heat.
//
// Far to near: the night sky in the slot between the roofs; the street's far end; the two façades in perspective
// (stone, shuttered windows, drainpipes, the pizzeria's painted sign; the open window's two glazed leaves swung out
// flat against the wall), the cobbles far below (painted pixel by pixel on their planes); the peel (traced pixel by
// pixel as a solid with march.ts, every edge inked: a long turned ash handle with a knob at its butt and turned rings,
// a broad beech blade, its top bevelled down to a worn edge round its front and sides, its thickness showing, floury
// and scorched; the pizza on it) and its steam.
//
// Scale: the handle crosses the frame on a falling diagonal; the blade and its pizza sit inside the 1.3:1 crop.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, dot, march, norm, normalAt, reflect, sub, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, put, smooth, vnoise } from '../../art/scene/pixels';
import { type Ctx, makeCanvas } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (`hex` parses its string on every call, and these run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));

const W = 560;
const H = 300;
const INK = '#07080f';

// ——— the street (world units, metres: x across, y along the street away from us, z up; z 0 the windows' middle) ———

/** The façades at x = ±S; the cobbles at ZST; the eaves' height varies house by house. */
const S = 1.25;
const ZST = -3.1;
const CAM = camera({ cx: 175, cy: 150, k: 800, pitch: (15 * Math.PI) / 180, dist: 6.0 });

/** The houses along each side: a new house every HOUSE metres (its own stone's tint, its eaves' height). */
const HOUSE = 3.4;
function eaves(side: number, y: number): number {
  const i = Math.floor((y + 40) / HOUSE);
  return 2.15 + 1.0 * hash(i + (side > 0 ? 50 : 0), 3);
}

/** The pizzeria's window (left façade, further down the street) and the open window opposite (right façade, nearer
 *  us): their middles along the street, their half-width along it and half-height. Both a floor up, at about the same
 *  height, so the peel crosses nearly level. */
const WIN_L = { y: 2.6, z: 0.2, hw: 1.0, hh: 0.58 };
const WIN_R = { y: -1.75, z: 0.55, hw: 0.6, hh: 0.62 };

// ——— the peel ———

/** The peel's line: it leaves the pizzeria through the middle of its window's opening (C, on the wall's plane) and
 *  reaches across the street to the open window opposite, its blade's far front corner resting on that window's sill,
 *  the rest of it short of the wall (so the blade and its pizza sit wholly in front of the opening, never cut by its
 *  frame). The handle's
 *  butt (A) is a little way inside the pizzeria, seen through its window. */
const C: V3 = [-S, WIN_L.y - 0.05, WIN_L.z - 0.12];
const TIP: V3 = [S - 0.46, WIN_R.y - 0.2, WIN_R.z - WIN_R.hh + 0.06];
const A: V3 = addV(C, norm(sub(TIP, C)), -0.22);
const DIR = norm(sub(TIP, A));
/** The blade's length (neck to tip). */
const BL = 1.15;
const LEN = Math.hypot(...sub(TIP, A)) - BL;
const B: V3 = addV(A, DIR, LEN);
/** The handle's radius; the blade's half-width, its thickness at the neck; the pizza's radius, its middle on the
 *  blade. */
const RS = 0.085;
const BW = 0.5;
const BT = 0.036;
const RP = 0.45;
/** The blade's frame: along (DIR), across it (level), up. */
const ACR = norm([-DIR[1], DIR[0], 0]);
const UPB = norm([DIR[1] * ACR[2] - DIR[2] * ACR[1], DIR[2] * ACR[0] - DIR[0] * ACR[2], DIR[0] * ACR[1] - DIR[1] * ACR[0]]);
const PC: V3 = addV(addV(B, DIR, BL * 0.36), UPB, BT * 0.6);

/** The handle sags a little over its length (it is that long). */
const SAG = 0.05;

/** A point in the peel's frame: along from A, across, up (the sag taken out). */
function pframe(p: V3): [number, number, number] {
  const q = sub(p, A);
  const s = dot(q, DIR);
  const f = Math.max(0, Math.min(1, s / LEN));
  return [s, dot(q, ACR), dot(q, UPB) + SAG * 4 * f * (1 - f)];
}

/** The blade's half-width at a along it from the neck: a short tapered neck, shoulders, then the broad board. */
const bladeHW = (a: number): number => RS * 1.1 + (BW - RS * 1.1) * smooth(0.0, 0.24, a) ** 0.7;
/** The blade's thickness at a: full at the neck, thinning towards the front, and bevelled down to a knife edge over
 *  the last stretch (the worn edge that slides under a pizza). */
const bladeT = (a: number, u: number): number => {
  const body = BT * (1 - 0.45 * smooth(0.1, BL, a));
  const front = smooth(BL, BL - 0.1, a);
  const side = smooth(bladeHW(a), bladeHW(a) - 0.05, Math.abs(u));
  return body * (0.25 + 0.75 * Math.min(front, side));
};

/** Each part's distance at the last point asked: 1 the handle, 2 its butt's knob, 3 the blade, 4 the pizza's top, 5
 *  the crust. */
const D = [9, 9, 9, 9, 9, 9];
const IDS = [1, 2, 3, 4, 5];

function parts(p: V3): void {
  const [s, u, v] = pframe(p);
  const rq = Math.hypot(u, v);
  // the handle: a long turned pole, a touch thicker at the butt, its turned rings near each end
  const ring = 0.006 * (smooth(0.03, 0, Math.abs(s - 0.18)) + smooth(0.03, 0, Math.abs(s - (LEN - 0.3))));
  const sw = RS * (1.08 - 0.12 * (s / LEN)) + ring;
  D[1] = Math.max(rq - sw, -s, s - LEN - 0.12);
  // the butt: a rounded knob
  D[2] = Math.hypot(s + 0.01, rq) - RS * 1.3;
  // the blade: a broad flat board, its front corners rounded, a tapered neck into the handle
  const a = s - LEN;
  const cr = 0.12;
  const hw = bladeHW(a);
  const qa = Math.max(0, a - (BL - cr));
  const qu = Math.max(0, Math.abs(u) - (hw - cr));
  const plan = a < BL - cr ? Math.max(-a - 0.02, Math.abs(u) - hw) : Math.max(Math.hypot(qa, qu) - cr, Math.abs(u) - hw);
  const th = bladeT(Math.max(0, a), u) / 2;
  // (its top face flat, its underside flat: it lies level, the bevel on the top)
  D[3] = Math.max(plan, Math.abs(v - th + BT / 2) - th) * 0.9;
  // the pizza on it: a disc and its puffed crust's ring
  const pq = sub(p, PC);
  const pu = dot(pq, DIR);
  const pv = dot(pq, ACR);
  const pw = dot(pq, UPB);
  const pr = Math.hypot(pu, pv);
  D[4] = Math.max(pr - RP + 0.03, Math.abs(pw - 0.014) - 0.014);
  D[5] = Math.hypot(pr - RP + 0.03, pw - 0.03) - 0.034;
}
function bound(p: V3): number {
  const q = sub(p, A);
  const s = Math.max(-0.1, Math.min(LEN + BL, dot(q, DIR)));
  const c = addV(A, DIR, s);
  return Math.hypot(...sub(p, c)) - (s > LEN - 0.1 ? BW + 0.12 : RS + 0.12);
}
function sdf(p: V3): number {
  const b = bound(p);
  if (b > 0.1) return b;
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

/** The moon: towards it (up, left, behind us). */
const MOON = norm([-0.36, -0.3, 0.88]);
const MOON_C = hx('#d6e4ff');
const FILL_C = hx('#1c2240');
/** The two windows' lamplight (where it comes from, for its falloff on the peel). */
const LAMP_L: V3 = [-S - 0.15, WIN_L.y, WIN_L.z + 0.15];
const LAMP_R: V3 = [S + 0.15, WIN_R.y, WIN_R.z + 0.15];
const WARM = hx('#ffa850');

const L = keyLight({ x: 120, y: -60, col: '#c8dcff', reach: 620, dark: '#070a18', fill: '#1c2444', hot: '#ffffff', rimCol: '#e4eeff' });

/** The windows' warm light on a point of the peel facing n. */
function lampOn(p: V3, n: V3): number {
  let w = 0;
  // (the open window's light reaches further: the blade and the near half of the handle take it)
  for (const [l, r] of [
    [LAMP_L, 0.8],
    [LAMP_R, 1.5],
  ] as const) {
    const t = sub(l, p);
    const d = Math.hypot(...t);
    w += Math.max(0, dot(n, [t[0] / d, t[1] / d, t[2] / d]) + 0.25) / (1 + (d / r) ** 2);
  }
  return w;
}

/** A lit surface on the peel: the moon with a firm terminator, the night's fill in its shade, the windows' warmth,
 *  the moon's streak in the gloss. */
function lit(alb: RGB, n: V3, d: V3, p: V3, gloss: number, tight: number, rim = 1): RGB {
  const nl = dot(n, MOON);
  const key = smooth(-0.05, 0.25, nl) * 0.7 + 0.45 * Math.max(0, nl);
  let c: RGB = [(alb[0] * MOON_C[0] * key * 1.25) / 255, (alb[1] * MOON_C[1] * key * 1.25) / 255, (alb[2] * MOON_C[2] * key * 1.25) / 255];
  c = add3(c, [(alb[0] * FILL_C[0]) / 255, (alb[1] * FILL_C[1]) / 255, (alb[2] * FILL_C[2]) / 255], 0.9);
  const lw = lampOn(p, n);
  c = add3(c, [(alb[0] * WARM[0]) / 255, (alb[1] * WARM[1]) / 255, (alb[2] * WARM[2]) / 255], 1.15 * lw);
  const r = reflect(d, n);
  const rk = Math.max(0, dot(r, MOON));
  c = add3(c, hx('#f4f8ff'), gloss * (0.3 * rk ** (tight / 6) + 1.6 * rk ** tight));
  // a cool rim on the edges turned from us, a warm one near the windows
  const nv = Math.max(0, -dot(n, d));
  c = add3(c, hx('#9ab8ff'), rim * 0.5 * (1 - nv) ** 2.5 * smooth(-0.2, 0.4, nl));
  c = add3(c, WARM, rim * 0.9 * (1 - nv) ** 2 * Math.min(1, lw * 2));
  return c;
}

function shade(id: number, p: V3, n0: V3, d: V3): RGB {
  let n = n0;
  const [s, u, v] = pframe(p);
  if (id === 1 || id === 2) {
    // the handle: turned ash, oiled and worn smooth by hands, its grain in long streaks along it (and round the knob),
    // a darker hand-polished band where it's held, the oil's gloss taking the moon in one long streak
    const th = Math.atan2(v, u);
    const g = fbm(s * 0.9, th * 3 + 5, 3);
    let alb = lerp3(hx('#9a5a24'), hx('#d29450'), g);
    const gl = th * 1.2 + 1.2 * fbm(s * 0.25 + 3, th, 2);
    const gf = gl - Math.floor(gl);
    alb = lerp3(alb, hx('#5a2c0e'), 0.25 * smooth(0, 0.1, gf) * smooth(0.4, 0.15, gf));
    alb = mul3(alb, 1 - 0.25 * smooth(0.25, 0.4, s) * smooth(0.95, 0.8, s));
    // the turned rings: a dark groove either side
    for (const sr of [0.18, LEN - 0.3]) if (Math.abs(Math.abs(s - sr) - 0.03) < 0.006) alb = mul3(alb, 0.45);
    // the windows' warm light along its top: a bright edge the length of it, so it holds against the dark street
    return add3(lit(alb, n, d, p, 1.4, 40), hx('#ffc884'), 0.55 * smooth(0.35, 0.85, dot(n, UPB)));
  }
  if (id === 3) {
    // the blade: pale beech planks (two joints along it), the grain along them, floury in patches, browned and
    // scorched towards its front from the oven's floor; its top bevelled down to a worn edge round the front and
    // sides, the bevel's end grain paler and lit where it turns up to the moon
    const a = s - LEN;
    const hwb = bladeHW(a);
    let alb = lerp3(hx('#a2642c'), hx('#d49a58'), fbm(a * 3, u * 22, 3));
    const gl = u / 0.05 + 3.2 * fbm(a * 1.2, u * 3, 2);
    const gf = gl - Math.floor(gl);
    alb = lerp3(alb, hx('#8a5426'), 0.42 * smooth(0, 0.08, gf) * smooth(0.3, 0.14, gf));
    if (Math.abs(Math.abs(u) - BW / 3) < 0.005 && a > 0.24) alb = mul3(alb, 0.5);
    alb = lerp3(alb, hx('#f4ece0'), 0.22 * smooth(0.62, 0.75, fbm(a * 8 + 2, u * 8, 3)));
    alb = lerp3(alb, hx('#5a2a10'), 0.65 * smooth(0.56, 0.64, fbm(a * 5 + 9, u * 5, 3)) * smooth(0.35, 0.9, a / BL));
    const ed = Math.min(hwb - Math.abs(u), BL - a);
    const top = dot(n, UPB) > 0.3;
    // the bevel: a paler band of end grain round the edge, its lip worn dark
    if (top && ed < 0.06) alb = lerp3(alb, ed < 0.012 ? hx('#6a3a18') : hx('#ecc890'), 0.8);
    let c = lit(alb, n, d, p, 0.5, 20, 0.35);
    if (top && ed < 0.06 && ed > 0.012) c = add3(c, hx('#fff0d8'), 0.3 * Math.max(0, dot(n, MOON)));
    // the blade's thickness, seen on its edges: darker, the warm window light on it near the room
    if (!top) c = mul3(c, 0.8);
    return c;
  }
  // the pizza: its top (sauce, molten cheese, pepperoni, basil) and its crust; it is hot: its own warm glow
  const pq = sub(p, PC);
  const pu = dot(pq, DIR);
  const pv = dot(pq, ACR);
  if (id === 5) {
    let alb = lerp3(hx('#e8a048'), hx('#b8622a'), smooth(0.4, 0.75, fbm(pu * 30, pv * 30, 2)));
    alb = lerp3(alb, hx('#5a2a10'), smooth(0.7, 0.76, fbm(pu * 22 + 4, pv * 22, 2)) * 0.7);
    return add3(lit(alb, n, d, p, 0.4, 18, 0.5), hx('#ff8a30'), 0.12);
  }
  let alb = lerp3(hx('#ffd450'), hx('#e88a1c'), smooth(0.4, 0.7, fbm(pu * 14, pv * 14, 3)));
  alb = lerp3(alb, hx('#d0401c'), smooth(0.66, 0.72, fbm(pu * 9 + 3, pv * 9, 3)) * 0.8);
  // the cheese's bubbles: browned blisters, each with a pale crown
  const bu = pu * 22;
  const bv = pv * 22;
  const bi = Math.floor(bu);
  const bj = Math.floor(bv);
  if (hash(bi + 3, bj) > 0.72) {
    const ox = bi + 0.3 + 0.4 * hash(bi, bj + 5);
    const oy = bj + 0.3 + 0.4 * hash(bi + 9, bj);
    const dd = Math.hypot(bu - ox, bv - oy) / (0.22 + 0.15 * hash(bi + 1, bj + 2));
    if (dd < 1) alb = dd < 0.45 ? lerp3(alb, hx('#fffbe0'), 0.85) : lerp3(alb, hx('#a8501c'), smooth(0.45, 0.95, dd) * 0.8);
  }
  // a bumped top: the molten cheese's ripples catch the moon in glints
  n = norm(addV(n, [fbm(pu * 30, pv * 30, 2) - 0.5, fbm(pu * 30 + 7, pv * 30, 2) - 0.5, 0], 1.4));
  let gloss = 1.4;
  for (const [cu, cv] of PEPS) {
    const dd = Math.hypot(pu - cu, pv - cv);
    const pr0 = 0.07;
    if (dd < pr0) {
      // a pepperoni: deep red, cupped (its rim darker and inked), a fat-shine off its middle
      alb = dd > pr0 - 0.012 ? hx('#2a0604') : lerp3(hx('#c8301a'), hx('#7a1208'), smooth(0.02, pr0 - 0.012, dd));
      gloss = 2;
    }
  }
  for (const [cu, cv, a] of BASIL) {
    const du = (pu - cu) * Math.cos(a) + (pv - cv) * Math.sin(a);
    const dv = -(pu - cu) * Math.sin(a) + (pv - cv) * Math.cos(a);
    if ((du / 0.05) ** 2 + (dv / 0.025) ** 2 < 1) alb = lerp3(hx('#2a7a1c'), hx('#5ab02c'), smooth(-0.02, 0.02, dv));
  }
  // its heat: a warm glow of its own, hottest in its middle
  const pr = Math.hypot(pu, pv) / RP;
  return add3(lit(mul3(alb, 0.95), n, d, p, gloss * 0.3, 90, 0.1), hx('#ff8a30'), 0.22 + 0.28 * (1 - pr) * (1 - pr));
}

/** The pepperoni on the pizza (along, across) and its basil (along, across, its leaf's angle). */
const PEPS: [number, number][] = [
  [-0.15, -0.12],
  [0.12, -0.16],
  [0.01, 0.05],
  [-0.17, 0.15],
  [0.18, 0.1],
  [0.04, 0.23],
];
const BASIL: [number, number, number][] = [
  [-0.02, -0.02, 0.6],
  [0.12, 0.17, -0.8],
];

function inkW(a: number, b: number): number {
  if (!a || !b) return 3.4;
  if ((a === 4 && b === 5) || (a === 5 && b === 4)) return 1.2;
  if ((a === 3 && b === 6) || (a === 6 && b === 3)) return 0.9;
  return 1.8;
}

function paintPeel(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 3, 16, 0.002, 90);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    // inside a house, the peel shows only through its window's opening
    if (Math.abs(p[0]) > S) {
      const side = p[0] > 0 ? 1 : -1;
      const w = side < 0 ? WIN_L : WIN_R;
      const tw = (side * S - eye[0]) / d[0];
      const q = addV(eye, d, tw);
      if (Math.abs(q[1] - w.y) > w.hw * 0.94 || Math.abs(q[2] - w.z) > w.hh * 0.94) return null;
    }
    const id = partAt(p);
    // (on the shaft's round, the normal is the radius)
    let n: V3;
    const [s, u, v] = pframe(p);
    if (id === 1 && s > 0.05 && s < LEN - 0.4) n = norm(addV(scaleUV(u, v), [0, 0, 0]));
    else n = normalAt(sdf, p);
    // the blade's bevel its own part (so a fine line of ink marks where the flat top turns down to the worn edge)
    if (id === 3 && dot(n, UPB) > 0.3 && Math.min(bladeHW(s - LEN) - Math.abs(u), BL - (s - LEN)) < 0.06 && s > LEN + 0.12) return { id: 6, c: shade(3, p, n, d) };
    return { id, c: shade(id, p, n, d) };
  };
  const [x0] = CAM.proj(A);
  traceSolid(ctx, { x: Math.max(0, x0 - 30), y: 0, w: W - Math.max(0, x0 - 30), h: H }, 2, sample, inkW, hex(INK), 90);
}
/** A direction across the shaft from its frame's (across, up) parts. */
function scaleUV(u: number, v: number): V3 {
  return [ACR[0] * u + UPB[0] * v, ACR[1] * u + UPB[1] * v, ACR[2] * u + UPB[2] * v];
}

/** The pizza's steam: crisp, tapering ribbons curling up off it (never puffs), pale, lit by the moon on their left
 *  edge and warmed by the window on their right. */
function steam(ctx: Ctx): void {
  const [px, py] = CAM.proj(PC);
  ctx.save();
  const RIBBONS: [number, number, number, number, number][] = [
    // start across the pizza (card units from its middle), height, its curl's phase, width
    [-34, 2, 80, 0, 14],
    [-4, -6, 104, 2.2, 16],
    [28, 0, 74, 4.1, 13],
  ];
  for (const [ox, oy, h, ph, w] of RIBBONS) {
    const N = 24;
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      // an S curl drifting right as it rises, widening then thinning to a point
      const x = px + ox + Math.sin(t * 5.5 + ph) * 8 * t + 14 * t * t;
      const y = py + oy - t * h;
      const hw = (w / 2) * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) * (1 - 0.3 * t);
      left.push([x - hw, y]);
      right.push([x + hw, y]);
    }
    const g = ctx.createLinearGradient(0, py + oy, 0, py + oy - h);
    g.addColorStop(0, 'rgba(236, 240, 255, 0)');
    g.addColorStop(0.18, 'rgba(248, 250, 255, 1)');
    g.addColorStop(0.6, 'rgba(226, 234, 255, 0.66)');
    g.addColorStop(1, 'rgba(210, 220, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
    ctx.closePath();
    ctx.fill();
    // its moonlit edge: a crisp bright line down its left side
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    left.forEach(([x, y], i) => (i ? ctx.lineTo(x + 0.6, y) : ctx.moveTo(x + 0.6, y)));
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the street, pixel by pixel ———

/** Is a point lit by the moon (the roofs across the street, the peel's shadow)? 0 dark … 1 lit. */
function moonLit(p: V3): number {
  // the left-hand roofs: from the point towards the moon, past x = -S, is it above the eaves there?
  const t = (p[0] + S) / -MOON[0];
  const ye = p[1] + MOON[1] * t;
  const ze = p[2] + MOON[2] * t;
  let k = p[0] < -S + 0.01 ? 0 : smooth(-0.04, 0.04, ze - eaves(-1, ye));
  if (k > 0) {
    // the peel's shadow: how near the moon's ray from the point passes the peel's axis (the closest points of the ray
    // and the axis), and whether it passes under the shaft or the blade there
    const w0 = sub(p, A);
    const b = dot(MOON, DIR);
    const dd = dot(MOON, w0);
    const e = dot(DIR, w0);
    const den = 1 - b * b;
    const sc = (e - b * dd) / den;
    const tc = (b * e - dd) / den;
    if (tc > 0 && sc > -0.05 && sc < LEN + BL) {
      const q = addV(p, MOON, tc);
      const c = addV(A, DIR, sc);
      const off = Math.hypot(...sub(q, c));
      const r = sc < LEN ? RS * 1.1 : BW * 0.9;
      k *= smooth(r * 0.8, r * 1.3, off);
    }
  }
  return k;
}

/** A window on a façade at (along, up): its frame, its shutters folded back, its glass (dark, or lamplit), a sill. */
function windowCol(side: number, y: number, z: number, wy: number, wz: number, hw: number, hh: number, lamp: number, open = false): RGB | null {
  const a = (y - wy) / hw;
  const b = (z - wz) / hh;
  // the open window's two glazed leaves, swung right out against the wall either side: painted frames, small panes
  // that mirror the night (a streak of the moon) and, near the opening, the room's warm light
  if (open && Math.abs(b) < 1.02 && Math.abs(a) > 1.06 && Math.abs(a) < 2.0) {
    const la = (Math.abs(a) - 1.06) / 0.94;
    const lb = (b + 1.02) / 2.04;
    if (la < 0.1 || la > 0.9 || lb < 0.06 || lb > 0.94) return la < 0.03 || la > 0.97 || lb < 0.02 || lb > 0.98 ? hx('#05070c') : mul3(hx('#5a3a26'), 0.9 + 0.2 * fbm(y * 20, z * 20, 2));
    const pa = (la - 0.1) / 0.8;
    const pb = (lb - 0.06) / 0.88;
    if (Math.abs(pa - 0.5) < 0.05 || Math.abs(pb * 3 - Math.round(pb * 3)) < 0.06) return hx('#3a2618');
    let c = lerp3(hx('#1a2648'), hx('#0a0e1e'), pb);
    c = add3(c, hx('#9ab4e8'), 0.55 * smooth(0.1, 0, Math.abs(pa + pb * 0.7 - 0.75)));
    return add3(c, hx('#ff9a48'), 0.5 * smooth(0.6, 0, la));
  }
  // the shutters, folded back against the wall either side: slatted, a weathered green-grey
  if (Math.abs(b) < 1.02 && Math.abs(a) > 1.06 && Math.abs(a) < 1.95) {
    const sl = (z - wz) / 0.07;
    const f = sl - Math.floor(sl);
    let c = mul3(hx('#46524f'), 0.8 + 0.25 * fbm(y * 9, z * 9, 2));
    c = mul3(c, f < 0.25 ? 0.55 : f < 0.4 ? 1.25 : 1);
    if (Math.abs(Math.abs(a) - 1.5) < 0.04) c = mul3(c, 0.4);
    if (Math.abs(a) > 1.9 || Math.abs(b) > 0.99) return hx('#05070c');
    return c;
  }
  // the sill: a stone ledge under it
  if (b < -1 && b > -1.16 && Math.abs(a) < 1.25) return b > -1.05 ? hx('#9aa0a8') : hx('#3a3e48');
  if (Math.abs(a) > 1.06 || Math.abs(b) > 1.06) return null;
  // the frame
  if (Math.abs(a) > 0.94 || Math.abs(b) > 0.94) return Math.abs(a) > 1.0 || Math.abs(b) > 1.0 ? hx('#05070c') : hx('#2a2420');
  if (lamp > 0) {
    // lamplit inside: a warm room, brighter towards its lamp up on one side, a curtain's edge, the casement open
    const lx = side < 0 ? 0.1 : -0.1;
    const r = Math.hypot((a - lx) * 1.2, b - 0.45);
    let c = lerp3(hx('#ffc070'), hx('#7a2c0e'), smooth(0.05, 1.4, r));
    // the room's back wall darker below the lamp's reach, a dado line
    c = mul3(c, 1 - 0.35 * smooth(-0.2, -0.9, b));
    if (Math.abs(b + 0.35) < 0.03) c = mul3(c, 0.55);
    // the lamp: a hanging shade, its rim lit, its flex up to the ceiling
    if (side > 0 && Math.abs(a - lx) < 0.012 && b > 0.62) c = hx('#2a1206');
    const sh = (a - lx) / 0.26;
    if (side > 0 && Math.abs(sh) < 1 && b > 0.44 && b < 0.62 - 0.1 * Math.abs(sh)) c = b < 0.5 ? hx('#fff0c0') : hx('#3a1a08');
    // the casement's two leaves open inwards: dark frames at the sides with the lamp in their glass
    const leaf = !open && Math.abs(a) > 0.66;
    if (leaf) c = Math.abs(Math.abs(a) - 0.68) < 0.04 || Math.abs(Math.abs(a) - 0.9) < 0.04 ? hx('#2a1a10') : mul3(c, 0.8);
    // the curtain, gathered on the far side
    if (a * -side > 0.42 && a * -side < 0.66) c = mul3(lerp3(hx('#c0402a'), hx('#6a1a10'), smooth(0.42, 0.66, a * -side)), 0.85 + 0.35 * Math.max(0, Math.sin(a * 60)));
    return mul3(c, lamp);
  }
  // dark glass: the night in it, the moon's reflection a cool streak, a cross bar
  let c = lerp3(hx('#141c34'), hx('#070a14'), smooth(-1, 1, b));
  c = add3(c, hx('#7a90c0'), 0.35 * smooth(0.12, 0, Math.abs(a + b * 0.6 - 0.3)));
  if (Math.abs(a) < 0.04 || Math.abs(b - 0.15) < 0.04) c = hx('#1a1612');
  return c;
}

/** A façade's colour at (along, up). */
function facadeCol(side: number, y: number, z: number): RGB {
  const hi = Math.floor((y + 40) / HOUSE);
  const tint = hash(hi + (side > 0 ? 50 : 0), 7);
  // old stone: coursed blocks, each its own shade, the mortar sunk; plaster worn off it in patches
  const cz = z / 0.32;
  const row = Math.floor(cz);
  const cy = y / 0.55 + (row % 2) * 0.5;
  const fy = cy - Math.floor(cy);
  const fz = cz - row;
  let c: RGB = lerp3(hx('#6a6a74'), hx('#7a6e66'), tint);
  const far = smooth(3, 12, y);
  c = mul3(c, 0.96 + (1 - far) * (0.24 * hash(Math.floor(cy), row + hi * 13) - 0.12));
  c = mul3(c, 0.9 + 0.14 * fbm(y * 5, z * 5, 3));
  const mortar = fy < 0.05 || fz < 0.09;
  if (mortar) c = mul3(c, 0.55 + 0.45 * far);
  else if (fz > 0.88) c = mul3(c, 1.12 - 0.1 * far);
  // plaster over the stone in patches (smooth, paler)
  const pl = smooth(0.52, 0.56, fbm(y * 0.9 + hi, z * 0.9, 3));
  c = lerp3(c, mul3(hx('#8a8078'), 0.9 + 0.15 * fbm(y * 14, z * 14, 2)), pl);
  // the house's edge: a quoin line where one house meets the next
  const hy = (y + 40) / HOUSE - hi;
  if (hy < 0.012 || hy > 0.988) c = mul3(c, 0.35);
  // damp along the ground and a grimy band under the eaves
  c = mul3(c, 0.7 + 0.3 * smooth(ZST, ZST + 0.9, z));
  // a drainpipe down each house's edge
  if (Math.abs(hy - 0.06) < 0.012) c = lerp3(mul3(hx('#30343c'), 1), hx('#8a90a0'), smooth(0.006, 0, Math.abs(hy - 0.056)));
  return c;
}

/** Whether the last window asked for is a lit pane (it glows for itself). */
let EMIT = false;

/** The windows a façade has, as (along, up, half-width, half-height, lamp 0 … 1): the two that matter and the rest. */
function windowAt(side: number, y: number, z: number): RGB | null {
  const special = side < 0 ? WIN_L : WIN_R;
  if (Math.abs(y - special.y) < special.hw * 2.1 && Math.abs(z - special.z) < special.hh * 1.25) {
    // (both swung open: the pizzeria's to let the peel out, the one opposite to take the pizza in)
    return windowCol(side, y, z, special.y, special.z, special.hw, special.hh, side < 0 ? 0.85 : 1.15, true);
  }
  // the rest: a grid of shuttered windows, a floor apart, two to a house; a few lit dimly
  const hi = Math.floor((y + 40) / HOUSE);
  const hy = (y + 40) / HOUSE - hi;
  for (const fz of [ZST + 0.75, 0, 2.0]) {
    if (Math.abs(z - fz) > 0.9) continue;
    for (const wy of fz < 0 ? [0.51] : [0.3, 0.72]) {
      const cy = (hi + wy) * HOUSE - 40;
      if (Math.abs(y - cy) > 1.2) continue;
      if (Math.abs(cy - special.y) < 1.6 && fz === 0) continue;
      if (fz < 0) {
        // the ground floor: a door between the windows above, arched, dark
        const a = (y - cy) / 0.45;
        const b = (z - fz) / 0.75;
        if (Math.abs(a) < 1 && b < 1 - 0.6 * a * a && b > -1) return lerp3(hx('#16120e'), hx('#0a0806'), smooth(-1, 1, a));
        if (Math.abs(a) < 1.15 && b < 1.15 - 0.6 * a * a && b > -1) return hx('#3a3a44');
        continue;
      }
      const lamp = hash(hi + side * 7, Math.round(fz * 3) + Math.round(wy * 10)) > 0.68 ? 0.5 : 0;
      const wc = windowCol(side, y, z, cy, fz, 0.45, 0.5, lamp);
      if (wc) {
        // (a lit pane glows for itself: the façade's light isn't laid over it)
        EMIT = lamp > 0 && Math.abs(y - cy) < 0.45 * 0.94 && Math.abs(z - fz) < 0.5 * 0.94;
        return wc;
      }
      void hy;
    }
  }
  return null;
}


/** The pizzeria's sign under its window: a painted board, PIZZERIA in cream on oxblood (drawn after, in canvas). */

/** The street, pixel by pixel: the façades, the cobbles, the far end and the sky. */
function streetPx(x: number, y: number, o: Float32Array): void {
  const d = CAM.ray(x, y);
  const e = CAM.eye;
  let best = 1e9;
  let kind = 0;
  let side = 0;
  let p: V3 = [0, 0, 0];
  // the façades
  if (Math.abs(d[0]) > 1e-6) {
    const sx = d[0] > 0 ? 1 : -1;
    const t = (sx * S - e[0]) / d[0];
    if (t > 0) {
      const q: V3 = [e[0] + d[0] * t, e[1] + d[1] * t, e[2] + d[2] * t];
      if (q[2] < eaves(sx, q[1]) && q[2] > ZST) {
        best = t;
        kind = 1;
        side = sx;
        p = q;
      }
    }
  }
  // the cobbles
  if (d[2] < 0) {
    const t = (ZST - e[2]) / d[2];
    if (t > 0 && t < best) {
      best = t;
      kind = 2;
      p = [e[0] + d[0] * t, e[1] + d[1] * t, ZST];
    }
  }
  let c: RGB;
  if (kind === 1) {
    const [px, py, pz] = p;
    void px;
    const eav = eaves(side, py);
    EMIT = false;
    // (far down the street the windows, doors and courses fade into the stone's own colour: finer than a pixel there,
    // they would only alias into a sawtooth)
    const plain = facadeCol(side, py, pz);
    const near = smooth(13, 5, py);
    c = near > 0 ? lerp3(plain, windowAt(side, py, pz) ?? plain, near) : plain;
    if (near < 1) EMIT = false;
    const lamp = side < 0 && Math.abs(py - WIN_L.y) < WIN_L.hw && Math.abs(pz - WIN_L.z) < WIN_L.hh;
    const lampR = side > 0 && Math.abs(py - WIN_R.y) < WIN_R.hw && Math.abs(pz - WIN_R.z) < WIN_R.hh;
    if (!lamp && !lampR && !EMIT) {
      // the eaves: a dark band of the roof's overhang
      if (pz > eav - 0.22) c = mul3(hx('#0c0c14'), 1 + 0.4 * smooth(eav - 0.05, eav, pz));
      // the moon on the right-hand façade (it faces the moon); the left-hand one in its own shade
      const n: V3 = [-side, 0, 0];
      const m = Math.max(0, dot(n, MOON)) * moonLit(p);
      let lv: RGB = [(FILL_C[0] / 255) * 1.3, (FILL_C[1] / 255) * 1.3, (FILL_C[2] / 255) * 1.3];
      lv = add3(lv, MOON_C, (m * (side > 0 ? 2.5 : 2.8)) / 255);
      c = [c[0] * lv[0], c[1] * lv[1], c[2] * lv[2]];
      // the windows' warm spill on the wall round them
      const sp = side < 0 ? WIN_L : WIN_R;
      const wr = Math.hypot((py - sp.y) / 1.4, (pz - sp.z + 0.5) / 1.9);
      c = add3(c, hx('#ff9a48'), 0.36 * Math.exp(-wr * wr * 1.6) * (side < 0 ? 1 : 0.85));
    }
    // falling into the dark far down the street
    c = mul3(c, 0.5 + 0.5 * smooth(30, 4, py));
  } else if (kind === 2) {
    // the cobbles: setts in rows across the street, each domed (lit on its moon side), wet between them
    const [px, py] = p;
    const ry = py / 0.16;
    const ri = Math.floor(ry);
    const rx = px / (0.2 * (0.8 + 0.4 * hash(ri, 11))) + hash(ri, 12) * 3;
    const fx = rx - Math.floor(rx);
    const fy = ry - ri;
    let alb = mul3(hx('#5a5a66'), 0.75 + 0.4 * hash(Math.floor(rx), ri));
    const edge = Math.min(fx, 1 - fx, fy * 1.25, (1 - fy) * 1.25);
    const dome = smooth(0, 0.22, edge);
    alb = mul3(alb, 0.35 + 0.65 * dome);
    const m = moonLit(p);
    // the gutter down the middle
    const gut = smooth(0.12, 0.04, Math.abs(px));
    let lv = 0.22 + 1.25 * m * (0.6 + 0.5 * smooth(0.5, 0, fy - 0.3));
    lv *= 1 - 0.4 * gut;
    c = mul3(alb, lv);
    c = [c[0] * 0.82, c[1] * 0.9, c[2] * 1.12];
    // wet: the moon's sheen on the setts' tops in the lit band, the windows' warmth in the gutter
    c = add3(c, hx('#c8d8ff'), 0.5 * m * smooth(0.12, 0.2, edge) * smooth(0.5, 0.8, vnoise(px * 3, py * 2)));
    c = add3(c, hx('#ff9a48'), 0.18 * gut * Math.exp(-(((py - 1.6) / 2.2) ** 2)));
    // the two windows' light thrown down on the setts in front of them: warm trapezoids widening off the walls
    for (const [w, sd] of [[WIN_L, -1], [WIN_R, 1]] as const) {
      const off = S - px * sd;
      const spread = w.hw * 1.2 + off * 0.35;
      const k = smooth(spread, spread - 0.25, Math.abs(py - w.y - off * 0.15)) * Math.exp(-off / 1.1) * smooth(2.4, 0.2, off);
      c = add3(c, hx('#ff9a48'), 0.42 * k * (0.5 + 0.5 * dome) + 0.25 * k * smooth(0.12, 0.2, edge) * smooth(0.5, 0.8, vnoise(px * 3, py * 2)));
    }
    c = mul3(c, 0.4 + 0.6 * smooth(26, 3, py));
  } else {
    // the sky: deep navy, lighter towards the roofs, a few stars
    c = lerp3(hx('#18264c'), hx('#0a1028'), smooth(120, -20, y));
    if (hash(Math.floor(x * 0.7), Math.floor(y * 0.7)) > 0.985) c = add3(c, hx('#ffffff'), 0.35 + 0.4 * hash(Math.floor(x), 3));
    // the far end's roofs and a bell tower against it
    const fe = 64 + 10 * Math.sin(x * 0.11) + (Math.abs(x - 252) < 8 ? -30 : 0) + (Math.abs(x - 252) < 3 ? -8 : 0);
    if (y > fe) c = lerp3(hx('#0a0e1c'), hx('#05070e'), smooth(fe, fe + 40, y));
  }
  put(o, c);
}

/** The pizzeria's sign under its window, painted on the wall in perspective (a homography by hand: four corners). */
function sign(ctx: Ctx): void {
  const corner = (y: number, z: number): [number, number] => CAM.proj([-S, y, z]);
  const y0 = WIN_L.y - 1.2;
  const y1 = WIN_L.y + 1.2;
  const z0 = WIN_L.z - 1.3;
  const z1 = WIN_L.z - 0.82;
  const p00 = corner(y0, z1);
  const p10 = corner(y1, z1);
  const p01 = corner(y0, z0);
  const p11 = corner(y1, z0);
  ctx.save();
  ctx.fillStyle = '#4a1610';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(...p00);
  ctx.lineTo(...p10);
  ctx.lineTo(...p11);
  ctx.lineTo(...p01);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // the lettering, along the board (affine: near enough at this size)
  const PW = 100;
  const PH = 16;
  ctx.transform((p10[0] - p00[0]) / PW, (p10[1] - p00[1]) / PW, (p01[0] - p00[0]) / PH, (p01[1] - p00[1]) / PH, p00[0], p00[1]);
  ctx.fillStyle = '#e8c890';
  ctx.font = 'bold 12px "Lilita One", "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PIZZERIA', PW / 2, PH / 2 + 1);
  ctx.restore();
}


/** The street painted pixel by pixel with its edges smoothed: one sample at each pixel's middle, then, only where a
 *  neighbour differs by more than `tol` in a channel (a frame's edge, a mortar line, a sett's rim), `ss` × `ss`
 *  samples averaged, so every line in the street is antialiased at about the cost of one sample a pixel elsewhere.
 *  (Opaque: every sample fills the pixel.) */
function pixelsAA(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, px: (x: number, y: number, out: Float32Array) => void, tol = 10, ss = 4): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const I0 = Math.floor(m.e + box.x * k);
  const J0 = Math.floor(m.f + box.y * k);
  const NI = Math.ceil(box.w * k) + 2;
  const NJ = Math.ceil(box.h * k) + 2;
  const out = new Float32Array(4);
  const buf = new Float32Array(NI * NJ * 3);
  const at = (i: number, j: number, fx: number, fy: number): void => px((I0 + i + fx - m.e) / k, (J0 + j + fy - m.f) / k, out);
  for (let j = 0; j < NJ; j++) {
    for (let i = 0; i < NI; i++) {
      at(i, j, 0.5, 0.5);
      const q = (j * NI + i) * 3;
      buf[q] = out[0];
      buf[q + 1] = out[1];
      buf[q + 2] = out[2];
    }
  }
  const [cv, cx] = makeCanvas(NI, NJ);
  const img = cx.createImageData(NI, NJ);
  const d = img.data;
  const differs = (q: number, r: number): boolean => Math.abs(buf[q] - buf[r]) > tol || Math.abs(buf[q + 1] - buf[r + 1]) > tol || Math.abs(buf[q + 2] - buf[r + 2]) > tol;
  for (let j = 0; j < NJ; j++) {
    for (let i = 0; i < NI; i++) {
      const q = (j * NI + i) * 3;
      let r = buf[q];
      let g = buf[q + 1];
      let b = buf[q + 2];
      const edge = (i > 0 && differs(q, q - 3)) || (i < NI - 1 && differs(q, q + 3)) || (j > 0 && differs(q, q - NI * 3)) || (j < NJ - 1 && differs(q, q + NI * 3));
      if (edge) {
        r = g = b = 0;
        for (let s = 0; s < ss * ss; s++) {
          at(i, j, ((s % ss) + 0.5) / ss, (Math.floor(s / ss) + 0.5) / ss);
          r += out[0];
          g += out[1];
          b += out[2];
        }
        r /= ss * ss;
        g /= ss * ss;
        b /= ss * ss;
      }
      const o = (j * NI + i) * 4;
      d[o] = r;
      d[o + 1] = g;
      d[o + 2] = b;
      d[o + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

function street(ctx: Ctx): void {
  pixelsAA(ctx, { x: 0, y: 0, w: W, h: H }, streetPx);
  sign(ctx);
  // the blade's tip resting on the open window's sill: a tight dark contact
  {
    const [x0, y0] = CAM.proj(addV(TIP, ACR, BW * 0.85));
    L.contact(ctx, x0 - 4, y0 + 1, 14, 3.5, 0.9);
  }
  L.surround(ctx, 0.35);
}

export const HANDLE_CARD: CardSceneSpec = {
  id: 'handle',
  frame: 'window',
  motion: 'still',
  focus: { x: 330, y: 165, r: 95 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'street', draw: (ctx) => street(ctx) },
    {
      id: 'peel',
      draw: (ctx) => {
        paintPeel(ctx);
        steam(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.12, cool: 0.3, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.4, 0.45),
};

registerCardScene(HANDLE_CARD);
