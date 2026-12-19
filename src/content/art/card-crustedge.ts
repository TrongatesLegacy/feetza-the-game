// Crusty Edge's card (Common: a still; Common batch 16, the gate's CE2, the quoit). The card gives a smack a chance to
// splash damage round the foot it hits, so the picture is a ringer that scatters the rest: at a village-green fete at
// dusk, a pizza's crust edge (the whole ring of crust, the middle gone) thrown like a quoit has just ringed the peg,
// landing tilted over it, and knocked the three rope quoits already round the peg flying outwards, crumbs bursting off
// the crust where it struck. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the dusk afterglow low behind the trees at the left. It
// rims the crust gold all along its top and its left, and lights its upper faces from the sky; the crust is the
// brightest read in the picture (a golden baked ring, blistered, floury, charred in spots, the torn pizza's sauce and
// cheese round its inner edge). The flying quoits are painted to the same finish (twisted hemp, a coloured binding,
// the same gold rim). Against it the cool of the dusk: a violet sky deepening overhead, the far tree line and the church
// tower dark navy, the grass a small dark base with its blade tips catching the afterglow, the fete's bunting and its
// bulbs small and dim, far off at the top.
//
// Far to near: the sky (stars at the top, the afterglow low at the left), the bunting strung across the top, the tree
// line and the church tower against the glow, the village green in perspective; traced pixel by pixel with march.ts as
// solids, every edge inked: the peg (a white-painted stake with a red band), the crust ring over it, the three quoits
// flying; then the crisp devices: speed arcs behind each quoit, a burst at the strike, crumbs as inked flecks, and the
// near grass tufts at the lower corners.
//
// Scale: the crust ring about two thirds of the clear band's height and half the card's width.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, sub, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth, vnoise } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
/** Lengths (Math.hypot is slow in the march's inner loop). */
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

const W = 560;
const H = 300;
const INK = '#120a14';

// ——— the camera (world units: z up, y away from us; the peg's foot at the origin) ———

const CAM = camera({ cx: 280, cy: 258, k: 700, pitch: (2.5 * Math.PI) / 180, dist: 6.4 });

/** The afterglow: low behind the trees, to the left (for the rims and the sky's light on upward faces). */
const GLOW = norm([-0.75, 0.55, 0.35]);
/** The sky's broad light on the crust's volume: from above and the left, a little in front (its terminator). */
const KEY = norm([-0.6, -0.4, 0.7]);
/** The cool of the sky overhead and to the right (the shade side's fill). */
const COOL = norm([0.5, -0.3, 0.8]);

// ——— the rings: the crust and the three quoits ———

