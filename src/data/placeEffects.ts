// What a place changes about play, declared as effects (Effect.Stat on the place's stats, Section.Place in
// src/effects/stats.ts): Act 9's home ground for the Greek god peels, Tartarus's whirlpool. A place's effects go into
// the run's ledger with Source.Place(id) while the run is there (src/core/build.ts), so STATS shows them; the core reads
// them by placeStats(id): the place's effects alone, worked out through a ledger of their own. A number a place changes
// lives here, never in the core. Most places change nothing: they declare no effects.

import { Effect, Op, Phase, Stat, Unit, applyAll, type EffectData } from '../effects';
import { Ledger } from '../effects/ledger';
import { Source } from '../effects/source';
import type { LocationId } from '../art/backdrops';
import type { Stats } from './upgrades';

/** Home ground: a Greek god peel's ability (its own actions' damage, burns, chains, throws, marks, heals, shields,
 *  freshening and tips: src/core/acts/act9.ts homeGroundActs) and its damage (src/core/godMoves.ts) are 10% stronger in
 *  the Labyrinth and Tartarus, and at the Hot Gates, which stand in for the Labyrinth when King Leonidas is the run's
 *  peel (src/game/nemesis.ts). */
const homeGround = (): EffectData => Effect.Stat(
  Stat.HomeGround,
  Op.Add(Unit.Percent(10)),
);

/** The places that change play, and how (declared on first use, like the heats': src/data/heatEffects.ts). */
function declare(): Partial<Record<LocationId, readonly EffectData[]>> {
  return {
    labyrinth: [
      homeGround(),
    ],
    tartarus: [
      homeGround(),
      // Charybdis: in Tartarus, 40% of the wave events are the whirlpool (not in its mini-boss or boss wave)
      Effect.Stat(
        Stat.Charybdis,
        Op.Add(Unit.Chance(40)),
      ),
    ],
    hotgates: [
      homeGround(),
    ],
  };
}

let table: Partial<Record<LocationId, readonly EffectData[]>> | null = null;

/** A place's effects, as declared (none for most). */
export function placeEffects(id: LocationId | null): readonly EffectData[] {
  return (id && (table ??= declare())[id]) || [];
}

const resolved = new Map<LocationId | null, Stats>();

/** A place's numbers: its effects alone, through a ledger of their own (the run's ledger has them too, with
 *  Source.Place, for STATS). Read only the place's stats from it. */
export function placeStats(id: LocationId | null): Stats {
  let s = resolved.get(id);
  if (s) return s;
  const L = new Ledger();
  if (id) applyAll(placeEffects(id), { ledger: L, source: Source.Place(id), phase: Phase.Build });
  s = L.resolve({ peels: 0, forgeWaves: 0, bosses: 0, kinds: 0, wave: 0 }).stats;
  resolved.set(id, s);
  return s;
}
