// Stink Bomb's card (Rare: a still and one idle beat; ST8, the stink lines, re-pitched in Rare batch 39 after nine passes
// of a cloud heap over batches 26, 27 and 37 read as balloons or a cauliflower). Every few seconds the card blasts the
// feet in front with damage and slows them, so: close on a big washed-rind wheel on its plank in a cheese cave at night,
// a wedge split out of it; out of its cut face rise four big cartoon stink lines, the comic sign for a smell drawn as
// crisp solid tubes of sickly yellow-green. Flies that flew into them are out cold: one tumbling out of the air, two on
// their backs on the plank, legs up, crosses for eyes; in the doorway a canary in a brass cage has fainted on its back.
// No foot (no foot, shadow, print or silhouette).
//
// Lit with the kit's lighting pass (keyLight): the one light is the cut paste glowing green in the split, on the lines'
// lit sides, the rind, the plank, the flies and the cage's brass; the doorway a small cool, dim blue (a misty night
// hillside), only a rim on the arch and the cage; the cave a warm dark of rough stone and old wheels on racks. The wheel
// is painted pixel by pixel (a squat cylinder: its top and side, a sticky orange rind with a cloth's print and bloom, the
// split's faces in a pale holed paste); each stink line is a tube in strips across it (shade side, middle, lit side, a
// hot streak, a core shadow) under an olive ink outline, a faint haze round it.
//
// Far to near: the cave and the doorway, the racks, the wheel, the downed flies (still); the stink lines (a sprite that
// heaves and sways), the cage with its canary (a sprite that swings from its hook), the falling fly (a sprite that
// drops through the lines to the plank). Live: the paste's flare (top).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Box, glowAt, glowFast } from '../../art/scene/kit';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, type RareAmbient, ambientMotes, bump, flash, rareLive, spring } from '../../art/scene/rare';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

/** The paste glowing in the split (the one light), where the stink rises out of it. */
const GLOW: [number, number] = [244, 198];
const L = keyLight({ x: GLOW[0], y: GLOW[1], col: '#9ef03a', reach: 220, dark: '#0a0804', fill: '#24343e', hot: '#f2ffc0', rimCol: '#d2ff8a' });
/** The glow's colour (0…1) and its height in front of the picture, for the shaders. */
const GC: [number, number, number] = [0.62, 1, 0.24];
const GZ = 60;
/** The doorway's cool (0…1). */
const DC: [number, number, number] = [0.36, 0.42, 0.5];

