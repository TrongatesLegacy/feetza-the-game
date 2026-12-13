// Spiked Plates' card (Epic: a window, always moving): the urchin (the Epic gate, SP3). A sunlit rock pool at low tide,
// low over the water: the sea out to a bright horizon, wet dark rocks either side fringed with wrack and barnacles, gulls;
// the pool clear and turquoise, its floor of sand and pebbles seen through the water with sunlight's caustics swimming
// over it, anemones swaying, starfish, shells, a hermit crab. On a rock in the middle of it sits a big purple sea urchin,
// its spines graphic spikes. A foot (Patty, her leg running up out of the picture) comes down over it, curious,
// toes wiggling, and steps on it: the spines flare, a spike-burst flash, and she leaps straight up out of the pool in a
// spray of droplets, comes down in the water on the right with a splash, stunned (stars round her), then lifts and
// hovers back over the urchin to try again. Baby Toes stands on a rock at the left and flinches at the crunch.
//
// Far to near: sky, sea, rocks, the pool and its floor, the urchin's rock: painted once. Live: the caustics, glints, the
// anemones' tentacles, the urchin's spines (wiggling, flaring), the feet, the droplets, splashes and ripples, gulls.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { cloud, skyFill, sun } from '../../art/scene/sky';
import { dizzy } from '../../art/scene/fx';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('spikedplates');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
/** Whole cycles a loop, as cycles a second: for 0..1 phases that wrap at the loop. */
const cyc = (rate: number) => Math.max(1, Math.round(rate * LOOP)) / LOOP;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (x: number) => x * x * (3 - 2 * x);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#14202a';

/** The sea's horizon; the pool's far rim; the urchin (its centre, its body's radius, its spines' length). */
const HOR = 84;
const RIM = 140;
const URCHIN = { x: 292, y: 212, r: 34, spine: 46 };
/** The water's surface where the urchin's rock and the feet meet it. */
const WATER_Y = 240;

/** The stepper (Patty) over the urchin and where she comes down; Baby Toes on the rock at left. */
const PATTY = { id: 'patty', w: 92, x: URCHIN.x + 4, y: URCHIN.y - URCHIN.r - 22 };
const LAND = { x: 432, y: 272 };
const BABY = { id: 'baby', w: 62, x: 118, y: 206 };

/** The beats: Bob lowering till STEP; the flare and the leap; down in the water at SPLASH; stunned; lifting back from
 *  BACK0 to BACK1, hovering, lowering again. */
const STEP = 1.25;
const UP = STEP + 0.5;
const SPLASH = STEP + 1.0;
const BACK0 = SPLASH + 1.05;
const BACK1 = BACK0 + 1.2;
const STILL_T = STEP + 0.1;

// ——— the world ———

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: HOR + 2 }, [
    [0, '#2a78d0'],
    [0.6, '#6ab0ec'],
    [1, '#c8e6f8'],
  ]);
  sun(ctx, -20, -10, 30, { glow: '#fff4d0', a: 0.5, bloom: 8 });
  for (const [x, y, cw, ch] of [
    [120, 40, 140, 30],
    [420, 30, 120, 26],
    [530, 62, 90, 16],
    [250, 70, 110, 14],
  ] as const) {
    cloud(ctx, r, x, y, cw, ch, { lit: '#ffffff', body: '#e4eef8', shadow: '#9ab4d4', sunX: -20, sunY: -10, rim: 0.5, depth: 0.4, kind: 'cumulus', a: 0.9 });
  }
}

/** The sea out to the horizon: deep blue, lighter towards the horizon, swells in lines, a glitter path. */
function sea(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, HOR, 0, RIM);
  g.addColorStop(0, '#5a9ad0');
  g.addColorStop(1, '#1a5a9a');
  ctx.fillStyle = g;
  ctx.fillRect(0, HOR, W, RIM - HOR);
  for (let i = 0; i < 160; i++) {
    const y = HOR + 2 + (r() ** 1.6) * (RIM - HOR);
    const k = (y - HOR) / (RIM - HOR);
    const x = r() * W;
    ctx.strokeStyle = rgba(r() < 0.5 ? '#c8e8ff' : '#0a3a6a', 0.35);
    ctx.lineWidth = 0.6 + k;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 6 + k * 20, y);
    ctx.stroke();
  }
  // a far island and a sail
  ctx.fillStyle = '#7a9ab8';
  ctx.beginPath();
  ctx.moveTo(380, HOR + 1);
  ctx.quadraticCurveTo(410, HOR - 9, 450, HOR - 4);
  ctx.quadraticCurveTo(470, HOR - 6, 488, HOR + 1);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(196, HOR - 1);
  ctx.lineTo(200, HOR - 13);
  ctx.lineTo(203, HOR - 1);
  ctx.fill();
}

/** A wet rock mass in an outline: dark basalt, faceted planes lit towards the sun at the upper left, barnacles, a fringe
 *  of wrack at its foot, a wet glint. */
