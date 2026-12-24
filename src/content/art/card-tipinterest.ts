// Tip Interest's card (Epic: a window, always moving): the goose (the Epic gate, TI2). A farmyard just after sunrise:
// the sun low on the left over misty green fields, round hay bales, a red barn on the right with its doors open, a
// fence across the yard, and the yard itself, mud and straw and puddles holding the morning sky. A big white goose sits
// on her nest in the middle, a heap of gold coins in the straw round her: her savings. She honks, wobbles, strains and
// lays: a gold coin pops out from under her tail on a spring, flips over her back with a glint and drops into the nest
// with the rest. No foot: the goose and her gold are the whole story.
//
// Far to near: the sky, the fields, the bales, the barn, the fence, the yard (pixel by pixel: the mud, its puddles
// holding the sky, the wet), the straw, the nest's back: painted once. Live: the goose (body, neck, head), the nest's
// front, the coin, the goslings, the honks, a feather, birds far off, the mist and the puddles' glints.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate, loopTurns, stillMatched } from '../../art/scene/cardLive';
import { type R, bounce, glowFast, groundShadow, lightPool, rim, solid, within } from '../../art/scene/kit';
import { cloud, horizonGlow, skyFill, sun } from '../../art/scene/sky';
import { coin, twinkle } from '../../art/scene/treasure';
import { fbm, vnoise } from '../../art/style/kit';
import { type Ctx, hashStr, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('tipinterest');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
/** A phase at t, `x` times a second moved to a whole number of times a loop (whole at LOOP): `turns` in turns,
 *  `phase` in radians. Each is the same at the still's moment as when it ran at `was` (turns a second; for a sine,
 *  loopRate's rate times TAU again: neither came round whole), so the still is as it was. */
const turns = (t: number, x: number, was: number) => stillMatched(t, loopTurns(LOOP, x), was, STILL_T);
const phase = (t: number, x: number, was: number) => stillMatched(t, loopTurns(LOOP, x) * TAU, was, STILL_T);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (x: number) => x * x * (3 - 2 * x);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** A bump: 0 outside [a, b], up to 1 and back down inside it. */
const bump = (t: number, a: number, b: number) => (t > a && t < b ? Math.sin(((t - a) / (b - a)) * Math.PI) : 0);

// ——— the yard (eye at the origin, a unit its height over the ground) ———

const F = 160;
const VX = 280;
const HZ = 140;
const sx = (u: number, z: number) => VX + (u * F) / z;
const sy = (y: number, z: number) => HZ - (y * F) / z;
/** The fence across the yard's far side (its depth), the fields beyond it. */
const FENCE_Z = 3.6;
/** The sun, low on the left. */
const SUN = { x: 62, y: 112 };

/** The puddles (in u, z): soft blobs of wet. */
const PUDS = [
  { u: -1.72, z: 1.2, ru: 0.42, rz: 0.16 },
  { u: 1.24, z: 1.16, ru: 0.5, rz: 0.16 },
  { u: -0.55, z: 2.5, ru: 0.55, rz: 0.32 },
  { u: 1.05, z: 2.9, ru: 0.4, rz: 0.3 },
];
const wetAt = (u: number, z: number) => {
  let m = 0;
  for (const p of PUDS) {
    const d = Math.hypot((u - p.u) / p.ru, (z - p.z) / p.rz);
    const edge = 1 + (fbm(u * 4, z * 4, 3, 7) - 0.5) * 0.8;
    m = Math.max(m, sat((edge - d) * 5));
  }
  return m;
};

/** The goose's nest: its centre on the ground (screen), its half width and depth. */
const NEST = { x: 352, y: 252, rx: 96, ry: 20 };

// ——— the sky and the far fields ———

const SKY: [number, string][] = [
  [0, '#4a7cc0'],
  [0.45, '#a8c4dc'],
  [0.78, '#f4dcb0'],
  [1, '#fff0c4'],
];
/** The sky's colour at a height (for the puddles to hold). */
function skyAt(y: number): [number, number, number] {
  const t = sat(y / HZ);
  for (let i = 1; i < SKY.length; i++) {
    if (t <= SKY[i][0]) {
      const k = (t - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0]);
      const a = hex(SKY[i - 1][1]);
      const b = hex(SKY[i][1]);
      return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
    }
  }
  return hex(SKY[SKY.length - 1][1]);
}
function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: HZ + 4 }, SKY, 0.04);
  sun(ctx, SUN.x, SUN.y, 13, { glow: '#ffd890', a: 0.75, bloom: 12, squash: 0.55 });
  horizonGlow(ctx, HZ, 50, '#fff0c8', 0.55, 0, W);
  cloud(ctx, r, 300, 52, 240, 26, { lit: '#ffd8b0', body: '#e8e4ec', shadow: '#a8b0c8', sunX: SUN.x, sunY: SUN.y, rim: 0.6, kind: 'stratus', soft: 0.5, a: 0.85 });
  cloud(ctx, r, 140, 30, 150, 18, { lit: '#ffd0a8', body: '#dce4f0', shadow: '#9aa8c8', sunX: SUN.x, sunY: SUN.y, rim: 0.5, kind: 'stratus', soft: 0.6, a: 0.7 });
  cloud(ctx, r, 480, 82, 170, 30, { lit: '#fff0d8', body: '#e4e0e8', shadow: '#a0a8c4', sunX: SUN.x, sunY: SUN.y, rim: 0.6, kind: 'cumulus', soft: 0.5, a: 0.8 });
}

/** Rolling fields to the horizon: far hills hazed into the sky, a hedge line with trees, nearer meadow. */
function fields(ctx: Ctx, r: R): void {
  const hill = (y0: number, amp: number, f: number, seed: number, col: string, top: string) => {
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) ctx.lineTo(x, y0 - amp * (0.6 * Math.sin(x * f + seed) + 0.4 * Math.sin(x * f * 2.3 + seed * 3)));
    ctx.lineTo(W, H);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, y0 - amp, 0, y0 + 30);
    g.addColorStop(0, top);
    g.addColorStop(1, col);
    ctx.fillStyle = g;
    ctx.fill();
  };
  hill(HZ - 10, 8, 0.012, 1, '#b8c8b0', '#c8d4c4');
  hill(HZ - 4, 7, 0.018, 4, '#90ac84', '#a8bc9c');
  // the hedge line: dark rounded trees along it, their sunward sides warm
  for (let i = 0; i < 26; i++) {
    const x = 90 + i * 18 + (r() - 0.5) * 10;
    const rad = 6 + r() * 7;
    const y = HZ + 1 - rad * 0.7;
    const g = ctx.createRadialGradient(x - rad * 0.4, y - rad * 0.4, 1, x, y, rad);
    g.addColorStop(0, '#8aa070');
    g.addColorStop(1, '#4a6448');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, TAU);
    ctx.fill();
  }
  // the near meadow up to the fence: fresh green, the low sun gilding it
  const g = ctx.createLinearGradient(0, HZ, 0, sy(-1, FENCE_Z) + 4);
  g.addColorStop(0, '#9ab878');
  g.addColorStop(1, '#6a9850');
  ctx.fillStyle = g;
  ctx.fillRect(0, HZ, W, sy(-1, FENCE_Z) + 4 - HZ);
  // rows of the field running away
  ctx.strokeStyle = rgba('#4a7040', 0.25);
  ctx.lineWidth = 1;
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo(VX + i * 6, HZ + 2);
    ctx.lineTo(VX + i * 90, sy(-1, FENCE_Z) + 4);
    ctx.stroke();
  }
  lightPool(ctx, SUN.x + 60, HZ + 10, 260, 24, '#fff0b0', 0.35, 'screen');
  // the mist lying in the hollows
  for (const [x, y, rx, a] of [
    [120, HZ + 3, 200, 0.5],
    [420, HZ + 6, 220, 0.4],
  ] as const) {
    const m = ctx.createRadialGradient(x, y, 0, x, y, rx);
    m.addColorStop(0, rgba('#fff8ec', a));
    m.addColorStop(1, rgba('#fff8ec', 0));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.08);
    ctx.translate(-x, -y);
    ctx.fillStyle = m;
    ctx.fillRect(x - rx, y - rx, rx * 2, rx * 2);
    ctx.restore();
  }
}

