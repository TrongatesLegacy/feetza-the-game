// Shack Attack Beach Bar's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type Box, type PlaceDef } from '../../art/peelPlaceDefs';
import { BH, CUSP, CUSPS, FLAG, GLIT, SURF, flagFrame, glitterFrame, grade as beachGrade, surfFrame } from '../art/scene-beach';
import { glow, burst, foam } from './_kit';

// ════════════════════════════ Act 2 · Summer Rush ════════════════════════════

const SURF_BOX: Box = { x: 380, y: SURF.y0, w: 440, h: SURF.h };

/** Shack Attack Beach Bar: the surf rolling up the sand under the low sun, the glitter on the sea, the sandcastle's
 *  flag fluttering. A smack sends a surge up the beach in a burst of spray. */
const beach: PlaceDef = {
  crop: { cx: 600, cy: 520, w: 360 },
  bezel: '#b8945a',
  skip: ['surfStill', 'glitterStill', 'flagStill'],
  loops: [
    {
      box: { x: BH.sun.x - GLIT.w / 2, y: BH.horizon + 1, w: GLIT.w, h: GLIT.h },
      n: 10,
      fps: 5,
      add: true,
      alpha: 0.9,
      paint: (c, ph) => glitterFrame(c, ph),
    },
    {
      box: SURF_BOX,
      n: 14,
      fps: 1.6,
      rush: 2.6,
      paint: (c, ph) => {
        c.save();
        c.translate(-SURF_BOX.x, -SURF_BOX.y);
        for (const cu of CUSPS) {
          const dx = cu.dx;
          if (960 + dx + SURF.w / 2 < SURF_BOX.x || 960 + dx - SURF.w / 2 > SURF_BOX.x + SURF_BOX.w) continue;
          c.save();
          c.translate(960 + dx, 0);
          c.scale(cu.flip ? -1 : 1, 1);
          c.translate(-960, 0);
          surfFrame(c, (ph + 0.5 + cu.lag) % 1);
          c.restore();
        }
        beachGrade(c);
        c.restore();
        void CUSP;
      },
    },
    { box: { x: FLAG.x - 2, y: FLAG.y - 2, w: FLAG.w, h: FLAG.h }, n: 8, fps: 8, rush: 1.5, paint: (c, ph) => flagFrame(c, ph) },
  ],
  fx(g, s) {
    // the surge's foam bursting white along the shore, spray thrown up
    if (s.still) return;
    const h = s.hit(1.1);
    if (h > 0.01) glow(g, 600, BH.shore + 10, 200, '#f4fcff', 0.5 * h, 0.22);
    foam(g, s.sm, 600, BH.shore + 6, 220);
    burst(g, s.sm, 600, BH.shore, { n: 14, sp: 260, grav: 700, life: 0.8, r: 7, col: '#bfe6fa' });
  },
  smack(s, emit) {
    for (let i = 0; i < 4; i++) emit('drop', 520 + s.r() * 160, BH.shore - 20, (s.r() - 0.5) * 200, -220 - s.r() * 120, 9 + s.r() * 3, 7, 0.4, { grav: 700, fin: 0.01 });
  },
};

registerPlace('beach', beach);
