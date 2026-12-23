// Sauce Flood's card (Rare: a still and one idle beat; pick SF6 from the feet budget re-gate, the lock; painted in Rare
// batch 33, 2026-12-17). Every few seconds the card floods the whole field with sauce, hurting and slowing every foot,
// so: a canal lock at night, its upper gates cracking open, and a wall of thick tomato sauce surging through into the
// empty chamber towards us. No foot, no boat, no people.
//
// Lit with the kit's lighting pass (keyLight): the one light is behind the gates, the upper pound's sauce glowing hot
// through the gap between the leaves, so the wall of sauce is backlit: its thin crest glows ruby-orange, its face a deep
// glossy red; the lantern on the lock-side at the left is a small warm accent that catches the crest's left shoulder and
// the coping; the chamber's brick walls and its empty floor fall away into a deep canal blue.
// The sauce is painted pixel by pixel as thick tomato sauce: glossy, streaked as it drapes down the face, flecked with
// herbs, a crisp curling lip along its crest, spatter drops with dark rims and a glint.
//
// Far to near: the night sky, the glow behind the gates, the chamber's walls and the lantern, the floor with the glow
// on its wet stones, the wave's lower face and foot (still); the gates' two leaves and the wave's crest (sprites). Live:
// the gates crack wider, the crest surges forward and up, and spray flies off it.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, bump, rareLive, spring } from '../../art/scene/rare';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#08040a';

/** The light: the upper pound's sauce glowing behind the gates, seen through the gap between the leaves. */
const L = keyLight({ x: 290, y: 52, col: '#ff5a24', reach: 250, dark: '#040a18', fill: '#1a2a4c', hot: '#ffe2b0', rimCol: '#ffb488' });
/** The lantern on the lock-side at the left: a small warm accent. */
const LAMP = { x: 104, y: 74 };

/** The chamber: its far end (the gates) between FX0 and FX1, from the gates' top GT down to the floor at GB; its walls
 *  run towards us, splaying out (the inner faces' foot at y: `wallX`). */
const FX0 = 170;
const FX1 = 410;
const GT = 30;
const GB = 182;
/** The chamber walls' inner foot at y (left and right). */
const wallX = (y: number): [number, number] => [FX0 - (y - GB) * 1.5, FX1 + (y - GB) * 1.5];
/** The wave's foot (where it meets the floor) and its crest's top at x. */
const FOOT = 252;
const crestY = (x: number): number => 108 + 0.0011 * (x - 272) ** 2 + 0.06 * (x - 272) + 9 * Math.sin(x * 0.034 + 1.1) + 5 * Math.sin(x * 0.083 + 0.3) + 2 * Math.sin(x * 0.21);
/** The crest sprite's lower edge (it fades into the still face across SEAM…SEAM + 24). */
const SEAM = 178;
/** How much of each gate leaf's inner end moves (its mitre post and the planks next to it). */
const MITRE = 46;
/** Half the gap between the leaves at their top (they've cracked open), and how it widens below (the sauce mass in
 *  it spreading as it falls). */
const GAP0 = 24;
const gapW = (y: number): number => GAP0 + (y - GT) * 0.32;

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
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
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

// ——— the lock ———

/** The lock pixel by pixel: the night sky over the gates (a deep canal blue, a few stars), the chamber's two brick walls
 *  in perspective (courses converging on the gates, wet and dark, the gates' glow warming them at the far end, the
 *  lantern's pool on the left one, a coping of big stones along their tops), and the empty chamber's floor (wet stone
 *  setts, the glow behind the gates laid on them in long streaks). */
function lockPx(x: number, y: number, o: Float32Array): void {
  const [lx, rx] = wallX(y);
  let c: RGB;
  // the walls' tops: the coping's line runs from the gates' top out to the frame's top corners
  const topL = GT - (FX0 - x) * 0.42;
  const topR = GT - (x - FX1) * 0.42;
  if (x < FX0 && y > topL - 1 && x < lx) {
    c = wall(x, y, -1, topL);
  } else if (x > FX1 && y > topR - 1) {
    c = wall(x, y, 1, topR);
  } else if (y > GB && x > lx && x < rx) {
    c = floor(x, y);
  } else {
    // the sky: a deep blue, lighter towards the glow, a few stars
    c = lerp3(hex('#060c22'), hex('#14203e'), smooth(-20, 60, y));
    if (hash(Math.floor(x * 0.6), Math.floor(y * 0.6) + 7) > 0.993) c = lerp3(c, hex('#d8e0ff'), 0.6);
  }
  o[0] = c[0];
  o[1] = c[1];
  o[2] = c[2];
  o[3] = 1;
}

/** A chamber wall at (x, y): side -1 the left, 1 the right; `top` its coping's line there. Brick courses converging on
 *  the far end, mortar dark, wet streaks down it, a weed line. */
function wall(x: number, y: number, side: number, top: number): RGB {
  // depth along the wall: 0 at the gates, rising towards us
  const ex = side < 0 ? FX0 - x : x - FX1;
  const depth = ex / 260;
  // the courses: lines fanning out from the vanishing point at the gates' middle
  const vy = (GT + GB) / 2;
  const t = (y - vy) / (1 + depth * 2.4);
  const course = t / 5;
  const ci = Math.floor(course);
  const cu = course - ci;
  const along = Math.log(1 + ex * 0.04) * 9 + (ci & 1) * 0.5;
  const bu = along - Math.floor(along);
  const mortar = Math.max(1 - smooth(0.0, 0.14, Math.min(cu, 1 - cu)), 1 - smooth(0.0, 0.07, Math.min(bu, 1 - bu)));
  let c = lerp3(hex('#2a3444'), hex('#3a4252'), hash(ci, Math.floor(along)));
  c = lerp3(c, hex('#4a2a24'), hash(ci + 3, Math.floor(along) + 5) * 0.4);
  c = lerp3(c, hex('#10141c'), mortar * 0.8);
  // wet streaks running down, darker and glossier low down where the water stood
  const wet = smooth(0.45, 0.75, fbm(x * 0.15, y * 0.01, 3));
  c = c.map((v) => v * (1 - wet * 0.25)) as RGB;
  const tide = smooth(GB - 40 + depth * 80, GB + depth * 140, y);
  c = lerp3(c, hex('#141a14'), tide * 0.6);
  // the coping: big pale stones along the top
  const cop = smooth(top + 12 + depth * 18, top + 10 + depth * 18, y);
  // (darkening towards us, out of the glow, so the near stones don't stand out pale in the frame's top corners)
  const copC = lerp3(hex('#5a5a5e'), hex('#6a6466'), hash(Math.floor(ex / 22), 1)).map((v) => v * (1 - 0.65 * smooth(0.35, 1, depth))) as RGB;
  if (cop > 0) c = lerp3(c, copC, cop);
  // the gates' glow on it, strongest at the far end; the lantern's pool on the left wall
  const g = Math.exp(-ex / 45) * 0.9;
  c = [c[0] + 170 * g * 0.6, c[1] + 60 * g * 0.45, c[2] + 20 * g * 0.3];
  // the sauce's glow on the wall beside it, low down
  const [wl0, wr0] = wallX(Math.max(y, GB));
  const nearW = side < 0 ? wl0 - x : x - wr0;
  const cw = crestY(side < 0 ? wl0 : wr0);
  const wg = Math.exp(-Math.max(0, nearW) / 46) * smooth(cw - 20, cw + 30, y) * 0.8;
  c = [c[0] + 150 * wg, c[1] + 34 * wg, c[2] + 14 * wg];
  // away from the glow, the canal's night blue
  c = lerp3(c, hex('#0c1a34'), smooth(30, 160, ex) * 0.45);
  if (side < 0) {
    const ld = Math.hypot(x - LAMP.x, (y - LAMP.y) * 0.8);
    const lp = Math.exp(-ld / 36);
    c = [c[0] + 160 * lp, c[1] + 100 * lp, c[2] + 40 * lp];
  }
  return c;
}

