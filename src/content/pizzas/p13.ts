// The pizza plan's step 5, batch 6 (docs/pizza-plan.md, section 17): Act 6's Legendaries, from Cold and Dark's Slopes
// (the Lumberjack, the Yeti) and Cellar (the Poltergeist, the Phantom King), whose boss, the Phantom King, guards the
// Pizzeria's gate. The draft had one Act 6 Legendary (Hammy Ha) and five for Act 9, so two of Act 9's spare drafts
// moved here with their perks and routes, re-themed to Act 6 (section 17):
//   L27 Hammy Ha (Rare Find): its charge on the Slopes, Alpine speck glowing, then the HA! beam up its lane.
//   L26 The Witching Hour (Pizzeria; drafted as Hourglass of Kronos): the Phantom King's haunted clock in the Cellar,
//       rewinding a stomp once a wave.
//   L22 Yeti's Igloo (Pizzeria; drafted as Ambrosia): on boss waves the Yeti packs an igloo of snow round every pie.
// Their gates are in src/game/legendary.ts; their perks are declared on each pizza below (their numbers: ACT6 in src/data/perkVocab.ts) and run in
// src/core/legends6.ts, their looks in src/game/legendView6.ts; their toppings are drawn in
// src/content/art/toppings-p13.ts; their auras and signatures in src/game/legendAuras6.ts.
// Their card text is generated from what each declares, or written by hand in `text` (src/game/pizzaText.ts); it must fit
// the shop's table tiles and counter rows (npm run golden checks it).

import type { PizzaType } from '../../data/pizzas';
import { Pizza } from '../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../data/pizzaNames';
import { ToppingArt } from '../../data/toppingArt';
import { Rarity } from '../../data/rarity';
import { Cond, Effect, Guard, Outlives, Pick, Scope } from '../../effects';
import { ACT6, Beamable, C, Custom, FeetUp } from '../../data/perkVocab';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.HammyHa, name: 'Hammy Ha', perk: PizzaPerk.HammyBeam,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.KiMelt, ToppingArt.SpeckRibbons, ToppingArt.PinkOnionRings, ToppingArt.HamSparks, ToppingArt.KiOrb, ToppingArt.ChargeCrust], crust: Crust('#e2a860'), cost: 2700, route: Route.Rare, rarity: Rarity.Legendary, act: 6,
    text: {
      plain: 'Every 20s a HA! beam up its lane: ×6',
      enhanced: 'Every 13s a HA! beam up its lane: ×6',
      scene: [ACT6.beam],
    },
    effects: [
      Effect.Every(
        ACT6.beamEvery,
        C(Custom.HammyCharge),
        { tickIf: Cond.AnyFoot(FeetUp), at: Pick.Front(Beamable) },
      ),
      Effect.WaveClose(
        C(Custom.HammyDown),
        { scope: Scope.Field, outlives: Outlives.TidyUp },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.TheWitchingHour, name: 'The Witching Hour', perk: PizzaPerk.StompRewind,
    shape: Shape.Round, base: Base.Moon, cheese: 0, toppings: [ToppingArt.ClockDial, ToppingArt.GhostMozz, ToppingArt.CandleScamorza, ToppingArt.SandCrumbs, ToppingArt.CobwebCheese, ToppingArt.ClockCrust], crust: Crust('#b08a52'), cost: 2900, route: Route.Pizzeria, rarity: Rarity.Legendary, act: 6,
    text: {
      plain: 'Once a wave a stomp rewinds: slice back',
      enhanced: 'Twice a wave a stomp rewinds: slice back',
    },
    effects: [
      Effect.WaveStart(
        C(Custom.RewindReady),
        { scope: Scope.Field, outlives: Outlives.TidyUp },
      ),
      Effect.OnStomp(
        C(Custom.Rewind),
        { scope: Scope.Field, when: Cond.Not(Cond.Haunted), evenIfDown: true },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.YetisIgloo, name: "Yeti's Igloo", perk: PizzaPerk.BossIgloo,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.PowderRicotta, ToppingArt.PineSprigs, ToppingArt.FrostedBlueberries, ToppingArt.YetiFur, ToppingArt.IglooMozz, ToppingArt.SnowBlockCrust], crust: Crust('#dcb27a'), cost: 2800, route: Route.Pizzeria, rarity: Rarity.Legendary, act: 6,
    text: {
      plain: "Boss waves: each pie's igloo blocks 2",
      enhanced: "Boss waves: each pie's igloo blocks 3",
      scene: [ACT6.igloo],
    },
    effects: [
      Effect.WaveStart(
        C(Custom.IglooUp),
        { scope: Scope.Field, outlives: Outlives.TidyUp },
      ),
      Effect.Defend(
        Guard.Wall,
        C(Custom.IglooWall),
        { scope: Scope.Field, when: Cond.Not(Cond.Haunted), outlives: Outlives.Props },
      ),
      Effect.EachFrame(
        C(Custom.IglooTick),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
      Effect.WaveClose(
        C(Custom.IglooDown),
        { scope: Scope.Field, outlives: Outlives.TidyUp },
      ),
    ],
  }),
];
