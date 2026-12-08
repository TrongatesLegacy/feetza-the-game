// The fights of Stages 4–6, in the core: the Short-Order Shoe, T-Rex Toes, Ice
// Skate Ivy, the Colossus, the UFO Toe and the Cosmic Croc. Each is a brain with the `Game` as its arena: its moves
// on the game clock, its props core clickables, its outcomes commands on the game; each moment it names is a beat
// (`<Fight>Beat` below) whose choreography is src/game/view/bosses/act1b.ts.
//
// Gameplay randomness is rng.play (through the kit's `rnd`), the T-Rex's frightened feet's moment to leave included;
// cosmetic randomness is the view's.

import type { ClockTween } from '../clock';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import { rng, shuffle } from '../rng';
import type { FightGame } from './beats';
import { type Brain, Every, type HeatScale, heatScale } from './brain';
import { entrance, hitSoft, once } from './nzkit';
import { COLOSSUS_PLATES, COLOSSUS_SLIT } from './colossusShape';
import type { HeatId } from '../../data/difficulty';
import { type MarkHandle, type Prop, bossMove, dropOn, heat, hitProp, laneOf, mark, retreat, rnd, twin } from './kit';
import { move } from './script';
import { BOSS_CREW } from '../../data/stages';

type G = FightGame;
type Foot = FootState;
type Pizza = PizzaState;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ——— Helpers for this batch ———

/** Temporary speed-ups on regular feet. The scene resets `hurry` every frame, so these go on speedMul
 * and are put back when they run out (or the fight ends). */
class Boosts {
  private m = new Map<Foot, { base: number; until: number }>();
  add(g: G, o: Foot, mult: number, sec: number): boolean {
    const e = this.m.get(o);
    if (e) {
      e.until = Math.max(e.until, g.clock.now + sec);
      o.speedMul = e.base * mult;
      return false;
    }
    this.m.set(o, { base: o.speedMul, until: g.clock.now + sec });
    o.speedMul *= mult;
    return true;
  }
  tick(g: G): void {
    for (const [o, e] of this.m) {
      if (o.alive && g.clock.now < e.until) continue;
      if (o.alive) o.speedMul = e.base;
      this.m.delete(o);
    }
  }
  clear(): void {
    for (const [o, e] of this.m) if (o.alive) o.speedMul = e.base;
    this.m.clear();
  }
}

/** Regular feet that are on the table (not waiting off screen, not a boss, not being eaten). */
const regulars = (g: G): Foot[] => g.feet.filter((o) => o.alive && !o.isBossLike && !o.held && !o.puppet && o.y > 0);

/** The run's base smack damage: anything well above it is a critical hit. */
function bigHit(g: G, dmg: number): boolean {
  const base = g.run?.stats?.damage ?? 10;
  return dmg >= base * 1.6;
}

// ——— Stage 4 mini-boss: SHORT-ORDER SHOE ———

/** A grabbing hand's order: the pizza, the side it reaches from, and the points of its reach. */
export interface Order<P = PizzaState> {
  p: P;
  slices: number;
  fromLeft: boolean;
  dir: number;
  /** Hand scale (the hand is drawn at 400×300). */
  S: number;
  shoulder: { x: number; y: number };
  start: { x: number; y: number };
}

export type ShortOrderBeat<P = PizzaState> =
  | { beat: 'order'; o: Order<P> }
  /** The hand lunges in (its sleeve goes in first); the hand prop is up; the arm follows it to (x, y). */
  | { beat: 'grab'; o: Order<P> }
  | { beat: 'hand'; o: Order<P>; prop: import('./kit').PropState }
  | { beat: 'arm'; o: Order<P>; x: number; y: number }
  | { beat: 'jolt' }
  | { beat: 'togo' }
  /** It whips back out (with a slice if it `got` one: `prop` its picture's place), or its sleeve just goes. */
  | { beat: 'whip'; o: Order<P>; prop: import('./kit').PropState; got: boolean }
  | { beat: 'sleeveGone'; o: Order<P> };

const soBeat = (g: G, e: ShortOrderBeat) => g.look.boss('shortorder', e);

const shortorder = (): Brain<G> => {
  let next = 3;
  let busy = false;
  let hand: Prop | null = null;
  let order: Order | null = null;
  let endRetreat: (() => void) | null = null;
  const finish = (f: Foot) => {
    busy = false;
    endRetreat?.();
    endRetreat = null;
    f.pinned = false;
  };
  /** Hand scale: the hand is drawn at 400×300. */
  const S = 0.72;
  /** Every other foot steps back, and a fast hand lunges in from the side for a marked pizza. */
  const orderUp = (f: Foot, g: G) => {
    const h = heat(g);
    const p = rnd(g.alivePizzas());
    if (!p) return;
    busy = true;
    f.pinned = true;
    endRetreat = retreat(g);
    const warn = h.windup(0.8);
    const slices = h.slices(f.phase >= 2 ? 2 : 1);
    const hits = h.hits(3);
    // edge pizzas get reached from their own side; the middle one from either
    const fromLeft = p.x < 700 ? true : p.x > 1220 ? false : rng.play() < 0.5;
    const dir = fromLeft ? 1 : -1;
    const lunge = 0.35;
    // more hits needed = more time: it creeps the last stretch so it's always catchable
    const creep = 2.4 + hits * 0.45;
    // the hand reaches in low, at table height (clear of the NEW FOOT card on the left); the arm comes down from off screen
    const gy = p.surfaceY - 55;
    const shoulder = { x: fromLeft ? -340 : 2260, y: gy - 190 };
    const start = { x: fromLeft ? -220 : 2140, y: gy - 70 };
    // (kept on screen: with five pizzas the edge ones sit close to the side)
    const hold = { x: clamp(p.x - dir * (p.radius + 200), 170, 1750), y: gy - 24 };
    const grab = { x: p.x - dir * (p.radius * 0.25 + 70), y: gy };
    const o: Order = { p, slices, fromLeft, dir, S, shoulder, start };
    const ret = mark(g, 'p_reticle', p.x, p.surfaceY - 30, warn + lunge + creep, 0.75);
    mark(g, 'p_ticket', p.x, p.surfaceY - 245, warn + 0.6);
    soBeat(g, { beat: 'order', o });
    g.clock.after(warn * 1000, () => {
      if (!f.alive || !g.inWave() || p.dead) {
        finish(f);
        return;
      }
      const t0 = g.clock.now * 1000;
      // the sleeve goes in first so the hand draws over its end
      order = o;
      soBeat(g, { beat: 'grab', o });
      /** A smack knocks the hand back a little (it recovers in a moment). */
      let jolt = 0;
      const at = () => {
        const t = (g.clock.now * 1000 - t0) / 1000;
        jolt = Math.max(0, jolt - 0.016 / 0.2);
        const back = -dir * 46 * jolt;
        if (t < lunge) {
          const k = 1 - (1 - t / lunge) ** 2;
          return { x: start.x + (hold.x - start.x) * k + back, y: start.y + (hold.y - start.y) * k };
        }
        const k = Math.min(1, (t - lunge) / creep);
        // grabby fingers: a little twitch as it creeps in
        return { x: hold.x + (grab.x - hold.x) * k + back, y: hold.y + (grab.y - hold.y) * k + Math.sin(t * 18) * 4 };
      };
      const done = (got: boolean) => {
        ret.gone(true);
        const had = hand;
        hand = null;
        const sl = order;
        order = null;
        if (!had) {
          if (sl) soBeat(g, { beat: 'sleeveGone', o: sl });
          finish(f);
          return;
        }
        // the hand whips back out the way it came, with a slice if it got one (the prop's own fade is hidden)
        soBeat(g, { beat: 'whip', o, prop: had.p, got });
        finish(f);
      };
      hand = hitProp(g, {
        key: 'p_order_hand',
        x: start.x,
        y: start.y,
        scale: S,
        hits,
        r: 125,
        // the count sits under the hand, on the table, where nothing covers it
        badgeDy: 118,
        sec: lunge + creep,
        follow: () => {
          const q = at();
          if (order) soBeat(g, { beat: 'arm', o: order, x: q.x, y: q.y });
          return q;
        },
        onHit: () => {
          jolt = 1;
          soBeat(g, { beat: 'jolt' });
        },
        label: 'ORDER CANCELLED!',
        onClear: () => done(false),
        onFail: () => {
          if (f.alive && !p.dead && g.inWave()) {
            soBeat(g, { beat: 'togo' });
            g.combat.hitPizza(p, slices, slices > 1 ? 'TWO TO GO!' : 'TO GO!');
          }
          done(true);
        },
      });
      soBeat(g, { beat: 'hand', o, prop: hand.p });
    });
  };
  return {
    names: ['ORDER UP', 'RUSH HOUR'],
    info: ['The feet step back and a grabbing hand reaches for the marked pizza · whack the hand before it grabs a slice', 'Same hand, but it grabs two slices · whack it before it reaches the pizza'],
    cards: [
      {
        what: 'The feet step back and a hand reaches for a pizza',
        hit: 'Whack the hand before it grabs a slice',
        miss: 'It snatches a slice to go',
        show: [{ key: 'p_order_hand', label: 'Grabbing hand', hits: (h) => h.hits(3) }],
      },
      {
        what: 'Rush hour: the hand comes back for two slices',
        hit: 'Whack the hand before it reaches the pizza',
        miss: 'It snatches two slices to go',
        show: [{ key: 'p_order_hand', label: 'Grabbing hand', hits: (h) => h.hits(3) }],
      },
    ],
    update: (f, dt, g) => {
      if (busy || !g.inWave()) return;
      next -= dt;
      if (next > 0 || f.puppet) return;
      next = heat(g).cooldown(f.phase >= 2 ? 6.5 : 8);
      orderUp(f, g);
    },
    onDeath: (f, g) => {
      hand?.destroy();
      hand = null;
      if (order) soBeat(g, { beat: 'sleeveGone', o: order });
      order = null;
      finish(f);
    },
  };
};

