// Infinite Oven's card (Legendary: full art, layered, tilting): the endless stair (run 14's concept gate, IO1). An
// impossible castle on a mountain's summit at dusk, seen from high up at three-quarters: a stair runs round its
// courtyard on all four sides, every flight climbing, and arrives where it started (Penrose's stair). Four feet climb
// it for ever, a step a hop, and every step they take sends up a spark (a level, and another: the topping lets them go
// higher); in the courtyard's middle a small well of light breathes sparks up into the dusk. No oven.
//
// The stair is built for real in three dimensions as a helix that drifts towards us as it climbs (each step a block,
// the next one a riser higher and shifted the same along the line of sight, (1, 1, 0) × its rise): seen from exactly
// along that line in an isometric view, the drift and the climb cancel, the ring's treads lie on one diamond and the
// risers show climbing all the way round. Painted far to near (painter's order along the line of sight), so the seam
// where the top meets the bottom hides itself. Far to near: the dusk sky and the far ranges (depth 1), the summit's
// rock and the valley's mist (0.75), the castle: the courtyard, the stair, its turrets (0.5), then the top drawing:
// the feet, their sparks, the well's light.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { cloud } from '../../art/scene/sky';
import { bump, texture } from '../../art/scene/texture';
import { twinkle } from '../../art/scene/treasure';
import { crag, farRidges, wideSky } from '../../art/scene/world';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('infiniteoven');

const W = 560;
const H = 600;
const LOOP = 12;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ——— the impossible stair ———

/** The isometric view: the ring's far corner on the card, cos 30°. A world point (X, Y, Z) is at
 *  (O.x + (X − Y)·c, O.y + (X + Y)/2 − Z). */
const O = { x: 280, y: 112 };
const c30 = Math.cos(Math.PI / 6);
const iso = (X: number, Y: number, Z: number): [number, number] => [O.x + (X - Y) * c30, O.y + (X + Y) / 2 - Z];
/** The ring: its centreline square's side, the treads' width across, steps a side (the corner landing and M more), a
 *  riser's height, how deep the blocks go down into the rock. */
const L = 210;
const T = 44;
const M = 6;
const PER = M + 1;
const N = PER * 4;
const RISE = 15;
const DEEP = 74;
/** The whole loop's climb; the drift towards us that undoes it (X and Y, each this much a loop). */
const CLIMB = N * RISE;

interface Step {
  k: number;
  /** Its block in the world: x0..x1, y0..y1, its top and its foot. */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  zt: number;
  zb: number;
  /** Its middle (the centreline), where a foot stands. */
  cx: number;
  cy: number;
  side: number;
}

const CORNERS: [number, number][] = [
  [0, 0],
  [L, 0],
  [L, L],
  [0, L],
];
const DIRS: [number, number][] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

/** Every step of the ring, in order up it: each side's corner landing (a square), then M steps along it; each a block
 *  a riser higher than the last and drifted towards us by as much along (1, 1). */
function steps(): Step[] {
  const out: Step[] = [];
  for (let j = 0; j < 4; j++) {
    const [cx, cy] = CORNERS[j];
    const [dx, dy] = DIRS[j];
    for (let m = 0; m < PER; m++) {
      const k = j * PER + m;
      let a: [number, number];
      let b: [number, number];
      if (m === 0) {
        a = [cx - T / 2, cy - T / 2];
        b = [cx + T / 2, cy + T / 2];
      } else {
        const len = (L - T) / M;
        const s0 = T / 2 + (m - 1) * len;
        const s1 = s0 + len;
        const p0: [number, number] = [cx + dx * s0, cy + dy * s0];
        const p1: [number, number] = [cx + dx * s1, cy + dy * s1];
        const nx = dy === 0 ? 0 : 1;
        const ny = dx === 0 ? 0 : 1;
        a = [Math.min(p0[0], p1[0]) - (nx * T) / 2, Math.min(p0[1], p1[1]) - (ny * T) / 2];
        b = [Math.max(p0[0], p1[0]) + (nx * T) / 2, Math.max(p0[1], p1[1]) + (ny * T) / 2];
      }
      const d = (k / N) * CLIMB;
      const zt = k * RISE;
      out.push({ k, x0: a[0] + d, x1: b[0] + d, y0: a[1] + d, y1: b[1] + d, zt, zb: zt - DEEP, cx: (a[0] + b[0]) / 2 + d, cy: (a[1] + b[1]) / 2 + d, side: j });
    }
  }
  return out;
}

