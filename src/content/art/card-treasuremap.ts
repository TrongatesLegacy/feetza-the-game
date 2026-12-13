// Treasure Map's card (Epic: a window, always moving): the temple (the Epic gate, TM2). A jungle temple's corridor of
// carved stone running away from us by torchlight to a giant carved face at its far end, its mouth a dark doorway:
// flagstones and block walls in one perspective (painted pixel by pixel, lit by the torches and a shaft of daylight
// through a hole in the roof), a step-fret frieze along both walls, a row of dart holes, roots and vines hanging,
// spilt gold coins and old bones on the floor. On a pedestal in the shaft of light stands a golden idol (a pizza
// slice with a face). Toe-Sock Tina reaches up and snatches it; click, the pedestal sinks, dust trickles from the
// roof, the ground shakes, and a huge round boulder rolls out of the face's mouth. She runs at us, the idol held in her
// toes, darts zipping across behind her, the boulder gaining, leaps up out of the picture just in time, and the
// boulder thunders up and over us. The dust settles, a new idol rises out of the pedestal, and she drops back in and
// creeps back to it.
//
// Far to near: the corridor (one painted ground: floor, walls, roof and the face), the shaft of light, the torches,
// the pedestal; live: the torches' flames and their flicker, the shaft's motes, the idol, the foot, the boulder, the
// darts, the dust.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { billows, fireJet } from '../../art/scene/fx';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegOn, drawLitFoot, legTop, litFootSteps } from '../../art/scene/litFoot';
import { texture } from '../../art/scene/texture';
import { GOLD_COL, coin, goldSolid, twinkle } from '../../art/scene/treasure';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('treasuremap');

const W = 560;
const H = 300;
const LOOP = 8;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#1a120c';

// ——— the corridor in 3D: the eye at the origin looking down +Z, the floor a unit below it ———

const HY = 128;
const VX = 280;
const F = 172;
const FLOOR = -1;
const ROOF = 1.25;
const WALL = 1.5;
const END = 8;
/** A point of the corridor on the screen. */
const sx = (X: number, Z: number) => VX + (X * F) / Z;
const sy = (Y: number, Z: number) => HY - (Y * F) / Z;
/** The torches: on the walls at about shoulder height, two near, two further, two by the face. */
const TORCHES: [number, number, number][] = [
  [-1.42, 0.3, 1.9],
  [1.42, 0.3, 2.9],
  [-1.42, 0.3, 4.8],
  [1.42, 0.3, 5.8],
  [-1.42, 0.3, 7.6],
  [1.42, 0.3, 7.6],
];
/** The pedestal (its top's height) and where the shaft of light falls. */
const PED = { X: 0.62, Z: 2.7, top: -0.42 };
/** The beats: reach, the snatch, the rumble, the boulder out, the run, the leap, the boulder over us, the dust, the
 *  new idol, back in. */
const B = { snatch: 0.5, rumble: 0.8, out0: 1.0, run0: 1.8, leap: 5.0, over: 5.6, clear: 5.75, rise: 6.0, back: 6.3 };
/** The still: mid-run, the idol in her toes, the boulder big behind her, a dart zipping past. */
const STILL_T = 4.2;

// ——— a little noise ———

