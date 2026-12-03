// The borrowing pizzas' perks: what Arcobaleno, Mystery Meat, Echo Slice, The Séance and
// Kitchen Sink grant and say now, read from the pizza's state. Moved from src/game/pizzaPerks.ts (it re-exports them).

import { PIZZAS, PIZZA_BY_PERK, enhancedText } from '../content/pizzaData';
import type { PizzaPerk } from '../data/pizzaNames';
import { Rarity } from '../data/rarity';
import { Rule } from '../effects/rule';
import { CROWN } from '../data/perkVocab';
import { declares } from '../game/perkRules';
import type { PizzaState } from './pizza';

/** Perks Arcobaleno can't borrow: set up when a pizza is placed, tied to its own type, or another borrower. */
const BORROW_SKIP = new Set<PizzaPerk>([
  'rainbow', 'mystery', 'rotate', 'slices', 'bossRegrow', 'neverStale', 'staleHeal', 'riseOnce', 'refund',
  'bigStart', 'erupt', 'surviveOnce', 'firstBack', 'crustWaves', 'crustBonus', 'crustRun', 'echo',
  // the Legendaries' once-a-run perks (The First Bake's slice over the top, Valhalla Feast's feast, The Very First
  // Slice's last stand), and Oven Between Worlds, a borrower (what it has borrowed is copied as itself)
  'firstBake', 'valhallaRegrow', 'firstSlice', 'ovenWorlds',
  // The Séance (batch 11), a borrower: what it channels is copied as itself
  'seance',
]);
/** Perks Arcobaleno never borrows besides those: the Legendaries' (they're kept scarce by their price and gates). */
const LEGEND_PERKS = new Set<PizzaPerk>(PIZZAS.filter((p) => p.rarity === Rarity.Legendary).map((p) => p.perk));
/** Perks Echo Slice won't copy: the same as Arcobaleno's (set up when a pizza is placed, tied to its own type, once a
 *  run, the crust earners, the other borrowers) and itself. It does copy a Legendary's once-a-wave or timed perk
 *  (Nonna's ladle: one more swat a wave; Silver Service: the tray twice as often; Big Top Pie: the cannon twice as
 *  often; Sandcastle Citadel: 3 more stomps a wave; Tidal Tiki: one more slice from the tide; Cosmic Crouton Supreme:
 *  its 1% more; Roar Roast and Black Olive Hole: twice as often; Pigeon King's Catch: the pigeon twice as often;
 *  Second Rise: the risen bite twice as hard; Cathedral Crust: one more stone stomp on every pizza each wave; Queen's
 *  Glide: its glide twice as hard; Brain Freeze: one more freeze a wave; Kraken's Hoard: a hoard of its own, counting
 *  its own stomps; Bifröst Rainbow: a bridge of its own; Hammer Feast: its own count to the lightning), never
 *  a once-a-run one (The First Bake, Valhalla Feast). It counts as a second copy of anything else, doing what two
 *  of that pizza would. */
export const ECHO_SKIP = BORROW_SKIP;
/** Every perk a pizza has, for Echo Slice's flag (it keeps its copy as an index: 1 + its place here; 0 nothing). */
export const ALL_PERKS: PizzaPerk[] = [...new Set(PIZZAS.map((p) => p.perk))];

/** The pizza an Echo Slice is copying now, or null. */
export function echoSource(p: PizzaState): (typeof PIZZAS)[number] | null {
  return PIZZAS[Number(p.flags.echoFrom ?? 0) - 1] ?? null;
}

/** The perk an Echo Slice copies now, or null (nothing beside it to copy). */
export function echoPerk(p: PizzaState): PizzaPerk | null {
  return ALL_PERKS[Number(p.flags.echo ?? 0) - 1] ?? null;
}
/** The pizza a Séance is channelling now, or null (src/core/legends11.ts channel keeps it up to date). */
export function seanceSource(p: PizzaState): (typeof PIZZAS)[number] | null {
  return PIZZAS[Number(p.flags.seanceFrom ?? 0) - 1] ?? null;
}

/** The perk a Séance channels now, or null (nothing on the table it can channel). */
export function seancePerk(p: PizzaState): PizzaPerk | null {
  return ALL_PERKS[Number(p.flags.seance ?? 0) - 1] ?? null;
}

