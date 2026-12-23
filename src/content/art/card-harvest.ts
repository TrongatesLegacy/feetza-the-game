// Harvest Moon's card (Rare: a still and one idle beat; pick HM6 from the feet budget re-gate, the hen; painted in Rare
// batch 33, 2026-12-17). The card heals the weakest pizza a little every wave, a slice grown back, so: in a barn at
// harvest a broody hen sits on a straw nest on a clutch of pizzas, and under her wing the smallest one hatches a new
// slice, with a crack and a puff of steam. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the new slice itself, glowing warm gold; it lights the
// hen's breast and the underside of her lifted wing, the straw and the pizzas' crusts round it. The barn falls away into a
// brown-navy dark; through the open door at the left the harvest moon is a small gold disc over the stooked fields, only
// a thin cool-gold rim on the hen's back, the door's jamb and the sheaf leaning there, never brighter than the slice.
// The hen is painted pixel by pixel as one form (body, breast, neck, head and tail melted together, feathers in scalloped
// rows with a lit and a shade side), as Echo Smack's woodpecker; her comb and wattles are in that form too (bare red skin
// grown out of the crown and the throat, no line where they join, lit with her light: the drawing rules); the steam a
// see-through puff, as Garlic Breath's waft.
//
// Far to near: the barn and the door with the night outside, the sheaf, the nest's back, the hen, the pizzas, the small
// pizza cracked open, the nest's front straw, the flakes (still); the new slice (sprite); the small pizza's front and its
// broken shards over the slice's foot (still); the steam puff (sprite). Live: it pushes up
// again: the slice sinks back into the crack, the crack flashes and flakes of crust fly like shell, the slice springs
// up and a fresh puff of steam rises. All loop (the ambient: loops never pause): threads of steam rising off the hatch
// and curling up past the slice, the big puff drifting and swelling as it hangs, chaff rising in the slice's warm air,
// lit as it passes through its light, the light breathing.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, type RareAmbient, ambientMotes, bump, flash, rareLive, spring } from '../../art/scene/rare';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#120a08';

