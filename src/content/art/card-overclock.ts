// Overclock's card (Legendary: full art, layered, tilting): the pinball machine (run 10's concept gate, C2). Seen from
// the flippers, the playfield runs away up the card in strong perspective under its glass to the backglass blazing at
// the top; the pop bumpers are feet, four of them standing toes up out of their lit skirts. The ball comes off the
// flipper and caroms bumper to bumper faster and faster, each one flashing as it's hit and the next lit before the ball
// gets there (smacks chain to more feet, harder); the machine runs hotter with every hit (its rails glowing red, smoke
// off the bumpers, the lamps flickering) until the backglass blazes TILT and everything goes dark; the ball drains
// between the flippers; the lamps come back on in a sweep and a new ball rolls onto the flipper. 6 s.
//
// The playfield, its walls and the cabinet are still; the live code draws the lamps lit, the bumpers and their feet,
// the ball and its streak, the flippers, the heat, the glass's reflections and the backglass's light. Far to near: the
// backbox (depth 0.9), the playfield (0.6), the top drawing (0.45).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { billows } from '../../art/scene/fx';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { SPLIT, glowFast, lightPool } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('overclock');

const W = 560;
const H = 600;
const LOOP = 6;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// ——— the playfield in perspective: X across (−1…1), d up the table (1 at the flippers … FAR at the backglass) ———

const VX = 280;
const HZ = -131;
const AY = 731;
const AX = 330;
const FAR = 2.62;
const P = (X: number, d: number): [number, number] => [VX + (AX * X) / d, HZ + AY / d];
/** How big something on the playfield is on the screen at d. */
const sc = (d: number) => AX / d;
const TOP_Y = HZ + AY / FAR;

/** The pop bumpers: feet standing toes up out of their skirts. */
const BUMPERS = [
  { X: -0.46, d: 2.15, id: 'bob', col: '#ff3a5a', w: 0.33 },
  { X: 0.46, d: 2.15, id: 'patty', col: '#3a8aff', w: 0.33 },
  { X: 0.05, d: 1.74, id: 'clara', col: '#ffb020', w: 0.33 },
  { X: -0.68, d: 1.66, id: 'baby', col: '#30e0a0', w: 0.32 },
];
/** The chain: which bumper, when (s): faster and faster. */
const HITS: [number, number][] = [
  [2, 0.72],
  [0, 0.98],
  [1, 1.2],
  [2, 1.4],
  [3, 1.58],
  [0, 1.75],
  [1, 1.9],
  [2, 2.04],
];
/** The story's other beats (s). */
const T = { flip: 0.12, heat1: 2.3, tilt: 2.75, drain0: 2.9, drain1: 3.9, on0: 4.15, on1: 4.75, roll0: 5.15, roll1: 5.95 };
/** The flippers' pivots and length (playfield units). */
const FLIP = { X: 0.36, d: 1.06, len: 0.33 };

/** How hot the machine is (0 cold … 1 at TILT), and whether its lamps are on (1) or dark (0). */
function heatAt(t: number): number {
  let h = 0;
  for (const [, ht] of HITS) if (t >= ht) h += 0.11;
  h = Math.min(1, h + sstep(2.05, T.tilt, t) * 0.25);
  // (it cools in the dark)
  return h * (1 - sstep(T.tilt + 0.1, T.on1, t));
}
function lampsAt(t: number): number {
  if (t < T.tilt) return 1;
  if (t < T.tilt + 0.12) return 1 + Math.sin(((t - T.tilt) / 0.12) * Math.PI) * 0.6;
  return sstep(T.on0, T.on1, t) * 1 + (t < T.on0 ? 0.08 : 0);
}

