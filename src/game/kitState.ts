// Run state for the event, mixed, shop and wildcard toppings: saved with the run (RunSnapshot.kit),
// so a resumed run keeps its crumbs, once-per-run uses and the shop's deals.

import type { EventId } from './events';

/** One shop's deals: reset whenever a new shop opens. */
export interface KitShop {
  /** Toppings bought in this shop (Bulk Buy, Haggler). */
  bought: number;
  /** Clearance Rack's half-price card. */
  clearance: string | null;
  /** Stockroom Key: the restock is spent. */
  restocked: boolean;
  /** Exclusive Menu: the guaranteed Epic-or-better card(s) this shop dealt (a reroll gives them up). */
  exclusive: string[];
  /** The Proprietor's Deed (Stat.FreeItem): the card it makes free in this shop, and whether it's been taken (once a
   *  shop: a reroll before then picks one of the new cards). */
  deed?: string | null;
  deedTaken?: boolean;
  /** Selling (src/core/shop.ts sellTopping, sellPizza): toppings and pizzas sold in this shop (sellLimit). */
  soldToppings: number;
  soldPizzas: number;
  /** Trade-In: sales in this shop whose 25% off the next topping bought hasn't been used yet (one a buy). */
  tradeIns: number;
  /** The Appraiser: the levels of a topping sold in this shop, waiting for the next topping bought that levels up
   *  (up to its most). */
  carry: number;
  /** Toppings bought or levelled in this shop (they sell for at most what was paid, The Appraiser or not: no buying to
   *  sell straight back at a profit), and toppings sold in it (The Appraiser's carried levels never go back on one). */
  levelled: string[];
  soldIds: string[];
}

export interface KitState {
  /** Crust Crumbs towards the next Golden Crust. */
  crumbs: number;
  /** Ten-wave block (Math.floor(wave / 10)) Free Lunch and Bottomless Pizza were last used in; -1 never. */
  freeLunchAt: number;
  bottomlessAt: number;
  freeDeliveryUsed: boolean;
  /** Buy One Get One: waiting for the next topping that levels up, then spent. */
  bogo: 'none' | 'ready' | 'used';
  secondOvenUsed: boolean;
  /** A bought Pick or Peel Roulette whose choice hasn't been made (Next Wave waits for it), and what it cost. */
  pendingPick: { id: string; paid: number } | null;
  /** Golden Crusts Shiny Hunter has paid this run. */
  shinyCrusts: number;
  /** Rainbow Road's guaranteed shiny has turned up. */
  rainbowDone: boolean;
  /** Second Look: a missed event to bring back next wave (each one comes back once). */
  retry: EventId | null;
  /** Tips paid for each topping you have (its card's price plus every level bought on it since; a one-use topping's,
   *  while it's armed): what it sells for is worked out from this (src/game/sellPrice.ts). None or 0: it came free. */
  paid: Record<string, number>;
  /** Levels of each topping sold this run (a sold Once-per-run topping isn't dealt again; Frugal's count). */
  soldTops: Record<string, number>;
  shop: KitShop;
}

export function freshKitShop(): KitShop {
  return { bought: 0, clearance: null, restocked: false, exclusive: [], soldToppings: 0, soldPizzas: 0, tradeIns: 0, carry: 0, levelled: [], soldIds: [] };
}

export function freshKitState(): KitState {
  return { crumbs: 0, freeLunchAt: -1, bottomlessAt: -1, freeDeliveryUsed: false, bogo: 'none', secondOvenUsed: false, pendingPick: null, shinyCrusts: 0, rainbowDone: false, retry: null, paid: {}, soldTops: {}, shop: freshKitShop() };
}

/** Old saves (and dev scenarios) have no kit: fill in what's missing. */
export function loadKitState(s: Partial<KitState> | undefined): KitState {
  const k = { ...freshKitState(), ...(s ?? {}) };
  k.shop = { ...freshKitShop(), ...(s?.shop ?? {}) };
  return k;
}

/** Free Lunch and Bottomless Pizza work once in every ten waves (an act of the 100-wave journey). */
export const DEAL_BLOCK = 10;
