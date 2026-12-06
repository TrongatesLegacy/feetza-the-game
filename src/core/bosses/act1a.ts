// The fights of Stages 1–3, in the core: the Head Waiter (and his delivery waiters),
// Bigfoot, the Chimney Sweep, the Iron Heel, Sandcastle Sam and King Honk. Each is a brain with the `Game` as its
// arena: its moves are timelines on the game clock (the move script, src/core/bosses/script.ts, for chains of
// motion), its props are core clickables, its outcomes commands on the game; each moment it names is a beat
// (`<Fight>Beat` below) whose choreography is src/game/view/bosses/act1a.ts. Shared helpers and the heat's scaling
// are src/core/bosses/kit.ts; the helpers below are only used by these six.
//
// Gameplay randomness is rng.play (through the kit's `rnd` and the rng module's `shuffle`), in the order it always
// drew; cosmetic randomness is the view's.

import { HOVER_Y, W } from '../../config';
import { FOOT_BY_ID } from '../../data/feet';
import { HEATS, type HeatId } from '../../data/difficulty';
import { deliveryGap, deliveryHp, guardHits, trayHeal } from '../../game/heatRules';
import type { FootState, GuardSnap } from '../foot';
import type { PizzaState } from '../pizza';
import { rng, shuffle } from '../rng';
import type { FightGame } from './beats';
import { type Brain, type HeatScale, Every, heatScale } from './brain';
import { type Prop, heat, hitProp, hitWindup, laneOf, mark, rnd, shield, takeLane, twin, windup } from './kit';
import { move } from './script';
import { type Flying, spinAway, tossTray } from './trayToss';
import { Trait } from '../../effects/trait';

type G = FightGame;
type Foot = FootState;
type Pizza = PizzaState;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** King Honk and his decoys during a shuffle, relative to his full size. */
const SHUFFLE_SIZE = 0.62;

// ——— Lane hold: the boss claims a lane and is moved by hand, so a move can lower, shake or slam it ———

/** The act's shared moments: a held boss shaking over its lane (each step) and let go. */
export type Act1aBeat<F = FootState> = { beat: 'hold'; f: F; shake: number } | { beat: 'unhold'; f: F };

const act = (g: G, e: Act1aBeat) => g.look.boss('act1a', e);

interface Hold {
  p: Pizza;
  /** Contact y the boss eases to (a miss can lower it). */
  y: number;
  /** Shake strength in px. */
  shake: number;
  arrived(): boolean;
  /** Call every frame from the brain's update (it runs after the feet have drawn, so the shake shows). */
  tick(dt: number): void;
  /** Give the lane back: the boss hovers again, or lifts off after a slam. */
  release(to?: 'hover' | 'lift'): void;
  live(): boolean;
}

/** takeLane, then puppet the boss: it eases over the pizza at height `y` and doesn't dive until released.
 * (The kit's pinned hold sits it under the boss bar, and a pinned foot can't be lowered.) */
function hold(g: G, f: Foot, p: Pizza | null | undefined, y = HOVER_Y): Hold | null {
  const t = takeLane(g, f, p);
  if (!t) return null;
  f.pinned = false;
  f.puppet = true;
  f.vy = 0;
  if (f.state !== 'hover') f.setState('hover');
  // feet diving in the lane back off (now and while it's held), so the boss really has it to itself
  const clearLane = () => {
    for (const o of g.feet) {
      if (!o.alive || o.isBossLike || o.target !== t.p) continue;
      if (o.state === 'descend' || o.state === 'stomp') {
        o.setState('lift');
        o.vy = -650;
      }
    }
  };
  clearLane();
  let live = true;
  const h: Hold = {
    p: t.p,
    y,
    shake: 0,
    arrived: () => Math.abs(f.x - h.p.x) < 24 && Math.abs(f.y - h.y) < 24,
    tick: (dt) => {
      if (!live || !f.alive) return;
      clearLane();
      f.x += (h.p.x - f.x) * Math.min(1, dt * 4);
      f.y += (h.y - f.y) * Math.min(1, dt * 5);
      act(g, { beat: 'hold', f, shake: h.shake });
    },
    release: (to = 'hover') => {
      if (!live) return;
      live = false;
      t.release();
      f.puppet = false;
      if (!f.alive) return;
      act(g, { beat: 'unhold', f });
      if (to === 'lift') {
        f.setState('lift');
        f.vy = -560;
      } else f.setState('hover');
    },
    live: () => live,
  };
  return h;
}

/** Slam a held boss down onto y, then call `land` (if it's still up). */
function slam(g: G, f: Foot, y: number, ms: number, land: () => void): void {
  move(g, f)
    .to({ y }, ms, 'Quad.In')
    .if(() => f.alive)
    .do(land)
    .go();
}

/** Like Every.tick, but a move that comes due waits for `ready` instead of being skipped. */
function due(e: Every, dt: number, ready: boolean): boolean {
  if (e.t > 0) e.t -= dt;
  if (e.t > 0 || !ready) return false;
  e.t = e.every;
  return true;
}

/** The rooftop bosses' stomps (the Chimney Sweep's and the Iron Heel's), by heat (Mild … Inferno): a slice on Mild and
 *  Regular, their type's two on the hotter heats (null). Act 1's walls for a relaxed player (with BRUSH_OFF,
 *  and the heat's summonGap). On Mild and Regular the Iron Heel's softer stomp got the sim's casual bot past him in
 *  every Mild run (it lost 10 of 96 there before) and halved what his wave cost it; a fifth launcher pass before his
 *  Power Blast was tried too and dropped: he's shielded while it slides, so his fight only ran longer. */
const SOFT_STOMP: (number | null)[] = [1, 1, null, null, null];

/** Stun seconds by heat (Mild longest). */
const stunFor = (g: G, base: number) => base * [1.4, 1.15, 1, 0.85, 0.75][heat(g).rank];

// ——— Covers: soot and sand columns that hide a lane. Feet under one can't be hurt until it's cleared ———

interface Cover {
  p: Pizza;
  prop: Prop;
  half: number;
  bottom: number;
  slow: boolean;
}

class Covers {
  list: Cover[] = [];
  private under = new Map<Foot, boolean>();

  /** Covers still standing. */
  live(): Cover[] {
    for (const c of this.list) if (c.p.dead) c.prop.destroy();
    this.list = this.list.filter((c) => c.prop.alive() && !c.p.dead);
    return this.list;
  }

  has(p: Pizza): boolean {
    return this.live().some((c) => c.p === p);
  }

  /** A tall column over a pizza's lanes, cleared by `hits` smacks (counter near the bottom). */
  add(g: G, p: Pizza, o: { key: string; hits: number; slow: boolean; reset: boolean; label: string; sec: number; raise?: number }): void {
    const half = p.radius * 1.05;
    const sc = clamp((half * 2 + 30) / 340, 0.7, 1.15);
    const bottom = p.surfaceY + 10;
    // the art can sit a little higher than the lane's bottom (the sandcastle rests on the pizza's far rim)
    const y = bottom - (o.raise ?? 0) - 410 * sc;
    const prop = hitProp(g, {
      key: o.key,
      x: p.x,
      y,
      scale: sc,
      hits: o.hits,
      contains: (x, yy) => Math.abs(x - p.x) < half && yy > y - 410 * sc && yy < bottom,
      label: o.label,
      badgeDy: 300,
      // it settles on its own after a while (the feet it held go back to diving)
      sec: o.sec,
    });
    this.list.push({ p, prop, half, bottom, slow: o.slow });
    if (!o.reset) return;
    // feet already in the lane are blown back to the top
    for (const f of g.feet) {
      if (!f.alive || f.isBossLike || Math.abs(f.x - p.x) >= half) continue;
      if (f.state === 'descend' || f.state === 'stomp') {
        f.setState('lift');
        f.vy = -650;
      } else f.stateT = 0;
    }
  }

  /** Every frame: feet under a cover can't be hit (and soot slows them 10%). */
  tick(g: G): void {
    const live = this.live();
    for (const f of [...this.under.keys()]) if (!f.alive) this.under.delete(f);
    for (const f of g.feet) {
      if (!f.alive || f.isBossLike) continue;
      const c = live.find((k) => Math.abs(f.x - k.p.x) < k.half && f.y < k.bottom + 20);
      const was = this.under.get(f);
      if (c) {
        f.buried = true;
        // feet under a cover wait at the top: a diver backs off, a hoverer never starts its dive
        if (f.state === 'descend' || f.state === 'stomp') {
          f.setState('lift');
          f.vy = -650;
        } else if (f.state === 'hover') f.stateT = 0;
        if (was === undefined) {
          this.under.set(f, c.slow);
          if (c.slow) f.speedMul *= 0.9;
        }
      } else if (was !== undefined) this.free(f, was);
    }
  }

  private free(f: Foot, slow: boolean): void {
    if (slow) f.speedMul /= 0.9;
    if (!f.native(Trait.Bury)) f.buried = false;
    this.under.delete(f);
  }

  clear(): void {
    for (const c of this.list) c.prop.destroy();
    this.list = [];
    for (const [f, slow] of [...this.under]) this.free(f, slow);
  }
}

// ——— 1. The Head Waiter ———
//
// His grand silver salver is a guard shield (src/game/guardShield.ts: dented by smacks, the heat's usual strength). He
// holds a lane and, on a cooldown, throws it spinning at the pizza (src/core/bosses/trayToss.ts): smack it to send it
// back at him for a tenth of his health, or it clangs down for a slice. Knock it off his hand with smacks and he throws
// it there and then. Either way it's gone (he's open), and a new one comes only by delivery: one delivery waiter at a
// time (a short gap after each is dealt with) crosses the top of the table to hand it over, and he eats the dish on it
// (a heal by heat: trayHeal). Smack the delivery waiter down first and the tray clatters down and the dish splats.
// Phase 2 (SERVICE!) puts the tray aside: the service shield is all he hides behind, and no deliveries come. Phase 3
// alternates a round of trays (each one by delivery) and a round of service.

