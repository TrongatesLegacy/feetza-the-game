// The shop and the table: a shop's deal (cards,
// the free one, Clearance, the counter's pizzas, the Golden Menu, Pizza Slots), its prices, its commands (buy,
// reroll, heal, rebake, reheat, reorder, buy a pizza, golden, slots, next) and the ShopState the shop's screen draws,
// built from this state alone; the pizzas put on the table, swapped and laid out; the toppings' one-time effects as
// they're bought; the milestones. Plain state; the screen and its windows are the view's (GameLook), called back
// with these commands.

import { MAX_PIZZAS, PIZZA_Y, W } from '../config';
import { ADDS_PIZZA, UPGRADES, UPGRADE_BY_ID } from '../content/toppingData';
import { PIZZAS, PIZZA_BY_ID, enhancedText } from '../content/pizzaData';
import type { PizzaType } from '../data/pizzaDefs';
import { Route } from '../data/pizzaNames';
import { PIZZERIA_SPECIAL_CHANCE, pickByTier, rollTier } from '../data/pizzaRarity';
import { COUNTER_PRICE, REHEAT_PRICE, REROLL_PRICE, waveGrowth } from '../data/prices';
import { WAVES_PER_STAGE } from '../data/stages';
import { CROWN_ID } from './legends11';
import { appraise } from './appraiser';
import { CROWN } from '../data/perkVocab';
import { OnPick, RARITY_DEFS, Rarity, UpgradeKind, boughtOf, hasDeal, kindOf, onPickOf, type Stats, type Upgrade } from '../data/upgrades';
import { ChargeFrom, DealRule, Price } from '../effects';
import { Rule } from '../effects/rule';
import { cardText, levelLine } from '../game/cardText';
import { freshKitShop } from '../game/kitState';
import { legendSpecialOpen } from '../game/legendary';
import { hasRule, perkValue, ruleAt, ruleOf, tableRule } from '../game/perkRules';
import { awardMilestones, backdropFor, bestRarity, rarityOpen, specialPrice } from '../game/Run';
import { cardCount, counterFreebie, counterPrice, dealBlock, dealCards, freeLunchReady, goldenPrice, happyHour, movePrice, rerollPrice, toppingPrice, usualCards } from '../game/shopDeals';
import { usesMeter } from '../game/abilities';
import { SELL_LIMIT, SELL_SFX, sellPizza as salePizza, sellTopping as saleTopping } from '../game/sellPrice';
import type { CounterSnap, RunSnapshot } from '../game/snapshot';
import { markToppingsSeen, nextLockedPizza, persist, save } from '../systems/save';
import { setupOf } from '../data/meta';
import { GOLDEN_MENU, GOLDEN_BY_ID, boughtActs, type GoldenDef } from '../data/goldenMenu';
import { Setup, type RunActData } from '../effects';
import { goldenText } from '../game/shopText';
import type { EmptySlot, GoldenItem, SellButton, ShopCard, ShopOffer, ShopPizza, ShopState, SlotSymbol, SlotsResult, YourTopping } from '../ui/shopTypes';
import { CAP_SOURCE } from '../effects/ledger';
import { readSource } from '../effects/source';
import type { PickOption } from '../ui/pickWindows';
import type { FootState } from './foot';
import type { Game } from './game';
import type { PizzaState } from './pizza';
import { pick, rng, shuffle } from './rng';
import { takeBuyout } from './bosses/act10';

/** A pizza at the shop counter (saved with the run). */
export type CounterOffer = CounterSnap & { kind: NonNullable<CounterSnap['kind']> };

/** A Pizza Slots pull paid in Golden Crusts. */
export const SLOTS_CRUSTS = 40;
/** One machine's prizes (each shop rolls its own). */
interface SlotsTable {
  tips: number;
  slices: 'full' | 'four';
  crusts: number;
  legendary: boolean;
}

/** The shop that's open: its cards, what's sold, the counter, the Golden Menu pick, Pizza Slots, the reorder, and
 *  the ShopState last drawn. */
export interface ShopRun {
  state: ShopState;
  cards: Upgrade[];
  sold: Set<string>;
  free: string | null;
  bossReward: boolean;
  counter: CounterOffer[];
  goldenBought?: GoldenItem['id'];
  lastStand: boolean;
  boughtOut?: boolean;
  slots?: { used: boolean; result: SlotsResult | null; table?: SlotsTable };
  reorderPaid?: boolean;
  reordering?: boolean;
}

/** The windows the shop opens (the view's: src/ui/pickWindows.ts, src/ui/ui.ts), called back with the choice. */
export interface PickWindowOpts {
  title: string;
  rarity: Upgrade['rarity'];
  options: PickOption[];
  onPick: (id: string) => void;
}
export interface SwapPickerOpts {
  id: string;
  name: string;
  perk: string;
  cost: number;
  coins: number;
  canAdd: boolean;
  current: { id: string; name: string; perk: string; slices: number; max: number; dead: boolean; crumbles: boolean; stale: boolean; fresh: number; freshOn: boolean }[];
  /** -1: a new plate. */
  onChoose: (index: number) => void;
}

/** The freshness each seat's pizza starts a new run with (by seat, round the table). */
export const FRESH_START = [10, 8, 6, 9, 7];

/** `n` pizzas from the ones unlocked, drawn from the gameplay stream: each unlocked one once before any comes again. */
export function randomLineup(n: number): string[] {
  const pool = [...save.unlockedPizzas];
  const out: string[] = [];
  while (out.length < n) {
    if (!pool.length) pool.push(...save.unlockedPizzas);
    out.push(pool.splice(Math.floor(rng.play() * pool.length), 1)[0]);
  }
  return out;
}

/** Game ms the shop's table shows a pizza crumbling away (Next Wave pressed) before the shop closes. */
export const CRUMBLE_MS = 1100;

export class Shop<F extends FootState, P extends PizzaState> {
  private readonly g: Game<F, P>;
  /** The shop that's open (null between shops). */
  cur: ShopRun | null = null;
  /** The shop a Continue resumes into (cards, purchases, counter). */
  restored: { counter: RunSnapshot['counter']; shop: RunSnapshot['shop'] } | null = null;
  healCost = 30;
  /** Rebakes bought this run (the first is cheaper). */
  rebakes = 0;
  /** Next Wave pressed with a pizza crumbling (CRUMBLE_MS): the shop's commands are off till it closes. */
  leaving = false;
  /** A Pick or Peel Roulette window is open. */
  pickOpen = false;
  /** A topping a Pizza Slots win is offering (set while the prize is drawn). */
  private slotsOffer: NonNullable<SlotsResult['offer']> | null = null;

  constructor(g: Game<F, P>) {
    this.g = g;
  }

  /** A new run. */
  reset(): void {
    this.cur = null;
    this.restored = null;
    this.healCost = 30;
    this.rebakes = 0;
    this.pickOpen = false;
    this.leaving = false;
  }

  // ——— Pizzas ———
  /** A new run's table: `ids` round it, each with the run's slices and its seat's freshness (FRESH_START). */
  startTable(ids: string[]): void {
    const slices = setupOf(save.meta, Setup.Slices);
    ids.forEach((id, i) => this.addPizza(id, slices, false, FRESH_START[i % FRESH_START.length]));
    this.layoutPizzas(false);
  }

  addPizza(id: string, slices: number, animate: boolean, fresh?: number, exact = false): P {
    const type = PIZZA_BY_ID[id];
    // Meat Feast's extra slices, Lahmacun's fewer (never below its floor)
    const more = perkValue(type.perk, Rule.MoreSlices);
    const fewer = perkValue(type.perk, Rule.FewerSlices);
    let n = exact ? slices : more !== undefined ? slices + more : fewer !== undefined ? Math.max(perkValue(type.perk, Rule.FewerSlices, 'b') ?? 1, slices - fewer) : slices;
    n = Math.max(1, n);
    const p = this.g.host.makePizza(type, W / 2, PIZZA_Y, 0.8, n);
    p.freshOn = this.g.run.heatStats.freshDrain > 0 && !hasRule(p, Rule.NeverStale);
    p.maxFresh = 10 + (this.g.run.stats?.freshBonus ?? 0);
    p.setFresh(fresh ?? p.maxFresh);
    if (hasRule(p, Rule.Seasons) && p.flags.season === undefined) p.flags.season = 0;
    this.g.perkKit.placed(p, !exact);
    this.g.pizzas.push(p);
    if (animate) this.g.look.pizzaArrives(p);
    return p;
  }

  layoutPizzas(animate = true): void {
    const n = this.g.pizzas.length;
    // a full table pulls in a little so the end pizzas' captions clear the corner buttons
    const spacing = Math.min(520, (n >= 5 ? 1560 : 1700) / n);
    const s = Math.min(0.82, (spacing / 496) * 0.92);
    this.g.pizzas.forEach((p, i) => {
      p.x = W / 2 + (i - (n - 1) / 2) * spacing;
      p.scale = s;
      this.g.look.layout(p, animate);
    });
  }

  // ——— Shop ———
  /** A pizza at the counter: the counter's base (COUNTER_PRICE in src/data/prices.ts: a base, so much a pizza bought
   *  and so much a wave) times its tier's (Common the cheapest, Legendary the dearest); with no pizza, the base itself
   *  (P Slots' pull). */
  pizzaPrice(p?: PizzaType): number {
    const c = COUNTER_PRICE;
    const base = (c.base + c.perPizza * this.g.run.pizzasBought + waveGrowth(this.g.run.wave, c.perWave, c.latePerWave)) * (p ? RARITY_DEFS[p.rarity].pizza.counter : 1);
    return Math.round((base * (1 - this.g.run.stats.counterDiscount)) / 5) * 5;
  }

  /** Reheating one pizza: by the freshness it's missing and the wave (REHEAT_PRICE), so a top-up is cheap and a rescue
   *  isn't. */
  reheatCost(p: P): number {
    const missing = Math.max(0, p.maxFresh - p.fresh);
    const each = REHEAT_PRICE.base + waveGrowth(this.g.run.wave, REHEAT_PRICE.perWave, REHEAT_PRICE.latePerWave);
    return this.boughtOut(Math.max(5, Math.round((each * missing) / 5) * 5));
  }

  /**
   * Two pizzas from your unlocked pool, plus sometimes a Chef's Special: a locked pizza that's unlocked for good when
   * bought. Everything is dealt by rarity (src/data/pizzaRarity.ts): the tier is rolled first (Common 60, Rare 28,
   * Epic 10, Legendary 2, among the tiers there are to deal), then a pizza of it. The special's slot now and then deals
   * a locked Common or Rare Pizzeria pizza instead, at a high tip price. Once every special is unlocked, that slot
   * offers a pizza you own with its perk enhanced instead.
   */
  rollCounterOffers(): CounterOffer[] {
    const alive = new Set(this.g.alivePizzas().map((p) => p.type.id));
    const onTable = new Set(this.g.pizzas.map((p) => p.type.id));
    const wave = this.g.run.wave;
    const rarity = (id: string) => PIZZA_BY_ID[id].rarity;
    // toast pizzas can come back; ones not on the table at all come first
    const owned = save.unlockedPizzas.filter((id) => !alive.has(id) && PIZZA_BY_ID[id]);
    const offers: CounterOffer[] = [];
    for (let i = 0; i < 2; i++) {
      const left = owned.filter((id) => !offers.some((o) => o.id === id));
      const away = left.filter((id) => !onTable.has(id));
      const id = pickByTier(away.length ? away : left, rarity);
      if (!id) break;
      const p = PIZZA_BY_ID[id];
      offers.push({ id, name: p.name, perk: p.perkText, cost: this.pizzaPrice(p), kind: 'pizza' });
    }
    // Chef's Favourite: a Chef's Special is always on the counter
    if (offers.length < 2 || rng.play() < 0.5 || this.g.run.deal(DealRule.ChefsSpecial)) {
      const p = this.rollSpecial([]);
      if (p) {
        offers.push({ id: p.id, name: p.name, perk: p.perkText, cost: specialPrice(this.pizzaPrice(p), p, wave), kind: 'special' });
        save.specialSeen[p.id] = (save.specialSeen[p.id] ?? 0) + 1;
        persist();
      } else {
        const pool = save.unlockedPizzas.filter((id) => !alive.has(id) && PIZZA_BY_ID[id] && !offers.some((o) => o.id === id));
        const e = pickByTier(pool, rarity);
        if (e) {
          const q = PIZZA_BY_ID[e];
          offers.push({ id: q.id, name: q.name, perk: enhancedText(q.perk), cost: specialPrice(this.pizzaPrice(q), q, wave), kind: 'enhanced' });
        }
      }
    }
    return offers;
  }

