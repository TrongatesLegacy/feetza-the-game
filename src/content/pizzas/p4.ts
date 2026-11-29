// The pizza plan's step 3 (docs/pizza-plan.md): 10 new Commons and 2 new Rares, all Rare Finds, each inspired by a
// place or a fight. Their perks run in src/game/pizzaPerks.ts (stat bumps in src/game/Run.ts); their new toppings
// are drawn in src/content/art/toppings-p4.ts. Their card text
// is generated from what each declares, or written by hand in `text` (src/game/pizzaText.ts).

import type { PizzaType } from '../../data/pizzas';
import { Pizza } from '../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../data/pizzaNames';
import { ToppingArt } from '../../data/toppingArt';
import { Rarity } from '../../data/rarity';
import { Action, Area, At, Cond, Effect, Enh, Grow, Guard, HitStat, Op, Pay, Rule, Scope, SlowStack, Stat, Status, Unit } from '../../effects';
import { C, Custom, F, Flag, Look, S, Standing } from '../../data/perkVocab';

const { scale } = Unit;

export const pizzas: PizzaType[] = [
  // ——— Commons (Rare Finds, 150–300 crusts) ———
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
    id: PizzaId.BluePlateSpecial, name: 'Blue Plate Special', perk: PizzaPerk.BluePlate,
    shape: Shape.Round, base: Base.Bbq, cheese: 0.8, toppings: [ToppingArt.Beef, ToppingArt.Cheddar, ToppingArt.CrinkleFry, ToppingArt.Pickle], crust: Crust('#d39446'), cost: 260, route: Route.Rare, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.Damage,
        Op.Boost(scale(Unit.Percent(5), c)),
      ),
      Effect.Stat(
        Stat.CoinMult,
        Op.Add(scale(Unit.Percent(5), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.LodgeFonduePie, name: 'Lodge Fondue Pie', perk: PizzaPerk.FondueStick,
    shape: Shape.Round, base: Base.White, cheese: 0.3, toppings: [ToppingArt.Potato, ToppingArt.FondueSwirl, ToppingArt.BreadCube, ToppingArt.Pickle], crust: Crust('#c98a40'), cost: 210, route: Route.Rare, rarity: Rarity.Common,
    text: {
      plain: 'Feet that stomp it stick for 0.3s',
      enhanced: 'Feet that stomp it stick for 0.5s',
    },
    effects: [
      Effect.OnStomp(
        Action.Seq(Action.Apply(Status.Stun(Enh(Unit.Seconds(0.3), Unit.Seconds(0.5)))), S(Look.Fondue)),
        { scope: Scope.Target, when: Cond.Not(Cond.Boss) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.RooftopRosemary, name: 'Rooftop Rosemary', perk: PizzaPerk.RoofKnock,
    shape: Shape.Round, base: Base.White, cheese: 0.5, toppings: [ToppingArt.Rosemary, ToppingArt.Ricotta, ToppingArt.Honeycomb, ToppingArt.HoneyDrizzle], crust: Crust('#dcaa58'), cost: 170, route: Route.Rare, rarity: Rarity.Common,
    effects: [
      Effect.PerHit(
        HitStat.Knock,
        Grow.Mul(Unit.Percent(8)),
        { scope: Scope.Target },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.StargazerCalzone, name: 'Stargazer Calzone', perk: PizzaPerk.Stargazer,
    shape: Shape.Calzone, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.StarCalzone], crust: Crust('#c8945a'), cost: 290, route: Route.Rare, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.CritChance,
        Op.Add(scale(Unit.Chance(3), c)),
      ),
      Effect.Stat(
        Stat.CritMult,
        Op.Add(scale(Unit.Percent(10), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.RinksidePretzelPie, name: 'Rinkside Pretzel Pie', perk: PizzaPerk.KillRush,
    shape: Shape.Round, base: Base.White, cheese: 0.7, toppings: [ToppingArt.Sausage, ToppingArt.PretzelKnot, ToppingArt.MustardZigzag], crust: Crust('#a8602a'), cost: 220, route: Route.Rare, rarity: Rarity.Common,
    text: {
      plain: 'Smacks 5% faster for 3s after a kill',
      enhanced: 'Smacks 8% faster for 3s after a kill',
      scene: [3],
    },
    effects: [
      Effect.OnKill(C(Custom.KillRush)),
      Effect.PerHit(
        HitStat.ExtraDouble,
        Grow.Add(Unit.Percent(5)),
        { scope: Scope.Each, when: F(Flag.Rushing) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.RacletteRun, name: 'Raclette Run', perk: PizzaPerk.HalfStomp,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.Potato, ToppingArt.Raclette, ToppingArt.Pickle, ToppingArt.WhiteOnion], crust: Crust('#d8a656'), cost: 240, route: Route.Rare, rarity: Rarity.Common,
    text: {
      plain: '1st stomp on it each wave: half a slice',
      enhanced: 'First 2 stomps each wave: half a slice',
      scene: [1, 2],
    },
    effects: [
      Effect.Soften(
        C(Custom.HalfStomp),
        { scope: Scope.Target },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.CellarMushroomMedley, name: 'Cellar Mushroom Medley', perk: PizzaPerk.UndeadDmg,
    shape: Shape.Round, base: Base.White, cheese: 0.6, toppings: [ToppingArt.Mushroom, ToppingArt.Porcini, ToppingArt.Chanterelle, ToppingArt.Sage], crust: Crust('#c48c48'), cost: 200, route: Route.Rare, rarity: Rarity.Common,
    effects: [
      Effect.PerHit(
        HitStat.Damage,
        Grow.Mul(Unit.Percent(10)),
        { when: Cond.Undead },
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

  // ——— Rares (Rare Finds, 350–600 crusts) ———
  Pizza({
    id: PizzaId.GraniteCrust, name: 'Granite Crust', perk: PizzaPerk.StoneStomp,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.6, toppings: [ToppingArt.Mozzarella, ToppingArt.Kalamata, ToppingArt.BlackGarlic, ToppingArt.Basil, ToppingArt.GraniteFleck], crust: Crust('#a49a8a'), cost: 520, route: Route.Rare, rarity: Rarity.Rare, finish: { glow: 0xcfc6b4, sparkle: true },
    text: {
      plain: 'Once a wave a stomp on it turns to stone',
      enhanced: 'Once a wave a stomp turns to stone: 1.5s',
      scene: [1.5],
    },
    effects: [
      Effect.Defend(
        Guard.Wall,
        C(Custom.Stone),
        { scope: Scope.Target, oncePerWave: 'stoneWave' },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.DiscoDinerPie, name: 'Disco Diner Pie', perk: PizzaPerk.DanceBeat,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.VinylPepperoni, ToppingArt.GreenPepper, ToppingArt.RedPepper, ToppingArt.Basil], crust: Crust('#d8983e'), cost: 450, route: Route.Rare, rarity: Rarity.Rare, finish: { glow: 0xff5ad8, sparkle: true },
    text: {
      plain: 'Every 30s a dance beat slows feet 30%',
      enhanced: 'Every 20s a dance beat slows feet 30%',
    },
    effects: [
      Effect.Every(
        Unit.Seconds(30),
        Action.Seq(S(Look.DanceBreak), Action.Area(Area.Field(Standing), Action.Seq(Action.Apply(Status.Slow(Unit.Seconds(2), Unit.Percent(30), { stack: SlowStack.Strongest, fixed: true })), S(Look.DanceNote)))),
        { fireIf: Cond.AnyFoot(Standing) },
      ),
    ],
  }),
];
