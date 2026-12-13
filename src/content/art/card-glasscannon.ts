// Glass Cannon's card (Epic: a window, always moving): the hall of mirrors (the Epic gate, GC1). Inside a fairground
// mirror maze: a corridor of tall mirror panels running away in one-point, each panel folded on its upright so the two
// halves catch the light differently, gilt frames, a row of bulbs along the top; at the far end a mirror that shows
// the hall again, smaller, and again. The floor is polished black glass and mirrors it all. Big in the lower left
// stands a crystal cannon on a crystal carriage, a cold blue light inside it. It draws in light (the charge), recoils
// and FIRES: a crystal bolt streaks across and SMASHES on Tattoo Tony's foot, a hot flash, shards flying, the foot
// knocked aside; and every panel shows it too, the flash and the foot over and over, smaller and smaller. Then a crack
// runs glowing up the barrel, branching, and slowly the glass heals over, the cracks going out with a shimmer, until
// it charges again.
//
// Far to near: the hall (the panels, the frames, the bulbs, the far mirror's hall in the hall, the floor's tiles:
// painted once), the cannon's static body. Live: the bulbs, the foot's copies in the panels, the floor's mirror, the
// foot, the charge, the bolt, the flash in every panel, the shards, the crack and its healing.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { STANCES } from '../../art/style/figure';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('glasscannon');

const W = 560;
const H = 300;
const LOOP = 5.6;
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
const INK = '#0a0c18';

/** The hall: its vanishing point, the floor (y at depth z), its walls (X across at the frame's foot), its ceiling. */
const VX = 300;
const VY = 128;
const floorY = (z: number) => VY + 172 / z;
const ceilY = (z: number) => VY - 150 / z;
const wallX = (side: number, z: number) => VX + (side * 330) / z;
/** The panels' depths along each wall (each panel runs between two), the far mirror's depth. */
const ZS = [1.05, 1.45, 1.95, 2.6, 3.5, 4.8, 6.6, 9];
const FAR = 9;
/** The foot: its sole on the floor, its width. */
const FOOT = { x: 404, y: 250, w: 86 };
const FOOT_ID = 'tony';
/** The cannon: its breech and muzzle (the barrel's axis), its radius at each end. */
const BREECH = { x: 46, y: 252, r: 36 };
const MUZZLE = { x: 246, y: 196, r: 25 };
const AIM = Math.atan2(MUZZLE.y - BREECH.y, MUZZLE.x - BREECH.x);
const LEN = Math.hypot(MUZZLE.x - BREECH.x, MUZZLE.y - BREECH.y);
/** The beats: the charge, the shot (the bolt in flight), the smash, the crack running, the healing. */
const B = { charge0: 0.15, fire: 1.35, hit: 1.47, crack0: 1.47, crack1: 1.85, heal0: 3.6, heal1: 4.8 };
/** The still: just after the smash, the flash in every panel, the crack starting. */
const STILL_T = 1.74;

// ——— the hall ———

/** The panels on one side (near to far): each a quad on the wall between two depths, folded down its middle. */
function panels(side: number): { z0: number; z1: number; pts: [number, number][] }[] {
  const out: { z0: number; z1: number; pts: [number, number][] }[] = [];
  for (let i = 0; i < ZS.length - 1; i++) {
    const z0 = ZS[i];
    const z1 = ZS[i + 1];
    out.push({
      z0,
      z1,
      pts: [
        [wallX(side, z0), ceilY(z0)],
        [wallX(side, z1), ceilY(z1)],
        [wallX(side, z1), floorY(z1)],
        [wallX(side, z0), floorY(z0)],
      ],
    });
  }
  return out;
}

const quad = (ctx: Ctx, pts: [number, number][]) => {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
};

/** One mirror panel: silvered glass (cool, a sheen down it), folded on its middle (the halves facing different ways,
 *  one lit, one in shade), its gilt frame. */
