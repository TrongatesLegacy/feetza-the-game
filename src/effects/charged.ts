// Effect.Charged: a meter ability (docs/effects-plan.md, "Procs and peel abilities"). The peel's meter fills (with
// smacks, kills, the toppings that charge it); full, the ability is pressed (Meter.Press: Space, the controller's slam
// button, a tap on the meter) or goes off by itself (Meter.Auto). `.Speed(Unit.Mult(1.1))`: its meter fills that much
// faster than the Peel Slam's.
//
//   Effect.Charged(
//     Meter.Press,
//     Action.Damage(Unit.Mult(6), Target.All).Knock(Unit.Amount(600)),
//     Action.Stun(Unit.Seconds(2), Target.All),
//   ).Speed(Unit.Mult(1.1))
//
// The scene's meter sends the moment (GameEvent.Slam, PeelBus); the actions run on the peel's runner.

import type { Acts } from './actions';
import { describeActs, type Words } from './actionWords';
import { Cond } from './cond';
import { GameEvent } from './events';
import { effectKind } from './kind';
import { withField } from './chain';
import { chained, fireTrigger, TRIGGER_MODS, triggerTags, type TriggerData, type TriggerMods } from './trigger';
import { TriggerKind } from './tags';
import type { Mult } from './units';

export const Meter = {
  /** Pressed when the meter is full. */
  Press: 'press',
  /** Goes off by itself when the meter fills. */
  Auto: 'auto',
} as const;
export type MeterId = (typeof Meter)[keyof typeof Meter];

export interface ChargedMods {
  /** How fast its meter fills (1: the Peel Slam's). */
  Speed(m: Mult): this;
}

export interface ChargedData extends TriggerData {
  readonly kind: 'charged';
  meter: MeterId;
  speed?: Mult;
}

const MODS = Object.assign(Object.create(TRIGGER_MODS) as TriggerMods, {
  Speed(m: Mult) {
    return withField(this, 'speed', m);
  },
} satisfies ChargedMods) as ChargedMods & TriggerMods;

const make = (meter: MeterId, ...actions: Acts): ChargedData & ChargedMods & TriggerMods => chained({ kind: 'charged', meter, actions: [...actions] } as ChargedData, MODS);

export const ChargedEffect = effectKind('charged', make, {
  apply(e, ctx) {
    const play = ctx.play;
    if (!play) return;
    // (an automatic one only goes off by itself; a pressed one on any slam)
    const full: TriggerData = e.meter === Meter.Auto ? { ...e, when: e.when ? Cond.All(Cond.AutoSlam, e.when) : Cond.AutoSlam } : e;
    play.on(GameEvent.Slam, (ev) => void fireTrigger(full, play, ev), e.scope);
  },
  describe: (e, words: Words = 'card') => `${e.meter === Meter.Auto ? 'Fires by itself when the meter fills' : '{slam} when the meter is full'}: ${describeActs(e.actions, words)}`,
  scale: (e) => e,
  tags: (e) => triggerTags(TriggerKind.Charged, e),
});
