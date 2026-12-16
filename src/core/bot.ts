// The balance sim's bot and its run (core split stage 8): one run of the game played by a bot that reads the core's
// state and sends it commands, wherever the game runs. Two hosts play it:
// - the page (src/devSim.ts, `F.sim.run`): the real game scene, stepped by hand under the sim's own clock, its windows
//   pressed in the page (the Chrome sim, scripts/sim/run.mjs --chrome);
// - Node (src/core/node.ts `simNode`): the core with no view, stepped as the scene steps it (scripts/sim/run.mjs, by
//   default, scripts/sim/node.mjs).
// Both hand the same decisions to the same rules, in the same order: where it smacks (and its accuracy draws), the
// slam, the shop's buying, rerolls and Golden Menu (`rarity` or `auto`: shopOnce), the light and idle bots,
// `idleFrom`, the momentum overrides, the dev start (`lineup`, `enhance`, `toppings`, `meta`, `crusts`), the watchdog and the result's every field (scripts/sim/report.mjs reads them).
//
// A run ends as 'dead' (game over), 'reached' (got past `waves`), 'stalled' (no progress for STALL_MS of game time:
// a screen the bot can't get past, or a stuck fight) or 'error' (the game threw). Stalls and errors carry what was
// on screen and the field, so they can be fixed before the balance numbers are trusted.

import { MOMENTUM, type HeatId, type MomentumHeat } from '../data/difficulty';
import { tuneHeat } from '../data/heatEffects';
import { META } from '../data/meta';
import { PIZZAS } from '../content/pizzaData';
import { Rarity } from '../data/rarity';
import { REROLL_PRICE } from '../data/prices';
import { GoldenId } from '../data/shopNames';
import { DealRule, Price } from '../effects';
import { bestRarity } from '../game/Run';
import { Needs, NeedsMeter, UpgradeKind, boughtOf, isAutoTopping, kindOf, upgradePrice, type Upgrade } from '../data/upgrades';
import { UPGRADES, UPGRADE_BY_ID } from '../content/toppingData';
import { peelById, peelData } from '../data/peelDefs';
import { migrate, phaseCardsMuted, save } from '../systems/save';
import type { ShopState } from '../ui/shopTypes';
import { AUTO_SOURCES, type DamageOpts } from './combat';
import { rng } from './rng';
import type { FootState } from './foot';
import type { Game } from './game';
import type { PizzaState } from './pizza';

export type SimGame = Game<FootState, PizzaState>;

export interface SimOpts {
  seed: number;
  heat: HeatId;
  /** Run until this wave is cleared (100 = the whole journey). */
  waves: number;
  /** The ability peel to play (unlocked for the run). Default the Classic. */
  peel?: string;
  /** Chance each smack lands on its target (0–1). */
  accuracy?: number;
  /** Milliseconds of game time between the bot's actions. */
  rate?: number;
  /** Game milliseconds per step (16.67 = 60 steps a game second). */
  dt?: number;
  /** 'fresh': a new player's save. 'veteran': every Pizzeria upgrade, pizza and peel. */
  profile?: 'fresh' | 'veteran';
  /** Give up after this much real time. */
  maxRealMs?: number;
  /** How the bot shops: 'rarity' (the rarest card it can afford) or 'auto' (automatic damage first: timed
   *  procs, orbiting cutters, the drone, auras and burns, then rarity). */
  shop?: 'rarity' | 'auto';
  /** The bot stops smacking (and slamming) from this wave on: how far do the automatic toppings carry a run? */
  idleFrom?: number;
  /** How the bot plays: 'full' (a smack every `rate` ms), 'casual' (a relaxed player: a smack every 450 ms, 3 in 4
   *  landing, whatever `rate` and `accuracy` say; see CASUAL), 'light' (a smack every `lightRate` ms: a lazy player
   *  leaning on the toppings) or 'idle' (never smacks or slams: the toppings alone). */
  bot?: 'full' | 'casual' | 'light' | 'idle';
  /** Milliseconds between the light bot's smacks. */
  lightRate?: number;
  /** Momentum overrides for this run (src/data/difficulty.ts): the heat's floor, drain and grace (its momentumFloor,
   *  momentumDrain and momentumGrace: tuneHeat), and the shared smackGain and slamGain. Put back after the run. */
  momentum?: Partial<MomentumHeat & typeof MOMENTUM>;
  /** Dev: count random draws per wave, and list where they came from in this wave (finding non-determinism). */
  trace?: number;
  /** Start at this wave instead of wave 1, from the shop with a starter kit sized for it (F.startGame's kit). */
  from?: number;
  /** Dev: the starting table (pizza ids; ignored with `from`), all of them enhanced with `enhance` (checking a perk
   *  family plays out the same before and after a refactor). */
  lineup?: string[];
  enhance?: boolean;
  /** Dev: toppings owned from the start, by id and level (a one-use topping is armed instead): checking a topping
   *  family before and after a refactor. */
  toppings?: Record<string, number>;
  /** Dev: the Pizzeria's levels (id → level) on a fresh save, in place of none (a veteran owns them all): weighing
   *  one meta upgrade at a time. */
  meta?: Record<string, number>;
  /** Golden Crusts banked as the run starts (the Golden Menu's purse; a fresh save has none, so it spends only what
   *  the run banks: boss kills, golden feet). */
  crusts?: number;
}

/** The options with the sim's defaults. */
export type SimRun = Required<SimOpts>;

export interface WaveRow {
  wave: number;
  /** Game seconds since the run began. */
  t: number;
  coins: number;
  slices: number;
  pizzas: number;
  toppings: number;
  /** Slices lost during this wave. */
  lost: number;
  /** Smack hits that did damage this wave (0: the wave was cleared with no smacks). */
  smackHits: number;
  /** Damage this wave from smacks (and what rides on them: chains, splashes) and from automatic sources. */
  smackDmg: number;
  autoDmg: number;
  /** The average automatic-damage multiplier from momentum while the wave was in play (1 = full). */
  momentum: number;
  /** The shop after this wave, as it first opened, and what the bot did there (none: no shop that wave). */
  shop?: ShopLog;
}

