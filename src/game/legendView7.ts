// Act 7's Legendaries' looks and sounds (docs/pizza-plan.md, section 19): the choreography of the rules in
// src/core/legends7.ts, kept in its own view file (docs/core-split-plan.md). It draws what the rules tell it, from
// their plain state objects, and decides nothing: cosmetic randomness is crand(), and nothing here waits on or moves
// anything a run depends on (the shockwave's hits and the shield's flight are the rules' clock timers and tweens).
//
// - Doom Gauntlet: Doomstomp's gauntlet punches up at the peel, its knuckles flaring green, and the shockwave rolls out
//   from it across the field (a ring of green energy with black krackle riding in it, a second ring behind); each foot
//   flashes green as the ring reaches it, krackle bursting off it; the screen shakes.
// - Star-Spangled Crust: Captain Pizzeria's shield spins off the peel on a trail of stars, clangs off each foot it
//   hits in a burst of stars (a white ring, a red one), and spins back home to the peel.
// - Midnight Slice: as a night stage's wave starts, night falls: the edges of the screen darken for a moment, the moon
//   rises behind the feet, two searchlight beams sweep across them from the table's corners and rain streaks down;
//   "MIDNIGHT!" over its pie. Every foot it marks gets the searchlight's crescent reticle, which stays on it (turning
//   slowly) while the mark holds.
// Restrained: everything plays over the feet, never on a pie's face, label, freshness bar or shield; in a boss fight
// every moment plays lighter (fewer sparks, softer shakes, quieter sounds, a smaller shockwave and paler beams).

import Phaser from 'phaser';
import { H, W } from '../config';
import { drawGauntlet, drawKrackle, drawNightMoon, drawNightReticle, drawRainStreak, drawSearchBeam, drawShockRing, drawStarShield, drawStarSpark } from '../art/perkPropsLegend7';
import { crand } from '../systems/cosmeticRandom';
import type { Arena } from './arena';
import { legendLook } from './legendary';
import type { FootState } from '../core/foot';
import { footPic, pizzaPic } from './view/pictures';
import type { PizzaState } from '../core/pizza';
import type { Legends7Look, Shield, Shock } from '../core/legends7';

/** Sounds these moments play that aren't loaded at boot (all credited already): Thanfoot's power and snap wind,
 *  Doomstomp's quake and stomp, a heavy metal smack; Captain Pizzeria's shield throw, block and catch, his smack, the
 *  Liberty call; Batpeel's night falling, the hero radar's ping and the crescent's chime. */
export const LEGEND7_SFX = [
  'sfx_thanfoot_power', 'sfx_thanfoot_snapwind', 'sfx_doomstomp_quake', 'sfx_doomstomp_stomp', 'sfx_smack_metal_heavy',
  'sfx_hero_shield', 'sfx_hero_shieldblock', 'sfx_hero_catch', 'sfx_smack_hero_captainpizzeria', 'sfx_hero_liberty',
  'sfx_hero_nightfalls', 'sfx_hero_radar', 'sfx_hero_crescent',
];

const ADD = Phaser.BlendModes.ADD;
const GREEN = [0x6dff7a, 0x2ed65a, 0xe6ffe0];
const STARS = [0xffffff, 0xd8283a, 0x6a8aff, 0xffd23f];

/** Make the moments' textures (once a scene). */
export function ensure7(sc: Phaser.Scene): void {
  const tex: [string, () => HTMLCanvasElement][] = [
    ['pk_gauntlet', drawGauntlet],
    ['pk_shockring', drawShockRing],
    ['pk_krackle', drawKrackle],
    ['pk_starshield', drawStarShield],
    ['pk_starspark', drawStarSpark],
    ['pk_searchbeam', drawSearchBeam],
    ['pk_nightreticle', drawNightReticle],
    ['pk_rainstreak', drawRainStreak],
    ['pk_nightmoon', drawNightMoon],
  ];
  for (const [k, d] of tex) if (!sc.textures.exists(k)) sc.textures.addCanvas(k, d());
}

interface ShieldLook {
  img: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  trailAt: number;
}

export class Legends7View implements Legends7Look {
  private a: Arena;
  private sc: Phaser.Scene;
  private img: (x: number, y: number, key: string, under?: boolean | 'back') => Phaser.GameObjects.Image;
  private every: (key: string, gap: number) => boolean;
  private shields = new Map<Shield, ShieldLook>();
  private reticles = new Map<FootState, Phaser.GameObjects.Image>();
  private stepping = false;

