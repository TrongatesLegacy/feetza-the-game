// The fights in the core (docs/core-split-plan.md, stage 6), by boss id: each a brain with the `Game` as its arena.
// The fights not moved yet are the host's (src/game/bosses.ts).

import type { FightGame } from './beats';
import type { Brain } from './brain';

export type CoreBrain = Brain<FightGame>;

export const FIGHTS: Record<string, () => CoreBrain> = {};
