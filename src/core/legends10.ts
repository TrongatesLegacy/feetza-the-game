// Act 10's Legendaries' rules, in the core (plain state, no Phaser), run by the Legendary kit (src/game/pizzaLegends.ts), which calls in at each moment their pizzas declare
// (their numbers: ACT10, src/data/perkVocab.ts) and lends its helpers. What they look and sound like is
// src/game/legendView10.ts: this file decides who, when and how much; the view only draws what it's told, from the
// plain state objects here (gameplay never reads a picture).
//
// - The Proprietor's Deed (deedTips): its +50% tips are a per-hit number on its pizza (HitStat.Tips, never a boss's
//   Ghost echo or a twin), its free card a stat (Stat.FreeItem). Here: which card the shop gives free (deedPick: one
//   a shop, never the Exclusive Menu's guaranteed card, a card already free or one bought), and its moment as a wave
//   clears (the deed stamped: the next shop's card is on the house).
// - Oven Between Worlds (ovenWorlds): as each wave opens it borrows the power of a random other Legendary (Rule.Worlds:
//   src/core/pizzaBorrow.ts WORLDS_POOL; a gameplay draw, rng.play), never the one it had and never one that
//   would do nothing in the wave ahead (Tidal Tiki off its tide waves, Yeti's Igloo off a boss wave, Midnight Slice
//   off a night stage, Doom Gauntlet with no meter ability). It grants that perk for the wave at its own strength.
// - The Very First Slice (firstSlice): every other pizza's perk is 25% stronger (Rule.Boost, as Napoletana's; its
//   wave-start light here is only a look). Once a run, when the table's last pizza is lost and nothing else brings
//   one back (lastStand, called by the scene as the run would end), every pizza on the table comes back on its very
//   first slice (enhanced 2), fully fresh, and every foot on the table is thrown back up. It holds only if a Very
//   First Slice fell with its perk on (armed as it went: not stale, frozen or the Ghost's).
//
// Gameplay randomness is rng.play (src/core/rng.ts; the deed's card, the oven's draw), cosmetic crand (the view's).

import { PizzaPerk } from '../data/pizzaNames';
import { PIZZA_BY_PERK } from '../content/pizzaData';
import { pickEnh } from '../effects/status';
import { isBossWave } from '../game/Run';
import type { LegendArena, LegendHost } from './legendHost';
import type { PizzaState } from './pizza';
import { WORLDS_POOL } from './pizzaBorrow';
import { nightStageAt } from './legends7';
import { ACT10 } from '../data/perkVocab';
import { rng } from './rng';

/** The deed stamped as a wave clears: the pies granting it. */
export interface DeedStamp {
  perk: PizzaPerk;
  pies: PizzaState[];
  light: boolean;
}

/** The oven's portal opening on a wave: the pie, the Legendary's power it borrowed (its perk and its pizza's id). */
export interface Portal {
  pie: PizzaState;
  borrowed: PizzaPerk;
  from: string;
  /** Its first borrow, as it was placed in the shop (no wave on: the portal only shows on its pie). */
  placed: boolean;
  light: boolean;
}

/** The First Slice's light as a wave starts: the pies it lights (the other pizzas on the table). */
export interface Dawn {
  perk: PizzaPerk;
  from: PizzaState[];
  to: PizzaState[];
  light: boolean;
}

/** The last stand: the pies that came back, on how many slices, and the Very First Slice that held. */
export interface LastStand {
  slice: PizzaState;
  pies: PizzaState[];
  slices: number;
  light: boolean;
}

/** What Act 10's rules tell their view (src/game/legendView10.ts draws it). The view never writes them. */
export interface Legends10Look {
  deedStamp: (d: DeedStamp) => void;
  portal: (p: Portal) => void;
  firstLight: (d: Dawn) => void;
  lastStand: (l: LastStand) => void;
  clear: () => void;
}

