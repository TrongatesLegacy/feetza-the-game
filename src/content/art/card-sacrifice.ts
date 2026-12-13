// Sacrifice's card (Legendary: full art, layered, tilting): the summoning circle (the gate of 2026-12-11, S3, to Tron's
// direction: a pizza sacrificed by a clan's feet in a dungeon, and made stronger by it). Low on the flagstones of a
// torchlit dungeon chamber, among the cult's own feet: six roster feet in long dark robes (falling out of the dark to
// the floor, the cult's sign, a slice in a ring, stitched on each; the hem lifted in an arch over the foot, the game's
// feet as the game draws them stepping out under it) stand round a rune circle cut into the floor, a pizza laid at its
// heart; round it an outer band of runes, channels cut out towards us, a pool and candles on the near floor. One by one
// round the ring each foot stamps, its hem flaring, and the rune at its toes lights and a pulse of light runs down the
// channels, a drum roll round the circle; when the ring closes, a blade of red light sweeps once round it like a clock
// hand and cuts the pizza down to a single slice, the seven others crumbling to embers that are drawn down into the
// runes. A ghost of the pizza, huge and translucent, its stronger self, rises out of the circle, turns once and settles
// down into the slice; the slices grow back one by one in the circle's light, and the light lifts into a thin dome over
// it. The ring bows, the light dies, and the pie lies there plain, as the next one is. Far to near: the chamber's far
// wall and its torches (depth 1), the floor and the circle (0.7), the far feet, the pizza and the ghost (the top
// drawing, 0.5), the two near feet at the card's sides (0.35).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { fireLive, loopRate } from '../../art/scene/cardLive';
import { type PathFn, type R, SPLIT, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFootSteps } from '../../art/scene/litFoot';
import { crack, surface } from '../../art/scene/paint';
import { bump, texture } from '../../art/scene/texture';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { pizzaSolid, reliefTop, reliefTopSteps } from './cardBits';

const C = cardCache('sacrifice');

const W = 560;
const H = 600;
const LOOP = 8;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const TAU = Math.PI * 2;

// ——— the floor in perspective: a camera one unit over the flagstones ———

/** The horizon, the focal length (units of the card a world unit at one unit off), the middle. */
const HZN = 140;
const F = 460;
const CX = 280;
/** Where a point on the floor (X across, Z away) falls on the card. */
const ground = (X: number, Z: number): [number, number] => [CX + (F * X) / Z, HZN + F / Z];
/** The far wall's foot (its depth and its line on the card). */
const WALL_Z = 12;
const WALL_Y = HZN + F / WALL_Z;
/** The circle: its middle's depth, its radius (world units). */
const Z0 = 5;
const RAD = 1.93;
const onRing = (a: number, r = RAD): [number, number] => ground(Math.cos(a) * r, Z0 + Math.sin(a) * r);
/** The circle's middle on the card (where the pizza lies). */
const [PX, PY] = ground(0, Z0);
const PIE_ID = 'pepperoni';
const PIE_W = 196;
const PIE_SQ = 0.36;

/** The cult: six feet round the ring, in the order they stamp (the near left first, round the far side, the near right
 *  last); each its roster foot, its place, its width, its robe's colours. */
interface Cultist {
  id: string;
  x: number;
  y: number;
  w: number;
  /** The robe: its cloth, its lit side, its top on the card. */
  robe: string;
  top: number;
  /** The way to the circle on the card (its light), and the rune at its toes (an angle round the ring). */
  toward: number;
  rune: number;
  near: boolean;
}
const at = (a: number, r: number) => ground(Math.cos(a) * r, Z0 + Math.sin(a) * r);
/** (the far four drawn in close round the ring's far side, shoulder to shoulder, big enough to read as feet) */
const FAR = [2.56, 2.02, 1.12, 0.58];
const CULT: Cultist[] = [
  { id: 'patty', x: 78, y: 304, w: 150, robe: '#1e1618', top: -20, toward: 1, rune: 4.15, near: true },
  ...FAR.map((a, i): Cultist => {
    const [x, y] = at(a, RAD * 1.17);
    return { id: ['stan', 'baby', 'bob', 'patty'][i], x, y, w: (1.62 * F) / (Z0 + Math.sin(a) * RAD * 1.17), robe: ['#1a1620', '#1e1618', '#1a1620', '#1e1618'][i], top: 0, toward: Math.cos(a) > 0 ? -1 : 1, rune: a, near: false };
  }),
  { id: 'bob', x: 482, y: 304, w: 150, robe: '#1a1620', top: -20, toward: -1, rune: 5.27, near: true },
];

// ——— the beats (seconds into the 8 s loop) ———
/** Each foot's stamp; the ring closes; the blade's sweep; the cut; the ghost; the regrowth; the dome; the bow; dark. */
const STAMP = [0.45, 0.85, 1.25, 1.65, 2.05, 2.45];
const T = { closed: 2.6, sweep0: 2.85, sweep1: 3.45, ghost0: 3.65, ghostTop: 4.4, settle0: 4.85, settle1: 5.45, grow0: 5.4, grow1: 6.2, dome0: 6.0, dome1: 6.5, bow0: 7.0, bow1: 7.75, dark0: 7.25, dark1: 7.95 };
const STILL_T = 4.7;

/** How strongly the circle burns at t (0 dark … 1 blazing): each stamp adds a sixth, the ring closing blazes. */
function burn(t: number): number {
  const lit = STAMP.filter((s) => t >= s).length / 6;
  const flare = sstep(T.closed - 0.15, T.closed + 0.1, t) * (1 - sstep(T.sweep1, T.sweep1 + 0.6, t) * 0.3);
  const out = 1 - sstep(T.dark0, T.dark1, t);
  return Math.min(1, lit * 0.6 + flare * 0.5) * out;
}

// ——— the far wall: rough ashlar in the dark, two torches in iron brackets, a black arch between ———

const TORCHES: [number, number][] = [
  [140, 66],
  [420, 66],
];

function room(ctx: Ctx, r: R): void {
  // the wall: blocks of rough stone, lit only round the torches; the vault lost in the dark above
  surface(ctx, r, { x: 0, y: 0, w: W, h: WALL_Y + 6 }, '#2a2026', { warm: '#5a3a2a', cool: '#120c18', cells: 5, mottle: 0.5, strokes: 0.2, grain: 0.3, seed: 31 });
  const rows = 7;
  for (let i = 0; i < rows; i++) {
    const y0 = WALL_Y - (i + 1) * 26;
    const y1 = WALL_Y - i * 26;
    let x = -r() * 60;
    while (x < W) {
      const bw = 48 + r() * 46;
      const sh = (r() - 0.5) * 0.12;
      ctx.fillStyle = rgba(sh > 0 ? '#6a4a3a' : '#0a060c', Math.abs(sh) * 2.2);
      ctx.fillRect(x + 2, y0 + 2, bw - 4, y1 - y0 - 4);
      // the joints: dark mortar, a lit lip under each block's top
      ctx.fillStyle = rgba('#08050a', 0.7);
      ctx.fillRect(x, y0, bw, 2.2);
      ctx.fillRect(x, y0, 2.2, y1 - y0);
      ctx.fillStyle = rgba('#a87858', 0.12);
      ctx.fillRect(x + 2, y0 + 2.2, bw - 4, 1.2);
      x += bw;
    }
  }
  texture(ctx, 'stone', (m) => m.fillRect(0, 0, W, WALL_Y + 6), { x: 0, y: 0, w: W, h: WALL_Y + 6 }, { scale: 150, alpha: 0.55 });
  bump(ctx, 'stone', (m) => m.fillRect(0, 0, W, WALL_Y + 6), { x: 0, y: 0, w: W, h: WALL_Y + 6 }, { scale: 150, alpha: 0.4, light: [0, 1] });
  // the arch: a black doorway in the middle, its voussoirs catching the torches a little
  ctx.save();
  const arch = new Path2D();
  arch.moveTo(CX - 46, WALL_Y);
  arch.lineTo(CX - 46, WALL_Y - 74);
  arch.arc(CX, WALL_Y - 74, 46, Math.PI, 0);
  arch.lineTo(CX + 46, WALL_Y);
  arch.closePath();
  ctx.lineWidth = 12;
  ctx.strokeStyle = rgba('#4a3430', 0.8);
  ctx.stroke(arch);
  const ag = ctx.createLinearGradient(0, WALL_Y - 120, 0, WALL_Y);
  ag.addColorStop(0, '#050307');
  ag.addColorStop(1, '#0e0810');
  ctx.fillStyle = ag;
  ctx.fill(arch);
  ctx.restore();
  // chains hanging from rings in the wall
  for (const [x, y0, len] of [
    [182, 20, 70],
    [376, 30, 58],
  ] as const) {
    ctx.strokeStyle = rgba('#7a5a4a', 0.55);
    ctx.lineWidth = 1.6;
    for (let k = 0; k < len; k += 6) {
      ctx.beginPath();
      ctx.ellipse(x + Math.sin(k * 0.05) * 2, y0 + k, k % 12 ? 1.2 : 2.4, 3.4, 0, 0, TAU);
      ctx.stroke();
    }
  }
  // each torch's light on the wall round it (the fire itself is live), its iron bracket, the soot above it
  for (const [x, y] of TORCHES) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y - 6, 120, '#ff8a3a', 0.28);
    glowFast(ctx, x, y - 6, 46, '#ffc070', 0.22);
    ctx.restore();
    const sg = ctx.createLinearGradient(0, y - 90, 0, y - 18);
    sg.addColorStop(0, rgba('#000000', 0));
    sg.addColorStop(1, rgba('#000000', 0.45));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(x, y - 50, 16, 40, 0, 0, TAU);
    ctx.fill();
    const iron: PathFn = (c) => {
      c.beginPath();
      c.moveTo(x - 7, y);
      c.lineTo(x + 7, y);
      c.lineTo(x + 4, y + 30);
      c.lineTo(x - 4, y + 30);
      c.closePath();
      c.rect(x - 2, y + 30, 4, 18);
    };
    solid(ctx, iron, { x: x - 8, y, w: 16, h: 50 }, 'iron', '#3a2e2a', { ink: '#0a0608', depth: 0.6 });
  }
  // the floor's line against the wall, in shadow
  const fg = ctx.createLinearGradient(0, WALL_Y - 30, 0, WALL_Y + 6);
  fg.addColorStop(0, rgba('#000000', 0));
  fg.addColorStop(1, rgba('#000000', 0.6));
  ctx.fillStyle = fg;
  ctx.fillRect(0, WALL_Y - 30, W, 36);
}