/** Where the ball is (playfield) and how fast it's going (for its streak), at t. */
function ballAt(t: number): { X: number; d: number; vx: number; vd: number; on: boolean } {
  const cradle = { X: -FLIP.X + 0.16, d: FLIP.d + 0.06 };
  // (resting on the left flipper, then flipped up the table)
  if (t < T.flip) return { ...cradle, vx: 0, vd: 0, on: true };
  const pts: { X: number; d: number; t: number }[] = [{ ...cradle, t: T.flip }];
  for (const [b, ht] of HITS) {
    const bb = BUMPERS[b];
    // (it meets the bumper's skirt on the side it came from)
    const prev = pts[pts.length - 1];
    const ang = Math.atan2(prev.d - bb.d, prev.X - bb.X);
    pts.push({ X: bb.X + Math.cos(ang) * 0.13, d: bb.d + Math.sin(ang) * 0.13, t: ht });
  }
  // (out of the last bumper up the table, then rolling down the middle to the drain)
  pts.push({ X: 0.12, d: 2.3, t: 2.4 });
  pts.push({ X: -0.05, d: 2.0, t: T.drain0 });
  pts.push({ X: 0.0, d: 1.3, t: T.drain0 + 0.65 });
  pts.push({ X: 0.0, d: 0.9, t: T.drain1 });
  if (t >= T.drain1 && t < T.roll0) return { X: 0, d: 0.9, vx: 0, vd: 0, on: false };
  if (t >= T.roll0) {
    // (the new ball rolls out of the plunger lane down the inlane onto the flipper)
    const u = sstep(T.roll0, T.roll1, t);
    // (its speed, for the streak: the ease's own, so it comes to rest on the flipper with no streak left, as it starts)
    const x = sat((t - T.roll0) / (T.roll1 - T.roll0));
    const du = (6 * x * (1 - x)) / (T.roll1 - T.roll0);
    return { X: lerp(0.86, cradle.X, u), d: lerp(1.55, cradle.d, u), vx: (cradle.X - 0.86) * du, vd: (cradle.d - 1.55) * du, on: true };
  }
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (t <= b.t) {
      const u = (t - a.t) / (b.t - a.t);
      return { X: lerp(a.X, b.X, u), d: lerp(a.d, b.d, u), vx: (b.X - a.X) / (b.t - a.t), vd: (b.d - a.d) / (b.t - a.t), on: true };
    }
  }
  return { X: 0, d: 0.9, vx: 0, vd: 0, on: false };
}

/** A bumper's flash (1 as it's hit, fading) and whether it's lit ahead of the ball (the chain: the next one lights a
 *  beat before the ball gets there). */
function bumperAt(i: number, t: number): { flash: number; lit: number } {
  let flash = 0;
  let lit = 0;
  for (let k = 0; k < HITS.length; k++) {
    const [b, ht] = HITS[k];
    if (b !== i) continue;
    if (t >= ht) flash = Math.max(flash, Math.exp(-(t - ht) * 7));
    // (lit from the hit before it, and once hit it stays lit: the chain lights up bumper by bumper until the TILT)
    const before = k > 0 ? HITS[k - 1][1] : ht - 0.2;
    if (t >= before) lit = Math.max(lit, sstep(before, before + 0.05, t) * (t < ht ? 1 : 0.85));
  }
  return { flash, lit: lit * (1 - sstep(T.tilt, T.tilt + 0.1, t)) };
}

// ——— the backbox, the playfield ———

