// Effects painted into a scene (a topping card's art, a peel, a place): lightning, a blast, sparks, a sting, smoke,
// ice and frost, a jet of fire, a daze.
// They match what the same thing looks like in play (src/game/Fx.ts: the chain lightning's cyan glow, pale core and
// white heart; an explosion's gold ring, orange burst, sparks and smoke), lit and shaded as the kit paints, so a
// card shows the effect the topping makes.

import { type Ctx, makeCanvas, mix, rgba, rng } from '../util';
import type { R } from './kit';
import { glowAt, glowFast } from './kit';
import { fbm } from '../style/kit';
import { softly } from './paint';
import { flameShape } from './props';
import { cloud } from './sky';

/** The in-play chain lightning's colours (Fx.lightning): its glow, its body, its heart. */
export const BOLT = { glow: '#4cc9f0', body: '#bff4ff', core: '#ffffff' } as const;
/** A bolt's colours (another bolt's: Look.Zap blue's, a curse's). */
export type BoltCols = { glow: string; body: string; core: string };
/** An explosion's (Fx.explosion): the ring, the burst, the hot core. */
export const BLAST = { ring: '#ffd23f', burst: '#ff9f1c', core: '#fff3c4', smoke: '#3a2e2a' } as const;

/** A jagged path from one point to another (kinks across the line, smaller near the ends). */
export function jag(r: R, x0: number, y0: number, x1: number, y1: number, segs: number, amp: number): [number, number][] {
  const pts: [number, number][] = [[x0, y0]];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l;
  const ny = dx / l;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const off = (r() - 0.5) * 2 * amp * Math.sin(t * Math.PI) ** 0.6;
    pts.push([x0 + dx * t + nx * off + (r() - 0.5) * amp * 0.3, y0 + dy * t + ny * off]);
  }
  pts.push([x1, y1]);
  return pts;
}

function strokePts(ctx: Ctx, pts: [number, number][], w: number, col: string): void {
  ctx.lineWidth = w;
  ctx.strokeStyle = col;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

export interface BoltOpts {
  /** Width of its body (default 3). */
  w?: number;
  /** Kinks (default from its length) and how far they swing (default a seventh of its length). */
  segs?: number;
  amp?: number;
  /** Forks off it (default 2), each a short bolt of its own. */
  forks?: number;
  /** Strength of the glow round it (0…1, default 1). */
  glow?: number;
  /** Live (false by default): the wide glow as plain wide strokes rather than painted soft on a canvas of its own, so a
   *  card's live frame makes no canvas. */
  live?: boolean;
  col?: Partial<BoltCols>;
}

/** A lightning bolt from (x0, y0) to (x1, y1): a wide soft glow, the pale body and a white heart, with forks. Added
 * light: paint it in a still layer over what it lights, or a sprite over a dark layer. */
export function bolt(ctx: Ctx, r: R, x0: number, y0: number, x1: number, y1: number, o: BoltOpts = {}): void {
  const l = Math.hypot(x1 - x0, y1 - y0);
  const w = o.w ?? 3;
  const col = { ...BOLT, ...o.col };
  const pts = jag(r, x0, y0, x1, y1, o.segs ?? Math.max(5, Math.round(l / 22)), o.amp ?? l / 7);
  const forks: [number, number][][] = [];
  for (let i = 0; i < (o.forks ?? 2); i++) {
    const at = pts[1 + Math.floor(r() * (pts.length - 3))];
    const ang = Math.atan2(y1 - y0, x1 - x0) + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.7);
    const fl = l * (0.18 + r() * 0.2);
    forks.push(jag(r, at[0], at[1], at[0] + Math.cos(ang) * fl, at[1] + Math.sin(ang) * fl, 4, fl / 5));
  }
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  // the glow: soft, painted small and drawn up
  const g = o.glow ?? 1;
  const minX = Math.min(x0, x1) - l * 0.4;
  const minY = Math.min(y0, y1) - l * 0.4;
  if (o.live) {
    strokePts(ctx, pts, w * 9, rgba(col.glow, 0.12 * g));
    strokePts(ctx, pts, w * 5.5, rgba(col.glow, 0.16 * g));
    for (const f of forks) strokePts(ctx, f, w * 4, rgba(col.glow, 0.14 * g));
  } else {
    softly(ctx, { x: minX, y: minY, w: Math.abs(x1 - x0) + l * 0.8, h: Math.abs(y1 - y0) + l * 0.8 }, (c) => {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      strokePts(c, pts, w * 7, rgba(col.glow, 0.35 * g));
      for (const f of forks) strokePts(c, f, w * 4, rgba(col.glow, 0.25 * g));
    }, 0.25, 'lighter');
  }
  strokePts(ctx, pts, w * 2.6, rgba(col.glow, 0.45 * g));
  for (const f of forks) strokePts(ctx, f, w * 1.4, rgba(col.glow, 0.4 * g));
  strokePts(ctx, pts, w, rgba(col.body, 0.95));
  for (const f of forks) strokePts(ctx, f, w * 0.55, rgba(col.body, 0.85));
  strokePts(ctx, pts, w * 0.4, col.core);
  ctx.restore();
}

/** Where a bolt strikes: a bright splash of light, a ring and a few sparks. */
export function strike(ctx: Ctx, r: R, x: number, y: number, rad: number, col: Partial<BoltCols> = {}): void {
  const c = { ...BOLT, ...col };
  glowAt(ctx, x, y, rad * 2.2, c.glow, 0.35);
  glowAt(ctx, x, y, rad, c.body, 0.6);
  glowAt(ctx, x, y, rad * 0.35, c.core, 0.9);
  sparks(ctx, r, x, y, 9, rad * 1.4, c.body, Math.max(0.8, rad * 0.06));
}

/** Sparks flying out from a point: short streaks, bright at their heads, fading back towards the point. */
export function sparks(ctx: Ctx, r: R, x: number, y: number, n: number, rad: number, col: string, w = 1.6, o: { up?: number; spread?: number } = {}): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = o.spread !== undefined ? -Math.PI / 2 + (r() - 0.5) * o.spread : r() * Math.PI * 2;
    const d0 = rad * (0.25 + r() * 0.35);
    const d1 = d0 + rad * (0.2 + r() * 0.5);
    const lift = (o.up ?? 0) * rad;
    const ax = x + Math.cos(a) * d0;
    const ay = y + Math.sin(a) * d0;
    const bx = x + Math.cos(a) * d1;
    const by = y + Math.sin(a) * d1 - lift * (d1 / rad) ** 2;
    const g = ctx.createLinearGradient(ax, ay, bx, by);
    g.addColorStop(0, rgba(col, 0));
    g.addColorStop(1, rgba(col, 0.95));
    ctx.strokeStyle = g;
    ctx.lineWidth = w * (0.6 + r() * 0.8);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + lift * 0.1, bx, by);
    ctx.stroke();
    glowAt(ctx, bx, by, w * 2.2, col, 0.5);
  }
  ctx.restore();
}

