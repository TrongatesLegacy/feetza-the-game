// The fights of Act 10 · Finale, in the core: the Mirror Peel (mini, wave 93), the
// Sole Proprietor's first meeting (wave 95), the Ghost of Feet Future (mini, wave 98) and the Sole Proprietor Unbound
// (wave 100, five phases on every heat). Each is a brain with the `Game` as its arena: its moves are timelines on the
// game clock, its props core clickables, its outcomes commands on the game; each moment it names is a beat
// (`<Fight>Beat` below) whose choreography is src/game/view/bosses/act10.ts. Shared helpers and the heat's scaling are
// src/core/bosses/kit.ts, the bin src/core/bosses/act2b.ts's; this act's props are drawn in src/content/props/act10.ts,
// its runtime layers (glitch, wall of peels) in src/game/finale.ts, the ending in src/game/ending.ts.
//
// Two fights take the player's input for a moment, through the peel (src/core/peel.ts): the Mirror Peel watches every
// smack (`smackWatch`), and the Sole Proprietor Unbound's golden peel takes the slam button (`slamTaken`).
//
// The arenas of the Sole Proprietor (src/content/art/scene-soleprop.ts) and the Unbound
// (src/content/art/scene-soleunbound.ts) hear the fights' beats: SOLD, the shift's clock and its end; each act of the
// last fight, the black hole opening and closing, and his fall.
//
// One thing a picture still decides, handed over as it always was (core-split debt): the Last Slice's montage plays
// the peels on the wall of peels as far as it's been drawn (the wall is built a few peels a frame), the view's
// `montage` beat filling in their ids.
//
// Gameplay randomness is rng.play (through the kit's `rnd`), in the order it always drew; cosmetic randomness is the
// view's.

import { BOSS_MINION } from '../../data/stages';
import { FOOT_BY_ID } from '../../data/feet';
import { ABILITIES, type Ability } from '../../game/abilities';
import type { ClockTween } from '../clock';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import { rng } from '../rng';
import { Bin } from './act2b';
import type { FightGame } from './beats';
import { type Brain, Every } from './brain';
import { type Prop, type PropState, heat, hitProp, hitWindup, mark, retreat, rnd, shield } from './kit';
import { SAFE_TOP } from './nzkit';

type G = FightGame;
type Foot = FootState;
type Pizza = PizzaState;

/** The Sole Proprietor bought out the next shop: its prices are doubled (taken once by the shop: takeBuyout). */
export const finaleState = { buyout: false };

/** The Sole Proprietor bought the next shop out (wave 95): read and cleared. */
export function takeBuyout(): boolean {
  const b = finaleState.buyout;
  finaleState.buyout = false;
  return b;
}

// ——— Act helpers ———