/** A delivery on its way: the waiter, how far he's come, the height he walks along. */
export interface Delivery<F = FootState> {
  w: F;
  age: number;
  /** How far he had to cross (for the badge's ring). */
  d0: number;
  /** The height he walks along (he bobs over it). */
  baseY: number;
  /** He's come into view (and said so). */
  seen: boolean;
  /** A moment after he set off (his still art without the tray is swapped in then). */
  bare: boolean;
}

export type HeadWaiterBeat<F = FootState, P = PizzaState> =
  /** A delivery waiter sets off: the tray at his side, his dotted path. */
  | { beat: 'delivery'; f: F; d: Delivery<F> }
  | { beat: 'bare'; d: Delivery<F> }
  /** Into view: his order shouted (`words`), and a bell from the kitchen. */
  | { beat: 'seen'; d: Delivery<F>; words: string }
  /** A step of his walk: his bob and the path to the Head Waiter. */
  | { beat: 'walk'; f: F; d: Delivery<F> }
  /** He hands the tray over: where its picture is (`from`, filled in by the view: the salver's swing starts there). */
  | { beat: 'handOver'; f: F; d: Delivery<F>; from: { x: number; y: number; k: number } | null }
  /** The dish eaten: `heal` health back. */
  | { beat: 'served'; f: F; w: F; heal: number; at: { x: number; y: number } | null }
  /** Smacked down on his way: the tray clatters down and the dish splats. */
  | { beat: 'dropped'; f: F; d: Delivery<F> }
  /** Turned back (the delivery's path goes). */
  | { beat: 'recalled'; d: Delivery<F> }
  /** He leaves for the kitchen, `delay` ms from now, up and off the top. */
  | { beat: 'leave'; w: F; delay: number }
  | { beat: 'service'; f: F }
  /** A waiter of the service bows a moment before he dives. */
  | { beat: 'bow'; w: F }
  | { beat: 'shortStaffed'; f: F }
  | { beat: 'moreStaff'; f: F }
  /** The fight is over (the delivery waiters' still art without the tray goes once they've all gone). */
  | { beat: 'over'; f: F; p?: P };

const hwBeat = (g: G, e: HeadWaiterBeat) => g.look.boss('headwaiter', e);

/** A delivery waiter's walking speed (px/s), Mild … Inferno. */
const DELIVERY_SPEED = [200, 240, 270, 300, 330];

/** Where the Head Waiter holds a lane (contact y): low enough that his salver is in full view, clear of the boss bar. */
const hwHoldY = (f: Foot) => Math.min(600, f.showAllY() + 70);

const headwaiter = (): Brain<G> => {
  // (the cards' numbers follow the card's heat)
  const healPct = (hid: HeatId) => Math.round(trayHeal(hid) * 100);
  const trayHits = (hs: HeatScale) => guardHits(HEATS[hs.rank].id);
  /** Deliveries smacked down this tray round (phase 3 goes back to service after a couple, so it always alternates). */
  let drops = 0;
  let h: Hold | null = null;
  /** His tray in the air (thrown, or smacked off and thrown). */
  let tray: Flying | null = null;
  let t = 1.2;
  let throws = 0;
  /** Phase 3 alternates: a round of trays, then a round of waiters. */
  let mode: 'toss' | 'service' = 'toss';
  let waiters: Foot[] = [];
  let serving = false;
  let serveT = 0;
  let slowed = false;
  let ready = false;
  let del: Delivery | null = null;
  /** Seconds until the next delivery may set off. */
  let gapT = 0;

  const endHold = () => {
    h?.release();
    h = null;
  };
  const setSlow = (f: Foot, on: boolean) => {
    if (on === slowed) return;
    slowed = on;
    f.speedMul *= on ? 0.55 : 1 / 0.55;
  };

  /** Throw the tray (it's left his hand: `snap` is the piece as it was) at the pizza in his lane, or the nearest. */
  const toss = (f: Foot, g: G, snap: GuardSnap) => {
    const p = h && !h.p.dead ? h.p : laneOf(g, f);
    if (!p || !g.inWave()) {
      spinAway(g, snap, f.x < W / 2 ? 1 : -1);
      return;
    }
    const hs = heat(g);
    tray = tossTray(g, f, snap, p, {
      tell: hs.windup(0.4),
      flight: hs.windup(2.6),
      bat: Math.round(f.maxHp * 0.1),
      stun: 0,
      slices: hs.slices(1),
      grow: 1.08,
      shout: 'TRAY!',
      sfx: { toss: 'sfx_headwaiter_traytoss', bat: 'sfx_headwaiter_traybat', land: 'sfx_headwaiter_trayclang' },
      done: () => {
        tray = null;
        gapT = deliveryGap(g.run.heat);
        afterThrow(f, g);
      },
    });
  };

  const afterThrow = (f: Foot, g: G) => {
    throws++;
    t = heat(g).cooldown(2.2);
    // now and then he gives up the lane and strolls to another table between throws
    if (f.phase === 1 && rng.play() < 0.35) {
      const p = rnd(g.alivePizzas().filter((q) => q !== h?.p));
      endHold();
      h = p ? hold(g, f, p, hwHoldY(f)) : null;
    }
  };

  // ——— the delivery waiter ———

  /** Where a delivery waiter hands the tray over: beside the Head Waiter, on his own side. */
  const spot = (f: Foot, w: Foot) => {
    const side = Math.sign(w.x - f.x) || 1;
    return { side, x: f.x + side * (f.shape.halfWidth * f.scale * 0.72 + w.shape.halfWidth * w.scale * 0.55), y: Math.max(HOVER_Y, Math.min(f.y, 600)) };
  };

  /** Does he want a tray brought (he has none, none is in the air, and it's a tray round)? */
  const wantsTray = (f: Foot, g: G) => g.inWave() && f.alive && f.guardBroken && !tray && !serving && (f.phase === 1 || (f.phase >= 3 && mode === 'toss'));

  const sendDelivery = (f: Foot, g: G) => {
    // he walks in from the edge of the table furthest from the Head Waiter, so he has a way to come
    const from = f.x < W / 2 ? 1 : -1;
    const w = g.waves.spawn('deliverywaiter', null, from > 0 ? W + 170 : -170, { free: true });
    if (!w) {
      gapT = 1;
      return;
    }
    w.puppet = true;
    w.setState('hover');
    const y = spot(f, w).y;
    w.y = y;
    // tougher than Walt, more so on hotter heats (on top of the heat's usual health)
    w.maxHp = w.hp = Math.max(1, Math.round(w.maxHp * deliveryHp(g.run.heat)));
    w.brain.carrying = true;
    del = { w, age: 0, d0: Math.max(1, Math.abs(spot(f, w).x - w.x)), baseY: y, seen: false, bare: false };
    hwBeat(g, { beat: 'delivery', f, d: del });
    f.guardIncoming = 0;
  };

  /** He leaves for the kitchen (served, or turned back): up and off the top, no reward. */
  const leave = (g: G, w: Foot, delay: number) => {
    w.setState('dying');
    hwBeat(g, { beat: 'leave', w, delay });
    g.clock.tween({ duration: 700, delay, ease: 'Back.In', onComplete: () => w.destroy() });
  };

  /** The delivery turned back (the service round, the fight or the wave over): he takes the tray with him. */
  const recall = (f: Foot, g: G) => {
    const d = del;
    if (!d) return;
    del = null;
    f.guardIncoming = -1;
    hwBeat(g, { beat: 'recalled', d });
    if (d.w.alive) leave(g, d.w, 0);
  };

  /** He got through: the Head Waiter has his tray back and eats the dish. */
  const handOver = (f: Foot, g: G, d: Delivery) => {
    del = null;
    const w = d.w;
    // (the salver starts its swing where the tray he carried is drawn, at the size it was carried)
    const e: Extract<HeadWaiterBeat, { beat: 'handOver' }> = { beat: 'handOver', f, d, from: null };
    hwBeat(g, e);
    w.brain.carrying = false;
    f.guardIncoming = -1;
    f.guardRestore(e.from ?? undefined);
    const heal = Math.round(f.maxHp * trayHeal(g.run.heat));
    f.hp = Math.min(f.maxHp, f.hp + heal);
    hwBeat(g, { beat: 'served', f, w, heal, at: e.from });
    leave(g, w, 380);
    // a moment before he throws the new one
    t = heat(g).cooldown(3);
    gapT = deliveryGap(g.run.heat);
  };

  /** Smacked down on his way: the tray clatters down onto the table and the dish splats. */
  const dropped = (f: Foot, g: G, d: Delivery) => {
    del = null;
    drops++;
    f.guardIncoming = -1;
    gapT = deliveryGap(g.run.heat);
    hwBeat(g, { beat: 'dropped', f, d });
  };

  const tickDelivery = (f: Foot, dt: number, g: G) => {
    if (!del) {
      if (!wantsTray(f, g)) return;
      gapT -= dt;
      if (gapT <= 0) sendDelivery(f, g);
      return;
    }
    const d = del;
    const w = d.w;
    if (!w.alive) {
      dropped(f, g, d);
      return;
    }
    if (!g.inWave() || serving || f.phase === 2 || !f.guardBroken || !f.alive) {
      recall(f, g);
      return;
    }
    d.age += dt;
    // with animation off his still art has the tray painted on: the view shows the body without it a moment in
    if (!d.bare && d.age > 0.05) {
      d.bare = true;
      hwBeat(g, { beat: 'bare', d });
    }
    // into view: his order shouted, and a bell from the kitchen
    if (!d.seen && w.x > 60 && w.x < W - 60) {
      d.seen = true;
      hwBeat(g, { beat: 'seen', d, words: rnd(w.type.quips ?? []) ?? 'YOUR ORDER, SIR!' });
    }
    // crossing: he walks over (a little bob in his step), pausing while stunned; slows can't touch him
    const to = spot(f, w);
    const dx = to.x - w.x;
    if (w.stunT <= 0) {
      const step = DELIVERY_SPEED[heat(g).rank] * dt;
      w.x += Math.abs(dx) <= step ? dx : Math.sign(dx) * step;
      d.baseY += (to.y - d.baseY) * Math.min(1, dt * 2);
    }
    const walk = g.clock.now * 9;
    w.y = d.baseY - Math.abs(Math.sin(walk)) * 10;
    f.guardIncoming = clamp(1 - Math.abs(to.x - w.x) / d.d0, 0, 1);
    hwBeat(g, { beat: 'walk', f, d });
    if (Math.abs(to.x - w.x) < 6 && w.stunT <= 0) handOver(f, g, d);
  };

  // ——— SERVICE! ———

  const startService = (f: Foot, g: G) => {
    tray?.cancel();
    tray = null;
    endHold();
    recall(f, g);
    serving = true;
    serveT = 0;
    // his tray goes back to the kitchen: the service shield is all he hides behind (never both at once)
    const snap = f.guardAway();
    if (snap) spinAway(g, snap, f.x < W / 2 ? -1 : 1);
    f.guardFx?.setBadgeVisible(false);
    shield(g, f, true);
    setSlow(f, true);
    const n = heat(g).adds(1) + (f.phase >= 3 ? 1 : 0);
    hwBeat(g, { beat: 'service', f });
    waiters = [];
    for (let i = 0; i < n; i++) {
      g.clock.after(i * 380, () => {
        if (!f.alive || !g.inWave() || !serving) return;
        // they come in from his side of the table and fan out to their lanes
        const side = f.x < W / 2 ? 1 : -1;
        const w = g.waves.spawn(FOOT_BY_ID.waiter ? 'waiter' : 'bob', null, f.x + side * (120 + i * 70));
        if (!w) return;
        waiters.push(w);
        // a moment's bow before they dive
        w.hoverTime += 1.6;
        hwBeat(g, { beat: 'bow', w });
      });
    }
  };

  return {
    names: ['TRAY TOSS', 'SERVICE!', 'ENRAGED'],
    info: [
      'His silver tray blocks smacks · knock it off or wait for his toss, bat the tray back at him, and smack the delivery waiter down before he brings a new one',
      'No tray: shielded while his waiters are out · knock the waiters’ trays off and clear them to drop his shield',
      'Waiters, then his tray and the deliveries again · clear the waiters, knock the tray off, bat it back, stop the delivery',
    ],
    cards: [
      {
        what: 'His silver tray blocks smacks, and he throws it at a pizza',
        hit: 'Knock the tray off or bat it back at him, and smack the delivery waiter down before he brings a new one',
        miss: (hid) => `The tray takes a slice, and if a new tray gets through he eats the dish on it: ${healPct(hid)}% of his health back`,
        show: [
          { key: 'p_silvertray', label: 'His tray', hits: trayHits },
          { key: '@foot:deliverywaiter', label: 'Delivery waiter' },
        ],
      },
      {
        what: 'He puts his tray aside, calls his waiters and hides behind a shield',
        hit: 'Clear every waiter to drop his shield: knock each one’s tray off first, then smack him',
        miss: 'His shield stays up while the waiters stomp',
        show: [{ key: '@foot:waiter', label: 'Waiters' }],
      },
      {
        what: 'Waiters, then his tray and its deliveries again, faster',
        hit: 'Clear the waiters (knock their trays off first), then knock his tray off, bat it back and stop each delivery',
        miss: (hid) => `He stays shielded, the trays take slices, and each delivered dish heals ${healPct(hid)}%`,
        show: [
          { key: '@foot:waiter', label: 'Waiters' },
          { key: 'p_silvertray', label: 'His tray', hits: trayHits },
          { key: '@foot:deliverywaiter', label: 'Delivery waiter' },
        ],
      },
    ],
    onPhase: (f, ph, g) => {
      if (ph === 2) {
        tray?.cancel();
        tray = null;
        endHold();
        recall(f, g);
        mode = 'service';
        t = 1.2;
      }
      if (ph === 3) {
        f.enraged = true;
        hwBeat(g, { beat: 'moreStaff', f });
      }
    },
    upkeep: (f, dt, g) => {
      if (!ready) {
        // his tray comes back only by delivery; smacked off, he throws it
        ready = true;
        f.guardManual = true;
        f.guardCatch = (snap) => {
          gapT = deliveryGap(g.run.heat);
          if (serving || f.phase === 2 || !g.inWave()) spinAway(g, snap, f.x < W / 2 ? 1 : -1);
          else toss(f, g, snap);
        };
      }
      tickDelivery(f, dt, g);
    },
    update: (f, dt, g) => {
      h?.tick(dt);
      if (!g.inWave()) {
        tray?.cancel();
        tray = null;
        endHold();
        return;
      }
      if (h && h.p.dead) endHold();
      if (serving) {
        serveT += dt;
        waiters = waiters.filter((w) => w.alive);
        // spawns are staggered: wait for the first before counting them out (and never shield for ever)
        if ((serveT > 1.5 && !waiters.length) || serveT > 30) {
          serving = false;
          shield(g, f, false);
          setSlow(f, false);
          f.guardFx?.setBadgeVisible(true);
          hwBeat(g, { beat: 'shortStaffed', f });
          t = heat(g).cooldown(f.phase >= 3 ? 3 : 6);
          if (f.phase >= 3) {
            mode = 'toss';
            throws = 0;
            drops = 0;
            gapT = deliveryGap(g.run.heat);
          }
        }
        return;
      }
      t -= dt;
      if (f.phase === 2 || (f.phase >= 3 && mode === 'service')) {
        if (t <= 0 && f.state === 'hover' && !tray) startService(f, g);
        return;
      }
      // TRAY TOSS: hold a lane, and throw the tray from his hand on a cooldown (a new one only comes by delivery)
      if (!h) {
        if (t <= 0 && f.state === 'hover') {
          h = hold(g, f, rnd(g.alivePizzas()), hwHoldY(f));
          t = Math.max(t, 0.8);
        }
        return;
      }
      // phase 3: once a tray has been thrown it's the waiters' turn again
      if (f.phase >= 3 && (throws >= 1 || drops >= 2) && !tray && !del) {
        endHold();
        mode = 'service';
        t = 0.6;
        return;
      }
      if (!tray && f.guardUp && t <= 0 && h.arrived() && !h.p.dead) {
        const snap = f.guardAway();
        if (snap) toss(f, g, snap);
      }
    },
    onDeath: (f, g) => {
      tray?.cancel();
      tray = null;
      endHold();
      recall(f, g);
      hwBeat(g, { beat: 'over', f });
      if (slowed) setSlow(f, false);
    },
  };
};