/** A sting where something hurts (salt in a cut, a pinch): a star of sharp white-hot rays and a hot glow. */
export function sting(ctx: Ctx, r: R, x: number, y: number, rad: number, col = '#ffe066'): void {
  glowAt(ctx, x, y, rad * 1.8, mix(col, '#ff7a1a', 0.4), 0.35);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.4;
    const len = rad * (0.6 + r() * 0.7) * (i % 2 ? 0.6 : 1);
    const wd = rad * 0.09;
    ctx.fillStyle = rgba(i % 2 ? col : '#ffffff', 0.9);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a + Math.PI / 2) * wd, y + Math.sin(a + Math.PI / 2) * wd);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.lineTo(x + Math.cos(a - Math.PI / 2) * wd, y + Math.sin(a - Math.PI / 2) * wd);
    ctx.closePath();
    ctx.fill();
  }
  glowAt(ctx, x, y, rad * 0.45, '#ffffff', 0.9);
  ctx.restore();
}

export interface BlastOpts {
  /** The fire's colours, outside in: its dark red edge, the orange body, the yellow heart (default the in-play
   * explosion's burst and ring). */
  cols?: [string, string, string];
  /** Smoke round it (0…1, default 0.8). */
  smoke?: number;
  /** The shock ring (0…1, default 0.7). */
  ring?: number;
  /** Sun position for the smoke's lit side (default the blast itself: the smoke is lit by the fire). */
  sunX?: number;
  sunY?: number;
}

/** A ragged blob: a circle whose edge swells into lobes (fire, smoke), as a path. */
function lobes(c: Ctx, r: R, x: number, y: number, rad: number, n: number, rough: number, sy = 0.9): void {
  c.beginPath();
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const rr = rad * (1 - rough * 0.5 + r() * rough);
    pts.push([x + Math.cos(t) * rr, y + Math.sin(t) * rr * sy]);
  }
  for (let i = 0; i <= n; i++) {
    const a = pts[i % n];
    const b = pts[(i + 1) % n];
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    if (!i) c.moveTo(mx, my);
    else c.quadraticCurveTo(a[0], a[1], mx, my);
  }
  c.closePath();
}

/**
 * An explosion at its height: a churning mass of smoke lit from inside, a fireball of lobed flame (dark red at its
 * edge, orange, a yellow heart and a white-hot core), tongues of fire thrown out, a shock ring and sparks. Painted
 * with plain alpha (it reads the same baked alone as a sprite), with a warm glow round it.
 */
export function blast(ctx: Ctx, r: R, x: number, y: number, rad: number, o: BlastOpts = {}): void {
  const [edge, body, heart] = o.cols ?? ['#c8321a', BLAST.burst, BLAST.ring];
  const sm = o.smoke ?? 0.8;
  // the glow it throws on the air round it
  const g0 = ctx.createRadialGradient(x, y, rad * 0.5, x, y, rad * 2.6);
  g0.addColorStop(0, rgba(body, 0.45));
  g0.addColorStop(0.5, rgba(edge, 0.16));
  g0.addColorStop(1, rgba(edge, 0));
  ctx.fillStyle = g0;
  ctx.fillRect(x - rad * 2.6, y - rad * 2.6, rad * 5.2, rad * 5.2);
  // smoke billowing up and out behind the fire, its underside lit by it
  if (sm > 0) {
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.55 + (r() - 0.5) * 0.3;
      const d = rad * (0.7 + r() * 0.3);
      cloud(ctx, r, x + Math.cos(a) * d * 1.1, y + Math.sin(a) * d * 0.85 + rad * 0.45, rad * (1.05 + r() * 0.4), rad * (0.75 + r() * 0.3), {
        lit: mix(body, '#ffd8a0', 0.25),
        body: mix(BLAST.smoke, '#4a3a34', r() * 0.6),
        shadow: '#140e0c',
        sunX: o.sunX ?? x,
        sunY: o.sunY ?? y + rad * 0.6,
        rim: 0.8,
        kind: 'bank',
        a: sm,
        res: 0.5,
      });
    }
  }
  // tongues of fire thrown out past the ball
  ctx.save();
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + (r() - 0.5) * 0.4;
    const l = rad * (1.1 + r() * 0.7);
    const wd = rad * (0.14 + r() * 0.1);
    const tx = x + Math.cos(a) * l;
    const ty = y + Math.sin(a) * l * 0.85;
    const tg = ctx.createLinearGradient(x, y, tx, ty);
    tg.addColorStop(0, body);
    tg.addColorStop(0.7, rgba(edge, 0.85));
    tg.addColorStop(1, rgba(edge, 0));
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a + 1.2) * wd, y + Math.sin(a + 1.2) * wd);
    ctx.quadraticCurveTo(x + Math.cos(a + 0.12) * l * 0.6, y + Math.sin(a + 0.12) * l * 0.55, tx, ty);
    ctx.quadraticCurveTo(x + Math.cos(a - 0.12) * l * 0.6, y + Math.sin(a - 0.12) * l * 0.55, x + Math.cos(a - 1.2) * wd, y + Math.sin(a - 1.2) * wd);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // the fireball: lobed shells, edge to heart, each soft at its rim
  const shells: [number, string, number][] = [
    [1, edge, 0.24],
    [0.86, mix(edge, body, 0.5), 0.3],
    [0.7, body, 0.34],
    [0.5, heart, 0.4],
    [0.3, mix(heart, '#ffffff', 0.6), 0.45],
  ];
  for (const [k, col, rough] of shells) {
    ctx.save();
    ctx.shadowColor = rgba(col, 0.9);
    ctx.shadowBlur = rad * 0.18 * k * (ctx.getTransform().a || 1);
    lobes(ctx, r, x, y - rad * 0.05 * (1 - k), rad * k, 11, rough);
    const fg = ctx.createRadialGradient(x - rad * 0.2 * k, y - rad * 0.25 * k, 0, x, y, rad * k);
    fg.addColorStop(0, mix(col, '#ffffff', 0.25));
    fg.addColorStop(1, col);
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.restore();
  }
  // dark smoke curling over the fire's edge (the ball churning)
  for (let i = 0; i < 5; i++) {
    const a = r() * Math.PI * 2;
    const d = rad * (0.75 + r() * 0.2);
    ctx.fillStyle = rgba('#2a1a14', 0.35 + r() * 0.2);
    lobes(ctx, r, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85, rad * (0.16 + r() * 0.12), 7, 0.5);
    ctx.fill();
  }
  // the shock ring, flattened on the ground plane a little
  const ring = o.ring ?? 0.7;
  if (ring > 0) {
    ctx.save();
    ctx.strokeStyle = rgba(heart, 0.6 * ring);
    ctx.lineWidth = rad * 0.07;
    ctx.beginPath();
    ctx.ellipse(x, y + rad * 0.15, rad * 1.7, rad * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = rgba('#fff8e0', 0.5 * ring);
    ctx.lineWidth = rad * 0.025;
    ctx.stroke();
    ctx.restore();
  }
  sparks(ctx, r, x, y, 22, rad * 2.2, heart, Math.max(1, rad * 0.04), { up: 0.25 });
}

