// Lanes: every regular foot hovers in its own
// lane, so feet never overlap. Lanes are evenly spaced columns across the table (about one foot wide each, up to two
// per pizza). Each lane dives onto its nearest pizza. A wide foot takes two lanes; a boss takes every lane it covers.

import { W } from '../config';
import type { FootState } from './foot';
import type { Game } from './game';
import type { PizzaState } from './pizza';
import { rng } from './rng';

/** Lane width: about one foot wide, so feet in neighbouring lanes don't overlap. */
export const LANE_W = 250;

export class Lanes<F extends FootState, P extends PizzaState> {
  private readonly g: Game<F, P>;
  laneCache: { key: string; lanes: { x: number; p: P }[] } = { key: '', lanes: [] };
  private laneFrame = -1;
  private blockedCache: { frame: number; set: Set<number> } = { frame: -1, set: new Set() };
  private bossLaneCache: { frame: number; set: Set<number> } = { frame: -1, set: new Set() };

  constructor(g: Game<F, P>) {
    this.g = g;
  }

  /** A new run: the lanes are cached by the pizzas' places, and a new run with its pizzas in the same places must not
   *  reuse the last run's lanes (they point at its pizzas). */
  reset(): void {
    this.laneCache = { key: '', lanes: [] };
    this.laneFrame = -1;
  }

  /** The table layout the lanes were last worked out for. */
  get key(): string {
    return this.laneCache.key;
  }

  /** Claim (or release) a pizza's lanes for a boss move (Arena.lockLane). */
  lockLane(p: P, on: boolean): void {
    if (on) this.g.lockedPizzas.add(p);
    else this.g.lockedPizzas.delete(p);
  }

  /** Pull every regular foot back to the top and pause it, or let them carry on (Arena.retreat). */
  retreat(on: boolean): void {
    this.g.retreating = on;
    for (const f of this.g.feet) if (f.alive && !f.isBossLike) f.pinned = on;
  }

  /** Feet spawned next go for this pizza (Short-Order Shoe: Arena.order). */
  order(p: P, n: number): void {
    this.g.orders.set(p, (this.g.orders.get(p) ?? 0) + n);
  }

  /** The table's lanes, left to right. */
  all(): { x: number; p: P }[] {
    if (this.laneFrame === this.g.frameNo) return this.laneCache.lanes;
    this.laneFrame = this.g.frameNo;
    const ps = this.g.alivePizzas().sort((a, b) => a.x - b.x);
    const key = ps.map((p) => Math.round(p.x)).join(',');
    if (key === this.laneCache.key) return this.laneCache.lanes;
    let lanes: { x: number; p: P }[] = [];
    if (ps.length) {
      const r = ps[0].radius;
      const left = Math.max(110, ps[0].x - r * 0.95);
      const right = Math.min(W - 110, ps[ps.length - 1].x + r * 0.95);
      const n = ps.length === 1 ? 2 : Math.max(ps.length, Math.min(ps.length * 2, Math.floor((right - left) / LANE_W) + 1));
      for (let i = 0; i < n; i++) {
        const x = n === 1 ? (left + right) / 2 : left + ((right - left) * i) / (n - 1);
        const p = ps.reduce((best, q) => (Math.abs(q.x - x) < Math.abs(best.x - x) ? q : best));
        lanes.push({ x, p });
      }
    }
    this.laneCache = { key, lanes };
    return lanes;
  }

  laneSpacing(): number {
    const l = this.all();
    return l.length > 1 ? l[1].x - l[0].x : LANE_W;
  }

  /** How many lanes a foot needs: wide feet take two. */
  laneSpan(f: F): number {
    return f.shape.halfWidth * 2 * f.hitScale > this.laneSpacing() * 1.3 ? 2 : 1;
  }

  /** Where a boss's (or stand-in's) body is and where it's headed (its lane, or its pizza): the centres, and the
   *  stretch of table between them that its body covers. Where it is now only counts while it's on screen. */
  bossReach(o: F): { lo: number; hi: number; xs: number[] } {
    const half = o.shape.halfWidth * o.hitScale;
    const to = o.laneX ?? o.target?.x ?? o.x;
    const xs = o.y > -20 && !o.hidden ? [o.x, to] : [to];
    return { lo: Math.min(...xs) - half, hi: Math.max(...xs) + half, xs };
  }

  /** Is x in a lane a boss's body covers, or is on its way across? */
  bossCovers(x: number, except?: F): boolean {
    const m = this.laneSpacing() * 0.35;
    return this.g.feet.some((o) => o !== except && o.alive && o.isBossLike && ((r) => x > r.lo - m && x < r.hi + m)(this.bossReach(o)));
  }

