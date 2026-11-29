// Effect.Soften: a stomp is about to take slices and this may take fewer (Raclette Run's half a slice): its action
// changes the moment's `dmg`.
// Its moment, an optional chance and its actions (at least one); its options are chains (src/effects/trigger.ts).
//
//   Effect.Soften(
//     Action.Custom(Custom.HalfStomp),
//   ).Scope(Scope.Target)

import { GameEvent } from './events';
import { effectKind } from './kind';
import { triggerMaker, triggerSpec } from './trigger';

const make = triggerMaker<'soften', 'stomper'>('soften');
export type SoftenData = ReturnType<typeof make>;

export const SoftenEffect = effectKind('soften', make, triggerSpec<SoftenData>(GameEvent.StompDamage, 'stomp that takes slices'));
