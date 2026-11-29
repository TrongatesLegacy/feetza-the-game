// Crowd control toppings: stuns, slows, chills, freezes and shoves, and slower feet. The STATS tab's Crowd control
// section.
// Each topping's role is worked out from its effects (src/data/itemRoles.ts) and npm run golden checks it's in this
// file; the registry (src/content/toppingData.ts) lists every topping in its deal order.

import type { Upgrade } from '../../data/upgrades';
import { Needs } from '../../data/itemKinds';
import { Rarity } from '../../data/rarity';
import { KitTopping, Topping } from '../../data/toppingDefs';
import { Action, Colour, Effect, Op, Stat, Target, Trick, Unit } from '../../effects';
import { Look } from '../../data/perkVocab';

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
  Topping({
    id: 'parmsnow', name: 'Parmesan Snow', icon: '🏔️',
    rarity: Rarity.Common,
    maxLevel: 3,
    effects: [
      Effect.Every(
        Unit.Seconds(7),
        Action.Slow(Unit.Percent(25), Unit.Seconds(2), Target.All),
      ),
    ],
    look: Look.Frost(Colour.White),
  }),
  Topping({
    id: 'boxlid', name: 'Pizza Box Lid', icon: '📦',
    rarity: Rarity.Common,
    maxLevel: 3,
    effects: [
      Effect.OnStomp(Action.Knock(Unit.Amount(600), Target.Stomper())),
    ],
    look: Look.Wind(Colour.Crust),
  }),
  Topping({
    id: 'spatula', name: 'Spatula Swipe', icon: '🍳',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.OnSmack(
        Unit.Chance(15),
        Action.Knock(Unit.Amount(500), Target.Smacked(Unit.Px(140))),
      ),
    ],
    look: Look.Wind(Colour.Silver),
  }),
  Topping({
    id: 'scoop', name: 'Ice Cream Scoop', icon: '🍨',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.OnSmack(
        Unit.Chance(10),
        Action.Stun(Unit.Seconds(0.6), Target.Smacked()),
      ),
    ],
    look: Look.Burst(Colour.Pink),
  }),
  Topping({
    id: 'crustbumper', name: 'Crust Bumper', icon: '🎳',
    rarity: Rarity.Common,
    maxLevel: 3,
    effects: [
      Effect.OnStomp(
        Action.Knock(Unit.Amount(1000), Target.Stomper()),
        Action.Stun(Unit.Seconds(0.4), Target.Stomper()),
      ),
    ],
    look: Look.Wind(Colour.Crust),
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
  Topping({
    id: 'frostnova', name: 'Frost Nova', icon: '🥶',
    rarity: Rarity.Rare,
    maxLevel: 3,
    effects: [
      Effect.Every(
        Unit.Seconds(9),
        Action.Freeze(Unit.Seconds(1.2), Target.NearPeel(Unit.Px(260))),
      ),
    ],
    look: Look.Frost(Colour.Cyan),
  }),
  Topping({
    id: 'pepperspray', name: 'Pepper Spray', icon: '🧯',
    rarity: Rarity.Rare,
    maxLevel: 3,
    effects: [
      Effect.OnSmack(
        Unit.Chance(15),
        Action.Stun(Unit.Seconds(1), Target.Smacked(Unit.Px(150))),
      ),
    ],
    look: Look.Ink(Colour.Red),
  }),
  Topping({
    id: 'bookmark', name: 'Mark of the Peel', icon: '🔖',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Mark(Unit.Mult(1.4), Unit.Seconds(4), Target.Smacked()),
      ),
    ],
    look: Look.Ink(Colour.Pink),
  }),
  // ——— Epic ———
  Topping({
    id: 'blizzard', name: 'Blizzard', icon: '🌨️',
    rarity: Rarity.Epic,
    maxLevel: 2,
    effects: [
      Effect.Every(
        Unit.Seconds(12),
        Action.Freeze(Unit.Seconds(2), Target.All),
      ),
    ],
    look: Look.Frost(Colour.White),
  }),
  Topping({
    id: 'acid', name: 'Acid Sauce', icon: '🧪',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.Every(
        Unit.Seconds(6),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(5), Target.All),
      ),
    ],
    look: Look.Ink(Colour.Green),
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