interface Ring {
  /** Its middle (world), its plane's normal and two axes in the plane. */
  c: V3;
  n: V3;
  u: V3;
  v: V3;
  /** The ring's radius (to the tube's middle) and the tube's radius. */
  R: number;
  r: number;
  /** A bound round it (its middle, radius). */
  b: number;
}
const mkRing = (c: V3, n0: V3, R: number, r: number): Ring => {
  const n = norm(n0);
  const u = norm(cross(Math.abs(n[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1], n));
  const v = cross(n, u);
  return { c, n, u, v, R, r, b: R + r * 1.5 + 0.05 };
};
/** The crust: tilted over the peg, its near side down on the grass, its far side up behind the peg's top. */
const CRUST = mkRing([0.0, 0.2, 0.8], [0.06, -0.64, 0.77], 0.93, 0.235);
/** The crust's lowest point, where it rests on the green. */
const LOW: V3 = (() => {
  const n = CRUST.n;
  const dn = norm([n[0] * n[2], n[1] * n[2], n[2] * n[2] - 1]);
  return [CRUST.c[0] + dn[0] * CRUST.R, CRUST.c[1] + dn[1] * CRUST.R, 0];
})();
/** The three rope quoits, flung out: up and left, up and right, and low to the right. */
const QUOITS: Ring[] = [
  mkRing([-1.34, -0.1, 1.56], [-0.55, -0.7, 0.45], 0.36, 0.07),
  mkRing([1.38, 0.0, 1.62], [0.45, -0.8, 0.4], 0.36, 0.07),
  mkRing([-1.4, -0.4, 0.42], [-0.75, -0.5, 0.45], 0.34, 0.068),
];
/** Each quoit's binding: its colour. */
const BIND = ['#c8281c', '#2a5ac8', '#e0b020'];
/** The peg: a stake at the origin, its radius and its top. */
const PEG_R = 0.075;
const PEG_TOP = 1.42;

/** A point in a ring's frame: (across, across, along the normal). */
function local(R: Ring, p: V3): V3 {
  const q = sub(p, R.c);
  return [dot(q, R.u), dot(q, R.v), dot(q, R.n)];
}

/** The crust's tube radius round it: puffy, uneven, flatter on the side it was baked on. */
function crustTube(th: number, ph: number): number {
  return CRUST.r * (1 + 0.1 * Math.sin(5 * th + 1.3 * Math.sin(3 * th)) + 0.05 * Math.sin(11 * th + 2) * Math.cos(ph) + 0.035 * Math.sin(17 * th + 3 * ph));
}

/** Part ids: 1 the crust, 2 the peg, 3–5 the quoits. */
const D = new Float64Array(6);

function crustD(p: V3): number {
  const [x, y, z] = local(CRUST, p);
  const rho = len2(x, y);
  const th = Math.atan2(y, x);
  const a = rho - CRUST.R;
  const ph = Math.atan2(z * 1.18, a);
  // the tube a little squat (wider than tall), its radius uneven round the ring and across the tube
  const rt = crustTube(th, ph);
  return (len2(a, z * 1.18) - rt) * 0.78;
}
function quoitD(Q: Ring, p: V3): number {
  const [x, y, z] = local(Q, p);
  const a = len2(x, y) - Q.R;
  return len2(a, z) - Q.r;
}
function pegD(p: V3): number {
  const zc = Math.max(0, Math.min(PEG_TOP, p[2]));
  // a stake: its top rounded
  return len3(p[0], p[1], p[2] - zc) - PEG_R * (1 - 0.15 * smooth(PEG_TOP - 0.1, PEG_TOP, p[2]));
}

/** Distance to a ring's bound sphere. */
const boundD = (R: Ring, p: V3): number => len3(p[0] - R.c[0], p[1] - R.c[1], p[2] - R.c[2]) - R.b;

function sdf(p: V3): number {
  let m = pegD(p);
  const bc = boundD(CRUST, p);
  m = Math.min(m, bc > 0.1 ? bc : crustD(p));
  for (let i = 0; i < QUOITS.length; i++) {
    const Q = QUOITS[i];
    const b = boundD(Q, p);
    m = Math.min(m, b > 0.1 ? b : quoitD(Q, p));
  }
  return m;
}
function partAt(p: V3): number {
  D[1] = crustD(p);
  D[2] = pegD(p);
  for (let i = 0; i < 3; i++) D[3 + i] = quoitD(QUOITS[i], p);
  let m = 9;
  let id = 0;
  for (let i = 1; i < D.length; i++) {
    if (D[i] < m) {
      m = D[i];
      id = i;
    }
  }
  return id;
}

// ——— shading ———

/** The light every solid shares: the sky's key (a terminator), the cool fill on the shade side, the afterglow's gold
 *  rim on the edges facing it, a lacquer of glint. */
function lightUp(alb: RGB, n: V3, d: V3, rim: number, gloss: number): RGB {
  const nv = Math.max(0, -dot(n, d));
  const kl = dot(n, KEY);
  const key = smooth(-0.35, 0.75, kl);
  let c: RGB = mul3(alb, 0.1 + 1.0 * key);
  // the sky's cool on the shade side
  c = add3(c, [alb[0] * 0.08 + 16, alb[1] * 0.1 + 18, alb[2] * 0.3 + 52], 0.75 * smooth(0.2, -0.7, kl) * smooth(-0.6, 0.6, dot(n, COOL)));
  // the afterglow's warm on whatever faces it
  const g = dot(n, GLOW);
  c = add3(c, [alb[0] * 0.9 + 40, alb[1] * 0.6 + 20, alb[2] * 0.25], 0.8 * smooth(0.0, 0.9, g));
  // its rim: hot gold along the edges facing the glow
  c = add3(c, hx('#ffc860'), rim * (1 - nv) ** 1.6 * smooth(-0.35, 0.6, g + 0.25 * dot(n, KEY)));
  // and a broader warm sheen inside it, so the rim reads past the ink
  c = add3(c, hx('#f09838'), 0.7 * rim * (1 - nv) ** 1.3 * smooth(0.0, 0.7, g));
  const r = reflect(d, n);
  c = add3(c, hx('#ffe8b0'), gloss * smooth(0.9, 0.985, dot(r, GLOW)));
  c = add3(c, hx('#fff0c8'), gloss * 0.8 * smooth(0.86, 0.97, dot(r, KEY)));
  return c;
}

function shadeCrust(p: V3, n: V3, d: V3): RGB {
  const [x, y, z] = local(CRUST, p);
  const rho = len2(x, y);
  const th = Math.atan2(y, x);
  const a = rho - CRUST.R;
  const ph = Math.atan2(z * 1.18, a);
  // the bake: golden, browner on the crown (up, away from the tray) and on every puff, paler underneath
  const crown = smooth(-0.3, 1.0, Math.sin(ph) * 0.85 + Math.cos(ph) * 0.35);
  const puff = crustTube(th, ph) / CRUST.r - 1;
  let alb: RGB = lerp3(hx('#e8b46a'), hx('#c87830'), crown);
  alb = lerp3(alb, hx('#9a5220'), smooth(0.0, 0.14, puff) * (0.25 + 0.6 * crown));
  // leopard spots: a few ragged dark blisters on the crown, each in a brown halo
  const sp = fbm(th * 7 + 3, ph * 2.4 + 1, 3);
  alb = lerp3(alb, hx('#7a3a14'), smooth(0.62, 0.7, sp) * crown * 0.8);
  alb = lerp3(alb, hx('#2e160a'), smooth(0.7, 0.74, sp) * crown);
  // the torn pizza round its inner wall: a continuous band of sauce, a cream edge of cheese along its top, cheese
  // blobs stuck in it
  const cp = Math.cos(ph);
  const edge = -0.3 - 0.1 * Math.sin(th * 6 + 1.5 * Math.sin(th * 3)) - 0.04 * Math.sin(th * 17);
  if (cp < edge + 0.12 && Math.sin(ph) < 0.6) {
    if (cp > edge) alb = lerp3(hx('#fff0c0'), hx('#ffd070'), vnoise(th * 20, 2));
    else {
      const ch = fbm(th * 9, ph * 3 + 5, 2);
      alb = ch > 0.64 ? lerp3(hx('#ffe080'), hx('#f0a830'), smooth(0.64, 0.8, ch)) : lerp3(hx('#b81e12'), hx('#f04e26'), smooth(0.2, 0.6, ch));
    }
  }
  let c = lightUp(alb, n, d, 2.0, 0.35);
  // occlusion where it meets the peg
  const pd = len2(p[0], p[1]);
  c = mul3(c, 0.55 + 0.45 * smooth(0.05, 0.35, pd));
  return c;
}

function shadeQuoit(k: number, p: V3, n: V3, d: V3): RGB {
  const Q = QUOITS[k];
  const [x, y, z] = local(Q, p);
  const th = Math.atan2(y, x);
  const a = len2(x, y) - Q.R;
  const ph = Math.atan2(z, a);
  // twisted hemp: grooves running round the tube in a spiral
  const tw = Math.sin(th * 22 + ph * 3);
  let alb: RGB = lerp3(hx('#8a6a3a'), hx('#e0c088'), smooth(-0.6, 0.8, tw));
  if (tw < -0.75) alb = mul3(alb, 0.55);
  // its binding: a band of coloured tape round one side, its own twist
  const bt = (((th + 0.4 + k) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  if (bt < 1.4) alb = lerp3(hx(BIND[k]), mul3(hx(BIND[k]), 0.6), Math.abs(Math.sin(bt * 9)) < 0.15 ? 1 : 0);
  return lightUp(alb, n, d, 1.3, 0.15);
}

function shadePeg(p: V3, n: V3, d: V3): RGB {
  // white paint, worn; a red band near its top; the bare wood at its foot, stained by the grass
  let alb: RGB = hx('#e8e0d4');
  if (p[2] > PEG_TOP - 0.38 && p[2] < PEG_TOP - 0.2) alb = hx('#c42a1e');
  alb = mul3(alb, 0.85 + 0.15 * fbm(Math.atan2(p[1], p[0]) * 4, p[2] * 12, 2));
  if (p[2] < 0.14) alb = lerp3(alb, hx('#5a4a2a'), smooth(0.14, 0.02, p[2]));
  let c = lightUp(alb, n, d, 1.2, 0.3);
  // the crust's shade on it
  c = mul3(c, 0.5 + 0.5 * smooth(-0.1, 0.25, crustD(p)));
  return c;
}

function shade(id: number, p: V3, n: V3, d: V3): RGB {
  if (id === 1) return shadeCrust(p, n, d);
  if (id === 2) return shadePeg(p, n, d);
  return shadeQuoit(id - 3, p, n, d);
}

function inkW(a: number, b: number): number {
  if (!a || !b) return 3.4;
  return 2.4;
}

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 3, 11, 0.002, 110);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    const id = partAt(p);
    if (!id) return null;
    return { id, c: shade(id, p, normalAt(sdf, p, 0.002), d) };
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 90);
}

