// The Pier's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import { GULL_CALL, GULL_FH, GULL_FW, GULL_IDLE, PR, gullStandFrame } from '../art/scene-pier';
import { glow, burst, foam } from './_kit';

// ════════════════════════════ Act 5 · Sea and Skates ════════════════════════════

/** The Pier: the gull on its post over the rail, the sea and the sky behind; it breathes and tilts its head, and
 *  now and then throws its head back to call. A smack makes it squawk, and spray comes over the rail. */
const pier: PlaceDef = {
  crop: { cx: 1296, cy: 530, w: 270 },
  bezel: '#4a7a6a',
  skip: ['gull'],
  loops: [
    {
      box: { x: PR.gull.x - 0.42 * GULL_FW, y: PR.gull.y + 4 - GULL_FH, w: GULL_FW, h: GULL_FH },
      n: GULL_IDLE + GULL_CALL,
      fps: 1.6,
      segs: [
        [0, GULL_IDLE],
        [GULL_IDLE, GULL_IDLE + GULL_CALL],
      ],
      show: (s) => {
        // a call every so often, and one when it's smacked
        const sinceCall = Math.min(s.sm, (s.t + 3) % 11);
        if (sinceCall < 1.6) return GULL_IDLE + Math.min(GULL_CALL - 1.01, (sinceCall / 1.6) * GULL_CALL);
        return (s.t * 1.6) % GULL_IDLE;
      },
      paint: (c, _ph, i) => gullStandFrame(c, i),
    },
  ],
  under(g, s) {
    // the sea: glints winking on it, a swell's light running in
    for (let i = 0; i < 12; i++) {
      const u = (s.t * (0.5 + (i % 3) * 0.2) + i * 0.29) % 1;
      const x = 1170 + ((i * 89) % 260);
      const y = PR.hz + 12 + ((i * 37) % 150);
      glow(g, x, y, 9, '#ffffff', 0.7 * Math.sin(Math.PI * u) ** 4);
    }
    const sw = (s.t * 0.12) % 1;
    glow(g, 1300, PR.hz + 20 + sw * 220, 260, '#e0f6ff', 0.1 * Math.sin(Math.PI * sw), 0.1);
  },
  fx(g, s) {
    if (s.still) return;
    foam(g, s.sm, 1290, PR.deck - 40, 240);
    burst(g, s.sm, 1290, PR.deck - 50, { n: 14, sp: 280, grav: 700, life: 0.8, r: 7, col: '#bfe6fa' });
  },
  smack(_s, emit) {
    emit('feather', PR.gull.x, PR.gull.y - 60, 40, -70, 16, 14, 1.1, { grav: 50, drag: 1.6, spin: 3 });
  },
};

registerPlace('pier', pier);
