// Bat Feet's and Spider Socks' looks (their rules: src/core/heroFeet.ts): the bat's tell, the spider's silk thread,
// its snip and the web it leaves on a pizza.

import Phaser from 'phaser';
import { WEB_SEC, type HeroFeetLook } from '../core/heroFeet';
import type { Arena } from './arena';
import type { Foot } from './Foot';
import type { Pizza } from './Pizza';

export function heroFeetLook(a: Arena): HeroFeetLook {
  const threads = new WeakMap<Foot, Phaser.GameObjects.Graphics>();
  return {
    batTell: (f) => (f as Foot).flash(0xc84a6a, 140),
    thread: (ff, off) => {
      const f = ff as Foot;
      const s = f.root.scaleX || 1;
      let g = threads.get(f);
      if (!g) {
        g = a.sc.add.graphics();
        f.root.add(g);
        threads.set(f, g);
      }
      // the silk thread, from beside the ankle up past the top of the screen (local to the foot, which is scaled)
      g.clear();
      const top = -f.meta.footHeight * f.type.scale * 0.6;
      g.lineStyle(5 / s, 0x2a1810, 0.55);
      g.lineBetween(off / s, top, off / s, -(f.y + 40) / s);
      g.lineStyle(2.5 / s, 0xf4f8ff, 0.95);
      g.lineBetween(off / s, top, off / s, -(f.y + 40) / s);
      // where it's tied on
      g.fillStyle(0xf4f8ff, 1);
      g.fillCircle(off / s, top, 5 / s);
    },
    snipped: (ff) => {
      const f = ff as Foot;
      threads.get(f)?.clear();
      a.sfx('sfx_hero_snip', { volume: 0.8 });
      a.fx.puff(f.x, f.cy - 80, 6);
    },
    webbed: (pp) => {
      const p = pp as Pizza;
      a.quip(p.x, p.surfaceY - 190, 'WEBBED!', '#f4f8ff', 40);
      a.sfx('sfx_hero_web', { volume: 0.7 });
      // a web over the pizza while its perk is stopped
      const g = a.sc.add.graphics();
      a.fxLayer.add(g);
      const r = p.radius * 0.9;
      g.lineStyle(3, 0xf4f8ff, 0.8);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        g.lineBetween(p.x, p.surfaceY - 20, p.x + Math.cos(ang) * r, p.surfaceY - 20 + Math.sin(ang) * r * 0.45);
      }
      for (let k = 1; k <= 3; k++) g.strokeEllipse(p.x, p.surfaceY - 20, (r * 2 * k) / 3, (r * 0.9 * k) / 3);
      a.sc.tweens.add({ targets: g, alpha: 0, delay: WEB_SEC * 1000 - 400, duration: 400, onComplete: () => g.destroy() });
    },
  };
}