/** One shop as the bot first saw it: income against prices (late-game prices, src/data/prices.ts). */
export interface ShopLog {
  /** Tips gained since the bot left the last shop: the wave's income, less anything spent outside the shop (null for
   *  the run's first shop, or when the last shop wasn't the wave before's). */
  earned: number | null;
  /** Tips held when the shop opened. */
  held: number;
  /** The topping cards dealt, at the price shown (free cards left out), Common to Legendary. */
  cards: { rarity: Rarity; price: number }[];
  /** The counter's pizzas, at the price shown: 'pizza' (one you own), 'special' or 'enhanced'. */
  counter: { kind: string; cost: number }[];
  /** Reheating each pizza that's lost freshness. */
  reheat: number[];
  /** Heal +2 every pizza; the reroll; the reorder. */
  heal: number;
  reroll: number;
  reorder: number;
  /** What the bot bought, in order: 'card:<rarity>:<id>', 'pizza:<id>', 'reheat', 'heal', 'rebake', 'reroll', with
   *  what it paid (a pizza through the swap window once it's placed; a free last-stand pizza at 0). */
  bought: { what: string; paid: number }[];
  /** What the bot sold, in order ('topping:<id>', 'pizza:<id>'), with what it got. */
  sold: { what: string; got: number }[];
}

export interface SimResult {
  opts: SimOpts;
  outcome: 'dead' | 'reached' | 'stalled' | 'error';
  wave: number;
  gameSec: number;
  realMs: number;
  waves: WaveRow[];
  /** The boss or mini-boss on the field when the run ended, if any. */
  boss: string | null;
  /** Feet on the field when the run ended (type ids). */
  field: string[];
  /** Pizzas the run ended with and the toppings it owned. */
  table: string[];
  owned: Record<string, number>;
  crusts: number;
  error?: string;
  stall?: { screen: string; detail: Record<string, unknown> };
  /** Damage dealt by source over the run. */
  damage?: Record<string, number>;
  /** …and by the STATS tab's tag: the topping, pizza perk or kit that dealt it (the source when it has none). */
  damageBy?: Record<string, number>;
  /** Damage over the run by kind: smacks (and what a smack sets off), automatic (scaled by autoDmg and momentum),
   *  the slam, and the rest (peel abilities, hero passives…). */
  split?: { smack: number; auto: number; slam: number; other: number };
  /** Waves cleared without a single smack hit. */
  noSmackWaves?: number;
  /** Slices lost, by 'boss|…' (a boss or mini-boss on the field) or 'wave|…', then the foot that stomped ('zombie …'
   *  for a turned foot) or the callout of the move that took them. */
  lostBy?: Record<string, number>;
  /** The most turned (zombie) feet on the field at once. */
  peakZombies?: number;
  /** Sales over the run: toppings and pizzas sold, and the tips they brought. */
  sales?: { toppings: number; pizzas: number; tips: number };
  /** The Golden Menu's items bought (id: how many), the crusts they cost, and the rerolls taken (free ones
   *  and the Golden Reroll too). */
  golden?: Record<string, number>;
  crustsSpent?: number;
  rerolls?: number;
  /** Guard feet's shields: smacks they blocked, shields broken, new ones raised. */
  guard?: { blocked: number; broken: number; rearmed: number; soaked: number; deflected: number; chipSteps: number; slamSteps: number; ttk: Record<string, number[]>; stomps: Record<string, number> };
}

/** What the bot plays through: the page's scene (src/devSim.ts) or Node's core (src/core/node.ts). */
export interface SimHost {
  /** The run's core, once it's made (the scene makes it on its first step). */
  core(): SimGame | null;
  /** One step of `dt` game milliseconds: the frame (the world's fixed steps, the run timer, the content's watchers),
   *  then the host's own timers. */
  step(): void;
  /** Press what the run waits on (a first-time card, a pick or the roulette, the crown, the pizza swap, the second
   *  chance's offer, ACT COMPLETE's or the endless victory's Keep Going), in that order: true if it pressed one. */
  clearWindows(): boolean;
  /** What's in front of the bot (a stall's report), and the windows open. */
  screen(): string;
  windows(): string[];
  /** The player's input: a smack at (x, y), which the peel follows (the scene's `smack`), and the slam button. */
  smack(x: number, y: number): void;
  slam(): void;
  /** Let promises settle (only microtasks get a turn during a run). */
  yieldNow(): Promise<void>;
  /** Errors the host caught since it was last asked (the page's uncaught errors, its timers'). */
  errors(): string[];
  /** Real milliseconds (the run's real-time cap and its realMs). */
  realNow(): number;
  /** Dev (`trace`): every smack the host logs, as the scene's smack log hears it. */
  traceSmacks(fn: (x: number, y: number, blocked?: string, result?: string) => void): void;
  /** The run's under way: the host's moment (the page hides the scene). */
  started?(): void;
}

/** The casual bot: a relaxed player's pace and aim (Regular should be beatable by it about a third to half the time;
 *  .claude/plans/regular-casual.md). It shops as the full bot does (shopOnce). */
export const CASUAL = { rate: 450, accuracy: 0.75 };

const STALL_MS = 120_000;
/** No single wave may take longer than this much game time. */
const WAVE_MS = 600_000;

/** The options with the sim's defaults. */
export function simDefaults(o: SimOpts): SimRun {
  return { lineup: [], enhance: false, toppings: {}, peel: 'classic', accuracy: 0.9, rate: 260, dt: 1000 / 60, profile: 'fresh', maxRealMs: 600_000, trace: 0, idleFrom: 0, shop: 'rarity', from: 0, bot: 'full', lightRate: 2000, momentum: {}, meta: {}, crusts: 0, ...o };
}

/** The run's save: a clean one, so every run starts the same whatever was played before (settings kept), past the
 *  tutorial with the first-time cards seen and phase cards muted; a veteran owns every Pizzeria upgrade, pizza and
 *  peel; the run's peel unlocked and worn, its heat chosen. */
export function simProfile(o: SimRun): void {
  const settings = save.settings;
  Object.assign(save, migrate({}), { settings });
  save.tutorialDone = true;
  save.seenIntros = ['shop', 'kinds', 'swap', 'freshness', 'phases', 'mini', 'events', 'golden', 'sell'];
  phaseCardsMuted.on = true;
  if (o.meta && Object.keys(o.meta).length) save.meta = { ...save.meta, ...o.meta };
  if (o.crusts) save.crusts = o.crusts;
  if (o.profile === 'veteran') {
    save.meta = Object.fromEntries(META.map((m) => [m.id, m.costs.length]));
    save.unlockedPizzas = PIZZAS.map((p) => p.id);
    save.peels = peelData().map((p) => p.id);
  }
  const peel = o.peel && peelById(o.peel) ? o.peel : 'classic';
  if (peel !== 'classic' && !save.peels.includes(peel)) save.peels.push(peel);
  save.peel = peel;
  save.heat = o.heat;
}

/** The sim's dev start, once the run is under way (its first wave begun, or its kit's shop open): the table
 *  enhanced and the toppings given (a one-use topping armed; one with a one-off as it's bought, Sacrifice's cut, pays
 *  it now). */
