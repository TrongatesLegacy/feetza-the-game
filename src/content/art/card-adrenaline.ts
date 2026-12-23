// Adrenaline's card (Rare: a still and one idle beat; the feet budget re-gate's AD6, the heart; painted in Rare batch
// 24, 2026-12-17). The card charges the Peel Slam faster and gives double smacks, so: in an inventor's attic at night a
// big cartoon heart sits in a glass bell jar on a mahogany plinth, wired through the jar's brass terminal to a steel
// pizza peel leaning at the edge, and it pounds two beats at a time (thump-thump: the double smack), the jar's glass
// ringing with it, the peel's blade charged red; a small gauge beside the plinth reads FULL (the slam's charge), a red
// lamp lit. No foot.
//
// Lit with the kit's lighting pass (keyLight): the heart glowing red from within is the one light. The heart is painted
// pixel by pixel as a pillowed form (a hot core, crimson towards its edges, darker vessels, a wet gloss, an ink line);
// so is the bell jar's glass (a cylinder and a dome: thick edges catching the heart's light, the moonlit window and the
// heart's own glow in streaks, stronger at grazing angles), the plinth, the bench and the attic round it (rafters, a
// collar beam, boarded walls in deep blue shadow, a small round window with the moon's cool fill).
//
// Far to near: the attic, the bench, the plinth, the gauge, the peel and its lead, the jar's back wall, the heart's
// glow, the thump lines (still); the
// heart (a sprite that pounds); the jar's glass, its knob and collar (still, over the heart). Live: the flashes, the
// rings and the glass ringing (top).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, ambientMotes, rareLive } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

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
type Box = { x: number; y: number; w: number; h: number };

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…1, alpha 0…1); the result is laid over what's painted. */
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
      // a soft shoulder above 1, so hot colours roll towards white instead of clipping
      d[q] = 255 * tone(out[0]);
      d[q + 1] = 255 * tone(out[1]);
      d[q + 2] = 255 * tone(out[2]);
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

const tone = (v: number): number => (v < 0.8 ? Math.max(0, v) : 1 - 0.2 * Math.exp(-(v - 0.8) / 0.2));

// ——— the layout (card units) ———

/** The bell jar: its axis, its radius, where its dome meets the body (the dome's middle) and its foot on the plinth. */
const JAR = { x: 268, r: 72, dome: 118, foot: 230, ry: 12 };
/** The plinth: a mahogany drum, its top's middle, radii and height. */
const PL = { x: 268, y: 232, rx: 94, ry: 17, h: 24 };
/** The heart: its tip's place and its size (the shape's unit: lobes ±0.6, top 1.1). */
const HEART = { x: 268, tip: 206, s: 102 };
/** The heart's glowing middle: the one light. */
const HC = { x: HEART.x, y: HEART.tip - HEART.s * 0.62 };
/** The bench: its back edge (against the wall) and its front edge. */
const BENCH = { back: 212, front: 284 };
/** The round window in the gable (the moon's cool fill). */
const WIN = { x: 112, y: 104, r: 25 };
/** The terminal on the jar's top (a brass knob) and the peel on its stand at the right. */
const KNOB = { x: JAR.x, y: JAR.dome - JAR.r - 12, r: 9 };
const PEEL = { x: 400, y: 112, w: 76, h: 62, foot: 268, lean: 0.1 };
/** A point on the peel (as drawn upright) where it stands, leaning back against the roof. */
function onPeel(px: number, py: number): [number, number] {
  const c = Math.cos(PEEL.lean);
  const s = Math.sin(PEEL.lean);
  const dx = px - PEEL.x;
  const dy = py - PEEL.foot;
  return [PEEL.x + dx * c - dy * s, PEEL.foot + dx * s + dy * c];
}

/** The one light: the heart, red, glowing from within. */
const L = keyLight({ x: HC.x, y: HC.y, col: '#ff2a3c', reach: 230, dark: '#03050d', fill: '#1a2a58', hot: '#ffe2da', rimCol: '#ff7484' });

/** The heart's light on a point (falls off with distance; 1 at about the jar's wall). */
function heartLight(x: number, y: number): number {
  const d = Math.hypot(x - HC.x, (y - HC.y) * 1.1);
  return 1 / (1 + (d / 95) ** 2);
}
/** The moon's light through the window on a point (cool, faint). */
function moonLight(x: number, y: number): number {
  const d = Math.hypot(x - WIN.x - 30, y - WIN.y - 60);
  return 0.8 / (1 + (d / 120) ** 2);
}

const RED: RGB = [1, 0.16, 0.2];
const MOON: RGB = [0.42, 0.58, 1];

// ——— the heart: a cartoon heart, pillowed, glowing from within ———

/** The heart's 2D signed distance in its own unit (y up, the tip at 0): inigo quilez's heart. */
function sdHeart(px: number, py: number): number {
  const x = Math.abs(px);
  if (py + x > 1) return Math.hypot(x - 0.25, py - 0.75) - Math.SQRT2 / 4;
  const a = Math.hypot(x, py - 1);
  const m = 0.5 * Math.max(x + py, 0);
  const b = Math.hypot(x - m, py - m);
  return Math.min(a, b) * Math.sign(x - py);
}

/** The heart's height at (x, y) on the card (card units; 0 outside), and its inside distance (card units). */
function heartH(x: number, y: number): number {
  const px = (x - HEART.x) / HEART.s;
  const py = (HEART.tip - y) / HEART.s;
  const d = sdHeart(px, py);
  if (d >= 0) return 0;
  const s = sat(-d / 0.33);
  // a pillow: round at the edge, full in the middle; the lobes a touch fuller than the point
  const lobe = smooth(0.35, 0.95, py);
  return HEART.s * (0.3 + 0.08 * lobe) * Math.sqrt(1 - (1 - s) * (1 - s));
}