  constructor(arena: Arena, img: Legends7View['img'], every: Legends7View['every']) {
    this.a = arena;
    this.sc = arena.sc;
    this.img = img;
    this.every = every;
    ensure7(this.sc);
  }

  /** Keep the shield and the reticles on what they follow (only while there's one). */
  private follow(): void {
    if (this.stepping) return;
    this.stepping = true;
    this.sc.events.on('update', this.step, this);
  }

  private step(_t: number, dms: number): void {
    const dt = dms / 1000;
    const now = this.a.now();
    for (const [s, L] of this.shields) {
      L.img.setPosition(s.x, s.y).setRotation(L.img.rotation + dt * 18);
      L.glow.setPosition(s.x, s.y);
      L.trailAt -= dt;
      if (L.trailAt <= 0) {
        L.trailAt = s.light ? 0.06 : 0.03;
        const sp = this.img(s.x, s.y, 'pk_starspark').setBlendMode(ADD).setScale(0.4 + crand() * 0.3).setTint(STARS[Math.floor(crand() * 4)]);
        this.sc.tweens.add({ targets: sp, alpha: 0, scale: 0.1, y: s.y + 10 + crand() * 20, duration: 300 + crand() * 200, onComplete: () => sp.destroy() });
      }
    }
    for (const [f, r] of this.reticles) {
      if (!f.alive || f.heldUntil <= now) {
        this.reticles.delete(f);
        this.sc.tweens.add({ targets: r, alpha: 0, scale: r.scale * 1.4, duration: 220, onComplete: () => r.destroy() });
        continue;
      }
      r.setPosition(f.cx, f.cy).setRotation(r.rotation + dt * 0.8);
    }
    if (!this.shields.size && !this.reticles.size) {
      this.sc.events.off('update', this.step, this);
      this.stepping = false;
    }
  }

  private spark(x: number, y: number, key: string, s: number, tint: number): Phaser.GameObjects.Image {
    return this.img(x, y, key).setBlendMode(ADD).setTint(tint).setScale(s).setRotation(crand() * TAU);
  }

  // ════════════════════════════ Doom Gauntlet ════════════════════════════

  shockStart(s: Shock): void {
    const a = this.a;
    const sc = this.sc;
    const light = s.light;
    const look = legendLook('doomgauntlet');
    // the gauntlet punches up at the peel, its knuckles flaring
    const fist = this.img(s.x, s.y + 40, 'pk_gauntlet').setScale(0.2).setAlpha(0);
    sc.tweens.add({ targets: fist, y: s.y - 30, scale: light ? 0.55 : 0.75, alpha: 1, duration: 130, ease: 'Back.Out' });
    sc.tweens.add({ targets: fist, alpha: 0, scale: light ? 0.7 : 0.95, delay: 260, duration: 260, ease: 'Quad.In', onComplete: () => fist.destroy() });
    const flare = this.img(s.x, s.y - 30, 'glow').setBlendMode(ADD).setTint(look.col).setScale(0.3).setAlpha(0.9);
    sc.tweens.add({ targets: flare, scale: light ? 1.6 : 2.4, alpha: 0, duration: 420, ease: 'Quad.Out', onComplete: () => flare.destroy() });
    // the rings roll out, reaching the furthest foot as the rules' hits do
    const full = (s.reach * 2) / (256 * 0.92);
    for (const [delay, k, alpha] of [[0, 1, light ? 0.65 : 0.95], [70, 0.92, light ? 0.35 : 0.55]] as const) {
      const ring = this.img(s.x, s.y, 'pk_shockring').setBlendMode(ADD).setScale(0.05).setAlpha(alpha);
      sc.tweens.add({ targets: ring, scale: full * k, duration: s.ms, delay, ease: 'Linear' });
      sc.tweens.add({ targets: ring, alpha: 0, rotation: crand() * 0.6, delay: delay + s.ms * 0.6, duration: s.ms * 0.6, onComplete: () => ring.destroy() });
    }
    // krackle thrown off the fist
    for (let i = 0; i < (light ? 5 : 12); i++) {
      const ang = crand() * TAU;
      const k = this.spark(s.x, s.y - 30, 'pk_krackle', 0.4 + crand() * 0.5, GREEN[i % 3]);
      sc.tweens.add({ targets: k, x: s.x + Math.cos(ang) * (90 + crand() * 160), y: s.y - 30 + Math.sin(ang) * (70 + crand() * 120), alpha: 0, scale: 0.15, duration: 380 + crand() * 260, ease: 'Quad.Out', onComplete: () => k.destroy() });
    }
    a.sfx('sfx_thanfoot_power', { volume: light ? 0.35 : 0.6 });
    a.sfx('sfx_doomstomp_quake', { volume: light ? 0.3 : 0.55 });
    a.shake(light ? 160 : 320, light ? 0.004 : 0.008);
    if (this.every('doomQuip', 3)) a.quip(W / 2, 300, 'DOOM GAUNTLET!', look.css, light ? 38 : 50);
    for (const p of this.a.alivePizzas()) if (p.type.id === 'doomgauntlet') pizzaPic(p).perkFired({ quip: false });
  }