export function applyDevStart(g: SimGame, o: { enhance?: boolean; toppings?: Record<string, number> }): void {
  if (o.enhance) {
    for (const p of g.pizzas) p.flags.enhanced = true;
    g.build.recompute();
  }
  if (o.toppings && Object.keys(o.toppings).length) {
    for (const [id, lvl] of Object.entries(o.toppings)) {
      const u = UPGRADE_BY_ID[id];
      if (!u) continue;
      if (kindOf(u) === UpgradeKind.Consumable) g.run.armed.push(id);
      else g.run.owned[id] = lvl;
      g.shop.bought(u);
    }
    g.build.recompute();
    // (a one-off changed the table: the open shop shows it, as a real buy's does, so the bot shops on what's there)
    if (Object.keys(o.toppings).some((id) => UPGRADE_BY_ID[id] && boughtOf(UPGRADE_BY_ID[id]).length)) g.shop.refresh();
  }
}

/** Late in a run (from REROLL_PRICE.lateFrom) a player with tips to spare rerolls rather than settle for plain
 *  cards: the bot rerolls when no card left is free, a Late Menu card or a Prime level, and it would still hold this
 *  many tips after the reroll with every card left a Common, or four times as many with every card left a Common or
 *  a Rare. With every card bought and four times as many to spare, it restocks (src/core/shop.ts restockOpen). */
export const LATE_REROLL_RESERVE = 1500;

/** Before then, the bot pays for a reroll only when every card left is plain (see worthBuying) and it would still
 *  hold this many times the dearest of them afterwards: enough to buy what the new deal brings. */
export const EARLY_REROLL_RESERVE = 2;

/** Fresh Batch is bought when this many pizzas are down to `stale` freshness or less. */
export const FRESH_BATCH = { stale: 3, pizzas: 2 };

/** Enhance a Pizza (its price doubles each time) is bought while it costs at most this share of the crusts banked. */
export const ENHANCE_SHARE = 0.5;

/** A card worth buying as it is: free, a Late Menu card or a Prime level, rarer than Common, the next level of a
 *  topping the run owns, or (shopping 'auto') automatic damage. The rest are plain: worth a reroll when it's free or
 *  tips allow. */
function worthBuying(g: SimGame, c: ShopState['cards'][number], mode: 'rarity' | 'auto'): boolean {
  const u = UPGRADE_BY_ID[c.id];
  return c.free || !!c.late || !Rarity.atMost(c.rarity, Rarity.Common) || g.run.level(c.id) > 0 || (mode === 'auto' && !!u && isAutoTopping(u));
}

/** The Golden Menu, one item a shop, paid from the crusts banked (src/data/goldenMenu.ts), when it does something the
 *  tips can't or saves them: Golden Rebake for a lost pizza the tips can't rebake, Fresh Batch for two stale ones,
 *  Golden Topping when the tips can pay for any Legendary it deals, Enhance a Pizza on the rarest plain pizza while
 *  it's cheap next to the bank. (Golden Reroll is the reroll's: shopOnce.) Its prices are a topping's list price at
 *  the wave (upgradePrice, no level owned, no discount): near enough for the choice. */
function goldenOnce(g: SimGame, st: ShopState): boolean {
  const on = (id: GoldenId) => st.golden.find((x) => x.id === id && x.available);
  if (on(GoldenId.Rebake) && st.table.some((p) => p.fate === 'crumbles') && !st.table.some((p) => p.rebake?.can && p.fate === 'crumbles')) return (g.shop.golden(GoldenId.Rebake), true);
  if (on(GoldenId.Fresh) && st.table.filter((p) => !p.dead && p.freshOn && !p.neverStale && p.fresh <= FRESH_BATCH.stale).length >= FRESH_BATCH.pizzas) return (g.shop.golden(GoldenId.Fresh), true);
  const legendary = UPGRADES.filter((u) => u.rarity === Rarity.Legendary && !u.lateMenu && g.run.offerable(u, st.wave));
  if (on(GoldenId.Topping) && legendary.length && st.coins >= Math.max(...legendary.map((u) => upgradePrice(u, st.wave)))) return (g.shop.golden(GoldenId.Topping), true);
  const enhance = on(GoldenId.Enhance);
  if (enhance && enhance.cost <= st.crusts * ENHANCE_SHARE) {
    // (the rarest pizza on the table not yet enhanced; the first of equals)
    let best = -1;
    st.table.forEach((p, i) => {
      if (!p.dead && !p.enhanced && (best < 0 || Rarity.rank(p.rarity) > Rarity.rank(st.table[best].rarity))) best = i;
    });
    if (best >= 0) return (g.shop.golden(GoldenId.Enhance, best), true);
  }
  return false;
}

/** A topping that no longer fits the run (what the deal checks before dealing it, src/game/Run.ts offerable: the
 *  Peel Slam or the meter it needs gone with a peel swap, wave events off, freshness off): worth nothing kept. */
function fitsNoMore(g: SimGame, u: Upgrade): boolean {
  const r = g.run;
  if (r.slamless.slam && u.needs?.includes(Needs.Slam)) return true;
  if (r.slamless.meter && u.needsMeter) return true;
  if (u.needsMeter === NeedsMeter.Tank && r.slamless.tank) return true;
  if (u.needsEvents && (r.stats.noEvents || (r.stats.eventMult <= 0 && !r.stats.eventAlways))) return true;
  if (u.needs?.includes(Needs.Freshness) && r.heatStats.freshDrain <= 0) return true;
  return !!u.offerIf && !u.offerIf(r.env);
}

/** Selling (src/core/shop.ts sellTopping, sellPizza), one a shop each (two with Pawn Shop), as a player would: a
 *  topping that no longer fits; a one-level Common for the tips to buy an Epic or Legendary card worth buying that's
 *  otherwise out of reach (with Trade-In, reckoning the 25% off the sale brings it); holding The Appraiser, a Common or
 *  Rare of two levels or more ahead of buying a rarer card that levels up, so its levels pass to it; and with the table
 *  full, its weakest pizza (the lowest tier, then the fewest slices left) to make room for a rarer one at the counter
 *  that the sale makes affordable (bought straight after, into the seat it left). */
