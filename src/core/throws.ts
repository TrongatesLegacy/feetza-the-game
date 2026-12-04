// Thrown props, as rules: one shared system for every throw (peel abilities, topping procs, the heroes' and gods'
// moves). A prop leaves the peel's head after a little flick, flies, and its hit lands when it arrives (not at launch).
// Its picture (the spin, the trail, the squash and the burst) is the view's (src/game/projectiles.ts), told through
// `ThrowsLook` at each moment, in the order the scene always drew them.
//
// Rules so the screen stays readable: at most 12 in flight (extras wait in a queue for a moment), props never touch
// pizzas or the peel, and they only pick visible, hittable feet. The flights run on the throws' own clock (the sum of
// the steps the game gives them: only in a wave), as they always did; their draws are the gameplay stream's.

import { H, TABLE_Y, W } from '../config';
import type { ThrowData as ThrowFx } from '../effects/actions';
import type { FootState } from './foot';
import { pick, rng } from './rng';
import { throwable } from './targets';

export const MAX_IN_FLIGHT = 12;
/** A queued throw that can't launch within this long is dropped (its moment has passed). */
const QUEUE_LIFE = 1.5;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** A hit landing (a method's type: the `Game`'s feet are the view's, so a fight's game sees them as plain state). */
type OnHit<F> = { bivariant(f: F, smacks: number): void }['bivariant'];

/** One stretch of a flight: from a point towards a moving destination. */
export interface Leg {
  x0: number;
  y0: number;
  dest: () => { x: number; y: number };
  dur: number;
  u: number;
  /** Peak height of the arc (px, upwards). */
  arc: number;
  /** Sideways bow (px, + bows to the left of the flight): boomerangs and wild clutter. */
  bow: number;
  ease: (u: number) => number;
  arrive: () => void;
  /** Hit feet it passes through on the way (pierce, roll). */
  sweep?: number;
  /** Split: bursts into pieces this far through the leg. */
  splitAt?: number;
}

export interface Shot<F extends FootState> {
  e: ThrowFx;
  color: number;
  onHit: OnHit<F>;
  x: number;
  y: number;
  leg: Leg | null;
  hit: Set<F>;
  hitN: number;
  age: number;
  /** Wild clutter's spin multiplier (drawn as it's thrown: the picture's spin is the view's). */
  wild: number;
  /** Rolling: turns with the distance it covers instead of a fixed spin. */
  rolling: boolean;
  /** Stuck to a foot (stick, or a lasso loop): not in flight any more. */
  stuck: { f: F; ox: number; oy: number; t: number } | null;
  done: boolean;
  child: boolean;
}

interface Pending<F> {
  e: ThrowFx;
  target: F;
  color: number;
  onHit: OnHit<F>;
  /** Seconds until it leaves the peel (the flick's wind-up). */
  wait: number;
  age: number;
}

export interface Tether<F> {
  a: F;
  b: F;
  t: number;
}

export interface ThrowsHost<F extends FootState> {
  peelPos(): { x: number; y: number };
  feet(): F[];
}

/** The props' pictures and sounds (src/game/projectiles.ts). Each moment as the rules reach it; none changes state. */
export interface ThrowsLook<F extends FootState> {
  /** The peel's flick (a throw leaving it). */
  flick(): void;
  /** A prop made at (s.x, s.y): its picture. */
  made(s: Shot<F>): void;
  /** It leaves the peel (its launch sound). */
  launched(s: Shot<F>): void;
  /** A step of its flight, to (px, py) (`s` still where it was), `dx` the leg's run. */
  flew(s: Shot<F>, px: number, py: number, dx: number, dt: number): void;
  /** A step stuck to a living foot. */
  stuckOn(s: Shot<F>, f: F): void;
  /** A hit lands on `f` (its burst and sound), then (`squash`) its squash. */
  struck(s: Shot<F>, f: F): void;
  squash(s: Shot<F>): void;
  /** Off the side wall at (wx, wy). */
  banked(s: Shot<F>, wx: number, wy: number): void;
  /** Back at the peel. */
  caught(s: Shot<F>): void;
  /** Down on the lane at (x, y), rolling from here. */
  rolled(s: Shot<F>, x: number, y: number): void;
  /** Its blast at (x, y) (after the hits). */
  exploded(s: Shot<F>, x: number, y: number, r: number): void;
  /** It bursts into pieces (before they're made). */
  splitting(s: Shot<F>): void;
  /** Its picture goes at once (exploded or split). */
  gone(s: Shot<F>): void;
  stuckTo(s: Shot<F>, f: F): void;
  /** The lasso's loop on a foot it roped (`from` the lasso). */
  looped(loop: Shot<F>, from: Shot<F>): void;
  /** A coconut cracks in two. */
  cracked(s: Shot<F>): void;
  /** Done: it drops a little and fades. */
  finished(s: Shot<F>, soft: boolean): void;
  /** Nothing to hit where it landed. */
  missed(s: Shot<F>): void;
  /** A beam from the peel at `p` along (ux, uy), `far` long. */
  beam(p: { x: number; y: number }, ux: number, uy: number, far: number, color: number): void;
  /** A beam's hit on `f` (after its damage). */
  beamHit(f: F, color: number): void;
  /** A blinded foot's stomp missed. */
  blindMissed(f: F): void;
  /** The lassoed pairs' ropes this step (`clock`: the throws' clock). */
  ropes(tethers: readonly Tether<F>[], clock: number): void;
  /** The props in the air fade out (`fade` false: vanish). */
  cleared(fade: boolean): void;
}

