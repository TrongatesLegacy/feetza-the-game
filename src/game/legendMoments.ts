// The Legendary toppings' moments in a wave: when a Legendary topping procs, its card's art pays off at screen level.
// The core says a proc went off (look.procFired, src/core/build.ts, just before its actions run); this view decides
// how it shows and decides nothing else: no gameplay reads it, it draws no gameplay random number and no cosmetic one
// (its little variations come from a counter), and it waits on nothing a run depends on.
//
// - The full moment: the edges of the screen glow in its colour (a big one dims the table a moment first, as its card's
//   world goes dark), its card's art drops in from the top of the screen as a framed banner on a gold frame with its
//   name on a plaque, a glow blooming behind it, settles with a little swing, a shine passing over it, holds, and lifts
//   away; its own flourish plays round it (Total Eclipse: the dark and the corona; Pizzapocalypse: burning pizzas
//   streaking down; Thunder Peel: a bolt striking the banner) and its own sound. About 1.4-1.9 s, by its size.
// - Where: top centre, between the score and the tips, over the feet's legs (where they come in), never over the
//   table, the HUD or a window; in a boss fight smaller (62%), at the top right under the tips (clear of the boss's
//   bar and its move's caption), quieter, with no dim or shake. Nothing here takes input: smacks go through it.
// - Again soon: a Legendary's full moment comes back only after its `again` seconds (and every wave starts afresh);
//   until then a proc plays the light repeat: a medallion of its card's art dips in at the top edge, its edges glow
//   faintly and its sound plays quietly, at most every `light` seconds (else nothing).
// - Several at once: one banner at a time; another Legendary's proc while one shows plays its light repeat (its
//   medallion beside the banner; in a boss fight no medallion then, the boss's targets are under there), and one
//   medallion at a time.
// - Reduced motion: the banner and the medallion fade in and out where they rest (no drop, swing, shine, flourish
//   or shake), the glow at half. Off under ?sim (the balance sim's page), and while a window is up or out of a wave.
// - Cheap: each owned Legendary's banner and medallion are made once a run from its card's still (src/game/cardArt.ts),
//   as the wave starts after the shop, a step per idle moment (the banner drawn, its texture, the medallion: each a
//   few ms), into textures of their own (let go with the scene); a moment is a few images and tweens. Until its
//   banner is ready a proc plays the light repeat (without the medallion until that's ready too).
//
// Adding a Legendary's moment: give it a MOMENTS entry (its size, how soon it comes back, its sound, its flourish,
// its words), its colours in LEGEND_LOOK (src/game/legendary.ts), its sound built with scripts/real-sfx/build.py
// (batch 10's recipes: the moment's sting) and credited, and look at it in a wave with F.legendMoment('<id>') (?dev).
// A flourish is a function here: reuse one or add its own, kept to a handful of images.

import Phaser from 'phaser';
import { H, W } from '../config';
import { focusCrop, frameOf, stripCrop } from '../art/scene/card';
import { makeCanvas, roundRect } from '../art/util';
import { audio } from '../systems/audio';
import { save } from '../systems/save';
import { UPGRADE_BY_ID } from '../content/toppingData';
import { Rarity } from '../data/rarity';
import { cardArt, cardScene } from './cardArt';
import { legendLook, type LegendLook } from './legendary';

/** How a moment's flourish is drawn (each its own function below). */
type Flourish = 'eclipse' | 'meteors' | 'bolt' | 'none';

export interface LegendMoment {
  /** Big: a rare proc that hits the whole field (a dim first, a bigger banner, a little shake). Mid: every several
   *  seconds. Small: it can go off every second (its full moment rare, its repeat light). */
  size: 'big' | 'mid' | 'small';
  /** Seconds before its full moment plays again (0: every proc); between, the light repeat. */
  again: number;
  /** Seconds between its light repeats (procs between play nothing). */
  light: number;
  /** Its sound (scripts/real-sfx/build.py batch 10), its volume, and its volume on a light repeat. */
  sfx: string;
  vol: number;
  lightVol: number;
  flourish: Flourish;
  /** A word or two over its name on the plaque. */
  call: string;
}

