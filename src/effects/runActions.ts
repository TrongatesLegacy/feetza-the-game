// The run's actions outside play: what a Golden Menu item
// does when it's bought (Effect.Bought) and what a Pizzeria upgrade does as a new run starts (Effect.RunStart). Typed
// like the in-play actions (src/effects/actions.ts), every part a typed name, but a type of their own, so no trigger in
// play can take one (and no Golden Menu item a foot's action). Their runners are the shop's (src/core/shop.ts: golden)
// and a new run's start (src/core/game.ts: begin); the meter's top-up is the in-play Action.Meter.
//
//   Effect.Bought(RunAction.Revive(Target.LostPizza))              Golden Rebake
//   Effect.Bought(RunAction.Reroll(Guarantee.Rarest))              Golden Reroll
//   Effect.RunStart(RunAction.Topping(Rarity.Rare))                Head Start
//   Effect.RunStart(Action.Meter(Unit.Percent(100)))               Pre-Heated Peel
//   Effect.Bought(RunAction.CutTo(Target.EveryPizza, Unit.Count(1)))   Sacrifice (a topping's one-off cost: its card's
//                                                                       downside, src/game/cardText.ts)

import type { Rarity } from '../data/rarity';
import { freshnessOn } from '../game/heatRules';
import type { MeterAct } from './actions';
import type { Count } from './units';
import type { ChosenPizzaTarget, LostPizzaTarget, PizzaTarget, PizzaTargetData } from './targets';
import { Tag, type TagId } from './tags';

/** What a reroll guarantees among its new cards. */
export const Guarantee = {
  /** One card of the rarest rarity dealt at this wave (bestRarity). */
  Rarest: 'rarest',
} as const;
export type GuaranteeId = (typeof Guarantee)[keyof typeof Guarantee];

/** A shop action, as data: what Effect.Bought takes (the shop runs every kind). Its kinds are named apart from the
 *  in-play actions' ('redeal', not 'reroll'; 'refresh', not 'freshen'): those are other actions (a free reroll later,
 *  so much freshness), and a search by tag (run:redeal) never mixes them up. */
export type RunActData =
  | { a: 'revive'; to: { to: 'lostPizza' } }
  | { a: 'enhance'; to: { to: 'chosenPizza' } }
  | { a: 'redeal'; sure: GuaranteeId }
  | { a: 'card'; rarity: Rarity }
  | { a: 'refresh'; to: PizzaTargetData }
  | { a: 'cut'; to: PizzaTargetData; n: Count }
  | { a: 'stale'; to: PizzaTargetData; n: Count };
export type RunActKindId = RunActData['a'];
/** A new run's own action: a topping owned from the start. */
export type ToppingAct = { a: 'topping'; rarity: Rarity };
/** What Effect.RunStart takes (the core's begin runs every kind): a topping, or the meter's top-up (Action.Meter). */
export type StartAct = ToppingAct | MeterAct;
/** One or more (the trigger always does something). */
export type RunActs<A> = readonly [A, ...A[]];

export const RunAction = {
  // ——— on pizzas ———
  /** A destroyed pizza back on the table with full slices, fully fresh. */
  Revive: (to: LostPizzaTarget): RunActData => ({ a: 'revive', to }),
  /** Enhance a pizza for the rest of the run (its perk about 50% stronger, or its upgraded effect). */
  Enhance: (to: ChosenPizzaTarget): RunActData => ({ a: 'enhance', to }),
  /** Freshness back to full: Target.EveryPizza or Target.StalestPizza (another pizza target does nothing; the dev
   *  build says so). */
  Freshen: (to: PizzaTarget): RunActData => {
    if (import.meta.env?.DEV && to.to !== 'everyPizza' && to.to !== 'stalestPizza') console.error(`[effects] RunAction.Freshen takes Target.EveryPizza or StalestPizza, not ${to.to}`);
    return { a: 'refresh', to };
  },
  /** Every pizza still on the table cut down to `n` slices (one with fewer keeps what it has; a destroyed one stays
   *  destroyed): a topping's one-off cost, its card's downside. Target.EveryPizza only (the dev build says so). */
  CutTo: (to: PizzaTarget, n: Count): RunActData => {
    if (import.meta.env?.DEV && to.to !== 'everyPizza') console.error(`[effects] RunAction.CutTo takes Target.EveryPizza, not ${to.to}`);
    return { a: 'cut', to, n };
  },
  /** Every pizza still on the table down to `n` freshness (one with less keeps what it has; one that never goes stale,
   *  or any while freshness is off, isn't touched): a topping's one-off cost. Target.EveryPizza only. */
  StaleTo: (to: PizzaTarget, n: Count): RunActData => {
    if (import.meta.env?.DEV && to.to !== 'everyPizza') console.error(`[effects] RunAction.StaleTo takes Target.EveryPizza, not ${to.to}`);
    return { a: 'stale', to, n };
  },

  // ——— the shop ———
  /** Deal the shop's unbought cards again, with a guaranteed card. */
  Reroll: (sure: GuaranteeId): RunActData => ({ a: 'redeal', sure }),
  /** One more card on the shop's shelf, of this rarity. */
  Card: (rarity: Rarity): RunActData => ({ a: 'card', rarity }),

  // ——— the run ———
  /** A random permanent topping of this rarity, owned at LV1. */
  Topping: (rarity: Rarity): ToppingAct => ({ a: 'topping', rarity }),
} as const;

