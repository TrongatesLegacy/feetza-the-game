// The effect vocabulary: every kind under one name, and the registry the game runs them
// through. The game never switches on a kind: effects.apply(e, ctx) looks it up.
//
// A foot's traits are effects too (Effect.Trait, src/effects/trait.ts: declared in src/data/footTraits.ts, applied to
// its type with Source.Foot(id), read by the core by the trait's typed name).
//
// So are a heat's numbers and what a place changes about play: Effect.Stat on their own stats (Section.Heat,
// Section.Place in src/effects/stats.ts), declared in src/data/heatEffects.ts and placeEffects.ts. They go into the
// run's ledger with Source.Heat(id) and Source.Place(id) (STATS shows them), and the core reads them by heatStats(id)
// and placeStats(id): the heat's or the place's effects alone, through a ledger of their own. No item declares them.
//
// Effect.Stat (numbers, through the modifier ledger) and the trigger kinds, which subscribe on a trigger bus in play
// (the perks' src/game/perkBus.ts, the peel's src/game/peelBus.ts): Effect.Every (a timer), OnKill, OnSmack, OnSwing,
// OnCrit, OnStomp, WaveStart, WaveClear…, Effect.Charged (a meter ability). Each takes its moment's fields, then one or
// more actions (src/effects/actions.ts); its options are chains (src/effects/trigger.ts).
//
// The rules every declaration keeps (the lint rules in tools/eslint/ and the types hold most of them):
// - Items declare effects; they never write code that pokes at the game. Every number goes through the ledger
//   (base, adds, multipliers, caps, in a fixed order, never the order things were bought); a stat is defined once in
//   src/effects/stats.ts with its stacking, cap, section and words, so it gets its STATS tile and card text by being
//   defined.
// - Every number carries its unit (Unit.Chance is a roll, Unit.Percent a size); no arithmetic in a declaration: a
//   named maker (Unit.Every, Unit.scale, Unit.plus…); no loose strings where a typed name exists; one effect per line.
// - A new kind is written once, in its own file, with its maker and its KindSpec (src/effects/kind.ts: apply,
//   describe, scale, tags), and listed here.
// - Effects never draw: looks are the item's `look` (src/effects/looks.ts), from the named palette (colours.ts).
// - The off-switch is the bus's: a pizza grants its perk only while it isn't eaten, stale, frozen or possessed
//   (grantsPerk). Nothing checks those itself; a trigger that outlives its pizza declares why (.Outlives).
// - Order is part of the rules: triggers on a moment run in the order they're listed (a pizza's in
//   src/data/perkOrder.ts), and gameplay draws (ctx.roll, rng.play) land where they are. Looks draw from crand().
// - Words: every kind's describe() is player-ready card text; npm run golden checks hand-written text against it.
// - Stomp shields have levers so a peel's never pile up (Action.Shield(…).Cap(n) a pizza each wave, .Bare, .EveryNth(n):
//   src/effects/actions.ts ShieldData, their bookkeeping src/effects/shieldLevers.ts); a peel's how-to is at the top of
//   src/game/abilities.ts.

import { EveryEffect } from './every';
import type { EffectCtx, KindSpec } from './kind';
import type { TagId } from './tags';
import type { Words } from './actionWords';
import { OnCritEffect } from './onCrit';
import { OnKillEffect } from './onKill';
import { OnSmackEffect } from './onSmack';
import { OnStompEffect } from './onStomp';
import { OnSwingEffect } from './onSwing';
import { StatEffect } from './stat';
import { WaveClearEffect } from './waveClear';
import { WaveStartEffect } from './waveStart';
import { DefendEffect } from './defend';
import { SoftenEffect } from './soften';
import { FrameStartEffect } from './frameStart';
import { AuraEffect } from './aura';
import { EachFrameEffect } from './eachFrame';
import { WaveOpenEffect } from './waveOpen';
import { OnPlacedEffect } from './onPlaced';
import { OnEnhancedEffect } from './onEnhanced';
import { OnDestroyedEffect } from './onDestroyed';
import { OnLostEffect } from './onLost';
import { PerHitEffect } from './perHit';
import { WaveCloseEffect } from './waveClose';
import { TrickEffect } from './trick';
import { ShopPriceEffect } from './shopPrice';
import { DealEffect } from './deal';
import { OnPickEffect } from './onPick';
import { ChargedEffect } from './charged';
import { PeelClockEffect } from './peelClock';
import { OnLossesEffect } from './onLosses';
import { RuleEffect } from './rule';
import { SetupEffect } from './setup';
import { RunStartEffect } from './runStart';
import { BoughtEffect } from './bought';
import { TraitEffect } from './trait';

export const Effect = {
  Stat: StatEffect,
  Every: EveryEffect,
  OnKill: OnKillEffect,
  OnSmack: OnSmackEffect,
  OnSwing: OnSwingEffect,
  OnCrit: OnCritEffect,
  OnStomp: OnStompEffect,
  WaveStart: WaveStartEffect,
  WaveClear: WaveClearEffect,
  Defend: DefendEffect,
  Soften: SoftenEffect,
  FrameStart: FrameStartEffect,
  Aura: AuraEffect,
  EachFrame: EachFrameEffect,
  WaveOpen: WaveOpenEffect,
  OnPlaced: OnPlacedEffect,
  OnEnhanced: OnEnhancedEffect,
  OnDestroyed: OnDestroyedEffect,
  OnLost: OnLostEffect,
  PerHit: PerHitEffect,
  WaveClose: WaveCloseEffect,
  Trick: TrickEffect,
  ShopPrice: ShopPriceEffect,
  Deal: DealEffect,
  OnPick: OnPickEffect,
  Charged: ChargedEffect,
  PeelClock: PeelClockEffect,
  OnLosses: OnLossesEffect,
  Rule: RuleEffect,
  Setup: SetupEffect,
  RunStart: RunStartEffect,
  Bought: BoughtEffect,
  Trait: TraitEffect,
} as const;

