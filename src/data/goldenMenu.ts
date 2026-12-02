// The shop's Golden Menu: items bought with banked Golden Crusts, one a shop (docs/effects-plan.md, "The Pizzeria and
// the Golden Menu"). Each declares what it does when it's bought as effects (Effect.Bought and its run actions,
// src/effects/runActions.ts), which the shop runs (src/core/shop.ts golden) and whose words are its text (goldenText,
// src/game/shopText.ts). Whether it's on offer comes from them too: an action that can't be done now says why (the
// heat's rebakes, the rarity not dealt yet, freshness off; no pizza lost, every pizza enhanced), and `perRun` limits
// how often a run may buy it.

import { Rarity } from './rarity';
import { GoldenId } from './shopNames';
import { Effect, Guarantee, RunAction, Target, type EffectData } from '../effects';

export { GoldenId };

export interface GoldenDef {
  id: GoldenId;
  name: string;
  /** Its price in Golden Crusts, before the Golden Menu's discounts. */
  cost: number;
  /** Its price doubles each time one is bought this run (Enhance a Pizza: the run's enhanceUses). */
  doubles?: true;
  /** How many a run may buy (none: as many as there's something to do). */
  perRun?: number;
  /** What it does when it's bought (Effect.Bought: the only kind the shop runs for an item). */
  effects: readonly [BoughtEffect, ...BoughtEffect[]];
}

/** What a Golden Menu item can declare. */
export type BoughtEffect = Extract<EffectData, { kind: 'bought' }>;

/** A Golden Menu item's declaration. */
const Golden = (g: GoldenDef): GoldenDef => g;

export const GOLDEN_MENU: readonly GoldenDef[] = [
  Golden({
    id: GoldenId.Rebake, name: 'Golden Rebake',
    cost: 40,
    perRun: 1,
    effects: [
      Effect.Bought(RunAction.Revive(Target.LostPizza)),
    ],
  }),
  Golden({
    id: GoldenId.Enhance, name: 'Enhance a Pizza',
    cost: 30,
    doubles: true,
    effects: [
      Effect.Bought(RunAction.Enhance(Target.ChosenPizza)),
    ],
  }),
  Golden({
    id: GoldenId.Reroll, name: 'Golden Reroll',
    cost: 25,
    perRun: 2,
    effects: [
      Effect.Bought(RunAction.Reroll(Guarantee.Rarest)),
    ],
  }),
  Golden({
    id: GoldenId.Topping, name: 'Golden Topping',
    cost: 60,
    perRun: 1,
    effects: [
      Effect.Bought(RunAction.Card(Rarity.Legendary)),
    ],
  }),
  Golden({
    id: GoldenId.Fresh, name: 'Fresh Batch',
    cost: 30,
    perRun: 1,
    effects: [
      Effect.Bought(RunAction.Freshen(Target.EveryPizza)),
    ],
  }),
];

export const GOLDEN_BY_ID = Object.fromEntries(GOLDEN_MENU.map((g) => [g.id, g])) as Record<GoldenId, GoldenDef>;

/** An item's run actions, in order (its Effect.Bought). */
export function boughtActs(g: GoldenDef) {
  return g.effects.flatMap((e) => e.does);
}
