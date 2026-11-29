// The night stages, written once (data: only the stages and the nemesis table, src/game/nemesis.ts, under it): the places whose backdrops are a night sky (or no sky at all, deep
// underground), and their boss arenas. Batpeel's Signal shows on them, Moon Knife's Moonlit and his goal count them,
// the Nyx god's passive reads them, and Midnight Slice marks every foot on them (docs/pizza-plan.md, section 19).
// Indoor stages with a daytime or no view don't count. The nemesis places that stand in for a night stage count too:
// Batpeel's Goth-Ham Rooftops (with Bunion's and the Jokester's arenas) for Metropizza, the Cheetoe's Night
// Conservatory on Metropizza's roofs, and Kronos's and Zeus's arenas in Tartarus.
//
// (Night Shift's +20%, Cond.Night, keeps its own three places: Space, Old Town and the Cellar. It's older than this list
// and changing it would change the game; section 19 notes it.)

import { NEMESES } from '../game/nemesis';
import { STAGES } from './stages';

/** The journey's night places, by location (their boss arenas count too: NIGHT_PLACES). */
export const NIGHT_STAGES = ['lodge', 'space', 'oldtown', 'cellar', 'metropizza', 'jotunheim', 'tartarus', 'firstpizzeria'];

/** Every place and arena id that's night: the night stages' locations and boss arenas, and the nemesis places and
 *  arenas that stand in for them. A backdrop's id is looked up here (backdropFor in src/game/Run.ts). */
export const NIGHT_PLACES = new Set<string>([
  ...STAGES.filter((st) => NIGHT_STAGES.includes(st.location)).flatMap((st) => [st.location, st.boss as string]),
  // Batpeel's Goth-Ham, in place of Metropizza Rooftops
  ...NEMESES.filter((n) => n.peels.includes('hero:batpeel')).flatMap((n) => [n.location, n.mini, n.boss].filter((id): id is string => !!id)),
  // the nemesis arenas on night stages (Tartarus, Metropizza Rooftops)
  'titanking', 'zeus', 'cheetoe',
]);

/** The night stages' names as a player knows them (for a card's tip or a STATS tile), in journey order. */
export const NIGHT_STAGE_NAMES: Record<(typeof NIGHT_STAGES)[number], string> = {
  lodge: 'Alpine Lodge',
  space: 'Orbital Pizzeria',
  oldtown: 'Old Town Rooftops',
  cellar: 'Haunted Cellar',
  metropizza: 'Metropizza Rooftops',
  jotunheim: 'Jotunheim Ice Fields',
  tartarus: 'Tartarus',
  firstpizzeria: 'The First Pizzeria',
};

/** "Alpine Lodge, Orbital Pizzeria, … and The First Pizzeria". */
export const nightStageList = (): string => {
  const ns = NIGHT_STAGES.map((id) => NIGHT_STAGE_NAMES[id] ?? id);
  return `${ns.slice(0, -1).join(', ')} and ${ns[ns.length - 1]}`;
};
