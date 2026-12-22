// Ricochet's card (Rare: a still and one idle beat; the gate's RI2, the squash ball, with the pilot's re-check: one
// overhead court light in a dark hall, the meatball rimmed, its path glowing, the floor kept small; painted in Rare
// batch 18, 2026-12-16). The card hits the front foot every few seconds, so: we look through the glass back wall into a
// squash court at night, and a meatball, played off the front wall and the side wall, has just come back and bonked
// Sneaker Steve where he stands at the T. Its path glows behind it, a hot smudge from the sauce splat on the front wall
// to the one on the side wall and on to his shoe. Every few seconds it bonks him again: the ball squashes against him,
// a ring goes out, he jolts.
//
// Lit with the kit's lighting pass (keyLight): one court light overhead, a little in front of the T, warm white; the
// court falls away from it into the hall's dark (the front wall dim, the hall above the walls near black). The court
// (its maple floor and its lines, the plaster walls, the tin, the old ball marks) is ray-cast pixel by pixel in a real
// perspective and lit by the lamp, the floor's varnish reflecting it. The glass we look through catches a little glare.
//
// Far to near: the court and the hall, the splats, the path's glow, Steve, the glass (all still); the meatball (a sprite
// that squashes). Live: the bonk's ring, its flash and the sauce flecks (top).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { type FootLight, drawLegColumn, drawLitFoot, legTop, litFoot, shapedLeg, terminatorOn } from '../../art/scene/litFoot';
import { RARE_BUDGET, ambientMotes, flash, rareLive, rise, spring } from '../../art/scene/rare';
import { pxPerUnit } from '../../art/style/kit';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0a0610';

// ——— the camera (metres, a cartoon court: x right, y up, z away from us; the eye at the origin, behind the glass) ———

const CX = 280;
const HY = 165;
const FL = 430;
/** The eye's height over the floor (low, so the floor stays a small band). */
const E = 0.55;
/** The court: half its width, the front wall's distance, the T's distance. */
const XW = 3.2;
const ZF = 9;
const ZT = 3;
/** The walls' height: the front wall's, and the side walls' (sloping down from it to the back). */
const HF = 5.2;
const sideTop = (z: number): number => 2.6 + (HF - 2.6) * Math.min(1, Math.max(0, z / ZF));
/** The court's lines: the front wall's out line, service line and the tin's top; the side wall's out line sloping
 *  from the front wall's out line to the back; on the floor the short line across at the T, the half-court line from
 *  it back towards us and the service boxes' lines. */
const OUT_F = 4.4;
const SERVICE = 1.8;
const TIN = 0.48;
const outSide = (z: number): number => 2.1 + (OUT_F - 2.1) * (z / ZF);
const BOX = 1.5;

/** Screen point of a world point. */
const proj = (x: number, y: number, z: number): [number, number] => [CX + (FL * x) / z, HY - (FL * (y - E)) / z];

/** The lamp: overhead, a little in front of the T and to the right (world), warm white. */
const LAMP: [number, number, number] = [0.5, 5.4, 2.1];
/** The one light on screen: where it lands, round the T (the lamp itself is overhead, out of the picture). */
const L = keyLight({ x: 300, y: 140, col: '#ffe2b0', reach: 250, dark: '#05060f', fill: '#283058', hot: '#fff8e8', rimCol: '#fff0d0' });

/** Steve at the T, front-on, his sole on the floor. */
const T_AT = proj(0, 0, ZT);
const FOOT = { id: 'sneaker', x: T_AT[0] - 22, y: T_AT[1], w: 96 };
const LEG = 250;

/** The meatball's bounces: off the front wall (A), off the right side wall (B), and where it bonks Steve's shoe (C). */
const A_W: [number, number, number] = [-2.1, 3.1, ZF];
const B_W: [number, number, number] = [XW, 1.3, 6.8];
const A = proj(...A_W);
const B = proj(...B_W);
/** The ball against his shoe's right side, low (screen), and its radius. */
const BALL = { x: FOOT.x + 92, y: FOOT.y - 50, r: 51 };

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
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const fbm = (x: number, y: number): number => vnoise(x, y) * 0.5 + vnoise(x * 2.03 + 5, y * 2.03 + 1) * 0.3 + vnoise(x * 4.1 + 3, y * 4.1 + 7) * 0.2;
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
const tone = (v: number): number => (v < 160 ? v : 255 - 95 * Math.exp(-(v - 160) / 95));

// ——— the court, ray-cast ———

const MAPLE: [RGB, RGB] = [hex('#e2b47a'), hex('#b07a44')];
const PLASTER: [RGB, RGB] = [hex('#e8e6e0'), hex('#c8c4bc')];
const RED = hex('#c8242a');
const TIN_C: [RGB, RGB] = [hex('#3a3c48'), hex('#24252e')];
const HALL = hex('#0c0e1c');

const enum S {
  Floor,
  Front,
  Left,
  Right,
  Hall,
}

/** A line's coverage across `d` (its distance from the line's centre) at half-width `w`, softened by `px` (a texel). */
const line = (d: number, w: number, px: number): number => 1 - smooth(w - px * 0.5, w + px * 0.5, Math.abs(d));

/** The floor's colour at (x, z): maple boards running towards the front wall, their seams, grain and wear, the red
 *  lines; `px` a texel's size there (for the lines' edges). */
