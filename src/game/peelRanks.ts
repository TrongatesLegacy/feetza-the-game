// Peel ranks: each peel's role (its main job: Attack, Defence, Control or Economy) and its grade within that role
// (D, C, B, A, S, and a rare EX above S for the very top). Both are display only: the Peel Locker's badges and
// filters read them, the game never does.
//
// - The role is worked out from what the peel's ability declares (src/game/abilities.ts), as the item roles are
//   (src/data/itemRoles.ts): the first thing its own part does (its first action, or an always-on ability's first
//   stat) files it, by the item role that action or stat has (ITEM_ROLE below), with three readings of a peel's own:
//   a part that goes off when a foot stomps is Defence whatever it does (as the items' stomp defences are Sustain), a
//   mark (feet take more damage) is Attack, and a knockback that rides on a hit says nothing. A hero's or a god's signature is a
//   hand-built move, so its role is MOVE_ROLE's (a new move doesn't compile without one). ROLE_OVERRIDE is for an
//   ability the first action reads wrong, each with its reason.
// - The grade is measured with the balance sim and stored, never worked out at runtime: src/data/peelGrades.ts, made
//   by scripts/peel-ranks/run.mjs (its header says how the runs are scored and how to regenerate it).
//
// `npm run golden` (so `npm run check`) fails on a peel with no role or no grade, a grade for a peel that doesn't
// exist, or an override the derivation already agrees with (src/devContentAudit.ts, peelRankProblems).

// (the peels and their abilities first: run as Node's entry, src/data/itemRoles.ts must come after them)
import { CRUST_TOP, peelData } from '../data/peelDefs';
import { ABILITIES, abilityKey, type Ability } from './abilities';
import { Role, actionRole, statRole } from '../data/itemRoles';
import { PEEL_GRADES, type PeelGrade } from '../data/peelGrades';
import type { MoveId } from '../data/moveNames';

export type { PeelGrade } from '../data/peelGrades';

export const PeelRole = {
  Attack: 'attack',
  Defence: 'defence',
  Control: 'control',
  Economy: 'economy',
} as const;
export type PeelRole = (typeof PeelRole)[keyof typeof PeelRole];

/** The roles in the locker's order, with their names. */
export const PEEL_ROLES: readonly [PeelRole, string][] = [
  [PeelRole.Attack, 'Attack'],
  [PeelRole.Defence, 'Defence'],
  [PeelRole.Control, 'Control'],
  [PeelRole.Economy, 'Economy'],
];

/** The grades, best first. */
export const PEEL_GRADE_ORDER: readonly PeelGrade[] = ['EX', 'S', 'A', 'B', 'C', 'D'];

/** An item role as a peel's: hits and the meter are Attack, sustain is Defence, the shop and events are Economy. */
const ITEM_ROLE: Record<Role, PeelRole | null> = {
  [Role.Damage]: PeelRole.Attack,
  [Role.Auto]: PeelRole.Attack,
  [Role.Peel]: PeelRole.Attack,
  [Role.Control]: PeelRole.Control,
  [Role.Sustain]: PeelRole.Defence,
  [Role.Economy]: PeelRole.Economy,
  [Role.Shop]: PeelRole.Economy,
  [Role.Events]: PeelRole.Economy,
  // (a pizza's own families: no peel declares one)
  [Role.Tradeoffs]: null,
  [Role.Borrowers]: null,
};

const A = PeelRole.Attack;
const D = PeelRole.Defence;
const C = PeelRole.Control;
const E = PeelRole.Economy;

/** Each hero's and god's signature move by its main job (the move is code, so it can't be read). */
const MOVE_ROLE: Record<MoveId, PeelRole> = {
  aceHigh: A,
  aegis: D,
  allfather: A,
  allfatherAscended: A,
  awesomeMix: C,
  backwards: C,
  berserker: A,
  bigGun: A,
  binaryMode: A,
  bog: C,
  boomTube: C,
  boxingArrow: C,
  bulkSmash: A,
  callDeep: A,
  chaosHex: C,
  charm: C,
  construct: A,
  cosmicBoard: A,
  crescentStorm: A,
  darkFalls: A,
  dive: A,
  divineFeast: A,
  earthshaker: A,
  endgame_awesomeMix: C,
  endgame_bigGun: A,
  endgame_binaryMode: A,
  endgame_bulkSmash: A,
  endgame_chaosHex: C,
  endgame_giantSize: A,
  endgame_iAmCrust: C,
  endgame_kinetic: A,
  endgame_redLedger: C,
  endgame_stingSwarm: A,
  endgame_timeStone: D,
  endgame_trickQuiver: A,
  escrima: A,
  falconCloak: A,
  flameOn: A,
  foresight: D,
  forge: A,
  ghostSparta: A,
  giantSize: A,
  gjallarhorn: C,
  goldenApples: D,
  goldenBoar: A,
  halfDeath: A,
  harvest: D,
  hearth: D,
  heatVision: A,
  heatVisionPrime: A,
  heist: E,
  holdHotGates: D,
  holdTheLine: D,
  huntersMoon: A,
  iAmCrust: C,
  iceSlide: C,
  kinetic: A,
  lasso: C,
  lassoQueen: C,
  maxEffort: A,
  messenger: A,
  mischief: D,
  nightFalls: A,
  nightfall: C,
  nutParade: A,
  oathTyr: A,
  objection: C,
  opticBlast: A,
  overload: A,
  penance: A,
  queensDecree: D,
  radarSense: A,
  radiance: D,
  redLedger: C,
  revel: C,
  saga: A,
  scarab: A,
  seaWind: C,
  shapeShift: A,
  shazamozza: A,
  shieldBounce: A,
  shieldLiberty: A,
  sidekick: A,
  spartaaa: A,
  speedForce: C,
  sponsored: A,
  springReturns: D,
  stingSwarm: A,
  stormFront: A,
  stretch: A,
  stretchSmack: A,
  suitUp: A,
  suitUpInfinity: A,
  sunChariot: A,
  thunderGod: A,
  thunderUnleashed: A,
  timeStone: D,
  trickQuiver: A,
  underworld: A,
  victoryWings: E,
  warCry: A,
  webCeiling: C,
  webSymbiote: C,
  winterHunt: C,
  wrathOlympus: A,
  wrathUnbound: A,
};