/** The Legendary toppings with a moment (the pilot's three: a rare big one, a medium one and a frequent one). */
export const MOMENTS: Record<string, LegendMoment> = {
  // every 15 s (12.5 s at level 2): every proc is a full moment
  eclipse: {
    size: 'big', again: 0, light: 0,
    sfx: 'sfx_legendmoment_eclipse', vol: 0.9, lightVol: 0.4,
    flourish: 'eclipse', call: 'TOTALITY!',
  },
  // every 8 s (6.7 s): a full moment every other proc, the light repeat between
  apocalypse: {
    size: 'mid', again: 15, light: 4,
    sfx: 'sfx_legendmoment_apocalypse', vol: 0.8, lightVol: 0.4,
    flourish: 'meteors', call: 'INCOMING!',
  },
  // a quarter of smacks (about one a second): a full moment as the wave opens, then about every 45 s; light between
  mjolnir: {
    size: 'small', again: 45, light: 6,
    sfx: 'sfx_legendmoment_mjolnir', vol: 0.85, lightVol: 0.42,
    flourish: 'bolt', call: 'WORTHY!',
  },
};

/** A Legendary topping without a moment of its own yet (the dev hook only): gold, no sound, no flourish. */
const PLAIN: LegendMoment = {
  size: 'mid', again: 0, light: 0,
  sfx: '', vol: 0, lightVol: 0,
  flourish: 'none', call: 'LEGENDARY!',
};

const ADD = Phaser.BlendModes.ADD;
const INK = '#2a1810';
const FONT = '"Lilita One", "Fredoka", system-ui, sans-serif';
/** The banner's texture: its art box and its plaque (game px, drawn 1:1). */
const BW = 640;
const BH = 276;
const ART = { x: 20, y: 16, w: 600, h: 200 };
/** The medallion's texture. */
const MD = 150;
/** How long a full moment runs (ms), by size; the light repeat. */
const LEN = { big: 1900, mid: 1600, small: 1400 } as const;
const LIGHT_LEN = 700;
/** A boss fight's banner, and the medallion's size (the boss fight's smaller). */
const BOSS_K = 0.62;
const MEDAL_K = 1.1;
const MEDAL_BOSS_K = 0.85;

type Logged = 'banner' | 'upload' | 'medal' | 'full' | 'light';
/** Dev (F.legendMoments): moments off (to compare a wave's frame times with and without them), and what each step of
 *  making a banner and each moment's start took (ms). */
export const momentDev = { off: false, log: [] as { id: string; what: Logged; ms: number }[] };
const logged = (id: string, what: Logged, t0: number) => {
  const ms = +(performance.now() - t0).toFixed(2); // real-time: a dev budget
  if (momentDev.log.length < 400) momentDev.log.push({ id, what, ms });
};

/** An idle moment (a frame's leftover time; a tick later where the browser has no idle callback). */
const idle = (): Promise<void> =>
  new Promise((r) =>
    typeof requestIdleCallback === 'function'
      ? requestIdleCallback(() => r(), { timeout: 600 })
      : setTimeout(
          // visual-only: a step of making a moment's banner
          r,
          0,
        ),
  );