function rock(ctx: Ctx, r: R, pts: [number, number][], base: string, o: { wrack?: number; barn?: number } = {}): void {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  const path = (p: Ctx) => {
    p.moveTo(pts[0][0], pts[0][1]);
    for (const q of pts.slice(1)) p.lineTo(q[0], q[1]);
    p.closePath();
  };
  solid(ctx, path, box, 'stone', base, { line: 1.6, ink: '#0e1418', formSize: Math.min(box.w, box.h) * 0.5 });
  ctx.save();
  ctx.beginPath();
  path(ctx);
  ctx.clip();
  // facets: planes towards the light lit, away dark
  for (let i = 0; i < 14; i++) {
    const x = box.x + r() * box.w;
    const y = box.y + r() * box.h;
    const s = 10 + r() * box.w * 0.18;
    ctx.fillStyle = rgba(r() < 0.5 ? '#c8d8e0' : '#0a1218', 0.18);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + s, y - s * 0.4);
    ctx.lineTo(x + s * 0.7, y + s * 0.6);
    ctx.closePath();
    ctx.fill();
  }
  // the light along the top edges
  const lg = ctx.createLinearGradient(box.x, box.y, box.x + box.w * 0.4, box.y + box.h * 0.6);
  lg.addColorStop(0, rgba('#fff4e0', 0.35));
  lg.addColorStop(1, rgba('#fff4e0', 0));
  ctx.fillStyle = lg;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  // barnacles
  for (let i = 0; i < (o.barn ?? 40); i++) {
    const x = box.x + r() * box.w;
    const y = box.y + box.h * (0.4 + r() * 0.6);
    const s = 1 + r() * 2.2;
    ctx.fillStyle = '#d8d0c0';
    ctx.beginPath();
    ctx.arc(x, y, s, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#4a4438';
    ctx.beginPath();
    ctx.arc(x + s * 0.15, y + s * 0.1, s * 0.4, 0, TAU);
    ctx.fill();
  }
  // the wet sheen
  for (let i = 0; i < 8; i++) {
    const x = box.x + r() * box.w * 0.6;
    const y = box.y + r() * box.h * 0.5;
    ctx.strokeStyle = rgba('#ffffff', 0.4);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 6 + r() * 8, y - 2);
    ctx.stroke();
  }
  ctx.restore();
  // the wrack: olive bladderwrack hanging at its foot
  const n = o.wrack ?? 0;
  for (let i = 0; i < n; i++) {
    const x = box.x + 4 + r() * (box.w - 8);
    const y = box.y + box.h - 4 - r() * 6;
    const len = 8 + r() * 14;
    ctx.strokeStyle = r() < 0.5 ? '#5a5a1a' : '#7a6a20';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 8, y + len * 0.5, x + (r() - 0.5) * 6, y + len);
    ctx.stroke();
    ctx.fillStyle = '#8a7a28';
    ctx.beginPath();
    ctx.arc(x + (r() - 0.5) * 4, y + len * 0.6, 1.8, 0, TAU);
    ctx.fill();
  }
}

/** The pool's floor seen through clear water: sand, pebbles, shells, starfish, weed; painted before the water's tint. */
function floor(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, RIM, 0, H);
  g.addColorStop(0, '#9ab890');
  g.addColorStop(1, '#e8d8a8');
  ctx.fillStyle = g;
  ctx.fillRect(0, RIM, W, H - RIM);
  // sand ripples, finer further off
  for (let i = 0; i < 40; i++) {
    const y = RIM + 6 + (i / 40) ** 1.3 * (H - RIM);
    const k = (y - RIM) / (H - RIM);
    ctx.strokeStyle = rgba('#b8a070', 0.35);
    ctx.lineWidth = 0.8 + k * 1.6;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 10) ctx.lineTo(x, y + Math.sin(x / (14 + k * 20) + i) * (1 + k * 2));
    ctx.stroke();
    ctx.strokeStyle = rgba('#fff8e0', 0.3);
    ctx.lineWidth = 0.6 + k;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 10) ctx.lineTo(x, y - 1.5 - k + Math.sin(x / (14 + k * 20) + i) * (1 + k * 2));
    ctx.stroke();
  }
  // pebbles
  for (let i = 0; i < 140; i++) {
    const y = RIM + (r() ** 0.8) * (H - RIM);
    const k = (y - RIM) / (H - RIM);
    const x = r() * W;
    const s = (1.5 + r() * 3) * (0.4 + k * 1.2);
    const col = [ '#8a8478', '#a89a88', '#6a6a70', '#c8b8a0', '#7a5a4a'][Math.floor(r() * 5)];
    ctx.fillStyle = rgba('#3a3020', 0.3);
    ctx.beginPath();
    ctx.ellipse(x + s * 0.3, y + s * 0.25, s * 1.1, s * 0.55, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.6, r(), 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.35);
    ctx.beginPath();
    ctx.ellipse(x - s * 0.3, y - s * 0.2, s * 0.35, s * 0.18, 0, 0, TAU);
    ctx.fill();
  }
  // shells: cockles and a scallop, a winkle
  for (const [x, y, s, kind] of [
    [222, 284, 13, 0],
    [330, 296, 11, 1],
    [548, 236, 9, 0],
    [60, 250, 8, 1],
    [186, 254, 7, 2],
    [440, 230, 7, 2],
    [270, 272, 8, 1],
    [120, 298, 10, 0],
  ] as const) shell(ctx, x, y, s, kind);
  // starfish
  star(ctx, 84, 284, 24, 0.3, '#f07a30');
  star(ctx, 404, 256, 16, 1.1, '#e85a5a');
  star(ctx, 480, 292, 21, 0.7, '#f0a040');
  star(ctx, 30, 214, 11, 0.2, '#e85a5a');
}