function panel(ctx: Ctx, side: number, p: { z0: number; z1: number; pts: [number, number][] }, i: number): void {
  const [a, b, c, d] = p.pts;
  const zm = Math.sqrt(p.z0 * p.z1);
  const m: [number, number][] = [
    [wallX(side, zm), ceilY(zm)],
    [wallX(side, zm), floorY(zm)],
  ];
  const fog = sat((zm - 1) / 8);
  for (const [h, pts] of [
    [0, [a, m[0], m[1], d]],
    [1, [m[0], b, c, m[1]]],
  ] as const) {
    const lit = (h + i + (side > 0 ? 1 : 0)) % 2 ? 0.75 : 0.4;
    const x0 = Math.min(pts[0][0], pts[1][0]);
    const x1 = Math.max(pts[0][0], pts[1][0]);
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, rgba('#8aa8d8', lerp(lit, 0.5, fog)));
    g.addColorStop(0.5, rgba('#d8e8ff', lerp(lit, 0.5, fog)));
    g.addColorStop(1, rgba('#5a78b0', lerp(lit, 0.5, fog)));
    ctx.fillStyle = '#141c34';
    quad(ctx, pts as unknown as [number, number][]);
    ctx.fill();
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
    // a diagonal sheen across the glass
    ctx.save();
    quad(ctx, pts as unknown as [number, number][]);
    ctx.clip();
    const sx = (pts[0][0] + pts[1][0]) / 2;
    const sy = (pts[0][1] + pts[3][1]) / 2;
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#ffffff', 0.12 * lit);
    ctx.lineWidth = Math.abs(pts[1][0] - pts[0][0]) * 0.25;
    ctx.beginPath();
    ctx.moveTo(sx - 60, sy + 120);
    ctx.lineTo(sx + 60, sy - 120);
    ctx.stroke();
    ctx.restore();
  }
  // the frame: gilt, the fold's upright, the top rail and the skirting
  ctx.strokeStyle = '#a8883a';
  ctx.lineWidth = Math.max(1, 5 / zm);
  quad(ctx, p.pts);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffe8a0', 0.7);
  ctx.lineWidth = Math.max(0.6, 2 / zm);
  ctx.beginPath();
  ctx.moveTo(m[0][0], m[0][1]);
  ctx.lineTo(m[1][0], m[1][1]);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.8;
  quad(ctx, p.pts);
  ctx.stroke();
}

