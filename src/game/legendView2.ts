// Act 2's Legendaries' looks and sounds (docs/pizza-plan.md, section 13): the choreography of the rules in
// src/core/legends2.ts, kept in its own view file (docs/core-split-plan.md). It draws what the rules tell it, from their
// plain state objects, and decides nothing; cosmetic randomness is crand().
//
// - Big Top Pie: King Honk's cannon rolls up beside its pie, swings round to aim, squashes and fires a spinning cream
//   pie in a short arc at the foot: SPLAT, cream everywhere, then "HA!"s over the laughing feet.
// - Sandcastle Citadel: its walls go up in a ring of sand round each keep; a stomp on it bursts a wall up out of the sand
//   behind the pie, the foot slams into it, sand flies and a pennant is torn off the keep.
// - Tidal Tiki: the tide rolls across the back of the table from the Tiki's side, rearing up as it crosses, spray off
//   its foot; every foot it washes up splashes, every pie it passes gets foam and "+1 SLICE".
//
// One look carries a hit: the cannon pie's flight (its Phaser tween) calls the rules' `land` as it ends (the debt in
// src/core/legends2.ts's header).

import Phaser from 'phaser';
import { W } from '../config';
import { drawCannonBarrel, drawCannonCart, drawCannonPie, drawCitadelWall, drawConfetti, drawFoam, drawPennant, drawSandGrain, drawTideWave } from '../art/perkPropsLegend2';
import { TILT } from '../art/pizzaArt';
import type { FootState } from '../core/foot';
import type { Cannon, CitadelWall, Legends2Look, Tide } from '../core/legends2';
import type { PizzaState } from '../core/pizza';
import type { PizzaPerk } from '../data/pizzaNames';
import { crand } from '../systems/cosmeticRandom';
import type { Arena } from './arena';
import { legendLook } from './legendary';
import { footPic, pizzaPic } from './view/pictures';

/** Make the moments' textures (once a scene). */
function ensure2(sc: Phaser.Scene): void {
  const tex: [string, () => HTMLCanvasElement][] = [
    ['pk_cannoncart', drawCannonCart],
    ['pk_cannonbarrel', drawCannonBarrel],
    ['pk_cannonpie', drawCannonPie],
    ['pk_confetti', drawConfetti],
    ['pk_citadelwall', drawCitadelWall],
    ['pk_pennant', drawPennant],
    ['pk_tide', drawTideWave],
    ['pk_foam', drawFoam],
    ['pk_sand', drawSandGrain],
  ];
  for (const [k, draw] of tex) if (!sc.textures.exists(k)) sc.textures.addCanvas(k, draw());
}

/** The cannon as drawn: its cart and barrel, where it stands and which way it faces; where its pie landed. */
interface CannonLook {
  cart: Phaser.GameObjects.Image;
  barrel: Phaser.GameObjects.Image;
  dir: number;
  cx: number;
  cy: number;
  k: number;
  px: number;
  py: number;
}

export class Legends2View implements Legends2Look {
  private a: Arena;
  private sc: Phaser.Scene;
  private img: (x: number, y: number, key: string, under?: boolean | 'back') => Phaser.GameObjects.Image;
  private cannons = new Map<Cannon, CannonLook>();
  /** The "HA!"s shown over the laughing feet so far (the laugh is told foot by foot, at once). */
  private shown = 0;

  constructor(arena: Arena, img: Legends2View['img']) {
    this.a = arena;
    this.sc = arena.sc;
    this.img = img;
    ensure2(this.sc);
  }

  // ════════════════════════════ Big Top Pie ════════════════════════════

