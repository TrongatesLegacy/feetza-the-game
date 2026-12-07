// The fights of Stages 10–12, in the core: Milkshake Max, the Queen of the Rink,
// the Lumberjack, the Yeti Ski Boot, the Zombie Loafer (id poltergeist) and the Phantom King. Each is a brain with the
// `Game` as its arena: its moves are timelines on the game clock, its props core clickables, its outcomes commands on
// the game; each moment it names is a beat (`<Fight>Beat` below) whose choreography is
// src/game/view/bosses/act2b.ts. Shared helpers and the heat's scaling are src/core/bosses/kit.ts; of the helpers
// below, the act's lane fall and its bin are shared with Act 7 and Act 8's fights (src/core/bosses/act7.ts, act8.ts,
// jormungandr.ts), the Loafer's zombies are only these six's. This batch's props are drawn in src/content/props/act2b.ts.
//
// Gameplay randomness is rng.play (through the kit's `rnd` and the rng module's `shuffle`); the sick pizza's groan is
// the core's cosmetic draw (rng.look, `say`); the view's cosmetic randomness is its own.

import { runHeatRank, zombieRevive, zombieReviveText } from '../../game/heatRules';
import type { ClockTween } from '../clock';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import { rng, say, shuffle } from '../rng';
import { canZombify } from '../zombify';
import type { FightGame } from './beats';
import { type Brain, Every } from './brain';
import { type Mark, type Prop, type PropState, type Takeover, dropOn, heat, hitProp, hitWindup, laneOf, mark, retreat, rnd, screenSplat, shield, takeLane, throwAtPeel, windup } from './kit';
import { Trait } from '../../effects/trait';

type G = FightGame;
type Foot = FootState;
type Pizza = PizzaState;

// ——— Batch helpers ———

/** Things a fight has put on the table, cleared together when the boss goes down. */
export class Bin {
  private items = new Set<() => void>();
  /** Track a cleanup; returns a function that runs it now and forgets it. */
  add(fn: () => void): () => void {
    this.items.add(fn);
    return () => {
      if (!this.items.delete(fn)) return;
      fn();
    };
  }
  flush(): void {
    const all = [...this.items];
    this.items.clear();
    for (const fn of all) fn();
  }
}

/** One lane per pizza, left to right (set-pieces sweep the table in this order). */
const lanePizzas = (g: G) => [...g.alivePizzas()].sort((p, q) => p.x - q.x);

export interface FallOpts {
  key: string;
  scale: number;
  /** Seconds it wobbles at the top before it starts to fall (it can already be smacked). */
  warn: number;
  /** Seconds to fall from the top to the pizza. */
  fall: number;
  hits?: number;
  /** Degrees per frame while it falls. */
  spin?: number;
  /** Side-to-side buzz in px (chainsaws). */
  jitter?: number;
  /** Where it starts (screen y). */
  fromY?: number;
  /** Half the hit box (px). */
  halfW: number;
  halfH: number;
  /** Lane glow colour. */
  color: number;
  label?: string;
  /** Where the hit-count badge sits, from the prop's centre (on its body, so it never hides under the HUD). */
  badgeDy?: number;
  onLand(p: Pizza): void;
  /** Called once it's gone either way (smashed, landed or cleared). */
  onEnd?(): void;
}

/** Something coming down a pizza's lane (laneFall): its pizza, its numbers, its prop and how far it has come. */
export interface Fall<P = PizzaState> {
  p: P;
  o: FallOpts;
  /** Its top (where it wobbles) and the seconds it takes in all. */
  top: number;
  total: number;
  /** 0..1 over `total`. */
  st: { t: number };
  prop: PropState | null;
  ret: Mark;
}

/** The act's shared moments: a lane fall's warning (the lit lane, its chevrons and the shadow on the pizza), drawn as it
 *  comes down, gone (the warning fades), and landed. */
export type Act2bBeat<P = PizzaState> =
  | { beat: 'fall'; fl: Fall<P> }
  /** (`first`: its warning drawn as it appears, at the top of the lane) */
  | { beat: 'fallAt'; fl: Fall<P>; first: boolean }
  | { beat: 'fallEnd'; fl: Fall<P> }
  | { beat: 'fallLanded'; fl: Fall<P>; x: number; y: number };

const act = (g: G, e: Act2bBeat) => g.look.boss('act2b', e);

/** Game y below the boss bar and its move line: anything the player must hit starts below this. */
const SAFE_TOP = 260;

/** Something comes down a pizza's lane. It drops in just under the boss bar and wobbles there while a
 * lane column (with chevrons pointing at the pizza) and a reticle warn; then it falls at a steady speed
 * while its shadow on the pizza grows. Smack it (once, unless `hits` says more) before it lands. */
export function laneFall(g: G, p: Pizza, o: FallOpts, bin: Bin): void {
  const x0 = p.x;
  // the whole prop starts below the boss bar, so the thing to hit is never hidden behind the HUD
  const top = Math.max(o.fromY ?? 0, SAFE_TOP + o.halfH);
  const total = o.warn + o.fall;
  const endY = () => p.surfaceY - 40;
  const ret = mark(g, 'p_reticle', x0, p.surfaceY - 30, total, 0.6);
  const st = { t: 0 };
  const fl: Fall = { p, o, top, total, st, prop: null, ret: ret.m };
  act(g, { beat: 'fall', fl });
  const yAt = () => {
    const s = st.t * total;
    // drops in from just above its start (eased), wobbles, then falls straight down
    if (s < o.warn) return top - 120 * Math.pow(1 - Math.min(1, s / 0.3), 3);
    return top + (endY() - top) * ((s - o.warn) / o.fall);
  };
  let ended = false;
  let tw: ClockTween | null = null;
  const finish = (smashed: boolean) => {
    if (ended) return;
    ended = true;
    tw?.remove();
    // the lane warning fades out rather than vanishing
    act(g, { beat: 'fallEnd', fl });
    if (!smashed) prop.destroy();
    o.onEnd?.();
  };
  const prop: Prop = hitProp(g, {
    key: o.key,
    x: x0,
    y: top - 120,
    scale: o.scale,
    hits: o.hits ?? 1,
    contains: (px, py) => Math.abs(px - prop.at.x) < o.halfW && Math.abs(py - prop.at.y) < o.halfH,
    follow: () => ({ x: p.x + (o.jitter ? (rng.play() - 0.5) * o.jitter : 0), y: yAt() }),
    label: o.label ?? 'SMASHED!',
    badgeDy: o.badgeDy ?? 0,
    onClear: () => finish(true),
  });
  fl.prop = prop.p;
  const forget = bin.add(() => finish(false));
  act(g, { beat: 'fallAt', fl, first: true });
  tw = g.clock.tween({
    targets: st,
    t: 1,
    duration: total * 1000,
    ease: 'Linear',
    onUpdate: () => {
      // the lane follows its pizza if the table re-lays out mid-fall
      act(g, { beat: 'fallAt', fl, first: false });
    },
    onComplete: () => {
      tw = null;
      if (ended) return;
      const x = prop.at.x;
      const y = prop.at.y;
      forget();
      if (!g.inWave() || p.dead) return;
      act(g, { beat: 'fallLanded', fl, x, y });
      o.onLand(p);
    },
  });
}

// ——— 19. MILKSHAKE MAX (mini-boss) ———

/** Where the hot-water bowl sits: the right-hand end of the table, clear of the pizzas. */
export const BOWL = { x: 1815, y: 690, r: 115 };
/** Seconds the peel must hover over the bowl to warm up. */
export const WARM_HOLD = 0.6;
/** Seconds the warm-up keeps the next brain freeze off. */
const WARM_SEC = 7;

/** A straw slurping a pizza (Bottoms Up): its pizza, its prop, the slurp's time, and how far it has dropped in. */
export interface Straw<P = PizzaState> {
  p: P;
  prop: PropState | null;
  /** The straw's drop into the pizza (0..1): the view tweens it, as it always did (a picture's timing the straw's place
   *  follows: stage 7 puts it on the clock). */
  st: { k: number };
  scale: number;
  /** Seconds it has slurped, and in all. */
  t: number;
  sec: number;
  /** Still the straw in the pizza. */
  on: boolean;
}

