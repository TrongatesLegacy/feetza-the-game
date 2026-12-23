// Tremor's card (Rare: a still and one idle beat; the gate's TR4, the pile-driver, re-pitched in the Rare pilot's
// re-check: one floodlight on its mast, hard white; painted in Rare batch 20, 2026-12-17). The card hits every foot and
// knocks them all back every few seconds, so: a building site at night, and a steam pile-driver has just slammed its
// hammer down on a pile. The shock runs out through the scaffold boards laid over the mud in a ring of dust, and three
// roster feet standing on the boards are bounced up off them, all three mid-hop. Every few seconds it slams again: the
// hammer is lifted on its steam, the feet settle, the hammer drops, the dust ring jumps out and the feet hop.
//
// Lit with the kit's lighting pass (keyLight): the one light is a floodlight on its lattice mast at the top left, hard
// white, on our side of everything, so it lights the hammer, the steam and the feet on the side we see; the kit's hard
// terminator splits each foot's far side; the site and the town behind fall away into a navy dark, the far sodium lamps
// a warm rim.
//
// Far to near: the night sky, the town and a tower crane, the hoarding, the mud, the boards, the dust ring, the pile,
// the leader and its rails (still); the hammer (a sprite that lifts and slams); the three feet (sprites that settle and
// hop); the steam over their legs (a still piece in a box, so each leg rises into the steam inside the frame, never from
// the top edge); the mast and its lamp. Live: the slam's flash, steam and dust ring (top).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot, terminatorOn } from '../../art/scene/litFoot';
import { RARE_BUDGET, type RareAmbient, ambientMotes, flash, rareLive, spring } from '../../art/scene/rare';
import { texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#04060c';

/** The floodlight's lens, at the top of its mast at the left. */
const LAMP: [number, number] = [52, 34];
/** The pile-driver: its leader's centre line, the pile's top (where the hammer strikes) and the ground at its foot. */
const PD = { x: 194, strike: 206, ground: 236 };
/** The hammer (the ram) at rest, slammed down on the pile's helmet: its box. */
const RAM = { x: PD.x - 42, y: 104, w: 84, h: 100 };
/** The hammer's steam cylinder on top of the ram. */
const CYL = { x: PD.x - 27, y: 60, w: 54, h: 46 };
/** The back of the boards (the hoarding's foot) and the horizon of the town. */
const BACK = 196;
/** The steam's lower edge over the feet (it thins out to nothing here, so the legs come out of it softly). */
const SKIRT = 130;

const L = keyLight({ x: LAMP[0], y: LAMP[1], col: '#eaf2ff', reach: 300, dark: '#04081a', fill: '#2c3560', hot: '#ffffff', rimCol: '#ffffff' });

/** The three feet, mid-hop: where they stood on the boards (their soles), how high they've been bounced (card units),
 *  their widths and poses. */
const FEET: { id: string; x: number; y: number; hop: number; w: number; st: 'struck' | 'thrown' | 'awe'; tilt: number }[] = [
  { id: 'sneaker', x: 306, y: 254, hop: 24, w: 66, st: 'struck', tilt: -0.08 },
  { id: 'sock', x: 378, y: 248, hop: 32, w: 62, st: 'awe', tilt: 0.06 },
  { id: 'bob', x: 442, y: 258, hop: 20, w: 66, st: 'struck', tilt: 0.1 },
];

/** The steam over the legs, painted above the feet: a box drawn once and only there (the world's steam leaves it out). */
const VEIL = { x: 260, y: 54, w: 236, h: 92 };

// ——— noise ———

function hash(i: number, j: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function vnoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbm(x: number, y: number, oct = 4): number {
  let s = 0;
  let a = 0.5;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    s += vnoise(x, y) * a;
    n += a;
    a *= 0.5;
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 9.7;
  }
  return s / n;
}

// ——— the steam: billows shaded per texel, lit from the front left by the floodlight ———

interface Puff {
  x: number;
  y: number;
  r: number;
  z: number;
  a: number;
}

/** The steam's billows: up out of the hammer's cylinder and its exhaust, rolling right over the feet in a low bank, a
 *  skirt hanging over each foot's leg. */
const PUFFS: Puff[] = (() => {
  const out: Puff[] = [];
  const path: [number, number, number][] = [
    [PD.x + 4, 70, 16],
    [PD.x + 30, 52, 22],
    [270, 46, 28],
    [340, 56, 32],
    [410, 62, 34],
    [480, 64, 34],
    [560, 62, 34],
    [600, 60, 30],
  ];
  let n = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const [x0, y0, r0] = path[i];
    const [x1, y1, r1] = path[i + 1];
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 18);
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      const r = r0 + (r1 - r0) * t;
      for (let k = 0; k < 2; k++) {
        n++;
        const off = (hash(n, 601) - 0.5) * 2;
        out.push({ x: x + (hash(n, 602) - 0.5) * 14, y: y + off * r * 0.5, r: r * (0.6 + hash(n, 603) * 0.4), z: off * r * 0.4 + hash(n, 604) * 8, a: 1 });
      }
    }
  }
  // the skirt over each foot's leg, and a thick billow above it so the leg's top is deep in the steam
  for (let i = 0; i < 3; i++) {
    const f = FEET[i];
    out.push({ x: f.x - 12, y: 92, r: 26, z: 30, a: 1 }, { x: f.x + 12, y: 84, r: 24, z: 28, a: 1 }, { x: f.x, y: 70, r: 24, z: 26, a: 1 });
    for (let k = 0; k < 3; k++) out.push({ x: f.x - 20 + k * 20 + hash(i * 4 + k, 621) * 6, y: SKIRT - 26 + hash(i * 4 + k, 622) * 8, r: 15 + hash(i * 4 + k, 623) * 5, z: 40 + k, a: 1 });
  }
  return out;
})();

