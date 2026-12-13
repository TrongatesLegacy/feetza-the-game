// Hailstorm's card (Epic: a window, always moving): the gumball machine (the Epic gate, HA3). Inside a candy shop on a
// stormy evening: pink-and-cream striped walls over a mint wainscot, a scalloped valance along the top, a big shop
// window onto a wet street (rain slanting past the lamp, the houses opposite lit, puddles on the road) with SWEETS
// in gold on the glass the wrong way round, a pink-and-cream checkered floor shining with the window's light. On the
// left, a giant gumball machine: a red cast-iron stand, a glass globe packed with gumballs in six colours, its glass
// already cracked at the top. Lightning outside, the thunder shakes it, the crack SPLITS in a run of bright lines,
// a shard flips off and gumballs fountain up out of the hole, up out of the picture, and rain down on six big feet
// standing about the shop: each is hit, BONK, hops on the spot with its toes curled, the balls bouncing off them and
// on across the checkered floor, rolling away. Then the storm, the rain on the window, until it starts again.
//
// Far to near: the shop (walls, valance, window and the street through it, the floor: painted once, the floor pixel
// by pixel), the machine (painted once, shaken live). Live: the rain and the lightning in the window, the machine, the
// crack's split, the feet (idle, hit, hopping), the gumballs (fountaining, falling, bouncing, rolling), the bonks.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('hail');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
/** Whole cycles a loop, as cycles a second: for 0..1 phases that wrap at the loop. */
const cyc = (rate: number) => Math.max(1, Math.round(rate * LOOP)) / LOOP;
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
const INK = '#1e0c14';

/** The room: the eye's height (the floor's vanishing line), where the wall meets the floor. */
const VX = 300;
const VY = 150;
const FLOOR_Y = 190;
/** The window: its outer frame. */
const WIN = { x0: 262, y0: 20, x1: 548, y1: 150 };
/** The machine: the globe's centre and radius, the crack (where the gumballs come out), where it stands. */
const GLOBE = { x: 150, y: 98, r: 64 };
const CRACK = { x: 174, y: 42 };
const STAND_Y = 238;
/** The feet: back to front (id, where its sole stands, its width). */
const FEET = [
  { id: 'tina', x: 318, y: 212, w: 56 },
  { id: 'sue', x: 432, y: 208, w: 56 },
  { id: 'stan', x: 66, y: 280, w: 74 },
  { id: 'dad', x: 262, y: 270, w: 78 },
  { id: 'bella', x: 392, y: 280, w: 80 },
  { id: 'garlicgary', x: 512, y: 268, w: 76 },
];
/** The six gumball colours. */
const COLS = ['#ec2438', '#ff8a12', '#ffd21a', '#2cc24a', '#2a78ff', '#a838ea'];
/** The beats: the lightning, the thunder (the crack splits), the shard flips off and the balls start coming. */
const B = { bolt: 0.45, thunder: 0.62, open: 0.95 };
/** The still: the rain of gumballs at its height, two feet hopping. */
const STILL_T = 2.42;
const G = 1100;

// ——— the gumballs: each one's whole flight worked out once (fountaining out, falling, off a foot, bouncing, rolling) ———

interface Ball {
  t0: number;
  /** When it lands (on a foot or the floor): it fades a while after, so the floor doesn't fill up. */
  th: number;
  col: number;
  r: number;
  /** x, y, the floor under it (for its shadow and its place among the feet) at 120 samples a second from t0. */
  path: Float32Array;
}
const SR = 120;

/** The hits on the feet: which foot, when. */
const HITS: { foot: number; t: number; x: number; y: number }[] = [];

const BALLS: Ball[] = (() => {
  const out: Ball[] = [];
  const plan: { th: number; foot: number; tx: number; ty: number; yf: number }[] = [];
  // two hits on each foot, more than half a second apart
  FEET.forEach((f, j) => {
    const first = 2.0 + j * 0.19 + hash(j + 1) * 0.06;
    for (const th of [first, first + 0.66 + hash(j + 9) * 0.2]) {
      plan.push({ th, foot: j, tx: f.x + (hash(th * 7) - 0.5) * f.w * 0.35, ty: f.y - f.w * 0.42, yf: f.y + 3 + hash(th * 3) * 7 });
    }
  });
  // and the rest on the floor about the shop
  for (let i = 0; i < 24; i++) {
    const yf = 198 + hash(i + 30) * 94;
    plan.push({ th: 1.95 + hash(i + 40) * 1.9, foot: -1, tx: 40 + hash(i + 50) * 500, ty: yf, yf });
  }
  plan.sort((a, b) => a.th - b.th);
  plan.forEach((p, i) => {
    const ft = Math.min(0.95 + hash(i + 60) * 0.3, p.th - B.open - 0.03 * (i % 4));
    const t0 = p.th - ft;
    const sx = CRACK.x + (hash(i + 70) - 0.5) * 10;
    const sy = CRACK.y + 2;
    let x = sx;
    let y = sy;
    let vx = (p.tx - sx) / ft;
    let vy = (p.ty - sy - 0.5 * G * ft * ft) / ft;
    const n = Math.ceil((LOOP - t0) * SR);
    const path = new Float32Array(n * 3);
    let phase = p.foot >= 0 ? 0 : 1;
    let bounces = 0;
    const dt = 1 / SR;
    for (let k = 0; k < n; k++) {
      const t = t0 + k * dt;
      if (phase === 0 && t >= p.th) {
        // off the foot: a little sideways, up again
        HITS.push({ foot: p.foot, t: p.th, x, y });
        vx = vx * 0.3 + (hash(i + 80) - 0.5) * 220;
        vy = -(200 + hash(i + 81) * 140);
        phase = 1;
      }
      if (phase < 3) {
        vy += G * dt;
        x += vx * dt;
        y += vy * dt;
        if (phase === 1 && y >= p.yf && vy > 0) {
          y = p.yf;
          bounces++;
          vy = -vy * 0.46;
          vx *= 0.8;
          if (Math.abs(vy) < 70 || bounces > 3) phase = 3;
        }
      } else {
        // rolling away, slowing
        y = p.yf;
        vx *= 1 - 0.5 * dt;
        x += vx * dt;
      }
      path[k * 3] = x;
      path[k * 3 + 1] = y;
      path[k * 3 + 2] = phase === 0 ? -1 : p.yf;
    }
    out.push({ t0, th: p.th, col: i % COLS.length, r: lerp(9, 14, sat((p.yf - 196) / 92)), path });
  });
  return out;
})();

