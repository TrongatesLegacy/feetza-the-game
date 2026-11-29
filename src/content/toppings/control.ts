// Crowd control toppings: stuns, slows, chills, freezes and shoves, and slower feet. The STATS tab's Crowd control
// section.
// Each topping's role is worked out from its effects (src/data/itemRoles.ts) and npm run golden checks it's in this
// file; the registry (src/content/toppingData.ts) lists every topping in its deal order.

import type { Upgrade } from '../../data/upgrades';
import { Needs } from '../../data/itemKinds';
import { Rarity } from '../../data/rarity';
import { KitTopping, ProcTopping, Topping } from '../../data/toppingDefs';
import { Effect, Op, Stat, Trick, Unit } from '../../effects';
import { P, TRIG, type Proc } from '../../game/abilities';

const { every, smack, stomp } = TRIG;
const { all, peel, hit, S, ST, FZ, K, M } = P;
const pr = (trigger: Proc['trigger'], fx: Proc['fx'], color: number, vfx: Proc['vfx']): Proc => ({ trigger, fx, color, vfx });

export const toppings: Upgrade[] = [
  // ——— Common ———
  Topping({
    id: 'freezer', name: 'Freezer Burn', icon: '❄️',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.Stat(
        Stat.SlowPct,
        Op.Add(Unit.Percent(20)).EachLevelUp.Add(Unit.Percent(12)),
      ),
    ],
  }),
  Topping({
    id: 'spring', name: 'Spring-Loaded', icon: '🌀',
    rarity: Rarity.Common,
    maxLevel: 4,
    text: { up: (_l, auto) => `${auto}: send feet flying back up` },
    effects: [
      Effect.Stat(
        Stat.Knockback,
        Op.Mul(Unit.Mult(1.4)),
      ),
    ],
  }),
  Topping({
    id: 'napkin', name: 'Napkin Snap', icon: '🧻',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.Stat(
        Stat.StunChance,
        Op.Add(Unit.Chance(5)),
      ),
    ],
  }),
  Topping({
    id: 'icecubes', name: 'Ice Cubes', icon: '🥤',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.Stat(
        Stat.SlowPct,
        Op.Add(Unit.Percent(8)),
      ),
    ],
  }),
  ProcTopping({
    id: 'parmsnow', name: 'Parmesan Snow', icon: '🏔️',
    rarity: Rarity.Common,
    maxLevel: 3,
    proc: pr(every(7), [S(0.25, 2, all)], 0xffffff, 'frost'),
  }),
  ProcTopping({
    id: 'boxlid', name: 'Pizza Box Lid', icon: '📦',
    rarity: Rarity.Common,
    maxLevel: 3,
    proc: pr(stomp, [K(600, hit())], 0xd9a066, 'wind'),
  }),
  ProcTopping({
    id: 'spatula', name: 'Spatula Swipe', icon: '🍳',
    rarity: Rarity.Common,
    maxLevel: 4,
    proc: pr(smack(0.15), [K(500, hit(140))], 0xc7ccd4, 'wind'),
  }),
  ProcTopping({
    id: 'scoop', name: 'Ice Cream Scoop', icon: '🍨',
    rarity: Rarity.Common,
    maxLevel: 4,
    proc: pr(smack(0.1), [ST(0.6, hit())], 0xff7ad9, 'burst'),
  }),
  ProcTopping({
    id: 'crustbumper', name: 'Crust Bumper', icon: '🎳',
    rarity: Rarity.Common,
    maxLevel: 3,
    proc: { trigger: stomp, fx: [K(1000, hit()), ST(0.4, hit())], color: 0xd9a066, vfx: 'wind' },
  }),
  // ——— Rare ———
  Topping({
    id: 'tickle', name: 'Tickle Feather', icon: '🪶',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.Stat(
        Stat.StunChance,
        Op.Add(Unit.Chance(8)),
      ),
    ],
  }),
  Topping({
    id: 'siesta', name: 'Siesta', icon: '😴',
    rarity: Rarity.Rare,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.SpeedMult,
        Op.Mul(Unit.Mult(0.92)),
      ),
    ],
  }),
  Topping({
    id: 'crowd', name: 'Crowd Control', icon: '🚧',
    rarity: Rarity.Rare,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.StunChance,
        Op.Add(Unit.Chance(6)),
      ),
      Effect.Stat(
        Stat.SlowPct,
        Op.Add(Unit.Percent(8)),
      ),
    ],
  }),
  ProcTopping({
    id: 'frostnova', name: 'Frost Nova', icon: '🥶',
    rarity: Rarity.Rare,
    maxLevel: 3,
    proc: pr(every(9), [FZ(1.2, peel(260))], 0x5fd8ff, 'frost'),
  }),
  ProcTopping({
    id: 'pepperspray', name: 'Pepper Spray', icon: '🧯',
    rarity: Rarity.Rare,
    maxLevel: 3,
    proc: pr(smack(0.15), [ST(1, hit(150))], 0xff5a3c, 'ink'),
  }),
  ProcTopping({
    id: 'bookmark', name: 'Mark of the Peel', icon: '🔖',
    rarity: Rarity.Rare,
    maxLevel: 4,
    proc: pr(smack(0.2), [M(1.4, 4, hit())], 0xff7ad9, 'ink'),
  }),
  // ——— Epic ———
  ProcTopping({
    id: 'blizzard', name: 'Blizzard', icon: '🌨️',
    rarity: Rarity.Epic,
    maxLevel: 2,
    proc: pr(every(12), [FZ(2, all)], 0xffffff, 'frost'),
  }),
  ProcTopping({
    id: 'acid', name: 'Acid Sauce', icon: '🧪',
    rarity: Rarity.Epic,
    maxLevel: 3,
    proc: pr(every(6), [M(1.5, 5, all)], 0x7be04a, 'ink'),
  }),
  KitTopping({
    id: 'mozzweb', name: 'Mozzarella Web', icon: '🕸️',
    rarity: Rarity.Epic,
    maxLevel: 3,
    text: { up: (l) => (l <= 1 ? '25% of smacks string cheese to 2 nearby feet: 50% slow, 3s' : `${25 + 10 * (l - 1)}% of smacks string cheese to 2 nearby feet: 50% slow, 3s (LV 1: 25%)`) },
    effects: [
      Effect.Trick(Trick.MozzWeb),
    ],
  }),
  KitTopping({
    id: 'partypopper', name: 'Party Popper', icon: '🎊',
    rarity: Rarity.Epic,
    maxLevel: 1,
    text: { up: 'When a boss changes phase, confetti stuns every foot for 1s' },
    effects: [
      Effect.Trick(Trick.PartyPopper),
    ],
  }),
  // ——— Legendary ———
  Topping({
    id: 'freeze', name: 'Freeze Frame', icon: '⏳',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    needs: [Needs.Slam],
    effects: [
      Effect.Stat(
        Stat.FreezeSlam,
        Op.On(),
      ),
    ],
  }),
  KitTopping({
    id: 'coldfeet', name: 'Cold Feet', icon: '🧦',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    text: { up: 'For the first 5s of every wave, feet move at half speed' },
    effects: [
      Effect.Trick(Trick.ColdFeet),
    ],
  }),
];
