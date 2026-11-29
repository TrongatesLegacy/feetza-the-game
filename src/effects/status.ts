// Statuses, defined once (docs/effects-plan.md): what each does to a foot, who is immune, and how a second one stacks
// with what's already on it. The perks' status actions put them on (Action.Burn, Slow, Stun, Freeze, Stone on the
// perks' runner: src/effects/actions.ts); nothing else there writes a foot's burn, slow or stun.
//
//   Action.Burn(Dps.Smack(Unit.Mult(1)), Unit.Seconds(3), Target.Stomper())    Hot Honey: your smack damage a second, 3 s
//   Action.Slow(Unit.Percent(40), Unit.Seconds(3), Target.Stomper())           Sticky: 40% slower (× the perk's strength)
//   Action.Stun(Enh(Unit.Seconds(0.3), Unit.Seconds(0.5)), Target.Stomper())   Fondue: 0.3 s (enhanced 0.5)
//
// The rules written once:
// - Burn: immuneBurn feet never burn; a burn keeps the longer time and the hotter fire of the two.
// - Slow: immuneSlow feet never slow. Stack.Refresh (Sticky, Hot Honey) restarts the time and keeps the stronger
//   slow; Stack.Strongest (a dance beat, a snowball, a song) only takes when nothing stronger is on, so it never
//   strengthens (or shortens) a slow already there: a boss's own slow is never made worse. Stack.Untouched (Brain
//   Freeze's chill on a boss) only takes on a foot with no slow or freeze on it at all.
// - Stun and Freeze: the longer stun stands (Foot.stun); insulated boots shrug off a freeze.
// - Stone: a stun that only takes on an ordinary foot. Bosses, mini-bosses (their Ghost echoes and twins too) and
//   feet a fight moves by hand (puppets, free feet) are never turned to stone: their fights' scripts stand.

import type { FootState as Foot } from '../core/foot';
import type { FootState } from '../core/foot';
import type { Mult, Percent, Seconds } from './units';

/** A value that's one thing plain and another enhanced (not scaled by strength). */
export interface ByEnh<T> {
  plain: T;
  enhanced: T;
}
export const Enh = <T>(plain: T, enhanced: T): ByEnh<T> => ({ plain, enhanced });
export type MaybeEnh<T> = T | ByEnh<T>;
export const pickEnh = <T>(v: MaybeEnh<T>, enhanced: boolean): T => (typeof v === 'object' && v !== null && 'plain' in v ? (enhanced ? v.enhanced : v.plain) : (v as T));

/** How hot a burn is: your smack damage times m (and the perk's strength), or a flat number a second. */
export type DpsData = { d: 'smack'; m: Mult; scaled: boolean } | { d: 'flat'; n: number; scaled: boolean };
export const Dps = {
  /** Smack damage × m a second, × the perk's strength. */
  Smack: (m: Mult): DpsData => ({ d: 'smack', m, scaled: true }),
  /** n a second, × the perk's strength. */
  Flat: (n: number): DpsData => ({ d: 'flat', n, scaled: true }),
  /** n a second, whatever the strength. */
  Fixed: (n: number): DpsData => ({ d: 'flat', n, scaled: false }),
  /** Smack damage × m a second, whatever the strength. */
  Plain: (m: Mult): DpsData => ({ d: 'smack', m, scaled: false }),
} as const;

export const SlowStack = {
  /** Restart its time and keep the stronger slow. */
  Refresh: 'refresh',
  /** Take only when nothing stronger is on (never strengthen a slow already there). */
  Strongest: 'strongest',
  /** Take only on a foot with no slow (or freeze) on it at all: a slow already there is never touched, stronger or
   *  weaker (Brain Freeze's chill on a boss: its own slows stand as they are). */
  Untouched: 'untouched',
} as const;
export type SlowStackId = (typeof SlowStack)[keyof typeof SlowStack];