// ——— 2. Bigfoot ———

/** Big Step's quick-time ring: a ring closes on a target under his toes; click while it's on the green. */
export interface BigStep<F = FootState, P = PizzaState> {
  g: F;
  p: P;
  /** The target's radius, the green window (a share of it), the ring's time to close, and the clicks needed. */
  R: number;
  win: number;
  T: number;
  need: number;
  got: number;
  /** The ring's time (negative: the pause before the next ring). */
  rt: number;
  /** Where it is: under his toes, in the open air between the boss bar and the pizzas. */
  at(): { x: number; y: number };
  radius(): number;
  green(): boolean;
}

/** Ground Pound's bear trap, once it's built (where it stands). */
export interface Trap {
  x: number;
  y: number;
}

export type BigfootBeat<F = FootState, P = PizzaState> =
  | { beat: 'step'; f: F; q: BigStep<F, P> }
  /** A step of the move (the target and its window follow him; the ring, once he's there, its time: `pause` between
   *  rings); a new ring starts; an answer (at the target). */
  | { beat: 'stepTick'; q: BigStep<F, P> }
  | { beat: 'ringTick'; q: BigStep<F, P>; pause: boolean }
  | { beat: 'ring'; q: BigStep<F, P> }
  | { beat: 'ringOk'; q: BigStep<F, P> }
  | { beat: 'ringMiss'; q: BigStep<F, P> }
  | { beat: 'stepEnd'; q: BigStep<F, P> }
  | { beat: 'stumbled'; f: F }
  | { beat: 'crushed'; f: F }
  | { beat: 'pound'; f: F }
  /** The trap's build: a hit on it; built in time (`trap` stands there); it snaps shut on him; it goes. */
  | { beat: 'trapHit'; x: number; y: number }
  | { beat: 'trapSet'; trap: Trap }
  | { beat: 'trapSnap'; f: F; trap: Trap }
  | { beat: 'trapGone'; trap: Trap; fade: boolean }
  | { beat: 'pounded'; f: F; p: P }
  | { beat: 'rampage'; f: F }
  /** A smack on the shielded twin. */
  | { beat: 'blocked'; t: F };

const bfBeat = (g: G, e: BigfootBeat) => g.look.boss('bigfoot', e);

