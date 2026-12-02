// Targets (docs/effects-plan.md, "Procs and peel abilities"): which feet, or which pizzas, an action works on. Every
// action names its target, and each trigger kind only takes the targets that make sense for it: the foot a moment is
// about is a target of that moment's own (Target.Killed only in an OnKill, Target.Stomper only in an OnStomp,
// Target.Smacked only in an OnSmack…), so one used anywhere else doesn't compile.
//
//   Action.Damage(Unit.Mult(2), Target.Front(3))                   the 3 feet closest to the pizzas
//   Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.Killed(Unit.Px(180)))   where the foot fell, and 180 px round
//   Action.Heal(Unit.Count(1), Target.WeakestPizza)
//
// Underneath, a foot target is plain data (`{ to: 'front', n: 3 }`); the moment it belongs to is a type only
// (FootTarget<'killed'>), carried by the actions that use it up to the trigger, which accepts only its own.

import type { Count, Px } from './units';

/** The moments a target can belong to: the foot the moment is about. */
export type Moment =
  /** OnKill: the foot defeated (where it fell). */
  | 'killed'
  /** OnSmack, OnCrit: the foot the smack landed on. */
  | 'smacked'
  /** OnStomp, Defend, Soften: the foot stomping. */
  | 'stomper'
  /** Every with .At(Pick…): the foot it picked. */
  | 'picked'
  /** Aura: each foot it holds for, frame by frame. */
  | 'aura'
  /** Inside Action.Area: each foot in the area in turn. */
  | 'each'
  /** Inside Action.Throw: the foot the prop struck. */
  | 'struck';

/** How a blast picks the feet it's centred on. */
export type BlastPick = 'random' | 'front' | 'toughest';

/** A foot target, as data. `hit`: the moment's own foot (`m` says which moment), and every foot within r of it. */
export type FootTargetData =
  | { to: 'all' }
  | { to: 'peel'; r: Px }
  | { to: 'hit'; m: Moment; r?: Px }
  | { to: 'random'; n: Count }
  | { to: 'front'; n: Count }
  | { to: 'toughest'; n: Count }
  | { to: 'pizzas'; r: Px }
  | { to: 'blast'; n: Count; r: Px; pick: BlastPick };

/** A foot target that belongs to moment M (never: any moment's). The moment is a type only. */
export type FootTarget<M extends Moment = never> = FootTargetData & { readonly __moment?: M };

/** A pizza target, as data. */
export type PizzaTargetData = { to: 'weakestPizza' } | { to: 'everyPizza' } | { to: 'neighbours' } | { to: 'stalestPizza' };
export type PizzaTarget = PizzaTargetData & { readonly __pizza?: true };
/** A pizza the shop's actions work on (src/effects/runActions.ts): a lost one, or one the player picks. Its own type,
 *  so no in-play action can take it. */
export type LostPizzaTarget = { to: 'lostPizza' } & { readonly __shop?: true };
export type ChosenPizzaTarget = { to: 'chosenPizza' } & { readonly __shop?: true };

const moment =
  <M extends Moment>(m: M) =>
  (r?: Px): FootTarget<M> =>
    r === undefined ? { to: 'hit', m } : { to: 'hit', m, r };

export const Target = {
  // ——— any moment ———
  /** Every foot on the field. */
  All: { to: 'all' } as FootTarget,
  /** Every foot within r of the peel. */
  NearPeel: (r: Px): FootTarget => ({ to: 'peel', r }),
  /** n random feet. */
  Random: (n: Count): FootTarget => ({ to: 'random', n }),
  /** The n feet closest to the pizzas. */
  Front: (n: Count): FootTarget => ({ to: 'front', n }),
  /** The n healthiest feet (bosses first). */
  Toughest: (n: Count): FootTarget => ({ to: 'toughest', n }),
  /** Every foot within r of any pizza. */
  NearPizzas: (r: Px): FootTarget => ({ to: 'pizzas', r }),
  /** Blasts: n random feet, and everything within r of each. */
  Blast: (n: Count, r: Px): FootTarget => ({ to: 'blast', n, r, pick: 'random' }),
  /** Blasts on the n feet closest to the pizzas. */
  BlastFront: (n: Count, r: Px): FootTarget => ({ to: 'blast', n, r, pick: 'front' }),
  /** Blasts on the n toughest feet. */
  BlastToughest: (n: Count, r: Px): FootTarget => ({ to: 'blast', n, r, pick: 'toughest' }),

  // ——— the moment's own foot (and, with a radius, the feet around it) ———
  /** OnKill: the foot defeated; with r, every foot within r of where it fell. */
  Killed: moment('killed'),
  /** OnSmack and OnCrit: the foot smacked; with r, it and every foot within r of it. */
  Smacked: moment('smacked'),
  /** OnStomp, Defend and Soften: the foot stomping; with r, it and the feet around it. */
  Stomper: moment('stomper'),
  /** Every with .At(Pick…): the foot it picked. */
  Picked: { to: 'hit', m: 'picked' } as FootTarget<'picked'>,
  /** Aura: each foot it holds for. */
  InAura: { to: 'hit', m: 'aura' } as FootTarget<'aura'>,
  /** Inside Action.Area: each foot in the area. */
  Each: { to: 'hit', m: 'each' } as FootTarget<'each'>,
  /** Inside Action.Throw's riders: the foot the prop struck. */
  Struck: { to: 'hit', m: 'struck' } as FootTarget<'struck'>,

  // ——— pizzas ———
  /** Your weakest pizza (the fewest slices for a heal; the fewest shields for a shield). */
  WeakestPizza: { to: 'weakestPizza' } as PizzaTarget,
  /** Every pizza on the table. */
  EveryPizza: { to: 'everyPizza' } as PizzaTarget,
  /** The firing pizza's neighbours. */
  Neighbours: { to: 'neighbours' } as PizzaTarget,
  /** Your stalest pizza (freshness). */
  StalestPizza: { to: 'stalestPizza' } as PizzaTarget,

  // ——— pizzas, in the shop ———
  /** A destroyed pizza (the first on the table). */
  LostPizza: { to: 'lostPizza' } as LostPizzaTarget,
  /** A pizza the player picks (the shop's picker opens first). */
  ChosenPizza: { to: 'chosenPizza' } as ChosenPizzaTarget,
} as const;

/** The moment's own foot (Target.Killed, Smacked, Stomper…), with no radius. */
export const isMomentFoot = (t: FootTargetData): boolean => t.to === 'hit' && !t.r;
