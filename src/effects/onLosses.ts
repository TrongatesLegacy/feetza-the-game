// Effect.OnLosses: once a wave, when that many slices have gone to stomps this wave (docs/effects-plan.md, step 4). The
// Incredible Bulk hulks out on his third lost slice (src/content/peels/heroes.ts):
//
//   Effect.OnLosses(
//     Unit.Count(3),
//     Action.Move(Move.BulkSmash),
//   )
//
// The count starts again with each wave; it counts every loss, and fires the first time the count is reached while
// `.Only` holds (a loss that doesn't fire it leaves it to the next).

import { actionTags, runActions, type Acts, type ActionData, type Fire } from './actions';
import { describeActs, type Words } from './actionWords';
import { condTags, holdsCond, type CondData } from './cond';
import { GameEvent } from './events';
import { effectKind } from './kind';
import { withField } from './chain';
import { chained, Scope } from './trigger';
import { Tag, TriggerKind } from './tags';
import type { Count } from './units';

export interface OnLossesData {
  readonly kind: 'onLosses';
  n: Count;
  when?: CondData;
  actions: ActionData[];
}

export interface OnLossesMods {
  /** It fires only while this holds. */
  Only(c: CondData): this;
}
const MODS: OnLossesMods = {
  Only(c) {
    return withField(this, 'when', c);
  },
};

const make = (n: Count, ...actions: Acts): OnLossesData & OnLossesMods => chained({ kind: 'onLosses', n, actions: [...actions] } as OnLossesData, MODS);

export const OnLossesEffect = effectKind('onLosses', make, {
  apply(e, ctx) {
    const play = ctx.play;
    if (!play) return;
    const lost = `losses:${play.perk}`;
    const fired = `lossesFired:${play.perk}`;
    play.state[lost] = 0;
    play.state[fired] = 0;
    play.on(GameEvent.WaveStart, () => {
      play.state[lost] = 0;
      play.state[fired] = 0;
    });
    play.on(GameEvent.Losses, (ev) => {
      play.state[lost] += ev.n;
      if (play.state[lost] < e.n || play.state[fired]) return;
      const g = play.grants(Scope.Table, ev)[0];
      if (!g || (e.when && !holdsCond(e.when, play.cond(ev)))) return;
      play.state[fired] = 1;
      const fire: Fire = { perk: play.perk, ev, foot: null, pizza: null, get pizzas() { return g.pizzas; }, k: g.k };
      runActions(e.actions, play, fire);
    });
  },
  describe: (e, words: Words = 'card') => `Once a wave, at the ${e.n}${e.n === 1 ? 'st' : e.n === 2 ? 'nd' : e.n === 3 ? 'rd' : 'th'} slice lost: ${describeActs(e.actions, words)}`,
  scale: (e) => e,
  tags: (e) => [Tag.Trigger(TriggerKind.OnLosses), ...condTags(e.when), ...e.actions.flatMap(actionTags)],
});
