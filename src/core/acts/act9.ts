// Act 9 · Greek myths (waves 81–90): what the myth feet do beyond their traits, Tartarus's Charybdis roll and the
// Greek god peels' home-ground bonus (the rules, with the `Game` as their arena). The feet's stats live in
// src/content/feet/act9.ts and the fights in src/core/bosses/act9.ts; the looks are src/game/view/acts/act9.ts, told
// through the 'act9feet' beats; the whirlpool itself is a wave event (src/core/events.ts).
//
// As it always was: the satyr's hops and the Charybdis roll are drawn on the page's Math.random (rng.page: not the
// gameplay stream).

import { W } from '../../config';
import { rng } from '../rng';
import type { LocationId } from '../../art/backdrops';
import { placeStats } from '../../data/placeEffects';
import type { ActionData } from '../../effects/actions';
import type { Mult } from '../../effects/units';
import { abilityFor, type Ability } from '../../game/abilities';
import { isBossWave, isMiniWave, locationFor } from '../../game/Run';
import type { FightGame } from '../bosses/beats';
import type { CoreActFx, CoreFootFx } from '../content';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import { peelPantheon } from '../../data/peelDefs';

/** A harpy's snatch: the slice it's after (its pizza's slices as it dived), and its flight away with it. */
export interface Snatch<P = PizzaState> {
  p: P;
  before: number;
  t: number;
  dir: number;
}

/** A dropped slice flying home (where it is, its spin). */
export interface HomeSlice {
  x: number;
  y: number;
  angle: number;
}

export type Act9FeetBeat<F = FootState, P = PizzaState> =
  | { beat: 'crouch'; f: F }
  | { beat: 'hop'; f: F }
  | { beat: 'eye'; f: F }
  | { beat: 'eyeGlow'; f: F; now: number }
  | { beat: 'blinded'; f: F }
  | { beat: 'inTheEye'; f: F }
  | { beat: 'screech'; f: F }
  | { beat: 'snatched'; f: F }
  | { beat: 'flapping'; f: F; s: Snatch<P> }
  | { beat: 'dropped'; f: F }
  | { beat: 'sliceOff'; sl: HomeSlice }
  | { beat: 'sliceAt'; sl: HomeSlice }
  | { beat: 'sliceHome'; sl: HomeSlice }
  | { beat: 'sliceSaved'; p: P }
  | { beat: 'singing'; f: F; dt: number }
  | { beat: 'song' }
  | { beat: 'titanRises'; f: F }
  | { beat: 'titanLands'; f: F }
  | { beat: 'hiss' };

const beat = (g: FightGame, e: Act9FeetBeat) => g.look.boss('act9feet', e);

// ——— Satyr Hooves: bound from lane to lane while they wait, as well as the trait's mid-dive hop ———

function satyrTick(g: FightGame, f: FootState, dt: number): void {
  if (f.state !== 'hover' || f.held || f.pinned || f.stunT > 0) {
    f.brain.hopT = 1.2 + rng.page() * 0.8;
    return;
  }
  const t = Number(f.brain.hopT ?? 1.5) - dt;
  f.brain.hopT = t;
  // tell: it crouches on its hocks and the pipe toots
  if (t < 0.35 && !f.brain.crouched) {
    f.brain.crouched = true;
    beat(g, { beat: 'crouch', f });
  }
  if (t > 0) return;
  f.brain.crouched = false;
  f.brain.hopT = 1.6 + rng.page() * 1;
  // only once it has had a moment over its pizza, and only into a free lane
  if (f.stateT < 0.5) return;
  const to = f.relaneNow();
  if (!to) return;
  f.y -= 130;
  f.stateT = Math.min(f.stateT, f.hoverTime * 0.5);
  beat(g, { beat: 'hop', f });
}

// ——— Cyclops Sandals: one big eye on the toe cap ———

/** The eye, as fractions of the foot's height above its sole (art: src/content/art/act9.ts). */
export const CYCLOPS_EYE = { y: 0.66, top: 0.84, bottom: 0.46, half: 0.62 };