/** The steam at (x, y): its coverage (`o[0]`), its surface's normal towards us (`o[1..3]`). */
function steamAt(x: number, y: number, o: number[]): void {
  const jx = x + (fbm(x / 14, y / 10, 3) - 0.5) * 10;
  const jy = y + (fbm(x / 14 + 5.1, y / 10 + 1.7, 3) - 0.5) * 8;
  let c = 0;
  let wsum = 0;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  let top = -1e9;
  for (const p of PUFFS) {
    const dx = jx - p.x;
    const dy = (jy - p.y) * 1.1;
    const q = (dx * dx + dy * dy) / (p.r * p.r);
    if (q >= 1.5) continue;
    const e = Math.sqrt(q);
    const soft = (e < 0.8 ? 1 : e > 1.16 ? 0 : (1 - (e - 0.8) / 0.36) ** 1.3) * p.a;
    c = 1 - (1 - c) * (1 - soft * 0.9);
    if (q < 1) {
      const hz = Math.sqrt(1 - q);
      const h = p.z + p.r * hz;
      top = Math.max(top, h);
      const wgt = Math.exp((h - top) / 2.5) * soft;
      wsum += wgt;
      nx += (dx / p.r) * wgt;
      ny += (dy / p.r) * wgt;
      nz += hz * wgt;
    }
  }
  // over the feet it thins out downwards in wisps, so each leg dissolves into it
  let fade = 1;
  if (x > 262) {
    const edge = SKIRT + (fbm(x / 20, 3.3, 3) - 0.5) * 22 + Math.max(0, Math.sin(x / 8 + fbm(x / 40, 9, 2) * 6)) * 8;
    const t = Math.min(1, Math.max(0, (edge - y) / 28));
    fade = t * t * (3 - 2 * t);
  }
  o[0] = Math.min(1, c * 1.1) * fade;
  if (wsum > 0) {
    const l = Math.hypot(nx, ny, nz) || 1;
    o[1] = nx / l;
    o[2] = ny / l;
    o[3] = nz / l;
  } else {
    o[1] = o[2] = 0;
    o[3] = 0.4;
  }
}

/** The steam at k texels a unit: white where the floodlight strikes each billow (from the front left, falling off with
 *  distance), a cool grey-blue in its own shade, the far sodium's warm on the undersides. */
function steamCanvas(k: number, only: boolean): HTMLCanvasElement {
  const w = Math.ceil(W * k);
  const h = Math.ceil(H * k);
  const [cv, cg] = makeCanvas(w, h);
  const img = cg.createImageData(w, h);
  const d = img.data;
  const o = [0, 0, 0, 0];
  const LIT = [240, 246, 255];
  const SH = [58, 68, 98];
  const WARM = [150, 96, 60];
  for (let j = 0; j < h; j++) {
    const y = (j + 0.5) / k;
    if (y > 150) break;
    for (let i = 0; i < w; i++) {
      const x = (i + 0.5) / k;
      if (x < PD.x - 30) continue;
      if (inVeil(x, y, only ? 2 : -2) !== only) continue;
      steamAt(x, y, o);
      const a = o[0];
      if (a <= 0.003) continue;
      const [, nx, ny, nz] = o;
      // the floodlight: up and to the left, and in front of the steam
      const lx = LAMP[0] - x;
      const ly = LAMP[1] - y;
      const ll = Math.hypot(lx, ly, 160);
      const ndl = Math.max(0, (nx * lx + ny * ly + nz * 160) / ll);
      const fall = 1 / (1 + (Math.hypot(lx, ly) / 360) ** 2);
      const li = ndl ** 1.2 * fall * 1.25;
      const under = Math.max(0, ny) * 0.35;
      const grain = 0.92 + 0.16 * fbm(x / 6, y / 6, 2);
      let r = (SH[0] + (LIT[0] - SH[0]) * li + WARM[0] * under) * grain;
      let g = (SH[1] + (LIT[1] - SH[1]) * li + WARM[1] * under) * grain;
      let b = (SH[2] + (LIT[2] - SH[2]) * li + WARM[2] * under * 0.6) * grain;
      const q = (j * w + i) * 4;
      d[q] = Math.min(255, r);
      d[q + 1] = Math.min(255, g);
      d[q + 2] = Math.min(255, b);
      d[q + 3] = Math.round(a * 255);
    }
  }
  cg.putImageData(img, 0, 0);
  return cv;
}

/** Whether (x, y) is in the veil's box grown by `m` (a margin either side of its edge is shaded for both layers). */
function inVeil(x: number, y: number, m: number): boolean {
  return x > VEIL.x - m && x < VEIL.x + VEIL.w + m && y > VEIL.y - m && y < VEIL.y + VEIL.h + m;
}

/** The steam, all of it but the veil's box (`only`: just the veil's box). Each shades only its own texels. */
function steam(ctx: Ctx, only = false): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const cv = steamCanvas(k, only);
  ctx.save();
  ctx.beginPath();
  if (only) ctx.rect(VEIL.x, VEIL.y, VEIL.w, VEIL.h);
  else {
    ctx.rect(0, 0, W, H);
    ctx.rect(VEIL.x + VEIL.w, VEIL.y, -VEIL.w, VEIL.h);
  }
  ctx.clip('evenodd');
  ctx.drawImage(cv, 0, 0, W, H);
  ctx.restore();
  cv.width = cv.height = 0;
}

// ——— the night and the town ———

function sky(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, BACK);
  g.addColorStop(0, '#040818');
  g.addColorStop(0.7, '#14204a');
  g.addColorStop(1, '#2a2a4a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, BACK + 4);
  for (let i = 0; i < 50; i++) {
    ctx.fillStyle = rgba('#dce8ff', 0.3 + hash(i, 1) * 0.6);
    ctx.fillRect(hash(i, 2) * W, hash(i, 3) * 110, 1.1, 1.1);
  }
  // the town's glow along the horizon: sodium orange
  const hg = ctx.createLinearGradient(0, 120, 0, BACK);
  hg.addColorStop(0, rgba('#ff9a40', 0));
  hg.addColorStop(1, rgba('#ff9a40', 0.32));
  ctx.fillStyle = hg;
  ctx.fillRect(0, 120, W, BACK - 120);
}

/** The town behind the site: blocks in silhouette with a few lit windows, and a tower crane over it with its red light. */
function town(ctx: Ctx): void {
  for (let i = 0; i < 16; i++) {
    const x = i * 38 + hash(i, 21) * 20 - 10;
    const bw = 26 + hash(i, 22) * 26;
    const bh = 30 + hash(i, 23) * 60;
    ctx.fillStyle = mix('#0a0e22', '#1a1a34', hash(i, 24));
    ctx.fillRect(x, BACK - bh, bw, bh);
    for (let r = 0; r < bh / 8 - 1; r++) {
      for (let c = 0; c < bw / 7 - 1; c++) {
        if (hash(i * 97 + r * 13 + c, 25) > 0.86) {
          ctx.fillStyle = rgba(hash(i + r + c, 26) > 0.5 ? '#ffc070' : '#ffe0a0', 0.75);
          ctx.fillRect(x + 4 + c * 7, BACK - bh + 5 + r * 8, 3, 4);
        }
      }
    }
  }
  // the tower crane: its mast and jib in silhouette
  ctx.strokeStyle = '#0c1028';
  ctx.lineWidth = 1;
  const cx = 470;
  ctx.fillStyle = '#0c1028';
  ctx.fillRect(cx - 3, 30, 6, BACK - 30);
  ctx.fillRect(cx - 130, 26, 190, 4);
  for (let x = cx - 130; x < cx + 60; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 4, 30);
    ctx.lineTo(x + 8, 26);
    ctx.stroke();
  }
  ctx.fillRect(cx + 40, 30, 18, 10);
  glowAt(ctx, cx, 22, 8, '#ff2a2a', 0.9);
  ctx.fillStyle = '#ff6a6a';
  ctx.fillRect(cx - 1, 21, 2, 2);
}