/** The ability the player is using (the Classic's Peel Slam when the peel has none). */
function playerAbility(g: G): Ability {
  return g.ability ?? ABILITIES.classic;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Something coming down a pizza's lane (laneDrop): its look, its timing, and where its prop is. */
export interface LaneDrop<P = PizzaState> {
  p: P;
  key: string;
  color: number;
  halfW: number;
  halfH: number;
  top: number;
  warn: number;
  fall: number;
  /** Its progress (0..1 of warn + fall), on the clock. */
  st: { t: number };
  prop: PropState;
}

interface DropOpts {
  key: string;
  scale: number;
  /** Seconds it wobbles in place under the boss bar before it falls (it can already be smacked). */
  warn: number;
  /** Seconds to fall to the pizza. */
  fall: number;
  hits: number;
  halfW: number;
  halfH: number;
  color: number;
  label: string;
  hitSfx?: string;
  clearSfx?: string;
  onLand(p: Pizza): void;
  onClear?(): void;
}

export type Act10Beat<P = PizzaState> =
  /** The stage loop comes back when a mini-boss goes down. */
  | { beat: 'stageMusic' }
  /** The screen glitches (`ms`, `peak`). */
  | { beat: 'glitch'; ms: number; peak: number }
  /** A comic-book impact word over a starburst. */
  | { beat: 'comic'; x: number; y: number; word: string; color: string }
  /** A lane drop: its column (and the warning), drawn each tick, gone (faded); it lands. */
  | { beat: 'drop'; d: LaneDrop<P> }
  | { beat: 'dropAt'; d: LaneDrop<P> }
  | { beat: 'dropEnd'; d: LaneDrop<P> }
  | { beat: 'dropLanded'; x: number; y: number }
  /** Shards of dark glass bursting out (the Mirror Peel breaking, echo peels shattering). */
  | { beat: 'shards'; x: number; y: number; n: number };

const act = (g: G, e: Act10Beat) => g.look.boss('act10', e);

/** Something comes down a pizza's lane: a reticle and a glowing lane column warn, it wobbles under the
 * boss bar, then falls at a steady speed while its shadow grows. Smack it `hits` times before it lands. */
function laneDrop(g: G, p: Pizza, o: DropOpts, bin: Bin): void {
  const top = SAFE_TOP + o.halfH;
  const total = o.warn + o.fall;
  const endY = () => p.surfaceY - 40;
  const ret = mark(g, 'p_reticle', p.x, p.surfaceY - 30, total, 0.6);
  const st = { t: 0 };
  const d = { p, key: o.key, color: o.color, halfW: o.halfW, halfH: o.halfH, top, warn: o.warn, fall: o.fall, st } as LaneDrop;
  act(g, { beat: 'drop', d });
  const yAt = () => {
    const s = st.t * total;
    if (s < o.warn) return top - 120 * Math.pow(1 - Math.min(1, s / 0.3), 3);
    return top + (endY() - top) * ((s - o.warn) / o.fall);
  };
  let ended = false;
  let tw: ClockTween | null = null;
  const finish = (smashed: boolean) => {
    if (ended) return;
    ended = true;
    tw?.remove();
    act(g, { beat: 'dropEnd', d });
    ret.gone();
    if (!smashed) prop.destroy();
  };
  const prop: Prop = hitProp(g, {
    key: o.key,
    x: p.x,
    y: top - 120,
    scale: o.scale,
    hits: o.hits,
    contains: (px, py) => Math.abs(px - prop.at.x) < o.halfW && Math.abs(py - prop.at.y) < o.halfH,
    follow: () => ({ x: p.x, y: yAt() }),
    label: o.label,
    badgeDy: 0,
    hitSfx: o.hitSfx,
    clearSfx: o.clearSfx,
    onClear: () => {
      finish(true);
      o.onClear?.();
    },
  });
  d.prop = prop.p;
  const forget = bin.add(() => finish(false));
  tw = g.clock.tween({
    targets: st,
    t: 1,
    duration: total * 1000,
    ease: 'Linear',
    onUpdate: () => act(g, { beat: 'dropAt', d }),
    onComplete: () => {
      tw = null;
      if (ended) return;
      const x = prop.at.x;
      const y = prop.at.y;
      forget();
      if (!g.inWave() || p.dead) return;
      act(g, { beat: 'dropLanded', x, y });
      o.onLand(p);
    },
  });
}

// ——— 37. THE MIRROR PEEL (mini-boss, wave 93) ———

/** What kind of harm a mirrored ability does to your table, from its effects. */
function mirrorKinds(ab: Ability): { slices: boolean; stun: boolean; slow: boolean; heal: boolean } {
  const fx = [...ab.acts, ...(ab.also?.acts ?? [])];
  const has = (...k: string[]) => fx.some((e) => k.includes(e.a));
  const out = { slices: has('damage', 'burn', 'chain', 'execute', 'throw', 'mark', 'knock') || ab.stats.length > 0, stun: has('stun', 'freeze'), slow: has('slow'), heal: has('heal', 'shield', 'freshen', 'tips') };
  if (!out.slices && !out.stun && !out.slow) out.slices = true;
  return out;
}

/** A mirrored ability charging: its ring fills over `sec` from `t0`, with a pip for each of the `need` smacks. */
export interface MirrorCharge<F = FootState> {
  f: F;
  ab: Ability;
  need: number;
  sec: number;
  t0: number;
}

export type MirrorPeelBeat<F = FootState, P = PizzaState> =
  /** It steps out of a mirror wearing your peel (its look, its ring's graphics, YOU, BUT BETTER.); IT KNOWS …!; its
   *  ring goes with the fight. */
  | { beat: 'enter'; f: F; ab: Ability }
  | { beat: 'knows'; f: F; ab: Ability }
  | { beat: 'ringGone'; f: F }
  /** MIRROR …!: its charge (the ring filling, the boss in your ability's colour), the charge over; interrupted (the
   *  shards); fired: REFLECTED!, each pizza struck, IT HEALS ITSELF!. */
  | { beat: 'charge'; f: F; ab: Ability }
  | { beat: 'ring'; c: MirrorCharge<F> }
  | { beat: 'ringOff'; c: MirrorCharge<F> }
  | { beat: 'broken' }
  | { beat: 'fired'; ab: Ability }
  | { beat: 'struck'; f: F; p: P; ab: Ability }
  | { beat: 'selfHeal'; f: F }
  /** A dark peel copies a smack; its copy smashed (shards), its copy lands. */
  | { beat: 'echo' }
  | { beat: 'copyLanded' }
  /** YOU BEAT YOURSELF!; EVERY MOVE YOU MAKE…; the mirror breaks (and the stage's music, `music`). */
  | { beat: 'beatYourself'; f: F }
  | { beat: 'everyMove' }
  | { beat: 'died'; f: F };

const mpBeat = (g: G, e: MirrorPeelBeat) => g.look.boss('mirrorpeel', e);

const mirrorpeel = (): Brain<G> => {
  const bin = new Bin();
  const phaseBin = new Bin();
  let ready = false;
  const cast = new Every(8, 4.5);
  const copyCd = new Every(2.2, 1);
  let charging = false;
  let copying = false;
  let pending: { x: number; y: number }[] = [];

  const setup = (f: Foot, g: G) => {
    ready = true;
    const h = heat(g);
    cast.every = h.cooldown(8);
    copyCd.every = h.cooldown(2.2);
    // its look is your own peel, mirrored and darkened, with the mirror's angry eyes over it; the entrance: it steps
    // out of a mirror
    const ab = playerAbility(g);
    mpBeat(g, { beat: 'enter', f, ab });
    g.clock.after(1400, () => f.alive && mpBeat(g, { beat: 'knows', f, ab }));
    // copycat: every smack of yours is noted (misses too) and copied back at your pizzas
    const watch = (x: number, y: number) => {
      if (copying && f.alive && g.inWave()) pending.push({ x, y });
    };
    g.peel.smackWatch.add(watch);
    bin.add(() => {
      g.peel.smackWatch.delete(watch);
      mpBeat(g, { beat: 'ringGone', f });
    });
  };

  /** It charges your own ability, then fires it at your pizzas unless you smack it enough first. */
  const castMirror = (f: Foot, g: G) => {
    const h = heat(g);
    const ab = playerAbility(g);
    const kinds = mirrorKinds(ab);
    const wide = ab.acts.some((e) => 'at' in e && 'to' in e.at && (e.at.to === 'all' || e.at.to === 'blast'));
    const n = h.rank === 0 ? 1 : wide ? 2 : 1;
    const targets = [...g.alivePizzas()].sort(() => rng.play() - 0.5).slice(0, n);
    const sec = h.windup(2.6);
    const need = h.hits(3);
    charging = true;
    f.brain.windup = need;
    f.brain.windupCancelled = false;
    mpBeat(g, { beat: 'charge', f, ab });
    for (const p of targets) mark(g, 'p_reticle', p.x, p.surfaceY - 30, sec, 0.7);
    const c: MirrorCharge = { f, ab, need, sec, t0: g.clock.now };
    mpBeat(g, { beat: 'ring', c });
    const end = phaseBin.add(() => {
      mpBeat(g, { beat: 'ringOff', c });
      charging = false;
    });
    g.clock.after(sec * 1000, () => {
      const cancelled = !!f.brain.windupCancelled;
      f.brain.windup = 0;
      end();
      if (!f.alive || !g.inWave()) return;
      if (cancelled) {
        mpBeat(g, { beat: 'broken' });
        act(g, { beat: 'shards', x: f.cx, y: f.cy, n: 8 });
        return;
      }
      // your ability, turned on you
      mpBeat(g, { beat: 'fired', ab });
      for (const p of targets) {
        if (p.dead) continue;
        mpBeat(g, { beat: 'struck', f, p, ab });
        if (kinds.slices) g.combat.hitPizza(p, h.slices(1), 'MIRRORED!', '#' + ab.color.toString(16).padStart(6, '0'));
      }
      if (kinds.stun) g.peel.stun(h.stun(1.3), 'YOUR OWN STUN!');
      if (kinds.slow) g.peel.slow(h.stun(3));
      if (kinds.heal) {
        f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.05);
        mpBeat(g, { beat: 'selfHeal', f });
      }
    });
  };

  /** A dark peel copies a smack of yours, falling on the pizza in that lane. */
  const copySmack = (g: G, at: { x: number }) => {
    const h = heat(g);
    const ps = g.alivePizzas();
    if (!ps.length) return;
    const p = ps.reduce((b, q) => (Math.abs(q.x - at.x) < Math.abs(b.x - at.x) ? q : b));
    mpBeat(g, { beat: 'echo' });
    laneDrop(
      g,
      p,
      {
        key: 'p_echopeel',
        scale: 0.72,
        warn: h.windup(0.7),
        fall: h.windup(1.3),
        hits: 1,
        halfW: 90,
        halfH: 110,
        color: 0xb06bff,
        label: 'SHATTERED!',
        hitSfx: 'sfx_mirrorpeel_shatter',
        clearSfx: 'sfx_mirrorpeel_shatter',
        onClear: () => act(g, { beat: 'shards', x: p.x, y: p.surfaceY - 200, n: 6 }),
        onLand: (q) => {
          mpBeat(g, { beat: 'copyLanded' });
          g.combat.hitPizza(q, 1, 'COPIED!', '#c8a8ff');
        },
      },
      phaseBin,
    );
  };

  return {
    names: ['MIRRORED ABILITY', 'COPYCAT', 'SHATTERED SELF'],
    info: [
      'It charges your own ability and fires it at your pizzas · smack it while its ring fills to cancel it',
      'Every smack you make, a dark peel copies onto a pizza · smash the falling copies, and keep cancelling its ability',
      'Both at once, faster, two copies a smack · cancel the ability first, then smash the copies',
    ],
    cards: [
      {
        what: 'It charges up your own peel ability, aimed at your pizzas',
        hit: 'Smack it while its ring fills to cancel the ability',
        miss: 'Your ability hits your own pizzas',
        show: [{ key: '@boss', label: 'While its ring fills' }],
      },
      {
        what: 'Every smack you make, a dark peel copies onto a pizza',
        hit: 'Smash the falling copies, and keep cancelling its ability',
        miss: 'A copy that lands takes a slice',
        show: [
          { key: 'p_echopeel', label: 'Dark copy', hits: 1 },
          { key: '@boss', label: 'While its ring fills' },
        ],
      },
      {
        what: 'Both at once, faster: two copies for every smack',
        hit: 'Cancel the ability first, then smash the copies',
        miss: 'Copies take slices; the ability hits your pizzas',
        show: [
          { key: '@boss', label: 'While its ring fills' },
          { key: 'p_echopeel', label: 'Dark copies', hits: 1 },
        ],
      },
    ],
    upkeep: (f, _dt, g) => {
      if (!ready) setup(f, g);
    },
    update: (f, dt, g) => {
      const h = heat(g);
      if (f.phase >= 2) copying = true;
      const fast = f.phase >= 3 ? 0.7 : f.phase >= 2 ? 1.25 : 1;
      if (!charging && cast.tick(dt / fast)) castMirror(f, g);
      if (copying && pending.length) {
        const at = pending.pop()!;
        pending = [];
        if (copyCd.t <= 0 || copyCd.tick(0)) {
          copyCd.t = copyCd.every;
          copySmack(g, at);
          if (f.phase >= 3 && h.rank >= 2) g.clock.after(350, () => f.alive && copySmack(g, { x: at.x + (rng.play() < 0.5 ? -400 : 400) }));
        }
      } else copyCd.t = Math.max(0, copyCd.t - dt);
    },
    onSmacked: (f, g) => {
      if (hitWindup(g, f, 1.2)) mpBeat(g, { beat: 'beatYourself', f });
      return false;
    },
    onPhase: (_f, phase, g) => {
      phaseBin.flush();
      act(g, { beat: 'glitch', ms: 500, peak: 0.8 });
      if (phase === 2) mpBeat(g, { beat: 'everyMove' });
    },
    onDeath: (f, g) => {
      phaseBin.flush();
      bin.flush();
      if (!ready) return;
      ready = false;
      // the mirror breaks
      mpBeat(g, { beat: 'died', f });
      if (g.inWave()) act(g, { beat: 'stageMusic' });
    },
  };
};

