// Each heat's numbers, declared as effects (Effect.Stat on the heat's stats, Section.Heat in src/effects/stats.ts):
// feet health, speed and count, tips and crusts, automatic damage, boss phases, Freshness and Rebake, momentum, and the
// wave crowd. A heat's effects go into the run's ledger with Source.Heat(id) (Run.buildLedger), so STATS shows them
// like any item's ("Hot: feet health ×1.3"); the core reads them by heatStats(id): the heat's effects alone, worked
// out through a ledger of their own (the same numbers, whatever the build). A number a heat changes lives here, never
// in the core. Regular is the game as designed: its multipliers are the stats' bases, so it declares none of them.
//
// (Declared on first use: src/effects/when.ts reads Freshness through here, so this module is in the effects' own
// import cycle and can't make effects as it loads.)

import { Effect, Op, Phase, Stat, Unit, applyAll, type EffectData } from '../effects';
import { Ledger } from '../effects/ledger';
import { Source } from '../effects/source';
import type { Stats } from './upgrades';
import type { HeatId } from './difficulty';

/** The wave crowd's numbers every hot heat shares (Hot, Extra Hot and Inferno each add their hover time and lane
 *  hopping): lanes cap how many feet are on screen, so the hotter heats get their pressure from tempo instead.
 *  `deepHp`: the foot health each wave past DEEP_FROM adds, in percent (Hot's own is steeper); `lateGuard`: how much more
 *  often shield feet come for each wave past LATE_GUARD_FROM, in percent. */
const fullCrowd = (deepHp: number, lateGuard: number): EffectData[] => [
  Effect.Stat(
    Stat.CrowdPerWave,
    Op.Set(Unit.Amount(2.1)),
  ),
  Effect.Stat(
    Stat.CrowdCap,
    Op.Set(Unit.Count(999)),
  ),
  Effect.Stat(
    Stat.AliveCap,
    Op.Set(Unit.Count(12)),
  ),
  Effect.Stat(
    Stat.SpawnGap,
    Op.Set(Unit.Seconds(0.32)),
  ),
  Effect.Stat(
    Stat.SpeedCap,
    Op.Set(Unit.Mult(1.85)),
  ),
  Effect.Stat(
    Stat.EliteCap,
    Op.Set(Unit.Chance(30)),
  ),
  Effect.Stat(
    Stat.DeepGrowth,
    Op.Set(Unit.Percent(50)),
  ),
  // (0.13 a wave, was 0.06: the late shop's sinks, src/data/prices.ts, turn the tips Acts 7–10 used to bank into
  // power, so their feet keep pace and the hot heats stay tense to wave 100; Hot banked the most, so it gains the most
  // and climbs the steepest)
  Effect.Stat(
    Stat.DeepHp,
    Op.Set(Unit.Percent(deepHp)),
  ),
  // (from wave 71 the crowd leans towards its shield feet, the Dwarf-Forged Boots from wave 74, the Spartans and the
  // Skeleton Hoplites in Act 9: what fires by itself can't break a shield, so a late build that clears everything on
  // its own has to smack. ×3 by wave 90 on Hot, ×5 on the hotter heats. Pressure from what comes, not more health:
  // past Hot's 0.20 its feet would outlast Extra Hot's; more elites did nothing)
  Effect.Stat(
    Stat.LateGuard,
    Op.Set(Unit.Percent(lateGuard)),
  ),
  Effect.Stat(
    Stat.SummonGap,
    Op.Set(Unit.Seconds(6.5)),
  ),
];

/** Selling (src/game/sellPrice.ts): on Hot and hotter a sale pays half what you paid, not three quarters (the stat's
 *  base, Mild's and Regular's). Sell bonuses (Stat.SellRate) add to it. */
const halfSales = (): EffectData[] => [
  Effect.Stat(
    Stat.HeatSell,
    Op.Set(Unit.Percent(50)),
  ),
];