/** The heart pixel by pixel: its glow from inside (a hot core, crimson towards its edges), veins, gloss, an ink line. */
function heartPx(x: number, y: number, o: Float32Array): void {
  const px = (x - HEART.x) / HEART.s;
  const py = (HEART.tip - y) / HEART.s;
  const d = sdHeart(px, py) * HEART.s;
  if (d > 1.2) return;
  const cover = sat(0.6 - d);
  const h = heartH(x, y);
  const e = 0.8;
  let nx = -(heartH(x + e, y) - heartH(x - e, y)) / (2 * e);
  let ny = -(heartH(x, y + e) - heartH(x, y - e)) / (2 * e);
  let nz = 1;
  if (d > -1.5) {
    // the very edge: turned away from us
    const k = Math.hypot(nx, ny) || 1;
    nx = (nx / k) * 3;
    ny = (ny / k) * 3;
  }
  const nl = Math.hypot(nx, ny, nz);
  nx /= nl;
  ny /= nl;
  nz /= nl;
  // the glow from inside: strongest through the thickest part, a little below the middle of the lobes
  const core = Math.exp(-(((x - HC.x) / 34) ** 2 + ((y - HC.y - 8) / 30) ** 2));
  const thick = sat(h / (HEART.s * 0.36));
  const t = sat(0.05 + 0.6 * nz ** 2 * (0.35 + 0.65 * thick) + 0.45 * core);
  // crimson at the edge → red → hot scarlet → a coral core
  let r: number;
  let g: number;
  let b: number;
  if (t < 0.5) {
    const k = t / 0.5;
    r = 0.26 + (0.9 - 0.26) * k;
    g = 0.005 + (0.04 - 0.005) * k;
    b = 0.04 + (0.08 - 0.04) * k;
  } else if (t < 0.82) {
    const k = (t - 0.5) / 0.32;
    r = 0.9 + 0.2 * k;
    g = 0.04 + (0.2 - 0.04) * k;
    b = 0.08 + (0.12 - 0.08) * k;
  } else {
    const k = (t - 0.82) / 0.18;
    r = 1.1 + 0.1 * k;
    g = 0.2 + 0.28 * k;
    b = 0.12 + 0.16 * k;
  }
  // its form: the glow reads through the flesh more on the side towards us and the upper left (a soft terminator
  // towards the lower right, where it turns away)
  const form = 0.55 + 0.45 * Math.max(0, -nx * 0.45 - ny * 0.4 + nz * 0.8);
  r *= form;
  g *= form;
  b *= form;
  // the light inside: a hot heart under the skin, scarlet-gold, that makes it the brightest thing in the attic
  const glow = core * (0.75 + 0.25 * thick);
  r += glow * 0.55;
  g += glow * 0.3;
  b += glow * 0.14;
  // veins: darker vessels branching over it, the glow behind them, fading out towards the rim
  const vx = x * 0.06 + 3.1;
  const vy = y * 0.06 - 1.7;
  const v1 = 1 - Math.abs(fbm(vx, vy, 3) - 0.5) * 2;
  const v2 = 1 - Math.abs(fbm(vx * 2.1 + 7, vy * 2.1 + 2, 3) - 0.5) * 2;
  const vein = (smooth(0.93, 0.985, v1) * 0.4 + smooth(0.95, 0.99, v2) * 0.2) * smooth(-16, -5, -d) * (1 - core * 0.7);
  r *= 1 - vein * 0.55;
  g *= 1 - vein * 0.7;
  b *= 1 - vein * 0.4;
  // the cleft between the lobes and under them: a soft occlusion
  const cleft = Math.exp(-((px / 0.09) ** 2)) * smooth(0.75, 1.0, py);
  const ao = 1 - 0.5 * cleft;
  r *= ao;
  g *= ao;
  b *= ao;
  // the wet gloss: the jar's bright glass mirrored in it, from the upper left, broad and soft plus a sharp hot spot
  const hx = -0.42;
  const hy = -0.5;
  const hz = 0.76;
  const ndh = Math.max(0, nx * hx + ny * hy + nz * hz);
  const spec = ndh ** 9 * 0.3 + ndh ** 40 * 0.55 + ndh ** 260 * 1.4;
  // a second, cooler sheen on the lower right (the moon window's reflection, faint)
  const ndm = Math.max(0, nx * 0.55 + ny * 0.25 + nz * 0.8);
  const sheen = ndm ** 40 * 0.25;
  r += spec + sheen * 0.6;
  g += spec * 0.92 + sheen * 0.75;
  b += spec * 0.9 + sheen;
  // the ink line round it, a dark maroon
  const ink = smooth(-2.4, -0.8, d);
  r = r * (1 - ink) + 0.16 * ink;
  g = g * (1 - ink) + 0.01 * ink;
  b = b * (1 - ink) + 0.04 * ink;
  o[0] = r;
  o[1] = g;
  o[2] = b;
  o[3] = cover;
}

const HEART_BOX: Box = { x: HEART.x - HEART.s * 0.62 - 4, y: HEART.tip - HEART.s * 1.12 - 4, w: HEART.s * 1.24 + 8, h: HEART.s * 1.12 + 8 };

/** The electrodes: two brass clips on the lobes' tops, their wires up to the terminal (in the heart's sprite). */
const CLIPS: [number, number][] = [
  [HEART.x - HEART.s * 0.28, HEART.tip - HEART.s * 1.07],
  [HEART.x + HEART.s * 0.3, HEART.tip - HEART.s * 1.06],
];

function clip(ctx: Ctx, x: number, y: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  // jaws: two brass blades biting the heart, a spring between
  const g = ctx.createLinearGradient(-5, 0, 5, 0);
  g.addColorStop(0, '#5a3410');
  g.addColorStop(0.45, '#ffcf70');
  g.addColorStop(1, '#8a5418');
  ctx.fillStyle = g;
  ctx.strokeStyle = '#2a1404';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-5, -9);
  ctx.lineTo(5, -9);
  ctx.lineTo(3.5, 4);
  ctx.lineTo(-3.5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // teeth
  ctx.fillStyle = '#ffe2a0';
  for (let i = -2; i <= 2; i++) ctx.fillRect(i * 1.4 - 0.4, 3, 0.8, 2);
  ctx.restore();
}

function heart(ctx: Ctx): void {
  pixels(ctx, HEART_BOX, heartPx);
  for (const [i, [x, y]] of CLIPS.entries()) clip(ctx, x, y + 6, i ? 0.25 : -0.25);
}

/** The wires inside the jar: from the clips up to the knob's stem under the dome (behind the heart's clips). */
function innerWires(ctx: Ctx): void {
  const top: [number, number] = [KNOB.x, JAR.dome - JAR.r + 3];
  for (const [i, [x, y]] of CLIPS.entries()) {
    ctx.save();
    ctx.lineCap = 'round';
    const col = i ? '#c42a1a' : '#2a2a34';
    const mx = (x + top[0]) / 2 + (i ? 12 : -12);
    const my = (y + top[1]) / 2 - 4;
    ctx.strokeStyle = '#140608';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(mx, my, top[0] + (i ? 2 : -2), top[1]);
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // the heart's light along the wire's underside
    ctx.strokeStyle = rgba('#ff8a8a', 0.55);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y + 0.8);
    ctx.quadraticCurveTo(mx, my + 0.8, top[0] + (i ? 2 : -2), top[1] + 0.8);
    ctx.stroke();
    ctx.restore();
  }
}

// ——— the bell jar's glass ———

/** Inside the jar's outline? Its normal there (towards us) and how far in from the edge (card units). */
function jarAt(x: number, y: number, n: [number, number, number]): number {
  const dx = x - JAR.x;
  if (y < JAR.dome) {
    const dy = y - JAR.dome;
    const rr = Math.hypot(dx, dy);
    if (rr > JAR.r + 1) return -1;
    n[0] = dx / JAR.r;
    n[1] = dy / JAR.r;
    n[2] = Math.sqrt(Math.max(0, 1 - n[0] * n[0] - n[1] * n[1]));
    return JAR.r - rr;
  }
  const ax = Math.abs(dx);
  if (ax > JAR.r + 1) return -1;
  const bottom = JAR.foot + JAR.ry * Math.sqrt(Math.max(0, 1 - (dx / JAR.r) ** 2));
  if (y > bottom) return -1;
  n[0] = dx / JAR.r;
  n[1] = 0;
  n[2] = Math.sqrt(Math.max(0, 1 - n[0] * n[0]));
  return JAR.r - ax;
}

/** The jar's front glass (plain alpha over the heart): thick edges lit by the heart, the window and the heart's glow
 *  in streaks, a Fresnel sheen at grazing angles. */