/** The chamber's floor: wet setts in perspective, dark, the glow behind the gates streaked along it. */
function floor(x: number, y: number): RGB {
  const z = 1 / (y - GB + 6);
  const u = (x - 290) * z * 6;
  const v = z * 260;
  const sx = Math.floor(u + Math.floor(v) * 0.5);
  const sv = v - Math.floor(v);
  const su = u + Math.floor(v) * 0.5 - sx;
  const joint = Math.max(1 - smooth(0, 0.08, Math.min(sv, 1 - sv)), 1 - smooth(0, 0.06, Math.min(su, 1 - su)));
  let c = lerp3(hex('#142036'), hex('#1e2c44'), hash(sx, Math.floor(v)));
  c = lerp3(c, hex('#06080e'), joint * 0.85);
  // the wave's ruby glow reflected in the wet just in front of its foot
  const rr = Math.exp(-Math.max(0, y - FOOT) / 18) * smooth(FOOT - 4, FOOT + 4, y);
  c = [c[0] + 160 * rr * (0.6 + 0.4 * vnoise(x * 0.15, y * 0.5)), c[1] + 20 * rr, c[2] + 14 * rr];
  // the canal water left standing in the empty chamber: puddles over the setts, the night sky's blue in them
  const pud = smooth(0.56, 0.62, fbm(x * 0.03, y * 0.09 + 3, 3));
  // bluer and brighter towards the wall bases, out of the sauce's light
  const edge = smooth(70, 150, Math.abs(x - 290));
  c = lerp3(c, lerp3(hex('#22386a'), hex('#34528e'), edge), pud * 0.9);
  c = [c[0], c[1] + 18 * pud * smooth(0.6, 0.7, vnoise(x * 0.2, y * 0.6)), c[2] + 34 * pud * smooth(0.6, 0.7, vnoise(x * 0.2, y * 0.6))];
  // the glow on the wet stones: a long streak of it down the middle, broken by the setts
  const streak = Math.exp(-((x - 290) ** 2) / (2 * (30 + (y - GB) * 0.9) ** 2)) * smooth(GB, GB + 30, y) * (1 - joint * 0.7);
  const shimmer = 0.6 + 0.4 * vnoise(x * 0.05, y * 0.5);
  c = [c[0] + 220 * streak * shimmer * 0.7, c[1] + 60 * streak * shimmer * 0.6, c[2] + 26 * streak * shimmer * 0.4];
  return c;
}

/** The lantern: an iron lantern on a short post at the left wall's top, its glass glowing warm. */
function lantern(ctx: Ctx): void {
  const { x, y } = LAMP;
  ctx.save();
  ctx.fillStyle = '#0c0a0c';
  ctx.fillRect(x - 2.5, y + 10, 5, 40);
  const glass = ctx.createLinearGradient(x, y - 8, x, y + 10);
  glass.addColorStop(0, '#ffe8a8');
  glass.addColorStop(1, '#ff9a3a');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(x - 7, y - 6);
  ctx.lineTo(x + 7, y - 6);
  ctx.lineTo(x + 6, y + 10);
  ctx.lineTo(x - 6, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#120c0a';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - 6);
  ctx.lineTo(x, y + 10);
  ctx.stroke();
  // its cap and ring
  ctx.fillStyle = '#16100e';
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 6);
  ctx.lineTo(x, y - 15);
  ctx.lineTo(x + 10, y - 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x - 8, y + 10, 16, 3);
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x, y + 2, 40, '#ffb048', 0.45);
  glowAt(ctx, x, y + 2, 10, '#fff0c8', 0.6);
  ctx.restore();
}

// ——— the gates ———

/** A gate leaf: side -1 the left (hinged on the left wall), 1 the right. Heavy oak planks, iron straps, a walkway rail
 *  on top, its balance beam reaching out over the coping; dark, rimmed hot along its inner edge by the glow through the
 *  gap, the gap itself the light. */
