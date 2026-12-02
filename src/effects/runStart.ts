// Effect.RunStart: a new run's start (not a resumed one), the moment a Pizzeria upgrade acts (docs/effects-plan.md,
// "The Pizzeria and the Golden Menu"). Its actions are run actions (src/effects/runActions.ts) or the meter's top-up,
// run by the core as the run begins (src/core/game.ts begin), once for each level, in the Pizzeria's order.
//
//   Effect.RunStart(Action.Meter(Unit.Percent(100)))       Pre-Heated Peel: "Start every run with a full meter (…)"
//   Effect.RunStart(RunAction.Topping(Rarity.Rare))        Head Start: "Start every run with a rare topping"

import { effectKind } from './kind';
import { runActTags, runActWords, type RunActs, type StartAct } from './runActions';
import { Tag, type TagId } from './tags';

export interface RunStartData {
  readonly kind: 'runStart';
  /** What it does (named apart from a trigger's `actions`: no in-play runner or audit walks them). */
  does: StartAct[];
}

const make = (...does: RunActs<StartAct>): RunStartData => ({ kind: 'runStart', does: [...does] });

export const RunStartEffect = effectKind('runStart', make, {
  // (run by the core as a new run begins; nothing to apply)
  apply: () => {},
  describe: (e) => `Start every run with ${e.does.map((a) => runActWords(a)).join(' and ')}`,
  scale: (e) => e,
  tags: (e): TagId[] => [Tag.Run('start'), ...e.does.flatMap(runActTags)],
});