// ——— 38. THE SOLE PROPRIETOR (wave 95: the first meeting) ———

/** Survive his collection agents this long. */
export const SURVIVE_SEC = 60;

/** One foot from each boss's minions (every act that's built), never his own finale feet. (GameScene keeps and warms
 * their art while his stage is near.) */
export function agents(): string[] {
  const out: string[] = [];
  for (const [boss, id] of Object.entries(BOSS_MINION)) {
    if (boss === 'soleprop' || boss === 'soleunbound' || out.includes(id) || !FOOT_BY_ID[id]) continue;
    out.push(id);
  }
  return out;
}

/** The deed of sale on his desk, and the SOLD stamp coming down on it. */
export interface Deed {
  stamp: { k: number };
}

export type SolePropBeat<F = FootState> =
  /** He comes down (his music, the flash), and talks once the phase banner has gone (his lines on the scene's own
   *  time, as they always were). */
  | { beat: 'enter'; f: F }
  /** The deed of sale, then the stamp coming down (its 180 ms drop), SOLD (SHOP BOUGHT OUT!; the office answers:
   *  scene-soleprop.ts hears it). */
  | { beat: 'deed'; d: Deed }
  | { beat: 'stamp'; d: Deed }
  | { beat: 'sold'; d: Deed }
  /** He leaves through a glitch; COLLECTION AGENTS! with his pocket watch up (gone with the fight). */
  | { beat: 'leave'; f: F }
  | { beat: 'agents' }
  | { beat: 'watchGone' }
  /** The shift: each second (`s` left: the office's clock ticks with it, scene-soleprop.ts), the watch's hands and the
   *  boss bar as the clock each step; an agent arrives (AGENT: …, the first time); SHIFT OVER!. */
  | { beat: 'second'; s: number }
  | { beat: 'shift'; f: F; k: number; left: number; s: number }
  | { beat: 'agent'; f: F; id: string; first: boolean }
  | { beat: 'shiftOver' }
  | { beat: 'cantAfford'; f: F };

const spBeat = (g: G, e: SolePropBeat) => g.look.boss('soleprop', e);

