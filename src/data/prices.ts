// How shop prices grow with the wave: the toppings' late climb, the counter's pizzas and reheating. Every price grows
// with the wave up to LATE_FROM, as it always has. After it, tips earned a wave barely grow (the balance sim,
// 2026-11-28: about 600 to 1,000 a wave from wave 40 to wave 100 on every heat), so the per-wave parts slow right
// down, and the toppings' climb eases back from its peak: a topping's price at level 0 dips about a fifth from wave 40
// to wave 60 and is back near its wave-40 price by wave 100. What a run actually pays still rises late on, through
// the levels it owns (+35% each) and the rarer cards it's dealt; the target is that a wave's tips buy about one to
// one and a half typical cards on Regular from wave 40 to 100.
// Each rarity's own base and per-wave amounts live in RARITY_DEFS (src/data/rarity.ts). Heal, the reroll and the
// reorder keep their own small per-wave growth (GameScene.healPrice, src/game/shopDeals.ts).

import { Unit, type Amount, type Count, type Mult, type PerWave } from '../effects/units';

/** The wave prices stop growing at their early rate: every price up to it is as it always was. */
export const LATE_FROM: Count = Unit.Count(40);

/** The toppings' climb (upgradePrice): it rises with the wave squared, 1 + rise × (wave / over)², to its peak at
 *  LATE_FROM (×2.07), then eases back in a straight line to `settle` by wave `settledBy` and holds there. */
export const PRICE_CLIMB: { rise: Mult; over: Count; settle: Mult; settledBy: Count } = {
  rise: Unit.Mult(0.6),
  over: Unit.Count(30),
  settle: Unit.Mult(1.35),
  settledBy: Unit.Count(60),
};

/** A pizza at the counter: base + perPizza for each pizza bought + perWave a wave (latePerWave after LATE_FROM),
 *  times its tier's counter factor (RARITY_DEFS pizza.counter). */
export const COUNTER_PRICE: { base: Amount; perPizza: Amount; perWave: PerWave; latePerWave: PerWave } = {
  base: Unit.Amount(150),
  perPizza: Unit.Amount(75),
  perWave: Unit.PerWave(12),
  latePerWave: Unit.PerWave(3),
};

/** Reheating a pizza, for each point of freshness it's missing: base + perWave a wave (latePerWave after
 *  LATE_FROM). */
export const REHEAT_PRICE: { base: Amount; perWave: PerWave; latePerWave: PerWave } = {
  base: Unit.Amount(4),
  perWave: Unit.PerWave(0.6),
  latePerWave: Unit.PerWave(0.15),
};

/** What a price's per-wave part has grown to by this wave: perWave a wave up to LATE_FROM, latePerWave after. */
export function waveGrowth(wave: number, perWave: PerWave, latePerWave: PerWave): number {
  return perWave * Math.min(wave, LATE_FROM) + latePerWave * Math.max(0, wave - LATE_FROM);
}

/** The toppings' climb at this wave (×1 at wave 0, ×2.07 at LATE_FROM, `settle` from `settledBy` on). */
export function priceClimb(wave: number): number {
  const c = PRICE_CLIMB;
  const rising = (w: number) => 1 + c.rise * (w / c.over) ** 2;
  if (wave <= LATE_FROM) return rising(wave);
  const peak = rising(LATE_FROM);
  const eased = Math.min(1, (wave - LATE_FROM) / (c.settledBy - LATE_FROM));
  return peak + (c.settle - peak) * eased;
}