/** The wheel: its top's centre and radii, the side's height. */
const WH = { x: 234, y: 182, rx: 112, ry: 30, side: 50 };
/** The wedge split out of the wheel's front (angles round its top's ellipse; π/2 is straight at us). */
const NOTCH: [number, number] = [0.98, 2.0];
const inNotch = (a: number): boolean => a > NOTCH[0] && a < NOTCH[1];
/** The doorway: an arch in the back wall, its sides, top of its straight sides, sill. */
const DOOR = { x0: 350, x1: 444, spring: 110, sill: 262 };
/** The cage's hook (its pivot) and its body. */
const HOOK: [number, number] = [397, 70];
const CAGE = { x: 397, top: 122, bot: 248, r: 42 };
/** The rack's front plank under the wheel. */
const PLANK = { y0: 228, y1: 244, x0: 84, x1: 384 };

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

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…255, alpha 0…1); the result is laid over what's painted. */
function pixels(ctx: Ctx, box: Box, px: (x: number, y: number, out: Float32Array) => void): void {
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
      d[q + 3] = out[3] * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

// ——— light ———

/** The green glow on a point with normal n: [diffuse, highlight]; falls off from the glowing paste. */
function glowLight(x: number, y: number, nx: number, ny: number, nz: number, shine = 30): [number, number] {
  const lx = GLOW[0] - x;
  const ly = GLOW[1] - y;
  const ll = Math.hypot(lx, ly, GZ);
  const att = 1 / (1 + (ll / 130) ** 2);
  const l0 = lx / ll;
  const l1 = ly / ll;
  const l2 = GZ / ll;
  const dif = Math.max(0, nx * l0 + ny * l1 + nz * l2) * att;
  const hl = Math.hypot(l0, l1, l2 + 1);
  const spec = Math.max(0, (nx * l0 + ny * l1 + nz * (l2 + 1)) / hl) ** shine * att;
  return [dif, spec];
}

/** The doorway's cool light on a point with normal n (from the right and behind, so mostly a rim). */
function doorLight(x: number, nx: number, nz: number): number {
  const near = smooth(220, DOOR.x0, x) * (1 - smooth(DOOR.x1 + 20, DOOR.x1 + 80, x));
  return Math.max(0, nx * 0.9 + nz * 0.1) * near;
}

// ——— the cave ———

/** Is (x, y) in the doorway's opening? (its arch a half circle over straight sides) */
function inDoor(x: number, y: number): number {
  const cx = (DOOR.x0 + DOOR.x1) / 2;
  const r = (DOOR.x1 - DOOR.x0) / 2;
  if (y > DOOR.sill) return 0;
  if (y >= DOOR.spring) return sat(Math.min(x - DOOR.x0, DOOR.x1 - x) + 0.5);
  return sat(r - Math.hypot(x - cx, y - DOOR.spring) + 0.5);
}

/** The cave pixel by pixel: rough stone vault, warm and near black, lit green near the paste and cool round the
 *  doorway; the doorway itself a misty blue night with a dim hillside and a few trees. */
function cavePx(x: number, y: number, o: Float32Array): void {
  const door = inDoor(x, y);
  // stone: lumpy blocks, a damp sheen, mould
  const n = fbm(x * 0.03, y * 0.03, 5);
  const blk = fbm(x * 0.012 + 4, y * 0.02, 3);
  const h = n * 0.7 + blk * 0.5;
  const hx = fbm((x + 1.5) * 0.03, y * 0.03, 5) * 0.7 - n * 0.7;
  const hy = fbm(x * 0.03, (y + 1.5) * 0.03, 5) * 0.7 - n * 0.7;
  const nx = -hx * 6;
  const ny = -hy * 6;
  const nl = Math.hypot(nx, ny, 1);
  const [dif] = glowLight(x, y, nx / nl, ny / nl, 1 / nl);
  const cool = doorLight(x, nx / nl, 1 / nl) * 0.25 + smooth(70, 0, Math.min(Math.abs(x - DOOR.x0), Math.abs(x - DOOR.x1))) * (y > 60 && y < DOOR.sill ? 0.06 : 0);
  // crevices: the stone's cracks and joints, dark
  const crev = smooth(0.06, 0.0, Math.abs(fbm(x * 0.018 + 9, y * 0.024, 4) - 0.5)) * 0.35;
  const base = (0.045 + 0.12 * h * h) * (1 - crev);
  let r = base * 1.35 + dif * 0.3 * GC[0] + cool * DC[0];
  let g = base * 0.9 + dif * 0.3 * GC[1] + cool * DC[1];
  let b = base * 0.55 + dif * 0.3 * GC[2] + cool * DC[2];
  // a thin arch of dressed stones round the doorway, its inner edge catching the night
  const cx = (DOOR.x0 + DOOR.x1) / 2;
  const R = (DOOR.x1 - DOOR.x0) / 2;
  const dArch = y < DOOR.spring ? Math.hypot(x - cx, y - DOOR.spring) - R : Math.min(Math.abs(x - DOOR.x0), Math.abs(x - DOOR.x1));
  if (door < 1 && dArch < 12 && y < DOOR.sill + 4) {
    const joint = y < DOOR.spring ? Math.abs(Math.sin(Math.atan2(y - DOOR.spring, x - cx) * 5)) : Math.abs(Math.sin(y * 0.16));
    const jk = smooth(0.08, 0.2, joint);
    const edge = smooth(4, 0, dArch);
    r = r * 1.4 * jk + edge * 0.42 * DC[0];
    g = g * 1.4 * jk + edge * 0.42 * DC[1];
    b = b * 1.4 * jk + edge * 0.45 * DC[2];
  }
  if (door > 0) {
    // the night outside: a blue mist, a hill's dark line, two trees, a pale glow low in the sky
    const sky = smooth(DOOR.sill, 40, y);
    const moonGlow = Math.exp(-Math.hypot(x - (DOOR.x0 + DOOR.x1) / 2 - 18, y - 84) / 34);
    let or = 0.13 + 0.08 * sky + 0.16 * moonGlow;
    let og = 0.16 + 0.09 * sky + 0.18 * moonGlow;
    let ob = 0.22 + 0.11 * sky + 0.22 * moonGlow;
    const hill = 196 + 10 * Math.sin(x * 0.05) + 4 * Math.sin(x * 0.13);
    if (y > hill) {
      or = 0.055;
      og = 0.065;
      ob = 0.085;
    }
    for (const [tx, ty, tr] of [[358, 184, 10], [418, 178, 13]]) {
      const td = Math.hypot((x - tx) * 1.3, y - ty) - tr * (0.85 + 0.25 * fbm(x * 0.3, y * 0.3, 2));
      if (td < 0 || (Math.abs(x - tx) < 1.5 && y > ty && y < hill + 2)) {
        or = 0.045;
        og = 0.055;
        ob = 0.075;
      }
    }
    // mist drifting low
    const mist = smooth(150, 240, y) * (0.5 + 0.5 * fbm(x * 0.04, y * 0.08, 3)) * 0.15;
    or += mist * 0.95;
    og += mist;
    ob += mist * 1.08;
    r = r * (1 - door) + or * door;
    g = g * (1 - door) + og * door;
    b = b * (1 - door) + ob * door;
  }
  // the vault falls to near black overhead and at the edges
  const vault = smooth(110, 0, y) * 0.5;
  r *= 1 - vault;
  g *= 1 - vault;
  b *= 1 - vault;
  o[0] = Math.min(255, r * 255);
  o[1] = Math.min(255, g * 255);
  o[2] = Math.min(255, b * 255);
  o[3] = 1;
}

/** An old wheel on the racks (far, dim): a squat cylinder in a rind, its top's ellipse, the glow's rim on it. */
function oldWheel(ctx: Ctx, x: number, y: number, rx: number, h: number, col: string): void {
  const ry = rx * 0.26;
  const g = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
  g.addColorStop(0, '#120a04');
  g.addColorStop(0.6, col);
  g.addColorStop(1, '#2a1a08');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y + h, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(x - rx, y);
  ctx.ellipse(x, y, rx, ry, 0, Math.PI, TAU);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#000000', 0.4);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // the paste's glow on its edge towards it
  ctx.strokeStyle = rgba('#b8f060', 0.45);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  const side = x < GLOW[0] ? 0 : Math.PI;
  ctx.ellipse(x, y, rx, ry, 0, side - 0.9, side + 0.3);
  ctx.stroke();
  // a bulge line round its middle
  ctx.strokeStyle = rgba('#000000', 0.25);
  ctx.beginPath();
  ctx.ellipse(x, y + h * 0.5, rx, ry, 0, 0.1, Math.PI - 0.1);
  ctx.stroke();
}

/** The racks: rough planks on posts at the left (three tiers of old wheels) and a short one at the right of the
 *  doorway, all far in the dark. */
function racks(ctx: Ctx): void {
  const plank = (x0: number, x1: number, y: number) => {
    const g = ctx.createLinearGradient(0, y, 0, y + 8);
    g.addColorStop(0, '#4a3018');
    g.addColorStop(1, '#1a0e06');
    ctx.fillStyle = g;
    ctx.fillRect(x0, y, x1 - x0, 8);
    ctx.fillStyle = rgba('#000000', 0.5);
    ctx.fillRect(x0, y + 8, x1 - x0, 3);
  };
  // the left rack
  ctx.fillStyle = '#1a1008';
  ctx.fillRect(14, 0, 7, H);
  ctx.fillRect(150, 30, 7, H);
  const cols = ['#a8682a', '#8a5420', '#c0843a', '#94602a'];
  for (let t = 0; t < 3; t++) {
    const y = 66 + t * 66;
    for (let i = 0; i < 3; i++) {
      const x = 36 + i * 44 + (t % 2) * 10;
      if (t === 2 && i > 0) continue;
      oldWheel(ctx, x, y - 22, 20, 18, cols[(t + i) % cols.length]);
    }
    plank(0, 170, y);
  }
  // the right rack beyond the doorway
  ctx.fillStyle = '#140c06';
  ctx.fillRect(540, 0, 7, H);
  for (let t = 0; t < 2; t++) {
    const y = 96 + t * 80;
    oldWheel(ctx, 506, y - 22, 22, 19, ['#c88a3c', '#b07a34'][t]);
    // the doorway's cool light along their near edge
    ctx.strokeStyle = rgba('#a8c0d8', 0.35);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(485, y - 22);
    ctx.lineTo(485, y - 4);
    ctx.stroke();
    plank(476, 560, y);
    ctx.fillStyle = rgba('#a8c0d8', 0.22);
    ctx.fillRect(476, y, 84, 1.4);
  }
}

/** The rack's front plank under the wheel and its posts down out of the picture. */
function frontRack(ctx: Ctx): void {
  const { y0, y1, x0, x1 } = PLANK;
  // posts
  for (const px of [x0 + 14, x1 - 20]) {
    const g = ctx.createLinearGradient(px, 0, px + 12, 0);
    g.addColorStop(0, '#2a1a0a');
    g.addColorStop(0.4, '#4a3018');
    g.addColorStop(1, '#120a04');
    ctx.fillStyle = g;
    ctx.fillRect(px, y1, 12, H - y1);
  }
  pixels(ctx, { x: x0, y: y0 - 10, w: x1 - x0, h: y1 - y0 + 12 }, (x, y, o) => {
    // the plank's top (y0-10 … y0, seen from a little above) and its front face (y0 … y1)
    const top = y < y0;
    if (x < x0 + 0.5 || x > x1 - 0.5) return;
    const grain = 0.75 + 0.25 * fbm(x * 0.05, y * 0.9 + (top ? 3 : 0), 3) + 0.1 * Math.sin(x * 0.3 + fbm(x * 0.02, y * 0.3, 2) * 8);
    const nz = top ? 0.5 : 1;
    const ny = top ? -0.86 : 0;
    const [dif] = glowLight(x, y, 0, ny, nz);
    const cool = doorLight(x, 0.2, nz) * 0.2;
    let r = 0.3 * grain * (0.16 + dif * 2.4 * GC[0]) + cool * DC[0];
    let g = 0.2 * grain * (0.16 + dif * 2.4 * GC[1]) + cool * DC[1];
    let b = 0.1 * grain * (0.16 + dif * 2.4 * GC[2]) + cool * DC[2];
    // the front edge catches the glow, the underside falls dark
    const edge = top ? 0 : smooth(y0 + 2, y0, y) * 0.5;
    r += edge * dif * GC[0];
    g += edge * dif * GC[1];
    b += edge * dif * GC[2];
    const under = top ? 0 : smooth(y1 - 5, y1, y) * 0.6;
    r *= 1 - under;
    g *= 1 - under;
    b *= 1 - under;
    o[0] = Math.min(255, r * 255);
    o[1] = Math.min(255, g * 255);
    o[2] = Math.min(255, b * 255);
    o[3] = 1;
  });
}

// ——— the wheel ———

/** The split across the wheel's top, as a jagged line from left to right (its x and y on the top's ellipse), and how
 *  wide it gapes along it (the lips lifted apart in the middle). */
const SPLIT: [number, number][] = [
  [170, 170],
  [196, 176],
  [216, 166],
  [234, 174],
  [256, 164],
  [278, 170],
  [300, 160],
];
function splitAt(x: number): { y: number; w: number } {
  for (let i = 0; i < SPLIT.length - 1; i++) {
    const [ax, ay] = SPLIT[i];
    const [bx, by] = SPLIT[i + 1];
    if (x >= ax && x <= bx) {
      const t = (x - ax) / (bx - ax);
      const w = 6 * Math.sin(((x - SPLIT[0][0]) / (SPLIT[SPLIT.length - 1][0] - SPLIT[0][0])) * Math.PI);
      return { y: ay + (by - ay) * t, w };
    }
  }
  return { y: 0, w: -1 };
}

/** The wheel pixel by pixel: a squat cylinder (its top an ellipse, its side a band) in a sticky orange washed rind
 *  with a cloth's print and a dusting of bloom; split across its top (the lips lifted, the pale paste with its holes
 *  inside glowing green from the paste); lit by the glow above, the doorway's cool on its right edge. */
function wheelPx(x: number, y: number, o: Float32Array): void {
  const { x: cx, y: cy, rx, ry, side } = WH;
  const u = (x - cx) / rx;
  if (Math.abs(u) > 1.01) return;
  const yt = cy - ry * Math.sqrt(Math.max(0, 1 - u * u));
  const yb = cy + side + ry * Math.sqrt(Math.max(0, 1 - u * u));
  if (y < yt - 1 || y > yb + 1) return;
  const ytFront = cy + ry * Math.sqrt(Math.max(0, 1 - u * u));
  // the wedge split out of its front: neither its top nor its side is there
  if (y < ytFront ? inNotch(Math.atan2((y - cy) / ry, u)) : inNotch(Math.atan2(Math.sqrt(Math.max(0, 1 - u * u)), u))) return;
  let nx: number;
  let ny: number;
  let nz: number;
  let onTop = false;
  if (y < ytFront) {
    // the top: domed a little, so its edge rounds over
    const v = (y - cy) / ry;
    const rr = Math.min(1, Math.hypot(u, v));
    const dome = smooth(0.75, 1, rr);
    nx = u * dome * 0.8;
    ny = -0.85 * (1 - dome) + v * dome * 0.5;
    nz = 0.5 + 0.3 * (1 - dome);
    onTop = true;
  } else {
    // the side: a cylinder, a little bulged
    // the side: a cylinder bulging like a barrel, its top edge rounding over into the top
    const sv = (y - ytFront) / side;
    nx = u;
    ny = (sv - 0.5) * 1.1 - 0.9 * smooth(0.18, 0, sv);
    nz = Math.sqrt(Math.max(0, 1 - u * u));
  }
  // blisters in the rind: small domes on a jittered grid, each tipping the normal (a lit top, a shaded foot)
  let blister = 0;
  {
    const cell = 9;
    const gi = Math.floor(x / cell);
    const gj = Math.floor(y / (onTop ? cell * 0.45 : cell));
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        const ci = gi + di;
        const cj = gj + dj;
        if (hash(ci * 3 + 11, cj) > (onTop ? 0.2 : 0.5)) continue;
        const bx = (ci + 0.2 + 0.6 * hash(ci, cj + 9)) * cell;
        const by = (cj + 0.2 + 0.6 * hash(ci + 9, cj)) * (onTop ? cell * 0.45 : cell);
        const br = 1.6 + 2.2 * hash(ci + 5, cj + 2);
        const bdx = (x - bx) / br;
        const bdy = ((y - by) / br) * (onTop ? 2.2 : 1);
        const bd = Math.hypot(bdx, bdy);
        if (bd < 1) {
          const k = Math.sqrt(1 - bd * bd);
          nx += bdx * 0.55;
          ny += bdy * 0.55;
          blister = Math.max(blister, k);
        }
      }
    }
  }
  const nl = Math.hypot(nx, ny, nz);
  nx /= nl;
  ny /= nl;
  nz /= nl;
  const [dif, spec] = glowLight(x, y, nx, ny, nz, 24);
  const cool = doorLight(x, nx, nz);
  // the rind: orange, sticky, darker in its creases; a cloth's print on the side; a white bloom in patches
  const n = fbm(x * 0.08, y * 0.08, 4);
  const print = onTop ? 0.04 * Math.sin(Math.hypot((x - cx) / rx, (y - cy) / ry) * 40) : 0.03 * Math.sin(y * 1.3 + fbm(x * 0.05, y * 0.1, 2) * 7);
  const bloom = smooth(0.62, 0.74, fbm(x * 0.05 + 7, y * 0.07, 4)) * (onTop ? 0.15 : 0.35);
  let ar = (0.78 - 0.25 * n - print) * (1 - bloom) + 0.82 * bloom;
  let ag = (0.42 - 0.16 * n - print * 0.6) * (1 - bloom) + 0.86 * bloom;
  let ab = (0.14 - 0.06 * n) * (1 - bloom) + 0.7 * bloom;
  // the split: a crack running back across the top from the wedge's gap, the paste showing in it, its lips raised
  let paste = 0;
  let lip = 0;
  if (onTop) {
    const s = splitAt(x);
    if (s.w > 0) {
      const d = Math.abs(y - s.y) - s.w * 0.5 - 1.5 * (fbm(x * 0.4, 2, 2) - 0.5);
      paste = smooth(0.5, -0.5, d);
      lip = smooth(3.5, 0.5, d) * (1 - paste);
    }
  }
  if (paste > 0) {
    // the paste: pale, holed, soft; lit green from the paste itself
    const hole = smooth(0.6, 0.7, fbm(x * 0.35, y * 0.6 + 5, 2)) * 0.6;
    ar = ar * (1 - paste) + (0.95 - hole * 0.6) * paste;
    ag = ag * (1 - paste) + (0.9 - hole * 0.5) * paste;
    ab = ab * (1 - paste) + (0.62 - hole * 0.4) * paste;
  }
  // a wax rim: a deep red-brown coat of wax round the top's edge and over the side's shoulder, glossy
  const rr0 = onTop ? Math.hypot(u, (y - cy) / ry) : 1;
  const wax = onTop ? smooth(0.74, 0.84, rr0) : smooth(0.26, 0.16, (y - ytFront) / side);
  ar = ar * (1 - wax) + 0.55 * wax;
  ag = ag * (1 - wax) + 0.16 * wax;
  ab = ab * (1 - wax) + 0.06 * wax;
  // the blisters a touch paler (dried) at their tops
  ar += blister * 0.1;
  ag += blister * 0.03;
  // the waxy sheen: a broad soft highlight where it faces the glow, and the sharp one
  const [, sheen] = glowLight(x, y, nx, ny, nz, 5);
  const [, waxSpec] = glowLight(x, y, nx, ny, nz, 40);
  // the top faces the glow squarely: less of its green there, so the rind stays orange
  const dk = onTop ? 0.62 : 1;
  let r = ar * (0.12 + dif * 2.1 * dk * 1.15 + 0.3 * nz) + spec * 0.7 * GC[0] + sheen * 0.22 * GC[0] + cool * 0.25 * DC[0] + waxSpec * wax * 2.4 * 0.9;
  let g = ag * (0.09 + dif * 2.1 * dk * GC[1] + 0.22 * nz) + spec * 0.7 * GC[1] + sheen * 0.26 * GC[1] + cool * 0.25 * DC[1] + waxSpec * wax * 2.4;
  let b = ab * (0.07 + dif * 2.1 * dk * GC[2] + 0.12 * nz) + spec * 0.7 * GC[2] + sheen * 0.1 + cool * 0.25 * DC[2] + waxSpec * wax * 2.4 * 0.5;
  if (paste > 0) {
    // the glow inside the split itself
    r += paste * 0.3 * GC[0];
    g += paste * 0.45 * GC[1];
    b += paste * 0.12;
  }
  // the lips: the rind's broken edge, lifted, catching the glow on top and dark underneath
  r += lip * 0.2 * GC[0];
  g += lip * 0.3 * GC[1];
  b += lip * 0.05;
  // the ink round it and the seam where the top meets the side
  const edgeX = 1 - Math.abs(u);
  const ink = smooth(0.02, 0, edgeX) + smooth(1.6, 0, Math.min(Math.abs(y - yt), Math.abs(y - yb))) * 0.8 + (onTop ? 0 : smooth(1.4, 0, y - ytFront) * 0.15);
  const k = 1 - Math.min(1, ink) * 0.85;
  // the side's lower part turning under, away from the glow
  const under = onTop ? 0 : smooth(cy + side * 0.4, yb, y) * 0.45;
  o[0] = Math.min(255, r * k * (1 - under) * 255);
  o[1] = Math.min(255, g * k * (1 - under) * 255);
  o[2] = Math.min(255, b * k * (1 - under) * 255);
  o[3] = sat(y - yt + 0.5) * sat(yb + 0.5 - y) * sat((1 - Math.abs(u)) * rx + 0.5);
}

