// Metropizza Rooftops's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import { GLOBE_F, MP, globe } from '../art/scene-metropizza';
import { glow } from './_kit';

// ════════════════════════════ Act 7 · Comics ════════════════════════════

/** Metropizza Rooftops: the Daily Slice tower's crown and its pizza globe turning in the evening sky, the needle's
 *  light blinking. A smack spins the globe and flashes the floodlights. */
const metropizza: PlaceDef = {
  crop: { cx: 1190, cy: 200, w: 360 },
  bezel: '#c9a23a',
  loops: [
    {
      box: { x: MP.globe.x - GLOBE_F.w / 2, y: MP.globe.y - GLOBE_F.h / 2, w: GLOBE_F.w, h: GLOBE_F.h },
      n: 16,
      fps: 4,
      rush: 5,
      paint: (c, ph) => globe(c, GLOBE_F.w / 2, GLOBE_F.h / 2, MP.globe.r, ph),
    },
  ],
  fx(g, s) {
    const blink = s.still ? 1 : Math.sin(s.t * 3.2) > 0.4 ? 1 : 0.2;
    glow(g, MP.needle.x, MP.needle.top + 2, 22, '#ff3030', 0.8 * blink);
    const h = s.hit(0.8);
    glow(g, MP.globe.x, MP.globe.y + 6, 120, '#ffc060', 0.18 + 0.6 * h);
  },
  flash: ['#fff0b0', 0.55],
  smack(s, emit) {
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (s.r() - 0.5) * 2.6;
      emit('confetti', MP.globe.x + Math.cos(a) * 40, MP.globe.y + Math.sin(a) * 30, Math.cos(a) * (140 + s.r() * 100), Math.sin(a) * (140 + s.r() * 100) - 40, 18 + s.r() * 5, 16, 0.6, { grav: 400, drag: 1, spin: (s.r() - 0.5) * 14 });
    }
  },
};

registerPlace('metropizza', metropizza);