const bigfoot = (): Brain<G> => {
  let tw: Foot | null = null;
  /** The move in progress (only one at a time across both feet, so the answers never overlap). */
  let mv: { tick(dt: number): void; end(): void } | null = null;
  let t = 3;
  let n = 0;

  /** Pizzas the other foot isn't over (both feet never crowd one pizza). */
  const others = (g: G, b: Foot) => {
    const o = b === tw ? f0 : tw;
    const ps = g.alivePizzas().filter((p) => !o || o.target !== p);
    return ps.length ? ps : g.alivePizzas();
  };

  /** Big Step: a ring closes on a target over his foot; click while it's green. */
  const bigStep = (b: Foot, g: G, done: () => void) => {
    const hz = heat(g);
    const h = hold(g, b, rnd(others(g, b)), 380);
    if (!h) return done();
    shield(g, b, true);
    const q: BigStep = {
      g: b,
      p: h.p,
      R: 118,
      win: [0.26, 0.22, 0.18, 0.16, 0.14][hz.rank],
      T: hz.windup(1.25),
      need: [2, 2, 3, 3, 4][hz.rank],
      got: 0,
      rt: -0.6,
      at: () => ({ x: b.x, y: Math.min(b.y + 150, h.p.surfaceY - 250) }),
      radius: () => q.R * (2.7 - 2.4 * clamp(q.rt / q.T, 0, 1)),
      green: () => q.rt >= 0 && Math.abs(q.radius() - q.R) < q.R * q.win,
    };
    // (the reticle under the ring's pictures)
    mark(g, 'p_reticle', h.p.x, h.p.surfaceY - 30, 1.2, 0.7);
    bfBeat(g, { beat: 'step', f: b, q });
    const retries = 1;
    let missed = 0;
    let started = false;
    let clicked = false;
    let over = false;
    const cleanup = () => {
      over = true;
      bfBeat(g, { beat: 'stepEnd', q });
    };
    const result = (ok: boolean) => {
      clicked = true;
      if (ok) {
        q.got++;
        bfBeat(g, { beat: 'ringOk', q });
      } else {
        missed++;
        // he shakes harder and steps lower for every miss
        h.shake += 4;
        h.y += 70;
        bfBeat(g, { beat: 'ringMiss', q });
      }
      if (q.got >= q.need) return success();
      if (missed > retries) return fail();
      q.rt = -0.45;
    };
    const success = () => {
      cleanup();
      shield(g, b, false);
      h.release();
      bfBeat(g, { beat: 'stumbled', f: b });
      b.stun(stunFor(g, 1.6));
      mv = null;
      g.combat.damageFoot(f0!, Math.round(f0!.maxHp * 0.05));
      done();
    };
    const fail = () => {
      cleanup();
      h.shake = 0;
      slam(g, b, h.p.surfaceY + 4, 220, () => {
        bfBeat(g, { beat: 'crushed', f: b });
        if (!h.p.dead) g.combat.hitPizza(h.p, hz.slices(1), 'CRUSHED!');
        shield(g, b, false);
        h.release('lift');
        mv = null;
        done();
      });
    };
    g.addClickable({
      get x() {
        return q.at().x;
      },
      get y() {
        return q.at().y;
      },
      r: q.R * 1.7,
      priority: 3,
      alive: () => !over,
      hit: () => {
        if (over || q.rt < 0 || clicked) return;
        result(q.green());
      },
    });
    mv = {
      tick: (dt) => {
        h.tick(dt);
        if (over) return;
        if (h.p.dead) {
          cleanup();
          shield(g, b, false);
          h.release();
          mv = null;
          return done();
        }
        bfBeat(g, { beat: 'stepTick', q });
        // let him reach the lane first
        if (!started && !h.arrived()) return;
        started = true;
        if (q.rt < 0) {
          q.rt += dt;
          if (q.rt >= 0) {
            clicked = false;
            bfBeat(g, { beat: 'ring', q });
          }
          bfBeat(g, { beat: 'ringTick', q, pause: true });
          return;
        }
        q.rt += dt;
        bfBeat(g, { beat: 'ringTick', q, pause: false });
        // the ring closed without a click
        if (q.rt >= q.T && !clicked) result(false);
      },
      end: () => {
        if (!over) cleanup();
        shield(g, b, false);
        h.release();
      },
    };
  };

  /** Ground Pound: build the bear trap under him before he slams. */
  const groundPound = (b: Foot, g: G, done: () => void) => {
    const hz = heat(g);
    const h = hold(g, b, rnd(others(g, b)), 330);
    if (!h) return done();
    const p = h.p;
    shield(g, b, true);
    h.shake = 3;
    bfBeat(g, { beat: 'pound', f: b });
    const total = hz.hits(4);
    let over = false;
    let trap: Trap | null = null;
    const ty = p.surfaceY - 50;
    // runs once, whichever of the slam, the miss or the timeout gets there first
    let finished = false;
    const finish = () => {
      over = true;
      if (finished) return;
      finished = true;
      mv = null;
      done();
    };
    const prop = hitProp(g, {
      key: 'p_trap0',
      x: p.x,
      y: ty,
      scale: 0.95,
      hits: total,
      r: 130,
      sec: hz.windup(5.5),
      label: 'TRAP SET!',
      badgeDy: -120,
      hitSfx: 'sfx_bigfoot_trapbuild',
      onHit: (left) => {
        // blueprint until the last smack: it only looks built (stage 3) once it really is
        const stage = Math.min(2, Math.ceil(((total - left) / total) * 3));
        prop.setKey(`p_trap${stage}`);
        bfBeat(g, { beat: 'trapHit', x: p.x, y: ty });
      },
      onClear: () => {
        // built in time: he slams into it
        const built: Trap = { x: p.x, y: ty };
        trap = built;
        bfBeat(g, { beat: 'trapSet', trap: built });
        h.shake = 0;
        move(g, b)
          .to({ y: ty + 30 }, 240, 'Quad.In')
          .if(() => b.alive)
          .do(() => {
            bfBeat(g, { beat: 'trapSnap', f: b, trap: built });
            shield(g, b, false);
          })
          // back up to the top, stunned
          .to({ y: HOVER_Y }, 500, 'Back.Out', { delay: 350 })
          .do(() => {
            h.release();
            b.stun(stunFor(g, 2.4));
            const im = trap;
            trap = null;
            if (im) bfBeat(g, { beat: 'trapGone', trap: im, fade: true });
            g.combat.damageFoot(f0!, Math.round(f0!.maxHp * 0.1));
            finish();
          })
          .go();
      },
      onFail: () => {
        h.shake = 0;
        slam(g, b, p.surfaceY + 4, 200, () => {
          bfBeat(g, { beat: 'pounded', f: b, p });
          if (!p.dead) g.combat.hitPizza(p, hz.slices(2), 'GROUND POUND!');
          shield(g, b, false);
          h.release('lift');
          finish();
        });
      },
    });
    mv = {
      tick: (dt) => {
        h.tick(dt);
        if (!over && p.dead) {
          prop.destroy();
          shield(g, b, false);
          h.release();
          finish();
        }
      },
      end: () => {
        over = true;
        prop.destroy();
        if (trap) bfBeat(g, { beat: 'trapGone', trap, fade: false });
        shield(g, b, false);
        h.release();
      },
    };
  };

  let f0: Foot | null = null;

  return {
    names: ['BIG STEP', 'GROUND POUND', 'RAMPAGE', 'ENRAGED'],
    info: [
      'Holds a lane, shielded, for a quick-time stomp · click when the closing ring is on the green',
      'Shielded over a pizza while a bear trap waits to be built · smack the trap to build it before he slams',
      'A second Bigfoot joins, sharing his health · they take turns: answer each move as it comes',
      'Both feet, every move, faster · keep answering, it is nearly down',
    ],
    cards: [
      {
        what: 'He holds a lane and a ring closes on a target',
        hit: 'Click the target while the closing ring is on the green',
        miss: 'Two misses and he stomps down, crushing a slice',
        show: [{ key: 'p_qte_target', label: 'Ring target', hits: (hh) => [2, 2, 3, 3, 4][hh.rank] }],
      },
      {
        what: 'He looms over a pizza with a bear trap waiting below',
        hit: 'Smack the trap to build it before he slams down',
        miss: 'Ground pound: that pizza loses two slices',
        show: [{ key: 'p_trap0', label: 'Bear trap', hits: (hh) => hh.hits(4) }],
      },
      {
        what: 'A second Bigfoot joins him, sharing his health',
        hit: 'They take turns: answer each ring and trap as it comes',
        miss: 'Each missed move crushes slices off a pizza',
        show: [
          { key: 'p_qte_target', label: 'Ring target', hits: (hh) => [2, 2, 3, 3, 4][hh.rank] },
          { key: 'p_trap0', label: 'Bear trap', hits: (hh) => hh.hits(4) },
          { key: '@boss', label: 'His twin, too' },
        ],
      },
      {
        what: 'Both feet, every move, and faster',
        hit: 'Keep answering the rings and traps: he’s nearly down',
        miss: 'Each missed move crushes slices off a pizza',
        show: [
          { key: 'p_qte_target', label: 'Ring target', hits: (hh) => [2, 2, 3, 3, 4][hh.rank] },
          { key: 'p_trap0', label: 'Bear trap', hits: (hh) => hh.hits(4) },
        ],
      },
    ],
    onPhase: (f, ph, g) => {
      f0 = f;
      // the new phase's move comes straight after the beat, not after the last move's cooldown
      if (!mv) t = Math.min(t, 1);
      if (ph === 3 && !tw) {
        tw = twin(g, f);
        if (tw) bfBeat(g, { beat: 'rampage', f });
        t = 2.5;
      }
      if (ph >= 4) f.enraged = true;
    },
    update: (f, dt, g) => {
      f0 = f;
      if (tw && !tw.alive) tw = null;
      if (!g.inWave()) {
        mv?.end();
        mv = null;
        return;
      }
      if (mv) return mv.tick(dt);
      t -= dt;
      if (t > 0) return;
      const hz = heat(g);
      const actors = tw ? [f, tw] : [f];
      const b = actors[n % actors.length];
      if (b.state !== 'hover' || b.stunT > 0) return;
      // phase 1 only steps, phase 2 only pounds; from phase 3 both feet take turns at both moves
      const kind = f.phase === 1 ? 'step' : f.phase === 2 ? 'pound' : (['step', 'pound', 'pound', 'step'] as const)[n % 4];
      n++;
      const gap = f.phase >= 4 ? 2.2 : f.phase === 3 ? 3.2 : 6;
      const done = () => (t = hz.cooldown(gap));
      if (kind === 'step') bigStep(b, g, done);
      else groundPound(b, g, done);
    },
    onSmacked: (_f, g, x, y) => {
      // a hit on the shielded twin lands on the boss: block it like the bubble would
      if (tw && tw.shielded && tw.distanceTo(x, y) < 40) {
        bfBeat(g, { beat: 'blocked', t: tw });
        return true;
      }
      return false;
    },
    onDeath: () => {
      mv?.end();
      mv = null;
      if (tw?.alive) tw.die(true);
      tw = null;
    },
  };
};

// ——— 3. Chimney Sweep ———

/** A chimney under a pizza (phase 3): how many bricks high, and where it stands (the smack's target). */
export interface Chimney<P = PizzaState> {
  p: P;
  bricks: number;
  at: { x: number; y: number };
}

