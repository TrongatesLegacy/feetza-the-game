// Saw Blades' card (Epic: a window, always moving): the dojo (the Epic gate, SB1). A dojo at dawn, low across the
// tatami: the shoji doors slid wide onto a mountain garden, the sun just up behind the mist over ridge after ridge, a
// black pine and a stone lantern by a pond, the veranda's boards wet with dew; inside, the dark posts and the beam
// frame the view, the slid panels glow at the sides, and the mats run towards us in perspective, the low sun lying
// along their weave. Two pizza cutters orbit high across the room like thrown stars, spinning, red-hot trails behind
// them; a small pizza sits on a lacquer stand at the lower left, which they guard. Thief Theo's black-socked foot
// dives in from the upper right after the pizza, toes first, three times a loop; each time a cutter clangs into it in
// a burst of sparks and knocks it back up and out, toes splayed; the sparks rain down onto the mats and bounce.
//
// Far to near: the garden (sky, sun, ridges, mist, the pine, the lantern, the pond, the veranda), the room (posts,
// beam, transom, the slid panels), the floor (the mats, the sun's sheen, the stand and its pizza): painted once.
// Live: the mist drifting, motes in the light, the cutters (their shadows on the mats, their trails, spinning; the
// far half of the orbit behind the foot, the near half in front), the foot and its leg, the clang, the sparks.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { glowFast, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { texture } from '../../art/scene/texture';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { pizzaSolid } from './cardBits';

const C = cardCache('sawblades');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
/** Whole cycles a loop, as cycles a second: for 0..1 phases that wrap at the loop. */
const cyc = (rate: number) => Math.max(1, Math.round(rate * LOOP)) / LOOP;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#1a0e0a';

/** The doorway (between the posts), the sill (the floor's back edge), the sun on the horizon. */
const DOOR = { x0: 64, x1: 496, top: 30 };
const SILL = 160;
const SUN = { x: 338, y: 112 };
/** The floor's perspective: its horizon and vanishing point; depth z from 1 at the frame's foot. */
const HOR = 96;
const VPX = 300;
const zAt = (y: number) => (H - HOR) / Math.max(1, y - HOR);
const yAt = (z: number) => HOR + (H - HOR) / z;
/** A floor point X metres across at depth z (210 px a metre at z 1). */
const xAt = (X: number, z: number) => VPX + (X * 210) / z;

/** The cutters' orbit: a ring round the pizza, tilted a little (its lower half nearer, in front of the stand, its top
 *  high across the room); clockwise, once round every 2 s. */
const ORB = { x: 212, y: 172, rx: 152, ry: 94 };
const ORBIT = 2;
const CUT_R = 26;
/** The pizza they guard: small, on an offering stand left of centre. */
const PIZZA = { x: 206, y: 200, w: 76 };

/** A cutter's place on its orbit at time t (b: 0 or 1, opposite each other): where, how big, how near (−1 far … 1). */
function cutterAt(b: number, t: number): { x: number; y: number; s: number; near: number; a: number } {
  const a = (TAU * t) / ORBIT + b * Math.PI + 0.35;
  const near = Math.sin(a);
  return { x: ORB.x + Math.cos(a) * ORB.rx, y: ORB.y + near * ORB.ry, s: 1 + near * 0.14, near, a };
}

/** The dives: Tattoo Tony's foot (bare toes, a black leg) tries for the pizza three times a loop, diving in from the
 *  upper right; each time the second cutter, sweeping round the ring's upper right, clangs into its toes. `at` is the
 *  cutter's angle on the ring then (a = 2πt/ORBIT + π + 0.35), `w` the foot's width. */
const DIVES = [
  { at: -0.26, off: 0, w: 104 },
  { at: -0.4, off: 2, w: 98 },
  { at: -0.12, off: 4, w: 108 },
].map((d) => {
  const b = 1;
  const t = ((((d.at - 0.35) / Math.PI - 1) % 2) + 2) % 2 + d.off;
  return { t, w: d.w, b, id: 'tony' };
});
const IN = 0.7;
const OUT = 1.15;
/** How long the foot is held on the cutter at the clang. */
const HOLD = 0.1;
/** The still: the clang, the foot on the cutter, the sparks just thrown. */
const STILL_T = DIVES[0].t + 0.04;

// ——— the garden ———

function sky(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, DOOR.top, 0, 140);
  g.addColorStop(0, '#4a5a8e');
  g.addColorStop(0.35, '#b88aa0');
  g.addColorStop(0.7, '#f4b47e');
  g.addColorStop(1, '#ffdca0');
  ctx.fillStyle = g;
  ctx.fillRect(DOOR.x0, DOOR.top, DOOR.x1 - DOOR.x0, 120);
  // the sun's bloom and its disc low over the far ridge
  glowFast(ctx, SUN.x, SUN.y, 200, '#ffd8a0', 0.55);
  glowFast(ctx, SUN.x, SUN.y, 70, '#fff0c8', 0.8);
  ctx.fillStyle = '#fff8e4';
  ctx.beginPath();
  ctx.arc(SUN.x, SUN.y, 13, 0, TAU);
  ctx.fill();
  // thin bands of cloud lit from below
  for (let i = 0; i < 7; i++) {
    const y = 44 + i * 9 + hash(i) * 6;
    const x = DOOR.x0 + hash(i + 3) * 360;
    const l = 70 + hash(i + 5) * 120;
    const cg = ctx.createLinearGradient(0, y - 3, 0, y + 3);
    cg.addColorStop(0, rgba('#ffe8c8', 0));
    cg.addColorStop(0.6, rgba(i < 3 ? '#e8b0a8' : '#ffd8b0', 0.55));
    cg.addColorStop(1, rgba('#a07890', 0));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(x + l / 2, y, l / 2, 3 + hash(i + 7) * 2, 0, 0, TAU);
    ctx.fill();
  }
}