/** The toppings that make selling pay (they're kept: selling one to fund a buy throws away what the sale is for). */
const SALE_TOPPINGS = new Set(['yardsale', 'pawnshop', 'tradein']);
function sellOnce(g: SimGame, st: ShopState): boolean {
  if (g.shop.pickOpen) return false;
  const yours = g.shop.yourToppings().filter((y) => y.sell?.can);
  const misfit = yours.find((y) => fitsNoMore(g, UPGRADE_BY_ID[y.id]));
  if (misfit) return (g.shop.sellTopping(misfit.id), true);
  // (Trade-In: a sale takes its share off the next card, unless one already waits)
  const trade = g.run.shopPrice(Price.TradeIn);
  const tradeOff = trade && g.run.kit.shop.tradeIns === 0 ? 1 - trade.off : 1;
  const want = st.cards.filter((c) => !c.sold && !c.free && Rarity.atLeast(c.rarity, Rarity.Epic) && c.price > st.coins).sort((a, b) => a.price - b.price)[0];
  if (want) {
    const plain = yours
      .filter((y) => !y.armed && !SALE_TOPPINGS.has(y.id) && y.lvl === 1 && UPGRADE_BY_ID[y.id].rarity === Rarity.Common && y.id !== want.id && st.coins + (y.sell?.price ?? 0) >= want.price * tradeOff)
      .sort((a, b) => (a.sell?.price ?? 0) - (b.sell?.price ?? 0))[0];
    if (plain) return (g.shop.sellTopping(plain.id), true);
  }
  // The Appraiser: a lesser topping's levels moved onto a rarer card about to be bought (one that levels up and isn't
  // yours yet), when the tips after the sale pay for it
  if (g.run.deal(DealRule.CarryLevels) && g.run.kit.shop.carry === 0) {
    const next = st.cards
      .filter((c) => !c.sold && UPGRADE_BY_ID[c.id] && kindOf(UPGRADE_BY_ID[c.id]) === UpgradeKind.Permanent && g.run.level(c.id) === 0 && g.run.maxLevel(UPGRADE_BY_ID[c.id]) >= 3)
      .sort((a, b) => Rarity.rank(b.rarity) - Rarity.rank(a.rarity))[0];
    if (next) {
      const lesser = yours
        .filter((y) => !y.armed && !SALE_TOPPINGS.has(y.id) && y.lvl >= 2 && Rarity.rank(UPGRADE_BY_ID[y.id].rarity) < Rarity.rank(next.rarity) && Rarity.atMost(UPGRADE_BY_ID[y.id].rarity, Rarity.Rare) && (next.free || st.coins + (y.sell?.price ?? 0) >= next.price * tradeOff))
        .sort((a, b) => b.lvl - a.lvl)[0];
      if (lesser) {
        g.shop.sellTopping(lesser.id);
        g.shop.buy(next.id);
        return true;
      }
    }
  }
  if (st.tableFull && !st.table.some((p) => p.dead)) {
    let weak = -1;
    st.table.forEach((p, i) => {
      if (!p.sell?.can) return;
      const w = st.table[weak];
      if (weak < 0 || Rarity.rank(p.rarity) < Rarity.rank(w.rarity) || (p.rarity === w.rarity && p.slices / p.max < w.slices / w.max)) weak = i;
    });
    if (weak >= 0) {
      const p = st.table[weak];
      const better = st.offers.filter((o) => Rarity.rank(o.rarity) > Rarity.rank(p.rarity) && st.coins + p.sell!.price >= o.cost).sort((a, b) => Rarity.rank(b.rarity) - Rarity.rank(a.rarity) || a.cost - b.cost)[0];
      if (better) {
        g.shop.sellPizza(weak);
        g.shop.buyPizza(better.id);
        return true;
      }
    }
  }
  return false;
}

/** Shopping, in one go: an eaten pizza first (now or never: it crumbles away at Next Wave), rebaked or a cheaper
 *  counter pizza in its place, heal when hurt, the Golden Menu, reheat stale pizzas, take a free last-stand pizza, buy the best affordable card worth buying, reroll the rest (a free reroll, Golden Reroll,
 *  or paid when tips allow), then buy the best plain card; returns true when it did something (the bot comes back next
 *  action), false = next wave. */
export function shopOnce(g: SimGame, mode: 'rarity' | 'auto' = 'rarity'): boolean {
  const st = g.shop.cur?.state;
  if (!st) return false;
  // an eaten pizza is now or never (it crumbles away at Next Wave): an Epic or Legendary is rebaked; any other is
  // rebaked only when that costs no more than the cheapest counter pizza, which otherwise takes its place (on full
  // slices, at a counter price a rebake is half as much again over); with neither affordable, whatever can be rebaked
  const crumbling = st.table.map((p, i) => ({ p, i })).filter(({ p }) => p.fate === 'crumbles');
  if (crumbling.length) {
    const cheap = [...st.offers].sort((a, b) => a.cost - b.cost)[0];
    const keep = crumbling.find(({ p }) => p.rebake?.can && (Rarity.atLeast(p.rarity, Rarity.Epic) || !cheap || p.rebake.cost <= cheap.cost));
    if (keep) return (g.shop.rebake(keep.i), true);
    if (cheap && cheap.cost <= st.coins) return (g.shop.buyPizza(cheap.id), true);
  }
  // (not one Deadpeel brings back next wave anyway)
  const dead = st.table.findIndex((p) => p.rebake?.can && p.fate !== 'returns');
  if (dead >= 0) return (g.shop.rebake(dead), true);
  const hurt = st.table.some((p) => !p.dead && p.slices <= p.max / 2);
  if (hurt && st.heal.can && st.coins >= st.heal.cost + 20) return (g.shop.heal(), true);
  if (goldenOnce(g, st)) return true;
  if (sellOnce(g, st)) return true;
  const stale = st.table.findIndex((p) => p.reheat?.can && p.fresh <= 2);
  if (stale >= 0) return (g.shop.reheat(stale), true);
  if (st.lastStand) {
    const free = st.offers.find((o) => o.cost <= st.coins);
    if (free) return (g.shop.buyPizza(free.id), true);
  }
  // (rarer first: Common 1 up to Legendary 4, as before)
  const score = (c: ShopState['cards'][number]) => Rarity.rank(c.rarity) + 1 + (mode === 'auto' && UPGRADE_BY_ID[c.id] && isAutoTopping(UPGRADE_BY_ID[c.id]) ? 10 : 0);
  const left = st.cards.filter((c) => !c.sold);
  const affordable = left.filter((c) => c.free || st.coins >= c.price).sort((a, b) => score(b) - score(a));
  const card = affordable[0];
  const spare = st.coins - g.shop.rerollCost();
  if (st.wave >= REROLL_PRICE.lateFrom) {
    // (late on, with tips to spare: plain Commons are rerolled, not bought)
    const plain = (max: Rarity) => left.every((c) => !c.free && !c.late && Rarity.atMost(c.rarity, max));
    if (left.length && g.freeRerollsLeft > 0 && plain(Rarity.Common)) return (g.shop.reroll(), true);
    if (card && st.canReroll && ((plain(Rarity.Common) && spare >= LATE_REROLL_RESERVE) || (plain(Rarity.Rare) && spare >= 4 * LATE_REROLL_RESERVE))) return (g.shop.reroll(), true);
    if (card) return (g.shop.buy(card.id), true);
    // (every card bought, late on, and still rich: a restock)
    if (!left.length && st.canReroll && spare >= 4 * LATE_REROLL_RESERVE) return (g.shop.reroll(), true);
    return false;
  }
  // the cards worth buying first; then, with only plain cards left, a reroll: a free one (Second Opinion), the Golden
  // Reroll (once its rarest card is an Epic or better, with the tips to buy one) or, with tips to spare, a paid one;
  // then the best plain card
  const worth = affordable.find((c) => worthBuying(g, c, mode));
  if (worth) return (g.shop.buy(worth.id), true);
  if (left.length && left.every((c) => !worthBuying(g, c, mode))) {
    if (g.freeRerollsLeft > 0) return (g.shop.reroll(), true);
    const best = bestRarity(st.wave);
    const bestPrice = Math.min(...UPGRADES.filter((u) => u.rarity === best && !u.lateMenu).map((u) => upgradePrice(u, st.wave)));
    if (Rarity.atLeast(best, Rarity.Epic) && st.coins >= bestPrice && st.golden.some((x) => x.id === GoldenId.Reroll && x.available)) return (g.shop.golden(GoldenId.Reroll), true);
    if (st.canReroll && spare >= EARLY_REROLL_RESERVE * Math.max(...left.map((c) => c.price))) return (g.shop.reroll(), true);
  }
  if (card) return (g.shop.buy(card.id), true);
  return false;
}

