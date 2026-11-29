// Phase 3: 57 pizzas, written as 15 Chef's Specials, 14 Pizzeria, 14 milestone prizes and 14 Rare Finds. Each one's
// route, rarity and price now follow the pizza plan (docs/pizza-plan.md), so some sit under another route's heading.
// Their perks run in src/game/pizzaPerks.ts; their toppings are drawn in src/content/art/toppings-p3*.ts.
// Their card text is generated from what each declares, or written by hand in `text` (src/game/pizzaText.ts); it must fit
// the shop's table tiles and counter rows (npm run golden checks it).

import type { PizzaType } from '../../data/pizzas';
import { Pizza, countOf } from '../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../data/pizzaNames';
import { ToppingArt } from '../../data/toppingArt';
import { Rarity } from '../../data/rarity';
import { Action, Area, At, Cond, Dps, Effect, Enh, Grow, Grows, Guard, Hit, HitStat, Nth, Op, Outlives, Pay, Pick, Reset, Rule, Scope, Stat, Status, Unit, UnitKind, Who } from '../../effects';
import { C, Custom, InPlay, Look, S } from '../../data/perkVocab';
import { tunaText } from '../../data/perkWave';

export const pizzas: PizzaType[] = [
  // ——— Written as Chef's Specials (five are Rare Finds now) ———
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
    id: PizzaId.ChickenPesto, name: 'Chicken Pesto', perk: PizzaPerk.SlowWait,
    shape: Shape.Round, base: Base.Pesto, cheese: 0.7, toppings: [ToppingArt.Chicken, ToppingArt.SunDried, ToppingArt.PineNut], crust: Crust('#d9a050'), cost: 55, route: Route.Special, rarity: Rarity.Common,
    text: {
      plain: 'Hovering feet slow 10% more per second',
      enhanced: 'Hovering feet slow 15% more per second',
      scene: [10, 15],
    },
    effects: [
      Effect.Aura(
        C(Custom.PestoSlow),
        { scope: Scope.Target, when: Cond.Over, off: C(Custom.PestoLetGo) },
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
    id: PizzaId.GarlicBreadPizza, name: 'Garlic Bread Pizza', perk: PizzaPerk.StompMeter,
    shape: Shape.Round, base: Base.White, cheese: 0.8, toppings: [ToppingArt.GarlicButter, ToppingArt.Garlic, ToppingArt.Parsley], crust: Crust('#e0aa58'), cost: 150, route: Route.Rare, rarity: Rarity.Common,
    text: {
      plain: 'Stomps on it charge your meter 5%',
      enhanced: 'Stomps on it charge your meter 8%',
    },
    effects: [
      Effect.OnStomp(
        Action.Seq(Action.Meter(Unit.Percent(5)), S(Look.GarlicMeter)),
        { scope: Scope.Target },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Bolognese, name: 'Bolognese', perk: PizzaPerk.Meatball,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.6, toppings: [ToppingArt.Ragu, ToppingArt.Meatball, ToppingArt.Parmesan, ToppingArt.Basil], crust: Crust('#d0903e'), cost: 65, route: Route.Special, rarity: Rarity.Common,
    text: {
      plain: 'Kills above it roll a meatball (×1)',
      enhanced: 'Kills above it roll a meatball (×1.5)',
      scene: [1, 1.5],
    },
    effects: [
      Effect.OnKill(
        C(Custom.Meatball),
        { scope: Scope.Target },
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
    id: PizzaId.Bufala, name: 'Bufala', perk: PizzaPerk.BossShield,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.CrushedTomato, ToppingArt.Buffalo, ToppingArt.Basil, ToppingArt.OliveOil], crust: Crust('#dcaa5c'), cost: 70, route: Route.Special, rarity: Rarity.Common,
    text: {
      plain: '+1 shield at the start of boss waves',
      enhanced: '+2 shields at the start of boss waves',
      scene: [1, 2],
    },
    effects: [
      Effect.WaveOpen(
        C(Custom.BossShield),
        { scope: Scope.Alive, when: Cond.BossWave },
      ),
      Effect.Rule(Rule.ShieldGlow),
    ],
  }),
  Pizza({
    id: PizzaId.ChorizoPepper, name: 'Chorizo & Pepper', perk: PizzaPerk.HoverFire,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.Chorizo, ToppingArt.RedPepper, ToppingArt.GreenPepper, ToppingArt.Onion], crust: Crust('#cc8a3a'), cost: 70, route: Route.Special, rarity: Rarity.Common,
    text: {
      plain: 'Feet hovering over 2s catch fire',
      enhanced: 'Feet hovering over 1.3s catch fire',
      scene: [1.3, 2],
    },
    effects: [
      Effect.Aura(
        C(Custom.ChorizoFlare),
        { scope: Scope.Target, when: Cond.All(Cond.Hovering, Cond.Burnable) },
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
    id: PizzaId.SloppyJoe, name: 'Sloppy Joe', perk: PizzaPerk.StickyStomp,
    shape: Shape.Round, base: Base.Bbq, cheese: 0.6, toppings: [ToppingArt.SloppyMince, ToppingArt.Cheddar, ToppingArt.Pickle, ToppingArt.Onion], crust: Crust('#d29a4a'), cost: 60, route: Route.Special, rarity: Rarity.Common,
    text: {
      plain: 'Stompers get sticky (40% slow, 3s)',
      enhanced: 'Stompers get sticky (60% slow, 3s)',
    },
    effects: [
      Effect.OnStomp(
        Action.Seq(Action.Apply(Status.Slow(Unit.Seconds(3), Unit.Percent(40))), S(Look.Sticky)),
        { scope: Scope.Target, when: Cond.Slowable },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.QuattroPomodori, name: 'Quattro Pomodori', perk: PizzaPerk.SlipStomp,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.4, toppings: [ToppingArt.Tomato, ToppingArt.YellowTomato, ToppingArt.CherryTomato, ToppingArt.SunDried, ToppingArt.Basil], crust: Crust('#d39646'), cost: 260, route: Route.Rare, rarity: Rarity.Common,
    text: {
      plain: 'Its stomper slips (0.5s stun)',
      enhanced: 'Its stomper slips (0.8s stun)',
    },
    effects: [
      Effect.OnStomp(
        Action.Seq(Action.Apply(Status.Stun(Enh(Unit.Seconds(0.5), Unit.Seconds(0.8)))), S(Look.Slipped)),
        { scope: Scope.Target, when: Cond.Not(Cond.Boss) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.VeggieSupreme, name: 'Veggie Supreme', perk: PizzaPerk.NeighbourRegrow,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.Broccoli, ToppingArt.Sweetcorn, ToppingArt.RedPepper, ToppingArt.Mushroom, ToppingArt.Olive], crust: Crust('#d59a48'), cost: 110, route: Route.Special, rarity: Rarity.Rare,
    text: {
      plain: 'Neighbours regrow a slice every 3 waves',
      enhanced: 'Neighbours regrow a slice every 2 waves',
    },
    effects: [
      Effect.WaveClear(
        Action.Heal(Who.Neighbours, Unit.Count(1)),
        { scope: Scope.Alive, nth: Nth(Enh(Unit.Count(3), Unit.Count(2)), 'supremeWaves') },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.HotHoneyChicken, name: 'Hot Honey Chicken', perk: PizzaPerk.HoneyStomp,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.FriedChicken, ToppingArt.Chili, ToppingArt.SpringOnion, ToppingArt.HoneyDrizzle], crust: Crust('#d28f3c'), cost: 115, route: Route.Special, rarity: Rarity.Rare,
    text: {
      plain: 'Stompers stick in hot honey and burn',
      enhanced: 'Hot honey: 60% slow, burns 1.5×/s',
    },
    effects: [
      Effect.OnStomp(
        Action.Seq(Action.Apply(Status.Slow(Unit.Seconds(3), Unit.Percent(40))), Action.Apply(Status.Burn(Unit.Seconds(3), Dps.Smack(Unit.Mult(1)))), S(Look.HotHoney)),
        { scope: Scope.Target },
      ),
    ],
  }),

  // ——— Written for the Pizzeria (six are milestone prizes now) ———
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
    id: PizzaId.BurrataHeirloom, name: 'Burrata & Heirloom', perk: PizzaPerk.PhaseHeal,
    shape: Shape.Round, base: Base.Pesto, cheese: 0, toppings: [ToppingArt.Heirloom, ToppingArt.Burrata, ToppingArt.Basil, ToppingArt.OliveOil], crust: Crust('#dcac60'), cost: 540, route: Route.Pizzeria, rarity: Rarity.Rare,
    text: {
      plain: 'Heals 1 slice when a boss changes phase',
      enhanced: 'Heals 2 slices when a boss changes phase',
      scene: [1, 2],
    },
    effects: [
      Effect.Aura(
        C(Custom.PhaseHeal),
        { scope: Scope.Field, when: Cond.Boss, outlives: Outlives.Follows },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SmokedSalmonDill, name: 'Smoked Salmon & Dill', perk: PizzaPerk.FirstFreeze,
    shape: Shape.Round, base: Base.White, cheese: 0.3, toppings: [ToppingArt.CremeFraiche, ToppingArt.SmokedSalmon, ToppingArt.Caper, ToppingArt.Dill], crust: Crust('#dcac62'), cost: 290, route: Route.Pizzeria, rarity: Rarity.Common,
    text: {
      plain: "Each wave's first stomper freezes for 2s",
      enhanced: "Each wave's first stomper freezes for 3s",
    },
    effects: [
      Effect.OnStomp(
        Action.Seq(Action.Apply(Status.Freeze(Enh(Unit.Seconds(2), Unit.Seconds(3)))), S(Look.ColdSmoked)),
        { scope: Scope.Target, when: Cond.Not(Cond.Boss), oncePerWave: 'salmonWave' },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.DuckALOrange, name: "Duck à l'Orange", perk: PizzaPerk.KillReroll,
    shape: Shape.Round, base: Base.White, cheese: 0.5, toppings: [ToppingArt.Duck, ToppingArt.Orange, ToppingArt.Rosemary], crust: Crust('#d39a4c'), cost: 480, route: Route.Pizzeria, rarity: Rarity.Rare,
    text: {
      plain: 'Every 10 kills above it: a free reroll',
      enhanced: 'Every 7 kills above it: a free reroll',
    },
    effects: [
      Effect.OnKill(
        Action.Seq(Action.Reroll(), S(Look.FreeReroll)),
        { scope: Scope.Target, nth: Nth(Enh(Unit.Count(10), Unit.Count(7)), 'duckKills') },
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
    id: PizzaId.PorciniTartufata, name: 'Porcini Tartufata', perk: PizzaPerk.ShinyDouble,
    shape: Shape.Round, base: Base.White, cheese: 0.7, toppings: [ToppingArt.Porcini, ToppingArt.Truffle, ToppingArt.Parsley], crust: Crust('#d29a50'), cost: 300, route: Route.Pizzeria, rarity: Rarity.Common,
    effects: [
      Effect.PerHit(
        HitStat.ShinyRate,
        Grow.Add(Unit.Percent(100)),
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
    id: PizzaId.FigProsciuttoRose, name: 'Fig & Prosciutto Rose', perk: PizzaPerk.EventDrops,
    shape: Shape.Round, base: Base.White, cheese: 0.4, toppings: [ToppingArt.ProsciuttoRose, ToppingArt.Fig, ToppingArt.Ricotta, ToppingArt.HoneyDrizzle], crust: Crust('#d9a456'), cost: 230, route: Route.Milestone, rarity: Rarity.Common,
    effects: [
      Effect.PerHit(
        HitStat.EventDrops,
        Grow.Add(Unit.Percent(25)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.BoneMarrowBlackGarlic, name: 'Bone Marrow & Black Garlic', perk: PizzaPerk.KnockAbove,
    shape: Shape.Round, base: Base.White, cheese: 0.4, toppings: [ToppingArt.MarrowBone, ToppingArt.BlackGarlic, ToppingArt.Parsley], crust: Crust('#c88a40'), cost: 280, route: Route.Milestone, rarity: Rarity.Common,
    effects: [
      Effect.PerHit(
        HitStat.Knock,
        Grow.Mul(Unit.Percent(40)),
        { scope: Scope.Target },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.OysterRockefeller, name: 'Oyster Rockefeller', perk: PizzaPerk.StompCooldown,
    shape: Shape.Round, base: Base.White, cheese: 0.3, toppings: [ToppingArt.Spinach, ToppingArt.Oyster, ToppingArt.Breadcrumbs, ToppingArt.Lemon], crust: Crust('#d6a858'), cost: 560, route: Route.Pizzeria, rarity: Rarity.Rare,
    text: {
      plain: "Can't be stomped twice within 2s",
      enhanced: "Can't be stomped twice within 3s",
      scene: [2, 3],
    },
    effects: [
      Effect.Defend(
        Guard.Early,
        C(Custom.ShellShut),
        { scope: Scope.Target },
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

  // ——— Milestone prizes (MILESTONES in src/data/meta.ts names each one's goal; Combo King, Boss Slayer Supreme and
  // Thousand-Foot Feast have other routes now, and their old goals went to the Epic milestones in p7.ts) ———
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
    id: PizzaId.CenturyCrust, name: 'Century Crust', perk: PizzaPerk.BigStart,
    shape: Shape.Deep, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.Hundred, ToppingArt.Sausage, ToppingArt.Basil], crust: Crust('#c88a3e'), cost: 300, route: Route.Milestone, rarity: Rarity.Common,
    text: {
      plain: 'Starts every run with 10 slices',
      enhanced: 'Starts every run with 12 slices',
      scene: [10, 12],
    },
    effects: [
      Effect.OnPlaced(
        C(Custom.CenturyStart),
        { scope: Scope.Own, when: Cond.Fresh, outlives: Outlives.OwnMoment },
      ),
      Effect.OnEnhanced(
        C(Custom.CenturyGrow),
        { scope: Scope.Own, outlives: Outlives.OwnMoment },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.ThousandFootFeast, name: 'Thousand-Foot Feast', perk: PizzaPerk.KillSlices,
    shape: Shape.Square, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Pepperoni, ToppingArt.Sausage, ToppingArt.Bacon, ToppingArt.Ham, ToppingArt.Chicken, ToppingArt.Beef], crust: Crust('#c4843a'), cost: 600, route: Route.Rare, rarity: Rarity.Rare,
    text: {
      plain: 'Every 100 kills: +1 slice on every pizza',
      enhanced: 'Every 70 kills: +1 slice on every pizza',
    },
    effects: [
      Effect.OnKill(
        Action.Seq(Action.Heal(Who.Table, Unit.Count(1)), S(Look.Feast)),
        { scope: Scope.Each, nth: Nth(Enh(Unit.Count(100), Unit.Count(70)), 'feastKills') },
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
    id: PizzaId.InfernoCalzone, name: 'Inferno Calzone', perk: PizzaPerk.BurnAbove,
    shape: Shape.Calzone, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.InfernoCracks], crust: Crust('#b4582c'), cost: 580, route: Route.Milestone, rarity: Rarity.Rare,
    text: {
      plain: "Feet above it burn; it's fireproof",
      enhanced: 'Feet above it burn 50% hotter; fireproof',
      scene: [50],
    },
    effects: [
      Effect.Aura(
        Action.Apply(Status.Burn(Unit.Seconds(0.6), Dps.Flat(6))),
        { scope: Scope.Target, when: Cond.Over },
      ),
      Effect.Rule(Rule.Fireproof),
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
    id: PizzaId.Untouchable, name: 'Untouchable', perk: PizzaPerk.FirstBack,
    shape: Shape.Round, base: Base.White, cheese: 0.8, toppings: [ToppingArt.Halo, ToppingArt.Mozzarella, ToppingArt.Basil], crust: Crust('#e0b060'), cost: 970, route: Route.Milestone, rarity: Rarity.Epic,
    text: {
      plain: 'First pizza lost each run comes back',
      enhanced: 'First pizza lost comes back fully baked',
    },
    effects: [
      Effect.OnLost(
        C(Custom.Untouchable),
        { scope: Scope.Field, outlives: Outlives.OwnMoment },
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
    id: PizzaId.RagnarokRoast, name: 'Ragnarök Roast', perk: PizzaPerk.FrostFire,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.6, toppings: [ToppingArt.FireIce, ToppingArt.Beef, ToppingArt.Chili], crust: Crust('#b8743a'), cost: 1100, route: Route.Milestone, rarity: Rarity.Epic,
    text: {
      plain: 'Stompers are frozen, then burned',
      enhanced: 'Stompers frozen 2s, then burned hotter',
      scene: [2],
    },
    effects: [
      Effect.OnStomp(
        C(Custom.FrostFire),
        { scope: Scope.Target },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.OlympianFeast, name: 'Olympian Feast', perk: PizzaPerk.SurviveOnce,
    shape: Shape.Round, base: Base.White, cheese: 0.5, toppings: [ToppingArt.Laurel, ToppingArt.Feta, ToppingArt.Kalamata, ToppingArt.Grape], crust: Crust('#e0b25c'), cost: 600, route: Route.Milestone, rarity: Rarity.Rare,
    text: {
      plain: 'Once a run, it survives on 1 slice',
      enhanced: 'Once a run, it survives on 3 slices',
      scene: [1, 3],
    },
    effects: [
      Effect.OnDestroyed(
        C(Custom.Olympian),
        { scope: Scope.Own },
      ),
    ],
  }),

  // ——— Rare Finds: only found by luck on the new-run screen (bought there with crusts) ———
  Pizza({
    id: PizzaId.Arcobaleno, name: 'Arcobaleno', perk: PizzaPerk.Rainbow,
    shape: Shape.Round, base: Base.White, cheese: 0.5, toppings: [ToppingArt.RainbowArc, ToppingArt.RainbowCrust], crust: Crust('#e0a860'), cost: 750, route: Route.Rare, rarity: Rarity.Epic, finish: { glow: 0xff9ae6, sparkle: true },
    text: {
      plain: "Each wave: borrows another pizza's perk",
      enhanced: 'Each wave: borrows an enhanced perk',
    },
    effects: [
      Effect.WaveOpen(
        C(Custom.RainbowShift),
        { scope: Scope.Own },
      ),
      Effect.OnPlaced(
        C(Custom.BorrowFirst),
        { scope: Scope.Own, outlives: Outlives.OwnMoment },
      ),
      Effect.Rule(Rule.Borrow),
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
    id: PizzaId.DragonFruitFlambe, name: 'Dragon Fruit Flambé', perk: PizzaPerk.FireLane,
    shape: Shape.Round, base: Base.Pink, cheese: 0, toppings: [ToppingArt.DragonFruit, ToppingArt.FlambeFlames], crust: Crust('#c87a44'), cost: 900, route: Route.Rare, rarity: Rarity.Epic, finish: { glow: 0xff6a3a, sparkle: true },
    text: {
      plain: '10% of smacks breathe fire down a lane',
      enhanced: '15% of smacks breathe fire down a lane',
    },
    effects: [
      Effect.OnSmack(
        Action.Seq(S(Look.FireLane), Action.Area(Area.Column(Unit.Px(120), Cond.Hittable), Action.Seq(Action.Damage(Hit.Plain(Unit.Mult(1))), Action.Apply(Status.Burn(Unit.Seconds(3), Dps.Plain(Unit.Mult(0.5))))))),
        { scope: Scope.Sum, chance: Unit.Chance(10) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PizzaFantasma, name: 'Pizza Fantasma', perk: PizzaPerk.GhostPass,
    shape: Shape.Round, base: Base.White, cheese: 0.6, toppings: [ToppingArt.GhostMozz, ToppingArt.Ghostly], crust: Crust('#c8d8e8'), cost: 850, route: Route.Rare, rarity: Rarity.Epic, finish: { glow: 0xa8e0ff, ghost: true, sparkle: true },
    text: {
      plain: '25% of stomps on it pass right through',
      enhanced: '38% of stomps on it pass right through',
    },
    effects: [
      Effect.Defend(
        Guard.Early,
        Action.Seq(S(Look.GhostPass), Action.Knock(Unit.Amount(420))),
        { scope: Scope.Target, chance: Unit.Chance(25) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.MysteryMeat, name: 'Mystery Meat', perk: PizzaPerk.Mystery,
    shape: Shape.Round, base: Base.Bbq, cheese: 0.6, toppings: [ToppingArt.MysteryMeat, ToppingArt.QuestionMark], crust: Crust('#b07a44'), cost: 700, route: Route.Rare, rarity: Rarity.Epic, finish: { glow: 0xb48aff, sparkle: true },
    text: {
      plain: 'A random big perk, revealed on wave 1',
      enhanced: 'A random huge perk, revealed on wave 1',
    },
    effects: [
      Effect.WaveOpen(
        C(Custom.MysteryReveal),
        { scope: Scope.Own, outlives: Outlives.OwnMoment },
      ),
      Effect.OnPlaced(
        C(Custom.MysteryFirst),
        { scope: Scope.Own, outlives: Outlives.OwnMoment },
      ),
      Effect.Rule(
        Rule.Mystery,
        Unit.Mult(0.5),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.FourLeafClover, name: 'Four-Leaf Clover', perk: PizzaPerk.EventChance,
    shape: Shape.Round, base: Base.Pesto, cheese: 0.6, toppings: [ToppingArt.Clover, ToppingArt.Mozzarella, ToppingArt.Pistachio], crust: Crust('#d6a650'), cost: 350, route: Route.Rare, rarity: Rarity.Rare, finish: { glow: 0x7dff7a, sparkle: true },
    effects: [
      Effect.PerHit(
        HitStat.EventRate,
        Grow.Add(Unit.Percent(25)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.TikkaTimeMachine, name: 'Tikka Time Machine', perk: PizzaPerk.TimeStop,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.5, toppings: [ToppingArt.TandooriChicken, ToppingArt.Parsley, ToppingArt.ClockFace], crust: Crust('#c88a3c'), cost: 950, route: Route.Rare, rarity: Rarity.Epic, finish: { glow: 0x7ad8ff, sparkle: true },
    text: {
      plain: 'Each wave starts with feet frozen 3s',
      enhanced: 'Each wave starts with feet frozen 4.5s',
      scene: [3, 4.5],
    },
    effects: [
      Effect.WaveStart(
        C(Custom.TimeStopSet),
        { scope: Scope.Field, outlives: Outlives.TidyUp },
      ),
      Effect.FrameStart(
        C(Custom.TimeStopArrive),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
      Effect.Aura(
        C(Custom.TimeStopHold),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.MeteoriteMargherita, name: 'Meteorite Margherita', perk: PizzaPerk.Meteor,
    shape: Shape.Round, base: Base.Ink, cheese: 0.5, toppings: [ToppingArt.MeteorRock, ToppingArt.Mozzarella, ToppingArt.Basil], crust: Crust('#8a6040'), cost: 1050, route: Route.Rare, rarity: Rarity.Epic, finish: { glow: 0xff8a2a, sparkle: true },
    text: {
      plain: 'Every 15s a meteor hits a foot (×3)',
      enhanced: 'Every 10s a meteor hits a foot (×3)',
      scene: [3],
    },
    effects: [
      Effect.Every(
        Unit.Seconds(15),
        Action.Seq(C(Custom.Meteor), S(Look.Fired)),
        { at: Pick.Random(InPlay), reset: Reset.Wave },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.VolcanoCalzone, name: 'Volcano Calzone', perk: PizzaPerk.Erupt,
    shape: Shape.Calzone, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.LavaVents], crust: Crust('#7a4a30'), cost: 1000, route: Route.Rare, rarity: Rarity.Epic, finish: { glow: 0xff5a1a, sparkle: true },
    text: {
      plain: 'Its last slice lost: erupts, ×10 to all',
      enhanced: 'Its last slice lost: erupts, ×15 to all',
      scene: [10, 15],
    },
    effects: [
      Effect.OnDestroyed(
        C(Custom.Erupt),
        { scope: Scope.Own },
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
    id: PizzaId.HauntedHawaiian, name: 'Haunted Hawaiian', perk: PizzaPerk.OrbitRing,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.7, toppings: [ToppingArt.Ham, ToppingArt.PineappleRing, ToppingArt.HauntedGlow], crust: Crust('#a8b890'), cost: 410, route: Route.Rare, rarity: Rarity.Rare, finish: { glow: 0x8aff9a, sparkle: true },
    text: {
      plain: 'A ghost pineapple ring orbits it (×1)',
      enhanced: 'Two ghost pineapple rings orbit it (×1)',
      scene: [1],
    },
    effects: [
      Effect.EachFrame(
        C(Custom.RingsTick),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
      Effect.WaveClose(
        C(Custom.RingsDown),
        { scope: Scope.Field, outlives: Outlives.TidyUp },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.RoyalWedding, name: 'Royal Wedding', perk: PizzaPerk.GoldenDiscount,
    shape: Shape.Round, base: Base.White, cheese: 0.4, toppings: [ToppingArt.RosePetal, ToppingArt.Pearl, ToppingArt.GoldLeaf], crust: Crust('#ecc888'), cost: 490, route: Route.Rare, rarity: Rarity.Rare, finish: { glow: 0xffe6f0, sparkle: true },
    effects: [
      Effect.PerHit(
        HitStat.GoldenPrice,
        Grow.Cut(Unit.Percent(25)),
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
    id: PizzaId.NonnasSecret, name: "Nonna's Secret", perk: PizzaPerk.Nonna,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.6, toppings: [ToppingArt.Ricotta, ToppingArt.CrushedTomato, ToppingArt.BasilHeart], crust: Crust('#d29848'), cost: 1100, route: Route.Rare, rarity: Rarity.Epic, finish: { glow: 0xff9a9a, sparkle: true },
    text: {
      plain: 'Once per act, fully heals every pizza',
      enhanced: 'Twice per act, fully heals every pizza',
    },
    effects: [
      Effect.EachFrame(
        C(Custom.NonnaSecret),
        { scope: Scope.Field },
      ),
    ],
  }),
];
