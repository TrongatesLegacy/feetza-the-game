// The run's actions outside play (docs/effects-plan.md, "The Pizzeria and the Golden Menu"): what a Golden Menu item
// does when it's bought (Effect.Bought) and what a Pizzeria upgrade does as a new run starts (Effect.RunStart). Typed
// like the in-play actions (src/effects/actions.ts), every part a typed name, but a type of their own, so no trigger in
// play can take one (and no Golden Menu item a foot's action). Their runners are the shop's (src/core/shop.ts: golden)
// and a new run's start (src/core/game.ts: begin); the meter's top-up is the in-play Action.Meter.
//
//   Effect.Bought(RunAction.Revive(Target.LostPizza))              Golden Rebake
//   Effect.Bought(RunAction.Reroll(Guarantee.Rarest))              Golden Reroll
//   Effect.RunStart(RunAction.Topping(Rarity.Rare))                Head Start
//   Effect.RunStart(Action.Meter(Unit.Percent(100)))               Pre-Heated Peel

import type { Rarity } from '../data/rarity';
import type { MeterAct } from './actions';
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
  | { a: 'refresh'; to: PizzaTargetData };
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
  return cap(list.map((f) => runActWords(f, ctx)).join(' and '));
}
