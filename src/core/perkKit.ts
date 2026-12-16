// The pizza perks' kit: the trigger bus the pizzas' declared effects run on (src/game/perkBus.ts), the one-offs they
// call (Action.Custom: CUSTOM below), the per-hit factors and flags the kit keeps, the table-shaped numbers and the
// hooks the scene calls at each moment that matters (wave start and clear, smack, damage, kill, stomp, a pizza
// destroyed, every frame). Its rules, in the core (plain state, no Phaser); what it
// looks and sounds like is src/game/perkView.ts, told through PerkLook. Its props are plain state here (the rings, the
// ghosts, the splats, the sand wall, the ink and soot, the stone, the lost feet, the embers, the whirls, the bridges,
// the coils, the chest, the meteors, comets, meatballs, snowballs and lava bombs in flight); the view draws them.
//
// Strength: an enhanced pizza's perk counts 1.5 (about +50%), Napoletana adds 5% per copy, and Mystery Meat's perk is
// "big" (counts half as much again); a Séance's copy, a crowned pie and The Very First Slice add more. Run.perkCounts
// already sums the enhanced half, so table-wide perks read `c(perk)`; perks tied to one pizza read `pk(p)`. A number a
// one-off or a rule declares as Enh(plain, enhanced) grows with the rest of it through atStrength
// (src/effects/status.ts): the one-offs read it with `at` (below), rules with ruleAt (src/game/perkRules.ts), by
// `beyond(p)`, the strength beyond plain or enhanced. Counts and once-a-run things are read plain or enhanced (num).
//
// Gameplay randomness is rng.play (src/core/rng.ts); everything cosmetic is the view's (crand()). Gameplay timing
// is on the game clock; the flights below are clock tweens of their state, with the same targets and props as the
// pictures they used to move (so a look that draws on each update draws as often as it did).

