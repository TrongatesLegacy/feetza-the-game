// Batch 11's Legendaries' looks and sounds: the choreography of the rules in src/core/legends11.ts, kept in its own
// view file. It draws what the rules tell it and decides nothing: cosmetic randomness is crand(), and nothing here
// waits on or moves anything a run depends on.
//
// - The Séance: the candles flare round its pie and the séance ring of letters turns under it; the planchette glides
//   out from behind it along the table to the pizza it channels, and that pizza's spirit (a wisp in its own colours)
//   rises off it and streams back along a thread of green light into the Séance's pie; "THE SÉANCE: <ITS NAME>!" (a new
//   spirit mid-wave: "THE SPIRIT MOVES: <ITS NAME>!"). The Phantom King's stir and echo, the ghosts' whisper.
// - The Saffron Crown: as the first wave after it's crowned opens (in the shop the table is under the shop's screen,
//   which shows the crown on the pie's tile), the light dims to gold, saffron threads drift down spiralling onto the pie,
//   the crown descends over it and settles with a ring of gold, crocus petals and gold dust burst off it, "CROWNED!";
//   a crown chime and the Legendary fanfare. As each wave starts the crown glints: a sweep of gold over the pie and a
//   few threads lifting off it.
// Restrained: the séance plays behind and between the pies (under the feet); only the crowning takes the screen, as
// it's bought in the shop. In a boss fight every moment plays lighter (fewer motes, smaller pictures, quieter sounds).

import Phaser from 'phaser';
import { W, H } from '../config';
import { drawCandleFlame, drawCrocus, drawPlanchette, drawSaffronCrown, drawSaffronDust, drawSaffronThread, drawSeanceRing, drawSpiritWisp } from '../art/perkPropsLegend11';
import { crand } from '../systems/cosmeticRandom';
import { clockOf } from '../core/clock';
import type { Arena } from './arena';
import { legendLook } from './legendary';
import { pizzaPic } from './view/pictures';
import type { PizzaState } from '../core/pizza';
import type { Channel, Crowning, Legends11Look } from '../core/legends11';
import { CROWN } from '../data/perkVocab';
import { Rarity } from '../data/rarity';

/** Sounds these moments play that aren't loaded at boot (all credited already): the Phantom King's stir and echo, a
 *  ghost's smack, Zeus's crown, the crown tail, the hero's magic, the Legendary fanfare, the tier's chime and rise. */
export const LEGEND11_SFX = [
  'sfx_phantomking_stir', 'sfx_phantomking_echo', 'sfx_smack_ghost_heavy', 'sfx_zeus_crown', 'sfx_smack_tail_crown',
  'sfx_hero_magic', 'sfx_legendfanfare', 'sfx_tierchime', 'sfx_tierrise', 'sfx_smack_gold_heavy',
];

const ADD = Phaser.BlendModes.ADD;
const ECTO = 0x8affc8;
/** The Séance's quip: a deeper ecto green than its glow, so it reads on light places (the snow, the beach) too. */
const ECTO_QUIP = '#2fd884';
const GOLD = 0xffb020;

/** Make the moments' textures (once a scene). */
export function ensure11(sc: Phaser.Scene): void {
  const tex: [string, () => HTMLCanvasElement][] = [
    ['pk_planchette', drawPlanchette],
    ['pk_spiritwisp', drawSpiritWisp],
    ['pk_candleflame', drawCandleFlame],
    ['pk_seancering', drawSeanceRing],
    ['pk_saffronthread', drawSaffronThread],
    ['pk_saffroncrown', drawSaffronCrown],
    ['pk_crocus', drawCrocus],
    ['pk_saffrondust', drawSaffronDust],
  ];
  for (const [k, d] of tex) if (!sc.textures.exists(k)) sc.textures.addCanvas(k, d());
}

/** The back of a pie (behind its face). */
const back = (p: PizzaState) => ({ x: p.x, y: p.surfaceY - p.radius * 0.35 });