/** The hot-water bowl and the peel's warm-up (what the view draws each step). */
export interface Bowl<P = PizzaState> {
  hold: number;
  warm: number;
  freezing: boolean;
  sucking: Straw<P> | null;
}

export type MilkshakeBeat<F = FootState, P = PizzaState> =
  /** The bowl appears, and goes with the fight. */
  | { beat: 'bowl'; b: Bowl<P> }
  | { beat: 'bowlGone'; b: Bowl<P> }
  /** Each step: the warm-up ring, the bowl's glow, the warmth on the peel, the straw's level, the steam. */
  | { beat: 'bowlTick'; b: Bowl<P>; dt: number }
  /** The peel warmed up (`slowed`: it melted a brain freeze). */
  | { beat: 'warmed'; slowed: boolean }
  /** Brain freeze: the wind-up, its end, then stopped by the warmth or landed. */
  | { beat: 'freeze'; f: F; b: Bowl<P>; sec: number }
  | { beat: 'freezeEnd'; f: F }
  | { beat: 'tooWarm' }
  | { beat: 'frozen' }
  /** Bottoms up: the straw drops in (the view tweens its drop), planted (the pizza wobbles, the milkshake shows),
   *  slurping, snapped, and over. */
  | { beat: 'bottomsUp'; w: Straw<P> }
  | { beat: 'straw'; w: Straw<P> }
  | { beat: 'slurp'; w: Straw<P> }
  | { beat: 'snapped' }
  | { beat: 'strawEnd'; w: Straw<P> };

const msBeat = (g: G, e: MilkshakeBeat) => g.look.boss('milkshake', e);

/** The straw's tube on its canvas (src/content/props/act2b.ts's STRAW): its height and where its mouth sits. */
const STRAW_CH = 800;
const STRAW_MOUTH = 772;

const milkshake = (): Brain<G> => {
  const bin = new Bin();
  let ready = false;
  const freeze = new Every(7, 4);
  const straw = new Every(9, 3);
  const b: Bowl = { hold: 0, warm: 0, freezing: false, sucking: null };
  let sucking: { lane: Takeover; prop: Prop; p: Pizza; w: Straw; dripT: number } | null = null;

  const setup = (g: G) => {
    ready = true;
    const h = heat(g);
    freeze.every = h.cooldown(7);
    straw.every = h.cooldown(9);
    msBeat(g, { beat: 'bowl', b });
    bin.add(() => msBeat(g, { beat: 'bowlGone', b }));
  };

  const endStraw = (f: Foot, g: G) => {
    if (!sucking) return;
    const s = sucking;
    sucking = null;
    b.sucking = null;
    s.w.on = false;
    msBeat(g, { beat: 'strawEnd', w: s.w });
    s.lane.release();
    shield(g, f, false);
    straw.t = straw.every;
  };

  return {
    names: ['BRAIN FREEZE', 'BOTTOMS UP'],
    info: ['Winds up a brain freeze that slows your peel · hold the peel over the hot water to melt it or stop it', 'Shielded at the top of a lane, it slurps a pizza through a straw · smack the straw before the pizza loses a slice'],
    cards: [
      {
        what: 'It turns icy blue and winds up a brain freeze',
        hit: 'Hold your peel over the hot water to melt it or stop it',
        miss: 'Your peel is slowed for a few seconds',
        show: [{ key: 'p_hotbowl', label: 'Hot water' }],
      },
      {
        what: 'Shielded, it plants a straw in a pizza and slurps',
        hit: 'Snap the straw before the milkshake reaches the top',
        miss: 'That pizza loses a slice',
        show: [
          { key: 'p_straw', label: 'Straw', hits: (h) => h.hits(4) },
          { key: 'p_hotbowl', label: 'Hot water' },
        ],
      },
    ],
    // the bowl keeps working while the boss is stunned (its freeze timer still runs)
    upkeep: (_f, dt, g) => {
      if (!ready) setup(g);
      // ——— the hot-water bowl: hover the peel over it to warm up (melts a freeze, or stops the next one) ———
      const pp = g.peel.pos;
      const over = Math.hypot(pp.x - BOWL.x, pp.y - BOWL.y) < BOWL.r;
      b.hold = over ? b.hold + dt : 0;
      if (b.hold >= WARM_HOLD) {
        b.hold = 0;
        const slowed = g.peel.slowT > 0;
        // (it ends the slow: the peel's own step clears its tint on the next tick)
        if (slowed) g.peel.slowT = 0.001;
        if (slowed || b.warm <= 0) msBeat(g, { beat: 'warmed', slowed });
        b.warm = WARM_SEC;
      }
      b.warm = Math.max(0, b.warm - dt);
      // the milkshake climbs the straw as it slurps: when it reaches the top, the pizza loses a slice
      if (sucking) sucking.w.t += dt;
      msBeat(g, { beat: 'bowlTick', b, dt });
    },
    update: (f, dt, g) => {
      const h = heat(g);

      // ——— Brain freeze: a long, readable wind-up (time to reach the bowl); hitting the boss doesn't stop it ———
      if (!b.freezing && !sucking && freeze.tick(dt)) {
        b.freezing = true;
        const sec = h.windup(2);
        msBeat(g, { beat: 'freeze', f, b, sec });
        g.clock.after(sec * 1000, () => {
          b.freezing = false;
          msBeat(g, { beat: 'freezeEnd', f });
          if (!f.alive || !g.inWave()) return;
          if (b.warm > 0) {
            b.warm = 0;
            msBeat(g, { beat: 'tooWarm' });
            return;
          }
          g.peel.slow(h.stun(4));
          msBeat(g, { beat: 'frozen' });
        });
      }

      // ——— Bottoms up: it takes a lane, shields up, and a big straw slurps the pizza below ———
      if (f.phase >= 2 && !sucking && !b.freezing && straw.tick(dt)) {
        const lane = takeLane(g, f);
        if (!lane) return;
        const p = lane.p;
        shield(g, f, true);
        const s = 0.95;
        const sec = h.windup(6) + 0.5;
        // the straw's mouth sits in the pizza; the rest runs up out of sight behind the boss
        const bottom = () => p.surfaceY + 10;
        const centre = () => bottom() - (STRAW_MOUTH - STRAW_CH / 2) * s;
        const w: Straw = { p, prop: null, st: { k: 0 }, scale: s, t: 0, sec, on: true };
        const st = w.st;
        msBeat(g, { beat: 'bottomsUp', w });
        const prop = hitProp(g, {
          key: 'p_straw',
          x: p.x,
          y: -400,
          scale: s,
          hits: h.hits(4),
          sec,
          // it drops from above the boss down into the pizza, then stays planted in it
          follow: () => ({ x: p.x, y: centre() - (1 - st.k) * 800 }),
          contains: (px, py) => Math.abs(px - p.x) < 100 && py > bottom() - 700 && py < bottom() + 10,
          badgeDy: 200,
          label: 'STRAW SNAPPED!',
          onClear: () => {
            endStraw(f, g);
            f.stun(1.5);
            msBeat(g, { beat: 'snapped' });
          },
          onFail: () => {
            endStraw(f, g);
            if (!p.dead && g.inWave()) g.combat.hitPizza(p, h.slices(1), 'SLURPED!', '#ff9ad8');
          },
        });
        w.prop = prop.p;
        msBeat(g, { beat: 'straw', w });
        sucking = { lane, prop, p, w, dripT: 0.9 };
        b.sucking = w;
        bin.add(() => {
          prop.destroy();
          endStraw(f, g);
        });
        return;
      }
      // slurp: pink drops ride up the straw while it sucks
      if (sucking) {
        const s = sucking;
        if (s.p.dead) {
          s.prop.destroy();
          endStraw(f, g);
          return;
        }
        s.dripT -= dt;
        if (s.dripT <= 0 && s.w.t > 0.95) {
          s.dripT = 0.18;
          msBeat(g, { beat: 'slurp', w: s.w });
        }
      }
    },
    onDeath: (f, g) => {
      bin.flush();
      endStraw(f, g);
    },
  };
};

