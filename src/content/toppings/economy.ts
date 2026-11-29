// Economy toppings: tips, combos, score, luck, golden feet and crusts. The STATS tab's Economy section (but the shop's
// and the wave events' own families: shop.ts, events.ts).
// Each topping's role is worked out from its effects (src/data/itemRoles.ts) and npm run golden checks it's in this
// file; the registry (src/content/toppingData.ts) lists every topping in its deal order.

import type { Upgrade } from '../../data/upgrades';
import { Rarity } from '../../data/rarity';
import { KitTopping, ProcTopping, Topping } from '../../data/toppingDefs';
import { Effect, Op, Stat, Trick, Unit } from '../../effects';
import { TIP_MULT_CAP } from '../../effects/stats';
import { P, TRIG, type Proc } from '../../game/abilities';

const { kill, wave } = TRIG;
const { T } = P;
const pr = (trigger: Proc['trigger'], fx: Proc['fx'], color: number, vfx: Proc['vfx']): Proc => ({ trigger, fx, color, vfx });

export const toppings: Upgrade[] = [
  // ——— Common ———
  Topping({
    id: 'tips', name: 'Tip Jar', icon: '🫙',
    rarity: Rarity.Common,
    maxLevel: 5,
    text: { up: (_l, auto) => `${auto} from feet (all tip boosts top out at ×${TIP_MULT_CAP})`, scene: [TIP_MULT_CAP] },
    effects: [
      Effect.Stat(
        Stat.CoinMult,
        Op.Add(Unit.Percent(25)),
      ),
    ],
  }),
  Topping({
    id: 'combo', name: 'Combo Chef', icon: '👨‍🍳',
    rarity: Rarity.Common,
    maxLevel: 5,
    effects: [
      Effect.Stat(
        Stat.ComboBonus,
        Op.Add(Unit.Seconds(0.4)),
      ),
      Effect.Stat(
        Stat.ScoreMult,
        Op.Add(Unit.Percent(10)),
      ),
    ],
  }),
  Topping({
    id: 'tipcup', name: 'Tip Cup', icon: '☕',
    rarity: Rarity.Common,
    maxLevel: 5,
    effects: [
      Effect.Stat(
        Stat.CoinsPerWave,
        Op.Add(Unit.PerWave(3)),
      ),
    ],
  }),
  Topping({
    id: 'streak', name: 'Hot Streak', icon: '⏲️',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.Stat(
        Stat.ComboBonus,
        Op.Add(Unit.Seconds(0.3)),
      ),
    ],
  }),
  Topping({
    id: 'showboat', name: 'Showboat', icon: '🎭',
    rarity: Rarity.Common,
    maxLevel: 5,
    effects: [
      Effect.Stat(
        Stat.ScoreMult,
        Op.Add(Unit.Percent(10)),
      ),
    ],
  }),
  Topping({
    id: 'pepcount', name: 'Pepperoni Count', icon: '🔴',
    rarity: Rarity.Common,
    maxLevel: 4,
    effects: [
      Effect.Stat(
        Stat.CoinMult,
        Op.Add(Unit.Percent(8)),
      ),
    ],
  }),
  Topping({
    id: 'lunchrush', name: 'Lunch Rush', icon: '⏱️',
    rarity: Rarity.Common,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.QuickTips,
        Op.Add(Unit.Amount(1)),
      ),
    ],
  }),
  ProcTopping({
    id: 'orderbell', name: 'Order Bell', icon: '🛎️',
    rarity: Rarity.Common,
    maxLevel: 3,
    proc: pr(wave, [T(6)], 0xffd23f, 'gold'),
  }),
  KitTopping({
    id: 'garlicdip', name: 'Garlic Dip', icon: '🥣',
    rarity: Rarity.Common,
    maxLevel: 3,
    text: { up: (l) => (l <= 1 ? 'Feet sometimes drop a dip pot: smack it for +5 tips' : `${6 + 3 * (l - 1)}% of kills drop a dip pot: smack it for +5 tips (LV 1: 6%)`) },
    effects: [
      Effect.Trick(Trick.GarlicDip),
    ],
  }),
  KitTopping({
    id: 'crustcrumbs', name: 'Crust Crumbs', icon: '🍪',
    rarity: Rarity.Common,
    maxLevel: 2,
    text: { up: (l) => (l <= 1 ? '5% of kills drop a crumb; 10 crumbs make a Golden Crust' : '10% of kills drop a crumb; 10 crumbs make a Golden Crust (was 5%)') },
    effects: [
      Effect.Trick(Trick.CrustCrumbs),
    ],
  }),
  // ——— Rare ———
  ProcTopping({
    id: 'tipstorm', name: 'Tip Storm', icon: '💸',
    rarity: Rarity.Rare,
    maxLevel: 3,
    proc: pr(kill(0.15), [T(3)], 0xffd23f, 'gold'),
  }),
  KitTopping({
    id: 'deliveryrush', name: 'Delivery Rush', icon: '🛵',
    rarity: Rarity.Rare,
    maxLevel: 2,
    text: { up: (l) => (l <= 1 ? 'Clear a wave in under 20s for +30 tips (big waves get longer)' : 'Clear a wave in under 20s for +60 tips (was +30; big waves get longer)') },
    effects: [
      Effect.Trick(Trick.DeliveryRush),
    ],
  }),
  // ——— Epic ———
  Topping({
    id: 'lucky', name: 'Lucky Pepperoni', icon: '🍀',
    rarity: Rarity.Epic,
    maxLevel: 3,
    effects: [
      Effect.Stat(
        Stat.Luck,
        Op.Add(Unit.Count(1)),
      ),
    ],
  }),
  KitTopping({
    id: 'tipinterest', name: 'Tip Interest', icon: '🏦',
    rarity: Rarity.Epic,
    maxLevel: 1,
    text: { up: '+5% of your unspent tips after every wave (up to 40)' },
    effects: [
      Effect.Trick(Trick.TipInterest),
    ],
  }),
  // ——— Legendary ———
  Topping({
    id: 'midas', name: 'Golden Touch', icon: '👑',
    rarity: Rarity.Legendary,
    maxLevel: 2,
    effects: [
      Effect.Stat(
        Stat.GoldenTouch,
        Op.Add(Unit.Chance(8)),
      ),
    ],
  }),
  Topping({
    id: 'goldengod', name: 'Golden God', icon: '🏆',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    effects: [
      Effect.Stat(
        Stat.CoinMult,
        Op.Add(Unit.Percent(40)),
      ),
      Effect.Stat(
        Stat.GoldenTouch,
        Op.Add(Unit.Chance(10)),
      ),
      Effect.Stat(
        Stat.Damage,
        Op.Mul(Unit.Mult(1.15)),
      ),
    ],
  }),
  Topping({
    id: 'infiniteoven', name: 'Infinite Oven', icon: '🌡️',
    rarity: Rarity.Legendary,
    maxLevel: 1,
    effects: [
      Effect.Stat(
        Stat.CapBonus,
        Op.Add(Unit.Count(2)),
      ),
    ],
  }),
];
