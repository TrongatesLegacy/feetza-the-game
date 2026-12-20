// Roller Rink's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import { BALL_F, RK, ballChain, ballFrame } from '../art/scene-rink';
import { P2, glow, swingOf } from './_kit';

const BALL = RK.ball;
const HINGE_Y = RK.chord + 18;
const SPECKS = Array.from({ length: 26 }, (_, i) => ({ a: (i / 26) * P2 + (i % 3) * 0.4, d: 0.35 + ((i * 37) % 11) / 16, col: ['#ffffff', '#ffd0f0', '#c8d8ff', '#fff0c0'][i % 4] }));

/** Roller Rink: the mirror ball turning on its chain under the truss, throwing flecks of light round the walls. A
 *  smack swings it and the flecks flare. */
const rink: PlaceDef = {
  crop: { cx: 960, cy: 222, w: 240 },
  bezel: '#c9b8d8',
  skip: ['ball'],
  loops: [
    {
      box: { x: BALL.x - BALL_F / 2, y: BALL.y - BALL_F / 2, w: BALL_F, h: BALL_F },
      n: 6,
      fps: 2.2,
      rush: 2,
      at: (s) => ({ rot: swingOf(s), px: BALL.x, py: HINGE_Y }),
      paint: (c, ph) => ballFrame(c, ph),
    },
  ],
  under(g, s) {
    g.save();
    g.translate(BALL.x, HINGE_Y);
    g.rotate(swingOf(s));
    g.translate(-BALL.x, -HINGE_Y);
    ballChain(g, BALL.x, HINGE_Y, BALL.y - BALL.r - 4);
    g.restore();
  },
  fx(g, s) {
    // the flecks it throws: wheeling round the walls, brighter after a smack
    const turn = s.t * 0.35;
    const h = s.hit(1);
    for (const sp of SPECKS) {
      const a = sp.a + turn;
      const x = BALL.x + Math.cos(a) * 520 * sp.d;
      const y = BALL.y + 40 + Math.sin(a) * 200 * sp.d;
      const front = Math.cos(a * 2 + 1) * 0.5 + 0.5;
      glow(g, x, y, 14 + 6 * h, sp.col, (0.4 + 0.5 * front) * (1 + 1 * h), 0.7);
    }
    // its glints
    const sw = swingOf(s);
    const bx = BALL.x + Math.sin(-sw) * (BALL.y - HINGE_Y);
    for (let i = 0; i < 3; i++) {
      const u = (s.t * 0.7 + i / 3) % 1;
      const tw = Math.sin(Math.PI * u);
      glow(g, bx - 20 + i * 18, BALL.y - 18 + i * 16, 14, '#ffffff', 0.7 * tw * tw);
    }
    glow(g, bx, BALL.y, 120, '#c8b8ff', 0.1 + 0.2 * h);
  },
  smack(s, emit) {
    for (let i = 0; i < 6; i++) {
      const a = s.r() * P2;
      emit('glint', BALL.x + Math.cos(a) * 40, BALL.y + Math.sin(a) * 40, Math.cos(a) * (80 + s.r() * 60), Math.sin(a) * (80 + s.r() * 60), 12 + s.r() * 6, 4, 0.4, { drag: 1.6 });
    }
  },
};

registerPlace('rink', rink);