/** A wave that has run this long (game time) is a stand-off: the bot focuses (see Focus). */
export const FOCUS_MS = 300_000;
/** A focused target that has lost no health for this long is let go, and passed over for FOCUS_SKIP_MS (a foot
 *  something else protects: a boss warded until its summons are down). */
const FOCUS_DROP_MS = 15_000;
const FOCUS_SKIP_MS = 30_000;

/** The bot's focus in a stand-off. Smacking the lowest foot, the bot's damage can spread over feet that are never
 *  finished: regrowing feet a knockback peel keeps from landing (each knocked up, the next lowest takes the smacks
 *  and the first heals back), or a boss that eats the summons it keeps calling while the bot clears them. Neither
 *  side wins and the wave never ends. A player picks one and finishes it; so does the bot once a wave has run
 *  FOCUS_MS: the boss first, else the weakest foot, until it's down. Only a wave that long plays differently. */
export interface Focus {
  target: FootState | null;
  /** Its health when last smacked, and game ms since it last lost any. */
  hp: number;
  still: number;
  /** Feet passed over (focused on, but nothing hurt them), until this game ms. */
  skip: Map<FootState, number>;
}

export const newFocus = (): Focus => ({ target: null, hp: 0, still: 0, skip: new Map() });

/** The foot the bot focuses on (keeping the one it has while it's still losing health), or null. */
function focusOn(focus: Focus, ts: FootState[], now: number, dt: number): FootState | null {
  const ok = (f: FootState) => f.alive && f.hittable && !f.shielded && !f.guardUp && (focus.skip.get(f) ?? -1) < now;
  let t = focus.target;
  if (t && ok(t)) {
    focus.still = t.hp < focus.hp ? 0 : focus.still + dt;
    focus.hp = t.hp;
    if (focus.still < FOCUS_DROP_MS) return t;
    focus.skip.set(t, now + FOCUS_SKIP_MS);
  }
  const open = ts.filter(ok);
  t = open.find((f) => f.isBossLike) ?? open.sort((a, b) => a.hp - b.hp)[0] ?? null;
  focus.target = t;
  focus.hp = t?.hp ?? 0;
  focus.still = 0;
  return t;
}

/** The bot's smack: a prop worth smacking, else a marked foot, a boss's twin, the lowest foot without a guard up (the
 *  raised shield only when that's all there is), or in a stand-off its focus (Focus); each landing with `accuracy` (a
 *  gameplay draw); the slam when full, now and then or when a sword's window is open. */
export function botSmack(g: SimGame, accuracy: number, input: Pick<SimHost, 'smack' | 'slam'>, focus?: { state: Focus; now: number; dt: number }): void {
  const prop = (g.clickables ?? []).find((c) => c.alive() && (c.priority ?? 0) >= 2);
  // the lowest foot, skipping any with a guard up (as a player would) unless that's all there is: then it smacks the
  // raised shield, which cracks it and in the end breaks it (src/game/guardShield.ts)
  const ts = (g.feet ?? []).filter((f) => f.hittable).sort((a, b) => b.y - a.y);
  // a foot a boss has marked for a move (the Zombie Loafer's bite, a zombie's spreading bite) first, as a player would;
  // with more than one of a boss up (a second Zombie Loafer), the weakest of them before the rest of the field
  const marked = ts.find((f) => f.brain?.marked && !f.shielded);
  const extras = ts.filter((f) => f.isBossLike && !f.shielded && ts.some((o) => o !== f && o.type.id === f.type.id && (o.brain?.extraBoss || f.brain?.extraBoss)));
  const twins = extras.sort((a, b) => a.hp - b.hp)[0];
  // (no draw: the field alone picks the focus; only asked when it's the one smacked, so the time a focus goes unhurt
  // counts only while the bot is on it)
  const focused = focus && !marked && !twins ? focusOn(focus.state, ts, focus.now, focus.dt) : null;
  const t = marked ?? twins ?? focused ?? ts.find((f) => !f.shielded && !f.guardUp) ?? ts.find((f) => !f.shielded) ?? ts[0];
  if (prop && rng.play() < accuracy) {
    g.peel.pointer.x = prop.x;
    g.peel.pointer.y = prop.y;
    input.smack(prop.x, prop.y);
  } else if (t && rng.play() < accuracy) {
    g.peel.moveTo(t.cx, t.cy);
    input.smack(t.cx, t.cy);
  }
  if (g.run?.super >= 1 && (rng.play() < 0.05 || (g.feet ?? []).some((f) => f.alive && f.brain?.swordWindow))) input.slam();
}

type DealDamage = SimGame['combat']['dealDamage'];
type HitPizza = SimGame['combat']['hitPizza'];
type ApplyStomp = SimGame['combat']['applyStomp'];
type ShopFn = (...a: unknown[]) => unknown;

