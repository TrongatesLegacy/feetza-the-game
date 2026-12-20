// Bifröst Bridge's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import { rgba } from '../../art/util';
import { bz } from '../art/scene-bifrost';
import { glow } from './_kit';

/** Bifrost: the rainbow bridge springing out from the guardian's abutment over the world-sea, light running out
 *  along it in pulses, glints winking on its deck. A smack sends a bright pulse racing along it. */
const bifrost: PlaceDef = {
  crop: { cx: 640, cy: 590, w: 330 },
  bezel: '#c7a24a',
  under(g) {
    // the bridge's colours lifted: its bands laid along the deck again, a little stronger
    const cols = ['#ff4a5a', '#ffa030', '#ffe040', '#40e070', '#40a0ff', '#8a50ff'];
    g.save();
    g.lineCap = 'round';
    cols.forEach((col, i) => {
      g.beginPath();
      for (let k = 0; k <= 40; k++) {
        const [x, y] = bz(k / 40);
        if (k) g.lineTo(x, y + 10 + i * 6);
        else g.moveTo(x, y + 10 + i * 6);
      }
      g.strokeStyle = rgba(col, 0.32);
      g.lineWidth = 6;
      g.stroke();
    });
    g.restore();
  },
  fx(g, s) {
    const pulse = (t: number, a: number, r: number) => {
      if (t < 0 || t > 1) return;
      const [x, y] = bz(t);
      glow(g, x, y - 6, r, '#ffffff', a * Math.sin(Math.PI * t) + 0.2 * a);
      glow(g, x, y - 6, r * 2.2, '#c0e8ff', a * 0.35);
    };
    if (!s.still) for (let i = 0; i < 3; i++) pulse(((s.t * 0.12 + i / 3) % 1) * 0.6, 0.5, 18);
    else pulse(0.18, 0.5, 18);
    const h = s.hit(1.4);
    if (h > 0.01) pulse((1 - h) * 0.7, 1.2 * Math.sqrt(h), 32);
    for (let i = 0; i < 6; i++) {
      const u = (s.t * 0.7 + i * 0.37) % 1;
      const [x, y] = bz(0.05 + ((i * 0.083) % 0.5));
      glow(g, x + ((i * 13) % 20) - 10, y - 4, 6, '#ffffff', 0.7 * Math.sin(Math.PI * u) ** 3);
    }
  },
  flash: ['#ffd890', 0.28],
  smack(s, emit) {
    for (let i = 0; i < 6; i++) {
      const [x, y] = bz(0.05 + s.r() * 0.35);
      emit('glint', x, y, (s.r() - 0.3) * 100, -50 - s.r() * 70, 12 + s.r() * 6, 4, 0.4, { drag: 1.5 });
    }
  },
};

registerPlace('bifrost', bifrost);