export class Legends11View implements Legends11Look {
  private a: Arena;
  private sc: Phaser.Scene;
  private img: (x: number, y: number, key: string, under?: boolean | 'back') => Phaser.GameObjects.Image;
  private every: (key: string, gap: number) => boolean;
  /** The séance's threads drawing now (dropped if the scene's moments are cleared). */
  private threads = new Set<Phaser.GameObjects.Graphics>();

  constructor(arena: Arena, img: Legends11View['img'], every: Legends11View['every']) {
    this.a = arena;
    this.sc = arena.sc;
    this.img = img;
    this.every = every;
    ensure11(this.sc);
  }

  // ════════════════════════════ The Séance ════════════════════════════

  channelled(c: Channel): void {
    const a = this.a;
    const sc = this.sc;
    const light = c.light;
    const k = light ? 0.7 : 1;
    const pie = c.pie;
    const src = c.from;
    const spirit = legendLook(src.type.id);
    // (an ordinary pizza's spirit: its finish's glow, else the séance's green)
    const sCol = src.type.rarity === Rarity.Legendary ? spirit.col : src.type.finish?.glow ?? ECTO;
    const o = back(pie);
    const so = back(src);
    // the séance ring turns under the pie, the candles flare round it
    const ring = this.img(o.x, pie.surfaceY - 4, 'pk_seancering', 'back').setBlendMode(ADD).setTint(ECTO).setScale(0.3 * k, 0.12 * k).setAlpha(0);
    sc.tweens.add({ targets: ring, scaleX: 1.05 * k, scaleY: 0.42 * k, alpha: 0.75, duration: 420, ease: 'Back.Out' });
    sc.tweens.add({ targets: ring, angle: 90, duration: 1900 });
    sc.tweens.add({ targets: ring, alpha: 0, delay: 1500, duration: 450, onComplete: () => ring.destroy() });
    for (let i = 0; i < (light ? 3 : 5); i++) {
      const an = Math.PI + 0.3 + (i / 4) * (Math.PI - 0.6);
      const f = this.img(o.x + Math.cos(an) * pie.radius * 1.15, pie.surfaceY + Math.sin(an) * pie.radius * 0.45 - 30, 'pk_candleflame', 'back').setBlendMode(ADD).setScale(0.2).setAlpha(0);
      sc.tweens.add({ targets: f, scale: (0.7 + crand() * 0.2) * k, alpha: 1, duration: 260, delay: i * 70, ease: 'Back.Out' });
      sc.tweens.add({ targets: f, scaleX: f.scaleX * 0.7, duration: 140 + crand() * 60, yoyo: true, repeat: 6, delay: 260 + i * 70 });
      sc.tweens.add({ targets: f, alpha: 0, scale: 0.1, delay: 1500 + i * 60, duration: 300, onComplete: () => f.destroy() });
    }
    // the planchette glides out from behind the pie to the pizza it channels (if it isn't next to it, it still goes)
    const pl = this.img(o.x, o.y - 120 * k, 'pk_planchette', 'back').setScale(0.5 * k).setAlpha(0).setAngle(-8);
    sc.tweens.add({ targets: pl, alpha: 1, duration: 200 });
    sc.tweens.add({ targets: pl, x: so.x, y: so.y - 120 * k, angle: 6, duration: 620, delay: 180, ease: 'Sine.InOut' });
    sc.tweens.add({ targets: pl, alpha: 0, delay: 1450, duration: 300, onComplete: () => pl.destroy() });
    // the spirit rises off it and streams back along a thread of green light into the Séance's pie
    clockOf(sc).after(760, () => {
      if (pie.removed) return;
      const g = sc.add.graphics().setBlendMode(ADD);
      this.a.underLayer.add(g);
      this.threads.add(g);
      const st = { u: 0 };
      const mx = (o.x + so.x) / 2;
      const my = Math.min(o.y, so.y) - 120 * k;
      sc.tweens.add({
        targets: st, u: 1, duration: 900,
        onUpdate: () => {
          g.clear();
          const al = Math.sin(Math.PI * st.u) * (light ? 0.35 : 0.6);
          const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(so.x, so.y - 30), new Phaser.Math.Vector2(mx, my), new Phaser.Math.Vector2(o.x, o.y - 20));
          g.lineStyle(light ? 8 : 12, ECTO, al * 0.4);
          curve.draw(g, 24);
          g.lineStyle(3, 0xe8fff4, al);
          curve.draw(g, 24);
        },
        onComplete: () => {
          this.threads.delete(g);
          g.destroy();
        },
      });
      const w = this.img(so.x, so.y - 20, 'pk_spiritwisp').setBlendMode(ADD).setTint(sCol).setScale(0.2 * k).setAlpha(0);
      const path = { u: 0 };
      sc.tweens.add({ targets: w, alpha: 0.95, scale: 0.85 * k, duration: 260, ease: 'Sine.Out' });
      sc.tweens.add({
        targets: path, u: 1, duration: 760, delay: 160, ease: 'Sine.InOut',
        onUpdate: () => {
          const u = path.u;
          const x = (1 - u) * (1 - u) * so.x + 2 * (1 - u) * u * mx + u * u * o.x;
          const y = (1 - u) * (1 - u) * (so.y - 30) + 2 * (1 - u) * u * my + u * u * (o.y - 20);
          w.setPosition(x, y).setAngle((o.x - so.x) * 0.02 * Math.cos(u * Math.PI));
        },
        onComplete: () => {
          sc.tweens.add({ targets: w, scale: 0.1, alpha: 0, duration: 220, onComplete: () => w.destroy() });
          a.fx.ring(pie.x, pie.surfaceY, ECTO, light ? 0.6 : 0.95, 0.45);
          pizzaPic(pie).perkFired({ quip: false });
        },
      });
      a.sfx('sfx_phantomking_echo', { volume: light ? 0.18 : 0.32, rate: 1.15, throttle: 500 });
    });
    if (this.every('seanceQuip', 1.5)) {
      const name = src.type.name.toUpperCase();
      a.quip(o.x, o.y - (light ? 280 : 340), c.fresh ? `THE SPIRIT MOVES: ${name}!` : `THE SÉANCE: ${name}!`, ECTO_QUIP, light ? 26 : 32);
    }
    a.sfx('sfx_phantomking_stir', { volume: light ? 0.2 : 0.34, throttle: 500 });
  }

  // ════════════════════════════ The Saffron Crown ════════════════════════════

  crowned(c: Crowning): void {
    const a = this.a;
    const sc = this.sc;
    const pie = c.pie;
    const look = legendLook('saffroncrown');
    if (!c.first) {
      // a wave's glint: a sweep of gold and a few threads lifting off the pie
      const light = c.light;
      const sweep = this.img(pie.x - pie.radius, pie.surfaceY - 10, 'glow', 'back').setBlendMode(ADD).setTint(GOLD).setScale(0.5, 1.2).setAlpha(0);
      sc.tweens.add({ targets: sweep, x: pie.x + pie.radius, alpha: { from: 0.55, to: 0 }, duration: 700, ease: 'Sine.InOut', onComplete: () => sweep.destroy() });
      for (let i = 0; i < (light ? 3 : 6); i++) {
        const t = this.img(pie.x + (crand() - 0.5) * pie.radius * 1.4, pie.surfaceY - 10, 'pk_saffronthread').setScale(0.4).setAngle(crand() * 360);
        sc.tweens.add({ targets: t, y: t.y - 60 - crand() * 60, angle: t.angle + (crand() - 0.5) * 240, alpha: 0, duration: 900 + crand() * 400, ease: 'Sine.Out', onComplete: () => t.destroy() });
      }
      a.sfx('sfx_smack_tail_crown', { volume: light ? 0.14 : 0.24, throttle: 1500 });
      return;
    }
    // its crowning (the first wave after it's crowned): the light dims to gold, threads drift down spiralling onto it
    // (lighter in a boss fight: no flash or shake, fewer threads, quieter)
    const light = c.light;
    if (!light) a.flash(260, 255, 196, 80);
    for (let i = 0; i < (light ? 8 : 18); i++) {
      const sx = pie.x + (crand() - 0.5) * 420;
      // (lit gold as they fall, so they read as saffron, not scratches)
      const t = this.img(sx, -40 - crand() * 200, 'pk_saffronthread').setTint(0xffc070, 0xffc070, 0xff6a2a, 0xff6a2a).setScale(0.5 + crand() * 0.3).setAngle(crand() * 360);
      sc.tweens.add({ targets: t, y: pie.surfaceY - 20 + (crand() - 0.5) * 30, x: pie.x + (crand() - 0.5) * pie.radius * 1.4, angle: t.angle + 360 + crand() * 360, duration: 900 + crand() * 500, ease: 'Quad.In' });
      sc.tweens.add({ targets: t, alpha: 0, delay: 1300 + crand() * 500, duration: 300, onComplete: () => t.destroy() });
    }
    // the crown descends over the pie and settles
    const crown = this.img(pie.x, -120, 'pk_saffroncrown').setScale(1.3).setAlpha(0.95);
    sc.tweens.add({ targets: crown, y: pie.surfaceY - pie.radius * 1.0, scale: 1.05, duration: 900, delay: 300, ease: 'Back.Out' });
    sc.tweens.add({ targets: crown, angle: { from: -6, to: 6 }, duration: 420, yoyo: true, repeat: 2, delay: 300 });
    clockOf(sc).after(1200, () => {
      if (pie.removed) {
        crown.destroy();
        return;
      }
      a.fx.ring(pie.x, pie.surfaceY, GOLD, 1.2, 0.5);
      a.fx.ring(pie.x, pie.surfaceY, 0xff5a1a, 0.8, 0.4);
      if (!light) a.shake(120, 0.003);
      // crocus petals and gold dust burst off it
      for (let i = 0; i < 14; i++) {
        const an = -Math.PI / 2 + (crand() - 0.5) * 2.6;
        const v = 120 + crand() * 160;
        const key = i % 3 ? 'pk_saffrondust' : 'pk_crocus';
        const p = this.img(pie.x, pie.surfaceY - 30, key).setBlendMode(key === 'pk_saffrondust' ? ADD : Phaser.BlendModes.NORMAL).setScale(key === 'pk_crocus' ? 0.3 : 1);
        sc.tweens.add({ targets: p, x: p.x + Math.cos(an) * v, y: p.y + Math.sin(an) * v * 0.7, angle: (crand() - 0.5) * 300, alpha: 0, duration: 800 + crand() * 300, ease: 'Quad.Out', onComplete: () => p.destroy() });
      }
      sc.tweens.add({ targets: crown, y: crown.y - 30, alpha: 0, scale: 0.5, delay: 600, duration: 400, onComplete: () => crown.destroy() });
      pizzaPic(pie).perkFired({ quip: false });
      a.sfx('sfx_zeus_crown', { volume: light ? 0.28 : 0.5 });
      a.sfx('sfx_tierrise', { volume: light ? 0.2 : 0.35 });
    });
    a.quip(pie.x, Math.max(H * 0.14, pie.surfaceY - 330), 'CROWNED!', look.css, light ? 38 : 52);
    clockOf(sc).after(700, () => a.quip(W / 2, H * 0.12, `${pie.type.name.toUpperCase()}: PERK ×${CROWN.mult}`, look.css2, 34));
    a.sfx('sfx_legendfanfare', { volume: light ? 0.3 : 0.55 });
  }

  clear(): void {
    for (const g of this.threads) g.destroy();
    this.threads.clear();
  }
}
