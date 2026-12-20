// Rooftop Slice's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type Box, type PlaceDef } from '../../art/peelPlaceDefs';
import { BULBS as RT_BULBS, RT } from '../art/scene-rooftop';
import { smokeFrame as rtSmoke } from '../art/sceneBits';
import { glow } from './_kit';

const RT_SMOKE: Box = { x: RT.chimney.x + 4 - 150 * 0.55, y: RT.chimney.y - 40 - 340 * 1.1, w: 165, h: 374 };

/** Rooftop Slice: the chimney stack over the herb boxes, its smoke billowing up and leaning off on the evening breeze,
 *  the festoon bulbs glowing over the skyline. A smack puffs a burst of smoke out of the pots and jolts the bulbs. */
const rooftop: PlaceDef = {
  crop: { cx: 1585, cy: 400, w: 330 },
  bezel: '#a8784a',
  loops: [
    {
      box: RT_SMOKE,
      n: 12,
      fps: 7,
      rush: 2.2,
      alpha: (s) => 0.95 + 0.4 * s.hit(1.2),
      paint: (c, ph) => {
        c.scale(1.1, 1.1);
        rtSmoke(c, 150, 340, ph, { lit: '#fff0d8', body: '#c8bcc0', shade: '#6a6080', wind: 0.55, lobes: 10, a: 0.55 });
      },
    },
  ],
  fx(g, s) {
    // the festoon bulbs, each its own shimmer; a smack jolts them
    const h = s.hit(0.6);
    for (let i = 0; i < RT_BULBS.length; i++) {
      const [x, y] = RT_BULBS[i];
      if (x < 1360 || x > 1820) continue;
      const sh = 0.85 + 0.1 * Math.sin(s.t * 2.1 + i * 1.37) + 0.05 * Math.sin(s.t * 7.3 + i * 4.1) + 0.6 * h;
      const dy = 6 * h * Math.sin(s.sm * 14 + i);
      glow(g, x, y + 13 + dy, 26, '#ffc070', 0.4 * sh);
      glow(g, x, y + 13 + dy, 7, '#fff4d8', 0.75 * sh);
    }
  },
  smack(s, emit) {
    emit('smoke', RT.chimney.x, RT.chimney.y - 50, 20, -90, 34, 90, 1, { drag: 1.6, a: 0.6 });
    emit('smoke', RT.chimney.x + 20, RT.chimney.y - 60, 50, -70, 28, 70, 0.9, { drag: 1.6, a: 0.5 });
    for (let i = 0; i < 4; i++) emit('ember', RT.chimney.x + (s.r() - 0.5) * 30, RT.chimney.y - 50, (s.r() - 0.5) * 120, -200 - s.r() * 120, 12, 6, 0.5, { grav: 200, drag: 1 });
  },
};

registerPlace('rooftop', rooftop);
