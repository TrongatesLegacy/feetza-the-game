// Wave events, as rules: about one wave in four a flyer crosses the screen or a chest lands on the table; rarely a
// hero streaks across the sky (a sighting); in Tartarus, Charybdis opens at the back of the table; and on night stages
// the Signal may light the clouds. Dealing with one pays out, but every smack spent on it is a smack not spent on
// feet. Where each is, its smacks and its rewards are state here, on the game clock and the gameplay stream; the
// pictures are the view's (src/game/events.ts), told through
// `EventsLook` (GameLook.events).

import { W } from '../config';
import { ChargeFrom } from '../effects';
import { usesMeter } from '../game/abilities';
import { bumpGoal, openSecrets, openSightings, type SightingId } from '../game/heroGoals';
import { slamMode } from '../game/slamMode';
import type { Stats } from '../data/upgrades';
import { persist, save } from '../systems/save';
import { FOOT_BY_ID } from '../data/feet';
import { backdropFor } from '../game/Run';
import { EVENT_CRUST_CAP } from './combat';
import type { FootState } from './foot';
import type { Game } from './game';
import { NIGHT } from './heroMoves';
import type { PizzaState } from './pizza';
import { pick, rng } from './rng';
import { eventName, type EventId } from './waveEvents';

export type FlyerId = 'balloon' | 'drone' | 'moth' | 'seagull';

/** The flyers: their smacks, seconds across and height. */
const FLYER: Record<FlyerId, { hits: number; sec: number; y: number }> = {
  balloon: { hits: 1, sec: 9, y: 170 },
  drone: { hits: 3, sec: 4.2, y: 210 },
  moth: { hits: 2, sec: 6, y: 260 },
  seagull: { hits: 2, sec: 3.6, y: 140 },
};

/** A hero sighting's flight: its height and its bob and weave on the way across (its looks: src/game/events.ts). */
export const SIGHTING_PATH: Record<SightingId, { y: number; path: (k: number) => number }> = {
  bird: { y: 130, path: (k) => Math.sin(k * 6) * 14 },
  comet: { y: 110, path: (k) => -k * 30 },
  visor: { y: 150, path: () => 0 },
  cassette: { y: 140, path: (k) => Math.sin(k * 9) * 18 },
  kid: { y: 130, path: (k) => Math.sin(k * 14) * 10 },
  saucer: { y: 150, path: (k) => Math.sin(k * 5) * 22 },
  tophat: { y: 140, path: (k) => Math.sin(k * 7) * 26 },
  squirrels: { y: 170, path: (k) => -Math.abs(Math.sin(k * 30)) * 16 },
};

/** Charybdis: where its eye is, its size, how long it stays and the smacks that close it. */
export const CHARYBDIS = { x: W / 2, y: 690, rx: 250, ry: 105, sec: 9, hits: 5 };

/** A flyer or a hero sighting crossing the screen. */
export interface Flyer {
  id: FlyerId | 'sighting';
  /** A sighting: which hero. */
  hero?: SightingId;
  /** Where it is (the smack reads it; the picture follows it). */
  at: { x: number; y: number };
  x0: number;
  x1: number;
  /** Left to right. */
  ltr: boolean;
  hits: number;
  need: number;
  done: boolean;
}

/** A chest (or a mimic) on the table. */
export interface Chest {
  x: number;
  y: number;
  mimic: boolean;
  hits: number;
  need: number;
  done: boolean;
}

/** Charybdis open at the back of the table. */
export interface Whirlpool {
  hits: number;
  done: boolean;
  /** Seconds open. */
  t: number;
}

/** The Signal in the night sky: where it is and how strongly it shows (it fades and drifts on the game clock). */
export interface Signal {
  at: { x: number; y: number; alpha: number };
  done: boolean;
}