// ——— Stage 4 boss: T-REX TOES ———

/** A baby dino's dash: its pizza, where it starts and which way it runs, its height, when it set off and its pause. */
export interface Dino<P = PizzaState> {
  p: P;
  sx: number;
  dir: number;
  fromLeft: boolean;
  y: number;
  feetY: number;
  /** The game time (ms) it popped in, and its pause before it runs (s). */
  t0: number;
  pause: number;
  prop: import('./kit').PropState | null;
}

export type TrexBeat<F = FootState, P = PizzaState> =
  /** A foot that isn't a dino runs off (`delay`: ms before it goes). */
  | { beat: 'flee'; o: F; delay: number }
  | { beat: 'hungry'; p: P }
  /** A dino pops in (its shadow and run line); its prop is up; where it is now; dust as it runs; knocked out; a chomp. */
  | { beat: 'dino'; d: Dino<P> }
  | { beat: 'dinoProp'; d: Dino<P> }
  | { beat: 'dinoAt'; d: Dino<P>; x: number }
  | { beat: 'dust'; x: number; y: number }
  | { beat: 'bonk'; d: Dino<P> }
  | { beat: 'chomp' }
  /** Snack time: the snack hauled down (to `vy`, `vh` tall) under a reticle; the lunge; the bite; the snack eaten. */
  | { beat: 'snack'; f: F; v: F; vy: number; vh: number; ret: import('./kit').Mark }
  | { beat: 'lunge' }
  | { beat: 'bite'; f: F; v: F; vy: number }
  | { beat: 'eaten'; f: F; v: F }
  /** `full`: that was his last snack this phase (SNACK_MAX). */
  | { beat: 'healed'; f: F; heal: number; vy: number; full: boolean }
  /** The snack let go (its trembling stops). */
  | { beat: 'released'; v: F }
  | { beat: 'roarStopped'; f: F }
  | { beat: 'breath'; f: F }
  | { beat: 'roar'; f: F }
  /** A foot freed from his grip as the fight ends. */
  | { beat: 'untinted'; o: F };

const trBeat = (g: G, e: TrexBeat) => g.look.boss('trex', e);

/** SNACK TIME: the first snack in a phase heals his health × this, by heat (Mild … Inferno); each one after it heals
 *  SNACK_FADE of the one before, and after SNACK_MAX in a phase he's full and snacks no more until the next phase. (Each
 *  heal was the same and came every 13 s, and his crew keeps arriving, so clearing it never starved him: a weak build's
 *  fight ran 20 minutes and more. Now a phase's snacks heal at most about 2.2 × the first: 6.5% Mild … 15% Inferno.) */
const SNACK_HEAL = [0.03, 0.04, 0.05, 0.06, 0.07];
const SNACK_FADE = 0.6;
const SNACK_MAX = 4;

