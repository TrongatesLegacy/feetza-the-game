// Act 6's Legendaries' looks and sounds (docs/pizza-plan.md, section 17): the choreography of the rules in
// src/core/legends6.ts, kept in its own view file (docs/core-split-plan.md). It draws what the rules tell it,
// from their plain state objects, and decides nothing: cosmetic randomness is crand(), and nothing here waits on or
// moves anything a run depends on (the charge's words and its beam are the rules' clock timers).
//
// - Hammy Ha: the charge, a word a second over its own pie ("OY…", "KAME…", "HAMMY…", as quips: kept below the top
//   HUD and above the pie, never on its face or label), a ki orb of glowing speck swelling over the pie's back edge as
//   sparks stream into it and its crust crackles; then "HA!": a pink-gold beam fires up its lane to the top of the
//   screen, every foot in it flashing as it's hit and flung back up, the screen shaking.
// - The Witching Hour: the Phantom King's spectral clock fades in over the stomped pie's lane, its hands spinning
//   backwards, wisps swirling in; as it turns back the slices fly back onto the pie, the foot is pulled back up on a
//   ghostly streak, and "TIME REWOUND!".
// - Yeti's Igloo: on a boss wave each pie is packed into an igloo of snow round its plate (one course of blocks for
//   each stomp it will take, up to three), snow puffing up; a stomp on it thuds into the snow, chunks of it flying,
//   a course breaking away; the last one bursts. It melts away as the wave closes.
// Restrained: the orb, the clock and the words sit between the feet and the pies, the igloo under the plate (the
// pie, its face, label, freshness bar and shield draw over it); in a boss fight every moment plays lighter.

import Phaser from 'phaser';
import { PIZZA_R, TILT } from '../art/pizzaArt';
import { W } from '../config';
import { drawClockHand, drawGhostClock, drawHamBeam, drawHamSpark, drawHourglass, drawIglooRing, drawKiOrb, drawSandGrain, drawSnowChunk, drawWisp, drawYetiPrint } from '../art/perkPropsLegend6';
import { drawSnowflake } from '../art/perkPropsLegend5';
import { crand } from '../systems/cosmeticRandom';
import type { Arena } from './arena';
import type { Pizza } from './Pizza';
import { legendLook } from './legendary';
import type { FootState } from '../core/foot';
import { footPic, pizzaPic, pizzaPics } from './view/pictures';
import type { PizzaState } from '../core/pizza';
import type { Charge, Rewind, Legends6Look } from '../core/legends6';

/** Sounds these moments play that aren't loaded at boot (all credited already): Iron Heel's, the Mirror Peel's and
 *  the Jellyfish's charges, the heroes' prime beam and blast, the Red Sole's beam; the Ghost of Pizza Future's
 *  rewind, the Sole Proprietor's clock, the Time Stone, the Phantom King's fade and stir, Hades's tick; the Yeti's
 *  snowball and icicle, snow smacks, the kit's shield up and down, the skater's snow spray. */
export const LEGEND6_SFX = [
  'sfx_ironheel_charge', 'sfx_mirrorpeel_charge', 'sfx_jellyfish_charge', 'sfx_hero_primebeam', 'sfx_hero_blast', 'sfx_redsole_beam',
  'sfx_ghostfuture_rewind', 'sfx_soleprop_clock', 'sfx_hero_timestone', 'sfx_phantomking_fade', 'sfx_phantomking_stir', 'sfx_hades_tick',
  'sfx_yeti_snowball', 'sfx_yeti_iciclehit', 'sfx_smack_snow_1', 'sfx_smack_snow_2', 'sfx_smack_snow_heavy', 'sfx_kit_shieldup', 'sfx_kit_shielddown', 'sfx_iceskate_snow',
];

const ADD = Phaser.BlendModes.ADD;
const HAM = [0xff6fb4, 0xffd23f, 0xfff6e8];
const WORDS = ['OY…', 'KAME…', 'HAMMY…'];
/** The igloo ring's textures are 164 px high, the ring's middle 58 px down (as the Cathedral's stone ring). */
const IGLOO_H = 164;

