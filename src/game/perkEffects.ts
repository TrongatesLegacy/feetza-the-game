// The pizza perks' triggers and rules, as the trigger bus (src/game/perkBus.ts) and the rules' index
// (src/game/perkRules.ts) read them: an index built from the pizzas' own declarations (each pizza's `effects`, in
// src/content/pizzas/; docs/effects-plan.md, "Pizzas declared like toppings"), never written
// by hand. What's drawn when one fires lives in PizzaPerkKit (its LOOKS and its one-offs, CUSTOM); the names the
// declarations share (Custom, Look, Factor, Flag, the conditions, the Legendaries' numbers) are in
// src/data/perkVocab.ts, re-exported here for the kits.
//
// The order matters and is kept: on each moment the triggers run in src/data/perkOrder.ts's order (the order the old
// hooks ran them in), then any it doesn't list in the pizzas' order, so the seeded game draws its random numbers in
// the same order, the first defence to answer wins, and the per-hit numbers fold to the same last bit.

import { PIZZAS } from '../content/pizzaData';
import type { PizzaPerk } from '../data/pizzaNames';
import { TRIGGER_ORDER } from '../data/perkOrder';
import type { EffectData } from '../effects';
import type { LookData } from '../effects/looks';
import { locationFor } from './Run';

export * from '../data/perkVocab';

/** The night locations (Night Shift's +20%). */
const NIGHT = new Set(['space', 'oldtown', 'cellar']);
/** Is wave n at a night location? (Cond.Night) */
export const isNight = (n: number): boolean => NIGHT.has(locationFor(n));
/** Is wave n on a night stage (Cond.NightStage: the game's night places, src/data/nightStages.ts, by its backdrop:
 *  a night stage's boss arena and the nemesis places standing in for one count too)? */
export { nightStageAt as isNightStage } from '../core/legends7';

/** The lines of TRIGGER_ORDER that name no trigger, and the triggers no line names (pizzaOrderProblems). */
const problems: string[] = [];
let built: readonly (readonly [PizzaPerk, readonly EffectData[]])[] | null = null;

/** Every perk's triggers in the order they run on each moment (TRIGGER_ORDER's), one entry a trigger, then every
 *  perk's rules. Built from the pizzas' declarations the first time it's asked for (after every pizza module has
 *  loaded, whatever order the modules load in). */
export function perkEffects(): readonly (readonly [PizzaPerk, readonly EffectData[]])[] {
  if (built) return built;
  /** Each perk's triggers (not its rules), in the order its pizza lists them; and its rules. */
  const triggers = new Map<PizzaPerk, EffectData[]>();
  const rules = new Map<PizzaPerk, EffectData[]>();
  for (const p of PIZZAS)
    for (const e of p.effects ?? []) {
      const m = e.kind === 'rule' ? rules : triggers;
      m.set(p.perk, [...(m.get(p.perk) ?? []), e]);
    }
  const out: [PizzaPerk, EffectData[]][] = [];
  for (const [perk, kind] of TRIGGER_ORDER) {
    const list = triggers.get(perk) ?? [];
    const i = list.findIndex((e) => e.kind === kind);
    if (i < 0) {
      problems.push(`src/data/perkOrder.ts: [${perk}, ${kind}] names no trigger its pizza declares`);
      continue;
    }
    out.push([perk, [list[i]]]);
    list.splice(i, 1);
  }
  // (a trigger no line names still runs, after the listed ones, in the pizzas' order; but its place on its moment is
  // a decision, so the golden check fails until it has its line)
  for (const p of PIZZAS)
    for (const e of triggers.get(p.perk) ?? []) {
      problems.push(`${p.id}: its ${e.kind} trigger has no line in src/data/perkOrder.ts (say where it runs on its moment)`);
      out.push([p.perk, [e]]);
    }
  for (const p of PIZZAS) if (rules.has(p.perk)) out.push([p.perk, rules.get(p.perk)!]);
  built = out;
  return out;
}

let looks: Map<PizzaPerk, LookData> | null = null;
/** A perk's look (its pizza's `look`: what its actions show, src/effects/looks.ts). */
export function perkLook(perk: PizzaPerk): LookData | undefined {
  looks ??= new Map(PIZZAS.filter((p) => p.look).map((p) => [p.perk, p.look!]));
  return looks.get(perk);
}

/** The moment order's problems: a line of src/data/perkOrder.ts that names no trigger its pizza declares, or a
 *  trigger that has no line. */
export function pizzaOrderProblems(): string[] {
  perkEffects();
  return [...problems];
}
