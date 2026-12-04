// Charybdis, Tartarus's whirlpool wave event (Act 9 rolls it in place of some of the place's events:
// src/core/acts/act9.ts). A wave event like the others (src/game/events.ts): still the scene's, with its looks inline,
// until the wave events move into the core.

import Phaser from 'phaser';
import { W } from '../config';
import { clockOf } from '../core/clock';
import { crand } from '../systems/cosmeticRandom';
import type { Arena } from './arena';
import type { EventRewards } from './events';

const CH = { x: W / 2, y: 690, rx: 250, ry: 105, sec: 9, hits: 5 };

/** A whirlpool opens at the back of the table and drags every foot (and your peel) towards it. Smack its
 * maw 5 times to collapse it: it swallows the feet near it and spits out tips. Leave it and it sinks
 * with a slice from the nearest pizza. */
export function charybdis(a: Arena, rw: EventRewards): void {
  const swirl = a.sc.add.image(CH.x, CH.y, 'ev_charybdis').setScale(0, 0).setAlpha(0.95);
  const glow = a.sc.add.image(CH.x, CH.y, 'glow').setTint(0x3fb8ff).setBlendMode(Phaser.BlendModes.ADD).setScale(4, 1.6).setAlpha(0);
  a.underLayer.add([glow, swirl]);
  const full = { x: (CH.rx * 2) / 360, y: (CH.ry * 2) / 360 };
  a.sc.tweens.add({ targets: swirl, scaleX: full.x, scaleY: full.y, duration: 700, ease: 'Back.Out' });
  a.sc.tweens.add({ targets: glow, alpha: 0.5, duration: 700 });
  a.quip(CH.x, CH.y - 200, 'CHARYBDIS!', '#8fe8ff', 56);
  a.sfx('sfx_whirlpool');
  a.shake(400, 0.004);
  let hits = 0;
  let done = false;
  let t = 0;
  const bar = a.sc.add.graphics();
  a.fxLayer.add(bar);
  const ticker = clockOf(a.sc).timer({
    delay: 16,
    loop: true,
    callback: () => {
      if (done) return;
      const dt = 0.016;
      t += dt;
      swirl.rotation += dt * (2.2 + hits * 0.5);
      // the pull: feet drift towards the eye and lean into it; the peel is dragged too
      const pull = Math.min(1, t / 1.2);
      for (const f of a.allFeet()) {
        if (!f.alive || f.isBossLike || f.y < 0) continue;
        const dx = CH.x - f.x;
        f.x += dx * dt * 0.9 * pull;
        f.root.angle = Phaser.Math.Clamp(dx / 40, -10, 10) * pull;
      }
      const ptr = a.core.peel.pointer;
      const px = CH.x - ptr.x;
      const py = CH.y - 120 - ptr.y;
      const d = Math.hypot(px, py);
      if (d > 40) {
        ptr.x += (px / d) * 95 * dt * pull;
        ptr.y += (py / d) * 60 * dt * pull;
      }
      bar.clear();
      bar.fillStyle(0x2a1810, 0.85).fillRoundedRect(CH.x - 90, CH.y + CH.ry + 14, 180, 20, 10);
      bar.fillStyle(0x8fe8ff, 1).fillRoundedRect(CH.x - 86, CH.y + CH.ry + 18, Math.max(10, 172 * (1 - t / CH.sec)), 12, 6);
      if (t >= CH.sec || !a.inWave()) finish(false);
    },
  });
  const straighten = () => {
    for (const f of a.allFeet()) if (f.alive && !f.isBossLike) a.sc.tweens.add({ targets: f.root, angle: 0, duration: 250 });
  };
  const finish = (closed: boolean) => {
    if (done) return;
    done = true;
    ticker.remove();
    bar.destroy();
    straighten();
    a.sc.tweens.add({ targets: swirl, scaleX: 0, scaleY: 0, rotation: swirl.rotation + 6, duration: 600, ease: 'Back.In', onComplete: () => swirl.destroy() });
    a.sc.tweens.add({ targets: glow, alpha: 0, duration: 600, onComplete: () => glow.destroy() });
    a.sfx('sfx_gulp');
    if (closed) {
      // it swallows the feet near it on the way down and spits out tips
      const dmg = a.core.run.stats.damage * 4;
      for (const f of a.allFeet()) if (f.alive && f.hittable && !f.isBossLike && Math.abs(f.x - CH.x) < 460) a.damageFoot(f, dmg);
      a.quip(CH.x, CH.y - 200, 'SWALLOWED!', '#8fe8ff', 52);
      a.fx.party(CH.x, CH.y - 40, 40);
      rw.done('charybdis', CH.x, CH.y);
      rw.tips(20 + Math.floor(Math.random() * 15), CH.x, CH.y);
      return;
    }
    if (!a.inWave()) return;
    // left alone, it sinks with a slice from the pizza nearest the eye
    const p = [...a.alivePizzas()].sort((q, r) => Math.abs(q.x - CH.x) - Math.abs(r.x - CH.x))[0];
    if (p) a.hitPizza(p, 1, 'GULPED!', '#8fe8ff');
  };
  a.addClickable({
    x: CH.x,
    y: CH.y,
    r: CH.rx,
    priority: 1,
    contains: (x, y) => ((x - CH.x) / CH.rx) ** 2 + ((y - CH.y) / CH.ry) ** 2 <= 1,
    alive: () => !done,
    hit: () => {
      if (done) return;
      hits++;
      a.fx.impact(CH.x + (crand() - 0.5) * 120, CH.y, hits >= CH.hits);
      a.sfx('sfx_slap_2', { volume: 0.6, rate: 0.8 });
      a.sc.tweens.add({ targets: swirl, scaleX: full.x * 0.86, scaleY: full.y * 0.86, duration: 80, yoyo: true });
      if (hits < CH.hits) {
        a.quip(CH.x, CH.y - 150, `${hits}/${CH.hits}`, '#ffffff', 34);
        return;
      }
      finish(true);
    },
  });
}

