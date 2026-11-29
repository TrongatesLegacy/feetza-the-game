// Type checks (never imported: `tsc --noEmit`, part of `npm run check`, compiles it). Each trigger kind takes only its
// own moment's targets, and a trigger always does something: every `@ts-expect-error` line below must fail to
// compile, or tsc fails on the unused directive (docs/effects-plan.md, "Procs and peel abilities"). The wrong ones stay
// on one line each, so each directive covers its whole call.
/* eslint-disable effects/effect-args-per-line */

import { Action, Area, Cond, Effect, Flight, Hit, Prop, Target, Unit } from './index';

export const ok = [
  Effect.OnKill(
    Unit.Chance(20),
    Action.Damage(Unit.Mult(1), Target.Killed(Unit.Px(150))),
  ),
  Effect.OnSmack(
    Unit.Chance(25),
    Action.Chain(Unit.Mult(1.2), Unit.Count(3), Target.Smacked()),
  ),
  Effect.OnStomp(Action.Knock(Unit.Amount(1000), Target.Stomper())),
  Effect.Every(
    Unit.Seconds(6),
    Action.Throw(Prop.Anchovy, Flight.Straight, Unit.Mult(1.5), Target.Front(Unit.Count(1)), Action.Stun(Unit.Seconds(1), Target.Struck)),
  ),
  Effect.OnSmack(
    Unit.Chance(10),
    Action.Area(Area.Column(Unit.Px(120), Cond.Hittable), Action.Damage(Hit.Plain(Unit.Mult(1)), Target.Each)),
  ),
];

export const wrong = [
  // @ts-expect-error a killed foot is OnKill's: not a smack's
  Effect.OnSmack(Action.Damage(Unit.Mult(1), Target.Killed())),
  // @ts-expect-error the stomper is OnStomp's: not a timer's
  Effect.Every(Unit.Seconds(5), Action.Stun(Unit.Seconds(1), Target.Stomper())),
  // @ts-expect-error the smacked foot is OnSmack's: not a kill's
  Effect.OnKill(Unit.Chance(10), Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.Smacked(Unit.Px(100)))),
  // @ts-expect-error each foot in an area is the area's: not a wave's
  Effect.WaveStart(Action.Slow(Unit.Percent(30), Unit.Seconds(2), Target.Each)),
  // @ts-expect-error the foot a prop struck is its riders': not a trigger's
  Effect.OnKill(Action.Stun(Unit.Seconds(1), Target.Struck)),
  // @ts-expect-error a trigger does something: at least one action
  Effect.OnStomp(),
  // @ts-expect-error a bare number has no unit
  Effect.Every(5, Action.Damage(Unit.Mult(1), Target.All)),
];
