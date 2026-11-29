// The wave events (docs/core-split-plan.md, stage 3): which there are, their names, and the roll for a wave's. Their
// flights, chests and payouts are src/game/events.ts (it re-exports these).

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
 * sighting: this wave's chance of a hero sighting (src/game/sightings.ts), rolled first.
 * (Tartarus swaps some for Charybdis: src/game/acts/act9.ts.) */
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
