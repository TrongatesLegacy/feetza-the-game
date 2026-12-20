// Trattoria Nonna's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import { steamFrame } from '../../game/sceneAnim';
import { FIRE as TR_FIRE, fireFrame as trFire } from '../art/scene-trattoria';
import { glow, embers } from './_kit';

// ════════════════════════════ Act 1 · Opening Night ════════════════════════════

/** Trattoria Nonna: the wood oven's mouth, its fire rolling across the vault, smoke curling up the dome. A smack
 *  makes the fire flare and kicks embers out of the mouth. */
const trattoria: PlaceDef = {
  crop: { cx: 282, cy: 486, w: 360 },
  bezel: '#c08a4a',
  skip: ['ovenFire'],
  loops: [
    { box: { x: TR_FIRE.x, y: TR_FIRE.y, w: TR_FIRE.w, h: TR_FIRE.h }, n: 12, fps: 11, add: true, flare: 1.1, rush: 1.4, paint: (c, ph) => trFire(c, ph) },
    {
      box: { x: 186, y: 134, w: 200, h: 320 },
      n: 10,
      fps: 5,
      alpha: 0.85,
      paint: (c, ph) => steamFrame(c, 200, 320, ph, { a: 0.3, lit: '#d8b8a0', body: '#6a5448', shade: '#2a1a14', lean: 0.25, seed: 3, n: 7 }),
    },
  ],
  fx(g, s) {
    // the coals' glow breathing on the ledge, and the smack's flare lighting the arch
    const br = 0.8 + 0.12 * Math.sin(s.t * 2.1) + 0.08 * Math.sin(s.t * 5.3);
    glow(g, 262, 586, 120, '#ff7a24', 0.16 * br, 0.5);
    glow(g, 280, 540, 190, '#ffc060', 0.85 * s.hit(0.7));
  },
  flash: ['#ffd8a0', 0.45],
  smack: (s, emit) => embers(s, emit, 280, 470, 110),
};

registerPlace('trattoria', trattoria);
