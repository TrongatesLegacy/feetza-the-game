// Old Town Rooftops's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import type { Ctx } from '../../art/util';
import { BOLT, WASH, gFrame, garmentFrame, lineY } from '../art/scene-oldtown';
import { glow, rain } from './_kit';
import { drawBolt } from './_bolt';

const TOWN_LAYERS = ['farTown', 'tower', 'dome', 'midTown', 'nearTown', 'line'];

/** Old Town Terrace: the campanile against the dusk, the washing on its line flapping in the breeze over the roofs.
 *  A smack: lightning forks behind the tower, the sky flashes and a gust takes the washing. */
const oldtown: PlaceDef = {
  crop: { cx: 724, cy: 330, w: 440 },
  bezel: '#8a7a5a',
  skip: ['laundryStill'],
  front: TOWN_LAYERS,
  frontUnder: true,
  loops: WASH.filter((w) => w.x > 470 && w.x < 980).map((w, i) => {
    const f = gFrame(w);
    return {
      box: { x: w.x - f.cx, y: lineY(w.x) - f.top, w: f.gw, h: f.gh },
      n: 10,
      fps: 7,
      rush: 2.4,
      paint: (c: Ctx, ph: number) => garmentFrame(c, w, (ph + i * 0.23) % 1, 0.9, f.gw, f.gh),
    };
  }),
  under(g, s) {
    // stars coming out over the roofs, and the strike behind the tower
    for (let i = 0; i < 9; i++) {
      const tw = 0.5 + 0.5 * Math.sin(s.t * (1.1 + (i % 3) * 0.6) + i * 2.3);
      glow(g, 520 + ((i * 131) % 420), 130 + ((i * 59) % 150), 8, '#fff8e8', 0.2 + 0.45 * tw * tw);
    }
    if (!s.still) drawBolt(g, s, 600, 60);
  },
  fx(g, s) {
    if (s.still || s.sm > 2.2) return;
    rain(g, s, 470, 100, 520, 470, 40, 0.4 * Math.min(1, (2.2 - s.sm) / 0.8));
  },
  flash: ['#c8d4ff', 0.45],
  smack(s) {
    s.mem.bolt = Math.floor(s.r() * BOLT.n);
  },
};

registerPlace('oldtown', oldtown);
