// The hero kit's rules: what signature moves are built from, shared by the heroes
// (src/core/heroMoves.ts) and the gods (src/core/godMoves.ts), in the core (plain state, the game clock, no Phaser).
// What they look and sound like is their views': src/game/heroView.ts (the kit's own moments and the heroes') and
// src/game/godView.ts (the gods'), told through the strict Look interfaces here and in the move files.
//
// - HeroHost: the slice of the game a move may use (feet and pizzas as plain state, damage, tips, throws, the peel's
//   place, the game clock).
// - Transformations: a timed buff with a countdown bar under the meter, a start moment (shout, flash, sound) and an
//   end (puff, hiss). One runs at a time; the meter doesn't charge while it lasts.
// - Overlays: screen-level moments (darkness with a spotlight, tints, rain, scanlines) as plain state the view
//   draws, faded in and out, and cleared when the wave ends. None of them changes play: what a move's darkness or
//   storm does to the feet is the move's own rule (Night Falls slows the feet outside the spotlight).
// - Timed effects (`timed`, `volley`): a move's rules that run each frame or a beat apart, until they end or the
//   wave does.
// - The registries: MOVES (signature moves by id) and PASSIVES (always-on hooks by peel id).
//
// Gameplay randomness is rng.play (src/core/rng.ts), cosmetic crand (the views'); gameplay timing is on the game clock or the kit's
// frame (the scene's real seconds, as it always was), never a Phaser tween.

import type { HeatId } from '../data/difficulty';
import type { Stats } from '../data/upgrades';
import type { ActionData, ThrowData as ThrowFx } from '../effects/actions';
import { markFoot } from '../effects/status';
import { traced } from '../game/packTrace';
import type { GameClock } from './clock';
import type { FootState } from './foot';
import type { GodMovesLook } from './godMoves';
import type { HeroMovesLook } from './heroMoves';
import type { PizzaState } from './pizza';
import { rng } from './rng';
import { Trait } from '../effects/trait';

export type DmgSource = 'smack' | 'ability' | 'direct' | 'burn' | 'chain' | 'other';

/** The game, as the hero moves see it. */
export interface HeroHost {
  /** Where the player's peel is (its state: the pointer's place on the table, never its picture). */
  peelPos: () => { x: number; y: number };
  feet: () => FootState[];
  /** Feet that can be hit right now. */
  live: () => FootState[];
  pizzas: () => PizzaState[];
  /** The game clock's time, in seconds. */
  now: () => number;
  /** The game clock (gameplay that waits or moves over time). */
  clock: () => GameClock;
  stats: () => Stats;
  wave: () => number;
  heat: () => HeatId;
  location: () => string | null;
  backdrop: () => string | null;
  inWave: () => boolean;
  /** Deal `x` smacks of damage (×1 = one smack at your current damage). */
  hurt: (f: FootState, x: number, o?: { knock?: number; source?: 'ability' | 'direct'; quiet?: boolean }) => void;
  /** Defeat a foot outright (it pays its tips). */
  kill: (f: FootState) => void;
  tips: (n: number, x: number, y: number) => void;
  coins: () => number;
  spend: (n: number) => boolean;
  heal: (p: PizzaState, n: number) => void;
  /** Bring a destroyed pizza back on n slices. */
  revive: (p: PizzaState, n: number) => void;
  throwAt: (e: ThrowFx, feet: FootState[], color: number, onHit?: (f: FootState, x: number) => void) => void;
  runFx: (fx: ActionData[], ctx: { foot?: FootState; x?: number; y?: number }, color: number) => void;
  meter: () => number;
  setMeter: (v: number) => void;
  /** The current combo. */
  combo: () => number;
  /** Keep the combo alive this many seconds longer. */
  holdCombo: (sec: number) => void;
  /** Toppings owned this run, by id (their levels). */
  owned: () => Record<string, number>;
  /** How much of this wave's feet are still to beat (1 at the start, 0 when it's clear). */
  waveLeft: () => number;
  /** Swap in another peel's ability (and look) for a while; null puts the hero back. */
  swapAbility: (peelId: string | null) => void;
  /** Stats changed (an always-on hero passive). */
  recompute: () => void;
  /** Next wave's plan, made now (Herald) and used when the wave starts: its feet's names. */
  peekWave: (n: number) => string[];
  /** The next shop's cards (their ids), rolled now (From the Future) and dealt when the shop opens. */
  peekShop: () => string[];
  /** The peels the player owns (Shape-Shift borrows one). */
  ownedPeels: () => readonly string[];
  /** The look the player wears (King of the Gods: Zeus's). */
  skin: () => string;
  /** How many bosses the player has beaten (Squirrel Gourmet). */
  bossesBeaten: () => number;
  /** A god peel's pantheon (none for anything else). */
  pantheon: (peelId: string) => 'greek' | 'norse' | undefined;
}

