// The Legendary toppings' moments in a wave: when a Legendary topping procs, its card's art pays off at screen level.
// The core says a proc went off (look.procFired, src/core/build.ts, just before its actions run); this view decides
// how it shows and decides nothing else: no gameplay reads it, it draws no gameplay random number and no cosmetic one
// (its little variations come from a counter), and it waits on nothing a run depends on.
//
// - The full moment: the edges of the screen glow in its colour (a big one dims the table a moment first, as its card's
//   world goes dark), its card's art drops in from the top of the screen as a framed banner on a gold frame with its
//   name on a plaque, a glow blooming behind it, settles with a little swing, a shine passing over it, holds, and lifts
//   away; its own flourish plays round it (Total Eclipse: the dark and the corona; Pizzapocalypse: burning pizzas
//   streaking down; Thunder Peel: a bolt striking the banner; and so on, each its card's own: see MOMENTS) and its own
//   sound. About 1.4-1.9 s, by its size.
// - Where: top centre, between the score and the tips, over the feet's legs (where they come in), never over the
//   table, the HUD or a window; in a boss fight smaller (62%), at the top right under the tips (clear of the boss's
//   bar and its move's caption), quieter, with no dim or shake. Nothing here takes input: smacks go through it.
// - Again soon: a Legendary's full moment comes back only after its `again` seconds (and every wave starts afresh);
//   until then a proc plays the light repeat: a medallion of its card's art dips in at the top edge, its edges glow
//   faintly and its sound plays quietly, at most every `light` seconds (else nothing).
// - Several at once: one banner at a time; another Legendary's proc while one shows plays its light repeat (its
//   medallion beside the banner; in a boss fight no medallion then, the boss's targets are under there), and one
//   medallion at a time; a light repeat's sound waits out another moment's sound that's just started. A full moment
//   that comes due while another's banner shows waits for it to go (up to 2.5 s; the bigger one first) and plays then.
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
import { drawAfx } from '../art/abilityFxArt';
import { cardArt, cardScene } from './cardArt';
import { legendLook, type LegendLook } from './legendary';

/** How a moment's flourish is drawn (each its own function below). */
type Flourish =
  | 'eclipse' | 'meteors' | 'bolt'
  | 'sand' | 'void' | 'mirror' | 'frost' | 'wings' | 'breath' | 'nova' | 'avalanche'
  | 'none';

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

