// The bookkeeping behind a shield's levers (Action.Shield(…).Cap, .EveryNth: src/effects/actions.ts ShieldData), kept
// apart from the peel's runner (src/core/peel.ts) so npm run core:node can check it on its own: a cap's count lives in
// the pizza's saved flags and starts afresh each wave; an every-n-th count lives in the run (Run.nthCounts). Each is
// by its source, the peel runner's tag: 'peel' for the peel's own ability (and a hero's move, which runs as it),
// 'ability' for its passive part, 'proc:<id>' for a topping's proc. A new ability (a peel swap, a Shape-Shift) starts
// the peel's counts afresh (forgetShields).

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

/** A capped grant with nowhere to go shows MAX on a pizza once a wave (a quick timer would say it twice a second):
 *  true the first time this wave. */
export function shieldMaxFirst(flags: Flags, src: string, wave: number): boolean {
  const k = `capM:${src}`;
  if (flags[k] === wave) return false;
  flags[k] = wave;
  return true;
}

/** The peel's own sources: what a new ability starts afresh. */
export const PEEL_SOURCES = ['peel', 'ability'] as const;

/** Forget a source's cap counts on a pizza (a new ability's cap starts afresh, mid-wave too). */
export function forgetShields(flags: Flags, src: string): void {
  delete flags[waveKey(src)];
  delete flags[countKey(src)];
  delete flags[`capM:${src}`];
}

/** An every-n-th shield's firing counted: true when it's the n-th (the count then starts again). */
export function nthFires(counts: Record<string, number>, src: string, n: number | undefined): boolean {
  if (!n) return true;
  const c = (counts[src] ?? 0) + 1;
  counts[src] = c >= n ? 0 : c;
  return c >= n;
}