// ——— the floor: flagstones in perspective, the circle cut into them ———

/** The circle's runes: twelve glyphs round the ring (two at each foot's place), each a few cut strokes. */
const RUNES: number[] = CULT.flatMap((c) => [c.rune - 0.13, c.rune + 0.13]);
const glyphs = C.slot<[number, number][][][]>();
function glyphsOf(): [number, number][][][] {
  if (!glyphs.v) {
    const r = rng(77);
    glyphs.v = RUNES.map(() => {
      const strokes: [number, number][][] = [];
      // a stem, and two or three branches off it
      strokes.push([
        [0, -0.5],
        [0, 0.5],
      ]);
      const n = 2 + Math.floor(r() * 2);
      for (let i = 0; i < n; i++) {
        const y = -0.4 + r() * 0.8;
        const s = r() < 0.5 ? -1 : 1;
        strokes.push([
          [0, y],
          [s * (0.3 + r() * 0.2), y + (r() - 0.5) * 0.6],
        ]);
      }
      return strokes;
    });
  }
  return glyphs.v;
}

/** A rune at its place round the ring, lying in the floor: each of its strokes, as points on the card, to `path`. */
function rune(i: number, path: (pts: [number, number][]) => void): void {
  const a = RUNES[i];
  const g = glyphsOf()[i];
  const mid = RAD * 0.9;
  // (its frame on the floor: along the ring and across it, in world units)
  for (const s of g) {
    const pts = s.map(([u, v]): [number, number] => {
      const rr = mid + v * 0.16;
      const aa = a + u * 0.08;
      return ground(Math.cos(aa) * rr, Z0 + Math.sin(aa) * rr);
    });
    path(pts);
  }
}

/** The ring (two circles cut in the floor) and the inner band (a third ring inside them and small runes all the way
 *  round between it and the second: a plain rune circle, no star), as paths on the card. */
function ringPath(c: Ctx, r = RAD): void {
  c.beginPath();
  for (let i = 0; i <= 72; i++) {
    const [x, y] = onRing((i / 72) * TAU, r);
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  }
  c.closePath();
}
/** How many small runes run round the inner band. */
const BAND = 22;
function bandPath(c: Ctx): void {
  ringPath(c, RAD * 0.55);
  const g = glyphsOf();
  const mid = RAD * 0.635;
  for (let i = 0; i < BAND; i++) {
    const a = (i / BAND) * TAU + 0.09;
    for (const st of g[(i * 7) % g.length]) {
      st.forEach(([u, v], k) => {
        const rr = mid + v * RAD * 0.13;
        const aa = a + u * 0.09;
        const [x, y] = ground(Math.cos(aa) * rr, Z0 + Math.sin(aa) * rr);
        if (k) c.lineTo(x, y);
        else c.moveTo(x, y);
      });
    }
  }
}

/** The outer ring: a band of big runes cut into the floor round the circle, running out under the text (its two
 *  grooves' radii), and the channels cut from the circle out towards us, down which its light runs (their angles from
 *  the ring's near point, and how near they come). */
const OUT = [RAD * 1.5, RAD * 1.78];
const CHANNELS = [-0.95, -0.34, 0.34, 0.95].map((d) => -Math.PI / 2 + d);
const NEAR_Z = 1.1;
/** The runes in the outer band: along its near half, clear of the channels. */
const OUT_RUNES = [-0.66, -0.12, 0.12, 0.66].map((d) => (Math.PI * 3) / 2 + d);
/** A channel's line on the card: from the circle's ring out to the near floor. */
function channelPts(a: number): [number, number][] {
  const rmax = (Z0 - NEAR_Z) / Math.max(0.2, -Math.sin(a));
  const pts: [number, number][] = [];
  for (let k = 0; k <= 10; k++) {
    const rr = RAD + ((rmax - RAD) * k) / 10;
    pts.push(ground(Math.cos(a) * rr, Z0 + Math.sin(a) * rr));
  }
  return pts;
}
/** A channel as a band on the floor (its width growing as it comes near), as a closed path. */
function channelPath(c: Ctx, a: number, upto = 1): void {
  const pts = channelPts(a);
  const m = Math.max(1, Math.round(upto * 10));
  const hw = (k: number) => 1.5 + (pts[k][1] - PY) * 0.022;
  c.beginPath();
  for (let k = 0; k <= m; k++) c.lineTo(pts[k][0] - hw(k), pts[k][1]);
  for (let k = m; k >= 0; k--) c.lineTo(pts[k][0] + hw(k), pts[k][1]);
  c.closePath();
}
/** An outer rune: a glyph (one of the circle's, bigger) lying in the band at angle `a`, its strokes as card points. */
function outerRune(i: number, a: number, path: (pts: [number, number][]) => void): void {
  const g = glyphsOf()[(i * 5) % RUNES.length];
  const mid = (OUT[0] + OUT[1]) / 2;
  const span = (OUT[1] - OUT[0]) * 0.8;
  for (const st of g) {
    path(
      st.map(([u, v]): [number, number] => {
        const rr = mid + v * span;
        const aa = a + (u * span * 1.1) / mid;
        return ground(Math.cos(aa) * rr, Z0 + Math.sin(aa) * rr);
      }),
    );
  }
}
/** The near half of a ring of radius `rr` (where it runs under the text), as a path. */
function nearArc(c: Ctx, rr: number): void {
  c.beginPath();
  for (let i = 0; i <= 48; i++) {
    const a = Math.PI + (i / 48) * Math.PI;
    const [x, y] = onRing(a, rr);
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  }
}
/** A puddle in a dip of the near floor (seepage from the walls): its outline on the card, made once. */
const PUDDLE = { x: 300, y: 532, rx: 112, ry: 20 };
function puddlePath(c: Ctx): void {
  c.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * TAU;
    const wob = 1 + 0.2 * Math.sin(a * 3 + 1) + 0.12 * Math.sin(a * 5 + 2);
    c.lineTo(PUDDLE.x + Math.cos(a) * PUDDLE.rx * wob, PUDDLE.y + Math.sin(a) * PUDDLE.ry * wob);
  }
  c.closePath();
}
/** The candles on the near floor at the corners: each its place on the floor (X, Z), its height and width. */
const CANDLES: { X: number; Z: number; h: number; w: number }[] = [
  { X: -1.28, Z: 2.25, h: 0.2, w: 0.07 },
  { X: -1.12, Z: 2.05, h: 0.12, w: 0.065 },
  { X: -1.42, Z: 2.6, h: 0.28, w: 0.075 },
  { X: 1.3, Z: 2.3, h: 0.24, w: 0.07 },
  { X: 1.14, Z: 2.1, h: 0.13, w: 0.065 },
  { X: 1.44, Z: 2.7, h: 0.17, w: 0.075 },
];
/** A candle's flame's tip on the card, and its scale. */
const candleAt = (c: (typeof CANDLES)[number]): { x: number; y: number; s: number } => {
  const [x, y] = ground(c.X, c.Z);
  const s = F / c.Z;
  return { x, y: y - c.h * s, s };
};