/** The floor: polished black glass in big tiles running away to the far mirror, a sheen down the middle. */
function floor(ctx: Ctx): void {
  const y0 = floorY(FAR);
  const g = ctx.createLinearGradient(0, y0, 0, H);
  g.addColorStop(0, '#2a3458');
  g.addColorStop(0.3, '#121830');
  g.addColorStop(1, '#070a16');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(wallX(-1, FAR), y0);
  ctx.lineTo(wallX(1, FAR), y0);
  ctx.lineTo(wallX(1, 1), H);
  ctx.lineTo(wallX(-1, 1), H);
  ctx.closePath();
  ctx.fill();
  // the tile seams: lines across at each depth, lines running away to the far mirror
  ctx.strokeStyle = rgba('#8aa8e8', 0.1);
  ctx.lineWidth = 1;
  for (const z of [1.15, 1.4, 1.75, 2.25, 3, 4.1, 5.8]) {
    ctx.beginPath();
    ctx.moveTo(wallX(-1, z), floorY(z));
    ctx.lineTo(wallX(1, z), floorY(z));
    ctx.stroke();
  }
  for (let k = -5; k <= 5; k++) {
    const X = k * 66;
    ctx.beginPath();
    ctx.moveTo(VX + X / FAR, y0);
    ctx.lineTo(VX + X, H);
    ctx.stroke();
  }
  // the sheen: the far mirror's light lying down the middle
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sg = ctx.createLinearGradient(0, y0, 0, H);
  sg.addColorStop(0, rgba('#c8d8ff', 0.35));
  sg.addColorStop(1, rgba('#c8d8ff', 0));
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(VX - 20, y0);
  ctx.lineTo(VX + 20, y0);
  ctx.lineTo(VX + 160, H);
  ctx.lineTo(VX - 160, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The ceiling: a dark painted vault, its rail of bulbs along each wall's top. */
function ceiling(ctx: Ctx): void {
  const y1 = ceilY(FAR);
  const g = ctx.createLinearGradient(0, 0, 0, y1);
  g.addColorStop(0, '#05060e');
  g.addColorStop(1, '#1a1e3a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(wallX(-1, 1), ceilY(1));
  ctx.lineTo(wallX(-1, FAR), y1);
  ctx.lineTo(wallX(1, FAR), y1);
  ctx.lineTo(wallX(1, 1), ceilY(1));
  ctx.closePath();
  ctx.fill();
  // stripes on the vault, like a tent's, running away
  ctx.strokeStyle = rgba('#3a2a5a', 0.6);
  ctx.lineWidth = 6;
  for (let k = -3; k <= 3; k++) {
    ctx.beginPath();
    ctx.moveTo(VX + (k * 100) / FAR, y1);
    ctx.lineTo(VX + k * 100, ceilY(1));
    ctx.stroke();
  }
}

function hall(ctx: Ctx, r: R): void {
  ctx.fillStyle = '#05060e';
  ctx.fillRect(0, 0, W, H);
  ceiling(ctx);
  floor(ctx);
  for (const side of [-1, 1]) for (const [i, p] of panels(side).entries()) panel(ctx, side, p, i);
  // the far mirror: the hall again, smaller, and again (its own frame)
  const fx0 = wallX(-1, FAR);
  const fx1 = wallX(1, FAR);
  const fy0 = ceilY(FAR);
  const fy1 = floorY(FAR);
  ctx.fillStyle = '#0a0e1e';
  ctx.fillRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
  ctx.strokeStyle = '#a8883a';
  ctx.lineWidth = 2;
  ctx.strokeRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
  // dust motes of light hanging in the hall
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rgba('#e8f0ff', 0.2 + r() * 0.3);
    ctx.fillRect(r() * W, r() * 150, 1, 1);
  }
}

/** The hall in the far mirror (and in its far mirror): the painted hall drawn into itself, smaller, twice. */
function regress(ctx: Ctx, src: HTMLCanvasElement): void {
  const fx0 = wallX(-1, FAR);
  const fx1 = wallX(1, FAR);
  const fy0 = ceilY(FAR);
  const fy1 = floorY(FAR);
  for (let n = 0; n < 2; n++) {
    const s = 1 / FAR ** (n + 1);
    ctx.save();
    ctx.beginPath();
    ctx.rect(fx0, fy0, fx1 - fx0, fy1 - fy0);
    ctx.clip();
    ctx.globalAlpha = 0.85;
    // (the whole hall shrunk about the vanishing point)
    ctx.drawImage(src, VX - VX * s * FAR * (n ? 1 / FAR : 1), VY - VY * s * FAR * (n ? 1 / FAR : 1), W * s * FAR * (n ? 1 / FAR : 1), H * s * FAR * (n ? 1 / FAR : 1));
    ctx.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, VX, VY, 30, '#c8d8ff', 0.25);
  ctx.restore();
}

function world(ctx: Ctx, r: R): void {
  const [c, x] = makeCanvas(W, H);
  hall(x, r);
  ctx.drawImage(c, 0, 0);
  regress(ctx, c);
}

// ——— the cannon ———

/** The barrel's outline in its own frame (x along it from the breech, y across): a long hexagonal crystal tapering to
 *  the muzzle, a cascabel knob behind. */
function barrelPath(p: Ctx): void {
  p.moveTo(-BREECH.r * 0.6, -BREECH.r * 0.55);
  p.lineTo(0, -BREECH.r);
  p.lineTo(LEN, -MUZZLE.r);
  p.lineTo(LEN + 8, -MUZZLE.r * 1.15);
  p.lineTo(LEN + 8, MUZZLE.r * 1.15);
  p.lineTo(LEN, MUZZLE.r);
  p.lineTo(0, BREECH.r);
  p.lineTo(-BREECH.r * 0.6, BREECH.r * 0.55);
  p.closePath();
}

/** The cannon painted once: a crystal carriage (a faceted wedge, two cut-glass wheels), the barrel (facets lit and in
 *  shade, the cold light deep in it, silver bands, refractions), seen a little from above. Drawn into a canvas in the
 *  card's own coordinates (the frame's left part). */
function cannonCanvas(): HTMLCanvasElement {
  const [c, x] = makeCanvas(300, 170);
  x.translate(0, -130);
  // the carriage: a faceted crystal wedge under the barrel
  const carriage = (p: Ctx) => {
    p.moveTo(10, 298);
    p.lineTo(40, 238);
    p.lineTo(150, 214);
    p.lineTo(190, 260);
    p.lineTo(170, 298);
    p.closePath();
  };
  solid(x, carriage, { x: 10, y: 214, w: 180, h: 84 }, 'chrome', '#8ab0e0', { line: 1.6, ink: INK });
  x.save();
  carriage(x);
  x.clip();
  x.globalCompositeOperation = 'lighter';
  for (const [x0, y0, x1, y1] of [
    [40, 238, 120, 298],
    [150, 214, 110, 298],
    [80, 230, 60, 298],
  ] as const) {
    x.strokeStyle = rgba('#e8f4ff', 0.45);
    x.lineWidth = 1.2;
    x.beginPath();
    x.moveTo(x0, y0);
    x.lineTo(x1, y1);
    x.stroke();
  }
  x.restore();
  // the wheels: cut glass, spokes of light
  for (const [wx, wy, wr] of [
    [62, 272, 30],
    [158, 262, 24],
  ] as const) {
    const wheel = (p: Ctx) => {
      for (let j = 0; j < 12; j++) {
        const a = (j / 12) * TAU;
        if (j) p.lineTo(wx + Math.cos(a) * wr * 0.55, wy + Math.sin(a) * wr);
        else p.moveTo(wx + Math.cos(a) * wr * 0.55, wy + Math.sin(a) * wr);
      }
      p.closePath();
    };
    solid(x, wheel, { x: wx - wr, y: wy - wr, w: wr * 2, h: wr * 2 }, 'chrome', '#b8d0f0', { line: 1.4, ink: INK });
    x.strokeStyle = rgba('#ffffff', 0.6);
    x.lineWidth = 1;
    for (let j = 0; j < 6; j++) {
      const a = (j / 6) * TAU + 0.3;
      x.beginPath();
      x.moveTo(wx, wy);
      x.lineTo(wx + Math.cos(a) * wr * 0.5, wy + Math.sin(a) * wr * 0.9);
      x.stroke();
    }
  }
  // the barrel, along its axis
  x.save();
  x.translate(BREECH.x, BREECH.y);
  x.rotate(AIM);
  const box = { x: -BREECH.r, y: -BREECH.r * 1.2, w: LEN + BREECH.r + 12, h: BREECH.r * 2.4 };
  // the glass: deep blue at its edges, clear and pale through the middle, the light deep inside
  const g = x.createLinearGradient(0, -BREECH.r, 0, BREECH.r);
  g.addColorStop(0, '#e8f4ff');
  g.addColorStop(0.18, '#9ac0f0');
  g.addColorStop(0.5, '#4a78c0');
  g.addColorStop(0.8, '#2a4a8a');
  g.addColorStop(1, '#8ab0e8');
  x.fillStyle = g;
  barrelPath(x);
  x.fill();
  x.save();
  barrelPath(x);
  x.clip();
  // the facets: long flat faces along it, each its own tone (the top catching the hall's light, the underside deep)
  const KS = [-1.25, -0.62, -0.2, 0.3, 0.72, 1.25];
  const TONES = ['#f2faff', '#b4d4f8', '#6a9ad8', '#34589e', '#22407c'];
  for (let f = 0; f < TONES.length; f++) {
    x.fillStyle = rgba(TONES[f], 0.78);
    x.beginPath();
    x.moveTo(-BREECH.r, BREECH.r * KS[f]);
    x.lineTo(LEN + 10, MUZZLE.r * KS[f]);
    x.lineTo(LEN + 10, MUZZLE.r * KS[f + 1]);
    x.lineTo(-BREECH.r, BREECH.r * KS[f + 1]);
    x.closePath();
    x.fill();
  }
  // refraction planes: slanted panes of light inside the crystal, the bands seen through it bent
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const u0 = 16 + i * 34 + hash(i + 40) * 10;
    const sk = 10 + hash(i + 41) * 14;
    x.fillStyle = rgba('#bfe0ff', 0.1 + hash(i + 42) * 0.12);
    x.beginPath();
    x.moveTo(u0, -BREECH.r);
    x.lineTo(u0 + 8, -BREECH.r);
    x.lineTo(u0 + 8 + sk, BREECH.r);
    x.lineTo(u0 + sk, BREECH.r);
    x.closePath();
    x.fill();
  }
  // the cold core: a bright line deep down the middle
  const cg = x.createLinearGradient(0, 0, LEN, 0);
  cg.addColorStop(0, rgba('#6ab0ff', 0.15));
  cg.addColorStop(1, rgba('#d8f0ff', 0.55));
  x.strokeStyle = cg;
  x.lineWidth = 5;
  x.beginPath();
  x.moveTo(6, 2);
  x.lineTo(LEN, 1);
  x.stroke();
  x.globalCompositeOperation = 'source-over';
  // the facet edges along it: bright where the light rolls over them
  for (const [k, a] of [
    [-0.62, 0.8],
    [-0.2, 0.55],
    [0.3, 0.35],
    [0.72, 0.25],
  ] as const) {
    x.strokeStyle = rgba('#ffffff', a);
    x.lineWidth = 1.2;
    x.beginPath();
    x.moveTo(0, BREECH.r * k);
    x.lineTo(LEN, MUZZLE.r * k);
    x.stroke();
  }
  // refractions: little bright chips and caustic flecks inside
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 40; i++) {
    const u = hash(i) * LEN;
    const v = (hash(i + 7) - 0.5) * lerp(BREECH.r, MUZZLE.r, u / LEN) * 1.6;
    x.fillStyle = rgba(i % 3 ? '#c8e0ff' : '#ffffff', 0.25 + hash(i + 9) * 0.4);
    x.beginPath();
    x.ellipse(u, v, 3 + hash(i + 11) * 6, 1, 0, 0, TAU);
    x.fill();
  }
  // the top facet's hard glint
  x.fillStyle = rgba('#ffffff', 0.7);
  x.beginPath();
  x.moveTo(10, -BREECH.r * 0.86);
  x.lineTo(LEN - 10, -MUZZLE.r * 0.84);
  x.lineTo(LEN - 10, -MUZZLE.r * 0.72);
  x.lineTo(10, -BREECH.r * 0.7);
  x.closePath();
  x.fill();
  x.restore();
  // the bands: silver rings round it, and the muzzle's swell
  for (const u of [0.08, 0.42, 0.96]) {
    const rr = lerp(BREECH.r, MUZZLE.r, u) * 1.06;
    const bx = LEN * u;
    solid(x, (p) => p.rect(bx - 4, -rr, 8, rr * 2), { x: bx - 4, y: -rr, w: 8, h: rr * 2 }, 'chrome', '#d0d8e4', { line: 1, ink: INK });
  }
  x.strokeStyle = INK;
  x.lineWidth = 1.6;
  barrelPath(x);
  x.stroke();
  // the cascabel
  solid(x, (p) => p.arc(-BREECH.r * 0.75, 0, 11, 0, TAU), { x: -BREECH.r * 0.75 - 11, y: -11, w: 22, h: 22 }, 'chrome', '#c8d4e8', { line: 1.2, ink: INK });
  // the muzzle's lens: a flared ring of cut crystal round the mouth, the light caught in its rim
  solid(x, (p) => p.ellipse(LEN + 6, 0, 7, MUZZLE.r * 1.22, 0, 0, TAU), { x: LEN - 1, y: -MUZZLE.r * 1.22, w: 14, h: MUZZLE.r * 2.44 }, 'chrome', '#d8ecff', { line: 1.2, ink: INK });
  x.fillStyle = rgba('#ffffff', 0.85);
  x.beginPath();
  x.ellipse(LEN + 5, -MUZZLE.r * 0.6, 2, MUZZLE.r * 0.4, 0, 0, TAU);
  x.fill();
  x.restore();
  void box;
  return c;
}