/** The Legendary toppings with a moment: the eleven that proc on the peel's bus (src/content/toppings/auto.ts), each
 *  sized by how often it goes off (the pilot's table in .claude/plans/topping-art.md). */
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
  // every 12 s (10 s): every proc; the hourglass's sand hangs in a shell round the banner, turning, and drops at once
  singularity: {
    size: 'big', again: 0, light: 0,
    sfx: 'sfx_legendmoment_singularity', vol: 0.9, lightVol: 0.4,
    flourish: 'sand', call: 'TIME STOPS!',
  },
  // every 14 s (11.7 s): every proc; streaks of light spiral into it, stretched thin, its disc's rings pulled in
  blackhole: {
    size: 'big', again: 0, light: 0,
    sfx: 'sfx_legendmoment_blackhole', vol: 0.9, lightVol: 0.4,
    flourish: 'void', call: 'NO ESCAPE!',
  },
  // every 10 s (8.3 s): a full moment every other proc; the giant's eyes open, frost breathes over it, icicles grow
  frostgiant: {
    size: 'mid', again: 18, light: 4,
    sfx: 'sfx_legendmoment_frostgiant', vol: 0.8, lightVol: 0.4,
    flourish: 'frost', call: 'IT WAKES!',
  },
  // 15% of kills (every 6-9 s, some close together): full at most every 15 s; the snowfield cracks, the powder pours
  doomsday: {
    size: 'mid', again: 15, light: 4,
    sfx: 'sfx_legendmoment_doomsday', vol: 0.8, lightVol: 0.4,
    flourish: 'avalanche', call: 'AVALANCHE!',
  },
  // every 5 s (4.2 s): a full moment every fourth proc, its medallion every other; a dragon's jet of fire across it
  dragon: {
    size: 'mid', again: 20, light: 9,
    sfx: 'sfx_legendmoment_dragon', vol: 0.75, lightVol: 0.35,
    flourish: 'breath', call: 'SCORCHED!',
  },
  // every 4 s (3.3 s): full as the wave opens, then about every 30 s, its medallion every other proc; one bolt
  // straight down out of a clear sky, its reflection under the banner and the strike hopping stone to stone
  zeus: {
    size: 'small', again: 30, light: 7,
    sfx: 'sfx_legendmoment_zeus', vol: 0.8, lightVol: 0.38,
    flourish: 'mirror', call: 'OUT OF THE BLUE!',
  },
  // half of kills (about every 3 s): full as the wave opens, then about every 40 s; wings of fire open either side
  phoenix: {
    size: 'small', again: 40, light: 6,
    sfx: 'sfx_legendmoment_phoenix', vol: 0.85, lightVol: 0.4,
    flourish: 'wings', call: 'FROM THE ASHES!',
  },
  // a quarter of kills (about every 5-6 s): full as the wave opens, then about every 30 s; the puffball's ring races
  // out flat under the banner and its spores fly
  supernova: {
    size: 'small', again: 30, light: 5,
    sfx: 'sfx_legendmoment_supernova', vol: 0.85, lightVol: 0.4,
    flourish: 'nova', call: 'GOING NOVA!',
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
/** A light repeat's sound waits this long (game s) after another moment's sound has started. */
const SOUND_GAP = 0.8;
/** How long (game s) a full moment that came due while another showed may stay waiting before a newer one due
 *  takes its place (it plays as the showing banner goes). */
const WAIT = 2.5;
const RANK = { big: 3, mid: 2, small: 1 } as const;
/** The stock textures the flourishes draw that the scene doesn't always have (made here if it hasn't). */
const AFX = ['afx_streak', 'afx_flake'] as const;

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
  /** When a moment's sound last started (game s). */
  private lastSound = -1e9;
  /** A full moment that came due while another's banner showed: it plays as that one goes (the biggest waiting; one
   *  waiting longer than WAIT seconds gives way to any newer one), so a rare big one isn't lost under a frequent
   *  one. */
  private next: { id: string; at: number } | null = null;

  constructor(h: MomentHost) {
    this.h = h;
    const sc = h.sc;
    if (!sc.textures.exists('lm_edge')) sc.textures.addCanvas('lm_edge', edgeGlow());
    // (the meter abilities draw these on demand: a run whose peel never has may not have them yet)
    for (const k of AFX) {
      const c = sc.textures.exists(k) ? null : drawAfx(k);
      if (c) sc.textures.addCanvas(k, c);
    }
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
    this.next = null;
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
    const due = last === undefined || now - last >= m.again;
    if (!this.banner && this.ready(id) && due) {
      this.lastFull.set(id, now);
      this.lastLight.set(id, now);
      this.full(id, m);
      logged(id, 'full', t0);
      return;
    }
    // (due while another's banner shows: its turn comes as that one goes, unless a bigger one's waiting)
    if (this.banner && due && this.ready(id)) {
      const w = this.next;
      if (!w || w.id === id || now - w.at > WAIT || RANK[m.size] > RANK[MOMENTS[w.id].size]) {
        if (w?.id !== id) this.next = { id, at: now };
        return;
      }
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
    this.next = null;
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

    if (m.sfx) {
      audio.sfx(m.sfx, { volume: m.vol * (boss ? 0.7 : 1), throttle: 200 });
      this.lastSound = this.h.now();
    }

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
    if (!calm) this.flourish(m.flourish, look, cx, top, k, add, () => this.banner === made, boss);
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
    if (this.banner !== made) return;
    this.banner = null;
    // the one waiting its turn, if it's still in time and the wave's still on
    // (no age check here: the banner's own length bounds the wait, and the game clock may run fast)
    const w = this.next;
    this.next = null;
    const now = this.h.now();
    if (!w || !this.h.live() || momentDev.off || !this.ready(w.id)) return;
    const t0 = performance.now(); // real-time: a dev budget
    this.lastFull.set(w.id, now);
    this.lastLight.set(w.id, now);
    this.full(w.id, MOMENTS[w.id]);
    logged(w.id, 'full', t0);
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
    boss: boolean,
  ): void {
    const { sc } = this.h;
    /** How far across a flourish reaches: in a boss fight a little narrower (the boss's bar and its move's caption
     *  are to the banner's left). */
    const wx = boss ? 0.7 : 1;
    /** Later in the moment, while its banner still shows (on the tweens' clock, so it keeps pace with them when
     *  they're slowed). */
    const later = (ms: number, f: () => void) =>
      sc.tweens.addCounter({
        from: 0, to: 1, duration: ms,
        onComplete: () => {
          if (sc.sys?.isActive() && showing()) f();
        },
      });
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
        if (!boss) this.h.shake(120, 0.0025);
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
      case 'sand': {
        // Singularity: the hourglass's sand gathers into a shell round the banner and hangs there, slowly turning
        // (time stopped), then the whole shell drops at once and its dust bursts up from under the banner
        const grains: Phaser.GameObjects.Image[] = [];
        const N = 46;
        const rx = 400 * k * wx;
        const ry = 178 * k;
        for (let i = 0; i < N; i++) {
          // (hard grains of sand, a few of them glinting in the point's violet)
          const lit = i % 6 === 0;
          const g = add(sc.add.image(bx, by, lit ? 'star' : i % 2 ? 'crumb2' : 'crumb'));
          if (lit) g.setTint(look.col2).setBlendMode(ADD).setScale(0.22 * k);
          else g.setScale((1.15 + (i % 4) * 0.25) * k).setAngle(i * 47);
          g.setAlpha(0);
          grains.push(g);
        }
        const turn = { t: 0, r: 1.5 };
        const place = () => {
          grains.forEach((g, i) => {
            if (!g.active) return;
            const a = (i / N) * Math.PI * 2 + turn.t + ((i * 7) % 5) * 0.03;
            const rr = turn.r * (0.9 + ((i * 13) % 9) * 0.028);
            g.setPosition(bx + Math.cos(a) * rx * rr, by + Math.sin(a) * ry * rr);
          });
        };
        place();
        // the point blinking in at its heart, under the banner (a pale flash round it)
        const blink = add(sc.add.image(bx, by, 'glow').setTint(look.col2).setBlendMode(ADD).setAlpha(0));
        blink.setScale(1.2 * k);
        sc.tweens.add({ targets: blink, alpha: 0.9, scale: 4 * k, duration: 180, yoyo: true, ease: 'Quad.Out' });
        sc.tweens.add({ targets: grains, alpha: 1, delay: 120, duration: 260 });
        sc.tweens.add({ targets: turn, r: 1, duration: 420, ease: 'Cubic.Out', onUpdate: place });
        // (turning until the drop, then the grains are the drop's)
        sc.tweens.add({ targets: turn, t: 0.42, duration: 1000, ease: 'Sine.InOut', onUpdate: place });
        later(1020, () => {
          // (all at once, hard: each grain streaks down as it falls)
          grains.forEach((g, i) => {
            sc.tweens.add({
              targets: g, y: g.y + (320 + (i % 4) * 40) * k, x: g.x + (((i * 11) % 9) - 4) * 4 * k,
              scaleY: g.scaleY * 2.6, scaleX: g.scaleX * 0.7, angle: 0,
              duration: 420, delay: (i % 5) * 8, ease: 'Quad.In',
            });
            sc.tweens.add({ targets: g, alpha: 0, delay: 260 + (i % 5) * 8, duration: 160 });
          });
          for (let i = 0; i < 5; i++) {
            const d = add(sc.add.image(bx + (i - 2) * 150 * k, top + (BH + 30) * k, 'soft').setTint(0xf2d29a));
            d.setAlpha(0.75);
            d.setScale(0.8 * k);
            sc.tweens.add({ targets: d, scale: (2.6 + (i % 2) * 0.8) * k, y: d.y - 30 * k, alpha: 0, duration: 520 });
          }
          if (!boss) this.h.shake(140, 0.003);
        });
        break;
      }
      case 'void': {
        // Black Hole: its disc's rings pulled in round the banner, and streaks of light spiralling in, stretched
        // long and thin as they go (no ring opens: everything here goes in)
        for (const [i, s0] of [[0, 4.6], [1, 3.4]] as const) {
          const r = add(sc.add.image(bx, by, 'ring').setTint(i ? look.col2 : look.col).setBlendMode(ADD).setAlpha(0));
          r.setScale(s0 * k * wx, s0 * 0.3 * k);
          sc.tweens.add({
            targets: r, alpha: { from: 0, to: 0.85 }, duration: 260, delay: 160 + i * 220, ease: 'Quad.Out',
          });
          sc.tweens.add({
            targets: r, scaleX: 0.5 * k * wx, scaleY: 0.15 * k, alpha: 0, delay: 300 + i * 220, duration: 1000,
            ease: 'Cubic.In',
          });
        }
        const N = 12;
        const pull = { t: 0 };
        const streaks: Phaser.GameObjects.Image[] = [];
        for (let i = 0; i < N; i++) {
          const st = add(sc.add.image(bx, by, 'afx_streak').setTint(i % 2 ? look.col : look.col2).setBlendMode(ADD));
          st.setAlpha(0);
          streaks.push(st);
        }
        const spin = () => {
          streaks.forEach((st, i) => {
            if (!st.active) return;
            const a0 = (i / N) * Math.PI * 2 + (i % 3) * 0.2;
            const a = a0 + pull.t * 2.2;
            const r = (560 - pull.t * 470) * (1 + (i % 3) * 0.08);
            st.setPosition(bx + Math.cos(a) * r * k * wx, by + Math.sin(a) * r * 0.42 * k);
            // (along its path, a little inward; stretched as it nears)
            st.setRotation(Math.atan2(Math.cos(a) * 0.42, -Math.sin(a)) + 0.35);
            st.setScale((0.7 + pull.t * 1.5) * k, (1.1 - pull.t * 0.7) * k);
            st.setAlpha(Math.min(1, pull.t * 6) * (1 - pull.t ** 3) * 0.9);
          });
        };
        spin();
        sc.tweens.add({ targets: pull, t: 1, delay: 200, duration: 1300, ease: 'Quad.In', onUpdate: spin });
        // the gulp as the last goes in: a dark pulse round its heart and a flash of its disc
        later(1380, () => {
          const gulp = add(sc.add.image(bx, by, 'glow').setTint(look.col).setBlendMode(ADD).setAlpha(0.8));
          gulp.setScale(3.2 * k, 1.4 * k);
          sc.tweens.add({ targets: gulp, scaleX: 0.4 * k, scaleY: 0.2 * k, alpha: 0, duration: 300, ease: 'Quad.In' });
        });
        break;
      }
      case 'mirror': {
        // Bolt from the Blue: one bolt straight down out of the clear sky onto the banner's middle, its reflection
        // out from under the banner, and the strike hopping stone to stone along under it, a ripple at each
        const blue = [0x2a6aff, 0xbcd8ff, 0xffffff] as const;
        later(240, () => {
          // (straight down the middle of the art onto the plaque: over the banner, a moment)
          const yHit = top + (ART.y + ART.h - 40) * k;
          const bolt = add(boltGraphic(sc, bx - 24 * k, -20, bx, yHit, 1, blue, 0.6));
          sc.tweens.add({ targets: bolt, alpha: 0, delay: 60, duration: 260, ease: 'Quad.In' });
          const fl = add(sc.add.image(bx, yHit, 'glow').setTint(0xdde8ff).setBlendMode(ADD).setAlpha(0.95));
          fl.setScale(1.1 * k, 0.45 * k);
          sc.tweens.add({ targets: fl, alpha: 0, duration: 320, ease: 'Quad.Out' });
          // its reflection: the same bolt upside down out of the banner's foot, fainter
          const yb = top + (BH - 6) * k;
          const refl = add(boltGraphic(sc, bx - 18 * k, yb + 170 * k, bx, yb, 1, blue, 0.5).setAlpha(0.5));
          sc.tweens.add({ targets: refl, alpha: 0, duration: 300, ease: 'Quad.In' });
        });
        // the chain, out from the middle both ways under the banner, each landing rippling
        const hops = 3;
        for (let i = 0; i < hops * 2; i++) {
          const side = i % 2 ? 1 : -1;
          const n = Math.floor(i / 2);
          later(360 + n * 120, () => {
            // (stones at a row of heights, each hop an arch)
            const yAt = (j: number) => top + (BH + 80 + (j % 2 ? 26 : 0)) * k;
            const x0 = bx + side * n * 160 * k * wx;
            const x1 = bx + side * (n + 1) * 160 * k * wx;
            const arc = add(boltGraphic(sc, x0, yAt(n), x1, yAt(n + 1), 1, blue, 0.25, 70 * k));
            sc.tweens.add({ targets: arc, alpha: 0, delay: 30, duration: 160, ease: 'Quad.In' });
            const rp = add(sc.add.image(x1, yAt(n + 1) + 6 * k, 'ring').setTint(0xcfe4ff).setBlendMode(ADD));
            rp.setScale(0.12 * k, 0.035 * k).setAlpha(1);
            sc.tweens.add({ targets: rp, scaleX: 0.9 * k, scaleY: 0.2 * k, alpha: 0, duration: 560, ease: 'Quad.Out' });
          });
        }
        break;
      }
      case 'frost': {
        // Frost Giant: the mountain's two eyes open either side of the banner, its breath of frost rolls down over
        // it, icicles grow down from its foot and rime glints along its frame
        for (const side of [-1, 1]) {
          const e = add(sc.add.image(bx + side * 440 * k * wx, by - 30 * k, 'glow').setTint(0x2a8cff));
          e.setBlendMode(ADD);
          e.setScale(1.3 * k, 0).setAlpha(1);
          sc.tweens.add({ targets: e, scaleY: 0.6 * k, duration: 220, delay: 120, ease: 'Back.Out' });
          sc.tweens.add({ targets: e, scaleY: 0, alpha: 0, delay: 1100, duration: 240, ease: 'Quad.In' });
          const core = add(sc.add.image(e.x, e.y, 'soft').setTint(0xffffff).setBlendMode(ADD).setScale(0.5 * k, 0));
          sc.tweens.add({ targets: core, scaleY: 0.3 * k, duration: 220, delay: 120, ease: 'Back.Out' });
          sc.tweens.add({ targets: core, scaleY: 0, alpha: 0, delay: 1100, duration: 240, ease: 'Quad.In' });
        }
        // the breath: a wide band of frost rolling down from the top over and past the banner
        const fog = add(sc.add.image(bx, top - 60 * k, 'glow').setTint(0xe8f8ff).setBlendMode(ADD).setAlpha(0));
        fog.setScale(5.4 * k, 1.2 * k);
        sc.tweens.add({ targets: fog, alpha: 0.55, duration: 260, delay: 260 });
        sc.tweens.add({
          targets: fog, y: top + (BH + 120) * k, scaleY: 1.8 * k, delay: 260, duration: 1000, ease: 'Sine.In',
        });
        sc.tweens.add({ targets: fog, alpha: 0, delay: 960, duration: 320 });
        // and its frost falling across the place
        for (let i = 0; i < 22; i++) {
          const x = bx + ((i - 10.5) * 86 + ((i * 37) % 40)) * k * wx;
          const fk = add(sc.add.image(x, top - 30 - ((i * 53) % 90) * k, 'afx_flake').setTint(0xeafaff).setAlpha(0));
          fk.setBlendMode(ADD).setScale((1 + (i % 3) * 0.25) * k);
          sc.tweens.add({
            targets: fk, y: top + (BH + 80 + ((i * 29) % 120)) * k, x: x - 60 * k, angle: i % 2 ? 160 : -160,
            alpha: { from: 1, to: 0 }, delay: 220 + (i % 5) * 60, duration: 1080, ease: 'Sine.In',
          });
        }
        // icicles from the banner's foot (one drawing, grown down)
        const ice = add(icicles(sc, bx, top + (ART.y + ART.h) * k, (ART.w - 80) * k, k));
        ice.setScale(1, 0);
        sc.tweens.add({ targets: ice, scaleY: 1, delay: 420, duration: 520, ease: 'Back.Out' });
        sc.tweens.add({ targets: ice, alpha: 0, delay: 1240, duration: 260 });
        for (let i = 0; i < 9; i++) {
          const x = bx + (i - 4) * 70 * k + ((i * 29) % 30) - 15;
          const y = top + (ART.y + ((i * 41) % 3) * 4) * k;
          const st = add(sc.add.image(x, y, 'star').setTint(0xeafcff).setBlendMode(ADD).setScale(0));
          sc.tweens.add({
            targets: st, scale: (0.16 + (i % 3) * 0.05) * k, angle: 45,
            delay: 480 + i * 50, duration: 240, yoyo: true, hold: 140, ease: 'Sine.InOut',
          });
        }
        break;
      }
      case 'wings': {
        // Phoenix Oven: wings of fire opening either side of the banner from its middle, beating once, and embers
        // rising off them
        const px = (BW / 2 - 40) * k;
        for (const side of [-1, 1]) {
          for (let i = 0; i < 6; i++) {
            const fire = add(sc.add.image(bx + side * px, by + 50 * k, 'flame').setOrigin(0.5, 1).setBlendMode(ADD));
            fire.setTint(i % 2 ? look.col : 0xff7a1a).setScale((2 - i * 0.12) * k, (5 - i * 0.4) * k).setAlpha(0);
            // folded down along the banner's side, then fanned out, the first feathers up and the last out level
            const open = side * (22 + i * 15);
            fire.setAngle(side * 160);
            sc.tweens.add({ targets: fire, alpha: 0.75, duration: 120, delay: 200 + i * 25 });
            sc.tweens.chain({
              targets: fire,
              tweens: [
                { angle: open, duration: 340, delay: 200 + i * 25, ease: 'Back.Out' },
                { angle: open + side * 14, duration: 220, ease: 'Sine.InOut', yoyo: true },
                { angle: open - side * 30, alpha: 0, duration: 290, ease: 'Quad.In' },
              ],
            });
          }
        }
        for (let i = 0; i < 10; i++) {
          const side = i % 2 ? 1 : -1;
          const x = bx + side * (px + ((i * 37) % 90) * k);
          const e = add(sc.add.image(x, by + 60 * k, 'soft').setTint(i % 3 ? 0xffb030 : 0xfff0a0).setBlendMode(ADD));
          e.setScale(0.14 * k).setAlpha(0);
          sc.tweens.add({
            targets: e, y: by - (160 + ((i * 53) % 120)) * k, x: x + side * 40 * k, alpha: { from: 1, to: 0 },
            delay: 380 + i * 50, duration: 700, ease: 'Sine.Out',
          });
        }
        break;
      }
      case 'breath': {
        // Dragon's Breath: the dragon's shadow sweeping over from the left, then its jet of fire pouring in from
        // off the top left, across under the banner and away to the right, billowing as it goes
        if (!boss) {
          const sh = add(sc.add.image(bx - 900 * k, top + 60 * k, 'soft').setTint(0x000000).setAlpha(0));
          sh.setScale(9 * k, 2.4 * k);
          sc.tweens.add({
            targets: sh, x: bx + 900 * k, alpha: { from: 0.3, to: 0 }, duration: 700, ease: 'Sine.InOut',
          });
        }
        // (the jet's path: in from the left of the banner, swooping down under its plaque and up away to the right)
        const P = [
          [boss ? bx - (BW / 2 + 90) * k : bx - 720 * k, top + 90 * k],
          [bx, top + (BH + 190) * k],
          [bx + 760 * k * wx, top + 60 * k],
        ] as const;
        const along = (t: number) => {
          const u = 1 - t;
          return [
            u * u * P[0][0] + 2 * u * t * P[1][0] + t * t * P[2][0],
            u * u * P[0][1] + 2 * u * t * P[1][1] + t * t * P[2][1],
          ] as const;
        };
        // (a puff every GAP ms along it, each DUR ms on its way; one tween drives them all)
        const N = 28;
        const GAP = 22;
        const DUR = 640;
        const puffs = Array.from({ length: N }, (_, i) => {
          const kind = i % 4 === 0 ? 'smoke' : i % 3 === 0 ? 'hot' : 'flame';
          // (the flames in their own fire colours, so they read on a bright place; a hot glow among them, added; a
          // little dark smoke behind)
          const p = add(sc.add.image(P[0][0], P[0][1], kind === 'flame' ? 'flame' : kind === 'hot' ? 'glow' : 'soft'));
          p.setAlpha(0);
          if (kind === 'hot') p.setBlendMode(ADD).setTint(0xff7a20);
          else if (kind === 'smoke') p.setTint(0x2a140c);
          else if (i % 2) p.setTint(0xffd0b0);
          const big = (kind === 'hot' ? 1.3 : kind === 'smoke' ? 2 : 3 + (i % 4) * 0.4) * k;
          return { p, kind, big, wob: (((i * 31) % 60) - 30) * k, i };
        });
        const clock = { ms: 0 };
        sc.tweens.add({
          targets: clock, ms: (N - 1) * GAP + DUR, delay: 240, duration: (N - 1) * GAP + DUR,
          onUpdate: () => {
            for (const { p, kind, big, wob, i } of puffs) {
              if (!p.active) continue;
              const t = Math.min(1, Math.max(0, (clock.ms - i * GAP) / DUR));
              if (t <= 0 || t >= 1) {
                p.setAlpha(0);
                continue;
              }
              const e = t * t * (3 - 2 * t);
              const [x, y] = along(e);
              const [nx, ny] = along(Math.min(1, e + 0.02));
              const a = Math.min(1, t * 8) * (1 - t * t);
              p.setPosition(x, y + wob * e + (kind === 'smoke' ? -30 * k * e : 0));
              p.setAlpha(a * (kind === 'smoke' ? 0.45 : kind === 'hot' ? 0.6 : 0.95));
              // (a flame points the way the jet goes, growing as it billows)
              if (kind === 'flame') p.setRotation(Math.atan2(ny - y, nx - x) + Math.PI / 2);
              p.setScale(big * (0.4 + e), big * (0.55 + e * 1.2));
            }
          },
        });
        if (!boss) this.h.shake(160, 0.002);
        break;
      }
      case 'nova': {
        // Supernova: a flash under the banner's foot (the puffball bursting), two rings racing out flat across the
        // screen from it and its spores flung out and falling
        const y = top + (BH - 10) * k;
        const fl = add(sc.add.image(bx, y, 'glow').setTint(0xfff6d0).setBlendMode(ADD).setAlpha(0));
        fl.setScale(1 * k);
        sc.tweens.add({
          targets: fl, alpha: 0.95, scale: 3 * k, delay: 220, duration: 160, yoyo: true, ease: 'Quad.Out',
        });
        for (const [i, s] of [[0, 7.5], [1, 5]] as const) {
          const r = add(sc.add.image(bx, y, 'ring').setTint(i ? 0xffffff : look.col).setBlendMode(ADD).setAlpha(0));
          r.setScale(0.3 * k, 0.06 * k);
          sc.tweens.add({
            targets: r, alpha: { from: 0.95, to: 0 }, scaleX: s * k * wx, scaleY: s * 0.16 * k,
            delay: 240 + i * 110, duration: 620 + i * 120, ease: 'Cubic.Out',
          });
        }
        for (let i = 0; i < 16; i++) {
          // (flung out either side along the ground with the ring, a hop up, and falling)
          const side = i % 2 ? 1 : -1;
          const sp = add(sc.add.image(bx, y, i % 4 < 2 ? 'star' : 'soft').setTint(i % 3 ? look.col : look.col2));
          sp.setBlendMode(ADD).setScale((i % 4 < 2 ? 0.3 : 0.32) * k).setAlpha(0);
          const d = (340 + ((i * 37) % 360)) * k * wx;
          const hop = (40 + ((i * 23) % 70)) * k;
          sc.tweens.add({ targets: sp, alpha: 1, delay: 240, duration: 60 });
          sc.tweens.add({
            targets: sp, x: bx + side * d, angle: side * 180, delay: 240, duration: 800, ease: 'Quad.Out',
          });
          sc.tweens.chain({
            targets: sp,
            tweens: [
              { y: y - hop, delay: 240, duration: 300, ease: 'Quad.Out' },
              { y: y + 70 * k, alpha: 0, duration: 500, ease: 'Quad.In' },
            ],
          });
        }
        break;
      }
      case 'avalanche': {
        // Doomsday Crust: a crack runs across the banner's snowfield, then a wall of powder pours down either side
        // of it and billows out under it, with a shake
        const cy = top + (ART.y + ART.h * 0.42) * k;
        const run = { t: 0 };
        let crack: Phaser.GameObjects.Graphics | null = null;
        const drawCrack = () => {
          if (!crack?.active) return;
          crack.clear();
          const n = Math.max(1, Math.round(run.t * 12));
          const pts: [number, number][] = [];
          for (let i = 0; i <= n; i++) {
            pts.push([bx - (ART.w / 2 - 10) * k + (i * (ART.w - 20) * k) / 12, cy + CRACK[i] * 14 * k]);
          }
          for (const [w, c, a] of [[12, 0x2a1810, 0.9], [5, 0xeaf6ff, 1]] as const) {
            crack.lineStyle(w * k, c, a);
            crack.beginPath();
            crack.moveTo(pts[0][0], pts[0][1]);
            for (const p of pts.slice(1)) crack.lineTo(p[0], p[1]);
            crack.strokePath();
          }
        };
        // (over the banner as it lands: across its snowfield)
        later(250, () => {
          crack = add(sc.add.graphics());
          const flash = add(sc.add.image(bx, cy, 'glow').setTint(0xeaf6ff).setBlendMode(ADD).setAlpha(0));
          flash.setScale(2.6 * k, 0.25 * k);
          sc.tweens.add({ targets: flash, alpha: 0.9, delay: 200, duration: 90, yoyo: true, hold: 60 });
          sc.tweens.add({ targets: run, t: 1, duration: 260, ease: 'Quad.In', onUpdate: drawCrack });
          sc.tweens.add({ targets: crack, alpha: 0, delay: 800, duration: 300 });
        });
        later(470, () => {
          // (down either side of the banner, then out under it, clear of its plaque)
          for (let i = 0; i < 24; i++) {
            const side = i % 2 ? 1 : -1;
            const n = Math.floor(i / 2);
            const low = n >= 6;
            const x = bx + side * ((low ? 230 : 370) + (n % 4) * 55) * k * wx;
            const y0 = low ? top + (BH + 50) * k : -60 - (n % 6) * 40;
            const p = add(sc.add.image(x, y0, 'soft').setTint(n % 2 ? 0xf6faff : 0xd8e6f6).setAlpha(0));
            p.setScale((2 + (n % 3) * 0.6) * k);
            sc.tweens.add({
              targets: p, y: y0 + (low ? 80 : 320 + (n % 6) * 30) * k, x: x + side * 70 * k,
              scale: (3.4 + (n % 3) * 0.7) * k, alpha: { from: 1, to: 0 },
              delay: (n % 6) * 45 + (low ? 140 : 0), duration: 620, ease: 'Quad.Out',
            });
          }
          if (!boss) this.h.shake(200, 0.004);
        });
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
    // (its sound quiet, and not over another moment's that's only just started)
    const now = this.h.now();
    if (m.sfx && (now - this.lastSound >= SOUND_GAP || now < this.lastSound)) {
      audio.sfx(m.sfx, { volume: m.lightVol * (boss ? 0.7 : 1), throttle: 200 });
      this.lastSound = now;
    }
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
/** Doomsday Crust's crack, across the banner (fixed, like the bolt's). */
const CRACK = [0, -0.6, 0.4, -0.2, 0.9, 0.1, -0.7, 0.5, -0.3, 0.8, -0.4, 0.2, 0];
const CYAN = [0x4cc9f0, 0xbff4ff, 0xffffff] as const;

/** A bolt of lightning from (x0, y0) to (x1, y1): a glow, a pale core, a white heart (Thunder Peel's cyan unless
 *  given), added; `jag` how far it zigzags (1: Thunder Peel's), `arch` how high it bows up (an arc hopping). */
function boltGraphic(
  sc: Phaser.Scene, x0: number, y0: number, x1: number, y1: number, side: number,
  cols: readonly [number, number, number] = CYAN, jag = 1, arch = 0,
) {
  const g = sc.add.graphics().setBlendMode(ADD);
  const n = JAG.length - 1;
  const pts = JAG.map((j, i) => {
    const up = arch * Math.sin((Math.PI * i) / n);
    const x = x0 + ((x1 - x0) * i) / n + j * 34 * jag * side;
    return [x, y0 + ((y1 - y0) * i) / n - up + (arch ? j * 10 * jag : 0)] as const;
  });
  for (const [w, c, a] of [[14, cols[0], 0.35], [6, cols[1], 0.9], [2, cols[2], 1]] as const) {
    g.lineStyle(w, c, a);
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
    g.strokePath();
  }
  return g;
}

/** Frost Giant's icicles hanging from the banner's foot: a row of them, (x, y) the middle of their top, `w` across
 *  (one drawing, grown down by its scaleY). */
function icicles(sc: Phaser.Scene, x: number, y: number, w: number, k: number) {
  const g = sc.add.graphics({ x, y });
  const n = 13;
  for (let i = 0; i < n; i++) {
    const cx = -w / 2 + (i + 0.5) * (w / n);
    const hw = (10 + (i % 3) * 4) * k;
    const len = (34 + ((i * 37) % 5) * 12 + (i % 2 ? 0 : 18)) * k;
    g.fillStyle(0x2a1810, 0.7);
    g.fillTriangle(cx - hw - 2, -2, cx + hw + 2, -2, cx, len + 3);
    g.fillStyle(0xcfeeff, 0.95);
    g.fillTriangle(cx - hw, 0, cx + hw, 0, cx, len);
    g.fillStyle(0xffffff, 0.9);
    g.fillTriangle(cx - hw * 0.5, 0, cx - hw * 0.1, 0, cx - hw * 0.05, len * 0.7);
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