// ——— the dusk ———

/** Where the green meets the trees (card units), and the light's place low behind them. */
const HORIZON = CAM.proj([0, 60, 0])[1];
/** The afterglow's x on the card (the sky's hot spot and the tree line's gold rims round it). */
const SUN_X = 150;
/** The far tree line's top: rounded crowns, and the church tower with its spire at the right. */
function treeTop(x: number): number {
  let y = HORIZON - 16 - 12 * vnoise(x * 0.025, 1) - 7 * Math.abs(Math.sin(x * 0.07 + 2 * vnoise(x * 0.02, 4)));
  const tx = x - 446;
  if (Math.abs(tx) < 11) y = Math.min(y, HORIZON - 66);
  if (Math.abs(tx) < 12.5 && Math.abs(tx) > 11) y = Math.min(y, HORIZON - 70);
  if (Math.abs(tx) < 9) y = Math.min(y, HORIZON - 70 - (9 - Math.abs(tx)) * 3.2);
  return y;
}
function duskPx(x: number, y: number, o: Float32Array): void {
  // the sky: deep violet overhead, rose, then the afterglow low at the left
  const glow = Math.exp(-(((x - SUN_X) / 230) ** 2)) * smooth(HORIZON - 170, HORIZON, y);
  let c = lerp3(hx('#141634'), hx('#3a2650'), smooth(0, HORIZON, y));
  c = lerp3(c, hx('#a04a48'), smooth(HORIZON - 120, HORIZON, y) * 0.65);
  c = lerp3(c, hx('#e88a40'), glow * 0.85);
  c = lerp3(c, hx('#ffc070'), glow * smooth(HORIZON - 40, HORIZON, y) * 0.6);
  // stars at the top, away from the glow
  if (y < 90) {
    const i = Math.floor(x / 7);
    const j = Math.floor(y / 7);
    const h = hash(i, j + 31);
    if (h > 0.965 && len2(x - (i + 0.5) * 7, y - (j + 0.5) * 7) < 0.9) c = lerp3(c, hx('#e8e4ff'), 0.7 * smooth(90, 20, y));
  }
  const tt = treeTop(x);
  if (y > tt && y < HORIZON + 2) {
    // the tree line and the tower: dark navy, rimmed gold along their tops nearest the glow
    c = lerp3(hx('#1a1630'), hx('#161226'), smooth(tt, HORIZON, y));
    const near = Math.exp(-(((x - SUN_X) / 170) ** 2));
    if (y < tt + 2.2) c = lerp3(c, hx('#e0904a'), 0.8 * near + 0.15);
    // a lit window in the tower
    if (Math.abs(x - 446) < 3 && y > HORIZON - 52 && y < HORIZON - 42) c = hx('#c88a40');
  }
  if (y > HORIZON - 1) {
    // the village green: its depth from the ray, darker and hazier far off; mown stripes across it; blade tips catching the glow
    const d = CAM.ray(x, y);
    const eye = CAM.eye;
    const t = d[2] < -1e-4 ? -eye[2] / d[2] : 80;
    const gx = eye[0] + d[0] * t;
    const near = smooth(30, 3, t);
    const stripe = Math.floor(gx * 0.8 + 50) % 2 ? 1 : 0.84;
    // blades: upright streaks in the picture, finer with distance
    const f = 2.4 / Math.max(1, t);
    const blades = vnoise(x * f, y * 0.16 * f) * 0.6 + vnoise(x * 2.6 * f, y * 0.4 * f + 7) * 0.4;
    c = lerp3(hx('#0c160e'), hx('#2c4822'), smooth(0.25, 0.8, blades) * (0.4 + 0.6 * near));
    c = mul3(c, stripe);
    // the afterglow's sheen across the green, strongest low under the glow and towards the trees
    const sheen = Math.exp(-(((x - SUN_X) / 260) ** 2)) * smooth(3, 14, t);
    c = add3(c, hx('#7a4a2a'), 0.55 * sheen);
    // blade tips catching the glow, near
    c = add3(c, hx('#c8903a'), 0.35 * smooth(0.78, 0.92, blades) * near);
    // a haze where it meets the trees
    c = lerp3(c, hx('#5a3a40'), smooth(10, 40, t) * 0.5);
  }
  put(o, c);
}