  /** Lanes a boss's body covers, or is on its way across. No other foot may be in them, not even its own summons:
   *  a foot there is hidden behind it (or pops out in front of it as it dives past). */
  bossLanes(except?: F): Set<number> {
    const cacheable = !except || !except.isBossLike;
    if (cacheable && this.bossLaneCache.frame === this.g.frameNo) return this.bossLaneCache.set;
    const out = new Set<number>();
    this.all().forEach((l, i) => {
      if (this.bossCovers(l.x, except)) out.add(i);
    });
    if (cacheable) this.bossLaneCache = { frame: this.g.frameNo, set: out };
    return out;
  }

  /** Would a foot on screen moving across to x pass behind a boss (over the middle of where it is or is headed)? */
  crossesBoss(f: F, x: number): boolean {
    const a = Math.min(f.x, x);
    const b = Math.max(f.x, x);
    return this.g.feet.some((o) => o !== f && o.alive && o.isBossLike && this.bossReach(o).xs.some((c) => c > a && c < b));
  }

  /** A boss's summons may share a lane its body covers only as a last resort: when it covers every lane on the table
   *  (one big boss over the last pizza), and the fight didn't ask for its summons to keep off it (`offBoss`). Fights
   *  that ward or pin until their summons are cleared would otherwise stall with nothing on screen to hit. */
  sharesBoss(f: F): boolean {
    const n = this.all().length;
    return !!f.brain.summoned && !f.brain.offBoss && n > 0 && this.bossLanes(f).size >= n;
  }

  /** A foot on screen slides across to a new lane (one off the top drops straight into it). */
  slides(f: F): boolean {
    return !f.isBossLike && !f.held && f.y > -20;
  }

  /** Lanes nobody may use: covered by a boss (or its stand-ins) or locked by a boss move.
   * `share`: a boss's own summons with nowhere else to go may use locked lanes ('locked'), and when a boss covers the
   * whole table, any lane ('all': see sharesBoss). */
  blockedLanes(except?: F, share: 'none' | 'locked' | 'all' = 'none'): Set<number> {
    if (share === 'all') return new Set();
    const body = this.bossLanes(except);
    // (a boss's summons with nowhere else to go may use locked lanes, or a held last pizza would shut them out for good)
    if (share === 'locked') return body;
    const cacheable = !except || !except.isBossLike;
    if (cacheable && this.blockedCache.frame === this.g.frameNo) return this.blockedCache.set;
    const out = new Set(body);
    this.all().forEach((l, i) => {
      if (this.g.lockedPizzas.has(l.p)) out.add(i);
    });
    if (cacheable) this.blockedCache = { frame: this.g.frameNo, set: out };
    return out;
  }

  /** Lanes in use by regular feet. */
  usedLanes(except?: F): Set<number> {
    const out = new Set<number>();
    for (const o of this.g.feet) {
      if (o === except || !o.alive || o.isBossLike || o.held || o.laneSide < 0 || o.brain.free) continue;
      for (let k = 0; k < o.laneRow; k++) out.add(o.laneSide + k);
    }
    return out;
  }

  /** Free lanes (start indices) for a foot of this span. `avoid` skips lanes over one pizza (a foot switching away from it).
   * `share`: see blockedLanes. A foot on screen only gets a lane it can slide across to without passing behind a boss
   * (or it goes off the top and drops in from there). */
  freeLanes(span = 1, except?: F, avoid?: PizzaState | null, share: 'none' | 'locked' | 'all' = 'none'): number[] {
    const lanes = this.all();
    const blocked = this.blockedLanes(except, share);
    const used = this.usedLanes(except);
    const slides = !!except && share !== 'all' && this.slides(except);
    const out: number[] = [];
    for (let i = 0; i + span <= lanes.length; i++) {
      let ok = true;
      for (let k = 0; k < span; k++) if (blocked.has(i + k) || used.has(i + k) || lanes[i + k].p === avoid) ok = false;
      if (ok && slides && this.crossesBoss(except, this.laneCentre(i, span))) ok = false;
      if (ok) out.push(i);
    }
    return out;
  }

  hasFreeLane(): boolean {
    return this.freeLanes(1).length > 0;
  }