/** The wedge's gap pixel by pixel: its two cut faces down into the wheel, the pale paste with its holes (each a
 *  shaded crater), lit green from above where the stink rises out of the gap, the thin orange rind at their outer edge. */
function facePx(x: number, y: number, o: Float32Array): void {
  const { x: cx, y: cy, rx, ry, side } = WH;
  // the near face first: the left face (NOTCH[1]) is nearer us than the right where they overlap at the centre
  for (const [a, lit, seed] of [[NOTCH[1], 1, 3], [NOTCH[0], 0.78, 4]] as const) {
    const px = cx + rx * Math.cos(a);
    const py = cy + ry * Math.sin(a);
    const t = (x - cx) / (px - cx);
    if (t < 0 || t > 1) continue;
    const v = (y - (cy + t * (py - cy))) / side;
    if (v < 0 || v > 1) continue;
    // the paste: pale cream at the top of the cut, deepening to butter down into the gap, a faint mottle
    const mot = 0.94 + 0.1 * fbm(x * 0.08 + seed, y * 0.08, 3);
    const pr = (1.0 - 0.08 * v) * mot;
    const pg = (0.92 - 0.2 * v) * mot;
    const pb = (0.64 - 0.3 * v) * mot;
    // holes: a jittered grid in the face's own units
    const fu = t * Math.abs(px - cx);
    const fv = v * side;
    let crater = 0;
    let lip = 0;
    let shadeLip = 0;
    let inner = 0;
    const cell = 13;
    const gi = Math.floor(fu / cell);
    const gj = Math.floor(fv / cell);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        const ci = gi + di;
        const cj = gj + dj;
        if (hash(ci * 7 + seed, cj) > 0.62) continue;
        const hx = (ci + 0.2 + 0.6 * hash(ci, cj + seed)) * cell;
        const hy = (cj + 0.2 + 0.6 * hash(ci + seed, cj)) * cell;
        const hr = 2 + 3.5 * hash(ci + 3, cj + seed * 5);
        const dd = Math.hypot(fu - hx, (fv - hy) * 0.9) / hr;
        const sv = (fv - hy) / hr;
        if (dd < 1) {
          // inside: its upper wall in the shade the upper lip throws, its lower wall turned up to the light above
          crater = 1;
          inner = smooth(-0.1, 0.85, sv);
        } else if (dd < 1.35) {
          const ring = 1 - (dd - 1) / 0.35;
          // the lower lip catches the light, the upper lip is turned away
          lip = Math.max(lip, ring * smooth(0.1, 0.8, sv));
          shadeLip = Math.max(shadeLip, ring * smooth(0.1, -0.7, sv));
        }
      }
    }
    const depth = 0.55 + 0.45 * (1 - v);
    let r = pr * lit * depth;
    let g = pg * lit * depth;
    let b = pb * lit * depth;
    if (crater > 0) {
      r = lit * (0.26 + 0.6 * inner);
      g = lit * (0.17 + 0.52 * inner);
      b = lit * (0.05 + 0.22 * inner);
    } else {
      r = r * (1 - shadeLip * 0.42) + lip * 0.16;
      g = g * (1 - shadeLip * 0.45) + lip * 0.15;
      b = b * (1 - shadeLip * 0.5) + lip * 0.1;
    }
    // the glow's green over the cut face, strongest at its top where the stink rises
    const gr = smooth(0.7, 0, v) * 0.6;
    r = r * (1 - gr * 0.3) + gr * 0.42;
    g = g * (1 - gr * 0.1) + gr * 0.62;
    b = b * (1 - gr * 0.5) + gr * 0.12;
    // the rind's thin skin at the outer edge, the cut's ink
    const rind = smooth(0.95, 0.985, t);
    r = r * (1 - rind) + 0.62 * rind;
    g = g * (1 - rind) + 0.26 * rind;
    b = b * (1 - rind) + 0.06 * rind;
    const ink = smooth(0.6, 0, Math.min(Math.abs(fv), Math.abs(side - fv), Math.abs(fu - Math.abs(px - cx)))) * 0.8;
    o[0] = Math.min(255, r * (1 - ink) * 255);
    o[1] = Math.min(255, g * (1 - ink) * 255);
    o[2] = Math.min(255, b * (1 - ink) * 255);
    o[3] = 1;
    return;
  }
}

