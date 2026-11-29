// Effect.OnDestroyed: a pizza has just been destroyed (Volcano Calzone erupts; Olympian Feast may keep it, answering
// Answer.Survive: the bus asks no one after that).
// Its moment, an optional chance and its actions (at least one); its options are chains (src/effects/trigger.ts).
//
//   Effect.OnDestroyed(
//     Action.Custom(Custom.Olympian),
//   ).Scope(Scope.Own)

import { GameEvent } from './events';
import { effectKind } from './kind';
import { triggerMaker, triggerSpec } from './trigger';

const make = triggerMaker<'onDestroyed', never>('onDestroyed');
export type OnDestroyedData = ReturnType<typeof make>;

export const OnDestroyedEffect = effectKind('onDestroyed', make, triggerSpec<OnDestroyedData>(GameEvent.Destroyed, 'pizza destroyed'));
