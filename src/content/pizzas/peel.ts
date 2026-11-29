// Peel pizzas: the meter's charge and start.
// Each pizza's role is worked out from what its perk declares (src/data/itemRoles.ts) and npm run golden checks it's in
// this file; the registry (src/content/pizzaData.ts) lists every pizza in its order. Declaring one: docs/pizza-plan.md,
// section 18. Their toppings' pictures are drawn in src/content/art/toppings-*.ts; their card text is generated from
// what each declares, or written by hand in `text` (src/game/pizzaText.ts).

import { Look, S } from '../../data/perkVocab';
import { Pizza, type PizzaType } from '../../data/pizzaDefs';
import { Base, Crust, PizzaId, PizzaPerk, Route, Shape } from '../../data/pizzaNames';
import { Rarity } from '../../data/rarity';
import { ToppingArt } from '../../data/toppingArt';
import { Action, Effect, Op, Scope, Stat, Unit } from '../../effects';

const { scale } = Unit;

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.GarlicBreadPizza, name: 'Garlic Bread Pizza', perk: PizzaPerk.StompMeter,
    shape: Shape.Round, base: Base.White, cheese: 0.8, toppings: [ToppingArt.GarlicButter, ToppingArt.Garlic, ToppingArt.Parsley], crust: Crust('#e0aa58'), cost: 150, route: Route.Rare, rarity: Rarity.Common,
    text: {
      plain: 'Stomps on it charge your meter 5%',
      enhanced: 'Stomps on it charge your meter 8%',
    },
    effects: [
      Effect.OnStomp(
        Action.Seq(Action.Meter(Unit.Percent(5)), S(Look.GarlicMeter)),
        { scope: Scope.Target },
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
    id: PizzaId.Smores, name: 'S\'mores', perk: PizzaPerk.SuperStart,
    shape: Shape.Round, base: Base.Choc, cheese: 0, toppings: [ToppingArt.Marshmallow, ToppingArt.Chocolate], crust: Crust('#b97a3e'), cost: 420, route: Route.Milestone, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.SuperStart,
        Op.Add(scale(Unit.Percent(40), c)),
      ),
    ],
  }),
];
