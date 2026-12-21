// Dev-only: the content rules CLAUDE.md asks of anything new a player can meet, as a check. `npm run golden` (so
// `npm run check`) runs it on a live Game scene (F.contentProblems()) and fails on any problem:
// - every peel but the Classic has its own ability in ABILITIES (src/game/abilities.ts);
// - every peel has a role and a measured grade (src/game/peelRanks.ts, the table src/data/peelGrades.ts), the table
//   grades no peel that isn't one, and no role override says what the derivation already does;
// - every signature move's words are its Says (src/game/says.ts): no number written into them (each is a slot from
//   its table, the numbers its code reads: src/data/moveNums.ts), every slot in its table, and a move's words read
//   its own move's table;
// - every boss and mini-boss has a fight (src/core/bosses/fights.ts), a `howTo`, and for each phase it names an info
//   line and a phase card (phases past the named ones are ENRAGED: the last card, faster);
// - every place has music and ambience of its own (LOCATION_MUSIC, LOCATION_AMBIENCE in src/game/Run.ts: its first
//   track is its own and exists), and every boss its own music (`music_boss_<id>`);
// - a foot whose name says it's undead (a ghost, a zombie, a skeleton, a mummy…) is marked `undead` (or is a boss's
//   fight piece), so no zombify path can take it;
// - every Legendary pizza has its act, its look (LEGEND_LOOK), its aura and signature on the table (AURAS, SIGNATURES),
//   its show-piece peel (LEGEND_PEEL) and, if it's a milestone's, its milestone. (Its STATS tile is the effects audit's:
//   src/devEffectsAudit.ts.)
// - every backdrop's row in src/art/backdropNames.ts names the scene file that registers it, with the name and
//   subtitle its scene's info has; every scene file is a backdrop's; every place peel's window is registered by its
//   own file in src/content/places/ (a backdrop or window registered from elsewhere would load at the wrong time, or
//   never: the dev pages load them all, a player's game only what it shows);
// What the types already hold isn't repeated here: a place's peel look (PLACE_LOOK) and an event's label, goal and look
// (EVENT_LABEL, EVENT_NEED, EVENT_LOOK) are Records over the ids, and zombified peels are made for exactly the feet
// zombifiableType allows.

import { cardArtProblems } from './game/cardArt';
import { LEGEND_PEEL } from './art/peelPizza';
import { PIZZAS } from './content/pizzaData';
import { FIGHTS } from './core/bosses/fights';
import { FEET, howToFor } from './data/feet';
import { MILESTONES } from './data/meta';
import { Route } from './data/pizzaNames';
import { Rarity } from './data/rarity';
import { STAGES } from './data/stages';
import { ABILITIES, peelsWithoutAbility } from './game/abilities';
import { MOVE_N } from './data/moveNums';
import { saysProblems } from './game/says';
import { bossPhaseInfo } from './game/bosses';
import { LEGEND_LOOK } from './game/legendary';
import { NEMESES } from './game/nemesis';
import { AURAS, SIGNATURES } from './game/pizzaAlive';
import { PEELS } from './game/peels';
import { peelRankProblems } from './game/peelRanks';
import { LOCATION_AMBIENCE, LOCATION_MUSIC } from './game/Run';
import { audio } from './systems/audio';
import { TITLE_AUDIO, isBootAudio } from './systems/audioGroups';
import { BACKDROP_NAMES } from './art/backdropNames';
import type { BackdropId, LocationId } from './art/backdrops';
import { PLACE_DEFS } from './art/peelPlaceDefs';
import { sceneDef } from './art/registry';
import { PLACE_FILES, SCENE_FILES } from './content/scenes';
import { registrants } from './game/packTrace';

/** The most phases a fight can reach: Inferno's 4 (mini-bosses one fewer), one more once the journey loops. Some
 *  fights name their phases for the count they're set up with (setPhases). */
const MAX_PHASES = { boss: 5, mini: 4 };

/** Mini-bosses from before every fight had music of its own: they play their place's. Never add to this list. */
const SHARES_PLACE_MUSIC = new Set(['headwaiter', 'sweep', 'sandcastle', 'shortorder', 'iceskate', 'ufotoe', 'doughboy', 'pigeonking', 'jellyfish', 'milkshake', 'lumberjack', 'poltergeist']);

/** Places still waiting for a track of their own (they play the next in their list): take one off when it lands. */
const NO_OWN_TRACK_YET = new Set<string>();