function shell(ctx: Ctx, x: number, y: number, s: number, kind: number): void {
  ctx.save();
  ctx.translate(x, y);
  if (kind < 2) {
    // a ribbed cockle or a scallop, fan side up
    ctx.fillStyle = rgba('#3a3020', 0.3);
    ctx.beginPath();
    ctx.ellipse(1.5, 1, s * 1.05, s * 0.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = kind ? '#f0c8a8' : '#e8dcc8';
    ctx.beginPath();
    ctx.moveTo(-s, 0);
    ctx.quadraticCurveTo(0, -s * 1.3, s, 0);
    ctx.quadraticCurveTo(0, s * 0.3, -s, 0);
    ctx.fill();
    ctx.strokeStyle = rgba('#8a6a50', 0.7);
    ctx.lineWidth = 0.7;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, s * 0.2);
      ctx.lineTo((i / 3) * s * 0.9, -s * 0.6 + Math.abs(i) * s * 0.15);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-s, 0);
    ctx.quadraticCurveTo(0, -s * 1.3, s, 0);
    ctx.quadraticCurveTo(0, s * 0.3, -s, 0);
    ctx.stroke();
  } else {
    // a winkle's spiral
    ctx.fillStyle = '#4a3a3a';
    ctx.beginPath();
    ctx.ellipse(0, 0, s, s * 0.8, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#c8b8a8';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let a = 0; a < 10; a += 0.3) ctx.lineTo(Math.cos(a) * s * (1 - a / 11), Math.sin(a) * s * 0.8 * (1 - a / 11));
    ctx.stroke();
  }
  ctx.restore();
}

/** A starfish: five tapering arms, bumpy, lit on the upper left, its shadow on the sand. */
function star(ctx: Ctx, x: number, y: number, s: number, rot: number, col: string): void {
  const path = (p: Ctx, ox = 0, oy = 0) => {
    for (let i = 0; i < 10; i++) {
      const a = rot + (i / 10) * TAU - Math.PI / 2;
      const rr = i % 2 ? s * 0.38 : s;
      const px = x + ox + Math.cos(a) * rr;
      const py = y + oy + Math.sin(a) * rr * 0.55;
      if (i === 0) p.moveTo(px, py);
      else p.lineTo(px, py);
    }
    p.closePath();
  };
  ctx.fillStyle = rgba('#3a2a1a', 0.3);
  ctx.beginPath();
  path(ctx, 2, 1.5);
  ctx.fill();
  solid(ctx, (p) => path(p), { x: x - s, y: y - s * 0.6, w: s * 2, h: s * 1.2 }, 'plush', col, { line: 1, ink: shade(col, -0.6), formSize: s * 0.5 });
  ctx.fillStyle = rgba('#fff0d0', 0.7);
  for (let i = 0; i < 5; i++) {
    const a = rot + (i / 5) * TAU - Math.PI / 2;
    for (let j = 1; j < 4; j++) {
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * s * j * 0.22, y + Math.sin(a) * s * j * 0.22 * 0.55, 0.9, 0, TAU);
      ctx.fill();
    }
  }
}

/** The water over the floor: clear near, deepening and taking the sky's colour further off; the pool's surface sheen. */
function waterTint(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, RIM, 0, H);
  g.addColorStop(0, rgba('#1a7aa0', 0.85));
  g.addColorStop(0.35, rgba('#1a9ab0', 0.55));
  g.addColorStop(1, rgba('#2ab8c0', 0.25));
  ctx.fillStyle = g;
  ctx.fillRect(0, RIM, W, H - RIM);
  // the sky laid along the far part of the surface
  const s = ctx.createLinearGradient(0, RIM, 0, RIM + 36);
  s.addColorStop(0, rgba('#c8e8f8', 0.6));
  s.addColorStop(1, rgba('#c8e8f8', 0));
  ctx.fillStyle = s;
  ctx.fillRect(0, RIM, W, 36);
}

/** The urchin's rock: a low boulder breaking the surface in the middle of the pool, the part under the water seen
 *  through it, a ring of foam at the waterline. */
function urchinRock(ctx: Ctx, r: R): void {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI + (i / 16) * Math.PI;
    const j = 1 + (hash(i + 900) - 0.5) * 0.12;
    pts.push([294 + Math.cos(a) * 80 * j, WATER_Y + 4 + Math.sin(a) * 42 * j]);
  }
  pts.push([372, WATER_Y + 20], [216, WATER_Y + 20]);
  rock(ctx, r, pts, '#343c46', { barn: 40, wrack: 14 });
  // the urchin's shadow on its rock
  ctx.save();
  ctx.translate(URCHIN.x + 8, URCHIN.y + URCHIN.r * 0.72);
  ctx.scale(1, 0.3);
  const sg = ctx.createRadialGradient(0, 0, 2, 0, 0, URCHIN.r * 1.5);
  sg.addColorStop(0, rgba('#0a1018', 0.7));
  sg.addColorStop(1, rgba('#0a1018', 0));
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(0, 0, URCHIN.r * 1.5, 0, TAU);
  ctx.fill();
  ctx.restore();
  // under the waterline: the water's tint over the rock's foot
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const q of pts.slice(1)) ctx.lineTo(q[0], q[1]);
  ctx.closePath();
  ctx.clip();
  const wg = ctx.createLinearGradient(0, WATER_Y, 0, WATER_Y + 20);
  wg.addColorStop(0, rgba('#1a6a88', 0.25));
  wg.addColorStop(1, rgba('#1a6a88', 0.45));
  ctx.fillStyle = wg;
  ctx.fillRect(200, WATER_Y, 190, 40);
  ctx.restore();
  // the foam ring at the waterline
  ctx.strokeStyle = rgba('#ffffff', 0.7);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(294, WATER_Y, 66, 6, 0, 0.05, Math.PI - 0.05);
  ctx.stroke();
}

