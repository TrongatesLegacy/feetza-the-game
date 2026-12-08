// Five heat levels. Regular is the game as designed; harder heats pay more Golden Crusts.

export type HeatId = 'mild' | 'regular' | 'hot' | 'extrahot' | 'inferno';

export interface Heat {
  id: HeatId;
  name: string;
  chilis: number;
  desc: string;
  /** Which heat must be beaten (wave 30, HEAT_UNLOCK_WAVE) to unlock this one. */
  unlockAfter?: HeatId;
}

// A heat's numbers (feet health, speed and count, tips, crusts, automatic damage, boss phases, Freshness, Rebake,
// momentum and the wave crowd) are its effects: src/data/heatEffects.ts, read by heatStats(id).

/** Momentum (src/game/momentum.ts): a hidden 0..1 per run. Automatic damage is multiplied by
 *  `floor + (1 − floor) × momentum` on top of autoDmg, so a stacked build can't clear waves on its own while the player
 *  stops smacking. An active player holds it at full easily:
 *  - a smack that connects (with a foot, a boss's prop or a wave event's target) adds MOMENTUM.smackGain: one brings it
 *    most of the way back, two fill it; pressing the Peel Slam or a charged ability fills it (an ability that fires by
 *    itself when charged doesn't: kills by automatic damage charge the meter too);
 *  - after each one it holds for the heat's grace (momentumGrace) before it drains at all, then falls from full to its
 *    floor (momentumFloor) over momentumDrain seconds;
 *  - it only drains while there's a foot on the table the player could be smacking: between spawns, in a wave's tail,
 *    with a boss out of reach, in a cutscene, paused, in the shop or behind a phase card it holds;
 *  - it carries over from wave to wave (a run starts full); an idle player starts the next wave cold.
 *  Peel abilities, hero passives, smacks, the Peel Slam and the charged ability aren't affected. */
export interface MomentumHeat {
  /** What automatic damage falls to when idle (0..1 of its full strength). */
  floor: number;
  /** Seconds to drain from full to the floor once the grace runs out. */
  drain: number;
  /** Seconds it holds after each landed smack before it starts to drain. */
  grace: number;
}

/** Momentum's shared tuning (the balance sim can override these and each heat's momentum: SimOpts.momentum). */
export const MOMENTUM = {
  /** Added by each smack that connects (0..1): one brings it most of the way back, two fill it. */
  smackGain: 0.6,
  /** Added by pressing the Peel Slam or a charged ability (1 = full). */
  slamGain: 1,
  /** The one-off tip shows the first time it falls below this (with automatic damage worth mentioning). */
  tipBelow: 0.35,
};

/** Waves past this on the first time through (acts 7–10) keep climbing gently, so wave 100 on Mild stays very winnable. */
export const DEEP_FROM = 60;
/** Waves over which the deep ramp reaches its full value (wave 100). */
export const DEEP_SPAN = 40;
/** From the wave after this (acts 8–10 on the first time through) the hot heats' crowds lean towards their shield
 *  (Guard) feet, more each wave to wave 100: the heat's lateGuard (src/data/heatEffects.ts). */
export const LATE_FROM = 70;

export const HEATS: Heat[] = [
  { id: 'mild', name: 'Mild', chilis: 1, desc: 'Slower, softer feet. Freshness off.' },
  { id: 'regular', name: 'Regular', chilis: 2, desc: 'The game as designed.' },
  { id: 'hot', name: 'Hot', chilis: 3, desc: 'Tougher, faster, more feet.' },
  { id: 'extrahot', name: 'Extra Hot', chilis: 4, desc: 'Bosses start with their extra phase.', unlockAfter: 'hot' },
  { id: 'inferno', name: 'Inferno', chilis: 5, desc: 'No Rebake. Freshness drains faster.', unlockAfter: 'extrahot' },
];

export const HEAT_BY_ID: Record<HeatId, Heat> = Object.fromEntries(HEATS.map((h) => [h.id, h])) as Record<HeatId, Heat>;

/** 0 = Mild … 4 = Inferno. */
export function heatRank(id: HeatId): number {
  return HEATS.findIndex((h) => h.id === id);
}

/** Heats on which boss and shiny peels can be earned. */
export const PEEL_HEATS = new Set(['hot', 'extrahot', 'inferno']);

/** A regular foot's chance to be a rare shiny (its shiny peel is a Hot-or-hotter prize: PEEL_HEATS). */
export const SHINY_FOOT_CHANCE = 1 / 300;
