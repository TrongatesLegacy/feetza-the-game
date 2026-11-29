// Act 5's Legendaries' looks and sounds (docs/pizza-plan.md, section 16): the choreography of the rules in
// src/core/legends5.ts, kept in its own view file (docs/core-split-plan.md). It draws what the rules tell it,
// from their plain state objects, and decides nothing: cosmetic randomness is crand(), and nothing here waits on or
// moves anything a run depends on (the glide's flight and hit are the rules' clock tween).
//
// - Queen's Glide: the Queen of the Rink's neon roller skate zips from the smacked foot to the next one in its lane,
//   a pink-and-cyan streak behind it, sparkles shed as it goes; it strikes in a burst of sparkles and a ring of neon,
//   then spins away. A glide that beats its foot flashes the mirror ball over it: "QUEEN'S GLIDE!".
// - Brain Freeze: "BRAIN FREEZE!": a wall of strawberry milkshake rolls across over the feet, whipped cream curling
//   off its crest, cherries tumbling, snow and chips of ice spraying behind it; as it passes each ordinary foot a
//   block of milkshake ice closes round it (a straw and a cherry frozen in) and holds it till it thaws, when the ice
//   cracks off in chips. A boss only frosts over. The pizza that dropped flashes cold.
// - Kraken's Hoard: a wave cleared unstomped, a doubloon leaps from the ink and lands on the hoard at the plate's
//   edge ("HOARD +5%"), a chime; full, it gleams. A stomp on it: the Kraken's tentacle lashes up from behind the plate
//   and the hoard bursts across the table (coins, pearls, gems), a splash.
// Restrained: everything stays off the pies' faces, labels and freshness bars (the milkshake wall rolls over the feet,
// high above the pies; the hoard sits at the plate's edge), and plays lighter in a boss fight.

import Phaser from 'phaser';
import { W } from '../config';
import { drawDiscoBall } from '../art/perkProps';
import { drawCherry, drawDoubloon, drawGem, drawGlideTrail, drawIceBlock, drawIceChip, drawPearl, drawRollerSkate, drawShakeWall, drawSnowflake, drawSparkle, drawTentacleTip, GEMS } from '../art/perkPropsLegend5';
import { crand } from '../systems/cosmeticRandom';
import type { Arena } from './arena';
import type { Foot } from './Foot';
import type { Pizza } from './Pizza';
import { legendLook } from './legendary';
import type { PizzaState } from '../core/pizza';
import { footPic, pizzaPic, pizzaPics } from './view/pictures';
import type { Avalanche, Glide, Legends5Look } from '../core/legends5';

/** Sounds these moments play that aren't loaded at boot (all credited already): the Queen of the Rink's roll and
 *  dash, a skater's axel, ice smacks; Milkshake Max's freeze and frozen, the Yeti's avalanche rumble, the
 *  freeze and its chill; the Kraken's splash and tentacle, coins and their chimes. */
export const LEGEND5_SFX = [
  'sfx_rinkqueen_roll', 'sfx_rinkqueen_dash', 'sfx_iceskate_axel', 'sfx_smack_ice_1', 'sfx_smack_ice_2', 'sfx_smack_ice_heavy',
  'sfx_milkshake_freeze', 'sfx_milkshake_frozen', 'sfx_yeti_avalanche', 'sfx_freeze', 'sfx_frostchill',
  'sfx_kraken_splash', 'sfx_kraken_tentacle', 'sfx_hero_coins', 'sfx_coin', 'sfx_smack_tail_coin', 'sfx_smack_water_1',
];

const ADD = Phaser.BlendModes.ADD;
const NEON = [0xff3fa4, 0x39f3ff, 0xffd23f];