  /**
   * A Chef's Special for the counter (null when there's none left to deal): a locked special, by rarity. Epics turn up
   * from the wave 5 boss shop, as epic toppings do; a legendary special only in its own act's stages, from the act's
   * second stage on (src/game/legendary.ts).
   * When the roll lands on Common or Rare, now and then a locked Pizzeria pizza of that tier comes instead.
   */
  rollSpecial(skip: string[]): PizzaType | null {
    const wave = this.g.run.wave;
    const locked = (route: PizzaType['route']) => PIZZAS.filter((p) => p.route === route && !save.unlockedPizzas.includes(p.id) && !skip.includes(p.id));
    // (a Legendary only in its own act's stages, from the act's second stage on: src/game/legendary.ts)
    const specials = locked('special').filter((p) => (p.rarity === Rarity.Legendary ? legendSpecialOpen(p, wave) : rarityOpen(p.rarity, wave)));
    const pizzeria = locked('pizzeria').filter((p) => Rarity.atMost(p.rarity, Rarity.Rare));
    const tier = rollTier([...specials, ...pizzeria].map((p) => p.rarity));
    const fromPizzeria = pizzeria.filter((p) => p.rarity === tier);
    if (fromPizzeria.length && rng.play() < PIZZERIA_SPECIAL_CHANCE) return pick(fromPizzeria);
    // otherwise a real special: of the tier rolled, or (none of it left) the tier rolled again among the specials
    return pickByTier(specials.filter((p) => p.rarity === tier).length ? specials.filter((p) => p.rarity === tier) : specials, (p) => p.rarity);
  }

  /** Last pizza standing: the shop opened with one pizza left and none has been added yet. */
  lastStandOpen(): boolean {
    return !!this.cur?.lastStand && this.g.alivePizzas().length < 2;
  }

  /** What a counter offer costs right now: at last pizza standing the regular pizzas are free and the special half price. */
  offerPrice(o: CounterOffer): number {
    // shop toppings: Premium Menu, Owner's Discount, Chef's Favourite, and the free pizzas
    const cost = counterPrice(this.g.run, o.cost, o.kind);
    if (!this.lastStandOpen()) return this.boughtOut(cost);
    return o.kind === 'pizza' ? 0 : Math.round(cost / 2 / 5) * 5;
  }

  open(bossReward: boolean, keepCards?: { cards: Upgrade[]; sold: Set<string>; free: string | null; goldenBought?: GoldenItem['id']; lastStand?: boolean }, title?: string): void {
    if (this.g.over) return;
    // a new stage next: first let go of the art it won't need
    if ((this.g.run.wave + 1 - 1) % WAVES_PER_STAGE === 0) this.g.host.evictArt(this.g.run.wave + 1);
    this.g.host.warmFeet(this.g.run.wave + 1);
    // the next stage's backdrop: build its live textures while the shop is up, not as its first wave starts
    const nextBd = backdropFor(this.g.run.wave + 1);
    // (decoded from its pre-built pack first when it has one: then nothing is painted)
    if (nextBd !== this.g.backdrop) this.g.look.prepareStage(nextBd);
    this.g.inUpgrade = true;
    // the shop's perk texts count with the wave coming up (Tuna & Sweetcorn)
    this.g.syncPerkWave(this.g.run.wave + 1);
    this.g.look.shopEntered();
    const tableFull = this.g.pizzas.length >= MAX_PIZZAS && !this.g.pizzas.some((p) => p.dead);
    const exclude = tableFull ? [...ADDS_PIZZA] : [];
    let cards = keepCards?.cards;
    let free = keepCards?.free ?? null;
    // From the Future (Booster Gouda) showed these as the wave began
    const future = !bossReward ? this.g.heroT.shop : null;
    this.g.heroT.shop = null;
    // a new shop: its deals start over (a resumed shop keeps them, even one saved with no cards left)
    if (!keepCards && !this.restored?.shop) {
      this.g.run.kit.shop = freshKitShop();
      // (each pizza as the shop opened: slices and freshness bought back here add at most half their cost to what it
      // sells for, src/game/sellPrice.ts; saved with its flags)
      for (const p of this.g.pizzas) {
        this.asOpened(p);
        // (bought in an earlier shop now, whatever the wave: The Appraiser's 125% may apply)
        delete p.flags.boughtWave;
      }
    }
    if (!cards) {
      // (a shop's first deal: Exclusive Menu's guaranteed card is in it, and kept with the shop's deals)
      const deal = future ?? dealCards(this.g.run, { boss: bossReward, exclude });
      cards = deal.cards;
      this.g.run.kit.shop.exclusive = deal.exclusive;
      // boss loot: the lowest-rarity pick dealt is free (a random one of them when several share it) ·
      // Birthday Cake: every 5th wave a random card is free (enhanced: every 3rd)
      const every = tableRule(this.g.run.enhancedPerks, Rule.FreeEvery);
      // (never the Late Menu's card or a Prime level: they're the late game's tip sink)
      const usual = cards.filter((u) => !u.lateMenu && !this.g.run.primeNext(u));
      if (bossReward && usual.length) {
        const rank: Record<Rarity, number> = { common: 0, rare: 1, epic: 2, legendary: 3 };
        const low = Math.min(...usual.map((u) => rank[u.rarity]));
        free = pick(usual.filter((u) => rank[u.rarity] === low)).id;
      }
      else if (this.g.run.stats.freeTopping && this.g.run.wave % every === every - 1 && usual.length) free = pick(usual).id;
    }
    if (!keepCards) this.pickDeed(cards, free, new Set());
    if (!keepCards) this.pickClearance(cards, free, new Set());
    const restored = this.restored?.counter.length ? this.restored.counter.map((o) => ({ ...o, kind: o.kind ?? (o.trial ? 'special' : 'pizza') }) as CounterOffer) : null;
    const counter = this.cur?.counter && this.cur.state.wave === this.g.run.wave ? this.cur.counter : restored ?? this.rollCounterOffers();
    // a bought-out shop stays bought out through Save & Menu
    const restoredBuyout = !!this.restored?.shop?.boughtOut;
    const restoredSlots = !!this.restored?.shop?.slotsUsed;
    // Your Table's reorder, paid for once a shop: kept through Save & Menu (and when the shop comes back after a pick)
    const reorderPaid = (!!this.cur?.reorderPaid && this.cur.state?.wave === this.g.run.wave) || !!this.restored?.shop?.reorderPaid;
    this.restored = null;
    // one pizza left: a free one from the counter, and Next Wave waits for it
    const lastStand = keepCards?.lastStand ?? (this.g.alivePizzas().length === 1 && counter.some((o) => o.kind === 'pizza'));
    // the Sole Proprietor bought this shop out (wave 95): every price is doubled
    const buyout = takeBuyout();
    const boughtOut = !!this.cur?.boughtOut || buyout || restoredBuyout;
    // Pizza Slots: one pull a shop, kept through Save & Menu (a resumed shop shows the machine as pulled)
    const slotsUsed = !!this.cur?.slots?.used && this.cur.state?.wave === this.g.run.wave ? true : restoredSlots;
    this.cur = { state: null as unknown as ShopState, cards, sold: keepCards?.sold ?? new Set(), free, bossReward, counter, goldenBought: keepCards?.goldenBought, lastStand, boughtOut, slots: slotsUsed ? { used: true, result: this.cur?.slots?.result ?? null } : undefined, reorderPaid };
    if (boughtOut) title = title ?? 'BOUGHT OUT! EVERY PRICE ×2';
    this.recrown();
    this.g.saves.save();
    const state = this.shopState(title);
    this.cur.state = state;
    this.g.look.shopOpened(state);
    // a Pick or Peel Roulette bought before a reload is still waiting
    if (this.g.run.kit.pendingPick) this.g.clock.after(300, () => this.openPending());
    if (cards.some((u) => kindOf(u) !== UpgradeKind.Permanent)) this.g.flow.introCard('kinds');
    // a Sell button showing for the first time (a topping that can be sold, or a second live pizza)
    if (this.yourToppings().some((y) => y.sell) || this.g.alivePizzas().length > 1) this.g.flow.introCard('sell');
    // (an item on offer is one the crusts banked can pay for)
    if (this.cur.state.golden.some((g) => g.available)) this.g.flow.introCard('golden');
    if (counter.some((o) => PIZZA_BY_ID[o.id] && PIZZA_BY_ID[o.id].rarity !== Rarity.Common)) this.g.flow.introCard('tiers');
    // a pizza eaten: the rebake card (which tells of the crumble too, so the crumble card isn't needed after it); the
    // crumble card for a player who saw the rebake card before eaten pizzas crumbled, and on Inferno (no rebake)
    if (this.g.pizzas.some((p) => p.dead)) {
      const noRebake = this.g.run.heatStats.noRebake;
      const crumbling = this.g.pizzas.some((p) => this.crumbles(p));
      if (crumbling && !noRebake && !save.seenIntros.includes('rebake') && !save.seenIntros.includes('crumble')) save.seenIntros.push('crumble');
      if (!noRebake) this.g.flow.introCard('rebake');
      if (crumbling) this.g.flow.introCard('crumble');
    }
  }

  /** Clearance Rack: one card that isn't free is half price. */
  pickClearance(cards: Upgrade[], free: string | null, sold: Set<string>): void {
    const k = this.g.run.kit.shop;
    if (!this.g.run.deal(DealRule.Clearance) || (k.clearance && k.clearance !== free && cards.some((u) => u.id === k.clearance))) return;
    // (never the Late Menu's card: the late game's tip sink)
    const pool = cards.filter((u) => u.id !== free && u.id !== k.deed && !sold.has(u.id) && !u.lateMenu);
    k.clearance = pool.length ? pick(pool).id : null;
  }

  /** The Proprietor's Deed (Stat.FreeItem): one card free in every shop, until it's taken (src/core/legends10.ts). */
  pickDeed(cards: Upgrade[], free: string | null, sold: Set<string>): void {
    const k = this.g.run.kit.shop;
    if (!this.g.run.stats.freeItem || k.deedTaken) {
      if (!k.deedTaken) k.deed = null;
      return;
    }
    if (k.deed && cards.some((u) => u.id === k.deed) && !sold.has(k.deed)) return;
    k.deed = this.g.perkKit.legends.act10.deedPick(cards.filter((u) => !u.lateMenu), { free, exclusive: k.exclusive, sold, clearance: k.clearance });
  }

  /** A card's price now, with the shop toppings (and free if it's on the house). */
  cardPrice(u: Upgrade): { price: number; full: number; free: boolean } {
    const sh = this.cur;
    const deed = this.g.run.kit.shop;
    const free = !!sh && (sh.free === u.id || (deed.deed === u.id && !deed.deedTaken && this.g.run.stats.freeItem) || freeLunchReady(this.g.run));
    const p = toppingPrice(this.g.run, u);
    // Act 10: the Sole Proprietor bought this shop out
    return { ...p, price: free ? 0 : this.boughtOut(p.price), free };
  }

