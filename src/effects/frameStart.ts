// Effect.FrameStart: a frame of a wave begins, before the feet are looked at (Tikka Time Machine's clock stopping
// once the wave's first feet are in).
// Its moment, an optional chance and its actions (at least one); its options are chains (src/effects/trigger.ts).
//
//   Effect.FrameStart(
//     Action.Custom(Custom.TimeStopArrive),
//   ).Scope(Scope.Field)

import { GameEvent } from './events';
import { effectKind } from './kind';
import { triggerMaker, triggerSpec } from './trigger';

const make = triggerMaker<'frameStart', never>('frameStart');
export type FrameStartData = ReturnType<typeof make>;

export const FrameStartEffect = effectKind('frameStart', make, triggerSpec<FrameStartData>(GameEvent.FrameStart, 'frame'));
