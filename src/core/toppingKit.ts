// In-play mechanics for the event toppings and the scene's own (src/content/toppings/), each the trick its topping
// declares (Effect.Trick, src/effects/trick.ts): the kit asks how strongly a trick is on, never which topping it is.
// The rules are here, in the core (plain state, no Phaser); what they look and sound
// like is src/game/toppingView.ts, told through ToppingLook. The game scene owns one ToppingKit and calls its hooks from
// the moments that matter (wave start and end, smacks, misses, kills, stomps, boss phases); the kit keeps its run state
// in run.kit and its props' state here (the laces, the cheese strings, the dip pots, the pizza stone's pizza, the
// fireballs and Sprouting Slice's seeds in flight).
//
// Gameplay randomness is rng.play (src/core/rng.ts); gameplay timing is on the game clock.

import { HOVER_Y, TABLE_Y } from '../config';
import type { ActionData } from '../effects/actions';
import { rollEvent, type EventId } from './waveEvents';
import type { Run } from '../game/Run';
import { Action, Flight, Hit, Prop, Target, Trick, applyAll, Effect as Eff, Op, Phase, Stat, Unit, type EffectData, type TrickId, type Vfx } from '../effects';
import { Source, type SourceKey } from '../effects/source';
import type { Ledger } from '../effects/ledger';
import type { GameClock } from './clock';
import { fly, type Flying } from './fly';
import type { FootState } from './foot';
import type { PizzaState } from './pizza';
import { throwable } from './targets';
import { rng } from './rng';
import { Trait } from '../effects/trait';

/** Something the peel can smack (a dip pot): its place, hit radius, and what a hit does. */
export interface KitClickable {
  readonly x: number;
  readonly y: number;
  r: number;
  priority?: number;
  alive(): boolean;
  hit(): void;
}

/** What the kit reaches the game through: the run, the field and the scene's helpers. */
export interface KitHost {
  run(): Run;
  feet(): FootState[];
  alivePizzas(): PizzaState[];
  peelPos(): { x: number; y: number };
  now(): number;
  clock(): GameClock;
  inWave(): boolean;
  /** Feet in this wave's plan (Delivery Rush gives big waves longer). */
  planSize(): number;
  /** Damage in smacks (× your smack damage). */
  damage(f: FootState, smacks: number, o?: { knock?: number; quiet?: boolean; chain?: boolean; tag?: string }): void;
  /** A full smack on this foot (Fold Over, Echo Chamber). */
  hitFoot(f: FootState, x: number, y: number): void;
  /** tag: where the STATS tab files the damage ('kit' when unset). */
  effects(fx: ActionData[], ctx: { foot?: FootState; x?: number; y?: number }, color: number, vfx: Vfx, tag?: string): void;
  /** Tips (heat's tip rate applied by the scene). */
  tips(n: number, x: number, y: number): void;
  heal(p: PizzaState, n: number): void;
  /** Charge the meter (or bring a timed passive forward) by this fraction. */
  charge(frac: number): void;
  bankCrusts(n: number, x: number, y: number): void;
  addClickable(c: KitClickable): void;
  recompute(): void;
  smackRadius(): number;
}

/** Two feet tied together (Tied Laces) or strung with cheese (Mozzarella Web), for t more seconds. */
export interface Tie {
  a: FootState;
  b: FootState;
  t: number;
}

/** A flight on the game clock (Wood-Fired's fireball, Sprouting Slice's seed): Action.Fly's (src/core/fly.ts). */
export type Flier = Flying;

/** A Garlic Dip pot on the table: where it is (the smack reads it; its picture follows) and whether it's been taken. */
export interface Dip {
  at: { x: number; y: number };
  done: boolean;
}

/** What the kit's rules tell their view (src/game/toppingView.ts draws it). The view never writes the state, but for
 *  the dip pot's fall (above). */
