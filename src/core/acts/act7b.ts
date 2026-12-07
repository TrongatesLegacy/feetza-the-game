// Act 7 · Comics, the act's own new feet: what their traits can't say (the rules; their looks and voices are
// src/game/view/acts/act7b.ts, told through the 'act7b' beats; the act's comic print layer, speech bubbles and impact
// words stay src/game/view/acts/act7.ts's). Metropizza's Speedster Sneakers (rush, feint) and Sidekick Slippers (medic),
// and Thanfoot's army in the Doom Lab: Outrunner Claws (swarm, rush), the Chitoeri Trooper (it shoots), the Ebony Toe
// (magnet) and the Obsidian Brute (heavy, wide, crack). Their traits do most of the work; here they get their voices
// (arrival, hurt, death) and their trait moments:
// - the speedster's fake: the moment its feint pulls it back up (a crackle and a red streak);
// - the sidekick patching feet up (its medic's heal, through the content's medic hook);
// - the Ebony Toe's pull taking hold of your peel (its magnet; the threads are its look);
// - the brute's glass cracking smack by smack as its armour comes off (its live layer shows the cracks from the brain's
//   `armor0`), and SHATTERED! when the last plate goes.
//
// The Chitoeri Trooper is Act 7's one new mechanic: it shoots. It hangs back near the top of its lane and, once it's
// hovering, charges its blaster (the tell: the blaster glows and whines, and a target ring locks onto the pizza it
// will hit, for a heat's windup of CHARGE s), then fires an energy bolt at that pizza: it flies straight at it for a
// windup of FLIGHT s. Smack the bolt in flight to send it back at the trooper (through the thrown props,
// src/core/throws.ts: RETURN FIRE!; if the trooper is dead by then, or can't be thrown at, the bolt fizzles out
// harmlessly); a bolt that lands takes a slice (a stomp shield blocks it, as a chariot's chip).
// Hit the trooper while it charges and the shot is spoiled (it starts over); knocked out of its hover, stunned or
// held, it stops charging. It fires once a hover on Mild, Regular and Hot, twice on Extra Hot and Inferno, then
// dives as any foot does; it holds its hover for its shots, never more than HOLD_MAX s past its own.
//
// Its target pizza is a gameplay draw (rng.play): another pizza than its own when there is one, so its bolts cross
// the table. The bolt starts at the blaster's muzzle as drawn (MUZZLE, in the foot's design space).

import { HOVER_Y } from '../../config';
import { Action, Flight, Prop, Target, Unit } from '../../effects';
import { Trait } from '../../effects/trait';
import { heatScale } from '../bosses/brain';
import { pick } from '../rng';
import { throwable } from '../targets';
import type { FightGame } from '../bosses/beats';
import type { CoreFootFx } from '../content';
import type { DamageOpts } from '../combat';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';

/** An energy bolt in the air: where it's from and going, how far along (0…1), and where it is (the smack's target). */
export interface Bolt<F = FootState> {
  f: F;
  from: { x: number; y: number };
  to: { x: number; y: number };
  at: { x: number; y: number };
  k: number;
  done: boolean;
}

export type Act7bBeat<F = FootState, P = PizzaState> =
  | { beat: 'sfx'; key: string; o?: { volume?: number; rate?: number; throttle?: number } }
  /** The speedster's feint pulled it back up halfway down its dive. */
  | { beat: 'feint'; f: F }
  /** The sidekick patched up `n` feet near it. */
  | { beat: 'patch'; f: F; n: number }
  /** The Ebony Toe's pull took hold of the peel (`on`) or let go; while it holds, `pulling` each step. */
  | { beat: 'pull'; f: F; on: boolean }
  | { beat: 'pulling'; f: F; dt: number }
  /** A smack cracked the brute's glass (`left` plates to go); its last one: SHATTERED! */
  | { beat: 'crack'; f: F; left: number }
  | { beat: 'shatter'; f: F }
  /** The trooper starts charging at pizza p (`k` 0…1 as it charges), or stops (`spoiled`: a hit broke it off). */
  | { beat: 'charge'; f: F; p: P }
  | { beat: 'charging'; f: F; p: P; k: number; dt: number }
  | { beat: 'chargeOff'; f: F; spoiled: boolean }
  /** The bolt leaves the muzzle, moves, lands (`hit`: it took a slice or a shield), or is smacked back (or fizzles). */
  | { beat: 'fired'; b: Bolt<F> }
  | { beat: 'boltAt'; b: Bolt<F> }
  | { beat: 'boltLanded'; b: Bolt<F>; hit: boolean }
  | { beat: 'boltReturned'; b: Bolt<F> }
  /** Smacked while its trooper is dead or can't be thrown at: it fizzles out where it was, harmlessly. */
  | { beat: 'boltFizzled'; b: Bolt<F> }
  /** A death's own little moment. */
  | { beat: 'killFx'; f: F; kind: 'speedster' | 'sidekick' | 'outrunner' | 'chitoeri' | 'ebonytoe' | 'obsidian' };

