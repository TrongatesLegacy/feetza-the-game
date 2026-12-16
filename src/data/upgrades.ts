// The toppings' type, prices and helpers (in-run roguelike upgrades). Each topping stacks up to `maxLevel` levels and
// declares its effects; its card text is generated from them (src/game/cardText.ts). The toppings themselves are in
// src/content/toppings/ by role, listed in the game's order by the registry (src/content/toppingData.ts: UPGRADES,
// UPGRADE_BY_ID); their builders (Topping, KitTopping…) are in src/data/toppingDefs.ts.

import { effects, isAutoTrick, type DealRuleId, type EffectData, type Effects, type LookData, type RunActData, type TrickId } from '../effects';
import { RARITY_DEFS, Rarity } from './rarity';
import { priceClimb, waveGrowth } from './prices';
import { isTradeoff } from '../game/cardText';

export { Rarity, RARITY_DEFS } from './rarity';
export { CONSUMABLE_COOLDOWN, Needs, NeedsMeter, OnPick, UPGRADE_KIND_DEFS, UpgradeKind } from './itemKinds';
import { Needs, NeedsMeter, OnPick, UpgradeKind } from './itemKinds';
import { baseStatsFromDefs } from '../effects/stats';

export interface Stats {
  damage: number;
  critChance: number;
  critMult: number;
  radius: number;
  knockback: number;
  burnDps: number;
  slowPct: number;
  chainChance: number;
  chainCount: number;
  chainDmg: number;
  cutters: number;
  cutterDmg: number;
  garlicDps: number;
  shields: number;
  regenPerWave: number;
  coinMult: number;
  comboBonus: number;
  scoreMult: number;
  stunChance: number;
  superGain: number;
  doubleChance: number;
  shrugChance: number;
  execute: number;
  oliveRate: number;
  oliveDmg: number;
  explodeDmg: number;
  speedMult: number;
  traps: number;
  luck: number;
  freeRerolls: number;
  stompBurn: number;
  goldenTouch: number;
  freezeSlam: boolean;
  angel: number;
  coinsPerWave: number;
  slowAbove: number; // pesto
  healWeakest: number;
  regenAll: number;
  superStart: number;
  /** Extra freshness for every pizza (Fridge Magnet). */
  freshBonus: number;
  /** Freshness every pizza loses each wave on top of the heat's own (Sacrifice). */
  freshLoss: number;
  splashDmg: number;
  bigHurt: number;
  bossDmg: number;
  tenthCrit: boolean;
  quickTips: number;
  counterDiscount: number;
  extraConsumable: number;
  crustBonus: number;
  slamStun: boolean;
  miniWeak: number;
  stunVuln: number;
  freeTopping: boolean;
  /** One topping card free in every shop (The Proprietor's Deed). */
  freeItem: boolean;
  /** Feet health multiplier (trade-off toppings). */
  footHp: number;
  /** Chance a stomp takes an extra slice (trade-off toppings). */
  stompExtra: number;
  // ——— the event, shop and scene toppings' (src/content/toppings/events.ts, shop.ts…) ———
  /** Wave event chance: base rate × this (event toppings add to it; capped at 100%). */
  eventMult: number;
  eventAlways: boolean;
  /** Events per (non-boss) wave when one happens: Grand Parade makes it 2. */
  eventCount: number;
  noEvents: boolean;
  noGolden: boolean;
  /** Extra share of tips from wave events. */
  eventTips: number;
  /** Seconds flyers stay on screen longer. */
  flyerSec: number;
  flyerBias: boolean;
  seagullCrust: number;
  /** Smacks fewer a pizza box chest takes to open. */
  chestLess: number;
  /** Mimic chance multiplier. */
  mimicMult: number;
  eventRetry: boolean;
  /** Event drop chance: × (1 + dropAdd) × dropMult. */
  dropAdd: number;
  dropMult: number;
  /** Beating a mimic: drop chance multiplier (0: the usual). */
  mimicDrop: number;
  shinyMult: number;
  /** Golden Crusts each shiny foot pays. */
  shinyCrusts: number;
  /** Hero sightings (read by the sighting event): chance multiplier, a guaranteed one every n waves (0: none), smacks to catch (0: the usual). */
  sightingMult: number;
  sightingEvery: number;
  sightingHits: number;
  /** Extra share of end-of-run Golden Crusts. */
  endCrustMult: number;
  /** Topping discount (stacks additively, capped at 60% in the shop; negative is a surcharge). */
  shopDiscount: number;
  /** Extra discount on one-use toppings. */
  consumableDiscount: number;
  /** Topping cards added to (or taken from) every shop. */
  cardDelta: number;
  /** Exclusive Menu: topping cards each shop's first deal makes Epic or Legendary (not a reroll's). */
  guaranteedEpic: number;
  /** Exclusive Menu (LV2+): off the guaranteed card's price (with the shop's other discounts, up to 60%). */
  exclusiveDiscount: number;
  /** Tips off every reroll, and its multiplier. */
  rerollLess: number;
  rerollMult: number;
  /** Share off Golden Menu crust prices. */
  goldenDiscount: number;
  /** Selling (src/game/sellPrice.ts): sell bonuses, added to the heat's rate (heatSell), and the most a sale can pay,
   *  as a multiple of what you paid (1; The Appraiser's 1.25). */
  sellRate: number;
  sellCap: number;
  /** Pawn Shop: toppings (and pizzas) more each shop can sell. */
  sellExtra: number;
  /** A peel's (Slice Strike's successor): Pizza al Taglio sells at full price, whatever the heat. */
  taglioSell: boolean;
  /** Counter pizzas price multiplier (surcharges). */
  counterMult: number;
  /** Levels added to every topping that levels up (Infinite Oven). */
  capBonus: number;
  // ——— the heat's numbers (src/data/heatEffects.ts; the core reads them by heatStats(id)) ———
  /** Foot health multiplier (bosses' too). */
  heatHp: number;
  /** Foot speed multiplier. */
  heatSpeed: number;
  /** Feet a wave multiplier (and a boss's summons). */
  heatCount: number;
  /** Tips multiplier. */
  heatTips: number;
  /** Golden Crusts multiplier. */
  heatCrusts: number;
  /** The share of what you paid a sale pays, before slices and freshness (75%; 50% from Hot up): sell bonuses
   *  (sellRate) add to it. */
  heatSell: number;
  /** Topping damage that hits by itself is scaled by this, so a run still needs smacking: timed procs, orbiting
   *  cutters, the drone, auras, burns, traps, throws. A peel's own ability (timed, on-hit or charged), hero passives and
   *  the Peel Slam aren't. */
  autoDmg: number;
  /** Main bosses have this many phases (mini-bosses one fewer). */
  bossPhases: number;
  /** Freshness drain multiplier (0 = Freshness off). */
  freshDrain: number;
  /** No Rebake in the shop. */
  noRebake: boolean;
  /** Momentum (src/game/momentum.ts): what automatic damage falls to when idle (0..1 of its full strength), the
   *  seconds to drain from full to it once the grace runs out, and the seconds it holds after each landed smack. */
  momentumFloor: number;
  momentumDrain: number;
  momentumGrace: number;
  /** The wave crowd (src/game/Run.ts planWave): feet added to the wave per wave (before heatCount), the most feet a wave
   *  can have (endless loops raise it), the most regular feet on screen at once (before lanes limit it), the shortest
   *  gap between spawns (seconds), the top speed growth across a run (before heatSpeed), the highest elite chance, the
   *  hover-time multiplier before a foot dives (longer = more time to react), the first wave in which hovering feet hop
   *  to another free lane (0 = never), how much the crowd caps keep growing past DEEP_FROM (up to ×(1 + deepGrowth) by
   *  wave 100), the foot health added per wave past DEEP_FROM (before heatHp; 0.06 a wave before it), how much
   *  more often shield (Guard) feet come per wave past LATE_GUARD_FROM (the first time through), and the seconds
   *  between a boss's summons (its minion, src/data/stages.ts BOSS_MINION). */
  crowdPerWave: number;
  crowdCap: number;
  aliveCap: number;
  spawnGap: number;
  speedCap: number;
  eliteCap: number;
  hoverMul: number;
  laneSwitchWave: number;
  deepGrowth: number;
  deepHp: number;
  lateGuard: number;
  summonGap: number;
  // ——— the place's (src/data/placeEffects.ts; the core reads them by placeStats(id)) ———
  /** A Greek god peel's ability and damage on its home ground (×(1 + homeGround)). */
  homeGround: number;
  /** The share of wave events that are Charybdis. */
  charybdis: number;
}

