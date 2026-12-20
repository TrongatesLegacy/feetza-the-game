// Alpine Lodge's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import { FIRE_H as LG_FH, FIRE_W as LG_FW, LG, hearthFrame } from '../art/scene-lodge';
import { glow, embers } from './_kit';

// ════════════════════════════ Act 3 · Out of This World ════════════════════════════

/** Alpine Lodge: the hearth's fire licking up behind the andirons, the room's warm glow. A smack makes it flare and
 *  sends sparks up the chimney. */
const lodge: PlaceDef = {
  crop: { cx: 250, cy: 572, w: 420 },
  bezel: '#6a564a',
  skip: ['fire'],
  front: ['andirons'],
  loops: [
    { box: { x: LG.fire.x - LG_FW / 2, y: LG.fire.y - 4 - LG_FH, w: LG_FW, h: LG_FH }, n: 8, fps: 10, add: true, flare: 1, rush: 1.4, paint: (c, ph) => hearthFrame(c, LG_FW, LG_FH, ph) },
  ],
  under(g, s) {
    const br = 0.85 + 0.1 * Math.sin(s.t * 2.3) + 0.05 * Math.sin(s.t * 6.1);
    glow(g, LG.fire.x, LG.fire.y - 70, 170, '#ff6a20', 0.3 * br, 0.9);
  },
  fx(g, s) {
    const br = 0.85 + 0.1 * Math.sin(s.t * 2.3 + 1) + 0.05 * Math.sin(s.t * 7.1);
    glow(g, LG.fire.x, LG.fire.y - 60, 200, '#ff7a2a', 0.16 * br + 0.5 * s.hit(0.7));
  },
  flash: ['#ffcc90', 0.4],
  smack: (s, emit) => embers(s, emit, LG.fire.x, LG.fire.y - 130, 140, 10),
};

registerPlace('lodge', lodge);