const soleprop = (): Brain<G> => {
  const bin = new Bin();
  let stage = 0;
  let surviveT = 0;
  let spawnT = 1;
  let lastSec = -1;
  let pool: string[] = [];
  let met = new Set<string>();

  return {
    names: ['HOSTILE TAKEOVER'],
    info: ['He bought out your next shop (double prices) and sent his collection agents · survive 60 seconds and keep your table'],
    cards: [
      {
        what: 'He bought out your next shop and sent his collection agents',
        hit: 'Survive until his watch runs out, smacking every agent',
        miss: 'Agents stomp your pizzas; your next shop costs double',
        show: [
          { key: 'p_watch', label: 'Survive 60 s', watch: true },
          { key: 'p_sold', label: 'Shop prices doubled', watch: true },
        ],
      },
    ],
    phases: () => 1,
    upkeep: (f, dt, g) => {
      // ——— the meeting: he comes down, talks, buys, stamps and leaves ———
      if (stage === 0) {
        stage = 1;
        f.puppet = true;
        f.shielded = true;
        f.brain.wasShielded = true;
        f.laneX = 960;
        f.x = 960;
        f.y = -500;
        spBeat(g, { beat: 'enter', f });
        const r = retreat(g);
        bin.add(r);
        g.clock.tween({ targets: f, y: 560, duration: 1800, ease: 'Back.Out' });
        g.clock.after(9200, () => {
          if (!f.alive) return;
          // the deed of sale, then the stamp
          const d: Deed = { stamp: { k: 0 } };
          spBeat(g, { beat: 'deed', d });
          g.clock.after(900, () => {
            spBeat(g, { beat: 'stamp', d });
            g.clock.tween({
              targets: d.stamp,
              k: 1,
              duration: 180,
              ease: 'Quad.In',
              onComplete: () => {
                // (the office answers: the ticker spikes, papers burst off the desk; scene-soleprop.ts hears it)
                g.banner('SHOP BOUGHT OUT!', 'The next shop: every price doubled', 'boss');
                spBeat(g, { beat: 'sold', d });
                finaleState.buyout = true;
              },
            });
          });
        });
        g.clock.after(14200, () => {
          if (!f.alive) return;
          spBeat(g, { beat: 'leave', f });
          g.clock.tween({
            targets: f,
            y: -700,
            duration: 900,
            ease: 'Back.In',
            onComplete: () => {
              // gone (off screen and out of every lane) until the shift is over
              f.laneX = -5000;
              stage = 2;
              r();
              pool = agents();
              g.minionPool = pool;
              // his gold pocket watch hangs top right, counting down your shift
              spBeat(g, { beat: 'agents' });
              g.banner('COLLECTION AGENTS!', `Survive ${SURVIVE_SEC} seconds`, 'boss');
              bin.add(() => spBeat(g, { beat: 'watchGone' }));
            },
          });
        });
      }
      // the meeting is staged by hand (the phase-change beat would hand him back his own AI)
      if (stage < 3) f.puppet = true;
      if (stage !== 2 || !g.inWave()) return;
      // ——— the shift: agents from every boss you've met, until the watch runs out ———
      const h = heat(g);
      surviveT += dt;
      const left = Math.max(0, SURVIVE_SEC - surviveT);
      const s = Math.ceil(left);
      if (s !== lastSec) {
        lastSec = s;
        // (the grandfather clock in his office ticks the shift round with it: scene-soleprop.ts hears it)
        spBeat(g, { beat: 'second', s });
      }
      // the boss bar is the clock
      f.hp = Math.max(1, f.maxHp * (left / SURVIVE_SEC));
      spBeat(g, { beat: 'shift', f, k: surviveT / SURVIVE_SEC, left, s });
      spawnT -= dt;
      const alive = g.feet.filter((o) => o.alive && !o.isBossLike).length;
      const cap = [4, 5, 6, 7, 8][h.rank];
      if (spawnT <= 0 && alive < cap && pool.length) {
        spawnT = [2.6, 2.0, 1.7, 1.4, 1.2][h.rank];
        const id = rnd(pool)!;
        const agent = g.waves.spawn(id);
        if (agent) {
          const first = !met.has(id);
          if (first) met.add(id);
          spBeat(g, { beat: 'agent', f: agent, id, first });
        }
      }
      if (left <= 0) {
        // shift over: the agents clock off with him
        stage = 3;
        // (his clock strikes twelve, the ticker reads it, papers burst off the desk: scene-soleprop.ts hears it)
        g.banner('SHIFT OVER!', "He'll see you at the First Pizzeria", 'clear');
        spBeat(g, { beat: 'shiftOver' });
        f.shielded = false;
        f.brain.wasShielded = false;
        f.hp = 1;
        g.combat.damageFoot(f, 10);
      }
    },
    onSmacked: (f, g) => {
      if (f.shielded) {
        spBeat(g, { beat: 'cantAfford', f });
        return true;
      }
      return false;
    },
    onDeath: (_f, g) => {
      bin.flush();
      g.minionPool = null;
      met = new Set();
    },
  };
};

// ——— 39. THE GHOST OF FEET FUTURE (mini-boss, wave 98) ———

/** A pale footprint where you're heading, and the pale foot that slams down on it after `tell` s. */
export interface Print {
  x: number;
  y: number;
  tell: number;
  t0: number;
  /** The pale foot's drop onto the print (0..1, 140 ms on the clock). */
  drop: { k: number };
}

/** Where it thinks the peel is going, and whether it's foreseen there (it can't be hit). */
export interface Foresight {
  peel: { x: number; y: number };
  pred: { x: number; y: number };
  foreseen: boolean;
  /** The future peel and its dotted line are up (from its arrival until it goes). */
  shown: boolean;
}

export type GhostFutureBeat<F = FootState> =
  /** It arrives as a smear of afterimages (the future peel and its line up, at the peel), I'VE SEEN HOW THIS ENDS.;
   *  the future peel goes with the fight; each step the future peel follows its prediction and it shimmers out of reach
   *  while foreseen. */
  | { beat: 'enter'; f: F; x: number; y: number }
  | { beat: 'futureGone' }
  | { beat: 'foresight'; f: F; o: Foresight }
  /** A footprint (its ring filling over its tell), gone; the pale foot drops (its 140 ms drop) and stamps; PREDICTED!. */
  | { beat: 'print'; fp: Print }
  | { beat: 'printGone'; fp: Print }
  | { beat: 'paleFoot'; f: F; fp: Print }
  | { beat: 'stamped'; fp: Print }
  | { beat: 'paradox' }
  /** REWIND!; FORESEEN!; TOO MANY FUTURES!; its death (and the stage's music, `music`). */
  | { beat: 'rewind' }
  | { beat: 'foreseen'; f: F }
  | { beat: 'overload'; f: F }
  | { beat: 'died'; f: F };

const gfBeat = (g: G, e: GhostFutureBeat) => g.look.boss('ghostfuture', e);