/** The site's hoarding along the back: plywood panels on posts, dark, the floodlight's reach catching its near end. */
function hoarding(ctx: Ctx): void {
  const top = BACK - 26;
  ctx.fillStyle = '#1a1e30';
  ctx.fillRect(0, top, W, 28);
  for (let x = 0; x < W; x += 46) {
    ctx.fillStyle = rgba('#05070f', 0.7);
    ctx.fillRect(x, top, 2, 28);
    ctx.fillStyle = rgba('#5a6a90', 0.2);
    ctx.fillRect(x + 2, top, 1, 28);
  }
  ctx.fillStyle = rgba('#8a96c0', 0.35);
  ctx.fillRect(0, top, W, 1.2);
}

// ——— the ground and the boards ———

function mud(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, BACK, 0, H);
  g.addColorStop(0, '#2a2420');
  g.addColorStop(1, '#16110e');
  ctx.fillStyle = g;
  ctx.fillRect(0, BACK, W, H - BACK);
  texture(ctx, 'stone', 'alpha', { x: 0, y: BACK, w: W, h: H - BACK }, { scale: 80, alpha: 0.5 });
  // puddles holding the floodlight
  for (const [x, y, rx, ry] of [
    [110, 266, 40, 6],
    [44, 288, 30, 5],
  ] as const) {
    ctx.fillStyle = '#0a0e1e';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fill();
    const pg = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
    pg.addColorStop(0, rgba('#dce8ff', 0.5));
    pg.addColorStop(1, rgba('#dce8ff', 0));
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(x - rx * 0.2, y, rx * 0.7, ry * 0.4, 0, 0, TAU);
    ctx.fill();
  }
}

/** A scaffold board lying on the mud in perspective: (x0, y0) its near left corner, its length off to the right and its
 *  width; `slope` how far its far end drops a unit along. */
function board(ctx: Ctx, x0: number, y0: number, len: number, wd: number, slope: number, seed: number): void {
  const q: [number, number][] = [
    [x0, y0],
    [x0 + len, y0 + slope * len],
    [x0 + len - 4, y0 + slope * len - wd],
    [x0 + 4, y0 - wd],
  ];
  const path = (c: Ctx) => {
    c.beginPath();
    c.moveTo(q[0][0], q[0][1]);
    for (const p of q.slice(1)) c.lineTo(p[0], p[1]);
    c.closePath();
  };
  L.lit(ctx, { x: x0 - 4, y: Math.min(q[2][1], q[3][1]) - 4, w: len + 8, h: wd + Math.abs(slope * len) + 10 }, (c) => {
    path(c);
    const g = c.createLinearGradient(0, y0 - wd, 0, y0);
    g.addColorStop(0, '#c8a070');
    g.addColorStop(1, '#8a6a44');
    c.fillStyle = g;
    c.fill();
    c.save();
    path(c);
    c.clip();
    texture(c, 'wood', 'alpha', { x: x0, y: y0 - wd - 20, w: len, h: wd + 40 }, { scale: 70, alpha: 0.85, offset: [seed * 37, 0] });
    // mud splashes and a metal band on its end
    for (let i = 0; i < 8; i++) {
      c.fillStyle = rgba('#2a1e14', 0.4);
      c.beginPath();
      c.ellipse(x0 + hash(i, seed) * len, y0 - hash(i, seed + 1) * wd + slope * hash(i, seed) * len, 3 + hash(i, seed + 2) * 6, 1.4, 0, 0, TAU);
      c.fill();
    }
    c.fillStyle = '#5a6a7a';
    c.fillRect(x0 + len - 10, y0 + slope * len - wd, 4, wd);
    c.restore();
    // its front edge, the board's thickness, in shade
    c.fillStyle = '#3a2a1a';
    c.beginPath();
    c.moveTo(q[0][0], q[0][1]);
    c.lineTo(q[1][0], q[1][1]);
    c.lineTo(q[1][0], q[1][1] + 3);
    c.lineTo(q[0][0], q[0][1] + 3);
    c.closePath();
    c.fill();
    path(c);
    c.strokeStyle = INK;
    c.lineWidth = 1;
    c.stroke();
  }, { rim: 0.7, rimW: 1.5 });
}

function boards(ctx: Ctx): void {
  // the run of boards out from the pile to the feet and on, each a little apart
  const rows: [number, number, number, number, number][] = [
    [130, 232, 430, 12, -0.004],
    [150, 249, 420, 15, -0.002],
    [104, 268, 470, 17, 0.003],
    [150, 290, 440, 19, -0.006],
  ];
  rows.forEach(([x, y, len, wd, sl], i) => {
    L.contact(ctx, x + len / 2, y + 2, len * 0.5, 3, 0.85);
    board(ctx, x, y, len, wd, sl, i * 11 + 3);
    // the wet boards' sheen: the lamp's streaks along each, brightest towards it
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 5; k++) {
      const sx = x + 20 + hash(k, i + 70) * len * 0.7;
      const g = ctx.createLinearGradient(sx, 0, sx + 40, 0);
      const near = Math.max(0, 1 - (sx - LAMP[0]) / 480);
      g.addColorStop(0, rgba('#dce8ff', 0));
      g.addColorStop(0.5, rgba('#dce8ff', 0.5 * near));
      g.addColorStop(1, rgba('#dce8ff', 0));
      ctx.fillStyle = g;
      ctx.fillRect(sx, y - wd * 0.7 + sl * (sx - x), 40, 1.2);
    }
    ctx.restore();
  });
  // the far sodium's warm on the near boards, the night's cool further off
  const wg = ctx.createLinearGradient(0, 250, 0, H);
  wg.addColorStop(0, rgba('#ff9a50', 0));
  wg.addColorStop(1, rgba('#ff9a50', 0.26));
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = wg;
  ctx.fillRect(0, 250, W, H - 250);
  ctx.restore();
}

