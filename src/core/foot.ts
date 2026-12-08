// A foot's state and rules: where it is, its state machine, health, statuses, lane,
// guard and brain data, and how it moves each step. No Phaser and no DOM: the picture is src/game/view/FootView.ts,
// told what happens through FootLook, and src/game/Foot.ts holds the two together for the scene and the kits.

import { BASE_DESCEND, GUARD_FETCH, HOVER_Y } from '../config';
import type { FootType } from '../data/feet';
import { footTraits, traitNums } from '../data/footTraits';
import { Trait, type TraitId, type TraitNums } from '../effects/trait';
import type { GameClock } from './clock';
import type { PizzaState } from './pizza';
import { rng } from './rng';
import { styleFor } from '../art/style/registry';
import { CX } from '../art/feetCommon';

/** Where a foot is in its stomp: coming in, hovering, diving, stomping, lifting off, dying or gone. */
export type FootMode = 'enter' | 'hover' | 'descend' | 'stomp' | 'lift' | 'dying' | 'gone';

/** What the game hears from a foot (the scene's rules: src/scenes/GameScene.ts). `F` is the foot the hooks are given
 *  (src/game/Foot.ts: the state with its picture), `P` the pizza. */
export interface FootHooksOf<F, P> {
  onStomp(foot: F): void;
  pickTarget(foot: F): P | null;
  onEscape(foot: F): void;
  /** Ability callouts so the scene can show text/sound. */
  onTrait?(foot: F, trait: 'switch' | 'clumsy' | 'hop' | 'surface' | 'reveal' | 'guardDown' | 'guardBreak' | 'guardRearm'): void;
  /** Called every frame while alive (medic heals, magnet pull, roll targeting). */
  onTick?(foot: F, dt: number): void;
  /** Lane offset (px from pizza centre) if this foot may start its dive now, or null if the pizza's lanes are full. */
  canDescend?(foot: F): number | null;
  /** Move this foot to a free lane over a different pizza (switch, hop, teleport). Returns the new pizza, or null if none is free. */
  relane?(foot: F): P | null;
}

/** The foot's size for its hit shape and heights (world px at scale 1): the drawn foot's metrics (src/game/assets.ts
 *  FootMeta has them). */
export interface FootShape {
  readonly footHeight: number;
  readonly halfWidth: number;
  readonly legWidth: number;
}

/** A guard foot's shield piece's picture (src/game/guardShield.ts): its face's and underside's textures, and their
 *  pixels per design px (the picture's scale is the snap's divided by it). */
export interface GuardPic {
  key: string;
  back: string;
  px: number;
}

/** A guard foot's shield piece as it leaves the foot whole: where it is and its size (data: where it rests on the foot,
 *  never where the drawn rig holds it this frame, so a seed flings it from the same place with a view or without
 *  one), and its picture. Handed to the foot's own throw (FootState.guardCatch). */
export interface GuardSnap extends GuardPic {
  x: number;
  y: number;
  scale: number;
  rot: number;
  /** Its face's and underside's widths in design px (a thrown tray's hit shape is as wide as the face showing). */
  kw: number;
  bw: number;
}

/** The shield texture's padding round its style's box (design px: src/game/guardShield.ts PAD). */
export const SHIELD_PAD = 12;

/** Where a guard foot's shield rests on it, from its style's box at the foot's scale (null: no shield piece), and
 *  whether it's a silver tray (knocked off whole instead of shattering). */
export function guardRest(f: FootState): (Omit<GuardSnap, keyof GuardPic> & { silver: boolean }) | null {
  const def = styleFor(f.type.id)?.shield;
  if (!def) return null;
  const w = def.box.w + 2 * SHIELD_PAD;
  return { x: f.x + (def.box.x + def.box.w / 2 - CX) * f.scale, y: f.y + (def.box.y + def.box.h / 2 - f.shape.footHeight) * f.scale, scale: f.scale, rot: 0, kw: w, bw: w, silver: def.material === 'silver' };
}

/** The shield's snap: its rest and its picture (none with no view). */
function guardSnap(f: FootState, pic: GuardPic | null | undefined): GuardSnap | null {
  const rest = guardRest(f);
  if (!rest) return null;
  const { silver: _silver, ...at } = rest;
  return { ...at, key: pic?.key ?? '', back: pic?.back ?? '', px: pic?.px ?? 1 };
}

/** The shield's picture and badge (src/game/guardShield.ts), as the rules see it: told what happens to the shield. */
export interface GuardLook {
  update(dt: number): void;
  blocked(left: number, quiet?: boolean, steps?: number): void;
  chipped(): void;
  /** Automatic damage glanced off the raised shield: true if it showed (a ting and a shiver, throttled). */
  deflected(): boolean;
  /** It's broken: its pieces burst off, or (a silver tray) it's knocked off whole: its picture, for the foot's own
   *  throw (guardCatch) or to spin away (flyOff). */
  broke(): GuardPic | null;
  /** A tray knocked off whole with nothing to catch it: it spins up and away. */
  flyOff(snap: GuardSnap): void;
  /** The shield leaves the foot whole (guardAway): its picture. */
  away(): GuardPic | null;
  /** A new shield is handed over from (x, y) on screen (guardRestore), or just raised. */
  receive(from?: { x: number; y: number; k?: number }): void;
  /** A raging foot rears back with its shield (gods.ts), then throws it: where it leaves from, or null. */
  windup(): void;
  throwOff(): GuardPic | null;
  /** Done with shields: the badge says RAGE. */
  rage(): void;
  /** Hide its leg badge while another one stands in (a friendly zombie's: src/core/outbreak.ts). */
  setBadgeVisible(v: boolean): void;
  destroy(): void;
}