const trex = (): Brain<G> => {
  const roar = new Every(9, 4);
  let dinoT = 3;
  let snackT = 4;
  /** Snacks eaten this phase (SNACK_MAX: he's full), and the phase they count in. */
  let snacks = 0;
  let snackPhase = 0;
  let roaring = 0;
  let snacking = false;
  let started = false;
  let lastSlam = -1;
  const dinos: Prop[] = [];
  const extra = new Set<Foot>();
  /** Set when the T-Rex goes down: queued dinos stay home. */
  let dead = false;
  /** The fight's markers still up (each until its time runs out), taken away if he goes down. */
  let marks: { h: MarkHandle; until: number }[] = [];
  const keep = (g: G, h: MarkHandle) => {
    marks = marks.filter((o) => !o.h.m.gone && g.clock.now < o.until);
    marks.push({ h, until: g.clock.now + h.m.sec });
  };

  /** Baby dinos dash along the front of the table for marked pizzas, each from the far side. */
  const hungryDinos = (g: G) => {
    const h = heat(g);
    const n = [1, 1, 2, 2, 3][h.rank];
    const speed = [330, 380, 430, 480, 540][h.rank];
    const pause = h.windup(1);
    // the dino's middle: it runs across the front of the plates, in front of the pizzas and above their labels
    const y = 948;
    const feetY = y + 62;
    const DS = 0.5;
    const ps = shuffle([...g.alivePizzas()]).slice(0, n);
    ps.forEach((p, i) => {
      // start as far from its pizza as the screen allows (clear of the sound buttons and the Peel Slam button)
      const fromLeft = p.x > 960;
      const sx = fromLeft ? 170 : 1720;
      const dir = fromLeft ? 1 : -1;
      const run = Math.abs(p.x - sx) / speed;
      const delay = i * 0.7;
      g.clock.after(delay * 1000, () => {
        if (!g.inWave() || p.dead || dead) return;
        // broadcast: the target first, then the dino pops in, flashes and pauses before it runs
        keep(g, mark(g, 'p_reticle', p.x, p.surfaceY - 30, 0.5 + pause + run, 0.75));
        trBeat(g, { beat: 'hungry', p });
        g.clock.after(500, () => {
          if (!g.inWave() || p.dead || dead) return;
          const t0 = g.clock.now * 1000;
          const d: Dino = { p, sx, dir, fromLeft, y, feetY, t0, pause, prop: null };
          trBeat(g, { beat: 'dino', d });
          let frameT = 0;
          let dustT = 0;
          let last = t0;
          let prop: Prop | null = null;
          prop = hitProp(g, {
            key: 'p_babydino',
            x: sx,
            y,
            scale: DS,
            hits: 1,
            r: 100,
            badgeDy: -112,
            sec: pause + run,
            follow: () => {
              const now = g.clock.now * 1000;
              const dt = (now - last) / 1000;
              last = now;
              const t = (now - t0) / 1000;
              if (t < pause) {
                trBeat(g, { beat: 'dinoAt', d, x: sx });
                return { x: sx, y };
              }
              // scamper: swap leg frames, kick up dust, bob
              frameT += dt;
              dustT += dt;
              if (frameT > 0.09 && prop?.alive()) {
                frameT = 0;
                prop.setKey(prop.p.key === 'p_babydino' ? 'p_babydino2' : 'p_babydino');
              }
              const k = Math.min(1, (t - pause) / run);
              const x = sx + (p.x - sx) * k;
              if (dustT > 0.12) {
                dustT = 0;
                trBeat(g, { beat: 'dust', x: x - dir * 50, y: feetY });
              }
              trBeat(g, { beat: 'dinoAt', d, x });
              return { x, y: y - Math.abs(Math.sin(t * 14)) * 14 };
            },
            label: 'BONK!',
            // knocked out: it flips over and tumbles off backwards
            onClear: () => trBeat(g, { beat: 'bonk', d }),
            onFail: () => {
              if (!p.dead && g.inWave() && !dead) {
                trBeat(g, { beat: 'chomp' });
                g.combat.hitPizza(p, h.slices(1), 'CHOMPED!', '#9cff6a');
              }
            },
          });
          d.prop = prop.p;
          trBeat(g, { beat: 'dinoProp', d });
          dinos.push(prop);
        });
      });
    });
  };

  /** He shakes and hauls a foot down into view, then swings over and eats it to heal. Can't be stopped. */
  const snackTime = (f: Foot, g: G): boolean => {
    const pool = regulars(g);
    if (!pool.length) return false;
    const v = pool.reduce((best, o) => (Math.abs(o.x - f.x) > Math.abs(best.x - f.x) ? o : best));
    snacking = true;
    f.puppet = true;
    v.puppet = true;
    v.shielded = true;
    v.setState('hover');
    const tell = 1.2;
    const home = { x: f.x, y: f.y };
    // the snack is hauled down to where everyone can see it, trembling
    const vy = clamp(v.y + 160, 520, 600);
    const vh = v.shape.footHeight * v.scale;
    g.clock.tween({ targets: v, y: vy, duration: 500, ease: 'Back.Out' });
    const ret = mark(g, 'p_reticle', v.x, vy - vh * 0.45, tell + 0.6, 0.9);
    keep(g, ret);
    trBeat(g, { beat: 'snack', f, v, vy, vh, ret: ret.m });
    // the shake
    const shake = g.clock.timer({ delay: 40, repeat: Math.floor((tell * 1000) / 40), callback: () => f.alive && (f.x = home.x + (rng.play() - 0.5) * 30) });
    const release = () => {
      trBeat(g, { beat: 'released', v });
      snacking = false;
      if (f.alive) f.puppet = false;
      if (v.alive) {
        v.puppet = false;
        v.shielded = false;
      }
    };
    g.clock.after(tell * 1000, () => {
      shake.remove();
      if (!f.alive || !v.alive) {
        release();
        return;
      }
      trBeat(g, { beat: 'lunge' });
      // anticipation: he rears up, then lunges across and down onto the snack
      move(g, f)
        .to(() => ({ y: f.y - 70 }), 220, 'Quad.Out')
        .if(() => {
          if (f.alive && v.alive) return true;
          release();
          return false;
        })
        .to(() => ({ x: v.x, y: vy - 30 }), 480, 'Back.In')
        .do(() => {
          if (!f.alive) return release();
          trBeat(g, { beat: 'bite', f, v, vy });
          if (v.alive) {
            v.setState('dying');
            trBeat(g, { beat: 'eaten', f, v });
            g.clock.tween({ duration: 260, ease: 'Quad.In', onComplete: () => v.destroy() });
          }
          // each snack this phase heals less than the last (counted when he bites, so one that got away is free)
          const heal = Math.round(f.maxHp * SNACK_HEAL[heat(g).rank] * SNACK_FADE ** snacks);
          snacks++;
          f.hp = Math.min(f.maxHp, f.hp + heal);
          trBeat(g, { beat: 'healed', f, heal, vy, full: snacks >= SNACK_MAX });
          // he stays over this lane: the move swung him across the table (he rises back to his hover)
          f.target = laneOf(g, f);
          g.clock.after(350, () => {
            snacking = false;
            if (!f.alive) return;
            f.puppet = false;
            f.setState('hover');
          });
        })
        .go();
    });
    return true;
  };

  return {
    names: ['HUNGRY DINOS', 'SNACK TIME', 'ROAR'],
    info: [
      'Baby dinos run along the table for the marked pizzas · one whack each before they reach it',
      "Shakes, then swings over and eats one of his own feet to heal, less each time, till he's full after four · it can't be stopped: clear the feet to starve him",
      'A deep breath, then a roar: every foot hurries and stomps twice · Peel Slam during the roar to stop it',
    ],
    cards: [
      {
        what: 'Baby dinos dash along the table for marked pizzas',
        hit: 'Whack each dino once before it gets there',
        miss: 'It chomps a slice off that pizza',
        show: [{ key: 'p_babydino', label: 'Baby dino', hits: 1 }],
      },
      {
        what: 'He grabs one of his own feet to eat and heal',
        hit: 'It can’t be stopped: clear his feet to starve him',
        miss: 'Each foot he eats heals him, a little less each time, till he’s full after four',
        show: [
          { key: '@foot:dino', label: 'His dinos' },
          { key: '@foot:raptor', label: 'His raptors' },
          { key: 'p_babydino', label: 'Baby dino', hits: 1 },
        ],
      },
      {
        what: 'A deep breath, then a roar: every stomp lands twice',
        hit: 'Peel Slam during the roar to stop it',
        miss: 'Every foot hurries and stomps twice for 3.5 seconds',
        icon: '📣',
      },
    ],
    update: (f, dt, g) => {
      if (!started) {
        started = true;
        // only his own join this fight (his crew, BOSS_CREW: the dinos and the raptor pack, which the wave's queue
        // already brings): anything else already on the table runs for it
        const own = new Set(BOSS_CREW.trex ?? ['dino']);
        for (const o of g.feet) {
          if (!o.alive || o.isBossLike || own.has(o.type.id)) continue;
          o.setState('dying');
          const delay = rng.play() * 300;
          trBeat(g, { beat: 'flee', o, delay });
          g.clock.tween({ duration: 600, delay, ease: 'Back.In', onComplete: () => o.destroy() });
        }
      }
      if (!g.inWave()) return;
      if (roaring > 0) {
        roaring -= dt;
        // a slam during the roar cancels it
        if (g.peel.lastSlam !== lastSlam && g.clock.now - g.peel.lastSlam < 0.25) {
          lastSlam = g.peel.lastSlam;
          roaring = 0;
          g.hurryT = 0;
          trBeat(g, { beat: 'roarStopped', f });
        }
        // every foot's stomp lands twice while the roar lasts
        for (const o of g.feet) {
          if (!o.alive || o.state !== 'stomp') {
            extra.delete(o);
            continue;
          }
          if (extra.has(o)) continue;
          extra.add(o);
          const p = o.target;
          g.clock.after(240, () => {
            if (!o.alive || !f.alive || !p || p.dead || !g.inWave()) return;
            g.clock.tween({ targets: o, y: o.y - 50, duration: 80, yoyo: true, ease: 'Quad.Out' });
            g.combat.hitPizza(p, 1, 'AGAIN!');
          });
        }
        if (roaring <= 0) {
          f.vuln = 1;
          extra.clear();
        }
      }
      if (snacking) return;
      // hungry dinos run in every phase
      dinoT -= dt;
      if (dinoT <= 0) {
        dinoT = heat(g).cooldown(7);
        hungryDinos(g);
      }
      if (f.phase !== snackPhase) {
        snackPhase = f.phase;
        snacks = 0;
      }
      if (f.phase >= 2) snackT -= dt;
      // (full: no more snacks this phase)
      if (f.phase >= 2 && snacks < SNACK_MAX && !f.puppet && f.state === 'hover') {
        // never on top of a dino run that's just starting
        if (snackT <= 0 && dinoT > 2.5) {
          snackT = snackTime(f, g) ? heat(g).cooldown(13) : 2;
        }
      }
      if (f.phase >= 3 && roaring <= 0 && roar.tick(dt)) {
        // tell: a deep breath first, so there's time to get the slam ready
        trBeat(g, { beat: 'breath', f });
        g.clock.after(1000, () => {
          if (!f.alive || !g.inWave()) return;
          trBeat(g, { beat: 'roar', f });
          g.hurry(1.4, 3.5);
          roaring = 3.5;
          f.vuln = 1.6; // wide open while it roars
        });
      }
    },
    onDeath: (f, g) => {
      dead = true;
      for (const d of dinos) d.destroy();
      dinos.length = 0;
      for (const m of marks) m.h.gone();
      marks = [];
      extra.clear();
      f.vuln = 1;
      // a foot mid-snack goes back to normal
      for (const o of g.feet) {
        if (o.alive && !o.isBossLike && o.puppet && o.shielded) {
          o.puppet = false;
          o.shielded = false;
          trBeat(g, { beat: 'untinted', o });
        }
      }
    },
  };
};