function floorMat(x: number, z: number, px: number): RGB {
  const bw = 0.07;
  const bi = Math.floor(x / bw);
  const u = x / bw - bi;
  // each board its own length of plank, its butt joints staggered
  const pl = 1.6 + hash(bi, 7) * 1.4;
  const pj = Math.floor((z + hash(bi, 3) * 3) / pl);
  const tint = 0.85 + hash(bi * 31 + pj, 5) * 0.25;
  const grain = fbm(x * 90 + bi * 7, z * 4) * 0.7 + vnoise(x * 300, z * 12) * 0.3;
  let c = lerp3(MAPLE[0], MAPLE[1], sat(grain * 0.85 + (1 - tint) * 1.2));
  // the seams between the boards and the butt joints
  const seam = Math.min(u, 1 - u) * bw;
  c = lerp3(c, hex('#5a3a1e'), 0.6 * line(seam, 0.002, px));
  const jz = Math.abs(((z + hash(bi, 3) * 3) / pl) - Math.round((z + hash(bi, 3) * 3) / pl)) * pl;
  c = lerp3(c, hex('#5a3a1e'), 0.5 * line(jz, 0.002, px));
  // scuffs: dark rubber marks from shoes, more round the T
  const sc = fbm(x * 6 + 3, z * 6 + 1);
  const nearT = Math.exp(-((x * x) / 2 + ((z - ZT) ** 2) / 1.5));
  if (sc > 0.66 - nearT * 0.08) c = lerp3(c, hex('#4a3428'), (sc - 0.62) * 1.6);
  // the lines
  let ln = 0;
  if (z < ZT + 0.03) ln = Math.max(ln, line(x, 0.025, px));
  ln = Math.max(ln, line(z - ZT, 0.025, px));
  if (z < ZT && z > ZT - BOX) ln = Math.max(ln, line(Math.abs(x) - (XW - BOX), 0.025, px));
  if (Math.abs(x) > XW - BOX) ln = Math.max(ln, line(z - (ZT - BOX), 0.025, px));
  return lerp3(c, RED, ln * 0.9);
}

/** A wall's plaster at (u, v) (along it, up it): its trowel marks and grime, the old black ball marks low down. */
function plaster(u: number, v: number, px: number, marks: number): RGB {
  const t = fbm(u * 3 + 11, v * 3) * 0.6 + vnoise(u * 40, v * 40) * 0.4;
  let c = lerp3(PLASTER[0], PLASTER[1], sat(t * 0.9));
  // grime rising from the floor and the old ball marks: small dark ovals, thick where the game is played
  c = lerp3(c, hex('#8a8478'), smooth(0.8, 0, v) * 0.35);
  for (let i = 0; i < marks; i++) {
    const mu = (hash(i, 41) - 0.5) * 5.6;
    const mv = 0.6 + hash(i, 42) ** 1.6 * 3.2;
    const d = Math.hypot((u - mu) / 0.05, (v - mv) / 0.035);
    if (d < 1.6) c = lerp3(c, hex('#2a2626'), 0.55 * (1 - smooth(0.6, 1.6, d)) * (0.5 + hash(i, 43) * 0.5));
  }
  void px;
  return c;
}

/** The front wall at (x, y): plaster, the tin across its foot (metal, a red line on its top), the service line and the
 *  out line. */
function frontMat(x: number, y: number, px: number): RGB {
  if (y < TIN) {
    const t = fbm(x * 8, y * 30);
    let c = lerp3(TIN_C[0], TIN_C[1], t);
    // its panels' joints and the dents of a thousand balls
    if (Math.abs((x / 1.2) - Math.round(x / 1.2)) * 1.2 < 0.008) c = lerp3(c, hex('#101018'), 0.8);
    if (vnoise(x * 30, y * 30) > 0.8) c = lerp3(c, hex('#5a5c6a'), 0.4);
    c = lerp3(c, RED, line(y - (TIN - 0.03), 0.03, px));
    return c;
  }
  let c = plaster(x, y, px, 70);
  c = lerp3(c, RED, line(y - SERVICE, 0.025, px) * 0.9);
  c = lerp3(c, RED, line(y - OUT_F, 0.03, px) * 0.9);
  return c;
}

/** A side wall at (z, y): plaster, its out line sloping down towards us. */
function sideMat(z: number, y: number, px: number): RGB {
  let c = plaster(z * 0.7 + 20, y, px, 30);
  c = lerp3(c, RED, line(y - outSide(z), 0.03, px) * 0.9);
  return c;
}