  cannonUp(c: Cannon): void {
    const a = this.a;
    const { src, target } = c;
    const look = legendLook('bigtoppie');
    for (const p of c.pies) pizzaPic(p).perkFired({ quip: false });
    // the cannon rolls up beside its pie, on the side towards the target, clear of its plate
    const dir = target.cx >= src.x ? 1 : -1;
    const cx = Phaser.Math.Clamp(src.x + dir * src.radius * 1.25, 80, W - 80);
    const cy = src.surfaceY - 24;
    const k = 0.62;
    const cart = this.img(cx, cy + 40, 'pk_cannoncart').setOrigin(0.5, 0.42).setScale(k * 0.6).setAlpha(0).setFlipX(dir < 0);
    const barrel = this.img(cx, cy + 40, 'pk_cannonbarrel').setOrigin(0.16, 0.5).setScale(k * 0.6).setAlpha(0).setFlipY(dir < 0);
    barrel.setRotation(dir > 0 ? -0.2 : -Math.PI + 0.2);
    this.cannons.set(c, { cart, barrel, dir, cx, cy, k, px: 0, py: 0 });
    a.sfx('sfx_clownking_honkwind', { volume: 0.6 });
    a.quip(src.x, src.surfaceY - 320, 'BIG TOP!', look.css, 50);
    this.sc.tweens.add({ targets: [cart, barrel], y: cy, alpha: 1, scale: k, duration: 260, ease: 'Back.Out' });
  }

  cannonAim(c: Cannon): void {
    const L = this.cannons.get(c);
    if (!L || !L.barrel.active) return;
    const { cart, barrel, dir, cx, cy, k } = L;
    const target = c.target;
    // (aim: from the trunnion at the target, kept above the horizon)
    const ang = Math.atan2(target.cy - cy, target.cx - cx);
    const aim = dir > 0 ? Phaser.Math.Clamp(ang, -1.1, -0.3) : Phaser.Math.Clamp(ang, -Math.PI + 0.3, -Math.PI + 1.1);
    this.sc.tweens.add({ targets: barrel, rotation: aim, duration: 220, ease: 'Sine.InOut' });
    this.sc.tweens.add({ targets: [cart, barrel], scaleY: k * 0.9, scaleX: k * 1.06, duration: 200, ease: 'Quad.In' });
  }

