// The pizza plan's step 5, batch 2 (docs/pizza-plan.md, section 13): Act 2's Legendaries, from Summer Rush's Beach
// (Sandcastle Sam, King Honk) and its act boss, T-Rex Toes, who guards the Pizzeria's gate.
//   L4 Big Top Pie (Rare Find): King Honk's circus, its cannon firing a cream pie at the toughest foot.
//   L5 Sandcastle Citadel (Pizzeria): Sandcastle Sam's fortress, its wall soaking up stomps.
//   L6 Tidal Tiki (Milestone): the Beach's tide washing over the table.
// Their gates are in src/game/legendary.ts; their perks run in src/game/pizzaLegends.ts; their toppings are drawn in
// src/content/art/toppings-p9.ts; their auras and signatures in src/game/legendAuras.ts.
// Their card text is generated from what each declares, or written by hand in `text` (src/game/pizzaText.ts); it must fit
// the shop's table tiles and counter rows (npm run golden checks it).

import { Pizza, type PizzaType } from '../../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../../data/pizzaNames';
import { ToppingArt } from '../../../data/toppingArt';
import { Rarity } from '../../../data/rarity';
import { Action, Cond, Effect, Guard, Outlives, Pick, Scope, Unit } from '../../../effects';
import { Custom, FeetUp } from '../../../data/perkVocab';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.BigTopPie, name: 'Big Top Pie', perk: PizzaPerk.BigTopCannon,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.BigTopCanopy, ToppingArt.ClownNose, ToppingArt.Popcorn, ToppingArt.ConfettiSprinkles, ToppingArt.MarqueeCrust], crust: Crust('#e0a050'), cost: 2200, route: Route.Rare, rarity: Rarity.Legendary, act: 2,
    text: {
      plain: 'Cannon pie ×8 every 20s; all feet laugh',
      enhanced: 'Cannon pie ×8 every 13s; all feet laugh',
      scene: [8],
    },
    effects: [
      Effect.Every(
        Unit.Seconds(20),
        Action.Custom(Custom.Cannon),
      ).At(Pick.Toughest(Cond.All(FeetUp, Cond.Down(Unit.Px(120))))).TicksWhile(Cond.AnyFoot(FeetUp)),
    ],
  }),
  Pizza({
    id: PizzaId.SandcastleCitadel, name: 'Sandcastle Citadel', perk: PizzaPerk.CitadelWall,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.CitadelSand, ToppingArt.CitadelWalls, ToppingArt.Vongole, ToppingArt.Samphire, ToppingArt.SandCrust], crust: Crust('#e0a858'), cost: 2600, route: Route.Pizzeria, rarity: Rarity.Legendary, act: 2,
    text: {
      plain: 'Each wave the citadel blocks 3 stomps',
      enhanced: 'Each wave the citadel blocks 4 stomps',
      scene: [3, 4],
    },
    effects: [
      Effect.Defend(
        Guard.Wall,
        Action.Custom(Custom.CitadelWall),
      ).Scope(Scope.Field).Only(Cond.Not(Cond.Haunted)).Outlives(Outlives.Props),
      Effect.OnEnhanced(Action.Custom(Custom.CitadelPennant)).Scope(Scope.Own).Outlives(Outlives.OwnMoment),
      Effect.WaveClose(Action.Custom(Custom.CitadelDown)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
      Effect.WaveStart(Action.Custom(Custom.CitadelUp)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
    ],
  }),
  Pizza({
    id: PizzaId.TidalTiki, name: 'Tidal Tiki', perk: PizzaPerk.TidalWash,
    shape: Shape.Round, base: Base.Bbq, cheese: 0, toppings: [ToppingArt.TikiSurf, ToppingArt.GrilledPineapple, ToppingArt.TikiMask, ToppingArt.Hibiscus, ToppingArt.CoconutCrust], crust: Crust('#d89448'), cost: 2300, route: Route.Milestone, rarity: Rarity.Legendary, act: 2,
    text: {
      plain: 'Every 4th wave: feet washed up, +1 slice',
      enhanced: 'Every 3rd wave: feet washed up, +1 slice',
      scene: [1, 3, 4],
    },
    effects: [
      Effect.WaveClose(Action.Custom(Custom.TideOff)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
      Effect.WaveStart(Action.Custom(Custom.TideReady)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
      Effect.EachFrame(Action.Custom(Custom.TideTick)).Scope(Scope.Field).Outlives(Outlives.Props),
    ],
  }),
];
