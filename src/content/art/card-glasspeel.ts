// Glass Peel's card (Common: a still; Common batches 20 and 22, the gate's GP2, the burning glass). The card trades the
// peel's reach for a harder hit, so the picture is a peel made into a burning glass: a magnifying glass whose lens is a
// pizza peel's blade (a round blade, straight shoulders tapering into a short neck, a wooden peel handle with its
// hanging hole) focuses the noon sun into one white-hot point on a pizza, which chars and smokes in a ragged black
// ring. No foot.
//
// Lit with the kit's lighting pass (keyLight): the sun is out of frame at the upper left and the garden is in cool noon
// shade; only the glass stands in the sun. The light of the picture is what the glass makes of it: the cone of focused
// light under the lens and its white-hot point on the pizza, which lights the cheese, the crust and the table round it
// warm and blooms. The lens itself is kept mid-value and cool so the point outshines it; its brass rim and the handle
// take the sun hard (a firm terminator, white glints), the shade's blue-green sky in their dark sides. A shaft of sun
// through the bough falls on the slats to the right, the glass's shadow in it.
//
// Far to near: the garden (a hedge of crisp lit leaves in shade, sun flecks breaking through; through a crisp
// leaf-edged gap at the left a blue sky with an inked cloud, a far tree line, a white fence and a striped lawn; a
// terracotta pot of red geraniums at the right); traced pixel by pixel with march.ts as solids, every edge inked: the
// garden table's painted slats (grain, chipped paint, nails, sun-coins), the pizza on it (a blistered crust, cheese,
// sauce, pepperoni and basil, the char ring round the point), the glass (its bulged lens showing the pizza below
// magnified and upside down, a brass rim, a ferrule, the wooden handle); then the cone of light and the crisp ribbons
// of smoke and the sparks. All still.
//
// Scale: the lens the biggest form (about 45% of the card's height), the handle out to the upper right, the pizza a
// band low in the frame, all inside the shop's 1.3:1 crop but the handle's end.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type Pt, type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once. */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
  return b + (a - b) * h - k * h * (1 - h);
};

const W = 560;
const H = 300;
const INK = '#0c1012';

// ——— the camera (world units: z up, y away from us; the table's top at z = 0) ———

const CAM = camera({ cx: 280, cy: 255, k: 650, pitch: (22 * Math.PI) / 180, dist: 9 });

/** The sun, out of frame at the upper left and a little in front of the glass (towards us). */
const SUN = norm([-0.5, -0.35, 0.8]);
/** The shade's sky: the cool light from above in the garden. */
const SKY = norm([0.1, -0.3, 1]);

// ——— the glass: a peel-shaped lens in a brass rim, a wooden peel handle ———

/** The lens's middle, its facing (towards us and up), its long axis (towards the handle) and its cross axis. */
const LC: V3 = [-0.74, 0.3, 2.08];
const LN: V3 = norm([0.2, -0.84, 0.5]);
const LU: V3 = (() => {
  const a: V3 = [1, 0, 0.4];
  const k = dot(a, LN);
  return norm([a[0] - LN[0] * k, a[1] - LN[1] * k, a[2] - LN[2] * k]);
})();
const LV: V3 = cross(LN, LU);
/** The blade's radius. */
const R = 1.14;
/** The neck: from the blade's shoulders to the handle's ferrule, along the long axis. */
const NECK0 = 0.45;
const NECK1 = 1.78;
const NR0 = 0.88;
const NR1 = 0.17;

/** A tapered capsule's distance in 2D, its axis along +x from x = 0 (radius r1) to x = h (radius r2). */
function unevenCapsule(x: number, y: number, r1: number, r2: number, h: number): number {
  const py = Math.abs(y);
  const px = x;
  const b = (r1 - r2) / h;
  const a = Math.sqrt(1 - b * b);
  const k = -b * py + a * px;
  if (k < 0) return len2(px, py) - r1;
  if (k > a * h) return len2(px - h, py) - r2;
  return a * py + b * px - r1;
}
/** The peel's outline in the lens's plane (u along the handle, v across): a round blade and its shoulders. */
function peel2(u: number, v: number): number {
  const blade = len2(u, v) - R;
  const neck = unevenCapsule(u - NECK0, v, NR0, NR1, NECK1 - NECK0);
  return smin(blade, neck, 0.18);
}
/** A point in the lens's frame: [u, v, w] (w out of the lens towards us). */
function lensUVW(p: V3): V3 {
  const q: V3 = [p[0] - LC[0], p[1] - LC[1], p[2] - LC[2]];
  return [dot(q, LU), dot(q, LV), -dot(q, LN)];
}
/** The brass rim round the outline: a flat band, a little proud of the glass. */
function rimD(u: number, v: number, w: number): number {
  const s = peel2(u, v);
  const a = Math.max(Math.abs(s) - 0.035, 0);
  const b = Math.max(Math.abs(w) - 0.085, 0);
  return len2(a, b) - 0.03;
}
/** The glass: bulged, thickest in the blade's middle (its thickness varies with the outline's distance, so this is
 *  not a strict lower bound; the slope is gentle and stays within the march's tolerance). */
function glassD(u: number, v: number, w: number): number {
  const s = peel2(u, v);
  const th = 0.025 + 0.1 * smooth(0, R, -s);
  return Math.max(s + 0.01, Math.abs(w) - th);
}
/** The handle: a wooden peel handle out of the neck along the long axis, a brass ferrule at its root, a hole at its end. */
const HAND0 = NECK1 - 0.05;
const HAND1 = 3.55;
const HOLE_U = 3.3;
function handleD(u: number, v: number, w: number): number {
  const t = Math.max(HAND0, Math.min(HAND1, u));
  // a little oval in section, swelling to its end
  const r = 0.12 + 0.025 * smooth(HAND0, HAND1, u);
  let d = len3(u - t, v, w * 1.25) / 1.25 - r;
  // the hanging hole through it (along its facing)
  d = Math.max(d, -(len2(u - HOLE_U, v) - 0.055));
  return d;
}
function ferruleD(u: number, v: number, w: number): number {
  const t = Math.max(NECK1 - 0.14, Math.min(NECK1 + 0.05, u));
  return len3(u - t, v, w * 1.2) / 1.2 - 0.17;
}

