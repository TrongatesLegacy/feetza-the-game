// Automatic attacks: toppings that hit without a smack (burns, orbiting cutters, olives, garlic, the procs, the throws,
// the drone). The STATS tab's Automatic attacks section; momentum cools them while you stop smacking.
// Each topping's role is worked out from its effects (src/data/itemRoles.ts) and npm run golden checks it's in this
// file; the registry (src/content/toppingData.ts) lists every topping in its deal order.

import type { Upgrade } from '../../data/upgrades';
import { Rarity } from '../../data/rarity';
import { KitTopping, ProcTopping, Topping } from '../../data/toppingDefs';
import { Effect, Op, Stat, Trick, Unit } from '../../effects';
import { P, TRIG, type Proc } from '../../game/abilities';
import { procGrowth } from '../../game/cardText';

const { every, smack, kill, stomp } = TRIG;
const { all, peel, hit, rnd, front, tough, BL, D, B, S, ST, FZ, K, C, T, TH } = P;
const pr = (trigger: Proc['trigger'], fx: Proc['fx'], color: number, vfx: Proc['vfx']): Proc => ({ trigger, fx, color, vfx });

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
  ProcTopping({
    id: 'flour', name: 'Flour Bomb', icon: '💨',
    rarity: Rarity.Common,
    maxLevel: 4,
    proc: pr(kill(0.2), [D(1, hit(150))], 0xffffff, 'burst'),
  }),
  ProcTopping({
    id: 'grinder', name: 'Pepper Grinder', icon: '🫑',
    rarity: Rarity.Common,
    maxLevel: 4,
    proc: pr(smack(0.15), [B(0.6, 3, hit(120))], 0xff9f1c, 'fire'),
  }),
  ProcTopping({
    id: 'saucesplash', name: 'Sauce Splash', icon: '🥫',
    rarity: Rarity.Common,
    maxLevel: 4,
    proc: pr(kill(0.25), [D(0.6, hit(170)), S(0.3, 2, hit(170))], 0xff5a3c, 'burst'),
  }),
  ProcTopping({
    id: 'crustedge', name: 'Crusty Edge', icon: '🥯',
    rarity: Rarity.Common,
    maxLevel: 4,
    proc: pr(smack(0.12), [D(0.8, hit(140))], 0xd9a066, 'burst'),
  }),
  ProcTopping({
    id: 'chilioil', name: 'Chili Oil', icon: '🧴',
    rarity: Rarity.Common,
    maxLevel: 4,
    proc: pr(every(6), [B(0.5, 3, rnd(2))], 0xff5a3c, 'fire'),
  }),
  ProcTopping({
    id: 'frisbee', name: 'Dough Frisbee', icon: '🥏',
    rarity: Rarity.Common,
    maxLevel: 4,
    proc: pr(every(6), [D(1.5, rnd(1))], 0xf2dfb0, 'rain'),
  }),
  ProcTopping({
    id: 'anchovy', name: 'Anchovy Fling', icon: '🐟',
    rarity: Rarity.Common,
    maxLevel: 4,
    proc: pr(every(5), [D(1, front(1))], 0x5fd8ff, 'rain'),
  }),
  ProcTopping({
    id: 'cheeseburst', name: 'Cheese Burst', icon: '🫕',
    rarity: Rarity.Common,
    maxLevel: 4,
    proc: pr(kill(0.2), [D(0.8, hit(200))], 0xffd23f, 'burst'),
  }),
  ProcTopping({
    id: 'stretch', name: 'Cheese Stretch', icon: '🧵',
    rarity: Rarity.Common,
    maxLevel: 4,
    proc: pr(smack(0.12), [C(0.6, 1)], 0xffd23f, 'zap'),
  }),
  ProcTopping({
    id: 'sesame', name: 'Sesame Seeds', icon: '🌾',
    rarity: Rarity.Common,
    maxLevel: 4,
    proc: pr(kill(0.3), [D(0.5, rnd(3))], 0xf2dfb0, 'rain'),
  }),
  ProcTopping({
    id: 'rocket', name: 'Rocket Leaves', icon: '🥬',
    rarity: Rarity.Common,
    maxLevel: 3,
    proc: pr(every(8), [D(0.8, all)], 0x7be04a, 'wind'),
  }),
  ProcTopping({
    id: 'anchovytoss', name: 'Anchovy Toss', icon: '🐠',
    rarity: Rarity.Common,
    maxLevel: 4,
    proc: { trigger: every(6), fx: [TH('anchovy', 'straight', 1.5, front(1))], color: 0x8fb8d8, vfx: 'burst' },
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
  ProcTopping({
    id: 'meatball', name: 'Meatball Mortar', icon: '🧆',
    rarity: Rarity.Rare,
    maxLevel: 4,
    proc: pr(every(5), [D(2, BL(1, 160))], 0xb07a3a, 'rain'),
  }),
  ProcTopping({
    id: 'calzonebomb', name: 'Calzone Bomb', icon: '🥟',
    rarity: Rarity.Rare,
    maxLevel: 4,
    proc: pr(kill(0.3), [D(2, hit(220))], 0xff9f1c, 'burst'),
  }),
  ProcTopping({
    id: 'fireball', name: 'Fireball', icon: '🔥',
    rarity: Rarity.Rare,
    maxLevel: 4,
    proc: pr(every(5), [D(1.5, BL(1, 180)), B(0.8, 3, BL(1, 180))], 0xff5a3c, 'fire'),
  }),
  ProcTopping({
    id: 'shock', name: 'Static Shock', icon: '🔋',
    rarity: Rarity.Rare,
    maxLevel: 4,
    proc: pr(smack(0.2), [C(0.8, 3)], 0x5fd8ff, 'zap'),
  }),
  ProcTopping({
    id: 'stinkbomb', name: 'Stink Bomb', icon: '🦨',
    rarity: Rarity.Rare,
    maxLevel: 4,
    proc: pr(every(6), [D(1.2, BL(1, 220, 'front')), S(0.3, 2, BL(1, 220, 'front'))], 0x9fbf4a, 'ink'),
  }),
  ProcTopping({
    id: 'sauceflood', name: 'Sauce Flood', icon: '🍅',
    rarity: Rarity.Rare,
    maxLevel: 3,
    proc: pr(every(10), [D(1.2, all), S(0.2, 2, all)], 0xff5a3c, 'wind'),
  }),
  ProcTopping({
    id: 'thunder', name: 'Thunder Crust', icon: '🔌',
    rarity: Rarity.Rare,
    maxLevel: 4,
    proc: pr(kill(0.2), [C(1.2, 4)], 0x5fd8ff, 'zap'),
  }),
  ProcTopping({
    id: 'boomerang', name: 'Boomerang Peel', icon: '🪃',
    rarity: Rarity.Rare,
    maxLevel: 4,
    proc: pr(smack(0.2), [D(1, rnd(2))], 0xd9a066, 'burst'),
  }),
  ProcTopping({
    id: 'greasefire', name: 'Grease Fire', icon: '🍟',
    rarity: Rarity.Rare,
    maxLevel: 3,
    proc: pr(stomp, [B(1.5, 4, hit(200))], 0xff9f1c, 'fire'),
  }),
  ProcTopping({
    id: 'ricochet', name: 'Ricochet', icon: '🎱',
    rarity: Rarity.Rare,
    maxLevel: 4,
    proc: pr(every(3), [D(1.2, front(1))], 0x4c7dff, 'burst'),
  }),
  ProcTopping({
    id: 'tremor', name: 'Tremor', icon: '🪨',
    rarity: Rarity.Rare,
    maxLevel: 3,
    proc: pr(every(8), [D(1.5, all), K(300, all)], 0xb07a3a, 'burst'),
  }),
  ProcTopping({
    id: 'shards', name: 'Crust Shards', icon: '🥐',
    rarity: Rarity.Rare,
    maxLevel: 4,
    proc: pr(kill(0.35), [D(0.8, rnd(3))], 0xd9a066, 'rain'),
  }),
  ProcTopping({
    id: 'stampede', name: 'Stampede', icon: '🐂',
    rarity: Rarity.Rare,
    maxLevel: 3,
    proc: pr(every(9), [D(2, front(3), 600)], 0xb07a3a, 'wind'),
  }),
  ProcTopping({
    id: 'lemon', name: 'Zesty Lemon', icon: '🍋',
    rarity: Rarity.Rare,
    maxLevel: 4,
    proc: pr(smack(0.18), [D(1.2, hit(130))], 0xfff06a, 'burst'),
  }),
  ProcTopping({
    id: 'meatballbounce', name: 'Meatball Bounce', icon: '🍝',
    rarity: Rarity.Rare,
    maxLevel: 4,
    proc: { trigger: every(6), fx: [TH('meatball', 'bounce', 2, rnd(1), { more: [1.5, 1] })], color: 0xb0603a, vfx: 'burst' },
    text: { up: (l) => (l <= 1 ? 'Every 6s: a meatball bounces through 3 feet (2×, 1.5×, 1×)' : procGrowth(l)) },
  }),
  ProcTopping({
    id: 'pizzacutter', name: 'Pizza Cutter', icon: '💿',
    rarity: Rarity.Rare,
    maxLevel: 4,
    proc: { trigger: every(7), fx: [TH('pizzacutter', 'boomerang', 2, front(1), { more: [2] })], color: 0xc7ccd4, vfx: 'burst' },
    text: { up: (l) => (l <= 1 ? 'Every 7s: a pizza cutter boomerang hits out and back (2× each)' : procGrowth(l)) },
  }),
  ProcTopping({
    id: 'rollingcutter', name: 'Rolling Cutter', icon: '☸️',
    rarity: Rarity.Rare,
    maxLevel: 4,
    proc: { trigger: every(6), fx: [TH('wheelcutter', 'roll', 2, rnd(1), { r: 90 })], color: 0xc7ccd4, vfx: 'burst' },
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
  ProcTopping({
    id: 'inferno', name: 'Inferno Crust', icon: '🏮',
    rarity: Rarity.Epic,
    maxLevel: 3,
    proc: pr(every(6), [B(1.5, 4, rnd(3))], 0xff5a3c, 'fire'),
  }),
  ProcTopping({
    id: 'meteor', name: 'Meteor Pepperoni', icon: '🌠',
    rarity: Rarity.Epic,
    maxLevel: 3,
    proc: pr(every(7), [D(4, BL(2, 220))], 0xff9f1c, 'rain'),
  }),
  ProcTopping({
    id: 'storm', name: 'Lightning Storm', icon: '⛈️',
    rarity: Rarity.Epic,
    maxLevel: 3,
    proc: pr(every(5), [C(2, 5, rnd(1))], 0x5fd8ff, 'zap'),
  }),
  ProcTopping({
    id: 'firecracker', name: 'Firecracker', icon: '🧨',
    rarity: Rarity.Epic,
    maxLevel: 3,
    proc: pr(kill(0.35), [D(3, hit(260))], 0xff5a3c, 'burst'),
  }),
  ProcTopping({
    id: 'shockwave', name: 'Shockwave', icon: '📯',
    rarity: Rarity.Epic,
    maxLevel: 3,
    proc: pr(smack(0.2), [D(1.5, peel(240))], 0xffd23f, 'burst'),
  }),
  ProcTopping({
    id: 'gravitybomb', name: 'Gravity Bomb', icon: '💣',
    rarity: Rarity.Epic,
    maxLevel: 2,
    proc: pr(every(10), [ST(1.5, all), D(2, all)], 0xa77dff, 'burst'),
  }),
  ProcTopping({
    id: 'mortar', name: 'Pizza Mortar', icon: '🎆',
    rarity: Rarity.Epic,
    maxLevel: 3,
    proc: pr(every(4), [D(2.5, BL(1, 200, 'front'))], 0xff9f1c, 'rain'),
  }),
  ProcTopping({
    id: 'cascade', name: 'Cascade', icon: '💦',
    rarity: Rarity.Epic,
    maxLevel: 3,
    proc: pr(kill(0.3), [C(1.2, 4)], 0x4c7dff, 'zap'),
  }),
  ProcTopping({
    id: 'hail', name: 'Hailstorm', icon: '🌧️',
    rarity: Rarity.Epic,
    maxLevel: 3,
    proc: pr(every(6), [D(1.2, rnd(6))], 0xd8f6ff, 'rain'),
  }),
  ProcTopping({
    id: 'goldrain', name: 'Gold Rain', icon: '🪙',
    rarity: Rarity.Epic,
    maxLevel: 3,
    proc: pr(kill(0.2), [T(4), D(1, hit(180))], 0xffd23f, 'gold'),
  }),
  ProcTopping({
    id: 'tornado', name: 'Tornado', icon: '🌪️',
    rarity: Rarity.Epic,
    maxLevel: 2,
    proc: pr(every(8), [K(900, all), D(1.5, all)], 0xc7ccd4, 'wind'),
  }),
  ProcTopping({
    id: 'spikedplates', name: 'Spiked Plates', icon: '📌',
    rarity: Rarity.Epic,
    maxLevel: 3,
    proc: pr(stomp, [D(4, hit(200)), ST(1, hit())], 0xc7ccd4, 'burst'),
  }),
  ProcTopping({
    id: 'volcano', name: 'Volcano', icon: '🌋',
    rarity: Rarity.Epic,
    maxLevel: 3,
    proc: pr(every(9), [D(3, BL(3, 200)), B(1, 3, BL(3, 200))], 0xff5a3c, 'fire'),
  }),
  ProcTopping({
    id: 'calzonecannon', name: 'Calzone Cannon', icon: '🌯',
    rarity: Rarity.Epic,
    maxLevel: 3,
    proc: { trigger: every(9), fx: [TH('calzone', 'explode', 4, tough(1), { r: 210, splash: 2 })], color: 0xe8a040, vfx: 'burst' },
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
  ProcTopping({
    id: 'apocalypse', name: 'Pizzapocalypse', icon: '☄️',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    proc: pr(every(8), [D(5, BL(3, 240)), B(1, 3, BL(3, 240))], 0xff5a3c, 'fire'),
  }),
  ProcTopping({
    id: 'mjolnir', name: 'Thunder Peel', icon: '🔨',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    proc: pr(smack(0.25), [C(2.5, 6)], 0x5fd8ff, 'zap'),
  }),
  ProcTopping({
    id: 'eclipse', name: 'Total Eclipse', icon: '🌑',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    proc: pr(every(15), [D(8, all), ST(2, all)], 0xa77dff, 'slam'),
  }),
  ProcTopping({
    id: 'singularity', name: 'Singularity', icon: '🌌',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    proc: pr(every(12), [D(6, all), S(0.5, 3, all)], 0xa77dff, 'ink'),
  }),
  ProcTopping({
    id: 'phoenix', name: 'Phoenix Oven', icon: '🦅',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    proc: pr(kill(0.5), [D(3, hit(280)), B(2, 3, hit(280))], 0xff9f1c, 'fire'),
  }),
  ProcTopping({
    id: 'doomsday', name: 'Doomsday Crust', icon: '💀',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    proc: pr(kill(0.15), [D(6, all)], 0xff5a3c, 'slam'),
  }),
  ProcTopping({
    id: 'zeus', name: 'Bolt from the Blue', icon: '🌩️',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    proc: pr(every(4), [C(3, 6, tough(1))], 0x4c7dff, 'zap'),
  }),
  ProcTopping({
    id: 'frostgiant', name: 'Frost Giant', icon: '☃️',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    proc: pr(every(10), [FZ(3, all), D(3, all)], 0x5fd8ff, 'frost'),
  }),
  ProcTopping({
    id: 'dragon', name: 'Dragon’s Breath', icon: '🐲',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    proc: pr(every(5), [B(3, 4, front(4)), D(2, front(4))], 0xff5a3c, 'fire'),
  }),
  ProcTopping({
    id: 'blackhole', name: 'Black Hole', icon: '🕳️',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    proc: pr(every(14), [D(10, tough(3)), ST(2, all)], 0x24202c, 'ink'),
  }),
  ProcTopping({
    id: 'supernova', name: 'Supernova', icon: '🌟',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    proc: pr(kill(0.25), [D(4, hit(320), 900)], 0xffd23f, 'burst'),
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