/** A ridge line: a soft jagged profile across the doorway at base y, peaks to `amp`. */
function ridge(ctx: Ctx, base: number, amp: number, seed: number, col: string, lit: string): void {
  const pts: [number, number][] = [];
  for (let x = DOOR.x0 - 10; x <= DOOR.x1 + 10; x += 6) {
    const u = x / 90 + seed;
    const h = (Math.sin(u) * 0.5 + Math.sin(u * 2.3 + seed) * 0.3 + Math.sin(u * 5.1 + seed * 2) * 0.12 + 1) * 0.5;
    pts.push([x, base - h * amp]);
  }
  ctx.beginPath();
  ctx.moveTo(DOOR.x0 - 10, 150);
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.lineTo(DOOR.x1 + 10, 150);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, base - amp, 0, base + 10);
  g.addColorStop(0, col);
  g.addColorStop(1, lit);
  ctx.fillStyle = g;
  ctx.fill();
  // its crest caught by the sun on the side towards it
  ctx.strokeStyle = rgba('#ffe0b0', 0.35);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const [i, [x, y]] of pts.entries()) {
    if (Math.abs(x - SUN.x) > 160) continue;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

/** A band of mist lying in the valley (soft lobes). */
function mistBand(ctx: Ctx, y: number, h: number, a: number, seed: number): void {
  for (let i = 0; i < 16; i++) {
    const x = DOOR.x0 - 20 + (i / 15) * (DOOR.x1 - DOOR.x0 + 40) + (hash(seed + i) - 0.5) * 30;
    const r = h * (1.2 + hash(seed + i + 9));
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, rgba('#fff0dc', a));
    g.addColorStop(1, rgba('#fff0dc', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.8, r * 0.6, 0, 0, TAU);
    ctx.fill();
  }
}

/** A black pine: a leaning trunk and flat pads of needles, lit along their tops from the sun. */
function pine(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.strokeStyle = '#2a1e1c';
  ctx.lineCap = 'round';
  ctx.lineWidth = 7 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x - 10 * s, y - 30 * s, x + 24 * s, y - 50 * s, x + 6 * s, y - 86 * s);
  ctx.stroke();
  ctx.lineWidth = 3.5 * s;
  for (const [bx, by, ex, ey] of [
    [x + 4, y - 40, x - 34, y - 52],
    [x + 10, y - 62, x + 46, y - 70],
    [x + 6, y - 80, x - 24, y - 92],
  ]) {
    ctx.beginPath();
    ctx.moveTo(bx * 1, by);
    ctx.quadraticCurveTo((bx + ex) / 2, by - 10 * s, ex, ey);
    ctx.stroke();
  }
  for (const [px, py, pr] of [
    [x - 38, y - 56, 24],
    [x + 48, y - 74, 26],
    [x - 26, y - 96, 20],
    [x + 8, y - 98, 22],
    [x + 18, y - 46, 16],
  ]) {
    ctx.fillStyle = '#26342a';
    ctx.beginPath();
    ctx.ellipse(px, py, pr * s, pr * 0.42 * s, 0, 0, TAU);
    ctx.fill();
    // the needles' tufts on the pad's top, the sun along its upper edge
    ctx.fillStyle = '#3a4a34';
    ctx.beginPath();
    ctx.ellipse(px - pr * 0.1 * s, py - pr * 0.12 * s, pr * 0.82 * s, pr * 0.26 * s, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffd090', 0.55);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(px, py, pr * s, pr * 0.42 * s, 0, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.strokeStyle = '#2a1e1c';
    ctx.lineWidth = 3.5 * s;
  }
}

/** A stone lantern (tōrō): its cap, the light box, the post, the base; dim warm light in its window. */
function lantern(ctx: Ctx, x: number, y: number): void {
  const st = '#8a8478';
  solid(ctx, (p) => p.rect(x - 9, y - 10, 18, 10), { x: x - 9, y: y - 10, w: 18, h: 10 }, 'stone', st, { line: 1, ink: INK });
  solid(ctx, (p) => p.rect(x - 4, y - 34, 8, 24), { x: x - 4, y: y - 34, w: 8, h: 24 }, 'stone', st, { line: 1, ink: INK });
  solid(ctx, (p) => p.rect(x - 10, y - 50, 20, 16), { x: x - 10, y: y - 50, w: 20, h: 16 }, 'stone', st, { line: 1, ink: INK });
  ctx.fillStyle = '#ffd890';
  ctx.fillRect(x - 4, y - 46, 8, 8);
  glowFast(ctx, x, y - 42, 12, '#ffc870', 0.4);
  solid(
    ctx,
    (p) => {
      p.moveTo(x - 20, y - 50);
      p.quadraticCurveTo(x - 6, y - 56, x, y - 64);
      p.quadraticCurveTo(x + 6, y - 56, x + 20, y - 50);
      p.closePath();
    },
    { x: x - 20, y: y - 64, w: 40, h: 14 },
    'stone',
    st,
    { line: 1, ink: INK },
  );
  ctx.fillStyle = rgba('#ffe0b0', 0.45);
  ctx.fillRect(x + 4, y - 49, 6, 1.4);
}

function garden(ctx: Ctx): void {
  sky(ctx);
  ridge(ctx, 116, 34, 1.3, '#a890a8', '#e8c0a8');
  mistBand(ctx, 114, 8, 0.5, 10);
  ridge(ctx, 126, 30, 4.1, '#7a7090', '#c8a8a8');
  mistBand(ctx, 124, 8, 0.45, 30);
  ridge(ctx, 136, 24, 7.7, '#4e5068', '#9a8a98');
  mistBand(ctx, 134, 7, 0.4, 50);
  // the garden: a mossy bank, the pond with the sun lying in it, gravel raked in lines
  const bank = ctx.createLinearGradient(0, 128, 0, 146);
  bank.addColorStop(0, '#4a5a40');
  bank.addColorStop(1, '#2e3a2a');
  ctx.fillStyle = bank;
  ctx.fillRect(DOOR.x0, 132, DOOR.x1 - DOOR.x0, 16);
  ctx.fillStyle = '#d8c8a8';
  ctx.beginPath();
  ctx.ellipse(SUN.x - 20, 140, 130, 6, 0, 0, TAU);
  ctx.fill();
  const pond = ctx.createLinearGradient(0, 136, 0, 146);
  pond.addColorStop(0, '#f0c8a0');
  pond.addColorStop(1, '#8a7890');
  ctx.fillStyle = pond;
  ctx.beginPath();
  ctx.ellipse(SUN.x - 6, 141, 74, 4.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#fff4d8', 0.85);
  ctx.fillRect(SUN.x - 3, 137.5, 6, 6);
  for (let i = 0; i < 9; i++) {
    ctx.strokeStyle = rgba('#ffe8c0', 0.35);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(SUN.x - 30 + hash(i) * 50, 138 + i * 0.9);
    ctx.lineTo(SUN.x - 20 + hash(i + 1) * 50, 138 + i * 0.9);
    ctx.stroke();
  }
  lantern(ctx, 150, 146);
  pine(ctx, 430, 148, 1);
  // a low clipped shrub or two
  for (const [x, r] of [
    [200, 12],
    [250, 9],
    [470, 14],
  ]) {
    ctx.fillStyle = '#2e3c2a';
    ctx.beginPath();
    ctx.ellipse(x, 144, r, r * 0.55, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffd090', 0.3);
    ctx.beginPath();
    ctx.ellipse(x - 2, 141, r * 0.7, r * 0.25, 0, Math.PI, TAU);
    ctx.fill();
  }
  // the veranda: dark boards running across, wet with dew, the sky lying in them
  const vg = ctx.createLinearGradient(0, 147, 0, SILL);
  vg.addColorStop(0, '#6a4a38');
  vg.addColorStop(1, '#3a261c');
  ctx.fillStyle = vg;
  ctx.fillRect(DOOR.x0, 147, DOOR.x1 - DOOR.x0, SILL - 147);
  ctx.fillStyle = rgba('#ffd8a8', 0.35);
  ctx.fillRect(DOOR.x0, 148, DOOR.x1 - DOOR.x0, 2);
  const sh = ctx.createLinearGradient(SUN.x - 60, 0, SUN.x + 60, 0);
  sh.addColorStop(0, rgba('#ffe0b0', 0));
  sh.addColorStop(0.5, rgba('#ffe0b0', 0.5));
  sh.addColorStop(1, rgba('#ffe0b0', 0));
  ctx.fillStyle = sh;
  ctx.fillRect(SUN.x - 60, 150, 120, SILL - 151);
  ctx.strokeStyle = rgba('#1a0e0a', 0.4);
  ctx.lineWidth = 0.8;
  for (const y of [151, 154.5, 158]) {
    ctx.beginPath();
    ctx.moveTo(DOOR.x0, y);
    ctx.lineTo(DOOR.x1, y);
    ctx.stroke();
  }
}

// ——— the room ———

/** A post or a beam of dark cypress: its wood grain, lit on the edge towards the doorway. */
function timber(ctx: Ctx, x: number, y: number, w0: number, h0: number, litSide: 'l' | 'r' | 'b'): void {
  solid(ctx, (p) => p.rect(x, y, w0, h0), { x, y, w: w0, h: h0 }, 'wood', '#2e1a12', { line: 1.2, ink: INK });
  texture(ctx, 'wood', new Path2D(`M${x} ${y}h${w0}v${h0}h${-w0}z`), { x, y, w: w0, h: h0 }, { scale: 60, rot: w0 > h0 ? 0 : Math.PI / 2, alpha: 0.6 });
  ctx.fillStyle = rgba('#ffc890', 0.45);
  if (litSide === 'l') ctx.fillRect(x, y, 2, h0);
  else if (litSide === 'r') ctx.fillRect(x + w0 - 2, y, 2, h0);
  else ctx.fillRect(x, y + h0 - 2, w0, 2);
}

/** A slid-open shoji panel: its frame and lattice, its paper glowing with the dawn behind it (brighter low down, near
 *  the doorway). */
function shoji(ctx: Ctx, x: number, y: number, w0: number, h0: number, glow: number): void {
  const g = ctx.createLinearGradient(x, 0, x + w0, 0);
  g.addColorStop(0, rgba('#f4d8b0', 1));
  g.addColorStop(1, rgba('#ffe8c8', 1));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w0, h0);
  const vg = ctx.createLinearGradient(0, y, 0, y + h0);
  vg.addColorStop(0, rgba('#8a5a40', 0.45 * (1 - glow)));
  vg.addColorStop(0.6, rgba('#8a5a40', 0.1));
  vg.addColorStop(1, rgba('#ffd8a0', 0.25 * glow));
  ctx.fillStyle = vg;
  ctx.fillRect(x, y, w0, h0);
  ctx.strokeStyle = '#3a2418';
  ctx.lineWidth = 1.6;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + (w0 * i) / 3, y);
    ctx.lineTo(x + (w0 * i) / 3, y + h0);
    ctx.stroke();
  }
  for (let j = 1; j < 7; j++) {
    ctx.beginPath();
    ctx.moveTo(x, y + (h0 * j) / 7);
    ctx.lineTo(x + w0, y + (h0 * j) / 7);
    ctx.stroke();
  }
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1.5, y + 1.5, w0 - 3, h0 - 3);
}

