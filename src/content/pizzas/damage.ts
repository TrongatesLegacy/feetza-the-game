// Damage pizzas: smack damage, crits, reach, double smacks and damage against some feet.
// Each pizza's role is worked out from what its perk declares (src/data/itemRoles.ts) and npm run golden checks it's in
// this file; the registry (src/content/pizzaData.ts) lists every pizza in its order. Declaring one: docs/pizza-plan.md,
// section 18. Their toppings' pictures are drawn in src/content/art/toppings-*.ts; their card text is generated from
// what each declares, or written by hand in `text` (src/game/pizzaText.ts).

import { By, C, Custom, F, Factor, Flag, Look, S } from '../../data/perkVocab';
import { Pizza, countOf, type PizzaType } from '../../data/pizzaDefs';
import { Base, Crust, PizzaId, PizzaPerk, Route, Shape } from '../../data/pizzaNames';
import { Rarity } from '../../data/rarity';
import { ToppingArt } from '../../data/toppingArt';
import { Action, Cond, Effect, Enh, Grow, Grows, HitStat, Nth, Op, Outlives, Rule, Scope, Stat, Unit } from '../../effects';

const { scale } = Unit;

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.Margherita, name: 'Margherita', perk: PizzaPerk.Damage,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.55, toppings: [ToppingArt.Mozzarella, ToppingArt.Basil], crust: Crust('#d9963f'), cost: 0, route: Route.Pizzeria, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.Damage,
        Op.Boost(scale(Unit.Percent(10), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Hawaiian, name: 'Hawaiian', perk: PizzaPerk.Explode,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Ham, ToppingArt.Pineapple], crust: Crust('#dc9a48'), cost: 40, route: Route.Special, rarity: Rarity.Common,
    text: {
      plain: 'Smacked-down feet explode (15 dmg)',
      enhanced: 'Smacked-down feet explode (23 dmg)',
    },
    stats: (c) => [
      Effect.Stat(
        Stat.ExplodeDmg,
        Op.Add(scale(Unit.Amount(15), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.BBQChicken, name: 'BBQ Chicken', perk: PizzaPerk.Crit,
    shape: Shape.Round, base: Base.Bbq, cheese: 1, toppings: [ToppingArt.Chicken, ToppingArt.Onion, ToppingArt.Bbq], crust: Crust('#c9843a'), cost: 75, route: Route.Special, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.CritChance,
        Op.Add(scale(Unit.Chance(6), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Nduja, name: 'Nduja', perk: PizzaPerk.Splash,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.8, toppings: [ToppingArt.Basil, ToppingArt.Nduja], crust: Crust('#d4923e'), cost: 200, route: Route.Pizzeria, rarity: Rarity.Common,
    text: {
      plain: 'Smacks splash 4 dmg onto nearby feet',
      enhanced: 'Smacks splash 6 dmg onto nearby feet',
    },
    stats: (c) => [
      Effect.Stat(
        Stat.SplashDmg,
        Op.Add(scale(Unit.Amount(4), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.HotHoneyPepperoni, name: 'Hot Honey Pepperoni', perk: PizzaPerk.BigHurt,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Chili, ToppingArt.CupPepperoni, ToppingArt.HoneyDrizzle], crust: Crust('#cf8a3a'), cost: 180, route: Route.Pizzeria, rarity: Rarity.Common,
    text: {
      plain: '+15% damage to feet above half HP',
      enhanced: '+23% damage to feet above half HP',
    },
    stats: (c) => [
      Effect.Stat(
        Stat.BigHurt,
        Op.Add(scale(Unit.Percent(15), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Puttanesca, name: 'Puttanesca', perk: PizzaPerk.TenthCrit,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.Olive, ToppingArt.Anchovy, ToppingArt.Caper], crust: Crust('#d39646'), cost: 250, route: Route.Pizzeria, rarity: Rarity.Common,
    text: {
      plain: 'Every 10th smack is a guaranteed crit',
      enhanced: 'Every 7th smack is a guaranteed crit',
    },
    stats: () => [
      Effect.Stat(
        Stat.TenthCrit,
        Op.On(),
      ),
    ],
    effects: [
      Effect.Rule(
        Rule.TenthCrit,
        Enh(Unit.Count(10), Unit.Count(7)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Tandoori, name: 'Tandoori', perk: PizzaPerk.MarkFirst,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.8, toppings: [ToppingArt.Onion, ToppingArt.TandooriChicken, ToppingArt.Raita, ToppingArt.Parsley], crust: Crust('#d39040'), cost: 230, route: Route.Pizzeria, rarity: Rarity.Common,
    effects: [
      Effect.Rule(
        Rule.MarkFirst,
        Enh(Unit.Mult(2), Unit.Mult(3)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SalsicciaEFriarielli, name: 'Salsiccia e Friarielli', perk: PizzaPerk.MiniWeak,
    shape: Shape.Round, base: Base.White, cheese: 0.8, toppings: [ToppingArt.Sausage, ToppingArt.Friarielli, ToppingArt.Chili], crust: Crust('#d29342'), cost: 220, route: Route.Pizzeria, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.MiniWeak,
        Op.Add(scale(Unit.Percent(20), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.HamMushroom, name: 'Ham & Mushroom', perk: PizzaPerk.NearDmg,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Ham, ToppingArt.Mushroom, ToppingArt.Parsley], crust: Crust('#e2ac5c'), cost: 45, route: Route.Special, rarity: Rarity.Common,
    text: {
      plain: 'Smacks near it deal +10% damage',
      enhanced: 'Smacks near it deal +15% damage',
    },
    effects: [
      Effect.PerHit(
        HitStat.Damage,
        Grow.Mul(Unit.Percent(10)),
        { scope: Scope.Each, when: Cond.All(Cond.Smack, Cond.Near) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PizzaRomana, name: 'Pizza Romana', perk: PizzaPerk.FullSpeed,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.35, toppings: [ToppingArt.Mozzarella, ToppingArt.Anchovy, ToppingArt.Caper, ToppingArt.Oregano], crust: Crust('#cf9040'), cost: 50, route: Route.Special, rarity: Rarity.Common,
    text: {
      plain: 'Smacks 10% faster with all slices left',
      enhanced: 'Smacks 15% faster with all slices left',
    },
    effects: [
      Effect.PerHit(
        HitStat.ExtraDouble,
        Grow.Add(Unit.Percent(10)),
        { scope: Scope.Each, when: Cond.Full },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.JerkChicken, name: 'Jerk Chicken', perk: PizzaPerk.FastDmg,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.JerkChicken, ToppingArt.ScotchBonnet, ToppingArt.SpringOnion], crust: Crust('#c98638'), cost: 55, route: Route.Special, rarity: Rarity.Common,
    effects: [
      Effect.PerHit(
        HitStat.Damage,
        Grow.Mul(Unit.Percent(15)),
        { when: Cond.Fast },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SaffronLobster, name: 'Saffron & Lobster', perk: PizzaPerk.FullBoss,
    shape: Shape.Round, base: Base.Saffron, cheese: 0.4, toppings: [ToppingArt.Lobster, ToppingArt.Lemon, ToppingArt.Chives], crust: Crust('#e0a850'), cost: 250, route: Route.Milestone, rarity: Rarity.Common,
    text: {
      plain: 'Bosses take +15% damage at full slices',
      enhanced: 'Bosses take +23% damage at full slices',
    },
    effects: [
      Effect.PerHit(
        HitStat.Damage,
        Grow.Mul(Unit.Percent(15)),
        { scope: Scope.Each, when: Cond.All(Cond.BossKind, Cond.Full) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.LobsterThermidor, name: 'Lobster Thermidor', perk: PizzaPerk.MiniDmg,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.ThermidorSauce, ToppingArt.LobsterClaw, ToppingArt.Parsley], crust: Crust('#d8a052'), cost: 260, route: Route.Milestone, rarity: Rarity.Common,
    effects: [
      Effect.PerHit(
        HitStat.Damage,
        Grow.Mul(Unit.Percent(25)),
        { when: Cond.Mini },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.VictoryLap, name: 'Victory Lap', perk: PizzaPerk.ActStart,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.8, toppings: [ToppingArt.ChequerFlag, ToppingArt.Pepperoni, ToppingArt.Basil], crust: Crust('#d6983f'), cost: 190, route: Route.Milestone, rarity: Rarity.Common,
    text: {
      plain: "+10% dmg & tips on an act's first wave",
      enhanced: "+15% dmg & tips on an act's first wave",
    },
    effects: [
      Effect.WaveStart(
        Action.Later(Unit.Seconds(1.4), S(Look.VictoryLap)),
        { when: Cond.ActStart },
      ),
      Effect.PerHit(
        HitStat.WaveDamage,
        Grow.Mul(Unit.Percent(10)),
        { when: Cond.ActStart },
      ),
      Effect.PerHit(
        HitStat.Tips,
        Grow.Add(Unit.Percent(10)),
        { when: Cond.ActStart },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.NightShift, name: 'Night Shift', perk: PizzaPerk.NightDmg,
    shape: Shape.Round, base: Base.Ink, cheese: 0.15, toppings: [ToppingArt.MoonStars, ToppingArt.Olive], crust: Crust('#9a6a3a'), cost: 210, route: Route.Milestone, rarity: Rarity.Common,
    effects: [
      Effect.PerHit(
        HitStat.WaveDamage,
        Grow.Mul(Unit.Percent(20)),
        { when: Cond.Night },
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
    id: PizzaId.TacoFiesta, name: 'Taco Fiesta', perk: PizzaPerk.Double,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Beef, ToppingArt.Cheddar, ToppingArt.Lettuce, ToppingArt.Tomato, ToppingArt.Nacho], crust: Crust('#d8a245'), cost: 135, route: Route.Special, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.DoubleChance,
        Op.Add(scale(Unit.Chance(10), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.DetroitRedTop, name: 'Detroit Red Top', perk: PizzaPerk.Execute,
    shape: Shape.Square, base: Base.White, cheese: 1, toppings: [ToppingArt.Pepperoni, ToppingArt.RedStripes], crust: Crust('#b8742c'), cost: 370, route: Route.Milestone, rarity: Rarity.Rare,
    text: {
      plain: 'Feet under 12% HP are smacked out instantly',
      enhanced: 'Feet under 18% HP are smacked out instantly',
    },
    stats: (c) => [
      Effect.Stat(
        Stat.Execute,
        Op.Add(scale(Unit.Percent(12), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.ChicagoDeepDish, name: 'Chicago Deep Dish', perk: PizzaPerk.Radius,
    shape: Shape.Deep, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.Sausage, ToppingArt.Parmesan, ToppingArt.Basil], crust: Crust('#c88a3e'), cost: 400, route: Route.Milestone, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.Radius,
        Op.Boost(scale(Unit.Percent(20), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.UnicornDream, name: 'Unicorn Dream', perk: PizzaPerk.CritDmg,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.Marshmallow, ToppingArt.Sprinkles, ToppingArt.Strawberry], crust: Crust('#e0a86a'), cost: 440, route: Route.Milestone, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.CritMult,
        Op.Add(scale(Unit.Percent(60), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Calabrese, name: 'Calabrese', perk: PizzaPerk.BossDmg,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.CalabreseSalami, ToppingArt.LongChili, ToppingArt.Oregano], crust: Crust('#c9843a'), cost: 410, route: Route.Pizzeria, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.BossDmg,
        Op.Add(scale(Unit.Percent(20), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Okonomiyaki, name: 'Okonomiyaki', perk: PizzaPerk.StunVuln,
    shape: Shape.Round, base: Base.Bbq, cheese: 0, toppings: [ToppingArt.MayoZigzag, ToppingArt.Aonori, ToppingArt.Bonito, ToppingArt.PickledGinger], crust: Crust('#e0b070'), cost: 520, route: Route.Rare, rarity: Rarity.Rare,
    text: {
      plain: 'Stunned feet nearby take +50% damage',
      enhanced: 'Stunned feet nearby take +75% damage',
    },
    stats: (c) => [
      Effect.Stat(
        Stat.StunVuln,
        Op.Add(scale(Unit.Percent(50), c)),
      ),
    ],
    effects: [
      Effect.Rule(
        Rule.StunnedDmg,
        Enh(Unit.Mult(1.5), Unit.Mult(1.75)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.BossSlayerSupreme, name: 'Boss Slayer Supreme', perk: PizzaPerk.Slayer,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.CrossedSwords, ToppingArt.Pepperoni, ToppingArt.Sausage, ToppingArt.Chili], crust: Crust('#c68034'), cost: 580, route: Route.Pizzeria, rarity: Rarity.Rare,
    effects: [
      Effect.PerHit(
        HitStat.Damage,
        Grow.Mul(Unit.Percent(20)),
        { when: Cond.BossKind },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SpeedSlice, name: 'Speed Slice', perk: PizzaPerk.SmackSpeed,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.Lightning, ToppingArt.Pepperoni, ToppingArt.Jalapeno], crust: Crust('#d4923c'), cost: 550, route: Route.Milestone, rarity: Rarity.Rare,
    text: {
      plain: 'Smacks 15% faster',
      enhanced: 'Smacks 23% faster',
    },
    table: (c) => [
      Effect.Stat(
        Stat.DoubleChance,
        Op.Add(Unit.scale(Unit.Chance(15), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.NapoliDOC, name: 'Napoli DOC', perk: PizzaPerk.VarietyDmg,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.SanMarzano, ToppingArt.Buffalo, ToppingArt.Basil, ToppingArt.OliveOil], crust: Crust('#ecc07a'), cost: 900, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: '+5% damage per different pizza out',
      enhanced: '+8% damage per different pizza out',
      scene: [5, 8],
    },
    table: (c) => [
      Effect.Stat(
        Stat.Damage,
        Op.Boost(Grows((x) => Unit.scale(Unit.scale(Unit.Percent(5), c), x.kinds), (x) => `${countOf(x.kinds, 'kind', 'kinds')} of pizza out`)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PeelCollector, name: 'Peel Collector', perk: PizzaPerk.PeelDmg,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.MiniPeel, ToppingArt.Pepperoni, ToppingArt.Basil], crust: Crust('#d39646'), cost: 830, route: Route.Milestone, rarity: Rarity.Epic,
    text: {
      plain: '+1% damage for every 10 peels you own',
      enhanced: '+1.5% damage for every 10 peels you own',
      scene: [1, 1.5, 10],
    },
    table: (c) => [
      Effect.Stat(
        Stat.Damage,
        Op.Boost(Grows((x) => Unit.scale(Unit.scale(Unit.Percent(1), c), Unit.groups(x.peels, 10)), (x) => `${countOf(x.peels, 'peel', 'peels')} owned`)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.MoonCheese, name: 'Moon Cheese', perk: PizzaPerk.PostBoss,
    shape: Shape.Round, base: Base.Moon, cheese: 0, toppings: [ToppingArt.MoonCraters, ToppingArt.StarDust], crust: Crust('#a8a49a'), cost: 800, route: Route.Rare, rarity: Rarity.Epic, finish: { glow: 0xcfe4ff, sparkle: true },
    text: {
      plain: 'Double damage the wave after a boss',
      enhanced: '×2.5 damage the wave after a boss',
      scene: [2.5],
    },
    effects: [
      Effect.WaveStart(
        Action.Later(Unit.Seconds(1.4), S(Look.MoonCheese)),
        { when: Cond.AfterBoss },
      ),
      Effect.PerHit(
        HitStat.WaveDamage,
        Grow.Mul(Unit.Percent(100)),
        { when: Cond.AfterBoss },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.TRexRibs, name: 'T-Rex Ribs', perk: PizzaPerk.CritQuake,
    shape: Shape.Round, base: Base.Bbq, cheese: 0.25, toppings: [ToppingArt.DinoPrints, ToppingArt.RibBone, ToppingArt.Onion, ToppingArt.SpringOnion], crust: Crust('#b8702e'), cost: 240, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: 'Crits shake the table: +10% dmg for 3s',
      enhanced: 'Crits shake the table: +15% dmg for 3s',
      scene: [3],
    },
    effects: [
      Effect.OnCrit(C(Custom.Quake)),
      Effect.PerHit(
        HitStat.Damage,
        Grow.Mul(Unit.Percent(10)),
        { when: F(Flag.Quaking) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.ColossusForge, name: 'Colossus Forge', perk: PizzaPerk.ForgeWaves,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.12, toppings: [ToppingArt.ForgeGlow, ToppingArt.BronzePlates, ToppingArt.Chili], crust: Crust('#a8683a'), cost: 950, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: '+1% damage per wave survived (max 40%)',
      enhanced: '+1.5% damage a wave survived (max 60%)',
      scene: [1, 1.5, 40, 60],
    },
    effects: [
      Effect.WaveStart(
        Action.Later(Unit.Seconds(2.5), C(Custom.ForgeStrike)),
        { scope: Scope.Each },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.ThreeHeadedHound, name: 'Three-Headed Hound', perk: PizzaPerk.TripleBite,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.ThreeTempers, ToppingArt.Meatball], crust: Crust('#8a4a2a'), cost: 1000, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: 'Every 3rd smack hits three times',
      enhanced: 'Every 2nd smack hits three times',
    },
    effects: [
      Effect.OnSwing(
        C(Custom.TripleBite),
        { scope: Scope.Each, nth: Nth(Enh(Unit.Count(3), Unit.Count(2)), 'biteN'), when: Cond.Alive },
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
];