// ——— the pizza and the table ———

/** The pizza's middle and radius; the focused point on it. */
const PZ_C: V3 = [0.45, 0.6, 0];
const PZ_R = 1.75;
const CRUST = 0.17;
const TOP_Z = 0.07;
const HOT: V3 = [0.12, 0.15, TOP_Z];
/** The char ring's radius round the point. */
const CHAR_R = 0.75;
const HOT_LIGHT: V3 = [HOT[0], HOT[1], HOT[2] + 0.12];

function pizzaD(p: V3): number {
  const x = p[0] - PZ_C[0];
  const y = p[1] - PZ_C[1];
  const r = len2(x, y);
  // the crust's rolled rim, puffed and lumpy
  const a = Math.atan2(y, x);
  const lump = 0.025 * Math.sin(a * 9 + 1.3) + 0.018 * Math.sin(a * 17);
  const crust = len2(r - (PZ_R - CRUST), (p[2] - 0.11) * 1.1) - (CRUST + lump);
  // the top: the cheese a slab inside the crust, blistered
  const top = Math.max(r - (PZ_R - CRUST * 0.6), p[2] - TOP_Z - 0.012 * Math.sin(x * 23) * Math.sin(y * 19), -p[2]);
  return Math.min(crust, top);
}
/** The table's back edge (away from us) and its top. */
const TABLE_BACK = 3.0;
function tableD(p: V3): number {
  return Math.max(p[2], -p[2] - 0.2, p[1] - TABLE_BACK, -3.5 - p[1]);
}

// ——— which parts a ray can meet ———

function sbox(pts: V3[]): [number, number, number, number] {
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
  return [x0 - 5, y0 - 5, x1 + 5, y1 + 5];
}
const inBox = (b: [number, number, number, number], x: number, y: number): boolean => x > b[0] && x < b[2] && y > b[1] && y < b[3];
/** A point of the lens's frame in the world. */
const lensPt = (u: number, v: number, w: number): V3 => [
  LC[0] + LU[0] * u + LV[0] * v - LN[0] * w,
  LC[1] + LU[1] * u + LV[1] * v - LN[1] * w,
  LC[2] + LU[2] * u + LV[2] * v - LN[2] * w,
];
const GLASS_BOX = sbox(
  [-1.45, 3.8].flatMap((u) => [-1.45, 1.45].flatMap((v) => [-0.25, 0.25].map((w) => lensPt(u, v, w)))),
);
const PIZZA_BOX = sbox([-1, 1].flatMap((sx) => [-1, 1].flatMap((sy) => [0, 0.35].map((z): V3 => [PZ_C[0] + sx * PZ_R, PZ_C[1] + sy * PZ_R, z]))));
let wantGlass = true;
let wantPizza = true;
function wantAll(on: boolean, x = 0, y = 0): void {
  wantGlass = on || inBox(GLASS_BOX, x, y);
  wantPizza = on || inBox(PIZZA_BOX, x, y);
}
/** The glass's own distance (its bound first). */
function glassAllD(p: V3): number {
  const [u, v, w] = lensUVW(p);
  const bound = Math.max(Math.abs(w) - 0.3, -1.5 - u, u - 3.75, Math.abs(v) - 1.5);
  if (bound > 0.15) return bound;
  return Math.min(rimD(u, v, w), glassD(u, v, w), handleD(u, v, w), ferruleD(u, v, w));
}

function sdf(p: V3): number {
  let m = tableD(p);
  if (wantPizza) {
    const b = Math.max(len2(p[0] - PZ_C[0], p[1] - PZ_C[1]) - PZ_R - 0.1, p[2] - 0.4);
    m = Math.min(m, b > 0.1 ? b : pizzaD(p));
  }
  if (wantGlass) m = Math.min(m, glassAllD(p));
  return m;
}

/** Part ids: 1 the glass, 2 the rim, 3 the handle, 4 the ferrule, 5 the pizza, 6 the table. */
function partAt(p: V3): number {
  const [u, v, w] = lensUVW(p);
  let m = glassD(u, v, w);
  let id = 1;
  const t = (d: number, i: number): void => {
    if (d < m) {
      m = d;
      id = i;
    }
  };
  t(rimD(u, v, w), 2);
  t(handleD(u, v, w), 3);
  t(ferruleD(u, v, w), 4);
  t(pizzaD(p), 5);
  t(tableD(p), 6);
  return id;
}

// ——— the garden behind (painted per pixel; also what the lens shows, upside down) ———

/** The table's back edge on the card. */
const TABLE_Y = CAM.proj([0, TABLE_BACK, 0])[1];
const HOT_PX = CAM.proj(HOT);

/** One layer of leaves: a jittered grid of pointed ovals, each lit on its sun side; returns [height, lit, which]. */
function leafCell(x: number, y: number, s: number, seed: number): [number, number, number] {
  const gx = Math.floor(x / s);
  const gy = Math.floor(y / s);
  let best = 0;
  let lit = 0;
  let pick = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = gx + i;
      const cy = gy + j;
      const h1 = hash(cx * 3 + seed, cy * 5 - seed);
      const h2 = hash(cx * 7 - seed, cy * 11 + seed);
      const ox = (cx + 0.2 + 0.6 * h1) * s;
      const oy = (cy + 0.2 + 0.6 * h2) * s;
      const dx = x - ox;
      const dy = y - oy;
      // a leaf lies inside the circle of its half-length: skip the trig for any it can't reach
      if (dx * dx + dy * dy >= (s * 0.62) ** 2) continue;
      const ang = -0.9 + 1.8 * hash(cx + seed * 13, cy);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const a = (dx * ca + dy * sa) / (s * 0.62);
      const b = (-dx * sa + dy * ca) / (s * 0.3);
      // a pointed oval: narrower towards its tips
      const f = a * a + (b * b) / Math.max(0.05, 1 - 0.35 * a * a);
      if (f < 1) {
        // the leaf's height: higher towards its middle; the one on top wins
        const hgt = (1 - f) * (0.6 + 0.4 * h1);
        if (hgt > best) {
          best = hgt;
          // its sun side (up and left): the top edge lit, the midrib a crease
          const edge = smooth(0.25, 0, 1 - f);
          lit = Math.max(0, -b * 0.7 - 0.1) * (1 - 0.4 * Math.abs(a)) + 0.25 * (1 - f);
          lit += edge * (b < 0 ? 0.6 : -0.3);
          if (Math.abs(b) < 0.08 && Math.abs(a) < 0.8) lit -= 0.25;
          pick = h2;
        }
      }
    }
  }
  return [best, lit, pick];
}