/** The shock's ring of dust jumping out from the pile across the boards and the mud, with a ring of grit and the boards'
 *  shiver lines. */
function dustRing(ctx: Ctx, r: number, a: number): void {
  const cx = PD.x;
  const cy = PD.ground + 6;
  // its shadow on the boards, thrown away from the lamp
  ctx.save();
  ctx.strokeStyle = rgba('#04060c', 0.45 * a);
  ctx.lineWidth = 7;
  ctx.filter = `blur(${(3 * pxPerUnit(ctx)).toFixed(1)}px)`;
  ctx.beginPath();
  ctx.ellipse(cx + 6, cy + 5, r, r * 0.18, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i < 90; i++) {
    const ang = (i / 90) * TAU + hash(i, 501) * 0.05;
    const rr = r * (0.95 + hash(i, 502) * 0.1);
    const x = cx + Math.cos(ang) * rr;
    const y = cy + Math.sin(ang) * rr * 0.18;
    if (Math.sin(ang) < -0.2 && Math.abs(x - cx) < 40) continue;
    const pr = 6 + hash(i, 503) * 8 + (Math.sin(ang) + 1) * 2;
    const [tx] = L.towards(x, y);
    const g = ctx.createRadialGradient(x + tx * pr * 0.3, y - pr * 0.4, 0, x, y - pr * 0.2, pr);
    g.addColorStop(0, rgba('#fbf6ec', 0.95 * a));
    g.addColorStop(0.55, rgba('#a8988a', 0.6 * a));
    g.addColorStop(1, rgba('#4a3e34', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y - pr * 0.3, pr, 0, TAU);
    ctx.fill();
  }
  // the grit thrown up along the ring's front
  for (let i = 0; i < 60; i++) {
    const ang = hash(i, 511) * Math.PI;
    const x = cx + Math.cos(ang) * r * (0.9 + hash(i, 512) * 0.2);
    const y = cy + Math.sin(ang) * r * 0.18 - hash(i, 513) * 16;
    ctx.fillStyle = rgba(hash(i, 514) > 0.5 ? '#f0e8d8' : '#2a2018', a);
    ctx.fillRect(x, y, 1.4, 1.4);
  }
}

// ——— the pile-driver ———

/** The leader: two steel rails in yellow paint, braced, running up out of the picture (a machine's mast, not a leg),
 *  hazard stripes at their foot; the pile below, its timber top in a steel helmet, driven into the mud. */
function leader(ctx: Ctx): void {
  const top = -4;
  const bot = PD.strike + 6;
  for (const sx of [-60, 48]) {
    L.lit(ctx, { x: PD.x + sx - 4, y: top, w: 20, h: bot - top + 6 }, (c) => {
      const x = PD.x + sx;
      const g = c.createLinearGradient(x, 0, x + 12, 0);
      g.addColorStop(0, '#fff0a0');
      g.addColorStop(0.35, '#f0b820');
      g.addColorStop(0.75, '#a06a08');
      g.addColorStop(1, '#4a3004');
      c.fillStyle = g;
      c.fillRect(x, top, 12, bot - top);
      texture(c, 'worn', 'alpha', { x, y: top, w: 12, h: bot - top }, { scale: 40, alpha: 0.6 });
      // the channel's inner web, dark
      c.fillStyle = rgba('#2a1a04', 0.6);
      c.fillRect(x + (sx < 0 ? 9 : 0), top, 3, bot - top);
      // hazard stripes at the foot
      c.save();
      c.beginPath();
      c.rect(x, bot - 30, 12, 30);
      c.clip();
      c.fillStyle = '#14100a';
      for (let y = bot - 40; y < bot + 10; y += 10) {
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 12, y - 8);
        c.lineTo(x + 12, y - 3);
        c.lineTo(x, y + 5);
        c.closePath();
        c.fill();
      }
      c.restore();
      // rivets down it
      for (let y = top + 10; y < bot; y += 16) {
        c.fillStyle = '#5a3a04';
        c.beginPath();
        c.arc(x + 6, y, 1.4, 0, TAU);
        c.fill();
        c.fillStyle = '#fff4c0';
        c.fillRect(x + 5, y - 1.2, 1, 0.8);
      }
      c.strokeStyle = INK;
      c.lineWidth = 1.2;
      c.strokeRect(x, top, 12, bot - top);
    }, { rim: 1, rimW: 2 });
  }
  // cross braces between the rails, up behind the hammer
  ctx.strokeStyle = '#6a4a08';
  ctx.lineWidth = 3;
  for (const y of [8, 46]) {
    ctx.beginPath();
    ctx.moveTo(PD.x - 50, y);
    ctx.lineTo(PD.x + 50, y + 14);
    ctx.stroke();
  }
  // the pile and its helmet
  L.lit(ctx, { x: PD.x - 22, y: PD.strike - 4, w: 44, h: PD.ground - PD.strike + 10 }, (c) => {
    const g = c.createLinearGradient(PD.x - 14, 0, PD.x + 14, 0);
    g.addColorStop(0, '#d8a868');
    g.addColorStop(0.5, '#8a5a30');
    g.addColorStop(1, '#3a2410');
    c.fillStyle = g;
    c.fillRect(PD.x - 14, PD.strike + 8, 28, PD.ground - PD.strike - 4);
    texture(c, 'wood', 'alpha', { x: PD.x - 14, y: PD.strike, w: 28, h: 40 }, { scale: 30, rot: Math.PI / 2, alpha: 0.8 });
    // the helmet: a steel cap, its rim flaring
    const hg = c.createLinearGradient(PD.x - 20, 0, PD.x + 20, 0);
    hg.addColorStop(0, '#e0e8f4');
    hg.addColorStop(0.4, '#7a8698');
    hg.addColorStop(1, '#1a2030');
    c.fillStyle = hg;
    c.beginPath();
    c.moveTo(PD.x - 20, PD.strike);
    c.lineTo(PD.x + 20, PD.strike);
    c.lineTo(PD.x + 16, PD.strike + 12);
    c.lineTo(PD.x - 16, PD.strike + 12);
    c.closePath();
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1.2;
    c.stroke();
    c.strokeRect(PD.x - 14, PD.strike + 12, 28, PD.ground - PD.strike - 8);
  }, { rim: 1, rimW: 2 });
  // the mud heaved up round the pile's foot, cracked
  L.contact(ctx, PD.x, PD.ground + 2, 40, 6, 0.95);
  ctx.strokeStyle = rgba('#0a0806', 0.9);
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.05 + (i / 6) * 0.9);
    let x = PD.x + Math.cos(a) * 16;
    let y = PD.ground + 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 7; s++) {
      x += Math.cos(a) * (8 + hash(i, s) * 6) + (hash(i, s + 9) - 0.5) * 6;
      y += Math.sin(a) * 2.2;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

/** The hammer: a cast-iron ram between the rails, a steam cylinder on top with its piston rod, a hose curling up from
 *  the cylinder; drawn at rest (slammed down on the helmet). */
function hammer(ctx: Ctx): void {
  // the steam hose: a black rubber hose from the cylinder's top looping up the leader
  ctx.strokeStyle = '#0a0a10';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(CYL.x + CYL.w - 6, CYL.y + 4);
  ctx.bezierCurveTo(CYL.x + CYL.w + 22, CYL.y - 6, CYL.x + CYL.w + 18, CYL.y - 18, CYL.x + CYL.w + 8, CYL.y - 22);
  ctx.stroke();
  ctx.strokeStyle = rgba('#c8d4f0', 0.6);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  L.lit(ctx, { x: RAM.x - 8, y: CYL.y - 14, w: RAM.w + 16, h: RAM.y + RAM.h - CYL.y + 18 }, (c) => {
    // the cylinder: a steel drum with flanges and bolts, its piston rod down into the ram
    const cg = c.createLinearGradient(CYL.x, 0, CYL.x + CYL.w, 0);
    cg.addColorStop(0, '#dfe6f2');
    cg.addColorStop(0.3, '#9aa6b8');
    cg.addColorStop(0.7, '#4a5466');
    cg.addColorStop(1, '#1a1e2a');
    c.fillStyle = cg;
    c.fillRect(CYL.x, CYL.y, CYL.w, CYL.h);
    texture(c, 'brushed', 'alpha', { x: CYL.x, y: CYL.y, w: CYL.w, h: CYL.h }, { scale: 30, alpha: 0.5, form: 'cyl' });
    for (const y of [CYL.y - 2, CYL.y + CYL.h - 6]) {
      c.fillStyle = cg;
      c.fillRect(CYL.x - 5, y, CYL.w + 10, 8);
      c.strokeStyle = INK;
      c.lineWidth = 1.2;
      c.strokeRect(CYL.x - 5, y, CYL.w + 10, 8);
      for (let x = CYL.x - 1; x <= CYL.x + CYL.w + 1; x += 9) {
        c.fillStyle = '#2a2e3a';
        c.beginPath();
        c.arc(x, y + 4, 1.6, 0, TAU);
        c.fill();
        c.fillStyle = '#ffffff';
        c.fillRect(x - 1, y + 2.6, 1, 0.8);
      }
    }
    c.strokeStyle = INK;
    c.lineWidth = 1.2;
    c.strokeRect(CYL.x, CYL.y, CYL.w, CYL.h);
    // the exhaust ports on the cylinder's sides
    c.fillStyle = '#0a0c12';
    c.fillRect(CYL.x - 10, CYL.y + 16, 10, 7);
    c.fillRect(CYL.x + CYL.w, CYL.y + 16, 10, 7);
    // the ram: a heavy iron block, bevelled, riveted, rust streaked, its maker's plate
    const rg = c.createLinearGradient(RAM.x, 0, RAM.x + RAM.w, 0);
    rg.addColorStop(0, '#8a8e98');
    rg.addColorStop(0.25, '#5a5e6a');
    rg.addColorStop(0.75, '#2a2e3a');
    rg.addColorStop(1, '#14161e');
    c.fillStyle = rg;
    c.fillRect(RAM.x, RAM.y, RAM.w, RAM.h);
    texture(c, 'worn', 'alpha', { x: RAM.x, y: RAM.y, w: RAM.w, h: RAM.h }, { scale: 50, alpha: 0.7 });
    // its bevels: a lit top and left, a dark bottom and right
    c.fillStyle = rgba('#e8eef8', 0.55);
    c.fillRect(RAM.x, RAM.y, RAM.w, 3);
    c.fillRect(RAM.x, RAM.y, 3, RAM.h);
    c.fillStyle = rgba('#05060a', 0.6);
    c.fillRect(RAM.x, RAM.y + RAM.h - 4, RAM.w, 4);
    c.fillRect(RAM.x + RAM.w - 4, RAM.y, 4, RAM.h);
    // rust streaks down from the rivets
    for (let i = 0; i < 6; i++) {
      const x = RAM.x + 8 + i * 10.5;
      c.fillStyle = rgba('#8a3a14', 0.35);
      c.fillRect(x - 1, RAM.y + 10, 2.5, 14 + hash(i, 41) * 30);
    }
    for (const y of [RAM.y + 8, RAM.y + RAM.h - 10]) {
      for (let i = 0; i < 6; i++) {
        const x = RAM.x + 8 + i * 10.5;
        c.fillStyle = '#1a1c24';
        c.beginPath();
        c.arc(x, y, 2.2, 0, TAU);
        c.fill();
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(x - 0.7, y - 0.7, 0.8, 0, TAU);
        c.fill();
      }
    }
    // the maker's plate, brass
    c.fillStyle = '#c89a40';
    c.fillRect(RAM.x + 14, RAM.y + 32, RAM.w - 28, 16);
    c.strokeStyle = '#3a2408';
    c.lineWidth = 1;
    c.strokeRect(RAM.x + 14, RAM.y + 32, RAM.w - 28, 16);
    c.fillStyle = '#3a2408';
    c.font = 'bold 8px sans-serif';
    c.textAlign = 'center';
    c.fillText('10 T', PD.x, RAM.y + 43.5);
    c.strokeStyle = INK;
    c.lineWidth = 1.6;
    c.strokeRect(RAM.x, RAM.y, RAM.w, RAM.h);
    // the guide shoes riding in the rails
    c.fillStyle = '#3a3e4a';
    c.fillRect(RAM.x - 6, RAM.y + 6, 6, 18);
    c.fillRect(RAM.x - 6, RAM.y + RAM.h - 24, 6, 18);
    c.fillRect(RAM.x + RAM.w, RAM.y + 6, 6, 18);
    c.fillRect(RAM.x + RAM.w, RAM.y + RAM.h - 24, 6, 18);
  }, { rim: 1, rimW: 3, a: 1.1 });
  // the strike's warm flash bounced up the ram's foot and its right side, and the lamp's hard speculars
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bg = ctx.createLinearGradient(0, RAM.y + RAM.h, 0, RAM.y + RAM.h - 40);
  bg.addColorStop(0, rgba('#ffc890', 0.62));
  bg.addColorStop(1, rgba('#ffc890', 0));
  ctx.fillStyle = bg;
  ctx.fillRect(RAM.x, RAM.y + RAM.h - 40, RAM.w, 40);
  const rg2 = ctx.createLinearGradient(RAM.x + RAM.w, 0, RAM.x + RAM.w - 10, 0);
  rg2.addColorStop(0, rgba('#ffb070', 0.5));
  rg2.addColorStop(1, rgba('#ffb070', 0));
  ctx.fillStyle = rg2;
  ctx.fillRect(RAM.x + RAM.w - 10, RAM.y + 30, 10, RAM.h - 30);
  ctx.fillStyle = rgba('#ffffff', 0.85);
  ctx.fillRect(RAM.x + 6, RAM.y + 4, RAM.w * 0.5, 1.2);
  ctx.fillRect(CYL.x + 6, CYL.y + 4, 2, CYL.h - 10);
  // the floodlight's hard cool rim down the ram's and the cylinder's left edges
  ctx.fillStyle = rgba('#e8f0ff', 0.7);
  ctx.fillRect(RAM.x - 0.5, RAM.y + 2, 2, RAM.h - 4);
  ctx.fillRect(CYL.x - 0.5, CYL.y + 6, 1.6, CYL.h - 12);
  ctx.restore();
}

/** The slam's dust rings on the boards (the still's; its flash and sparks are the `flash` layer). */
function slam(ctx: Ctx): void {
  dustRing(ctx, 150, 0.85);
  dustRing(ctx, 92, 0.5);
}

function strikeFlash(ctx: Ctx, a: number): void {
  const x = PD.x;
  const y = PD.strike + 2;
  glowAt(ctx, x, y, 60, '#dce8ff', 0.6 * a);
  glowAt(ctx, x, y, 24, '#ffffff', 0.8 * a);
  ctx.strokeStyle = rgba('#fff4d0', 0.95 * a);
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const ang = Math.PI + (i / 11) * Math.PI + (hash(i, 61) - 0.5) * 0.2;
    const r0 = 22 + hash(i, 62) * 6;
    const r1 = r0 + 12 + hash(i, 63) * 16;
    ctx.lineWidth = 1.2 + (i % 2);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0 * 0.5 + 4);
    ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1 * 0.5 + 4);
    ctx.stroke();
  }
}