function cyclopsSmack(g: FightGame, f: FootState, x: number, y: number, dealt: number): void {
  const h = f.shape.footHeight * f.scale;
  const half = f.shape.halfWidth * f.scale * CYCLOPS_EYE.half;
  const top = f.y - h * CYCLOPS_EYE.top;
  const bottom = f.y - h * CYCLOPS_EYE.bottom;
  if (y < top || y > bottom || Math.abs(x - f.x) > half) return;
  // a poke in the eye hurts twice as much
  if (f.alive && dealt > 0) g.combat.damageFoot(f, dealt);
  if (!f.brain.blind) {
    f.brain.blind = true;
    // its next stomp misses (the projectiles' blind list does the missing)
    g.throws.blindFoot(f, 60);
    f.stun(1.2);
    beat(g, { beat: 'blinded', f });
  } else beat(g, { beat: 'inTheEye', f });
}

// ——— Harpy Talons: snatch a slice and fly off with it ———

const snatches = new WeakMap<FootState, Snatch>();

function harpyTick(g: FightGame, f: FootState, dt: number): void {
  const s = snatches.get(f);
  // the wings beat harder (and it screeches) as it dives
  if (f.state === 'descend' && !f.brain.screeched) {
    f.brain.screeched = true;
    beat(g, { beat: 'screech', f });
  }
  if (f.state === 'hover') f.brain.screeched = false;
  // as it dives it eyes up the slices on its pizza
  if (!s && f.state === 'descend' && f.target && !f.target.dead) snatches.set(f, { p: f.target, before: f.target.slices, t: -1, dir: f.x < W / 2 ? -1 : 1 });
  if (!s) return;
  if (s.t < 0) {
    if (f.state === 'descend' || f.state === 'enter') return;
    // back up without a slice (the stomp was blocked, or it was knocked away): nothing to carry off
    if (f.state !== 'stomp' || s.p.slices >= s.before) {
      if (f.state !== 'stomp') snatches.delete(f);
      return;
    }
    s.t = 0;
    f.puppet = true;
    beat(g, { beat: 'snatched', f });
  }
  // it flaps up and away with the slice in its talons
  s.t += dt;
  f.x += s.dir * 260 * dt * Math.min(1, s.t);
  f.y -= 230 * dt;
  beat(g, { beat: 'flapping', f, s });
  if (s.t > 2.6 || f.y < -120 || f.x < -150 || f.x > W + 150) {
    snatches.delete(f);
    f.escape();
  }
}

function harpySmack(g: FightGame, f: FootState): void {
  const s = snatches.get(f);
  if (!s || s.t < 0) return;
  snatches.delete(f);
  f.puppet = false;
  beat(g, { beat: 'dropped', f });
  // it drops the slice, which flies home to its pizza (or the weakest one, if that pizza is gone)
  const home = !s.p.dead ? s.p : [...g.alivePizzas()].sort((p, q) => p.slices / p.maxSlices - q.slices / q.maxSlices)[0];
  if (!home) return;
  const sl: HomeSlice = { x: f.x, y: f.y + 30, angle: 0 };
  beat(g, { beat: 'sliceOff', sl });
  g.clock.tween({
    targets: sl,
    x: home.x,
    y: home.surfaceY - 20,
    angle: 360,
    duration: 520,
    ease: 'Quad.In',
    onUpdate: () => beat(g, { beat: 'sliceAt', sl }),
    onComplete: () => {
      beat(g, { beat: 'sliceHome', sl });
      if (home.dead) return;
      home.heal(1);
      beat(g, { beat: 'sliceSaved', p: home });
    },
  });
}

// ——— Siren Slippers: the song pulls the peel (the magnet trait); notes drift off them as they sing ———

function sirenTick(g: FightGame, f: FootState, dt: number): void {
  if (f.state !== 'hover' && f.state !== 'descend') return;
  if (f.y < 120) return;
  beat(g, { beat: 'singing', f, dt });
  if (!f.brain.sang) {
    f.brain.sang = true;
    beat(g, { beat: 'song' });
  }
}

// ——— Titan Toes: the ground shakes when it rises and when it lands ———

const lastState = new WeakMap<FootState, string>();

function titanTick(g: FightGame, f: FootState): void {
  const st = f.state;
  if (st === lastState.get(f)) return;
  lastState.set(f, st);
  if (st === 'descend') beat(g, { beat: 'titanRises', f });
  else if (st === 'stomp') beat(g, { beat: 'titanLands', f });
}