/** A card the shop dealt, as the deed's pick sees it. */
export interface DeedCard {
  id: string;
}

export class Act10Legends {
  private a: LegendArena;
  private h: LegendHost;
  readonly view: Legends10Look;
  /** The Very First Slice: its once-a-run last stand is spent (saved with the run). */
  sliceUsed = false;
  /** An armed Very First Slice crumbled away (the shop left with it eaten): its last stand still holds, as it would
   *  have on the table ('enhanced': it was). Saved with the run. */
  sliceGone: 'plain' | 'enhanced' | null = null;

  constructor(arena: LegendArena, host: LegendHost, view: Legends10Look) {
    this.a = arena;
    this.h = host;
    this.view = view;
  }

  runStart(): void {
    this.sliceUsed = false;
    this.sliceGone = null;
    this.clear();
  }

  // ════════════════════════════ The Proprietor's Deed ════════════════════════════

  /** The shop's free card (Stat.FreeItem): a random one of the cards it dealt, never the Exclusive Menu's guaranteed
   *  card (that's the menu's), one already free (boss loot's, Birthday Cake's) or one bought. Null: none to give. */
  deedPick(cards: readonly DeedCard[], o: { free: string | null; exclusive: readonly string[]; sold: ReadonlySet<string>; clearance?: string | null }): string | null {
    const pool = cards.filter((u) => u.id !== o.free && u.id !== o.clearance && !o.exclusive.includes(u.id) && !o.sold.has(u.id));
    return pool.length ? pool[Math.floor(rng.play() * pool.length)].id : null;
  }

  /** A wave cleared (Effect.WaveClear): the deed is stamped, the next shop's card on the house. */
  deedStamp(perk: PizzaPerk): boolean {
    const pies = this.h.granting(perk);
    if (!pies.length) return false;
    this.view.deedStamp({ perk, pies, light: this.h.bossFight() });
    return true;
  }

  // ════════════════════════════ Oven Between Worlds ════════════════════════════

  /** Would this Legendary's power do anything in wave n? (an Oven's borrow never lands on a dud) */
  private usable(k: PizzaPerk, n: number, enhanced: boolean): boolean {
    switch (k) {
      // Tidal Tiki: its tide every 4th wave (enhanced 3rd)
      case PizzaPerk.TidalWash:
        return n % (enhanced ? 3 : 4) === 0;
      // Yeti's Igloo: boss waves only
      case PizzaPerk.BossIgloo:
        return isBossWave(n);
      // Midnight Slice: night stages only
      case PizzaPerk.NightMark:
        return nightStageAt(n);
      // Doom Gauntlet: a meter ability's press (a peel whose ability never charges has none)
      case PizzaPerk.DoomShockwave:
        return !this.h.run().slamless.meter;
      default:
        return true;
    }
  }

  /** A wave opens (Effect.WaveOpen), or the oven is placed (`placed`: in the shop, for wave n): it borrows the power
   *  of a random other Legendary, never the one it had (the first wave after it's placed keeps the one the shop
   *  showed). Returns whether its perk changed. */
  shift(p: PizzaState, n: number, placed: boolean): boolean {
    // (its first wave after it was placed: it keeps the power the shop showed, drawn for that wave)
    const keep = !placed && p.flags.worldsKeep && p.flags.worlds !== undefined;
    delete p.flags.worldsKeep;
    const kept = WORLDS_POOL[Number(p.flags.worlds ?? 0) % WORLDS_POOL.length];
    // (unless it would do nothing this wave: held over from a wave its perk was off for)
    if (keep && this.usable(kept, n, p.enhanced)) {
      this.view.portal({ pie: p, borrowed: kept, from: PIZZA_BY_PERK[kept]?.id ?? '', placed: false, light: this.h.bossFight() });
      return false;
    }
    const was = p.flags.worlds === undefined ? -1 : Number(p.flags.worlds) % WORLDS_POOL.length;
    // (placed in the shop, never The Proprietor's Deed: its free card would turn up mid-shop)
    const pool = WORLDS_POOL.map((_, i) => i).filter((i) => i !== was && this.usable(WORLDS_POOL[i], n, p.enhanced) && !(placed && WORLDS_POOL[i] === PizzaPerk.DeedTips));
    if (!pool.length) return false;
    const next = pool[Math.floor(rng.play() * pool.length)];
    p.flags.worlds = next;
    if (placed) p.flags.worldsKeep = 1;
    const borrowed = WORLDS_POOL[next];
    this.view.portal({ pie: p, borrowed, from: PIZZA_BY_PERK[borrowed]?.id ?? '', placed, light: this.h.bossFight() });
    return true;
  }

