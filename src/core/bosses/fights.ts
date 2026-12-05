// The fights in the core, by boss id: each a brain with the `Game` as its arena.
// The phase cards and the boss lab read them through src/game/bosses.ts.
//
// A new fight (copy an act's file, e.g. ./act9.ts and src/game/view/bosses/act9.ts):
// - Its brain (./brain.ts) in an act's file here, with `g: FightGame` as its arena: its rules only. Moves are move
//   scripts on the game clock (./script.ts), its waits g.clock, its randomness rng.play (looks: crand), its props'
//   places and hit shapes plain state, never read off a picture. The lint rules (core-is-plain, no gameplay in Phaser
//   tweens or timers) fail it otherwise.
// - Every look is a beat named for what happened (./beats.ts: g.look.boss(fight, beat), with the numbers and state
//   its look needs), played by the fight's choreography in its view file (src/game/view/bosses/<act>.ts:
//   choreo(...), complete by the types), registered in src/game/view/bosses/fights.ts. A live backdrop that reacts to
//   the fight listens to its beats (BossViews' on), never the scene's events. Beware the scene's tweens.killTweensOf:
//   it kills game-clock tweens too.
// - Register it below. What the player is told: `names`, `info` ("what it does · what to do") and `cards` for every
//   phase it names (phases past them are ENRAGED), and the foot's `howTo` (src/content/feet/); keep them in step with
//   the fight, wording per heat where it differs. Its music (public/audio/music_boss_<id>.mp3), a sound for every move,
//   a proper entrance and death. npm run check fails on a missing name, info line, card, howTo or music track
//   (src/devContentAudit.ts).
// - Its crowd: a boss names its crew in BOSS_CREW (src/data/stages.ts, by boss id), and its boss wave's queued crowd
//   (still about a third of a normal wave) is picked only from it, whatever their minWave or home, so the crew
//   follows it through nemesis swaps and Endless+ deals (crewOf in planWave, src/game/Run.ts). A mini-boss names
//   its escort in MINI_ESCORT: 2–4 arrive with it and the rest of its wave leans three to one their way
//   (escortArrival). Crew and escort feet are ordinary wave feet (never `summoned`, so zombifiable unless `undead`);
//   anything the fight's moves spawn is a summon (g.waves.spawn). A fight that holds the wave's crowd back for its
//   own (Kronos's Hoplites, the Immortal Brute's Immortals: g.spawnsPaused) names no crew or escort. Xerxes's war
//   band marches in at the head of his crew (BAND_BOSSES), and his elephants come from his moves. A boss with no
//   crew keeps the wave's usual crowd. Its info line says who it brings.
// - Play every phase in the boss lab (?dev, ☰ Bosses) on Mild and Hot, and check its cards.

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
