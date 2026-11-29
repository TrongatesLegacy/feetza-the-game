// Effect.EachFrame: every frame of a wave, after the timers: the ticking props (rings, ghosts, the Gorgon's stone,
// the maze, embers, whirlpools, ink, soot, the harpies, the Bifröst, the coils, Nonna's Secret). A prop outlives the
// moment that made it, so most say Scope.Field and tidy themselves up when their pizza goes.
// Its moment, an optional chance and its actions (at least one); its options are chains (src/effects/trigger.ts).
//
//   Effect.EachFrame(
//     Action.Custom(Custom.RingsTick),
//   ).Scope(Scope.Field).Outlives(Outlives.Props)

import { GameEvent } from './events';
import { effectKind } from './kind';
import { triggerMaker, triggerSpec } from './trigger';

const make = triggerMaker<'eachFrame', never>('eachFrame');
export type EachFrameData = ReturnType<typeof make>;

export const EachFrameEffect = effectKind('eachFrame', make, triggerSpec<EachFrameData>(GameEvent.Tick, 'frame'));