export interface ToppingLook {
  /** Every frame in a wave: the laces and cheese strings. */
  draw: (laces: readonly Tie[], webs: readonly Tie[]) => void;
  /** Wave over: the laces, glows and drone put away. */
  hide: () => void;
  delivered: () => void;
  interest: (n: number) => void;
  /** Doorbell: where a foot is about to arrive. */
  bell: (x: number, y: number) => void;
  /** Sixth Sense: a foot about to stomp glows (or stops). */
  sense: (f: FootState, soon: boolean) => void;
  napkinNinja: (x: number, y: number) => void;
  doubleCheese: (p: PizzaState) => void;
  /** Tied Laces: the other foot felt it. */
  laceHit: (f: FootState) => void;
  /** A kit's second smack landed (FOLD!). */
  label: (f: FootState, label: string) => void;
  /** Pizza Stone: under the middle pizza, its stomp blocked, and gone. */
  stoneOn: (p: PizzaState) => void;
  stoneBlock: (p: PizzaState) => void;
  stoneOff: () => void;
  partyPopper: () => void;
  secondLook: () => void;
  spin: (x: number, y: number) => void;
  /** Pizza Drone: off (no topping), its place each frame (`on`: in a wave), its zap (then its kick, after the hit). */
  droneOff: () => void;
  droneStep: (p: { x: number; y: number }, on: boolean, real: number) => void;
  droneZap: (f: FootState) => void;
  droneKick: () => void;
  tied: (a: FootState, b: FootState) => void;
  web: (f: FootState) => void;
  fireball: (b: Flier) => void;
  fireballAt: (b: Flier) => void;
  fireballEnd: (b: Flier) => void;
  fireballHit: (f: FootState) => void;
  /** Echo Chamber's ghost peel (and its ECHO! when it finds a foot). */
  echo: (x: number, y: number) => void;
  echoHit: (x: number, y: number) => void;
  /** Sprouting Slice: its seed sets off for `p` (the view finds the lost slice's place), moves, lands, and the slice is back. */
  sprout: (n: Flier, p: PizzaState) => void;
  sproutAt: (n: Flier) => void;
  sproutEnd: (n: Flier) => void;
  sproutHeal: (p: PizzaState) => void;
  shinyCrusts: (f: FootState, pay: number) => void;
  dipDrop: (d: Dip) => void;
  /** It fell further (its `at`). */
  dipAt: (d: Dip) => void;
  dipTaken: (d: Dip) => void;
  dipGone: (d: Dip) => void;
  crumb: (x: number, y: number) => void;
  /** The crumbs' count (0: ten made a Golden Crust). */
  crumbCount: (x: number, y: number, n: number) => void;
  /** A kit Legendary went off (its topping's id): its moment at screen level (src/game/legendMoments.ts), as
   *  look.procFired tells a proc's. A look only: it decides nothing. */
  legend: (id: string) => void;
  destroy: () => void;
}

/** Most Golden Crusts Shiny Hunter pays in a run. */
const SHINY_CRUST_CAP = 100;
const ticks = (l: number) => Math.max(0, l - 1);
/** One of a list, by the gameplay roll (Phaser.Utils.Array.GetRandom's draw). */
const pick = <T>(list: readonly T[]): T => list[Math.floor(rng.play() * list.length)];

export class ToppingKit {
  readonly view: ToppingLook;
  private droneT = 0;
  private laces: Tie[] = [];
  private laceT = 0;
  private webs: Tie[] = [];
  private sensed = new WeakSet<FootState>();
  private rung = new WeakSet<FootState>();
  private crit = new WeakSet<FootState>();
  /** Cold Feet's moment has played this wave (a look only). */
  private chilled = false;
  private landed = 0;
  /** True while a smack the kit made itself is landing (it doesn't count or echo). */
  private inner = false;
  private waveT0 = 0;
  private stoneLeft = 0;
  private stonePizza: PizzaState | null = null;
  private sproutLost: PizzaState[] = [];
  private shareAcc = new WeakMap<PizzaState, number>();
  /** Events that came back this wave (Second Look): they don't come back again. */
  private retried = new Set<EventId>();
  // Dough Spinner
  private spin = { lastX: 0, lastY: 0, heading: NaN, acc: 0, still: 0, cool: 0 };

  constructor(private h: KitHost, view: ToppingLook) {
    this.view = view;
  }

  private get run(): Run {
    return this.h.run();
  }

