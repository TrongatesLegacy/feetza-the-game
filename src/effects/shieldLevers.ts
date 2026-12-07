// The bookkeeping behind a shield's levers (Action.Shield(…).Cap, .EveryNth: src/effects/actions.ts ShieldData), kept
// apart from the peel's runner (src/core/peel.ts) so npm run core:node can check it on its own: a cap's count lives in
// the pizza's saved flags and starts afresh each wave; an every-n-th count lives in the run (Run.nthCounts). Each is
// by its source: 'peel' for the peel's ability (and a hero's move), a topping proc's id for its proc.

import type { ShieldData } from './actions';

type Flags = Record<string, number | boolean>;

const waveKey = (src: string) => `capW:${src}`;
const countKey = (src: string) => `capN:${src}`;

/** What a pizza has had from this source this wave (0 in a new wave). */
export function shieldsHad(flags: Flags, src: string, wave: number): number {
  return flags[waveKey(src)] === wave ? Number(flags[countKey(src)] ?? 0) : 0;
}

/** How many of a grant a pizza can take now: all of it, or what its cap leaves this wave. */
export function shieldRoom(flags: Flags, src: string, wave: number, e: Pick<ShieldData, 'n' | 'cap'>): number {
  return e.cap === undefined ? e.n : Math.max(0, Math.min(e.n, e.cap - shieldsHad(flags, src, wave)));
}

/** A capped pizza took n this wave. */
export function shieldTaken(flags: Flags, src: string, wave: number, n: number): void {
  // (the count first: shieldsHad reads the stamp, so a new wave's first grant counts from 0)
  flags[countKey(src)] = shieldsHad(flags, src, wave) + n;
  flags[waveKey(src)] = wave;
}

/** An every-n-th shield's firing counted: true when it's the n-th (the count then starts again). */
export function nthFires(counts: Record<string, number>, src: string, n: number | undefined): boolean {
  if (!n) return true;
  const c = (counts[src] ?? 0) + 1;
  counts[src] = c >= n ? 0 : c;
  return c >= n;
}