// ——— Stage 5 mini-boss: ICE SKATE IVY ———

/** A snowy lane: its pizza, the column's half width and its top and bottom. */
export interface Snow<P = PizzaState> {
  p: P;
  half: number;
  top: number;
  bottom: number;
}

export type IceSkateBeat<F = FootState, P = PizzaState> =
  /** The warning (a blinking outline, the cloud rolling in), the lane frozen, a flake, the snow's end. */
  | { beat: 'snow'; s: Snow<P> }
  | { beat: 'frozen'; s: Snow<P> }
  | { beat: 'flake'; s: Snow<P> }
  | { beat: 'frost'; o: F }
  | { beat: 'frostbite'; s: Snow<P>; x: number; y: number }
  | { beat: 'snowEnd'; s: Snow<P> }
  /** A step of her glide (glints); a foot sped up as she passes; the axel called. */
  | { beat: 'glide'; f: F; dt: number }
  | { beat: 'faster'; o: F }
  | { beat: 'axel'; f: F };

const isBeat = (g: G, e: IceSkateBeat) => g.look.boss('iceskate', e);

const iceskate = (): Brain<G> => {
  let snowT = 3;
  let swingT = 2;
  let swinging = 0;
  let snowy: Pizza | null = null;
  const boosts = new Boosts();
  const cleanup: (() => void)[] = [];

  /** Snow on one lane (never hers): a warning, then it freezes the feet in it, and smacking in it stuns the peel. */
  const snow = (f: Foot, g: G) => {
    const h = heat(g);
    const mine = laneOf(g, f);
    const p = rnd(g.alivePizzas().filter((q) => q !== mine && q !== f.target));
    if (!p) return;
    snowy = p;
    const half = p.radius * 1.05;
    // the column runs from just under the boss bar to below the plate
    const s: Snow = { p, half, top: 240, bottom: p.surfaceY + 60 };
    const { top, bottom } = s;
    const warn = h.windup(1.3);
    const dur = 4.5;
    isBeat(g, { beat: 'snow', s });
    let live = false;
    let over = false;
    let flakes: ClockTween | null = null;
    const end = () => {
      if (over) return;
      over = true;
      live = false;
      if (snowy === p) snowy = null;
      flakes?.remove();
      isBeat(g, { beat: 'snowEnd', s });
    };
    cleanup.push(end);
    g.clock.after(warn * 1000, () => {
      if (over) return;
      if (!f.alive || !g.inWave() || p.dead) {
        end();
        return;
      }
      live = true;
      isBeat(g, { beat: 'frozen', s });
      const t0 = g.clock.now;
      flakes = g.clock.timer({
        delay: 70,
        loop: true,
        callback: () => {
          if (!live) return;
          isBeat(g, { beat: 'flake', s });
          // everything in the lane freezes (and stays frozen until just after the snow stops)
          const left = dur - (g.clock.now - t0);
          for (const o of g.feet) {
            if (!o.alive || o.isBossLike || o.held || Math.abs(o.x - p.x) > half) continue;
            if (!o.frozen) isBeat(g, { beat: 'frost', o });
            o.stun(Math.max(0.3, left + 0.4), true);
          }
        },
      });
      g.addClickable({
        x: p.x,
        y: (top + bottom) / 2,
        r: half,
        priority: 2,
        contains: (x, y) => Math.abs(x - p.x) < half && y > top && y < bottom,
        alive: () => live,
        hit: () => {
          g.peel.stun(h.stun(1.2), 'FROSTBITE!');
          isBeat(g, { beat: 'frostbite', s, x: g.peel.pos.x, y: g.peel.pos.y });
        },
      });
      g.clock.after(dur * 1000, end);
    });
  };

  return {
    names: ['ICE TRAILS', 'TRIPLE AXEL'],
    info: ["Snow falls on one lane and freezes the feet in it · don't smack inside the snow or your peel freezes", 'Skates from lane to lane, speeding up the feet she passes · smack the fast ones first'],
    cards: [
      {
        what: 'Snow falls on one lane and freezes the feet in it',
        hit: 'Smack feet anywhere but inside the snow',
        miss: 'Smack in the snow and your peel freezes',
        show: [{ key: 'p_ivy_nopeel', label: 'Snowy lane', watch: true }],
      },
      {
        what: 'She skates across the lanes, speeding up feet she passes',
        hit: 'Smack the fast, glowing feet first',
        miss: 'Sped-up feet stomp half as fast again',
        show: [{ key: 'p_ivy_nopeel', label: 'Snowy lane', watch: true }],
      },
    ],
    upkeep: (_f, _dt, g) => boosts.tick(g),
    update: (f, dt, g) => {
      if (!g.inWave()) return;
      snowT -= dt;
      if (snowT <= 0 && !snowy) {
        snowT = heat(g).cooldown(6) + 6;
        snow(f, g);
      }
      if (f.phase < 2) return;
      // triple axel: glide over to another lane every few seconds
      if (swinging > 0) {
        swinging -= dt;
        isBeat(g, { beat: 'glide', f, dt });
        for (const o of g.feet) {
          if (!o.alive || o.isBossLike || o.frozen || Math.abs(o.x - f.x) > 150) continue;
          if (boosts.add(g, o, 1.5, 4)) isBeat(g, { beat: 'faster', o });
        }
      }
      swingT -= dt;
      if (swingT <= 0 && f.state === 'hover' && !f.puppet) {
        swingT = heat(g).cooldown(3.4);
        const cur = f.target;
        const others = g.alivePizzas().filter((q) => q !== cur && q !== snowy);
        // swing to the far side when she can: she crosses more lanes on the way
        const to = others.sort((p, q) => Math.abs(q.x - f.x) - Math.abs(p.x - f.x))[rng.play() < 0.6 ? 0 : others.length - 1];
        if (!to) return;
        f.target = to;
        f.stateT = 0;
        swinging = 1.3;
        isBeat(g, { beat: 'axel', f });
      }
    },
    onDeath: () => {
      for (const c of cleanup) c();
      cleanup.length = 0;
      boosts.clear();
    },
  };
};

// ——— Stage 5 boss: THE COLOSSUS ———
// A towering hollow iron boot, one smooth riveted shell with a furnace in its toe. To fire, his whole front folds up
// (the door with its slit and the shell over it) and a heat beam roars out of the furnace across the pizzas; smacking
// the open furnace slams it shut (a backfire into him), and while it's open his armour is nothing. His shell is his
// armour, six plates' worth (two to each of its three lames): it folds away for good phase by phase; in his last phase
// blacksmiths rivet fresh plates back down, a whole lame each (f.brain.bare).

export { COLOSSUS_PLATES, COLOSSUS_SLIT };

export type ColossusBeat<F = FootState, P = PizzaState> =
  /** He lands from his entrance and the furnace catches; he goes down and the fire dies. */
  | { beat: 'wake'; f: F }
  | { beat: 'death'; f: F }
  /** The tell: he rears back and the slit glows hotter for `warn` s, a sightline to the first of `targets`. */
  | { beat: 'stoke'; f: F; warn: number; targets: P[] }
  /** Stoked, then stunned out of it before it fired. */
  | { beat: 'snuffed'; f: F }
  /** The slit grinds open (`at`: the open slit's place, kept up to date) and the beam roars onto `p`. */
  | { beat: 'open'; f: F; at: { x: number; y: number }; p: P }
  /** The beam swings on to `p` over `sec`. */
  | { beat: 'sweep'; f: F; p: P; sec: number }
  /** The beam has burned `p` long enough: seared. */
  | { beat: 'seared'; f: F; p: P }
  /** A smack on the open slit (`left` more slam it shut). */
  | { beat: 'slitHit'; f: F; x: number; y: number; left: number }
  /** Slammed shut by smacks: the blast goes back into him. */
  | { beat: 'backfire'; f: F }
  /** The beam ran its course (or the fight moved on): the slit clanks shut. */
  | { beat: 'shut'; f: F }
  /** His shell's plates: one blown or knocked up out of the way (`left` still down), several folded up for good as a
   *  phase begins (`from` → `left`), a fresh one riveted down by a blacksmith on `side`. The live art folds his shell
   *  to f.brain.plates; these are the moments. */
  | { beat: 'plateOff'; f: F; left: number }
  | { beat: 'shed'; f: F; from: number; left: number }
  | { beat: 'plateOn'; f: F; side: number; left: number }
  /** A smack on his riveted shell (a clang now and then). */
  | { beat: 'clang'; x: number; y: number }
  /** A blacksmith: on its way; its line to him; HAMMER TIME; its pose; its swing; its blows; it leaves. */
  | { beat: 'smith'; s: F }
  | { beat: 'smithLine'; s: F; to: { x: number; y: number } }
  | { beat: 'smithLineGone' }
  | { beat: 'hammerTime'; s: F }
  | { beat: 'smithPose'; s: F; rot: number }
  | { beat: 'smithSwing'; s: F }
  | { beat: 'blow'; s: F; side: number }
  | { beat: 'blowHit'; s: F; x: number; i: number }
  | { beat: 'smithLeave'; s: F };

