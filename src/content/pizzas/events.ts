// Event pizzas: wave events, event drops and shiny feet.
// Each pizza's role is worked out from what its perk declares (src/data/itemRoles.ts) and npm run golden checks it's in
// this file; the registry (src/content/pizzaData.ts) lists every pizza in its order. Declaring one: see
// the Pizza builder, src/data/pizzaDefs.ts. Their toppings' pictures are drawn in src/content/art/toppings-*.ts; their card text is generated from
// what each declares, or written by hand in `text` (src/game/pizzaText.ts).

import { Pizza, type PizzaType } from '../../data/pizzaDefs';
import { Base, Crust, PizzaId, PizzaPerk, Route, Shape } from '../../data/pizzaNames';
import { Rarity } from '../../data/rarity';
import { ToppingArt } from '../../data/toppingArt';
import { Effect, Grow, HitStat, Unit } from '../../effects';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.PorciniTartufata, name: 'Porcini Tartufata', perk: PizzaPerk.ShinyDouble,
    shape: Shape.Round, base: Base.White, cheese: 0.7, toppings: [ToppingArt.Porcini, ToppingArt.Truffle, ToppingArt.Parsley], crust: Crust('#d29a50'), cost: 300, route: Route.Pizzeria, rarity: Rarity.Common,
    effects: [
      Effect.PerHit(
        HitStat.ShinyRate,
        Grow.Add(Unit.Percent(100)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.FigProsciuttoRose, name: 'Fig & Prosciutto Rose', perk: PizzaPerk.EventDrops,
    shape: Shape.Round, base: Base.White, cheese: 0.4, toppings: [ToppingArt.ProsciuttoRose, ToppingArt.Fig, ToppingArt.Ricotta, ToppingArt.HoneyDrizzle], crust: Crust('#d9a456'), cost: 230, route: Route.Milestone, rarity: Rarity.Common,
    effects: [
      Effect.PerHit(
        HitStat.EventDrops,
        Grow.Add(Unit.Percent(25)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.FourLeafClover, name: 'Four-Leaf Clover', perk: PizzaPerk.EventChance,
    shape: Shape.Round, base: Base.Pesto, cheese: 0.6, toppings: [ToppingArt.Clover, ToppingArt.Mozzarella, ToppingArt.Pistachio], crust: Crust('#d6a650'), cost: 350, route: Route.Rare, rarity: Rarity.Rare, finish: { glow: 0x7dff7a, sparkle: true },
    effects: [
      Effect.PerHit(
        HitStat.EventRate,
        Grow.Add(Unit.Percent(25)),
      ),
    ],
  }),
];