  cannonFire(c: Cannon, land: () => void): void {
    const a = this.a;
    const L = this.cannons.get(c);
    if (!L) return;
    const { cart, barrel, dir, cx, cy, k } = L;
    const { target, light } = c;
    const ang = barrel.rotation;
    const len = 300 * 0.84 * k;
    const mx = cx + Math.cos(ang) * len;
    const my = cy + Math.sin(ang) * len;
    a.sfx('sfx_hitboom', { volume: light ? 0.5 : 0.7 });
    a.sfx('sfx_clownking_honk', { volume: 0.5 });
    a.shake(light ? 90 : 160, light ? 0.003 : 0.006);
    // the recoil: the barrel kicks back and stretches, then settles
    this.sc.tweens.add({ targets: [cart, barrel], scaleX: k * 0.92, scaleY: k * 1.08, duration: 70, yoyo: true });
    this.sc.tweens.add({ targets: barrel, x: cx - Math.cos(ang) * 18, y: cy - Math.sin(ang) * 18, duration: 70, yoyo: true });
    // muzzle flash, smoke and confetti
    const flash = this.img(mx, my, 'glow').setTint(0xfff2b0).setBlendMode(Phaser.BlendModes.ADD).setScale(0.9).setAlpha(0.95);
    this.sc.tweens.add({ targets: flash, scale: 1.8, alpha: 0, duration: 260, onComplete: () => flash.destroy() });
    for (let i = 0; i < (light ? 2 : 4); i++) a.fx.puff(mx + (crand() - 0.5) * 30, my + (crand() - 0.5) * 20, 2);
    this.confetti(mx, my, ang, light ? 10 : 22);
    // the pie flies, spinning, in a short arc to wherever the foot is now
    const pie = this.img(mx, my, 'pk_cannonpie').setScale(0.42).setRotation(crand() * 0.6);
    const x0 = mx;
    const y0 = my;
    const ms = 360;
    // (where it's going: the foot, or where it last was if it falls first)
    let lx = target.cx;
    let ly = target.cy;
    this.sc.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ms,
      ease: 'Sine.In',
      onUpdate: (tw) => {
        if (!pie.active) return;
        const u = tw.getValue() ?? 0;
        if (target.alive) {
          lx = target.cx;
          ly = target.cy;
        }
        pie.setPosition(x0 + (lx - x0) * u, y0 + (ly - y0) * u - Math.sin(u * Math.PI) * 90);
        pie.rotation += 0.25 * dir;
        pie.setScale(0.42 + u * 0.22);
        if (!light && crand() < 0.6) a.fx.propTrail(pie.x - Math.cos(ang) * 30, pie.y, crand() < 0.5 ? 0xffffff : 0xffd23f, 0.5);
      },
      // phaser-time debt: the pie's ×8 lands as its picture's flight ends, as it always has (docs/core-split-plan.md)
      onComplete: () => {
        L.px = pie.x;
        L.py = pie.y;
        pie.destroy();
        land();
      },
    });
    // the cannon rolls away
    this.sc.tweens.add({ targets: [cart, barrel], alpha: 0, y: cy + 50, delay: 700, duration: 320, ease: 'Quad.In', onComplete: () => {
      cart.destroy();
      barrel.destroy();
    } });
  }

  splat(c: Cannon): void {
    const a = this.a;
    const L = this.cannons.get(c);
    this.cannons.delete(c);
    const x = L?.px ?? c.target.cx;
    const y = L?.py ?? c.target.cy;
    const light = c.light;
    a.sfx('sfx_clownking_piesplat', { volume: 0.8 });
    a.fx.ring(x, y, 0xffffff, 1.8, 0.5);
    a.fx.ring(x, y, legendLook('bigtoppie').col, 2.4, 0.45);
    for (let i = 0; i < (light ? 7 : 14); i++) {
      const ang = crand() * Math.PI * 2;
      const sp = 90 + crand() * 200;
      const cr = this.img(x, y, 'pk_foam').setTint(crand() < 0.25 ? 0xffe0e8 : 0xffffff).setScale(0.4 + crand() * 0.6);
      this.sc.tweens.add({ targets: cr, x: x + Math.cos(ang) * sp, y: y + Math.sin(ang) * sp * 0.7 + 60, alpha: 0, angle: crand() * 200, duration: 560 + crand() * 200, ease: 'Quad.Out', onComplete: () => cr.destroy() });
    }
    if (c.target.alive) footPic(c.target).flash(0xffffff, 120);
  }

  splatHit(c: Cannon): void {
    const t = c.target;
    this.a.quip(t.x, t.cy - 200, 'CANNON PIE! ×8', legendLook('bigtoppie').css, 44);
  }

  laughStart(_c: Cannon, _feet: FootState[]): void {
    this.a.sfx('sfx_jokester_giggle', { volume: 0.6, throttle: 400 });
    this.shown = 0;
  }

  laughAt(c: Cannon, f: FootState): void {
    const words = ['HA!', 'HO HO!', 'HEE!', 'HAHA!'];
    // (a few laughs, not one over every foot, and none over the pie's target: its own quip is there)
    if (f !== c.target && this.shown < (c.light ? 2 : 4)) {
      this.a.quip(f.x + (crand() - 0.5) * 40, f.cy - 110, words[this.shown % words.length], '#fff2b0', 30);
      this.shown++;
    }
  }

  laughDone(_c: Cannon, feet: FootState[]): void {
    if (feet.length > 1) this.a.quip(W / 2, 260, 'EVERY FOOT LAUGHS!', legendLook('bigtoppie').css, 40);
  }

  /** A burst of circus confetti from (x, y), thrown along `ang`. */
  private confetti(x: number, y: number, ang: number, n: number): void {
    const cols = legendLook('bigtoppie').confetti.map((c) => parseInt(c.slice(1), 16));
    for (let i = 0; i < n; i++) {
      const a2 = ang + (crand() - 0.5) * 1.6;
      const sp = 140 + crand() * 260;
      const c = this.img(x, y, 'pk_confetti').setTint(cols[i % cols.length]).setScale(0.8 + crand() * 0.6).setRotation(crand() * 6);
      this.sc.tweens.add({
        targets: c,
        x: x + Math.cos(a2) * sp,
        y: y + Math.sin(a2) * sp + 120,
        rotation: c.rotation + (crand() - 0.5) * 12,
        scaleY: { from: c.scaleY, to: -c.scaleY },
        alpha: 0,
        duration: 800 + crand() * 400,
        ease: 'Quad.Out',
        onComplete: () => c.destroy(),
      });
    }
  }

  // ════════════════════════════ Sandcastle Citadel ════════════════════════════

  citadelRise(walls: readonly CitadelWall[], n: number): void {
    const a = this.a;
    const look = legendLook('sandcastlecitadel');
    a.sfx('sfx_sandcastle_walls', { volume: 0.5, throttle: 300 });
    for (const c of walls) {
      if (c.p.dead || c.p.type.perk !== c.perk) continue;
      const [kx, ky] = this.keepAt(c.p);
      a.fx.ring(kx, ky + 10, look.col, 1.2, 0.45);
      for (let i = 0; i < 6; i++) {
        const g = this.img(kx + (crand() - 0.5) * 60, ky + 10, 'pk_sand').setScale(0.8 + crand() * 0.6);
        this.sc.tweens.add({ targets: g, y: g.y - 30 - crand() * 30, alpha: 0, duration: 500, ease: 'Quad.Out', onComplete: () => g.destroy() });
      }
    }
    const p = walls.find((c) => !c.p.dead)?.p;
    if (p) {
      a.quip(p.x, p.surfaceY - 300, `THE CITADEL: ${n} STOMPS`, look.css, 32);
      pizzaPic(p).perkFired({ quip: false });
    }
  }

  /** Where a Citadel pie's keep stands (world): beside its back, on the right (as its aura draws it). */
  private keepAt(p: PizzaState): [number, number] {
    return [p.x + p.radius * 1.02, p.surfaceY - p.radius * 0.5 * 0.62];
  }

  citadelBlock(f: FootState, p: PizzaState, src: PizzaState, leftHere: number, total: number, perk: PizzaPerk, light: boolean): void {
    const a = this.a;
    const look = legendLook('sandcastlecitadel');
    // (it rises behind the stomped pie, in the layer under the pizzas: the pie, its face, label and freshness bar all
    // draw over it, and it towers up behind them into the foot's way)
    const wy = p.surfaceY - p.radius * TILT * 0.55;
    const wx = p.x;
    const k = Phaser.Math.Clamp(p.radius / 240, 0.5, 0.78);
    const wall = this.img(wx, wy + 20, 'pk_citadelwall', 'back').setOrigin(0.5, 1).setScale(k * 1.05, 0);
    this.sc.tweens.add({ targets: wall, scaleY: k, y: wy, duration: 140, ease: 'Back.Out' });
    // the thud: it squashes as the foot hits, then sinks back into the sand
    this.sc.time.delayedCall(140, () => {
      if (!wall.active) return;
      this.sc.tweens.add({ targets: wall, scaleY: k * 0.9, scaleX: k * 1.1, duration: 70, yoyo: true });
      this.sc.tweens.add({ targets: wall, scaleY: 0, alpha: 0, delay: 560, duration: 340, ease: 'Quad.In', onComplete: () => wall.destroy() });
    });
    for (let i = 0; i < (light ? 8 : 16); i++) {
      const ang = -Math.PI / 2 + (crand() - 0.5) * 2.4;
      const sp = 120 + crand() * 220;
      const g = this.img(wx + (crand() - 0.5) * 220, wy - 120 - crand() * 80, 'pk_sand').setScale(0.8 + crand() * 1.2);
      this.sc.tweens.add({ targets: g, x: g.x + Math.cos(ang) * sp * 0.5, y: g.y + Math.sin(ang) * sp * 0.5 + 90, angle: crand() * 360, alpha: 0, duration: 650, ease: 'Quad.Out', onComplete: () => g.destroy() });
    }
    for (let i = 0; i < (light ? 1 : 3); i++) a.fx.puff(f.cx + (crand() - 0.5) * 120, Math.min(f.cy + 60, wy - 160), 2);
    a.fx.ring(f.cx, Math.min(f.cy + 60, wy - 160), look.col, 1.8, 0.45);
    a.shake(light ? 90 : 150, light ? 0.003 : 0.005);
    a.sfx('sfx_sandcastle_walls', { volume: 0.7, throttle: 120 });
    a.sfx('sfx_smack_sand_heavy', { volume: 0.6 });
    this.sc.time.delayedCall(420, () => a.sfx('sfx_sandcastle_pour', { volume: 0.35, throttle: 300 }));
    a.quip(f.x, Math.min(f.cy - 140, wy - 300), total > 0 ? `THE CITADEL! ${total} LEFT` : 'THE CITADEL HELD!', look.css, 40);
    // a pennant torn off the keep, fluttering away (an Echo Slice copying the Citadel has no keep)
    if (!src.dead && src.type.perk === perk) {
      const [kx, ky] = this.keepAt(src);
      const pen = this.img(kx, ky - 50 - leftHere * 6, 'pk_pennant').setOrigin(0, 0.5).setScale(0.45);
      this.sc.tweens.add({ targets: pen, x: kx + 120 + crand() * 60, y: ky - 180, angle: 300 + crand() * 200, scaleY: { from: 0.45, to: -0.45 }, alpha: 0, duration: 900, ease: 'Quad.Out', onComplete: () => pen.destroy() });
      pizzaPic(src).perkFired({ quip: false });
    }
  }

  // ════════════════════════════ Tidal Tiki ════════════════════════════

  tideIn(t: Tide): void {
    const a = this.a;
    const { src, dir, sc, x0, x1, ms, light } = t;
    const look = legendLook('tidaltiki');
    for (const p of t.pies) pizzaPic(p).perkFired({ quip: false });
    // (its foot along the back of the table, behind the freshness bars: it washes the lanes, not the pies)
    const y = t.table - 40;
    a.sfx('sfx_zeus_wave', { volume: light ? 0.55 : 0.75 });
    a.sfx('sfx_seagull', { volume: 0.4 });
    a.quip(src.x, src.surfaceY - 330, 'TIDAL TIKI! THE TIDE’S IN', look.css, 44);
    const wave = this.img(x0, y, 'pk_tide', true).setOrigin(0.5, 1).setScale(sc * dir, sc).setAlpha(0.92);
    const sheen = this.img(x0, y, 'glow', true).setTint(look.col).setBlendMode(Phaser.BlendModes.ADD).setScale(4, 1.2).setAlpha(0.35);
    this.sc.tweens.add({
      targets: [wave, sheen],
      x: x1,
      duration: ms,
      ease: 'Sine.InOut',
      onUpdate: (tw) => {
        const u = tw.progress;
        // it rears up as it crosses the middle and spills spray off its foot
        wave.setScale(sc * dir * (1 + 0.08 * Math.sin(u * Math.PI)), sc * (0.85 + 0.25 * Math.sin(u * Math.PI)));
        sheen.y = y - 60;
        if (!light && crand() < 0.6) {
          const s = this.img(wave.x + dir * 260 * sc, y - 20 - crand() * 40, 'pk_foam').setScale(0.6 + crand() * 0.8).setAlpha(0.9);
          this.sc.tweens.add({ targets: s, x: s.x + dir * (40 + crand() * 80), y: s.y - 40 - crand() * 60, alpha: 0, duration: 500, ease: 'Quad.Out', onComplete: () => s.destroy() });
        }
      },
      onComplete: () => {
        wave.destroy();
        sheen.destroy();
      },
    });
    this.sc.time.delayedCall(ms * 0.5, () => a.sfx('sfx_kraken_splash', { volume: 0.45 }));
  }

  washed(f: FootState, light: boolean): void {
    const a = this.a;
    a.sfx('sfx_smack_water_heavy', { volume: 0.5, throttle: 90 });
    a.fx.ring(f.cx, f.cy + 60, 0x8af0f0, 1.3, 0.5);
    for (let i = 0; i < (light ? 2 : 4); i++) {
      const s = this.img(f.cx + (crand() - 0.5) * 60, f.cy + 50, 'pk_foam').setScale(0.5 + crand() * 0.6);
      this.sc.tweens.add({ targets: s, y: s.y - 60 - crand() * 50, x: s.x + (crand() - 0.5) * 60, alpha: 0, duration: 520, ease: 'Quad.Out', onComplete: () => s.destroy() });
    }
  }

  tideHeal(t: Tide, p: PizzaState): void {
    const a = this.a;
    const look = legendLook('tidaltiki');
    a.fx.ring(p.x, p.surfaceY - 24, look.col, 2, 0.42);
    for (let i = 0; i < (t.light ? 3 : 6); i++) {
      const d = this.img(p.x + (crand() - 0.5) * p.radius * 1.6, p.surfaceY - p.radius * TILT, 'pk_foam').setScale(0.5 + crand() * 0.5).setAlpha(0.9);
      this.sc.tweens.add({ targets: d, y: d.y - 50 - crand() * 40, alpha: 0, duration: 520, ease: 'Quad.Out', onComplete: () => d.destroy() });
    }
    a.quip(p.x, p.surfaceY - 200, `+${t.n} SLICE${t.n > 1 ? 'S' : ''}`, look.css2, 30);
  }
}