const coBeat = (g: G, e: ColossusBeat) => g.look.boss('colossus', e);

/** Where his slit is in the world (on his toe cap, wherever he is). */
export function colossusSlitAt(f: FootState): { x: number; y: number } {
  return { x: f.x, y: f.y + (COLOSSUS_SLIT.y - f.shape.footHeight) * f.scale };
}

/** The open slit's texture width (src/content/props/act1b.ts), to scale it onto his toe. */
export const COLOSSUS_SLIT_TEX_W = 300;

/** The beam's numbers on a heat: the slit's hits, the stoke (the tell), how long it burns the first pizza and each
 *  one it sweeps on to, the slices a sear takes, and the cooldown in each phase (ENRAGED: a fifth sooner).
 *  (The hits grow slower than the kit's and the burn is long enough for a person, not just the bot: 4 hits in 2.3 s
 *  on Extra Hot, 5 in 2.1 s on Inferno.) */
export function colossusBeam(h: HeatScale, phase: number) {
  return {
    hits: 3 + [0, 0, 1, 1, 2][h.rank],
    warn: h.windup(1.4),
    burn: h.windup(2.6),
    next: h.windup(2.6) * 0.6,
    slices: h.slices(1),
    every: h.cooldown(phase <= 1 ? 9 : phase === 2 ? 7.5 : 6) * (phase >= 4 ? 0.8 : 1),
    pizzas: phase <= 1 ? 1 : phase === 2 ? 2 : 3,
  };
}

