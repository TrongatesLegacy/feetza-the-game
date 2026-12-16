// Saves and snapshots: the run as a save holds it
// (RunSnapshot: the run's numbers, the table, the shop it's in, the perks' and Legendaries' own state, the peel) and
// back again. The save itself is src/systems/save.ts.

import { PIZZA_BY_ID } from '../content/pizzaData';
import { endlessPlus } from '../game/Run';
import { loadKitState } from '../game/kitState';
import type { RunSnapshot } from '../game/snapshot';
import { persist, save } from '../systems/save';
import type { FootState } from './foot';
import type { Game } from './game';
import type { PizzaState } from './pizza';

export class Saves<F extends FootState, P extends PizzaState> {
  private readonly g: Game<F, P>;

  constructor(g: Game<F, P>) {
    this.g = g;
  }

  /** The run as a save holds it. */
  snapshot(): RunSnapshot {
    const r = this.g.run;
    return {
      version: 1,
      heat: r.heat,
      act2Start: r.act2Start,
      wave: r.wave,
      score: r.score,
      coins: r.coins,
      owned: { ...r.owned },
      cooldowns: { ...r.cooldowns },
      armed: [...r.armed],
      super: r.super,
      nthCounts: { ...r.nthCounts },
      rerollCost: r.rerollCost,
      healCost: this.g.shop.healCost,
      reviveCost: 120,
      rebakes: this.g.shop.rebakes,
      reheatUses: r.reheatUses,
      bestCombo: r.bestCombo,
      feetSmacked: r.feetSmacked,
      bossesBeaten: [...r.bossesBeaten],
      firstKills: r.firstKills,
      slicesLost: r.slicesLost,
      lostLastWave: this.g.perkKit.lostLastWave,
      pizzaLost: this.g.perkKit.anyLost,
      forgeWaves: this.g.perkKit.forgeWaves,
      legendBaked: [...this.g.perkKit.legends.act1.baked],
      legendFeast: this.g.perkKit.legends.act8.feastUsed,
      legendSlice: this.g.perkKit.legends.act10.sliceUsed,
      legendSliceGone: this.g.perkKit.legends.act10.sliceGone ?? undefined,
      legendFeastWaiting: this.g.perkKit.legends.act8.feastsWaiting(this.g.pizzas),
      stageSeen: this.g.stageSeen,
      stageLost: this.g.stageLost,
      pizzasBought: r.pizzasBought,
      eventCrusts: r.eventCrusts,
      bankedCrusts: r.bankedCrusts,
      goldenUsed: { ...r.goldenUsed },
      goldenAt: { ...r.goldenAt },
      newUnlocks: [...r.newUnlocks],
      elapsed: r.elapsed,
      elapsedUs: r.elapsedUs,
      endless: r.endless,
      endlessPlus: endlessPlus.on ? endlessPlus.seed : 0,
      actFrom: r.actFrom,
      actPending: this.g.flow.actUp && !this.g.shop.cur,
      secondChances: r.secondChances,
      enhanceUses: r.enhanceUses,
      bought: [...r.bought],
      unlockWhy: { ...r.unlockWhy },
      milestonesHit: [...r.milestonesHit],
      startPeels: r.startPeels ?? undefined,
      goalStart: { ...r.goalStart },
      kit: JSON.parse(JSON.stringify(r.kit)),
      pizzas: this.g.pizzas.map((p) => ({ id: p.type.id, slices: p.slices, max: p.maxSlices, fresh: p.fresh, dead: p.dead, flags: { ...p.flags, possessed: false, eaten: false } })),
      counter: this.g.shop.cur?.counter ?? this.g.shop.restored?.counter ?? [],
      bossBonusGiven: this.g.bossBonusGiven,
      peel: this.g.peelId,
      ability: !!this.g.ability,
      shop: this.g.shop.cur
        ? { cards: this.g.shop.cur.cards.map((u) => u.id), sold: [...this.g.shop.cur.sold], free: this.g.shop.cur.free, bossReward: this.g.shop.cur.bossReward, freeRerolls: this.g.freeRerollsLeft, goldenBought: this.g.shop.cur.goldenBought, lastStand: this.g.shop.cur.lastStand, boughtOut: this.g.shop.cur.boughtOut, slotsUsed: !!this.g.shop.cur.slots?.used, reorderPaid: !!this.g.shop.cur.reorderPaid }
        : this.g.shop.restored?.shop,
    };
  }