const norm3 = (v: [number, number, number]): [number, number, number] => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** One ray through screen (x, y): its colour into `out` (0…255) and what it met. */
function shadeAt(x: number, y: number, k: number, out: RGB): S {
  const dx = (x - CX) / FL;
  const dy = -(y - HY) / FL;
  // the nearest of the floor, the front wall and the side walls (each within its bounds)
  let t = ZF;
  let s = S.Front;
  if (dx > 0 && XW / dx < t) {
    t = XW / dx;
    s = S.Right;
  } else if (dx < 0 && -XW / dx < t) {
    t = -XW / dx;
    s = S.Left;
  }
  if (dy < 0 && -E / dy < t) {
    t = -E / dy;
    s = S.Floor;
  }
  const P: [number, number, number] = [t * dx, E + t * dy, t];
  // above the walls: the hall
  if (s === S.Front && P[1] > HF) s = S.Hall;
  if ((s === S.Left || s === S.Right) && P[1] > sideTop(P[2])) s = S.Hall;
  const px = t / (FL * k);
  let c: RGB;
  let n: [number, number, number];
  let ks = 0;
  let p = 1;
  if (s === S.Hall) {
    // the hall's dark: the far wall of the sports hall, a few dim shapes, the truss
    c = lerp3(HALL, hex('#1a1e34'), smooth(-60, 120, y) * 0.6);
    const v = vnoise(x * 0.05, y * 0.05);
    c = lerp3(c, hex('#06070e'), v * 0.4);
    out[0] = c[0];
    out[1] = c[1];
    out[2] = c[2];
    return s;
  }
  if (s === S.Floor) {
    c = floorMat(P[0], P[2], px);
    n = [0, 1, 0];
    ks = 0.9;
    p = 120;
  } else if (s === S.Front) {
    c = frontMat(P[0], P[1], px);
    n = [0, 0, -1];
    ks = P[1] < TIN ? 0.5 : 0.05;
    p = 20;
  } else {
    c = sideMat(P[2], P[1], px);
    n = [s === S.Left ? 1 : -1, 0, 0];
    ks = 0.05;
    p = 20;
  }
  // the lamp: its light falling off with distance, a soft cone pointed down at the T; the hall's dim cool fill
  const lv: [number, number, number] = [LAMP[0] - P[0], LAMP[1] - P[1], LAMP[2] - P[2]];
  const dist = Math.hypot(...lv);
  const l = norm3(lv);
  const nl = Math.max(0, n[0] * l[0] + n[1] * l[1] + n[2] * l[2]);
  const cone = 0.12 + 0.88 * smooth(0.25, 0.9, l[1]);
  const fall = (6 / (1 + (dist / 2.7) ** 2)) * cone;
  let lr = 0.07 + nl * fall * 1.0;
  let lg = 0.075 + nl * fall * 0.92;
  let lb = 0.11 + nl * fall * 0.78;
  // the floor's shadows: Steve's at the T, cast forward and soft
  if (s === S.Floor) {
    const fd = Math.hypot((P[0] + 0.12) / 0.55, (P[2] - ZT - 0.32) / 0.6);
    const sh = 1 - 0.55 * (1 - smooth(0.4, 1.2, fd));
    lr *= sh;
    lg *= sh;
    lb *= sh;
  }
  // the varnish's reflection of the lamp (a long streak on the floor towards us), the tin's dull sheen
  const vdir = norm3([-P[0], E - P[1], -P[2]]);
  const hv = norm3([l[0] + vdir[0], l[1] + vdir[1], l[2] + vdir[2]]);
  const spec = Math.max(0, n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]) ** p * ks * fall * 0.9;
  out[0] = tone(c[0] * lr + spec * 255);
  out[1] = tone(c[1] * lg + spec * 240);
  out[2] = tone(c[2] * lb + spec * 215);
  return s;
}

function court(ctx: Ctx): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const w = Math.ceil(W * k);
  const h = Math.ceil(H * k);
  const [cv, cg] = makeCanvas(w, h);
  const img = cg.createImageData(w, h);
  const d = img.data;
  const rgb: RGB = [0, 0, 0];
  const code = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      code[j * w + i] = shadeAt((i + 0.5) / k, (j + 0.5) / k, k, rgb);
      const q = (j * w + i) * 4;
      d[q] = rgb[0];
      d[q + 1] = rgb[1];
      d[q + 2] = rgb[2];
      d[q + 3] = 255;
    }
  }
  // the corners and the walls' tops sampled again, so the edges are clean
  for (let j = 1; j < h - 1; j++) {
    for (let i = 1; i < w - 1; i++) {
      const c = code[j * w + i];
      if (c === code[j * w + i - 1] && c === code[j * w + i + 1] && c === code[(j - 1) * w + i] && c === code[(j + 1) * w + i]) continue;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sj = 0; sj < 3; sj++) {
        for (let si = 0; si < 3; si++) {
          shadeAt((i + (si + 0.5) / 3) / k, (j + (sj + 0.5) / 3) / k, k * 3, rgb);
          r += rgb[0];
          g += rgb[1];
          b += rgb[2];
        }
      }
      const q = (j * w + i) * 4;
      d[q] = r / 9;
      d[q + 1] = g / 9;
      d[q + 2] = b / 9;
    }
  }
  cg.putImageData(img, 0, 0);
  ctx.drawImage(cv, 0, 0, W, H);
  cv.width = cv.height = 0;
  // the corners' occlusion: where the walls meet each other and the floor, a soft dark
  ctx.save();
  ctx.lineCap = 'round';
  for (const sgn of [-1, 1]) {
    const [x0, y0] = proj(sgn * XW, 0, ZF);
    const [x1, y1] = proj(sgn * XW, HF, ZF);
    ctx.strokeStyle = rgba('#000000', 0.3);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    // the side wall's foot along the floor, towards us
    const [x2, y2] = proj(sgn * XW, 0, 1.2);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  const [fx0, fy] = proj(-XW, 0, ZF);
  const [fx1] = proj(XW, 0, ZF);
  ctx.strokeStyle = rgba('#000000', 0.35);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(fx0, fy);
  ctx.lineTo(fx1, fy);
  ctx.stroke();
  ctx.restore();
}

/** The hall above the court: the lamp's truss and its cable going up into the dark, a dim exit sign far off. */
function hall(ctx: Ctx): void {
  // the roof truss's lower chord, a dark girder across, its underside just caught by the lamp
  ctx.fillStyle = '#0a0b14';
  ctx.fillRect(0, 0, W, 8);
  ctx.strokeStyle = rgba('#5a5a70', 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 8.5);
  ctx.lineTo(W, 8.5);
  ctx.stroke();
  // an exit sign far off over the court's corner, small and green
  const [ex, ey] = [62, 26];
  glowAt(ctx, ex, ey, 18, '#40ff80', 0.25);
  ctx.fillStyle = '#2aa050';
  ctx.fillRect(ex - 7, ey - 3, 14, 6);
  ctx.fillStyle = '#b8ffcc';
  ctx.fillRect(ex - 5, ey - 1, 10, 1.4);
}