// ——— 20. QUEEN OF THE RINK (boss) ———

export type RinkQueenBeat<P = PizzaState> =
  /** A puck slapped at the peel; the SHUFFLE whistle; the pizzas rolled to their new places; a dash's line marked;
   *  the dash itself (neon speed lines across the line). */
  | { beat: 'puck' }
  | { beat: 'whistle'; ps: P[] }
  | { beat: 'rolled'; ps: P[] }
  | { beat: 'dashMark' }
  | { beat: 'dash'; line: P[] };

const rqBeat = (g: G, e: RinkQueenBeat) => g.look.boss('rinkqueen', e);

const rinkqueen = (): Brain<G> => {
  const shuffleT = new Every(7, 2);
  const dash = new Every(6.5, 3);
  const puck = new Every(4.5, 3);
  // never a shuffle and a dash wind-up at the same moment
  let busy = 0;
  return {
    names: ['PUCK SHOT', 'ROLLING PIZZAS', 'SPEED DASH'],
    info: ['Shoots pucks at your peel · smack them back for damage', 'Whistles, then shuffles the pizzas around · follow the pizzas as they roll', 'Marks a line of pizzas and dashes through them · smack her 3 times during the wind-up'],
    cards: [
      {
        what: 'She slaps pucks straight at your peel',
        hit: 'Smack each puck back at her for damage',
        miss: 'Your peel is stunned for a moment',
        show: [{ key: 'p_puck', label: 'Puck', hits: 1 }],
      },
      {
        what: 'She whistles, then the pizzas roll and swap places',
        hit: 'Keep your eye on the pizzas as they roll',
        miss: 'Lose track and you’ll guard the wrong pizza',
        icon: '🔀',
      },
      {
        what: 'She marks a line of pizzas and winds up a dash',
        hit: 'Smack her 3 times during the wind-up',
        miss: 'She dashes through the line: each pizza loses a slice',
        show: [{ key: '@boss', label: 'Rink Queen', hits: 3 }],
      },
    ],
    update: (f, dt, g) => {
      const h = heat(g);
      busy -= dt;
      // her moves come round faster on hotter heats
      const cd = h.cooldown(1);
      puck.every = 4.5 * cd;
      shuffleT.every = 7 * cd;
      dash.every = 6.5 * cd;
      if (f.phase === 1 && puck.tick(dt)) {
        throwAtPeel(g, 'p_puck', { x: f.x, y: f.cy }, 1.2, () => g.peel.stun(0.8, 'PUCKED!'), () => g.combat.damageFoot(f, Math.round(f.maxHp * 0.025), 'SLAPSHOT!'), 12, { scale: 0.75 });
        rqBeat(g, { beat: 'puck' });
      }
      if (f.phase >= 2 && busy <= 0 && !f.brain.windup && shuffleT.tick(dt)) {
        busy = 2.4;
        rqBeat(g, { beat: 'whistle', ps: g.alivePizzas() });
        g.clock.after(1000, () => {
          if (!f.alive || !g.inWave()) return;
          // the pizzas trade places; lanes re-place themselves on the new x positions
          const ps = g.pizzas;
          const xs = shuffle(ps.map((p) => p.x));
          ps.forEach((p, i) => (p.x = xs[i]));
          rqBeat(g, { beat: 'rolled', ps });
          ps.sort((p, q) => p.x - q.x);
        });
      }
      if (f.phase >= 3 && busy <= 0 && dash.tick(dt)) {
        const ps = lanePizzas(g);
        const start = Math.floor(rng.play() * Math.max(1, ps.length - 2));
        const line = ps.slice(start, start + 3);
        if (!line.length) return;
        const sec = h.windup(1.3);
        busy = sec + 0.6;
        for (const p of line) mark(g, 'p_reticle', p.x, p.surfaceY - 20, sec, 0.7);
        rqBeat(g, { beat: 'dashMark' });
        windup(g, f, sec, 'SPEED DASH!', 3, () => {
          for (const [i, p] of line.entries()) g.clock.after(i * 140, () => !p.dead && f.alive && g.inWave() && g.combat.hitPizza(p, 1, 'DASHED!', '#ff4fd8'));
          rqBeat(g, { beat: 'dash', line });
        });
      }
    },
    onSmacked: (f, g) => {
      hitWindup(g, f, 1);
      return false;
    },
  };
};

// ——— 21. THE LUMBERJACK (mini-boss) ———

export type LumberjackBeat<P = PizzaState> =
  /** Timber (a chainsaw down each lane); a saw sent down; a saw's bite. Double Chop; he visits a lane; an axe; its
   *  thunk. */
  | { beat: 'timber' }
  | { beat: 'saw' }
  | { beat: 'sawBite' }
  | { beat: 'doubleChop' }
  | { beat: 'chop'; p: P }
  | { beat: 'axe' }
  | { beat: 'thunk' };

const ljBeat = (g: G, e: LumberjackBeat) => g.look.boss('lumberjack', e);

const lumberjack = (): Brain<G> => {
  const bin = new Bin();
  const next = new Every(9, 3);
  let end: (() => void) | null = null;
  const stop = (f: Foot) => {
    end?.();
    end = null;
    f.pinned = false;
  };
  return {
    names: ['TIMBER', 'DOUBLE CHOP'],
    info: ['Feet back off and a chainsaw comes down each lane in turn · smack each saw once before it reaches the pizza', 'Feet back off and he drops two axes in each lane he visits · smack every axe once'],
    cards: [
      {
        what: 'Feet back off and a chainsaw comes down each lane in turn',
        hit: 'Smack each chainsaw before it reaches the pizza',
        miss: 'It saws that pizza in half',
        show: [{ key: 'p_chainsaw', label: 'Chainsaw', hits: 1 }],
      },
      {
        what: 'Feet back off and he drops two axes in each lane',
        hit: 'Smack every axe before it lands',
        miss: 'That pizza loses a slice',
        show: [{ key: 'p_axe', label: 'Axe', hits: 1 }],
      },
    ],
    update: (f, dt, g) => {
      const h = heat(g);
      if (end || !next.tick(dt)) return;
      next.every = h.cooldown(9);
      const lanes = lanePizzas(g);
      if (!lanes.length) return;
      // the set-piece: every foot (the boss too) waits at the top while the blades come down
      end = retreat(g);
      f.pinned = true;
      let left = 0;
      const done = () => {
        left--;
        if (left <= 0) {
          stop(f);
          next.t = next.every;
        }
      };
      if (f.phase === 1) {
        // Timber: a chainsaw down each lane in turn; one that gets through takes half the pizza
        ljBeat(g, { beat: 'timber' });
        left = lanes.length;
        lanes.forEach((p, i) => {
          g.clock.after((0.6 + i * h.windup(1.1)) * 1000, () => {
            if (!end) return;
            if (p.dead) return done();
            laneFall(
              g,
              p,
              {
                key: 'p_chainsaw',
                scale: 0.9,
                warn: h.windup(0.8),
                fall: h.windup(2.4),
                jitter: 6,
                halfW: 90,
                halfH: 150,
                badgeDy: -75,
                color: 0xff8a2a,
                label: 'SAW STOPPED!',
                onLand: (q) => {
                  g.combat.hitPizza(q, Math.max(1, Math.floor(q.slices / 2)), 'SAWN IN HALF!', '#ff8a2a');
                  ljBeat(g, { beat: 'sawBite' });
                },
                onEnd: done,
              },
              bin,
            );
            ljBeat(g, { beat: 'saw' });
          });
        });
        return;
      }
      // Double Chop: he visits lanes at random and drops two axes in each, one after the other
      ljBeat(g, { beat: 'doubleChop' });
      const visits = shuffle([...lanes]);
      left = visits.length * 2;
      const gap = h.windup(0.6);
      // he glides over to the lane first (about a second), then lets go
      const stay = h.windup(1.4) + gap + 0.5;
      visits.forEach((p, i) => {
        const at = (0.4 + i * stay) * 1000;
        g.clock.after(at, () => {
          if (!end || p.dead) return;
          // move over the lane (he waits at the top of it), then let go
          f.target = p;
          ljBeat(g, { beat: 'chop', p });
        });
        for (const k of [0, 1]) {
          g.clock.after(at + (1.2 + k * gap) * 1000, () => {
            if (!end) return;
            if (p.dead || !f.alive) return done();
            laneFall(
              g,
              p,
              {
                key: 'p_axe',
                scale: 0.85,
                warn: h.windup(0.5),
                fall: h.windup(1.8),
                spin: 9,
                halfW: 90,
                halfH: 115,
                color: 0xff6a3a,
                label: 'BLOCKED!',
                onLand: (q) => {
                  g.combat.hitPizza(q, h.slices(1), 'CHOPPED!', '#e0a868');
                  ljBeat(g, { beat: 'thunk' });
                },
                onEnd: done,
              },
              bin,
            );
            ljBeat(g, { beat: 'axe' });
          });
        }
      });
    },
    onDeath: (f) => {
      bin.flush();
      stop(f);
    },
  };
};