  /** How strongly a trick is on: the levels of the toppings declaring it (Effect.Trick: Run.trick), never their ids. */
  private lv(t: TrickId): number {
    return this.run.trick(t);
  }

  // ——— waves ———

  /** Wave start: shields, the pizza stone, timers. */
  waveStart(n: number): void {
    this.waveT0 = this.h.now();
    this.chilled = false;
    this.landed = 0;
    this.sproutLost = [];
    this.laces = [];
    this.webs = [];
    this.laceT = 0;
    // the pizza stone sits under the middle pizza
    this.stoneLeft = this.lv(Trick.PizzaStone);
    this.placeStone();
    if (this.lv(Trick.MidnightSnack) && n === 50) this.h.recompute();
  }

  /** Wave cleared (boss or not): refunds, rush tips and interest. Runs after the clear bonus is paid. */
  waveEnd(boss: boolean): void {
    const now = this.h.now();
    // Sprouting Slice: the first slices lost this wave grow back
    const back = this.sproutLost.filter((p) => !p.dead);
    back.forEach((p, i) => this.later(500 + i * 260, () => this.sprout(p)));
    this.sproutLost = [];
    // Delivery Rush: a quick wave pays (big waves get a little longer)
    const rush = this.lv(Trick.DeliveryRush);
    if (rush && !boss) {
      const limit = 20 + Math.max(0, this.h.planSize() - 10);
      if (now - this.waveT0 < limit) {
        this.h.tips(30 * rush, 960, 360);
        this.view.delivered();
      }
    }
    // Tip Interest: a share of the tips you're holding
    if (this.lv(Trick.TipInterest)) {
      const n = Math.min(40, Math.floor(this.run.coins * 0.05));
      if (n > 0) {
        this.run.coins += n;
        this.view.interest(n);
      }
    }
    this.hide();
  }

  /** Wave over (or the run): clear the laces and cheese, glows and stone, and park the drone. */
  hide(): void {
    this.laces = [];
    this.webs = [];
    this.view.hide();
    this.removeStone();
  }

  /** Every frame while a wave is being fought. dt is game time, real is wall time. */
  tick(dt: number, real: number): void {
    this.droneTick(dt, real);
    this.spinTick(real);
    // Tied Laces
    const lace = this.lv(Trick.TiedLaces);
    if (lace) {
      this.laceT += dt;
      const every = 8 / (1 + 0.2 * ticks(lace));
      if (this.laceT >= every) {
        this.laceT = 0;
        this.tie();
      }
    }
    for (const l of this.laces) l.t -= dt;
    this.laces = this.laces.filter((l) => l.t > 0 && l.a.alive && l.b.alive);
    for (const w of this.webs) w.t -= dt;
    this.webs = this.webs.filter((w) => w.t > 0 && w.a.alive && w.b.alive);
    this.view.draw(this.laces, this.webs);
    // Sixth Sense: feet about to stomp glow red
    if (this.lv(Trick.SixthSense)) this.senseTick();
    // Doorbell: where each foot is about to arrive glows
    if (this.lv(Trick.Doorbell)) for (const f of this.h.feet()) {
      if (f.state !== 'enter' || f.held || f.pinned || this.rung.has(f) || f.isBossLike) continue;
      this.rung.add(f);
      this.crit.add(f);
      this.view.bell(f.laneX ?? f.x, HOVER_Y - 40);
    }
  }

  /** Cold Feet: regular feet move at half speed for the first 5 s of a wave (its moment with the first foot slowed). */
  footPace(f: FootState): number {
    const cold = this.lv(Trick.ColdFeet) && !f.isBossLike && this.h.now() - this.waveT0 < 5;
    if (cold && !this.chilled) {
      this.chilled = true;
      this.fired(Trick.ColdFeet);
    }
    return cold ? 0.5 : 1;
  }

  /** A kit Legendary went off: its moment (the view's; no gameplay reads it and it draws no random number).
   *  `id`: its topping (the one holding the trick unless given: a used-up one-use topping is given). */
  fired(t: TrickId, id: string | null = this.run.trickHolder(t)): void {
    if (id) this.view.legend(id);
  }

  /** The Last Slice: the table's just come down to one pizza (its moment; the rule is areaSmack and modifiers). */
  lastOne(): void {
    if (this.lv(Trick.LastSlice)) this.fired(Trick.LastSlice);
  }

