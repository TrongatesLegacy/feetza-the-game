// Kronos the Titan King's DEVOUR, in the core (docs/core-split-plan.md, stage 6; the brain is ./titanking.ts): his ONE
// enormous stone Titan head rises out of the lava pit behind the table, opens its mouth at the table's back edge and
// INHALES, and the chosen pizza slides back along the table into its mouth.
// - Whack the head enough (HEAD_HITS) and it chokes (CHOKED!): the suction breaks, the pizza springs back to its spot
//   (SAVED!) and the brain stuns and hurts Kronos (onChoked).
// - Too slow: it chomps, gulps the bite (the brain's onGulp takes the slices as the leftover lands back on its spot),
//   chews and sinks back into the lava.
// Timing (Regular): ~1.8 s to rise, then `sec` (6.5 s, heat-scaled) from the first breath to the gulp.
//
// This is its timeline, stepped on the game clock: the head's rise and sink, the pull (how far the pizza has gone:
// `u`), the springs a whack sets off (they move the head's hit shape), the choke and the gulp. Its picture (the head
// painted live, the pizza carried along its path, the rushing air, the lava, its sounds) is
// src/game/view/bosses/titanDevour.ts, played from these beats.

import { W } from '../../config';
import { HEAD_S, clamp, lerp, mouthGeom, onHead, ramp, sat } from '../../content/art/titanHead';
import type { ClockTween } from '../clock';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import type { FightGame } from './beats';

type G = FightGame;
type P2 = [number, number];

/** The edge of the lava pit in Tartarus's backdrop (bg_titanking, world px): the head is hidden below it. */
const RIDGE: P2[] = [[0, 712], [40, 682], [80, 692], [120, 692], [160, 692], [200, 686], [240, 684], [280, 680], [320, 676], [360, 676], [400, 676], [440, 670], [480, 668], [520, 669], [560, 672], [600, 676], [640, 680], [680, 686], [720, 692], [760, 692], [800, 688], [840, 684], [880, 682], [920, 678], [960, 674], [1000, 672], [1040, 672], [1080, 670], [1120, 672], [1160, 672], [1200, 670], [1240, 674], [1280, 678], [1320, 684], [1360, 692], [1400, 692], [1440, 692], [1480, 684], [1520, 680], [1560, 678], [1600, 678], [1640, 673], [1680, 668], [1720, 670], [1760, 672], [1800, 672], [1840, 676], [1880, 678], [1920, 712]];
export const ridgeAt = (x: number): number => {
  const i = clamp(Math.floor(x / 40), 0, RIDGE.length - 2);
  return lerp(RIDGE[i][1], RIDGE[i + 1][1], (x - RIDGE[i][0]) / 40);
};

const S = HEAD_S;
/** The head's centre at rest (world y), and how far below that it starts. */
const REST = 441;
const DROP = 1000;
/** Where the head stands: over its pizza, but never more than a bit off screen. */
export const HEAD_X = (x: number) => clamp(x, 560, W - 560);
/** About half the head's width on screen (with its ears). */
export const HEAD_HALF = 600;
/** When the leftover is spat back (after the gulp), and when it lands on its spot. */
export const SPIT_AT = 0.36;
export const LAND_AT = 0.98;

export interface DevourOpts<F = FootState, P = PizzaState> {
  /** The pizza it eats. */
  p: P;
  /** Kronos, drawn in front of the head while it's up (null: leave him be). */
  boss: F | null;
  /** Whacks to make it choke. */
  hits: number;
  /** Seconds from the first breath to the gulp. */
  sec: number;
  /** How many slices the gulp will take (Mild never takes the last). */
  take: () => number;
  /** It choked: stun and hurt him. */
  onChoked: () => void;
  /** The leftover landed back on its spot: take the slices now. */
  onGulp: (n: number) => void;
  /** The head has sunk away: give the lane back. */
  onDone: () => void;
}

/** The timeline's marks (seconds since it started); the sinking ones move when it lets go early. */
export interface DevourTimes {
  rumble: number;
  riseA: number;
  riseB: number;
  ignite: number;
  prep: number;
  suck: number;
  slide: number;
  win: number;
  sinkA: number;
  sinkB: number;
  end: number;
}

