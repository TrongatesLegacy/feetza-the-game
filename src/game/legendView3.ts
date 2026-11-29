// Act 3's Legendaries' looks and sounds (docs/pizza-plan.md, section 14): the choreography of the rules in
// src/core/legends3.ts, kept in its own view file (docs/core-split-plan.md). It draws what the rules tell it, from their
// plain state objects, and decides nothing: cosmetic randomness is crand(), and the only clock tweens here are the ones
// that draw a beaten foot into a portal or the hole (its picture's last move, ending in its destroy).
//
// - Cosmic Crouton Supreme: the crouton flies off its orbit to the foot, trailing stardust, and tears a portal open
//   round it; stars streak in, the foot is drawn in spinning and shrinking, and it snaps shut. On a boss it opens
//   behind it and a cosmic blast goes off.
// - Roar Roast: embers drawn in to the pie (the breath in), then the hearth's flame bursts up behind it, flickering, a
//   blast of heat rolls across the table with its ripple through the air (the lens pass), and every foot reels.
// - Black Olive Hole: the olive rises out of the pie into its lane, spinning, and opens the event horizon there: the
//   disc spinning round it, its far side lensed up round the hole, stars streaking in; the feet lean and stretch into
//   it, trailing streaks of their light; it implodes in a flash as it closes.

import { clockOf } from '../core/clock';
import Phaser from 'phaser';
import { W } from '../config';
import { CROUTON_FRAMES, drawAccretionDisc, drawBigOlive, drawCoal, drawCroutonFrame, drawEventHorizon, drawHearthFlame, drawPortal, drawStarStreak } from '../art/perkPropsLegend3';
import type { FootState } from '../core/foot';
import type { Caught, Hole, Legends3Look, Portal } from '../core/legends3';
import type { PizzaState } from '../core/pizza';
import { crand } from '../systems/cosmeticRandom';
import type { Arena } from './arena';
import { legendLook } from './legendary';
import { lensIdle, lensOff, lensOn, type LensFX } from './lensFx';
import { footPic, pizzaPic } from './view/pictures';

/** Sounds Act 3's perks play that aren't loaded at boot (all credited already): the Cosmic Croc's black hole and its
 *  closing, Thanfoot's portal, UFO Toe's abduction, the cosmic smacks; the fire's ignite and roar. The roar's own
 *  synthesized sound (sfx_legendroar) has a one-word name: loaded at boot. */
export const LEGEND3_SFX = [
  'sfx_cosmiccroc_blackhole', 'sfx_cosmiccroc_holeclose', 'sfx_thanfoot_portal', 'sfx_ufotoe_abduct', 'sfx_smack_cosmic_heavy', 'sfx_smack_cosmic_2',
  'sfx_surtr_ignite', 'sfx_hero_firedup', 'sfx_smack_fire_heavy', 'sfx_smack_fire_1', 'sfx_soleunbound_hole',
];

/** Make the moments' textures (once a scene). */
function ensure3(sc: Phaser.Scene): void {
  const tex: [string, () => HTMLCanvasElement][] = [
    ['pk_portal', drawPortal],
    ['pk_starstreak', drawStarStreak],
    ['pk_hearthflame0', () => drawHearthFlame(0)],
    ['pk_hearthflame1', () => drawHearthFlame(0.33)],
    ['pk_hearthflame2', () => drawHearthFlame(0.66)],
    ['pk_coal', drawCoal],
    ['pk_horizon', drawEventHorizon],
    ['pk_disc', drawAccretionDisc],
    ['pk_bigolive', drawBigOlive],
  ];
  for (let i = 0; i < CROUTON_FRAMES; i++) tex.push([`pk_crouton${i}`, () => drawCroutonFrame(i)]);
  for (const [k, draw] of tex) if (!sc.textures.exists(k)) sc.textures.addCanvas(k, draw());
}

/** A portal as drawn: its swirl and the glow round it. */
interface PortalLook {
  por: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Image | null;
}

/** The hole as drawn. */
interface HoleLook {
  olive: Phaser.GameObjects.Image;
  horizon: Phaser.GameObjects.Image;
  disc: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Image;
  /** The disc and its lensed ring are spun flat inside boxes that tilt them. */
  discBox: Phaser.GameObjects.Container;
  ringBox: Phaser.GameObjects.Container;
  glow: Phaser.GameObjects.Image;
  lens: LensFX | null;
  starT: number;
  /** Each caught foot's next streak of light. */
  trail: Map<Caught, number>;
}