const colossus = (): Brain<G> => {
  /** His plates on (the live art shows this many: f.brain.plates): six, at most three in phase 2, then the
   *  blacksmiths' fresh ones. */
  let plates = COLOSSUS_PLATES;
  /** The furnace beam: its stage, its pizzas and how long it's been on the one it's on. */
  let beamT = 4;
  let stage: 'idle' | 'stoke' | 'open' = 'idle';
  let targets: Pizza[] = [];
  let at = 0;
  let burn = 0;
  let slit: Prop | null = null;
  let marks: MarkHandle[] = [];
  let clangT = 0;
  // the blacksmiths (phase 3 on)
  let smith: Foot | null = null;
  let smithT = 2.5;
  let smithAge = 0;
  let smithStage: 'come' | 'swing' = 'come';
  let smithWarned = false;
  let smithLined = false;
  let lastSlam = -1;
  const MAX_RIVETS = 3;
  /** Phase 3's bare iron has been set up (a later phase doesn't strip the blacksmiths' plates again). */
  let bare = false;

  /** His armour from his plates: 4 down to 2 in phase 1, 2 in phase 2, 2 a riveted plate in phase 3; none while the
   *  slit is open (the window). */
  const armour = (f: Foot): number => (stage === 'open' ? 0 : f.phase <= 1 ? clamp(plates - 2, 2, 4) : f.phase === 2 ? 2 : plates * 2);
  const setPlates = (f: Foot, n: number) => {
    plates = n;
    f.brain.plates = n;
    f.armor = armour(f);
  };
  const plateOff = (f: Foot, g: G) => {
    // (phase 1 keeps three: the rest shed as it ends)
    if (plates <= (f.phase <= 1 ? 3 : 0)) return;
    setPlates(f, plates - 1);
    coBeat(g, { beat: 'plateOff', f, left: plates });
  };

  const pickTargets = (f: Foot, g: G): Pizza[] => {
    const ps = g.alivePizzas();
    if (!ps.length) return [];
    const first = laneOf(g, f) ?? [...ps].sort((p, q) => Math.abs(p.x - f.x) - Math.abs(q.x - f.x))[0];
    const n = colossusBeam(heat(g), f.phase).pizzas;
    // then the nearest ones to it, in table order, so the beam sweeps one way across the table
    const rest = ps.filter((p) => p !== first).sort((p, q) => Math.abs(p.x - first.x) - Math.abs(q.x - first.x)).slice(0, n - 1);
    const dir = rest.length ? Math.sign(rest[0].x - first.x) || 1 : 1;
    return [first, ...rest.sort((p, q) => (p.x - q.x) * dir)];
  };

  const clearMarks = () => {
    for (const m of marks) m.gone(true);
    marks = [];
  };
  /** The move is over: he's free to walk and dive again. */
  const release = (f: Foot, g: G) => {
    clearMarks();
    slit?.destroy();
    slit = null;
    targets = [];
    stage = 'idle';
    f.brain.open = false;
    f.puppet = false;
    f.armor = armour(f);
    beamT = colossusBeam(heat(g), f.phase).every;
  };
  const shut = (f: Foot, g: G) => {
    if (stage === 'idle') return;
    const was = stage;
    release(f, g);
    coBeat(g, was === 'open' ? { beat: 'shut', f } : { beat: 'snuffed', f });
  };

  /** The tell: he rears back and stokes the furnace; reticles on the pizzas it'll cross. */
  const stoke = (f: Foot, g: G) => {
    targets = pickTargets(f, g);
    // (no pizza to fire at: try again in a moment rather than every step)
    if (!targets.length) return void (beamT = 1);
    const b = colossusBeam(heat(g), f.phase);
    stage = 'stoke';
    at = 0;
    burn = b.warn;
    f.puppet = true;
    const sec = b.warn + b.burn + b.next * (targets.length - 1) + 1;
    marks = targets.map((p) => mark(g, 'p_reticle', p.x, p.surfaceY - 30, sec, 0.75));
    coBeat(g, { beat: 'stoke', f, warn: b.warn, targets });
    bossMove(g, f, 'FURNACE BEAM', `His toe slit is about to open · smack it ${b.hits} times to slam it shut`);
  };

  /** The slit grinds open and the beam roars onto the first pizza; the slit is a target now. */
  const open = (f: Foot, g: G) => {
    const b = colossusBeam(heat(g), f.phase);
    const p = targets[0];
    if (!p || p.dead) return shut(f, g);
    stage = 'open';
    // (his front folds up to show the furnace: the live art reads it)
    f.brain.open = true;
    at = 0;
    burn = b.burn;
    f.armor = 0;
    const pos = colossusSlitAt(f);
    slit = hitProp(g, {
      key: 'p_colossus_slit',
      x: pos.x,
      y: pos.y,
      scale: (COLOSSUS_SLIT.hw * 2 * f.scale) / COLOSSUS_SLIT_TEX_W,
      hits: b.hits,
      contains: (x, y) => {
        const c = colossusSlitAt(f);
        return Math.abs(x - c.x) < COLOSSUS_SLIT.hw * f.scale + 34 && Math.abs(y - c.y) < COLOSSUS_SLIT.hh * f.scale + 46;
      },
      follow: () => (f.alive ? colossusSlitAt(f) : null),
      badgeDy: -100,
      hitSfx: 'sfx_colossus_slit',
      clearSfx: 'sfx_colossus_backfire',
      onHit: (left) => {
        if (!f.alive) return;
        const c = colossusSlitAt(f);
        // a real smack on him, through the open slit: no armour, and crits and toppings count
        g.combat.hitFoot(f, c.x, c.y);
        coBeat(g, { beat: 'slitHit', f, x: c.x, y: c.y, left });
      },
      onClear: () => {
        slit = null;
        if (!f.alive || stage !== 'open') return;
        release(f, g);
        coBeat(g, { beat: 'backfire', f });
        g.combat.damageFoot(f, f.maxHp * 0.035, 'BACKFIRE!');
        if (!f.alive) return;
        f.stun(1.5);
        plateOff(f, g);
      },
    });
    coBeat(g, { beat: 'open', f, at: slit.at, p });
    bossMove(g, f, 'FURNACE BEAM', 'The slit is open: smack it shut · every smack hits him in full while it\'s open');
  };

  const beamTick = (f: Foot, g: G, dt: number) => {
    if (stage === 'idle') {
      // the furnace builds while he's free; it fires from a hover (never mid-dive, held, set-piece or stunned)
      if (f.held || f.pinned || f.puppet || f.stunT > 0) return;
      beamT -= dt;
      if (beamT <= 0 && f.state === 'hover') stoke(f, g);
      return;
    }
    // held in place while he fires, at his hover height
    f.y += (f.hoverAt() - f.y) * Math.min(1, dt * 3);
    at += dt;
    if (stage === 'stoke') {
      // a stun (a Peel Slam, a freeze) snuffs it before it fires
      if (f.stunT > 0) return shut(f, g);
      if (at >= burn) open(f, g);
      return;
    }
    const p = targets[0];
    if (!p) return shut(f, g);
    if (at < burn && !p.dead) return;
    if (!p.dead) {
      coBeat(g, { beat: 'seared', f, p });
      hitSoft(g, p, colossusBeam(heat(g), f.phase).slices, 'SEARED!', '#ffb347');
    }
    targets.shift();
    marks.shift()?.gone(true);
    while (targets.length && targets[0].dead) {
      targets.shift();
      marks.shift()?.gone(true);
    }
    if (!targets.length || !f.alive) return shut(f, g);
    // it sweeps on to the next pizza, which burns a little shorter
    const sweep = 0.45;
    at = -sweep;
    burn = colossusBeam(heat(g), f.phase).next;
    coBeat(g, { beat: 'sweep', f, p: targets[0], sec: sweep });
  };

  const sendSmith = (f: Foot, g: G) => {
    // the pizza furthest from him, so the blacksmith has a long way to swing
    const ps = g.alivePizzas().sort((p, q) => Math.abs(q.x - f.x) - Math.abs(p.x - f.x));
    const s = ps[0] ? g.waves.spawn('blacksmith', ps[0]) : null;
    if (!s) {
      smithT = 1;
      return;
    }
    smith = s;
    s.puppet = true;
    s.y = -200;
    smithAge = 0;
    smithStage = 'come';
    smithWarned = false;
    coBeat(g, { beat: 'smith', s });
  };
  const dropLine = (g: G) => {
    if (!smithLined) return;
    smithLined = false;
    coBeat(g, { beat: 'smithLineGone' });
  };
  /** Where the blacksmith lands its blow: beside his sole, so the whole blacksmith is on screen. */
  const smithSpot = (f: Foot, s: Foot) => {
    const side = Math.sign(s.x - f.x) || 1;
    return { side, x: f.x + side * (f.shape.halfWidth * f.scale * 0.7 + s.shape.halfWidth * s.scale * 0.5), y: Math.max(f.y - 20, 520) };
  };
  const smithTick = (f: Foot, g: G, dt: number) => {
    const s = smith;
    if (!s) {
      smithT -= dt;
      if (smithT <= 0 && plates < MAX_RIVETS) sendSmith(f, g);
      return;
    }
    if (!s.alive) {
      // killed: another one is on the way, quickly
      smith = null;
      dropLine(g);
      smithT = 1.6;
      return;
    }
    smithAge += dt;
    const wait = heat(g).windup(3.2);
    if (smithStage === 'come') {
      // no free lane yet: it waits off the top like any other foot (never on top of one)
      if (s.held || s.laneX === null) {
        smithAge = 0;
        s.y += (-260 - s.y) * Math.min(1, dt * 4);
        return;
      }
      // it comes down to mid-screen, fully in view, and gets ready
      s.x += (s.laneX - s.x) * Math.min(1, dt * 3);
      s.y += (540 - s.y) * Math.min(1, dt * 3);
      const to = smithSpot(f, s);
      if (smithAge > 0.6) {
        // the dashed line to him, pulsing
        smithLined = true;
        coBeat(g, { beat: 'smithLine', s, to });
      }
      if (!smithWarned && smithAge > wait - 1) {
        smithWarned = true;
        coBeat(g, { beat: 'hammerTime', s });
      }
      // wind-up: it rocks back, hammer raised, over its last second
      const k = clamp((smithAge - (wait - 1)) / 1, 0, 1);
      coBeat(g, { beat: 'smithPose', s, rot: -to.side * 0.3 * Math.sin((k * Math.PI) / 2) });
      if (smithAge > wait) {
        smithStage = 'swing';
        dropLine(g);
        // it swings in front of him, so you see the blow land
        coBeat(g, { beat: 'smithSwing', s });
      }
      return;
    }
    // swing over until it touches him
    const to = smithSpot(f, s);
    const dx = to.x - s.x;
    const dy = to.y - s.y;
    const d = Math.hypot(dx, dy);
    const step = 1100 * dt;
    coBeat(g, { beat: 'smithPose', s, rot: to.side * 0.25 });
    if (d > step + 10) {
      s.x += (dx / d) * step;
      s.y += (dy / d) * step;
      return;
    }
    s.x = to.x;
    s.y = to.y;
    // contact: two quick hammer blows, a fresh plate goes on, then it heads back up
    smith = null;
    smithT = heat(g).cooldown(7);
    const hitX = f.x + to.side * f.shape.halfWidth * f.scale * 0.6;
    const blow = (i: number) => {
      coBeat(g, { beat: 'blow', s, side: to.side });
      g.clock.after(110, () => {
        coBeat(g, { beat: 'blowHit', s, x: hitX, i });
        if (i !== 1 || !f.alive || f.phase < 3 || plates >= MAX_RIVETS) return;
        setPlates(f, plates + 1);
        coBeat(g, { beat: 'plateOn', f, side: to.side, left: plates });
        bossMove(g, f, 'FRESH PLATE', 'Riveted armour: a crit, a Peel Slam or a backfire knocks it off');
      });
    };
    blow(0);
    g.clock.after(220, () => blow(1));
    s.setState('dying');
    coBeat(g, { beat: 'smithLeave', s });
    g.clock.tween({ duration: 700, delay: 520, ease: 'Back.In', onComplete: () => s.destroy() });
  };
  const start = once();
  /** The card's numbers for a heat. */
  const hitsOn = (h: HeatId) => colossusBeam(heatScale(h), 1).hits;
  /** What a sear costs on a heat. */
  const sear = (h: HeatId, what: string) => {
    const n = colossusBeam(heatScale(h), 1).slices;
    const s = `${what} ${n > 1 ? `${n} slices` : 'a slice'}`;
    return heatScale(h).rank === 0 ? `${s} (never its last on Mild)` : s;
  };
  const slitShow = { key: 'p_colossus_slit', label: 'Open slit', hits: (h: HeatScale) => colossusBeam(h, 1).hits };

  return {
    names: ['RIVETED', 'SHEDDING', 'MELTDOWN', 'FURNACE ROAR'],
    info: [
      'His toe slit opens and fires a heat beam at a pizza · smack the open slit to slam it shut; while it\'s open every smack hits him in full',
      'His shell starts folding away and the beam sweeps across two pizzas · smack the slit shut before it sweeps on',
      'Bare iron: blacksmiths rivet his shell back on, the beam sweeps all three pizzas · smack the blacksmiths, and the slit shut',
      'His furnace roars: the beam comes sooner and he moves faster · keep the slit shut and the blacksmiths down',
    ],
    cards: [
      {
        what: 'His toe slit opens and fires a heat beam at a pizza',
        hit: (h) => `Smack the open slit ${hitsOn(h)} times to slam it shut: the blast backfires into him`,
        miss: (h) => sear(h, 'The pizza is seared and loses'),
        show: [
          slitShow,
          { key: 'p_colossus_beam', label: 'Heat beam', watch: true },
          { key: '@foot:gus', label: 'Gladiator Gus', crew: true },
        ],
      },
      {
        what: 'His shell starts folding away: the beam sweeps across two pizzas',
        hit: (h) => `Smack the slit ${hitsOn(h)} times before it sweeps on: while it's open, every smack hits him in full`,
        miss: (h) => sear(h, 'Each pizza the beam crosses loses'),
        show: [
          slitShow,
          { key: 'p_colossus_beam', label: 'Sweeping beam', watch: true },
        ],
      },
      {
        what: 'Bare iron: blacksmiths rivet his shell back on, and the beam sweeps all three pizzas',
        hit: 'Smack the blacksmiths before they reach him, and the slit shut',
        miss: 'A fresh plate adds armour: a crit, a Peel Slam or a backfire knocks it off',
        show: [
          { key: '@foot:blacksmith', label: 'Blacksmith' },
          slitShow,
          { key: 'p_colossus_plate', label: 'Fresh plate', watch: true },
        ],
      },
      {
        what: 'His furnace roars: the beam comes sooner and he moves faster',
        hit: (h) => `Smack the slit ${hitsOn(h)} times every time it opens, and the blacksmiths before they reach him`,
        miss: (h) => sear(h, 'Each pizza the beam crosses loses'),
        show: [slitShow, { key: 'p_colossus_beam', label: 'Sweeping beam', watch: true }, { key: '@foot:blacksmith', label: 'Blacksmith' }],
      },
    ],
    upkeep: (f, _dt, g) => {
      start(() => {
        // (a start at a later phase has set his plates in onPhase already)
        if (f.brain.plates === undefined) setPlates(f, COLOSSUS_PLATES);
        // he hangs a little lower than a boss's usual, so his collar clears the top of the screen too
        f.hoverY = f.showAllY() + 22;
        entrance(g, f, {
          sfx: 'sfx_colossus_enter',
          quip: 'THE FURNACE WAKES!',
          color: '#ffb347',
          flash: [255, 170, 80],
          ring: 0xff9a3d,
          delay: 200,
          ms: 820,
          onLanded: () => f.alive && coBeat(g, { beat: 'wake', f }),
        });
      });
    },
    onPhase: (f, ph, g) => {
      shut(f, g);
      const from = plates;
      if (ph === 2) {
        // his shell starts folding away: three plates at most stay on
        setPlates(f, Math.min(plates, 3));
        coBeat(g, { beat: 'shed', f, from, left: plates });
        beamT = 2;
      }
      if (ph >= 3 && !bare) {
        bare = true;
        // bare iron (phase 3, or a later start): every plate off, the furnace showing through the open shell (the live
        // art reads f.brain.bare: from now on each plate is a whole lame)
        f.brain.bare = true;
        setPlates(f, 0);
        if (from) coBeat(g, { beat: 'shed', f, from, left: 0 });
        g.minionPool = ['stompalot'];
        smithT = 2.5;
        beamT = 2.5;
      }
      // ENRAGED (Extra Hot and Inferno): faster on his feet, and the beam comes sooner (colossusBeam)
      if (ph >= 4) {
        f.enraged = true;
        beamT = Math.min(beamT, 2);
      }
    },
    onSmacked: (f, g, x, y, dmg) => {
      if (stage === 'open') return false;
      // a crit knocks a riveted plate off (phase 3)
      if (f.phase >= 3 && plates && bigHit(g, dmg)) {
        plateOff(f, g);
        return false;
      }
      if (f.armor >= 3 && g.clock.now > clangT) {
        clangT = g.clock.now + 0.6;
        coBeat(g, { beat: 'clang', x, y });
      }
      return false;
    },
    update: (f, dt, g) => {
      if (!g.inWave()) {
        shut(f, g);
        return;
      }
      beamTick(f, g, dt);
      if (f.phase >= 3) {
        // a Peel Slam knocks a riveted plate off
        if (g.peel.lastSlam !== lastSlam && g.clock.now - g.peel.lastSlam < 0.25) {
          lastSlam = g.peel.lastSlam;
          plateOff(f, g);
        }
        smithTick(f, g, dt);
      }
    },
    onDeath: (f, g) => {
      clearMarks();
      slit?.destroy();
      slit = null;
      stage = 'idle';
      f.brain.open = false;
      f.puppet = false;
      dropLine(g);
      g.minionPool = null;
      if (smith?.alive) smith.die();
      smith = null;
      coBeat(g, { beat: 'death', f });
    },
  };
};