/** A devour under way: its pizza and boss, its timeline and where the head is (what the view draws). */
export interface DevourState<F = FootState, P = PizzaState> {
  p: P;
  boss: F | null;
  /** Where the head stands, and the pit's edge there. */
  hx: number;
  ridge: number;
  T: DevourTimes;
  st: {
    /** Seconds since it started. */
    t: number;
    /** How far along its path the pizza is (0: its spot … 1: in the mouth). */
    u: number;
    hicc: number;
    left: number;
    rotV: number;
    rot: number;
    jolt: number;
    joltV: number;
    clack: number;
    freedAt: number;
    fromU: number;
    /** Broken off (aborted) rather than choked: no CHOKED!, no daze. */
    quiet: boolean;
    eaten: boolean;
    spat: boolean;
    landed: boolean;
    take: number;
  };
  /** This step: the head's centre y, its tilt, how far its jaw has dropped (its hit shape), how open its mouth is,
   *  how hard it's sucking, and where its mouth is. */
  hy: number;
  rot: number;
  curJ: number;
  op: number;
  suck: number;
  mouth: P2;
  /** It can still be hit; it's over. */
  live: boolean;
  done: boolean;
}

export type DevourBeat<F = FootState, P = PizzaState> =
  /** The head starts to rise (the view builds its pieces, the rumble, its sounds). */
  | { beat: 'devourStart'; d: DevourState<F, P> }
  /** The pizza is on its way along the path (the view takes it into the head's layer). */
  | { beat: 'take'; d: DevourState<F, P> }
  /** Each step: the lane, the sound, the particles (`devourStep`); then the pizza, the head and the ring drawn
   *  (`devourDraw`). `dt`: the step's seconds, capped. */
  | { beat: 'devourStep'; d: DevourState<F, P>; dt: number }
  | { beat: 'devourDraw'; d: DevourState<F, P>; dt: number }
  /** A whack on the head (at x, y; `crit`: the one that makes it choke); it choked. */
  | { beat: 'headHit'; d: DevourState<F, P>; x: number; y: number; crit: boolean }
  | { beat: 'choked'; d: DevourState<F, P> }
  /** The suction breaks (choked, or broken off): what's in the air drops. */
  | { beat: 'released'; d: DevourState<F, P> }
  /** It chomps; spits the leftover back; it lands home (before and after the slices are taken: `gulped`). */
  | { beat: 'chomp'; d: DevourState<F, P> }
  | { beat: 'spit'; d: DevourState<F, P> }
  | { beat: 'landing'; d: DevourState<F, P> }
  | { beat: 'landed'; d: DevourState<F, P>; gulped: boolean }
  /** It's over: the head has sunk away (the view lets go of everything). */
  | { beat: 'devourEnd'; d: DevourState<F, P> };

const tell = (g: G, e: DevourBeat) => g.look.boss('titanDevour', e);

export interface Devour<P = PizzaState> {
  p: P;
  /** Still pulling (not choked, not gulped). */
  readonly pulling: boolean;
  /** Break off now (phase change, his death, the wave's end): the pizza goes back and the head sinks. */
  abort(): void;
}

const eOut = (x: number) => 1 - (1 - x) * (1 - x);
const eIn = (x: number) => x * x;
const eIn3 = (x: number) => x * x * x;
export const backOut = (x: number, s = 1.70158) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);

/** How hard it's sucking at time t. */
export function suckAmt(d: DevourState, t: number): number {
  const { T, st } = d;
  let s = ramp(t, T.suck, T.suck + 0.35);
  if (st.freedAt > 0) s *= 1 - ramp(t, st.freedAt, st.freedAt + 0.12);
  if (st.eaten) s *= 1 - ramp(t, T.win, T.win + 0.1);
  return s;
}

function headY(d: DevourState, t: number): number {
  const { T, st } = d;
  let y = REST + DROP;
  if (t >= T.riseA) y = REST + DROP * (1 - backOut(eOut(ramp(t, T.riseA, T.riseB)), 0.9));
  // it draws itself up for the breath, and heaves with it
  y -= 14 * S * ramp(t, T.prep, T.suck) * (1 - ramp(t, T.suck, T.suck + 0.4) * 0.5);
  if (t > T.suck) y += Math.sin((t - T.suck) * 7) * 3 * S * suckAmt(d, t);
  if (st.freedAt > 0 && !st.quiet) {
    const k = t - st.freedAt;
    if (k < 0.45) y -= 34 * S * Math.sin((k / 0.45) * Math.PI);
  }
  if (t >= T.sinkA) y += (DROP + 80) * eIn3(ramp(t, T.sinkA, T.sinkB));
  return y + st.jolt;
}