// ——— the meatball's path ———

/** A sauce splat on a wall where the meatball struck: a burst of red, its drips and flecks. `sx` squeezes it across (a
 *  side wall seen at a slant). */
function splat(ctx: Ctx, x: number, y: number, r: number, sx: number, seed: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, 1);
  ctx.fillStyle = '#8a1a10';
  ctx.beginPath();
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const rr = r * (0.7 + hash(seed, i) * 0.5) * (i % 2 ? 0.75 : 1.1);
    if (i) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c8301c';
  ctx.beginPath();
  ctx.arc(-r * 0.1, -r * 0.1, r * 0.55, 0, TAU);
  ctx.fill();
  // its gloss
  ctx.fillStyle = rgba('#ffd0b0', 0.6);
  ctx.beginPath();
  ctx.ellipse(-r * 0.25, -r * 0.3, r * 0.25, r * 0.1, -0.4, 0, TAU);
  ctx.fill();
  // drips running down, flecks thrown out
  ctx.fillStyle = '#8a1a10';
  for (let i = 0; i < 4; i++) {
    const dx = (hash(seed, i + 20) - 0.5) * r * 1.2;
    const len = r * (0.6 + hash(seed, i + 21) * 1.2);
    ctx.fillRect(dx - 0.8, 0, 1.6, len);
    ctx.beginPath();
    ctx.arc(dx, len, 1.4, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 9; i++) {
    const a = hash(seed, i + 40) * TAU;
    const d = r * (1.3 + hash(seed, i + 41) * 1.1);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 0.8 + hash(seed, i + 42) * 1.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The path the meatball took, on screen: from the front wall's splat to the side wall's and on to Steve, sampled. Its
 *  legs arc a little (it drops as it flies) and it widens as it comes towards us. */
function pathPts(): { x: number; y: number; w: number }[] {
  const pts: { x: number; y: number; w: number }[] = [];
  const C_W: [number, number, number] = [0.5, 0.42, ZT - 0.05];
  const legs: [[number, number, number], [number, number, number], number][] = [
    [A_W, B_W, 0.35],
    [B_W, C_W, 0.25],
  ];
  for (const [p0, p1, sag] of legs) {
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const wx = p0[0] + (p1[0] - p0[0]) * t;
      const wy = p0[1] + (p1[1] - p0[1]) * t + sag * 4 * t * (1 - t);
      const wz = p0[2] + (p1[2] - p0[2]) * t;
      const [sx, sy] = proj(wx, wy, wz);
      pts.push({ x: sx, y: sy, w: (FL * 0.12) / wz });
    }
  }
  // (the last leg ends at the ball against his shoe)
  const last = pts[pts.length - 1];
  last.x = BALL.x;
  last.y = BALL.y;
  return pts;
}

/** The path's glow: a hot smudge along where it flew, faint at the front wall, brightening and widening to the ball;
 *  its core white-hot near the ball, its edges a sauce red-orange. */
function trail(ctx: Ctx): void {
  const pts = pathPts();
  const n = pts.length;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const [wk, col, a] of [
    [3.4, '#ff5a20', 0.1],
    [2, '#ff7a30', 0.2],
    [1.1, '#ffb060', 0.4],
    [0.45, '#fff0c8', 0.75],
  ] as const) {
    for (let i = 1; i < n; i++) {
      const t = i / (n - 1);
      const p0 = pts[i - 1];
      const p1 = pts[i];
      ctx.strokeStyle = rgba(col, a * (0.25 + 0.75 * t ** 1.3));
      ctx.lineWidth = Math.max(0.6, p1.w * wk * (0.45 + 0.55 * t));
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  }
  // the bounces flare where it struck
  for (const [x, y, r] of [
    [A[0], A[1], 34],
    [B[0], B[1], 42],
  ] as const) {
    glowAt(ctx, x, y, r, '#ff9040', 0.55);
    glowAt(ctx, x, y, r * 0.35, '#ffd8a0', 0.5);
  }
  ctx.restore();
  // a smear of sauce along the last leg, flecks thrown off it
  for (let i = 0; i < 30; i++) {
    const t = 0.55 + hash(i, 61) * 0.42;
    const p = pts[Math.floor(t * (n - 1))];
    const off = (hash(i, 62) - 0.5) * p.w * 2.4;
    ctx.fillStyle = rgba(hash(i, 63) > 0.5 ? '#c02a18' : '#ff7a40', 0.7);
    ctx.beginPath();
    ctx.arc(p.x + off * 0.4, p.y + off, 0.6 + hash(i, 64) * 1.3, 0, TAU);
    ctx.fill();
  }
}

/** The lamp's light coming down through the hall's haze onto the T: a broad soft cone. */
function haze(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, 0, 0, T_AT[1]);
  g.addColorStop(0, rgba('#ffe8c0', 0.16));
  g.addColorStop(1, rgba('#ffe8c0', 0.02));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(250, 0);
  ctx.lineTo(350, 0);
  ctx.lineTo(T_AT[0] + 170, T_AT[1] + 10);
  ctx.lineTo(T_AT[0] - 170, T_AT[1] + 10);
  ctx.closePath();
  ctx.fill();
  // motes in the beam
  for (let i = 0; i < 40; i++) {
    const t = hash(i, 71);
    const y = t * T_AT[1];
    const half = 50 + t * 160;
    const x = 300 - (300 - T_AT[0]) * t + (hash(i, 72) - 0.5) * 2 * half * 0.8;
    ctx.fillStyle = rgba('#fff4dc', 0.25 + hash(i, 73) * 0.3);
    ctx.fillRect(x, y, 1.1, 1.1);
  }
  ctx.restore();
}