  /** Oven Mitts: nothing can stun, slow, freeze or snatch the peel. */
  peelGuard(): boolean {
    return this.lv(Trick.OvenMitts) > 0;
  }

  // ——— smacks ———

  /** A smack missed every foot. */
  onMiss(x: number, y: number): void {
    const l = this.lv(Trick.NapkinNinja);
    if (!l || rng.play() >= 0.2 + 0.1 * ticks(l)) return;
    const f = this.nearest(x, y, 900);
    if (!f) return;
    this.h.effects([Action.Throw(Prop.Napkin, Flight.Straight, Hit.None, Target.Struck, Action.Stun(Unit.Seconds(0.5), Target.Struck))], { foot: f }, 0xfff4e0, 'burst');
    this.view.napkinNinja(x, y);
  }

  /** A smack landed on f (combo already counted). */
  onSmackLanded(f: FootState, x: number, y: number): void {
    if (this.inner) return;
    this.landed++;
    const r = this.run;
    // Double Cheese: combo milestones regrow a slice
    const dc = this.lv(Trick.DoubleCheese);
    if (dc && r.combo > 0 && r.combo % (dc >= 2 ? 15 : 25) === 0) {
      const weakest = [...this.h.alivePizzas()].filter((p) => p.slices < p.maxSlices).sort((a, b) => a.slices / a.maxSlices - b.slices / b.maxSlices)[0];
      if (weakest) {
        this.h.heal(weakest, 1);
        this.view.doubleCheese(weakest);
      }
    }
    // Tied Laces: the other foot feels it
    for (const l of this.laces) {
      const other = l.a === f ? l.b : l.b === f ? l.a : null;
      if (other && other.alive) {
        this.h.damage(other, 0.5 + 0.25 * ticks(this.lv(Trick.TiedLaces)), { chain: true });
        this.view.laceHit(other);
      }
    }
    // Fold Over: every 4th (3rd) smack hits twice
    const fo = this.lv(Trick.FoldOver);
    if (fo && this.landed % (fo >= 2 ? 3 : 4) === 0) this.later(90, () => f.alive && this.again(() => this.h.hitFoot(f, x + 10, y - 10), f, 'FOLD!'));
    // Wood-Fired: every 10th (7th) smack is a fireball
    const wf = this.lv(Trick.WoodFired);
    if (wf && this.landed % (wf >= 2 ? 7 : 10) === 0 && f.alive) this.fireball(f);
    // Mozzarella Web
    const mw = this.lv(Trick.MozzWeb);
    if (mw && rng.play() < 0.25 + 0.1 * ticks(mw)) this.web(f);
    // Echo Chamber: the same spot, half a second later
    const ec = this.lv(Trick.EchoChamber);
    if (ec && rng.play() < 0.2 + 0.1 * ticks(ec)) this.echo(x, y);
  }

  /** Doorbell: a foot's first smack after it arrives is a crit. */
  forceCrit(f: FootState): boolean {
    if (!this.crit.has(f)) return false;
    this.crit.delete(f);
    return true;
  }

  /** Damage multiplier on a foot (Sixth Sense). */
  dmgMult(f: FootState): number {
    return this.sensed.has(f) ? 1.25 : 1;
  }

  /** The Last Slice: one pizza left, so every smack hits the whole radius. */
  areaSmack(): boolean {
    return this.lv(Trick.LastSlice) > 0 && this.h.alivePizzas().length === 1;
  }

  /** Head Chef: one more foot (or the same one again) for every throw. */
  extraThrow<F extends FootState>(picks: F[], feet: readonly F[]): F[] {
    if (!this.lv(Trick.HeadChef) || !picks.length) return picks;
    this.fired(Trick.HeadChef);
    const others = feet.filter((f) => throwable(f) && !picks.includes(f));
    return [...picks, others.length ? pick(others) : picks[0]];
  }