function glassFrontPx(x: number, y: number, o: Float32Array): void {
  const n: [number, number, number] = [0, 0, 0];
  const e = jarAt(x, y, n);
  if (e < -0.5) return;
  const cover = sat(e + 0.5);
  const li = heartLight(x, y);
  let r = 0;
  let g = 0;
  let b = 0;
  let a = 0;
  const add = (cr: number, cg: number, cb: number, ca: number) => {
    // laid over: premultiplied colour and coverage
    r = r * (1 - ca) + cr * ca;
    g = g * (1 - ca) + cg * ca;
    b = b * (1 - ca) + cb * ca;
    a = a + ca * (1 - a);
  };
  const graze = 1 - n[2];
  // the Fresnel sheen: the room's dark blue mixed with the heart's red, stronger at grazing angles
  const fr = 0.04 + 0.96 * graze ** 4;
  add(0.3 + 0.9 * li, 0.18 + 0.12 * li, 0.32 + 0.1 * li, fr * 0.55);
  // the thick edge: the glass seen edge-on, a dark teal line with the heart's light caught on its inner side
  const edge = smooth(4.5, 0.5, e);
  const inner = Math.exp(-(((e - 4.2) / 1.6) ** 2));
  add(0.06, 0.12, 0.14, edge * 0.85);
  add(1.2 * li + 0.25, 0.32 * li + 0.12, 0.36 * li + 0.18, inner * (0.55 + 0.6 * li));
  // the moonlit window mirrored on the left: a tall soft streak and a thin crisp one (bent round the dome)
  const nx = n[0];
  const ny = n[1];
  const domeK = y < JAR.dome ? 1 : 0;
  const s1 = Math.exp(-(((nx + 0.56 + ny * 0.12) / 0.07) ** 2)) * (domeK ? smooth(-0.95, -0.55, ny) : 1);
  const s2 = Math.exp(-(((nx + 0.38 + ny * 0.1) / 0.022) ** 2)) * (domeK ? smooth(-0.8, -0.5, ny) : 1);
  const fadeDown = 1 - 0.55 * smooth(150, 236, y);
  add(0.78, 0.88, 1, (s1 * 0.32 + s2 * 0.5) * fadeDown);
  // on the dome: the window's curved highlight, a hot spot near the top left
  if (domeK) {
    const hx = -0.45;
    const hy = -0.62;
    const hz = 0.64;
    const nd = Math.max(0, nx * hx + ny * hy + n[2] * hz);
    add(0.9, 0.95, 1, nd ** 60 * 0.95);
    add(0.8, 0.88, 1, nd ** 12 * 0.18);
  }
  // the heart's own glow mirrored on the right: a warm red streak
  const s3 = Math.exp(-(((nx - 0.6) / 0.08) ** 2)) * (1 - domeK * smooth(-0.6, -0.95, ny));
  add(1.2, 0.36, 0.4, s3 * 0.34 * (0.5 + li));
  const s4 = Math.exp(-(((nx - 0.46) / 0.02) ** 2)) * (1 - domeK * smooth(-0.5, -0.9, ny));
  add(1.3, 0.6, 0.6, s4 * 0.4 * (0.4 + li));
  // a few faint seeds and a mould line in the old glass
  const seed = smooth(0.985, 0.995, hash(Math.floor(x * 0.5), Math.floor(y * 0.5)) * 0.3 + vnoise(x * 0.3, y * 0.3) * 0.7);
  add(0.9, 0.7, 0.7, seed * 0.25);
  if (a <= 0) return;
  o[0] = r / a;
  o[1] = g / a;
  o[2] = b / a;
  o[3] = a * cover;
}

/** The jar's back wall and inside (in the world, behind the heart): the room seen through glass a touch greyer, the
 *  heart's light caught on the inner back wall towards the edges, the glass's foot on the plinth. */
function glassBack(ctx: Ctx): void {
  const box: Box = { x: JAR.x - JAR.r - 2, y: JAR.dome - JAR.r - 2, w: JAR.r * 2 + 4, h: JAR.foot + JAR.ry - JAR.dome + JAR.r + 4 };
  pixels(ctx, box, (x, y, o) => {
    const n: [number, number, number] = [0, 0, 0];
    const e = jarAt(x, y, n);
    if (e < -0.5) return;
    const li = heartLight(x, y);
    const graze = 1 - n[2];
    // the back wall's inner face: the heart's light bounced back towards us, strongest where we look along the glass
    const k = graze ** 2.2 * 0.5 + Math.exp(-(((e - 2.5) / 2) ** 2)) * 0.4;
    o[0] = 1.1 * li + 0.12;
    o[1] = 0.25 * li + 0.06;
    o[2] = 0.3 * li + 0.12;
    o[3] = sat(k * (0.4 + li)) * sat(e + 0.5);
  });
}

// ——— the plinth, the bench, the attic ———

/** The attic behind and the bench, pixel by pixel: boarded gable wall, two roof slopes with their rafters, a collar
 *  beam, the round window; the bench's planks; everything lit by the heart (red, falling off) and the moon (cool). */
function room(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, (x, y, o) => {
    const lm = moonLight(x, y);
    let c: RGB;
    let lit = 1;
    if (y > BENCH.back) {
      if (y > BENCH.front) {
        // the bench's front edge: dark oak, its top lip catching the light
        const lip = smooth(BENCH.front + 3, BENCH.front, y);
        c = [0.16, 0.09, 0.05];
        lit = 0.5 + lip * 1.4;
      } else {
        // the bench top: planks along it, foreshortened, the grain running across
        const v = (y - BENCH.back) / (BENCH.front - BENCH.back);
        const z = 1 / (0.25 + v);
        const seam = Math.abs(((z * 3.2) % 1) - 0.5) > 0.47;
        const grain = fbm(x * 0.03 * (0.6 + v), z * 5, 4);
        c = [0.3 + grain * 0.12, 0.17 + grain * 0.07, 0.09 + grain * 0.04];
        if (seam) c = [0.08, 0.04, 0.03];
        // stains and scorch marks: an inventor's bench
        const stain = smooth(0.6, 0.75, fbm(x * 0.02 + 9, y * 0.06, 3));
        c = [c[0] * (1 - stain * 0.4), c[1] * (1 - stain * 0.45), c[2] * (1 - stain * 0.4)];
        lit = 1.3 + 1.2 * v;
      }
    } else {
      const sl = 232 - x * 1.25; // the left slope's edge
      const sr = 232 - (W - x) * 1.25;
      const slopeL = y < sl;
      const slopeR = y < sr;
      const collar = y > 14 && y < 32 && x > 40 && x < W - 40;
      if (collar) {
        // the collar beam across the roof: a squared timber, its underside towards the heart
        const under = smooth(26, 31, y);
        const gr = fbm(x * 0.05, y * 0.3, 3);
        c = [0.28 + gr * 0.1, 0.17 + gr * 0.05, 0.1];
        lit = 0.7 + under * 1.6;
        if (y < 16 || y > 30.5) lit *= 0.4;
      } else if (slopeL || slopeR) {
        // the roof's underside: boards along the slope, the rafter at its foot thick and catching the light
        const dist = slopeL ? (sl - y) / 1.6 : (sr - y) / 1.6;
        const rafter = dist < 14;
        const along = slopeL ? x * 0.78 - y * 0.62 : (W - x) * 0.78 - y * 0.62;
        if (rafter) {
          const face = smooth(0, 4, dist) * (1 - smooth(10, 14, dist));
          const gr = fbm(along * 0.06, dist * 0.2, 3);
          c = [0.3 + gr * 0.1, 0.18 + gr * 0.06, 0.1];
          lit = 0.5 + face * 1.3 * (1 - dist / 20);
          if (dist < 1.2 || dist > 13) lit *= 0.3;
        } else {
          const board = Math.abs(((dist / 13) % 1) - 0.5) > 0.46;
          const gr = fbm(along * 0.04, dist * 0.1, 3);
          c = board ? [0.05, 0.035, 0.04] : [0.18 + gr * 0.08, 0.12 + gr * 0.05, 0.1 + gr * 0.04];
          lit = 0.6;
        }
      } else {
        // the gable wall: vertical boards, their joints dark, the grain long
        const bw = 23;
        const fx = (x + 7) / bw;
        const bi = Math.floor(fx);
        const joint = Math.abs((fx % 1) - 0.5) > 0.46;
        const gr = fbm(x * 0.12, y * 0.012 + bi * 3.3, 4);
        const streak = fbm(x * 0.5, y * 0.02 + bi, 2);
        const tone0 = (0.75 + hash(bi, 3) * 0.5) * (0.8 + 0.4 * streak);
        c = joint ? [0.03, 0.025, 0.035] : [(0.13 + gr * 0.14) * tone0, (0.1 + gr * 0.09) * tone0, (0.1 + gr * 0.08) * tone0];
        // knots
        const kn = Math.hypot(x - (bi * bw + hash(bi, 9) * bw), (y - hash(bi, 11) * 220) * 0.6);
        if (kn < 3.5) c = [c[0] * 0.55, c[1] * 0.5, c[2] * 0.5];
        // the round window: a frame, cross bars, panes of moonlit night
        const wd = Math.hypot(x - WIN.x, y - WIN.y);
        if (wd < WIN.r + 5) {
          if (wd > WIN.r) {
            c = [0.24, 0.15, 0.09];
            lit = 0.8 + 0.6 * smooth(WIN.r + 5, WIN.r, wd);
          } else if (Math.abs(x - WIN.x) < 1.8 || Math.abs(y - WIN.y) < 1.8) {
            c = [0.12, 0.08, 0.06];
            lit = 0.7;
          } else {
            // the night outside: deep blue, brighter towards the moon's side, a few stars
            const k = smooth(WIN.r, 0, Math.hypot(x - WIN.x + 10, y - WIN.y + 10));
            const star = hash(Math.floor(x * 1.5), Math.floor(y * 1.5)) > 0.992 ? 0.7 : 0;
            o[0] = 0.16 + 0.22 * k + star;
            o[1] = 0.24 + 0.3 * k + star;
            o[2] = 0.48 + 0.4 * k + star;
            o[3] = 1;
            return;
          }
        }
      }
    }
    // lit: the heart's red falling off, the moon's cool fill, a deep blue ambient
    const amb: RGB = [0.3, 0.42, 0.9];
    const dr = Math.hypot(x - HC.x, (y - HC.y) * 1.1);
    const kr = (1.9 / (1 + (dr / 62) ** 2.8)) * lit;
    const km = lm * lit;
    o[0] = c[0] * (amb[0] + RED[0] * kr + MOON[0] * km);
    o[1] = c[1] * (amb[1] + RED[1] * kr + MOON[1] * km) + c[1] * 0.08 * kr;
    o[2] = c[2] * (amb[2] + RED[2] * kr + MOON[2] * km);
    o[3] = 1;
  });
}