const beat = (g: FightGame, e: Act7bBeat) => g.look.boss('act7b', e);
const sfx = (g: FightGame, key: string, o?: { volume?: number; rate?: number; throttle?: number }) => beat(g, { beat: 'sfx', key, o });

/** Hits a foot voices: your smacks, slams, abilities and direct hits (not burn, garlic, splash or chain ticks, which
 * land several times a second). */
const VOICED = new Set(['smack', 'slam', 'ability', 'direct']);

/** A foot's hurt sound on a hit that didn't kill it (the killing blow gets its death sound instead). */
const hurt =
  (key: string, volume = 0.7, gap = 260) =>
  (g: FightGame, f: FootState, _dealt: number, source: DamageOpts['source']) => {
    if (f.hp <= 0 || !VOICED.has(String(source))) return;
    sfx(g, key, { volume, throttle: gap });
  };

const dies = (key: string, kind: Extract<Act7bBeat, { beat: 'killFx' }>['kind'], volume = 1) => (g: FightGame, f: FootState) => {
  sfx(g, key, { volume, throttle: 150 });
  beat(g, { beat: 'killFx', f, kind });
};

// ——— Speedster Sneakers ———

const speedster: CoreFootFx = {
  spawn: (g) => sfx(g, 'sfx_speedsterspawn', { volume: 0.8, throttle: 500 }),
  tick: (g, f) => {
    // the feint trait pulls it back up halfway down the first descent of every dive (src/core/foot.ts resets
    // `feinted` as it lifts): its moment, once a dive
    if (!f.feinted) f.brain.feintTold = false;
    if (f.feinted && !f.brain.feintTold) {
      f.brain.feintTold = true;
      beat(g, { beat: 'feint', f });
    }
  },
  hit: hurt('sfx_speedsterhurt', 0.65, 220),
  kill: dies('sfx_speedsterdie', 'speedster', 0.9),
};

// ——— Sidekick Slippers ———

const sidekick: CoreFootFx = {
  spawn: (g) => sfx(g, 'sfx_sidekickspawn', { volume: 0.8, throttle: 500 }),
  medic: (g, f, n) => beat(g, { beat: 'patch', f, n }),
  hit: hurt('sfx_sidekickhurt', 0.7),
  kill: dies('sfx_sidekickdie', 'sidekick'),
};

// ——— Outrunner Claws ———

const outrunner: CoreFootFx = {
  // the pack pours in together: one chitter for the three
  spawn: (g) => sfx(g, 'sfx_outrunnerspawn', { volume: 0.8, throttle: 700 }),
  hit: hurt('sfx_outrunnerhurt', 0.6, 220),
  kill: dies('sfx_outrunnerdie', 'outrunner', 0.8),
};

// ——— Ebony Toe ———

const ebonytoe: CoreFootFx = {
  spawn: (g, f) => {
    f.brain.pulling = 0;
    sfx(g, 'sfx_ebonytoespawn', { volume: 0.8, throttle: 500 });
  },
  // its pull (the magnet trait, src/core/passives.ts) holds the peel while it hovers or dives and the peel is in reach
  tick: (g, f, dt) => {
    let on = false;
    if (f.has(Trait.Magnet) && (f.state === 'hover' || f.state === 'descend')) {
      const reach = f.trait(Trait.Magnet).reach;
      const pos = g.peel.pos;
      const d = Math.hypot(f.cx - pos.x, f.cy - pos.y);
      on = d < reach && d > 30;
    }
    if (on !== !!f.brain.pulling) {
      f.brain.pulling = on ? 1 : 0;
      beat(g, { beat: 'pull', f, on });
    }
    if (on) beat(g, { beat: 'pulling', f, dt });
  },
  hit: hurt('sfx_ebonytoehurt', 0.7),
  // held as a friendly zombie its pull is off: the threads go
  zombieHeld: (g, f) => {
    if (f.brain.pulling) beat(g, { beat: 'pull', f, on: false });
    f.brain.pulling = 0;
  },
  kill: (g, f) => {
    if (f.brain.pulling) beat(g, { beat: 'pull', f, on: false });
    f.brain.pulling = 0;
    dies('sfx_ebonytoedie', 'ebonytoe')(g, f);
  },
};