/** Where a foot is at s (0…1 round the loop; 1 is 0 again, exactly, in the picture): on the tread of its step, and
 *  how far it's hopped between this step and the next. */
function along(s: number): { x: number; y: number; depth: number; hop: number; k: number } {
  const ss = ((s % 1) + 1) % 1;
  const f = ss * N;
  const k = Math.floor(f);
  const u = f - k;
  const st = STEPS[k];
  const nx = STEPS[(k + 1) % N];
  // (the next step's place in the picture: past the seam it's step 0's, which the picture puts in the same place)
  const [x0, y0] = iso(st.cx, st.cy, st.zt);
  let [x1, y1] = iso(nx.cx, nx.cy, nx.zt);
  if (k === N - 1) [x1, y1] = iso(nx.cx + CLIMB, nx.cy + CLIMB, nx.zt + CLIMB);
  // a hop: the first half of the step's time standing, the second in the air to the next
  const e = sstep(0.45, 1, u);
  const hop = Math.sin(e * Math.PI) * 12;
  return { x: lerp(x0, x1, e), y: lerp(y0, y1, e) - hop, depth: st.cx + st.cy + st.zt, hop: sstep(0.45, 0.55, u) * (1 - sstep(0.9, 1, u)), k };
}

const STEPS = steps();

// ——— the far world ———