export type SweepBeat<F = FootState, P = PizzaState> =
  | { beat: 'chimney'; c: Chimney<P> }
  | { beat: 'knocked'; c: Chimney<P> }
  /** Each step of phase 3: the chimneys follow their pizzas. */
  | { beat: 'chimneysAt'; list: Chimney<P>[] }
  | { beat: 'chimneyGone'; c: Chimney<P> }
  /** The tell: he shakes his brush and soot puffs at the top of the lane; then the soot comes down. */
  | { beat: 'sootTell'; f: F; p: P }
  | { beat: 'soot'; p: P }
  /** The hop's tell: soot puffs out of the chimney over `p` (he pops out there after `sec`). */
  | { beat: 'hopTell'; p: P; sec: number }
  /** He pops out of another chimney (`from`: where he was). */
  | { beat: 'hop'; f: F; from: { x: number; cy: number } }
  /** Mild and Regular: after a stomp he stops to brush the soot off his boot (`sec`), open to smacks. */
  | { beat: 'brushOff'; f: F; sec: number }
  | { beat: 'brick' };

const swBeat = (g: G, e: SweepBeat) => g.look.boss('sweep', e);

/** Mild and Regular: seconds he stops to brush off once he's back up from each stomp, hovering where he is (a window to
 *  smack him, and fewer stomps), by heat (Mild … Inferno); his stomp there takes a slice (SOFT_STOMP). Every slow dive
 *  of his landed for a relaxed player (the sim's casual bot: a smack every 450 ms, 3 in 4 landing, never knocked him
 *  back), four or five stomps of 2 slices a fight, and his wave was the end of 24 Regular runs in 48. The hotter heats
 *  keep him relentless. */
const BRUSH_OFF = [3, 3, 0, 0, 0];
/** Seconds the soot puffs out of the chimney he'll pop out of, before he hops (heat-scaled: windup). */
const HOP_TELL = 0.8;

const sweep = (): Brain<G> => {
  const covers = new Covers();
  const soot = new Every(7, 2.5);
  const hop = new Every(4.5, 3);
  const brick = new Every(3.5, 2);
  let pending = false;
  let hopping = false;
  /** His state last step, and a brush-off due once he's back up from a stomp. */
  let was = '';
  let brushDue = false;
  /** Game time (s) his brush-off ends: no hop (nor its tell) before then, so he's where the card says to smack him. */
  let brushUntil = 0;
  /** Hold his hover for `sec` (a brush-off, a hop's tell), and keep him from blinking away (his Teleport) meanwhile. */
  const stay = (f: Foot, sec: number) => {
    f.brain.holdHoverT = Math.max(Number(f.brain.holdHoverT ?? 0), sec);
    f.brain.stayPut = true;
  };
  let chimneys: Chimney[] = [];
  const BRICK = 30;
  const MAX_BRICKS = 5;
  const clearChimneys = (g: G) => {
    for (const c of chimneys) {
      swBeat(g, { beat: 'chimneyGone', c });
      if (!c.p.dead) c.p.setLift(0);
    }
    chimneys = [];
  };
  return {
    names: ['SOOT CLOUD', 'CHIMNEY HOP', 'ENRAGED'],
    info: [
      'Soots a lane: feet inside wait at the top, safe · smack the soot to clear it, or wait it out',
      'Hops to another chimney (soot puffs out where he’ll pop up) and keeps sooting · keep the lanes clear',
      'Faster, and chimneys push the pizzas up at the feet · clear the soot, smack the chimneys down',
    ],
    cards: [
      {
        what: 'He brushes a cloud of soot down over a lane',
        hit: (heat) => (heatScale(heat).rank <= 1 ? 'Smack the soot to clear it, and smack him while he brushes off after a stomp' : 'Smack the soot to clear it, or wait it out'),
        miss: 'Feet hide in the soot, out of your peel’s reach',
        show: [{ key: 'p_sootcol', label: 'Soot cloud', hits: (h) => h.hits(4) }],
      },
      {
        what: 'He hops chimneys: soot puffs out where he’ll pop up',
        hit: (heat) => (heatScale(heat).rank <= 1 ? 'Keep clearing the soot, and smack him where the puff rises and while he brushes off' : 'Keep clearing the soot, and be ready where the puff rises'),
        miss: 'Feet hide in the soot, out of your peel’s reach',
        show: [{ key: 'p_sootcol', label: 'Soot cloud', hits: (h) => h.hits(4) }],
      },
      {
        what: 'Chimneys grow under the pizzas, a brick at a time',
        hit: 'Smack the chimneys down a brick, and clear the soot',
        miss: 'The pizzas rise up to meet the feet',
        show: [
          { key: 'p_chimney', label: 'Chimney' },
          { key: 'p_sootcol', label: 'Soot cloud', hits: (h) => h.hits(4) },
        ],
      },
    ],
    onPhase: (f, ph, g) => {
      if (ph < 3) return;
      f.enraged = true;
      // a chimney under every pizza, growing a brick at a time
      for (const p of g.alivePizzas()) {
        const c: Chimney = { p, bricks: 0, at: { x: p.x, y: p.y + 30 } };
        chimneys.push(c);
        swBeat(g, { beat: 'chimney', c });
        g.addClickable({
          get x() {
            return c.at.x;
          },
          get y() {
            return c.at.y + 60;
          },
          r: 90,
          priority: 1,
          alive: () => f.alive && chimneys.includes(c) && c.bricks > 0,
          hit: () => {
            c.bricks--;
            c.p.setLift(c.bricks * BRICK);
            swBeat(g, { beat: 'knocked', c });
          },
        });
      }
    },
    upkeep: (_f, _dt, g) => covers.tick(g),
    update: (f, dt, g) => {
      if (!g.inWave()) return;
      const hz = heat(g);
      f.stompDmg = SOFT_STOMP[hz.rank];
      // on Mild and Regular, back up from a stomp, he stops (hovering, where he is) to brush the soot off his boot
      const rest = BRUSH_OFF[hz.rank];
      if (rest > 0 && was === 'stomp' && f.state === 'lift') brushDue = true;
      if (brushDue && f.state === 'hover') {
        brushDue = false;
        stay(f, rest);
        brushUntil = g.clock.now + rest;
        swBeat(g, { beat: 'brushOff', f, sec: rest });
      }
      if (f.brain.stayPut && !(Number(f.brain.holdHoverT ?? 0) > 0)) f.brain.stayPut = false;
      was = f.state;
      const fast = f.phase >= 3 ? 0.7 : 1;
      soot.every = hz.cooldown(7) * fast;
      if (!pending && soot.tick(dt) && covers.live().length < (hz.rank >= 2 ? 2 : 1)) {
        const mine = laneOf(g, f);
        const p = rnd(g.alivePizzas().filter((q) => q !== mine && !covers.has(q)));
        if (p) {
          // the tell: he shakes his brush and soot puffs at the top of the lane
          pending = true;
          swBeat(g, { beat: 'sootTell', f, p });
          g.clock.after(700, () => {
            pending = false;
            if (!f.alive || p.dead || !g.inWave()) return;
            swBeat(g, { beat: 'soot', p });
            covers.add(g, p, { key: 'p_sootcol', hits: hz.hits(4), slow: true, reset: true, label: 'CLEARED!', sec: hz.windup(7) });
          });
        }
      }
      if (f.phase >= 2) {
        hop.every = hz.cooldown(4.5) * fast;
        // the tell: soot puffs out of the chimney he's about to pop out of, then he hops there
        // (never while he brushes off, nor while he's on his way back up to start one)
        if (due(hop, dt, !hopping && !brushDue && g.clock.now >= brushUntil && (f.state === 'hover' || f.state === 'lift'))) {
          const p = rnd(g.alivePizzas().filter((q) => q !== f.target));
          if (p) {
            const sec = hz.windup(HOP_TELL);
            hopping = true;
            // he waits out the tell where he is (so the puff is never for nothing)
            stay(f, sec + 0.1);
            swBeat(g, { beat: 'hopTell', p, sec });
            g.clock.after(sec * 1000, () => {
              hopping = false;
              if (!f.alive || p.dead || !g.inWave() || f.puppet || f.stunT > 0 || g.clock.now < brushUntil || (f.state !== 'hover' && f.state !== 'lift')) return;
              const from = { x: f.x, cy: f.cy };
              f.target = p;
              f.x = p.x;
              swBeat(g, { beat: 'hop', f, from });
            });
          }
        }
      }
      if (f.phase >= 3) {
        chimneys = chimneys.filter((c) => {
          if (!c.p.dead) return true;
          swBeat(g, { beat: 'chimneyGone', c });
          return false;
        });
        for (const c of chimneys) {
          c.at.x = c.p.x;
          c.at.y = c.p.y + 30;
        }
        swBeat(g, { beat: 'chimneysAt', list: chimneys });
        brick.every = hz.cooldown(3.5);
        if (brick.tick(dt)) {
          for (const c of chimneys) {
            if (c.bricks >= MAX_BRICKS) continue;
            c.bricks++;
            c.p.setLift(c.bricks * BRICK);
          }
          swBeat(g, { beat: 'brick' });
        }
      }
    },
    onDeath: (_f, g) => {
      covers.clear();
      clearChimneys(g);
    },
  };
};

// ——— 4. The Iron Heel ———

/** Power Blast: he charges a beam over one pizza while a rocket launcher slides along a rail under the table. */
export interface Blast<P = PizzaState> {
  p: P;
  /** The launcher's stretch of rail, its height, his lane's half width, the rail's and the lane glow's heights. */
  lo: number;
  hi: number;
  ly: number;
  half: number;
  railY: number;
  top: number;
  /** Where the launcher is (the smack's target). */
  lx: number;
  need: number;
  passes: number;
  inLane: boolean;
  /** Seconds before it can fire again (it's greyed out meanwhile). */
  reload: number;
}

/** A piston under a pizza (phase 3), with its valve (the smack's target). */
export interface Piston<P = PizzaState> {
  p: P;
  lift: number;
  lockT: number;
  at: { x: number; y: number };
}

/** A steam vent marked under the peel. */
export interface Vent {
  x: number;
  y: number;
  R: number;
}