/** A ball's place at t: x, y, its floor (-1 while it's coming down on a foot), how there it is; null before it's out. */
function ballAt(b: Ball, t: number): { x: number; y: number; yf: number; a: number } | null {
  if (t < b.t0) return null;
  const n = b.path.length / 3;
  const f = (t - b.t0) * SR;
  const k = Math.min(n - 1, Math.floor(f));
  const k1 = Math.min(n - 1, k + 1);
  const u = f - k;
  const x = lerp(b.path[k * 3], b.path[k1 * 3], u);
  const y = lerp(b.path[k * 3 + 1], b.path[k1 * 3 + 1], u);
  const yf = b.path[k * 3 + 2];
  // (they roll off the picture's sides or fade at the very end, so it starts again with none out)
  const a = (1 - sstep(b.th + 1.3, b.th + 1.9, t)) * (1 - sstep(5.2, 5.85, t)) * (x < -20 || x > W + 20 ? 0 : 1) * sat((t - b.t0) * 30);
  return { x, y, yf, a };
}

// ——— the shop ———

/** The walls: pink and cream stripes, a picture rail, the mint wainscot with its panels, the scalloped valance. */
function walls(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  g.addColorStop(0, '#d898a8');
  g.addColorStop(1, '#f0c8cc');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, FLOOR_Y);
  for (let x = -6; x < W; x += 28) {
    ctx.fillStyle = rgba('#fff2e8', 0.55);
    ctx.fillRect(x, 0, 12, FLOOR_Y);
    ctx.fillStyle = rgba('#ffffff', 0.18);
    ctx.fillRect(x + 1, 0, 2, FLOOR_Y);
  }
  // the light from the window falling on the wall, and the shop's lamp warm on the left
  const lg = ctx.createRadialGradient(150, 40, 10, 150, 40, 260);
  lg.addColorStop(0, rgba('#fff0d0', 0.35));
  lg.addColorStop(1, rgba('#fff0d0', 0));
  ctx.fillStyle = lg;
  ctx.fillRect(0, 0, W, FLOOR_Y);
  // the wainscot
  const wy = 156;
  solid(ctx, (p) => p.rect(0, wy, W, FLOOR_Y - wy), { x: 0, y: wy, w: W, h: FLOOR_Y - wy }, 'enamel', '#8ad8c0', { line: 0 });
  ctx.strokeStyle = rgba('#3a7a6a', 0.6);
  ctx.lineWidth = 1.2;
  for (let x = 10; x < W; x += 56) ctx.strokeRect(x, wy + 7, 44, FLOOR_Y - wy - 14);
  ctx.fillStyle = '#f4fff8';
  ctx.fillRect(0, wy - 4, W, 5);
  ctx.fillStyle = rgba(INK, 0.35);
  ctx.fillRect(0, wy + 1, W, 1.5);
  // the skirting
  ctx.fillStyle = '#3a6a5e';
  ctx.fillRect(0, FLOOR_Y - 4, W, 5);
  // the valance: scallops of pink and white along the top
  for (let i = 0; i < 20; i++) {
    const x = i * 30 - 6;
    ctx.fillStyle = i % 2 ? '#fff4ee' : '#e8426a';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 30, 0);
    ctx.lineTo(x + 30, 10);
    ctx.arc(x + 15, 10, 15, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(INK, 0.5);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = rgba(INK, 0.18);
  ctx.fillRect(0, 25, W, 4);
}

