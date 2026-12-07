// Shared actions: what a trigger does when it fires, as typed data.
// Every trigger takes one or more actions after its own fields, and every action names what it works on (a Target):
//
//   Effect.Every(
//     Unit.Seconds(6),
//     Action.Throw(Prop.Anchovy, Flight.Straight, Unit.Mult(1.5), Target.Front(1)),
//     Action.Stun(Unit.Seconds(1), Target.Front(1)),
//   )
//
// - Each action's parts are typed: units on every number, Target.*, Prop.*, Flight.*, Pay.*, Ally.*, Custom ids.
// - Options are chains on the action: Action.Damage(…).Knock(Unit.Amount(1100)), Action.Slow(…).Stack(SlowStack.Strongest).
// - Actions never draw. Each kind has a default look in the view, which an item's `look` themes (src/effects/looks.ts).
//
// Two runners play them, as the game always did: the pizza perks' (runAction below, through the perk kit's ActionHost:
// a status on the moment's foot, at the firing's strength) and the peel's (the core's ability runner, Peel.run in
// src/core/peel.ts: the peel's ability, the toppings' procs and the heroes' moves, which pick their own feet from
// the field). A trigger hands its actions to the host's runner whole (ActionHost.actions), so actions that share a
// target hit the same feet ("…then burn them").

import type { FootState as Foot } from '../core/foot';
import type { PizzaState as Pizza } from '../core/pizza';
import type { AnyEvent } from './events';
import { applyStatus, holdMark, pickEnh, SlowStack, type DpsData, type MaybeEnh, type SlowStackId, type StatusData } from './status';
import { condTags, holdsCond, type CondCtx, type CondData } from './cond';
import { Tag, type TagId } from './tags';
import { withField } from './chain';
import type { Amount, Count, Mult, Percent, Px, Seconds } from './units';
import type { FootTarget, FootTargetData, Moment, PizzaTarget, PizzaTargetData } from './targets';
import type { ThrowProp } from './props';
import { Flight, type FlightData, type FlightId } from './props';
import { HitNone, type NoHit } from './hits';

export { HitNone, type NoHit };

/** How many tips: n × strength (rounded), the kill's own tips × m (at least `min`), or a share of the wave's. */
export type PayData = { p: 'fixed'; n: Amount } | { p: 'kill'; m: Mult; min: Amount } | { p: 'earned'; share: Percent } | { p: 'tuna' };
export const Pay = {
  Fixed: (n: Amount): PayData => ({ p: 'fixed', n }),
  Kill: (m: Mult, min: Amount): PayData => ({ p: 'kill', m, min }),
  /** A share of the tips earned this wave, × strength. */
  Earned: (share: Percent): PayData => ({ p: 'earned', share }),
  /** Tuna & Sweetcorn's: its wave's tips for each pie (src/data/perkWave.ts), × Napoletana's boost. */
  Tuna: (): PayData => ({ p: 'tuna' }),
} as const;

/** Where tips fly from: the foot (so many px above its middle) or the pizza (above its top). The data keeps the
 *  screen's offset, dy (up is negative): At.Foot(Unit.Px(40)) is dy −40. */
export type AtData = { at: 'foot' | 'pizza'; dy: number };
const up = (px: Px | undefined) => (px ? 0 - px : 0);
export const At = {
  Foot: (above?: Px): AtData => ({ at: 'foot', dy: up(above) }),
  Pizza: (above?: Px): AtData => ({ at: 'pizza', dy: up(above) }),
} as const;

/** Allies an action can summon (each raised by the game). */
export const Ally = {
  /** Phantom Waltz's friendly ghost: a sprite guarding a pizza (never a foot, so nothing can zombify it). */
  FriendlyGhost: 'friendlyGhost',
  /** Second Rise's risen dough: the beaten foot back for a few seconds as a dough copy of itself, biting the nearest
   *  foot (a sprite, never a foot: nothing zombifies it, smacks and stomps pass it by). */
  RisenDough: 'risenDough',
} as const;
export type AllyId = (typeof Ally)[keyof typeof Ally];
/** An ally as a card names it. */
export const ALLY_NAME: Record<AllyId, string> = { friendlyGhost: 'friendly ghost', risenDough: 'risen dough foot' };

