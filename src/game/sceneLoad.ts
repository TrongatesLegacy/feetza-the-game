// The backdrops' scenes, loaded an act at a time. Boot has the Trattoria's scene (the title's room) and every
// backdrop's name (src/art/backdropNames.ts); each other scene is a chunk of its own (src/content/scenes.ts), and so
// is each place peel's window (src/content/places/<location>.ts, which brings its scene along). Nothing may show a
// backdrop or a place's window before its code is in, so everything that does asks for it first:
// - boot waits for the menu's own (a Pizza Legend's table is the First Pizzeria's) and the equipped peel's window;
// - behind the splash, the first stage of a new run or of the saved one; the menu's ways into a run wait for theirs;
// - a run loads this stage's and the next one's from the shop (stageScenes: the place, the arenas, the act's other
//   place for the act peel, memory lane's places at the finale), and the shop's way on waits for the next wave's
//   (waveScenes) if they still aren't in;
// - every place's window behind the splash once the cards' code is in; the Peel Locker asks for them all again as it
//   opens, its thumbnails wait for theirs (placeBaseAsync), and one painted without its window isn't kept.
// A backdrop asked to show before its scene is in (a load that failed, a dev page) keeps the one before it on screen
// until it comes (src/game/BackdropView.ts).

import { BACKDROP_NAMES } from '../art/backdropNames';
import type { BackdropId, LocationId } from '../art/backdrops';
import { PLACE_DEFS } from '../art/peelPlaceDefs';
import { sceneDef } from '../art/registry';
import { LEGACY_FILES, PLACE_FILES, SCENE_FILES } from '../content/scenes';
import { STAGES, WAVES_PER_STAGE } from '../data/stages';
import { backdropFor, bossFor, isMiniWave, locationFor, miniFor, stageIndex, waveInStage } from './Run';

const jobs = new Map<string, Promise<boolean>>();

/** One chunk, once (asked for again after a failure: Chrome fetches it again; Safari and Firefox may keep the failure
 *  until the page loads again, and the backdrop it's for then waits there). */
function loadFile(key: string, files: Record<string, () => Promise<unknown>>): Promise<boolean> {
  const load = files[key];
  if (!load) return Promise.resolve(true);
  let job = jobs.get(key);
  if (!job) {
    job = load().then(
      () => true,
      (e: unknown) => {
        jobs.delete(key);
        console.warn('[scenes] a scene failed to load', key, e);
        return false;
      },
    );
    jobs.set(key, job);
  }
  return job;
}

const sceneFile = (id: BackdropId): string => `./art/scene-${BACKDROP_NAMES[id]?.file ?? id}.ts`;
const placeFile = (loc: string): string => `./places/${loc}.ts`;

/** Is this backdrop's scene in (registered)? */
export const sceneIn = (id: BackdropId): boolean => !!sceneDef(id);

/** Does this place's peel have a window (a place def)? Known from boot, whether or not it's in yet. */
export const hasPlaceFile = (loc: string): boolean => loc === 'trattoria' || placeFile(loc) in PLACE_FILES;

/** Is this place's window in (or has it none)? */
export const placeIn = (loc: string): boolean => !hasPlaceFile(loc) || !!PLACE_DEFS[loc as LocationId];

/** Load a backdrop's scene. True once it's in. */
export function loadScene(id: BackdropId): Promise<boolean> {
  return sceneIn(id) ? Promise.resolve(true) : loadFile(sceneFile(id), SCENE_FILES);
}

/** Load a place's window (and its scene with it). True once both are in. */
export function loadPlace(loc: LocationId): Promise<boolean> {
  if (placeIn(loc)) return loadScene(loc);
  return Promise.all([loadFile(placeFile(loc), PLACE_FILES), loadScene(loc)]).then(([a, b]) => a && b);
}

const all = (ps: Promise<boolean>[]): Promise<boolean> => Promise.all(ps).then((r) => r.every(Boolean));

/** Load these backdrops' scenes. True once they're all in. */
export const loadScenes = (ids: readonly BackdropId[]): Promise<boolean> => all([...new Set(ids)].map(loadScene));

/** Every place with a window (the Trattoria's in boot's code; the rest src/content/places/<location>.ts). */
export const allPlaces = (): LocationId[] => ['trattoria', ...Object.keys(PLACE_FILES).map((k) => k.slice(9, -3) as LocationId)];

