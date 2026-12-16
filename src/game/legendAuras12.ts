// Selling run 2's aura and signature on the table, plugged into the living pizzas' hooks (MARKS in
// src/game/pizzaAlive.ts) like batch 11's (src/game/legendAuras11.ts). It stays round and under the pie: glows and
// lights under the plate, what turns or twinkles round it between the plate and the pie, so the face, slices, labels,
// freshness bar and shield always draw over it. Calm (reduced motion) and basic (low graphics) still show it, quieter;
// a stale or perk-frozen pie's aura dims. Cosmetic: crand().
//
// - The Appraiser (a mark: on whichever pie sells for the most, whatever its tier; src/core/appraiser.ts): its seal and
//   the assay ring laid on the pie (its picture, cut to its slices); under the plate a warm gold light with a jade
//   edge, the graduated ring of a loupe's scale turning slowly round it, and now and then the loupe's glint, a bright
//   sweep running round the rim; gold glints twinkle about the plate's back. Stomped: a pulse of gold and jade, the
//   ring jumps a notch, the seal's ghost is thrown up off the pie, a glint and a coin's chink.

import Phaser from 'phaser';
import { audio } from '../systems/audio';
import { crand } from '../systems/cosmeticRandom';
import { legendLook } from './legendary';
import { MARKS, type Aura, type AuraCtx, type AuraFrame, type SigCtx } from './pizzaAlive';
import { makeCanvas } from '../art/util';
import { PIZZA_SIZE } from '../art/pizzaArt';
import { drawAppraiserSeal, drawAssayRing, drawGlint, paintAppraiserSeal } from '../content/art/toppings-appraiser';

const ADD = Phaser.BlendModes.ADD;

/** Its textures, made the first time a scene needs them. */
function ensure12(sc: Phaser.Scene): void {
  const tex: [string, () => HTMLCanvasElement][] = [
    ['pk_appraiserseal', drawAppraiserSeal],
    ['pk_assayring', drawAssayRing],
    ['pk_glint', drawGlint],
  ];
  for (const [k, d] of tex) if (!sc.textures.exists(k)) sc.textures.addCanvas(k, d());
}

function appraiserAura(c: AuraCtx): Aura {
  const sc = c.scene;
  ensure12(sc);
  const look = legendLook('appraiser');
  const glow = sc.add.image(0, 0, c.square ? 'pza_glowSq' : 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.2);
  const edge = sc.add.image(0, 0, c.square ? 'pza_rimSq' : 'pza_auraRing').setTint(look.col2).setBlendMode(ADD).setAlpha(0.18);
  const scale = sc.add.image(0, 0, 'pk_assayring').setTint(look.col).setBlendMode(ADD).setAlpha(0.3);
  // the loupe's glint, running round the rim now and then
  const sweep = sc.add.image(0, 0, 'pk_glint').setTint(0xffffff).setBlendMode(ADD).setAlpha(0);
  const glints = Array.from({ length: 5 }, () => ({ img: sc.add.image(0, 0, 'pk_glint').setTint(look.col).setBlendMode(ADD).setVisible(false), t: 1, life: 0, x: 0, y: 0, s: 0 }));
  c.under.add([glow, edge, scale]);
  c.mid.add([sweep, ...glints.map((g) => g.img)]);
  let t = crand() * 10;
  let turn = crand() * 360;
  let flare = 0;
  let next = 2 + crand() * 3;
  let sweepT = -1;
  let acc = 0;
  return {
    update(dt, f: AuraFrame) {
      const calm = f.calm || f.basic;
      t += dt;
      flare = Math.max(0, flare - dt * 1.4);
      const q = f.quiet ? 0.6 : 1;
      const s = c.s();
      glow.setPosition(0, -4).setScale((f.prx * 2.6) / 256, (f.pry * 2.9) / 256).setAlpha(q * (0.3 + 0.05 * (calm ? 0 : Math.sin(t * 1.2)) + 0.35 * flare));
      edge.setPosition(0, -4).setScale((f.prx * 2.3) / 256, (f.pry * 2.35) / 256).setAlpha(q * (0.2 + 0.1 * Math.max(0, Math.sin(t * 1.7))) + 0.3 * flare);
      turn += dt * (calm ? 2 : 9 + 120 * flare);
      scale.setPosition(0, -4).setScale((f.prx * 2.15) / 256, (f.pry * 2.15) / 256).setAngle(turn).setAlpha(q * (0.26 + 0.25 * flare));
      // the glint's sweep: a bright point running half round the rim, front to back
      if (!calm) {
        next -= dt;
        if (next <= 0 && sweepT < 0) {
          sweepT = 0;
          next = 4 + crand() * 4;
        }
      }
      if (sweepT >= 0) {
        sweepT += dt / 0.9;
        const a = Math.PI * (0.15 + 0.7 * sweepT) + Math.PI;
        sweep
          .setPosition(Math.cos(a) * f.prx * 1.02, -4 + Math.sin(a) * f.pry * 1.0)
          .setScale((0.9 + 0.6 * Math.sin(Math.PI * sweepT)) * s)
          .setAlpha(q * 0.9 * Math.sin(Math.PI * Math.min(1, sweepT)));
        if (sweepT >= 1) {
          sweepT = -1;
          sweep.setAlpha(0);
        }
      }
      // gold glints twinkling about the plate's back
      acc += dt * (calm ? 0.25 : 1.1 + 4 * flare) * q;
      while (acc >= 1) {
        acc -= 1;
        const g = glints.find((x) => x.t >= x.life);
        if (!g) break;
        const a = Math.PI + crand() * Math.PI;
        g.x = Math.cos(a) * f.prx * (0.75 + crand() * 0.35);
        g.y = -4 + Math.sin(a) * f.pry * (0.75 + crand() * 0.4);
        g.t = 0;
        g.life = 0.5 + crand() * 0.5;
        g.s = (0.35 + crand() * 0.4) * s;
      }
      for (const g of glints) {
        if (g.t >= g.life) {
          g.img.setVisible(false);
          continue;
        }
        g.t += dt;
        const u = Math.min(1, g.t / g.life);
        g.img
          .setVisible(true)
          .setPosition(g.x, g.y - 6 * u * s)
          .setScale(g.s * Math.sin(Math.PI * u))
          .setAngle(u * 45)
          .setAlpha(q * 0.9);
      }
    },
    flare(k) {
      flare = Math.max(flare, k);
      if (sweepT < 0) sweepT = 0;
    },
    setVisible(v) {
      for (const o of [glow, edge, scale]) o.setVisible(v);
      if (!v) {
        sweep.setAlpha(0);
        for (const g of glints) g.img.setVisible(false);
      }
    },
    // (a mark comes off a pie that stays on the table: everything it made goes)
    destroy() {
      for (const o of [glow, edge, scale, sweep, ...glints.map((g) => g.img)]) o.destroy();
    },
  };
}

