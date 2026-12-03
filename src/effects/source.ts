// Sources: who a modifier (or a trigger) comes from, as typed keys. This one module builds them
// and reads them back; nothing else spells a key by hand, and a misspelt one doesn't compile.
//
//   Source.Topping('heavy')          'top:heavy'
//   Source.Pizza('colossusforge', 7) 'pizza:colossusforge#7'   (its own id while it's on the table)
//   Source.Perk('meteor')            'perk:meteor'             (a perk's trigger effects on the bus)
//   Source.Meta(MetaId.Wrists)       'meta:wrists'             (a Pizzeria upgrade)
//   Source.Foot('sheep')             'foot:sheep'              (a foot type's traits: src/effects/trait.ts)
//   Source.Heat('hot')               'heat:hot'                (a heat's numbers: src/data/heatEffects.ts)
//   Source.Place('tartarus')         'place:tartarus'          (a place's rules: src/data/placeEffects.ts)
//   Source.Peel, Source.Hero, Source.Ghost, Source.Cap
//
// Keys stay plain strings underneath, so the ledger's maps and the golden check read them as they always did. A
// modifier several pizzas share is a SourceShare: each source's weight.

import type { PizzaPerk } from '../data/pizzaNames';
import type { MetaId } from '../data/shopNames';
import type { HeatId } from '../data/difficulty';
import type { LocationId } from '../art/backdrops';

export type ToppingSource = `top:${string}`;
export type PizzaSource = `pizza:${string}#${number}`;
export type PerkSource = `perk:${PizzaPerk}`;
export type MetaSource = `meta:${MetaId}`;
export type FootSource = `foot:${string}`;
export type HeatSource = `heat:${HeatId}`;
export type PlaceSource = `place:${LocationId}`;
export type SourceKey = ToppingSource | PizzaSource | PerkSource | MetaSource | FootSource | HeatSource | PlaceSource | 'peel' | 'hero' | 'ghost' | 'cap';
/** Several sources sharing one modifier, by weight (two Peel Collectors on the table). */
export type SourceShare = Partial<Record<SourceKey, number>>;
export type SourceRef = SourceKey | SourceShare;

export const Source = {
  Topping: (id: string): ToppingSource => `top:${id}`,
  Pizza: (type: string, n: number): PizzaSource => `pizza:${type}#${n}`,
  Perk: (perk: PizzaPerk): PerkSource => `perk:${perk}`,
  /** A Pizzeria upgrade. */
  Meta: (id: MetaId): MetaSource => `meta:${id}`,
  /** A foot type (its traits). */
  Foot: (id: string): FootSource => `foot:${id}`,
  /** A heat (its numbers: feet health and speed, the crowd, tips, momentum…). */
  Heat: (id: HeatId): HeatSource => `heat:${id}`,
  /** A place (what it changes about play: a home ground, its own wave event). */
  Place: (id: LocationId): PlaceSource => `place:${id}`,
  /** The peel's always-on stats (a hero's passive among them). */
  Peel: 'peel',
  Hero: 'hero',
  /** The Ghost's possession. */
  Ghost: 'ghost',
  /** A stat's cap (its share in the breakdown). */
  Cap: 'cap',
} as const;

export type SourceInfo =
  | { s: 'topping'; id: string }
  | { s: 'pizza'; type: string; n: number }
  | { s: 'perk'; perk: PizzaPerk }
  | { s: 'meta'; id: MetaId }
  | { s: 'foot'; id: string }
  | { s: 'heat'; id: HeatId }
  | { s: 'place'; id: LocationId }
  | { s: 'peel' | 'hero' | 'ghost' | 'cap' };

/** What a key names. */
export function readSource(k: SourceKey): SourceInfo {
  if (k.startsWith('top:')) return { s: 'topping', id: k.slice(4) };
  if (k.startsWith('perk:')) return { s: 'perk', perk: k.slice(5) as PizzaPerk };
  if (k.startsWith('meta:')) return { s: 'meta', id: k.slice(5) as MetaId };
  if (k.startsWith('foot:')) return { s: 'foot', id: k.slice(5) };
  if (k.startsWith('heat:')) return { s: 'heat', id: k.slice(5) as HeatId };
  if (k.startsWith('place:')) return { s: 'place', id: k.slice(6) as LocationId };
  if (k.startsWith('pizza:')) {
    const [type, n] = k.slice(6).split('#');
    return { s: 'pizza', type, n: Number(n) };
  }
  return { s: k as 'peel' | 'hero' | 'ghost' | 'cap' };
}

/** The sources in a shared modifier, with their weights. */
export function shareEntries(s: SourceShare): [SourceKey, number][] {
  return Object.entries(s) as [SourceKey, number][];
}