/** Make the moments' textures (once a scene). */
export function ensure6(sc: Phaser.Scene): void {
  const tex: [string, () => HTMLCanvasElement][] = [
    ['pk_hambeam', drawHamBeam],
    ['pk_kiorb', drawKiOrb],
    ['pk_hamspark', drawHamSpark],
    ['pk_ghostclock', drawGhostClock],
    ['pk_hourhand', () => drawClockHand(false)],
    ['pk_minutehand', () => drawClockHand(true)],
    ['pk_hourglass', drawHourglass],
    ['pk_sandgrain', drawSandGrain],
    ['pk_wisp', drawWisp],
    ['pk_snowchunk', drawSnowChunk],
    ['pk_yetiprint', drawYetiPrint],
    ['pk_snowflake', drawSnowflake],
  ];
  for (let n = 1; n <= 3; n++) tex.push([`pk_igloo${n}`, () => drawIglooRing(n)]);
  for (const [k, d] of tex) if (!sc.textures.exists(k)) sc.textures.addCanvas(k, d());
}

interface ChargeLook {
  orb: Phaser.GameObjects.Image;
  halo: Phaser.GameObjects.Image;
}

interface ClockLook {
  face: Phaser.GameObjects.Image;
  hour: Phaser.GameObjects.Image;
  minute: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  x: number;
  y: number;
}

export class Legends6View implements Legends6Look {
  private a: Arena;
  private sc: Phaser.Scene;
  private img: (x: number, y: number, key: string, under?: boolean | 'back') => Phaser.GameObjects.Image;
  private every: (key: string, gap: number) => boolean;
  private charges = new Map<Charge, ChargeLook>();
  private clocks = new Map<Rewind, ClockLook>();
  private igloos = new Map<Pizza, Phaser.GameObjects.Image>();

  constructor(arena: Arena, img: Legends6View['img'], every: Legends6View['every']) {
    this.a = arena;
    this.sc = arena.sc;
    this.img = img;
    this.every = every;
    ensure6(this.sc);
  }

  // ════════════════════════════ Hammy Ha ════════════════════════════

  /** Where the orb gathers: over the pie's back edge, between it and the feet. */
  private orbAt(p: PizzaState): [number, number] {
    return [p.x, p.surfaceY - p.radius * 0.55 - 70];
  }

  private spark(x: number, y: number, s: number, tint: number): Phaser.GameObjects.Image {
    return this.img(x, y, 'pk_hamspark').setBlendMode(ADD).setTint(tint).setScale(s).setRotation(crand() * 0.8);
  }

