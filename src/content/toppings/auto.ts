// Automatic attacks: toppings that hit without a smack (burns, orbiting cutters, olives, garlic, the procs, the throws,
// the drone). The STATS tab's Automatic attacks section; momentum cools them while you stop smacking.
// Each topping's role is worked out from its effects (src/data/itemRoles.ts) and npm run golden checks it's in this
// file; the registry (src/content/toppingData.ts) lists every topping in its deal order.

import type { Upgrade } from '../../data/upgrades';
import { Rarity } from '../../data/rarity';
import { KitTopping, Topping } from '../../data/toppingDefs';
import { Action, Colour, Effect, Flight, Op, Prop, Stat, Target, Trick, Unit } from '../../effects';
import { Look } from '../../data/perkVocab';
import { procGrowth } from '../../game/cardText';

export const toppings: Upgrade[] = [
  // ——— Common ———
  Topping({
    id: 'chili', name: 'Chili Flakes', icon: '🌶️',
    rarity: Rarity.Common,
    maxLevel: 5,
    effects: [
      Effect.Stat(
        Stat.BurnDps,
        Op.Add(Unit.Amount(6)),
      ),
    ],
  }),
  Topping({
    id: 'oil', name: 'Olive Oil Drizzle', icon: '🫗',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.Stat(
        Stat.BurnDps,
        Op.Add(Unit.Amount(3)),
      ),
    ],
  }),
  Topping({
    id: 'knots', name: 'Garlic Knots', icon: '🥨',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.Stat(
        Stat.GarlicDps,
        Op.Add(Unit.Amount(4)),
      ),
    ],
  }),
  Topping({
    id: 'flour', name: 'Flour Bomb', icon: '💨',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.OnKill(
        Unit.Chance(20),
        Action.Damage(Unit.Mult(1), Target.Killed(Unit.Px(150))),
      ),
    ],
    look: Look.Burst(Colour.White),
  }),
  Topping({
    id: 'grinder', name: 'Pepper Grinder', icon: '🫑',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.OnSmack(
        Unit.Chance(15),
        Action.Burn(Unit.Mult(0.6), Unit.Seconds(3), Target.Smacked(Unit.Px(120))),
      ),
    ],
    look: Look.Fire(Colour.Orange),
  }),
  Topping({
    id: 'saucesplash', name: 'Sauce Splash', icon: '🥫',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.OnKill(
        Unit.Chance(25),
        Action.Damage(Unit.Mult(0.6), Target.Killed(Unit.Px(170))),
        Action.Slow(Unit.Percent(30), Unit.Seconds(2), Target.Killed(Unit.Px(170))),
      ),
    ],
    look: Look.Burst(Colour.Red),
  }),
  Topping({
    id: 'crustedge', name: 'Crusty Edge', icon: '🥯',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.OnSmack(
        Unit.Chance(12),
        Action.Damage(Unit.Mult(0.8), Target.Smacked(Unit.Px(140))),
      ),
    ],
    look: Look.Burst(Colour.Crust),
  }),
  Topping({
    id: 'chilioil', name: 'Chili Oil', icon: '🧴',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.Every(
        Unit.Seconds(6),
        Action.Burn(Unit.Mult(0.5), Unit.Seconds(3), Target.Random(Unit.Count(2))),
      ),
    ],
    look: Look.Fire(Colour.Red),
  }),
  Topping({
    id: 'frisbee', name: 'Dough Frisbee', icon: '🥏',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.Every(
        Unit.Seconds(6),
        Action.Damage(Unit.Mult(1.5), Target.Random(Unit.Count(1))),
      ),
    ],
    look: Look.Rain(Colour.Dough),
  }),
  Topping({
    id: 'anchovy', name: 'Anchovy Fling', icon: '🐟',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(1), Target.Front(Unit.Count(1))),
      ),
    ],
    look: Look.Rain(Colour.Cyan),
  }),
  Topping({
    id: 'cheeseburst', name: 'Cheese Burst', icon: '🫕',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.OnKill(
        Unit.Chance(20),
        Action.Damage(Unit.Mult(0.8), Target.Killed(Unit.Px(200))),
      ),
    ],
    look: Look.Burst(Colour.Gold),
  }),
  Topping({
    id: 'stretch', name: 'Cheese Stretch', icon: '🧵',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.OnSmack(
        Unit.Chance(12),
        Action.Chain(Unit.Mult(0.6), Unit.Count(1), Target.Smacked()),
      ),
    ],
    look: Look.Zap(Colour.Gold),
  }),
  Topping({
    id: 'sesame', name: 'Sesame Seeds', icon: '🌾',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.OnKill(
        Unit.Chance(30),
        Action.Damage(Unit.Mult(0.5), Target.Random(Unit.Count(3))),
      ),
    ],
    look: Look.Rain(Colour.Dough),
  }),
  Topping({
    id: 'rocket', name: 'Rocket Leaves', icon: '🥬',
    rarity: Rarity.Common,
    maxLevel: 3,
    effects: [
      Effect.Every(
        Unit.Seconds(8),
        Action.Damage(Unit.Mult(0.8), Target.All),
      ),
    ],
    look: Look.Wind(Colour.Green),
  }),
  Topping({
    id: 'anchovytoss', name: 'Anchovy Toss', icon: '🐠',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.Every(
        Unit.Seconds(6),
        Action.Throw(Prop.Anchovy, Flight.Straight, Unit.Mult(1.5), Target.Front(Unit.Count(1))),
      ),
    ],
    look: Look.Burst(Colour.Anchovy),
  }),
  KitTopping({
    id: 'tiedlaces', name: 'Tied Laces', icon: '🪢',
    rarity: Rarity.Common,
    maxLevel: 3,
    text: { up: (l) => (l <= 1 ? 'Every 8s: ties 2 feet together; smack one, the other takes 0.5×' : `Every ${(8 / (1 + 0.2 * (l - 1))).toFixed(1)}s: ties 2 feet together; smack one, the other takes ${0.5 + 0.25 * (l - 1)}× (LV 1: every 8s, 0.5×)`) },
    effects: [
      Effect.Trick(Trick.TiedLaces),
    ],
  }),
  KitTopping({
    id: 'napkinninja', name: 'Napkin Ninja', icon: '🥷',
    rarity: Rarity.Common,
    maxLevel: 3,
    text: { up: (l) => (l <= 1 ? '20% of misses fling a napkin at a foot (0.5s stun)' : `${20 + 10 * (l - 1)}% of misses fling a napkin at a foot: 0.5s stun (LV 1: 20%)`) },
    effects: [
      Effect.Trick(Trick.NapkinNinja),
    ],
  }),
  // ——— Rare ———
  Topping({
    id: 'cutter', name: 'Orbiting Cutter', icon: '⚙️',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.Stat(
        Stat.Cutters,
        Op.Add(Unit.Count(1)),
      ),
    ],
  }),
  Topping({
    id: 'garlic', name: 'Garlic Breath', icon: '🧄',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.Stat(
        Stat.GarlicDps,
        Op.Add(Unit.Amount(8)),
      ),
    ],
  }),
  Topping({
    id: 'olive', name: 'Olive Launcher', icon: '🫒',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.Stat(
        Stat.OliveRate,
        Op.Set(Unit.Every(Unit.Seconds(1.6))).EachLevelUp.Mul(Unit.Mult(1.35)),
      ),
    ],
  }),
  Topping({
    id: 'wheel', name: 'Pizza Wheel', icon: '🛞',
    rarity: Rarity.Rare,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.Cutters,
        Op.Add(Unit.Count(1)),
      ),
      Effect.Stat(
        Stat.CutterDmg,
        Op.Add(Unit.Amount(4)),
      ),
    ],
  }),
  Topping({
    id: 'spicerack', name: 'Spice Rack', icon: '🗄️',
    rarity: Rarity.Rare,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.BurnDps,
        Op.Add(Unit.Amount(3)),
      ),
      Effect.Stat(
        Stat.CritChance,
        Op.Add(Unit.Chance(3)),
      ),
      Effect.Stat(
        Stat.StunChance,
        Op.Add(Unit.Chance(3)),
      ),
    ],
  }),
  Topping({
    id: 'meatball', name: 'Meatball Mortar', icon: '🧆',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(2), Target.Blast(Unit.Count(1), Unit.Px(160))),
      ),
    ],
    look: Look.Rain(Colour.Brown),
  }),
  Topping({
    id: 'calzonebomb', name: 'Calzone Bomb', icon: '🥟',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.OnKill(
        Unit.Chance(30),
        Action.Damage(Unit.Mult(2), Target.Killed(Unit.Px(220))),
      ),
    ],
    look: Look.Burst(Colour.Orange),
  }),
  Topping({
    id: 'fireball', name: 'Fireball', icon: '🔥',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(1.5), Target.Blast(Unit.Count(1), Unit.Px(180))),
        Action.Burn(Unit.Mult(0.8), Unit.Seconds(3), Target.Blast(Unit.Count(1), Unit.Px(180))),
      ),
    ],
    look: Look.Fire(Colour.Red),
  }),
  Topping({
    id: 'shock', name: 'Static Shock', icon: '🔋',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Chain(Unit.Mult(0.8), Unit.Count(3), Target.Smacked()),
      ),
    ],
    look: Look.Zap(Colour.Cyan),
  }),
  Topping({
    id: 'stinkbomb', name: 'Stink Bomb', icon: '🦨',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.Every(
        Unit.Seconds(6),
        Action.Damage(Unit.Mult(1.2), Target.BlastFront(Unit.Count(1), Unit.Px(220))),
        Action.Slow(Unit.Percent(30), Unit.Seconds(2), Target.BlastFront(Unit.Count(1), Unit.Px(220))),
      ),
    ],
    look: Look.Ink(Colour.Olive),
  }),
  Topping({
    id: 'sauceflood', name: 'Sauce Flood', icon: '🍅',
    rarity: Rarity.Rare,
    maxLevel: 3,
    effects: [
      Effect.Every(
        Unit.Seconds(10),
        Action.Damage(Unit.Mult(1.2), Target.All),
        Action.Slow(Unit.Percent(20), Unit.Seconds(2), Target.All),
      ),
    ],
    look: Look.Wind(Colour.Red),
  }),
  Topping({
    id: 'thunder', name: 'Thunder Crust', icon: '🔌',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.OnKill(
        Unit.Chance(20),
        Action.Chain(Unit.Mult(1.2), Unit.Count(4), Target.Killed()),
      ),
    ],
    look: Look.Zap(Colour.Cyan),
  }),
  Topping({
    id: 'boomerang', name: 'Boomerang Peel', icon: '🪃',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Damage(Unit.Mult(1), Target.Random(Unit.Count(2))),
      ),
    ],
    look: Look.Burst(Colour.Crust),
  }),
  Topping({
    id: 'greasefire', name: 'Grease Fire', icon: '🍟',
    rarity: Rarity.Rare,
    maxLevel: 3,
    effects: [
      Effect.OnStomp(Action.Burn(Unit.Mult(1.5), Unit.Seconds(4), Target.Stomper(Unit.Px(200)))),
    ],
    look: Look.Fire(Colour.Orange),
  }),
  Topping({
    id: 'ricochet', name: 'Ricochet', icon: '🎱',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.Every(
        Unit.Seconds(3),
        Action.Damage(Unit.Mult(1.2), Target.Front(Unit.Count(1))),
      ),
    ],
    look: Look.Burst(Colour.Blue),
  }),
  Topping({
    id: 'tremor', name: 'Tremor', icon: '🪨',
    rarity: Rarity.Rare,
    maxLevel: 3,
    effects: [
      Effect.Every(
        Unit.Seconds(8),
        Action.Damage(Unit.Mult(1.5), Target.All),
        Action.Knock(Unit.Amount(300), Target.All),
      ),
    ],
    look: Look.Burst(Colour.Brown),
  }),
  Topping({
    id: 'shards', name: 'Crust Shards', icon: '🥐',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.OnKill(
        Unit.Chance(35),
        Action.Damage(Unit.Mult(0.8), Target.Random(Unit.Count(3))),
      ),
    ],
    look: Look.Rain(Colour.Crust),
  }),
  Topping({
    id: 'stampede', name: 'Stampede', icon: '🐂',
    rarity: Rarity.Rare,
    maxLevel: 3,
    effects: [
      Effect.Every(
        Unit.Seconds(9),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(3))).Knock(Unit.Amount(600)),
      ),
    ],
    look: Look.Wind(Colour.Brown),
  }),
  Topping({
    id: 'lemon', name: 'Zesty Lemon', icon: '🍋',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.OnSmack(
        Unit.Chance(18),
        Action.Damage(Unit.Mult(1.2), Target.Smacked(Unit.Px(130))),
      ),
    ],
    look: Look.Burst(Colour.Lemon),
  }),
  Topping({
    id: 'meatballbounce', name: 'Meatball Bounce', icon: '🍝',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.Every(
        Unit.Seconds(6),
        Action.Throw(Prop.Meatball, Flight.Bounce(Unit.Mult(1.5), Unit.Mult(1)), Unit.Mult(2), Target.Random(Unit.Count(1))),
      ),
    ],
    look: Look.Burst(Colour.Rust),
    text: { up: (l) => (l <= 1 ? 'Every 6s: a meatball bounces through 3 feet (2×, 1.5×, 1×)' : procGrowth(l)) },
  }),
  Topping({
    id: 'pizzacutter', name: 'Pizza Cutter', icon: '💿',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.Every(
        Unit.Seconds(7),
        Action.Throw(Prop.PizzaCutter, Flight.Boomerang(Unit.Mult(2)), Unit.Mult(2), Target.Front(Unit.Count(1))),
      ),
    ],
    look: Look.Burst(Colour.Silver),
    text: { up: (l) => (l <= 1 ? 'Every 7s: a pizza cutter boomerang hits out and back (2× each)' : procGrowth(l)) },
  }),
  Topping({
    id: 'rollingcutter', name: 'Rolling Cutter', icon: '☸️',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.Every(
        Unit.Seconds(6),
        Action.Throw(Prop.WheelCutter, Flight.Roll(Unit.Px(90)), Unit.Mult(2), Target.Random(Unit.Count(1))),
      ),
    ],
    look: Look.Burst(Colour.Silver),
    text: { up: (l) => (l <= 1 ? 'Every 6s: a cutter wheel rolls through a lane (2× each foot)' : procGrowth(l)) },
  }),
  // ——— Epic ———
  Topping({
    id: 'sawblades', name: 'Saw Blades', icon: '🪚',
    rarity: Rarity.Epic,
    maxLevel: 2,
    effects: [
      Effect.Stat(
        Stat.Cutters,
        Op.Add(Unit.Count(2)),
      ),
      Effect.Stat(
        Stat.CutterDmg,
        Op.Add(Unit.Amount(8)),
      ),
    ],
  }),
  Topping({
    id: 'radiant', name: 'Radiant Crust', icon: '☀️',
    rarity: Rarity.Epic,
    maxLevel: 2,
    effects: [
      Effect.Stat(
        Stat.GarlicDps,
        Op.Add(Unit.Amount(12)),
      ),
    ],
  }),
  // (3 feet, not every foot: burning the whole table 80% of the time let a stacked build clear waves on its own)
  Topping({
    id: 'inferno', name: 'Inferno Crust', icon: '🏮',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.Every(
        Unit.Seconds(6),
        Action.Burn(Unit.Mult(1.5), Unit.Seconds(4), Target.Random(Unit.Count(3))),
      ),
    ],
    look: Look.Fire(Colour.Red),
  }),
  Topping({
    id: 'meteor', name: 'Meteor Pepperoni', icon: '🌠',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.Every(
        Unit.Seconds(7),
        Action.Damage(Unit.Mult(4), Target.Blast(Unit.Count(2), Unit.Px(220))),
      ),
    ],
    look: Look.Rain(Colour.Orange),
  }),
  Topping({
    id: 'storm', name: 'Lightning Storm', icon: '⛈️',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.Every(
        Unit.Seconds(5),
        Action.Chain(Unit.Mult(2), Unit.Count(5), Target.Random(Unit.Count(1))),
      ),
    ],
    look: Look.Zap(Colour.Cyan),
  }),
  Topping({
    id: 'firecracker', name: 'Firecracker', icon: '🧨',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.OnKill(
        Unit.Chance(35),
        Action.Damage(Unit.Mult(3), Target.Killed(Unit.Px(260))),
      ),
    ],
    look: Look.Burst(Colour.Red),
  }),
  Topping({
    id: 'shockwave', name: 'Shockwave', icon: '📯',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Damage(Unit.Mult(1.5), Target.NearPeel(Unit.Px(240))),
      ),
    ],
    look: Look.Burst(Colour.Gold),
  }),
  Topping({
    id: 'gravitybomb', name: 'Gravity Bomb', icon: '💣',
    rarity: Rarity.Epic,
    maxLevel: 2,
    effects: [
      Effect.Every(
        Unit.Seconds(10),
        Action.Stun(Unit.Seconds(1.5), Target.All),
        Action.Damage(Unit.Mult(2), Target.All),
      ),
    ],
    look: Look.Burst(Colour.Purple),
  }),
  Topping({
    id: 'mortar', name: 'Pizza Mortar', icon: '🎆',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.Every(
        Unit.Seconds(4),
        Action.Damage(Unit.Mult(2.5), Target.BlastFront(Unit.Count(1), Unit.Px(200))),
      ),
    ],
    look: Look.Rain(Colour.Orange),
  }),
  Topping({
    id: 'cascade', name: 'Cascade', icon: '💦',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.OnKill(
        Unit.Chance(30),
        Action.Chain(Unit.Mult(1.2), Unit.Count(4), Target.Killed()),
      ),
    ],
    look: Look.Zap(Colour.Blue),
  }),
  Topping({
    id: 'hail', name: 'Hailstorm', icon: '🌧️',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.Every(
        Unit.Seconds(6),
        Action.Damage(Unit.Mult(1.2), Target.Random(Unit.Count(6))),
      ),
    ],
    look: Look.Rain(Colour.Ice),
  }),
  Topping({
    id: 'goldrain', name: 'Gold Rain', icon: '🪙',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.OnKill(
        Unit.Chance(20),
        Action.Tips(Unit.Amount(4)),
        Action.Damage(Unit.Mult(1), Target.Killed(Unit.Px(180))),
      ),
    ],
    look: Look.Gold(Colour.Gold),
  }),
  Topping({
    id: 'tornado', name: 'Tornado', icon: '🌪️',
    rarity: Rarity.Epic,
    maxLevel: 2,
    effects: [
      Effect.Every(
        Unit.Seconds(8),
        Action.Knock(Unit.Amount(900), Target.All),
        Action.Damage(Unit.Mult(1.5), Target.All),
      ),
    ],
    look: Look.Wind(Colour.Silver),
  }),
  Topping({
    id: 'spikedplates', name: 'Spiked Plates', icon: '📌',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.OnStomp(
        Action.Damage(Unit.Mult(4), Target.Stomper(Unit.Px(200))),
        Action.Stun(Unit.Seconds(1), Target.Stomper()),
      ),
    ],
    look: Look.Burst(Colour.Silver),
  }),
  Topping({
    id: 'volcano', name: 'Volcano', icon: '🌋',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.Every(
        Unit.Seconds(9),
        Action.Damage(Unit.Mult(3), Target.Blast(Unit.Count(3), Unit.Px(200))),
        Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.Blast(Unit.Count(3), Unit.Px(200))),
      ),
    ],
    look: Look.Fire(Colour.Red),
  }),
  Topping({
    id: 'calzonecannon', name: 'Calzone Cannon', icon: '🌯',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.Every(
        Unit.Seconds(9),
        Action.Throw(Prop.Calzone, Flight.Explode(Unit.Px(210), Unit.Mult(2)), Unit.Mult(4), Target.Toughest(Unit.Count(1))),
      ),
    ],
    look: Look.Burst(Colour.Baked),
    text: { up: (l) => (l <= 1 ? 'Every 9s: a calzone lob that explodes (4×, 2× nearby)' : procGrowth(l)) },
  }),
  KitTopping({
    id: 'pizzadrone', name: 'Pizza Drone', icon: '🛸',
    rarity: Rarity.Epic,
    maxLevel: 3,
    text: { up: (l) => (l <= 1 ? 'A drone zaps a foot every 2s for 25% of a smack (range: twice your smack reach)' : `The drone zaps a foot every 2s for ${25 * l}% of a smack (LV 1: 25%)`) },
    effects: [
      Effect.Trick(Trick.PizzaDrone),
    ],
  }),
  KitTopping({
    id: 'woodfired', name: 'Wood-Fired', icon: '🏕️',
    rarity: Rarity.Epic,
    maxLevel: 2,
    text: { up: (l) => (l <= 1 ? 'Every 10th smack is a fireball: 4× and it burns' : 'Every 7th smack is a fireball: 4× and it burns (was every 10th)') },
    effects: [
      Effect.Trick(Trick.WoodFired),
    ],
  }),
  // ——— Legendary ———
  Topping({
    id: 'apocalypse', name: 'Pizzapocalypse', icon: '☄️',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    effects: [
      Effect.Every(
        Unit.Seconds(8),
        Action.Damage(Unit.Mult(5), Target.Blast(Unit.Count(3), Unit.Px(240))),
        Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.Blast(Unit.Count(3), Unit.Px(240))),
      ),
    ],
    look: Look.Fire(Colour.Red),
  }),
  Topping({
    id: 'mjolnir', name: 'Thunder Peel', icon: '🔨',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    effects: [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Chain(Unit.Mult(2.5), Unit.Count(6), Target.Smacked()),
      ),
    ],
    look: Look.Zap(Colour.Cyan),
  }),
  Topping({
    id: 'eclipse', name: 'Total Eclipse', icon: '🌑',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    effects: [
      Effect.Every(
        Unit.Seconds(15),
        Action.Damage(Unit.Mult(8), Target.All),
        Action.Stun(Unit.Seconds(2), Target.All),
      ),
    ],
    look: Look.Slam(Colour.Purple),
  }),
  Topping({
    id: 'singularity', name: 'Singularity', icon: '🌌',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    effects: [
      Effect.Every(
        Unit.Seconds(12),
        Action.Damage(Unit.Mult(6), Target.All),
        Action.Slow(Unit.Percent(50), Unit.Seconds(3), Target.All),
      ),
    ],
    look: Look.Ink(Colour.Purple),
  }),
  Topping({
    id: 'phoenix', name: 'Phoenix Oven', icon: '🦅',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    effects: [
      Effect.OnKill(
        Unit.Chance(50),
        Action.Damage(Unit.Mult(3), Target.Killed(Unit.Px(280))),
        Action.Burn(Unit.Mult(2), Unit.Seconds(3), Target.Killed(Unit.Px(280))),
      ),
    ],
    look: Look.Fire(Colour.Orange),
  }),
  Topping({
    id: 'doomsday', name: 'Doomsday Crust', icon: '💀',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    effects: [
      Effect.OnKill(
        Unit.Chance(15),
        Action.Damage(Unit.Mult(6), Target.All),
      ),
    ],
    look: Look.Slam(Colour.Red),
  }),
  Topping({
    id: 'zeus', name: 'Bolt from the Blue', icon: '🌩️',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    effects: [
      Effect.Every(
        Unit.Seconds(4),
        Action.Chain(Unit.Mult(3), Unit.Count(6), Target.Toughest(Unit.Count(1))),
      ),
    ],
    look: Look.Zap(Colour.Blue),
  }),
  Topping({
    id: 'frostgiant', name: 'Frost Giant', icon: '☃️',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    effects: [
      Effect.Every(
        Unit.Seconds(10),
        Action.Freeze(Unit.Seconds(3), Target.All),
        Action.Damage(Unit.Mult(3), Target.All),
      ),
    ],
    look: Look.Frost(Colour.Cyan),
  }),
  Topping({
    id: 'dragon', name: 'Dragon’s Breath', icon: '🐲',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    effects: [
      Effect.Every(
        Unit.Seconds(5),
        Action.Burn(Unit.Mult(3), Unit.Seconds(4), Target.Front(Unit.Count(4))),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(4))),
      ),
    ],
    look: Look.Fire(Colour.Red),
  }),
  Topping({
    id: 'blackhole', name: 'Black Hole', icon: '🕳️',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    effects: [
      Effect.Every(
        Unit.Seconds(14),
        Action.Damage(Unit.Mult(10), Target.Toughest(Unit.Count(3))),
        Action.Stun(Unit.Seconds(2), Target.All),
      ),
    ],
    look: Look.Ink(Colour.Void),
  }),
  Topping({
    id: 'supernova', name: 'Supernova', icon: '🌟',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    effects: [
      Effect.OnKill(
        Unit.Chance(25),
        Action.Damage(Unit.Mult(4), Target.Killed(Unit.Px(320))).Knock(Unit.Amount(900)),
      ),
    ],
    look: Look.Burst(Colour.Gold),
  }),
  KitTopping({
    id: 'headchef', name: 'Head Chef', icon: '👩‍🍳',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    text: { up: 'Every throw (peel or topping) fires 1 extra prop' },
    offerIf: (env) => env.throws,
    effects: [
      Effect.Trick(Trick.HeadChef),
    ],
  }),
];