// ——— 22. THE YETI SKI BOOT (boss) ———

export type YetiBeat<P = PizzaState> =
  /** An icicle sent down; it iced a pizza's perk. A snowball at the peel (`soft`: the avalanche's quieter whoosh);
   *  shattered out of the air. The avalanche. A big snowball buried a pizza. */
  | { beat: 'icicle' }
  | { beat: 'iced'; p: P }
  | { beat: 'snowball'; soft: boolean }
  | { beat: 'shattered' }
  | { beat: 'avalanche' }
  | { beat: 'buried' };

const yeBeat = (g: G, e: YetiBeat) => g.look.boss('yeti', e);

const yeti = (): Brain<G> => {
  const bin = new Bin();
  const ball = new Every(4, 2);
  const icicle = new Every(5.5, 3);
  const avalanche = new Every(13, 3);
  let end: (() => void) | null = null;
  const stop = (f: Foot) => {
    end?.();
    end = null;
    f.pinned = false;
  };
  return {
    names: ['ICICLES', 'SNOWBALLS', 'AVALANCHE'],
    info: ["Drops icicles on the pizza below it: a hit freezes the pizza's perk · smack them as they fall", 'Throws snowballs at your peel · smack them out of the air', 'Feet back off and big snowballs roll down every lane twice · smack each one before it lands'],
    cards: [
      {
        what: 'It drops icicles on the pizza below it',
        hit: 'Smack each icicle as it falls',
        miss: 'That pizza’s perk freezes for a while',
        show: [
          { key: 'p_icicle', label: 'Icicle', hits: 1 },
          // (its crew, BOSS_CREW: the penguins waddle down with its party)
          { key: '@foot:penguin', label: 'Penguin Paddlers', crew: true },
        ],
      },
      {
        what: 'It hurls snowballs at your peel',
        hit: 'Smack each snowball out of the air',
        miss: 'Your peel is frozen for a moment',
        show: [{ key: 'p_yetiball', label: 'Snowball', hits: 1 }],
      },
      {
        what: 'Feet back off and big snowballs roll down every lane, twice',
        hit: 'Smack each big snowball before it lands',
        miss: 'That pizza loses a slice and its perk freezes',
        show: [
          { key: 'p_bigsnow', label: 'Big snowball', hits: 1 },
          { key: 'p_yetiball', label: 'Snowball', hits: 1 },
        ],
      },
    ],
    update: (f, dt, g) => {
      const h = heat(g);
      if (f.phase === 1 && icicle.tick(dt)) {
        icicle.every = h.cooldown(4.5);
        const p = laneOf(g, f);
        if (p) {
          yeBeat(g, { beat: 'icicle' });
          laneFall(
            g,
            p,
            {
              key: 'p_icicle',
              scale: 0.85,
              warn: h.windup(0.7),
              fall: h.windup(1.6),
              halfW: 80,
              halfH: 115,
              badgeDy: -50,
              color: 0x5ab8ff,
              label: 'SHATTERED!',
              // no slices: it ices the perk instead
              onLand: (q) => {
                g.freezePerk(q, h.stun(6));
                yeBeat(g, { beat: 'iced', p: q });
              },
            },
            bin,
          );
        }
      }
      // snowballs at the peel (paused while an avalanche is coming down)
      if (f.phase >= 2 && !end && ball.tick(dt)) {
        throwAtPeel(g, 'p_yetiball', { x: f.x, y: f.cy }, 1.3, () => g.peel.stun(1, 'FROZEN PEEL!'), () => yeBeat(g, { beat: 'shattered' }), 3, { scale: 0.85 });
        yeBeat(g, { beat: 'snowball', soft: false });
      }
      if (f.phase >= 3 && !end && avalanche.tick(dt)) {
        avalanche.every = h.cooldown(13);
        const lanes = lanePizzas(g);
        if (!lanes.length) return;
        end = retreat(g);
        f.pinned = true;
        yeBeat(g, { beat: 'avalanche' });
        // two passes over every lane, left to right (so a lane's second ball never stacks on its first)
        const order = [...lanes, ...lanes];
        let left = order.length;
        const done = () => {
          left--;
          if (left <= 0) {
            stop(f);
            avalanche.t = avalanche.every;
            ball.t = Math.max(ball.t, 1.5);
          }
        };
        order.forEach((p, i) => {
          g.clock.after((1 + i * h.windup(0.8)) * 1000, () => {
            if (!end) return;
            if (p.dead) return done();
            laneFall(
              g,
              p,
              {
                key: 'p_bigsnow',
                scale: 0.85,
                warn: h.windup(0.6),
                fall: h.windup(2),
                spin: 5,
                halfW: 105,
                halfH: 105,
                color: 0x5ab8ff,
                label: 'SMASHED!',
                onLand: (q) => {
                  g.combat.hitPizza(q, h.slices(1), 'BURIED!', '#cfe0ff');
                  // a fresh freeze, or more time on one already running
                  if (!q.dead) g.freezePerk(q, h.stun(5));
                  yeBeat(g, { beat: 'buried' });
                },
                onEnd: done,
              },
              bin,
            );
            yeBeat(g, { beat: 'snowball', soft: true });
          });
        });
      }
    },
    onDeath: (f) => {
      bin.flush();
      stop(f);
    },
  };
};

// ——— 23. THE ZOMBIE LOAFER (mini-boss, id poltergeist) ———

export const ZOMBIE_TINT = 0xa8d48a;
export const ZOMBIE_GLOW = 0x8adf4a;
export const GROANS = ['URRRGH…', 'BRAAAINS…', 'MMMNNGH…', 'HNNNGH…'];

/** A zombie foot (its art and how it moves are the view's: src/game/zombieArt.ts). */
export interface Zombie<F = FootState, P = PizzaState> {
  o: F;
  /** The side it was bitten from (its wound). */
  side: number;
  /** Armed while it dives: a landed stomp takes one more slice. */
  armed: boolean;
  p: P | null;
  slices: number;
  /** Seconds to its next chance to bite a neighbour (the infection spreads). */
  spreadT: number;
  /** It got back-up-once from the bite (it didn't have it already): taken away again on the cure. */
  gaveRevive: boolean;
}

/** A spreading bite's mark on the foot it's aimed at. */
export interface SpreadMark<F = FootState> {
  t: F;
}

/** Spreading bites: how often each zombie foot gets a chance, the chance, how many can be in flight at once and the
 * most zombie feet there can be, by heat rank (Mild … Inferno). */