/** How hard a hit is: m × your smack damage (plain: whatever the strength), m × your smack damage × the firing's
 *  strength (Hit.Smack), or a Legendary's m (× your smack damage × the heat's Legendary scale, legendDmg in
 *  src/game/legendary.ts, × the strength). A bare Unit.Mult is a plain hit. */
export type HitData = { h: 'smack' | 'legend' | 'plain'; m: Mult };
export const Hit = {
  Smack: (m: Mult): HitData => ({ h: 'smack', m }),
  Legend: (m: Mult): HitData => ({ h: 'legend', m }),
  /** m × your smack damage, whatever the strength. */
  Plain: (m: Mult): HitData => ({ h: 'plain', m }),
  /** No damage of its own (a lasso, a net: only its riders). */
  None: HitNone,
} as const;

/** Where an area action reaches (Action.Area): the feet matching `of`, in the field's order, and of those either all
 *  (Area.Field) or those within `half` px across of the moment's foot (Area.Column: a lane up the table). */
export type AreaData = { at: 'field'; of: CondData } | { at: 'column'; half: Px; of: CondData };
export const Area = {
  /** Every foot on the field that matches. */
  Field: (of: CondData): AreaData => ({ at: 'field', of }),
  /** The feet that match within `half` px across of the moment's foot (or its x): a lane up the table. */
  Column: (half: Px, of: CondData): AreaData => ({ at: 'column', half, of }),
} as const;

/** The hero and god moves an ability can run by name (src/data/moveNames.ts). */
import type { MoveId } from '../data/moveNames';

/** Every action, as data. */
export type ActionData =
  | { a: 'damage'; hit: HitData; at: FootTargetData; knock?: Amount; push?: Amount; source?: DamageSourceId }
  | { a: 'burn'; dps: DpsData; sec: MaybeEnh<Seconds>; at: FootTargetData }
  | { a: 'slow'; pct: Percent; sec: MaybeEnh<Seconds>; at: FootTargetData; stack?: SlowStackId; fixed?: boolean }
  | { a: 'stun'; sec: MaybeEnh<Seconds>; at: FootTargetData }
  | { a: 'freeze'; sec: MaybeEnh<Seconds>; at: FootTargetData }
  | { a: 'stone'; sec: MaybeEnh<Seconds>; at: FootTargetData }
  | { a: 'knock'; n: Amount; at: FootTargetData }
  | { a: 'mark'; mult: Mult; sec: Seconds; at: FootTargetData }
  | { a: 'chain'; x: Mult; jumps: Count; at: FootTargetData }
  | { a: 'execute'; below: Percent; at: FootTargetData }
  | { a: 'heal'; n: Count; to: PizzaTargetData }
  | ShieldData
  | { a: 'freshen'; n: Count; to: PizzaTargetData }
  | { a: 'tips'; pay: PayData; at: AtData }
  | ThrowData
  | { a: 'move'; id: MoveId }
  | { a: 'reroll' }
  | { a: 'meter'; add: Percent }
  | { a: 'crust'; n: Count }
  | { a: 'summon'; ally: AllyId }
  | { a: 'custom'; id: string; n?: CustomNums }
  | { a: 'announce' }
  | { a: 'area'; area: AreaData; acts: ActionData[] }
  | { a: 'later'; sec: Seconds; acts: ActionData[] }
  | { a: 'otherwise'; acts: ActionData[] }
  | FlyData;
export type ActionKindId = ActionData['a'];

/** Stomp shields (Action.Shield), with the levers that keep a peel's shields from piling up (src/core/peel.ts runs
 *  them): at most `cap` a pizza each wave from it, only pizzas with none right now (`bare`), only on every `nth` time
 *  its trigger fires. */
