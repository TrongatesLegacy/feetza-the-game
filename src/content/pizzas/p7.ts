// The pizza plan's step 4, batch 3 (docs/pizza-plan.md, section 11): the 6 Epic milestone pizzas (E19–E24), each
// inspired by Act 8's Norse bosses (Fenrir, the Bifröst, the Skald, Thrym, Surtr, Jörmungandr), and the Epic Rare Find
// E25 Echo Slice (the Echo Phantom). The milestones' goals are in MILESTONES (src/data/meta.ts): they took over six of
// the goals whose Rare pizzas moved off milestones in step 1. A milestone prize isn't sold: its cost only sorts it.
// Echo Slice is found on the new-run screen and bought there with crusts. Their perks run in src/game/pizzaPerks.ts;
// their new toppings are drawn in src/content/art/toppings-p7.ts from each boss's art.
// Their card text is generated from what each declares, or written by hand in `text` (src/game/pizzaText.ts); it must fit
// the shop's table tiles and counter rows (npm run golden checks it).

import type { PizzaType } from '../../data/pizzas';
import { Pizza } from '../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../data/pizzaNames';
import { ToppingArt } from '../../data/toppingArt';
import { Rarity } from '../../data/rarity';
import { Action, Cond, Effect, Grow, HitStat, Outlives, Rule, Scope, Unit } from '../../effects';
import { By, C, Custom, Factor } from '../../data/perkVocab';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.FenrirsHowl, name: "Fenrir's Howl", perk: PizzaPerk.FenrirHowl,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.WolfPrints, ToppingArt.Sausage, ToppingArt.GleipnirChain, ToppingArt.BlackPepper], crust: Crust('#9a7e62'), cost: 800, route: Route.Milestone, rarity: Rarity.Epic,
    text: {
      plain: 'Pizza lost: every foot flees to the top',
      enhanced: 'Pizza lost: all feet flee, stunned 1s',
      scene: [1],
    },
    effects: [
      Effect.OnLost(
        C(Custom.FenrirHowl),
        { scope: Scope.Field, outlives: Outlives.OwnMoment },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.RainbowBridge, name: 'Rainbow Bridge', perk: PizzaPerk.BridgeLane,
    shape: Shape.Round, base: Base.White, cheese: 0.12, toppings: [ToppingArt.BifrostSpan, ToppingArt.StarDust, ToppingArt.Basil], crust: Crust('#d8b890'), cost: 900, route: Route.Milestone, rarity: Rarity.Epic,
    text: {
      plain: 'Each wave a lane is bridged: +40% damage',
      enhanced: 'Each wave a lane is bridged: +60% damage',
      scene: [40, 60],
    },
    effects: [
      Effect.WaveStart(
        C(Custom.BridgeUp),
        { scope: Scope.Field },
      ),
      Effect.EachFrame(
        C(Custom.BridgeTick),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
      Effect.PerHit(
        HitStat.Damage,
        By(Factor.Bridge),
        { scope: Scope.Field },
      ),
      Effect.OnSmack(
        C(Custom.BridgeSparks),
        { scope: Scope.Field },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SkaldsSaga, name: "Skald's Saga", perk: PizzaPerk.SkaldSaga,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.12, toppings: [ToppingArt.MeadGlaze, ToppingArt.SkaldRunes, ToppingArt.Salami, ToppingArt.Onion], crust: Crust('#c8913a'), cost: 850, route: Route.Milestone, rarity: Rarity.Epic,
    text: {
      plain: '+3% damage per boss beaten this run',
      enhanced: '+4.5% damage per boss beaten this run',
      scene: [3, 4.5],
    },
    effects: [
      Effect.OnKill(
        Action.Later(Unit.Seconds(1.6), C(Custom.SagaVerse)),
        { when: Cond.All(Cond.NotEcho, Cond.Not(Cond.Decoy), Cond.TrueBoss) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Frostbite, name: 'Frostbite', perk: PizzaPerk.Frostbite,
    shape: Shape.Round, base: Base.Moon, cheese: 0, toppings: [ToppingArt.ThrymIce, ToppingArt.HailPearls, ToppingArt.Rosemary], crust: Crust('#b8c8d8'), cost: 750, route: Route.Milestone, rarity: Rarity.Epic,
    text: {
      plain: 'Chilled or frozen feet take +25% damage',
      enhanced: 'Chilled or frozen feet take +38% damage',
    },
    effects: [
      Effect.PerHit(
        HitStat.Damage,
        Grow.Mul(Unit.Percent(25)),
        { when: Cond.Cold },
      ),
      Effect.OnSmack(
        C(Custom.FrostSparks),
        { when: Cond.Cold },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SurtrsEmberCrust, name: "Surtr's Ember Crust", perk: PizzaPerk.SurtrSpread,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.MuspelCoals, ToppingArt.SurtrBlade, ToppingArt.Chili], crust: Crust('#5a2a1a'), cost: 950, route: Route.Milestone, rarity: Rarity.Epic,
    text: {
      plain: 'Burning kills spread fire to a neighbour',
      enhanced: 'Burning kills spread fire to 2 feet',
      scene: [2],
    },
    effects: [
      Effect.OnKill(
        C(Custom.SpreadFire),
        { when: Cond.All(Cond.NotEcho, Cond.Burning) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SerpentsCoil, name: "Serpent's Coil", perk: PizzaPerk.SerpentCoil,
    shape: Shape.Round, base: Base.Pesto, cheese: 0.05, toppings: [ToppingArt.JormCoil, ToppingArt.VenomDrops, ToppingArt.Shrimp], crust: Crust('#b8a070'), cost: 1000, route: Route.Milestone, rarity: Rarity.Epic,
    text: {
      plain: 'Once a wave: first diver coiled, held 3s',
      enhanced: 'First diver each wave: coiled 4.5s',
      scene: [3, 4.5],
    },
    effects: [
      Effect.EachFrame(
        C(Custom.CoilTick),
        { scope: Scope.Field },
      ),
      Effect.EachFrame(
        C(Custom.CoilHold),
        { scope: Scope.Field, outlives: Outlives.Props },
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
