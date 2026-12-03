// Numbers that a move's code reads and its words show: a hero's or a god's signature move, its passive. Each is
// declared once with its unit (Num.Mult(10), Num.Seconds(1.5)…) in a table (src/data/moveNums.ts); the code reads the
// plain value (MOVE_N.heatVision.hit is 10) and the Peel Locker's words show it in its unit ('×10', '1.5 s'), so the
// two can't drift apart. A leaf: the core reads it.

import { Unit } from '../effects/units';

/** How a number shows in words. */
export type SayUnitId = 'mult' | 'boost' | 'seconds' | 'percent' | 'chance' | 'count' | 'px' | 'amount' | 'perSec';

/** A number with its unit. */
export interface Said {
  readonly u: SayUnitId;
  readonly v: number;
}

/** The makers (each checks its range through the unit's own maker). Percent and Chance are said as people say them
 *  (Num.Percent(30) is 0.3, shown '30%'). */
export const Num = {
  /** ×n (damage in smacks, a speed): '×2.5'. */
  Mult: (n: number): Said => ({ u: 'mult', v: Unit.Mult(n) }),
  /** A multiplier said as a rise: Num.Boost(1.3) is ×1.3, shown '+30%'. */
  Boost: (n: number): Said => ({ u: 'boost', v: Unit.Mult(n) }),
  /** '1.5 s'. */
  Seconds: (n: number): Said => ({ u: 'seconds', v: Unit.Seconds(n) }),
  /** A size: '30%'. */
  Percent: (n: number): Said => ({ u: 'percent', v: Unit.Percent(n) }),
  /** A roll: '25%'. */
  Chance: (n: number): Said => ({ u: 'chance', v: Unit.Chance(n) }),
  /** Whole things: '8'. */
  Count: (n: number): Said => ({ u: 'count', v: Unit.Count(n) }),
  /** Screen pixels: '160 px'. */
  Px: (n: number): Said => ({ u: 'px', v: Unit.Px(n) }),
  /** A plain amount (tips, slices, damage): '50'. */
  Amount: (n: number): Said => ({ u: 'amount', v: Unit.Amount(n) }),
  /** Damage a second, in smacks: '2×/s'. */
  PerSec: (n: number): Said => ({ u: 'perSec', v: Unit.Amount(n) }),
} as const;

/** A table's plain values (what the code reads). */
export type Plain<T extends Record<string, Said>> = { readonly [K in keyof T]: number };

const UNITS = new WeakMap<object, Record<string, SayUnitId>>();

/** A move's (or a passive's) numbers: the plain values, with their units kept for its words. */
export function nums<T extends Record<string, Said>>(o: T): Plain<T> {
  const plain: Record<string, number> = {};
  const units: Record<string, SayUnitId> = {};
  for (const [k, s] of Object.entries(o)) {
    plain[k] = s.v;
    units[k] = s.u;
  }
  UNITS.set(plain, units);
  return plain as Plain<T>;
}

const trim = (n: number, dp = 2) => {
  const k = 10 ** dp;
  return String(Math.round(n * k) / k);
};

/** Two or more tables read as one (a variant's words name its base move's numbers and its own): a name in two
 *  tables is a mistake. */
export function merged<A extends object, B extends object>(a: A, b: B): A & B {
  const plain: Record<string, number> = {};
  const units: Record<string, SayUnitId> = {};
  for (const t of [a, b]) {
    const u = UNITS.get(t) ?? {};
    for (const [k, v] of Object.entries(t)) {
      if (k in plain && import.meta.env?.DEV) console.error(`[says] ${k} is in both tables`);
      plain[k] = v as number;
      units[k] = u[k];
    }
  }
  UNITS.set(plain, units);
  return plain as A & B;
}

/** A number in its unit's words. */
export function sayNum(u: SayUnitId, v: number): string {
  switch (u) {
    case 'mult':
      return `×${trim(v)}`;
    case 'boost':
      return `+${trim((v - 1) * 100, 1)}%`;
    case 'seconds':
      return `${trim(v)} s`;
    case 'percent':
    case 'chance':
      return `${trim(v * 100, 1)}%`;
    case 'count':
      return String(v);
    case 'px':
      return `${trim(v, 0)} px`;
    case 'amount':
      return trim(v);
    case 'perSec':
      return `${trim(v)}×/s`;
  }
}

/** A table's number by name, in words (undefined: no such number). */
export function sayOf(table: object | undefined, key: string): string | undefined {
  const u = table ? UNITS.get(table)?.[key] : undefined;
  return u === undefined ? undefined : sayNum(u, (table as Record<string, number>)[key]);
}