function leaf(ctx: Ctx, side: number, part: 'outer' | 'inner'): void {
  const hinge = side < 0 ? FX0 : FX1;
  const inner = 290 + side * GAP0;
  const x0 = Math.min(hinge, inner);
  const x1 = Math.max(hinge, inner);
  ctx.save();
  // the outer part stays put (the world); the inner end, its mitre post, moves (a sprite), overlapping a little
  const cutX = inner + side * MITRE;
  ctx.beginPath();
  if (part === 'outer') ctx.rect(Math.min(hinge, cutX) - (side < 0 ? 0 : 2), 0, Math.abs(cutX - hinge) + 2, H);
  else ctx.rect(Math.min(inner, cutX) - 1, 0, MITRE + 3, H);
  ctx.clip();
  // the leaf's face (towards us, in shade), its planks
  const face = ctx.createLinearGradient(hinge, 0, inner, 0);
  face.addColorStop(0, '#1a1a22');
  face.addColorStop(0.6, '#3a2c28');
  face.addColorStop(1, '#5a3424');
  ctx.fillStyle = face;
  ctx.fillRect(x0, GT + 6, x1 - x0, GB - GT);
  // the timbers: each its own shade, a lit top edge, a dark seam under it
  for (let y = GT + 6, i = 0; y < GB; y += 12, i++) {
    ctx.fillStyle = rgba(hash(i, side + 40) > 0.5 ? '#000000' : '#6a4a3a', 0.12 + hash(i, side + 41) * 0.12);
    ctx.fillRect(x0, y, x1 - x0, 12);
    ctx.fillStyle = rgba('#8a6a58', 0.35);
    ctx.fillRect(x0, y + 1, x1 - x0, 1);
    ctx.fillStyle = rgba('#05060a', 0.85);
    ctx.fillRect(x0, y + 11, x1 - x0, 1.2);
  }
  // grain
  for (let i = 0; i < 40; i++) {
    const y = GT + 8 + hash(i, side + 5) * (GB - GT);
    ctx.strokeStyle = rgba('#3a2c2a', 0.25);
    ctx.beginPath();
    ctx.moveTo(x0 + hash(i, 2) * 40, y);
    ctx.lineTo(x0 + 40 + hash(i, 3) * (x1 - x0 - 40), y + 0.5);
    ctx.stroke();
  }
  // iron straps across, a diagonal brace
  for (const y of [GT + 30, GT + 78]) {
    ctx.fillStyle = '#16181e';
    ctx.fillRect(x0, y - 3, x1 - x0, 6);
    ctx.fillStyle = rgba('#8a8a9a', 0.55);
    ctx.fillRect(x0, y - 3, x1 - x0, 1);
    // rivets
    for (let x = x0 + 6; x < x1; x += 14) {
      ctx.fillStyle = '#9a8a80';
      ctx.beginPath();
      ctx.arc(x, y, 1.2, 0, TAU);
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#140e0c';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(hinge, GB);
  ctx.lineTo(inner, GT + 30);
  ctx.stroke();
  ctx.strokeStyle = rgba('#7a5a48', 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(hinge, GB - 3);
  ctx.lineTo(inner, GT + 27);
  ctx.stroke();
  // sauce run down its face from the gap, glossy
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const x = inner - side * (4 + i * 9 + hash(i, side + 60) * 5);
    const y0 = GT + 10 + hash(i, side + 61) * 30;
    const y1 = y0 + 30 + hash(i, side + 62) * 50;
    ctx.strokeStyle = '#7a0c08';
    ctx.lineWidth = 4 - i * 0.6;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.quadraticCurveTo(x - side * 3, (y0 + y1) / 2, x - side * 1, y1);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ff8a50', 0.7);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 1, y0 + 2);
    ctx.quadraticCurveTo(x - side * 3 - 1, (y0 + y1) / 2, x - side * 1 - 1, y1 - 2);
    ctx.stroke();
  }
  // the heel post and the mitre post, a little proud
  ctx.fillStyle = '#16120f';
  ctx.fillRect(inner - (side < 0 ? 6 : 0), GT, 6, GB - GT);
  // the walkway on top: a plank and a rail
  ctx.fillStyle = '#1a1412';
  ctx.fillRect(x0 - 2, GT, x1 - x0 + 4, 7);
  ctx.strokeStyle = '#0a0808';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, GT - 10);
  ctx.lineTo(x1, GT - 10);
  for (let x = x0 + 10; x < x1; x += 34) {
    ctx.moveTo(x, GT);
    ctx.lineTo(x, GT - 10);
  }
  ctx.stroke();
  // the leaf's thick inner edge, swung open, turned to the glow and lit hot
  ctx.fillStyle = '#7a3a20';
  ctx.fillRect(side < 0 ? inner - 6 : inner, GT - 2, 6, GB - GT);
  const eg = ctx.createLinearGradient(side < 0 ? inner - 6 : inner + 6, 0, inner, 0);
  eg.addColorStop(0, rgba('#ff8a50', 0));
  eg.addColorStop(1, rgba('#ffc890', 0.9));
  ctx.fillStyle = eg;
  ctx.fillRect(side < 0 ? inner - 6 : inner, GT - 2, 6, GB - GT);
  // the glow through the gap: its inner edge and the walkway's edge rimmed hot
  ctx.strokeStyle = rgba('#ffb070', 0.9);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(inner + side * 0.5, GT - 2);
  ctx.lineTo(inner + side * 0.5, GB);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ff8a50', 0.55);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x0, GT - 10.5);
  ctx.lineTo(x1, GT - 10.5);
  ctx.stroke();
  ctx.restore();
}

/** The balance beams: long timbers out over the coping from each gate's heel, rising away from it, rimmed by the glow. */
function beams(ctx: Ctx): void {
  for (const side of [-1, 1]) {
    const hinge = side < 0 ? FX0 : FX1;
    const bx = hinge - side * 6;
    const ex = hinge + side * 140;
    const by = GT - 6;
    const ey = GT - 20;
    const beam = new Path2D();
    beam.moveTo(bx, by - 5);
    beam.lineTo(ex, ey - 9);
    beam.lineTo(ex, ey + 9);
    beam.lineTo(bx, by + 5);
    beam.closePath();
    ctx.fillStyle = '#0e0a0c';
    ctx.fill(beam);
    // the white-painted end, as lock beams have, dim out here in the dark (only a faint catch of the lantern on the
    // left), so it doesn't stand out pale in the frame's top corners
    ctx.save();
    ctx.clip(beam);
    const tip = ctx.createLinearGradient(ex, 0, ex - side * 22, 0);
    tip.addColorStop(0, side < 0 ? '#5a544e' : '#34343c');
    tip.addColorStop(1, side < 0 ? '#4a443e' : '#2a2a32');
    ctx.fillStyle = tip;
    ctx.fillRect(Math.min(ex, ex - side * 22), ey - 20, 22, 40);
    ctx.restore();
    ctx.strokeStyle = rgba('#ff8a50', 0.6);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(bx, by - 5);
    ctx.lineTo(ex, ey - 9);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.stroke(beam);
  }
}

/** The gap between the leaves: the glow behind them pouring through, sauce jetting out of it in a fan. */
function gap(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(290 - GAP0 - 4, 0, 290 + GAP0 + 4, 0);
  g.addColorStop(0, rgba('#ff5a24', 0.3));
  g.addColorStop(0.5, rgba('#fff0d0', 1));
  g.addColorStop(1, rgba('#ff5a24', 0.3));
  ctx.fillStyle = g;
  ctx.fillRect(290 - GAP0 - 4, GT - 4, GAP0 * 2 + 8, GB - GT);
  ctx.restore();
}

// ——— the sauce ———

/** How far down the wave (0 crest … 1 foot) the curling lip's overhang ends. */
const OVER = 0.32;
/** The overhang's edge at x (card units). */
const overY = (x: number): number => {
  const t = crestY(x);
  const f = FOOT + 5 * Math.sin(x * 0.05) + 3 * Math.sin(x * 0.13 + 1);
  return t + (f - t) * OVER + 3 * Math.sin(x * 0.21) + 2 * Math.sin(x * 0.47);
};

/** The wave's rolls: broad lobes of sauce bulging forward across its face (x → how far it bulges, 0…1). */
const bulge = (x: number): number =>
  0.5 + 0.26 * Math.sin(x * 0.041 + 1.3 + 0.8 * Math.sin(x * 0.017)) + 0.16 * Math.sin(x * 0.107 + 0.4) + 0.1 * Math.sin(x * 0.29 + 2.2);

/** The wave pixel by pixel: thick tomato sauce, backlit, modelled as a curling wall seen from the front. Down from its
 *  crest: the lip's top (facing up and back: the glow behind reflected in it, and the light through its thin sheet),
 *  the curl's underside (facing down: dark), the face (facing us, concave, deep glossy red), the foot rolling forward
 *  over the floor (facing up: the glow's reflection again). Across it, broad rolls of sauce bulge forward, lit on the
 *  left by the lantern. Glossy highlights, lumps of tomato, herb flecks. `part` 'crest' paints the upper part (to SEAM +
 *  24, fading out below SEAM), 'face' the rest. */
function wavePx(part: 'crest' | 'face'): (x: number, y: number, o: Float32Array) => void {
  return (x, y, o) => {
    const top = crestY(x);
    if (y < top - 1.5) return;
    const [wl, wr] = wallX(Math.max(y, GB));
    if (x < wl - 4 || x > wr + 4) return;
    const foot = FOOT + 5 * Math.sin(x * 0.05) + 3 * Math.sin(x * 0.13 + 1);
    if (y > foot + 1.5) return;
    let a = 1;
    if (part === 'crest' && y > SEAM + 24) return;
    if (part === 'crest') a = 1 - smooth(SEAM, SEAM + 24, y);
    if (part === 'face' && y < SEAM) return;
    const d = y - top;
    const s = d / (foot - top);
    // the profile's normal (ny down, nz towards us) by the way down the wave
    // the crest a thick rolling tube of sauce (its top facing up, its middle us, its underside down), a tuck of shadow
    // under it, the face leaning back down to the foot, which rolls forward over the floor
    let ny: number;
    if (s < OVER) ny = -Math.cos((s / OVER) * Math.PI) * 0.95;
    else if (s < 0.4) ny = -0.1;
    else if (s < 0.86) ny = 0.25 - ((s - 0.4) / 0.46) * 0.55;
    else ny = -0.8 + ((s - 0.86) / 0.14) * 1.4;
    // folds across the face as it shoves forward: soft ridges, wavering with the rolls
    if (s > 0.42 && s < 0.9) ny += 0.18 * Math.sin(s * (12 + 6 * vnoise(x * 0.02, 7)) + bulge(x) * 5 + x * 0.02) * smooth(0.42, 0.5, s) * (1 - smooth(0.82, 0.9, s));
    // the rolls across it, strongest mid-face
    const e = 1.5;
    const nx = -((bulge(x + e) - bulge(x - e)) / (2 * e)) * (s < OVER ? 10 : 18) * smooth(0.02, 0.2, s);
    const lenN = Math.hypot(nx, ny, 1);
    const n: [number, number, number] = [nx / lenN, ny / lenN, 1 / lenN];
    // its colour: deep red where it's thick, glowing ruby-orange where thin (the lip, the crest), the rolls' crowns
    // a little brighter red
    // thin: the lip's top, and the barrel's back under the overhang (the backlight glowing through it)
    const under = smooth(OVER - 0.005, OVER + 0.02, s) * (1 - smooth(0.4, 0.5, s));
    // the backlight through it: broad (the whole sheet glows ruby, brightest high and in the middle where it's
    // thinnest), the crest's very edge hot; the rolls' thicker crowns a little darker
    const mid = Math.exp(-Math.abs(x - 290) / 160);
    const thin = sat(0.95 * Math.exp(-d / 34) * (0.65 + 0.35 * mid) * (1.08 - 0.25 * bulge(x)) + 0.6 * Math.exp(-d / 6));
    let c = lerp3(hex('#3a0306'), hex('#b8140e'), smooth(0, 0.45, thin));
    c = lerp3(c, hex('#ff5a1e'), smooth(0.4, 0.8, thin));
    c = lerp3(c, hex('#ffc488'), smooth(0.8, 1, thin));
    // fine drapes down it and lumps of tomato
    const st = fbm(x * 0.09 + fbm(x * 0.03, y * 0.03, 2) * 2, y * 0.02, 3);
    c = c.map((v) => v * (0.88 + st * 0.25)) as RGB;
    const lu = vnoise(x * 0.16 + 30, y * 0.16);
    const lump = smooth(0.78, 0.9, lu);
    // light: the lantern from the front left, the glow's reflection on what faces up, the night on the rest
    const Lx = LAMP.x - x;
    const Ly = LAMP.y - y;
    const Lz = 160;
    const ll = Math.hypot(Lx, Ly, Lz);
    const lamp = Math.max(0, (n[0] * Lx + n[1] * Ly + n[2] * Lz) / ll);
    const lampFall = 1 / (1 + (ll / 280) ** 2);
    const up = Math.max(0, -n[1]);
    const down = Math.max(0, n[1]);
    let R = c[0] * (0.8 + 0.4 * lamp * lampFall);
    let G = c[1] * (0.8 + 0.3 * lamp * lampFall);
    let B = c[2] * (0.8 + 0.25 * lamp * lampFall);
    // the barrel's top in the overhang's shadow, falling off down its back
    const occ = under * (1 - smooth(OVER + 0.01, 0.42, s)) * 0.7 + down * (s < OVER ? 0.45 : 0);
    R *= 1 - occ;
    G *= 1 - occ;
    B *= 1 - occ;
    // the glow behind reflected in what faces up (the lip's top, the foot's roll), the night's blue in the rest
    const refl = Math.pow(up, 2) * (0.6 + 0.4 * Math.exp(-Math.abs(x - 290) / 140));
    R += 255 * refl * 0.7;
    G += 120 * refl * 0.6;
    B += 60 * refl * 0.5;
    const night = Math.max(0, n[2] - 0.85) * 3 * (1 - thin);
    R += 10 * night;
    G += 20 * night;
    B += 44 * night;
    // the lantern's sharp glints (gloss) and a broad sheen, on the rolls facing it
    const hx = Lx / ll;
    const hy = Ly / ll;
    const hz = Lz / ll + 1;
    const hl = Math.hypot(hx, hy, hz);
    const spec = Math.pow(Math.max(0, (n[0] * hx + n[1] * hy + n[2] * hz) / hl), 40) * lampFall;
    const sheen = Math.pow(Math.max(0, (n[0] * hx + n[1] * hy + n[2] * hz) / hl), 6) * lampFall * 0.35;
    const lowK = s < OVER ? 1 : 0.7;
    R += 255 * (spec * 1.4 + sheen) * lowK;
    G += 220 * (spec * 1.4 + sheen * 0.7) * lowK;
    B += 180 * (spec * 1.4 + sheen * 0.5) * lowK;
    // the lumps: a little darker, a glint on their tops
    R *= 1 - lump * 0.18;
    G *= 1 - lump * 0.2;
    B *= 1 - lump * 0.2;
    const lt = lump * smooth(0.55, 0.85, vnoise(x * 0.16 + 30.2, y * 0.16 - 0.4)) * 0.5;
    R += 120 * lt * 0.3;
    G += 80 * lt * 0.3;
    B += 60 * lt * 0.3;
    // the bounce of the crest's glow under it, on the face just below the tuck
    const bnc = smooth(OVER + 0.06, OVER + 0.12, s) * (1 - smooth(0.5, 0.62, s)) * 0.4;
    R += 200 * bnc;
    G += 60 * bnc;
    B += 20 * bnc;
    // the lip's thin hot edge
    const edge = 1 - smooth(0.4, 2.6, d);
    R += 140 * edge;
    G += 110 * edge;
    B += 70 * edge;
    // bubbles of thick sauce on the face: a dark rim, a bright cap, a glint
    {
      const bi = Math.floor(x / 22);
      const bj = Math.floor(y / 22);
      if (hash(bi + 77, bj) > 0.84 && s > 0.36) {
        const bx = bi * 22 + 5 + hash(bi, bj + 3) * 12;
        const by = bj * 22 + 5 + hash(bi + 5, bj) * 12;
        const br = 2 + hash(bi, bj + 7) * 3;
        const bd = Math.hypot(x - bx, (y - by) * 1.3);
        if (bd < br + 0.8) {
          const rimB = smooth(br - 0.8, br, bd) * (1 - smooth(br, br + 0.8, bd));
          const cap = 1 - smooth(0, br, bd);
          R = R * (1 - rimB * 0.6) + 255 * cap * 0.25;
          G = G * (1 - rimB * 0.6) + 120 * cap * 0.25;
          B = B * (1 - rimB * 0.6) + 80 * cap * 0.25;
          const gl = 1 - smooth(0, br * 0.35, Math.hypot(x - bx + br * 0.35, y - by + br * 0.35));
          R += 255 * gl;
          G += 230 * gl;
          B += 210 * gl;
        }
      }
    }
    // herb flecks: little dark-green flakes scattered through it
    const ci = Math.floor(x / 8);
    const cj = Math.floor(y / 8);
    const hh = hash(ci + 400, cj);
    if (hh > 0.85 && s > 0.06) {
      const fx = ci * 8 + 2 + hash(ci, cj + 9) * 4;
      const fy = cj * 8 + 2 + hash(ci + 3, cj) * 4;
      const ang = hash(ci, cj + 20) * Math.PI;
      const ux = (x - fx) * Math.cos(ang) + (y - fy) * Math.sin(ang);
      const uy = -(x - fx) * Math.sin(ang) + (y - fy) * Math.cos(ang);
      const f = 1 - smooth(0.75, 1.05, Math.hypot(ux / 3.8, uy / 1.6));
      if (f > 0) {
        const hc = lerp3(hex('#1e4a12'), hex('#78b038'), hash(ci, cj + 33) * 0.6 + thin * 0.4);
        R = R * (1 - f) + hc[0] * f;
        G = G * (1 - f) + hc[1] * f;
        B = B * (1 - f) + hc[2] * f;
      }
    }
    // its sides against the walls: darker
    const side = Math.min(x - wl, wr - x);
    const sd = 1 - smooth(-4, 24, side);
    R *= 1 - sd * 0.45;
    G *= 1 - sd * 0.45;
    B *= 1 - sd * 0.4;
    // the ink line at the crest and the foot
    const ink = Math.max(1 - smooth(-1.2, 0, d), smooth(foot - 0.5, foot + 1.2, y));
    o[0] = tone(R * (1 - ink) + 10 * ink);
    o[1] = tone(G * (1 - ink) + 4 * ink);
    o[2] = tone(B * (1 - ink) + 6 * ink);
    o[3] = a * sat(d + 1.5) * (1 - smooth(foot + 0.5, foot + 1.5, y));
  };
}

/** The mass of sauce surging through the gap, pixel by pixel: a broad glossy column bulging towards us, its middle
 *  thick and deep red, its edges thin and glowing with the light behind, a rounded top pushing out of the gap, the
 *  lantern's long glint down its left side, herb flecks carried in it. */
function massPx(top: number, bot: number): (x: number, y: number, o: Float32Array) => void {
  return (x, y, o) => {
    const hw = gapW(y) - 1;
    const u = (x - 290) / hw;
    // its rounded top: a dome pushing out of the gap
    const dome = top + 6 - Math.sqrt(Math.max(0, 1 - u * u)) * 6;
    if (Math.abs(u) > 1 || y < dome || y > bot) return;
    const nz = Math.sqrt(Math.max(0, 1 - u * u));
    const thinE = Math.pow(Math.abs(u), 3) + Math.exp(-(y - dome) / 6) * 0.6;
    let c = lerp3(hex('#5a0608'), hex('#b8160e'), 0.5 + 0.5 * nz * (0.6 + 0.4 * fbm(x * 0.08, y * 0.02, 3)));
    c = lerp3(c, hex('#ff5a1e'), sat(thinE * 1.2));
    c = lerp3(c, hex('#ffc488'), sat(thinE - 0.6) * 1.4);
    const glint = Math.exp(-(((u + 0.45) / 0.09) ** 2)) * (0.6 + 0.4 * vnoise(y * 0.1, 3));
    const sheen = Math.exp(-(((u + 0.3) / 0.3) ** 2)) * 0.25;
    let R = c[0] + 255 * (glint + sheen);
    let G = c[1] + 225 * glint + 120 * sheen;
    let B = c[2] + 190 * glint + 80 * sheen;
    const ci = Math.floor(x / 7);
    const cj = Math.floor(y / 7);
    if (hash(ci + 500, cj) > 0.85) {
      const fx = ci * 7 + 2 + hash(ci, cj + 9) * 3;
      const fy = cj * 7 + 2 + hash(ci + 3, cj) * 3;
      const f = 1 - smooth(0.75, 1.05, Math.hypot((x - fx) / 2.6, (y - fy) / 1.1));
      if (f > 0) {
        R = R * (1 - f) + 40 * f;
        G = G * (1 - f) + 100 * f;
        B = B * (1 - f) + 30 * f;
      }
    }
    const ink = Math.max(smooth(0.93, 1, Math.abs(u)), 1 - smooth(0, 1.2, y - dome));
    o[0] = tone(R * (1 - ink) + 10 * ink);
    o[1] = tone(G * (1 - ink) + 4 * ink);
    o[2] = tone(B * (1 - ink) + 6 * ink);
    o[3] = 1;
  };
}

/** The burst through the gap: the mass of sauce pouring down it into the wave (the crest sprite). */
function jet(ctx: Ctx): void {
  const top = GT + 4;
  const bot = crestY(290) + 8;
  pixels(ctx, { x: 290 - gapW(bot) - 2, y: top - 8, w: gapW(bot) * 2 + 4, h: bot - top + 10 }, massPx(top, bot), 2);
}

/** The crown of spray thrown up where the sauce breaks through at the gap's top (the world: it rises above the crest
 *  sprite's box). */
function crown(ctx: Ctx): void {
  const top = GT + 4;
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i / 7 - 0.5) * 2.6 + (hash(i, 81) - 0.5) * 0.6;
    const r = 8 + hash(i, 82) * 30;
    drop(ctx, 290 + Math.cos(a) * r, top - 2 + Math.sin(a) * r * 0.8, 1.6 + hash(i, 83) * 1.8, Math.cos(a), Math.sin(a), 2);
  }
}