// ——— transformations ———
export interface TransformSpec {
  /** Shown in the bar. */
  label: string;
  sec: number;
  color: number;
  /** A big shout across the screen as it starts. */
  shout?: string;
  sfx?: string;
  /** The end sound (default: a soft hiss). */
  endSfx?: string;
  start?: () => void;
  /** Every frame (real seconds). */
  tick?: (dt: number, left: number) => void;
  end?: () => void;
}

/** A transformation as it runs: `left` seconds to go. */
export interface Transform extends TransformSpec {
  left: number;
}

// ——— overlays ———
export type OverlayKind =
  /** Full-screen colour (multiply darkens, add brightens). */
  | { kind: 'tint'; color: number; alpha: number; blend?: 'multiply' | 'add' | 'normal'; below?: 'feet' | 'fx' }
  /** Darkness with a soft spotlight following the peel. */
  | { kind: 'dark'; alpha: number; spot: number; color?: number }
  /** Scanlines and a soft vignette (the retro tape). */
  | { kind: 'scanlines'; color: number; alpha: number }
  /** Slanted rain streaks over the scene. */
  | { kind: 'rain'; alpha: number; color?: number };

/** A screen-level overlay: plain state the view draws (it fades in over `fadeIn` ms). It changes nothing in play. */
export class Overlay {
  alive = true;
  readonly spec: OverlayKind;
  readonly fadeIn: number;
  private look: HeroKitLook;

  constructor(look: HeroKitLook, spec: OverlayKind, fadeIn: number) {
    this.look = look;
    this.spec = spec;
    this.fadeIn = fadeIn;
    look.overlayOn(this);
  }

  /** Fade it out over `ms`. */
  end(ms = 500): void {
    if (!this.alive) return;
    this.alive = false;
    this.look.overlayOff(this, ms);
  }

  /** Gone now (the scene is going). */
  kill(): void {
    this.alive = false;
    this.look.overlayKill(this);
  }
}

/** A thing that lives for a while and updates every frame (fins, webs, a tree, squirrels…). */
export interface Effecty {
  /** Return false when finished. */
  update(dt: number): boolean;
  /** Clear up now (the wave ended). */
  stop(): void;
}

/** What the kit tells its view (src/game/heroView.ts HeroKitView): the shared moments every move uses, the
 *  transformations' bar and the overlays. The view never writes the state it's handed. */
export interface HeroKitLook {
  /** A transformation starts: its shout, its sound, its bar under the meter. */
  transformStart: (r: Transform) => void;
  /** Its bar each frame (the last 3 seconds flicker). */
  transformStep: (r: Transform) => void;
  /** It ends: the bar goes; a full end (not replaced, the wave not over) puffs and hisses. */
  transformEnd: (r: Transform, quiet: boolean) => void;
  /** The peel's size follows the running move's (×size of its normal size, over ms). */
  peelSize: (size: number, ms: number) => void;
  overlayOn: (o: Overlay) => void;
  /** Each frame while it's on. */
  overlayStep: (o: Overlay, dt: number) => void;
  overlayOff: (o: Overlay, ms: number) => void;
  overlayKill: (o: Overlay) => void;
  /** A huge shout slammed onto the screen. */
  shout: (text: string, color: number, size: number) => void;
  /** A screen flash in a colour. */
  flash: (color: number, ms: number) => void;
  /** A glowing line from a to b that fades (beams, chains, arcs). */
  beam: (x0: number, y0: number, x1: number, y1: number, color: number, width: number, ms: number) => void;
  /** A lightning bolt from the sky onto a point. */
  strike: (x: number, y: number, color: number) => void;
  quip: (x: number, y: number, msg: string, color: string, size: number) => void;
  shake: (ms: number, k: number) => void;
  rumble: (k: number, ms: number) => void;
  /** A hero sound (sfx_hero_<key>, throttled). */
  sfx: (key: string, volume: number) => void;
  /** A foot frozen by a move (its frost). */
  frozen: (f: FootState) => void;
  /** A foot's size changed (FootState.sizeMul): its picture follows over ms. */
  resized: (f: FootState, ms: number) => void;
  /** A message in the corner (Herald, From the Future, Athena). */
  toast: (title: string, text: string) => void;
  /** The scene is going: anything left of the kit's own pictures goes. */
  clear: (now: boolean) => void;
  /** A beat of an act's hero moves (src/core/acts/: Gotham's, Leonidas's, the variants'), by the moves' name: its
   *  view plays it (src/game/view/acts/, registered with heroChoreo in src/game/heroView.ts). */
  act: (name: string, e: { readonly beat: string }) => void;
}

/** The kit's views: its own, the heroes' moves' and the gods'. */
export interface HeroLooks {
  kit: HeroKitLook;
  heroes: HeroMovesLook;
  gods: GodMovesLook;
}

