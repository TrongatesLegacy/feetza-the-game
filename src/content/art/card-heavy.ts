// Heavy Hand's card (Common: a still; the gate's HH1, the pour; painted in Common batch 1, shipped in batch 2). The card makes every hit land harder
// (×1.25 damage), so the picture is a peel made heavy: in a foundry at night a crucible tips and a white-hot stream of
// iron pours into a sand mould shaped like a pizza peel, its square blade already brimming and blazing, the molten
// front still running down the handle towards the hanging hole. A peel cast in solid iron. No foot, no figures.
//
// Lit with the kit's lighting pass (keyLight): the only light is the iron (the stream and the brimming mould), white-gold
// where it lands and cooling to orange and cherry red down the handle; the cavity's edges blaze where the iron meets
// the sand, scorching it. The foundry is a blue-black dark; the crucible's belly and the flask's iron sides carry the
// mould's red bounce; sparks spit from the splash.
//
// Far to near: the dark foundry (a crane girder, stacked flasks, chains, all only rimmed by the glow); the flask (its iron
// frame and sides, the sand rammed in it) and the peel-shaped cavity full of iron, pixel by pixel in the mould's own
// plane (a homography); flames licking off the scorched lip; the crucible on its bail and chain; the stream; the splash and
// the sparks. All still (a Common has no motion: the shop's pop on buy is shared code).
//
// Scale (Common batch 2): the pour (the flask and all on and over it) is laid out in its own units and drawn at GROUP_K,
// down and to the left (inGroup), so the crucible sits whole in the frame and the whole peel in the narrow shop window;
// the foundry behind fills the frame as it is.