// ——— the parts ———

const HALL: FootLight = {
  key: { from: [-0.6, -0.6], lit: '#eef4ff', shade: '#3a4470' },
  wash: '#e8eeff',
  bounce: { col: '#4a6ab0', a: 0.35 },
  rims: [
    { from: [0.8, -0.3], col: '#a8c8ff', a: 0.9, w: 3 },
    { from: [-0.8, -0.2], col: '#e8f0ff', a: 0.7, w: 2 },
  ],
};

interface Parts {
  rest: LitFoot;
  hit: LitFoot;
  col: HTMLCanvasElement;
  colH: HTMLCanvasElement;
  cannon: HTMLCanvasElement;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const rest = legTop(yield* litFootSteps(FOOT_ID, pose({ curl: 0.05, wiggle: [0.05, 0, 0.05, 0, 0.05] }), FOOT.w, { leg: 110, light: HALL }));
  yield;
  const hit = legTop(yield* litFootSteps(FOOT_ID, STANCES.struck.pose, FOOT.w, { leg: 110, light: HALL }));
  yield;
  const dark = { col: '#101830', a: 0.2 };
  const col = legColumn(rest, dark);
  const colH = legColumn(hit, dark);
  yield;
  const cannon = cannonCanvas();
  return (partsC.v = { rest, hit, col, colH, cannon });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the beats ———

/** The charge (0…1), building to the shot. */
const chargeAt = (t: number) => sstep(B.charge0, B.fire, t) * (1 - sstep(B.fire, B.fire + 0.15, t));
/** The recoil (0…1…0). */
const recoilAt = (t: number) => {
  const k = t - B.fire;
  return k < 0 ? 0 : k < 0.08 ? k / 0.08 : Math.max(0, 1 - (k - 0.08) / 0.6) ** 2;
};
/** How hit the foot is (0…1…0): knocked aside, coming back with a wobble. */
const hitAt = (t: number) => {
  const k = t - B.hit;
  return k < 0 ? 0 : k < 0.06 ? k / 0.06 : Math.exp(-(k - 0.06) * 3.2);
};
/** How far the crack has run (0…1), and how healed (0 cracked … 1 whole). */
const crackAt = (t: number) => sstep(B.crack0, B.crack1, t);
const healAt = (t: number) => sstep(B.heal0, B.heal1, t);
/** The flash's brightness. */
const flashAt = (t: number) => {
  const k = t - B.hit;
  return k < 0 || k > 0.6 ? 0 : (1 - k / 0.6) ** 1.8;
};

/** The foot's stance now: knocked aside by the smash, wobbling back. */
function footStance(t: number): { tilt: number; sx: number; sy: number; lift: number; hit: boolean } {
  const h = hitAt(t);
  const k = t - B.hit;
  const wob = k > 0 && k < 2 ? Math.exp(-k * 2.5) * Math.sin(k * 14) * 0.05 : 0;
  const idle = Math.sin(t * w(TAU * 0.5)) * 0.012;
  return { tilt: idle + h * 0.2 + wob, sx: 1 + h * 0.08, sy: 1 - h * 0.1, lift: h * 16, hit: h > 0.25 };
}

// ——— live layers ———

/** The bulbs along the top of each wall, chasing away down the hall. */
function bulbs(ctx: Ctx, t: number): void {
  const step = Math.floor(t * (28 / LOOP) + 0.5);
  for (const side of [-1, 1])
    for (let i = 0; i < 14; i++) {
      const z = 1.1 * 1.17 ** i;
      if (z > FAR) break;
      const x = wallX(side, z);
      const y = ceilY(z) + 3 / z;
      const on = (i + step) % 4 === 0;
      const r = Math.max(0.8, 3 / z);
      ctx.fillStyle = on ? '#fff6d8' : '#8a7a5a';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      if (on) glowFast(ctx, x, y, r * 4, '#ffe8b0', 0.6);
    }
}

/** The foot's copies in the panels: in each, the foot as that mirror shows it, smaller further off, flipped every other
 *  fold, the flash going off in each too. */
function copies(ctx: Ctx, P: Parts, t: number): void {
  const st = footStance(t);
  const lf = st.hit ? P.hit : P.rest;
  const fl = flashAt(t - 0.4);
  for (const side of [-1, 1])
    for (const [i, p] of panels(side).entries()) {
      if (i > 5) continue;
      const zm = Math.sqrt(p.z0 * p.z1);
      const s = 0.95 / (zm * 0.85 + 0.25);
      const cx = (p.pts[0][0] + p.pts[1][0]) / 2;
      const base = (p.pts[2][1] + p.pts[3][1]) / 2;
      ctx.save();
      quad(ctx, p.pts);
      ctx.clip();
      ctx.globalAlpha = 0.78 * (1 - i * 0.09);
      ctx.translate(cx, base);
      if ((i + (side > 0 ? 1 : 0)) % 2) ctx.scale(-1, 1);
      drawLegColumn(ctx, lf, st.hit ? P.colH : P.col, st, 0, 0, FOOT.w * s, 260, FOOT.w);
      drawLitFoot(ctx, lf, st, 0, 0, FOOT.w * s, FOOT.w);
      // (each copy flashes a beat after the one nearer: the light going down the hall)
      const fi = flashAt(t - i * 0.06);
      if (fi > 0.01) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.45 * fi;
        drawLitFoot(ctx, lf, st, 0, 0, FOOT.w * s, FOOT.w);
      }
      ctx.restore();
      // the panel's cool glass over it
      ctx.save();
      quad(ctx, p.pts);
      ctx.fillStyle = rgba('#6a90d8', 0.08 + (5 - i) * 0.03);
      ctx.fill();
      if (fi > 0.01) {
        ctx.clip();
        glowFast(ctx, cx, base - FOOT.w * s * 0.6, 80 * s + 26, '#fff0d8', fi * (1 - i * 0.08));
        // the flash's streak across the glass, and its warm edge
        ctx.globalCompositeOperation = 'lighter';
        const top = (p.pts[0][1] + p.pts[1][1]) / 2;
        const hgt = base - top;
        ctx.strokeStyle = rgba('#ffe8c0', 0.55 * fi);
        ctx.lineWidth = Math.abs(p.pts[1][0] - p.pts[0][0]) * 0.3;
        ctx.beginPath();
        ctx.moveTo(cx - hgt * 0.25, base);
        ctx.lineTo(cx + hgt * 0.25, top);
        ctx.stroke();
        ctx.strokeStyle = rgba('#ffc888', 0.8 * fi);
        ctx.lineWidth = 2.5;
        quad(ctx, p.pts);
        ctx.stroke();
      }
      ctx.restore();
    }
  // the far mirror, facing us: the foot (and its flash) small in the middle of the hall's end, the wrong way round
  const fx0 = wallX(-1, FAR);
  const fx1 = wallX(1, FAR);
  const fy0 = ceilY(FAR);
  const fy1 = floorY(FAR);
  ctx.save();
  ctx.beginPath();
  ctx.rect(fx0, fy0, fx1 - fx0, fy1 - fy0);
  ctx.clip();
  const fs = 0.2;
  const fx = VX - (FOOT.x - VX) * 0.16;
  ctx.globalAlpha = 0.85;
  ctx.translate(fx, fy1 - 2);
  ctx.scale(-1, 1);
  drawLegColumn(ctx, lf, st.hit ? P.colH : P.col, st, 0, 0, FOOT.w * fs, 60, FOOT.w);
  drawLitFoot(ctx, lf, st, 0, 0, FOOT.w * fs, FOOT.w);
  ctx.restore();
  if (fl > 0.01) glowFast(ctx, fx + 2, fy1 - 10, 26, '#fff0e0', 0.9 * fl);
}

