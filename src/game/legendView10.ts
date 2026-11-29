// Act 10's Legendaries' looks and sounds (docs/pizza-plan.md, section 22): the choreography of the rules in
// src/core/legends10.ts, kept in its own view file (docs/core-split-plan.md). It draws what the rules tell it, from
// their plain state objects, and decides nothing: cosmetic randomness is crand(), and nothing here waits on or moves
// anything a run depends on (the deed's card, the oven's draw and the last stand are the rules').
//
// - The Proprietor's Deed: as a wave clears the deed rises behind the pie and unrolls, his wax seal stamps it (a
//   thud, a ring of gold), gold coins spill off it spinning, "ON THE HOUSE!": the next shop's card is free. The
//   Sole Proprietor's stamp and his till.
// - Oven Between Worlds: as a wave opens the vortex opens behind the pie in the borrowed Legendary's colours, its
//   sparks spiralling out, and that Legendary's slice comes through it and drops into the oven's pie; "THROUGH THE
//   OVEN: <ITS NAME>!". A portal's hum and the warp between the worlds.
// - The Very First Slice: as a wave starts a fan of dawn light rises behind it and soft beams reach every other
//   pizza (their perks are stronger for it). Its last stand plays at screen level: the light dims, a sun rises
//   behind the table, the very first slice rises glowing over it and bursts into embers that fly to every pizza as
//   each comes back; "THE VERY FIRST SLICE!", "THE TABLE STANDS!"; the Legendary fanfare, a rising chord, the heal.
// Restrained: the deed, the vortex and the dawn play behind the pies (under the pies and feet); only the last stand
// takes the screen, as the run would have ended. In a boss fight every moment plays lighter (fewer coins and sparks,
// smaller pictures, quieter sounds).

import Phaser from 'phaser';
import { W, H } from '../config';
import { drawDawnEmber, drawDawnRays, drawDeedCoin, drawDeedScroll, drawFirstSlice, drawGoldGlint, drawOvenArch, drawOvenSwirl, drawPortalSpark, drawWaxSeal } from '../art/perkPropsLegend10';
import { crand } from '../systems/cosmeticRandom';
import { clockOf } from '../core/clock';
import type { Arena } from './arena';
import { legendLook } from './legendary';
import { pizzaPic } from './view/pictures';
import type { PizzaState } from '../core/pizza';
import type { Dawn, DeedStamp, LastStand, Legends10Look, Portal } from '../core/legends10';
import { ensurePizzaArt } from './assets';
import { PIZZA_BY_ID } from '../content/pizzaData';
import { ACT10 } from '../data/perkVocab';

/** Sounds these moments play that aren't loaded at boot (all credited already): the Sole Proprietor's stamp, till and
 *  bell; the Mirror Peel's portal hum (Thanfoot's), the finale's warp; the Legendary fanfare, the tier's rising chord. */
export const LEGEND10_SFX = [
  'sfx_soleprop_stamp', 'sfx_soleprop_cash', 'sfx_soleprop_bell', 'sfx_hero_coins',
  'sfx_thanfoot_portal', 'sfx_finale_warp', 'sfx_soleunbound_fire',
  'sfx_legendfanfare', 'sfx_tierrise', 'sfx_tierchime',
];

const ADD = Phaser.BlendModes.ADD;
const TAU = Math.PI * 2;
const GOLD = 0xffd23f;
const SUN = 0xffd27a;

/** Make the moments' textures (once a scene). */
export function ensure10(sc: Phaser.Scene): void {
  const tex: [string, () => HTMLCanvasElement][] = [
    ['pk_deedcoin', drawDeedCoin],
    ['pk_deedscroll', drawDeedScroll],
    ['pk_waxseal', drawWaxSeal],
    ['pk_goldglint', drawGoldGlint],
    ['pk_ovenarch', drawOvenArch],
    ['pk_ovenswirl', drawOvenSwirl],
    ['pk_portalspark', drawPortalSpark],
    ['pk_firstslice', drawFirstSlice],
    ['pk_dawnrays', drawDawnRays],
    ['pk_dawnember', drawDawnEmber],
  ];
  for (const [k, d] of tex) if (!sc.textures.exists(k)) sc.textures.addCanvas(k, d());
}

/** The back of a pie (behind its face: where its centrepiece sits). */
const back = (p: PizzaState) => ({ x: p.x, y: p.surfaceY - p.radius * 0.35 });

