// Effect.OnSwing: when a swing of the peel lands (once a swing, however many feet it hit).
// Its moment, an optional chance and its actions (at least one); its options are chains (src/effects/trigger.ts).
//
//   Effect.OnSwing(
//     Action.Custom(Custom.TripleBite),
//   ).Scope(Scope.Each).Nth(Enh(Unit.Count(3), Unit.Count(2)), 'biteN')

import { GameEvent } from './events';
import { effectKind } from './kind';
import { triggerMaker, triggerSpec } from './trigger';

const make = triggerMaker<'onSwing', 'smacked'>('onSwing');
export type OnSwingData = ReturnType<typeof make>;

export const OnSwingEffect = effectKind('onSwing', make, triggerSpec<OnSwingData>(GameEvent.Swing, 'swing'));