/** The lip's curl along the crest: a crisp curling edge rolling forward, its underside dark, its rim hot where the light
 *  comes through it; drips hanging off it. */
function lipCurl(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  const pts: [number, number][] = [];
  const [l0, r0] = wallX(GB);
  for (let x = l0 + 4; x <= r0 - 4; x += 3) pts.push([x, crestY(x)]);
  // the curl's dark underside, just under the crest
  ctx.strokeStyle = rgba('#200204', 0.7);
  ctx.lineWidth = 3;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + 7) : ctx.moveTo(x, y + 7)));
  ctx.stroke();
  // the curl itself: a rolled edge, bright through
  ctx.strokeStyle = '#ff7a3a';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + 3) : ctx.moveTo(x, y + 3)));
  ctx.stroke();
  ctx.strokeStyle = '#ffd8a0';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + 1.5) : ctx.moveTo(x, y + 1.5)));
  ctx.stroke();
  // the overhang's edge: the falling lip's lower rim in shadow, drips hanging off it into the barrel
  const ov: [number, number][] = [];
  for (let x = l0 + 10; x <= r0 - 10; x += 2) ov.push([x, overY(x)]);
  ctx.strokeStyle = rgba('#1a0204', 0.5);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ov.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + 2) : ctx.moveTo(x, y + 2)));
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const x = l0 + 40 + ((r0 - l0 - 80) * (i + hash(i, 14) * 0.8)) / 8;
    const y = overY(x) - 1;
    const len = 6 + hash(i, 15) ** 1.5 * 16;
    const w = 2.4 + hash(i, 16) * 2;
    // a teardrop: a broad root, a thin neck, a round bulb
    const p = new Path2D();
    p.moveTo(x - w * 1.6, y);
    p.quadraticCurveTo(x - w * 0.35, y + 2, x - w * 0.35, y + len * 0.55);
    p.quadraticCurveTo(x - w * 0.4, y + len - w * 1.2, x - w, y + len);
    p.arc(x, y + len, w, Math.PI, 0, true);
    p.quadraticCurveTo(x + w * 0.4, y + len - w * 1.2, x + w * 0.35, y + len * 0.55);
    p.quadraticCurveTo(x + w * 0.35, y + 2, x + w * 1.6, y);
    p.closePath();
    const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
    g.addColorStop(0, '#d83a18');
    g.addColorStop(1, '#5a0606');
    ctx.fillStyle = g;
    ctx.fill(p);
    ctx.strokeStyle = rgba(INK, 0.8);
    ctx.lineWidth = 0.8;
    ctx.stroke(p);
    ctx.fillStyle = '#ffe8d0';
    ctx.beginPath();
    ctx.arc(x - w * 0.35, y + len - w * 0.2, Math.max(0.6, w * 0.3), 0, TAU);
    ctx.fill();
  }
  // curling tongues along it: little hooks of sauce rolling over towards us
  for (let i = 0; i < 11; i++) {
    const x = l0 + 24 + ((r0 - l0 - 48) * (i + hash(i, 4) * 0.7)) / 11;
    const y = crestY(x);
    const s = i === 3 || i === 6 ? 15 : 6 + hash(i, 5) * 7;
    const p = new Path2D();
    p.moveTo(x - s, y + 2);
    p.quadraticCurveTo(x - s * 0.2, y - s * 0.9, x + s * 0.7, y - s * 0.2);
    p.quadraticCurveTo(x + s, y + s * 0.6, x + s * 0.3, y + s * 0.9);
    p.quadraticCurveTo(x + s * 0.4, y + s * 0.2, x - s * 0.1, y + 1);
    p.closePath();
    const g = ctx.createLinearGradient(x, y - s, x, y + s);
    g.addColorStop(0, '#ffb070');
    g.addColorStop(0.5, '#e8401a');
    g.addColorStop(1, '#5a0606');
    ctx.fillStyle = g;
    ctx.fill(p);
    ctx.strokeStyle = rgba(INK, 0.85);
    ctx.lineWidth = 1;
    ctx.stroke(p);
    ctx.strokeStyle = rgba('#fff0d0', 0.8);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x - s * 0.7, y - 0.5);
    ctx.quadraticCurveTo(x - s * 0.1, y - s * 0.75, x + s * 0.6, y - s * 0.15);
    ctx.stroke();
  }
  ctx.restore();
}

