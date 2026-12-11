// A topping's card text, generated from what it declares. Every place topping
// text shows reads this one function: the shop's cards, the pick and slots windows, the level-up toasts, Your Toppings,
// the STATS tab's chips and tips, and the Pizzeria's Toppings tab.
//
// - Stat effects read through their stat's words (src/effects/stats.ts, src/effects/words.ts) and sort themselves: a
//   change that moves a stat the way its `Better` says is worse is a downside, the red line.
// - A level's text is what taking that level does: an EachLevelUp chain's first op at level 1, its level-up op after.
// - Effects that wait on a run-wide condition (When.Freshness) show only while it holds: the freshness trade-offs read
//   their Mild catch on Mild.
// - Proc toppings read their triggers in a card's words (procLine: src/effects/actionWords.ts), at the topping's
//   level (src/effects/procLevel.ts); Picks their rarity; one-time costs (freshNow, slicesNow, an Effect.Bought of costs:
//   RunAction.CutTo, StaleTo) are lines of the downside.
// - `text` (Upgrade.text) overrides a side by hand; cardTextAudit() checks its numbers against the effects.

import { Stat, effects, type EffectData } from '../effects';
import type { StatData } from '../effects/stat';
import { holds } from '../effects/when';
import { costPhrase, isRunCost } from '../effects/runActions';
import { joinPhrases, statPhrase, type Phrase } from '../effects/words';
import { RARITY_DEFS } from '../data/rarity';
import { primeLevels } from '../data/prices';
import { UPGRADE_KIND_DEFS, kindOf, liftedMax, procOf, type CardText, type TextLine, type Upgrade } from '../data/upgrades';
import { levelEffect } from '../effects/procLevel';
import { RUN_WORDS } from './slamMode';

export type { CardText } from '../data/upgrades';

/** Later levels of a proc topping whose first level is written by hand: what grows (levelEffect: +50% a level). */
export function procGrowth(lvl: number): string {
  return `Hits ${Math.round(50 * (lvl - 1))}% harder, more often`;
}

const plural = (n: number) => (n === 1 ? '' : 's');

/** The effects whose words go on the card (not the quiet ones: a scene trick, a shop rule, what happens when it's
 *  picked, which the topping's own text says). */
export function loudEffects(u: Upgrade): EffectData[] {
  return (u.effects ?? []).filter((e) => !effects.quiet(e));
}

/** A proc topping's line at a level: each of its triggers in a card's words ("Every 6s: hit 2 random feet for 1.5×,
 *  then burn them (1×/s, 3s).") */
export function procLine(u: Upgrade, lvl: number): string {
  const proc = procOf(u);
  return proc ? proc.effects.map((e) => `${effects.describe(levelEffect(e, lvl), 'card')}.`).join(' ') : '';
}

/** What the declarations say at a level, before any hand-written override. */
export function autoCardText(u: Upgrade, lvl: number): CardText {
  const ups: Phrase[] = [];
  const downs: Phrase[] = [];
  const other: string[] = [];
  const loud = loudEffects(u);
  const proc = procOf(u);
  for (const e of loud) {
    // (a proc's triggers are its own line)
    if (proc?.effects.includes(e)) continue;
    // a one-off cost when it's bought (Effect.Bought: Sacrifice's cut) is a line of the downside
    if (e.kind === 'bought' && e.does.every(isRunCost)) {
      const p = costPhrase(e.does);
      if (p) downs.push({ ...p, good: false });
      continue;
    }
    if (e.kind !== 'stat') {
      other.push(effects.describe(e));
      continue;
    }
    const s = e as StatData;
    if (!holds(s.when)) continue;
    const p = statPhrase(s, lvl, RUN_WORDS);
    if (p) (p.good ? ups : downs).push(p);
  }
  // one-time costs when it's bought
  if (u.freshNow) downs.push({ text: `pizzas lose ${u.freshNow} freshness now`, good: false });
  if (u.slicesNow) downs.push({ text: `pizzas lose ${u.slicesNow} slice${plural(u.slicesNow)} now`, good: false });
  const lines = [procLine(u, lvl), u.pick ? `Choose 1 of 3 random ${RARITY_DEFS[u.pick].label.toLowerCase()} toppings, free` : '', joinPhrases(ups), ...other].filter(Boolean);
  // (a level past the ones it declares, from Infinite Oven's extra levels: Exclusive Menu's LV5)
  const up = lines.join(' ') || (loud.length ? 'Nothing more at this level' : '');
  return { up, down: joinPhrases(downs) || null };
}

function side<A>(line: TextLine<A> | undefined, lvl: number, auto: A, at: (l: number) => CardText): A {
  if (line === undefined) return auto;
  return typeof line === 'function' ? line(lvl, auto, at) : (line as A);
}

/** A topping's card text for taking level `lvl` (1 for a new one): its upside, and its downside or null. */
export function cardText(u: Upgrade, lvl: number): CardText {
  const at = (l: number) => autoCardText(u, l);
  const auto = at(lvl);
  const t = u.text;
  return { up: side(t?.up, lvl, auto.up, at), down: side(t?.down, lvl, auto.down, at) || null };
}