/** A round hay bale: its face towards us and the sun (rings of straw), its curved side going back into shade. */
function bale(ctx: Ctx, r: R, x: number, y: number, rad: number): void {
  groundShadow(ctx, x + rad * 0.8, y, rad * 1.3, rad * 0.16, 0.5, '#2a3018', 1.6);
  // the side: a drum going back and right
  const d = rad * 0.55;
  const side = (c: Ctx) => {
    c.moveTo(x, y - 2 * rad);
    c.lineTo(x + d, y - 2 * rad + 2);
    c.ellipse(x + d, y - rad + 2, rad * 0.62, rad, 0, -Math.PI / 2, Math.PI / 2);
    c.lineTo(x, y);
    c.closePath();
  };
  solid(ctx, side, { x, y: y - 2 * rad, w: d + rad * 0.62, h: 2 * rad }, 'wood', '#c8a050', { line: 1.6, texA: 0.5 });
  within(ctx, side, () => {
    ctx.strokeStyle = rgba('#7a5a20', 0.45);
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 40; i++) {
      const yy = y - 2 * rad + r() * 2 * rad;
      ctx.beginPath();
      ctx.moveTo(x + r() * d, yy);
      ctx.lineTo(x + d + rad * 0.5, yy + (r() - 0.5) * 3);
      ctx.stroke();
    }
  });
  // the face: rings of straw
  const face = (c: Ctx) => c.ellipse(x, y - rad, rad * 0.62, rad, 0, 0, TAU);
  solid(ctx, face, { x: x - rad * 0.62, y: y - 2 * rad, w: rad * 1.24, h: 2 * rad }, 'wood', '#e8c470', { line: 1.6, texA: 0.4 });
  within(ctx, face, () => {
    for (let k = 0.15; k < 1; k += 0.11) {
      ctx.strokeStyle = rgba(k % 0.22 < 0.11 ? '#9a7024' : '#fff0b8', 0.45);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x + (r() - 0.5), y - rad, rad * 0.62 * k, rad * k, 0, r() * TAU, r() * TAU + TAU * 0.85);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba('#fff4c8', 0.6);
    ctx.lineWidth = 0.7;
    for (let i = 0; i < 26; i++) {
      const a = r() * TAU;
      const rr = r();
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * rad * 0.62 * rr, y - rad + Math.sin(a) * rad * rr);
      ctx.lineTo(x + Math.cos(a + 0.4) * rad * 0.62 * rr, y - rad + Math.sin(a + 0.4) * rad * rr);
      ctx.stroke();
    }
  });
  rim(ctx, face, 0.4, 3, '#4a3a20');
  bounce(ctx, face, SUN.x, SUN.y, [x, y - rad], '#fff0c0', 0.5, 4);
  // stray wisps round its edge
  ctx.strokeStyle = '#d8b060';
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 14; i++) {
    const a = r() * TAU;
    const px = x + Math.cos(a) * rad * 0.62;
    const py = y - rad + Math.sin(a) * rad;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(a) * 5, py + Math.sin(a) * 4 + 2);
    ctx.stroke();
  }
}

/** The barn on the right: its gambrel gable end towards us and the sun, red boards, white trim, its big doors open on
 *  the dark inside and the hay in its loft, a weathervane on top. */
function barn(ctx: Ctx, r: R): void {
  const L = 404;
  const Rt = 548;
  const base = 186;
  const eave = 108;
  const mid = (L + Rt) / 2;
  const roof: [number, number][] = [
    [L - 6, eave],
    [L + 14, 74],
    [mid, 50],
    [Rt - 14, 74],
    [Rt + 6, eave],
  ];
  // the side wall going off to the right, in shade
  ctx.fillStyle = '#6a2a24';
  ctx.beginPath();
  ctx.moveTo(Rt, eave);
  ctx.lineTo(W + 2, eave - 8);
  ctx.lineTo(W + 2, base - 2);
  ctx.lineTo(Rt, base);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a2a2a';
  ctx.beginPath();
  ctx.moveTo(Rt + 6, eave);
  ctx.lineTo(W + 2, eave - 12);
  ctx.lineTo(W + 2, eave - 30);
  ctx.lineTo(Rt - 14, 74);
  ctx.closePath();
  ctx.fill();
  // the gable: red boards
  const gable = (c: Ctx) => {
    c.moveTo(L, base);
    c.lineTo(L, eave);
    c.lineTo(L + 16, 76);
    c.lineTo(mid, 54);
    c.lineTo(Rt - 16, 76);
    c.lineTo(Rt, eave);
    c.lineTo(Rt, base);
    c.closePath();
  };
  solid(ctx, gable, { x: L, y: 54, w: Rt - L, h: base - 54 }, 'wood', '#b8402e', { line: 1.8, texA: 0.35 });
  within(ctx, gable, () => {
    ctx.strokeStyle = rgba('#5a1a14', 0.4);
    ctx.lineWidth = 0.9;
    for (let x = L + 7; x < Rt; x += 7 + r() * 1.5) {
      ctx.beginPath();
      ctx.moveTo(x, 50);
      ctx.lineTo(x, base);
      ctx.stroke();
    }
    // weathering, paler where the sun has had it
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = rgba(r() < 0.5 ? '#e8a080' : '#5a1a14', 0.12);
      ctx.fillRect(L + r() * (Rt - L), 54 + r() * (base - 54), 1 + r() * 3, 4 + r() * 12);
    }
    // the low sun along its left
    const g = ctx.createLinearGradient(L, 0, Rt, 0);
    g.addColorStop(0, rgba('#ffd8a0', 0.35));
    g.addColorStop(0.5, rgba('#ffd8a0', 0));
    g.addColorStop(1, rgba('#2a0a10', 0.25));
    ctx.fillStyle = g;
    ctx.fillRect(L, 50, Rt - L, base - 50);
  });
  // the roof's edge
  ctx.strokeStyle = '#3a2a2a';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  roof.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffe0b0', 0.6);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  roof.slice(0, 3).forEach(([x, y], i) => (i ? ctx.lineTo(x, y - 2) : ctx.moveTo(x, y - 2)));
  ctx.stroke();
  // white trim at the corners and the eaves
  ctx.strokeStyle = '#f4ece0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(L + 1.5, base);
  ctx.lineTo(L + 1.5, eave);
  ctx.moveTo(Rt - 1.5, base);
  ctx.lineTo(Rt - 1.5, eave);
  ctx.moveTo(L, eave + 1);
  ctx.lineTo(Rt, eave + 1);
  ctx.stroke();
  // the loft door, open, hay in it
  const lx = mid - 14;
  const ly = 72;
  ctx.fillStyle = '#1a0e0c';
  ctx.fillRect(lx, ly, 28, 28);
  ctx.fillStyle = '#d8b050';
  ctx.beginPath();
  ctx.moveTo(lx, ly + 28);
  for (let i = 0; i <= 8; i++) ctx.lineTo(lx + i * 3.5, ly + 14 + (i % 2) * 4 + r() * 3);
  ctx.lineTo(lx + 28, ly + 28);
  ctx.fill();
  ctx.strokeStyle = '#f4ece0';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(lx, ly, 28, 28);
  // the pulley beam
  ctx.fillStyle = '#3a2a22';
  ctx.fillRect(mid - 2, 58, 4, 12);
  // the big doors: slid open on the dark inside, a white X on each
  const dy = 128;
  ctx.fillStyle = '#140a08';
  ctx.fillRect(mid - 22, dy, 44, base - dy);
  ctx.fillStyle = rgba('#d8b050', 0.5);
  ctx.fillRect(mid - 20, base - 10, 40, 10);
  for (const [x0, x1] of [
    [L + 10, mid - 22],
    [mid + 22, Rt - 10],
  ]) {
    const db = { x: x0, y: dy, w: x1 - x0, h: base - dy };
    solid(ctx, (c) => c.rect(db.x, db.y, db.w, db.h), db, 'wood', '#a83828', { line: 1.4, texA: 0.3 });
    ctx.strokeStyle = '#f4ece0';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(x0 + 1.5, dy + 1.5, x1 - x0 - 3, base - dy - 3);
    ctx.beginPath();
    ctx.moveTo(x0 + 2, dy + 2);
    ctx.lineTo(x1 - 2, base - 2);
    ctx.moveTo(x1 - 2, dy + 2);
    ctx.lineTo(x0 + 2, base - 2);
    ctx.stroke();
  }
  // the door track
  ctx.fillStyle = '#2a2a2e';
  ctx.fillRect(L + 6, dy - 4, Rt - L - 12, 3);
}

