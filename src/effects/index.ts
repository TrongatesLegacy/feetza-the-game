// The effect vocabulary (docs/effects-plan.md): every kind under one name, and the registry the game runs them
// through. The game never switches on a kind: effects.apply(e, ctx) looks it up.
//
// Effect.Stat (numbers, through the modifier ledger) and the trigger kinds, which subscribe on a trigger bus in play
// (the perks' src/game/perkBus.ts, the peel's src/game/peelBus.ts): Effect.Every (a timer), OnKill, OnSmack, OnSwing,
// OnCrit, OnStomp, WaveStart, WaveClear…, Effect.Charged (a meter ability). Each takes its moment's fields, then one or
// more actions (src/effects/actions.ts); its options are chains (src/effects/trigger.ts).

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
} as const;

/** Any effect, as data. */
export type EffectData = ReturnType<(typeof Effect)[keyof typeof Effect]>;
export type EffectKindId = EffectData['kind'];
/** What an item declares: at least one effect (a topping, a pizza perk or a peel with none doesn't compile: step 4's
 *  guard, docs/effects-plan.md). */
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
