// Effect.OnEnhanced: a pizza was enhanced (Century Crust grows, the Citadel flies its fourth pennant).
// Its moment, an optional chance and its actions (at least one); its options are chains (src/effects/trigger.ts).
//
//   Effect.OnEnhanced(
//     Action.Custom(Custom.CenturyGrow),
//   ).Scope(Scope.Own)

import { GameEvent } from './events';
import { effectKind } from './kind';
import { triggerMaker, triggerSpec } from './trigger';

const make = triggerMaker<'onEnhanced', never>('onEnhanced');
export type OnEnhancedData = ReturnType<typeof make>;

export const OnEnhancedEffect = effectKind('onEnhanced', make, triggerSpec<OnEnhancedData>(GameEvent.Enhanced, 'pizza enhanced'));