/** The plinth: a mahogany drum under the jar, a brass band round its top, its top lit hard by the heart above. */
function plinth(ctx: Ctx): void {
  const box: Box = { x: PL.x - PL.rx - 2, y: PL.y - PL.ry - 2, w: PL.rx * 2 + 4, h: PL.ry * 2 + PL.h + 4 };
  pixels(ctx, box, (x, y, o) => {
    const dx = (x - PL.x) / PL.rx;
    if (Math.abs(dx) > 1.01) return;
    const half = PL.ry * Math.sqrt(Math.max(0, 1 - dx * dx));
    const topIn = Math.abs(y - PL.y) < half;
    const sideIn = y >= PL.y && y <= PL.y + PL.h + half;
    if (!topIn && !sideIn) return;
    const cover = sat((1.005 - Math.abs(dx)) * PL.rx);
    const li = heartLight(x, y);
    let r: number;
    let g: number;
    let b: number;
    if (topIn) {
      // the top: polished mahogany, the heart's light in it and a bright pool under the jar
      const gr = fbm(x * 0.04, y * 0.2, 3);
      const base: RGB = [0.36 + gr * 0.1, 0.12 + gr * 0.04, 0.08];
      const edge = Math.abs(y - PL.y) / Math.max(1, half);
      const k = 1.3 * li + 0.4 * smooth(0.7, 1, edge) * li;
      r = base[0] * (0.12 + RED[0] * k);
      g = base[1] * (0.15 + RED[1] * k) + 0.02 * k;
      b = base[2] * (0.32 + RED[2] * k);
      // its rim: the brass band's top edge
      if (edge > 0.86) {
        const t = smooth(0.86, 0.96, edge);
        r = r * (1 - t) + (0.9 + li * 1.2) * t;
        g = g * (1 - t) + (0.5 + li * 0.4) * t;
        b = b * (1 - t) + (0.22 + li * 0.2) * t;
      }
    } else {
      // the side: a turned drum, a brass band at the top, mahogany below with a reeded moulding
      const sy = y - (PL.y + half);
      const nz = Math.sqrt(Math.max(0, 1 - dx * dx));
      const band = sy < 4.5;
      const lip = sy > PL.h - 3;
      if (band) {
        // brass: the heart's light from above along its top, the room's blue at its sides
        const top = smooth(4.5, 0, sy);
        const spec = Math.exp(-(((dx + 0.15) / 0.18) ** 2)) * 0.8;
        r = 0.28 + (0.9 + spec) * (0.4 + top) * li * 1.8;
        g = 0.18 + (0.45 + spec * 0.6) * (0.4 + top) * li * 1.4;
        b = 0.12 + (0.22 + spec * 0.4) * (0.4 + top) * li;
        r *= 0.4 + 0.6 * nz;
        g *= 0.4 + 0.6 * nz;
        b *= 0.4 + 0.6 * nz;
      } else {
        const gr = fbm(x * 0.05 + 4, y * 0.15, 3);
        const reed = 0.85 + 0.15 * Math.cos(dx * 60);
        const base: RGB = [0.3 + gr * 0.08, 0.1 + gr * 0.03, 0.07];
        // the side faces out: the heart above lights only its upper part, falling off downwards
        const k = li * (1.3 - sy / PL.h) * 0.9 * nz;
        r = base[0] * (0.14 + RED[0] * k) * reed;
        g = base[1] * (0.18 + RED[1] * k) * reed;
        b = base[2] * (0.4 + RED[2] * k) * reed;
        // a cool rim on its far edges (the room's blue)
        const rim = smooth(0.82, 0.98, Math.abs(dx)) * 0.12;
        r += rim * 0.3;
        g += rim * 0.45;
        b += rim;
        if (lip) {
          r *= 0.55;
          g *= 0.55;
          b *= 0.55;
        }
      }
    }
    o[0] = r;
    o[1] = g;
    o[2] = b;
    o[3] = cover;
  });
}

/** The gauge at the left of the plinth, on a brass post on the bench: its dial's needle hard over in the red at
 *  FULL, a red lamp lit beside it, a cable back to the plinth. */