/** A fresh run's stats: every stat definition's base (src/effects/stats.ts). */
export function baseStats(): Stats {
  return baseStatsFromDefs();
}

/** What the scene tells the shop about the run, for toppings that only make sense sometimes. */
export interface OfferEnv {
  /** Unlocked peels other than the one in use. */
  otherPeels: number;
  /** Something throws: the peel's ability or a topping you own. */
  throws: boolean;
}

/** A side of a card written by hand: a string, or a function of the level and what the effects say there (`auto`;
 *  `autoAt(l)` is the generated text at another level). */
export type TextLine<A> = string | ((lvl: number, auto: A, autoAt: (lvl: number) => CardText) => A);

/** A card's text (src/game/cardText.ts): the upside, and the downside (the red line), or null. */
export interface CardText {
  up: string;
  down: string | null;
}

/** Card text written by hand, for what the effects can't say, or say worse (src/game/cardText.ts). Anything not
 *  overridden is generated from the effects. A dev check (cardTextAudit) makes sure every number in hand-written text
 *  is one the effects give, so the text can't drift from what the topping does. */
export interface TextOverride {
  up?: TextLine<string>;
  down?: TextLine<string | null>;
  /** Numbers in the hand-written text that the scene owns, not the effects (Mousetraps' 100 damage): the audit lets
   *  these through, and only these. */
  scene?: number[];
}

