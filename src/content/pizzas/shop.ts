// Shop pizzas: rerolls, discounts, free cards and refunds.
// Each pizza's role is worked out from what its perk declares (src/data/itemRoles.ts) and npm run golden checks it's in
// this file; the registry (src/content/pizzaData.ts) lists every pizza in its order. Declaring one: docs/pizza-plan.md,
// section 18. Their toppings' pictures are drawn in src/content/art/toppings-*.ts; their card text is generated from
// what each declares, or written by hand in `text` (src/game/pizzaText.ts).

import { Look, S } from '../../data/perkVocab';
import { Pizza, whole, type PizzaType } from '../../data/pizzaDefs';
import { Base, Crust, PizzaId, PizzaPerk, Route, Shape } from '../../data/pizzaNames';
import { Rarity } from '../../data/rarity';
import { ToppingArt } from '../../data/toppingArt';
import { Action, Effect, Enh, Grow, HitStat, Nth, Op, Rule, Scope, Stat, Unit } from '../../effects';

const { scale } = Unit;

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.PizzaAlTaglio, name: 'Pizza al Taglio', perk: PizzaPerk.Refund,
    shape: Shape.Square, base: Base.Tomato, cheese: 0.55, toppings: [ToppingArt.Zucchini, ToppingArt.Mortadella, ToppingArt.Pistachio], crust: Crust('#d8a24e'), cost: 150, route: Route.Pizzeria, rarity: Rarity.Common,
    effects: [
      Effect.Rule(
        Rule.Refund,
        Enh(Unit.Percent(50), Unit.Percent(75)),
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
    id: PizzaId.KebabPizza, name: 'Kebab Pizza', perk: PizzaPerk.CounterDiscount,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.7, toppings: [ToppingArt.Onion, ToppingArt.KebabMeat, ToppingArt.Pepperoncini, ToppingArt.GarlicSauce], crust: Crust('#d39646'), cost: 150, route: Route.Special, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.CounterDiscount,
        Op.Add(scale(Unit.Percent(15), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.MacCheese, name: 'Mac & Cheese', perk: PizzaPerk.ExtraConsumable,
    shape: Shape.Round, base: Base.White, cheese: 1, toppings: [ToppingArt.Macaroni, ToppingArt.Breadcrumbs], crust: Crust('#d9a050'), cost: 460, route: Route.Milestone, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.ExtraConsumable,
        Op.Add(whole(c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.BirthdayCakePizza, name: 'Birthday Cake Pizza', perk: PizzaPerk.FreeTopping,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.Sprinkles, ToppingArt.FrostingRosette, ToppingArt.Candles], crust: Crust('#e4b478'), cost: 540, route: Route.Rare, rarity: Rarity.Rare,
    text: {
      plain: 'Every 5th wave: 1 free shop topping',
      enhanced: 'Every 3rd wave: 1 free shop topping',
      scene: [1],
    },
    stats: () => [
      Effect.Stat(
        Stat.FreeTopping,
        Op.On(),
      ),
    ],
    effects: [
      Effect.Rule(
        Rule.FreeEvery,
        Enh(Unit.Count(5), Unit.Count(3)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.DuckALOrange, name: "Duck à l'Orange", perk: PizzaPerk.KillReroll,
    shape: Shape.Round, base: Base.White, cheese: 0.5, toppings: [ToppingArt.Duck, ToppingArt.Orange, ToppingArt.Rosemary], crust: Crust('#d39a4c'), cost: 480, route: Route.Pizzeria, rarity: Rarity.Rare,
    text: {
      plain: 'Every 10 kills above it: a free reroll',
      enhanced: 'Every 7 kills above it: a free reroll',
    },
    effects: [
      Effect.OnKill(
        Action.Seq(Action.Reroll(), S(Look.FreeReroll)),
        { scope: Scope.Target, nth: Nth(Enh(Unit.Count(10), Unit.Count(7)), 'duckKills') },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.RoyalWedding, name: 'Royal Wedding', perk: PizzaPerk.GoldenDiscount,
    shape: Shape.Round, base: Base.White, cheese: 0.4, toppings: [ToppingArt.RosePetal, ToppingArt.Pearl, ToppingArt.GoldLeaf], crust: Crust('#ecc888'), cost: 490, route: Route.Rare, rarity: Rarity.Rare, finish: { glow: 0xffe6f0, sparkle: true },
    effects: [
      Effect.PerHit(
        HitStat.GoldenPrice,
        Grow.Cut(Unit.Percent(25)),
      ),
    ],
  }),
];