function vn(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const h = (i: number, j: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
const h2 = (i: number, j: number, seed: number) => {
  const s = Math.sin(i * 12.9898 + j * 78.233 + seed * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

/** The stone: blocks `bw` × `bh` laid in courses (each other course offset half a block), each block its own tone, the
 *  joints dark and a little lit on their lower lip; chips, cracks and moss. Returns [r, g, b] (0…1) and how mossy. */
function blocks(u: number, v: number, bw: number, bh: number, fw: number, seed: number): [number, number, number, number] {
  const row = Math.floor(v / bh);
  const uu = u / bw + (row % 2 ? 0.5 : 0);
  const col = Math.floor(uu);
  const fu = uu - col;
  const fv = v / bh - row;
  const jt = 0.035 + fw * 0.6;
  const ju = Math.min(fu, 1 - fu) * bw;
  const jv = Math.min(fv, 1 - fv) * bh;
  const joint = Math.min(ju, jv);
  const tone = h2(col, row, seed);
  let r = 0.5 + tone * 0.14;
  let g = 0.47 + tone * 0.12;
  let b = 0.4 + tone * 0.08;
  // the block's face: weathered, worn rounder at its edges
  const n = vn(u * 7, v * 7, seed + 3) * 0.6 + vn(u * 23, v * 23, seed + 5) * 0.4;
  r *= 0.82 + n * 0.3;
  g *= 0.82 + n * 0.3;
  b *= 0.82 + n * 0.28;
  const edge = sat(1 - joint / 0.09);
  r *= 1 - edge * 0.22;
  g *= 1 - edge * 0.22;
  b *= 1 - edge * 0.2;
  // a crack across some blocks
  if (h2(col, row, seed + 9) > 0.7) {
    const cl = Math.abs(fv - 0.5 - (fu - 0.5) * (h2(col, row, seed + 11) - 0.5) * 1.6 - Math.sin(fu * 9) * 0.04);
    if (cl < 0.03 + fw * 2) {
      r *= 0.45;
      g *= 0.45;
      b *= 0.45;
    }
  }
  if (joint < jt) {
    const k = 1 - joint / jt;
    r *= 1 - k * 0.75;
    g *= 1 - k * 0.72;
    b *= 1 - k * 0.7;
  }
  const moss = sat((vn(u * 2.2, v * 2.2, seed + 21) - 0.5) * 3) * (0.5 + edge * 0.5);
  return [r, g, b, moss];
}

/** The corridor, pixel by pixel: each pixel's ray hits the floor, the roof, a wall or the far end; its stone lit by
 *  the torches (warm, falling off, turned by how the surface faces them) and the daylight's pool round the pedestal,
 *  a cool green dark in the shade, the far air darkening. */
function corridorShade(px: number, py: number, fw0: number): [number, number, number] {
  const dx = (px - VX) / F;
  const dy = -(py - HY) / F;
  let t = END;
  let kind = 4;
  if (dy < 0) {
    const tt = FLOOR / dy;
    if (tt < t) {
      t = tt;
      kind = 0;
    }
  }
  if (dy > 0) {
    const tt = ROOF / dy;
    if (tt < t) {
      t = tt;
      kind = 1;
    }
  }
  if (dx < 0) {
    const tt = -WALL / dx;
    if (tt < t) {
      t = tt;
      kind = 2;
    }
  }
  if (dx > 0) {
    const tt = WALL / dx;
    if (tt < t) {
      t = tt;
      kind = 3;
    }
  }
  const X = dx * t;
  const Y = dy * t;
  const Z = t;
  const fw = (fw0 * Z) / F;
  let n: [number, number, number];
  let c: [number, number, number, number];
  let extra = 0;
  if (kind === 0) {
    n = [0, 1, 0];
    c = blocks(X + 7, Z, 0.62, 0.62, fw, 3);
    // the floor's grime, darker along the walls, a worn path down the middle
    const wall = sat((Math.abs(X) - 0.9) / 0.6);
    c[0] *= 1 - wall * 0.3;
    c[1] *= 1 - wall * 0.28;
    c[2] *= 1 - wall * 0.25;
    c[3] *= 0.3 + wall;
  } else if (kind === 1) {
    n = [0, -1, 0];
    c = blocks(X + 7, Z, 0.9, 0.5, fw, 7);
    c[0] *= 0.7;
    c[1] *= 0.7;
    c[2] *= 0.7;
    c[3] = 0;
  } else if (kind === 4) {
    n = [0, 0, -1];
    c = blocks(X + 7, Y + 3, 0.5, 0.3, fw, 11);
    c[3] *= 0.5;
  } else {
    n = kind === 2 ? [1, 0, 0] : [-1, 0, 0];
    c = blocks(Z, Y + 3, 0.72, 0.3, fw, kind === 2 ? 13 : 17);
    // the frieze: a step-fret band along the wall, cut in; and the dart holes, a row at shin height
    if (Y > 0.62 && Y < 0.86) {
      const fu = (Z / 0.24) % 2;
      const fv = (Y - 0.62) / 0.24;
      const step = fu < 1 ? (fv > fu ? 1 : 0) : fv < fu - 1 ? 1 : 0;
      const edge = Math.min(Math.abs(fv - (fu % 1)), Math.abs(fv - 0.08), Math.abs(fv - 0.92));
      if (edge < 0.05 + fw * 2) {
        c[0] *= 0.6;
        c[1] *= 0.6;
        c[2] *= 0.6;
      } else if (step) {
        c[0] *= 1.06;
        c[1] *= 1.05;
        c[2] *= 1.03;
      }
      c[3] = 0;
    }
    if (Math.abs(Y + 0.42) < 0.12 && Z > 1.2) {
      const hz = ((Z - 0.3) % 0.9) - 0.45;
      const d = Math.hypot(hz, Y + 0.42);
      if (d < 0.045 + fw) {
        c[0] = 0.02;
        c[1] = 0.015;
        c[2] = 0.01;
        c[3] = 0;
      } else if (d < 0.07 + fw) extra = -0.4;
    }
    // moss grows up from the floor
    c[3] *= sat((0.2 - Y) / 1.2) * 1.4;
  }
  // moss: a green over the stone where it grows
  const m = sat(c[3]) * 0.75;
  let r = lerp(c[0], 0.2, m);
  let g = lerp(c[1], 0.34, m);
  let b = lerp(c[2], 0.12, m);
  // the light
  let lr = 0.05;
  let lg = 0.07;
  let lb = 0.06;
  for (const [tx, ty, tz] of TORCHES) {
    const lx = tx - X;
    const ly = ty - Y;
    const lz = tz - Z;
    const d2 = lx * lx + ly * ly + lz * lz;
    const d = Math.sqrt(d2);
    const ndl = Math.max(0, (n[0] * lx + n[1] * ly + n[2] * lz) / d);
    // (a wall's own torch lights it as a pool round the bracket)
    const k = ((ndl * 0.85 + 0.15) * 2.1) / (1 + d2 * 2.2);
    lr += k * 1.0;
    lg += k * 0.58;
    lb += k * 0.26;
  }
  // the daylight's pool on the floor round the pedestal, and its spill up the walls
  if (kind === 0) {
    const d2 = (X - PED.X) ** 2 + (Z - PED.Z) ** 2 * 0.8;
    const k = Math.exp(-d2 / 0.35) * 0.9;
    lr += k * 0.95;
    lg += k * 0.92;
    lb += k * 0.8;
  }
  r *= lr * (1 + extra);
  g *= lg * (1 + extra);
  b *= lb * (1 + extra);
  // the far air: a dark, warm murk
  const fog = 1 - Math.exp(-Math.max(0, Z - 1.2) * 0.13);
  r = lerp(r, 0.06, fog);
  g = lerp(g, 0.045, fog);
  b = lerp(b, 0.03, fog);
  // tone: a soft shoulder so the torch pools don't clip
  const tm = (v: number) => 1 - Math.exp(-v * 1.6);
  return [tm(r) * 255, tm(g) * 255, tm(b) * 255];
}

// ——— the still world ———

function corridor(ctx: Ctx): void {
  const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  const Wp = Math.round(W * k);
  const Hp = Math.round(H * k);
  const [c, x] = makeCanvas(Wp, Hp);
  const img = x.createImageData(Wp, Hp);
  for (let j = 0; j < Hp; j++)
    for (let i = 0; i < Wp; i++) {
      const [r, g, b] = corridorShade((i + 0.5) / k, (j + 0.5) / k, 1 / k);
      const p = (j * Wp + i) * 4;
      img.data[p] = r;
      img.data[p + 1] = g;
      img.data[p + 2] = b;
      img.data[p + 3] = 255;
    }
  x.putImageData(img, 0, 0);
  ctx.drawImage(c, 0, 0, W, H);
  // the stone's grain over the walls and the floor
  texture(ctx, 'stone', (g) => g.rect(0, 0, W, H), { x: 0, y: 0, w: W, h: H }, { scale: 30, alpha: 0.3 });
}

/** The face at the far end: a great carved head in the end wall, its brow and cheeks, its eyes, its open mouth the
 *  dark doorway the boulder comes out of. */
const MOUTH = { x: VX, y: sy(-0.42, END), rx: (0.68 * F) / END, ry: (0.58 * F) / END };
function face(ctx: Ctx): void {
  const s = F / END;
  const cx = VX;
  const top = sy(0.95, END);
  const bot = sy(FLOOR, END);
  const hw = 1.18 * s;
  // the head's mass: a slab carved in relief, lit by the two torches by it
  const head = (c: Ctx) => {
    c.moveTo(cx - hw, bot);
    c.lineTo(cx - hw, top + 6);
    c.quadraticCurveTo(cx, top - 6, cx + hw, top + 6);
    c.lineTo(cx + hw, bot);
    c.closePath();
  };
  solid(ctx, head, { x: cx - hw, y: top - 6, w: hw * 2, h: bot - top + 6 }, 'stone', '#6a6250', { line: 1.4, ink: INK });
  // the brow: a heavy ridge, its underside in shadow
  ctx.fillStyle = rgba('#000000', 0.45);
  ctx.fillRect(cx - hw * 0.8, top + 16, hw * 1.6, 4);
  ctx.fillStyle = rgba('#ffcf8a', 0.3);
  ctx.fillRect(cx - hw * 0.8, top + 13, hw * 1.6, 3);
  // the eyes: deep square sockets with a glint of gold in each
  for (const sgn of [-1, 1]) {
    const ex = cx + sgn * hw * 0.42;
    ctx.fillStyle = '#0a0604';
    ctx.fillRect(ex - 6, top + 21, 12, 8);
    ctx.fillStyle = rgba('#ffd060', 0.85);
    ctx.fillRect(ex - 1.4, top + 24, 2.8, 2.2);
  }
  // the nose's broad shadow
  ctx.fillStyle = rgba('#000000', 0.35);
  ctx.beginPath();
  ctx.moveTo(cx - 4, top + 28);
  ctx.lineTo(cx + 6, top + 28);
  ctx.lineTo(cx + 9, top + 38);
  ctx.lineTo(cx - 7, top + 38);
  ctx.closePath();
  ctx.fill();
  // the mouth: the doorway, its lips carved round it, teeth along its top
  ctx.fillStyle = '#3a3226';
  ctx.beginPath();
  ctx.ellipse(MOUTH.x, MOUTH.y, MOUTH.rx + 5, MOUTH.ry + 4, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#050302';
  ctx.beginPath();
  ctx.ellipse(MOUTH.x, MOUTH.y, MOUTH.rx, MOUTH.ry, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8a8068';
  for (let i = 0; i < 6; i++) {
    const tx = MOUTH.x - MOUTH.rx * 0.7 + i * MOUTH.rx * 0.28;
    ctx.beginPath();
    ctx.moveTo(tx - 2.6, MOUTH.y - MOUTH.ry * 0.9);
    ctx.lineTo(tx + 2.6, MOUTH.y - MOUTH.ry * 0.9);
    ctx.lineTo(tx, MOUTH.y - MOUTH.ry * 0.9 + 5);
    ctx.closePath();
    ctx.fill();
  }
  // its lit edges, from the torches either side
  ctx.strokeStyle = rgba('#ffb060', 0.35);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - hw + 1, bot);
  ctx.lineTo(cx - hw + 1, top + 6);
  ctx.moveTo(cx + hw - 1, bot);
  ctx.lineTo(cx + hw - 1, top + 6);
  ctx.stroke();
}

/** A torch on its iron bracket (its flame is live), its soot up the wall. */
function torchBracket(ctx: Ctx, X: number, Y: number, Z: number): void {
  const x = sx(X, Z);
  const y = sy(Y, Z);
  const s = F / Z / 172;
  // soot
  const g = ctx.createRadialGradient(x, y - 30 * s, 2, x, y - 30 * s, 30 * s);
  g.addColorStop(0, rgba('#0a0604', 0.6));
  g.addColorStop(1, rgba('#0a0604', 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - 30 * s, y - 60 * s, 60 * s, 60 * s);
  // the bracket and the torch's shaft, leaning out of the wall
  const lean = X < 0 ? 1 : -1;
  ctx.strokeStyle = '#2a201a';
  ctx.lineWidth = Math.max(1, 4 * s);
  ctx.beginPath();
  ctx.moveTo(x, y + 12 * s);
  ctx.lineTo(x + lean * 8 * s, y + 4 * s);
  ctx.stroke();
  ctx.strokeStyle = '#6a4424';
  ctx.lineWidth = Math.max(1.2, 6 * s);
  ctx.beginPath();
  ctx.moveTo(x + lean * 2 * s, y + 22 * s);
  ctx.lineTo(x + lean * 10 * s, y - 4 * s);
  ctx.stroke();
  ctx.fillStyle = '#3a2416';
  ctx.beginPath();
  ctx.ellipse(x + lean * 10 * s, y - 5 * s, 5 * s, 3 * s, 0, 0, TAU);
  ctx.fill();
}
const torchTip = (X: number, Y: number, Z: number): [number, number, number] => {
  const s = F / Z / 172;
  const lean = X < 0 ? 1 : -1;
  return [sx(X, Z) + lean * 10 * s, sy(Y, Z) - 7 * s, s];
};

/** The pedestal: a carved stone drum in the shaft of light, its top a dish (it sinks a little when the idol's taken). */
function pedestalAt(ctx: Ctx, sink: number): void {
  const Z = PED.Z;
  const x = sx(PED.X, Z);
  const yb = sy(FLOOR, Z);
  const yt = sy(PED.top, Z) + sink;
  const hw = (0.2 * F) / Z;
  groundShadow(ctx, x + hw * 0.4, yb + 1, hw * 1.4, hw * 0.25, 0.55, '#0a0604');
  const body = (c: Ctx) => c.rect(x - hw, yt, hw * 2, yb - yt);
  solid(ctx, body, { x: x - hw, y: yt, w: hw * 2, h: yb - yt }, 'stone', '#9a8e74', { line: CARD_LINE * 0.8, ink: INK });
  // carved bands
  ctx.fillStyle = rgba('#000000', 0.3);
  ctx.fillRect(x - hw, yt + 6, hw * 2, 2);
  ctx.fillRect(x - hw, yb - 8, hw * 2, 2);
  ctx.fillStyle = rgba('#fff0c8', 0.3);
  ctx.fillRect(x - hw, yt + 8, hw * 2, 1.2);
  // its top
  ctx.fillStyle = '#b8aa88';
  ctx.beginPath();
  ctx.ellipse(x, yt, hw * 1.12, hw * 0.24, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

/** The shaft of daylight through the roof onto the pedestal: a beam of dusty light (added). */
function shaftLight(ctx: Ctx): void {
  const x0 = sx(PED.X - 0.12, PED.Z);
  const x1 = sx(PED.X + 0.12, PED.Z);
  const xb0 = sx(PED.X - 0.42, PED.Z);
  const xb1 = sx(PED.X + 0.42, PED.Z);
  const yt = sy(ROOF, PED.Z);
  const yb = sy(FLOOR, PED.Z) + 6;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, yt, 0, yb);
  g.addColorStop(0, rgba('#fff4d8', 0.28));
  g.addColorStop(1, rgba('#fff4d8', 0.1));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x0, yt);
  ctx.lineTo(x1, yt);
  ctx.lineTo(xb1, yb);
  ctx.lineTo(xb0, yb);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // the hole in the roof it comes through
  ctx.fillStyle = '#f8f0d8';
  ctx.beginPath();
  ctx.ellipse((x0 + x1) / 2, yt + 1, (x1 - x0) * 0.7, 3, 0, 0, TAU);
  ctx.fill();
}

/** Roots and vines hanging from the roof near us, with leaves. */
function vines(ctx: Ctx, r: R, t: number, sway: number): void {
  const list: [number, number, number][] = [
    [38, 92, 0],
    [70, 64, 1],
    [500, 84, 2],
    [530, 120, 3],
    [190, 40, 4],
    [400, 36, 5],
  ];
  ctx.save();
  ctx.lineCap = 'round';
  for (const [x, len, i] of list) {
    const sw = Math.sin(t * w(1) + i * 1.7) * 2 + sway * Math.sin(t * 9 + i) * 6;
    ctx.strokeStyle = i < 4 ? '#2a3a18' : '#1e2a12';
    ctx.lineWidth = i < 4 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(x, -4);
    ctx.quadraticCurveTo(x + sw * 0.5 + (hash(i) - 0.5) * 10, len * 0.5, x + sw, len);
    ctx.stroke();
    for (let k = 1; k < 6; k++) {
      const u = k / 6;
      const lx = x + sw * u * u + (hash(i) - 0.5) * 10 * u;
      const ly = len * u;
      ctx.fillStyle = k % 2 ? '#4a6a24' : '#3a5a1c';
      ctx.beginPath();
      ctx.ellipse(lx + (k % 2 ? 5 : -5), ly, 5, 2.4, k % 2 ? 0.5 : -0.5, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  void r;
}

/** Odds and ends on the floor: spilt gold coins glinting in the torchlight, a broken pot, an old skull and bones. */
function floorThings(ctx: Ctx, r: R): void {
  // coins in two spills
  for (const [X, Z, n] of [[-0.9, 1.35, 7], [1.05, 1.8, 5], [-0.6, 3.6, 4], [0.95, 1.12, 4], [-0.15, 1.05, 2], [0.4, 1.3, 3], [1.25, 1.4, 3]] as const) {
    for (let i = 0; i < n; i++) {
      const xx = X + (r() - 0.5) * 0.4;
      const zz = Z + (r() - 0.5) * 0.3;
      const rad = (0.055 * F) / zz;
      coin(ctx, sx(xx, zz), sy(FLOOR, zz) - rad * 0.3, rad, { turn: 1.15 + r() * 0.25, rot: (r() - 0.5) * 0.4 });
    }
  }
  // a skull and two bones by the left wall
  const kx = sx(-1.15, 1.6);
  const ky = sy(FLOOR, 1.6);
  ctx.strokeStyle = '#d8ccb0';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(kx + 10, ky - 2);
  ctx.lineTo(kx + 44, ky + 6);
  ctx.moveTo(kx + 18, ky + 8);
  ctx.lineTo(kx + 40, ky - 6);
  ctx.stroke();
  groundShadow(ctx, kx + 4, ky + 2, 16, 4, 0.5, '#0a0604');
  const sk = (c: Ctx) => {
    c.ellipse(kx, ky - 10, 13, 11, 0, 0, TAU);
  };
  solid(ctx, sk, { x: kx - 13, y: ky - 21, w: 26, h: 22 }, 'stone', '#e0d4b8', { line: 1.4, ink: INK });
  ctx.fillStyle = '#2a1e14';
  ctx.fillRect(kx - 8, ky - 2, 16, 5);
  ctx.beginPath();
  ctx.ellipse(kx - 5, ky - 11, 3.6, 4, 0, 0, TAU);
  ctx.ellipse(kx + 5, ky - 11, 3.6, 4, 0, 0, TAU);
  ctx.fill();
  // a broken pot on the right
  const px = sx(1.2, 2.3);
  const py = sy(FLOOR, 2.3);
  groundShadow(ctx, px + 6, py + 1, 20, 4, 0.5, '#0a0604');
  const pot = (c: Ctx) => {
    c.moveTo(px - 16, py);
    c.quadraticCurveTo(px - 24, py - 20, px - 10, py - 30);
    c.lineTo(px - 4, py - 22);
    c.lineTo(px + 2, py - 32);
    c.lineTo(px + 10, py - 26);
    c.quadraticCurveTo(px + 24, py - 16, px + 14, py);
    c.closePath();
  };
  solid(ctx, pot, { x: px - 24, y: py - 32, w: 48, h: 32 }, 'stone', '#a8582a', { line: 1.4, ink: INK });
  ctx.strokeStyle = rgba('#f0c890', 0.5);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(px - 18, py - 12);
  ctx.lineTo(px + 18, py - 12);
  ctx.stroke();
}

/** A carved mask in a wall's stone, between Z0 and Z1 and Y0 and Y1 (the left wall or the right): a slab in relief
 *  with a heavy brow, round staring eyes, a flat nose and a grimacing mouth, its grooves dark, its lips lit by the
 *  torches. Drawn through the wall's perspective. */
function wallMask(ctx: Ctx, side: -1 | 1, Z0: number, Z1: number, Y0: number, Y1: number): void {
  const X = side * WALL;
  // (u across the mask, from its near edge to its far one; v up it)
  const pt = (u: number, v: number): [number, number] => {
    const Z = lerp(Z0, Z1, u);
    return [sx(X, Z), sy(lerp(Y0, Y1, v), Z)];
  };
  const poly = (pts: [number, number][]) => {
    ctx.beginPath();
    pts.forEach(([u, v], i) => {
      const [x, y] = pt(u, v);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.closePath();
  };
  const ell = (cu: number, cv: number, ru: number, rv: number) => {
    const pts: [number, number][] = [];
    for (let i = 0; i < 16; i++) pts.push([cu + Math.cos((i / 16) * TAU) * ru, cv + Math.sin((i / 16) * TAU) * rv]);
    poly(pts);
  };
  // the slab, its shadow on the wall on the far side
  poly([[0.06, -0.02], [1.02, -0.02], [1.02, 1.0], [0.06, 1.0]]);
  ctx.fillStyle = rgba('#050302', 0.5);
  ctx.fill();
  poly([[0, 0], [0.96, 0], [0.96, 1.02], [0, 1.02]]);
  ctx.fillStyle = '#6e6450';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // the brow and the cheeks
  poly([[0.1, 0.72], [0.86, 0.72], [0.8, 0.84], [0.16, 0.84]]);
  ctx.fillStyle = rgba('#ffd090', 0.3);
  ctx.fill();
  poly([[0.1, 0.68], [0.86, 0.68], [0.86, 0.72], [0.1, 0.72]]);
  ctx.fillStyle = rgba('#000000', 0.5);
  ctx.fill();
  // the eyes: deep round sockets, a pupil of jade
  for (const cu of [0.3, 0.66]) {
    ell(cu, 0.56, 0.11, 0.1);
    ctx.fillStyle = '#120c08';
    ctx.fill();
    ell(cu, 0.55, 0.045, 0.045);
    ctx.fillStyle = '#3a8a6a';
    ctx.fill();
  }
  // the nose and the mouth: a grimace with square teeth
  poly([[0.42, 0.5], [0.54, 0.5], [0.58, 0.36], [0.38, 0.36]]);
  ctx.fillStyle = rgba('#000000', 0.35);
  ctx.fill();
  poly([[0.18, 0.28], [0.78, 0.28], [0.72, 0.12], [0.24, 0.12]]);
  ctx.fillStyle = '#0e0806';
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const u0 = 0.26 + i * 0.1;
    poly([[u0, 0.28], [u0 + 0.07, 0.28], [u0 + 0.07, 0.21], [u0, 0.21]]);
    ctx.fillStyle = '#a89c80';
    ctx.fill();
  }
  // moss in its grooves
  poly([[0.0, 0.0], [0.4, 0.0], [0.3, 0.08], [0.0, 0.14]]);
  ctx.fillStyle = rgba('#3a5a1c', 0.6);
  ctx.fill();
}

function world(ctx: Ctx, r: R): void {
  corridor(ctx);
  face(ctx);
  wallMask(ctx, -1, 2.3, 3.4, -0.3, 0.55);
  wallMask(ctx, 1, 3.6, 4.6, -0.3, 0.55);
  for (const [X, Y, Z] of TORCHES) torchBracket(ctx, X, Y, Z);
  shaftLight(ctx);
  floorThings(ctx, r);
}

// ——— the idol, the boulder and the foot (painted once) ———

/** The idol: a golden pizza slice standing on its crust, a little carved face (round eyes, a grin), pepperoni studs,
 *  on a stepped base; `s` units tall. Painted at 2 texels a unit of its height 40. */
const IDOL_H = 40;
function idolCanvas(): HTMLCanvasElement {
  const k = 2;
  const [c, x] = makeCanvas(36 * k, 46 * k);
  x.scale(k, k);
  x.translate(18, 44);
  // the base
  goldSolid(x, (g) => g.rect(-12, -6, 24, 6), { x: -12, y: -6, w: 24, h: 6 }, { line: 1, polish: 0.5 });
  goldSolid(x, (g) => g.rect(-9, -9, 18, 3.5), { x: -9, y: -9, w: 18, h: 3.5 }, { line: 1, polish: 0.5 });
  // the slice: point up, its crust along the base
  const slice = (g: Ctx) => {
    g.moveTo(-12, -9);
    g.quadraticCurveTo(0, -12, 12, -9);
    g.lineTo(1, -IDOL_H);
    g.lineTo(-1, -IDOL_H);
    g.closePath();
  };
  goldSolid(x, slice, { x: -12, y: -IDOL_H, w: 24, h: IDOL_H - 9 }, { line: 1.2, polish: 0.8 });
  // the crust's roll
  goldSolid(x, (g) => g.ellipse(0, -11, 12.5, 3.2, 0, 0, TAU), { x: -12.5, y: -14.2, w: 25, h: 6.4 }, { line: 1, polish: 0.7 });
  // pepperoni studs
  for (const [px, py] of [[-4, -22], [4, -19], [0, -30]] as const) {
    x.fillStyle = GOLD_COL.lo;
    x.beginPath();
    x.arc(px, py, 2.2, 0, TAU);
    x.fill();
    x.fillStyle = GOLD_COL.hi;
    x.beginPath();
    x.arc(px - 0.6, py - 0.6, 0.9, 0, TAU);
    x.fill();
  }
  // the face: round eyes and a grin, carved
  x.fillStyle = '#5a2a04';
  x.beginPath();
  x.arc(-3.4, -16, 1.6, 0, TAU);
  x.arc(3.4, -16, 1.6, 0, TAU);
  x.fill();
  x.strokeStyle = '#5a2a04';
  x.lineWidth = 1.1;
  x.beginPath();
  x.arc(0, -15, 3.6, 0.3, Math.PI - 0.3);
  x.stroke();
  return c;
}

/** The boulder's surface unrolled along its roll (a band `BR` wide and its circumference long, 64 texels a radius):
 *  weathered stone in lumps, cracks, lichen and moss in patches; and its shading (a sphere lit by the torches either
 *  side and the warm floor below, the rim towards the far air). */
const BT = 48;
function boulderSkin(): HTMLCanvasElement {
  const wpx = BT * 2;
  const hpx = Math.round(TAU * BT);
  const [c, x] = makeCanvas(wpx, hpx);
  const img = x.createImageData(wpx, hpx);
  for (let j = 0; j < hpx; j++)
    for (let i = 0; i < wpx; i++) {
      const u = i / BT;
      const v = (j / hpx) * TAU;
      // (periodic in v so the band joins round)
      const cv = Math.cos(v) * 2.2;
      const sv = Math.sin(v) * 2.2;
      const n = vn(u * 3 + cv, sv + 9, 5) * 0.55 + vn(u * 8 + cv * 3, sv * 3 + 4, 7) * 0.3 + vn(u * 20 + cv * 7, sv * 7, 9) * 0.15;
      let r = 0.5 + n * 0.24;
      let g = 0.49 + n * 0.23;
      let b = 0.46 + n * 0.2;
      // cracks: thin dark lines where a noise crosses its middle
      const cr = Math.abs(vn(u * 2.5 + cv * 1.3, sv * 1.3 + 2, 13) - 0.5);
      if (cr < 0.025) {
        r *= 0.4;
        g *= 0.4;
        b *= 0.4;
      }
      // moss and lichen
      const m = sat((vn(u * 1.8 + cv, sv + 30, 17) - 0.66) * 4);
      r = lerp(r, 0.36, m * 0.45);
      g = lerp(g, 0.42, m * 0.45);
      b = lerp(b, 0.24, m * 0.45);
      // pits and grain
      const gr = vn(u * 40 + cv * 13, sv * 13 + 50, 19);
      const pit = gr < 0.12 ? 0.55 : gr > 0.9 ? 1.15 : 1;
      r *= pit;
      g *= pit;
      b *= pit;
      const p = (j * wpx + i) * 4;
      img.data[p] = r * 255;
      img.data[p + 1] = g * 255;
      img.data[p + 2] = b * 255;
      img.data[p + 3] = 255;
    }
  x.putImageData(img, 0, 0);
  return c;
}
function boulderShade(): HTMLCanvasElement {
  const S = 128;
  const [c, x] = makeCanvas(S, S);
  const img = x.createImageData(S, S);
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      const nx = (i + 0.5) / (S / 2) - 1;
      const ny = (j + 0.5) / (S / 2) - 1;
      const d2 = nx * nx + ny * ny;
      const p = (j * S + i) * 4;
      if (d2 > 1) continue;
      const nz = Math.sqrt(1 - d2);
      // torches either side, a little in front and above; the floor's warm bounce; the far air on its rim
      const l1 = Math.max(0, -nx * 0.75 - ny * 0.45 + nz * 0.5);
      const l2 = Math.max(0, nx * 0.75 - ny * 0.2 + nz * 0.45);
      const lb = Math.max(0, ny * 0.8 + nz * 0.1);
      const lit = l1 ** 1.4 * 1.05 + l2 ** 1.6 * 0.35 + lb * 0.18 + 0.04;
      // a multiply: white where lit, a deep warm brown where not, darkest round its edge (occlusion)
      const v = Math.min(1.2, lit) * (0.55 + nz * 0.45);
      img.data[p] = Math.min(255, 22 + v * 240);
      img.data[p + 1] = Math.min(255, 14 + v * 205);
      img.data[p + 2] = Math.min(255, 8 + v * 160);
      // (the edge feathered a little)
      img.data[p + 3] = Math.min(255, (1 - d2) * 255 * 30);
    }
  x.putImageData(img, 0, 0);
  return c;
}

const TORCH: FootLight = {
  key: { from: [-0.7, -0.4], lit: '#ffd8a0', shade: '#3a2a38' },
  wash: '#d8b898',
  bounce: { col: '#c87a40', a: 0.25 },
  rims: [
    { from: [-0.9, -0.3], col: '#ffb060', a: 0.9, w: 3 },
    { from: [0.9, -0.3], col: '#ffc890', a: 0.6, w: 2.5 },
  ],
};
/** The foot's width painted (its biggest, near us) and its id. */
const FW = 150;
const FOOT_ID = 'tina';
interface Parts {
  reach: LitFoot;
  run: LitFoot;
  idol: HTMLCanvasElement;
  skin: HTMLCanvasElement;
  shade: HTMLCanvasElement;
}
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const reach = legTop(yield* litFootSteps(FOOT_ID, pose({ curl: -0.45, wiggle: [0.3, -0.15, 0.2, -0.2, 0.25] }), FW, { leg: 70, light: TORCH }));
  yield;
  // running: the toes curled round the idol
  const run = legTop(yield* litFootSteps(FOOT_ID, pose({ curl: 0.55, wiggle: [0.15, -0.1, 0.1, -0.1, 0.15] }), FW, { leg: 70, light: TORCH }));
  yield;
  const idol = idolCanvas();
  yield;
  const skin = boulderSkin();
  yield;
  const shade = boulderShade();
  return (partsC.v = { reach, run, idol, skin, shade });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the beats ———

/** Where she is at t: her place in the corridor (X, Z), her lift off the floor (units on the screen), her lean and
 *  squash, the painting, and whether she holds the idol. */
interface FootAt {
  X: number;
  Z: number;
  lift: number;
  tilt: number;
  sx: number;
  sy: number;
  run: boolean;
  idol: boolean;
  on: boolean;
}
const RUN_X = 0.6;
function footAt(t: number): FootAt {
  const home = { X: PED.X + 0.02, Z: PED.Z - 0.12 };
  if (t < B.run0) {
    // reaching up for it, the snatch, frozen by the rumble, an "uh-oh" hop
    const reach = sstep(0, B.snatch, t) * (1 - sstep(B.snatch, B.snatch + 0.2, t));
    const uh = t > B.out0 ? Math.sin(sat((t - B.out0) / 0.35) * Math.PI) : 0;
    const shake = t > B.rumble ? Math.sin(t * 60) * 0.01 : 0;
    return { X: home.X, Z: home.Z, lift: reach * 6 + uh * 10, tilt: -reach * 0.08 + shake, sx: 1, sy: 1 + reach * 0.04, run: t > B.snatch + 0.1, idol: t > B.snatch + 0.05, on: true };
  }
  if (t < B.leap) {
    // the run: hopping at us, faster as she goes, drifting to the right of the boulder's line
    const u = (t - B.run0) / (B.leap - B.run0);
    const e = u * u * 0.35 + u * 0.65;
    const Z = lerp(home.Z, 0.98, e);
    const X = lerp(home.X, RUN_X, sstep(0, 0.4, u));
    const hops = 7;
    const ph = (u * hops) % 1;
    const air = Math.sin(ph * Math.PI);
    const land = ph < 0.1 ? 1 - ph / 0.1 : 0;
    return { X, Z, lift: air * 30, tilt: Math.sin(u * hops * Math.PI) * 0.06, sx: 1 + land * 0.06, sy: 1 - land * 0.06 + air * 0.04, run: true, idol: true, on: true };
  }
  if (t < B.over) {
    // the leap: up and out of the top of the picture
    const k = (t - B.leap) / (B.over - B.leap);
    return { X: RUN_X + k * 0.05, Z: lerp(0.98, 0.8, k), lift: k * k * 380 + k * 40, tilt: -0.1 * k, sx: 1 - k * 0.04, sy: 1 + k * 0.08, run: true, idol: true, on: k < 0.95 };
  }
  if (t < B.back) return { X: RUN_X, Z: 0.9, lift: 400, tilt: 0, sx: 1, sy: 1, run: true, idol: false, on: false };
  // back in: dropping in from above at the front, then creeping back up the corridor to the pedestal in sneaky hops
  const k = (t - B.back) / (LOOP - B.back);
  const drop = sstep(0, 0.18, k);
  const Z = lerp(1.5, home.Z, sstep(0.22, 1, k));
  const X = lerp(-0.35, home.X, sstep(0.22, 1, k));
  const ph = ((k - 0.22) / 0.78) * 4;
  const air = k > 0.22 ? Math.abs(Math.sin(ph * Math.PI)) : 0;
  const bounce = k > 0.16 && k < 0.24 ? Math.sin(((k - 0.16) / 0.08) * Math.PI) : 0;
  return { X, Z, lift: (1 - drop) * 300 + air * 14, tilt: 0.06 * Math.sin(ph * Math.PI), sx: 1 + bounce * 0.08, sy: 1 - bounce * 0.08, run: false, idol: false, on: true };
}

/** The boulder at t: its place down the corridor (X, Z) and how far it has rolled (radians), or null while it's still
 *  inside the face or has gone over us. */
const BR = 0.95;
function boulderAt(t: number): { X: number; Z: number; roll: number } | null {
  if (t < B.out0 || t > B.over + 0.15) return null;
  // out of the mouth slowly, then gathering speed down the corridor, then up and over us
  const u = (t - B.out0) / (B.over + 0.15 - B.out0);
  const e = u ** 0.9;
  const Z = lerp(END + 0.6, 0.25, e);
  const X = lerp(0, -0.42, sstep(0.2, 0.6, u));
  return { X, Z, roll: (END + 0.6 - Z) / BR };
}

// ——— the live layers ———

/** The torches' flames and the flicker of their light on the stone. */
function torches(ctx: Ctx, t: number, rumble: number): void {
  for (const [i, [X, Y, Z]] of TORCHES.entries()) {
    const [x, y, s] = torchTip(X, Y, Z);
    const fl = 0.85 + 0.15 * Math.sin(t * w(7) + i * 2.1) * Math.sin(t * w(3) + i);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y - 6 * s, 70 * s, '#ff8a2a', 0.22 * fl);
    ctx.restore();
    fireJet(ctx, x, y, -Math.PI / 2 + Math.sin(t * w(2) + i) * 0.12 + rumble * Math.sin(t * 40) * 0.2, 40 * s * fl, 16 * s, 4 * s, ((t / LOOP) * 6 + i * 0.31) % 1, { n: 7, a: 0.9, stretch: 1.1, rise: 2, seed: 3 + i, billows: FLAMES });
  }
}
const FLAMES = { cache: C.map<string, HTMLCanvasElement[]>(), size: 32 };

/** Motes drifting in the shaft of light. */
function motes(ctx: Ctx, t: number): void {
  const x0 = sx(PED.X, PED.Z);
  const yt = sy(ROOF, PED.Z);
  const yb = sy(FLOOR, PED.Z);
  for (let i = 0; i < 14; i++) {
    const ph = ((t / LOOP) * (1 + (i % 3)) + hash(i)) % 1;
    const y = lerp(yt, yb, ph);
    const spread = lerp(0.12, 0.4, ph) * (F / PED.Z);
    const x = x0 + (hash(i + 7) - 0.5) * spread * 1.6 + Math.sin(t * w(2) + i) * 3;
    ctx.fillStyle = rgba('#fff8e0', 0.6 * Math.sin(ph * Math.PI));
    ctx.fillRect(x, y, 1.4, 1.4);
  }
}

/** The idol on the pedestal (before the snatch, and the new one rising after the dust) with its glints. */
function idolOnPedestal(ctx: Ctx, P: Parts, t: number, sink: number): void {
  let rise = 1;
  if (t > B.snatch && t < B.rise) return;
  if (t >= B.rise) rise = sstep(B.rise, B.rise + 0.8, t);
  const x = sx(PED.X, PED.Z);
  const y = sy(PED.top, PED.Z) + sink;
  const hgt = (0.3 * F) / PED.Z;
  const wd = (hgt * 36) / 46;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - wd, y - hgt * 1.2, wd * 2, hgt * 1.2);
  ctx.clip();
  ctx.drawImage(P.idol, x - wd / 2, y - hgt + hgt * (1 - rise), wd, hgt);
  ctx.restore();
  // its glints, and a gleam as the new one comes up
  for (let i = 0; i < 3; i++) {
    const on = Math.max(0, Math.sin(t * w(2) + i * 2.1)) ** 6;
    twinkle(ctx, x - wd * 0.3 + i * wd * 0.3, y - hgt * (0.4 + i * 0.2) + hgt * (1 - rise), 6 + on * 6, on * rise);
  }
  if (t >= B.rise) {
    const g = sstep(B.rise + 0.5, B.rise + 0.8, t) * (1 - sstep(B.rise + 0.8, B.rise + 1.4, t));
    twinkle(ctx, x, y - hgt * 0.7, 22 * g, g);
  }
}

/** The foot: its shadow on the floor, its leg up out of the picture, the idol held in its toes. */
function foot(ctx: Ctx, P: Parts, t: number, f: FootAt): void {
  if (!f.on) return;
  const wd = (0.82 * F) / f.Z;
  const x = sx(f.X, f.Z);
  const y = sy(FLOOR, f.Z);
  const st = { tilt: f.tilt, sx: f.sx, sy: f.sy, lift: (f.lift * 220) / wd };
  const lk = sat(f.lift / 120);
  groundShadow(ctx, x + wd * 0.06, y + 1, wd * 0.48 * (1 - lk * 0.4), wd * 0.08 * (1 - lk * 0.4), 0.6 * (1 - lk * 0.7), '#0a0604');
  const lf = f.run ? P.run : P.reach;
  drawLegOn(ctx, lf, st, x, y, wd, FW, 600);
  drawLitFoot(ctx, lf, st, x, y, wd, FW);
  if (f.idol) {
    // the idol clutched in the front of her toes, bobbing with her
    const ih = wd * 0.72;
    const iw = (ih * 36) / 46;
    ctx.save();
    ctx.translate(x, y - f.lift);
    ctx.rotate(f.tilt);
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, wd * 0.04, -ih * 0.5, ih * 0.9, '#ffc040', 0.35);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(P.idol, -iw / 2 + wd * 0.04, -ih * 0.9 - wd * 0.04, iw, ih);
    ctx.restore();
    const on = Math.max(0, Math.sin(t * w(3))) ** 8;
    twinkle(ctx, x + wd * 0.02, y - f.lift - ih * 0.8, 12 + on * 14, 0.6 + on * 0.4);
  }
}

/** The boulder: its skin rolled on round its middle (a band at a time, squeezed as it turns away from us at the top and
 *  the bottom), its shading laid over it, its shadow on the floor ahead of it, the dust it kicks up. */
function boulder(ctx: Ctx, P: Parts, t: number): void {
  const b = boulderAt(t);
  if (!b) return;
  const R = (BR * F) / b.Z;
  const x = sx(b.X, b.Z);
  const y = sy(FLOOR + BR, b.Z);
  // its shadow and the dust round its foot
  groundShadow(ctx, x + R * 0.08, sy(FLOOR, b.Z) + 1, R * 1.05, R * 0.16, 0.9, '#050302');
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, R, 0, TAU);
  ctx.clip();
  const hp = P.skin.height;
  const N = 18;
  for (let i = 0; i < N; i++) {
    const s0 = -1 + (i / N) * 2;
    const s1 = -1 + ((i + 1) / N) * 2;
    // (the band's latitudes on its surface at the top and bottom of this slice of the screen)
    const a0 = Math.asin(s0) - b.roll;
    const a1 = Math.asin(s1) - b.roll;
    const v0 = ((((a0 / TAU) % 1) + 1) % 1) * hp;
    let v1 = ((((a1 / TAU) % 1) + 1) % 1) * hp;
    if (v1 < v0) v1 += hp;
    const wrow = Math.sqrt(Math.max(0, 1 - ((s0 + s1) / 2) ** 2));
    const dy0 = y + s0 * R;
    const dh = (s1 - s0) * R + 0.6;
    const dw = R * Math.max(0.3, wrow) * 1.08;
    if (v1 <= hp) ctx.drawImage(P.skin, 0, v0, P.skin.width, Math.max(1, v1 - v0), x - dw, dy0, dw * 2, dh);
    else {
      const k = (hp - v0) / (v1 - v0);
      ctx.drawImage(P.skin, 0, v0, P.skin.width, Math.max(1, hp - v0), x - dw, dy0, dw * 2, dh * k);
      ctx.drawImage(P.skin, 0, 0, P.skin.width, Math.max(1, v1 - hp), x - dw, dy0 + dh * k, dw * 2, dh * (1 - k));
    }
  }
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(P.shade, x - R, y - R, R * 2, R * 2);
  ctx.restore();
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.lineWidth = Math.max(1, R * 0.02);
  ctx.beginPath();
  ctx.arc(x, y, R, 0, TAU);
  ctx.stroke();
  // a warm sheen on its lit shoulder
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x - R * 0.42, y - R * 0.4, R * 0.5, '#ffb070', 0.22);
  ctx.restore();
  // the torchlight catching its edges
  ctx.strokeStyle = rgba('#ffb060', 0.4);
  ctx.lineWidth = Math.max(1, R * 0.03);
  ctx.beginPath();
  ctx.arc(x, y, R * 0.97, Math.PI * 0.9, Math.PI * 1.35);
  ctx.stroke();
  // dust and grit thrown up behind and beside it
  const set = billows('#9a8466', true, DUST);
  for (let i = 0; i < 9; i++) {
    const ph = ((t * 1.4 + hash(i)) % 1 + 1) % 1;
    const side = i % 3 === 0 ? 0 : i % 2 ? 1 : -1;
    const px = x + side * R * (0.6 + ph * 0.6) + (side === 0 ? (hash(i + 3) - 0.5) * R : 0);
    const py = sy(FLOOR, b.Z) - ph * R * (side === 0 ? 1.1 : 0.45) - (side === 0 ? R * 0.4 : 0);
    const rr = R * (0.22 + ph * 0.35);
    ctx.globalAlpha = 0.45 * (1 - ph) * sat(ph * 6);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(hash(i + 5) * TAU + ph);
    ctx.drawImage(set[i % 4], -rr, -rr, rr * 2, rr * 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** Darts zipping across from the wall holes behind her as she runs. */
function darts(ctx: Ctx, t: number): void {
  const shots: [number, number, number][] = [
    [2.6, 2.3, -1],
    [3.5, 1.7, 1],
    [3.95, 1.35, -1],
    [4.38, 1.5, 1],
    [4.9, 1.2, -1],
  ];
  for (const [t0, Z, dir] of shots) {
    const k = (t - t0) / 0.35;
    if (k < 0 || k > 1) continue;
    const X = -dir * WALL + dir * k * WALL * 2;
    const Y = -0.42;
    const x = sx(X, Z);
    const y = sy(Y, Z);
    const len = (0.3 * F) / Z;
    // a short streak behind it, fading back towards the hole
    for (let s = 0; s < 4; s++) {
      ctx.strokeStyle = rgba('#ffe8c0', 0.32 - s * 0.07);
      ctx.lineWidth = Math.max(1, ((0.05 - s * 0.008) * F) / Z);
      ctx.beginPath();
      ctx.moveTo(x - dir * len * (1.2 + s * 0.45), y);
      ctx.lineTo(x - dir * len * (1.65 + s * 0.45), y);
      ctx.stroke();
    }
    // the shaft: dark cane, its top lit by the torches
    const lw = Math.max(2, (0.05 * F) / Z);
    ctx.strokeStyle = '#2a1a10';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x - dir * len, y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.strokeStyle = '#b08858';
    ctx.lineWidth = lw * 0.35;
    ctx.beginPath();
    ctx.moveTo(x - dir * len * 0.9, y - lw * 0.25);
    ctx.lineTo(x, y - lw * 0.25);
    ctx.stroke();
    // the fletching and the point
    ctx.fillStyle = '#c8301a';
    ctx.beginPath();
    ctx.moveTo(x - dir * len, y);
    ctx.lineTo(x - dir * len * 1.2, y - len * 0.14);
    ctx.lineTo(x - dir * len * 0.85, y);
    ctx.lineTo(x - dir * len * 1.2, y + len * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8e8e0';
    ctx.beginPath();
    ctx.moveTo(x + dir * len * 0.22, y);
    ctx.lineTo(x, y - len * 0.08);
    ctx.lineTo(x, y + len * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5a5a58';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
}

/** The rumble's dust trickling from the roof, and the cloud after the boulder has gone over: thick, then settling. */
function dust(ctx: Ctx, t: number): void {
  const rum = t > B.rumble && t < B.over ? sstep(B.rumble, B.rumble + 0.3, t) : 0;
  if (rum > 0) {
    for (let i = 0; i < 16; i++) {
      const ph = ((t * (0.8 + hash(i) * 0.6) + hash(i + 3)) % 1 + 1) % 1;
      const X = (hash(i + 5) - 0.5) * 2.4;
      const Z = 1.6 + hash(i + 9) * 4;
      const x = sx(X, Z);
      const y0 = sy(ROOF, Z);
      const y = lerp(y0, sy(FLOOR, Z), ph);
      ctx.fillStyle = rgba('#c8b090', 0.6 * rum * (1 - ph));
      ctx.fillRect(x, y, 1.6, 2.4 + ph * 4);
      if (i % 4 === 0) {
        ctx.fillStyle = rgba('#a89070', 0.18 * rum);
        ctx.fillRect(x - 2, y0, 5, (y - y0) * 0.6);
      }
    }
  }
  // the cloud: fills the picture as the boulder goes over, then thins and settles to the floor
  const c = sstep(B.over - 0.25, B.over, t) * (1 - sstep(B.over + 0.05, B.rise + 0.1, t));
  if (c > 0) {
    ctx.fillStyle = rgba('#2a2016', 0.28 * c);
    ctx.fillRect(0, 0, W, H);
    const set = billows('#9a8466', true, DUST);
    const lit = billows('#d8bc90', true, DUST);
    const q = t - B.over + 0.25;
    for (let i = 0; i < 12; i++) {
      const x = ((i % 6) / 5) * W + (hash(i) - 0.5) * 80 + Math.sin(q * 1.5 + i) * 10;
      const y = 60 + Math.floor(i / 6) * 90 + hash(i + 2) * 40 + q * 26;
      const rr = 80 + hash(i + 4) * 60 + q * 30;
      ctx.globalAlpha = 0.34 * c;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(hash(i + 6) * TAU + q * 0.3);
      ctx.drawImage(set[i % 4], -rr, -rr, rr * 2, rr * 2);
      ctx.globalAlpha = 0.18 * c;
      ctx.drawImage(lit[(i + 1) % 4], -rr * 0.8 - rr * 0.15, -rr * 0.8 - rr * 0.2, rr * 1.6, rr * 1.6);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}
const DUST = { cache: C.map<string, HTMLCanvasElement[]>(), size: 32 };

/** The ground shaking: a small jolt to the whole picture while the boulder rolls. */
function shakeAt(t: number): number {
  const on = sstep(B.rumble, B.rumble + 0.2, t) * (1 - sstep(B.over - 0.1, B.over + 0.3, t));
  return on * (0.8 + sstep(B.run0, B.leap, t) * 1.6);
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  const sk = shakeAt(t);
  ctx.save();
  if (sk > 0) ctx.translate(Math.sin(t * 53) * sk, Math.cos(t * 47) * sk * 0.6);
  torches(ctx, t, sk);
  motes(ctx, t);
  const sink = sstep(B.snatch, B.snatch + 0.12, t) * (1 - sstep(B.rise - 0.2, B.rise + 0.3, t)) * 3;
  pedestalAt(ctx, sink);
  idolOnPedestal(ctx, P, t, sink);
  const f = footAt(t);
  const b = boulderAt(t);
  // (the nearer of the two drawn last)
  if (b && b.Z < f.Z) {
    foot(ctx, P, t, f);
    darts(ctx, t);
    boulder(ctx, P, t);
  } else {
    boulder(ctx, P, t);
    darts(ctx, t);
    foot(ctx, P, t, f);
  }
  vines(ctx, null as unknown as R, t, sk);
  ctx.restore();
  dust(ctx, t);
}

export const TREASUREMAP_CARD: CardSceneSpec = {
  id: 'treasuremap',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 165, r: 115 },
  budget: 2.25 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#ffe8cc', 0.03, { warm: '#ffb060', cool: '#3a6a5a', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.38, '#0a0604', 0.5),
};

registerCardScene(TREASUREMAP_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* partsSteps();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      scene(ctx, partsAt(), t);
    },
  };
});

void rng;