  /** Put a regular foot in a free lane (preferring `prefer`'s lanes, then the quietest pizza nearest to it). False = none free: it waits off screen. */
  assignLane(f: F, prefer?: PizzaState | null, avoid?: PizzaState | null): boolean {
    const span = this.laneSpan(f);
    let free = this.freeLanes(span, f, avoid);
    // a wide foot with no double gap squeezes into a single lane rather than waiting forever
    let useSpan = span;
    if (!free.length && span > 1) {
      free = this.freeLanes(1, f, avoid);
      useSpan = 1;
    }
    // a boss's own summons (a flock it hides behind) first take a hovering foot's lane (it waits off screen), then
    // a lane a boss move has locked; a lane a boss's body covers only when it covers them all (sharesBoss), and
    // otherwise they wait off screen too
    if (!free.length && f.brain.summoned && !avoid) {
      // (only a foot whose lane it can take: not one across the boss from it)
      const v = this.g.feet.find((o) => o !== f && o.alive && !o.isBossLike && !o.held && !o.brain.summoned && o.state === 'hover' && !(this.slides(f) && this.crossesBoss(f, o.laneX ?? o.x)));
      if (v) {
        v.held = true;
        v.laneSide = -1;
        v.laneX = null;
        free = this.freeLanes(1, f);
      }
      if (!free.length) free = this.freeLanes(1, f, avoid, 'locked');
      if (!free.length && this.sharesBoss(f)) free = this.freeLanes(1, f, avoid, 'all');
      useSpan = 1;
    }
    if (!free.length) {
      if (!avoid) {
        f.held = true;
        f.laneSide = -1;
        f.laneX = null;
      }
      return false;
    }
    const lanes = this.all();
    const load = (p: P) => this.g.feet.filter((o) => o !== f && o.alive && !o.isBossLike && o.target === p).length;
    const ordered = this.orderedPizza();
    const want = prefer && !prefer.dead ? prefer : ordered;
    // (each lane's random tie-break is drawn before the sort, one a lane in order: a comparator that draws draws as
    // often as the engine's sort calls it, and Chrome's sort calls it differently once it's hot)
    const jit = free.map(() => rng.play() - 0.5);
    const order = free.map((_, k) => k);
    const pick =
      free[
        order.sort((ka, kb) => {
          const a = free[ka];
          const b = free[kb];
          const pa = lanes[a].p;
          const pb = lanes[b].p;
          if (want && (pa === want) !== (pb === want)) return pa === want ? -1 : 1;
          const la = load(pa) - load(pb);
          if (la) return la + (jit[ka] - jit[kb]) * 0.45;
          return Math.abs(lanes[a].x - f.x) - Math.abs(lanes[b].x - f.x) + (jit[ka] - jit[kb]) * 100;
        })[0]
      ];
    const p = lanes[pick].p;
    if (p === ordered && f.target !== p) this.g.orders.set(ordered, (this.g.orders.get(ordered) ?? 1) - 1);
    f.target = p;
    f.laneSide = pick;
    f.laneRow = useSpan;
    f.laneX = this.laneCentre(pick, useSpan);
    f.slot = 0;
    if (f.held) {
      // drop in from above its new lane
      f.held = false;
      f.x = f.laneX;
    }
    return true;
  }

  laneCentre(i: number, span: number): number {
    const lanes = this.all();
    return (lanes[i].x + lanes[Math.min(lanes.length - 1, i + span - 1)].x) / 2;
  }

  /** Short-Order Shoe: the pizza the next feet go for, if an order is open. */
  orderedPizza(): P | null {
    for (const [p, n] of this.g.orders) if (n > 0 && !p.dead) return p;
    return null;
  }