// ——— the mast and the lamp ———

/** The floodlight on its lattice mast at the left: the mast down the left edge to the mud, the lamp's box head angled
 *  down at the site, its lens white hot, its glare. */
function mast(ctx: Ctx): void {
  const x0 = 22;
  const x1 = 40;
  ctx.strokeStyle = '#1a2030';
  ctx.lineWidth = 2.4;
  for (const x of [x0, x1]) {
    ctx.beginPath();
    ctx.moveTo(x, LAMP[1] + 6);
    ctx.lineTo(x - 2, H);
    ctx.stroke();
  }
  ctx.lineWidth = 1.2;
  for (let y = LAMP[1] + 10; y < H; y += 14) {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y + 14);
    ctx.moveTo(x1, y);
    ctx.lineTo(x0, y + 14);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#a8b8e0', 0.5);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x1 + 1, LAMP[1] + 8);
  ctx.lineTo(x1 - 1, H);
  ctx.stroke();
  // the lamp's head: a dark box turned down towards the site, its lens a white-hot slab
  ctx.save();
  ctx.translate(LAMP[0], LAMP[1]);
  ctx.rotate(0.5);
  ctx.fillStyle = '#20242e';
  ctx.fillRect(-16, -14, 22, 28);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-16, -14, 22, 28);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = '#3a4050';
    ctx.fillRect(-15, -12 + i * 7, 12, 2);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(4, -12, 5, 24);
  ctx.restore();
  // the bracket from the mast
  ctx.strokeStyle = '#1a2030';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x1, LAMP[1] + 8);
  ctx.lineTo(LAMP[0] - 4, LAMP[1] + 4);
  ctx.stroke();
  glowAt(ctx, LAMP[0] + 6, LAMP[1] + 4, 60, '#dce8ff', 0.7);
  glowAt(ctx, LAMP[0] + 6, LAMP[1] + 4, 16, '#ffffff', 1);
}