  /** A word of the charge: the orb swells, sparks stream into it, the crust crackles. */
  chargeWord(c: Charge): void {
    const a = this.a;
    const p = c.p;
    const light = c.light;
    const look = legendLook('hammyha');
    const [ox, oy] = this.orbAt(p);
    let L = this.charges.get(c);
    if (!L) {
      const halo = this.img(ox, oy, 'glow', true).setBlendMode(ADD).setTint(look.col).setAlpha(0).setScale(0.4);
      const orb = this.img(ox, oy, 'pk_kiorb').setBlendMode(ADD).setScale(0.05).setAlpha(0.95);
      L = { orb, halo };
      this.charges.set(c, L);
      pizzaPic(p).perkFired({ quip: false });
      a.sfx('sfx_mirrorpeel_charge', { volume: light ? 0.3 : 0.5 });
    }
    const k = c.word / 3;
    const s = (light ? 0.32 : 0.42) * (0.45 + 0.55 * k);
    this.sc.tweens.add({ targets: L.orb, scale: s, duration: 320, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: L.halo, scale: 0.7 + 1.1 * k, alpha: (light ? 0.35 : 0.55) * (0.5 + 0.5 * k), duration: 320 });
    // (a wobble of energy on the orb as each word lands)
    this.sc.tweens.add({ targets: L.orb, angle: L.orb.angle + 40, duration: 900 });
    a.sfx('sfx_ironheel_charge', { volume: light ? 0.25 : 0.4, rate: 0.85 + c.word * 0.15, throttle: 200 });
    a.quip(p.x, p.surfaceY - p.radius * 0.55 - 190, WORDS[c.word - 1], look.css, light ? 38 : 46);
    // sparks stream in from round the pie to the orb
    for (let i = 0; i < (light ? 4 : 9) + c.word * 2; i++) {
      const ang = crand() * Math.PI * 2;
      const r = 120 + crand() * 90;
      const sp = this.spark(ox + Math.cos(ang) * r, oy + Math.sin(ang) * r * 0.7, 0.3 + crand() * 0.3, HAM[i % 3]);
      this.sc.tweens.add({ targets: sp, x: ox, y: oy, scale: 0.1, alpha: 0.2, duration: 380 + crand() * 300, delay: crand() * 300, ease: 'Quad.In', onComplete: () => sp.destroy() });
    }
    // the crust crackles: sparks off its rim
    for (let i = 0; i < (light ? 3 : 6); i++) {
      const ang = Math.PI + crand() * Math.PI;
      const x = p.x + Math.cos(ang) * p.radius;
      const y = p.surfaceY + 10 + Math.sin(ang) * p.radius * 0.35;
      const sp = this.spark(x, y, 0.25 + crand() * 0.2, HAM[Math.floor(crand() * 2)]);
      this.sc.tweens.add({ targets: sp, y: y - 30 - crand() * 40, x: x + (crand() - 0.5) * 30, alpha: 0, duration: 420 + crand() * 200, onComplete: () => sp.destroy() });
    }
  }

  private dropCharge(c: Charge, burst: boolean): ChargeLook | undefined {
    const L = this.charges.get(c);
    this.charges.delete(c);
    if (!L) return undefined;
    this.sc.tweens.killTweensOf([L.orb, L.halo]);
    this.sc.tweens.add({ targets: [L.orb, L.halo], alpha: 0, scale: burst ? L.orb.scale * 2.2 : 0.05, duration: burst ? 240 : 300, ease: 'Quad.Out', onComplete: () => { L.orb.destroy(); L.halo.destroy(); } });
    return L;
  }

