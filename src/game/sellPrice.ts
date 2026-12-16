// Selling (Tron, 2026-12-16; .claude/plans/selling.md): what a topping or a pizza on the table sells back for in the
// shop (src/core/shop.ts sellTopping, sellPizza). One price, worked out here for both:
//   - it's based on what you paid, recorded as it was bought: a topping's card price plus every level bought on it
//     since (KitState.paid), a pizza's counter price (its flags.paid; enhanced through the Golden Menu, what it would
//     have cost enhanced at the counter then);
//   - times the sell rate (Stats.heatSell: the heat's 75% on Mild and Regular, 50% from Hot up, plus any sell
//     bonuses, Stats.sellRate), and for a pizza times its slices left (of its most) and its freshness (0.5 + 0.5 × fresh ÷ most: a
//     stale one sells at half, never nothing; 1 where freshness is off);
//   - never more than what you paid times Stats.sellCap (1: "pays up to what you paid"; The Appraiser's 1.25);
//   - something that came free (on the house, a pick, a prize, the starting table, Free Delivery's pizza, Free
//     Lunch's card) sells for a small flat amount instead: 5 tips plus 1 a wave, rounded to 5, a pizza's by its slices
//     and freshness too;
//   - Pizza al Taglio pays whichever is better: that, or its own refund (half what it cost, more enhanced);
//   - rounded to 5, like every other price.
// Slices and freshness bought back in the shop it's sold in (a heal, a reheat, a rebake) add at most half what they
// cost to its price, so topping a pizza up only to sell it never pays.

import type { Stats } from '../data/upgrades';

/** A sale's sound: a cash register's ka-ching (the Sole Proprietor's, The Proprietor's Deed's). */
export const SELL_SFX = 'sfx_soleprop_cash';

/** Toppings and pizzas each shop can sell (Pawn Shop, run 2, makes it two). */
export const SELL_LIMIT = 1;

/** A free item's flat price: 5 tips plus 1 a wave. */
export const SELL_FREE = { base: 5, perWave: 1 };

const round5 = (n: number) => Math.round(n / 5) * 5;

/** What a free item sells for at this wave (before a pizza's slices and freshness): 5 tips plus 1 a wave, rounded
 *  to 5. */
export function sellFlat(wave: number): number {
  return Math.max(5, round5(SELL_FREE.base + SELL_FREE.perWave * Math.max(0, wave)));
}

/** A pizza's share of its price for what's left of it: its slices (of its most) times its freshness factor. */
export function pizzaShare(o: { slices: number; max: number; fresh: number; maxFresh: number; freshOn: boolean }): number {
  const slices = o.max > 0 ? Math.max(0, Math.min(1, o.slices / o.max)) : 0;
  const fresh = o.freshOn && o.maxFresh > 0 ? 0.5 + 0.5 * Math.max(0, Math.min(1, o.fresh / o.maxFresh)) : 1;
  return slices * fresh;
}

/** What it sells for, unrounded (the price's own sum, before the shop's top-ups are capped and it's rounded). */
function raw(stats: Pick<Stats, 'heatSell' | 'sellRate' | 'sellCap'>, wave: number, paid: number, share: number, rate?: number): number {
  if (!(paid > 0)) return sellFlat(wave) * share;
  return Math.min(paid * Math.max(1, stats.sellCap), paid * Math.max(0, rate ?? stats.heatSell + stats.sellRate)) * share;
}

/** The most a sale of something that cost `paid` can pay (free things: their flat price). */
function most(stats: Pick<Stats, 'sellCap'>, paid: number): number {
  return paid > 0 ? Math.max(5, Math.floor((paid * Math.max(1, stats.sellCap)) / 5) * 5) : Infinity;
}

/** What a topping you have sells for: what you paid on it (0: it came free). `rate`: a rate in place of the run's
 *  (run 2's bonuses that aren't the stat's). */
export function sellTopping(stats: Pick<Stats, 'heatSell' | 'sellRate' | 'sellCap'>, wave: number, paid: number, rate?: number): number {
  return Math.max(5, Math.min(most(stats, paid), round5(raw(stats, wave, paid, 1, rate))));
}

export interface PizzaSale {
  /** What was paid for it (its flags.paid; 0 or none: it came free). */
  paid: number;
  slices: number;
  /** Its most slices. */
  max: number;
  fresh: number;
  maxFresh: number;
  freshOn: boolean;
  /** Its slices and freshness as this shop opened, and the tips spent on it here since (heals, reheats, a rebake):
   *  what that bought adds at most half of it. None: it came to the table in this shop. */
  open?: { slices: number; fresh: number; spent: number };
  /** Pizza al Taglio's own refund (paid × its refund share): it pays whichever is better. */
  refund?: number;
  /** A rate in place of the run's (run 2: Slice Strike's full price for Pizza al Taglio). */
  rate?: number;
}

/** What a live pizza on the table sells for. */
export function sellPizza(stats: Pick<Stats, 'heatSell' | 'sellRate' | 'sellCap'>, wave: number, s: PizzaSale): number {
  let v = raw(stats, wave, s.paid, pizzaShare(s), s.rate);
  if (s.open) v = Math.min(v, raw(stats, wave, s.paid, pizzaShare({ ...s, slices: s.open.slices, fresh: s.open.fresh }), s.rate) + s.open.spent / 2);
  const price = Math.min(most(stats, s.paid), round5(v));
  return Math.max(5, s.refund && s.refund > price ? round5(s.refund) : price);
}