/** Abilities (by ABILITIES key) whose first action reads wrong, with the reason. Keep it short: an entry the
 *  derivation already agrees with is reported by the check. */
const ROLE_OVERRIDE: Record<string, [PeelRole, string]> = {
  'foot:zombie': [C, 'Zombie Outbreak declares nothing of its own: its smacks turn feet into friendly zombies that hold still'],
  'foot:cowboy': [C, 'its throw is a lasso that ropes two feet together and stuns them'],
  'boss:clownking': [C, 'its pies stun and blind feet, so their next stomp misses'],
  'pizza:firstbake': [A, 'its freshness comes first, but its slam is a burn and a 5× hit'],
};

/** The role an ability's declaration gives it (null: nothing it declares says). */
export function derivedRole(a: Ability): PeelRole | null {
  const move = a.own.acts.find((x) => x.a === 'move');
  if (move && move.a === 'move') return MOVE_ROLE[move.id] ?? null;
  if (a.own.kind === 'stomp') return PeelRole.Defence;
  const acts = a.own.acts.map((x) => (x.a === 'mark' ? PeelRole.Attack : ITEM_ROLE[actionRole(x) ?? Role.Tradeoffs]));
  const hits = acts.includes(PeelRole.Attack);
  for (let i = 0; i < acts.length; i++) {
    // (a knockback with a hit is the hit's)
    if (hits && a.own.acts[i].a === 'knock') continue;
    if (acts[i]) return acts[i];
  }
  for (const s of a.own.stats ?? []) {
    const r = ITEM_ROLE[statRole(s.stat)];
    if (r) return r;
  }
  return null;
}

/** A peel's ability key for ranking (a shiny shares its base's; a zombified foot's is its own: it adds the outbreak). */
export const rankKey = (peelId: string): string => abilityKey(peelId);

/** A peel's role (null: none, which the check reports). */
export function peelRole(peelId: string): PeelRole | null {
  const k = rankKey(peelId);
  if (ROLE_OVERRIDE[k]) return ROLE_OVERRIDE[k][0];
  // (a zombified foot's peel files with its foot's: the outbreak rides on top of its own ability)
  const base = k.startsWith('zombie:') ? `foot:${k.slice(7)}` : k;
  if (ROLE_OVERRIDE[base]) return ROLE_OVERRIDE[base][0];
  const a = ABILITIES[base];
  return a ? derivedRole(a) : null;
}

/** A peel's measured grade (undefined: none yet, which the check reports). */
export function peelGrade(peelId: string): PeelGrade | undefined {
  return PEEL_GRADES[peelId]?.[0];
}

/** What's wrong with the ranks of these peels: one with no role or no grade, a grade for a peel that isn't one, an
 *  override the derivation already agrees with. */
export function peelRankProblems(ids: readonly string[]): string[] {
  const out: string[] = [];
  for (const id of ids) {
    if (!peelRole(id)) out.push(`peel ${id} has no role: give its ability's first action a role (src/data/itemRoles.ts) or add it to ROLE_OVERRIDE (src/game/peelRanks.ts)`);
    const graded = PEEL_GRADES[id];
    if (!graded) out.push(`peel ${id} has no grade: regenerate src/data/peelGrades.ts (node scripts/peel-ranks/run.mjs)`);
    // (a grade is a rank within a role: one graded in another role is out of date)
    else if (peelRole(id) && graded[1] !== peelRole(id)) out.push(`peel ${id} was graded as ${graded[1]}, but its role is ${peelRole(id)} now: re-grade (node scripts/peel-ranks/run.mjs --grade-only)`);
  }
  const known = new Set(ids);
  for (const id of Object.keys(PEEL_GRADES)) if (!known.has(id)) out.push(`src/data/peelGrades.ts grades ${id}, which isn't a peel: regenerate it`);
  for (const [k, [role]] of Object.entries(ROLE_OVERRIDE)) {
    const a = ABILITIES[k];
    if (!a) out.push(`ROLE_OVERRIDE names ${k}, which has no ability`);
    else if (derivedRole(a) === role) out.push(`ROLE_OVERRIDE's ${k} is what its declaration already says: take it out`);
  }
  return out;
}

/** The economy's chase peel (.claude/plans/peel-strength.md): the Sole Proprietor's Hostile Takeover, graded EX when it
 *  scores top of the economy role (scripts/peel-ranks/run.mjs). */
export const ECONOMY_TOP = 'boss:soleprop';

/** Every peel's rank inputs, in the locker's order (scripts/peel-ranks/run.mjs reads them in Node): its id, group,
 *  ranking key and role, and whether it's the top of the crust ladder or the economy's chase peel (which can grade EX). */
export function rankInputs(): { id: string; group: string; key: string; role: PeelRole | null; crustTop: boolean; economyTop: boolean }[] {
  return peelData().map((p) => ({ id: p.id, group: p.group, key: rankKey(p.id), role: peelRole(p.id), crustTop: p.id === CRUST_TOP, economyTop: p.id === ECONOMY_TOP }));
}