function world(ctx: Ctx): void {
  court(ctx);
  hall(ctx);
  L.surround(ctx, 0.85);
  // where the light reaches the front wall, low behind him: a soft warm pool; the court's far corners darker
  L.pool(ctx, CX + 10, proj(0, 1.2, ZF)[1], 120, 50, 0.18);
  for (const sgn of [-1, 1]) {
    const [cx, cy] = proj(sgn * XW, 2.5, ZF);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 90);
    g.addColorStop(0, rgba('#03040a', 0.45));
    g.addColorStop(1, rgba('#03040a', 0));
    ctx.fillStyle = g;
    ctx.fillRect(cx - 90, cy - 90, 180, 180);
  }
  haze(ctx);
  // the lamp's pool round the T
  L.pool(ctx, T_AT[0] + 10, T_AT[1] + 6, 190, 30, 0.3);
  trail(ctx);
  // the splats where it struck the front wall and the side wall (seen at a slant), over the path's glow
  splat(ctx, A[0], A[1], 18, 1, 3);
  splat(ctx, B[0], B[1], 26, 0.5, 5);
}

// ——— Steve ———

/** Steve under the court light: lit from above and in front, a little from the right; the hall's blue in his shade; a
 *  cool rim off the hall on his left, the trail's warm glow on his right. */
const FOOT_LIGHT: FootLight = {
  key: { from: [0.3, -0.9], lit: '#fff0d8', shade: '#3a4278' },
  wash: '#f4ecdc',
  bounce: { col: '#e8b070', a: 0.3, h: 0.25 },
  rims: [
    { from: [-1, -0.1], col: '#9aaaf0', a: 0.9, w: 4.5 },
    { from: [1, 0.2], col: '#ff9a50', a: 0.85, w: 5 },
  ],
};

const FOOT_BOX = { x: FOOT.x - 90, y: 0, w: 180, h: FOOT.y + 14 };
/** He jolts with the bonk: knocked a little over, away from the ball, toes spread. */
const STANCE = { tilt: -0.07, sx: STANCES.struck.sx, sy: STANCES.struck.sy, lift: 0 };

function steve(ctx: Ctx): void {
  const f = legTop(litFoot(FOOT.id, STANCES.struck.pose, FOOT.w, { leg: 140, light: FOOT_LIGHT, res: 2 }));
  terminatorOn(f.canvas, { at: 0.55, depth: 0.6, shade: [0.36, 0.4, 0.78], far: 'left', lift: 0.35 });
  const col = shapedLeg(f, LEG, {
    key: 1,
    lit: '#ffe8c0',
    litA: 0.65,
    shade: '#0c0e24',
    shadeA: 0.7,
    rim: { col: '#b0c0ff', a: 1 },
    dark: { col: '#05060f', a: 0.4 },
    calf: 0.14,
  });
  L.contact(ctx, FOOT.x - 2, FOOT.y + 2, FOOT.w * 0.58, 7, 1);
  L.contact(ctx, FOOT.x - 2, FOOT.y + 1, FOOT.w * 0.42, 3.5, 1);
  drawLegColumn(ctx, f, col, STANCE, FOOT.x, FOOT.y, FOOT.w, LEG);
  ctx.save();
  ctx.filter = 'drop-shadow(0px 0px 0.7px #0a0610) drop-shadow(0px 0px 0.7px #0a0610)';
  drawLitFoot(ctx, f, STANCE, FOOT.x, FOOT.y, FOOT.w);
  ctx.restore();
  col.width = col.height = 0;
}

/** The glass back wall we look through: a little of the lamp's glare across it in long soft bands, a smudged hand
 *  print, the joint between two panes with its clamp, dust. */