/** A drop of sauce in flight: glossy red, a dark rim, a hot glint, backlit at its far edge; `str` its stretch along its
 *  flight (dx, dy). */
function drop(ctx: Ctx, x: number, y: number, r: number, dx: number, dy: number, str = 1.6): void {
  const a = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  const p = new Path2D();
  p.ellipse(0, 0, r * str, r, 0, 0, TAU);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * str);
  g.addColorStop(0, '#e83a18');
  g.addColorStop(0.7, '#9a100a');
  g.addColorStop(1, '#4a0406');
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(0.8, r * 0.22);
  ctx.stroke(p);
  // the backlight through its thin far edge
  ctx.strokeStyle = rgba('#ff8a4a', 0.8);
  ctx.lineWidth = Math.max(0.7, r * 0.25);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * str * 0.82, r * 0.8, 0, -Math.PI * 0.85, -Math.PI * 0.15);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#fff4e0';
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.35, Math.max(0.7, r * 0.28), 0, TAU);
  ctx.fill();
}

/** The still's spray: drops flung off the crest and out of the gap, flying up and out and towards us. */
const SPRAY: [number, number, number, number, number][] = [
  [262, 70, 3.2, -1, -1],
  [318, 66, 2.8, 1, -1],
  [240, 52, 2.2, -1, -0.6],
  [344, 50, 2.4, 1, -0.6],
  [150, 112, 3.6, -1, -0.4],
  [432, 116, 3.4, 1, -0.4],
  [118, 140, 4.6, -1, 0.1],
  [466, 146, 4.2, 1, 0.1],
  [200, 82, 2.6, -0.8, -1],
  [380, 86, 2.4, 0.8, -1],
  [96, 104, 2.4, -1, -0.5],
  [490, 98, 2.2, 1, -0.5],
  [226, 42, 4, -1, -1.2],
  [356, 42, 3.6, 1, -1.2],
  [196, 58, 4.4, -1, -0.8],
  [392, 60, 4.2, 1, -0.7],
  [248, 40, 3, -0.6, -1],
  [330, 38, 2.8, 0.6, -1],
];
/** The drop the beat flings, baked once alone (flying along +x; the beat turns and scales it): the biggest it draws. */
const BD = { x: 530, y: 280, r: 4.8 };