export interface Upgrade {
  id: string;
  name: string;
  icon: string;
  rarity: Rarity;
  /** How many times it can be taken (1: once). */
  maxLevel: number;
  /** What it changes, applied once for each level owned (1..owned): its Effect.Stat numbers go through the modifier
   *  ledger (src/effects/ledger.ts); the scene's own toppings declare their trick (Effect.Trick); a proc topping's are
   *  triggers (Effect.Every, OnSmack, OnKill, OnStomp, WaveStart, with their actions), run on the peel's bus like the
   *  peel's ability. At least one, always: a topping that declares nothing doesn't compile. The card text is
   *  generated from them (src/game/cardText.ts). */
  effects: Effects;
  /** What its actions show (a proc's): its colour and style (src/effects/looks.ts). */
  look?: LookData;
  /** Card text written by hand (the scene's own toppings, and flavour the effects can't give). */
  text?: TextOverride;
  /** Called once when picked (immediate effects). */
  /** Pick toppings: choose one of 3 random toppings of this rarity, free. */
  pick?: Rarity;
  /** Only offered while this holds (Peel Roulette needs 3 other peels, Head Chef something that throws). */
  offerIf?: (env: OfferEnv) => boolean;
  /** Only offered while wave events can happen (not after Do Not Disturb and friends). */
  needsEvents?: boolean;
  needsMeter?: NeedsMeter;
  /** What else it needs to be offered (the Peel Slam, freshness). */
  needs?: readonly Needs[];
  /** Permanent when left out. */
  kind?: UpgradeKind;
  /** One-time cost when bought: pizzas on the table lose this much freshness (never below 1). */
  freshNow?: number;
  /** One-time cost when bought: pizzas on the table lose this many slices (never below 1). */
  slicesNow?: number;
  /** A Legendary topping's act (the Saffron Crown's): only offered once its act's boss is beaten on Hot or hotter, as
   *  a Pizzeria Legendary's gate (legendToppingGate, src/game/legendary.ts). */
  act?: number;
  /** A Late Menu topping (src/data/prices.ts LATE_MENU_FROM): only dealt from that wave on, one in every shop then. */
  lateMenu?: boolean;
}

/** The trigger kinds a topping's proc can be (it runs on the peel's bus: src/game/peelEffects.ts). */
const PROC_KINDS = new Set<EffectData['kind']>(['every', 'onSmack', 'onKill', 'onStomp', 'waveStart']);

/** A proc topping's proc: its triggers and its look, if it has any (a topping whose effects are triggers). */
export function procOf(u: Upgrade): { effects: EffectData[]; look: LookData } | undefined {
  const list = (u.effects ?? []).filter((e) => PROC_KINDS.has(e.kind));
  return list.length ? { effects: list, look: u.look ?? {} } : undefined;
}