export type StatusData =
  | { s: 'burn'; sec: MaybeEnh<Seconds>; dps: DpsData }
  | { s: 'slow'; sec: MaybeEnh<Seconds>; pct: Percent; scaled: boolean; stack: SlowStackId }
  | { s: 'stun'; sec: MaybeEnh<Seconds> }
  | { s: 'freeze'; sec: MaybeEnh<Seconds> }
  | { s: 'stone'; sec: MaybeEnh<Seconds> };


/** An ordinary foot: never a boss or mini-boss (their Ghost echoes and twins too), nor a foot a fight moves by hand
 *  (a puppet, a free foot). What only takes on these (turned to stone, Brain Freeze's freeze) asks this. */
export const ordinaryFoot = (f: FootState): boolean => f.alive && !f.isBossLike && !f.puppet && !f.brain.free;
/** Can a foot be turned to stone? Only an ordinary one. */
export const stoneable = ordinaryFoot;

/** Mark a foot (Action.Mark on the peel's runner, the heroes' marks): it takes `mult` damage until `now + sec` (on the
 *  game clock); a stronger mark already on it keeps its number, and the time starts again. */
export function markFoot(f: FootState, mult: number, sec: number, now: number): void {
  f.markMult = Math.max(f.markUntil > now ? f.markMult : 1, mult);
  f.markUntil = now + sec;
}

/** A pizza's mark (Action.Mark on the perks' runner: Midnight Slice's, held on every foot each frame its aura holds),
 *  kept apart from the peel's so neither cuts the other's time short: a foot takes its strongest mark (markOf). Each
 *  frame sets it afresh (the table's strength already sums every pizza granting it), so a copy going stale lowers it
 *  at once. (A second pizza that holds marks would want a slot of its own.) */
export function holdMark(f: FootState, mult: number, sec: number, now: number): void {
  f.heldMark = mult;
  f.heldUntil = now + sec;
}

/** The mark a foot takes damage by now: its strongest (the peel's, a hero's or a pizza's). Marks don't multiply each
 *  other: Midnight Slice's ×1.5 on a foot a peel marked ×2 leaves it ×2. Nothing is immune: a mark is only the
 *  damage it takes. */
export function markOf(f: FootState, now: number): number {
  return Math.max(f.markUntil > now ? f.markMult : 1, f.heldUntil > now ? f.heldMark : 1);
}

/** Put a status on f. k: the perk's strength; damage: your smack damage now. False when it didn't take (immune). */
export function applyStatus(st: StatusData, f: Foot, o: { k: number; enhanced: boolean; damage: number }): boolean {
  if (!f.alive) return false;
  switch (st.s) {
    case 'burn': {
      if (f.type.traits.includes('immuneBurn')) return false;
      const d = st.dps;
      const base = d.d === 'smack' ? o.damage * d.m : d.n;
      f.burnT = Math.max(f.burnT, pickEnh(st.sec, o.enhanced));
      f.burnDps = Math.max(f.burnDps, d.scaled ? base * o.k : base);
      return true;
    }
    case 'slow': {
      if (f.type.traits.includes('immuneSlow')) return false;
      const pct = st.scaled ? st.pct * o.k : st.pct;
      const sec = pickEnh(st.sec, o.enhanced);
      if (st.stack === SlowStack.Refresh) {
        f.slowT = sec;
        f.slowPct = Math.max(f.slowPct, pct);
        return true;
      }
      if (st.stack === SlowStack.Untouched) {
        if ((f.slowT > 0 && f.slowPct > 0) || (f.stunT > 0 && f.frozen)) return false;
        f.slowPct = pct;
        f.slowT = sec;
        return true;
      }
      if (f.slowT <= 0 || f.slowPct <= pct) {
        f.slowPct = pct;
        f.slowT = Math.max(f.slowT, sec);
      }
      return true;
    }
    case 'stun':
      f.stun(pickEnh(st.sec, o.enhanced));
      return true;
    case 'freeze':
      f.stun(pickEnh(st.sec, o.enhanced), true);
      return true;
    case 'stone':
      if (!stoneable(f)) return false;
      f.stun(pickEnh(st.sec, o.enhanced));
      return true;
  }
}