function sky(ctx: Ctx, r: R): void {
  wideSky(ctx, r, { x: 0, y: 0, w: W, h: 420 }, { horizon: 420, kind: 'dusk', light: [0.85, -0.02], rows: 3, clouds: 0.45 });
  // the first stars over the castle, a thin moon
  ctx.fillStyle = rgba('#fff8e8', 0.9);
  ctx.beginPath();
  ctx.arc(96, 70, 11, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#20204a';
  ctx.beginPath();
  ctx.arc(101, 66, 10, 0, TAU);
  ctx.fill();
  glowFast(ctx, 96, 70, 40, '#d8e0ff', 0.25);
  // the far ranges, their snows lit by the last of the sun from the right (the alpenglow)
  farRidges(ctx, r, 0, W, { horizon: 400, n: 3, h: 90, kind: 'peaks', col: '#4a3a6a', air: { color: '#c890a8', far: 0.8 }, light: [1, -0.6], lightCol: '#ffb090' });
}

/** The summit under the castle: a crag of grey rock broken into facets, the last light on its right faces, snow lying
 *  on its ledges; its foot sinking into a sea of cloud in the valley, the far peaks standing out of it. */
function summit(ctx: Ctx, r: R): void {
  // the sea of cloud the summit stands out of: its body filling the valley, lit pink on its tops
  const sg = ctx.createLinearGradient(0, 400, 0, H);
  sg.addColorStop(0, '#c89ab8');
  sg.addColorStop(0.3, '#8a78a8');
  sg.addColorStop(1, '#4a3a6e');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 398, W, H - 398);
  for (let i = 0; i < 9; i++) {
    const cx = -40 + i * 80 + r() * 30;
    cloud(ctx, r, cx, 470 + (i % 3) * 18, 130, 40, { lit: '#ffd0c0', body: '#8a7aa8', shadow: '#4a3a6a', sunX: W, sunY: 380, rim: 0.4, depth: 0.6, a: 0.9 });
  }
  // the summit: a peak narrowing down from under the castle into the cloud, jagged, its right faces in the last light
  const outline: [number, number][] = [
    [34, 290],
    [70, 268],
    [140, 300],
    [280, 380],
    [420, 300],
    [492, 270],
    [528, 292],
    [516, 340],
    [470, 372],
    [448, 420],
    [404, 450],
    [380, 500],
    [336, 530],
    [300, 580],
    [262, 548],
    [214, 520],
    [180, 470],
    [130, 440],
    [96, 392],
    [50, 350],
  ];
  crag(ctx, r, outline, { col: '#5e5872', light: [0.9, -0.5], lightCol: '#ffb898', facet: 30, edgeX: 290 });
  // snow lying on its ledges: thin lit strips along the strata, deeper in the clefts
  ctx.save();
  const p = new Path2D();
  outline.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  ctx.clip(p);
  for (let i = 0; i < 46; i++) {
    const x = 40 + r() * (W - 80);
    const y = 300 + r() * 220;
    const wd = 6 + r() * 22;
    const lit = x > 290;
    ctx.fillStyle = rgba(lit ? '#ffe0d8' : '#b8c0e0', 0.5 + r() * 0.35);
    ctx.beginPath();
    ctx.moveTo(x - wd, y);
    ctx.quadraticCurveTo(x, y - 2.5, x + wd, y + wd * 0.18);
    ctx.quadraticCurveTo(x, y + 1.2, x - wd, y);
    ctx.fill();
  }
  // a lit rim down its right edge from the sunset
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = rgba('#ffb898', 0.7);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const [i, [x, y]] of outline.slice(5, 13).entries()) (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
  ctx.clip(p);
  // a band of mist across its middle
  const band = ctx.createLinearGradient(0, 380, 0, 470);
  band.addColorStop(0, rgba('#a890c0', 0));
  band.addColorStop(0.5, rgba('#a890c0', 0.45));
  band.addColorStop(1, rgba('#a890c0', 0));
  ctx.fillStyle = band;
  ctx.fillRect(0, 380, W, 90);
  // the mist rising round its foot
  const mg = ctx.createLinearGradient(0, 440, 0, H);
  mg.addColorStop(0, rgba('#8a7aa8', 0));
  mg.addColorStop(1, rgba('#6a5a8a', 0.7));
  ctx.fillStyle = mg;
  ctx.fillRect(0, 440, W, H - 440);
  ctx.restore();
  // cloud drifting round the summit's foot in front of it
  for (let i = 0; i < 6; i++) cloud(ctx, r, 30 + i * 100 + r() * 30, 560 + (i % 2) * 20, 150, 46, { lit: '#ffd8cc', body: '#7a6a98', shadow: '#3a2a5a', sunX: W, sunY: 400, rim: 0.4, depth: 0.3, a: 0.85 });
}

// ——— the castle ———

/** A block's three faces we see: its top (the sky's light), its +X face (towards the sunset on the right: warm), its
 *  +Y face (towards the left: the cool of the dusk). Stone, coursed. */