// ——— the feet ———

/** A foot in the floodlight: hard white from the upper left on the side we see, the night's navy in its shade, a warm
 *  sodium rim from the town down its far side. */
const FOOT_LIGHT: FootLight = {
  key: { from: [-0.85, -0.45], lit: '#f6f9ff', shade: '#34406a' },
  wash: '#f4f4fa',
  bounce: { col: '#e0a070', a: 0.45, h: 0.3 },
  rims: [
    { from: [-0.9, -0.4], col: '#ffffff', a: 1, w: 5.5 },
    { from: [0.95, -0.1], col: '#ffb060', a: 0.7, w: 4 },
    { from: [-0.3, 0.95], col: '#ffe8c8', a: 0.55, w: 3 },
  ],
};

function foot(ctx: Ctx, i: number): void {
  const f = FEET[i];
  const st = STANCES[f.st];
  const sy = f.y - f.hop;
  // its leg runs up into the steam (inside the frame): to about y 62, deep in the veil (and still in it when the foot
  // settles onto the boards in the beat)
  const leg = Math.ceil((sy - 62) / (f.w / 220) - 268);
  const lf = litFoot(f.id, st.pose, f.w, { leg, light: FOOT_LIGHT, res: 2 });
  terminatorOn(lf.canvas, { at: 0.56, depth: 0.6, shade: [0.4, 0.46, 0.72], far: 'right', lift: 0.4, bend: { mid: lf.oy - 100 * (f.w / 220) * lf.k, half: 120, k: 0.08 } });
  ctx.save();
  ctx.filter = `drop-shadow(0px 0px 0.7px ${INK}) drop-shadow(0px 0px 0.7px ${INK})`;
  drawLitFoot(ctx, lf, { tilt: f.tilt, sx: st.sx, sy: st.sy, lift: 0 }, f.x, sy, f.w);
  ctx.restore();
  lf.canvas.width = lf.canvas.height = 0;
  // bounce marks either side of it: it has just been flung up off the boards
  ctx.strokeStyle = rgba('#f0f4ff', 0.9);
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.6;
  for (const k of [-1, 1]) {
    for (let m = 0; m < 2; m++) {
      const x = f.x + k * f.w * (0.5 + m * 0.07);
      const y = sy - f.w * (0.2 + m * 0.25);
      ctx.beginPath();
      ctx.moveTo(x, y + 6);
      ctx.lineTo(x + k * 2, y - 4);
      ctx.stroke();
    }
  }
}

