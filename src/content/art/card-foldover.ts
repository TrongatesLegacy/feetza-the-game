// Fold Over's card (Rare: a still and one idle beat; the feet budget re-gate's FO6, the taco truck; painted in Rare
// batch 29, 2026-12-17). The card makes every 4th smack hit twice, so: at a food truck's serving hatch at night a whole
// pizza has just folded over like a taco with a SNAP, the molten cheese squeezed out of it, a ghost of the open pizza
// standing up behind it (the second hit). No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the molten cheese bursting out of the fold, white-gold
// at the snap. It lights the folded crust's top, the ledge and the hatch's inside round it; the hatch's strip light is
// only a dim cool rim along the flap; the truck and the street fall away to blue night. The folded pizza is painted
// pixel by pixel (its baked underside towards us: browned, leopard-charred and floured; its puffy crust lips; the
// fold's curve rolling under), the cheese as one shaded molten field (the overflow, the drips, the squirts and the
// puddle), every drop crisp with an ink edge.
//
// Far to near: the street and sky, the truck, the hatch's inside, the ghost of the open pizza, the folded pizza, its
// pepperoni and cheese, the snap (all still). Live (top): the fold snaps shut twice, a ghost flap swinging down onto it,
// a flash and a spit of cheese at each.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, flash, rareLive } from '../../art/scene/rare';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

/** The camera on the folded pizza (it is modelled in its own units, the pizza's radius 1): the fold's spine along x,
 *  across it y, up z. Turned YAW about the vertical (its left end nearer us, so we see a little into it) and seen PITCH
 *  from above, K px a unit, its point (0, 0, TZ) at (OX, OY) on the card. */
const YAW = 0.3;
const PITCH = 0.2;
const cP = Math.cos(YAW);
const sP = Math.sin(YAW);
const cB = Math.cos(PITCH);
const sB = Math.sin(PITCH);
const K = 160;
const OX = 300;
const OY = 194;
const TZ = 0.35;

/** The fold: its bend's radius, how far the two halves lean in as they rise (just snapped shut), the crust's half
 *  thickness and the lip's puff. */
const RHO = 0.3;
/** The bend runs on past upright by LEAN (rad) and the halves go on straight from there, leaning in. */
const LEAN = 0.33;
const PHI0 = Math.PI / 2 + LEAN;
const BEND = RHO * PHI0;
/** Where the bend ends (on the far side, y > 0), the halves' direction on from there and their outward normal. */
const P0: [number, number] = [RHO * Math.sin(PHI0), RHO * (1 - Math.cos(PHI0))];
const TW: [number, number] = [Math.cos(PHI0), Math.sin(PHI0)];
const NW: [number, number] = [Math.sin(PHI0), -Math.cos(PHI0)];
const TH = 0.03;
const PUFF = 0.075;

/** A point of the folded pizza (its own units) on the card. */
function toCard(x: number, y: number, z: number): [number, number] {
  const Xw = x * cP - y * sP;
  const Yw = x * sP + y * cP;
  return [OX + Xw * K, OY - (Yw * sB + (z - TZ) * cB) * K];
}

/** Where on the fold's cross-section a point s along the pizza (from the spine; − the near half) sits: [y, z]. */
function bendAt(s: number): [number, number] {
  const a = Math.abs(s);
  if (a <= BEND) return [Math.sign(s) * RHO * Math.sin(a / RHO), RHO * (1 - Math.cos(a / RHO))];
  return [Math.sign(s) * (P0[0] + TW[0] * (a - BEND)), P0[1] + TW[1] * (a - BEND)];
}
/** The half chord: how far from the spine the pizza reaches at x along it (its round edge). */
const chord = (x: number): number => Math.sqrt(Math.max(0, 1 - x * x));
/** A point of a lip on the card: x along, side −1 the near half, +1 the far one. */
const lipAt = (x: number, side: number): [number, number] => {
  const [y, z] = bendAt(side * chord(x));
  return toCard(x, y, z + TH * 0.5);
};

/** The snap: where the folded halves met at the top of the fold (card units); the one light. */
const SN: [number, number] = toCard(0, 0, bendAt(1)[1] + 0.02);
const L = keyLight({ x: SN[0], y: SN[1], col: '#ffa82a', reach: 210, dark: '#030a1e', fill: '#1d3c74', hot: '#fff6da', rimCol: '#ffd27a' });