export interface ShieldData {
  a: 'shield';
  n: Count;
  to: PizzaTargetData;
  /** At most this many a pizza each wave from it (.Cap). */
  cap?: Count;
  /** Only pizzas with no shield right now (.Bare). */
  bare?: boolean;
  /** Only every n-th time its trigger fires (.EveryNth): the rest of the trigger's actions every time. One a trigger:
   *  the count is its source's, so two in one trigger would each count every firing twice. Not the trigger's own
   *  .Nth(n, flag), which counts a pizza perk's moments in that pizza's flags. */
  nth?: Count;
}

/** How a hit is dealt, as the game files it (src/core/combat.ts DamageOpts: an automatic source counts towards
 *  momentum's automatic damage). Action.Damage's default is the runner's own. */
export type DamageSourceId = 'explode' | 'olive' | 'cutter' | 'direct';

/** A shared flight (Action.Fly, flown by src/core/fly.ts): a kit's prop flies to its foot on the game clock, and its
 *  hit lands as it arrives, through the kit's own runner (an Action.Damage through the shared damage path, with its
 *  riders). The prop, its path and its look are the kit's. */
export interface FlyData {
  a: 'fly';
  sec: Seconds;
  /** What lands on the foot it reaches (its target: Target.Struck); none for a prop whose landing is the kit's own
   *  (a heal, a freeze, a fire caught). */
  hit: ActionData[];
}

/** The numbers a one-off declares on its pizza (`Action.Custom(Custom.Meteor, { hit: Unit.Mult(3) })`): what the kit
 *  reads when it runs it, and what its card words say (src/game/customCard.ts). A value may differ when enhanced. */
export type CustomNums = Readonly<Record<string, MaybeEnh<number>>>;

/** A thrown prop (src/core/throws.ts flies it): one per foot `at` picks; its hit lands when it arrives. */
export interface ThrowData {
  a: 'throw';
  prop: ThrowProp;
  how: FlightId;
  /** Its first hit, in smacks (0: no damage, only its riders). */
  x: number;
  at: FootTargetData;
  /** Bounce, ricochet and boomerang: the later hits, in smacks each. */
  more?: number[];
  /** Explode: blast radius. Roll: half-height of the lane it rolls through. */
  r?: number;
  /** Explode: smacks dealt to the other feet in the blast. */
  splash?: number;
  knock?: number;
  /** Stick: seconds the prop stays on the foot. */
  stick?: number;
  /** Stick: seconds the foot can't see (its next stomp misses). */
  blind?: number;
  /** Ropes every foot it hits together for this many seconds (the lasso). */
  tether?: number;
  /** Riders on every foot it hits (their target: Target.Struck). */
  on?: ActionData[];
}

/** An action that works on the feet of moment M (never: whatever the moment). M is a type only: the trigger it's
 *  given to accepts only its own moment's (Target.Killed only in an OnKill…). */
export type Act<M extends Moment = never> = ActionData & { readonly __moment?: M };
/** The meter's top-up (Action.Meter): an action in play, and at a new run's start (Effect.RunStart). */
export type MeterAct = Act & { a: 'meter'; add: Percent };
/** One or more actions (a trigger always does something). */
export type Acts<M extends Moment = never> = readonly [Act<M>, ...Act<M>[]];

// ——— chains: an action's options ———