  /** On the capped build (the ledger's Tricks phase): The Last Slice and Midnight Snack. Tips stay under their cap. */
  modifiers(L: Ledger, alive: number): void {
    const at = (source: SourceKey, list: EffectData[]) => applyAll(list, { ledger: L, source, phase: Phase.Tricks });
    if (this.lv(Trick.LastSlice) && alive === 1) at(Source.Topping(this.run.trickHolder(Trick.LastSlice)), [
      Eff.Stat(
        Stat.Damage,
        Op.Mul(Unit.Mult(2)),
      ),
    ]);
    if (this.lv(Trick.MidnightSnack) && this.run.wave >= 50) at(Source.Topping(this.run.trickHolder(Trick.MidnightSnack)), [
      Eff.Stat(
        Stat.Damage,
        Op.Mul(Unit.Mult(1.25)),
      ),
      Eff.Stat(
        Stat.CoinMult,
        Op.Add(Unit.Percent(25)),
      ),
    ]);
  }

  // ——— kills, stomps, pizzas ———

  onKill(f: FootState, rollDrop: (ev: EventId) => void): void {
    const st = this.run.stats;
    const x = f.cx;
    const y = f.cy;
    // Shiny Hunter: shinies pay crusts (up to SHINY_CRUST_CAP a run, so stacked shiny toppings can't flood the bank)
    const k = this.run.kit;
    const pay = Math.min(st.shinyCrusts, SHINY_CRUST_CAP - k.shinyCrusts);
    if (f.shiny && pay > 0) {
      k.shinyCrusts += pay;
      this.h.bankCrusts(pay, x, y);
      this.view.shinyCrusts(f, pay);
    }
    // Mimic Whisperer: an opened mimic beaten still rolls its drop
    if (f.type.id === 'mimic' && st.mimicDrop > 0) rollDrop('mimic');
    if (f.isBossLike) return;
    const dip = this.lv(Trick.GarlicDip);
    if (dip && rng.play() < 0.06 + 0.03 * ticks(dip)) this.dropDip(x, y);
    const cc = this.lv(Trick.CrustCrumbs);
    if (cc && rng.play() < 0.05 * cc) this.crumb(x, y);
  }

  /** Pizza Stone: the middle pizza's first stomp each wave is blocked. */
  stoneBlock(p: PizzaState): boolean {
    if (this.stoneLeft <= 0 || p !== this.stonePizza) return false;
    this.stoneLeft--;
    this.view.stoneBlock(p);
    if (this.stoneLeft <= 0) this.removeStone();
    return true;
  }

  /** Slices a stomp took (Sprouting Slice remembers the first ones each wave). */
  noteLoss(p: PizzaState, n: number): void {
    const l = this.lv(Trick.SpareNapkin);
    for (let i = 0; i < n && this.sproutLost.length < l; i++) this.sproutLost.push(p);
  }

  /**
   * Pizza Party: a stomp is shared out, half on the stomped pizza and a quarter on each neighbour (three
   * quarters with one neighbour). Fractions carry over. Returns whole slices to take now, or null when off.
   */
  share<P extends PizzaState>(p: P, dmg: number, nbrs: P[]): [P, number][] | null {
    if (!this.lv(Trick.PizzaParty) || !nbrs.length) return null;
    this.fired(Trick.PizzaParty);
    const parts: [P, number][] = [[p, nbrs.length === 1 ? 0.75 : 0.5], ...nbrs.slice(0, 2).map((q): [P, number] => [q, 0.25])];
    return parts.map(([q, k]) => {
      const acc = (this.shareAcc.get(q) ?? 0) + dmg * k;
      const whole = Math.floor(acc + 1e-6);
      this.shareAcc.set(q, acc - whole);
      return [q, whole];
    });
  }

  /** Second Oven: once per run, the last pizza's loss brings every pizza back. */
  secondOven(): boolean {
    if (!this.lv(Trick.SecondOven) || this.run.kit.secondOvenUsed) return false;
    this.run.kit.secondOvenUsed = true;
    this.fired(Trick.SecondOven);
    return true;
  }

  /** A boss changed phase (Party Popper). */
  onPhase(): void {
    if (!this.lv(Trick.PartyPopper)) return;
    this.view.partyPopper();
    for (const f of this.h.feet()) if (f.alive && f.hittable) f.stun(f.isBossLike ? 0.5 : 1);
  }

  // ——— events ———

