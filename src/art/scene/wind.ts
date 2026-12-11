// Wind you can see: a gust blowing across a picture. Generic: any card or place where the wind does the work (ash
// blown off a burned thing, sand off a dune, leaves, snow). A gust builds, peaks and passes: its front sweeps in from
// the side it comes from, streaks of wind (thin, fast, curving lines of dust caught in it) run ahead of everything it
// carries, then dust, ash, flakes and sparks all driven the same way, faster and stretched at its peak, slowing and
// settling as its tail passes. Every piece is a function of the gust's progress (0…1), so a live layer drawing it at a
// moment in its loop is seamless and a still can show its peak.
//
// - `gustEnv(k)`: its strength at progress k (0 before, rising, 1 at its peak, falling to 0 at the end).
// - `gustTravel(k)`: how far it has carried things by k (0…1: the strength summed), for driving anything else on it
//   (a crumbler's progress, so the pieces tear off as it builds and fly at its peak).
// - `gust(o)` → `draw(ctx, k)`: the gust itself across `o.box` at progress k: its streaks, dust, ash, flakes and sparks.

import { type Ctx, makeCanvas, rgba } from '../util';
import { glowFast } from './kit';

const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (i: number, k: number, seed: number) => {
  const s = Math.sin(i * 127.1 + k * 311.7 + seed * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Where its peak falls in its life (it builds slower than it dies). */
const PEAK = 0.45;

/** A gust's strength at progress k (0…1): a slow build, a peak, a quicker fall. */
export function gustEnv(k: number): number {
  if (k <= 0 || k >= 1) return 0;
  return k < PEAK ? sstep(0, PEAK, k) : 1 - sstep(PEAK + 0.08, 1, k);
}

/** How far the gust has carried things by k (0…1): its strength summed over its life, so pieces on it pick up speed as
 *  it builds, fly at its peak and slow as it passes. */
const TRAVEL = (() => {
  const n = 128;
  const t = new Float32Array(n + 1);
  for (let i = 1; i <= n; i++) t[i] = t[i - 1] + gustEnv((i - 0.5) / n);
  for (let i = 0; i <= n; i++) t[i] /= t[n];
  return t;
})();
export function gustTravel(k: number): number {
  if (k <= 0) return 0;
  if (k >= 1) return 1;
  const f = k * (TRAVEL.length - 1);
  const i = Math.floor(f);
  return TRAVEL[i] + (TRAVEL[i + 1] - TRAVEL[i]) * (f - i);
}

export interface GustOpts {
  /** The area it blows across (scene units). */
  box: { x: number; y: number; w: number; h: number };
  /** Which way it blows (a direction; [1, -0.2]: to the right and a little up). */
  dir: [number, number];
  /** How many streaks, dust puffs, specks of ash, flakes and sparks (defaults suit a card). */
  streaks?: number;
  dust?: number;
  /** Broad sheets of dust carried through the air (the gust as a wall of dusty air going by). */
  veils?: number;
  ash?: number;
  flakes?: number;
  sparks?: number;
  /** The colours: the streaks (dust caught in the air, catching the light), the dust, the ash, the flakes. */
  streakCol?: string;
  dustCol?: string;
  ashCol?: string;
  flakeCol?: string;
  sparkCol?: string;
  /** Where the dust is kicked up from (a band across the box: 0 its top … 1 its foot); the rest fly anywhere. */
  ground?: number;
  seed?: number;
}

interface Bit {
  /** Its place across the gust (0…1 of the box's width across the wind) and along it at the start (in box lengths). */
  lane: number;
  s0: number;
  /** How fast it goes on the gust (box lengths over the gust's life), its wobble, its size. */
  v: number;
  ph: number;
  size: number;
}

/**
 * A gust across `o.box`, drawn at its progress k (0…1). Its front sweeps in from upwind as it builds and its tail
 * follows it out as it passes; between them it streams: streaks of wind (curving, tapering lines, longer and brighter
 * at its peak), dust kicked up off the ground and stretched along it, specks of ash, dark flakes tumbling, a few
 * sparks, all going its way at its speed. At k ≤ 0 or ≥ 1 nothing.
 */
export function gust(o: GustOpts): { draw(ctx: Ctx, k: number, a?: number): void } {
  const sd = o.seed ?? 7;
  const { box } = o;
  const dl = Math.hypot(o.dir[0], o.dir[1]) || 1;
  const dx = o.dir[0] / dl;
  const dy = o.dir[1] / dl;
  // (its frame: along the wind, and across it)
  const nx = -dy;
  const ny = dx;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  // the box's length along the wind and its width across it
  const L = Math.abs(box.w * dx) + Math.abs(box.h * dy);
  const Wd = Math.abs(box.w * nx) + Math.abs(box.h * ny);
  const bits = (n: number, key: number, v0: number, v1: number): Bit[] =>
    Array.from({ length: n }, (_, i) => ({ lane: hash(i, key, sd), s0: hash(i, key + 1, sd), v: v0 + (v1 - v0) * hash(i, key + 2, sd), ph: hash(i, key + 3, sd) * 6.28, size: hash(i, key + 4, sd) }));
  const streaks = bits(o.streaks ?? 34, 1, 1.4, 2.4);
  const dust = bits(o.dust ?? 14, 11, 0.9, 1.5);
  const veils = bits(o.veils ?? 7, 51, 0.7, 1.1);
  const ash = bits(o.ash ?? 60, 21, 1.1, 2);
  const flakes = bits(o.flakes ?? 22, 31, 0.8, 1.6);
  const sparks = bits(o.sparks ?? 8, 41, 1, 1.8);
  const ground = o.ground ?? 0.8;
  // a dust puff, painted once
  const [puff, px] = makeCanvas(48, 24);
  const pg = px.createRadialGradient(24, 12, 0, 24, 12, 24);
  pg.addColorStop(0, rgba(o.dustCol ?? '#8a7064', 0.5));
  pg.addColorStop(0.5, rgba(o.dustCol ?? '#8a7064', 0.2));
  pg.addColorStop(1, rgba(o.dustCol ?? '#8a7064', 0));
  px.fillStyle = pg;
  px.fillRect(0, 0, 48, 24);
  /** A bit's place at k: along the wind from upwind of the box (wrapping round so the stream never runs dry), and how
   *  much of it shows (inside the gust: behind its front, ahead of its tail). */
  const place = (b: Bit, k: number, lanes: [number, number]) => {
    const tr = gustTravel(k);
    // (along: −0.25 … 1.25 box lengths, wrapped)
    const span = 1.5;
    const along = ((((b.s0 * span + b.v * tr * 2.2) % span) + span) % span) - 0.25;
    const lane = lanes[0] + (lanes[1] - lanes[0]) * b.lane;
    const off = Math.sin(b.ph + along * 5 + k * 6) * 0.02;
    const x = cx + dx * (along - 0.5) * L + nx * (lane - 0.5 + off) * Wd;
    const y = cy + dy * (along - 0.5) * L + ny * (lane - 0.5 + off) * Wd;
    // the gust's front sweeps in from upwind as it builds, its tail follows as it passes
    const front = -0.3 + 1.7 * sstep(0, PEAK + 0.05, k);
    const tail = -0.3 + 1.7 * sstep(PEAK + 0.1, 1, k);
    const vis = sstep(front, front - 0.25, along) * sstep(tail - 0.05, tail + 0.2, along);
    return { x, y, along, vis };
  };
  // (the lanes across the wind that each kind keeps to: dust low along the ground, the rest anywhere)
  const groundLane: [number, number] = dy <= 0 ? [ground - 0.12, 1] : [0, 1 - ground + 0.12];
  const all: [number, number] = [0, 1];
  return {
    draw(ctx, k, a = 1) {
      const env = gustEnv(k);
      if (env <= 0.001 || a <= 0) return;
      const a0 = ctx.globalAlpha;
      ctx.save();
      ctx.lineCap = 'round';
      // sheets of dusty air going by: big, faint, stretched long along the wind
      for (const b of veils) {
        const p = place(b, k, all);
        const al = p.vis * env * a;
        if (al < 0.01) continue;
        const r = (50 + b.size * 70) * (0.8 + env * 0.4);
        ctx.globalAlpha = a0 * al * 0.32;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(dy, dx));
        ctx.drawImage(puff, -r * 2.6, -r * 0.35, r * 5.2, r * 0.7);
        ctx.restore();
      }
      // the dust kicked up off the ground: soft, stretched along the wind at its speed
      for (const b of dust) {
        const p = place(b, k, groundLane);
        const al = p.vis * env * a;
        if (al < 0.01) continue;
        const r = (14 + b.size * 22) * (0.7 + env * 0.6);
        ctx.globalAlpha = a0 * al * 0.8;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(dy, dx));
        ctx.drawImage(puff, -r * (1 + env * 1.2), -r * 0.4, r * 2 * (1 + env * 1.2), r * 0.8);
        ctx.restore();
      }
      ctx.globalAlpha = a0;
      // the streaks: wind made visible by the dust in it, long thin curving lines tapering off behind
      for (const b of streaks) {
        const p = place(b, k, all);
        const al = p.vis * env * a;
        if (al < 0.01) continue;
        const len = (40 + b.size * 110) * (0.3 + env * 0.9);
        const bend = Math.sin(b.ph) * len * 0.12;
        // (one smooth curve from its head back to its tail, bowed across the wind; thin and faint along its length,
        // thicker and brighter over its first part: it tapers off behind)
        const tx = p.x - dx * len;
        const ty = p.y - dy * len;
        const mx = (p.x + tx) / 2 + nx * bend;
        const my = (p.y + ty) / 2 + ny * bend;
        const col = o.streakCol ?? '#f0d0b0';
        const wd = 0.8 + b.size * 1.5;
        ctx.strokeStyle = rgba(col, 0.3 * al);
        ctx.lineWidth = wd * 0.5;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.quadraticCurveTo(mx, my, tx, ty);
        ctx.stroke();
        // (the head: the first 40% of the same curve)
        const q = 0.4;
        const cx1 = p.x + (mx - p.x) * q;
        const cy1 = p.y + (my - p.y) * q;
        const ex = (1 - q) ** 2 * p.x + 2 * (1 - q) * q * mx + q * q * tx;
        const ey = (1 - q) ** 2 * p.y + 2 * (1 - q) * q * my + q * q * ty;
        ctx.strokeStyle = rgba(col, 0.6 * al);
        ctx.lineWidth = wd;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.quadraticCurveTo(cx1, cy1, ex, ey);
        ctx.stroke();
      }
      // ash: specks, each with a short smear behind it at speed
      ctx.globalAlpha = a0;
      for (const b of ash) {
        const p = place(b, k, all);
        const al = p.vis * env * a;
        if (al < 0.02) continue;
        const r = 0.7 + b.size * 1.4;
        const sm = 2 + env * 10 * b.v;
        ctx.strokeStyle = rgba(o.ashCol ?? '#9a8a84', 0.75 * al);
        ctx.lineWidth = r;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - dx * sm, p.y - dy * sm);
        ctx.stroke();
      }
      // flakes: dark, tumbling (their faces turning to us and edge-on), going its way
      for (const b of flakes) {
        const p = place(b, k, all);
        const al = p.vis * env * a;
        if (al < 0.02) continue;
        const r = 2 + b.size * 3.5;
        const turn = b.ph + gustTravel(k) * 14 * b.v;
        ctx.fillStyle = rgba(o.flakeCol ?? '#1c1210', 0.9 * al);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(turn);
        ctx.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(turn * 1.7)));
        ctx.beginPath();
        ctx.moveTo(-r, -r * 0.3);
        ctx.lineTo(r * 0.2, -r * 0.7);
        ctx.lineTo(r, r * 0.1);
        ctx.lineTo(-r * 0.3, r * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // sparks: a few embers still alight, streaking
      ctx.globalCompositeOperation = 'lighter';
      for (const b of sparks) {
        const p = place(b, k, all);
        const al = p.vis * env * a;
        if (al < 0.02) continue;
        const sm = 4 + env * 14;
        ctx.strokeStyle = rgba(o.sparkCol ?? '#ffa040', 0.8 * al);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - dx * sm, p.y - dy * sm);
        ctx.stroke();
        glowFast(ctx, p.x, p.y, 5, o.sparkCol ?? '#ffa040', 0.5 * al);
      }
      ctx.restore();
      ctx.globalAlpha = a0;
    },
  };
}