/** The events' pictures and sounds. None changes state. */
export interface EventsLook<F extends FootState> {
  /** A flyer (or a sighting) appears at its start. */
  flyerIn(fl: Flyer): void;
  /** It moved along its flight (`k`: how far across, 0…1). */
  flyerAt(fl: Flyer, k: number): void;
  /** A smack landed on it. */
  flyerHit(fl: Flyer): void;
  /** It's gone: caught (or popped), or flown off uncaught. Its flight runs on to its end all the same (flyerAt). */
  flyerGone(fl: Flyer, caught: boolean): void;
  /** Its flight has ended. */
  flyerOver(fl: Flyer): void;
  chestIn(c: Chest): void;
  chestHit(c: Chest): void;
  /** It opened (`how`: a mimic beaten in time, a chest opened, a mimic revealed, or it went: missed or the wave ended). */
  chestGone(c: Chest, how: 'beaten' | 'opened' | 'mimic' | 'missed' | 'slunk'): void;
  charybdisIn(w: Whirlpool): void;
  /** A step of its pull (before the feet drift: they lean into it). */
  charybdisTick(w: Whirlpool, dt: number, pull: number, feet: readonly F[]): void;
  charybdisHit(w: Whirlpool): void;
  charybdisGone(w: Whirlpool, feet: readonly F[]): void;
  /** The Signal shows; it faded or drifted (`at`); it was found; it faded out unfound. */
  signalIn(s: Signal): void;
  signalAt(s: Signal): void;
  signalFound(s: Signal): void;
  signalGone(s: Signal): void;
  /** A new run: whatever was showing has gone with the last one. */
  reset(): void;
}

/** How long the Signal shows, fades included (ms on the game clock). */
const SIGNAL_MS = 6000;

export class WaveEvents<F extends FootState, P extends PizzaState> {
  constructor(private g: Game<F, P>) {}

  /** A new run (the game clock is cleared with it: the last run's events have gone). */
  reset(): void {
    this.look.reset();
  }

  private get look(): EventsLook<F> {
    return this.g.look.events;
  }

  // ——— the rewards ———

  /** Tips from an event (the heat's and the event toppings' share). */
  private tips(est: Stats, n: number, x: number, y: number): void {
    const g = this.g;
    g.giveTips(Math.round(n * g.run.heatStats.heatTips * (1 + est.eventTips)), x, y);
  }

  /** Some pizza on the table is missing slices (slice rewards only come when one is). */
  private hurt(): boolean {
    return this.g.alivePizzas().some((p) => p.slices < p.maxSlices);
  }

  private heal(n: number): void {
    const ps = [...this.g.alivePizzas()].sort((a, b) => a.slices / a.maxSlices - b.slices / b.maxSlices);
    if (ps[0]) this.g.healPizza(ps[0], n);
  }

  private slam(frac: number): void {
    const g = this.g;
    if (g.peelBus.charge(ChargeFrom.Event, frac)) return;
    if (g.ability && !usesMeter(g.ability)) g.giveTips(15, W / 2, 300);
    else g.run.super = Math.min(1, g.run.super + frac);
  }

  /** Golden Crusts, capped per run: how many were granted. */
  private crust(n: number, x: number, y: number): number {
    const g = this.g;
    const cap = Math.round(EVENT_CRUST_CAP * g.run.heatStats.heatCrusts);
    const got = Math.max(0, Math.min(n, cap - g.run.eventCrusts));
    g.run.eventCrusts += got;
    g.run.bank(got);
    persist();
    if (got) g.look.crusts(got * 3, x, y);
    return got;
  }

  /** Missed: Second Look brings it back; hero goals count missed flyers. */
  private missed(ev: EventId): void {
    this.g.kit.eventMissed(ev);
    this.g.tracker.emit('eventMissed', { id: ev });
  }

  /** Dealt with (popped, caught, opened, a mimic beaten in time): the goals, achievements and the rare drops. */
  private done(est: Stats, ev: EventId, x: number, y: number): void {
    const g = this.g;
    g.tracker.emit('eventDone', { id: ev });
    save.eventsDone[ev] = (save.eventsDone[ev] ?? 0) + 1;
    g.rollDrop(ev, x, y);
    // Bird Feeder: a golden seagull brings an extra crust (outside the event cap)
    const feeder = est.seagullCrust;
    if (ev === 'seagull' && feeder > 0) {
      g.run.bank(feeder);
      g.look.quip(x, y - 200, `BIRD FEEDER: +${feeder} CRUST`, '#ffd23f', 34);
    }
    persist();
  }

  private firstSighting(ev: EventId): void {
    if (save.seenEvents.includes(ev)) return;
    save.seenEvents.push(ev);
    persist();
    this.g.look.toast(null, 'NEW EVENT', `${eventName(ev)}: smack it if you can spare the time`);
    this.g.flow.introCard('events');
  }

  // ——— the events ———

  /** Start an event; it runs itself (flight path, smacks, rewards) until it leaves or pays out. */
  start(id: EventId): void {
    // (the event toppings as the event starts: its rewards keep them)
    const est = this.g.run.stats;
    this.firstSighting(id);
    if (id === 'sighting') return this.sighting(est);
    if (id === 'chest' || id === 'mimic') return this.chest(est, id === 'mimic');
    if (id === 'charybdis') return this.charybdis(est);
    this.flyer(est, id as FlyerId);
  }