/** The drops already landed on the floor in front of the wave: splats with their rims and glints. */
const SPLATS: [number, number, number][] = [
  [150, 272, 6],
  [420, 280, 7],
  [258, 288, 5],
  [340, 266, 4],
];

function splat(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.save();
  const p = new Path2D();
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * TAU;
    const rr = r * (1 + 0.35 * (hash(i, x) - 0.5) + (i % 3 === 0 ? 0.3 : 0));
    if (i) p.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.4);
    else p.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.4);
  }
  p.closePath();
  ctx.fillStyle = '#6a0808';
  ctx.fill(p);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke(p);
  ctx.fillStyle = rgba('#ff7040', 0.7);
  ctx.beginPath();
  ctx.ellipse(x - r * 0.2, y - r * 0.12, r * 0.4, r * 0.12, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ——— the picture ———

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, lockPx);
  // the glow behind the gates: over the gates' top into the sky, and on everything near them
  L.bloom(ctx, 0.8, 90);
  gap(ctx);
  beams(ctx);
  leaf(ctx, -1, 'outer');
  leaf(ctx, 1, 'outer');
  lantern(ctx);
  L.surround(ctx, 0.5);
  for (const [x, y, r] of SPLATS) splat(ctx, x, y, r);
  // the wave's lower face and foot, its contact on the floor
  L.contact(ctx, 290, FOOT + 6, 240, 10, 1);
  pixels(ctx, { x: 30, y: SEAM - 2, w: 500, h: FOOT - SEAM + 12 }, wavePx('face'), 2);
}

