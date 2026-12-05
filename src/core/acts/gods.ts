// What the Kratos Peel's two feet do (data in src/content/feet/gods.ts): the rules, with the `Game` as their arena.
// Their looks (the elephant's bronze plates, the Spartan's rage) are src/game/view/acts/gods.ts, told through the
// 'gods' beats.
//
// - Persian Elephant Feet: when it stomps, its trunk swings down onto the pizza next to its own (the side it
//   leans to). After every blow of the player's own (a smack, the Peel Slam, a charged ability) it raises gold-rimmed
//   bronze lamellar plates over the foot for 0.7 s: nothing hurts it until they fold away. Toppings, burns and
//   passives don't raise them.
// - Spartan Sandals: march in pairs. A round bronze shield (the guard trait, on its own quicker rhythm: up for 1 s,
//   down for 1.2 s; FootType.guard) blocks smacks while it's up, and cracks under them; enough of them shatter it
//   until a new one comes (src/game/guardShield.ts). A hit while it's down slams it straight back up for 2 s.
//   Stunned, it drops its guard. At a quarter of its health it enrages: a red flash and a roar, 60% faster, it
//   stomps 40% sooner, and it hurls its shield at your peel (smack it away, or it stuns the peel); it's done with
//   shields after that.
//
// The trunk's side is a gameplay draw (rng.play).

import { heatScale } from '../bosses/brain';
import { rng } from '../rng';
import { throwAtPeel } from '../bosses/kit';
import type { FightGame } from '../bosses/beats';
import type { CoreFootFx } from '../content';
import { type FootState, guardRest } from '../foot';
import type { PizzaState } from '../pizza';
import { takeCentre } from './persians';

export type GodsBeat<F = FootState, P = PizzaState> =
  | { beat: 'trumpet' }
  | { beat: 'trunk'; q: P }
  | { beat: 'armourUp' }
  /** The plates are up (`left` seconds to go: they snap up the first step), and they fold away. */
  | { beat: 'plates'; f: F; left: number }
  | { beat: 'platesDown'; f: F }
  | { beat: 'shieldThrown' }
  | { beat: 'shieldBash' }
  | { beat: 'deflected' }
  | { beat: 'rage'; f: F }
  | { beat: 'raging'; f: F; dt: number };

const beat = (g: FightGame, e: GodsBeat) => g.look.boss('gods', e);

/** Seconds its armour stays up after a smack (0.7, was 1: with elephants common in Act 9 they outlasted the waves). */
const ELEPHANT_GUARD = 0.7;

/** The foot's own pizza's neighbour on the side its trunk swings to. */
function trunkTarget(g: FightGame, f: FootState): PizzaState | null {
  const row = g.alivePizzas().sort((p, q) => p.x - q.x);
  const i = f.target ? row.indexOf(f.target) : -1;
  if (i < 0) return null;
  const left = row[i - 1];
  const right = row[i + 1];
  if (left && right) return f.brain.trunkSide ? right : left;
  return left ?? right ?? null;
}

function elephantTick(g: FightGame, f: FootState, dt: number): void {
  // the tell: the trunk curls up and it trumpets as it starts its dive
  if (f.state === 'descend' && !f.brain.trumpeted) {
    f.brain.trumpeted = 1;
    f.brain.trunkSide = rng.play() < 0.5 ? 1 : 0;
    beat(g, { beat: 'trumpet' });
  }
  if (f.state === 'hover') f.brain.trumpeted = 0;
  // the trunk swings onto the pizza next door as the foot lands
  if (f.state === 'stomp' && !f.brain.trunked) {
    f.brain.trunked = 1;
    const q = trunkTarget(g, f);
    if (q && !f.stunT) {
      beat(g, { beat: 'trunk', q });
      g.combat.hitPizza(q, 1, 'TRUNK SLAM!', '#d8d0c8');
    }
  }
  if (f.state !== 'stomp') f.brain.trunked = 0;
  // armour up after the player's own blow gets through (a smack, the Peel Slam, a charged ability: the combat sets
  // brain.blow); toppings, burns, procs and passives chip it without raising it, so they never put it up in the way
  // of a smack
  const hp = Number(f.brain.lastHp ?? f.hp);
  const blow = f.brain.blow === 1;
  f.brain.blow = 0;
  if (Number(f.brain.guardCd ?? 0) > 0) f.brain.guardCd = Number(f.brain.guardCd) - dt;
  // (after a guard drops it stays open a moment: the gap to land the next smack in)
  if (blow && f.hp < hp - 0.01 && !f.shielded && f.alive && !(Number(f.brain.guardCd ?? 0) > 0)) {
    f.shielded = true;
    f.brain.guardT = ELEPHANT_GUARD;
    beat(g, { beat: 'armourUp' });
  }
  f.brain.lastHp = f.hp;
  if (Number(f.brain.guardT ?? 0) > 0) {
    f.brain.guardT = Number(f.brain.guardT) - dt;
    const left = Number(f.brain.guardT);
    beat(g, { beat: 'plates', f, left });
    if (left <= 0) {
      f.shielded = false;
      f.brain.guardCd = 0.8;
      beat(g, { beat: 'platesDown', f });
    }
  }
}

