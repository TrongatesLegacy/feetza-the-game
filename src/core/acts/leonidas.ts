// King Leonidas's moves and passives (the peels are in src/content/peels/leonidas.ts), in the core (the hero kit, the
// game clock; their looks are src/game/view/acts/leonidas.ts, told through the kit's 'leonidas' act beats).
// - Hold the Line: a wall of bronze lambda shields slams down across the table for 10 s and blocks every stomp (the
//   foot is shoved back up). Passive, The Spear: every 6 s a spear (the projectile system's pierce) flies at the front
//   foot of the busiest lane and on through everything behind it (×3).
// - Leonidas, Hot Gates: the wall holds 14 s, shoves forward as it lands (×2 and knockback to every foot) and every
//   stomp it blocks costs the foot ×2; two spears every 4 s, at the two busiest lanes.

import { TABLE_Y, W } from '../../config';
import type { ThrowData as ThrowFx } from '../../effects/actions';
import { Action, Flight, Prop, Target, Unit } from '../../effects';
import { MOVE_N, PASSIVE_N } from '../../data/moveNums';
import type { FootState } from '../foot';
import { registerMoves, registerPassives, type HeroKit, type Passive } from '../heroKit';

/** The shield wall: its shields' places along the table (`xs`; `ys`, where each stands now), and its time. */
export interface Wall {
  xs: number[];
  ys: number[];
  /** The shields have come down into the line (they ride the pizzas from then on). */
  landed: boolean;
  t: number;
  total: number;
}

export type LeonidasBeat<F = FootState> =
  | { beat: 'chant'; volume: number; rate: number }
  | { beat: 'sparta' }
  | { beat: 'wallUp'; w: Wall }
  | { beat: 'wallStep'; w: Wall; dt: number }
  | { beat: 'wallDown'; w: Wall }
  /** The wall renewed while it stands: re-forged in place (`shove`: Hot Gates's, sung a touch deeper). */
  | { beat: 'reforge'; w: Wall; shove: boolean }
  | { beat: 'slam' }
  | { beat: 'spears' }
  | { beat: 'held'; f: F; y: number };

const beat = (k: HeroKit, e: LeonidasBeat) => k.look.act('leonidas', e);

const BRONZE = 0xc9873a;
const SPEAR: ThrowFx = Action.Throw(Prop.Spear, Flight.Pierce, Unit.Mult(PASSIVE_N.spear.hit), Target.Front(Unit.Count(1)));

/** The live feet grouped by the pizza lane they're over, busiest first; the front foot of each lane. */
function busiestLanes(k: HeroKit, n: number): FootState[] {
  const ps = k.host.pizzas().filter((p) => !p.dead);
  if (!ps.length) return k.front(n);
  const lanes = new Map<number, FootState[]>();
  for (const f of k.host.live()) {
    const i = ps.reduce((b, p, j) => (Math.abs(p.x - f.x) < Math.abs(ps[b].x - f.x) ? j : b), 0);
    lanes.set(i, [...(lanes.get(i) ?? []), f]);
  }
  return [...lanes.values()]
    .sort((a, b) => b.length - a.length)
    .slice(0, n)
    .map((l) => l.sort((a, b) => b.y - a.y)[0]);
}

function throwSpears(k: HeroKit, n: number): void {
  const pick = busiestLanes(k, n);
  if (!pick.length) return;
  beat(k, { beat: 'spears' });
  pick.forEach((f, i) => k.clock.after(i * 140, () => f.alive && k.host.inWave() && k.host.throwAt(SPEAR, [f], BRONZE)));
}

/** Where a shield of the wall stands at x: just above the pizza under it (following it up when a pizza is lifted),
 *  or just above the table between pizzas. */
function wallY(k: HeroKit, x: number): number {
  let y = TABLE_Y - 70;
  for (const p of k.host.pizzas()) if (!p.dead && Math.abs(p.x - x) < p.radius * 1.15) y = Math.min(y, p.surfaceY - 15);
  return y - 42;
}

/** The wall standing now (per hero kit): a second call while it stands renews it rather than raising another. */
const walls = new WeakMap<HeroKit, { renew: (sec: number, shove: boolean) => void }>();

/** The shield wall: a row of lambda shields that slams down just over the pizzas, then drops away. Raised again
 *  while it stands, it holds for the new full time (it used to raise a second wall, and the first one's end let
 *  feet through while the second still stood). */