function crest(ctx: Ctx): void {
  jet(ctx);
  pixels(ctx, CREST_BOX, wavePx('crest'), 2);
  lipCurl(ctx);
}

/** The still's drops in the air (still-only sprites: live, the ambient keeps them flying): the crown thrown up at the
 *  gap's top, and the spray flung off the crest. */
function spray(ctx: Ctx): void {
  for (const [x, y, r, dx, dy] of SPRAY) drop(ctx, x, y, r, dx, dy, r > 3.5 ? 2.2 : 1.6);
}
const CROWN_BOX = { x: 246, y: 0, w: 90, h: 44 };
const SPRAY_BOX = { x: 86, y: 30, w: 418, h: 122 };

const CREST_BOX = { x: 50, y: GT, w: 460, h: SEAM - GT + 26 };
const LEAF_L = { x: 290 - GAP0 - MITRE - 2, y: GT - 16, w: MITRE + 6, h: GB - GT + 18 };
const LEAF_R = { x: 290 + GAP0 - 3, y: GT - 16, w: MITRE + 6, h: GB - GT + 18 };

export const SAUCEFLOOD_CARD: CardSceneSpec = {
  id: 'sauceflood',
  frame: 'window',
  motion: 'idle',
  focus: { x: 290, y: 150, r: 110 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'crown', motion: 'sprite', stillOnly: true, box: CROWN_BOX, draw: (ctx) => crown(ctx) },
    { id: 'leafL', motion: 'sprite', box: LEAF_L, draw: (ctx) => leaf(ctx, -1, 'inner') },
    { id: 'leafR', motion: 'sprite', box: LEAF_R, draw: (ctx) => leaf(ctx, 1, 'inner') },
    // the beat's spray drop, baked once (only the beat draws it)
    { id: 'bdrop', motion: 'sprite', liveOnly: true, box: { x: BD.x - 10, y: BD.y - 7, w: 20, h: 14 }, draw: (ctx) => drop(ctx, BD.x, BD.y, BD.r, 1, 0) },
    { id: 'crest', motion: 'sprite', box: CREST_BOX, draw: (ctx) => crest(ctx) },
    { id: 'spray', motion: 'sprite', stillOnly: true, box: SPRAY_BOX, draw: (ctx) => spray(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.15, cool: 0.3, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.45),
};

// ——— the ambient: what keeps moving between the surges (loops never pause) ———

/** A fixed hash of (i, j) in 0…1 (the ambient never draws crand: the same every loop). */
const h01 = (i: number, j: number): number => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** The wave's foot at x (where its face meets the floor). */
const footAt = (x: number): number => FOOT + 5 * Math.sin(x * 0.05) + 3 * Math.sin(x * 0.13 + 1);
/** Glossy runs sliding down the wave's face, following its drapes: where across, how many times a loop, when. */
const RUNS = Array.from({ length: 34 }, (_, i) => {
  const [l, r] = wallX(SEAM + 30);
  return { x: l + 14 + ((i + h01(i, 1) * 0.8) / 34) * (r - l - 28), n: 1 + Math.floor(h01(i, 2) * 2), ph: h01(i, 3), len: 10 + h01(i, 4) * 12 };
});
/** Highlights pouring down the jet through the gap (on the crest sprite: they follow its heave and surge). */
const POUR = Array.from({ length: 9 }, (_, i) => ({ f: (i / 8 - 0.5) * 1.5, n: 3 + (i % 2), ph: h01(i, 11) }));
/** Drops flung off the crest: where along it each leaves, its heading out and up, its size, and when (once a loop). */
const FLING = Array.from({ length: 16 }, (_, i) => {
  const x = 110 + ((i + h01(i, 21) * 0.7) / 16) * 360;
  const side = Math.sign(x - 290) || 1;
  return { x, vx: (x - 290) * (0.35 + 0.3 * h01(i, 22)) + side * 20, vy: -(70 + 60 * h01(i, 23)), r: 2.2 + h01(i, 24) * 2.4, ph: h01(i, 25) };
});
/** The crown's drops, thrown up out of the gap's top and falling back into it. */
const CROWN = Array.from({ length: 10 }, (_, i) => ({ vx: (h01(i, 31) - 0.5) * 70, vy: -(50 + 40 * h01(i, 32)), r: 1.6 + h01(i, 33) * 2, n: 2, ph: h01(i, 34) }));
/** The gate leaves' tops (their walkway rails): the crown's drops show above them, or in the gap between them. */
const LEAF_TOP = GT - 16;

/** The ambient: the sauce keeps pouring. Highlights run down the jet through the gap and glossy runs slide down the
 *  wave's face; the crest heaves; drops keep flying off it, and up out of the gap's top and back; the lantern
 *  flickers. The surge rides on top. */
function saucefloodAmbient(k: CardLive): RareAmbient {
  const cr = k.sprite('crest');
  const bd = k.image('bdrop');
  const runs = k.calm ? RUNS.slice(0, 12) : RUNS;
  const fling = k.calm ? FLING.slice(0, 6) : FLING;
  /** A point on the crest sprite (its box's own units) where it is drawn now. */
  const onCrest = (x: number, y: number): [number, number] => [290 + (x - 290) * cr.scaleX, SEAM + 20 + (y - SEAM - 20) * cr.scaleY];
  /** A drop (the beat's baked one) at x, y, r across, flying along (vx, vy). */
  const drop1 = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, vx: number, vy: number, a: number): void => {
    const sc = r / BD.r;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(vy, vx));
    ctx.scale(sc, sc);
    ctx.drawImage(bd.img, bd.box.x - BD.x, bd.box.y - BD.y, bd.box.w, bd.box.h);
    ctx.restore();
  };
  return {
    update(p) {
      // the crest heaves as the sauce shoves on behind it (added to the surge, which sets its scale outright)
      cr.scaleY += 0.018 * Math.sin(TAU * 2 * p) + 0.008 * Math.sin(TAU * 5 * p + 0.6);
      cr.scaleX += 0.005 * Math.sin(TAU * 2 * p + 1.1);
    },
    draw(ctx, p) {
      ctx.save();
      // the lantern flickers
      const fl = 0.55 + 0.25 * Math.sin(TAU * 5 * p) + 0.12 * Math.sin(TAU * 13 * p + 1.7) + 0.08 * Math.sin(TAU * 23 * p + 0.4);
      glowFast(ctx, LAMP.x, LAMP.y + 2, 90, '#ff9a3a', 0.1 * fl);
      glowFast(ctx, LAMP.x, LAMP.y + 2, 26, '#ffd088', 0.28 * fl);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      // the runs down the face
      for (const r of runs) {
        const q = (((r.n * p + r.ph) % 1) + 1) % 1;
        const top = SEAM + 26;
        const bot = footAt(r.x) - 8;
        const y = top + q * (bot - top);
        const x = r.x + 3 * Math.sin(y * 0.09 + r.x * 0.05);
        const a = 0.65 * Math.sin(Math.PI * q);
        const g = ctx.createLinearGradient(x, y - r.len, x, y);
        g.addColorStop(0, rgba('#ff7a48', 0));
        g.addColorStop(1, rgba('#ffb890', a));
        ctx.strokeStyle = g;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(r.x + 3 * Math.sin((y - r.len) * 0.09 + r.x * 0.05), y - r.len);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      // the highlights pouring down the jet
      const jTop = GT + 6;
      const jBot = crestY(290) + 6;
      for (const h of POUR) {
        const q = (((h.n * p + h.ph) % 1) + 1) % 1;
        const y0 = jTop + q * (jBot - jTop);
        const [x, y] = onCrest(290 + h.f * gapW(y0) * 0.55, y0);
        const [, yb] = onCrest(0, y0 - 14);
        ctx.strokeStyle = rgba('#ffe0b0', 0.55 * Math.sin(Math.PI * q));
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x, yb);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      // drops flying off the crest, and falling
      for (const d of fling) {
        const q = (p + d.ph) % 1;
        const f = q / 0.7;
        if (f >= 1) continue;
        const t = f * 1.4;
        const [x0, y0] = onCrest(d.x, crestY(d.x) - 4);
        const x = x0 + d.vx * t;
        const y = y0 + d.vy * t + 110 * t * t;
        drop1(ctx, x, y, d.r * (1 + 0.3 * f), d.vx, d.vy + 220 * t, Math.min(1, f / 0.1) * (1 - Math.max(0, (f - 0.8) / 0.2)));
      }
      // the crown's drops up out of the gap and back
      for (const d of CROWN) {
        const q = (((d.n * p + d.ph) % 1) + 1) % 1;
        const t = q * 1.1;
        const x = 290 + d.vx * t;
        const y = GT + 2 + d.vy * t + 90 * t * t;
        if (y > LEAF_TOP && Math.abs(x - 290) > gapW(y) - d.r - 2) continue;
        drop1(ctx, x, y, d.r, d.vx, d.vy + 180 * t, Math.sin(Math.PI * q) ** 0.4);
      }
      ctx.restore();
    },
  };
}