/** Every heat's effects. */
function declare(): Record<HeatId, readonly EffectData[]> {
  return {
    // Mild: slower, softer feet; Freshness off; the crowd grows slower and stops sooner, so a Mild run is hard to lose
    mild: [
      Effect.Stat(
        Stat.HeatHp,
        Op.Mul(Unit.Mult(0.7)),
      ),
      Effect.Stat(
        Stat.HeatSpeed,
        Op.Mul(Unit.Mult(0.85)),
      ),
      Effect.Stat(
        Stat.HeatCount,
        Op.Mul(Unit.Mult(0.8)),
      ),
      // (×1.4, was ×1.2: Mild's fewer feet (×0.8, its crowd capped at 40, fewer elites) earned it less than Regular,
      // 10–20% less through waves 11–30 and less still later on (veteran runs: 0.7 of Regular's past wave 70); now
      // about as much a wave, and a little more early)
      Effect.Stat(
        Stat.HeatTips,
        Op.Mul(Unit.Mult(1.4)),
      ),
      Effect.Stat(
        Stat.HeatCrusts,
        Op.Mul(Unit.Mult(0.5)),
      ),
      // (×0.5, as Regular's, was ×0.35: a casual player leans on the toppings; with the longer hover below, a casual
      // player's Mild wins went from 12 runs in 36 to 25)
      Effect.Stat(
        Stat.AutoDmg,
        Op.Mul(Unit.Mult(0.5)),
      ),
      Effect.Stat(
        Stat.BossPhases,
        Op.Set(Unit.Count(2)),
      ),
      Effect.Stat(
        Stat.FreshDrain,
        Op.Cut(Unit.Percent(100)),
      ),
      Effect.Stat(
        Stat.MomentumFloor,
        Op.Set(Unit.Percent(15)),
      ),
      Effect.Stat(
        Stat.MomentumDrain,
        Op.Set(Unit.Seconds(6)),
      ),
      Effect.Stat(
        Stat.MomentumGrace,
        Op.Set(Unit.Seconds(2.5)),
      ),
      Effect.Stat(
        Stat.CrowdPerWave,
        Op.Set(Unit.Amount(1.1)),
      ),
      Effect.Stat(
        Stat.CrowdCap,
        Op.Set(Unit.Count(40)),
      ),
      Effect.Stat(
        Stat.AliveCap,
        Op.Set(Unit.Count(6)),
      ),
      Effect.Stat(
        Stat.SpawnGap,
        Op.Set(Unit.Seconds(0.8)),
      ),
      Effect.Stat(
        Stat.SpeedCap,
        Op.Set(Unit.Mult(1.4)),
      ),
      Effect.Stat(
        Stat.EliteCap,
        Op.Set(Unit.Chance(10)),
      ),
      // (×1.6, was ×1.35: a casual player (a smack every 450 ms, 3 in 4 landing) won 12 Mild runs in 36, losing to the
      // early bosses and mini-bosses (Ironheel, the Clown King, T-Rex Toes, the Colossus) before the run's toppings
      // took over; past wave 30 none lost. More time before each dive rather than softer feet: a Legendary's damage is
      // set against Mild's feet health)
      Effect.Stat(
        Stat.HoverMul,
        Op.Set(Unit.Mult(1.6)),
      ),
      Effect.Stat(
        Stat.DeepGrowth,
        Op.Set(Unit.Percent(20)),
      ),
      Effect.Stat(
        Stat.DeepHp,
        Op.Set(Unit.Percent(10)),
      ),
      // (13 s, was 6.5 s as every heat's: a boss calls in a minion every so often, so the longer a fight runs the more
      // feet it brings, and a relaxed player's slow fights bled the most: Ironheel's robots, T-Rex Toes' snacks. The
      // sim's casual bot won 52% of Mild journeys, 65% with Act 1's softer walls and Regular's 10 s, 71% at 13 s; the
      // hotter heats keep 6.5 s, fullCrowd)
      Effect.Stat(
        Stat.SummonGap,
        Op.Set(Unit.Seconds(13)),
      ),
    ],
    // Regular: the game as designed
    regular: [
      Effect.Stat(
        Stat.AutoDmg,
        Op.Mul(Unit.Mult(0.5)),
      ),
      Effect.Stat(
        Stat.BossPhases,
        Op.Set(Unit.Count(3)),
      ),
      Effect.Stat(
        Stat.MomentumFloor,
        Op.Set(Unit.Percent(12)),
      ),
      Effect.Stat(
        Stat.MomentumDrain,
        Op.Set(Unit.Seconds(4)),
      ),
      Effect.Stat(
        Stat.MomentumGrace,
        Op.Set(Unit.Seconds(2)),
      ),
      Effect.Stat(
        Stat.CrowdPerWave,
        Op.Set(Unit.Amount(1.6)),
      ),
      Effect.Stat(
        Stat.CrowdCap,
        Op.Set(Unit.Count(60)),
      ),
      Effect.Stat(
        Stat.AliveCap,
        Op.Set(Unit.Count(9)),
      ),
      Effect.Stat(
        Stat.SpawnGap,
        Op.Set(Unit.Seconds(0.5)),
      ),
      Effect.Stat(
        Stat.SpeedCap,
        Op.Set(Unit.Mult(1.65)),
      ),
      Effect.Stat(
        Stat.EliteCap,
        Op.Set(Unit.Chance(20)),
      ),
      Effect.Stat(
        Stat.HoverMul,
        Op.Set(Unit.Mult(1.15)),
      ),
      Effect.Stat(
        Stat.LaneSwitchWave,
        Op.Set(Unit.Count(20)),
      ),
      Effect.Stat(
        Stat.DeepGrowth,
        Op.Set(Unit.Percent(35)),
      ),
      // (its deep health ramp is 0.08 a wave: 0.05, then 0.04 once Act 9's tougher feet made waves 81–90 the wall, and
      // 0.08 with the late shop's sinks, src/data/prices.ts, which turn tips into power)
      Effect.Stat(
        Stat.DeepHp,
        Op.Set(Unit.Percent(8)),
      ),
      // (10 s, was 6.5 s as every heat's: see Mild's; with Act 1's softer walls, the Chimney Sweep's and the Iron
      // Heel's, src/core/bosses/act1a.ts)
      Effect.Stat(
        Stat.SummonGap,
        Op.Set(Unit.Seconds(10)),
      ),
    ],
    // Hot: tougher, faster, more feet
    hot: [
      Effect.Stat(
        Stat.HeatHp,
        Op.Mul(Unit.Mult(1.3)),
      ),
      Effect.Stat(
        Stat.HeatSpeed,
        Op.Mul(Unit.Mult(1.1)),
      ),
      Effect.Stat(
        Stat.HeatCount,
        Op.Mul(Unit.Mult(1.15)),
      ),
      Effect.Stat(
        Stat.HeatTips,
        Op.Mul(Unit.Mult(0.9)),
      ),
      Effect.Stat(
        Stat.HeatCrusts,
        Op.Mul(Unit.Mult(1.5)),
      ),
      Effect.Stat(
        Stat.AutoDmg,
        Op.Mul(Unit.Mult(0.65)),
      ),
      Effect.Stat(
        Stat.BossPhases,
        Op.Set(Unit.Count(3)),
      ),
      Effect.Stat(
        Stat.MomentumFloor,
        Op.Set(Unit.Percent(10)),
      ),
      Effect.Stat(
        Stat.MomentumDrain,
        Op.Set(Unit.Seconds(3)),
      ),
      Effect.Stat(
        Stat.MomentumGrace,
        Op.Set(Unit.Seconds(1.75)),
      ),
      // (0.20 a wave past wave 60: the steepest, as Hot banked the most tips; kept under the point where its late feet
      // would outlast Extra Hot's, ×1.3 health against ×1.7)
      ...fullCrowd(20, 10),
      ...halfSales(),
      Effect.Stat(
        Stat.HoverMul,
        Op.Set(Unit.Mult(0.95)),
      ),
      Effect.Stat(
        Stat.LaneSwitchWave,
        Op.Set(Unit.Count(10)),
      ),
    ],
    // Extra Hot: bosses start with their extra phase
    extrahot: [
      Effect.Stat(
        Stat.HeatHp,
        Op.Mul(Unit.Mult(1.7)),
      ),
      Effect.Stat(
        Stat.HeatSpeed,
        Op.Mul(Unit.Mult(1.2)),
      ),
      Effect.Stat(
        Stat.HeatCount,
        Op.Mul(Unit.Mult(1.3)),
      ),
      Effect.Stat(
        Stat.HeatTips,
        Op.Mul(Unit.Mult(0.8)),
      ),
      Effect.Stat(
        Stat.HeatCrusts,
        Op.Mul(Unit.Mult(2)),
      ),
      Effect.Stat(
        Stat.AutoDmg,
        Op.Mul(Unit.Mult(0.7)),
      ),
      Effect.Stat(
        Stat.BossPhases,
        Op.Set(Unit.Count(4)),
      ),
      Effect.Stat(
        Stat.MomentumFloor,
        Op.Set(Unit.Percent(8)),
      ),
      Effect.Stat(
        Stat.MomentumDrain,
        Op.Set(Unit.Seconds(2.5)),
      ),
      Effect.Stat(
        Stat.MomentumGrace,
        Op.Set(Unit.Seconds(1.5)),
      ),
      ...fullCrowd(13, 20),
      ...halfSales(),
      Effect.Stat(
        Stat.HoverMul,
        Op.Set(Unit.Mult(0.85)),
      ),
      Effect.Stat(
        Stat.LaneSwitchWave,
        Op.Set(Unit.Count(6)),
      ),
    ],
    // Inferno: no Rebake, Freshness drains faster
    inferno: [
      Effect.Stat(
        Stat.HeatHp,
        Op.Mul(Unit.Mult(2.2)),
      ),
      Effect.Stat(
        Stat.HeatSpeed,
        Op.Mul(Unit.Mult(1.3)),
      ),
      Effect.Stat(
        Stat.HeatCount,
        Op.Mul(Unit.Mult(1.45)),
      ),
      Effect.Stat(
        Stat.HeatTips,
        Op.Mul(Unit.Mult(0.7)),
      ),
      Effect.Stat(
        Stat.HeatCrusts,
        Op.Mul(Unit.Mult(3)),
      ),
      Effect.Stat(
        Stat.AutoDmg,
        Op.Mul(Unit.Mult(0.7)),
      ),
      Effect.Stat(
        Stat.BossPhases,
        Op.Set(Unit.Count(4)),
      ),
      Effect.Stat(
        Stat.FreshDrain,
        Op.Mul(Unit.Mult(1.5)),
      ),
      Effect.Stat(
        Stat.NoRebake,
        Op.On(),
      ),
      Effect.Stat(
        Stat.MomentumFloor,
        Op.Set(Unit.Percent(8)),
      ),
      Effect.Stat(
        Stat.MomentumDrain,
        Op.Set(Unit.Seconds(2)),
      ),
      Effect.Stat(
        Stat.MomentumGrace,
        Op.Set(Unit.Seconds(1.5)),
      ),
      ...fullCrowd(13, 20),
      ...halfSales(),
      Effect.Stat(
        Stat.HoverMul,
        Op.Set(Unit.Mult(0.75)),
      ),
      Effect.Stat(
        Stat.LaneSwitchWave,
        Op.Set(Unit.Count(4)),
      ),
    ],
  };
}