/** Patty's rock at the left: a flat-topped ledge out of the water, wet and dark at its foot. */
function pattyRock(ctx: Ctx, r: R): void {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (i / 12) * Math.PI;
    const j = 1 + (hash(i + 950) - 0.5) * 0.14;
    pts.push([120 + Math.cos(a) * 62 * j, 222 + Math.sin(a) * 24 * j]);
  }
  pts.push([182, 232], [58, 232]);
  rock(ctx, r, pts, '#4a5058', { barn: 18, wrack: 10 });
  // its foot in the water: tinted, a ring of foam
  ctx.fillStyle = rgba('#2a8aa8', 0.5);
  ctx.beginPath();
  ctx.ellipse(120, 228, 64, 6, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#ffffff', 0.6);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(120, 226, 64, 5, 0, 0.1, Math.PI - 0.1);
  ctx.stroke();
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  sea(ctx, r);
  // the far rocks round the pool, the sea breaking on them
  rock(ctx, r, [
    [0, 64],
    [40, 52],
    [96, 70],
    [140, 96],
    [178, 128],
    [196, RIM + 6],
    [0, RIM + 6],
  ], '#3a444c', { wrack: 22, barn: 50 });
  rock(ctx, r, [
    [560, 58],
    [520, 64],
    [470, 92],
    [430, 120],
    [400, RIM + 6],
    [560, RIM + 6],
  ], '#404a52', { wrack: 18, barn: 50 });
  floor(ctx, r);
  waterTint(ctx);
  // the pool's far rim: a line of low boulders across, the sea breaking white behind them, foam lace on the pool side
  for (let q = 0; q < 9; q++) {
    const x = 150 + q * 36 + hash(q + 70) * 12;
    ctx.fillStyle = rgba('#ffffff', 0.8);
    ctx.beginPath();
    ctx.ellipse(x, RIM - 14 - hash(q + 71) * 4, 10 + hash(q + 72) * 8, 3 + hash(q + 73) * 2, 0, 0, TAU);
    ctx.fill();
  }
  for (let q = 0; q < 8; q++) {
    const cx = 140 + q * 42 + (hash(q + 80) - 0.5) * 14;
    const rx = 22 + hash(q + 81) * 20;
    const ry = 8 + hash(q + 82) * 22;
    const pts: [number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      const an = Math.PI + (i / 10) * Math.PI;
      const j = 1 + (hash(q * 11 + i + 83) - 0.5) * 0.2;
      pts.push([cx + Math.cos(an) * rx * j, RIM + 4 + (q % 3) * 3 + Math.sin(an) * ry * j]);
    }
    pts.push([cx + rx, RIM + 8], [cx - rx, RIM + 8]);
    rock(ctx, r, pts, q % 2 ? '#465058' : '#3e4850', { wrack: 5, barn: 8 });
  }
  ctx.strokeStyle = rgba('#ffffff', 0.55);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let x = 110; x <= 470; x += 6) ctx.lineTo(x, RIM + 8 + Math.sin(x / 9) * 1.5 + hash(x + 3) * 1.5);
  ctx.stroke();
  urchinRock(ctx, r);
  pattyRock(ctx, r);
}

// ——— the anemones (live: their tentacles sway) ———

const ANEMONES = [
  { x: 34, y: 258, s: 22, col: '#3ab06a', tip: '#b8f0a0' },
  { x: 168, y: 296, s: 26, col: '#e8508a', tip: '#ffc0d8' },
  { x: 372, y: 292, s: 20, col: '#3ab06a', tip: '#c8f8b0' },
  { x: 536, y: 270, s: 24, col: '#d84060', tip: '#ffb0c0' },
  { x: 508, y: 214, s: 13, col: '#e8508a', tip: '#ffc0d8' },
  { x: 214, y: 226, s: 12, col: '#e8a030', tip: '#fff0a0' },
];
function anemones(ctx: Ctx, t: number): void {
  for (const [i, a] of ANEMONES.entries()) {
    // the column
    ctx.fillStyle = shade(a.col, -0.3);
    ctx.beginPath();
    ctx.ellipse(a.x, a.y, a.s * 0.55, a.s * 0.25, 0, 0, TAU);
    ctx.fill();
    ctx.lineCap = 'round';
    for (let q = 0; q < 14; q++) {
      const u = q / 13 - 0.5;
      const sway = Math.sin(t * w(TAU * 0.5) + i * 1.3 + q * 0.4) * 0.3;
      const ang = -Math.PI / 2 + u * 2.2 + sway;
      const L = a.s * (0.8 + hash(q + i * 20) * 0.4);
      const x1 = a.x + u * a.s * 0.7;
      const y1 = a.y - a.s * 0.1;
      const x2 = x1 + Math.cos(ang) * L;
      const y2 = y1 + Math.sin(ang) * L * 0.9;
      ctx.strokeStyle = a.col;
      ctx.lineWidth = a.s * 0.16;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo((x1 + x2) / 2 + sway * 6, (y1 + y2) / 2, x2, y2);
      ctx.stroke();
      ctx.fillStyle = a.tip;
      ctx.beginPath();
      ctx.arc(x2, y2, a.s * 0.09, 0, TAU);
      ctx.fill();
    }
  }
}

// ——— the caustics ———