/** Any effect, as data. */
export type EffectData = ReturnType<(typeof Effect)[keyof typeof Effect]>;
export type EffectKindId = EffectData['kind'];
/** What an item declares: at least one effect (a topping, a pizza perk or a peel with none doesn't compile). */
export type Effects = readonly [EffectData, ...EffectData[]];

// every kind's behaviour, by its tag (a kind missing here, or missing a method, doesn't compile)
const KINDS: { [E in EffectData as E['kind']]: KindSpec<E> } = {
  stat: StatEffect.spec,
  every: EveryEffect.spec,
  onKill: OnKillEffect.spec,
  onSmack: OnSmackEffect.spec,
  onSwing: OnSwingEffect.spec,
  onCrit: OnCritEffect.spec,
  onStomp: OnStompEffect.spec,
  waveStart: WaveStartEffect.spec,
  waveClear: WaveClearEffect.spec,
  defend: DefendEffect.spec,
  soften: SoftenEffect.spec,
  frameStart: FrameStartEffect.spec,
  aura: AuraEffect.spec,
  eachFrame: EachFrameEffect.spec,
  waveOpen: WaveOpenEffect.spec,
  onPlaced: OnPlacedEffect.spec,
  onEnhanced: OnEnhancedEffect.spec,
  onDestroyed: OnDestroyedEffect.spec,
  onLost: OnLostEffect.spec,
  perHit: PerHitEffect.spec,
  waveClose: WaveCloseEffect.spec,
  trick: TrickEffect.spec,
  shopPrice: ShopPriceEffect.spec,
  deal: DealEffect.spec,
  onPick: OnPickEffect.spec,
  charged: ChargedEffect.spec,
  peelClock: PeelClockEffect.spec,
  onLosses: OnLossesEffect.spec,
  rule: RuleEffect.spec,
  setup: SetupEffect.spec,
  runStart: RunStartEffect.spec,
  bought: BoughtEffect.spec,
  trait: TraitEffect.spec,
};

const spec = <E extends EffectData>(e: E) => KINDS[e.kind as E['kind']] as unknown as KindSpec<E>;

export const effects = {
  apply: (e: EffectData, ctx: EffectCtx): void => spec(e).apply(e, ctx),
  describe: (e: EffectData, words?: Words): string => spec(e).describe(e, words),
  scale: <E extends EffectData>(e: E, k: number): E => spec(e).scale(e, k),
  tags: (e: EffectData): TagId[] => spec(e).tags(e),
  /** Its card text is written by hand (KindSpec.quiet). */
  quiet: (e: EffectData): boolean => !!spec(e).quiet,
  /** Does it do anything at this level (KindSpec.doesAt)? */
  doesAt: (e: EffectData, level: number): boolean => spec(e).doesAt?.(e, level) ?? true,
};

/** Apply a list of effects from one source, once for each level (a topping at LV3 applies them for 1, 2 and 3). */
export function applyAll(list: readonly EffectData[], ctx: Omit<EffectCtx, 'level'>, levels = 1): void {
  const c: EffectCtx = { ...ctx, level: 1, levels };
  for (let l = 1; l <= levels; l++) {
    c.level = l;
    for (const e of list) effects.apply(e, c);
  }
}

export { Op } from './stat';
export { Stat, STAT_DEFS, Section, Stack, Better } from './stats';
export { Unit, UnitKind } from './units';
export { When } from './when';
export { GameEvent, Answer, type EventData, type GameEventId } from './events';
export { Guard } from './defend';
export { Trick, TRICK_DEFS, isAutoTrick, type TrickId } from './trick';
export { Price, type PriceId } from './shopPrice';
export { DealRule, type DealRuleId } from './deal';
export { HitStat, Grow, type HitQuery, type HitStatId } from './perHit';
export { Cond, type CondData } from './cond';
export { Enh, Dps, SlowStack } from './status';
export { Action, Pay, At, Ally, Hit, Area, type ActionData, type ActionHost, type Act, type Acts, type Fire } from './actions';
export { Target, type FootTarget, type PizzaTarget, type Moment } from './targets';
export { Setup, SETUP_DEFS, setupAdds, type SetupId } from './setup';
export { RunAction, Guarantee, type RunActData, type StartAct } from './runActions';
export { boughtWords } from './bought';
export type { RunWordsCtx } from './runActions';
export { Prop, Flight, THROW_PROPS, type ThrowProp } from './props';
export { Colour, type ColourName } from './colours';
export { LookStyle, type LookData, type Vfx } from './looks';
export { Meter, type MeterId } from './charged';
export type { Words } from './actionWords';
export { Scope, Nth, Outlives, grantsPerk, type OutlivesId, type PlayCtx, type Grant } from './trigger';
export { Pick, Reset } from './every';
export { ChargeFrom, chargedKey, type ChargeFromId } from './peelClock';
export { Rule, RuleBy, RULE_DEFS, type RuleId, type RuleData } from './rule';
export { Tag, TriggerKind, type TagId, type TriggerKindId } from './tags';
export { Ledger, Phase, Grows } from './ledger';
export { Trait, TRAIT_DEFS, traitWords, type TraitId, type TraitData, type TraitNums, type TraitBook } from './trait';