  private flyer(est: Stats, id: FlyerId): void {
    const g = this.g;
    const cfg = FLYER[id];
    const ltr = rng.play() < 0.5;
    const x0 = ltr ? -150 : W + 150;
    const x1 = ltr ? W + 150 : -150;
    const fl: Flyer = { id, at: { x: x0, y: cfg.y }, x0, x1, ltr, hits: 0, need: cfg.hits, done: false };
    this.look.flyerIn(fl);
    const st = { t: 0 };
    g.clock.tween({
      targets: st,
      t: 1,
      duration: (cfg.sec + est.flyerSec) * 1000,
      onUpdate: () => {
        const k = st.t;
        fl.at.x = x0 + (x1 - x0) * k;
        const wob = id === 'moth' ? Math.sin(k * 40) * 60 : id === 'balloon' ? Math.sin(k * 8) * 20 : Math.sin(k * 14) * 12;
        fl.at.y = cfg.y + wob;
        this.look.flyerAt(fl, k);
      },
      onComplete: () => {
        if (!fl.done) {
          fl.done = true;
          this.missed(id);
          this.look.flyerGone(fl, false);
        }
        this.look.flyerOver(fl);
      },
    });
    g.addClickable({
      get x() {
        return fl.at.x;
      },
      get y() {
        return fl.at.y;
      },
      r: 90,
      event: true,
      alive: () => !fl.done,
      hit: () => {
        if (fl.done) return;
        fl.hits++;
        this.look.flyerHit(fl);
        if (fl.hits < fl.need) {
          g.look.quip(fl.at.x, fl.at.y - 80, `${fl.hits}/${fl.need}`, '#ffffff', 32);
          return;
        }
        fl.done = true;
        const { x, y } = fl.at;
        this.done(est, id, x, y);
        if (id === 'balloon') {
          g.look.sfx('sfx_pop');
          this.tips(est, 10 + Math.floor(rng.play() * 16), x, y);
        } else if (id === 'drone') {
          // a slice only when some pizza is missing one (it can be healed back up while the drone flies)
          if (this.hurt()) {
            this.heal(1);
            g.look.quip(x, y - 80, 'DELIVERY: +1 SLICE', '#7dff9a', 40);
          } else {
            this.tips(est, 15, x, y);
            g.look.quip(x, y - 80, 'DELIVERY: +15 TIPS', '#ffd23f', 40);
          }
        } else if (id === 'moth') {
          this.slam(0.5);
          const m = slamMode();
          const label = m.kind !== 'passive' ? `+50% ${m.name.toUpperCase()}` : m.trigger === 'every' ? `${m.name.toUpperCase()} SOONER` : '+15 TIPS';
          g.look.quip(x, y - 80, label, '#ffd23f', 40);
        } else if (id === 'seagull') {
          const got = this.crust(1, x, y);
          g.look.quip(x, y - 80, got ? '+1 GOLDEN CRUST' : 'CRUST CAP REACHED', '#ffd23f', 40);
        }
        g.look.fx.party(x, y, 30);
        this.look.flyerGone(fl, true);
      },
    });
  }

  private chest(est: Stats, mimic: boolean): void {
    const g = this.g;
    // lands on the table edge between two pizzas
    const ps = [...g.pizzas].sort((p, q) => p.x - q.x);
    let x = W / 2;
    if (ps.length >= 2) {
      const i = Math.floor(rng.play() * (ps.length - 1));
      x = (ps[i].x + ps[i + 1].x) / 2;
    }
    const c: Chest = { x, y: 640, mimic, hits: 0, need: Math.max(2, 6 + Math.floor(rng.play() * 5) - est.chestLess), done: false };
    this.look.chestIn(c);
    const y = c.y;
    g.addClickable({
      x,
      y,
      r: 110,
      event: true,
      alive: () => !c.done,
      hit: () => {
        if (c.done) return;
        c.hits++;
        this.look.chestHit(c);
        if (mimic && c.hits >= Math.ceil(c.need / 2)) {
          // beaten before it opened: double tips
          c.done = true;
          this.look.chestGone(c, 'beaten');
          g.look.quip(x, y - 140, 'MIMIC! Beaten in time', '#ffd23f', 40);
          this.done(est, 'mimic', x, y);
          this.tips(est, 40 + Math.floor(rng.play() * 30), x, y);
          return;
        }
        if (c.hits < c.need) return;
        c.done = true;
        this.look.chestGone(c, 'opened');
        this.done(est, 'chest', x, y);
        g.look.fx.party(x, y - 40, 50);
        const roll = rng.play();
        if (roll < 0.45) this.tips(est, 25 + Math.floor(rng.play() * 30), x, y);
        else if (roll < 0.7) g.shop.freeConsumable();
        // slices only when some pizza is missing them; otherwise that share of the loot is tips
        else if (roll < 0.93 && !this.hurt()) this.tips(est, 25 + Math.floor(rng.play() * 30), x, y);
        else if (roll < 0.93) {
          this.heal(2);
          g.look.quip(x, y - 140, '+2 SLICES', '#7dff9a', 44);
        } else {
          const got = this.crust(1, x, y);
          g.look.quip(x, y - 140, got ? '+1 GOLDEN CRUST' : 'TIPS INSTEAD', '#ffd23f', 44);
          if (!got) this.tips(est, 30, x, y);
        }
      },
    });
    if (mimic) {
      g.clock.after(7000, () => {
        if (c.done) return;
        c.done = true;
        if (!g.inWave()) {
          // the wave ended first: it slinks away rather than chasing you into the shop
          this.look.chestGone(c, 'slunk');
          return;
        }
        this.look.chestGone(c, 'mimic');
        g.look.quip(x, y - 140, 'IT WAS A MIMIC!', '#ff4d3d', 46);
        g.look.sfx('sfx_warning');
        this.spawnMimic(x);
      });
    } else {
      g.clock.after(14000, () => {
        if (c.done) return;
        c.done = true;
        this.missed('chest');
        this.look.chestGone(c, 'missed');
      });
    }
  }

