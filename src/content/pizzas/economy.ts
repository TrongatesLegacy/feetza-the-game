// Economy pizzas: tips, score, combos, Golden Crusts and luck.
// Each pizza's role is worked out from what its perk declares (src/data/itemRoles.ts) and npm run golden checks it's in
// this file; the registry (src/content/pizzaData.ts) lists every pizza in its order. Declaring one: docs/pizza-plan.md,
// section 18. Their toppings' pictures are drawn in src/content/art/toppings-*.ts; their card text is generated from
// what each declares, or written by hand in `text` (src/game/pizzaText.ts).

import { C, Custom, F, Flag, Look, S } from '../../data/perkVocab';
import { tunaText } from '../../data/perkWave';
import { Pizza, some, type PizzaType } from '../../data/pizzaDefs';
import { Base, Crust, PizzaId, PizzaPerk, Route, Shape } from '../../data/pizzaNames';
import { Rarity } from '../../data/rarity';
import { ToppingArt } from '../../data/toppingArt';
import { Action, At, Cond, Effect, Enh, Grow, HitStat, Nth, Op, Pay, Rule, Scope, Stat, Unit, UnitKind } from '../../effects';

const { scale } = Unit;

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.Pepperoni, name: 'Pepperoni', perk: PizzaPerk.Coins,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Pepperoni], crust: Crust('#d48f3c'), cost: 0, route: Route.Pizzeria, rarity: Rarity.Common,
    tips: Unit.Percent(20),
  }),
  Pizza({
    id: PizzaId.BlackTruffle, name: 'Black Truffle', perk: PizzaPerk.Score,
    shape: Shape.Round, base: Base.White, cheese: 0.9, toppings: [ToppingArt.Truffle, ToppingArt.Arugula, ToppingArt.Parmesan], crust: Crust('#d79c52'), cost: 150, route: Route.Milestone, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.ScoreMult,
        Op.Add(scale(Unit.Percent(25), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.BreakfastClub, name: 'Breakfast Club', perk: PizzaPerk.Combo,
    shape: Shape.Round, base: Base.White, cheese: 0.9, toppings: [ToppingArt.Bacon, ToppingArt.Egg, ToppingArt.Cheddar], crust: Crust('#d79c4a'), cost: 80, route: Route.Special, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.ComboBonus,
        Op.Add(scale(Unit.Seconds(0.6), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PatateERosmarino, name: 'Patate e Rosmarino', perk: PizzaPerk.CoinsWave,
    shape: Shape.Round, base: Base.White, cheese: 0.6, toppings: [ToppingArt.Potato, ToppingArt.Rosemary, ToppingArt.Parmesan], crust: Crust('#dca355'), cost: 160, route: Route.Pizzeria, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.CoinsPerWave,
        Op.Add(scale(Unit.PerWave(8), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Pugliese, name: 'Pugliese', perk: PizzaPerk.TipsAbove,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.5, toppings: [ToppingArt.Onion, ToppingArt.Kalamata, ToppingArt.CherryTomato, ToppingArt.Oregano], crust: Crust('#d69a48'), cost: 230, route: Route.Rare, rarity: Rarity.Common,
    text: {
      plain: '+1 tip for every foot defeated above it',
      enhanced: '+2 tips for every foot defeated above it',
    },
    effects: [
      Effect.OnKill(
        Action.Tips(Pay.Fixed(Unit.Amount(1)), At.Foot(Unit.Px(40))),
        { scope: Scope.Target },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.TunaSweetcorn, name: 'Tuna & Sweetcorn', perk: PizzaPerk.Wave5Tips,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.6, toppings: [ToppingArt.Tuna, ToppingArt.Sweetcorn, ToppingArt.Onion], crust: Crust('#d6a04c'), cost: 190, route: Route.Rare, rarity: Rarity.Common,
    text: {
      plain: () => tunaText(false),
      enhanced: () => tunaText(true),
      scene: [5, 10],
    },
    effects: [
      Effect.WaveClear(
        Action.Seq(Action.Tips(Pay.Tuna(), At.Pizza(Unit.Px(80))), S(Look.Tuna)),
        { scope: Scope.Sum },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Mediterranean, name: 'Mediterranean', perk: PizzaPerk.FreshTips,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.45, toppings: [ToppingArt.SunDried, ToppingArt.Artichoke, ToppingArt.Kalamata, ToppingArt.Feta], crust: Crust('#d7a04e'), cost: 300, route: Route.Rare, rarity: Rarity.Common,
    effects: [
      Effect.PerHit(
        HitStat.Tips,
        Grow.Add(Unit.Percent(10)),
        { scope: Scope.Each, when: Cond.FullFresh },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.WagyuTruffle, name: 'Wagyu & Truffle', perk: PizzaPerk.ScoreAbove,
    shape: Shape.Round, base: Base.White, cheese: 0.5, toppings: [ToppingArt.Wagyu, ToppingArt.Truffle, ToppingArt.Arugula, ToppingArt.Parmesan], crust: Crust('#d29848'), cost: 270, route: Route.Milestone, rarity: Rarity.Common,
    effects: [
      Effect.PerHit(
        HitStat.Score,
        Grow.Mul(Unit.Percent(30)),
        { scope: Scope.Target },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.ChampagneBrunch, name: 'Champagne Brunch', perk: PizzaPerk.BossTips,
    shape: Shape.Round, base: Base.White, cheese: 0.4, toppings: [ToppingArt.Asparagus, ToppingArt.Egg, ToppingArt.Hollandaise, ToppingArt.Chives], crust: Crust('#e0b068'), cost: 270, route: Route.Pizzeria, rarity: Rarity.Common,
    effects: [
      Effect.PerHit(
        HitStat.Tips,
        Grow.Add(Unit.Percent(20)),
        { when: Cond.BossWave },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.GoldLeafMargherita, name: 'Gold Leaf Margherita', perk: PizzaPerk.GoldenDouble,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.55, toppings: [ToppingArt.Mozzarella, ToppingArt.Basil, ToppingArt.GoldLeaf, ToppingArt.GoldRim], crust: Crust('#e8b84a'), cost: 290, route: Route.Milestone, rarity: Rarity.Common,
    effects: [
      Effect.PerHit(
        HitStat.Tips,
        Grow.Mul(Unit.Percent(100)),
        { when: Cond.Golden },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PerfectPie, name: 'Perfect Pie', perk: PizzaPerk.PerfectTips,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.PerfectRing], crust: Crust('#dca04a'), cost: 240, route: Route.Milestone, rarity: Rarity.Common,
    text: {
      plain: '+50% tips on perfect waves',
      enhanced: '+75% tips on perfect waves',
    },
    effects: [
      Effect.WaveClear(
        Action.Seq(Action.Tips(Pay.Earned(Unit.Percent(50)), At.Pizza(Unit.Px(80))), S(Look.PerfectPie)),
        { when: Cond.All(Cond.Perfect, Cond.Earned) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.GoldenAnniversary, name: 'Golden Anniversary', perk: PizzaPerk.CrustRun,
    shape: Shape.Round, base: Base.White, cheese: 0.6, toppings: [ToppingArt.Anniv25, ToppingArt.Pearl, ToppingArt.GoldLeaf], crust: Crust('#e6b44a'), cost: 200, route: Route.Milestone, rarity: Rarity.Common,
    text: {
      plain: '+10% Golden Crusts if on table at end',
      enhanced: '+15% Golden Crusts if on table at end',
    },
    effects: [
      Effect.Rule(Rule.CrustEarner),
    ],
    table: (c) => [
      Effect.Stat(
        Stat.CrustBonus,
        Op.Add(Unit.scale(Unit.Percent(10), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SeasideFritto, name: 'Seaside Fritto', perk: PizzaPerk.LossTips,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.3, toppings: [ToppingArt.FriedCalamari, ToppingArt.Lemon, ToppingArt.Parsley], crust: Crust('#d9a24e'), cost: 190, route: Route.Rare, rarity: Rarity.Common,
    text: {
      plain: '+12% tips the wave after a slice is lost',
      enhanced: '+18% tips the wave after a slice is lost',
    },
    effects: [
      Effect.WaveStart(C(Custom.LossTipsQuip)),
      Effect.PerHit(
        HitStat.Tips,
        Grow.Add(Unit.Percent(12)),
        { when: F(Flag.LostLastWave) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.OldTownTarte, name: 'Old Town Tarte', perk: PizzaPerk.WaveTips,
    shape: Shape.Square, base: Base.White, cheese: 0.35, toppings: [ToppingArt.CaramelOnion, ToppingArt.Bacon, ToppingArt.Sage], crust: Crust('#d29c50'), cost: 160, route: Route.Rare, rarity: Rarity.Common,
    text: {
      plain: '+6 tips at the start of every wave',
      enhanced: '+9 tips at the start of every wave',
    },
    effects: [
      Effect.WaveStart(
        Action.Later(Unit.Seconds(0.7), Action.Seq(Action.Tips(Pay.Fixed(Unit.Amount(6)), At.Pizza(Unit.Px(80))), S(Look.OldTown))),
        { scope: Scope.Each },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.NewYorkSlice, name: 'New York Slice', perk: PizzaPerk.QuickTips,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Grease, ToppingArt.Oregano, ToppingArt.Chili], crust: Crust('#d79a48'), cost: 145, route: Route.Special, rarity: Rarity.Rare,
    text: {
      plain: '+1 tip per smack within 1s of the last',
      enhanced: '+2 tips per smack within 1s of the last',
    },
    stats: (c) => [
      Effect.Stat(
        Stat.QuickTips,
        Op.Add(Unit.Amount(Math.round(c))),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.FigGorgonzola, name: 'Fig & Gorgonzola', perk: PizzaPerk.CrustBonus,
    shape: Shape.Round, base: Base.White, cheese: 0.6, toppings: [ToppingArt.Arugula, ToppingArt.Gorgonzola, ToppingArt.Fig, ToppingArt.Balsamic], crust: Crust('#d4984a'), cost: 450, route: Route.Pizzeria, rarity: Rarity.Rare,
    text: {
      plain: '+15% Golden Crusts if on table at end',
      enhanced: '+23% Golden Crusts if on table at end',
    },
    stats: (c) => [
      Effect.Stat(
        Stat.CrustBonus,
        Op.Add(scale(Unit.Percent(15), c)),
      ),
    ],
    effects: [
      Effect.Rule(Rule.CrustEarner),
    ],
  }),
  Pizza({
    id: PizzaId.CaviarBianca, name: 'Caviar Bianca', perk: PizzaPerk.CrustWaves,
    shape: Shape.Round, base: Base.White, cheese: 0.5, toppings: [ToppingArt.CremeFraiche, ToppingArt.Caviar, ToppingArt.Chives], crust: Crust('#e2b46e'), cost: 600, route: Route.Pizzeria, rarity: Rarity.Rare,
    text: {
      plain: '+1 Golden Crust per 10 waves it survives',
      enhanced: '+1 Golden Crust per 7 waves it survives',
    },
    effects: [
      Effect.WaveClear(
        Action.Seq(Action.Crust(Unit.Count(1)), S(Look.GoldenCrust)),
        { scope: Scope.Alive, nth: Nth(Enh(Unit.Count(10), Unit.Count(7)), 'caviarWaves') },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.ComboKing, name: 'Combo King', perk: PizzaPerk.ComboLong,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Crown, ToppingArt.Pepperoni, ToppingArt.Salami, ToppingArt.Olive], crust: Crust('#d8983c'), cost: 160, route: Route.Special, rarity: Rarity.Rare,
    text: {
      plain: 'Combos last twice as long',
      enhanced: 'Combos last 2.5 times as long',
    },
    table: (c) => [
      Effect.Stat(
        Stat.ComboBonus,
        Op.Boost(Unit.of(UnitKind.Percent, c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PizzaPinata, name: 'Pizza Piñata', perk: PizzaPerk.Pinata,
    shape: Shape.Round, base: Base.White, cheese: 0.3, toppings: [ToppingArt.PinataCrust, ToppingArt.Candy, ToppingArt.Sprinkles], crust: Crust('#e8b070'), cost: 380, route: Route.Rare, rarity: Rarity.Rare, finish: { glow: 0xffd23f, sparkle: true },
    text: {
      plain: 'Kills above it: 20% burst into tips',
      enhanced: 'Kills above it: 30% burst into tips',
    },
    effects: [
      Effect.OnKill(
        Action.Seq(S(Look.Pinata), Action.Tips(Pay.Kill(Unit.Mult(3), Unit.Amount(6)))),
        { scope: Scope.Target, chance: Unit.Chance(20) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PiratesTreasure, name: "Pirate's Treasure", perk: PizzaPerk.Treasure,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.8, toppings: [ToppingArt.Doubloon, ToppingArt.SkullMozz, ToppingArt.Kalamata], crust: Crust('#c88a3a'), cost: 430, route: Route.Rare, rarity: Rarity.Rare, finish: { glow: 0xffc83a, sparkle: true },
    text: {
      plain: "A treasure chest on each stage's wave 4",
      enhanced: "A richer chest on each stage's wave 4",
    },
    effects: [
      Effect.WaveStart(
        Action.Later(Unit.Seconds(4.5), C(Custom.Chest)),
        { when: Cond.WaveInStage(4) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.TheGoldenPie, name: 'The Golden Pie', perk: PizzaPerk.Luck,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Pepperoni, ToppingArt.GoldLeaf, ToppingArt.Basil], crust: Crust('#e0a83e'), cost: 700, route: Route.Milestone, rarity: Rarity.Epic,
    stats: (c) => [
      Effect.Stat(
        Stat.Luck,
        Op.Add(some(c)),
      ),
    ],
    tips: Unit.Percent(15),
  }),
  Pizza({
    id: PizzaId.GoldenFleece, name: 'Golden Fleece', perk: PizzaPerk.GoldenFleece,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.FleeceCurls, ToppingArt.GoldLeaf, ToppingArt.Rosemary], crust: Crust('#e0b050'), cost: 780, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: 'Bosses and mini-bosses drop +50% tips',
      enhanced: 'Bosses and mini-bosses drop +75% tips',
    },
    effects: [
      Effect.OnKill(
        C(Custom.Fleece),
        { when: Cond.All(Cond.Boss, Cond.NotEcho) },
      ),
      Effect.PerHit(
        HitStat.Tips,
        Grow.Add(Unit.Percent(50)),
        { when: Cond.Boss },
      ),
    ],
  }),
];