function notch(ctx: Ctx): void {
  const { x: cx, y: cy, rx, side } = WH;
  pixels(ctx, { x: cx + rx * Math.cos(NOTCH[1]) - 2, y: cy - 2, w: rx * (Math.cos(NOTCH[0]) - Math.cos(NOTCH[1])) + 4, h: side + WH.ry + 4 }, facePx);
  // the line where the faces meet
  ctx.strokeStyle = rgba('#3a2a08', 0.6);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx, cy + side);
  ctx.stroke();
}

const WHEEL_BOX: Box = { x: WH.x - WH.rx - 2, y: WH.y - WH.ry - 2, w: WH.rx * 2 + 4, h: WH.ry * 2 + WH.side + 4 };

// ——— the stink ———

/** A stink line: a wavy tube rising off the cut paste. Its foot in the paste, how far up and over it goes, its wave
 *  (amplitude, waves along it, phase), its thickness at the foot. */
interface Stink {
  x: number;
  y: number;
  dx: number;
  len: number;
  amp: number;
  waves: number;
  ph: number;
  w: number;
}
/** Four big lines, back to front, fanning up out of the split; they cross once each (the overlap). */
const STINKS: Stink[] = [
  { x: 216, y: 196, dx: -76, len: 118, amp: 10, waves: 1.9, ph: 0.4, w: 11 },
  { x: 272, y: 198, dx: 70, len: 146, amp: 13, waves: 2.6, ph: 2.4, w: 12 },
  { x: 234, y: 204, dx: -10, len: 172, amp: 16, waves: 2.2, ph: 3.6, w: 15 },
  { x: 254, y: 206, dx: 36, len: 132, amp: 12, waves: 3.0, ph: 0.9, w: 12 },
];
/** A point along a stink line (t 0 at the paste … 1 at its tip) and its half thickness there (swelling up out of the
 *  paste, tapering to a curled point). */