/** A topping's one-off actions when it's bought (its Effect.Bought: Sacrifice's cut), in order. */
export function boughtOf(u: Upgrade): RunActData[] {
  return (u.effects ?? []).flatMap((e) => (e.kind === 'bought' ? e.does : []));
}

/** What happens the moment a topping is picked (Effect.OnPick), if anything. */
export function onPickOf(u: Upgrade): OnPick | undefined {
  for (const e of u.effects ?? []) if (e.kind === 'onPick') return e.pick;
  return undefined;
}

/** A topping's level cap with `bonus` more levels (Infinite Oven's Stat.CapBonus): only a topping that levels up is
 *  lifted, and only into levels its effects do something at (a level adds nothing when none of its effects applies
 *  there: Exclusive Menu's LV5 and LV6). */
export function liftedMax(u: Upgrade, bonus: number): number {
  if (u.maxLevel <= 1 || kindOf(u) !== UpgradeKind.Permanent) return u.maxLevel;
  let top = u.maxLevel;
  while (top < u.maxLevel + bonus && (u.effects ?? []).some((e) => effects.doesAt(e, top + 1))) top++;
  return top;
}

/** Does this topping declare a deal rule (Effect.Deal)? */
export function hasDeal(u: Upgrade, r: DealRuleId): boolean {
  return (u.effects ?? []).some((e) => e.kind === 'deal' && e.rule === r);
}

/** Does this topping turn on a scene trick (Effect.Trick)? */
export function hasTrick(u: Upgrade, t: TrickId): boolean {
  return (u.effects ?? []).some((e) => e.kind === 'trick' && e.trick === t);
}

/** Price of the next level: the rarity's base + its price a wave (RARITY_DEFS), times the climb (src/data/prices.ts),
 * +35% for every level already owned (so stacking one upgrade gets expensive and tips spread across the run);
 * consumables are 30% cheaper, and trade-offs (a card with a downside) 20%. */
export function upgradePrice(u: Upgrade, wave: number, owned = 0): number {
  // tips per wave roughly triple from wave 10 to wave 30, so prices climb faster then (×1.07 at 10, ×1.6 at 30, ×2.07
  // at 40); after wave 40 tips a wave barely grow, so the climb eases back and the per-wave part slows
  const r = RARITY_DEFS[u.rarity];
  const base = (r.price + waveGrowth(wave, r.perWave, r.latePerWave)) * priceClimb(wave) * (1 + 0.35 * owned);
  // consumables are one-use; trade-offs pay part of their price in the downside
  const k = (kindOf(u) === UpgradeKind.Consumable ? 0.7 : 1) * (isTradeoff(u) ? 0.8 : 1);
  return Math.round((base * k) / 5) * 5;
}

export function kindOf(u: Upgrade): UpgradeKind {
  return u.kind ?? UpgradeKind.Permanent;
}


/** Topping tricks whose own damage is automatic: every trick that hits through the kit's damage() or effects()
 *  (src/core/toppingKit.ts; the scene marks those auto). Keep in step when a trick learns to hit. */
/** Stats that hit on their own. */
const AUTO_STATS = new Set<keyof Stats>(['cutters', 'cutterDmg', 'oliveRate', 'oliveDmg', 'garlicDps', 'burnDps', 'traps', 'stompBurn']);

/** Toppings whose damage is automatic (it hits without a smack, so momentum cools it when the player stops smacking,
 *  src/game/momentum.ts): a topping proc, orbiting cutters, olives, garlic, burns, traps, burning stompers, the drone… */
export function isAutoTopping(u: Upgrade): boolean {
  // (a proc, or a scene trick that hits by itself: TRICK_DEFS auto)
  if (procOf(u) || (u.effects ?? []).some((e) => e.kind === 'trick' && isAutoTrick(e.trick))) return true;
  // (what its first level does: an EachLevelUp-only effect, Op.Nothing first, doesn't count)
  return (u.effects ?? []).some((e) => e.kind === 'stat' && e.op.op !== 'none' && AUTO_STATS.has(e.stat));
}

/** The line Your Toppings adds under an automatic topping. */
export const AUTO_TOPPING_NOTE = '🔥 Runs hot while you keep smacking; stop and it cools off.';

