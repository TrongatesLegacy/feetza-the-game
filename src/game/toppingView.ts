// The topping kit's looks and sounds: the choreography of the rules in src/core/toppingKit.ts. It draws what the rules tell it (the Pizza Drone, laces, cheese strings, dip pots, crumbs, the pizza stone,
// Sixth Sense glows, the fireballs in flight, Sprouting Slice's sprouts) and decides nothing; cosmetic randomness is crand().

import Phaser from 'phaser';
import { aliasTweens } from '../core/clock';
import type { FootState } from '../core/foot';
import type { PizzaState } from '../core/pizza';
import { PIZZA_R, TILT } from '../core/pizzaShape';
import type { Dip, Flier, Tie, ToppingLook } from '../core/toppingKit';
import { Shape } from '../data/pizzaNames';
import { audio } from '../systems/audio';
import { crand } from '../systems/cosmeticRandom';
import type { Fx } from './Fx';
import { footPic, pizzaPic } from './view/pictures';

/** What the view draws with. */
export interface ToppingStage {
  sc: Phaser.Scene;
  fx: Fx;
  fxLayer: Phaser.GameObjects.Container;
  underLayer: Phaser.GameObjects.Container;
  /** The game clock's time, in seconds (the laces' sway, the glows' pulse). */
  now(): number;
  /** A kit Legendary's moment (src/game/legendMoments.ts). */
  legend(id: string): void;
}

const INK = 0x2a1810;
/** The Pizza Drone's size on screen. */
const D_SCALE = 0.64;
const ADD = Phaser.BlendModes.ADD;
const backOut = (t: number) => Phaser.Math.Easing.Back.Out(Phaser.Math.Clamp(t, 0, 1));
const clamp01 = (t: number) => Phaser.Math.Clamp(t, 0, 1);
/** The slice texture's tip, in px (src/art/pizzaArt.ts drawSliceSprite: slice 0 of 8 of a round pie, cropped 4 px left
 *  of the pie's middle and PIZZA_R + 6 below its top; its axis 22.5° right of straight up), and the turn that stands
 *  it crust up, point down in the soil, the way a slice sits in the top of the pie. */
const SLICE_TIP = { x: 4, y: PIZZA_R + 6 };
const SLICE_UP = -22.5;
/** The soil mound's size against the seedling's. */
const SOIL = 0.82;
/** The seed's landing sound: the Cheetoe's leaf rustle, a boss move sound (loaded only ahead of her fight), so the view
 *  loads it itself. */
const SPROUT_RUSTLE = 'sfx_cheetoe_rustle';

/** Sprouting Slice's sprout: where on the pizza it grows, its size, its parts, and the beats it has had. */
interface Sprout {
  p: PizzaState;
  x: number;
  y: number;
  k: number;
  seed: Phaser.GameObjects.Image;
  soil: Phaser.GameObjects.Image;
  stem: Phaser.GameObjects.Image;
  leaves: [Phaser.GameObjects.Image, Phaser.GameObjects.Image];
  /** The slice, stood crust up in a holder that stretches and squashes it straight up and down from its point (a
   *  square's or a calzone's bottom edge). */
  slice: Phaser.GameObjects.Container | null;
  landed: boolean;
}

export class ToppingView implements ToppingLook {
  private h: ToppingStage;
  private g: Phaser.GameObjects.Graphics;
  private drone: Phaser.GameObjects.Image | null = null;
  private rotor: Phaser.GameObjects.Image | null = null;
  private dronePos = { x: 0, y: 0 };
  private glows = new Map<FootState, Phaser.GameObjects.Image>();
  private stone: Phaser.GameObjects.Image | null = null;
  private fliers = new Map<Flier, Phaser.GameObjects.Image>();
  private sprouts = new Map<Flier, Sprout>();
  private pots = new Map<Dip, { pot: Phaser.GameObjects.Image; wob: Phaser.Tweens.Tween }>();

  constructor(stage: ToppingStage) {
    this.h = stage;
    this.g = stage.sc.add.graphics();
    stage.fxLayer.add(this.g);
    void audio.ensure(stage.sc, SPROUT_RUSTLE);
  }

  // ——— waves ———

  legend(id: string): void {
    this.h.legend(id);
  }