/** The weathervane's rooster on the barn's peak (live: it swings a little in the breeze). */
function vane(ctx: Ctx, t: number): void {
  const x = (404 + 548) / 2;
  const y = 50;
  ctx.strokeStyle = '#2a2a2e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 18);
  ctx.stroke();
  ctx.save();
  ctx.translate(x, y - 18);
  ctx.scale(Math.cos(Math.sin(phase(t, 1, w(1 / 3) * TAU)) * 0.5), 1);
  ctx.fillStyle = '#2a2a2e';
  ctx.beginPath();
  // the arrow and the rooster on it
  ctx.moveTo(-13, 0);
  ctx.lineTo(13, 0);
  ctx.lineTo(10, -3);
  ctx.moveTo(13, 0);
  ctx.lineTo(10, 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-8, -1);
  ctx.quadraticCurveTo(-10, -9, -6, -12);
  ctx.lineTo(-4, -8);
  ctx.quadraticCurveTo(0, -8, 3, -4);
  ctx.quadraticCurveTo(4, -12, 7, -14);
  ctx.lineTo(9, -12);
  ctx.lineTo(7, -10);
  ctx.quadraticCurveTo(8, -3, 4, -1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The fence along the yard's far side: weathered posts and two rails, their tops catching the sun. */
function fence(ctx: Ctx, r: R): void {
  const z = FENCE_Z;
  const yb = sy(-1, z);
  const post = (x: number, h: number) => {
    const b = { x: x - 3, y: yb - h, w: 6, h: h + 2 };
    solid(ctx, (c) => c.roundRect(b.x, b.y, b.w, b.h, 1.5), b, 'wood', '#8a7058', { line: 1.2, texA: 0.5 });
    ctx.fillStyle = rgba('#ffe8c0', 0.7);
    ctx.fillRect(b.x, b.y, 2, b.h * 0.8);
  };
  for (const ry of [0.62, 0.32]) {
    const y = yb - ry * (F / z) * 0.5;
    const b = { x: 0, y: y - 2.5, w: W, h: 5 };
    solid(ctx, (c) => c.rect(b.x, b.y, b.w, b.h), b, 'wood', '#9a8064', { line: 1, texA: 0.5 });
    ctx.fillStyle = rgba('#ffe8c0', 0.5);
    ctx.fillRect(0, y - 2.5, W, 1);
  }
  for (let x = 6; x < W; x += 52 + r() * 6) post(x, 30 + r() * 3);
  // grass along its foot
  for (let i = 0; i < 160; i++) {
    const x = r() * W;
    const hh = 3 + r() * 6;
    ctx.strokeStyle = r() < 0.5 ? '#5a8840' : '#8ab060';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, yb + 3);
    ctx.lineTo(x + (r() - 0.5) * 4, yb + 3 - hh);
    ctx.stroke();
  }
}

/** The yard: mud, wet and churned, straw trodden into it, its puddles holding the morning sky. Pixel by pixel. */
function yard(ctx: Ctx): void {
  const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  const y0 = Math.floor(sy(-1, FENCE_Z)) + 2;
  const PW = Math.round(W * k);
  const PH = Math.round((H - y0) * k);
  const [c, cx] = makeCanvas(PW, PH);
  const img = cx.createImageData(PW, PH);
  for (let j = 0; j < PH; j++) {
    const y = y0 + (j + 0.5) / k;
    const z = F / Math.max(0.5, y - HZ);
    const fw = z / F / k;
    // (the sky a puddle holds: what's mirrored about the horizon)
    const ref = skyAt(2 * HZ - y - 12);
    for (let i = 0; i < PW; i++) {
      const x = (i + 0.5) / k;
      const u = ((x - VX) * z) / F;
      // the mud: churned browns, drier and paler in ridges, ruts from the barn's doors
      const n = fbm(u * 2.2, z * 2.2, 4, 3) - 0.5;
      const ridge = vnoise(u * 9, z * 14, 5) - 0.5;
      const rut = Math.exp(-(((u - 0.7 - (z - 1) * 0.35) / 0.08) ** 2)) + Math.exp(-(((u - 1.2 - (z - 1) * 0.35) / 0.08) ** 2));
      const fine = sat(1 - fw * 40) * (vnoise(u * 40, z * 40, 9) - 0.5);
      let r0 = 108 + n * 50 + ridge * 22 + fine * 20 - rut * 24;
      let g0 = 82 + n * 40 + ridge * 18 + fine * 16 - rut * 20;
      let b0 = 58 + n * 30 + ridge * 12 + fine * 12 - rut * 14;
      // grass creeping in at the yard's edges and under the fence
      const grass = sat((Math.abs(u) - 2.2 + n * 1.2) * 2) * 0.7 + sat((z - 3.1) * 3 + n);
      if (grass > 0) {
        const gn = vnoise(u * 30, z * 30, 2);
        r0 = lerp(r0, 92 + gn * 40, sat(grass));
        g0 = lerp(g0, 128 + gn * 40, sat(grass));
        b0 = lerp(b0, 60 + gn * 20, sat(grass));
      }
      // damp: darker
      const damp = sat((fbm(u * 1.4 + 5, z * 1.4, 3, 11) - 0.45) * 3);
      r0 *= 1 - damp * 0.25;
      g0 *= 1 - damp * 0.25;
      b0 *= 1 - damp * 0.22;
      // the low sun raking across it from the left: warm on the near sides of ridges
      const sunLit = 1 + ridge * 0.3 + Math.exp(-(((x - SUN.x) / 300) ** 2)) * 0.12;
      r0 *= sunLit * 1.06;
      g0 *= sunLit;
      b0 *= sunLit * 0.92;
      // the puddles: the sky in them, darkened by the mud under, a ripple of noise, a bright lip
      const wet = wetAt(u, z);
      if (wet > 0) {
        const rip = (vnoise(u * 18, z * 30, 13) - 0.5) * 0.12;
        const dk = 0.78 + rip;
        const lip = wet * (1 - wet) * 4;
        r0 = lerp(r0, ref[0] * dk, wet) + lip * 30;
        g0 = lerp(g0, ref[1] * dk, wet) + lip * 26;
        b0 = lerp(b0, ref[2] * dk, wet) + lip * 18;
      }
      const q = (j * PW + i) * 4;
      img.data[q] = r0;
      img.data[q + 1] = g0;
      img.data[q + 2] = b0;
      img.data[q + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.drawImage(c, 0, y0, W, H - y0);
  // the low sun lying along the yard
  lightPool(ctx, SUN.x + 120, sy(-1, 2.6), 300, 30, '#ffe8b0', 0.18, 'screen');
}

/** Straw trodden into the mud, thicker round the nest; the goose's tracks to it; a few pebbles. */
function litter(ctx: Ctx, r: R): void {
  // straw
  for (let i = 0; i < 520; i++) {
    const near = i < 260;
    const a = r() * TAU;
    const d = near ? Math.sqrt(r()) * 1.6 : r() * 3;
    const x = near ? NEST.x + Math.cos(a) * NEST.rx * d * 1.1 : r() * W;
    const y = near ? NEST.y + 6 + Math.sin(a) * NEST.ry * d * 1.6 : lerp(sy(-1, 3.2), H, r() ** 0.7);
    if (y < sy(-1, 3.4) || y > H) continue;
    const z = F / (y - HZ);
    const len = (10 / z) * (0.6 + r() * 0.8);
    const an = (r() - 0.5) * 1.2 + (r() < 0.5 ? 0 : Math.PI);
    ctx.strokeStyle = mix('#c8a050', '#f4d890', r());
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = Math.max(0.6, 1.4 / z);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(an) * len, y + Math.sin(an) * len * 0.35);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // the goose's tracks, coming in from the right
  for (let i = 0; i < 7; i++) {
    const z = 2.4 - i * 0.18;
    const u = 1.9 - i * 0.22 + (i % 2) * 0.09;
    const x = sx(u, z);
    const y = sy(-1, z);
    const s = 6 / z;
    ctx.fillStyle = rgba('#3a2818', 0.55);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.4);
    ctx.rotate(-1.9);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-s * 0.9, -s);
    ctx.quadraticCurveTo(0, -s * 0.7, s * 0.9, -s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // pebbles
  for (let i = 0; i < 22; i++) {
    const y = lerp(sy(-1, 3), H, r());
    const x = r() * W;
    const z = F / (y - HZ);
    const rad = (0.025 + r() * 0.03) * (F / z);
    if (rad < 0.8) continue;
    const g = ctx.createRadialGradient(x - rad * 0.4, y - rad * 0.5, 0, x, y, rad);
    g.addColorStop(0, '#d8d0c4');
    g.addColorStop(1, '#6a6058');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rad, rad * 0.6, 0, 0, TAU);
    ctx.fill();
  }
}

/** The nest's back half, behind the goose: a heaped ring of straw. */
function nestBack(ctx: Ctx, r: R): void {
  const { x, y, rx, ry } = NEST;
  groundShadow(ctx, x + 24, y + 6, rx * 1.15, ry * 0.9, 0.55, '#2a1a10', 1.2);
  ctx.fillStyle = '#8a6a30';
  ctx.beginPath();
  ctx.ellipse(x, y - 8, rx, ry + 8, 0, Math.PI, TAU);
  ctx.lineTo(x + rx, y);
  ctx.lineTo(x - rx, y);
  ctx.fill();
  straw(ctx, r, x, y - 12, rx, ry, Math.PI, TAU, 260);
}

/** Straw strands heaped along an ellipse's arc (a0 to a1). */
function straw(ctx: Ctx, r: R, x: number, y: number, rx: number, ry: number, a0: number, a1: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = lerp(a0, a1, r());
    const d = 0.82 + r() * 0.3;
    const px = x + Math.cos(a) * rx * d;
    const py = y + Math.sin(a) * ry * d - r() * 12;
    const an = a + Math.PI / 2 + (r() - 0.5) * 1.6;
    const len = 6 + r() * 10;
    const lit = sat(0.5 - Math.cos(a) * 0.4 + (r() - 0.5) * 0.5);
    ctx.strokeStyle = mix('#8a6424', '#ffe8a8', lit);
    ctx.lineWidth = 1 + r() * 0.8;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + Math.cos(an) * len * 0.5, py + Math.sin(an) * len * 0.3 - 2, px + Math.cos(an) * len, py + Math.sin(an) * len * 0.5);
    ctx.stroke();
  }
}

/** A galvanised pail tipped on its side at the right, grain spilled from it. */
function pail(ctx: Ctx, r: R): void {
  const x = 492;
  const y = 274;
  groundShadow(ctx, x + 14, y + 2, 34, 6, 0.55, '#2a1a10', 1.4);
  // the grain spilled
  for (let i = 0; i < 120; i++) {
    const a = r() * Math.PI;
    const d = r() ** 0.6 * 30;
    ctx.fillStyle = mix('#c89838', '#ffe8a0', r());
    ctx.fillRect(x - 30 - Math.cos(a) * d * 0.7, y - 2 + Math.sin(a) * d * 0.18, 1.6, 1.2);
  }
  // its body: a tapered drum lying on its side, mouth towards the left
  const body = (c: Ctx) => {
    c.moveTo(x - 24, y - 26);
    c.lineTo(x + 18, y - 21);
    c.ellipse(x + 18, y - 11, 5, 10, 0, -Math.PI / 2, Math.PI / 2);
    c.lineTo(x - 24, y + 2);
    c.closePath();
  };
  solid(ctx, body, { x: x - 24, y: y - 26, w: 47, h: 28 }, 'chrome', '#a8b0b8', { line: 1.4 });
  within(ctx, body, () => {
    ctx.strokeStyle = rgba('#5a6068', 0.6);
    ctx.lineWidth = 1;
    for (const k of [0.3, 0.6]) {
      ctx.beginPath();
      ctx.ellipse(lerp(x - 24, x + 18, k), y - 12, 6, lerp(14, 10, k), 0, 0, TAU);
      ctx.stroke();
    }
  });
  // its mouth: the dark inside, grain at its lip
  solid(ctx, (c) => c.ellipse(x - 24, y - 12, 7, 14, 0, 0, TAU), { x: x - 31, y: y - 26, w: 14, h: 28 }, 'chrome', '#c8d0d8', { line: 1.4 });
  ctx.fillStyle = '#2a2a30';
  ctx.beginPath();
  ctx.ellipse(x - 23, y - 12, 4.6, 11, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#d8a848';
  ctx.beginPath();
  ctx.ellipse(x - 23, y - 4, 4, 4, 0, 0, TAU);
  ctx.fill();
  // the handle
  ctx.strokeStyle = '#6a7078';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x - 4, y - 24, 14, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  fields(ctx, r);
  bale(ctx, r, 64, sy(-1, 6.2) + 1, 15);
  bale(ctx, r, 18, sy(-1, 4.6) + 1, 22);
  barn(ctx, r);
  fence(ctx, r);
  yard(ctx);
  litter(ctx, r);
  pail(ctx, r);
  nestBack(ctx, r);
}

// ——— the goose ———

/** The goose's body, painted once (local: its belly's bottom middle at 0,0; it faces left). */
const BODY_BOX = { x: -104, y: -112, w: 214, h: 128 };
const bodyPath = (c: Ctx) => {
  c.moveTo(-42, -86);
  c.bezierCurveTo(-78, -80, -92, -34, -62, -6);
  c.bezierCurveTo(-34, 6, 40, 6, 64, -12);
  c.bezierCurveTo(80, -26, 94, -56, 100, -82);
  c.bezierCurveTo(84, -76, 64, -74, 48, -80);
  c.bezierCurveTo(16, -98, -16, -100, -42, -86);
  c.closePath();
};
const wingPath = (c: Ctx) => {
  c.moveTo(-34, -66);
  c.bezierCurveTo(-10, -84, 50, -82, 92, -74);
  c.bezierCurveTo(80, -56, 54, -30, 20, -24);
  c.bezierCurveTo(-8, -22, -32, -38, -34, -66);
  c.closePath();
};

function paintBody(ctx: Ctx, r: R): void {
  solid(ctx, bodyPath, { x: -96, y: -100, w: 198, h: 108 }, 'plush', '#f6f2ec', { line: 2.2, texA: 0.3 });
  within(ctx, bodyPath, () => {
    // the cool shade under her and round the back, the morning's warm light on her breast and back
    const g = ctx.createLinearGradient(-60, -100, 20, 10);
    g.addColorStop(0, rgba('#fff0d0', 0.4));
    g.addColorStop(0.5, rgba('#ffffff', 0));
    g.addColorStop(1, rgba('#7a7aa8', 0.35));
    ctx.fillStyle = g;
    ctx.fillRect(-100, -110, 210, 130);
    // the scallops of feathers on her breast
    ctx.strokeStyle = rgba('#a8a0b8', 0.4);
    ctx.lineWidth = 0.9;
    for (let row = 0; row < 6; row++) {
      for (let i = 0; i < 5; i++) {
        const x = -76 + i * 8 + row * 3 + r() * 2;
        const y = -70 + row * 10;
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
    }
  });
  // the wing folded along her side: rows of feathers, the long grey primaries at its tip
  solid(ctx, wingPath, { x: -34, y: -84, w: 126, h: 62 }, 'plush', '#eeeae4', { line: 1.6, texA: 0.25 });
  within(ctx, wingPath, () => {
    // its form: the sun along its top, its underside in shade
    const g = ctx.createLinearGradient(0, -82, 0, -22);
    g.addColorStop(0, rgba('#fff0d0', 0.5));
    g.addColorStop(0.35, rgba('#ffffff', 0));
    g.addColorStop(1, rgba('#6a6a98', 0.45));
    ctx.fillStyle = g;
    ctx.fillRect(-40, -90, 140, 72);
    // the coverts: scallops
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 6 - row; i++) {
        const x = -20 + i * 15 + row * 10;
        const y = -62 + row * 12 + i * 1.5;
        ctx.fillStyle = rgba('#ffffff', 0.35);
        ctx.strokeStyle = rgba('#9890a8', 0.55);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(x, y, 9, 7, 0.2, 0.1, Math.PI - 0.1);
        ctx.fill();
        ctx.stroke();
      }
    }
    // the primaries: long feathers lying back to the tail
    for (let i = 0; i < 5; i++) {
      const y = -66 + i * 7;
      ctx.fillStyle = mix('#d8d4dc', '#b8b4c4', i / 5);
      ctx.strokeStyle = rgba('#6a6478', 0.7);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(30 + i * 4, y + 4);
      ctx.quadraticCurveTo(64, y - 6 + i * 2, 94 - i * 4, y - 8 + i * 6);
      ctx.quadraticCurveTo(66, y + 8, 30 + i * 4, y + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  });
  bounce(ctx, wingPath, -260, -120, [20, -60], '#ffd8a0', 0.6, 5);
  bounce(ctx, bodyPath, -260, -120, [-40, -60], '#ffd8a0', 0.85, 7);
  within(ctx, bodyPath, () => {
    // the form: the shade gathering under her breast and belly, where the straw meets her
    const g = ctx.createLinearGradient(0, -60, 0, 6);
    g.addColorStop(0, rgba('#6a6a98', 0));
    g.addColorStop(0.7, rgba('#6a6a98', 0.3));
    g.addColorStop(1, rgba('#3a3050', 0.55));
    ctx.fillStyle = g;
    ctx.fillRect(-100, -60, 210, 70);
  });
  rim(ctx, bodyPath, 0.45, 5, '#8a90c0');
  // her tail feathers: a short fan at the tip
  ctx.strokeStyle = rgba('#8a8498', 0.8);
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(84 + i * 3, -76 + i * 4);
    ctx.lineTo(98 + i, -80 + i * 6);
    ctx.stroke();
  }
}

/** Her head's hard parts, painted once a mood (local: the head's frame, where its centreline leaves the neck at 0,0;
 *  facing left): the bill, the eye and the brow. The head itself (the skull, the cheeks) isn't here: it's
 *  the top of her neck's one outline (neckHead), so the neck runs on into it with no seam (Tron, 2026-12-22). `mood` 0
 *  at rest, 1 honking (beak wide, eye wide), 2 straining (eye squeezed shut). */
function paintHead(ctx: Ctx, mood: 0 | 1 | 2): void {
  const open = mood === 1 ? 1 : 0;
  // the bill, side on (Tron, 2026-12-22: one wedge, nothing of its far side): the upper mandible deep, a nostril in
  // it and the dark nail at its tip; the lower one thin beneath it; one gape line between. Shut, it's one shape with
  // the gape inked across it; open (a honk), the two mandibles part from the gape's corner at the face, the sky
  // showing between them and the tongue lying in the lower one.
  const o = open;
  // (the bill sits high on the face, as a goose's does: its top runs on from the forehead at the eye's height, the gape's
  // corner a little ahead of and below the eye; drawn BY units up from where it was, its base running back into the
  // face, where the feathers' edge hides it)
  ctx.save();
  ctx.translate(0, BY);
  const upperTop = (c: Ctx) => {
    c.moveTo(-11, -13);
    c.quadraticCurveTo(-31, -14 - o * 5, -44, -5 - o * 9);
    c.quadraticCurveTo(-47.5, -2 - o * 9, -43, -1 - o * 8);
  };
  const lowerBottom = (c: Ctx) => {
    c.lineTo(-39, 2.5 + o * 7);
    c.quadraticCurveTo(-28, 5 + o * 4, -11, 4.5);
  };
  if (!open) {
    const bill = (c: Ctx) => {
      upperTop(c);
      c.quadraticCurveTo(-42, 1.5, -39, 2.2);
      lowerBottom(c);
      c.lineTo(-11, -13);
      c.closePath();
    };
    solid(ctx, bill, { x: -48, y: -16, w: 34, h: 22 }, 'plastic', '#ff9a34', { line: 1.6 });
    within(ctx, bill, () => {
      // the lower mandible a shade deeper, under the gape
      ctx.fillStyle = rgba('#c05a14', 0.35);
      ctx.beginPath();
      ctx.moveTo(-11, -0.5);
      ctx.quadraticCurveTo(-30, -0.5, -44, -0.5);
      ctx.lineTo(-44, 8);
      ctx.lineTo(-11, 8);
      ctx.closePath();
      ctx.fill();
    });
  } else {
    const upper = (c: Ctx) => {
      upperTop(c);
      c.quadraticCurveTo(-30, -4, -11, -0.5);
      c.lineTo(-11, -13);
      c.closePath();
    };
    const lower = (c: Ctx) => {
      c.moveTo(-11, -0.5);
      c.quadraticCurveTo(-30, 1, -41, 6.5);
      c.quadraticCurveTo(-42, 8.5, -39, 9.5);
      lowerBottom(c);
      c.closePath();
    };
    solid(ctx, lower, { x: -43, y: -1, w: 28, h: 13 }, 'plastic', '#f08a2a', { line: 1.4 });
    // the tongue lying along the lower mandible
    within(ctx, lower, () => {
      ctx.fillStyle = '#e8707a';
      ctx.beginPath();
      ctx.moveTo(-18, 0.5);
      ctx.quadraticCurveTo(-27, 1, -34, 4.5);
      ctx.quadraticCurveTo(-27, 4.5, -18, 3);
      ctx.closePath();
      ctx.fill();
    });
    solid(ctx, upper, { x: -48, y: -25, w: 34, h: 25 }, 'plastic', '#ff9a34', { line: 1.6 });
  }
  // the ridge's shine
  ctx.fillStyle = '#ffe0a0';
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.ellipse(-28, -10.5 - o * 3, 8, 1.3, -0.08 - o * 0.2, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (!open) {
    // the gape: one line from the face nearly to the nail, a little hooked down at the corner
    ctx.strokeStyle = rgba('#5a2a14', 0.9);
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-41, -0.6);
    ctx.quadraticCurveTo(-28, -0.8, -14, -0.4);
    ctx.quadraticCurveTo(-12.5, 0, -12, 1.2);
    ctx.stroke();
  }
  // the nail at the tip and the nostril
  ctx.fillStyle = '#3a2420';
  ctx.beginPath();
  ctx.ellipse(-44.5, -4 - o * 8.5, 2.2, 2.4, 0.3, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-25, -8.5 - o * 2.5, 2.4, 1, -0.15 - o * 0.2, 0, TAU);
  ctx.fill();
  ctx.restore();
  // where the bill meets the face: the feathers' one curved edge, down from the forehead round the upper bill's base to
  // the gape's corner, then forward under the lower bill as the chin; the face's white laid over the bill's base behind
  // it (fading into the face, which is the neck's one outline under it), a little shade on the bill along the edge
  const fl: [number, number][] = [
    [-16.9, BY - 13.4],
    [-14.6, BY - 9.5],
    [-13, BY - 5],
    [-12.3, BY - 0.4],
    // (on down past the gape's corner, behind the lower bill's base: it's tucked into the face under the upper one's)
    [-12.4, BY + 5.5],
  ];
  const face = ctx.createLinearGradient(-13, 0, -6, 0);
  face.addColorStop(0, '#f7f1e6');
  face.addColorStop(0.7, '#f6f2ec');
  face.addColorStop(1, rgba('#f6f2ec', 0));
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.moveTo(fl[0][0], fl[0][1] - 1.5);
  ctx.bezierCurveTo(fl[1][0], fl[1][1], fl[2][0], fl[2][1], fl[3][0], fl[3][1]);
  ctx.lineTo(fl[4][0], fl[4][1]);
  ctx.lineTo(-5, BY + 6);
  ctx.lineTo(-5, BY - 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#8a4416', 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(fl[0][0] - 0.8, fl[0][1] + 0.4);
  ctx.bezierCurveTo(fl[1][0] - 0.8, fl[1][1], fl[2][0] - 0.8, fl[2][1], fl[3][0] - 0.8, fl[3][1]);
  ctx.stroke();
  // the chin: the throat's feathers running forward under the lower bill, its underside flowing on into the head's
  // outline (no step); its top the lower bill's underside, which it tucks in under
  const under = (sx: number): [number, number] => {
    // (the lower bill's underside: lowerBottom's curve, in the head's frame)
    const ax = -39;
    const ay = 2.5 + o * 7 + BY;
    const cx = -28;
    const cy = 5 + o * 4 + BY;
    const bx = -11;
    const by = 4.5 + BY;
    const m = 1 - sx;
    return [m * m * ax + 2 * m * sx * cx + sx * sx * bx, m * m * ay + 2 * m * sx * cy + sx * sx * by];
  };
  const S0 = 0.6;
  const tip = under(S0);
  const chin = new Path2D();
  chin.moveTo(-11.4, 12);
  chin.quadraticCurveTo(-14, tip[1] + 5, tip[0], tip[1] + 0.6);
  for (let i = 1; i <= 8; i++) chin.lineTo(...under(S0 + ((1 - S0) * i) / 8));
  chin.lineTo(-8, BY + 4);
  chin.lineTo(-8, 12);
  chin.closePath();
  ctx.fillStyle = '#f3ede4';
  ctx.fill(chin);
  ctx.strokeStyle = '#4a4458';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11.4, 12);
  ctx.quadraticCurveTo(-14, tip[1] + 5, tip[0], tip[1] + 0.6);
  ctx.stroke();
  // (the lower bill's shade on the chin under it)
  ctx.strokeStyle = rgba('#8a88b0', 0.4);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i <= 8; i++) {
    const [x, y] = under(S0 + ((1 - S0) * i) / 8);
    if (i) ctx.lineTo(x, y + 1.2);
    else ctx.moveTo(x, y + 1.2);
  }
  ctx.stroke();
  // the eye
  if (mood === 2) {
    ctx.strokeStyle = '#1a1418';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    // (squeezed shut: a chevron pointing forward, towards the bill, as a shut eye on a left-facing head does)
    ctx.moveTo(-1, -26);
    ctx.lineTo(-7, -22);
    ctx.lineTo(-1, -18);
    ctx.stroke();
  } else {
    const er = mood === 1 ? 5 : 4.2;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-3, -22, er + 1.6, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#3a3040';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#1a1418';
    ctx.beginPath();
    ctx.arc(-4, -22, er, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-5.6, -23.8, 1.6, 0, TAU);
    ctx.fill();
    // her brow: cross when she honks
    ctx.strokeStyle = '#4a4050';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (mood === 1) {
      ctx.moveTo(-10, -32);
      ctx.lineTo(2, -28);
    } else {
      ctx.moveTo(-9, -30);
      ctx.quadraticCurveTo(-3, -32, 2, -30);
    }
    ctx.stroke();
  }
}

/** The nest's front half, over her belly: straw heaped, her gold coins in it. */
function paintNestFront(ctx: Ctx, r: R): void {
  // (local: the nest's centre at 0,0)
  const { rx, ry } = NEST;
  ctx.fillStyle = '#7a5a24';
  ctx.beginPath();
  ctx.ellipse(0, -6, rx, ry + 4, 0, 0, Math.PI);
  ctx.lineTo(-rx, -16);
  ctx.quadraticCurveTo(0, -4, rx, -16);
  ctx.closePath();
  ctx.fill();
  // the coins in it, along its lip and spilling out at the front
  const slots: [number, number, number, number][] = [];
  for (let i = 0; i < 9; i++) {
    const a = lerp(0.2, Math.PI - 0.2, i / 8) + (r() - 0.5) * 0.12;
    slots.push([-Math.cos(a) * rx * 0.84, Math.sin(a) * ry * 0.3 - 14 - r() * 4, 9 + r() * 5, 0.5 + r() * 0.8]);
  }
  // (heaped up at the front left, where she's been laying)
  for (let i = 0; i < 7; i++) {
    const hx = -rx * 0.5 + (i / 6 - 0.5) * rx * 0.6 + (r() - 0.5) * 6;
    const hh = 1 - Math.abs(hx + rx * 0.5) / (rx * 0.35);
    slots.push([hx, -18 - hh * 14 - r() * 3, 9.5 + r() * 5, 0.4 + r() * 0.9]);
  }
  straw(ctx, r, 0, -6, rx, ry, 0, Math.PI, 220);
  // (each coin's lie drawn as before, in the same order)
  const lie = slots.sort((a, b) => a[1] - b[1]).map(() => (r() - 0.5) * 0.8);
  // its crest: coins tumbled on top, an irregular, rounded top (the heap's middle at x -48): two leaning up on edge
  // against the others, one lying across two, one slid partway down each flank (each [x, y, radius, turn, rot])
  const crest: [number, number, number, number, number][] = [
    [-55, -38, 10.5, 0.32, -0.55],
    [-40, -40, 9, 0.55, 0.42],
    [-47, -34, 11.5, 1.18, -0.3],
    [-30, -31, 10, 0.95, 0.5],
    [-67, -29, 9.5, 0.8, -0.7],
  ];
  const all = [...slots.map(([x, y, rad, turn], i) => [x, y, rad, turn, lie[i], false] as const), ...crest.map(([x, y, rad, turn, rot]) => [x, y, rad, turn, rot, true] as const)];
  // (back to front: the higher coins first, so the ones in front lie over their lower edges)
  for (const [x, y, rad, turn, rot, top] of all.sort((a, b) => a[1] - b[1])) {
    if (top) {
      // a soft shade where a crest coin rests on the coins under it
      ctx.fillStyle = rgba('#5a3004', 0.35);
      ctx.beginPath();
      ctx.ellipse(x + 1, y + rad * Math.cos(turn) * 0.6 + 2, rad * 0.9, Math.max(1.5, rad * Math.cos(turn) * 0.5), rot * 0.5, 0, TAU);
      ctx.fill();
    }
    coin(ctx, x, y, rad, { turn, rot, glint: 0.8 });
  }
  straw(ctx, r, 0, -2, rx * 1.02, ry, 0.1, Math.PI - 0.1, 90);
}

// ——— the parts ———

interface Parts {
  body: HTMLCanvasElement;
  heads: HTMLCanvasElement[];
  nest: HTMLCanvasElement;
  gosling: HTMLCanvasElement;
}
/** Where each sprite's origin sits in its canvas. */
const HEAD_O = { x: 52, y: 42, w: 74, h: 56 };
/** How far up the bill sits from where it was first drawn (head units): its top on from the forehead at the eye. */
const BY = -8;
/** (the nest's canvas runs 64 units up from its centre: the heap of coins at its front left, and the coins tumbling at
 *  its crest, stand up to about 58; Tron's note, 2026-12-22: at 34 the canvas's top edge cut the heap flat) */
const NEST_O = { x: NEST.rx + 12, y: 64, w: NEST.rx * 2 + 24, h: 64 + NEST.ry + 22 };
const GOS_O = { x: 18, y: 26, w: 36, h: 30 };

/** A gosling: a ball of yellow fluff, a stubby beak (local: its feet at 0,0, facing left). */
function paintGosling(ctx: Ctx): void {
  groundShadow(ctx, 4, 0, 12, 2.4, 0.5, '#2a1a10');
  const body = (c: Ctx) => c.ellipse(1, -9, 13, 9, 0.1, 0, TAU);
  solid(ctx, body, { x: -12, y: -18, w: 26, h: 18 }, 'plush', '#ffd84a', { line: 1.4, texA: 0.5 });
  const head = (c: Ctx) => c.arc(-8, -18, 7, 0, TAU);
  solid(ctx, head, { x: -15, y: -25, w: 14, h: 14 }, 'plush', '#ffe060', { line: 1.4, texA: 0.5 });
  ctx.fillStyle = '#e8801a';
  ctx.beginPath();
  ctx.moveTo(-14, -19);
  ctx.lineTo(-20, -17);
  ctx.lineTo(-14, -15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a1418';
  ctx.beginPath();
  ctx.arc(-10, -20, 1.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.9);
  ctx.beginPath();
  ctx.arc(-10.5, -20.6, 0.5, 0, TAU);
  ctx.fill();
  // its little wing nub
  ctx.strokeStyle = rgba('#c89a20', 0.8);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(4, -10, 5, -0.4, 1.6);
  ctx.stroke();
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const r = rng(hashStr('tipinterest:goose'));
  const [body, bx] = makeCanvas(BODY_BOX.w, BODY_BOX.h);
  bx.translate(-BODY_BOX.x, -BODY_BOX.y);
  paintBody(bx, r);
  yield;
  const heads: HTMLCanvasElement[] = [];
  for (const mood of [0, 1, 2] as const) {
    const [hc, hx] = makeCanvas(HEAD_O.w, HEAD_O.h);
    hx.translate(HEAD_O.x, HEAD_O.y);
    paintHead(hx, mood);
    heads.push(hc);
    yield;
  }
  const [nest, nx] = makeCanvas(NEST_O.w, NEST_O.h);
  nx.translate(NEST_O.x, NEST_O.y);
  paintNestFront(nx, rng(hashStr('tipinterest:nest')));
  yield;
  const [gosling, gx] = makeCanvas(GOS_O.w, GOS_O.h);
  gx.translate(GOS_O.x, GOS_O.y);
  paintGosling(gx);
  return (partsC.v = { body, heads, nest, gosling });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the beat ———
// 0.6–1.5 she honks (twice), 1.5–2.4 she wobbles, 2.4–2.95 she strains up, 2.95 the coin pops, flies over her back
// (its glint at the top, about 3.35), drops into the nest at 3.9; she settles, proud.

const STRAIN = 2.4;
const POP = 2.95;
const LAND = 3.9;

interface GoosePose {
  /** The body's rise (px), squash (sy), tilt (rad). */
  rise: number;
  sy: number;
  tilt: number;
  /** The head's place from the neck's base, its tilt, its mood. */
  hx: number;
  hy: number;
  ha: number;
  mood: 0 | 1 | 2;
}

function goosePose(t: number): GoosePose {
  // at rest: a slow look about, a bob
  const look = Math.sin(phase(t, 1, w(1 / 6) * TAU));
  let hx = -14 + look * 4;
  let hy = -90 + Math.sin(phase(t, 1, w(1 / 2) * TAU)) * 2;
  let ha = look * 0.08;
  let rise = 0;
  // (her breathing: a slow swell of her body all through the loop, so she's never quite still)
  let sy = 1 + 0.02 * Math.sin(phase(t, 3, w(0.5) * TAU));
  let tilt = 0;
  let mood: 0 | 1 | 2 = 0;
  // the honks: up and forward, beak wide
  for (const h0 of [0.65, 1.1]) {
    const k = bump(t, h0, h0 + 0.42);
    if (k > 0) {
      hx = lerp(hx, -30, k);
      hy = lerp(hy, -122, k);
      ha = lerp(ha, -0.45, k);
      sy = 1 + 0.04 * k;
      if (k > 0.3) mood = 1;
    }
  }
  // the wobble: side to side, her tail wagging
  const wb = bump(t, 1.55, STRAIN);
  if (wb > 0) {
    tilt = Math.sin((t - 1.55) * 22) * 0.06 * wb;
    hx += Math.sin((t - 1.55) * 22 + 1) * 5 * wb;
  }
  // the strain: up off the nest, neck down and tense, eyes squeezed
  const st = t > STRAIN && t < POP + 0.25 ? ease(sat((t - STRAIN) / 0.45)) * (1 - ease(sat((t - POP) / 0.25))) : 0;
  if (st > 0) {
    rise = 14 * st;
    sy = lerp(sy, 1.06, st);
    hx = lerp(hx, -24, st);
    hy = lerp(hy, -88, st);
    ha = lerp(ha, 0.2, st);
    tilt += Math.sin(t * 60) * 0.012 * st - 0.07 * st;
    if (st > 0.3) mood = 2;
  }
  // the drop back down: a squash, then proud, chest out, while the gold flies and lands
  const dn = bump(t, POP, POP + 0.35);
  if (dn > 0) sy -= 0.08 * dn;
  const pr = bump(t, POP + 0.2, 5.0);
  if (pr > 0) {
    hx = lerp(hx, -6, pr);
    hy = lerp(hy, -108, pr);
    ha = lerp(ha, -0.15, pr);
    // (she watches it go over)
    const watch = bump(t, POP + 0.1, LAND + 0.2);
    ha += watch * 0.3 * Math.sin(((t - POP) / (LAND - POP)) * Math.PI - 0.5);
  }
  // a bow: her neck arched forward and down over the nest to admire her gold, the head carried on the neck's line,
  // the bill tipped gently down (Tron, 2026-12-22: the neck bends, the head never hinges at a kink; it was a preen
  // with the head cranked down at the skull), and a little nod as she looks
  const pn = ease(bump(t, 4.75, 5.95));
  if (pn > 0) {
    hx = lerp(hx, -34, pn);
    hy = lerp(hy, -66, pn);
    ha = lerp(ha, -0.42 + Math.sin((t - 4.75) * 7) * 0.04 * pn, pn);
  }
  return { rise, sy, tilt, hx, hy, ha, mood };
}

/** The coin's flight: from under her tail up over her back, a glint at the top, and down into the nest's front. */
function coinAt(t: number): { x: number; y: number; turn: number; sq: number; a: number } | null {
  const d = t - POP;
  if (d < 0 || d > LAND - POP) return null;
  const k = d / (LAND - POP);
  const x0 = NEST.x + 92;
  const y0 = NEST.y - 30;
  const x1 = NEST.x - 50;
  const y1 = NEST.y - 26;
  // (a high arc: up to about y 70)
  const x = lerp(x0, x1, ease(k) * 0.3 + k * 0.7);
  const y = lerp(y0, y1, k) - 152 * Math.sin(Math.PI * k) ** 0.6;
  // springy: stretched as it shoots out, round at the top
  const sq = 1 + 0.5 * Math.max(0, 1 - k * 6);
  return { x, y, turn: 0.3 + 0.9 * Math.abs(Math.sin(d * 5)), sq, a: 1 };
}

// ——— live ———

function honks(ctx: Ctx, t: number, hx: number, hy: number): void {
  for (const h0 of [0.65, 1.1]) {
    const d = t - h0 - 0.1;
    if (d < 0 || d > 0.55) continue;
    const k = d / 0.55;
    ctx.strokeStyle = rgba('#5a4a3a', 0.8 * (1 - k));
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const rr = 10 + k * 34 + i * 8;
      ctx.beginPath();
      ctx.arc(hx - 40, hy - 14, rr, Math.PI * 0.95, Math.PI * 1.35);
      ctx.stroke();
    }
  }
}

function goose(ctx: Ctx, P: Parts, t: number): { hx: number; hy: number } {
  const g = goosePose(t);
  const ox = NEST.x + 6;
  const oy = NEST.y - 6 - g.rise;
  // her body
  ctx.save();
  ctx.translate(ox, oy);
  ctx.rotate(g.tilt);
  ctx.scale(2 - g.sy, g.sy);
  ctx.drawImage(P.body, BODY_BOX.x, BODY_BOX.y);
  ctx.restore();
  // the neck's base, carried by the body
  const bx = ox + (-50 * Math.cos(g.tilt) + 62 * g.sy * Math.sin(g.tilt)) * (2 - g.sy);
  const by = oy + (-50 * Math.sin(g.tilt) - 62 * g.sy * Math.cos(g.tilt));
  const hx = bx + g.hx;
  const hy = by + g.hy;
  // her neck and head: ONE outline round one spline centreline (Tron, 2026-12-22: no head stuck on a neck), offset
  // either side by a width that's thick at the body, thins up the neck and swells again into the skull, closed round
  // the crown; filled, shaded and inked as one form, so it bends through the beat without a seam. The centreline: a
  // cubic up the neck, arriving along the head's own axis, then straight on up the head's axis to the skull's middle.
  const HS = 1.25;
  const ca = Math.cos(g.ha);
  const sa = Math.sin(g.ha);
  const inHead = (lx: number, ly: number): [number, number] => [hx + HS * (lx * ca - ly * sa), hy + HS * (lx * sa + ly * ca)];
  const p0: [number, number] = [bx + 6, by + 6];
  const p1: [number, number] = [bx - 30, by - 22];
  // (the neck reaches the skull from its back-underside: its last stretch comes up from behind and below the head)
  const p2 = inHead(22, 36);
  const p3 = inHead(2, 8);
  const NN = 16;
  const NH = 8;
  /** The centreline's points and the half width at each. */
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= NN; i++) {
    const t1 = i / NN;
    const m = 1 - t1;
    const x = m * m * m * p0[0] + 3 * m * m * t1 * p1[0] + 3 * m * t1 * t1 * p2[0] + t1 * t1 * t1 * p3[0];
    const y = m * m * m * p0[1] + 3 * m * m * t1 * p1[1] + 3 * m * t1 * t1 * p2[1] + t1 * t1 * t1 * p3[1];
    // (thickest at the breast, thinnest a little under the head, widening again into the throat and the back of the
    // skull)
    pts.push([x, y, 8.5 * HS + (27 - 8.5 * HS) * (1 - t1) ** 1.4 + 5.5 * HS * ease(sat((t1 - 0.62) / 0.38))]);
  }
  // up the head: from the throat (local y 8) to the skull's middle (y -22), swelling from the neck's width to the
  // skull's (the cheeks fullest a little under the eye)
  for (let i = 1; i <= NH; i++) {
    const k = i / NH;
    const [x, y] = inHead(1, lerp(8, -22, k));
    pts.push([x, y, HS * lerp(14, 18, ease(sat(k * 1.2)))]);
  }
  const n = pts.length - 1;
  // the offsets either side (for laying the light and shade along its sides)
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const c = pts[Math.min(n, i + 1)];
    let nx = -(c[1] - a[1]);
    let ny = c[0] - a[0];
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    left.push([pts[i][0] - nx * pts[i][2], pts[i][1] - ny * pts[i][2]]);
    right.push([pts[i][0] + nx * pts[i][2], pts[i][1] + ny * pts[i][2]]);
  }
  // the silhouette: the envelope of discs swept along the centreline (so a tight bend never folds
  // its inner side over into a notch), the skull's disc its round crown. Inked by sweeping it a unit wider first in
  // ink, then filling it: one clean line all round, left open at the breast where the neck grows out of her body.
  const sweep = (c: Ctx, grow: number, from: number) => {
    c.beginPath();
    for (let i = from; i < n; i++) {
      for (let j = 0; j < 4; j++) {
        const u = j / 4;
        const x = lerp(pts[i][0], pts[i + 1][0], u);
        const y = lerp(pts[i][1], pts[i + 1][1], u);
        const r = lerp(pts[i][2], pts[i + 1][2], u) + grow;
        c.moveTo(x + r, y);
        c.arc(x, y, r, 0, TAU);
      }
    }
    c.moveTo(pts[n][0] + pts[n][2] + grow, pts[n][1]);
    c.arc(pts[n][0], pts[n][1], pts[n][2] + grow, 0, TAU);
  };
  // (its root, where it grows out of her breast, a strip with a flat end inside the body as the old neck had, not
  // discs: a disc there would bulge out over her breast)
  const BASE = 3;
  const root: [number, number][] = [...left.slice(0, BASE + 2), ...right.slice(0, BASE + 2).reverse()];
  // (turning the same way as the discs' arcs, so where they overlap the nonzero fill and clip don't cancel to a hole)
  let area = 0;
  root.forEach((p, i) => {
    const q = root[(i + 1) % root.length];
    area += p[0] * q[1] - q[0] * p[1];
  });
  if (area < 0) root.reverse();
  const body = (c: Ctx) => {
    sweep(c, -1, BASE);
    c.moveTo(...root[0]);
    for (const p of root) c.lineTo(...p);
    c.closePath();
  };
  ctx.fillStyle = '#4a4458';
  sweep(ctx, 1, BASE);
  ctx.fill();
  ctx.fillStyle = '#f6f2ec';
  body(ctx);
  ctx.fill();
  ctx.save();
  body(ctx);
  ctx.clip();
  // (one light over all of it: the sun up and to the left; the shade side the right, the back of her neck and head)
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#8a88b0', 0.45);
  ctx.lineWidth = 12;
  ctx.beginPath();
  right.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff0c8', 0.6);
  ctx.lineWidth = 5;
  ctx.beginPath();
  left.forEach((p, i) => (i ? ctx.lineTo(p[0] + 1, p[1]) : ctx.moveTo(p[0] + 1, p[1])));
  ctx.stroke();
  // the cheek's shade, round under the back of the skull, and the morning's warm light on the crown
  const [cx, cy] = inHead(12, -6);
  const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 24);
  cg.addColorStop(0, rgba('#7a7aa8', 0.35));
  cg.addColorStop(1, rgba('#7a7aa8', 0));
  ctx.fillStyle = cg;
  ctx.fillRect(cx - 26, cy - 26, 52, 52);
  const [tx, ty] = inHead(-4, -30);
  const tg = ctx.createRadialGradient(tx, ty, 1, tx, ty, 16);
  tg.addColorStop(0, rgba('#fff4dc', 0.7));
  tg.addColorStop(1, rgba('#fff4dc', 0));
  ctx.fillStyle = tg;
  ctx.fillRect(tx - 18, ty - 18, 36, 36);
  // the furrows down a goose's neck
  ctx.strokeStyle = rgba('#a8a0b8', 0.45);
  ctx.lineWidth = 0.8;
  for (const f of [0.35, 0.6]) {
    ctx.beginPath();
    for (let i = 3; i < NN - 1; i++) {
      const px = lerp(pts[i][0], right[i][0], f);
      const py = lerp(pts[i][1], right[i][1], f);
      if (i > 3) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
  // her bill, eye and brow on the head
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(g.ha);
  ctx.scale(HS, HS);
  ctx.drawImage(P.heads[g.mood], -HEAD_O.x, -HEAD_O.y);
  ctx.restore();
  return { hx, hy };
}

/** Two goslings at the nest's right, pecking at the straw (each on its own beat). */
function goslings(ctx: Ctx, P: Parts, t: number): void {
  for (const [x, y, ph, s] of [
    [462, 274, 0, 1.25],
    [502, 254, 0.45, 1.05],
  ] as const) {
    const k = (turns(t, 1, w(1 / 1.5)) + ph) % 1;
    const peck = bump(k, 0.55, 0.8);
    const hopk = bump(k, 0.05, 0.25);
    ctx.save();
    ctx.translate(x, y - hopk * 4);
    ctx.scale(s, s);
    ctx.rotate(-peck * 0.5);
    ctx.drawImage(P.gosling, -GOS_O.x, -GOS_O.y);
    ctx.restore();
  }
}

/** The coin: popping out on a spring, flipping over her back with a glint at the top, dropping into the nest. */
function goldCoin(ctx: Ctx, t: number): void {
  const c = coinAt(t);
  const d = t - POP;
  // the spring's boing as it pops
  const bo = bump(d, 0, 0.35);
  if (bo > 0) {
    ctx.strokeStyle = rgba('#5a4a3a', 0.8 * bo);
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const x = NEST.x + 96;
    const y = NEST.y - 36;
    for (const a of [-0.5, 0, 0.5]) {
      ctx.beginPath();
      ctx.moveTo(x + Math.sin(a) * 18, y - Math.cos(a) * 18 + 30);
      ctx.lineTo(x + Math.sin(a) * 28, y - Math.cos(a) * 28 + 30);
      ctx.stroke();
    }
    // the coil it springs from
    ctx.strokeStyle = rgba('#8a8a94', bo);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const s = i / 24;
      const px = x - 6 + Math.cos(s * TAU * 3) * 6;
      const py = y + 10 - s * 26 * bo;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  // before the pop: the coin squeezing out from under her tail
  if (t > 2.6 && t < POP) {
    const k = ease((t - 2.6) / (POP - 2.6));
    glowFast(ctx, NEST.x + 92, NEST.y - 26, 20 * k, '#ffd860', 0.4 * k);
    coin(ctx, NEST.x + 90 + k * 2, NEST.y - 22 - k * 8, 6 + 11 * k, { turn: 0.4, rot: 0.3, glint: k });
  }
  if (c) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(1 / Math.sqrt(c.sq), c.sq);
    glowFast(ctx, 0, 0, 28, '#ffd860', 0.4);
    coin(ctx, 0, 0, 19, { turn: c.turn, rot: 0.2, glint: 1 });
    ctx.restore();
    // the glint at the top of its flight
    const gl = bump(t, 3.12, 3.72);
    if (gl > 0) twinkle(ctx, c.x + 6, c.y - 6, 30 * gl, gl, gl * 0.6);
    // a trail of sparkle
    for (let i = 1; i < 5; i++) {
      const p = coinAt(t - i * 0.05);
      if (p) {
        ctx.fillStyle = rgba('#fff4b0', 0.5 - i * 0.1);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3 - i * 0.5, 0, TAU);
        ctx.fill();
      }
    }
  }
  // it lands: straw jumps, a chink of light in the nest
  const ld = t - LAND;
  if (ld > 0 && ld < 0.7) {
    const k = ld / 0.7;
    twinkle(ctx, NEST.x - 50, NEST.y - 34, 12 * (1 - k), 1 - k, k);
    ctx.strokeStyle = rgba('#e8c470', 1 - k);
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.35;
      const v = 28 + hash(i) * 20;
      const px = NEST.x - 50 + Math.cos(a) * v * k;
      const py = NEST.y - 28 + Math.sin(a) * v * k + 60 * k * k;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(a + 1.2) * 5, py + Math.sin(a + 1.2) * 5);
      ctx.stroke();
    }
  }
}

