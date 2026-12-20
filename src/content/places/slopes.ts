// Ski Slopes's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef, type PlaceState } from '../../art/peelPlaceDefs';
import type { Ctx } from '../../art/util';
import { glow, burst } from './_kit';

// ════════════════════════════ Act 6 · Cold and Dark ════════════════════════════

/** A plume of spindrift streaming off a summit at (x, y), downwind to the right (scene px): soft lit puffs. */
function spindrift(g: Ctx, s: PlaceState, x: number, y: number, len: number, a: number): void {
  for (let i = 0; i < 16; i++) {
    const u = (s.t * 0.22 + i / 16) % 1;
    const px = x + u * len + Math.sin(u * 7 + i) * 8;
    const py = y + u * len * 0.16 + Math.sin(u * 5 + i * 1.3) * 6 - Math.sin(Math.PI * u) * 10;
    const r = 6 + u * 34;
    const al = a * Math.sin(Math.PI * Math.min(1, u * 1.3)) * (1 - u * 0.5);
    g.save();
    const gr = g.createRadialGradient(px - r * 0.2, py - r * 0.25, 0, px, py, r);
    gr.addColorStop(0, `rgba(255,255,255,${(al * 0.8).toFixed(3)})`);
    gr.addColorStop(0.55, `rgba(236,244,255,${(al * 0.4).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(200,216,240,0)');
    g.fillStyle = gr;
    g.fillRect(px - r, py - r, r * 2, r * 2);
    g.restore();
  }
}

/** Alpine Slopes: the Summit's horn against the blue, spindrift streaming off its top on the wind. A smack shakes
 *  loose a burst of powder off the ridge. */
const slopes: PlaceDef = {
  crop: { cx: 1052, cy: 292, w: 420 },
  bezel: '#8a6a4a',
  fx(g, s) {
    if (s.still) return spindrift(g, { ...s, t: 1.3 }, 1050, 148, 280, 0.5);
    spindrift(g, s, 1050, 148, 280, 0.5 + 0.6 * s.hit(1.4));
    const h = s.hit(1.6);
    if (h > 0.01) {
      // a slough of powder sliding down the face from the ridge
      const u = 1 - h;
      for (let i = 0; i < 6; i++) glow(g, 1010 + i * 16 + u * 60, 190 + u * 170 + i * 10, 34 + u * 40, '#ffffff', 0.4 * h);
    }
    burst(g, s.sm, 1050, 170, { n: 16, sp: 200, grav: 160, life: 1.3, r: 6, col: '#e8f2ff', up: 3 });
  },
  flash: ['#ffffff', 0.35],
};

registerPlace('slopes', slopes);
