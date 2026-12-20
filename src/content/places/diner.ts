// Neon Diner '86's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type Box, type PlaceDef } from '../../art/peelPlaceDefs';
import { ARCH_FOOT, JK, PIL, REC, archFrame, domeGlass, pilasterFrame, recordFrame, tonearm } from '../art/scene-diner';
import { glow } from './_kit';

const ARCH_BOX: Box = { x: JK.x0 - 12, y: JK.top - 12, w: JK.w + 24, h: ARCH_FOOT - JK.top + 22 };
const PIL_BOX: Box = { x: PIL.xs[0] - 2, y: PIL.y0 - 2, w: PIL.xs[1] - PIL.xs[0] + PIL.w + 4, h: PIL.y1 - PIL.y0 + 4 };
const REC_BOX: Box = { x: REC.x - REC.rx - 6, y: REC.y - REC.ry - 4, w: REC.rx * 2 + 12, h: REC.ry * 2 + 12 };

/** Neon Diner '86: the jukebox, its bubbling arch tubes cycling colour, the record spinning under the dome. A smack
 *  makes the needle skip (the record jerks back) and the tubes surge. */
const diner: PlaceDef = {
  crop: { cx: 1790, cy: 446, w: 260 },
  bezel: '#c7ccd4',
  skip: ['jukeLit'],
  loops: [
    {
      box: ARCH_BOX,
      n: 12,
      fps: 6,
      flare: 0.7,
      rush: 2,
      paint: (c, ph) => {
        c.translate(-ARCH_BOX.x, -ARCH_BOX.y);
        archFrame(c, ph);
      },
    },
    {
      box: PIL_BOX,
      n: 12,
      fps: 8,
      flare: 0.5,
      paint: (c, ph) => {
        c.translate(-PIL_BOX.x, -PIL_BOX.y);
        pilasterFrame(c, ph);
      },
    },
    {
      box: REC_BOX,
      n: 12,
      fps: 14,
      rush: -3,
      paint: (c, ph) => {
        c.translate(-REC_BOX.x, -REC_BOX.y);
        recordFrame(c, ph);
      },
    },
  ],
  fx(g, s) {
    tonearm(g);
    // its colour wheel turning behind the arch
    const hue = (s.t * 0.15) % 1;
    const col = ['#ff7ad9', '#ffb02a', '#2ac8ff', '#7dff9a'][Math.floor(hue * 4)];
    glow(g, JK.x, JK.cy - 20, 150, col, 0.12 + 0.25 * s.hit(0.5));
    glow(g, JK.x, JK.cy, 170, '#ff7ad9', 0.14);
    domeGlass(g);
    // the surge throws sparkles round the arch
    if (!s.still && s.sm < 0.7)
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (1.05 + (i / 6) * 0.9);
        const tw = Math.sin(Math.PI * Math.min(1, (s.sm - i * 0.04) / 0.5));
        if (tw > 0) glow(g, JK.x + Math.cos(a) * (JK.R0 - 10), JK.cy + Math.sin(a) * (JK.R0 - 10), 16, '#ffffff', 0.9 * tw);
      }
  },
  flash: ['#ffd0f0', 0.35],
};

registerPlace('diner', diner);
