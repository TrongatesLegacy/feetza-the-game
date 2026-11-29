// The gods' looks and sounds (docs/core-split-plan.md, stage 4): the choreography of the rules in src/core/godMoves.ts,
// kept in its own view file. It draws what the rules tell it, from their plain state objects, and decides nothing (but
// which of the next shop's cards Athena's owl points at, a look): cosmetic randomness is crand() and cpick().
//
// The Kratos Peel is the showpiece: a flaming head, an ember stream, a fire ribbon trail, fire rings where smacks land
// and a flame countdown bar; and the Spinning Blade passive's chained blades orbiting the peel, catching fire in the
// rage.

import Phaser from 'phaser';
import { H, TABLE_Y, W } from '../config';
import { UPGRADE_BY_ID } from '../content/toppingData';
import { GOD_PEEL } from '../data/moveNames';
import { Rarity } from '../data/upgrades';
import type { FootState } from '../core/foot';
import { weakPoint, type Anvil, type Blades, type Blessed, type GodMovesLook, type Runner, type Spellbound, type Wave } from '../core/godMoves';
import type { Flier, Spell, Timed } from '../core/heroMoves';
import type { PizzaState } from '../core/pizza';
import { audio } from '../systems/audio';
import { cpick, crand } from '../systems/cosmeticRandom';
import { save } from '../systems/save';
import type { Fx } from './Fx';
import type { HeroKitView } from './heroView';
import { footPic } from './view/pictures';

const FIRE = 0xff6a1a;
const GOLD = 0xffd23f;
const ADD = Phaser.BlendModes.ADD;
const hexS = (c: number) => '#' + c.toString(16).padStart(6, '0');

export const GOD_COLOR_FIRE = hexS(FIRE);

type G = Phaser.GameObjects.Graphics;
type Img = Phaser.GameObjects.Image;

/** Athena's pick from the next shop's cards: a topping you already have (it builds on what you're doing), then the
 *  rarest. Only where her owl points: the cards dealt are the shop's. */
function athenaPick(ids: string[], owned: Record<string, number>): string {
  const score = (id: string) => {
    const u = UPGRADE_BY_ID[id];
    if (!u) return 0;
    // (rarer first: the same order as before, which ranked a made-up 'uncommon' between common and rare)
    return (owned[u.id] ? 10 : 0) + Rarity.rank(u.rarity);
  };
  return [...ids].sort((a, b) => score(b) - score(a))[0];
}

/** The gods' moves and passives, drawn. Pictures that last are kept by the state object the rules hand over. */
export class GodMovesView implements GodMovesLook {
  private v: HeroKitView;
  private held = new Map<object, Record<string, unknown>>();
  /** The passives' own pictures (the blades, Odin's runes, the God Peel's halo), made when first drawn. */
  private bladeG: G | null = null;
  private chainG: G | null = null;
  private mimirG: G | null = null;
  private haloG: G | null = null;
  private haloLast: { x: number; y: number } | null = null;

  constructor(v: HeroKitView) {
    this.v = v;
  }

  private get sc(): Phaser.Scene {
    return this.v.sc;
  }

  private get fx(): Fx {
    return this.v.fx;
  }

  private keep<T extends Record<string, unknown>>(s: object, pics: T): T {
    this.held.set(s, pics);
    return pics;
  }

  private got<T>(s: object): T | undefined {
    return this.held.get(s) as T | undefined;
  }

  private drop<T>(s: object): T | undefined {
    const p = this.held.get(s) as T | undefined;
    this.held.delete(s);
    return p;
  }

  private sfx(key: string, volume = 1): void {
    this.v.sfx(key, volume);
  }

  /** A god's name slammed onto the screen (the move's moment), in its colour. */
  private title(text: string, color: number, size = 104): void {
    this.v.shout(text, color, size);
  }

  peelSet(id: string): void {
    if (id === GOD_PEEL) return;
    this.haloG?.destroy();
    this.haloG = null;
    this.haloLast = null;
  }

  healBurst(p: PizzaState): void {
    this.fx.healBurst(p.x, p.surfaceY);
  }

