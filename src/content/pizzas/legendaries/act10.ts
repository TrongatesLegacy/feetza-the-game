// The pizza plan's step 5, batch 10 (docs/pizza-plan.md, section 22): Act 10's Legendaries, the last three, from the
// finale's Oven Between Worlds (the Mirror Peel, the Sole Proprietor) and the First Pizzeria (the Ghost of Feet
// Future, the Sole Proprietor Unbound). All three fit Act 10 as drafted:
//   L28 The Proprietor's Deed (Milestone: beat the Sole Proprietor on Hot or hotter, wave 95: his shift seen out): the
//       deed to the pizzeria, out of his own hand; +50% tips, and every shop has one topping card free.
//   L29 Oven Between Worlds (Chef's Special): the great oven torn loose between the worlds, its mouth a vortex onto
//       every world the run went through; each wave it borrows the power of a random other Legendary.
//   L30 The Very First Slice (Rare Find, once Act 10 is cleared on any heat): the first pizza of all, baked at the
//       First Pizzeria before the first sunrise; every other pizza's perk is 25% stronger, and once a run the table
//       survives a loss that would end it.
// Their gates are in src/game/legendary.ts; their perks are declared on each pizza below (their numbers: ACT10 in
// src/data/perkVocab.ts) and run in src/core/legends10.ts (the deed's card the shop's, src/scenes/GameScene.ts), their
// looks in src/game/legendView10.ts; their toppings are drawn in src/content/art/toppings-act10.ts; their auras and
// signatures in src/game/legendAuras10.ts.
// Their card text is written by hand in `text` (src/game/pizzaText.ts: one-offs read worse generated); it must fit
// the shop's table tiles and counter rows (npm run golden checks it).

import { Pizza, type PizzaType } from '../../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../../data/pizzaNames';
import { ToppingArt } from '../../../data/toppingArt';
import { Rarity } from '../../../data/rarity';
import { Action, Cond, Effect, Grow, HitStat, Op, Outlives, Rule, Scope, Stat } from '../../../effects';
import { ACT10, Custom } from '../../../data/perkVocab';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.ProprietorsDeed, name: "The Proprietor's Deed", perk: PizzaPerk.DeedTips,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.LedgerBechamel, ToppingArt.InkTruffle, ToppingArt.CoinPotatoes, ToppingArt.RedTapePeppers, ToppingArt.DeedScroll, ToppingArt.GildedCrust], crust: Crust('#d8a850'), cost: 2800, route: Route.Milestone, rarity: Rarity.Legendary, act: 10,
    text: {
      plain: '+50% tips, and a free card every shop',
      enhanced: '+75% tips, and a free card every shop',
      scene: [ACT10.deedTips, ACT10.deedTipsEnhanced],
    },
    stats: () => [
      Effect.Stat(
        Stat.FreeItem,
        Op.On(),
      ),
    ],
    effects: [
      // (never a boss's Ghost echo or one of several of a boss while another stands: they pay a tenth)
      Effect.PerHit(
        HitStat.Tips,
        Grow.Add(ACT10.deedTips),
        { when: Cond.NotEcho },
      ),
      Effect.WaveClear(Action.Custom(Custom.DeedStamp)).Scope(Scope.Field),
    ],
  }),
  Pizza({
    id: PizzaId.OvenBetweenWorlds, name: 'Oven Between Worlds', perk: PizzaPerk.OvenWorlds,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.EmberSauce, ToppingArt.CoalOlives, ToppingArt.GlitchPeppers, ToppingArt.HeatBasil, ToppingArt.OvenPortal, ToppingArt.FirebrickCrust], crust: Crust('#a8583a'), cost: 800, route: Route.Special, rarity: Rarity.Legendary, act: 10,
    text: {
      plain: "Each wave: a random Legendary's power",
      enhanced: "Each wave: a Legendary's power, enhanced",
    },
    effects: [
      Effect.WaveOpen(Action.Custom(Custom.OvenShift)).Scope(Scope.Own),
      Effect.OnPlaced(Action.Custom(Custom.OvenFirst)).Scope(Scope.Own).Outlives(Outlives.OwnMoment),
      Effect.Rule(Rule.Worlds),
    ],
  }),
  Pizza({
    id: PizzaId.VeryFirstSlice, name: 'The Very First Slice', perk: PizzaPerk.FirstSlice,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.DawnTomato, ToppingArt.GoldenOil, ToppingArt.FirstMozzarella, ToppingArt.FirstBasil, ToppingArt.FirstCut, ToppingArt.DawnCrust], crust: Crust('#e0a050'), cost: 3000, route: Route.Rare, rarity: Rarity.Legendary, act: 10,
    text: {
      plain: 'Other perks +25%; once, survive defeat',
      enhanced: 'Other perks +38%; once, survive defeat',
      scene: [ACT10.firstBoost, ACT10.firstBoostEnhanced],
    },
    effects: [
      // every other pizza's perk is 25% stronger: Napoletana's boost (Rule.Boost), the strength every perk reads
      Effect.Rule(
        Rule.Boost,
        ACT10.firstBoost,
      ),
      Effect.WaveStart(Action.Custom(Custom.FirstLight)).Scope(Scope.Field),
      // the last stand: armed as it's destroyed with its perk on (cleared first every time), held by the scene's
      // last loss (src/core/legends10.ts lastStand)
      Effect.OnDestroyed(Action.Custom(Custom.FirstSliceClear)).Scope(Scope.Own).Outlives(Outlives.OwnMoment),
      Effect.OnDestroyed(Action.Custom(Custom.FirstSliceArm)).Scope(Scope.Own),
      // (placed after the run's last stand: its aura shows it spent)
      Effect.OnPlaced(Action.Custom(Custom.FirstSliceMark)).Scope(Scope.Own).Outlives(Outlives.OwnMoment),
    ],
  }),
];