import { HOVER_Y } from '../config';
import { PIZZAS } from '../content/pizzaData';
import type { PizzaPerk } from '../data/pizzaNames';
import { FOOT_BY_ID } from '../data/feet';
import { tunaTips } from '../data/perkWave';
import { WAVES_PER_ACT } from '../data/stages';
import { save } from '../systems/save';
import type { Run } from '../game/Run';
import { applyAll, Effect, Grows, Op, Phase, Stat, Unit, UnitKind, type EffectData } from '../effects';
import { isGrowing, type Ledger, type ValueCtx } from '../effects/ledger';
import { Source, type PizzaSource, type SourceKey, type SourceRef, type SourceShare } from '../effects/source';
import { STAT_DEFS } from '../effects/stats';
import { Action, Ally, Answer, GameEvent, Hit, HitStat, Target, grantsPerk, type ActionHost, type Fire, type HitQuery, type HitStatId } from '../effects';
import { runAction, type CustomNums } from '../effects/actions';
import { legendDmg } from '../game/legendary';
import type { ActionData, AtData } from '../effects/actions';
import { PerkBus, type BusHost } from '../game/perkBus';
import { PERK_TABLE } from '../game/perkStats';
import { Custom, Factor, Flag, Look, type CustomId, type FactorId, type FlagId, type LookId } from '../game/perkEffects';
import { pizzaOf } from '../effects/events';
import { Rule } from '../effects/rule';
import { boostOf, declares, hasRule, perksWith, pizzaWeight } from '../game/perkRules';
import type { RuleId } from '../effects/rule';
import { atStrength, beyond, ByStrength, ENHANCED_STRENGTH, pickEnh, type ByStrengthId, type MaybeEnh } from '../effects/status';
import type { GameClock } from './clock';
import { fly, type Flying } from './fly';
import type { FootState } from './foot';
import type { LegendActs, LegendHost } from './legendHost';
import type { PizzaState } from './pizza';
import { ALL_PERKS, BORROW_POOL, ECHO_SKIP, MYSTERY_POOL, borrowLine, echoPerk, sinkPct } from './pizzaBorrow';
import { rng } from './rng';
import { Trait } from '../effects/trait';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** One of a list, by the gameplay roll (Phaser.Utils.Array.GetRandom's draw). */
const pick = <T>(list: readonly T[]): T => list[Math.floor(rng.play() * list.length)];

/** A number a one-off declares on its pizza (`Action.Custom(Custom.X, { key: … })`), its enhanced value if it has one:
 *  as declared (a count, a once-a-run number, a cap). */
const num = (n: CustomNums | undefined, key: string, enhanced = false): number => pickEnh(declaredNum(n, key), enhanced);
const declaredNum = (n: CustomNums | undefined, key: string): MaybeEnh<number> => {
  const v = n?.[key];
  if (v === undefined) throw new Error(`[perks] a one-off reads ${key}, which its pizza doesn't declare`);
  return v;
};

/** A one-off as its pizza declares it: the numbers on its action and the trigger it's in (an Every's seconds, an Nth's
 *  count), for the kit's work outside the moment (Colossus Forge's and Skald's Saga's bonuses on the ledger) and the
 *  STATS tab's tiles (src/game/buildStats.ts). Looked up once, after the pizzas have loaded. */
export interface OneOff {
  n: CustomNums;
  /** Its trigger's seconds (an Effect.Every), if it has them. */
  seconds: number | undefined;
  /** Its trigger's count (an .Nth), if it has one. */
  nth: MaybeEnh<number> | undefined;
}
const declared = new Map<string, OneOff>();
export function oneOff(perk: PizzaPerk, id: CustomId): OneOff {
  const key = `${perk}/${id}`;
  let d = declared.get(key);
  if (d) return d;
  const walk = (acts: readonly ActionData[]): CustomNums | undefined => {
    for (const a of acts) {
      if (a.a === 'custom' && a.id === id && a.n) return a.n;
      if (a.a === 'later' || a.a === 'area' || a.a === 'otherwise') {
        const m = walk(a.acts);
        if (m) return m;
      }
    }
    return undefined;
  };
  for (const pz of PIZZAS) {
    if (pz.perk !== perk) continue;
    for (const e of pz.effects ?? []) {
      if (d || !('actions' in e)) continue;
      const n = walk(e.actions);
      const t = e as EffectData & { seconds?: number; nth?: { n: MaybeEnh<number> } };
      if (n) d = { n, seconds: t.seconds, nth: t.nth?.n };
    }
  }
  if (!d) throw new Error(`[perks] ${perk} declares no numbers on ${id}`);
  declared.set(key, d);
  return d;
}
const numsOf = (perk: PizzaPerk, id: CustomId): CustomNums => oneOff(perk, id).n;

/** The field the kit looks at. */
export interface PerkArena {
  allFeet(): FootState[];
  allPizzas(): PizzaState[];
  alivePizzas(): PizzaState[];
  /** The game clock's time, in seconds. */
  now(): number;
  clock(): GameClock;
  /** The Ghost's possessed pizza. */
  possessed(): PizzaState | null;
  inWave(): boolean;
  /** A moment of slow motion (Volcano Calzone's eruption): the world's pace, so the core's. */
  dramatic(sec: number): void;
  /** A centre banner (Nonna's Secret): the core's, as every one is (the NEW FOOT card waits for it). */
  banner(big: string, small: string, kind: 'boss' | 'loc' | 'clear' | 'phase'): void;
  addClickable(c: { x: number; y: number; r: number; priority?: number; alive(): boolean; hit(): void }): void;
}

/** What the scene lends the kit (its private parts, as callbacks). */
export interface PerkHost {
  run(): Run;
  /** tag: where the STATS tab files it (each perk's own key). */
  dealDamage(f: FootState, amount: number, source: 'explode' | 'olive' | 'cutter' | 'direct', knock?: number, tag?: string): void;
  giveTips(n: number, x: number, y: number): void;
  healPizza(p: PizzaState, n: number): void;
  /** A stomp's share lands on p (Bifröst Rainbow's split): n slices off, as a shared stomp's share (no stomp of its own). */
  shareStomp(p: PizzaState, n: number): void;
  neighbours(p: PizzaState): PizzaState[];
  recompute(): void;
  /** One more free reroll in the next shop. */
  addReroll(): void;
  toast(id: string, title: string, body: string): void;
  /** Move a foot to a free lane over another pizza (Squid Ink Nero): the new pizza, or null if none is free. */
  relane(f: FootState): PizzaState | null;
  /** Defeat a foot outright (Act 3's portal and black hole): a kill, paid and counted like any. */
  kill(f: FootState): void;
}

// ——— the props' state (the view draws each) ———

/** A prop in flight on the game clock (a meteor, a meatball, a lava bomb, a comet; the snowball and Surtr's fire on
 *  their arcs): Action.Fly's shared flight (src/core/fly.ts). */
export type Flight = Flying;
/** Haunted Hawaiian's ring: its pizza and which of its rings, and where it is this frame. */
export interface Ring {
  p: PizzaState;
  i: number;
  x: number;
  y: number;
  ang: number;
}
/** Phantom Waltz's friendly ghost: a sprite guarding a pizza (never a foot, so nothing can zombify it). */
export interface Ghost {
  p: PizzaState;
  ready: boolean;
}
/** Squid Ink Nero's ink, Chimney Soot Pie's soot: until when, and the foot's wander. */
export interface Wander {
  until: number;
  bx: number;
  ph: number;
}
/** A splat of cream on a pie (Cream Pie Supreme): where on it. */
export interface Splat {
  dx: number;
}
/** Ember Shade's embers, hanging where a foot fell. */
export interface Ember {
  x: number;
  y: number;
  done: boolean;
}
/** Rainbow Bridge's Bifröst over a lane. */
export interface Bridge {
  src: PizzaState;
  perk: string;
  lane: PizzaState;
  x: number;
  r: number;
  k: number;
  /** What a foot under it takes more (+40%), × its pie's strength (k). */
  pct: number;
}
/** Pirate's Treasure's chest: where it sits, and whether it's been smacked open. */
export interface Chest {
  x: number;
  y: number;
  open: boolean;
}
/** A held foot's time (Gorgon's stone, Charybdis's whirl, Jörmungandr's coils), and what it takes while held. */
export interface Held {
  until: number;
  mult?: number;
}
/** A foot lost in the labyrinth: when its wait started (−1: not back in its hover yet) and how long it is. */
export interface Lost {
  start: number;
  sec: number;
}

/** What the kit's rules tell their view (src/game/perkView.ts draws it). The view never writes the state. Each moment
 *  is told where the old kit drew it, in the same order against the rules (a hit's looks after the hit…), so the
 *  cosmetic draws come in the order they always did. */
export interface PerkLook {
  /** A pizza's named look as its perk's action runs (Look.X: quips, sounds, the pizza's moment). */
  show: (look: LookId, fire: Fire) => void;
  /** The pizzas light up (their moment, no quip). */
  fired: (pies: readonly PizzaState[]) => void;
  /** A pizza's label and face drawn again (its colour, its pick or its echo changed; not once its picture's gone). */
  redraw: (p: PizzaState) => void;
  /** A held foot's tint goes (the wave's over and it's free). */
  untint: (f: FootState) => void;
  // ——— flights ———
  meteor: (m: Flight) => void;
  meteorAt: (m: Flight) => void;
  meteorHit: (m: Flight, f: FootState) => void;
  meteorQuip: (f: FootState) => void;
  comet: (head: Flight, f: FootState, pies: PizzaState[], light: boolean) => void;
  cometAt: (head: Flight) => void;
  cometHit: (head: Flight, f: FootState, light: boolean) => void;
  cometQuip: (f: FootState) => void;
  meatball: (b: Flight) => void;
  meatballAt: (b: Flight) => void;
  meatballRoll: (b: Flight) => void;
  meatballGone: (b: Flight) => void;
  meatballHit: (t: FootState) => void;
  /** Volcano Calzone erupts (`slowMo`: its moment of slow motion, called where the eruption's looks always made it). */
  erupt: (p: PizzaState) => void;
  lavaBomb: (b: Flight) => void;
  lavaAt: (b: Flight) => void;
  /** A lava bomb lands (its blast if the foot's still up, before the hit). */
  lavaHit: (b: Flight, f: FootState) => void;
  snowball: (a: Flight, p: PizzaState) => void;
  snowballAt: (a: Flight) => void;
  snowballHit: (a: Flight, t: FootState) => void;
  snowballQuip: (t: FootState, frozen: boolean) => void;
  spreadStart: (x: number, y: number, pies: PizzaState[]) => void;
  spreadBall: (a: Flight) => void;
  spreadAt: (a: Flight) => void;
  spreadLand: (a: Flight, o: FootState, caught: boolean) => void;
  // ——— timers and kills ———
  steamVents: (pies: PizzaState[], light: boolean) => void;
  steamJet: (f: FootState, light: boolean) => void;
  sirenSong: (src: PizzaState | undefined, pies: PizzaState[]) => void;
  sirenFoot: (src: PizzaState | undefined, f: FootState, stunned: boolean, light: boolean) => void;
  fleece: (f: FootState, pct: number, pies: PizzaState[]) => void;
  saga: (p: PizzaState, pct: number, light: boolean) => void;
  forgeStrike: (p: PizzaState, pct: number, light: boolean) => void;
  lossTipsQuip: (ps: PizzaState[], pct: number) => void;
  frostFire: (f: FootState, p: PizzaState, frozen: boolean) => void;
  frostFireBurn: (f: FootState) => void;
  // ——— stomps ———
  shellShut: (f: FootState, p: PizzaState) => void;
  /** Granite Crust: the stone on the pie (then, an ordinary foot, its grey once it's stunned). */
  stone: (f: FootState, p: PizzaState, boss: boolean, sec: number) => void;
  stoned: (f: FootState) => void;
  halfStomp: (f: FootState, p: PizzaState, whole: number) => void;
  pieSplat: (f: FootState, p: PizzaState, s: Splat) => void;
  slip: (f: FootState, p: PizzaState, pies: PizzaState[]) => void;
  splatsGone: (all: boolean) => void;
  /** The sand wall goes up: each Sundae's towers (one a stomp it takes), and the stomps left as it settles. */
  sandUp: (each: readonly (readonly [PizzaState, number])[], left: () => number) => void;
  /** The wall takes a stomp: its tower, the wall and the sand (before the knock), then the thud and the quip. */
  sandBlock: (f: FootState, p: PizzaState) => void;
  sandBlocked: (f: FootState, p: PizzaState, left: number, pies: PizzaState[]) => void;
  sandGone: (all: boolean) => void;
  ghostRise: (g: Ghost, f: FootState, pies: PizzaState[]) => void;
  /** Its glide to its pizza (`u`: 0…1, eased), and its arrival. */
  ghostGlide: (g: Ghost, u: number) => void;
  ghostReady: (g: Ghost) => void;
  ghostStep: (g: Ghost, now: number) => void;
  ghostAway: (g: Ghost) => void;
  /** A ghost takes the stomp: it swoops into the foot (then, after its knock, the quip). */
  ghostSwoop: (g: Ghost, f: FootState) => void;
  ghostBlock: (g: Ghost, f: FootState, pies: PizzaState[]) => void;
  ghostsBack: (gone: readonly Ghost[], kept: readonly Ghost[]) => void;
  ghostsHide: (ghosts: readonly Ghost[], all: boolean) => void;
  // ——— held feet ———
  inkSpray: (f: FootState, light: boolean) => void;
  inked: (f: FootState, ink: Wander, pies: PizzaState[]) => void;
  /** Every frame: the ink rides on the foot (`end`: it's wearing off now). */
  inkStep: (f: FootState, now: number, end: boolean) => void;
  sootGust: (f: FootState, t: PizzaState) => void;
  sooted: (f: FootState, t: PizzaState) => void;
  sootStep: (f: FootState, now: number, end: boolean, inked: boolean) => void;
  /** Ink, soot or the maze left a foot that's free of them all: its tint goes. */
  released: (f: FootState) => void;
  whirlpool: (f: FootState, pies: PizzaState[]) => void;
  whirlStep: (f: FootState, now: number, end: boolean) => void;
  whirlGone: (f: FootState) => void;
  gazeStart: (f: FootState, p: PizzaState) => void;
  gazeSet: (f: FootState) => void;
  gazeQuip: (f: FootState) => void;
  stoneStep: (f: FootState, now: number, end: boolean) => void;
  crumble: (f: FootState) => void;
  lose: (f: FootState, p: PizzaState) => void;
  mazeStep: (f: FootState, now: number) => void;
  mazeGone: (f: FootState) => void;
  coil: (f: FootState, p: PizzaState, sec: number) => void;
  coilStep: (f: FootState, now: number, end: boolean) => void;
  coilGone: (f: FootState) => void;
  /** The wave's over: the ink, soot, stone, mazes, whirls, embers, bridges and coils go (all: the scene's going). */
  heldGone: (all: boolean) => void;
  // ——— smacks ———
  tripleBite: (f: FootState, p: PizzaState) => void;
  tripleHead: (f: FootState, i: number, side: number) => void;
  tripleHit: (f: FootState) => void;
  quake: (f: FootState, k: number, was: boolean, pies: PizzaState[], light: boolean) => void;
  bridgeHit: (f: FootState, mult: number, bridges: readonly Bridge[], light: boolean) => void;
  frostbiteHit: (f: FootState, pct: number, pies: PizzaState[], light: boolean) => void;
  // ——— auras and the table ———
  embers: (e: Ember, pies: PizzaState[]) => void;
  emberGlow: (e: Ember) => void;
  emberCatch: (e: Ember, f: FootState, dps: number) => void;
  harpyGust: (p: PizzaState, feet: FootState[], light: boolean) => void;
  timeStop: (pies: PizzaState[]) => void;
  timeStopFrost: (f: FootState, dt: number) => void;
  chorizo: (f: FootState) => void;
  burrata: (p: PizzaState) => void;
  bossShield: (p: PizzaState) => void;
  rainbow: (p: PizzaState, next: number) => void;
  mysteryReveal: (p: PizzaState, line: string) => void;
  sinkWave: (p: PizzaState, pct: number, pick: number) => void;
  bridgeUp: (b: Bridge, p: PizzaState) => void;
  bridgeStep: (b: Bridge, now: number) => void;
  bridgeGone: (b: Bridge) => void;
  olympian: (p: PizzaState) => void;
  untouchable: (p: PizzaState) => void;
  howl: (p: PizzaState, src: PizzaState, pies: PizzaState[], light: boolean) => void;
  howlFlee: (f: FootState) => void;
  echoed: (e: PizzaState, name: string) => void;
  /** Haunted Hawaiian's rings: their sprites kept in step with the rings, each placed where it is, a hit's spark. */
  ringsSync: (rings: readonly Ring[]) => void;
  ringAt: (r: Ring, now: number) => void;
  ringHit: (r: Ring) => void;
  ringsGone: () => void;
  /** Nonna's Secret: the banner (then a ring on each pizza as it's healed). */
  nonna: () => void;
  nonnaRing: (p: PizzaState) => void;
  chest: (c: Chest) => void;
  /** The chest is smacked open (its coins come from where it sits). */
  chestOpen: (c: Chest, crusts: number) => void;
  chestBanked: (c: Chest, crusts: number) => void;
  chestGone: (c: Chest, missed: boolean) => void;
  /** Every frame of a wave: the chest bobs. */
  chestStep: (c: Chest) => void;
}

export class PizzaPerkKit {
  private a: PerkArena;
  private h: PerkHost;
  readonly view: PerkLook;
  private timeStopT = 0;
  /** Tikka Time Machine's freeze, waiting for the wave's first feet to arrive. */
  private timeStopPending = 0;
  private rings: Ring[] = [];
  private ringAngle = 0;
  private ringCd = new WeakMap<FootState, number>();
  private phases = new WeakMap<FootState, number>();
  private lastStomp = new WeakMap<PizzaState, number>();
  private chest: Chest | null = null;
  /** Seconds this wave with a foot on the table (Speed Slice's goal), and kills this wave. */
  private footTime = 0;
  private waveKills = 0;
  /** A pizza was destroyed this run (Untouchable's goal). */
  private lost = false;
  /** Has the run lost a pizza (Untouchable's record)? Saved with the run. */
  get anyLost(): boolean {
    return this.lost;
  }
  /** A wave's opening changed a perk (a new colour, a pick): the stats are worked out again after it. */
  private changed = false;
  /** Seaside Fritto: a slice was lost last wave, so this one pays more (saved with the run). */
  lostLastWave = false;
  /** Rinkside Pretzel Pie: smacks are quicker until then (arena seconds). */
  private rushUntil = -99;
  // ——— the Epic Chef's Specials (step 4, batch 1) ———
  /** Squid Ink Nero: inked feet, wandering off to a new lane until then (arena seconds). */
  private inked = new Map<FootState, Wander>();
  /** Cream Pie Supreme: the pie splat left on a pizza, where it lies. */
  private splats = new Map<PizzaState, Splat>();
  /** Sandcastle Sundae: stomps the sand wall can still block this wave. */
  private sandLeft = 0;
  /** T-Rex Ribs: the table shakes (+damage) until then (arena seconds). */
  private quakeUntil = -99;
  /** Chimney Soot Pie: the pizza each foot was last sooted over (once per arrival), and the soot on it now. */
  private sootFor = new WeakMap<FootState, PizzaState>();
  private sooted = new Map<FootState, Wander>();
  /** Phantom Waltz: the friendly ghosts guarding pizzas (sprites, never feet: nothing can zombify them). */
  private ghosts: Ghost[] = [];
  // ——— the Epic Pizzeria pizzas (step 4, batch 2) ———
  /** Colossus Forge: waves survived this run (saved with the run). */
  forgeWaves = 0;
  /** Gorgon's Gaze: feet turned to stone (×2 damage) until then. */
  private stoned = new Map<FootState, Held>();
  /** Labyrinth Lasagne: lost feet. Their wait starts when they're back in their hover (start < 0 till then). */
  private lostFeet = new Map<FootState, Lost>();
  /** Ember Shade: embers left where feet fell, waiting for the next foot through. */
  private embers: Ember[] = [];
  /** Harpy Feather Pie: seconds since each pie's last gust, and the feet being blown up (px still to go). */
  private harpyT = new Map<PizzaState, number>();
  private blown = new Map<FootState, number>();
  /** Charybdis Swirl: feet spinning in a whirlpool. */
  private whirled = new Map<FootState, Held>();
  // ——— the Epic milestones (step 4, batch 3) ———
  /** Rainbow Bridge: the lanes bridged this wave (+40% damage to feet in them). */
  private bridges: Bridge[] = [];
  /** Serpent's Coil: feet held in Jörmungandr's coils until then. */
  private coiled = new Map<FootState, Held>();
  /** The Legendaries' perks (src/core/legends1.ts … legends7.ts, built with their views by src/game/pizzaLegends.ts). */
  readonly legends: LegendActs;
  /** The trigger bus the ported perks run on (src/game/perkBus.ts, src/game/perkEffects.ts), and its view of the game. */
  private bus: PerkBus;
  private host: BusHost;

  constructor(arena: PerkArena, host: PerkHost, view: PerkLook, legends: (host: LegendHost) => LegendActs) {
    this.a = arena;
    this.h = host;
    this.view = view;
    this.legends = legends({
      run: () => this.run,
      c: (perk) => this.c(perk),
      granting: (perk) => this.with(perk),
      pk: (p) => this.pk(p),
      beyond: (p) => this.beyond(p),
      bossFight: () => this.bossOn(),
      dealDamage: (f, n, source, knock, tag) => host.dealDamage(f, n, source, knock, tag),
      recompute: () => host.recompute(),
      heal: (p, n) => host.healPizza(p, n),
      shareStomp: (p, n) => host.shareStomp(p, n),
      kill: (f) => host.kill(f),
      strike: (f, perk, act, k = 1) => void runAction(act, this.host, { perk, ev: { foot: f }, foot: f, pizza: null, pizzas: [], k: () => k }),
    });
    this.host = this.busHost();
    this.bus = new PerkBus(this.host);
  }

  private get clock(): GameClock {
    return this.a.clock();
  }

  /** The shared actions' game side (tips, heals, the clock, hits…), for the peel's bus too (src/game/peelBus.ts). */
  actionHost(): ActionHost {
    return this.host;
  }

  /** The bus's view of the game: the table and its strengths, the field, and the shared actions' game side. */
  private busHost() {
    const a = this.a;
    const h = this.h;
    const where = (at: AtData, fire: Fire): [number, number] => {
      if (at.at === 'foot' && fire.foot) return [fire.foot.cx, fire.foot.cy + at.dy];
      const p = fire.pizza ?? fire.pizzas[0];
      return p ? [p.x, p.surfaceY + at.dy] : [960, 800 + at.dy];
    };
    const host: BusHost = {
      c: (perk) => this.c(perk),
      pk: (p) => this.pk(p),
      granting: (perk) => this.with(perk),
      feet: () => a.allFeet(),
      possessed: () => a.possessed(), // eslint-disable-line effects/no-own-off-switch -- the bus's own view of the Ghost
      tips: (n, at, fire) => {
        const [x, y] = where(at, fire);
        h.giveTips(n, x, y);
      },
      reroll: () => h.addReroll(),
      heal: (p, n) => h.healPizza(p, n),
      table: () => a.alivePizzas(),
      neighbours: (p) => h.neighbours(p),
      meter: (add) => (this.run.super = Math.min(1, this.run.super + add)),
      crust: (n) => this.run.bank(n),
      damage: () => this.run.stats.damage,
      wave: () => this.wave(),
      boost: () => this.boost(),
      beyond: (ps) => this.beyondOf(ps),
      later: (ms, fn) => void this.clock.after(ms, fn),
      now: () => this.clock.now,
      // (Phantom Waltz's friendly ghost, or Second Rise's risen dough: src/core/legends4.ts)
      summon: (ally, fire) => {
        if (!fire.foot) return;
        if (ally === Ally.RisenDough) this.legends.act4.rise(fire.foot, fire.perk as PizzaPerk, fire.k(), fire.pizzas);
        else this.raiseGhost(fire.foot);
      },
      // (Midnight Slice's mark on a foot: the searchlight's reticle finds it, Act 7's view)
      show: (look, fire) => (look === Look.NightMark ? void (fire.foot && this.legends.act7.view.nightMarked(fire.foot)) : this.view.show(look as LookId, fire)),
      custom: (id, fire, n) => this.CUSTOM[id as CustomId](fire, n),
      tunaTips: (wave, enhanced) => tunaTips(wave, enhanced),
      legendDmg: (m) => legendDmg(m, this.run.stats.damage, this.run.heat),
      hurt: (f, n, o, fire) => {
        if (o.push) f.knock(o.push);
        h.dealDamage(f, n, o.source ?? 'explode', o.knock, `perk:${fire.perk}`);
      },
      factor: (id, q) => this.FACTORS[id as FactorId](q),
      flag: (id) => this.FLAGS[id as FlagId](),
    };
    return host;
  }

  /** The ported perks' one-offs (Action.Custom): each the kit's own, its look told to the view. False: it didn't happen. */
  private readonly CUSTOM: Record<CustomId, (fire: Fire, n?: CustomNums) => boolean | void> = {
    [Custom.Meteor]: (fire, n) => void (fire.foot && this.meteor(fire, fire.foot, num(n, 'hit'))),
    [Custom.SteamVents]: (_fire, n) => this.steamVents(num(n, 'knock')),
    [Custom.Comet]: (fire, n) => void (fire.foot && this.comet(fire, fire.foot, num(n, 'hit'))),
    [Custom.SirenSong]: (_fire, n) => this.sirenSong(num(n, 'stun'), num(n, 'lull')),
    [Custom.PieSplat]: ({ foot }) => void (foot && this.pieSplat(foot)),
    [Custom.Embers]: ({ foot }, n) => void (foot && this.dropEmbers(foot, num(n, 'max'))),
    [Custom.Fleece]: ({ foot }) => void (foot && this.view.fleece(foot, Math.round(50 * this.c('goldenFleece')), this.with('goldenFleece'))),
    [Custom.SpreadFire]: ({ foot }, n) => void (foot && this.spreadFire(foot, num(n, 'max'), num(n, 'reach'))),
    [Custom.SagaVerse]: () => {
      this.h.recompute();
      const light = this.bossOn();
      for (const p of this.with('skaldSaga')) this.view.saga(p, this.skaldPct(p), light);
    },
    // Rinkside Pretzel Pie: a kill gets the smacks going (its pop shows when a rush starts, not on every kill)
    [Custom.KillRush]: (_fire, n) => {
      if (!this.rushing()) this.view.fired(this.with('killRush'));
      this.rushUntil = this.a.now() + num(n, 'sec');
    },
    [Custom.Meatball]: (fire, n) => {
      const f = fire.foot;
      const t = fire.pizza;
      if (!f || !t) return;
      const k = fire.k();
      const hit = num(n, 'hit');
      const x = f.cx;
      const y = f.cy;
      this.clock.after(120, () => this.meatball(fire, x, y, t, k, hit));
    },
    [Custom.InkSpray]: ({ foot, pizzas }, n) => void (foot && this.inkSpray(foot, pizzas, n)),
    [Custom.Snowball]: ({ pizza }, n) => !!pizza && this.snowball(pizza, n),
    [Custom.Whirlpool]: ({ foot }, n) => void (foot && this.whirlpool(foot, num(n, 'stun'))),
    [Custom.TripleBite]: ({ foot, pizza }, n) => void (foot && pizza && this.tripleBite(foot, pizza, num(n, 'hit'))),
    [Custom.Quake]: (fire, n) => void (fire.foot && this.quake(fire.foot, fire.k(), num(n, 'sec'))),
    [Custom.Lose]: ({ foot, pizza }, n) => void (foot && pizza && this.lose(foot, pizza, this.at(n, 'sec', pizza))),
    // Fire and Ice: frozen, then (once it thaws) burning
    [Custom.FrostFire]: (fire, n) => {
      const f = fire.foot;
      const p = fire.pizza;
      if (!f || !p) return;
      const freeze = this.at(n, 'freeze', p);
      if (!f.isBossLike) f.stun(freeze, true);
      this.view.frostFire(f, p, !f.isBossLike);
      const dps = num(n, 'dps') * fire.k();
      const canBurn = !f.native(Trait.ImmuneBurn);
      // (it thaws, then burns: a boss isn't frozen, so its burn comes at once)
      this.clock.after(f.isBossLike ? 100 : freeze * 1000, () => {
        if (!f.alive || !canBurn) return;
        f.burnT = Math.max(f.burnT, num(n, 'burn'));
        f.burnDps = Math.max(f.burnDps, dps);
        this.view.frostFireBurn(f);
      });
    },
    [Custom.ForgeStrike]: ({ pizza }) => {
      if (pizza && this.forgeWaves > 0) this.view.forgeStrike(pizza, Math.round(this.forgePct(pizza)), this.bossOn());
    },
    [Custom.LossTipsQuip]: () => {
      if (!this.lossTipsOn()) return;
      this.clock.after(1200, () => {
        const ps = this.with('lossTips');
        if (!ps.length) return;
        this.view.lossTipsQuip(ps, Math.round(12 * this.c('lossTips')));
      });
    },
    [Custom.Chest]: () => this.spawnChest(),
    // ——— the stomp defences: true when this one blocked it (the moment's pizza: pizzaOf) ———
    [Custom.Slip]: ({ foot, ev }, n) => {
      const p = pizzaOf(ev);
      return !!foot && !!p && this.slip(foot, p, n);
    },
    [Custom.ShellShut]: ({ foot: f, pizza: p }, n) => {
      if (!f || !p) return false;
      const last = this.lastStomp.get(p) ?? -99;
      if (this.a.now() - last >= this.at(n, 'within', p)) return false;
      this.view.shellShut(f, p);
      f.knock(num(n, 'knock'));
      return true;
    },
    // Nonna's Masterpiece: her ladle swats the first stomp(s) of a wave (src/core/legends1.ts)
    [Custom.Ladle]: ({ foot, ev, pizzas }) => {
      const p = pizzaOf(ev);
      return !!foot && !!p && this.legends.act1.ladle(foot, p, pizzas);
    },
    // Granite Crust: the stomp turns to stone on the pie
    [Custom.Stone]: ({ foot, pizza }, n) => {
      if (!foot || !pizza) return false;
      this.stone(foot, pizza, this.at(n, 'stun', pizza), num(n, 'knock'));
      return true;
    },
    [Custom.GhostGuard]: ({ foot, ev }) => {
      const p = pizzaOf(ev);
      const g = p && this.ghosts.find((o) => o.p === p && o.ready);
      if (!foot || !g) return false;
      this.ghostBlock(g, foot);
      return true;
    },
    [Custom.SandWall]: ({ foot, ev }) => {
      const p = pizzaOf(ev);
      if (!foot || !p || this.sandLeft <= 0) return false;
      this.sandBlock(foot, p);
      return true;
    },
    // Sandcastle Citadel: its walls take what the Sundae's leave (src/core/legends2.ts)
    [Custom.CitadelWall]: ({ foot, ev }) => {
      const p = pizzaOf(ev);
      return !!foot && !!p && this.legends.act2.citadelStomp(foot, p);
    },
    // ——— the per-foot auras ———
    [Custom.TimeStopArrive]: () => {
      if (!(this.timeStopPending > 0 && this.a.allFeet().some((f) => f.alive && !f.isBossLike && f.y > 60))) return false;
      this.timeStopT = this.timeStopPending;
      this.timeStopPending = 0;
      this.view.timeStop(this.with('timeStop'));
    },
    [Custom.PestoSlow]: (fire, n) => {
      const f = fire.foot;
      if (!f) return false;
      f.brain.pestoT = Number(f.brain.pestoT ?? 0) + ('dt' in fire.ev ? fire.ev.dt : 0);
      f.slowAbove = Math.min(num(n, 'max'), f.slowAbove + num(n, 'per') * fire.k() * Number(f.brain.pestoT));
    },
    [Custom.PestoLetGo]: ({ foot: f }) => {
      if (f?.brain.pestoT) f.brain.pestoT = 0;
    },
    [Custom.ChorizoFlare]: ({ foot: f, pizza: t, ev }, n) => {
      if (!f || !t) return false;
      f.brain.chorizoT = Number(f.brain.chorizoT ?? 0) + ('dt' in ev ? ev.dt : 0);
      if (Number(f.brain.chorizoT) < this.at(n, 'after', t, ByStrength.Pace)) return;
      f.brain.chorizoT = -99;
      f.burnT = Math.max(f.burnT, num(n, 'burn'));
      f.burnDps = Math.max(f.burnDps, num(n, 'dps'));
      this.view.chorizo(f);
    },
    [Custom.TimeStopHold]: ({ foot: f, ev }) => {
      if (!f || !(this.timeStopT > 0 && !f.isBossLike && f.stunT < this.timeStopT)) return false;
      f.stun(this.timeStopT, true);
      this.view.timeStopFrost(f, 'dt' in ev ? ev.dt : 0);
    },
    [Custom.PhaseHeal]: ({ foot: f }, n) => {
      if (!f) return false;
      const was = this.phases.get(f) ?? f.phase;
      if (f.phase > was) for (const p of this.with('phaseHeal')) {
        this.h.healPizza(p, num(n, 'slices', p.enhanced));
        this.view.burrata(p);
      }
      this.phases.set(f, f.phase);
    },
    // ——— a wave opening ———
    [Custom.GhostsBack]: () => {
      // the ghosts come back out to guard their pizzas (one whose pizza left the table in the shop goes with it)
      const table = this.a.alivePizzas();
      const gone = this.ghosts.filter((g) => !table.includes(g.p));
      this.ghosts = this.ghosts.filter((g) => table.includes(g.p));
      this.view.ghostsBack(gone, this.ghosts);
    },
    // Bufala: shields up for the boss
    [Custom.BossShield]: ({ pizza: p }, n) => {
      if (!p) return false;
      p.setShield(p.shieldCharges + num(n, 'shields', p.enhanced));
      this.view.bossShield(p);
    },
    // Arcobaleno takes a new colour every wave
    [Custom.RainbowShift]: ({ pizza: p }) => {
      if (!p) return false;
      const was = Number(p.flags.borrow ?? -1);
      let next = Math.floor(rng.play() * BORROW_POOL.length);
      if (next === was) next = (next + 1) % BORROW_POOL.length;
      p.flags.borrow = next;
      this.view.redraw(p);
      this.changed = true;
      this.clock.after(900, () => {
        if (p.dead) return;
        this.view.rainbow(p, next);
      });
    },
    // Mystery Meat shows its hand on the first wave it plays (an Echo Slice beside it can copy it now)
    [Custom.MysteryReveal]: ({ pizza: p }) => {
      if (!p || p.flags.revealed) return false;
      p.flags.revealed = true;
      this.view.redraw(p);
      this.changed = true;
      const line = borrowLine(p, p.enhanced) ?? '';
      this.clock.after(1000, () => {
        this.view.mysteryReveal(p, line);
        this.h.toast(p.type.id, 'MYSTERY MEAT REVEALED', line);
      });
    },
    // Kitchen Sink: this wave's pick (made when it was placed or the last wave cleared, so the shop shows it)
    [Custom.SinkWave]: ({ pizza: p }) => {
      if (!p) return false;
      if (p.flags.sink === undefined) {
        p.flags.sink = Math.floor(rng.play() * 3);
        this.view.redraw(p);
        this.changed = true;
      }
      this.clock.after(900, () => {
        if (p.dead) return;
        this.view.sinkWave(p, sinkPct(this.pk(p)), Number(p.flags.sink) % 3);
      });
    },
    [Custom.SandUp]: (_fire, n) => this.sandUp(n),
    [Custom.BridgeUp]: (fire, n) => this.bridgeUp(fire.perk, fire.pizzas, num(n, 'pct')),
    [Custom.HarpyReset]: () => this.harpyT.clear(),
    // Tikka Time Machine: the clock stops once the wave's first feet are on the table (they arrive a moment after the
    // banner)
    [Custom.TimeStopSet]: (_fire, n) => {
      const k = this.c('timeStop');
      this.timeStopPending = k > 0 ? Math.min(num(n, 'max'), num(n, 'sec') * k) : 0;
      this.timeStopT = 0;
    },
    // ——— placed, enhanced, destroyed (the moment's pizza) ———
    [Custom.CenturyStart]: ({ ev }, n) => void pizzaOf(ev)?.addSlices(num(n, 'slices')),
    [Custom.BorrowFirst]: ({ ev }) => {
      const p = pizzaOf(ev);
      if (!p || p.flags.borrow !== undefined) return false;
      p.flags.borrow = Math.floor(rng.play() * BORROW_POOL.length);
    },
    [Custom.MysteryFirst]: ({ ev }) => {
      const p = pizzaOf(ev);
      if (!p || p.flags.mystery !== undefined) return false;
      p.flags.mystery = Math.floor(rng.play() * MYSTERY_POOL.length);
    },
    [Custom.SinkFirst]: ({ ev }) => {
      const p = pizzaOf(ev);
      if (!p || p.flags.sink !== undefined) return false;
      p.flags.sink = Math.floor(rng.play() * 3);
    },
    [Custom.CenturyGrow]: ({ ev }, n) => void pizzaOf(ev)?.addSlices(num(n, 'slices')),
    [Custom.CitadelPennant]: ({ ev }) => {
      const p = pizzaOf(ev);
      if (p) p.flags.citadelLeft = 4;
    },
    // Volcano Calzone: ×10 to every foot on the screen
    [Custom.Erupt]: (fire, n) => {
      const p = pizzaOf(fire.ev);
      if (p) this.erupt(fire, p, this.at(n, 'hit', p));
    },
    // Olympian Feast: the gods say not today (once a run)
    [Custom.Olympian]: ({ ev }, n) => {
      const p = pizzaOf(ev);
      if (!p || p.flags.olympUsed || !('answer' in ev)) return false;
      p.flags.olympUsed = true;
      p.revive(num(n, 'slices', p.enhanced));
      this.view.olympian(p);
      ev.answer = Answer.Survive;
    },
    // Fenrir's Howl: the wolf howls for the lost pizza (its own loss too, a last howl)
    [Custom.FenrirHowl]: (fire, n) => {
      const ev = fire.ev;
      const p = pizzaOf(ev);
      if (!p || !('fresh' in ev)) return false;
      // (its own loss: a last howl, unless its perk was frozen as it went)
      // eslint-disable-next-line effects/no-own-off-switch -- its own moment (Outlives.OwnMoment): the lost pizza's own state
      const ownHowl = (p.type.perk === fire.perk || (declares(p.type.perk, Rule.Echo) && echoPerk(p) === fire.perk)) && ev.fresh && !p.perkFrozen;
      if (!(this.c('fenrirHowl') > 0 || ownHowl)) return false;
      this.howl(p, (ownHowl && p.enhanced) || this.with('fenrirHowl').some((q) => q.enhanced), num(n, 'stun'));
    },
    // Untouchable: the first pizza lost each run (it included) comes back
    [Custom.Untouchable]: ({ ev, perk }) => {
      const p = pizzaOf(ev);
      if (!p || !('answer' in ev)) return false;
      // (its own loss counts: the run's first loss, it included)
      const keeper = [...this.a.alivePizzas(), p].find((q) => q.type.perk === perk && !q.perkOff && !q.flags.untouchUsed); // eslint-disable-line effects/no-own-off-switch -- its own loss: the keeper is whichever Untouchable still grants, the lost one too
      if (!keeper || this.untouchUsed(perk)) return false;
      keeper.flags.untouchUsed = true;
      const full = keeper.enhanced;
      this.clock.after(1100, () => {
        p.revive(full ? p.maxSlices : Math.max(2, Math.ceil(p.maxSlices / 2)));
        this.view.untouchable(p);
        this.h.recompute();
      });
      ev.answer = Answer.Rise;
    },
    // ——— the ticking props ———
    [Custom.HarpyTick]: ({ ev, pizzas }, n) => this.harpyGusts('dt' in ev ? ev.dt : 0, pizzas, n),
    [Custom.HarpyBlown]: ({ ev }) => this.harpyBlown('dt' in ev ? ev.dt : 0),
    [Custom.BridgeTick]: () => this.bridgeTick(),
    [Custom.CoilTick]: ({ pizzas }, n) => this.coilCatch(pizzas, n),
    [Custom.CoilHold]: () => this.coilHold(),
    [Custom.GorgonTick]: ({ perk }, n) => this.gorgonGaze(perk, n),
    [Custom.GorgonStone]: () => this.gorgonStone(),
    [Custom.MazeTick]: () => this.mazeTick(),
    [Custom.EmberTick]: ({ pizzas }, n) => this.emberTick(pizzas, n),
    [Custom.WhirlTick]: () => this.whirlTick(),
    [Custom.InkTick]: ({ ev }) => this.inkTick('dt' in ev ? ev.dt : 0),
    [Custom.SootTick]: ({ perk }, n) => this.sootSettle(perk, n),
    [Custom.SootCloud]: ({ ev }) => this.sootClouds('dt' in ev ? ev.dt : 0),
    [Custom.GhostTick]: () => this.ghostTick(),
    [Custom.RingsTick]: ({ ev }, n) => this.ringsTick('dt' in ev ? ev.dt : 0, n),
    [Custom.NonnaSecret]: ({ pizzas }, n) => this.nonnaCheck(pizzas[0], n),
    // ——— the wave closing ———
    [Custom.RingsDown]: () => this.dropRings(),
    [Custom.EpicsAway]: () => this.clearEpics(false),
    [Custom.SinkNext]: ({ pizza: p }) => {
      if (!p) return false;
      p.flags.sink = Math.floor(rng.play() * 3);
      this.view.redraw(p);
    },
    // ——— the Legendaries (src/core/legends*.ts) ———
    [Custom.BridgeSparks]: ({ foot: f }) => {
      if (f && this.bridges.length && this.bridgeMult(f) > 1) this.view.bridgeHit(f, this.bridgeMult(f), this.bridges, this.bossOn());
    },
    [Custom.FrostSparks]: ({ foot: f }) => void (f && this.view.frostbiteHit(f, Math.round(25 * this.c('frostbite')), this.with('frostbite'), this.bossOn())),
    [Custom.RoarSparks]: ({ foot: f }) => void (f && this.legends.act3.roarSparks(f)),
    [Custom.Portal]: ({ foot: f }) => void (f && this.legends.act3.portalOn(f)),
    [Custom.RoarEnd]: () => this.legends.act3.roarEnd(),
    [Custom.HoleEnd]: () => this.legends.act3.holeEnd(),
    [Custom.CitadelDown]: ({ perk }) => this.legends.act2.citadelDown(perk),
    [Custom.TideOff]: () => this.legends.act2.tideOff(),
    [Custom.BakeFreshen]: ({ ev }) => this.legends.act1.bakeFreshen('wave' in ev ? ev.wave : this.wave()),
    [Custom.LadleReady]: () => this.legends.act1.ladleReady(),
    [Custom.CitadelUp]: ({ perk }) => this.legends.act2.citadelUp(perk as PizzaPerk),
    [Custom.TideReady]: ({ ev, perk }) => this.legends.act2.tideReady('wave' in ev ? ev.wave : this.wave(), perk as PizzaPerk),
    [Custom.FirstBake]: ({ pizzas }) => this.legends.act1.firstBake(pizzas),
    [Custom.Act3Timers]: ({ ev }) => this.legends.act3.timersTick('dt' in ev ? ev.dt : 0),
    [Custom.HoleStep]: ({ ev }) => this.legends.act3.holeStep('dt' in ev ? ev.dt : 0),
    [Custom.RippleStep]: ({ ev }) => this.legends.act3.rippleStep('dt' in ev ? ev.dt : 0),
    [Custom.TideTick]: ({ ev, pizzas }) => this.legends.act2.tideTick('dt' in ev ? ev.dt : 0, pizzas),
    [Custom.Cannon]: ({ foot }) => void (foot && this.legends.act2.cannon(foot)),
    [Custom.Tray]: () => this.legends.act1.tray(),
    // ——— Act 4's Legendaries (src/core/legends4.ts) ———
    [Custom.PigeonCatch]: ({ foot, pizzas }) => !!foot && this.legends.act4.catchFoot(foot, pizzas),
    [Custom.DoughTick]: ({ ev }) => this.legends.act4.doughTick('dt' in ev ? ev.dt : 0),
    [Custom.DoughDown]: () => this.legends.act4.doughDown(),
    [Custom.CathedralStone]: ({ foot, ev, pizzas, perk }) => {
      const p = pizzaOf(ev);
      return !!foot && !!p && this.legends.act4.stoneStomp(foot, p, perk as PizzaPerk, pizzas);
    },
    [Custom.CathedralUp]: ({ perk }) => this.legends.act4.stoneUp(perk as PizzaPerk),
    [Custom.CathedralTick]: ({ perk }) => this.legends.act4.stoneTick(perk as PizzaPerk),
    [Custom.CathedralDown]: () => this.legends.act4.stoneDown(),
    // ——— Act 5's Legendaries (src/core/legends5.ts) ———
    [Custom.QueenGlide]: (fire) => !!fire.foot && this.legends.act5.glide(fire.foot, fire.k(), fire.pizzas),
    [Custom.FreezeReady]: () => this.legends.act5.freezeReady(),
    [Custom.FreezeWatch]: ({ perk }) => this.legends.act5.freezeWatch(perk as PizzaPerk),
    [Custom.HoardGrow]: ({ pizza }) => !!pizza && this.legends.act5.hoardGrow(pizza),
    [Custom.HoardLost]: ({ ev }) => {
      const p = pizzaOf(ev);
      return !!p && this.legends.act5.hoardLost(p);
    },
    // ——— Act 6's Legendaries (src/core/legends6.ts) ———
    [Custom.HammyCharge]: ({ foot, perk }) => !!foot && this.legends.act6.charge(foot, perk as PizzaPerk),
    [Custom.HammyDown]: () => this.legends.act6.chargesDown(),
    [Custom.RewindReady]: ({ perk }) => this.legends.act6.rewindReady(perk as PizzaPerk),
    [Custom.Rewind]: ({ foot, ev, perk }) => {
      const p = pizzaOf(ev);
      return !!p && 'took' in ev && this.legends.act6.rewind(foot, p, Number(ev.took ?? 0), perk as PizzaPerk);
    },
    [Custom.IglooUp]: ({ perk }) => this.legends.act6.iglooUp(perk as PizzaPerk),
    [Custom.IglooWall]: ({ foot, ev, perk }) => {
      const p = pizzaOf(ev);
      return !!foot && !!p && this.legends.act6.iglooStomp(foot, p, perk as PizzaPerk);
    },
    [Custom.IglooTick]: ({ perk }) => this.legends.act6.iglooTick(perk as PizzaPerk),
    [Custom.IglooDown]: () => this.legends.act6.iglooDown(),
    // ——— Act 7's Legendaries (src/core/legends7.ts) ———
    [Custom.DoomShock]: ({ perk, k }) => this.legends.act7.shock(perk as PizzaPerk, k()),
    [Custom.ShieldThrow]: ({ foot, perk }) => !!foot && this.legends.act7.throwShield(foot, perk as PizzaPerk),
    [Custom.NightFall]: ({ perk }) => this.legends.act7.nightFall(perk as PizzaPerk),
    // ——— Act 8's Legendaries (src/core/legends8.ts) ———
    [Custom.BifrostUp]: ({ perk }) => this.legends.act8.bridgesUp(perk as PizzaPerk),
    [Custom.BifrostSplit]: ({ ev, perk }) => {
      const p = pizzaOf(ev);
      if (!p || !('dmg' in ev)) return false;
      const own = this.legends.act8.bridgeSplit(p, ev.dmg, perk as PizzaPerk);
      if (own === null) return false;
      ev.dmg = own;
      return true;
    },
    [Custom.BifrostTick]: ({ perk }) => this.legends.act8.bridgeTick(perk as PizzaPerk),
    [Custom.BifrostDown]: () => this.legends.act8.bridgesDown(),
    [Custom.HammerBolt]: ({ foot, perk }) => !!foot && this.legends.act8.bolt(foot, perk as PizzaPerk),
    [Custom.ValhallaMark]: ({ perk }) => this.legends.act8.markFeasted(perk as PizzaPerk),
    // Valhalla Feast: its own loss counts too (a last feast), unless its perk was off as it went
    [Custom.ValhallaFeast]: (fire) => {
      const p = pizzaOf(fire.ev);
      if (!p) return false;
      // eslint-disable-next-line effects/no-own-off-switch -- its own moment (Outlives.OwnMoment): the lost pizza's own state
      const own = p.type.perk === fire.perk && !p.perkOff;
      const pies = this.with(fire.perk as PizzaPerk);
      if (!pies.length && !own) return false;
      return this.legends.act8.lost(p, pies.some((q) => q.enhanced) || (own && p.enhanced), fire.perk as PizzaPerk);
    },
    // ——— Act 9's Legendaries (src/core/legends9.ts) ———
    [Custom.LastLook]: ({ foot, pizza, perk, k }) => !!foot && !!pizza && this.legends.act9.lastLook(foot, pizza, perk as PizzaPerk, k()),
    [Custom.LastLookTick]: () => this.legends.act9.lookTick(),
    [Custom.ThreadWatch]: ({ perk }) => this.legends.act9.threadWatch(perk as PizzaPerk),
    [Custom.TripleBark]: ({ perk }) => this.legends.act9.bark(perk as PizzaPerk),
    // ——— Act 10's Legendaries (src/core/legends10.ts) ———
    [Custom.DeedStamp]: ({ perk }) => this.legends.act10.deedStamp(perk as PizzaPerk),
    // Oven Between Worlds borrows another Legendary's power each wave (its first as it's placed, so the shop shows it)
    [Custom.OvenShift]: ({ pizza: p, ev }) => {
      if (!p || !this.legends.act10.shift(p, 'wave' in ev ? ev.wave : this.wave(), false)) return false;
      this.view.redraw(p);
      this.changed = true;
    },
    [Custom.OvenFirst]: ({ ev }) => {
      const p = pizzaOf(ev);
      if (!p || p.flags.worlds !== undefined) return false;
      this.legends.act10.shift(p, this.wave() + 1, true);
    },
    [Custom.FirstLight]: ({ perk }) => this.legends.act10.firstLight(perk as PizzaPerk),
    [Custom.FirstSliceClear]: ({ ev }) => {
      const p = pizzaOf(ev);
      if (p) this.legends.act10.arm(p, false);
    },
    [Custom.FirstSliceArm]: ({ ev }) => {
      const p = pizzaOf(ev);
      if (p) this.legends.act10.arm(p, true);
    },
    [Custom.FirstSliceMark]: () => this.legends.act10.markSpent(),
    // ——— batch 11 (src/core/legends11.ts) ———
    [Custom.SeanceCall]: ({ pizza: p }) => !!p && this.legends.batch11.call(p),
    [Custom.HalfStomp]: ({ foot, pizza, ev }, n) => {
      if (!foot || !pizza || !('dmg' in ev)) return false;
      ev.dmg = this.halfStomp(foot, pizza, ev.dmg, num(n, 'uses', pizza.enhanced));
      return true;
    },
  };

  // ——— strength ———
  private get run(): Run {
    return this.h.run();
  }

  /** Napoletana's boost to every other perk. */
  boost(): number {
    return boostOf(this.run.perkCounts);
  }

  /** Table-wide strength of a perk (0 when no pizza has it). */
  c(perk: PizzaPerk): number {
    return (this.run.perkCounts[perk] ?? 0) * this.boost();
  }

  /** One pizza's strength: 1, 1.5 enhanced, half as much again for Mystery Meat. */
  pk(p: PizzaState): number {
    return this.weight(p) * this.boost();
  }

  /** One pizza's own strength before Napoletana's boost (its seat on the ledger, src/core/build.ts, and pk): 1, +0.5
   *  enhanced, +Mystery Meat's; × 1.25 for a Séance's copy (Rule.Seance); × 1.5 crowned with saffron (CROWN). */
  weight(p: PizzaState): number {
    return pizzaWeight(p);
  }

  /** One pizza's strength beyond plain or enhanced (status.ts `beyond`): Mystery Meat's, a Séance's copy's, a crown's,
   *  × Napoletana's boost; 1 for a plain or enhanced pizza with none (exactly: its weight ÷ its own is 1). */
  beyond(p: PizzaState): number {
    return beyond(this.weight(p), p.enhanced) * this.boost();
  }

  /** The strongest of these pizzas' strength beyond plain or enhanced (a number one of them picks enhanced if any is
   *  reads the strongest's): 1 for none. */
  beyondOf(ps: readonly PizzaState[]): number {
    return ps.length ? Math.max(...ps.map((p) => this.beyond(p))) : 1;
  }

  /** A table-wide rule's strength beyond plain or enhanced (tableRuleAt): the strongest pizza granting it, over what
   *  the rule reads (enhanced when one of them is, or Mystery Meat's big perk: the run's enhancedPerks). */
  tableBeyond(r: RuleId): number {
    const perks = perksWith(r);
    const ps = this.a.alivePizzas().filter((p) => perks.some((k) => grantsPerk(p, k)));
    if (!ps.length) return 1;
    const big = perks.some((k) => this.run.enhancedPerks.has(k));
    return (Math.max(...ps.map((p) => this.weight(p))) / (big ? ENHANCED_STRENGTH : 1)) * this.boost();
  }

  /** A one-off's number at its strength (atStrength): its plain or enhanced value grown by the strength beyond that.
   *  `of`: its pizza, or the pizzas whose strongest it reads: each one's own number, the strongest of them (the most,
   *  or for a pace the least; with no strength beyond, the enhanced value if any is enhanced, as it always read). */
  private at(n: CustomNums | undefined, key: string, of: PizzaState | readonly PizzaState[], how: ByStrengthId = ByStrength.Amount): number {
    const v = declaredNum(n, key);
    const ps = Array.isArray(of) ? (of as readonly PizzaState[]) : [of as PizzaState];
    if (!ps.length) return atStrength(v, false, 1, how);
    const each = ps.map((p) => atStrength(v, p.enhanced, this.beyond(p), how));
    return how === ByStrength.Pace ? Math.min(...each) : Math.max(...each);
  }

  /** The pizzas granting a perk now, by the bus's off-switch (grantsPerk: a possessed pizza's perk is the Ghost's, not
   *  yours, so it's left out, as Tuna is). */
  private with(perk: PizzaPerk): PizzaState[] {
    return this.a.alivePizzas().filter((p) => grantsPerk(p, perk));
  }

  private wave(): number {
    return this.run.wave;
  }

  /** Which act this is, counting endless loops on (a fresh act each 10 waves). */
  private act(): number {
    return Math.floor((this.wave() - 1) / WAVES_PER_ACT);
  }

  /** Mystery Meat's perk counts as a big (enhanced-strength) one. */
  bigPerks(live: PizzaState[]): PizzaPerk[] {
    return live.filter((p) => hasRule(p, Rule.Mystery) && p.perk).map((p) => p.perk!);
  }

  // ——— placing and the run ———
  /** A pizza joins the table: Century Crust's extra slices, the borrowers' first perks (on the bus). */
  placed(p: PizzaState, fresh: boolean): void {
    this.bus.emit(GameEvent.Placed, { pizza: p, fresh });
  }

  /** A pizza was enhanced: Century Crust grows to 12 slices, the Citadel's fourth pennant (on the bus). */
  enhanced(p: PizzaState): void {
    this.bus.emit(GameEvent.Enhanced, { pizza: p });
  }

  /** A new run (not a continue): count night runs, start the perfect streak over. */
  runStart(): void {
    const g = save.pizzaGoals;
    const hr = new Date().getHours();
    if (hr >= 22 || hr < 5) g.nightRuns = (g.nightRuns ?? 0) + 1;
    g.perfectStreak = 0;
    this.lost = false;
    this.lostLastWave = false;
    this.bus.resetRun();
    this.forgeWaves = 0;
    this.legends.runStart();
  }

  /** A saved run comes back: did it lose a pizza already? (`lost`: the save says so; a pizza lost and crumbled away
   *  is on no table) */
  restored(pizzas: PizzaState[], lost = false): void {
    this.lost = lost || pizzas.some((p) => p.dead || p.flags.lost);
    // older saves (and dev scenarios) may lack a borrower's pick
    for (const p of pizzas) this.placed(p, false);
  }

  /** The run is over: Untouchable's and Combo King's records. */
  runEnd(victory: boolean): void {
    const g = save.pizzaGoals;
    g.bestCombo = Math.max(g.bestCombo ?? 0, this.run.bestCombo);
    if (victory && !this.lost) g.untouched = 1;
  }

  // ——— stats ———
  /** Each pizza's ledger id, for as long as it's on the table (moving it keeps it). */
  private uids = new WeakMap<PizzaState, number>();
  private nextUid = 1;

  /** A pizza's ledger source: its kind and its own id ('pizza:colossusforge#7'). */
  srcOf(p: PizzaState): PizzaSource {
    let id = this.uids.get(p);
    if (id === undefined) this.uids.set(p, (id = this.nextUid++));
    return Source.Pizza(p.type.id, id);
  }

  /** The pizza on the table a ledger source names (null: gone). */
  pizzaOf<P extends PizzaState>(source: SourceKey, pizzas: readonly P[]): P | null {
    return pizzas.find((p) => this.srcOf(p) === source) ?? null;
  }

  /** What the growing perks count right now (Peel Collector's peels, the Forge's waves, the Saga's bosses, Napoli
   *  DOC's kinds of pizza). */
  valueCtx(): ValueCtx {
    return {
      peels: new Set(['classic', ...save.peels]).size,
      forgeWaves: this.forgeWaves,
      bosses: this.skaldBosses(),
      kinds: new Set(this.a.alivePizzas().map((p) => p.type.id)).size,
      wave: this.run.wave,
    };
  }

  /** The table-shaped perks, on the capped stats (the ledger's Table phase). skip: pizzas whose perk is off (the
   *  Ghost's). A perk the whole table shares is shared by the pizzas granting it, by strength. */
  modifiers(L: Ledger, skip: (PizzaState | null | undefined)[] = []): void {
    const put = (source: SourceRef, list: readonly EffectData[]) => applyAll(list, { ledger: L, source, phase: Phase.Table });
    const shared = (perk: PizzaPerk): SourceShare => this.run.withBoost(Object.fromEntries(this.with(perk).filter((p) => !skip.includes(p)).map((p) => [this.srcOf(p), this.pk(p) / this.boost()])) as SourceShare);
    /** One pizza, with Napoletana's part of it. */
    const one = (p: PizzaState) => this.run.withBoost({ [this.srcOf(p)]: 1 });
    const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
    // the perks declaring a table number (each pizza's `table`: Napoli DOC's variety, Peel Collector, Combo Champ, Speed
    // Slice, the crust run), in the pizzas' order, then the ones worked out from their own pizza below
    for (const [perk, table] of PERK_TABLE) {
      const k = this.c(perk);
      if (k) put(shared(perk), table(k));
    }
    // Colossus Forge: +1% damage a wave survived this run (up to +40%; enhanced 1.5% and 60%)
    for (const p of this.with('forgeWaves'))
      if (!skip.includes(p)) put(one(p), [
        Effect.Stat(
          Stat.Damage,
          Op.Boost(Grows((x) => Unit.Percent(this.forgePct(p, x.forgeWaves)), (x) => `${many(x.forgeWaves, 'wave', 'waves')} survived`)),
        ),
      ]);
    // Skald's Saga: +3% damage for every boss beaten this run (enhanced 4.5%)
    for (const p of this.with('skaldSaga'))
      if (!skip.includes(p)) put(one(p), [
        Effect.Stat(
          Stat.Damage,
          Op.Boost(Grows((x) => Unit.Percent(this.skaldPct(p, x.bosses)), (x) => `${many(x.bosses, 'boss', 'bosses')} beaten`)),
        ),
      ]);
    // Kraken's Hoard: +5% damage for every wave it went unstomped (up to +50%; enhanced 7.5% and 75%), its own count
    for (const p of this.with('krakenHoard'))
      if (!skip.includes(p)) put(one(p), [
        Effect.Stat(
          Stat.Damage,
          Op.Boost(Grows(() => Unit.Percent(this.legends.act5.hoardPct(p)), () => `${many(this.legends.act5.hoardWaves(p), 'wave', 'waves')} unstomped`)),
        ),
      ]);
    // Kitchen Sink: this wave's pick (tips and crits stay under their caps)
    for (const p of this.with('kitchenSink')) {
      if (p.flags.sink === undefined || skip.includes(p)) continue;
      const k = Unit.scale(Unit.Percent(5), this.pk(p));
      const pick = Number(p.flags.sink) % 3;
      if (pick === 0) {
        put(one(p), [
          Effect.Stat(
            Stat.Damage,
            Op.Boost(k),
          ),
        ]);
      } else if (pick === 1) {
        put(one(p), [
          Effect.Stat(
            Stat.CoinMult,
            Op.Add(k),
          ),
        ]);
      } else {
        put(one(p), [
          Effect.Stat(
            Stat.CritChance,
            Op.Add(Unit.of(UnitKind.Chance, k)),
          ),
        ]);
      }
    }
  }

  /** Colossus Forge's bonus now, in percent (to one decimal): 1% a wave survived, up to 40% (scaled by its strength). */
  forgePct(p: PizzaState, waves = this.forgeWaves): number {
    const k = this.pk(p);
    const n = numsOf('forgeWaves', Custom.ForgeStrike);
    return Math.round(Math.min(num(n, 'max'), waves) * num(n, 'pct') * k * 10) / 10;
  }

  /** Bosses beaten this run (not mini-bosses; a boss's Ghost echoes and its twins never count): Skald's Saga. */
  skaldBosses(): number {
    return this.run.bossesBeaten.filter((id) => !FOOT_BY_ID[id]?.mini).length;
  }

  /** Skald's Saga's bonus now, in percent (to one decimal): 3% a boss beaten this run (scaled by its strength). */
  skaldPct(p: PizzaState, bosses = this.skaldBosses()): number {
    return Math.round(num(numsOf('skaldSaga', Custom.SagaVerse), 'pct') * bosses * this.pk(p) * 10) / 10;
  }

  /** What a growing perk is worth right now, for its card's NOW tag: read from the run's ledger (the same growing
   *  values the stats use: Peel Collector's peels, the Forge's waves, the Saga's bosses, Napoli DOC's kinds), this
   *  pizza's part of it, worked out now. Null for perks with no running total, or while its perk is off. */
  perkNow(p: PizzaState): { total: string; why: string; pct: number } | null {
    const L = this.run.ledger;
    if (!p.perk || !L) return null;
    const src = this.srcOf(p);
    // (Napoletana has a share in every boosted perk, but no running total of its own)
    if (src in this.run.boosters) return null;
    const ctx = this.valueCtx();
    for (const m of L.of(src)) {
      if (m.op.op === 'on' || !isGrowing(m.op.value)) continue;
      // (its own part: Napoletana's share of the boost is still in this pizza's number, as it always was)
      const part = L.partOf(m, src, ctx, (id) => !(id in this.run.boosters));
      if (!part) continue;
      // (to one decimal; the nudge keeps a shared part on the same side of .x5 as the per-pizza sum it splits)
      const r1 = (n: number) => Math.round(n * 10 + 1e-7) / 10;
      return { total: `+${r1(part.value * 100)}% ${STAT_DEFS[m.stat].short ?? STAT_DEFS[m.stat].label.toLowerCase()}`, why: part.why ?? '', pct: r1(part.value * 100) };
    }
    return null;
  }

  /** A per-hit number now (Effect.PerHit on the bus: src/game/perkEffects.ts). */
  private hit(stat: HitStatId, foot: FootState | null = null, smack = false, golden = false, wave = this.wave()): number {
    return this.bus.hit(stat, { foot, smack, golden, wave });
  }

  /** Follow-up smacks: Pizza Romana while it has every slice, Rinkside Pretzel Pie's rush. */
  extraDouble(): number {
    return this.hit(HitStat.ExtraDouble);
  }

  /** Rinkside Pretzel Pie's rush: the 3 s after a kill. */
  rushing(): boolean {
    return this.a.now() < this.rushUntil;
  }

  /** Seaside Fritto pays more this wave (a slice was lost last wave). */
  lossTipsOn(): boolean {
    return this.lostLastWave && this.c('lossTips') > 0;
  }

  shinyMult(): number {
    return this.hit(HitStat.ShinyRate);
  }

  eventRateMult(): number {
    return this.hit(HitStat.EventRate);
  }

  eventDropMult(): number {
    return this.hit(HitStat.EventDrops);
  }

  goldenMult(): number {
    return this.hit(HitStat.GoldenPrice);
  }

  // ——— damage, tips, score, knockback (per hit, on the bus) ———
  damageMult(f: FootState, smack: boolean): number {
    return this.hit(HitStat.Damage, f, smack) * this.waveDmgMult(this.wave());
  }

  /** What every hit in wave n is worth, whatever the foot: Victory Lap, Night Shift, Moon Cheese. */
  waveDmgMult(n: number): number {
    return this.hit(HitStat.WaveDamage, null, false, false, n);
  }

  /** What a kill pays in tips (× every per-hit tip number); `echo`: a boss's Ghost echo or a twin (Cond.NotEcho). */
  tipMult(f: FootState, golden: boolean, echo = false): number {
    return this.bus.hit(HitStat.Tips, { foot: f, smack: false, golden, wave: this.wave(), echo });
  }

  scoreMult(f: FootState): number {
    return this.hit(HitStat.Score, f);
  }

  knockMult(f: FootState): number {
    return this.hit(HitStat.Knock, f);
  }

  /** The one-offs' own per-hit factors (Grow.By). */
  private readonly FACTORS: Record<FactorId, (q: HitQuery) => number> = {
    [Factor.Stone]: ({ foot }) => (foot && this.stoneOn(foot) ? this.stoned.get(foot)!.mult! : 1),
    [Factor.Bridge]: ({ foot }) => (foot ? this.bridgeMult(foot) : 1),
    [Factor.LegendRoar]: () => this.legends.damageMult(),
    [Factor.LastLook]: ({ foot }) => (foot ? this.legends.act9.lookMult(foot) : 1),
  };

  /** What the kit keeps that a condition can ask about (Cond.Flag). */
  private readonly FLAGS: Record<FlagId, () => boolean> = {
    [Flag.Quaking]: () => this.quaking(),
    [Flag.Rushing]: () => this.rushing(),
    [Flag.LostLastWave]: () => this.lostLastWave,
  };

  // ——— hooks ———
  /** A smack landed on f at (x, y): the bus's smack triggers (Dragon Fruit Flambé, Squid Ink Nero, Snowball Pie,
   *  Charybdis Swirl: src/game/perkEffects.ts), then what shows on the smacks the bridges and the frost strengthen. */
  smacked(f: FootState, x: number): void {
    // (then Rainbow Bridge's and Frostbite's sparks on the smacks they strengthen, Roar Roast's embers and Cosmic
    // Crouton Supreme's portal: on the bus too)
    this.bus.emit(GameEvent.Smack, { foot: f, x });
  }

  /** The peel's meter ability went off (a Peel Slam as it lands, a pressed ability, one that went off by itself):
   *  the pizzas that answer a slam (Effect.Charged on a pizza: Doom Gauntlet's shockwave). */
  slammed(auto: boolean): void {
    this.bus.emit(GameEvent.Slam, { auto });
  }

  /** A swing of the peel landed (once a swing, however many feet it hit; f: the foot it hit first): Three-Headed
   *  Hound's bites (on the bus). */
  swung(f: FootState): void {
    this.bus.emit(GameEvent.Swing, { foot: f });
  }

  /** A smack crit f: T-Rex Ribs shakes the table (on the bus). */
  crit(f: FootState): void {
    this.bus.emit(GameEvent.Crit, { foot: f });
  }

  /** f was defeated (coins: what it paid; echo: a boss's Ghost echo or one of several of a boss, paying a tenth). Every
   *  kill perk is on the bus (src/game/perkEffects.ts). */
  killed(f: FootState, coins: number, echo = false, byAbility = false): void {
    this.waveKills++;
    this.bus.emit(GameEvent.Kill, { foot: f, coins, echo, byAbility, x: f.cx, y: f.cy });
  }

  /** Before a stomp lands on p, piercing ones too: true when it misses. The early defences on the bus, first that
   *  blocks wins (src/game/perkEffects.ts: the cream pie's slip, the ghost pass, the oyster shell, Nonna's ladle). */
  preStomp(f: FootState, p: PizzaState): boolean {
    const ev = { foot: f, pizza: p, blocked: false };
    this.bus.emit(GameEvent.PreStomp, ev);
    return ev.blocked;
  }

  /** The stomp meets p's walls (where Pizza Stone is: a piercing stomp never gets here): true when it's blocked. The
   *  wall defences on the bus (Granite Crust, Phantom Waltz's ghost, Sandcastle Sundae's wall, Sandcastle Citadel's). */
  wallStomp(f: FootState, p: PizzaState): boolean {
    const ev = { foot: f, pizza: p, blocked: false };
    this.bus.emit(GameEvent.StompWall, ev);
    return ev.blocked;
  }

  /** The slices a stomp on p takes, after the defences that soften it (Raclette Run, on the bus). */
  stompDmg(f: FootState, p: PizzaState, dmg: number): number {
    const ev = { foot: f, pizza: p, dmg };
    this.bus.emit(GameEvent.StompDamage, ev);
    return ev.dmg;
  }

  /** A stomp landed on p: the stomper pays for it (the bus's stomp triggers: src/game/perkEffects.ts). */
  afterStomp(f: FootState, p: PizzaState, took = 0): void {
    this.lastStomp.set(p, this.a.now());
    this.bus.emit(GameEvent.Stomp, { foot: f, pizza: p, took });
  }

  /** p has just been destroyed. 'survive': it's back on its feet (Olympian Feast); 'rise': it comes
   * back in a moment (Untouchable); null: it's gone. Volcano Calzone erupts either way. */
  destroyed(p: PizzaState): 'survive' | 'rise' | null {
    // (a possessed pizza's perks are off to the end, as a stale one's: Pizza.haunted)
    const fresh = (!p.freshOn || p.fresh > 0) && !p.haunted;
    // Volcano Calzone erupts; Olympian Feast may keep it (on the bus)
    const d = { pizza: p, fresh, answer: Answer.None as Answer };
    this.bus.emit(GameEvent.Destroyed, d);
    if (d.answer) return d.answer;
    p.flags.lost = true;
    this.lost = true;
    // Fenrir's Howl, then Untouchable may bring it back (on the bus)
    const l = { pizza: p, fresh, answer: Answer.None as Answer };
    this.bus.emit(GameEvent.Lost, l);
    return l.answer;
  }

  private untouchUsed(perk: string): boolean {
    return this.a.allPizzas().some((q) => q.type.perk === perk && q.flags.untouchUsed);
  }

  /** A wave begins. */
  waveStart(n: number): void {
    this.footTime = 0;
    this.waveKills = 0;
    this.removeChest();
    // the table opens the wave (on the bus): the ghosts back out, Bufala, Arcobaleno, Mystery Meat, Kitchen Sink; then
    // the stats again if a colour or a pick changed
    this.changed = false;
    this.bus.emit(GameEvent.WaveOpen, { wave: n });
    if (this.changed) this.h.recompute();
    // the bus: the walls and lanes (Sandcastle Sundae's wall, the Bifröst, the harpies, Tikka's clock), then the Forge,
    // Old Town Tarte, Seaside Fritto, Moon Cheese, Victory Lap, Pirate's Treasure (and the timers that start over each
    // wave)
    // (and last the Legendaries': Nonna's swats, the Citadel, the tide, The First Bake)
    this.bus.emit(GameEvent.WaveStart, { wave: n });
    // (the Saffron Crown's glint on its pie: a look)
    this.legends.batch11.crownGlint();
  }

  /** The wave is clear. earned: tips this wave so far. */
  waveClear(n: number, perfect: boolean, earned: number): void {
    // the wave closes (on the bus): the rings, the splats, the soot, the ink and the sand wall go; the Legendaries'
    // walls, holes and boosts end; The First Bake tops the table up
    this.bus.emit(GameEvent.WaveClose, { wave: n });
    const g = save.pizzaGoals;
    g.perfectStreak = perfect ? (g.perfectStreak ?? 0) + 1 : 0;
    g.perfectBest = Math.max(g.perfectBest ?? 0, g.perfectStreak);
    g.bestCombo = Math.max(g.bestCombo ?? 0, this.run.bestCombo);
    // Speed Slice's goal: the time feet were on the table, on a wave of 6 or more
    if (this.waveKills >= 6) g.fastWave = Math.min(g.fastWave ?? 99, Math.round(this.footTime * 10) / 10);
    this.removeChest(true);
    // Seaside Fritto pays more next wave when a slice went in this one
    this.lostLastWave = !perfect;
    // Colossus Forge: one more wave survived (it counts whether or not the Forge is out; its bonus shows in the shop)
    this.forgeWaves++;
    if (this.c('forgeWaves') > 0) this.h.recompute();
    // the bus: Kitchen Sink's next pick (so the shop shows the one you'll get), Tuna & Sweetcorn, Perfect Pie, then
    // Supreme's and Caviar's counts, pizza by pizza
    this.bus.emit(GameEvent.WaveClear, { wave: n, perfect, earned });
  }

  /** Every frame of a wave. */
  update(dt: number): void {
    const a = this.a;
    if (!a.inWave()) return;
    const feet = a.allFeet();
    if (feet.some((f) => f.alive && f.hittable)) this.footTime += dt;
    // Tikka's clock stopping, then the per-foot auras (Chicken Pesto, Chorizo & Pepper, Inferno Calzone, Tikka's
    // freeze, Burrata's phase heal), foot by foot, on the bus
    this.bus.emit(GameEvent.FrameStart, { dt });
    for (const f of feet) if (f.alive) this.bus.emit(GameEvent.FootTick, { foot: f, dt });
    if (this.timeStopT > 0) this.timeStopT -= dt;
    // the timers (Meteorite Margherita, Disco Diner Pie, Steam Bun Pie, Comet Calzone, Siren's Song) on the bus
    this.bus.emit(GameEvent.Tick, { dt });
    // (then the ticking props, on the bus: the harpies, the Bifröst, the coils, the Gorgon, the maze, the embers, the
    // whirlpools, the ink, the soot, the ghosts, the rings, Nonna's Secret)
    // (and last the Legendaries': their clocks, the hole, the ripple, the tide, the cannon, the tray)
    if (this.chest) this.view.chestStep(this.chest);
  }

  /** A boss or mini-boss is in the fight: the perks' effects play lighter. */
  private bossOn(): boolean {
    return this.a.allFeet().some((f) => f.alive && f.isBossLike);
  }

  // ——— the one-offs ———

  /** Bolognese: a meatball drops from the defeated foot onto the pizza (260 ms), then rolls into the next foot (380 ms:
   *  Action.Fly, its hit ×k smacks, filed as automatic damage). */
  private meatball(fire: Fire, x: number, y: number, from: PizzaState, k: number, mult: number): void {
    const b: Flight = { x, y, angle: 0, scale: 1, u: 0, x0: x, y0: y, tx: x, ty: y, lift: 0 };
    this.view.meatball(b);
    const targets = this.a.allFeet().filter((o) => o.hittable).sort((p, q) => Math.abs(p.cx - x) - Math.abs(q.cx - x));
    const t = targets[0];
    // it drops to the pizza first, then rolls off to its target (or off the table)
    const floor = from.surfaceY - 40;
    this.clock.tween({
      targets: b,
      y: floor,
      angle: 180,
      duration: 260,
      ease: 'Bounce.Out',
      onUpdate: () => this.view.meatballAt(b),
      onComplete: () => {
        // (its spin goes on from the angle its picture reads back: Phaser wraps it into −180…180)
        const a0 = -180 + ((((b.angle + 180) % 360) + 360) % 360);
        const to = t ?? { x: x + (x < 960 ? -700 : 700), y: floor };
        const tx = t ? t.cx : to.x;
        this.view.meatballRoll(b);
        fly(this.clock, Action.Fly(Unit.Seconds(0.38), Action.Damage(Hit.Smack(Unit.Mult(mult)), Target.Struck).Knock(Unit.Amount(300)).Source('olive')), { from: { x: b.x, y: b.y }, to, ease: 'Quad.In', angle: [a0, 180 + (tx > x ? 720 : -720)] }, {
          at: (fl) => this.view.meatballAt(fl),
          land: (fl, hit) => {
            this.view.meatballGone(fl);
            if (!t || !t.alive) return;
            this.land(hit, { ...fire, foot: t, k: () => k });
            this.view.meatballHit(t);
          },
        }, b);
      },
    });
  }

  /** A flight's hit lands on its foot through the shared actions' runner (Action.Damage: the shared damage path,
   *  filed under the firing perk). */
  private land(hit: readonly ActionData[], fire: Fire): void {
    for (const act of hit) runAction(act, this.host, fire);
  }

  /** Granite Crust: the stomp turns to stone on the pie; the foot is knocked off and stunned (a boss is only blocked). */
  private stone(f: FootState, p: PizzaState, sec: number, knock: number): void {
    const boss = f.isBossLike;
    this.view.stone(f, p, boss, sec);
    if (!f.alive || boss) return;
    f.knock(knock);
    f.stun(sec);
    this.view.stoned(f);
  }

  /** Raclette Run: its first stomp each wave (enhanced: two) takes half a slice. The half left over waits on the
   *  pizza, so two such stomps make one whole slice. Returns the slices this stomp takes. */
  private halfStomp(f: FootState, p: PizzaState, dmg: number, uses: number): number {
    const w = this.wave();
    const used = p.flags.halfWave === w ? Number(p.flags.halfUses ?? 0) : 0;
    if (used >= uses) return dmg;
    p.flags.halfWave = w;
    p.flags.halfUses = used + 1;
    const owed = Number(p.flags.halfOwed ?? 0) + dmg / 2;
    const whole = Math.floor(owed + 1e-9);
    p.flags.halfOwed = owed - whole;
    this.view.halfStomp(f, p, whole);
    return whole;
  }

  /** Volcano Calzone: ×10 to every foot on the screen, the lava bombs landing on the clock. */
  private erupt(fire: Fire, p: PizzaState, hit: number): void {
    this.view.erupt(p);
    // (its moment of slow motion: the world's pace, the core's)
    this.a.dramatic(0.6);
    // lava bombs arc out of the calzone onto every foot (each Action.Fly, its hit ×hit smacks, then the foot burns)
    for (const f of this.a.allFeet()) {
      if (!f.hittable) continue;
      const sec = (420 + rng.play() * 200) / 1000;
      const b = fly(this.clock, Action.Fly(Unit.Seconds(sec), Action.Damage(Unit.Mult(hit), Target.Struck).Knock(Unit.Amount(700))), { from: { x: p.x, y: p.surfaceY - 40 }, to: f, ease: 'Quad.In' }, {
        at: (fl) => this.view.lavaAt(fl),
        land: (fl, hits) => {
          this.view.lavaHit(fl, f);
          if (!f.alive) return;
          this.land(hits, { ...fire, foot: f });
          if (f.alive && !f.native(Trait.ImmuneBurn)) {
            f.burnT = Math.max(f.burnT, 4);
            f.burnDps = Math.max(f.burnDps, this.run.stats.damage);
          }
        },
      });
      this.view.lavaBomb(b);
    }
  }

  /** Meteorite Margherita: a meteor falls from the sky onto the foot (Action.Fly, its hit ×hit smacks). */
  private meteor(fire: Fire, f: FootState, hit: number): void {
    const m = fly(this.clock, Action.Fly(Unit.Seconds(0.48), Action.Damage(Unit.Mult(hit), Target.Struck).Knock(Unit.Amount(500))), { from: { x: f.cx + 520, y: -120 }, to: f, ease: 'Quad.In' }, {
      at: (fl) => this.view.meteorAt(fl),
      land: (fl, hits) => {
        this.view.meteorHit(fl, f);
        if (!f.alive) return;
        this.land(hits, { ...fire, foot: f });
        this.view.meteorQuip(f);
      },
    });
    this.view.meteor(m);
  }

  /** Haunted Hawaiian's pineapple rings circle above it, hitting feet (×1). */
  private ringsTick(dt: number, nums: CustomNums | undefined): void {
    const want: { p: PizzaState; i: number }[] = [];
    for (const p of this.with('orbitRing')) for (let i = 0; i < num(nums, 'rings', p.enhanced); i++) want.push({ p, i });
    // keep the rings in step with the pizzas that have the perk
    this.rings = this.rings.filter((r) => want.some((w) => w.p === r.p && w.i === r.i));
    for (const w of want) {
      if (this.rings.some((r) => r.p === w.p && r.i === w.i)) continue;
      this.rings.push({ p: w.p, i: w.i, x: 0, y: 0, ang: 0 });
    }
    this.view.ringsSync(this.rings);
    if (!this.rings.length) return;
    this.ringAngle += dt * 2.2;
    const dmg = this.run.stats.damage * num(nums, 'hit');
    const now = this.a.now();
    for (const r of this.rings) {
      const n = num(nums, 'rings', r.p.enhanced);
      const ang = this.ringAngle + (r.i / n) * Math.PI * 2;
      r.ang = ang;
      r.x = r.p.x + Math.cos(ang) * r.p.radius * 0.95;
      r.y = r.p.surfaceY - 260 + Math.sin(ang) * 90;
      this.view.ringAt(r, now);
      for (const f of this.a.allFeet()) {
        if (!f.hittable || f.distanceTo(r.x, r.y) > 70) continue;
        if ((this.ringCd.get(f) ?? 0) > now) continue;
        this.ringCd.set(f, now + num(nums, 'every'));
        this.h.dealDamage(f, dmg, 'cutter', 120, 'perk:orbitRing');
        this.view.ringHit(r);
      }
    }
  }

  /** Nonna's Secret: when a pizza is down to its last 2 slices, Nonna heals every pizza (once an act). */
  private nonnaCheck(nonna: PizzaState | undefined, n: CustomNums | undefined): void {
    if (!nonna) return;
    const act = this.act();
    const uses = nonna.flags.nonnaAct === act ? Number(nonna.flags.nonnaUses ?? 0) : 0;
    if (uses >= num(n, 'uses', nonna.enhanced)) return;
    const lowAt = num(n, 'low');
    const low = this.a.alivePizzas().find((p) => p.slices <= lowAt && p.maxSlices > 3);
    if (!low) return;
    nonna.flags.nonnaAct = act;
    nonna.flags.nonnaUses = uses + 1;
    this.a.banner("NONNA'S SECRET!", 'Every pizza back to full', 'clear');
    this.view.nonna();
    for (const p of this.a.alivePizzas()) {
      this.h.healPizza(p, p.maxSlices);
      this.view.nonnaRing(p);
    }
    this.view.fired([nonna]);
  }

  // ——— the Epic Chef's Specials (step 4, batch 1): each from a boss ———

  /** Squid Ink Nero: the smack sprays the Kraken's ink. A foot loses its lane (it's given another, if one's free) and
   *  wanders off towards it, unable to dive, for 1.5 s (enhanced 2.5). Bosses and mini-bosses are only splattered. */
  private inkSpray(f: FootState, pies: PizzaState[], n: CustomNums | undefined): void {
    const now = this.a.now();
    this.view.inkSpray(f, this.bossOn());
    // (bosses and mini-bosses are only splattered; a foot a fight moves by hand keeps its place)
    if (f.isBossLike || f.puppet || f.brain.free) return;
    const sec = this.at(n, 'sec', pies);
    const have = this.inked.get(f);
    if (have) {
      have.until = Math.max(have.until, now + sec);
      return;
    }
    // it loses its lane (another, if there's one free) and can't dive till the ink wears off
    this.holdDive(f, sec);
    this.h.relane(f);
    // (its wander is gameplay: rng.play)
    const ink: Wander = { until: now + sec, bx: f.x, ph: rng.play() * 6 };
    this.inked.set(f, ink);
    this.view.inked(f, ink, pies);
  }

  /** Ink and soot: the foot can't dive for `sec` more. A diving foot is pulled back to its hover, at the end of its
   *  wait (so a mole doesn't bury itself again); the hover is held with holdHoverT, as a boss holds its own. */
  private holdDive(f: FootState, sec: number): void {
    if (f.state === 'descend') {
      f.setState('hover');
      f.stateT = f.hoverTime;
    }
    f.brain.holdHoverT = sec;
  }

  /** Ink or soot wore off: the foot may dive again (unless the other still holds it: its tick holds it again), and its
   *  tint goes. */
  private release(f: FootState): void {
    if (!f.alive || this.inked.has(f) || this.sooted.has(f) || this.lostFeet.has(f)) return;
    f.brain.holdHoverT = 0;
    this.view.released(f);
  }

  /** Inked feet wander, weaving towards their new lane, and can't dive; the ink rides on them. */
  private inkTick(dt: number): void {
    if (!this.inked.size) return;
    const now = this.a.now();
    for (const [f, ink] of this.inked) {
      const end = !f.alive || now >= ink.until;
      this.view.inkStep(f, now, end);
      if (end) {
        this.inked.delete(f);
        this.release(f);
        continue;
      }
      this.holdDive(f, ink.until - now);
      if (f.state !== 'hover' || f.stunT > 0 || f.held || f.pinned) continue;
      ink.bx += ((f.laneX ?? ink.bx) - ink.bx) * Math.min(1, dt * 1.6);
      const off = Math.sin(now * 3.1 + ink.ph) * 70 + Math.sin(now * 1.7 + ink.ph * 2) * 40;
      f.x = clamp(ink.bx + off, 90, 1830);
    }
  }

  /** Snowball Pie: the Yeti's snowball, lobbed from the pie at the foot nearest the table (bosses aren't frozen: it
   *  chills them 30% for 2 s). */
  private snowball(p: PizzaState, n: CustomNums | undefined): boolean {
    const feet = this.a.allFeet().filter((f) => f.alive && f.hittable && f.y > 60 && !(f.stunT > 0 && f.frozen));
    const pool = feet.filter((f) => !f.isBossLike);
    const t = (pool.length ? pool : feet).sort((x, y) => y.y - x.y)[0];
    if (!t) return false;
    // (Action.Fly with no hit of its own: its freeze or chill is the kit's)
    const a = fly(this.clock, Action.Fly(Unit.Seconds(0.38)), { from: { x: p.x, y: p.surfaceY - 70 }, to: t, follow: true, lift: 170 }, {
      at: (fl) => this.view.snowballAt(fl),
      land: (fl) => {
        this.view.snowballHit(fl, t);
        if (!t.alive) return;
        if (!t.isBossLike) {
          t.stun(num(n, 'freeze'), true);
          this.view.snowballQuip(t, true);
        } else {
          const chill = num(n, 'chill');
          if (!t.native(Trait.ImmuneSlow) && (t.slowT <= 0 || t.slowPct <= chill)) {
            t.slowPct = chill;
            t.slowT = Math.max(t.slowT, num(n, 'chillFor'));
          }
          this.view.snowballQuip(t, false);
        }
      },
    });
    this.view.snowball(a, p);
    return true;
  }

  /** T-Rex Ribs is shaking the table (+damage to every foot). */
  quaking(): boolean {
    return this.a.now() < this.quakeUntil;
  }

  /** T-Rex Ribs: a crit stamps the table like T-Rex Toes, and every foot takes +10% (enhanced 15%) for 3 s. */
  private quake(f: FootState, k: number, sec: number): void {
    const was = this.quaking();
    this.quakeUntil = this.a.now() + sec;
    this.view.quake(f, k, was, this.with('critQuake'), this.bossOn());
  }

  /** Cream Pie Supreme: a smacked-down foot drops one of King Honk's pies on the pizza it was over: a splat lies there
   *  (one a pizza) until the next foot comes down on it. */
  private pieSplat(f: FootState): void {
    const p = f.target;
    if (!p || p.dead || p.haunted || this.splats.has(p)) return;
    const r = p.radius;
    const s: Splat = { dx: clamp(f.x - p.x, -r * 0.55, r * 0.55) };
    this.splats.set(p, s);
    this.view.pieSplat(f, p, s);
  }

  /** The next foot down on a splat slips on it: its stomp misses, and it's stunned 1 s (enhanced 1.5). */
  private slip(f: FootState, p: PizzaState, n: CustomNums | undefined): boolean {
    const sp = this.splats.get(p);
    if (!sp || f.isBossLike) return false;
    this.splats.delete(p);
    const pies = this.with('pieSplat');
    const sec = this.at(n, 'stun', pies);
    f.knock(num(n, 'knock'));
    f.stun(sec);
    this.view.slip(f, p, pies);
    return true;
  }

  /** Sandcastle Sundae: Sandcastle Sam's wall goes up as the wave starts, 2 stomps' worth a pie (enhanced 3), a sand
   *  tower for each standing on the table at the plate's sides. */
  private sandUp(n: CustomNums | undefined): void {
    this.view.sandGone(false);
    const ps = this.with('sandWall');
    const each = ps.map((p): [PizzaState, number] => [p, num(n, 'stomps', p.enhanced)]);
    this.sandLeft = each.reduce((k, [, m]) => k + m, 0);
    if (!this.sandLeft) return;
    this.view.sandUp(each, () => this.sandLeft);
  }

  /** The wall takes a stomp: the foot bounces off it. */
  private sandBlock(f: FootState, p: PizzaState): void {
    this.sandLeft--;
    this.view.sandBlock(f, p);
    f.knock(750);
    this.view.sandBlocked(f, p, this.sandLeft, this.with('sandWall'));
  }

  /** Steam Bun Pie: Iron Heel's vents burst open under every diving foot and blow it back up the lane. */
  private steamVents(knock: number): void {
    const light = this.bossOn();
    this.view.steamVents(this.with('steamVent'), light);
    for (const f of this.a.allFeet()) {
      if (!f.alive || !f.hittable || (f.state !== 'descend' && f.state !== 'stomp')) continue;
      this.view.steamJet(f, light);
      f.knock(knock);
    }
  }

  /** Chimney Soot Pie: a foot arriving over it (once each time it comes) is lost in the Chimney Sweep's soot for 2 s
   *  (enhanced 3): it can't find the pie to dive on it, and gropes about. Bosses and mini-bosses see through it. */
  private sootSettle(perk: string, n: CustomNums | undefined): void {
    for (const f of this.a.allFeet()) {
      if (!f.alive || f.isBossLike || f.puppet || f.brain.free || f.zombieHold || f.state !== 'hover' || f.y < 40) continue;
      const t = f.target;
      if (!grantsPerk(t, perk) || this.sootFor.get(f) === t) continue;
      this.sootFor.set(f, t);
      this.soot(f, t, this.at(n, 'sec', t));
    }
  }

  /** Chimney Soot Pie: the soot clouds hang on their feet, and drift them off their lane. */
  private sootClouds(dt: number): void {
    const now = this.a.now();
    for (const [f, s] of this.sooted) {
      const end = !f.alive || now >= s.until;
      this.view.sootStep(f, now, end, this.inked.has(f));
      if (end) {
        this.sooted.delete(f);
        this.release(f);
        continue;
      }
      this.holdDive(f, s.until - now);
      if (f.state !== 'hover' || f.stunT > 0 || f.held || f.pinned || this.inked.has(f)) continue;
      s.bx += ((f.laneX ?? s.bx) - s.bx) * Math.min(1, dt * 3);
      f.x = clamp(s.bx + Math.sin(now * 2.4 + s.ph) * 45, 90, 1830);
    }
  }

  private soot(f: FootState, t: PizzaState, sec: number): void {
    // (its groping is gameplay: rng.play)
    this.view.sootGust(f, t);
    this.sooted.set(f, { until: this.a.now() + sec, bx: f.x, ph: rng.play() * 6 });
    this.view.sooted(f, t);
  }

  /** Comet Calzone: the Cosmic Croc's comet streaks down onto the toughest foot on the table for ×4 (Action.Fly). */
  private comet(fire: Fire, f: FootState, hit: number): void {
    const light = this.bossOn();
    const dir = f.cx > 1200 ? -1 : 1;
    const head = fly(this.clock, Action.Fly(Unit.Seconds(0.48), Action.Damage(Unit.Mult(hit), Target.Struck).Knock(Unit.Amount(500))), { from: { x: f.cx + dir * 640, y: -90 }, to: f, ease: 'Sine.In' }, {
      at: (fl) => this.view.cometAt(fl),
      land: (fl, hits) => {
        this.view.cometHit(fl, f, light);
        if (!f.alive) return;
        this.land(hits, { ...fire, foot: f });
        this.view.cometQuip(f);
      },
    });
    this.view.comet(head, f, this.with('comet'), light);
  }

  /** Phantom Waltz: a fallen foot rises as a friendly ghost of the Phantom King's court. It waltzes a turn, then glides
   *  to a pizza with no ghost (the one it fell over, else the most hurt) and guards it from the next stomp. It's a
   *  sprite, never a foot: nothing zombifies it, smacks pass through it, and it waits out the shop. */
  private raiseGhost(f: FootState): void {
    const free = this.a.alivePizzas().filter((p) => !p.haunted && !this.ghosts.some((g) => g.p === p));
    if (!free.length) return;
    const p = f.target && free.includes(f.target) ? f.target : free.sort((x, y) => x.slices / x.maxSlices - y.slices / y.maxSlices)[0];
    const g: Ghost = { p, ready: false };
    this.ghosts.push(g);
    this.view.ghostRise(g, f, this.with('ghostAlly'));
    // up out of the fallen foot, a twirl, then off to its pizza (it guards once it gets there)
    this.clock.tween({
      from: 0,
      to: 1,
      delay: 900,
      duration: 620,
      ease: 'Sine.InOut',
      onUpdate: (tw) => this.view.ghostGlide(g, tw.getValue()),
      onComplete: () => {
        this.view.ghostReady(g);
        g.ready = true;
      },
    });
  }

  /** The ghosts bob and sway (a slow waltz) by their pizzas; one whose pizza is gone drifts away. */
  private ghostTick(): void {
    if (!this.ghosts.length) return;
    const now = this.a.now();
    for (const g of [...this.ghosts]) {
      if (g.p.dead) {
        this.ghosts.splice(this.ghosts.indexOf(g), 1);
        this.view.ghostAway(g);
        continue;
      }
      if (!g.ready) continue;
      this.view.ghostStep(g, now);
    }
  }

  /** A ghost takes the stomp for its pizza: it swoops into the foot with a "BOO!" and is gone. */
  private ghostBlock(g: Ghost, f: FootState): void {
    g.ready = false;
    this.ghosts.splice(this.ghosts.indexOf(g), 1);
    this.view.ghostSwoop(g, f);
    f.knock(800);
    if (!f.isBossLike) f.stun(0.5);
    this.view.ghostBlock(g, f, this.with('ghostAlly'));
  }

  /** Phantom Waltz's ghosts on the table now (the STATS tab). */
  ghostCount(): number {
    return this.ghosts.length;
  }

  /** The wave's over (or the scene's going): the ink, soot, splats and sand go; the ghosts hide till the next wave
   *  (all: they go too). */
  private clearEpics(all: boolean): void {
    const held = [...this.inked.keys(), ...this.sooted.keys()];
    this.view.heldGone(all);
    this.inked.clear();
    this.sooted.clear();
    if (!all) for (const f of held) this.release(f);
    this.view.splatsGone(all);
    this.splats.clear();
    this.view.sandGone(all);
    this.sandLeft = 0;
    this.view.ghostsHide(this.ghosts, all);
    for (const g of this.ghosts) if (!all) g.ready = true;
    if (all) this.ghosts = [];
    // the Epic Pizzeria pizzas': stone, lost feet, embers, gusts and whirlpools go with the wave
    const lost = [...this.lostFeet.keys()];
    const tinted = [...this.stoned.keys(), ...this.whirled.keys()];
    this.stoned.clear();
    this.lostFeet.clear();
    this.whirled.clear();
    this.embers = [];
    this.blown.clear();
    // the Epic milestones': the Bifröst and the coils go with the wave
    this.bridges = [];
    tinted.push(...this.coiled.keys());
    this.coiled.clear();
    if (!all) {
      for (const f of lost) this.release(f);
      for (const f of tinted) if (f.alive && f.stunT <= 0) this.view.untint(f);
    }
  }

  // ——— the Epic Pizzeria pizzas (step 4, batch 2): Act 9's myths ———

  /** Gorgon's Gaze is turning a foot to stone now (it takes double). */
  private stoneOn(f: FootState): boolean {
    const st = this.stoned.get(f);
    return !!st && this.a.now() < st.until;
  }

  /** Gorgon's Gaze: the first ordinary foot to hover over the pie each wave meets Medusa's eyes. */
  private gorgonGaze(perk: string, n: CustomNums | undefined): void {
    for (const f of this.a.allFeet()) {
      if (!f.alive || !f.hittable || f.isBossLike || f.puppet || f.brain.free || f.state !== 'hover' || f.y < 60 || this.stoned.has(f)) continue;
      const t = f.target;
      if (!grantsPerk(t, perk) || t.flags.gorgonWave === this.wave()) continue;
      t.flags.gorgonWave = this.wave();
      this.gaze(f, t, this.at(n, 'sec', t), num(n, 'mult'));
    }
  }

  /** Gorgon's Gaze: the stone feet stay stone for their time, and crumble back. */
  private gorgonStone(): void {
    const now = this.a.now();
    for (const [f, st] of this.stoned) {
      const end = !f.alive || now >= st.until;
      this.view.stoneStep(f, now, end);
      if (end) {
        this.stoned.delete(f);
        this.view.crumble(f);
      }
    }
  }

  /** Medusa's gaze: a green glare from the pie up to the foot, and it greys over into a statue for 3 s (enhanced 5). */
  private gaze(f: FootState, p: PizzaState, sec: number, mult: number): void {
    this.view.gazeStart(f, p);
    this.clock.after(260, () => {
      if (!f.alive || this.stoned.has(f)) return;
      f.knock(300);
      // (a frozen foot stays frozen under the stone: a plain stun would thaw it)
      if (!(f.stunT > 0 && f.frozen)) f.stun(sec);
      this.view.gazeSet(f);
      this.stoned.set(f, { until: this.a.now() + sec, mult });
      this.view.gazeQuip(f);
    });
  }

  /** Three-Headed Hound: the smack's bite and two more, one for each of Cerberus's heads (fire, ice, poison). The two
   *  extra bites hit for a smack's damage each (no crit). */
  private tripleBite(f: FootState, p: PizzaState, hit: number): void {
    const side = f.cx > 960 ? -1 : 1;
    for (let i = 0; i < 3; i++) {
      this.clock.after(i * 120, () => {
        if (!f.alive && i > 0) return;
        this.view.tripleHead(f, i, side);
        if (i > 0 && f.alive) {
          this.h.dealDamage(f, this.run.stats.damage * hit, 'direct', 120, 'perk:tripleBite');
          this.view.tripleHit(f);
        }
      });
    }
    this.view.tripleBite(f, p);
  }

  /** Labyrinth Lasagne: its stomper is lost in the Minotaur's maze. It's sent to another lane (if one's free) and,
   *  once back up in its hover, waits 2 s (enhanced 3) longer before its next dive. */
  private lose(f: FootState, p: PizzaState, sec: number): void {
    const have = this.lostFeet.get(f);
    if (have) {
      have.start = -1;
      have.sec = sec;
      return;
    }
    this.h.relane(f);
    this.lostFeet.set(f, { start: -1, sec });
    this.view.lose(f, p);
  }

  /** Lost feet wait out their extra time in their hover, the maze turning over them. */
  private mazeTick(): void {
    if (!this.lostFeet.size) return;
    const now = this.a.now();
    for (const [f, l] of this.lostFeet) {
      this.view.mazeStep(f, now);
      if (l.start < 0 && f.alive && f.state === 'hover') l.start = now;
      const end = !f.alive || (l.start >= 0 && now >= l.start + f.hoverTime + l.sec);
      if (end) {
        this.lostFeet.delete(f);
        this.view.mazeGone(f);
        this.release(f);
        continue;
      }
      // (on top of its usual wait in the hover: the foot dives that much later)
      if (l.start >= 0) f.brain.holdHoverT = l.start + f.hoverTime + l.sec - now;
    }
  }

  /** Ember Shade: a fallen foot leaves embers hanging where it fell (at most six at once). */
  private dropEmbers(f: FootState, max: number): void {
    if (this.embers.length >= max) return;
    const table = (this.a.alivePizzas()[0]?.surfaceY ?? 820) - 140;
    const e: Ember = { x: clamp(f.cx, 90, 1830), y: clamp(f.cy, 220, table), done: false };
    this.embers.push(e);
    this.view.embers(e, this.with('emberTrail'));
  }

  /** Ember Shade's embers glow where they fell (props: they outlive their kill) and leap onto the next foot through
   *  while a pie grants the perk (`pies`: the bus's grant). Each ember glows, then looks for its foot, in turn. */
  private emberTick(pies: PizzaState[], n: CustomNums | undefined): void {
    if (!this.embers.length) return;
    const dps = this.at(n, 'dps', pies);
    for (const e of this.embers) {
      if (e.done) continue;
      this.view.emberGlow(e);
      if (!pies.length) continue;
      const f = this.a.allFeet().find((o) => o.alive && o.hittable && !o.native(Trait.ImmuneBurn) && !o.insulated && o.distanceTo(e.x, e.y) < 80);
      if (!f) continue;
      e.done = true;
      f.burnT = Math.max(f.burnT, 3);
      f.burnDps = Math.max(f.burnDps, dps);
      this.view.emberCatch(e, f, dps);
    }
    this.embers = this.embers.filter((e) => !e.done);
  }

  /** Siren's Song: the Sirens sing from the pie and every foot stands enchanted for 1.5 s (bosses and mini-bosses are
   *  only lulled: 40% slower for 1.5 s). */
  private sirenSong(stun: number, lull: number): void {
    const pies = this.with('sirenSong');
    const src = pies[0];
    const light = this.bossOn();
    this.view.sirenSong(src, pies);
    for (const f of this.a.allFeet()) {
      if (!f.alive || !f.hittable) continue;
      // (bosses, mini-bosses and feet a fight moves by hand are only lulled; a frozen foot stays frozen)
      let stunned = false;
      if (f.isBossLike || f.puppet || f.brain.free) {
        if (!f.native(Trait.ImmuneSlow) && (f.slowT <= 0 || f.slowPct <= lull)) {
          f.slowPct = lull;
          f.slowT = Math.max(f.slowT, stun);
        }
      } else if (!(f.stunT > 0 && f.frozen)) {
        f.stun(stun);
        stunned = true;
      }
      this.view.sirenFoot(src, f, stunned, light);
    }
  }

  /** Harpy Feather Pie: every 5 s, once a foot is over it, a gust off the pie blows the feet above it 100 px back up
   *  (enhanced 150; heavy feet and bosses move less, as with any knock). */
  private harpyGusts(dt: number, pies: PizzaState[], n: CustomNums | undefined): void {
    const on = this.a.allFeet().some((f) => f.alive && f.hittable && f.y > 60);
    for (const p of pies) {
      const t = (this.harpyT.get(p) ?? 0) + (on ? dt : 0);
      const above = this.a.allFeet().filter((f) => f.alive && f.hittable && f.target === p && (f.state === 'hover' || f.state === 'descend') && f.y > 120 && !f.puppet && !f.brain.free);
      if (t >= num(n, 'every') && above.length) {
        this.harpyT.set(p, 0);
        this.gust(p, above, this.at(n, 'push', p));
      } else this.harpyT.set(p, t);
    }
  }

  /** The feet being blown up rise quickly through what's left of their push. */
  private harpyBlown(dt: number): void {
    for (const [f, left] of this.blown) {
      if (!f.alive || left <= 0 || f.stunT > 0 || f.held || f.pinned) {
        this.blown.delete(f);
        continue;
      }
      const step = Math.min(left, 700 * dt);
      // (never down: a foot already near the top stays where it is)
      f.y = Math.min(f.y, Math.max(110, f.y - step));
      if (f.state === 'descend') f.vy = Math.min(f.vy, 0);
      if (f.y <= 110) this.blown.delete(f);
      else this.blown.set(f, left - step);
    }
  }

  private gust(p: PizzaState, feet: FootState[], px: number): void {
    for (const f of feet) {
      let push = px;
      if (f.native(Trait.Heavy)) push *= f.trait(Trait.Heavy).knock;
      if (f.isBossLike) push *= 0.4;
      this.blown.set(f, push);
    }
    this.view.harpyGust(p, feet, this.bossOn());
  }

  /** Charybdis Swirl: the smack drags the foot down into Charybdis's whirlpool, spinning, for 1.5 s. Bosses, mini-bosses
   *  and feet a fight moves by hand don't go under. */
  private whirlpool(f: FootState, stun: number): void {
    if (f.isBossLike || f.puppet || f.brain.free || this.whirled.has(f) || (f.stunT > 0 && f.frozen)) return;
    const now = this.a.now();
    f.stun(stun);
    // pulled down a little (a hovering foot only: a diving one could be pulled onto the pie)
    if (f.state === 'hover') f.y += 24;
    this.whirled.set(f, { until: now + stun });
    this.view.whirlpool(f, this.with('whirlpool'));
  }

  /** The whirls turn under their feet, sea-blue, until the stun's over. */
  private whirlTick(): void {
    if (!this.whirled.size) return;
    const now = this.a.now();
    for (const [f, w] of this.whirled) {
      const end = !f.alive || now >= w.until;
      this.view.whirlStep(f, now, end);
      if (end) {
        this.whirled.delete(f);
        this.view.whirlGone(f);
      }
    }
  }

  // ——— the Epic milestones (step 4, batch 3): Act 8's Norse bosses, and Echo Slice ———

  /** Echo Slice: what each one copies now. It copies the pizza on its right in table order, else the one on its left:
   *  never another Echo Slice, a dead, stale or frozen pizza (nothing to copy), the Ghost's possessed one, a Mystery Meat
   *  not yet revealed, or a perk in ECHO_SKIP. Run on every recompute (a swap, a loss, a pizza going stale or coming
   *  back), so it re-copies whenever the table changes. Returns whether any changed. */
  syncEchoes(): boolean {
    // (The Séance channels the leftmost pie it can: src/core/legends11.ts)
    const seance = this.legends.batch11.channel(this.a.inWave());
    if (seance) for (const q of this.a.allPizzas()) if (hasRule(q, Rule.Seance)) this.view.redraw(q);
    const seats = [...this.a.allPizzas()].sort((p, q) => p.x - q.x);
    let changed = false;
    seats.forEach((e, i) => {
      if (!hasRule(e, Rule.Echo)) return;
      const pickNext = (q: PizzaState | undefined): { k: PizzaPerk; q: PizzaState } | null => {
        // (never a Séance either: copiers copy nothing of each other)
        if (!q || hasRule(q, Rule.Echo) || hasRule(q, Rule.Seance) || q.haunted || q.flags.eaten) return null;
        if (hasRule(q, Rule.Mystery) && !q.flags.revealed) return null;
        const k = q.perk;
        return k && !ECHO_SKIP.has(k) ? { k, q } : null;
      };
      const next = pickNext(seats[i + 1]) ?? pickNext(seats[i - 1]);
      const n = next ? ALL_PERKS.indexOf(next.k) + 1 : 0;
      const from = next ? PIZZAS.indexOf(next.q.type) + 1 : 0;
      if (Number(e.flags.echo ?? 0) === n && Number(e.flags.echoFrom ?? 0) === from) return;
      e.flags.echo = n;
      e.flags.echoFrom = from;
      changed = true;
      this.view.redraw(e);
      // a new echo mid-wave: it rings out from the pie with the name of the pizza it's copying
      // eslint-disable-next-line effects/no-own-off-switch -- the echo's own ring: only an Echo Slice whose perk is on rings out
      if (next && this.a.inWave() && !e.dead && !e.perkOff) this.view.echoed(e, next.q.type.name);
    });
    return changed || seance;
  }

  /** Fenrir's Howl: a pizza is lost and the wolf howls. Every ordinary foot flees: a diving or stomping one flies back
   *  up to the top, a hovering one starts its wait over (enhanced: and they're all stunned 1 s once they're up). Bosses
   *  and mini-bosses are only knocked back; feet a fight moves by hand, and friendly zombies, stay where they are. */
  private howl(p: PizzaState, enhanced: boolean, stun: number): void {
    const pies = this.with('fenrirHowl');
    // the wolf rises behind its own pie (the lost one, for a last howl)
    this.view.howl(p, pies[0] ?? p, pies, this.bossOn());
    for (const f of this.a.allFeet()) {
      if (!f.alive || f.zombieHold || f.puppet || f.brain.free) continue;
      if (f.isBossLike) {
        f.knock(1400);
        continue;
      }
      if (f.state === 'descend' || f.state === 'stomp') {
        // it turns tail and flies back up to the top (the lift slows as it rises and stops at the hover line)
        f.setState('lift');
        f.vy = -Math.sqrt(1400 * Math.max(40, f.y - HOVER_Y + 20));
      } else if (f.state === 'hover') {
        // (it starts its wait over, and backs off a little: never down, a foot waiting high stays where it is)
        f.stateT = 0;
        f.y = Math.min(f.y, Math.max(HOVER_Y - 30, f.y - 50));
      } else continue;
      this.view.howlFlee(f);
      if (enhanced) this.clock.after(650, () => f.alive && !(f.stunT > 0 && f.frozen) && f.stun(stun));
    }
  }

  /** Rainbow Bridge, as a wave starts: each pie bridges a lane (a different one each, while there are lanes to spare). */
  private bridgeUp(perk: string, pies: PizzaState[], pct: number): void {
    const lanes = this.a.alivePizzas();
    if (!lanes.length) return;
    for (const p of pies) {
      const free = lanes.filter((q) => !this.bridges.some((b) => b.lane === q));
      const pool = free.length ? free : lanes;
      // (which lane is gameplay: rng.play)
      const lane = pool[Math.floor(rng.play() * pool.length)];
      const b: Bridge = { src: p, perk, lane, x: lane.x, r: Math.max(110, lane.radius * 1.2), k: this.pk(p), pct };
      this.bridges.push(b);
      this.view.bridgeUp(b, p);
    }
  }

  /** Rainbow Bridge: what a foot in a bridged lane takes (the best bridge it's under; they don't stack). */
  private bridgeMult(f: FootState): number {
    let m = 1;
    // (a bridge whose pizza stopped bridging counts for nothing, even before its tick takes it down)
    for (const b of this.bridges) if (grantsPerk(b.src, b.perk) && Math.abs(f.x - b.x) < b.r) m = Math.max(m, 1 + b.pct * b.k);
    return m;
  }

  /** The Bifröst shimmers over its lane, and goes when its pizza stops bridging it (lost, stale, its perk frozen or
   *  possessed by the Ghost, or an Echo Slice that no longer copies it). */
  private bridgeTick(): void {
    if (!this.bridges.length) return;
    const now = this.a.now();
    for (const b of this.bridges) {
      if (!grantsPerk(b.src, b.perk)) {
        this.view.bridgeGone(b);
        b.k = 0;
        continue;
      }
      this.view.bridgeStep(b, now);
    }
    this.bridges = this.bridges.filter((b) => b.k > 0);
  }

  /** Surtr's Ember Crust: a burning foot dies and Surtr's fire leaps from it to the nearest foot (enhanced: the two
   *  nearest; two pies add up, to three), as a fireball. The foot it lands on burns as hot and as long (3 s at least).
   *  Burn-proof and insulated feet don't catch. */
  private spreadFire(f: FootState, max: number, reach: number): void {
    const x = f.cx;
    const y = f.cy;
    const dps = f.burnDps;
    const sec = Math.max(3, f.burnT);
    const fromAbility = f.burnFromAbility;
    const n = Math.min(max, Math.max(1, Math.round(this.c('surtrSpread'))));
    const near = this.a.allFeet()
      .filter((o) => o !== f && o.alive && o.hittable && !o.native(Trait.ImmuneBurn) && !o.insulated && Math.hypot(o.cx - x, o.cy - y) < reach)
      .sort((p, q) => Math.hypot(p.cx - x, p.cy - y) - Math.hypot(q.cx - x, q.cy - y))
      .slice(0, n);
    if (!near.length) return;
    this.view.spreadStart(x, y, this.with('surtrSpread'));
    for (const o of near) {
      const tx = o.cx;
      const ty = o.cy;
      // (it arcs over, less near the top of the screen so it stays in sight: Action.Fly with no hit of its own, the fire
      // it lights is the kit's)
      const a = fly(this.clock, Action.Fly(Unit.Seconds(0.36)), { from: { x, y }, to: { x: tx, y: ty }, lift: clamp(Math.min(y, ty) - 70, 20, 120) }, {
        at: (fl) => this.view.spreadAt(fl),
        land: (fl) => {
          const caught = o.alive && !o.insulated && !o.native(Trait.ImmuneBurn);
          if (caught) {
            // (whose fire it is: a foot that wasn't burning takes the spread fire's source with it)
            if (o.burnT <= 0) o.burnFromAbility = fromAbility;
            o.burnT = Math.max(o.burnT, sec);
            o.burnDps = Math.max(o.burnDps, dps);
          }
          this.view.spreadLand(fl, o, caught);
        },
      });
      this.view.spreadBall(a);
    }
  }

  /** Serpent's Coil: once a wave, the first ordinary foot to dive on the pie is caught in Jörmungandr's coils and held
   *  where it is for 3 s (enhanced 4.5). Bosses, mini-bosses, feet a fight moves by hand and a foot already frozen
   *  aren't caught (the coil waits for the next). */
  private coilCatch(pies: PizzaState[], n: CustomNums | undefined): void {
    for (const p of pies) {
      if (p.flags.coilWave === this.wave()) continue;
      // (caught well into its dive, low enough that the coils show clear of the top of the screen)
      const f = this.a.allFeet().find((o) => o.alive && o.hittable && o.state === 'descend' && o.target === p && o.y > Math.max(420, p.surfaceY - 360) && !o.isBossLike && !o.puppet && !o.brain.free && !o.zombieHold && !(o.stunT > 0 && o.frozen) && !this.coiled.has(o));
      if (!f) continue;
      p.flags.coilWave = this.wave();
      this.coil(f, p, this.at(n, 'sec', p));
    }
  }

  /** Serpent's Coil: the coils hold their feet, and let go. */
  private coilHold(): void {
    const now = this.a.now();
    for (const [f, co] of this.coiled) {
      const end = !f.alive || now >= co.until;
      this.view.coilStep(f, now, end);
      if (end) {
        this.coiled.delete(f);
        this.view.coilGone(f);
      }
    }
  }

  private coil(f: FootState, p: PizzaState, sec: number): void {
    f.stun(sec);
    this.coiled.set(f, { until: this.a.now() + sec });
    this.view.coil(f, p, sec);
  }

  // ——— Pirate's Treasure ———
  private spawnChest(): void {
    if (!this.a.inWave() || this.chest) return;
    const ps = this.a.alivePizzas();
    if (!ps.length) return;
    const chest: Chest = { x: pick(ps).x + (rng.play() - 0.5) * 160, y: 430, open: false };
    this.chest = chest;
    this.view.chest(chest);
    this.a.addClickable({
      x: chest.x,
      y: chest.y,
      r: 80,
      priority: 1,
      alive: () => this.chest === chest && !chest.open,
      hit: () => this.openChest(chest),
    });
  }

  private openChest(chest: Chest): void {
    if (chest.open) return;
    chest.open = true;
    const rich = this.c('treasure') > 1.2;
    const tips = Math.round((20 + this.wave() * 3) * (rich ? 1.5 : 1));
    const crusts = rich ? 2 : 1;
    this.view.chestOpen(chest, crusts);
    this.h.giveTips(tips, chest.x, chest.y - 40);
    this.run.bank(crusts);
    this.view.chestBanked(chest, crusts);
    this.clock.after(1600, () => this.chest === chest && this.removeChest());
  }

  /** The chest goes (sinks away if nobody opened it). */
  private removeChest(missed = false): void {
    const ch = this.chest;
    if (!ch) return;
    this.chest = null;
    this.view.chestGone(ch, missed);
  }

  /** The scene is shutting down. */
  clear(): void {
    this.dropRings();
    this.chest = null;
    this.clearEpics(true);
    this.legends.clear();
  }

  private dropRings(): void {
    this.rings = [];
    this.view.ringsGone();
  }
}