/** The garden at a point of the card (shade, leaves, a sunlit gap, the pot). */
function gardenAt(x: number, y: number): RGB {
  // the sunlit lawn and fence far off through the gap at the left: a crisp edge, the hedge's own leaves over it
  const edge = x + 0.25 * (y - 120) + 18 * Math.sin(y * 0.05);
  let gap = edge < 88 ? 1 : 0;
  let c: RGB = hx('#0e2a24');
  if (edge < 120) {
    // far: bright noon, a blue sky with a crisp inked cloud, a far tree line in crisp leaf clumps, a white picket
    // fence, the mown lawn in stripes
    const fenceTop = 118 + 6 * Math.sin(x * 0.02);
    let far: RGB = lerp3(hx('#b4daf0'), hx('#8cc2e4'), Math.floor(y / 14) / 8);
    const cl = Math.min(len2((x - 40) / 30, (y - 70) / 13), len2((x - 70) / 22, (y - 62) / 14), len2((x - 92) / 20, (y - 72) / 10));
    if (cl < 1 && y < 78) far = cl > 0.86 || y > 76.5 ? hx('#5a7a90') : lerp3(hx('#ffffff'), hx('#c4d8e6'), smooth(58, 77, y));
    const tree = 94 + 8 * Math.sin(x * 0.11) + 5 * Math.sin(x * 0.31 + 1);
    if (y > tree) {
      const [bt, lt] = leafCell(x, y * 1.3, 9, 11);
      far = lerp3(hx('#3e6e2a'), hx('#8cc050'), Math.max(0, lt) * 0.8);
      if (bt === 0 || bt < 0.05) far = hx('#2a4a20');
      if (y < tree + 1.2) far = hx('#1a3018');
    }
    if (y > fenceTop) {
      const pk = ((x % 14) + 14) % 14;
      const picket = pk < 9 && y > fenceTop - (pk > 2 && pk < 7 ? 6 : 3);
      far = picket ? (pk < 1 || pk > 8 ? hx('#4a5a5a') : lerp3(hx('#fbf6e8'), hx('#b8c8cc'), smooth(2, 9, pk))) : hx('#4a7a2c');
      if (y > fenceTop + 26) far = Math.floor((x + (y - fenceTop) * 0.6) / 18) % 2 ? hx('#a4cc5c') : hx('#86b244');
    }
    c = far;
  }
  if (gap < 1 || edge > 70) {
    // the hedge in shade: two layers of leaves, the far one bluer
    const [b1, l1, p1] = leafCell(x, y, 15, 1);
    const [b2, l2, p2] = leafCell(x + 7, y + 4, 21, 2);
    let hedge: RGB = hx('#0e2a24');
    if (b1 > 0) hedge = lerp3(lerp3(hx('#173e38'), hx('#1f4a3c'), p1), hx('#4a8068'), Math.max(0, l1) * 0.5);
    if (b2 > 0.08 && b2 > b1 * 1.4) {
      hedge = lerp3(lerp3(hx('#245444'), hx('#30604a'), p2), hx('#78ac74'), Math.max(0, l2) * 0.55);
      hedge = mul3(hedge, 1 + Math.min(0, l2) * 0.6);
    } else hedge = mul3(hedge, 1 + Math.min(0, l1) * 0.6);
    // the ink round each near leaf
    if (b2 > 0 && b2 < 0.06 && b2 > b1 * 1.4) hedge = hx('#0a1a18');
    // near the gap's edge the near leaves overlap the sunlit garden (lit brighter there, inked)
    if (gap === 1) {
      if (b2 > 0 && b2 > b1 * 1.4) gap = 0;
      hedge = mul3(hedge, 1.25);
    }
    // sun flecks breaking through the canopy: whole leaves lit yellow-green
    const fl = fbm(x * 0.018 + 3, y * 0.024, 3);
    if (fl > 0.62 && b2 > 0.06) hedge = lerp3(hedge, add3(hx('#d8f070'), hx('#fff8c0'), Math.max(0, l2) * 0.6), 0.8 * smooth(0.62, 0.7, fl));
    // darker low down, towards the table
    hedge = mul3(hedge, 0.55 + 0.25 * smooth(TABLE_Y, 20, y));
    // big shapes of light and shade across it: lit clumps and dark pockets
    hedge = mul3(hedge, 0.7 + 0.6 * smooth(0.3, 0.7, fbm(x * 0.009 + 7, y * 0.014, 2)));
    c = lerp3(hedge, c, gap);
  }
  // a bough overhead across the top, its leaves in shade against the noon sky, their edges sunlit
  const bough = 26 + 30 * smooth(260, 0, x) + 10 * Math.sin(x * 0.045) + 8 * fbm(x * 0.05, 3, 2);
  if (y < bough) {
    const [b3, l3, p3] = leafCell(x + 3, y + 11, 17, 5);
    if (b3 > 0.04) {
      c = lerp3(lerp3(hx('#173c30'), hx('#244c34'), p3), hx('#c8e880'), Math.max(0, l3) * 0.7);
      c = mul3(c, 1 + Math.min(0, l3) * 0.6);
    } else if (b3 > 0) c = hx('#0a1a16');
    else if (gap > 0.5) c = lerp3(hx('#e8f4fa'), hx('#b8dcef'), smooth(0, 60, y));
  }
  // the terracotta pot of geraniums at the right, behind the table
  const px = x - 500;
  const potTop = 178;
  if (y > potTop && y < TABLE_Y + 4 && Math.abs(px) < 40 - (y - potTop) * 0.12) {
    const k = px / (40 - (y - potTop) * 0.12);
    let pot = lerp3(hx('#c0582a'), hx('#5a2414'), smooth(-0.6, 0.9, k));
    pot = add3(pot, hx('#ffd0a0'), 0.25 * smooth(-0.3, -0.85, k));
    if (y < potTop + 9) pot = mul3(lerp3(hx('#d06a34'), hx('#6a2a18'), smooth(-0.5, 0.9, k)), y < potTop + 2 ? 0.6 : 1.05);
    pot = mul3(pot, 0.85 + 0.15 * fbm(x * 0.3, y * 0.3, 2));
    c = Math.abs(Math.abs(k) - 1) < 0.06 || Math.abs(y - potTop - 9) < 0.8 ? hx('#1a0c08') : pot;
  }
  // its geraniums: round red heads of petals over a mound of round leaves
  const fy = y - 150;
  for (const [hx0, hy0, hr] of [
    [486, 146, 13],
    [514, 140, 15],
    [530, 160, 11],
    [470, 164, 10],
  ] as const) {
    const d = len2(x - hx0, y - hy0);
    if (d < hr) {
      const ang = Math.atan2(y - hy0, x - hx0);
      const petal = d < hr * (0.82 + 0.18 * Math.cos(ang * 5 + hx0));
      if (!petal) continue;
      const pk = len2(x - hx0 - hr * 0.35 * Math.cos(Math.floor((ang + Math.PI) / 1.256) * 1.256), y - hy0 - hr * 0.35 * Math.sin(Math.floor((ang + Math.PI) / 1.256) * 1.256));
      let pc = lerp3(hx('#ff3040'), hx('#8a0a1c'), smooth(-hr * 0.8, hr, (x - hx0) * 0.6 + (y - hy0)));
      if (pk < hr * 0.2) pc = mul3(pc, 0.7);
      return d > hr - 1.2 ? hx('#2a0608') : pc;
    }
  }
  if (Math.abs(x - 500) < 52 && fy > 8 && y < potTop + 2) {
    const [bl, ll] = leafCell(x, y, 12, 7);
    if (bl > 0 && len2((x - 500) / 52, (y - potTop) / 28) < 1) c = lerp3(hx('#2e6a30'), hx('#7ab858'), Math.max(0, ll) * 0.7);
  }
  return c;
}