/** A tile of the sun's caustics: bright wavering lines in a net (tiles both ways). */
function causticTile(): HTMLCanvasElement {
  const S = 96;
  const [c, x] = makeCanvas(S, S);
  const img = x.createImageData(S, S);
  const n = 10;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) pts.push([hash(i + 700) * S, hash(i + 701) * S]);
  for (let py = 0; py < S; py++) {
    for (let px = 0; px < S; px++) {
      let d1 = 1e9;
      let d2 = 1e9;
      for (const [qx, qy] of pts) {
        for (let ox = -S; ox <= S; ox += S) {
          for (let oy = -S; oy <= S; oy += S) {
            const d = Math.hypot(px - qx - ox, py - qy - oy);
            if (d < d1) {
              d2 = d1;
              d1 = d;
            } else if (d < d2) d2 = d;
          }
        }
      }
      // bright along the edges between cells, a soft falloff into them
      const e = Math.max(0, 1 - (d2 - d1) / 4.5);
      const v = Math.round(255 * Math.min(1, e * e * 1.2 + e * 0.2));
      const o = (py * S + px) * 4;
      img.data[o] = 255;
      img.data[o + 1] = 255;
      img.data[o + 2] = 255;
      img.data[o + 3] = v;
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}

// ——— the urchin ———

/** Its spines: directions over the sphere (x right, y down, z towards us), a length each. */
const SPINES = (() => {
  const out: { d: [number, number, number]; l: number; ph: number }[] = [];
  const n = 110;
  for (let i = 0; i < n; i++) {
    // a Fibonacci sphere, a little jittered
    const y = 1 - ((i + 0.5) / n) * 2;
    const rr = Math.sqrt(1 - y * y);
    const a = i * 2.39996 + hash(i) * 0.3;
    out.push({ d: [Math.cos(a) * rr, y, Math.sin(a) * rr], l: 0.75 + hash(i + 50) * 0.5, ph: hash(i + 90) * TAU });
  }
  return out;
})();

/** The urchin's body: a violet test seen from a little above, rows of tubercles lit from the upper left. */
function bodySprite(): HTMLCanvasElement {
  const R = URCHIN.r;
  const [c, x] = makeCanvas(R * 2 + 8, R * 2 + 8);
  x.translate(R + 4, R + 4);
  const g = x.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
  g.addColorStop(0, '#b070d0');
  g.addColorStop(0.5, '#6a2a8a');
  g.addColorStop(1, '#2a0a3a');
  x.fillStyle = g;
  x.beginPath();
  x.arc(0, 0, R, 0, TAU);
  x.fill();
  // the tubercles in meridian rows
  for (let m = 0; m < 10; m++) {
    for (let k = 1; k < 8; k++) {
      const lat = (k / 8) * Math.PI - Math.PI / 2;
      const lon = (m / 10) * TAU;
      const px = Math.cos(lat) * Math.sin(lon);
      const py = Math.sin(lat);
      const pz = Math.cos(lat) * Math.cos(lon);
      if (pz < 0.1) continue;
      const lit = sat(0.5 - px * 0.5 - py * 0.5 + pz * 0.3);
      x.fillStyle = mix('#4a1a5a', '#e8b0ff', lit);
      x.beginPath();
      x.arc(px * R * 0.92, py * R * 0.92, 2.2 * pz + 0.6, 0, TAU);
      x.fill();
    }
  }
  x.strokeStyle = '#1a0624';
  x.lineWidth = 1.6;
  x.beginPath();
  x.arc(0, 0, R, 0, TAU);
  x.stroke();
  return c;
}

/** The spines at time t: each a tapering spike, the ones behind the body drawn before it; `flare` (0…1) shoots them out
 *  longer and straighter, `squash` presses the urchin down under a foot. */
function urchin(ctx: Ctx, P: Parts, t: number, flare: number, squash: number, mid?: () => void): void {
  const { x, y, r, spine } = URCHIN;
  const cy = y + squash * 6;
  const spines = (front: boolean) => {
    for (const [i, s] of SPINES.entries()) {
      if (front !== s.d[2] > -0.05) continue;
      // a slow wiggle; the flare lengthens and steadies them
      const wig = Math.sin(t * w(TAU * 0.8) + s.ph) * 0.08 * (1 - flare);
      const dx = s.d[0] + wig * s.d[1];
      const dy = s.d[1] * (1 - squash * 0.25) - wig * s.d[0];
      const L = spine * s.l * (1 + flare * 0.45);
      const bx = x + s.d[0] * r * 0.92;
      const by = cy + s.d[1] * r * 0.92 * (1 - squash * 0.15);
      const tx = bx + dx * L;
      const ty = by + dy * L;
      const nx = -dy;
      const ny = dx;
      const b = 2.6;
      const lit = sat(0.55 - s.d[0] * 0.45 - s.d[1] * 0.45 + s.d[2] * 0.2);
      ctx.fillStyle = mix('#2a0838', '#8a3ab0', lit * (front ? 1 : 0.5));
      ctx.beginPath();
      ctx.moveTo(bx + nx * b, by + ny * b);
      ctx.lineTo(tx, ty);
      ctx.lineTo(bx - nx * b, by - ny * b);
      ctx.closePath();
      ctx.fill();
      if (front) {
        // the lit edge and a pale tip
        ctx.strokeStyle = rgba('#e8b0ff', 0.55 * lit);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(bx + nx * b * 0.6, by + ny * b * 0.6);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.fillStyle = flare > 0.3 ? '#fff0ff' : '#d8a0f0';
        ctx.beginPath();
        ctx.arc(tx, ty, 0.9, 0, TAU);
        ctx.fill();
      }
      void i;
    }
  };
  spines(false);
  const bs = P.body;
  ctx.drawImage(bs, x - bs.width / 2, cy - bs.height / 2 + squash * 4, bs.width, bs.height * (1 - squash * 0.15));
  // (a foot on it goes between its body and its near spines: they stick into its sole)
  mid?.();
  spines(true);
}

// ——— the feet ———

const SUNLIGHT: FootLight = {
  key: { from: [-0.7, -0.7], lit: '#fffaf0', shade: '#6a7a98' },
  wash: '#fffcf8',
  bounce: { col: '#7ad0d8', a: 0.35 },
  rims: [{ from: [-0.7, -0.6], col: '#ffffff', a: 0.7, w: 2.5 }],
};

interface Parts {
  bob: LitFoot;
  bobOw: LitFoot;
  patty: LitFoot;
  pattyF: LitFoot;
  colB: HTMLCanvasElement;
  colP: HTMLCanvasElement;
  body: HTMLCanvasElement;
  caustics: CanvasPattern;
  wet: HTMLCanvasElement;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const bob = legTop(yield* litFootSteps(PATTY.id, pose({ curl: -0.15, wiggle: [0.3, -0.2, 0.25, -0.2, 0.3] }), PATTY.w, { leg: 40, light: SUNLIGHT }));
  yield;
  const bobOw = legTop(yield* litFootSteps(PATTY.id, pose({ curl: -0.5, wiggle: [-0.6, 0.5, -0.5, 0.6, -0.5] }), PATTY.w, { leg: 40, light: SUNLIGHT }));
  yield;
  const patty = legTop(yield* litFootSteps(BABY.id, pose({ curl: 0.05, wiggle: [0.05, 0, 0.05, 0, 0.05] }), BABY.w, { leg: 40, light: SUNLIGHT }));
  yield;
  const pattyF = legTop(yield* litFootSteps(BABY.id, pose({ curl: 0.5, wiggle: [0.4, -0.3, 0.3, -0.3, 0.3] }), BABY.w, { leg: 40, light: SUNLIGHT }));
  const colP = legColumn(patty, { col: '#2a4a6a', a: 0.14 }, 60);
  yield;
  const colB = legColumn(bob, { col: '#2a4a6a', a: 0.12 }, 60);
  const body = bodySprite();
  yield;
  const caustics = makeCanvas(1, 1)[1].createPattern(causticTile(), 'repeat')!;
  const [wet, wx] = makeCanvas(96, 24);
  const wg = wx.createRadialGradient(48, 0, 4, 48, 0, 48);
  wg.addColorStop(0, rgba('#3ab0c0', 0.85));
  wg.addColorStop(0.75, rgba('#3ab0c0', 0.6));
  wg.addColorStop(1, rgba('#3ab0c0', 0));
  wx.save();
  wx.scale(1, 0.5);
  wx.fillStyle = wg;
  wx.fillRect(0, 0, 96, 48);
  wx.restore();
  return (partsC.v = { bob, bobOw, patty, pattyF, colB, colP, body, caustics, wet });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** Bob's place and stance at t: lowering over the urchin, the step, the leap, down in the water, stunned, back. */
function bobAt(t: number): { x: number; y: number; lift: number; tilt: number; sx: number; sy: number; ow: boolean; wet: number } {
  const idle = Math.sin(t * w(TAU * 0.9)) * 0.03;
  const tt = t < STEP ? t + LOOP : t;
  if (tt >= BACK1) {
    // hovering high where the swing back left him, lowering over it, toes wiggling in curiosity
    const u = (tt - BACK1) / (STEP + LOOP - BACK1);
    const h = lerp(150, 0, ease(sat(u)));
    return { x: PATTY.x, y: PATTY.y, lift: h, tilt: idle, sx: 1, sy: 1, ow: false, wet: 0 };
  }
  const k = t - STEP;
  if (t < UP) {
    // the prick: squash on the spines, then straight up and out of the top
    const HOLD = 0.26;
    const sq = k < HOLD ? Math.min(1, k / 0.06) : 0;
    const up = k < HOLD ? 0 : ((k - HOLD) / (UP - STEP - HOLD)) ** 0.7 * 520;
    return { x: PATTY.x, y: PATTY.y, lift: up, tilt: Math.sin(k * 40) * 0.08, sx: 1 + sq * 0.14, sy: 1 - sq * 0.18, ow: true, wet: 0 };
  }
  if (t < SPLASH) {
    // coming down out of the sky on the right into the water
    const u = (t - UP) / (SPLASH - UP);
    return { x: lerp(PATTY.x + 60, LAND.x, u), y: LAND.y, lift: (1 - u * u) * 560, tilt: 0.1 * (1 - u), sx: 1, sy: 1, ow: true, wet: 0 };
  }
  if (t < BACK0) {
    // down in the water, stunned: a squash as he lands, a wobble
    const kk = t - SPLASH;
    const sq = kk < 0.18 ? Math.sin((kk / 0.18) * Math.PI) : 0;
    return { x: LAND.x, y: LAND.y, lift: 0, tilt: Math.sin(kk * 5) * 0.07, sx: 1 + sq * 0.1, sy: 1 - sq * 0.14, ow: kk < 0.5, wet: 1 };
  }
  // lifting out of the water and swinging back over the urchin, hovering high
  const u = ease((t - BACK0) / (BACK1 - BACK0));
  return { x: lerp(LAND.x, PATTY.x, u), y: lerp(LAND.y, PATTY.y, u), lift: Math.sin(u * Math.PI) * 120 + u * 150, tilt: -0.06 * Math.sin(u * Math.PI), sx: 1, sy: 1, ow: false, wet: sat(1 - u * 4) };
}

/** The flare of the spines: at the step, decaying over a second. */
const flareAt = (t: number) => (t >= STEP && t < STEP + 1.2 ? Math.exp(-(t - STEP) * 3) : 0);

/** Droplets flung up off the urchin and Bob at the step, and the splash where he lands: arcs from their moments. */
function droplets(ctx: Ctx, t: number): void {
  for (const [t0, x0, y0, n, sp, up] of [
    [STEP + 0.26, URCHIN.x, URCHIN.y - 40, 54, 180, 270],
    [SPLASH, LAND.x, LAND.y - 4, 32, 130, 220],
  ] as const) {
    const k = t - t0;
    if (k < 0 || k > 1.1) continue;
    for (let q = 0; q < n; q++) {
      const an = -Math.PI / 2 + (hash(q + t0 * 10) - 0.5) * 2.6;
      const v = sp * (0.4 + hash(q + 30) * 0.8);
      const x = x0 + Math.cos(an) * v * k;
      const y = y0 + Math.sin(an) * v * k * (up / sp) + 420 * k * k;
      if (y > H) continue;
      const a = 1 - k / 1.1;
      ctx.fillStyle = rgba('#e8fbff', 0.85 * a);
      ctx.beginPath();
      ctx.ellipse(x, y, 4, 5.6, an + Math.PI / 2, 0, TAU);
      ctx.fill();
      glowFast(ctx, x - 0.8, y - 1, 3.4, '#ffffff', 0.75 * a);
    }
  }
}

/** The spike burst at the step: a flash and sharp rays off the urchin's top. */
function burst(ctx: Ctx, t: number): void {
  const k = t - STEP;
  if (k < 0 || k > 0.45) return;
  const a = 1 - k / 0.45;
  const cx = URCHIN.x;
  const cy = URCHIN.y - URCHIN.r - 4;
  glowFast(ctx, cx, cy, 90 + k * 150, '#ffd0ff', 0.95 * a);
  ctx.fillStyle = rgba('#ffffff', 0.9 * a);
  for (let q = 0; q < 10; q++) {
    const an = (q / 10) * TAU + 0.15;
    const L = (40 + (q % 2) * 26) * (0.6 + k * 2);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(an + 0.08) * 12, cy + Math.sin(an + 0.08) * 12);
    ctx.lineTo(cx + Math.cos(an) * L, cy + Math.sin(an) * L);
    ctx.lineTo(cx + Math.cos(an - 0.08) * 12, cy + Math.sin(an - 0.08) * 12);
    ctx.closePath();
    ctx.fill();
  }
  // the foot's yelp: twitch lines flicking out either side of its toes
  ctx.strokeStyle = rgba('#ffffff', 0.95 * a);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const sd of [-1, 1]) {
    for (let q = 0; q < 3; q++) {
      const an = (sd < 0 ? Math.PI : 0) + (q - 1) * 0.45 * sd;
      const r0 = PATTY.w * 0.62 + k * 30;
      const bx = PATTY.x + Math.cos(an) * r0;
      const by = PATTY.y - PATTY.w * 0.25 + Math.sin(an) * r0 * 0.6;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(an) * 14, by + Math.sin(an) * 9);
      ctx.stroke();
    }
  }
}

