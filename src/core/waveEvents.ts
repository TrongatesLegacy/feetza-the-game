// The wave events: which there are, their names, and the roll for a wave's. Their
// flights, chests and payouts are src/core/events.ts (their looks src/game/events.ts, which re-exports these).

import type { Stats } from '../data/upgrades';
import { openSightings } from '../game/heroGoals';
import { rng } from './rng';

export type EventId = 'balloon' | 'drone' | 'moth' | 'seagull' | 'chest' | 'mimic' | 'sighting'
  // Act 9 · Greek myths
  | 'charybdis';

const EVENT_NAMES: Record<EventId, string> = {
  balloon: 'TIP BALLOON',
  drone: 'DELIVERY DRONE',
  moth: 'PEPPER MOTH',
  seagull: 'GOLDEN SEAGULL',
  chest: 'PIZZA BOX CHEST',
  mimic: 'PIZZA BOX CHEST',
  sighting: 'HERO SIGHTING',
  // Act 9 · Greek myths
  charybdis: 'CHARYBDIS',
};

export function eventName(id: EventId): string {
  return EVENT_NAMES[id];
}

/** Pick an event for this wave, or null. Never on boss or mini-boss waves.
 * sighting: this wave's chance of a hero sighting (sightingChance), rolled first.
 * (Tartarus swaps some for Charybdis: src/core/events.ts.) */
export function rollEvent(rate: number, sighting = 0): EventId | null {
  if (sighting > 0 && rng.play() < sighting) return 'sighting';
  if (rng.play() > rate) return null;
  const r = rng.play();
  if (r < 0.26) return 'balloon';
  if (r < 0.46) return 'drone';
  if (r < 0.62) return 'moth';
  if (r < 0.67) return 'seagull';
  if (r < 0.92) return 'chest';
  return 'mimic';
}

/** Base chance a wave brings a hero sighting (its flyby: src/core/events.ts). */
export const SIGHTING_CHANCE = 1 / 40;

/** This wave's chance of a sighting. Once every sighting hero is unlocked they still turn up, rarely, so the
 * event's own peel and its shiny can still be earned. */
export function sightingChance(st: Pick<Stats, 'sightingMult'>): number {
  return SIGHTING_CHANCE * (st.sightingMult ?? 1) * (openSightings().length ? 1 : 0.5);
}

/** A guaranteed sighting is due (Hero Summit: every N waves). */
export function sightingDue(st: Pick<Stats, 'sightingEvery'>, wavesSince: number): boolean {
  return (st.sightingEvery ?? 0) > 0 && wavesSince + 1 >= st.sightingEvery;
}