/** Make the moments' textures (once a scene). */
export function ensure5(sc: Phaser.Scene): void {
  const tex: [string, () => HTMLCanvasElement][] = [
    ['pk_skate', drawRollerSkate],
    ['pk_glidetrail', drawGlideTrail],
    ['pk_sparkle', drawSparkle],
    ['pk_disco', drawDiscoBall],
    ['pk_shakewall', drawShakeWall],
    ['pk_iceblock', drawIceBlock],
    ['pk_cherry', drawCherry],
    ['pk_icechip', drawIceChip],
    ['pk_snowflake', drawSnowflake],
    ['pk_coin', drawDoubloon],
    ['pk_pearl', drawPearl],
    ['pk_tentacle', drawTentacleTip],
  ];
  for (let i = 0; i < GEMS.length; i++) tex.push([`pk_gem${i}`, () => drawGem(i)]);
  for (const [k, d] of tex) if (!sc.textures.exists(k)) sc.textures.addCanvas(k, d());
}

interface GlideLook {
  skate: Phaser.GameObjects.Image;
  trail: Phaser.GameObjects.Image;
  core: Phaser.GameObjects.Image;
  px: number;
  py: number;
}

interface Block {
  f: Foot;
  img: Phaser.GameObjects.Image;
  /** Its height over the foot's contact point. */
  dy: number;
}

export class Legends5View implements Legends5Look {
  private a: Arena;
  private sc: Phaser.Scene;
  private img: (x: number, y: number, key: string, under?: boolean | 'back') => Phaser.GameObjects.Image;
  private every: (key: string, gap: number) => boolean;
  private glides = new Map<Glide, GlideLook>();
  private blocks: Block[] = [];
  private stepping = false;

  constructor(arena: Arena, img: Legends5View['img'], every: Legends5View['every']) {
    this.a = arena;
    this.sc = arena.sc;
    this.img = img;
    this.every = every;
    ensure5(this.sc);
  }

  // ════════════════════════════ Queen's Glide ════════════════════════════

  glideOut(g: Glide, piesState: PizzaState[]): void {
    const pies = pizzaPics(piesState);
    const k = g.light ? 0.7 : 1;
    const col = NEON[Math.floor(crand() * 2)];
    const trail = this.img(g.x0, g.y0, 'pk_glidetrail', true).setOrigin(1, 0.5).setBlendMode(ADD).setTint(col).setAlpha(0.85 * k).setScale(0.01, 0.7);
    const core = this.img(g.x0, g.y0, 'pk_glidetrail', true).setOrigin(1, 0.5).setBlendMode(ADD).setTint(0xffffff).setAlpha(0.8 * k).setScale(0.01, 0.25);
    const skate = this.img(g.x0, g.y0, 'pk_skate').setScale(0.5).setAlpha(0.95);
    this.glides.set(g, { skate, trail, core, px: g.x0, py: g.y0 });
    this.a.sfx('sfx_rinkqueen_roll', { volume: g.light ? 0.2 : 0.32, rate: 1.4 + crand() * 0.2, throttle: 140 });
    // (its pizzas' moment, now and then: a glide comes with every smack)
    if (this.every('glidePie', 1.6)) for (const p of pies) p.perkFired({ quip: false });
  }

  /** The skate's place along its glide (u: 0…1): a low arc from the smacked foot to the next. */
  glideAt(g: Glide): void {
    const L = this.glides.get(g);
    if (!L || !L.skate.active) return;
    const u = g.u;
    const x = g.x0 + (g.x1 - g.x0) * u;
    const y = g.y0 + (g.y1 - g.y0) * u - Math.sin(u * Math.PI) * 26;
    const ang = Math.atan2(y - L.py, x - L.px || 1e-3);
    const left = g.x1 < g.x0 - 4 || (Math.abs(g.x1 - g.x0) <= 4 && g.y1 > g.y0);
    L.px = x;
    L.py = y;
    L.skate.setPosition(x, y).setFlipX(left).setRotation(left ? ang + Math.PI : ang);
    const len = Math.hypot(x - g.x0, y - g.y0);
    for (const t of [L.trail, L.core]) t.setPosition(x, y).setRotation(ang).setScale(Math.max(0.01, len / 256), t === L.trail ? 0.9 : 0.3);
    if (!g.light && crand() < 0.4) this.sparkle(x + (crand() - 0.5) * 20, y + (crand() - 0.5) * 16, 0.25 + crand() * 0.2, NEON[Math.floor(crand() * 3)]);
  }