/** Each foot's shadow on the boards where it stood: small and soft, apart from it (it's in the air). */
function footShadows(ctx: Ctx): void {
  for (const f of FEET) {
    L.contact(ctx, f.x + 8, f.y + 2, f.w * 0.46, 5, 1);
    L.contact(ctx, f.x + 6, f.y + 1, f.w * 0.26, 2.5, 1);
    // dust kicked up off the board where it stood
    for (let k = 0; k < 6; k++) {
      const x = f.x + (k - 2.5) * f.w * 0.16;
      const r = 4 + hash(k, f.x) * 4;
      const g = ctx.createRadialGradient(x - 1, f.y - r * 0.6, 0, x, f.y - r * 0.3, r);
      g.addColorStop(0, rgba('#e8e2d6', 0.7));
      g.addColorStop(1, rgba('#8a7a68', 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, f.y - r * 0.3, r, 0, TAU);
      ctx.fill();
    }
    // the boards' shiver under it
    ctx.strokeStyle = rgba('#e8e0d0', 0.55);
    ctx.lineWidth = 1;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(f.x, f.y + 2, f.w * 0.5, s > 0 ? -0.25 : Math.PI - 0.25, s > 0 ? 0.25 : Math.PI + 0.25);
      ctx.stroke();
    }
  }
}

// ——— the picture ———

function world(ctx: Ctx): void {
  sky(ctx);
  town(ctx);
  hoarding(ctx);
  mud(ctx);
  L.surround(ctx, 1);
  // the floodlight's pool on the site and its beam through the night air
  L.pool(ctx, 250, 250, 250, 46, 0.35);
  boards(ctx);
  L.pool(ctx, PD.x + 40, 250, 220, 34, 0.42);
  L.pool(ctx, 400, 254, 150, 22, 0.22);
  slam(ctx);
  footShadows(ctx);
  leader(ctx);
  steam(ctx);
  beamOf(ctx);
  mast(ctx);
}