  private spawnMimic(x: number): void {
    const g = this.g;
    const t = g.lanes.pickTarget(null);
    if (!FOOT_BY_ID.mimic) return;
    const m = g.waves.spawnFoot(FOOT_BY_ID.mimic, t, false, x);
    m.y = 500;
    m.setState('hover');
  }

  /** A hero streaks across the top of the screen: two smacks catch it (Stats.sightingHits can change that). Heroes
   *  still to unlock first; once they're all caught, any of them. */
  private sighting(est: Stats): void {
    const g = this.g;
    const open = openSightings();
    const hero = pick(open.length ? open : (Object.keys(SIGHTING_PATH) as SightingId[]));
    const fp = SIGHTING_PATH[hero];
    const ltr = rng.play() < 0.5;
    const x0 = ltr ? -200 : W + 200;
    const x1 = ltr ? W + 200 : -200;
    // Hero Hotline: fewer smacks to catch one
    const fl: Flyer = { id: 'sighting', hero, at: { x: x0, y: fp.y }, x0, x1, ltr, hits: 0, need: Math.max(1, est.sightingHits || 2), done: false };
    this.look.flyerIn(fl);
    const st = { t: 0 };
    g.clock.tween({
      targets: st,
      t: 1,
      duration: 3500,
      onUpdate: () => {
        const k = st.t;
        fl.at.x = x0 + (x1 - x0) * k;
        fl.at.y = fp.y + fp.path(k);
        this.look.flyerAt(fl, k);
      },
      onComplete: () => {
        if (!fl.done) {
          fl.done = true;
          this.missed('sighting');
          this.look.flyerGone(fl, false);
        }
        this.look.flyerOver(fl);
      },
    });
    g.addClickable({
      get x() {
        return fl.at.x;
      },
      get y() {
        return fl.at.y;
      },
      r: hero === 'squirrels' ? 150 : 100,
      priority: 1,
      alive: () => !fl.done,
      hit: () => {
        if (fl.done) return;
        fl.hits++;
        this.look.flyerHit(fl);
        if (fl.hits < fl.need) {
          g.look.quip(fl.at.x, fl.at.y + 80, `${fl.hits}/${fl.need}`, '#ffffff', 32);
          return;
        }
        fl.done = true;
        const { x, y } = fl.at;
        bumpGoal(`sighting:${hero}`);
        g.look.sfx('sfx_hero_catch');
        g.look.quip(x, y + 90, 'CAUGHT!', '#ffd23f', 50);
        g.look.fx.party(x, y, 40);
        this.tips(est, 25, x, y);
        this.done(est, 'sighting', x, y);
        this.look.flyerGone(fl, true);
      },
    });
  }