function shieldWall(k: HeroKit, sec: number, shove: boolean): void {
  const slam = () => {
    beat(k, { beat: 'slam' });
    if (!shove || !k.host.inWave()) return;
    for (const f of k.host.live()) k.host.hurt(f, MOVE_N.holdHotGates.shove, { knock: 600 });
  };
  const cur = walls.get(k);
  if (cur) {
    cur.renew(sec, shove);
    k.clock.after(120, slam);
    return;
  }
  // (Hot Gates opens with the king's THIS IS SPARTA!: the phalanx answers it a beat later)
  if (shove) k.clock.after(1500, () => beat(k, { beat: 'chant', volume: 1, rate: 0.95 }));
  else beat(k, { beat: 'chant', volume: 1, rate: 1 });
  const w: Wall = { xs: [], ys: [], landed: false, t: 0, total: sec };
  for (let x = 90, i = 0; x < W; x += 130, i++) {
    w.xs.push(x);
    w.ys.push(wallY(k, x) + (i % 2) * 10);
  }
  beat(k, { beat: 'wallUp', w });
  k.clock.after(220 + w.xs.length * 30, () => (w.landed = true));
  k.clock.after(380, slam);
  let done = false;
  k.wv.lineUntil = k.host.now() + sec;
  k.wv.lineShove = shove;
  const finish = () => {
    if (done) return;
    done = true;
    walls.delete(k);
    k.wv.lineUntil = 0;
    beat(k, { beat: 'wallDown', w });
  };
  walls.set(k, {
    renew: (more, sh) => {
      w.total = w.t + more;
      k.wv.lineUntil = k.host.now() + more;
      k.wv.lineShove = !!k.wv.lineShove || sh;
      beat(k, { beat: 'reforge', w, shove: !!k.wv.lineShove });
    },
  });
  k.effect({
    update: (dt) => {
      if (done) return false;
      w.t += dt;
      // the wall rides up and down with the pizzas under it (a lifted pizza takes its shield with it)
      w.xs.forEach((x, i) => (w.ys[i] = wallY(k, x) + (i % 2) * 10));
      beat(k, { beat: 'wallStep', w, dt });
      if (w.t >= w.total) {
        finish();
        return false;
      }
      return true;
    },
    stop: finish,
  });
}

registerMoves({
  holdTheLine: (k) => {
    k.look.shout('HOLD THE LINE!', BRONZE, 110);
    shieldWall(k, MOVE_N.holdTheLine.sec, false);
  },
  holdHotGates: (k) => {
    // the king's own line (it was the Kratos Peel's by mistake: Kratos roars his Spartan Rage now)
    k.look.shout('THIS IS SPARTA!', 0xff6a2a, 104);
    beat(k, { beat: 'sparta' });
    k.look.flash(0xff6a2a, 220);
    shieldWall(k, MOVE_N.holdHotGates.sec, true);
  },
});

/** A foot meets the shield wall: HELD!, thrown back up (Hot Gates also hurts it). */
function block(k: HeroKit, f: FootState): void {
  beat(k, { beat: 'held', f, y: wallY(k, f.x) });
  const hurt = Number(k.st.blockX ?? 0);
  if (hurt > 0) k.host.hurt(f, hurt, { quiet: true });
  if (f.alive) {
    f.setState('lift');
    f.knock(700);
  }
}

/** Both kings' passive: the spear, and the wall's block. */
function king(every: number, spears: number, blockX: number): Passive {
  return {
    tick: (k, dt) => {
      k.st.blockX = blockX;
      // the wall holds: a foot coming down meets the shields and is thrown back, it never gets through to the pizza
      if (Number(k.wv.lineUntil ?? 0) > k.host.now())
        for (const f of k.host.live()) if ((f.state === 'descend' || f.state === 'stomp') && f.y >= wallY(k, f.x) - 20) block(k, f);
      k.st.spearT = Number(k.st.spearT ?? 0) + dt;
      if (Number(k.st.spearT) < every || !k.host.inWave()) return;
      k.st.spearT = 0;
      throwSpears(k, spears);
    },
    stomp: (k, f) => {
      if (Number(k.wv.lineUntil ?? 0) <= k.host.now()) return false;
      block(k, f);
      return true;
    },
  };
}

registerPassives({
  'hero:leonidas': king(PASSIVE_N.leonidas.every, PASSIVE_N.leonidas.spears, 0),
  'hero:hotgates': king(PASSIVE_N.hotgates.every, PASSIVE_N.hotgates.spears, MOVE_N.holdHotGates.block),
});
