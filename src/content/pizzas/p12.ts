// The pizza plan's step 5, batch 5 (docs/pizza-plan.md, section 16): Act 5's Legendaries, from Sea and Skates' Pier
// (the Jellyfish Flip-Flop, the Kraken) and Rink (Milkshake Max, the Queen of the Rink), whose boss, the Queen, guards
// the Pizzeria's gate. Two of the draft's themes were Act 6's (the Yeti's slopes and the Cellar), so those two were
// re-themed to Act 5 with their perks and routes kept (section 16):
//   L13 Queen's Glide (Rare Find): the Queen of the Rink's glide, every smack skating on to the next foot in its lane.
//   L14 Brain Freeze (Milestone; drafted as Avalanche Pie): Milkshake Max's BRAIN FREEZE, every foot buried in it.
//   L15 Kraken's Hoard (Pizzeria; drafted as Cellar Reserve): the Kraken's treasure, growing each wave it's left alone.
// Their gates are in src/game/legendary.ts; their perks are declared on each pizza below (their numbers: ACT5 in src/data/perkVocab.ts) and run in
// src/core/legends5.ts, their looks in src/game/legendView5.ts; their toppings are drawn in
// src/content/art/toppings-p12.ts; their auras and signatures in src/game/legendAuras5.ts.
// Their card text is generated from what each declares, or written by hand in `text` (src/game/pizzaText.ts); it must fit
// the shop's table tiles and counter rows (npm run golden checks it).

import type { PizzaType } from '../../data/pizzas';
import { Pizza } from '../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../data/pizzaNames';
import { ToppingArt } from '../../data/toppingArt';
import { Rarity } from '../../data/rarity';
import { Effect, Outlives, Scope } from '../../effects';
import { ACT5, C, Custom } from '../../data/perkVocab';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.QueensGlide, name: "Queen's Glide", perk: PizzaPerk.QueenGlide,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.RinkIce, ToppingArt.NeonRibbons, ToppingArt.StarPeppers, ToppingArt.SequinPeppercorns, ToppingArt.MirrorBurrata, ToppingArt.QueenCrust], crust: Crust('#e4b46e'), cost: 2600, route: Route.Rare, rarity: Rarity.Legendary, act: 5,
    text: {
      plain: 'Smacks glide on to the next foot: ×0.5',
      enhanced: 'Smacks glide on to the next foot: ×0.75',
      scene: [ACT5.glide],
    },
    effects: [
      Effect.OnSmack(
        C(Custom.QueenGlide),
        { scope: Scope.Table },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.BrainFreeze, name: 'Brain Freeze', perk: PizzaPerk.BrainFreeze,
    shape: Shape.Round, base: Base.Pink, cheese: 0, toppings: [ToppingArt.ShakeSwirl, ToppingArt.FrostFlakes, ToppingArt.WhipRosettes, ToppingArt.ShakeCherry, ToppingArt.CandyStraw, ToppingArt.FrostRim], crust: Crust('#e8c08a'), cost: 2500, route: Route.Milestone, rarity: Rarity.Legendary, act: 5,
    text: {
      plain: 'Once a wave, a pie at 3: all frozen 4s',
      enhanced: 'Once a wave, a pie at 3: all frozen 6s',
      scene: [ACT5.freezeAt, ACT5.frozen],
    },
    effects: [
      Effect.WaveStart(
        C(Custom.FreezeReady),
        { scope: Scope.Field, outlives: Outlives.TidyUp },
      ),
      Effect.EachFrame(
        C(Custom.FreezeWatch),
        { scope: Scope.Field },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.KrakensHoard, name: "Kraken's Hoard", perk: PizzaPerk.KrakenHoard,
    shape: Shape.Round, base: Base.Ink, cheese: 0, toppings: [ToppingArt.InkSea, ToppingArt.PearlMozz, ToppingArt.BlackMussel, ToppingArt.KrakenTentacle, ToppingArt.DoubloonPotato, ToppingArt.PierCrust], crust: Crust('#b8854e'), cost: 2800, route: Route.Pizzeria, rarity: Rarity.Legendary, act: 5,
    text: {
      plain: '+5% damage a wave unstomped (max 50%)',
      enhanced: '+7.5% damage a wave unstomped (max 75%)',
      scene: [ACT5.hoardPer, 50, 75],
    },
    effects: [
      Effect.WaveClear(
        C(Custom.HoardGrow),
        { scope: Scope.Each },
      ),
      Effect.OnStomp(
        C(Custom.HoardLost),
        { scope: Scope.Target, evenIfDown: true },
      ),
      Effect.OnStomp(
        C(Custom.HoardLost),
        { scope: Scope.Own, outlives: Outlives.OwnMoment, evenIfDown: true },
      ),
    ],
  }),
];