function gardenPx(x: number, y: number, o: Float32Array): void {
  put(o, gardenAt(x, y));
}

// ——— shading ———

/** The point's light on a surface facing n: white-hot gold, falling off fast. */
function hotAt(p: V3, n: V3): number {
  const lx = HOT_LIGHT[0] - p[0];
  const ly = HOT_LIGHT[1] - p[1];
  const lz = HOT_LIGHT[2] - p[2];
  const ld = len3(lx, ly, lz);
  return Math.max(0, (lx * n[0] + ly * n[1] + lz * n[2]) / ld + 0.25) * (0.6 / (0.05 + ld * ld * 1.1));
}

/** The lens: the garden seen through it upside down and magnified, a cyan cast, the sun's hot glint and the sky in its
 *  gloss at the edges, the focused light's warm glow in its lower half, a dark band of glass thickness at its rim. */
function shadeGlass(p: V3, n: V3, d: V3): RGB {
  const [u, v] = lensUVW(p);
  const s = peel2(u, v);
  const nv = Math.max(0, -dot(n, d));
  // what's under it, through the glass: the pizza and the slats below, magnified and upside down (it reads as a
  // magnifier, not a net); a touch bent by its normal
  const q: V3 = [PZ_C[0] + 0.15 - u * 0.62 - n[0] * 0.15, PZ_C[1] - 0.35 + v * 0.62, TOP_Z];
  const qr = len2(q[0] - PZ_C[0], q[1] - PZ_C[1]);
  let c = qr < PZ_R - 0.02 ? shadePizza(q, [0, 0, 1], false) : shadeTable([q[0], q[1], 0], [0, 0, 1]);
  // the glass keeps it mid-value and cool: it's the point it makes that burns, not the glass
  // a touch more contrast than the plain view, so the magnified pizza reads through the glass
  c = add3(mul3(c, 0.76), hx('#2a6a70'), 0.2);
  c = add3(c, [-34, -34, -30], 1);
  // the cone's warm light bounced up inside the glass along its lower edge, towards the point
  c = add3(c, hx('#ffb060'), 0.55 * smooth(-0.3, -0.1, s) * smooth(-0.04, -0.09, s) * smooth(0, -0.8, v * 0.3 + (p[2] - LC[2]) * 1.6));
  // the sun's light gathered in it: a faint warm glow round its lower half, where the cone leaves
  c = add3(c, hx('#ffd890'), 0.18 * smooth(0.1, -0.9, v * 0.3 + (p[2] - LC[2]) * 1.6) * smooth(-0.05, -0.55, s));
  // the caustic: a bright ring of focused sun just inside the rim
  const ring = smooth(-0.26, -0.1, s) * smooth(-0.02, -0.07, s);
  c = add3(c, hx('#fff2c0'), 0.55 * ring * (0.3 + 0.7 * smooth(-0.2, 0.6, -(p[2] - LC[2]) * 2)));
  // the glass's thickness at its rim: a dark teal band, its edge lit
  const band = smooth(-0.075, -0.03, s);
  c = lerp3(c, hx('#0e3a3c'), 0.75 * band);
  // its gloss: the shade's sky at grazing angles, the sun's white glint and a long window streak
  const r = reflect(d, n);
  c = add3(c, hx('#a0d0e8'), 0.5 * (1 - nv) ** 3);
  c = add3(c, hx('#ffffff'), 2.2 * smooth(0.965, 0.985, dot(r, SUN)));
  const streak = Math.abs(u * 0.8 + v * 0.6 + 0.45) < 0.045 && u < 0.2 && v < 0.5 ? 1 : 0;
  c = add3(c, hx('#f4ffff'), 0.65 * streak * smooth(-0.05, -0.2, s));
  return c;
}

