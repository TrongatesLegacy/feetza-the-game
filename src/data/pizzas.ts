// Pizza varieties. Each pizza on the table grants its perk while it still has slices left. Every pizza is declared
// with the Pizza builder (src/data/pizzaDefs.ts): its typed names (src/data/pizzaNames.ts, src/data/toppingArt.ts),
// its look, its price and route, and what its perk does (its stats, tips, table numbers, triggers and rules); its card
// text is generated from those (src/game/pizzaText.ts) unless it writes it by hand.

import { CONTENT_PIZZAS } from '../content/pizzaData';
import type { EffectData, Effects } from '../effects';
import type { Percent } from '../effects/units';
import type { PizzaText } from '../game/pizzaText';
import { pizzaCardText } from '../game/pizzaText';
import { Pizza, whole, some, type StatsFn } from './pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust, type CrustColour } from './pizzaNames';
import type { PizzaRarity } from './pizzaRarity';
import { Rarity } from './rarity';
import { ToppingArt } from './toppingArt';
import { Effect, Enh, Op, Rule, Stat, Unit } from '../effects';

export { PizzaId, PizzaPerk, Shape, Base, Route } from './pizzaNames';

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
  /** Its tier, by how strong its perk is (docs/pizza-plan.md): its frame, how often it's dealt and its prices. */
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
}

export interface PizzaType extends Omit<PizzaDef, 'id'> {
  /** Its id (a PizzaId; read as a string, as saves and lookups hold it). */
  id: string;
  /** Its card line (generated from what it declares, or its override). */
  readonly perkText: string;
}