/** A feather, shaken loose in the wobble, drifting down and across. */
function feather(ctx: Ctx, t: number): void {
  const d = t - 1.7;
  if (d < 0 || d > 3.8) return;
  const k = d / 3.8;
  const x = NEST.x + 70 + k * 80 + Math.sin(d * 3) * 10;
  const y = NEST.y - 100 + k * 120;
  ctx.save();
  ctx.globalAlpha = sat(d / 0.3) * sat((3.8 - d) / 0.5);
  ctx.translate(x, y);
  ctx.rotate(Math.sin(d * 3) * 0.6 + 0.4);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#a8a0b8';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 3, 8, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(0, 10);
  ctx.stroke();
  ctx.restore();
}

/** The air: the mist breathing over the fields, birds crossing far off, glints on the puddles. */
function air(ctx: Ctx, t: number): void {
  const br = 0.5 + 0.5 * Math.sin(phase(t, 1, w(1 / 6) * TAU));
  ctx.save();
  ctx.translate(0, HZ + 4);
  ctx.scale(1, 0.07);
  glowFast(ctx, 220 + br * 30, 0, 200, '#fffaf0', 0.18 + br * 0.12);
  ctx.restore();
  // birds: three, crossing in a loose line in one loop (off the picture at both ends)
  for (let i = 0; i < 3; i++) {
    const k = t / LOOP;
    const x = lerp(-20, W + 60, k) - i * 16;
    const y = 40 + i * 6 + Math.sin(k * 7 + i) * 4;
    const f = Math.sin(phase(t, 4, w(4) * TAU) + i * 2) * 3;
    ctx.strokeStyle = rgba('#4a4a5a', 0.7);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - 5, y - f);
    ctx.quadraticCurveTo(x - 2, y - 2, x, y);
    ctx.quadraticCurveTo(x + 2, y - 2, x + 5, y - f);
    ctx.stroke();
  }
  // glints on the puddles
  for (const [i, p] of PUDS.entries()) {
    const k = (turns(t, 1, w(1 / 2)) + hash(i + 1)) % 1;
    const a = bump(k, 0, 0.3);
    if (a > 0) twinkle(ctx, sx(p.u - p.ru * 0.4, p.z), sy(-1, p.z) - 1, 6 * a, a * 0.8, 0);
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  air(ctx, t);
  vane(ctx, t);
  const h = goose(ctx, P, t);
  ctx.drawImage(P.nest, NEST.x - NEST_O.x, NEST.y - NEST_O.y + 6);
  // the savings glinting now and then
  for (const [t0, dx, dy] of [
    [0.15, -60, -30],
    [2.0, 30, -22],
    [5.1, -36, -40],
  ] as const) {
    const g = bump(t, t0, t0 + 0.5);
    if (g > 0) twinkle(ctx, NEST.x + dx, NEST.y + dy, 12 * g, g, g * 0.5);
  }
  goldCoin(ctx, t);
  honks(ctx, t, h.hx, h.hy);
  feather(ctx, t);
  goslings(ctx, P, t);
}

const STILL_T = 3.35;

export const TIPINTEREST_CARD: CardSceneSpec = {
  id: 'tipinterest',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 170, r: 120 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff6e4', 0.03, { warm: '#ffd8a0', cool: '#6a8ac8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.26, '#1a1008', 0.5),
};

registerCardScene(TIPINTEREST_CARD, (k) => {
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