let table: Record<HeatId, readonly EffectData[]> | null = null;

/** A heat's effects, as declared (Regular's for a heat id that isn't one: an old save's). */
export function heatEffects(id: HeatId): readonly EffectData[] {
  const t = (table ??= declare());
  return t[id] ?? t.regular;
}

/** Each heat's numbers, worked out once (heatStats). */
const resolved = new Map<HeatId, Stats>();
/** The balance sim's overrides of a heat's numbers (tuneHeat). */
const tuned = new Map<HeatId, Partial<Stats>>();

/** A heat's numbers: its effects alone, through a ledger of their own (the run's ledger has them too, with Source.Heat,
 *  for STATS). The other stats in it are their bases: read only the heat's. */
export function heatStats(id: HeatId): Stats {
  let s = resolved.get(id);
  if (s) return s;
  const L = new Ledger();
  applyAll(heatEffects(id), { ledger: L, source: Source.Heat(id), phase: Phase.Build });
  s = { ...L.resolve({ peels: 0, forgeWaves: 0, bosses: 0, kinds: 0, wave: 0 }).stats, ...tuned.get(id) };
  resolved.set(id, s);
  return s;
}

/** The balance sim's tuning (SimOpts.momentum, src/devSim.ts): numbers that replace a heat's own until put back with
 *  null. Read from the next heatStats() on (momentum reads it every step). */
export function tuneHeat(id: HeatId, over: Partial<Stats> | null): void {
  if (over) tuned.set(id, over);
  else tuned.delete(id);
  resolved.delete(id);
}