  shockHit(s: Shock, f: FootState): void {
    const a = this.a;
    footPic(f).flash(0xb8ffb8, 90);
    const k = this.spark(f.cx, f.cy, 'pk_krackle', s.light ? 0.5 : 0.8, GREEN[Math.floor(crand() * 3)]);
    this.sc.tweens.add({ targets: k, scale: k.scale * 1.8, alpha: 0, duration: 300, ease: 'Quad.Out', onComplete: () => k.destroy() });
    a.fx.ring(f.cx, f.cy, 0x6dff7a, s.light ? 0.6 : 0.9, 0.5);
    a.sfx('sfx_smack_metal_heavy', { volume: s.light ? 0.2 : 0.35, rate: 0.9 + crand() * 0.3, throttle: 70 });
  }

  // ════════════════════════════ Star-Spangled Crust ════════════════════════════

  shieldThrow(s: Shield): void {
    const look = legendLook('starspangled');
    const img = this.img(s.x, s.y, 'pk_starshield').setScale(s.light ? 0.56 : 0.72);
    const glow = this.img(s.x, s.y, 'glow', true).setBlendMode(ADD).setTint(look.col2).setScale(0.55).setAlpha(s.light ? 0.35 : 0.55);
    this.shields.set(s, { img, glow, trailAt: 0 });
    this.follow();
    this.a.sfx('sfx_hero_shield', { volume: s.light ? 0.35 : 0.6 });
    for (const p of this.a.alivePizzas()) if (p.type.id === 'starspangled') pizzaPic(p).perkFired({ quip: false });
  }

  shieldHop(s: Shield, f: FootState): void {
    const a = this.a;
    const look = legendLook('starspangled');
    footPic(f).flash(0xffffff, 70);
    a.fx.ring(f.cx, f.cy, 0xffffff, s.light ? 0.6 : 0.85, 0.5);
    a.fx.ring(f.cx, f.cy, look.col, s.light ? 0.8 : 1.1, 0.5);
    for (let i = 0; i < (s.light ? 4 : 8); i++) {
      const ang = crand() * TAU;
      const sp = this.spark(f.cx, f.cy, 'pk_starspark', 0.5 + crand() * 0.4, STARS[i % 4]);
      this.sc.tweens.add({ targets: sp, x: f.cx + Math.cos(ang) * (50 + crand() * 60), y: f.cy + Math.sin(ang) * (40 + crand() * 50), alpha: 0, duration: 340 + crand() * 160, ease: 'Quad.Out', onComplete: () => sp.destroy() });
    }
    a.sfx('sfx_hero_shieldblock', { volume: s.light ? 0.3 : 0.5, rate: 0.9 + s.hit.length * 0.06, throttle: 60 });
    if (s.hit.length === 1 && this.every('shieldQuip', 2.5)) a.quip(f.cx, Math.max(320, f.cy - 130), 'RICOCHET!', look.css, s.light ? 34 : 42);
    if (s.hit.length > 1) a.quip(f.cx, Math.max(320, f.cy - 110), `×${s.hit.length}`, '#ffffff', s.light ? 26 : 32);
  }