export const footFx: Record<string, CoreFootFx> = {
  satyr: { tick: satyrTick },
  cyclops: {
    spawn: (g, f) => beat(g, { beat: 'eye', f }),
    tick: (g, f) => {
      // the blind list was used up: the stomp missed and the eye opens again
      if (f.brain.blind && !g.throws.blinded(f)) f.brain.blind = false;
      beat(g, { beat: 'eyeGlow', f, now: g.clock.now });
    },
  },
  harpy: { tick: harpyTick, kill: (_g, f) => void snatches.delete(f) },
  siren: { tick: sirenTick },
  titantoes: { tick: titanTick },
  gorgonsnake: { spawn: (g) => beat(g, { beat: 'hiss' }) },
};

// ——— The act's rules: Charybdis in Tartarus, and the Greek gods' home ground ———

/** The ability the equipped peel had before the home-ground bonus (put back when the act ends), and the
 * boosted copy the game holds while it's on. */
let homeBase: Ability | null = null;
let homeLive: Ability | null = null;

/** Work the home-ground bonus out again for wave n: a new stage (an Endless+ deal can move the act off
 * Greek ground), a Peel Roulette swap, or Shape-Shift starting or ending. */
function applyHome(g: FightGame, n: number): void {
  // the game still holds our boosted copy: start from its base; anything else is a new ability
  const base = homeLive && g.ability === homeLive ? homeBase : g.ability;
  const was = g.ability;
  homeBase = homeLive = null;
  // only the god's own ability: a borrowed one (Shape-Shift) is another peel's
  if (base && base === abilityFor(g.peelId)) {
    const acts = homeGroundActs(base.acts, peelPantheon(g.peelId) === 'greek', locationFor(n));
    if (acts !== base.acts) {
      homeBase = base;
      homeLive = { ...base, acts };
    }
  }
  g.ability = homeLive ?? base;
  if (g.ability !== was) g.build.recompute();
}

export const actFx: Record<number, CoreActFx> = {
  9: {
    enter: (g, n) => {
      // Charybdis: in Tartarus, 40% of the wave events are the whirlpool (the place's effects: src/data/placeEffects.ts)
      const charybdis = placeStats(locationFor(n)).charybdis;
      if (charybdis > 0 && g.waveEvent && !g.eventStarted && !isBossWave(n) && !isMiniWave(n) && rng.page() < charybdis) g.waveEvent = 'charybdis';
      // home ground: a Greek god peel's ability is 10% stronger in the Labyrinth and Tartarus
      applyHome(g, n);
    },
    abilityChanged: (g) => applyHome(g, g.run.wave),
    hit: (g, f, x, y, dealt, _crit, source) => {
      if (source !== 'smack') return;
      if (f.type.id === 'cyclops') cyclopsSmack(g, f, x, y, dealt);
      if (f.type.id === 'harpy') harpySmack(g, f);
    },
    leave: (g) => {
      if (homeLive && g.ability === homeLive) g.ability = homeBase;
      homeBase = homeLive = null;
    },
  },
};

// ——— Home ground: Greek god peels get +10% in this act ———

// (Act 9's home-ground places and bonus are their effects: Stat.HomeGround in src/data/placeEffects.ts)

/** The peel ability's effects with the home-ground bonus applied: +10% to every damage, burn, chain, throw,
 * heal and shield number of its own actions, when a Greek god peel (`greek`: the peel's pantheon) fights in the
 * Labyrinth or Tartarus (a god's always-on stats are its passive part's, which the bonus never touched). */
export function homeGroundActs(fx: ActionData[], greek: boolean, loc: LocationId): ActionData[] {
  const home = placeStats(loc).homeGround;
  if (!(home > 0) || !greek) return fx;
  const k = 1 + home;
  return fx.map((e): ActionData => {
    switch (e.a) {
      case 'damage':
        return { ...e, hit: { ...e.hit, m: (e.hit.m * k) as Mult } };
      case 'burn':
        return e.dps.d === 'smack' ? { ...e, dps: { ...e.dps, m: (e.dps.m * k) as Mult } } : e;
      case 'chain':
        return { ...e, x: (e.x * k) as Mult };
      case 'throw':
        return { ...e, x: e.x * k, more: e.more?.map((m) => m * k), splash: e.splash === undefined ? undefined : e.splash * k };
      case 'mark':
        return { ...e, mult: (1 + (e.mult - 1) * k) as Mult };
      case 'heal':
      case 'shield':
      case 'freshen':
        return { ...e, n: Math.round(e.n * k) as typeof e.n };
      case 'tips':
        return e.pay.p === 'fixed' ? { ...e, pay: { ...e.pay, n: Math.round(e.pay.n * k) as typeof e.pay.n } } : e;
      default:
        return e;
    }
  });
}