  private sparkle(x: number, y: number, s: number, tint: number): void {
    const sp = this.img(x, y, 'pk_sparkle').setBlendMode(ADD).setTint(tint).setScale(s).setRotation(crand() * 0.6);
    this.sc.tweens.add({ targets: sp, scale: s * 0.2, alpha: 0, angle: (crand() - 0.5) * 90, y: y - 10 - crand() * 16, duration: 380 + crand() * 200, ease: 'Quad.Out', onComplete: () => sp.destroy() });
  }

  private glideEnd(L: GlideLook, spin: boolean): void {
    this.sc.tweens.add({ targets: [L.trail, L.core], alpha: 0, duration: 220, onComplete: () => { L.trail.destroy(); L.core.destroy(); } });
    this.sc.tweens.add({ targets: L.skate, alpha: 0, scale: 0.22, angle: spin ? L.skate.angle + (L.skate.flipX ? -300 : 300) : L.skate.angle, y: L.skate.y - (spin ? 30 : 0), duration: spin ? 320 : 180, ease: 'Quad.Out', onComplete: () => L.skate.destroy() });
  }

  /** The skate strikes the next foot: sparkles and a ring of neon; a foot beaten by it flashes the mirror ball. */
  glideHit(g: Glide, beaten: boolean): void {
    const L = this.glides.get(g);
    this.glides.delete(g);
    const a = this.a;
    const x = g.x1;
    const y = g.y1;
    a.sfx(crand() < 0.5 ? 'sfx_smack_ice_1' : 'sfx_smack_ice_2', { volume: g.light ? 0.3 : 0.45, rate: 1.2, throttle: 90 });
    a.fx.ring(x, y, NEON[Math.floor(crand() * 2)], g.light ? 0.6 : 0.85, 0.45);
    for (let i = 0; i < (g.light ? 2 : 5); i++) this.sparkle(x + (crand() - 0.5) * 50, y + (crand() - 0.5) * 40, 0.35 + crand() * 0.3, NEON[i % 3]);
    footPic(g.to).flash(0xffd6f0, 60);
    if (L) this.glideEnd(L, true);
    if (beaten && this.every('glideKill', 2.4)) {
      const look = legendLook('queensglide');
      const ball = this.img(x, Math.max(120, y - 170), 'pk_disco').setScale(0.1).setAlpha(0);
      this.sc.tweens.add({ targets: ball, scale: g.light ? 0.45 : 0.6, alpha: 1, angle: 25, duration: 260, ease: 'Back.Out', yoyo: true, hold: 260, onComplete: () => ball.destroy() });
      for (let i = 0; i < (g.light ? 3 : 7); i++) {
        const ang = (i / 7) * Math.PI * 2;
        const beam = this.img(x, Math.max(120, y - 170), 'pk_glidetrail', true).setOrigin(0, 0.5).setBlendMode(ADD).setTint(NEON[i % 3]).setRotation(ang).setScale(0.2, 0.5).setAlpha(0.6);
        this.sc.tweens.add({ targets: beam, scaleX: 1.2, alpha: 0, angle: beam.angle + 30, duration: 620, ease: 'Quad.Out', onComplete: () => beam.destroy() });
      }
      a.sfx('sfx_rinkqueen_dash', { volume: g.light ? 0.3 : 0.5, throttle: 600 });
      a.quip(x, Math.max(150, y - 240), "QUEEN'S GLIDE!", look.css, 40);
    }
  }

  /** The foot it was gliding to got away: the skate fades out where it is. */
  glideMiss(g: Glide): void {
    const L = this.glides.get(g);
    this.glides.delete(g);
    if (L) this.glideEnd(L, false);
  }

