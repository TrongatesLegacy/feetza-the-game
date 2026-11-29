// Damage toppings: smack damage, crits, reach, double smacks, chain lightning, finishers and boss damage, and the
// scene's smack tricks (Fold Over, Echo Chamber…). The STATS tab's Damage section.
// Each topping's role is worked out from its effects (src/data/itemRoles.ts) and npm run golden checks it's in this
// file; the registry (src/content/toppingData.ts) lists every topping in its deal order.

import type { Upgrade } from '../../data/upgrades';
import { Rarity } from '../../data/rarity';
import { KitTopping, Topping } from '../../data/toppingDefs';
import { Effect, Op, Stat, Trick, Unit } from '../../effects';


export const toppings: Upgrade[] = [
  // ——— Common ———
  Topping({
    id: 'heavy', name: 'Heavy Hand', icon: '💪',
    rarity: Rarity.Common,
    maxLevel: 8,
    effects: [
      Effect.Stat(
        Stat.Damage,
        Op.Mul(Unit.Mult(1.25)),
      ),
    ],
  }),
  Topping({
    id: 'peel', name: 'Bigger Peel', icon: '🏓',
    rarity: Rarity.Common,
    maxLevel: 6,
    // (the scene: from LV1 smacks hit every foot in range)
    text: { up: (l, auto) => (l <= 1 ? `Smacks hit every foot in range, ${auto}` : auto) },
    effects: [
      Effect.Stat(
        Stat.Radius,
        Op.Add(Unit.Px(9)),
      ),
      Effect.Trick(Trick.AreaSmack),
    ],
  }),
  Topping({
    id: 'crit', name: 'Critical Crust', icon: '🎯',
    rarity: Rarity.Common,
    maxLevel: 6,
    effects: [
      Effect.Stat(
        Stat.CritChance,
        Op.Add(Unit.Chance(8)),
      ),
    ],
  }),
  Topping({
    id: 'rolling', name: 'Rolling Pin', icon: '🪵',
    rarity: Rarity.Common,
    maxLevel: 5,
    effects: [
      Effect.Stat(
        Stat.Damage,
        Op.Mul(Unit.Mult(1.12)),
      ),
      Effect.Stat(
        Stat.Knockback,
        Op.Add(Unit.Px(40)),
      ),
    ],
  }),
  Topping({
    id: 'salt', name: 'Sea Salt', icon: '🧂',
    rarity: Rarity.Common,
    maxLevel: 5,
    effects: [
      Effect.Stat(
        Stat.CritChance,
        Op.Add(Unit.Chance(5)),
      ),
    ],
  }),
  Topping({
    id: 'whisk', name: 'Whisk It', icon: '🥄',
    rarity: Rarity.Common,
    maxLevel: 5,
    effects: [
      Effect.Stat(
        Stat.DoubleChance,
        Op.Add(Unit.Chance(6)),
      ),
    ],
  }),
  Topping({
    id: 'handle', name: 'Long Handle', icon: '🥢',
    rarity: Rarity.Common,
    maxLevel: 5,
    effects: [
      Effect.Stat(
        Stat.Radius,
        Op.Add(Unit.Px(6)),
      ),
    ],
  }),
  Topping({
    id: 'grip', name: 'Better Grip', icon: '🧤',
    rarity: Rarity.Common,
    maxLevel: 6,
    effects: [
      Effect.Stat(
        Stat.Damage,
        Op.Mul(Unit.Mult(1.1)),
      ),
    ],
  }),
  Topping({
    id: 'slayer', name: 'Giant Slayer', icon: '🛡️',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.Stat(
        Stat.BossDmg,
        Op.Add(Unit.Percent(12)),
      ),
    ],
  }),
  Topping({
    id: 'bully', name: 'Bully Smack', icon: '👊',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.Stat(
        Stat.BigHurt,
        Op.Add(Unit.Percent(12)),
      ),
    ],
  }),
  Topping({
    id: 'crumbs', name: 'Crumb Trail', icon: '🥖',
    rarity: Rarity.Common,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.Execute,
        Op.Add(Unit.Percent(4)),
      ),
    ],
  }),
  Topping({
    id: 'shaker', name: 'Herb Shaker', icon: '🪴',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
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
  // ——— Rare ———
  Topping({
    id: 'zap', name: 'Garlic Lightning', icon: '⚡',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.Stat(
        Stat.ChainChance,
        Op.Add(Unit.Chance(18)).EachLevelUp.Add(Unit.Chance(10)),
      ),
      Effect.Stat(
        Stat.ChainCount,
        Op.Nothing.EachLevelUp.Add(Unit.Count(1)),
      ),
    ],
  }),
  Topping({
    id: 'double', name: 'Double Slap', icon: '👏',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.Stat(
        Stat.DoubleChance,
        Op.Add(Unit.Chance(12)),
      ),
    ],
  }),
  Topping({
    id: 'mercy', name: 'Cutter\'s Mercy', icon: '🔪',
    rarity: Rarity.Rare,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.Execute,
        Op.Add(Unit.Percent(8)),
      ),
    ],
  }),
  Topping({
    id: 'magnetpeel', name: 'Magnet Peel', icon: '🧲',
    rarity: Rarity.Rare,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.Radius,
        Op.Add(Unit.Px(10)),
      ),
      Effect.Stat(
        Stat.Knockback,
        Op.Add(Unit.Px(60)),
      ),
    ],
  }),
  Topping({
    id: 'sharp', name: 'Sharpened Edge', icon: '🪒',
    rarity: Rarity.Rare,
    maxLevel: 4,
    effects: [
      Effect.Stat(
        Stat.CritMult,
        Op.Add(Unit.Percent(40)),
      ),
    ],
  }),
  Topping({
    id: 'echo', name: 'Echo Smack', icon: '🔊',
    rarity: Rarity.Rare,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.DoubleChance,
        Op.Add(Unit.Chance(10)),
      ),
    ],
  }),
  Topping({
    id: 'cleaver', name: 'Meat Cleaver', icon: '🪓',
    rarity: Rarity.Rare,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.Execute,
        Op.Add(Unit.Percent(5)),
      ),
      Effect.Stat(
        Stat.BossDmg,
        Op.Add(Unit.Percent(10)),
      ),
    ],
  }),
  KitTopping({
    id: 'foldover', name: 'Fold Over', icon: '🌮',
    rarity: Rarity.Rare,
    maxLevel: 2,
    text: { up: (l) => (l <= 1 ? 'Every 4th smack hits twice' : 'Every 3rd smack hits twice (was every 4th)') },
    effects: [
      Effect.Trick(Trick.FoldOver),
    ],
  }),
  KitTopping({
    id: 'doorbell', name: 'Doorbell', icon: '🔔',
    rarity: Rarity.Rare,
    maxLevel: 1,
    text: { up: 'A foot’s spot glows 1s before it arrives; its first smack crits' },
    effects: [
      Effect.Trick(Trick.Doorbell),
    ],
  }),
  // ——— Epic ———
  Topping({
    id: 'pineapple', name: 'Explosive Pineapple', icon: '🍍',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.ExplodeDmg,
        Op.Add(Unit.Amount(30)),
      ),
    ],
  }),
  Topping({
    id: 'brutal', name: 'Brutal Crits', icon: '💥',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.CritMult,
        Op.Add(Unit.Percent(100)),
      ),
    ],
  }),
  Topping({
    id: 'berserker', name: 'Berserker', icon: '😤',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.Damage,
        Op.Mul(Unit.Mult(1.35)),
      ),
    ],
  }),
  Topping({
    id: 'critmass', name: 'Critical Mass', icon: '🎇',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.CritChance,
        Op.Add(Unit.Chance(10)),
      ),
      Effect.Stat(
        Stat.CritMult,
        Op.Add(Unit.Percent(50)),
      ),
    ],
  }),
  Topping({
    id: 'guillotine', name: 'Guillotine', icon: '⚔️',
    rarity: Rarity.Epic,
    maxLevel: 2,
    effects: [
      Effect.Stat(
        Stat.Execute,
        Op.Add(Unit.Percent(10)),
      ),
    ],
  }),
  Topping({
    id: 'hydra', name: 'Hydra Peel', icon: '🐉',
    rarity: Rarity.Epic,
    maxLevel: 2,
    effects: [
      Effect.Stat(
        Stat.ChainChance,
        Op.Add(Unit.Chance(15)),
      ),
      Effect.Stat(
        Stat.ChainCount,
        Op.Add(Unit.Count(1)),
      ),
    ],
  }),
  Topping({
    id: 'bossbane', name: 'Bossbane', icon: '👹',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.BossDmg,
        Op.Add(Unit.Percent(30)),
      ),
    ],
  }),
  Topping({
    id: 'chainreaction', name: 'Chain Reaction', icon: '🔗',
    rarity: Rarity.Epic,
    maxLevel: 2,
    effects: [
      Effect.Stat(
        Stat.ExplodeDmg,
        Op.Add(Unit.Amount(25)),
      ),
    ],
  }),
  KitTopping({
    id: 'echochamber', name: 'Echo Chamber', icon: '📣',
    rarity: Rarity.Epic,
    maxLevel: 2,
    text: { up: (l) => (l <= 1 ? '20% of smacks echo: the same spot is smacked again 0.5s later' : '30% of smacks echo: the same spot is smacked again 0.5s later (was 20%)') },
    effects: [
      Effect.Trick(Trick.EchoChamber),
    ],
  }),
  KitTopping({
    id: 'midnightsnack', name: 'Midnight Snack', icon: '🌙',
    rarity: Rarity.Epic,
    maxLevel: 1,
    text: { up: 'From wave 50 on: +25% smack damage and tips' },
    effects: [
      Effect.Trick(Trick.MidnightSnack),
    ],
  }),
  // ——— Legendary ———
  Topping({
    id: 'handofdough', name: 'Hand of Dough', icon: '🙌',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    effects: [
      Effect.Stat(
        Stat.Damage,
        Op.Mul(Unit.Mult(1.6)),
      ),
    ],
  }),
  Topping({
    id: 'michelin', name: 'Michelin Star', icon: '⭐',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    effects: [
      Effect.Stat(
        Stat.Damage,
        Op.Mul(Unit.Mult(1.3)),
      ),
      Effect.Stat(
        Stat.CritChance,
        Op.Add(Unit.Chance(10)),
      ),
      Effect.Stat(
        Stat.Radius,
        Op.Add(Unit.Px(10)),
      ),
    ],
  }),
  Topping({
    id: 'excalibur', name: 'Excalibur', icon: '🗡️',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    effects: [
      Effect.Stat(
        Stat.CritChance,
        Op.Add(Unit.Chance(20)),
      ),
      Effect.Stat(
        Stat.CritMult,
        Op.Add(Unit.Percent(150)),
      ),
      Effect.Stat(
        Stat.Execute,
        Op.Add(Unit.Percent(8)),
      ),
    ],
  }),
  KitTopping({
    id: 'lastslice', name: 'The Last Slice', icon: '☝️',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    text: { up: 'Down to one pizza: +100% damage, and smacks hit all in range' },
    effects: [
      Effect.Trick(Trick.LastSlice),
    ],
  }),
  KitTopping({
    id: 'sixthsense', name: 'Sixth Sense', icon: '👁️',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    text: { up: 'Feet about to stomp glow red and take +25% damage' },
    effects: [
      Effect.Trick(Trick.SixthSense),
    ],
  }),
];
