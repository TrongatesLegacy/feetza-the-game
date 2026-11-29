// Peel toppings: the meter's charge and start, and what the peel itself can do. The STATS tab's Peel and super section.
// Each topping's role is worked out from its effects (src/data/itemRoles.ts) and npm run golden checks it's in this
// file; the registry (src/content/toppingData.ts) lists every topping in its deal order.

import type { Upgrade } from '../../data/upgrades';
import { NeedsMeter, OnPick, UpgradeKind } from '../../data/itemKinds';
import { Rarity } from '../../data/rarity';
import { KitTopping, Topping } from '../../data/toppingDefs';
import { Effect, Op, Stat, Trick, Unit } from '../../effects';


export const toppings: Upgrade[] = [
  // ——— Common ———
  Topping({
    id: 'oregano', name: 'Oregano Overdrive', icon: '🌿',
    rarity: Rarity.Common,
    maxLevel: 4,
    needsMeter: NeedsMeter.Meter,
    effects: [
      Effect.Stat(
        Stat.SuperGain,
        Op.Add(Unit.Percent(35)),
      ),
    ],
  }),
  Topping({
    id: 'dried', name: 'Dried Oregano', icon: '🍂',
    rarity: Rarity.Common,
    maxLevel: 4,
    needsMeter: NeedsMeter.Meter,
    effects: [
      Effect.Stat(
        Stat.SuperGain,
        Op.Add(Unit.Percent(20)),
      ),
    ],
  }),
  // ——— Rare ———
  KitTopping({
    id: 'doughspinner', name: 'Dough Spinner', icon: '🍥',
    rarity: Rarity.Rare,
    maxLevel: 2,
    text: { up: (l) => (l <= 1 ? 'Swirl the peel in circles to charge the meter' : 'Swirl the peel in circles: each full swirl charges the meter 9% (was 6%)') },
    needsMeter: NeedsMeter.Tank,
    effects: [
      Effect.Trick(Trick.DoughSpinner),
    ],
  }),
  // ——— Epic ———
  Topping({
    id: 'overtime', name: 'Overtime', icon: '⏰',
    rarity: Rarity.Epic,
    maxLevel: 2,
    needsMeter: NeedsMeter.Meter,
    effects: [
      Effect.Stat(
        Stat.SuperGain,
        Op.Add(Unit.Percent(60)),
      ),
    ],
  }),
  KitTopping({
    id: 'ovenmitts', name: 'Oven Mitts', icon: '🥊',
    rarity: Rarity.Epic,
    maxLevel: 1,
    text: { up: "Your peel can't be stunned, slowed, frozen or snatched" },
    effects: [
      Effect.Trick(Trick.OvenMitts),
    ],
  }),
  // ——— Legendary ———
  KitTopping({
    id: 'peelroulette', name: 'Peel Roulette', icon: '🎡',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    text: { up: 'Choose 1 of 3 of your other peels to play the rest of the run' },
    kind: UpgradeKind.Unique,
    offerIf: (env) => env.otherPeels >= 3,
    effects: [
      Effect.OnPick(OnPick.Roulette),
    ],
  }),
  Topping({
    id: 'fulltank', name: 'Full Tank', icon: '⛽',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    effects: [
      Effect.Stat(
        Stat.SuperStart,
        Op.Set(Unit.Percent(100)),
      ),
    ],
    needsMeter: NeedsMeter.Tank,
  }),
];