function stinkAt(k: Stink, t: number): { x: number; y: number; h: number } {
  const e = t * t * (3 - 2 * t);
  const x = k.x + k.dx * e + k.amp * Math.sin(t * k.waves * TAU + k.ph) * smooth(0, 0.25, t);
  const y = k.y - k.len * t;
  const h = (k.w / 2) * smooth(0, 0.12, t) ** 0.6 * (1 - 0.72 * t) * (1 + 0.16 * Math.sin(t * 9 + k.ph)) + 0.6;
  return { x, y, h };
}
/** The line's two edges (samples), the near-the-paste side's normal pointing towards the glow. */
function stinkEdges(k: Stink): { a: [number, number][]; b: [number, number][]; mid: [number, number][]; nrm: [number, number][]; hs: number[] } {
  const N = 48;
  const pts = Array.from({ length: N + 1 }, (_, i) => stinkAt(k, i / N));
  const a: [number, number][] = [];
  const b: [number, number][] = [];
  const mid: [number, number][] = [];
  const nrm: [number, number][] = [];
  const hs: number[] = [];
  // (the tangent runs up the line, so (-ty, tx) is its right; the lines leaning left are lit on their right)
  const sd = k.dx < 0 ? 1 : -1;
  for (let i = 0; i <= N; i++) {
    const p = pts[i];
    const q = pts[Math.min(N, i + 1)];
    const o = pts[Math.max(0, i - 1)];
    let tx = q.x - o.x;
    let ty = q.y - o.y;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    // the normal on the lit side, the same side all along the line (the side turned towards the split's middle)
    const nx = -ty * sd;
    const ny = tx * sd;
    a.push([p.x + nx * p.h, p.y + ny * p.h]);
    b.push([p.x - nx * p.h, p.y - ny * p.h]);
    mid.push([p.x, p.y]);
    nrm.push([nx, ny]);
    hs.push(p.h);
  }
  return { a, b, mid, nrm, hs };
}

/** One stink line as a modelled tube of yellow-green gas gone solid (the comic sign for a smell): an olive ink outline,
 *  deep olive on its far side, acid green through its middle, a sickly yellow-lime side lit from the glowing paste
 *  below, a hot white-lime streak along that edge, a darker core shadow just past the middle; where it rises out of the
 *  dark it cools. Drawn as strips across the tube, each its own colour along its length. */
function stinkLine(ctx: Ctx, k: Stink): void {
  const { a, b, mid, nrm, hs } = stinkEdges(k);
  const N = mid.length - 1;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // the outline: the whole shape stroked in ink
  const shape = new Path2D();
  shape.moveTo(a[0][0], a[0][1]);
  for (let i = 1; i <= N; i++) shape.lineTo(a[i][0], a[i][1]);
  for (let i = N; i >= 0; i--) shape.lineTo(b[i][0], b[i][1]);
  shape.closePath();
  // the smell's haze round it (gas, not a stalk)
  glowAt(ctx, mid[0][0], mid[0][1] - 14, k.w * 2.2, '#c8f050', 0.22);
  ctx.strokeStyle = rgba('#b8f040', 0.12);
  ctx.lineCap = 'butt';
  ctx.lineWidth = k.w * 2.2;
  ctx.beginPath();
  mid.slice(0, Math.round(N * 0.8)).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1e2a06';
  ctx.lineWidth = 2.6;
  ctx.stroke(shape);
  // strips across the tube: s from -1 (the far, shade side) to 1 (the lit side towards the paste)
  const bands: [number, number, string, string][] = [
    [-1, -0.55, '#2e360a', '#1e2408'],
    [-0.55, -0.1, '#748614', '#465212'],
    [-0.1, 0.35, '#c4d820', '#8a9420'],
    [0.35, 0.75, '#e8f040', '#b0b430'],
    [0.75, 1, '#fcff98', '#d0d070'],
  ];
  for (const [s0, s1, lo, hi] of bands) {
    const g = ctx.createLinearGradient(mid[0][0], mid[0][1], mid[N][0], mid[N][1]);
    g.addColorStop(0, lo);
    g.addColorStop(0.55, lo);
    g.addColorStop(1, hi);
    ctx.fillStyle = g;
    const p = new Path2D();
    for (let i = 0; i <= N; i++) {
      const [mx, my] = mid[i];
      const [nx, ny] = nrm[i];
      const h = hs[i];
      if (i) p.lineTo(mx + nx * h * s1, my + ny * h * s1);
      else p.moveTo(mx + nx * h * s1, my + ny * h * s1);
    }
    for (let i = N; i >= 0; i--) {
      const [mx, my] = mid[i];
      const [nx, ny] = nrm[i];
      const h = hs[i];
      p.lineTo(mx + nx * h * s0, my + ny * h * s0);
    }
    p.closePath();
    ctx.fill(p);
  }
  // the core shadow just past the middle, and the hot streak along the lit edge
  const line = (s: number, from: number, to: number) => {
    ctx.beginPath();
    for (let i = from; i <= to; i++) {
      const [mx, my] = mid[i];
      const [nx, ny] = nrm[i];
      const x = mx + nx * hs[i] * s;
      const y = my + ny * hs[i] * s;
      if (i > from) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  };
  ctx.strokeStyle = rgba('#24380a', 0.45);
  ctx.lineWidth = 1.6;
  line(-0.3, 2, N - 6);
  ctx.strokeStyle = rgba('#fbffe0', 0.95);
  ctx.lineWidth = 1.5;
  line(0.72, 3, Math.round(N * 0.8));
  // the far edge picks up a little of the cave's cool
  ctx.strokeStyle = rgba('#7a9ab0', 0.35);
  ctx.lineWidth = 1;
  line(-0.88, 6, N - 4);
  ctx.restore();
}

/** The stink lines (a sprite: it sways and rises in the beat). */
function stinks(ctx: Ctx): void {
  for (const k of STINKS) stinkLine(ctx, k);
}
const STINK_BOX: Box = { x: 122, y: 24, w: 268, h: 200 };

// ——— the flies ———

/** A housefly knocked out by the smell, `r` its body's half length, at (x, y) rotated `rot` (0: head up, π: on its
 *  back), legs up, its eyes crosses; lit green from the paste's side. */
function fly(ctx: Ctx, x: number, y: number, r: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const side = GLOW[0] < x ? -1 : 1;
  // legs: three a side, kinked, sticking up (on its back) or splayed
  ctx.strokeStyle = '#120e10';
  ctx.lineWidth = r * 0.12;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const ay = -r * 0.2 + i * r * 0.32;
      const kx = sd * r * (0.75 + 0.1 * i);
      const ky = ay + r * 0.15;
      ctx.beginPath();
      ctx.moveTo(sd * r * 0.3, ay);
      ctx.lineTo(kx, ky - r * 0.35);
      ctx.lineTo(kx + sd * r * 0.25, ky + r * 0.2);
      ctx.stroke();
    }
  }
  // wings: two veined, see-through blades
  for (const sd of [-1, 1]) {
    ctx.save();
    ctx.rotate(sd * 0.5);
    const wg = ctx.createLinearGradient(0, 0, sd * r * 1.6, r);
    wg.addColorStop(0, rgba('#e8f8d0', 0.55));
    wg.addColorStop(1, rgba('#b0d0c8', 0.25));
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.ellipse(sd * r * 0.55, r * 0.9, r * 0.38, r * 1.05, sd * 0.25, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#20280a', 0.7);
    ctx.lineWidth = r * 0.06;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sd * r * 0.3, r * 0.1);
    ctx.lineTo(sd * r * 0.65, r * 1.6);
    ctx.moveTo(sd * r * 0.35, r * 0.4);
    ctx.lineTo(sd * r * 0.85, r * 1.2);
    ctx.stroke();
    ctx.restore();
  }
  // the body: a dark thorax and a banded, glossy abdomen, lit green on the paste's side
  const body = (bx: number, by: number, rx: number, ry: number) => {
    const g = ctx.createRadialGradient(bx + side * rx * 0.4, by - ry * 0.3, ry * 0.1, bx, by, Math.max(rx, ry) * 1.1);
    g.addColorStop(0, '#6a8a4a');
    g.addColorStop(0.35, '#2a3428');
    g.addColorStop(1, '#0a0a0e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(bx, by, rx, ry, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#050406';
    ctx.lineWidth = r * 0.08;
    ctx.stroke();
  };
  body(0, r * 0.5, r * 0.46, r * 0.62);
  ctx.strokeStyle = rgba('#8a9a7a', 0.45);
  ctx.lineWidth = r * 0.06;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.ellipse(0, r * (0.35 + i * 0.3), r * 0.4, r * 0.12, 0, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  body(0, -r * 0.18, r * 0.42, r * 0.36);
  // the paste's green caught along its body's edge
  ctx.strokeStyle = rgba('#d8ff70', 0.85);
  ctx.lineWidth = r * 0.1;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.5, r * 0.46, r * 0.62, 0, side < 0 ? 2.2 : -0.9, side < 0 ? 4.2 : 1.1);
  ctx.stroke();
  // the head and its two big red eyes, each a cross
  for (const sd of [-1, 1]) {
    const ex = sd * r * 0.3;
    const ey = -r * 0.62;
    const g = ctx.createRadialGradient(ex - r * 0.08, ey - r * 0.08, 0, ex, ey, r * 0.3);
    g.addColorStop(0, '#e86048');
    g.addColorStop(1, '#5a0c10');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ex, ey, r * 0.3, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#1a0406';
    ctx.lineWidth = r * 0.07;
    ctx.stroke();
    ctx.strokeStyle = '#fff4e0';
    ctx.lineWidth = r * 0.09;
    const c = r * 0.13;
    ctx.beginPath();
    ctx.moveTo(ex - c, ey - c);
    ctx.lineTo(ex + c, ey + c);
    ctx.moveTo(ex + c, ey - c);
    ctx.lineTo(ex - c, ey + c);
    ctx.stroke();
  }
  ctx.restore();
}

