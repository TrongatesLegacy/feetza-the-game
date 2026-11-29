// Effect.OnSmack: when a smack lands on a foot.
// Its moment, an optional chance and its actions (at least one); its options are chains (src/effects/trigger.ts).
//
//   Effect.OnSmack(
//     Unit.Chance(25),
//     Action.Chain(Unit.Mult(1.2), Unit.Count(3), Target.Smacked()),
//   )

import { GameEvent } from './events';
import { effectKind } from './kind';
import { triggerMaker, triggerSpec } from './trigger';

const make = triggerMaker<'onSmack', 'smacked'>('onSmack');
export type OnSmackData = ReturnType<typeof make>;

export const OnSmackEffect = effectKind('onSmack', make, triggerSpec<OnSmackData>(GameEvent.Smack, 'smack'));