/** What the picture is told as the rules run (src/game/view/FootView.ts). Nothing here changes the state. */
export interface FootLook {
  /** A step begins: the picture's own timers (a hit's flash, its wobble). */
  stepped(dt: number): void;
  /** Draw it where the state is (the end of every step it's alive for). */
  draw(dt: number): void;
  /** A Mime's visibility (seen: it's committed to a stomp, revealed or lifting off). */
  invisible(seen: boolean): void;
  /** Gym Bro bulked up a step. */
  bulked(): void;
  /** A phasing foot's fade (on its cycle). */
  phasing(phased: boolean): void;
  /** Sandy, buried or out. */
  buried(on: boolean): void;
  /** A stun wearing off by `dt`. */
  stunTicked(dt: number): void;
  stunned(frozen: boolean): void;
  stunEnded(): void;
  /** A knock back while it dives. */
  knocked(): void;
  /** A blink to another lane: the picture's alpha now (1 → 0 → 1). */
  blinked(alpha: number): void;
  /** It's down: the yank off the table begins (its timing is the state's: FootState.anim). */
  died(boss: boolean): void;
  /** It runs away (golden feet). */
  escaped(): void;
  /** The yank's progress (anim.squash, anim.rise) or the escape's (anim.rise). */
  leaving(): void;
  revived(): void;
  /** Held as a friendly zombie: fully there. */
  heldAsZombie(): void;
  /** It's going for good: its live art lets go (before the shield's badge goes). */
  releasing(): void;
  destroyed(): void;
}

/** Feet are drawn a touch larger than their texture so they read clearly against the busy backdrops (their hit
 *  shape and heights grow with it: the scale every foot is made with). */
export const FOOT_DISPLAY = 1.12;

