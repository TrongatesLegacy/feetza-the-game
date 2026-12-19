// Gambler's Crust's card (Common: a still; Common batch 21, the gate's GC1, the hand). The card trades a little damage
// for more critical hits, so the picture is the gamble paying off: at a poker table a fanned hand of five playing cards
// baked from pizza crust (a toasted, puffed rim round a floured face, the pips printed as pepperoni), the 2, 3, 4 and 5
// of pepperoni and, last, turned up and lifting out of the fan, the ace: a straight flush, the lucky hit.
//
// Lit with the kit's lighting pass (keyLight): the one light is the ace itself, glowing hot red-gold from within (a
// white-hot heart at its big pepperoni), the brightest thing in the picture. Its light falls across the other four
// cards (warmest on the 5 beside it, falling off to the 2), lights the chips' near sides, pools on the felt and warms
// the panelling behind; the green-shaded lamp hanging over the table is only a faint cool cone at the top, its light a
// cool green sheen on the chips' tops and the felt (the contrast: red-gold against bottle green).
//
// Far to near: the card room's panelled walnut wall (raised panels, grain, warmed round the ace), the lamp's shade at the
// top left, the table's far leather rail, the green baize (its nap, the ace's pool, the chips' and the fan's contact
// shadows), the front rail's padded oxblood leather (studs, a seam, the ace's streak along it) and the table's apron.
// Traced pixel by pixel with march.ts as solids, every edge inked: the five crust cards (each a slab with a puffed,
// toasted rim and its printed face: corner indices, pepperoni pips) and three stacks of clay chips and a loose one (each
// chip a lit solid: edge spots, an inlaid top).
//
// Scale: the fan about three quarters of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth } from '../../art/scene/pixels';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#140a0c';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

// ——— the camera (world units: z up, y away from us; the felt at z = 0) ———

const CAM = camera({ cx: 268, cy: 250, k: 900, pitch: 0.2, dist: 6 });
const EYE = CAM.eye;

// ——— the fan of cards ———

/** A card's half width and height, its corners' radius, the slab's half thickness and the puffed rim's radius. */
const HW = 0.34;
const HH = 0.5;
const RC = 0.075;
const SLAB = 0.018;
const RR = 0.042;
/** The fan's pivot (where the cards cross, low on each) and how far it leans back. */
const PIV: V3 = [-0.02, 0.1, 0.3];
const TB = 0.22;
const VP: V3 = [0, Math.sin(TB), Math.cos(TB)];
const NF: V3 = [0, -Math.cos(TB), Math.sin(TB)];

interface Card {
  c: V3;
  r: V3;
  u: V3;
  n: V3;
  rank: number;
}
/** The five cards, left (at the back) to right (in front): the 2, 3, 4, 5 and the ace, turned a little further and
 *  lifting out of the fan. */
const CARDS: Card[] = [0, 1, 2, 3, 4].map((i) => {
  const ace = i === 4;
  const th = ((ace ? 40 : -32 + 16 * i) * Math.PI) / 180;
  const ct = Math.cos(th);
  const st = Math.sin(th);
  // its up (along the fan from the pivot) and across, in the fan's leaning plane; its face a hair turned per card
  const u: V3 = [st, ct * VP[1], ct * VP[2]];
  const r: V3 = [ct, -st * VP[1], -st * VP[2]];
  const along = HH - 0.14 + (ace ? 0.09 : 0);
  const off = (i - 2) * 0.052 + (ace ? 0.04 : 0);
  const c: V3 = [PIV[0] + u[0] * along + NF[0] * off, PIV[1] + u[1] * along + NF[1] * off, PIV[2] + u[2] * along + NF[2] * off];
  return { c, r, u, n: NF, rank: ace ? 1 : i + 2 };
});
const ACE = CARDS[4];
/** The ace's light: a little off its face's middle, in the world and on the card. */
const GLOW_W: V3 = [ACE.c[0] + NF[0] * 0.16, ACE.c[1] + NF[1] * 0.16, ACE.c[2] + NF[2] * 0.16];
const GLOW = CAM.proj(ACE.c);
/** The lamp over the table: its cool light from above, a little from the left. */
const LAMP = norm([-0.25, 0.15, 1]);