  /** This wave's events (0, 1 or 2), after the event toppings. sighting: the hero sighting chance, rolled first (one a wave at most).
   *  hurt: some pizza is missing slices; without that the delivery drone (a slice) isn't dealt. */
  rollEvents(rate: number, sighting = 0, hurt = true): EventId[] {
    const st = this.run.stats;
    const k = this.run.kit;
    this.retried.clear();
    if (st.noEvents) {
      k.retry = null;
      return [];
    }
    const out: EventId[] = [];
    if (k.retry && !(k.retry === 'drone' && !hurt)) {
      out.push(k.retry);
      this.retried.add(k.retry);
      k.retry = null;
    }
    // the event chance is the heat's base chance times every percentage added up (Rubberneck +25%, Earplugs −50%,
    // Grand Parade +200%…); each of the wave's event slots (Grand Parade gives two) rolls it on its own.
    // Event Horizon makes the first one certain.
    const chance = Math.min(1, rate * Math.max(0, st.eventMult));
    for (let i = 0; i < st.eventCount && out.length < 2; i++) {
      let e = rollEvent(i === 0 && st.eventAlways ? 1 : chance, out.includes('sighting') ? 0 : sighting);
      if (!e) continue;
      // Bird Feeder: chests mostly become flyers
      if ((e === 'chest' || e === 'mimic') && st.flyerBias && rng.play() < 0.6) e = pick(['balloon', 'balloon', 'drone', 'drone', 'moth', 'seagull'] as EventId[]);
      // Skeleton Key: fewer mimics
      if (e === 'mimic' && rng.play() >= st.mimicMult) e = 'chest';
      // two events in a wave: never two chests (they'd land on the same spot)
      const box = (x: EventId) => x === 'chest' || x === 'mimic';
      if (box(e) && out.some(box)) e = pick(['balloon', 'drone', 'moth', 'seagull'] as EventId[]);
      // the delivery drone brings a slice: only when a pizza is missing one (another flyer otherwise)
      if (e === 'drone' && !hurt) e = pick(['balloon', 'balloon', 'balloon', 'moth', 'moth', 'seagull'] as EventId[]);
      out.push(e);
    }
    return out;
  }

  /** An event left without being dealt with (Second Look brings it back once). */
  eventMissed(id: EventId): void {
    if (!this.run.stats.eventRetry || this.retried.has(id) || this.run.kit.retry || !this.h.inWave()) return;
    this.run.kit.retry = id;
    this.view.secondLook();
  }

  /** Event drop roll with the drop toppings (a smaller roll is a better one). */
  dropRoll(ev: EventId): () => number {
    const st = this.run.stats;
    const k = (1 + st.dropAdd) * st.dropMult * (ev === 'mimic' && st.mimicDrop > 0 ? st.mimicDrop : 1);
    return () => rng.play() / k;
  }

  /** Shiny-foot chance with the shiny toppings (never above 1 in 30). */
  shinyChance(base: number): number {
    return Math.min(1 / 30, base * this.run.stats.shinyMult);
  }

  /** Rainbow Road: if no shiny has turned up by wave 17, the next regular foot is one. */
  forceShiny(): boolean {
    return this.lv(Trick.RainbowRoad) > 0 && !this.run.kit.rainbowDone && this.run.wave >= 17 && this.run.wave < 20;
  }

  shinySpawned(): void {
    this.run.kit.rainbowDone = true;
    // (Rainbow Road's moment with every shiny while it's owned: its ×5 and its one before wave 20)
    if (this.lv(Trick.RainbowRoad)) this.fired(Trick.RainbowRoad);
  }

