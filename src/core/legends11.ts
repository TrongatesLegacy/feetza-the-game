// Batch 11's Legendaries' rules, in the core (plain state, no Phaser), run by the Legendary kit (src/game/pizzaLegends.ts) and the
// shop (src/core/shop.ts); their numbers ACT6.seance and CROWN (src/data/perkVocab.ts). What they look and sound like
// is src/game/legendView11.ts: this file decides who, when and how much; the view draws what it's told.
//
// - The Séance (L31, Act 6, Chef's Special): it channels the perk of the leftmost pizza on the table it can copy
//   (Rule.Seance; its copy's strength × 1.25 is the pie's strength, src/core/perkKit.ts weight). channel() picks the
//   source on every recompute (as Echo Slice's syncEchoes), so a loss, a pie going stale or frozen or coming back, a
//   swap or a move re-channels at once; mid-wave the new spirit's moment plays. As each wave starts its séance plays
//   (seanceCall, a look). What it never channels: see canChannel.
// - The Saffron Crown (a Legendary topping, src/content/toppings/damage.ts): bought, you choose a pizza on the table
//   (the shop's picker); it's crowned (flags.crowned, saved with the pie) and its perk is ×1.5 as strong (its
//   strength: weight). One pizza at a time: a crowned pie that leaves the table (sold, swapped, its place taken while
//   eaten) gives the crown back, and the next shop asks you to crown another (recrown). An eaten crowned pie keeps
//   its crown for when it's rebaked in that shop (left eaten, it crumbles at Next Wave: the shop asks first). Any pizza can be crowned, a Legendary too: its perk is ×1.5 wherever it reads
//   its strength (its damage, timers, chances, tips), never its counts or once-a-run moments.
//
// Gameplay reads plain state only; the channel's source is table order (no randomness).

import { PizzaPerk } from '../data/pizzaNames';
import { PIZZAS } from '../content/pizzaData';
import { Rule } from '../effects/rule';
import { hasRule } from '../game/perkRules';
import { CROWN } from '../data/perkVocab';
import type { LegendArena, LegendHost } from './legendHost';
import type { PizzaState } from './pizza';
import { ALL_PERKS, ECHO_SKIP, seanceSource } from './pizzaBorrow';

/** The Séance calling up a spirit: its pie, the pizza it channels (at the head of the table), whether it's new. */
export interface Channel {
  pie: PizzaState;
  from: PizzaState;
  /** A new spirit mid-wave (the table changed), not the wave's opening séance. */
  fresh: boolean;
  light: boolean;
}

/** A pizza crowned with saffron: the pie, and whether it's the crowning (its full moment, as the first wave after it
 *  opens: in the shop the table is under the shop's screen) or a wave's glint. */
export interface Crowning {
  pie: PizzaState;
  first: boolean;
  light: boolean;
}

/** What batch 11's rules tell their view (src/game/legendView11.ts draws it). The view never writes them. */
export interface Legends11Look {
  channelled: (c: Channel) => void;
  crowned: (c: Crowning) => void;
  clear: () => void;
}

/** The topping that crowns a pizza. */
export const CROWN_ID = 'saffroncrown';

export class Legends11 {
  private a: LegendArena;
  private h: LegendHost;
  readonly view: Legends11Look;

  constructor(arena: LegendArena, host: LegendHost, view: Legends11Look) {
    this.a = arena;
    this.h = host;
    this.view = view;
  }

  runStart(): void {
    this.clear();
  }

  // ════════════════════════════ The Séance ════════════════════════════

  /** Can a Séance channel this pie? Never another Séance or an Echo Slice (copiers copy nothing of each other), an
   *  eaten, stale, frozen or possessed pie (its perk is off: Pizza.perk), a Mystery Meat not yet revealed, or a perk
   *  Echo Slice won't copy (ECHO_SKIP: set up as a pie is placed, tied to its own type, once a run, the crust
   *  earners, the other borrowers). */
  private canChannel(q: PizzaState): PizzaPerk | null {
    if (q.flags.eaten || q.haunted || hasRule(q, Rule.Seance) || hasRule(q, Rule.Echo)) return null;
    if (hasRule(q, Rule.Mystery) && !q.flags.revealed) return null;
    const k = q.perk;
    return k && !ECHO_SKIP.has(k) ? k : null;
  }

  /** The pie a Séance channels now: the leftmost on the table it can (looking along from the left), or null. */
  sourceOf(s: PizzaState): PizzaState | null {
    const seats = [...this.a.allPizzas()].sort((p, q) => p.x - q.x);
    return seats.find((q) => q !== s && !!this.canChannel(q)) ?? null;
  }

  /** Every Séance's channel, kept up to date (on every recompute, before the ledger reads the perks). `inWave`: a new
   *  spirit mid-wave plays its moment. Returns whether any changed. */
  channel(inWave: boolean): boolean {
    let changed = false;
    for (const s of this.a.allPizzas()) {
      if (!hasRule(s, Rule.Seance)) continue;
      const src = this.sourceOf(s);
      const k = src ? this.canChannel(src) : null;
      const n = k ? ALL_PERKS.indexOf(k) + 1 : 0;
      const from = src ? PIZZAS.indexOf(src.type) + 1 : 0;
      if (Number(s.flags.seance ?? 0) === n && Number(s.flags.seanceFrom ?? 0) === from) continue;
      s.flags.seance = n;
      s.flags.seanceFrom = from;
      changed = true;
      // eslint-disable-next-line effects/no-own-off-switch -- the Séance's own moment: only one whose perk is on calls a spirit
      if (src && inWave && !s.dead && !s.perkOff) this.view.channelled({ pie: s, from: src, fresh: true, light: this.h.bossFight() });
    }
    return changed;
  }

  /** A wave starts (Effect.WaveStart, Scope.Own): its séance calls up the spirit it channels (a look). */
  call(p: PizzaState): boolean {
    const src = this.sourceOf(p);
    if (!src || seanceSource(p) !== src.type) return false;
    this.view.channelled({ pie: p, from: src, fresh: false, light: this.h.bossFight() });
    return true;
  }

  // ════════════════════════════ The Saffron Crown ════════════════════════════

  /** The crowned pie on the table, if any (eaten ones keep their crown). */
  crownedPie(): PizzaState | null {
    return this.a.allPizzas().find((p) => !!p.flags.crowned) ?? null;
  }

  /** Does the run hold a crown with no pie on the table wearing it (bought, or given back as its pie left)? */
  crownFree(): boolean {
    return this.h.run().level(CROWN_ID) > 0 && !this.crownedPie();
  }

  /** Crown a pizza (the shop's picker): the crown leaves any other pie (one at a time), its strength goes up. Its
   *  moment waits for the table (crownNew: the next wave's opening). */
  crown(p: PizzaState): void {
    for (const q of this.a.allPizzas()) {
      delete q.flags.crowned;
      delete q.flags.crownNew;
    }
    p.flags.crowned = 1;
    p.flags.crownNew = 1;
    this.h.recompute();
  }

  /** A wave starts: the crowning's moment the first time, after that the crown glints (a look). */
  crownGlint(): void {
    const p = this.crownedPie();
    if (!p || p.dead) return;
    const first = !!p.flags.crownNew;
    delete p.flags.crownNew;
    this.view.crowned({ pie: p, first, light: this.h.bossFight() });
  }

  /** A pie's strength from its crown (×1.5 crowned, else ×1). */
  static crownMult(p: PizzaState): number {
    return p.flags.crowned ? CROWN.mult : 1;
  }

  // ——— the scene ———

  clear(): void {
    this.view.clear();
  }
}