/** The street through the window: a stormy sky, the houses opposite (lit windows), a lamp, the wet road. */
function street(ctx: Ctx): void {
  const { x0, y0, x1, y1 } = WIN;
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#141826');
  g.addColorStop(0.5, '#2a3046');
  g.addColorStop(1, '#3a3c50');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // storm clouds: heavy lumps, lit underneath
  for (let i = 0; i < 16; i++) {
    const cx = x0 + hash(i + 1) * (x1 - x0);
    const cy = y0 + 8 + hash(i + 2) * 30;
    const r = 18 + hash(i + 3) * 26;
    const cg = ctx.createRadialGradient(cx, cy - r * 0.3, 2, cx, cy, r);
    cg.addColorStop(0, rgba('#5a6078', 0.8));
    cg.addColorStop(1, rgba('#2a3044', 0));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();
  }
  // the houses opposite: roofs, chimneys, warm windows
  let x = x0 - 10;
  let i = 0;
  while (x < x1) {
    const bw = 44 + hash(i + 10) * 40;
    const top = 62 + hash(i + 11) * 26;
    ctx.fillStyle = i % 2 ? '#262a3a' : '#2e2c3c';
    ctx.beginPath();
    ctx.moveTo(x, y1);
    ctx.lineTo(x, top);
    ctx.lineTo(x + bw / 2, top - 14);
    ctx.lineTo(x + bw, top);
    ctx.lineTo(x + bw, y1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#20222e';
    ctx.fillRect(x + bw * 0.7, top - 18, 6, 12);
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 2; c++) {
        if (hash(i * 7 + r * 3 + c) < 0.35) continue;
        const wx = x + 8 + c * (bw - 26);
        const wy = top + 8 + r * 18;
        if (wy > y1 - 26) continue;
        ctx.fillStyle = hash(i + r + c * 5) > 0.5 ? '#ffd890' : '#f0b060';
        ctx.fillRect(wx, wy, 10, 11);
        glowFast(ctx, wx + 5, wy + 5, 12, '#ffc870', 0.3);
      }
    x += bw + 4;
    i++;
  }
  // the road: wet, the lights lying in it
  const ry = y1 - 22;
  ctx.fillStyle = '#22242e';
  ctx.fillRect(x0, ry, x1 - x0, y1 - ry);
  for (let k = 0; k < 12; k++) {
    const px = x0 + hash(k + 90) * (x1 - x0);
    ctx.fillStyle = rgba(hash(k + 91) > 0.5 ? '#ffd890' : '#b0c0e0', 0.35);
    ctx.fillRect(px, ry + 4 + hash(k + 92) * 14, 2, 6 + hash(k + 93) * 6);
  }
  ctx.fillStyle = '#5a5a66';
  ctx.fillRect(x0, ry, x1 - x0, 2);
  // the lamp
  const lx = 480;
  ctx.fillStyle = '#14161e';
  ctx.fillRect(lx - 1.5, 46, 3, y1 - 46);
  ctx.fillRect(lx - 5, 42, 10, 6);
  glowFast(ctx, lx, 48, 40, '#ffe0a0', 0.55);
  glowFast(ctx, lx, 48, 10, '#fff4d8', 0.9);
  ctx.fillStyle = rgba('#ffe0a0', 0.4);
  ctx.fillRect(lx - 3, ry + 2, 6, 18);
}

