// The pizza perks' numbers, as Run.buildLedger and PizzaPerkKit.modifiers read them: indexes built from the pizzas'
// own declarations (`stats`, `tips`, `table` on each pizza: src/content/pizzas/;
// docs/effects-plan.md, "Pizzas declared like toppings"), never written by hand.
//
// They're listed in the pizzas' order: each stat's changes fold in it, which is the order they have always been
// applied in for every stat more than one perk changes (Damage: Margherita, then Blue Plate Special; crit chance:
// BBQ Chicken, then Stargazer Calzone; crit damage: Unicorn Dream, then Stargazer Calzone), so a sum or a product
// comes out the same to the last bit.

import { PIZZAS } from '../content/pizzaData';
import type { PizzaPerk } from '../data/pizzaNames';
import type { StatsFn } from '../data/pizzaDefs';
import type { Percent } from '../effects/units';

/** Each perk's stats for its table-wide strength c (1 a pizza, 1.5 enhanced, half as much again for Mystery Meat,
 *  × Napoletana's boost; see PizzaPerkKit.c), applied in the Build phase. */
export const PERK_STATS: readonly (readonly [PizzaPerk, StatsFn])[] = PIZZAS.filter((p) => p.stats).map((p) => [p.perk, p.stats!] as const);

/** The tips from feet that Pepperoni and the luck pizzas add, per strength: one sum (Run.buildLedger), as they always
 *  were, so the total stays the same to the last bit. */
export const PERK_TIPS: readonly (readonly [PizzaPerk, Percent])[] = PIZZAS.filter((p) => p.tips !== undefined).map((p) => [p.perk, p.tips!] as const);

/** The perks whose numbers PizzaPerkKit.modifiers works out from the whole table (Napoli DOC's variety, Peel
 *  Collector, Combo Champ, Speed Slice, the crust run): each pizza's `table`, a declared Effect.Stat, some with a Grows
 *  value. */
export const PERK_TABLE: readonly (readonly [PizzaPerk, StatsFn])[] = PIZZAS.filter((p) => p.table).map((p) => [p.perk, p.table!] as const);