  /** The table as the shop draws it (and the enhance picker). */
  shopPizzas(): ShopPizza[] {
    const reheatOn = this.g.run.heatStats.freshDrain > 0;
    const healOne = this.boughtOut(this.healOnePrice());
    return this.g.pizzas.map((p) => {
      const cost = this.reheatCost(p);
      const needs = reheatOn && p.freshOn && !p.dead && p.fresh < p.maxFresh;
      return {
        id: p.type.id,
        name: p.type.name,
        perk: p.perkText,
        now: p.dead || p.stale ? null : this.g.perkKit.perkNow(p),
        basePerk: p.basePerkLine,
        enhancedPerk: p.enhancedLine,
        enhanced: p.enhanced && !p.dead,
        crowned: !!p.flags.crowned,
        slices: p.slices,
        max: p.maxSlices - p.overSlices,
        fresh: p.fresh,
        maxFresh: p.maxFresh,
        freshOn: p.freshOn,
        stale: p.stale,
        dead: p.dead,
        fate: !p.dead ? null : this.crumbles(p) ? 'crumbles' : 'returns',
        reheat: reheatOn ? { cost, can: needs && this.g.run.coins >= cost, need: needs } : null,
        rebake: p.dead && !this.g.run.heatStats.noRebake ? { cost: this.boughtOut(this.rebakePrice(p)), can: this.g.run.coins >= this.boughtOut(this.rebakePrice(p)) } : null,
        rarity: p.type.rarity,
        heal: { cost: healOne, can: !p.dead && p.slices < p.maxSlices && this.g.run.coins >= healOne, need: !p.dead && p.slices < p.maxSlices },
        neverStale: hasRule(p, Rule.NeverStale),
        freshness: reheatOn,
        sell: this.pizzaSell(p),
      };
    });
  }

  shopState(title?: string): ShopState {
    const r = this.g.run;
    const sh = this.cur!;
    // every topping dealt counts as seen (the Pizzeria's Toppings tab)
    markToppingsSeen(sh.cards.map((u) => u.id));
    const happy = happyHour(r);
    const cards: ShopCard[] = sh.cards.map((u) => {
      const lvl = r.level(u.id);
      const k = kindOf(u);
      const cp = this.cardPrice(u);
      // (a card bought up to its cap reads as its last level, not one past it)
      const text = cardText(u, Math.min(lvl + 1, Math.max(1, r.maxLevel(u))));
      const tag = r.kit.shop.clearance === u.id ? 'HALF PRICE' : happy ? 'HAPPY HOUR' : cp.price < cp.full ? 'SALE' : null;
      return {
        id: u.id,
        name: u.name,
        icon: u.icon,
        rarity: u.rarity,
        kind: k,
        desc: text.up,
        downside: text.down,
        lvl: levelLine(u, lvl, r.maxLevel(u)),
        price: cp.price,
        was: cp.full,
        free: cp.free,
        tag: tag && !cp.free && cp.price < cp.full ? { text: tag, kind: 'sale' } : undefined,
        exclusive: r.kit.shop.exclusive.includes(u.id),
        late: u.lateMenu ? 'menu' : r.primeNext(u) ? 'prime' : undefined,
        sold: sh.sold.has(u.id),
      };
    });
    const next = nextLockedPizza(PIZZAS);
    // the Golden Menu (src/data/goldenMenu.ts): each item's price, text and whether it's on offer, from what it declares
    const golden: GoldenItem[] = GOLDEN_MENU.map((g) => this.goldenItem(g));
    // Golden Ticket, Owner's Discount; Royal Wedding
    for (const g of golden) g.cost = Math.max(1, Math.round(goldenPrice(r, g.cost) * this.g.perkKit.goldenMult()));
    for (const g of golden) g.available = g.available && save.crusts >= g.cost;
    // one Golden Menu pick per shop: once something is bought, the rest wait for the next shop
    const picked = this.cur?.goldenBought;
    if (picked) for (const g of golden) {
      g.available = false;
      g.note = g.id === picked ? 'Bought this shop' : 'One per shop';
    }
    const lastStand = this.lastStandOpen();
    const offers: ShopOffer[] = sh.counter.map((o) => ({
      id: o.id,
      name: o.name,
      perk: o.perk,
      cost: this.offerPrice(o),
      fullCost: o.cost,
      kind: o.kind,
      rarity: PIZZA_BY_ID[o.id]?.rarity ?? Rarity.Common,
      fromPizzeria: o.kind === 'special' && PIZZA_BY_ID[o.id]?.route === Route.Pizzeria,
      basePerk: o.kind === 'enhanced' ? PIZZA_BY_ID[o.id]?.perkText : undefined,
    }));
    return {
      title: title ?? (lastStand ? 'ONE PIZZA LEFT' : this.cur?.bossReward ? 'BOSS LOOT!' : `WAVE ${r.wave} CLEARED!`),
      sub: lastStand ? 'Add another pizza before the next wave: one is on the house' : sh.boughtOut ? 'The Sole Proprietor owns this shop now: everything costs double' : this.cur?.bossReward ? 'One pick is on the house' : 'Spend your tips on toppings and pizzas, or bank them',
      wave: r.wave,
      coins: r.coins,
      crusts: save.crusts,
      cards,
      empty: this.emptySlots(),
      rerollLabel: `${this.restockOpen() ? 'RESTOCK' : 'REROLL'} · ${this.g.freeRerollsLeft > 0 ? `${this.g.freeRerollsLeft} free` : this.rerollCost()}`,
      // (nothing left to reroll once every card on the counter has been bought)
      canReroll: (sh.cards.some((u) => !sh.sold.has(u.id)) || this.restockOpen()) && (this.g.freeRerollsLeft > 0 || r.coins >= this.rerollCost()),
      reorder: { cost: this.boughtOut(movePrice(r)), paid: !!sh.reorderPaid, on: !!sh.reordering, can: !!sh.reorderPaid || r.coins >= this.boughtOut(movePrice(r)) },
      table: this.shopPizzas(),
      tableFull: this.g.pizzas.length >= MAX_PIZZAS,
      offers,
      heal: { cost: this.boughtOut(this.healPrice()), can: this.g.alivePizzas().some((p) => p.slices < p.maxSlices) && r.coins >= this.boughtOut(this.healPrice()) },
      slots: this.slotsShown() ? { cost: this.slotsCost(), can: !sh.slots?.used && r.coins >= this.slotsCost(), crustCost: SLOTS_CRUSTS, canCrusts: !sh.slots?.used && save.crusts >= SLOTS_CRUSTS, used: !!sh.slots?.used, result: sh.slots?.result ?? null, pays: this.slotsPays() } : null,
      lastStand,
      yours: this.yourToppings(),
      golden,
      // bank already holds this run's boss and event crusts; only the end-of-run part is still to come
      progress: { runCrusts: r.crustsEarned(this.g.figOnTable()), bank: save.crusts - r.bankedCrusts, next: next ? { name: next.name, cost: next.cost } : null },
    };
  }

  /** Every topping you own, armed consumables, and used ones waiting to come back. */
  yourToppings(): YourTopping[] {
    const r = this.g.run;
    const out: YourTopping[] = Object.entries(r.owned)
      .filter(([id, lvl]) => UPGRADE_BY_ID[id] && lvl > 0)
      .map(([id, lvl]) => ({ id, lvl, armed: false, back: null, max: r.maxLevel(UPGRADE_BY_ID[id]), sell: this.toppingSell(id) }));
    for (const id of r.armed) if (UPGRADE_BY_ID[id]) out.push({ id, lvl: 1, armed: true, back: null, sell: this.toppingSell(id) });
    for (const [id, w] of Object.entries(r.cooldowns)) if (UPGRADE_BY_ID[id] && w > r.wave && !r.armed.includes(id)) out.push({ id, lvl: 0, armed: false, back: w });
    return out;
  }

  refresh(): void {
    if (!this.cur) return;
    // The Appraiser's seal: on the pizza that would sell for the most now (src/core/appraiser.ts)
    appraise(this.g.pizzas, this.g.run.deal(DealRule.CarryLevels) > 0, (p) => this.pizzaSellPrice(p));
    this.cur.state = this.shopState(this.cur.state.title === 'WELCOME BACK!' || this.cur.state.title.endsWith('STOCK UP') ? this.cur.state.title : undefined);
    this.g.look.shopChanged(this.cur.state);
    this.g.saves.save();
  }

  buy(id: string): void {
    if (this.leaving) return;
    const sh = this.cur;
    const u = UPGRADE_BY_ID[id];
    if (!sh || !u || sh.sold.has(id)) return;
    const cp = this.cardPrice(u);
    const price = cp.price;
    if (this.g.run.coins < price) return;
    this.g.run.coins -= price;
    const k = this.g.run.kit;
    if (sh.free === id) sh.free = null;
    // The Proprietor's Deed: its card this shop is taken
    else if (k.shop.deed === id && !k.shop.deedTaken && this.g.run.stats.freeItem) k.shop.deedTaken = true;
    // Free Lunch: this one's on the house (until the next ten waves)
    else if (cp.free && freeLunchReady(this.g.run)) k.freeLunchAt = dealBlock(this.g.run.wave);
    sh.sold.add(id);
    k.shop.bought++;
    if (!k.shop.levelled.includes(id)) k.shop.levelled.push(id);
    // the Toppings tab counts the runs each topping was bought in
    if (!this.g.run.bought.includes(id)) {
      this.g.run.bought.push(id);
      save.toppingRuns[id] = (save.toppingRuns[id] ?? 0) + 1;
      persist();
    }
    const had = this.g.run.level(id) > 0;
    // Trade-In: a sale's 25% off went on this card (one a sale; a free card doesn't use it)
    if (!cp.free && k.shop.tradeIns > 0 && this.g.run.shopPrice(Price.TradeIn)) k.shop.tradeIns--;
    this.applyUpgrade(u, { paid: price });
    // what was paid on it (its card and every level since; a one-use topping's while it's armed): what it sells for
    // (a first level starts it afresh, whatever an earlier copy, gone some other way, left behind)
    if (kindOf(u) !== UpgradeKind.Consumable) k.paid[id] = (had ? (k.paid[id] ?? 0) : 0) + price;
    else if (this.g.run.armed.includes(id)) k.paid[id] = price;
    // The Appraiser: the levels of a topping sold in this shop pass to it, if it levels up (up to its most)
    this.carryLevels(u);
    // Stockroom Key: the first card bought in each shop is back on the shelf (or a fresh one in its place)
    if (this.g.run.deal(DealRule.Restock) && !k.shop.restocked && !hasDeal(u, DealRule.Restock)) {
      k.shop.restocked = true;
      if (this.g.run.offerable(u, this.g.run.wave)) sh.sold.delete(id);
      else {
        // (a restock isn't a reroll: restocking Exclusive Menu's card deals another guaranteed one in its place)
        const was = k.shop.exclusive.includes(id);
        const fresh = dealCards(this.g.run, { n: 1, exclude: sh.cards.map((c) => c.id), guarantee: was }).cards[0];
        if (fresh) {
          sh.cards = sh.cards.map((c) => (c.id === id ? fresh : c));
          if (was) k.shop.exclusive = k.shop.exclusive.map((x) => (x === id ? fresh.id : x));
        }
      }
      this.g.look.toast(null, 'RESTOCKED', 'The Stockroom Key put a card back on the shelf');
    }
    this.refresh();
  }