/** Brass: the sun hard on its lit side, the garden's green and the sky in its gloss, the point's warm glow below. */
function shadeBrass(p: V3, n: V3, d: V3): RGB {
  const r = reflect(d, n);
  const sun = Math.max(0, dot(n, SUN));
  const term = smooth(0.0, 0.18, dot(n, SUN));
  let c: RGB = lerp3(hx('#3a2a10'), hx('#2a4a3a'), smooth(-0.4, 0.6, r[2]) * 0.6);
  c = add3(c, hx('#e0a838'), 1.35 * term * (0.35 + 0.65 * sun));
  c = add3(c, hx('#5a8a90'), 0.3 * smooth(-0.2, 0.8, dot(n, SKY)) * (1 - term));
  c = add3(c, hx('#ffb050'), 1.6 * hotAt(p, n));
  c = add3(c, hx('#fff6d8'), 1.8 * smooth(0.9, 0.97, dot(r, SUN)));
  c = add3(c, hx('#ffe8a0'), 0.4 * smooth(0.5, 0.9, dot(r, SUN)));
  return c;
}

/** The peel's handle: honey ash, the grain along it, the sun hard on its upper side, the shade's sky below. */
function shadeHandle(p: V3, n: V3, d: V3): RGB {
  const [u, v, w] = lensUVW(p);
  const r = reflect(d, n);
  const grain = 0.82 + 0.18 * Math.sin(u * 40 + v * 90 + fbm(u * 4, (v + w) * 20, 2) * 7) + 0.08 * fbm(u * 30, v * 30, 2);
  const alb = mul3(hx('#c88a4a'), grain);
  const sun = Math.max(0, dot(n, SUN));
  const term = smooth(0.0, 0.2, dot(n, SUN));
  let c = mul3(alb, 0.12);
  c = add3(c, [alb[0] * 1.4, alb[1] * 1.15, alb[2] * 0.8], term * (0.45 + 0.85 * sun));
  c = add3(c, hx('#2e5060'), 0.45 * smooth(-0.2, 0.8, dot(n, SKY)) * (1 - term));
  c = add3(c, hx('#fff0d0'), 0.5 * smooth(0.93, 0.98, dot(r, SUN)));
  // the hole's dark inside
  if (len2(u - HOLE_U, v) < 0.07) c = mul3(c, 0.35);
  return c;
}

const PEPS: [number, number, number][] = [
  [0.75, -0.55, 0.2],
  [-0.75, 0.75, 0.21],
  [0.35, 0.9, 0.2],
  [1.05, 0.25, 0.19],
  [-0.15, -0.55, 0.18],
  [-1.05, -0.2, 0.17],
];
const BASIL: [number, number, number][] = [
  [0.25, -0.15, 0.6],
  [-0.4, 1.25, 2.2],
  [0.95, 0.95, -0.7],
];

/** The pizza: a blistered crust, cheese over sauce, pepperoni and basil, in the shade's cool light, the point's char
 *  ring and its warm light round it. */