type Self<D, C> = D & C;
interface DamageMods {
  /** How hard it knocks the foot back (its knock speed). */
  Knock(n: Amount): this;
  /** A push back up first (Legendaries). */
  Push(n: Amount): this;
  /** How the game files the hit (an automatic source, a Bolognese meatball's 'olive', counts as automatic damage). */
  Source(s: DamageSourceId): this;
}
interface SlowMods {
  /** How it stacks with a slow already on the foot (SlowStack.Refresh unless it says). */
  Stack(s: SlowStackId): this;
  /** Its percentage isn't scaled by the perk's strength. */
  readonly Fixed: this;
}
interface ThrowMods {
  Knock(n: Amount): this;
  /** Stick: the foot can't see for this long (its next stomp misses). */
  Blinds(s: Seconds): this;
  /** Ropes every foot it hits together for this long. */
  Ties(s: Seconds): this;
}
interface ShieldMods {
  /** At most n shields a pizza each wave from it: a pizza that's had them is passed over (the weakest that can still
   *  take one gets it), and a grant with nowhere left to go fizzles (MAX on the pizza). Its words say the cap. */
  Cap(n: Count): this;
  /** Only pizzas with no shield right now: cover spread over the table, never stacked on one pizza. */
  readonly Bare: this;
  /** Only on every n-th time its trigger fires (every 3rd slam, every 2nd stomp); the trigger's other actions go off
   *  every time. The count shows on the slam button. */
  EveryNth(n: Count): this;
}
const DAMAGE_MODS: DamageMods = {
  Knock(n) {
    return withField(this, 'knock', n);
  },
  Push(n) {
    return withField(this, 'push', n);
  },
  Source(s) {
    return withField(this, 'source', s);
  },
};
const SLOW_MODS: SlowMods = {
  Stack(s) {
    return withField(this, 'stack', s);
  },
  get Fixed() {
    return withField(this, 'fixed', true);
  },
};
const THROW_MODS: ThrowMods = {
  Knock(n) {
    return withField(this, 'knock', n);
  },
  Blinds(s) {
    return withField(this, 'blind', s);
  },
  Ties(s) {
    return withField(this, 'tether', s);
  },
};
const SHIELD_MODS: ShieldMods = {
  Cap(n) {
    return withField(this, 'cap', n);
  },
  get Bare() {
    return withField(this, 'bare', true);
  },
  EveryNth(n) {
    return withField(this, 'nth', n);
  },
};
const withMods = <D extends object, C extends object>(data: D, mods: C): Self<D, C> => Object.assign(Object.create(mods) as C, data);

/** A maker, with the kind it makes (Look.For(Action.Slow, …) names the kind by its maker). */
const kind = <K extends ActionKindId, F extends (...a: never[]) => unknown>(k: K, f: F): F & { readonly kind: K } => Object.assign(f, { kind: k });

const hitOf = (h: Mult | HitData): HitData => (typeof h === 'number' ? { h: 'plain', m: h } : h);
const dpsOf = (d: Mult | DpsData): DpsData => (typeof d === 'number' ? { d: 'smack', m: d, scaled: false } : d);