function block(ctx: Ctx, r: R, s: Step): void {
  const P = (X: number, Y: number, Z: number) => iso(X, Y, Z);
  const face = (pts: [number, number][], fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  };
  const tone = (base: [number, number, number], k: number) => `rgb(${Math.round(base[0] * k)},${Math.round(base[1] * k)},${Math.round(base[2] * k)})`;
  const v = 0.92 + r() * 0.12;
  // +Y face (left): cool
  const fy: [number, number][] = [P(s.x0, s.y1, s.zb), P(s.x1, s.y1, s.zb), P(s.x1, s.y1, s.zt), P(s.x0, s.y1, s.zt)];
  face(fy, tone([92, 88, 124], v));
  // +X face (right): warm, the sunset on it
  const fx: [number, number][] = [P(s.x1, s.y0, s.zb), P(s.x1, s.y1, s.zb), P(s.x1, s.y1, s.zt), P(s.x1, s.y0, s.zt)];
  face(fx, tone([196, 140, 128], v));
  // their courses: a joint every 12 units down
  ctx.strokeStyle = rgba('#2a2038', 0.35);
  ctx.lineWidth = 0.6;
  for (let z = s.zt - 12; z > s.zb; z -= 12) {
    for (const [a, b] of [
      [P(s.x0, s.y1, z), P(s.x1, s.y1, z)],
      [P(s.x1, s.y0, z), P(s.x1, s.y1, z)],
    ]) {
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }
  }
  // occlusion: the faces darken towards the block's foot (into the rock) and under the tread's lip
  for (const f of [fy, fx]) {
    const g = ctx.createLinearGradient(0, f[3][1], 0, f[0][1]);
    g.addColorStop(0, rgba('#1a1030', 0));
    g.addColorStop(0.15, rgba('#1a1030', 0.05));
    g.addColorStop(1, rgba('#1a1030', 0.55));
    face(f, g as unknown as string);
  }
  ctx.strokeStyle = rgba('#140a24', 0.5);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(fy[3][0], fy[3][1] + 1.2);
  ctx.lineTo(fy[2][0], fy[2][1] + 1.2);
  ctx.lineTo(fx[3][0], fx[3][1] + 1.2);
  ctx.stroke();
  // the top: worn treads, the sky's light, the nosing's lit edge
  const ft: [number, number][] = [P(s.x0, s.y0, s.zt), P(s.x1, s.y0, s.zt), P(s.x1, s.y1, s.zt), P(s.x0, s.y1, s.zt)];
  face(ft, tone([206, 196, 214], v));
  ctx.strokeStyle = rgba('#fff0e8', 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ft[3][0], ft[3][1]);
  ctx.lineTo(ft[2][0], ft[2][1]);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffc0a0', 0.85);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(ft[2][0], ft[2][1]);
  ctx.lineTo(ft[1][0], ft[1][1]);
  ctx.stroke();
  // on the flights climbing away from us (their risers face away), the crease where this tread meets the next step's
  // riser and that step's lit nosing just over it: the steps read all the way round
  if (s.side < 2 && s.k % PER !== PER - 1) {
    const [a0, a1] = s.side === 0 ? [P(s.x1, s.y0, s.zt), P(s.x1, s.y1, s.zt)] : [P(s.x0, s.y1, s.zt), P(s.x1, s.y1, s.zt)];
    ctx.strokeStyle = rgba('#140a24', 0.9);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(a0[0], a0[1]);
    ctx.lineTo(a1[0], a1[1]);
    ctx.stroke();
    ctx.strokeStyle = rgba('#fff4ec', 0.95);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(a0[0], a0[1] - 3);
    ctx.lineTo(a1[0], a1[1] - 3);
    ctx.stroke();
  }
  // the edges in shadow
  ctx.strokeStyle = rgba('#1a1028', 0.55);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(fy[0][0], fy[0][1]);
  ctx.lineTo(fy[3][0], fy[3][1]);
  ctx.moveTo(fx[1][0], fx[1][1]);
  ctx.lineTo(fx[2][0], fx[2][1]);
  ctx.stroke();
}

/** The courtyard: the inner diamond far below the treads, flagged, in the dusk's blue; its well in the middle, a ring
 *  of stone round a pool of gold light (lit live). */