function openAmt(d: DevourState, t: number): number {
  const { T, st } = d;
  let op = 0.3 * eOut(ramp(t, T.prep, T.suck)) + 0.62 * eOut(ramp(t, T.suck, T.suck + 0.22));
  op -= st.clack;
  if (st.freedAt > 0) {
    const k = t - st.freedAt;
    op = Math.max(0, lerp(op, 0, ramp(k, 0, 0.1))) + (k > 0.1 && k < 0.5 && !st.quiet ? 0.12 * Math.sin(((k - 0.1) / 0.4) * Math.PI) : 0);
  }
  if (st.eaten) {
    const k = t - T.win;
    // chomp shut; then spit the leftover back; then a satisfied chew
    if (k < 0.1) op = lerp(0.92, 0, k / 0.1);
    else if (k < 0.32) op = 0.04;
    else if (k < 0.5) op = lerp(0.04, 0.55, eOut((k - 0.32) / 0.18));
    else if (k < 0.72) op = lerp(0.55, 0, eIn((k - 0.5) / 0.22));
    else op = 0.08 + 0.1 * Math.max(0, Math.sin((k - 0.72) * 10));
  }
  if (t > T.sinkA) op *= 1 - ramp(t, T.sinkA, T.sinkA + 0.3);
  return clamp(op, 0, 1);
}