/** Rings spreading on the water: round the urchin's rock at the step, where Bob lands, round Patty now and then. */
function ripples(ctx: Ctx, t: number): void {
  ctx.lineWidth = 1.4;
  for (const [t0, x, y, rx] of [
    [STEP + 0.05, URCHIN.x, WATER_Y + 2, 70],
    [SPLASH, LAND.x, LAND.y, 30],
    [SPLASH + 0.35, LAND.x, LAND.y, 30],
  ] as const) {
    const k = t - t0;
    if (k < 0 || k > 1.6) continue;
    const a = 1 - k / 1.6;
    ctx.strokeStyle = rgba('#ffffff', 0.7 * a);
    ctx.beginPath();
    ctx.ellipse(x, y, rx + k * 70, (rx + k * 70) * 0.16, 0, 0, TAU);
    ctx.stroke();
  }
}

/** Sun glints on the pool, twinkling. */
function glints(ctx: Ctx, t: number): void {
  for (let q = 0; q < 16; q++) {
    const ph = (t * cyc(0.6) + hash(q + 200)) % 1;
    const x = hash(q + 201) * W;
    const y = RIM + 4 + hash(q + 202) ** 1.5 * 120;
    const a = Math.max(0, Math.sin(ph * Math.PI)) ** 3;
    glowFast(ctx, x, y, 3 + hash(q) * 3, '#ffffff', a);
  }
}