/** The floor's mirror: the foot and the cannon upside down in the black glass, faint. */
function floorMirror(ctx: Ctx, P: Parts, t: number): void {
  const st = footStance(t);
  const lf = st.hit ? P.hit : P.rest;
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.translate(FOOT.x, FOOT.y);
  ctx.scale(1, -0.7);
  ctx.translate(-FOOT.x, -FOOT.y);
  drawLitFoot(ctx, lf, { ...st, lift: -st.lift }, FOOT.x, FOOT.y, FOOT.w);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.translate(0, 298);
  ctx.scale(1, -0.5);
  ctx.translate(0, -298);
  ctx.drawImage(P.cannon, -recoilAt(t) * 12, 130);
  ctx.restore();
}

function foot(ctx: Ctx, P: Parts, t: number): void {
  const st = footStance(t);
  const lf = st.hit ? P.hit : P.rest;
  groundShadow(ctx, FOOT.x + 8, FOOT.y + 2, FOOT.w * 0.52, 8, 0.6 * (1 - Math.min(0.6, st.lift / 30)), '#02030a', 1.2);
  drawLegColumn(ctx, lf, st.hit ? P.colH : P.col, st, FOOT.x, FOOT.y, FOOT.w, 300);
  drawLitFoot(ctx, lf, st, FOOT.x, FOOT.y, FOOT.w);
  const fl = flashAt(t);
  if (fl > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.12 * fl;
    drawLitFoot(ctx, lf, st, FOOT.x, FOOT.y, FOOT.w);
    ctx.restore();
  }
}

