// Five heat levels. Regular is the game as designed; harder heats pay more Golden Crusts.

export type HeatId = 'mild' | 'regular' | 'hot' | 'extrahot' | 'inferno';

export interface Heat {
  id: HeatId;
  name: string;
  chilis: number;
  desc: string;
  hp: number;
  speed: number;
  count: number;
  tips: number;
  crusts: number;
  /** Main bosses have this many phases (mini-bosses one fewer). */
  bossPhases: number;
  /** Freshness drain multiplier (0 = Freshness off). */
  freshness: number;
  rebake: boolean;
  /** Topping damage that hits by itself is scaled by this, so a run still needs smacking: timed procs, orbiting
   *  cutters, the drone, auras, burns, traps, throws. A peel's own ability (timed, on-hit or charged), hero passives and
   *  the Peel Slam aren't. */
  autoDmg: number;
  /** Momentum: automatic damage (the same sources autoDmg scales) also runs on the player's smacking. See MomentumHeat. */
  momentum: MomentumHeat;
  /** Which heat must be beaten (wave 30, HEAT_UNLOCK_WAVE) to unlock this one. */
  unlockAfter?: HeatId;
  /** Wave crowd: how the foot count, crowding and pace grow through a run at this heat. */
  crowd: Crowd;
}

/** Momentum (src/game/momentum.ts): a hidden 0..1 per run. Automatic damage is multiplied by
 *  `floor + (1 − floor) × momentum` on top of autoDmg, so a stacked build can't clear waves on its own while the player
 *  stops smacking. An active player holds it at full easily:
 *  - a smack that connects (with a foot, a boss's prop or a wave event's target) adds MOMENTUM.smackGain: one brings it
 *    most of the way back, two fill it; pressing the Peel Slam or a charged ability fills it (an ability that fires by
 *    itself when charged doesn't: kills by automatic damage charge the meter too);
 *  - after each one it holds for `grace` seconds before it drains at all, then falls from full to its floor over
 *    `drain` seconds;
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

/** Momentum's shared tuning (the balance sim can override these and each heat's MomentumHeat: SimOpts.momentum). */
export const MOMENTUM = {
  /** Added by each smack that connects (0..1): one brings it most of the way back, two fill it. */
  smackGain: 0.6,
  /** Added by pressing the Peel Slam or a charged ability (1 = full). */
  slamGain: 1,
  /** The one-off tip shows the first time it falls below this (with automatic damage worth mentioning). */
  tipBelow: 0.35,
};

/** How busy waves get. Mild and Regular grow slower and stop sooner, so a Mild run is hard to lose. */
export interface Crowd {
  /** Feet added to the wave per wave (before the heat's count multiplier). */
  perWave: number;
  /** Most feet a wave can have (endless loops raise it). */
  countCap: number;
  /** Most regular feet on screen at once, before lanes limit it further. */
  aliveCap: number;
  /** Shortest gap between spawns (seconds). */
  intervalFloor: number;
  /** Top speed growth across a run (before the heat's speed multiplier). */
  speedCap: number;
  /** Highest elite chance. */
  eliteCap: number;
  /** Hover-time multiplier before a foot dives (longer = more time to react). */
  hoverMul: number;
  /** First wave in which hovering feet hop to another free lane (0 = never). */
  laneSwitchWave: number;
  /** Past DEEP_FROM (the old journey's end) the crowd caps keep growing, up to ×(1 + deepGrowth) by wave 100. */
  deepGrowth: number;
  /** Foot health added per wave past DEEP_FROM (before the heat's hp multiplier; 0.06 a wave before it). */
  deepHp: number;
}

/** Waves past this on the first time through (acts 7–10) keep climbing gently, so wave 100 on Mild stays very winnable. */
export const DEEP_FROM = 60;
/** Waves over which the deep ramp reaches its full value (wave 100). */
export const DEEP_SPAN = 40;

const GENTLE: Crowd = { perWave: 1.1, countCap: 40, aliveCap: 6, intervalFloor: 0.8, speedCap: 1.4, eliteCap: 0.1, hoverMul: 1.35, laneSwitchWave: 0, deepGrowth: 0.2, deepHp: 0.1 };
// (Regular's deep health ramp is 0.04 a wave, was 0.05: Act 9's tougher feet already made waves 81–90 the wall)
const STEADY: Crowd = { perWave: 1.6, countCap: 60, aliveCap: 9, intervalFloor: 0.5, speedCap: 1.65, eliteCap: 0.2, hoverMul: 1.15, laneSwitchWave: 20, deepGrowth: 0.35, deepHp: 0.04 };
// lanes cap how many feet are on screen, so the hotter heats get their pressure from tempo instead
const FULL: Crowd = { perWave: 2.1, countCap: 999, aliveCap: 12, intervalFloor: 0.32, speedCap: 1.85, eliteCap: 0.3, hoverMul: 0.95, laneSwitchWave: 10, deepGrowth: 0.5, deepHp: 0.06 };
const FULLER: Crowd = { ...FULL, hoverMul: 0.85, laneSwitchWave: 6 };
const FULLEST: Crowd = { ...FULL, hoverMul: 0.75, laneSwitchWave: 4 };

export const HEATS: Heat[] = [
  { id: 'mild', autoDmg: 0.35, momentum: { floor: 0.15, drain: 6, grace: 2.5 }, name: 'Mild', chilis: 1, desc: 'Slower, softer feet. Freshness off.', hp: 0.7, speed: 0.85, count: 0.8, tips: 1.2, crusts: 0.5, bossPhases: 2, freshness: 0, rebake: true, crowd: GENTLE },
  { id: 'regular', autoDmg: 0.5, momentum: { floor: 0.12, drain: 4, grace: 2 }, name: 'Regular', chilis: 2, desc: 'The game as designed.', hp: 1, speed: 1, count: 1, tips: 1, crusts: 1, bossPhases: 3, freshness: 1, rebake: true, crowd: STEADY },
  { id: 'hot', autoDmg: 0.65, momentum: { floor: 0.1, drain: 3, grace: 1.75 }, name: 'Hot', chilis: 3, desc: 'Tougher, faster, more feet.', hp: 1.3, speed: 1.1, count: 1.15, tips: 0.9, crusts: 1.5, bossPhases: 3, freshness: 1, rebake: true, crowd: FULL },
  { id: 'extrahot', autoDmg: 0.7, momentum: { floor: 0.08, drain: 2.5, grace: 1.5 }, name: 'Extra Hot', chilis: 4, desc: 'Bosses start with their extra phase.', hp: 1.7, speed: 1.2, count: 1.3, tips: 0.8, crusts: 2, bossPhases: 4, freshness: 1, rebake: true, unlockAfter: 'hot', crowd: FULLER },
  { id: 'inferno', autoDmg: 0.7, momentum: { floor: 0.08, drain: 2, grace: 1.5 }, name: 'Inferno', chilis: 5, desc: 'No Rebake. Freshness drains faster.', hp: 2.2, speed: 1.3, count: 1.45, tips: 0.7, crusts: 3, bossPhases: 4, freshness: 1.5, rebake: false, unlockAfter: 'extrahot', crowd: FULLEST },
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