export const Action = {
  // ——— on feet ———
  /** Hit the target for a number of smacks (Unit.Mult: plain; Hit.Smack × strength; Hit.Legend a Legendary's). */
  Damage: kind('damage', <M extends Moment = never>(hit: Mult | HitData, at: FootTarget<M>) => withMods({ a: 'damage', hit: hitOf(hit), at } as { a: 'damage'; hit: HitData; at: FootTargetData }, DAMAGE_MODS) as Act<M> & DamageMods),
  /** Set the target on fire: m × your smack damage a second (or a Dps.*), for a time. */
  Burn: kind('burn', <M extends Moment = never>(dps: Mult | DpsData, sec: MaybeEnh<Seconds>, at: FootTarget<M>): Act<M> => ({ a: 'burn', dps: dpsOf(dps), sec, at })),
  /** Slow the target by a percentage for a time. */
  Slow: kind('slow', <M extends Moment = never>(pct: Percent, sec: MaybeEnh<Seconds>, at: FootTarget<M>) => withMods({ a: 'slow', pct, sec, at } as { a: 'slow'; pct: Percent; sec: MaybeEnh<Seconds>; at: FootTargetData }, SLOW_MODS) as Act<M> & SlowMods),
  Stun: kind('stun', <M extends Moment = never>(sec: MaybeEnh<Seconds>, at: FootTarget<M>): Act<M> => ({ a: 'stun', sec, at })),
  Freeze: kind('freeze', <M extends Moment = never>(sec: MaybeEnh<Seconds>, at: FootTarget<M>): Act<M> => ({ a: 'freeze', sec, at })),
  /** Turn to stone: a stun that only takes on an ordinary foot. */
  Stone: kind('stone', <M extends Moment = never>(sec: MaybeEnh<Seconds>, at: FootTarget<M>): Act<M> => ({ a: 'stone', sec, at })),
  /** Knock the target back up (its knock speed). */
  Knock: kind('knock', <M extends Moment = never>(n: Amount, at: FootTarget<M>): Act<M> => ({ a: 'knock', n, at })),
  /** Mark the target: it takes ×mult damage for a time. */
  Mark: kind('mark', <M extends Moment = never>(mult: Mult, sec: Seconds, at: FootTarget<M>): Act<M> => ({ a: 'mark', mult, sec, at })),
  /** Chain lightning from the target to `jumps` more feet, x smacks a jump. */
  Chain: kind('chain', <M extends Moment = never>(x: Mult, jumps: Count, at: FootTarget<M>): Act<M> => ({ a: 'chain', x, jumps, at })),
  /** Finish off the target when it's under a share of its health (never a boss). */
  Execute: kind('execute', <M extends Moment = never>(below: Percent, at: FootTarget<M>): Act<M> => ({ a: 'execute', below, at })),
  /** Throw a prop at each foot the target picks; its riders (Target.Struck) land on every foot it hits. */
  Throw: kind(
    'throw',
    <M extends Moment = never>(prop: ThrowProp, flight: FlightData, hit: Mult | NoHit, at: FootTarget<M>, ...riders: Act<'struck'>[]) =>
      withMods({ a: 'throw', prop, how: flight.how, x: hit, at, ...flight.o, ...(riders.length ? { on: riders } : {}) } as ThrowData, THROW_MODS) as ThrowData & Act<M> & ThrowMods,
  ),

  // ——— on pizzas ———
  Heal: kind('heal', (n: Count, to: PizzaTarget): Act => ({ a: 'heal', n, to })),
  /** Stomp shields (a peel's: .Cap(n) a pizza each wave, .Bare pizzas only, .EveryNth(n) firing). */
  Shield: kind('shield', (n: Count, to: PizzaTarget) => withMods({ a: 'shield', n, to } as ShieldData, SHIELD_MODS) as ShieldData & Act & ShieldMods),
  /** Freshness back. */
  Freshen: kind('freshen', (n: Count, to: PizzaTarget): Act => ({ a: 'freshen', n, to })),

  // ——— the run ———
  /** Tips: a number (the peel's: × the heat's tips), or a Pay.* (the perks': × strength), flying from At.*. */
  Tips: kind('tips', (pay: Amount | PayData, at: AtData = At.Foot()): Act => ({ a: 'tips', pay: typeof pay === 'number' ? Pay.Fixed(pay) : pay, at })),
  /** One more free reroll in the next shop. */
  Reroll: kind('reroll', (): Act => ({ a: 'reroll' })),
  /** Fill the Peel Slam's meter by a share (× strength), never past full. */
  Meter: kind('meter', (add: Percent): MeterAct => ({ a: 'meter', add })),
  /** Bank Golden Crusts now. */
  Crust: kind('crust', (n: Count): Act => ({ a: 'crust', n })),
  Summon: kind('summon', (ally: AllyId): Act => ({ a: 'summon', ally })),
  /** A hero's or a god's hand-built move (src/core/heroMoves.ts, godMoves.ts), by name. */
  Move: kind('move', (id: MoveId): Act => ({ a: 'move', id })),
  /** A one-off the game keeps (typed names: Custom, src/data/perkVocab.ts; PeelCustom, src/game/peelEffects.ts). */
  Custom: kind('custom', <C extends string>(id: C, n?: CustomNums): Act => (n ? { a: 'custom', id, n } : { a: 'custom', id })),
  /** Nothing in play: the perk says it's on (its look, the item's, plays: a quip, the pizza lighting up). */
  Announce: kind('announce', (): Act => ({ a: 'announce' })),

  // ——— shapes ———
  /** Do the actions to every foot in an area, one by one, each as the moment's foot (Target.Each). */
  Area: kind('area', <A extends Moment = never>(area: AreaData, ...acts: Acts<A>): Act<Exclude<A, 'each'>> => ({ a: 'area', area, acts: [...acts] })),
  /** A kit's prop flies to the foot for `sec` on the game clock, and its hit (Target.Struck) lands as it arrives
   *  (src/core/fly.ts: the kits' one shared flight). */
  Fly: kind('fly', (sec: Seconds, ...hit: Act<'struck'>[]): FlyData => ({ a: 'fly', sec, hit: [...hit] })),
  /** Later on the scene's clock (skipped if the firing pizza is gone by then). */
  Later: kind('later', <M extends Moment = never>(sec: Seconds, ...acts: Acts<M>): Act<M> => ({ a: 'later', sec, acts: [...acts] })),
  /** An aura's: what it does to a foot on a frame it doesn't hold for (Chicken Pesto lets its count go). */
  Otherwise: kind('otherwise', <M extends Moment = never>(...acts: Acts<M>): Act<M> => ({ a: 'otherwise', acts: [...acts] })),
} as const;
/** An action maker (Action.Slow…), as Look.For names one. */
export type ActionMaker = (typeof Action)[keyof typeof Action];