  /** "HA!": the beam up its lane, every foot in it flashing as it's hit and flung up. */
  beam(c: Charge): void {
    const a = this.a;
    const sc = this.sc;
    const light = c.light;
    const look = legendLook('hammyha');
    const p = c.p;
    const [, oy] = this.orbAt(p);
    this.dropCharge(c, true);
    a.sfx('sfx_hero_primebeam', { volume: light ? 0.45 : 0.75 });
    a.sfx('sfx_hero_blast', { volume: light ? 0.3 : 0.5 });
    sc.time.delayedCall(60, () => a.sfx('sfx_redsole_beam', { volume: light ? 0.25 : 0.4 }));
    a.shake(light ? 180 : 360, light ? 0.004 : 0.009);
    // the beam: from the orb up to the top edge, flaring wide and narrowing as it fades
    const h = oy + 40;
    const w = (light ? 0.9 : 1.25) * (p.radius / 100);
    const beam = this.img(c.x, oy + 20, 'pk_hambeam', true).setOrigin(0.5, 1).setBlendMode(ADD).setScale(w * 0.2, h / 256).setAlpha(light ? 0.75 : 1);
    sc.tweens.add({ targets: beam, scaleX: w, duration: 90, ease: 'Quad.Out' });
    sc.tweens.add({ targets: beam, scaleX: w * 0.15, alpha: 0, delay: 420, duration: 300, ease: 'Quad.In', onComplete: () => beam.destroy() });
    const core = this.img(c.x, oy + 20, 'glow', true).setOrigin(0.5, 1).setBlendMode(ADD).setTint(0xffffff).setScale(w * 0.2, h / 128).setAlpha(0.9);
    sc.tweens.add({ targets: core, alpha: 0, scaleX: w * 0.05, duration: 560, ease: 'Quad.In', onComplete: () => core.destroy() });
    // the blast at its root, and a ring on the table round the pie
    a.fx.ring(c.x, oy, look.col, light ? 1.2 : 1.8, 0.5);
    a.fx.ring(p.x, p.surfaceY - 20, 0xffd23f, light ? 1.4 : 2, 0.4);
    for (let i = 0; i < (light ? 6 : 14); i++) {
      const ang = crand() * Math.PI * 2;
      const sp = this.spark(c.x, oy, 0.35 + crand() * 0.35, HAM[i % 3]);
      sc.tweens.add({ targets: sp, x: c.x + Math.cos(ang) * (80 + crand() * 120), y: oy + Math.sin(ang) * (60 + crand() * 80), alpha: 0, duration: 420 + crand() * 200, ease: 'Quad.Out', onComplete: () => sp.destroy() });
    }
    // sparks streaming up the beam
    for (let i = 0; i < (light ? 5 : 12); i++) {
      const sp = this.spark(c.x + (crand() - 0.5) * 60 * w, oy - crand() * 60, 0.3 + crand() * 0.3, HAM[i % 3]);
      sc.tweens.add({ targets: sp, y: -40, alpha: 0, duration: 380 + crand() * 260, delay: crand() * 200, ease: 'Quad.In', onComplete: () => sp.destroy() });
    }
    // each foot it hit flashes; the ones it flung trail a streak up
    for (const f of c.hit) {
      footPic(f).flash(0xffd6ec, 90);
      a.fx.ring(f.cx, f.cy, HAM[Math.floor(crand() * 2)], light ? 0.7 : 1, 0.5);
    }
    for (const f of c.lifted.slice(0, 8)) {
      const st = this.img(f.cx, f.cy + 40, 'glow', true).setOrigin(0.5, 0).setTint(look.col).setBlendMode(ADD).setScale(0.14, 0.6).setAlpha(0.6);
      sc.tweens.add({ targets: st, scaleY: 1.8, alpha: 0, duration: 420, ease: 'Quad.Out', onComplete: () => st.destroy() });
    }
    a.quip(c.x, Math.max(330, oy - 330), 'HA!', look.css, light ? 64 : 88);
  }

  /** The charge came to nothing (its pie gone or its perk off, or the wave over): the orb fizzles out. */
  fizzle(c: Charge): void {
    if (!this.dropCharge(c, false)) return;
    const [ox, oy] = this.orbAt(c.p);
    this.a.fx.puff(ox, oy, 3);
    this.a.sfx('sfx_kit_shielddown', { volume: 0.25, rate: 1.3, throttle: 400 });
  }

  // ════════════════════════════ The Witching Hour ════════════════════════════