function room(ctx: Ctx): void {
  // the slid panels stacked at each side, glowing
  shoji(ctx, 0, 6, 40, SILL - 6, 0.6);
  shoji(ctx, 18, 10, 40, SILL - 10, 0.8);
  shoji(ctx, 520, 6, 40, SILL - 6, 0.6);
  shoji(ctx, 502, 10, 40, SILL - 10, 0.8);
  // the posts, the beam (kamoi) and the transom above it (a lattice against the dawn)
  ctx.fillStyle = '#2a1810';
  ctx.fillRect(0, 0, W, 8);
  for (let x = 12; x < W; x += 16) {
    ctx.fillStyle = rgba('#f0c8a0', 0.5);
    ctx.fillRect(x, 1, 10, 5);
  }
  timber(ctx, 0, 6, W, DOOR.top - 6, 'b');
  timber(ctx, DOOR.x0 - 12, DOOR.top, 12, SILL - DOOR.top + 2, 'r');
  timber(ctx, DOOR.x1, DOOR.top, 12, SILL - DOOR.top + 2, 'l');
  // the threshold rail
  timber(ctx, 0, SILL - 3, W, 5, 'b');
  // the hanging scroll's cord and a small bell on the beam (a touch of the room)
  ctx.strokeStyle = '#c8a030';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(530, DOOR.top);
  ctx.lineTo(530, DOOR.top + 18);
  ctx.stroke();
  solid(ctx, (p) => p.arc(530, DOOR.top + 22, 4.5, 0, TAU), { x: 525, y: DOOR.top + 17, w: 9, h: 9 }, 'chrome', '#c8a040', { line: 0.8, ink: INK });
}

// ——— the floor ———

/** Fill a floor quad between X0..X1 across and z0..z1 deep. */
function quad(ctx: Ctx, X0: number, X1: number, z0: number, z1: number): void {
  ctx.beginPath();
  ctx.moveTo(xAt(X0, z0), yAt(z0));
  ctx.lineTo(xAt(X1, z0), yAt(z0));
  ctx.lineTo(xAt(X1, z1), yAt(z1));
  ctx.lineTo(xAt(X0, z1), yAt(z1));
  ctx.closePath();
}