/** A rounded rectangle's signed distance in a card's face. */
function rrect(x: number, y: number): number {
  const dx = Math.abs(x) - (HW - RC);
  const dy = Math.abs(y) - (HH - RC);
  return len2(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - RC;
}

/** A card's local coordinates: across, up, off its face (towards us). */
const LOC: [number, number, number] = [0, 0, 0];
function local(k: Card, p: V3): void {
  const qx = p[0] - k.c[0];
  const qy = p[1] - k.c[1];
  const qz = p[2] - k.c[2];
  LOC[0] = qx * k.r[0] + qy * k.r[1] + qz * k.r[2];
  LOC[1] = qx * k.u[0] + qy * k.u[1] + qz * k.u[2];
  LOC[2] = qx * k.n[0] + qy * k.n[1] + qz * k.n[2];
}

/** A card's distance at local (x, y, n): the floured slab, and the rim puffed up round it like a crust. */
function cardD(x: number, y: number, n: number): number {
  const q = rrect(x, y);
  if (q > 0.08 || Math.abs(n) > 0.1) return Math.max(q, Math.abs(n) - RR) - 0.002;
  const slab = Math.max(q, Math.abs(n) - SLAB);
  const rim = len2(q + RR, n) - RR;
  return Math.min(slab, rim);
}

// ——— the chips ———

/** A chip's radius and half thickness; each stack's place on the felt, its colour and its count. */
const CR = 0.17;
const CH = 0.024;
interface Stack {
  x: number;
  y: number;
  n: number;
  col: string;
  spot: string;
}
const STACKS: Stack[] = [
  { x: -1.22, y: 0.36, n: 6, col: '#2a2a34', spot: '#e8e0d0' },
  { x: -0.9, y: -0.44, n: 8, col: '#c42a26', spot: '#f4ece0' },
  { x: 1.08, y: -0.26, n: 7, col: '#2858c0', spot: '#f4ece0' },
];
/** Every chip: its middle (with a little jitter up the stack) and its stack. A loose red chip lies flat in front. */
const CHIPS: { x: number; y: number; z: number; s: number }[] = [];
STACKS.forEach((s, si) => {
  for (let j = 0; j < s.n; j++) CHIPS.push({ x: s.x + (hash(j, si * 7 + 1) - 0.5) * 0.03, y: s.y + (hash(j, si * 7 + 2) - 0.5) * 0.03, z: CH + j * (CH * 2 + 0.002), s: si });
});
CHIPS.push({ x: 0.78, y: -0.66, z: CH, s: 1 });
/** Each stack's bounding cylinder (the march tests its chips only near it). */
const STACK_TOP = STACKS.map((s) => s.n * (CH * 2 + 0.002) + 0.01);

function chipD(px: number, py: number, pz: number, c: { x: number; y: number; z: number }): number {
  const d2 = len2(px - c.x, py - c.y) - CR + 0.008;
  const dz = Math.abs(pz - c.z) - CH + 0.008;
  return len2(Math.max(d2, 0), Math.max(dz, 0)) + Math.min(Math.max(d2, dz), 0) - 0.008;
}

/** The nearest part: its distance and which (a card's index, or 10 + a chip's index). */
const D = [0, 0];
function nearest(p: V3): void {
  let d = 9;
  let who = -1;
  for (let i = 0; i < 5; i++) {
    local(CARDS[i], p);
    const dc = cardD(LOC[0], LOC[1], LOC[2]);
    if (dc < d) {
      d = dc;
      who = i;
    }
  }
  for (let si = 0; si < STACKS.length; si++) {
    const s = STACKS[si];
    const bound = Math.max(len2(p[0] - s.x, p[1] - s.y) - CR - 0.03, p[2] - STACK_TOP[si]);
    if (bound > 0.05) {
      if (bound < d) d = bound;
      continue;
    }
    for (let k = 0; k < CHIPS.length - 1; k++) {
      if (CHIPS[k].s !== si) continue;
      const dk = chipD(p[0], p[1], p[2], CHIPS[k]);
      if (dk < d) {
        d = dk;
        who = 10 + k;
      }
    }
  }
  const last = CHIPS.length - 1;
  const dl = chipD(p[0], p[1], p[2], CHIPS[last]);
  if (dl < d) {
    d = dl;
    who = 10 + last;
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

// ——— the printed faces ———

/** The index glyphs (2, 3, 4, 5, A), drawn once at paint into a mask and read per sample; dropped after the paint. */
const GLYPHS = ['2', '3', '4', '5', 'A'];
const GC = 64;
let glyphMask: Uint8Array | null = null;
function buildGlyphs(): void {
  const [, g] = makeCanvas(GC * GLYPHS.length, GC);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 60px Fredoka, sans-serif`;
  GLYPHS.forEach((s, i) => g.fillText(s, i * GC + GC / 2, GC / 2 + 3));
  const d = g.getImageData(0, 0, GC * GLYPHS.length, GC).data;
  glyphMask = new Uint8Array(GC * GLYPHS.length * GC);
  for (let i = 0; i < glyphMask.length; i++) glyphMask[i] = d[i * 4 + 3];
}
/** Is (gx, gy) in the glyph (both -0.5…0.5 across its cell)? */
function inGlyph(gi: number, gx: number, gy: number): boolean {
  if (!glyphMask || Math.abs(gx) >= 0.5 || Math.abs(gy) >= 0.5) return false;
  const i = Math.floor((gx + 0.5) * GC);
  const j = Math.floor((0.5 - gy) * GC);
  return glyphMask[j * GC * GLYPHS.length + gi * GC + i] > 110;
}

/** The pips' places on a card's face (its rank), and their radius. */
const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[0, 0.24], [0, -0.24]],
  3: [[0, 0.26], [0, 0], [0, -0.26]],
  4: [[-0.12, 0.25], [0.12, 0.25], [-0.12, -0.25], [0.12, -0.25]],
  5: [[-0.12, 0.25], [0.12, 0.25], [0, 0], [-0.12, -0.25], [0.12, -0.25]],
};
const PIP_R = 0.07;
const ACE_R = 0.16;
/** The index's cell (its middle from the corner) and size; the small pip under it. */
const IDX = { x: HW - 0.1, y: HH - 0.115, s: 0.19 };
const SUIT = { x: HW - 0.1, y: HH - 0.24, r: 0.036 };

/** What's printed at (x, y) on a card's face: 0 nothing, 1 an index glyph, 2 a pip (and its distance from the pip's
 *  middle over its radius in `PIPQ`). */
const PIPQ = [0, 0, 0];
function printAt(k: Card, x: number, y: number): number {
  const gi = k.rank === 1 ? 4 : k.rank - 2;
  // the corner indices: top left, and bottom right upside down
  for (const sg of [1, -1]) {
    const gx = (sg * x + IDX.x) / IDX.s;
    const gy = (sg * y - IDX.y) / IDX.s;
    if (inGlyph(gi, gx, gy)) return 1;
    const sd = len2(sg * x + SUIT.x, sg * y - SUIT.y);
    if (sd < SUIT.r) {
      PIPQ[0] = sd / SUIT.r;
      PIPQ[1] = (sg * x + SUIT.x) / SUIT.r;
      PIPQ[2] = (sg * y - SUIT.y) / SUIT.r;
      return 2;
    }
  }
  const r = k.rank === 1 ? ACE_R : PIP_R;
  for (const [px, py] of PIPS[k.rank]) {
    const d = len2(x - px, y - py);
    if (d < r) {
      PIPQ[0] = d / r;
      PIPQ[1] = (x - px) / r;
      PIPQ[2] = (y - py) / r;
      return 2;
    }
  }
  return 0;
}

// ——— shading ———

/** The ace's light at p: its direction and strength (falling off fast: a small hot source). */
function aceAt(p: V3): [V3, number] {
  const dx = GLOW_W[0] - p[0];
  const dy = GLOW_W[1] - p[1];
  const dz = GLOW_W[2] - p[2];
  const l = len3(dx, dy, dz);
  return [[dx / l, dy / l, dz / l], 2.5 / (1 + l * l * 2.6)];
}

/** Light a surface: the ace's warm key, a dim room fill, the lamp's cool green from above and a cool rim; a sheen. */
function light(alb: RGB, p: V3, n: V3, rd: V3, spec: number, rough: number): RGB {
  const [ld, li] = aceAt(p);
  const diff = Math.max(0, dot(n, ld)) * 0.85 + 0.15 * Math.max(0, dot(n, ld) + 0.4);
  const key = hx('#ff9c50');
  let c: RGB = [(alb[0] * key[0] * diff * li) / 255, (alb[1] * key[1] * diff * li) / 255, (alb[2] * key[2] * diff * li) / 255];
  c = add3(c, [(alb[0] * 56) / 255, (alb[1] * 50) / 255, (alb[2] * 58) / 255], 0.45 + 0.2 * n[2]);
  const lw = Math.max(0, dot(n, LAMP));
  c = add3(c, [(alb[0] * 120) / 255, (alb[1] * 190) / 255, (alb[2] * 150) / 255], 0.34 * lw * lw);
  const fr = 1 - Math.abs(dot(n, rd));
  c = add3(c, hx('#6a9a8a'), smooth(0.5, 0.9, fr) * Math.max(0, n[2] + 0.2) * 0.5);
  if (spec > 0) {
    const hv = norm([ld[0] - rd[0], ld[1] - rd[1], ld[2] - rd[2]]);
    c = add3(c, hx('#fff0d8'), spec * Math.pow(Math.max(0, dot(n, hv)), rough) * li * 1.3);
    const hl = norm([LAMP[0] - rd[0], LAMP[1] - rd[1], LAMP[2] - rd[2]]);
    c = add3(c, hx('#c8f0d8'), spec * 0.5 * Math.pow(Math.max(0, dot(n, hl)), rough));
  }
  return c;
}

/** The toasted crust of a rim: gold to brown with char flecks and lit bubbles. */
function crust(x: number, y: number, s: number): RGB {
  const b = fbm(x * 30 + s, y * 30, 3);
  let c = lerp3(hx('#a85c22'), hx('#eab462'), smooth(0.25, 0.75, b));
  const f = fbm(x * 70 + 9 + s, y * 70, 2);
  if (f > 0.7) c = lerp3(c, hx('#4a2410'), 0.75);
  // the bake's blisters: small round bubbles, golden with a shine on top and a browned foot
  const bx = (x + 1) * 22;
  const by = (y + 1) * 22;
  const ix = Math.floor(bx);
  const iy = Math.floor(by);
  if (hash(ix + s, iy) > 0.55) {
    const d = len2(bx - ix - 0.5, by - iy - 0.5);
    if (d < 0.34) c = d > 0.26 ? lerp3(c, hx('#7a3c14'), 0.6) : lerp3(hx('#f4c87a'), hx('#fff0c8'), smooth(0.2, 0.0, len2(bx - ix - 0.42, by - iy - 0.6)));
  }
  return c;
}

/** A pepperoni pip at (qx, qy) across it (-1…1; q its distance from the middle): a cupped red disc, a darker lip,
 *  round flecks of fat, a shine on its upper left. */
function pepperoni(q: number, qx: number, qy: number): RGB {
  let c = lerp3(hx('#a8160e'), hx('#d42c18'), 0.5 + 0.5 * fbm(qx * 3 + 4, qy * 3, 2));
  // the fat: small round flecks, one at most a cell
  const fx = (qx + 1) / 0.34;
  const fy = (qy + 1) / 0.34;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  if (hash(ix, iy + 40) > 0.45) {
    const ox = 0.3 + 0.4 * hash(ix, iy + 41);
    const oy = 0.3 + 0.4 * hash(ix + 7, iy);
    if (len2(fx - ix - ox, fy - iy - oy) < 0.16 + 0.08 * hash(ix + 3, iy)) c = lerp3(c, hx('#f0a088'), 0.7);
  }
  // cupped: its lip darker, a lit inner edge on the far side
  c = mul3(c, 1 - 0.4 * smooth(0.78, 0.95, q));
  if (q > 0.62 && q < 0.78 && qx + qy > 0.3) c = lerp3(c, hx('#ff8060'), 0.4);
  const sh = len2(qx + 0.32, qy - 0.36);
  c = lerp3(c, hx('#fff0e0'), smooth(0.2, 0.04, sh) * 0.9);
  return c;
}

/** The parts' ids: card i's face 1 + i, its rim 6 + i, its print 11 + i; chip k 20 + k. */
function idAt(p: V3, who: number): number {
  if (who >= 10) return 20 + (who - 10);
  const k = CARDS[who];
  local(k, p);
  const [x, y, n] = LOC;
  const q = rrect(x, y);
  if (q > -0.07 || n < SLAB - 0.004) return 6 + who;
  return printAt(k, x, y) ? 11 + who : 1 + who;
}

function shade(id: number, p: V3, rd: V3): RGB {
  const n = normalAtP(p);
  if (id >= 20) {
    const c = CHIPS[id - 20];
    const s = STACKS[c.s];
    const qx = p[0] - c.x;
    const qy = p[1] - c.y;
    const a = Math.atan2(qy, qx);
    const r = len2(qx, qy);
    let alb = hx(s.col);
    if (n[2] < 0.6) {
      // the edge: six spots round it
      const f = (((a / TAU) * 6 + c.z * 13) % 1 + 1) % 1;
      if (f < 0.22) alb = hx(s.spot);
      // the chip's lower edge in its neighbour's shadow
      if (p[2] - c.z < -CH * 0.55) alb = mul3(alb, 0.6);
    } else {
      // the top: a ring of dashes, an inlaid cream middle with a red slice printed on it
      const f = (((a / TAU) * 12) % 1 + 1) % 1;
      if (r > CR * 0.7 && r < CR * 0.8 && f < 0.5) alb = hx(s.spot);
      else if (r < CR * 0.56) {
        alb = hx('#efe2c4');
        if (r > CR * 0.5) alb = mul3(alb, 0.7);
        const ang = (((a - 1.2) % TAU) + TAU) % TAU;
        if (r < CR * 0.36 && r > CR * 0.08 && ang < 0.9) alb = hx('#c8341e');
      }
    }
    let lit = light(alb, p, n, rd, 0.7, 40);
    const [ld, li] = aceAt(p);
    const fr = 1 - Math.abs(dot(n, rd));
    lit = add3(lit, hx('#ffb060'), smooth(0.45, 0.9, fr) * Math.max(0, dot(n, ld)) * li * 0.8);
    if (n[2] < 0.6) lit = add3(lit, mul3(alb, 0.5), Math.max(0, -n[1]) * 0.12);
    return lit;
  }
  const ci = id >= 11 ? id - 11 : id >= 6 ? id - 6 : id - 1;
  const k = CARDS[ci];
  local(k, p);
  const [x, y] = LOC;
  const ace = ci === 4;
  if (ace) {
    // the ace: glowing red-gold from within, a white-hot halo round its pepperoni, its rim a glowing toasted crust
    const dm = len2(x, y);
    const hot = 1 - smooth(ACE_R * 0.9, 0.42, dm);
    if (id === 10) {
      const cr = crust(x, y, 40);
      const up = Math.max(0, dot(n, k.u)) * 0.5 + Math.max(0, dot(n, NF)) * 0.6;
      return mul3(lerp3(cr, hx('#ffa040'), 0.12 + 0.2 * up), 1.25 + 0.2 * hot);
    }
    if (id === 15) {
      const pr = printAt(k, x, y);
      if (pr === 2) {
        // the ace's pepperoni (or the index's small one), glowing gold round its lip
        const c = lerp3(pepperoni(PIPQ[0], PIPQ[1], PIPQ[2]), hx('#ffc050'), smooth(0.86, 1, PIPQ[0]) * 0.7);
        return mul3(c, len2(x, y) < ACE_R ? 1.1 : 1.15);
      }
      return hx('#b8200e');
    }
    const fl = fbm(x * 26, y * 26, 3);
    let c = lerp3(hx('#ff7a1e'), hx('#ffd060'), smooth(0.0, 1, hot) * 0.85 + 0.15 * fl);
    // printed sunburst rays round the pepperoni (the card's own pattern), a white-hot halo just round it
    const a = Math.atan2(y, x);
    if (dm > ACE_R + 0.03 && dm < 0.3 && Math.abs(((a / TAU) * 16 + 16) % 1 - 0.5) < 0.18) c = lerp3(c, hx('#fff0b0'), 0.35 * smooth(0.3, ACE_R, dm));
    c = lerp3(c, hx('#fffaf0'), smooth(ACE_R + 0.1, ACE_R + 0.01, dm) * 0.9);
    return mul3(c, 1.3);
  }
  if (id >= 11) {
    const pr = printAt(k, x, y);
    const alb = pr === 2 ? pepperoni(PIPQ[0], PIPQ[1], PIPQ[2]) : hx('#b0221a');
    return light(alb, p, n, rd, 0.6, 30);
  }
  // the cards behind take the ace's warmth more the nearer they are (a wash over the face's own light)
  const near = 0.2 + 0.2 * ci;
  if (id >= 6) {
    // the rim: toasted crust, its crown catching the ace in a crisp gold line
    const c = add3(light(mul3(crust(x, y, ci * 9), 0.9), p, n, rd, 0.35, 18), hx('#5a2206'), near * 0.5);
    const crown = Math.abs(rrect(x, y) + RR) < 0.008 && LOC[2] > RR * 0.6;
    return crown ? add3(c, hx('#ffd890'), 0.35 + 0.3 * near) : c;
  }
  // the floured face: pale dough with a dusting and a few toasted bubbles
  const fl = fbm(x * 22 + ci, y * 22, 3);
  let alb = lerp3(hx('#e4c894'), hx('#f8ecd0'), fl);
  const bub = fbm(x * 9 + 5 + ci * 3, y * 9, 2);
  if (bub > 0.7) alb = lerp3(alb, hx('#c8904a'), smooth(0.7, 0.8, bub) * 0.6);
  return add3(mul3(light(alb, p, n, rd, 0.15, 12), 1.2), hx('#6a4a3a'), near * 0.6);
}

/** The solids' screen box. */
const BOX = { x: 20, y: 30, w: 520, h: 270 };

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 3.5, 8.6, 0.0012, 100);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  nearest(p);
  const id = idAt(p, D[1]);
  return { id, c: shade(id, p, rd) };
}

// ——— the room ———

/** The table's far edge (its rail, then the wall) and its front (the padded rail). */
const WALL_Y = 1.75;
const FRONT = -0.98;

function feltPx(x: number, px: number, py: number): RGB {
  // the baize: bottle green, its nap a fine grain with a faint brushed direction
  const g = fbm(px * 34, py * 34, 2);
  const br = fbm(px * 4, py * 60, 2);
  const alb = mul3(lerp3(hx('#123a28'), hx('#2a6c48'), 0.55 * g + 0.45 * br), 0.9 + 0.2 * hash(Math.floor(px * 300), Math.floor(py * 300)));
  const p: V3 = [px, py, 0];
  const [ld, li] = aceAt(p);
  // the ace's warm pool and the lamp's faint cool cone
  let c = add3(mul3(alb, 0.62), [(alb[0] * 255 * ld[2] * li * 1.8) / 255, (alb[1] * 170 * ld[2] * li * 1.8) / 255, (alb[2] * 90 * ld[2] * li * 1.8) / 255]);
  c = add3(c, hx('#ff8a3a'), ld[2] * li * 0.1);
  c = add3(c, hx('#5a9a70'), Math.exp(-len2((px + 1.4) * 0.8, (py - 0.7) * 1.2)) * 0.18);
  // the contacts: the fan's along its foot, each stack's (thrown away from the ace), the loose chip's
  const fx = px - PIV[0];
  const fy = py - PIV[1] - 0.05;
  c = mul3(c, 1 - 0.7 * Math.exp(-((fx / 0.55) ** 2) - ((fy / 0.09) ** 2)) - 0.35 * Math.exp(-((fx / 0.9) ** 2) - (((fy - 0.18) / 0.22) ** 2)));
  for (const s of STACKS) {
    const [sx, sy] = [s.x - ld[0] * 0.08, s.y - ld[1] * 0.08];
    const r = len2(px - sx, py - sy) / (CR + 0.05);
    c = mul3(c, 1 - 0.75 * smooth(1.35, 0.9, r));
  }
  const lc = CHIPS[CHIPS.length - 1];
  c = mul3(c, 1 - 0.65 * smooth(1.3, 0.95, len2(px - lc.x + 0.03, py - lc.y) / CR));
  // the ace's own light straight under it: a hot spot on the nap
  const g2 = CAM.proj([GLOW_W[0], GLOW_W[1], 0]);
  c = add3(c, hx('#ffb060'), Math.exp(-len2((x - g2[0]) / 90, (py - GLOW_W[1]) / 0.35)) * 0.35);
  return c;
}

/** A padded leather rail (the far one and the front one): oxblood, a sheen along its crown, studs. */
function railPx(x: number, f: number, front: boolean): RGB {
  const g = fbm(x * 0.05, f * 6, 3);
  let alb = lerp3(hx('#3a0e10'), hx('#6a1a1a'), g);
  // the crown's sheen (f across the rail: 0 its back, 1 its front)
  const crown = Math.exp(-(((f - 0.35) / 0.18) ** 2));
  alb = add3(alb, hx('#d88a6a'), crown * (front ? 0.3 : 0.16));
  // the ace's warm streak along it, under the ace
  alb = add3(alb, hx('#ff9a50'), Math.exp(-Math.abs(x - GLOW[0]) / (front ? 40 : 60)) * crown * (front ? 0.7 : 0.35));
  // brass studs along its foot, and a stitched seam
  const sp = front ? 34 : 20;
  const sx = (((x + 7) % sp) + sp) % sp;
  if (Math.abs(f - 0.82) < 0.08 && Math.abs(sx - sp / 2) < (front ? 3.2 : 1.8)) {
    alb = lerp3(hx('#8a6a2a'), hx('#ffe0a0'), sat(1 - Math.abs(sx - sp / 2 - 1) / 2.5));
  }
  if (Math.abs(f - 0.62) < 0.025 && Math.floor(x / 4) % 2 === 0) alb = mul3(alb, 0.6);
  if (f < 0.06 || f > 0.96) alb = mul3(alb, 0.45);
  return mul3(alb, front ? 1 : 0.75);
}

function wallPx(x: number, y: number): RGB {
  // walnut panelling: stiles and raised panels, each with a bevel lit on its side towards the ace, the grain running up
  const PW = 112;
  const px = (((x - 6) % PW) + PW) % PW;
  const col = Math.floor((x - 6) / PW);
  const g = fbm(x * 0.035 + col * 3, y * 0.005, 4);
  const streak = fbm(x * 0.25 + col, y * 0.012, 2);
  let c = lerp3(hx('#22120c'), hx('#462816'), 0.6 * g + 0.4 * streak);
  const top = 18;
  const bot = 188;
  const inX = px > 12 && px < PW - 12;
  const inY = y > top && y < bot;
  if (inX && inY) {
    // the raised panel and its bevels (the side facing the ace lit, the other in shade)
    const ex = Math.min(px - 12, PW - 12 - px);
    const ey = Math.min(y - top, bot - y);
    if (Math.min(ex, ey) < 8) {
      const toAce = Math.sign(GLOW[0] - x);
      const side = ex < ey ? (px - 12 < PW - 12 - px ? -1 : 1) * -toAce : y - top < bot - y ? 0.6 : -0.8;
      c = mul3(c, 1 + 0.45 * side);
    } else c = mul3(c, 1.08);
    if (Math.min(ex, ey) < 1.2 || Math.abs(Math.min(ex, ey) - 8) < 0.8) c = mul3(c, 0.5);
  } else if (Math.abs(px - 6) < 1 || Math.abs(y - top) < 1 || Math.abs(y - bot) < 1) c = mul3(c, 0.6);
  // the dado rail under the panels
  if (y > bot + 4 && y < bot + 12) c = lerp3(hx('#5a3420'), hx('#2a1408'), (y - bot - 4) / 8);
  // warmed round the ace, the lamp's faint cool cone from the top left
  c = add3(c, hx('#c0602a'), Math.exp(-len2(x - GLOW[0], (y - GLOW[1]) * 1.25) / 130) * 0.5);
  return c;
}

/** The table's apron under the front rail: dark mahogany. */
function apronPx(x: number, y: number): RGB {
  const g = fbm(x * 0.01, y * 0.3, 3);
  let c = lerp3(hx('#1a0c08'), hx('#341a10'), g);
  c = add3(c, hx('#a0502a'), Math.exp(-Math.abs(x - GLOW[0]) / 90) * 0.25);
  return c;
}

function backPx(x: number, y: number, o: Float32Array): void {
  const rd = CAM.ray(x, y);
  if (rd[2] < 0) {
    const t = -EYE[2] / rd[2];
    const px = EYE[0] + rd[0] * t;
    const py = EYE[1] + rd[1] * t;
    if (py < FRONT) {
      // the front rail's rounded nose, then the apron below it
      const fy = CAM.proj([px, FRONT, 0])[1];
      const f = (y - fy) / 15;
      put(o, f < 1 ? railPx(x, f, true) : apronPx(x, y));
      return;
    }
    if (py < WALL_Y - 0.2) {
      put(o, feltPx(x, px, py));
      return;
    }
    if (py < WALL_Y) {
      put(o, railPx(x, (WALL_Y - py) / 0.2, false));
      return;
    }
  }
  put(o, wallPx(x, y));
}

/** The lamp over the table at the top left: a green glass shade's lower half (its glass ribbed, its brass rim), its
 *  mouth a soft warm white (never the brightest), and its faint cone falling from it. */
function lamp(ctx: Ctx): void {
  const cx = 26;
  ctx.save();
  // the cone: two crisp edges, a faint fill
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  ctx.moveTo(cx - 70, 34);
  ctx.lineTo(cx + 70, 34);
  ctx.lineTo(cx + 150, 230);
  ctx.lineTo(cx - 150, 230);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 34, 0, 230);
  g.addColorStop(0, rgba('#9ad8b0', 0.13));
  g.addColorStop(1, rgba('#9ad8b0', 0));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  ctx.save();
  // the shade: a flattened dome cut off by the frame's top
  ctx.beginPath();
  ctx.moveTo(cx - 40, -4);
  ctx.bezierCurveTo(cx - 60, 6, cx - 74, 22, cx - 78, 32);
  ctx.lineTo(cx + 78, 32);
  ctx.bezierCurveTo(cx + 74, 22, cx + 60, 6, cx + 40, -4);
  ctx.closePath();
  const sg = ctx.createLinearGradient(cx - 78, 0, cx + 78, 0);
  sg.addColorStop(0, '#0a2a1a');
  sg.addColorStop(0.35, '#1e6a40');
  sg.addColorStop(0.55, '#3a9a60');
  sg.addColorStop(1, '#0c321e');
  ctx.fillStyle = sg;
  ctx.fill();
  // its ribs
  ctx.clip();
  ctx.strokeStyle = rgba('#062014', 0.55);
  ctx.lineWidth = 1.4;
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 7, -4);
    ctx.lineTo(cx + i * 12.5, 32);
    ctx.stroke();
  }
  // a hard glint on its glass
  ctx.strokeStyle = rgba('#c8ffd8', 0.7);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + 18, 0);
  ctx.quadraticCurveTo(cx + 34, 14, cx + 40, 28);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 40, -4);
  ctx.bezierCurveTo(cx - 60, 6, cx - 74, 22, cx - 78, 32);
  ctx.lineTo(cx + 78, 32);
  ctx.bezierCurveTo(cx + 74, 22, cx + 60, 6, cx + 40, -4);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  // the brass rim and the mouth under it
  ctx.beginPath();
  ctx.ellipse(cx, 34, 80, 5, 0, 0, TAU);
  ctx.fillStyle = '#e8d8a0';
  ctx.fill();
  ctx.beginPath();
  ctx.rect(cx - 82, 29, 164, 5);
  const bg = ctx.createLinearGradient(cx - 82, 0, cx + 82, 0);
  bg.addColorStop(0, '#5a4018');
  bg.addColorStop(0.5, '#e8c070');
  bg.addColorStop(1, '#4a3010');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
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

/** The ace's rays: crisp tapered spokes of gold behind it (its luck). */
function rays(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI / 2 + (i - 5.5) * 0.26 + 0.1 * hash(i, 3);
    const r0 = 70;
    const r1 = 128 + 30 * hash(i, 5);
    const w = 0.05;
    ctx.beginPath();
    ctx.moveTo(GLOW[0] + Math.cos(a - w) * r0, GLOW[1] + Math.sin(a - w) * r0);
    ctx.lineTo(GLOW[0] + Math.cos(a) * r1, GLOW[1] + Math.sin(a) * r1);
    ctx.lineTo(GLOW[0] + Math.cos(a + w) * r0, GLOW[1] + Math.sin(a + w) * r0);
    ctx.closePath();
    ctx.fillStyle = rgba('#ffb050', 0.22);
    ctx.fill();
  }
  ctx.restore();
}

const L = keyLight({ x: GLOW[0], y: GLOW[1], col: '#ff9a3a', reach: 300, dark: '#0e0a10', fill: '#2a4038', hot: '#fff2d0', rimCol: '#ffd080' });

export const GAMBLER_CARD: CardSceneSpec = {
  id: 'gambler',
  frame: 'window',
  motion: 'still',
  focus: { x: 286, y: 158, r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
        L.surround(ctx, 0.42);
        lamp(ctx);
        rays(ctx);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        buildGlyphs();
        try {
          traceSolid(ctx, BOX, 2, sample, (a, b) => (a === 0 || b === 0 ? 3 : a >= 20 && b >= 20 ? 1.4 : (a >= 11 && a < 16) || (b >= 11 && b < 16) ? 1 : (a >= 6 && a < 11) !== (b >= 6 && b < 11) && (a - 1) % 5 === (b - 1) % 5 ? 1.2 : 2), hex(INK), 60);
        } finally {
          glyphMask = null;
        }
      },
    },
    {
      id: 'fx',
      draw: (ctx) => {
        glowAt(ctx, GLOW[0], GLOW[1], 170, '#ff8a30', 0.34);
        L.bloom(ctx, 0.22, 30);
        sparkle(ctx, GLOW[0] + 74, GLOW[1] - 58, 9);
        sparkle(ctx, GLOW[0] - 30, GLOW[1] - 96, 6);
        sparkle(ctx, GLOW[0] + 88, GLOW[1] + 20, 5);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.22, cool: 0.28, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.55),
};

registerCardScene(GAMBLER_CARD);