function shadePizza(p: V3, n: V3, burn = true): RGB {
  const x = p[0] - PZ_C[0];
  const y = p[1] - PZ_C[1];
  const r = len2(x, y);
  const sky = 0.42 + 0.4 * smooth(-0.2, 1, dot(n, SKY));
  let alb: RGB;
  if (r > PZ_R - CRUST * 1.2 || p[2] > TOP_Z + 0.03) {
    // the crust: golden, browned on its top, blistered with dark spots
    const top = smooth(0.4, 0.95, n[2]);
    alb = lerp3(hx('#d8a058'), hx('#a8601c'), top * 0.8);
    const bl = fbm(p[0] * 9 + 3, p[1] * 9, 3);
    if (bl > 0.66) alb = lerp3(alb, hx('#4a200c'), smooth(0.66, 0.74, bl));
    alb = mul3(alb, 0.9 + 0.2 * fbm(p[0] * 30, p[1] * 30, 2));
  } else {
    // cheese over sauce: the cheese melted in pools, the sauce showing red between, blistered gold spots
    const ch = fbm(x * 2.6 + 5, y * 2.6, 4);
    alb = ch > 0.42 ? lerp3(hx('#fff0c0'), hx('#f6d070'), fbm(x * 8, y * 8, 2)) : lerp3(hx('#c0281a'), hx('#e04a20'), fbm(x * 6, y * 6, 2));
    if (ch > 0.42 && ch < 0.46) alb = lerp3(alb, hx('#e88a30'), 0.6);
    // (the lens's small, darkened view skips the fine blisters and the pepperoni's grain)
    const bl = burn && ch > 0.5 ? fbm(x * 12, y * 12, 2) : 0;
    if (ch > 0.5 && bl > 0.7) alb = lerp3(alb, hx('#d89038'), smooth(0.7, 0.78, bl));
    for (const [px, py, pr] of PEPS) {
      const dd = len2(x - px, y - py);
      if (dd < pr) {
        const cup = dd / pr;
        alb = lerp3(hx('#b0281c'), hx('#6a100c'), smooth(0.55, 1, cup));
        if (burn && fbm(x * 25, y * 25, 2) > 0.62) alb = mul3(alb, 0.75);
        if (cup > 0.9) alb = hx('#3a0806');
        // the cupped rim catches the sky
        if (cup > 0.72 && cup < 0.88 && y - py > 0) alb = add3(alb, hx('#ff8060'), 0.25);
      }
    }
    for (const [bx, by, ba] of BASIL) {
      const ca = Math.cos(ba);
      const sa = Math.sin(ba);
      const a = ((x - bx) * ca + (y - by) * sa) / 0.2;
      const b = (-(x - bx) * sa + (y - by) * ca) / 0.1;
      const f = a * a + b * b / Math.max(0.05, 1 - 0.4 * a * a);
      if (f < 1) alb = Math.abs(b) < 0.1 ? hx('#3a7a28') : lerp3(hx('#2e7a2a'), hx('#14401a'), smooth(-1, 1, b));
    }
  }
  let c = mul3(alb, sky);
  c = [c[0] * 0.86, c[1] * 0.95, c[2] * 1.08];
  // the point: a white-hot heart, a yellow then orange glow, an ember ring crackled through black char, a brown scorch
  // halo; big enough to read at shop size. The pizza is seen at a slant, so the ring is stretched in depth to read
  // rounder on the card.
  const hd = len2(p[0] - HOT[0], (p[1] - HOT[1]) * 0.6);
  if (burn && hd < CHAR_R && p[2] > 0.02) {
    const ang = Math.atan2(p[1] - HOT[1], p[0] - HOT[0]);
    // a ragged edge to the char, not a circle
    const rag = 1 + 0.12 * Math.sin(ang * 7 + 1) + 0.08 * Math.sin(ang * 13);
    const h = hd / rag;
    const crack = fbm(p[0] * 34, p[1] * 34, 2);
    // the scorch halo: the cheese browned, then blackened towards the char
    c = lerp3(c, hx('#4a200c'), 0.85 * smooth(CHAR_R, 0.52, h));
    if (h < 0.52) {
      // the char: black, crackled with glowing embers
      c = lerp3(hx('#140806'), hx('#2e140a'), crack);
      const veins = Math.abs(crack - 0.5) < 0.022 ? 1 : 0;
      if (veins) c = lerp3(hx('#ff5a10'), hx('#ffb040'), smooth(0.52, 0.2, h));
      // the ember ring just outside the hot heart
      if (h < 0.3) c = lerp3(c, hx('#ff6a14'), smooth(0.3, 0.22, h) * (0.6 + 0.4 * crack));
    }
    if (h < 0.22) c = lerp3(hx('#ffe070'), hx('#ff7a14'), smooth(0.1, 0.22, h));
    if (h < 0.1) c = lerp3(hx('#ffffff'), hx('#fff4a8'), smooth(0.04, 0.1, h));
    if (h < 0.22) return mul3(c, 1.6);
    if (h < 0.52) return c;
  }
  if (!burn) return c;
  // the point's warm light round it (the char takes little of it: it's black)
  const hl = hotAt(p, n) * smooth(CHAR_R, CHAR_R + 0.35, hd);
  c = add3(c, alb, Math.min(2.2, hl * 2.2));
  c = add3(c, hx('#ff9a30'), Math.min(0.8, hl * 0.6));
  return c;
}

/** The glass's shadow on the slats, in the shaft of noon sun that gets through the bough to the right of the pizza:
 *  the peel's outline laid flat on the table (its blade, its neck, the handle running off to the right), 1 under the
 *  rim, the handle and the ferrule, a lighter shade under the glass, and negative in the middle, where the glass gathers
 *  the light into a bright fleck. */
const SH_C: V3 = [3.2, 0.95, 0];
const SH_K = 0.78;
const SH_CA = Math.cos(0.32);
const SH_SA = Math.sin(0.32);
function glassShadow(p: V3): number {
  const x = (p[0] - SH_C[0]) / SH_K;
  const y = (p[1] - SH_C[1]) / SH_K;
  const u = x * SH_CA + y * SH_SA;
  const v = -x * SH_SA + y * SH_CA;
  const s = peel2(u, v);
  const rim = smooth(0.1, 0.06, Math.abs(s + 0.03));
  const hand = u > NECK1 - 0.25 && u < HAND1 + 0.1 ? smooth(0.18, 0.14, Math.abs(v)) : 0;
  if (s < 0) return Math.max(rim, hand, 0.42 - 1.4 * smooth(0.32, 0.08, len2(u + 0.1, v)));
  return Math.max(rim, hand);
}
/** The sunlit shaft on the table round the glass's shadow: a crisp-edged, rounded patch. */
function sunPatch(p: V3): number {
  const k = len2((p[0] - 3.55) / 1.9, (p[1] - 0.9) / 1.6) + 0.05 * Math.sin(p[0] * 7 + p[1] * 4);
  return smooth(1, 0.94, k);
}

/** The garden table: slats painted a weathered sage, running away from us, the gaps between dark, the grain along
 *  them, the paint chipped to grey wood with crisp edges, a nail at each batten; its front edge. */
