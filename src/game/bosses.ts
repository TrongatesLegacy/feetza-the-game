// The fights by boss id: the ones in the core (src/core/bosses/fights.ts) and the ones not moved yet
// (src/game/bosses/: one file per three stages, plus the shared kit), for the director (src/core/bosses/director.ts),
// the phase cards and the boss lab.

import { brains as act1a } from './bosses/act1a';
import { brains as act1b } from './bosses/act1b';
import { brains as act2a } from './bosses/act2a';
import { brains as act2b } from './bosses/act2b';
// ——— Act 7 · Comics ———
import { brains as act7 } from './bosses/act7';
// ——— Act 8 · Norse ———
import { brains as act8 } from './bosses/act8';
// ——— Act 9 · Greek myths ———
import { brains as act9 } from './bosses/act9';
// ——— Act 10 · Finale ———
import { brains as act10 } from './bosses/act10';
// ——— Nemesis stages: Batpeel's Gotham (src/game/nemesis.ts) ———
import { brains as gotham } from './bosses/gotham';
// ——— Nemesis bosses: Kratos in Tartarus ———
import { brains as kratos } from './bosses/kratos';
// ——— Nemesis bosses: the comic heroes' minis ———
import { brains as comics } from './bosses/comics';
// ——— Nemesis bosses: King Leonidas at the Hot Gates ———
import { brains as leonidas } from './bosses/leonidas';
import type { Brain, PhaseCard } from './bosses/kit';
import { FIGHTS } from '../core/bosses/fights';

export type { Brain };

const BRAINS: Record<string, () => Brain> = { ...act1a, ...act1b, ...act2a, ...act2b };
// ——— Act 7 · Comics ———
Object.assign(BRAINS, act7);
// ——— Act 8 · Norse ———
Object.assign(BRAINS, act8);
// ——— Act 9 · Greek myths ———
Object.assign(BRAINS, act9);
// ——— Act 10 · Finale ———
Object.assign(BRAINS, act10);
// ——— Nemesis stages: Batpeel's Gotham ———
Object.assign(BRAINS, gotham);
// ——— Nemesis bosses: Kratos in Tartarus ———
Object.assign(BRAINS, kratos);
// ——— Nemesis bosses: the comic heroes' minis ———
Object.assign(BRAINS, comics);
// ——— Nemesis bosses: King Leonidas at the Hot Gates ———
Object.assign(BRAINS, leonidas);

/** Dev boss lab: a boss's phase names and move info, without spawning it. */
export function bossPhaseInfo(id: string, phases?: number): { names: string[]; info: string[]; fixed?: number; cards?: PhaseCard[]; cardArt?: () => Record<string, () => HTMLCanvasElement> } | null {
  const scene = BRAINS[id]?.();
  const b = FIGHTS[id]?.() ?? scene;
  if (!b) return null;
  if (phases) b.setPhases?.(phases);
  // a fixed phase count (Act 10's Sole Proprietor) doesn't read the arena
  return { names: [...b.names], info: [...b.info], fixed: b.phases?.(null as never), cards: b.cards && [...b.cards], cardArt: scene?.cardArt?.bind(scene) };
}

/** Every boss and mini-boss with a fight (for checks that each phase has its card). */
export function bossIds(): string[] {
  return [...Object.keys(FIGHTS), ...Object.keys(BRAINS).filter((id) => !FIGHTS[id])];
}

/** A fight not moved into the core yet, by boss id (the director runs it with the scene as its arena). */
export function sceneBrain(id: string): Brain | null {
  return BRAINS[id]?.() ?? null;
}