/** One matrix for the caustics' pattern, made on first use (no DOMMatrix where the core runs in Node). */
let causticM: DOMMatrix | undefined;

/** Caustics swimming over the floor (two layers of the tile drifting different ways), laid with light. */
function caustics(ctx: Ctx, P: Parts, t: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, RIM + 20, W, H - RIM - 20);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  for (const [dx, dy, a, sc] of [
    [1, 0, 0.16, 1.2],
    [-1, 1, 0.12, 1.7],
  ] as const) {
    causticM ??= new DOMMatrix();
    causticM.a = sc;
    causticM.b = 0;
    causticM.c = 0;
    causticM.d = sc * 0.45;
    causticM.e = (t / LOOP) * 96 * sc * dx;
    causticM.f = (t / LOOP) * 96 * sc * 0.45 * dy;
    P.caustics.setTransform(causticM);
    ctx.globalAlpha = a;
    ctx.fillStyle = P.caustics;
    ctx.fillRect(0, RIM + 20, W, H - RIM - 20);
  }
  ctx.restore();
}

/** Two gulls wheeling over the sea. */
function gulls(ctx: Ctx, t: number): void {
  ctx.strokeStyle = '#2a3440';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  for (let q = 0; q < 2; q++) {
    const ph = t * w(TAU / LOOP) + q * 2.4;
    const x = 360 + q * 70 + Math.cos(ph) * 40;
    const y = 40 + q * 14 + Math.sin(ph) * 8;
    const f = Math.sin(t * w(TAU * 2.2) + q) * 3;
    ctx.beginPath();
    ctx.moveTo(x - 8, y - f);
    ctx.quadraticCurveTo(x - 4, y - 4, x, y);
    ctx.quadraticCurveTo(x + 4, y - 4, x + 8, y - f);
    ctx.stroke();
  }
}

