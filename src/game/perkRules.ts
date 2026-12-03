// The pizza perks' rules (Effect.Rule, src/effects/rule.ts), as the scene asks for them: by the rule's typed name, for
// a pizza or for the table, never for a perk by name. The rules are declared with the
// perks' other effects (on each pizza: src/game/perkEffects.ts gathers them); this indexes them once.
//
//   ruleAt(p, Rule.ThickCrust, x) the chance p's perk blocks a stomp now, at its strength (undefined: it has none,
//                                 or its perk is off); x is the kit's beyond(p)
//   ruleOf(p, Rule.Rise)          a rule that doesn't grow with strength (a count, an on/off): as declared
//   hasRule(p, Rule.NeverStale)   by its own perk (RULE_DEFS says whose perk each rule reads)
//   tableRule(run, Rule.TenthCrit) the table's: enhanced when a pizza granting it is (tableRuleAt for one that grows)
//
// A rule whose number grows with strength says how in RULE_DEFS (`grows`), and is read with ruleAt or tableRuleAt
// (atStrength, src/effects/status.ts): its plain or enhanced value grown by the strength beyond that, so a plain or
// enhanced pizza with no other boost reads exactly what it declares.

import type { PizzaPerk } from '../data/pizzaNames';
import { Rule, RULE_DEFS, RuleBy, type RuleData, type RuleId } from '../effects/rule';
import { atStrength, pickEnh } from '../effects/status';
import type { PizzaState as Pizza } from '../core/pizza';
import { perkEffects } from './perkEffects';
import { CROWN } from '../data/perkVocab';

/** Each perk's rules, and the perks declaring each rule (in the order they're declared): built the first time a rule
 *  is asked for (after every pizza module has loaded). */
let index: { byPerk: Map<PizzaPerk, Map<RuleId, RuleData>>; byRule: Map<RuleId, PizzaPerk[]> } | null = null;
function rules() {
  if (index) return index;
  const byPerk = new Map<PizzaPerk, Map<RuleId, RuleData>>();
  const byRule = new Map<RuleId, PizzaPerk[]>();
  for (const [perk, list] of perkEffects())
    for (const e of list) {
      if (e.kind !== 'rule') continue;
      const m = byPerk.get(perk) ?? new Map<RuleId, RuleData>();
      m.set(e.rule, e);
      byPerk.set(perk, m);
      byRule.set(e.rule, [...(byRule.get(e.rule) ?? []), perk]);
    }
  return (index = { byPerk, byRule });
}

/** A perk's rule, as declared. */
export function perkRule(perk: PizzaPerk | null | undefined, r: RuleId): RuleData | undefined {
  return perk ? rules().byPerk.get(perk)?.get(r) : undefined;
}

/** A perk's rule's value as declared, plain (a pizza being placed: Meat Feast's slices), or undefined. */
export function perkValue(perk: PizzaPerk | null | undefined, r: RuleId, which: 'a' | 'b' = 'a'): number | undefined {
  const v = perkRule(perk, r)?.[which];
  return v === undefined ? undefined : pickEnh(v, false);
}

/** Does this perk declare the rule? */
export const declares = (perk: PizzaPerk | null | undefined, r: RuleId): boolean => !!perkRule(perk, r);

/** The perk a rule reads on this pizza: what it grants now, or its own (RULE_DEFS). */
const whose = (p: Pizza, r: RuleId): PizzaPerk | null => (RULE_DEFS[r].by === RuleBy.Own ? p.type.perk : p.perk);

/** Does the pizza have the rule (its perk on, for a granted rule)? */
export function hasRule(p: Pizza | null | undefined, r: RuleId): boolean {
  return !!p && declares(whose(p, r), r);
}

/** How a rule's value grows with strength (RULE_DEFS `grows`), or undefined when it doesn't. */
const growsOf = (r: RuleId, which: 'a' | 'b') => {
  const g = RULE_DEFS[r].grows;
  return g && (which === 'a' ? g.a : g.b);
};

