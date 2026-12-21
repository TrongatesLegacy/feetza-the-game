// Damage toppings: smack damage, crits, reach, double smacks, chain lightning, finishers and boss damage, and the
// scene's smack tricks (Fold Over, Echo Chamber…). The STATS tab's Damage section.
// Each topping's role is worked out from its effects (src/data/itemRoles.ts) and npm run golden checks it's in this
// file; the registry (src/content/toppingData.ts) lists every topping in its deal order.

import type { Upgrade } from '../../data/upgrades';
import { Rarity } from '../../data/rarity';
import { KitTopping, Topping } from '../../data/toppingDefs';
import { OnPick } from '../../data/itemKinds';
import { CROWN } from '../../data/perkVocab';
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
    id: 'whisk', name: 'Double Yolk', icon: '🥚',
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
  // The Saffron Crown (batch 11, a Legendary topping with all a Legendary has: src/core/legends11.ts, its looks
  // src/game/legendView11.ts and src/game/legendAuras11.ts). Bought, you choose a pizza on the table (the shop's picker,
  // never skipped: Next Wave waits for it) and it's crowned: its perk ×1.5 as strong (CROWN, its strength, the one
  // enhancing and Napoletana's boost raise, so an enhanced pie's 1.5 becomes 2.25). Stacking: once a run (its one
  // level), one pizza at a time; no pie wears two crowns. A Legendary can be crowned: its perk is ×1.5 wherever it
  // reads its strength (its damage, timers, chances, tips), its counts and once-a-run moments as they were. A crowned
  // pie that leaves the table gives the crown back and the next shop asks again; an eaten one keeps it for its rebake
  // in that shop (not rebaked, it crumbles at Next Wave, and the shop asks for another to crown first).
  // Shown: the saffron threads laid on the pie, its own aura, a crown on its shop tile, its STATS tile. Its gate (act
  // 4, Home Cooking, the kitchen's saffron): sold once the Gargoyle (Act 4's boss) is beaten on Hot or hotter, as a
  // Pizzeria Legendary of Act 4 (legendToppingGate); its locked card in the Toppings tab says so.
  KitTopping({
    id: 'saffroncrown', name: 'Saffron Crown', icon: '🌸',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    act: 4,
    text: { up: 'Crown a pizza you choose: its perk ×1.5 as strong', scene: [CROWN.mult] },
    effects: [
      Effect.OnPick(OnPick.Crown),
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
  // ——— the Late Menu (src/data/prices.ts LATE_MENU_FROM: dealt late in a run, one in every shop) ———
  Topping({
    id: 'graveyardshift', name: 'Graveyard Shift', icon: '🌃',
    rarity: Rarity.Legendary,
    maxLevel: 5,
    lateMenu: true,
    effects: [
      Effect.Stat(
        Stat.Damage,
        Op.Mul(Unit.Mult(1.08)),
      ),
    ],
  }),
  Topping({
    id: 'midnightoil', name: 'Midnight Oil', icon: '🪔',
    rarity: Rarity.Epic,
    maxLevel: 4,
    lateMenu: true,
    effects: [
      Effect.Stat(
        Stat.BossDmg,
        Op.Add(Unit.Percent(15)),
      ),
      Effect.Stat(
        Stat.CritMult,
        Op.Add(Unit.Percent(25)),
      ),
    ],
  }),
];