  /** A saved run back as it was (its pizzas on the table, the perks' and Legendaries' own state, the stage's feat). */
  restore(s: RunSnapshot): void {
    const r = this.g.run;
    r.heat = s.heat;
    r.act2Start = s.act2Start;
    r.wave = s.wave;
    r.score = s.score;
    r.coins = s.coins;
    r.owned = { ...s.owned };
    r.cooldowns = { ...s.cooldowns };
    r.armed = [...s.armed];
    r.super = s.super;
    r.nthCounts = { ...(s.nthCounts ?? {}) };
    r.rerollCost = s.rerollCost;
    this.g.shop.healCost = s.healCost;
    // (saves from before per-pizza rebakes: the old climbing price shows whether one was bought)
    this.g.shop.rebakes = s.rebakes ?? (s.reviveCost > 120 ? 1 : 0);
    r.reheatUses = s.reheatUses;
    r.bestCombo = s.bestCombo;
    r.feetSmacked = s.feetSmacked;
    r.bossesBeaten = [...s.bossesBeaten];
    r.firstKills = s.firstKills;
    r.slicesLost = s.slicesLost;
    r.pizzasBought = s.pizzasBought;
    r.eventCrusts = s.eventCrusts;
    r.bankedCrusts = s.bankedCrusts ?? 0;
    r.goldenUsed = { ...s.goldenUsed };
    r.goldenAt = { ...(s.goldenAt ?? {}) };
    r.newUnlocks = [...s.newUnlocks];
    r.elapsedUs = s.elapsedUs ?? Math.round(s.elapsed * 1e6);
    r.elapsed = r.elapsedUs / 1e6;
    r.endless = s.endless ?? false;
    endlessPlus.on = !!s.endlessPlus;
    endlessPlus.seed = s.endlessPlus || 1;
    r.actFrom = s.actFrom ?? null;
    r.secondChances = s.secondChances;
    r.enhanceUses = s.enhanceUses ?? 0;
    // runs saved before the Toppings tab: what's owned was bought this run
    r.bought = s.bought ? [...s.bought] : Object.keys(s.owned);
    r.unlockWhy = { ...(s.unlockWhy ?? {}) };
    r.milestonesHit = [...(s.milestonesHit ?? [])];
    r.startPeels = s.startPeels ? [...s.startPeels] : null;
    r.goalStart = { ...(s.goalStart ?? {}) };
    r.kit = loadKitState(s.kit);
    this.g.bossBonusGiven = s.bossBonusGiven;
    this.g.shop.restored = { counter: s.counter, shop: s.shop };
    for (const ps of s.pizzas) {
      if (!PIZZA_BY_ID[ps.id]) continue;
      const p = this.g.shop.addPizza(ps.id, ps.max, false, ps.fresh, true);
      p.alive = p.alive.map((_, i) => i < ps.slices);
      p.dead = ps.dead || ps.slices === 0;
      p.flags = { ...(ps.flags ?? {}) };
      this.g.look.redraw(p);
    }
    this.g.shop.layoutPizzas(false);
    const pk = this.g.perkKit;
    pk.restored(this.g.pizzas, !!s.pizzaLost);
    pk.lostLastWave = !!s.lostLastWave;
    // (older saves don't have it: the waves already cleared stand in)
    pk.forgeWaves = s.forgeWaves ?? this.g.run.wave;
    pk.legends.act1.baked = new Set(s.legendBaked ?? []);
    pk.legends.act8.feastUsed = !!s.legendFeast;
    pk.legends.act10.sliceUsed = !!s.legendSlice;
    pk.legends.act10.sliceGone = s.legendSliceGone ?? null;
    pk.legends.act10.markSpent();
    pk.legends.act8.restoreFeasts(this.g.pizzas, (s.legendFeastWaiting ?? []) as Parameters<typeof pk.legends.act8.restoreFeasts>[1]);
    this.g.stageSeen = s.stageSeen ?? -1;
    this.g.stageLost = !!s.stageLost;
  }

  /** Save the run as it is now (Continue picks it up from here). */
  save(): void {
    save.run = this.snapshot();
    persist();
  }
}
