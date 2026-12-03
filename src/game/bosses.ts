// The fights by boss id, for the phase cards and the boss lab: every fight is the core's (src/core/bosses/fights.ts),
// run by the core's director (src/core/bosses/director.ts) with the `Game` as its arena.

import type { PhaseCard } from '../core/bosses/brain';
import { FIGHTS } from '../core/bosses/fights';
import { titanFightArt } from '../content/art/titanFight';
import { jormCardArt } from './view/bosses/jormungandr';

/** The phase cards' pictures of the fights that draw their own textures only once they start. */
const CARD_ART: Record<string, () => Record<string, () => HTMLCanvasElement>> = { titanking: titanFightArt, jormungandr: jormCardArt };

/** Dev boss lab: a boss's phase names and move info, without spawning it. */
export function bossPhaseInfo(id: string, phases?: number): { names: string[]; info: string[]; fixed?: number; cards?: PhaseCard[]; cardArt?: () => Record<string, () => HTMLCanvasElement> } | null {
  const b = FIGHTS[id]?.();
  if (!b) return null;
  if (phases) b.setPhases?.(phases);
  // a fixed phase count (Act 10's Sole Proprietor) doesn't read the arena
  return { names: [...b.names], info: [...b.info], fixed: b.phases?.(null as never), cards: b.cards && [...b.cards], cardArt: CARD_ART[id] };
}

/** Every boss and mini-boss with a fight (for checks that each phase has its card). */
export function bossIds(): string[] {
  return Object.keys(FIGHTS);
}
