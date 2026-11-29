// The topping kit's looks and sounds: the choreography of the rules in src/core/toppingKit.ts (docs/core-split-plan.md,
// stage 4). It draws what the rules tell it (the Pizza Drone, laces, cheese strings, dip pots, crumbs, the pizza stone,
// Sixth Sense glows, the fireballs and napkins in flight) and decides nothing; cosmetic randomness is crand().
//
// One prop's place is still moved here, on Phaser's time: the Garlic Dip pot's fall (its `at`, which the smack reads),
// as it always was (docs/core-split-plan.md, stage 3's left-overs).

import Phaser from 'phaser';
import { TABLE_Y } from '../config';
import { aliasTweens } from '../core/clock';
import type { FootState } from '../core/foot';
import type { PizzaState } from '../core/pizza';
import type { Dip, Flier, Tie, ToppingLook } from '../core/toppingKit';
import { audio } from '../systems/audio';
import { crand } from '../systems/cosmeticRandom';
import type { Fx } from './Fx';
import { footPic } from './view/pictures';

/** What the view draws with. */
export interface ToppingStage {
  sc: Phaser.Scene;
  fx: Fx;
  fxLayer: Phaser.GameObjects.Container;
  underLayer: Phaser.GameObjects.Container;
  /** The game clock's time, in seconds (the laces' sway, the glows' pulse). */
  now(): number;
}

const INK = 0x2a1810;
/** The Pizza Drone's size on screen. */
const D_SCALE = 0.64;

export class ToppingView implements ToppingLook {
  private h: ToppingStage;
  private g: Phaser.GameObjects.Graphics;
  private drone: Phaser.GameObjects.Image | null = null;
  private rotor: Phaser.GameObjects.Image | null = null;
  private dronePos = { x: 0, y: 0 };
  private glows = new Map<FootState, Phaser.GameObjects.Image>();
  private stone: Phaser.GameObjects.Image | null = null;
  private fliers = new Map<Flier, Phaser.GameObjects.Image>();
  private pots = new Map<Dip, { pot: Phaser.GameObjects.Image; wob: Phaser.Tweens.Tween }>();

  constructor(stage: ToppingStage) {
    this.h = stage;
    this.g = stage.sc.add.graphics();
    stage.fxLayer.add(this.g);
  }

  // ——— waves ———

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

  // ——— Spare Napkin ———

  napkin(n: Flier): void {
    const img = this.h.sc.add.image(n.x, n.y, 't_napkin').setScale(n.scale).setAngle(n.angle);
    this.h.fxLayer.add(img);
    this.fliers.set(n, img);
  }

  napkinAt(n: Flier): void {
    this.fliers.get(n)?.setPosition(n.x, n.y).setAngle(n.angle);
  }

  napkinEnd(n: Flier): void {
    const img = this.fliers.get(n);
    this.fliers.delete(n);
    if (img) this.h.sc.tweens.add({ targets: img, alpha: 0, scale: 0.4, duration: 260, onComplete: () => img.destroy() });
  }

  napkinHeal(p: PizzaState): void {
    this.h.fx.quip(p.x, p.surfaceY - 160, 'SPARE NAPKIN!', '#fff4e0', 36);
  }

  // ——— Garlic Dip ———

  dipDrop(d: Dip): void {
    const { at } = d;
    const pot = this.h.sc.add.image(at.x, at.y, 'tp_dip').setScale(0.5);
    aliasTweens(pot, at);
    this.h.fxLayer.add(pot);
    const floor = TABLE_Y - 70;
    // (it lands on Phaser's time still, as it always has: core-split-plan.md, stage 3's left-overs)
    this.h.sc.tweens.add({ targets: at, y: floor, duration: 520, ease: 'Bounce.Out', onUpdate: () => (pot.y = at.y) });
    this.h.sc.tweens.add({ targets: pot, scale: { from: 0.3, to: 0.5 }, duration: 260, ease: 'Back.Out' });
    const wob = this.h.sc.tweens.add({ targets: pot, angle: { from: -6, to: 6 }, duration: 260, yoyo: true, repeat: -1, delay: 600 });
    this.pots.set(d, { pot, wob });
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
    this.drone?.destroy();
    this.rotor?.destroy();
    this.drone = this.rotor = null;
    this.g.destroy();
  }
}
