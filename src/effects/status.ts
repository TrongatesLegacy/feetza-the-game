// Statuses, defined once: what each does to a foot, who is immune, and how a second one stacks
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
import { Trait } from './trait';

/** A value that's one thing plain and another enhanced (an amount, chance, rate or duration also grows with any other
 *  strength, read through atStrength; a count is read with pickEnh). */
export interface ByEnh<T> {
  plain: T;
  enhanced: T;
}
export const Enh = <T>(plain: T, enhanced: T): ByEnh<T> => ({ plain, enhanced });
export type MaybeEnh<T> = T | ByEnh<T>;
export const isEnh = <T>(v: MaybeEnh<T>): v is ByEnh<T> => typeof v === 'object' && v !== null && 'plain' in v;
export const pickEnh = <T>(v: MaybeEnh<T>, enhanced: boolean): T => (isEnh(v) ? (enhanced ? v.enhanced : v.plain) : (v as T));

// ——— strength ———
// A perk's strength (PizzaPerkKit.pk) is 1 plain and 1.5 enhanced, and more with what else makes it stronger: Mystery
// Meat's big perk, the Séance's copy, the Saffron Crown, Napoletana's and The Very First Slice's boost. A number its
// perk declares as `Enh(plain, enhanced)` grows with all of it, through atStrength: its plain or enhanced value × the
// strength beyond what enhancing gives (`beyond`: k ÷ 1 plain, ÷ 1.5 enhanced), so a plain or enhanced pizza with no
// other boost reads exactly its declared value. Only its amounts, chances, rates and durations grow (how: ByStrength);
// counts, once-a-run things and on/off rules never do (they're read with pickEnh), and a chance never passes 100%.
// A number declared without Enh doesn't grow with enhancing, so it doesn't grow with any strength: the perk's
// strength goes into its other numbers (its chance, its slow, its hit), which already read k.

/** What enhancing makes a perk's strength (1 plain). */
export const ENHANCED_STRENGTH = 1.5;

/** How a perk's number grows with its strength. */
export const ByStrength = {
  /** An amount, a duration or a size: × the strength. */
  Amount: 'amount',
  /** A chance or a share: × the strength, never past 100%. */
  Chance: 'chance',
  /** A damage multiplier (×2): its extra × the strength (×2 at 1.5 times the strength is ×2.5). */
  Mult: 'mult',
  /** A wait or a pace where less is stronger (a slice every 20 s, going stale at half the pace): ÷ the strength. */
  Pace: 'pace',
} as const;
export type ByStrengthId = (typeof ByStrength)[keyof typeof ByStrength];

/** A perk's strength beyond plain or enhanced: k ÷ 1 plain, ÷ 1.5 enhanced (1 for a pizza with nothing else). */
export const beyond = (k: number, enhanced: boolean): number => k / (enhanced ? ENHANCED_STRENGTH : 1);

/** A perk's number at its strength: its plain or enhanced value grown by x, the strength beyond that (`beyond`), as
 *  `how` says; `cap` (and a chance's 100%) is never passed. A number declared without Enh stays as it is. */
export function atStrength(v: MaybeEnh<number>, enhanced: boolean, x: number, how: ByStrengthId = ByStrength.Amount, cap = Infinity): number {
  const n = pickEnh(v, enhanced);
  if (x === 1 || !isEnh(v)) return n;
  switch (how) {
    case ByStrength.Amount:
      return Math.min(cap, n * x);
    case ByStrength.Chance:
      return Math.min(cap, 1, n * x);
    case ByStrength.Mult:
      return Math.min(cap, 1 + (n - 1) * x);
    case ByStrength.Pace:
      return n / x;
  }
}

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

/** Put a status on f. k: the perk's strength; x: its strength beyond plain or enhanced (its Enh seconds grow by it:
 *  atStrength); damage: your smack damage now. False when it didn't take (immune). */
export function applyStatus(st: StatusData, f: Foot, o: { k: number; x: number; enhanced: boolean; damage: number }): boolean {
  if (!f.alive) return false;
  const secs = (s: MaybeEnh<Seconds>) => atStrength(s, o.enhanced, o.x);
  switch (st.s) {
    case 'burn': {
      if (f.native(Trait.ImmuneBurn)) return false;
      const d = st.dps;
      const base = d.d === 'smack' ? o.damage * d.m : d.n;
      f.burnT = Math.max(f.burnT, secs(st.sec));
      f.burnDps = Math.max(f.burnDps, d.scaled ? base * o.k : base);
      return true;
    }
    case 'slow': {
      if (f.native(Trait.ImmuneSlow)) return false;
      const pct = st.scaled ? st.pct * o.k : st.pct;
      const sec = secs(st.sec);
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
      f.stun(secs(st.sec));
      return true;
    case 'freeze':
      f.stun(secs(st.sec), true);
      return true;
    case 'stone':
      if (!stoneable(f)) return false;
      f.stun(secs(st.sec));
      return true;
  }
}