/** A borrowed Legendary's slice texture (drawn now if it isn't yet), or null. */
function sliceTex(sc: Phaser.Scene, id: string): string | null {
  if (!id || !PIZZA_BY_ID[id]) return null;
  ensurePizzaArt(id);
  return sc.textures.exists(`slice_${id}`) ? `slice_${id}` : null;
}

export class Legends10View implements Legends10Look {
  private a: Arena;
  private sc: Phaser.Scene;
  private img: (x: number, y: number, key: string, under?: boolean | 'back') => Phaser.GameObjects.Image;
  private every: (key: string, gap: number) => boolean;
  /** The dawn's beams drawing now (dropped if the scene's moments are cleared). */
  private beams = new Set<Phaser.GameObjects.Graphics>();

  constructor(arena: Arena, img: Legends10View['img'], every: Legends10View['every']) {
    this.a = arena;
    this.sc = arena.sc;
    this.img = img;
    this.every = every;
    ensure10(this.sc);
  }

  // ════════════════════════════ The Proprietor's Deed ════════════════════════════

  deedStamp(d: DeedStamp): void {
    const a = this.a;
    const sc = this.sc;
    const light = d.light;
    const look = legendLook('proprietorsdeed');
    const pie = d.pies[0];
    const o = back(pie);
    const k = light ? 0.9 : 1.25;
    // the deed rises behind the pie and unrolls
    const deed = this.img(o.x, o.y - 40, 'pk_deedscroll', 'back').setScale(0.9 * k, 0.05).setAlpha(0);
    sc.tweens.add({ targets: deed, y: o.y - 150 * k, alpha: 1, scaleY: 0.9 * k, duration: 380, ease: 'Back.Out' });
    sc.tweens.add({ targets: deed, alpha: 0, y: o.y - 180 * k, delay: 1500, duration: 420, onComplete: () => deed.destroy() });
    // his seal stamps it: down out of the air, a thud, a ring of gold
    clockOf(sc).after(420, () => {
      const seal = this.img(o.x + 44 * k, o.y - 128 * k - 90, 'pk_waxseal', 'back').setScale(1.6 * k).setAlpha(0);
      sc.tweens.add({
        targets: seal, y: o.y - 128 * k, scale: 0.55 * k, alpha: 1, duration: 170, ease: 'Quad.In',
        onComplete: () => {
          a.fx.ring(seal.x, seal.y, GOLD, light ? 0.5 : 0.8, 0.5);
          a.sfx('sfx_soleprop_stamp', { volume: light ? 0.3 : 0.5 });
          if (!light) a.shake(80, 0.0025);
        },
      });
      sc.tweens.add({ targets: seal, alpha: 0, delay: 1250, duration: 400, onComplete: () => seal.destroy() });
    });
    // gold coins spill off it, spinning, and fall behind the pie
    clockOf(sc).after(600, () => {
      const n = light ? 5 : 11;
      for (let i = 0; i < n; i++) {
        const c = this.img(o.x + (crand() - 0.5) * 120 * k, o.y - 120 * k, 'pk_deedcoin', 'back').setScale(0.5 * k);
        const dx = (crand() - 0.5) * 260;
        const up = 60 + crand() * 90;
        sc.tweens.add({ targets: c, x: c.x + dx, duration: 900, ease: 'Linear' });
        sc.tweens.add({ targets: c, y: c.y - up, duration: 380, ease: 'Quad.Out', yoyo: true, hold: 40 });
        // (spinning: its face turns edge-on and back)
        sc.tweens.add({ targets: c, scaleX: 0.06, duration: 120 + crand() * 80, yoyo: true, repeat: 3 });
        sc.tweens.add({ targets: c, alpha: 0, delay: 650, duration: 300, onComplete: () => c.destroy() });
      }
      a.sfx('sfx_soleprop_cash', { volume: light ? 0.25 : 0.42, throttle: 500 });
    });
    if (this.every('deedQuip', 3)) clockOf(sc).after(520, () => a.quip(o.x, o.y - (light ? 290 : 360), 'ON THE HOUSE!', look.css, light ? 32 : 42));
    for (const p of d.pies) pizzaPic(p).perkFired({ quip: false });
  }

  // ════════════════════════════ Oven Between Worlds ════════════════════════════