const SPREAD = {
  every: [10, 9, 8.5, 8, 8],
  chance: [0.12, 0.22, 0.28, 0.32, 0.36],
  inFlight: [1, 1, 2, 2, 2],
  cap: [3, 4, 5, 6, 6],
};
/** How far (centre to centre, px) a zombie foot reaches for a neighbour: the next lane over, or overlapping. */
const SPREAD_REACH = 380;

/**
 * One Zombie Loafer fight, shared by every Loafer in it (on Hot and up a bite can make a second one). The zombie
 * feet, the spreading bites and the Loafers themselves live here: any Loafer's bite adds to the same zombies, the
 * first Loafer alive runs the zombies each frame, and they're cured only when the last Loafer goes down.
 */
export interface LoaferFight<F = FootState, P = PizzaState> {
  loafers: Set<F>;
  zombies: Map<F, Zombie<F, P>>;
  /** Feet a bite (a Loafer's or a spreading one) is on its way to. */
  targeted: Set<F>;
  /** Spreading bites in flight, and their marks (cleared with the fight). */
  spreads: number;
  /** The spreading bites' marks and the feet they follow. */
  marks: Map<SpreadMark<F>, F>;
  /** A bitten foot is turning into a Loafer (it counts as one already). */
  morphing: number;
}

/** A Loafer's bite on its way: the foot it marked. */
export interface Bite<F = FootState> {
  o: F;
}

/** A coughed-on pizza: it eats its own slices until it's cured. */
export interface Sick<P = PizzaState> {
  p: P;
  prop: Prop;
  munch: Every;
}

/** A cough's cloud on its way to a pizza. */
export interface Cough<F = FootState, P = PizzaState> {
  f: F;
  p: P;
}

export type LoaferBeat<F = FootState, P = PizzaState> =
  /** A fight from before (a scene that restarted): its marks go. */
  | { beat: 'markGone'; m: SpreadMark<F> }
  /** The last Loafer is down and some zombie was still standing. */
  | { beat: 'allCured' }
  /** A foot turned zombie (its art rots from the bite); came round (cured) or let go of (it was gone). */
  | { beat: 'zombified'; fi: LoaferFight<F, P>; z: Zombie<F, P> }
  | { beat: 'zombieCured'; z: Zombie<F, P> }
  | { beat: 'zombieReleased'; z: Zombie<F, P> }
  /** A spreading bite: marked (the zombie rears back), its mark gone, shaken off, the lunge, infected. */
  | { beat: 'spread'; m: SpreadMark<F>; z: Zombie<F, P>; dir: number }
  | { beat: 'shaken'; t: F }
  | { beat: 'lunge'; z: Zombie<F, P>; dir: number }
  | { beat: 'infected'; t: F }
  /** On Hot and up the bitten foot turns into a Loafer: it swells, then bursts into one (`L`). */
  | { beat: 'turning'; z: Zombie<F, P> }
  | { beat: 'morphed'; z: Zombie<F, P> }
  | { beat: 'vanish'; o: F }
  | { beat: 'burst'; o: F; L: F }
  | { beat: 'roar'; L: F }
  /** Each step: green stink off the sick pizza, the bite's reticle on its foot, the spreading marks and the zombie art
   *  being built (the first Loafer alive), a whiff off a zombie foot. */
  | { beat: 'stink'; p: P }
  | { beat: 'biteAt'; b: Bite<F> }
  | { beat: 'zombiesStep'; fi: LoaferFight<F, P> }
  | { beat: 'zombieStink'; o: F }
  /** The bite: marked (its zombie art starts building), its mark gone, no snack, the chomp (`morph`: it's turning),
   *  the heal. */
  | { beat: 'biteMark'; f: F; b: Bite<F> }
  | { beat: 'biteMarkGone'; b: Bite<F> }
  | { beat: 'noSnack'; f: F }
  | { beat: 'chomp'; o: F; morph: boolean }
  | { beat: 'healed'; f: F; heal: number }
  /** The cough: its reticle (`m`), the wind-up and its end, the cloud's flight and landing, the pizza sick (`groan`),
   *  a click on it, a munch, cured (`quiet`: with the fight). */
  | { beat: 'coughMark'; f: F; m: Mark }
  | { beat: 'coughEnd'; f: F }
  | { beat: 'cough'; c: Cough<F, P> }
  | { beat: 'coughLanded'; c: Cough<F, P> }
  | { beat: 'sickGlow'; p: P }
  | { beat: 'sick'; s: Sick<P>; groan: string }
  | { beat: 'sickTick'; s: Sick<P> }
  | { beat: 'coughHit'; p: P }
  | { beat: 'munch'; s: Sick<P> }
  | { beat: 'cured'; s: Sick<P>; quiet: boolean };

const zlBeat = (g: G, e: LoaferBeat) => g.look.boss('poltergeist', e);

const fights = new WeakMap<G, LoaferFight>();

/** The fight `f` is in (a new one when no Loafer of the old one is left on the field: a run that restarted). */
function joinFight(g: G, f: Foot): LoaferFight {
  let fi = fights.get(g);
  if (!fi || (fi.morphing === 0 && ![...fi.loafers].some((l) => l !== f && l.alive && g.feet.includes(l)))) {
    if (fi) for (const m of fi.marks.keys()) zlBeat(g, { beat: 'markGone', m });
    fi = { loafers: new Set(), zombies: new Map(), targeted: new Set(), spreads: 0, marks: new Map(), morphing: 0 };
    fights.set(g, fi);
  }
  fi.loafers.add(f);
  return fi;
}

const loafersAlive = (fi: LoaferFight) => [...fi.loafers].filter((l) => l.alive).length + fi.morphing;

/** No Loafer left (and none on its way): the zombies come round and the fight is over. */
function endIfOver(fi: LoaferFight, g: G): void {
  if (loafersAlive(fi) > 0 || fights.get(g) !== fi) return;
  let any = false;
  for (const [o, z] of fi.zombies) {
    any ||= o.alive;
    unzombify(o, z, g);
  }
  if (any) zlBeat(g, { beat: 'allCured' });
  fi.zombies.clear();
  for (const m of fi.marks.keys()) zlBeat(g, { beat: 'markGone', m });
  fi.marks.clear();
  fi.targeted.clear();
  fi.spreads = 0;
  fights.delete(g);
}

/** The bitten foot turns into a zombie foot: its own art rots (a green infection spreads out of the bite), it
 * convulses, a green puff and the flies arrive, and it groans. Tougher and slower from now on, and it gets back up
 * once. */
function zombify(fi: LoaferFight, o: Foot, g: G, side: number): Zombie {
  const native = o.native(Trait.Revive);
  const z: Zombie = { o, side, armed: false, p: null, slices: 0, spreadT: SPREAD.every[heat(g).rank] * (0.6 + rng.play() * 0.4), gaveRevive: !native };
  fi.zombies.set(o, z);
  // (defeating it counts towards its zombie peel: src/game/peels.ts)
  o.zombified = true;
  if (z.gaveRevive) o.extraTraits.add(Trait.Revive);
  // (it gets back up with a share of its health by heat: half, three quarters on Extra Hot, all on Inferno)
  o.reviveFrac = zombieRevive();
  o.maxHp = Math.round(o.maxHp * 1.5);
  o.hp = Math.round(o.hp * 1.5);
  o.speedMul *= 0.7;
  zlBeat(g, { beat: 'zombified', fi, z });
  return z;
}

/** The last Loafer is down: the foot comes round (its art wipes back from the middle out, with a heal burst). */
function unzombify(o: Foot, z: Zombie, g: G): void {
  o.zombified = false;
  if (z.gaveRevive) o.extraTraits.delete(Trait.Revive);
  o.reviveFrac = 0.5;
  if (!o.alive) {
    zlBeat(g, { beat: 'zombieReleased', z });
    return;
  }
  o.speedMul /= 0.7;
  o.maxHp = Math.round(o.maxHp / 1.5);
  o.hp = Math.min(o.hp, o.maxHp);
  zlBeat(g, { beat: 'zombieCured', z });
}