  /** The stomp just landed: the Phantom King's clock fades in over its lane, hands spinning backwards. */
  rewindStart(r: Rewind): void {
    const a = this.a;
    const sc = this.sc;
    const p = r.p;
    const light = r.light;
    // (beside the pie, on the side towards the middle of the table, clear of the foot coming down on it and of its
    // face and label)
    const side = p.x <= W / 2 ? 1 : -1;
    const x = p.x + side * (p.radius * 1.05 + 70);
    const y = p.surfaceY - p.radius * 0.5 - 60;
    const k = light ? 0.5 : 0.62;
    pizzaPic(r.src).perkFired({ quip: false });
    const glow = this.img(x, y, 'glow', true).setBlendMode(ADD).setTint(0x9ad8ff).setAlpha(0).setScale(1.2);
    const face = this.img(x, y, 'pk_ghostclock').setAlpha(0).setScale(k * 0.6);
    const minute = this.img(x, y, 'pk_minutehand').setOrigin(0.5, 0.88).setAlpha(0).setScale(k).setRotation(crand() * Math.PI * 2);
    const hour = this.img(x, y, 'pk_hourhand').setOrigin(0.5, 0.88).setAlpha(0).setScale(k).setRotation(crand() * Math.PI * 2);
    this.clocks.set(r, { face, hour, minute, glow, x, y });
    sc.tweens.add({ targets: [face, minute, hour], alpha: light ? 0.7 : 0.95, duration: 180 });
    sc.tweens.add({ targets: face, scale: k, duration: 260, ease: 'Back.Out' });
    sc.tweens.add({ targets: glow, alpha: light ? 0.3 : 0.5, scale: 2.2, duration: 260 });
    // the hands spin back
    sc.tweens.add({ targets: minute, rotation: minute.rotation - Math.PI * 4, duration: 600, ease: 'Sine.In' });
    sc.tweens.add({ targets: hour, rotation: hour.rotation - Math.PI / 3, duration: 600, ease: 'Sine.In' });
    a.sfx('sfx_soleprop_clock', { volume: light ? 0.3 : 0.5, throttle: 300 });
    sc.time.delayedCall(80, () => a.sfx('sfx_ghostfuture_rewind', { volume: light ? 0.4 : 0.65, throttle: 300 }));
    // wisps swirling in to the clock
    for (let i = 0; i < (light ? 3 : 7); i++) {
      const ang = crand() * Math.PI * 2;
      const d = 160 + crand() * 80;
      const w = this.img(x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.7, 'pk_wisp', true).setBlendMode(ADD).setAlpha(0.7).setScale(0.6 + crand() * 0.4).setRotation(ang + Math.PI / 2);
      sc.tweens.add({ targets: w, x, y, alpha: 0, scale: 0.2, angle: w.angle - 120, duration: 560, ease: 'Sine.In', onComplete: () => w.destroy() });
    }
  }

  /** Turned back: the slices fly back onto the pie, the foot is pulled back up on a ghostly streak, the clock fades. */
  rewindDone(r: Rewind): void {
    const a = this.a;
    const sc = this.sc;
    const p = r.p;
    const light = r.light;
    const look = legendLook('witchinghour');
    a.sfx('sfx_hero_timestone', { volume: light ? 0.35 : 0.55, throttle: 300 });
    a.sfx('sfx_phantomking_fade', { volume: light ? 0.25 : 0.4, throttle: 300 });
    a.fx.ring(p.x, p.surfaceY - 20, 0x9ad8ff, light ? 1.4 : 2, 0.4);
    a.fx.ring(p.x, p.surfaceY - 20, 0xffd27a, light ? 1 : 1.4, 0.4);
    // the slices it took fly back in, the way they flew off
    const key = `slice_${p.type.id}`;
    if (sc.textures.exists(key)) {
      for (let i = 0; i < Math.min(4, r.back); i++) {
        const dir = crand() < 0.5 ? -1 : 1;
        const s = this.img(p.x + dir * (200 + crand() * 80), p.surfaceY - 60, key).setScale(p.scale * 0.9, p.scale * 0.45).setAlpha(0).setTint(0xd8f0ff).setAngle(dir * 360);
        sc.tweens.add({ targets: s, alpha: 1, duration: 120, delay: i * 70 });
        sc.tweens.add({ targets: s, x: p.x, angle: 0, duration: 520, delay: i * 70, ease: 'Sine.InOut' });
        sc.tweens.add({ targets: s, y: { value: p.surfaceY - 200, duration: 260, ease: 'Quad.Out', yoyo: true }, delay: i * 70, onComplete: () => s.destroy() });
      }
    }
    // the foot pulled back up on a ghostly streak
    const f = r.f;
    if (f && r.lifted) {
      footPic(f).flash(0xcfeaff, 110);
      const st = this.img(f.cx, f.cy + 40, 'glow', true).setOrigin(0.5, 0).setTint(0x9ad8ff).setBlendMode(ADD).setScale(0.16, 0.6).setAlpha(0.4);
      sc.tweens.add({ targets: st, scaleY: 2, alpha: 0, duration: 520, ease: 'Quad.Out', onComplete: () => st.destroy() });
    }
    this.clockOut(r);
    a.quip(p.x, p.surfaceY - p.radius * 0.55 - 150, r.back > 0 ? 'TIME REWOUND!' : 'REWOUND!', look.css, light ? 38 : 46);
  }

