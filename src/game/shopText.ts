// The Pizzeria's and the Golden Menu's text, generated from what each declares (docs/effects-plan.md, "The Pizzeria
// and the Golden Menu"): the effects' own words (describe()), and for a Golden Menu item what its price and limit add.

import { boughtWords, effects, type RunWordsCtx } from '../effects';
import type { GoldenDef } from '../data/goldenMenu';
import type { MetaUpgrade } from '../data/meta';

/** A Pizzeria upgrade's line ("+8% smack damage per level"). */
export function pizzeriaText(m: MetaUpgrade): string {
  return m.effects.map((e) => effects.describe(e)).filter(Boolean).join(', ');
}

/** A Golden Menu item's line, in the shop: what it does (with the shop's rarest rarity), that its price doubles, and
 *  how many it has left this run ("Reroll with an epic · 2 left"). */
export function goldenText(g: GoldenDef, o: RunWordsCtx & { used?: number } = {}): string {
  const does = g.effects.map((e) => boughtWords(e, o)).filter(Boolean).join('. ');
  const price = g.doubles ? `${does}. The price doubles each time.` : does;
  return g.perRun && g.perRun > 1 ? `${price} · ${g.perRun - (o.used ?? 0)} left` : price;
}
