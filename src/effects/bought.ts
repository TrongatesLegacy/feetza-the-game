// Effect.Bought: the moment a Golden Menu item is bought (docs/effects-plan.md, "The Pizzeria and the Golden Menu").
// Its actions are run actions (src/effects/runActions.ts), run by the shop (src/core/shop.ts golden) in the order
// listed; an action on Target.ChosenPizza opens the shop's pizza picker first, and the item is paid for once a pizza is
// picked.
//
//   Effect.Bought(RunAction.Card(Rarity.Legendary))       Golden Topping: "A guaranteed legendary card"
//
// Its words are generated: the actions', with the shop's rarest rarity when the shop says it (boughtWords).

import { effectKind } from './kind';
import { runActsWords, runActTags, type RunActData, type RunActs, type RunWordsCtx } from './runActions';
import { Tag, type TagId } from './tags';

export interface BoughtData {
  readonly kind: 'bought';
  /** What it does (named apart from a trigger's `actions`: no in-play runner or audit walks them). */
  does: RunActData[];
}

const make = (...does: RunActs<RunActData>): BoughtData => ({ kind: 'bought', does: [...does] });

/** Its words, with what the shop knows ("Reroll with an epic"). */
export const boughtWords = (e: BoughtData, ctx: RunWordsCtx = {}): string => runActsWords(e.does, ctx);

export const BoughtEffect = effectKind('bought', make, {
  // (run by the shop when it's bought; nothing to apply)
  apply: () => {},
  describe: (e) => boughtWords(e),
  scale: (e) => e,
  tags: (e): TagId[] => [Tag.Run('bought'), ...e.does.flatMap(runActTags)],
});
