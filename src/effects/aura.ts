// Effect.Aura: something continuous a perk does to a foot, every frame it holds (docs/effects-plan.md, step 3). The bus
// asks it once a frame for each foot standing on the field (GameEvent.FootTick): Chicken Pesto's growing slow, Chorizo
// & Pepper's flare, Inferno Calzone's smoulder over the pizza the foot is above; Tikka Time Machine's freeze and
// Burrata's phase heal across the field. Its actions work on Target.InAura; an Action.Otherwise among them runs on a
// frame it doesn't hold (Chicken Pesto lets its count go). Its options are a trigger's chains (src/effects/trigger.ts).
//
//   Effect.Aura(
//     Action.Custom(Custom.PestoSlow),
//     Action.Otherwise(Action.Custom(Custom.PestoLetGo)),
//   ).Scope(Scope.Target).Only(Cond.Over)

import { actionTags, runActions, type ActionData, type Fire } from './actions';
import { describeActs, type Words } from './actionWords';
import { GameEvent } from './events';
import { effectKind } from './kind';
import { TriggerKind } from './tags';
import { chained, fireTrigger, scaleTrigger, TRIGGER_MODS, triggerArgs, triggerTags, type TriggerArgs, type TriggerData, type TriggerMods } from './trigger';

export interface AuraData extends TriggerData {
  readonly kind: 'aura';
  /** What happens on a frame it doesn't hold. */
  off?: ActionData[];
}

const make = (...args: TriggerArgs<'aura'>): AuraData & TriggerMods => {
  const { chance, actions } = triggerArgs(args);
  const on = actions.filter((a) => a.a !== 'otherwise');
  const off = actions.flatMap((a) => (a.a === 'otherwise' ? a.acts : []));
  return chained({ kind: 'aura', actions: on, ...(off.length ? { off } : {}), ...(chance === undefined ? {} : { chance }) } as AuraData, TRIGGER_MODS);
};

export const AuraEffect = effectKind('aura', make, {
  apply(e, ctx) {
    const play = ctx.play;
    if (!play) return;
    play.on(
      GameEvent.FootTick,
      (ev) => {
        if (fireTrigger(e, play, ev) || !e.off) return;
        const fire: Fire = { perk: play.perk, ev, foot: ev.foot, pizza: null, pizzas: [], k: () => 0 };
        runActions(e.off, play, fire);
      },
      e.scope,
    );
  },
  describe: (e, words: Words = 'card') => `While it holds, every moment: ${describeActs(e.actions, words)}`,
  scale: (e, k) => scaleTrigger(e, k),
  tags: (e) => [...triggerTags(TriggerKind.Aura, e), ...(e.off ?? []).flatMap(actionTags)],
});