/** Half the fold's length across the card (the ledge's lit stretch under it). */
const A = K * cP;
/** The ledge: its top's back edge (where the hatch's wall meets it) and its front edge, then its front face. */
const LEDGE = Math.round(OY - (0.45 * sB - TZ * cB) * K);
const LEDGE_F = Math.round(OY - (-0.4 * sB - TZ * cB) * K);
const LEDGE_B = LEDGE_F + 7;
/** Where the spine touches the ledge, under the fold's middle. */
const FOOT = toCard(0, 0, 0);
/** The hatch: its opening (the truck's side round it). */
const HATCH = { x0: 118, x1: 552, y0: 40, y1: LEDGE };
/** The truck's back corner (the street beyond it, to the left). */
const CORNER = 74;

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
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, oct = 4): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let o = 0; o < oct; o++) {
    s += a * vnoise(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s / (1 - 0.5 ** oct);
}

const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
type RGB = [number, number, number];
type V3 = [number, number, number];
const mixc = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const norm3 = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
/** A soft shoulder for bright values (a hot light rolls off to white rather than clipping). */
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…255, alpha 0…1); the result is laid over what's painted. */
function pixels(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, px: (x: number, y: number, out: Float32Array) => void): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const I0 = Math.floor(m.e + box.x * k);
  const J0 = Math.floor(m.f + box.y * k);
  const NI = Math.ceil(box.w * k) + 2;
  const NJ = Math.ceil(box.h * k) + 2;
  const [cv, cx] = makeCanvas(NI, NJ);
  const img = cx.createImageData(NI, NJ);
  const d = img.data;
  const out = new Float32Array(4);
  for (let j = 0; j < NJ; j++) {
    const y = (J0 + j + 0.5 - m.f) / k;
    for (let i = 0; i < NI; i++) {
      const x = (I0 + i + 0.5 - m.e) / k;
      out[3] = 0;
      px(x, y, out);
      if (out[3] <= 0) continue;
      const q = (j * NI + i) * 4;
      d[q] = out[0];
      d[q + 1] = out[1];
      d[q + 2] = out[2];
      d[q + 3] = Math.min(1, out[3]) * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

// ——— the light ———

/** How much of the cheese's light reaches (x, y) (0…1). */
const heat = (x: number, y: number, reach = 150): number => 1 / (1 + (Math.hypot(x - SN[0], (y - SN[1]) * 1.15) / reach) ** 2);

const KEY: RGB = [1.0, 0.66, 0.26];
const FILL: RGB = [0.16, 0.27, 0.52];
/** The night's own direction (cool, from up and left, over the street). */
const NIGHT = norm3([-0.55, -0.6, 0.6]);

/** Light a surface point: its albedo (0…255), its normal, (x, y) and a raised z for the light; returns rgb 0…255. The
 *  key's terminator is hard (a narrow step), so the forms read at shop size. */
function shadeAt(alb: RGB, n: V3, x: number, y: number, o: { gain?: number; amb?: number; spec?: number; shine?: number; lz?: number } = {}): RGB {
  const lx = SN[0] - x;
  const ly = SN[1] - 14 - y;
  const lz = o.lz ?? 70;
  const ll = Math.hypot(lx, ly, lz);
  const dot = (n[0] * lx + n[1] * ly + n[2] * lz) / ll;
  const term = smooth(0.02, 0.2, dot) * (0.45 + 0.55 * Math.max(0, dot));
  const f = heat(x, y) * (o.gain ?? 1) * 2.1;
  const amb = (o.amb ?? 1) * (0.22 + 0.4 * Math.max(0, n[0] * NIGHT[0] + n[1] * NIGHT[1] + n[2] * NIGHT[2]));
  // a warm bounce off the lit ledge and the cheese puddle into the downward faces
  const bounce = (0.2 + Math.max(0, n[1]) * 1.6) * 0.75 * heat(x, LEDGE, 110);
  let r = alb[0] * (KEY[0] * term * f + FILL[0] * amb + 0.7 * bounce);
  let g = alb[1] * (KEY[1] * term * f + FILL[1] * amb + 0.4 * bounce);
  let b = alb[2] * (KEY[2] * term * f + FILL[2] * amb + 0.15 * bounce);
  if (o.spec) {
    // a glossy highlight half way between the light and us
    const hx = lx / ll;
    const hy = ly / ll;
    const hz = lz / ll + 1;
    const hl = Math.hypot(hx, hy, hz);
    const s = Math.max(0, (n[0] * hx + n[1] * hy + n[2] * hz) / hl) ** (o.shine ?? 30) * o.spec * f;
    r += 255 * s;
    g += 225 * s;
    b += 170 * s;
  }
  return [tone(r), tone(g), tone(b)];
}

// ——— the street, the truck and the hatch ———

/** Far roofs along the street at the left (their tops, a few lit windows). */
const ROOFS = Array.from({ length: 8 }, (_, i) => ({ x0: -10 + i * 12 + hash(i, 4) * 6, top: 150 + hash(i, 5) * 60 }));

function backdrop(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, (x, y, o) => {
    let c: RGB;
    if (x < CORNER) {
      // the street beyond the truck: a deep blue night, lighter low down over the town, stars, the far roofs
      const t = y / H;
      c = mixc([6, 12, 34], [24, 44, 92], t ** 1.4);
      if (hash(Math.floor(x * 1.3), Math.floor(y * 1.3)) > 0.996 && y < 170) c = mixc(c, [190, 210, 255], 0.6);
      const roof = ROOFS.find((r) => x >= r.x0 && x < r.x0 + 13);
      if (roof && y > roof.top) {
        c = mixc([8, 14, 32], [12, 20, 40], fbm(x * 0.1, y * 0.1, 2));
        const wx = Math.floor((x - roof.x0) / 4.3);
        const wy = Math.floor((y - roof.top) / 9);
        if ((x - roof.x0) % 4.3 > 1.6 && (y - roof.top) % 9 > 4 && hash(wx + roof.x0 * 7, wy) > 0.8) c = [120, 96, 60];
      }
      // the pavement
      if (y > 268) c = mixc([14, 22, 44], [8, 12, 26], (y - 268) / 32);
    } else {
      const inHatch = x > HATCH.x0 && x < HATCH.x1 && y > HATCH.y0 && y < HATCH.y1;
      if (inHatch) {
        c = hatchInside(x, y);
      } else {
        c = truckSide(x, y);
      }
    }
    o[0] = c[0];
    o[1] = c[1];
    o[2] = c[2];
    o[3] = 1;
  });
}

/** The truck's side: deep teal paint, panel seams and rivets; the back corner rounded towards us with a cool rim off
 *  the street; the raised hatch flap over the opening (its ribbed underside) and the panel under the ledge. */
function truckSide(x: number, y: number): RGB {
  let alb: RGB = [36, 112, 124];
  // the paint's slight mottle and a little road grime low down
  const m = fbm(x * 0.03, y * 0.05, 3);
  alb = mixc(alb, [24, 80, 92], m * 0.5);
  alb = mixc(alb, [40, 44, 40], smooth(200, 300, y) * 0.35 * fbm(x * 0.08, y * 0.02, 3));
  let n: V3 = [0, 0, 1];
  // the rounded back corner
  if (x < CORNER + 22) {
    const k = sat((CORNER + 22 - x) / 22);
    n = norm3([-k * 1.4, 0, 1]);
  }
  // the flap over the hatch: tilted up towards us, ribbed, its strip light along its lower edge
  if (y < HATCH.y0 && x > HATCH.x0 - 10) {
    alb = [34, 40, 52];
    const rib = Math.abs(((x - HATCH.x0) % 26) - 13) / 13;
    n = norm3([0, 0.75 + 0.1 * rib, 0.5]);
    if (rib > 0.85) alb = [22, 26, 34];
  }
  // panel seams (vertical) and rivets along them
  for (const sx of [CORNER + 30, 300, 470]) {
    const d = Math.abs(x - sx);
    if (d < 1.2 && (y > LEDGE_B || y < HATCH.y0 - 2 || x < HATCH.x0)) alb = mixc(alb, [8, 20, 26], 0.8);
    if (d > 3 && d < 6 && Math.abs(((y + 7) % 22) - 11) < 1.6 && (y > LEDGE_B + 4 || x < HATCH.x0)) {
      alb = mixc(alb, [120, 170, 180], 0.4);
    }
  }
  // a stripe of trim under the ledge
  if (y > LEDGE_B + 16 && y < LEDGE_B + 22) alb = [150, 44, 40];
  let c = shadeAt(alb, n, x, y, { gain: 0.7, amb: 2.6 });
  // the street's cool rim on the corner
  if (x > CORNER && x < CORNER + 5) c = mixc(c, [110, 150, 210], 0.4 * (1 - (x - CORNER) / 5));
  // the shadow under the ledge's lip
  if (y > LEDGE_B && y < LEDGE_B + 18) c = mixc(c, [2, 6, 16], 0.65 * (1 - (y - LEDGE_B) / 18));
  // the strip light: a thin cool-white line along the flap's edge, only a dim rim
  if (y < HATCH.y0 && y > HATCH.y0 - 5 && x > HATCH.x0 && x < HATCH.x1) {
    const s = 1 - Math.abs(y - (HATCH.y0 - 2.5)) / 2.5;
    c = mixc(c, [190, 214, 245], 0.7 * s);
  }
  return c;
}

/** Inside the hatch: the dim galley (a steel back wall in panels, a shelf of tubs and a rail of hanging tools at the
 *  sides), lit warm round the cheese and falling to navy, the strip light's faint wash at the top. */
function hatchInside(x: number, y: number): RGB {
  let alb: RGB = [92, 100, 112];
  let n: V3 = [0, 0, 1];
  // brushed steel panels
  const p = Math.floor((x - HATCH.x0) / 72);
  alb = mixc(alb, [70, 76, 90], hash(p, 3) * 0.5);
  alb = mixc(alb, [120, 126, 138], 0.25 * vnoise(x * 0.8, y * 0.02));
  if (((x - HATCH.x0) % 72) < 1.4) alb = [30, 34, 44];
  // the shelf, back left and back right, with tubs on it
  const shelfY = 118;
  if (y > shelfY && y < shelfY + 6) {
    alb = [130, 136, 146];
    n = [0, -0.5, 0.86];
  } else if (y > shelfY - 26 && y < shelfY) {
    const tub = ((x - HATCH.x0) % 30) / 30;
    if (tub > 0.12 && tub < 0.82 && (x < 190 || x > 430)) {
      const k = (tub - 0.47) / 0.35;
      alb = mixc([170, 60, 40], [220, 190, 90], hash(Math.floor((x - HATCH.x0) / 30), 9));
      n = norm3([k * 0.9, 0, 1]);
      if (y < shelfY - 22) alb = [200, 204, 210];
    }
  }
  // the hanging tools at the right: a ladle and tongs' dark shapes
  for (const [tx, len] of [[506, 70], [522, 56], [536, 64]] as const) {
    if (Math.abs(x - tx) < 1.6 && y > HATCH.y0 + 6 && y < HATCH.y0 + 6 + len) alb = [40, 42, 48];
    if (Math.hypot(x - tx, (y - (HATCH.y0 + 6 + len)) * 1.3) < 7) {
      alb = [70, 74, 84];
      n = norm3([(x - tx) / 7, (y - (HATCH.y0 + 6 + len)) / 7, 0.8]);
    }
  }
  // the rail
  if (y > HATCH.y0 + 4 && y < HATCH.y0 + 7) alb = [120, 124, 132];
  let c = shadeAt(alb, n, x, y, { gain: 0.9, amb: 0.95 });
  // deeper away from the light, and darker into the hatch's corners
  const edge = Math.min(x - HATCH.x0, HATCH.x1 - x, y - HATCH.y0) / 18;
  c = mixc([4, 8, 20], c, sat(edge) * 0.6 + 0.4);
  // the strip light's faint cool wash down the wall's top
  const wash = Math.exp(-(y - HATCH.y0) / 22) * 0.35;
  c = [c[0] + 50 * wash, c[1] + 62 * wash, c[2] + 80 * wash];
  // the opening's rubber seal
  const s = Math.min(x - HATCH.x0, HATCH.x1 - x, y - HATCH.y0);
  if (s < 3.5) c = mixc(c, [10, 14, 20], 0.85);
  return c;
}


/** The ledge: a thin steel counter (its top seen at a glance, catching the cheese warm and a smeared reflection of
 *  the fold), its front edge a bright line, its front face. */
function ledge(ctx: Ctx): void {
  pixels(ctx, { x: HATCH.x0 - 16, y: LEDGE - 1, w: W - HATCH.x0 + 16, h: LEDGE_B - LEDGE + 2 }, (x, y, o) => {
    if (y < LEDGE || y > LEDGE_B) return;
    let alb: RGB = [150, 156, 166];
    let n: V3;
    const top = y < LEDGE_F;
    if (top) {
      alb = mixc(alb, [190, 196, 206], vnoise(x * 0.05, y * 1.5) * 0.4);
      n = [0, -0.9, 0.42];
    } else {
      n = [0, 0.1, 1];
      alb = [110, 116, 128];
    }
    let c = shadeAt(alb, norm3(n), x, y, { gain: 1.0, amb: 0.9, spec: 0.7, shine: 14 });
    if (top) {
      // the fold's reflection in the steel: a smeared warm band under it
      const u = (x - OX) / (A + 20);
      if (Math.abs(u) < 1) c = mixc(c, [190, 120, 50], 0.35 * (1 - u * u) * smooth(LEDGE, LEDGE_F, y));
      // its back edge darker where it meets the wall
      c = mixc(c, [10, 12, 20], 0.6 * (1 - smooth(LEDGE, LEDGE + 4, y)));
    }
    // the front edge's bright line
    if (Math.abs(y - LEDGE_F) < 0.9) c = mixc(c, [255, 222, 176], 0.5 * heat(x, y, 220) + 0.2);
    o[0] = c[0];
    o[1] = c[1];
    o[2] = c[2];
    o[3] = 1;
  });
}

// ——— the ghost of the open pizza ———

/** The ghost: the open pizza a moment before it folded, leaning behind the fold. */
const GHOST = { x: SN[0] - 2, y: SN[1] - 42, rx: 146, ry: 46, rot: -0.1 };
/** The ghost's pepperoni (in its ellipse's units). */
const GHOST_PEPS: [number, number][] = [[-0.5, -0.32], [-0.14, -0.62], [0.26, -0.5], [0.56, -0.24], [-0.22, -0.05], [0.18, 0.0], [-0.66, 0.2], [0.6, 0.3], [0.0, -0.3], [-0.3, 0.45], [0.3, 0.5]];

/** The pizza open, a moment before: see-through and pale, its toppings towards us, leaning behind the fold; two pairs
 *  of swing lines from its sides down onto the fold (it came down twice). */
function ghost(ctx: Ctx): void {
  const { x: GX, y: GY, rx: R, ry: RY, rot } = GHOST;
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  ctx.save();
  pixels(ctx, { x: GX - R - 4, y: GY - R * 0.6, w: R * 2 + 8, h: R * 1.2 }, (x, y, o) => {
    const dx = x - GX;
    const dy = y - GY;
    const ex = (dx * cr + dy * sr) / R;
    const ey = (-dx * sr + dy * cr) / RY;
    const rho = Math.hypot(ex, ey);
    if (rho > 1) return;
    let c: RGB;
    if (rho > 0.87) c = mixc([240, 196, 124], [196, 134, 72], smooth(0.87, 1, rho));
    else if (rho > 0.83) c = [214, 84, 52];
    else {
      c = mixc([255, 238, 184], [246, 204, 124], fbm(x * 0.05, y * 0.08, 3));
      for (const [px, py] of GHOST_PEPS) {
        if (Math.hypot(ex - px, ey - py) < 0.15) c = [222, 72, 60];
      }
    }
    c = mixc(c, [210, 228, 255], 0.22);
    o[0] = c[0];
    o[1] = c[1];
    o[2] = c[2];
    o[3] = 0.66 * (1 - 0.45 * smooth(-0.2, 0.7, ey)) * (rho > 0.97 ? (1 - rho) * 33 : 1);
  });
  ctx.translate(GX, GY);
  ctx.rotate(rot);
  ctx.strokeStyle = rgba('#f0f6ff', 0.9);
  ctx.lineWidth = 2.2;
  ctx.setLineDash([8, 5]);
  ctx.beginPath();
  ctx.ellipse(0, 0, R, RY, 0, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const sgn of [-1, 1]) {
    const [tx, ty] = lipAt(sgn * 0.8, -1);
    for (const [k, w, al] of [[0, 4.3, 0.95], [11, 3.1, 0.75]] as const) {
      const x0 = GX + sgn * (R * 0.95 + k) - 4;
      const y0 = GY - sgn * R * sr - 4;
      const x1 = tx + sgn * (22 + k);
      const y1 = ty + 6 + k * 0.6;
      ctx.strokeStyle = rgba('#e8f2ff', al);
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x0 + sgn * (24 + k), (y0 + y1) / 2, x1, y1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x1 + sgn * 3, y1 - 9);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1 + sgn * 9, y1 - 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ——— the folded pizza, ray-marched ———

/** The crust's baked underside (towards us): golden brown, leopard char spots, a dusting of flour. (x, y) in texels of
 *  the pizza (about a card unit each), s how far from the spine. */
function underside(x: number, y: number, s: number): RGB {
  let c: RGB = [196, 126, 60];
  c = mixc(c, [150, 86, 38], fbm(x * 0.04, y * 0.05, 3) * 0.6 + s * 0.2);
  const ci = Math.floor(x / 11);
  const cj = Math.floor(y / 9);
  let spot = 0;
  let halo = 0;
  for (let di = -1; di <= 1; di++) {
    for (let dj = -1; dj <= 1; dj++) {
      const a = ci + di;
      const b = cj + dj;
      if (hash(a, b * 3 + 1) > 0.36) continue;
      const px = (a + hash(a, b)) * 11;
      const py = (b + hash(b, a + 7)) * 9;
      const r = 1.2 + hash(a + 3, b) * 2.6;
      const d = Math.hypot(x - px, (y - py) * 1.2) * (0.85 + 0.3 * vnoise(x * 0.9, y * 0.9));
      spot = Math.max(spot, smooth(r + 0.6, r - 0.6, d));
      halo = Math.max(halo, smooth(r * 2.4, r, d));
    }
  }
  c = mixc(c, [140, 74, 30], halo * 0.45);
  c = mixc(c, [46, 24, 14], spot * 0.9);
  c = mixc(c, [236, 220, 192], smooth(0.58, 0.78, fbm(x * 0.02 + 40, y * 0.03, 3)) * 0.25);
  return c;
}

/** The crust's lip: puffy, golden, blistered. */
function lipCol(x: number, y: number): RGB {
  let c: RGB = [240, 186, 104];
  const b = fbm(x * 0.09 + 5, y * 0.16, 3);
  c = mixc(c, [186, 106, 44], smooth(0.5, 0.62, b) * 0.6);
  c = mixc(c, [64, 32, 16], smooth(0.67, 0.72, b) * 0.85);
  return c;
}

/** The pepperoni on the pizza's top (x, s on the pizza). */
const DISC_PEPS: [number, number][] = [[-0.62, -0.32], [-0.3, -0.6], [0.05, -0.36], [0.4, -0.62], [0.66, -0.2], [-0.5, 0.36], [-0.12, 0.64], [0.2, 0.3], [0.55, 0.5], [-0.8, 0.05]];
/** The pizza's top (inside the fold): melted cheese over sauce, pepperoni, at (x, s) on the pizza. */
function toppingCol(x: number, s: number): RGB {
  const n = fbm(x * 9 + 3, s * 9, 3);
  let c: RGB = mixc([250, 214, 120], [228, 170, 72], n);
  c = mixc(c, [190, 44, 22], smooth(0.62, 0.7, fbm(x * 5 + 9, s * 5 + 2, 3)) * 0.8);
  for (const [px, ps] of DISC_PEPS) {
    const d = Math.hypot(x - px, s - ps);
    if (d < 0.13) {
      c = mixc([200, 52, 34], [120, 22, 14], smooth(0.06, 0.13, d));
      if (d > 0.11) c = [70, 14, 8];
    }
  }
  return c;
}

/** `prof`'s answers (set by each call, read straight after). */
let pD = 0;
let pS = 0;
/** Where the folded pizza is, as distances (its own units): the point's distance from the bent cross-section
 *  (− inside the fold) into pD, and how far along the pizza from the spine it is into pS. */
function prof(y: number, z: number): void {
  const ay = Math.abs(y);
  const ry = ay - P0[0];
  const rz = z - P0[1];
  const along = ry * TW[0] + rz * TW[1];
  if (along > 0) {
    pD = ry * NW[0] + rz * NW[1];
    pS = (y < 0 ? -1 : 1) * (BEND + along);
  } else {
    pD = Math.hypot(y, z - RHO) - RHO;
    pS = (y < 0 ? -1 : 1) * RHO * Math.atan2(ay, RHO - z);
  }
}
const smax = (a: number, b: number, k: number): number => -smin(-a, -b, k);
const smin = (a: number, b: number, k: number): number => {
  const h = sat(0.5 + (0.5 * (b - a)) / k);
  return b + (a - b) * h - k * h * (1 - h);
};
/** The filling's top along the slit: swelling out of it at the middle (squeezed by the snap), below the lips at the
 *  ends. */
const fillTop = (x: number): number => bendAt(chord(x))[1] + 0.1 * (1 - x * x) ** 2 - 0.06;

let pMat = 0;
/** The fold's distance at a point of its own (pMat: 0 the crust, 1 the filling). */
function foldSd(x: number, y: number, z: number): number {
  prof(y, z);
  const e = Math.max(Math.abs(pS) - chord(x), Math.abs(x) - 1);
  const th = TH + PUFF * smooth(-0.16, -0.01, e);
  const ad = Math.abs(pD);
  const q = e + th;
  const crust = q > 0 ? Math.hypot(ad, q) - th : ad - th;
  const fill = smax(smax(pD + th * 0.9, z - fillTop(x), 0.05), Math.abs(x) - 0.93, 0.04);
  pMat = crust < fill ? 0 : 1;
  return Math.min(crust, fill);
}

/** The light on the fold: the cheese and the snap, a line along the slit just in front of it (its own units). */
const LIGHT_Y = -0.3;
const LIGHT_Z = fillTop(0) + 0.22;
/** The night's direction (the world's), from up, left and in front. */
const NIGHT_W = norm3([-0.55, -0.5, 0.65]);

const FOLD_BOX = (() => {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= 40; i++) {
    const x = -1 + i / 20;
    for (const side of [-1, 1]) {
      const [sx, sy] = lipAt(x, side);
      xs.push(sx);
      ys.push(sy);
    }
    const [bx, by] = toCard(x, 0, 0);
    xs.push(bx);
    ys.push(by);
  }
  const x0 = Math.floor(Math.min(...xs)) - 8;
  const y0 = Math.floor(Math.min(...ys)) - 30;
  return { x: x0, y: y0, w: Math.ceil(Math.max(...xs)) + 8 - x0, h: Math.ceil(Math.max(...ys)) + 8 - y0 };
})();

/** Shade the fold at a point of its own (x, y, z), its normal n (the world's), its card point (sx, sy). */
function foldShade(x: number, y: number, z: number, nw: V3, sx: number, sy: number): RGB {
  prof(y, z);
  const e = Math.max(Math.abs(pS) - chord(x), Math.abs(x) - 1);
  const inner = pD < 0;
  // the light (its own units) from the nearest point of the line in front of the slit
  const lx = Math.max(-0.55, Math.min(0.55, x)) - x;
  const ly = LIGHT_Y - y;
  const lz = LIGHT_Z - z;
  const ld = Math.hypot(lx, ly, lz);
  // the light's direction in the world's
  const lwx = (lx * cP - ly * sP) / ld;
  const lwy = (lx * sP + ly * cP) / ld;
  const lwz = lz / ld;
  const ndl = nw[0] * lwx + nw[1] * lwy + nw[2] * lwz;
  const fall = 1 / (1 + (ld / 0.8) ** 2);
  let alb: RGB;
  let spec = 0.15;
  if (pMat === 1) {
    // the filling: molten cheese, glowing (the light itself)
    const n = fbm(x * 8, z * 8, 3);
    let c: RGB = mixc([240, 140, 34], [255, 226, 128], 0.5 + 0.5 * n);
    const up = Math.max(0, nw[2]);
    c = mixc(c, [255, 246, 214], up * 0.5 * heat(sx, sy, 70));
    const hv = nw[0] * -0.2 + nw[1] * -0.5 + nw[2] * 0.85;
    const sp = Math.max(0, hv) ** 22;
    return [tone(c[0] + 255 * sp), tone(c[1] + 250 * sp), tone(c[2] + 230 * sp)];
  }
  if (e > -0.14) {
    alb = lipCol(x * 110 + 200, pS * 110);
    spec = 0.45;
  } else if (inner) {
    alb = toppingCol(x, pS);
    spec = 0.35;
  } else {
    alb = underside(x * 105 + 300, pS * 105 + 200, Math.abs(pS));
  }
  let k = Math.min(1, smooth(-0.12, 0.3, ndl) * (0.45 + 0.55 * Math.max(0, ndl)) * fall * 2.2);
  // the lip catches the cheese's glow all round (it spills over it)
  if (e > -0.14) k = Math.max(k, 0.5 * smooth(-0.14, -0.06, e));
  const hv = heat(sx, sy);
  const g = 0.8 + 0.5 * hv;
  const lit: RGB = [alb[0] * 1.14 * g, alb[1] * 0.97 * g, alb[2] * 0.74 * g];
  const amb = 0.55 + 0.7 * Math.max(0, nw[0] * NIGHT_W[0] + nw[1] * NIGHT_W[1] + nw[2] * NIGHT_W[2]);
  const sh: RGB = mixc([alb[0] * 0.36 * amb, alb[1] * 0.34 * amb, alb[2] * 0.36 * amb], [26 * amb, 40 * amb, 78 * amb], 0.5);
  let c = mixc(sh, lit, k);
  // the warm bounce off the ledge and the puddle into what faces down
  const down = Math.max(0, -nw[2]);
  const bo = (0.25 + down) * heat(sx, FOOT[1], 110) * smooth(FOOT[1] - 70, FOOT[1], sy);
  c = [c[0] + alb[0] * 0.75 * bo, c[1] + alb[1] * 0.38 * bo, c[2] + alb[2] * 0.08 * bo];
  // the street's cool rim on what turns away from us to the left
  const facing = Math.max(0, nw[1] * -cB + nw[2] * sB);
  const rim = (1 - facing) ** 3 * Math.max(0, -nw[0] * 0.8 + nw[2] * 0.3);
  c = [c[0] + 70 * rim, c[1] + 110 * rim, c[2] + 200 * rim];
  // a wet highlight half way between the light and us
  const hx = lwx;
  const hy = lwy - cB;
  const hz = lwz + sB;
  const hl = Math.hypot(hx, hy, hz) || 1;
  const s = Math.max(0, (nw[0] * hx + nw[1] * hy + nw[2] * hz) / hl) ** 26 * spec * fall * 2;
  c = [c[0] + 255 * s, c[1] + 232 * s, c[2] + 180 * s];
  return [tone(c[0]), tone(c[1]), tone(c[2])];
}

/** The folded pizza pixel by pixel: a ray from the camera through each pixel marched to the fold; the silhouette
 *  antialiased from the ray's nearest pass. */
function foldPx(sx: number, sy: number, o: Float32Array, px: number): void {
  const a = (sx - OX) / K;
  const b = (OY - sy) / K;
  // the ray (the world's): from in front of the plane through (0, 0, TZ), along the camera's forward
  const ox = a;
  const oy = b * sB - 4 * cB;
  const oz = TZ + b * cB + 4 * sB;
  // the bound: a sphere round the fold
  const cy0 = oy;
  const cz0 = oz - 0.45;
  const bq = cy0 * cB - cz0 * sB;
  const cq = ox * ox + cy0 * cy0 + cz0 * cz0 - 1.25 * 1.25;
  const disc = bq * bq - cq;
  if (disc < 0) return;
  let t = -bq - Math.sqrt(disc);
  const t1 = -bq + Math.sqrt(disc);
  let best = 1e9;
  let bestT = t;
  let hit = false;
  for (let i = 0; i < 140 && t < t1; i++) {
    const yw = oy + cB * t;
    const zw = oz - sB * t;
    const x = ox * cP + yw * sP;
    const y = -ox * sP + yw * cP;
    const d = foldSd(x, y, zw);
    if (d < best) {
      best = d;
      bestT = t;
    }
    if (d < 0.0008) {
      hit = true;
      bestT = t;
      break;
    }
    t += Math.max(d * 0.7, 0.0015);
  }
  const cov = hit ? 1 : 1 - best / px;
  if (cov <= 0) return;
  const yw = oy + cB * bestT;
  const zw = oz - sB * bestT;
  const x = ox * cP + yw * sP;
  const y = -ox * sP + yw * cP;
  // the normal (its own units), then the world's
  const E = 0.002;
  const gx = foldSd(x + E, y, zw) - foldSd(x - E, y, zw);
  const gy = foldSd(x, y + E, zw) - foldSd(x, y - E, zw);
  const gz = foldSd(x, y, zw + E) - foldSd(x, y, zw - E);
  foldSd(x, y, zw);
  const nl = norm3([gx, gy, gz]);
  const nw: V3 = [nl[0] * cP - nl[1] * sP, nl[0] * sP + nl[1] * cP, nl[2]];
  let c = foldShade(x, y, zw, nw, sx, sy);
  // an ink line round the silhouette
  if (!hit) c = mixc(c, [40, 16, 8], 0.85);
  o[0] = c[0];
  o[1] = c[1];
  o[2] = c[2];
  o[3] = cov;
}

/** Paint the fold (its ray march per pixel, at the context's resolution). */
function fold(ctx: Ctx): void {
  const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  const px = 1.2 / (K * k);
  pixels(ctx, FOLD_BOX, (x, y, o) => foldPx(x, y, o, px));
}

// ——— the pepperoni and the cheese ———

/** The slit's middle on the card at x along the fold. */
const slitAt = (x: number): [number, number] => {
  const [ax, ay] = lipAt(x, -1);
  const [bx, by] = lipAt(x, 1);
  return [(ax + bx) / 2, (ay + by) / 2];
};

/** The pepperoni squeezed up out of the slit: cupped slices tipped at angles, their rims crisp and lit from below. */
const PEPS = [-0.62, -0.4, -0.18, 0.2, 0.42, 0.62].map((u, i) => {
  const [x, y] = slitAt(u);
  return { x, y: y - 6 - 3 * (1 - Math.abs(u)), r: 12 + 5 * (1 - Math.abs(u)) + hash(i, 61) * 2, ry: 0.45 + 0.2 * (1 - Math.abs(u)), rot: u * 0.9 + (hash(i, 62) - 0.5) * 0.2 };
});

function pepperoni(ctx: Ctx): void {
  for (const [i, p] of PEPS.entries()) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    const g = ctx.createRadialGradient(-p.r * 0.2, p.r * 0.4 * p.ry, 0, 0, 0, p.r);
    g.addColorStop(0, '#d24a30');
    g.addColorStop(0.65, '#9a2818');
    g.addColorStop(1, '#4a0e08');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.r, p.r * p.ry, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffb28a', 0.55);
    for (let k = 0; k < 6; k++) {
      const a = hash(i, k) * TAU;
      const d = hash(i, k + 9) * p.r * 0.7;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d * p.ry, 1.4, 1.0 * p.ry + 0.3, 0, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = '#2a0604';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.r, p.r * p.ry, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffc078', 0.85);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.r - 1.6, p.r * p.ry - 1.4, 0, 0.3, Math.PI - 0.3);
    ctx.stroke();
    ctx.fillStyle = rgba('#ffffff', 0.8);
    ctx.beginPath();
    ctx.ellipse(-p.r * 0.35, -p.r * p.ry * 0.35, 2.4, 1.1, -0.3, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

/** The molten cheese as one field: blobs (round), capsules (a run of cheese between two points, its radius tapering)
 *  and flat ellipses (the puddle on the ledge), joined smoothly. */
type Blob = { k: 'b'; x: number; y: number; r: number } | { k: 'c'; x0: number; y0: number; x1: number; y1: number; r0: number; r1: number } | { k: 'e'; x: number; y: number; rx: number; ry: number };

/** The drips over the near lip, down the crust: where along the lip (−1…1) and how long. */
const DRIPS: [number, number][] = [[-0.7, 18], [-0.46, 34], [-0.24, 22], [0.0, 46], [0.24, 30], [0.5, 40], [0.72, 16]];

const CHEESE: Blob[] = (() => {
  const out: Blob[] = [];
  // a bead of cheese along the slit, thickest at the snap
  for (let i = 0; i <= 26; i++) {
    const u = -0.86 + (i / 26) * 1.72;
    const [x, y] = slitAt(u);
    const mid = Math.exp(-(u * u) / 0.08);
    out.push({ k: 'b', x: x + (hash(i, 1) - 0.5) * 5, y: y - 2 - 4 * mid + (hash(i, 2) - 0.5) * 3, r: 4 + 2.5 * (1 - Math.abs(u)) + 5 * mid + hash(i, 3) * 2.5 });
  }
  // the drips over the near lip, down the crust
  for (const [u, len] of DRIPS) {
    const [x, y0] = lipAt(u, -1);
    out.push({ k: 'c', x0: x, y0: y0 - 4, x1: x - 1, y1: y0 + len, r0: 4.8, r1: 2.4 });
    out.push({ k: 'b', x: x - 1, y: y0 + len + 2.5, r: 3.8 });
  }
  // a fat tongue over the near lip at the middle
  {
    const [x, y] = lipAt(0.08, -1);
    out.push({ k: 'c', x0: x - 26, y0: y - 3, x1: x + 22, y1: y - 2, r0: 7, r1: 6.5 });
    out.push({ k: 'c', x0: x + 4, y0: y, x1: x + 7, y1: y + 22, r0: 7.5, r1: 5.5 });
    out.push({ k: 'b', x: x + 7, y: y + 26, r: 6.5 });
  }
  // the squirt up out of the snap, breaking into blobs at its top
  out.push({ k: 'c', x0: SN[0] - 2, y0: SN[1] + 4, x1: SN[0] - 8, y1: SN[1] - 36, r0: 9.5, r1: 5.5 });
  out.push({ k: 'c', x0: SN[0] - 8, y0: SN[1] - 36, x1: SN[0] - 4, y1: SN[1] - 54, r0: 5.5, r1: 3.8 });
  out.push({ k: 'b', x: SN[0] + 6, y: SN[1] - 68, r: 5.2 });
  out.push({ k: 'b', x: SN[0] - 10, y: SN[1] - 78, r: 3.8 });
  out.push({ k: 'b', x: SN[0] + 16, y: SN[1] - 86, r: 2.8 });
  // the squirts out of the fold's two ends, where the lips pinch together
  for (const sgn of [-1, 1]) {
    const [tx, ty] = slitAt(sgn * 0.9);
    out.push({ k: 'c', x0: tx - sgn * 6, y0: ty - 2, x1: tx + sgn * 8, y1: ty - 4, r0: 6, r1: 5.5 });
    out.push({ k: 'c', x0: tx + sgn * 8, y0: ty - 4, x1: tx + sgn * 12, y1: ty + 12, r0: 5.5, r1: 3 });
    out.push({ k: 'b', x: tx + sgn * 13, y: ty + 16, r: 4 });
    out.push({ k: 'b', x: tx + sgn * 15, y: ty + 30, r: 2.8 });
  }
  // the puddle round the fold's foot on the ledge
  out.push({ k: 'e', x: FOOT[0] + 10, y: FOOT[1] + 3, rx: 52, ry: 4.5 });
  out.push({ k: 'e', x: FOOT[0] - 70, y: FOOT[1] + 9, rx: 22, ry: 3 });
  return out;
})();

/** Drops flung off the snap, crisp (each its own small shaded bead). */
const SPLATS = Array.from({ length: 22 }, (_, i) => {
  const a = -Math.PI / 2 + (hash(i, 31) - 0.5) * 2.6;
  const d = 40 + hash(i, 32) * 70;
  return { x: SN[0] + Math.cos(a) * d * 1.3, y: SN[1] - 8 + Math.sin(a) * d * 0.9, r: 1.4 + hash(i, 33) * 2.6 };
});

function cheeseSd(x: number, y: number): number {
  let d = 1e9;
  for (const b of CHEESE) {
    let e: number;
    if (b.k === 'b') {
      if (Math.abs(x - b.x) > b.r + 20 || Math.abs(y - b.y) > b.r + 20) continue;
      e = Math.hypot(x - b.x, y - b.y) - b.r;
    } else if (b.k === 'c') {
      const dx = b.x1 - b.x0;
      const dy = b.y1 - b.y0;
      const t = sat(((x - b.x0) * dx + (y - b.y0) * dy) / (dx * dx + dy * dy));
      const px = b.x0 + dx * t;
      const py = b.y0 + dy * t;
      if (Math.abs(x - px) > 30 || Math.abs(y - py) > 30) continue;
      e = Math.hypot(x - px, y - py) - (b.r0 + (b.r1 - b.r0) * t);
    } else {
      if (Math.abs(y - b.y) > 20 || Math.abs(x - b.x) > b.rx + 20) continue;
      e = (Math.hypot((x - b.x) / b.rx, (y - b.y) / b.ry) - 1) * b.ry;
    }
    d = smin(d, e, 4);
  }
  for (const s of SPLATS) {
    if (Math.abs(x - s.x) > 8 || Math.abs(y - s.y) > 8) continue;
    d = Math.min(d, Math.hypot(x - s.x, y - s.y) - s.r);
  }
  return d;
}

const CHEESE_BOX = { x: FOLD_BOX.x - 50, y: 6, w: FOLD_BOX.w + 100, h: LEDGE_F + 6 };

/** The cheese pixel by pixel: molten and glowing (the light), white-gold near the snap, saturated orange where thin,
 *  browned blisters where thick, a hard terminator and a wet specular, an ink edge. */
function cheesePx(x: number, y: number, o: Float32Array): void {
  const d = cheeseSd(x, y);
  if (d > 1.2) return;
  const e = 0.7;
  const gx = cheeseSd(x + e, y) - cheeseSd(x - e, y);
  const gy = cheeseSd(x, y + e) - cheeseSd(x, y - e);
  const th = sat(-d / 7);
  const h = Math.sqrt(th);
  const n = norm3([gx * (1 - h) * 1.2, gy * (1 - h) * 1.2, 0.45 + h]);
  const hot = heat(x, y, 55);
  let c: RGB = mixc([232, 128, 30], [255, 222, 120], h);
  c = mixc(c, [255, 244, 212], smooth(0.3, 0.9, hot) * (0.3 + 0.5 * h));
  c = mixc(c, [196, 110, 40], smooth(0.66, 0.74, fbm(x * 0.16, y * 0.16, 3)) * h * 0.6);
  const lx = SN[0] - x;
  const ly = SN[1] - 30 - y;
  const ll = Math.hypot(lx, ly, 60);
  const dot = (n[0] * lx + n[1] * ly + n[2] * 60) / ll;
  const lit = 0.62 + 0.45 * smooth(0.1, 0.3, dot);
  c = [c[0] * lit, c[1] * lit, c[2] * lit];
  c = mixc(c, [170, 70, 40], smooth(0.15, -0.3, dot) * (1 - hot) * 0.45);
  const s = Math.max(0, n[0] * -0.3 + n[1] * -0.55 + n[2] * 0.78) ** 24;
  c = [c[0] + 255 * s, c[1] + 250 * s, c[2] + 230 * s];
  c = [tone(c[0] * 1.08), tone(c[1] * 1.05), tone(c[2])];
  if (d > -1.3) c = mixc(c, [120, 44, 8], 0.85 * smooth(-1.3, 0.2, d));
  o[0] = c[0];
  o[1] = c[1];
  o[2] = c[2];
  o[3] = sat(1 - d / 1.2);
}

// ——— the snap ———

/** The SNAP: a white-gold starburst where the halves met, two rings, impact ticks round it. */
function snap(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, SN[0], SN[1] - 4, 50, '#ffcc66', 0.4);
  glowAt(ctx, SN[0], SN[1] - 4, 20, '#fff6e0', 0.7);
  ctx.restore();
  ctx.save();
  ctx.translate(SN[0], SN[1] - 6);
  const N = 12;
  const p = new Path2D();
  for (let i = 0; i < N * 2; i++) {
    const a = (i / (N * 2)) * TAU - Math.PI / 2;
    const r = (i % 2 ? 8 : 20 + (hash(i, 7) - 0.3) * 12);
    if (i) p.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.82);
    else p.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.82);
  }
  p.closePath();
  ctx.fillStyle = rgba('#fff3c8', 0.9);
  ctx.fill(p);
  ctx.strokeStyle = rgba('#ffb040', 0.9);
  ctx.lineWidth = 1.4;
  ctx.stroke(p);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, 0, 6, 4.5, 0, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 1.6;
  for (const [r, a] of [[44, 0.55], [62, 0.3]] as const) {
    ctx.strokeStyle = rgba('#ffe6a8', a);
    ctx.beginPath();
    ctx.ellipse(0, 4, r, r * 0.5, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#fff2d0', 0.85);
  ctx.lineWidth = 2;
  for (const a of [-2.7, -2.25, -0.9, -0.45, -1.57 - 0.25, -1.57 + 0.25]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 40, Math.sin(a) * 34);
    ctx.lineTo(Math.cos(a) * 56, Math.sin(a) * 47);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the picture ———

function world(ctx: Ctx): void {
  backdrop(ctx);
  L.surround(ctx, 0.55);
  ledge(ctx);
  // the light thrown on the hatch's inside behind the fold
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, SN[0], SN[1], 230, '#ff9a30', 0.18, 0.8);
  ctx.restore();
  ghost(ctx);
  // the fold's contact on the ledge, along its spine
  const [ax, ay] = toCard(-0.85, 0, 0);
  const [bx, by] = toCard(0.85, 0, 0);
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    L.contact(ctx, ax + (bx - ax) * t, ay + (by - ay) * t + 1, 34, 5, 0.95);
  }
  fold(ctx);
  // the cheese's glow under the cheese, so its drops keep their edges
  L.bloom(ctx, 0.4, 50);
  pixels(ctx, CHEESE_BOX, cheesePx);
  pepperoni(ctx);
  L.pool(ctx, FOOT[0] + 10, FOOT[1] + 6, 90, 5, 0.25);
  snap(ctx);
}

export const FOLDOVER_CARD: CardSceneSpec = {
  id: 'foldover',
  frame: 'window',
  motion: 'idle',
  focus: { x: 300, y: 150, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.12, cool: 0.3, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.45),
};

/** The beat (0…1): the near half swings open and slaps back onto the fold (to SNAPS[0]), again (to SNAPS[1]), a
 *  flash and a spit of cheese at each. */
const SNAPS = [0.32, 0.72];

/** The near half's rim, before it turns (x, y, z along the round edge; worked out once, not every frame). */
const FLAP_RIM = Array.from({ length: 41 }, (_, i) => {
  const x = -1 + i / 20;
  const [y, z] = bendAt(-chord(x));
  return { x, y, z };
});

/** The near half swinging open (o 0 shut … 1 fallen open towards us, about the spine): its outline, see-through. */
function flap(ctx: Ctx, o: number): void {
  const th = o * 1.25;
  const c = Math.cos(th);
  const sn = Math.sin(th);
  ctx.save();
  ctx.beginPath();
  for (const [i, { x, y, z }] of FLAP_RIM.entries()) {
    // turned about the spine (y 0, z 0) away from the far half
    const [px, py] = toCard(x, y * c - z * sn, y * sn + z * c);
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = rgba('#e8b070', 0.45);
  ctx.fill();
  ctx.strokeStyle = rgba('#fff4dc', 0.9);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

// ——— the ambient: what keeps moving between the snaps (loops never pause) ———

/** A wisp of steam off the molten cheese: pale gold where the cheese's light catches it from below. */
function wisp(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  if (a <= 0.005 || r <= 0) return;
  const g = ctx.createRadialGradient(x, y + r * 0.4, 0, x, y, r);
  g.addColorStop(0, rgba('#fff8ea', a));
  g.addColorStop(0.5, rgba('#e8c8a0', a * 0.55));
  g.addColorStop(1, rgba('#4a4a5a', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** Steam rising off the cheese along the slit, thickest at the snap: where along it (−0.8…0.8), how often a loop. */
const STEAM = Array.from({ length: 14 }, (_, i) => ({ u: -0.8 + ((i + hash(i, 301) * 0.7) / 14) * 1.6, c: 1 + (i % 2), ph: hash(i, 302), lean: (hash(i, 303) - 0.5) * 24, r: 6 + hash(i, 304) * 5, sway: 1 + (i % 3) }));
/** The town's windows beyond the truck (as the backdrop lays them out): lit ones that dim and come back (someone
 *  moving about, a television), dark ones that light up for a while. */
const WINDOWS = (() => {
  const out: { x: number; y: number; lit: boolean; n: number; ph: number }[] = [];
  for (const [ri, r] of ROOFS.entries()) {
    for (let wy = 0; r.top + wy * 9 + 9 < 268; wy++) {
      for (let wx = 0; wx < 3; wx++) {
        const x = r.x0 + wx * 4.3 + 1.6;
        if (x + 2.7 > Math.min(CORNER, r.x0 + 13)) continue;
        // (where two roofs overlap the backdrop paints the first one's windows)
        if (ROOFS.findIndex((o) => x >= o.x0 && x < o.x0 + 13) !== ri) continue;
        const lit = hash(wx + r.x0 * 7, wy) > 0.8;
        const pick = hash(wx * 13 + Math.floor(r.x0), wy * 5 + 7);
        if (lit ? pick < 0.5 : pick < 0.08) out.push({ x, y: r.top + wy * 9 + 4, lit, n: 1 + Math.floor(pick * 4) % 2, ph: hash(out.length, 305) });
      }
    }
  }
  return out;
})();

/** The ambient: steam keeps rising off the molten cheese along the fold, wet light keeps sliding down the drips over
 *  the lip, the snap's heat throbs, and the town's windows beyond the truck dim and light. The snaps ride on top. */
function foldAmbient(k: CardLive): RareAmbient {
  const steam = k.calm ? STEAM.slice(0, 5) : STEAM;
  const drips = DRIPS.map(([u, len], i) => {
    const [x, y0] = lipAt(u, -1);
    return { x, y0, len, c: 1 + (i % 2), ph: hash(i, 306) };
  });
  return {
    draw(ctx, p) {
      ctx.save();
      // the windows
      for (const w of WINDOWS) {
        const v = 0.5 + 0.5 * Math.sin(TAU * (w.n * p + w.ph));
        if (w.lit) {
          ctx.fillStyle = rgba('#0c1428', 0.75 * smooth(0.55, 1, v));
        } else {
          ctx.fillStyle = rgba('#e0b070', 0.9 * smooth(0.6, 1, v));
        }
        ctx.fillRect(w.x, w.y, 2.7, 5);
      }
      // the snap's heat
      const th = 0.5 + 0.5 * Math.sin(TAU * 3 * p) * (0.7 + 0.3 * Math.sin(TAU * p + 1.3));
      glowFast(ctx, SN[0], SN[1] - 4, 64, '#ffcc66', 0.08 + 0.22 * th);
      // wet light sliding down the drips
      for (const d of drips) {
        const q = (((p * d.c + d.ph) % 1) + 1) % 1;
        const y = d.y0 - 2 + q * q * (d.len + 2);
        const a = Math.sin(Math.PI * q) ** 1.5;
        glowFast(ctx, d.x - 1.5, y, 7, '#fffaf0', 1 * a);
        glowFast(ctx, d.x - 1.5, y, 3.5, '#ffffff', 1 * a);
      }
      // the steam
      for (const s of steam) {
        const q = (((p * s.c + s.ph) % 1) + 1) % 1;
        const [x0, y0] = slitAt(s.u);
        const mid = Math.exp(-(s.u * s.u) / 0.1);
        const x = x0 + s.lean * q + Math.sin(TAU * (s.sway * p + s.ph)) * 5 * q;
        const y = y0 - 8 - q * (110 + 50 * mid);
        wisp(ctx, x, y, s.r * (0.7 + 1.6 * q) * (1 + 0.4 * mid), (0.5 + 0.2 * mid) * Math.min(1, q / 0.12) * (1 - q) ** 1.1);
      }
      ctx.restore();
    },
  };
}

registerCardScene(
  FOLDOVER_CARD,
  rareLive({
    loop: 4.5,
    at: 1,
    dur: 2,
    ambient: foldAmbient,
    setup() {
      return {
        beat() {},
        draw(ctx, u) {
          for (const [i, sn] of SNAPS.entries()) {
            const start = i ? SNAPS[0] + 0.06 : 0.02;
            if (u > start && u < sn) {
              const p = (u - start) / (sn - start);
              // open fast, a hang, then slapped shut
              const op = p < 0.45 ? smooth(0, 0.45, p) : 1 - ((p - 0.45) / 0.55) ** 2.2;
              flap(ctx, op);
            }
            const f = flash(u - sn, 0.22);
            if (f > 0) {
              glowFast(ctx, SN[0], SN[1] - 4, 120, '#ffb040', 0.55 * f);
              glowFast(ctx, SN[0], SN[1] - 4, 44, '#fff6e0', 0.95 * f);
            }
            const t = (u - sn) * 4;
            if (t > 0 && t < 1) {
              for (let k = 0; k < 10; k++) {
                const a = -Math.PI / 2 + (hash(k + i * 10, 51) - 0.5) * 2.4;
                const v = 50 + hash(k, 52) * 60;
                const x = SN[0] + Math.cos(a) * v * t;
                const y = SN[1] - 8 + Math.sin(a) * v * t + 60 * t * t;
                glowFast(ctx, x, y, 5 + 3 * hash(k, 53), '#ffd060', 0.9 * (1 - t));
              }
            }
          }
        },
      };
    },
  }),
);