  // ——— the Kratos Peel ———
  spartaaa(): void {
    // the shout: the text slams on, the camera shakes, the music ducks
    audio.duck(0.25, 200);
    this.sc.time.delayedCall(2200, () => audio.duck(0.7, 800));
    this.v.flash(0xff6a1a, 220);
    this.v.shake(700, 0.016);
    this.v.rumble(1, 600);
    const t = this.sc.add
      .text(W / 2, 420, 'SPARTAN RAGE!', { fontFamily: '"Lilita One", sans-serif', fontSize: '132px', color: '#ffb040', stroke: '#2a1810', strokeThickness: 20 })
      .setOrigin(0.5)
      .setScale(3)
      .setAlpha(0)
      .setAngle(-5);
    t.setShadow(0, 0, '#ff3a1a', 40, true, true);
    this.v.layers.fx.add(t);
    this.sc.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 200, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: t, scale: 1.08, duration: 90, yoyo: true, repeat: 6, delay: 220 });
    this.sc.tweens.add({ targets: t, alpha: 0, y: 360, scale: 1.4, delay: 1500, duration: 420, onComplete: () => t.destroy() });
  }

  rage(s: Spell): void {
    this.keep(s, { fx: this.flames(), loop: null as Phaser.Sound.BaseSound | null });
    [...document.querySelectorAll('.hud .hero-bar:not(.out)')].pop()?.classList.add('flame');
  }

  rageLoop(s: Spell): void {
    const pics = this.got<{ loop: Phaser.Sound.BaseSound | null }>(s);
    if (!pics || !this.sc.cache.audio.exists('sfx_hero_rage')) return;
    pics.loop = this.sc.sound.add('sfx_hero_rage', { loop: true, volume: save.settings.sfx * save.settings.master * 0.55 });
    pics.loop.play();
  }

  rageStep(s: Spell, dt: number, left: number): void {
    this.got<{ fx: ReturnType<GodMovesView['flames']> }>(s)?.fx.tick(dt, left);
  }

  rageOff(s: Spell, quiet: boolean): void {
    const pics = this.drop<{ fx: ReturnType<GodMovesView['flames']>; loop: Phaser.Sound.BaseSound | null }>(s);
    pics?.fx.kill();
    pics?.loop?.stop();
    pics?.loop?.destroy();
    if (!quiet) {
      const p = this.v.peelPos();
      // the flames die out in a puff of smoke
      this.fx.puff(p.x, p.y - 20, 22);
      this.fx.puff(p.x, p.y - 60, 12);
    }
  }

  fireSmack(f: FootState, x: number, y: number): void {
    this.fireRing(x, Math.max(y, f.cy));
    this.sfx('flamesmack', 0.8);
  }

  /** The flaming head, hot glow, heat shimmer, ember stream and fire-ribbon trail, drawn every frame while the rage
   *  lasts. */
  private flames(): { tick: (dt: number, left: number) => void; kill: () => void } {
    // back to front: the fire ribbon (a normal-blended body with an additive hot core), a hot orange glow
    // (normal blend: an additive wash turns white and vanishes on bright backdrops), the flame tongues
    // (cartoon-solid, outlined), the peel, then a white-hot rim and the heat shimmer over it
    const sc = this.sc;
    const ribbonBody = sc.add.graphics();
    const ribbon = sc.add.graphics().setBlendMode(ADD);
    const glow = sc.add.graphics();
    const head = sc.add.graphics();
    const rim = sc.add.graphics().setBlendMode(ADD);
    const haze = sc.add.graphics();
    const L = this.v.layers.cursor;
    const peelObj = this.v.peel() as unknown as Phaser.GameObjects.GameObject;
    L.add([ribbonBody, ribbon, glow, head, rim, haze]);
    L.sendToBack(ribbon);
    L.sendToBack(ribbonBody);
    L.moveBelow(glow as unknown as Phaser.GameObjects.GameObject, peelObj);
    L.moveBelow(head as unknown as Phaser.GameObjects.GameObject, peelObj);
    const trail: { x: number; y: number; t: number }[] = [];
    // loose flame licks that break off the top of the fire and rise away (in the peel's turned frame)
    const licks: { a: number; d: number; t: number; life: number; size: number }[] = [];
    let t = 0;
    const fx = this.fx;
    return {
      tick: (dt, left) => {
        t += dt;
        const p = this.v.peelPos();
        const peel = this.v.peel();
        const s = peel.scale / 0.62;
        // the last 3 seconds gutter
        const life = left < 3 ? 0.35 + 0.45 * Math.abs(Math.sin(t * 22)) * (left / 3) + 0.2 : 1;
        head.clear();
        rim.clear();
        glow.clear();
        haze.clear();
        head.setPosition(p.x, p.y).setRotation(peel.rotation).setScale(s);
        rim.setPosition(p.x, p.y).setRotation(peel.rotation).setScale(s);
        // flames lick upwards whatever way the peel leans (in the peel's own turned frame)
        const up = -Math.PI / 2 - peel.rotation;
        const ux = Math.cos(up);
        const uy = Math.sin(up);

        // the hot glow: stacked soft discs, pushed up a little where the flames rise, breathing with the fire
        const pulse = (0.85 + 0.15 * Math.sin(t * 9) + 0.08 * Math.sin(t * 23)) * life;
        glow.setPosition(p.x, p.y - 18 * s).setScale(s);
        for (const [r, c, a] of [[180, 0xff4a10, 0.1], [148, 0xff5a14, 0.13], [120, 0xff7a1a, 0.17], [96, 0xff9a2a, 0.2], [74, 0xffc040, 0.24]] as const) {
          glow.fillStyle(c, a * pulse);
          glow.fillCircle(0, 0, r);
        }

        // a flame tongue: a curved, tapering lick from the helm's edge, swaying more towards its tip
        const tongue = (bx: number, by: number, dx: number, dy: number, l: number, w: number, sway: number, col: number, outline: boolean) => {
          const nx = -dy;
          const ny = dx;
          const lft: [number, number][] = [];
          const rgt: [number, number][] = [];
          for (const u of [0, 0.3, 0.55, 0.78, 1]) {
            const off = sway * u * u;
            const cx = bx + dx * l * u + nx * off;
            const cy = by + dy * l * u + ny * off;
            const hw = (w / 2) * Math.pow(1 - u, 0.85);
            lft.push([cx - nx * hw, cy - ny * hw]);
            rgt.push([cx + nx * hw, cy + ny * hw]);
          }
          const pts = [...lft, ...rgt.reverse().slice(1)];
          head.fillStyle(col, 1);
          head.beginPath();
          head.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) head.lineTo(pts[i][0], pts[i][1]);
          head.closePath();
          if (outline) {
            head.lineStyle(5, 0x2a1810, 0.9);
            head.strokePath();
          }
          head.fillPath();
        };
        const layer = (rad: number, n: number, len: number, col: number, speed: number, outline: boolean, spin: number) => {
          for (let i = 0; i < n; i++) {
            const ang = (i / n) * Math.PI * 2 + spin + Math.sin(t * 0.7 + i) * 0.12;
            const cx = Math.cos(ang);
            const cy = Math.sin(ang);
            // the whole helm burns: tall on the upper side, still a good lick underneath
            const lean = Math.max(0, cx * ux + cy * uy);
            // two beats of flicker so no two tongues pulse together
            const flick = 0.72 + 0.28 * Math.sin(t * speed + i * 1.7) + 0.14 * Math.sin(t * speed * 2.3 + i * 3.1);
            const l = len * (0.42 + 0.58 * lean) * flick * life;
            // each tongue leaves the helm outwards and bends up
            let dx = ux * 0.7 + cx * 0.55;
            let dy = uy * 0.7 + cy * 0.55;
            const m = Math.hypot(dx, dy) || 1;
            dx /= m;
            dy /= m;
            const w = ((Math.PI * 2 * rad) / n) * 0.78;
            tongue(cx * rad, cy * rad, dx, dy, l, w, Math.sin(t * 7 + i * 2.1) * l * 0.22, col, outline);
          }
        };
        // red outer tongues (outlined, the game's style), the orange body and a yellow core
        layer(50, 14, 175, 0xd8261a, 7, true, 0);
        layer(48, 13, 128, 0xff7a1a, 9, false, 0.2);
        layer(44, 11, 78, 0xffd23f, 12, false, 0.45);
        // loose licks break off the top and rise away
        if (crand() < 14 * dt * life) licks.push({ a: (crand() - 0.5) * 1.6, d: 0, t: 0, life: 0.28 + crand() * 0.2, size: 14 + crand() * 12 });
        for (let i = licks.length - 1; i >= 0; i--) {
          const q = licks[i];
          q.t += dt;
          q.d += dt * 420;
          if (q.t > q.life) {
            licks.splice(i, 1);
            continue;
          }
          const f = 1 - q.t / q.life;
          const base = 120 * life + q.d;
          const ax = ux * Math.cos(q.a) - uy * Math.sin(q.a);
          const ay = ux * Math.sin(q.a) + uy * Math.cos(q.a);
          tongue(ax * base, ay * base, ux, uy, q.size * 2.2 * f, q.size * f, Math.sin(t * 9 + i) * 6, f > 0.5 ? 0xff7a1a : 0xd8261a, true);
        }
        // the white-hot rim hugging the helm
        rim.lineStyle(7, 0xfff4d0, 0.75 * life);
        rim.strokeCircle(0, 0, 47);
        rim.lineStyle(16, 0xff9a3a, 0.35 * life);
        rim.strokeCircle(0, 0, 56);

        // heat shimmer: wavy lines of hot air wobbling up off the flames
        for (let j = 0; j < 4; j++) {
          const ph = (t * 0.9 + j / 4) % 1;
          const x0 = p.x + (j - 1.5) * 34 * s;
          const y0 = p.y - (120 + ph * 90) * s;
          haze.lineStyle(4 * s, 0xfff2d0, 0.38 * Math.sin(ph * Math.PI) * life);
          haze.beginPath();
          for (let q = 0; q <= 8; q++) {
            const yy = y0 - q * 9 * s;
            const xx = x0 + Math.sin(t * 10 + q * 0.9 + j * 1.3) * 7 * s;
            if (q) haze.lineTo(xx, yy);
            else haze.moveTo(xx, yy);
          }
          haze.strokePath();
        }

        // embers stream off it as you move
        if (crand() < 0.95 * life) fx.burn(p.x + (crand() - 0.5) * 80 * s, p.y - 60 * s);
        if (crand() < 0.5 * life) fx.burn(p.x + (crand() - 0.5) * 50 * s, p.y - 110 * s);
        const last = trail[trail.length - 1];
        const moved = last ? Math.hypot(p.x - last.x, p.y - last.y) : 99;
        // a jump (a teleport, the peel snapping back) starts a new ribbon rather than drawing a long straight bar
        if (moved > 320) trail.length = 0;
        if (moved > 6) trail.push({ x: p.x, y: p.y, t: 0 });
        if (moved > 14 && moved <= 320 && crand() < 0.9) fx.trail(p.x, p.y, FIRE);
        if (moved > 14 && moved <= 320 && crand() < 0.6) fx.burn(p.x, p.y);
        // the fire ribbon: a tapering band along the peel's recent path, with a dark-red edge that reads on
        // bright backdrops and a white-hot core
        for (const q of trail) q.t += dt;
        while (trail.length && (trail[0].t > 0.5 || trail.length > 34)) trail.shift();
        ribbonBody.clear();
        ribbon.clear();
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1];
          const b = trail[i];
          const u = i / trail.length;
          for (const [w, c, al] of [[62, 0xa8160c, 0.5], [44, 0xe8381a, 0.65], [28, 0xff8a1a, 0.75]] as const) {
            ribbonBody.lineStyle(w * u * life, c, al * u);
            ribbonBody.lineBetween(a.x, a.y, b.x, b.y);
          }
          for (const [w, c, al] of [[20, 0xffb040, 0.6], [9, 0xfff0c0, 0.85]] as const) {
            ribbon.lineStyle(w * u * life, c, al * u);
            ribbon.lineBetween(a.x, a.y, b.x, b.y);
          }
        }
      },
      kill: () => {
        for (const g of [ribbonBody, ribbon, glow, head, rim, haze]) g.destroy();
      },
    };
  }

  /** A ring of fire on the table where an enraged smack lands, and a burst of embers off the blow. */
  private fireRing(x: number, y: number): void {
    const sc = this.sc;
    const g = sc.add.graphics().setBlendMode(ADD);
    this.v.layers.fx.add(g);
    const o = { r: 30, a: 1 };
    sc.tweens.add({
      targets: o,
      r: 160,
      a: 0,
      duration: 520,
      ease: 'Quad.Out',
      onUpdate: () => {
        g.clear();
        for (const [w, c, al] of [[26, 0xd8201a, 0.4], [14, 0xff8a1a, 0.7], [5, 0xfff0c0, 0.9]] as const) {
          g.lineStyle(w * o.a + 2, c, al * o.a);
          g.strokeEllipse(x, y, o.r * 2, o.r * 0.9);
        }
      },
      onComplete: () => g.destroy(),
    });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      this.fx.burn(x + Math.cos(a) * 90, y + Math.sin(a) * 40);
    }
    // the ember burst: chunky outlined sparks thrown up and out, falling back as they cool from yellow to red
    const e = sc.add.graphics();
    this.v.layers.fx.add(e);
    const sparks = Array.from({ length: 26 }, () => {
      const a = -Math.PI / 2 + (crand() - 0.5) * 2.6;
      const v = 380 + crand() * 560;
      return { vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 9 + crand() * 8 };
    });
    const st = { p: 0 };
    sc.tweens.add({
      targets: st,
      p: 1,
      duration: 700,
      onUpdate: () => {
        e.clear();
        const sec = st.p * 0.7;
        for (const q of sparks) {
          const px = x + q.vx * sec;
          const py = y + q.vy * sec + 0.5 * 1500 * sec * sec;
          const r = q.r * (1 - st.p * 0.75);
          const col = st.p < 0.3 ? 0xfff0a0 : st.p < 0.6 ? 0xffa030 : 0xe8381a;
          // a stretched diamond along its flight, outlined like the rest of the game
          const ang = Math.atan2(q.vy + 1500 * sec, q.vx);
          const cx = Math.cos(ang);
          const cy = Math.sin(ang);
          e.fillStyle(col, 1 - st.p * 0.5);
          e.lineStyle(2.5, 0x2a1810, 0.85 * (1 - st.p * 0.5));
          e.beginPath();
          e.moveTo(px + cx * r * 2, py + cy * r * 2);
          e.lineTo(px - cy * r * 0.8, py + cx * r * 0.8);
          e.lineTo(px - cx * r * 1.2, py - cy * r * 1.2);
          e.lineTo(px + cy * r * 0.8, py - cx * r * 0.8);
          e.closePath();
          e.fillPath();
          e.strokePath();
        }
      },
      onComplete: () => e.destroy(),
    });
  }

  /** The Spinning Blade's chained blades round the peel. */
  blades(b: Blades): void {
    let g = this.bladeG;
    if (!g || !g.active) {
      g = this.sc.add.graphics();
      this.v.layers.cursor.add(g);
      this.bladeG = g;
    }
    // the chains meet under the peel's handle, so they're drawn on their own layer behind the peel
    let cg = this.chainG;
    if (!cg || !cg.active) {
      cg = this.sc.add.graphics();
      this.v.layers.cursor.add(cg);
      this.chainG = cg;
    }
    const L = this.v.layers.cursor;
    const peelObj = this.v.peel() as unknown as Phaser.GameObjects.GameObject;
    if (peelObj && L.exists(peelObj)) L.moveBelow(cg as unknown as Phaser.GameObjects.GameObject, peelObj);
    const { n, ang, raging, r: R } = b;
    const p = { x: b.x, y: b.y };
    g.clear();
    cg.clear();
    for (let i = 0; i < n; i++) {
      const a = ang + (i / n) * Math.PI * 2;
      const bx = p.x + Math.cos(a) * R;
      const by = p.y + Math.sin(a) * R;
      // the chain: links from the peel out to the blade
      cg.lineStyle(5, 0x2a1810, 0.7);
      cg.lineBetween(p.x, p.y, bx, by);
      for (let j = 1; j < 7; j++) {
        const u = j / 7;
        cg.fillStyle(raging ? 0xff9a3a : 0x9aa3ad, 1);
        cg.fillEllipse(p.x + (bx - p.x) * u, p.y + (by - p.y) * u, 9, 6);
      }
      // the blade: a curved, back-swept blade facing the way it spins
      const tang = a + Math.PI / 2;
      const pts: [number, number][] = [[0, -6], [44, -18], [54, -4], [30, 10], [0, 8]];
      const rot = (x: number, y: number) => [bx + Math.cos(tang) * x - Math.sin(tang) * y, by + Math.sin(tang) * x + Math.cos(tang) * y] as const;
      if (raging) {
        g.fillStyle(0xff6a1a, 0.45);
        g.fillCircle(bx + Math.cos(tang) * 24, by + Math.sin(tang) * 24, 34);
      }
      g.fillStyle(raging ? 0xffb050 : 0xd8dde4, 1);
      g.lineStyle(4, 0x2a1810, 1);
      g.beginPath();
      pts.forEach(([x, y], j) => {
        const [rx, ry] = rot(x, y);
        if (j) g!.lineTo(rx, ry);
        else g!.moveTo(rx, ry);
      });
      g.closePath();
      g.fillPath();
      g.strokePath();
      // the glint along its edge
      const [gx0, gy0] = rot(8, -6);
      const [gx1, gy1] = rot(42, -14);
      g.lineStyle(3, 0xffffff, 0.5 + 0.5 * Math.sin(ang * 3 + i));
      g.lineBetween(gx0, gy0, gx1, gy1);
      // a bronze hub where the chain ties on
      g.fillStyle(0xc9873a, 1);
      g.fillCircle(bx, by, 9);
      g.lineStyle(3, 0x2a1810, 1);
      g.strokeCircle(bx, by, 9);
      if (raging && crand() < 0.5) this.fx.burn(bx, by);
      else if (crand() < 0.05) this.fx.glint(bx, by);
    }
  }

  bladeHit(x: number, y: number, raging: boolean): void {
    this.fx.propBurst(x, y, raging ? FIRE : 0xd8dde4, 0.5);
    this.sfx('blade', 0.5);
  }

  bladesOff(): void {
    this.bladeG?.clear();
    this.chainG?.clear();
  }

  bladeUp(n: number): void {
    const p = this.v.peelPos();
    this.v.quip(p.x, p.y - 140, `BLADE ${n}!`, '#ffb040', 40);
    this.sfx('blade', 0.9);
  }

  // ——— Zeus ———
  wrath(): void {
    this.sfx('zeus');
    this.title('WRATH OF OLYMPUS!', 0x9fd8ff, 96);
    // the sky splits: a jagged white crack across the top
    const crack = this.sc.add.graphics().setBlendMode(ADD);
    this.v.layers.fx.add(crack);
    const pts: [number, number][] = [];
    for (let x = -20; x <= W + 20; x += 60) pts.push([x, 70 + (crand() - 0.5) * 50]);
    for (const [w, c, a] of [[26, 0x9fd8ff, 0.35], [8, 0xe8f6ff, 0.9]] as const) {
      crack.lineStyle(w, c, a);
      crack.beginPath();
      pts.forEach(([x, y], i) => (i ? crack.lineTo(x, y) : crack.moveTo(x, y)));
      crack.strokePath();
    }
    this.cracks.push(crack);
  }

  private cracks: G[] = [];

  wrathBeat(): void {
    this.v.flash(0xffffff, 70);
    this.v.shake(110, 0.006);
    audio.sfx('sfx_hero_thunder', { volume: 0.5, throttle: 120 });
  }

  wrathEnd(): void {
    const crack = this.cracks.shift();
    if (crack) this.sc.tweens.add({ targets: crack, alpha: 0, duration: 500, onComplete: () => crack.destroy() });
  }

  // ——— Hera ———
  decree(s: Blessed): void {
    this.sfx('decree');
    this.title('QUEEN’S DECREE!', 0x5fd0c0, 96);
    const crowns: [PizzaState, Img][] = [];
    for (const p of s.pies) {
      const c = this.v.img('g_crown', p.x, p.surfaceY - 160, 0.1);
      this.sc.tweens.add({ targets: c, scale: 0.62, duration: 380, ease: 'Back.Out' });
      crowns.push([p, c]);
      this.fx.glint(p.x, p.surfaceY - 60, 6);
    }
    this.keep(s, { crowns });
  }

  decreeStep(s: Blessed): void {
    const crowns = this.got<{ crowns: [PizzaState, Img][] }>(s)?.crowns ?? [];
    for (const [p, c] of crowns) {
      c.setPosition(p.x, p.surfaceY - 150 + Math.sin(s.t * 3 + p.x) * 6).setVisible(!p.dead);
      // a used crown dims: the pizza is still crowned (Jealous Eye), but its turn-back is spent
      c.setAlpha(p.flags.heraFirst ? 1 : 0.55);
    }
  }

  decreeEnd(s: Blessed): void {
    const crowns = this.drop<{ crowns: [PizzaState, Img][] }>(s)?.crowns ?? [];
    for (const [, c] of crowns) this.sc.tweens.add({ targets: c, alpha: 0, y: c.y - 40, duration: 300, onComplete: () => c.destroy() });
  }

  decreed(f: FootState, p: PizzaState): void {
    this.v.quip(f.x, f.cy - 120, 'BY ROYAL DECREE!', '#9ff0e0', 36);
    this.fx.ring(p.x, p.surfaceY, 0x5fd0c0, 1, 0.4);
  }

  // ——— Poseidon ———
  earthshaker(tri: Flier): void {
    this.sfx('earthshaker');
    this.title('EARTHSHAKER!', 0x3ab0e0, 104);
    this.keep(tri, { img: this.v.img('g_trident', tri.x, tri.y, 0.9).setAngle(0) });
  }

  tridentAt(tri: Flier): void {
    this.got<{ img: Img }>(tri)?.img.setPosition(tri.x, tri.y);
  }

  tridentDown(tri: Flier): void {
    this.v.shake(400, 0.014);
    this.v.rumble(1, 300);
    this.fx.ring(tri.x, TABLE_Y, 0x5fd8ff, 1.6, 0.4);
    const img = this.drop<{ img: Img }>(tri)?.img;
    if (img) this.sc.tweens.add({ targets: img, alpha: 0, delay: 500, duration: 300, onComplete: () => img.destroy() });
  }

  wave(s: Wave): void {
    const g = this.sc.add.graphics();
    this.v.layers.fx.add(g);
    this.keep(s, { g });
  }

  waveStep(s: Wave): void {
    const g = this.got<{ g: G }>(s)?.g;
    if (!g) return;
    const { x, dir, t } = s;
    g.clear();
    const top = H * 0.18 + Math.sin(t * 6) * 20;
    // the wave: deep blue body, a lighter face and white foam on the crest, curling forwards
    for (const [off, col, a] of [[0, 0x1f6aa8, 0.85], [-40 * dir, 0x3ab0e0, 0.7], [-70 * dir, 0x9fe8ff, 0.5]] as const) {
      g.fillStyle(col, a);
      g.beginPath();
      g.moveTo(x + off - dir * 260, H);
      g.lineTo(x + off - dir * 260, top + 120);
      g.lineTo(x + off - dir * 120, top + 20);
      g.lineTo(x + off, top);
      g.lineTo(x + off + dir * 60, top + 50);
      g.lineTo(x + off + dir * 30, top + 90);
      g.lineTo(x + off + dir * 50, H);
      g.closePath();
      g.fillPath();
    }
    g.lineStyle(5, 0x2a1810, 0.6);
    g.beginPath();
    g.moveTo(x - dir * 260, top + 120);
    g.lineTo(x - dir * 120, top + 20);
    g.lineTo(x, top);
    g.lineTo(x + dir * 60, top + 50);
    g.strokePath();
    for (let i = 0; i < 5; i++) this.fx.splat(x + (crand() - 0.5) * 80, top + crand() * 60);
  }

  waveEnd(s: Wave): void {
    this.drop<{ g: G }>(s)?.g.destroy();
  }

  // ——— Demeter ———
  harvest(pz: readonly PizzaState[]): void {
    this.sfx('harvest');
    this.title('HARVEST!', 0xe8c040, 110);
    // wheat bursts up between (and either side of) the pizzas
    const spots = [pz[0] ? pz[0].x - pz[0].radius - 40 : 200, ...pz.slice(1).map((p, i) => (p.x + pz[i].x) / 2), pz.length ? pz[pz.length - 1].x + pz[pz.length - 1].radius + 40 : W - 200];
    for (const x of spots) {
      for (let j = 0; j < 3; j++) {
        const w = this.v
          .img('g_wheat', x + (j - 1) * 26, TABLE_Y + 80, 0.6)
          .setOrigin(0.5, 1)
          .setScale(0.6, 0.05)
          .setAngle((j - 1) * 10);
        this.sc.tweens.add({ targets: w, scaleY: 0.6 + crand() * 0.15, duration: 380, delay: j * 70, ease: 'Back.Out' });
        this.sc.tweens.add({ targets: w, angle: w.angle + 6, duration: 600, yoyo: true, repeat: 2, ease: 'Sine.InOut' });
        this.sc.tweens.add({ targets: w, alpha: 0, delay: 2400, duration: 500, onComplete: () => w.destroy() });
      }
    }
  }

  bounty(p: PizzaState): void {
    this.v.quip(p.x, p.surfaceY - 150, 'BOUNTY!', '#ffe680', 34);
  }

  // ——— Athena ———
  aegis(s: Timed): void {
    this.sfx('aegis');
    this.title('AEGIS!', 0x8aa8ff, 120);
    const dome = this.sc.add.graphics();
    this.v.layers.fx.add(dome);
    const owl = this.v.img('g_owl', W / 2, TABLE_Y - 170, 0.1).setAlpha(0.9);
    this.sc.tweens.add({ targets: owl, scale: 0.9, duration: 420, ease: 'Back.Out' });
    this.keep(s, { dome, owl });
  }

  aegisStep(s: Timed): void {
    const pics = this.got<{ dome: G; owl: Img }>(s);
    if (!pics) return;
    const { dome, owl } = pics;
    const t = s.t;
    dome.clear();
    const a = Math.min(1, t * 3) * (t > 7 ? Math.max(0, 8 - t) : 1) * (t > 6 ? 0.6 + 0.4 * Math.abs(Math.sin(t * 12)) : 1);
    const cy = TABLE_Y + 60;
    dome.fillStyle(0x8aa8ff, 0.16 * a);
    dome.fillEllipse(W / 2, cy, W * 1.05, 560);
    for (const [w, c, al] of [[18, 0x8aa8ff, 0.3], [6, 0xe8eeff, 0.85]] as const) {
      dome.lineStyle(w, c, al * a);
      dome.beginPath();
      dome.arc(W / 2, cy + 600, 1120, Math.PI * 1.18, Math.PI * 1.82);
      dome.strokePath();
    }
    // hex shimmer across the shield
    dome.lineStyle(2, 0xe8eeff, 0.25 * a);
    for (let i = 0; i < 9; i++) {
      const x = 220 + i * 185 + Math.sin(t * 2 + i) * 10;
      dome.strokeCircle(x, cy - 180 + Math.sin(i * 1.3) * 40, 40);
    }
    owl.setAlpha(0.85 * a);
  }

  aegisEnd(s: Timed): void {
    const pics = this.drop<{ dome: G; owl: Img }>(s);
    pics?.dome.destroy();
    pics?.owl.destroy();
  }

  aegisBlock(f: FootState): void {
    this.v.quip(f.x, f.cy - 120, 'AEGIS!', '#c8d8ff', 34);
  }

  athena(ids: string[], owned: Record<string, number>): void {
    const best = athenaPick(ids, owned);
    this.v.toast('ATHENA ADVISES', `In the shop: ${UPGRADE_BY_ID[best]?.name ?? best} fits your build best.`);
    // the owl marks that card once the shop is on screen
    let tries = 0;
    const iv = window.setInterval(() => {
      const card = [...document.querySelectorAll<HTMLElement>('.cards .card')].find((c) => c.dataset.id === best);
      if (card) card.classList.add('athena-pick');
      if (card || ++tries > 40) window.clearInterval(iv);
    }, 250);
  }

  // ——— Apollo ———
  chariot(s: Runner): void {
    this.sfx('chariot');
    this.title('SUN CHARIOT!', 0xffb020, 104);
    const c = this.v.img('g_chariot', s.x, s.y, 0.95).setFlipX(!s.ltr);
    const glow = this.v.img('glow', c.x, c.y, 1.6).setTint(0xffb020).setBlendMode(ADD).setAlpha(0.7);
    this.keep(s, { c, glow });
  }

  chariotStep(s: Runner): void {
    const pics = this.got<{ c: Img; glow: Img }>(s);
    if (!pics) return;
    pics.c.setPosition(s.x, s.y);
    pics.glow.setPosition(s.x, s.y);
    for (let i = 0; i < 3; i++) this.fx.burn(s.x + (s.ltr ? -1 : 1) * (80 + crand() * 160), s.y + 30 + (crand() - 0.5) * 60);
  }

  scorched(f: FootState): void {
    this.fx.burn(f.cx, f.cy);
    this.fx.burn(f.cx, f.cy - 40);
  }

  chariotEnd(s: Runner): void {
    const pics = this.drop<{ c: Img; glow: Img }>(s);
    pics?.c.destroy();
    pics?.glow.destroy();
  }

  sunArrow(f: FootState): void {
    this.fx.burn(f.cx, f.cy);
  }

  // ——— Artemis ———
  moon(s: Timed): void {
    this.sfx('moon');
    this.title('HUNTER’S MOON!', 0xd8e4f0, 100);
    const moon = this.v.img('glow', W - 260, 150, 0.2).setTint(0xd8e4f0).setBlendMode(ADD).setAlpha(0.45); // a soft halo: full strength washed out the moon's face
    // the moon in the game's style: outlined, softly shaded from a top-left light, with craters and a sheen
    const disc = this.sc.add.graphics();
    this.v.layers.under.add(disc);
    for (const [r, c] of [[72, 0xb8c6d6], [66, 0xcdd8e4], [58, 0xdde6ef], [46, 0xeaf0f6]] as const) {
      disc.fillStyle(c, 1);
      disc.fillCircle(-(72 - r) * 0.5, -(72 - r) * 0.5, r);
    }
    for (const [cx, cy, r] of [[-22, 14, 15], [24, -18, 10], [18, 30, 8], [-30, -26, 6], [36, 10, 5]] as const) {
      disc.fillStyle(0xb4c2d2, 1);
      disc.fillCircle(cx, cy, r);
      disc.fillStyle(0x9eadc0, 1);
      disc.fillCircle(cx + r * 0.2, cy + r * 0.2, r * 0.7);
      disc.lineStyle(2.5, 0x2a1810, 0.35);
      disc.strokeCircle(cx, cy, r);
    }
    disc.fillStyle(0xffffff, 0.55);
    disc.fillEllipse(-30, -38, 34, 16);
    disc.lineStyle(7, 0x2a1810, 1);
    disc.strokeCircle(0, 0, 72);
    disc.setPosition(W - 260, 240).setAlpha(0);
    const ring = this.v.img('glow', 0, 0, 0.6).setTint(0xd8e4f0).setBlendMode(ADD).setAlpha(0);
    this.keep(s, { moon, disc, ring });
  }

  moonStep(s: Timed, prey: FootState | undefined): void {
    const pics = this.got<{ moon: Img; disc: G; ring: Img }>(s);
    if (!pics) return;
    const rise = Math.min(1, s.t * 1.5);
    pics.moon.setScale(1.6 * rise).setY(240 - 90 * rise);
    pics.disc.setY(240 - 90 * rise).setAlpha(rise);
    // the prey: a silver ring round the toughest foot
    if (prey)
      pics.ring
        .setPosition(prey.cx, prey.cy)
        .setScale(0.55 + Math.sin(s.t * 6) * 0.05)
        .setAlpha(0.7);
    else pics.ring.setAlpha(0);
  }

  moonEnd(s: Timed): void {
    const pics = this.drop<{ moon: Img; disc: G; ring: Img }>(s);
    pics?.moon.destroy();
    pics?.disc.destroy();
    pics?.ring.destroy();
  }

  moonshot(f: FootState): void {
    this.v.quip(f.x, f.cy - 130, 'MOONSHOT!', '#eef4fa', 30);
  }

  // ——— Ares ———
  warCry(): void {
    this.sfx('warcry');
    const p = this.v.peelPos();
    const hornImg = this.v.img('g_horn', p.x, p.y - 140, 0.1);
    this.sc.tweens.add({ targets: hornImg, scale: 0.8, duration: 260, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: hornImg, alpha: 0, delay: 1300, duration: 300, onComplete: () => hornImg.destroy() });
  }

  warRings(pies: readonly PizzaState[]): void {
    for (const q of pies) this.fx.ring(q.x, q.surfaceY, 0xe0402a, 1, 0.4);
  }

  warStep(pies: readonly PizzaState[]): void {
    const q = this.v.peelPos();
    if (crand() < 0.3) this.fx.trail(q.x, q.y, 0xe0402a);
    // the pizzas bare their teeth: a red glint now and then
    if (crand() < 0.05) {
      const z = cpick([...pies]);
      if (z) this.fx.glint(z.x + (crand() - 0.5) * z.radius, z.surfaceY - 20);
    }
  }

  chomp(p: PizzaState): void {
    this.v.quip(p.x, p.surfaceY - 140, 'CHOMP!', '#ff8a6a', 38);
  }

  // ——— Aphrodite ———
  charm(): void {
    this.sfx('charm');
    this.title('CHARMED!', 0xff7ab8, 110);
  }

  hearts(s: Spellbound): void {
    const hearts: [FootState, Img][] = [];
    for (const f of s.feet) {
      const h = this.v.img('g_heart', f.cx, f.cy - 140, 0.1);
      this.sc.tweens.add({ targets: h, scale: 0.5, duration: 300, ease: 'Back.Out' });
      hearts.push([f, h]);
    }
    this.keep(s, { hearts });
  }

  heartsStep(s: Spellbound): void {
    const hearts = this.got<{ hearts: [FootState, Img][] }>(s)?.hearts ?? [];
    for (const [f, h] of hearts) h.setPosition(f.cx + Math.sin(s.t * 4 + f.x) * 10, f.cy - 150 + Math.sin(s.t * 3) * 8).setVisible(f.alive);
  }

  smitten(f: FootState, dt: number): void {
    if (crand() < dt * 2) this.fx.glint(f.cx, f.cy - 60);
  }

  heartsEnd(s: Spellbound): void {
    const hearts = this.drop<{ hearts: [FootState, Img][] }>(s)?.hearts ?? [];
    for (const [, h] of hearts) this.sc.tweens.add({ targets: h, alpha: 0, y: h.y - 60, duration: 400, onComplete: () => h.destroy() });
  }

  // ——— Hephaestus ———
  forge(a: Anvil): void {
    this.sfx('forge');
    const anvil = this.v.img('g_anvil', a.x, -150, 0.8);
    this.sc.tweens.add({
      targets: anvil,
      y: TABLE_Y + 10,
      duration: 320,
      ease: 'Quad.In',
      onComplete: () => {
        this.v.shake(260, 0.012);
        this.fx.puff(a.x, TABLE_Y + 50, 14);
        this.fx.ring(a.x, TABLE_Y + 50, 0xff8a2a, 1.2, 0.4);
      },
    });
    this.keep(a, { anvil });
  }

  forgeRing(a: Anvil): void {
    const anvil = this.got<{ anvil: Img }>(a)?.anvil;
    if (!anvil) return;
    // the anvil rings: sparks fly off it
    this.sc.tweens.add({ targets: anvil, scaleY: 0.72, duration: 60, yoyo: true });
    this.sfx('spark', 0.6);
    for (let i = 0; i < 6; i++) this.fx.trail(anvil.x + (crand() - 0.5) * 60, anvil.y - 40, 0xff9a2a);
  }

  forgeSpark(a: Anvil, f: FootState): void {
    const anvil = this.got<{ anvil: Img }>(a)?.anvil;
    if (anvil) this.v.beam(anvil.x, anvil.y - 40, f.cx, f.cy, 0xff9a2a, 8, 180);
    this.fx.burn(f.cx, f.cy);
  }

  forgeStep(a: Anvil): void {
    const anvil = this.got<{ anvil: Img }>(a)?.anvil;
    if (anvil && crand() < 0.15) this.fx.burn(anvil.x + (crand() - 0.5) * 70, anvil.y - 30);
  }

  forgeEnd(a: Anvil): void {
    const anvil = this.drop<{ anvil: Img }>(a)?.anvil;
    if (anvil) this.sc.tweens.add({ targets: anvil, alpha: 0, y: anvil.y + 40, duration: 400, onComplete: () => anvil.destroy() });
  }

  // ——— Hermes ———
  messenger(s: Spell): void {
    const ghost = this.sc.add.image(0, 0, 'peel').setOrigin(0.5, 100 / 360).setScale(0.5).setAlpha(0);
    this.v.layers.fx.add(ghost);
    const wings = this.v.img('g_wings', 0, 0, 0.35).setAlpha(0);
    this.keep(s, { ghost, wings });
  }

  dart(s: Spell, f: FootState): void {
    const pics = this.got<{ ghost: Img; wings: Img }>(s);
    if (pics) {
      const { ghost, wings } = pics;
      const from = { x: ghost.alpha ? ghost.x : this.v.peelPos().x, y: ghost.alpha ? ghost.y : this.v.peelPos().y };
      this.v.beam(from.x, from.y, f.cx, f.cy, 0x7be0a0, 10, 160);
      ghost.setPosition(f.cx + 40, f.cy - 30).setAlpha(0.9).setAngle(-60);
      wings.setPosition(f.cx + 40, f.cy - 50).setAlpha(0.95);
      this.sc.tweens.add({ targets: ghost, angle: -20, duration: 140, ease: 'Back.Out' });
    }
    this.fx.glint(f.cx, f.cy, 3);
    this.sfx('dart', 0.5);
  }

  messengerOff(s: Spell): void {
    const pics = this.drop<{ ghost: Img; wings: Img }>(s);
    pics?.ghost.destroy();
    pics?.wings.destroy();
  }

  // ——— Dionysus ———
  revel(): void {
    this.sfx('revel');
    this.title('REVEL!', 0x9a4ad0, 120);
    this.fx.party(W / 2, 300, 80);
  }

  revelStep(dt: number): void {
    if (crand() < dt * 3) this.fx.party(crand() * W, 120, 8);
  }

  cheers(p: PizzaState): void {
    this.v.quip(p.x, p.surfaceY - 140, 'CHEERS!', '#d8a8ff', 32);
  }

  // ——— Hestia ———
  hearth(): void {
    this.sfx('hearth');
    this.title('HEARTH!', 0xff9a3a, 120);
  }

  hearthGlow(p: PizzaState): void {
    for (let i = 0; i < 6; i++) this.fx.burn(p.x + (crand() - 0.5) * p.radius * 1.6, p.surfaceY + 10);
  }

  // ——— Hades ———
  underworld(): void {
    this.sfx('underworld');
    this.title('UNDERWORLD!', 0x7a5aff, 104);
    this.v.shake(600, 0.014);
    const crack = this.sc.add.graphics();
    this.v.layers.under.add(crack);
    // the floor cracks open below the table, glowing from beneath
    const pts: [number, number][] = [];
    for (let x = 0; x <= W; x += 70) pts.push([x, TABLE_Y + 150 + (crand() - 0.5) * 40]);
    for (const [w, c, a] of [[60, 0x3a1a6a, 0.8], [26, 0x7a5aff, 0.8], [8, 0xd8c8ff, 1]] as const) {
      crack.lineStyle(w, c, a);
      crack.beginPath();
      pts.forEach(([x, y], i) => (i ? crack.lineTo(x, y) : crack.moveTo(x, y)));
      crack.strokePath();
    }
    this.sc.tweens.add({ targets: crack, alpha: 0, delay: 1600, duration: 600, onComplete: () => crack.destroy() });
  }

  draggedDown(f: FootState): void {
    // dragged down: ghostly hands pull it under
    this.fx.puff(f.cx, f.cy + 40, 10);
    this.v.beam(f.cx, H + 40, f.cx, f.cy, 0x7a5aff, 30, 400);
  }

  underworldHit(f: FootState): void {
    this.fx.propBurst(f.cx, f.cy, 0x7a5aff, 1);
  }

  // ——— Persephone ———
  spring(): void {
    this.sfx('spring');
    this.title('SPRING RETURNS!', 0xff5a7a, 100);
    for (let i = 0; i < 26; i++) {
      const x = 120 + crand() * (W - 240);
      const fl = this.v.img('g_flower', x, TABLE_Y + 70 + crand() * 60, 0.05).setAngle((crand() - 0.5) * 30);
      this.sc.tweens.add({ targets: fl, scale: 0.35 + crand() * 0.2, duration: 360, delay: i * 30, ease: 'Back.Out' });
      this.sc.tweens.add({ targets: fl, alpha: 0, delay: 2600 + i * 20, duration: 600, onComplete: () => fl.destroy() });
    }
  }

  springBack(p: PizzaState): void {
    this.v.quip(p.x, p.surfaceY - 180, 'BACK FROM THE UNDERWORLD!', '#ff9ab0', 36);
  }

  // ——— Nike ———
  victoryWings(s: Spell): void {
    const wings = this.v.img('g_wings', 0, 0, 0.1);
    this.sc.tweens.add({ targets: wings, scale: 0.6, duration: 380, ease: 'Back.Out' });
    this.keep(s, { wings });
  }

  wingsStep(s: Spell, now: number): void {
    const p = this.v.peelPos();
    this.got<{ wings: Img }>(s)
      ?.wings.setPosition(p.x, p.y - 10)
      .setScale(0.6 + Math.sin(now * 8) * 0.04, 0.6);
  }

  wingsOff(s: Spell): void {
    this.drop<{ wings: Img }>(s)?.wings.destroy();
  }

  nikeGlint(f: FootState): void {
    this.fx.glint(f.cx, f.cy, 4);
  }

  // ——— Nyx ———
  nightfall(): void {
    this.sfx('nightfall');
    this.title('NIGHTFALL!', 0xa08aff, 110);
  }

  nightfallOn(s: Timed): void {
    const glow = this.v.img('glow', 0, 0, 0.6).setTint(0xa08aff).setBlendMode(ADD);
    // stars in the dark
    const stars = this.sc.add.graphics().setBlendMode(ADD);
    this.v.layers.fx.add(stars);
    for (let i = 0; i < 60; i++) {
      stars.fillStyle(0xe8e0ff, 0.4 + crand() * 0.6);
      stars.fillCircle(crand() * W, crand() * H * 0.7, 1 + crand() * 2.5);
    }
    this.keep(s, { glow, stars });
  }

  nightfallStep(s: Timed): void {
    const p = this.v.peelPos();
    this.got<{ glow: Img }>(s)?.glow.setPosition(p.x, p.y);
  }

  nightfallEnd(s: Timed): void {
    const pics = this.drop<{ glow: Img; stars: G }>(s);
    if (!pics) return;
    pics.glow.destroy();
    this.sc.tweens.add({ targets: pics.stars, alpha: 0, duration: 500, onComplete: () => pics.stars.destroy() });
  }

  // ——— Odin ———
  allfather(s: Timed): void {
    this.sfx('allfather');
    this.title('ALLFATHER!', 0x7ab8ff, 110);
    // the single eye opens over the table
    const eye = this.sc.add.graphics();
    this.v.layers.fx.add(eye);
    const o = { open: 0 };
    this.sc.tweens.add({ targets: o, open: 1, duration: 500, ease: 'Back.Out' });
    this.keep(s, { eye, o });
  }

  allfatherStep(s: Timed): void {
    const pics = this.got<{ eye: G; o: { open: number } }>(s);
    if (!pics) return;
    const { eye, o } = pics;
    eye.clear();
    const cx = W / 2;
    const cy = 200;
    const h = 70 * o.open;
    eye.fillStyle(0xf4f0e8, 1);
    eye.beginPath();
    eye.moveTo(cx - 170, cy);
    for (let i = 0; i <= 20; i++) eye.lineTo(cx - 170 + i * 17, cy - Math.sin((i / 20) * Math.PI) * h);
    for (let i = 20; i >= 0; i--) eye.lineTo(cx - 170 + i * 17, cy + Math.sin((i / 20) * Math.PI) * h);
    eye.closePath();
    eye.fillPath();
    eye.lineStyle(8, 0x2a1810, 1);
    eye.strokePath();
    if (o.open > 0.3) {
      eye.fillStyle(0x7ab8ff, 1);
      eye.fillCircle(cx, cy, 52 * o.open);
      eye.fillStyle(0x0a0a14, 1);
      eye.fillCircle(cx, cy, 24 * o.open);
      eye.fillStyle(0xffffff, 0.9);
      eye.fillCircle(cx - 14, cy - 16, 9 * o.open);
    }
  }

  allfatherEnd(s: Timed): void {
    const eye = this.drop<{ eye: G }>(s)?.eye;
    if (eye) this.sc.tweens.add({ targets: eye, alpha: 0, duration: 400, onComplete: () => eye.destroy() });
  }

  raven(r: Flier, side: number): void {
    this.keep(r, { img: this.v.img('g_raven', r.x, r.y, 0.55).setFlipX(side === 0) });
  }

  ravenAt(r: Flier): void {
    this.got<{ img: Img }>(r)?.img.setPosition(r.x, r.y);
  }

  ravenMark(f: FootState): void {
    this.fx.propBurst(f.cx, f.cy - 40, 0x2a2a3a, 0.6);
  }

  ravenGone(r: Flier): void {
    this.drop<{ img: Img }>(r)?.img.destroy();
  }

  spear(sp: Flier): void {
    this.keep(sp, { img: this.v.img('g_spear', sp.x, sp.y, 0.8).setAngle(90) });
  }

  spearAt(sp: Flier): void {
    this.got<{ img: Img }>(sp)?.img.setPosition(sp.x, sp.y);
  }

  spearHit(sp: Flier, f: FootState): void {
    this.v.strike(f.cx, f.cy, 0x9fd8ff);
    this.v.shake(140, 0.008);
    const img = this.drop<{ img: Img }>(sp)?.img;
    if (img) this.sc.tweens.add({ targets: img, alpha: 0, duration: 300, onComplete: () => img.destroy() });
  }

  runes(live: readonly FootState[], t: number): void {
    // Wisdom of Mimir: a rune glows on every foot's weak point (its toes)
    let g = this.mimirG;
    if (!g || !g.active) {
      g = this.sc.add.graphics().setBlendMode(ADD);
      this.v.layers.fx.add(g);
      this.mimirG = g;
    }
    g.clear();
    for (const f of live) {
      const [wx, wy] = weakPoint(f);
      g.lineStyle(4, 0x7ab8ff, 0.5 + 0.3 * Math.sin(t * 6 + f.x));
      g.strokeCircle(wx, wy, 22);
      g.fillStyle(0xbfe0ff, 0.8);
      g.fillCircle(wx, wy, 5);
    }
  }

  runesOff(): void {
    this.mimirG?.clear();
  }

  weakPointHit(x: number, y: number): void {
    this.v.quip(x, y - 40, 'WEAK POINT!', '#bfe0ff', 26);
  }

  // ——— Thor ———
  thunderGod(): void {
    this.sfx('thundergod');
    this.title('THUNDER GOD!', 0x9fd8ff, 110);
  }

  hammer(s: Timed): void {
    // the hammer is raised over the peel, crackling
    const p = this.v.peelPos();
    const hm = this.v.img('t_hammer', p.x, p.y - 60, 0.2).setAngle(-30);
    this.sc.tweens.add({ targets: hm, y: p.y - 200, scale: 1.1, angle: 0, duration: 500, ease: 'Back.Out' });
    this.keep(s, { hm });
  }

  hammerStep(s: Timed): void {
    const hm = this.got<{ hm: Img }>(s)?.hm;
    if (!hm) return;
    const q = this.v.peelPos();
    hm.x = q.x;
    if (crand() < 0.4) this.fx.lightning(hm.x - 40, hm.y - 60, hm.x + 30, hm.y + 20);
  }

  hammerDown(s: Timed): void {
    this.v.flash(0xffffff, 160);
    this.v.shake(400, 0.014);
    const hm = this.drop<{ hm: Img }>(s)?.hm;
    if (hm) this.sc.tweens.add({ targets: hm, alpha: 0, duration: 400, onComplete: () => hm.destroy() });
  }

  mjolnir(): void {
    this.sfx('mjolnir', 0.7);
  }

  // ——— Loki ———
  mischief(s: Spell): void {
    this.sfx('mischief');
    const decoys = [0, 1, 2].map(() => this.sc.add.image(0, 0, 'peel').setOrigin(0.5, 100 / 360).setScale(this.v.host.peelScale()).setAlpha(0).setTint(0xb8ff9a));
    for (const d of decoys) this.v.layers.cursor.add(d);
    this.keep(s, { decoys });
  }

  mischiefOn(s: Spell): void {
    const p = this.v.peelPos();
    for (const d of this.got<{ decoys: Img[] }>(s)?.decoys ?? []) {
      d.setPosition(p.x, p.y);
      this.fx.puff(p.x, p.y, 8);
    }
  }

  mischiefStep(s: Spell, t: number): void {
    const p = this.v.peelPos();
    (this.got<{ decoys: Img[] }>(s)?.decoys ?? []).forEach((d, i) => {
      // they wheel round you, mirroring and leading your moves
      const a = t * 1.4 + (i / 3) * Math.PI * 2;
      d.setPosition(Phaser.Math.Clamp(p.x + Math.cos(a) * 260 + Math.sin(t * 3 + i) * 40, 60, W - 60), Phaser.Math.Clamp(p.y + Math.sin(a) * 160, 80, H - 80));
      d.setAngle(-28 + Math.sin(t * 5 + i) * 20).setAlpha(0.6 + 0.2 * Math.sin(t * 7 + i));
    });
  }

  mischiefOff(s: Spell): void {
    for (const d of this.drop<{ decoys: Img[] }>(s)?.decoys ?? []) {
      this.fx.puff(d.x, d.y, 8);
      d.destroy();
    }
  }

  wrongPeel(f: FootState): void {
    this.v.quip(f.x, f.cy - 120, 'WRONG PEEL!', '#b8ff9a', 34);
    this.fx.puff(f.cx, f.cy + 40, 8);
  }

  swapped(f: FootState): void {
    this.fx.puff(f.cx, f.cy, 6);
    this.v.quip(f.x, f.cy - 120, 'SWAPPED!', '#b8ff9a', 26);
  }

  // ——— Frigg ———
  foresight(s: Spell): void {
    const g = this.sc.add.graphics().setBlendMode(ADD);
    this.v.layers.fx.add(g);
    this.keep(s, { g });
  }

  foresightStep(s: Spell, live: readonly FootState[]): void {
    const g = this.got<{ g: G }>(s)?.g;
    if (!g) return;
    g.clear();
    // a ghost of each stomp, a second before it lands
    for (const f of live) {
      if (f.state !== 'descend' || !f.target) continue;
      const eta = (f.stompY - f.y) / Math.max(1, f.vy);
      if (eta > 1) continue;
      const a = 1 - eta;
      g.fillStyle(0xc8b0ff, 0.25 * a);
      g.fillEllipse(f.x, f.target.surfaceY, 200, 70);
      g.lineStyle(4, 0xe8e0ff, 0.7 * a);
      g.strokeEllipse(f.x, f.target.surfaceY, 200 * (0.6 + 0.4 * a), 70 * (0.6 + 0.4 * a));
    }
  }

  foresightEnd(s: Spell): void {
    this.drop<{ g: G }>(s)?.g.destroy();
  }

  foreseen(f: FootState): void {
    this.v.quip(f.x, f.cy - 120, 'FORESEEN!', '#e8e0ff', 34);
  }

  woven(p: PizzaState): void {
    this.v.quip(p.x, p.surfaceY - 140, 'WOVEN!', '#e8e0ff', 32);
    this.fx.ring(p.x, p.surfaceY, 0xc8b0ff, 1, 0.4);
  }

  // ——— Freya ———
  falcon(s: Spell): void {
    this.keep(s, { wings: this.v.img('g_falcon', 0, 0, 0.1) });
  }

  falconOn(s: Spell): void {
    const wings = this.got<{ wings: Img }>(s)?.wings;
    if (wings) this.sc.tweens.add({ targets: wings, scale: 0.75, duration: 300, ease: 'Back.Out' });
  }

  talons(x: number, y: number): void {
    // a diving strike: talons rake the two feet nearest it too
    this.v.beam(x, y - 220, x, y, 0xffb0d8, 14, 160);
  }

  talon(x: number, y: number, o: FootState): void {
    this.v.beam(x, y, o.cx, o.cy, 0xffb0d8, 8, 160);
  }

  talonsDone(): void {
    this.sfx('dart', 0.5);
  }

  falconStep(s: Spell, now: number): void {
    const p = this.v.peelPos();
    this.got<{ wings: Img }>(s)
      ?.wings.setPosition(p.x, p.y - 20)
      .setScale(0.75, 0.75 + Math.sin(now * 10) * 0.08);
    if (crand() < 0.3) this.fx.trail(p.x, p.y, 0xffb0d8);
  }

  falconOff(s: Spell): void {
    this.drop<{ wings: Img }>(s)?.wings.destroy();
  }

  doubleGold(f: FootState): void {
    this.v.quip(f.x, f.cy - 120, 'DOUBLE GOLD!', '#ffd23f', 34);
  }

  // ——— Freyr ———
  boar(s: Runner): void {
    this.sfx('boar');
    this.title('GOLDEN BOAR!', 0xffd23f, 110);
    const boar = this.v.img('g_boar', s.x, s.y, 0.9).setFlipX(!s.ltr);
    const glow = this.v.img('glow', boar.x, boar.y, 1.2).setTint(0xffd23f).setBlendMode(ADD).setAlpha(0.5);
    this.keep(s, { boar, glow, y: s.y });
  }

  boarStep(s: Runner): void {
    const pics = this.got<{ boar: Img; glow: Img; y: number }>(s);
    if (!pics) return;
    pics.boar.setPosition(s.x, s.y);
    pics.glow.setPosition(s.x, s.y);
    if (crand() < 0.5) this.fx.puff(s.x - (s.ltr ? 80 : -80), pics.y + 60, 2);
  }

  gored(f: FootState): void {
    this.fx.glint(f.cx, f.cy, 5);
  }

  boarEnd(s: Runner): void {
    const pics = this.drop<{ boar: Img; glow: Img }>(s);
    pics?.boar.destroy();
    pics?.glow.destroy();
  }

  // ——— Tyr ———
  oathOn(): void {
    this.v.peel().setTint(0x8a8a8a);
    const p = this.v.peelPos();
    this.v.quip(p.x, p.y - 120, 'THE HAND IS GIVEN', '#ff9a7a', 34);
  }

  oathSworn(): void {
    this.v.peel().clearTint();
    this.v.flash(0xff6a4a, 160);
    this.v.shout('×3!', 0xff6a4a, 130);
  }

  oathStep(sworn: boolean): void {
    const p = this.v.peelPos();
    if (sworn && crand() < 0.3) this.fx.trail(p.x, p.y, 0xff6a4a);
  }

  oathOff(): void {
    this.v.peel().clearTint();
  }

  // ——— Heimdall ———
  gjallarhorn(): void {
    this.sfx('gjallarhorn');
    this.title('GJALLARHORN!', 0xffe680, 104);
    const hornImg = this.v.img('g_horn', W / 2, 220, 0.1);
    this.sc.tweens.add({ targets: hornImg, scale: 1.1, duration: 300, ease: 'Back.Out' });
    this.sc.tweens.add({ targets: hornImg, alpha: 0, delay: 1200, duration: 400, onComplete: () => hornImg.destroy() });
    for (let i = 0; i < 3; i++) this.sc.time.delayedCall(i * 150, () => this.fx.ring(W / 2, 260, 0xffe680, 2 + i, 0.6));
    this.v.shake(500, 0.012);
  }

  hornWard(f: FootState, n: number): void {
    this.v.quip(f.x, f.cy - 120, `HORN WARD ${n}/3`, '#ffe680', 32);
  }

  watchman(p: PizzaState): void {
    this.fx.ring(p.x, p.surfaceY, 0xffe680, 1.1, 0.4);
  }

  // ——— Baldur ———
  radiance(s: Blessed): void {
    this.sfx('radiance');
    this.title('RADIANCE!', 0xfff2a0, 120);
    const pillar = this.sc.add.graphics().setBlendMode(ADD);
    this.v.layers.fx.add(pillar);
    this.keep(s, { pillar });
  }

  radianceStep(s: Blessed): void {
    const pillar = this.got<{ pillar: G }>(s)?.pillar;
    if (!pillar) return;
    const t = s.t;
    pillar.clear();
    const a = Math.min(1, t * 2) * (t > 9 ? 10 - t : 1);
    for (const p of s.pies) {
      // a pillar of light over every pizza
      for (const [w, al] of [[p.radius * 2.2, 0.1], [p.radius * 1.4, 0.16], [p.radius * 0.6, 0.22]] as const) {
        pillar.fillStyle(0xfff2a0, al * a);
        pillar.fillRect(p.x - w / 2, 0, w, p.surfaceY + 20);
      }
      if (crand() < 0.08) this.fx.glint(p.x + (crand() - 0.5) * p.radius, crand() * p.surfaceY);
    }
  }

  radianceEnd(s: Blessed): void {
    this.drop<{ pillar: G }>(s)?.pillar.destroy();
  }

  radiant(f: FootState): void {
    this.v.quip(f.x, f.cy - 120, 'RADIANT!', '#fff2a0', 34);
  }

  // ——— Hel ———
  halfDeath(): void {
    this.sfx('halfdeath');
    this.title('HALF-DEATH!', 0xa8f0d8, 110);
    const grey = this.sc.add.rectangle(W * 0.75, H / 2, W / 2, H, 0x8a8a8a).setBlendMode(Phaser.BlendModes.MULTIPLY).setAlpha(0);
    this.v.layers.fx.add(grey);
    const line = this.sc.add.rectangle(W / 2, H / 2, 8, H, 0xa8f0d8).setBlendMode(ADD).setAlpha(0);
    this.v.layers.fx.add(line);
    this.sc.tweens.add({ targets: [grey, line], alpha: 0.8, duration: 250, yoyo: true, hold: 1100, onComplete: () => (grey.destroy(), line.destroy()) });
  }

  halved(f: FootState): void {
    footPic(f).flash(0xa8f0d8, 200);
    this.fx.propBurst(f.cx, f.cy, 0xa8f0d8, 0.8);
    this.v.quip(f.x, f.cy - 110, 'HALF!', '#a8f0d8', 30);
  }

  // ——— Njord ———
  seaWind(s: Timed): void {
    this.sfx('seawind');
    this.title('SEA WIND!', 0x5fd8ff, 110);
    const wind = this.sc.add.graphics();
    this.v.layers.fx.add(wind);
    const gusts = Array.from({ length: 40 }, () => ({ x: crand() * W, y: crand() * H, v: 900 + crand() * 700 }));
    this.keep(s, { wind, gusts });
  }

  seaWindStep(s: Timed, dt: number): void {
    const pics = this.got<{ wind: G; gusts: { x: number; y: number; v: number }[] }>(s);
    if (!pics) return;
    const { wind, gusts } = pics;
    const t = s.t;
    wind.clear();
    const a = Math.min(1, t * 2) * (t > 7 ? 8 - t : 1);
    wind.lineStyle(3, 0xe8f8ff, 0.5 * a);
    for (const g of gusts) {
      g.x += g.v * dt;
      if (g.x > W + 100) {
        g.x = -100;
        g.y = crand() * H;
      }
      wind.lineBetween(g.x, g.y, g.x - 90, g.y + Math.sin(t * 4 + g.y) * 6);
    }
  }

  seaWindEnd(s: Timed): void {
    this.drop<{ wind: G }>(s)?.wind.destroy();
  }

  // ——— Skadi ———
  frozenHit(): void {
    this.sfx('freeze', 0.5);
  }

  // ——— Idun ———
  apples(first: boolean): void {
    this.sfx('apples');
    this.title(first ? 'GOLDEN APPLES!' : 'THE TREE IS BARE', 0xffd23f, first ? 104 : 80);
  }

  apple(ap: Flier): void {
    const dx = (crand() - 0.5) * 40;
    this.keep(ap, { img: this.v.img('g_apple', ap.x + dx, ap.y, 0.6), dx });
  }

  appleAt(ap: Flier): void {
    const pics = this.got<{ img: Img; dx: number }>(ap);
    pics?.img.setPosition(ap.x + pics.dx, ap.y).setAngle(ap.angle);
  }

  appleLanded(ap: Flier, p: PizzaState): void {
    this.fx.glint(p.x, p.surfaceY - 40, 6);
    const img = this.drop<{ img: Img }>(ap)?.img;
    if (img) this.sc.tweens.add({ targets: img, alpha: 0, scale: 0.9, duration: 400, onComplete: () => img.destroy() });
  }

  // ——— Bragi ———
  sagaStep(): void {
    const p = this.v.peelPos();
    // music notes drift off the peel
    if (crand() < 0.15) this.v.quip(p.x + (crand() - 0.5) * 80, p.y - 80, crand() < 0.5 ? '♪' : '♫', '#ffd8a0', 30);
  }

  verse(n: number): void {
    this.sfx('verse', 0.6);
    const p = this.v.peelPos();
    this.v.quip(p.x, p.y - 120, `VERSE ${n}!`, '#ffd8a0', 30);
  }

  // ——— the God Peel ———
  divineFeast(): void {
    audio.sfx('sfx_divinefeast', { volume: 1 });
    audio.duck(0.3, 200);
    this.sc.time.delayedCall(2400, () => audio.duck(1, 800));
    this.title('DIVINE FEAST!', GOLD, 120);
    // a great golden peel sweeps down from the heavens
    const big = this.sc.add.image(W / 2, -500, 'peel').setOrigin(0.5, 100 / 360).setScale(3.2).setAngle(0);
    this.v.layers.fx.add(big);
    this.sc.tweens.add({ targets: big, y: TABLE_Y - 220, duration: 360, ease: 'Quad.In', onComplete: () => this.sc.tweens.add({ targets: big, alpha: 0, scale: 3.6, duration: 500, onComplete: () => big.destroy() }) });
  }

  feastStrike(): void {
    this.v.shake(600, 0.016);
    this.v.rumble(1, 500);
    for (let i = 0; i < 4; i++) this.sc.time.delayedCall(i * 90, () => this.fx.ring(W / 2, TABLE_Y - 100, GOLD, 2.5 + i, 0.5));
  }

  feastHeal(pies: readonly PizzaState[]): void {
    for (const p of pies) this.fx.healBurst(p.x, p.surfaceY);
  }

  /** The God Peel in play: a slowly turning halo over the peel, and a golden ember trail. */
  halo(t: number): void {
    let g = this.haloG;
    if (!g || !g.active) {
      g = this.sc.add.graphics().setBlendMode(ADD);
      this.v.layers.cursor.add(g);
      this.haloG = g;
    }
    const p = this.v.peelPos();
    const peel = this.v.peel();
    const s = peel.scale / 0.62;
    g.clear();
    // the halo sits above the head; it turns slowly, so its bright arc travels round it
    const hx = p.x + Math.sin(peel.rotation) * 70 * s;
    const hy = p.y - Math.cos(peel.rotation) * 70 * s;
    g.lineStyle(10 * s, 0xffe27a, 0.35);
    g.strokeEllipse(hx, hy, 96 * s, 24 * s);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + t * 0.8;
      const bright = 0.3 + 0.7 * Math.max(0, Math.cos(a - t * 0.8 * 3));
      g.fillStyle(0xfff6c0, bright);
      g.fillCircle(hx + Math.cos(a) * 48 * s, hy + Math.sin(a) * 12 * s, 2.6 * s);
    }
    const last = this.haloLast;
    if (last && Math.hypot(p.x - last.x, p.y - last.y) > 14) {
      this.fx.trail(p.x, p.y, GOLD);
      if (crand() < 0.5) this.fx.glint(p.x + (crand() - 0.5) * 40, p.y + (crand() - 0.5) * 40);
    }
    this.haloLast = { x: p.x, y: p.y };
  }

  haloOff(): void {
    this.haloG?.clear();
  }
}