// ——— Stage 6 mini-boss: UFO TOE ———

/** A tractor beam from a saucer onto a pizza: its top and bottom, its width, how long it pulls. */
export interface Beam<P = PizzaState> {
  p: P;
  top: number;
  bottom: number;
  width: number;
  sec: number;
}

export type UfoBeat<P = PizzaState> =
  | { beat: 'beam'; b: Beam<P> }
  /** Gone: broken (it sputters out, the slice drops back) or done (the slice is taken). */
  | { beat: 'beamEnd'; b: Beam<P>; broken: boolean }
  | { beat: 'beamBroken'; b: Beam<P>; x: number; y: number }
  | { beat: 'abduct' }
  | { beat: 'twin' };

const ufBeat = (g: G, e: UfoBeat) => g.look.boss('ufotoe', e);

const ufotoe = (): Brain<G> => {
  interface Saucer {
    f: Foot;
    /** The pizza whose lanes it holds alone. */
    hold: Pizza | null;
    /** Seconds until its next lane hop. */
    t: number;
    beam: (() => void) | null;
  }
  // it hovers high over its lane, but low enough that the whole saucer is on screen to smack
  const HOLD_Y = 400;
  const saucers: Saucer[] = [];
  let twinFoot: Foot | null = null;

  /** The beam drops from the saucer onto the pizza in its own lane. Smack it to break it. */
  const fire = (s: Saucer, g: G, p: Pizza, sec: number) => {
    const f = s.f;
    const top = f.y + 30;
    const bottom = p.surfaceY - 10;
    const b: Beam = { p, top, bottom, width: p.radius * 2.15, sec };
    ufBeat(g, { beat: 'beam', b });
    let live = true;
    const end = (broken: boolean) => {
      if (!live) return;
      live = false;
      s.beam = null;
      ufBeat(g, { beat: 'beamEnd', b, broken });
    };
    s.beam = () => end(true);
    // the whole beam below the saucer is the target (the saucer itself stays smackable)
    const bx = p.x - 95;
    const bw = 190;
    const bh = bottom - top;
    const contains = (x: number, y: number) => bw > 0 && bh > 0 && bx <= x && bx + bw >= x && top <= y && top + bh >= y;
    g.addClickable({
      x: p.x,
      y: top + bh / 2,
      r: 110,
      priority: 2,
      contains,
      alive: () => live,
      hit: () => {
        ufBeat(g, { beat: 'beamBroken', b, x: g.peel.pos.x, y: g.peel.pos.y });
        end(true);
      },
    });
    g.clock.after(sec * 1000, () => {
      if (!live) return;
      end(false);
      if (f.alive && !p.dead && g.inWave()) {
        ufBeat(g, { beat: 'abduct' });
        g.combat.hitPizza(p, heat(g).slices(1), 'ABDUCTED!', '#a0ff8c');
      }
    });
  };

  const release = (g: G, s: Saucer) => {
    if (s.hold) g.lanes.lockLane(s.hold, false);
    s.hold = null;
  };

  /** Hop to a pizza no other saucer holds: the feet there move out, and it hovers over that lane alone. */
  const hop = (s: Saucer, g: G) => {
    const held = saucers.filter((o) => o !== s && o.hold).map((o) => o.hold!);
    const cur = s.hold;
    const choices = g.alivePizzas().filter((p) => p !== cur && !held.includes(p));
    const p = rnd(choices) ?? (cur && !cur.dead ? cur : null);
    if (!p) return;
    release(g, s);
    s.hold = p;
    s.f.target = p;
    g.lanes.lockLane(p, true);
    const h = heat(g);
    const beam = h.windup(2.6);
    const settle = 0.9;
    s.t = settle + beam + 0.6;
    g.clock.after(settle * 1000, () => {
      if (s.f.alive && g.inWave() && s.hold === p && !p.dead) fire(s, g, p, beam);
    });
  };

  return {
    names: ['TRACTOR BEAM', 'DOUBLE ABDUCTION'],
    info: ['Holds a lane to itself and beams a slice off the pizza below · smack the beam to break it', 'A twin saucer (same health bar) beams a second lane · break both beams'],
    cards: [
      {
        what: 'The saucer takes a lane and beams up a slice',
        hit: 'Smack the beam to break it',
        miss: 'The slice is abducted',
        show: [{ key: 'p_ufo_beam', label: 'Tractor beam', hits: 1 }],
      },
      {
        what: 'A twin saucer joins and beams a second lane',
        hit: 'Break both beams',
        miss: 'Each beam left alone abducts a slice',
        show: [
          { key: 'p_ufo_beam', label: 'Tractor beams', hits: 1 },
          { key: '@boss', label: 'Twin saucer', watch: true },
        ],
      },
    ],
    onPhase: (f, ph, g) => {
      if (ph === 2 && !twinFoot) {
        const t = twin(g, f);
        if (t) {
          twinFoot = t;
          ufBeat(g, { beat: 'twin' });
          // the twin's first beam lands a beat after the boss's, never at the same moment
          saucers.push({ f: t, hold: null, t: 1.6, beam: null });
        }
      }
    },
    update: (f, dt, g) => {
      if (!saucers.length) saucers.push({ f, hold: null, t: 0.5, beam: null });
      for (const s of saucers) {
        const u = s.f;
        if (!u.alive) continue;
        // the saucers never dive: they're moved by hand over the lane they hold
        u.puppet = true;
        if (u.state !== 'hover') u.setState('hover');
        const tx = s.hold && !s.hold.dead ? s.hold.x : u.x;
        u.x += (tx - u.x) * Math.min(1, dt * 4);
        u.y += (HOLD_Y + Math.sin(g.clock.now * 2 + (u === f ? 0 : 1.5)) * 12 - u.y) * Math.min(1, dt * 4);
        if (u !== f) {
          u.phase = f.phase;
          u.hp = f.hp;
        }
        if (!g.inWave()) continue;
        // the lane went away (its pizza died): find another straight away
        if (s.hold && s.hold.dead) s.t = Math.min(s.t, 0.2);
        s.t -= dt;
        if (s.t <= 0 && !s.beam) hop(s, g);
      }
    },
    onDeath: (_f, g) => {
      for (const s of saucers) {
        s.beam?.();
        release(g, s);
        if (s.f.alive) s.f.puppet = false;
      }
      saucers.length = 0;
      if (twinFoot?.alive) twinFoot.die();
      twinFoot = null;
    },
  };
};