export class Throws<F extends FootState> {
  private shots: Shot<F>[] = [];
  private queue: Pending<F>[] = [];
  private tethers: Tether<F>[] = [];
  private blind = new Map<F, number>();
  private clock = 0;
  private flickAt = -1;

  constructor(
    private host: ThrowsHost<F>,
    private look: ThrowsLook<F>,
  ) {}

  /** Props in the air (stuck ones don't count). */
  get inFlight(): number {
    return this.shots.filter((s) => !s.done && !s.stuck).length;
  }

  private live(): F[] {
    return this.host.feet().filter(throwable);
  }

  /** Throw `e` at each foot picked (one prop each). The flick plays once, then the props leave. */
  launch(e: ThrowFx, picks: F[], color: number, onHit: OnHit<F>): void {
    let targets = picks.filter(throwable);
    if (!targets.length) {
      const any = this.live();
      if (!any.length) return;
      targets = [pick(any)];
    }
    if (e.how === 'beam') {
      this.flick();
      for (const t of targets) this.beam(e, t, color, onHit);
      return;
    }
    const wind = this.flick();
    targets.forEach((t, i) => this.queue.push({ e, target: t, color, onHit, wait: wind + i * 0.09, age: 0 }));
  }

  /** The peel's flick: a short wind-up, a snap forward, a settle. Returns the wind-up time (s). */
  private flick(): number {
    if (this.clock - this.flickAt < 0.25) return Math.max(0, this.flickAt + 0.07 - this.clock);
    this.flickAt = this.clock;
    this.look.flick();
    return 0.07;
  }

  update(dt: number): void {
    this.clock += dt;
    // queued throws leave when there's room
    for (const p of [...this.queue]) {
      p.age += dt;
      p.wait -= dt;
      if (p.wait > 0) continue;
      if (this.inFlight >= MAX_IN_FLIGHT) {
        if (p.age > QUEUE_LIFE) this.queue.splice(this.queue.indexOf(p), 1);
        continue;
      }
      this.queue.splice(this.queue.indexOf(p), 1);
      const target = throwable(p.target) ? p.target : this.nearest(p.target.x, p.target.cy, new Set(), 600);
      if (target) this.spawn(p.e, target, p.color, p.onHit);
    }
    for (const s of this.shots) if (!s.done) this.step(s, dt);
    this.shots = this.shots.filter((s) => !s.done);
    // lassoed pairs: a rope between them until it wears off
    this.tethers = this.tethers.filter((t) => (t.t -= dt) > 0 && t.a.alive && t.b.alive);
    this.look.ropes(this.tethers, this.clock);
  }

  /** Blind a foot for `sec` (its next stomp misses: Act 9's cyclops poked in the eye), and is it still blind. */
  blindFoot(f: F, sec: number): void {
    this.blind.set(f, this.clock + sec);
  }
  blinded(f: F): boolean {
    return this.blind.has(f);
  }

  /** A blinded foot misses its stomp (once). Bosses can't be blinded. */
  blindMiss(f: F): boolean {
    const until = this.blind.get(f);
    if (until === undefined) return false;
    this.blind.delete(f);
    if (until < this.clock || f.isBossLike) return false;
    this.look.blindMissed(f);
    for (const s of this.shots) if (s.stuck?.f === f && s.e.blind) s.stuck.t = Math.min(s.stuck.t, 0.15);
    return true;
  }

  /** End of a wave, game over or leaving: props fade out (or vanish, on shutdown). */
  clear(fade = true): void {
    this.queue = [];
    this.tethers = [];
    this.blind.clear();
    for (const s of this.shots) s.done = true;
    this.look.cleared(fade);
    this.shots = [];
  }