  /** paid: what it cost (a Pick refunds it if there's nothing to pick) · bonus: Buy One Get One's free level (no one-time costs). */
  applyUpgrade(u: Upgrade, o: { paid?: number; bonus?: boolean } = {}): void {
    const k = kindOf(u);
    if (!o.bonus) this.g.look.sfx('sfx_upgrade');
    if (k !== UpgradeKind.Consumable) this.g.run.owned[u.id] = (this.g.run.owned[u.id] ?? 0) + 1;
    const onPick = onPickOf(u);
    if (onPick === OnPick.HealAll2) {
      for (const p of this.g.alivePizzas()) this.g.healPizza(p, 2);
      if (k === UpgradeKind.Consumable) this.g.run.consume(u.id);
    }
    if (onPick === OnPick.Arm) this.g.run.armed.push(u.id);
    // a Pick or Peel Roulette waits (saved with the run) until its choice is made
    if (onPick === OnPick.Pick) {
      this.g.run.consume(u.id);
      this.g.run.kit.pendingPick = { id: u.id, paid: o.paid ?? 0 };
      this.openPending();
    }
    if (onPick === OnPick.Roulette) {
      this.g.run.kit.pendingPick = { id: u.id, paid: o.paid ?? 0 };
      this.openPending();
    }
    // the Saffron Crown: the pizza to crown is chosen now (saved with the run until it is)
    if (onPick === OnPick.Crown) {
      this.g.run.kit.pendingPick = { id: u.id, paid: o.paid ?? 0 };
      this.openPending();
    }
    if (onPick === OnPick.Bogo) this.g.run.kit.bogo = 'ready';
    // (a gift as it's bought, Extra Crispy's slice and Fridge Magnet's top-up: not again for a level already paid out
    // before it was sold, so selling and buying back never farms it)
    const regift = k !== UpgradeKind.Consumable && this.g.run.level(u.id) <= (this.g.run.kit.soldTops[u.id] ?? 0);
    if (onPick === OnPick.Crispy && !regift) {
      // Extra Crispy: the pizza with the fewest slices to its name gets one more
      const p = [...this.g.alivePizzas()].sort((a, b) => a.maxSlices - b.maxSlices)[0];
      if (p) {
        p.addSlices(1);
        this.g.look.fx.healBurst(p.x, p.surfaceY - 20);
        this.g.look.fx.quip(p.x, p.surfaceY - 160, 'EXTRA CRISPY! +1 SLICE', '#ffb070', 38);
      }
    }
    if (onPick === OnPick.Fridge && !regift) for (const p of this.g.alivePizzas()) if (p.freshOn) p.setFresh(p.fresh + 4);
    // trade-offs paid in freshness: a one-time hit to the pizzas on the table, never enough to make one stale
    if (u.freshNow && !o.bonus) for (const p of this.g.alivePizzas()) if (p.freshOn && p.fresh > 1) p.setFresh(Math.max(1, p.fresh - u.freshNow));
    // on Mild (no freshness) those trade-offs cost slices instead, never the last one
    if (u.slicesNow && !o.bonus) for (const p of this.g.alivePizzas()) if (p.slices > 1) p.takeSlices(Math.min(u.slicesNow, p.slices - 1), p.x);
    // a topping's one-off when it's bought (its Effect.Bought: Sacrifice cuts every pizza down), never on a free level
    if (!o.bonus) this.bought(u);
    if (onPick === OnPick.ExtraPizza) {
      if (this.g.pizzas.length >= MAX_PIZZAS) {
        const dead = this.eaten();
        if (dead) {
          this.g.pizzas.splice(this.g.pizzas.indexOf(dead), 1);
          dead.destroy();
        }
      }
      if (this.g.pizzas.length < MAX_PIZZAS) {
        const have = new Set(this.g.pizzas.map((p) => p.type.id));
        const pool = save.unlockedPizzas.filter((x) => !have.has(x) && PIZZA_BY_ID[x]);
        const id = pick(pool.length ? pool : PIZZAS.map((p) => p.id));
        this.placeNewPizza(id, PIZZA_BY_ID[id].name);
      }
    }
    this.g.build.recompute();
    // Buy One Get One: the next topping that levels up gets a second level, free
    const kit = this.g.run.kit;
    if (!o.bonus && kit.bogo === 'ready' && onPick !== OnPick.Bogo && k === UpgradeKind.Permanent && this.g.run.level(u.id) < this.g.run.maxLevel(u)) {
      kit.bogo = 'used';
      this.applyUpgrade(u, { bonus: true });
      this.g.look.toast(null, 'BUY ONE GET ONE', `${u.name}: a free extra level (now LV ${this.g.run.level(u.id)})`);
    }
  }

  /** A topping's one-off actions as it's bought (its Effect.Bought), in order: the sim's dev start runs them too. */
  bought(u: Upgrade): void {
    for (const a of boughtOf(u)) this.runAct(a, this.cur, null);
  }

  /** Open the window a bought Pick or Peel Roulette is waiting on (again, after a reload). */
  openPending(): void {
    const pend = this.g.run.kit.pendingPick;
    if (!pend || !this.cur || this.g.over || this.pickOpen) return;
    const u = UPGRADE_BY_ID[pend.id];
    if (!u) {
      this.g.run.kit.pendingPick = null;
      return;
    }
    if (onPickOf(u) === OnPick.Roulette) this.openRoulette(pend.paid);
    else if (onPickOf(u) === OnPick.Crown) this.openCrown();
    else this.openPick(u, pend.paid);
  }

  /** A Pick topping: choose 1 of 3 random toppings of its rarity, free (never another Pick or Peel Roulette). */
  openPick(u: Upgrade, paid: number): void {
    if (!this.cur || this.g.over) return;
    const tableFull = this.g.pizzas.length >= MAX_PIZZAS && !this.g.pizzas.some((p) => p.dead);
    const pool = UPGRADES.filter((x) => x.rarity === u.pick && !x.pick && onPickOf(x) !== OnPick.Roulette && this.g.run.offerable(x, this.g.run.wave) && !(tableFull && onPickOf(x) === OnPick.ExtraPizza));
    const picks = shuffle([...pool]).slice(0, 3);
    if (!picks.length) {
      // nothing left of that rarity: what it cost, back
      this.g.run.kit.pendingPick = null;
      this.g.run.coins += paid;
      this.g.look.toast(null, u.name.toUpperCase(), `Nothing left to pick: +${paid} tips back`);
      this.refresh();
      return;
    }
    this.pickOpen = true;
    markToppingsSeen(picks.map((x) => x.id));
    const options: PickOption[] = picks.map((x) => {
      const lvl = this.g.run.level(x.id);
      const text = cardText(x, lvl + 1);
      return { u: x, desc: text.up, downside: text.down, lvl: levelLine(x, lvl, this.g.run.maxLevel(x)) };
    });
    this.g.look.pickWindow({
      title: 'CHOOSE ONE, FREE',
      rarity: u.pick!,
      options,
      onPick: (id) => {
        this.pickOpen = false;
        const got = UPGRADE_BY_ID[id];
        if (!got || !this.cur) return;
        this.g.run.kit.pendingPick = null;
        if (!this.g.run.bought.includes(id)) {
          this.g.run.bought.push(id);
          save.toppingRuns[id] = (save.toppingRuns[id] ?? 0) + 1;
          persist();
        }
        this.applyUpgrade(got);
        this.g.look.toast(null, `${u.name.toUpperCase()}: ${got.name.toUpperCase()}`, cardText(got, this.g.run.level(id) || 1).up);
        this.refresh();
      },
    });
  }

  /** The Saffron Crown: choose the pizza on the table to crown (src/core/legends11.ts). There's always one alive in
   *  the shop (the last stand keeps one), so it can't come up empty; it can't be put off (Next Wave reopens it). */
  openCrown(): void {
    if (!this.cur || this.g.over) return;
    this.pickOpen = true;
    this.g.look.crownPicker({
      pizzas: this.shopPizzas(),
      onPick: (i) => {
        this.pickOpen = false;
        const p = this.g.pizzas[i];
        if (!p || p.dead || !this.cur) return;
        this.g.run.kit.pendingPick = null;
        this.g.perkKit.legends.batch11.crown(p);
        this.g.look.sfx('sfx_tierrise', { volume: 0.5 });
        this.g.look.toast(null, `${p.type.name.toUpperCase()} CROWNED`, `Saffron Crown: its perk ×${CROWN.mult} as strong`);
        this.g.saves.save();
        this.refresh();
      },
    });
  }

  /** A crown with no pie wearing it (its pie left the table): the shop asks for a pizza to crown again. `onNext` (Next
   *  Wave): a crowned pie that's eaten is about to crumble, so it asks now too (the crown leaves it as another's
   *  crowned). */
  private recrown(onNext = false): void {
    const kit = this.g.perkKit.legends.batch11;
    const pie = kit.crownedPie() as P | null;
    const free = kit.crownFree() || (onNext && !!pie && this.crumbles(pie));
    if (this.g.run.kit.pendingPick || !free) return;
    this.g.run.kit.pendingPick = { id: CROWN_ID, paid: 0 };
  }

  /** Peel Roulette: choose 1 of 3 of your other peels for the rest of the run. */
  openRoulette(paid: number): void {
    if (!this.cur || this.g.over) return;
    const options = this.g.peel.rouletteOptions(3);
    if (!options.length) {
      this.g.run.kit.pendingPick = null;
      this.g.run.coins += paid;
      this.refresh();
      return;
    }
    this.pickOpen = true;
    this.g.look.rouletteWindow({ current: this.g.peelId, options, onPick: (id) => {
      this.pickOpen = false;
      this.g.run.kit.pendingPick = null;
      this.g.peel.swapPeel(id);
      this.refresh();
    } });
  }

  /** A reroll's price: the shop deals, then Gambeet's Gambler (1 less). */
  /** Heal +2 a pizza: its climbing price plus the wave's (so it stays a real cost later on). */
  healPrice(): number {
    return Math.round((this.healCost + 3 * this.g.run.wave) / 5) * 5;
  }

  /** Rebaking a pizza: 1.5 times what it costs at the counter right now (its tier's price, at this wave) for the run's
   *  first rebake, twice for every one after. */
  rebakePrice(p: P): number {
    return Math.round((this.pizzaPrice(p.type) * (this.rebakes ? 2 : 1.5)) / 5) * 5;
  }

  rerollCost(): number {
    return this.boughtOut(Math.max(0, rerollPrice(this.g.run) - this.g.heroes.rerollDiscount()));
  }

  /** Late in a run (REROLL_PRICE.lateFrom) a shop whose cards are all bought can still be rerolled: a restock, a whole
   *  new deal at the reroll's price (not boss loot). */
  restockOpen(): boolean {
    const sh = this.cur;
    return !!sh && !sh.bossReward && this.g.run.wave >= REROLL_PRICE.lateFrom && !sh.cards.some((u) => !sh.sold.has(u.id));
  }

  reroll(): void {
    if (this.leaving) return;
    const sh = this.cur;
    // (every card bought: nothing to reroll, and the key mustn't spend a reroll either; late in a run, a restock)
    if (!sh || (!sh.cards.some((u) => !sh.sold.has(u.id)) && !this.restockOpen())) return;
    const cost = this.rerollCost();
    if (this.g.freeRerollsLeft > 0) this.g.freeRerollsLeft--;
    else if (this.g.run.coins >= cost) {
      this.g.run.coins -= cost;
      this.g.run.rerollCost = Math.round(this.g.run.rerollCost * 1.5 + 5);
    } else return;
    this.g.look.sfx('sfx_boing', { volume: 0.6 });
    this.rerollCards(null);
  }

