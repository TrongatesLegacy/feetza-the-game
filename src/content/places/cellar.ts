// Haunted Cellar's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import { flameFrame } from '../../game/sceneAnim';
import { CX, FLAME, GH, GHOST_N, GW, SHRIEK_N, WARM, ghostFrame } from '../art/scene-cellar';
import { glow } from './_kit';

const CANDLE3 = CX.candles[2];
const GHOST_AT = { x: 1040, y: 420 };

/** The Haunted Cellar: the arch onto the old cellar behind its iron gate, a candle burning on the wine rack; now and
 *  then a ghost drifts up in the dark of the arch. A smack brings one shrieking out, and the candle gutters. */
const cellar: PlaceDef = {
  crop: { cx: 1150, cy: 410, w: 400 },
  bezel: '#6a5a4a',
  skip: ['flamesStill'],
  loops: [
    {
      box: { x: CANDLE3.x - FLAME.w / 2, y: CANDLE3.y + 4 - FLAME.h, w: FLAME.w, h: FLAME.h },
      n: 10,
      fps: 13,
      add: true,
      alpha: (s) => 1 - 0.7 * s.hit(0.6),
      paint: (c, ph) => flameFrame(c, FLAME.w, FLAME.h, ph, WARM, 3, 2),
    },
    {
      box: { x: GHOST_AT.x - GW / 2, y: GHOST_AT.y - GH * 0.24, w: GW, h: GH },
      n: GHOST_N + SHRIEK_N,
      fps: 7,
      segs: [
        [0, GHOST_N],
        [GHOST_N, GHOST_N + SHRIEK_N],
      ],
      show: (s) => (s.sm < 0.7 ? GHOST_N + Math.min(SHRIEK_N - 1.01, (s.sm / 0.7) * SHRIEK_N) : (s.t * 7) % GHOST_N),
      at: (s) => {
        // a drift up the arch every so often, and out at you when it's smacked
        const idle = (s.t + 6) % 17;
        const k = s.sm < 2.4 ? s.sm / 2.4 : idle < 4 ? idle / 4 : -1;
        if (k < 0 || s.still) return null;
        const a = Math.sin(Math.PI * k);
        const out = s.sm < 2.4;
        return { px: GHOST_AT.x, py: GHOST_AT.y, dy: out ? -20 - 40 * k : 60 - 90 * k, sc: out ? 0.62 + 0.28 * Math.sin(Math.PI * Math.min(1, k * 1.6)) : 0.5, a: a * (out ? 0.95 : 0.7) };
      },
      paint: (c, _ph, i) => (i < GHOST_N ? ghostFrame(c, i / GHOST_N, 0) : ghostFrame(c, 0.25, (i - GHOST_N + 1) / SHRIEK_N)),
    },
  ],
  under(g, s) {
    const idle = (s.t + 6) % 17;
    const on = s.still ? 0 : s.sm < 2.4 ? Math.sin((Math.PI * s.sm) / 2.4) : idle < 4 ? Math.sin((Math.PI * idle) / 4) * 0.6 : 0;
    glow(g, GHOST_AT.x, GHOST_AT.y + 30, 160, '#7af0d0', 0.28 * on);
  },
  fx(g, s) {
    const fl = 0.9 + 0.08 * Math.sin(s.t * 9.1) + 0.05 * Math.sin(s.t * 15.7);
    glow(g, CANDLE3.x, CANDLE3.y - 14, 120, '#ffb050', 0.28 * fl * (1 - 0.6 * s.hit(0.6)));
  },
  flash: ['#a0ffe8', 0.3],
  smack(s, emit) {
    for (let i = 0; i < 4; i++) emit('mote', GHOST_AT.x + (s.r() - 0.5) * 80, GHOST_AT.y + (s.r() - 0.5) * 60, (s.r() - 0.5) * 80, -50 - s.r() * 50, 12, 5, 0.5, { drag: 1.2, a: 0.7 });
    emit('smoke', CANDLE3.x, CANDLE3.y - 30, 0, -40, 20, 60, 0.9, { drag: 2, a: 0.4 });
  },
};

registerPlace('cellar', cellar);