function backbox(ctx: Ctx): void {
  const r = rng(3);
  // the room behind: dark, a neon glow off the arcade's other machines
  const g = ctx.createLinearGradient(0, 0, 0, TOP_Y + 20);
  g.addColorStop(0, '#0a0614');
  g.addColorStop(1, '#140a1c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, TOP_Y + 20);
  lightPool(ctx, 40, 60, 140, 120, '#3a60ff', 0.25);
  lightPool(ctx, 540, 40, 160, 120, '#ff3a8a', 0.22);
  // the cabinet's head: its sides black with chrome trim, its glass lit from behind
  const L = 112;
  const R = 448;
  ctx.fillStyle = '#0c0a10';
  ctx.fillRect(L - 18, -10, R - L + 36, TOP_Y + 14);
  const chrome = ctx.createLinearGradient(L - 18, 0, L, 0);
  chrome.addColorStop(0, '#5a5a6a');
  chrome.addColorStop(0.5, '#e8e8f4');
  chrome.addColorStop(1, '#3a3a4a');
  ctx.fillStyle = chrome;
  ctx.fillRect(L - 18, -10, 6, TOP_Y + 14);
  ctx.fillRect(R + 12, -10, 6, TOP_Y + 14);
  // the backglass art: a burst of rays, a pizza ablaze in the middle, stars, flames up its foot
  ctx.save();
  ctx.beginPath();
  ctx.rect(L, -10, R - L, TOP_Y + 2);
  ctx.clip();
  const bg = ctx.createRadialGradient(280, 70, 10, 280, 70, 220);
  bg.addColorStop(0, '#ff8a2a');
  bg.addColorStop(0.4, '#a01a4a');
  bg.addColorStop(1, '#2a0838');
  ctx.fillStyle = bg;
  ctx.fillRect(L, -10, R - L, TOP_Y + 2);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.fillStyle = rgba(i % 2 ? '#ffd040' : '#ff4a8a', 0.22);
    ctx.beginPath();
    ctx.moveTo(280, 70);
    ctx.arc(280, 70, 260, a, a + Math.PI / 24);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rgba('#fff4d0', 0.5 + r() * 0.5);
    const x = L + r() * (R - L);
    const y = r() * TOP_Y;
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + r() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // flames licking up its foot
  for (let i = 0; i < 18; i++) {
    const x = L + (i / 17) * (R - L);
    const h = 30 + r() * 40;
    const fg = ctx.createLinearGradient(0, TOP_Y, 0, TOP_Y - h);
    fg.addColorStop(0, rgba('#ffe060', 0.9));
    fg.addColorStop(0.5, rgba('#ff6a20', 0.7));
    fg.addColorStop(1, rgba('#ff2a20', 0));
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(x - 14, TOP_Y);
    ctx.quadraticCurveTo(x - 6, TOP_Y - h * 0.5, x + (r() - 0.5) * 10, TOP_Y - h);
    ctx.quadraticCurveTo(x + 6, TOP_Y - h * 0.5, x + 14, TOP_Y);
    ctx.fill();
  }
  // the pizza: a disc ablaze
  ctx.fillStyle = '#e8a040';
  ctx.beginPath();
  ctx.arc(280, 66, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4d060';
  ctx.beginPath();
  ctx.arc(280, 66, 38, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    ctx.fillStyle = '#c82a1a';
    ctx.beginPath();
    ctx.arc(280 + Math.cos(a) * 22, 66 + Math.sin(a) * 22, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#2a0a10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(280, 66, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // its frame's bulbs (the live code chases them)
  ctx.strokeStyle = '#2a2030';
  ctx.lineWidth = 3;
  ctx.strokeRect(L, -10, R - L, TOP_Y + 2);
}

/** The bulbs round the backglass (x, y). */
const BULBS: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (let i = 0; i <= 18; i++) out.push([112 + (i / 18) * 336, TOP_Y - 4]);
  for (let i = 1; i <= 6; i++) {
    out.push([116, TOP_Y - 4 - i * 22]);
    out.push([444, TOP_Y - 4 - i * 22]);
  }
  return out;
})();

/** The inserts: lamps under the playfield's plastic, in rows (X, d, colour, shape: 0 round, 1 arrow). */
const INSERTS: [number, number, string, number][] = (() => {
  const out: [number, number, string, number][] = [];
  // arrows up the middle from the flippers
  for (let i = 0; i < 4; i++) out.push([0, 1.2 + i * 0.1, '#ff3a3a', 1]);
  // arcs of round lamps either side
  for (let i = 0; i < 5; i++) {
    out.push([-0.72 + i * 0.05, 1.22 + i * 0.12, '#ffd040', 0]);
    out.push([0.72 - i * 0.05, 1.22 + i * 0.12, '#40c0ff', 0]);
  }
  // the top lanes' lamps
  for (let i = 0; i < 3; i++) out.push([-0.3 + i * 0.3, 2.42, '#ff8a20', 0]);
  return out;
})();

function insertPath(ctx: Ctx, X: number, d: number, kind: number, s = 1): void {
  const [x, y] = P(X, d);
  const k = sc(d) * s;
  ctx.beginPath();
  if (kind === 0) ctx.ellipse(x, y, k * 0.035, k * 0.035 * (0.55 / d) * 1.4, 0, 0, Math.PI * 2);
  else {
    const [, y1] = P(X, d + 0.06);
    ctx.moveTo(x - k * 0.05, y);
    ctx.lineTo(x, y1);
    ctx.lineTo(x + k * 0.05, y);
    ctx.closePath();
  }
}

/** The playfield: its paint and its printed art, its walls and rails, its lanes and posts, the slingshots, the inserts
 *  dark, the drain. */
function playfield(ctx: Ctx): void {
  const r = rng(17);
  const corners = [P(-1, 1), P(1, 1), P(1, FAR), P(-1, FAR)];
  const field = () => {
    ctx.beginPath();
    corners.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };
  // the cabinet's walls either side: wood, black, chrome rails along their top
  for (const s of [-1, 1]) {
    const a = P(s * 1, 1);
    const b = P(s * 1, FAR);
    const a2: [number, number] = [a[0] + s * 140, a[1] - 260];
    const b2: [number, number] = [b[0] + s * 24, b[1] - 44];
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineTo(...b2);
    ctx.lineTo(...a2);
    ctx.closePath();
    const wg = ctx.createLinearGradient(b[0], 0, a[0], 0);
    wg.addColorStop(0, '#1a0e14');
    wg.addColorStop(1, '#2a1620');
    ctx.fillStyle = wg;
    ctx.fill();
    ctx.strokeStyle = '#c8c8d8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(...a2);
    ctx.lineTo(...b2);
    ctx.stroke();
  }
  ctx.save();
  field();
  ctx.clip();
  surface(ctx, r, { x: 0, y: TOP_Y - 4, w: W, h: H - TOP_Y + 4 }, '#141a44', { vary: 0.4, warm: '#2a2a6a', cool: '#0a0e2a', grain: 0.12 });
  // the printed art: a burst of rays behind the bumpers, stars, the lanes
  const [bx, by] = P(0, 1.85);
  for (let i = 0; i < 28; i++) {
    const a0 = (i / 28) * Math.PI * 2;
    ctx.fillStyle = rgba(i % 2 ? '#ff4a8a' : '#ffd040', 0.13);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    for (let k = 0; k <= 6; k++) {
      const a = a0 + (k / 6) * (Math.PI / 28);
      const [x, y] = P(Math.cos(a) * 1.6, 1.85 + Math.sin(a) * 1.0);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 60; i++) {
    const [x, y] = P((r() - 0.5) * 1.9, 1 + r() * 1.6);
    ctx.fillStyle = rgba('#fff4d0', 0.25 + r() * 0.3);
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  // lane guides and the inlanes: chrome wire in perspective
  ctx.strokeStyle = rgba('#d0d0e0', 0.85);
  ctx.lineWidth = 2.2;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    const p0 = P(s * 0.86, 1.62);
    const p1 = P(s * 0.86, 1.2);
    const p2 = P(s * (FLIP.X + 0.04), 1.08);
    ctx.moveTo(...p0);
    ctx.lineTo(...p1);
    ctx.lineTo(...p2);
    ctx.stroke();
  }
  // the top lanes' posts
  for (let i = 0; i < 4; i++) {
    const X = -0.45 + i * 0.3;
    const [x0, y0] = P(X, 2.36);
    const [x1, y1] = P(X, 2.56);
    ctx.strokeStyle = rgba('#e0e0f0', 0.9);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  // the inserts, dark (their plastic's colour, unlit)
  for (const [X, d, col, kind] of INSERTS) {
    insertPath(ctx, X, d, kind);
    ctx.fillStyle = shade(col, -0.62);
    ctx.fill();
    ctx.strokeStyle = rgba('#000000', 0.6);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // the slingshots: white plastic triangles above the inlanes, their rubber
  for (const s of [-1, 1]) {
    const a = P(s * 0.68, 1.42);
    const b = P(s * 0.68, 1.16);
    const c = P(s * 0.42, 1.16);
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineTo(...c);
    ctx.closePath();
    const pg = ctx.createLinearGradient(a[0], a[1], c[0], c[1]);
    pg.addColorStop(0, '#c8c0e0');
    pg.addColorStop(0.6, '#7a7098');
    pg.addColorStop(1, '#3a3458');
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.9);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.stroke();
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...c);
    ctx.stroke();
  }
  // the drain between the flippers: dark
  const [dx0, dy0] = P(-0.1, 1.0);
  const [dx1] = P(0.1, 1.0);
  ctx.fillStyle = '#04040a';
  ctx.fillRect(dx0, dy0 - 18, dx1 - dx0, 30);
  // the glass's shade near us (its edge, the lockdown bar under it)
  const ng = ctx.createLinearGradient(0, 500, 0, H);
  ng.addColorStop(0, rgba('#000000', 0));
  ng.addColorStop(1, rgba('#000000', 0.55));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 500, W, H - 500);
  ctx.restore();
  field();
  ctx.strokeStyle = rgba('#c8c8d8', 0.8);
  ctx.lineWidth = 2;
  ctx.stroke();
}

// ——— the bumpers' feet ———

/** The GI's light (from above the playfield, the backglass behind) on a foot turned toes up: in its own frame, the
 *  light from below it. */
const LIGHT_UP: FootLight = {
  key: { from: [0.35, 0.8], lit: '#fff6ec', shade: '#8c7cc0' },
  bounce: { col: '#ffb070', a: 0.2, h: 0.35 },
  rims: [
    { from: [0, 1], col: '#ffb070', w: 4, soft: 1.5, a: 0.7 },
    { from: [-0.8, 0.2], col: '#8a9aff', w: 3, soft: 1.5, a: 0.35 },
  ],
};
const feetC = C.map<number, LitFoot>();
/** A bumper's foot as the game draws it (litFoot.ts), in the GI's light; in the live code's prepare. */
function* footSteps(i: number): Generator<void, LitFoot> {
  const got = feetC.get(i);
  if (got) return got;
  const b = BUMPERS[i];
  const fw = sc(b.d) * b.w;
  const f = yield* litFootSteps(b.id, STANCES.awe.pose, fw, { leg: 70, light: LIGHT_UP });
  feetC.set(i, f);
  return f;
}
function footImg(i: number) {
  const g = footSteps(i);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** A pop bumper: its body (a squat cylinder of lit plastic with a chrome band), its cap a ring round the hole its foot
 *  stands up out of, toes up; its flash. */
function bumper(ctx: Ctx, i: number, t: number): void {
  const b = BUMPERS[i];
  const [x, y] = P(b.X, b.d);
  const k = sc(b.d);
  const st = bumperAt(i, t);
  const on = lampsAt(t);
  const heat = heatAt(t);
  const rx = k * 0.16;
  const ry = rx * 0.42;
  const hgt = ry * 2.1;
  const top = y - hgt;
  const lit = Math.max(st.lit * 0.75, st.flash) * on;
  const col = mix(b.col, '#ffffff', st.flash * 0.6);
  // its shadow on the playfield (the GI is above and behind: it falls towards us)
  ctx.fillStyle = rgba('#000000', 0.5);
  ctx.beginPath();
  ctx.ellipse(x + 3, y + ry * 0.5, rx * 1.2, ry * 1.25, 0, 0, Math.PI * 2);
  ctx.fill();
  // the body: lit plastic, brighter on its left (the backglass's glow), a chrome band round its top
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(x - rx, top);
  ctx.ellipse(x, top, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  const bg = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
  bg.addColorStop(0, mix(shade(b.col, -0.45), '#ffffff', lit * 0.35));
  bg.addColorStop(0.3, mix(shade(b.col, -0.1), '#ffffff', 0.15 + lit * 0.55));
  bg.addColorStop(0.75, mix(shade(b.col, -0.5), col, lit * 0.5));
  bg.addColorStop(1, shade(b.col, -0.7));
  ctx.fillStyle = bg;
  ctx.fill();
  const cb = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
  cb.addColorStop(0, '#6a6a7a');
  cb.addColorStop(0.3, '#ffffff');
  cb.addColorStop(0.6, '#9a9aaa');
  cb.addColorStop(1, '#3a3a4a');
  ctx.strokeStyle = cb;
  ctx.lineWidth = Math.max(2, ry * 0.45);
  ctx.beginPath();
  ctx.ellipse(x, top + ry * 0.35, rx, ry, 0, 0, Math.PI);
  ctx.stroke();
  // the cap: a ring of the same plastic round a dark hole
  ctx.beginPath();
  ctx.ellipse(x, top, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = mix(shade(b.col, -0.25), col, 0.3 + lit * 0.6);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, top, rx * 0.52, ry * 0.52, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#0a0610';
  ctx.fill();
  const fw = k * b.w;
  // its glow when lit, and the heat: behind its foot, on the playfield and the air round it
  if (lit > 0.02 || heat > 0.05) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, top - fw * 0.5, fw * 1.1, b.col, 0.4 * lit);
    glowFast(ctx, x, top - fw * 0.5, fw * 0.8, '#ff4a1a', 0.3 * heat * on);
    ctx.restore();
  }
  // the foot, toes up, its leg down into the hole
  const f = feetC.get(i);
  if (f) {
    const squash = st.flash * 0.12;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - fw * 2, top - fw * 3, fw * 4, fw * 3 + ry * 0.1);
    ctx.ellipse(x, top, rx * 0.52, ry * 0.52, 0, 0, Math.PI);
    ctx.clip();
    ctx.translate(x, top + ry * 0.2);
    ctx.rotate(Math.PI);
    drawLitFoot(ctx, f, { tilt: Math.sin(t * w(1.5) + i) * 0.03, sx: 1 + squash * 0.6, sy: 1 - squash, lift: 0 }, 0, fw * 1.32, fw);
    ctx.restore();
  }
  // the flash: a ring of light thrown off along the playfield
  if (st.flash > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const u = 1 - st.flash;
    ctx.strokeStyle = rgba(mix(b.col, '#ffffff', 0.5), 0.8 * st.flash);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, rx * (1.2 + u * 1.6), ry * (1.2 + u * 1.6), 0, 0, Math.PI * 2);
    ctx.stroke();
    glowFast(ctx, x, top, rx * 1.6, col, 0.6 * st.flash);
    ctx.restore();
  }
}

/** A flipper (s: −1 left, 1 right) at an angle up (0 at rest … 1 flipped). */
function flipper(ctx: Ctx, s: number, up: number, on: number): void {
  const [px, py] = P(s * FLIP.X, FLIP.d);
  const ang = -s * (0.45 - up * 0.95);
  const L = FLIP.len;
  const [ex, ey] = P(s * FLIP.X - s * Math.cos(ang) * L, FLIP.d + Math.sin(-ang * s) * L * 0.5 + 0.02);
  const r0 = sc(FLIP.d) * 0.068;
  const r1 = r0 * 0.5;
  const a = Math.atan2(ey - py, ex - px);
  const n = a + Math.PI / 2;
  ctx.save();
  ctx.fillStyle = rgba('#000000', 0.4);
  ctx.beginPath();
  ctx.moveTo(px + 5 + Math.cos(n) * r0, py + 6 + Math.sin(n) * r0 * 0.5);
  ctx.lineTo(ex + 5 + Math.cos(n) * r1, ey + 6 + Math.sin(n) * r1 * 0.5);
  ctx.lineTo(ex + 5 - Math.cos(n) * r1, ey + 6 - Math.sin(n) * r1 * 0.5);
  ctx.lineTo(px + 5 - Math.cos(n) * r0, py + 6 - Math.sin(n) * r0 * 0.5);
  ctx.fill();
  const body = () => {
    ctx.beginPath();
    ctx.arc(px, py, r0, n, n + Math.PI);
    ctx.arc(ex, ey, r1, n + Math.PI, n);
    ctx.closePath();
  };
  body();
  const fg = ctx.createLinearGradient(px, py - r0, px, py + r0);
  fg.addColorStop(0, mix('#ffffff', '#8a8a9a', 1 - on * 0.8));
  fg.addColorStop(1, '#a8a8b8');
  ctx.fillStyle = fg;
  ctx.fill();
  ctx.strokeStyle = '#c81a2a';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.fillStyle = '#d8d8e8';
  ctx.beginPath();
  ctx.arc(px, py, r0 * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The steel ball: a sphere mirroring the playfield's lamps, its short streak behind it. */
const ballC = C.slot<HTMLCanvasElement>();
/** The backglass, small and soft, for its reflection in the glass near us. */
const reflC = C.slot<HTMLCanvasElement>();
function reflImg(): HTMLCanvasElement {
  if (reflC.v) return reflC.v;
  const [c, g] = makeCanvas(W / 4, (TOP_Y + 20) / 4);
  g.filter = 'blur(2px)';
  g.scale(0.25, 0.25);
  backbox(g);
  reflC.v = c;
  return c;
}
function ballImg(): HTMLCanvasElement {
  if (ballC.v) return ballC.v;
  const S = 64;
  const [c, g] = makeCanvas(S, S);
  const R = S / 2 - 1;
  g.translate(S / 2, S / 2);
  const bg = g.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.05, 0, 0, R);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(0.25, '#d8dce8');
  bg.addColorStop(0.6, '#6a6e80');
  bg.addColorStop(0.85, '#2a2a3a');
  bg.addColorStop(1, '#5a5a70');
  g.fillStyle = bg;
  g.beginPath();
  g.arc(0, 0, R, 0, Math.PI * 2);
  g.fill();
  // the lamps and the backglass mirrored in it
  g.save();
  g.beginPath();
  g.arc(0, 0, R, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = rgba('#ff6a3a', 0.5);
  g.fillRect(-R, -R * 0.55, R * 2, R * 0.18);
  g.fillStyle = rgba('#4a8aff', 0.4);
  g.fillRect(-R, R * 0.3, R * 2, R * 0.25);
  g.restore();
  ballC.v = c;
  return c;
}
function drawBall(ctx: Ctx, t: number): void {
  const b = ballAt(t);
  if (!b.on) return;
  const [x, y] = P(b.X, b.d);
  const R = sc(b.d) * 0.1;
  // the streak: a short smear back along its way
  const [x0, y0] = P(b.X - b.vx * 0.05, b.d - b.vd * 0.05);
  const sp = Math.hypot(x - x0, y - y0);
  if (sp > 2) {
    const sg = ctx.createLinearGradient(x0, y0, x, y);
    sg.addColorStop(0, rgba('#c8d0ff', 0));
    sg.addColorStop(1, rgba('#e8ecff', 0.55));
    ctx.strokeStyle = sg;
    ctx.lineWidth = R * 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#000000', 0.45);
  ctx.beginPath();
  ctx.ellipse(x + R * 0.4, y + R * 0.7, R * 1.1, R * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(ballImg(), x - R, y - R * 1.6, R * 2, R * 2);
}

// ——— the live scene ———

function scene(ctx: Ctx, t: number, still = false): void {
  const on = lampsAt(t);
  const heat = heatAt(t);
  // the inserts lit: chasing up the arrows, blinking in their arcs; hotter, they flicker
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  INSERTS.forEach(([X, d, col, kind], i) => {
    const chase = kind === 1 ? Math.max(0, Math.sin(t * w(6) - i * 1.2)) : 0.5 + 0.5 * Math.sin(t * w(2) + i * 0.9);
    const flick = 1 - heat * 0.5 * Math.max(0, Math.sin(t * 53 + i * 7));
    // (dimmer down near us, under the card's text)
    const a = on * (0.35 + 0.65 * chase) * flick * (d < 1.35 ? 0.55 : 1);
    if (a < 0.02) return;
    insertPath(ctx, X, d, kind);
    ctx.fillStyle = rgba(col, 0.85 * a);
    ctx.fill();
    const [x, y] = P(X, d);
    glowFast(ctx, x, y, sc(d) * 0.08, col, 0.45 * a);
  });
  // the backglass's bulbs chasing round it
  BULBS.forEach(([x, y], i) => {
    const a = on * (0.3 + 0.7 * Math.max(0, Math.sin(t * w(4) - i * 0.6)));
    glowFast(ctx, x, y, 7, '#ffe8a0', 0.8 * a);
  });
  ctx.restore();
  // the heat: the rails and the playfield's edges glowing red, the backglass going white-hot
  if (heat > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of [-1, 1]) {
      const [ax, ay] = P(s, 1.1);
      const [bx, by] = P(s, FAR);
      const g = ctx.createLinearGradient(ax, ay, bx, by);
      g.addColorStop(0, rgba('#ff3a10', 0.85 * heat));
      g.addColorStop(1, rgba('#ff8a20', 0.3 * heat));
      ctx.strokeStyle = g;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
    glowFast(ctx, 280, TOP_Y - 70, 230, '#ff6a2a', 0.35 * heat * on);
    // (the whole table running hot: a red-orange heat over the playfield, pulsing faster as it nears the TILT)
    ctx.save();
    ctx.translate(280, 300);
    ctx.scale(1.4, 1);
    glowFast(ctx, 0, 0, 260, '#ff4a10', heat * heat * (0.22 + 0.08 * Math.sin(t * (8 + heat * 20))));
    ctx.restore();
    ctx.restore();
  }
  // the chain's trail: where the ball has been in the last moment, a line of light on the playfield
  if (t > T.flip && t < T.drain0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const n = 14;
    let prev: [number, number] | null = null;
    for (let k = 0; k <= n; k++) {
      const tt = t - 0.55 + (k / n) * 0.55;
      if (tt < T.flip) continue;
      const b2 = ballAt(tt);
      const pt = P(b2.X, b2.d);
      if (prev) {
        ctx.strokeStyle = rgba('#ffd890', 0.5 * (k / n) * on);
        ctx.lineWidth = 2 + (k / n) * 5;
        ctx.beginPath();
        ctx.moveTo(...prev);
        ctx.lineTo(...pt);
        ctx.stroke();
      }
      prev = pt;
    }
    ctx.restore();
  }
  // the bumpers, far to near, the ball among them in depth
  const ball = ballAt(t);
  const order = BUMPERS.map((b, i) => ({ d: b.d, i })).sort((a, b) => b.d - a.d);
  let ballDrawn = false;
  for (const o of order) {
    if (!ballDrawn && ball.d > o.d) {
      drawBall(ctx, t);
      ballDrawn = true;
    }
    bumper(ctx, o.i, t);
  }
  if (!ballDrawn) drawBall(ctx, t);
  // smoke off the bumpers as it runs hot, curling up and away
  if (heat > 0.15 || (t > T.tilt && t < T.on1)) {
    const B = billows('#8a7a8a', true);
    const sm = Math.max(heat, t > T.tilt ? 1 - sstep(T.tilt, T.on1, t) : 0);
    BUMPERS.forEach((b, i) => {
      const [x, y] = P(b.X, b.d);
      for (let k = 0; k < 3; k++) {
        const u = (t * 0.6 + k / 3 + i * 0.17) % 1;
        const s2 = 20 + u * 50;
        ctx.globalAlpha = sm * 0.55 * Math.sin(u * Math.PI);
        ctx.drawImage(B[(i * 3 + k) % B.length], x - s2 / 2 + u * 20, y - sc(b.d) * 0.5 - u * 90 - s2 / 2, s2, s2);
      }
    });
    ctx.globalAlpha = 1;
  }
  // the flippers: the left one flicks the ball away
  const up = t < T.flip ? 0 : t < T.flip + 0.08 ? (t - T.flip) / 0.08 : Math.max(0, 1 - (t - T.flip - 0.08) / 0.18);
  flipper(ctx, -1, still ? 0 : up, on);
  flipper(ctx, 1, 0, on);
  // dark: the lamps off, only the heat cooling and the GI's faint ghost
  if (on < 1) {
    ctx.fillStyle = rgba('#02010a', 0.48 * (1 - Math.min(1, on)));
    ctx.fillRect(0, 0, W, H);
  }
  // TILT: the backglass blazes, burning on in the dark, then fades
  if (t > T.heat1 && t < T.on0 + 0.3) {
    const blaze = t < T.tilt ? sstep(T.heat1, T.tilt, t) * (0.5 + 0.5 * Math.sin(t * 40)) : t < T.tilt + 0.8 ? 1 - 0.15 * Math.max(0, Math.sin(t * 31)) : Math.max(0, 1 - (t - T.tilt - 0.8) / 0.7);
    tilt(ctx, blaze);
  }
  // the glass over it all: the backglass mirrored in it near us (soft, upside down), the arcade's lights in streaks
  const refl = reflC.v;
  if (refl) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.3 * (0.4 + 0.6 * on);
    ctx.translate(0, H + 40);
    ctx.scale(1, -1.25);
    ctx.drawImage(refl, 0, 0, W, refl.height * (W / refl.width));
    ctx.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(Math.sin(t * w(0.17)) * 6, 0);
  for (const [x0, a] of [
    [60, 0.07],
    [190, 0.05],
    [420, 0.06],
  ] as const) {
    const g = ctx.createLinearGradient(x0, 600, x0 + 140, 300);
    g.addColorStop(0, rgba('#c8d8ff', 0));
    g.addColorStop(0.5, rgba('#c8d8ff', a));
    g.addColorStop(1, rgba('#c8d8ff', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, 600);
    ctx.lineTo(x0 + 50, 600);
    ctx.lineTo(x0 + 190, 300);
    ctx.lineTo(x0 + 140, 300);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The backglass's TILT: one big glyph burning white-hot over the art. */
function tilt(ctx: Ctx, a: number): void {
  if (a <= 0.01) return;
  ctx.save();
  ctx.font = '900 80px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // (a dark plate behind it, so it reads over the art; then the neon, red round a white-hot core)
  ctx.fillStyle = rgba('#100208', 0.6 * a);
  ctx.fillRect(150, 70, 260, 78);
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, 280, 108, 170, '#ff2a1a', 0.7 * a);
  ctx.lineWidth = 9;
  ctx.strokeStyle = rgba('#ff3a2a', 0.8 * a);
  ctx.strokeText('TILT', 280, 110);
  ctx.fillStyle = rgba('#fff4e0', a);
  ctx.fillText('TILT', 280, 110);
  ctx.restore();
}

// ——— the card ———

const STILL_T = 1.5;

export const OVERCLOCK_CARD: CardSceneSpec = {
  id: 'overclock',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 270, y: 206, r: 106 },
  budget: 4.75 * 1048576,
  layers: [
    { id: 'backbox', depth: 0.9, box: { x: 0, y: 0, w: W, h: TOP_Y + 22 }, draw: (ctx) => backbox(ctx) },
    { id: 'field', depth: 0.6, box: { x: 0, y: TOP_Y - 50, w: W, h: H - TOP_Y + 50 }, draw: (ctx) => playfield(ctx) },
    {
      id: 'moment',
      stillOnly: true,
      depth: 0.45,
      motion: 'sprite',
      box: { x: 0, y: 0, w: W, h: H },
      draw: (ctx) => {
        BUMPERS.forEach((_, i) => footImg(i));
        reflImg();
        scene(ctx, STILL_T, true);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#c8b0ff', 0.02, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.4, '#04020a', 0.45),
};

registerCardScene(OVERCLOCK_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    // (the TILT: the lamps flare and the table goes dark in a frame, a power cut, as a tilted machine does; the snap
    // check leaves it be)
    beats: [[T.tilt, 0.12]],
    *prepare() {
      for (let i = 0; i < BUMPERS.length; i++) yield* footSteps(i);
      ballImg();
      yield;
      reflImg();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.45));
      scene(ctx, t);
      ctx.restore();
    },
  };
});