/** The flies that flew into the stink, out cold on the plank: on their backs, legs up, a contact shade under each. */
const DOWNED: [number, number, number, number][] = [
  [118, 232, 18, Math.PI + 0.3],
  [334, 233, 19, Math.PI - 0.4],
];
function downed(ctx: Ctx): void {
  for (const [x, y, r, rot] of DOWNED) {
    L.contact(ctx, x, y + r * 0.6, r * 1.4, 3, 0.9);
    fly(ctx, x, y - r * 0.2, r, rot);
  }
}

/** The fly dropping out of the air through the stink (a sprite: it tumbles down in the beat): wings folded, legs
 *  up, crosses for eyes, a little arc of motion lines over it. */
const DROP: [number, number, number] = [342, 94, 20];
const DROP_BOX: Box = { x: DROP[0] - 38, y: DROP[1] - 40, w: 76, h: 76 };
function dropper(ctx: Ctx): void {
  const [x, y, r] = DROP;
  // (a little of the lines' green behind it, so it stands off the dark arch)
  glowAt(ctx, x, y, r * 1.8, '#c8f060', 0.22);
  fly(ctx, x, y, r, 2.5);
  ctx.save();
  ctx.strokeStyle = rgba('#f4ffd0', 0.75);
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 8 + i * 8, y - 18 - (i % 2) * 3);
    ctx.lineTo(x - 8 + i * 8, y - 26 - (i % 2) * 3);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the cage and the canary ———

/** The canary fainted on its back on the cage's floor: a round yellow body, its wing flopped out, its head lolled
 *  with crosses for eyes and its beak open, a wisp of green over it. Legs tucked under (none shown). */