  // ════════════════════════════ Brain Freeze ════════════════════════════

  /** "BRAIN FREEZE!": the milkshake wall rolls over the feet; the ordinary ones are frozen in blocks of milkshake ice,
   *  the bosses frost over. */
  avalanche(av: Avalanche): void {
    const a = this.a;
    const sc = this.sc;
    const look = legendLook('brainfreeze');
    const light = av.light;
    pizzaPic(av.src).perkFired({ quip: false });
    a.sfx('sfx_milkshake_freeze', { volume: light ? 0.55 : 0.8 });
    a.sfx('sfx_yeti_avalanche', { volume: light ? 0.35 : 0.6 });
    sc.time.delayedCall(480, () => a.sfx('sfx_milkshake_frozen', { volume: light ? 0.45 : 0.7 }));
    sc.time.delayedCall(560, () => a.sfx('sfx_freeze', { volume: light ? 0.35 : 0.55 }));
    a.shake(light ? 160 : 320, light ? 0.003 : 0.006);
    a.quip(W / 2, 250, 'BRAIN FREEZE!', look.css, light ? 50 : 62);
    // the pizza that dropped flashes cold
    const p = av.dropped;
    a.fx.ring(p.x, p.surfaceY - 20, 0xffd6e8, 1.6, 0.4);
    a.fx.ring(p.x, p.surfaceY - 20, 0xcfe8ff, 2.2, 0.4);
    // the wall: over the feet, high above the pies, rolling left to right
    const dur = 900;
    const wy = 400;
    // (in a boss fight it's lower and see-through, so the fight stays readable through it)
    const wall = this.img(-620, light ? wy + 60 : wy, 'pk_shakewall').setScale(2.2, light ? 1.1 : 1.8).setAlpha(light ? 0.5 : 0.95);
    sc.tweens.add({ targets: wall, x: W + 620, duration: dur, ease: 'Sine.InOut', onComplete: () => wall.destroy() });
    sc.tweens.add({ targets: wall, alpha: 0, delay: dur * 0.72, duration: dur * 0.28 });
    // spray off its crest and behind it
    for (let i = 0; i < (light ? 10 : 24); i++) {
      const t = (i / 24) * dur;
      sc.time.delayedCall(t, () => {
        const x = -60 + (W + 120) * (t / dur);
        const key = i % 5 === 0 ? 'pk_cherry' : i % 2 ? 'pk_snowflake' : 'pk_icechip';
        const o = this.img(x + (crand() - 0.5) * 80, wy - 140 + (crand() - 0.5) * 120, key).setScale(0.5 + crand() * 0.5).setRotation(crand() * 6);
        sc.tweens.add({ targets: o, x: o.x - 60 - crand() * 140, y: o.y - 40 - crand() * 80, angle: (crand() - 0.5) * 360, alpha: 0, duration: 700 + crand() * 300, ease: 'Quad.Out', onComplete: () => o.destroy() });
      });
    }
    // the ice closing round each ordinary foot as the wall passes it (the first ten: the rest just frost)
    av.frozen.forEach((f, i) => {
      const at = Math.max(0, Math.min(1, (f.x + 620) / (W + 1240))) * dur * 0.9;
      sc.time.delayedCall(at, () => {
        if (!f.alive) return;
        if (i < 10) this.encase(footPic(f), light);
        else a.fx.frost(f.cx, f.cy);
      });
    });
    for (const f of av.chilled) {
      footPic(f).flash(0xcfe8ff, 120);
      a.fx.frost(f.cx, f.cy);
      a.fx.frost(f.cx + 40, f.cy - 30);
    }
  }