  // ——— flight ———
  private makeShot(e: ThrowFx, color: number, onHit: OnHit<F>, x: number, y: number, child = false): Shot<F> {
    const wild = e.prop === 'clutter' ? (rng.play() < 0.5 ? -1 : 1) * (1.2 + rng.play()) : 1;
    const s: Shot<F> = { e, color, onHit, x, y, leg: null, hit: new Set(), hitN: 0, age: 0, wild, rolling: false, stuck: null, done: false, child };
    this.look.made(s);
    this.shots.push(s);
    return s;
  }

  private spawn(e: ThrowFx, target: F, color: number, onHit: OnHit<F>): void {
    const p = this.host.peelPos();
    const s = this.makeShot(e, color, onHit, p.x, p.y - 20);
    this.look.launched(s);
    const how = e.how;
    if (how === 'pierce') return this.pierce(s, target);
    if (how === 'roll') return this.roll(s, target);
    const lobby = how === 'lob' || how === 'explode' || how === 'split';
    const wild = e.prop === 'clutter';
    this.flyTo(s, target, {
      speed: lobby ? 950 : how === 'straight' || how === 'ricochet' ? 1900 : how === 'boomerang' ? 1300 : 1500,
      arc: lobby ? (wild ? 200 + rng.play() * 260 : 260) : how === 'bounce' ? 90 : how === 'stick' ? 60 : 0,
      bow: how === 'boomerang' ? 240 : wild ? (rng.play() - 0.5) * 380 : 0,
      split: how === 'split',
    });
  }

  private flyTo(s: Shot<F>, f: F, o: { speed: number; arc: number; bow?: number; split?: boolean }): void {
    let last = { x: f.cx, y: f.cy };
    const dest = () => {
      if (throwable(f)) last = { x: f.cx, y: f.cy };
      return last;
    };
    const d = Math.hypot(last.x - s.x, last.y - s.y);
    const lo = o.arc > 150 ? 0.5 : 0.14;
    s.leg = {
      x0: s.x,
      y0: s.y,
      dest,
      dur: clamp(d / o.speed, lo, o.arc > 150 ? 0.95 : 0.6),
      u: 0,
      arc: o.arc,
      bow: o.bow ?? 0,
      // lobs move evenly under their arc; flat throws leave fast and ease in a touch
      ease: o.arc > 150 ? (u) => u : (u) => u * (1.35 - 0.35 * u),
      arrive: () => this.arrive(s, f),
      splitAt: o.split ? 0.5 : undefined,
    };
  }

  private step(s: Shot<F>, dt: number): void {
    s.age += dt;
    if (s.stuck) return this.stepStuck(s, dt);
    const leg = s.leg;
    if (!leg) return;
    leg.u = Math.min(1, leg.u + dt / leg.dur);
    const k = leg.ease(leg.u);
    const d = leg.dest();
    const dx = d.x - leg.x0;
    const dy = d.y - leg.y0;
    const len = Math.hypot(dx, dy) || 1;
    const bow = Math.sin(Math.PI * leg.u) * leg.bow;
    const px = leg.x0 + dx * k + (-dy / len) * bow;
    const py = leg.y0 + dy * k + (dx / len) * bow - leg.arc * 4 * leg.u * (1 - leg.u);
    this.look.flew(s, px, py, dx, dt);
    s.x = px;
    s.y = py;
    if (leg.sweep) for (const f of this.live()) if (!s.hit.has(f) && f.distanceTo(px, py) < leg.sweep) this.strike(s, f, false);
    if (leg.splitAt !== undefined && leg.u >= leg.splitAt) return this.split(s);
    if (leg.u >= 1) leg.arrive();
  }

  private stepStuck(s: Shot<F>, dt: number): void {
    const st = s.stuck!;
    st.t -= dt;
    const f = st.f;
    if (f.alive) this.look.stuckOn(s, f);
    if (st.t <= 0 || !f.alive) {
      s.stuck = null;
      this.finish(s, true);
    }
  }

  /** Damage for the shot's next hit. */
  private dmgNext(s: Shot<F>): number {
    const seq = [s.e.x, ...(s.e.more ?? [])];
    return seq[Math.min(s.hitN, seq.length - 1)];
  }

  /** A hit lands: damage and riders, a squash and a burst in the prop's colour. */
  private strike(s: Shot<F>, f: F, squash = true, smacks = this.dmgNext(s)): void {
    s.hit.add(f);
    s.hitN++;
    s.onHit(f, smacks);
    if (s.e.blind && !f.isBossLike) this.blind.set(f, this.clock + s.e.blind);
    this.look.struck(s, f);
    if (squash) this.look.squash(s);
  }