/** What the words can know of the run: the rarest rarity dealt now (the shop's). */
export interface RunWordsCtx {
  rarest?: Rarity;
}

const an = (w: string) => `${/^[aeiou]/i.test(w) ? 'an' : 'a'} ${w}`;

/** A run action's words, lower case ("a destroyed pizza back with full slices"). */
export function runActWords(f: RunActData | StartAct, ctx: RunWordsCtx = {}): string {
  switch (f.a) {
    case 'revive':
      return 'a destroyed pizza back with full slices';
    case 'enhance':
      return 'pick a pizza: its perk gets about 50% stronger for the rest of the run';
    case 'refresh':
      return f.to.to === 'everyPizza' ? 'every pizza back to full freshness' : f.to.to === 'stalestPizza' ? 'your stalest pizza back to full freshness' : '';
    case 'cut':
      return `every pizza down to ${f.n} slice${f.n === 1 ? '' : 's'}`;
    case 'stale':
      return freshnessOn() ? `every pizza down to ${f.n} freshness` : '';
    case 'redeal':
      return ctx.rarest ? `reroll with ${an(ctx.rarest)}` : 'reroll with one card of the rarest kind dealt now';
    case 'card':
      return `a guaranteed ${f.rarity} card`;
    case 'topping':
      return `${an(f.rarity)} topping`;
    case 'meter':
      return f.add >= 1 ? 'a full meter (Peel Slam or ability)' : `${Math.round(f.add * 100)}% of a full meter`;
  }
}

/** Its tags, for searches. */
export function runActTags(f: RunActData | StartAct): TagId[] {
  return f.a === 'meter' ? [Tag.Action('meter')] : [Tag.Run(f.a)];
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A list's words, as one sentence's start ("A destroyed pizza back with full slices"). */
export function runActsWords(list: readonly (RunActData | StartAct)[], ctx: RunWordsCtx = {}): string {
  if (list.every(isRunCost)) return costWords(list as RunActData[]) ?? '';
  return cap(list.map((f) => runActWords(f, ctx)).filter(Boolean).join(' and '));
}

/** A cost to the player (a cut, a staling): on a topping's card it's a line of the downside. */
export function isRunCost(f: RunActData | StartAct): boolean {
  return f.a === 'cut' || f.a === 'stale';
}

/** Costs on every pizza as one short phrase for a card's downside, after a line about every pizza: { text: 'now 1
 *  slice, 1 freshness' } (null: none of them does anything at this heat). */
export function costPhrase(list: readonly RunActData[]): { text: string } | null {
  const parts = list.map((f) => (f.a === 'cut' ? `${f.n} slice${f.n === 1 ? '' : 's'}` : f.a === 'stale' && freshnessOn() ? `${f.n} freshness` : '')).filter(Boolean);
  return parts.length ? { text: `now ${parts.join(', ')}` } : null;
}

/** Costs in words on their own ("Every pizza now down to 1 slice, 1 freshness"). */
const costWords = (list: RunActData[]) => {
  const p = costPhrase(list);
  return p ? `Every pizza ${p.text.replace(/^now /, 'now down to ')}` : null;
};