/** The barrel's crack: glowing lines branching up it from the muzzle, running back as it spreads, going out as it
 *  heals (a fixed set of branches, in the barrel's frame). */
const CRACKS: [number, number][][] = (() => {
  const out: [number, number][][] = [];
  const main: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const u = 1 - i / 12;
    main.push([LEN * u * 0.98 + 4, (hash(i + 3) - 0.5) * 14 * (1 - u * 0.3) - 3]);
  }
  out.push(main);
  for (let b = 0; b < 6; b++) {
    const at = main[2 + b * 2];
    const br: [number, number][] = [at];
    const dir = b % 2 ? 1 : -1;
    for (let j = 1; j <= 4; j++) br.push([at[0] - j * 9, at[1] + dir * j * (4 + hash(b + j) * 4)]);
    out.push(br);
  }
  return out;
})();

function crack(ctx: Ctx, t: number, rec: number): void {
  const run = crackAt(t);
  const heal = healAt(t);
  if (run <= 0.01 || heal >= 0.99) return;
  ctx.save();
  ctx.translate(BREECH.x - rec * 12, BREECH.y);
  ctx.rotate(AIM);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [n, line] of CRACKS.entries()) {
    // (the main line runs back first, the branches after it reaches them)
    const start = n ? (n - 1) / 6 * 0.7 : 0;
    const k = sat((run - start) / (n ? 0.3 : 0.9));
    if (k <= 0) continue;
    const m = Math.max(2, Math.ceil(k * line.length));
    // (healing seals it from both ends in to the middle)
    const lo = Math.floor(heal * 0.5 * m);
    const hi = Math.ceil(m - heal * 0.5 * m);
    if (hi - lo < 2) continue;
    const a = 1 - heal ** 3;
    for (const [lw, col, al] of [
      [10, '#5ab0ff', 0.3],
      [4.5, '#bfe8ff', 0.85],
      [1.8, '#fff4d0', 1],
    ] as const) {
      ctx.strokeStyle = rgba(col, al * a);
      ctx.lineWidth = lw * (n ? 0.7 : 1);
      ctx.beginPath();
      for (let j = lo; j < hi; j++) {
        const [x, y] = line[j];
        if (j > lo) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    // a pulse of light running along the main line
    if (!n && a > 0.1) {
      const q = (t * cyc(2.5)) % 1;
      const [px, py] = line[Math.min(hi - 1, lo + Math.floor(q * (hi - lo)))];
      glowFast(ctx, px, py, 10, '#fff4d0', 0.8 * a);
    }
  }
  // the healing's shimmer running along it
  if (heal > 0.01) {
    const u = heal;
    const x = LEN * (1 - u);
    glowFast(ctx, x, 0, 26, '#c8f0ff', 0.6 * Math.sin(u * Math.PI));
  }
  ctx.restore();
}

/** The cannon live: its body (recoiling), the cold light inside it gathering as it charges (motes drawn in to the
 *  muzzle), the muzzle flash, the crack. */
function cannon(ctx: Ctx, P: Parts, t: number): void {
  const rec = recoilAt(t);
  const ch = chargeAt(t);
  ctx.drawImage(P.cannon, -rec * 12, 130);
  // the light inside, breathing, swelling with the charge
  ctx.save();
  ctx.translate(BREECH.x - rec * 12, BREECH.y);
  ctx.rotate(AIM);
  ctx.beginPath();
  barrelPath(ctx);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  const base = 0.2 + Math.sin(t * w(TAU)) * 0.05;
  for (let i = 0; i < 5; i++) glowFast(ctx, LEN * (0.2 + i * 0.18), 0, 30, '#6ab0ff', base + ch * 0.35);
  ctx.restore();
  // motes of light drawn into the muzzle as it charges
  if (ch > 0.02) {
    for (let i = 0; i < 16; i++) {
      const ph = (t * cyc(1.6) + hash(i)) % 1;
      const a = hash(i + 5) * TAU;
      const d = (1 - ph) * (60 + hash(i + 6) * 50);
      const x = MUZZLE.x + 6 + Math.cos(a) * d;
      const y = MUZZLE.y + Math.sin(a) * d * 0.8;
      glowFast(ctx, x, y, 5, '#c8e8ff', ch * Math.sin(ph * Math.PI));
    }
    glowFast(ctx, MUZZLE.x + 8, MUZZLE.y, 20 + ch * 30, '#a8d8ff', ch * 0.8);
  }
  crack(ctx, t, rec);
  // the muzzle flash
  const k = t - B.fire;
  if (k >= 0 && k < 0.2) {
    const a = 1 - k / 0.2;
    glowFast(ctx, MUZZLE.x + 12, MUZZLE.y - 2, 70, '#ffffff', a);
    glowFast(ctx, MUZZLE.x + 12, MUZZLE.y - 2, 140, '#a8d0ff', 0.6 * a);
  }
}

/** The bolt: a crystal spike streaking from the muzzle to the foot, a bright trail behind it. */
function bolt(ctx: Ctx, t: number): void {
  const k = t - B.fire;
  const dur = B.hit - B.fire;
  if (k < 0 || k > dur) return;
  const u = k / dur;
  const tx = FOOT.x - FOOT.w * 0.42;
  const ty = FOOT.y - FOOT.w * 0.5;
  const x = lerp(MUZZLE.x + 14, tx, u);
  const y = lerp(MUZZLE.y, ty, u);
  const ang = Math.atan2(ty - MUZZLE.y, tx - MUZZLE.x);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(x - Math.cos(ang) * 120, y - Math.sin(ang) * 120, x, y);
  g.addColorStop(0, rgba('#6ab0ff', 0));
  g.addColorStop(1, rgba('#e8f6ff', 0.9));
  ctx.strokeStyle = g;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(ang) * 120, y - Math.sin(ang) * 120);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  solid(ctx, (p) => {
    p.moveTo(14, 0);
    p.lineTo(-10, -6);
    p.lineTo(-16, 0);
    p.lineTo(-10, 6);
    p.closePath();
  }, { x: -16, y: -6, w: 30, h: 12 }, 'chrome', '#d8ecff', { line: 1, ink: INK });
  ctx.restore();
  glowFast(ctx, x, y, 22, '#e8f6ff', 0.8);
}

