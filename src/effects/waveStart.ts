// Effect.WaveStart: when a wave begins.
// Its moment, an optional chance and its actions (at least one); its options are chains (src/effects/trigger.ts).
//
//   Effect.WaveStart(
//     Action.Shield(Unit.Count(1), Target.EveryPizza),
//   )

import { GameEvent } from './events';
import { effectKind } from './kind';
import { triggerMaker, triggerSpec } from './trigger';

const make = triggerMaker<'waveStart', never>('waveStart');
export type WaveStartData = ReturnType<typeof make>;

export const WaveStartEffect = effectKind('waveStart', make, triggerSpec<WaveStartData>(GameEvent.WaveStart, 'wave start'));