  portal(pt: Portal): void {
    // (placed in the shop: no moment, its pie's portal shows the borrow)
    if (pt.placed) return;
    const a = this.a;
    const sc = this.sc;
    const pie = pt.pie;
    const light = pt.light;
    const to = legendLook(pt.from);
    const name = PIZZA_BY_ID[pt.from]?.name ?? 'A LEGEND';
    clockOf(sc).after(ACT10.ovenOpen * 1000, () => {
      if (pie.removed) return;
      const o = back(pie);
      const k = light ? 0.7 : 1;
      // the vortex opens behind the pie, in the borrowed world's colours, turning
      const sw = this.img(o.x, o.y - 120 * k, 'pk_ovenswirl', 'back').setBlendMode(ADD).setTint(to.col).setScale(0.1).setAlpha(0);
      const sw2 = this.img(o.x, o.y - 120 * k, 'pk_ovenswirl', 'back').setBlendMode(ADD).setTint(to.col2).setScale(0.1).setAlpha(0).setAngle(40);
      sc.tweens.add({ targets: [sw, sw2], scale: 1.05 * k, alpha: 0.95, duration: 320, ease: 'Back.Out' });
      sc.tweens.add({ targets: sw, angle: -360, duration: 1700 });
      sc.tweens.add({ targets: sw2, angle: 40 - 520, duration: 1700 });
      sc.tweens.add({ targets: [sw, sw2], alpha: 0, scale: 0.3, delay: 1250, duration: 450, onComplete: () => { sw.destroy(); sw2.destroy(); } });
      // its sparks spiral out
      for (let i = 0; i < (light ? 6 : 14); i++) {
        const an = crand() * TAU;
        const s = this.img(o.x, o.y - 120 * k, 'pk_portalspark', 'back').setBlendMode(ADD).setTint(crand() < 0.5 ? to.col : to.col2).setScale(0.3 + crand() * 0.4);
        const rr = (90 + crand() * 90) * k;
        sc.tweens.add({ targets: s, x: o.x + Math.cos(an + 1.2) * rr, y: o.y - 120 * k + Math.sin(an + 1.2) * rr * 0.6, alpha: 0, duration: 600 + crand() * 400, delay: 150 + crand() * 300, ease: 'Sine.Out', onComplete: () => s.destroy() });
      }
      // the borrowed Legendary's slice comes through and drops into the oven's pie
      const tex = sliceTex(sc, pt.from);
      if (tex) {
        const sl = this.img(o.x, o.y - 120 * k, tex).setScale(0.05).setAlpha(0).setAngle(-30);
        sc.tweens.add({ targets: sl, scale: 0.8 * k, alpha: 1, angle: 10, y: o.y - 210 * k, duration: 420, delay: 250, ease: 'Back.Out' });
        sc.tweens.add({
          targets: sl, y: pie.surfaceY - 10, x: pie.x, scale: 0.2, alpha: 0, angle: 0, delay: 950, duration: 360, ease: 'Quad.In',
          onComplete: () => {
            sl.destroy();
            a.fx.ring(pie.x, pie.surfaceY, to.col, light ? 0.6 : 0.9, 0.45);
            pizzaPic(pie).perkFired({ quip: false });
          },
        });
      }
      if (this.every('ovenQuip', 1.5)) a.quip(o.x, o.y - (light ? 300 : 380), `THROUGH THE OVEN: ${name.toUpperCase()}!`, to.css, light ? 26 : 32);
      a.sfx('sfx_thanfoot_portal', { volume: light ? 0.22 : 0.38, throttle: 400 });
      a.sfx('sfx_finale_warp', { volume: light ? 0.14 : 0.24, rate: 1.2, throttle: 400 });
    });
  }

  // ════════════════════════════ The Very First Slice ════════════════════════════