// ——— Obsidian Brute ———

const obsidian: CoreFootFx = {
  spawn: (g, f) => {
    // (the armour it came with: the live layer cracks its glass by how much is gone)
    f.brain.armor0 = Math.max(1, f.armor);
    f.brain.armorSeen = f.armor;
    sfx(g, 'sfx_obsidianspawn', { volume: 0.85, throttle: 500 });
  },
  // the armour it has each step (a buff can give some back: the next crack is counted from there, and SHATTERED! can
  // ring again once it has armour to lose)
  tick: (_g, f) => {
    f.brain.armorSeen = f.armor;
    if (f.armor > 0) f.brain.shattered = false;
  },
  hit: (g, f, dealt, source) => {
    // the crack trait strips its armour on a smack, just before this hook
    const seen = Number(f.brain.armorSeen ?? f.armor);
    if (f.armor < seen && f.hp > 0) {
      f.brain.armorSeen = f.armor;
      if (f.armor <= 0 && !f.brain.shattered) {
        f.brain.shattered = true;
        beat(g, { beat: 'shatter', f });
        return;
      }
      beat(g, { beat: 'crack', f, left: f.armor });
    }
    hurt('sfx_obsidianhurt', 0.7)(g, f, dealt, source);
  },
  kill: dies('sfx_obsidiandie', 'obsidian'),
};

// ——— Chitoeri Trooper ———

/** Where the blaster's muzzle is in the trooper's design space (centre x 110, its sole at y TROOPER_SOLE). */
export const MUZZLE: readonly [number, number] = [226, 150];
export const TROOPER_SOLE = 264;
/** Seconds (a heat's windup of) the blaster charges before it fires, and the bolt's flight. */
export const CHARGE = 1.0;
export const FLIGHT = 0.7;
/** Seconds (a heat's cooldown of) between its shots in one hover, and before its first. */
const BETWEEN = 1.6;
const FIRST = 0.5;
/** The most it holds its hover for its shots, past its own hover time. */
const HOLD_MAX = 5;
/** The smack's reach round a bolt in flight. */
const BOLT_R = 80;

/** The muzzle in the world, from the foot's place and scale. */
export function muzzleOf(f: FootState): { x: number; y: number } {
  const k = f.type.scale * (f.scale || 1);
  return { x: f.x + (MUZZLE[0] - 110) * k, y: f.y + (MUZZLE[1] - TROOPER_SOLE) * k };
}

const free = (g: FightGame, f: FootState) => f.alive && !f.held && !f.pinned && !g.retreating && g.inWave();

/** The pizza it aims at: another than its own when there is one. */
function aimAt(g: FightGame, f: FootState): PizzaState | null {
  const ps = g.alivePizzas();
  if (!ps.length) return null;
  const others = ps.filter((p) => p !== f.target);
  return pick(others.length ? others : ps);
}

/** The pizza each charging trooper has locked onto. */
const aims = new WeakMap<FootState, PizzaState>();

/** Its charge stops (`spoiled`: a hit broke it off). */
function stopCharge(g: FightGame, f: FootState, spoiled: boolean): void {
  if (!aims.has(f)) return;
  aims.delete(f);
  f.brain.chargeK = 0;
  beat(g, { beat: 'chargeOff', f, spoiled });
}

