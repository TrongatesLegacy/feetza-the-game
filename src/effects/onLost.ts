// Effect.OnLost: a pizza is lost for good (Fenrir's howl; Untouchable may bring it back, answering Answer.Rise).
// Its moment, an optional chance and its actions (at least one); its options are chains (src/effects/trigger.ts).
//
//   Effect.OnLost(
//     Action.Custom(Custom.Untouchable),
//   ).Scope(Scope.Field)

import { GameEvent } from './events';
import { effectKind } from './kind';
import { triggerMaker, triggerSpec } from './trigger';

const make = triggerMaker<'onLost', never>('onLost');
export type OnLostData = ReturnType<typeof make>;

export const OnLostEffect = effectKind('onLost', make, triggerSpec<OnLostData>(GameEvent.Lost, 'pizza lost'));
