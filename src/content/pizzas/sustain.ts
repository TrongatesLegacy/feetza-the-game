// Sustain pizzas: shields, slices, regrowth, freshness and the stomp defences.
// Each pizza's role is worked out from what its perk declares (src/data/itemRoles.ts) and npm run golden checks it's in
// this file; the registry (src/content/pizzaData.ts) lists every pizza in its order. Declaring one: docs/pizza-plan.md,
// section 18. Their toppings' pictures are drawn in src/content/art/toppings-*.ts; their card text is generated from
// what each declares, or written by hand in `text` (src/game/pizzaText.ts).

import { C, Custom, Look, S } from '../../data/perkVocab';
import { Pizza, type PizzaType } from '../../data/pizzaDefs';
import { Base, Crust, PizzaId, PizzaPerk, Route, Shape } from '../../data/pizzaNames';
import { Rarity } from '../../data/rarity';
import { ToppingArt } from '../../data/toppingArt';
import { Action, Ally, Cond, Effect, Enh, Guard, Nth, Op, Outlives, Rule, Scope, Stat, Unit, Who } from '../../effects';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.QuattroFormaggi, name: 'Quattro Formaggi', perk: PizzaPerk.Shield,
    shape: Shape.Round, base: Base.White, cheese: 1, toppings: [ToppingArt.BlueCheese, ToppingArt.Parmesan, ToppingArt.Mozzarella], crust: Crust('#dca050'), cost: 50, route: Route.Special, rarity: Rarity.Common,
    effects: [
      Effect.Rule(
        Rule.ExtraShields,
        Enh(Unit.Count(1), Unit.Count(2)),
      ),
      Effect.Rule(Rule.ShieldGlow),
    ],
  }),
  Pizza({
    id: PizzaId.Diavola, name: 'Diavola', perk: PizzaPerk.BurnStomper,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.Salami, ToppingArt.Chili, ToppingArt.Jalapeno], crust: Crust('#cf8a38'), cost: 65, route: Route.Special, rarity: Rarity.Common,
    text: {
      plain: 'Feet that stomp it catch fire',
      enhanced: 'Feet that stomp it burn 50% hotter',
      scene: [50],
    },
    effects: [
      Effect.Rule(
        Rule.StompBurn,
        Enh(Unit.Amount(10), Unit.Amount(15)),
      ),
      Effect.Rule(Rule.HauntedFire),
    ],
  }),
  Pizza({
    id: PizzaId.Stromboli, name: 'Stromboli', perk: PizzaPerk.SturdyMulti,
    shape: Shape.Square, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.StromboliLoaf], crust: Crust('#c98a3e'), cost: 160, route: Route.Milestone, rarity: Rarity.Common,
    text: {
      plain: 'Immune to double and squash stomps',
      enhanced: 'Immune to multi-stomps; 15% stomp block',
    },
    effects: [
      Effect.Rule(
        Rule.ThickCrust,
        Enh(Unit.Chance(0), Unit.Chance(15)),
      ),
      Effect.Rule(Rule.Sturdy),
    ],
  }),
  Pizza({
    id: PizzaId.PizzaBianca, name: 'Pizza Bianca', perk: PizzaPerk.ImmuneEffects,
    shape: Shape.Round, base: Base.White, cheese: 0.55, toppings: [ToppingArt.Basil, ToppingArt.Ricotta, ToppingArt.Lemon], crust: Crust('#ddb064'), cost: 170, route: Route.Milestone, rarity: Rarity.Common,
    effects: [
      Effect.Rule(
        Rule.Immune,
        Enh(Unit.Count(0), Unit.Count(1)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PicklePie, name: 'Pickle Pie', perk: PizzaPerk.Preserve,
    shape: Shape.Round, base: Base.White, cheese: 0.9, toppings: [ToppingArt.Garlic, ToppingArt.Pickle, ToppingArt.Dill], crust: Crust('#d6a050'), cost: 190, route: Route.Pizzeria, rarity: Rarity.Common,
    effects: [
      Effect.Rule(
        Rule.Preserve,
        Enh(Unit.Mult(0.5), Unit.Mult(0.25)),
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
    id: PizzaId.GardenVeggie, name: 'Garden Veggie', perk: PizzaPerk.Regen,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.GreenPepper, ToppingArt.RedPepper, ToppingArt.Onion, ToppingArt.Olive, ToppingArt.Tomato], crust: Crust('#d39646'), cost: 90, route: Route.Special, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(
        Rule.Regen,
        Enh(Unit.Seconds(20), Unit.Seconds(13)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.MeatFeast, name: 'Meat Feast', perk: PizzaPerk.Slices,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Pepperoni, ToppingArt.Sausage, ToppingArt.Bacon, ToppingArt.Ham], crust: Crust('#c88038'), cost: 125, route: Route.Special, rarity: Rarity.Rare,
    text: {
      plain: 'Extra hearty: 12 slices instead of 8',
      enhanced: 'Extra hearty: 14 slices instead of 8',
      scene: [8, 12, 14],
    },
    effects: [
      Effect.Rule(
        Rule.MoreSlices,
        Unit.Count(4),
      ),
      Effect.Rule(
        Rule.EnhanceSlices,
        Unit.Count(2),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SicilianSquare, name: 'Sicilian Square', perk: PizzaPerk.Thick,
    shape: Shape.Square, base: Base.Tomato, cheese: 0.85, toppings: [ToppingArt.Basil, ToppingArt.Parmesan], crust: Crust('#c98a3e'), cost: 370, route: Route.Pizzeria, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(
        Rule.ThickCrust,
        Enh(Unit.Chance(30), Unit.Chance(45)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Calzone, name: 'Calzone', perk: PizzaPerk.HealWeakest,
    shape: Shape.Calzone, base: Base.Tomato, cheese: 0, toppings: [], crust: Crust('#d99a48'), cost: 100, route: Route.Special, rarity: Rarity.Rare,
    text: {
      plain: 'Patches the weakest pizza by 1 slice each wave',
      enhanced: 'Patches the weakest pizza by 2 slices each wave',
    },
    stats: (c) => [
      Effect.Stat(
        Stat.HealWeakest,
        Op.Add(Unit.PerWave(Math.round(c))),
      ),
    ],
    effects: [
      Effect.Rule(Rule.WeakestGlow),
    ],
  }),
  Pizza({
    id: PizzaId.GrandmaSquare, name: 'Grandma Square', perk: PizzaPerk.NeighbourShield,
    shape: Shape.Square, base: Base.White, cheese: 0.9, toppings: [ToppingArt.Garlic, ToppingArt.Basil, ToppingArt.CrushedTomato], crust: Crust('#c4843a'), cost: 390, route: Route.Pizzeria, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(
        Rule.Guard,
        Enh(Unit.Count(0), Unit.Count(1)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PumpkinSpice, name: 'Pumpkin Spice', perk: PizzaPerk.NeverStale,
    shape: Shape.Round, base: Base.White, cheese: 0.5, toppings: [ToppingArt.Pumpkin, ToppingArt.Sage, ToppingArt.Pepita], crust: Crust('#c8803a'), cost: 530, route: Route.Milestone, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(Rule.NeverStale),
      Effect.Rule(
        Rule.BossFreshen,
        Enh(Unit.Count(1), Unit.Count(2)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PizzaFritta, name: 'Pizza Fritta', perk: PizzaPerk.StaleHeal,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.Basil, ToppingArt.FriedPuff, ToppingArt.Ricotta], crust: Crust('#e8a83a'), cost: 460, route: Route.Rare, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(
        Rule.StaleHeal,
        Enh(Unit.Count(2), Unit.Count(3)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Carbonara, name: 'Carbonara', perk: PizzaPerk.RiseOnce,
    shape: Shape.Round, base: Base.White, cheese: 0.7, toppings: [ToppingArt.Guanciale, ToppingArt.BlackPepper, ToppingArt.CarbonaraYolk], crust: Crust('#d8a052'), cost: 490, route: Route.Milestone, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(
        Rule.Rise,
        Enh(Unit.Count(3), Unit.Count(5)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Lahmacun, name: 'Lahmacun', perk: PizzaPerk.BossRegrow,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.Mince, ToppingArt.Parsley], crust: Crust('#dcaa60'), cost: 430, route: Route.Pizzeria, rarity: Rarity.Rare,
    text: {
      plain: '6 slices, all regrow after every boss',
      enhanced: '8 slices, all regrow after every boss',
      scene: [6, 8],
    },
    effects: [
      Effect.Rule(
        Rule.FewerSlices,
        Unit.Count(2),
        Unit.Count(4),
      ),
      Effect.Rule(
        Rule.EnhanceSlices,
        Unit.Count(2),
      ),
      Effect.Rule(Rule.BossRegrow),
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
    id: PizzaId.SpinachFeta, name: 'Spinach & Feta', perk: PizzaPerk.RegenAll,
    shape: Shape.Round, base: Base.White, cheese: 0.7, toppings: [ToppingArt.Spinach, ToppingArt.Feta, ToppingArt.Garlic], crust: Crust('#d9a050'), cost: 275, route: Route.Special, rarity: Rarity.Epic,
    stats: (c) => [
      Effect.Stat(
        Stat.RegenAll,
        Op.Add(Unit.PerWave(Math.round(c))),
      ),
    ],
    effects: [
      Effect.Rule(Rule.RegrowGlow),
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
  Pizza({
    id: PizzaId.SandcastleSundae, name: 'Sandcastle Sundae', perk: PizzaPerk.SandWall,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.BeachSand, ToppingArt.Sandcastle, ToppingArt.SeaShell, ToppingArt.Strawberry], crust: Crust('#e0b068'), cost: 250, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: 'A sand wall blocks 2 stomps each wave',
      enhanced: 'A sand wall blocks 3 stomps each wave',
      scene: [2, 3],
    },
    effects: [
      Effect.WaveStart(
        C(Custom.SandUp),
        { scope: Scope.Field, outlives: Outlives.TidyUp },
      ),
      Effect.Defend(
        Guard.Wall,
        C(Custom.SandWall),
        { scope: Scope.Field, when: Cond.Not(Cond.Haunted), outlives: Outlives.Props },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PhantomWaltz, name: 'Phantom Waltz', perk: PizzaPerk.GhostAlly,
    shape: Shape.Round, base: Base.White, cheese: 0.35, toppings: [ToppingArt.GhostMozz, ToppingArt.GhostRose, ToppingArt.BlackGarlic], crust: Crust('#c8b8c8'), cost: 300, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: '15% of kills: a ghost blocks one stomp',
      enhanced: '22% of kills: a ghost blocks one stomp',
      scene: [22],
    },
    effects: [
      Effect.OnKill(
        Action.Summon(Ally.FriendlyGhost),
        { chance: Unit.Chance(15), cap: Unit.Chance(60) },
      ),
      Effect.WaveOpen(
        C(Custom.GhostsBack),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
      Effect.Defend(
        Guard.Wall,
        C(Custom.GhostGuard),
        { scope: Scope.Field, when: Cond.Not(Cond.Haunted), outlives: Outlives.Props },
      ),
      Effect.EachFrame(
        C(Custom.GhostTick),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
    ],
  }),
];
