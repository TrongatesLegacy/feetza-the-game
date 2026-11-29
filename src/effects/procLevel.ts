// How a proc grows with its topping's level (docs/effects-plan.md, "Procs and peel abilities"): a proc topping is a
// topping whose effects are triggers, and each level past the first makes them hit harder, go off more often and last
// a little longer. Written once, by trigger and action kind:
//
// - a chance × (1 + 25% a level), at most 90%; a timer ÷ (1 + 20% a level);
// - a hit, a burn, a chain, a throw (its later hits and splash too) × (1 + 50% a level); a mark's extra × the same;
// - a slow × (1 + 20% a level), at most 80%; a stun or freeze lasts × (1 + 25% a level); tips × (1 + 50% a level);
// - a throw's riders grow as actions of their own.
//
// Rounded as the cards show them (two decimals for a size, one for seconds).

import type { ActionData } from './actions';
import type { EffectData } from './index';
import type { Chance, Mult, Percent, Seconds } from './units';

const r2 = (n: number) => +n.toFixed(2);
const r1 = (n: number) => +n.toFixed(1);

/** An action at a topping's level. */
export function levelAction(e: ActionData, lvl: number): ActionData {
  if (lvl <= 1) return e;
  const k = 1 + 0.5 * (lvl - 1);
  const more = 1 + 0.25 * (lvl - 1);
  switch (e.a) {
    case 'damage':
      return { ...e, hit: { ...e.hit, m: r2(e.hit.m * k) as Mult } };
    case 'burn':
      return e.dps.d === 'smack' ? { ...e, dps: { ...e.dps, m: r2(e.dps.m * k) as Mult } } : e;
    case 'chain':
      return { ...e, x: r2(e.x * k) as Mult };
    case 'mark':
      return { ...e, mult: r2(1 + (e.mult - 1) * k) as Mult };
    case 'slow':
      return { ...e, pct: Math.min(0.8, r2(e.pct * (1 + 0.2 * (lvl - 1)))) as Percent };
    case 'stun':
    case 'freeze':
      return { ...e, sec: r1((e.sec as number) * more) as Seconds };
    case 'tips':
      return e.pay.p === 'fixed' ? { ...e, pay: { ...e.pay, n: Math.round(e.pay.n * k) as typeof e.pay.n } } : e;
    case 'throw':
      return {
        ...e,
        x: r2(e.x * k),
        more: e.more?.map((m) => r2(m * k)),
        splash: e.splash === undefined ? undefined : r2(e.splash * k),
        on: e.on?.map((r) => levelAction(r, lvl)),
      };
    default:
      return e;
  }
}

/** A proc's trigger at its topping's level: its chance or its timer, and its actions. */
export function levelEffect(e: EffectData, lvl: number): EffectData {
  if (lvl <= 1 || !('actions' in e)) return e;
  const more = 1 + 0.25 * (lvl - 1);
  const actions = e.actions.map((a) => levelAction(a, lvl));
  if (e.kind === 'every') return { ...e, seconds: r1(e.seconds / (1 + 0.2 * (lvl - 1))) as Seconds, actions };
  if ((e.kind === 'onSmack' || e.kind === 'onKill') && e.chance !== undefined) return { ...e, chance: Math.min(0.9, r2(e.chance * more)) as Chance, actions };
  return { ...e, actions } as EffectData;
}