export { Flight };

/** One firing: who fired (the pizza, or the table's pizzas for a table-wide perk), at what strength, at what. */
export interface Fire {
  perk: string;
  ev: AnyEvent;
  foot: Foot | null;
  /** The pizza that fired (per-pizza perks), or null for a table-wide one. */
  pizza: Pizza | null;
  /** The pizzas granting it (table-wide perks: every one, read when it's used; per-pizza: just it). */
  readonly pizzas: Pizza[];
  /** Its strength, read when it's used (a delayed action reads it then, as the old code did). */
  k(): number;
}

/** The game's side of an action. */
export interface ActionHost {
  tips(n: number, at: AtData, fire: Fire): void;
  reroll(): void;
  heal(p: Pizza, n: number): void;
  table(): Pizza[];
  neighbours(p: Pizza): Pizza[];
  meter(add: number): void;
  crust(n: number): void;
  damage(): number;
  wave(): number;
  boost(): number;
  /** The strength beyond plain or enhanced (status.ts `beyond`) of the strongest of these pizzas: 1 for none. */
  beyond(pizzas: readonly Pizza[]): number;
  later(ms: number, fn: () => void): void;
  summon(ally: AllyId, fire: Fire): void;
  /** A look the view plays for an action that ran (the item's look for its kind). */
  show(look: string, fire: Fire): void;
  /** A one-off: false when it didn't happen (a counted trigger then keeps its count). */
  custom(id: string, fire: Fire, n?: CustomNums): boolean | void;
  /** Tuna & Sweetcorn's tips for a wave (src/data/perkWave.ts). */
  tunaTips(wave: number, enhanced: boolean): number;
  /** A Legendary's hit: m × your smack damage × the heat's Legendary scale (legendDmg). */
  legendDmg(m: number): number;
  /** Deal a hit to a foot (Action.Damage), filed under the firing perk. */
  hurt(f: Foot, amount: number, o: { knock?: number; push?: number; source?: DamageSourceId }, fire: Fire): void;
  /** The peel's runner (the scene's ability vocabulary: targets picked from the field, throws, marks, chains): it
   *  takes a trigger's actions whole. Only the peel's bus has it; without it each action runs here (runAction). */
  actions?(list: readonly ActionData[], fire: Fire): void;
  /** The look an item gives an action kind (its `look`, src/effects/looks.ts), for the perk runner's view. */
  lookFor?(kind: ActionKindId): string | undefined;
  /** The game clock's time in seconds (a pizza's mark: Action.Mark). */
  now?(): number;
  /** The feet on the field, and the conditions' view of a moment (Action.Area). */
  feet?(): Foot[];
  cond?(ev: AnyEvent): CondCtx;
}

const enhancedOf = (fire: Fire) => !!fire.pizza?.enhanced;