  // ════════════════════════════ The Very First Slice ════════════════════════════

  /** A wave starts (Effect.WaveStart): its light reaches every other pizza (a look: the boost is Rule.Boost's). */
  firstLight(perk: PizzaPerk): boolean {
    const from = this.h.granting(perk);
    if (!from.length) return false;
    const to = this.a.alivePizzas().filter((q) => !from.includes(q));
    this.view.firstLight({ perk, from, to, light: this.h.bossFight() });
    return true;
  }

  /** A Very First Slice is destroyed (Effect.OnDestroyed, both on its own pie): first every time, its arm cleared;
   *  then, if its perk was on as it went, armed. */
  arm(p: PizzaState, on: boolean): void {
    p.flags.firstArmed = on ? 1 : 0;
  }

  /** A pizza crumbles away (src/core/shop.ts crumble): an armed Very First Slice leaves its last stand armed. */
  crumbled(p: PizzaState): void {
    if (p.type.perk === PizzaPerk.FirstSlice && p.flags.firstArmed && !this.sliceUsed) this.sliceGone = p.enhanced || this.sliceGone === 'enhanced' ? 'enhanced' : 'plain';
  }

  /** The table's last pizza is lost and nothing brought one back (the scene asks as the run would end): once a run,
   *  if a Very First Slice fell with its perk on, every pizza comes back on its very first slice. True: it held. */
  lastStand(): boolean {
    if (this.sliceUsed || this.a.alivePizzas().length) return false;
    const all = this.a.allPizzas().filter((q) => !q.flags.eaten);
    const armed = all.find((q) => q.type.perk === PizzaPerk.FirstSlice && q.dead && q.flags.firstArmed);
    // (one that crumbled away holds too: its slice rises from the middle pie)
    const slice = armed ?? (this.sliceGone ? all[Math.floor(all.length / 2)] : undefined);
    if (!slice) return false;
    this.sliceUsed = true;
    const n = pickEnh(ACT10.firstSlices, armed ? armed.enhanced : this.sliceGone === 'enhanced');
    this.sliceGone = null;
    for (const q of all) {
      q.revive(Math.min(n, q.maxSlices));
      if (q.freshOn) q.setFresh(q.maxFresh);
      // (its aura shows the last stand spent)
      if (q.type.perk === PizzaPerk.FirstSlice) q.flags.firstSpent = 1;
      q.flags.firstArmed = 0;
    }
    // every foot on the table is thrown back up (friendly zombies, puppets and free feet stay as they are)
    for (const f of this.a.allFeet()) {
      if (!f.alive || f.zombieHold || f.puppet || f.brain.free) continue;
      f.knock(ACT10.firstKnock);
    }
    this.h.recompute();
    this.view.lastStand({ slice, pies: all, slices: n, light: this.h.bossFight() });
    return true;
  }

  /** Every Very First Slice on the table shows the last stand spent (its aura's flag): one placed after it, too. */
  markSpent(): void {
    if (!this.sliceUsed) return;
    for (const q of this.a.allPizzas()) if (q.type.perk === PizzaPerk.FirstSlice) q.flags.firstSpent = 1;
  }

  // ——— the scene ———

  clear(): void {
    this.view.clear();
  }
}