/** The small pizza hatching: its middle and its half-width and half-depth (a disc lying in the straw). */
const SM = { x: 222, y: 250, rx: 84, ry: 30, seed: 4 };
/** The new slice: its base (the middle of its crust, in the crack) and its tip (up). */
const SL = { bx: 222, by: 252, tx: 203, ty: 90, hw: 56 };
/** The light: the new slice. */
const L = keyLight({ x: 222, y: 196, col: '#ffb848', reach: 250, dark: '#0e0c18', fill: '#2c3452', hot: '#fff4d0', rimCol: '#ffd890' });
/** The moon through the door (a small gold disc) and the way its light comes in (from the upper left, behind). */
const MOON = { x: 118, y: 78, r: 11 };
const MOONDIR: [number, number] = [-0.75, -0.66];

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
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const hexOf = (c: RGB): string => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const norm3 = (v: [number, number, number]): [number, number, number] => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
/** A soft shoulder for bright values (a hot light rolls off to white rather than clipping). */
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…255, alpha 0…1); the result is laid over what's painted. `ss` samples a pixel ss × ss times (for fine edges). */
function pixels(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, px: (x: number, y: number, out: Float32Array) => void, ss = 1): void {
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
  const n = ss * ss;
  for (let j = 0; j < NJ; j++) {
    for (let i = 0; i < NI; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let s = 0; s < n; s++) {
        const x = (I0 + i + ((s % ss) + 0.5) / ss - m.e) / k;
        const y = (J0 + j + (Math.floor(s / ss) + 0.5) / ss - m.f) / k;
        out[3] = 0;
        px(x, y, out);
        const al = Math.min(1, Math.max(0, out[3]));
        if (al <= 0) continue;
        r += out[0] * al;
        g += out[1] * al;
        b += out[2] * al;
        a += al;
      }
      if (a <= 0) continue;
      const q = (j * NI + i) * 4;
      d[q] = r / a;
      d[q + 1] = g / a;
      d[q + 2] = b / a;
      d[q + 3] = (a / n) * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

/** The slice's light on a point (x, y) a height z in front of the picture: its fall-off (1 near … 0 far). */
const keyFall = (x: number, y: number, z = 40): number => 1 / (1 + (Math.hypot(L.x - x, L.y - y, z) / 130) ** 2);

// ——— the barn ———

/** The door's opening (the night outside) and its jamb. */
const DOOR = { x0: 60, x1: 176, y1: 206 };

/** The barn pixel by pixel: the night through the open door (a navy sky with a few stars, the moon a small gold disc with
 *  a soft halo, the far fields' dark line with stooks on it), the jamb's planks round it lit only at their edge by the
 *  moon; the back wall's vertical boards in a brown-navy dark, a beam across, the slice's warm light reaching them low
 *  and in the middle. */
function barnPx(x: number, y: number, o: Float32Array): void {
  let c: RGB;
  const inDoor = x > DOOR.x0 && x < DOOR.x1 && y < DOOR.y1;
  if (inDoor) {
    // the night sky, a little lighter low down, the moon's halo
    c = lerp3(hex('#0c1430'), hex('#26304e'), smooth(0, 200, y));
    const md = Math.hypot(x - MOON.x, y - MOON.y);
    c = lerp3(c, hex('#5a5258'), Math.exp(-md / 28) * 0.45);
    if (hash(Math.floor(x * 0.7), Math.floor(y * 0.7)) > 0.994 && md > 30 && y < 130) c = lerp3(c, hex('#dce4ff'), 0.7);
    // the moon: a small gold disc, its limb darker, faint maria
    if (md < MOON.r + 1) {
      const k = 1 - smooth(MOON.r - 0.6, MOON.r + 0.6, md);
      let mc = lerp3(hex('#e8cc88'), hex('#b8843e'), smooth(0.3, 1, md / MOON.r));
      mc = lerp3(mc, hex('#c89a58'), smooth(0.55, 0.7, fbm(x * 0.3, y * 0.3, 2)) * 0.4);
      c = lerp3(c, mc, k);
    }
    // the far fields: a dark band with a moonlit edge, stooks of sheaves standing on it
    const hz = 150 + 6 * Math.sin(x * 0.04) + 3 * Math.sin(x * 0.11);
    let stook = 0;
    for (const sx of [84, 120, 156]) {
      const sh = 24;
      const dx = Math.abs(x - sx);
      if (y > hz - sh && dx < (y - (hz - sh)) * 0.45) stook = 1;
    }
    if (y > hz || stook) {
      const field = lerp3(hex('#1a1820'), hex('#3a3024'), smooth(hz, 206, y) * 0.6);
      c = lerp3(field, hex('#b8a070'), smooth(1.5, 0, y - hz) * 0.5 * (1 - stook));
      // the stooks' moonlit shoulders
      if (stook) c = lerp3(c, hex('#a8946a'), 0.75 * smooth(hz + 6, hz - 24, y));
      // stubble rows towards us
      if (!stook && y > hz) c = c.map((v) => v * (1 + 0.25 * Math.sin((x - 70) * 0.5 / (1 + (y - hz) * 0.05) + y * 0.2) * smooth(hz, 206, y))) as RGB;
    }
  } else {
    // the barn's boards: vertical, each its own shade, gaps dark, grain
    const bw = 30;
    const bi = Math.floor((x + 7) / bw);
    const bu = (x + 7) / bw - bi;
    const gap = 1 - smooth(0.0, 0.06, Math.min(bu, 1 - bu));
    let wood = lerp3(hex('#4a3226'), hex('#5e4230'), hash(bi, 3));
    wood = lerp3(wood, hex('#2a1c18'), smooth(0.45, 0.8, fbm(x * 0.6, y * 0.02 + bi, 3)) * 0.45);
    wood = wood.map((v) => v * (1 + (vnoise(x * 0.9 + bi * 10, y * 0.05) - 0.5) * 0.25)) as RGB;
    c = lerp3(wood, hex('#0a0606'), gap * 0.85);
    // darker up into the roof's shadow
    c = lerp3(c, hex('#0e0c16'), smooth(150, 40, y) * 0.55);
    // the beam across the top, and the loft's dark above it
    if (y < 26) c = lerp3(hex('#120c12'), c, smooth(10, 26, y) * 0.3);
    if (y > 26 && y < 48) {
      const bv = (y - 26) / 22;
      let beam = lerp3(hex('#6a4a34'), hex('#3a2820'), bv);
      beam = beam.map((v) => v * (1 + (fbm(x * 0.05, y * 0.3, 3) - 0.5) * 0.35)) as RGB;
      c = lerp3(beam, hex('#0a0606'), smooth(0.9, 1, bv) * 0.8);
    }
    // the door's jamb: a heavy post either side, its edge to the opening lit by the moon
    for (const [jx, s] of [
      [DOOR.x0, -1],
      [DOOR.x1, 1],
    ] as const) {
      const d = (x - jx) * s;
      if (d > 0 && d < 14 && y < DOOR.y1 + 90) {
        let post = lerp3(hex('#3a2a22'), hex('#56402e'), fbm(x * 0.4, y * 0.03, 3));
        post = lerp3(post, hex('#d8c8a0'), smooth(3, 0, d) * 0.55);
        c = lerp3(c, post, 1);
      }
    }
    // the lintel over the door
    if (x > DOOR.x0 - 14 && x < DOOR.x1 + 14 && y > DOOR.y1 - 1 && y < DOOR.y1 + 0) c = hex('#0a0606');
  }
  // the floor: dark, strewn with straw, under everything
  if (y > 236 && !(inDoor && y < DOOR.y1)) {
    const f = lerp3(hex('#2a2018'), hex('#4a3a22'), fbm(x * 0.05, y * 0.2, 3));
    c = lerp3(c, f, smooth(236, 250, y));
  }
  o[0] = c[0];
  o[1] = c[1];
  o[2] = c[2];
  o[3] = 1;
}

// ——— straw ———

/** A straw: a thin stalk, its colour by how near the slice's light it lies, a lit edge on its top. */
function straw(ctx: Ctx, x: number, y: number, len: number, ang: number, bend: number, lw: number, k: number, moon = 0): void {
  const x1 = x + Math.cos(ang) * len;
  const y1 = y + Math.sin(ang) * len;
  const mx = (x + x1) / 2 - Math.sin(ang) * bend;
  const my = (y + y1) / 2 + Math.cos(ang) * bend;
  const base = lerp3(hex('#3a2a14'), hex('#8a6a30'), 0.25 + 0.2 * k);
  const lit = lerp3(base, hex('#ffd880'), sat(k * 1.3));
  ctx.strokeStyle = `rgb(${lit.map(Math.round).join(',')})`;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(mx, my, x1, y1);
  ctx.stroke();
  if (k > 0.25 || moon > 0) {
    ctx.strokeStyle = moon > 0 ? rgba('#e8dcb8', 0.5 * moon) : rgba('#fff0c0', 0.6 * sat((k - 0.25) * 1.6));
    ctx.lineWidth = lw * 0.4;
    ctx.beginPath();
    ctx.moveTo(x, y - lw * 0.3);
    ctx.quadraticCurveTo(mx, my - lw * 0.3, x1, y1 - lw * 0.3);
    ctx.stroke();
  }
}

/** The nest: a broad mound of straw. Its back (behind the hen) and its front (over the pizzas' lower edges). */
const NEST = { x: 340, y: 262, rx: 220, ry: 40 };
function nest(ctx: Ctx, front: boolean, seed: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  const n = front ? 900 : 1300;
  for (let i = 0; i < n; i++) {
    const h1 = hash(i, seed);
    const h2 = hash(i + 7, seed + 1);
    const h3 = hash(i + 13, seed + 2);
    const a = h1 * TAU;
    const rr = Math.sqrt(h2);
    let x = NEST.x + Math.cos(a) * NEST.rx * rr;
    let y = NEST.y + Math.sin(a) * NEST.ry * rr * 1.1 - (1 - rr) * 10;
    if (front) {
      // the front: the rim towards us and the straw spilling out over the floor
      y = NEST.y - 4 + h2 * 44;
      x = NEST.x - NEST.rx * 1.05 + h1 * NEST.rx * 2.1;
      if (y < 250 && Math.abs(x - SM.x) < SM.rx * 0.8) continue;
    }
    const ang = (h3 - 0.5) * 1.1 + (h1 > 0.5 ? Math.PI : 0);
    const len = 10 + h3 * 22;
    const k = keyFall(x, y, 30) * (front ? 0.95 : 0.85);
    straw(ctx, x, y, len, ang, (h2 - 0.5) * 6, 1.3 + h1 * 1.3, k);
  }
  ctx.restore();
}

/** The sheaf leaning by the door: a bound bundle of wheat, its ears fanned at the top, its stalks splayed at the foot,
 *  the moon's thin rim on its edge towards the door, the slice's warmth faint on its right. */
function sheaf(ctx: Ctx): void {
  const bx = 112;
  const by = 300;
  const tx = 132;
  const ty = 118;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 160; i++) {
    const h = hash(i, 91);
    const h2 = hash(i, 92);
    const spreadTop = (h - 0.5) * 70;
    const spreadBot = (h - 0.5) * 60;
    const mx = (bx + tx) / 2 + (h - 0.5) * 12;
    const my = 222;
    const x0 = bx + spreadBot;
    const x1 = tx + spreadTop + h2 * 6;
    const y1 = ty + Math.abs(spreadTop) * 0.5 + h2 * 16;
    const k = keyFall(x1, 220, 40) * 0.6;
    const c = lerp3(hex('#5a4220'), hex('#c89a48'), 0.3 + h2 * 0.3);
    ctx.strokeStyle = `rgb(${lerp3(c, hex('#ffc860'), k).map(Math.round).join(',')})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, by);
    ctx.quadraticCurveTo(mx, my, x1, y1);
    ctx.stroke();
    // its ear: a plump grain head, a few awns
    if (i % 2 === 0) {
      const ea = Math.atan2(y1 - my, x1 - mx);
      ctx.save();
      ctx.translate(x1, y1);
      ctx.rotate(ea);
      const g = ctx.createLinearGradient(0, -3, 0, 3);
      g.addColorStop(0, '#e8c878');
      g.addColorStop(1, '#6a4a1c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(5, 0, 7, 2.6, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba('#d8b870', 0.55);
      ctx.lineWidth = 0.6;
      for (let a = 0; a < 3; a++) {
        ctx.beginPath();
        ctx.moveTo(10, (a - 1) * 1.6);
        ctx.lineTo(20, (a - 1) * 4.5);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  // the binding: a twist of straw round its waist
  ctx.strokeStyle = '#2a1a0c';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(98, 224);
  ctx.quadraticCurveTo(122, 232, 140, 220);
  ctx.stroke();
  ctx.strokeStyle = '#a07a3a';
  ctx.lineWidth = 4;
  ctx.stroke();
  // the moon's rim down its left edge
  ctx.strokeStyle = rgba('#f0e0b0', 0.55);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(84, 298);
  ctx.quadraticCurveTo(100, 220, 96, 140);
  ctx.stroke();
  ctx.restore();
}

// ——— the hen ———

interface Blob {
  x: number;
  y: number;
  rx: number;
  ry: number;
  ang: number;
  part: 'body' | 'breast' | 'neck' | 'head' | 'wing' | 'comb' | 'wattle';
  /** A shape that isn't an ellipse (the comb, the wattles): its outline in the blob's own frame (x, y, turned ang; rx
   *  and ry 1), its box there, and its form: a thin blade `thick` through, rounded over `round` at its rim. */
  poly?: { pts: [number, number][]; box: [number, number, number, number]; thick: number; round: number };
}
/** The hen: broody, fluffed up and sat low on the nest, facing left, her head bent down to look at the slice; her folded
 *  wing over her side (its front lifted off the slice: `wingFan`). */
const HEN: Blob[] = [
  { x: 384, y: 180, rx: 110, ry: 64, ang: -0.05, part: 'body' },
  { x: 300, y: 178, rx: 60, ry: 60, ang: 0, part: 'breast' },
  { x: 290, y: 128, rx: 30, ry: 42, ang: 0.5, part: 'neck' },
  { x: 262, y: 100, rx: 29, ry: 24, ang: -0.4, part: 'head' },
  { x: 398, y: 172, rx: 82, ry: 44, ang: -0.12, part: 'wing' },
];
const HEAD = HEN[3];
/** The hen is painted in her own units and laid in the picture scaled up and moved right (`HT`), so her body runs out
 *  of the right edge: only her breast, her wing over the hatch, her head and the top of her back show. */
const HT = { s: 1.15, x: 17, y: -19 };
/** The slice's light in the hen's own units. */
const LH = { x: (L.x - HT.x) / HT.s, y: (L.y - HT.y) / HT.s };
/** A point in the hen's units, in the card's. */
const henToCard = (x: number, y: number): [number, number] => [x * HT.s + HT.x, y * HT.s + HT.y];
/** The head's tilt (down towards the slice). */
const TILT = -0.4;

/** An outline in the head's own frame (tilted down towards the slice: `face`'s) as one of her blobs. */
const onHead = (k: readonly (readonly [number, number])[], part: Blob['part'], thick: number, round: number): Blob => {
  const pts = roundOutline(k);
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  return { x: HEAD.x, y: HEAD.y, rx: 1, ry: 1, ang: TILT, part, poly: { pts, box: [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1], thick, round } };
};
/** The comb and the wattles, grown out of the head as part of her one form (melted into the field with the rest, so no
 *  line crosses where they join it, lit with her light): the comb a thin blade rising out of the crown in five rounded
 *  points, its foot sunk into the crown's feathers; the wattles a soft pendant hanging from under the beak, its top
 *  grown out of the throat. */
HEN.push(
  onHead(
    [
      [-22.5, -12],
      [-23, -21],
      [-22, -28.5],
      [-19, -28.5],
      [-16.5, -25],
      [-13.5, -33.5],
      [-8.5, -34.5],
      [-5.5, -30],
      [-1.5, -37],
      [4, -37.5],
      [7, -31],
      [10.5, -34],
      [15.5, -33.5],
      [18, -27.5],
      [21.5, -28],
      [25.5, -25],
      [27, -17],
      [24, -11],
      [12, -15],
      [0, -17],
      [-12, -14],
    ],
    'comb',
    6,
    4.5,
  ),
  onHead(
    [
      [-25.5, 2],
      [-30, 8.5],
      [-31.5, 16.5],
      [-29.5, 24],
      [-24, 28],
      [-18, 26],
      [-15, 19],
      [-15, 10],
      [-18, 3],
    ],
    'wattle',
    6,
    4,
  ),
);
/** How much of the form at a point is comb or wattle rather than feathers (0 … 1, soft over a few units where they
 *  grow out of the head): their height against the rest's. */
function skinShare(x: number, y: number): number {
  let hs = 0;
  let hf = 0;
  for (const b of HEN) {
    if (b.part === 'wing') continue;
    const h = blobH(b, x, y);
    if (h <= 0) continue;
    if (b.part === 'comb' || b.part === 'wattle') hs = Math.max(hs, h);
    else hf = Math.max(hf, h);
  }
  return hs <= 0 ? 0 : smooth(-2, 2, hs - hf);
}

/** A blob's height at (x, y) (-1 outside it), and the point in its own frame (`BL`). */
const BL = { lx: 0, ly: 0 };
function blobH(b: Blob, x: number, y: number): number {
  const c = Math.cos(-b.ang);
  const s = Math.sin(-b.ang);
  const dx = x - b.x;
  const dy = y - b.y;
  const lx = (dx * c - dy * s) / b.rx;
  const ly = (dx * s + dy * c) / b.ry;
  BL.lx = lx;
  BL.ly = ly;
  if (b.poly) {
    const [x0, y0, x1, y1] = b.poly.box;
    if (lx < x0 || lx > x1 || ly < y0 || ly > y1) return -1;
    const d = -polyD(b.poly.pts, lx, ly);
    if (d <= 0) return -1;
    // (a blade: flat across its face, rounding off over its rim)
    return b.poly.thick * (1 - (1 - sat(d / b.poly.round)) ** 2);
  }
  const q = lx * lx + ly * ly;
  if (q >= 1) return -1;
  // the wing is laid over the body, a low dome standing proud of it
  return b.part === 'wing' ? Math.sqrt(1 - q) * 34 + 22 : Math.sqrt(1 - q) * Math.min(b.rx, b.ry);
}

/** A polygon's signed distance (negative inside). */
function polyD(pts: [number, number][], x: number, y: number): number {
  let best = 1e9;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j];
    const [bx, by] = pts[i];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const ex = bx - ax;
    const ey = by - ay;
    const t = sat(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1));
    best = Math.min(best, (ax + ex * t - x) ** 2 + (ay + ey * t - y) ** 2);
  }
  return inside ? -Math.sqrt(best) : Math.sqrt(best);
}

/** A closed outline through key points, rounded (Catmull-Rom, `n` steps a span): the comb's points, the wattles. */
function roundOutline(k: readonly (readonly [number, number])[], n = 8): [number, number][] {
  const out: [number, number][] = [];
  const m = k.length;
  for (let i = 0; i < m; i++) {
    const [p0, p1, p2, p3] = [k[(i - 1 + m) % m], k[i], k[(i + 1) % m], k[(i + 2) % m]];
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}

/** A union of blobs: its height (soft max of their domes), which part wins, and its local frame there. */
function field(blobs: Blob[], x: number, y: number): { h: number; i: number; lx: number; ly: number } {
  let sum = 0;
  let best = -1;
  let bh = -1;
  let blx = 0;
  let bly = 0;
  for (let i = 0; i < blobs.length; i++) {
    const b = blobs[i];
    const h = blobH(b, x, y);
    if (h < 0) continue;
    const { lx, ly } = BL;
    sum += Math.exp(h * 0.25);
    if (h > bh) {
      bh = h;
      best = i;
      blx = lx;
      bly = ly;
    }
  }
  if (best < 0) return { h: -1, i: -1, lx: 0, ly: 0 };
  return { h: Math.log(sum) / 0.25, i: best, lx: blx, ly: bly };
}

/** The feathers' rows: scallops in the part's own frame, each a little uneven; `F.f` 0 at a feather's tip … 1 at its
 *  root (under the next), `F.id` the feather's own random (its shade). */
const F = { f: 0, id: 0 };
function feathers(lx: number, ly: number, sx: number, sy: number): void {
  const row = Math.floor(ly * sy);
  const cu = lx * sx + (row & 1) * 0.5;
  const col = Math.floor(cu);
  const c = cu - col - 0.5;
  const id = hash(row + 50, col + 50);
  const v = ly * sy - (0.5 + 0.15 * id) * Math.sqrt(Math.max(0, 1 - 4 * c * c)) + (id - 0.5) * 0.15;
  F.f = v - Math.floor(v);
  F.id = id;
}

/** How the slice's light falls off on the hen (sharper than on the straw: her far side goes into the dark). */
const henFall = (d: number): number => 1 / (1 + (d / 92) ** 2.2);

/** The hen pixel by pixel (`wingOnly`: only her folded wing): a red-brown hen (auburn, each feather's edge paler gold, a darker wing with lighter coverts),
 *  her form from the melted field, feathered in uneven scallops; lit warm gold from the slice below and in front on her
 *  breast, throat and face, a hard turn to the barn's navy on her far side, the moon's thin rim along her back. */
const henPx = (wingOnly: boolean) => (x: number, y: number, o: Float32Array): void => {
  const f0 = field(HEN, x, y);
  if (f0.i < 0 || (wingOnly && f0.i !== 4)) return;
  const e = 0.7;
  const gx = (Math.max(0, field(HEN, x + e, y).h) - Math.max(0, field(HEN, x - e, y).h)) / (2 * e);
  const gy = (Math.max(0, field(HEN, x, y + e).h) - Math.max(0, field(HEN, x, y - e).h)) / (2 * e);
  const b = HEN[f0.i];
  const { lx, ly } = f0;
  // (the comb and the wattles are bare skin: no feathers; where they grow out of the head the feathers fade into them)
  const skin = wingOnly ? 0 : skinShare(x, y);
  if (b.part === 'wing') feathers(lx * 0.8 + ly * 0.3, ly + lx * 0.3, 2.6, 3.6);
  else if (b.part === 'body') feathers(lx, ly, 7, 8.5);
  else if (b.part === 'breast') feathers(lx, ly, 6, 8);
  else if (b.part === 'comb' || b.part === 'wattle') {
    const hd = HEN[3];
    const c = Math.cos(-hd.ang);
    const s2 = Math.sin(-hd.ang);
    feathers(((x - hd.x) * c - (y - hd.y) * s2) / hd.rx, ((x - hd.x) * s2 + (y - hd.y) * c) / hd.ry, 6.5, 8);
  } else feathers(lx, ly, 6.5, 8);
  const ff = F.f * (1 - skin) + 0.5 * skin;
  const tip = smooth(0.0, 0.16, ff) * (1 - smooth(0.85, 1, ff));
  const n = norm3([-gx * 1.05, -gy * 1.05 - (1 - tip) * 0.1, 1]);
  const edge = smooth(0.04, 0.2, ff) * (1 - smooth(0.2, 0.42, ff));
  let col: RGB;
  if (b.part === 'wing') {
    // coverts at its front, darker flight feathers towards its back end, pale gold edges
    const back = smooth(0.0, 0.9, lx);
    col = lerp3(hex('#a04820'), hex('#5a2410'), back);
    col = lerp3(col, hex('#f0b468'), edge * (0.75 + back * 0.2));
  } else if (b.part === 'head' || b.part === 'neck') {
    // the hackles: lighter, gold-edged
    col = lerp3(hex('#b05a22'), hex('#f0b060'), edge * 0.85);
  } else {
    col = lerp3(hex('#9a4420'), hex('#d89050'), edge * 0.7);
  }
  col = col.map((v) => v * (0.9 + F.id * 0.2)) as RGB;
  if (skin > 0) {
    // bare red skin: the comb deep red, the wattles a touch more scarlet, pebbled and faintly creased, darker where it
    // turns under into the head
    const peb = vnoise(x * 0.9, y * 0.9);
    const crease = smooth(0.55, 0.85, vnoise(x * 0.25 + 9, y * 0.06));
    let sk = lerp3(hex('#c41e14'), hex(b.part === 'wattle' ? '#d8301c' : '#b0180f'), 0.5 + 0.5 * peb);
    sk = lerp3(sk, hex('#6a0a0a'), crease * 0.25);
    col = lerp3(col, sk, skin);
  }
  // lit from the slice (below and in front)
  const Lx = LH.x - 4 - x;
  const Ly = LH.y - 14 - y;
  const Lz = 80;
  const ll = Math.hypot(Lx, Ly, Lz);
  const fall = henFall(ll);
  const nd = (n[0] * Lx + n[1] * Ly + n[2] * Lz) / ll;
  // a hard terminator: lit up to the turn, then the shade
  const key = smooth(0.08, 0.22, nd) * (0.55 + 0.45 * nd) * fall;
  const amb = 0.2 + 0.08 * Math.max(0, -n[1]);
  let R = col[0] * (amb * 0.85 + key * 3.1);
  let G = col[1] * (amb * 0.85 + key * 2.6);
  let B = col[2] * (amb * 1.15 + key * 1.4);
  // (bare skin keeps its red in the shade: blood under it, as a comb does in any light)
  R += 46 * skin * (1 - sat(key * 2));
  G += 4 * skin * (1 - sat(key * 2));
  // the cool sheen in the shade (the night at the door)
  const skyK = Math.max(0, -n[0] * 0.5 - n[1] * 0.5 + n[2] * 0.2) * (1 - sat(key * 3));
  R += 6 * skyK;
  G += 10 * skyK;
  B += 22 * skyK;
  // the feathers' pale edges still read in the shade, faintly
  const shadeEdge = edge * (1 - sat(key * 2)) * 0.5;
  R += 40 * shadeEdge;
  G += 26 * shadeEdge;
  B += 18 * shadeEdge;
  // a gloss on the lit feathers
  const hv = norm3([Lx / ll, Ly / ll, Lz / ll + 1]);
  const sp = Math.pow(Math.max(0, n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]), 14) * fall * (b.part === 'wing' ? 0.3 : 1.1) * tip;
  R += 255 * sp;
  G += 210 * sp;
  B += 140 * sp;
  // feather roots under the next row dark
  const ridge = (1 - tip) * 0.26;
  R *= 1 - ridge;
  G *= 1 - ridge;
  B *= 1 - ridge * 0.8;
  // rims: the moon's thin cool-gold rim on the edges facing it; the slice's warm rim on the edges facing it
  const slope = Math.hypot(gx, gy);
  const edgeK = smooth(0.8, 2.6, slope);
  const faceM = slope > 0 ? (-gx * MOONDIR[0] - gy * MOONDIR[1]) / slope : 0;
  const rim = edgeK * smooth(0.3, 0.9, faceM);
  // the night's cool rim on her back and tail (the edges facing up and back), and the straw's warm bounce under her
  const faceS = slope > 0 ? (-gx * 0.5 + gy * 0.85) / slope : 0;
  const coolRim = edgeK * smooth(0.2, 0.9, faceS) * 0.95 * smooth(300, 420, x);
  R += 70 * coolRim;
  G += 90 * coolRim;
  B += 130 * coolRim;
  const under = Math.max(0, n[1]) * smooth(190, 240, y) * 0.35;
  R += 70 * under;
  G += 40 * under;
  B += 12 * under;
  R += 170 * rim;
  G += 160 * rim;
  B += 130 * rim;
  const tl = Math.hypot(Lx, Ly) || 1;
  const faceL = slope > 0 ? (-gx * Lx - gy * Ly) / (slope * tl) : 0;
  const warmRim = edgeK * smooth(0.1, 0.7, faceL) * 2.6 * fall;
  R += 255 * warmRim;
  G += 170 * warmRim;
  B += 70 * warmRim;
  // the warm bounce off the lit straw up her underside
  const bounce = Math.max(0, n[1]) * smooth(170, 240, y) * keyFall(henToCard(x, y)[0], 250, 20) * 1.2;
  // her back rounded under the night: the top of her back turned to the door takes a soft cool-gold light, brightest
  // where it faces straight up and back, falling off round its curve
  const backLit = Math.max(0, -n[1] * 0.85 - n[0] * 0.25) * smooth(330, 420, x) * (1 - sat(key * 3));
  R += 112 * backLit * backLit + 36 * backLit;
  G += 112 * backLit * backLit + 38 * backLit;
  B += 136 * backLit * backLit + 52 * backLit;
  // the shade core across her side under the lit back, before the straw's bounce comes up under her
  const core = smooth(0.15, 0.45, n[1]) * (1 - smooth(0.75, 0.95, n[1])) * smooth(340, 420, x) * (1 - sat(key * 3)) * 0.35;
  R *= 1 - core;
  G *= 1 - core;
  B *= 1 - core * 0.8;
  R += 110 * bounce;
  G += 64 * bounce;
  B += 18 * bounce;
  const ink = f0.h < 1.2 ? 1 - smooth(0.2, 1.2, f0.h) : 0;
  o[0] = tone(R * (1 - ink) + 10 * ink);
  o[1] = tone(G * (1 - ink) + 6 * ink);
  o[2] = tone(B * (1 - ink) + 8 * ink);
  o[3] = smooth(0, 0.35, f0.h);
};

const HEN_BOX = { x: 220, y: 50, w: 276, h: 206 };

/** The tail: a short upright fan of dark feathers behind her back, each edged auburn, the moon's rim on their tops. */
function tail(ctx: Ctx): void {
  ctx.save();
  ctx.lineJoin = 'round';
  for (let k = 0; k < 6; k++) {
    const a = -Math.PI * (0.6 - k * 0.06);
    const x0 = 452 + k * 4;
    const y0 = 150;
    const len = 62 - Math.abs(k - 2.5) * 5;
    const ex = x0 + Math.cos(a) * len;
    const ey = y0 + Math.sin(a) * len;
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    const w = 11;
    const p = new Path2D();
    p.moveTo(x0 + nx * w * 0.6, y0 + ny * w * 0.6);
    p.bezierCurveTo(x0 + nx * w + (ex - x0) * 0.5, y0 + ny * w + (ey - y0) * 0.5, ex + nx * w * 0.7, ey + ny * w * 0.7, ex, ey);
    p.bezierCurveTo(ex - nx * w * 0.7, ey - ny * w * 0.7, x0 - nx * w + (ex - x0) * 0.5, y0 - ny * w + (ey - y0) * 0.5, x0 - nx * w * 0.6, y0 - ny * w * 0.6);
    p.closePath();
    const g = ctx.createLinearGradient(x0, y0, ex, ey);
    g.addColorStop(0, '#120a0a');
    g.addColorStop(0.7, k % 2 ? '#2a1812' : '#22140e');
    g.addColorStop(1, '#4a2614');
    ctx.fillStyle = g;
    ctx.fill(p);
    ctx.strokeStyle = rgba('#6a3418', 0.8);
    ctx.lineWidth = 1.2;
    ctx.stroke(p);
    // the shaft, and a cool green gloss along it
    ctx.strokeStyle = rgba('#4a6a58', 0.35);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    // the moon's rim on its upper left edge
    ctx.strokeStyle = rgba('#e8dcc0', 0.5);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x0 + (ex - x0) * 0.45 + nx * w * 0.8, y0 + (ey - y0) * 0.45 + ny * w * 0.8);
    ctx.quadraticCurveTo(ex + nx * w * 0.7, ey + ny * w * 0.7, ex, ey);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.stroke(p);
  }
  ctx.restore();
}

/** The beak and the eye, in the head's own frame (tilted down towards the slice), lit from the slice below on the side
 *  facing it (the comb and the wattles are part of her form: henPx). */
function face(ctx: Ctx): void {
  ctx.save();
  ctx.translate(HEAD.x, HEAD.y);
  ctx.rotate(TILT);
  // the beak: a short hooked horn-yellow beak, lit from below
  const beak = new Path2D();
  beak.moveTo(-22, -6);
  beak.quadraticCurveTo(-36, -6, -42, 4);
  beak.quadraticCurveTo(-33, 4, -22, 6);
  beak.closePath();
  const bg = ctx.createLinearGradient(-40, 6, -24, -6);
  bg.addColorStop(0, '#fff2b0');
  bg.addColorStop(0.5, '#e8b040');
  bg.addColorStop(1, '#8a5a1a');
  ctx.fillStyle = bg;
  ctx.fill(beak);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.stroke(beak);
  ctx.beginPath();
  ctx.moveTo(-23, 1);
  ctx.lineTo(-35, 2.5);
  ctx.stroke();
  // the red bare face round the eye, an ear lobe; the eye: amber iris, black pupil, a glint, a soft lid (broody, calm)
  ctx.fillStyle = rgba('#c42c1c', 0.9);
  ctx.beginPath();
  ctx.ellipse(-12, 0, 10, 8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#e8d8c0', 0.75);
  ctx.beginPath();
  ctx.ellipse(-2, 9, 3.5, 4.5, 0.3, 0, TAU);
  ctx.fill();
  const ex = -12;
  const ey = -2;
  ctx.fillStyle = '#f0a830';
  ctx.beginPath();
  ctx.arc(ex, ey, 4.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#0a0604';
  ctx.beginPath();
  ctx.arc(ex - 1, ey + 0.6, 2.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ex - 2, ey + 1.8, 1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#9a3220';
  ctx.beginPath();
  ctx.arc(ex, ey, 4.8, Math.PI * 1.08, Math.PI * 1.92);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ex, ey, 4.6, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** The wing's front, lifted off the slice like a tent: broad primaries fanned from the shoulder down over it, their
 *  undersides turned to it and lit hot gold, their tips dark; between them and the breast a deep warm shadow. */
function wingFan(ctx: Ctx): void {
  const sx = 336;
  const sy = 168;
  ctx.save();
  ctx.lineJoin = 'round';
  for (let k = 0; k < 6; k++) {
    const a = Math.PI * (0.94 - k * 0.026);
    const len = 92 - k * 4;
    const ex = sx + Math.cos(a) * len;
    const ey = sy + Math.sin(a) * len + 10 + k * 4;
    const ux = (ex - sx) / Math.hypot(ex - sx, ey - sy);
    const uy = (ey - sy) / Math.hypot(ex - sx, ey - sy);
    const nx = -uy;
    const ny = ux;
    const w = 12;
    const p = new Path2D();
    p.moveTo(sx + nx * w * 0.7, sy + ny * w * 0.7);
    p.bezierCurveTo(sx + (ex - sx) * 0.5 + nx * w, sy + (ey - sy) * 0.5 + ny * w, ex - ux * 6 + nx * w * 0.9, ey - uy * 6 + ny * w * 0.9, ex, ey);
    p.bezierCurveTo(ex - ux * 6 - nx * w * 0.9, ey - uy * 6 - ny * w * 0.9, sx + (ex - sx) * 0.5 - nx * w, sy + (ey - sy) * 0.5 - ny * w, sx - nx * w * 0.7, sy - ny * w * 0.7);
    p.closePath();
    const f = keyFall(...henToCard(ex, ey), 20);
    const g = ctx.createLinearGradient(sx, sy, ex, ey);
    g.addColorStop(0, '#2a1208');
    g.addColorStop(0.45, `rgb(${lerp3(hex('#5a2410'), hex('#e87a30'), f).map(Math.round).join(',')})`);
    g.addColorStop(0.85, `rgb(${lerp3(hex('#6a3014'), hex('#ffc070'), f).map(Math.round).join(',')})`);
    g.addColorStop(1, '#3a1a0c');
    ctx.fillStyle = g;
    ctx.fill(p);
    // the vane's barbs: fine lines slanting off the shaft
    ctx.save();
    ctx.clip(p);
    ctx.strokeStyle = rgba('#2a1006', 0.35);
    ctx.lineWidth = 0.6;
    for (let t = 0.15; t < 1; t += 0.06) {
      const px = sx + (ex - sx) * t;
      const py = sy + (ey - sy) * t;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + nx * w + ux * 5, py + ny * w + uy * 5);
      ctx.moveTo(px, py);
      ctx.lineTo(px - nx * w + ux * 5, py - ny * w + uy * 5);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = rgba('#ffe8b0', 0.3 + f * 0.5);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex - ux * 3, ey - uy * 3);
    ctx.stroke();
    // its lower edge, turned to the slice, rimmed hot
    ctx.strokeStyle = rgba('#fff0c0', f * 0.9);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx + (ex - sx) * 0.35 - nx * w * 0.95, sy + (ey - sy) * 0.35 - ny * w * 0.95);
    ctx.bezierCurveTo(sx + (ex - sx) * 0.6 - nx * w, sy + (ey - sy) * 0.6 - ny * w, ex - ux * 6 - nx * w * 0.9, ey - uy * 6 - ny * w * 0.9, ex, ey);
    ctx.stroke();
    ctx.strokeStyle = rgba('#2a1006', 0.75);
    ctx.lineWidth = 0.8;
    ctx.stroke(p);
  }
  ctx.restore();
}

// ——— the pizzas ———

interface Disc {
  x: number;
  y: number;
  rx: number;
  ry: number;
  seed: number;
}
/** The clutch, in the straw under the hen's belly (the small one hatching is SM). */
const CLUTCH: Disc[] = [
  { x: 366, y: 260, rx: 58, ry: 19, seed: 1 },
  { x: 490, y: 264, rx: 62, ry: 20, seed: 2 },
];

/** The hole the new slice breaks out of, in the small pizza: a jagged opening round the slice's foot. Its value at
 *  (x, y): < 1 inside. */
const HOLE = { x: SL.bx, y: SL.by - 8, rx: 58, ry: 11 };
const tri = (v: number): number => 2 * Math.abs(v - Math.floor(v + 0.5));
function holeAt(x: number, y: number): number {
  const hx = (x - HOLE.x) / HOLE.rx;
  const hy = (y - HOLE.y) / HOLE.ry;
  const a = Math.atan2(hy, hx);
  return Math.hypot(hx, hy) / (1 + 0.2 * (tri((a * 7) / Math.PI + 0.3) - 0.5));
}
/** The cracks running out from the hole to the crust (their angles in the disc's own round frame). */
const CRACKS = [-2.7, -1.9, -0.6, 0.5, 2.5, 3.0];

/** A pizza lying in the straw pixel by pixel: a puffed crust ring, sauce, melted cheese, pepperoni, lit by the slice.
 *  `hatch`: the small one, broken open (a jagged hole glowing gold from inside, cracks running out from it to the crust,
 *  their lips lit); `front`: only its part in front of the hole (laid over the slice's foot, so the slice comes out of
 *  it). */
function discPx(p: Disc, hatch = false, front = false): (x: number, y: number, o: Float32Array) => void {
  return (x, y, o) => {
    const dx = (x - p.x) / p.rx;
    const dy = (y - p.y) / p.ry;
    const rr = Math.hypot(dx, dy);
    const hv = hatch ? holeAt(x, y) : 9;
    if (front && (hv < 1 || y < HOLE.y)) return;
    // the crust's thickness: its near edge shows as a band below the top
    const side = (y - p.y) - Math.sqrt(Math.max(0, 1 - dx * dx)) * p.ry;
    const inSide = Math.abs(dx) < 1 && side > 0 && side < 6;
    if (rr > 1.02 && !inSide) return;
    let col: RGB;
    let nx = 0;
    let ny = 0;
    const ang = Math.atan2(dy, dx);
    if (rr > 1.0 && inSide) {
      // the crust's side: baked brown, darker down
      col = lerp3(hex('#c07a36'), hex('#5a2e12'), side / 6);
      ny = 0.6;
    } else if (rr > 0.78) {
      const t = (rr - 0.78) / 0.22;
      const sl = -Math.sin((t - 0.45) * Math.PI) * 1.1;
      nx = Math.cos(ang) * sl;
      ny = Math.sin(ang) * sl * 0.5 - 0.3;
      col = lerp3(hex('#e0a050'), hex('#9a5a26'), smooth(0.4, 1, t));
      col = lerp3(col, hex('#5a2a12'), smooth(0.62, 0.85, vnoise(ang * 9 + p.seed * 5, t * 3)) * 0.55);
    } else {
      const ux = dx * p.rx;
      const uy = dy * p.rx;
      const cheese = smooth(0.74, 0.66, rr + (vnoise(ang * 6 + p.seed, rr * 4) - 0.5) * 0.12);
      const mott = fbm(ux * 0.08 + p.seed * 7, uy * 0.08, 3);
      col = lerp3(hex('#a82410'), lerp3(hex('#f0c868'), hex('#ffe4a0'), smooth(0.4, 0.7, mott)), cheese);
      col = lerp3(col, hex('#b0601e'), smooth(0.72, 0.86, fbm(ux * 0.14, uy * 0.14 + p.seed, 2)) * cheese * 0.55);
      ny = -0.35;
      for (let k = 0; k < 5; k++) {
        const a = hash(k, p.seed) * TAU;
        const r = 0.25 + 0.4 * hash(k + 9, p.seed);
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        const d = Math.hypot(dx - px, dy - py) * p.rx;
        const pr = p.rx * 0.14;
        if (d < pr) {
          const kk = 1 - smooth(pr * 0.85, pr, d);
          col = lerp3(col, lerp3(hex('#d0381e'), hex('#7a140a'), (d / pr) ** 2), kk);
        }
      }
    }
    // broken open: the cracks out to the crust glowing thin, the hole's lip raised and lit, the hole full of light
    let glow = 0;
    if (hatch && rr < 1.0) {
      for (const th of CRACKS) {
        const sx = dx * Math.cos(th) + dy * Math.sin(th);
        if (sx < 0.3 || sx > 0.97) continue;
        const pr = (-dx * Math.sin(th) + dy * Math.cos(th)) * p.rx + 2.2 * (tri(sx * 6 + th) - 0.5);
        const w = 1.6 * (1 - sx * 0.5);
        const d = Math.abs(pr);
        col = lerp3(col, hex('#1a0804'), (1 - smooth(w * 0.9, w * 1.8, d)) * 0.9);
        glow = Math.max(glow, (1 - smooth(0, w * 0.7, d)) * (1.15 - sx));
      }
      if (hv < 1.6) {
        // the lip: shadowed round the hole (the crust broken and pushed up), the broken edge dark, its top lit
        col = col.map((v) => v * (1 - 0.45 * smooth(1.6, 1.1, hv))) as RGB;
        col = lerp3(col, hex('#2a0c04'), smooth(1.12, 1.0, hv) * 0.95);
        col = lerp3(col, hex('#ffe0a0'), smooth(1.2, 1.12, hv) * smooth(1.04, 1.12, hv) * 0.9);
      }
      if (hv < 1) {
        // the hole: light pouring up out of it
        const k = smooth(0.95, 0.2, hv);
        col = lerp3(hex('#c05010'), hex('#fff6d8'), k);
        glow = k;
      }
    }
    const n = norm3([nx, ny, 1]);
    const Lx = L.x - x;
    const Ly = L.y - y;
    const Lz = 50;
    const ll = Math.hypot(Lx, Ly, Lz);
    const fall = 1 / (1 + (ll / 110) ** 2);
    const nd = Math.max(0, (n[0] * Lx + n[1] * Ly + n[2] * Lz) / ll);
    const key = nd * fall * (hatch ? 2.1 : 2.4);
    let R = col[0] * (0.16 + key);
    let G = col[1] * (0.17 + key * 0.85);
    let B = col[2] * (0.24 + key * 0.5);
    const sp = Math.pow(nd, 12) * fall * 0.8;
    R += 255 * sp + 255 * glow;
    G += 220 * sp + 200 * glow;
    B += 150 * sp + 110 * glow;
    const ink = rr > 0.97 && !inSide ? smooth(0.97, 1.02, rr) : inSide && side > 4.8 ? 1 : 0;
    o[0] = tone(R * (1 - ink) + 14 * ink);
    o[1] = tone(G * (1 - ink) + 8 * ink);
    o[2] = tone(B * (1 - ink) + 6 * ink);
    o[3] = rr > 1.0 && !inSide ? 1 - smooth(1.0, 1.02, rr) : 1;
  };
}

function disc(ctx: Ctx, p: Disc, hatch = false): void {
  L.contact(ctx, p.x + 2, p.y + p.ry * 0.75, p.rx * 1.05, p.ry * 0.6, 1);
  L.contact(ctx, p.x + 1, p.y + p.ry * 0.95, p.rx * 0.95, p.ry * 0.32, 1);
  pixels(ctx, { x: p.x - p.rx - 2, y: p.y - p.ry - 2, w: p.rx * 2 + 4, h: p.ry * 2 + 10 }, discPx(p, hatch), 2);
}

/** The small pizza's part in front of the hole, laid over the slice's foot, and the light spilling over its broken lip. */
const LIP_BOX = { x: SM.x - SM.rx - 6, y: HOLE.y - 48, w: SM.rx * 2 + 12, h: SM.ry + 60 };
/** The two broken pieces of the small pizza pushed up either side of the slice, like the halves of a shell: jagged,
 *  their cheese tops turned in to the slice and lit hot by it, their crust edges out; (base left, base right, tip). */
const SHARDS: [[number, number], [number, number], [number, number]][] = [
  [[SL.bx - 72, HOLE.y + 4], [SL.bx - 38, HOLE.y + 11], [SL.bx - 80, HOLE.y - 38]],
  [[SL.bx + 38, HOLE.y + 11], [SL.bx + 72, HOLE.y + 4], [SL.bx + 84, HOLE.y - 34]],
];
function lip(ctx: Ctx): void {
  pixels(ctx, LIP_BOX, discPx(SM, true, true), 2);
  for (const [i, [b0, b1, t]] of SHARDS.entries()) {
    const p = new Path2D();
    p.moveTo(b0[0], b0[1]);
    // the broken edge, jagged, up to the tip and down again
    const jag = (a: [number, number], b: [number, number], n: number, amp: number) => {
      for (let k = 1; k <= n; k++) {
        const u = k / n;
        const off = k < n ? (k % 2 ? amp : -amp * 0.4) : 0;
        p.lineTo(a[0] + (b[0] - a[0]) * u + off, a[1] + (b[1] - a[1]) * u - off * 0.5);
      }
    };
    jag(b0, t, 4, 3.4);
    jag(t, b1, 5, 3.8);
    p.closePath();
    const inner = i === 0 ? b1 : b0;
    const g = ctx.createLinearGradient(inner[0], inner[1], i === 0 ? b0[0] : b1[0], t[1]);
    g.addColorStop(0, '#fff0b8');
    g.addColorStop(0.45, '#f8c460');
    g.addColorStop(0.8, '#d0702a');
    g.addColorStop(1, '#7a3a14');
    ctx.fillStyle = g;
    ctx.fill(p);
    // a fleck of sauce and a pepperoni crumb on its top, its crust rim along the outer edge
    ctx.fillStyle = rgba('#b8300e', 0.8);
    ctx.beginPath();
    ctx.ellipse((b0[0] + b1[0] + t[0]) / 3, (b0[1] + b1[1] + t[1]) / 3 + 1, 5, 3.4, 0.4, 0, TAU);
    ctx.fill();
    const outer = i === 0 ? b0 : b1;
    ctx.strokeStyle = '#8a4a1a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(outer[0], outer[1]);
    ctx.lineTo(t[0] + (outer[0] - t[0]) * 0.1, t[1] + (outer[1] - t[1]) * 0.1);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.stroke(p);
    // the broken edge facing the slice glowing
    ctx.strokeStyle = rgba('#fff4d0', 0.9);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(t[0], t[1]);
    ctx.lineTo(inner[0], inner[1]);
    ctx.stroke();
  }
}

/** Bits of crust flaked off the crack like eggshell, lying on the straw round the small pizza. */
const FLAKES: [number, number, number, number][] = [
  [SM.x - 100, 262, 11, 0.4],
  [SM.x + 74, 280, 10, -0.6],
  [SM.x - 64, 286, 9, 1.2],
  [SM.x + 98, 246, 8, 2.1],
  [SM.x + 22, 290, 8, 2.8],
];
/** A flake's lit colour where it lies at rest (the slice's light on it), worked out once. */
const FLAKE_LIT = FLAKES.map(([x, y]) => `rgb(${lerp3(hex('#8a5a2a'), hex('#ffe0a0'), keyFall(x, y, 20)).map(Math.round).join(',')})`);
/** A flake's outline, a unit across (scaled to each flake). */
function unitFlake(): Path2D {
  const p = new Path2D();
  p.moveTo(-1, -0.3);
  p.lineTo(-0.2, -0.7);
  p.lineTo(0.4, -0.5);
  p.lineTo(1, 0.1);
  p.lineTo(0.3, 0.6);
  p.lineTo(-0.6, 0.5);
  p.closePath();
  return p;
}
/** Flake i at (x, y), turned rot: in the still shaded from its lit edge to dark; in the beat (given the outline made once
 *  at go-live, `live`) one flat lit fill, so a frame makes no gradient or path. */
function flakeAt(ctx: Ctx, i: number, x: number, y: number, rot: number, live: Path2D | null = null): void {
  const s = FLAKES[i][2];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  if (live) ctx.fillStyle = FLAKE_LIT[i];
  else {
    const g = ctx.createLinearGradient(-1, -1, 1, 1);
    g.addColorStop(0, FLAKE_LIT[i]);
    g.addColorStop(1, '#4a2410');
    ctx.fillStyle = g;
  }
  const p = live ?? unitFlake();
  ctx.fill(p);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9 / s;
  ctx.stroke(p);
  ctx.restore();
}

// ——— the new slice ———

/** The new slice rising out of the crack, tip up: the cheese molten and glowing white-gold, pepperoni, its crust a
 *  puffed band at its foot sunk in the crack, cheese strings back down to the pizza; brightest at its heart. */
function slice(ctx: Ctx): void {
  const { bx, by, tx, ty, hw } = SL;
  const dx = tx - bx;
  const dy = ty - by;
  const l = Math.hypot(dx, dy);
  const ux = dx / l;
  const uy = dy / l;
  const nx = -uy;
  const ny = ux;
  const lx = bx + nx * hw;
  const ly = by + ny * hw;
  const rx = bx - nx * hw;
  const ry = by - ny * hw;
  // the wedge: two gently bowed sides to the tip, the crust's arc at its foot
  const wedge = new Path2D();
  wedge.moveTo(lx, ly);
  wedge.quadraticCurveTo((lx + tx) / 2 + nx * 5, (ly + ty) / 2 + ny * 5, tx, ty);
  wedge.quadraticCurveTo((rx + tx) / 2 - nx * 5, (ry + ty) / 2 - ny * 5, rx, ry);
  wedge.quadraticCurveTo(bx - ux * 10, by - uy * 10, lx, ly);
  wedge.closePath();
  // a dark edge round it, so it stands off the hen's lit breast
  ctx.strokeStyle = rgba('#1a0804', 0.55);
  ctx.lineWidth = 8;
  ctx.stroke(wedge);
  const g = ctx.createLinearGradient(bx, by, tx, ty);
  g.addColorStop(0, '#ffc050');
  g.addColorStop(0.3, '#ffe49a');
  g.addColorStop(0.65, '#ffcc5a');
  g.addColorStop(1, '#f09a30');
  ctx.fillStyle = g;
  ctx.fill(wedge);
  ctx.save();
  ctx.clip(wedge);
  // the sauce showing along its cut sides, the cheese browned at its edges
  ctx.strokeStyle = rgba('#d0400e', 0.75);
  ctx.lineWidth = 11;
  ctx.stroke(wedge);
  ctx.strokeStyle = rgba('#a02008', 0.6);
  ctx.lineWidth = 4.5;
  ctx.stroke(wedge);
  // the cheese's bubbles and browned spots, a sheen down its middle
  for (let i = 0; i < 26; i++) {
    const t = 0.12 + hash(i, 5) * 0.8;
    const s = (hash(i, 6) - 0.5) * 1.4 * hw * (1 - t);
    const x = bx + dx * t + nx * s;
    const y = by + dy * t + ny * s;
    ctx.fillStyle = rgba(hash(i, 7) > 0.5 ? '#c8641e' : '#ffffff', hash(i, 7) > 0.5 ? 0.55 : 0.4);
    ctx.beginPath();
    ctx.ellipse(x, y, 3 + hash(i, 8) * 4, 2.2 + hash(i, 9) * 2.4, 0, 0, TAU);
    ctx.fill();
  }
  // two pepperoni slices
  for (const [t, s, r] of [
    [0.24, 0.4, 13],
    [0.5, -0.28, 11],
    [0.2, -0.5, 9.5],
  ] as const) {
    const x = bx + dx * t + nx * s * hw;
    const y = by + dy * t + ny * s * hw;
    const pg = ctx.createRadialGradient(x + r * 0.25, y - r * 0.25, 0.5, x, y, r);
    pg.addColorStop(0, '#ff7a4a');
    pg.addColorStop(0.7, '#d0301a');
    pg.addColorStop(1, '#7a1008');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#4a0804', 0.7);
    ctx.lineWidth = 1.3;
    ctx.stroke();
    // its cup: the lower rim catching the cheese's glow, a glint on the upper
    ctx.strokeStyle = rgba('#ffd0a0', 0.55);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.8, 0.3, Math.PI - 0.3);
    ctx.stroke();
  }
  // the crust: a puffed golden band at the foot
  const cg = ctx.createLinearGradient(bx - ux * 6, by - uy * 6, bx + ux * 22, by + uy * 22);
  cg.addColorStop(0, '#8a4a1a');
  cg.addColorStop(0.4, '#e8a050');
  cg.addColorStop(1, rgba('#f8c070', 0));
  ctx.fillStyle = cg;
  ctx.fillRect(bx - hw * 1.6, by - 44, hw * 3.2, 60); // (clipped to the wedge: only its foot shows the band)
  ctx.restore();
  ctx.strokeStyle = rgba('#3a1404', 0.95);
  ctx.lineWidth = 2.6;
  ctx.stroke(wedge);
  // a hot white edge on its lit side, the heart white-hot
  ctx.strokeStyle = rgba('#ffffff', 0.85);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(lx + ux * 6 - nx * 2, ly + uy * 6 - ny * 2);
  ctx.quadraticCurveTo((lx + tx) / 2 + nx * 1, (ly + ty) / 2 + ny * 1, tx - ux * 3, ty - uy * 3);
  ctx.stroke();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, bx + dx * 0.3, by + dy * 0.3, 26, '#fff4d0', 0.5);
  ctx.restore();
  // a drip of cheese down its edge and strings back to the pizza
  ctx.strokeStyle = '#ffe8a0';
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  for (const [s, len] of [
    [0.9, 15],
    [-0.8, 11],
  ] as const) {
    const x = bx + nx * hw * s + ux * 6;
    const y = by + ny * hw * s + uy * 6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + nx * 2 * s, y + len * 0.6, x + nx * 3 * s, y + len);
    ctx.stroke();
  }
}

/** The slice's box: room above its tip for the spring's overshoot (it scales up to about 1.08 about its foot). */
const SLICE_BOX = { x: 150, y: 60, w: 150, h: 210 };

// ——— the steam ———

/** The steam's wisps rising off the hatch: where each starts, how far it rises, how far it drifts sideways, how much it
 *  sways, how wide it starts; and the soft billow it opens into at its top (r 0: none). */
const WISPS: { x: number; y: number; len: number; drift: number; amp: number; w: number; br: number }[] = [
  { x: 190, y: 206, len: 128, drift: -20, amp: 9, w: 15, br: 26 },
  { x: 208, y: 104, len: 52, drift: 22, amp: 6, w: 12, br: 20 },
  { x: 176, y: 226, len: 110, drift: -46, amp: 7, w: 10, br: 0 },
];
const PUFF_BOX = { x: 100, y: 4, w: 180, h: 240 };

/** A wisp's centre line at t (0 at its foot … 1 at its top). */
const wispAt = (q: (typeof WISPS)[number], t: number): [number, number] => [
  q.x + q.drift * t * t + q.amp * Math.sin(t * 7 + q.x) * (0.3 + t),
  q.y - q.len * t,
];

/** The steam: see-through wisps curling up off the hatch and opening into soft billows by the hen's face, warm gold
 *  low down where the slice lights them, pale and cool as they rise and thin out; a crisp bright edge on the side
 *  towards the slice. */
function puff(ctx: Ctx): void {
  const [c, x] = makeCanvas(ctx.canvas.width, ctx.canvas.height);
  x.setTransform(ctx.getTransform());
  // the body, soft: each wisp a ribbon of overlapping round strokes, tapering and thinning as it rises
  softly(x, { x: PUFF_BOX.x, y: PUFF_BOX.y, w: PUFF_BOX.w, h: PUFF_BOX.h }, (g) => {
    g.lineCap = 'round';
    for (const q of WISPS) {
      for (let i = 0; i < 40; i++) {
        const t0 = i / 40;
        const t1 = (i + 1) / 40;
        const [x0, y0] = wispAt(q, t0);
        const [x1, y1] = wispAt(q, t1);
        const k = sat(keyFall(x0, y0, 10) * 1.6);
        g.strokeStyle = rgba(hexOf(lerp3(hex('#c8c4cc'), hex('#ffd890'), k)), 0.82 * (1 - t0 * 0.45));
        g.lineWidth = q.w * (1 + t0 * 0.35) * (1 + 0.25 * Math.sin(t0 * 11 + q.y));
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
      if (q.br) {
        const [bx, by] = wispAt(q, 1);
        for (const [dx, dy, rr] of [
          [0, 0, 1],
          [q.br * 0.7, 4, 0.75],
          [-q.br * 0.6, 5, 0.7],
        ] as const) {
          const rg = g.createRadialGradient(bx + dx, by + dy - q.br * 0.3, 1, bx + dx, by + dy, q.br * rr);
          rg.addColorStop(0, rgba('#fff0d8', 0.62));
          rg.addColorStop(0.7, rgba('#e0d0bc', 0.4));
          rg.addColorStop(1, rgba('#c8c4cc', 0));
          g.fillStyle = rg;
          g.beginPath();
          g.arc(bx + dx, by + dy, q.br * rr, 0, TAU);
          g.fill();
        }
      }
    }
  }, 0.3);
  // the crisp edge along each wisp's side towards the slice, and a curl inside the billows
  x.lineCap = 'round';
  for (const q of WISPS) {
    const side = q.x + q.drift < SL.bx ? 1 : -1;
    x.lineWidth = 1.3;
    for (let i = 2; i < 38; i++) {
      const t0 = i / 40;
      const t1 = (i + 1) / 40;
      const [x0, y0] = wispAt(q, t0);
      const [x1, y1] = wispAt(q, t1);
      const hw = (q.w * (1 + t0 * 0.35)) / 2;
      x.strokeStyle = rgba('#fff4d8', 0.7 * (1 - t0) * sat(keyFall(x0, y0, 10) * 2));
      x.beginPath();
      x.moveTo(x0 + side * hw, y0);
      x.lineTo(x1 + side * hw, y1);
      x.stroke();
    }
    if (q.br) {
      const [bx, by] = wispAt(q, 1);
      x.strokeStyle = rgba('#fff4e0', 0.3);
      x.lineWidth = 1.6;
      x.beginPath();
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const a = 0.5 + u * 5;
        const rr = q.br * 0.6 * (1 - 0.55 * u);
        if (i) x.lineTo(bx + Math.cos(a) * rr, by + Math.sin(a) * rr * 0.7);
        else x.moveTo(bx + Math.cos(a) * rr, by + Math.sin(a) * rr * 0.7);
      }
      x.stroke();
    }
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(c, 0, 0);
  ctx.restore();
  c.width = c.height = 0;
}

// ——— the picture ———

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, barnPx);
  // the moon's halo spilling a little in at the door
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, MOON.x, MOON.y, 38, '#e8c070', 0.24);
  ctx.restore();
  sheaf(ctx);
  L.surround(ctx, 0.85);
  // the slice's light on the back wall and the straw round it
  L.bloom(ctx, 0.5, 110);
  nest(ctx, false, 11);
  L.contact(ctx, 450, 256, 180, 20, 1);
  L.contact(ctx, 440, 252, 130, 10, 1);
  L.contact(ctx, 430, 250, 90, 6, 1);
  ctx.save();
  ctx.translate(HT.x, HT.y);
  ctx.scale(HT.s, HT.s);
  tail(ctx);
  pixels(ctx, HEN_BOX, henPx(false), 2);
  face(ctx);
  wingFan(ctx);
  // the folded wing laid again over the fan's root, so the fan grows out from under it
  pixels(ctx, { x: 310, y: 120, w: 70, h: 100 }, henPx(true), 2);
  ctx.restore();
  for (const p of CLUTCH) disc(ctx, p);
  disc(ctx, SM, true);
  nest(ctx, true, 12);
  for (const [i, [x, y, , r]] of FLAKES.entries()) flakeAt(ctx, i, x, y, r);
  L.pool(ctx, SM.x, SM.y + 8, 130, 34, 0.4);
  // the slice's halo, in the world (a glow baked into the slice's sprite would be clipped by its box)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, SL.bx + (SL.tx - SL.bx) * 0.42, SL.by + (SL.ty - SL.by) * 0.42, 110, '#ffb848', 0.5);
  ctx.restore();
}

export const HARVEST_CARD: CardSceneSpec = {
  id: 'harvest',
  frame: 'window',
  motion: 'idle',
  focus: { x: 230, y: 166, r: 112 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'slice', motion: 'sprite', box: SLICE_BOX, draw: (ctx) => slice(ctx) },
    { id: 'lip', box: LIP_BOX, draw: (ctx) => lip(ctx) },
    { id: 'puff', motion: 'sprite', box: PUFF_BOX, draw: (ctx) => puff(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2, cool: 0.3, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.4),
};

// ——— live: the night in the barn going on (the ambient) ———

/** The threads of steam always coming off the hatch: where each leaves the crack or the cheese, how far it rises, its
 *  drift, how much it curls, how many times it rises a loop, its phase. */
const THREADS: { x: number; y: number; rise: number; drift: number; curl: number; c: number; f0: number }[] = [
  { x: 160, y: 240, rise: 120, drift: -26, curl: 7, c: 2, f0: 0.1 },
  { x: 172, y: 236, rise: 150, drift: -12, curl: 9, c: 1, f0: 0.55 },
  { x: 196, y: 176, rise: 110, drift: -18, curl: 6, c: 2, f0: 0.8 },
  { x: 226, y: 150, rise: 96, drift: 10, curl: 6, c: 1, f0: 0.3 },
  { x: 270, y: 238, rise: 130, drift: 16, curl: 8, c: 2, f0: 0.45 },
  { x: 284, y: 242, rise: 110, drift: 30, curl: 7, c: 1, f0: 0.05 },
];

/** A thread of steam at its rise f (0 leaving … 1 gone): a short see-through ribbon from where it's got to back down its
 *  path, its path curling as it goes, swelling and thinning as it rises; warm gold low in the slice's light, cool and
 *  pale higher up, a crisp bright edge on the side towards the slice. */
function thread(ctx: Ctx, q: (typeof THREADS)[number], f: number, p: number, k0 = 1): void {
  const life = Math.sin(Math.PI * f) ** 1.2 * k0;
  if (life < 0.02) return;
  const top = q.rise * f;
  const len = Math.min(top, 18 + 30 * f);
  const at = (h: number): [number, number] => {
    const k = h / q.rise;
    return [q.x + q.drift * k * k + Math.sin(h * 0.085 - TAU * q.c * p + q.x) * q.curl * (0.3 + k), q.y - h];
  };
  const side = q.x < SL.bx ? 1 : -1;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const N = 7;
  for (let j = 0; j < N; j++) {
    const h0 = top - len + (len * j) / N;
    const h1 = top - len + (len * (j + 1)) / N;
    const [x0, y0] = at(h0);
    const [x1, y1] = at(h1);
    const k = h0 / q.rise;
    const warm = sat(keyFall(x0, y0, 10) * 1.5);
    // (soft body: thin at its two ends, widest in its middle)
    const mid = Math.sin((Math.PI * (j + 0.5)) / N);
    ctx.strokeStyle = rgba(hexOf(lerp3(hex('#c8c4d0'), hex('#ffd890'), warm)), 0.42 * life * mid * (1 - k * 0.5));
    ctx.lineWidth = (3 + 7 * k) * (0.6 + 0.4 * mid);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = rgba('#fff4dc', 0.7 * life * mid * (0.35 + 0.65 * warm));
    ctx.lineWidth = 1;
    const o = ((3 + 7 * k) * (0.6 + 0.4 * mid)) / 2 - 0.5;
    ctx.beginPath();
    ctx.moveTo(x0 + side * o, y0);
    ctx.lineTo(x1 + side * o, y1);
    ctx.stroke();
  }
  ctx.restore();
}

/** The ambient, a function of the loop's phase p (whole cycles a loop): threads of steam always rising off the hatch and
 *  curling up past the slice; the big puff drifting and swelling a little as it hangs; chaff and dust rising in the
 *  slice's warm air, lit as they pass through its light; the slice's light breathing. */
function harvestAmbient(k: CardLive): RareAmbient {
  const pf = k.sprite('puff');
  const threads = k.calm ? THREADS.filter((_, i) => i % 2 === 0) : THREADS;
  const chaff = ambientMotes({ box: { x: 112, y: 30, w: 230, h: 215 }, n: 26, cross: 2, size: [0.7, 1.5], col: '#ffe2a8', a: 0.85, lit: (x, y) => sat(keyFall(x, y, 30) * 1.7), calm: k.calm });
  return {
    update(p) {
      // (the beat sets its alpha, scale and lift; the drift and lean are the ambient's)
      pf.x = 3 * Math.sin(TAU * 2 * p);
      pf.rotation = 0.02 * Math.sin(TAU * p + 0.8);
      pf.scaleY += 0.025 * Math.sin(TAU * 2 * p + 1.2);
    },
    draw(ctx, p, u) {
      const br = 0.5 + 0.5 * Math.sin(TAU * 4 * p);
      glowFast(ctx, SL.bx - 6, SL.by - 60, 90, '#ffb848', 0.05 + 0.05 * br);
      // (the threads off the cheese go with the slice as it sinks into the crack, and come back as it springs up)
      const away = u < 0 ? 0 : u < CRACK ? smooth(0, SINK, u) : 1 - smooth(CRACK + 0.05, CRACK + 0.35, u);
      for (const q of threads) thread(ctx, q, (q.f0 + q.c * p) % 1, p, q.y < 200 ? 1 - away : 1);
      chaff.draw?.(ctx, p, -1);
    },
  };
}

/** The beat (0…1): the slice sinks back into the crack (SINK), the crack flashes and flakes fly (CRACK), the slice
 *  springs up out of it and the steam puffs up (the still). */
const SINK = 0.25;
const CRACK = 0.3;

registerCardScene(
  HARVEST_CARD,
  rareLive({
    loop: 5,
    at: 1,
    dur: 2.2,
    sprites: { slice: 1, puff: 1 },
    setup(k) {
      const sl = k.sprite('slice');
      const pf = k.sprite('puff');
      sl.pivot = [SL.bx, SL.by + 4];
      pf.pivot = [SL.bx - 24, 232];
      const flake = unitFlake();
      return {
        beat(u) {
          // down into the crack, then up with a spring and a wobble: at the crack it pops straight back to full height
          // (the burst out of the shell, on the flash), then overshoots and settles
          const down = u < CRACK ? smooth(0, SINK, u) : 0;
          const up = u >= CRACK ? spring((u - CRACK) / (1 - CRACK), 3, 0.08) : 0;
          sl.scaleY = 1 - 0.34 * down + 0.12 * up;
          sl.scaleX = 1 + 0.06 * down - 0.04 * up;
          sl.rotation = 0.06 * up;
          // the steam: gone as it sinks, a fresh puff rising after the crack
          const q = u < CRACK ? 1 - smooth(0, 0.18, u) : smooth(CRACK + 0.05, 0.85, u);
          pf.alpha = q;
          pf.scaleX = pf.scaleY = 0.55 + 0.45 * q;
          pf.y = 18 * (1 - q);
        },
        draw(ctx, u) {
          const q = u - CRACK;
          if (q < 0) return;
          const f = flash(q, 0.22);
          if (f > 0) {
            glowFast(ctx, SM.x, SM.y, 90, '#ffb848', 0.7 * f);
            glowFast(ctx, SM.x, SM.y, 28, '#fff4d0', 0.7 * f);
          }
          // flakes of crust flung off the crack like shell, landing where the still's flakes lie (so they fade into them)
          const cq = q / 0.45;
          if (cq < 1) {
            const h = bump(cq, 0.4);
            const a0 = ctx.globalAlpha;
            ctx.globalAlpha = a0 * (1 - smooth(0.7, 1, cq));
            for (const [i, [fx, fy, , r]] of FLAKES.entries()) {
              flakeAt(ctx, i, SM.x + (fx - SM.x) * cq, SM.y + (fy - SM.y) * cq - 30 * h * (1 + i * 0.2), r + cq * 5, flake);
            }
            ctx.globalAlpha = a0;
          }
        },
      };
    },
    ambient: harvestAmbient,
  }),
);
