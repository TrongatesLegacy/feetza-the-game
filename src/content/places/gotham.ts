// Goth-Ham Rooftops's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import { GH as GOTHAM, signalTex } from '../art/scene-gotham';
import { BOLT } from '../art/scene-oldtown';
import { glow, rain } from './_kit';
import { drawBolt } from './_bolt';

// ════════════════════════════ Nemesis stages ════════════════════════════

let sigCanvas: HTMLCanvasElement | null = null;

/** Goth-Ham Rooftops: the great clock tower and the slice signal thrown on the storm clouds, rain driving through
 *  the night. A smack: lightning forks behind the spires and the sky flashes. */
const gotham: PlaceDef = {
  crop: { cx: 880, cy: 280, w: 500 },
  bezel: '#c9cfd8',
  fx(g, s) {
    // the signal breathing in the cloud (the searchlight's beam wavering)
    const sg = GOTHAM.signal;
    const br = 0.8 + 0.12 * Math.sin(s.t * 1.7) + 0.08 * Math.sin(s.t * 5.1);
    sigCanvas ??= (() => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 150;
      signalTex(c.getContext('2d')!, 256, 150);
      return c;
    })();
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.5 * br;
    g.drawImage(sigCanvas, sg.x - 100, sg.y - 58, 200, 117);
    g.restore();
    glow(g, sg.x, sg.y, 130, '#fff0c0', 0.14 * br);
    // rain driving through, heavier after a strike
    rain(g, s, 620, 20, 520, 540, 46, 0.3 + 0.2 * s.hit(1.5));
  },
  under(g, s) {
    if (!s.still) drawBolt(g, s, 1060, 20);
  },
  frontFrom: 'sky',
  frontUnder: true,
  flash: ['#c8d4ff', 0.45],
  smack(s) {
    s.mem.bolt = Math.floor(s.r() * BOLT.n);
  },
};

registerPlace('gotham', gotham);