  // ——— Dough Spinner: swirl the peel to charge the meter ———
  private spinTick(real: number): void {
    const l = this.lv(Trick.DoughSpinner);
    if (!l || !this.h.inWave()) return;
    const s = this.spin;
    const p = this.h.peelPos();
    const dx = p.x - s.lastX;
    const dy = p.y - s.lastY;
    s.lastX = p.x;
    s.lastY = p.y;
    s.cool -= real;
    const speed = Math.hypot(dx, dy) / Math.max(real, 1e-3);
    if (speed < 260) {
      // too slow to count as swirling: the swirl winds down
      s.still += real;
      if (s.still > 0.35) {
        s.acc = 0;
        s.heading = NaN;
      }
      return;
    }
    s.still = 0;
    const hd = Math.atan2(dy, dx);
    if (!Number.isNaN(s.heading)) {
      let d = hd - s.heading;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      // a sharp turn (zig-zagging) isn't a circle
      if (Math.abs(d) > 1.4) d = 0;
      // turning the other way unwinds the swirl
      if (Math.sign(d) !== Math.sign(s.acc) && Math.abs(s.acc) > 0.3) s.acc *= 0.5;
      s.acc += d;
    }
    s.heading = hd;
    if (Math.abs(s.acc) >= Math.PI * 2 && s.cool <= 0) {
      s.acc = 0;
      s.cool = 0.3;
      this.h.charge(l >= 2 ? 0.09 : 0.06);
      this.view.spin(p.x, p.y);
    }
  }

  // ——— Pizza Drone ———
  private droneTick(dt: number, real: number): void {
    const l = this.lv(Trick.PizzaDrone);
    if (!l) {
      this.view.droneOff();
      return;
    }
    const p = this.h.peelPos();
    const on = this.h.inWave();
    this.view.droneStep(p, on, real);
    if (!on) return;
    this.droneT += dt;
    if (this.droneT < 2) return;
    // it reaches twice as far as your smack, measured from the peel
    const f = this.nearest(p.x, p.y, this.h.smackRadius() * 2);
    if (!f) return;
    this.droneT = 0;
    this.view.droneZap(f);
    // a quarter of a smack, and another quarter each level
    this.h.damage(f, 0.25 * l, { knock: 60, tag: 'kit:drone' });
    this.view.droneKick();
  }

  // ——— the tricks ———

  private tie(): void {
    const live = this.h.feet().filter((f) => throwable(f) && !this.laces.some((l) => l.a === f || l.b === f));
    let best: [FootState, FootState] | null = null;
    let bd = 700;
    for (let i = 0; i < live.length; i++)
      for (let j = i + 1; j < live.length; j++) {
        const d = Math.hypot(live[i].cx - live[j].cx, live[i].cy - live[j].cy);
        if (d < bd) {
          bd = d;
          best = [live[i], live[j]];
        }
      }
    if (!best) return;
    this.laces.push({ a: best[0], b: best[1], t: 5 });
    this.view.tied(best[0], best[1]);
  }

