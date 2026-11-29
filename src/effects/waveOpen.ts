// Effect.WaveOpen: a wave opens, before its field is set: the table's own changes (Bufala's shields, Arcobaleno's
// colour, Mystery Meat's reveal, Kitchen Sink's pick). Scope.Alive and Scope.Own triggers that sit together go pizza
// by pizza, as one pass over the table, so their random draws keep their order.
// Its moment, an optional chance and its actions (at least one); its options are chains (src/effects/trigger.ts).
//
//   Effect.WaveOpen(
//     Action.Custom(Custom.RainbowShift),
//   ).Scope(Scope.Own)

import { GameEvent } from './events';
import { effectKind } from './kind';
import { triggerMaker, triggerSpec } from './trigger';

const make = triggerMaker<'waveOpen', never>('waveOpen');
export type WaveOpenData = ReturnType<typeof make>;

export const WaveOpenEffect = effectKind('waveOpen', make, triggerSpec<WaveOpenData>(GameEvent.WaveOpen, 'wave opening'));