  /** Its pie was destroyed before the clock turned back: the clock fades out. */
  rewindMiss(r: Rewind): void {
    this.clockOut(r);
  }

  private clockOut(r: Rewind): void {
    const L = this.clocks.get(r);
    this.clocks.delete(r);
    if (!L) return;
    const parts = [L.face, L.hour, L.minute, L.glow];
    this.sc.tweens.killTweensOf(parts);
    this.sc.tweens.add({ targets: parts, alpha: 0, duration: 420, onComplete: () => parts.forEach((o) => o.destroy()) });
    this.sc.tweens.add({ targets: L.face, scale: L.face.scale * 1.2, duration: 420 });
  }

  // ════════════════════════════ Yeti's Igloo ════════════════════════════

  /** Where a pizza's igloo sits: round its plate (as the Cathedral's stone ring): x, y, the scale across and down. */
  private ringAt(p: Pizza): [number, number, number, number] {
    const k = ((PIZZA_R + 40) * p.scale * 1.04) / 126;
    const ky = k * ((126 * TILT) / 38);
    return [p.x, p.y - 2 * p.scale, k, ky];
  }

  private igloo(p: Pizza, n: number): Phaser.GameObjects.Image {
    const key = `pk_igloo${Math.max(1, Math.min(3, n))}`;
    let r = this.igloos.get(p);
    if (!r || !r.active) {
      r = this.img(p.x, p.y, key, 'back').setOrigin(0.5, 58 / IGLOO_H);
      this.igloos.set(p, r);
    } else if (r.texture.key !== key) r.setTexture(key);
    return r;
  }

  /** A boss wave starts: each pie is packed into its igloo, snow puffing up, the Yeti's roar far off. */
  iglooBuild(psState: PizzaState[], light: boolean): void {
    const ps = pizzaPics(psState);
    const a = this.a;
    a.sfx('sfx_iceskate_snow', { volume: light ? 0.3 : 0.5, throttle: 500 });
    a.sfx('sfx_kit_shieldup', { volume: light ? 0.25 : 0.4, rate: 0.8, throttle: 500 });
    for (const p of ps) {
      const [x, y, k, ky] = this.ringAt(p);
      const ring = this.igloo(p, Number(p.flags.igloo ?? 0));
      ring.setPosition(x, y + 30).setScale(k, ky * 0.5).setAlpha(0);
      this.sc.tweens.add({ targets: ring, y, scaleY: ky, alpha: 1, duration: 460, ease: 'Back.Out' });
      for (let i = 0; i < (light ? 2 : 5); i++) a.fx.puff(x + (crand() - 0.5) * p.radius * 2.2, y + 10, 2);
    }
    const mid = ps[Math.floor(ps.length / 2)];
    if (mid && this.every('iglooBuild', 3)) a.quip(mid.x, mid.surfaceY - 200, "YETI'S IGLOO!", legendLook('yetiigloo').css, light ? 36 : 44);
  }

  /** Every frame: each pizza's igloo, a course of snow for each stomp it has left (dimmed while no Yeti's Igloo
   *  grants). */
  iglooShells(psState: PizzaState[], on: boolean): void {
    const ps = pizzaPics(psState);
    for (const [p, r] of this.igloos) {
      if (!r.active) {
        this.igloos.delete(p);
        continue;
      }
      const n = Number(p.flags.igloo ?? 0);
      if (p.dead || !ps.includes(p) || n <= 0) {
        if (!this.sc.tweens.isTweening(r)) {
          this.igloos.delete(p);
          this.sc.tweens.add({ targets: r, alpha: 0, duration: 200, onComplete: () => r.destroy() });
        }
        continue;
      }
      if (this.sc.tweens.isTweening(r)) continue;
      const [x, y, k, ky] = this.ringAt(p);
      this.igloo(p, n).setPosition(x, y).setScale(k, ky).setAlpha(on ? 1 : 0.45);
    }
  }

