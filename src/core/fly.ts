// Action.Fly's flight (src/effects/actions.ts): the one shared flight the kits' props fly on. Bolognese's meatball,
// the meteor, the comet, Volcano Calzone's lava bombs, the Yeti's snowball, Surtr's fire, Wood-Fired's fireball,
// Sprouting Slice's seed and Big Top Pie's cream pie each set off from where the kit says, fly on the game clock (so they
// freeze with the world in a crit's hit-stop and land while the shop is open) for the action's time, and land: the
// action's hit goes through the kit's own runner (an Action.Damage through the shared damage path, its numbers and its
// STATS tag the kit's), then whatever else the kit does as it lands.
//
//   const fl = fly(clock, Action.Fly(Unit.Seconds(0.48), Action.Damage(Unit.Mult(3), Target.Struck).Knock(Unit.Amount(500))),
//     { from: { x, y }, to: f, ease: 'Quad.In' }, { at: (fl) => view.meteorAt(fl), land: (fl, hit) => … });
//
// Its path: from `from` to its foot (where the foot was as it set off, or followed while it's alive) or a point,
// eased, with an arc's lift at its middle, turning and growing from one angle and size to another. Its state (Flying)
// is what the view draws.

import type { GameClock } from './clock';
import type { FlyData, ActionData } from '../effects/actions';
import type { FootState } from './foot';

/** A prop in flight: where it is now, its turn and its size (the view draws it so), how far along (0…1, eased),
 *  where it set off from and where it's going (the foot as it is now while followed), and its arc's height. */
export interface Flying {
  x: number;
  y: number;
  angle: number;
  scale: number;
  u: number;
  x0: number;
  y0: number;
  tx: number;
  ty: number;
  lift: number;
}

export interface FlyPath {
  from: { x: number; y: number };
  /** A foot (its middle) or a point. */
  to: FootState | { x: number; y: number };
  /** Follow the foot while it's alive (else: where it was as the prop set off). */
  follow?: boolean;
  /** The clock's ease names (src/core/clock.ts easeOf): linear by default. */
  ease?: string;
  /** Px above the straight line at its middle. */
  lift?: number;
  /** Its turn (degrees) and its size, from and to (default 0 and 1, unchanging). */
  angle?: readonly [number, number];
  scale?: readonly [number, number];
}

export interface FlyLook {
  /** It moved (each step of its flight). */
  at?(fl: Flying): void;
  /** It arrived: land the action's hit (through the kit's runner) and do the kit's own. */
  land(fl: Flying, hit: readonly ActionData[]): void;
}

const isFoot = (t: FlyPath['to']): t is FootState => 'alive' in t;
const pointOf = (t: FlyPath['to']) => (isFoot(t) ? { x: t.cx, y: t.cy } : { x: t.x, y: t.y });

/** Fly `act` along `path` on `clock`: its state, which the view draws (`look.at` each step), and its hit lands as it
 *  arrives (`look.land`). `state`: a prop already drawn flies on (a meatball rolling off after its drop). */
export function fly(clock: GameClock, act: FlyData, path: FlyPath, look: FlyLook, state?: Flying): Flying {
  const to = pointOf(path.to);
  const [a0, a1] = path.angle ?? [0, 0];
  const [s0, s1] = path.scale ?? [1, 1];
  const fl: Flying = Object.assign(state ?? ({} as Flying), { x: path.from.x, y: path.from.y, angle: a0, scale: s0, u: 0, x0: path.from.x, y0: path.from.y, tx: to.x, ty: to.y, lift: path.lift ?? 0 });
  const place = (u: number) => {
    if (path.follow && isFoot(path.to) && path.to.alive) {
      fl.tx = path.to.cx;
      fl.ty = path.to.cy;
    }
    fl.u = u;
    fl.x = fl.x0 + (fl.tx - fl.x0) * u;
    fl.y = fl.y0 + (fl.ty - fl.y0) * u - Math.sin(Math.PI * u) * fl.lift;
    fl.angle = a0 + (a1 - a0) * u;
    fl.scale = s0 + (s1 - s0) * u;
  };
  clock.tween({
    from: 0,
    to: 1,
    duration: act.sec * 1000,
    ease: path.ease,
    onUpdate: (tw) => {
      place(tw.getValue() ?? 0);
      look.at?.(fl);
    },
    onComplete: () => {
      place(1);
      look.land(fl, act.hit);
    },
  });
  return fl;
}
