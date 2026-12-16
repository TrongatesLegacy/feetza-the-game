// What an item is, worked out from what it declares: the role a topping or a
// pizza files under, and so the file it's declared in (src/content/toppings/<role>.ts, src/content/pizzas/<role>.ts;
// a Legendary pizza by its act instead, src/content/pizzas/legendaries/act<n>.ts). The roles follow the STATS tab's
// sections (a stat's `section`, src/effects/stats.ts), plus the real families: the shop, wave events, trade-offs, and
// the pizzas that borrow other pizzas' perks.
//
// An item's role is read from its effects, never written on it:
// - a stat effect files under its stat's section (STAT_ROLE), or its family when the stat bends the shop or the wave
//   events (STAT_FAMILY);
// - a scene trick, a rule, a per-hit number, a one-off (Custom), an ally and a moment-of-picking each have a role
//   here (TRICK_ROLE, RULE_ROLE, HIT_ROLE, CUSTOM_ROLE, ALLY_ROLE, ONPICK_ROLE), null for one that says nothing about
//   what the item is (a pizza lighting up, a prop's tidy-up), so the item's other effects decide;
// - a proc or a trigger by what it does: a hit or a burn is an automatic attack, a slow, stun or shove crowd control,
//   tips economy, a heal sustain, meter the peel; a stomp defence is sustain whatever it does.
// Of the roles its upside effects give (in the order it declares them), a family wins (the shop, events, the
// borrowers); then a topping whose card has a downside is a trade-off; otherwise the first.
//
// `npm run golden` checks every item sits in its role's file (src/devItemRoles.ts). A new trick, rule or per-hit
// number doesn't compile without its role here; a new one-off (Custom) the first effect of an ordinary pizza needs
// one too, or the check says its pizza has no role.

import type { ActionData } from '../effects/actions';
import type { EffectData } from '../effects';
import type { HitStatId } from '../effects/perHit';
import type { RuleId } from '../effects/rule';
import type { TrickId } from '../effects/trick';
import { STAT_DEFS, type SectionId, type StatKey } from '../effects/stats';
import { statPhrase } from '../effects/words';
import { isTradeoff } from '../game/cardText';
import type { CustomId } from './perkVocab';
import type { OnPick } from './itemKinds';
import type { PizzaDef } from './pizzaDefs';
import { Rarity } from './rarity';
import { procOf, type Upgrade } from './upgrades';