  /** The stomp thuds into the snow: chunks fly off, a course breaks away (the last bursts), the foot frosts. */
  iglooBlock(fState: FootState, pState: PizzaState, srcState: PizzaState, left: number, light: boolean): void {
    const f = footPic(fState);
    const p = pizzaPic(pState);
    const src = pizzaPic(srcState);
    const a = this.a;
    const look = legendLook('yetiigloo');
    const [x, y, k, ky] = this.ringAt(p);
    src.perkFired({ quip: false });
    a.sfx('sfx_smack_snow_heavy', { volume: light ? 0.55 : 0.8 });
    a.sfx(crand() < 0.5 ? 'sfx_smack_snow_1' : 'sfx_smack_snow_2', { volume: light ? 0.35 : 0.55, throttle: 100 });
    if (left <= 0) this.sc.time.delayedCall(90, () => a.sfx('sfx_yeti_iciclehit', { volume: light ? 0.3 : 0.5, throttle: 200 }));
    a.shake(light ? 80 : 150, light ? 0.003 : 0.005);
    a.fx.ring(f.cx, p.surfaceY - 60, 0xe6f4ff, 1.4, 0.5);
    a.fx.frost(f.cx, f.cy + 30);
    const ring = this.igloos.get(p);
    if (ring?.active) {
      this.sc.tweens.killTweensOf(ring);
      if (left <= 0) {
        this.igloos.delete(p);
        this.sc.tweens.add({ targets: ring, scaleX: k * 1.12, scaleY: ky * 1.2, alpha: 0, duration: 280, ease: 'Quad.Out', onComplete: () => ring.destroy() });
      } else {
        this.igloo(p, left).setScale(k * 1.06, ky * 1.06);
        this.sc.tweens.add({ targets: ring, scaleX: k, scaleY: ky, duration: 200 });
      }
    }
    const n = light ? 7 : 14;
    for (let i = 0; i < n; i++) {
      const ang = Math.PI + crand() * Math.PI;
      const sp = 160 + crand() * 260;
      const side = crand() < 0.5 ? -1 : 1;
      const sx = x + side * p.radius * (0.9 + crand() * 0.3);
      const chip = this.img(sx, y - 10, i % 3 === 0 ? 'pk_snowflake' : 'pk_snowchunk').setScale(0.5 + crand() * 0.6).setRotation(crand() * 6);
      this.sc.tweens.add({ targets: chip, x: sx + side * Math.abs(Math.cos(ang)) * sp * 0.6, y: y - 10 + Math.sin(ang) * sp * 0.45 + 90, angle: (crand() - 0.5) * 420, alpha: 0, duration: 620 + crand() * 300, ease: 'Quad.Out', onComplete: () => chip.destroy() });
    }
    for (let i = 0; i < (light ? 2 : 5); i++) a.fx.puff(f.x + (crand() - 0.5) * 120, p.surfaceY - 30, 2);
    a.quip(f.x, p.surfaceY - 160, left > 0 ? `IGLOO HOLDS! ${left} LEFT` : 'IGLOO BROKEN!', look.css, light ? 36 : 44);
  }

  /** The wave closes: the igloos melt into the table. */
  iglooMelt(): void {
    for (const r of this.igloos.values()) {
      if (!r.active) continue;
      this.sc.tweens.killTweensOf(r);
      this.sc.tweens.add({ targets: r, alpha: 0, y: r.y + 16, scaleY: r.scaleY * 0.7, duration: 500, onComplete: () => r.destroy() });
    }
    this.igloos.clear();
  }

  // ——— the scene ———

  clear(): void {
    for (const L of this.charges.values()) {
      L.orb.destroy();
      L.halo.destroy();
    }
    this.charges.clear();
    for (const L of this.clocks.values()) for (const o of [L.face, L.hour, L.minute, L.glow]) o.destroy();
    this.clocks.clear();
    for (const r of this.igloos.values()) r.destroy();
    this.igloos.clear();
  }
}
