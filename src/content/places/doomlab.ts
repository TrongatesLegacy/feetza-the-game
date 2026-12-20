// The Doom Lab's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import { DL, LIQ, SPEC, SPEC_AT, SPEC_N, VB, cloneFoot, liquidFrame } from '../art/scene-doomlab';
import { P2, glow, burst } from './_kit';

const VAT0 = DL.vats[0];
const SPEC0 = SPEC_AT(0);

/** Doom's Lab: the green vat, its liquid churning round the clone foot hanging in it on its cable, bubbles
 *  streaming up. A smack sets it boiling and throws green sparks off the coil. */
const doomlab: PlaceDef = {
  crop: { cx: 300, cy: 410, w: 420 },
  bezel: '#5a626c',
  skip: ['vatStillL'],
  front: ['vatGlassL', 'lip'],
  loops: [
    {
      box: { x: VB(0) - DL.vat.rx, y: DL.vat.top, w: LIQ.w, h: LIQ.h },
      n: 12,
      fps: 12,
      rush: 2,
      paint: (c, ph) => liquidFrame(c, ph, VAT0.col, VAT0.deep, 40),
    },
    {
      box: { x: SPEC0.x - SPEC.w / 2, y: SPEC0.y, w: SPEC.w, h: SPEC.h },
      n: SPEC_N,
      fps: 1.1,
      at: (s) => ({ rot: 0.05 * Math.sin(s.t * 0.9) + 0.12 * s.calm * Math.exp(-s.sm * 2) * Math.sin(s.sm * 9), px: SPEC0.x, py: SPEC0.y }),
      paint: (c, ph) => cloneFoot(c, VAT0.col, VAT0.deep, ph),
    },
  ],
  fx(g, s) {
    // bubbles streaming up the glass
    const n = 10 + Math.round(14 * s.hit(1.2));
    for (let i = 0; i < n; i++) {
      const u = (s.t * (0.3 + (i % 5) * 0.06) + i * 0.137) % 1;
      const x = VB(0) - 60 + ((i * 47) % 120) + Math.sin(u * 9 + i) * 5;
      const y = DL.vat.bottom - 20 - u * (DL.vat.bottom - DL.vat.top - 30);
      const r = 2.5 + (i % 3) * 1.5;
      g.save();
      g.strokeStyle = `rgba(220,255,230,${(0.6 * Math.sin(Math.PI * u)).toFixed(3)})`;
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(x, y, r, 0, P2);
      g.stroke();
      g.restore();
    }
    glow(g, VB(0), 420, 220, VAT0.col, 0.1 + 0.3 * s.hit(0.8), 1.3);
    if (!s.still) {
      // the coil arcs: green sparks off its toroid
      const c = DL.coils[0];
      burst(g, s.sm, c.x, c.y, { n: 12, sp: 240, grav: 500, life: 0.5, r: 6, col: '#3dff7a', add: true, up: 3 });
      glow(g, c.x, c.y, 90, '#7dffb0', 0.6 * s.hit(0.35));
    }
  },
  flash: ['#b0ffd0', 0.5],
};

registerPlace('doomlab', doomlab);