  firstLight(d: Dawn): void {
    const sc = this.sc;
    const light = d.light;
    for (const p of d.from) {
      const o = back(p);
      // a fan of dawn light rises behind it
      const rays = this.img(o.x, o.y + 10, 'pk_dawnrays', 'back').setOrigin(0.5, 1).setBlendMode(ADD).setTint(SUN).setScale(0.3, 0.1).setAlpha(0);
      sc.tweens.add({ targets: rays, scaleX: light ? 0.9 : 1.3, scaleY: light ? 0.7 : 1, alpha: light ? 0.35 : 0.55, duration: 700, ease: 'Sine.Out' });
      sc.tweens.add({ targets: rays, alpha: 0, delay: 900, duration: 700, onComplete: () => rays.destroy() });
      // soft beams reach every other pizza
      const g = sc.add.graphics().setBlendMode(ADD);
      this.a.underLayer.add(g);
      this.beams.add(g);
      const beams = d.to.map((q) => back(q));
      const st = { u: 0 };
      sc.tweens.add({
        targets: st, u: 1, duration: 1400,
        onUpdate: () => {
          g.clear();
          const al = Math.sin(Math.PI * st.u) * (light ? 0.25 : 0.45);
          for (const b of beams) {
            g.lineStyle(light ? 8 : 12, SUN, al * 0.5);
            g.lineBetween(o.x, o.y - 30, b.x, b.y - 10);
            g.lineStyle(3, 0xfff4d8, al);
            g.lineBetween(o.x, o.y - 30, b.x, b.y - 10);
          }
        },
        onComplete: () => {
          this.beams.delete(g);
          g.destroy();
        },
      });
      for (const b of beams) {
        const s = this.img(b.x, b.y - 20, 'pk_dawnember', 'back').setBlendMode(ADD).setScale(0.2).setAlpha(0);
        sc.tweens.add({ targets: s, scale: light ? 1.2 : 1.8, alpha: 0.9, duration: 500, delay: 450, yoyo: true, onComplete: () => s.destroy() });
      }
      pizzaPic(p).perkFired({ quip: false });
    }
    this.a.sfx('sfx_tierchime', { volume: light ? 0.12 : 0.2, rate: 0.9, throttle: 2000 });
  }

  lastStand(l: LastStand): void {
    const a = this.a;
    const sc = this.sc;
    const look = legendLook('veryfirstslice');
    const o = back(l.slice);
    // the light dims, then a sun rises behind the table
    a.flash(380, 255, 214, 140);
    const sun = this.img(W / 2, H * 0.78, 'pk_dawnrays', 'back').setOrigin(0.5, 1).setBlendMode(ADD).setTint(SUN).setScale(2.2, 0.2).setAlpha(0);
    const glowImg = this.img(W / 2, H * 0.72, 'glow', 'back').setBlendMode(ADD).setTint(0xff9a4a).setScale(1).setAlpha(0);
    sc.tweens.add({ targets: sun, scaleY: 3, alpha: 0.75, duration: 1300, ease: 'Sine.Out' });
    sc.tweens.add({ targets: glowImg, scale: 9, alpha: 0.6, duration: 1200, ease: 'Sine.Out' });
    sc.tweens.add({ targets: [sun, glowImg], alpha: 0, delay: 2200, duration: 900, onComplete: () => { sun.destroy(); glowImg.destroy(); } });
    // the very first slice rises from its pie, glowing, and turns once over the table
    const sl = this.img(o.x, o.y, 'pk_firstslice').setScale(0.3).setAlpha(0);
    sc.tweens.add({ targets: sl, x: W / 2, y: H * 0.46, scale: 1.3, alpha: 1, duration: 800, ease: 'Back.Out' });
    sc.tweens.add({ targets: sl, angle: 360, duration: 900, delay: 700, ease: 'Sine.InOut' });
    clockOf(sc).after(1500, () => {
      // it bursts into embers that fly to every pizza as each comes back
      for (const p of l.pies) {
        for (let i = 0; i < 6; i++) {
          const e = this.img(W / 2 + (crand() - 0.5) * 80, H * 0.46 + (crand() - 0.5) * 80, 'pk_dawnember').setBlendMode(ADD).setScale(0.8 + crand() * 0.6);
          sc.tweens.add({ targets: e, x: p.x + (crand() - 0.5) * 60, y: p.surfaceY - 20 + (crand() - 0.5) * 30, duration: 420 + crand() * 200, ease: 'Quad.In', onComplete: () => e.destroy() });
        }
        clockOf(sc).after(520, () => {
          if (p.removed) return;
          a.fx.healBurst(p.x, p.surfaceY);
          a.fx.ring(p.x, p.surfaceY, SUN, 1.1, 0.45);
          pizzaPic(p).perkFired({ quip: false });
        });
      }
      sc.tweens.add({ targets: sl, alpha: 0, scale: 2, duration: 300, onComplete: () => sl.destroy() });
      a.shake(220, 0.006);
      a.sfx('sfx_heal', { volume: 0.7 });
    });
    a.quip(W / 2, H * 0.12, 'THE VERY FIRST SLICE!', look.css, 64);
    clockOf(sc).after(1700, () => a.quip(W / 2, H * 0.28, 'THE TABLE STANDS!', look.css2, 44));
    a.sfx('sfx_legendfanfare', { volume: 0.7 });
    a.sfx('sfx_tierrise', { volume: 0.5 });
  }

  clear(): void {
    for (const g of this.beams) g.destroy();
    this.beams.clear();
  }
}
