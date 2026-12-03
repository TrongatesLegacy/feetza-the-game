// The pizzas' types (PizzaDef, PizzaType), their builder and helpers; the pizzas themselves are declared by role in
// src/content/pizzas/ (the Legendaries by act, src/content/pizzas/legendaries/) and listed in the game's order by the
// registry, src/content/pizzaData.ts. The builder is one typed builder taking one object with named fields, the same
// pattern as the toppings' (src/data/toppingDefs.ts). A pizza
// declares everything its perk does beside its look and price:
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
//
// Adding a pizza:
// 1. Its names in src/data/pizzaNames.ts: its id in PizzaId (the key its name, the string its saved id) and its perk
//    in PizzaPerk. A new topping picture gets its ToppingArt name (src/data/toppingArt.ts) and a drawer registered
//    under it (src/content/art/toppings-*.ts); npm run golden fails on a name nothing draws.
// 2. The pizza in its role's file (or a Legendary in its act's), its id at the end of PIZZA_ORDER.
// 3. A trigger is its moment and the moment's own fields, an optional chance, then its actions, shared ones first
//    (Action.Slow, Stun, Damage, Tips, Heal, Area, Later…), Action.Custom(Custom.X) only for a true one-off. Every
//    action names its target, the moment's own (Target.Stomper() in an OnStomp, Target.Killed() in an OnKill…);
//    options are chains (.Scope, .Only, .Cap, .Nth, .OncePerWave, .Delay, .Outlives). Peel-only actions (Chain,
//    Execute, Shield, Freshen, Throw, Move) aren't for pizzas (the effects audit's runner check).
// 4. Each trigger gets its line in src/data/perkOrder.ts, where it belongs on its moment (golden fails without one).
// 5. Its looks on the pizza, never in its effects: `look: Look.For(Action.Slow, Look.Sticky)`; a new named look goes
//    in NamedLook (src/data/perkVocab.ts) and the kit's LOOKS. A trigger that only announces does Action.Announce().
// 6. Its body never checks stale, frozen or possessed (the off-switch is the bus's; lint: effects/no-own-off-switch)
//    and never finds its pizzas by name (fire.pizzas, fire.perk; lint: effects/no-perk-names). A prop that outlives
//    its pizza says why (.Outlives(Outlives.Props | TidyUp | OwnMoment | Follows)).
// 7. Its peel comes from buildDefs(); write its ability (src/game/abilities.ts).
// 8. Check it: npm run check; a `--lineup` sim of it plain and `--enhance`d; ?dev play of its moment.
// A Legendary has more to it: see src/game/legendary.ts.
//
// Tiers: a pizza's rarity is how strong its perk is (Common: small bumps; Rare: solid, general; Epic: run-shaping or
// rule-bending; Legendary: a centrepiece with its own mechanic), not its price; its price sits in its tier's band
// (RARITY_DEFS, src/data/rarity.ts). The rarer, the more impressive, each tier keeping what the tiers below have:
// Common the living basics (bubbling, steam, a squash when stomped, a pop when its perk fires); Rare a richer bake, a
// topping hop and cheese stretch, a ring of light and a sound; Epic its own idle effect tied to its perk and a glow
// under the plate, its perk bursting out when stomped, a named effect with a quip; Legendary all of src/game/legendary.ts.
// The effects sit round and under the pie, never over its face, slices, perk label or freshness.

import { Effect, Op, Stat, type EffectData, type Effects, type LookData } from '../effects';
import { Unit, UnitKind, type Count, type Percent } from '../effects/units';
import { pizzaCardText, type PizzaText } from '../game/pizzaText';
import type { Base, PizzaId, PizzaPerk, Route, Shape, CrustColour } from './pizzaNames';
import type { PizzaRarity } from './pizzaRarity';
import type { ToppingArt } from './toppingArt';

const { scale } = Unit;

/** A topping picture (every name the art can draw: src/data/toppingArt.ts). */
export type Topping = ToppingArt;
/** How a locked pizza is unlocked (Route). */
export type PizzaRoute = Route;

/** A pizza's definition: what the Pizza builder takes (src/data/pizzaDefs.ts), but its generated text. */
export interface PizzaDef {
  id: PizzaId;
  name: string;
  perk: PizzaPerk;
  shape: Shape;
  base: Base;
  /** Cheese coverage, 0..1. */
  cheese: number;
  toppings: Topping[];
  crust: CrustColour;
  /** Its price, inside its tier's band (src/data/pizzaRarity.ts): Golden Crusts for a Pizzeria pizza or a Rare Find
   *  (0 = starter), a Chef's Special's tips before wave scaling. Milestone prizes aren't sold; theirs only sorts. */
  cost: number;
  /** How a locked pizza is unlocked (Route): bought at the shop counter as a Chef's Special (tips), bought in the
   *  Pizzeria (crusts), won by its milestone (MILESTONES in data/meta.ts names it), or found by luck on the new-run
   *  screen (bought there with crusts). Starters are Route.Pizzeria at cost 0. Common and Rare Pizzeria pizzas can
   *  also turn up, rarely, as a Chef's Special. */
  route: PizzaRoute;
  /** Its tier, by how strong its perk is: its frame, how often it's dealt and its prices. */
  rarity: PizzaRarity;
  /** A legendary's act (src/game/legendary.ts): a Chef's Special legendary only turns up in that act's stages, a
   *  Pizzeria one is sold once that act's boss is beaten on Hot or hotter, a Rare Find one is found once the act is
   *  cleared. */
  act?: number;
  /** Rare Finds' special finish: a coloured glow and sparkles on the table, and a see-through ghost. */
  finish?: { glow?: number; sparkle?: boolean; ghost?: boolean };
  /** Its numbers at the table's strength c (Run.buildLedger, the Build phase). */
  stats?: StatsFn;
  /** Its numbers worked out from the whole table (PizzaPerkKit.modifiers, the Table phase). */
  table?: StatsFn;
  /** Its tips from feet, per strength: Pepperoni's and the luck pizzas' are added as one sum (Run.buildLedger). */
  tips?: Percent;
  /** Its triggers (the trigger bus, in src/data/perkOrder.ts's moment order) and its rules (Effect.Rule). */
  effects?: Effects;
  /** Its card text by hand, where the generated text can't say it or reads worse (checked by pizzaTextAudit). */
  text?: PizzaText;
  /** What its actions show (src/effects/looks.ts): the kit's named look an action kind plays after it runs
   *  (Look.For(Action.Slow, Look.Sticky)), an area's as it opens. */
  look?: LookData;
}

export interface PizzaType extends Omit<PizzaDef, 'id'> {
  /** Its id (a PizzaId; read as a string, as saves and lookups hold it). */
  id: string;
  /** Its card line (generated from what it declares, or its override). */
  readonly perkText: string;
}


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

/** Every effect a pizza declares, its stats at strength 1 first (what the effects audit and searches read). */
export function declaredEffects(p: Pick<PizzaDef, 'stats' | 'table' | 'tips' | 'effects'>, c = 1): EffectData[] {
  const tips: EffectData[] = p.tips !== undefined ? [
    Effect.Stat(
      Stat.CoinMult,
      Op.Add(scale(p.tips, c)),
    ),
  ] : [];
  return [...(p.stats?.(c) ?? []), ...tips, ...(p.table?.(c) ?? []), ...(p.effects ?? [])];
}
