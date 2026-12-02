// Effect.Setup: a number the run starts from that isn't a stat (docs/effects-plan.md, "The Pizzeria and the Golden
// Menu"): the slices a pizza is baked with, the pizzas on the table at the start, the topping cards a shop deals before
// anything changes them. The game asks for the number by its typed name (setupOf in src/data/meta.ts: the base here
// plus what the Pizzeria's upgrades add at their levels), never for an upgrade.
//
//   Effect.Setup(Setup.Slices, Op.Add(Unit.Count(1)).PerLevel)      Bigger Pies: "+1 slice on every pizza per level"
//   Effect.Setup(Setup.Pizzas, Op.Add(Unit.Count(1)))               Extra Table Space: "Start with 4 pizzas instead of 3"
//
// Its words are generated (not quiet): its definition's, from the base and what it adds.

import { BASE_SLICES } from '../config';
import { effectKind } from './kind';
import { isGrowing } from './ledger';
import { opAt, perOp, type AddOp, type StatOpData, type WithPer } from './stat';
import { Tag, type TagId } from './tags';
import type { Count } from './units';
import { perLevel } from './words';

const s = (n: number) => (n === 1 ? '' : 's');

/** Every number the run starts from, with its base and its words (n: what's added; base: the number without it). */
export const SETUP_DEFS = {
  slices: { base: BASE_SLICES, words: (n: number) => `+${n} slice${s(n)} on every pizza` },
  pizzas: { base: 3, words: (n: number, base: number) => `start with ${base + n} pizzas instead of ${base}` },
  toppingCards: { base: 3, words: (n: number, base: number) => `${base + n} topping cards in every shop, not ${base}` },
} as const satisfies Record<string, { base: number; words: (n: number, base: number) => string }>;
export type SetupId = keyof typeof SETUP_DEFS;

/** Every setup number's name, typed. */
export const Setup = {
  /** The slices a pizza is baked with (BASE_SLICES, src/config.ts). */
  Slices: 'slices',
  /** The pizzas on the table as a run starts. */
  Pizzas: 'pizzas',
  /** A shop's topping cards before anything changes them (usualCards, src/game/shopDeals.ts). */
  ToppingCards: 'toppingCards',
} as const satisfies Record<string, SetupId>;

export interface SetupData {
  readonly kind: 'setup';
  setup: SetupId;
  op: StatOpData;
}

const make = (setup: SetupId, op: AddOp<Count> | WithPer<AddOp<Count>>): SetupData => {
  const o = op as StatOpData;
  const data: StatOpData = { op: 'add', value: (o as { value: number }).value };
  if (o.per) data.per = o.per;
  return { kind: 'setup', setup, op: data };
};

// (a setup number is a plain count: never one that grows)
const num = (o: StatOpData | null): number => (o && 'value' in o && !isGrowing(o.value) ? o.value : 0);

/** What it adds at an item's level: one level's for each level, or (.PerLevel) value × level at once. (Its words say
 *  "per level" only for .PerLevel: a setup of several levels says so with .PerLevel.) */
export function setupAdds(e: SetupData, level: number): number {
  if (level <= 0) return 0;
  if (e.op.per) return num(perOp(e.op.per, level));
  let n = 0;
  for (let l = 1; l <= level; l++) n += num(opAt(e.op, l));
  return n;
}

export const SetupEffect = effectKind('setup', make, {
  // (read by the game through setupOf; nothing to apply)
  apply: () => {},
  describe: (e) => {
    const d = SETUP_DEFS[e.setup];
    const w = d.words(num(opAt(e.op, 1)), d.base);
    const t = w.charAt(0).toUpperCase() + w.slice(1);
    return e.op.per ? perLevel(t) : t;
  },
  scale: (e) => e,
  tags: (e): TagId[] => [Tag.Setup(e.setup)],
});