  /** Charybdis (Act 9 rolls it in place of some of the place's events: src/core/acts/act9.ts): a whirlpool opens at
   *  the back of the table and drags every foot (and your peel) towards it. Smack its maw 5 times to collapse it: it
   *  swallows the feet near it and spits out tips. Leave it and it sinks with a slice from the nearest pizza. */
  private charybdis(est: Stats): void {
    const g = this.g;
    const CH = CHARYBDIS;
    const w: Whirlpool = { hits: 0, done: false, t: 0 };
    this.look.charybdisIn(w);
    const ticker = g.clock.timer({
      delay: 16,
      loop: true,
      callback: () => {
        if (w.done) return;
        const dt = 0.016;
        w.t += dt;
        // the pull: feet drift towards the eye; the peel is dragged too
        const pull = Math.min(1, w.t / 1.2);
        this.look.charybdisTick(w, dt, pull, g.feet);
        for (const f of g.feet) {
          if (!f.alive || f.isBossLike || f.y < 0) continue;
          f.x += (CH.x - f.x) * dt * 0.9 * pull;
        }
        const ptr = g.peel.pointer;
        const px = CH.x - ptr.x;
        const py = CH.y - 120 - ptr.y;
        const d = Math.hypot(px, py);
        if (d > 40) {
          ptr.x += (px / d) * 95 * dt * pull;
          ptr.y += (py / d) * 60 * dt * pull;
        }
        if (w.t >= CH.sec || !g.inWave()) finish(false);
      },
    });
    const finish = (closed: boolean) => {
      if (w.done) return;
      w.done = true;
      ticker.remove();
      this.look.charybdisGone(w, g.feet);
      if (closed) {
        // it swallows the feet near it on the way down and spits out tips
        const dmg = g.run.stats.damage * 4;
        for (const f of g.feet) if (f.alive && f.hittable && !f.isBossLike && Math.abs(f.x - CH.x) < 460) g.combat.damageFoot(f, dmg);
        g.look.quip(CH.x, CH.y - 200, 'SWALLOWED!', '#8fe8ff', 52);
        g.look.fx.party(CH.x, CH.y - 40, 40);
        this.done(est, 'charybdis', CH.x, CH.y);
        this.tips(est, 20 + Math.floor(rng.play() * 15), CH.x, CH.y);
        return;
      }
      if (!g.inWave()) return;
      // left alone, it sinks with a slice from the pizza nearest the eye
      const p = [...g.alivePizzas()].sort((q, r) => Math.abs(q.x - CH.x) - Math.abs(r.x - CH.x))[0];
      if (p) g.combat.hitPizza(p, 1, 'GULPED!', '#8fe8ff');
    };
    g.addClickable({
      x: CH.x,
      y: CH.y,
      r: CH.rx,
      priority: 1,
      contains: (x, y) => ((x - CH.x) / CH.rx) ** 2 + ((y - CH.y) / CH.ry) ** 2 <= 1,
      alive: () => !w.done,
      hit: () => {
        if (w.done) return;
        w.hits++;
        this.look.charybdisHit(w);
        if (w.hits < CH.hits) {
          g.look.quip(CH.x, CH.y - 150, `${w.hits}/${CH.hits}`, '#ffffff', 34);
          return;
        }
        finish(true);
      },
    });
  }

  /** The Signal: on night stages, sometimes, a winged shape lights up the clouds; smacking it counts towards Batpeel.
   *  Returns true if it showed. */
  signal(n: number): boolean {
    const g = this.g;
    const backdrop = backdropFor(n);
    const roll = rng.play();
    if (!backdrop || !NIGHT.has(backdrop) || !openSecrets().includes('signal') || roll > 0.25) return false;
    const x = 260 + rng.play() * (W - 520);
    const y = 110 + rng.play() * 60;
    const s: Signal = { at: { x, y, alpha: 0 }, done: false };
    this.look.signalIn(s);
    // it fades in (0.9 s), shows (4.2 s), fades out (0.9 s), drifting 40 px right all the while
    const st = { t: 0 };
    g.clock.tween({
      targets: st,
      t: 1,
      duration: SIGNAL_MS,
      onUpdate: () => {
        const ms = st.t * SIGNAL_MS;
        s.at.x = x + 40 * st.t;
        s.at.alpha = ms < 900 ? (0.75 * ms) / 900 : ms < SIGNAL_MS - 900 ? 0.75 : (0.75 * (SIGNAL_MS - ms)) / 900;
        if (!s.done) this.look.signalAt(s);
      },
      onComplete: () => {
        if (!s.done) this.look.signalGone(s);
      },
    });
    g.addClickable({
      get x() {
        return s.at.x;
      },
      get y() {
        return s.at.y;
      },
      r: 90,
      alive: () => !s.done && s.at.alpha > 0.2,
      hit: () => {
        if (s.done) return;
        s.done = true;
        bumpGoal('secret:signal');
        g.earnPeels();
        this.look.signalFound(s);
      },
    });
    return true;
  }
}