  /** Deal new cards; `best` guarantees one of that rarity (Golden Reroll: the rarest open at this wave). */
  rerollCards(best: Rarity | null): void {
    const sh = this.cur!;
    // (a late restock, every card bought: the shelf is dealt afresh; toppings bought stay owned, and can come back as
    // their next level)
    if (this.restockOpen()) {
      sh.cards = [];
      sh.sold = new Set();
    }
    // the base count: Mac & Cheese's extra one-use card is added on top by the deal (boss loot: as many as it dealt)
    // (the Late Menu's card is dealt on top of the count, never in it)
    const count = sh.bossReward ? sh.cards.filter((u) => !u.lateMenu).length : cardCount(this.g.run, usualCards());
    const tableFull = this.g.pizzas.length >= MAX_PIZZAS && !this.g.pizzas.some((p) => p.dead);
    const keep = sh.cards.filter((u) => sh.sold.has(u.id));
    const want = count - keep.filter((u) => !u.lateMenu).length;
    // a reroll never deals back the cards it replaced: roll from everything else first,
    // and only top up with old cards if the pool has run that dry
    const old = sh.cards.filter((u) => !sh.sold.has(u.id)).map((u) => u.id);
    const base = [...keep.map((u) => u.id), ...(tableFull ? [...ADDS_PIZZA] : [])];
    // (a reroll deals with normal odds: Exclusive Menu's guaranteed card is given up, unless it was bought)
    const roll = (n: number, ex: string[], late = true) => dealCards(this.g.run, { boss: sh.bossReward, n, exclude: ex, guarantee: false, late }).cards;
    const k = this.g.run.kit.shop;
    k.exclusive = k.exclusive.filter((id) => sh.sold.has(id));
    let fresh = roll(want, [...base, ...old]);
    const usual = () => fresh.filter((u) => !u.lateMenu).length;
    if (usual() < want) fresh = [...fresh, ...roll(want - usual(), [...base, ...fresh.map((u) => u.id)], false).slice(0, want - usual())];
    if (best && !fresh.some((u) => u.rarity === best)) {
      const pool = UPGRADES.filter((u) => u.rarity === best && !u.lateMenu && this.g.run.offerable(u, this.g.run.wave) && !keep.includes(u) && !fresh.includes(u) && !(tableFull && ADDS_PIZZA.includes(u.id)));
      const newOnes = pool.filter((u) => !old.includes(u.id));
      if (newOnes.length) pool.splice(0, pool.length, ...newOnes);
      // (it takes the last ordinary card's place, never the Late Menu's)
      const last = fresh.map((u) => !u.lateMenu).lastIndexOf(true);
      if (pool.length) fresh = last < 0 ? [...fresh, pick(pool)] : [...fresh.slice(0, last), pick(pool), ...fresh.slice(last + 1)];
    }
    // bought cards stay where they were: only the unbought slots are dealt new cards (in order), so a reroll never
    // shuffles what you've already bought
    const queue = [...fresh];
    const placed = sh.cards.map((u) => (sh.sold.has(u.id) ? u : queue.shift())).filter((u): u is Upgrade => !!u);
    sh.cards = [...placed, ...queue];
    this.g.tracker.emit('reroll', { rarities: fresh.map((u) => u.rarity) });
    if (sh.free && !sh.cards.some((u) => u.id === sh.free)) sh.free = null;
    this.pickDeed(sh.cards, sh.free, sh.sold);
    this.pickClearance(sh.cards, sh.free, sh.sold);
    this.refresh();
  }

  /**
   * The slots this shop's deal left empty, each with its cause (Tron, 2026-12-10: the row always shows the shop's
   * whole number of slots). The shop's slots are its usual cards (usualCards: the Pizzeria's Indecisive Chef), what
   * adds cards (Extra Shelf, Premium Menu) and Mac & Cheese's one-use extra. A slot is empty when something takes a
   * card away (the ledger's cardDelta, its negative parts: Exclusive Menu's two, Discount Bin's one), when the extra
   * one-use card had none free to deal, or when the pool ran dry (every topping still dealable already on the shelf).
   * A bought card keeps its slot (sold). Boss loot deals what it deals: no empty slots.
   */
  emptySlots(): EmptySlot[] {
    const sh = this.cur;
    const r = this.g.run;
    if (!sh || sh.bossReward) return [];
    const parts = (r.ledger?.resolved?.breakdown.cardDelta?.parts ?? []).filter((p) => p.source !== CAP_SOURCE);
    const adds = Math.round(parts.reduce((n, p) => n + Math.max(0, p.share), 0));
    const slots = usualCards() + adds + Math.max(0, r.stats.extraConsumable);
    const dealt = sh.cards.filter((u) => !u.lateMenu).length;
    let missing = Math.max(0, slots - dealt);
    const out: EmptySlot[] = [];
    // (what takes cards away, the most first)
    for (const p of parts.filter((q) => q.share < 0).sort((a, b) => a.share - b.share)) {
      const s = readSource(p.source);
      const u = s.s === 'topping' ? UPGRADE_BY_ID[s.id] : undefined;
      const n = Math.round(-p.share);
      for (let i = 0; i < n && missing > 0; i++, missing--) out.push({ icon: u?.icon ?? '🃏', title: u?.name ?? 'Fewer cards', why: `Deals ${n} fewer card${n === 1 ? '' : 's'} every shop`, bar: 'NO CARD' });
    }
    // (the one-use extra with none free to deal, then a pool run dry)
    const extra = r.stats.extraConsumable;
    const oneUse = sh.cards.filter((u) => kindOf(u) === UpgradeKind.Consumable).length;
    for (; missing > 0 && extra > 0 && oneUse < extra; missing--) out.push({ icon: '🧀', title: 'Mac & Cheese', why: 'No one-use card free to deal this shop', bar: 'NO CARD' });
    // (or a slot added in this shop, Extra Shelf bought here: the next deal fills it)
    if (!missing) return out;
    const dry = r.dealable(sh.cards.map((u) => u.id)).filter((u) => !u.lateMenu).length === 0;
    for (; missing > 0; missing--) out.push(dry ? { icon: '🃏', title: 'Shelf bare', why: 'Nothing left to deal: every topping you can buy is here', bar: 'NONE LEFT' } : { icon: '🃏', title: 'New slot', why: 'A new slot: a reroll or the next shop deals its card', bar: 'NEXT DEAL' });
    return out;
  }

  /** The machine stands in the counter's third slot: shown when the counter dealt no special (or enhanced) pizza. */
  slotsShown(): boolean {
    const sh = this.cur;
    if (!sh || sh.lastStand || sh.bossReward) return false;
    return !sh.counter.some((o) => o.kind === 'special' || o.kind === 'enhanced') || !!sh.slots?.used;
  }

  /** This machine's prizes: each shop's machine rolls its own (shown behind its [?]). */
  slotsTable(): SlotsTable {
    const sh = this.cur!;
    if (!sh.slots) sh.slots = { used: false, result: null };
    if (!sh.slots.table) {
      const one = <T,>(xs: readonly T[]) => xs[Math.floor(rng.play() * xs.length)];
      sh.slots.table = {
        tips: one([2, 2.5, 3]),
        slices: one(['full', 'four'] as const),
        crusts: one([50, 60, 80]),
        legendary: this.g.run.wave >= 20 && rng.play() < 0.5,
      };
    }
    return sh.slots.table;
  }

  /** What this machine's three-of-a-kinds pay, in words (the [?] panel), knowing the peel's ability. */
  slotsPays(): [SlotSymbol, string][] {
    const t = this.slotsTable();
    const cost = this.slotsCost();
    const ab = this.g.ability;
    const slam = !ab ? 'A full Peel Slam meter' : ab.kind === 'every' ? `${ab.name} fires straight away` : usesMeter(ab) ? `A full ${ab.name} meter` : 'Your pull back';
    return [
      ['tips', `${(Math.round((cost * t.tips) / 5) * 5).toLocaleString('en-US')} tips`],
      ['slices', t.slices === 'full' ? 'Every pizza back to full' : '+4 slices for your hungriest'],
      ['slam', slam],
      ['topping', 'A free rare topping'],
      ['epic', t.legendary ? 'A free legendary topping' : 'A free epic topping'],
      ['crust', `+${t.crusts} Golden Crusts`],
      ['chef', "JACKPOT: a free Chef's Special"],
    ];
  }

  /** A pull costs about 1¼ times a pizza at the counter. */
  slotsCost(): number {
    return this.boughtOut(Math.round((this.pizzaPrice() * 1.25) / 5) * 5);
  }

  slots(pay: 'tips' | 'crusts'): void {
    if (this.leaving) return;
    const sh = this.cur;
    if (!sh || sh.slots?.used || !this.slotsShown()) return;
    const cost = this.slotsCost();
    if (pay === 'tips') {
      if (this.g.run.coins < cost) return;
      this.g.run.coins -= cost;
    } else {
      if (save.crusts < SLOTS_CRUSTS) return;
      save.crusts -= SLOTS_CRUSTS;
      persist();
    }
    // the outcome is drawn first, then the reels are set to show it: a third of pulls land three of a kind
    const SYMS: SlotSymbol[] = ['tips', 'slices', 'slam', 'topping', 'epic', 'crust', 'chef'];
    const DROPS: [SlotSymbol, number][] = [['tips', 28], ['slices', 22], ['topping', 18], ['slam', 14], ['epic', 8], ['crust', 6], ['chef', 4]];
    const win = rng.play() < 1 / 3;
    let reels: [SlotSymbol, SlotSymbol, SlotSymbol];
    let prize = '';
    if (win) {
      let roll = rng.play() * DROPS.reduce((n, d) => n + d[1], 0);
      const sym = (DROPS.find((d) => (roll -= d[1]) < 0) ?? DROPS[0])[0];
      reels = [sym, sym, sym];
      prize = this.slotsPrize(sym, cost, pay);
    } else {
      // a miss: never three alike (two alike now and then, for the near miss)
      const a = pick(SYMS);
      const b = rng.play() < 0.4 ? a : pick(SYMS.filter((x) => x !== a));
      const c = pick(SYMS.filter((x) => x !== a && x !== b));
      reels = shuffle([a, b, c]) as [SlotSymbol, SlotSymbol, SlotSymbol];
    }
    sh.slots = { used: true, table: sh.slots?.table, result: { reels, win, prize, fresh: true, offer: this.slotsOffer ?? undefined } };
    this.slotsOffer = null;
    this.g.look.sfx('sfx_coin', { rate: 0.8 });
    this.refresh();
    // the reels stop one by one (ui.ts); the win lands with the last
    // (real time: the scene may be paused behind the shop)
    this.g.host.realTimer(1500, () => {
      if (this.cur !== sh || !sh.slots?.result) return;
      sh.slots.result.fresh = false;
      const offer = sh.slots.result.offer;
      if (win) {
        this.g.look.sfx('sfx_combo', { rate: 1.2 });
        // a topping: its card in a window, to add or sell; anything else is paid already
        if (offer && !offer.taken && UPGRADE_BY_ID[offer.id]) {
          const u = UPGRADE_BY_ID[offer.id];
          const lvl = this.g.run.level(u.id);
          const text = cardText(u, lvl + 1);
          this.g.look.slotsPrizeWindow({ u, desc: text.up, downside: text.down, lvl: levelLine(u, lvl, this.g.run.maxLevel(u)), sell: offer.sell, onChoose: (c) => this.slotsTake(c) });
        } else this.g.look.toast(null, 'PIZZA SLOTS: THREE OF A KIND!', prize);
      } else this.g.look.sfx('sfx_pop', { rate: 0.7 });
      this.refresh();
    });
  }

  /** Keep the topping Pizza Slots won, or sell it for half its usual price. */
  slotsTake(choice: 'add' | 'sell'): void {
    if (this.leaving) return;
    const o = this.cur?.slots?.result?.offer;
    if (!o || o.taken) return;
    const u = UPGRADE_BY_ID[o.id];
    if (!u) return;
    o.taken = choice;
    if (choice === 'add') {
      if (!this.g.run.bought.includes(u.id)) this.g.run.bought.push(u.id);
      this.applyUpgrade(u);
      this.g.look.toast(null, `PIZZA SLOTS: ${u.name.toUpperCase()}`, cardText(u, this.g.run.level(u.id) || 1).up);
      this.cur!.slots!.result!.prize = `Added: ${u.name}`;
    } else {
      this.g.run.coins += o.sell;
      this.g.look.sfx('sfx_coin', { rate: 1.1 });
      this.cur!.slots!.result!.prize = `Sold ${u.name} for ${o.sell} tips`;
    }
    this.refresh();
  }

