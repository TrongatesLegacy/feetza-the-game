// Jotunheim Ice Fields's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import { JH, aurora } from '../art/scene-jotunheim';
import { glow, burst } from './_kit';

// ════════════════════════════ Act 8 · Norse ════════════════════════════

const JH_X0 = 460;

/** Jotunheim: the giant's sword frozen in the ice under the northern lights, the aurora's curtains rippling across
 *  the stars. A smack: the aurora flares and the wind throws snow off the ice. */
const jotunheim: PlaceDef = {
  crop: { cx: 700, cy: 330, w: 460 },
  bezel: '#7a96b0',
  skip: ['auroraStill'],
  frontFrom: 'aurora',
  frontUnder: true,
  loops: [
    {
      box: { x: JH_X0, y: 0, w: 480, h: JH.auroraH },
      n: 9,
      fps: 1.1,
      add: true,
      flare: 1.2,
      rush: 2,
      paint: (c, ph) => {
        c.translate(-JH_X0, 0);
        aurora(c, ph);
      },
    },
  ],
  fx(g, s) {
    // snow blowing low over the ice
    for (let i = 0; i < 18; i++) {
      const u = (s.t * (0.18 + (i % 4) * 0.04) + i * 0.21) % 1;
      const x = 470 + u * 480;
      const y = 520 + ((i * 37) % 90) + Math.sin(u * 6 + i) * 10;
      glow(g, x, y, 4 + (i % 3) * 2, '#ffffff', (0.4 + 0.4 * s.hit(1)) * Math.sin(Math.PI * u));
    }
    if (!s.still) burst(g, s.sm, 700, 560, { n: 18, sp: 220, grav: 120, life: 1.2, r: 6, col: '#eef6ff', up: 2.6 });
  },
  flash: ['#a0ffd8', 0.45],
};

registerPlace('jotunheim', jotunheim);
