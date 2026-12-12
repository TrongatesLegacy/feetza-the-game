// Full Tank's card (Legendary: full art, layered, tilting): the pit stop (batch 5's concept gate, FT2). Head-on down a
// racetrack's pit lane on a harsh, bright afternoon: the team garages receding on the left (roller doors up on lit
// bays, the team boards over them), the pit wall and its debris fence on the right with the main straight and a packed
// grandstand beyond, hard blue sky in the gap, heat shimmer off the hot grey asphalt at the far end. A racer built from
// the game's own wooden peel (the blade its nose and floor, the handle its spine, slicks at its corners, a front wing, an
// airbox and a big rear wing; Barefoot Bob in its cockpit) brakes down the lane into its box; the crew of roster feet
// pounce: wheel guns rattle at four corners, the wheels come off and go on, the fuel man plugs in and the big gauge on
// the fuel rig swings from E to F; the board over the pit wall counts up and stops on 2.0 s; the crew jump clear and the
// racer roars out at us down the fast lane, leaving rubber and a cloud of tyre smoke; the next one comes in.
//
// Far to near: the sky, the grandstand, the garages, the pit wall and the lane (0.75), the fuel rig and the board (0.6);
// live: the heat shimmer (0.75), the gauge's needle and the board's digits (0.6), the racer, the crew, the hose and the
// smoke (0.5); the tyre stack and the gear near us (0.3).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { softly, surface } from '../../art/scene/paint';
import { sun } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { type Ground, groundShade } from '../../art/scene/world';
import { billows } from '../../art/scene/fx';
import { PEEL_HEAD, type PeelLook, drawPeelSkin } from '../../art/peelArt';
import { STANCES } from '../../art/style/figure';
import { pose, vnoise } from '../../art/style/kit';
import { type Ctx, hashStr, makeCanvas, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('fulltank');

const W = 560;
const H = 600;
const LOOP = 5.4;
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
const INK = '#2a1810';

// ——— the camera ———

/** The camera: the horizon, the vanishing point's x, the focal length (card units) and our eye's height (metres) over
 *  the lane. Metres: X across (the garages on the left), Y up, Z away down the lane. */
const HZ = 40;
const VX = 290;
const F = 520;
const EYE = 2.9;
const P = (X: number, Y: number, Z: number): [number, number] => [VX + (X * F) / Z, HZ + ((EYE - Y) * F) / Z];
/** Card units per metre at depth Z. */
const S = (Z: number) => F / Z;
/** The lane's lines: the garages' fronts (left), the apron's edge, the fast lane's line, the pit wall (right). */
const GARAGE = -4.4;
const APRON = -3.3;
const FAST = 2.6;
const WALL = 4.0;
/** The grandstand across the main straight: its front and its back, how high it climbs. */
const STAND = { x0: 12, x1: 24, y0: 1.5, y1: 13 };

/** Where the racer stops (its blade's centre) and its parts, in metres from it. */
const BOX_Z = 6.6;
const CAR = { blade: 1.1, top: 0.5, ride: 1.75, fw: { x: 1.5, z: -0.6, r: 0.42, w: 0.46 }, rw: { x: 1.25, z: 2.8, r: 0.46, w: 0.52 }, wingZ: 3.3 };

// ——— the sky and the grandstand ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, -20, 0, HZ + 10);
  g.addColorStop(0, '#2c6fd0');
  g.addColorStop(0.55, '#6aa4e4');
  g.addColorStop(0.85, '#bcd8f0');
  g.addColorStop(1, '#eef2f0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HZ + 12);
  // a thin high haze, sun-bleached
  softly(ctx, { x: 0, y: 0, w: W, h: HZ + 12 }, (c) => {
    for (let i = 0; i < 6; i++) {
      c.fillStyle = rgba('#ffffff', 0.12);
      c.beginPath();
      c.ellipse(120 + r() * 360, 6 + r() * 26, 70 + r() * 60, 4 + r() * 4, -0.05, 0, TAU);
      c.fill();
    }
  }, 0.25);
  // far off down the lane: the track's buildings in the heat (a control tower, the pit exit's gantry), hazed out
  ctx.fillStyle = '#a8b4c0';
  for (const [x0, x1, h] of [[262, 280, 14], [280, 300, 8], [300, 318, 18], [318, 330, 6]] as [number, number, number][]) ctx.fillRect(x0, HZ - h, x1 - x0, h + 1);
  ctx.fillStyle = '#c8d0d8';
  ctx.fillRect(304, HZ - 22, 10, 5);
}

/** The grandstand across the main straight (right): a steel roof, tiers of seats packed with a crowd in colours,
 *  sponsor boards along its front; the track in front of it and the pit wall's far side. */
function grandstand(ctx: Ctx, r: R): void {
  const { x0, x1, y0, y1 } = STAND;
  const ZN = 9;
  const ZF = 400;
  // its face: a quad from its front lip at y0 up to its back at y1, running away
  const face = new Path2D();
  const q = [P(x0, y0, ZN), P(x1, y1, ZN), P(x1, y1, ZF), P(x0, y0, ZF)];
  q.forEach(([x, y], i) => (i ? face.lineTo(x, y) : face.moveTo(x, y)));
  face.closePath();
  ctx.save();
  ctx.clip(face);
  ctx.fillStyle = '#4a4a58';
  ctx.fillRect(VX, -40, W, 200);
  // the tiers: rows of seats and the crowd in them, each row a line in perspective, hazier far off
  for (let k = 0; k < 26; k++) {
    const u = k / 26;
    const X = lerp(x0, x1, u);
    const Y = lerp(y0, y1, u);
    for (let Z = ZN; Z < 160; Z += 0.55 + Z * 0.03) {
      const [x, y] = P(X, Y, Z);
      const s = S(Z);
      const far = sat((Z - 10) / 120);
      const c = ['#e8402a', '#f4d23a', '#ffffff', '#2a6ad8', '#f08a2a', '#e8e0d0', '#3a3a48'][Math.floor(r() * 7)];
      ctx.fillStyle = rgba(c, 0.85 * (1 - far * 0.6));
      ctx.fillRect(x, y - s * 0.32, Math.max(0.6, s * 0.36), Math.max(0.6, s * 0.3));
    }
  }
  // haze down its length
  const hg = ctx.createLinearGradient(W, 0, VX, 0);
  hg.addColorStop(0, rgba('#c8d4e0', 0));
  hg.addColorStop(1, rgba('#c8d4e0', 0.85));
  ctx.fillStyle = hg;
  ctx.fillRect(VX, -40, W - VX, 200);
  // the roof's shadow over its upper tiers
  ctx.fillStyle = rgba('#141824', 0.35);
  const sh = [P(x0 + 6, y1 - 3, ZN), P(x1, y1, ZN), P(x1, y1, ZF), P(x0 + 6, y1 - 3, ZF)];
  ctx.beginPath();
  sh.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.fill();
  ctx.restore();
  // the roof: a steel canopy's edge, lit underside
  ctx.fillStyle = '#d8dce4';
  const roof = [P(x0 + 3, y1 + 2.4, ZN), P(x1, y1 + 3.6, ZN), P(x1, y1 + 3.6, ZF), P(x0 + 3, y1 + 2.4, ZF)];
  ctx.beginPath();
  roof.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.fill();
  ctx.strokeStyle = rgba('#5a6070', 0.8);
  ctx.lineWidth = 1;
  for (let Z = ZN; Z < 120; Z += 4 + Z * 0.05) {
    const [ax, ay] = P(x0 + 3, y1 + 2.4, Z);
    const [bx, by] = P(x0 + 3, y1 - 2, Z);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  // sponsor boards along its front lip, then the track's tarmac and the run-off in front of it
  for (let Z = ZN; Z < 200; Z += 6) {
    const [ax, ay] = P(x0, y0, Z);
    const [bx, by] = P(x0, y0 - 1.1, Z + 5.6);
    const cols = ['#e8302a', '#ffffff', '#1a1a1a', '#f4c430'];
    ctx.fillStyle = cols[Math.floor(Z / 6) % 4];
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(P(x0, y0, Z + 5.6)[0], P(x0, y0, Z + 5.6)[1]);
    ctx.lineTo(bx, by);
    ctx.lineTo(P(x0, y0 - 1.1, Z)[0], P(x0, y0 - 1.1, Z)[1]);
    ctx.closePath();
    ctx.fill();
  }
}

// ——— the lane ———

/** The pit lane as a ground shader: sun-baked asphalt (aggregate glinting, worn smooth in the wheel lines, black
 *  crack-sealing in tar snakes), the garages' concrete apron in slabs, white lines, the team's yellow box with its
 *  wheel marks, other teams' boxes down the lane, rubber laid down where cars brake and launch, and a mirage of the sky
 *  far off. Quieter near us, under the text. */
function laneShader(): (X: number, Z: number, fw: number) => [number, number, number, number] {
  const KX = (EYE * F) / (H - HZ) / F;
  const KZ = (EYE * F) / (H - HZ) / (W * 0.9);
  const line = (d: number, half: number, f: number) => sat((half - Math.abs(d)) / f + 0.5);
  const gfz = (fz: number) => 1 - sat(fz / 0.03);
  return (X0, Z0, fw0) => {
    const X = X0 * KX;
    const Z = Z0 * KZ;
    const fx = Math.max(0.004, fw0 * KX);
    const fz = Math.max(0.004, (Z * Z) / (EYE * F));
    const quiet = 1 - sstep(3.2, 4.6, Z);
    // the asphalt: a hot mid grey, blotched, aggregate in it, smoothed in the wheel lines
    const big = vnoise(X * 0.35, Z * 0.12, 3) * 0.6 + vnoise(X * 1.3, Z * 0.5, 5) * 0.4;
    // (the aggregate: fine stones in the binder, a few catching the sun; gone smooth with distance)
    const gf = 1 - sat(fz / 0.05);
    const stones = gf > 0 ? (vnoise(X * 24, Z * 24, 7) - 0.5) * 0.6 + (vnoise(X * 61, Z * 61, 8) - 0.5) * 0.4 : 0;
    const glint = gf > 0 && vnoise(X * 90, Z * 90, 9) > 0.86 ? 0.5 * gf : 0;
    const grit = stones * gf * 0.75 + glint;
    let v = 0.5 + (big - 0.5) * 0.3 + grit * 0.45 * (1 - quiet * 0.5);
    let col: [number, number, number] = [136 * v * 2, 131 * v * 2, 124 * v * 2];
    // the concrete apron by the garages, in slabs
    if (X < APRON) {
      const j = Math.min(Math.abs(((Z + 1000) % 3.2) - 1.6) - 1.56, 0);
      const joint = line(((Z + 1000) % 3.2) - 1.6 > 0 ? 1.6 - (((Z + 1000) % 3.2) - 1.6) : ((Z + 1000) % 3.2) - 1.6 + 1.6, 0.03, fz) + j;
      const cv = 0.92 + (big - 0.5) * 0.12 + grit * 0.15;
      col = [176 * cv, 170 * cv, 158 * cv];
      col = col.map((c) => c * (1 - sat(joint) * 0.35)) as [number, number, number];
      // oil stains in front of the bays
      const oil = sstep(0.62, 0.8, vnoise(X * 0.9, Z * 0.35, 11));
      col = col.map((c) => c * (1 - oil * 0.3)) as [number, number, number];
    }
    // tar snakes: crack-sealing, wavy black lines, glossy
    const ts = Math.abs(vnoise(X * 0.5, Z * 0.18, 19) - 0.5);
    const snake = line(ts, 0.008, Math.max(0.004, fx * 0.5)) * (X > APRON ? 1 : 0) * (1 - quiet * 0.7);
    col = col.map((c) => c * (1 - snake * 0.55)) as [number, number, number];
    // rubber: the cars' lines into the boxes and out down the fast lane, darker where they brake and launch
    let rub = 0;
    for (const lx of [-1.5, 1.5, -1.25, 1.25]) {
      const d = X - lx;
      rub = Math.max(rub, line(d, 0.18, fx) * 0.3 * sstep(4.5, 9, Z) * (1 - sstep(16, 40, Z)));
    }
    // (the launch: two black stripes from the rear wheels' marks forward, and on into the fast lane)
    for (const s of [-1, 1]) {
      const lx = s * 1.25 + sstep(BOX_Z + 2.8, 2, Z) * 1.8;
      rub = Math.max(rub, line(X - lx, 0.15, fx) * 0.45 * sstep(1.4, 3, Z) * (1 - sstep(BOX_Z + 2.6, BOX_Z + 3.2, Z)));
    }
    for (const lx of [3.0, 3.6]) rub = Math.max(rub, line(X - lx, 0.2, fx) * 0.3);
    rub *= 0.7 + vnoise(X * 2, Z * 0.7, 23) * 0.5;
    col = col.map((c) => lerp(c, 34, rub)) as [number, number, number];
    // oil drips where cars have sat in the boxes, and rubber marbles (crumbs off the tyres) along the lines
    if (X > APRON) {
      const oil = sstep(0.7, 0.86, vnoise(X * 1.6, Z * 0.9, 31)) * sstep(0.55, 0.7, vnoise(X * 0.4, Z * 0.25, 33));
      col = col.map((c) => lerp(c, c * 0.45, oil * 0.8)) as [number, number, number];
      if (gfz(fz) > 0 && Z > 4 && vnoise(X * 30, Z * 30, 37) > 0.95 && Math.abs(Math.abs(X) - 1.4) < 0.35) col = col.map((c) => c * 0.6) as [number, number, number];
    }
    // white lines: the apron's edge and the fast lane's
    const white = Math.max(line(X - APRON, 0.07, fx), line(X - FAST, 0.08, fx));
    // the boxes: ours (yellow outline, white wheel marks) and the others down the lane
    let yel = 0;
    for (const [z0, z1] of [[4.3, 10.9], [16.4, 23], [28.5, 35.1], [40.6, 47.2], [52.7, 59.3], [64.8, 71.4]]) {
      if (Z < z0 - 1 || Z > z1 + 1) continue;
      const inZ = Z > z0 && Z < z1 ? 1 : 0;
      yel = Math.max(yel, line(X + 2.1, 0.06, fx) * inZ, line(X - 2.1, 0.06, fx) * inZ);
      if (Math.abs(X) < 2.16) yel = Math.max(yel, line(Z - z0, 0.06, fz), line(Z - z1, 0.06, fz));
    }
    let tick = 0;
    for (const [lx, lz] of [[-1.5, BOX_Z - 0.6], [1.5, BOX_Z - 0.6], [-1.25, BOX_Z + 2.8], [1.25, BOX_Z + 2.8]] as [number, number][]) {
      if (Math.abs(X - lx) < 0.3) tick = Math.max(tick, line(Z - lz - 0.46, 0.05, fz));
    }
    // a painted chevron and the team's stripe at the box's front (the stop line)
    const paint = Math.max(white, tick) * (0.85 + grit * 0.3) * (1 - quiet * 0.35);
    yel *= 1 - quiet * 0.45;
    col = col.map((c) => lerp(c, 236, paint)) as [number, number, number];
    col = [lerp(col[0], 244, yel), lerp(col[1], 196, yel), lerp(col[2], 44, yel)];
    // the sun's glare off the far asphalt, and the mirage: the sky in a shimmering pool far down the lane
    const glare = sstep(14, 60, Z);
    col = col.map((c, i) => lerp(c, [232, 228, 218][i], glare * 0.35)) as [number, number, number];
    const mir = sstep(30, 90, Z) * (0.65 + 0.35 * Math.sin(Z * 0.6 + vnoise(X, Z * 0.1, 29) * 6));
    col = col.map((c, i) => lerp(c, [196, 220, 244][i], mir * 0.75)) as [number, number, number];
    // quieter near us: the grit and the light flatten a little under the text
    if (quiet > 0) col = col.map((c) => lerp(c, c * 0.86 + 12, quiet * 0.5)) as [number, number, number];
    v = 0;
    return [Math.min(255, col[0]), Math.min(255, col[1]), Math.min(255, col[2]), v];
  };
}

const G: Ground = { horizon: HZ, vx: VX, foot: H, w: W };

function lane(ctx: Ctx, box = { x: 0, y: HZ, w: W, h: H - HZ }): void {
  groundShade(ctx, box, G, { color: '#e4e8ec', far: 0.5 }, laneShader(), { bloom: 0 });
}

/** A quad in metres. */
function quad(ctx: Ctx, pts: [number, number, number][], fill: string | CanvasGradient): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  pts.forEach(([X, Y, Z], i) => {
    const [x, y] = P(X, Y, Z);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  ctx.closePath();
  ctx.fill();
}

/** Clip to a quad in metres. */
function clipQuad(ctx: Ctx, pts: [number, number, number][]): void {
  ctx.beginPath();
  pts.forEach(([X, Y, Z], i) => {
    const [x, y] = P(X, Y, Z);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  ctx.closePath();
  ctx.clip();
}

/** The pit wall on the right: a concrete wall with sponsor panels, the debris fence over it on posts, the pit wall's
 *  gantry stand; the main straight's tarmac beyond it. */
function pitWall(ctx: Ctx, r: R): void {
  // the straight beyond, in the sun
  quad(ctx, [[WALL, 0, 7], [STAND.x0, STAND.y0 - 1.1, 7], [STAND.x0, STAND.y0 - 1.1, 600], [WALL, 0, 600]], '#9a968e');
  for (const lx of [7, 9.5]) {
    ctx.strokeStyle = rgba('#3a3836', 0.35);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(...P(lx, 0, 8));
    ctx.lineTo(...P(lx, 0, 400));
    ctx.stroke();
  }
  // the wall: its top lit, its face towards us in the light, its foot
  const Hh = 1.1;
  quad(ctx, [[WALL, Hh, 4], [WALL + 0.35, Hh, 4], [WALL + 0.35, Hh, 600], [WALL, Hh, 600]], '#e8e4dc');
  const fg = ctx.createLinearGradient(W, 0, VX, 0);
  fg.addColorStop(0, '#8a8a9a');
  fg.addColorStop(1, '#c8c8d0');
  quad(ctx, [[WALL, 0, 4], [WALL, Hh, 4], [WALL, Hh, 600], [WALL, 0, 600]], fg);
  // panels on it: sponsor stripes in red and white, a blue band
  for (let Z = 4; Z < 160; Z += 5) {
    const c = Math.floor(Z / 5) % 3;
    quad(ctx, [[WALL, 0.15, Z + 0.2], [WALL, 0.85, Z + 0.2], [WALL, 0.85, Z + 4.8], [WALL, 0.15, Z + 4.8]], ['#a8241e', '#c8c8d4', '#1e4aa0'][c]);
  }
  ctx.save();
  clipQuad(ctx, [[WALL, 0, 4], [WALL, Hh, 4], [WALL, Hh, 600], [WALL, 0, 600]]);
  surface(ctx, r, { x: 360, y: HZ, w: 200, h: 280 }, '#a8a8b4', { over: true, vary: 0.25, strokes: 0.2 });
  ctx.restore();
  // the debris fence: posts and the mesh between them, catching the light
  for (let Z = 5; Z < 300; Z += 3 + Z * 0.04) {
    const [ax, ay] = P(WALL + 0.2, Hh, Z);
    const [bx, by] = P(WALL + 0.2, Hh + 2.6, Z);
    ctx.strokeStyle = rgba('#5a5a62', 0.9);
    ctx.lineWidth = Math.max(0.6, S(Z) * 0.08);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  ctx.save();
  const mesh = new Path2D();
  [[WALL + 0.2, Hh, 5], [WALL + 0.2, Hh + 2.6, 5], [WALL + 0.2, Hh + 2.6, 300], [WALL + 0.2, Hh, 300]].forEach(([X, Y, Z], i) => {
    const [x, y] = P(X, Y, Z);
    if (i) mesh.lineTo(x, y);
    else mesh.moveTo(x, y);
  });
  ctx.clip(mesh);
  ctx.strokeStyle = rgba('#e8ecf0', 0.16);
  ctx.lineWidth = 0.6;
  for (let i = -40; i < 80; i++) {
    ctx.beginPath();
    ctx.moveTo(VX + i * 6, -10);
    ctx.lineTo(VX + i * 6 + 200, 300);
    ctx.moveTo(VX + i * 6 + 200, -10);
    ctx.lineTo(VX + i * 6, 300);
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#c8d0dc', 0.08);
  ctx.fill(mesh);
  ctx.restore();
  // the wall's shadow on the fast lane (the sun high behind us on the right: thrown to the left of it)
  quad(ctx, [[WALL, 0, 4], [WALL - 0.75, 0, 4.6], [WALL - 0.75, 0, 600], [WALL, 0, 600]], rgba('#2a2a40', 0.35));
  quad(ctx, [[WALL - 0.75, 0, 4.6], [WALL - 0.95, 0, 5.0], [WALL - 0.95, 0, 600], [WALL - 0.75, 0, 600]], rgba('#2a2a40', 0.15));
}

/** The garages on the left, receding, their fronts in the afternoon sun: concrete pillars between bays, roller doors
 *  rolled up on bays lit by fluorescent strips (the floor going in, the partition wall facing us with its racks of
 *  slicks, a team banner on the back wall), team-colour fascias over them, the roof's lip and its terrace railing, the
 *  roof's shadow along the top. */
function garages(ctx: Ctx, r: R): void {
  const X = GARAGE;
  const top = 4.8;
  const door = 3.5;
  const DEEP = 7;
  quad(ctx, [[X, 0, 3], [X, top, 3], [X, top, 500], [X, 0, 500]], '#d8d0c2');
  const BAY = 6;
  const team = ['#d8302a', '#2a5ac8', '#f4c430', '#e8e8e8', '#2a9a8a', '#f08a2a', '#7a3ac8', '#1a1a1a'];
  for (let i = 0; i < 40; i++) {
    const z0 = 4 + i * BAY;
    const z1 = z0 + BAY;
    const pz0 = z0 + 0.5;
    if (S(z0) < 1.2) break;
    const near = S(z1) > 40;
    const tc = team[i % 8];
    // the open bay, clipped to its door: its floor, its partition wall at the far side (facing us), its back wall
    ctx.save();
    const door2 = new Path2D();
    [[X, 0, pz0], [X, door, pz0], [X, door, z1], [X, 0, z1]].forEach(([a, b, c], j) => {
      const [x, y] = P(a, b, c);
      if (j) door2.lineTo(x, y);
      else door2.moveTo(x, y);
    });
    door2.closePath();
    ctx.clip(door2);
    quad(ctx, [[X - DEEP, door, pz0], [X, door, pz0], [X, door, z1], [X - DEEP, door, z1]], '#3a3c44');
    quad(ctx, [[X - DEEP, 0, pz0], [X, 0, pz0], [X, 0, z1], [X - DEEP, 0, z1]], '#8a8a8e');
    quad(ctx, [[X - DEEP, 0, pz0], [X - DEEP, door, pz0], [X - DEEP, door, z1], [X - DEEP, 0, z1]], '#5a5c66');
    quad(ctx, [[X - DEEP, 0, z1], [X - DEEP, door, z1], [X, door, z1], [X, 0, z1]], '#7a7c86');
    // (the team's banner on the back wall, racks of slicks on the partition, a fluorescent strip)
    quad(ctx, [[X - DEEP, 1.6, pz0 + 1.2], [X - DEEP, 2.8, pz0 + 1.2], [X - DEEP, 2.8, z1 - 1.2], [X - DEEP, 1.6, z1 - 1.2]], tc);
    for (let j = 0; j < (near ? 0 : 2); j++) {
      for (let k = 0; k < 4; k++) {
        const [tx, ty] = P(X - 1.2 - k * 1.3, 0.45 + j * 0.85, z1 - 0.05);
        const s = S(z1);
        ctx.fillStyle = '#16161a';
        ctx.beginPath();
        ctx.ellipse(tx, ty, s * 0.36, s * 0.36, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#8a8a96';
        ctx.beginPath();
        ctx.ellipse(tx, ty, s * 0.17, s * 0.17, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = rgba('#f4c430', 0.8);
        ctx.fillRect(tx - s * 0.3, ty - s * 0.02, s * 0.08, s * 0.04);
      }
    }
    const [lx0, ly0] = P(X - 2, door - 0.05, pz0 + 0.6);
    const [lx1, ly1] = P(X - 2, door - 0.05, z1 - 0.6);
    ctx.strokeStyle = rgba('#f4fbff', 0.95);
    ctx.lineWidth = Math.max(0.6, S(z0) * 0.07);
    ctx.beginPath();
    ctx.moveTo(lx0, ly0);
    ctx.lineTo(lx1, ly1);
    ctx.stroke();
    // (the sun slanting in across the floor at the door)
    quad(ctx, [[X, 0, pz0], [X - 1.4, 0, pz0 + 0.9], [X - 1.4, 0, z1], [X, 0, z1]], rgba('#fff2d8', 0.3));
    ctx.restore();
    // the pillar between bays: its face towards the lane and its edge towards us, both in the sun
    quad(ctx, [[X, 0, z0], [X, top, z0], [X, top, pz0], [X, 0, pz0]], '#efe8dc');
    quad(ctx, [[X, 0, z0], [X, top, z0], [X + 0.25, top, z0], [X + 0.25, 0, z0]], '#fff8ec');
    // the rolled-up door's drum, the fascia in the team's colour with its name board
    quad(ctx, [[X, door, pz0], [X, door + 0.25, pz0], [X, door + 0.25, z1], [X, door, z1]], '#5a5a62');
    quad(ctx, [[X, door + 0.3, pz0], [X, top - 0.1, pz0], [X, top - 0.1, z1], [X, door + 0.3, z1]], tc);
    quad(ctx, [[X, door + 0.62, pz0 + 0.8], [X, door + 0.95, pz0 + 0.8], [X, door + 0.95, z1 - 1.6], [X, door + 0.62, z1 - 1.6]], rgba(tc === '#e8e8e8' || tc === '#f4c430' ? '#1a1a1a' : '#ffffff', 0.8));
    // the bay number painted on the pillar
    const [nx, ny] = P(X, 2.2, z0 + 0.25);
    const ns = S(z0 + 0.25);
    if (ns > 6) {
      ctx.save();
      ctx.translate(nx, ny);
      ctx.transform(1, -0.35, 0, 1, 0, 0);
      ctx.font = `bold ${Math.round(ns * 0.34)}px Fredoka, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = rgba('#3a3a42', 0.8);
      ctx.fillText(String(i + 1), 0, 0);
      ctx.restore();
    }
  }
  ctx.save();
  clipQuad(ctx, [[X, 0, 3], [X, top, 3], [X, top, 500], [X, 0, 500]]);
  surface(ctx, r, { x: 0, y: 0, w: VX, h: 300 }, '#d8d0c2', { over: true, vary: 0.2, strokes: 0.15 });
  ctx.restore();
  // the roof's shadow along the facade's top (the sun high behind us on the right), its lip and the terrace railing
  quad(ctx, [[X, top - 0.5, 3], [X, top, 3], [X, top, 500], [X, top - 0.5, 500]], rgba('#3a3448', 0.35));
  quad(ctx, [[X, top, 3], [X + 0.4, top, 3], [X + 0.4, top, 500], [X, top, 500]], '#fffaf0');
  quad(ctx, [[X + 0.4, top - 0.25, 3], [X + 0.4, top, 3], [X + 0.4, top, 500], [X + 0.4, top - 0.25, 500]], '#e8e2d6');
  for (let Z = 3; Z < 200; Z += 1.6 + Z * 0.03) {
    ctx.strokeStyle = rgba('#8a8e96', 0.9);
    ctx.lineWidth = Math.max(0.5, S(Z) * 0.04);
    ctx.beginPath();
    ctx.moveTo(...P(X + 0.3, top, Z));
    ctx.lineTo(...P(X + 0.3, top + 1.1, Z));
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#f4f6f8', 0.95);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(...P(X + 0.3, top + 1.1, 3));
  ctx.lineTo(...P(X + 0.3, top + 1.1, 400));
  ctx.stroke();
  // (the facade's foot: a grimy kick strip, the apron's bounce)
  quad(ctx, [[X, 0, 3], [X, 0.25, 3], [X, 0.25, 500], [X, 0, 500]], rgba('#5a5048', 0.5));
  texture(ctx, 'worn', 'alpha', { x: 0, y: 0, w: VX, h: 260 }, { scale: 90, alpha: 0.14 });
}

// ——— the fuel rig, the board, the gear ———

/** The fuel rig: a tall steel tower by our bay (its tank column, a hose reel, the big gauge on its face from E to F
 *  with a peel for its mark), its shadow on the apron. The needle is live. */
const RIG = { X: -3.55, Z: 8.0 };
const GAUGE = (() => {
  const [x, y] = P(RIG.X + 0.36, 1.72, RIG.Z);
  return { x, y, r: S(RIG.Z) * 0.56 };
})();
function rig(ctx: Ctx, r: R): void {
  const { X, Z } = RIG;
  const s = S(Z);
  // its shadow on the apron (falling left and away, up the garage's foot)
  ctx.fillStyle = rgba('#2a2a40', 0.4);
  ctx.beginPath();
  ctx.moveTo(...P(X + 0.35, 0, Z));
  ctx.lineTo(...P(X - 0.35, 0, Z));
  ctx.lineTo(...P(GARAGE, 0, Z + 0.9));
  ctx.lineTo(...P(GARAGE, 1.4, Z + 1.4));
  ctx.lineTo(...P(GARAGE, 1.2, Z + 2.0));
  ctx.lineTo(...P(GARAGE, 0, Z + 1.6));
  ctx.closePath();
  ctx.fill();
  // the column: a steel tank, rounded, lit on its right
  const [cx, cy0] = P(X, 0, Z);
  const cy1 = P(X, 2.5, Z)[1];
  const cw = s * 0.7;
  const g = ctx.createLinearGradient(cx - cw / 2, 0, cx + cw / 2, 0);
  g.addColorStop(0, '#6a6878');
  g.addColorStop(0.3, '#a8a6b0');
  g.addColorStop(0.75, '#f4f0ea');
  g.addColorStop(1, '#c8c4c0');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(cx - cw / 2, cy1, cw, cy0 - cy1, [cw * 0.3, cw * 0.3, 2, 2]);
  ctx.fill();
  texture(ctx, 'brushed', 'alpha', { x: cx - cw / 2, y: cy1, w: cw, h: cy0 - cy1 }, { scale: 40, alpha: 0.3, rot: Math.PI / 2 });
  // a red band, a hazard stripe at its foot
  ctx.fillStyle = '#d8302a';
  ctx.fillRect(cx - cw / 2, cy1 + (cy0 - cy1) * 0.12, cw, s * 0.16);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#1a1a1a' : '#f4c430';
    ctx.fillRect(cx - cw / 2 + (i * cw) / 6, cy0 - s * 0.14, cw / 6, s * 0.14);
  }
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.lineWidth = 1.4;
  ctx.strokeRect(cx - cw / 2, cy1, cw, cy0 - cy1);
  // the hose reel on its side (right), the hose wound on it
  const [hx, hy] = P(X + 0.42, 0.9, Z);
  ctx.fillStyle = '#2a2a30';
  ctx.beginPath();
  ctx.ellipse(hx, hy, s * 0.14, s * 0.3, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#5a5a66', 0.9);
  ctx.lineWidth = 1;
  for (let k = 0; k < 6; k++) {
    ctx.beginPath();
    ctx.ellipse(hx, hy, s * 0.13, s * 0.29 - k * 0.8, 0, -1.2, 1.2);
    ctx.stroke();
  }
  // the gauge: a white dial in a chrome bezel, E to F round its top, a peel for its mark, red at E
  const { x, y, r: gr } = GAUGE;
  ctx.fillStyle = rgba('#1a1410', 0.35);
  ctx.beginPath();
  ctx.arc(x + 2, y + 3, gr + 3, 0, TAU);
  ctx.fill();
  const bz = ctx.createLinearGradient(x - gr, y - gr, x + gr, y + gr);
  bz.addColorStop(0, '#ffffff');
  bz.addColorStop(0.5, '#9a9aa8');
  bz.addColorStop(1, '#3a3a48');
  ctx.fillStyle = bz;
  ctx.beginPath();
  ctx.arc(x, y, gr + 3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f8f6f0';
  ctx.beginPath();
  ctx.arc(x, y, gr, 0, TAU);
  ctx.fill();
  // the scale: an arc of ticks from E (left) to F (right), the end of it green-gold
  for (let i = 0; i <= 10; i++) {
    const a = lerp(GA0, GA1, i / 10);
    const l = i % 5 ? 0.8 : 0.68;
    ctx.strokeStyle = i < 2 ? '#d8302a' : '#2a2420';
    ctx.lineWidth = i % 5 ? 1 : 1.8;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * gr * 0.92, y + Math.sin(a) * gr * 0.92);
    ctx.lineTo(x + Math.cos(a) * gr * l, y + Math.sin(a) * gr * l);
    ctx.stroke();
  }
  ctx.font = `bold ${Math.round(gr * 0.42)}px Fredoka, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#d8302a';
  ctx.fillText('E', x + Math.cos(GA0) * gr * 0.5, y + Math.sin(GA0) * gr * 0.5);
  ctx.fillStyle = '#1a6a3a';
  ctx.fillText('F', x + Math.cos(GA1) * gr * 0.5, y + Math.sin(GA1) * gr * 0.5);
  // (the peel mark: a little peel under the hub)
  ctx.fillStyle = '#c88a4a';
  ctx.beginPath();
  ctx.arc(x, y + gr * 0.42, gr * 0.16, 0, TAU);
  ctx.fill();
  ctx.fillRect(x - gr * 0.04, y + gr * 0.5, gr * 0.08, gr * 0.3);
  ctx.strokeStyle = rgba(INK, 0.7);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(x, y + gr * 0.42, gr * 0.16, 0, TAU);
  ctx.stroke();
  void r;
}
/** The gauge's scale: E at the left, F at the right, over its top. */
const GA0 = Math.PI * 0.85;
const GA1 = Math.PI * 2.15;

/** The board over the pit wall (right): a black LED board on a post, its digits live. */
const BOARD = (() => {
  const Z = 9.4;
  const [x0, y0] = P(2.5, 2.3, Z);
  const [x1, y1] = P(3.9, 1.45, Z);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, Z };
})();
function board(ctx: Ctx): void {
  const { x, y, w: bw, h: bh, Z } = BOARD;
  // the post down to the wall, its shadow
  const [px, py] = P(3.6, 1.1, Z);
  ctx.fillStyle = '#3a3a42';
  ctx.fillRect(px - 2, y + bh, 4, py - y - bh);
  ctx.fillStyle = rgba('#1a1414', 0.4);
  ctx.fillRect(x + 4, y + 5, bw, bh);
  ctx.fillStyle = '#16161c';
  ctx.beginPath();
  ctx.roundRect(x, y, bw, bh, 3);
  ctx.fill();
  ctx.strokeStyle = '#6a6a78';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // its top lit by the sun, a hood
  ctx.fillStyle = '#5a5a68';
  ctx.fillRect(x - 2, y - 3, bw + 4, 4);
  ctx.fillStyle = rgba('#ffffff', 0.5);
  ctx.fillRect(x - 2, y - 3, bw + 4, 1);
  // its label: PIT
  ctx.font = `bold ${Math.round(bh * 0.2)}px Fredoka, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#f4c430';
  ctx.fillText('PIT', x + 4, y + 3);
  // the LED field, unlit
  ctx.fillStyle = rgba('#3a1408', 0.6);
  for (let j = 0; j < 7; j++) for (let i = 0; i < 18; i++) ctx.fillRect(x + 6 + i * ((bw - 12) / 18), y + bh * 0.32 + j * ((bh * 0.6) / 7), 1.5, 1.5);
}

/** The near tyre stack (lower left): three fresh slicks lying flat, yellow-lettered, a blanket on the top one; and a
 *  coil of air hose and a spare wheel gun on the lower right. */
function nearGear(ctx: Ctx, r: R): void {
  const [x, y0] = P(-1.4, 0, 3.4);
  const s = S(3.4);
  const rx = s * 0.34;
  const ry = rx * 0.62;
  const th = s * 0.3;
  groundShadow(ctx, x - rx * 0.5, y0 - 2, rx * 1.25, ry * 0.9, 0.5, '#1a1428');
  for (let k = 0; k < 3; k++) {
    const yb = y0 - k * th;
    // the tread: a black band
    const g = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
    g.addColorStop(0, '#0a0a0c');
    g.addColorStop(0.3, '#16161a');
    g.addColorStop(0.75, '#3a3a42');
    g.addColorStop(1, '#5e5e68');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, yb, rx, ry, 0, 0, Math.PI);
    ctx.lineTo(x - rx, yb - th);
    ctx.ellipse(x, yb - th, rx, ry, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#000000', 0.7);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // its lettering's band
    ctx.fillStyle = rgba('#f4c430', 0.85);
    for (let i = 0; i < 5; i++) {
      const a = 0.4 + i * 0.5;
      ctx.fillRect(x + Math.cos(a) * rx * 0.96 - 3, yb - th * 0.55 + Math.sin(a) * ry * 0.6, 5, 2);
    }
  }
  // the top: the sidewall ring and the rim's hole, a red tyre blanket half over it
  const yt = y0 - 3 * th;
  ctx.fillStyle = '#26262c';
  ctx.beginPath();
  ctx.ellipse(x, yt, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#0a0a0c';
  ctx.beginPath();
  ctx.ellipse(x, yt, rx * 0.55, ry * 0.55, 0, 0, TAU);
  ctx.fill();
  // (its alloy rim and centre nut, the sun on the rim's right)
  const rg = ctx.createLinearGradient(x - rx * 0.55, 0, x + rx * 0.55, 0);
  rg.addColorStop(0, '#5a5a66');
  rg.addColorStop(0.6, '#c8c8d4');
  rg.addColorStop(1, '#ffffff');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.ellipse(x, yt + 1, rx * 0.5, ry * 0.5, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#2a2a34', 0.8);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    ctx.beginPath();
    ctx.moveTo(x, yt + 1);
    ctx.lineTo(x + Math.cos(a) * rx * 0.46, yt + 1 + Math.sin(a) * ry * 0.46);
    ctx.stroke();
  }
  ctx.fillStyle = '#d8302a';
  ctx.beginPath();
  ctx.ellipse(x, yt + 1, rx * 0.1, ry * 0.1, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#ffffff', 0.35);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, yt, rx * 0.92, ry * 0.9, 0, -0.9, 0.5);
  ctx.stroke();
  // the air hose coiled on the lane at the right, a wheel gun lying on it
  const [hx, hy] = P(1.25, 0, 3.3);
  const hs = S(3.3);
  groundShadow(ctx, hx - 6, hy + 2, hs * 0.42, hs * 0.14, 0.4, '#1a1428');
  for (let k = 0; k < 4; k++) {
    ctx.strokeStyle = k % 2 ? '#1a1a1e' : '#2a2a30';
    ctx.lineWidth = hs * 0.045;
    ctx.beginPath();
    ctx.ellipse(hx, hy - k * 2, hs * (0.36 - k * 0.03), hs * (0.13 - k * 0.01), 0, 0, TAU);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#8a8a98', 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(hx, hy - 7, hs * 0.27, hs * 0.1, 0, Math.PI * 1.1, Math.PI * 1.7);
  ctx.stroke();
  wheelGun(ctx, hx - hs * 0.05, hy - hs * 0.1, hs * 0.5, -0.25);
  void r;
}

/** A wheel gun: a pistol body, its socket, a handle, its air line; `s` its length. */
function wheelGun(ctx: Ctx, x: number, y: number, s: number, rot: number, flip = false): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (flip) ctx.scale(-1, 1);
  const g = ctx.createLinearGradient(0, -s * 0.12, 0, s * 0.12);
  g.addColorStop(0, '#e8e8f0');
  g.addColorStop(0.4, '#8a8a98');
  g.addColorStop(1, '#2a2a34');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-s * 0.35, -s * 0.11, s * 0.62, s * 0.22, s * 0.06);
  ctx.fill();
  ctx.fillStyle = '#1a1a1e';
  ctx.fillRect(s * 0.25, -s * 0.08, s * 0.16, s * 0.16);
  ctx.fillStyle = '#d8302a';
  ctx.beginPath();
  ctx.roundRect(-s * 0.3, s * 0.08, s * 0.14, s * 0.28, s * 0.04);
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.85);
  ctx.lineWidth = 1;
  ctx.strokeRect(-s * 0.35, -s * 0.11, s * 0.62, s * 0.22);
  ctx.restore();
}

// ——— the racer ———

/** The racer's peel: the game's classic wooden peel, its livery painted on (a red stripe down it with white edges, a
 *  number roundel on the blade). */
const PEEL: PeelLook = {
  shape: 'round',
  head: ['#f0c48a', '#d9a066', '#8a5a2a'],
  handle: ['#c08a50', '#6a4220'],
  pattern: 'grain',
  patternColor: '#7a4a22',
  trail: '#f6cf94',
  seed: 'fulltankpeel',
};

/** The peel's skin with its livery: a stripe down its length, a roundel with a 1. */
function liveried(): HTMLCanvasElement {
  const src = drawPeelSkin(PEEL);
  const [c, x] = makeCanvas(src.width, src.height);
  x.drawImage(src, 0, 0);
  x.save();
  x.globalCompositeOperation = 'source-atop';
  const { x: hx, y: hy, r: hr } = PEEL_HEAD;
  for (const [wd, col] of [[34, '#ffffff'], [26, '#d8302a']] as [number, string][]) {
    x.fillStyle = col;
    x.fillRect(hx - wd / 2, 0, wd, src.height);
  }
  x.fillStyle = '#ffffff';
  x.beginPath();
  x.arc(hx, hy - hr * 0.45, 22, 0, TAU);
  x.fill();
  x.strokeStyle = '#1a1a1a';
  x.lineWidth = 3;
  x.stroke();
  x.font = 'bold 34px Fredoka, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#1a1a1a';
  x.save();
  x.translate(hx, hy - hr * 0.45);
  x.scale(1, -1);
  x.fillText('1', 0, 2);
  x.restore();
  x.restore();
  return c;
}

/** The racer's body at depth Z (its blade's centre), in the scene's units: the peel laid flat on its floor (warped row
 *  by row into perspective, its edge's thickness under it), the front wing, the wishbones out to the wheels' hubs, the
 *  driver's foot-plate on the handle, the rear wing on its struts, the exhausts. Not its wheels or its driver. */
function carBody(ctx: Ctx, skin: HTMLCanvasElement, Z: number): void {
  const m = CAR.blade / PEEL_HEAD.r;
  const Y = CAR.top;
  // the rear wing: two struts from the handle's end, the wing's plane in red, endplates, its top lit
  const wz = Z + CAR.wingZ;
  const ws = S(wz);
  const [wx, wy] = P(0, 1.55, wz);
  ctx.fillStyle = '#2a2a30';
  for (const sx of [-0.25, 0.25]) {
    const [ax] = P(sx, 0.6, wz);
    ctx.fillRect(ax - ws * 0.03, wy, ws * 0.06, P(sx, 0.6, wz)[1] - wy);
  }
  const ww = ws * 1.0;
  ctx.fillStyle = '#b8201e';
  ctx.fillRect(wx - ww, wy - ws * 0.05, ww * 2, ws * 0.2);
  ctx.fillStyle = '#f0f0f0';
  ctx.fillRect(wx - ww, wy - ws * 0.08, ww * 2, ws * 0.05);
  ctx.font = `bold ${Math.round(ws * 0.13)}px Fredoka, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('FEETZA', wx, wy + ws * 0.06);
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#1a1a20';
    ctx.fillRect(wx + sx * ww - (sx > 0 ? 0 : ws * 0.06), wy - ws * 0.2, ws * 0.06, ws * 0.42);
  }
  ctx.strokeStyle = rgba(INK, 0.85);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(wx - ww, wy - ws * 0.08, ww * 2, ws * 0.25);
  // the exhausts under it
  for (const sx of [-0.12, 0.12]) {
    const [ex, ey] = P(sx, 0.62, wz - 0.2);
    ctx.fillStyle = '#5a5a62';
    ctx.beginPath();
    ctx.ellipse(ex, ey, ws * 0.06, ws * 0.05, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#0a0a0c';
    ctx.beginPath();
    ctx.ellipse(ex, ey, ws * 0.035, ws * 0.03, 0, 0, TAU);
    ctx.fill();
  }
  // the rear axle and its arms out to the rear wheels' hubs
  ctx.strokeStyle = '#1e1e24';
  ctx.lineWidth = Math.max(1, S(Z + CAR.rw.z) * 0.06);
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(...P(sx * 0.15, CAR.top + 0.02, Z + CAR.rw.z - 0.15));
    ctx.lineTo(...P(sx * (CAR.rw.x - CAR.rw.w / 2), CAR.rw.r, Z + CAR.rw.z));
    ctx.moveTo(...P(sx * 0.15, CAR.top - 0.12, Z + CAR.rw.z + 0.15));
    ctx.lineTo(...P(sx * (CAR.rw.x - CAR.rw.w / 2), CAR.rw.r - 0.08, Z + CAR.rw.z));
    ctx.stroke();
  }
  // the blade and handle: the skin warped into perspective, a row a scene unit, its edge's thickness first
  const yFront = P(0, Y, Z - CAR.blade)[1];
  const yBack = P(0, Y, Z + (PEEL_HEAD.r + 250) * m)[1];
  const rowAt = (y: number) => {
    const Zw = ((EYE - Y) * F) / (y - HZ);
    const sy = PEEL_HEAD.y + (Zw - Z) / m;
    const sc = (F * m) / Zw;
    return { sy, sc };
  };
  // the floor under the blade: a dark undertray, its front edge showing below the board's
  const disc = (Yd: number, rr: number) => {
    const p = new Path2D();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * TAU;
      const [x, y] = P(Math.cos(a) * rr, Yd, Z + Math.sin(a) * rr);
      if (i) p.lineTo(x, y);
      else p.moveTo(x, y);
    }
    p.closePath();
    return p;
  };
  ctx.fillStyle = '#121216';
  ctx.fill(disc(0.2, CAR.blade * 0.92));
  ctx.fillStyle = rgba('#5a5a66', 0.6);
  ctx.fillRect(VX - S(Z - CAR.blade) * 0.9, P(0, 0.2, Z - CAR.blade * 0.92)[1] - 1, S(Z - CAR.blade) * 1.8, 1.2);
  // (its thickness: the skin darkened, laid a few units lower, the board's edge in shade)
  const [dk, dx] = makeCanvas(skin.width, skin.height);
  dx.drawImage(skin, 0, 0);
  dx.globalCompositeOperation = 'source-atop';
  dx.fillStyle = '#4a2a12';
  dx.fillRect(0, 0, skin.width, skin.height);
  const th = S(Z - CAR.blade) * 0.1;
  // (the handle drawn half as wide again as the skin has it, so it reads as the racer's spine)
  const wide = (sy: number) => (sy > PEEL_HEAD.y + PEEL_HEAD.r - 4 ? 1.5 : 1);
  for (let y = Math.floor(yBack); y <= yFront + 1; y++) {
    const { sy, sc } = rowAt(y);
    if (sy < 0 || sy >= skin.height) continue;
    const k = sc * wide(sy);
    ctx.drawImage(dk, 0, sy, skin.width, 1, VX - PEEL_HEAD.x * k, y + th * ((y - yBack) / (yFront - yBack)), skin.width * k, 1.6);
  }
  // (the edge's lit lip on the sun's side)
  for (let y = Math.floor(yBack); y <= yFront + 1; y++) {
    const { sy, sc } = rowAt(y);
    if (sy < 0 || sy >= skin.height) continue;
    const k = sc * wide(sy);
    ctx.drawImage(skin, 0, sy, skin.width, 1, VX - PEEL_HEAD.x * k, y, skin.width * k, 1.6);
  }
  // the sun on its top: brighter to the right, a soft sheen along the varnish
  const sheen = ctx.createLinearGradient(VX - S(Z) * 1.1, 0, VX + S(Z) * 1.1, 0);
  sheen.addColorStop(0, rgba('#1a1030', 0.2));
  sheen.addColorStop(0.5, rgba('#fff4d8', 0.05));
  sheen.addColorStop(1, rgba('#fff4d8', 0.3));
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = sheen;
  ctx.fillRect(VX - S(Z) * 1.3, yBack - 4, S(Z) * 2.6, yFront - yBack + 20);
  ctx.restore();
  // the varnish: the board domed a little (darker to its rim), the sky's broad gloss across it, the sun's hot glint
  ctx.save();
  ctx.clip(disc(Y, CAR.blade));
  const [bcx, bcy] = P(0, Y, Z);
  const dome = ctx.createRadialGradient(bcx + S(Z) * 0.2, bcy - 4, 4, bcx, bcy, S(Z) * 1.15);
  dome.addColorStop(0, rgba('#fff0d0', 0.18));
  dome.addColorStop(0.6, rgba('#000000', 0));
  dome.addColorStop(1, rgba('#2a1408', 0.22));
  ctx.fillStyle = dome;
  ctx.fillRect(bcx - S(Z) * 1.3, bcy - S(Z), S(Z) * 2.6, S(Z) * 2);
  ctx.fillStyle = rgba('#ffffff', 0.22);
  ctx.beginPath();
  ctx.ellipse(bcx + S(Z) * 0.45, bcy - S(Z) * 0.02, S(Z) * 0.42, S(Z) * 0.07, -0.08, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.7);
  ctx.beginPath();
  ctx.ellipse(bcx + S(Z) * 0.62, bcy - S(Z) * 0.04, S(Z) * 0.14, S(Z) * 0.025, -0.08, 0, TAU);
  ctx.fill();
  ctx.restore();
  // its rim's lit lip along the front
  ctx.strokeStyle = rgba('#ffe0b0', 0.55);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI * (1 + i / 24);
    const [x, y] = P(Math.cos(a) * CAR.blade, Y, Z + Math.sin(a) * CAR.blade);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  // the front wing: a low red aerofoil across the nose with endplates
  const fz = Z - CAR.blade - 0.08;
  const fs = S(fz);
  const [fx, fy] = P(0, 0.16, fz);
  const fwg = ctx.createLinearGradient(0, fy - fs * 0.08, 0, fy + fs * 0.08);
  fwg.addColorStop(0, '#ff6a5a');
  fwg.addColorStop(0.4, '#d8302a');
  fwg.addColorStop(1, '#6a1010');
  ctx.fillStyle = fwg;
  ctx.beginPath();
  ctx.moveTo(fx - fs * 1.18, fy - fs * 0.02);
  ctx.quadraticCurveTo(fx, fy - fs * 0.12, fx + fs * 1.18, fy - fs * 0.02);
  ctx.lineTo(fx + fs * 1.18, fy + fs * 0.07);
  ctx.quadraticCurveTo(fx, fy - fs * 0.02, fx - fs * 1.18, fy + fs * 0.07);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.9);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#1a1a20';
    ctx.beginPath();
    ctx.roundRect(fx + sx * fs * 1.18 - fs * 0.025, fy - fs * 0.16, fs * 0.05, fs * 0.26, 2);
    ctx.fill();
  }
  // its pylons up to the blade's underside
  ctx.fillStyle = '#1e1e24';
  for (const sx of [-0.3, 0.3]) {
    const [ax, ay] = P(sx, 0.18, fz);
    const [, by] = P(sx, CAR.top - 0.05, Z - CAR.blade + 0.1);
    ctx.fillRect(ax - 1.5, by, 3, ay - by);
  }
  // the front wishbones out to the front wheels' hubs
  ctx.strokeStyle = '#1e1e24';
  ctx.lineWidth = Math.max(1, S(Z) * 0.05);
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(...P(sx * 0.95, CAR.top - 0.05, Z - 0.75));
    ctx.lineTo(...P(sx * (CAR.fw.x - CAR.fw.w / 2), CAR.fw.r + 0.05, Z + CAR.fw.z));
    ctx.moveTo(...P(sx * 0.95, CAR.top - 0.05, Z - 0.35));
    ctx.lineTo(...P(sx * (CAR.fw.x - CAR.fw.w / 2), CAR.fw.r - 0.06, Z + CAR.fw.z));
    ctx.stroke();
  }
  // the driver's foot-plate on the handle: a grippy black pad with a red edge, where the driver stands
  const pz = Z + CAR.ride;
  const ps = S(pz);
  const [px, py] = P(0, Y + 0.06, pz);
  ctx.fillStyle = '#16161a';
  ctx.beginPath();
  ctx.ellipse(px, py, ps * 0.36, ps * 0.09, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#d8302a';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.25);
  ctx.beginPath();
  ctx.ellipse(px + ps * 0.1, py - ps * 0.02, ps * 0.14, ps * 0.025, 0, 0, TAU);
  ctx.fill();
}

/** A slick seen from the front: its tread a rounded black block (the sun's sheen down its right shoulder), its inner
 *  sidewall's sliver towards the car's middle (yellow lettering, the alloy rim and its centre nut), a fresh one's red
 *  band and gloss, a used one's grey scuffs and rubber pick-up. `r` and `wd` in units; `inner` the side its sidewall
 *  shows (1: the right). */
function wheelImg(r: number, wd: number, inner: number, fresh: boolean): HTMLCanvasElement {
  const pad = r * 0.4;
  const [c, x] = makeCanvas(Math.ceil(wd + pad * 2 + 4), Math.ceil(r * 2 + 6));
  const cx = c.width / 2;
  const cy = c.height / 2;
  // the sidewall: an ellipse on the inner side, the rim in it
  const sx = cx + (inner * wd) / 2;
  const sw = r * 0.3;
  x.fillStyle = '#1e1e24';
  x.beginPath();
  x.ellipse(sx, cy, sw, r * 0.97, 0, 0, TAU);
  x.fill();
  const rg = x.createLinearGradient(sx - sw, 0, sx + sw, 0);
  rg.addColorStop(0, '#8a8a98');
  rg.addColorStop(0.5, '#f0f0f4');
  rg.addColorStop(1, '#6a6a78');
  x.fillStyle = rg;
  x.beginPath();
  x.ellipse(sx + inner * sw * 0.1, cy, sw * 0.6, r * 0.6, 0, 0, TAU);
  x.fill();
  x.strokeStyle = rgba('#3a3a44', 0.8);
  x.lineWidth = 0.8;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    x.beginPath();
    x.moveTo(sx + inner * sw * 0.1, cy);
    x.lineTo(sx + inner * sw * 0.1 + Math.cos(a) * sw * 0.55, cy + Math.sin(a) * r * 0.55);
    x.stroke();
  }
  x.fillStyle = fresh ? '#d8302a' : '#f4c430';
  x.beginPath();
  x.ellipse(sx + inner * sw * 0.1, cy, sw * 0.16, r * 0.14, 0, 0, TAU);
  x.fill();
  // (the sidewall's lettering in yellow, and a fresh one's red band)
  x.strokeStyle = rgba(fresh ? '#ff4a3a' : '#f4c430', 0.9);
  x.lineWidth = 1.2;
  x.beginPath();
  x.ellipse(sx, cy, sw * 0.82, r * 0.82, 0, inner > 0 ? -1.2 : Math.PI - 1.2, inner > 0 ? 1.2 : Math.PI + 1.2);
  x.stroke();
  // the tread
  const g = x.createLinearGradient(cx - wd / 2, 0, cx + wd / 2, 0);
  g.addColorStop(0, '#101014');
  g.addColorStop(0.4, '#1e1e24');
  g.addColorStop(0.75, '#3a3a42');
  g.addColorStop(1, '#5a5a64');
  x.fillStyle = g;
  x.beginPath();
  x.roundRect(cx - wd / 2, cy - r, wd, r * 2, [wd * 0.35]);
  x.fill();
  const sh = x.createLinearGradient(0, cy - r, 0, cy + r);
  sh.addColorStop(0, rgba('#ffffff', 0));
  sh.addColorStop(0.18, rgba('#ffffff', fresh ? 0.42 : 0.2));
  sh.addColorStop(0.5, rgba('#ffffff', fresh ? 0.14 : 0.05));
  sh.addColorStop(1, rgba('#ffffff', 0));
  x.fillStyle = sh;
  x.fillRect(cx + wd * 0.08, cy - r, wd * 0.28, r * 2);
  if (!fresh) {
    // (a used one: grey graining across the tread, pick-up stuck to its shoulders)
    const rr = rng(7);
    for (let i = 0; i < 14; i++) {
      x.fillStyle = rgba(i % 3 ? '#6a6a70' : '#0a0a0c', 0.35);
      x.fillRect(cx - wd / 2 + rr() * wd, cy - r + rr() * r * 2, 2 + rr() * 3, 1);
    }
  }
  x.strokeStyle = rgba('#000000', 0.8);
  x.lineWidth = 1.2;
  x.beginPath();
  x.roundRect(cx - wd / 2, cy - r, wd, r * 2, [wd * 0.35]);
  x.stroke();
  return c;
}

// ——— the crew ———

/** The crew and their marks (metres): a gun on each wheel (`gun`: its wheel), the front right's fresh wheel carried in
 *  (`carry`), the fuel man; far to near. */
interface Member {
  id: string;
  X: number;
  Z: number;
  w: number;
  gun?: number;
  carry?: number;
  fuel?: boolean;
  /** Where its air line runs off to (scene units). */
  line?: [number, number];
}
const CREW: Member[] = [
  { id: 'bob', X: -2.3, Z: BOX_Z + 3.0, w: 0.95, gun: 2, line: [-10, 232] },
  { id: 'harold', X: 2.3, Z: BOX_Z + 3.0, w: 0.95, gun: 3, line: [W + 10, 214] },
  { id: 'flipflop', X: 3.05, Z: BOX_Z + 1.5, w: 0.8, carry: 1 },
  { id: 'clara', X: -2.35, Z: BOX_Z + 1.05, w: 0.8, fuel: true },
  { id: 'tony', X: -2.4, Z: BOX_Z - 0.85, w: 0.78, gun: 0, line: [-10, 330] },
  { id: 'patty', X: 2.4, Z: BOX_Z - 0.85, w: 0.78, gun: 1, line: [W + 10, 330] },
];
const CARRIER = CREW.findIndex((m) => m.carry !== undefined);
const DRIVER = { id: 'baby', w: 0.7 };

/** The crew in the afternoon sun: high on the right behind us, the hot lane's warm bounce from below, the sky's blue in
 *  their shade. */
const CREW_LIGHT: FootLight = {
  key: { from: [0.7, -0.6], lit: '#fff6e8', shade: '#9a98b4' },
  wash: '#fffaf2',
  bounce: { col: '#e8d8c0', a: 0.3 },
  rims: [{ from: [-0.8, -0.4], col: '#d8e8ff', a: 0.45, w: 2 }],
  fade: [375, 290],
};

/** The four wheels: front left, front right, rear left, rear right (their side and whether they're the front pair). */
const WHEELS: { side: number; front: boolean }[] = [
  { side: -1, front: true },
  { side: 1, front: true },
  { side: -1, front: false },
  { side: 1, front: false },
];

interface Parts {
  /** The racer's body at BOX_Z (its box BODY). */
  body: HTMLCanvasElement;
  /** Its wheels, used and fresh, for each side (the sidewall on the inner side), front and rear. */
  wheels: Record<'front' | 'rear', Record<'used' | 'fresh', [HTMLCanvasElement, HTMLCanvasElement]>>;
  /** The crew, ready (crouched, toes gripping) and at work (squat, toes spread), and the driver. */
  ready: LitFoot[];
  work: LitFoot[];
  driver: LitFoot;
  smoke: HTMLCanvasElement[];
  /** The far end of the lane, for the heat shimmer. */
  heat: HTMLCanvasElement;
}
const partsC = C.slot<Parts>();
/** The body's canvas: its box in scene units at BOX_Z. */
const BODY = { x: 150, y: 120, w: 280, h: 200 };

function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const skin = liveried();
  yield;
  const [body, bx] = makeCanvas(BODY.w, BODY.h);
  bx.translate(-BODY.x, -BODY.y);
  carBody(bx, skin, BOX_Z);
  yield;
  const set = (d: typeof CAR.fw, fresh: boolean): [HTMLCanvasElement, HTMLCanvasElement] => {
    const s = S(BOX_Z + d.z);
    return [wheelImg(d.r * s, d.w * s, 1, fresh), wheelImg(d.r * s, d.w * s, -1, fresh)];
  };
  const wheels = { front: { used: set(CAR.fw, false), fresh: set(CAR.fw, true) }, rear: { used: set(CAR.rw, false), fresh: set(CAR.rw, true) } };
  yield;
  const ready: LitFoot[] = [];
  const work: LitFoot[] = [];
  for (const m of CREW) {
    const pw = m.w * S(m.Z);
    ready.push(yield* litFootSteps(m.id, STANCES.sneak.pose, pw, { leg: 150, light: CREW_LIGHT, flip: m.X > 0 }));
    work.push(yield* litFootSteps(m.id, pose({ curl: -0.4, wiggle: [0.3, -0.2, 0.2, -0.2, 0.3] }), pw, { leg: 150, light: CREW_LIGHT, flip: m.X > 0 }));
  }
  const driver = yield* litFootSteps(DRIVER.id, pose({ curl: 0.25, wiggle: [0.2, 0.1, -0.1, 0.1, -0.1] }), DRIVER.w * S(BOX_Z + CAR.ride), { leg: 150, light: CREW_LIGHT });
  yield;
  const smoke = billows('#e8e6e4', true);
  yield;
  const heat = heatStrip();
  return (partsC.v = { body, wheels, ready, work, driver, smoke, heat });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the beats ———

/** The racer's own clock τ: it shows at the far end at τ 0, brakes into the box by T.stop, sits two seconds, launches
 *  at T.go and is out of the card by T.out; the next one shows at the far end a moment later, through the smoke (the
 *  loop's 0 falls there). */
const T = { appear: 0.5, stop: 1.8, go: 3.8, out: 4.55 };
const tau = (t: number) => (((t + LOOP - T.appear) % LOOP) + LOOP) % LOOP;

interface Car {
  X: number;
  Z: number;
  /** Nose down (+) under braking, up (−) at the launch. */
  pitch: number;
  on: boolean;
  /** How long it has sat in the box. */
  stopped: number;
  /** Raised on the jacks (scene units). */
  lift: number;
}
/** The racer at τ k. */
function carAt(k: number): Car {
  if (k < T.stop) {
    // braking in: fast far off, easing to a stop on its marks
    const u = k / T.stop;
    const Z = BOX_Z + (90 - BOX_Z) * (1 - u) ** 2.6;
    const dive = sstep(T.stop - 0.9, T.stop - 0.35, k) * (1 - sstep(T.stop - 0.3, T.stop, k));
    return { X: 0, Z, pitch: dive, on: true, stopped: 0, lift: 0 };
  }
  if (k < T.go) {
    const d = k - T.stop;
    const rock = Math.sin(d * 16) * Math.exp(-d * 6) * 0.7;
    const lift = sstep(0.12, 0.25, d) * (1 - sstep(T.go - T.stop - 0.12, T.go - T.stop, d)) * 4;
    return { X: 0, Z: BOX_Z, pitch: rock, on: true, stopped: d, lift };
  }
  if (k < T.out) {
    // the launch: out at us, swinging right into the fast lane
    const u = (k - T.go) / (T.out - T.go);
    const Z = BOX_Z - (BOX_Z - 1.0) * u ** 1.7;
    const X = sstep(0.05, 0.8, u) * 1.9;
    return { X, Z, pitch: -sstep(0, 0.12, u) * (1 - u), on: true, stopped: T.go - T.stop, lift: 0 };
  }
  return { X: 0, Z: 999, pitch: 0, on: false, stopped: 0, lift: 0 };
}

/** How far through its change wheel i is (0 before, 1 done): the gun off the nut, the used wheel pulled, the fresh one
 *  on, the gun back on. */
const jobAt = (i: number, k: number) => sat((k - T.stop - 0.12 - i * 0.07) / (1.5 - i * 0.04));
/** Is the gun running on wheel i (its two bursts)? */
const gunOn = (j: number) => (j > 0.02 && j < 0.2) || (j > 0.72 && j < 0.92);

/** Wheel i of racer c: where its hub is and its alpha, the used one (pulled out and handed off) and the fresh one
 *  (brought in and pushed home). */
function wheelsAt(i: number, c: Car, k: number): { X: number; Z: number; out: number; a: number; fresh: boolean }[] {
  const { side, front } = WHEELS[i];
  const d = front ? CAR.fw : CAR.rw;
  const base = { X: c.X + side * d.x, Z: c.Z + d.z };
  if (c.stopped <= 0) return [{ ...base, out: 0, a: 1, fresh: k > T.go }];
  const j = jobAt(i, k);
  const res: { X: number; Z: number; out: number; a: number; fresh: boolean }[] = [];
  if (j < 0.5) {
    const out = sstep(0.2, 0.45, j) * 0.8;
    res.push({ ...base, X: base.X + side * out, out, a: 1 - sstep(0.38, 0.5, j), fresh: false });
  }
  if (j > 0.36) {
    const u = sstep(0.4, 0.68, j);
    if (CREW[CARRIER].carry === i) {
      // (carried in from the carrier's toes)
      const m = memberAt(CARRIER, k);
      res.push({ X: lerp(m.X - side * 0.45, base.X, u), Z: lerp(m.Z - 0.1, base.Z, u), out: 1 - u, a: 1, fresh: true });
    } else {
      const out = (1 - u) * 0.8;
      res.push({ ...base, X: base.X + side * out, out, a: sstep(0.36, 0.48, j), fresh: true });
    }
  }
  return res;
}

function drawWheel(ctx: Ctx, P2: Parts, i: number, w2: { X: number; Z: number; a: number; fresh: boolean }, lift: number): void {
  const { side, front } = WHEELS[i];
  const d = front ? CAR.fw : CAR.rw;
  const img = P2.wheels[front ? 'front' : 'rear'][w2.fresh ? 'fresh' : 'used'][side < 0 ? 0 : 1];
  const s = S(w2.Z) / S(BOX_Z + d.z);
  const [wx, wy] = P(w2.X, d.r, w2.Z);
  const gy = P(w2.X, 0, w2.Z)[1];
  ctx.globalAlpha = w2.a;
  groundShadow(ctx, wx - 5 * s, gy, img.width * 0.4 * s, 3.5 * s, 0.6, '#1a1428');
  ctx.drawImage(img, wx - (img.width * s) / 2, wy - (img.height * s) / 2 - lift * s, img.width * s, img.height * s);
  ctx.globalAlpha = 1;
}

/** The racer at t, far parts (its shadow, rear wheels, body, driver, cockpit rim, front wheels): ghosts of it behind as
 *  it launches at us. */
function drawCar(ctx: Ctx, P2: Parts, t: number): void {
  const k = tau(t);
  const c = carAt(k);
  if (!c.on) return;
  const ghosts = k > T.go ? [0.06, 0] : [0];
  for (const back of ghosts) {
    const cc = back ? carAt(k - back) : c;
    ctx.globalAlpha = back ? 0.18 : 1;
    drawCarAt(ctx, P2, cc, k - back, back > 0);
  }
  ctx.globalAlpha = 1;
}

function drawCarAt(ctx: Ctx, P2: Parts, c: Car, k: number, ghost: boolean): void {
  const sc = BOX_Z / c.Z;
  const [ax0, ay0] = P(0, 0, BOX_Z);
  const [ax, ay] = P(c.X, 0, c.Z);
  // heat shimmer on it far off
  const wob = c.Z > 20 ? Math.sin(k * w(9)) * 0.8 : 0;
  const lift = c.lift;
  const a0 = ctx.globalAlpha;
  if (!ghost) {
    // its shadow on the lane (thrown left and away)
    ctx.fillStyle = rgba('#1a1428', 0.6);
    ctx.beginPath();
    const sh = [P(c.X - 1.5, 0, c.Z - 0.9), P(c.X + 0.9, 0, c.Z - 1.0), P(c.X + 0.2, 0, c.Z + 3.5), P(c.X - 1.0, 0, c.Z + 3.7)];
    sh.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  }
  const draws = WHEELS.map((_, i) => wheelsAt(i, c, k));
  for (const i of [2, 3]) for (const w2 of draws[i]) {
    ctx.globalAlpha = a0;
    drawWheel(ctx, P2, i, { ...w2, a: w2.a * a0 }, lift);
  }
  ctx.globalAlpha = a0;
  ctx.save();
  ctx.translate(ax + wob, ay - lift * sc);
  ctx.scale(sc, sc);
  ctx.rotate(c.pitch * 0.025);
  ctx.translate(-ax0, -ay0);
  ctx.drawImage(P2.body, BODY.x, BODY.y);
  ctx.restore();
  // the driver standing on the handle's foot-plate like a board rider (rocked back at the launch, leaning into the
  // braking), its shadow on the plate
  const [dx, dy] = P(c.X, CAR.top + 0.06, c.Z + CAR.ride);
  const dS = S(c.Z + CAR.ride);
  groundShadow(ctx, dx + wob - dS * 0.06, dy - lift * sc, DRIVER.w * dS * 0.4, dS * 0.05, 0.6, '#1a1008');
  drawLitFoot(ctx, P2.driver, { tilt: c.pitch * 0.12, lift: 0, sx: 1, sy: 1 }, dx + wob, dy - lift * sc, DRIVER.w * dS, DRIVER.w * S(BOX_Z + CAR.ride));
  for (const i of [0, 1]) for (const w2 of draws[i]) {
    drawWheel(ctx, P2, i, { ...w2, a: w2.a * a0 }, lift);
  }
  ctx.globalAlpha = a0;
}

/** Wheel i's crew member at t: where (metres), jumping, at work. */
function memberAt(i: number, k: number): { X: number; Z: number; jump: number; working: boolean; pounce: number } {
  const m = CREW[i];
  const side = Math.sign(m.X);
  const pounce = sstep(T.stop - 0.08, T.stop + 0.12, k) * (1 - sstep(T.go + 0.05, T.go + 0.45, k));
  const jump = k > T.go - 0.05 && k < T.go + 0.5 ? Math.sin(((k - T.go + 0.05) / 0.55) * Math.PI) : 0;
  const working = k > T.stop + 0.1 && k < T.go - 0.05;
  return { X: m.X - side * 0.4 * pounce + side * jump * 0.35, Z: m.Z, jump, working, pounce };
}

/** The crew at t, far to near, each crouched on its mark till the racer stops, pouncing on its corner with its gun (or
 *  the fuel man with his nozzle), shaking with the gun, jumping clear at the go and settling back on its mark. */
function crew(ctx: Ctx, P2: Parts, t: number, which: 'rear' | 'front'): void {
  const k = tau(t);
  const c = carAt(k);
  for (let i = 0; i < CREW.length; i++) {
    const m = CREW[i];
    if ((m.Z > BOX_Z + 0.5) !== (which === 'rear')) continue;
    const side = Math.sign(m.X);
    const s = memberAt(i, k);
    const [x, y] = P(s.X, 0, s.Z);
    const fw = m.w * S(m.Z);
    const j = m.gun !== undefined ? jobAt(m.gun, k) : 0;
    const firing = s.working && m.gun !== undefined && gunOn(j);
    const shake = firing ? Math.sin(k * w(70) + i) * 1.4 : 0;
    groundShadow(ctx, x - fw * 0.18, y, fw * 0.45 * (1 - s.jump * 0.3), fw * 0.08, 0.55, '#1a1428');
    const img = s.working ? P2.work[i] : P2.ready[i];
    const lean = (s.working ? 0.08 : 0.14) * -side;
    drawLitFoot(ctx, img, { tilt: lean + s.jump * side * 0.25, lift: s.jump * 70, sx: 1, sy: 1 }, x + shake, y, fw);
    const toe: [number, number] = [x + shake - side * fw * 0.32, y - fw * 0.16 - s.jump * 70 * (fw / 220)];
    if (m.gun !== undefined) {
      // the wheel gun in its toes, aimed at its wheel's nut while it's at work, its air line trailing off
      const { side: ws, front } = WHEELS[m.gun];
      const d = front ? CAR.fw : CAR.rw;
      const hub = P(c.X + ws * (d.x + d.w / 2 + 0.05), d.r, c.Z + d.z);
      const aim = s.working && c.stopped > 0 ? Math.atan2(hub[1] - toe[1], hub[0] - toe[0]) : side > 0 ? Math.PI + 0.5 : -0.5;
      const len = fw * 0.72;
      const gx = toe[0] + Math.cos(aim) * len * 0.3;
      const gy = toe[1] + Math.sin(aim) * len * 0.3;
      if (m.line) airLine(ctx, gx - Math.cos(aim) * len * 0.3, gy - Math.sin(aim) * len * 0.3, m.line, y, fw);
      wheelGun(ctx, gx, gy, len, aim);
      if (firing) rattle(ctx, hub[0], hub[1], fw, k, i);
    }
    if (m.carry !== undefined) {
      // the fresh wheel held at its toes, ready (picked up as the next one comes in), till it's carried on
      const j2 = jobAt(m.carry, k);
      const holding = c.stopped > 0 ? j2 <= 0.36 : k < T.go ? sstep(0.1, 0.5, k) : 0;
      if (holding) {
        const { side: ws } = WHEELS[m.carry];
        const img = P2.wheels.front.fresh[ws < 0 ? 0 : 1];
        const sc2 = S(s.Z) / S(BOX_Z + CAR.fw.z);
        ctx.globalAlpha = typeof holding === 'number' ? holding : 1;
        ctx.drawImage(img, toe[0] - (img.width * sc2) / 2 - side * fw * 0.1, toe[1] - img.height * sc2 * 0.62, img.width * sc2, img.height * sc2);
        ctx.globalAlpha = 1;
      }
    }
  }
}

/** A wheel gun's air line: from the gun's back down to the lane at the foot's side and off along the ground. */
function airLine(ctx: Ctx, x: number, y: number, to: [number, number], gy: number, s: number): void {
  const mx = x + (to[0] - x) * 0.15;
  ctx.lineCap = 'round';
  for (const [lw, col] of [[Math.max(2, s * 0.07), '#18181e'], [Math.max(0.8, s * 0.02), '#5a5a68']] as [number, string][]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(mx, gy + 2, lerp(mx, to[0], 0.5), lerp(gy, to[1], 0.3) + 4, to[0], to[1]);
    ctx.stroke();
  }
}

/** A gun's rattle on a wheel nut: sparks spraying off it, motion lines round it. */
function rattle(ctx: Ctx, x: number, y: number, s: number, k: number, i: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let n = 0; n < 6; n++) {
    const ph = (k * 9 + hash(n + i * 7)) % 1;
    const a = hash(n * 3.3 + i) * TAU;
    const d = ph * s * 0.45;
    ctx.fillStyle = rgba('#ffd890', (1 - ph) * 0.9);
    ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d + ph * ph * s * 0.2, 2, 2);
  }
  glowFast(ctx, x, y, s * 0.25, '#ffe8a0', 0.35);
  ctx.restore();
  ctx.strokeStyle = rgba('#ffffff', 0.7);
  ctx.lineWidth = 1.2;
  for (let n = 0; n < 3; n++) {
    const a = k * 40 + n * 2.1;
    ctx.beginPath();
    ctx.arc(x, y, s * (0.2 + n * 0.06), a, a + 0.8);
    ctx.stroke();
  }
}

/** The fuel hose from the rig's reel: slack on the apron to the fuel man's nozzle, and while he fuels, the nozzle
 *  plugged into the racer's side. */
function hose(ctx: Ctx, t: number): void {
  const k = tau(t);
  const c = carAt(k);
  const i = CREW.findIndex((m) => m.fuel);
  const m = CREW[i];
  const s = memberAt(i, k);
  const fw = m.w * S(m.Z);
  const [x, y] = P(s.X, 0, s.Z);
  const toe: [number, number] = [x + fw * 0.3, y - fw * 0.18 - s.jump * 70 * (fw / 220)];
  // (the nozzle swung over to the port as the stop starts, and back as it ends)
  const plug = c.stopped > 0 ? sstep(0.1, 0.35, c.stopped) * (1 - sstep(T.go - 0.3, T.go - 0.1, k)) : 0;
  const plugged = plug > 0.99;
  const port = P(c.X - 0.85, 0.55, BOX_Z + 0.95);
  const tip: [number, number] = [lerp(toe[0] + 18, port[0], plug), lerp(toe[1] - 10, port[1], plug)];
  const reel = P(RIG.X + 0.42, 0.9, RIG.Z);
  // the hose: a thick black line sagging to the ground between the reel and the nozzle
  const mid: [number, number] = [(reel[0] + toe[0]) / 2, Math.max(reel[1], toe[1]) + 18];
  for (const [lw, col] of [[9, '#0e0e12'], [3, '#4a4a56'], [1, '#8a8a9a']] as [number, string][]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(reel[0], reel[1]);
    ctx.quadraticCurveTo(mid[0], mid[1], toe[0], toe[1]);
    ctx.stroke();
  }
  // the nozzle: a fat brass-collared barrel from his toes to the port
  ctx.strokeStyle = '#1a1a20';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(toe[0], toe[1]);
  ctx.lineTo(tip[0], tip[1]);
  ctx.stroke();
  ctx.strokeStyle = '#d8a040';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lerp(toe[0], tip[0], 0.7), lerp(toe[1], tip[1], 0.7));
  ctx.lineTo(tip[0], tip[1]);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.5);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(toe[0], toe[1] - 2);
  ctx.lineTo(tip[0], tip[1] - 2);
  ctx.stroke();
  if (plugged) {
    // the fuel's rush: a pulse running down the hose
    const ph = (k * 3) % 1;
    const px = (1 - ph) ** 2 * reel[0] + 2 * (1 - ph) * ph * mid[0] + ph * ph * toe[0];
    const py = (1 - ph) ** 2 * reel[1] + 2 * (1 - ph) * ph * mid[1] + ph * ph * toe[1];
    ctx.fillStyle = '#2a2a34';
    ctx.beginPath();
    ctx.arc(px, py, 4.2, 0, TAU);
    ctx.fill();
  }
}

/** The smoke's puffs: where and when each is thrown (worked out once). */
const PUFFS: { k0: number; X: number; Z: number; size: number; life: number }[] = (() => {
  const out: { k0: number; X: number; Z: number; size: number; life: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const k0 = T.stop - 0.45 + i * 0.07;
    const c = carAt(k0);
    for (const sd of [-1, 1]) out.push({ k0, X: c.X + sd * CAR.fw.x, Z: c.Z + CAR.fw.z, size: 0.45, life: 1.4 });
  }
  for (let i = 0; i < 9; i++) {
    const k0 = T.go + i * 0.06;
    const c = carAt(k0);
    for (const sd of [-1, 1]) out.push({ k0, X: c.X + sd * CAR.rw.x, Z: c.Z + CAR.rw.z, size: 0.85, life: 1.2 });
  }
  return out;
})();
/** Tyre smoke: puffs thrown off the front wheels as it locks up into the box and off the rear ones as it launches,
 *  each swelling, rising and drifting left on the breeze, thinning out. */
function smoke(ctx: Ctx, P2: Parts, t: number): void {
  const k = tau(t);
  PUFFS.forEach((p, n) => {
    const age = (((k - p.k0) % LOOP) + LOOP) % LOOP;
    if (age <= 0 || age > p.life) return;
    const u = age / p.life;
    const Z = p.Z - age * 0.2;
    const s = S(Z);
    const [x, y] = P(p.X - age * 0.55 + (hash(n) - 0.5) * 0.6, 0.25 + age * 0.45, Z);
    const r = s * p.size * (0.5 + u * 1.6);
    const img = P2.smoke[n % P2.smoke.length];
    ctx.globalAlpha = 0.75 * (1 - u) ** 1.3 * sstep(0, 0.08, age);
    ctx.drawImage(img, x - r, y - r * 0.8, r * 2, r * 1.6);
  });
  ctx.globalAlpha = 1;
}

/** The far end of the lane where the heat shimmers: painted again into a strip of its own (the sky, the stands, the
 *  garages and the lane as the base has them), its ends faded, so the live code can waver it a row at a time. */
const HEAT = { x: 196, y: HZ - 10, w: 188, h: 34 };
function heatStrip(): HTMLCanvasElement {
  const [c, x] = makeCanvas(HEAT.w, HEAT.h);
  x.translate(-HEAT.x, -HEAT.y);
  x.beginPath();
  x.rect(HEAT.x, HEAT.y, HEAT.w, HEAT.h);
  x.clip();
  const lr = (id: string) => rng(hashStr(`card:fulltank:${id}`));
  sky(x, lr('sky'));
  lane(x, { x: HEAT.x, y: HZ, w: HEAT.w, h: HEAT.y + HEAT.h - HZ });
  const sr = lr('stand');
  grandstand(x, sr);
  pitWall(x, sr);
  garages(x, lr('garages'));
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'destination-in';
  const g = x.createLinearGradient(0, 0, HEAT.w, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.2, 'rgba(0,0,0,1)');
  g.addColorStop(0.8, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, HEAT.w, HEAT.h);
  return c;
}

/** The heat shimmer off the far lane: the far strip wavering row by row (most just over the asphalt at the horizon),
 *  bright threads of the mirage over it. */
function shimmer(ctx: Ctx, P2: Parts, t: number): void {
  const img = P2.heat;
  for (let y = 0; y < HEAT.h; y += 2) {
    const yy = HEAT.y + y;
    const near = Math.exp(-(((yy - HZ - 4) / 10) ** 2));
    const dx = Math.sin(yy * 0.9 + t * w(7)) * 2.4 * near + Math.sin(yy * 0.37 - t * w(3)) * 0.9 * near;
    const dy = Math.sin(yy * 0.5 + t * w(5)) * 0.5 * near;
    ctx.drawImage(img, 0, y, HEAT.w, 2, HEAT.x + dx, yy + dy, HEAT.w, 2);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const y = HZ + 3 + i * 3 + Math.sin(t * w(2.5) + i * 1.7) * 1.2;
    ctx.strokeStyle = rgba('#fff8f0', 0.08 + 0.05 * Math.sin(t * w(4) + i));
    ctx.beginPath();
    for (let x = 236; x <= 344; x += 9) {
      const yy = y + Math.sin(x * 0.12 + t * w(6) + i) * 0.8;
      if (x === 236) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** The gauge's needle: at E while the lane's empty, swinging to F as the fuel goes in (a bounce at the top). */
function needle(ctx: Ctx, t: number): void {
  const k = tau(t);
  // (drained back to E as the next one comes in empty)
  const fill = k < T.stop ? 1 - sstep(0.3, T.stop - 0.2, k) : sstep(T.stop + 0.25, T.go - 0.25, k);
  const kb = k - (T.go - 0.25);
  const bounce = kb > 0 && kb < 0.8 ? Math.sin(kb * 18) * Math.exp(-kb * 6) * 0.07 : 0;
  const a = lerp(GA0, GA1, fill) + bounce;
  const { x, y, r } = GAUGE;
  ctx.fillStyle = rgba('#1a1410', 0.25);
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 2);
  ctx.lineTo(x + 2 + Math.cos(a) * r * 0.85, y + 2 + Math.sin(a) * r * 0.85);
  ctx.lineTo(x + 2 + Math.cos(a + 0.2) * r * 0.1, y + 2 + Math.sin(a + 0.2) * r * 0.1);
  ctx.fill();
  ctx.fillStyle = '#d8302a';
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(a) * r * 0.88, y + Math.sin(a) * r * 0.88);
  ctx.lineTo(x + Math.cos(a + 1.5708) * 1.8, y + Math.sin(a + 1.5708) * 1.8);
  ctx.lineTo(x - Math.cos(a) * r * 0.18, y - Math.sin(a) * r * 0.18);
  ctx.lineTo(x + Math.cos(a - 1.5708) * 1.8, y + Math.sin(a - 1.5708) * 1.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2a2420';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.12, 0, TAU);
  ctx.fill();
  if (fill > 0.9) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x + Math.cos(GA1) * r * 0.55, y + Math.sin(GA1) * r * 0.55, r * 0.55, '#7aff9a', (0.4 + 0.15 * Math.sin(t * w(8))) * sstep(0.9, 1, fill));
    ctx.restore();
  }
}

/** The board's digits: the stop's time counting up in amber LEDs, held on 2.0 in green from the go. */
function digits(ctx: Ctx, t: number): void {
  const k = tau(t);
  const c = carAt(k);
  // (the last stop's 2.0 held in green till the next one stops and the count starts again)
  const shown = k > T.stop && k < T.go ? Math.min(2, c.stopped) : 2;
  const done = !(k > T.stop && k < T.go - 0.02);
  const { x, y, w: bw, h: bh } = BOARD;
  ctx.font = `bold ${Math.round(bh * 0.56)}px Fredoka, sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const col = done ? '#7aff8a' : '#ffb03a';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x + bw * 0.6, y + bh * 0.62, bw * 0.5, col, done ? 0.35 : 0.2);
  ctx.restore();
  ctx.fillStyle = col;
  ctx.fillText(`${shown.toFixed(1)}s`, x + bw - 6, y + bh * 0.64);
}

function scene(ctx: Ctx, t: number, far: boolean, near: boolean): void {
  const P2 = partsAt();
  if (far) {
    needle(ctx, t);
    digits(ctx, t);
  }
  if (near) {
    // (the rear crew beside the racer's tail, the smoke, the racer, the hose, the near crew)
    crew(ctx, P2, t, 'rear');
    smoke(ctx, P2, t);
    drawCar(ctx, P2, t);
    hose(ctx, t);
    crew(ctx, P2, t, 'front');
  }
}

/** The still: the stop at its end, the board on 2.0, the needle on F, the crew on the wheels. */
const STILL_T = T.appear + T.stop + 1.98;

export const FULLTANK_CARD: CardSceneSpec = {
  id: 'fulltank',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 290, y: 200, r: 110 },
  row: { x: 40, y: 80, w: 500, h: 220 },
  budget: 5.0 * 1048576,
  textures: ['worn', 'brushed'],
  layers: [
    { id: 'sky', depth: 0.75, box: { x: 0, y: 0, w: W, h: HZ + 14 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'lane', depth: 0.75, box: { x: 0, y: HZ, w: W, h: H - HZ }, draw: (ctx) => lane(ctx) },
    { id: 'stand', depth: 0.75, box: { x: VX, y: 0, w: W - VX, h: 200 }, draw: (ctx, r) => {
      grandstand(ctx, r);
      pitWall(ctx, r);
    } },
    { id: 'garages', depth: 0.75, box: { x: 0, y: 0, w: VX, h: 300 }, draw: (ctx, r) => garages(ctx, r) },
    { id: 'sun', depth: 0.75, box: { x: 0, y: 0, w: W, h: 200 }, draw: (ctx) => {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      // (the sun just out of the card at the top right, high behind us: its glare over the stand's roof)
      sun(ctx, 590, -50, 30, { a: 0.75, bloom: 8, glow: '#fff0c8' });
      ctx.restore();
    } },
    { id: 'rig', depth: 0.6, box: { x: 0, y: 40, w: 560, h: 220 }, draw: (ctx, r) => {
      rig(ctx, r);
      board(ctx);
    } },
    { id: 'near', depth: 0.3, box: { x: 0, y: 300, w: W, h: H - 300 }, draw: (ctx, r) => nearGear(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.5, motion: 'sprite', box: { x: 40, y: 60, w: 480, h: 270 }, draw: (ctx) => scene(ctx, STILL_T, true, true) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, -0.06, '#fff0d0', 0.05, { warm: '#ffc070', cool: '#4a68c0', a: 0.16 }),
  shade: cardVignette({ frame: 'full' }, 0.28, '#1a1410', 0.55),
};

registerCardScene(FULLTANK_CARD, (k) => {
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
      // (the heat's strip at the far layers' depth, the rig's gauge and the board at theirs, the racer and crew nearer)
      ctx.save();
      ctx.translate(...k.shift(0.75));
      shimmer(ctx, partsAt(), t);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.6));
      scene(ctx, t, true, false);
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.5));
      scene(ctx, t, false, true);
      ctx.restore();
    },
  };
});