  /** Pay a Pizza Slots win; returns what it gave, in words. A prize that would do nothing pays the pull back (in
   *  whatever it was paid with). `cost` is the pull's price in tips, which the tips prize scales from. */
  slotsPrize(sym: SlotSymbol, cost: number, pay: 'tips' | 'crusts'): string {
    const refund = () => {
      if (pay === 'crusts') {
        save.crusts += SLOTS_CRUSTS;
        persist();
        return `Your ${SLOTS_CRUSTS} Golden Crusts back`;
      }
      this.g.run.coins += cost;
      return `Your ${cost} tips back`;
    };
    // a topping is offered, not applied: keep it or sell it for half its usual price (slotsTake)
    const topping = (rarities: Rarity[]) => {
      const pool = UPGRADES.filter((u) => rarities.includes(u.rarity) && !u.pick && this.g.run.offerable(u, this.g.run.wave));
      const u = pool.length ? pick(pool) : null;
      if (!u) return null;
      this.slotsOffer = { id: u.id, name: u.name, rarity: u.rarity, sell: Math.max(5, Math.round(toppingPrice(this.g.run, u).full / 2 / 5) * 5) };
      return `A ${u.rarity} topping: ${u.name}`;
    };
    switch (sym) {
      case 'tips': {
        const n = Math.round((cost * this.slotsTable().tips) / 5) * 5;
        this.g.run.coins += n;
        return `${n} tips`;
      }
      case 'slices': {
        // every pizza back to full (or four slices to the hungriest); none missing a slice: the pull back
        const hurt = () => this.g.alivePizzas().filter((p) => p.slices < p.maxSlices).sort((a, b) => a.slices / a.maxSlices - b.slices / b.maxSlices);
        if (!hurt().length) return refund();
        let n = 0;
        if (this.slotsTable().slices === 'full') {
          for (const p of hurt()) {
            n += p.maxSlices - p.slices;
            this.g.healPizza(p, p.maxSlices - p.slices);
          }
          return `Every pizza back to full (+${n} slice${n === 1 ? '' : 's'})`;
        }
        for (; n < 4 && hurt().length; n++) this.g.healPizza(hurt()[0], 1);
        return `+${n} slice${n === 1 ? '' : 's'}`;
      }
      case 'slam': {
        // a full Peel Slam meter (or the ability's timer run down); a peel with neither, or a full meter: the pull back
        if (this.g.ability && this.g.peelBus.charge(ChargeFrom.Slots)) return `${this.g.ability.name} straight away`;
        if (this.g.ability && !usesMeter(this.g.ability)) return refund();
        if (this.g.run.super >= 1) return refund();
        this.g.run.super = 1;
        return 'A full Peel Slam meter';
      }
      case 'topping':
        return topping([Rarity.Rare]) ?? topping([Rarity.Common]) ?? refund();
      case 'epic':
        // some machines (from wave 20) pay a legendary here
        return (this.slotsTable().legendary ? topping([Rarity.Legendary]) : null) ?? topping([Rarity.Epic]) ?? topping([Rarity.Rare]) ?? refund();
      case 'crust': {
        // always more than a crust pull costs
        const n = this.slotsTable().crusts;
        save.crusts += n;
        this.g.run.bankedCrusts += n;
        persist();
        return `+${n} Golden Crusts`;
      }
      case 'chef': {
        // the jackpot: a Chef's Special on the house (or an enhanced pizza when every special is unlocked)
        const sh = this.cur!;
        const p = this.rollSpecial(sh.counter.map((o) => o.id));
        if (p) {
          sh.counter.push({ id: p.id, name: p.name, perk: p.perkText, cost: 0, kind: 'special' });
          return `JACKPOT! ${p.name} is on the house at the counter`;
        }
        const alive = new Set(this.g.alivePizzas().map((x) => x.type.id));
        const pool = save.unlockedPizzas.filter((id) => !alive.has(id) && PIZZA_BY_ID[id] && !sh.counter.some((o) => o.id === id));
        if (pool.length) {
          const e = PIZZA_BY_ID[pick(pool)];
          sh.counter.push({ id: e.id, name: e.name, perk: enhancedText(e.perk), cost: 0, kind: 'enhanced' });
          return `JACKPOT! An enhanced ${e.name} is on the house at the counter`;
        }
        this.g.run.coins += cost * 4;
        return `JACKPOT! ${cost * 4} tips`;
      }
    }
  }

  /** Healing one pizza +2: about half the table-wide heal, climbing with use as it does. */
  healOnePrice(): number {
    return Math.max(5, Math.round((this.healPrice() * 0.5) / 5) * 5);
  }

  /** Your Table's reorder mode: paid for once a shop (then every move, and opening it again, is free there). */
  reorder(on: boolean): void {
    if (this.leaving) return;
    const sh = this.cur;
    if (!sh) return;
    if (on && !sh.reorderPaid) {
      const cost = this.boughtOut(movePrice(this.g.run));
      if (this.g.run.coins < cost) return;
      this.g.run.coins -= cost;
      sh.reorderPaid = true;
      this.g.look.sfx('sfx_coin', { volume: 0.5 });
    }
    sh.reordering = on && this.g.pizzas.length > 1;
    this.refresh();
  }

  /** In reorder mode: a pizza moves to another place on the table (its lane and its neighbours change with it). */
  movePizza(from: number, to: number): void {
    if (this.leaving) return;
    const n = this.g.pizzas.length;
    if (!this.cur?.reordering || from === to || from < 0 || to < 0 || from >= n || to >= n) return;
    const [p] = this.g.pizzas.splice(from, 1);
    this.g.pizzas.splice(to, 0, p);
    this.layoutPizzas(true);
    this.g.build.recompute();
    this.g.look.sfx('sfx_click', { volume: 0.4, throttle: 80 });
    this.refresh();
  }

  healPizza(index: number): void {
    if (this.leaving) return;
    const p = this.g.pizzas[index];
    const cost = this.boughtOut(this.healOnePrice());
    if (!p || p.dead || p.slices >= p.maxSlices || this.g.run.coins < cost) return;
    this.g.run.coins -= cost;
    this.healCost = Math.round(this.healCost * 1.45 + 10);
    this.spentOn([p], cost);
    this.g.healPizza(p, 2);
    this.refresh();
  }

  heal(): void {
    if (this.leaving) return;
    const cost = this.boughtOut(this.healPrice());
    if (this.g.run.coins < cost) return;
    this.g.run.coins -= cost;
    this.healCost = Math.round(this.healCost * 1.45 + 10);
    this.spentOn(this.g.alivePizzas().filter((p) => p.slices < p.maxSlices), cost);
    for (const p of this.g.alivePizzas()) this.g.healPizza(p, 2);
    this.refresh();
  }

  /** Rebake a dead pizza (its tile's oven door in the shop): back with half its slices, fully fresh. Off on Inferno. */
  rebake(index?: number): void {
    if (this.leaving) return;
    const p = index === undefined ? this.eaten() : this.g.pizzas[index];
    if (!p || !p.dead || this.g.run.heatStats.noRebake) return;
    const cost = this.boughtOut(this.rebakePrice(p));
    if (this.g.run.coins < cost) return;
    this.g.run.coins -= cost;
    this.rebakes++;
    this.spentOn([p], cost);
    p.revived = false;
    p.revive(Math.ceil(p.maxSlices / 2));
    p.setFresh(p.maxFresh);
    this.g.look.fx.healBurst(p.x, p.surfaceY);
    this.g.look.fx.quip(p.x, p.surfaceY - 150, 'REBAKED!', '#ffb070', 40);
    this.g.look.sfx('sfx_reheat');
    this.g.look.sfx('sfx_heal');
    this.g.build.recompute();
    this.refresh();
  }

  /** Reheat one pizza back to full freshness. */
  reheat(index: number): void {
    if (this.leaving) return;
    const p = this.g.pizzas[index];
    if (!p || p.dead || !p.freshOn || p.fresh >= p.maxFresh || this.g.run.heatStats.freshDrain <= 0) return;
    const cost = this.reheatCost(p);
    if (this.g.run.coins < cost) return;
    this.g.run.coins -= cost;
    this.g.run.reheatUses++;
    this.spentOn([p], cost);
    p.setFresh(p.maxFresh);
    this.g.look.fx.healBurst(p.x, p.surfaceY);
    this.g.look.sfx('sfx_reheat');
    this.g.look.fx.quip(p.x, p.surfaceY - 150, 'REHEATED!', '#ffb070', 40);
    this.g.build.recompute();
    this.refresh();
  }

  buyPizza(id: string): void {
    if (this.leaving) return;
    const sh = this.cur;
    const off = sh?.counter.find((o) => o.id === id);
    if (!sh || !off) return;
    const cost = this.offerPrice(off);
    if (this.g.run.coins < cost) return;
    // Bottomless Pizza / Free Delivery made it free (last pizza standing's freebie doesn't use them up)
    const freebie = cost === 0 && !this.lastStandOpen() ? counterFreebie(this.g.run, off.kind) : null;
    const commit = (index: number) => {
      if (this.g.run.coins < cost || !sh.counter.includes(off)) return;
      this.g.run.coins -= cost;
      if (freebie === DealRule.Bottomless) this.g.run.kit.bottomlessAt = dealBlock(this.g.run.wave);
      if (freebie === DealRule.FreeDelivery) this.g.run.kit.freeDeliveryUsed = true;
      this.g.run.pizzasBought++;
      // its tier's moment at its card, before the shop redraws without it
      this.g.look.pizzaBought(id, PIZZA_BY_ID[id].rarity);
      sh.counter = sh.counter.filter((o) => o !== off);
      const name = PIZZA_BY_ID[id].name;
      const label = off.kind === 'special' ? `${name} (Chef's Special)` : off.kind === 'enhanced' ? `${name} (enhanced)` : name;
      // (an Epic's or Legendary's sting stands in for the usual fanfare)
      const p = this.placeNewPizza(id, label, index >= 0 ? index : undefined, Rarity.atLeast(PIZZA_BY_ID[id].rarity, Rarity.Epic));
      if (p) {
        p.flags.paid = cost;
        p.flags.boughtWave = this.g.run.wave;
        // (a Chef's Special sells as that pizza bought plain at the counter would, never the unlock's mark-up: what it
        // sells for, flags.worth; Pizza al Taglio's refund stays on what was paid)
        if (off.kind === 'special' && cost > 0) p.flags.worth = Math.min(cost, this.boughtOut(counterPrice(this.g.run, this.pizzaPrice(p.type), 'pizza')));
        if (off.kind === 'enhanced') this.enhance(p, true);
      }
      // a Chef's Special is yours for good
      if (off.kind === 'special' && this.g.run.unlock(id, PIZZA_BY_ID[id].route === Route.Pizzeria ? 'Bought as a Pizzeria Special' : "Bought as a Chef's Special")) {
        this.g.look.pizzaUnlocked(id, name);
      }
      this.refresh();
    };
    const full = this.g.pizzas.length >= MAX_PIZZAS;
    if (!full && !this.g.pizzas.some((p) => p.dead)) {
      commit(-1);
      return;
    }
    // the swap window opens once its intro card is closed (straight away when that's been seen); the slot chosen is
    // the pizza that was in it (one sold meanwhile: a new plate)
    this.g.flow.introCard('swap', () => {
      const was = [...this.g.pizzas];
      this.g.look.swapPicker({
        id,
        name: off.name,
        perk: off.perk,
        cost,
        coins: this.g.run.coins,
        canAdd: !full,
        current: was.map((p) => ({ id: p.type.id, name: p.type.name, perk: p.perkText, slices: p.slices, max: p.maxSlices - p.overSlices, dead: p.dead, crumbles: this.crumbles(p), stale: p.stale, fresh: p.fresh, freshOn: p.freshOn })),
        onChoose: (i) => commit(i >= 0 ? this.g.pizzas.indexOf(was[i]) : i),
      });
    });
  }