import { type CardSceneSpec } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { flameShape } from '../../art/scene/props';
import { type Pt, type RGB, add3, catmull, fbm, hash, hex, homography, lengths, lerp3, mul3, nearest, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0a0610';

/** The pour (the flask, the crucible and all on them) is laid out in its own units and drawn at GROUP_K round
 *  GROUP_AT, so the crucible sits whole in the frame and the peel lower and to the left (the foundry behind is not). */
const GROUP_K = 0.92;
const GROUP_AT: Pt = [120, 255];
/** Draw in the pour's own units. */
function inGroup(ctx: Ctx, draw: () => void): void {
  ctx.save();
  ctx.translate(GROUP_AT[0], GROUP_AT[1]);
  ctx.scale(GROUP_K, GROUP_K);
  ctx.translate(-GROUP_AT[0], -GROUP_AT[1]);
  draw();
  ctx.restore();
}
/** A point of the pour on the card. */
const toCard = (p: Pt): Pt => [GROUP_AT[0] + (p[0] - GROUP_AT[0]) * GROUP_K, GROUP_AT[1] + (p[1] - GROUP_AT[1]) * GROUP_K];
/** A box of the pour on the card. */
function boxOnCard(b: { x: number; y: number; w: number; h: number }): { x: number; y: number; w: number; h: number } {
  const [x, y] = toCard([b.x, b.y]);
  return { x, y, w: b.w * GROUP_K, h: b.h * GROUP_K };
}

// ——— the mould: a flask of sand in perspective, in its own plane (u along it, v across, units) ———

/** The flask's top in its own plane: 360 × 180, and where its corners fall on the card. */
const MU = 360;
const MV = 180;
const CORNERS: Pt[] = [
  [62, 132],
  [418, 94],
  [508, 196],
  [90, 266],
];
const M = homography(
  [
    [0, 0],
    [MU, 0],
    [MU, MV],
    [0, MV],
  ],
  CORNERS,
);
/** How deep the flask's sides drop on the card. */
const DEPTH = 34;
/** The iron frame's width round the sand (plane units). */
const RIM = 11;

/** The peel's half-width along it (plane units, about v = 90): the handle with its rounded end, the shoulders, the
 *  square blade with rounded front corners. */
const PV = 90;
function hw(u: number): number {
  if (u < 18 || u > 342) return 0;
  if (u < 34) return Math.sqrt(Math.max(0, 16 ** 2 - (34 - u) ** 2));
  if (u < 146) return 16;
  if (u < 194) return 16 + 50 * smooth(146, 194, u) ** 1.3;
  if (u < 312) return 66;
  return 36 + Math.sqrt(Math.max(0, 30 ** 2 - (u - 312) ** 2));
}
/** The peel's outline as a polygon in the plane. */
const PEEL: Pt[] = (() => {
  const top: Pt[] = [];
  const bot: Pt[] = [];
  for (let u = 18; u <= 342; u += 1.5) {
    top.push([u, PV - hw(u)]);
    bot.push([u, PV + hw(u)]);
  }
  top.push([342, PV - 36]);
  bot.push([342, PV + 36]);
  return [...top, ...bot.reverse()];
})();
/** Signed distance to the peel's outline (+ inside, plane units), exact. */
function peelEdgeExact(u: number, v: number): number {
  let best = 1e9;
  let inside = false;
  for (let i = 0, j = PEEL.length - 1; i < PEEL.length; j = i++) {
    const [ax, ay] = PEEL[j];
    const [bx, by] = PEEL[i];
    if (ay > v !== by > v && u < ((bx - ax) * (v - ay)) / (by - ay) + ax) inside = !inside;
    const ex = bx - ax;
    const ey = by - ay;
    const t = sat(((u - ax) * ex + (v - ay) * ey) / (ex * ex + ey * ey || 1));
    best = Math.min(best, Math.hypot(u - ax - ex * t, v - ay - ey * t));
  }
  return inside ? best : -best;
}
/** The same on a grid a unit apart over the flask's top (worked out once a paint, held in the card's cache so it's let
 *  go after), read bilinearly. */
const EDGE_GRID = cardCache('heavy').slot<Float32Array>();
function peelEdge(u: number, v: number): number {
  if (!EDGE_GRID.v) {
    const g = new Float32Array((MU + 1) * (MV + 1));
    for (let j = 0; j <= MV; j++) for (let i = 0; i <= MU; i++) g[j * (MU + 1) + i] = peelEdgeExact(i, j);
    EDGE_GRID.v = g;
  }
  const x = Math.min(MU - 1e-3, Math.max(0, u));
  const y = Math.min(MV - 1e-3, Math.max(0, v));
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const g = EDGE_GRID.v;
  const k = j * (MU + 1) + i;
  return (g[k] * (1 - fx) + g[k + 1] * fx) * (1 - fy) + (g[k + MU + 1] * (1 - fx) + g[k + MU + 2] * fx) * fy;
}
/** The hanging hole: a core of sand standing in the handle's end. */
const HOLE: Pt = [40, PV];
const HOLE_R = 5.2;
/** How far the iron has run down the handle (plane u): the molten front, still moving. */
const FRONT_U = 58;
/** Where the stream lands (plane), and on the card. */
const LAND: Pt = [256, 84];
const LAND_AT = M.map(...LAND);
/** The same on the card (the light's place). */
const LAND_CARD = toCard(LAND_AT);

/** The one light: the iron where the stream lands. */
const L = keyLight({ x: LAND_CARD[0], y: LAND_CARD[1] - 10 * GROUP_K, col: '#ff9a2a', reach: 250, dark: '#070816', fill: '#3a2238', hot: '#fff6dc', rimCol: '#ffc070' });

/** The iron's heat at a point of the plane (1 white-hot where it lands … about 0.35 cherry red at the front). */
const heatAt = (u: number, v: number): number => {
  const d = Math.hypot(u - LAND[0], (v - LAND[1]) * 1.2);
  return 1 - 0.62 * smooth(0, 240, d) ** 0.7;
};

/** Molten iron by its heat: cherry, orange, yellow, white. */
const RAMP: [number, RGB][] = [
  [0.0, hex('#3a0806')],
  [0.3, hex('#8a1408')],
  [0.48, hex('#d0300a')],
  [0.62, hex('#f86414')],
  [0.75, hex('#ff9a22')],
  [0.87, hex('#ffcc48')],
  [0.95, hex('#fff0b0')],
  [1.0, hex('#fffdf2')],
];
function ramp(t: number): RGB {
  const x = sat(t);
  for (let i = 1; i < RAMP.length; i++) {
    if (x <= RAMP[i][0]) {
      const [a, ca] = RAMP[i - 1];
      const [b, cb] = RAMP[i];
      return lerp3(ca, cb, (x - a) / (b - a));
    }
  }
  return RAMP[RAMP.length - 1][1];
}

/** The iron's glow on the sand at a point of the plane: by its distance outside the cavity (and the heat there). */
function glowOnSand(u: number, v: number, edge: number): number {
  const out = Math.max(0, -edge);
  const near = u > FRONT_U - 4 || edge < -20 ? 1 : 0.3;
  return near * Math.exp(-out / 16) * (0.55 + 0.45 * heatAt(u, v));
}

const SAND: RGB = hex('#262020');
const IRON_DARK: RGB = hex('#14121a');

/** The top of the flask: its iron frame, the rammed sand, the cavity and the iron in it. */
function topPx(u: number, v: number, o: Float32Array): void {
  const frame = u < RIM || u > MU - RIM || v < RIM || v > MV - RIM;
  const edge = frame ? 0 : peelEdge(u, v); // the frame never asks
  const h = heatAt(u, v);
  let c: RGB;
  if (frame) {
    // the iron frame: a flat cast top, pitted, lit red along the side facing the iron
    const toward = u < RIM ? 1 : v > MV - RIM ? 0.6 : 0.3;
    c = mul3(IRON_DARK, 0.9 + 0.3 * vnoise(u * 0.4, v * 0.4));
    c = add3(c, hex('#ff5a1a'), 0.3 * toward * (0.5 + 0.5 * h));
    // its inner lip, catching the glow, and its outer edge, lit hot on the near side
    const inner = Math.min(Math.abs(u - RIM), Math.abs(u - (MU - RIM)), Math.abs(v - RIM), Math.abs(v - (MV - RIM)));
    c = add3(c, hex('#ffa050'), 0.55 * Math.exp(-((inner / 1.2) ** 2)));
    const outer = Math.min(u, MU - u, v, MV - v);
    c = add3(c, hex('#ff8030'), 0.35 * Math.exp(-((outer / 1) ** 2)) * (v > MV / 2 ? 1 : 0.4));
    // bolts at the corners and halfway
    for (const [bu, bv] of [
      [5.5, 5.5],
      [MU - 5.5, 5.5],
      [MU - 5.5, MV - 5.5],
      [5.5, MV - 5.5],
      [MU / 2, MV - 5.5],
      [MU / 2, 5.5],
    ]) {
      const d = Math.hypot(u - bu, v - bv);
      if (d < 3.2) c = lerp3(c, d < 2.4 ? add3(hex('#2a2430'), hex('#ff8a40'), 0.6 * sat((bv - v + bu - u) / 3)) : hex('#050308'), 0.9);
    }
  } else if (edge > 0 && u > FRONT_U - 6 * Math.sqrt(sat(1 - ((v - PV) / 11) ** 2))) {
    c = ironPx(u, v, edge, h);
  } else if (edge > 0) {
    // the handle's end not yet filled: the cavity's floor in shadow, lit only by the front coming
    const g = Math.exp(-Math.max(0, FRONT_U - u) / 14);
    c = mul3(SAND, 0.45);
    c = add3(c, hex('#ff5010'), 0.9 * g);
    // the cavity's far wall (v small) lit, its near wall in shade
    c = mul3(c, 0.8 + 0.4 * smooth(PV + 6, PV - 10, v));
    // the hanging hole's core, a stub of sand standing up, lit on its right towards the front
    const dh = Math.hypot(u - HOLE[0], v - HOLE[1]);
    if (dh < HOLE_R) c = lerp3(mul3(SAND, 0.7), add3(mul3(SAND, 0.9), hex('#ff6a20'), 0.7 * sat((u - HOLE[0]) / HOLE_R + 0.3)), 0.9);
    if (Math.abs(dh - HOLE_R) < 0.7) c = mul3(c, 0.35);
    c = lerp3(c, hex(INK), 0.8 * (1 - smooth(0, 1.4, edge)));
  } else {
    c = sandPx(u, v, edge);
  }
  put(o, c);
}

/** The iron in the cavity: brimming, molten, a skin of darker oxide breaking over it, rings from the splash, its
 *  edge a blazing meniscus against the sand. */
function ironPx(u: number, v: number, edge: number, h: number): RGB {
  // the skin: plates of darker oxide drifting on it, swept round from where it lands and along the handle, broken by
  // bright seams; more of it, and darker, as it cools
  const dl = Math.hypot(u - LAND[0], (v - LAND[1]) * 1.15);
  const ang = Math.atan2(v - LAND[1], u - LAND[0]);
  const fu = u < 200 ? u * 0.06 : dl * 0.07;
  const fv = u < 200 ? v * 0.12 : ang * 3.2;
  const sk = fbm(fu + 3, fv, 4);
  const cover = 0.05 + 0.6 * (1 - h);
  const skin = smooth(0.62 - cover * 0.4, 0.66 - cover * 0.4, sk) * smooth(30, 60, dl);
  const seam = Math.exp(-(((sk - (0.64 - cover * 0.4)) / 0.012) ** 2)) * smooth(30, 60, dl);
  let t = h - 0.3 * skin + 0.12 * seam;
  // rings out from where it lands
  const ring = Math.max(0, Math.sin(dl * 0.3 - 1)) ** 8 * Math.exp(-dl / 60);
  t += 0.1 * ring;
  // just in from the edge it cools a little (the sand draws its heat)
  t -= 0.12 * Math.exp(-edge / 4);
  // the front still moving down the handle: a rolled tongue, cooler, with a lit lip
  const fd = u - FRONT_U;
  t -= 0.1 * Math.exp(-fd / 10);
  // the handle's run kept hot and bright enough to read as one line at a list row's size
  t += 0.12 * smooth(200, 150, u) * (1 - Math.exp(-fd / 10));
  let c = ramp(t);
  // the plates are dull and grainy
  c = mul3(c, 1 - 0.25 * skin * (0.6 + 0.4 * vnoise(u * 0.9, v * 0.9)));
  // the white-hot heart round the splash
  c = add3(c, [255, 250, 230], 0.7 * Math.exp(-((dl / 16) ** 2)));
  // the meniscus: a blazing line where the iron rides up the sand
  c = add3(c, [255, 232, 160], 1.2 * Math.exp(-(((edge - 1.4) / 1.3) ** 2)));
  c = add3(c, [255, 246, 210], 0.9 * Math.exp(-(((fd - 1.5) / 1.4) ** 2)) * smooth(0, 3, edge));
  return c;
}

/** Rammed foundry sand: a dark grain, scorched black at the cavity's lip, lit orange by the iron. */
function sandPx(u: number, v: number, edge: number): RGB {
  const g = 0.85 + 0.3 * vnoise(u * 1.3, v * 1.3) + 0.12 * (fbm(u * 0.08, v * 0.08, 3) - 0.5);
  let c = mul3(SAND, g);
  // the rammer's marks: shallow dimples across it
  const dim = vnoise(u * 0.12 + 40, v * 0.12);
  c = mul3(c, 0.9 + 0.2 * smooth(0.3, 0.7, dim));
  // a vent hole pricked here and there
  if (hash(Math.floor(u / 14), Math.floor(v / 14)) > 0.86 && Math.hypot((u % 14) - 7, (v % 14) - 7) < 1.1) c = mul3(c, 0.3);
  const glow = glowOnSand(u, v, edge);
  // the iron's light falls off across the sand: the far end of the flask goes into the dark
  c = mul3(c, 0.4 + 0.8 * Math.exp(-Math.hypot(u - LAND[0], v - LAND[1]) / 200));
  // trowel strokes where the sand was smoothed off: long faint sweeps
  c = mul3(c, 1 + 0.12 * Math.sin(u * 0.09 + v * 0.05 + 3 * fbm(u * 0.01, v * 0.02, 2)) * smooth(0.3, 0.6, fbm(u * 0.02 + 9, v * 0.02, 2)));
  // scorched black at the lip
  const out = -edge;
  c = mul3(c, 1 - 0.75 * Math.exp(-out / 3.5));
  c = add3(c, hex('#ff6418'), 1.1 * glow);
  c = add3(c, hex('#ffb060'), 0.7 * glow * glow * Math.exp(-out / 4));
  // embers in the scorched band
  if (out < 7 && hash(Math.floor(u * 1.4) + 3, Math.floor(v * 1.4)) > 0.9) c = add3(c, hex('#ffa040'), 0.8 * Math.exp(-out / 3));
  // a dark ink crease right at the lip, so the iron's edge is crisp
  c = lerp3(c, hex('#1a0806'), 0.7 * Math.exp(-((out / 0.9) ** 2)));
  return c;
}

/** The flask's iron sides (near and left), dropping DEPTH on the card from the top's edges: ribbed, lit red by the
 *  iron's glow at their top, dark below. */
function sidePx(s: number, t: number, near: boolean): RGB {
  // cast iron: a dark, pitted face, a scale of rust in patches
  let c = mul3(IRON_DARK, 0.9 + 0.35 * vnoise(s * 90, t * 8) + 0.2 * (fbm(s * 20, t * 3, 3) - 0.5));
  c = lerp3(c, hex('#2a1a16'), 0.4 * smooth(0.55, 0.7, fbm(s * 14 + 4, t * 2, 3)));
  // the glow spilling over the top edge, stronger towards the iron
  const toward = near ? Math.exp(-(((s - 0.6) / 0.38) ** 2)) : 0.35;
  c = add3(c, hex('#ff4a14'), (0.25 + 0.45 * toward) * (1 - smooth(0, 0.9, t)));
  // ribs: raised bars down the side, each a little cylinder: a hot lit left face, a dark right one, an ink edge
  const n = near ? 10 : 2;
  const rq = s * n + 0.5;
  const rf = rq - Math.floor(rq);
  const rw = near ? 0.16 : 0.08;
  if (rf < rw && t > 0.16) {
    const k = rf / rw;
    c = mul3(hex('#2a2230'), 0.6 + 0.6 * Math.sin(k * Math.PI));
    c = add3(c, hex('#ff7a36'), (0.9 - 0.8 * k) * (0.35 + 0.5 * toward) * (1 - 0.6 * t));
    if (k > 0.85 || k < 0.08) c = lerp3(c, hex(INK), 0.8);
  }
  // a lip moulded along the top: a bright edge catching the glow, a dark groove under it
  if (t < 0.13) c = add3(mul3(hex('#2a2230'), 1), hex('#ffa058'), (0.5 + 0.5 * toward) * (1 - t / 0.13) + 0.15);
  if (t < 0.025) c = add3(c, hex('#ffd8a0'), 0.7 * (0.4 + 0.6 * toward));
  if (Math.abs(t - 0.15) < 0.025) c = mul3(c, 0.25);
  // the outline at the bottom
  c = lerp3(c, hex(INK), smooth(0.9, 1, t));
  return c;
}

/** The trunnion lug on the near side: a round iron boss the crane takes it by. */
function lug(ctx: Ctx, x: number, y: number): void {
  ctx.save();
  ctx.fillStyle = '#16121a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x, y, 11, 10, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = rgba('#ff8a40', 0.8);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(x, y, 9, 8, 0, Math.PI * 1.0, Math.PI * 1.8);
  ctx.stroke();
  ctx.fillStyle = '#0a080c';
  ctx.beginPath();
  ctx.ellipse(x + 0.6, y + 0.6, 3, 2.6, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function flaskPx(x: number, y: number, o: Float32Array): void {
  const [u, v] = M.inv(x, y);
  if (u >= 0 && u <= MU && v >= 0 && v <= MV) {
    topPx(u, v, o);
    return;
  }
  // the near side: under the edge from the near-left corner to the near-right
  const nl = CORNERS[3];
  const nr = CORNERS[2];
  let s = (x - nl[0]) / (nr[0] - nl[0]);
  if (s >= 0 && s <= 1) {
    const top = nl[1] + s * (nr[1] - nl[1]);
    const t = (y - top) / DEPTH;
    if (t >= 0 && t <= 1) {
      put(o, sidePx(s, t, true));
      return;
    }
  }
  // the left side: under the edge from the far-left corner to the near-left
  const fl = CORNERS[0];
  s = (x - fl[0]) / (nl[0] - fl[0]);
  if (s >= 0 && s <= 1) {
    const top = fl[1] + s * (nl[1] - fl[1]);
    const t = (y - top) / DEPTH;
    if (t >= 0 && t <= 1) put(o, mul3(sidePx(s, t, false), 0.8));
  }
}
const FLASK_BOX = { x: 40, y: 92, w: 484, h: 210 };

// ——— the crucible, the stream, the splash ———

/** The crucible: a bucket of refractory-lined iron tipped forward on its bail, its mouth to the lower left. */
const MOUTH: Pt = [LAND_AT[0] + 30, 70];
/** Its axis (from the mouth's centre up into its body), radius and length. */
const AX: Pt = (() => {
  const a = -0.5;
  return [Math.cos(a), Math.sin(a)];
})();
/** Across the crucible, towards its underside (down and right). */
const AN: Pt = [-AX[1], AX[0]];
const CR = 33;
const CLEN = 78;
/** The pouring lip: the low point of the mouth, where the stream leaves. */
const LIP: Pt = [MOUTH[0] + AN[0] * CR * 0.9, MOUTH[1] + AN[1] * CR * 0.9];

function cruciblePx(x: number, y: number, o: Float32Array): void {
  const rx = x - MOUTH[0];
  const ry = y - MOUTH[1];
  const along = rx * AX[0] + ry * AX[1];
  const across = rx * AN[0] + ry * AN[1];
  // the mouth: an ellipse we see into (its rim thick), the iron inside white-hot
  const me = (along / (CR * 0.42)) ** 2 + (across / CR) ** 2;
  // the body: a tube up and away from the mouth, slightly tapered, its base a rounded end (the far half of an
  // ellipse like the mouth's)
  const r = CR * (1 - 0.1 * sat(along / CLEN));
  const tb = across / r;
  const base = CLEN + CR * 0.42 * Math.sqrt(Math.max(0, 1 - tb * tb));
  const inBody = along > 0 && along < base + 1.2 && Math.abs(tb) < 1.04;
  if (me > 1.12 && !inBody) return;
  let c: RGB;
  if (me <= 1.12) {
    if (me < 0.72) {
      // the iron in it, its surface tipped to the lip: white-gold, a skin drifting, brightest at the lip
      const k = sat((across / CR + 1) / 2);
      c = ramp(0.62 + 0.38 * k ** 1.5);
      // its skin: darker plates drifting towards the lip, bright seams
      const sk = fbm(along * 0.12 + 7, across * 0.09, 3);
      c = lerp3(c, mul3(ramp(0.5 + 0.3 * k), 0.8), 0.6 * smooth(0.56, 0.6, sk) * (1 - k));
    } else {
      // the rim: a thick lip of refractory, glowing hot where the iron runs over it
      const k = sat((across / CR + 0.4) / 1.4);
      c = lerp3(hex('#4a1810'), hex('#ffc070'), k ** 1.5);
      c = add3(c, hex('#ff6a20'), 0.3);
      if (Math.abs(me - 0.72) < 0.06) c = mul3(c, 0.6);
    }
    c = lerp3(c, hex(INK), smooth(1.0, 1.12, me) * 0.9);
    put(o, c, smooth(1.14, 1.08, me));
    return;
  }
  // the shell: a cylinder shaded across, cast iron, banded, lit red from below (the mould) and rimmed by the glow
  const t = tb;
  const N = Math.sqrt(Math.max(0, 1 - Math.min(1, t * t)));
  // which way the side faces on the card: + across is towards the lower right, the mould
  const below = sat(t * 0.8 + 0.3);
  c = mul3(hex('#221c26'), 0.45 + 0.55 * N);
  c = mul3(c, 0.9 + 0.25 * vnoise(along * 0.3, across * 0.6));
  c = add3(c, hex('#e03a10'), 0.85 * below ** 2 * (1 - sat(along / CLEN) * 0.5));
  // a cool sheen along its top from the dark above
  c = add3(c, hex('#5a5a8a'), 0.35 * Math.exp(-(((t + 0.55) / 0.12) ** 2)));
  // two raised bands round it: a lit lower lip, a dark groove above
  for (const b of [20, 54]) {
    const db = along - b;
    if (Math.abs(db) < 4.5) c = add3(mul3(c, 1.25), hex('#ff6a30'), 0.35 * below);
    if (Math.abs(db - 5) < 1) c = mul3(c, 0.35);
    if (Math.abs(db + 5) < 0.8) c = add3(c, hex('#ff9a60'), 0.4 * below);
  }
  // slag and drips frozen down the lip side
  const drip = smooth(0.55, 0.7, fbm(along * 0.1, across * 0.05 + 3, 3)) * smooth(0.3, 0.9, t) * (1 - smooth(10, 40, along));
  c = lerp3(c, hex('#6a2a18'), 0.6 * drip);
  // a glow at the near-lip end (the heat inside showing through the lip)
  c = add3(c, hex('#ff8030'), 0.5 * Math.exp(-along / 10) * sat(t + 0.2));
  // the rim of the glow along its underside edge
  c = add3(c, hex('#ffa060'), 0.9 * Math.exp(-(((t - 0.93) / 0.06) ** 2)));
  // the base's edge: a dark line, its rim lit underneath
  const be = base - along;
  c = lerp3(c, hex(INK), 0.9 * (1 - smooth(0.4, 2, be)));
  c = lerp3(c, hex(INK), smooth(0.9, 1.02, Math.abs(t)) * 0.9);
  put(o, c, smooth(1.04, 0.98, Math.abs(t)) * smooth(-1.2, 0.4, be));
}
const CRUCIBLE_BOX = { x: MOUTH[0] - 50, y: -20, w: 170, h: 130 };

/** The bail: an iron hoop from the crucible's trunnion (a round boss on its side) up to the crane's hook, out of the
 *  frame, and the chain beside it. */
const TRUNNION: Pt = [MOUTH[0] + AX[0] * 40 + AN[0] * 2, MOUTH[1] + AX[1] * 40 + AN[1] * 2];
function bail(ctx: Ctx): void {
  const [px, py] = TRUNNION;
  ctx.save();
  ctx.lineCap = 'round';
  // the hoop: from the boss up and back over the crucible
  const hoop = (c: Ctx) => {
    c.beginPath();
    c.moveTo(px, py);
    c.quadraticCurveTo(px - 30, py - 30, px - 18, -12);
  };
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  hoop(ctx);
  ctx.stroke();
  ctx.strokeStyle = '#2a222c';
  ctx.lineWidth = 5;
  hoop(ctx);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ff7a38', 0.85);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(px - 2, py + 3);
  ctx.quadraticCurveTo(px - 33, py - 28, px - 21, -12);
  ctx.stroke();
  // the boss
  ctx.fillStyle = '#2a2230';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(px, py, 7, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = rgba('#ff8a40', 0.9);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(px, py, 5.2, Math.PI * 0.1, Math.PI * 0.8);
  ctx.stroke();
  ctx.fillStyle = '#0c0a10';
  ctx.beginPath();
  ctx.arc(px, py, 2.2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The stream: from the lip, arcing out and down to where it lands, thinning as it falls (and twisting). */
const STREAM_PTS: Pt[] = [
  LIP,
  [LIP[0] - 7, LIP[1] + 12],
  [LIP[0] - 14, LIP[1] + 30],
  [LAND_AT[0] + 2, LAND_AT[1] - 24],
  [LAND_AT[0], LAND_AT[1] - 2],
];
const STREAM = catmull(STREAM_PTS, 12);
const STREAM_S = lengths(STREAM);
const STREAM_LEN = STREAM_S[STREAM_S.length - 1];
function streamPx(x: number, y: number, o: Float32Array): void {
  const [s, d] = nearest(STREAM, STREAM_S, x, y);
  const q = s / STREAM_LEN;
  const r = 6.5 - 2.6 * q + 0.8 * Math.sin(s * 0.5);
  const t = d / r;
  if (Math.abs(t) > 1.2) return;
  // a rope of iron: twisting bright strands along it, white at the core, gold at the edges
  const twist = Math.sin(s * 0.7 + t * 3.2) * 0.5 + 0.5;
  let c = lerp3(hex('#ff9a24'), hex('#fff8dc'), sat(1.15 - Math.abs(t) * 1.1) * (0.7 + 0.3 * twist));
  c = lerp3(c, hex('#f0601a'), 0.6 * smooth(0.7, 1.05, Math.abs(t)));
  put(o, c, smooth(1.2, 0.9, Math.abs(t)));
}
const STREAM_BOX = { x: LAND_AT[0] - 30, y: LIP[1] - 10, w: LIP[0] - LAND_AT[0] + 46, h: LAND_AT[1] - LIP[1] + 16 };

/** The splash: a crown of iron thrown up where it lands, and droplets. */
function splash(ctx: Ctx): void {
  const [x, y] = LAND_AT;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x, y, 46, '#ffb040', 0.55, 0.55);
  glowAt(ctx, x, y - 2, 16, '#fffbe8', 0.9, 0.6);
  ctx.restore();
  // the crown's tongues: short arcs of iron flung up and out
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 11; i++) {
    const a = Math.PI + (i / 10) * Math.PI;
    const len = 8 + 10 * hash(i, 3);
    const x0 = x + Math.cos(a) * 7;
    const y0 = y + Math.sin(a) * 2.6;
    const x1 = x + Math.cos(a) * (9 + len * 0.9);
    const y1 = y + Math.sin(a) * 4 - len * (0.6 + 0.6 * Math.abs(Math.sin(a)));
    ctx.strokeStyle = rgba('#ff9a30', 0.9);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.3, y1, x1, y1 + 3);
    ctx.stroke();
    ctx.strokeStyle = '#fff4d0';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.arc(x1, y1 + 3, 1.8, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** Sparks spitting from the splash: bright streaks along their arcs (each a short curve, a white head and a gold
 *  tail), some bouncing on the sand. */
const SPARKS = Array.from({ length: 46 }, (_, i) => {
  const a = -Math.PI * (0.05 + 0.9 * hash(i, 11));
  const v = 30 + 150 * hash(i, 12) ** 1.4;
  const tt = 0.25 + 0.6 * hash(i, 13);
  return { a, v, tt, len: 0.06 + 0.06 * hash(i, 14), w: 0.8 + 1.2 * hash(i, 15) };
});
function sparks(ctx: Ctx): void {
  const [x0, y0] = LAND_AT;
  const at = (s: (typeof SPARKS)[number], t: number): Pt => [x0 + Math.cos(s.a) * s.v * t * 1.3, y0 - 4 + Math.sin(s.a) * s.v * t + 160 * t * t];
  ctx.save();
  ctx.lineCap = 'round';
  for (const s of SPARKS) {
    const [hx, hy] = at(s, s.tt);
    const [tx, ty] = at(s, s.tt - s.len);
    const g = ctx.createLinearGradient(tx, ty, hx, hy);
    g.addColorStop(0, rgba('#ff6a10', 0));
    g.addColorStop(0.6, rgba('#ffb040', 0.8));
    g.addColorStop(1, '#fffbe8');
    ctx.strokeStyle = g;
    ctx.lineWidth = s.w;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    const [mx, my] = at(s, s.tt - s.len / 2);
    ctx.quadraticCurveTo(mx, my, hx, hy);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const s of SPARKS) {
    const [hx, hy] = at(s, s.tt);
    glowAt(ctx, hx, hy, 4 + 3 * s.w, '#ffb040', 0.35);
  }
  ctx.restore();
}

/** Flames licking up off the cavity's far edge, where the iron scorches the sand's binder: small crisp tongues. */
function flames(ctx: Ctx): void {
  // (u along the peel, which edge: -1 far, 1 near, size)
  const at: [number, number, number][] = [
    [112, -1, 0.7],
    [204, -1, 1.1],
    [214, -1, 0.7],
    [266, -1, 0.9],
    [318, -1, 1.2],
    [330, -1, 0.8],
    [250, 1, 0.6],
  ];
  for (const [u, side, k] of at) {
    const [x, y] = M.map(u, PV + side * (hw(u) + 1.5));
    flameShape(ctx, x, y + 1, 7 * k, 20 * k, ['#ff4a0c', '#ff9a28', '#fff0c0'], 0.12);
    flameShape(ctx, x + 4 * k, y + 1, 4 * k, 12 * k, ['#ff4a0c', '#ffb030', '#fff6d8'], 0.25);
  }
  // and round the blade's front
  for (const [v, k] of [
    [PV - 24, 0.9],
    [PV + 6, 0.7],
  ] as const) {
    const [x, y] = M.map(343.5, v);
    flameShape(ctx, x, y + 1, 6 * k, 18 * k, ['#ff4a0c', '#ff9a28', '#fff0c0'], 0.2);
  }
}

// ——— the foundry behind: the dark, only rimmed by the glow ———

/** Where the back wall meets the floor (card y). */
const WALL_FOOT = 104;

/** The back wall (soot-black brick, lit orange by the pour and falling off into the dark) and the floor (packed
 *  black sand, the glow pooled on it, spilt iron frozen in drops). */
function backPx(x: number, y: number, o: Float32Array): void {
  const d = Math.hypot(x - LAND_CARD[0], (y - LAND_CARD[1]) * 1.3);
  const lit = Math.exp(-d / 150);
  let c: RGB;
  if (y < WALL_FOOT) {
    // bricks in courses, every other one offset; mortar recessed, the bricks' lower edges lit (the glow is below)
    const row = Math.floor(y / 10);
    const bx = (x + (row % 2) * 12) / 24;
    const fx = bx - Math.floor(bx);
    const fy = y / 10 - row;
    const id = hash(Math.floor(bx), row);
    let alb = lerp3(hex('#3a1a16'), hex('#5a2a1e'), id);
    alb = mul3(alb, 0.85 + 0.3 * vnoise(x * 0.3, y * 0.5));
    const mortar = fx < 0.06 || fy < 0.12;
    if (mortar) alb = hex('#141018');
    c = mul3(alb, 0.25 + 1.6 * lit);
    if (!mortar && fy > 0.82) c = add3(c, hex('#ff6a28'), 0.5 * lit);
    // soot up the wall above the pour, and the wall darker towards its top
    c = mul3(c, 1 - 0.5 * smooth(0.45, 0.7, fbm(x * 0.02, y * 0.03, 3)) - 0.4 * (1 - y / WALL_FOOT));
    // the skirting where it meets the floor: a dark band, its top lit
    if (y > WALL_FOOT - 5) c = mul3(c, 0.4);
  } else {
    // the floor: black sand, grainy, the glow pooled warm round the flask
    const g = 0.8 + 0.4 * vnoise(x * 1.2, y * 1.6);
    c = mul3(hex('#1a1416'), g);
    c = add3(c, hex('#ff5a1a'), 0.55 * lit);
    // drops of spilt iron frozen on it, a few still glowing
    const sx = Math.floor(x / 9);
    const sy = Math.floor(y / 6);
    const hd = hash(sx + 50, sy);
    if (hd > 0.94) {
      const dx = (x / 9 - sx - 0.5) * 9;
      const dy = (y / 6 - sy - 0.5) * 6;
      const rr = 1 + 1.5 * hash(sx, sy + 7);
      if (dx * dx + dy * dy * 2 < rr * rr) c = hash(sx, sy + 9) > 0.6 ? add3(hex('#ff6a1a'), hex('#ffd080'), 0.5 * lit) : add3(hex('#2a2228'), hex('#ff8a40'), 0.6 * lit);
    }
  }
  put(o, c);
}

function foundry(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
  L.surround(ctx, 0.6);
  // the crane's girder across the top: an I-beam in shadow, its underside flange rimmed by the glow, rivets along it
  ctx.fillStyle = '#0c0a14';
  ctx.fillRect(0, 0, W, 16);
  ctx.fillStyle = rgba('#ff8a40', 0.85);
  ctx.fillRect(0, 14.5, W, 1.5);
  ctx.fillStyle = rgba('#ff9a50', 0.75);
  for (let x = 8; x < W; x += 18) ctx.fillRect(x, 10, 2, 2);
  // stacked flasks against the wall, left and right: dark boxes, their top edges and ribs caught by the glow
  const stack = (x: number, y: number, w: number, h: number, n: number, a: number) => {
    for (let i = 0; i < n; i++) {
      const yy = y - i * h;
      ctx.fillStyle = '#1a141e';
      ctx.fillRect(x, yy - h + 2, w, h - 2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x, yy - h + 2, w, h - 2);
      ctx.fillStyle = rgba('#ff8a44', a * (1 - i * 0.18));
      ctx.fillRect(x + 1, yy - h + 3, w - 2, 1.6);
      ctx.fillStyle = rgba('#ff6a28', a * 0.45 * (1 - i * 0.22));
      for (let k = 1; k < 4; k++) ctx.fillRect(x + (w * k) / 4, yy - h + 5, 1.2, h - 8);
    }
  };
  stack(-14, 150, 64, 24, 4, 0.9);
  stack(492, 126, 90, 26, 4, 0.85);
  // chains hanging idle from the girder
  ctx.lineWidth = 2.2;
  for (const [cx, n] of [
    [118, 9],
    [150, 6],
  ] as const) {
    for (let i = 0; i < n; i++) {
      ctx.strokeStyle = '#100c16';
      ctx.beginPath();
      ctx.ellipse(cx, 20 + i * 8, i % 2 ? 1.1 : 2.8, 4.4, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = rgba('#ff8a48', 0.7);
      ctx.beginPath();
      ctx.ellipse(cx, 20 + i * 8, i % 2 ? 1.1 : 2.8, 4.4, 0, Math.PI * 0.2, Math.PI * 0.6);
      ctx.stroke();
    }
    ctx.strokeStyle = '#100c16';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx + 2, 20 + n * 8 + 4, 5, -0.5, Math.PI * 1.1);
    ctx.stroke();
    ctx.lineWidth = 2.2;
  }
}

function world(ctx: Ctx): void {
  foundry(ctx);
  // drawn in card units (the light is), the group's points and sizes taken onto the card
  const k = GROUP_K;
  const at = (x: number, y: number): Pt => toCard([x, y]);
  L.pool(ctx, ...at(300, 262), 300 * k, 50 * k, 0.3);
  // the flask's seat on the floor: a hard dark contact under its near and left sides
  L.contact(ctx, ...at(300, 297), 250 * k, 9 * k, 1);
  L.contact(ctx, ...at(80, 270), 30 * k, 40 * k, 0.9);
}

/** The flask's silhouette inked, and its lugs. */
function flaskEdge(ctx: Ctx): void {
  const [fl, fr, nr, nl] = CORNERS;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(fl[0], fl[1]);
  ctx.lineTo(fr[0], fr[1]);
  ctx.lineTo(nr[0], nr[1]);
  ctx.lineTo(nr[0], nr[1] + DEPTH);
  ctx.lineTo(nl[0], nl[1] + DEPTH);
  ctx.lineTo(fl[0], fl[1] + DEPTH);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  for (const s of [0.14, 0.86]) lug(ctx, nl[0] + (nr[0] - nl[0]) * s, nl[1] + (nr[1] - nl[1]) * s + DEPTH * 0.5);
}

/** The iron's glow over the air above the mould. */
function heat(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, LAND_AT[0] - 30, LAND_AT[1] + 20, 230, '#ff6a20', 0.16, 0.5);
  ctx.restore();
}

export const HEAVY_CARD: CardSceneSpec = {
  id: 'heavy',
  frame: 'window',
  motion: 'still',
  focus: { x: 263, y: 165, r: 106 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'flask', box: boxOnCard(FLASK_BOX), draw: (ctx) => inGroup(ctx, () => pixels(ctx, FLASK_BOX, flaskPx, 2)) },
    { id: 'flask-edge', draw: (ctx) => inGroup(ctx, () => flaskEdge(ctx)) },
    { id: 'flames', draw: (ctx) => inGroup(ctx, () => flames(ctx)) },
    { id: 'heat', draw: (ctx) => inGroup(ctx, () => heat(ctx)) },
    { id: 'crucible', box: boxOnCard(CRUCIBLE_BOX), draw: (ctx) => inGroup(ctx, () => pixels(ctx, CRUCIBLE_BOX, cruciblePx, 2)) },
    { id: 'bail', draw: (ctx) => inGroup(ctx, () => bail(ctx)) },
    { id: 'stream', box: boxOnCard(STREAM_BOX), draw: (ctx) => inGroup(ctx, () => pixels(ctx, STREAM_BOX, streamPx, 2)) },
    { id: 'splash', draw: (ctx) => inGroup(ctx, () => splash(ctx)) },
    { id: 'sparks', draw: (ctx) => inGroup(ctx, () => sparks(ctx)) },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2, cool: 0.3, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.6, 0.34),
};

registerCardScene(HEAVY_CARD);
