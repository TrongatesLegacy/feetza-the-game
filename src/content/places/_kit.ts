// The place peels' shared touches (src/content/places/*.ts): glows, rain, bursts of specks, foam, embers, a hinge's
// swing and the braziers' fire loop, in scene px.

import { type PlaceState, type PlaceEmit, type LoopDef } from '../../art/peelPlaceDefs';
import { type Ctx, rgba } from '../../art/util';
import { fireFrame as lbFire } from '../art/sceneBits';

export const P2 = Math.PI * 2;

/** A soft round glow (added light), in scene px. */
export function glow(g: Ctx, x: number, y: number, r: number, col: string, a: number, sy = 1): void {
  if (a <= 0.005) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.translate(x, y);
  g.scale(1, sy);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
  gr.addColorStop(0, rgba(col, Math.min(1, a)));
  gr.addColorStop(0.45, rgba(col, Math.min(1, a) * 0.45));
  gr.addColorStop(1, rgba(col, 0));
  g.fillStyle = gr;
  g.fillRect(-r, -r, r * 2, r * 2);
  g.restore();
}

/** Rain driving through the window (kept inside it: the window clips it), streaks slanting in the wind. */
export function rain(g: Ctx, s: PlaceState, x0: number, y0: number, w: number, h: number, n: number, a: number): void {
  g.save();
  g.strokeStyle = `rgba(206,220,255,${a.toFixed(3)})`;
  g.lineWidth = 1.8;
  g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const u = (s.t * (1.5 + (i % 3) * 0.3) + i * 0.173) % 1;
    const x = x0 + ((i * 97) % w) - u * 60;
    const y = y0 + u * h;
    g.moveTo(x, y);
    g.lineTo(x - 7, y + 26);
  }
  g.stroke();
  g.restore();
}

/** Soft lit specks thrown out from (x, y) inside the window after a smack and falling back (snow, spray, sauce,
 *  sparks): t seconds since the smack, kept inside the window by its clip. */
export function burst(g: Ctx, t: number, x: number, y: number, o: { n: number; sp: number; grav: number; life: number; r: number; col: string; add?: boolean; up?: number; seed?: number }): void {
  if (t < 0 || t > o.life) return;
  const k = t / o.life;
  for (let i = 0; i < o.n; i++) {
    const a = -Math.PI / 2 + (((i * 0.618 + (o.seed ?? 0)) % 1) - 0.5) * (o.up ?? 2.4);
    const sp = o.sp * (0.55 + ((i * 0.377) % 1) * 0.6);
    const px = x + Math.cos(a) * sp * t;
    const py = y + Math.sin(a) * sp * t + 0.5 * o.grav * t * t;
    const al = (1 - k) * (1 - k);
    const r = o.r * (0.7 + ((i * 0.53) % 1) * 0.6);
    if (o.add) glow(g, px, py, r * 2, o.col, al);
    else {
      const gr = g.createRadialGradient(px - r * 0.3, py - r * 0.3, 0, px, py, r);
      gr.addColorStop(0, rgba('#ffffff', al));
      gr.addColorStop(0.45, rgba(o.col, al * 0.9));
      gr.addColorStop(1, rgba(o.col, 0));
      g.fillStyle = gr;
      g.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }
}

/** A white foam burst (soft lit puffs) rising off the water at (x, y) after a smack. */
export function foam(g: Ctx, t: number, x: number, y: number, w: number): void {
  if (t < 0 || t > 1.1) return;
  const k = t / 1.1;
  for (let i = 0; i < 7; i++) {
    const px = x + (i / 6 - 0.5) * w * (1 + k * 0.4);
    const py = y - (20 + (i % 3) * 14) * Math.sin(Math.PI * Math.min(1, k * 1.6)) - k * 20;
    const r = 18 + k * 30 + (i % 2) * 8;
    const gr = g.createRadialGradient(px - r * 0.25, py - r * 0.3, 0, px, py, r);
    gr.addColorStop(0, rgba('#ffffff', 0.85 * (1 - k)));
    gr.addColorStop(0.55, rgba('#e8f6ff', 0.45 * (1 - k)));
    gr.addColorStop(1, rgba('#bfe0f0', 0));
    g.fillStyle = gr;
    g.fillRect(px - r, py - r, r * 2, r * 2);
  }
}

/** A fire's smack: embers kicked up and out from (x, y) across w, and a puff of smoke. */
export function embers(s: PlaceState, emit: PlaceEmit, x: number, y: number, w: number, n = 9, smoke = true): void {
  const k = Math.round(n * (0.5 + 0.5 * s.calm));
  for (let i = 0; i < k; i++) {
    const a = -Math.PI / 2 + (s.r() - 0.5) * 2.2;
    const sp = 200 + s.r() * 180;
    emit('ember', x + (s.r() - 0.5) * w, y + s.r() * 20, Math.cos(a) * sp, Math.sin(a) * sp - 60, 13 + s.r() * 6, 6, 0.45 + s.r() * 0.25, { grav: 300, drag: 1.4, fin: 0.02 });
  }
  if (smoke) emit('smoke', x, y - 60, (s.r() - 0.5) * 30, -90, 34, 80, 0.8, { drag: 2, a: 0.5 });
}

export function swingOf(s: PlaceState): number {
  const idle = 0.03 * Math.sin(s.t * 0.9) * s.calm;
  if (s.still) return 0;
  return idle + 0.16 * s.calm * Math.exp(-s.sm * 1.6) * Math.sin(s.sm * 6.5);
}

export const LB_FW = 150;
export const LB_FH = 200;

/** A brazier's fire loop for the labyrinth and Tartarus: painted where the scene's own loop goes (its tripod at X, z
 *  in the scene's projection), the scene's fire painter at the brazier's size. */
export function brazierLoop(at: [number, number], size: number, cols: [string, string, string], tongues: number, fps: number): LoopDef {
  const [x, y] = at;
  const s = size / (LB_FW * 0.85);
  const w = LB_FW * s;
  const h = LB_FH * s;
  return {
    box: { x: x - w / 2, y: y - h * ((LB_FH - 8) / LB_FH), w, h },
    n: 10,
    fps,
    add: true,
    flare: 1,
    rush: 1.4,
    paint: (c, ph) => {
      c.scale(s, s);
      lbFire(c, LB_FW / 2, LB_FH - 8, LB_FW * 0.85, LB_FH * 0.85, ph, { tongues, seed: 3, cols });
    },
  };
}