/** The smash: a hot flash at the foot, and shards of the bolt flung out spinning, falling to the glass floor and
 *  skittering, glinting. */
function smash(ctx: Ctx, t: number): void {
  const k = t - B.hit;
  if (k < 0 || k > 1.6) return;
  const cx = FOOT.x - FOOT.w * 0.42;
  const cy = FOOT.y - FOOT.w * 0.5;
  const fl = flashAt(t);
  if (fl > 0.01) {
    glowFast(ctx, cx, cy, 120, '#ff9a60', 0.5 * fl);
    glowFast(ctx, cx, cy, 34, '#ffe0a0', 0.8 * fl);
    // a ring of hot light going out, and streaks flung from the strike
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#ffc890', 0.8 * fl);
    ctx.lineWidth = 3 * fl + 0.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 20 + (1 - fl) * 70, 14 + (1 - fl) * 50, 0, 0, TAU);
    ctx.stroke();
    ctx.lineCap = 'round';
    for (let j = 0; j < 9; j++) {
      const an = Math.PI * 0.5 + (j / 8 - 0.5) * 3.4;
      const r0 = 18 + (1 - fl) * 40;
      const r1 = r0 + 26 + hash(j + 60) * 30;
      ctx.strokeStyle = rgba('#fff0d0', 0.9 * fl);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - Math.sin(an) * r0, cy + Math.cos(an) * r0 * 0.75);
      ctx.lineTo(cx - Math.sin(an) * r1, cy + Math.cos(an) * r1 * 0.75);
      ctx.stroke();
    }
    ctx.restore();
    // a hot star at the strike
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#fff2d0', fl);
    ctx.beginPath();
    for (let j = 0; j < 16; j++) {
      const an = (j / 16) * TAU + 0.2;
      const rr = (j % 2 ? 10 : 46) * (0.6 + (1 - fl) * 0.8);
      ctx.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 30; i++) {
    const a = Math.PI + (hash(i) - 0.5) * 2.6;
    const sp = 120 + hash(i + 1) * 180;
    const life = 1 + hash(i + 2) * 0.6;
    const u = Math.min(1, k / life);
    const floorAt = FOOT.y + 6 + hash(i + 3) * 40;
    let x = cx + Math.cos(a) * sp * u * 0.9;
    let y = cy + Math.sin(a) * sp * u * 0.7 + 320 * u * u;
    if (y > floorAt) {
      y = floorAt;
      x += (hash(i + 4) - 0.5) * 6;
    }
    const s = 4 + hash(i + 5) * 7;
    const al = (1 - sstep(0.7, 1, u)) * Math.min(1, k * 20);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(k * (6 + hash(i + 6) * 10) * (i % 2 ? 1 : -1));
    ctx.globalAlpha = al;
    ctx.fillStyle = i % 3 ? '#c8e4ff' : '#ffffff';
    ctx.strokeStyle = rgba('#3a5a9a', 0.8);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(s, 0);
    ctx.lineTo(-s * 0.6, -s * 0.5);
    ctx.lineTo(-s * 0.4, s * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    if (al > 0.3 && hash(i + 7) > 0.6) glowFast(ctx, x, y, 6, '#e8f6ff', al * Math.abs(Math.sin(k * 14 + i)));
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  bulbs(ctx, t);
  copies(ctx, P, t);
  floorMirror(ctx, P, t);
  foot(ctx, P, t);
  bolt(ctx, t);
  cannon(ctx, P, t);
  smash(ctx, t);
  // the hall lit by the flash
  const fl = flashAt(t);
  if (fl > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#ffe0d0', 0.12 * fl);
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

export const GLASSCANNON_CARD: CardSceneSpec = {
  id: 'glasscannon',
  frame: 'window',
  motion: 'moving',
  focus: { x: 330, y: 170, r: 120 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#eef2ff', 0.03, { warm: '#ffc0a0', cool: '#4a6ad0', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.34, '#03040c', 0.55),
};

registerCardScene(GLASSCANNON_CARD, (k) => {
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