function canary(ctx: Ctx): void {
  const bx = CAGE.x + 8;
  const by = CAGE.bot - 27;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(-0.12);
  ctx.scale(3.05, 3.05);
  // the body: upside down, belly up
  const g = ctx.createRadialGradient(-3, -4, 1, 0, 0, 12);
  g.addColorStop(0, '#fffbd8');
  g.addColorStop(0.45, '#ffe048');
  g.addColorStop(1, '#c08a10');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 7.5, 0, 0, TAU);
  ctx.fill();
  // its back, now underneath, turned away from the paste: a darker olive-ochre, a hard turn
  ctx.save();
  ctx.clip();
  const ug = ctx.createLinearGradient(0, -1, 0, 7.5);
  ug.addColorStop(0, rgba('#6a4806', 0));
  ug.addColorStop(0.3, rgba('#6a4806', 0.55));
  ug.addColorStop(1, rgba('#3a2804', 0.85));
  ctx.fillStyle = ug;
  ctx.fillRect(-12, -1, 24, 9);
  ctx.restore();
  ctx.strokeStyle = '#4a2a02';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  // the paste's green rim along its belly, the night's cool rim on its far side
  ctx.strokeStyle = rgba('#e8ff90', 0.9);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 10.3, 6.8, 0, Math.PI * 1.08, Math.PI * 1.75);
  ctx.stroke();
  ctx.strokeStyle = rgba('#a8c8f0', 0.6);
  ctx.beginPath();
  ctx.ellipse(0, 0, 10.3, 6.8, 0, Math.PI * 1.85, Math.PI * 2.2);
  ctx.stroke();
  // the tail feathers
  ctx.fillStyle = '#d8a818';
  ctx.beginPath();
  ctx.moveTo(9, 1);
  ctx.lineTo(14.5, -1.5);
  ctx.lineTo(14, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // the wing flopped out over the edge
  ctx.fillStyle = '#e8b820';
  ctx.beginPath();
  ctx.ellipse(2, 6, 8, 3.2, 0.3, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // the head, lolled back
  ctx.fillStyle = '#ffe050';
  ctx.beginPath();
  ctx.arc(-9.5, 1, 5.6, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // the beak, open, pointing up
  ctx.fillStyle = '#ff9a28';
  ctx.beginPath();
  ctx.moveTo(-13.5, -2);
  ctx.lineTo(-16.5, -5.5);
  ctx.lineTo(-15, -1);
  ctx.lineTo(-17, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // the eye: a cross
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-11.8, -1.8);
  ctx.lineTo(-8.2, 1.8);
  ctx.moveTo(-8.2, -1.8);
  ctx.lineTo(-11.8, 1.8);
  ctx.stroke();
  ctx.restore();
  // its glow-lit edge
  ctx.strokeStyle = rgba('#d8ff80', 0.9);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(bx - 1, by - 1, 21, Math.PI * 1.05, Math.PI * 1.65);
  ctx.stroke();
  // a wisp of the stink curling in over it
  ctx.strokeStyle = rgba('#b8ff50', 0.8);
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(CAGE.x - CAGE.r - 6, by - 26);
  ctx.bezierCurveTo(CAGE.x - 12, by - 34, CAGE.x - 4, by - 18, CAGE.x - 12, by - 14);
  ctx.stroke();
  // two feathers drifting down
  for (const [fx, fy, fa] of [[-20, -40, 0.6], [14, -48, -0.4]]) {
    ctx.save();
    ctx.translate(bx + fx, by + fy);
    ctx.rotate(fa);
    ctx.fillStyle = '#ffe060';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.5, 1.8, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#a07008';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(4, 0);
    ctx.stroke();
    ctx.restore();
  }
  // little stars of the faint over it
  for (const [sx, sy, s] of [[-18, -34, 7], [4, -42, 6], [22, -32, 5.4]]) {
    ctx.fillStyle = '#fff8b8';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU - Math.PI / 2;
      const r = i % 2 ? s * 0.45 : s;
      ctx.lineTo(bx + sx + Math.cos(a) * r, by + sy + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.strokeStyle = rgba('#3a2804', 0.9);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fill();
  }
}

/** The brass cage on its chain from the hook: a domed birdcage (bars bowing into a finial), a base tray, a perch; the
 *  brass lit green on the paste's side, a cool rim from the night behind; the canary fainted on its floor. */
function cage(ctx: Ctx): void {
  const { x, top, bot, r } = CAGE;
  const dome = top + 25;
  // the chain up to the hook
  ctx.strokeStyle = '#6a5020';
  ctx.lineWidth = 1.2;
  for (let y = HOOK[1]; y < top - 6; y += 5) {
    ctx.beginPath();
    ctx.ellipse(x, y + 2.5, 1.3, 2.6, 0, 0, TAU);
    ctx.stroke();
  }
  // the bars: behind first (dimmer), then the base, the canary, the front bars
  // the dark between the bars (the cage's inside, deeper than the doorway behind it)
  ctx.fillStyle = rgba('#04060a', 0.42);
  ctx.beginPath();
  ctx.moveTo(x - r, bot - 6);
  ctx.lineTo(x - r, dome);
  ctx.quadraticCurveTo(x - r, top, x, top);
  ctx.quadraticCurveTo(x + r, top, x + r, dome);
  ctx.lineTo(x + r, bot - 6);
  ctx.closePath();
  ctx.fill();
  const bar = (k: number, front: boolean) => {
    const bxp = x + r * Math.sin(k);
    const lit = 0.5 + 0.5 * -Math.sin(k);
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(bxp, bot - 6);
      ctx.lineTo(bxp, dome);
      ctx.quadraticCurveTo(bxp, top, x, top);
    };
    if (!front) {
      ctx.strokeStyle = '#4a3812';
      ctx.lineWidth = 1.3;
      path();
      ctx.stroke();
      return;
    }
    // a round brass rod: a dark ink under it, its shade side, then its lit side towards the paste
    ctx.strokeStyle = rgba('#120a02', 0.9);
    ctx.lineWidth = 3.4;
    path();
    ctx.stroke();
    ctx.strokeStyle = lit > 0.35 ? '#7a6a22' : '#3a3422';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.save();
    ctx.translate(-0.6, 0);
    ctx.strokeStyle = lit > 0.6 ? '#eef8a0' : lit > 0.35 ? '#c0c050' : '#6a6a48';
    ctx.lineWidth = 1;
    path();
    ctx.stroke();
    ctx.restore();
  };
  for (let i = 0; i < 9; i++) bar((i / 9) * Math.PI - Math.PI / 2 + 0.17, false);
  // the floor of the cage, seen a little from above
  ctx.fillStyle = '#2a1e0a';
  ctx.beginPath();
  ctx.ellipse(x, bot - 6, r, 5, 0, 0, TAU);
  ctx.fill();
  canary(ctx);
  for (let i = 0; i < 9; i++) bar((i / 9) * Math.PI - Math.PI / 2 + 0.17, true);
  // the rings: the base tray, the dome's band, the finial
  const brass = (yy: number, ry: number, w: number) => {
    const g = ctx.createLinearGradient(x - r, 0, x + r, 0);
    g.addColorStop(0, '#eef8a0');
    g.addColorStop(0.3, '#b8b040');
    g.addColorStop(0.75, '#4a4020');
    g.addColorStop(1, '#8aa8c8');
    ctx.strokeStyle = g;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.ellipse(x, yy, r + 1, ry, 0, 0, TAU);
    ctx.stroke();
  };
  brass(dome, 4, 2);
  brass(bot - 6, 5, 2.4);
  const tg = ctx.createLinearGradient(x - r - 3, 0, x + r + 3, 0);
  tg.addColorStop(0, '#d8e070');
  tg.addColorStop(0.6, '#6a5a1c');
  tg.addColorStop(1, '#2a2a1c');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(x - r - 3, bot - 6);
  ctx.lineTo(x + r + 3, bot - 6);
  ctx.lineTo(x + r, bot);
  ctx.lineTo(x - r, bot);
  ctx.closePath();
  ctx.fill();
  // the empty perch, swinging
  ctx.strokeStyle = '#b08a40';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - r + 6, dome + 22);
  ctx.lineTo(x + r - 6, dome + 26);
  ctx.stroke();
  // the finial and its ring
  ctx.fillStyle = '#e8c860';
  ctx.beginPath();
  ctx.arc(x, top - 3, 3.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#5a4010';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // the paste's glow on its left side (a green rim down the left bars and the rings) and a cool rim on its right
  glowAt(ctx, x - r, (top + bot) / 2, 40, '#a8ff50', 0.3);
  ctx.strokeStyle = rgba('#c8ff60', 0.95);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - r - 0.5, bot - 6);
  ctx.lineTo(x - r - 0.5, dome);
  ctx.quadraticCurveTo(x - r, top, x, top);
  ctx.stroke();
  ctx.strokeStyle = rgba('#a8c8f0', 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + r + 0.5, bot - 6);
  ctx.lineTo(x + r + 0.5, dome);
  ctx.stroke();
}

const CAGE_BOX: Box = { x: CAGE.x - CAGE.r - 40, y: HOOK[1] - 2, w: CAGE.r * 2 + 52, h: CAGE.bot - HOOK[1] + 6 };

// ——— the picture ———

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, cavePx);
  racks(ctx);
  L.surround(ctx, 0.6);
  // the paste's green reaching the near ends of the racks and the cave behind the lines
  glowAt(ctx, GLOW[0], GLOW[1] - 60, 170, '#a8ff50', 0.14);
  glowAt(ctx, 470, 110, 70, '#a8ff50', 0.06);
  // the hook in the doorway's crown
  ctx.fillStyle = '#4a3a20';
  ctx.fillRect(HOOK[0] - 1.5, HOOK[1] - 10, 3, 10);
  frontRack(ctx);
  // the wheel's contact on the plank, and the paste's light pooled on the plank in front of the split
  L.contact(ctx, WH.x, PLANK.y0 - 2, WH.rx * 1.08, 12, 1);
  L.contact(ctx, WH.x + 2, PLANK.y0 - 3, WH.rx * 0.98, 5, 1);
  L.contact(ctx, WH.x + 4, PLANK.y0 - 4, WH.rx * 0.92, 2.5, 1);
  L.contact(ctx, WH.x + 4, PLANK.y0 - 4, WH.rx * 0.9, 1.5, 1);
  // the paste's green bounced along the plank's front edge
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const eg = ctx.createLinearGradient(GLOW[0] - 140, 0, GLOW[0] + 140, 0);
  eg.addColorStop(0, rgba('#a8f040', 0));
  eg.addColorStop(0.5, rgba('#a8f040', 0.4));
  eg.addColorStop(1, rgba('#a8f040', 0));
  ctx.fillStyle = eg;
  ctx.fillRect(GLOW[0] - 140, PLANK.y0 - 1, 280, 2.5);
  ctx.restore();
  // the green on the racks' near ends
  glowAt(ctx, 90, 150, 90, '#a8ff50', 0.1);
  glowAt(ctx, 520, 150, 60, '#a8ff50', 0.06);
  L.pool(ctx, GLOW[0] + 10, PLANK.y0 - 2, 120, 10, 0.45);
  // the rind's warm orange bounced on the plank in front
  glowAt(ctx, WH.x, PLANK.y0 + 2, 120, '#ff9a40', 0.14, 0.12);
  pixels(ctx, WHEEL_BOX, wheelPx);
  notch(ctx);
  // the stone at the doorway's left, catching the green
  glowAt(ctx, DOOR.x0 - 4, 130, 50, '#a8ff50', 0.12);
  // the lines' shadow thrown up the cave's back by the paste below them
  softly(ctx, { x: 120, y: 0, w: 320, h: 220 }, (c) => {
    c.strokeStyle = rgba('#000000', 0.25);
    c.lineCap = 'round';
    for (const k of STINKS) {
      c.lineWidth = k.w * 1.3;
      c.beginPath();
      for (let i = 0; i <= 24; i++) {
        const q = stinkAt(k, i / 24);
        const px = GLOW[0] + (q.x - GLOW[0]) * 1.18 + 8;
        const py = GLOW[1] + (q.y - GLOW[1]) * 1.12 - 6;
        if (i) c.lineTo(px, py);
        else c.moveTo(px, py);
      }
      c.stroke();
    }
  }, 0.25);
  L.bloom(ctx, 0.3, 60);
  downed(ctx);
  // the paste's own glow, where the stink rises out of it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, GLOW[0], GLOW[1] + 8, 60, '#c8f050', 0.32);
  glowAt(ctx, GLOW[0], GLOW[1] + 8, 18, '#f8ffe0', 0.5);
  ctx.restore();
}