function shadeTable(p: V3, n: V3): RGB {
  if (n[1] < -0.7) {
    // the front edge: each slat's end grain, lit a little from the sky above
    const k = ((p[0] / 0.62) % 1 + 1) % 1;
    const end = lerp3(hx('#2a3a34'), hx('#6a8a78'), smooth(-0.2, 0, p[2]));
    return k < 0.05 || k > 0.95 ? hx('#0c1412') : mul3(end, 0.85 + 0.15 * fbm(p[0] * 20, p[2] * 40, 2));
  }
  const sl = 0.62;
  const k = ((p[0] / sl) % 1 + 1) % 1;
  const slat = Math.floor(p[0] / sl);
  const grain = fbm(slat * 5 + p[0] * 4, p[1] * 1.6, 3);
  let c: RGB = lerp3(hx('#7a9a88'), hx('#a8c0a8'), grain);
  // the wood's grain under the paint: long wavy lines along the slat, a darker vein now and then
  const gl = Math.sin(k * 30 + 9 * fbm(slat * 3.1, p[1] * 0.7, 3) + slat * 2);
  const run = fbm(slat * 7 + k * 3, p[1] * 2.5, 2);
  if (gl > 0.9 && run > 0.45) c = mul3(c, 0.76);
  else if (gl < -0.95) c = mul3(c, 1.1);
  // the paint chipped through to grey wood: crisp flakes, a dark lip round each
  const chip = fbm(p[0] * 5 + slat * 1.7, p[1] * 3.4, 3);
  if (chip > 0.71) c = lerp3(hx('#8a7a66'), hx('#a89478'), fbm(p[0] * 30, p[1] * 3, 2));
  else if (chip > 0.69) c = mul3(c, 0.6);
  c = mul3(c, 0.88 + 0.12 * hash(slat, 3));
  // a nail where each slat crosses a batten underneath
  for (const by of [-2.4, 1.6]) {
    const nd = len2((k - 0.5) * sl, p[1] - by);
    if (nd < 0.05) c = nd < 0.032 ? lerp3(hx('#c8ccc8'), hx('#3a3a36'), smooth(-0.03, 0.02, p[1] - by + (k - 0.5) * sl * 0.6)) : hx('#1a1c1a');
  }
  // the gaps between slats: dark, a lit lip on each slat's left edge
  if (k < 0.05 || k > 0.95) c = hx('#14201c');
  else if (k < 0.1) c = mul3(c, 0.7);
  else if (k > 0.88) c = mul3(c, 1.18);
  // the shade, deepening away from us; the pizza's shadow under its crust
  c = mul3(c, 0.62 - 0.12 * smooth(-1, 3, p[1]));
  const pr = len2(p[0] - PZ_C[0] - 0.08, p[1] - PZ_C[1] - 0.12);
  c = mul3(c, 0.22 + 0.78 * smooth(PZ_R - 0.05, PZ_R + 0.28, pr));
  // the shaft of sun behind the pizza, the glass's shadow crisp in it
  const sp = sunPatch(p);
  if (sp > 0) {
    const sh = glassShadow(p);
    c = lerp3(c, add3([c[0] * 2.6, c[1] * 2.4, c[2] * 1.6], hx('#ffe8a0'), 0.16 + 0.7 * Math.max(0, -sh)), sp * (1 - Math.max(0, sh)));
    c = mul3(c, 1 - 0.3 * sp * Math.max(0, sh));
    if (sh > 0.9) c = [c[0] * 0.85, c[1] * 0.95, c[2] * 1.1];
  }
  // sun flecks through the bough: hard-edged dapples of warm noon light
  const far = len2(p[0] - HOT[0], p[1] - HOT[1]);
  if (far > 2.0 && sp === 0) {
    // round sun-coins (the canopy's gaps imaging the sun), in a jittered grid, a few of them
    const gx = Math.floor(p[0] / 0.7);
    const gy = Math.floor(p[1] / 0.9);
    for (let j = 0; j <= 1; j++) {
      for (let i = 0; i <= 1; i++) {
        const cx = gx + i - 0.5;
        const cy = gy + j - 0.5;
        if (hash(cx * 3 + 1, cy * 7) < 0.74) continue;
        const ox = (cx + 0.5 * hash(cx, cy + 9)) * 0.7;
        const oy = (cy + 0.5 * hash(cx + 4, cy)) * 0.9;
        const rr = 0.07 + 0.2 * hash(cx + 2, cy + 2) ** 2;
        const dd = len2((p[0] - ox) / rr, (p[1] - oy) / (rr * 1.5));
        if (dd < 1) c = lerp3(c, mul3(hx('#e8d898'), 1 - 0.3 * smooth(-1, 3, p[1])), 0.6 * smooth(1, 0.8, dd));
      }
    }
  }
  // the point's warm pool
  c = add3(c, hx('#ff9a40'), 3.0 * hotAt(p, n));
  return c;
}

function shade(id: number, p: V3, n: V3, d: V3): Sample {
  if (id === 1) return { id, c: shadeGlass(p, n, d) };
  if (id === 2 || id === 4) return { id, c: shadeBrass(p, n, d) };
  if (id === 3) return { id, c: shadeHandle(p, n, d) };
  if (id === 5) return { id, c: shadePizza(p, n) };
  return { id, c: shadeTable(p, n) };
}

function inkW(a: number, b: number): number {
  if (!a || !b) return 3.2;
  const pair = (x: number, y: number): boolean => (a === x && b === y) || (a === y && b === x);
  if (pair(1, 2)) return 2.0;
  if (pair(5, 6)) return 2.4;
  return 2.2;
}

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    wantAll(false, x, y);
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 4, 22, 0.002, 120);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    wantAll(true);
    const id = partAt(p);
    return shade(id, p, normalAt(sdf, p, 0.002), d);
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 80);
}

// ——— the light: the cone of focused sun, the smoke and the sparks ———

/** The lens's outline on the card (its blade's edge, sampled round). */
function lensOutline(n: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push(CAM.proj(lensPt(Math.cos(a) * (R - 0.08), Math.sin(a) * (R - 0.08), 0.1)));
  }
  return pts;
}