  /** A block of milkshake ice closes round f, and holds while it's frozen. */
  private encase(f: Foot, light: boolean): void {
    if (this.blocks.some((b) => b.f === f)) return;
    const h = f.meta.footHeight * f.scale * 1.25;
    const w = f.meta.halfWidth * f.scale * 2.3;
    const dy = f.meta.footHeight * f.scale * 0.5;
    const img = this.img(f.root.x, f.root.y - dy, 'pk_iceblock').setAlpha(0).setScale((w / 180) * 0.6, (h / 230) * 0.6);
    this.sc.tweens.add({ targets: img, alpha: light ? 0.75 : 0.92, scaleX: w / 180, scaleY: h / 230, duration: 220, ease: 'Back.Out' });
    this.blocks.push({ f, img, dy });
    f.flash(0xffe0f0, 90);
    this.a.fx.ring(f.cx, f.cy, 0xffd6e8, 0.9, 0.5);
    if (!this.stepping) {
      this.stepping = true;
      this.sc.events.on('update', this.step, this);
    }
  }

  /** Each frame (a look): the blocks follow their feet, and crack off as each thaws or falls. */
  private step(): void {
    for (const b of [...this.blocks]) {
      const f = b.f;
      if (!b.img.active) {
        this.blocks.splice(this.blocks.indexOf(b), 1);
        continue;
      }
      if (!f.alive || !f.root.active || !(f.stunT > 0 && f.frozen)) {
        this.blocks.splice(this.blocks.indexOf(b), 1);
        this.shatter(b);
        continue;
      }
      b.img.setPosition(f.root.x, f.root.y - b.dy);
    }
    if (!this.blocks.length && this.stepping) {
      this.stepping = false;
      this.sc.events.off('update', this.step, this);
    }
  }

  private shatter(b: Block): void {
    const x = b.img.x;
    const y = b.img.y;
    this.a.sfx('sfx_smack_ice_heavy', { volume: 0.35, rate: 1.1, throttle: 120 });
    for (let i = 0; i < 7; i++) {
      const c = this.img(x + (crand() - 0.5) * 60, y + (crand() - 0.5) * 80, 'pk_icechip').setScale(0.6 + crand() * 0.7).setRotation(crand() * 6);
      this.sc.tweens.add({ targets: c, x: c.x + (crand() - 0.5) * 160, y: c.y + 60 + crand() * 90, angle: (crand() - 0.5) * 400, alpha: 0, duration: 520 + crand() * 260, ease: 'Quad.In', onComplete: () => c.destroy() });
    }
    this.sc.tweens.add({ targets: b.img, alpha: 0, scaleX: b.img.scaleX * 1.12, scaleY: b.img.scaleY * 1.06, duration: 160, onComplete: () => b.img.destroy() });
  }

  // ════════════════════════════ Kraken's Hoard ════════════════════════════

  /** Where the hoard sits: at the plate's front left edge (the aura draws its pile there). */
  private hoardAt(p: Pizza): [number, number] {
    return [p.x - p.radius * 0.98, p.surfaceY + p.radius * 0.28];
  }

