// The nemesis fights' shared helpers, in the core (docs/core-split-plan.md, stage 6): the arena swap, an entrance that
// drops the boss in, a Mild-friendly pizza hit and a once-only first step, as plain state and rules on the game clock.
// What they look like is src/game/view/bosses/nzkit.ts, told through these beats (`NzBeat`, fight 'nzkit').
//
// The nemesis fights not moved yet keep src/game/bosses/nzkit.ts (the same helpers with their pictures inline) until
// their part of stage 6 moves them here.

import type { ArenaId, LocationId } from '../../art/backdrops';
import { HOVER_Y } from '../../config';
import { locationFor } from '../../game/Run';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import type { FightGame } from './beats';
import { heat } from './kit';

type G = FightGame;

/** Game y below the boss bar and its move line: anything the player must hit sits below this. */
export const SAFE_TOP = 260;

/** How an entrance lands (the view's words, colours and sounds for it). */
export interface EntranceLook {
  sfx: string;
  quip: string;
  color: string;
  flash: [number, number, number];
  ring?: number;
}

export type NzBeat<F = FootState, P = PizzaState> =
  /** A mini-boss takes the stage: its arena crossfades in (`changed`: it wasn't up already) with its music. */
  | { beat: 'arena'; id: ArenaId; changed: boolean }
  /** …and the location comes back when it goes down. */
  | { beat: 'arenaLeft'; loc: LocationId }
  /** The boss lands from its entrance (its crash, its words). */
  | { beat: 'landed'; f: F; look: EntranceLook }
  /** A Mild hit that would have taken the last slice: the pizza hangs on. */
  | { beat: 'hanging'; p: P };

const nz = (g: G, e: NzBeat) => g.look.boss('nzkit', e);

/** A mini-boss takes the stage: its arena and music crossfade in over the location (a main boss's are already up;
 *  `always`: crossfade it in even so, as Act 8's minis always have). */
export function enterArena(g: G, id: ArenaId, always = false): void {
  const changed = always || g.backdrop !== id;
  nz(g, { beat: 'arena', id, changed });
  if (changed) g.backdrop = id;
}

/** …and gives the location back when it goes down. */
export function leaveArena(g: G): void {
  if (!g.inWave()) return;
  const loc = locationFor(g.run.wave);
  nz(g, { beat: 'arenaLeft', loc });
  g.backdrop = loc;
}

/** Run something once, the first step the brain ticks. */
export const once = () => {
  let done = false;
  return (fn: () => void) => {
    if (done) return;
    done = true;
    fn();
  };
};

/** Hit a pizza, but on Mild never take its last slice. */
export function hitSoft(g: G, p: PizzaState, n: number, label: string, color: string): void {
  if (p.dead) return;
  const take = heat(g).rank === 0 ? Math.min(n, p.slices - 1) : n;
  if (take <= 0) {
    nz(g, { beat: 'hanging', p });
    return;
  }
  g.combat.hitPizza(p, take, label, color);
}

/** The boss drops in from above, lands with a crash and can't be hurt until it has. */
export function entrance(g: G, f: FootState, o: EntranceLook & { delay?: number; ms?: number; onLanded?: () => void }): void {
  f.puppet = true;
  // (mid phase-change beat, a dev start at a later phase: the shield it had before the beat, not the beat's own)
  const was = Number(f.brain.transformT ?? 0) > 0 ? !!f.brain.wasShielded : f.shielded;
  f.shielded = true;
  const hy = (f.hoverY ?? HOVER_Y) - 20;
  f.y = -480;
  g.clock.tween({
    targets: f,
    y: hy,
    delay: o.delay ?? 250,
    duration: o.ms ?? 700,
    ease: 'Quad.In',
    onComplete: () => {
      if (!f.alive) return;
      nz(g, { beat: 'landed', f, look: { sfx: o.sfx, quip: o.quip, color: o.color, flash: o.flash, ring: o.ring } });
      g.clock.after(500, () => {
        f.puppet = false;
        f.shielded = was;
        o.onLanded?.();
      });
    },
  });
}