/** The roles, each a file: src/content/toppings/<role>.ts and src/content/pizzas/<role>.ts. */
export const Role = {
  Damage: 'damage',
  Auto: 'auto',
  Control: 'control',
  Economy: 'economy',
  Sustain: 'sustain',
  Peel: 'peel',
  Shop: 'shop',
  Events: 'events',
  Tradeoffs: 'tradeoffs',
  /** Pizzas whose perk is other pizzas' (Echo Slice, Arcobaleno, Mystery Meat, Kitchen Sink, Quattro Stagioni,
   *  Napoletana). */
  Borrowers: 'borrowers',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

/** The families: an item with an upside in one files there, whatever else it does. */
const FAMILIES: readonly Role[] = [Role.Shop, Role.Events, Role.Borrowers];

/** A STATS section's role. */
const SECTION_ROLE: Record<SectionId, Role> = {
  damage: Role.Damage,
  auto: Role.Auto,
  cc: Role.Control,
  eco: Role.Economy,
  sustain: Role.Sustain,
  peel: Role.Peel,
  // (the heat's and the place's numbers: no item declares them, the effects audit sees to it)
  heat: Role.Tradeoffs,
  place: Role.Tradeoffs,
};

/** The Economy section's stats that bend the shop or the wave events (their own families). */
const STAT_FAMILY: Partial<Record<StatKey, Role>> = {
  shopDiscount: Role.Shop,
  consumableDiscount: Role.Shop,
  counterDiscount: Role.Shop,
  counterMult: Role.Shop,
  rerollLess: Role.Shop,
  rerollMult: Role.Shop,
  freeRerolls: Role.Shop,
  cardDelta: Role.Shop,
  guaranteedEpic: Role.Shop,
  exclusiveDiscount: Role.Shop,
  extraConsumable: Role.Shop,
  goldenDiscount: Role.Shop,
  sellRate: Role.Shop,
  sellCap: Role.Shop,
  sellExtra: Role.Shop,
  taglioSell: Role.Shop,
  freeTopping: Role.Shop,
  freeItem: Role.Shop,
  eventMult: Role.Events,
  eventAlways: Role.Events,
  eventCount: Role.Events,
  noEvents: Role.Events,
  eventTips: Role.Events,
  eventRetry: Role.Events,
  flyerSec: Role.Events,
  flyerBias: Role.Events,
  seagullCrust: Role.Events,
  chestLess: Role.Events,
  mimicMult: Role.Events,
  mimicDrop: Role.Events,
  dropAdd: Role.Events,
  dropMult: Role.Events,
  shinyMult: Role.Events,
  shinyCrusts: Role.Events,
  sightingMult: Role.Events,
  sightingEvery: Role.Events,
  sightingHits: Role.Events,
};

/** A stat's role: its family, or its STATS section's. */
export const statRole = (k: StatKey): Role => STAT_FAMILY[k] ?? SECTION_ROLE[STAT_DEFS[k].section];

/** Each scene trick's role (an automatic one, TRICK_DEFS auto, is Role.Auto). */
export const TRICK_ROLE: Record<TrickId, Role> = {
  pizzaStone: Role.Sustain,
  midnightSnack: Role.Damage,
  deliveryRush: Role.Economy,
  tipInterest: Role.Economy,
  tiedLaces: Role.Auto,
  sixthSense: Role.Damage,
  doorbell: Role.Damage,
  coldFeet: Role.Control,
  ovenMitts: Role.Peel,
  napkinNinja: Role.Auto,
  doubleCheese: Role.Sustain,
  foldOver: Role.Damage,
  woodFired: Role.Auto,
  mozzWeb: Role.Control,
  echoChamber: Role.Damage,
  lastSlice: Role.Damage,
  headChef: Role.Auto,
  garlicDip: Role.Economy,
  crustCrumbs: Role.Economy,
  spareNapkin: Role.Sustain,
  pizzaParty: Role.Sustain,
  secondOven: Role.Sustain,
  partyPopper: Role.Control,
  rainbowRoad: Role.Events,
  doughSpinner: Role.Peel,
  pizzaDrone: Role.Auto,
  crustArmour: Role.Sustain,
  areaSmack: Role.Damage,
  leftovers: Role.Sustain,
  lastDough: Role.Sustain,
  guardianAngel: Role.Sustain,
};

/** What picking a topping does, by role (Arm: the trick it arms decides). */
export const ONPICK_ROLE: Record<OnPick, Role | null> = {
  healAll2: Role.Sustain,
  extraPizza: Role.Sustain,
  fridge: Role.Sustain,
  arm: null,
  pick: Role.Shop,
  roulette: Role.Peel,
  crispy: Role.Sustain,
  bogo: Role.Shop,
  // (the Saffron Crown: one pizza's perk stronger, whatever it does; filed with the damage Legendaries)
  crown: Role.Damage,
};

/** Each pizza rule's role (null: it says nothing of what the pizza is, a pizza lighting up). */
export const RULE_ROLE: Record<RuleId, Role | null> = {
  extraShields: Role.Sustain,
  shieldGlow: null,
  guard: Role.Sustain,
  thickCrust: Role.Sustain,
  sturdy: Role.Sustain,
  immune: Role.Sustain,
  fireproof: Role.Sustain,
  moreSlices: Role.Sustain,
  fewerSlices: Role.Sustain,
  enhanceSlices: Role.Sustain,
  regen: Role.Sustain,
  bossRegrow: Role.Sustain,
  neverStale: Role.Sustain,
  bossFreshen: Role.Sustain,
  preserve: Role.Sustain,
  staleHeal: Role.Sustain,
  rise: Role.Sustain,
  refund: Role.Shop,
  seasons: Role.Borrowers,
  slowAbove: Role.Control,
  aura: Role.Auto,
  hoverAura: Role.Auto,
  // (as the toppings' Stompers burn, a Sustain stat)
  stompBurn: Role.Sustain,
  hauntedFire: null,
  markFirst: Role.Damage,
  disarm: Role.Control,
  bounceTop: Role.Control,
  stunnedDmg: Role.Damage,
  regrowGlow: null,
  weakestGlow: null,
  freeEvery: Role.Shop,
  tenthCrit: Role.Damage,
  slamStun: Role.Control,
  crustEarner: Role.Economy,
  boost: Role.Borrowers,
  echo: Role.Borrowers,
  borrow: Role.Borrowers,
  mystery: Role.Borrowers,
  sink: Role.Borrowers,
  worlds: Role.Borrowers,
  seance: Role.Borrowers,
};

/** Each per-hit number's role. */
export const HIT_ROLE: Record<HitStatId, Role> = {
  damage: Role.Damage,
  waveDamage: Role.Damage,
  tips: Role.Economy,
  score: Role.Economy,
  knock: Role.Control,
  extraDouble: Role.Damage,
  shinyRate: Role.Events,
  eventRate: Role.Events,
  eventDrops: Role.Events,
  goldenPrice: Role.Shop,
};

/** The kit's one-offs that say what an ordinary pizza is (the Legendaries file by act, so theirs need none). One left
 *  out says nothing: a prop's tick or tidy-up, a quip. */
export const CUSTOM_ROLE: Partial<Record<CustomId, Role>> = {
  meteor: Role.Auto,
  steamVents: Role.Control,
  comet: Role.Auto,
  sirenSong: Role.Control,
  pieSplat: Role.Control,
  embers: Role.Auto,
  fleece: Role.Economy,
  spreadFire: Role.Auto,
  sagaVerse: Role.Damage,
  killRush: Role.Damage,
  meatball: Role.Auto,
  inkSpray: Role.Control,
  snowball: Role.Control,
  whirlpool: Role.Control,
  tripleBite: Role.Damage,
  quake: Role.Damage,
  lose: Role.Control,
  frostFire: Role.Control,
  forgeStrike: Role.Damage,
  chest: Role.Economy,
  slip: Role.Sustain,
  shellShut: Role.Sustain,
  stone: Role.Sustain,
  ghostGuard: Role.Sustain,
  sandWall: Role.Sustain,
  halfStomp: Role.Sustain,
  pestoSlow: Role.Control,
  chorizoFlare: Role.Auto,
  timeStopSet: Role.Control,
  timeStopArrive: Role.Control,
  timeStopHold: Role.Control,
  phaseHeal: Role.Sustain,
  bossShield: Role.Sustain,
  rainbowShift: Role.Borrowers,
  mysteryReveal: Role.Borrowers,
  sinkWave: Role.Borrowers,
  sandUp: Role.Sustain,
  bridgeUp: Role.Damage,
  centuryStart: Role.Sustain,
  erupt: Role.Auto,
  olympian: Role.Sustain,
  fenrirHowl: Role.Control,
  untouchable: Role.Sustain,
  harpyTick: Role.Control,
  coilTick: Role.Control,
  gorgonTick: Role.Control,
  sootTick: Role.Control,
  ringsTick: Role.Auto,
  nonnaSecret: Role.Sustain,
};

/** Each ally's role. */
const ALLY_ROLE: Record<string, Role> = { friendlyGhost: Role.Sustain, risenDough: Role.Auto };

/** What an action does, by role (null: nothing that says, a look). */
export function actionRole(a: ActionData): Role | null {
  switch (a.a) {
    case 'damage':
    case 'burn':
      return Role.Auto;
    case 'slow':
    case 'stun':
    case 'freeze':
    case 'stone':
    case 'knock':
      return Role.Control;
    case 'tips':
    case 'crust':
      return Role.Economy;
    case 'reroll':
      return Role.Shop;
    case 'heal':
      return Role.Sustain;
    case 'meter':
      return Role.Peel;
    case 'summon':
      return ALLY_ROLE[a.ally] ?? null;
    case 'custom':
      return CUSTOM_ROLE[a.id as CustomId] ?? null;
    case 'area':
    case 'later':
    case 'otherwise':
      return firstRole(a.acts);
    default:
      return procAction(a);
  }
}

/** A trigger's actions by role, as a pizza's read: the first that says. */
const firstRole = (list: readonly ActionData[]): Role | null => list.map(actionRole).find((r) => r !== null) ?? null;

/** One of a proc's (or a peel's) actions by role. */
function procAction(e: ActionData): Role | null {
  switch (e.a) {
    case 'damage':
    case 'burn':
    case 'chain':
    case 'execute':
    case 'throw':
      return Role.Auto;
    case 'slow':
    case 'stun':
    case 'freeze':
    case 'knock':
    case 'mark':
      return Role.Control;
    case 'tips':
      return Role.Economy;
    case 'heal':
    case 'shield':
    case 'freshen':
      return Role.Sustain;
    default:
      return null;
  }
}

/** A proc's actions, by role: anything that hits makes it an automatic attack. */
function procRole(fx: readonly ActionData[]): Role | null {
  const roles = fx.map(procAction);
  return roles.includes(Role.Auto) ? Role.Auto : (roles.find((r) => r !== null) ?? null);
}

/** An effect's role, and whether it's on the item's upside (a stat change the worse way is its catch). */
export function effectRole(e: EffectData, proc = false): { role: Role | null; up: boolean } {
  // (a proc topping's triggers read as a proc: anything that hits makes it automatic)
  if (proc && 'actions' in e) return { role: procRole(e.actions), up: true };
  switch (e.kind) {
    case 'stat': {
      // (what its first level does; an EachLevelUp-only effect reads its level-up)
      const p = statPhrase(e, 1) ?? statPhrase(e, 2);
      return { role: statRole(e.stat), up: p ? p.good : true };
    }
    case 'trick':
      return { role: TRICK_ROLE[e.trick], up: true };
    case 'onPick':
      return { role: ONPICK_ROLE[e.pick], up: true };
    case 'deal':
    case 'shopPrice':
      return { role: Role.Shop, up: true };
    case 'rule':
      return { role: RULE_ROLE[e.rule], up: true };
    case 'perHit':
      return { role: HIT_ROLE[e.stat], up: true };
    case 'defend':
    case 'soften':
      return { role: Role.Sustain, up: true };
    default:
      return { role: 'actions' in e ? firstRole(e.actions) : null, up: true };
  }
}

/** The role of an item's effects' roles (in the order declared): a family, then a trade-off, then the first upside. */
function roleOf(list: readonly { role: Role | null; up: boolean }[], tradeoff: boolean): Role | null {
  const ups = list.filter((r) => r.up && r.role !== null).map((r) => r.role as Role);
  const family = ups.find((r) => FAMILIES.includes(r));
  if (family) return family;
  if (tradeoff) return Role.Tradeoffs;
  return ups[0] ?? null;
}

/** A topping's role (null: none could be worked out, which the check reports). */
export function toppingRole(u: Upgrade): Role | null {
  const proc = !!procOf(u);
  return roleOf(
    u.effects.map((e) => effectRole(e, proc)),
    isTradeoff(u),
  );
}

/** A pizza's role from what its perk declares (stats, tips, table numbers, then triggers and rules). A Legendary files
 *  by its act instead (legendFile). */
export function pizzaRole(p: Pick<PizzaDef, 'stats' | 'table' | 'tips' | 'effects'>): Role | null {
  // (its tips from feet are Economy, as the tips stat is)
  const tips = p.tips ? [{ role: statRole('coinMult'), up: true }] : [];
  return roleOf([...(p.stats?.(1) ?? []).map((e) => effectRole(e)), ...tips, ...(p.table?.(1) ?? []).map((e) => effectRole(e)), ...(p.effects ?? []).map((e) => effectRole(e))], false);
}

/** The file a pizza is declared in, under src/content/pizzas/: its role's, or a Legendary's act's. */
export function pizzaFile(p: Pick<PizzaDef, 'rarity' | 'act' | 'stats' | 'table' | 'tips' | 'effects'>): string | null {
  if (p.rarity === Rarity.Legendary) return p.act ? `legendaries/act${p.act}` : null;
  return pizzaRole(p);
}