/** A soft pulse of its light spreading over the table round it, under the plate. */
function pulse(c: SigCtx, col: number, k = 1): void {
  const u = c.under;
  if (!u || !u.active) return;
  const sc = c.scene;
  const g = sc.add.image(0, -4 * c.s, 'glow').setTint(col).setBlendMode(ADD).setAlpha(0.5 * k).setScale((300 * c.s) / 256, (150 * c.s) / 256);
  const r = sc.add.image(0, 0, 'pk_assayring').setTint(col).setBlendMode(ADD).setAlpha(0.7 * k).setScale((240 * c.s) / 256, (120 * c.s) / 256);
  u.add([g, r]);
  sc.tweens.add({ targets: g, scaleX: (720 * c.s) / 256, scaleY: (330 * c.s) / 256, alpha: 0, duration: 520, ease: 'Quad.Out', onComplete: () => g.destroy() });
  sc.tweens.add({ targets: r, scaleX: (820 * c.s) / 256, scaleY: (380 * c.s) / 256, angle: 30, alpha: 0, duration: 620, ease: 'Quad.Out', onComplete: () => r.destroy() });
}

MARKS.push({
  flag: 'appraised',
  art: () => {
    const [cv, ctx] = makeCanvas(PIZZA_SIZE, PIZZA_SIZE);
    paintAppraiserSeal(ctx);
    return cv;
  },
  aura: appraiserAura,
  stomp(c) {
    const look = legendLook('appraiser');
    pulse(c, look.col, c.light ? 0.55 : 0.9);
    // the seal's ghost thrown up off the pie
    if (!c.calm && c.layer?.active) {
      ensure12(c.scene);
      const ghost = c.scene.add.image(c.x, c.y - 30 * c.s, 'pk_appraiserseal').setBlendMode(ADD).setAlpha(0.8).setScale(0.8 * c.s);
      c.layer.add(ghost);
      c.scene.tweens.add({ targets: ghost, y: c.y - 120 * c.s, scale: 1.4 * c.s, alpha: 0, angle: 20, duration: 650, ease: 'Quad.Out', onComplete: () => ghost.destroy() });
    }
    audio.sfx('sfx_smack_tail_glint', { volume: c.light ? 0.1 : 0.2, throttle: 500 });
    audio.sfx('sfx_smack_tail_coin', { volume: c.light ? 0.06 : 0.12, throttle: 500 });
  },
});