  /** Enhance a pizza for the rest of the run: about +50% to its perk, or an upgraded effect. `atCounter`: bought
   *  enhanced (what was paid is its price); otherwise (the Golden Menu) it sells as one bought enhanced at the counter
   *  now would. */
  enhance(p: P, atCounter = false): void {
    if (p.enhanced) return;
    p.flags.enhanced = true;
    // (what it sells for, not what was paid: Pizza al Taglio's swap refund stays on the tips really paid; a free pizza
    // enhanced sells as an enhanced one too, the crusts' worth back in tips, as a counter-enhanced one bought would)
    if (!atCounter) p.flags.worth = specialPrice(this.pizzaPrice(p.type), p.type, this.g.run.wave);
    // Meat Feast and Lahmacun: two more slices
    const more = ruleOf(p, Rule.EnhanceSlices);
    if (more) p.addSlices(more);
    this.g.perkKit.enhanced(p);
    this.g.look.redraw(p);
    this.g.look.enhanced(p);
    this.g.build.recompute();
  }

  /** A Golden Menu item as the shop shows it: its price (before the Golden Menu's discounts), its text, and whether
   *  it's on offer, from what it declares. Each of its actions may say why it can't be done now: first a rule of the
   *  run's (the heat's rebakes, the rarity not dealt yet, freshness off), then the item's limit a run (`perRun`), then
   *  nothing to do it to (no pizza lost, every pizza enhanced). */
  private goldenItem(g: GoldenDef): GoldenItem {
    const r = this.g.run;
    const used = r.goldenUsed[g.id] ?? 0;
    const acts = boughtActs(g);
    // when it was bought (saves from before this have no wave)
    const usedNote = g.perRun === 1 ? (r.goldenAt[g.id] ? `Used at wave ${r.goldenAt[g.id]}` : 'Used this run') : `Used ${g.perRun === 2 ? 'twice' : `${g.perRun} times`}`;
    const why =
      acts.map((a) => this.goldenOff(a)).find((n) => n !== null) ??
      (g.perRun !== undefined && used >= g.perRun ? usedNote : null) ??
      acts.map((a) => this.goldenIdle(a)).find((n) => n !== null) ??
      null;
    return {
      id: g.id,
      name: g.name,
      desc: goldenText(g, { rarest: bestRarity(r.wave), used }),
      cost: g.doubles ? r.enhanceCost(g.cost) : g.cost,
      available: why === null,
      note: why ?? '',
    };
  }

  /** Why a Golden Menu action can't be done in this run now (null: it can). */
  private goldenOff(a: RunActData): string | null {
    const r = this.g.run;
    switch (a.a) {
      case 'revive':
        return !r.heatStats.noRebake ? null : `Off on ${r.heatDef.name}`;
      case 'card':
        return rarityOpen(a.rarity, r.wave) ? null : `From wave ${RARITY_DEFS[a.rarity].from}`;
      // ('stale' a guard: only a topping takes a cost, as the effects audit holds)
      case 'refresh':
      case 'stale':
        return r.heatStats.freshDrain > 0 ? null : 'Freshness is off';
      default:
        return null;
    }
  }

  /** Why a Golden Menu action has nothing to do now (null: it has). */
  private goldenIdle(a: RunActData): string | null {
    switch (a.a) {
      case 'revive':
        return this.g.pizzas.some((p) => p.dead) ? null : 'No pizza lost';
      case 'enhance':
        return this.g.alivePizzas().some((p) => !p.enhanced) ? null : 'All enhanced';
      default:
        return null;
    }
  }

  /** Buy a Golden Menu item. `pizza` (the sim's bot): the table place an item on a chosen pizza goes to, in place of
   *  the picker. */
  golden(id: GoldenItem['id'], pizza?: number): void {
    if (this.leaving) return;
    const sh = this.cur;
    const g = sh?.state.golden.find((x) => x.id === id);
    const def = GOLDEN_BY_ID[id];
    if (!sh || !g || !def || !g.available || save.crusts < g.cost || sh.goldenBought) return;
    const pay = () => {
      save.crusts -= g.cost;
      this.g.run.goldenUsed[id] = (this.g.run.goldenUsed[id] ?? 0) + 1;
      this.g.run.goldenAt[id] = this.g.run.wave;
      sh.goldenBought = id;
      this.g.look.sfx('sfx_levelup', { volume: 0.7 });
    };
    const acts = boughtActs(def);
    // an action on a pizza the player picks (Target.ChosenPizza): the picker opens first, and the item is paid for once
    // one is picked
    if (acts.some((a) => a.a === 'enhance')) {
      const onPick = (i: number) => {
        const p = this.g.pizzas[i];
        if (!p || p.dead || p.enhanced || this.cur !== sh || sh.goldenBought || save.crusts < g.cost) return;
        pay();
        for (const a of acts) this.runAct(a, sh, p);
        persist();
        this.refresh();
      };
      if (pizza !== undefined) onPick(pizza);
      else this.g.look.enhancePicker({ cost: g.cost, pizzas: this.shopPizzas(), onPick });
      return;
    }
    pay();
    for (const a of acts) this.runAct(a, sh, null);
    persist();
    this.g.build.recompute();
    this.refresh();
  }

  /** Run one of a Golden Menu item's or a topping's actions when it's bought (Effect.Bought): `chosen` is the pizza the
   *  picker gave, if it opened. */
  private runAct(a: RunActData, sh: ShopRun | null, chosen: P | null): void {
    switch (a.a) {
      case 'revive': {
        const p = this.eaten();
        if (p) {
          p.revive(p.maxSlices);
          p.setFresh(p.maxFresh);
          this.g.look.fx.healBurst(p.x, p.surfaceY);
        }
        return;
      }
      case 'enhance':
        if (!chosen) return;
        this.g.run.enhanceUses++;
        this.enhance(chosen);
        return;
      case 'redeal':
        this.rerollCards(bestRarity(this.g.run.wave));
        return;
      case 'card': {
        if (!sh) return;
        const pool = UPGRADES.filter((u) => u.rarity === a.rarity && this.g.run.offerable(u, this.g.run.wave) && !sh.cards.includes(u));
        if (pool.length) sh.cards.push(pick(pool));
        return;
      }
      case 'refresh': {
        const ps = this.g.alivePizzas().filter((p) => p.freshOn);
        const to = a.to.to === 'everyPizza' ? ps : a.to.to === 'stalestPizza' ? [...ps].sort((x, y) => x.fresh - y.fresh).slice(0, 1) : [];
        for (const p of to) p.setFresh(p.maxFresh);
        return;
      }
      // the costs (Sacrifice): every pizza on the table cut down, or staled down, at once
      case 'cut': {
        const cut = this.g.alivePizzas().filter((p) => p.cutTo(a.n) > 0);
        if (cut.length) this.g.look.cutDown(cut);
        this.g.build.recompute();
        return;
      }
      case 'stale':
        if (this.g.run.heatStats.freshDrain <= 0) return;
        for (const p of this.g.alivePizzas()) if (p.freshOn && p.fresh > a.n) p.setFresh(a.n);
        return;
    }
  }

  next(): void {
    if (!this.cur || this.leaving) return;
    // a topping won on Pizza Slots and not yet chosen: it's kept
    const won = this.cur.slots?.result?.offer;
    if (won && !won.taken) this.slotsTake('add');
    // a crown given back this shop (its pie swapped or sold, or eaten and about to crumble) is put on another before the
    // wave
    this.recrown(true);
    // a bought Pick or Peel Roulette must be chosen first
    if (this.g.run.kit.pendingPick) {
      this.openPending();
      return;
    }
    // last pizza standing: add a pizza first (the shop explains, and the counter pulses)
    if (this.lastStandOpen()) {
      this.g.look.sfx('sfx_boing', { volume: 0.5, rate: 0.7 });
      this.g.look.nudgeCounter();
      return;
    }
    // the next stage's backdrop still coming from its pack (a slow line, the last shop before an act): wait for it
    // with a note, rather than paint it now
    if (!this.g.host.stageReady(backdropFor(this.g.run.wave + 1), () => this.next())) return;
    // a pizza eaten and not rebaked crumbles away on the shop's table first (the shop held, its commands off), then
    // it's taken off and the shop closes
    const gone = this.g.pizzas.filter((p) => this.crumbles(p));
    if (gone.length) {
      this.leaving = true;
      this.g.look.crumbling(gone);
      this.g.clock.after(CRUMBLE_MS, () => {
        this.leaving = false;
        if (!this.cur || this.g.over) return;
        this.crumble(gone);
        this.leave();
      });
      return;
    }
    this.leave();
  }

  /** The shop closes and the next wave starts. */
  private leave(): void {
    this.g.saves.save();
    this.g.look.shopClosed();
    this.cur = null;
    this.g.inUpgrade = false;
    this.g.look.shopLeft();
    this.g.clock.after(400, () => this.g.waves.beginWave(this.g.run.wave + 1));
  }

  /** A pizza eaten and not rebaked by the time the shop is left (Next Wave) crumbles away: off the table for good, the
   *  rest laid out again. On every heat (Inferno's too, where nothing rebakes). Not one a hero brings back next wave
   *  (Deadpeel's Regenerating: Passive.keeps). */
  crumbles(p: P): boolean {
    return p.dead && !this.g.heroes.keeps(p);
  }

  /** The eaten pizza to bring back or replace first: one that would crumble, before one a hero brings back. */
  eaten(): P | undefined {
    return this.g.pizzas.find((p) => this.crumbles(p)) ?? this.g.pizzas.find((p) => p.dead);
  }

  private crumble(gone: P[]): void {
    for (const p of gone) {
      // (one brought back during the hold, a Guardian Angel's or Carbonara's rise landing late, stays)
      if (!this.g.pizzas.includes(p) || !this.crumbles(p)) continue;
      this.g.perkKit.legends.act10.crumbled(p);
      this.g.pizzas.splice(this.g.pizzas.indexOf(p), 1);
      if (p === this.g.possessedPizza) this.g.possessedPizza = null;
      p.destroy();
    }
    this.layoutPizzas(true);
    this.g.build.recompute();
  }

