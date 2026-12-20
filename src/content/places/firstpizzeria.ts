// The First Pizzeria's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import { FIRE as FP_FIRE, mouthPath as fpMouth } from '../art/scene-firstpizzeria';
import { fireFrame as lbFire } from '../art/sceneBits';
import { glow, embers } from './_kit';

const FP_W = FP_FIRE.w + 24;
const FP_H = FP_FIRE.h + 12;
const FP_X0 = FP_FIRE.x - FP_W / 2;
const FP_Y0 = FP_FIRE.y + 2 - FP_H;

/** The First Pizzeria: the first oven, a dome of clay under the stars at the edge of the world, its fire breathing
 *  in the mouth. A smack makes it flare and kicks embers out. */
const firstpizzeria: PlaceDef = {
  crop: { cx: FP_FIRE.x - 30, cy: 520, w: 520 },
  bezel: '#8a6a4a',
  skip: ['fireStill'],
  loops: [
    {
      box: { x: FP_X0, y: FP_Y0, w: FP_W, h: FP_H },
      n: 12,
      fps: 10,
      add: true,
      flare: 1,
      rush: 1.4,
      paint: (c, ph) => {
        c.save();
        c.translate(-FP_X0, -FP_Y0);
        fpMouth(-3)(c);
        c.clip();
        c.translate(FP_X0, FP_Y0);
        lbFire(c, FP_W / 2, FP_H - 2, FP_FIRE.w, FP_FIRE.h, ph, { tongues: 5, seed: 1.3 });
        c.restore();
      },
    },
  ],
  fx(g, s) {
    const fl = 0.85 + 0.1 * Math.sin(s.t * 6.3) + 0.05 * Math.sin(s.t * 11.1);
    glow(g, FP_FIRE.x, FP_FIRE.y - 18, 90, '#ff7a2a', 0.35 * fl, 0.4);
    glow(g, FP_FIRE.x, FP_FIRE.y - 50, 160, '#ffb050', 0.5 * s.hit(0.7));
    // the oven's warm light on its dome and the ground, and the stars over it
    glow(g, FP_FIRE.x, FP_FIRE.y - 80, 260, '#ff9a4a', 0.12 * fl);
    for (let i = 0; i < 8; i++) {
      const tw = 0.5 + 0.5 * Math.sin(s.t * (1.2 + (i % 3) * 0.5) + i * 1.9);
      glow(g, 1430 + ((i * 113) % 470), 290 + ((i * 47) % 90), 8, '#fff8e0', 0.2 + 0.5 * tw * tw);
    }
  },
  flash: ['#ffcc90', 0.4],
  // (no smoke: on the peel's first slice it read as a smudge on the cheese)
  smack: (s, emit) => embers(s, emit, FP_FIRE.x, FP_FIRE.y - 100, 90, 10, false),
};

registerPlace('firstpizzeria', firstpizzeria);
