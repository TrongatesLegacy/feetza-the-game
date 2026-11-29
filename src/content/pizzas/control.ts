// Crowd-control pizzas: stuns, slows, freezes, shoves, and feet sent wandering or back to the top.
// Each pizza's role is worked out from what its perk declares (src/data/itemRoles.ts) and npm run golden checks it's in
// this file; the registry (src/content/pizzaData.ts) lists every pizza in its order. Declaring one: docs/pizza-plan.md,
// section 18. Their toppings' pictures are drawn in src/content/art/toppings-*.ts; their card text is generated from
// what each declares, or written by hand in `text` (src/game/pizzaText.ts).

import { Custom, Factor, FeetOn, Look, Standing } from '../../data/perkVocab';
import { Pizza, type PizzaType } from '../../data/pizzaDefs';
import { Base, Crust, PizzaId, PizzaPerk, Route, Shape } from '../../data/pizzaNames';
import { Rarity } from '../../data/rarity';
import { ToppingArt } from '../../data/toppingArt';
import { Action, Area, Cond, Dps, Effect, Enh, Grow, Guard, HitStat, Op, Outlives, Rule, Scope, SlowStack, Stat, Target, Unit } from '../../effects';
import { slamStunText } from '../../game/slamMode';

const { scale } = Unit;

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.Funghi, name: 'Funghi', perk: PizzaPerk.Stun,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Mushroom], crust: Crust('#d29342'), cost: 0, route: Route.Pizzeria, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.StunChance,
        Op.Add(scale(Unit.Chance(8), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.ProsciuttoERucola, name: 'Prosciutto e Rucola', perk: PizzaPerk.Knockback,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.8, toppings: [ToppingArt.Prosciutto, ToppingArt.Arugula, ToppingArt.Parmesan], crust: Crust('#d7a050'), cost: 75, route: Route.Special, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.Knockback,
        Op.Boost(scale(Unit.Percent(35), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.MallowMountain, name: 'Mallow Mountain', perk: PizzaPerk.BounceTop,
    shape: Shape.Round, base: Base.Choc, cheese: 0, toppings: [ToppingArt.GrahamCrumb, ToppingArt.MarshMountain], crust: Crust('#b98a52'), cost: 180, route: Route.Milestone, rarity: Rarity.Common,
    effects: [
      Effect.Rule(
        Rule.BounceTop,
        Enh(Unit.Count(1), Unit.Count(2)),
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
        Action.Custom(Custom.PestoSlow),
        Action.Otherwise(Action.Custom(Custom.PestoLetGo)),
      ).Scope(Scope.Target).Only(Cond.Over),
    ],
  }),
  Pizza({
    id: PizzaId.SloppyJoe, name: 'Sloppy Joe', perk: PizzaPerk.StickyStomp,
    shape: Shape.Round, base: Base.Bbq, cheese: 0.6, toppings: [ToppingArt.SloppyMince, ToppingArt.Cheddar, ToppingArt.Pickle, ToppingArt.Onion], crust: Crust('#d29a4a'), cost: 60, route: Route.Special, rarity: Rarity.Common,
    text: {
      plain: 'Stompers get sticky (40% slow, 3s)',
      enhanced: 'Stompers get sticky (60% slow, 3s)',
    },
    look: Look.For(Action.Slow, Look.Sticky),
    effects: [
      Effect.OnStomp(Action.Slow(Unit.Percent(40), Unit.Seconds(3), Target.Stomper())).Scope(Scope.Target).Only(Cond.Slowable),
    ],
  }),
  Pizza({
    id: PizzaId.QuattroPomodori, name: 'Quattro Pomodori', perk: PizzaPerk.SlipStomp,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.4, toppings: [ToppingArt.Tomato, ToppingArt.YellowTomato, ToppingArt.CherryTomato, ToppingArt.SunDried, ToppingArt.Basil], crust: Crust('#d39646'), cost: 260, route: Route.Rare, rarity: Rarity.Common,
    look: Look.For(Action.Stun, Look.Slipped),
    effects: [
      Effect.OnStomp(Action.Stun(Enh(Unit.Seconds(0.5), Unit.Seconds(0.8)), Target.Stomper())).Scope(Scope.Target).Only(Cond.Not(Cond.Boss)),
    ],
  }),
  Pizza({
    id: PizzaId.SmokedSalmonDill, name: 'Smoked Salmon & Dill', perk: PizzaPerk.FirstFreeze,
    shape: Shape.Round, base: Base.White, cheese: 0.3, toppings: [ToppingArt.CremeFraiche, ToppingArt.SmokedSalmon, ToppingArt.Caper, ToppingArt.Dill], crust: Crust('#dcac62'), cost: 290, route: Route.Pizzeria, rarity: Rarity.Common,
    look: Look.For(Action.Freeze, Look.ColdSmoked),
    effects: [
      Effect.OnStomp(Action.Freeze(Enh(Unit.Seconds(2), Unit.Seconds(3)), Target.Stomper())).Scope(Scope.Target).Only(Cond.Not(Cond.Boss)).OncePerWave('salmonWave'),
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
    id: PizzaId.LodgeFonduePie, name: 'Lodge Fondue Pie', perk: PizzaPerk.FondueStick,
    shape: Shape.Round, base: Base.White, cheese: 0.3, toppings: [ToppingArt.Potato, ToppingArt.FondueSwirl, ToppingArt.BreadCube, ToppingArt.Pickle], crust: Crust('#c98a40'), cost: 210, route: Route.Rare, rarity: Rarity.Common,
    look: Look.For(Action.Stun, Look.Fondue),
    effects: [
      Effect.OnStomp(Action.Stun(Enh(Unit.Seconds(0.3), Unit.Seconds(0.5)), Target.Stomper())).Scope(Scope.Target).Only(Cond.Not(Cond.Boss)),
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
    id: PizzaId.PestoGenovese, name: 'Pesto Genovese', perk: PizzaPerk.SlowAbove,
    shape: Shape.Round, base: Base.Pesto, cheese: 0.7, toppings: [ToppingArt.Tomato, ToppingArt.Mozzarella, ToppingArt.Basil], crust: Crust('#d9a050'), cost: 350, route: Route.Pizzeria, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(
        Rule.SlowAbove,
        Enh(Unit.Percent(25), Unit.Percent(38)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.FruttiDiMare, name: 'Frutti di Mare', perk: PizzaPerk.SlowHits,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.5, toppings: [ToppingArt.Shrimp, ToppingArt.Mussel, ToppingArt.Squid, ToppingArt.Basil], crust: Crust('#d39646'), cost: 130, route: Route.Special, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.SlowPct,
        Op.Add(scale(Unit.Percent(20), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Greek, name: 'Greek', perk: PizzaPerk.Disarm,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.7, toppings: [ToppingArt.Onion, ToppingArt.Feta, ToppingArt.Kalamata, ToppingArt.Oregano], crust: Crust('#d9a050'), cost: 155, route: Route.Special, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(
        Rule.Disarm,
        Enh(Unit.Seconds(3), Unit.Seconds(5)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.CajunShrimp, name: 'Cajun Shrimp', perk: PizzaPerk.SlamStun,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.GreenPepper, ToppingArt.Andouille, ToppingArt.CajunShrimp], crust: Crust('#c98238'), cost: 510, route: Route.Milestone, rarity: Rarity.Rare,
    text: {
      plain: () => slamStunText(),
      enhanced: () => slamStunText().replace('1.5s', '2.5s').replace('may stun', 'often stun'),
    },
    stats: () => [
      Effect.Stat(
        Stat.SlamStun,
        Op.On(),
      ),
    ],
    effects: [
      Effect.Rule(
        Rule.SlamStun,
        Enh(Unit.Seconds(1.5), Unit.Seconds(2.5)),
        Enh(Unit.Chance(25), Unit.Chance(40)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.HotHoneyChicken, name: 'Hot Honey Chicken', perk: PizzaPerk.HoneyStomp,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.FriedChicken, ToppingArt.Chili, ToppingArt.SpringOnion, ToppingArt.HoneyDrizzle], crust: Crust('#d28f3c'), cost: 115, route: Route.Special, rarity: Rarity.Rare,
    look: Look.For(Action.Burn, Look.HotHoney),
    effects: [
      Effect.OnStomp(
        Action.Slow(Unit.Percent(40), Unit.Seconds(3), Target.Stomper()),
        Action.Burn(Dps.Smack(Unit.Mult(1)), Unit.Seconds(3), Target.Stomper()),
      ).Scope(Scope.Target),
    ],
  }),
  Pizza({
    id: PizzaId.DiscoDinerPie, name: 'Disco Diner Pie', perk: PizzaPerk.DanceBeat,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.VinylPepperoni, ToppingArt.GreenPepper, ToppingArt.RedPepper, ToppingArt.Basil], crust: Crust('#d8983e'), cost: 450, route: Route.Rare, rarity: Rarity.Rare, finish: { glow: 0xff5ad8, sparkle: true },
    text: {
      plain: 'Every 30s a dance beat slows feet 30%',
      enhanced: 'Every 20s a dance beat slows feet 30%',
    },
    look: Look.All(Look.For(Action.Slow, Look.DanceNote), Look.For(Action.Area, Look.DanceBreak)),
    effects: [
      Effect.Every(
        Unit.Seconds(30),
        Action.Area(Area.Field(Standing), Action.Slow(Unit.Percent(30), Unit.Seconds(2), Target.Each).Stack(SlowStack.Strongest).Fixed),
      ).Only(Cond.AnyFoot(Standing)),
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
      Effect.OnStomp(Action.Custom(Custom.FrostFire)).Scope(Scope.Target),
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
      Effect.WaveStart(Action.Custom(Custom.TimeStopSet)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
      Effect.FrameStart(Action.Custom(Custom.TimeStopArrive)).Scope(Scope.Field).Outlives(Outlives.Props),
      Effect.Aura(Action.Custom(Custom.TimeStopHold)).Scope(Scope.Field).Outlives(Outlives.Props),
    ],
  }),
  Pizza({
    id: PizzaId.SquidInkNero, name: 'Squid Ink Nero', perk: PizzaPerk.InkSpray,
    shape: Shape.Round, base: Base.Ink, cheese: 0.1, toppings: [ToppingArt.InkPool, ToppingArt.Squid, ToppingArt.InkTentacle, ToppingArt.Lemon, ToppingArt.Parsley], crust: Crust('#3a2a3e'), cost: 260, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: 'Smacks spray ink: feet wander for 1.5s',
      enhanced: 'Smacks spray ink: feet wander for 2.5s',
      scene: [1.5, 2.5],
    },
    effects: [
      Effect.OnSmack(Action.Custom(Custom.InkSpray)).Scope(Scope.Sum).Only(Cond.Alive),
      Effect.EachFrame(Action.Custom(Custom.InkTick)).Scope(Scope.Field).Outlives(Outlives.Props),
    ],
  }),
  Pizza({
    id: PizzaId.SnowballPie, name: 'Snowball Pie', perk: PizzaPerk.Snowball,
    shape: Shape.Round, base: Base.White, cheese: 0.2, toppings: [ToppingArt.Snowball, ToppingArt.Rosemary, ToppingArt.WhiteOnion, ToppingArt.FrostRim], crust: Crust('#dcc8a8'), cost: 230, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: 'Every 8th smack: a snowball freezes 2s',
      enhanced: 'Every 5th smack: a snowball freezes 2s',
      scene: [2],
    },
    effects: [
      Effect.OnSmack(Action.Custom(Custom.Snowball)).Scope(Scope.Each).Nth(Enh(Unit.Count(8), Unit.Count(5)), 'snowN'),
    ],
  }),
  Pizza({
    id: PizzaId.CreamPieSupreme, name: 'Cream Pie Supreme', perk: PizzaPerk.PieSplat,
    shape: Shape.Round, base: Base.Pink, cheese: 0, toppings: [ToppingArt.CreamSplats, ToppingArt.Strawberry, ToppingArt.MiniCreamPie, ToppingArt.Sprinkles], crust: Crust('#d9a050'), cost: 220, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: 'Kills leave a pie splat: next foot slips',
      enhanced: 'Kills leave a pie splat: slips for 1.5s',
      scene: [1.5],
    },
    effects: [
      Effect.OnKill(Action.Custom(Custom.PieSplat)),
      Effect.Defend(
        Guard.Early,
        Action.Custom(Custom.Slip),
      ).Scope(Scope.Field).Only(Cond.Not(Cond.Pierces)).Outlives(Outlives.Props),
      Effect.WaveClose(Action.Custom(Custom.EpicsAway)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
    ],
  }),
  Pizza({
    id: PizzaId.SteamBunPie, name: 'Steam Bun Pie', perk: PizzaPerk.SteamVent,
    shape: Shape.Round, base: Base.Bbq, cheese: 0.1, toppings: [ToppingArt.BaoBun, ToppingArt.CarrotGear, ToppingArt.SpringOnion, ToppingArt.Chili], crust: Crust('#d8b07a'), cost: 270, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: 'Every 20s steam blows diving feet back',
      enhanced: 'Every 13s steam blows diving feet back',
    },
    effects: [
      Effect.Every(
        Unit.Seconds(20),
        Action.Custom(Custom.SteamVents),
      ).Only(Cond.AnyFoot(Cond.All(Standing, Cond.Diving, Cond.Down(Unit.Px(300))))),
    ],
  }),
  Pizza({
    id: PizzaId.ChimneySootPie, name: 'Chimney Soot Pie', perk: PizzaPerk.SootAbove,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.15, toppings: [ToppingArt.BrickChorizo, ToppingArt.BlackPepper, ToppingArt.SootDust], crust: Crust('#6a4a36'), cost: 210, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: 'Feet above it are lost in soot for 2s',
      enhanced: 'Feet above it are lost in soot for 3s',
      scene: [2, 3],
    },
    effects: [
      Effect.EachFrame(Action.Custom(Custom.SootTick)).Scope(Scope.Field),
      Effect.EachFrame(Action.Custom(Custom.SootCloud)).Scope(Scope.Field).Outlives(Outlives.Props),
    ],
  }),
  Pizza({
    id: PizzaId.GorgonsGaze, name: "Gorgon's Gaze", perk: PizzaPerk.GorgonGaze,
    shape: Shape.Round, base: Base.Pesto, cheese: 0.3, toppings: [ToppingArt.StoneMozz, ToppingArt.GorgonSnake, ToppingArt.Olive, ToppingArt.Basil], crust: Crust('#b8a888'), cost: 880, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: 'First foot above each wave: stone 3s, ×2',
      enhanced: 'First foot above each wave: stone 5s, ×2',
      scene: [2, 3, 5],
    },
    effects: [
      Effect.EachFrame(Action.Custom(Custom.GorgonTick)).Scope(Scope.Field),
      Effect.EachFrame(Action.Custom(Custom.GorgonStone)).Scope(Scope.Field).Outlives(Outlives.Props),
      Effect.PerHit(
        HitStat.Damage,
        Grow.By(Factor.Stone),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.LabyrinthLasagne, name: 'Labyrinth Lasagne', perk: PizzaPerk.MazeLost,
    shape: Shape.Square, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.MazeLasagne, ToppingArt.Parmesan], crust: Crust('#c8903e'), cost: 820, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: 'Stompers get lost: 2s late, a new lane',
      enhanced: 'Stompers get lost: 3s late, a new lane',
      scene: [2, 3],
    },
    effects: [
      Effect.OnStomp(Action.Custom(Custom.Lose)).Scope(Scope.Target).Only(Cond.All(Cond.Not(Cond.Boss), Cond.Not(Cond.Puppet), Cond.Not(Cond.Free))),
      Effect.EachFrame(Action.Custom(Custom.MazeTick)).Scope(Scope.Field).Outlives(Outlives.Props),
    ],
  }),
  Pizza({
    id: PizzaId.SirensSong, name: "Siren's Song", perk: PizzaPerk.SirenSong,
    shape: Shape.Round, base: Base.White, cheese: 0.3, toppings: [ToppingArt.SirenScales, ToppingArt.Shrimp, ToppingArt.Pearl], crust: Crust('#d8b890'), cost: 1050, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: 'Every 25s a song freezes every foot 1.5s',
      enhanced: 'Every 17s a song freezes every foot 1.5s',
      scene: [1.5],
    },
    effects: [
      Effect.Every(
        Unit.Seconds(25),
        Action.Custom(Custom.SirenSong),
      ).TicksWhile(FeetOn).Only(FeetOn),
    ],
  }),
  Pizza({
    id: PizzaId.HarpyFeatherPie, name: 'Harpy Feather Pie', perk: PizzaPerk.HarpyGust,
    shape: Shape.Round, base: Base.Bbq, cheese: 0.45, toppings: [ToppingArt.FriedChicken, ToppingArt.HarpyFeather, ToppingArt.Chili], crust: Crust('#b87a40'), cost: 720, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: 'Every 5s feet above are blown 100px up',
      enhanced: 'Every 5s feet above are blown 150px up',
      scene: [5, 100, 150],
    },
    effects: [
      Effect.WaveStart(Action.Custom(Custom.HarpyReset)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
      Effect.EachFrame(Action.Custom(Custom.HarpyTick)).Scope(Scope.Field),
      Effect.EachFrame(Action.Custom(Custom.HarpyBlown)).Scope(Scope.Field).Outlives(Outlives.Props),
    ],
  }),
  Pizza({
    id: PizzaId.CharybdisSwirl, name: 'Charybdis Swirl', perk: PizzaPerk.Whirlpool,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.WhirlSauce, ToppingArt.Mussel, ToppingArt.Squid], crust: Crust('#c89a68'), cost: 900, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: '10% of smacks: a whirlpool stuns 1.5s',
      enhanced: '15% of smacks: a whirlpool stuns 1.5s',
      scene: [1.5],
    },
    effects: [
      Effect.OnSmack(
        Unit.Chance(10),
        Action.Custom(Custom.Whirlpool),
      ).Only(Cond.Alive).Cap(Unit.Chance(40)),
      Effect.EachFrame(Action.Custom(Custom.WhirlTick)).Scope(Scope.Field).Outlives(Outlives.Props),
    ],
  }),
  Pizza({
    id: PizzaId.FenrirsHowl, name: "Fenrir's Howl", perk: PizzaPerk.FenrirHowl,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.WolfPrints, ToppingArt.Sausage, ToppingArt.GleipnirChain, ToppingArt.BlackPepper], crust: Crust('#9a7e62'), cost: 800, route: Route.Milestone, rarity: Rarity.Epic,
    text: {
      plain: 'Pizza lost: every foot flees to the top',
      enhanced: 'Pizza lost: all feet flee, stunned 1s',
      scene: [1],
    },
    effects: [
      Effect.OnLost(Action.Custom(Custom.FenrirHowl)).Scope(Scope.Field).Outlives(Outlives.OwnMoment),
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
      Effect.EachFrame(Action.Custom(Custom.CoilTick)).Scope(Scope.Field),
      Effect.EachFrame(Action.Custom(Custom.CoilHold)).Scope(Scope.Field).Outlives(Outlives.Props),
    ],
  }),
];