export type IronHeelBeat<F = FootState, P = PizzaState> =
  | { beat: 'blast'; f: F; b: Blast<P> }
  /** A step of the charge: the launcher where it is, the passes lit, the orb's glow. */
  | { beat: 'blastTick'; f: F; b: Blast<P>; dt: number }
  | { beat: 'launcherHit'; b: Blast<P> }
  | { beat: 'wrongLane'; b: Blast<P>; x: number }
  /** A rocket flies from (x, y0) to y over 380 ms; the wrong lane's lands. */
  | { beat: 'rocket'; x: number; y0: number; y: number }
  | { beat: 'laneCleared'; x: number }
  | { beat: 'backfire'; f: F }
  | { beat: 'beam'; f: F; p: P }
  | { beat: 'blastEnd'; b: Blast<P> }
  /** A vent marked (it bursts after its wind-up, `ventEnd`). */
  | { beat: 'vent'; v: Vent }
  | { beat: 'ventEnd'; v: Vent }
  | { beat: 'steam'; v: Vent }
  | { beat: 'overheat'; f: F }
  | { beat: 'cooled'; f: F }
  | { beat: 'piston'; s: Piston<P> }
  /** Each step of phase 3: the pistons follow their pizzas, a locked valve greyed. */
  | { beat: 'pistonsAt'; list: Piston<P>[] }
  | { beat: 'valve'; s: Piston<P>; deep: boolean }
  | { beat: 'press'; s: Piston<P> }
  | { beat: 'pressed'; s: Piston<P> }
  | { beat: 'rockets' }
  | { beat: 'rocketHit'; p: P }
  | { beat: 'pistonGone'; s: Piston<P> };

const ihBeat = (g: G, e: IronHeelBeat) => g.look.boss('ironheel', e);


const ironheel = (): Brain<G> => {
  const vent = new Every(4.5, 2);
  const press = new Every(4.2, 1.5);
  const rockets = new Every(6.5, 4);
  const steam = new Every(7, 4);
  let blastT = 2.5;
  let rocketBusyUntil = 0;
  let blast: { end(): void; tick(dt: number): void } | null = null;
  let pistons: Piston[] = [];
  const clearPistons = (g: G) => {
    for (const s of pistons) {
      ihBeat(g, { beat: 'pistonGone', s });
      if (!s.p.dead) s.p.setLift(0);
    }
    pistons = [];
  };

  /** Power Blast: he charges a beam over one pizza; a rocket launcher slides along the table. */
  const powerBlast = (f: Foot, g: G) => {
    const hz = heat(g);
    const h = hold(g, f, rnd(g.alivePizzas()));
    if (!h) return;
    const p = h.p;
    shield(g, f, true);
    const ps = g.alivePizzas();
    // the launcher sweeps a stretch of table around his lane (his lane and its neighbours), so the
    // passes come round quickly wherever he stands
    const lo = Math.max(150, Math.min(...ps.map((q) => q.x)) - 200, p.x - 560);
    const hi = Math.min(W - 150, Math.max(...ps.map((q) => q.x)) + 200, p.x + 560);
    const ly = p.surfaceY - 150;
    const lx0 = p.x - lo > hi - p.x ? lo : hi;
    // his lane glows, with arrows down to the launcher's rail, so you know where it has to be
    const b: Blast = { p, lo, hi, ly, half: p.radius * 0.75, railY: ly + 92, top: HOVER_Y + 40, lx: lx0, need: 4, passes: 0, inLane: false, reload: 0 };
    let dir = b.lx === lo ? 1 : -1;
    let speed = [620, 700, 780, 860, 940][hz.rank];
    let fireIn = -1;
    let over = false;
    ihBeat(g, { beat: 'blast', f, b });
    const cleanup = () => {
      over = true;
      ihBeat(g, { beat: 'blastEnd', b });
    };
    const end = (to: 'hover' | 'stun') => {
      cleanup();
      shield(g, f, false);
      h.release();
      if (to === 'stun') f.stun(stunFor(g, 1.6));
      blast = null;
      blastT = hz.cooldown(5);
    };
    const rocket = (x: number, toY: number, onHit: () => void) => {
      ihBeat(g, { beat: 'rocket', x, y0: ly - 40, y: toY });
      g.clock.tween({ duration: 380, ease: 'Quad.In', onComplete: () => onHit() });
    };
    g.addClickable({
      // (where the launcher is: the slide's state; the picture is drawn there)
      get x() {
        return b.lx;
      },
      get y() {
        return ly;
      },
      r: 120,
      // a foot right on top of it still takes the smack, so it never eats a save
      priority: 1,
      alive: () => !over && fireIn < 0,
      hit: () => {
        if (over || b.reload > 0 || fireIn >= 0) return;
        ihBeat(g, { beat: 'launcherHit', b });
        if (b.inLane) {
          // under his lane: it fires straight up at him and the blast fizzles
          over = true;
          rocket(b.lx, f.cy, () => {
            ihBeat(g, { beat: 'backfire', f });
            end('stun');
            g.combat.damageFoot(f, Math.round(f.maxHp * 0.06));
          });
          return;
        }
        // another lane: it clears the feet in that lane
        b.reload = 0.8;
        const x = b.lx;
        rocket(x, 0, () => {
          ihBeat(g, { beat: 'laneCleared', x });
          for (const o of g.feet) {
            if (!o.alive || o.isBossLike || Math.abs(o.x - x) > 120 || !o.hittable) continue;
            g.combat.damageFoot(o, Math.max(30, Math.ceil(o.maxHp * 0.6)));
          }
        });
        ihBeat(g, { beat: 'wrongLane', b, x });
      },
    });
    blast = {
      end: () => {
        if (!over) cleanup();
        shield(g, f, false);
        h.release();
        blast = null;
      },
      tick: (dt) => {
        h.tick(dt);
        if (over) return;
        if (p.dead) return end('hover');
        if (b.reload > 0) b.reload -= dt;
        // the launcher slides from side to side, a little slower each time it passes his lane
        b.lx += dir * speed * dt;
        if (b.lx > hi) (b.lx = hi), (dir = -1);
        if (b.lx < lo) (b.lx = lo), (dir = 1);
        const now = Math.abs(b.lx - p.x) < b.half;
        if (b.inLane && !now) {
          b.passes++;
          speed *= 0.92;
          if (b.passes >= b.need && fireIn < 0) fireIn = 0.35;
        }
        b.inLane = now;
        // the charge: a growing glow, harder shaking and sparks drawn in
        const k = Math.min(1, (b.passes + (b.inLane ? 0.5 : 0)) / b.need);
        ihBeat(g, { beat: 'blastTick', f, b, dt });
        h.shake = 2 + k * 6;
        if (fireIn >= 0) {
          fireIn -= dt;
          if (fireIn <= 0) {
            // the blast lands
            over = true;
            ihBeat(g, { beat: 'beam', f, p });
            g.combat.hitPizza(p, hz.slices(1), 'POWER BLAST!');
            end('hover');
          }
        }
      },
    };
  };

  /** Overheat steam: a vent marked under the peel, then a scalding burst there. */
  const steamBurst = (f: Foot, g: G) => {
    const hz = heat(g);
    const pp = g.peel.pos;
    const v: Vent = { x: clamp(pp.x + (rng.play() - 0.5) * 120, 200, W - 200), y: clamp(pp.y + (rng.play() - 0.5) * 80, 320, 980), R: 170 };
    const warn = hz.windup(1.1);
    ihBeat(g, { beat: 'vent', v });
    g.clock.after(warn * 1000, () => {
      ihBeat(g, { beat: 'ventEnd', v });
      if (!g.inWave() || !f.alive) return;
      ihBeat(g, { beat: 'steam', v });
      const q = g.peel.pos;
      if (Math.hypot(q.x - v.x, q.y - v.y) < v.R + 10) g.peel.stun(hz.stun(1.2), 'SCALDED!');
    });
  };

  return {
    names: ['POWER BLAST', 'OVERHEAT', 'PRESS LINE', 'ENRAGED'],
    info: [
      'Charges a beam over one pizza, shielded · smack the rocket launcher while it is under his lane',
      'Vents heat (armour 0 while red) and bursts steam under your peel · pile on hits, move off the vents',
      'Pistons lift pizzas into rocket fire · smack the glowing valves to lower them',
      'Everything faster · keep the valves down, dodge the steam',
    ],
    cards: [
      {
        what: 'He charges a beam over a pizza, shielded',
        hit: 'Smack the launcher as it slides under his lane',
        miss: 'Four passes and the blast takes a slice',
        show: [{ key: 'p_launcher', label: 'Rocket launcher', hits: 1 }],
      },
      {
        what: 'He glows red as he vents: no armour for 3 seconds',
        hit: 'Pile on the hits while he’s red, and move off the vents',
        miss: 'Steam bursts under your peel and scalds it',
        show: [
          { key: '@boss', label: 'Red-hot heel', tint: 0xff8060 },
          { key: 'p_ventwarn', label: 'Steam vent', watch: true },
        ],
      },
      {
        what: 'Pistons lift the pizzas up into rocket fire',
        hit: 'Smack the glowing valves to lower the pistons',
        miss: 'Rockets hit the raised pizzas for a slice each',
        show: [
          { key: 'p_valve', label: 'Glowing valve', hits: 1 },
          { key: 'p_rocket', label: 'Rockets', watch: true },
          { key: 'p_ventwarn', label: 'Steam vent', watch: true },
        ],
      },
      {
        what: 'Vents, pistons and rockets, all faster',
        hit: 'Keep the valves down and dodge the steam',
        miss: 'Rockets hit the raised pizzas for a slice each',
        show: [
          { key: 'p_valve', label: 'Glowing valve', hits: 1 },
          { key: 'p_ventwarn', label: 'Steam vent', watch: true },
        ],
      },
    ],
    onPhase: (f, ph, g) => {
      if (ph >= 2) {
        blast?.end();
        blast = null;
      }
      if (ph >= 4) f.enraged = true;
      if (ph === 3) {
        const deep = heat(g).rank >= 3;
        // a piston under every pizza
        for (const p of g.alivePizzas()) {
          // (where the valve is: state the smack reads; the picture is drawn there)
          const s: Piston = { p, lift: 0, lockT: 0, at: { x: p.x + p.radius * 0.95, y: p.baseY + 40 } };
          pistons.push(s);
          ihBeat(g, { beat: 'piston', s });
          g.addClickable({
            get x() {
              return s.at.x;
            },
            get y() {
              return s.at.y;
            },
            r: 60,
            priority: 2,
            // a locked valve stops taking smacks (it used to soak up every smack aimed near it)
            alive: () => f.alive && pistons.includes(s) && s.lockT <= 0,
            hit: () => {
              // Mild–Hot: one smack resets the piston; Extra Hot and up: it drops one step and glows again soon
              s.lift = deep ? Math.max(0, s.lift - 65) : 0;
              s.lockT = deep ? 2 : 4;
              s.p.setLift(s.lift);
              ihBeat(g, { beat: 'valve', s, deep });
            },
          });
        }
      }
    },
    update: (f, dt, g) => {
      if (!g.inWave()) {
        blast?.end();
        return;
      }
      const hz = heat(g);
      f.stompDmg = SOFT_STOMP[hz.rank];
      if (blast) return blast.tick(dt);
      if (f.phase === 1) {
        blastT -= dt;
        if (blastT <= 0 && f.state === 'hover') powerBlast(f, g);
        return;
      }
      if (vent.tick(dt)) {
        // overheat window: armour off, glowing red
        f.brain.armorWas = f.armor;
        f.armor = 0;
        f.vuln = 1.3;
        ihBeat(g, { beat: 'overheat', f });
        g.clock.after(3000, () => {
          if (!f.alive) return;
          f.armor = Number(f.brain.armorWas ?? 6);
          f.vuln = 1;
          ihBeat(g, { beat: 'cooled', f });
        });
      }
      // steam bursts (less often once the press line is running, and never on top of a rocket warning)
      steam.every = hz.cooldown(7) * (f.phase >= 3 ? 1.4 : 1);
      if (steam.tick(dt)) {
        if (g.clock.now < rocketBusyUntil) steam.t = 1;
        else steamBurst(f, g);
      }
      if (f.phase < 3) return;
      const deep = hz.rank >= 3;
      for (const s of pistons) {
        if (s.lockT > 0) s.lockT -= dt;
        s.at.x = s.p.x + s.p.radius * 0.95;
        s.at.y = s.p.y + 40;
      }
      ihBeat(g, { beat: 'pistonsAt', list: pistons });
      if (press.tick(dt)) {
        const free = pistons.filter((s) => s.lockT <= 0 && !s.p.dead);
        const s = rnd(free);
        if (s) {
          // hiss + steam one second before it moves
          ihBeat(g, { beat: 'press', s });
          g.clock.after(1000, () => {
            if (!f.alive || s.lockT > 0) return;
            // Extra Hot and up raise in two steps of 65
            s.lift = deep ? Math.min(130, s.lift + 65) : s.lift > 0 ? -30 : rng.play() < 0.7 ? 130 : -30;
            s.p.setLift(s.lift);
            ihBeat(g, { beat: 'pressed', s });
          });
        }
      }
      if (rockets.tick(dt)) {
        // rockets only reach pizzas a piston has raised: locked valves really do protect them
        const targets = pistons
          .filter((s) => s.lift > 0 && !s.p.dead)
          .map((s) => s.p)
          .slice(0, 2);
        if (targets.length) {
          rocketBusyUntil = g.clock.now + 2.5;
          ihBeat(g, { beat: 'rockets' });
        }
        for (const p of targets) {
          mark(g, 'p_reticle', p.x, p.surfaceY - 30, 2);
          g.clock.after(2000, () => {
            if (!f.alive || f.stunT > 0 || !g.inWave()) return;
            ihBeat(g, { beat: 'rocketHit', p });
            g.combat.hitPizza(p, 1, 'ROCKET!');
          });
        }
      }
    },
    onDeath: (_f, g) => {
      blast?.end();
      blast = null;
      clearPistons(g);
    },
  };
};

