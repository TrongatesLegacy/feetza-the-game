// The peels' abilities and the topping procs on the peel's trigger bus (docs/effects-plan.md, "Procs and peel
// abilities"). An ability and a proc topping declare the same trigger kinds the perks use (Effect.Every, OnSmack,
// OnKill, OnStomp, WaveStart, Effect.Charged for a meter ability) with their actions; this adapter says how the peel's
// bus runs each, as the game always has:
//
// - the peel's own ability: a timed one on the peel's charged clock (Effect.PeelClock), a kill's rolled at the kill
//   and played a beat later (Action.Later), a wave's 0.6 s into the wave, a stomp's even when the stomper is down;
// - a topping's proc (and a peel's passive part, which runs as one): a timer that looks at the field once a frame
//   (Cond.Ready), a kill's roll a beat after the kill (.Delay), a wave's 0.7 s in, a stomp's even when it's down;
// - always-on stats are on the ledger's Peel phase (Run.buildLedger, from the core's Build.compute: src/core/build.ts).
//
// What an ability's actions show is the ability visuals' (src/game/abilityFx.ts), reacting to PeelFx events.

import { Action, ChargeFrom, Cond, Effect, Unit, type ChargeFromId, type EffectData } from '../effects';
import type { StatData } from '../effects/stat';
import type { LookData } from '../effects/looks';
import type { Ability, AbilityPart } from './abilities';

/** When an ability on a wave's start fires (after the banner), and a kill's (after the kill lands), in seconds. */
const WAVE_DELAY = Unit.Seconds(0.6);
const PROC_WAVE_DELAY = Unit.Seconds(0.7);
const KILL_DELAY = Unit.Seconds(0.04);

/** Every source of charge a timed ability's clock takes: time, the meter's top-ups, an event's slam prize, the
 *  meter's head start as a wave begins, Pizza Slots' slam. */
const CHARGE: ChargeFromId[] = [ChargeFrom.Time, ChargeFrom.Meter, ChargeFrom.Event, ChargeFrom.HeadStart, ChargeFrom.Slots];

/** The one-offs the peels' own perks do (the peel bus's host runs each: src/scenes/GameScene.ts). */
export const PeelCustom = {
  /** Zombie Outbreak: a landed smack may turn its foot into a friendly zombie (src/core/outbreak.ts). */
  ZombieTurn: 'zombieTurn',
  /** Zombie Outbreak: a kill may heal a slice. */
  ZombieHeal: 'zombieHeal',
} as const;
export type PeelCustomId = (typeof PeelCustom)[keyof typeof PeelCustom];

/** What the scene keeps that a peel's condition asks about (Cond.Flag). */
export const PeelFlag = {
  /** A wave is on (not over, not in the shop). */
  InWave: 'inWave',
} as const;
export type PeelFlagId = (typeof PeelFlag)[keyof typeof PeelFlag];

/** The options the peel's adapters set themselves (an item declaring one would be overwritten), and an Action.Later
 *  among an ability's own actions (the peel's runner plays the ability whole, so it would play once a part). */
const ADAPTED = ['when', 'fireIf', 'tickIf', 'at', 'reset', 'delay', 'nth', 'oncePerWave'] as const;
function checkAdapted(e: EffectData, who: string): void {
  if (!import.meta.env?.DEV) return;
  const set = ADAPTED.filter((k) => k in e && (e as unknown as Record<string, unknown>)[k] !== undefined);
  if (set.length) console.error(`[peels] ${who}'s ${e.kind} declares ${set.join(', ')}: the peel's bus sets its own (src/game/peelEffects.ts)`);
  if ('actions' in e && e.actions.some((a) => a.a === 'later')) console.error(`[peels] ${who}'s ${e.kind} has an Action.Later: the peel's runner plays its actions whole`);
}