  /** A wave cleared unstomped: a doubloon leaps out of the ink and lands on the hoard. */
  hoardGrow(pState: PizzaState, pct: number, light: boolean): void {
    const p = pizzaPic(pState);
    const a = this.a;
    const look = legendLook('krakenshoard');
    const [hx, hy] = this.hoardAt(p);
    p.perkFired({ quip: false });
    const coin = this.img(p.x + (crand() - 0.5) * p.radius * 0.6, p.surfaceY - 30, 'pk_coin').setScale(0.9);
    let flip = 0;
    this.sc.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 700,
      ease: 'Sine.InOut',
      onUpdate: (tw) => {
        const u = tw.getValue() ?? 0;
        if (!coin.active) return;
        flip += 0.35;
        const x0 = p.x;
        const y0 = p.surfaceY - 30;
        coin.setPosition(x0 + (hx - x0) * u, y0 + (hy - y0) * u - Math.sin(u * Math.PI) * 170).setScale(0.9 * Math.abs(Math.cos(flip)) + 0.08, 0.9);
      },
      onComplete: () => {
        coin.destroy();
        a.fx.glint(hx, hy - 10, 2);
        a.fx.ring(hx, hy, look.col, 0.7, 0.4);
        a.sfx('sfx_smack_tail_coin', { volume: light ? 0.35 : 0.55, throttle: 200 });
      },
    });
    a.sfx('sfx_coin', { volume: light ? 0.4 : 0.6, throttle: 200 });
    a.sfx('sfx_smack_water_1', { volume: light ? 0.2 : 0.35, rate: 1.3, throttle: 200 });
    a.quip(p.x, p.surfaceY - 180, `HOARD +${pct}%`, look.css, 36);
  }

  /** The hoard is full: it gleams. */
  hoardFull(pState: PizzaState, light: boolean): void {
    const p = pizzaPic(pState);
    const [hx, hy] = this.hoardAt(p);
    this.a.fx.glint(hx, hy - 10, light ? 2 : 4);
    if (this.every('hoardFull', 4)) this.a.quip(p.x, p.surfaceY - 180, 'HOARD FULL!', legendLook('krakenshoard').css, 34);
  }

  /** A stomp on it: the tentacle lashes up and the hoard bursts across the table. */
  hoardScatter(pState: PizzaState, n: number, light: boolean): void {
    const p = pizzaPic(pState);
    const a = this.a;
    const look = legendLook('krakenshoard');
    const [hx, hy] = this.hoardAt(p);
    a.sfx('sfx_kraken_splash', { volume: light ? 0.4 : 0.65, throttle: 300 });
    a.sfx('sfx_hero_coins', { volume: light ? 0.4 : 0.6, throttle: 300 });
    this.sc.time.delayedCall(90, () => a.sfx('sfx_kraken_tentacle', { volume: light ? 0.3 : 0.5, throttle: 300 }));
    a.shake(light ? 70 : 120, light ? 0.002 : 0.004);
    // the tentacle lashing up from behind the plate, and back down
    const t = this.img(p.x + p.radius * 0.9, p.surfaceY + 20, 'pk_tentacle', 'back').setOrigin(0.5, 1).setScale(0.3, 0.1).setAlpha(0.95);
    this.sc.tweens.add({ targets: t, scaleY: 0.9, scaleX: 0.75, angle: -14, duration: 180, ease: 'Back.Out', yoyo: true, hold: 160, onComplete: () => t.destroy() });
    // the hoard bursting out over the table (more the bigger it was)
    const k = Math.min(18, (light ? 3 : 6) + n * 2);
    for (let i = 0; i < k; i++) {
      const key = i % 4 === 3 ? `pk_gem${i % GEMS.length}` : i % 3 === 2 ? 'pk_pearl' : 'pk_coin';
      const o = this.img(hx, hy - 6, key).setScale(0.5 + crand() * 0.4).setRotation(crand() * 6);
      const vx = (crand() - 0.3) * 420;
      const vy = -220 - crand() * 260;
      this.sc.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 700 + crand() * 250,
        onUpdate: (tw) => {
          const u = tw.getValue() ?? 0;
          if (!o.active) return;
          const s = u * 0.9;
          o.setPosition(hx + vx * s, hy - 6 + vy * s + 620 * s * s).setRotation(o.rotation + 0.12).setAlpha(1 - Math.max(0, u - 0.7) / 0.3);
        },
        onComplete: () => o.destroy(),
      });
    }
    a.fx.ring(hx, hy, 0x9a5ad8, 1.2, 0.45);
    a.quip(p.x, p.surfaceY - 180, 'HOARD SCATTERED!', look.css, 36);
  }

  // ——— the scene ———

  clear(): void {
    for (const L of this.glides.values()) {
      L.skate.destroy();
      L.trail.destroy();
      L.core.destroy();
    }
    this.glides.clear();
    for (const b of this.blocks) b.img.destroy();
    this.blocks = [];
    if (this.stepping) {
      this.stepping = false;
      this.sc.events.off('update', this.step, this);
    }
  }
}
