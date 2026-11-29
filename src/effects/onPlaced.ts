// Effect.OnPlaced: a pizza joins the table (Century Crust's extra slices, the borrowers' first picks). `Cond.Fresh`:
// placed now, not a saved run coming back.
// Its moment, an optional chance and its actions (at least one); its options are chains (src/effects/trigger.ts).
//
//   Effect.OnPlaced(
//     Action.Custom(Custom.BorrowFirst),
//   ).Scope(Scope.Own)

import { GameEvent } from './events';
import { effectKind } from './kind';
import { triggerMaker, triggerSpec } from './trigger';

const make = triggerMaker<'onPlaced', never>('onPlaced');
export type OnPlacedData = ReturnType<typeof make>;

export const OnPlacedEffect = effectKind('onPlaced', make, triggerSpec<OnPlacedData>(GameEvent.Placed, 'pizza placed'));