/** One mat X0..X1 across, D0..D1 deep (metres; z = 1 + D/2): its rush in a warm straw, a little different from its
 *  neighbours (mats age apart), the weave in fine lines along its length, the black cloth borders (heri) down its long
 *  sides, a seam at its short ends. `along` is which way it runs: 'x' across the room, 'd' away from us. */
function mat(ctx: Ctx, X0: number, X1: number, D0: number, D1: number, along: 'x' | 'd', tone: number): void {
  const zOf = (D: number) => 1 + D / 2;
  const z0 = zOf(D0);
  const z1 = zOf(D1);
  const g = ctx.createLinearGradient(0, yAt(z1), 0, yAt(z0));
  const far = ['#c8b070', '#c0ac6c', '#ccb674', '#bca868'][Math.floor(tone * 4)];
  const near = ['#7a6638', '#726034', '#806a3a', '#6e5e34'][Math.floor(tone * 4)];
  g.addColorStop(0, far);
  g.addColorStop(1, near);
  ctx.fillStyle = g;
  quad(ctx, X0, X1, z0, z1);
  ctx.fill();
  ctx.save();
  quad(ctx, X0, X1, z0, z1);
  ctx.clip();
  // the weave: fine lines along the mat
  if (along === 'x') {
    for (let D = D0; D < D1; D += 0.024) {
      const y = yAt(zOf(D));
      ctx.strokeStyle = rgba(Math.round(D / 0.024) % 2 ? '#fff0c0' : '#4a3a18', 0.2);
      ctx.lineWidth = Math.max(0.4, 2 / zOf(D));
      ctx.beginPath();
      ctx.moveTo(xAt(X0, zOf(D)), y);
      ctx.lineTo(xAt(X1, zOf(D)), y);
      ctx.stroke();
    }
  } else {
    for (let X = X0; X < X1; X += 0.03) {
      ctx.strokeStyle = rgba(Math.round(X / 0.03) % 2 ? '#fff0c0' : '#4a3a18', 0.18);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(xAt(X, z0), yAt(z0));
      ctx.lineTo(xAt(X, z1), yAt(z1));
      ctx.stroke();
    }
  }
  // the rush's sheen, brighter towards the light at the far end
  const sh = ctx.createLinearGradient(0, yAt(z1), 0, yAt(z0));
  sh.addColorStop(0, rgba('#fff0c8', 0.18));
  sh.addColorStop(1, rgba('#fff0c8', 0));
  ctx.fillStyle = sh;
  ctx.fillRect(0, yAt(z1), W, yAt(z0) - yAt(z1));
  ctx.restore();
  // the borders down its long sides: black cloth with a faint sheen on its near edge; seams at its ends
  const heri = 0.04;
  ctx.fillStyle = '#2e2632';
  if (along === 'x') {
    for (const [a, b] of [
      [D0, D0 + heri],
      [D1 - heri, D1],
    ]) {
      quad(ctx, X0, X1, zOf(a), zOf(b));
      ctx.fill();
    }
    ctx.fillStyle = rgba('#a898b8', 0.4);
    quad(ctx, X0, X1, zOf(D0), zOf(D0 + heri * 0.3));
    ctx.fill();
  } else {
    for (const [a, b] of [
      [X0, X0 + heri],
      [X1 - heri, X1],
    ]) {
      quad(ctx, a, b, z0, z1);
      ctx.fill();
    }
    ctx.fillStyle = rgba('#a898b8', 0.35);
    quad(ctx, X0 + heri * 0.7, X0 + heri, z0, z1);
    ctx.fill();
  }
  ctx.strokeStyle = rgba('#2a1e0c', 0.55);
  ctx.lineWidth = 0.9;
  quad(ctx, X0, X1, z0, z1);
  ctx.stroke();
}

/** The mats laid as a dojo's are: a band running away from us, a band across, a band away again (staggered half a mat),
 *  their borders drawing the floor in to the doorway; the low sun lying along them, the room's gloom at our end. */