/** A rule that grows with strength read as declared: a dev error (it wants ruleAt or tableRuleAt). */
function plainRead(r: RuleId, which: 'a' | 'b'): void {
  if (import.meta.env?.DEV && growsOf(r, which)) console.error(`[effects] rule ${r} grows with strength: read it with ruleAt or tableRuleAt`);
}

/** The rule's value on this pizza, plain or enhanced (`b`: its second value), or undefined when it hasn't the rule.
 *  Only for a rule that doesn't grow with strength (a count, an on/off): one that does is read with ruleAt. */
export function ruleOf(p: Pizza | null | undefined, r: RuleId, which: 'a' | 'b' = 'a'): number | undefined {
  plainRead(r, which);
  if (!p) return undefined;
  const e = perkRule(whose(p, r), r);
  const v = e?.[which];
  return v === undefined ? undefined : pickEnh(v, p.enhanced);
}

/** The rule's value on this pizza at its strength (RULE_DEFS `grows`): its plain or enhanced value grown by x, the
 *  strength beyond that (the kit's beyond(p)); undefined when it hasn't the rule. */
export function ruleAt(p: Pizza | null | undefined, r: RuleId, x: number, which: 'a' | 'b' = 'a'): number | undefined {
  if (!p) return undefined;
  const e = perkRule(whose(p, r), r);
  const v = e?.[which];
  const how = growsOf(r, which);
  return v === undefined ? undefined : how ? atStrength(v, p.enhanced, x, how, RULE_DEFS[r].grows?.cap) : pickEnh(v, p.enhanced);
}

/** A table-wide rule's value: as declared, enhanced when a pizza granting its perk is (the run's enhancedPerks). */
export function tableRule(enhancedPerks: ReadonlySet<PizzaPerk>, r: RuleId, which: 'a' | 'b' = 'a'): number {
  plainRead(r, which);
  return tableRuleAt(enhancedPerks, r, 1, which);
}

/** A table-wide rule's value at the table's strength (RULE_DEFS `grows`): enhanced when a pizza granting its perk is,
 *  grown by x, the strength beyond that (the kit's tableBeyond(r)). */
export function tableRuleAt(enhancedPerks: ReadonlySet<PizzaPerk>, r: RuleId, x: number, which: 'a' | 'b' = 'a'): number {
  const perks = rules().byRule.get(r) ?? [];
  const e = perkRule(perks[0], r);
  const v = e?.[which];
  if (v === undefined) {
    if (import.meta.env?.DEV) console.error(`[effects] no perk declares a value for rule ${r}`);
    return 0;
  }
  const enhanced = perks.some((k) => enhancedPerks.has(k));
  const how = growsOf(r, which);
  return how ? atStrength(v, enhanced, x, how, RULE_DEFS[r].grows?.cap) : pickEnh(v, enhanced);
}

/** The perks that declare a rule (for searches, and the borrowers' pools). */
export const perksWith = (r: RuleId): readonly PizzaPerk[] => rules().byRule.get(r) ?? [];

/** A pizza's own strength before Napoletana's boost (its seat on the ledger, src/core/build.ts, and the kit's pk): 1,
 *  +0.5 enhanced, +Mystery Meat's; × 1.25 for a Séance's copy (Rule.Seance); × 1.5 crowned with saffron (CROWN).
 *  `enhanced`: as if it were (or weren't) enhanced (the enhance picker's preview). */
export function pizzaWeight(p: Pizza, enhanced = p.enhanced): number {
  return (1 + (enhanced ? 0.5 : 0) + (ruleOf(p, Rule.Mystery) ?? 0)) * (1 + (ruleOf(p, Rule.Seance) ?? 0)) * (p.flags.crowned ? CROWN.mult : 1);
}

/** Napoletana's boost to every other perk, from the table's counts (Run.perkCounts): 1 + each boost × its pizzas. */
export function boostOf(counts: Partial<Record<PizzaPerk, number>>): number {
  let b = 0;
  for (const perk of perksWith(Rule.Boost)) b += (perkValue(perk, Rule.Boost) ?? 0) * (counts[perk] ?? 0);
  return 1 + b;
}
