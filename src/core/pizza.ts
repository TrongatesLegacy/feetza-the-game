// A pizza's state and rules: its place, size, slices, freshness, shields, traps,
// flags and perk. No Phaser and no DOM: the picture is src/game/view/PizzaView.ts, told what happens through PizzaLook,
// and src/game/Pizza.ts holds the two together for the scene and the kits.

import { SEASONS } from '../content/pizzas/borrowers';
import { enhancedText } from '../content/pizzaData';
import type { PizzaPerk } from '../data/pizzaNames';
import type { PizzaType } from '../data/pizzaDefs';
import { Rule } from '../effects/rule';
import { declares } from '../game/perkRules';
import type { GameClock } from './clock';
import { borrowLine, borrowedPerk, perkTextOf } from './pizzaBorrow';
import { PIZZA_R, sideFor } from './pizzaShape';
import { rng } from './rng';

/** A perk freeze that lasts the fight (seconds; far beyond any wave). */
export const HOLD_FREEZE = 1e6;

/** Told whenever slices grow back (heal, or a revive from dead), wherever it came from: hero goals count them. */
export const pizzaHooks: { healed?: (p: PizzaState, n: number) => void; revived?: (p: PizzaState, slices: number) => void } = {};

/** What the picture is told as the rules run (src/game/view/PizzaView.ts). Nothing here changes the state. */
export interface PizzaLook {
  /** Its slices, freshness, perk or flags changed: draw it again. */
  changed(): void;
  /** Its perk was frozen (or the freeze extended): the frost and its badge. */
  frozen(): void;
  /** The freeze is held till the fight ends (the badge shows no countdown). */
  freezeHeld(): void;
  /** A step of the freeze: the badge counts down. */
  freezeTicked(): void;
  /** The freeze is over. */
  thawed(): void;
  /** Its y moved (a piston lift). */
  lifted(): void;
  /** Stomped at `worldX`: `removed` slices taken. */
  stomped(worldX: number, removed: number): void;
  /** Slices grew back. */
  healed(): void;
  /** Back from the dead (or set to `slices` again). */
  revivedPie(): void;
  /** Its shield's charges changed (from `was`). */
  shielded(was: number): void;
  /** Its traps changed. */
  trapsChanged(): void;
  destroyed(): void;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export class PizzaState {
  readonly type: PizzaType;
  /** The game clock (looked up when it's needed: the scene binds a new one each run). */
  protected readonly clock: () => GameClock;
  /** The picture, told what happens (null: no picture, as in the Node sim). */
  look: PizzaLook | null = null;
  x: number;
  y: number;
  /** Its size on the table (1 = full size; a crowded table shrinks every pizza). */
  scale: number;
  alive: boolean[];
  shieldCharges = 0;
  traps = 0;
  regenTimer = 0;
  /** Left damp by a Sweaty Sock: the next stomp removes an extra slice. */
  soggy = false;
  dead = false;
  revived = false;
  /** 0..1 how threatened the pizza currently feels (nearest foot proximity). */
  fear = 0;
  /** Waves of freshness left (0 = stale). */
  fresh = 10;
  maxFresh = 10;
  /** Freshness is off on Mild and for Pumpkin Spice. */
  freshOn = true;
  /** Per-pizza flags for perks and boss effects (season, rise used, possessed…). */
  flags: Record<string, number | boolean> = {};
  /** Seconds left with the perk switched off by a boss (sand, ink, icicles). */
  perkFrozenT = 0;
  /** Resting table y; `y` moves with piston lifts. */
  baseY: number;
  /** Taken off the table (swapped, sold, or its scene torn down): nothing more happens to it. */
  removed = false;
  /** Napoletana's (and The Very First Slice's) boost to its perk, as the run's stats last had it (Build.compute): its
   *  line reads its strength with it (Kitchen Sink's pick). */
  boost = 1;

  constructor(type: PizzaType, x: number, y: number, scale: number, slices: number, clock: () => GameClock) {
    this.type = type;
    this.clock = clock;
    this.x = x;
    this.y = y;
    this.scale = scale;
    this.alive = new Array(Math.max(1, slices)).fill(true);
    this.baseY = y;
  }

  get slices(): number {
    return this.alive.filter(Boolean).length;
  }

  get maxSlices(): number {
    return this.alive.length;
  }

  /** The First Bake's slices over its maximum still on it (src/game/pizzaLegends.ts): eaten first, never grown back. */
  get overSlices(): number {
    return Number(this.flags.bakeExtra ?? 0);
  }

  /** World-space y of the pizza's top surface centre. */
  get surfaceY(): number {
    return this.y - sideFor(this.type.shape) * this.scale;
  }

  get radius(): number {
    return PIZZA_R * this.scale;
  }

  /** Enhanced (Golden Menu): its perk is stronger for the rest of the run. Kept in flags, so it's saved with the run. */
  get enhanced(): boolean {
    return !!this.flags.enhanced;
  }

  get perkFrozen(): boolean {
    return this.perkFrozenT > 0 && !this.dead;
  }

  /** Switch the perk off for `sec` (a second freeze adds to the time left, up to 15 s). */
  freezePerk(sec: number): void {
    // a pizza already taken off the table (swapped, or the scene torn down) has nothing to freeze: writing to its
    // destroyed badge threw inside Phaser's update and froze the game
    if (this.removed) return;
    // a second freeze extends it, up to 15 s left
    // (a freeze held for the fight stays held)
    if (this.perkFrozenT < HOLD_FREEZE / 2) this.perkFrozenT = Math.min(15, this.perkFrozenT > 0 ? this.perkFrozenT + sec : sec);
    this.look?.frozen();
  }

  /** Freeze the perk until the fight ends (after freezePerk: the boss thaws it when it's beaten, or the wave's end
   *  does). The badge shows no countdown. */
  holdFreeze(): void {
    if (this.removed) return;
    this.perkFrozenT = HOLD_FREEZE;
    this.look?.freezeHeld();
  }

  /** Count the freeze down (game time). Returns true the moment it ends. */
  tickFreeze(dt: number): boolean {
    if (this.perkFrozenT <= 0) return false;
    this.perkFrozenT -= dt;
    if (this.removed) return false;
    this.look?.freezeTicked();
    if (this.perkFrozenT > 0) return false;
    this.perkFrozenT = 0;
    this.look?.thawed();
    return true;
  }

  get stale(): boolean {
    return this.freshOn && !this.dead && this.fresh <= 0;
  }

  /** The Ghost has possessed it (kept in step by the scene, never saved). */
  haunted = false;

  /** Its perk is off: stale, frozen, or possessed by the Ghost. */
  get perkOff(): boolean {
    return this.stale || this.perkFrozen || this.haunted;
  }

  /** The perk this pizza currently grants. None while it's eaten, stale, frozen or possessed: the one rule every perk
   *  goes by (the trigger bus's scopes, the old code paths, the auras and defences all read it). Quattro Stagioni
   *  rotates. */
  get perk(): PizzaPerk | null {
    return this.haunted ? null : this.ownPerk;
  }

  /** The perk it would grant were the Ghost not in it: what the Ghost's possession turns against you. */
  get ownPerk(): PizzaPerk | null {
    if (this.dead || this.stale || this.perkFrozen) return null;
    if (declares(this.type.perk, Rule.Seasons)) return SEASONS[Number(this.flags.season ?? 0) % 4];
    // Arcobaleno and Mystery Meat grant the perk they've borrowed
    return borrowedPerk(this) ?? this.type.perk;
  }

  /** The perk's text. A stale pizza still shows it (crossed out), so you can see what reheating brings back. */
  get perkLine(): string {
    if (this.dead) return 'PERK LOST';
    return this.perkText;
  }

  /** The perk's text even when it's dead (the shop's table shows it crossed out: what rebaking brings back). */
  get perkText(): string {
    if (declares(this.type.perk, Rule.Seasons)) {
      const season = SEASONS[Number(this.flags.season ?? 0) % 4];
      return this.enhanced ? enhancedText(season) : perkTextOf(SEASONS[Number(this.flags.season ?? 0) % 4], false);
    }
    const borrowed = borrowLine(this, this.enhanced);
    if (borrowed) return borrowed;
    return this.enhanced ? enhancedText(this.type.perk) : this.type.perkText;
  }

  /** What the perk would read enhanced (the enhance picker previews it). */
  get enhancedLine(): string {
    const borrowed = borrowLine(this, true);
    if (borrowed) return borrowed;
    return enhancedText(declares(this.type.perk, Rule.Seasons) ? SEASONS[Number(this.flags.season ?? 0) % 4] : this.type.perk);
  }

  /** The plain perk text (an enhanced pizza's card shows it struck through). */
  get basePerkLine(): string {
    if (this.dead) return 'PERK LOST';
    if (declares(this.type.perk, Rule.Seasons)) return perkTextOf(SEASONS[Number(this.flags.season ?? 0) % 4], false);
    return borrowLine(this, false) ?? this.type.perkText;
  }

  setFresh(n: number): void {
    this.fresh = clamp(n, 0, Math.max(this.maxFresh, n));
    this.maxFresh = Math.max(this.maxFresh, this.fresh);
    this.look?.changed();
  }

  /** Piston lift: positive dy raises the pizza (world px). */
  setLift(dy: number, ms = 350): void {
    const to = this.baseY - dy;
    this.clock().tween({ targets: this, y: to, duration: ms, ease: 'Back.Out', onUpdate: () => this.look?.lifted() });
  }

  /** Remove up to n slices. Returns the indices removed. */
  takeSlices(n: number, worldX: number): number[] {
    const removed: number[] = [];
    for (let k = 0; k < n; k++) {
      const idx = this.alive.map((a, i) => (a ? i : -1)).filter((i) => i >= 0);
      if (!idx.length) break;
      const pick = idx[Math.floor(rng.play() * idx.length)];
      // The First Bake's slice over the top goes first, and doesn't grow back: the pie is back to its own slices
      if (this.overSlices > 0) {
        this.alive.splice(pick, 1);
        this.flags.bakeExtra = this.overSlices - 1;
      } else this.alive[pick] = false;
      removed.push(pick);
    }
    if (this.slices === 0) this.dead = true;
    this.look?.stomped(worldX, removed.length);
    return removed;
  }

  /** Cut down to `n` slices: a cost paid (Sacrifice), not a stomp, so no footprint and nothing that counts a foot's
   *  bites hears of it. A destroyed pizza stays destroyed; The First Bake's slices over the top go first. Returns how
   *  many were cut. */
  cutTo(n: number): number {
    if (this.dead) return 0;
    let cut = 0;
    while (this.slices > n && this.overSlices > 0) {
      this.alive.splice(this.alive.lastIndexOf(true), 1);
      this.flags.bakeExtra = this.overSlices - 1;
      cut++;
    }
    for (let i = this.alive.length - 1; i >= 0 && this.slices > n; i--)
      if (this.alive[i]) {
        this.alive[i] = false;
        cut++;
      }
    if (this.slices === 0) this.dead = true;
    if (cut) this.look?.changed();
    return cut;
  }

  heal(n: number): number {
    if (this.dead) return 0;
    let healed = 0;
    for (let i = 0; i < this.alive.length && healed < n; i++) {
      if (!this.alive[i]) {
        this.alive[i] = true;
        healed++;
      }
    }
    if (healed) {
      this.dead = false;
      this.look?.healed();
      pizzaHooks.healed?.(this, healed);
    }
    return healed;
  }

  revive(slices: number): void {
    const wasDead = this.dead;
    this.revived = true;
    this.dead = false;
    // a pizza brought back (a Pizza Angel, Carbonara's rise, a second chance) is never brought back stale, with its perk
    // off: it comes back with 4 freshness, as the Leftovers Box saves one; a rebake then sets it full.
    if (this.freshOn && this.fresh <= 0) this.setFresh(Math.min(this.maxFresh, 4));
    this.alive = this.alive.map((_, i) => i < slices);
    this.look?.revivedPie();
    if (wasDead) pizzaHooks.revived?.(this, this.slices);
  }

  addSlices(n: number): void {
    for (let i = 0; i < n; i++) this.alive.push(true);
    this.look?.changed();
  }

  setShield(n: number): void {
    const was = this.shieldCharges;
    this.shieldCharges = n;
    this.look?.shielded(was);
  }

  setTraps(n: number): void {
    this.traps = n;
    this.look?.trapsChanged();
  }

  /** Off the table for good (its picture goes too). */
  destroy(): void {
    this.removed = true;
    this.look?.destroyed();
  }
}