/** Load these places' windows (and their scenes). */
export const loadPlaces = (locs: readonly LocationId[]): Promise<boolean> => all([...new Set(locs)].map(loadPlace));

/** Every backdrop's scene and every place's window (the prebuild, the dev tools and the checks; the finale's wall of
 *  peels). */
export const loadAllScenes = (): Promise<boolean> =>
  all([loadScenes(Object.keys(BACKDROP_NAMES) as BackdropId[]), loadPlaces(allPlaces())]);

/** loadScenes for a screen that waits: at most `ms` (then false; they keep loading). */
export function scenesReady(ids: readonly BackdropId[], ms: number): Promise<boolean> {
  if (ids.every(sceneIn)) return Promise.resolve(true);
  let timer = 0;
  return Promise.race([
    loadScenes(ids),
    new Promise<boolean>((r) => {
      // real-time: how long a screen waits for a backdrop's code (a UI timeout, not gameplay)
      timer = window.setTimeout(() => r(false), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

/** The old art of the redrawn scenes, for the before/after page (dev only). */
export const loadLegacyScenes = (): Promise<boolean> => all(Object.keys(LEGACY_FILES).map((k) => loadFile(k, LEGACY_FILES)));

// ——— what a run will show ———

/** Memory lane's places (the finale at the Oven Between Worlds shows one of them a wave: src/game/finale.ts): the
 *  journey's places before it. */
export function memoryPlaces(): LocationId[] {
  const end = STAGES.findIndex((s) => s.location === 'oven');
  const out: LocationId[] = [];
  for (const s of STAGES.slice(0, end < 0 ? STAGES.length : end)) if (!s.dev && !out.includes(s.location)) out.push(s.location);
  return out;
}

const isBackdrop = (id: string): id is BackdropId => id in BACKDROP_NAMES;
/** The finale's stages: memory lane, and the First Pizzeria's wall of the player's peels (their windows). */
const FINALE = new Set<string>(['oven', 'firstpizzeria']);

/** What wave n itself shows: its backdrop, and on a mini-boss's wave the arena he takes the stage over to. */
export function waveScenes(n: number): BackdropId[] {
  const mini = miniFor(n);
  return isMiniWave(n) && isBackdrop(mini) ? [backdropFor(n), mini] : [backdropFor(n)];
}

/** Everything the stage of wave n can show (as this run meets it: Endless+ deals and nemesis stages included): its
 *  place, its boss's arena and a mini-boss's, the act's other place (the act peel's medallion shows both), and at the
 *  finale memory lane's places. */
export function stageScenes(n: number): BackdropId[] {
  const s0 = Math.max(1, n - waveInStage(n) + 1);
  const out: BackdropId[] = [locationFor(s0), bossFor(s0)];
  const mini = miniFor(s0);
  if (isBackdrop(mini)) out.push(mini);
  const other = stageIndex(s0) % 2 ? s0 - WAVES_PER_STAGE : s0 + WAVES_PER_STAGE;
  if (other >= 1) out.push(locationFor(other));
  if (FINALE.has(locationFor(s0))) out.push(...memoryPlaces());
  return [...new Set(out)];
}

/** The places whose windows the stage of wave n can show: its own (its place peel's toast), the act's (the act peel),
 *  and at the finale every one (the wall of peels). */
export function stagePlaces(n: number): LocationId[] {
  const s0 = Math.max(1, n - waveInStage(n) + 1);
  if (FINALE.has(locationFor(s0))) return allPlaces();
  const other = stageIndex(s0) % 2 ? s0 - WAVES_PER_STAGE : s0 + WAVES_PER_STAGE;
  return [locationFor(s0), ...(other >= 1 ? [locationFor(other)] : [])].filter(hasPlaceFile);
}

/** Load the stage of wave n and the one after it (from the shop: in long before they show). Wave n's own first (the
 *  shop's way on waits for them), then the rest (at the finale, memory lane's twenty and every window). */
export function loadAhead(n: number): Promise<boolean> {
  // (what they are, now: a saved run's are read as it meets the journey, asSavedRun, which ends with this call)
  const first = waveScenes(n);
  const rest = [...stageScenes(n), ...stageScenes(n + WAVES_PER_STAGE)];
  const places = stagePlaces(n);
  return loadScenes(first).then((ok) => all([Promise.resolve(ok), loadScenes(rest), loadPlaces(places)]));
}