const GAUGE = { x: 172, y: 224, r: 19, foot: 270 };
function gauge(ctx: Ctx): void {
  const { x, y, r, foot } = GAUGE;
  // the cable from the plinth's side to the post's foot
  ctx.save();
  ctx.strokeStyle = '#120808';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(PL.x - PL.rx + 6, PL.y + PL.ry + 12);
  ctx.quadraticCurveTo(x + 40, foot + 10, x + 4, foot - 1);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ff7070', 0.35);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
  L.contact(ctx, x, foot + 1, 14, 3.5, 0.7);
  L.lit(ctx, { x: x - 16, y: y, w: 32, h: foot - y + 6 }, (c) => {
    // the post and its turned foot
    const g = c.createLinearGradient(x - 3, 0, x + 3, 0);
    g.addColorStop(0, '#5a3410');
    g.addColorStop(0.45, '#e0a860');
    g.addColorStop(1, '#6a3c12');
    c.fillStyle = g;
    c.fillRect(x - 2.5, y, 5, foot - y);
    c.beginPath();
    c.ellipse(x, foot, 12, 3.5, 0, 0, TAU);
    c.fill();
    c.fillRect(x - 12, foot - 4, 24, 4);
    c.beginPath();
    c.ellipse(x, foot - 4, 12, 3.5, 0, 0, TAU);
    c.fillStyle = '#c08a48';
    c.fill();
  }, { rim: 0.8 });
  // the lamp: a red jewel on the bezel's shoulder, lit
  const lx = x - r - 3;
  const ly = y - r + 2;
  glowAt(ctx, lx, ly, 18, '#ff2a2a', 0.55);
  ctx.save();
  ctx.fillStyle = '#5a3410';
  ctx.beginPath();
  ctx.arc(lx, ly, 4.6, 0, TAU);
  ctx.fill();
  const lg = ctx.createRadialGradient(lx - 1, ly - 1, 0.5, lx, ly, 3.4);
  lg.addColorStop(0, '#fff0e0');
  lg.addColorStop(0.4, '#ff4a3a');
  lg.addColorStop(1, '#a00a10');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(lx, ly, 3.4, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.save();
  // the bezel
  const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  g.addColorStop(0, '#ffd27a');
  g.addColorStop(0.5, '#a0661c');
  g.addColorStop(1, '#3a2008');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r + 2.2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#1a0a04';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // the face: cream, lit pink by the heart, the red zone at the right
  const f = ctx.createRadialGradient(x - 2, y - 3, 1, x, y, r);
  f.addColorStop(0, '#fff2e8');
  f.addColorStop(1, '#c8988c');
  ctx.fillStyle = f;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#d0181c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, r - 3.2, -0.6, 0.4);
  ctx.stroke();
  ctx.strokeStyle = '#3a2a24';
  ctx.lineWidth = 0.6;
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI * 1.15 + (i / 6) * Math.PI * 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 1), y + Math.sin(a) * (r - 1));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  // the needle: hard over at FULL
  const na = 0.18;
  ctx.strokeStyle = '#1a0a08';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(na) * 2.5, y - Math.sin(na) * 2.5);
  ctx.lineTo(x + Math.cos(na) * (r - 1.5), y + Math.sin(na) * (r - 1.5));
  ctx.stroke();
  ctx.fillStyle = '#2a1a10';
  ctx.beginPath();
  ctx.arc(x, y, 1.6, 0, TAU);
  ctx.fill();
  // the glass's glint
  ctx.fillStyle = rgba('#ffffff', 0.5);
  ctx.beginPath();
  ctx.ellipse(x - 3.5, y - 4.5, 3, 1.3, -0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The cradle the heart sits in: a brass stem from the plinth and a cup round its tip. */
function cradle(ctx: Ctx): void {
  const x = HEART.x;
  ctx.save();
  const g = ctx.createLinearGradient(x - 5, 0, x + 5, 0);
  g.addColorStop(0, '#3a1c08');
  g.addColorStop(0.4, '#ffb070');
  g.addColorStop(1, '#5a2a0c');
  ctx.fillStyle = g;
  ctx.fillRect(x - 3.5, HEART.tip - 2, 7, PL.y - HEART.tip + 2);
  // its foot on the plinth: a turned boss
  ctx.beginPath();
  ctx.ellipse(x, PL.y + 1, 16, 4.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffcf90';
  ctx.beginPath();
  ctx.ellipse(x, PL.y - 0.5, 13, 3, 0, Math.PI, TAU);
  ctx.fill();
  // the cup: three prongs up round the tip
  ctx.strokeStyle = '#ffc070';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (const s of [-1, 0, 1]) {
    ctx.beginPath();
    ctx.moveTo(x, HEART.tip + 8);
    ctx.quadraticCurveTo(x + s * 12, HEART.tip + 4, x + s * 13, HEART.tip - 10);
    ctx.stroke();
  }
  ctx.restore();
  L.contact(ctx, x, PL.y + 1, 18, 4, 0.5);
}

/** The peel's blade: a broad paddle, its front edge gently rounded, square shoulders tapering into the handle. */
function bladePath(c: Ctx, p = 0): void {
  const { x, y, w, h } = PEEL;
  const top = y - h / 2 - p;
  const neck = y + h / 2 + p;
  const hw = w / 2 + p;
  c.beginPath();
  c.moveTo(x - 7, neck + 6);
  c.lineTo(x - 7, neck);
  c.quadraticCurveTo(x - hw, neck - 4, x - hw, neck - 16);
  c.lineTo(x - hw, top + 12);
  c.quadraticCurveTo(x - hw, top + 1, x - hw + 12, top);
  c.quadraticCurveTo(x, top - 4, x + hw - 12, top);
  c.quadraticCurveTo(x + hw, top + 1, x + hw, top + 12);
  c.lineTo(x + hw, neck - 16);
  c.quadraticCurveTo(x + hw, neck - 4, x + 7, neck);
  c.lineTo(x + 7, neck + 6);
}

/** The peel at the right, leaning back against the roof: a beech peel, the wire from the jar's terminal clipped to
 *  its blade, which is charged: its rim glowing red, little sparks crawling round it. */
function peel(ctx: Ctx): void {
  const { x, y, w, h, foot, lean } = PEEL;
  const neck = y + h / 2;
  const upright = (c: Ctx) => {
    c.translate(x, foot);
    c.rotate(lean);
    c.translate(-x, -foot);
  };
  L.contact(ctx, x + 2, foot + 1, 16, 4, 0.7);
  L.lit(ctx, { x: x - w / 2 - 8, y: y - h / 2 - 12, w: w + 2 * Math.sin(lean) * (foot - y) + 24, h: foot - y + h / 2 + 16 }, (c) => {
    c.save();
    upright(c);
    // the handle: turned beech, its end worn dark
    const hg = c.createLinearGradient(x - 5, 0, x + 5, 0);
    hg.addColorStop(0, '#6a4420');
    hg.addColorStop(0.45, '#e0b070');
    hg.addColorStop(1, '#5a3414');
    c.fillStyle = hg;
    c.beginPath();
    c.roundRect(x - 5.5, neck, 11, foot - neck, 5);
    c.fill();
    c.strokeStyle = '#2a1408';
    c.lineWidth = 1;
    c.stroke();
    // a hanging hole near its end
    c.fillStyle = '#140a06';
    c.beginPath();
    c.arc(x, foot - 12, 2, 0, TAU);
    c.fill();
    // the blade: brushed steel riveted to the handle, a dusting of flour
    const bg = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    bg.addColorStop(0, '#6a7280');
    bg.addColorStop(0.3, '#dce4f0');
    bg.addColorStop(0.55, '#a8b2c2');
    bg.addColorStop(1, '#5a6270');
    c.fillStyle = bg;
    bladePath(c);
    c.fill();
    c.save();
    bladePath(c);
    c.clip();
    c.strokeStyle = rgba('#ffffff', 0.12);
    c.lineWidth = 0.6;
    for (let i = 0; i < 26; i++) {
      const yy = y - h / 2 + i * 2.4;
      c.beginPath();
      c.moveTo(x - w / 2, yy);
      c.lineTo(x + w / 2, yy + 1);
      c.stroke();
    }
    for (let i = 0; i < 40; i++) {
      c.fillStyle = rgba('#f4ece0', 0.35 + hash(i, 21) * 0.4);
      c.beginPath();
      c.arc(x - w * 0.3 + hash(i, 22) * w * 0.7, y + h * 0.05 + hash(i, 23) * h * 0.35, 0.5 + hash(i, 24) * 1.1, 0, TAU);
      c.fill();
    }
    c.restore();
    // the rivets where the handle's tang meets the blade
    c.fillStyle = '#e8eef8';
    for (const dy of [-6, 2]) {
      c.beginPath();
      c.arc(x, y + h / 2 + dy, 1.6, 0, TAU);
      c.fill();
    }
    c.strokeStyle = '#1a1c24';
    c.lineWidth = 1.2;
    bladePath(c);
    c.stroke();
    c.restore();
  }, { rim: 0.8, shadeK: 0.95, a: 0.35 });
  // the moonlit window mirrored in the steel: the blade's own cool grey back over the heart's tint, a cool streak
  // down its left side
  ctx.save();
  ctx.translate(x, foot);
  ctx.rotate(lean);
  ctx.translate(-x, -foot);
  bladePath(ctx);
  ctx.clip();
  const cool = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  cool.addColorStop(0, rgba('#4a5464', 0.6));
  cool.addColorStop(0.3, rgba('#b8c6da', 0.6));
  cool.addColorStop(0.6, rgba('#7c889c', 0.6));
  cool.addColorStop(1, rgba('#3c4452', 0.6));
  ctx.fillStyle = cool;
  ctx.fillRect(x - w / 2 - 2, y - h / 2 - 6, w + 4, h + 12);
  const sh = ctx.createLinearGradient(x - w / 2, 0, x - w / 2 + 22, 0);
  sh.addColorStop(0, rgba('#c8dcff', 0));
  sh.addColorStop(0.5, rgba('#d8e6ff', 0.6));
  sh.addColorStop(1, rgba('#c8dcff', 0));
  ctx.fillStyle = sh;
  ctx.fillRect(x - w / 2, y - h / 2 - 4, 22, h + 8);
  const sp = ctx.createLinearGradient(x + 4, 0, x + 16, 0);
  sp.addColorStop(0, rgba('#ffffff', 0));
  sp.addColorStop(0.5, rgba('#ffffff', 0.5));
  sp.addColorStop(1, rgba('#ffffff', 0));
  ctx.fillStyle = sp;
  ctx.fillRect(x + 4, y - h / 2 - 4, 12, h + 8);
  ctx.restore();
  // the charge: the blade's rim glowing red, sparks crawling round it
  ctx.save();
  upright(ctx);
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ff3a4a', 0.6);
  ctx.lineWidth = 4.5;
  bladePath(ctx, 1);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff0f0', 0.85);
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
  const [bx, by] = onPeel(x, y);
  glowAt(ctx, bx, by, w * 0.85, '#ff2a3c', 0.2);
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI * 1.05 + (i / 7) * Math.PI * 1.1;
    const [sx, sy] = onPeel(x + Math.cos(a) * w * 0.52, y - 2 + Math.sin(a) * h * 0.56);
    crackle(ctx, sx, sy, a + lean, 8 + hash(i, 4) * 8, i);
    glowAt(ctx, sx, sy, 7, '#ff6070', 0.6);
  }
}

/** A little crackle of charge: a jagged spark out from a point. */
function crackle(ctx: Ctx, x: number, y: number, a: number, len: number, seed: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [lw, col, al] of [[3.6, '#ff3048', 0.65], [1.3, '#fff4f4', 1]] as const) {
    ctx.strokeStyle = rgba(col, al);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 1; k <= 3; k++) {
      const t = (k / 3) * len;
      const j = (hash(seed, k) - 0.5) * 5;
      ctx.lineTo(x + Math.cos(a) * t - Math.sin(a) * j, y + Math.sin(a) * t + Math.cos(a) * j);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** The lead from the jar's terminal to the peel's blade: red cloth-covered wire sagging across, a brass clip at the
 *  blade's top. */
const LEAD_END = onPeel(PEEL.x - 6, PEEL.y - PEEL.h / 2 + 2);
const LEAD: [number, number, number, number, number, number] = [KNOB.x + 6, KNOB.y - 2, 410, 24, LEAD_END[0], LEAD_END[1]];
function lead(ctx: Ctx): void {
  const [x0, y0, cx, cy, x1, y1] = LEAD;
  ctx.save();
  ctx.lineCap = 'round';
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
  };
  ctx.strokeStyle = '#12060a';
  ctx.lineWidth = 6.4;
  path();
  ctx.stroke();
  ctx.strokeStyle = '#8a1a14';
  ctx.lineWidth = 4.6;
  path();
  ctx.stroke();
  // the heart's light along its underside, falling off along it
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, rgba('#ff9a9a', 0.75));
  g.addColorStop(1, rgba('#ff9a9a', 0.15));
  ctx.strokeStyle = g;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, y0 + 1.2);
  ctx.quadraticCurveTo(cx, cy + 1.2, x1, y1 + 1.2);
  ctx.stroke();
  ctx.restore();
  // a spark running along it towards the peel
  const t = 0.62;
  const sx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
  const sy = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
  glowAt(ctx, sx, sy, 12, '#ff4050', 0.7);
  twinkle(ctx, sx, sy, 9, 0.9, 0.3, '#ffe0e0');
  clip(ctx, x1, y1 + 3, 0.35 + PEEL.lean);
}