function courtyard(ctx: Ctx, r: R): void {
  const zc = -DEEP + 6;
  const d = CLIMB / 2;
  const q: [number, number][] = [iso(T / 2 + d, T / 2 + d, zc + CLIMB / 2), iso(L - T / 2 + d, T / 2 + d, zc + CLIMB / 2), iso(L - T / 2 + d, L - T / 2 + d, zc + CLIMB / 2), iso(T / 2 + d, L - T / 2 + d, zc + CLIMB / 2)];
  ctx.save();
  ctx.beginPath();
  q.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  const g = ctx.createLinearGradient(0, q[0][1], 0, q[2][1]);
  g.addColorStop(0, '#3a3260');
  g.addColorStop(1, '#6a5a8a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  const box = { x: q[3][0], y: q[0][1], w: q[1][0] - q[3][0], h: q[2][1] - q[0][1] };
  texture(ctx, 'stone', 'alpha', box, { scale: 40, alpha: 0.4 });
  // flagstone joints in the iso grid
  ctx.strokeStyle = rgba('#120c24', 0.4);
  ctx.lineWidth = 0.7;
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    const a = [lerp(q[0][0], q[1][0], t), lerp(q[0][1], q[1][1], t)];
    const b = [lerp(q[3][0], q[2][0], t), lerp(q[3][1], q[2][1], t)];
    const e = [lerp(q[0][0], q[3][0], t), lerp(q[0][1], q[3][1], t)];
    const f = [lerp(q[1][0], q[2][0], t), lerp(q[1][1], q[2][1], t)];
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.moveTo(e[0], e[1]);
    ctx.lineTo(f[0], f[1]);
    ctx.stroke();
  }
  // the well's warm light on the flags round it
  const [wx, wy] = WELL;
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(wx, wy);
  ctx.scale(1, 0.55);
  glowFast(ctx, 0, 0, 120, '#ffc070', 0.5);
  ctx.restore();
  // the well: a ring of stone, its dark mouth (the light rises live)
  const [wx2, wy2] = WELL;
  ctx.fillStyle = '#5a5070';
  ctx.beginPath();
  ctx.ellipse(wx2, wy2 + 5, 34, 19, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8a809a';
  ctx.beginPath();
  ctx.ellipse(wx2, wy2, 34, 19, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffd890';
  ctx.beginPath();
  ctx.ellipse(wx2, wy2, 23, 12.5, 0, 0, TAU);
  ctx.fill();
  void r;
}
const WELL: [number, number] = (() => {
  const d = CLIMB / 2;
  return iso(L / 2 + d, L / 2 + d, -DEEP + 6 + CLIMB / 2);
})();

/** A turret at a corner of the ring: a round tower of the same stone, its conical roof, a lit window. (x, y) its foot
 *  on the card. */
function turret(ctx: Ctx, x: number, y: number, h: number, rad: number): void {
  const g = ctx.createLinearGradient(x - rad, 0, x + rad, 0);
  g.addColorStop(0, '#5a5480');
  g.addColorStop(0.55, '#8a7a9a');
  g.addColorStop(0.8, '#c88a80');
  g.addColorStop(1, '#6a5078');
  ctx.fillStyle = g;
  ctx.fillRect(x - rad, y - h, rad * 2, h);
  ctx.beginPath();
  ctx.ellipse(x, y, rad, rad * 0.5, 0, 0, Math.PI);
  ctx.fill();
  // its crenels
  ctx.fillStyle = '#4a4470';
  for (let i = 0; i < 4; i++) ctx.fillRect(x - rad + i * ((rad * 2) / 4) + 1, y - h - 6, rad / 3, 6);
  // the roof
  const rg = ctx.createLinearGradient(x - rad, 0, x + rad, 0);
  rg.addColorStop(0, '#3a2a5a');
  rg.addColorStop(0.7, '#8a4a5a');
  rg.addColorStop(1, '#4a2a4a');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(x - rad - 4, y - h - 4);
  ctx.lineTo(x, y - h - rad * 2.6);
  ctx.lineTo(x + rad + 4, y - h - 4);
  ctx.closePath();
  ctx.fill();
  // a pennant, a lit window
  ctx.strokeStyle = '#2a2030';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y - h - rad * 2.6);
  ctx.lineTo(x, y - h - rad * 2.6 - 12);
  ctx.stroke();
  ctx.fillStyle = '#c8a040';
  ctx.beginPath();
  ctx.moveTo(x, y - h - rad * 2.6 - 12);
  ctx.lineTo(x + 10, y - h - rad * 2.6 - 9);
  ctx.lineTo(x, y - h - rad * 2.6 - 6);
  ctx.fill();
  ctx.fillStyle = '#ffd080';
  ctx.fillRect(x - 2, y - h * 0.6, 4, 7);
  glowFast(ctx, x, y - h * 0.6 + 3, 10, '#ffc070', 0.4);
}

/** The castle: the courtyard, then every block of the stair far to near along the line of sight; a turret at the far
 *  corner standing over the seam, and one at each side corner. */
function castle(ctx: Ctx, r: R): void {
  courtyard(ctx, r);
  const order = [...STEPS].sort((a, b) => a.x0 + a.y0 + a.zt - (b.x0 + b.y0 + b.zt));
  for (const s of order) block(ctx, r, s);
  // the turrets: on the far corner (over where the stair meets itself) and at the left and right corners
  const far = iso(STEPS[0].cx, STEPS[0].cy, STEPS[0].zt);
  turret(ctx, far[0], far[1] - 2, 46, 15);
  const left = iso(STEPS[3 * PER].cx, STEPS[3 * PER].cy, STEPS[3 * PER].zt);
  turret(ctx, left[0] - 26, left[1] + 10, 40, 13);
  const right = iso(STEPS[PER].cx, STEPS[PER].cy, STEPS[PER].zt);
  turret(ctx, right[0] + 26, right[1] + 10, 40, 13);
  // stone texture over everything the castle painted
  const box = { x: 40, y: 20, w: W - 80, h: 360 };
  texture(ctx, 'stone', 'alpha', box, { scale: 46, alpha: 0.4 });
  bump(ctx, 'stone', 'alpha', box, { scale: 46, alpha: 0.35, light: [0.8, -0.6] });
}

// ——— the feet, the sparks ———

const FEET = ['patty', 'harold', 'clara', 'baby'] as const;
const FOOT_W = 62;
const FOOT_LIGHT: FootLight = {
  key: { from: [0.8, -0.5], lit: '#ffd8c8', shade: '#6a5a8a' },
  bounce: { col: '#c8c0e0', a: 0.25, h: 0.3 },
  rims: [
    { from: [1, -0.2], col: '#ffb090', w: 3, soft: 1.5, a: 0.85 },
    { from: [-1, -0.3], col: '#a8b0ff', w: 2.5, soft: 1.5, a: 0.5 },
  ],
  fade: [300, 282],
};
const feetC = C.map<string, LitFoot>();
function* feetSteps(): Generator<void> {
  for (const id of FEET)
    for (const st of ['rest', 'stomp'] as const) {
      const key = `${id}:${st}`;
      if (!feetC.has(key)) feetC.set(key, yield* litFootSteps(id, STANCES[st].pose, FOOT_W, { leg: 30, light: FOOT_LIGHT }));
    }
}
function feetReady(): void {
  const g = feetSteps();
  while (!g.next().done);
}

/** A foot's place round the loop at t: a quarter of the loop apart, each once round the whole stair a loop. */
const footS = (i: number, t: number) => (i / 4 + t / LOOP) % 1;

/** The sparks: from each step a foot lands on, a mote of gold rising (a level up); the well breathing them up too. */
function sparks(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    // the last few landings behind each foot, each spark rising and fading
    for (let j = 0; j < 4; j++) {
      const s = footS(i, t) - j / N;
      const f = (((s % 1) + 1) % 1) * N;
      const age = (f - Math.floor(f) + j) * (LOOP / N);
      const k = Math.floor((((s % 1) + 1) % 1) * N);
      const st = STEPS[k];
      const [x, y] = iso(st.cx, st.cy, st.zt);
      const a = sat(1 - age / 1.3);
      if (a <= 0) continue;
      for (const [dx, dl] of [
        [-7, 0],
        [7, 0.18],
      ] as const) {
        // (glowing up over its first tenth of a second: a spark is born as a foot lands, one of them at the loop point)
        const aa = sat(1 - (age - dl) / 1.3) * sat((age - dl) / 0.1);
        if (aa <= 0) continue;
        const yy = y - 8 - (age - dl) * 46;
        glowFast(ctx, x + dx, yy, 10, '#ffd070', 0.85 * aa);
        twinkle(ctx, x + dx, yy, 7 * aa, aa, 0, '#fff4c8');
      }
    }
  }
  // the well's light rising, motes going up in it, two by two (a level, and another)
  const [wx, wy] = WELL;
  const br = 0.8 + 0.2 * Math.sin(t * w(1.2));
  const g = ctx.createLinearGradient(0, wy, 0, wy - 160);
  g.addColorStop(0, rgba('#ffd080', 0.35 * br));
  g.addColorStop(1, rgba('#ffd080', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(wx - 23, wy);
  ctx.lineTo(wx - 12, wy - 160);
  ctx.lineTo(wx + 12, wy - 160);
  ctx.lineTo(wx + 23, wy);
  ctx.closePath();
  ctx.fill();
  glowFast(ctx, wx, wy, 30, '#ffe0a0', 0.5 * br);
  for (let i = 0; i < 12; i++) {
    const ph = ((t / LOOP) * 4 + i / 12) % 1;
    const x = wx + Math.sin(ph * 9 + i) * 6 + (i % 2 ? 4 : -4);
    const y = wy - ph * 150;
    const a = Math.sin(ph * Math.PI);
    glowFast(ctx, x, y, 4, '#ffe8a0', 0.8 * a);
  }
  ctx.restore();
}

/** The four climbers, sorted far to near (the ones on the far flights first), each on its step, hopping to the next. */
function feet(ctx: Ctx, t: number): void {
  const ps = FEET.map((id, i) => ({ id, ...along(footS(i, t)) })).sort((a, b) => a.depth - b.depth);
  for (const p of ps) {
    const f = feetC.get(`${p.id}:${p.hop > 0.5 ? 'stomp' : 'rest'}`) ?? feetC.get(`${p.id}:rest`);
    if (!f) continue;
    // its shadow on the tread under it (smaller as it hops)
    ctx.save();
    ctx.translate(p.x + 4, p.y + 2 + p.hop * 10);
    ctx.scale(1, 0.4);
    glowFast(ctx, 0, 0, FOOT_W * 0.42 * (1 - p.hop * 0.3), '#0a0418', 0.85 * (1 - p.hop * 0.5));
    ctx.restore();
    drawLitFoot(ctx, f, { tilt: 0, sx: 1 + p.hop * -0.04, sy: 1 + p.hop * 0.06, lift: 0 }, p.x, p.y, FOOT_W);
  }
}

function scene(ctx: Ctx, t: number): void {
  sparks(ctx, t);
  feet(ctx, t);
}

const STILL_T = 1.2;

export const INFINITE_OVEN_CARD: CardSceneSpec = {
  id: 'infiniteoven',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 280, y: 196, r: 104 },
  // (the list row: the whole ring of the stair)
  row: { x: 70, y: 60, w: 420, h: 260 },
  budget: 4.75 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'sky', depth: 1, box: { x: 0, y: 0, w: W, h: 430 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'summit', depth: 0.75, box: { x: 0, y: 200, w: W, h: H - 200 }, draw: (ctx, r) => summit(ctx, r) },
    { id: 'castle', depth: 0.5, box: { x: 0, y: 0, w: W, h: 420 }, draw: (ctx, r) => castle(ctx, r) },
    {
      id: 'moment',
      stillOnly: true,
      depth: 0.4,
      motion: 'sprite',
      box: { x: 0, y: 0, w: W, h: H },
      draw(ctx) {
        feetReady();
        scene(ctx, STILL_T);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#e0c8ff', 0.04, { warm: '#ffb890', cool: '#5a5ab8', a: 0.18 }),
  shade: cardVignette({ frame: 'full' }, 0.35, '#120a24', 0.5),
};

registerCardScene(INFINITE_OVEN_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* feetSteps();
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
