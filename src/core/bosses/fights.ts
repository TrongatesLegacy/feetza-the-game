// The fights in the core (docs/core-split-plan.md, stage 6), by boss id: each a brain with the `Game` as its arena.
// The phase cards and the boss lab read them through src/game/bosses.ts.

import { ACT1A } from './act1a';
import { ACT1B } from './act1b';
import { ACT2A } from './act2a';
import { ACT2B } from './act2b';
import { ACT7 } from './act7';
import { ACT8 } from './act8';
import { ACT9 } from './act9';
import { ACT10 } from './act10';
import type { FightGame } from './beats';
import { COMICS } from './comics';
import { GOTHAM } from './gotham';
import type { Brain } from './brain';
import { JORM } from './jormungandr';
import { LEONIDAS } from './leonidas';
import { TITAN } from './titanking';
import { ZEUS } from './zeus';

export type CoreBrain = Brain<FightGame>;

export const FIGHTS: Record<string, () => CoreBrain> = { ...ACT1A, ...ACT1B, ...ACT2A, ...ACT2B, ...TITAN, ...JORM, ...ACT7, ...ACT8, ...ACT9, ...ACT10, ...ZEUS, ...LEONIDAS, ...COMICS, ...GOTHAM };
