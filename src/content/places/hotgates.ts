// The Hot Gates's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import { HG, surfFrame as hgSurf } from '../art/scene-hotgates';
import { glow, foam } from './_kit';

/** The Hot Gates: the sea at the foot of the pass, its surf breaking white on the rocks under the low sun, the hot
 *  springs steaming. A smack sends a big wave crashing in. */
const hotgates: PlaceDef = {
  crop: { cx: 470, cy: 560, w: 430 },
  bezel: '#ffe0a0',
  skip: ['surfStill'],
  loops: [{ box: HG.surf, n: 12, fps: 2.2, rush: 2.6, paint: (c, ph) => hgSurf(c, ph) }],
  fx(g, s) {
    // embers drifting up over the pass from the camp fires
    for (let i = 0; i < 12; i++) {
      const u = (s.t * (0.12 + (i % 4) * 0.03) + i * 0.137) % 1;
      const x = 330 + ((i * 83) % 360) + Math.sin(u * 7 + i) * 14;
      const y = 720 - u * 420;
      glow(g, x, y, 6, '#ffa040', 0.75 * Math.sin(Math.PI * u));
    }
    if (s.still) return;
    // the shields flash as the smack rings off them, the surf surges
    const h = s.hit(0.6);
    for (const [x, r] of HG.shields) if (x < 700) glow(g, x, HG.wall.base - r - 4, r * 2.2, '#ffe8b0', 0.7 * h);
    foam(g, s.sm, 330, 690, 160);
  },
  flash: ['#ffe0a0', 0.4],
  smack(s, emit) {
    for (let i = 0; i < 5; i++) emit('spark', 430 + s.r() * 220, HG.wall.base - 40, (s.r() - 0.5) * 220, -160 - s.r() * 140, 14, 8, 0.4, { grav: 600, fin: 0.01 });
  },
};

registerPlace('hotgates', hotgates);