export const PIZZAS: PizzaType[] = [
  Pizza({
    id: PizzaId.Margherita, name: 'Margherita', perk: PizzaPerk.Damage,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.55, toppings: [ToppingArt.Mozzarella, ToppingArt.Basil], crust: Crust('#d9963f'), cost: 0, route: Route.Pizzeria, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.Damage,
        Op.Boost(scale(Unit.Percent(10), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Pepperoni, name: 'Pepperoni', perk: PizzaPerk.Coins,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Pepperoni], crust: Crust('#d48f3c'), cost: 0, route: Route.Pizzeria, rarity: Rarity.Common,
    tips: Unit.Percent(20),
  }),
  Pizza({
    id: PizzaId.Funghi, name: 'Funghi', perk: PizzaPerk.Stun,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Mushroom], crust: Crust('#d29342'), cost: 0, route: Route.Pizzeria, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.StunChance,
        Op.Add(scale(Unit.Chance(8), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Hawaiian, name: 'Hawaiian', perk: PizzaPerk.Explode,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Ham, ToppingArt.Pineapple], crust: Crust('#dc9a48'), cost: 40, route: Route.Special, rarity: Rarity.Common,
    text: {
      plain: 'Smacked-down feet explode (15 dmg)',
      enhanced: 'Smacked-down feet explode (23 dmg)',
    },
    stats: (c) => [
      Effect.Stat(
        Stat.ExplodeDmg,
        Op.Add(scale(Unit.Amount(15), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.GardenVeggie, name: 'Garden Veggie', perk: PizzaPerk.Regen,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.GreenPepper, ToppingArt.RedPepper, ToppingArt.Onion, ToppingArt.Olive, ToppingArt.Tomato], crust: Crust('#d39646'), cost: 90, route: Route.Special, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(
        Rule.Regen,
        Enh(Unit.Seconds(20), Unit.Seconds(13)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.QuattroFormaggi, name: 'Quattro Formaggi', perk: PizzaPerk.Shield,
    shape: Shape.Round, base: Base.White, cheese: 1, toppings: [ToppingArt.BlueCheese, ToppingArt.Parmesan, ToppingArt.Mozzarella], crust: Crust('#dca050'), cost: 50, route: Route.Special, rarity: Rarity.Common,
    effects: [
      Effect.Rule(
        Rule.ExtraShields,
        Enh(Unit.Count(1), Unit.Count(2)),
      ),
      Effect.Rule(Rule.ShieldGlow),
    ],
  }),
  Pizza({
    id: PizzaId.Diavola, name: 'Diavola', perk: PizzaPerk.BurnStomper,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.Salami, ToppingArt.Chili, ToppingArt.Jalapeno], crust: Crust('#cf8a38'), cost: 65, route: Route.Special, rarity: Rarity.Common,
    text: {
      plain: 'Feet that stomp it catch fire',
      enhanced: 'Feet that stomp it burn 50% hotter',
      scene: [50],
    },
    effects: [
      Effect.Rule(
        Rule.StompBurn,
        Enh(Unit.Amount(10), Unit.Amount(15)),
      ),
      Effect.Rule(Rule.HauntedFire),
    ],
  }),
  Pizza({
    id: PizzaId.BBQChicken, name: 'BBQ Chicken', perk: PizzaPerk.Crit,
    shape: Shape.Round, base: Base.Bbq, cheese: 1, toppings: [ToppingArt.Chicken, ToppingArt.Onion, ToppingArt.Bbq], crust: Crust('#c9843a'), cost: 75, route: Route.Special, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.CritChance,
        Op.Add(scale(Unit.Chance(6), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.MeatFeast, name: 'Meat Feast', perk: PizzaPerk.Slices,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Pepperoni, ToppingArt.Sausage, ToppingArt.Bacon, ToppingArt.Ham], crust: Crust('#c88038'), cost: 125, route: Route.Special, rarity: Rarity.Rare,
    text: {
      plain: 'Extra hearty: 12 slices instead of 8',
      enhanced: 'Extra hearty: 14 slices instead of 8',
      scene: [8, 12, 14],
    },
    effects: [
      Effect.Rule(
        Rule.MoreSlices,
        Unit.Count(4),
      ),
      Effect.Rule(
        Rule.EnhanceSlices,
        Unit.Count(2),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PestoGenovese, name: 'Pesto Genovese', perk: PizzaPerk.SlowAbove,
    shape: Shape.Round, base: Base.Pesto, cheese: 0.7, toppings: [ToppingArt.Tomato, ToppingArt.Mozzarella, ToppingArt.Basil], crust: Crust('#d9a050'), cost: 350, route: Route.Pizzeria, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(
        Rule.SlowAbove,
        Enh(Unit.Percent(25), Unit.Percent(38)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SicilianSquare, name: 'Sicilian Square', perk: PizzaPerk.Thick,
    shape: Shape.Square, base: Base.Tomato, cheese: 0.85, toppings: [ToppingArt.Basil, ToppingArt.Parmesan], crust: Crust('#c98a3e'), cost: 370, route: Route.Pizzeria, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(
        Rule.ThickCrust,
        Enh(Unit.Chance(30), Unit.Chance(45)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.ChocoBerry, name: 'Choco-Berry', perk: PizzaPerk.Super,
    shape: Shape.Round, base: Base.Choc, cheese: 0, toppings: [ToppingArt.Strawberry, ToppingArt.Chocolate], crust: Crust('#c8874a'), cost: 350, route: Route.Milestone, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.SuperGain,
        Op.Add(scale(Unit.Percent(35), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.BlackTruffle, name: 'Black Truffle', perk: PizzaPerk.Score,
    shape: Shape.Round, base: Base.White, cheese: 0.9, toppings: [ToppingArt.Truffle, ToppingArt.Arugula, ToppingArt.Parmesan], crust: Crust('#d79c52'), cost: 150, route: Route.Milestone, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.ScoreMult,
        Op.Add(scale(Unit.Percent(25), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Marinara, name: 'Marinara', perk: PizzaPerk.Garlic,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.Garlic, ToppingArt.Basil], crust: Crust('#d39646'), cost: 45, route: Route.Special, rarity: Rarity.Common,
    effects: [
      Effect.Rule(
        Rule.Aura,
        Enh(Unit.Amount(6), Unit.Amount(9)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Capricciosa, name: 'Capricciosa', perk: PizzaPerk.Reroll,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.Ham, ToppingArt.Mushroom, ToppingArt.Artichoke, ToppingArt.Olive], crust: Crust('#d6973f'), cost: 95, route: Route.Special, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.FreeRerolls,
        Op.Add(whole(c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Calzone, name: 'Calzone', perk: PizzaPerk.HealWeakest,
    shape: Shape.Calzone, base: Base.Tomato, cheese: 0, toppings: [], crust: Crust('#d99a48'), cost: 100, route: Route.Special, rarity: Rarity.Rare,
    text: {
      plain: 'Patches the weakest pizza by 1 slice each wave',
      enhanced: 'Patches the weakest pizza by 2 slices each wave',
    },
    stats: (c) => [
      Effect.Stat(
        Stat.HealWeakest,
        Op.Add(Unit.PerWave(Math.round(c))),
      ),
    ],
    effects: [
      Effect.Rule(Rule.WeakestGlow),
    ],
  }),
  Pizza({
    id: PizzaId.ProsciuttoERucola, name: 'Prosciutto e Rucola', perk: PizzaPerk.Knockback,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.8, toppings: [ToppingArt.Prosciutto, ToppingArt.Arugula, ToppingArt.Parmesan], crust: Crust('#d7a050'), cost: 75, route: Route.Special, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.Knockback,
        Op.Boost(scale(Unit.Percent(35), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.BuffaloHot, name: 'Buffalo Hot', perk: PizzaPerk.BurnHits,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Chicken, ToppingArt.BlueCheese, ToppingArt.HotSauce], crust: Crust('#cf8a38'), cost: 120, route: Route.Special, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.BurnDps,
        Op.Add(scale(Unit.Amount(4), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.BreakfastClub, name: 'Breakfast Club', perk: PizzaPerk.Combo,
    shape: Shape.Round, base: Base.White, cheese: 0.9, toppings: [ToppingArt.Bacon, ToppingArt.Egg, ToppingArt.Cheddar], crust: Crust('#d79c4a'), cost: 80, route: Route.Special, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.ComboBonus,
        Op.Add(scale(Unit.Seconds(0.6), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.FruttiDiMare, name: 'Frutti di Mare', perk: PizzaPerk.SlowHits,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.5, toppings: [ToppingArt.Shrimp, ToppingArt.Mussel, ToppingArt.Squid, ToppingArt.Basil], crust: Crust('#d39646'), cost: 130, route: Route.Special, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.SlowPct,
        Op.Add(scale(Unit.Percent(20), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.TacoFiesta, name: 'Taco Fiesta', perk: PizzaPerk.Double,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Beef, ToppingArt.Cheddar, ToppingArt.Lettuce, ToppingArt.Tomato, ToppingArt.Nacho], crust: Crust('#d8a245'), cost: 135, route: Route.Special, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.DoubleChance,
        Op.Add(scale(Unit.Chance(10), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SpinachFeta, name: 'Spinach & Feta', perk: PizzaPerk.RegenAll,
    shape: Shape.Round, base: Base.White, cheese: 0.7, toppings: [ToppingArt.Spinach, ToppingArt.Feta, ToppingArt.Garlic], crust: Crust('#d9a050'), cost: 275, route: Route.Special, rarity: Rarity.Epic,
    stats: (c) => [
      Effect.Stat(
        Stat.RegenAll,
        Op.Add(Unit.PerWave(Math.round(c))),
      ),
    ],
    effects: [
      Effect.Rule(Rule.RegrowGlow),
    ],
  }),
  Pizza({
    id: PizzaId.DetroitRedTop, name: 'Detroit Red Top', perk: PizzaPerk.Execute,
    shape: Shape.Square, base: Base.White, cheese: 1, toppings: [ToppingArt.Pepperoni, ToppingArt.RedStripes], crust: Crust('#b8742c'), cost: 370, route: Route.Milestone, rarity: Rarity.Rare,
    text: {
      plain: 'Feet under 12% HP are smacked out instantly',
      enhanced: 'Feet under 18% HP are smacked out instantly',
    },
    stats: (c) => [
      Effect.Stat(
        Stat.Execute,
        Op.Add(scale(Unit.Percent(12), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.ChicagoDeepDish, name: 'Chicago Deep Dish', perk: PizzaPerk.Radius,
    shape: Shape.Deep, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.Sausage, ToppingArt.Parmesan, ToppingArt.Basil], crust: Crust('#c88a3e'), cost: 400, route: Route.Milestone, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.Radius,
        Op.Boost(scale(Unit.Percent(20), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Smores, name: 'S\'mores', perk: PizzaPerk.SuperStart,
    shape: Shape.Round, base: Base.Choc, cheese: 0, toppings: [ToppingArt.Marshmallow, ToppingArt.Chocolate], crust: Crust('#b97a3e'), cost: 420, route: Route.Milestone, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.SuperStart,
        Op.Add(scale(Unit.Percent(40), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PatateERosmarino, name: 'Patate e Rosmarino', perk: PizzaPerk.CoinsWave,
    shape: Shape.Round, base: Base.White, cheese: 0.6, toppings: [ToppingArt.Potato, ToppingArt.Rosemary, ToppingArt.Parmesan], crust: Crust('#dca355'), cost: 160, route: Route.Pizzeria, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.CoinsPerWave,
        Op.Add(scale(Unit.PerWave(8), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.UnicornDream, name: 'Unicorn Dream', perk: PizzaPerk.CritDmg,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.Marshmallow, ToppingArt.Sprinkles, ToppingArt.Strawberry], crust: Crust('#e0a86a'), cost: 440, route: Route.Milestone, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.CritMult,
        Op.Add(scale(Unit.Percent(60), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.TheGoldenPie, name: 'The Golden Pie', perk: PizzaPerk.Luck,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Pepperoni, ToppingArt.GoldLeaf, ToppingArt.Basil], crust: Crust('#e0a83e'), cost: 700, route: Route.Milestone, rarity: Rarity.Epic,
    stats: (c) => [
      Effect.Stat(
        Stat.Luck,
        Op.Add(some(c)),
      ),
    ],
    tips: Unit.Percent(15),
  }),
];

PIZZAS.push(...CONTENT_PIZZAS);

export const PIZZA_BY_ID: Record<string, PizzaType> = Object.fromEntries(PIZZAS.map((p) => [p.id, p]));
/** Each perk's pizza (every perk is one pizza's). */
export const PIZZA_BY_PERK: Record<PizzaPerk, PizzaType> = Object.fromEntries(PIZZAS.map((p) => [p.perk, p])) as Record<PizzaPerk, PizzaType>;

/** A perk's enhanced text (Enhance a Pizza: each perk's stronger version, from its declarations at strength 1.5 or
 *  its enhanced value, or its override). */
export function enhancedText(perk: PizzaPerk): string {
  return pizzaCardText(PIZZA_BY_PERK[perk]).enhanced;
}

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

/** Quattro Stagioni's seasons: the perk it grants each wave, with its plain and enhanced text. */
export const SEASONS: PizzaPerk[] = [PizzaPerk.Damage, PizzaPerk.Coins, PizzaPerk.Regen, PizzaPerk.Shield];