const ghostfuture = (): Brain<G> => {
  const bin = new Bin();
  let ready = false;
  const vel = { x: 0, y: 0 };
  const last = { x: 0, y: 0 };
  const pred = { x: 0, y: 0 };
  let shown = false;
  let foreseen = false;
  let blocks = 0;
  let overload = 0;
  const stomp = new Every(4, 2.5);
  const loop = new Every(11, 6);
  const history: { x: number; y: number }[] = [];

  const look = (g: G) => [0.42, 0.48, 0.52, 0.58, 0.62][heat(g).rank];

  const setup = (f: Foot, g: G) => {
    ready = true;
    const h = heat(g);
    stomp.every = h.cooldown(4);
    loop.every = h.cooldown(11);
    const p = g.peel.pos;
    last.x = p.x;
    last.y = p.y;
    shown = true;
    // it arrives as a smear of afterimages, the future catching up with the present
    gfBeat(g, { beat: 'enter', f, x: p.x, y: p.y });
    bin.add(() => {
      shown = false;
      gfBeat(g, { beat: 'futureGone' });
    });
  };

  /** A pale footprint where you're heading; a pale foot slams down there a moment later. */
  const futureStomp = (f: Foot, g: G, at: { x: number; y: number }, delay = 0) => {
    const h = heat(g);
    const x = clamp(at.x, 140, 1780);
    const y = clamp(at.y, SAFE_TOP + 80, 900);
    g.clock.after(delay * 1000, () => {
      if (!f.alive || !g.inWave()) return;
      const tell = h.windup(1.05);
      const fp: Print = { x, y, tell, t0: g.clock.now, drop: { k: 0 } };
      gfBeat(g, { beat: 'print', fp });
      const R = 120;
      const done = bin.add(() => gfBeat(g, { beat: 'printGone', fp }));
      g.clock.after(tell * 1000, () => {
        done();
        if (!f.alive || !g.inWave()) return;
        // the pale foot from the future lands
        gfBeat(g, { beat: 'paleFoot', f, fp });
        g.clock.tween({
          targets: fp.drop,
          k: 1,
          duration: 140,
          ease: 'Quad.In',
          onComplete: () => {
            gfBeat(g, { beat: 'stamped', fp });
            const pp = g.peel.pos;
            if (Math.hypot(pp.x - x, pp.y - y) < R) {
              gfBeat(g, { beat: 'paradox' });
              g.peel.stun(h.stun(1.4), 'PREDICTED!');
            }
            const p = g.alivePizzas().find((q) => Math.abs(q.x - x) < 120 && y > q.surfaceY - 200);
            if (p) g.combat.hitPizza(p, 1, 'FUTURE STOMP!', '#bfe6ff');
          },
        });
      });
    });
  };

  return {
    names: ['FORESIGHT', 'TIME LOOP', 'EVERY FUTURE'],
    info: [
      "It can't be hit where your peel is heading (the pale peel) and stomps where you're about to be · swing through it, never stop on it, and step off the footprints",
      'It rewinds and stamps its old footprints again · watch the replays and keep moving',
      'Footprints come three at a time · keep the pale peel away from it and swing',
    ],
    cards: [
      {
        what: 'It can’t be hit where your peel is heading, and stomps there',
        hit: 'Swing through it, never stop on it, and step off footprints',
        miss: 'A future stomp under your peel stuns it',
        show: [
          { key: '@boss', label: 'Swing through it' },
          { key: 'p_futureprint', label: 'Future footprint', watch: true },
        ],
      },
      {
        what: 'It rewinds and stamps its old footprints again',
        hit: 'Watch the replays and keep the peel moving',
        miss: 'Stamped: your peel is stunned and a pizza loses a slice',
        show: [
          { key: '@boss', label: 'Swing through it' },
          { key: 'p_futureprint', label: 'Replayed footprints', watch: true },
        ],
      },
      {
        what: 'Footprints come three at a time',
        hit: 'Keep the pale peel away from it and keep swinging',
        miss: 'Stamped: your peel is stunned and pizzas lose slices',
        show: [
          { key: '@boss', label: 'Swing through it' },
          { key: 'p_futureprint', label: 'Three footprints', watch: true },
        ],
      },
    ],
    upkeep: (f, dt, g) => {
      if (!ready) setup(f, g);
      // the peel's motion, smoothed, and where it'll be a moment from now
      const p = g.peel.pos;
      if (dt > 0) {
        const vx = (p.x - last.x) / dt;
        const vy = (p.y - last.y) / dt;
        const k = Math.min(1, dt * 9);
        vel.x += (clamp(vx, -4000, 4000) - vel.x) * k;
        vel.y += (clamp(vy, -4000, 4000) - vel.y) * k;
      }
      last.x = p.x;
      last.y = p.y;
      const L = look(g);
      pred.x = clamp(p.x + vel.x * L, 40, 1880);
      pred.y = clamp(p.y + vel.y * L, 120, 1040);
      overload = Math.max(0, overload - dt);
      const near = Math.hypot(pred.x - f.cx, pred.y - f.cy) < f.shape.halfWidth * f.scale * 0.9 + 70;
      foreseen = near && overload <= 0 && f.alive;
      // the future peel: where it thinks you're going; foreseen, it shimmers out of reach
      gfBeat(g, { beat: 'foresight', f, o: { peel: p, pred, foreseen, shown } });
      if (rng.play() < dt * 4) history.push({ x: f.cx, y: f.cy + 80 });
      if (history.length > 6) history.shift();
    },
    update: (f, dt, g) => {
      const h = heat(g);
      if (stomp.tick(dt)) {
        futureStomp(f, g, pred);
        if (f.phase >= 3) {
          futureStomp(f, g, { x: pred.x - 260, y: pred.y }, 0.15);
          futureStomp(f, g, { x: pred.x + 260, y: pred.y }, 0.3);
        } else if (f.phase >= 2 && h.rank >= 2) futureStomp(f, g, { x: pred.x + (rng.play() < 0.5 ? -300 : 300), y: pred.y }, 0.25);
      }
      // the time loop: its old footprints come round again
      if (f.phase >= 2 && loop.tick(dt)) {
        gfBeat(g, { beat: 'rewind' });
        const old = history.slice(-3);
        old.forEach((o, i) => futureStomp(f, g, o, 0.4 + i * 0.45));
      }
    },
    onSmacked: (f, g) => {
      if (!foreseen) {
        blocks = 0;
        return false;
      }
      // it saw that coming; but it can only see so many futures at once
      blocks++;
      gfBeat(g, { beat: 'foreseen', f });
      const cap = heat(g).rank === 0 ? 2 : 3;
      if (blocks >= cap) {
        blocks = 0;
        overload = 1.6;
        gfBeat(g, { beat: 'overload', f });
        f.stun(0.8);
      }
      return true;
    },
    onDeath: (f, g) => {
      bin.flush();
      if (!ready) return;
      ready = false;
      gfBeat(g, { beat: 'died', f });
      if (g.inWave()) act(g, { beat: 'stageMusic' });
    },
  };
};

// ——— 40. THE SOLE PROPRIETOR UNBOUND (wave 100) ———

/** Most peels in the Last Slice montage, and seconds between them. */
const MONTAGE_MAX = 12;
const MONTAGE_GAP = 0.26;

/** The stone gaze: his eyes and their beam down to a pizza for `tell` s, the mirror shield at `shieldX`. */
export interface Gaze<F = FootState, P = PizzaState> {
  f: F;
  p: P;
  tell: number;
  t0: number;
  shieldX: number;
}

/** A black hole: where it is (its rim the prop), and when it next swallows a slice. */
export interface Hole {
  x: number;
  y: number;
  prop: Prop;
  swallowT: number;
}

/** The Last Slice's montage: the peels on the wall (their ids filled in by the view, as far as the wall is drawn). */
export interface Montage {
  ids: string[];
}

