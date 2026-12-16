// The Appraiser (selling run 2, a Legendary topping: src/content/toppings/shop.ts), its one piece of table state, in the
// core (plain state, no Phaser). Its rules live where the sale is (src/core/shop.ts: the rate and the most a sale pays
// are its stats, the levels it carries kit.shop.carry); this is its seal: held, the pizza on the table that would sell
// for the most wears it (flags.appraised, saved with the pie; the first of equals), chosen again whenever the shop
// changes (only in the shop: through a wave it stays where the last shop left it, and the wave cleared counts that
// pie). Its aura and stomp are the seal's (MARKS, src/game/legendAuras12.ts); a wave cleared with a pie wearing it
// counts towards its peel (src/core/waves.ts).

import type { PizzaState } from './pizza';

/** The topping whose seal it is (its peel's count is kept under its id). */
export const APPRAISER_ID = 'appraiser';

/** Put the seal on the live pizza that sells for the most (`price`: what each sells for now, null if it can't be
 *  sold), and take it off every other; `held` false takes it off them all. Returns whether anything changed. */
export function appraise<P extends PizzaState>(pizzas: readonly P[], held: boolean, price: (p: P) => number | null): boolean {
  let best: P | null = null;
  let top = -1;
  if (held)
    for (const p of pizzas) {
      const v = p.dead ? null : price(p);
      if (v !== null && v > top) {
        top = v;
        best = p;
      }
    }
  let changed = false;
  for (const p of pizzas) {
    const on = p === best;
    if (!!p.flags.appraised !== on) {
      changed = true;
      if (on) p.flags.appraised = true;
      else delete p.flags.appraised;
    }
  }
  return changed;
}
