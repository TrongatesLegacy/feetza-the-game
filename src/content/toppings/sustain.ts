// Sustain toppings: heals, regrowth, shields, freshness, mousetraps and the armed one-uses that save a pizza. The
// STATS tab's Sustain section.
// Each topping's role is worked out from its effects (src/data/itemRoles.ts) and npm run golden checks it's in this
// file; the registry (src/content/toppingData.ts) lists every topping in its deal order.

import type { Upgrade } from '../../data/upgrades';
import { Needs, OnPick, UpgradeKind } from '../../data/itemKinds';
import { Rarity } from '../../data/rarity';
import { KitTopping, ProcTopping, Topping } from '../../data/toppingDefs';
import { Effect, Op, Stat, Trick, Unit } from '../../effects';
import { P, TRIG, type Proc } from '../../game/abilities';

const { wave } = TRIG;
const { H, SH } = P;
const pr = (trigger: Proc['trigger'], fx: Proc['fx'], color: number, vfx: Proc['vfx']): Proc => ({ trigger, fx, color, vfx });

export const toppings: Upgrade[] = [
  // ——— Common ———
  KitTopping({
    id: 'oven', name: 'Fresh From the Oven', icon: '🧑‍🍳',
    rarity: Rarity.Common,
    maxLevel: 1,
    kind: UpgradeKind.Consumable,
    text: { up: 'Heal every pizza 2 slices, right now' },
    effects: [
      Effect.OnPick(OnPick.HealAll2),
    ],
  }),
  Topping({
    id: 'proof', name: 'Slow Proof', icon: '🍞',
    rarity: Rarity.Common,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.RegenPerWave,
        Op.Add(Unit.PerWave(1)),
      ),
    ],
  }),
  KitTopping({
    id: 'leftovers', name: 'Leftovers Box', icon: '🥡',
    rarity: Rarity.Common,
    maxLevel: 1,
    needs: [Needs.Freshness],
    kind: UpgradeKind.Consumable,
    text: { up: 'The next pizza to go stale stays fresh 4 more waves' },
    effects: [
      Effect.OnPick(OnPick.Arm),
      Effect.Trick(Trick.Leftovers),
    ],
  }),
  Topping({
    id: 'basil', name: 'Fresh Basil', icon: '🌱',
    rarity: Rarity.Common,
    maxLevel: 3,
    needs: [Needs.Freshness],
    effects: [
      Effect.Stat(
        Stat.FreshBonus,
        Op.Add(Unit.Amount(2)),
      ),
    ],
  }),
  Topping({
    id: 'pearls', name: 'Mozzarella Pearls', icon: '⚪',
    rarity: Rarity.Common,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.ShrugChance,
        Op.Add(Unit.Chance(6)),
      ),
    ],
  }),
  ProcTopping({
    id: 'warmplates', name: 'Warm Plates', icon: '🫖',
    rarity: Rarity.Common,
    maxLevel: 2,
    proc: pr(wave, [H(1, 'weakest')], 0x7be04a, 'heal'),
  }),
  KitTopping({
    id: 'sparenapkin', name: 'Spare Napkin', icon: '🩹',
    rarity: Rarity.Common,
    maxLevel: 2,
    text: { up: (l) => (l <= 1 ? 'The first slice lost each wave grows back after it' : 'The first 2 slices lost each wave grow back after it (was 1)') },
    effects: [
      Effect.Trick(Trick.SpareNapkin),
    ],
  }),
  KitTopping({
    id: 'extracrispy', name: 'Extra Crispy', icon: '🥓',
    rarity: Rarity.Common,
    maxLevel: 3,
    text: { up: '+1 max slice on your smallest pizza, right now' },
    effects: [
      Effect.OnPick(OnPick.Crispy),
    ],
  }),
  KitTopping({
    id: 'pizzastone', name: 'Pizza Stone', icon: '🟫',
    rarity: Rarity.Common,
    maxLevel: 2,
    text: { up: (l) => (l <= 1 ? 'The first stomp each wave on your middle pizza is blocked' : 'The first 2 stomps each wave on your middle pizza are blocked (was 1)') },
    effects: [
      Effect.Trick(Trick.PizzaStone),
    ],
  }),
  // ——— Rare ———
  Topping({
    id: 'fridge', name: 'Fridge Magnet', icon: '🧊',
    rarity: Rarity.Rare,
    maxLevel: 2,
    needs: [Needs.Freshness],
    // (the scene: onPick tops up the pizzas on the table now)
    text: { up: (_l, auto) => `${auto}, now and for new ones` },
    effects: [
      Effect.Stat(
        Stat.FreshBonus,
        Op.Add(Unit.Amount(4)),
      ),
      Effect.OnPick(OnPick.Fridge),
    ],
  }),
  KitTopping({
    id: 'dough', name: 'Emergency Dough', icon: '🫓',
    rarity: Rarity.Rare,
    maxLevel: 1,
    kind: UpgradeKind.Consumable,
    text: { up: 'A pizza that drops to 1 slice regains 3, once' },
    effects: [
      Effect.OnPick(OnPick.Arm),
      Effect.Trick(Trick.LastDough),
    ],
  }),
  Topping({
    id: 'shield', name: 'Mozzarella Shield', icon: '🧀',
    rarity: Rarity.Rare,
    maxLevel: 2,
    effects: [
      Effect.Stat(
        Stat.Shields,
        Op.Add(Unit.PerWave(1)),
      ),
    ],
  }),
  Topping({
    id: 'sturdy', name: 'Sturdy Crust', icon: '🧱',
    rarity: Rarity.Rare,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.ShrugChance,
        Op.Add(Unit.Chance(15)),
      ),
    ],
  }),
  Topping({
    id: 'sizzle', name: 'Sizzle Plate', icon: '🥘',
    rarity: Rarity.Rare,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.StompBurn,
        Op.Add(Unit.Amount(8)),
      ),
    ],
  }),
  Topping({
    id: 'harvest', name: 'Harvest Moon', icon: '🌕',
    rarity: Rarity.Rare,
    maxLevel: 2,
    effects: [
      Effect.Stat(
        Stat.HealWeakest,
        Op.Add(Unit.PerWave(1)),
      ),
    ],
  }),
  ProcTopping({
    id: 'bubblewrap', name: 'Bubble Wrap', icon: '🫧',
    rarity: Rarity.Rare,
    maxLevel: 2,
    proc: pr(wave, [SH(1, 'weakest')], 0x5fd8ff, 'heal'),
  }),
  KitTopping({
    id: 'doublecheese', name: 'Double Cheese', icon: '🧈',
    rarity: Rarity.Rare,
    maxLevel: 2,
    text: { up: (l) => (l <= 1 ? 'Every 25 combo regrows a slice on your weakest pizza' : 'Every 15 combo regrows a slice on your weakest pizza (was every 25)') },
    effects: [
      Effect.Trick(Trick.DoubleCheese),
    ],
  }),
  KitTopping({
    id: 'crustarmour', name: 'Crust Armour', icon: '🦺',
    rarity: Rarity.Rare,
    maxLevel: 2,
    text: { up: '+1 stomp shield on every pizza in boss waves' },
    effects: [
      Effect.Trick(Trick.CrustArmour),
    ],
  }),
  // ——— Epic ———
  Topping({
    id: 'trap', name: 'Mousetraps', icon: '🪤',
    rarity: Rarity.Epic,
    maxLevel: 2,
    // (the scene: a trap snaps for 100 and stuns)
    text: { up: (_l, auto) => `${auto}: it snaps a stomper (100 dmg + stun)`, scene: [100] },
    effects: [
      Effect.Stat(
        Stat.Traps,
        Op.Add(Unit.Count(1)),
      ),
    ],
  }),
  Topping({
    id: 'hotoven', name: 'Hot Plates', icon: '♨️',
    rarity: Rarity.Epic,
    maxLevel: 2,
    effects: [
      Effect.Stat(
        Stat.StompBurn,
        Op.Add(Unit.Amount(15)),
      ),
    ],
  }),
  // ——— Legendary ———
  KitTopping({
    id: 'helping', name: 'Second Helping', icon: '🍕',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    kind: UpgradeKind.Unique,
    text: { up: 'A brand-new pizza joins the table' },
    effects: [
      Effect.OnPick(OnPick.ExtraPizza),
    ],
  }),
  KitTopping({
    id: 'angel', name: 'Pizza Angel', icon: '👼',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    kind: UpgradeKind.Consumable,
    text: { up: 'The next pizza destroyed rises again with 4 slices' },
    effects: [
      Effect.OnPick(OnPick.Arm),
      Effect.Trick(Trick.GuardianAngel),
    ],
  }),
  Topping({
    id: 'feast', name: 'Endless Feast', icon: '🍽️',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    text: { up: 'Every pizza regrows +1 slice after each wave, and your weakest +1 more' },
    effects: [
      Effect.Stat(
        Stat.RegenAll,
        Op.Add(Unit.PerWave(1)),
      ),
      Effect.Stat(
        Stat.HealWeakest,
        Op.Add(Unit.PerWave(1)),
      ),
    ],
  }),
  KitTopping({
    id: 'secondoven', name: 'Second Oven', icon: '🏭',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    text: { up: 'Once a run, if your last pizza goes, all come back on 3 slices' },
    kind: UpgradeKind.Unique,
    effects: [
      Effect.Trick(Trick.SecondOven),
    ],
  }),
  KitTopping({
    id: 'pizzaparty', name: 'Pizza Party', icon: '🥳',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    text: { up: 'Stomps are shared: half on the pizza, a quarter on each neighbour' },
    effects: [
      Effect.Trick(Trick.PizzaParty),
    ],
  }),
];