function beam(ctx: Ctx): void {
  const out = lensOutline(90);
  const [hx0, hy0] = HOT_PX;
  // the cone: from the two points of the outline the point sees widest apart, round the outline's near side
  const ang = (q: Pt): number => Math.atan2(q[0] - hx0, -(q[1] - hy0));
  let iL = 0;
  let iR = 0;
  out.forEach((q, i) => {
    if (ang(q) < ang(out[iL])) iL = i;
    if (ang(q) > ang(out[iR])) iR = i;
  });
  const L = out[iL];
  const Rt = out[iR];
  ctx.save();
  // not over the lens itself
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  out.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
  ctx.closePath();
  ctx.clip('evenodd');
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, (L[1] + Rt[1]) / 2, 0, hy0);
  g.addColorStop(0, 'rgba(255,236,170,0.45)');
  g.addColorStop(0.6, 'rgba(255,226,140,0.62)');
  g.addColorStop(1, 'rgba(255,250,220,0.92)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(L[0], L[1]);
  ctx.lineTo(hx0, hy0);
  ctx.lineTo(Rt[0], Rt[1]);
  ctx.closePath();
  ctx.fill();
  // its crisp caustic edges
  ctx.lineCap = 'round';
  for (const [q, a] of [
    [L, 0.95],
    [Rt, 0.8],
  ] as const) {
    const lg = ctx.createLinearGradient(q[0], q[1], hx0, hy0);
    lg.addColorStop(0, 'rgba(255,240,190,0.35)');
    lg.addColorStop(1, `rgba(255,252,230,${a})`);
    ctx.strokeStyle = lg;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(q[0], q[1]);
    ctx.lineTo(hx0, hy0);
    ctx.stroke();
  }
  // motes of dust caught in it
  for (let i = 0; i < 26; i++) {
    const t = hash(i, 41);
    const s = hash(i, 42);
    const ax = L[0] + (Rt[0] - L[0]) * s;
    const ay = L[1] + (Rt[1] - L[1]) * s;
    const x = ax + (hx0 - ax) * t;
    const y = ay + (hy0 - ay) * t;
    ctx.fillStyle = `rgba(255,248,220,${0.35 + 0.5 * t})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.6 + 0.9 * hash(i, 43), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A ribbon of smoke along a curve: tapering from the point, widening as it rises, lit warm below by the point and
 *  cool above, inked; its curl a crisp hook. */
function ribbon(ctx: Ctx, pts: Pt[], w0: number, w1: number, a: number): void {
  const n = pts.length;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[Math.min(n - 1, i + 1)];
    const o = pts[Math.max(0, i - 1)];
    const dx = q[0] - o[0];
    const dy = q[1] - o[1];
    const l = Math.hypot(dx, dy) || 1;
    const t = i / (n - 1);
    const w = (w0 + (w1 - w0) * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5)) * (t > 0.85 ? (1 - t) / 0.15 : 1);
    left.push([p[0] - (dy / l) * w, p[1] + (dx / l) * w]);
    right.push([p[0] + (dy / l) * w, p[1] - (dx / l) * w]);
  }
  const path = (): void => {
    ctx.beginPath();
    left.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
    ctx.closePath();
  };
  ctx.save();
  path();
  const y0 = pts[0][1];
  const y1 = Math.min(...pts.map((q) => q[1]));
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, `rgba(90,70,60,${a})`);
  g.addColorStop(0.2, `rgba(170,166,166,${a})`);
  g.addColorStop(1, `rgba(200,212,222,${a * 0.9})`);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = `rgba(20,28,32,${a * 0.85})`;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  // a lit edge along one side (the sun's, up and left)
  ctx.beginPath();
  left.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
  ctx.strokeStyle = `rgba(255,255,250,${a * 0.7})`;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
}

/** A line of smoke rising from the point like an incense thread: a wavy S that grows wider and wilder as it rises,
 *  drifting right, its end curled over (crisp, never a puff). */
function smokeLine(ctx: Ctx, x: number, y: number, rise: number, drift: number, off: number, freq: number, phase: number, amp: number, w1: number, a: number): void {
  const pts: Pt[] = [];
  const n = 48;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([x + off * t + drift * t * t + amp * t * t * Math.sin(t * freq + phase), y - rise * t]);
  }
  // the curl at its end
  const [ex, ey] = pts[n];
  const [px, py] = pts[n - 2];
  const h0 = Math.atan2(ey - py, ex - px);
  const turn = Math.sin(freq + phase) > 0 ? -1 : 1;
  for (let i = 1; i <= 14; i++) {
    const t = i / 14;
    const h = h0 + turn * t * Math.PI * 1.4;
    const rr = w1 * (2.2 - 1.2 * t);
    const [lx, ly] = pts[pts.length - 1];
    pts.push([lx + Math.cos(h) * rr * 0.5, ly + Math.sin(h) * rr * 0.5]);
  }
  ribbon(ctx, pts, 1, w1, a);
}

function smoke(ctx: Ctx): void {
  const [x, y] = HOT_PX;
  // three threads rising and drifting right into the open air under the handle, a fourth short one to the left
  smokeLine(ctx, x, y - 3, 158, 92, 6, 9, 0.3, 26, 5.4, 0.95);
  smokeLine(ctx, x + 2, y - 3, 128, 70, 14, 8, 2.4, 22, 4.6, 0.92);
  smokeLine(ctx, x - 2, y - 3, 104, 40, -4, 10, 4.4, 18, 4, 0.9);
  smokeLine(ctx, x - 1, y - 3, 56, -26, -6, 7, 1.0, 10, 2.6, 0.85);
}

function sparks(ctx: Ctx): void {
  const [x, y] = HOT_PX;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * (0.15 + 0.7 * hash(i, 7));
    const r0 = 6 + 4 * hash(i, 8);
    const r1 = r0 + 8 + 12 * hash(i, 9);
    const x0 = x + Math.cos(a) * r0 * 1.3;
    const y0 = y + Math.sin(a) * r0;
    const x1 = x + Math.cos(a) * r1 * 1.3;
    const y1 = y + Math.sin(a) * r1;
    ctx.strokeStyle = '#3a1004';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#fff8d0');
    g.addColorStop(1, '#ff8a20');
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

const L = keyLight({ x: HOT_PX[0], y: HOT_PX[1], col: '#ffb040', reach: 260, dark: '#0c2420', fill: '#3a6a6a', hot: '#fff8e0', rimCol: '#fff0c0' });

export const GLASSPEEL_CARD: CardSceneSpec = {
  id: 'glasspeel',
  frame: 'window',
  motion: 'still',
  focus: { x: 268, y: 168, r: 110 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'back', draw: (ctx) => pixels(ctx, { x: 0, y: 0, w: W, h: H }, gardenPx, 2) },
    {
      id: 'solids',
      draw: (ctx) => {
        paintSolids(ctx);
        beam(ctx);
        smoke(ctx);
        sparks(ctx);
        L.bloom(ctx, 0.75, 32);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.1, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.38, 0.5),
};

registerCardScene(GLASSPEEL_CARD);