  /** Keep every regular foot in a valid lane: off blocked lanes and dead pizzas, re-placed when the table changes. */
  laneTick(dt: number): void {
    const { laneSwitchWave } = this.g.run.heatStats;
    const switchOn = laneSwitchWave > 0 && this.g.run.wave >= laneSwitchWave;
    const lanes = this.all();
    const key = this.laneCache.key;
    for (const f of this.g.feet) {
      // (a fight's free walker, moved by hand, has no lane: the Head Waiter's delivery waiters)
      if (!f.alive || f.isBossLike || f.brain.free) continue;
      f.pinned = this.g.retreating;
      if (f.held) {
        // (a foot sent off its lane goes off the top first and drops into its new one from there: it never jumps
        // across the screen; a foot a fight moves by hand is the fight's to place)
        if (!f.puppet && f.y > -60) continue;
        if (this.assignLane(f)) f.laneKey = key;
        else if (f.brain.summoned) this.bumpForSummon(f);
        continue;
      }
      const busy = f.state === 'descend' || f.state === 'stomp';
      const i = f.laneSide;
      const valid = i >= 0 && i + f.laneRow <= lanes.length && f.laneKey === key;
      // a boss's body covers its lane, or is on its way across it: it gets out of the way, even mid-dive, or it
      // would be hidden behind the boss (and pop out in front of it on the way down)
      let covered = false;
      if (valid) {
        const bl = this.bossLanes(f);
        for (let k = 0; k < f.laneRow; k++) if (bl.has(i + k)) covered = true;
      } else covered = i >= 0 && this.bossCovers(f.laneX ?? f.x, f);
      if (covered && !(busy && f.puppet) && !this.sharesBoss(f)) {
        if (busy) {
          // it backs off the top and drops into a free lane from there
          f.held = true;
          f.laneSide = -1;
          f.laneX = null;
        } else {
          // (one a fight moves by hand only switches to a free lane, and keeps its own if there's none)
          const keep = { laneSide: f.laneSide, laneRow: f.laneRow, laneX: f.laneX, target: f.target };
          if (this.assignLane(f, valid ? null : f.target)) f.laneKey = key;
          else if (f.puppet) Object.assign(f, keep, { held: false });
        }
        continue;
      }
      // a foot put on screen away from its lane (a fight placing it by hand) never slides across behind a boss to it
      if (valid && !busy && !f.puppet && f.laneX !== null && this.slides(f) && Math.abs(f.x - f.laneX) > this.laneSpacing() / 2 && this.crossesBoss(f, f.laneX) && !this.sharesBoss(f)) {
        if (this.assignLane(f, f.target)) f.laneKey = key;
        continue;
      }
      if (!valid) {
        // the table changed (a pizza died, moved or was added): find a lane again
        if (!busy || !f.target || f.target.dead) {
          f.laneSide = -1;
          this.assignLane(f, f.target);
          f.laneKey = key;
        }
        continue;
      }
      if (!busy) {
        let blocked = false;
        const bl = this.blockedLanes(f);
        for (let k = 0; k < f.laneRow; k++) if (bl.has(i + k)) blocked = true;
        if (blocked) {
          this.assignLane(f);
          continue;
        }
      }
      f.target = lanes[i].p;
      f.laneX = this.laneCentre(i, f.laneRow);
      // later waves: hovering feet sometimes hop to another free lane
      if (switchOn && f.state === 'hover' && !this.g.retreating && rng.play() < dt * 0.07) this.relane(f);
    }
  }

  /** A boss summon with no free lane takes the lane of a hovering regular foot, which waits off screen instead. */
  bumpForSummon(f: F): void {
    const v = this.g.feet.find((o) => o !== f && o.alive && !o.isBossLike && !o.held && !o.brain.summoned && o.state === 'hover' && o.laneRow === 1);
    if (!v) return;
    v.held = true;
    v.laneSide = -1;
    v.laneX = null;
    if (this.assignLane(f)) f.laneKey = this.laneCache.key;
  }

  /** Move a foot to a free lane over a different pizza. Returns the new pizza, or null if none is free. */
  relane(f: F): P | null {
    if (f.isBossLike) return null;
    const from = f.target;
    const keep = { side: f.laneSide, span: f.laneRow, laneX: f.laneX, target: f.target };
    if (!this.assignLane(f, null, from)) {
      Object.assign(f, { laneSide: keep.side, laneRow: keep.span, laneX: keep.laneX, target: keep.target });
      return null;
    }
    f.laneKey = this.laneCache.key;
    return f.target as P | null;
  }

  laneFor(f: F): number | null {
    const p = f.target;
    // King Honk's shuffled shoes take turns on a shared pizza, so they never land on top of each other
    if (p && f.isBossLike && f.laneX !== null && this.g.feet.some((o) => o !== f && o.alive && o.isBossLike && o.laneX !== null && o.target === p && (o.state === 'descend' || o.state === 'stomp'))) return null;
    if (!p || f.isBossLike) return 0;
    if (this.g.retreating || f.held || f.laneSide < 0) return null;
    return 0;
  }

  pickTarget(f: F | null): P | null {
    const alive = this.g.alivePizzas();
    if (!alive.length) return null;
    // a regular foot keeps its own lane, or gets a new one
    if (f && !f.isBossLike) {
      const p = f.target;
      if (p && !p.dead && f.laneSide >= 0 && f.laneKey === this.laneCache.key) return p as P;
      this.assignLane(f, p);
      f.laneKey = this.laneCache.key;
      return f.held ? null : (f.target as P | null);
    }
    const ordered = this.orderedPizza();
    if (ordered && (!f || f.state === 'enter')) return ordered;
    const load = (p: P) => this.g.feet.filter((o) => o !== f && o.alive && o.target === p).reduce((n, o) => n + (o.isBossLike ? 3 : 1), 0);
    // (the random tie-breaks drawn before the sort, one a pizza in order: see assignLane)
    const jit = new Map(alive.map((p) => [p, rng.play() - 0.5]));
    const sorted = [...alive].sort((a, b) => load(a) - load(b) + (jit.get(a)! - jit.get(b)!) * 0.6);
    return sorted[0];
  }
}