/** A shock ring lying on a surface (a stomp's or a blast's wave across a table): an ellipse `rx` × `ry` round (x, y),
 *  a soft wide band and a bright thin edge, brightest at its front (towards us), light that adds. */
export function shockRing(ctx: Ctx, x: number, y: number, rx: number, ry: number, col: string = BLAST.ring, a = 0.8): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [w, k] of [
    [ry * 0.5, 0.25],
    [ry * 0.2, 0.55],
    [Math.max(1, ry * 0.06), 1],
  ] as const) {
    const g = ctx.createLinearGradient(0, y - ry, 0, y + ry);
    g.addColorStop(0, rgba(col, a * k * 0.35));
    g.addColorStop(1, rgba(k === 1 ? '#ffffff' : col, a * k));
    ctx.strokeStyle = g;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** A splat (a tomato, sauce, a pie): a wet blob with ragged lobes and droplets flung out along `dir` (radians),
 *  glossy, lit from the key light. `rad` its size. */
export function splat(ctx: Ctx, r: R, x: number, y: number, rad: number, col = '#d8281a', dir = 0): void {
  const hi = mix(col, '#ffd0b8', 0.5);
  const lo = mix(col, '#3a0804', 0.45);
  ctx.save();
  // the droplets, flung out mostly along dir
  for (let i = 0; i < 14; i++) {
    const a = dir + (r() - 0.5) * 2.4;
    const d = rad * (1.1 + r() * 1.3);
    const s = rad * (0.05 + r() * 0.12);
    ctx.fillStyle = r() < 0.3 ? lo : col;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, s * 1.4, s, a, 0, Math.PI * 2);
    ctx.fill();
  }
  // the body: lobes round a centre
  lobes(ctx, r, x, y, rad, 11, 0.55, 0.85);
  const g = ctx.createRadialGradient(x - rad * 0.3, y - rad * 0.35, rad * 0.1, x, y, rad * 1.2);
  g.addColorStop(0, hi);
  g.addColorStop(0.35, col);
  g.addColorStop(1, lo);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = rgba('#2a0604', 0.6);
  ctx.lineWidth = Math.max(0.8, rad * 0.05);
  ctx.stroke();
  // the gloss
  ctx.fillStyle = rgba('#ffffff', 0.7);
  ctx.beginPath();
  ctx.ellipse(x - rad * 0.32, y - rad * 0.3, rad * 0.22, rad * 0.1, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A soft puff of smoke (dust, steam, a burnt-out blast): a small cloud bank. */
export function puff(ctx: Ctx, r: R, x: number, y: number, w: number, h: number, body: string, lit: string, a = 0.8, sunX = x - w, sunY = y - h * 2): void {
  cloud(ctx, r, x, y, w, h, { lit, body, shadow: mix(body, '#000000', 0.45), sunX, sunY, kind: 'bank', a, res: 0.5, rim: 0.4 });
}

/** Steam rising off something hot (a fresh pizza, a pot, a lifted cloche): `n` soft wisps curling up from a band
 *  `w` wide at (x, y), `h` tall, fading as they rise. Plain alpha: it reads the same baked alone. */
export function steam(ctx: Ctx, r: R, x: number, y: number, w: number, h: number, a = 0.5, col = '#fff8ec', n = 4): void {
  softly(ctx, { x: x - w, y: y - h * 1.1, w: w * 2, h: h * 1.2 }, (c) => {
    c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x0 = x + (i / Math.max(1, n - 1) - 0.5) * w * 0.8 + (r() - 0.5) * w * 0.15;
      const sway = (r() < 0.5 ? -1 : 1) * w * (0.12 + r() * 0.12);
      const hh = h * (0.7 + r() * 0.3);
      const g = c.createLinearGradient(0, y, 0, y - hh);
      g.addColorStop(0, rgba(col, 0));
      g.addColorStop(0.2, rgba(col, a));
      g.addColorStop(1, rgba(col, 0));
      c.strokeStyle = g;
      c.lineWidth = w * (0.1 + r() * 0.06);
      c.beginPath();
      c.moveTo(x0, y);
      c.bezierCurveTo(x0 + sway, y - hh * 0.3, x0 - sway, y - hh * 0.6, x0 + sway * 0.6, y - hh);
      c.stroke();
    }
  }, 0.5);
}

/** A hot mouth of fire (an oven's, a furnace's): a bed of coals along (x, y), `w` wide, flames licking up to `h`
 *  (tallest in the middle), the heart white-hot. `heat` scales the flames and the glow. */
export function fireMouth(ctx: Ctx, r: R, x: number, y: number, w: number, h: number, heat = 1): void {
  glowAt(ctx, x, y - h * 0.4, w * 0.9, '#ff8a1a', 0.5 * heat, 0.7);
  ctx.save();
  // the coals: glowing lumps along the floor
  for (let i = 0; i < 14; i++) {
    const cx = x + (r() - 0.5) * w * 0.9;
    const cr = w * (0.04 + r() * 0.04);
    const g = ctx.createRadialGradient(cx, y - cr * 0.3, 0, cx, y, cr);
    g.addColorStop(0, mix('#fff0a0', '#ff9a2a', r() * 0.5));
    g.addColorStop(0.6, '#e04a10');
    g.addColorStop(1, '#5a1004');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, y - cr * 0.2, cr, cr * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // the flames: tongues of every size, the tall ones in the middle
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const fx = x + (t - 0.5) * w * 0.85;
    const fh = h * (0.45 + Math.sin(t * Math.PI) * 0.55) * (0.75 + r() * 0.35) * heat;
    const fw = w * (0.12 + r() * 0.06);
    const lean = (0.5 - t) * 0.25 + (r() - 0.5) * 0.15;
    flameShape(ctx, fx, y, fw, fh, ['#ff5a10', '#ffa024', '#fff2b0'], lean);
  }
  ctx.restore();
  glowAt(ctx, x, y - h * 0.15, w * 0.3, '#fff6d0', 0.5 * heat, 0.6);
}

/** Ice's colours (in play, Look.Frost's cyan): its deep body, its face, its lit edges. */
export const ICE = { deep: '#3a7ab8', face: '#bfe8ff', edge: '#f4fcff' } as const;

/**
 * A block of clear ice grown round something standing at (x, y) (its foot on the ground), `w` wide and `h` tall:
 * faceted, see-through (what's frozen in it shows), its faces catching the light from the top left, cracks and
 * trapped bubbles in it, frost heaped at its foot. Paint it over what it holds.
 */
export function iceBlock(ctx: Ctx, r: R, x: number, y: number, w: number, h: number): void {
  // the outline: a rough chunk, wider at its foot, its top broken into facets
  const pts: [number, number][] = [];
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([x - w * 0.5 + w * t + (r() - 0.5) * w * 0.06, y - h * (0.88 + r() * 0.12) * (1 - Math.abs(t - 0.5) * 0.35)]);
  }
  const path = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x - w * 0.56, y + 2);
    c.lineTo(x - w * 0.52, y - h * 0.4);
    for (const [px, py] of pts) c.lineTo(px, py);
    c.lineTo(x + w * 0.53, y - h * 0.38);
    c.lineTo(x + w * 0.57, y + 2);
    c.closePath();
  };
  ctx.save();
  path(ctx);
  ctx.clip();
  // the body: cold, see-through, deeper towards its foot and its shaded side
  const g = ctx.createLinearGradient(x - w * 0.5, y - h, x + w * 0.5, y);
  g.addColorStop(0, rgba(ICE.face, 0.3));
  g.addColorStop(0.55, rgba(mix(ICE.face, ICE.deep, 0.5), 0.22));
  g.addColorStop(1, rgba(ICE.deep, 0.4));
  ctx.fillStyle = g;
  ctx.fillRect(x - w, y - h * 1.2, w * 2, h * 1.3);
  // facets: planes from the top edge down into it, the ones facing the light pale
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const lit = i < pts.length / 2;
    ctx.fillStyle = rgba(lit ? ICE.edge : ICE.deep, lit ? 0.07 + r() * 0.08 : 0.1 + r() * 0.08);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(x + (bx - x) * 0.5 + (r() - 0.5) * w * 0.2, y - h * (0.3 + r() * 0.3));
    ctx.closePath();
    ctx.fill();
  }
  // cracks and bubbles
  ctx.strokeStyle = rgba(ICE.edge, 0.55);
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    let cx = x + (r() - 0.5) * w * 0.7;
    let cy = y - h * (0.2 + r() * 0.6);
    ctx.lineWidth = 0.6 + r() * 0.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let j = 0; j < 4; j++) {
      cx += (r() - 0.5) * w * 0.18;
      cy += (r() - 0.3) * h * 0.12;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 14; i++) {
    const bx = x + (r() - 0.5) * w * 0.8;
    const by = y - r() * h * 0.85;
    ctx.fillStyle = rgba(ICE.edge, 0.5);
    ctx.beginPath();
    ctx.arc(bx, by, 0.6 + r() * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // a long sheen down its lit face
  ctx.globalCompositeOperation = 'lighter';
  const sg = ctx.createLinearGradient(x - w * 0.45, 0, x - w * 0.2, 0);
  sg.addColorStop(0, rgba(ICE.edge, 0));
  sg.addColorStop(0.5, rgba(ICE.edge, 0.25));
  sg.addColorStop(1, rgba(ICE.edge, 0));
  ctx.fillStyle = sg;
  ctx.fillRect(x - w * 0.45, y - h, w * 0.25, h);
  ctx.restore();
  // its edges: bright where they face the light, cold ink where they don't
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba('#1a3a5a', 0.6);
  ctx.lineWidth = 1.4;
  path(ctx);
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(ICE.edge, 0.8);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  pts.slice(0, Math.ceil(pts.length / 2) + 1).forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.stroke();
  ctx.restore();
  frost(ctx, r, x, y, w * 0.75, w * 0.12);
}

/** Frost spreading over a surface round (x, y): a white rime thickest at the middle, feathery crystals reaching out
 * across it (an ellipse rx × ry: the surface seen at a slant). */
export function frost(ctx: Ctx, r: R, x: number, y: number, rx: number, ry: number, a = 0.85): void {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, rgba(ICE.edge, a * 0.8));
  g.addColorStop(0.5, rgba(ICE.face, a * 0.4));
  g.addColorStop(1, rgba(ICE.face, 0));
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.translate(-x, -y);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, rx, 0, Math.PI * 2);
  ctx.fill();
  // the crystals: branching feathers out from the middle
  ctx.strokeStyle = rgba(ICE.edge, a * 0.8);
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + (r() - 0.5) * 0.3;
    const len = rx * (0.55 + r() * 0.5);
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * rx * 0.2, y + Math.sin(ang) * rx * 0.2);
    ctx.lineTo(ex, ey);
    // its barbs
    for (let j = 1; j < 5; j++) {
      const t = j / 5;
      const bx = x + Math.cos(ang) * len * t;
      const by = y + Math.sin(ang) * len * t;
      const bl = len * 0.16 * (1 - t * 0.5);
      for (const s of [-1, 1]) {
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(ang + s * 0.7) * bl, by + Math.sin(ang + s * 0.7) * bl);
      }
    }
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * A jet of fire roaring from (x0, y0) to (x1, y1), `w` wide where it ends (narrow at its source): rolling puffs of
 * flame along it, dark red at the edge to a yellow heart, smoke curling off its top, sparks at its end. Painted with
 * plain alpha over a glow it throws.
 */