/** A zombie foot may bite a neighbour (rarely): a green mark on the neighbour while the zombie rears back, then it
 * lunges and the neighbour turns. Smacking either foot in the window shakes it off. Gameplay rng (rng.play). */
function trySpread(fi: LoaferFight, o: Foot, z: Zombie, g: G): void {
  const h = heat(g);
  const r = h.rank;
  if (fi.spreads >= SPREAD.inFlight[r] || fi.zombies.size + fi.spreads >= SPREAD.cap[r]) return;
  if (o.cy < 280 || o.stunT > 0 || rng.play() >= SPREAD.chance[r]) return;
  const near = g.feet
    .filter((t) => t !== o && canZombify(t) && !fi.zombies.has(t) && !fi.targeted.has(t) && t.cy > 280 && t.x > 140 && t.x < 1780 && Math.abs(t.x - o.x) < SPREAD_REACH)
    .sort((p, q) => Math.abs(p.x - o.x) - Math.abs(q.x - o.x))[0];
  if (!near) return;
  const t = near;
  fi.spreads++;
  fi.targeted.add(t);
  const dir = Math.sign(t.x - o.x) || 1;
  const sec = h.windup(0.8);
  const hpO = o.hp;
  const hpT = t.hp;
  const revO = o.reviveUsed;
  const m: SpreadMark = { t };
  fi.marks.set(m, t);
  // (marked: smack it, or the zombie, to shake the bite off; the balance sim's bot looks for this too)
  t.brain.marked = true;
  o.brain.marked = true;
  zlBeat(g, { beat: 'spread', m, z, dir });
  g.clock.after(sec * 1000, () => {
    t.brain.marked = false;
    o.brain.marked = false;
    fi.marks.delete(m);
    zlBeat(g, { beat: 'markGone', m });
    fi.spreads = Math.max(0, fi.spreads - 1);
    fi.targeted.delete(t);
    if (!fi.zombies.has(o) || !g.inWave()) return;
    const shaken = !o.alive || !t.alive || o.hp < hpO || t.hp < hpT || o.reviveUsed !== revO;
    if (shaken) {
      if (t.alive) zlBeat(g, { beat: 'shaken', t });
      return;
    }
    // (still an ordinary foot: a zombie peel may have turned it friendly while the mark was on)
    if (!canZombify(t)) return;
    zlBeat(g, { beat: 'lunge', z, dir });
    zombify(fi, t, g, -dir);
    zlBeat(g, { beat: 'infected', t });
  });
}

/** On Hot and up, a lone Loafer's bite doesn't stop at a zombie: the bitten foot swells and turns into a second
 * Zombie Loafer, its own boss with its own bar and phases. */
function morphIntoLoafer(fi: LoaferFight, o: Foot, g: G): void {
  const z = fi.zombies.get(o);
  if (!z) return;
  fi.morphing++;
  let done = false;
  /** (the morph is over, one way or the other; with no Loafer left after all, the fight ends) */
  const finish = () => {
    if (done) return;
    done = true;
    fi.morphing = Math.max(0, fi.morphing - 1);
    endIfOver(fi, g);
  };
  // the infection takes it all, then it swells…
  g.clock.after(650, () => {
    if (!o.alive || !g.inWave()) return finish();
    zlBeat(g, { beat: 'turning', z });
  });
  // …and bursts into a Loafer of its own
  g.clock.after(1100, () => {
    if (!o.alive || !g.inWave()) return finish();
    const L = g.waves.spawnExtraBoss('poltergeist', o.x, o.y, 0.5);
    if (!L) return finish();
    // (it joins this fight before the morph counts down)
    fi.loafers.add(L);
    finish();
    fi.zombies.delete(o);
    if (z.gaveRevive) o.extraTraits.delete(Trait.Revive);
    zlBeat(g, { beat: 'morphed', z });
    // (it fades on the clock as it goes: the view fades its picture beside it)
    zlBeat(g, { beat: 'vanish', o });
    g.clock.tween({ duration: 120, onComplete: () => o.destroy() });
    o.setState('dying');
    zlBeat(g, { beat: 'burst', o, L });
    g.dramatic(0.5);
    zlBeat(g, { beat: 'roar', L });
  });
}