/** Arcobaleno's pool: every other pizza's perk. */
export const BORROW_POOL: PizzaPerk[] = [...new Set(PIZZAS.map((p) => p.perk))].filter((k) => !BORROW_SKIP.has(k) && !LEGEND_PERKS.has(k));
/** Oven Between Worlds' pool: every other Legendary's power, but the once-a-run ones and the borrowers' (BORROW_SKIP:
 *  The First Bake, Valhalla Feast, The Very First Slice, itself). Which of these it can draw for a wave is the rules'
 *  (src/core/legends10.ts: none that would do nothing that wave). In the pizzas' order. */
export const WORLDS_POOL: PizzaPerk[] = [...LEGEND_PERKS].filter((k) => !BORROW_SKIP.has(k));
/** Mystery Meat's big perks: strong on any table. */
export const MYSTERY_POOL: PizzaPerk[] = ['damage', 'coins', 'crit', 'critDmg', 'double', 'execute', 'burnHits', 'explode', 'splash', 'radius', 'regenAll', 'meteor', 'timeStop', 'fireLane', 'orbitRing', 'ghostPass'];


/** The perk a borrowing pizza (Arcobaleno, Mystery Meat, Oven Between Worlds) has right now, or null. */
export function borrowedPerk(p: PizzaState): PizzaPerk | null {
  // Echo Slice: the perk of the pizza beside it (PizzaPerkKit.syncEchoes keeps it up to date)
  const own = p.type.perk;
  if (declares(own, Rule.Echo)) return echoPerk(p);
  // The Séance: the perk of the leftmost pizza it can channel
  if (declares(own, Rule.Seance)) return seancePerk(p);
  if (declares(own, Rule.Borrow)) return p.flags.borrow === undefined ? null : BORROW_POOL[Number(p.flags.borrow) % BORROW_POOL.length];
  if (declares(own, Rule.Mystery)) return p.flags.mystery === undefined ? null : MYSTERY_POOL[Number(p.flags.mystery) % MYSTERY_POOL.length];
  // Oven Between Worlds: the Legendary's power it has borrowed this wave
  if (declares(own, Rule.Worlds)) return p.flags.worlds === undefined ? null : WORLDS_POOL[Number(p.flags.worlds) % WORLDS_POOL.length];
  return null;
}

/** A perk's card line, plain or enhanced (from the first pizza that has it). */
export function perkTextOf(perk: PizzaPerk, enhanced: boolean): string {
  if (enhanced) return enhancedText(perk);
  return PIZZA_BY_PERK[perk]?.perkText ?? perk;
}

/** Kitchen Sink's three picks: what it adds this wave (PizzaPerkKit.modifiers, below). */
export const SINK_PICKS = ['smack damage', 'tips', 'crit chance'] as const;

/** Kitchen Sink's bonus in whole percent at a strength (5% plain; enhanced 7.5% reads 8, as other perks round). */
export function sinkPct(k: number): number {
  return Math.round(5 * k);
}

/** The line a borrowing pizza shows on the table and its shop card (Kitchen Sink: this wave's pick). */
export function borrowLine(p: PizzaState, enhanced: boolean): string | null {
  const own = p.type.perk;
  // (its strength as the rules have it, PerkKit.weight: a crown counts too)
  if (declares(own, Rule.Sink)) return p.flags.sink === undefined ? null : `This wave: +${sinkPct((enhanced ? 1.5 : 1) * (p.flags.crowned ? CROWN.mult : 1))}% ${SINK_PICKS[Number(p.flags.sink) % 3]}`;
  if (declares(own, Rule.Mystery) && !p.flags.revealed) return enhanced ? enhancedText(own) : p.type.perkText;
  // (the pizza it copies sits right beside it with its perk in full; the STATS tab spells the copy out)
  if (declares(own, Rule.Echo)) return echoPerk(p) ? `Echoing ${echoSource(p)?.name ?? 'its neighbour'}` : 'Echoing nothing';
  // (the Séance: the pizza it channels shows its perk in full; the STATS tab spells the copy out)
  if (declares(own, Rule.Seance)) return seancePerk(p) ? `Channelling ${seanceSource(p)?.name ?? 'the head of the table'}` : 'No spirit to channel';
  const b = borrowedPerk(p);
  return b ? perkTextOf(b, enhanced || declares(own, Rule.Mystery)) : null;
}