/** A foot's soft contact shadow, painted once. */
const shadowC = C.slot<HTMLCanvasElement>();
function softShadow(): HTMLCanvasElement {
  if (shadowC.v) return shadowC.v;
  const [c, x] = makeCanvas(64, 32);
  const g = x.createRadialGradient(32, 16, 0.5, 32, 16, 32);
  g.addColorStop(0, rgba('#0a2030', 0.6));
  g.addColorStop(0.6, rgba('#0a2030', 0.3));
  g.addColorStop(1, rgba('#0a2030', 0));
  x.save();
  x.scale(1, 0.5);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  x.restore();
  return (shadowC.v = c);
}

function bob(ctx: Ctx, P: Parts, t: number): void {
  const s = bobAt(t);
  const f = s.ow ? P.bobOw : P.bob;
  const up = s.lift * (PATTY.w / 220);
  // his shadow on the urchin's rock or the water under him
  ctx.globalAlpha = sat(1 - up / 140) * 0.8;
  ctx.drawImage(softShadow(), s.x - PATTY.w * 0.6, (s.wet > 0.5 ? LAND.y : WATER_Y - 22) - 6, PATTY.w * 1.2, 14);
  ctx.globalAlpha = 1;
  drawLegColumn(ctx, f, P.colB, s, s.x, s.y, PATTY.w, 400);
  drawLitFoot(ctx, f, s, s.x, s.y, PATTY.w);
  // in the water: its toes under the surface (the water's tint over them), a ring of foam round the ankle
  if (s.wet > 0) {
    const wy = LAND.y - 8;
    ctx.save();
    ctx.globalAlpha = s.wet;
    ctx.drawImage(P.wet, s.x - PATTY.w * 0.75, wy - 4, PATTY.w * 1.5, 22);
    ctx.strokeStyle = rgba('#ffffff', 0.75);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(s.x, wy, PATTY.w * 0.55, 5, 0, Math.PI, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.4);
    ctx.beginPath();
    ctx.ellipse(s.x, wy, PATTY.w * 0.55, 5, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }
  // stunned: stars round him a second
  const kk = t - SPLASH;
  if (kk > 0.1 && kk < 1.05) {
    ctx.globalAlpha = sat((1.05 - kk) / 0.25) * sat(kk / 0.15);
    dizzy(ctx, s.x, s.y - PATTY.w * 1.0, PATTY.w * 0.68, 5, t * w(TAU * 1.5));
    ctx.globalAlpha = 1;
  }
}

function patty(ctx: Ctx, P: Parts, t: number): void {
  const k = t - STEP;
  const flinch = k > 0 && k < 0.7 ? Math.sin((k / 0.7) * Math.PI) : 0;
  const s = { tilt: Math.sin(t * w(TAU * 0.5)) * 0.02 - flinch * 0.08, sx: 1 + flinch * 0.04, sy: 1 - flinch * 0.06, lift: flinch * 50 };
  const f = flinch > 0.2 ? P.pattyF : P.patty;
  ctx.drawImage(softShadow(), BABY.x - BABY.w * 0.55, BABY.y - 6, BABY.w * 1.2, 12);
  drawLegColumn(ctx, f, P.colP, s, BABY.x, BABY.y, BABY.w, 400);
  drawLitFoot(ctx, f, s, BABY.x, BABY.y, BABY.w);
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  gulls(ctx, t);
  caustics(ctx, P, t);
  anemones(ctx, t);
  glints(ctx, t);
  ripples(ctx, t);
  const fl = flareAt(t);
  const s = bobAt(t);
  const press = t >= STEP - 0.04 && t < STEP + 0.3 ? 1 - Math.abs(t - STEP - 0.13) / 0.17 : 0;
  // Bob behind the urchin while he's high over it (his sole meets its top), in front once he's in the water
  const over = s.wet <= 0 && t < SPLASH;
  burst(ctx, t);
  urchin(ctx, P, t, fl, sat(press), over ? () => bob(ctx, P, t) : undefined);
  if (!over && t < SPLASH) bob(ctx, P, t);
  patty(ctx, P, t);
  if (!over && t >= SPLASH) bob(ctx, P, t);
  droplets(ctx, t);
}

export const SPIKEDPLATES_CARD: CardSceneSpec = {
  id: 'spikedplates',
  frame: 'window',
  motion: 'moving',
  focus: { x: 292, y: 182, r: 110 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#f4fcff', 0.03, { warm: '#ffe0a0', cool: '#3a7ab8', a: 0.1 }),
  shade: cardVignette({ frame: 'window' }, 0.28, '#061420', 0.55),
};

registerCardScene(SPIKEDPLATES_CARD, (k) => {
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