export function startDevour<F extends FootState, P extends PizzaState>(g: G, o: DevourOpts<F, P>): Devour<P> {
  const p = o.p;
  const hx = HEAD_X(p.x);
  const ridge = ridgeAt(hx);

  // ——— the timeline (seconds since it started) ———
  const T: DevourTimes = { rumble: 0, riseA: 0.45, riseB: 1.8, ignite: 1.1, prep: 1.8, suck: 2.25, slide: 2.37, win: 2.25 + o.sec, sinkA: Infinity, sinkB: Infinity, end: Infinity };
  const setSink = (at: number) => {
    T.sinkA = at;
    T.sinkB = at + 1.15;
    T.end = T.sinkB + 0.85;
  };
  setSink(T.win + 1.75);
  const d: DevourState<F, P> = {
    p,
    boss: o.boss,
    hx,
    ridge,
    T,
    st: { t: 0, u: 0, hicc: 0, left: o.hits, rotV: 0, rot: 0, jolt: 0, joltV: 0, clack: 0, freedAt: -1, fromU: 0, quiet: false, eaten: false, spat: false, landed: false, take: 0 },
    hy: REST + DROP,
    rot: 0,
    curJ: 0,
    op: 0,
    suck: 0,
    mouth: [hx, ridge - 18],
    live: true,
    done: false,
  };
  const st = d.st;
  const boss = o.boss;
  // (its pieces, the rumble and the rising sound)
  tell(g, { beat: 'devourStart', d });

  // ——— the hit area: the head itself, above the pit's edge ———
  const canHit = () => d.live && st.freedAt < 0 && !st.eaten && st.t > T.riseA + 0.55;
  g.addClickable({
    get x() {
      return hx;
    },
    get y() {
      return clamp(d.hy - 40, 120, ridge - 80);
    },
    r: 0,
    // (over every other prop: the head is the one thing to hit while it's up)
    priority: 3,
    label: 'kronos head',
    contains: (x, y) => {
      if (y > ridgeAt(x) - 4) return false;
      // (Kronos stands in front of his head: a click on him is his, not the head's)
      if (boss?.alive && Math.abs(x - boss.x) < boss.shape.halfWidth * boss.scale * 0.9 && y < boss.y && y > boss.y - boss.shape.footHeight * boss.scale) return false;
      const dx = x - hx;
      const dy = y - d.hy;
      const c = Math.cos(-d.rot);
      const s = Math.sin(-d.rot);
      return onHead((dx * c - dy * s) / S, (dx * s + dy * c) / S, d.curJ);
    },
    alive: canHit,
    hit: () => {
      if (!canHit()) return;
      const t = st.t;
      st.left--;
      st.rotV += (st.left % 2 ? 1 : -1) * 0.9;
      st.joltV -= 260 * S * 0.5;
      st.clack = 0.22;
      st.hicc = 0.14;
      const pp = g.peel.pos;
      const hxp = clamp(pp.x, hx - 480, hx + 480);
      const hyp = Math.min(pp.y, ridgeAt(hxp) - 30);
      const crit = st.left <= 0;
      tell(g, { beat: 'headHit', d, x: hxp, y: hyp, crit });
      if (!crit) return;
      // it chokes on its breath: the suction breaks and the pizza springs back
      release(t, false);
      st.rotV += -2.4;
      tell(g, { beat: 'choked', d });
      o.onChoked();
    },
  });

  /** The suction breaks (choked, or broken off): what's in the air drops, the pizza springs back, the head sinks. */
  const release = (t: number, quiet: boolean) => {
    if (st.freedAt > 0 || st.eaten) return;
    // (never 0: -1 is "not freed")
    st.freedAt = Math.max(t, 1e-4);
    st.quiet = quiet;
    st.fromU = st.u;
    setSink(t + (quiet ? 0.35 : 0.95));
    tell(g, { beat: 'released', d });
  };

  const chomp = () => {
    st.eaten = true;
    st.take = Math.max(0, Math.min(p.slices, o.take()));
    // (the bite shows on the leftover as it's spat back: the brain takes the slices for real when it lands)
    tell(g, { beat: 'chomp', d });
  };

  const land = () => {
    st.landed = true;
    // (home, it's drawn as it really is) and the brain takes the bite for real (its fx, its rules)
    tell(g, { beat: 'landing', d });
    let gulped = false;
    if (!p.dead && g.inWave()) {
      o.onGulp(st.take);
      gulped = true;
    }
    tell(g, { beat: 'landed', d, gulped });
  };

  // (it steps with the world: a ticker on the game clock, so the pull and the gulp land on the same steps at any frame rate)
  let ticker: ClockTween | null = null;
  const finish = () => {
    if (d.done) return;
    d.done = true;
    d.live = false;
    ticker?.remove();
    tell(g, { beat: 'devourEnd', d });
    o.onDone();
  };

  // ——— each step ———
  const t0 = g.clock.now;
  let last = t0;
  const tick = () => {
    const now = g.clock.now;
    // (the timeline runs on game time, so the window is the same however choppy the steps; the motion steps are
    // capped so a long step doesn't fling things)
    const dt = Math.min(0.05, Math.max(0, now - last));
    last = now;
    if (now - t0 <= st.t && st.t > 0) return;
    st.t = now - t0;
    const t = st.t;
    if (t >= T.end) return finish();
    // its pizza can go (another's stomp, a perk): it lets go
    if (p.dead && st.freedAt < 0 && !st.eaten) release(t, true);

    const suck = suckAmt(d, t);
    // the pull: steady, tightening, reaching the mouth at the gulp; each whack jerks it back a little
    if (st.freedAt < 0 && !st.eaten && t > T.slide) {
      const target = Math.pow(sat((t - T.slide) / (T.win - T.slide)), 1.45);
      st.u += (target - st.u) * Math.min(1, dt * 14);
      if (st.hicc > 0) {
        st.u -= (0.05 * dt) / 0.14;
        st.hicc -= dt;
      }
      st.u = clamp(st.u, 0, 1);
      if (st.u > 0.002) tell(g, { beat: 'take', d });
    }
    if (!st.eaten && st.freedAt < 0 && t >= T.win) chomp();
    // springs
    st.rotV += -st.rot * 120 * dt - st.rotV * 9 * dt;
    st.rot += st.rotV * dt;
    st.joltV += -st.jolt * 180 * dt - st.joltV * 14 * dt;
    st.jolt += st.joltV * dt;
    st.clack = Math.max(0, st.clack - dt * 1.4);

    d.hy = headY(d, t);
    d.op = openAmt(d, t);
    d.suck = suck;
    const m0 = mouthGeom(d.op, suck, 0);
    d.curJ = m0.J;
    d.mouth = [hx, Math.min(d.hy + (m0.cy + m0.J * 0.15) * S, ridge - 18)];
    d.rot = st.rot * 0.06 + (st.freedAt > 0 && !st.quiet ? -0.14 * Math.sin(Math.min(1, (t - st.freedAt) / 0.9) * Math.PI) : 0);
    tell(g, { beat: 'devourStep', d, dt });
    // the gulp: the leftover is spat back and lands on its spot
    if (st.eaten && !st.landed && !p.removed) {
      const k = t - T.win;
      if (k >= SPIT_AT && !st.spat) {
        st.spat = true;
        tell(g, { beat: 'spit', d });
      }
      if (k >= LAND_AT) land();
    }
    tell(g, { beat: 'devourDraw', d, dt });
  };
  const dev: Devour<P> = {
    p,
    get pulling() {
      return st.freedAt < 0 && !st.eaten;
    },
    abort: () => {
      if (d.done) return;
      if (st.freedAt < 0 && !st.eaten) release(st.t, true);
      else if (st.eaten && !st.landed) {
        land();
        setSink(Math.min(T.sinkA, st.t));
      } else setSink(Math.min(T.sinkA, st.t));
    },
  };
  ticker = g.clock.timer({ delay: 16, loop: true, callback: tick });
  return dev;
}