  shieldHome(s: Shield): void {
    const L = this.shields.get(s);
    this.shields.delete(s);
    if (!L) return;
    this.a.sfx('sfx_hero_catch', { volume: s.light ? 0.25 : 0.4 });
    this.sc.tweens.add({ targets: [L.img, L.glow], alpha: 0, scale: 0.2, duration: 160, onComplete: () => { L.img.destroy(); L.glow.destroy(); } });
  }

  // ════════════════════════════ Midnight Slice ════════════════════════════

  nightFall(ps: PizzaState[], light: boolean): void {
    const a = this.a;
    const sc = this.sc;
    const look = legendLook('midnightslice');
    // the edges of the screen darken for a moment (a vignette: the table's middle and the pies stay lit)
    const dusk = sc.add.image(W / 2, H / 2, 'glow').setTint(0x000000).setAlpha(0).setScale((W * 1.6) / 256, (H * 1.6) / 256);
    a.underLayer.add(dusk);
    sc.tweens.add({ targets: dusk, alpha: light ? 0.12 : 0.22, duration: 400, yoyo: true, hold: 900, onComplete: () => dusk.destroy() });
    // the moon rises behind the feet
    const moon = this.img(W * 0.78, 420, 'pk_nightmoon', 'back').setAlpha(0).setScale(light ? 0.6 : 0.8);
    sc.tweens.add({ targets: moon, y: 360, alpha: light ? 0.55 : 0.85, duration: 700, ease: 'Quad.Out' });
    sc.tweens.add({ targets: moon, alpha: 0, delay: 1900, duration: 700, onComplete: () => moon.destroy() });
    // two searchlights sweep across the feet from the table's corners
    const table = (ps[0]?.surfaceY ?? 820) - 60;
    for (const side of [-1, 1]) {
      const x = W / 2 + side * W * 0.42;
      const beam = this.img(x, table, 'pk_searchbeam', 'back').setOrigin(0.5, 1).setBlendMode(ADD).setAlpha(0).setScale(2.4, 1.9).setAngle(side * 40);
      sc.tweens.add({ targets: beam, alpha: light ? 0.4 : 0.7, duration: 260 });
      sc.tweens.add({ targets: beam, angle: -side * 30, duration: 1500, ease: 'Sine.InOut' });
      sc.tweens.add({ targets: beam, alpha: 0, delay: 1500, duration: 500, onComplete: () => beam.destroy() });
    }
    // rain streaking down over the feet
    for (let i = 0; i < (light ? 16 : 34); i++) {
      const x = crand() * W;
      const y = 120 + crand() * 300;
      const r = this.img(x, y, 'pk_rainstreak').setAlpha(0.7).setScale(1 + crand() * 0.6).setAngle(12);
      sc.tweens.add({ targets: r, x: x - 60, y: y + 420 + crand() * 160, alpha: 0, duration: 520 + crand() * 300, delay: crand() * 900, onComplete: () => r.destroy() });
    }
    for (const p of ps) {
      pizzaPic(p).perkFired({ quip: false });
      a.quip(p.x, p.surfaceY - p.radius * 0.55 - 250, 'MIDNIGHT!', look.css, light ? 38 : 48);
    }
    a.sfx('sfx_hero_nightfalls', { volume: light ? 0.35 : 0.6 });
    a.sfx('sfx_thunder', { volume: light ? 0.15 : 0.3, rate: 0.9 });
  }

  nightMarked(f: FootState): void {
    if (this.reticles.has(f) || !f.alive) return;
    const r = this.img(f.cx, f.cy, 'pk_nightreticle').setScale(1.4).setAlpha(0);
    this.sc.tweens.add({ targets: r, scale: f.isBossLike ? 1.1 : 0.8, alpha: 0.85, duration: 240, ease: 'Back.Out' });
    this.reticles.set(f, r);
    this.follow();
    if (this.every('nightPing', 0.25)) this.a.sfx('sfx_hero_radar', { volume: 0.18, rate: 1.2 + crand() * 0.3, throttle: 120 });
  }

  clear(): void {
    for (const L of this.shields.values()) {
      L.img.destroy();
      L.glow.destroy();
    }
    this.shields.clear();
    for (const r of this.reticles.values()) r.destroy();
    this.reticles.clear();
    if (this.stepping) this.sc.events.off('update', this.step, this);
    this.stepping = false;
  }
}

const TAU = Math.PI * 2;