/** A status action as the statuses' own data (src/effects/status.ts: how each stacks, who's immune). */
function statusOf(a: Extract<ActionData, { a: 'burn' | 'slow' | 'stun' | 'freeze' | 'stone' }>): StatusData {
  switch (a.a) {
    case 'burn':
      return { s: 'burn', sec: a.sec, dps: a.dps };
    case 'slow':
      return { s: 'slow', sec: a.sec, pct: a.pct, scaled: !a.fixed, stack: a.stack ?? SlowStack.Refresh };
    case 'stun':
      return { s: 'stun', sec: a.sec };
    case 'freeze':
      return { s: 'freeze', sec: a.sec };
    case 'stone':
      return { s: 'stone', sec: a.sec };
  }
}

/** The perk runner's foot: the moment's own (the only target it knows: a field-picked one is the peel runner's). */
function momentFoot(at: FootTargetData, fire: Fire): Foot | null {
  if (at.to !== 'hit' || at.r) {
    if (import.meta.env?.DEV) console.error(`[effects] ${fire.perk}: the perks' runner only works on the moment's own foot (got ${at.to})`);
    return null;
  }
  return fire.foot;
}

/** Run a trigger's actions: the peel's runner takes them whole; otherwise one by one here, each followed by the look
 *  its item gives its kind (an area's look as it opens). False when one didn't happen (only a one-off can say so). */
export function runActions(list: readonly ActionData[], host: ActionHost, fire: Fire): boolean {
  if (host.actions) {
    // (a delay stays the bus's: the rest is the runner's, whole)
    let i = 0;
    while (i < list.length) {
      if (list[i].a === 'later') {
        const l = list[i] as Extract<ActionData, { a: 'later' }>;
        const p = fire.pizza;
        host.later(Math.round(l.sec * 1000), () => {
          if (p?.dead) return;
          runActions(l.acts, host, fire);
        });
        i++;
        continue;
      }
      let j = i;
      while (j < list.length && list[j].a !== 'later') j++;
      host.actions(list.slice(i, j), fire);
      i = j;
    }
    return true;
  }
  let ok = true;
  for (const a of list) ok = runAction(a, host, fire) && ok;
  return ok;
}

/** Run one action on the perks' runner: false when it didn't happen (only a one-off can say so). */
export function runAction(a: ActionData, host: ActionHost, fire: Fire): boolean {
  const look = host.lookFor?.(a.a);
  // (an area's look opens it; every other kind's plays once it's done)
  if (look && a.a === 'area') host.show(look, fire);
  const ok = runOne(a, host, fire);
  if (look && a.a !== 'area') host.show(look, fire);
  return ok;
}