export class Legends3View implements Legends3Look {
  private a: Arena;
  private sc: Phaser.Scene;
  private img: (x: number, y: number, key: string, under?: boolean | 'back') => Phaser.GameObjects.Image;
  private every: (key: string, gap: number) => boolean;
  private bossFight: () => boolean;
  private portals = new Map<Portal, PortalLook>();
  private holes = new Map<Hole, HoleLook>();
  /** The lens pass, while the roar's ripple rolls out. */
  private wave: { lens: LensFX; t: number; x: number; y: number } | null = null;

  constructor(arena: Arena, img: Legends3View['img'], every: Legends3View['every'], bossFight: () => boolean) {
    this.a = arena;
    this.sc = arena.sc;
    this.img = img;
    this.every = every;
    this.bossFight = bossFight;
    ensure3(this.sc);
  }

  fired(pies: PizzaState[]): void {
    for (const p of pies) pizzaPic(p).perkFired({ quip: false });
  }

  // ════════════════════════════ Cosmic Crouton Supreme ════════════════════════════

  roarSparks(f: FootState): void {
    if (this.every('roarHit', 0.12)) {
      this.a.fx.burn(f.cx + (crand() - 0.5) * 30, f.cy + 20);
      this.a.fx.ring(f.cx, f.cy + 30, 0xff8a2a, 0.7, 0.5);
    }
  }