/** On the shelf at the left, under the window: an inventor's flasks and a coil (dark, lit red on their sides towards
 *  the heart and cool on the window's). */
function shelf(ctx: Ctx): void {
  const y = 196;
  L.lit(ctx, { x: 0, y: y - 56, w: 170, h: 70 }, (c) => {
    // the shelf board and a bracket
    c.fillStyle = '#3a2416';
    c.fillRect(0, y, 162, 6);
    c.fillStyle = '#24160e';
    c.fillRect(0, y + 6, 162, 3);
    c.beginPath();
    c.moveTo(130, y + 9);
    c.lineTo(146, y + 9);
    c.lineTo(146, y + 28);
    c.closePath();
    c.fill();
    // a round flask, a tall bottle, a jar, a copper coil
    const glass = (path: () => void, col: string) => {
      c.fillStyle = col;
      path();
      c.fill();
      c.strokeStyle = rgba('#c8d8ff', 0.35);
      c.lineWidth = 1;
      path();
      c.stroke();
    };
    glass(() => {
      c.beginPath();
      c.arc(40, y - 14, 14, 0, TAU);
      c.rect(36, y - 42, 8, 18);
    }, '#2a4a54');
    glass(() => {
      c.beginPath();
      c.roundRect(66, y - 46, 14, 46, 3);
      c.rect(70, y - 54, 6, 10);
    }, '#3a2a1a');
    glass(() => {
      c.beginPath();
      c.roundRect(90, y - 26, 22, 26, 3);
    }, '#2a3a2a');
    c.strokeStyle = '#a0522a';
    c.lineWidth = 2.4;
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.ellipse(132, y - 10 - i * 3.2, 11, 3, 0, 0, TAU);
      c.stroke();
    }
  }, { rim: 0.6, shadeK: 0.8, a: 0.8 });
  L.contact(ctx, 80, y + 1, 70, 2.5, 0.5);
  // the glass's glints: the window's cool light on their left, the heart's red on their right
  ctx.save();
  ctx.lineCap = 'round';
  for (const [gx, gy, gh] of [[30, y - 20, 9], [69, y - 40, 30], [93, y - 22, 16]] as const) {
    ctx.strokeStyle = rgba('#c8dcff', 0.7);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx, gy + gh);
    ctx.stroke();
  }
  for (const [gx, gy, gh] of [[52, y - 18, 10], [79, y - 40, 30], [111, y - 22, 16]] as const) {
    ctx.strokeStyle = rgba('#ff6a70', 0.55);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx, gy + gh);
    ctx.stroke();
  }
  ctx.restore();
}