/** The beat (0…1): the gates crack wider, the glow flares through the gap, the crest surges forward and up and spray
 *  flies off it, then it all settles back (the still). */
registerCardScene(
  SAUCEFLOOD_CARD,
  rareLive({
    loop: 5,
    at: 1.2,
    dur: 2.2,
    sprites: { leafL: 1, leafR: 1, crest: 1 },
    ambient: saucefloodAmbient,
    setup(k) {
      const lL = k.sprite('leafL');
      const lR = k.sprite('leafR');
      const cr = k.sprite('crest');
      const bd = k.image('bdrop');

      // pivoted low on the face, so the crest grows up past its box as it surges (sprites scale, they don't clip)
      cr.pivot = [290, SEAM + 20];
      return {
        beat(u) {
          const open = bump(u, 0.3);
          lL.x = -9 * open;
          lR.x = 9 * open;
          const s = bump(u, 0.4) + 0.25 * spring(u, 3);
          cr.scaleX = 1 + 0.05 * s;
          cr.scaleY = 1 + 0.28 * s;
        },
        draw(ctx, u) {
          const f = bump(u, 0.25);
          if (f > 0) {
            glowFast(ctx, 290, 70, 220, '#ff5a24', 0.55 * f);
            glowFast(ctx, 290, 54, 40, '#fff0d0', 0.8 * f);
          }
          // spray flung off the crest as it surges
          const q = (u - 0.25) / 0.6;
          if (q > 0 && q < 1) {
            ctx.save();
            ctx.globalAlpha = 1 - smooth(0.7, 1, q);
            for (let i = 0; i < 10; i++) {
              const x0 = 110 + i * 38;
              const vx = (x0 - 290) * 0.5;
              const x = x0 + vx * q;
              const y = crestY(x0) - 6 - 70 * q + 90 * q * q * (0.8 + (i % 3) * 0.2);
              const sc = (2.4 + (i % 4) * 0.8) / BD.r;
              ctx.save();
              ctx.translate(x, y);
              ctx.rotate(Math.atan2(-70 + 180 * q, vx));
              ctx.scale(sc, sc);
              ctx.drawImage(bd.img, bd.box.x - BD.x, bd.box.y - BD.y, bd.box.w, bd.box.h);
              ctx.restore();
            }
            ctx.restore();
          }
        },
      };
    },
  }),
);