/** Where feet wait while every foot is pulled back to the top (a boss set-piece). */
const PINNED_Y = 150;
/** Where a foot with no free lane waits, off the top of the screen. */
const HELD_Y = -260;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export class FootState {
  readonly type: FootType;
  /** The hit shape's size (the drawn foot's metrics). */
  readonly shape: FootShape;
  /** The game clock (looked up when it's needed: the scene binds a new one each run). */
  protected readonly clock: () => GameClock;
  /** The picture, told what happens (null: no picture, as in the Node sim). */
  look: FootLook | null = null;
  // (typed loosely: the scene's hooks take the foot with its picture, src/game/Foot.ts)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected hooks: FootHooksOf<any, any>;
  protected readonly baseScale: number;
  /** Size multiplier on top of the type's scale (King Honk's shuffle shrinks his shoes so three fit). */
  sizeMul = 1;
  get scale(): number {
    return this.baseScale * this.sizeMul;
  }
  /** The scale its body is hit and takes room at (its hit area, the lanes it fills): its scale, unless its type keeps
   *  its hit shapes at another size than it's drawn (FootType.hitScale). */
  get hitScale(): number {
    return this.type.hitScale ? (this.scale * this.type.hitScale) / this.type.scale : this.scale;
  }
  /** Overrides where this foot hovers (contact y) before diving; null = the usual HOVER_Y. */
  hoverY: number | null = null;

  hp: number;
  maxHp: number;
  armor: number;
  speedMul: number;
  elite: boolean;
  state: FootMode = 'enter';
  target: PizzaState | null = null;
  x: number;
  y: number;
  vy = 0;
  stateT = 0;
  age = 0;
  hoverTime = 1;
  /** Seconds of burn left (an insulated foot never catches: the setter keeps it at 0). */
  get burnT(): number {
    return this.burnLeft;
  }
  set burnT(v: number) {
    this.burnLeft = v > 0 && this.insulated ? 0 : v;
  }
  private burnLeft = 0;
  burnDps = 0;
  burnAcc = 0;
  /** The current burn came from a peel ability (its kills don't charge the meter). */
  burnFromAbility = false;
  /** Seconds of slow left (an insulated foot never slows: the setter keeps it at 0). */
  get slowT(): number {
    return this.slowLeft;
  }
  set slowT(v: number) {
    this.slowLeft = v > 0 && this.insulated ? 0 : v;
  }
  private slowLeft = 0;
  slowPct = 0;
  stunT = 0;
  frozen = false;
  phased = false;
  feinted = false;
  reviveUsed = false;
  stink = 0;
  trapped = false;
  hitOnce = false;
  lastHitBy = 0;
  /** Seconds before a regrowing foot starts to heal again after a hit (combat sets it on damage: 2 s). */
  regenHold = 0;
  /** A fight's own stomp damage for this foot (a heat's softer stomp), in place of its type's; null: its type's. */
  stompDmg: number | null = null;
  golden = false; // converted by Golden Touch
  slowAbove = 0;
  /** Speed boost from a nearby Jingle Toes (0..1). */
  cheer = 0;
  /** Horizontal lane offset from the target pizza's centre while diving. */
  slot = 0;
  /** A fixed screen x to hover over instead of the target pizza (King Honk's shuffle keeps each shoe in its own lane). */
  laneX: number | null = null;
  /** Unused by lanes (kept for queued boss stand-ins): waits higher up. */
  waiting = false;
  /** First lane this foot holds (index into the table's lanes), -1 = none. Set by the scene. */
  laneSide = -1;
  /** How many lanes it holds (wide feet take two). */
  laneRow = 1;
  /** The table layout its lane was picked for (the scene re-places it when the table changes). */
  laneKey = '';
  /** No free lane: waits off the top of the screen until one opens. */
  held = false;
  /** Pulled back to the top and paused (a boss set-piece is playing). */
  pinned = false;
  /** Hover time multiplier (the heat's crowd setting). */
  hoverMul = 1;
  /** Seconds actually on screen (not held or pinned). */
  fleeAge = 0;
  /** A twin that shares this foot's health: damage to this foot goes to `link` instead. */
  link: FootState | null = null;
  glossy: boolean;
  wool: number;
  parryReady = true;
  enraged = false;
  private switched = false;
  private stompedTwice = false;
  private phaseT = rng.play() * 2;
  private burstT = 0;
  private zigBase = 0;
  /** A guard foot with a rhythm (Spartan Sandals): its shield is down for this much longer (on its beat, or just
   * after a stomp). */
  guardOpen = 0;
  /** The rhythm: counts up to the next drop while hovering or diving. */
  guardT = 0;
  guardNext = 1;
  /** The shield is about to drop (it trembles and its rim glows): set guardWarn seconds before each drop. */
  guardWarned = false;
  /** Blocked smacks the shield can still take (guardMax at full strength: GameScene sets both from the heat). */
  guardHp = 6;
  guardMax = 6;
  /** Its shield shattered: unguarded until it re-arms. */
  guardBroken = false;
  /** Damage soaked by the raised shield, towards knocking its next step off (GameScene: guardChip). */
  guardChipAcc = 0;
  /** Its step's worth when it last soaked some (for the badge's filling step). */
  guardChipStep = 1;
  /** Done with shields for good (a raging Spartan threw its shield away): no rhythm, no new one. */
  guardDone = false;
  /** Seconds since the shield broke, and how long until a new one is raised (whatever happens meanwhile). */
  guardIdle = 0;
  guardRearmAfter = 9;
  /** The new shield is being fetched (seconds into it, the last GUARD_FETCH of the wait): still unguarded. */
  guardFetchT = -1;
  /** No re-arm timer: once it's gone, a new shield comes only when a fight hands one over (guardRestore: the Head
   * Waiter's tray, brought by a delivery waiter). */
  guardManual = false;
  /** A new shield on its way to a manual guard (0…1 of the way, for the badge's ring), or -1. */
  guardIncoming = -1;
  /** The shield left the foot whole (thrown: guardAway), not smashed or knocked off (the badge says so). */
  guardThrown = false;
  /** Takes a silver tray knocked off whole (its texture and where it is on screen) for the foot's own throw (Waiter
   * Walt's fling, the Head Waiter's toss). Without one it just flies off. */
  guardCatch: ((snap: GuardSnap) => void) | null = null;
  /** The shield's moving piece and leg badge (src/game/guardShield.ts): the picture's, told what the shield does. */
  guardFx: GuardLook | null = null;
  /** Gym Bro: armour gained while unhit. */
  bulk = 0;
  private bulkT = 0;
  private hopped = false;
  /** Sandy: buried (untouchable) while hovering. */
  buried = false;
  /** Off the field for its fight (Cerberus waiting while his heads fight, the Jokester in his box, the Ultoe's host
   *  gone): its picture is hidden, and the lanes don't count where it is. */
  hidden = false;
  /** Seconds the foot stays visible after being revealed (Mime). */
  revealT = 0;
  /** Tips stolen by a Thief, returned when it is smacked down. */
  stolen = 0;
  /** Greek perk: traits switched off for a few seconds. */
  disarmT = 0;
  /** Boss phase (1-based). */
  phase = 1;
  /** Extra state for boss brains. */
  brain: Record<string, number | boolean> = {};
  /** Damage-taken multiplier (overheat windows, marks). */
  vuln = 1;
  /** Hard invulnerability (stone form, decoys handled by brains). */
  shielded = false;
  /** A boss brain is moving this foot by hand: skip its own movement AI. */
  puppet = false;
  /** A zombie foot (the Zombie Loafer's bite, or the zombie peels' own): defeating one counts towards its zombie peel. */
  zombified = false;
  /** A friendly zombie the zombie peels made (src/core/outbreak.ts): it holds still, takes no damage and can't be
   * smacked or targeted until it bursts. */
  zombieHold = false;
  /** The share of its health it gets back up with (the revive trait: half; a Zombie Loafer's zombie by heat). */
  reviveFrac = 0.5;
  /** Speed multiplier from boss roars, avalanches and enrages. */
  hurry = 1;
  /** A rare shiny: unlocks its shiny peel when defeated. */
  shiny = false;
  /** Peel-ability mark: takes markMult damage until markUntil (scene time). */
  markUntil = 0;
  markMult = 1;
  /** A pizza's mark (Midnight Slice's, held while its aura holds): heldMark damage until heldUntil (scene time). The
   *  foot takes the stronger of the two marks (markOf, src/effects/status.ts). */
  heldUntil = 0;
  heldMark = 1;
  /** The state's own motions on the game clock that the picture follows: a blink's fade (1 → 0 → 1) and the yank off
   *  the table as it dies or escapes (stage 1: squash 0 → 1, and back for a foot; stage 2: rise 0 → 1). Killing the picture's tweens
   *  stops these too (the view aliases them to its root: core/clock.ts aliasTweens), as when they were its own. */
  readonly anim = { blink: 1, squash: 0, rise: 0, stage: 0 };

  constructor(type: FootType, x: number, opts: { hpMult: number; speedMult: number; elite: boolean; hooks: FootHooksOf<unknown, unknown>; displayScale: number; shape: FootShape; clock: () => GameClock }) {
    this.type = type;
    this.shape = opts.shape;
    this.clock = opts.clock;
    this.hooks = opts.hooks;
    this.elite = opts.elite;
    this.baseScale = type.scale * opts.displayScale * (opts.elite ? 1.08 : 1);
    this.maxHp = Math.round(type.hp * opts.hpMult * (opts.elite ? 1.8 : 1));
    this.hp = this.maxHp;
    this.armor = type.armor + (opts.elite ? 1 : 0);
    this.speedMul = opts.speedMult;
    this.x = x;
    this.y = -80;
    this.glossy = this.native(Trait.Glossy);
    // (a pair with a shield beat doesn't march in lockstep)
    if (type.guard) this.guardT = rng.play() * type.guard.up[0];
    this.wool = this.native(Trait.Woolly) ? this.trait(Trait.Woolly).soak : 0;
    this.hoverTime = this.freshHoverTime(this.native(Trait.Flee) ? this.trait(Trait.Flee).hover : 0.7 + rng.play() * 0.7);
  }

  /** Has it the trait now: its type's (src/data/footTraits.ts) or one a fight gave it, and not while it's disarmed. */
  has(t: TraitId): boolean {
    if (this.disarmT > 0) return false;
    return footTraits(this.type).has(t) || this.extraTraits.has(t);
  }

  /** Has its type the trait (as declared, disarmed or not)? */
  native(t: TraitId): boolean {
    return footTraits(this.type).has(t);
  }

  /** A trait's numbers, as its type declares them (src/data/footTraits.ts). */
  trait<T extends TraitId>(t: T): TraitNums[T] {
    return (footTraits(this.type).get(t)?.n as TraitNums[T] | undefined) ?? traitNums(t);
  }

  /** Traits a fight has given it on top of its type's (a zombie foot gets back up once). */
  readonly extraTraits = new Set<TraitId>();

  /** Insulated boots (the delivery waiter's): no burns, freezes, slows or lightning. */
  get insulated(): boolean {
    return this.type ? this.native(Trait.Insulated) : false;
  }

  get isBossLike(): boolean {
    return !!this.type.boss || !!this.type.mini;
  }

  private freshHoverTime(base: number): number {
    if (this.has(Trait.Rush)) return this.trait(Trait.Rush).hover * this.hoverMul;
    return (base / Math.max(0.7, this.type.speed)) * this.hoverMul;
  }

  /** Set the heat's hover multiplier and re-roll the first hover with it. */
  setHoverMul(m: number): void {
    this.hoverMul = m;
    this.hoverTime = this.freshHoverTime(this.native(Trait.Flee) ? this.trait(Trait.Flee).hover : 0.7 + rng.play() * 0.7);
  }

  get alive(): boolean {
    return this.state !== 'dying' && this.state !== 'gone';
  }

  get hittable(): boolean {
    return this.alive && !this.phased && !this.buried && this.y > -20 && !this.zombieHold;
  }

  get stompY(): number {
    return this.target ? this.target.surfaceY + 4 : 880;
  }

  /** Distance from point to this foot's body (foot + lower leg), in world px. */
  distanceTo(px: number, py: number): number {
    const s = this.hitScale;
    const hw = this.shape.halfWidth * s * 0.92;
    const fh = this.shape.footHeight * s;
    const top = this.y - fh;
    const dxFoot = Math.max(0, Math.abs(px - this.x) - hw);
    const dyFoot = Math.max(0, top - py, py - this.y);
    const dFoot = Math.hypot(dxFoot, dyFoot);
    const lw = this.shape.legWidth * s * 0.45;
    const legTop = top - 320;
    const dxLeg = Math.max(0, Math.abs(px - this.x) - lw);
    const dyLeg = Math.max(0, legTop - py, py - top);
    return Math.min(dFoot, Math.hypot(dxLeg, dyLeg));
  }

  /** Centre of the foot body (for effects). */
  get cx(): number {
    return this.x;
  }

  get cy(): number {
    return this.y - this.shape.footHeight * this.scale * 0.45;
  }

  /** Where it hovers: its own or the usual height, but a boss (big, often hovering high) always low enough that the
   *  whole foot shows below the top of the screen. */
  hoverAt(): number {
    const hy = this.hoverY ?? HOVER_Y;
    return this.isBossLike ? Math.max(hy, this.showAllY()) : hy;
  }

  /** Low enough that the whole foot shows below the top of the screen, but never lower than the Immortal Brute
   *  needs (520 px tall): the biggest bosses (up to ~750 px) would otherwise hover over the pizzas, so they stay
   *  partly cut off. (At its hit scale: a foot drawn smaller than it is hit hovers where its fight was tuned.) */
  showAllY(): number {
    return Math.min(this.shape.footHeight * this.hitScale, 520) + 24;
  }

  /** The guard shield: up until it's smashed (Spartan Sandals alone lower and raise theirs on a rhythm: FootType.guard).
   * Once broken, a fixed timer from the break (whatever happens meanwhile) brings a new one at full strength; the
   * foot reaches back for it in its last GUARD_FETCH seconds. */
  private guardTick(dt: number): void {
    if (this.guardDone) return;
    if (this.guardBroken) {
      this.guardIdle += dt;
      // (a manual guard waits for its fight to hand it a new one)
      if (this.guardManual) return;
      if (this.guardFetchT < 0 && this.guardIdle >= this.guardRearmAfter - GUARD_FETCH) this.guardFetchT = 0;
      else if (this.guardFetchT >= 0) this.guardFetchT += dt;
      if (this.guardIdle >= this.guardRearmAfter) this.guardRearm();
      return;
    }
    const g = this.type.guard;
    if (!g) return;
    if (!this.has(Trait.Guard) || this.guardOpen > 0 || (this.state !== 'hover' && this.state !== 'descend')) return;
    this.guardT += dt;
    if (!this.guardWarned && this.guardT >= this.guardNext - this.guardWarnTime) this.guardWarned = true;
    if (this.guardT >= this.guardNext) {
      this.guardT = 0;
      this.guardNext = g.up[0] + rng.play() * (g.up[1] - g.up[0]);
      this.guardWarned = false;
      this.guardOpen = g.down;
      this.hooks.onTrait?.(this, 'guardDown');
    }
  }

  /** Seconds of warning before each drop. */
  get guardWarnTime(): number {
    return this.type.guard?.warn ?? 0.6;
  }

  /** The shield is up: a smack now is blocked (it cracks the shield). Down once it's broken (until a new one is
   * raised) and while the foot is disarmed; a foot with a rhythm (Spartan Sandals) also lowers it on its beat, after
   * a stomp and while stunned. */
  get guardUp(): boolean {
    return this.has(Trait.Guard) && this.alive && !this.guardBroken && !this.guardDone && this.guardOpen <= 0 && !(this.type.guard && this.stunT > 0);
  }

  /** Seconds until the next drop on its rhythm (while the shield is up). */
  get guardToDrop(): number {
    return Math.max(0, this.guardNext - this.guardT);
  }

  /** A smack landed while its shield was down: a foot with `react` (Spartan Sandals) slams it straight back up and
   * holds it for longer (one hit per opening). */
  guardReact(): void {
    const g = this.type.guard;
    if (!g?.react || this.guardOpen <= 0 || this.guardBroken || this.guardDone || !this.has(Trait.Guard) || this.stunT > 0 || !this.alive) return;
    this.guardOpen = 0;
    this.guardT = 0;
    this.guardNext = g.up[0] * g.react;
    this.guardWarned = false;
  }

  /** Damage soaked by the raised shield: every `step` of it knocks a step off, as a smack does, down to `floor` steps
   * left when one is given. Returns what's left over past the step that breaks it (it carries through to the foot), or
   * 0. */
  guardChip(amount: number, step: number, floor = 0): number {
    this.guardChipStep = Math.max(0.01, step);
    this.guardChipAcc += amount;
    this.guardFx?.chipped();
    // (with a floor it stops there: what fires by itself never takes the last step)
    if (floor > 0 && this.guardHp <= floor) this.guardChipAcc = Math.min(this.guardChipAcc, this.guardChipStep * 0.95);
    while (this.guardChipAcc >= this.guardChipStep && !this.guardBroken) {
      if (floor > 0 && this.guardHp <= floor) {
        this.guardChipAcc = this.guardChipStep * 0.95;
        break;
      }
      this.guardChipAcc -= this.guardChipStep;
      // (what's past the breaking step: guardBlock clears the accumulator)
      const left = this.guardChipAcc;
      if (this.guardBlock(true)) return left;
    }
    return 0;
  }

  /** A blow worth n steps (a Peel Slam, an ability): returns the steps left unused if it smashed the shield, or 0. */
  guardKnock(n: number): number {
    const before = this.guardHp;
    this.guardBlock(false, n);
    return Math.max(0, n - before);
  }

  /** A smack bounced off the raised shield (or a blow worth n steps; or automatic damage soaked a step's worth:
   * `quiet`): it cracks, and the last one it can take shatters it. True if it broke. */
  guardBlock(quiet = false, n = 1): boolean {
    this.guardHp = Math.max(0, this.guardHp - n);
    if (this.guardHp > 0) {
      this.guardFx?.blocked(this.guardHp, quiet, n);
      return false;
    }
    this.guardChipAcc = 0;
    this.guardBroken = true;
    this.guardThrown = false;
    this.guardIdle = 0;
    this.guardFetchT = -1;
    this.guardWarned = false;
    this.guardOpen = 0;
    const pic = this.guardFx?.broke();
    // a silver tray knocked off whole: into the foot's own throw (Waiter Walt's fling, the Head Waiter's toss), or it
    // spins away
    const snap = guardRest(this)?.silver ? guardSnap(this, pic) : null;
    if (snap) {
      if (this.guardCatch) this.guardCatch(snap);
      else this.guardFx?.flyOff(snap);
    }
    this.hooks.onTrait?.(this, 'guardBreak');
    return true;
  }

  /** The shield leaves the foot whole (the Head Waiter throws his tray): it's open as if the shield had gone, without a
   * break. Returns where the piece was and how it looked (for the throw), or null if it had none up. */
  guardAway(): GuardSnap | null {
    if (!this.has(Trait.Guard) || this.guardBroken || this.guardDone || !this.alive) return null;
    this.guardChipAcc = 0;
    this.guardBroken = true;
    this.guardThrown = true;
    this.guardIdle = 0;
    this.guardFetchT = -1;
    this.guardWarned = false;
    this.guardOpen = 0;
    return guardSnap(this, this.guardFx?.away());
  }

  /** A new shield handed over (a delivery waiter's tray): at full strength at once, swung into place from `from` (a
   * point on screen). */
  guardRestore(from?: { x: number; y: number; k?: number }): void {
    if (!this.guardBroken || this.guardDone || !this.alive) return;
    this.guardRearm();
    this.guardFx?.receive(from);
  }

  /** The new shield is raised: full strength, back on the usual rhythm. */
  private guardRearm(): void {
    this.guardBroken = false;
    this.guardThrown = false;
    this.guardIncoming = -1;
    this.guardFetchT = -1;
    this.guardIdle = 0;
    this.guardHp = this.guardMax;
    this.guardChipAcc = 0;
    this.guardOpen = 0;
    this.guardT = 0;
    this.guardWarned = false;
    const g = this.type.guard;
    if (g) this.guardNext = g.up[0] + rng.play() * (g.up[1] - g.up[0]);
    this.hooks.onTrait?.(this, 'guardRearm');
  }

  setState(s: FootMode): void {
    this.state = s;
    this.stateT = 0;
    if (s === 'descend') this.parryReady = true;
    if (s === 'lift') {
      this.switched = false;
      this.stompedTwice = false;
    }
  }

  /** One step of the world: statuses wear off, and it moves by its state machine. */
  update(dt: number, globalSlow: number): void {
    this.age += dt;
    this.stateT += dt;
    // statuses
    if (this.burnT > 0) this.burnT -= dt;
    if (this.slowT > 0) this.slowT -= dt;
    // (the picture's own timers: a hit's flash, its wobble)
    this.look?.stepped(dt);
    // a friendly zombie (src/core/outbreak.ts) is out of the fight until it bursts: none of its own abilities or
    // timers run, only its looks (the core's footTick keeps just the live layer going: src/core/passives.ts)
    if (this.zombieHold) {
      this.hooks.onTick?.(this, dt);
      this.look?.draw(dt);
      return;
    }
    if (this.disarmT > 0) this.disarmT -= dt;
    if (this.guardOpen > 0) this.guardOpen -= dt;
    if (this.native(Trait.Guard) && this.alive) this.guardTick(dt);
    if (this.revealT > 0) this.revealT -= dt;
    // Mime: invisible (only its shadow shows) until it commits to a stomp or gets smacked
    if (this.has(Trait.Invisible) && this.alive) this.look?.invisible(this.state === 'stomp' || this.revealT > 0 || this.state === 'lift');
    // Gym Bro: bulks up while nobody hits it
    if (this.has(Trait.Bulk) && this.alive) {
      const n = this.trait(Trait.Bulk);
      this.bulkT += dt;
      if (this.bulkT > n.every && this.bulk < n.most) {
        this.bulkT = 0;
        this.bulk++;
        this.armor++;
        this.look?.bulked();
      }
    }
    this.hooks.onTick?.(this, dt);
    if (this.native(Trait.Phase) && this.alive) {
      const n = this.trait(Trait.Phase);
      this.phaseT += dt;
      const cycle = this.type.boss ? n.bossCycle : n.cycle;
      const t = this.phaseT % cycle;
      this.phased = t > cycle - n.out && this.state !== 'stomp';
      this.look?.phasing(this.phased);
    }
    // time on screen (golden feet flee after 7 s of it, not counting time spent waiting for a lane)
    if (!this.held && !this.pinned) this.fleeAge += dt;
    if (this.puppet) {
      // a boss moved by hand still comes out of a stun
      if (this.stunT > 0) {
        this.stunT -= dt;
        this.look?.stunTicked(dt);
        if (this.stunT <= 0) this.endStun();
      }
      this.look?.draw(dt);
      return;
    }
    // no free lane: wait off the top of the screen
    if (this.held && this.alive) {
      this.y += (HELD_Y - this.y) * Math.min(1, dt * 4);
      if (this.state !== 'enter') this.setState('enter');
      this.look?.draw(dt);
      return;
    }
    // a boss set-piece: every foot backs off to the top of its lane and waits
    if (this.pinned && this.alive) {
      // stuns still wear off while pinned (a boss holding a lane can be frozen by a slam)
      if (this.stunT > 0) {
        this.stunT -= dt;
        this.look?.stunTicked(dt);
        if (this.stunT <= 0) this.endStun();
      }
      if (this.state !== 'hover') this.setState('hover');
      this.stateT = 0;
      this.vy = 0;
      // bosses holding a lane stay near their usual hover height, clear of the boss bar
      // …low enough that the whole foot shows, up to the ankle (a big boss held at the top used to be cut off)
      const py = Math.max(this.isBossLike ? this.hoverAt() - 40 : PINNED_Y, this.showAllY());
      this.y += (py - this.y) * Math.min(1, dt * 5);
      const px = this.laneX ?? (this.target && !this.target.dead ? this.target.x : this.x);
      this.x += (px - this.x) * Math.min(1, dt * 3);
      this.look?.draw(dt);
      return;
    }
    if (this.stunT > 0) {
      this.stunT -= dt;
      this.look?.stunTicked(dt);
      if (this.stunT <= 0) this.endStun();
      this.look?.draw(dt);
      return;
    }

    if (this.regenHold > 0) this.regenHold -= dt;
    // regrowing feet heal 4% a second, and only between smacks: any damage holds it for 2 s (combat's regenHold), so
    // steady smacking always wins, as their text says (healing through the smacks, a regrowing foot a knockback peel
    // kept off the table was never finished); a boss (the Kraken) heals only 1% (at 4% its regrowth outpaced a whole
    // Mild build and the fight could never end)
    if (this.has(Trait.Regen) && this.alive && this.hp < this.maxHp && this.regenHold <= 0) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * (this.isBossLike ? this.trait(Trait.Regen).boss : this.trait(Trait.Regen).rate) * dt);
    const slowF =
      (this.slowT > 0 && !this.native(Trait.ImmuneSlow) ? 1 - this.slowPct : 1) *
      globalSlow *
      (1 - (this.insulated ? 0 : this.slowAbove)) *
      (1 + this.cheer) *
      (this.enraged ? 1.5 : 1) *
      this.hurry;
    const speed = BASE_DESCEND * this.type.speed * this.speedMul * slowF;
    const target = this.target;

    switch (this.state) {
      case 'enter': {
        const hy = this.hoverAt();
        this.y += (hy - 20 - this.y) * Math.min(1, dt * 4);
        if (this.laneX !== null) this.x += (this.laneX - this.x) * Math.min(1, dt * 3);
        else if (target) this.x += (target.x + this.slot - this.x) * Math.min(1, dt * 3);
        if (this.y > hy - 40) this.setState('hover');
        break;
      }
      case 'hover': {
        if (this.has(Trait.Bury)) {
          const was = this.buried;
          this.buried = this.stateT < this.hoverTime * this.trait(Trait.Bury).until;
          this.look?.buried(this.buried);
          if (was && !this.buried) this.hooks.onTrait?.(this, 'surface');
        }
        if (!target || target.dead) {
          this.target = this.hooks.pickTarget(this);
          if (!this.target) break;
        }
        // each foot hovers in its own lane; a back-row foot waits higher up the same lane
        let hoverX = this.laneX ?? this.target!.x + this.slot;
        // bowling shoe: sways side to side in its lane before it dives
        if (this.has(Trait.Roll) && this.stateT < this.hoverTime) hoverX += Math.sin(this.age * 3.2) * this.trait(Trait.Roll).sway;
        this.x += (hoverX - this.x) * Math.min(1, dt * 3);
        const hy = this.hoverAt();
        this.y += ((this.waiting ? hy - 170 : hy) - this.y) * Math.min(1, dt * 3);
        // (a fight can keep it where it is for a moment: the Chimney Sweep brushing off, or waiting out his hop's tell)
        if (this.native(Trait.Teleport) && !this.brain.stayPut && this.stateT > this.hoverTime * this.trait(Trait.Teleport).after && rng.play() < dt * this.trait(Trait.Teleport).rate) {
          const from = this.target;
          const other = this.hooks.relane?.(this);
          if (other && other !== from) this.blinkTo(other);
        }
        // a boss holds its hover for a moment as a phase begins, so the phase's first move gets its chance
        if (this.stateT > this.hoverTime && !(Number(this.brain.holdHoverT ?? 0) > 0)) {
          this.buried = false;
          const lane = this.hooks.canDescend ? this.hooks.canDescend(this) : 0;
          if (lane !== null) {
            this.slot = lane;
            this.vy = speed * 0.5;
            this.setState('descend');
          }
        }
        if (this.native(Trait.Flee) && this.fleeAge > this.trait(Trait.Flee).after) this.escape();
        break;
      }
      case 'descend': {
        if (!target || target.dead) {
          this.target = this.hooks.pickTarget(this);
          if (!this.target) {
            this.vy = -300;
            this.setState('lift');
            break;
          }
        }
        const t = this.target!;
        // a laned shoe sharing a pizza dives on its own side of it, never on top of another
        const aimX = this.laneX !== null ? t.x + clamp(this.laneX - t.x, -t.radius * 0.8, t.radius * 0.8) : t.x + this.slot;
        // zig-zag weave
        if (this.native(Trait.Zigzag)) {
          const n = this.trait(Trait.Zigzag);
          this.zigBase += dt;
          const weave = aimX + Math.sin(this.zigBase * 3.2) * (this.slot ? n.laned : n.weave);
          // a laned shoe eases into its weave instead of snapping across from its hover spot
          this.x = this.laneX !== null ? this.x + (weave - this.x) * Math.min(1, dt * 6) : weave;
        } else {
          this.x += (aimX - this.x) * Math.min(1, dt * 2);
        }
        let want = speed;
        if (this.native(Trait.Burst)) {
          const n = this.trait(Trait.Burst);
          this.burstT += dt;
          const ph = this.burstT % n.cycle;
          want = ph < n.burst ? speed * n.fast : speed * n.coast;
        }
        const recover = this.native(Trait.Flutter) ? this.trait(Trait.Flutter).recover : this.native(Trait.Floaty) ? this.trait(Trait.Floaty).recover : 1000;
        if (this.vy < want) this.vy = Math.min(want, this.vy + recover * dt);
        else this.vy += (want - this.vy) * Math.min(1, dt * 4);
        this.y += this.vy * dt;
        if (this.y < 110) {
          this.y = 110;
          this.vy = Math.max(this.vy, 0);
        }
        // striker: switch pizzas once, mid-dive
        // (only into a free lane on another pizza, so it never lands on top of another foot)
        if (this.has(Trait.Switch) && !this.isBossLike && !this.switched && this.y > HOVER_Y + (this.stompY - HOVER_Y) * this.trait(Trait.Switch).at) {
          this.switched = true;
          if (this.hooks.relane?.(this)) this.hooks.onTrait?.(this, 'switch');
        }
        // pogo: bounces over to another pizza once, mid-dive
        if (this.has(Trait.Hop) && !this.hopped && this.y > HOVER_Y + (this.stompY - HOVER_Y) * this.trait(Trait.Hop).at) {
          this.hopped = true;
          if (this.hooks.relane?.(this)) {
            this.vy = -420;
            this.hooks.onTrait?.(this, 'hop');
          }
        }
        // astronaut: floats back up partway through every dive
        if (this.has(Trait.Antigrav) && this.y > HOVER_Y + (this.stompY - HOVER_Y) * this.trait(Trait.Antigrav).at && rng.play() < dt * this.trait(Trait.Antigrav).rate) {
          this.vy = -260;
        }
        // clumsy: occasionally trips and stumbles back up on its own
        if (this.has(Trait.Clumsy) && this.vy > 0 && rng.play() < dt * this.trait(Trait.Clumsy).rate) {
          this.vy = -380;
          this.hooks.onTrait?.(this, 'clumsy');
        }
        // ballerina feint: fake out once at the halfway point
        if (this.native(Trait.Feint) && !this.feinted && this.y > (HOVER_Y + this.stompY) / 2) {
          this.feinted = true;
          this.vy = -520;
        }
        if (this.native(Trait.Flee) && this.fleeAge > this.trait(Trait.Flee).after) this.escape();
        if (this.y >= this.stompY) {
          this.y = this.stompY;
          this.vy = 0;
          this.setState('stomp');
          if (this.type.guard && this.has(Trait.Guard) && !this.guardBroken && !this.guardDone) {
            // (a foot with a shield rhythm lowers it for a moment after every stomp)
            if (this.guardOpen <= 0) this.hooks.onTrait?.(this, 'guardDown');
            this.guardOpen = Math.max(this.guardOpen, 1.2);
            this.guardT = 0;
            this.guardWarned = false;
          }
          this.hooks.onStomp(this);
        }
        break;
      }
      case 'stomp': {
        // dino: a second stomp before lifting off
        if (this.has(Trait.Double) && !this.stompedTwice && this.stateT > this.trait(Trait.Double).after) {
          this.stompedTwice = true;
          this.clock().tween({ targets: this, y: this.y - 60, duration: 90, yoyo: true, ease: 'Quad.Out' });
          this.clock().after(180, () => this.alive && this.state === 'stomp' && this.hooks.onStomp(this));
          this.stateT = 0.05;
        }
        if (this.stateT > 0.5) {
          this.vy = -560;
          this.setState('lift');
        }
        break;
      }
      case 'lift': {
        this.vy += 700 * dt;
        this.y += this.vy * dt;
        if (this.vy >= 0 || this.y <= HOVER_Y) {
          this.target = this.hooks.pickTarget(this);
          this.feinted = false;
          this.hopped = false;
          this.hoverTime = this.freshHoverTime(0.4 + rng.play() * 0.6);
          this.setState('hover');
        }
        break;
      }
      default:
        break;
    }
    this.look?.draw(dt);
  }

  /** Show the foot regardless of invisibility (Mime) for a moment. */
  reveal(sec: number): void {
    this.revealT = Math.max(this.revealT, sec);
  }

  /** Hold it as a friendly zombie (src/core/outbreak.ts), or let it go: held, it's fully there (a phasing or
   * invisible foot shows itself) and out of the fight. */
  holdAsZombie(on: boolean): void {
    this.zombieHold = on;
    if (!on) return;
    this.phased = false;
    this.vy = 0;
    this.look?.heldAsZombie();
  }

  /** Apply knockback (positive = upward impulse). */
  knock(power: number): void {
    if (this.state === 'stomp') {
      this.setState('lift');
      this.vy = -power * 1.2;
      return;
    }
    if (this.state !== 'descend' && this.state !== 'hover') return;
    let p = power;
    if (this.native(Trait.Heavy)) p *= this.trait(Trait.Heavy).knock;
    if (this.native(Trait.Floaty)) p *= this.trait(Trait.Floaty).knock;
    if (this.isBossLike) p *= 0.4;
    if (this.state === 'hover') {
      this.y -= p * 0.12;
      // its dive waits, but a buried foot's surfacing doesn't (Bury reads the same clock): knocked back each time he
      // came up, by a pizza cutter's orbit or any smack's knock, Sandcastle Sam stayed buried for good, unhittable
      // and never diving, and with his feet off the table for want of a lane his wave could never end
      const up = this.has(Trait.Bury) ? Math.min(this.stateT, this.hoverTime * this.trait(Trait.Bury).until) : 0;
      this.stateT = Math.max(up, Math.min(this.stateT, this.hoverTime * 0.5));
      return;
    }
    this.vy = Math.min(this.vy, 0) - p;
    this.look?.knocked();
  }

  dodge(): void {
    const dir = this.x < 960 ? 1 : -1;
    const dx = dir * (90 + rng.play() * 60);
    this.clock().tween({ targets: this, x: this.x + dx, duration: 180, ease: 'Quad.Out' });
  }

  stun(sec: number, frozen = false): void {
    if (!this.alive) return;
    // (insulated boots: frost slides off, the freeze never takes)
    if (frozen && this.insulated) return;
    this.stunT = Math.max(this.stunT, sec);
    this.frozen = frozen;
    this.look?.stunned(frozen);
  }

  private endStun(): void {
    this.frozen = false;
    this.look?.stunEnded();
  }

  private blinkTo(p: PizzaState): void {
    this.target = p;
    this.clock().tween({
      targets: this.anim,
      blink: { from: 1, to: 0 },
      duration: 120,
      yoyo: true,
      onUpdate: () => this.look?.blinked(this.anim.blink),
      onYoyo: () => {
        // reappear in the lane relane() just gave it, not on the pizza's centre (on top of the foot there)
        this.x = this.laneX ?? p.x + this.slot;
      },
    });
  }

  /** Its lane moved to another pizza with a free lane (the game's relane hook), or null. */
  relaneNow(): PizzaState | null {
    return (this.hooks.relane?.(this) as PizzaState | null | undefined) ?? null;
  }

  escape(): void {
    if (!this.alive) return;
    this.setState('dying');
    this.look?.escaped();
    this.guardFx?.destroy();
    this.guardFx = null;
    this.hooks.onEscape(this);
    this.anim.rise = 0;
    this.anim.stage = 2;
    this.clock().tween({ targets: this.anim, rise: 1, duration: 700, ease: 'Back.In', onUpdate: () => this.look?.leaving(), onComplete: () => this.destroy() });
  }

  revive(): void {
    this.reviveUsed = true;
    this.hp = Math.round(this.maxHp * this.reviveFrac);
    this.stun(1.4);
    this.look?.revived();
  }

  /** Down: it's yanked off the table (a comic squash, then up and away), and gone when that ends. */
  die(boss = false): void {
    this.setState('dying');
    this.look?.died(boss);
    // (the shield's badge goes; the shield itself leaves with the foot)
    this.guardFx?.destroy();
    this.guardFx = null;
    const a = this.anim;
    a.squash = 0;
    a.rise = 0;
    a.stage = 1;
    this.clock().tween({
      targets: a,
      squash: 1,
      duration: boss ? 500 : 90,
      yoyo: !boss,
      ease: 'Quad.Out',
      onUpdate: () => this.look?.leaving(),
      onComplete: () => {
        a.stage = 2;
        this.clock().tween({ targets: a, rise: 1, duration: boss ? 900 : 380, ease: 'Back.In', onUpdate: () => this.look?.leaving(), onComplete: () => this.destroy() });
      },
    });
  }

  /** Off the field for good (its picture goes too). */
  destroy(): void {
    this.state = 'gone';
    this.look?.releasing();
    this.guardFx?.destroy();
    this.guardFx = null;
    this.look?.destroyed();
  }
}