/** One line for a tooltip: "upside · ▼ downside". */
export function cardLine(u: Upgrade, lvl: number): string {
  const t = cardText(u, lvl);
  return t.down ? `${t.up} · ▼ ${t.down}` : t.up;
}

/** A trade-off: its card has a downside (it's priced lower: upgradePrice). */
export function isTradeoff(u: Upgrade): boolean {
  return cardText(u, 1).down !== null;
}

/** A card's level line: what buying it does to its level ("LV 2 → 3", "NEW"), or how a one-use or once-a-run topping
 *  is held. `lvl`: the level owned now; `max`: its cap this run (Run.maxLevel). At its cap (a card just bought: its
 *  last level, or a one-level topping) there's no next level to name: OWNED, or LV 3 · MAX. */
export function levelLine(u: Upgrade, lvl: number, max = u.maxLevel): string {
  const kind = UPGRADE_KIND_DEFS[kindOf(u)].line;
  if (kind) return kind;
  if (lvl && lvl >= max) return max <= 1 ? 'OWNED' : `LV ${lvl} · MAX`;
  return lvl ? `LV ${lvl} → ${lvl + 1}` : 'NEW';
}

/** It arcs chain lightning (a chain chance, or a proc that chains): what Hero Goals count, from what it declares. */
export function hasChainLightning(u: Upgrade): boolean {
  return (u.effects ?? []).some((e) => e.kind === 'stat' && e.stat === Stat.ChainChance) || !!procOf(u)?.effects.some((e) => 'actions' in e && e.actions.some((a) => a.a === 'chain'));
}

// ——— dev checks ———

/** The levels a topping can reach: its own, and for one that levels up, as many more as every Stat.CapBonus in `list`
 *  adds (Infinite Oven's +2) and the late game's Prime levels (src/data/prices.ts PRIME_LEVELS). */
export function topLevel(u: Upgrade, list: readonly Upgrade[]): number {
  let bonus = primeLevels(Infinity);
  for (const x of list) for (const e of x.effects ?? []) if (e.kind === 'stat' && e.stat === Stat.CapBonus && e.op.op === 'add' && typeof e.op.value === 'number') bonus += e.op.value;
  // (into levels that do something: liftedMax)
  return liftedMax(u, bonus);
}

/** The numbers in a text, each with the sign it's written with ('' for none): "+20%" is { n: 20, sign: '+' }. */
const NUM = /([+−-]?)(\d+(?:\.\d+)?)/g;
const numbers = (s: string | null) => [...(s ?? '').matchAll(NUM)].map((m) => ({ n: Number(m[2]), sign: m[1] === '+' ? '+' : m[1] ? '−' : '' }));

/** Every hand-written override, checked against what the topping declares:
 *  - each number in its own words (what it adds to the generated text) must be one the declarations give at some
 *    level, with the same sign when it's written with one ("+20%" where the effects give "−20%" is caught), or one it
 *    lists as the scene's (`text.scene`);
 *  - for an effect topping, every number the effects give at a level must still show on that level's card.
 *  A proc topping's hand-written first level is checked against its proc's own text (its later levels are generated:
 *  procGrowth). Every level a topping can reach is checked, Infinite Oven's too. Toppings with no effects and no proc
 *  (the scene's own) have nothing to check against. Returns the problems (empty: all good). */
export function cardTextAudit(list: readonly Upgrade[]): string[] {
  const out: string[] = [];
  for (const u of list) {
    const t = u.text;
    const proc = procOf(u);
    if (!t || (!loudEffects(u).length && !proc)) continue;
    const at = (l: number) => autoCardText(u, l);
    const top = topLevel(u, list);
    const known = new Set<string>((t.scene ?? []).map(String));
    for (let l = 1; l <= top; l++) {
      for (const x of [...numbers(at(l).up), ...numbers(at(l).down)]) {
        known.add(String(x.n));
        if (x.sign) known.add(`${x.sign}${x.n}`);
      }
    }
    for (let l = 1; l <= (proc ? 1 : top); l++) {
      // the override's own words: with what the declarations say left blank
      const own = [side(t.up, l, '', at), side(t.down, l, '', at)].join(' ');
      for (const x of numbers(own)) {
        if (!known.has(x.sign ? `${x.sign}${x.n}` : String(x.n))) out.push(`${u.id} LV${l}: ${x.sign}${x.n} in its card text is no number it declares (add it to text.scene if the scene owns it)`);
      }
      if (proc) continue;
      const full = cardText(u, l);
      const shown = new Set([...numbers(full.up), ...numbers(full.down)].map((x) => x.n));
      const auto = at(l);
      for (const x of [...numbers(auto.up), ...numbers(auto.down)]) if (!shown.has(x.n)) out.push(`${u.id} LV${l}: its effects give ${x.n}, which its card text doesn't show`);
    }
  }
  return out;
}

/** Toppings by where their text comes from: generated, generated with a hand-written side (checked by the audit), or
 *  the scene's own (no effects or proc to check it against). */
export function cardTextSources(list: readonly Upgrade[]): { generated: string[]; overridden: string[]; scene: string[] } {
  const r = { generated: [] as string[], overridden: [] as string[], scene: [] as string[] };
  for (const u of list) (!u.text ? r.generated : loudEffects(u).length || procOf(u) ? r.overridden : r.scene).push(u.id);
  return r;
}