// ——— Stage 6 boss: COSMIC CROC ———

export type CosmicCrocBeat<F = FootState, P = PizzaState> =
  /** The whole world turns upside down (`on`), or back: the camera, and the pointer kept fresh as it turns. */
  | { beat: 'flip'; on: boolean }
  | { beat: 'gravity' }
  /** A black hole opens over `p` (at `y`); spins; is hit; pulls (a ring each pull); a foot it has hold of, and let go. */
  | { beat: 'hole'; p: P; y: number }
  | { beat: 'holeSpin'; prop: import('./kit').PropState }
  | { beat: 'holeHit'; p: P; y: number }
  | { beat: 'holeFail' }
  | { beat: 'pull'; p: P; y: number }
  | { beat: 'pulled'; o: F }
  | { beat: 'unpulled'; o: F };

const ccBeat = (g: G, e: CosmicCrocBeat) => g.look.boss('cosmiccroc', e);

const cosmiccroc = (): Brain<G> => {
  const hole = new Every(11, 5);
  const meteor = new Every(5.5, 3);
  const boosts = new Boosts();
  let flipped = false;
  let holeEnd: (() => void) | null = null;

  /** Turn the whole world (not the DOM HUD) upside down, or back (a look: smacks land where the peel is drawn). */
  const flip = (g: G, on: boolean) => {
    if (flipped === on) return;
    flipped = on;
    ccBeat(g, { beat: 'flip', on });
  };

  /** A black hole over one pizza: the feet over that pizza's lanes get pulled down onto it faster. */
  const blackHole = (f: Foot, g: G) => {
    // over a pizza the croc isn't on, so there are feet there to pull
    const mine = laneOf(g, f);
    const p = rnd(g.alivePizzas().filter((q) => q !== mine)) ?? rnd(g.alivePizzas());
    if (!p) return;
    const HY = 360;
    ccBeat(g, { beat: 'hole', p, y: HY });
    let open = true;
    const pulled = new Set<Foot>();
    let pull: ClockTween | null = null;
    const close = () => {
      if (!open) return;
      open = false;
      holeEnd = null;
      pull?.remove();
      for (const o of pulled) if (o.alive) ccBeat(g, { beat: 'unpulled', o });
      prop.clear();
    };
    holeEnd = close;
    // a hit-counter like every other "smack this": the count sits above it
    const prop = hitProp(g, {
      key: 'p_blackhole',
      x: p.x,
      y: HY,
      hits: heat(g).hits(3),
      r: 120,
      badgeDy: -120,
      sec: 6,
      follow: () => {
        if (prop?.alive()) ccBeat(g, { beat: 'holeSpin', prop: prop.p });
        return null;
      },
      label: 'CLOSED!',
      onHit: () => ccBeat(g, { beat: 'holeHit', p, y: HY }),
      clearSfx: 'sfx_cosmiccroc_holeclose',
      onClear: close,
      onFail: () => {
        ccBeat(g, { beat: 'holeFail' });
        close();
      },
    });
    // the pull: purple rings sink into it, and each foot it has hold of glows purple (no muddy tint)
    pull = g.clock.timer({
      delay: 100,
      loop: true,
      callback: () => {
        if (!open || p.dead) return;
        ccBeat(g, { beat: 'pull', p, y: HY });
        for (const o of g.feet) {
          if (!o.alive || o.isBossLike || o.target !== p) continue;
          // pulled: dive now, and faster
          boosts.add(g, o, 1.8, 0.5);
          if (o.state === 'hover') o.stateT = Math.max(o.stateT, o.hoverTime);
          if (!pulled.has(o)) {
            pulled.add(o);
            ccBeat(g, { beat: 'pulled', o });
          }
        }
      },
    });
  };

  return {
    names: ['METEOR', 'GRAVITY FLIP', 'BLACK HOLE'],
    info: [
      'Calls meteors onto the pizza below it · smack the meteor before it lands',
      "Turns the whole table upside down · keep smacking: your peel still hits what it's over",
      'Opens a black hole: the feet over that pizza get pulled down faster · smack the black hole until it closes',
    ],
    cards: [
      {
        what: 'He calls meteors down onto the pizza below him',
        hit: 'Smack the meteor before it lands',
        miss: 'It crashes down and takes a slice',
        show: [{ key: 'p_meteor', label: 'Meteor', hits: 1 }],
      },
      {
        what: 'The whole table turns upside down',
        hit: 'Keep smacking: your peel still hits what it’s over',
        miss: 'Meteors keep falling on the pizza below him',
        show: [{ key: 'p_meteor', label: 'Meteor', hits: 1 }],
      },
      {
        what: 'A black hole opens over a pizza',
        hit: 'Smack the black hole until it closes',
        miss: 'Feet over that pizza get pulled down faster',
        show: [{ key: 'p_blackhole', label: 'Black hole', hits: (h) => h.hits(3) }],
      },
    ],
    onPhase: (_f, ph, g) => {
      if (ph === 2) {
        ccBeat(g, { beat: 'gravity' });
        flip(g, true);
      } else flip(g, false);
    },
    upkeep: (_f, _dt, g) => boosts.tick(g),
    update: (f, dt, g) => {
      if (!g.inWave()) {
        flip(g, false);
        holeEnd?.();
        return;
      }
      // meteors keep coming while the table is upside down
      if (f.phase <= 2 && meteor.tick(dt)) {
        const p = laneOf(g, f);
        if (p) dropOn(g, f, p, 'p_meteor', 1.6, 'METEOR!', { scale: 0.62, color: '#ffb03d', fallSfx: 'sfx_cosmiccroc_meteor', landSfx: 'sfx_cosmiccroc_impact' });
      }
      if (f.phase >= 3 && hole.tick(dt)) blackHole(f, g);
    },
    onDeath: (_f, g) => {
      holeEnd?.();
      boosts.clear();
      flip(g, false);
    },
  };
};

export const ACT1B: Record<string, () => Brain<G>> = { shortorder, trex, iceskate, colossus, ufotoe, cosmiccroc };
