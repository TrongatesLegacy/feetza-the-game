// The Oven Between Worlds's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import { VC, VR, vortexPaint } from '../art/scene-oven';
import { P2, glow } from './_kit';

// ════════════════════════════ Act 10 · Finale ════════════════════════════

/** The Oven: the cosmic vortex turning in the broken arch of the first oven's mouth, filaments riding into its eye.
 *  A smack makes it pulse and flings violet sparks. */
const oven: PlaceDef = {
  crop: { cx: VC.x, cy: VC.y, w: 620 },
  bezel: '#ffd23f',
  skip: ['vortexStill'],
  loops: [
    {
      box: { x: VC.x - VR, y: VC.y - VR, w: VR * 2, h: VR * 2 },
      n: 12,
      fps: 3,
      add: true,
      flare: 0.9,
      rush: 4,
      paint: (c, ph) => vortexPaint(c, VR, VR, VR, ph),
    },
  ],
  fx(g, s) {
    glow(g, VC.x, VC.y, 70, '#ffffff', 0.3 + 0.1 * Math.sin(s.t * 2.2) + 0.35 * s.hit(0.6));
    glow(g, VC.x, VC.y + 20, 380, '#b06bff', 0.12 + 0.3 * s.hit(0.9));
    // the eye throws a ring of light out through the arms
    const h = s.hit(0.6);
    if (h > 0.01) {
      const r = 60 + (1 - h) * 300;
      g.save();
      g.globalCompositeOperation = 'lighter';
      const rg = g.createRadialGradient(VC.x, VC.y, r * 0.6, VC.x, VC.y, r);
      rg.addColorStop(0, 'rgba(220,180,255,0)');
      rg.addColorStop(0.7, `rgba(240,220,255,${(0.5 * h).toFixed(3)})`);
      rg.addColorStop(1, 'rgba(220,180,255,0)');
      g.fillStyle = rg;
      g.fillRect(VC.x - r, VC.y - r, r * 2, r * 2);
      g.restore();
    }
  },
  flash: ['#e0c0ff', 0.3],
  smack(s, emit) {
    for (let i = 0; i < 6; i++) {
      const a = s.r() * P2;
      const sp = 140 + s.r() * 140;
      emit('sparkV', VC.x + Math.cos(a) * 220, VC.y + Math.sin(a) * 220, Math.cos(a) * sp, Math.sin(a) * sp, 13 + s.r() * 5, 6, 0.4, { drag: 1.2, fin: 0.01 });
    }
  },
};

registerPlace('oven', oven);
