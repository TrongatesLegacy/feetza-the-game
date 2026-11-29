// Effect.OnStomp: when a stomp lands on a pizza (and the stomper is still standing: every one checks that first).
// Its moment, an optional chance and its actions (at least one); its options are chains (src/effects/trigger.ts).
//
//   Effect.OnStomp(
//     Action.Slow(Unit.Percent(40), Unit.Seconds(3), Target.Stomper()),
//   ).Scope(Scope.Target).Only(Cond.Slowable)

import { Cond } from './cond';
import { GameEvent } from './events';
import { effectKind } from './kind';
import { triggerMaker, triggerSpec } from './trigger';

const make = triggerMaker<'onStomp', 'stomper'>('onStomp');
export type OnStompData = ReturnType<typeof make>;

export const OnStompEffect = effectKind('onStomp', make, triggerSpec<OnStompData>(GameEvent.Stomp, 'stomp', Cond.Alive));
