// The topping families' builders: one typed builder per family, each taking one object with named fields, so a
// declaration says what each value is:
//
//   Topping({
//     id: 'earplugs', name: 'Earplugs', icon: '🔇',
//     rarity: Rarity.Common,
//     maxLevel: 2,
//     effects: [ … ],
//   })
//
// Card text is generated from the effects (src/game/cardText.ts); `text` overrides it only where the effects can't
// say it (the scene's own toppings) or say it worse.
//
// Adding a topping: declare it in its role's file (src/content/toppings/<role>.ts: the golden check says if it's in the
// wrong one) and add its id at the end of TOPPING_ORDER (src/content/toppingData.ts). Rules that bite:
// - At least one effect; an upside and its catch are both effects (a stat moved the worse way is the downside, in
//   red, and makes it a trade-off). Every number in its unit, no arithmetic (a named maker), one effect per line.
// - A proc topping's triggers (Effect.Every, OnSmack/OnKill with a chance, OnStomp, WaveStart) take shared actions and
//   a `look`; its levels grow by the one rule in src/effects/procLevel.ts, so it declares none of its own.
// - Levels: Op.X(…).EachLevelUp.Y(…) for what each level adds; { atLevel: n } for an effect at one level only.
// - `text: { up, down, scene }`: an override (a string, or a function of the level and the generated `auto`). The
//   golden check holds every number in it to the declarations (or `scene`, the numbers the scene owns), and every
//   topping's text to the shop card's 4-line block at desktop and phone size (F.cardTextFit()).

import { Effect, When } from '../effects';
import type { Effects, LookData } from '../effects';
import type { StatData } from '../effects/stat';
import type { WhenId } from '../effects/when';
import { freshnessOn } from '../game/heatRules';
import { OnPick, UpgradeKind, type Needs, type NeedsMeter } from './itemKinds';
import type { Rarity } from './rarity';
import type { OfferEnv, TextLine, TextOverride, Upgrade } from './upgrades';

/** What every topping says about itself. */
interface ToppingBase {
  id: string;
  name: string;
  icon: string;
  rarity: Rarity;
  maxLevel: number;
  kind?: UpgradeKind;
  offerIf?: (env: OfferEnv) => boolean;
  needsEvents?: boolean;
  needsMeter?: NeedsMeter;
  needs?: readonly Needs[];
  text?: TextOverride;
  /** A Legendary topping's act: sold once its act's boss is beaten on Hot or hotter (src/game/legendary.ts). */
  act?: number;
  /** A Late Menu topping: dealt only late in a run, one in every shop then (src/data/prices.ts LATE_MENU_FROM). */
  lateMenu?: boolean;
}

/** A topping that works through its effects (stats and triggers); its card text comes from them. Trade-offs are
 *  plain toppings too: a change that moves a stat the worse way is their downside, shown in red. A proc topping is
 *  one whose effects are triggers (Effect.Every, OnSmack, OnKill, OnStomp, WaveStart with their actions: they run on
 *  the peel's bus, src/game/peelEffects.ts, and grow with its level, src/effects/procLevel.ts), and its `look` themes
 *  what they show. */
export function Topping(d: ToppingBase & { effects: Effects; look?: LookData }): Upgrade {
  return { ...d };
}

/** A topping the scene runs itself (src/core/toppingKit.ts, keyed by id): its card text is written by hand. */
export function KitTopping(d: ToppingBase & { effects: Effects; text: TextOverride & { up: TextLine<string> } }): Upgrade {
  return { ...d };
}

/** A Pick: one use, choose one of 3 random toppings of its rarity, free (its card text says so). */
export function PickTopping(d: Pick<ToppingBase, 'id' | 'name' | 'icon' | 'rarity'>): Upgrade {
  return {
    ...d,
    maxLevel: 1,
    kind: UpgradeKind.Consumable,
    pick: d.rarity,
    effects: [
      Effect.OnPick(OnPick.Pick),
    ],
  };
}

/** A trade-off paid in freshness, with a different catch on Mild (where freshness is off): `fresh` while freshness is
 *  on (a one-time hit to the pizzas on the table, and/or effects), `mild` while it's off (a one-time slice hit, and/or
 *  effects). The catch's effects wait on the heat (When.Freshness / When.NoFreshness), and so does its card text. */
export function FreshTradeoff(
  d: ToppingBase & {
    effects: Effects;
    fresh: { freshNow?: number; effects?: StatData[] };
    mild: { slicesNow?: number; effects?: StatData[] };
  },
): Upgrade {
  const { fresh, mild, ...rest } = d;
  return {
    ...rest,
    get freshNow() {
      return freshnessOn() ? fresh.freshNow : undefined;
    },
    get slicesNow() {
      return freshnessOn() ? undefined : mild.slicesNow;
    },
    effects: [
      ...d.effects,
      ...when(When.Freshness, fresh.effects),
      ...when(When.NoFreshness, mild.effects),
    ],
  };
}

/** Effects that only count while a run-wide condition holds. */
function when(w: WhenId, list: StatData[] = []): StatData[] {
  return list.map((e) => ({ ...e, when: w }));
}
