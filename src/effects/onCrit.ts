// Effect.OnCrit: when a smack crits.
// Its moment, an optional chance and its actions (at least one); its options are chains (src/effects/trigger.ts).
//
//   Effect.OnCrit(
//     Action.Custom(Custom.Quake),
//   )

import { GameEvent } from './events';
import { effectKind } from './kind';
import { triggerMaker, triggerSpec } from './trigger';

const make = triggerMaker<'onCrit', 'smacked'>('onCrit');
export type OnCritData = ReturnType<typeof make>;

export const OnCritEffect = effectKind('onCrit', make, triggerSpec<OnCritData>(GameEvent.Crit, 'crit'));