/** Words in a foot's id or name that mean it's undead or not quite alive. */
const UNDEAD_WORDS = /ghost|zombie|skelet|mumm|undead|spectr|wraith|phantom|poltergeist|lich|vampir|banshee|revenant|immortal|skull/i;

export function contentProblems(): string[] {
  const out: string[] = [];
  // ——— peels ———
  for (const id of peelsWithoutAbility(PEELS.map((p) => p.id))) out.push(`peel ${id} has no ability (it falls back to the Peel Slam): add it to ABILITIES in src/game/abilities.ts`);
  out.push(...peelRankProblems(PEELS.map((p) => p.id)));
  // ——— topping card art (src/game/cardArt.ts): a scene for no topping, a focus off its frame, motion without live
  // code. Toppings with no art yet aren't a problem until the last one is drawn (F.cardArtAudit's [cards] line)
  out.push(...cardArtProblems());
  // ——— signature words ———
  for (const p of PEELS) {
    const a = ABILITIES[p.id];
    const move = a?.acts.find((x) => x.a === 'move');
    if (!a || !move || move.a !== 'move') continue;
    if (!a.says) {
      out.push(`peel ${p.id}'s signature has no Says: its words are its move's numbers (src/game/says.ts)`);
      continue;
    }
    for (const m of saysProblems(a.says)) out.push(`peel ${p.id}'s signature words: ${m}`);
    // (a move's words read its own move's numbers, or a variant's merged with its base's)
    const own = (MOVE_N as Record<string, object>)[move.id.replace(/^endgame_/, '')];
    if (own && !Object.keys(own).every((k) => k in a.says!.move.n)) out.push(`peel ${p.id}'s signature words don't read its move's numbers (MOVE_N.${move.id})`);
  }
  // ——— bosses and mini-bosses ———
  for (const f of FEET.filter((x) => x.boss || x.mini)) {
    if (!howToFor(f)) out.push(`${f.mini ? 'mini-boss' : 'boss'} ${f.id} has no howTo (src/content/feet/)`);
    if (!FIGHTS[f.id]) {
      out.push(`${f.mini ? 'mini-boss' : 'boss'} ${f.id} has no fight in src/core/bosses/fights.ts`);
      continue;
    }
    const n = f.mini ? MAX_PHASES.mini : MAX_PHASES.boss;
    const b = bossPhaseInfo(f.id, n)!;
    if (!b.names.length) out.push(`${f.id} names no phase (its brain's names)`);
    for (let i = 0; i < Math.min(b.names.length, b.fixed ?? n); i++) {
      const what = `${f.id} phase ${i + 1} (${b.names[i]})`;
      if (!b.info[i]) out.push(`${what} has no info line (its brain's info)`);
      if (!b.cards?.[i]) out.push(`${what} has no phase card (its brain's cards)`);
    }
  }
  // ——— places and their music ———
  const firsts = (table: Record<string, string[]>, what: string) => {
    const by = new Map<string, string>();
    for (const [loc, keys] of Object.entries(table)) {
      const k = keys[0];
      if (NO_OWN_TRACK_YET.has(`${what}:${loc}`)) continue;
      if (!k || !audio.has(k)) out.push(`place ${loc} has no ${what} of its own (its first track ${k ?? '(none)'} isn't in public/audio)`);
      else if (by.has(k)) out.push(`place ${loc} reuses ${by.get(k)}'s ${what} (${k}): every place has its own`);
      else by.set(k, loc);
    }
  };
  firsts(LOCATION_MUSIC, 'music');
  firsts(LOCATION_AMBIENCE, 'ambience');
  const fights = new Set<string>();
  for (const s of STAGES) if (!s.dev) fights.add(s.boss).add(s.mini);
  for (const nm of NEMESES) for (const id of [nm.boss, nm.mini]) if (id) fights.add(id);
  for (const id of fights) if (!SHARES_PLACE_MUSIC.has(id) && !audio.has(`music_boss_${id}`)) out.push(`fight ${id} has no music of its own (music_boss_${id})`);
  // ——— the title's sounds (src/systems/audioGroups.ts): each a core sound with its file, so it's in the title's
  // pack
  for (const k of TITLE_AUDIO) if (!audio.has(k) || !isBootAudio(k)) out.push(`TITLE_AUDIO's ${k} ${audio.has(k) ? "isn't a core sound (it would load on demand, not before the splash)" : 'has no file in public/audio'}`);
  // ——— backdrops' scenes and the place peels' windows (they load an act at a time: src/game/sceneLoad.ts) ———
  out.push(...backdropProblems());
  // ——— the undead are marked ———
  for (const f of FEET) if (!f.undead && !f.summoned && !f.boss && !f.mini && (UNDEAD_WORDS.test(f.id) || UNDEAD_WORDS.test(f.name))) out.push(`foot ${f.id} (${f.name}) sounds undead but isn't marked undead: mark it (src/content/feet/) so nothing zombifies it`);
  // ——— Legendaries ———
  for (const p of PIZZAS) {
    if (p.rarity !== Rarity.Legendary) continue;
    const miss = [
      !p.act && 'its act',
      !LEGEND_LOOK[p.id] && 'LEGEND_LOOK (src/game/legendary.ts)',
      !AURAS[p.id] && 'an aura (AURAS, src/game/legendAuras*.ts)',
      !SIGNATURES[p.id] && 'a signature (SIGNATURES, src/game/legendAuras*.ts)',
      !LEGEND_PEEL[p.id] && 'a show-piece peel (LEGEND_PEEL, src/content/art/legend-peels-*.ts)',
      p.route === Route.Milestone && !MILESTONES.some((m) => m.pizza === p.id) && 'its milestone (MILESTONES, src/data/meta.ts)',
    ].filter(Boolean);
    if (miss.length) out.push(`Legendary ${p.id} has no ${miss.join(', ')}`);
  }
  return out;
}