/** The fete's bunting strung across the top, far off: small dim pennants, small warm bulbs between them. */
function bunting(ctx: Ctx): void {
  const strands: [number, number, number, number, number][] = [
    [-10, 22, 300, 44, 0],
    [270, 40, 570, 16, 1],
  ];
  const cols = ['#7a2a30', '#2a4a6a', '#7a6a2a', '#3a5a34', '#6a3a6a'];
  for (const [x0, y0, x1, y1, s] of strands) {
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2 + 16;
    const at = (t: number): [number, number] => [(1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * mx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * my + t * t * y1];
    ctx.save();
    ctx.strokeStyle = '#1c1428';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx, my, x1, y1);
    ctx.stroke();
    const n = 11;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const [x, y] = at(t);
      ctx.fillStyle = cols[(i + s * 2) % cols.length];
      ctx.strokeStyle = '#140c1c';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 6, y);
      ctx.lineTo(x + 6, y);
      ctx.lineTo(x + 0.5 * (hash(i, s) - 0.5), y + 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // a small warm bulb between this pennant and the next
      const [bx, by] = at(t + 0.5 / n);
      if (i < n - 1) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(bx, by + 2, 0, bx, by + 2, 6);
        g.addColorStop(0, rgba('#ffc070', 0.45));
        g.addColorStop(1, rgba('#ff9040', 0));
        ctx.fillStyle = g;
        ctx.fillRect(bx - 6, by - 4, 12, 12);
        ctx.restore();
        ctx.fillStyle = '#e8b060';
        ctx.beginPath();
        ctx.arc(bx, by + 2, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

// ——— the crisp devices ———

function inked(ctx: Ctx, draw: () => void, fill: string, w = 2): void {
  draw();
  ctx.lineWidth = w;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Where things are on the card. */
const ON = {
  crust: CAM.proj(CRUST.c),
  quoits: QUOITS.map((Q) => ({ c: CAM.proj(Q.c), r: Math.abs(CAM.proj(addV(Q.c, [1, 0, 0], Q.R))[0] - CAM.proj(Q.c)[0]) })),
  /** Where the crust struck the peg: the peg at the crust's height on its near inner edge. */
  strike: CAM.proj([0, 0, 1.0]),
};

/** Speed lines: three crisp streaks trailing each quoit back the way it flew (towards the peg). */
function speedArcs(ctx: Ctx): void {
  ctx.save();
  // kept off the crust: clipped to outside its outline (the ring's outer edge, lifted and lowered by its tube)
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    for (let i = 0; i < 48; i++) {
      const t = (i / 48) * Math.PI * 2;
      const rr = CRUST.R + CRUST.r * 1.15;
      const [x, y] = CAM.proj(addV(addV(addV(CRUST.c, CRUST.u, rr * Math.cos(t)), CRUST.v, rr * Math.sin(t)), CRUST.n, k * CRUST.r));
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.clip('evenodd');
  }
  ctx.lineCap = 'round';
  for (const { c, r } of ON.quoits) {
    const ax = ON.strike[0] - c[0];
    const ay = ON.strike[1] - c[1];
    const l = len2(ax, ay);
    const ux = ax / l;
    const uy = ay / l;
    for (let i = -1; i <= 1; i++) {
      const ox = -uy * i * r * 0.6;
      const oy = ux * i * r * 0.6;
      const s0 = r * (1.05 - 0.2 * Math.abs(i)) + 6;
      const s1 = s0 + (i === 0 ? 42 : 30);
      for (const [w, col] of [
        [7, INK],
        [3.6, '#fff0d0'],
      ] as [number, string][]) {
        ctx.lineWidth = w;
        ctx.strokeStyle = col;
        ctx.beginPath();
        ctx.moveTo(c[0] + ux * s0 + ox, c[1] + uy * s0 + oy);
        ctx.lineTo(c[0] + ux * s1 + ox, c[1] + uy * s1 + oy);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/** A crumb: a crisp, faceted fleck of crust, golden with a pale crumb face and an ink edge. */
function crumb(ctx: Ctx, x: number, y: number, s: number, a: number, seed: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  const pts: [number, number][] = [];
  const n = 5 + Math.floor(hash(seed, 2) * 2);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const rr = s * (0.65 + 0.45 * hash(seed, i + 5));
    pts.push([Math.cos(t) * rr, Math.sin(t) * rr * 0.8]);
  }
  const path = (): void => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
  };
  inked(ctx, path, hash(seed, 1) > 0.4 ? '#d08a3a' : '#f0c47a', 1.6);
  // its lit facet
  ctx.fillStyle = '#ffe0a0';
  ctx.beginPath();
  ctx.moveTo(pts[0][0] * 0.7, pts[0][1] * 0.7);
  ctx.lineTo(pts[1][0] * 0.7, pts[1][1] * 0.7);
  ctx.lineTo(pts[2][0] * 0.5, pts[2][1] * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The strike: a crisp inked burst behind the crust where it hit the peg, and crumbs bursting off it. */
function strike(ctx: Ctx): void {
  const [sx, sy] = ON.strike;
  // the burst: a jagged star of eight points, gold with a white heart
  const path = (): void => {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const t = (i / 16) * Math.PI * 2 + 0.2;
      const rr = i % 2 ? 15 : 42 + 12 * hash(i, 4);
      const px = sx + Math.cos(t) * rr * 1.2;
      const py = sy + Math.sin(t) * rr * 0.85;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.closePath();
  };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 50);
  g.addColorStop(0, rgba('#ffd080', 0.5));
  g.addColorStop(1, rgba('#ff9040', 0));
  ctx.fillStyle = g;
  ctx.fillRect(sx - 50, sy - 50, 100, 100);
  ctx.restore();
  inked(ctx, path, '#ffd860', 2.4);
  ctx.fillStyle = '#fffbe8';
  ctx.beginPath();
  ctx.ellipse(sx, sy, 8, 6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function crumbs(ctx: Ctx): void {
  // a few off the strike itself, bursting up past the peg
  const [kx, ky] = ON.strike;
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.42;
    const d = 46 + 18 * hash(i, 61);
    crumb(ctx, kx + Math.cos(a) * d * 1.3, ky + Math.sin(a) * d - 30, 5 + 2.5 * hash(i, 62), hash(i, 63) * 6, i + 40);
  }
  const [sx, sy] = ON.crust;
  // bursting up and out from the crust's top and sides
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (hash(i, 51) - 0.5) * 3.2;
    const rx = 150 + 30 * hash(i, 52);
    const ry = 86 + 24 * hash(i, 53);
    const x = sx + Math.cos(a) * rx;
    const y = sy + Math.sin(a) * ry - 6;
    if (y < 44 || x < 70 || x > 490) continue;
    crumb(ctx, x, y, 5.5 + 3 * hash(i, 54), hash(i, 55) * 6, i);
  }
}

/** Near grass tufts at the lower corners: dark blades, their tips catching the glow, crisp. */
function tufts(ctx: Ctx): void {
  const clumps: [number, number, number][] = [
    [18, 300, 1.2],
    [64, 304, 0.9],
    [500, 302, 1.1],
    [548, 300, 1.3],
    [150, 306, 0.7],
    [404, 306, 0.75],
    [126, 280, 0.55],
    [432, 282, 0.5],
  ];
  clumps.forEach(([cx, cy, s], k) => {
    for (let i = 0; i < 9; i++) {
      const lean = (hash(i, k + 70) - 0.5) * 0.9;
      const h = (26 + 24 * hash(i, k + 71)) * s;
      const x0 = cx + (i - 4) * 4 * s;
      const w = 3.2 * s;
      const tx = x0 + lean * h;
      const ty = cy - h;
      ctx.beginPath();
      ctx.moveTo(x0 - w, cy);
      ctx.quadraticCurveTo(x0 - w * 0.5 + lean * h * 0.4, cy - h * 0.6, tx, ty);
      ctx.quadraticCurveTo(x0 + w * 0.5 + lean * h * 0.4, cy - h * 0.6, x0 + w, cy);
      ctx.closePath();
      ctx.fillStyle = i % 3 ? '#1a2c16' : '#223a1a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fill();
      // the tip lit by the glow
      ctx.strokeStyle = '#d8a04a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x0 + lean * h * 0.6 - w * 0.3, cy - h * 0.62);
      ctx.quadraticCurveTo(x0 + lean * h * 0.8, cy - h * 0.85, tx, ty);
      ctx.stroke();
    }
  });
}

const L = keyLight({ x: SUN_X + 40, y: HORIZON - 20, col: '#ffa850', reach: 300, dark: '#0a0a20', fill: '#3a3070', hot: '#fff0c8', rimCol: '#ffd080' });

export const CRUSTEDGE_CARD: CardSceneSpec = {
  id: 'crustedge',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 150, r: 118 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, duskPx);
        bunting(ctx);
        L.surround(ctx, 0.35);
        // the crust's contact on the green (under its near side, its lowest point) and the peg's, and the shade
        // under its belly
        const [fx, fy] = CAM.proj(LOW);
        L.contact(ctx, fx + 4, fy + 4, 150, 16, 0.95);
        L.contact(ctx, fx + 4, fy + 2, 90, 7, 1);
        const [px, py] = CAM.proj([0, 0, 0]);
        L.contact(ctx, px + 4, py, 20, 5, 0.8);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        strike(ctx);
        paintSolids(ctx);
        speedArcs(ctx);
        crumbs(ctx);
        tufts(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.1, cool: 0.22, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.38, 0.5),
};

registerCardScene(CRUSTEDGE_CARD);
