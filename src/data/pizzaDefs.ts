// The pizzas' builder: one typed builder taking one object with named fields, the same pattern as the toppings'
// (src/data/toppingDefs.ts; docs/effects-plan.md, "Pizzas declared like toppings"). A pizza declares everything its
// perk does beside its look and price:
//
//   Pizza({
//     id: PizzaId.Margherita, name: 'Margherita', perk: PizzaPerk.Damage,
//     shape: Shape.Round, base: Base.Tomato, cheese: 0.55, toppings: [ToppingArt.Mozzarella, ToppingArt.Basil],
//     crust: Crust('#d9963f'), cost: 0, route: Route.Pizzeria, rarity: Rarity.Common,
//     stats: (c) => [
//       Effect.Stat(
//         Stat.Damage,
//         Op.Boost(scale(Unit.Percent(10), c)),
//       ),
//     ],
//   })
//
// - `stats(c)`: its numbers at the table's strength c (1 a pizza, 1.5 enhanced, half as much again for Mystery Meat,
//   × Napoletana's boost), applied by Run.buildLedger in the Build phase, shared by the pizzas granting the perk.
// - `tips`: Pepperoni's and the luck pizzas' tips, added as one sum (Run.buildLedger).
// - `table(c)`: a number worked out from the whole table (Napoli DOC's variety, Peel Collector…), applied by
//   PizzaPerkKit.modifiers on the Table phase.
// - `effects`: its triggers (run by the trigger bus, src/game/perkBus.ts, in the moment order of src/data/perkOrder.ts)
//   and its rules (Effect.Rule: read by the scene, src/game/perkRules.ts).
// - `text`: its card text by hand, only where the generated text (pizzaCardText, src/game/pizzaText.ts) reads worse
//   or the effects can't say it (a one-off the kit runs); `scene` lists the numbers a hand-written text gives that
//   the kit owns. `npm run golden` checks every number in a hand-written text against the effects (pizzaTextAudit).
//
// A pizza that declares no stats, table numbers, tips or effects doesn't compile.

import type { Effects } from '../effects';
import { Unit, UnitKind, type Count, type Percent } from '../effects/units';
import { pizzaCardText, type PizzaText } from '../game/pizzaText';
import type { PizzaPerk } from './pizzaNames';
import type { PizzaDef, PizzaType } from './pizzas';

/** A whole number of things from a strength (rerolls, cutters): rounded, as it always was. */
export const whole = (c: number): Count => Unit.Count(Math.round(c));
/** A count that may be fractional (luck from a perk's strength). */
export const some = (c: number): Count => Unit.of(UnitKind.Count, c);

/** "1 kind", "3 kinds": a growing value's reason on STATS (Grows' why). */
export const countOf = (n: number, one: string, more: string): string => `${n} ${n === 1 ? one : more}`;

/** A perk's numbers at a strength (stats, table). */
export type StatsFn = (c: number) => Effects;

/** What a pizza declares its perk does: at least one of these. */
type Declares = { stats: StatsFn } | { table: StatsFn } | { tips: Percent } | { effects: Effects };

/** The fields a pizza's definition gives (everything on PizzaType but its generated text). */
export type PizzaDecl = Omit<PizzaDef, 'stats' | 'table' | 'tips' | 'effects'> & Partial<Pick<PizzaDef, 'stats' | 'table' | 'tips' | 'effects'>> & Declares;

/** A pizza, from its definition: its card text (perkText) is generated from what it declares, or its override. */
export function Pizza(d: PizzaDecl): PizzaType {
  if (!(d.cheese >= 0 && d.cheese <= 1)) throw new Error(`[pizzas] ${d.id}: cheese ${d.cheese} is not 0..1`);
  const p = { ...d } as PizzaType;
  Object.defineProperty(p, 'perkText', { get: () => pizzaCardText(p).plain, enumerable: true });
  return p;
}

export type { PizzaText, PizzaPerk };