// ——— registries ———
export interface MoveCtx {
  foot?: FootState;
  x?: number;
  y?: number;
}

export type Move = (k: HeroKit, ctx: MoveCtx) => void;

/** Always-on hooks for a hero, by peel id. Every hook is optional. */
export interface Passive {
  /** Every frame while a wave is on (real seconds). */
  tick?: (k: HeroKit, dt: number) => void;
  waveStart?: (k: HeroKit) => void;
  waveClear?: (k: HeroKit) => void;
  /** After a smack hits a foot. */
  hit?: (k: HeroKit, f: FootState, x: number, y: number) => void;
  kill?: (k: HeroKit, f: FootState) => void;
  /** A foot is about to stomp: return true to stop it. */
  stomp?: (k: HeroKit, f: FootState, p: PizzaState) => boolean;
  /** A stomp was blocked by a shield (or a trap, Grandma, a thick crust). */
  blocked?: (k: HeroKit, f: FootState, shield: boolean) => void;
  /** Slices a stomp is about to take: return the number it really takes. */
  slices?: (k: HeroKit, p: PizzaState, n: number) => number;
  /** Slices just lost. */
  lost?: (k: HeroKit, n: number) => void;
  /** A pizza was destroyed: return true if it's saved. */
  destroyed?: (k: HeroKit, p: PizzaState) => boolean;
  /** A lost pizza the passive brings back next wave (Deadpeel's Regenerating): it doesn't crumble as the shop is
   *  left (src/core/shop.ts crumble). */
  keeps?: (k: HeroKit, p: PizzaState) => boolean;
  dmgMult?: (k: HeroKit, f: FootState, source: DmgSource) => number;
  meterMult?: (k: HeroKit) => number;
  peelImmune?: boolean;
  ignoreShields?: boolean;
  fearless?: boolean;
  keepFresh?: (k: HeroKit) => boolean;
  rerollDiscount?: number;
}

export const MOVES: Record<string, Move> = traced('moves', {});
export const PASSIVES: Record<string, Passive> = traced('passives', {});

export function registerMoves(m: Record<string, Move>): void {
  Object.assign(MOVES, m);
}

export function registerPassives(p: Record<string, Passive>): void {
  Object.assign(PASSIVES, p);
}

/** Something that ticks for `sec` seconds then cleans up (stops early if the wave ends). */
export function timed(k: HeroKit, sec: number, tick: (dt: number, t: number) => void, stop: () => void = () => {}): void {
  let t = 0;
  let done = false;
  k.effect({
    update: (dt) => {
      if (done) return false;
      t += dt;
      tick(dt, t);
      if (t >= sec) {
        done = true;
        stop();
        return false;
      }
      return true;
    },
    stop: () => {
      if (done) return;
      done = true;
      stop();
    },
  });
}

/** Run `fn` n times, `gap` seconds apart, on the game clock (stops if the wave ends). */
export function volley(k: HeroKit, n: number, gap: number, fn: (i: number) => void): void {
  for (let i = 0; i < n; i++) k.clock.after(i * gap * 1000, () => k.host.inWave() && fn(i));
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Phaser.Utils.Array.Shuffle, draw for draw (rng.play: gameplay). */
export function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng.play() * (i + 1));
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}

/** Phaser.Utils.Array.GetRandom, draw for draw (one rng.play; null for an empty list). */
export function getRandom<T>(a: readonly T[]): T | null {
  const v = a[Math.floor(rng.play() * a.length)];
  return v === undefined ? null : v;
}

/** Everything the hero moves share for one run: the host, transformations, overlays and timed effects. */
export class HeroKit {
  readonly host: HeroHost;
  /** The kit's own view (the shared moments, the bar, the overlays). */
  readonly look: HeroKitLook;
  /** The heroes' moves' view. */
  readonly heroes: HeroMovesLook;
  /** The gods' moves' view. */
  readonly gods: GodMovesLook;
  peelId = 'classic';
  /** The hero's colour (bars, glows). */
  color = 0xffd23f;
  running: Transform | null = null;
  overlays: Overlay[] = [];
  effects: Effecty[] = [];
  /** Set while a transformation ends early (replaced, or the wave is over). */
  quietEnd = false;
  /** Set while the scene shuts down: moves finish quietly. */
  closing = false;
  /** Per-run state for moves and passives. */
  st: Record<string, number | boolean | string> = {};
  /** Per-wave state (cleared at every wave start). */
  wv: Record<string, number | boolean> = {};
  /** Damage multiplier, peel size, reach and world speed set by the running move. */
  mods = { dmg: 1, size: 1, reach: 1, world: 1, crit: false };
  /** Per-smack hooks a transformation adds (Berserker, Escrima, Flame On…). */
  onHit: ((f: FootState, x: number, y: number) => void) | null = null;