function floor(ctx: Ctx): void {
  const Dmax = (zAt(SILL) - 1) * 2;
  const bands: [number, number, 'x' | 'd', number][] = [
    [0, 1.8, 'd', 0],
    [1.8, 2.7, 'x', 0.45],
    [2.7, Dmax + 0.4, 'd', 0.45],
  ];
  for (const [bi, [D0, D1, along, off]] of bands.entries()) {
    if (along === 'd') for (let X = -7 + off; X < 7; X += 0.9) mat(ctx, X, X + 0.9, D0, D1, along, hash(bi * 17 + X * 3.1));
    else for (let X = -7 + off; X < 7; X += 1.8) mat(ctx, X, X + 1.8, D0, D1, along, hash(bi * 17 + X * 3.1));
  }
  // the dawn coming in at the door: a warm pool on the mats by the sill, and the sun's sheen, a soft streak under it
  // coming straight at us along the weave
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const lg = ctx.createLinearGradient(0, SILL, 0, 236);
  lg.addColorStop(0, rgba('#ffc888', 0.45));
  lg.addColorStop(1, rgba('#ff9a58', 0));
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(DOOR.x0, SILL);
  ctx.lineTo(DOOR.x1, SILL);
  ctx.lineTo(DOOR.x1 + 120, 236);
  ctx.lineTo(DOOR.x0 - 180, 236);
  ctx.closePath();
  ctx.fill();
  for (let k = 0; k < 44; k++) {
    const y = SILL + 2 + (k / 44) ** 1.3 * (H - SILL);
    const z = zAt(y);
    const f = (y - SILL) / (H - SILL);
    const half = 20 + 120 * f;
    const a = 0.3 * (1 - f) * (0.6 + 0.4 * hash(k));
    const cx = SUN.x + (y - SILL) * 0.25;
    const sg = ctx.createLinearGradient(cx - half, 0, cx + half, 0);
    sg.addColorStop(0, rgba('#ffe0a8', 0));
    sg.addColorStop(0.5, rgba('#fff0c8', a));
    sg.addColorStop(1, rgba('#ffe0a8', 0));
    ctx.fillStyle = sg;
    ctx.fillRect(cx - half, y, half * 2, Math.max(1, 3 / z));
  }
  ctx.restore();
  // the room's gloom at our end and in the corners (plain darkening)
  const ng = ctx.createLinearGradient(0, SILL, 0, H);
  ng.addColorStop(0, rgba('#2a1424', 0));
  ng.addColorStop(0.5, rgba('#2a1424', 0.12));
  ng.addColorStop(1, rgba('#2a1424', 0.5));
  ctx.fillStyle = ng;
  ctx.fillRect(0, SILL, W, H - SILL);
  for (const [cx, dir] of [
    [0, 1],
    [W, -1],
  ]) {
    const cg = ctx.createLinearGradient(cx, 0, cx + dir * 150, 0);
    cg.addColorStop(0, rgba('#2a1424', 0.45));
    cg.addColorStop(1, rgba('#2a1424', 0));
    ctx.fillStyle = cg;
    ctx.fillRect(dir > 0 ? 0 : W - 150, SILL, 150, H - SILL);
  }
  // the sill's shadow along the mats' back edge
  const sg = ctx.createLinearGradient(0, SILL + 2, 0, SILL + 8);
  sg.addColorStop(0, rgba('#1a0e0a', 0.45));
  sg.addColorStop(1, rgba('#1a0e0a', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(0, SILL + 2, W, 6);
}

/** The pizza they guard, on a sanbō (a plain cypress offering stand: a tray on a box with its cut-outs), a wooden
 *  practice sword laid on the mats nearby. */
function stand(ctx: Ctx): void {
  const { x, y, w: pw } = PIZZA;
  const base = y + 46;
  // its shadow on the mats, thrown at us by the low sun
  const sg = ctx.createRadialGradient(x - 10, base + 8, 2, x - 10, base + 8, 56);
  sg.addColorStop(0, rgba('#2a1420', 0.6));
  sg.addColorStop(1, rgba('#2a1420', 0));
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(x - 12, base + 10, 56, 13, -0.1, 0, TAU);
  ctx.fill();
  const wood = '#d8b884';
  // the box: its front face with the cut-out, its side in shade
  solid(ctx, (p) => p.rect(x - 26, y + 14, 52, base - y - 14), { x: x - 26, y: y + 14, w: 52, h: base - y - 14 }, 'wood', wood, { line: 1.1, ink: INK });
  ctx.fillStyle = rgba('#3a2010', 0.7);
  ctx.beginPath();
  ctx.moveTo(x - 9, base);
  ctx.lineTo(x - 9, y + 30);
  ctx.quadraticCurveTo(x, y + 22, x + 9, y + 30);
  ctx.lineTo(x + 9, base);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#ffe0b0', 0.4);
  ctx.fillRect(x - 26, y + 14, 52, 1.5);
  // the tray: a shallow square rim seen from a little above
  solid(
    ctx,
    (p) => {
      p.moveTo(x - 44, y + 6);
      p.lineTo(x + 44, y + 6);
      p.lineTo(x + 40, y + 16);
      p.lineTo(x - 40, y + 16);
      p.closePath();
    },
    { x: x - 44, y: y + 6, w: 88, h: 10 },
    'wood',
    wood,
    { line: 1.1, ink: INK },
  );
  ctx.fillStyle = rgba('#fff0d0', 0.55);
  ctx.fillRect(x - 43, y + 6, 86, 1.3);
  pizzaSolid(ctx, 'pepperoni', x, y, pw, 0.36, { thick: 0.08 });
  // the dawn catching its far crust
  ctx.strokeStyle = rgba('#ffe0a0', 0.65);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x, y, pw * 0.46, pw * 0.36 * 0.46, 0, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  // a bokken lying on the mats
  ctx.save();
  ctx.translate(150, 284);
  ctx.rotate(-0.08);
  solid(
    ctx,
    (p) => {
      p.moveTo(-80, -2);
      p.quadraticCurveTo(0, -7, 74, -5);
      p.quadraticCurveTo(82, -1, 74, 2.5);
      p.quadraticCurveTo(0, 0, -80, 3.5);
      p.closePath();
    },
    { x: -80, y: -7, w: 162, h: 11 },
    'wood',
    '#b8885a',
    { line: 1, ink: INK },
  );
  ctx.fillStyle = '#1e1416';
  ctx.fillRect(-40, -5, 4.5, 9);
  ctx.restore();
}

/** Two floor cushions (zabuton) at the lower right, one on the other, a tea bowl on the mats beside them. */
function cushions(ctx: Ctx): void {
  const sg = ctx.createRadialGradient(516, 292, 2, 516, 292, 70);
  sg.addColorStop(0, rgba('#2a1420', 0.5));
  sg.addColorStop(1, rgba('#2a1420', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(400, 240, 160, 60);
  for (const [cx, cy, col] of [
    [520, 278, '#5a1a20'],
    [526, 264, '#6e2024'],
  ] as const) {
    const top = (p: Ctx) => {
      p.moveTo(cx - 70, cy);
      p.quadraticCurveTo(cx - 66, cy - 16, cx - 46, cy - 18);
      p.lineTo(cx + 50, cy - 18);
      p.quadraticCurveTo(cx + 74, cy - 16, cx + 76, cy);
      p.quadraticCurveTo(cx + 74, cy + 12, cx + 50, cy + 12);
      p.lineTo(cx - 46, cy + 12);
      p.quadraticCurveTo(cx - 68, cy + 12, cx - 70, cy);
      p.closePath();
    };
    solid(ctx, top, { x: cx - 70, y: cy - 18, w: 146, h: 30 }, 'canvas', col, { line: 1.2, ink: INK });
    // the tufts' stitches and the dawn along the far edge
    ctx.fillStyle = rgba('#e8c060', 0.8);
    for (const dx of [-24, 26]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy - 3, 1.6, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = rgba('#ffc8a0', 0.5);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - 44, cy - 17);
    ctx.lineTo(cx + 48, cy - 17);
    ctx.stroke();
  }
  // a tea bowl
  solid(
    ctx,
    (p) => {
      p.moveTo(428, 262);
      p.quadraticCurveTo(430, 280, 442, 281);
      p.quadraticCurveTo(454, 280, 456, 262);
      p.closePath();
    },
    { x: 428, y: 262, w: 28, h: 19 },
    'stone',
    '#3a4a44',
    { line: 1, ink: INK },
  );
  ctx.fillStyle = '#5a8a4a';
  ctx.beginPath();
  ctx.ellipse(442, 262, 13, 3, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#ffe0b0', 0.6);
  ctx.beginPath();
  ctx.ellipse(442, 262, 13, 3, 0, Math.PI, TAU);
  ctx.stroke();
}

function world(ctx: Ctx): void {
  garden(ctx);
  room(ctx);
  floor(ctx);
  stand(ctx);
  cushions(ctx);
}

// ——— the parts: the foot, the cutter ———

const DAWN: FootLight = {
  key: { from: [0.3, -0.9], lit: '#ffe8cc', shade: '#6a5a78' },
  wash: '#fff0e4',
  bounce: { col: '#ffcf8a', a: 0.4 },
  rims: [
    { from: [0.25, -1], col: '#ffd8a0', a: 1, w: 3.5 },
    { from: [-0.9, -0.2], col: '#ffc890', a: 0.7, w: 2.2 },
  ],
};

interface Parts {
  dive: LitFoot[];
  hit: LitFoot[];
  col: HTMLCanvasElement[];
  cutter: HTMLCanvasElement;
  blade: HTMLCanvasElement;
}

/** A pizza cutter seen face on, painted once about its wheel's hub: the steel wheel (brushed in rings, its bevelled
 *  edge bright), the fork and the hub's red cap, the red handle running out to the right (the cutter spins about the
 *  hub). `blade` is the wheel alone (it turns under the handle as a disc does: the same at any angle). */
function cutterSprite(): { cutter: HTMLCanvasElement; blade: HTMLCanvasElement } {
  const R = CUT_R;
  const S = R + 86;
  const [c, x] = makeCanvas(S * 2, S * 2);
  x.translate(S, S);
  // the handle: a ferrule then the red lacquered grip, rounded at its end
  solid(x, (p) => p.rect(R - 4, -4, 18, 8), { x: R - 4, y: -4, w: 18, h: 8 }, 'chrome', '#b8c0c8', { line: 1, ink: INK });
  solid(
    x,
    (p) => {
      p.moveTo(R + 12, -6.5);
      p.lineTo(R + 70, -7.5);
      p.quadraticCurveTo(R + 80, 0, R + 70, 7.5);
      p.lineTo(R + 12, 6.5);
      p.closePath();
    },
    { x: R + 12, y: -8, w: 70, h: 16 },
    'plastic',
    '#c8241c',
    { line: 1.2, ink: INK },
  );
  x.fillStyle = rgba('#ffd8c8', 0.55);
  x.fillRect(R + 16, -5, 54, 1.6);
  x.fillStyle = '#1e1416';
  x.beginPath();
  x.arc(R + 70, 0, 2, 0, TAU);
  x.fill();
  // the fork from the ferrule to the hub
  solid(x, (p) => p.rect(-2, -3.5, R + 4, 7), { x: -2, y: -3.5, w: R + 4, h: 7 }, 'chrome', '#c8d0d8', { line: 1, ink: INK });
  const [b, bx] = makeCanvas(R * 2 + 8, R * 2 + 8);
  bx.translate(R + 4, R + 4);
  // the wheel: polished steel mirroring the room, the dawn's gold above its horizon, the mats' straw and the room's
  // shade below, a hard line where they meet; a bevel round its edge ground bright
  bx.save();
  bx.beginPath();
  bx.arc(0, 0, R, 0, TAU);
  bx.clip();
  const mg = bx.createLinearGradient(-R * 0.4, -R, R * 0.4, R);
  mg.addColorStop(0, '#fff2dc');
  mg.addColorStop(0.3, '#f0c8a0');
  mg.addColorStop(0.47, '#c8a0a0');
  mg.addColorStop(0.5, '#4a3a44');
  mg.addColorStop(0.62, '#8a7a5a');
  mg.addColorStop(1, '#2a2028');
  bx.fillStyle = mg;
  bx.fillRect(-R, -R, R * 2, R * 2);
  // brushed rings
  for (let k = 0; k < 11; k++) {
    bx.strokeStyle = rgba(k % 2 ? '#ffffff' : '#1a1418', 0.1);
    bx.lineWidth = 1;
    bx.beginPath();
    bx.arc(0, 0, 8 + k * 1.6, 0, TAU);
    bx.stroke();
  }
  // the bevel: a ring ground at an angle, catching the light on the top left, dark on the bottom right
  const bg = bx.createLinearGradient(-R, -R, R, R);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(0.45, '#c8c0c8');
  bg.addColorStop(0.6, '#5a5060');
  bg.addColorStop(1, '#2a2430');
  bx.strokeStyle = bg;
  bx.lineWidth = 5;
  bx.beginPath();
  bx.arc(0, 0, R - 2.5, 0, TAU);
  bx.stroke();
  bx.restore();
  bx.strokeStyle = INK;
  bx.lineWidth = 1.2;
  bx.beginPath();
  bx.arc(0, 0, R, 0, TAU);
  bx.stroke();
  bx.strokeStyle = rgba('#ffffff', 0.95);
  bx.lineWidth = 1.2;
  bx.beginPath();
  bx.arc(0, 0, R - 0.8, Math.PI * 1.05, Math.PI * 1.55);
  bx.stroke();
  // the hub: a red cap with its rivet
  solid(bx, (p) => p.arc(0, 0, 7, 0, TAU), { x: -7, y: -7, w: 14, h: 14 }, 'plastic', '#c8241c', { line: 1, ink: INK });
  bx.fillStyle = '#e8e8e8';
  bx.beginPath();
  bx.arc(-1, -1, 2, 0, TAU);
  bx.fill();
  return { cutter: c, blade: b };
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const dive: LitFoot[] = [];
  const hit: LitFoot[] = [];
  const col: HTMLCanvasElement[] = [];
  for (const d of DIVES) {
    const a = legTop(yield* litFootSteps(d.id, pose({ curl: -0.15, wiggle: [0.2, -0.1, 0.15, -0.1, 0.25] }), d.w, { leg: 34, light: DAWN }));
    yield;
    const b = legTop(yield* litFootSteps(d.id, pose({ curl: -0.75, wiggle: [-0.8, 0.7, -0.6, 0.8, -0.8] }), d.w, { leg: 34, light: DAWN }));
    yield;
    dive.push(a);
    hit.push(b);
    col.push(legColumn(a, { col: '#3a2a3a', a: 0.35 }, 60));
  }
  const { cutter, blade } = cutterSprite();
  return (partsC.v = { dive, hit, col, cutter, blade });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the beats ———


/** Dive i's foot at time t: its sole's place, its lean, squash, whether it's been hit, how far it's gone up out of the
 *  card (0…1); null when it's off the card. */
function diveAt(i: number, t: number): { x: number; y: number; tilt: number; sx: number; sy: number; hit: boolean; k: number; out: number } | null {
  const d = DIVES[i];
  let k = t - d.t;
  if (k < -LOOP / 2) k += LOOP;
  if (k > LOOP / 2) k -= LOOP;
  if (k < -IN || k > OUT) return null;
  const c = cutterAt(d.b, d.t);
  // where it meets the cutter: its toes on the wheel's top right
  const cx = c.x + 8;
  const cy = c.y - CUT_R * c.s * 0.6;
  if (k <= 0) {
    // diving in from the upper right at the pizza, toes first, speeding up
    const u = 1 + k / IN;
    const e = u * u;
    return { x: lerp(cx + 170, cx, e), y: lerp(cy - 190, cy, e), tilt: 0.36 - 0.1 * e, sx: 1 - 0.04 * e, sy: 1 + 0.07 * e, hit: false, k, out: 0 };
  }
  // the clang: held on the cutter a moment, squashed, then knocked back up and out on an arc, wobbling, toes splayed
  if (k < HOLD) {
    const sq = Math.sin((Math.PI * k) / HOLD);
    return { x: cx + 4 * sq, y: cy - 2 * sq, tilt: 0.26 - sq * 0.06, sx: 1 + sq * 0.16, sy: 1 - sq * 0.18, hit: true, k, out: 0 };
  }
  // knocked back up and right, tumbling, slowing to hang a moment toes splayed, then gone up out of the card
  const u = (k - HOLD) / (OUT - HOLD);
  const a = Math.min(1, u / 0.45);
  const ea = 1 - (1 - a) * (1 - a);
  const out = Math.max(0, (u - 0.7) / 0.3);
  return {
    x: cx + ea * 105 + out * 60,
    y: cy - ea * 92 - out * out * 260,
    tilt: 0.24 + Math.sin(u * 14) * 0.2 * (1 - u) + out * 0.2,
    sx: 1,
    sy: 1,
    hit: true,
    k,
    out,
  };
}

// ——— live layers ———

/** The mist drifting along the valley (soft lobes, whole loops across), and motes turning in the light. */
const mistC = C.slot<HTMLCanvasElement>();
function mistSprite(): HTMLCanvasElement {
  if (mistC.v) return mistC.v;
  const [c, x] = makeCanvas(96, 24);
  const g = x.createRadialGradient(48, 12, 1, 48, 12, 46);
  g.addColorStop(0, rgba('#fff2e0', 1));
  g.addColorStop(1, rgba('#fff2e0', 0));
  x.fillStyle = g;
  x.scale(1, 0.26);
  x.fillRect(0, 0, 96, 96);
  return (mistC.v = c);
}

function mist(ctx: Ctx, t: number): void {
  const m = mistSprite();
  ctx.save();
  ctx.beginPath();
  ctx.rect(DOOR.x0, DOOR.top, DOOR.x1 - DOOR.x0, SILL - 13 - DOOR.top);
  ctx.clip();
  const span = DOOR.x1 - DOOR.x0 + 200;
  for (let i = 0; i < 9; i++) {
    const ph = (t * cyc(0.06 + (i % 3) * 0.02) + hash(i + 40)) % 1;
    const x = DOOR.x0 - 100 + ph * span;
    const y = 112 + (i % 3) * 10 + hash(i + 41) * 4;
    ctx.globalAlpha = 0.28 + 0.15 * hash(i + 42);
    ctx.drawImage(m, x - 70, y - 9, 140, 18);
  }
  ctx.restore();
}

function motes(ctx: Ctx, t: number): void {
  for (let i = 0; i < 22; i++) {
    const ph = (t * cyc(0.08 + hash(i) * 0.06) + hash(i + 1)) % 1;
    const x = DOOR.x0 + 30 + hash(i + 2) * 380 + Math.sin(ph * TAU + i) * 10;
    const y = 250 - ph * 200;
    const a = Math.sin(ph * Math.PI) * 0.55;
    glowFast(ctx, x, y, 2.4, '#ffe8c0', a);
  }
}

/** A cutter's shadow on the mats under it (soft, stretched at us by the low sun). */
function cutterShadow(ctx: Ctx, b: number, t: number): void {
  const c = cutterAt(b, t);
  const fy = 214 + c.near * 46;
  const fx = c.x + (c.x - SUN.x) * 0.1;
  const s = c.s;
  const g = ctx.createRadialGradient(fx, fy, 1, fx, fy, 30 * s);
  g.addColorStop(0, rgba('#2a1428', 0.5));
  g.addColorStop(0.6, rgba('#2a1428', 0.25));
  g.addColorStop(1, rgba('#2a1428', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(fx, fy, 30 * s, 6 * s, 0, 0, TAU);
  ctx.fill();
  // its red-hot glow lying on the mats in front of the shadow
  ctx.save();
  ctx.scale(1, 0.3);
  glowFast(ctx, c.x, (fy - 10) / 0.3, 60 * s, '#ff8a40', 0.22);
  ctx.restore();
}

/** The ring the cutters run on: a faint line of heat in the air round the pizza. */
function track(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [lw, a] of [
    [10, 0.08],
    [2.4, 0.22],
  ] as const) {
    ctx.strokeStyle = rgba('#ffb070', a);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.ellipse(ORB.x, ORB.y, ORB.rx, ORB.ry, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

/** A cutter's trail: the stretch of orbit it has just swept, red-hot to gold to white near it, fading behind. */
function trail(ctx: Ctx, b: number, t: number): void {
  const N = 18;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let q = 0; q < N; q++) {
    const u0 = q / N;
    const u1 = (q + 1) / N;
    const p0 = cutterAt(b, t - (1 - u0) * 0.62);
    const p1 = cutterAt(b, t - (1 - u1) * 0.62);
    const k = u1;
    for (const [lw, col, al] of [
      [16, '#ff3a14', 0.16],
      [7, '#ffb040', 0.45],
      [2.4, '#fff4d8', 0.85],
    ] as const) {
      ctx.strokeStyle = rgba(col, al * k * k);
      ctx.lineWidth = lw * (0.3 + 0.7 * k) * p1.s;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** A cutter: spinning about its hub (the handle a blur of ghosts behind it), its wheel catching the dawn, sparks shed
 *  off its edge. */
function cutter(ctx: Ctx, P: Parts, b: number, t: number): void {
  const c = cutterAt(b, t);
  const spin = t * w(TAU * 1.2) + b * 2;
  const S = CUT_R + 86;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(c.s, c.s * 0.92);
  for (let g = 3; g >= 0; g--) {
    ctx.save();
    ctx.rotate(spin - g * 0.32);
    ctx.globalAlpha = g ? 0.22 / g : 1;
    ctx.drawImage(P.cutter, -S, -S, S * 2, S * 2);
    ctx.restore();
  }
  ctx.drawImage(P.blade, -CUT_R - 4, -CUT_R - 4);
  ctx.restore();
  // the dawn running round its edge
  const gx = c.x + Math.cos(-2.2) * CUT_R * c.s * 0.8;
  const gy = c.y + Math.sin(-2.2) * CUT_R * c.s * 0.8;
  glowFast(ctx, gx, gy, 9 * c.s, '#ffffff', 0.7 + 0.3 * Math.sin(spin * 2));
  glowFast(ctx, c.x, c.y, 34 * c.s, '#ff9040', 0.18);
  // sparks shed off the edge behind it, falling
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffd070', 0.8);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let q = 0; q < 5; q++) {
    const ph = (t * cyc(2.5) + q / 5) % 1;
    const p = cutterAt(b, t - ph * 0.25);
    const x = p.x + (hash(q + b * 9) - 0.5) * 20 - ph * 10;
    const y = p.y + CUT_R * 0.6 + ph * ph * 60;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 2, y - 5);
  }
  ctx.stroke();
  ctx.restore();
}

/** Dive i's foot: its shadow on the mats, its leg running up out of the card, it (splayed once hit). */
function diver(ctx: Ctx, P: Parts, i: number, t: number): void {
  const s = diveAt(i, t);
  if (!s) return;
  const d = DIVES[i];
  const lf = s.hit ? P.hit[i] : P.dive[i];
  const st = { tilt: s.tilt, sx: s.sx, sy: s.sy, lift: 0 };
  // its shadow far below on the mats, thrown at us (fading as the foot goes up out of the card: gone before the foot
  // is, not snapped off with it)
  const fy = 214 + (s.y - 100) * 0.25;
  const g = ctx.createRadialGradient(s.x + 10, fy, 1, s.x + 10, fy, d.w * 0.5);
  g.addColorStop(0, rgba('#3a2034', 0.32 * (1 - s.out) ** 2));
  g.addColorStop(1, rgba('#3a2034', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(s.x + 10, fy, d.w * 0.5, d.w * 0.12, 0, 0, TAU);
  ctx.fill();
  drawLegColumn(ctx, lf, P.col[i], st, s.x, s.y, d.w, 320);
  drawLitFoot(ctx, lf, st, s.x, s.y, d.w);
}

/** The clang: a white star of light where the cutter meets the sole, a ring, sparks flung out and falling to bounce on
 *  the mats. */
function clang(ctx: Ctx, t: number): void {
  for (const [i, d] of DIVES.entries()) {
    let k = t - d.t;
    if (k < -0.1) k += LOOP;
    if (k < 0 || k > 1.4) continue;
    const c = cutterAt(d.b, d.t);
    const x = c.x + 14;
    const y = c.y - CUT_R * c.s * 0.45;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (k < 0.18) {
      const f = 1 - k / 0.18;
      glowFast(ctx, x, y, 70 * f + 16, '#ffd890', 0.8 * f);
      glowFast(ctx, x + 4, y + 4, 14, '#ffffff', f);
      ctx.fillStyle = rgba('#ffffff', f);
      ctx.beginPath();
      for (let q = 0; q < 16; q++) {
        const an = (q / 16) * TAU + i;
        const r = q % 2 ? 5 : 30 + (q % 4 === 0 ? 16 : 0);
        ctx.lineTo(x + Math.cos(an) * r * (0.6 + 0.4 * f), y + Math.sin(an) * r * (0.6 + 0.4 * f));
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba('#ffd890', f * 0.8);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, 20 + k * 300, 8 + k * 110, 0, 0, TAU);
      ctx.stroke();
    }
    // sparks: thrown out and down, falling, bouncing once off the mats
    for (let q = 0; q < 32; q++) {
      const an = -Math.PI * 1.05 + hash(i * 40 + q) * Math.PI * 1.6;
      const sp = 90 + hash(i * 40 + q + 1) * 160;
      const life = 0.6 + hash(i * 40 + q + 2) * 0.8;
      if (k > life) continue;
      let px = x + Math.cos(an) * sp * k;
      let py = y + Math.sin(an) * sp * k + 300 * k * k;
      const floorY = 200 + hash(i * 40 + q + 3) * 90;
      let vy = Math.sin(an) * sp + 600 * k;
      if (py > floorY) {
        py = floorY - (py - floorY) * 0.3;
        vy = -vy * 0.3;
      }
      px = Math.min(W + 10, px);
      const a = 1 - k / life;
      const vx = Math.cos(an) * sp;
      const l = k < 0.25 ? 0.045 : 0.022;
      ctx.strokeStyle = rgba(q % 3 ? '#ffc050' : '#fff0c0', a);
      ctx.lineWidth = k < 0.25 ? 2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - vx * l, py - vy * l);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  mist(ctx, t);
  motes(ctx, t);
  track(ctx);
  cutterShadow(ctx, 0, t);
  cutterShadow(ctx, 1, t);
  // the far half of the orbit behind the feet, the near half in front
  const order = [0, 1].sort((a, b) => cutterAt(a, t).near - cutterAt(b, t).near);
  for (const b of order) if (cutterAt(b, t).near < 0) {
    trail(ctx, b, t);
    cutter(ctx, P, b, t);
  }
  for (let i = 0; i < DIVES.length; i++) diver(ctx, P, i, t);
  for (const b of order) if (cutterAt(b, t).near >= 0) {
    trail(ctx, b, t);
    cutter(ctx, P, b, t);
  }
  clang(ctx, t);
}

export const SAWBLADES_CARD: CardSceneSpec = {
  id: 'sawblades',
  frame: 'window',
  motion: 'moving',
  focus: { x: 330, y: 120, r: 120 },
  budget: 2.25 * 1048576,
  textures: ['wood'],
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff2e4', 0.03, { warm: '#ffc890', cool: '#5a4a80', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.42, '#0e0608', 0.5),
};

registerCardScene(SAWBLADES_CARD, (k) => {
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
