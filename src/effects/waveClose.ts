// Effect.WaveClose: the wave is over, before anything is paid for it: the props and walls come down (the rings, the
// splats, the soot, the sand, the Citadel's pennants, Roar Roast's boost, an open Black Olive Hole).
// Its moment, an optional chance and its actions (at least one); its options are chains (src/effects/trigger.ts).
//
//   Effect.WaveClose(
//     Action.Custom(Custom.HoleEnd),
//   ).Scope(Scope.Field)

import { GameEvent } from './events';
import { effectKind } from './kind';
import { triggerMaker, triggerSpec } from './trigger';

const make = triggerMaker<'waveClose', never>('waveClose');
export type WaveCloseData = ReturnType<typeof make>;

export const WaveCloseEffect = effectKind('waveClose', make, triggerSpec<WaveCloseData>(GameEvent.WaveClose, 'wave closing'));