function floor(ctx: Ctx, r: R): void {
  const box = { x: 0, y: WALL_Y - 2, w: W, h: H - WALL_Y + 2 };
  surface(ctx, r, box, '#3a3036', { warm: '#6a4a3a', cool: '#1a1420', cells: 4, mottle: 0.45, strokes: 0.15, grain: 0.3, seed: 9 });
  // the flagstones: courses across the floor, each stone a little turned and coloured its own way, the joints dark
  const S = 0.78;
  for (let zi = 0; zi < 40; zi++) {
    const z0 = 1 + zi * S * 0.7;
    const z1 = z0 + S * 0.7;
    if (z0 > WALL_Z) break;
    const off = (zi % 2) * 0.4;
    for (let xi = -14; xi < 14; xi++) {
      const x0 = (xi + off) * S + (r() - 0.5) * 0.06;
      const x1 = x0 + S * (0.9 + r() * 0.2);
      const q = [ground(x0, z0), ground(x1, z0), ground(x1, Math.min(z1, WALL_Z)), ground(x0, Math.min(z1, WALL_Z))];
      if (q[1][0] < -40 || q[0][0] > W + 40) continue;
      const v = r();
      ctx.fillStyle = rgba(v < 0.5 ? '#0a060c' : '#8a6a5a', Math.abs(v - 0.5) * 0.36);
      ctx.beginPath();
      q.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fill();
      // (each stone a little dished: worn in its middle, its edges standing proud)
      const sg = ctx.createLinearGradient(0, q[0][1], 0, q[2][1]);
      sg.addColorStop(0, rgba('#000000', 0.18));
      sg.addColorStop(0.5, rgba('#000000', 0));
      sg.addColorStop(1, rgba('#d0a080', 0.06));
      ctx.fillStyle = sg;
      ctx.fill();
      // now and then a crack across a near stone
      if (z0 < 4 && r() < 0.35) {
        const cx0 = q[0][0] + (q[1][0] - q[0][0]) * (0.2 + r() * 0.6);
        crack(ctx, r, cx0, (q[0][1] + q[2][1]) / 2, (r() - 0.5) * 0.8 + (r() < 0.5 ? 0 : Math.PI), (q[1][0] - q[0][0]) * 0.3, { a: 0.5, w: 1.6 });
      }
      ctx.strokeStyle = rgba('#06040a', 0.55);
      ctx.lineWidth = Math.max(0.5, 3.2 / z0);
      ctx.stroke();
      // (the near edge of each stone catching the light)
      ctx.strokeStyle = rgba('#c09070', 0.08);
      ctx.lineWidth = Math.max(0.4, 1.6 / z0);
      ctx.beginPath();
      ctx.moveTo(q[0][0], q[0][1] - 1);
      ctx.lineTo(q[1][0], q[1][1] - 1);
      ctx.stroke();
    }
  }
  texture(ctx, 'stone', (m) => m.fillRect(box.x, box.y, box.w, box.h), box, { scale: 90, alpha: 0.75 });
  bump(ctx, 'stone', (m) => m.fillRect(box.x, box.y, box.w, box.h), box, { scale: 90, alpha: 0.55, light: [0, -1] });
  // the torches' light falling on the floor below them, the near floor falling into the dark
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x] of TORCHES) {
    ctx.save();
    ctx.translate(x, WALL_Y + 22);
    ctx.scale(2.6, 0.5);
    glowFast(ctx, 0, 0, 60, '#ff8a3a', 0.18);
    ctx.restore();
  }
  ctx.restore();
  const ng = ctx.createLinearGradient(0, 320, 0, H);
  ng.addColorStop(0, rgba('#05030a', 0));
  ng.addColorStop(1, rgba('#05030a', 0.55));
  ctx.fillStyle = ng;
  ctx.fillRect(0, 320, W, H - 320);
  // the circle cut into the floor: its rings, the inner band of small runes, the big runes: grooves, dark, a lit lip on the far side
  const groove = (path: (c: Ctx) => void, wdt: number) => {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba('#05030a', 0.85);
    ctx.lineWidth = wdt;
    path(ctx);
    ctx.stroke();
    ctx.translate(0, 1.2);
    ctx.strokeStyle = rgba('#b08868', 0.22);
    ctx.lineWidth = wdt * 0.45;
    path(ctx);
    ctx.stroke();
    ctx.restore();
  };
  groove((c) => ringPath(c, RAD), 3.4);
  groove((c) => ringPath(c, RAD * 0.72), 2.2);
  groove(bandPath, 1.5);
  for (let i = 0; i < RUNES.length; i++) {
    groove((c) => {
      c.beginPath();
      rune(i, (pts) => pts.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))));
    }, 2.4);
  }
  // the outer ring: two grooves and a band of big runes, running out under the text
  groove((c) => nearArc(c, OUT[0]), 2.6);
  groove((c) => nearArc(c, OUT[1]), 3.4);
  OUT_RUNES.forEach((a, i) =>
    groove((c) => {
      c.beginPath();
      outerRune(i, a, (pts) => pts.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))));
    }, 4),
  );
  // the channels cut from the circle out towards us, wider as they come near; the stone cracked along them
  for (const a of CHANNELS) {
    channelPath(ctx, a);
    ctx.fillStyle = rgba('#05030a', 0.6);
    ctx.fill();
    ctx.save();
    ctx.translate(0, 1.5);
    ctx.strokeStyle = rgba('#b08868', 0.16);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    const pts = channelPts(a);
    const [ex, ey] = pts[6];
    crack(ctx, r, ex, ey, Math.atan2(pts[7][1] - pts[5][1], pts[7][0] - pts[5][0]) + (r() < 0.5 ? 0.9 : -0.9), 40 + r() * 30, { a: 0.55, w: 1.8 });
  }
  // the puddle in the near floor: dark, glossy, its far edge wet and lit, the chamber's dark mirrored in it
  ctx.save();
  puddlePath(ctx);
  // (darkest in its middle, feathered into the floor at its rim)
  const fg = ctx.createRadialGradient(PUDDLE.x, PUDDLE.y, PUDDLE.ry * 0.4, PUDDLE.x, PUDDLE.y, PUDDLE.rx * 1.1);
  fg.addColorStop(0, rgba('#0a0610', 0.4));
  fg.addColorStop(1, rgba('#0a0610', 0.06));
  ctx.fillStyle = fg;
  ctx.fill();
  ctx.clip();
  // (the vault's dark and the torches' haze mirrored: lighter at the far bank, darker towards us)
  const pg = ctx.createLinearGradient(0, PUDDLE.y - PUDDLE.ry, 0, PUDDLE.y + PUDDLE.ry);
  pg.addColorStop(0, rgba('#6a5058', 0.45));
  pg.addColorStop(0.5, rgba('#2a2028', 0.2));
  pg.addColorStop(1, rgba('#0a0608', 0));
  ctx.fillStyle = pg;
  ctx.fillRect(PUDDLE.x - PUDDLE.rx * 1.3, PUDDLE.y - PUDDLE.ry * 1.3, PUDDLE.rx * 2.6, PUDDLE.ry * 2.6);
  ctx.restore();
  ctx.save();
  ctx.translate(0, -1);
  puddlePath(ctx);
  ctx.strokeStyle = rgba('#c8a0a0', 0.14);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  // the candles at the corners: stubs of old wax standing in pools of it, drips down their sides
  for (const cd of CANDLES) {
    const [x, y] = ground(cd.X, cd.Z);
    const s = F / cd.Z;
    const cw = cd.w * s;
    const ch = cd.h * s;
    ctx.fillStyle = rgba('#d8c8a8', 0.5);
    ctx.beginPath();
    ctx.ellipse(x + cw * 0.3, y, cw * 1.5, cw * 0.4, 0, 0, TAU);
    ctx.fill();
    const g = ctx.createLinearGradient(x - cw / 2, 0, x + cw / 2, 0);
    g.addColorStop(0, '#5a4a3a');
    g.addColorStop(0.35, '#e8d8b8');
    g.addColorStop(1, '#4a3a2a');
    ctx.fillStyle = g;
    ctx.fillRect(x - cw / 2, y - ch, cw, ch);
    ctx.fillStyle = '#f4e8cc';
    ctx.beginPath();
    ctx.ellipse(x, y - ch, cw / 2, cw * 0.16, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#f4e8cc', 0.8);
    for (let d = 0; d < 2; d++) {
      const dx = x + (r() - 0.5) * cw * 0.7;
      ctx.beginPath();
      ctx.ellipse(dx, y - ch + ch * 0.2, cw * 0.09, ch * (0.15 + r() * 0.25), 0, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = '#1a1008';
    ctx.lineWidth = Math.max(0.8, cw * 0.06);
    ctx.beginPath();
    ctx.moveTo(x, y - ch);
    ctx.lineTo(x, y - ch - cw * 0.3);
    ctx.stroke();
  }
  // old wax and soot inside the ring: the rite has been done here before
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU;
    const [x, y] = onRing(a, RAD * (0.3 + r() * 0.5));
    ctx.fillStyle = rgba('#0a0608', 0.25);
    ctx.beginPath();
    ctx.ellipse(x, y, 10 + r() * 14, 3 + r() * 3, 0, 0, TAU);
    ctx.fill();
  }
}

// ——— the feet: the game's roster feet, lit by the circle in front of them and the torches behind ———

function lightOf(c: Cultist): FootLight {
  return {
    key: { from: [c.toward * (c.near ? 0.9 : 0.4), c.near ? -0.1 : 0.7], lit: '#ffc8b0', shade: '#5a4a78' },
    bounce: { col: '#ff4a3a', a: c.near ? 0.22 : 0.26, h: 0.45 },
    rims: [{ from: [-c.toward * 0.6, -0.8], col: '#ffb060', w: c.near ? 5 : 3, soft: 1.5, a: 0.7 }],
    // (its leg goes up inside the robe: gone above the hem)
    fade: [300, 250],
  };
}

const feet = C.map<string, LitFoot>();
const footKey = (i: number, st: 'rest' | 'stomp') => `${i}:${st}`;
function* footSteps(i: number, st: 'rest' | 'stomp'): Generator<void, LitFoot> {
  const k = footKey(i, st);
  const got = feet.get(k);
  if (got) return got;
  const c = CULT[i];
  // (the far four a little under a texel a unit: they're drawn small and in the circle's glow)
  const f = yield* litFootSteps(c.id, STANCES[st].pose, c.w, { leg: 50, light: lightOf(c), flip: c.toward < 0 && c.near, res: c.near ? 1 : 0.68 });
  feet.set(k, f);
  return f;
}
function footOf(i: number, st: 'rest' | 'stomp'): LitFoot {
  const g = footSteps(i, st);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** A foot's stamp at t: its lift (card units), its stance, the hem's flare (0…1), how long since it landed. */
function stamp(i: number, t: number): { lift: number; down: boolean; flare: number; since: number; bow: number } {
  const s = t - STAMP[i];
  const c = CULT[i];
  const up = sstep(-0.42, -0.12, s) * (1 - sstep(-0.08, 0, s));
  const bow = sstep(T.bow0, T.bow0 + 0.4, t) * (1 - sstep(T.bow1 - 0.35, T.bow1, t));
  return {
    lift: up * c.w * 0.32,
    down: s >= 0 && s < 0.28,
    flare: s >= -0.05 && s < 0.7 ? sat(1 - s / 0.7) * (s < 0 ? 0.3 : 1) : up * 0.25,
    since: s,
    bow,
  };
}

const tearsC = C.map<number, number[]>();
/** A robe's hem: how far each of its points hangs (a few frayed tears; worked out once a robe). */
function tearsOf(c: Cultist): number[] {
  let v = tearsC.get(c.rune);
  if (!v) {
    const r = rng(Math.round(c.rune * 1000));
    v = Array.from({ length: 25 }, (_, k) => (k % 3 === 1 ? 0.015 + r() * 0.04 : r() * 0.012));
    tearsC.set(c.rune, v);
  }
  return v;
}

/** A robe's shape for a foot whose sole is at `base`: the hem on the floor behind the foot (its back), the arch of its
 *  front hem over the instep, its top (faded into the dark), its half-widths at the top and the hem. */
function robeGeom(c: Cultist, base: number, flare: number) {
  const floorY = base - c.w * 0.05;
  const instep = base - c.w * (c.near ? 0.6 : 0.66);
  const top = floorY - c.w * (c.near ? 1.85 : 1.7);
  return { floorY, instep, top, hw: c.w * ((c.near ? 0.78 : 0.68) + flare * 0.14), tw: c.w * (c.near ? 0.22 : 0.18), aw: c.w * 0.56 };
}

/** The robe's colours across it, round like the body in it: dark at both edges, its own colour down the middle. */
function robeFill(ctx: Ctx, c: Cultist, x0: number, x1: number): CanvasGradient {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, mix(c.robe, '#000000', 0.8));
  g.addColorStop(0.3, mix(c.robe, '#4a2a3a', 0.1));
  g.addColorStop(0.5, mix(c.robe, '#6a5a60', 0.3));
  g.addColorStop(0.72, mix(c.robe, '#3a2030', 0.08));
  g.addColorStop(1, mix(c.robe, '#000000', 0.82));
  return g;
}

/** The hem's trim: a crimson band with gold rune-stitching along a path of points (the band's lower edge). */
function trim(ctx: Ctx, c: Cultist, pts: [number, number][], glow: number): void {
  const bw = c.w * 0.07;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = mix(c.robe, '#8a1a22', 0.65);
  ctx.lineWidth = bw;
  ctx.beginPath();
  pts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py - bw / 2) : ctx.moveTo(px, py - bw / 2)));
  ctx.stroke();
  // (the stitching: little gold marks along the band, catching the circle's light)
  ctx.strokeStyle = rgba(mix('#c8903a', '#ffb090', glow * 0.4), 0.55 + glow * 0.25);
  ctx.lineWidth = Math.max(0.7, c.w * 0.01);
  ctx.beginPath();
  for (let k = 1; k < pts.length - 1; k += 1) {
    const [px, py] = pts[k];
    const y = py - bw / 2;
    if (k % 2) {
      ctx.moveTo(px - bw * 0.25, y - bw * 0.3);
      ctx.lineTo(px + bw * 0.25, y + bw * 0.3);
    } else {
      ctx.moveTo(px, y - bw * 0.32);
      ctx.lineTo(px, y + bw * 0.32);
    }
  }
  ctx.stroke();
  ctx.strokeStyle = rgba('#d8a050', 0.4);
  ctx.lineWidth = Math.max(0.5, c.w * 0.006);
  ctx.beginPath();
  pts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py - bw) : ctx.moveTo(px, py - bw)));
  ctx.stroke();
  ctx.restore();
}