export const STINKBOMB_CARD: CardSceneSpec = {
  id: 'stinkbomb',
  frame: 'window',
  motion: 'idle',
  focus: { x: 286, y: 150, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'stink', motion: 'sprite', box: STINK_BOX, draw: (ctx) => stinks(ctx) },
    { id: 'cage', motion: 'sprite', box: CAGE_BOX, draw: (ctx) => cage(ctx) },
    { id: 'drop', motion: 'sprite', box: DROP_BOX, draw: (ctx) => dropper(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.14, cool: 0.32, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.4),
};

// ——— the ambient: what keeps moving between the belches (loops never pause) ———

const LOOP = 5;
/** Fumes: soft puffs of the green stink welling up out of the paste between the lines, rising and spreading, gone
 *  by the lines' tips. */
const FUMES = Array.from({ length: 14 }, (_, i) => ({ c: 1 + (i % 2), ph: hash(i, 61), x: (hash(i, 62) - 0.5) * 60, dx: (hash(i, 63) - 0.5) * 90, rise: 110 + hash(i, 64) * 50, sway: 1 + (i % 3), r: 12 + hash(i, 65) * 10 }));

/** The ambient: the stink lines waver (the whole bundle swaying and breathing on the paste), green fumes keep welling
 *  up out of the paste between them, the paste's glow throbs, the canary's cage turns a little on its hook, the
 *  falling fly tumbles in the air, and a little mist drifts in the doorway's cool light. The belch rides on top. */
function stinkAmbient(k: CardLive): RareAmbient {
  const st = k.sprite('stink');
  const cg = k.sprite('cage');
  const dr = k.sprite('drop');
  const fumes = k.calm ? FUMES.slice(0, 5) : FUMES;
  const door = ambientMotes({
    box: { x: DOOR.x0 + 6, y: DOOR.spring - 30, w: DOOR.x1 - DOOR.x0 - 12, h: DOOR.sill - DOOR.spring + 20 },
    n: 16,
    cross: 1,
    size: [0.8, 1.5],
    col: '#c8d8f0',
    a: 0.5,
    // in the doorway's light, and never over the cage's brass (it hangs in front)
    lit: (x, y) => inDoor(x, y) * (Math.hypot(x - CAGE.x, (y - (CAGE.top + CAGE.bot) / 2) * 0.62) < CAGE.r + 6 ? 0 : 1),
    calm: k.calm,
  });
  return {
    update(p) {
      // the lines wavering: the bundle sways and breathes about the paste (on top of the belch's heave)
      st.rotation += 0.022 * Math.sin(TAU * 2 * p) + 0.01 * Math.sin(TAU * 3 * p + 1.1);
      st.scaleY *= 1 + 0.025 * Math.sin(TAU * 3 * p + 0.5);
      st.scaleX *= 1 - 0.012 * Math.sin(TAU * 3 * p + 0.5);
      // the cage turning a little on its hook, the fly tumbling where it falls
      cg.rotation += 0.018 * Math.sin(TAU * p + 0.7);
      dr.rotation += 0.14 * Math.sin(TAU * 2 * p + 0.3);
      dr.y += 2.5 * Math.sin(TAU * 2 * p + 1.9);
    },
    draw(ctx, p) {
      door.draw?.(ctx, p, -1);
      // the paste's glow throbbing
      const th = 0.5 + 0.5 * Math.sin(TAU * 4 * p) * (0.7 + 0.3 * Math.sin(TAU * p));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, GLOW[0], GLOW[1] + 4, 70, '#b8f048', 0.16 * th);
      // the fumes
      for (const f of fumes) {
        const q = (((p * f.c + f.ph) % 1) + 1) % 1;
        const x = GLOW[0] + f.x * (1 - q * 0.3) + f.dx * q * q + Math.sin(TAU * f.sway * p + f.ph * TAU) * 8 * q;
        const y = GLOW[1] - 4 - f.rise * q;
        const a = Math.sin(Math.PI * q) ** 1.4 * (1 - q * 0.4) * 0.45;
        if (a < 0.006) continue;
        glowFast(ctx, x, y, f.r * (0.7 + 1.8 * q), '#c4f05a', a);
      }
      ctx.restore();
    },
  };
}

registerCardScene(
  STINKBOMB_CARD,
  rareLive({
    loop: LOOP,
    at: 1.2,
    dur: 2.4,
    sprites: { stink: 1, cage: 1, drop: 1 },
    ambient: stinkAmbient,
    setup(k) {
      const st = k.sprite('stink');
      const cg = k.sprite('cage');
      const dr = k.sprite('drop');
      cg.pivot = [HOOK[0], HOOK[1]];
      st.pivot = [GLOW[0], GLOW[1] + 10];
      dr.pivot = [DROP[0], DROP[1]];
      return {
        beat(u) {
          // the paste belches: the lines heave up out of it and sway, settling back
          const b = bump(u, 0.3);
          st.scaleY = 1 + 0.08 * b;
          st.scaleX = 1 - 0.03 * b;
          st.rotation = 0.04 * spring(sat(u / 0.9), 2, 0.2);
          // the fly drops out of the air through the lines to the plank, bounces and comes back up to its place (the
          // still holds it in the air, falling)
          const fall = smooth(0.1, 0.42, u);
          const back = smooth(0.62, 0.98, u);
          dr.y = 120 * fall * (1 - back) - 8 * bump(sat((u - 0.42) / 0.2), 0.4) * (1 - back);
          dr.rotation = 3.2 * fall * (1 - back);
          dr.alpha = 1 - 0.9 * bump(sat((u - 0.55) / 0.45), 0.5);
          // the canary's cage swings as the stink reaches it
          cg.rotation = 0.12 * spring(sat((u - 0.3) / 0.7), 3, 0.15);
        },
        draw(ctx, u) {
          const f = flash(u - 0.04, 0.4);
          if (f > 0) {
            glowFast(ctx, GLOW[0], GLOW[1] + 6, 100, '#c8f048', 0.5 * f);
            glowFast(ctx, GLOW[0], GLOW[1] + 8, 30, '#f4ffd0', 0.7 * f);
          }
        },
      };
    },
  }),
);
