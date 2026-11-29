// Effect.WaveClear: when the wave is clear.
// Its moment, an optional chance and its actions (at least one); its options are chains (src/effects/trigger.ts).
//
//   Effect.WaveClear(
//     Action.Heal(Unit.Count(1), Target.Neighbours),
//   ).Scope(Scope.Alive).Nth(Enh(Unit.Count(3), Unit.Count(2)), 'supremeWaves')

import { GameEvent } from './events';
import { effectKind } from './kind';
import { triggerMaker, triggerSpec } from './trigger';

const make = triggerMaker<'waveClear', never>('waveClear');
export type WaveClearData = ReturnType<typeof make>;

export const WaveClearEffect = effectKind('waveClear', make, triggerSpec<WaveClearData>(GameEvent.WaveClear, 'wave clear'));