const calmNow = (): boolean =>
  !!save.settings.reducedMotion ||
  (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
const SIM = typeof location !== 'undefined' && new URLSearchParams(location.search).has('sim');

export interface MomentHost {
  sc: Phaser.Scene;
  /** The moments' own layer: over the feet and their effects, under the cursor peel. */
  layer: Phaser.GameObjects.Container;
  /** The game's clock (s): cooldowns run in game time (they stop in a pause). */
  now(): number;
  /** In a wave (not the shop, not over) with no window up. */
  live(): boolean;
  bossFight(): boolean;
  shake(ms: number, k: number): void;
}

/** Each moment's keys: its banner and its medallion. */
const bannerKey = (id: string) => `lm_banner_${id}`;
const medalKey = (id: string) => `lm_medal_${id}`;

export class LegendMoments {
  private h: MomentHost;
  /** When each one's full moment, and its light repeat, last played (game s). */
  private lastFull = new Map<string, number>();
  private lastLight = new Map<string, number>();
  /** The banner showing now (one at a time), and the medallion. */
  private banner: Phaser.GameObjects.GameObject[] | null = null;
  private medal = false;
  /** Banners being made, and made (their textures). */
  private making = new Set<string>();
  /** A counter for the little variations (no random draws here). */
  private n = 0;
  /** The scene has shut down: a banner still being made is dropped. */
  private dead = false;

  constructor(h: MomentHost) {
    this.h = h;
    const sc = h.sc;
    if (!sc.textures.exists('lm_edge')) sc.textures.addCanvas('lm_edge', edgeGlow());
    // (the banners and medallions are the run's: let them go with the scene, made again for the next run's toppings)
    sc.events.once('shutdown', () => {
      this.dead = true;
      for (const k of sc.textures.getTextureKeys()) {
        if (k.startsWith('lm_banner_') || k.startsWith('lm_medal_')) sc.textures.remove(k);
      }
    });
  }

  /** As a wave starts: every moment comes back fresh, and the owned Legendaries' banners are made (in idle time). */
  waveStart(owned: readonly string[]): void {
    this.lastFull.clear();
    this.lastLight.clear();
    if (SIM || momentDev.off) return;
    const ids = owned.filter((id) => MOMENTS[id]);
    if (ids.length) audio.preload(this.h.sc, ids.map((id) => MOMENTS[id].sfx));
    for (const id of ids) void this.prepare(id);
  }

  /** A topping's proc went off (look.procFired): a Legendary with a moment plays it, full or light. */
  proc(id: string): void {
    const m = MOMENTS[id];
    if (!m || SIM || momentDev.off || !this.h.live()) return;
    const t0 = performance.now(); // real-time: a dev budget
    const now = this.h.now();
    const last = this.lastFull.get(id);
    if (!this.banner && this.ready(id) && (last === undefined || now - last >= m.again)) {
      this.lastFull.set(id, now);
      this.lastLight.set(id, now);
      this.full(id, m);
      logged(id, 'full', t0);
      return;
    }
    if (!this.ready(id)) void this.prepare(id);
    const lastL = this.lastLight.get(id);
    if (lastL !== undefined && now - lastL < m.light) return;
    this.lastLight.set(id, now);
    this.light(id, m);
    logged(id, 'light', t0);
  }

  /** Dev (F.legendMoment): any Legendary topping's moment now, full or light, whatever its cooldown (one with no
   *  moment yet plays in gold, silent). */
  async dev(id: string, light = false): Promise<string> {
    const u = UPGRADE_BY_ID[id];
    if (!u || u.rarity !== Rarity.Legendary) return `${id}: not a Legendary topping`;
    if (!cardScene(id)) return `${id}: no card art`;
    await this.prepare(id);
    if (!this.ready(id)) return `${id}: its art isn't ready`;
    const m = MOMENTS[id] ?? PLAIN;
    if (light) this.light(id, m);
    else {
      this.endBanner();
      this.full(id, m);
    }
    const own = MOMENTS[id] ? '' : ' (no moment of its own yet: gold, silent)';
    return `${id}: ${light ? 'light repeat' : 'full moment'}${own}`;
  }

  private ready(id: string): boolean {
    return this.h.sc.textures.exists(bannerKey(id));
  }

  /** Make its banner and medallion from its card's still (once a scene), a step per idle moment: the banner drawn,
   *  its texture made, the medallion (each a few ms; the GPU's copy of the card's still comes due in the first). */
  private prepare(id: string): Promise<void> {
    const sc = this.h.sc;
    const has = (key: string) => sc.textures.exists(key);
    const done = this.ready(id) && has(medalKey(id));
    if (done || this.making.has(id) || !cardScene(id) || this.dead) return Promise.resolve();
    this.making.add(id);
    return (async () => {
      const art = await cardArt(id);
      if (!art) return;
      const look = legendLook(id);
      if (!this.ready(id)) {
        await idle();
        if (this.dead) return;
        let t0 = performance.now(); // real-time: a dev budget
        const call = (MOMENTS[id] ?? PLAIN).call;
        const banner = bannerArt(art.spec, art.still(), UPGRADE_BY_ID[id]?.name ?? id, call, look);
        logged(id, 'banner', t0);
        await idle();
        if (this.dead) return;
        t0 = performance.now(); // real-time: a dev budget
        if (!this.ready(id)) sc.textures.addCanvas(bannerKey(id), banner);
        logged(id, 'upload', t0);
      }
      await idle();
      if (this.dead || has(medalKey(id))) return;
      const t0 = performance.now(); // real-time: a dev budget
      sc.textures.addCanvas(medalKey(id), medallion(art.spec, art.still(), look));
      logged(id, 'medal', t0);
    })()
      .catch((e) => {
        if (import.meta.env?.DEV) console.warn(`[moments] ${id}: its banner failed`, e);
      })
      .finally(() => this.making.delete(id));
  }

  private endBanner(): void {
    for (const o of this.banner ?? []) o.destroy();
    this.banner = null;
  }

  // ——————————————— the full moment ———————————————

  private full(id: string, m: LegendMoment): void {
    const { sc, layer } = this.h;
    const look = legendLook(id);
    const boss = this.h.bossFight();
    const calm = calmNow();
    const len = LEN[m.size];
    const k = boss ? BOSS_K : m.size === 'big' ? 1.08 : 1;
    // where it rests: top centre; in a boss fight under the tips at the top right, clear of the boss's bar and its
    // move's caption (fitted to the bar's width: src/ui/ui.ts fitBossMove)
    const cx = boss ? W - 16 - (BW * k) / 2 : W / 2;
    const top = boss ? 124 : 4;
    const made: Phaser.GameObjects.GameObject[] = [];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => (layer.add(o), made.push(o), o);
    this.banner = made;
    this.n++;

    if (m.sfx) audio.sfx(m.sfx, { volume: m.vol * (boss ? 0.7 : 1), throttle: 200 });

    // the edges of the screen glow in its colour
    const edge = add(edgeImage(sc, look));
    const edgeA = (calm ? 0.5 : 1) * (m.size === 'big' ? 0.55 : m.size === 'mid' ? 0.45 : 0.38) * (boss ? 0.7 : 1);
    sc.tweens.add({ targets: edge, alpha: edgeA, duration: 200, ease: 'Quad.Out' });
    sc.tweens.add({ targets: edge, alpha: 0, delay: 260, duration: len * 0.55, ease: 'Quad.In' });

    // a big one's world goes dark a moment first (not in a boss fight, not with reduced motion)
    if (m.size === 'big' && !boss && !calm) {
      const dim = add(sc.add.rectangle(W / 2, H / 2, W, H, 0x120626).setAlpha(0));
      layer.sendToBack(dim);
      sc.tweens.add({ targets: dim, alpha: 0.32, duration: 280, ease: 'Quad.Out' });
      sc.tweens.add({ targets: dim, alpha: 0, delay: len * 0.5, duration: len * 0.4, ease: 'Quad.In' });
      this.h.shake(220, 0.004);
    }

    // the glow blooming behind the banner
    const restY = top + (ART.y + ART.h / 2) * k;
    const bloom = add(sc.add.image(cx, restY, 'glow').setTint(look.col2).setBlendMode(ADD));
    bloom.setAlpha(0).setScale(0.5 * k);
    sc.tweens.add({
      targets: bloom, alpha: calm ? 0.35 : 0.7, scaleX: 3.6 * k, scaleY: 1.9 * k,
      delay: calm ? 0 : 200, duration: 320, ease: 'Quad.Out',
    });
    sc.tweens.add({ targets: bloom, alpha: 0, delay: len * 0.55, duration: len * 0.35 });

    // its flourish, under the banner
    if (!calm) this.flourish(m.flourish, look, cx, top, k, add, () => this.banner === made);
    // the banner: drops in from above, settles with a little swing round its top, holds, lifts away
    const b = add(sc.add.image(cx, top, bannerKey(id)).setOrigin(0.5, 0).setScale(k));
    const swing = this.n % 2 ? 1 : -1;
    if (calm) {
      b.setAlpha(0);
      sc.tweens.add({ targets: b, alpha: 1, duration: 220 });
      sc.tweens.add({ targets: b, alpha: 0, delay: len - 320, duration: 300, onComplete: () => this.done(made) });
    } else {
      b.setY(top - BH * k - 20).setAngle(-3 * swing);
      sc.tweens.add({ targets: b, y: top, duration: 300, ease: 'Back.Out' });
      sc.tweens.chain({
        targets: b,
        tweens: [
          { angle: 2.2 * swing, duration: 260, ease: 'Sine.Out' },
          { angle: -0.9 * swing, duration: 300, ease: 'Sine.InOut' },
          { angle: 0, duration: 320, ease: 'Sine.InOut' },
        ],
      });
      // a slow push in while it holds
      sc.tweens.add({ targets: b, scale: k * 1.025, delay: 300, duration: len - 600, ease: 'Sine.Out' });
      sc.tweens.add({
        targets: b, y: top - BH * k - 30, alpha: 0.4, delay: len - 280, duration: 260, ease: 'Quad.In',
        onComplete: () => this.done(made),
      });
      // a shine across it as it lands (WebGL only)
      b.preFX?.addShine(1.3, 0.35, 4, false);
    }
  }

  /** A banner's pieces done: gone, and the next can come. */
  private done(made: Phaser.GameObjects.GameObject[]): void {
    for (const o of made) o.destroy();
    if (this.banner === made) this.banner = null;
  }

  // ——————————————— its flourish ———————————————

  private flourish(
    f: Flourish,
    look: LegendLook,
    cx: number,
    top: number,
    k: number,
    add: <T extends Phaser.GameObjects.GameObject>(o: T) => T,
    showing: () => boolean,
  ): void {
    const { sc } = this.h;
    const bx = cx;
    const by = top + (ART.y + ART.h / 2) * k;
    switch (f) {
      case 'eclipse': {
        // the corona: a ring of white fire opening round the banner as it lands, and a second, slower
        for (const [i, s] of [[0, 3.2], [1, 4.4]] as const) {
          const r = add(sc.add.image(bx, by, 'ring').setTint(i ? look.col : 0xffffff).setBlendMode(ADD));
          r.setScale(0.4 * k, 0.24 * k).setAlpha(0);
          sc.tweens.add({
            targets: r, alpha: { from: 0.9, to: 0 }, scaleX: s * k, scaleY: s * 0.5 * k,
            delay: 280 + i * 160, duration: 700 + i * 300, ease: 'Quad.Out',
          });
        }
        // and stars coming out along the top
        for (let i = 0; i < 7; i++) {
          const x = bx + (i - 3) * 120 * k + ((i * 37) % 50) - 25;
          const y = top + (30 + ((i * 53) % 120)) * k;
          const st = add(sc.add.image(x, y, 'star').setTint(look.col2).setBlendMode(ADD).setScale(0).setAlpha(0.9));
          sc.tweens.add({
            targets: st, scale: (0.22 + (i % 3) * 0.08) * k, angle: 90,
            delay: 320 + i * 70, duration: 380, yoyo: true, hold: 300, ease: 'Sine.InOut',
          });
        }
        break;
      }
      case 'meteors': {
        // burning pizzas streaking down past the banner, each its fire behind it
        for (let i = 0; i < 5; i++) {
          const side = i % 2 ? 1 : -1;
          const x0 = bx + side * (360 + i * 60) * k;
          const y0 = -60 - i * 20;
          const dx = -side * 30 - 120;
          const d = 520 + i * 60;
          const st = add(sc.add.image(x0, y0, 'afx_streak').setTint(look.col).setBlendMode(ADD).setAlpha(0.85));
          st.setScale(0.9 * k, 0.45 * k);
          st.setRotation(Math.atan2(260, dx) + Math.PI);
          const ball = add(sc.add.image(x0, y0, 'glow').setTint(0xfff0c0).setBlendMode(ADD).setScale(0.35 * k));
          sc.tweens.add({
            targets: [st, ball], x: x0 + dx, y: y0 + 260 * k + i * 30, alpha: 0,
            delay: 120 + i * 110, duration: d, ease: 'Quad.In',
          });
        }
        if (!this.h.bossFight()) this.h.shake(120, 0.0025);
        break;
      }
      case 'bolt': {
        // the bolt down one side of the banner as it lands, and down its other side
        for (const [at, side] of [[240, 1], [430, -1]] as const) {
          sc.time.delayedCall(at, () => {
            if (!sc.sys?.isActive() || !showing()) return;
            const s = side * (this.n % 2 ? 1 : -1);
            // (out of the top of the screen and down the banner's side, crackling along its frame)
            const edgeX = bx + s * (BW / 2 - ART.x + 4) * k;
            const bolt = add(boltGraphic(sc, edgeX + s * 30 * k, -20, edgeX, top + (ART.y + ART.h) * k, s));
            sc.tweens.add({ targets: bolt, alpha: 0, duration: 240, ease: 'Quad.In' });
            const fl = add(sc.add.image(edgeX, top + (ART.y + ART.h / 2) * k, 'glow').setTint(0xe8f8ff).setBlendMode(ADD));
            fl.setAlpha(0.9).setScale(1.1 * k);
            sc.tweens.add({ targets: fl, alpha: 0, duration: 260, ease: 'Quad.Out' });
          });
        }
        break;
      }
      case 'none':
        break;
    }
  }

  // ——————————————— the light repeat ———————————————

  private light(id: string, m: LegendMoment): void {
    const { sc, layer } = this.h;
    const look = legendLook(id);
    const boss = this.h.bossFight();
    const calm = calmNow();
    if (m.sfx) audio.sfx(m.sfx, { volume: m.lightVol * (boss ? 0.7 : 1), throttle: 200 });
    // its edges glow faintly
    const edge = edgeImage(sc, look);
    layer.add(edge);
    sc.tweens.add({
      targets: edge, alpha: (calm ? 0.12 : 0.22) * (boss ? 0.7 : 1),
      duration: 140, yoyo: true, hold: 120, ease: 'Quad.Out',
      onComplete: () => edge.destroy(),
    });
    // the medallion dips in at the top edge (one at a time; none until its art is ready)
    // (in a boss fight, none while a banner shows: the boss's own targets are under there)
    if (this.medal || !sc.textures.exists(medalKey(id)) || (boss && this.banner)) return;
    this.medal = true;
    const k = boss ? MEDAL_BOSS_K : MEDAL_K;
    // (top centre, or beside a banner that's showing, even a big one; in a boss fight at the top right under the tips)
    const x = boss ? W - 16 - (MD * k) / 2 : this.banner ? W / 2 + BW * 0.54 + 24 + (MD * k) / 2 : W / 2;
    const y = boss ? 124 + (MD * k) / 2 : 4 + (MD * k) / 2;
    const md = sc.add.image(x, calm ? y : -MD, medalKey(id)).setScale(k);
    layer.add(md);
    const end = () => {
      md.destroy();
      this.medal = false;
    };
    if (calm) {
      md.setAlpha(0);
      sc.tweens.add({ targets: md, alpha: 1, duration: 160, yoyo: true, hold: LIGHT_LEN - 320, onComplete: end });
      return;
    }
    md.setAngle(this.n++ % 2 ? 8 : -8);
    sc.tweens.add({ targets: md, y, angle: 0, duration: 220, ease: 'Back.Out' });
    sc.tweens.add({ targets: md, y: -MD, delay: LIGHT_LEN - 220, duration: 200, ease: 'Quad.In', onComplete: end });
  }
}

// ——————————————— the pictures ———————————————

/** Its zigzag, across the bolt (a fixed one: no random draws here), flipped by `side`. */
const JAG = [0, 0.7, -0.4, 0.9, -0.6, 0.35, -0.8, 0.5, -0.25, 0];

/** A bolt of lightning from (x0, y0) to (x1, y1): a cyan glow, a pale core, a white heart, added. */
function boltGraphic(sc: Phaser.Scene, x0: number, y0: number, x1: number, y1: number, side: number) {
  const g = sc.add.graphics().setBlendMode(ADD);
  const n = JAG.length - 1;
  const pts = JAG.map((j, i) => [x0 + ((x1 - x0) * i) / n + j * 34 * side, y0 + ((y1 - y0) * i) / n] as const);
  for (const [w, c, a] of [[14, 0x4cc9f0, 0.35], [6, 0xbff4ff, 0.9], [2, 0xffffff, 1]] as const) {
    g.lineStyle(w, c, a);
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
    g.strokePath();
  }
  return g;
}

/** The screen's edge glow, in a moment's colour (faded in from nothing). */
const edgeImage = (sc: Phaser.Scene, look: LegendLook) =>
  sc.add.image(W / 2, H / 2, 'lm_edge').setDisplaySize(W, H).setTint(look.col).setBlendMode(ADD).setAlpha(0);

/** The edges of the screen, white fading to nothing in the middle (tinted with a moment's colour, added). */
function edgeGlow(): HTMLCanvasElement {
  const [c, x] = makeCanvas(256, 144);
  // (drawn in a square squashed to the screen's shape: the gradient's circle with it, so its centre is the square's)
  const g = x.createRadialGradient(128, 128, 40, 128, 128, 150);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.6, 'rgba(255,255,255,0)');
  g.addColorStop(0.88, 'rgba(255,255,255,0.3)');
  g.addColorStop(1, 'rgba(255,255,255,0.85)');
  x.setTransform(1, 0, 0, 144 / 256, 0, 0);
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  return c;
}