export type UnboundBeat<F = FootState, P = PizzaState> =
  /** He arrives (YOUR TABLE IS MINE., ACT I: COMICS); each act starts (the Dawn of Time answers it:
   *  scene-soleunbound.ts hears it), with its look. */
  | { beat: 'enter'; f: F }
  | { beat: 'act'; phase: number }
  | { beat: 'actCard'; phase: number }
  /** Phase 1: the fist (POW! smashed, KRAK! landed); his smacks in the first act (a comic word, now and then). */
  | { beat: 'fist' }
  | { beat: 'pow'; p: P }
  | { beat: 'krak'; p: P }
  | { beat: 'smacked'; f: F }
  /** Phase 2: frost (THAWED!: its ring) and fire (each burn, put out: its puff). */
  | { beat: 'frost' }
  | { beat: 'thawed'; p: P }
  | { beat: 'fire' }
  | { beat: 'burn'; p: P }
  | { beat: 'putOut'; p: P }
  /** Phase 3: HIS EYES GLOW… (his eyes, the beam), the beam drawn each tick until it ends; thrown back (the lightning;
   *  him grey for a moment); the pizza petrified (grey for `ms`). */
  | { beat: 'gaze'; gz: Gaze<F, P> }
  | { beat: 'gazeTick'; gz: Gaze<F, P> }
  | { beat: 'gazeEnd'; gz: Gaze<F, P> }
  | { beat: 'reflected'; gz: Gaze<F, P> }
  | { beat: 'greyed'; f: F }
  | { beat: 'stoneGaze' }
  | { beat: 'petrified'; p: P; ms: number }
  /** Phase 4: a black hole opens (the Dawn of Time's floating things are dragged to it, scene-soleunbound.ts); it
   *  closes (heard there too), and shrinks away (collapsed: its ring); SWALLOWED! (a slice flying in). */
  | { beat: 'hole'; o: Hole }
  | { beat: 'holeOpen'; x: number; y: number }
  | { beat: 'holeClosed' }
  | { beat: 'holeGone'; o: Hole; collapsed: boolean }
  | { beat: 'swallowed'; p: P; o: Hole }
  /** Phase 5, the Last Slice: the heartbeat; GULP! (a pizza eaten); THE LAST SLICE; the wall lights up and the golden
   *  peel (SMACK THE GOLDEN PEEL!), the chewing clock round the last pizza (drawn each step, cleared, gone with the
   *  fight), each bite (HOLD ON! on Mild); the montage (its ids filled in by the view) and each peel's burst; SMACK HIM
   *  FOR GOOD! (and the wall's light back off). */
  | { beat: 'heartbeat' }
  | { beat: 'gulp'; f: F; p: P }
  | { beat: 'lastSlice' }
  | { beat: 'gather' }
  | { beat: 'goldUp' }
  | { beat: 'chew'; p: P; k: number }
  | { beat: 'chewClear' }
  | { beat: 'chewGone' }
  | { beat: 'bite' }
  | { beat: 'holdOn'; p: P }
  | { beat: 'montage'; m: Montage }
  | { beat: 'montagePeel'; f: F; id: string; i: number }
  | { beat: 'smackHim'; f: F }
  | { beat: 'wallDim' }
  /** FOR GOOD! (the one that counts); his fall (the Dawn of Time's sun breaks free: scene-soleunbound.ts hears it),
   *  each pizza he ate flying back out, THE PIZZAS ARE FREE!. */
  | { beat: 'forGood'; f: F }
  | { beat: 'beaten' }
  | { beat: 'died'; f: F }
  | { beat: 'freed'; f: F; p: P }
  | { beat: 'free' };

const ubBeat = (g: G, e: UnboundBeat) => g.look.boss('soleunbound', e);

/** The point on the segment (x1, y1)–(x2, y2) nearest p, as [x, y] (the nearest point on the whole line, as Phaser's
 *  Line.GetNearestPoint works it out, clamped to the segment's box). */
function nearest(x1: number, y1: number, x2: number, y2: number, p: { x: number; y: number }): [number, number] {
  let qx = 0;
  let qy = 0;
  const L2 = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
  if (L2 !== 0) {
    const r = ((p.x - x1) * (x2 - x1) + (p.y - y1) * (y2 - y1)) / L2;
    qx = x1 + r * (x2 - x1);
    qy = y1 + r * (y2 - y1);
  }
  return [clamp(qx, Math.min(x1, x2), Math.max(x1, x2)), clamp(qy, Math.min(y1, y2), Math.max(y1, y2))];
}

