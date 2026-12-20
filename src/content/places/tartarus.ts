// Tartarus's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import { P as TA_P, SOUL, TA, pz } from '../art/scene-tartarus';
import { glow, brazierLoop } from './_kit';

const TA_R = (() => {
  const [X, z] = TA.braziers[1];
  return { at: TA_P(X, TA.bowlY, z), kk: pz(z) };
})();

/** Tartarus: a soul-fire burning blue on its tripod by the Styx, the ferryman's lantern on the dark water, the lava
 *  falling in the cavern behind. A smack makes the blue fire roar and souls of light rise off it. */
const tartarus: PlaceDef = {
  crop: { cx: 1236, cy: 470, w: 420 },
  bezel: '#5a6a8a',
  skip: ['soulFire'],
  loops: [brazierLoop(TA_R.at, TA_R.kk * 0.21, [SOUL.deep, SOUL.body, SOUL.core], 5, 11)],
  fx(g, s) {
    const [x, y] = TA_R.at;
    const fl = 0.85 + 0.1 * Math.sin(s.t * 7.3) + 0.05 * Math.sin(s.t * 12.1);
    glow(g, x, y - TA_R.kk * 0.14, TA_R.kk * 0.55, '#4fb8ff', 0.22 * fl + 0.5 * s.hit(0.8));
  },
  smack(s, emit) {
    const [x, y] = TA_R.at;
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (s.r() - 0.5) * 1.8;
      const sp = 200 + s.r() * 200;
      emit('sparkB', x + (s.r() - 0.5) * 50, y - 20, Math.cos(a) * sp * 0.7, Math.sin(a) * sp * 0.7, 13 + s.r() * 5, 6, 0.45 + s.r() * 0.2, { grav: -60, drag: 1.2, fin: 0.02 });
    }
  },
};

registerPlace('tartarus', tartarus);