/** The gold of the frames: a bevel from a bright top to a deep bottom. */
function gold(x: CanvasRenderingContext2D, y0: number, y1: number): CanvasGradient {
  const g = x.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#fff4c0');
  g.addColorStop(0.3, '#f2c24a');
  g.addColorStop(0.62, '#b07a1e');
  g.addColorStop(1, '#5a3a0a');
  return g;
}

/** A moment's banner: its card's art across (the focus, widened as a strip shows it) in a gold frame, a plaque under
 *  it with its call and its name. */
type Spec = Parameters<typeof stripCrop>[0];

function bannerArt(spec: Spec, still: HTMLCanvasElement, name: string, call: string, look: LegendLook) {
  const [c, x] = makeCanvas(BW, BH);
  const F = frameOf(spec);
  const res = still.width / F.w;
  const crop = stripCrop(spec, ART.w / ART.h);
  // its shadow, then the art, clipped round
  x.save();
  x.shadowColor = 'rgba(0,0,0,0.55)';
  x.shadowBlur = 18;
  x.shadowOffsetY = 8;
  x.fillStyle = INK;
  roundRect(x, ART.x - 8, ART.y - 8, ART.w + 16, ART.h + 16, 26);
  x.fill();
  x.restore();
  x.save();
  roundRect(x, ART.x, ART.y, ART.w, ART.h, 18);
  x.clip();
  x.drawImage(still, crop.x * res, crop.y * res, crop.w * res, crop.h * res, ART.x, ART.y, ART.w, ART.h);
  // a little darker at its foot, where the plaque sits, and its colour along the top
  const sh = x.createLinearGradient(0, ART.y, 0, ART.y + ART.h);
  sh.addColorStop(0, `${look.css}38`);
  sh.addColorStop(0.18, 'rgba(0,0,0,0)');
  sh.addColorStop(0.7, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(0,0,0,0.45)');
  x.fillStyle = sh;
  x.fillRect(ART.x, ART.y, ART.w, ART.h);
  x.restore();
  // the frame: ink, a gold bevel, its colour on the inside
  x.lineJoin = 'round';
  x.strokeStyle = INK;
  x.lineWidth = 10;
  roundRect(x, ART.x - 3, ART.y - 3, ART.w + 6, ART.h + 6, 21);
  x.stroke();
  x.strokeStyle = gold(x, ART.y - 6, ART.y + ART.h + 6);
  x.lineWidth = 6;
  roundRect(x, ART.x - 3, ART.y - 3, ART.w + 6, ART.h + 6, 21);
  x.stroke();
  x.strokeStyle = look.css2;
  x.globalAlpha = 0.8;
  x.lineWidth = 2;
  roundRect(x, ART.x + 1.5, ART.y + 1.5, ART.w - 3, ART.h - 3, 17);
  x.stroke();
  x.globalAlpha = 1;
  // gems at the frame's top corners, in its colour
  for (const gx of [ART.x + 4, ART.x + ART.w - 4]) gem(x, gx, ART.y + 4, 9, look);
  // the plaque: its call small over its name, on ink with a gold rim, over the art's foot
  const nameSize = 44;
  x.font = `${nameSize}px ${FONT}`;
  const tw = Math.min(ART.w - 60, x.measureText(name).width);
  const pw = tw + 84;
  const ph = 76;
  const px = BW / 2 - pw / 2;
  const py = ART.y + ART.h - 26;
  x.save();
  x.shadowColor = 'rgba(0,0,0,0.5)';
  x.shadowBlur = 10;
  x.shadowOffsetY = 5;
  x.fillStyle = INK;
  roundRect(x, px, py, pw, ph, 20);
  x.fill();
  x.restore();
  const pg = x.createLinearGradient(0, py, 0, py + ph);
  pg.addColorStop(0, '#4a2a16');
  pg.addColorStop(1, '#22120a');
  x.fillStyle = pg;
  roundRect(x, px + 4, py + 4, pw - 8, ph - 8, 16);
  x.fill();
  x.strokeStyle = gold(x, py, py + ph);
  x.lineWidth = 4;
  roundRect(x, px + 2, py + 2, pw - 4, ph - 4, 18);
  x.stroke();
  gem(x, px + 2, py + ph / 2, 8, look);
  gem(x, px + pw - 2, py + ph / 2, 8, look);
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  // its call
  x.font = `22px ${FONT}`;
  x.fillStyle = look.css;
  x.fillText(call, BW / 2, py + 27);
  // its name: gold, inked
  x.font = `${nameSize}px ${FONT}`;
  const ng = x.createLinearGradient(0, py + 30, 0, py + 68);
  ng.addColorStop(0, '#fffbe6');
  ng.addColorStop(0.5, '#ffd96a');
  ng.addColorStop(1, '#f0a020');
  x.lineWidth = 7;
  x.strokeStyle = INK;
  x.strokeText(name, BW / 2, py + 66, ART.w - 60);
  x.fillStyle = ng;
  x.fillText(name, BW / 2, py + 66, ART.w - 60);
  return c;
}

/** A moment's medallion (its light repeat): its card's focus in a round gold rim. */
function medallion(spec: Spec, still: HTMLCanvasElement, look: LegendLook): HTMLCanvasElement {
  const [c, x] = makeCanvas(MD, MD);
  const F = frameOf(spec);
  const res = still.width / F.w;
  const crop = focusCrop(spec, 1);
  const r = MD / 2 - 14;
  // a soft glow in its colour round it, so it reads small
  const glow = x.createRadialGradient(MD / 2, MD / 2, r, MD / 2, MD / 2, MD / 2);
  glow.addColorStop(0, `${look.css}cc`);
  glow.addColorStop(1, `${look.css}00`);
  x.fillStyle = glow;
  x.fillRect(0, 0, MD, MD);
  x.save();
  x.shadowColor = 'rgba(0,0,0,0.5)';
  x.shadowBlur = 10;
  x.shadowOffsetY = 4;
  x.fillStyle = INK;
  x.beginPath();
  x.arc(MD / 2, MD / 2, r + 5, 0, Math.PI * 2);
  x.fill();
  x.restore();
  x.save();
  x.beginPath();
  x.arc(MD / 2, MD / 2, r, 0, Math.PI * 2);
  x.clip();
  x.drawImage(still, crop.x * res, crop.y * res, crop.w * res, crop.h * res, MD / 2 - r, MD / 2 - r, r * 2, r * 2);
  x.restore();
  x.strokeStyle = gold(x, MD / 2 - r, MD / 2 + r);
  x.lineWidth = 6;
  x.beginPath();
  x.arc(MD / 2, MD / 2, r, 0, Math.PI * 2);
  x.stroke();
  x.strokeStyle = look.css2;
  x.globalAlpha = 0.8;
  x.lineWidth = 2;
  x.beginPath();
  x.arc(MD / 2, MD / 2, r - 4, 0, Math.PI * 2);
  x.stroke();
  x.globalAlpha = 1;
  gem(x, MD / 2, MD / 2 - r, 8, look);
  return c;
}

/** A little cut gem in a moment's colour (on its frame's corners and its plaque's ends). */
function gem(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, look: LegendLook): void {
  x.save();
  x.translate(cx, cy);
  x.rotate(Math.PI / 4);
  x.fillStyle = INK;
  x.fillRect(-r - 2, -r - 2, r * 2 + 4, r * 2 + 4);
  const g = x.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, look.css2);
  g.addColorStop(1, look.css);
  x.fillStyle = g;
  x.fillRect(-r, -r, r * 2, r * 2);
  x.restore();
}