/** The peel's own ability's trigger as the peel's bus runs it. */
function peelTrigger(e: EffectData): EffectData[] {
  checkAdapted(e, 'an ability');
  switch (e.kind) {
    case 'charged':
    case 'onSmack':
      return [e];
    case 'every':
      return [
        Effect.PeelClock(
          e.seconds,
          CHARGE,
          Cond.AnyFoot(Cond.Hittable),
          e.actions,
        ),
      ];
    case 'onKill':
      return [{ ...e, actions: [Action.Later(KILL_DELAY, ...(e.actions as [EffectActs, ...EffectActs[]]))], when: Cond.NotByAbility }];
    case 'onStomp':
      return [{ ...e, evenIfDown: true }];
    case 'waveStart':
      return [{ ...e, actions: [Action.Later(WAVE_DELAY, ...(e.actions as [EffectActs, ...EffectActs[]]))] }];
    // a hero with no button (the Incredible Bulk): his move, once a wave, when that many slices have gone, in a wave
    case 'onLosses':
      return [{ ...e, when: Cond.Flag(PeelFlag.InWave) }];
    default:
      return [];
  }
}
type EffectActs = Parameters<typeof Action.Later>[1];

/** A topping's proc (and a peel's passive part, which runs as one) as the peel's bus runs it. */
function procTrigger(e: EffectData): EffectData[] {
  checkAdapted(e, 'a proc');
  switch (e.kind) {
    case 'every':
      return [{ ...e, fireIf: Cond.Ready }];
    case 'onSmack':
      return [e];
    case 'onKill':
      return [{ ...e, when: Cond.NotByAbility, delay: KILL_DELAY }];
    case 'onStomp':
      return [{ ...e, evenIfDown: true }];
    case 'waveStart':
      return [{ ...e, actions: [Action.Later(PROC_WAVE_DELAY, ...(e.actions as [EffectActs, ...EffectActs[]]))] }];
    default:
      return [];
  }
}

/** Zombie Outbreak's moments (the Zombie Toes and every zombified foot peel): a landed smack may turn its foot, a kill
 *  may heal a slice. Its zombies' own lives (their bites and bursts, the wave's heal cap) are the outbreak's
 *  (src/core/outbreak.ts): links already going finish whatever the peel. */
const OUTBREAK: EffectData[] = [
  Effect.OnSmack(Action.Custom(PeelCustom.ZombieTurn)),
  Effect.OnKill(Action.Custom(PeelCustom.ZombieHeal)),
];

/** A peel's always-on stats (its ability's and its passive part's), for the ledger's Peel phase. */
export function peelStatEffects(a: Ability | null | undefined): StatData[] {
  return a?.stats ?? [];
}

/** A peel's effects by where they run on the peel's bus (src/game/peelBus.ts): its ability, its passive part (run as
 *  a proc, after the toppings' procs), Zombie Outbreak's moments (after both). */
export interface PeelParts {
  peel: EffectData[];
  also: EffectData[];
  outbreak: EffectData[];
}

const partTrigger = (p: AbilityPart | undefined, run: (e: EffectData) => EffectData[]) => (p?.effect ? run(p.effect) : []);

export function peelParts(a: Ability): PeelParts {
  return {
    peel: partTrigger(a.own, peelTrigger),
    also: partTrigger(a.also, procTrigger),
    outbreak: a.zombie ? OUTBREAK : [],
  };
}

/** A peel's ability as the game runs it: all of its parts (its always-on stats, which the ledger applies, beside the
 *  triggers the bus runs), in the order it declares them. */
export function abilityEffects(a: Ability): EffectData[] {
  const p = peelParts(a);
  return [...(a.own.stats ?? []), ...p.peel, ...p.also, ...(a.also?.stats ?? []), ...p.outbreak];
}

/** A topping proc as the bus runs it: its triggers (already at the topping's level). */
export function procEffects(list: readonly EffectData[]): EffectData[] {
  return list.flatMap(procTrigger);
}

/** A proc topping's look and triggers, as the scene keeps them. */
export interface ProcSource {
  effects: EffectData[];
  look: LookData;
}