/** The window: the street, the glass's sheen, SWEETS backwards in gold, the frame (mint-painted wood), its sill. */
function windowFrame(ctx: Ctx): void {
  const { x0, y0, x1, y1 } = WIN;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, x1 - x0, y1 - y0);
  ctx.clip();
  street(ctx);
  // the glass: a cool sheen across it
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#a8c0e8', 0.08);
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  ctx.strokeStyle = rgba('#ffffff', 0.08);
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(x0 + 40, y1);
  ctx.lineTo(x0 + 110, y0);
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  // the shop's sign painted on the glass: a big lollipop in a gold ring (it reads the same from either side)
  for (const [lx, ly, lr] of [
    [334, 104, 18],
  ] as const) {
    ctx.fillStyle = rgba('#f4e0b0', 0.85);
    ctx.fillRect(lx - 2, ly + lr - 2, 4, 30);
    ctx.save();
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, TAU);
    ctx.clip();
    ctx.fillStyle = rgba('#fff4ee', 0.92);
    ctx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
    ctx.strokeStyle = rgba('#e8426a', 0.95);
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let q = 0; q <= 60; q++) {
      const an = q * 0.42;
      const rr = (q / 60) * lr;
      if (q) ctx.lineTo(lx + Math.cos(an) * rr, ly + Math.sin(an) * rr);
      else ctx.moveTo(lx, ly);
    }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = '#e8b848';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(lx, ly, lr + 2, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba('#5a3a10', 0.7);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(lx, ly, lr + 4, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  // the frame: the sash, a mullion, the transom bar
  const wood = (x: number, y: number, ww: number, hh: number) =>
    solid(ctx, (p) => p.rect(x, y, ww, hh), { x, y, w: ww, h: hh }, 'enamel', '#6ac8b0', { line: 1, ink: INK });
  wood(x0 - 8, y0 - 8, x1 - x0 + 16, 8);
  wood(x0 - 8, y0, 8, y1 - y0);
  wood(x1, y0, 8, y1 - y0);
  wood(404, y0, 7, y1 - y0);
  wood(x0, 52, x1 - x0, 6);
  // the sill
  solid(ctx, (p) => p.rect(x0 - 14, y1, x1 - x0 + 28, 9), { x: x0 - 14, y: y1, w: x1 - x0 + 28, h: 9 }, 'enamel', '#f4fff8', { line: 1, ink: INK });
  ctx.fillStyle = rgba(INK, 0.25);
  ctx.fillRect(x0 - 12, y1 + 9, x1 - x0 + 24, 3);
}

/** A sweets jar on the sill: glass, lollipops or humbugs in it, a lid. */
function jar(ctx: Ctx, x: number, y: number, s: number, kind: number): void {
  const jw = 22 * s;
  const jh = 26 * s;
  ctx.fillStyle = rgba('#e8f4ff', 0.25);
  ctx.beginPath();
  ctx.roundRect(x - jw / 2, y - jh, jw, jh, 4 * s);
  ctx.fill();
  for (let i = 0; i < 9; i++) {
    const bx = x + (hash(i + kind * 13) - 0.5) * jw * 0.7;
    const by = y - 4 * s - hash(i + kind * 13 + 1) * jh * 0.6;
    ctx.fillStyle = COLS[(i + kind) % COLS.length];
    ctx.beginPath();
    ctx.arc(bx, by, 3.2 * s, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = rgba(INK, 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x - jw / 2, y - jh, jw, jh, 4 * s);
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.5);
  ctx.fillRect(x - jw / 2 + 3, y - jh + 4, 2, jh - 8);
  solid(ctx, (p) => p.rect(x - jw / 2 - 1, y - jh - 5 * s, jw + 2, 5 * s), { x: x - jw / 2, y: y - jh - 5 * s, w: jw, h: 5 * s }, 'enamel', kind % 2 ? '#e8426a' : '#ffd21a', { line: 1, ink: INK });
}

/** The floor's 2×2 sample offsets, its two checks' colours, and the pixel floorPx works out (one, reused). */
const SUB = [-0.25, 0.25];
const CHECK_A = [226, 174, 186];
const CHECK_B = [246, 232, 222];
const PX: [number, number, number] = [0, 0, 0];

/** One floor pixel (into PX): pink and cream checks running away, polished: the window's light lying in it, darker
 *  near. */
function floorPx(i: number, j: number): [number, number, number] {
  let cr = 0;
  let cg = 0;
  let cb = 0;
  // (2×2 samples, so the checks' edges are smooth)
  for (const dj of SUB)
    for (const di of SUB) {
      const y = j + dj - VY;
      const u = ((i + di - VX) / y) * 3;
      const v = 560 / y;
      const c = (Math.floor(u) + Math.floor(v)) & 1 ? CHECK_A : CHECK_B;
      cr += c[0];
      cg += c[1];
      cb += c[2];
    }
  cr /= 4;
  cg /= 4;
  cb /= 4;
  // the window's light: a cool sheen lying down the floor under it
  const d = (j - FLOOR_Y) / (H - FLOOR_Y);
  const under = Math.exp(-(((i - 405 + (j - FLOOR_Y) * 0.4) / (150 + d * 60)) ** 2));
  const sheen = under * (1 - d) * 0.45;
  cr = lerp(cr, 225, sheen);
  cg = lerp(cg, 235, sheen);
  cb = lerp(cb, 255, sheen);
  // the lamp's warmth on the left
  const warm = Math.exp(-(((i - 120) / 220) ** 2)) * 0.12;
  cr = lerp(cr, 255, warm);
  cg = lerp(cg, 220, warm);
  cb = lerp(cb, 170, warm);
  // further off a little paler and greyer; near the bottom darker, so the words sit on it
  const fade = sstep(0.35, 1, d) * 0.42;
  const k = 1 - fade;
  PX[0] = cr * k * 0.94 + 18 * fade;
  PX[1] = cg * k * 0.9 + 6 * fade;
  PX[2] = cb * k * 0.92 + 14 * fade;
  return PX;
}

function* floorSteps(ctx: Ctx): Generator<void, void> {
  const h = H - FLOOR_Y;
  const img = ctx.createImageData(W, h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < W; i++) {
      const [r, g, b] = floorPx(i + 0.5, FLOOR_Y + j + 0.5);
      const p = (j * W + i) * 4;
      img.data[p] = r;
      img.data[p + 1] = g;
      img.data[p + 2] = b;
      img.data[p + 3] = 255;
    }
    if (j % 30 === 29) yield;
  }
  ctx.putImageData(img, 0, FLOOR_Y);
  // the skirting's shadow along the floor's back
  const g = ctx.createLinearGradient(0, FLOOR_Y, 0, FLOOR_Y + 12);
  g.addColorStop(0, rgba(INK, 0.35));
  g.addColorStop(1, rgba(INK, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, FLOOR_Y, W, 12);
}

/** Gumballs already on the floor (from the last time): their shadows, them. */
function litter(ctx: Ctx, sprites: HTMLCanvasElement[]): void {
  const spots: [number, number, number][] = [];
  for (let i = 0; i < 16; i++) spots.push([30 + hash(i + 200) * 520, 200 + hash(i + 201) * 90, i]);
  spots.sort((a, b) => a[1] - b[1]);
  for (const [x, y, i] of spots) {
    const r = lerp(8, 13, sat((y - 196) / 92));
    ball(ctx, sprites[i % COLS.length], x, y - r, r, 1, y);
  }
}

function world(ctx: Ctx): void {
  walls(ctx);
  windowFrame(ctx);
  jar(ctx, 300, WIN.y1, 1, 0);
  jar(ctx, 334, WIN.y1, 0.8, 1);
  jar(ctx, 520, WIN.y1, 0.9, 2);
  const g = floorSteps(ctx);
  while (!g.next().done);
  machineBody(ctx);
  litter(ctx, ballSprites());
}

// ——— the gumballs and the machine ———

/** A gumball painted once per colour (big, for drawing smaller): glossy, a soft shade, a hard glint. */
function ballSprite(col: string): HTMLCanvasElement {
  const R = 24;
  const [c, x] = makeCanvas(R * 2 + 4, R * 2 + 4);
  const cx = R + 2;
  const g = x.createRadialGradient(cx - R * 0.35, cx - R * 0.4, R * 0.1, cx, cx, R);
  g.addColorStop(0, rgba('#ffffff', 1));
  g.addColorStop(0.12, col);
  g.addColorStop(0.75, col);
  g.addColorStop(1, rgba(INK, 0.9));
  x.fillStyle = col;
  x.beginPath();
  x.arc(cx, cx, R, 0, TAU);
  x.fill();
  x.fillStyle = g;
  x.globalAlpha = 0.9;
  x.fill();
  x.globalAlpha = 1;
  // the floor's pink bounced up under it
  x.save();
  x.clip();
  x.fillStyle = rgba('#ffd0d8', 0.25);
  x.beginPath();
  x.ellipse(cx, cx + R * 0.95, R * 0.8, R * 0.3, 0, 0, TAU);
  x.fill();
  x.restore();
  x.strokeStyle = INK;
  x.lineWidth = 2.6;
  x.beginPath();
  x.arc(cx, cx, R - 1, 0, TAU);
  x.stroke();
  x.fillStyle = rgba('#ffffff', 0.95);
  x.beginPath();
  x.ellipse(cx - R * 0.38, cx - R * 0.42, R * 0.2, R * 0.13, -0.6, 0, TAU);
  x.fill();
  return c;
}

const spritesC = C.slot<HTMLCanvasElement[]>();
function ballSprites(): HTMLCanvasElement[] {
  return (spritesC.v ??= COLS.map(ballSprite));
}

/** A gumball at x, y (its centre), radius r; with its shadow on the floor at yf (none if yf < 0). */
function ball(ctx: Ctx, spr: HTMLCanvasElement, x: number, y: number, r: number, a: number, yf: number): void {
  if (a <= 0.01) return;
  if (yf > 0 && yf - (y + r) < 160) {
    const up = Math.max(0, yf - (y + r));
    // faded out towards the cut-off so it doesn't pop in
    const k = 1 / (1 + up / 40);
    ctx.fillStyle = rgba('#3a1020', 0.35 * a * k * Math.min(1, (160 - up) / 40));
    ctx.beginPath();
    ctx.ellipse(x + up * 0.08, yf, r * (1.1 - 0.3 * (1 - k)), r * 0.32, 0, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = a;
  ctx.drawImage(spr, x - r * 1.067, y - r * 1.067, r * 2.133, r * 2.133);
  ctx.globalAlpha = 1;
}

/** The machine painted once: the stand (a round base, a fluted column), the red cast-iron body (the coin mechanism, its
 *  crank, the chute), the globe packed with gumballs, its glass (the window in it, a crack at the top), the cap. Drawn
 *  into a canvas in the card's own coordinates (its left part). */
function machineBody(x: Ctx): void {
  const { x: gx } = GLOBE;
  const red = '#d8202c';
  // the base and the column
  solid(x, (p) => p.ellipse(gx, STAND_Y - 6, 50, 11, 0, 0, TAU), { x: gx - 50, y: STAND_Y - 17, w: 100, h: 22 }, 'enamel', red, { line: 1.6, ink: INK });
  solid(x, (p) => {
    p.moveTo(gx - 16, 196);
    p.lineTo(gx + 16, 196);
    p.lineTo(gx + 22, STAND_Y - 8);
    p.lineTo(gx - 22, STAND_Y - 8);
    p.closePath();
  }, { x: gx - 22, y: 196, w: 44, h: STAND_Y - 204 }, 'enamel', red, { line: 1.6, ink: INK });
  x.strokeStyle = rgba(INK, 0.35);
  x.lineWidth = 1.5;
  for (const k of [-10, -3, 4, 11]) {
    x.beginPath();
    x.moveTo(gx + k * 0.8, 200);
    x.lineTo(gx + k * 1.15, STAND_Y - 10);
    x.stroke();
  }
  // the body: a fat red drum under the globe
  const body = (p: Ctx) => {
    p.moveTo(gx - 46, 158);
    p.lineTo(gx + 46, 158);
    p.quadraticCurveTo(gx + 54, 180, gx + 40, 200);
    p.lineTo(gx - 40, 200);
    p.quadraticCurveTo(gx - 54, 180, gx - 46, 158);
    p.closePath();
  };
  solid(x, body, { x: gx - 54, y: 158, w: 108, h: 42 }, 'enamel', red, { line: 1.8, ink: INK });
  // the collar the globe sits in
  solid(x, (p) => p.ellipse(gx, 158, 50, 9, 0, 0, TAU), { x: gx - 50, y: 149, w: 100, h: 18 }, 'chrome', '#d8dce6', { line: 1.4, ink: INK });
  // the coin plate, its crank, the chute and its flap
  solid(x, (p) => p.roundRect(gx - 20, 166, 40, 26, 4), { x: gx - 20, y: 166, w: 40, h: 26 }, 'chrome', '#e0e4ec', { line: 1.2, ink: INK });
  x.fillStyle = '#2a1a1e';
  x.fillRect(gx - 7, 170, 14, 3);
  x.font = 'bold 8px Georgia, serif';
  x.textAlign = 'center';
  x.fillStyle = '#7a1018';
  x.fillText('1¢', gx, 188);
  solid(x, (p) => p.arc(gx, 180, 7, 0, TAU), { x: gx - 7, y: 173, w: 14, h: 14 }, 'chrome', '#c8ccd8', { line: 1.2, ink: INK });
  x.strokeStyle = '#4a4a56';
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(gx, 180);
  x.lineTo(gx + 10, 176);
  x.stroke();
  solid(x, (p) => p.roundRect(gx - 14, 196, 28, 14, 3), { x: gx - 14, y: 196, w: 28, h: 14 }, 'chrome', '#c8ccd8', { line: 1.2, ink: INK });
}

/** The globe painted once (it rattles in its collar live): the gumballs packed in it, the glass, the crack, the cap. */
const GX0 = GLOBE.x - GLOBE.r - 4;
const GY0 = GLOBE.y - GLOBE.r - 16;
function globeCanvas(sprites: HTMLCanvasElement[]): HTMLCanvasElement {
  const [c, x] = makeCanvas(GLOBE.r * 2 + 8, GLOBE.r * 2 + 22);
  x.translate(-GX0, -GY0);
  const { x: gx, y: gy, r } = GLOBE;
  const red = '#d8202c';
  // the gumballs packed in it, its back darker
  x.save();
  x.beginPath();
  x.arc(gx, gy, r, 0, TAU);
  x.clip();
  x.fillStyle = '#c8d8ec';
  x.fillRect(gx - r, gy - r, r * 2, r * 2);
  const br = 12.5;
  const top = gy - r * 0.58;
  let n = 0;
  for (let row = 0; ; row++) {
    const yy = gy + r + 4 - row * br * 1.7;
    if (yy < top) break;
    for (let k = -8; k <= 8; k++) {
      const xx = gx + k * br * 2 + (row % 2 ? br : 0) + (hash(n + 300) - 0.5) * 3;
      n++;
      if (Math.hypot(xx - gx, yy - gy) > r + br) continue;
      // (the top of the heap uneven)
      if (yy < top + br * 1.5 && hash(n + 310) < 0.4) continue;
      x.drawImage(sprites[Math.floor(hash(n + 320) * COLS.length)], xx - br * 1.067, yy - br * 1.067, br * 2.133, br * 2.133);
    }
  }
  // the globe's own shading over them: dark round its edge, the room's light from the left
  const sg = x.createRadialGradient(gx - r * 0.3, gy - r * 0.35, r * 0.2, gx, gy, r);
  sg.addColorStop(0, rgba('#ffffff', 0.08));
  sg.addColorStop(0.7, rgba('#2a3050', 0.05));
  sg.addColorStop(1, rgba('#1a2040', 0.55));
  x.fillStyle = sg;
  x.fillRect(gx - r, gy - r, r * 2, r * 2);
  x.restore();
  // the glass: its rim, the long highlight, the window's reflection
  x.strokeStyle = INK;
  x.lineWidth = 2;
  x.beginPath();
  x.arc(gx, gy, r, 0, TAU);
  x.stroke();
  x.strokeStyle = rgba('#ffffff', 0.7);
  x.lineWidth = 5;
  x.lineCap = 'round';
  x.beginPath();
  x.arc(gx, gy, r - 8, Math.PI * 1.08, Math.PI * 1.42);
  x.stroke();
  x.lineWidth = 2;
  x.beginPath();
  x.arc(gx, gy, r - 8, Math.PI * 0.82, Math.PI * 0.95);
  x.stroke();
  x.fillStyle = rgba('#e8f0ff', 0.45);
  x.save();
  x.translate(gx + r * 0.42, gy - r * 0.38);
  x.rotate(0.5);
  x.beginPath();
  x.roundRect(-9, -13, 18, 24, 3);
  x.fill();
  x.fillStyle = rgba('#3a4058', 0.5);
  x.fillRect(-1, -13, 2, 24);
  x.fillRect(-9, -4, 18, 2);
  x.restore();
  // the crack: lines out from a chipped hole at the top
  x.lineCap = 'round';
  for (const [lw, col] of [
    [4, rgba('#9ac8ff', 0.5)],
    [1.8, rgba('#ffffff', 0.95)],
  ] as const)
  for (const [ax, ay] of CRACK_LINES) {
    x.strokeStyle = col;
    x.lineWidth = lw;
    x.beginPath();
    x.moveTo(CRACK.x, CRACK.y + 3);
    x.lineTo(CRACK.x + ax * 0.5 + 2, CRACK.y + ay * 0.5 + 3);
    x.lineTo(CRACK.x + ax, CRACK.y + ay + 3);
    x.stroke();
  }
  x.fillStyle = '#1a1e30';
  x.beginPath();
  x.moveTo(CRACK.x - 7, CRACK.y + 1);
  x.lineTo(CRACK.x - 1, CRACK.y - 2);
  x.lineTo(CRACK.x + 7, CRACK.y + 2);
  x.lineTo(CRACK.x + 3, CRACK.y + 7);
  x.lineTo(CRACK.x - 4, CRACK.y + 6);
  x.closePath();
  x.fill();
  x.strokeStyle = rgba('#ffffff', 0.9);
  x.stroke();
  // the cap: a chrome dome and its knob, on the globe's top
  solid(x, (p) => {
    p.ellipse(gx, gy - r + 4, 22, 9, 0, Math.PI, 0);
    p.closePath();
  }, { x: gx - 22, y: gy - r - 5, w: 44, h: 9 }, 'chrome', red, { line: 1.4, ink: INK });
  solid(x, (p) => p.arc(gx, gy - r - 7, 6, 0, TAU), { x: gx - 6, y: gy - r - 13, w: 12, h: 12 }, 'chrome', '#d8dce6', { line: 1.2, ink: INK });
  return c;
}

/** The crack's lines, out from the hole (and the new ones it splits along at the thunder, longer). */
const CRACK_LINES: [number, number][] = [
  [-20, -4],
  [16, -9],
  [22, 14],
  [-14, 18],
  [4, 22],
];
const SPLIT_LINES: [number, number][][] = [
  [
    [-10, 4],
    [-22, 8],
    [-36, 20],
  ],
  [
    [8, 10],
    [14, 22],
    [12, 38],
  ],
  [
    [12, 0],
    [26, 2],
    [34, 14],
  ],
  [
    [-4, 12],
    [-6, 26],
    [-18, 40],
  ],
  [
    [16, -4],
    [24, -10],
  ],
];

// ——— the parts ———

const SHOP: FootLight = {
  key: { from: [-0.6, -0.5], lit: '#fff2e4', shade: '#7a4a68' },
  wash: '#fff0ec',
  bounce: { col: '#f0a8b8', a: 0.4 },
  rims: [
    { from: [0.8, -0.4], col: '#b8ccff', a: 0.85, w: 2.5 },
    { from: [-0.7, -0.3], col: '#ffe8c8', a: 0.5, w: 2 },
  ],
};

interface Parts {
  rest: LitFoot[];
  ouch: LitFoot[];
  col: HTMLCanvasElement[];
  machine: HTMLCanvasElement;
}

/** A leg column fading out going up (so the legs don't stand in front of the shop like posts). */
function fadeUp(c: HTMLCanvasElement): HTMLCanvasElement {
  const x = c.getContext('2d')!;
  x.globalCompositeOperation = 'destination-in';
  const g = x.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, rgba('#000000', 0));
  g.addColorStop(0.12, rgba('#000000', 0.5));
  g.addColorStop(0.26, rgba('#000000', 1));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const rest: LitFoot[] = [];
  const ouch: LitFoot[] = [];
  const col: HTMLCanvasElement[] = [];
  const dark = { col: '#3a1a30', a: 0.1 };
  for (const [i, f] of FEET.entries()) {
    const a = legTop(yield* litFootSteps(f.id, pose({ curl: 0.05 * i, wiggle: [0.1, 0, 0.1, -0.05, 0.1 + i * 0.03] }), f.w, { leg: 34, light: SHOP }));
    yield;
    const b = legTop(yield* litFootSteps(f.id, pose({ curl: 0.85, wiggle: [0.6, -0.4, 0.5, -0.5, 0.4] }), f.w, { leg: 34, light: SHOP }));
    yield;
    rest.push(a);
    ouch.push(b);
    // (the leg's the same in both: one column for the two)
    col.push(fadeUp(legColumn(a, dark, 40)));
  }
  yield;
  const machine = globeCanvas(ballSprites());
  return (partsC.v = { rest, ouch, col, machine });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the beats ———

const since = (t: number, t0: number) => (((t - t0) % LOOP) + LOOP) % LOOP;

/** A foot's stance now: idle, or hit and hopping (toes curled), landing with a squash. */
function footStance(j: number, t: number): { tilt: number; sx: number; sy: number; lift: number; ouch: boolean } {
  const f = FEET[j];
  let lift = 0;
  let sy = 1;
  let ouch = false;
  let tilt = Math.sin(t * w(TAU * 0.5) + j * 1.7) * 0.012;
  for (const h of HITS) {
    if (h.foot !== j) continue;
    const k = t - h.t;
    if (k < 0 || k > 0.7) continue;
    if (k < 0.05) {
      // the bonk: squashed flat for a moment
      sy = 1 - Math.sin((Math.PI * k) / 0.05) * 0.12;
      ouch = true;
    } else if (k < 0.5) {
      const u = (k - 0.05) / 0.45;
      lift = Math.sin(Math.PI * u) * 115;
      ouch = true;
      tilt += Math.sin(Math.PI * u) * (j % 2 ? 0.1 : -0.1);
      sy = 1 + Math.sin(Math.PI * u) * 0.07;
    } else sy = 1 - Math.sin((Math.PI * (k - 0.5)) / 0.2) * 0.1;
  }
  void f;
  return { tilt, sx: 2 - sy, sy, lift, ouch };
}

/** The thunder's shake of the machine. */
function shakeAt(t: number): number {
  const k = t - B.thunder;
  const big = k > 0 && k < 0.5 ? Math.sin(k * 70) * 3 * Math.exp(-k * 7) : 0;
  const tremble = t > B.open && t < 3.2 ? Math.sin(t * w(TAU * 9)) * 0.6 * (1 - sstep(2.6, 3.2, t)) : 0;
  return big + tremble;
}

/** The lightning outside (0…1): two flickers. */
function boltAt(t: number): number {
  const one = (k: number) => (k > 0.4 ? 0 : Math.max(0, 1 - k / 0.08) + (k > 0.14 ? Math.max(0, 0.7 - (k - 0.14) / 0.2) : 0));
  return Math.max(one(since(t, B.bolt)), 0.6 * one(since(t, 4.1)));
}

// ——— live layers ———

/** The rain past the window and the lightning in it. */
function weather(ctx: Ctx, t: number): void {
  const { x0, y0, x1, y1 } = WIN;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, x1 - x0, y1 - y0);
  ctx.clip();
  const fl = boltAt(t);
  if (fl > 0.01) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#c8d4ff', 0.7 * fl);
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    // the bolt, a hard zigzag behind the houses
    ctx.strokeStyle = rgba('#ffffff', fl);
    ctx.lineWidth = 2;
    ctx.beginPath();
    let bx = 360;
    let by = y0;
    ctx.moveTo(bx, by);
    for (let k = 0; k < 7; k++) {
      bx += (hash(k + 400) - 0.5) * 22;
      by += 9;
      ctx.lineTo(bx, by);
    }
    ctx.stroke();
    glowFast(ctx, 360, y0 + 30, 50, '#d8e0ff', 0.5 * fl);
    ctx.globalCompositeOperation = 'source-over';
  }
  // the rain: long slanting streaks, whole cycles a loop
  ctx.strokeStyle = rgba('#d0dcf4', 0.6);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let i = 0; i < 70; i++) {
    const ph = (t * cyc(1.4 + hash(i) * 0.6) + hash(i + 1)) % 1;
    const x = x0 + hash(i + 2) * (x1 - x0 + 40) - ph * 40;
    const y = y0 - 20 + ph * (y1 - y0 + 40);
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 14);
  }
  ctx.stroke();
  // drops running down the glass
  for (let i = 0; i < 9; i++) {
    const ph = (t * cyc(0.17 + hash(i + 20) * 0.1) + hash(i + 21)) % 1;
    const x = x0 + 10 + hash(i + 22) * (x1 - x0 - 20);
    const y = y0 + ph * (y1 - y0);
    ctx.fillStyle = rgba('#e8f0ff', 0.55 * Math.sin(ph * Math.PI));
    ctx.beginPath();
    ctx.ellipse(x, y, 1.6, 2.4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#e8f0ff', 0.15 * Math.sin(ph * Math.PI));
    ctx.fillRect(x - 0.6, y - 18, 1.2, 16);
  }
  ctx.restore();
}

/** The machine: shaken, the crack splitting along new lines at the thunder (bright, then dimming to hairlines), the
 *  shard that flips off as the hole opens. */
function machine(ctx: Ctx, P: Parts, t: number): void {
  const sx = shakeAt(t);
  ctx.drawImage(P.machine, GX0 + sx, GY0 + Math.abs(sx) * 0.3);
  const k = t - B.thunder;
  const run = sstep(0, 0.22, k);
  if (run > 0) {
    const fade = 1 - sstep(1.6, 4.9, k);
    ctx.save();
    ctx.translate(CRACK.x + sx, CRACK.y + 3);
    ctx.lineCap = 'round';
    for (const [n, line] of SPLIT_LINES.entries()) {
      const m = Math.max(1, Math.ceil(run * line.length * (1 - n * 0.08)));
      for (const [lw, col, al] of [
        [8, '#a8d0ff', 0.6],
        [2.6, '#ffffff', 1],
      ] as const) {
        ctx.strokeStyle = rgba(col, al * fade);
        ctx.lineWidth = lw * (0.4 + 0.6 * fade);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (let j = 0; j < m; j++) ctx.lineTo(line[j][0] * 1.8, line[j][1] * 1.8);
        ctx.stroke();
      }
    }
    if (k < 0.6) glowFast(ctx, 0, 0, 46, '#ffffff', 1 - k / 0.6);
    ctx.restore();
    // the hard white flash through the glass, and chips flung off
    if (k < 0.1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba('#ffffff', 0.5 * (1 - k / 0.1));
      ctx.beginPath();
      ctx.arc(GLOBE.x + sx, GLOBE.y, GLOBE.r, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    if (k < 0.7)
      for (let q = 0; q < 5; q++) {
        const an = -Math.PI / 2 + (q - 2) * 0.55;
        const sp = 120 + hash(q + 500) * 80;
        const x = CRACK.x + sx + Math.cos(an) * sp * k;
        const y = CRACK.y + Math.sin(an) * sp * k + 0.5 * G * k * k;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(k * (10 + q * 3));
        ctx.globalAlpha = 1 - sstep(0.4, 0.7, k);
        ctx.fillStyle = rgba('#e8f4ff', 0.9);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-4, -2);
        ctx.lineTo(4, -1);
        ctx.lineTo(0, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
  }
  // the shard: flips off the hole as it opens, tumbling down past the globe and gone
  const ks = t - B.open;
  if (ks > 0 && ks < 0.9) {
    const x = CRACK.x + sx + ks * 90;
    const y = CRACK.y - 40 * ks + 0.5 * G * ks * ks;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ks * 14);
    ctx.globalAlpha = 1 - sstep(0.6, 0.9, ks);
    ctx.fillStyle = rgba('#e8f4ff', 0.8);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.lineTo(6, -2);
    ctx.lineTo(1, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

/** A foot: its shadow (smaller as it hops), its leg, it. */
function foot(ctx: Ctx, P: Parts, j: number, t: number): void {
  const f = FEET[j];
  const st = footStance(j, t);
  const lf = st.ouch ? P.ouch[j] : P.rest[j];
  const up = st.lift * (f.w / 220);
  groundShadow(ctx, f.x + 4, f.y + 1, f.w * 0.5 * (1 - up / 60), 6 * (f.w / 80), 0.5 * (1 - up / 50), '#4a1428', 1.1);
  drawLegColumn(ctx, lf, P.col[j], st, f.x, f.y, f.w, f.w * 2.1);
  drawLitFoot(ctx, lf, st, f.x, f.y, f.w);
}

/** The bonks: a little white star and a ring where a ball hits a foot. */
function bonks(ctx: Ctx, t: number): void {
  for (const h of HITS) {
    const k = t - h.t;
    if (k < 0 || k > 0.3) continue;
    const a = 1 - k / 0.3;
    const f = FEET[h.foot];
    const s = f.w / 80;
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.fillStyle = rgba('#ffffff', a);
    ctx.strokeStyle = rgba(INK, 0.7 * a);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let q = 0; q < 10; q++) {
      const an = (q / 10) * TAU + h.t;
      const rr = (q % 2 ? 5 : 13) * s * (0.7 + k * 1.5);
      ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.8 * a);
    ctx.lineWidth = 2;
    for (let q = 0; q < 3; q++) {
      const an = -Math.PI / 2 + (q - 1) * 0.6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(an) * (16 + k * 30) * s, Math.sin(an) * (16 + k * 30) * s);
      ctx.lineTo(Math.cos(an) * (24 + k * 34) * s, Math.sin(an) * (24 + k * 34) * s);
      ctx.stroke();
    }
    ctx.restore();
  }
}

const order: { y: number; foot: number; b: number }[] = [];
function scene(ctx: Ctx, P: Parts, t: number): void {
  const spr = ballSprites();
  weather(ctx, t);
  machine(ctx, P, t);
  // the feet and the balls on the floor, back to front; the balls in the air over everything
  order.length = 0;
  for (let j = 0; j < FEET.length; j++) order.push({ y: FEET[j].y, foot: j, b: -1 });
  const air: number[] = [];
  for (let i = 0; i < BALLS.length; i++) {
    const p = ballAt(BALLS[i], t);
    if (!p || p.a <= 0.01) continue;
    if (p.yf < 0 || p.y + BALLS[i].r < p.yf - 30) air.push(i);
    else order.push({ y: p.yf, foot: -1, b: i });
  }
  order.sort((a, b) => a.y - b.y);
  for (const o of order) {
    if (o.foot >= 0) foot(ctx, P, o.foot, t);
    else {
      const b = BALLS[o.b];
      const p = ballAt(b, t)!;
      ball(ctx, spr[b.col], p.x, p.y - b.r, b.r, p.a, p.yf);
    }
  }
  for (const i of air) {
    const b = BALLS[i];
    const p = ballAt(b, t)!;
    ball(ctx, spr[b.col], p.x, p.y - b.r, b.r, p.a, p.yf);
  }
  bonks(ctx, t);
  // the room lit by the lightning
  const fl = boltAt(t);
  if (fl > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#b8c8ff', 0.1 * fl);
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

export const HAIL_CARD: CardSceneSpec = {
  id: 'hail',
  frame: 'window',
  motion: 'moving',
  focus: { x: 240, y: 140, r: 130 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff4f0', 0.03, { warm: '#ffb0a0', cool: '#5a6ad0', a: 0.1 }),
  shade: cardVignette({ frame: 'window' }, 0.28, '#1a0610', 0.5),
};

registerCardScene(HAIL_CARD, (k) => {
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