const poltergeist = (): Brain<G> => {
  const bin = new Bin();
  const bite = new Every(5, 3);
  const cough = new Every(11, 3);
  let fi: LoaferFight | null = null;
  const fight = (f: Foot, g: G) => (fi ??= joinFight(g, f));
  let biting: Bite | null = null;
  let coughing = false;
  let stinkT = 0;
  let sick: Sick | null = null;
  const cure = (g: G, quiet = false) => {
    if (!sick) return;
    const s = sick;
    sick = null;
    s.prop.destroy();
    if (s.p.perkFrozenT > 0) s.p.perkFrozenT = 0.01;
    zlBeat(g, { beat: 'cured', s, quiet });
    cough.t = cough.every;
  };

  // on Hot and up a lone Loafer's bite makes a second Loafer
  const hot = runHeatRank() >= 2;
  // a zombie gets back up once, with a share of its health by heat
  const up = zombieReviveText();
  const brain: Brain<G> = {
    names: ['BITE', 'COUGH'],
    info: [
      hot
        ? `Bites a marked foot: alone, it turns the foot into a second Loafer; with two, a zombie that gets back up once ${up} and spreads · smack the marked foot first`
        : `Bites a marked foot: it turns zombie, tougher, gets back up once ${up} and can bite its neighbours · smack the marked foot first`,
      'Coughs on a pizza: it eats its own slices and its perk stops · click the pizza to cure it',
    ],
    cards: [
      {
        what: 'It marks a nearby foot, then lunges over and bites it',
        hit: 'Smack the marked foot down before the bite lands',
        miss: hot ? `Alone, it makes a second Loafer; with two, a zombie that gets back up ${up} and spreads` : `It turns zombie: tougher, gets back up once ${up}, and its bite spreads`,
        show: [{ key: 'p_reticle', label: 'Marked foot' }],
      },
      {
        what: 'It coughs a green cloud onto a pizza',
        hit: 'Click the sick pizza to cure it',
        miss: 'The pizza eats its own slices and its perk stops',
        show: [{ key: 'p_cough', label: 'Sick pizza', hits: (h) => h.hits(4) }],
      },
    ],
    upkeep: (f, dt, g) => {
      const F = fight(f, g);
      // a whiff of green stink off every zombie foot and the sick pizza, now and then
      stinkT -= dt;
      const whiff = stinkT <= 0;
      if (whiff) {
        stinkT = 0.35;
        if (sick && !sick.p.dead) zlBeat(g, { beat: 'stink', p: sick.p });
      }
      if (biting) zlBeat(g, { beat: 'biteAt', b: biting });
      // ——— the zombies (run by the first Loafer alive): a landed zombie stomp bites off one more slice, and now and
      // then one bites a neighbour ———
      if ([...F.loafers].find((l) => l.alive) !== f) return;
      // (the marks follow their feet; the zombie art being built for a marked foot, a little each frame)
      zlBeat(g, { beat: 'zombiesStep', fi: F });
      for (const [o, z] of F.zombies) {
        if (!o.alive) {
          // (the flies scatter: its look lets go by itself)
          F.zombies.delete(o);
          continue;
        }
        if (whiff) zlBeat(g, { beat: 'zombieStink', o });
        if (o.state === 'descend') {
          z.armed = true;
          z.p = o.target;
          z.slices = o.target?.slices ?? 0;
        } else if (z.armed && (o.state === 'stomp' || o.state === 'lift')) {
          z.armed = false;
          const p = z.p;
          if (p && !p.dead && p.slices < z.slices) {
            g.clock.after(150, () => !p.dead && g.inWave() && g.combat.hitPizza(p, 1, 'ZOMBIE BITE!', '#9be36a'));
          }
        }
        z.spreadT -= dt;
        if (z.spreadT <= 0 && g.inWave()) {
          z.spreadT = SPREAD.every[heat(g).rank] * (0.9 + rng.play() * 0.2);
          trySpread(F, o, z, g);
        }
      }
    },
    update: (f, dt, g) => {
      const h = heat(g);
      const F = fight(f, g);

      // ——— Bite: mark a regular foot, then swing over and bite it ———
      if (!biting && !coughing && bite.tick(dt)) {
        bite.every = h.cooldown(5);
        const prey = g.feet.filter((o) => canZombify(o) && !F.zombies.has(o) && !F.targeted.has(o) && o.cy > 300 && o.x > 140 && o.x < 1780);
        const o = prey.sort((p, q) => Math.abs(p.x - f.x) - Math.abs(q.x - f.x))[0];
        if (!o) bite.t = 1;
        else {
          const b: Bite = { o };
          biting = b;
          F.targeted.add(o);
          // (marked: the balance sim's bot smacks it first, as a player would)
          o.brain.marked = true;
          // (its zombie art starts building now, in the background, for the bite)
          zlBeat(g, { beat: 'biteMark', f, b });
          const forget = bin.add(() => {
            zlBeat(g, { beat: 'biteMarkGone', b });
            biting = null;
            F.targeted.delete(o);
            o.brain.marked = false;
          });
          g.clock.after(h.windup(1.4) * 1000, () => {
            forget();
            if (!f.alive || !g.inWave()) return;
            if (!o.alive) {
              zlBeat(g, { beat: 'noSnack', f });
              return;
            }
            // the phase-change beat holds it still; skip this bite
            if (Number(f.brain.transformT ?? 0) > 0 || f.stunT > 0 || f.puppet) return;
            const home = { x: f.x, y: f.y };
            const side = Math.sign(f.x - o.x) || 1;
            const gap = (f.shape.halfWidth * f.scale + o.shape.halfWidth * o.scale) * 0.55;
            f.puppet = true;
            g.clock.tween({
              targets: f,
              x: o.x + side * gap,
              y: o.y,
              duration: 220,
              ease: 'Back.In',
              onComplete: () => {
                // (still an ordinary foot: a zombie peel may have made it a friendly zombie of the player's since)
                if (f.alive && o.alive && g.inWave() && !F.zombies.has(o) && canZombify(o)) {
                  // on Hot and up, a Loafer on its own makes another (two at most)
                  const morph = h.rank >= 2 && loafersAlive(F) < 2;
                  zombify(F, o, g, side);
                  if (morph) morphIntoLoafer(F, o, g);
                  zlBeat(g, { beat: 'chomp', o, morph });
                  // each bite heals the boss a little
                  const heal = Math.min(f.maxHp - f.hp, Math.round(f.maxHp * (h.rank === 0 ? 0.03 : 0.04)));
                  if (heal > 0) {
                    f.hp += heal;
                    zlBeat(g, { beat: 'healed', f, heal });
                  }
                }
                g.clock.tween({
                  targets: f,
                  x: home.x,
                  y: home.y,
                  duration: 320,
                  delay: 180,
                  ease: 'Sine.Out',
                  onComplete: () => {
                    if (Number(f.brain.transformT ?? 0) <= 0) f.puppet = false;
                  },
                });
              },
            });
          });
        }
      }

      // ——— Cough: a green cloud turns a pizza zombie; it eats itself until it's clicked better ———
      if (f.phase >= 2 && !sick && !coughing && !biting && cough.tick(dt)) {
        cough.every = h.cooldown(11);
        const p = rnd(g.alivePizzas());
        if (p) {
          coughing = true;
          const sec = h.windup(1.2);
          const m = mark(g, 'p_reticle', p.x, p.surfaceY - 30, sec, 0.7);
          zlBeat(g, { beat: 'coughMark', f, m: m.m });
          g.clock.after(sec * 1000, () => {
            coughing = false;
            zlBeat(g, { beat: 'coughEnd', f });
            if (!f.alive || !g.inWave() || p.dead) return;
            const c: Cough = { f, p };
            // (the cloud's flight: the view tweens its picture beside it)
            zlBeat(g, { beat: 'cough', c });
            g.clock.tween({
              duration: 500,
              ease: 'Quad.Out',
              onComplete: () => {
                zlBeat(g, { beat: 'coughLanded', c });
                if (p.dead || !f.alive || !g.inWave()) return;
                zlBeat(g, { beat: 'sickGlow', p });
                g.freezePerk(p, 9999);
                const groan = say(GROANS)!;
                const prop = hitProp(g, {
                  key: 'p_cough',
                  x: p.x,
                  y: p.surfaceY - 90,
                  scale: 0.55,
                  hits: h.hits(4),
                  follow: () => ({ x: p.x, y: p.surfaceY - 90 }),
                  contains: (px, py) => Math.abs(px - p.x) < p.radius && py > p.surfaceY - 170 && py < p.surfaceY + p.radius * 0.6,
                  badgeDy: -70,
                  onHit: () => zlBeat(g, { beat: 'coughHit', p }),
                  onClear: () => cure(g),
                });
                sick = { p, prop, munch: new Every(h.cooldown(3.5), h.cooldown(3.5)) };
                zlBeat(g, { beat: 'sick', s: sick, groan });
                bin.add(() => cure(g, true));
              },
            });
          });
        }
      }
      if (sick) {
        const s = sick;
        if (s.p.dead) cure(g, true);
        else {
          // a sickly green pizza (its own redraws clear tints, so it's kept on)
          zlBeat(g, { beat: 'sickTick', s });
          // it eats its own slices, but never the last one
          if (s.munch.tick(dt) && s.p.slices > 1) {
            g.combat.hitPizza(s.p, 1, 'MUNCH!', '#9be36a');
            zlBeat(g, { beat: 'munch', s });
          }
        }
      }
    },
    onDeath: (f, g) => {
      bin.flush();
      cure(g, true);
      const F = fi ?? fights.get(g);
      if (!F) return;
      F.loafers.delete(f);
      // another Loafer still standing (or on its way): the zombies stay zombies; the last one's down: they come round
      endIfOver(F, g);
    },
  };
  return brain;
};

// ——— 24. PHANTOM KING (boss) ———

/** Each echo uses one weak version of its boss's signature move. */
type EchoMove = (e: Foot, g: G, f: Foot) => void;

export type PhantomKingBeat<F = FootState, P = PizzaState> =
  /** He phases out (the Fade's whoosh). */
  | { beat: 'fade' }
  /** An echo rises (`id`: whose); one of its moves (a wind-up and its interruption, a throw); banished. */
  | { beat: 'echo'; e: F; id: string }
  | { beat: 'echoWindup'; e: F; label: string; sec: number }
  | { beat: 'echoInterrupted'; e: F }
  | { beat: 'echoThrow' }
  | { beat: 'banished'; e: F }
  /** Possession: it begins, the curse stirs towards the next pizza (and settles), it jumps, it's exorcised. */
  | { beat: 'possess' }
  | { beat: 'stir'; s: Stir<P> }
  | { beat: 'stirEnd'; s: Stir<P> }
  | { beat: 'curse' }
  | { beat: 'exorcised' };

/** The curse stirring towards the next pizza. */
export interface Stir<P = PizzaState> {
  p: P;
}

const pkBeat = (g: G, e: PhantomKingBeat) => g.look.boss('phantomking', e);

/** A short wind-up over the pizza below the echo: smack the echo once before it lands to stop it. */
const echoWindup =
  (label: string, landLabel: string): EchoMove =>
  (e, g) => {
    const p = e.target && !e.target.dead ? e.target : laneOf(g, e);
    if (!p) return;
    const h = heat(g);
    const sec = h.windup(1.6);
    const hp0 = e.hp;
    mark(g, 'p_reticle', p.x, p.surfaceY - 30, sec, 0.6);
    pkBeat(g, { beat: 'echoWindup', e, label, sec });
    g.clock.after(sec * 1000, () => {
      if (!e.alive || p.dead || !g.inWave()) return;
      if (e.hp < hp0) {
        pkBeat(g, { beat: 'echoInterrupted', e });
        e.stun(1.2);
        return;
      }
      g.combat.hitPizza(p, 1, landLabel, '#9ad8ff');
    });
  };

