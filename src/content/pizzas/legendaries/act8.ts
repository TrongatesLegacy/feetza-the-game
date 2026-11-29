// The pizza plan's step 5, batch 8 (docs/pizza-plan.md, section 20): Act 8's Legendaries, from the Norse act's
// Jotunheim Ice Fields (Fenrir, Thrym) and the Bifröst (Jörmungandr, Surtr). All three fit Act 8 as drafted:
//   L19 Bifröst Rainbow (Pizzeria, once Surtr is beaten on Hot or hotter): the Bifröst itself, Heimdall's horn at
//       its end and Surtr's fire at the other; each wave its rainbow links the weakest pizza and the strongest, and a
//       stomp on one is split across both (the bridge holds: a share that would finish a pie crosses to the other).
//   L20 Hammer Feast (Milestone: land 500 crits in Act 8 on Hot or hotter): Thrym's wedding feast in Jotunheim, where
//       Thor ate the ox and the eight salmon and got his hammer back; every 12th smack calls his lightning, chaining
//       through 6 feet (×3).
//   L21 Valhalla Feast (Chef's Special): the feast of the fallen, the boar Sæhrímnir that's eaten every night and
//       whole again by morning; once a run, a pizza lost for good, every other pizza regrows to full.
// Their gates are in src/game/legendary.ts; their perks are declared on each pizza below (their numbers: ACT8 in
// src/data/perkVocab.ts) and run in src/core/legends8.ts, their looks in src/game/legendView8.ts; their toppings are
// drawn in src/content/art/toppings-act8.ts; their auras and signatures in src/game/legendAuras8.ts.
// Their card text is written by hand in `text` (src/game/pizzaText.ts: one-offs read worse generated); it must fit
// the shop's table tiles and counter rows (npm run golden checks it).

import { Pizza, type PizzaType } from '../../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../../data/pizzaNames';
import { ToppingArt } from '../../../data/toppingArt';
import { Rarity } from '../../../data/rarity';
import { Action, Effect, Outlives, Scope } from '../../../effects';
import { ACT8, Custom } from '../../../data/perkVocab';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.BifrostRainbow, name: 'Bifröst Rainbow', perk: PizzaPerk.BifrostSplit,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.PrismCream, ToppingArt.BifrostArc, ToppingArt.PrismSalt, ToppingArt.SurtrEmbers, ToppingArt.GjallarHorn, ToppingArt.PrismCrust], crust: Crust('#d8b878'), cost: 2850, route: Route.Pizzeria, rarity: Rarity.Legendary, act: 8,
    text: {
      plain: 'A rainbow links 2 pizzas: stomps split',
      enhanced: 'A rainbow links 3 pizzas: stomps split',
      scene: [ACT8.links],
    },
    effects: [
      Effect.WaveStart(Action.Custom(Custom.BifrostUp)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
      Effect.Soften(Action.Custom(Custom.BifrostSplit)).Scope(Scope.Field),
      Effect.EachFrame(Action.Custom(Custom.BifrostTick)).Scope(Scope.Field).Outlives(Outlives.Props),
      Effect.WaveClose(Action.Custom(Custom.BifrostDown)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
    ],
  }),
  Pizza({
    id: PizzaId.HammerFeast, name: 'Hammer Feast', perk: PizzaPerk.HammerBolt,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.RimeBase, ToppingArt.OxRoast, ToppingArt.SalmonEight, ToppingArt.BoltPeppers, ToppingArt.MjolnirHammer, ToppingArt.StormCrust], crust: Crust('#b89a72'), cost: 2600, route: Route.Milestone, rarity: Rarity.Legendary, act: 8,
    text: {
      plain: 'Every 12th smack: lightning chains 6 feet ×3',
      enhanced: 'Every 8th smack: lightning chains 6 feet ×3',
      scene: [ACT8.boltHits, ACT8.bolt],
    },
    effects: [
      Effect.OnSmack(Action.Custom(Custom.HammerBolt)).Scope(Scope.Each).Nth(ACT8.boltEvery, 'hammerN'),
    ],
  }),
  Pizza({
    id: PizzaId.ValhallaFeast, name: 'Valhalla Feast', perk: PizzaPerk.ValhallaRegrow,
    shape: Shape.Round, base: Base.Bbq, cheese: 0, toppings: [ToppingArt.GoldMead, ToppingArt.BoarRoast, ToppingArt.HoneyRunes, ToppingArt.ValkyrieSage, ToppingArt.MeadHorn, ToppingArt.ShieldRoofCrust], crust: Crust('#e0a848'), cost: 790, route: Route.Special, rarity: Rarity.Legendary, act: 8,
    text: {
      plain: 'Once a run, a pizza lost: the rest regrow full',
      enhanced: 'Once a run, a pizza lost: the rest regrow, +1 shield',
      scene: [ACT8.feastShield],
    },
    effects: [
      Effect.OnLost(Action.Custom(Custom.ValhallaFeast)).Scope(Scope.Field).Outlives(Outlives.OwnMoment),
      Effect.OnPlaced(Action.Custom(Custom.ValhallaMark)).Scope(Scope.Own).Outlives(Outlives.OwnMoment),
    ],
  }),
];