/** Play the run the host has begun (its game made, or about to be on the first step), to the end: the bot's moves,
 *  the shop log, the damage split, the watchdog and the result. The host puts its page back afterwards; a traced run's
 *  counting wrapper goes whatever happens (a run that fails to start too). */
export async function playSim(host: SimHost, opts: SimRun): Promise<SimResult> {
  const was = rng.play;
  try {
    return await playRun(host, opts);
  } finally {
    if (opts.trace) rng.play = was;
  }
}

async function playRun(host: SimHost, opts: SimRun): Promise<SimResult> {
  // momentum overrides: set once the run has started (a run that fails to start throws before them), and put back
  // when it's done
  const moBefore = { ...MOMENTUM };
  const { smackGain, slamGain, floor, drain, grace } = opts.momentum;
  const actRate = opts.bot === 'light' ? opts.lightRate : opts.bot === 'casual' ? CASUAL.rate : opts.rate;
  const aim = opts.bot === 'casual' ? CASUAL.accuracy : opts.accuracy;
  const errors: string[] = [];
  const t0 = host.realNow();
  let gameMs = 0;
  const step = () => {
    host.step();
    gameMs += opts.dt;
  };
  // tracing: count every random draw, by wave (0: before the run has a wave, as it starts), and where each came from
  // in the traced wave
  const draws: number[] = [];
  const where: Record<string, number> = {};
  const seq: string[] = [];
  const frames: string[] = [];
  // (the gameplay stream's draws, src/core/rng.ts)
  const seeded = rng.play;
  if (opts.trace) {
    const counted = () => {
      const w = host.core()?.run?.wave ?? 0;
      draws[w] = (draws[w] ?? 0) + 1;
      if (w === opts.trace) {
        const at = (new Error().stack ?? '').split('\n').slice(2, 5).map((l) => l.trim().replace(/^at /, '').replace(/\(?https?:\/\/[^/]+\/src\//, '').replace(/\?t=\d+/, '').replace(/\)$/, '')).join(' < ');
        where[at] = (where[at] ?? 0) + 1;
        if (seq.length < 30000) seq.push(`${Math.round(gameMs)}|${at}`);
      }
      return seeded();
    };
    rng.play = counted;
  }
  let g: SimGame | null = null;
  for (let i = 0; i < 600 && !(g?.run && (g.waveActive || g.inUpgrade)); i++) {
    step();
    g = host.core();
    if (i % 30 === 0) await host.yieldNow();
  }
  if (!g?.run) throw new Error('the game scene did not start');
  host.started?.();
  applyDevStart(g, opts);
  // (the start loop above may have begun the first wave: only its grace came from the unchanged numbers)
  if (floor !== undefined || drain !== undefined || grace !== undefined)
    tuneHeat(opts.heat, { ...(floor !== undefined ? { momentumFloor: floor } : {}), ...(drain !== undefined ? { momentumDrain: drain } : {}), ...(grace !== undefined ? { momentumGrace: grace } : {}) });
  if (smackGain !== undefined) MOMENTUM.smackGain = smackGain;
  if (slamGain !== undefined) MOMENTUM.slamGain = slamGain;
  gameMs = 0;
  const core = g;
  // where the damage comes from: smacks, the slam/ability, or the automatic sources (procs, cutters, burns…)
  const dmgBy: Record<string, number> = {};
  // …and by the STATS tab's tag (the topping, perk or kit that dealt it: perk:meteor, kit:woodfired…)
  const dmgTag: Record<string, number> = {};
  const split = { smack: 0, auto: 0, slam: 0, other: 0 };
  // this wave's: smack hits, smack and automatic damage, and momentum sampled each step in play
  const wv = { hits: 0, smack: 0, auto: 0, mo: 0, moN: 0 };
  // (the rules are the core's: src/core/combat.ts; its methods are wrapped on its own object, so its calls to itself
  // go through the wrappers too, as the scene's did)
  const combat = core.combat;
  const deal = combat.dealDamage;
  combat.dealDamage = function (this: unknown, f: FootState, amount: number, o: DamageOpts) {
    const before = f?.hp ?? 0;
    const r = deal.call(this as typeof combat, f, amount, o);
    const done = Math.max(0, before - Math.max(0, f?.hp ?? 0));
    if (done > 0) {
      dmgBy[o?.source ?? 'other'] = (dmgBy[o?.source ?? 'other'] ?? 0) + done;
      const tag = o?.tag ?? o?.source ?? 'other';
      dmgTag[tag] = (dmgTag[tag] ?? 0) + done;
      // the same test the scene uses for automatic damage (src/core/combat.ts dealDamage)
      const auto = !!o?.auto || AUTO_SOURCES.has(o?.source);
      const kind = o?.source === 'slam' ? 'slam' : auto ? 'auto' : o?.source === 'smack' || o?.source === 'splash' || o?.source === 'chain' || o?.source === 'explode' ? 'smack' : 'other';
      split[kind] += done;
      if (o?.source === 'smack') wv.hits++;
      if (kind === 'smack') wv.smack += done;
      else if (kind === 'auto') wv.auto += done;
    }
    return r;
  } as DealDamage;
  // where the slices go: by the foot that stomped (a turned foot marked 'zombie') or the move's
  // callout (a boss's bite, a munch…), split by whether a boss or mini-boss was on the field at the time
  const lostBy: Record<string, number> = {};
  let label = '';
  const hitPizza = combat.hitPizza;
  combat.hitPizza = function (this: unknown, p: PizzaState, n: number, l: string, c?: string, o?: { shield?: boolean }) {
    label = l;
    try {
      return hitPizza.call(this as typeof combat, p, n, l, c, o);
    } finally {
      label = '';
    }
  } as HitPizza;
  const applyStomp = combat.applyStomp;
  const slicesLeft = () => (core.pizzas ?? []).reduce((n, q) => n + (q.dead ? 0 : (q.slices ?? 0)), 0);
  // (a stomp shared out with the neighbours calls in again: count only the outer call)
  let depth = 0;
  combat.applyStomp = function (this: unknown, p: PizzaState, f: FootState | null, dmg: number, big: boolean) {
    if (depth) return applyStomp.call(this as typeof combat, p, f, dmg, big);
    const before = slicesLeft();
    depth++;
    let r;
    try {
      r = applyStomp.call(this as typeof combat, p, f, dmg, big);
    } finally {
      depth--;
    }
    const lost = before - slicesLeft();
    if (lost > 0) {
      const boss = (core.feet ?? []).some((o) => o.alive && o.isBossLike);
      const k = `${boss ? 'boss' : 'wave'}|${f ? `${f.zombified ? 'zombie ' : ''}${f.type.id}` : label || 'other'}`;
      lostBy[k] = (lostBy[k] ?? 0) + lost;
    }
    return r;
  } as ApplyStomp;
  // the most feet a boss had turned (the Zombie Loafer's zombies) at once
  let peakZombies = 0;
  if (opts.trace) {
    host.traceSmacks((x, y, blocked, result) => {
      if (core.run?.wave === opts.trace) frames.push(`${Math.round(gameMs)}|smack ${Math.round(x)},${Math.round(y)} ${blocked ?? ''} ${result ?? ''} r=${core.run.stats.radius}`);
    });
  }

  // the shop: income against prices when it first opens, and what the bot buys there
  let shopLog: ShopLog | null = null;
  let leftWith: { coins: number; wave: number } | null = null;
  // a counter pizza bought through the swap window: paid for once it's placed (the main loop logs it then)
  const pending: { pizza: { what: string; coins: number; bought: number } | null } = { pizza: null };
  // (the shop's commands are the core's: src/core/shop.ts; wrapped on its own object, so the screen's buttons and its
  // own calls go through them)
  const shop = core.shop as unknown as Record<string, ShopFn>;
  const spend = (name: string, what: (...a: never[]) => string) => {
    const fn = shop[name];
    shop[name] = function (this: unknown, ...a: unknown[]) {
      const before = core.run.coins;
      const bought = core.run.pizzasBought;
      const r = fn.apply(this, a);
      const paid = Math.round(before - core.run.coins);
      if (shopLog && paid > 0) shopLog.bought.push({ what: what(...(a as never[])), paid });
      else if (shopLog && name === 'buyPizza') {
        // (a free last-stand pizza is placed at once; one for a full table or a dead pizza's place waits for the swap)
        if (core.run.pizzasBought > bought) shopLog.bought.push({ what: what(...(a as never[])), paid: 0 });
        else pending.pizza = { what: what(...(a as never[])), coins: before, bought };
      }
      return r;
    };
  };
  spend('buy', (id: string) => `card:${UPGRADE_BY_ID[id]?.rarity}:${id}`);
  spend('buyPizza', (id: string) => `pizza:${id}`);
  spend('reheat', () => 'reheat');
  spend('heal', () => 'heal');
  spend('rebake', () => 'rebake');
  spend('reroll', () => 'reroll');
  // what the bot sells, and what it brings
  const sales = { toppings: 0, pizzas: 0, tips: 0 };
  const sale = (name: 'sellTopping' | 'sellPizza', what: (a: unknown) => string) => {
    const fn = shop[name];
    shop[name] = function (this: unknown, ...a: unknown[]) {
      const before = core.run.coins;
      const label = what(a[0]);
      const r = fn.apply(this, a);
      const got = Math.round(core.run.coins - before);
      if (got > 0) {
        shopLog?.sold.push({ what: label, got });
        if (name === 'sellTopping') sales.toppings++;
        else sales.pizzas++;
        sales.tips += got;
      }
      return r;
    };
  };
  sale('sellTopping', (id) => `topping:${String(id)}`);
  sale('sellPizza', (i) => `pizza:${core.pizzas[Number(i)]?.type.id}`);
  // the Golden Menu's buys and the crusts they cost, and the rerolls taken (free ones and the Golden Reroll too)
  const golden: Record<string, number> = {};
  let crustsSpent = 0;
  let rerolls = 0;
  const goldenFn = shop.golden;
  shop.golden = function (this: unknown, ...a: unknown[]) {
    const before = save.crusts;
    const r = goldenFn.apply(this, a);
    if (save.crusts < before) {
      golden[String(a[0])] = (golden[String(a[0])] ?? 0) + 1;
      crustsSpent += before - save.crusts;
      if (a[0] === GoldenId.Reroll) rerolls++;
      shopLog?.bought.push({ what: `golden:${String(a[0])}`, paid: 0 });
    }
    return r;
  };
  const rerollFn = shop.reroll;
  shop.reroll = function (this: unknown, ...a: unknown[]) {
    const free = core.freeRerollsLeft;
    const coins = core.run.coins;
    const r = rerollFn.apply(this, a);
    if (core.freeRerollsLeft < free || core.run.coins < coins) rerolls++;
    return r;
  };
  const shopNext = shop.next;
  shop.next = function (this: unknown, ...a: unknown[]) {
    leftWith = { coins: Math.round(core.run.coins), wave: core.run.wave };
    return shopNext.apply(this, a);
  };
  const logShop = (st: ShopState) => {
    const held = Math.round(st.coins);
    shopLog = {
      earned: leftWith && leftWith.wave === st.wave - 1 ? held - leftWith.coins : null,
      held,
      cards: st.cards.filter((c) => !c.free).map((c) => ({ rarity: c.rarity, price: c.price })),
      counter: st.offers.map((o) => ({ kind: o.kind, cost: o.cost })),
      reheat: st.table.filter((p) => p.reheat?.need).map((p) => p.reheat!.cost),
      heal: st.heal.cost,
      reroll: Number(/\d+$/.exec(st.rerollLabel)?.[0] ?? 0) * (/free/.test(st.rerollLabel) ? 0 : 1),
      reorder: st.reorder.cost,
      bought: [],
      sold: [],
    };
  };

  let actMs = 0;
  let checkMs = 0;
  let lastSig = '';
  let stillMs = 0;
  let waveStartMs = 0;
  // the bot's focus in a stand-off (a wave past FOCUS_MS), new each wave
  let focus = newFocus();
  let wave = core.run.wave;
  let lostAtWave = core.run.slicesLost ?? 0;
  const rows: WaveRow[] = [];
  let outcome: SimResult['outcome'] | null = null;
  let stall: SimResult['stall'];
  let steps = 0;

  const row = (w: number) => {
    const live = (core.pizzas ?? []).filter((p) => !p.dead);
    rows.push({
      wave: w,
      t: Math.round(gameMs / 1000),
      coins: Math.round(core.run.coins ?? 0),
      slices: live.reduce((n, p) => n + (p.slices ?? 0), 0),
      pizzas: live.length,
      toppings: Object.values(core.run.owned ?? {}).reduce((n: number, v) => n + Number(v), 0),
      lost: (core.run.slicesLost ?? 0) - lostAtWave,
      smackHits: wv.hits,
      smackDmg: Math.round(wv.smack),
      autoDmg: Math.round(wv.auto),
      momentum: wv.moN ? Math.round((wv.mo / wv.moN) * 1000) / 1000 : 1,
      ...(shopLog ? { shop: shopLog } : {}),
    });
    shopLog = null;
    pending.pizza = null;
    lostAtWave = core.run.slicesLost ?? 0;
    Object.assign(wv, { hits: 0, smack: 0, auto: 0, mo: 0, moN: 0 });
  };

  try {
    while (!outcome) {
      errors.push(...host.errors());
      if (errors.length) {
        outcome = 'error';
        break;
      }
      // the journey's end (the ending and its victory screen): a win
      if (core.flow.endingShown && wave >= opts.waves) {
        row(wave);
        outcome = 'reached';
        break;
      }
      if (core.over) {
        // the second chance offer and the run-end screens: give the UI a moment, then call it
        host.clearWindows();
        await host.yieldNow();
        if (core.over) {
          outcome = 'dead';
          break;
        }
      }
      // between waves (and now and then during one), let the page's own timers run and clear any windows
      if (core.inUpgrade || steps % 600 === 0) {
        if (core.inUpgrade && core.shop.cur?.state && !shopLog && core.shop.cur.state.wave === wave) logShop(core.shop.cur.state);
        const pp = pending.pizza;
        if (pp && core.run.pizzasBought > pp.bought) {
          (shopLog as ShopLog | null)?.bought.push({ what: pp.what, paid: Math.round(pp.coins - core.run.coins) });
          pending.pizza = null;
        }
        if (!host.clearWindows() && core.inUpgrade && core.shop.cur && actMs >= opts.rate) {
          actMs = 0;
          if (!shopOnce(core, opts.shop)) core.shop.next();
        }
        await host.yieldNow();
      }
      step();
      // tracing: the field's state each step of the traced wave (finding a change that draws no random number)
      if (opts.trace && core.run?.wave === opts.trace && frames.length < 20000)
        frames.push(`${Math.round(gameMs)}|${(core.feet ?? []).map((f) => `${f.type.id}:${Math.round(f.x)},${Math.round(f.y)},${Math.round(f.hp * 10)},${f.state},${Math.round((f.slowT ?? 0) * 100)},${Math.round((f.stunT ?? 0) * 100)}`).join(';')}|${Math.round(core.run.coins)}`);
      errors.push(...host.errors());
      actMs += opts.dt;
      checkMs += opts.dt;
      steps++;
      if (core.waveActive && !core.over && !core.inUpgrade && core.momentum) {
        wv.mo += core.momentum.mult();
        wv.moN++;
      }
      if (core.waveActive && !core.over && actMs >= actRate) {
        actMs = 0;
        if (opts.bot !== 'idle' && (!opts.idleFrom || wave < opts.idleFrom)) botSmack(core, aim, host, gameMs - waveStartMs >= FOCUS_MS ? { state: focus, now: gameMs, dt: actRate } : undefined);
      }
      const w = core.run?.wave ?? wave;
      if (w !== wave) {
        row(wave);
        wave = w;
        waveStartMs = gameMs;
        focus = newFocus();
        if (wave > opts.waves) {
          outcome = 'reached';
          break;
        }
      }
      // the watchdog: something must change every STALL_MS of game time
      if (checkMs >= 2000) {
        checkMs = 0;
        const boss = (core.feet ?? []).find((f) => f.alive && f.isBossLike);
        peakZombies = Math.max(peakZombies, (core.feet ?? []).filter((f) => f.alive && f.zombified).length);
        const sig = [wave, core.run.feetSmacked, core.run.slicesLost, Math.round(core.run.coins ?? 0), (core.feet ?? []).filter((f) => f.alive).length, boss ? Math.round(boss.hp) : -1, host.screen()].join('|');
        stillMs = sig === lastSig ? stillMs + 2000 : 0;
        lastSig = sig;
        const tooLong = gameMs - waveStartMs > WAVE_MS;
        if (stillMs >= STALL_MS || tooLong || host.realNow() - t0 > opts.maxRealMs) {
          outcome = 'stalled';
          stall = {
            screen: tooLong ? `${host.screen()} (wave over ${WAVE_MS / 60000} min)` : host.realNow() - t0 > opts.maxRealMs ? `${host.screen()} (real-time cap)` : host.screen(),
            detail: {
              waveActive: core.waveActive,
              inUpgrade: core.inUpgrade,
              queue: core.plan?.queue?.length,
              feet: (core.feet ?? []).filter((f) => f.alive).map((f) => `${f.type.id}:${f.state}${f.held ? ':held' : ''}${f.pinned ? ':pinned' : ''}${f.shielded ? ':shielded' : ''}${f.guardBroken ? ':guardbroken' : f.guardUp ? ':guardup' : ''}`),
              windows: host.windows(),
              snapshot: core.inUpgrade ? save.run : null,
            },
          };
        }
      }
    }
  } catch (e) {
    outcome = 'error';
    errors.push(String((e as Error)?.stack ?? e).split('\n').slice(0, 4).join(' | '));
  }

  const field = (core.feet ?? []).filter((f) => f.alive);
  const boss = field.find((f) => f.isBossLike);
  const result: SimResult = {
    opts,
    outcome: outcome ?? 'error',
    wave,
    gameSec: Math.round(gameMs / 1000),
    realMs: Math.round(host.realNow() - t0),
    waves: rows,
    boss: boss?.type.id ?? null,
    field: field.map((f) => f.type.id),
    table: (core.pizzas ?? []).map((p) => `${p.type?.id}${p.dead ? ':dead' : ''}`),
    owned: { ...(core.run.owned ?? {}) },
    crusts: Math.round(typeof core.run.crustsEarned === 'function' ? core.run.crustsEarned() : 0),
    error: errors[0],
    stall,
    damage: Object.fromEntries(Object.entries(dmgBy).map(([k, v]) => [k, Math.round(v)])),
    damageBy: Object.fromEntries(Object.entries(dmgTag).map(([k, v]) => [k, Math.round(v)])),
    split: { smack: Math.round(split.smack), auto: Math.round(split.auto), slam: Math.round(split.slam), other: Math.round(split.other) },
    // (every row is a wave that was cleared: the one a run dies in gets none)
    noSmackWaves: rows.filter((r) => r.smackHits === 0).length,
    guard: core.guardStats ? JSON.parse(JSON.stringify(core.guardStats)) : undefined,
    lostBy,
    peakZombies,
    golden,
    crustsSpent,
    rerolls,
    sales,
  };
  if (opts.trace) {
    rng.play = seeded;
    (result as unknown as Record<string, unknown>).trace = { draws, where, seq, frames };
  }
  // momentum's numbers put back
  tuneHeat(opts.heat, null);
  Object.assign(MOMENTUM, moBefore);
  return result;
}