  private arrive(s: Shot<F>, f: F): void {
    // the foot it was after is gone: anything close by takes the hit instead
    const target = throwable(f) ? f : this.nearest(s.x, s.y, s.hit, 130);
    const e = s.e;
    if (!target) return this.miss(s);
    switch (e.how) {
      case 'explode':
        return this.explode(s, target);
      case 'stick':
        this.strike(s, target);
        return this.stick(s, target, Math.max(e.stick ?? 2, e.blind ?? 0));
      case 'bounce': {
        this.strike(s, target);
        if (e.tether) this.loop(s, target);
        const more = (e.more?.length ?? 0) + 1;
        const next = s.hitN < more ? this.nearest(target.cx, target.cy, s.hit, 650) : null;
        if (e.tether && next) this.tethers.push({ a: target, b: next, t: e.tether });
        if (!next) return this.finish(s);
        return this.flyTo(s, next, { speed: 1200, arc: 150 });
      }
      case 'ricochet': {
        this.strike(s, target);
        if (s.hitN > (e.more?.length ?? 0)) return this.finish(s);
        return this.bank(s, target);
      }
      case 'boomerang': {
        this.strike(s, target);
        const back = s.hitN <= (e.more?.length ?? 0) ? this.nearest(target.cx, target.cy, s.hit, 900) : null;
        if (back) return this.flyTo(s, back, { speed: 1300, arc: 0, bow: -240 });
        return this.home(s);
      }
      default:
        this.strike(s, target);
        if (e.prop === 'coconut') this.look.cracked(s);
        return this.finish(s);
    }
  }

  /** Ricochet: off the nearest side wall, then into another foot. */
  private bank(s: Shot<F>, from: F): void {
    const next = this.pickOther(s.hit, from);
    if (!next) return this.finish(s);
    const right = from.cx > W / 2;
    const wx = right ? W - 40 : 40;
    const wy = clamp((from.cy + next.cy) / 2 - 80, 120, H - 260);
    s.leg = {
      x0: s.x,
      y0: s.y,
      dest: () => ({ x: wx, y: wy }),
      dur: clamp(Math.hypot(wx - s.x, wy - s.y) / 2000, 0.12, 0.4),
      u: 0,
      arc: 0,
      bow: 0,
      ease: (u) => u,
      arrive: () => {
        this.look.banked(s, wx, wy);
        this.flyTo(s, next, { speed: 1900, arc: 0 });
      },
    };
  }

  /** Back to the peel (a boomerang's catch). */
  private home(s: Shot<F>): void {
    s.leg = {
      x0: s.x,
      y0: s.y,
      dest: () => this.host.peelPos(),
      dur: 0.45,
      u: 0,
      arc: 0,
      bow: 200,
      ease: (u) => u * u * (3 - 2 * u),
      arrive: () => {
        this.look.caught(s);
        this.finish(s);
      },
    };
  }

  private pierce(s: Shot<F>, f: F): void {
    const dx = f.cx - s.x;
    const dy = f.cy - s.y;
    const len = Math.hypot(dx, dy) || 1;
    const far = 2600;
    const tx = s.x + (dx / len) * far;
    const ty = s.y + (dy / len) * far;
    s.leg = { x0: s.x, y0: s.y, dest: () => ({ x: tx, y: ty }), dur: far / 1900, u: 0, arc: 0, bow: 0, ease: (u) => u, sweep: 42, arrive: () => this.finish(s) };
    s.e = { ...s.e, more: [] };
    this.offscreenEnd(s);
  }

  /** Pierce and roll end when they leave the screen. */
  private offscreenEnd(s: Shot<F>): void {
    const leg = s.leg!;
    const dest = leg.dest;
    leg.dest = () => {
      if (s.x < -120 || s.x > W + 120 || s.y < -120 || s.y > H + 120) leg.u = 1;
      return dest();
    };
  }

  /** Roll: a short lob down to the lane, then along it, through every foot in the way. */
  private roll(s: Shot<F>, f: F): void {
    const dir = f.cx >= s.x ? 1 : -1;
    // rolls above the table, never across the pizzas
    const lane = clamp(f.cy + 30, 160, TABLE_Y - 60);
    const lx = clamp(f.cx - dir * 280, 60, W - 60);
    s.leg = {
      x0: s.x,
      y0: s.y,
      dest: () => ({ x: lx, y: lane }),
      dur: 0.42,
      u: 0,
      arc: 180,
      bow: 0,
      ease: (u) => u,
      arrive: () => {
        this.look.rolled(s, lx, lane);
        s.rolling = true;
        const tx = dir > 0 ? W + 200 : -200;
        s.leg = { x0: lx, y0: lane, dest: () => ({ x: tx, y: lane }), dur: Math.abs(tx - lx) / 1300, u: 0, arc: 0, bow: 0, ease: (u) => u, sweep: Math.max(40, (s.e.r ?? 90) * 0.5), arrive: () => this.finish(s) };
        s.e = { ...s.e, more: [] };
        this.offscreenEnd(s);
      },
    };
  }