/** Backdrops and windows: each loads from the file its loader asks for (src/game/sceneLoad.ts), with the name boot
 *  has for it. The dev pages have every one in (src/main.ts), so a registration's own files (src/game/packTrace.ts)
 *  say which file it came from. */
function backdropProblems(): string[] {
  const out: string[] = [];
  const fileOf = (reg: string): Set<string> => registrants.get(reg) ?? new Set();
  const files = new Set(Object.values(BACKDROP_NAMES).map((r) => r.file));
  for (const [id, row] of Object.entries(BACKDROP_NAMES) as [BackdropId, (typeof BACKDROP_NAMES)[BackdropId]][]) {
    const path = `src/content/art/scene-${row.file}.ts`;
    if (row.file !== 'trattoria' && !(`./art/scene-${row.file}.ts` in SCENE_FILES)) out.push(`backdrop ${id}: its scene file ${path} isn't there (src/art/backdropNames.ts)`);
    const def = sceneDef(id);
    if (!def) {
      out.push(`backdrop ${id} has no scene registered (src/art/backdropNames.ts names ${path})`);
      continue;
    }
    if (!fileOf(`scenes/${id}`).has(path)) out.push(`backdrop ${id} is registered by ${[...fileOf(`scenes/${id}`)].join(', ') || 'another file'}, not ${path} (src/art/backdropNames.ts): its loader would load the wrong file`);
    if (def.info.name !== row.name || def.info.subtitle !== row.subtitle) out.push(`backdrop ${id}: its scene's info says "${def.info.name}" / "${def.info.subtitle}", boot's name for it (src/art/backdropNames.ts) "${row.name}" / "${row.subtitle}"`);
  }
  for (const key of Object.keys(SCENE_FILES)) if (!files.has(key.slice(12, -3))) out.push(`scene file src/content/art/${key.slice(6)} is no backdrop's: give it a row in src/art/backdropNames.ts`);
  const places = ['trattoria', ...Object.keys(PLACE_FILES).map((k) => k.slice(9, -3))];
  for (const loc of places) {
    if (!(loc in BACKDROP_NAMES)) out.push(`place window src/content/places/${loc}.ts is for no backdrop`);
    else if (!PLACE_DEFS[loc as LocationId]) out.push(`place window src/content/places/${loc}.ts registers no window for ${loc} (registerPlace)`);
  }
  for (const loc of Object.keys(PLACE_DEFS)) {
    if (!places.includes(loc)) out.push(`place ${loc}'s window is registered by ${[...fileOf(`placeDefs/${loc}`)].join(', ') || 'another file'}: it belongs in src/content/places/${loc}.ts`);
    else if (!fileOf(`placeDefs/${loc}`).has(`src/content/places/${loc}.ts`)) out.push(`place ${loc}'s window is registered by ${[...fileOf(`placeDefs/${loc}`)].join(', ')}, not src/content/places/${loc}.ts`);
  }
  return out;
}