export function flameJet(ctx: Ctx, r: R, x0: number, y0: number, x1: number, y1: number, w: number, cols: [string, string, string] = ['#c8321a', BLAST.burst, BLAST.ring]): void {
  const [edge, body, heart] = cols;
  const l = Math.hypot(x1 - x0, y1 - y0);
  const ux = (x1 - x0) / l;
  const uy = (y1 - y0) / l;
  // the light it throws round it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let t = 0.2; t <= 1; t += 0.2) glowAt(ctx, x0 + ux * l * t, y0 + uy * l * t, w * (0.4 + t * 0.6), body, 0.12);
  ctx.restore();
  // smoke off its top, then the fire in three shells of rolling puffs
  for (let i = 0; i < 8; i++) {
    const t = 0.35 + r() * 0.7;
    const px = x0 + ux * l * t + (r() - 0.5) * w * 0.3;
    const py = y0 + uy * l * t - w * (0.35 + r() * 0.3) * t;
    ctx.fillStyle = rgba('#2a1c18', 0.35 * r() + 0.1);
    ctx.beginPath();
    ctx.ellipse(px, py, w * 0.3 * t + 4, w * 0.2 * t + 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // (the fire's billows: many puffs of every size, swelling and lifting as they go, each shell inside the last)
  const nx = -uy;
  const ny = ux;
  // (a body under the puffs, so the shell is one flame that billows, not a string of beads: a taper from the source
  // to the end, as wide as the puffs' middles)
  const puffs = Array.from({ length: 56 }, (_, i) => ({ t: Math.min(1, (i + r() * 0.8) / 56), off: (r() - 0.5) * 0.9, k: 0.7 + r() * 0.6, lift: r() }));
  for (const [k, col, a] of [
    [1, edge, 0.8],
    [0.72, body, 0.88],
    [0.44, heart, 0.92],
    [0.2, '#fffbe8', 0.9],
  ] as const) {
    ctx.fillStyle = rgba(col, a);
    ctx.beginPath();
    const half = (t: number) => (w / 2) * (0.12 + t * 0.88) * k * 0.6;
    ctx.moveTo(x0 + nx * half(0), y0 + ny * half(0));
    for (let t = 0.1; t <= 1.001; t += 0.1) ctx.lineTo(x0 + ux * l * t + nx * half(t), y0 + uy * l * t + ny * half(t) - half(t) * 0.15 * t);
    for (let t = 1; t >= -0.001; t -= 0.1) ctx.lineTo(x0 + ux * l * t - nx * half(t), y0 + uy * l * t - ny * half(t) - half(t) * 0.15 * t);
    ctx.closePath();
    // (filled on its own: in one path with the puffs, their opposite windings would cut holes)
    ctx.fill();
    ctx.beginPath();
    for (const p of puffs) {
      const half = (w / 2) * (0.12 + p.t * 0.88);
      const rad = half * k * p.k * 0.62;
      // (out from the line by up to the jet's half width, the outer shells further; billowing up a little)
      const o = p.off * half * (1.1 - k * 0.6);
      const px = x0 + ux * l * p.t + nx * o;
      const py = y0 + uy * l * p.t + ny * o - p.lift * half * 0.25 * p.t;
      ctx.moveTo(px + rad, py);
      ctx.arc(px, py, rad, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  // tongues licking up and back off its top
  for (let i = 0; i < 7; i++) {
    const t = 0.25 + (i / 6) * 0.7;
    const half = (w / 2) * (0.12 + t * 0.88);
    flameShape(ctx, x0 + ux * l * t - nx * half * 0.7, y0 + uy * l * t - ny * half * 0.7, half * 0.5, half * (0.7 + r() * 0.6), [edge, body, heart], -0.3);
  }
  sparks(ctx, r, x1, y1, 14, w * 0.9, BLAST.ring, Math.max(1, w * 0.03), { up: 0.3 });
}

/** Dazed: little stars circling over something stunned, on a ring rx wide round (x, y) seen at a slant. */
export function dizzy(ctx: Ctx, x: number, y: number, rx: number, n = 3, phase = 0, col = '#ffe066'): void {
  ctx.save();
  ctx.strokeStyle = rgba(col, 0.35);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, rx * 0.3, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < n; i++) {
    const a = phase + (i / n) * Math.PI * 2;
    const sx = x + Math.cos(a) * rx;
    const sy = y + Math.sin(a) * rx * 0.3;
    // nearer (lower on the ring) bigger
    const s = rx * 0.22 * (0.8 + Math.sin(a) * 0.25);
    glowFast(ctx, sx, sy, s * 2, col, 0.35);
    ctx.fillStyle = col;
    ctx.strokeStyle = rgba('#5a3a00', 0.85);
    ctx.lineWidth = Math.max(0.8, s * 0.18);
    ctx.beginPath();
    for (let j = 0; j < 10; j++) {
      // (each star turns 0.4 of the ring's turn: two points' worth a lap, so a ring that comes round a whole number of
      // laps a loop brings its stars round exactly as they were)
      const t = -Math.PI / 2 + a * 0.4 + (j * Math.PI) / 5;
      const rr = j % 2 ? s * 0.45 : s;
      ctx.lineTo(sx + Math.cos(t) * rr, sy + Math.sin(t) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export interface FireSheetOpts {
  /** Tongues across it. */
  n?: number;
  seed?: number;
  /** Its edge, its body, its heart (the core is near white). */
  cols?: [string, string, string];
  /** How strong (0…1). */
  a?: number;
  /** Lean (+ right) the whole sheet takes, as in a draught. */
  wind?: number;
  /** Its height along it (u 0…1 from x0 to x1): a multiplier (taller at the ends than the middle, say). */
  shape?: (u: number) => number;
}

interface Tongue {
  x: number;
  hk: number;
  wk: number;
  lean: number;
  beat: number;
  wave: number;
  phi: number;
  phi2: number;
}
/** The shells (size, alpha), edge to core, and a loose flame's (its colours: edge, body, heart). */
const SHELLS = [
  [1, 0.5],
  [0.78, 0.55],
  [0.52, 0.6],
  [0.26, 0.55],
] as const;
const LOOSE = [
  [1, 0, 0.45],
  [0.7, 1, 0.5],
  [0.4, 2, 0.45],
] as const;
const ROW = new Float64Array(15 * 3);
/** The two loose flames a tongue throws, half a beat apart. */
const OFFS = [0, 0.5] as const;
/** A sheet's tongues (where each stands, its size, lean and beats), kept with the options object that made them (a
 *  live sheet passes the same one every frame): made again if anything they depend on differs. */
const tongueSets = new WeakMap<FireSheetOpts, { key: string; ts: Tongue[] }>();
function tonguesOf(x0: number, span: number, n: number, o: FireSheetOpts): Tongue[] {
  const key = `${x0}|${span}|${n}|${o.seed ?? 7}`;
  const got = tongueSets.get(o);
  if (got && got.key === key) return got.ts;
  const r = rng(o.seed ?? 7);
  const ts: Tongue[] = Array.from({ length: n }, (_, i) => {
    const u = (i + 0.2 + r() * 0.6) / n;
    return {
      x: x0 + u * span,
      hk: (0.45 + r() * 0.55) * (o.shape?.(u) ?? 1),
      wk: 0.75 + r() * 0.6,
      lean: (r() - 0.5) * 0.25,
      beat: 1 + Math.floor(r() * 3),
      wave: 1 + Math.floor(r() * 2),
      phi: r(),
      phi2: r(),
    };
  });
  tongueSets.set(o, { key, ts });
  return ts;
}

/**
 * A sheet of fire along a line (from x0 to x1 at y, about h tall) at phase `ph` (periodic in 1: a live layer draws it
 * at ph = t / period for a seamless loop; a still paints ph 0). Each tongue is one wavering body: its centreline
 * snakes with a wave climbing it, its width swells and pinches as the wave passes, its height surges and drops on its
 * own beat; four shells (deep red edge, orange body, yellow heart, a white core low down) added in light, so where
 * tongues cross they burn hotter; tips break off and rise as loose flames, shrinking, half a beat apart. Tall in the
 * middle of a cluster, low at its ends, never a picket fence: each tongue's size, lean and beat are its own.
 */
export function fireSheet(ctx: Ctx, x0: number, x1: number, y: number, h: number, ph: number, o: FireSheetOpts = {}): void {
  const n = o.n ?? 9;
  const [edge, body, heart] = o.cols ?? ['#b8240e', '#ff7a1c', '#ffd36a'];
  const A = o.a ?? 1;
  const wind = o.wind ?? 0;
  const P = Math.PI * 2;
  const span = x1 - x0;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // (the bed's glow)
  const g = ctx.createLinearGradient(0, y, 0, y - h * 0.7);
  g.addColorStop(0, rgba(body, 0.4 * A));
  g.addColorStop(1, rgba(edge, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x0, y - h * 0.7, span, h * 0.7 + 4);
  const tongues = tonguesOf(x0, span, n, o);
  // (each tongue's outline, its left edge up and its right edge down: written into one scratch row, nothing made per
  // frame)
  const N = 14;
  const tongue = (t: Tongue, k: number, col: string, a: number, dy = 0, hh0?: number, dx = 0, wk = t.wk) => {
    const surge = 1 + Math.sin(P * (ph * t.beat + t.phi)) * 0.16 + Math.sin(P * (ph * (t.beat + 2) + t.phi2)) * 0.07;
    const hh = (hh0 ?? h * t.hk * surge) * (0.5 + k * 0.5);
    const half = ((span / n) * 1.5 * wk * k) / 2;
    const tx = t.x + dx;
    for (let j = 0; j <= N; j++) {
      const s = j / N;
      // (the wave climbs the tongue: its phase falls with height as time goes on, so the kinks travel up)
      const wv = Math.sin(P * (s * 1.3 - ph * t.wave - t.phi)) * (0.06 + s * 0.22) * hh * 0.35;
      const cx = tx + (t.lean + wind) * hh * s * s + wv;
      const pinch = 1 + Math.sin(P * (s * 2.1 - ph * t.wave * 2 - t.phi2)) * 0.18 * s;
      const wdt = half * Math.pow(1 - s, 0.85) * (0.75 + 0.55 * Math.sin(Math.PI * Math.min(1, s * 1.6 + 0.25))) * pinch;
      ROW[j * 3] = cx - wdt;
      ROW[j * 3 + 1] = cx + wdt;
      ROW[j * 3 + 2] = y + dy - hh * s;
    }
    ctx.beginPath();
    ctx.moveTo(ROW[0], ROW[2]);
    for (let j = 1; j <= N; j++) ctx.lineTo(ROW[j * 3], ROW[j * 3 + 2]);
    for (let j = N; j >= 0; j--) ctx.lineTo(ROW[j * 3 + 1], ROW[j * 3 + 2]);
    ctx.quadraticCurveTo(tx, y + dy + half * 0.4, ROW[0], ROW[2]);
    ctx.fillStyle = rgba(col, a * A);
    ctx.fill();
  };
  const cols = [edge, body, heart, '#fff6dc'];
  for (let i = 0; i < SHELLS.length; i++) for (const t of tongues) tongue(t, SHELLS[i][0], cols[i], SHELLS[i][1]);
  // the loose flames breaking off the tips and rising, shrinking (two a tongue, half a beat apart)
  for (const t of tongues)
    for (const off of OFFS) {
      const q = (ph * t.beat + t.phi + off) % 1;
      const base = h * t.hk * 0.85;
      const shrink = (1 - q) ** 1.4;
      if (shrink < 0.08) continue;
      const dx = (t.lean + wind) * base * 0.8 + Math.sin(P * (q + t.phi)) * (span / n) * 0.15;
      for (const [k, ci, a] of LOOSE) tongue(t, k, cols[ci], a * (1 - q) ** 1.5, -base - q * h * 0.35, h * 0.2 * shrink, dx, t.wk * 0.3 * shrink);
    }
  ctx.restore();
}

/**
 * A fire trail behind something falling ablaze (a meteor, a burning pizza): from its head at (x, y), `w` wide there,
 * back the way it came (`ang`, towards the tail) for `len`. Smoke rolls off its back half, lit by the fire on the side
 * towards the head; the fire is soft shells (a deep red edge, an orange body, a yellow heart, a white core just behind
 * the head), each a plume that tapers and wavers down its length, painted apart and blurred so it glows rather than
 * reading as a cone. `ph` (0…1) moves its wavering (a live loop). `flare`: a jet (a breath of
 * fire) instead: narrow at (x, y), where it leaves the mouth, billowing out along its length; `w` its widest.
 */
export function fireTrail(ctx: Ctx, r: R, x: number, y: number, w: number, ang: number, len: number, o: { cols?: [string, string, string]; smoke?: number; ph?: number; flare?: boolean } = {}): void {
  const [edge, body, heart] = o.cols ?? ['#c8261a', '#ff7a1c', '#ffd36a'];
  const ph = (o.ph ?? 0) * Math.PI * 2;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  // smoke rolling off its back half, growing as it goes, lit by the fire on its near side
  const sm = o.smoke ?? 1;
  if (sm > 0)
    for (let i = 0; i < 7; i++) {
      const t = 0.32 + (i / 6) * 0.68;
      const off = (r() - 0.5) * w * 0.5 * t;
      const px = x + ca * len * t - sa * off;
      const py = y + sa * len * t + ca * off;
      const s = w * (0.55 + t * 1.1);
      puff(ctx, r, px, py, s * 1.6, s * 0.8, '#2a1616', mix(body, '#ffcf9a', 0.3), 0.5 * sm * (1.1 - t), x, y);
    }
  // the fire: plumes painted apart, then blurred and added
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const [c, g] = makeCanvas(ctx.canvas.width, ctx.canvas.height);
  g.setTransform(m);
  g.translate(x, y);
  g.rotate(ang);
  const plume = (l: number, hw: number, col: string, a: number, wob: number, seed: number) => {
    const n = 28;
    const top: [number, number][] = [];
    const bot: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const taper = o.flare ? (0.12 + 0.88 * Math.min(1, t * 1.5) ** 0.8) * (1 - t ** 4) : (1 - t) ** 0.7 * Math.min(1, 0.55 + t * 4);
      const wv = Math.sin(t * 9 + ph + seed) * wob * t + Math.sin(t * 17 - ph * 2 + seed * 2) * wob * 0.4 * t;
      top.push([t * l, -hw * taper + wv * hw]);
      bot.push([t * l, hw * taper + wv * hw]);
    }
    const gr = g.createLinearGradient(-hw * 0.4, 0, l, 0);
    gr.addColorStop(0, rgba(col, a));
    gr.addColorStop(o.flare ? 0.75 : 0.5, rgba(col, a * (o.flare ? 0.85 : 0.6)));
    gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr;
    g.beginPath();
    const h0 = hw * (o.flare ? 0.12 : 0.55);
    g.moveTo(0, -h0);
    g.quadraticCurveTo(-h0 * 1.3, 0, 0, h0);
    for (const p of bot) g.lineTo(p[0], p[1]);
    for (const p of top.reverse()) g.lineTo(p[0], p[1]);
    g.closePath();
    g.fill();
  };
  g.globalCompositeOperation = 'lighter';
  // (a jet is thinner: what it pours over shows through it)
  const A = o.flare ? 0.62 : 1;
  for (let j = 0; j < 3; j++) plume(len * (0.9 - j * 0.12), w * (0.62 - j * 0.06), edge, 0.45 * A, 0.5, j * 1.7 + r());
  for (let j = 0; j < 3; j++) plume(len * (0.62 - j * 0.1), w * (0.46 - j * 0.05), body, 0.6 * A, 0.4, 5 + j * 1.3 + r());
  for (let j = 0; j < 2; j++) plume(len * (0.36 - j * 0.08), w * (0.3 - j * 0.04), heart, 0.75 * A, 0.3, 9 + j + r());
  plume(len * (o.flare ? 0.08 : 0.14), w * 0.2, '#fff6dc', 0.9 * A, 0.1, 12);
  ctx.save();
  const a0 = ctx.globalAlpha;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = `blur(${(w * 0.08 * k).toFixed(2)}px)`;
  ctx.drawImage(c, 0, 0);
  ctx.filter = 'none';
  ctx.globalAlpha = a0 * 0.55;
  ctx.drawImage(c, 0, 0);
  ctx.restore();
  // (its canvas let go now, not when it's collected)
  c.width = 0;
}

/** Billows of fire or smoke: soft blots with ragged, curling edges (four shapes, 96 px by default). The shapes are
 *  painted once (white, their alpha the blot) and tinted per colour, which is cheap; `col` is a '#rrggbb'.
 *
 *  By default they're kept in fx's own module caches, shared by every painter (backdrops, flyers, cards painted once).
 *  A card whose live code draws many of them passes its own `BillowCache` (`cardCache(id).map()`) and a smaller `size`:
 *  then they're its own, counted in its memory budget and let go with its caches (Wildfire). */
export type BillowCache = Map<string, HTMLCanvasElement[]>;
export interface BillowOpts {
  /** Where the masks and the tinted sets are kept (default fx's own). */
  cache?: BillowCache;
  /** Their size in px (default 96; a card's live billows at a texel a unit need less). */
  size?: number;
}
const billowsOwn: BillowCache = new Map();
function billowMask(smoke: boolean, o: BillowOpts = {}): HTMLCanvasElement[] {
  const S = o.size ?? 96;
  const cache = o.cache ?? billowsOwn;
  const key = `mask|${smoke}|${S}`;
  const got = cache.get(key);
  if (got) return got;
  const set = [0, 1, 2, 3].map((v) => {
    const [c, g] = makeCanvas(S, S);
    const img = g.createImageData(S, S);
    for (let j = 0; j < S; j++)
      for (let i = 0; i < S; i++) {
        const dx = (i + 0.5) / (S / 2) - 1;
        const dy = (j + 0.5) / (S / 2) - 1;
        const r = Math.hypot(dx, dy);
        // (a curl of noise eating into its edge, and a little into its body: tongues and holes, not a disc)
        const n = fbm(dx * 2.4 + v * 7.3, dy * 2.4 - v * 3.1, 4, 11 + v);
        const e = 1 - Math.min(1, Math.max(0, (r + (n - 0.5) * (smoke ? 0.5 : 1.0) - 0.25) / 0.7));
        const a = smoke ? e * e * (3 - 2 * e) : e ** 1.8 * Math.max(0, Math.min(1, 0.2 + (n - 0.35) * 2.2));
        const o2 = (j * S + i) * 4;
        img.data[o2] = img.data[o2 + 1] = img.data[o2 + 2] = 255;
        img.data[o2 + 3] = Math.min(255, a * 255);
      }
    g.putImageData(img, 0, 0);
    return c;
  });
  cache.set(key, set);
  return set;
}
export function billows(col: string, smoke = false, o: BillowOpts = {}): HTMLCanvasElement[] {
  const cache = o.cache ?? billowsOwn;
  const key = `${col}|${smoke}|${o.size ?? 96}`;
  const got = cache.get(key);
  if (got) return got;
  const set = billowMask(smoke, o).map((m) => {
    const [c, g] = makeCanvas(m.width, m.height);
    g.drawImage(m, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = col;
    g.fillRect(0, 0, m.width, m.height);
    return c;
  });
  cache.set(key, set);
  return set;
}
/** Each palette's billow sets, looked up once per palette (a live jet passes the same array every frame). */
const paletteSets = new WeakMap<readonly string[], HTMLCanvasElement[][]>();
/** With a card's own cache: each palette's first colour's key in it (by size), and its sets under its first colour's
 *  set, then the palette (held weakly by that set, so they go when the card clears its cache and a fresh set is made
 *  after; two palettes sharing a first colour keep their own sets). */
const firstKeys = new WeakMap<readonly string[], Map<number, string>>();
const setsByFirst = new WeakMap<HTMLCanvasElement[], WeakMap<readonly string[], HTMLCanvasElement[][]>>();
const setsOf = (cols: readonly string[], o: BillowOpts) => {
  if (!cols.length) return [];
  if (o.cache) {
    const size = o.size ?? 96;
    let keys = firstKeys.get(cols);
    if (!keys) firstKeys.set(cols, (keys = new Map()));
    let k0 = keys.get(size);
    if (k0 === undefined) keys.set(size, (k0 = `${cols[0]}|false|${size}`));
    const first = o.cache.get(k0);
    const got = first && setsByFirst.get(first)?.get(cols);
    if (got) return got;
    const sets = cols.map((c) => billows(c, false, o));
    let byCols = setsByFirst.get(sets[0]);
    if (!byCols) setsByFirst.set(sets[0], (byCols = new WeakMap()));
    byCols.set(cols, sets);
    return sets;
  }
  let s = paletteSets.get(cols);
  if (!s) paletteSets.set(cols, (s = cols.map((c) => billows(c))));
  return s;
};
/** A billow's own number (0…1) for its index and a key: its lean, size, spin. */
const jetHash = (i: number, k: number, seed: number) => {
  const s = Math.sin(i * 127.1 + k * 311.7 + seed * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

export interface FireJetOpts {
  /** Its colours from the mouth's heat to its cool end (near white … deep red). */
  cols?: string[];
  /** Billows along it (more is denser). */
  n?: number;
  /** How strong (0…1). */
  a?: number;
  /** Smoke rolling off its far half (0…1). */
  smoke?: number;
  /** How drawn out its billows are along it near the mouth (0: round; default 1.4). */
  stretch?: number;
  /** How far its far end rises as it goes (units; the heat lifting it). */
  rise?: number;
  seed?: number;
  /** Its billows from a card's own cache and at its size (`billows`). */
  billows?: BillowOpts;
}

const JET_COLS = ['#fffbe8', '#ffe8a0', '#ffc04a', '#ff8a24', '#f0501a', '#b8240e'];

/**
 * A roaring jet of fire (a dragon's breath, a flamethrower): billows of flame pouring out of (x, y) along `ang`, `len`
 * long, `w0` wide at the mouth and `w1` at its end, white-hot at the mouth, cooling through gold and orange to deep red
 * as they go, rolling and spreading, smoke curling off the far half. Periodic in `ph` (0…1: each billow travels the
 * jet's length in one loop and comes back in at the mouth unseen), so a live layer drawing it at ph = t / period loops
 * seamlessly; a still paints ph 0. Added in light, so where billows cross it burns hotter.
 */
export function fireJet(ctx: Ctx, x: number, y: number, ang: number, len: number, w0: number, w1: number, ph: number, o: FireJetOpts = {}): void {
  const cols = o.cols ?? JET_COLS;
  const n = o.n ?? 34;
  const A = o.a ?? 1;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const seed = o.seed ?? 3;
  const hash = (i: number, k: number) => jetHash(i, k, seed);
  const width = (s: number) => w0 + (w1 - w0) * s ** 0.75;
  // where billow i is, and how it looks, at its own phase p (0 at the mouth … 1 at the end)
  const place = (i: number, p: number) => {
    // (fast out of the mouth, slowing as it spreads)
    const s = 1 - (1 - p) ** 1.5;
    const wd = width(s);
    const off = ((hash(i, 1) - 0.5) * 0.9 + Math.sin(p * 5 + hash(i, 2) * 6.28) * 0.18) * wd * 0.5;
    const rise = (o.rise ?? 0) * s * s;
    return { s, wd, px: x + ca * len * s - sa * off, py: y + sa * len * s + ca * off - rise, rot: hash(i, 3) * 6.28 + p * (hash(i, 4) - 0.5) * 5 };
  };
  ctx.save();
  // smoke first (the fire lights over it): dark billows off the far half, swelling as they go
  const sm = o.smoke ?? 0;
  if (sm > 0) {
    const set = billows('#1c1012', true, o.billows);
    for (let i = 0; i < n; i += 2) {
      const p = (i / n + ph + 0.37) % 1;
      if (p < 0.4) continue;
      const q = place(i + 101, p);
      const fade = Math.min(1, (p - 0.4) / 0.2) * Math.min(1, (1 - p) / 0.25);
      const r = q.wd * (0.55 + hash(i, 5) * 0.3) * (1 + p * 0.6);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.55 * sm * fade * A;
      ctx.save();
      ctx.translate(q.px, q.py - r * 0.3);
      ctx.rotate(q.rot);
      ctx.drawImage(set[i % 4], -r, -r, r * 2, r * 2);
      ctx.restore();
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  const sets = setsOf(cols, o.billows ?? {});
  const band = (heat: number, r: number, q: { px: number; py: number; rot: number; s: number }, a: number, k: number) => {
    // (between two of its colours, each at its share, so a billow cools smoothly as it goes)
    const f = Math.max(0, Math.min(cols.length - 1.0001, heat * (cols.length - 1)));
    const c0 = Math.floor(f);
    const m = f - c0;
    ctx.save();
    ctx.translate(q.px, q.py);
    // (streaming along the jet: drawn out along it near the mouth, rounder as it slows and spreads)
    ctx.rotate(ang + Math.sin(q.rot) * 0.35);
    ctx.scale(1 + (o.stretch ?? 1.4) * (1 - q.s) ** 1.2, 1);
    if (m < 0.99) {
      ctx.globalAlpha = a * (1 - m);
      ctx.drawImage(sets[c0][k % 4], -r, -r, r * 2, r * 2);
    }
    if (m > 0.01) {
      ctx.globalAlpha = a * m;
      ctx.drawImage(sets[c0 + 1][k % 4], -r, -r, r * 2, r * 2);
    }
    ctx.restore();
  };
  for (let i = 0; i < n; i++) {
    const p = (i / n + ph) % 1;
    const q = place(i, p);
    // (it comes in at the mouth from nothing and burns out at the end: no billow pops in or out)
    const fade = Math.min(1, p / 0.05) * Math.min(1, (1 - p) / 0.3);
    if (fade <= 0) continue;
    const r = q.wd * (0.5 + hash(i, 6) * 0.35);
    // the billow's cooler shell, then its hotter heart
    band(Math.min(1, q.s * 1.2 + 0.28), r * 1.25, q, 0.3 * fade * A, i);
    band(q.s * 0.95 + 0.06, r * 0.66, q, 0.44 * fade * A, i + 1);
  }
  // the heart: white-hot out of the mouth, along the first stretch
  ctx.globalAlpha = 1;
  for (let i = 0; i < 6; i++) {
    const s = (i / 6) * 0.32;
    glowFast(ctx, x + ca * len * s, y + sa * len * s, width(s) * 0.42, i < 3 ? '#fffbe8' : '#ffd070', 0.3 * A * (1 - s * 1.8));
  }
  ctx.restore();
}

/**
 * Fire burning on something (a roof, a pizza, a ledge): a row of flames rising from x0 to x1 along y, about h tall,
 * each a short column of fireJet's billows going up, cooling to red at their tips; periodic in `ph` as fireJet is (a
 * live layer draws it at ph = t / period). Soft, rolling flames, not cut-out tongues. `billows`: a card's own cache and
 * size, as fireJet's.
 */
export function fireRow(ctx: Ctx, x0: number, x1: number, y: number, h: number, ph: number, o: { n?: number; a?: number; seed?: number; cols?: string[]; billows?: BillowOpts } = {}): void {
  const n = o.n ?? Math.max(2, Math.round((x1 - x0) / (h * 0.45)));
  for (let i = 0; i < n; i++) {
    const s = Math.sin(i * 91.7 + (o.seed ?? 1) * 13.1) * 0.5 + 0.5;
    const u = (i + 0.2 + 0.6 * (Math.sin(i * 47.3 + (o.seed ?? 1) * 5.7) * 0.5 + 0.5)) / n;
    // (tallest in the middle of the row, each its own height and lean)
    const hh = h * (0.45 + 0.55 * Math.sin(u * Math.PI)) * (0.6 + s * 0.8);
    const wd = ((x1 - x0) / n) * 2.1;
    fireJet(ctx, x0 + u * (x1 - x0), y, -Math.PI / 2 + (s - 0.5) * 0.3, hh, wd * 0.75, wd * 0.3, (ph + s) % 1, { cols: o.cols, n: 8, a: o.a ?? 0.8, stretch: 1.6, seed: (o.seed ?? 1) * 7 + i, billows: o.billows });
  }
}
