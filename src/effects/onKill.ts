// Effect.OnKill: when a foot is defeated.
// Its moment, an optional chance and its actions (at least one); its options are chains (src/effects/trigger.ts).
//
//   Effect.OnKill(
//     Unit.Chance(15),
//     Action.Summon(Ally.FriendlyGhost),
//   ).Cap(Unit.Chance(60))

import { GameEvent } from './events';
import { effectKind } from './kind';
import { triggerMaker, triggerSpec } from './trigger';

const make = triggerMaker<'onKill', 'killed'>('onKill');
export type OnKillData = ReturnType<typeof make>;

export const OnKillEffect = effectKind('onKill', make, triggerSpec<OnKillData>(GameEvent.Kill, 'kill'));
