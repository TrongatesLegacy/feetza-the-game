// Act 1's Legendaries' looks and sounds (docs/pizza-plan.md, section 12): the choreography of the rules in
// src/core/legends1.ts, kept in its own view file (docs/core-split-plan.md). It draws what the rules tell it, from their
// plain state objects, and decides nothing: cosmetic randomness is crand(), and the only clock timers here are looks
// that check the state they're drawn from (the oven's steam over each pie it freshened).
//
// - Nonna's Masterpiece: the ladle comes up from beside the pie, winds back and swats the foot off it: a wooden THWACK,
//   ragù and flour flying, the foot knocked away.
// - Silver Service: the Head Waiter's silver tray skims the table from one side to the other, just over the pies, a
//   streak of silver light behind each foot it bats.
// - The First Bake: the oven's mouth glows up behind it, a warm wave rolls out over the table, steam puffs off every
//   pie it freshened; the slice over the top shows as a golden ring and "+1 SLICE OVER!".

import Phaser from 'phaser';
import { W } from '../config';
import { drawFlour, drawLadle, drawOvenMouth, drawRaguFleck, drawSilverTray } from '../art/perkPropsLegend';
import { clockOf } from '../core/clock';
import type { FootState } from '../core/foot';
import type { Legends1Look, Swat, TrayRun } from '../core/legends1';
import type { PizzaState } from '../core/pizza';
import { crand } from '../systems/cosmeticRandom';
import type { Arena } from './arena';
import { legendLook } from './legendary';
import { footPic, pizzaPic } from './view/pictures';

/** Make the moments' textures (once a scene). */
function ensure1(sc: Phaser.Scene): void {
  const tex: [string, () => HTMLCanvasElement][] = [
    ['pk_ladle', drawLadle],
    ['pk_tray', drawSilverTray],
    ['pk_oven', drawOvenMouth],
    ['pk_flour', drawFlour],
    ['pk_ragu', drawRaguFleck],
  ];
  for (const [k, draw] of tex) if (!sc.textures.exists(k)) sc.textures.addCanvas(k, draw());
}

/** The ladle's swing, as the view draws it (worked out as it comes up). */
interface Ladle {
  lad: Phaser.GameObjects.Image;
  dir: number;
  aim: number;
  scale: number;
  py: number;
  tx: number;
  ty: number;
}

export class Legends1View implements Legends1Look {
  private a: Arena;
  private sc: Phaser.Scene;
  private img: (x: number, y: number, key: string, under?: boolean | 'back') => Phaser.GameObjects.Image;
  private every: (key: string, gap: number) => boolean;
  private ladles = new Map<Swat, Ladle>();

  constructor(arena: Arena, img: Legends1View['img'], every: Legends1View['every']) {
    this.a = arena;
    this.sc = arena.sc;
    this.img = img;
    this.every = every;
    ensure1(this.sc);
  }

  // ════════════════════════════ Nonna's Masterpiece ════════════════════════════

  swing(s: Swat): void {
    const a = this.a;
    const { f, p } = s;
    // (from beside the pie on the side the foot came down, outside its plate: the swing never crosses the pie or its face)
    const dir = f.cx >= p.x ? 1 : -1;
    const px = p.x + dir * p.radius * 1.4;
    const py = p.surfaceY + 40;
    const tx = f.cx;
    const ty = Math.min(p.surfaceY - 40, f.cy + 50);
    const aim = Math.atan2(tx - px, -(ty - py));
    const len = Math.hypot(tx - px, ty - py);
    const scale = Phaser.Math.Clamp(len / 360, 0.55, 1.15);
    const lad = this.img(px, py, 'pk_ladle').setOrigin(0.5, 0.97).setScale(scale * 0.6).setRotation(aim + dir * 1.2).setAlpha(0);
    this.ladles.set(s, { lad, dir, aim, scale, py, tx, ty });
    a.sfx('sfx_whoosh', { volume: 0.55, rate: 0.8 });
    // up into view, winding back (anticipation)…
    this.sc.tweens.add({ targets: lad, alpha: 1, scale, rotation: aim + dir * 1.5, duration: 120, ease: 'Quad.Out' });
    // …then the swing
    this.sc.time.delayedCall(130, () => {
      if (!lad.active) return;
      a.sfx('sfx_nonna_spoon', { volume: 0.75, throttle: 200 });
      this.sc.tweens.add({ targets: lad, rotation: aim - dir * 0.08, scaleY: scale * 1.06, duration: 110, ease: 'Cubic.In' });
    });
  }

