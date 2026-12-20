// Orbital Pizzeria's place peel: what its window shows (src/art/peelPlaceDefs.ts says what a place def holds; src/art/
// peelPlace.ts plays it). It loads with its scene (src/game/sceneLoad.ts: loadPlace), and registers itself.

import { registerPlace, type PlaceDef } from '../../art/peelPlaceDefs';
import { satellite } from '../art/scene-space';
import { glow } from './_kit';

const STARS = [[1080, 160], [1130, 230], [1190, 140], [1290, 180], [1340, 290], [1060, 300], [1410, 150], [1240, 250], [1160, 330]] as const;

/** Orbital Slice station: through the porthole, the moon and the planet's limb, stars scintillating, now and then a
 *  satellite tumbling past and a meteor burning in. A smack brings a shower of meteors. */
const space: PlaceDef = {
  crop: { cx: 1320, cy: 300, w: 380 },
  bezel: '#8a94a6',
  front: ['porthole'],
  loops: [
    {
      box: { x: 1240 - 75, y: 250 - 35, w: 150, h: 70 },
      n: 16,
      fps: 3,
      at: (s) => {
        const u = (s.t % 14) / 10;
        if (u > 1 && !s.still) return null;
        const x = s.still ? 1120 : 960 + u * 560;
        return { dx: x - 1240, dy: -40 + u * 30, sc: 0.8, rot: 0.15 };
      },
      paint: (c, ph) => satellite(c, ph),
    },
  ],
  under(g, s) {
    // stars scintillating
    STARS.forEach(([x, y], i) => {
      const tw = 0.5 + 0.5 * Math.sin(s.t * (1.3 + (i % 4) * 0.7) + i * 2.1);
      glow(g, x, y, 11, '#ffffff', 0.3 + 0.6 * tw * tw);
    });
    // meteors: one now and then, a shower after a smack
    const streak = (t0: number, x0: number, y0: number, len: number) => {
      const u = (s.t - t0) / 0.7;
      if (u < 0 || u > 1) return;
      const x = x0 + u * 300;
      const y = y0 + u * 170;
      const tail = g.createLinearGradient(x - len, y - len * 0.57, x, y);
      tail.addColorStop(0, 'rgba(255,190,120,0)');
      tail.addColorStop(1, `rgba(255,236,200,${(0.9 * Math.sin(Math.PI * u)).toFixed(3)})`);
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = tail;
      g.lineWidth = 3.4;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x - len, y - len * 0.57);
      g.lineTo(x, y);
      g.stroke();
      g.restore();
      glow(g, x, y, 14, '#fff0d0', 0.8 * Math.sin(Math.PI * u));
    };
    if (s.still) return;
    const cyc = Math.floor(s.t / 2.6);
    streak(cyc * 2.6 + 0.5, 1040 + ((cyc * 137) % 220), 110 + ((cyc * 71) % 90), 90);
    if (s.sm < 2) for (let i = 0; i < 6; i++) streak(s.t - s.sm + i * 0.15, 1000 + i * 60, 100 + ((i * 53) % 110), 130);
  },
  flash: ['#d8e8ff', 0.5],
};

registerPlace('space', space);
