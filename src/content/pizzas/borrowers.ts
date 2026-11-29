// Borrowing pizzas: their perk is other pizzas' (Echo Slice, Arcobaleno, Mystery Meat, Kitchen Sink, Quattro
// Stagioni's seasons, Napoletana's boost; src/core/pizzaBorrow.ts).
// Each pizza's role is worked out from what its perk declares (src/data/itemRoles.ts) and npm run golden checks it's in
// this file; the registry (src/content/pizzaData.ts) lists every pizza in its order. Declaring one: docs/pizza-plan.md,
// section 18. Their toppings' pictures are drawn in src/content/art/toppings-*.ts; their card text is generated from
// what each declares, or written by hand in `text` (src/game/pizzaText.ts).

import { C, Custom } from '../../data/perkVocab';
import { Pizza, type PizzaType } from '../../data/pizzaDefs';
import { Base, Crust, PizzaId, PizzaPerk, Route, Shape } from '../../data/pizzaNames';
import { Rarity } from '../../data/rarity';
import { ToppingArt } from '../../data/toppingArt';
import { Effect, Outlives, Rule, Scope, Unit } from '../../effects';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.KitchenSink, name: 'Kitchen Sink', perk: PizzaPerk.KitchenSink,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Pepperoni, ToppingArt.Ham, ToppingArt.Mushroom, ToppingArt.GreenPepper, ToppingArt.Pineapple, ToppingArt.Olive, ToppingArt.Sweetcorn], crust: Crust('#d2963f'), cost: 270, route: Route.Rare, rarity: Rarity.Common,
    text: {
      plain: 'Each wave: +5% damage, tips or crit',
      enhanced: 'Each wave: +8% damage, tips or crit',
      scene: [5, 8],
    },
    effects: [
      Effect.WaveOpen(
        C(Custom.SinkWave),
        { scope: Scope.Each },
      ),
      Effect.WaveClear(
        C(Custom.SinkNext),
        { scope: Scope.Alive },
      ),
      Effect.OnPlaced(
        C(Custom.SinkFirst),
        { scope: Scope.Target },
      ),
      Effect.Rule(Rule.Sink),
    ],
  }),
  Pizza({
    id: PizzaId.QuattroStagioni, name: 'Quattro Stagioni', perk: PizzaPerk.Rotate,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.6, toppings: [ToppingArt.Stagioni], crust: Crust('#d6973f'), cost: 570, route: Route.Rare, rarity: Rarity.Rare,
    text: {
      plain: 'Each wave: dmg, tips, regrow or shield',
      enhanced: 'Each wave: stronger dmg, tips, regrow or shield',
    },
    effects: [
      Effect.Rule(Rule.Seasons),
    ],
  }),
  Pizza({
    id: PizzaId.Napoletana, name: 'Napoletana', perk: PizzaPerk.PerkBoost,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.Basil, ToppingArt.Buffalo, ToppingArt.CherryTomato, ToppingArt.Leopard], crust: Crust('#e6b86c'), cost: 520, route: Route.Pizzeria, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(
        Rule.Boost,
        Unit.Percent(5),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Arcobaleno, name: 'Arcobaleno', perk: PizzaPerk.Rainbow,
    shape: Shape.Round, base: Base.White, cheese: 0.5, toppings: [ToppingArt.RainbowArc, ToppingArt.RainbowCrust], crust: Crust('#e0a860'), cost: 750, route: Route.Rare, rarity: Rarity.Epic, finish: { glow: 0xff9ae6, sparkle: true },
    text: {
      plain: "Each wave: borrows another pizza's perk",
      enhanced: 'Each wave: borrows an enhanced perk',
    },
    effects: [
      Effect.WaveOpen(
        C(Custom.RainbowShift),
        { scope: Scope.Own },
      ),
      Effect.OnPlaced(
        C(Custom.BorrowFirst),
        { scope: Scope.Own, outlives: Outlives.OwnMoment },
      ),
      Effect.Rule(Rule.Borrow),
    ],
  }),
  Pizza({
    id: PizzaId.MysteryMeat, name: 'Mystery Meat', perk: PizzaPerk.Mystery,
    shape: Shape.Round, base: Base.Bbq, cheese: 0.6, toppings: [ToppingArt.MysteryMeat, ToppingArt.QuestionMark], crust: Crust('#b07a44'), cost: 700, route: Route.Rare, rarity: Rarity.Epic, finish: { glow: 0xb48aff, sparkle: true },
    text: {
      plain: 'A random big perk, revealed on wave 1',
      enhanced: 'A random huge perk, revealed on wave 1',
    },
    effects: [
      Effect.WaveOpen(
        C(Custom.MysteryReveal),
        { scope: Scope.Own, outlives: Outlives.OwnMoment },
      ),
      Effect.OnPlaced(
        C(Custom.MysteryFirst),
        { scope: Scope.Own, outlives: Outlives.OwnMoment },
      ),
      Effect.Rule(
        Rule.Mystery,
        Unit.Mult(0.5),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.EchoSlice, name: 'Echo Slice', perk: PizzaPerk.Echo,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.3, toppings: [ToppingArt.EchoPepperoni, ToppingArt.EchoBasil, ToppingArt.EchoGlitch], crust: Crust('#c8b8d8'), cost: 1050, route: Route.Rare, rarity: Rarity.Epic,
    finish: { glow: 0x7df9ff, ghost: true, sparkle: true },
    text: {
      plain: 'Copies the perk of the pizza beside it',
      enhanced: 'Copies the perk beside it, enhanced',
    },
    effects: [
      Effect.Rule(Rule.Echo),
    ],
  }),
];

/** Quattro Stagioni's seasons: the perk it grants each wave, with its plain and enhanced text (src/core/pizza.ts). */
export const SEASONS: PizzaPerk[] = [PizzaPerk.Damage, PizzaPerk.Coins, PizzaPerk.Regen, PizzaPerk.Shield];