  thwack(s: Swat): void {
    const a = this.a;
    const L = this.ladles.get(s);
    this.ladles.delete(s);
    if (!L) return;
    const { lad, dir, aim, scale, py, tx, ty } = L;
    const { f, p, src, light } = s;
    // the THWACK: the ladle squashes against the foot, the ragù flies
    a.sfx('sfx_smack_wood_heavy', { volume: 0.85 });
    a.sfx('sfx_smack_sauce_heavy', { volume: 0.45 });
    a.shake(light ? 80 : 150, light ? 0.003 : 0.006);
    if (lad.active) {
      this.sc.tweens.add({ targets: lad, scaleX: scale * 1.12, scaleY: scale * 0.94, duration: 60, yoyo: true });
      // follow-through, then away
      this.sc.tweens.add({ targets: lad, rotation: aim + dir * 0.6, delay: 120, duration: 220, ease: 'Sine.Out' });
      this.sc.tweens.add({ targets: lad, alpha: 0, y: py + 60, delay: 320, duration: 260, ease: 'Quad.In', onComplete: () => lad.destroy() });
    }
    a.fx.impact(tx, ty, true);
    a.fx.ring(tx, ty, 0xffb070, 1.6, 0.5);
    a.fx.ring(p.x, p.surfaceY - 24, 0xffe6c0, 2, 0.4);
    const n = light ? 6 : 11;
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI / 2 + (crand() - 0.5) * 2.4 - dir * 0.4;
      const sp = 160 + crand() * 240;
      const fl = this.img(tx, ty, i % 3 ? 'pk_ragu' : 'pk_flour').setScale(0.5 + crand() * 0.6).setRotation(crand() * 6);
      if (i % 3 === 0) fl.setBlendMode(Phaser.BlendModes.ADD).setScale(1.5 + crand());
      this.sc.tweens.add({ targets: fl, x: tx + Math.cos(ang) * sp, y: ty + Math.sin(ang) * sp * 0.7 + 70, angle: (crand() - 0.5) * 300, alpha: 0, duration: 520 + crand() * 260, ease: 'Quad.Out', onComplete: () => fl.destroy() });
    }
    for (let i = 0; i < (light ? 2 : 4); i++) a.fx.puff(tx + (crand() - 0.5) * 70, ty + 10, 2);
    a.quip(tx, ty - 150, "NONNA'S LADLE! ×5", legendLook('nonnasmasterpiece').css, 44);
    pizzaPic(src).perkFired({ quip: false });
    if (f.alive) footPic(f).flash(0xffe6c0, 90);
  }

  // ════════════════════════════ Silver Service ════════════════════════════

  trayRun(t: TrayRun): void {
    const a = this.a;
    const { src, dir, x0, x1, ms, light } = t;
    for (const p of t.pies) pizzaPic(p).perkFired({ quip: false });
    const table = Math.min(...a.alivePizzas().map((p) => p.surfaceY), src.surfaceY);
    const y = table - 205;
    a.sfx('sfx_headwaiter_traytoss', { volume: 0.7 });
    a.sfx('sfx_headwaiter_service', { volume: 0.55 });
    a.quip(src.x, src.surfaceY - 330, 'SILVER SERVICE!', legendLook('silverservice').css, 48);
    const glow = this.img(x0, y, 'glow', true).setTint(0xdfe8f6).setBlendMode(Phaser.BlendModes.ADD).setScale(2.2, 0.75).setAlpha(0.65);
    const tray = this.img(x0, y, 'pk_tray').setScale(0.9).setRotation(dir * -0.08);
    this.sc.tweens.add({
      targets: [tray, glow],
      x: x1,
      duration: ms,
      ease: 'Sine.InOut',
      onUpdate: (tw) => {
        const u = tw.progress;
        // a little lift and tilt through its run, catching the light
        tray.y = y - Math.sin(u * Math.PI) * 26;
        glow.y = tray.y + 8;
        tray.rotation = dir * (-0.08 + Math.sin(u * Math.PI * 3) * 0.05);
        if (!light && crand() < 0.5) a.fx.propTrail(tray.x - dir * 80, tray.y + (crand() - 0.5) * 30, crand() < 0.5 ? 0xffffff : 0xcfe0f4, 0.5);
      },
      onComplete: () => {
        tray.destroy();
        glow.destroy();
      },
    });
    this.sc.time.delayedCall(ms - 120, () => a.sfx('sfx_headwaiter_trayclang', { volume: 0.4 }));
  }

  batted(f: FootState, light: boolean): void {
    const a = this.a;
    a.sfx('sfx_headwaiter_traybat', { volume: 0.7, throttle: 70 });
    a.fx.ring(f.cx, f.cy + 60, 0xdfe8f6, 1.3, 0.5);
    a.fx.glint(f.cx, f.cy + 40, light ? 2 : 4);
    if (this.every('bat', 0.45)) a.quip(f.x, f.cy - 120, 'BATTED!', '#e8f0fa', 34);
    // a streak of silver light behind it as it flies
    const st = this.img(f.cx, f.cy + 70, 'glow', true).setOrigin(0.5, 0).setTint(0xdfe8f6).setBlendMode(Phaser.BlendModes.ADD).setScale(0.12, 0.6).setAlpha(0.6);
    this.sc.tweens.add({ targets: st, scaleY: 1.7, alpha: 0, duration: 420, ease: 'Quad.Out', onComplete: () => st.destroy() });
  }

  // ════════════════════════════ The First Bake ════════════════════════════

  ovenBreath(src: PizzaState, pies: PizzaState[], light: boolean): void {
    const a = this.a;
    pizzaPic(src).perkFired({ quip: false });
    a.sfx('sfx_legendbake', { volume: 0.75, throttle: 600 });
    const look = legendLook('firstbake');
    // (beside its pie, towards the middle of the table: clear of its freshness bar and its neighbours' faces)
    const oy = src.surfaceY - 40;
    const ox = src.x + (src.x > W / 2 ? -1 : 1) * src.radius * 1.15;
    const oven = this.img(ox, oy + 40, 'pk_oven', true).setOrigin(0.5, 1).setScale(0.35).setAlpha(0);
    this.sc.tweens.add({ targets: oven, y: oy, scale: 0.5, alpha: 0.95, duration: 260, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: oven, alpha: 0, y: oy - 30, delay: 900, duration: 380, onComplete: () => oven.destroy() });
    // the warm wave rolling out along the table
    for (let i = 0; i < 2; i++) this.sc.time.delayedCall(180 + i * 160, () => a.fx.ring(src.x, src.surfaceY - 10, look.col, 3 + i * 1.6, 0.28));
    a.quip(src.x, src.surfaceY - 300, 'THE FIRST BAKE: ALL FRESH!', look.css, 42);
    pies.forEach((p, i) => {
      clockOf(this.sc).after(260 + Math.abs(p.x - src.x) * 0.25 + i * 20, () => {
        if (p.dead) return;
        for (let k = 0; k < (light ? 2 : 4); k++) {
          const s = this.img(p.x + (crand() - 0.5) * p.radius, p.surfaceY - 30, 'p_steam', true).setScale(0.25).setAlpha(0.8);
          this.sc.tweens.add({ targets: s, y: s.y - 120 - crand() * 60, scale: 0.55, alpha: 0, delay: k * 60, duration: 700, ease: 'Quad.Out', onComplete: () => s.destroy() });
        }
        a.fx.glint(p.x, p.surfaceY - p.radius * 0.45 - 24, 2);
        a.fx.ring(p.x, p.surfaceY - 24, look.col2, 1.6, 0.4);
      });
    });
  }

  bakeSlices(pies: PizzaState[], n: number, src: PizzaState): void {
    const a = this.a;
    const look = legendLook('firstbake');
    a.sfx('sfx_legendpuff', { volume: 0.7, throttle: 300 });
    if (!src.dead) pizzaPic(src).perkFired({ quip: false });
    pies.forEach((p, i) => {
      this.sc.time.delayedCall(i * 110, () => {
        if (p.dead) return;
        a.fx.ring(p.x, p.surfaceY - 24, look.col, 2, 0.42);
        a.fx.glint(p.x, p.surfaceY - 40, 3);
        a.quip(p.x, p.surfaceY - 200, `+${n} SLICE${n > 1 ? 'S' : ''} OVER!`, look.css, 32);
      });
    });
  }
}