  hide(): void {
    this.g.clear();
    this.clearGlows();
    this.drone?.setVisible(false);
    this.rotor?.setVisible(false);
  }

  delivered(): void {
    this.h.fx.quip(960, 300, 'DELIVERY RUSH!', '#ffd23f', 50, 0);
  }

  interest(n: number): void {
    this.h.fx.quip(960, 250, `+${n} INTEREST`, '#ffd23f', 40, 0);
  }

  secondLook(): void {
    this.h.fx.quip(960, 260, 'SECOND LOOK: IT’LL BE BACK', '#c9f0ff', 36, 0);
  }

  // ——— smacks ———

  napkinNinja(x: number, y: number): void {
    this.h.fx.quip(x, y - 60, 'NAPKIN!', '#fff4e0', 30);
  }

  doubleCheese(p: PizzaState): void {
    this.h.fx.quip(p.x, p.surfaceY - 160, 'DOUBLE CHEESE!', '#ffd23f', 38);
  }

  laceHit(f: FootState): void {
    footPic(f).flash(0xfff4e0, 70);
  }

  label(f: FootState, label: string): void {
    this.h.fx.quip(f.x + 40, f.cy - 120, label, '#ffe0a0', 28);
  }

  shinyCrusts(f: FootState, pay: number): void {
    this.h.fx.quip(f.x, f.cy - 210, `+${pay} GOLDEN CRUSTS`, '#ffd23f', 40);
  }

  partyPopper(): void {
    for (let i = 0; i < 7; i++) this.h.fx.party(200 + i * 253, 160 + crand() * 120, 26);
    audio.sfx('sfx_pop');
    audio.sfx('sfx_combo', { rate: 1.3 });
    this.h.fx.quip(960, 470, 'PARTY POPPER!', '#ff7ad9', 60, -3);
  }

  spin(x: number, y: number): void {
    this.h.fx.ring(x, y, 0xf6e6c4, 1.1, 1);
    this.h.fx.quip(x, y - 80, 'SPIN!', '#f6e6c4', 28);
    audio.sfx('sfx_whoosh', { volume: 0.4, rate: 1.5, throttle: 120 });
  }

  // ——— Pizza Drone ———

  droneOff(): void {
    if (this.drone) {
      this.drone.destroy();
      this.rotor?.destroy();
      this.drone = this.rotor = null;
    }
  }

  droneStep(p: { x: number; y: number }, on: boolean, real: number): void {
    if (!this.drone) {
      this.dronePos = { x: p.x - 120, y: p.y - 110 };
      this.drone = this.h.sc.add.image(this.dronePos.x, this.dronePos.y, 'tp_drone').setScale(D_SCALE);
      this.rotor = this.h.sc.add.image(this.dronePos.x, this.dronePos.y, 'tp_rotor').setScale(D_SCALE).setAlpha(0.85);
      this.h.fxLayer.add([this.drone, this.rotor]);
    }
    this.drone.setVisible(on);
    this.rotor!.setVisible(on);
    if (!on) return;
    // it trails the peel up and to the left, bobbing, and leans into its flight
    const t = this.h.now();
    // beside the peel's head, kept on screen (the peel often works near the top)
    const tx = Phaser.Math.Clamp(p.x - 130, 70, 1850);
    const ty = Phaser.Math.Clamp(p.y - 70, 90, 900) + Math.sin(t * 3.1) * 10;
    const vx = (tx - this.dronePos.x) * Math.min(1, real * 4);
    this.dronePos.x += vx;
    this.dronePos.y += (ty - this.dronePos.y) * Math.min(1, real * 4);
    this.drone.setPosition(this.dronePos.x, this.dronePos.y).setRotation(Phaser.Math.Clamp(vx * 0.02, -0.35, 0.35));
    // the rotor blur flickers like it's spinning
    this.rotor!.setPosition(this.dronePos.x, this.dronePos.y - 75 * D_SCALE).setScale(D_SCALE * (0.7 + 0.3 * Math.abs(Math.sin(t * 40))), D_SCALE).setRotation(this.drone.rotation);
  }

  droneZap(f: FootState): void {
    this.h.fx.lightning(this.dronePos.x, this.dronePos.y + 45, f.cx, f.cy);
    this.h.fx.glint(this.dronePos.x, this.dronePos.y + 45, 3);
    audio.sfx('sfx_zap', { volume: 0.55, rate: 1.4, throttle: 80 });
  }

