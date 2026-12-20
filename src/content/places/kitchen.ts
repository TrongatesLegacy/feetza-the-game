// Nonna's Kitchen's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type Box, type PlaceDef } from '../../art/peelPlaceDefs';
import { flameFrame, steamFrame } from '../../game/sceneAnim';
import { GAS, KN, SAUCE_BOX, sauceSurface, spoon } from '../art/scene-kitchen';
import { glow, burst } from './_kit';

// ════════════════════════════ Act 4 · Home Cooking ════════════════════════════

const P_ = KN.pot;
const STEAM_BOX: Box = { x: P_.x - 130, y: P_.y - P_.h + 14 - 320, w: 260, h: 320 };
const GAS_BOX: Box = { x: P_.x - (P_.w + 10) / 2, y: KN.stove.top - 30, w: P_.w + 10, h: 30 };

/** Nonna's Kitchen: the big pot of sauce rolling and bubbling on its blue gas ring, steam billowing up into the hood.
 *  A smack boils it up: the sauce churns, steam bursts and it spits. */
const kitchen: PlaceDef = {
  crop: { cx: 236, cy: 410, w: 380 },
  bezel: '#b8683a',
  skip: ['fxStill'],
  loops: [
    {
      box: GAS_BOX,
      n: 10,
      fps: 14,
      add: true,
      alpha: 0.85,
      flare: 0.8,
      paint: (c, ph) => {
        const bw = GAS_BOX.w;
        const n = Math.round(bw / 22);
        for (let i = 0; i < n; i++) {
          c.save();
          c.translate((i + 0.5) * (bw / n) - 9, 6);
          flameFrame(c, 18, 24, (ph + i * 0.37) % 1, GAS, 1, i);
          c.restore();
        }
      },
    },
    {
      box: SAUCE_BOX,
      n: 16,
      fps: 8,
      rush: 2.5,
      paint: (c, ph) => {
        c.translate(-SAUCE_BOX.x, -SAUCE_BOX.y);
        sauceSurface(c, ph);
      },
    },
    {
      box: STEAM_BOX,
      n: 12,
      fps: 8,
      rush: 2,
      alpha: (s) => 0.9 + 0.4 * s.hit(1),
      paint: (c, ph) => steamFrame(c, 260, 320, ph, { a: 0.42, lit: '#fff8ee', body: '#efe8e2', shade: '#a89aa0', seed: 2, n: 8 }),
    },
  ],
  under(g) {
    glow(g, P_.x, KN.stove.top - 8, 140, '#4a8aff', 0.22, 0.3);
  },
  fx(g, s) {
    spoon(g);
    // the sauce spits: blobs thrown up off the surface and falling back into the pot
    if (!s.still) burst(g, s.sm, P_.x, P_.y - P_.h - 4, { n: 12, sp: 300, grav: 1100, life: 0.6, r: 8, col: '#c8301a', up: 1.6 });
  },
  smack(s, emit) {
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI / 2 + (s.r() - 0.5) * 1.4;
      const sp = 160 + s.r() * 140;
      emit('sauce', P_.x + (s.r() - 0.5) * 120, P_.y - P_.h, Math.cos(a) * sp, Math.sin(a) * sp - 40, 11 + s.r() * 4, 9, 0.4, { grav: 800, fin: 0.01 });
    }
    emit('steam', P_.x, P_.y - P_.h - 40, 0, -80, 40, 100, 0.9, { drag: 2, a: 0.6 });
  },
};

registerPlace('kitchen', kitchen);