/** The double thump: two pairs of arcs either side of the jar (the heart's two beats at once), and the glass
 *  ringing at the dome's shoulders. */
function thumps(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (const [i, rr] of [JAR.r + 16, JAR.r + 30].entries()) {
      const a0 = side > 0 ? -0.42 : Math.PI - 0.42;
      const a1 = side > 0 ? 0.42 : Math.PI + 0.42;
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba('#ff2a3c', 0.35);
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(HC.x, HC.y + 8, rr, a0 + i * 0.06, a1 - i * 0.06);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = rgba('#ffd6dc', 0.95);
      ctx.lineWidth = 4.2 - i * 0.7;
      ctx.stroke();
    }
  }
  // the glass ringing: short ticks off the dome's shoulders
  ctx.strokeStyle = rgba('#e0ecff', 0.95);
  ctx.lineWidth = 2.2;
  for (const side of [-1, 1]) {
    for (const [i, a] of [-0.62, -0.92, -1.2].entries()) {
      const ang = side > 0 ? a : -Math.PI - a;
      const r0 = JAR.r + 6;
      const r1 = JAR.r + 13 - i * 1.5;
      ctx.beginPath();
      ctx.moveTo(JAR.x + Math.cos(ang) * r0, JAR.dome + Math.sin(ang) * r0);
      ctx.lineTo(JAR.x + Math.cos(ang) * r1, JAR.dome + Math.sin(ang) * r1);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The knob on the dome (the brass terminal the lead's clipped to) and the brass collar where the glass meets the
 *  plinth; drawn over the glass. */
function brass(ctx: Ctx): void {
  // the terminal: a stem through the dome's top and a ball
  pixels(ctx, { x: KNOB.x - KNOB.r - 6, y: KNOB.y - KNOB.r - 2, w: KNOB.r * 2 + 12, h: KNOB.r + JAR.dome - JAR.r - KNOB.y + 8 }, (x, y, o) => {
    const dx = x - KNOB.x;
    const dyb = y - KNOB.y;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    let cover = 0;
    const rb = Math.hypot(dx, dyb);
    if (rb < KNOB.r + 0.5) {
      cover = sat(KNOB.r + 0.5 - rb);
      nx = dx / KNOB.r;
      ny = dyb / KNOB.r;
      nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    } else if (Math.abs(dx) < (y > JAR.dome - JAR.r - 2 ? 8 : 4) && y > KNOB.y && y < JAR.dome - JAR.r + 3) {
      const rw = y > JAR.dome - JAR.r - 2 ? 8 : 4;
      cover = sat(rw + 0.5 - Math.abs(dx));
      nx = dx / rw;
      nz = Math.sqrt(Math.max(0, 1 - nx * nx));
    } else return;
    // brass, lit from below by the heart (its underside red-gold) and the window from the upper left (cool)
    const up = Math.max(0, ny * 0.9 + nz * 0.3);
    const ml = Math.max(0, -nx * 0.6 - ny * 0.5 + nz * 0.6);
    const spec = Math.max(0, -nx * 0.4 - ny * 0.55 + nz * 0.73) ** 40;
    o[0] = 0.12 + up * 1.3 + ml * 0.25 + spec;
    o[1] = 0.07 + up * 0.5 + ml * 0.28 + spec * 0.95;
    o[2] = 0.04 + up * 0.25 + ml * 0.36 + spec * 0.9;
    o[3] = cover;
  });
  // the collar: the front half of a brass ring round the jar's foot
  pixels(ctx, { x: JAR.x - JAR.r - 6, y: JAR.foot - 4, w: JAR.r * 2 + 12, h: JAR.ry + 12 }, (x, y, o) => {
    const dx = (x - JAR.x) / (JAR.r + 4);
    if (Math.abs(dx) > 1) return;
    const front = JAR.foot + (JAR.ry + 1) * Math.sqrt(1 - dx * dx);
    const t = y - (front - 5);
    if (t < 0 || t > 7) return;
    const nz = Math.sqrt(1 - dx * dx);
    const li = heartLight(x, y);
    const top = smooth(3, 0, t);
    const spec = Math.exp(-(((dx + 0.2) / 0.12) ** 2)) * top;
    const k = (0.4 + top * 1.2) * li * 2 * (0.3 + 0.7 * nz);
    o[0] = 0.1 + k * 1 + spec;
    o[1] = 0.06 + k * 0.5 + spec * 0.85;
    o[2] = 0.04 + k * 0.25 + spec * 0.7;
    o[3] = sat(t + 0.5) * sat(7.5 - t) * sat((1 - Math.abs(dx)) * 60);
  });
}

function world(ctx: Ctx): void {
  room(ctx);
  shelf(ctx);
  L.surround(ctx, 0.6);
  L.pool(ctx, PL.x, PL.y + PL.ry + PL.h + 4, 190, 20, 0.5);
  L.contact(ctx, PL.x, PL.y + PL.h + PL.ry - 1, PL.rx + 4, PL.ry * 0.9, 0.8);
  plinth(ctx);
  gauge(ctx);
  peel(ctx);
  lead(ctx);
  glassBack(ctx);
  cradle(ctx);
  innerWires(ctx);
  // the heart's glow round it, inside the jar and out through the glass
  glowAt(ctx, HC.x, HC.y, 170, '#ff2030', 0.12);
  glowAt(ctx, HC.x, HC.y, 110, '#ff4050', 0.3);
  thumps(ctx);
}

function glass(ctx: Ctx): void {
  pixels(ctx, { x: JAR.x - JAR.r - 2, y: JAR.dome - JAR.r - 2, w: JAR.r * 2 + 4, h: JAR.foot + JAR.ry - JAR.dome + JAR.r + 4 }, glassFrontPx);
  brass(ctx);
  // the dome's top glint and a twinkle off the terminal
  twinkle(ctx, JAR.x - JAR.r * 0.46, JAR.dome - JAR.r * 0.66, 12, 0.9);
}

const GLASS_BOX: Box = { x: JAR.x - JAR.r - 8, y: KNOB.y - KNOB.r - 14, w: JAR.r * 2 + 16, h: JAR.foot + JAR.ry + 12 - (KNOB.y - KNOB.r - 14) };
const HEART_SPRITE: Box = { x: HEART_BOX.x - 6, y: HEART_BOX.y - 6, w: HEART_BOX.w + 12, h: HEART_BOX.h + 12 };

export const ADRENALINE_CARD: CardSceneSpec = {
  id: 'adrenaline',
  frame: 'window',
  motion: 'idle',
  focus: { x: 285, y: 150, r: 132 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'heart', motion: 'sprite', box: HEART_SPRITE, draw: (ctx) => heart(ctx) },
    { id: 'glass', box: GLASS_BOX, draw: (ctx) => glass(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.12, cool: 0.42, sat: 0.14 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.32),
};

/** The beat (0…1): thump-thump. Two quick swells (the second a touch smaller), each with a flash and a ring through
 *  the glass; then the glass rings and the peel's blade crackles. */
const PEEL_MID = onPeel(PEEL.x, PEEL.y);
const PEEL_TIP = onPeel(PEEL.x - PEEL.w * 0.4, PEEL.y - PEEL.h * 0.3);
const T1 = 0.08;
const T2 = 0.3;
/** A heartbeat's swell: up fast, down slower. */
function swell(u: number, at: number): number {
  const v = u - at;
  if (v < 0 || v > 0.22) return 0;
  return v < 0.05 ? smooth(0, 0.05, v) : 1 - smooth(0.05, 0.22, v);
}

// ——— the ambient: what keeps moving between the double thumps (loops never pause) ———

const LOOP = 4.5;
/** The heart's resting beats (s into the loop): a small lub-dub about once a second outside the big beat. */
const IDLE = [0.35, 3.15, 4.05];
/** A resting lub-dub at t (s) after its start: two small swells, 0 outside 0…0.5 s. */
function lubDub(v: number): number {
  const sw = (w: number) => (w < 0 || w > 0.3 ? 0 : w < 0.07 ? smooth(0, 0.07, w) : 1 - smooth(0.07, 0.3, w));
  return sw(v) + 0.65 * sw(v - 0.17);
}
/** The resting beat at the loop's phase p (0…1-ish). */
function idleBeat(p: number): number {
  const t = p * LOOP;
  let s = 0;
  for (const a of IDLE) s += lubDub((((t - a) % LOOP) + LOOP) % LOOP);
  return s;
}

/** Live sparks crawling round the blade's rim (as the still's crackles do): each flicks on, crawls a little way round
 *  and dies, a new shape each time it comes round. */
const SPARKS = Array.from({ length: 5 }, (_, i) => ({ m: 3 + (i % 3), ph: hash(i, 21), a0: hash(i, 22), len: 7 + hash(i, 23) * 7 }));
function sparks(ctx: Ctx, p: number, f: number): void {
  const { x, y, w, h, lean } = PEEL;
  for (const [i, s] of SPARKS.entries()) {
    const q = p * s.m + s.ph;
    const life = q - Math.floor(q);
    // (which of its m lives this loop: the same one a loop later, so the loop point is seamless)
    const n = (Math.floor(q) % s.m) + 1;
    // on over a fifth of its life, off by its end (the shape changes only while it's dark)
    const a = Math.sin(Math.PI * life) ** 2 * (0.75 + 0.25 * Math.sin(TAU * 6 * life)) * f;
    if (a < 0.02) continue;
    const ang = -Math.PI * 1.05 + ((s.a0 + hash(n, i + 30) + life * 0.12) % 1) * Math.PI * 1.1;
    const [sx, sy] = onPeel(x + Math.cos(ang) * w * 0.52, y - 2 + Math.sin(ang) * h * 0.56);
    ctx.save();
    ctx.globalAlpha = a;
    crackle(ctx, sx, sy, ang + lean, s.len * (0.6 + 0.4 * Math.sin(Math.PI * life)), 100 + i * 37 + n);
    ctx.restore();
    glowFast(ctx, sx, sy, 10, '#ff6070', 0.5 * a);
  }
}

/** The ambient: the heart keeps beating, slowly, between the double thumps (a small lub-dub about once a second, its
 *  glow swelling with it out through the glass); dust drifts up through its red light in the attic air; sparks keep
 *  crawling round the charged blade's rim. The double thump rides on top. */
function adrenalineAmbient(k: CardLive): RareAmbient {
  const ht = k.sprite('heart');
  const motes = ambientMotes({
    box: { x: 110, y: 16, w: 350, h: 236 },
    n: 44,
    cross: 1,
    size: [1.1, 2.2],
    col: '#ffc4b8',
    a: 0.85,
    lit: (x, y) => {
      // in the heart's light, and outside the jar's glass (the jar is sealed)
      const inJar = Math.abs(x - JAR.x) < JAR.r + 3 && y > JAR.dome - JAR.r - 4 && y < JAR.foot + 4 && (y > JAR.dome || Math.hypot(x - JAR.x, y - JAR.dome) < JAR.r + 3);
      return inJar ? 0 : Math.min(1, heartLight(x, y) * 2.2);
    },
    calm: k.calm,
  });
  // a few in the moon's cool light under the window
  const moonMotes = ambientMotes({
    box: { x: 60, y: 70, w: 120, h: 150 },
    n: 12,
    cross: 1,
    size: [0.9, 1.7],
    col: '#c8d8ff',
    a: 0.85,
    lit: (x, y) => Math.min(1, moonLight(x, y) * 2.2),
    calm: k.calm,
  });
  let b = 0;
  return {
    update(p) {
      b = idleBeat(p);
      // the resting beat on top of the beat's own scale (none at rest): the two never meet (IDLE is clear of it)
      ht.scaleX *= 1 + b * 0.022;
      ht.scaleY *= 1 + b * 0.018;
    },
    draw(ctx, p) {
      glowFast(ctx, HC.x, HC.y, 140, '#ff2a3c', 0.18 * b);
      glowFast(ctx, HC.x, HC.y, 55, '#ffb0b0', 0.1 * b);
      motes.draw?.(ctx, p, -1);
      moonMotes.draw?.(ctx, p, -1);
      sparks(ctx, p, 1);
    },
  };
}

registerCardScene(
  ADRENALINE_CARD,
  rareLive({
    loop: LOOP,
    at: 1,
    dur: 1.8,
    sprites: { heart: 1 },
    ambient: adrenalineAmbient,
    setup(k) {
      const ht = k.sprite('heart');
      ht.pivot = [HC.x, HC.y + 10];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          const s = swell(u, T1) * 0.09 + swell(u, T2) * 0.065;
          ht.scaleX = 1 + s;
          ht.scaleY = 1 + s * 0.8;
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          for (const [at, amp] of [[T1, 1], [T2, 0.75]] as const) {
            const v = u - at;
            if (v < 0 || v > 0.5) continue;
            const f = (1 - v / 0.5) ** 2 * amp;
            // the flash: faded out by a quarter of the beat
            const fl = f * smooth(0.25, 0.15, v);
            if (fl > 0) {
              glowFast(ctx, HC.x, HC.y, 150, '#ff2a3c', 0.35 * fl);
              glowFast(ctx, HC.x, HC.y, 60, '#ffd0d0', 0.4 * fl);
            }
            // a ring out through the glass
            const R = JAR.r + 10 + v * 160;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = rgba('#ff6a7a', 0.6 * f);
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(HC.x, HC.y + 8, R, 0, TAU);
            ctx.stroke();
            ctx.restore();
          }
          // the glass rings after the second beat: a shimmer at the dome's shoulders, the peel crackles
          const v = u - T2;
          if (v > 0 && v < 0.6) {
            const f = (1 - v / 0.6) * (0.6 + 0.4 * Math.cos(v * 70));
            glowFast(ctx, JAR.x - JAR.r * 0.7, JAR.dome - JAR.r * 0.6, 26, '#e0ecff', 0.35 * f);
            glowFast(ctx, JAR.x + JAR.r * 0.7, JAR.dome - JAR.r * 0.6, 26, '#e0ecff', 0.35 * f);
            glowFast(ctx, PEEL_MID[0], PEEL_MID[1], 50, '#ff3a4a', 0.4 * f);
            twinkle(ctx, PEEL_TIP[0], PEEL_TIP[1], 14 * f, f);
          }
        },
      };
    },
  }),
);