  /** Put a new pizza on the table: into the given slot (swapping that pizza out), or a new plate. */
  placeNewPizza(id: string, label: string, swapIndex?: number, quiet = false): P | null {
    const slices = setupOf(save.meta, Setup.Slices);
    if (swapIndex !== undefined && this.g.pizzas[swapIndex]) {
      const old = this.g.pizzas[swapIndex];
      // Pizza al Taglio refunds half its price when it leaves (enhanced: three quarters; more with any other strength,
      // never more than it cost)
      const refund = ruleAt(old, Rule.Refund, this.g.perkKit.beyond(old));
      if (refund && old.flags.paid) {
        const back = Math.round(Number(old.flags.paid) * refund);
        this.g.run.coins += back;
        this.g.look.toast(null, 'REFUND', `+${back} tips for the ${old.type.name}`);
      }
      if (old === this.g.possessedPizza) this.g.possessedPizza = null;
      const fresh = this.addPizza(id, slices, true);
      if (this.cur) this.asOpened(fresh);
      this.g.pizzas.pop();
      this.g.pizzas.splice(swapIndex, 1, fresh);
      this.g.look.fx.puff(old.x, old.surfaceY, 10);
      old.destroy();
      this.layoutPizzas(false);
      this.g.look.pizzaArrives(fresh);
      this.g.build.recompute();
      if (!quiet) this.g.look.sfx('sfx_levelup', { volume: 0.6 });
      this.g.look.toast(this.g.look.portrait('pizza', id), 'PIZZA SWAPPED', `${label} replaces ${old.type.name}`);
      return fresh;
    }
    if (this.g.pizzas.length >= MAX_PIZZAS) {
      const dead = this.eaten();
      if (!dead) return null;
      this.g.pizzas.splice(this.g.pizzas.indexOf(dead), 1);
      dead.destroy();
    }
    const p = this.addPizza(id, slices, true);
    if (this.cur) this.asOpened(p);
    this.layoutPizzas(true);
    this.g.build.recompute();
    if (!quiet) this.g.look.sfx('sfx_levelup', { volume: 0.6 });
    this.g.look.toast(this.g.look.portrait('pizza', id), 'NEW PIZZA ON THE TABLE', `${label}: ${PIZZA_BY_ID[id].perkText}`);
    return p;
  }

  // ——— Selling (.claude/plans/selling.md; the prices: src/game/sellPrice.ts) ———
  /** Toppings and pizzas each shop can sell (run 2: Pawn Shop makes it two). */
  sellLimit(): { toppings: number; pizzas: number } {
    // (Pawn Shop: one more of each)
    const n = SELL_LIMIT + Math.max(0, Math.round(this.g.run.stats.sellExtra));
    return { toppings: n, pizzas: n };
  }

  /** A sale made in this shop: Trade-In's 25% off the next topping bought (one a sale) and The Appraiser's moment. */
  private sold(what: { name: string; price: number; pic: string | null }): void {
    const k = this.g.run.kit.shop;
    if (this.g.run.shopPrice(Price.TradeIn)) k.tradeIns++;
    if (this.g.run.deal(DealRule.CarryLevels)) this.g.look.appraised({ ...what, carry: k.carry });
  }

  /** The Appraiser: levels carried from a topping sold in this shop go on this one, just bought, if it levels up (up
   *  to its most; any past that are lost). One that doesn't level up (a one-use or Once-per-run card, or one at its
   *  most) leaves them for the next. */
  private carryLevels(u: Upgrade): void {
    const r = this.g.run;
    const k = r.kit.shop;
    // (never back onto a topping sold in this shop: selling one and buying it again isn't a free trip to its levels)
    // (nor onto one whose level opens a window, a Pick, Peel Roulette or the Crown: a carried level is never a second pick)
    if (k.carry <= 0 || !r.deal(DealRule.CarryLevels) || kindOf(u) !== UpgradeKind.Permanent || k.soldIds.includes(u.id) || onPickOf(u) !== undefined) return;
    const room = r.maxLevel(u) - r.level(u.id);
    if (room <= 0) return;
    const n = Math.min(k.carry, room);
    const lost = k.carry - n;
    k.carry = 0;
    for (let i = 0; i < n; i++) this.applyUpgrade(u, { bonus: true });
    this.g.look.toast(null, 'APPRAISED', `${u.name}: ${n === 1 ? 'a level' : `${n} levels`} from the topping you sold (now LV ${r.level(u.id)})${lost ? `; ${lost} past its most lost` : ''}`);
  }

  /** A pizza as it is now, taken as it stood when the shop opened (one bought in the shop: as it arrived). */
  private asOpened(p: P): void {
    p.flags.shopSlices = p.slices;
    p.flags.shopFresh = p.fresh;
    p.flags.shopSpent = 0;
  }

  /** Tips spent on these pizzas in this shop (a heal, a reheat, a rebake: shared between them): what that bought adds
   *  at most half of it to what each sells for. */
  private spentOn(ps: P[], cost: number): void {
    for (const p of ps) p.flags.shopSpent = Number(p.flags.shopSpent ?? 0) + cost / Math.max(1, ps.length);
  }

  /** What a topping you have sells for now (null: it can't be: a Legendary, or one not yours). */
  toppingSellPrice(id: string): number | null {
    const u = UPGRADE_BY_ID[id];
    const r = this.g.run;
    if (!u || u.rarity === Rarity.Legendary || !(r.level(id) > 0 || r.armed.includes(id))) return null;
    return saleTopping(this.saleStats(r.kit.shop.levelled.includes(id)), r.wave, r.kit.paid[id] ?? 0);
  }

  /** The stats a sale is priced on: something bought (or levelled) in this shop sells for at most what was paid,
   *  whatever The Appraiser lets the rest fetch, so buying to sell straight back never pays. */
  private saleStats(boughtHere: boolean): Stats {
    const st = this.g.run.stats;
    return boughtHere && st.sellCap > 1 ? { ...st, sellCap: 1 } : st;
  }

  /** What a live pizza on the table sells for now (null: it can't be: eaten). Pizza al Taglio pays its own refund
   *  when that's better. */
  pizzaSellPrice(p: P): number | null {
    if (p.dead) return null;
    // (enhanced through the Golden Menu: priced as a counter-enhanced one, flags.worth; its refund is still on what was
    // really paid in tips)
    const paid = Number(p.flags.paid ?? 0);
    const worth = p.flags.worth === undefined ? paid : Number(p.flags.worth);
    const refund = ruleAt(p, Rule.Refund, this.g.perkKit.beyond(p));
    const open = p.flags.shopSlices === undefined ? undefined : { slices: Number(p.flags.shopSlices), fresh: Number(p.flags.shopFresh ?? p.fresh), spent: Number(p.flags.shopSpent ?? 0) };
    // (Pizza al Taglio's peel: it sells at full price, whatever the heat, its sell bonuses on top)
    const st = this.saleStats(p.flags.boughtWave !== undefined);
    const rate = st.taglioSell && refund ? 1 + st.sellRate : undefined;
    return salePizza(st, this.g.run.wave, { paid: worth, slices: p.slices, max: p.maxSlices - p.overSlices, fresh: p.fresh, maxFresh: p.maxFresh, freshOn: p.freshOn, open, refund: refund && paid ? paid * refund : 0, rate });
  }

  /** A topping's Sell button in Your Toppings (null: it can't be sold, or the shop isn't open). */
  private toppingSell(id: string): SellButton | null {
    const price = this.toppingSellPrice(id);
    if (!this.cur || price === null) return null;
    const used = this.g.run.kit.shop.soldToppings >= this.sellLimit().toppings;
    return { price, can: !used && !this.leaving && !this.pickOpen, note: used ? 'Sold one this shop' : this.pickOpen ? 'Pick first' : null };
  }

  /** A table pizza's Sell button (null: eaten, or the shop isn't open). */
  private pizzaSell(p: P): SellButton | null {
    const price = this.pizzaSellPrice(p);
    if (!this.cur || price === null) return null;
    const used = this.g.run.kit.shop.soldPizzas >= this.sellLimit().pizzas;
    const last = this.g.alivePizzas().length < 2;
    return { price, can: !used && !last && !this.leaving && !this.pickOpen, note: used ? 'Sold one this shop' : last ? 'Your last pizza' : this.pickOpen ? 'Pick first' : null, enhanced: p.enhanced };
  }

  /** Sell a topping you have (one a shop): its tips back (sellPrice), and it's gone, its perks and its downsides with
   *  it; its one-off as it was bought stays done (Sacrifice's cut stays cut). It's back in the deal (a Once-per-run
   *  one isn't: once a run), and what's counted once a run (Free Delivery's pizza, Buy One Get One) stays counted. */
  sellTopping(id: string): void {
    if (this.leaving || this.pickOpen) return;
    const sh = this.cur;
    const u = UPGRADE_BY_ID[id];
    const r = this.g.run;
    const price = this.toppingSellPrice(id);
    if (!sh || !u || price === null || r.kit.shop.soldToppings >= this.sellLimit().toppings) return;
    const levels = r.level(id);
    // (a one-use topping armed: no cooldown, it's back in the deal now)
    if (kindOf(u) === UpgradeKind.Consumable) r.armed = r.armed.filter((x) => x !== id);
    else delete r.owned[id];
    delete r.kit.paid[id];
    // (the most levels of it ever sold at once: a Once-per-run one isn't dealt again, a level bought again doesn't give
    // its one-off gift twice, and Frugal counts it at the most it was held; a one-use topping has none)
    if (levels > 0) r.kit.soldTops[id] = Math.max(r.kit.soldTops[id] ?? 0, levels);
    r.kit.shop.soldToppings++;
    if (!r.kit.shop.soldIds.includes(id)) r.kit.shop.soldIds.push(id);
    // (The Appraiser: its levels wait for the next topping bought in this shop that levels up)
    if (levels > 0 && kindOf(u) === UpgradeKind.Permanent && r.deal(DealRule.CarryLevels)) r.kit.shop.carry += levels;
    // (Buy One Get One's free level not yet taken goes with it)
    if (onPickOf(u) === OnPick.Bogo && r.kit.bogo === 'ready') r.kit.bogo = 'used';
    r.coins += price;
    this.g.build.recompute();
    this.g.look.sfx(SELL_SFX, { volume: 0.42 });
    this.g.look.toast(null, `SOLD: ${u.name.toUpperCase()}`, `+${price} tips`);
    this.sold({ name: u.name, price, pic: null });
    this.refresh();
  }

  /** Sell a live pizza on the table (one a shop, never the last): its tips back, and it's off the table, its perk with
   *  it (and its crown, which the shop asks to put on another before Next Wave). */
  sellPizza(index: number): void {
    if (this.leaving || this.pickOpen) return;
    const sh = this.cur;
    const p = this.g.pizzas[index];
    const r = this.g.run;
    if (!sh || !p || sh.reordering || r.kit.shop.soldPizzas >= this.sellLimit().pizzas || this.g.alivePizzas().length < 2) return;
    const price = this.pizzaSellPrice(p);
    if (price === null) return;
    r.kit.shop.soldPizzas++;
    r.coins += price;
    if (p === this.g.possessedPizza) this.g.possessedPizza = null;
    const { id, name } = p.type;
    this.g.pizzas.splice(index, 1);
    this.g.look.fx.puff(p.x, p.surfaceY, 10);
    p.destroy();
    this.layoutPizzas(true);
    this.g.build.recompute();
    this.g.look.sfx(SELL_SFX, { volume: 0.42 });
    this.g.look.toast(this.g.look.portrait('pizza', id), `SOLD: ${name.toUpperCase()}`, `+${price} tips`);
    this.sold({ name, price, pic: id });
    this.refresh();
  }

  /** Award any milestones reached: each unlocks the pizza it names (or 50 crusts). */
  checkMilestones(): void {
    for (const { m, pizza } of awardMilestones(this.g.run)) {
      // a Legendary won: its full-screen reveal (between waves: the milestones are checked as a wave clears)
      this.g.look.milestone(m.name, pizza ?? null);
    }
    persist();
  }

  /** A price in a shop the Sole Proprietor bought out (doubled), or as it is. */
  boughtOut(price: number): number {
    return this.cur?.boughtOut ? price * 2 : price;
  }

  /** A free consumable: applied now if it's an instant one, otherwise armed. */
  freeConsumable(): void {
    // Picks open a window: they're shop-only
    const cons = UPGRADES.filter((u) => kindOf(u) === UpgradeKind.Consumable && !u.pick && this.g.run.offerable(u, this.g.run.wave));
    const u = cons.length ? pick(cons) : null;
    if (!u) {
      this.g.giveTips(30, W / 2, 400);
      return;
    }
    this.applyUpgrade(u);
    this.g.look.toast(null, 'FREE CONSUMABLE', `${u.name}: ${cardText(u, 1).up}`);
  }
}