  private web(f: FootState): void {
    const near = this.h
      .feet()
      .filter((o) => o !== f && throwable(o))
      .map((o) => ({ o, d: Math.hypot(o.cx - f.cx, o.cy - f.cy) }))
      .filter((x) => x.d < 600)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);
    if (!near.length) return;
    for (const { o } of near) {
      if (!o.has(Trait.ImmuneSlow)) {
        o.slowT = Math.max(o.slowT, 3);
        o.slowPct = Math.max(o.slowPct, 0.5);
      }
      this.webs.push({ a: f, b: o, t: 3 });
    }
    this.view.web(f);
  }

  /** Wood-Fired: a fireball flies from the peel to the foot (Action.Fly: 160 ms on the game clock) and bursts on it. */
  private fireball(f: FootState): void {
    const p = this.h.peelPos();
    const act = Action.Fly(Unit.Seconds(0.16), Action.Damage(Unit.Mult(4), Target.Struck), Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.Struck));
    const b = fly(this.h.clock(), act, { from: p, to: f, scale: [0.9, 0.5] }, {
      at: (fl) => this.view.fireballAt(fl),
      land: (fl, hit) => {
        this.view.fireballEnd(fl);
        if (!f.alive) return;
        this.view.fireballHit(f);
        this.again(() => this.h.effects([...hit], { foot: f }, 0xff7a2a, 'fire', 'kit:woodfired'), f);
      },
    });
    this.view.fireball(b);
  }

  private echo(x: number, y: number): void {
    this.later(500, () => {
      if (!this.h.inWave()) return;
      this.view.echo(x, y);
      const f = this.nearest(x, y, this.h.smackRadius() + 40);
      if (!f) return;
      this.view.echoHit(x, y);
      this.again(() => this.h.hitFoot(f, x, y), f);
    });
  }

  private senseTick(): void {
    for (const f of this.h.feet()) {
      const soon = f.alive && f.state === 'descend' && !f.phased && (f.stompY - f.y) / Math.max(f.vy, 180) < 1;
      // (its moment as a foot first glows)
      if (soon && !this.sensed.has(f)) this.fired(Trick.SixthSense);
      if (soon) this.sensed.add(f);
      else this.sensed.delete(f);
      this.view.sense(f, soon);
    }
  }

  private placeStone(): void {
    this.removeStone();
    if (this.stoneLeft <= 0) return;
    const ps = [...this.h.alivePizzas()].sort((a, b) => a.x - b.x);
    const p = ps[Math.floor((ps.length - 1) / 2)];
    if (!p) return;
    this.stonePizza = p;
    this.view.stoneOn(p);
  }

  private removeStone(): void {
    this.view.stoneOff();
    this.stonePizza = null;
  }

  /** Sprouting Slice (was Spare Napkin): a seed drops onto the pizza, sprouts, and the slice grows back out of it; the
   *  slice is back as it lands (520 ms on the game clock). */
  private sprout(p: PizzaState): void {
    if (p.dead || p.removed) return;
    // (Action.Fly with no hit on a foot: it lands on the pizza, which grows its slice back; the view draws the seed,
    // the soil, the seed leaves and the slice growing on its way, from how far along it is)
    const n = fly(this.h.clock(), Action.Fly(Unit.Seconds(0.52)), { from: { x: p.x, y: p.surfaceY - 200 }, to: { x: p.x, y: p.surfaceY } }, {
      at: (fl) => this.view.sproutAt(fl),
      land: (fl) => {
        this.view.sproutEnd(fl);
        if (p.dead) return;
        this.h.heal(p, 1);
        this.view.sproutHeal(p);
      },
    });
    this.view.sprout(n, p);
  }

  /** Garlic Dip: a dip pot drops to the table; smack it for tips before it goes. */
  private dropDip(x: number, y: number): void {
    const d: Dip = { at: { x, y }, done: false };
    this.view.dipDrop(d);
    // it bounces down onto the table (its place, which the smack reads, on the game clock)
    this.h.clock().tween({ targets: d.at, y: TABLE_Y - 70, duration: 520, ease: 'Bounce.Out', onUpdate: () => this.view.dipAt(d) });
    this.h.addClickable({
      get x() {
        return d.at.x;
      },
      get y() {
        return d.at.y;
      },
      r: 70,
      priority: 1,
      alive: () => !d.done && this.h.inWave(),
      hit: () => {
        if (d.done) return;
        d.done = true;
        this.view.dipTaken(d);
        this.h.tips(5, d.at.x, d.at.y);
      },
    });
    this.later(6000, () => {
      if (d.done) return;
      d.done = true;
      this.view.dipGone(d);
    });
  }

  /** Crust Crumbs: a crumb pops off; ten make a Golden Crust. */
  private crumb(x: number, y: number): void {
    const k = this.run.kit;
    k.crumbs++;
    this.view.crumb(x, y);
    if (k.crumbs >= 10) {
      k.crumbs = 0;
      this.h.bankCrusts(1, x, y);
    }
    this.view.crumbCount(x, y, k.crumbs);
  }

  // ——— helpers ———

  private nearest(x: number, y: number, r: number): FootState | null {
    let best: FootState | null = null;
    let bd = r;
    for (const f of this.h.feet()) {
      if (!throwable(f)) continue;
      const d = f.distanceTo(x, y);
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    return best;
  }

  /** Run a smack the kit makes itself, so it doesn't count towards (or set off) the kit's own triggers. */
  private again(fn: () => void, f: FootState, label?: string): void {
    if (!f.alive) return;
    this.inner = true;
    try {
      fn();
    } finally {
      this.inner = false;
    }
    if (label && f.alive) this.view.label(f, label);
  }

  private later(ms: number, fn: () => void): void {
    this.h.clock().after(ms, fn);
  }

  /** End of the run or leaving: drop the drawn bits. */
  destroy(): void {
    this.view.destroy();
  }
}