// ——— 5. Sandcastle Sam ———

/** A pour of sand on its way down to a pizza (from where he is). */
export interface Pour<P = PizzaState> {
  p: P;
  x: number;
  y: number;
}

export type SandcastleBeat<F = FootState, P = PizzaState> =
  /** He shovels up the walls (tinted, squashing) for 800 ms; done shovelling; up they go. */
  | { beat: 'walls'; f: F }
  | { beat: 'wallsDone'; f: F }
  | { beat: 'wallsUp' }
  /** He pours sand on a pizza (380 ms down), and it lands. */
  | { beat: 'pour'; f: F; s: Pour<P> }
  | { beat: 'sandLand'; s: Pour<P> };

const ssBeat = (g: G, e: SandcastleBeat) => g.look.boss('sandcastle', e);

const sandcastle = (): Brain<G> => {
  const covers = new Covers();
  const walls = new Every(8, 2);
  const lane = new Every(3.5, 3);
  const drop = new Every(5, 2.5);
  let pending = false;
  /** He holds still over the pizza while he shakes the sand loose. */
  let h: Hold | null = null;
  const endHold = () => {
    h?.release();
    h = null;
  };
  return {
    names: ['SAND WALLS', 'HIGH TIDE BUILDER', 'ENRAGED'],
    info: [
      'Sand walls cover every lane but his: feet behind them wait, safe · smack the walls to wash them away',
      "Walls, and between them he drops sand that freezes a pizza's perk · smack him twice while he shakes",
      'Everything faster · clear the walls, interrupt the sand',
    ],
    cards: [
      {
        what: 'Sand walls rise over every lane but his',
        hit: 'Smack the walls to wash them away',
        miss: 'Feet wait behind the walls, out of your reach',
        show: [{ key: 'p_sandcol', label: 'Sand wall', hits: (hh) => hh.hits(3) }],
      },
      {
        what: 'Between walls, he shakes sand loose over a pizza',
        hit: 'Smack him twice while he shakes',
        miss: 'The sand freezes that pizza’s perk',
        show: [
          { key: '@boss', label: 'Shaking Sam', hits: 2, tint: 0xffb0a0 },
          { key: 'p_sandcol', label: 'Sand wall', hits: (hh) => hh.hits(3) },
        ],
      },
      {
        what: 'Walls and sand, all faster',
        hit: 'Wash the walls away and stop the sand',
        miss: 'Hidden feet and frozen perks pile up',
        show: [
          { key: 'p_sandcol', label: 'Sand wall', hits: (hh) => hh.hits(3) },
          { key: '@boss', label: 'Shaking Sam', hits: 2, tint: 0xffb0a0 },
        ],
      },
    ],
    onPhase: (f, ph) => {
      if (ph >= 3) f.enraged = true;
    },
    upkeep: (_f, _dt, g) => covers.tick(g),
    update: (f, dt, g) => {
      h?.tick(dt);
      if (!g.inWave()) return endHold();
      const hz = heat(g);
      // the next walls only come once the last ones are down
      walls.every = hz.cooldown(8);
      if (!pending && !covers.live().length && !f.brain.windup && walls.tick(dt)) {
        pending = true;
        ssBeat(g, { beat: 'walls', f });
        g.clock.after(800, () => {
          pending = false;
          ssBeat(g, { beat: 'wallsDone', f });
          if (!f.alive || !g.inWave()) return;
          const mine = laneOf(g, f);
          ssBeat(g, { beat: 'wallsUp' });
          for (const p of g.alivePizzas()) if (p !== mine) covers.add(g, p, { key: 'p_sandcol', hits: hz.hits(3), slow: false, reset: false, label: 'WASHED AWAY!', sec: hz.windup(7), raise: p.radius * 0.36 });
        });
      }
      if (f.phase < 2) return;
      // he changes lanes often
      lane.every = hz.cooldown(3.5);
      if (due(lane, dt, f.state === 'hover' && !f.brain.windup && !h)) {
        const p = rnd(g.alivePizzas().filter((q) => q !== f.target));
        if (p) f.target = p;
      }
      // between walls: shake, then pour sand on the pizza below to freeze its perk
      drop.every = hz.cooldown(5);
      if (due(drop, dt, !pending && !covers.live().length && f.state === 'hover' && !f.brain.windup && !h)) {
        // he scoots over to another table to pour (another of his frequent lane changes)
        h = hold(g, f, rnd(g.alivePizzas().filter((q) => q !== laneOf(g, f))) ?? laneOf(g, f));
        if (!h) return;
        h.shake = 4;
        const p = h.p;
        const wu = hz.windup(1.3);
        mark(g, 'p_reticle', p.x, p.surfaceY - 30, wu, 0.7);
        // smacked out of it or not, he lets the lane go once the pour is over
        g.clock.after(wu * 1000 + 450, endHold);
        windup(g, f, wu, 'HIGH TIDE!', 2, () => {
          if (p.dead || !g.inWave()) return;
          const s: Pour = { p, x: f.x, y: f.y };
          ssBeat(g, { beat: 'pour', f, s });
          g.clock.tween({
            duration: 380,
            ease: 'Quad.In',
            onComplete: () => {
              ssBeat(g, { beat: 'sandLand', s });
              if (!p.dead && f.alive && g.inWave()) g.freezePerk(p, hz.stun(6));
            },
          });
        });
      }
    },
    onSmacked: (f, g) => {
      hitWindup(g, f);
      return false;
    },
    onDeath: () => {
      covers.clear();
      endHold();
    },
  };
};

// ——— 6. King Honk ———

/** A cream splat on the screen (King Honk's pies): wiped away by `left` more smacks, or gone after 9 s. */
export interface Splat {
  x: number;
  y: number;
  left: number;
}

/** A cream pie lobbed at the screen: where it is (the smack's target), where it lands. */
export interface Pie {
  at: { x: number; y: number };
  to: { x: number; y: number };
}

export type ClownKingBeat<F = FootState> =
  | { beat: 'splat'; s: Splat }
  | { beat: 'wipe'; s: Splat }
  | { beat: 'splatGone'; s: Splat }
  /** A decoy vanishes in a puff (before it goes). */
  | { beat: 'poof'; o: F }
  | { beat: 'leap'; f: F }
  | { beat: 'decoy'; d: F; f: F }
  /** A shoe's picture follows its new size (over `ms`). */
  | { beat: 'sized'; o: F; ms: number }
  /** The three shoes are set out (the King's picture's size noted for the squashes). */
  | { beat: 'shuffled'; f: F }
  | { beat: 'drop'; o: F; k: number }
  | { beat: 'found'; f: F }
  /** Solved: back to his full size (its picture's size noted again 300 ms on). */
  | { beat: 'solved'; f: F }
  | { beat: 'honkWind' }
  | { beat: 'honk'; f: F }
  | { beat: 'pie'; f: F; pie: Pie }
  | { beat: 'pieGone'; pie: Pie }
  | { beat: 'pieSplat' }
  | { beat: 'pieBlocked'; pie: Pie };

