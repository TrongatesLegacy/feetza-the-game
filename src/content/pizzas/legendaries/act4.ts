// The pizza plan's step 5, batch 4 (docs/pizza-plan.md, section 15): Act 4's Legendaries, from Home Cooking's
// Kitchen (the Dough Boy, Nonna) and Old Town (the Pigeon King, the Gargoyle), whose boss, the Gargoyle, guards the
// Pizzeria's gate. Two of the draft's themes were other acts' (the Kraken is Act 5's, the Phantom King Act 6's), so
// those two were re-themed to Act 4 with their perks and routes kept (section 15):
//   L10 Pigeon King's Catch (Milestone; drafted as Kraken's Catch): the Pigeon King's pigeon carries a diving foot off.
//   L11 Second Rise (Pizzeria; drafted as Phantom Banquet): the Dough Boy's dough, beaten feet rising again as dough.
//   L12 Cathedral Crust (Chef's Special): the Gargoyle's cathedral, each pizza's first stomp a wave turned to stone.
// Their gates are in src/game/legendary.ts; their perks are declared on each pizza below and run in
// src/core/legends4.ts, their looks in src/game/legendView4.ts; their toppings are drawn in
// src/content/art/toppings-p11.ts; their auras and signatures in src/game/legendAuras4.ts.
// Their card text is generated from what each declares, or written by hand in `text` (src/game/pizzaText.ts); it must fit
// the shop's table tiles and counter rows (npm run golden checks it).

import { Pizza, type PizzaType } from '../../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../../data/pizzaNames';
import { ToppingArt } from '../../../data/toppingArt';
import { Rarity } from '../../../data/rarity';
import { Action, Ally, Cond, Effect, Guard, Outlives, Pick, Scope } from '../../../effects';
import { ACT4, Catchable, Custom, FeetUp, Risable } from '../../../data/perkVocab';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.PigeonKingsCatch, name: "Pigeon King's Catch", perk: PizzaPerk.PigeonCatch,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.PiazzaCobbles, ToppingArt.CrumbTrail, ToppingArt.RoyalFeather, ToppingArt.KingsCrown, ToppingArt.LamplitCrust], crust: Crust('#d49a52'), cost: 2500, route: Route.Milestone, rarity: Rarity.Legendary, act: 4,
    text: {
      plain: 'Every 10s a pigeon carries off a diver',
      enhanced: 'Every 7s a pigeon carries off a diver',
    },
    effects: [
      Effect.Every(
        ACT4.catchEvery,
        Action.Custom(Custom.PigeonCatch),
      ).At(Pick.Front(Catchable)).TicksWhile(Cond.AnyFoot(FeetUp)),
    ],
  }),
  Pizza({
    id: PizzaId.SecondRise, name: 'Second Rise', perk: PizzaPerk.DoughRise,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.ProvedDough, ToppingArt.RicottaClouds, ToppingArt.ConfitTomato, ToppingArt.DoughKnots, ToppingArt.Basil, ToppingArt.FlourDust, ToppingArt.RisenCrust], crust: Crust('#e8bf7a'), cost: 2700, route: Route.Pizzeria, rarity: Rarity.Legendary, act: 4,
    text: {
      plain: 'Beaten feet rise 6s as dough: bite ×0.5',
      enhanced: 'Beaten feet rise 6s as dough: bite ×0.75',
      scene: [ACT4.riseFor, ACT4.bite],
    },
    effects: [
      Effect.OnKill(Action.Summon(Ally.RisenDough)).Only(Risable),
      Effect.EachFrame(Action.Custom(Custom.DoughTick)).Scope(Scope.Field).Outlives(Outlives.Props),
      Effect.WaveClose(Action.Custom(Custom.DoughDown)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
    ],
  }),
  Pizza({
    id: PizzaId.CathedralCrust, name: 'Cathedral Crust', perk: PizzaPerk.StoneFirst,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.RoseWindow, ToppingArt.StoneMushroom, ToppingArt.GargoyleWing, ToppingArt.StoneDust, ToppingArt.CathedralRim], crust: Crust('#b8ad9a'), cost: 760, route: Route.Special, rarity: Rarity.Legendary, act: 4,
    text: {
      plain: "Every pie's first stomp a wave: stone",
      enhanced: "Every pie's first 2 stomps a wave: stone",
      scene: [ACT4.stones],
    },
    effects: [
      Effect.Defend(
        Guard.Early,
        Action.Custom(Custom.CathedralStone),
      ).Scope(Scope.Field).Only(Cond.All(Cond.Alive, Cond.Not(Cond.Haunted))),
      Effect.WaveStart(Action.Custom(Custom.CathedralUp)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
      Effect.EachFrame(Action.Custom(Custom.CathedralTick)).Scope(Scope.Field).Outlives(Outlives.Props),
      Effect.WaveClose(Action.Custom(Custom.CathedralDown)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
    ],
  }),
];