/**
 * A robe's back (drawn behind the foot): a long hooded-cult robe falling out of the dark, widening as it falls to a hem
 * that lies on the floor either side of the foot, a crimson trim on it; the folds fanning out down it; its front opening
 * edged in the same trim, the rope girdle's end hanging down it. Round like the body in it; the circle's red light up
 * from the floor and along the edge facing it, the torches' rim down the far edge. `flare` swings the hem out as the
 * foot stamps; `bow` leans it in.
 */
function robeBody(ctx: Ctx, c: Cultist, x: number, base: number, flare: number, glow: number, bow: number): void {
  const { floorY, instep, top, tw, hw, aw } = robeGeom(c, base, flare);
  const lean = bow * c.toward * c.w * 0.16;
  const lx = (y: number) => lean * sat((floorY - y) / (floorY - top));
  const tears = tearsOf(c);
  const n = tears.length - 1;
  // the hem: a wave of folds lying on the floor beside the foot, lifted in an arch over it (the toes stepping out)
  const hemAt = (u: number): [number, number] => {
    const k = Math.round(u * n);
    const hx = x - hw + u * hw * 2;
    const v = (hx - x) / aw;
    const arch = Math.abs(v) < 1 ? Math.pow(Math.cos((v * Math.PI) / 2), 0.35) : 0;
    const fold = Math.sin(u * Math.PI * 9) * c.w * 0.014;
    return [hx, floorY + tears[k] * c.w * (1 - arch) + fold - (floorY - instep) * arch - flare * c.w * 0.05 * (1 - arch)];
  };
  const HN = 40;
  const hem: [number, number][] = [];
  for (let k = 0; k <= HN; k++) hem.push(hemAt(k / HN));
  const side = (s: number) => {
    // (an A-line: from the shoulders' width at the top out to the hem, fuller low down)
    const pts: [number, number][] = [];
    for (let k = 0; k <= 8; k++) {
      const v = k / 8;
      const y = top + (floorY - top) * v;
      pts.push([x + s * (tw + (hw - tw) * Math.pow(v, 1.5)) + lx(y), y]);
    }
    return pts;
  };
  const left = side(-1);
  const right = side(1);
  // its shadow on the foot under the arch
  ctx.save();
  ctx.translate(0, c.w * 0.07);
  ctx.beginPath();
  hem.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.lineTo(x + hw, instep - c.w * 0.2);
  ctx.lineTo(x - hw, instep - c.w * 0.2);
  ctx.closePath();
  ctx.fillStyle = rgba('#0a0408', 0.35);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  left.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  hem.forEach(([px, py]) => ctx.lineTo(px, py));
  for (let k = right.length - 1; k >= 0; k--) ctx.lineTo(...right[k]);
  ctx.closePath();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = robeFill(ctx, c, x - hw, x + hw);
  ctx.fillRect(x - hw - 10, top - 2, hw * 2 + 20, floorY - top + c.w * 0.2);
  // the folds: fanning out from the top down to the hem, bending out round the arch; a dark crease, a lit ridge
  for (let k = -6; k <= 6; k++) {
    const u = (k + 6.5) / 13;
    const xt = x + (k / 6.5) * tw * 0.9 + lx(top);
    const [xb, yb] = hemAt(u);
    const xm = (xt + xb) / 2 + Math.sin(k * 1.7) * c.w * 0.03 + lx((top + floorY) / 2);
    const ym = (top + yb) / 2;
    ctx.lineWidth = c.w * 0.05;
    ctx.strokeStyle = rgba('#000000', 0.3);
    ctx.beginPath();
    ctx.moveTo(xt, top);
    ctx.quadraticCurveTo(xm, ym, xb, yb + 4);
    ctx.stroke();
    // (the ridges facing the circle catch its red light, the far ones the torches' warm grey)
    const facing = sat(0.5 + (c.toward * k) / 12);
    ctx.lineWidth = c.w * 0.02;
    ctx.strokeStyle = rgba(mix('#c8a8a0', '#ff6a4a', facing), 0.1 + facing * (0.1 + glow * 0.18));
    ctx.beginPath();
    ctx.moveTo(xt + c.toward * c.w * 0.03, top);
    ctx.quadraticCurveTo(xm + c.toward * c.w * 0.04, ym, xb + c.toward * c.w * 0.035, yb + 4);
    ctx.stroke();
  }
  // the front opening: one panel lapped over the other down to the arch, a shadow under its edge, its trim
  const ox = x + c.toward * c.w * 0.12;
  const oxAt = (y: number) => ox + lx(y);
  const oy1 = instep - c.w * 0.02;
  ctx.strokeStyle = rgba('#000000', 0.45);
  ctx.lineWidth = c.w * 0.06;
  ctx.beginPath();
  ctx.moveTo(oxAt(top) + c.toward * c.w * 0.03, top);
  ctx.lineTo(oxAt(oy1) + c.toward * c.w * 0.03, oy1);
  ctx.stroke();
  ctx.strokeStyle = mix(c.robe, '#8a1a22', 0.6);
  ctx.lineWidth = c.w * 0.05;
  ctx.beginPath();
  ctx.moveTo(oxAt(top), top);
  ctx.lineTo(oxAt(oy1), oy1);
  ctx.stroke();
  ctx.strokeStyle = rgba('#c8903a', 0.4);
  ctx.lineWidth = Math.max(0.6, c.w * 0.008);
  ctx.setLineDash([c.w * 0.03, c.w * 0.025]);
  ctx.stroke();
  ctx.setLineDash([]);
  // the cult's sigil embroidered on its breast: the circle and its slice in crimson and gold thread, catching the light
  {
    const sy = top + (floorY - top) * 0.6;
    const sx = x - c.toward * c.w * 0.1 + lx(sy);
    const sr = c.w * 0.12;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = mix(c.robe, '#8a1a22', 0.75);
    ctx.lineWidth = c.w * 0.03;
    ctx.beginPath();
    ctx.arc(0, 0, sr, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba(mix('#c8903a', '#ff8a6a', glow * 0.6), 0.5 + glow * 0.4);
    ctx.lineWidth = Math.max(0.7, c.w * 0.012);
    ctx.beginPath();
    ctx.arc(0, 0, sr, 0, TAU);
    // (the cult's sign: a slice, point down, its crust across the top, three rounds of pepperoni)
    ctx.moveTo(-sr * 0.62, -sr * 0.42);
    ctx.quadraticCurveTo(0, -sr * 0.62, sr * 0.62, -sr * 0.42);
    ctx.lineTo(0, sr * 0.72);
    ctx.closePath();
    ctx.moveTo(-sr * 0.58, -sr * 0.3);
    ctx.quadraticCurveTo(0, -sr * 0.48, sr * 0.58, -sr * 0.3);
    for (const [px, py] of [
      [-0.18, -0.12],
      [0.2, -0.08],
      [0.01, 0.26],
    ]) {
      ctx.moveTo(px * sr + sr * 0.09, py * sr);
      ctx.arc(px * sr, py * sr, sr * 0.09, 0, TAU);
    }
    ctx.stroke();
    ctx.restore();
  }
  // the circle's light: up the robe from the floor and under the arch, and along the edge that faces it
  ctx.globalCompositeOperation = 'lighter';
  const vg = ctx.createLinearGradient(0, floorY - c.w * 1.0, 0, floorY);
  vg.addColorStop(0, rgba('#ff2a2a', 0));
  vg.addColorStop(1, rgba('#ff3a2a', 0.06 + glow * 0.18));
  ctx.fillStyle = vg;
  ctx.fillRect(x - hw - 10, floorY - c.w * 1.0, hw * 2 + 20, c.w * 1.1);
  const ex = x + c.toward * hw;
  const sg = ctx.createLinearGradient(ex, 0, ex - c.toward * hw * 0.9, 0);
  sg.addColorStop(0, rgba('#ff4a3a', 0.05 + glow * 0.12));
  sg.addColorStop(1, rgba('#ff4a3a', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(x - hw - 10, top, hw * 2 + 20, floorY - top + 10);
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
  // the hem's trim, along the floor and up over the arch
  trim(ctx, c, hem, glow);
  ctx.strokeStyle = rgba('#ff8a6a', 0.2 + glow * 0.35);
  ctx.lineWidth = 1;
  ctx.beginPath();
  hem.forEach(([px, py], k) => (k ? ctx.lineTo(px, py + 0.4) : ctx.moveTo(px, py + 0.4)));
  ctx.stroke();
  // the torches' rim down the far edge
  ctx.strokeStyle = rgba('#ffb070', 0.3);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  (c.toward > 0 ? left : right).forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.stroke();
  // the girdle's rope end: down the front from the dark, a knot, a frayed end swinging with the stamp
  const gx = oxAt(top + (floorY - top) * 0.3) - c.toward * c.w * 0.08;
  const gy0 = top + (floorY - top) * 0.3;
  const gy1 = instep - c.w * 0.22;
  const sway = flare * c.toward * c.w * 0.08;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3a2416';
  ctx.lineWidth = c.w * 0.035;
  ctx.beginPath();
  ctx.moveTo(gx, gy0);
  ctx.quadraticCurveTo(gx + sway * 0.3, (gy0 + gy1) / 2, gx + sway, gy1);
  ctx.stroke();
  ctx.strokeStyle = rgba('#c8a070', 0.35);
  ctx.lineWidth = c.w * 0.01;
  ctx.stroke();
  ctx.fillStyle = '#4a3020';
  ctx.beginPath();
  ctx.ellipse(gx + sway, gy1, c.w * 0.03, c.w * 0.035, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

const scratch = C.slot<[HTMLCanvasElement, Ctx]>();
/** A robe's back (robeBody) painted on a scratch canvas at the scale the card is drawn at, its top faded out into the
 *  dark of the chamber, and laid in. */
function robe(ctx: Ctx, c: Cultist, x: number, base: number, flare: number, glow: number, bow: number): void {
  const { floorY, top } = robeGeom(c, base, flare);
  const bx = x - c.w * 1.05;
  const bw = c.w * 2.1;
  const bh = floorY - top + c.w * 0.12;
  const k = Math.abs(ctx.getTransform().a) || 1;
  const pw = Math.ceil(bw * k);
  const ph = Math.ceil(bh * k);
  if (!scratch.v || scratch.v[0].width < pw || scratch.v[0].height < ph) scratch.v = makeCanvas(Math.max(pw, scratch.v?.[0].width ?? 0), Math.max(ph, scratch.v?.[0].height ?? 0));
  const [sc, sx] = scratch.v;
  sx.setTransform(1, 0, 0, 1, 0, 0);
  sx.clearRect(0, 0, pw + 1, ph + 1);
  sx.setTransform(k, 0, 0, k, -bx * k, -top * k);
  robeBody(sx, c, x, base, flare, glow, bow);
  // (up into the dark: the top fades out)
  sx.globalCompositeOperation = 'destination-out';
  const g = sx.createLinearGradient(0, top, 0, top + (floorY - top) * (c.near ? 0.62 : 0.78));
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = g;
  sx.fillRect(bx, top, bw, (floorY - top) * (c.near ? 0.62 : 0.78));
  sx.globalCompositeOperation = 'source-over';
  ctx.drawImage(sc, 0, 0, pw, ph, bx, top, pw / k, ph / k);
}
/** One of the cult at t: its foot (lifted, stamping, bowing) under its robe, the dust its stamp throws up. */
function cultist(ctx: Ctx, i: number, t: number, glow: number): void {
  const c = CULT[i];
  const s = stamp(i, t);
  const f = footOf(i, s.down ? 'stomp' : 'rest');
  const st = s.down ? STANCES.stomp : STANCES.rest;
  const squash = s.down ? 1 - sat(s.since / 0.28) : 0;
  const y = c.y - s.lift + s.bow * c.w * 0.07;
  groundShadow(ctx, c.x + c.w * 0.04, c.y + 2, c.w * (0.95 - s.lift / c.w), c.w * 0.12, 0.7);
  drawLitFoot(ctx, f, { tilt: s.bow * c.toward * 0.14, sx: 1 + (st.sx - 1) * squash, sy: 1 + (st.sy - 1) * squash, lift: 0 }, c.x, y, c.w);
  // the circle's light on its toes and the side that faces it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(c.x + c.toward * c.w * 0.22, y - c.w * 0.16);
  ctx.scale(1, 0.7);
  glowFast(ctx, 0, 0, c.w * 0.55, '#ff2a3a', 0.04 + 0.1 * glow);
  ctx.restore();
  // the robe over it, falling to the floor beside the foot, its hem lifted in an arch over the instep
  robe(ctx, c, c.x, y, s.flare, glow, s.bow);
  // the stamp's dust, puffed out sideways along the floor, and its shock running out round the foot
  if (s.since >= 0 && s.since < 0.7) {
    const k = s.since / 0.7;
    ctx.save();
    ctx.strokeStyle = rgba('#ff8a6a', 0.45 * (1 - k));
    ctx.lineWidth = 2 * (1 - k) + 0.5;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.w * (0.45 + k * 0.6), c.w * (0.06 + k * 0.08), 0, 0, TAU);
    ctx.stroke();
    for (const side of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const dx = side * c.w * (0.35 + k * (0.35 + j * 0.12));
        ctx.fillStyle = rgba('#8a6a6a', 0.28 * (1 - k));
        ctx.beginPath();
        ctx.ellipse(c.x + dx, c.y - c.w * (0.02 + j * 0.03 + k * 0.05), c.w * (0.08 + k * 0.1), c.w * (0.04 + k * 0.04), 0, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

// ——— the circle alight ———

/** The runes and the ring burning: each foot's two runes from its stamp, the ring and the inner band once it closes; the
 *  floor round it lit red. */
function circleLit(ctx: Ctx, t: number, k: number): void {
  if (k <= 0.01) return;
  const fl = 0.85 + 0.15 * Math.sin(t * w(17)) * Math.sin(t * w(7));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // the light on the floor round it
  ctx.save();
  ctx.translate(PX, PY + 12);
  ctx.scale(1, 0.24);
  glowFast(ctx, 0, 0, 290, '#ff2a2a', 0.26 * k * fl);
  ctx.restore();
  const closed = sstep(T.closed - 0.15, T.closed + 0.1, t) * (1 - sstep(T.dark0, T.dark1, t));
  const line = (path: (c: Ctx) => void, wdt: number, a: number) => {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba('#ff3a3a', 0.35 * a);
    ctx.lineWidth = wdt * 3.2;
    path(ctx);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffb0a0', 0.85 * a);
    ctx.lineWidth = wdt;
    path(ctx);
    ctx.stroke();
  };
  if (closed > 0) {
    line((c) => ringPath(c, RAD), 2.2, closed * fl);
    line((c) => ringPath(c, RAD * 0.72), 1.5, closed * fl * 0.8);
    line(bandPath, 1.2, closed * fl * 0.8);
  }
  for (let i = 0; i < RUNES.length; i++) {
    const s = t - STAMP[Math.floor(i / 2)];
    if (s < 0) continue;
    const a = sat(s / 0.12) * (1 + 0.6 * Math.max(0, 1 - s / 0.4)) * (1 - sstep(T.dark0, T.dark1, t)) * fl;
    const [x, y] = onRing(RUNES[i], RAD * 0.9);
    // its pool of light on the floor, and the flare as it lights
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.8, 0.45);
    glowFast(ctx, 0, 0, 40, '#ff2a1a', 0.55 * a);
    ctx.restore();
    glowFast(ctx, x, y, 26, '#ff5a3a', 0.45 * a);
    const fresh = Math.max(0, 1 - s / 0.4);
    if (fresh > 0) glowFast(ctx, x, y - 10, 60, '#ffb08a', 0.6 * fresh * fresh);
    line((c) => {
      c.beginPath();
      rune(i, (pts) => pts.forEach(([px, py], j) => (j ? c.lineTo(px, py) : c.moveTo(px, py))));
    }, 2.4, Math.min(1, a));
  }
  ctx.restore();
}

/** The floor beyond the circle alight: its light running out down the channels towards us (a pulse down each as a foot
 *  stamps), the outer runes kindling when the ring closes, the cracks glowing, the candles burning. */
function floorLit(ctx: Ctx, t: number, k: number): void {
  const fl = 0.85 + 0.15 * Math.sin(t * w(17)) * Math.sin(t * w(7));
  const closed = sstep(T.closed - 0.15, T.closed + 0.3, t) * (1 - sstep(T.dark0, T.dark1, t));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // the circle's light pooling on the flagstones round it and spilling out over the near floor; a smoulder left in the
  // stone between rites
  const ember = 0.16 * (0.8 + 0.2 * Math.sin(t * w(2)));
  const kk = Math.max(k, ember);
  ctx.save();
  ctx.translate(PX, PY + 40);
  ctx.scale(1.6, 0.4);
  glowFast(ctx, 0, 0, 230, '#ff3a1a', 0.2 * kk * fl);
  ctx.restore();
  ctx.save();
  ctx.translate(PX, PY + 130);
  ctx.scale(1.5, 0.45);
  glowFast(ctx, 0, 0, 300, '#ff2a1a', 0.1 * kk * fl);
  ctx.restore();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // the channels: lit from the ring outwards as the circle burns, the light thinning as it runs out; a pulse running
  // down each after every stamp
  const reach = sat(Math.max(kk, k * 1.4));
  for (const [ci, a] of CHANNELS.entries()) {
    const pts = channelPts(a);
    const [x0, y0] = pts[0];
    const [x1, y1] = pts[10];
    if (reach > 0.02) {
      const lit = 0.5 * kk + 0.4 * closed;
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, rgba('#ff6a4a', 0.9 * lit * fl));
      g.addColorStop(Math.max(0.01, reach * 0.45), rgba('#ff3a2a', 0.45 * lit * fl));
      g.addColorStop(reach, rgba('#ff2a1a', 0));
      ctx.fillStyle = g;
      channelPath(ctx, a, reach);
      ctx.fill();
    }
    for (const st of STAMP) {
      const p = (t - st - (ci % 3) * 0.05) / 0.7;
      if (p <= 0 || p >= 1) continue;
      const e = 1 - (1 - p) * (1 - p);
      const x = x0 + (x1 - x0) * e;
      const y = y0 + (y1 - y0) * e;
      const s = 0.6 + e * 2.2;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(0.5, 1);
      glowFast(ctx, 0, 0, 18 * s, '#ff5a3a', 0.6 * (1 - p) * fl);
      ctx.restore();
    }
  }
  // the outer runes and the band, kindling once the ring closes
  if (closed > 0.01) {
    ctx.strokeStyle = rgba('#ff3a2a', 0.3 * closed * fl);
    ctx.lineWidth = 5;
    nearArc(ctx, OUT[0]);
    ctx.stroke();
    nearArc(ctx, OUT[1]);
    ctx.stroke();
    for (const [i, a] of OUT_RUNES.entries()) {
      const on = sat((t - T.closed - i * 0.06) / 0.2) * closed * fl;
      if (on < 0.02) continue;
      ctx.strokeStyle = rgba('#ff3a2a', 0.4 * on);
      ctx.lineWidth = 9;
      ctx.beginPath();
      outerRune(i, a, (pts) => pts.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))));
      ctx.stroke();
      ctx.strokeStyle = rgba('#ffb0a0', 0.75 * on);
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
  }
  ctx.restore();
  // the puddle mirrors the circle's glow (stretched up and down, as still water does), and shivers with each stamp
  ctx.save();
  puddlePath(ctx);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  ctx.save();
  ctx.translate(PX + 6, PUDDLE.y - 4);
  ctx.scale(0.9, 0.22);
  glowFast(ctx, 0, 0, 130, '#ff3a2a', (0.6 * kk + 0.35 * closed) * fl);
  ctx.restore();
  // (the candles' flames mirrored as short streaks at the pool's ends)
  for (const sx of [PUDDLE.x - PUDDLE.rx * 0.85, PUDDLE.x + PUDDLE.rx * 0.85]) {
    ctx.save();
    ctx.translate(sx, PUDDLE.y - 2);
    ctx.scale(0.25, 1);
    glowFast(ctx, 0, 0, 22, '#ffb060', 0.3 * fl);
    ctx.restore();
  }
  ctx.lineWidth = 1;
  for (const [i, st] of STAMP.entries()) {
    const p = (t - st - 0.15) / 1.4;
    if (p <= 0 || p >= 1) continue;
    const x = PUDDLE.x + (i - 2.5) * 30;
    ctx.strokeStyle = rgba('#ffb090', 0.35 * (1 - p));
    ctx.beginPath();
    ctx.ellipse(x, PUDDLE.y, 6 + p * 70, 1.5 + p * 12, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  // the candles: each flame its own flicker, its small pool of light
  for (const [i, cd] of CANDLES.entries()) {
    const { x, y, s } = candleAt(cd);
    const f = 0.8 + 0.2 * Math.sin(t * w(13 + i * 3) + i) * Math.sin(t * w(5 + i) + i * 2);
    const fh = cd.w * s * 1.5 * f;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y - fh * 0.4, fh * 3.2, '#ff9a3a', 0.22 * f);
    ctx.restore();
    const sway = Math.sin(t * w(3 + i)) * fh * 0.12;
    ctx.fillStyle = rgba('#ffd890', 0.95);
    ctx.beginPath();
    ctx.moveTo(x - fh * 0.22, y - cd.w * s * 0.25);
    ctx.quadraticCurveTo(x - fh * 0.3, y - fh * 0.5, x + sway, y - fh);
    ctx.quadraticCurveTo(x + fh * 0.3, y - fh * 0.5, x + fh * 0.22, y - cd.w * s * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba('#fffaf0', 0.9);
    ctx.beginPath();
    ctx.ellipse(x, y - fh * 0.3, fh * 0.09, fh * 0.2, 0, 0, TAU);
    ctx.fill();
  }
}

/** The blade of light sweeping once round the circle, like a clock hand: a white-hot edge from the middle to the
 *  ring, a red wake fanning out behind it over the floor, sparks where it meets the ring. */
function sweep(ctx: Ctx, t: number): void {
  const p = sat((t - T.sweep0) / (T.sweep1 - T.sweep0));
  if (p <= 0 || p >= 1) return;
  const e = p * p * (3 - 2 * p);
  const a0 = -Math.PI / 2 + e * TAU;
  const env = Math.sin(p * Math.PI) ** 0.35;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // the wake: thin sectors fading back from the edge
  const n = 14;
  for (let k = n; k >= 1; k--) {
    const b0 = a0 - (k / n) * 1.1;
    const b1 = a0 - ((k - 1) / n) * 1.1;
    ctx.fillStyle = rgba('#ff2a2a', 0.16 * (1 - k / n) * env);
    ctx.beginPath();
    ctx.moveTo(PX, PY);
    for (let j = 0; j <= 3; j++) {
      const [x, y] = onRing(b0 + ((b1 - b0) * j) / 3, RAD * 0.98);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  // the edge
  const [x, y] = onRing(a0, RAD * 0.98);
  const g = ctx.createLinearGradient(PX, PY, x, y);
  g.addColorStop(0, rgba('#ffd0c0', 0.2 * env));
  g.addColorStop(1, rgba('#fff4ee', env));
  ctx.strokeStyle = rgba('#ff3a2a', 0.5 * env);
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(PX, PY);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.strokeStyle = g;
  ctx.lineWidth = 3;
  ctx.stroke();
  glowFast(ctx, x, y, 34, '#ff6a4a', 0.8 * env);
  glowFast(ctx, x, y, 12, '#fff0e0', 0.9 * env);
  ctx.restore();
}

// ——— the pizza: a whole pie, cut down to one slice, grown back ———

/** The slices: eight wedges round the pie (radians from the right, clockwise, on its own circle); the one left after
 *  the cut points at us. */
const SLICES = Array.from({ length: 8 }, (_, i) => [Math.PI / 2 - Math.PI / 8 + (i * Math.PI) / 4, Math.PI / 2 + Math.PI / 8 + (i * Math.PI) / 4] as [number, number]);
/** The order they grow back in (round from the one that was left). */
const REGROW = [0, 2, 7, 3, 6, 4, 5];
/** The slice the cut leaves: the one pointing down and to the left, so it reads as a slice. */
const KEEP = 1;

const pie = C.slot<{ c: HTMLCanvasElement; ox: number; oy: number }>();
/** The pie as a solid, painted once at a texel a unit. */
function pieImg(): { c: HTMLCanvasElement; ox: number; oy: number } {
  if (!pie.v) {
    const pw = Math.ceil(PIE_W + 8);
    const ph = Math.ceil(PIE_W * PIE_SQ + PIE_W * 0.1 + 8);
    const [c, x] = makeCanvas(pw, ph);
    pizzaSolid(x, PIE_ID, pw / 2, PIE_W * PIE_SQ * 0.5 + 3, PIE_W, PIE_SQ, { thick: 0.07, under: '#ff3a2a', underA: 0.35 });
    pie.v = { c, ox: pw / 2, oy: PIE_W * PIE_SQ * 0.5 + 3 };
  }
  return pie.v;
}

/** A wedge of the pie (and the crust's side under it) as a clip path, at the pie's place. */
function wedge(c: Ctx, [a0, a1]: [number, number], grow = 1): void {
  const rx = PIE_W * 0.56 * grow;
  const ry = PIE_W * PIE_SQ * 0.56 * grow;
  c.moveTo(PX, PY);
  for (let k = 0; k <= 8; k++) {
    const a = a0 + ((a1 - a0) * k) / 8;
    c.lineTo(PX + Math.cos(a) * rx, PY + Math.sin(a) * ry + (Math.sin(a) > 0 ? PIE_W * 0.08 : 0));
  }
  c.closePath();
}

const ghostC = C.slot<HTMLCanvasElement>();
/** The ghost: the pie's top in the circle's light (its pepperoni and cheese still plain to see, gone violet-red),
 *  translucent at its middle, its crust's rim burning (painted once). */
function ghostImg(): HTMLCanvasElement {
  if (!ghostC.v) {
    const S = 280;
    const R0 = S / 2 - 16;
    const [c, x] = makeCanvas(S, S);
    x.drawImage(reliefTop(PIE_ID), 6, 6, S - 12, S - 12);
    // (its colours gone to the circle's, its light and dark kept)
    x.globalCompositeOperation = 'color';
    x.fillStyle = rgba('#d0306a', 0.9);
    x.fillRect(0, 0, S, S);
    x.globalCompositeOperation = 'screen';
    x.fillStyle = rgba('#5a1a3a', 0.6);
    x.fillRect(0, 0, S, S);
    x.globalCompositeOperation = 'destination-in';
    x.beginPath();
    x.arc(S / 2, S / 2, R0 + 6, 0, TAU);
    x.fill();
    // (clearer at its middle: a ghost)
    x.globalCompositeOperation = 'destination-out';
    const mg = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, R0);
    mg.addColorStop(0, 'rgba(0,0,0,0.45)');
    mg.addColorStop(0.75, 'rgba(0,0,0,0.15)');
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = mg;
    x.fillRect(0, 0, S, S);
    x.globalCompositeOperation = 'source-over';
    // its crust's rim, burning: a hot core in a red halo
    x.strokeStyle = rgba('#ff2a4a', 0.55);
    x.lineWidth = 16;
    x.beginPath();
    x.arc(S / 2, S / 2, R0, 0, TAU);
    x.stroke();
    x.strokeStyle = rgba('#ffd8d0', 0.95);
    x.lineWidth = 4;
    x.stroke();
    // its slices' cuts, lines of light
    x.strokeStyle = rgba('#ffc8c8', 0.5);
    x.lineWidth = 2.2;
    for (const [a0] of SLICES) {
      x.beginPath();
      x.moveTo(S / 2, S / 2);
      x.lineTo(S / 2 + Math.cos(a0) * R0, S / 2 + Math.sin(a0) * R0);
      x.stroke();
    }
    ghostC.v = c;
  }
  return ghostC.v;
}

/** The pizza at t: whole; the seven slices charring and crumbling as the blade passes; the one left; the slices
 *  growing back in the circle's light; its glow fading as the light dies. */
function pizza(ctx: Ctx, t: number, k: number): void {
  const im = pieImg();
  const cutAt = (i: number) => {
    // (the blade passes each slice's middle in turn, from the top round clockwise)
    const mid = (SLICES[i][0] + SLICES[i][1]) / 2;
    const a = (((mid + Math.PI / 2) % TAU) + TAU) % TAU;
    return T.sweep0 + (a / TAU) * (T.sweep1 - T.sweep0);
  };
  groundShadow(ctx, PX + 4, PY + PIE_W * PIE_SQ * 0.32, PIE_W * 0.52, PIE_W * PIE_SQ * 0.32, 0.55);
  const regrow = (i: number) => {
    const j = REGROW.indexOf(i);
    const t0 = T.grow0 + (j / REGROW.length) * (T.grow1 - T.grow0);
    return sat((t - t0) / 0.14);
  };
  for (let i = 0; i < 8; i++) {
    let a = 1;
    let g = 1;
    let char = 0;
    let lightUp = 0;
    let ox = 0;
    let oy = 0;
    if (i !== KEEP) {
      const tc = cutAt(i);
      // cut: charring, then gone; regrown later
      const gone = sstep(tc + 0.05, tc + 0.45, t);
      char = sstep(tc - 0.02, tc + 0.2, t);
      const back = regrow(i);
      if (t < T.grow0 - 0.01) {
        a = 1 - gone;
        // (thrown a little out from the middle as it goes)
        const mid = (SLICES[i][0] + SLICES[i][1]) / 2;
        ox = Math.cos(mid) * PIE_W * 0.14 * gone;
        oy = Math.sin(mid) * PIE_W * PIE_SQ * 0.14 * gone;
      } else {
        a = Math.min(1, back * 2);
        // (it pops in: past its size and back)
        g = back < 1 ? 0.55 + (0.55 * Math.sin(back * Math.PI * 0.62)) / Math.sin(Math.PI * 0.62) : 1;
        char = 0;
        lightUp = (back + Math.sin(back * Math.PI) * 1.6) * (1 - sstep(T.dark0, T.dark1, t));
      }
    }
    if (a <= 0.01) continue;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.globalAlpha = a;
    ctx.beginPath();
    wedge(ctx, SLICES[i], g);
    ctx.clip();
    ctx.translate(PX, PY);
    ctx.scale(g, g);
    ctx.drawImage(im.c, -im.ox, -im.oy);
    ctx.restore();
    if (char > 0 || lightUp > 0) {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.beginPath();
      wedge(ctx, SLICES[i], g);
      ctx.clip();
      if (char > 0) {
        ctx.fillStyle = rgba('#1a0604', 0.7 * char * a);
        ctx.fillRect(PX - PIE_W, PY - PIE_W, PIE_W * 2, PIE_W * 2);
      }
      if (lightUp > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rgba('#ff3a5a', 0.22 * Math.min(1.6, lightUp));
        ctx.fillRect(PX - PIE_W, PY - PIE_W, PIE_W * 2, PIE_W * 2);
      }
      ctx.restore();
    }
  }
  // the slice that's left, lit up as it's all that's left, until the ghost comes down into it
  const alone = sstep(T.sweep1 - 0.1, T.sweep1 + 0.25, t) * (1 - sstep(T.settle1 - 0.2, T.grow0 + 0.2, t));
  if (alone > 0) {
    const mid = (SLICES[KEEP][0] + SLICES[KEEP][1]) / 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, PX + Math.cos(mid) * PIE_W * 0.22, PY + Math.sin(mid) * PIE_W * PIE_SQ * 0.22, PIE_W * 0.3, '#ff6a4a', 0.35 * alone);
    ctx.beginPath();
    wedge(ctx, SLICES[KEEP], 1);
    ctx.clip();
    ctx.fillStyle = rgba('#ff7a5a', 0.16 * alone);
    ctx.fillRect(PX - PIE_W, PY - PIE_W, PIE_W * 2, PIE_W * 2);
    ctx.restore();
  }
  // the slice that's left, and later the whole pie, in the circle's light: a rim along the crust, a glow under it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(PX, PY);
  ctx.scale(1, PIE_SQ);
  glowFast(ctx, 0, 6, PIE_W * 0.62, '#ff2a3a', 0.2 * k);
  ctx.restore();
}

interface Ember {
  t0: number;
  dur: number;
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  arc: number;
}
const embersC = C.slot<Ember[]>();
/** The cut's sparks, worked out once: each charred slice's nine, where they start, the rune each flies to, when. */
function emberList(): Ember[] {
  if (!embersC.v) {
    const r = rng(5);
    const out: Ember[] = [];
    for (let i = 0; i < 8; i++) {
      if (i === KEEP) continue;
      const mid = (SLICES[i][0] + SLICES[i][1]) / 2;
      const a = (((mid + Math.PI / 2) % TAU) + TAU) % TAU;
      const tc = T.sweep0 + (a / TAU) * (T.sweep1 - T.sweep0);
      for (let j = 0; j < 9; j++) {
        const t0 = tc + 0.1 + r() * 0.3;
        const dur = 0.7 + r() * 0.4;
        const u0 = 0.2 + r() * 0.35;
        // (to the rune nearest the slice's way out)
        const [ex, ey] = onRing(mid + (r() - 0.5) * 0.4, RAD * 0.9);
        out.push({ t0, dur, sx: PX + Math.cos(mid) * PIE_W * u0, sy: PY + Math.sin(mid) * PIE_W * PIE_SQ * u0, ex, ey, arc: 14 + r() * 18 });
      }
    }
    embersC.v = out;
  }
  return embersC.v;
}

/** The cut's embers: each charred slice breaking into sparks drawn down to the runes round the ring. */
function embers(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const m of emberList()) {
    const p = (t - m.t0) / m.dur;
    if (p <= 0 || p >= 1) continue;
    const e = p * p * (3 - 2 * p);
    const x = m.sx + (m.ex - m.sx) * e;
    const y = m.sy + (m.ey - m.sy) * e - Math.sin(p * Math.PI) * m.arc;
    const al = Math.sin(p * Math.PI);
    glowFast(ctx, x, y, 7, '#ff5a2a', 0.45 * al);
    ctx.fillStyle = rgba('#ffe0a0', 0.9 * al);
    ctx.beginPath();
    ctx.arc(x, y, 1.3, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The ghost of the pizza: rising out of the circle on a pillar of light, turning once round as it hangs over it (its
 *  face narrowing to its edge and back), then settling, easing in, down into the slice. */
function ghost(ctx: Ctx, t: number): void {
  if (t < T.ghost0 || t > T.settle1) return;
  const rise = sstep(T.ghost0, T.ghostTop, t);
  const q = sat((t - T.settle0) / (T.settle1 - T.settle0));
  const settle = 1 - (1 - q) ** 3;
  const a = sat((t - T.ghost0) / 0.35) * (1 - sstep(T.settle1 - 0.25, T.settle1, t));
  const gy = 132;
  const y = PY + (gy - PY) * rise + (PY - gy) * settle;
  const wd = 120 + 130 * rise - 130 * settle;
  const sq = 0.36 + 0.14 * rise * (1 - settle);
  // (the turn: once round, about its upright axis, while it hangs)
  const turn = sstep(T.ghostTop - 0.25, T.settle0 + 0.1, t);
  const sx = 0.2 + 0.8 * Math.abs(Math.cos(turn * Math.PI));
  const img = ghostImg();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // the pillar of light it rides up on, and its glow
  const pg = ctx.createLinearGradient(0, y, 0, PY);
  pg.addColorStop(0, rgba('#ff3a4a', 0.04 * a));
  pg.addColorStop(1, rgba('#ff3a4a', 0.22 * a * (1 - settle)));
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.moveTo(PX - wd * 0.32 * sx, y);
  ctx.lineTo(PX + wd * 0.32 * sx, y);
  ctx.lineTo(PX + PIE_W * 0.42, PY);
  ctx.lineTo(PX - PIE_W * 0.42, PY);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(PX, y);
  ctx.scale(sx, sq);
  glowFast(ctx, 0, 0, wd * 0.62, '#ff2a5a', 0.3 * a);
  ctx.restore();
  ctx.restore();
  // a ring of light on the circle under it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ff5a6a', 0.4 * a * (1 - settle));
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(PX, PY + 6, wd * 0.42 * sx, wd * 0.42 * sx * 0.24, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(PX, y);
  ctx.scale(sx, sq);
  ctx.globalAlpha = a * 0.7;
  ctx.drawImage(img, -wd / 2, -wd / 2, wd, wd);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a * 0.4;
  ctx.drawImage(img, -wd / 2, -wd / 2, wd, wd);
  // (a highlight running round its rim as it turns)
  ctx.globalAlpha = a;
  ctx.strokeStyle = rgba('#fff0f4', 0.8);
  ctx.lineWidth = 5 / Math.max(0.3, sq);
  const ha = -Math.PI * 0.75 + turn * TAU;
  ctx.beginPath();
  ctx.arc(0, 0, (wd / 2) * (124 / 140), ha, ha + 0.7);
  ctx.stroke();
  ctx.restore();
}

/** The dome: a thin shell of the circle's light closing over the pie, runes turning round its foot. */
function dome(ctx: Ctx, t: number): void {
  const up = sstep(T.dome0, T.dome1, t);
  const a = up * (1 - sstep(T.dark0, T.dark1 - 0.1, t));
  if (a <= 0.01) return;
  const rx = PIE_W * 0.66;
  const ry = PIE_W * PIE_SQ * 0.66;
  const hgt = PIE_W * 0.55 * up;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const shell = (c: Ctx) => {
    c.beginPath();
    c.ellipse(PX, PY + 4, rx, ry, 0, 0, Math.PI);
    c.ellipse(PX, PY + 4, rx, hgt + ry, 0, Math.PI, TAU);
  };
  const g = ctx.createLinearGradient(0, PY - hgt, 0, PY + ry);
  g.addColorStop(0, rgba('#ff7a8a', 0.07 * a));
  g.addColorStop(1, rgba('#ff3a4a', 0.26 * a));
  ctx.fillStyle = g;
  shell(ctx);
  ctx.fill();
  // its edge, brightest where we see through the most of it
  for (const [lw, col, al] of [
    [7, '#ff3a5a', 0.3],
    [2, '#ffd0d8', 0.85],
  ] as const) {
    ctx.strokeStyle = rgba(col, al * a);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.ellipse(PX, PY + 4, rx, hgt + ry, 0, Math.PI, TAU);
    ctx.stroke();
  }
  // runes turning on its face, in two bands
  for (const [hk, n, sp] of [
    [0.35, 12, 1],
    [0.7, 8, -1],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const aa = (i / n) * TAU + sp * t * w(0.9);
      const cs = Math.cos(aa);
      const sn = Math.sin(aa);
      if (sn < -0.1) continue;
      const band = Math.sqrt(1 - hk * hk);
      const x = PX + cs * rx * band;
      const y = PY + 4 - hk * (hgt + ry) + sn * ry * band * 0.5;
      ctx.fillStyle = rgba('#ffd8dc', 0.55 * a * (0.4 + sn * 0.6));
      ctx.fillRect(x - 1, y - 3, 2, 6);
      ctx.fillRect(x - 3, y - 1, 6, 1.4);
    }
  }
  // its foot: a ring of runes turning
  for (let i = 0; i < 16; i++) {
    const aa = (i / 16) * TAU + t * w(0.8);
    const x = PX + Math.cos(aa) * rx;
    const y = PY + 4 + Math.sin(aa) * ry;
    const front = Math.sin(aa) > 0 ? 1 : 0.45;
    ctx.fillStyle = rgba('#ffd0c8', 0.7 * a * front);
    ctx.fillRect(x - 1, y - 2.5, 2, 5);
  }
  // a gleam over its crown
  ctx.strokeStyle = rgba('#fff0f0', 0.35 * a);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(PX, PY + 4, rx * 0.86, (hgt + ry) * 0.86, 0, Math.PI * 1.15, Math.PI * 1.45);
  ctx.stroke();
  ctx.restore();
}

// ——— the torches' fire (live), the whole scene at t ———

const FIRES = TORCHES.map(([x, y]) => fireLive({ x0: x - 9, x1: x + 9, y: y + 2, h: 34, period: 2, res: 0.6 }));

/** Smoke from the torches hanging under the vault, drifting slowly across (a loop: each bank comes round once). */
function haze(ctx: Ctx, t: number): void {
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const p = (t / LOOP + i / 5) % 1;
    const x = -120 + p * (W + 240);
    const y = 40 + Math.sin(i * 2.1) * 22 + Math.sin((t * TAU) / LOOP + i) * 6;
    const a = Math.sin(p * Math.PI) * 0.16;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(2.6, 0.55);
    glowFast(ctx, 0, 0, 70, '#5a4a52', a);
    ctx.restore();
  }
  ctx.restore();
}

function scene(ctx: Ctx, t: number): void {
  const k = burn(t);
  for (const f of FIRES) f.draw(ctx, t);
  // (their light flickering on the wall round them)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  TORCHES.forEach(([x, y], i) => glowFast(ctx, x, y - 4, 110, '#ff7a2a', 0.11 + 0.05 * Math.sin(t * w(11) + i * 2) * Math.sin(t * w(5) + i)));
  ctx.restore();
  haze(ctx, t);
  circleLit(ctx, t, k);
  floorLit(ctx, t, k);
  // the far four behind the circle, then the pie, its embers, the ghost and the dome; the near two in front
  for (let i = 1; i <= 4; i++) cultist(ctx, i, t, k);
  pizza(ctx, t, k);
  sweep(ctx, t);
  embers(ctx, t);
  ghost(ctx, t);
  dome(ctx, t);
  cultist(ctx, 0, t, k);
  cultist(ctx, 5, t, k);
}

export const SACRIFICE_CARD: CardSceneSpec = {
  id: 'sacrifice',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 280, y: 200, r: 110 },
  // (the list row: the pie over the circle, the near feet round it)
  row: { x: 160, y: 70, w: 280, h: 220 },
  budget: 4.75 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'room', depth: 1, box: { x: 0, y: 0, w: W, h: WALL_Y + 6 }, draw: (ctx, r) => room(ctx, r) },
    { id: 'floor', depth: 0.7, box: { x: 0, y: WALL_Y - 2, w: W, h: H - WALL_Y + 2 }, draw: (ctx, r) => floor(ctx, r) },
    { id: 'moment', stillOnly: true, depth: 0.5, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.0, '#ff9a7a', 0.04, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.5, '#0a0408', 0.45),
};

/** Everything the live code paints for itself, a slice a step: the feet at their two stances, the pie, the ghost. */
function* prepareAll(): Generator<void> {
  yield* reliefTopSteps(PIE_ID);
  for (let i = 0; i < CULT.length; i++) {
    yield* footSteps(i, 'rest');
    yield* footSteps(i, 'stomp');
  }
  yield;
  pieImg();
  yield;
  ghostImg();
  yield;
  // (the robes' scratch, at the near robes' size, so a frame never has to make it)
  // (the biggest robe's box at a texel a unit, as the card is drawn at full size; a bigger draw grows it once)
  const big = Math.max(...CULT.map((c) => c.w));
  if (!scratch.v) scratch.v = makeCanvas(Math.ceil(big * 2.1), Math.ceil(big * 2));
  yield;
  glyphsOf();
  emberList();
  CULT.forEach(tearsOf);
}

registerCardScene(SACRIFICE_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    prepare: prepareAll,
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      ctx.save();
      ctx.translate(...k.shift(0.5));
      scene(ctx, t);
      ctx.restore();
    },
  };
});