function runOne(a: ActionData, host: ActionHost, fire: Fire): boolean {
  switch (a.a) {
    case 'tips': {
      const ev = fire.ev;
      const p = a.pay;
      const n =
        p.p === 'fixed'
          ? Math.round(p.n * fire.k())
          : p.p === 'kill'
            ? Math.max(p.min, ('coins' in ev ? ev.coins : 0) * p.m)
            : p.p === 'earned'
              ? Math.round(('earned' in ev ? ev.earned : 0) * p.share * fire.k())
              : Math.round(fire.pizzas.reduce((t, q) => t + host.tunaTips('wave' in ev ? ev.wave : host.wave(), q.enhanced) * host.beyond([q]), 0));
      host.tips(n, a.at, fire);
      return true;
    }
    case 'reroll':
      host.reroll();
      return true;
    case 'heal': {
      const n = a.n;
      if (a.to.to === 'everyPizza') for (const q of host.table()) host.heal(q, n);
      else if (a.to.to === 'neighbours' && fire.pizza) for (const q of host.neighbours(fire.pizza)) host.heal(q, n);
      return true;
    }
    case 'meter':
      host.meter(a.add * fire.k());
      return true;
    case 'crust':
      host.crust(a.n);
      return true;
    case 'burn':
    case 'slow':
    case 'stun':
    case 'freeze':
    case 'stone': {
      const f = momentFoot(a.at, fire);
      if (!f) return false;
      return applyStatus(statusOf(a), f, { k: fire.k(), x: host.beyond(fire.pizza ? [fire.pizza] : fire.pizzas), enhanced: enhancedOf(fire), damage: host.damage() });
    }
    case 'summon':
      host.summon(a.ally, fire);
      return true;
    case 'announce':
      return true;
    // (an aura runs these itself, on the frames it doesn't hold)
    case 'otherwise':
      return true;
    case 'custom':
      return host.custom(a.id, fire, a.n) !== false;
    case 'knock': {
      const f = momentFoot(a.at, fire);
      if (!f) return false;
      f.knock(a.n);
      return true;
    }
    case 'area': {
      const feet = host.feet?.() ?? [];
      const cc = host.cond?.(fire.ev);
      if (!cc) return false;
      const ev = fire.ev;
      // (a column is centred on the moment's foot, or where the moment was)
      const cx = fire.foot?.cx || ('x' in ev ? ev.x : 0);
      for (const f of feet) {
        if (!holdsCond(a.area.of, cc, f)) continue;
        if (a.area.at === 'column' && Math.abs(f.cx - cx) > a.area.half) continue;
        const each: Fire = { perk: fire.perk, ev, foot: f, pizza: fire.pizza, pizzas: fire.pizzas, k: fire.k };
        for (const x of a.acts) runAction(x, host, each);
      }
      return true;
    }
    case 'damage': {
      const f = momentFoot(a.at, fire);
      if (!f || !f.alive) return false;
      const m = a.hit.h === 'plain' ? a.hit.m : a.hit.m * fire.k();
      host.hurt(f, a.hit.h === 'legend' ? host.legendDmg(m) : m * host.damage(), { knock: a.knock, push: a.push, source: a.source }, fire);
      return true;
    }
    case 'later': {
      const p = fire.pizza;
      host.later(Math.round(a.sec * 1000), () => {
        if (p?.dead) return;
        runActions(a.acts, host, fire);
      });
      return true;
    }
    case 'mark': {
      // (a pizza's mark is held, kept apart from the peel's: holdMark; its extra grows with the strength, as a proc's
      // mark grows with its level)
      const f = momentFoot(a.at, fire);
      if (!f || !f.alive || !host.now) return false;
      holdMark(f, 1 + (a.mult - 1) * fire.k(), a.sec, host.now());
      return true;
    }
    // (the peel's runner's own: never declared on a pizza)
    case 'chain':
    case 'execute':
    case 'shield':
    case 'freshen':
    case 'throw':
    case 'move':
      if (import.meta.env?.DEV) console.error(`[effects] ${fire.perk}: ${a.a} is the peel's runner's (src/core/peel.ts Peel.run)`);
      return false;
    // (the kits' own: their props fly it, src/core/fly.ts)
    case 'fly':
      if (import.meta.env?.DEV) console.error(`[effects] ${fire.perk}: Action.Fly is a kit's (src/core/fly.ts)`);
      return false;
  }
}

/** An action's tags, for searches ("which items freeze feet?"). */
export function actionTags(a: ActionData): TagId[] {
  switch (a.a) {
    case 'burn':
    case 'slow':
    case 'stun':
    case 'freeze':
    case 'stone':
      return [Tag.Status(a.a)];
    case 'later':
    case 'otherwise':
      return a.acts.flatMap(actionTags);
    case 'announce':
      return [];
    case 'custom':
      return [Tag.Custom(a.id)];
    case 'summon':
      return [Tag.Summons, Tag.Ally(a.ally)];
    case 'area':
      return [Tag.Action('area'), ...condTags(a.area.of), ...a.acts.flatMap(actionTags)];
    case 'throw':
      return [Tag.Action('throw'), ...(a.on ?? []).flatMap(actionTags)];
    case 'fly':
      return [Tag.Action('fly'), ...a.hit.flatMap(actionTags)];
    default:
      return [Tag.Action(a.a)];
  }
}

/** A status's or a timed action's seconds, plain or enhanced. */
export const secOf = (s: MaybeEnh<Seconds>, enhanced = false): number => pickEnh(s, enhanced);