  /** The crouton flies off its orbit to the foot, trailing stardust, and tears a portal open where it lands. */
  private croutonFly(src: PizzaState, tx: number, ty: number, ms: number): void {
    const x0 = src.x + src.radius * 0.9;
    const y0 = src.surfaceY - src.radius * 0.3;
    const cr = this.img(x0, y0, 'pk_crouton0').setScale(0.55);
    let fr = 0;
    this.sc.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ms,
      ease: 'Sine.In',
      onUpdate: (tw) => {
        if (!cr.active) return;
        const u = tw.getValue() ?? 0;
        cr.setPosition(x0 + (tx - x0) * u, y0 + (ty - y0) * u - Math.sin(u * Math.PI) * 140);
        fr = (fr + 1) % CROUTON_FRAMES;
        cr.setTexture(`pk_crouton${fr}`).setScale(0.55 - 0.2 * u);
        if (crand() < 0.7) this.a.fx.propTrail(cr.x, cr.y, crand() < 0.5 ? 0x9a8cff : 0xffe2a0, 0.45);
      },
      onComplete: () => cr.destroy(),
    });
  }

  portalStart(po: Portal): void {
    const look = legendLook('cosmiccrouton');
    const { x: px, y: py } = po;
    this.croutonFly(po.src, px, py, 220);
    this.a.sfx('sfx_thanfoot_portal', { volume: 0.7, throttle: 150 });
    // the portal, behind the foot's middle (it's under the other effects: the foot is drawn into it)
    const ring = this.img(px, py, 'glow', true).setTint(look.col).setBlendMode(Phaser.BlendModes.ADD).setScale(0.2).setAlpha(0);
    const por = this.img(px, py, 'pk_portal', true).setScale(0.05).setAlpha(0);
    this.portals.set(po, { por, ring });
  }

  portalOpen(po: Portal): void {
    const a = this.a;
    const L = this.portals.get(po);
    if (!L) return;
    const { por, ring } = L;
    const { x: px, y: py, light } = po;
    const look = legendLook('cosmiccrouton');
    this.sc.tweens.add({ targets: por, scale: 1.05, alpha: 1, duration: 220, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: por, angle: -540, duration: 1100 });
    this.sc.tweens.add({ targets: ring, scale: 2.6, alpha: 0.6, duration: 220, ease: 'Quad.Out' });
    a.fx.ring(px, py, 0x7df9ff, 1.8, 0.9);
    a.shake(light ? 60 : 110, light ? 0.002 : 0.004);
    a.quip(px, Math.max(150, py - 220), 'COSMIC CROUTON!', look.css, 42);
    // stars streaking into it
    for (let i = 0; i < (light ? 5 : 10); i++) this.streak(px, py, 140 + crand() * 260, 300 + crand() * 200, crand() * 160);
  }

  portalTake(po: Portal): void {
    const { f, src, x: px, y: py } = po;
    this.a.sfx('sfx_ufotoe_abduct', { volume: 0.7, throttle: 120 });
    this.suckIn(f, px, py, 460, 4);
    this.a.quip(px, Math.min(Math.max(150, py - 220) + 330, src.surfaceY - src.radius - 90), 'LOST IN SPACE!', '#bff6ff', 36);
  }

  portalShut(po: Portal): void {
    const a = this.a;
    const L = this.portals.get(po);
    this.portals.delete(po);
    if (!L || !L.por.active) return;
    const { por, ring } = L;
    const { x: px, y: py, light } = po;
    const look = legendLook('cosmiccrouton');
    a.sfx('sfx_cosmiccroc_holeclose', { volume: 0.6, throttle: 150 });
    a.fx.glint(px, py, light ? 3 : 6);
    a.fx.ring(px, py, look.col2, 1.2, 0.9);
    this.sc.tweens.add({ targets: por, scale: 0, alpha: 0.4, duration: 180, ease: 'Back.In', onComplete: () => por.destroy() });
    if (ring) this.sc.tweens.add({ targets: ring, scale: 0.1, alpha: 0, duration: 200, onComplete: () => ring.destroy() });
  }

  blastStart(po: Portal): void {
    this.croutonFly(po.src, po.x, po.y, 220);
    this.a.sfx('sfx_thanfoot_portal', { volume: 0.7, throttle: 150 });
    const por = this.img(po.x, po.y, 'pk_portal', true).setScale(0.05).setAlpha(0);
    this.portals.set(po, { por, ring: null });
  }

  blastOpen(po: Portal): void {
    const a = this.a;
    const L = this.portals.get(po);
    this.portals.delete(po);
    if (!L) return;
    const { por } = L;
    const { x: px, y: py, light } = po;
    const look = legendLook('cosmiccrouton');
    this.sc.tweens.add({ targets: por, scale: 1.6, alpha: 0.95, duration: 220, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: por, angle: -400, duration: 700 });
    this.sc.tweens.add({ targets: por, scale: 0, alpha: 0, delay: 420, duration: 220, ease: 'Back.In', onComplete: () => por.destroy() });
    a.sfx('sfx_smack_cosmic_heavy', { volume: 0.8 });
    a.shake(light ? 90 : 150, light ? 0.003 : 0.005);
    a.fx.ring(px, py, 0x7df9ff, 2.2, 0.9);
    a.fx.ring(px, py, look.col2, 1.6, 0.9);
    for (let i = 0; i < (light ? 4 : 8); i++) this.streak(px, py, 160 + crand() * 220, 280 + crand() * 160, crand() * 120);
  }

  blastFlash(po: Portal): void {
    footPic(po.f).flash(0xbff6ff, 120);
  }

  blastHit(po: Portal): void {
    this.a.quip(po.x, po.y - 220, 'COSMIC CROUTON! ×10', legendLook('cosmiccrouton').css, 44);
  }

  /** A star streaking in towards (x, y) from `r` px out over `ms`. */
  private streak(x: number, y: number, r: number, ms: number, delay = 0): void {
    const ang = crand() * Math.PI * 2;
    const sx = x + Math.cos(ang) * r;
    const sy = y + Math.sin(ang) * r * 0.75;
    const s = this.img(sx, sy, 'pk_starstreak').setBlendMode(Phaser.BlendModes.ADD).setRotation(Math.atan2(y - sy, x - sx)).setScale(0.6 + crand() * 0.6, 0.8).setAlpha(0);
    this.sc.tweens.add({ targets: s, x, y, alpha: { from: 0.95, to: 0.2 }, scaleX: 0.2, delay, duration: ms, ease: 'Quad.In', onComplete: () => s.destroy() });
  }

  /** A defeated foot drawn into a point: stretched towards it, spinning and shrinking to nothing (its death tween
   *  replaced: it's destroyed at the end). */
  private suckIn(fs: FootState, x: number, y: number, ms: number, turns: number): void {
    const f = footPic(fs);
    const root = f.root;
    if (!root.active) return;
    this.sc.tweens.killTweensOf(root);
    f.setBodyScale(0.75, 1.35);
    const s0 = root.scaleX;
    const x0 = root.x;
    const y0 = root.y;
    // (its middle goes to the point: the root is its sole, the middle above it by 0.45 of its height)
    const mid = f.meta.footHeight * f.scale * 0.45;
    const r0 = root.rotation;
    clockOf(this.sc).tween({
      from: 0,
      to: 1,
      duration: ms,
      ease: 'Quad.In',
      onUpdate: (tw) => {
        if (!root.active) return;
        const u = tw.getValue() ?? 0;
        const k = 1 - u * 0.95;
        root.setScale(s0 * k);
        root.setPosition(x0 + (x - x0) * u, y0 + (y + mid * k - y0) * u);
        root.setRotation(r0 + u * u * turns * Math.PI);
        root.setAlpha(1 - u * u * 0.6);
      },
      onComplete: () => f.destroy(),
    });
  }

  // ════════════════════════════ Roar Roast ════════════════════════════

  roarBreath(src: PizzaState, light: boolean): void {
    const fx = src.x;
    const fy = src.surfaceY - src.radius * 0.35;
    // the breath in: embers drawn in to the pie from round it
    this.a.sfx('sfx_surtr_ignite', { volume: 0.5 });
    for (let i = 0; i < (light ? 5 : 10); i++) {
      const ang = -Math.PI * (0.1 + crand() * 0.8);
      const d = 180 + crand() * 160;
      const e = this.img(fx + Math.cos(ang) * d, fy + Math.sin(ang) * d * 0.7, 'pza_ember').setBlendMode(Phaser.BlendModes.ADD).setScale(1.2 + crand()).setAlpha(0.9);
      this.sc.tweens.add({ targets: e, x: fx, y: fy, scale: 0.4, alpha: 0.2, duration: 320, ease: 'Quad.In', onComplete: () => e.destroy() });
    }
  }

  roarBurst(src: PizzaState, light: boolean): void {
    const a = this.a;
    const look = legendLook('roarroast');
    // THE ROAR: the hearth's flame bursts up behind the pie, flickering, and dies back
    a.sfx('sfx_legendroar', { volume: light ? 0.6 : 0.8 });
    a.sfx('sfx_fire', { volume: 0.5 });
    a.shake(light ? 140 : 260, light ? 0.004 : 0.008);
    a.quip(src.x, src.surfaceY - 470, 'ROAR!', look.css, light ? 56 : 70);
    const k = Phaser.Math.Clamp(src.radius / 190, 0.6, 1.1);
    const flame = this.img(src.x, src.surfaceY - src.radius * 0.3, 'pk_hearthflame0', 'back').setOrigin(0.5, 1).setScale(k * 1.2, 0).setAlpha(0.95);
    const fglow = this.img(src.x, src.surfaceY - src.radius * 0.6, 'glow', 'back').setTint(0xff7a2a).setBlendMode(Phaser.BlendModes.ADD).setScale(2.4, 2).setAlpha(0);
    this.sc.tweens.add({ targets: flame, scaleY: k * 1.15, duration: 180, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: fglow, alpha: 0.7, duration: 160 });
    let fr = 0;
    const flick = this.sc.time.addEvent({ delay: 70, repeat: 10, callback: () => flame.active && flame.setTexture(`pk_hearthflame${(fr = (fr + 1) % 3)}`) });
    this.sc.tweens.add({ targets: flame, scaleY: 0, alpha: 0, delay: 640, duration: 260, ease: 'Quad.In', onComplete: () => { flick.remove(); flame.destroy(); } });
    this.sc.tweens.add({ targets: fglow, alpha: 0, delay: 600, duration: 300, onComplete: () => fglow.destroy() });
    // the blast of heat rolling across the table, and its ripple through the air
    for (let i = 0; i < 2; i++) this.sc.time.delayedCall(i * 120, () => a.fx.ring(src.x, src.surfaceY - 20, i ? 0xffd27a : 0xff7a2a, 5 + i * 1.5, 0.3));
    const lens = lensOn(this.sc);
    if (lens) {
      this.wave = { lens, t: 0, x: src.x, y: src.surfaceY - 80 };
      lens.wx = src.x;
      lens.wy = src.surfaceY - 80;
    }
  }

  firedUp(any: boolean, _light: boolean): void {
    const a = this.a;
    this.sc.time.delayedCall(420, () => {
      if (any) a.quip(W / 2, 250, 'FIRED UP! +30% DAMAGE', legendLook('roarroast').css, 40);
      a.sfx('sfx_hero_firedup', { volume: 0.45, throttle: 400 });
    });
  }

  reeled(f: FootState, light: boolean): void {
    const a = this.a;
    a.fx.ring(f.cx, f.cy + 40, 0xff8a2a, 1.2, 0.5);
    for (let i = 0; i < (light ? 1 : 2); i++) a.fx.burn(f.cx + (crand() - 0.5) * 50, f.cy + 30);
    a.fx.puff(f.cx, f.cy + 40, light ? 2 : 4);
  }

  reelFlash(f: FootState): void {
    footPic(f).flash(0xffb070, 110);
  }

  ripple(dt: number): void {
    const w = this.wave;
    if (!w) return;
    w.t += dt;
    const u = w.t / 0.8;
    const lens = w.lens;
    if (u >= 1) {
      lens.waveAmp = 0;
      lensIdle(this.sc, lens);
      this.wave = null;
      return;
    }
    lens.wx = w.x;
    lens.wy = w.y;
    lens.wave = 60 + u * 1500;
    lens.waveW = 90;
    lens.waveAmp = (this.bossFight() ? 9 : 16) * (1 - u);
  }

  // ════════════════════════════ Black Olive Hole ════════════════════════════

  holeUp(h: Hole): void {
    const a = this.a;
    const { src, x, y, light } = h;
    const look = legendLook('blackolivehole');
    a.sfx('sfx_cosmiccroc_blackhole', { volume: light ? 0.6 : 0.85 });
    a.quip(src.x, y - 230, 'BLACK OLIVE HOLE!', look.css, light ? 40 : 48);
    const olive = this.img(src.x, src.surfaceY - 20, 'pk_bigolive').setScale(0.4).setAlpha(0);
    this.sc.tweens.add({ targets: olive, alpha: 1, duration: 120 });
    const glow = this.img(x, y, 'glow', true).setTint(look.col).setBlendMode(Phaser.BlendModes.ADD).setScale(0).setAlpha(0.5);
    const ring = this.sc.add.image(0, 0, 'pk_disc').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.55);
    const disc = this.sc.add.image(0, 0, 'pk_disc').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.95);
    const ringBox = this.sc.add.container(x, y, [ring]).setScale(0);
    const discBox = this.sc.add.container(x, y, [disc]).setScale(0);
    a.fxLayer.addAt(ringBox, 0);
    a.fxLayer.addAt(discBox, 1);
    const horizon = this.img(x, y, 'pk_horizon', true).setScale(0);
    this.holes.set(h, { olive, horizon, disc, ring, discBox, ringBox, glow, lens: null, starT: 0, trail: new Map() });
  }

  holeRise(h: Hole, u: number): void {
    const L = this.holes.get(h);
    if (!L) return;
    const sy = h.src.surfaceY - 20;
    L.olive.setPosition(h.src.x + (h.x - h.src.x) * u, sy + (h.y - sy) * u).setScale(0.4 + u * 0.5).setRotation(u * 4);
  }

  holeOpening(h: Hole): void {
    this.holes.get(h)?.olive.destroy();
  }

  caught(h: Hole, c: Caught): void {
    this.holes.get(h)?.trail.set(c, crand() * 0.1);
  }

  holeOpened(h: Hole): void {
    const a = this.a;
    const light = h.light;
    a.sfx('sfx_soleunbound_hole', { volume: light ? 0.4 : 0.6 });
    a.shake(light ? 160 : 320, light ? 0.003 : 0.006);
    a.fx.ring(h.x, h.y, 0xffe0b0, 2.4, 0.9);
    const L = this.holes.get(h);
    if (L) L.lens = lensOn(this.sc);
  }

  holeStep(h: Hole, t: number, on: number, dt: number): void {
    const L = this.holes.get(h);
    if (!L) return;
    const light = h.light;
    const s = 1 - 0.25 * Number(light);
    // the horizon, the disc spinning round it (tilted), and its far side bent up round the hole (the lensed ring)
    const wob = 1 + 0.03 * Math.sin(t * 13);
    L.horizon.setScale(1.05 * on * s * wob);
    L.discBox.setScale(0.78 * on * s, 0.22 * on * s);
    L.disc.setRotation(-t * 2.2);
    L.ringBox.setScale(0.42 * on * s, 0.46 * on * s);
    L.ring.setRotation(t * 1.5).setAlpha(0.5 * on);
    L.glow.setScale(3.4 * on * s).setAlpha(0.4 * on);
    if (L.lens) {
      L.lens.cx = h.x;
      L.lens.cy = h.y;
      L.lens.hole = 52 * s;
      L.lens.radius = 250 * s;
      L.lens.strength = on * (light ? 0.6 : 1);
    }
    // stars streaking in
    L.starT += dt * (light ? 7 : 16) * on;
    while (L.starT >= 1) {
      L.starT -= 1;
      this.streak(h.x, h.y, 260 + crand() * 380, 340 + crand() * 240);
    }
  }

  pulled(h: Hole, c: Caught, e: number, dt: number): void {
    const f = footPic(c.f);
    const k = c.k;
    // leaning into it and stretched towards it (more the closer it's drawn)
    const dir = Math.sign(h.x - f.x) || 0;
    f.leanFx = dir * 0.4 * k * e;
    f.setBodyScale(1 - 0.12 * k * e, 1 + 0.22 * k * e);
    // streaks of its light pulled off it towards the hole
    const L = this.holes.get(h);
    if (!L) return;
    const tt = (L.trail.get(c) ?? 0) - dt;
    L.trail.set(c, tt);
    if (tt <= 0 && k > 0.3) {
      L.trail.set(c, h.light ? 0.16 : 0.08);
      const st = this.img(f.cx, f.cy, 'pk_starstreak').setBlendMode(Phaser.BlendModes.ADD).setTint(c.own ? 0xffc890 : 0xb8a8ff).setRotation(Math.atan2(h.y - f.cy, h.x - f.cx)).setScale(1.2 * k, 1.4).setAlpha(0.8);
      this.sc.tweens.add({ targets: st, x: f.cx + (h.x - f.cx) * 0.5, y: f.cy + (h.y - f.cy) * 0.5, alpha: 0, scaleX: 0.3, duration: 260, ease: 'Quad.In', onComplete: () => st.destroy() });
    }
  }

  letGo(c: Caught): void {
    const f = footPic(c.f);
    f.leanFx = 0;
    f.setBodyScale(1, 1);
  }

  swallowing(c: Caught): void {
    footPic(c.f).leanFx = 0;
  }

  swallowed(h: Hole, c: Caught): void {
    const a = this.a;
    a.sfx('sfx_ufotoe_abduct', { volume: 0.6, rate: 0.8, throttle: 120 });
    a.fx.ring(h.x, h.y, 0xffc890, 1.4, 0.9);
    this.suckIn(c.f, h.x, h.y, 380, 3);
    if (this.every('swallow', 0.5)) a.quip(h.x + (h.x > W / 2 ? -360 : 360), h.y - 40, 'SWALLOWED WHOLE!', '#ffe2c0', 36);
  }

  holeClose(h: Hole, quiet: boolean): void {
    const a = this.a;
    const L = this.holes.get(h);
    this.holes.delete(h);
    if (!L) return;
    const light = h.light;
    if (!h.opened) {
      L.olive.destroy();
    } else if (!quiet) {
      a.sfx('sfx_cosmiccroc_holeclose', { volume: light ? 0.6 : 0.85 });
      a.shake(light ? 120 : 220, light ? 0.004 : 0.007);
      a.fx.ring(h.x, h.y, 0xffe0b0, 3, 0.9);
      a.fx.ring(h.x, h.y, legendLook('blackolivehole').col2, 4.2, 0.6);
      a.fx.glint(h.x, h.y, light ? 4 : 10);
    }
    for (const o of [L.horizon, L.discBox, L.ringBox, L.glow]) {
      if (!o.active) continue;
      if (quiet) o.destroy();
      else this.sc.tweens.add({ targets: o, scale: 0, alpha: 0, duration: 200, ease: 'Back.In', onComplete: () => o.destroy() });
    }
    if (L.lens) {
      L.lens.strength = 0;
      lensIdle(this.sc, L.lens);
    }
  }

  flung(_h: Hole, c: Caught): void {
    const f = c.f;
    this.a.fx.ring(f.cx, f.cy + 40, 0xffc890, 1.1 * c.k + 0.4, 0.5);
  }

  flungQuip(h: Hole): void {
    this.a.quip(h.x, h.y - 160, 'FLUNG OUT! ×5', legendLook('blackolivehole').css, 40);
  }

  clear(h: Hole | null): void {
    const L = h && this.holes.get(h);
    if (h && L) {
      L.discBox.destroy();
      L.ringBox.destroy();
      for (const c of h.caught) {
        if (c.f.alive && !c.boss) this.letGo(c);
      }
    }
    this.holes.clear();
    this.portals.clear();
    this.wave = null;
    lensOff(this.sc);
  }
}