function spartanSpawn(g: FightGame, f: FootState): void {
  // they march in pairs: the first of a pair brings its partner
  if (f.brain.pair) return;
  f.brain.pair = 1;
  const mate = g.waves.spawn('spartan');
  if (mate) mate.brain.pair = 2;
}

/** Seconds the raging Spartan rears back before it throws its shield. */
const THROW_WINDUP = 0.35;

/** The raging Spartan hurls its shield at the peel: smack it in flight to deflect it, or it stuns the peel. Either
 * way the shield is gone for good. Flight 1.2 s on Mild, 0.9 on Regular and Hot, 0.8 from Extra Hot; the stun 0.6,
 * 1 and 1.3 s. */
function throwShield(g: FightGame, f: FootState): void {
  // (where it leaves from is where it rests on him: data, not the drawn rig)
  const rest = guardRest(f);
  if (!rest || f.guardBroken || !f.alive) {
    // (nothing left to throw: broken in the wind-up, or no shield piece)
    f.guardFx?.rage();
    return;
  }
  const pic = f.guardFx?.throwOff();
  const r = heatScale(g.run.heat).rank;
  const flight = r <= 0 ? 1.2 : r >= 3 ? 0.8 : 0.9;
  const stun = r <= 0 ? 0.6 : r >= 3 ? 1.3 : 1;
  beat(g, { beat: 'shieldThrown' });
  // (a throw that misses a peel that's moved lands nowhere: the badge settles on RAGE either way)
  g.clock.after((flight + 0.1) * 1000, () => f.guardFx?.rage());
  throwAtPeel(
    g,
    pic?.key ?? '',
    rest,
    flight,
    () => {
      f.guardFx?.rage();
      beat(g, { beat: 'shieldBash' });
      g.peel.stun(stun, 'SHIELD BASH!');
    },
    () => {
      f.guardFx?.rage();
      beat(g, { beat: 'deflected' });
    },
    9,
    { scale: rest.scale / (pic?.px ?? 1) },
  );
}

function spartanTick(g: FightGame, f: FootState, dt: number): void {
  // (its shield is the guard trait's, with its own rhythm: FootType.guard, the piece in src/game/guardShield.ts)
  // rearing back with the shield, then the throw
  if (Number(f.brain.throwT ?? 0) > 0) {
    f.brain.throwT = Number(f.brain.throwT) - dt;
    // it holds the shield up as it rears back (its beat stops)
    f.guardOpen = 0;
    f.guardT = 0;
    f.guardWarned = false;
    if (Number(f.brain.throwT) <= 0) {
      if (f.alive) throwShield(g, f);
      f.guardDone = true;
    }
  }
  // the rage at a quarter health: it roars and throws its shield aside, at your peel (done with shields for good)
  if (!f.brain.raged && f.alive && f.hp > 0 && f.hp <= f.maxHp * 0.25) {
    f.brain.raged = 1;
    if (f.guardBroken || f.guardDone || !f.guardFx) {
      // nothing to throw: no new shield either
      f.guardDone = true;
      f.guardFx?.rage();
    } else {
      f.guardFx.windup();
      f.brain.throwT = THROW_WINDUP;
    }
    f.speedMul *= 1.6;
    f.hoverMul *= 0.6;
    beat(g, { beat: 'rage', f });
  }
  if (f.brain.raged) beat(g, { beat: 'raging', f, dt });
}

export const footFx: Record<string, CoreFootFx> = {
  // (in a war band it takes the middle of the line)
  elephant: { spawn: takeCentre, tick: elephantTick },
  spartan: { spawn: spartanSpawn, tick: spartanTick },
};