const soleunbound = (): Brain<G> => {
  const bin = new Bin();
  const phaseBin = new Bin();
  let ready = false;
  const fist = new Every(6, 3);
  const elements = new Every(9, 4);
  const gaze = new Every(8, 3);
  const holeCd = new Every(7, 2);
  let gazing = false;
  let hole: Hole | null = null;
  // the Last Slice
  let eaten: Pizza[] = [];
  let lastOne: Pizza | null = null;
  let finale: 'none' | 'eating' | 'gather' | 'montage' | 'smack' = 'none';
  let chewT = 0;
  let chewing = false;
  let gold: Prop | null = null;

  const setup = (f: Foot, g: G) => {
    ready = true;
    const h = heat(g);
    fist.every = h.cooldown(6);
    elements.every = h.cooldown(9);
    gaze.every = h.cooldown(8);
    holeCd.every = h.cooldown(7);
    ubBeat(g, { beat: 'enter', f });
    // (the Dawn of Time answers each phase: the tear in the sky, frost, stone, the pull of the hole, the frozen sun
    // straining; scene-soleunbound.ts hears it)
    ubBeat(g, { beat: 'act', phase: f.phase });
  };

  // ——— Phase 1: the gauntlet ———
  const throwFist = (g: G) => {
    const h = heat(g);
    const ps = g.alivePizzas();
    const n = h.rank >= 3 ? 2 : 1;
    const picks = [...ps].sort(() => rng.play() - 0.5).slice(0, n);
    ubBeat(g, { beat: 'fist' });
    for (const p of picks) {
      laneDrop(
        g,
        p,
        {
          key: 'p_gauntlet',
          scale: 0.62,
          warn: h.windup(1.0),
          fall: h.windup(1.5),
          hits: h.hits(2),
          halfW: 110,
          halfH: 120,
          color: 0xffd23f,
          label: 'POW!',
          onClear: () => ubBeat(g, { beat: 'pow', p }),
          onLand: (q) => {
            ubBeat(g, { beat: 'krak', p: q });
            g.combat.hitPizza(q, h.slices(1), 'PUNCHED!', '#ffd23f');
          },
        },
        phaseBin,
      );
    }
  };

  // ——— Phase 2: frost and fire ———
  const frostAndFire = (g: G) => {
    const h = heat(g);
    const ps = [...g.alivePizzas()].sort(() => rng.play() - 0.5);
    const icy = ps[0];
    const hot = ps[1] ?? null;
    if (icy) {
      ubBeat(g, { beat: 'frost' });
      const sec = h.windup(6);
      g.freezePerk(icy, sec);
      const prop = hitProp(g, {
        key: 'p_frost',
        x: icy.x,
        y: icy.surfaceY - 70,
        scale: 0.8,
        hits: h.hits(3),
        sec,
        r: 110,
        label: 'THAWED!',
        follow: () => ({ x: icy.x, y: icy.surfaceY - 70 }),
        hitSfx: 'sfx_soleunbound_frost',
        onClear: () => {
          icy.freezePerk(0.01);
          ubBeat(g, { beat: 'thawed', p: icy });
        },
        onFail: () => {
          if (!icy.dead && g.inWave()) g.combat.hitPizza(icy, h.slices(1), 'FROZEN SOLID!', '#9ad8ff');
        },
      });
      phaseBin.add(() => prop.destroy());
    }
    if (hot) {
      ubBeat(g, { beat: 'fire' });
      const every = [5, 4, 4, 3.5, 3][h.rank];
      let burns = 0;
      const prop = hitProp(g, {
        key: 'p_pizzaflame',
        x: hot.x,
        y: hot.surfaceY - 80,
        scale: 0.8,
        hits: h.hits(3),
        r: 110,
        label: 'PUT OUT!',
        follow: () => ({ x: hot.x, y: hot.surfaceY - 80 }),
        clearSfx: 'sfx_soleunbound_douse',
        onClear: () => ubBeat(g, { beat: 'putOut', p: hot }),
      });
      const tick = g.clock.timer({
        delay: every * 1000,
        loop: true,
        callback: () => {
          if (!prop.alive() || hot.dead || !g.inWave()) return tick.remove();
          ubBeat(g, { beat: 'burn', p: hot });
          g.combat.hitPizza(hot, 1, 'BURNING!', '#ff7a2a');
          if (++burns >= 3) {
            prop.clear();
            tick.remove();
          }
        },
      });
      phaseBin.add(() => {
        tick.remove();
        prop.destroy();
      });
    }
  };

  // ——— Phase 3: the stone gaze ———
  const stoneGaze = (f: Foot, g: G) => {
    const h = heat(g);
    const p = rnd(g.alivePizzas());
    if (!p) return;
    gazing = true;
    const tell = h.windup(2.6);
    let reflected = false;
    const shieldX = clamp(p.x + (p.x > 960 ? -230 : 230), 200, 1720);
    const gz: Gaze = { f, p, tell, t0: 0, shieldX };
    ubBeat(g, { beat: 'gaze', gz });
    const mirror = hitProp(g, {
      key: 'p_mirrorshield',
      x: shieldX,
      y: 560,
      scale: 0.75,
      hits: h.hits(3),
      sec: tell,
      r: 100,
      label: 'REFLECTED!',
      hitSfx: 'sfx_kit_prophit',
      clearSfx: 'sfx_soleunbound_reflect',
      onClear: () => {
        reflected = true;
      },
    });
    gz.t0 = g.clock.now;
    ubBeat(g, { beat: 'gazeTick', gz });
    const end = phaseBin.add(() => {
      ubBeat(g, { beat: 'gazeEnd', gz });
      mirror.destroy();
      gazing = false;
    });
    g.clock.after(tell * 1000, () => {
      end();
      if (!f.alive || !g.inWave()) return;
      if (reflected) {
        // the gaze bounces off the shield and back into him
        ubBeat(g, { beat: 'reflected', gz });
        g.combat.damageFoot(f, f.maxHp * 0.04, 'TURNED TO STONE!');
        f.stun(2);
        ubBeat(g, { beat: 'greyed', f });
        return;
      }
      ubBeat(g, { beat: 'stoneGaze' });
      g.freezePerk(p, h.stun(10));
      ubBeat(g, { beat: 'petrified', p, ms: h.stun(10) * 1000 });
      g.combat.hitPizza(p, 1, 'PETRIFIED!', '#c7ccd4');
      // anyone caught in the gaze turns to stone too
      const pp = g.peel.pos;
      const [nx, ny] = nearest(f.cx, f.cy - 40, p.x, p.surfaceY - 20, pp);
      if (Math.hypot(pp.x - nx, pp.y - ny) < 70) g.peel.stun(h.stun(1.5), 'STONED!');
    });
  };

  // ——— Phase 4: the black hole ———
  const openHole = (g: G) => {
    const h = heat(g);
    const x = 520 + rng.play() * 880;
    const y = 520;
    const o = { x, y, swallowT: [5, 4, 4, 3.5, 3][h.rank] } as Hole;
    ubBeat(g, { beat: 'hole', o });
    o.prop = hitProp(g, {
      key: 'p_reticle',
      x,
      y,
      scale: 0.01,
      hits: h.hits(5),
      r: 150,
      label: 'COLLAPSED!',
      badgeDy: -170,
      clearSfx: 'sfx_soleunbound_collapse',
      onClear: () => closeHole(g, true),
    });
    hole = o;
    phaseBin.add(() => closeHole(g, false));
    // (everything floating in the arena is dragged towards it: scene-soleunbound.ts hears it)
    ubBeat(g, { beat: 'holeOpen', x, y });
  };
  const closeHole = (g: G, collapsed: boolean) => {
    if (!hole) return;
    const o = hole;
    hole = null;
    ubBeat(g, { beat: 'holeClosed' });
    o.prop.destroy();
    ubBeat(g, { beat: 'holeGone', o, collapsed });
    holeCd.t = holeCd.every;
  };

  // ——— Phase 5: the Last Slice ———
  const lastSlice = (f: Foot, g: G) => {
    finale = 'eating';
    phaseBin.flush();
    const end = retreat(g);
    bin.add(end);
    shield(g, f, true);
    f.puppet = true;
    ubBeat(g, { beat: 'heartbeat' });
    g.dramatic(1.2);
    const ps = [...g.alivePizzas()].sort((p, q) => q.slices - p.slices);
    lastOne = ps[0] ?? null;
    eaten = ps.slice(1);
    g.clock.tween({ targets: f, x: lastOne ? lastOne.x : 960, y: 420, duration: 900, ease: 'Sine.InOut' });
    // he eats every pizza but one, one gulp at a time
    eaten.forEach((p, i) => {
      g.clock.after(1000 + i * 650, () => {
        if (!f.alive) return;
        p.flags.eaten = true;
        g.build.recompute();
        ubBeat(g, { beat: 'gulp', f, p });
      });
    });
    g.clock.after(1300 + eaten.length * 650, () => {
      if (!f.alive) return;
      g.banner('THE LAST SLICE', 'Every peel on the wall lends you its power', 'phase');
      ubBeat(g, { beat: 'lastSlice' });
      gather(f, g);
    });
  };

  /** The wall's peels light up and pour their power into one golden peel; smack it (or press Space). */
  const gather = (f: Foot, g: G) => {
    finale = 'gather';
    const h = heat(g);
    ubBeat(g, { beat: 'gather' });
    gold = hitProp(g, {
      key: 'p_goldpeel',
      x: 960,
      y: 560,
      scale: 0.75,
      hits: 1,
      r: 150,
      label: 'UNLEASHED!',
      clearSfx: 'sfx_soleunbound_final',
      onClear: () => montage(f, g),
    });
    ubBeat(g, { beat: 'goldUp' });
    // Space (or the slam button) unleashes it too
    const take = () => {
      if (finale === 'gather' && gold?.alive()) gold.clear();
      if (finale === 'gather') {
        montage(f, g);
        return true;
      }
      return false;
    };
    g.peel.slamTaken = take;
    bin.add(() => {
      if (g.peel.slamTaken === take) g.peel.slamTaken = null;
      gold?.destroy();
    });
    // meanwhile he chews his way towards the last pizza (it never drops below a slice on Mild)
    chewT = [14, 10, 8, 7, 6][h.rank];
    chewing = true;
    bin.add(() => ubBeat(g, { beat: 'chewGone' }));
  };

  const montage = (f: Foot, g: G) => {
    if (finale !== 'gather') return;
    finale = 'montage';
    ubBeat(g, { beat: 'chewClear' });
    gold?.destroy();
    // the equipped peel first, then the rest of the wall (capped so it stays a quick burst)
    const m: Montage = { ids: [] };
    ubBeat(g, { beat: 'montage', m });
    const ids = m.ids.length ? m.ids : [g.peelId];
    const picks = ids.slice(0, MONTAGE_MAX);
    g.dramatic(0.4);
    picks.forEach((id, i) => {
      g.clock.after(i * MONTAGE_GAP * 1000, () => {
        if (!f.alive) return;
        ubBeat(g, { beat: 'montagePeel', f, id, i });
      });
    });
    g.clock.after(picks.length * MONTAGE_GAP * 1000 + 500, () => {
      if (!f.alive) return;
      finale = 'smack';
      shield(g, f, false);
      // only your smack finishes him (burns and passives do nothing now)
      f.vuln = 0;
      f.hp = Math.min(f.hp, Math.max(1, f.maxHp * 0.01));
      f.stun(999);
      g.banner('SMACK HIM FOR GOOD!', 'One smack. Make it count.', 'clear');
      ubBeat(g, { beat: 'smackHim', f });
      mark(g, 'p_reticle', f.cx, f.cy, 30, 1.2);
      ubBeat(g, { beat: 'wallDim' });
    });
  };

  return {
    names: ['THE GAUNTLET', 'FROST AND FIRE', 'THE STONE GAZE', 'THE BLACK HOLE', 'THE LAST SLICE'],
    info: [
      'Comics: a giant fist comes down a lane · smack the fist before it lands',
      'Norse: he freezes one pizza and sets another alight · smack the ice and the flames',
      'Greek: his eyes glow and he stares down a pizza · smack the mirror shield to throw the gaze back, and keep your peel out of the beam',
      'Cosmic: a black hole opens, pulls your peel and swallows slices · smack its rim until it collapses',
      'He eats every pizza but one · smack the golden peel (or press Space) to unleash every peel you own, then smack him for good',
    ],
    cards: [
      {
        what: 'Comics: a giant fist comes down a lane',
        hit: 'Smack the fist before it lands',
        miss: 'The fist punches a slice off that pizza',
        show: [{ key: 'p_gauntlet', label: 'Fist', hits: (h) => h.hits(2) }],
      },
      {
        what: 'Norse: he freezes one pizza and sets another alight',
        hit: 'Smack the ice and smack out the flames',
        miss: 'Frozen and burning pizzas lose slices',
        show: [
          { key: 'p_frost', label: 'Ice', hits: (h) => h.hits(3) },
          { key: 'p_pizzaflame', label: 'Flames', hits: (h) => h.hits(3) },
        ],
      },
      {
        what: 'Greek: his eyes glow and he stares down a pizza',
        hit: 'Smack the mirror shield to throw the gaze back',
        miss: 'The pizza is petrified and loses a slice; the beam stuns the peel',
        show: [{ key: 'p_mirrorshield', label: 'Mirror shield', hits: (h) => h.hits(3) }],
      },
      {
        what: 'Cosmic: a black hole pulls your peel and swallows slices',
        hit: 'Smack the black hole’s rim until it collapses',
        miss: 'It keeps pulling the peel and eating slices',
        show: [{ key: 'p_blackhole', label: 'Black hole', hits: (h) => h.hits(5) }],
      },
      {
        what: 'He eats every pizza but one',
        hit: 'Smack the golden peel (or press Space), then smack him',
        miss: 'Your last pizza is all that’s left',
        show: [
          { key: 'p_goldpeel', label: 'Golden peel', hits: 1 },
          { key: '@boss', label: 'Then smack him' },
        ],
      },
    ],
    phases: () => 5,
    upkeep: (f, dt, g) => {
      if (!ready) setup(f, g);
      // the Last Slice is staged by hand (the phase-change beat would hand him back his own AI)
      if (finale !== 'none') f.puppet = true;
      // the black hole pulls the peel and the feet, and swallows slices
      if (hole && g.inWave()) {
        const o = hole;
        const ptr = g.peel.pointer;
        const dx = o.x - ptr.x;
        const dy = o.y - ptr.y;
        const d = Math.hypot(dx, dy);
        if (d > 40 && d < 900) {
          const pull = [70, 90, 110, 130, 150][heat(g).rank] * dt;
          ptr.x += (dx / d) * pull;
          ptr.y += (dy / d) * pull;
        }
        for (const ft of g.feet) if (ft.alive && !ft.isBossLike && Math.abs(ft.x - o.x) < 600) ft.x += Math.sign(o.x - ft.x) * 30 * dt;
        o.swallowT -= dt;
        if (o.swallowT <= 0) {
          // (a slice every 5 s on Regular, was 4: the black hole came fourth of five phases and ended runs)
          o.swallowT = [5, 5, 4, 3.5, 3][heat(g).rank];
          const ps = g.alivePizzas();
          const p = ps.length ? ps.reduce((b, q) => (Math.abs(q.x - o.x) < Math.abs(b.x - o.x) ? q : b)) : null;
          if (p) {
            g.combat.hitPizza(p, 1, 'SWALLOWED!', '#b06bff');
            ubBeat(g, { beat: 'swallowed', p, o });
          }
        }
      }
      // the Last Slice: his chewing clock around the one pizza left
      if (finale === 'gather' && lastOne && chewing) {
        chewT -= dt;
        const h = heat(g);
        const total = [14, 10, 8, 7, 6][h.rank];
        const k = 1 - Math.max(0, chewT) / total;
        ubBeat(g, { beat: 'chew', p: lastOne, k });
        if (chewT <= 0) {
          chewT = total;
          ubBeat(g, { beat: 'bite' });
          if (!lastOne.dead) {
            const bite = h.rank === 0 ? Math.min(1, lastOne.slices - 1) : h.slices(1);
            if (bite > 0) g.combat.hitPizza(lastOne, bite, 'NIBBLE!', '#ff4fd8');
            else ubBeat(g, { beat: 'holdOn', p: lastOne });
          }
        }
      }
    },
    update: (f, dt, g) => {
      if (finale !== 'none') return;
      if (f.phase === 1 && fist.tick(dt)) throwFist(g);
      if (f.phase === 2 && elements.tick(dt)) frostAndFire(g);
      if (f.phase === 3 && !gazing && gaze.tick(dt)) stoneGaze(f, g);
      if (f.phase === 4 && !hole && holeCd.tick(dt)) openHole(g);
    },
    onSmacked: (f, g) => {
      if (finale === 'smack') {
        // the one that counts
        g.dramatic(1.4);
        ubBeat(g, { beat: 'forGood', f });
        f.hp = Math.min(f.hp, 0.5);
        f.vuln = 1;
        return false;
      }
      if (finale !== 'none') return true;
      // comic-book hits in the first act
      if (f.phase === 1) ubBeat(g, { beat: 'smacked', f });
      return false;
    },
    onPhase: (f, phase, g) => {
      phaseBin.flush();
      closeHole(g, false);
      ubBeat(g, { beat: 'act', phase });
      ubBeat(g, { beat: 'actCard', phase });
      if (phase === 5) lastSlice(f, g);
    },
    onDeath: (f, g) => {
      phaseBin.flush();
      bin.flush();
      closeHole(g, false);
      if (!ready) return;
      ready = false;
      // (the tear in the sky seals and the sun breaks free: scene-soleunbound.ts hears it); the sole cracks open into
      // light, and the pizzas he ate come flying back out
      ubBeat(g, { beat: 'beaten' });
      ubBeat(g, { beat: 'died', f });
      for (const p of eaten) {
        p.flags.eaten = false;
        ubBeat(g, { beat: 'freed', f, p });
      }
      eaten = [];
      g.build.recompute();
      g.clock.after(1300, () => {
        g.shop.layoutPizzas();
        ubBeat(g, { beat: 'free' });
      });
    },
  };
};

export const ACT10: Record<string, () => Brain<G>> = { mirrorpeel, soleprop, ghostfuture, soleunbound };
