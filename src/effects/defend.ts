// Effect.Defend: a stomp is coming down and this may stop it (docs/effects-plan.md, step 3). The defences run in the
// order they're listed and the first that blocks wins: the bus asks no one after it (src/game/perkBus.ts emit). Its
// options are a trigger's chains (src/effects/trigger.ts: scope, conditions, chance, counted or once a wave); the
// stomp is blocked when its actions happened (a one-off that says it didn't, such as a slip with no splat there, lets
// it on).
//
//   Effect.Defend(
//     Guard.Early,
//     Unit.Chance(25),
//     Action.Knock(Unit.Amount(420), Target.Stomper()),
//   ).Scope(Scope.Target)
//
//   Effect.Defend(
//     Guard.Wall,
//     Action.Custom(Custom.Stone),
//   ).Scope(Scope.Target).OncePerWave('stoneWave')

import { describeActs, type Words } from './actionWords';
import { GameEvent } from './events';
import { effectKind } from './kind';
import { TriggerKind } from './tags';
import { chained, fireTrigger, scaleTrigger, TRIGGER_MODS, triggerArgs, triggerTags, type TriggerArgs, type TriggerData, type TriggerMods } from './trigger';

/** Where in a stomp a defence stands. */
export const Guard = {
  /** Before anything else, piercing stomps too (a slip, a ghost pass, a shut shell, Nonna's ladle). */
  Early: 'early',
  /** Where Pizza Stone is: a piercing stomp goes through (Granite Crust, the friendly ghosts, the sand walls). */
  Wall: 'wall',
} as const;
export type GuardId = (typeof Guard)[keyof typeof Guard];

export interface DefendData extends TriggerData {
  readonly kind: 'defend';
  guard: GuardId;
}

const make = (guard: GuardId, ...args: TriggerArgs<'stomper'>): DefendData & TriggerMods => {
  const { chance, actions } = triggerArgs(args);
  return chained({ kind: 'defend', guard, actions, ...(chance === undefined ? {} : { chance }) } as DefendData, TRIGGER_MODS);
};

export const DefendEffect = effectKind('defend', make, {
  apply(e, ctx) {
    const play = ctx.play;
    if (!play) return;
    const block = (ev: { blocked: boolean }) => {
      if (!ev.blocked && fireTrigger(e, play, ev as never, true)) ev.blocked = true;
    };
    if (e.guard === Guard.Early) play.on(GameEvent.PreStomp, block, e.scope);
    else play.on(GameEvent.StompWall, block, e.scope);
  },
  describe: (e, words: Words = 'card') => `Blocks a stomp${e.chance !== undefined ? ` (${Math.round(e.chance * 100)}% chance)` : ''}${e.oncePerWave ? ', once a wave' : ''}: ${describeActs(e.actions, words)}`,
  scale: (e, k) => scaleTrigger(e, k),
  tags: (e) => triggerTags(TriggerKind.Defend, e),
});
