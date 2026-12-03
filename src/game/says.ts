// A signature's words, structured: what a hero's or a god's hand-built move does (and its passive, when that's code
// too) can't be said with the effect vocabulary, so it's said as words with {slots}, each slot one of the move's own
// numbers (src/data/moveNums.ts: the numbers its code reads). The generator puts the line together: the meter's
// prompt (and a quick meter's note), the move's words, the passive (its declared effects' own words, or its words),
// then any variant's part, each number in its unit. A slot the table doesn't have doesn't compile; the content check
// (src/devContentAudit.ts saysProblems) finds a digit written into the words, so every number comes from the table.
//
//   Signature('Heat Vision', Move.HeatVision, Unit.Mult(0.8), Look.Burst(Colour.Red),
//     Says.Move(MOVE_N.heatVision, 'the peel’s eyes glow, then two red beams …: {hit} to every foot they touch')
//       .Passive('Man of Steel', NO_N, 'your peel can’t be stunned, frozen, slowed or snatched'))
//
// Words are written mid-sentence (no capital, no full stop): the generator adds them.

import { sayOf } from '../data/sayNum';

/** The {slots} in a string. */
type SlotsOf<S extends string> = S extends `${string}{${infer K}}${infer R}` ? K | SlotsOf<R> : never;
/** Words whose every slot is one of the table's numbers (never: a slot it doesn't have). */
export type Fits<S extends string, N> = [SlotsOf<S>] extends [keyof N & string] ? S : never;

/** One part: its words, with the table its slots read. */
export interface SaidPart {
  words: string;
  n: object;
}

/** A passive part: its name, and its words (none: its declared effects' own words). */
export interface SaidPassive {
  name?: string;
  part?: SaidPart;
}

export interface SaysData {
  /** The move's words. */
  move: SaidPart;
  passive?: SaidPassive;
  /** A variant's own part ("Endgame: …"), after the rest. */
  after: { label: string; part: SaidPart }[];
}

/** The chains. */
export interface SaysMods {
  /** Its passive: its name (or none), and its words with its numbers (none: its declared effects' words). */
  Passive<N extends object, S extends string>(name: string | null, n?: N, words?: S & Fits<S, N>): Says;
  /** Its passive as another signature's words say it (a variant keeping its base's passive). */
  PassiveFrom(other: SaysData | undefined): Says;
  /** A variant's part, after the rest: "Endgame: …". */
  After<N extends object, S extends string>(label: string, n: N, words: S & Fits<S, N>): Says;
}
export type Says = SaysData & SaysMods;

/** No numbers (words with no slots). */
export const NO_N = {} as const;

const MODS: SaysMods = {
  Passive(this: Says, name, n, words) {
    return make({ ...this, passive: { ...(name ? { name } : {}), ...(words !== undefined && n ? { part: { words, n } } : {}) } });
  },
  PassiveFrom(this: Says, other) {
    return make({ ...this, ...(other?.passive ? { passive: other.passive } : {}) });
  },
  After(this: Says, label, n, words) {
    return make({ ...this, after: [...this.after, { label, part: { words, n } }] });
  },
};

function make(d: SaysData): Says {
  return Object.assign(Object.create(MODS) as SaysMods, { move: d.move, after: d.after, ...(d.passive ? { passive: d.passive } : {}) });
}

export const Says = {
  /** The move's words, with its numbers' table (MOVE_N.x). */
  Move<N extends object, S extends string>(n: N, words: S & Fits<S, N>): Says {
    return make({ move: { words, n }, after: [] });
  },
};

/** A part's words with its numbers filled in. */
export function fill(p: SaidPart): string {
  return p.words.replace(/\{(\w+)\}/g, (all, k: string) => {
    const s = sayOf(p.n, k);
    if (s === undefined) {
      if (import.meta.env?.DEV) console.error(`[says] no number ${k} for “${p.words}”`);
      return all;
    }
    return s;
  });
}

/** Every part of a signature's words (for the content check). */
export function saidParts(s: SaysData): SaidPart[] {
  return [s.move, ...(s.passive?.part ? [s.passive.part] : []), ...s.after.map((a) => a.part)];
}

/** Problems with a signature's words: a digit written into its words (every number comes from its table), or a
 *  slot its table hasn't got. */
export function saysProblems(s: SaysData): string[] {
  const out: string[] = [];
  for (const p of saidParts(s)) {
    const bare = p.words.replace(/\{\w+\}/g, '');
    if (/\d/.test(bare)) out.push(`a number written into its words (“${p.words}”): give it a slot from its table`);
    for (const m of p.words.matchAll(/\{(\w+)\}/g)) if (sayOf(p.n, m[1]) === undefined) out.push(`no number ${m[1]} in its table (“${p.words}”)`);
  }
  return out;
}