  constructor(host: HeroHost, looks: HeroLooks) {
    this.host = host;
    this.look = looks.kit;
    this.heroes = looks.heroes;
    this.gods = looks.gods;
  }

  get clock(): GameClock {
    return this.host.clock();
  }

  // ——— transformations ———
  transform(spec: TransformSpec): void {
    if (this.running) this.endTransform(true);
    const r: Transform = { ...spec, left: spec.sec };
    this.running = r;
    this.look.transformStart(r);
    spec.start?.();
  }

  get transforming(): boolean {
    return !!this.running;
  }

  endTransform(quiet = false): void {
    const r = this.running;
    if (!r) return;
    this.running = null;
    this.mods = { dmg: 1, size: 1, reach: 1, world: 1, crit: false };
    this.onHit = null;
    // a quiet end (replaced, or the wave ended) skips a move's finale
    this.quietEnd = quiet;
    r.end?.();
    this.quietEnd = false;
    this.look.transformEnd(r, quiet);
    this.syncPeel();
  }

  /** Put the peel's size back in line with the current mods. */
  syncPeel(ms = 260): void {
    this.look.peelSize(this.mods.size, ms);
  }

  // ——— overlays ———
  overlay(spec: OverlayKind, fadeIn = 400): Overlay {
    const o = new Overlay(this.look, spec, fadeIn);
    this.overlays.push(o);
    return o;
  }

  /** Run something every frame until it says it's done (or the wave ends). */
  effect(e: Effecty): void {
    this.effects.push(e);
  }

  // ——— picking feet ———
  /** Feet whose body is within `r` of the segment a→b. */
  feetOnLine(x0: number, y0: number, x1: number, y1: number, r: number): FootState[] {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len2 = dx * dx + dy * dy || 1;
    return this.host.live().filter((f) => {
      const t = clamp(((f.cx - x0) * dx + (f.cy - y0) * dy) / len2, 0, 1);
      return f.distanceTo(x0 + dx * t, y0 + dy * t) <= r;
    });
  }

  toughest(n: number, skipBoss = false): FootState[] {
    return [...this.host.live()].filter((f) => !skipBoss || !f.isBossLike).sort((a, b) => Number(b.isBossLike) - Number(a.isBossLike) || b.hp - a.hp).slice(0, n);
  }

  front(n: number, skipBoss = false): FootState[] {
    return [...this.host.live()].filter((f) => !skipBoss || !f.isBossLike).sort((a, b) => b.y - a.y).slice(0, n);
  }

  random(n: number): FootState[] {
    return shuffle([...this.host.live()]).slice(0, n);
  }

  // ——— statuses ———
  /** Bosses shrug off half of any stun. A freeze shows its frost. */
  stun(f: FootState, sec: number, freeze = false): void {
    f.stun(f.isBossLike ? sec / 2 : sec, freeze);
    if (freeze) this.look.frozen(f);
  }

  burn(f: FootState, x: number, sec: number): void {
    if (f.native(Trait.ImmuneBurn)) return;
    f.burnFromAbility = true;
    f.burnT = Math.max(f.burnT, sec);
    f.burnDps = Math.max(f.burnDps, x * this.host.stats().damage);
  }

  mark(f: FootState, mult: number, sec: number): void {
    markFoot(f, mult, sec, this.host.now());
  }

  slow(f: FootState, pct: number, sec: number): void {
    f.slowT = Math.max(f.slowT, sec);
    f.slowPct = Math.max(f.slowPct, pct);
  }

  /** Resize a foot (art and hit area) to `mul` of its normal size, its picture over `ms`. */
  setSize(f: FootState, mul: number, ms = 250): void {
    f.sizeMul = mul;
    this.look.resized(f, ms);
  }

  // ——— the frame ———
  update(dt: number): void {
    const r = this.running;
    if (r) {
      r.left -= dt;
      r.tick?.(dt, r.left);
      this.look.transformStep(r);
      if (r.left <= 0) this.endTransform();
    }
    this.overlays = this.overlays.filter((o) => o.alive);
    for (const o of this.overlays) this.look.overlayStep(o, dt);
    this.effects = this.effects.filter((e) => e.update(dt));
  }

  /** The wave is over (or the run): every move stops and every overlay fades. now: the scene is shutting down,
   * so nothing may touch the game any more (moves check `closing`). */
  clear(now = false): void {
    this.closing = now;
    const safe = (fn: () => void) => {
      try {
        fn();
      } catch (err) {
        // the scene's objects are already being torn down: nothing left to clean
        if (!now) throw err;
      }
    };
    if (this.running) safe(() => this.endTransform(true));
    for (const o of this.overlays) safe(() => (now ? o.kill() : o.end(400)));
    this.overlays = [];
    for (const e of this.effects) safe(() => e.stop());
    this.effects = [];
    this.look.clear(now);
  }
}