/** The floodlight's cone through the night air, from the lens down across the site (added, faint, a little hazy). */
function beamOf(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = `blur(${(10 * pxPerUnit(ctx)).toFixed(1)}px)`;
  const g = ctx.createRadialGradient(LAMP[0], LAMP[1], 10, LAMP[0], LAMP[1], 520);
  g.addColorStop(0, rgba('#dce8ff', 0.22));
  g.addColorStop(0.5, rgba('#dce8ff', 0.07));
  g.addColorStop(1, rgba('#dce8ff', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(LAMP[0] + 4, LAMP[1] - 4);
  ctx.lineTo(W + 40, 150);
  ctx.lineTo(W, H);
  ctx.lineTo(90, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const RAM_BOX = { x: RAM.x - 12, y: CYL.y - 26, w: RAM.w + 40, h: RAM.y + RAM.h - CYL.y + 30 };
const BOX = (i: number) => {
  const f = FEET[i];
  return { x: Math.round(f.x - f.w * 0.62), y: 60, w: Math.round(f.w * 1.24), h: Math.round(f.y - f.hop - 60 + 8) };
};

export const TREMOR_CARD: CardSceneSpec = {
  id: 'tremor',
  frame: 'window',
  motion: 'idle',
  focus: { x: 318, y: 172, r: 132 },
  budget: RARE_BUDGET,
  textures: ['stone', 'wood', 'brushed', 'worn'],
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'ram', motion: 'sprite', box: RAM_BOX, draw: (ctx) => hammer(ctx) },
    { id: 'flash', motion: 'sprite', box: { x: PD.x - 64, y: PD.strike - 62, w: 128, h: 126 }, draw: (ctx) => strikeFlash(ctx, 1) },
    { id: 'fa', motion: 'sprite', box: BOX(0), draw: (ctx) => foot(ctx, 0) },
    { id: 'fb', motion: 'sprite', box: BOX(1), draw: (ctx) => foot(ctx, 1) },
    { id: 'fc', motion: 'sprite', box: BOX(2), draw: (ctx) => foot(ctx, 2) },
    { id: 'veil', box: VEIL, draw: (ctx) => steam(ctx, true) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2, cool: 0.3, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.42, 0.36),
};

/** The beat: the hammer lifted on its steam to LIFT, hung, dropped to SLAM; the feet settle on the boards meanwhile and
 *  hop at the slam. */
const LIFT = 0.4;
const SLAM = 0.55;

// ——— the ambient: what keeps moving between the slams (loops never pause) ———

/** A soft billow of steam, lit from the floodlight's side (up and left): white where it's struck, grey-blue in its own
 *  shade. */
function billow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  if (a <= 0.005 || r <= 0) return;
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.3, 0, x, y, r);
  g.addColorStop(0, rgba('#f2f6ff', a));
  g.addColorStop(0.5, rgba('#a4b0cc', a * 0.62));
  g.addColorStop(1, rgba('#58668e', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** The hammer's idle exhaust: puffs hissing out of the ports either side of its cylinder (riding the hammer), each
 *  side's in turn, curling up and out. */
const EXHAUST = Array.from({ length: 10 }, (_, i) => ({ s: i % 2 ? 1 : -1, c: 2 + (i % 3 === 0 ? 1 : 0), ph: hash(i, 71), dy: hash(i, 72) * 6, r: 8 + hash(i, 73) * 5, curl: 1 + (i % 2) }));
/** The bank over the feet rolling on to the right: billows travelling along its crown, swelling and thinning. */
const ROLL = Array.from({ length: 9 }, (_, i) => ({ c: 1, ph: i / 9 + hash(i, 81) * 0.06, dy: (hash(i, 82) - 0.5) * 16, r: 14 + hash(i, 83) * 10, bob: 1 + (i % 3) }));
/** The bank's crown at x (card units): along the path the still's billows follow. */
const crown = (x: number): number => (x < 270 ? 70 - ((x - 200) / 70) * 22 : 48 + Math.min(1, (x - 270) / 140) * 14);

/** The ambient: the hammer's cylinder keeps hissing its idle exhaust out of both ports, the steam bank over the feet
 *  keeps rolling on to the right, dust from the last slam settles slowly over the ring on the boards, and motes drift
 *  up through the floodlight's beam. The slam rides on top. */
function tremorAmbient(k: CardLive): RareAmbient {
  const ram = k.sprite('ram');
  const ex = k.calm ? EXHAUST.slice(0, 4) : EXHAUST;
  const roll = k.calm ? ROLL.slice(0, 4) : ROLL;
  // in the beam: inside its wedge from the lamp (its top edge runs out right and a little down), brightest near it
  const beam = (x: number, y: number): number => {
    const top = LAMP[1] + (x - LAMP[0]) * 0.2 - 6;
    if (y < top) return 0;
    return Math.min(1, (y - top) / 14) / (1 + (Math.hypot(x - LAMP[0], y - LAMP[1]) / 200) ** 2);
  };
  const motes = ambientMotes({ box: { x: 70, y: 40, w: 180, h: 160 }, n: 26, cross: 1, size: [0.6, 1.3], col: '#e8f0ff', a: 0.9, lit: (x, y) => 1.6 * beam(x, y), calm: k.calm });
  const dust = ambientMotes({ box: { x: 34, y: 176, w: 224, h: 84 }, n: 30, down: true, cross: 1, size: [0.7, 1.5], col: '#e2d4bc', a: 0.9, lit: (x, y) => Math.min(1, 0.4 + 2.2 * beam(x, y)), calm: k.calm });
  return {
    draw(ctx, p) {
      motes.draw?.(ctx, p, -1);
      dust.draw?.(ctx, p, -1);
      ctx.save();
      // the exhaust, riding the hammer up and down
      for (const e of ex) {
        const q = (((p * e.c + e.ph) % 1) + 1) % 1;
        const x = PD.x + e.s * (30 + q * 30) + Math.sin(TAU * (e.curl * p + e.ph)) * 3 * q;
        const y = CYL.y + 18 + e.dy + ram.y - q * 22 - q * q * 12;
        billow(ctx, x, y, e.r * (0.6 + 1.3 * q), 0.85 * Math.sin(Math.PI * q) ** 1.3 * (e.s < 0 ? 1 : 0.85));
      }
      // the bank rolling on
      for (const r of roll) {
        const q = (((p * r.c + r.ph) % 1) + 1) % 1;
        const x = 236 + q * 340;
        const y = crown(x) + r.dy + Math.sin(TAU * (r.bob * p + r.ph)) * 3;
        billow(ctx, x, y, r.r * (0.85 + 0.3 * Math.sin(Math.PI * q)), 0.32 * Math.sin(Math.PI * q));
      }
      ctx.restore();
    },
  };
}

registerCardScene(
  TREMOR_CARD,
  rareLive({
    loop: 5,
    at: 1,
    dur: 2.2,
    sprites: { ram: 1, flash: 1, fa: 1, fb: 1, fc: 1 },
    ambient: tremorAmbient,
    setup(k) {
      const ram = k.sprite('ram');
      const fl = k.sprite('flash');
      const sp = ['fa', 'fb', 'fc'].map((id) => k.sprite(id));
      FEET.forEach((f, i) => (sp[i].pivot = [f.x, f.y - f.hop]));
      let u0 = -1;
      let up0 = 0;
      return {
        beat(u) {
          u0 = u;
          // the lift (eased up), the hang, the drop (fast, accelerating), the slam's shudder
          const e = Math.min(1, u / LIFT);
          const up = u < LIFT ? e * e * (3 - 2 * e) : u < SLAM ? 1 - ((u - LIFT) / (SLAM - LIFT)) ** 2 : 0;
          up0 = up;
          const shake = u >= SLAM ? spring((u - SLAM) / (1 - SLAM), 5, 0.03) : 0;
          ram.y = -66 * up + 1.5 * shake;
          // the still's flash and sparks die as the hammer leaves the helmet and are back at the slam, under its live flash
          fl.alpha = u < SLAM ? Math.max(0, 1 - u / 0.08) : 1;
          // the feet: settled on the boards while the hammer is up, kicked back up at the slam (over a few frames)
          for (let i = 0; i < FEET.length; i++) {
            const f = FEET[i];
            const s = sp[i];
            const settle = u < SLAM ? Math.min(1, u / 0.25) : 1 - Math.min(1, (u - SLAM) / 0.04);
            const hop = u >= SLAM ? spring((u - SLAM - i * 0.03) / (1 - SLAM), 2, 0.08) : 0;
            s.y = f.hop * settle - f.hop * 0.3 * Math.max(0, hop);
            s.scaleY = 1 - 0.06 * settle + 0.05 * hop;
            s.scaleX = 1 + 0.04 * settle - 0.03 * hop;
          }
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the steam hissing from the ports as it lifts
          if (u < SLAM) {
            // in over the first frames, out by the drop's end
            const a = 0.5 * Math.min(1, u / 0.06) * (1 - Math.max(0, (u - LIFT) / (SLAM - LIFT)));
            for (let i = 0; i < 3; i++) {
              const t = (u * 6 + i / 3) % 1;
              const y = CYL.y + 20 - 66 * up0 - t * 14;
              glowFast(ctx, PD.x - (32 + t * 30), y, 10 + t * 14, '#dce4f4', a * (1 - t));
              glowFast(ctx, PD.x + (32 + t * 30), y, 10 + t * 14, '#dce4f4', a * (1 - t));
            }
          }
          if (u >= SLAM) {
            const t = (u - SLAM) / (1 - SLAM);
            const f = flash(t, 0.4);
            if (f > 0) {
              glowFast(ctx, PD.x, PD.strike, 130, '#dce8ff', 0.8 * f);
              glowFast(ctx, PD.x, PD.strike, 40, '#ffffff', 1 * f);
            }
            // the ring jumping out across the boards
            const r = 40 + t * 220;
            const a = (1 - t) ** 1.2;
            ctx.save();
            ctx.strokeStyle = `rgba(232,224,208,${0.7 * a})`;
            ctx.lineWidth = 4 * a + 1;
            ctx.beginPath();
            ctx.ellipse(PD.x, PD.ground + 6, r, r * 0.18, 0, Math.PI * 1.05, Math.PI * 2.95);
            ctx.stroke();
            ctx.restore();
            for (let i = 0; i < 14; i++) {
              const ang = (i / 14) * Math.PI * 2;
              if (Math.sin(ang) < -0.3) continue;
              glowFast(ctx, PD.x + Math.cos(ang) * r, PD.ground + 6 + Math.sin(ang) * r * 0.18 - 6, 14 * a + 4, '#a89888', 0.6 * a);
            }
          }
        },
      };
    },
  }),
);
