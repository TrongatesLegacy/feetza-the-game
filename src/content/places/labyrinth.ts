// The Labyrinth's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import { LB, P as LB_P, ppu } from '../art/scene-labyrinth';
import { glow, embers, brazierLoop } from './_kit';

// ════════════════════════════ Act 9 · Greek Myths ════════════════════════════



const LB_NEAR = (() => {
  const [X, z] = LB.braziers[0];
  return { at: LB_P(X, LB.bowlY, z), kk: ppu(z) };
})();

/** The Labyrinth: the near brazier burning in the corridor of the maze, the far ones down it towards the door,
 *  torchlight on the painted walls. A smack makes the fire roar up and throws embers. */
const labyrinth: PlaceDef = {
  crop: { cx: 640, cy: 430, w: 420 },
  bezel: '#c9873a',
  skip: ['fireStill'],
  loops: [
    brazierLoop(LB_NEAR.at, LB_NEAR.kk * 0.5, ['#ff4a12', '#ffa024', '#ffe8a0'], 6, 12),
    ...LB.braziers.slice(2, 3).map(([X, z]) => brazierLoop(LB_P(X, LB.bowlY, z), ppu(z) * 0.5, ['#ff4a12', '#ffa024', '#ffe8a0'], 6, 13)),
  ],
  fx(g, s) {
    const [x, y] = LB_NEAR.at;
    const fl = 0.85 + 0.1 * Math.sin(s.t * 8.3) + 0.05 * Math.sin(s.t * 13.1);
    glow(g, x, y - LB_NEAR.kk * 0.15, LB_NEAR.kk * 0.5, '#ff8a3a', 0.25 * fl + 0.45 * s.hit(0.8));
  },
  smack: (s, emit) => embers(s, emit, LB_NEAR.at[0], LB_NEAR.at[1] - 90, 80, 10),
};

registerPlace('labyrinth', labyrinth);