  droneKick(): void {
    if (this.drone) this.h.sc.tweens.add({ targets: this.drone, scale: { from: D_SCALE * 1.15, to: D_SCALE }, duration: 180, ease: 'Back.Out' });
  }

  // ——— drawn bits ———

  draw(laces: readonly Tie[], webs: readonly Tie[]): void {
    const g = this.g;
    g.clear();
    // shoelaces: a white lace with red tips, sagging between two feet, a bow in the middle
    for (const l of laces) {
      const a = Math.min(1, l.t * 2);
      const mx = (l.a.cx + l.b.cx) / 2;
      const my = (l.a.cy + l.b.cy) / 2 + 60 + Math.sin(this.h.now() * 5) * 6;
      const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(l.a.cx, l.a.cy + 30), new Phaser.Math.Vector2(mx, my), new Phaser.Math.Vector2(l.b.cx, l.b.cy + 30));
      for (const [w, c] of [[26, INK], [15, 0xfff4e0]] as const) {
        g.lineStyle(w, c, a);
        curve.draw(g, 24);
      }
      // red aglets where the lace meets each foot
      for (const e of [l.a, l.b]) {
        g.fillStyle(INK, a).fillCircle(e.cx, e.cy + 30, 11);
        g.fillStyle(0xe5402a, a).fillCircle(e.cx, e.cy + 30, 7);
      }
      const mid = curve.getPoint(0.5);
      for (const s of [-1, 1]) {
        g.fillStyle(INK, a).fillEllipse(mid.x + s * 20, mid.y, 40, 26);
        g.fillStyle(0xfff4e0, a).fillEllipse(mid.x + s * 20, mid.y, 30, 17);
      }
      g.fillStyle(INK, a).fillCircle(mid.x, mid.y, 10);
      g.fillStyle(0xe5402a, a).fillCircle(mid.x, mid.y, 6);
    }
    // cheese strings: stretchy yellow strands that droop and thin out as they wear off
    for (const w of webs) {
      const a = Math.min(1, w.t * 1.5);
      for (let i = 0; i < 2; i++) {
        const sag = 40 + i * 26 + Math.sin(this.h.now() * 4 + i) * 8;
        const mx = (w.a.cx + w.b.cx) / 2;
        const my = (w.a.cy + w.b.cy) / 2 + sag;
        const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(w.a.cx, w.a.cy + i * 14), new Phaser.Math.Vector2(mx, my), new Phaser.Math.Vector2(w.b.cx, w.b.cy + i * 14));
        const th = 2 + 3 * Math.min(1, w.t / 3);
        for (const [lw, c] of [[th * 2 + 8, 0x8a5a10], [th * 2 + 3, 0xffc93a], [th, 0xfff0a0]] as const) {
          g.lineStyle(lw, c, a);
          curve.draw(g, 20);
        }
      }
    }
  }

  tied(a: FootState, b: FootState): void {
    this.h.fx.quip((a.cx + b.cx) / 2, Math.min(a.cy, b.cy) - 110, 'TIED!', '#fff4e0', 36);
    audio.sfx('sfx_tossrope', { volume: 0.6 });
  }

  web(f: FootState): void {
    audio.sfx('sfx_hitsplat', { volume: 0.5, rate: 1.3, throttle: 120 });
    this.h.fx.quip(f.x, f.cy - 120, 'CHEESY!', '#ffd23f', 30);
  }

  fireball(b: Flier): void {
    const ball = this.h.sc.add.image(b.x, b.y, 'glow').setTint(0xff7a2a).setBlendMode(Phaser.BlendModes.ADD).setScale(b.scale);
    this.h.fxLayer.add(ball);
    this.fliers.set(b, ball);
  }

  fireballAt(b: Flier): void {
    this.fliers.get(b)?.setPosition(b.x, b.y).setScale(b.scale);
  }

  fireballEnd(b: Flier): void {
    this.fliers.get(b)?.destroy();
    this.fliers.delete(b);
  }

  fireballHit(f: FootState): void {
    this.h.fx.explosion(f.cx, f.cy, 130);
    this.h.fx.quip(f.x, f.cy - 140, 'WOOD-FIRED!', '#ff9f1c', 40);
    audio.sfx('sfx_fire', { volume: 0.8 });
  }

  echo(x: number, y: number): void {
    const ghost = this.h.sc.add.image(x, y, 'peel').setOrigin(0.5, 100 / 360).setScale(0.6).setAngle(-62).setAlpha(0.8).setTint(0x9fe8ff);
    this.h.fxLayer.add(ghost);
    this.h.sc.tweens.add({ targets: ghost, angle: -28, alpha: 0, scale: 0.7, duration: 520, ease: 'Quad.Out', onComplete: () => ghost.destroy() });
    this.h.fx.ring(x, y, 0x9fe8ff, 0.9, 1);
  }

  echoHit(x: number, y: number): void {
    this.h.fx.quip(x, y - 70, 'ECHO!', '#9fe8ff', 30);
  }

  bell(x: number, y: number): void {
    const glow = this.h.sc.add.image(x, y, 'glow').setTint(0xffe27a).setBlendMode(Phaser.BlendModes.ADD).setScale(1.6, 1).setAlpha(0);
    this.h.fxLayer.add(glow);
    this.h.sc.tweens.add({ targets: glow, alpha: 0.75, duration: 250, yoyo: true, hold: 500, onComplete: () => glow.destroy() });
    this.h.fx.ring(x, y + 30, 0xffe27a, 1.2, 0.4);
    audio.sfx('sfx_shortorder_bell', { volume: 0.25, rate: 1.4, throttle: 400 });
  }

  sense(f: FootState, soon: boolean): void {
    let gl = this.glows.get(f);
    if (soon) {
      if (!gl) {
        gl = this.h.sc.add.image(f.cx, f.cy, 'glow').setTint(0xff2a2a).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        this.h.fxLayer.add(gl);
        this.glows.set(f, gl);
        this.h.sc.tweens.add({ targets: gl, alpha: 0.95, duration: 120 });
        footPic(f).flash(0xff4040, 160);
      }
      const pulse = 1 + 0.12 * Math.sin(this.h.now() * 18);
      gl.setPosition(f.cx, f.cy).setScale(1.9 * f.scale * pulse, 2.3 * f.scale * pulse);
    } else if (gl) {
      gl.destroy();
      this.glows.delete(f);
    }
  }

  private clearGlows(): void {
    for (const g of this.glows.values()) g.destroy();
    this.glows.clear();
  }

  // ——— the pizza stone ———

  stoneOn(p: PizzaState): void {
    this.stone = this.h.sc.add.image(p.x, p.surfaceY + 10, 'tp_stone').setScale(p.scale * 1.15).setAlpha(0);
    this.h.underLayer.add(this.stone);
    this.h.sc.tweens.add({ targets: this.stone, alpha: 1, duration: 400 });
  }

  stoneBlock(p: PizzaState): void {
    this.h.fx.ring(p.x, p.surfaceY - 20, 0xb07a4a, 2.2, 0.4);
    this.h.fx.quip(p.x, p.surfaceY - 140, 'PIZZA STONE!', '#e0b080', 44);
    audio.sfx('sfx_shield');
    if (this.stone) this.h.sc.tweens.add({ targets: this.stone, scaleY: { from: this.stone.scaleY * 0.8, to: this.stone.scaleY }, duration: 200, ease: 'Back.Out' });
  }

  stoneOff(): void {
    if (this.stone) {
      const s = this.stone;
      this.h.sc.tweens.add({ targets: s, alpha: 0, duration: 300, onComplete: () => s.destroy() });
    }
    this.stone = null;
  }

  // ——— Sprouting Slice (was Spare Napkin) ———
  // On the seed's flight (Action.Fly, 520 ms on the game clock), by how far along it is: the seed drops onto the
  // place the slice was lost (a round pie's; a square pie's or a calzone's middle) and lands in a mound of soil with a
  // puff of crumbs (0 to 0.3); a short shoot comes up and its two seed leaves unfurl (0.3 to 0.7); and the slice grows
  // up out of the soil between them, point down in the mound and crust up, stretching up with a little overshoot (0.55
  // to 1). As it lands the slice is back: it pops, squashes and drops into its place on the pie, the seedling shrinks
  // back into the soil and leaves and crumbs fly.

  sprout(n: Flier, p: PizzaState): void {
    const sc = this.h.sc;
    // the lost slice this heal brings back (the first, or the next for a second sprout already growing on this pie),
    // a little way out from the middle of a round pie
    const growing = [...this.sprouts.values()].filter((o) => o.p === p).length;
    const i = p.alive.map((a, j) => (a ? -1 : j)).filter((j) => j >= 0)[growing] ?? p.alive.indexOf(false);
    const round = p.type.shape !== Shape.Square && p.type.shape !== Shape.Calzone;
    const a = -Math.PI / 2 + ((Math.max(0, i) + 0.5) / Math.max(1, p.alive.length)) * Math.PI * 2;
    const out = round && i >= 0 ? 0.42 : 0;
    const x = p.x + Math.cos(a) * p.radius * out;
    const y = p.surfaceY + Math.sin(a) * p.radius * TILT * out;
    const k = 0.42 * Phaser.Math.Clamp(p.scale / 0.7, 0.75, 1.3);
    const key = `slice_${p.type.id}`;
    const img = (tex: string, ox = 0.5, oy = 0.5) => {
      const o = sc.add.image(x, y, tex).setOrigin(ox, oy).setVisible(false);
      this.h.fxLayer.add(o);
      return o;
    };
    // drawn back to front: the shoot, the slice coming up past it, the seed leaves at its foot, the soil in front
    // (the slice comes up out of it)
    const stem = img('tp_sproutstem', 0.5, 1);
    let slice: Phaser.GameObjects.Container | null = null;
    if (sc.textures.exists(key)) {
      const src = sc.textures.get(key).getSourceImage() as { width: number; height: number };
      const pic = sc.add.image(0, 0, key).setScale((p.scale * 0.85 * 198) / src.height);
      if (round) pic.setOrigin(SLICE_TIP.x / src.width, SLICE_TIP.y / src.height).setAngle(SLICE_UP);
      else pic.setOrigin(0.5, 1);
      slice = sc.add.container(x, y, [pic]).setVisible(false);
      this.h.fxLayer.add(slice);
    }
    const leaf = (flip: boolean) => img('tp_sproutleaf', flip ? 1 - 4 / 66 : 4 / 66, 20 / 36).setFlipX(flip);
    const leaves: [Phaser.GameObjects.Image, Phaser.GameObjects.Image] = [leaf(true), leaf(false)];
    const soil = img('tp_soil', 0.5, 44 / 50);
    const seed = img('tp_seed').setVisible(true).setScale(k * 1.1);
    const s: Sprout = { p, x, y, k, seed, soil, stem, leaves, slice, landed: false };
    this.sprouts.set(n, s);
    this.sproutAt(n);
  }

  sproutAt(n: Flier): void {
    const s = this.sprouts.get(n);
    if (!s) return;
    const { u } = n;
    const { x, y, k } = s;
    // the seed drops, faster as it falls, turning
    const tf = clamp01(u / 0.3);
    s.seed.setPosition(x, y - 6 * k - 190 * (1 - tf * tf)).setAngle(160 * (1 - tf));
    if (u >= 0.3 && !s.landed) this.sproutLands(s);
    if (!s.landed) return;
    // the shoot comes up out of the soil, and its tip leans and settles
    const soilTop = y - 30 * k * SOIL * 2.5;
    const ts = clamp01((u - 0.32) / 0.25);
    const stemH = backOut(ts) * 0.3;
    s.stem.setVisible(ts > 0).setPosition(x, soilTop + 10 * k).setScale(k, k * stemH).setAngle(8 * (1 - ts) * Math.sin(ts * 9));
    // its two seed leaves unfurl from folded together to open, a little past and back
    const tl = clamp01((u - 0.42) / 0.28);
    const open = backOut(tl);
    const top = soilTop + 10 * k - 58 * k * 2.5 * stemH;
    const [L, R] = s.leaves;
    const sway = 4 * Math.sin(u * 22) * (1 - tl);
    L.setVisible(tl > 0).setPosition(x - 2 * k, top).setScale(k * (0.25 + 0.75 * open), k * (0.6 + 0.4 * tl)).setAngle(78 - 62 * open + sway);
    R.setVisible(tl > 0).setPosition(x + 2 * k, top).setScale(k * (0.25 + 0.75 * open), k * (0.6 + 0.4 * tl)).setAngle(-78 + 62 * open + sway);
    // the slice grows up out of the soil from its point, crust up, stretching up past its size and settling
    if (s.slice) {
      const tg = clamp01((u - 0.55) / 0.45);
      const g = backOut(tg);
      const stretch = 1 + 0.18 * Math.sin(Math.PI * tg);
      s.slice
        .setVisible(tg > 0)
        .setPosition(x, soilTop + 14 * k)
        .setScale(g / stretch, g * stretch)
        .setAngle(5 * Math.sin(tg * Math.PI * 3) * (1 - tg));
    }
  }

  /** The seed hits the pie: a mound of soil squashes up out of it and crumbs fly; the leaves start to rustle. */
  private sproutLands(s: Sprout): void {
    s.landed = true;
    s.seed.destroy();
    const { x, y, k } = s;
    s.soil.setVisible(true).setScale(k * SOIL * 1.4, k * SOIL * 0.3);
    this.h.sc.tweens.add({ targets: s.soil, scaleX: k * SOIL, scaleY: k * SOIL, duration: 240, ease: 'Back.Out' });
    this.h.fx.ring(x, y - 6, 0x8a5a34, 0.7 * (k / 0.42), 0.4);
    this.sproutBits(x, y - 10 * k, 'tp_soilbit', 6, k * 1.2, 120);
    audio.sfx(SPROUT_RUSTLE, { volume: 0.55, rate: 1.25, throttle: 120 });
  }

  /** `n` bits of `tex` flung up and out from (x, y), turning, falling back and fading. */
  private sproutBits(x: number, y: number, tex: string, n: number, scale: number, rise: number): void {
    const sc = this.h.sc;
    for (let i = 0; i < n; i++) {
      const b = sc.add.image(x, y, tex).setScale(scale * (0.7 + crand() * 0.5)).setAngle(crand() * 360);
      this.h.fxLayer.add(b);
      const dx = (crand() - 0.5) * 2 * (60 + rise * 0.6);
      const up = rise * (0.6 + crand() * 0.6);
      const ms = 520 + crand() * 220;
      sc.tweens.add({ targets: b, x: x + dx, angle: b.angle + (crand() < 0.5 ? -1 : 1) * (180 + crand() * 240), duration: ms, ease: 'Sine.Out' });
      sc.tweens.add({ targets: b, y: { value: y - up, duration: ms * 0.42, ease: 'Quad.Out', yoyo: true } });
      sc.tweens.add({ targets: b, alpha: 0, delay: ms * 0.6, duration: ms * 0.4, onComplete: () => b.destroy() });
    }
  }

  sproutEnd(n: Flier): void {
    const s = this.sprouts.get(n);
    this.sprouts.delete(n);
    if (!s) return;
    const sc = this.h.sc;
    const { x, y, k } = s;
    if (!s.landed) s.seed.destroy();
    const sl = s.slice;
    if (sl && (s.p.dead || s.p.removed)) {
      // the pie was eaten while it grew: no slice comes back, it wilts away
      sc.tweens.add({ targets: sl, scaleX: 0.6, scaleY: 0, alpha: 0, duration: 260, ease: 'Quad.In', onComplete: () => sl.destroy() });
    } else if (sl) {
      // the slice pops (a squash), then drops flat into its place on the pie
      sl.setVisible(true).setScale(1.22, 0.74).setAngle(0);
      sc.tweens.chain({
        targets: sl,
        tweens: [
          { scaleX: 0.9, scaleY: 1.12, duration: 90, ease: 'Quad.Out' },
          { y, scaleX: 0.5, scaleY: 0.25, alpha: 0, duration: 200, ease: 'Quad.In', onComplete: () => sl.destroy() },
        ],
      });
      const flash = sc.add.image(x, y - 40 * k, 'glow').setTint(0xc8f08a).setBlendMode(ADD).setScale(0.9 * k).setAlpha(0.7);
      this.h.fxLayer.add(flash);
      sc.tweens.add({ targets: flash, scale: 1.8 * k, alpha: 0, duration: 320, ease: 'Quad.Out', onComplete: () => flash.destroy() });
      audio.sfx('sfx_pop', { volume: 0.75, rate: 1.15, throttle: 120 });
    }
    // the seedling shrinks back into the soil, and the soil sinks into the pie
    for (const o of [s.stem, ...s.leaves]) sc.tweens.add({ targets: o, scaleX: 0, scaleY: 0, duration: 220, delay: 60, ease: 'Back.In', onComplete: () => o.destroy() });
    sc.tweens.add({ targets: s.soil, scaleY: 0, scaleX: k * SOIL * 1.3, alpha: 0, duration: 300, delay: 120, ease: 'Quad.In', onComplete: () => s.soil.destroy() });
    this.sproutBits(x, y - 50 * k, 'tp_sproutleaf', 5, k * 0.45, 200);
    this.sproutBits(x, y - 10 * k, 'tp_soilbit', 5, k * 1.1, 140);
  }

  sproutHeal(p: PizzaState): void {
    // the pie takes its slice back with a little bounce (as a stomp's, the other way)
    const root = pizzaPic(p).root;
    if (root?.active) this.h.sc.tweens.add({ targets: root, scaleY: { from: 1.08, to: 1 }, scaleX: { from: 0.95, to: 1 }, duration: 380, ease: 'Elastic.Out' });
    this.h.fx.healBurst(p.x, p.surfaceY);
    this.h.fx.ring(p.x, p.surfaceY - 10, 0x9be06a, 1.6 * Math.max(0.8, p.scale), 0.4);
    this.h.fx.quip(p.x, p.surfaceY - 160, 'SPROUTING SLICE!', '#b8f07a', 36);
  }

  // ——— Garlic Dip ———

  dipDrop(d: Dip): void {
    const { at } = d;
    const pot = this.h.sc.add.image(at.x, at.y, 'tp_dip').setScale(0.5);
    aliasTweens(pot, at);
    this.h.fxLayer.add(pot);
    this.h.sc.tweens.add({ targets: pot, scale: { from: 0.3, to: 0.5 }, duration: 260, ease: 'Back.Out' });
    const wob = this.h.sc.tweens.add({ targets: pot, angle: { from: -6, to: 6 }, duration: 260, yoyo: true, repeat: -1, delay: 600 });
    this.pots.set(d, { pot, wob });
  }

  dipAt(d: Dip): void {
    const pic = this.pots.get(d);
    if (pic?.pot.active) pic.pot.y = d.at.y;
  }

  dipTaken(d: Dip): void {
    const P = this.pots.get(d);
    this.pots.delete(d);
    if (!P) return;
    const { pot, wob } = P;
    wob.stop();
    this.h.fx.party(pot.x, pot.y - 20, 18);
    audio.sfx('sfx_pop', { volume: 0.7 });
    this.h.sc.tweens.add({ targets: pot, y: pot.y - 160, alpha: 0, angle: 160, duration: 420, onComplete: () => pot.destroy() });
  }

  dipGone(d: Dip): void {
    const P = this.pots.get(d);
    this.pots.delete(d);
    if (!P) return;
    const { pot, wob } = P;
    wob.stop();
    this.h.sc.tweens.add({ targets: pot, alpha: 0, duration: 300, onComplete: () => pot.destroy() });
  }

  // ——— Crust Crumbs ———

  crumb(x: number, y: number): void {
    const c = this.h.sc.add.image(x, y, 'tp_crumb').setScale(0.75);
    this.h.fxLayer.add(c);
    this.h.sc.tweens.add({ targets: c, y: y - 150, angle: 200, duration: 700, ease: 'Quad.Out' });
    this.h.sc.tweens.add({ targets: c, alpha: 0, delay: 450, duration: 300, onComplete: () => c.destroy() });
  }

  crumbCount(x: number, y: number, n: number): void {
    if (n === 0) this.h.fx.quip(x, y - 170, 'CRUMBS: +1 GOLDEN CRUST!', '#ffd23f', 40);
    else this.h.fx.quip(x, y - 140, `CRUMB ${n}/10`, '#e8b878', 28);
  }

  destroy(): void {
    this.clearGlows();
    for (const s of this.sprouts.values()) for (const o of [s.seed, s.soil, s.stem, ...s.leaves, s.slice]) o?.destroy();
    this.sprouts.clear();
    this.drone?.destroy();
    this.rotor?.destroy();
    this.drone = this.rotor = null;
    this.g.destroy();
  }
}
