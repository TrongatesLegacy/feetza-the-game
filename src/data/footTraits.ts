// The feet's traits, declared as effects (Effect.Trait, src/effects/trait.ts): each trait once, with its numbers. A
// foot type lists its traits by name (FootType.traits); footTraits(type) applies their effects with Source.Foot(id)
// into the type's trait book, which the core reads (FootState.has, FootState.trait). A number a trait acts on lives
// here, never in the core.

import { Effect, Phase, Trait, Unit, applyAll, type TraitBook, type TraitData, type TraitId, type TraitNums } from '../effects';
import { Source } from '../effects/source';
import type { FootType } from './feet';

/** Each trait's effect. */
export const TRAITS: { [T in TraitId]: TraitData<T> } = {
  dodge: Effect.Trait(
    Trait.Dodge,
    { chance: Unit.Chance(35) },
  ),
  feint: Effect.Trait(
    Trait.Feint,
    {},
  ),
  stink: Effect.Trait(
    Trait.Stink,
    { rate: Unit.Rate(0.22) },
  ),
  phase: Effect.Trait(
    Trait.Phase,
    { cycle: Unit.Seconds(2.6), bossCycle: Unit.Seconds(3.2), out: Unit.Seconds(0.9) },
  ),
  revive: Effect.Trait(
    Trait.Revive,
    {},
  ),
  burst: Effect.Trait(
    Trait.Burst,
    { cycle: Unit.Seconds(1.1), burst: Unit.Seconds(0.3), fast: Unit.Mult(3.4), coast: Unit.Mult(0.15) },
  ),
  zigzag: Effect.Trait(
    Trait.Zigzag,
    { weave: Unit.Px(70), laned: Unit.Px(45) },
  ),
  flee: Effect.Trait(
    Trait.Flee,
    { hover: Unit.Seconds(0.4), after: Unit.Seconds(7) },
  ),
  immuneSlow: Effect.Trait(
    Trait.ImmuneSlow,
    {},
  ),
  immuneBurn: Effect.Trait(
    Trait.ImmuneBurn,
    {},
  ),
  swarm: Effect.Trait(
    Trait.Swarm,
    { group: Unit.Count(3) },
  ),
  flutter: Effect.Trait(
    Trait.Flutter,
    { recover: Unit.Amount(2400) },
  ),
  wide: Effect.Trait(
    Trait.Wide,
    {},
  ),
  split: Effect.Trait(
    Trait.Split,
    { babies: Unit.Count(2) },
  ),
  teleport: Effect.Trait(
    Trait.Teleport,
    { rate: Unit.Rate(0.8), after: Unit.Percent(60) },
  ),
  heavy: Effect.Trait(
    Trait.Heavy,
    { knock: Unit.Mult(0.35) },
  ),
  floaty: Effect.Trait(
    Trait.Floaty,
    { knock: Unit.Mult(1.8), recover: Unit.Amount(420) },
  ),
  glossy: Effect.Trait(
    Trait.Glossy,
    {},
  ),
  soggy: Effect.Trait(
    Trait.Soggy,
    {},
  ),
  rush: Effect.Trait(
    Trait.Rush,
    { hover: Unit.Seconds(0.12) },
  ),
  enrage: Effect.Trait(
    Trait.Enrage,
    { below: Unit.Percent(50) },
  ),
  crack: Effect.Trait(
    Trait.Crack,
    { strips: Unit.Count(1) },
  ),
  pierce: Effect.Trait(
    Trait.Pierce,
    {},
  ),
  parry: Effect.Trait(
    Trait.Parry,
    {},
  ),
  cheer: Effect.Trait(
    Trait.Cheer,
    { reach: Unit.Px(450), speed: Unit.Percent(20) },
  ),
  double: Effect.Trait(
    Trait.Double,
    { after: Unit.Seconds(0.32) },
  ),
  regen: Effect.Trait(
    Trait.Regen,
    { rate: Unit.Percent(4), boss: Unit.Percent(1) },
  ),
  switch: Effect.Trait(
    Trait.Switch,
    { at: Unit.Percent(40) },
  ),
  clumsy: Effect.Trait(
    Trait.Clumsy,
    { rate: Unit.Rate(0.35) },
  ),
  woolly: Effect.Trait(
    Trait.Woolly,
    { soak: Unit.Amount(15) },
  ),
  tender: Effect.Trait(
    Trait.Tender,
    {},
  ),
  scorch: Effect.Trait(
    Trait.Scorch,
    { after: Unit.Seconds(2) },
  ),
  tiny: Effect.Trait(
    Trait.Tiny,
    {},
  ),
  invisible: Effect.Trait(
    Trait.Invisible,
    { reveal: Unit.Seconds(1.2) },
  ),
  magnet: Effect.Trait(
    Trait.Magnet,
    { reach: Unit.Px(520), pull: Unit.Px(70) },
  ),
  hop: Effect.Trait(
    Trait.Hop,
    { at: Unit.Percent(50) },
  ),
  guard: Effect.Trait(
    Trait.Guard,
    {},
  ),
  bulk: Effect.Trait(
    Trait.Bulk,
    { every: Unit.Seconds(1.5), most: Unit.Count(6) },
  ),
  thief: Effect.Trait(
    Trait.Thief,
    { share: Unit.Percent(10), least: Unit.Amount(5) },
  ),
  spoil: Effect.Trait(
    Trait.Spoil,
    { fresh: Unit.Amount(2) },
  ),
  tag: Effect.Trait(
    Trait.Tag,
    {},
  ),
  pinch: Effect.Trait(
    Trait.Pinch,
    { stun: Unit.Seconds(0.5) },
  ),
  bury: Effect.Trait(
    Trait.Bury,
    { until: Unit.Percent(90) },
  ),
  medic: Effect.Trait(
    Trait.Medic,
    { rate: Unit.Rate(2), reach: Unit.Px(320), heal: Unit.Percent(6) },
  ),
  sticky: Effect.Trait(
    Trait.Sticky,
    { slow: Unit.Seconds(1.4) },
  ),
  roll: Effect.Trait(
    Trait.Roll,
    { sway: Unit.Px(70) },
  ),
  antigrav: Effect.Trait(
    Trait.Antigrav,
    { at: Unit.Percent(55), rate: Unit.Rate(0.9) },
  ),
  crusty: Effect.Trait(
    Trait.Crusty,
    {},
  ),
  mimic: Effect.Trait(
    Trait.Mimic,
    {},
  ),
  insulated: Effect.Trait(
    Trait.Insulated,
    {},
  ),
};

/** A foot type's effects: its traits'. */
export function footEffects(type: FootType): TraitData[] {
  return type.traits.map((t) => TRAITS[t] as TraitData);
}

const books = new WeakMap<FootType, TraitBook>();

/** A foot type's trait book: its traits' effects applied with Source.Foot(id) (worked out once a type). */
export function footTraits(type: FootType): TraitBook {
  let book = books.get(type);
  if (book) return book;
  book = new Map();
  applyAll(footEffects(type), { traits: { book }, source: Source.Foot(type.id), phase: Phase.Build });
  books.set(type, book);
  return book;
}

/** Does a foot type have the trait (its own, as declared)? */
export function typeHas(type: FootType, t: TraitId): boolean {
  return footTraits(type).has(t);
}

/** A trait's numbers, as declared (the same for every foot with it). */
export function traitNums<T extends TraitId>(t: T): TraitNums[T] {
  return TRAITS[t].n;
}
