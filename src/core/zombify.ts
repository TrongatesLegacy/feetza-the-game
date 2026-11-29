// Who can be zombified (CLAUDE.md, "Zombies"): the one rule every zombify path asks (the Zombie Loafer's bite and its
// spread, src/game/bosses/act2b.ts; the zombie peels' outbreak, src/core/outbreak.ts). Plain state (docs/core-split-plan.md,
// stage 4); the zombies' art is src/game/zombieArt.ts.

import { zombifiableType } from '../data/feet';
import type { FootState } from './foot';

/**
 * Can this foot be zombified right now (the Zombie Loafer's bite and its spread, the zombie peels' zombify and their
 * bite's targets)? Only an ordinary, living foot (zombifiableType: no boss or mini-boss, no boss fight piece, nothing
 * undead), and not one a boss spawned mid-fight, a stand-in (echo, decoy, twin) or one that's a zombie already.
 */
export function canZombify(f: FootState): boolean {
  return f.alive && zombifiableType(f.type) && !f.zombified && !f.zombieHold && !f.brain.bossSummon && !f.brain.echo && !f.brain.decoy && !f.brain.twin && !f.link;
}