  private explode(s: Shot<F>, f: F): void {
    const r = s.e.r ?? 160;
    const x = f.cx;
    const y = f.cy;
    this.strike(s, f, false);
    for (const o of this.live()) if (o !== f && o.distanceTo(x, y) <= r) this.strike(s, o, false, s.e.splash ?? s.e.x * 0.5);
    this.look.exploded(s, x, y, r);
    this.look.gone(s);
    s.done = true;
  }

  private split(s: Shot<F>): void {
    const leg = s.leg!;
    const first = leg.dest();
    // 3 pieces, fewer if the sky is full (the parent's slot becomes one of them)
    const n = clamp(MAX_IN_FLIGHT - this.inFlight + 1, 1, 3);
    const picks: F[] = [];
    const t = this.nearest(first.x, first.y, new Set(), 200);
    if (t) picks.push(t);
    for (const o of this.live().sort((a, b) => Math.hypot(a.cx - s.x, a.cy - s.y) - Math.hypot(b.cx - s.x, b.cy - s.y))) {
      if (picks.length >= n) break;
      if (!picks.includes(o)) picks.push(o);
    }
    while (picks.length && picks.length < n) picks.push(picks[0]);
    this.look.splitting(s);
    for (const p of picks) {
      const c = this.makeShot({ ...s.e, how: 'straight' }, s.color, s.onHit, s.x, s.y, true);
      c.age = 0.12;
      this.flyTo(c, p, { speed: 1500, arc: 60, bow: (rng.play() - 0.5) * 200 });
    }
    this.look.gone(s);
    s.done = true;
  }

  private stick(s: Shot<F>, f: F, sec: number): void {
    s.leg = null;
    s.stuck = { f, ox: (s.x - f.x) * 0.4, oy: Math.max(-40, Math.min(30, s.y - f.cy)) * 0.5, t: sec };
    this.look.stuckTo(s, f);
    if (s.e.prop === 'ring') {
      s.stuck.ox = 0;
      s.stuck.oy = 10;
    }
  }

  /** The lasso leaves a loop on each foot it ropes. */
  private loop(s: Shot<F>, f: F): void {
    const loop: Shot<F> = { ...s, leg: null, hit: new Set(), stuck: { f, ox: 0, oy: 20, t: s.e.tether ?? 2 }, done: false, child: true };
    this.look.looped(loop, s);
    this.shots.push(loop);
  }

  /** Done: squash (already played), then drop a little and fade. */
  private finish(s: Shot<F>, soft = false): void {
    s.done = true;
    s.leg = null;
    this.look.finished(s, soft);
  }

  /** Nothing to hit where it landed: it carries on a little and fades. */
  private miss(s: Shot<F>): void {
    s.done = true;
    this.look.missed(s);
  }

  // ——— beams (instant) ———
  private beam(e: ThrowFx, f: F, color: number, onHit: OnHit<F>): void {
    const p = this.host.peelPos();
    const dx = f.cx - p.x;
    const dy = f.cy - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const far = 2400;
    const hit = new Set<F>();
    for (let d = 0; d < far; d += 24) {
      const x = p.x + ux * d;
      const y = p.y + uy * d;
      if (x < -50 || x > W + 50 || y < -50 || y > H + 50) break;
      for (const o of this.live()) if (!hit.has(o) && o.distanceTo(x, y) < 36) hit.add(o);
    }
    this.look.beam(p, ux, uy, far, color);
    for (const o of hit) {
      onHit(o, e.x);
      this.look.beamHit(o, color);
    }
  }

  // ——— picking ———
  private nearest(x: number, y: number, not: Set<F>, within: number): F | null {
    let best: F | null = null;
    let bd = within;
    for (const f of this.live()) {
      if (not.has(f)) continue;
      const d = Math.hypot(f.cx - x, f.cy - y);
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    return best;
  }

  private pickOther(not: Set<F>, from: F): F | null {
    const pool = this.live().filter((f) => !not.has(f) && f !== from);
    return pool.length ? pick(pool) : null;
  }
}