const chitoeri: CoreFootFx = {
  spawn: (g, f) => {
    // hangs back near the top of its lane
    f.hoverY = HOVER_Y - 50;
    f.brain.shots = 0;
    f.brain.holdT = 0;
    f.brain.waitT = heatScale(g.run.heat).cooldown(FIRST);
    sfx(g, 'sfx_chitoerispawn', { volume: 0.8, throttle: 500 });
  },
  tick: (g, f, dt) => {
    const h = heatScale(g.run.heat);
    // a new hover after its stomp: its shots again
    if (f.state === 'lift') {
      f.brain.shots = 0;
      f.brain.holdT = 0;
      f.brain.waitT = h.cooldown(FIRST);
    }
    const per = h.rank <= 2 ? 1 : 2;
    if (f.state !== 'hover' || !free(g, f) || f.stunT > 0 || f.y < 120) {
      stopCharge(g, f, false);
      return;
    }
    if (Number(f.brain.shots) >= per) return;
    // it stays up for its shots (never more than HOLD_MAX past its own hover)
    f.brain.holdT = Number(f.brain.holdT ?? 0) + dt;
    if (Number(f.brain.holdT) < f.hoverTime + HOLD_MAX) f.stateT = Math.min(f.stateT, f.hoverTime - 0.05);
    else {
      stopCharge(g, f, false);
      return;
    }
    const aim = aims.get(f);
    if (!aim) {
      f.brain.waitT = Number(f.brain.waitT ?? 0) - dt;
      if (Number(f.brain.waitT) > 0) return;
      const p = aimAt(g, f);
      if (!p) return;
      // the tell: the blaster glows and whines, and a ring locks onto the pizza it will hit
      aims.set(f, p);
      f.brain.chargeK = 0;
      beat(g, { beat: 'charge', f, p });
      return;
    }
    if (aim.dead) {
      stopCharge(g, f, false);
      return;
    }
    const k = (f.brain.chargeK = Math.min(1, Number(f.brain.chargeK ?? 0) + dt / h.windup(CHARGE)));
    beat(g, { beat: 'charging', f, p: aim, k, dt });
    if (k < 1) return;
    aims.delete(f);
    f.brain.chargeK = 0;
    f.brain.shots = Number(f.brain.shots) + 1;
    f.brain.waitT = h.cooldown(BETWEEN);
    fire(g, f, aim);
  },
  hit: (g, f, dealt, source) => {
    // a smack (or any blow you land) while it charges spoils the shot: it starts over
    if (aims.has(f) && f.hp > 0 && VOICED.has(String(source))) {
      stopCharge(g, f, true);
      f.brain.waitT = heatScale(g.run.heat).cooldown(FIRST);
    }
    hurt('sfx_chitoerihurt', 0.7)(g, f, dealt, source);
  },
  // held as a friendly zombie it stops charging (a shot it had locked on is dropped)
  zombieHeld: (g, f) => stopCharge(g, f, false),
  kill: (g, f) => {
    stopCharge(g, f, false);
    dies('sfx_chitoeridie', 'chitoeri')(g, f);
  },
};

/** An energy bolt from the muzzle at pizza p. It lands after a moment and takes a slice, unless it's smacked back. */
function fire(g: FightGame, f: FootState, p: PizzaState): void {
  const h = heatScale(g.run.heat);
  const from = muzzleOf(f);
  const to = { x: p.x, y: p.surfaceY - 30 };
  // (where it is: state the smack reads; the picture follows it)
  const b: Bolt = { f, from, to, at: { ...from }, k: 0, done: false };
  beat(g, { beat: 'fired', b });
  const st = { k: 0 };
  const tw = g.clock.tween({
    targets: st,
    k: 1,
    duration: h.windup(FLIGHT) * 1000,
    ease: 'Linear',
    onUpdate: () => {
      b.k = st.k;
      b.at.x = from.x + (to.x - from.x) * st.k;
      b.at.y = from.y + (to.y - from.y) * st.k;
      beat(g, { beat: 'boltAt', b });
    },
    onComplete: () => {
      if (b.done) return;
      b.done = true;
      const hit = g.inWave() && !g.retreating && !p.dead;
      beat(g, { beat: 'boltLanded', b, hit });
      if (hit) g.combat.hitPizza(p, 1, 'ZAPPED!', '#7df4ff', { shield: true });
    },
  });
  g.addClickable({
    get x() {
      return b.at.x;
    },
    get y() {
      return b.at.y;
    },
    label: 'trooper bolt',
    r: BOLT_R,
    priority: 2,
    alive: () => !b.done,
    hit: () => {
      if (b.done) return;
      b.done = true;
      tw.remove();
      // its trooper is gone, or can't be thrown at (phased, held, shielded, off the table): the bolt fizzles out
      // harmlessly where it was smacked (thrown props pick another foot when theirs can't be hit: not this one)
      if (!throwable(f)) {
        beat(g, { beat: 'boltFizzled', b });
        return;
      }
      beat(g, { beat: 'boltReturned', b });
      // the peel sends it home: a bolt through the projectile system, at the trooper
      const dmg = g.run.stats.damage;
      g.throws.launch(Action.Throw(Prop.Bolt, Flight.Straight, Unit.Mult(2), Target.Struck), [f], 0x4ad8ff, (ft, smacks) => {
        if (ft.alive) g.combat.damageFoot(ft, smacks * dmg, ft === f ? 'RETURN FIRE!' : undefined);
      });
    },
  });
}

export const footFx: Record<string, CoreFootFx> = {
  speedster,
  sidekick,
  outrunner,
  chitoeri,
  ebonytoe,
  obsidian,
};