const ckBeat = (g: G, e: ClownKingBeat) => g.look.boss('clownking', e);

/** A cream splat on the screen, bigger than the kit's (King Honk's new pies). */
function bigSplat(g: G, x: number, y: number, hits: number): void {
  const s: Splat = { x, y, left: hits };
  ckBeat(g, { beat: 'splat', s });
  g.addClickable({
    x,
    y,
    r: 330,
    priority: 1,
    alive: () => s.left > 0,
    hit: () => {
      s.left--;
      ckBeat(g, { beat: 'wipe', s });
    },
  });
  g.clock.after(9000, () => {
    if (s.left > 0) {
      s.left = 0;
      ckBeat(g, { beat: 'splatGone', s });
    }
  });
}

const clownking = (): Brain<G> => {
  /** The shuffle: right away when phase 2 begins, then 10 s after each one is solved (the real King found, the
   * decoys gone). */
  const decoys = new Every(10, 0);
  const pie = new Every(6, 3);
  const honk = new Every(6.5, 3);
  /** The real King and his decoys, while a shuffle is on the table. */
  let trio: Foot[] = [];
  let shuffling = false;
  /** Three lanes as far apart as the table allows (the outer pizzas and the middle one), so the big
   * shoes never overlap; with fewer than three pizzas, spread evenly across the table. */
  const lanes = (g: G): number[] => {
    const ps = [...g.alivePizzas()].sort((p, q) => p.x - q.x);
    if (ps.length < 3) return [W * 0.24, W * 0.5, W * 0.76];
    const inner = ps.slice(1, -1).sort((p, q) => Math.abs(p.x - W / 2) - Math.abs(q.x - W / 2))[0];
    return [ps[0].x, inner.x, ps[ps.length - 1].x];
  };
  /** Each shoe aims at the pizza under its lane, and no two share one while there are enough. */
  const assign = (g: G) => {
    const taken = new Set<Pizza>();
    for (const o of trio) {
      if (o.laneX === null || o.state === 'stomp') {
        if (o.target) taken.add(o.target);
        continue;
      }
      const lx = o.laneX;
      const ps = [...g.alivePizzas()].sort((p, q) => Math.abs(p.x - lx) - Math.abs(q.x - lx));
      const t = ps.find((p) => !taken.has(p)) ?? ps[0] ?? null;
      if (t) taken.add(t);
      // mid-dive shoes keep their pizza unless it's gone
      if (o.state === 'descend' && o.target && !o.target.dead) continue;
      o.target = t;
    }
  };
  /** A shoe takes a new size (its picture follows over `ms`). */
  const size = (g: G, o: Foot, mul: number, ms = 250) => {
    o.sizeMul = mul;
    ckBeat(g, { beat: 'sized', o, ms });
  };
  const shuffle3 = (f: Foot, g: G) => {
    shuffling = true;
    // old decoys vanish in a puff as the King leaps off the top of the screen
    for (const o of g.feet) {
      if (o.alive && o.brain.decoy) {
        ckBeat(g, { beat: 'poof', o });
        o.die();
      }
    }
    f.puppet = true;
    f.shielded = true;
    ckBeat(g, { beat: 'leap', f });
    move(g, f)
      .to({ y: -420 }, 450, 'Back.In')
      .do(() => {
        if (!f.alive) return (shuffling = false);
        const team: Foot[] = [f];
        for (let i = 0; i < 2; i++) {
          const d = g.waves.spawn(f.type.id, null, f.x);
          if (!d) continue;
          d.brain.decoy = true;
          d.maxHp = d.hp = 1;
          d.armor = 0;
          // identical in every visible way: same phase speed, same hurry
          d.phase = f.phase;
          d.hurry = f.hurry;
          d.speedMul = f.speedMul;
          ckBeat(g, { beat: 'decoy', d, f });
          d.puppet = true;
          d.y = -420;
          team.push(d);
        }
        const xs = lanes(g);
        const order = shuffle([...team]);
        order.forEach((o, i) => {
          o.laneX = xs[i];
          o.x = xs[i];
          o.y = -420;
          // smaller and lower than the King's usual hover, so three whole shoes fit side by side
          size(g, o, SHUFFLE_SIZE, 0);
          o.hoverY = HOVER_Y + 130;
        });
        // feet already diving under the three shoes back off (the lanes are the shoes' now)
        for (const o of g.feet) {
          if (!o.alive || o.isBossLike || (o.state !== 'descend' && o.state !== 'stomp')) continue;
          if (xs.some((x) => Math.abs(o.x - x) < f.shape.halfWidth * f.scale + 40)) {
            o.setState('lift');
            o.vy = -650;
          }
        }
        ckBeat(g, { beat: 'shuffled', f });
        trio = team;
        // they drop back in a random order, so the first one down tells you nothing
        shuffle([...order]).forEach((o, k) => {
          g.clock.after(250 + k * 330, () => {
            if (!o.alive) return;
            o.puppet = false;
            assign(g);
            o.setState('enter');
            ckBeat(g, { beat: 'drop', o, k });
            if (o === f) {
              f.shielded = false;
              shuffling = false;
            }
          });
        });
      })
      .go();
  };
  /** The shuffle is solved (the real King smacked, or every decoy popped): the decoys that are left vanish in a
   * puff, the King is free to roam again at full size, and the next shuffle is 10 s away. */
  const solved = (f: Foot, g: G) => {
    for (const o of trio) {
      if (o === f || !o.alive) continue;
      ckBeat(g, { beat: 'poof', o });
      o.die();
    }
    f.laneX = null;
    f.hoverY = null;
    size(g, f, 1);
    ckBeat(g, { beat: 'solved', f });
    trio = [];
    decoys.t = decoys.every;
  };
  return {
    names: ['HONK', 'DECOY SHOES', 'CREAM PIE'],
    info: ['Winds up a horn blast that stuns your peel · smack it twice to stop it', 'Leaps away and drops back with two decoys in random lanes · smack the real one and the decoys vanish (decoys pop in one hit) · he does it again 10 s later', 'Throws big cream pies that cover the screen · smack the pie in flight, or wipe the splat'],
    cards: [
      {
        what: 'He winds up a big horn blast',
        hit: 'Smack him twice before he honks',
        miss: 'HONK! Your peel is stunned for a second',
        show: [{ key: '@boss', label: 'Honking King', hits: 2, tint: 0xffb0a0 }],
      },
      {
        what: 'He leaps away and drops back with two decoy shoes',
        hit: 'Smack the real King and the decoys vanish (decoys pop in one hit)',
        miss: 'The decoys stomp just like the real thing, and he does it again 10 s after you find him',
        show: [{ key: '@boss', label: 'Which is real?' }],
      },
      {
        what: 'He lobs big cream pies at the screen',
        hit: 'Smack the pie in flight, or wipe the splat',
        miss: 'The splat covers the table for up to 9 seconds',
        show: [
          { key: 'p_pie2', label: 'Cream pie', hits: 1 },
          { key: 'p_creamsplat', label: 'Splat', hits: 2 },
        ],
      },
    ],
    onSmacked: (f, g) => {
      hitWindup(g, f, 1);
      // found him: the decoys give up
      if (trio.length > 1 && !shuffling && !f.brain.decoy && trio.includes(f)) {
        ckBeat(g, { beat: 'found', f });
        solved(f, g);
      }
      return false;
    },
    update: (f, dt, g) => {
      // the shuffle holds while the King is off screen
      if (shuffling) return;
      if (f.phase === 1 && honk.tick(dt) && !f.brain.windup) {
        ckBeat(g, { beat: 'honkWind' });
        windup(g, f, 1.3, 'HONK…', 2, () => {
          if (f.y < 100 || shuffling) return; // phase 2 began mid wind-up and he's leapt away
          ckBeat(g, { beat: 'honk', f });
          g.peel.stun(1, 'HONKED!');
        });
      }
      trio = trio.filter((o) => o.alive);
      // all decoys popped: the shuffle is solved
      if (trio.length && !trio.some((o) => o !== f)) solved(f, g);
      // each shoe keeps to its own lane, aiming at the pizza under it
      if (trio.length) assign(g);
      // the next shuffle counts down only once this one is solved; it waits for the King to be hovering, never
      // yanking him out of a stomp
      if (f.phase >= 2 && !trio.length) decoys.t -= dt;
      if (f.phase >= 2 && decoys.t <= 0 && f.state === 'hover') {
        decoys.t = decoys.every;
        shuffle3(f, g);
      }
      if (f.phase >= 3 && pie.tick(dt)) {
        const x = 340 + rng.play() * 1240;
        const y = 300 + rng.play() * 300;
        // it leaves from his toe, in view even while he hovers high
        // (where it is: state the smack reads, flown on the clock; the picture follows it)
        const pp: Pie = { at: { x: f.x, y: Math.max(f.cy, 240) }, to: { x, y } };
        const at = pp.at;
        let blocked = false;
        // a slow lob that grows as it comes at the screen: there's time to smack it out of the air
        g.clock.tween({
          targets: at,
          x,
          y,
          duration: 1150,
          ease: 'Quad.In',
          onComplete: () => {
            if (blocked) return;
            blocked = true;
            ckBeat(g, { beat: 'pieGone', pie: pp });
            if (!f.alive || !g.inWave()) return;
            ckBeat(g, { beat: 'pieSplat' });
            bigSplat(g, x, y, 2);
          },
        });
        ckBeat(g, { beat: 'pie', f, pie: pp });
        g.addClickable({
          get x() {
            return at.x;
          },
          get y() {
            return at.y;
          },
          r: 150,
          priority: 2,
          alive: () => !blocked,
          hit: () => {
            if (blocked) return;
            blocked = true;
            ckBeat(g, { beat: 'pieBlocked', pie: pp });
          },
        });
      }
    },
  };
};

export const ACT1A: Record<string, () => Brain<G>> = { headwaiter, bigfoot, sweep, ironheel, sandcastle, clownking };