function glass(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const [x0, w, a] of [
    [380, 40, 0.07],
    [440, 14, 0.09],
    [-40, 30, 0.1],
    [10, 10, 0.12],
  ] as const) {
    const g = ctx.createLinearGradient(x0, 0, x0 + w, 0);
    g.addColorStop(0, rgba('#c8d0ff', 0));
    g.addColorStop(0.5, rgba('#c8d0ff', a));
    g.addColorStop(1, rgba('#c8d0ff', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 + w, 0);
    ctx.lineTo(x0 + w + 120, H);
    ctx.lineTo(x0 + 120, H);
    ctx.closePath();
    ctx.fill();
  }
  // a hand print smudged on it, low on the left (where players lean)
  ctx.fillStyle = rgba('#c0c8e0', 0.07);
  const [hx, hy] = [118, 236];
  ctx.beginPath();
  ctx.ellipse(hx, hy, 11, 13, 0.1, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(hx - 9 + i * 6, hy - 19 - Math.sin(i * 1.1) * 3, 2.4, 6, 0.1 * (i - 1.5), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // the joint between two panes, near the left edge: a thin dark seam, its edges catching the lamp, a steel clamp
  const jx = 34;
  ctx.fillStyle = rgba('#000000', 0.45);
  ctx.fillRect(jx - 1, 0, 2.2, H);
  ctx.fillStyle = rgba('#e8ecff', 0.35);
  ctx.fillRect(jx + 1.4, 0, 0.8, H);
  for (const cy of [112, 262]) {
    const g = ctx.createLinearGradient(jx - 6, 0, jx + 6, 0);
    g.addColorStop(0, '#2a2c34');
    g.addColorStop(0.5, '#9a9eb0');
    g.addColorStop(1, '#3a3c48');
    ctx.fillStyle = g;
    ctx.fillRect(jx - 6, cy - 9, 12, 18);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.strokeRect(jx - 6, cy - 9, 12, 18);
    ctx.fillStyle = '#c8ccd8';
    ctx.beginPath();
    ctx.arc(jx, cy, 1.8, 0, TAU);
    ctx.fill();
  }
  // dust on the glass
  for (let i = 0; i < 50; i++) {
    ctx.fillStyle = rgba('#d0d8f0', 0.08 + hash(i, 91) * 0.1);
    ctx.fillRect(hash(i, 92) * W, hash(i, 93) * H, 1, 1);
  }
}

// ——— the meatball ———

const BALL_BOX = { x: BALL.x - 58, y: BALL.y - 62, w: 116, h: 124 };

/**
 * The meatball, squashed against Steve's shoe: a rough, browned ball of mince (lumps, char, flecks of herb and onion),
 * glossy with sauce, lit from the lamp above with a hard specular, rimmed by the trail's hot glow behind it, flattened
 * on the side where it meets the shoe (the impact's ring is `bonk()`'s).
 */
function meatball(ctx: Ctx): void {
  const { x, y, r } = BALL;
  // its contact on the floor below it: its shadow under it, small (it is in the air)
  L.contact(ctx, x + 4, FOOT.y + 2, r * 0.7, 3.5, 0.6);
  ctx.save();
  // squashed against the shoe on its left: wider up and down, flattened where it hits
  const path = new Path2D();
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * TAU;
    const lump = 1 + 0.018 * Math.sin(a * 11 + 1) + 0.012 * Math.sin(a * 19);
    // (flattened where it meets the shoe, on its left)
    const c = Math.cos(a);
    const flat = c < -0.62 ? -0.62 / c : 1;
    const px = x + c * r * lump * flat * 0.9;
    const py = y + Math.sin(a) * r * lump * 1.08;
    if (i) path.lineTo(px, py);
    else path.moveTo(px, py);
  }
  path.closePath();
  // the body, texel by texel: a sphere of coarse mince (lumps and the dark crevices between them, browned on top),
  // glazed with sauce lower down and in the crevices, lit by the lamp above and in front, the trail's glow on its right
  const k = Math.min(3, pxPerUnit(ctx) * 1.5);
  const bw = Math.ceil(r * 2.2 * k);
  const [cv, cg] = makeCanvas(bw, bw);
  const img = cg.createImageData(bw, bw);
  const d = img.data;
  const ox = x - r * 1.1;
  const oy = y - r * 1.1;
  const LD = norm3([0.25, -0.85, 0.55]);
  const RD = norm3([0.9, -0.1, 0.3]);
  for (let j2 = 0; j2 < bw; j2++) {
    for (let i2 = 0; i2 < bw; i2++) {
      const nx = (ox + (i2 + 0.5) / k - x) / (r * 0.9);
      const ny = (oy + (j2 + 0.5) / k - y) / (r * 1.08);
      const q2 = nx * nx + ny * ny;
      if (q2 > 1.02) continue;
      const nz = Math.sqrt(Math.max(0, 1 - q2));
      // the mince: lumps (a coarse noise on the sphere) and crevices between them
      // (on the sphere's surface, so the lumps stay round towards its edge)
      const u = (nx / (0.35 + nz * 0.65)) * 3.6;
      const v = (ny / (0.35 + nz * 0.65)) * 3.6;
      const lump = vnoise(u * 1.6 + 3, v * 1.6 + 7) * 0.65 + vnoise(u * 3.4, v * 3.4) * 0.35;
      const e = 0.04;
      const gx = vnoise((u + e) * 1.6 + 3, v * 1.6 + 7) - vnoise((u - e) * 1.6 + 3, v * 1.6 + 7);
      const gy = vnoise(u * 1.6 + 3, (v + e) * 1.6 + 7) - vnoise(u * 1.6 + 3, (v - e) * 1.6 + 7);
      const n = norm3([nx - gx * 2.6, ny - gy * 2.6, nz]);
      const crev = 1 - smooth(0.28, 0.5, lump);
      // browned on its top, raw-ish below; crevices dark; sauce collecting low and in the crevices
      let c = lerp3(hex('#a65a2c'), hex('#6a2c12'), sat(0.5 + ny * 0.5));
      c = lerp3(c, hex('#c87a44'), smooth(0.55, 0.8, lump) * 0.7);
      if (vnoise(u * 7, v * 7) > 0.8) c = lerp3(c, hex('#e8d0a0'), 0.5);
      if (vnoise(u * 6 + 9, v * 6) > 0.86) c = lerp3(c, hex('#2e5a1a'), 0.7);
      const sauce = sat(smooth(-0.1, 0.6, ny) * 0.8 + crev * 0.5);
      c = lerp3(c, hex('#b8220e'), sauce * 0.85);
      c = lerp3(c, hex('#1e0804'), crev * 0.55);
      const dl = Math.max(0, n[0] * LD[0] + n[1] * LD[1] + n[2] * LD[2]);
      const dr = Math.max(0, n[0] * RD[0] + n[1] * RD[1] + n[2] * RD[2]);
      const li = 0.24 + dl * 1.3;
      const hv = norm3([LD[0], LD[1], LD[2] + 1]);
      const sp = Math.max(0, n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]) ** (20 + sauce * 40) * (0.3 + sauce * 0.9);
      const rim = dr ** 3 * 0.9;
      const q = (j2 * bw + i2) * 4;
      d[q] = tone(c[0] * li + sp * 255 + rim * 255);
      d[q + 1] = tone(c[1] * li + sp * 235 + rim * 140);
      d[q + 2] = tone(c[2] * li + sp * 215 + rim * 50);
      d[q + 3] = q2 > 1 ? 255 * (1.02 - q2) / 0.02 : 255;
    }
  }
  cg.putImageData(img, 0, 0);
  ctx.save();
  ctx.clip(path);
  ctx.drawImage(cv, ox, oy, bw / k, bw / k);
  ctx.restore();
  cv.width = cv.height = 0;
  // the ink line, its rims: the lamp's white along the top, the trail's orange down the right
  ctx.strokeStyle = '#1a0804';
  ctx.lineWidth = 1.8;
  ctx.stroke(path);
  ctx.save();
  ctx.clip(path);
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = rgba('#fff2dc', 0.5);
  ctx.translate(0, 2.2);
  ctx.stroke(path);
  ctx.translate(-2.4, -2.2);
  ctx.strokeStyle = rgba('#ffa050', 0.8);
  ctx.stroke(path);
  ctx.restore();
  // the hard specular of the lamp on the wet sauce, and a smaller one
  ctx.fillStyle = rgba('#ffffff', 0.9);
  ctx.beginPath();
  ctx.ellipse(x + 4, y - r * 0.6, 5, 2, -0.12, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 13, y - r * 0.5, 1.8, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The bonk, still: the ring round the contact point and the sauce sprayed off the shoe. */
const HIT: [number, number] = [BALL.x - BALL.r * 0.56, BALL.y];
function bonk(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, HIT[0], HIT[1], 30, '#ffd090', 0.5);
  ctx.restore();
  // the impact ring: an ellipse round the contact, broken into dashes, and short strike lines
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#fff8ec', 1);
  ctx.lineWidth = 2.8;
  ctx.setLineDash([8, 5]);
  ctx.beginPath();
  ctx.ellipse(HIT[0], HIT[1], 22, 30, 0, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 7; i++) {
    const a = -1.4 + i * 0.47 + Math.PI;
    const r0 = 34;
    const r1 = 44 + hash(i, 121) * 8;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(HIT[0] + Math.cos(a) * r0 * 0.75, HIT[1] + Math.sin(a) * r0);
    ctx.lineTo(HIT[0] + Math.cos(a) * r1 * 0.75, HIT[1] + Math.sin(a) * r1);
    ctx.stroke();
  }
  // sauce sprayed off it
  for (let i = 0; i < 14; i++) {
    const a = Math.PI + (hash(i, 131) - 0.5) * 2.6;
    const d = 16 + hash(i, 132) * 26;
    ctx.fillStyle = hash(i, 133) > 0.4 ? '#c02a18' : '#ff6a30';
    ctx.beginPath();
    ctx.ellipse(HIT[0] + Math.cos(a) * d * 0.8 + 12, HIT[1] + Math.sin(a) * d, 1.6 + hash(i, 134) * 1.8, 1.2, a, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export const RICOCHET_CARD: CardSceneSpec = {
  id: 'ricochet',
  frame: 'window',
  motion: 'idle',
  focus: { x: 300, y: 170, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'steve', box: FOOT_BOX, draw: (ctx) => steve(ctx) },
    { id: 'bonk', draw: (ctx) => bonk(ctx) },
    { id: 'glass', draw: (ctx) => glass(ctx) },
    { id: 'ball', motion: 'sprite', box: BALL_BOX, draw: (ctx) => meatball(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.15 }),
  shade: L.shade({ w: W, h: H }, 0.44, 0.35),
};

/** The beat's length (s): its ramps at the edges are 0.1 s of it. */
const DUR = 1.2;

/** Steve's leg on the screen (it comes down from the card's top to his shoe): what passes behind it is hidden. */
const LEG_POLY: [number, number][] = [
  [203, -2],
  [281, -2],
  [283, 150],
  [214, 150],
];
/** Whether (x, y) is in front of the court where nothing of it shows: behind Steve's leg or shoe, or the meatball. */
function hidden(x: number, y: number, pad: number): number {
  // (soft-edged: 0 clear, 1 hidden)
  let h = 0;
  if (y < 150 + pad) {
    const t = (y + 2) / 152;
    const l = LEG_POLY[0][0] + (LEG_POLY[3][0] - LEG_POLY[0][0]) * t;
    const r = LEG_POLY[1][0] + (LEG_POLY[2][0] - LEG_POLY[1][0]) * t;
    h = Math.max(h, sat(Math.min(x - l + pad, r - x + pad) / pad));
  }
  // the shoe, an ellipse round its body
  h = Math.max(h, sat(1 - (Math.hypot((x - FOOT.x - 2) / 58, (y - FOOT.y + 46) / 56) - 1) * 6));
  h = Math.max(h, sat(1 - (Math.hypot(x - BALL.x, y - BALL.y) - BALL.r) / pad));
  return h;
}

/** The ambient (all loop, under the beat): the path still burning, a pulse of heat running along it from the front
 *  wall's splat to the side wall's and on into the ball, again and again (behind Steve's leg where the path is); and
 *  dust sinking through the court light's cone round him. */
function ricochetAmbient(k: CardLive) {
  const pts = pathPts();
  // the path by its length, 0…1
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const at = (s: number): { x: number; y: number; w: number } => {
    const d = s * len[len.length - 1];
    let i = 1;
    while (i < len.length - 1 && len[i] < d) i++;
    const f = (d - len[i - 1]) / (len[i] - len[i - 1] || 1);
    const a = pts[i - 1];
    const b = pts[i];
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, w: a.w + (b.w - a.w) * f };
  };
  const dust = ambientMotes({
    box: { x: 96, y: 4, w: 350, h: T_AT[1] - 4 },
    n: 52,
    down: true,
    cross: 1,
    size: [0.9, 1.8],
    col: '#fff0d8',
    a: 1,
    // lit in the lamp's cone (its haze's trapezoid), none over Steve or the ball
    lit: (x, y) => {
      const t = y / T_AT[1];
      const l = 250 + (T_AT[0] - 170 - 250) * t;
      const r = 350 + (T_AT[0] + 170 - 350) * t;
      return sat(Math.min(x - l, r - x) / 24) * (1 - hidden(x, y, 8)) * (0.45 + 0.55 * t);
    },
    calm: k.calm,
  });
  /** How clear of the splats a point on the path is (they lie over it). */
  const clear = (q: { x: number; y: number }): number => smooth(16, 30, Math.hypot(q.x - A[0], q.y - A[1])) * smooth(12, 28, Math.hypot(q.x - B[0], q.y - B[1]));
  /** Pulses along the path: how many, and the times each runs it in a loop. */
  const NP = k.calm ? 2 : 3;
  const RUNS = 2;
  return {
    draw(ctx: Ctx, p: number) {
      dust.draw?.(ctx, p, -1);
      ctx.save();
      // (hidden behind his leg: the path runs behind it)
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      LEG_POLY.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.clip('evenodd');
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let j = 0; j < NP; j++) {
        const s = (p * RUNS + j / NP) % 1;
        const q = at(s);
        // (out from under the front wall's splat, under the side wall's as it bounces there, gone into the ball: the
        // splats lie over the path, and it never pops)
        const a = clear(q) * (1 - smooth(0.84, 0.95, s));
        if (a <= 0.01) continue;
        // a short hot streak behind it, along the path
        for (let m = 1; m <= 6; m++) {
          const b = at(Math.max(0, s - m * 0.012));
          const c = at(Math.max(0, s - (m - 1) * 0.012));
          ctx.strokeStyle = rgba(m < 3 ? '#fff2d0' : '#ffa050', a * Math.min(clear(b), clear(c)) * (0.85 - m * 0.12));
          ctx.lineWidth = Math.max(0.8, c.w * (0.5 - m * 0.06));
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(c.x, c.y);
          ctx.stroke();
        }
        glowFast(ctx, q.x, q.y, q.w * 1.6, '#ff8a3a', 0.55 * a);
        glowFast(ctx, q.x, q.y, q.w * 0.6, '#fff4dc', 0.7 * a);
        // (where the path is broad and already white-hot, near the ball, the pulse swells its glow past the path's edges
        // so it still reads as a wave of heat)
        const broad = smooth(7, 14, q.w);
        if (broad > 0) glowFast(ctx, q.x, q.y, q.w * 2.6, '#ff7a30', 0.4 * a * broad);
      }
      ctx.restore();
    },
  };
}

registerCardScene(
  RICOCHET_CARD,
  rareLive({
    loop: 5,
    at: 1.5,
    dur: DUR,
    sprites: { ball: 1 },
    ambient: ricochetAmbient,
    setup(k) {
      const s = k.sprite('ball');
      s.pivot = [HIT[0], HIT[1]];
      /** The bonk's attack: the squash, the flash, the ring and the flecks come on over its first 0.1 s (the squash's
       *  spring a touch softer for it, its wobble the same). */
      const IN = 0.1 / DUR;
      return {
        beat(u) {
          // it bonks again: squashed flat against the shoe, then springing back round
          const v = spring(u, 4, IN);
          s.scaleX = 1 - 0.22 * v;
          s.scaleY = 1 + 0.16 * v;
          s.x = -3 * v;
        },
        draw(ctx, u) {
          const f = flash(u, 0.35, IN);
          if (f > 0) glowFast(ctx, HIT[0], HIT[1], 60, '#ffd090', 0.5 * f);
          // the ring going out
          const t = Math.min(1, u / 0.6);
          if (t < 1) {
            ctx.strokeStyle = rgba('#fff4e0', 0.9 * (1 - t) * rise(u, IN));
            ctx.lineWidth = 3 * (1 - t) + 0.5;
            ctx.beginPath();
            ctx.ellipse(HIT[0], HIT[1], 20 + t * 46, 28 + t * 60, 0, 0, TAU);
            ctx.stroke();
          }
          // flecks of sauce flying off
          const fade = (1 - u) * rise(u, IN);
          for (let i = 0; i < 10; i++) {
            const a = Math.PI + (hash(i, 141) - 0.5) * 2.4;
            const sp = 50 + hash(i, 142) * 60;
            const x = HIT[0] + Math.cos(a) * sp * u;
            const y = HIT[1] + Math.sin(a) * sp * u + 80 * u * u;
            ctx.fillStyle = rgba('#d0341c', fade);
            ctx.beginPath();
            ctx.arc(x, y, 1.6 + hash(i, 143) * 1.4, 0, TAU);
            ctx.fill();
          }
        },
      };
    },
  }),
);