/** One projectile at the peel: bat it away (it hurts the echo), or it lands. */
const echoThrow =
  (key: string, onLand: (g: G) => void, look: { scale?: number; tint?: number } = {}): EchoMove =>
  (e, g) => {
    throwAtPeel(g, key, { x: e.x, y: e.cy }, 1.4, () => onLand(g), () => e.alive && g.combat.damageFoot(e, Math.ceil(e.maxHp * 0.5), 'RETURN TO SENDER!'), 8, look);
    pkBeat(g, { beat: 'echoThrow' });
  };

const ECHOES: Record<string, { move: string; act: EchoMove }> = {
  bigfoot: { move: 'BIG STEP', act: echoWindup('BIG STEP…', 'BIG STEP!') },
  trex: { move: 'TAIL SWIPE', act: echoWindup('TAIL SWIPE…', 'SWIPED!') },
  ironheel: { move: 'RIVET SHOT', act: echoThrow('p_valve', (g) => g.peel.stun(0.5, 'RIVETED!'), { scale: 0.6, tint: 0xc0c6cf }) },
  nonna: { move: 'FLYING SLIPPER', act: echoThrow('p_slipper', (g) => g.peel.stun(0.5, 'SLIPPERED!'), { scale: 0.6 }) },
  clownking: { move: 'CREAM PIE', act: echoThrow('p_pie', (g) => screenSplat(g, 'p_cream', g.peel.pos.x, g.peel.pos.y, 1, 'WIPED!'), { scale: 0.6 }) },
  cosmiccroc: {
    move: 'METEOR',
    act: (e, g) => {
      const p = e.target && !e.target.dead ? e.target : laneOf(g, e);
      if (p) dropOn(g, e, p, 'p_snowball', heat(g).windup(1.4), 'METEOR!', { scale: 0.6, tint: 0xff8a3d, fallSfx: 'sfx_cosmiccroc_meteor', landSfx: 'sfx_cosmiccroc_impact' });
    },
  },
};
/** The bosses the Phantom King calls up as echoes (their art is kept while his stage is near: GameScene.evictArt). */
export const ECHO_IDS = Object.keys(ECHOES);
/** An echo's move's name, by its boss's id. */
export const echoMove = (id: string): string => ECHOES[id]?.move ?? '';

const phantomking = (): Brain<G> => {
  const summon = new Every(7, 1.5);
  const hop = new Every(8, 8);
  let hopping = false;
  let wasPhased = false;
  let end: (() => void) | null = null;
  // each echo's next move (seconds), and a gap so two echoes never act at once
  const echoes = new Map<Foot, number>();
  let gapT = 0;
  const banish = (g: G) => {
    for (const e of echoes.keys()) {
      if (!e.alive) continue;
      pkBeat(g, { beat: 'banished', e });
      e.die();
    }
    echoes.clear();
  };
  const stopEchoes = (g: G) => {
    banish(g);
    end?.();
    end = null;
  };
  return {
    names: ['FADE', 'ECHOES', 'POSSESSION'],
    info: ['Fades out between stomps · hit it while it is solid', 'Only echoes of past bosses join it, each with one weak move · clear them fast and stop their moves', 'Possesses a pizza (all its perks stop and its perk turns against you), then hops to another every 8 s · Peel Slam while the Ghost is solid'],
    cards: [
      {
        what: 'The Ghost fades out between stomps',
        hit: 'Hit it while it’s solid',
        miss: 'Smacks pass straight through it while it fades',
        show: [{ key: '@boss', label: 'Solid Ghost' }],
      },
      {
        what: 'Echoes of past bosses rise, each with one weak move',
        hit: 'Smack the echoes, and bat back anything they throw',
        miss: 'Their moves land: lost slices, or a stunned or splatted peel',
        show: [
          { key: '@foot:bigfoot', label: 'Echo', tint: 0x9ad8ff },
          { key: 'p_slipper', label: 'Thrown at you', hits: 1 },
        ],
      },
      {
        what: 'The Ghost possesses a pizza: all its perks stop, and its perk turns against you',
        hit: 'Peel Slam while the Ghost is solid to break the curse',
        miss: 'The curse hops to another pizza every 8 s',
        icon: '👻',
      },
    ],
    // the Fade: a ghostly whoosh each time he phases out (runs while stunned too, so no flip is missed)
    upkeep: (f, _dt, g) => {
      if (f.phased && !wasPhased) pkBeat(g, { beat: 'fade' });
      wasPhased = f.phased;
    },
    onPhase: (_f, ph, g) => {
      if (ph === 2) {
        // the living feet back away: the only other feet this phase are the echoes
        end = retreat(g);
        summon.t = 1.5;
      }
      if (ph === 3) {
        stopEchoes(g);
        const p = rnd(g.alivePizzas());
        if (p) g.possess(p);
        pkBeat(g, { beat: 'possess' });
      }
    },
    update: (f, dt, g) => {
      const h = heat(g);
      if (f.phase === 2) {
        gapT -= dt;
        for (const [e, t] of echoes) {
          if (!e.alive) {
            echoes.delete(e);
            continue;
          }
          // it acts once it has settled into its lane, then every few seconds
          if (e.state !== 'hover' && e.state !== 'descend') continue;
          const left = t - dt;
          echoes.set(e, left);
          if (left > 0 || gapT > 0 || e.stunT > 0) continue;
          echoes.set(e, h.cooldown(6));
          gapT = 1.8;
          const kind = ECHOES[e.type.id];
          if (kind) kind.act(e, g, f);
        }
        const most = h.rank >= 2 ? 3 : 2;
        // each echo gets a pizza of its own, never the one under the king (they'd stack on top of each other)
        const taken = [f, ...echoes.keys()].map((o) => o.target);
        const free = g.alivePizzas().filter((p) => !taken.includes(p));
        if (summon.tick(dt) && echoes.size < most && free.length) {
          summon.every = h.cooldown(6);
          const id = rnd(Object.keys(ECHOES))!;
          const e = g.waves.spawn(id, rnd(free)!);
          if (e) {
            e.brain.echo = true;
            e.maxHp = e.hp = Math.round(f.maxHp * 0.06);
            // smaller and see-through (its size keeps the hit area and lane width in step with the art)
            e.sizeMul = 0.62;
            pkBeat(g, { beat: 'echo', e, id });
            echoes.set(e, 1.4);
          }
        }
      }
      if (f.phase >= 3) {
        if (g.possessedPizza && !hopping && hop.tick(dt)) {
          const others = g.alivePizzas().filter((p) => p !== g.possessedPizza);
          const next = rnd(others);
          if (next) {
            // tell: the next pizza glows for a second before the curse moves
            hopping = true;
            const s: Stir = { p: next };
            pkBeat(g, { beat: 'stir', s });
            g.clock.after(1000, () => {
              pkBeat(g, { beat: 'stirEnd', s });
              hopping = false;
              if (!f.alive || !g.possessedPizza || next.dead) return;
              g.possess(next);
              pkBeat(g, { beat: 'curse' });
            });
          }
        }
        // a slam while the ghost is solid breaks the possession
        if (g.possessedPizza && !f.phased && g.clock.now - g.peel.lastSlam < 0.2) {
          g.possess(null);
          f.stun(2.5);
          g.banner('EXORCISED!', 'The curse is broken', 'clear');
          pkBeat(g, { beat: 'exorcised' });
          g.clock.after(9000, () => {
            if (!f.alive || !g.inWave()) return;
            const p = rnd(g.alivePizzas());
            if (p) g.possess(p);
          });
        }
      }
    },
    onDeath: (_f, g) => {
      stopEchoes(g);
      g.possess(null);
    },
  };
};

export const ACT2B: Record<string, () => Brain<G>> = { milkshake, rinkqueen, lumberjack, yeti, poltergeist, phantomking };
