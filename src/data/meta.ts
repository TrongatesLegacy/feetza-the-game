// Permanent upgrades bought with Golden Crusts in the Pizzeria between runs, each declared as effects in the
// vocabulary every topping and pizza uses (docs/effects-plan.md, "The Pizzeria and the Golden Menu"): a stat it
// changes (Effect.Stat, on the run's ledger, from Source.Meta(id): STATS names it), a number the run starts from
// (Effect.Setup, read by setupOf) or what it does as a new run starts (Effect.RunStart, run by the core's begin). Its
// text in the Pizzeria is generated from them (pizzeriaText, src/game/shopText.ts).

import { JOURNEY_WAVES } from './stages';
import { PizzaId } from './pizzaNames';
import { Rarity } from './rarity';
import { MetaId } from './shopNames';
import { Action, Effect, Op, RunAction, SETUP_DEFS, Setup, Stat, Unit, setupAdds, type EffectData, type SetupId, type StartAct } from '../effects';

export { MetaId };

export interface MetaUpgrade {
  id: MetaId;
  name: string;
  icon: string;
  /** Its price in Golden Crusts at each level (its levels: one per price). */
  costs: number[];
  /** What it does (at least one effect: an upgrade with none doesn't compile), of the kinds the game runs for an
   *  upgrade: a stat on the run's ledger, a setup number, a new run's start. */
  effects: readonly [MetaEffect, ...MetaEffect[]];
}

/** What a Pizzeria upgrade can declare. */
export type MetaEffect = Extract<EffectData, { kind: 'stat' | 'setup' | 'runStart' }>;

/** A Pizzeria upgrade's declaration. */
const Pizzeria = (m: MetaUpgrade): MetaUpgrade => m;

export const META: MetaUpgrade[] = [
  Pizzeria({
    id: MetaId.Wrists, name: 'Strong Wrists', icon: '💪',
    costs: [75, 150, 250, 400, 600],
    effects: [
      Effect.Stat(
        Stat.Damage,
        Op.Boost(Unit.Percent(8)).PerLevel,
      ),
    ],
  }),
  Pizzeria({
    id: MetaId.Tips, name: 'Tip Culture', icon: '🪙',
    costs: [60, 125, 225, 350, 500],
    effects: [
      Effect.Stat(
        Stat.CoinMult,
        Op.Add(Unit.Percent(10)).PerLevel,
      ),
    ],
  }),
  Pizzeria({
    id: MetaId.Pies, name: 'Bigger Pies', icon: '🥧',
    costs: [125, 300, 625],
    effects: [
      Effect.Setup(
        Setup.Slices,
        Op.Add(Unit.Count(1)).PerLevel,
      ),
    ],
  }),
  Pizzeria({
    id: MetaId.Apron, name: 'Lucky Apron', icon: '🍀',
    costs: [150, 350, 750],
    effects: [
      Effect.Stat(
        Stat.Luck,
        Op.Add(Unit.Count(1)).PerLevel,
      ),
    ],
  }),
  Pizzeria({
    id: MetaId.Opinion, name: 'Second Opinion', icon: '🎲',
    costs: [200, 500],
    effects: [
      Effect.Stat(
        Stat.FreeRerolls,
        Op.Add(Unit.Count(1)).PerLevel,
      ),
    ],
  }),
  Pizzeria({
    id: MetaId.Preheat, name: 'Pre-Heated Peel', icon: '🔥',
    costs: [250],
    effects: [
      Effect.RunStart(Action.Meter(Unit.Percent(100))),
    ],
  }),
  Pizzeria({
    id: MetaId.HeadStart, name: 'Head Start', icon: '🚀',
    costs: [375],
    effects: [
      Effect.RunStart(RunAction.Topping(Rarity.Rare)),
    ],
  }),
  Pizzeria({
    id: MetaId.Table, name: 'Extra Table Space', icon: '🍽️',
    costs: [700],
    effects: [
      Effect.Setup(
        Setup.Pizzas,
        Op.Add(Unit.Count(1)),
      ),
    ],
  }),
  Pizzeria({
    id: MetaId.Indecisive, name: 'Indecisive Chef', icon: '🤔',
    costs: [1000],
    effects: [
      Effect.Setup(
        Setup.ToppingCards,
        Op.Add(Unit.Count(1)),
      ),
    ],
  }),
];

export const META_BY_ID: Record<MetaId, MetaUpgrade> = Object.fromEntries(META.map((m) => [m.id, m])) as Record<MetaId, MetaUpgrade>;

/** The Pizzeria's levels, as the save keeps them (save.meta: id → level). */
export type MetaLevels = Readonly<Record<string, number | undefined>>;

/** A number the run starts from (Effect.Setup): its base, plus what the Pizzeria's upgrades add at their levels. */
export function setupOf(levels: MetaLevels, s: SetupId): number {
  let n: number = SETUP_DEFS[s].base;
  for (const m of META) {
    const lvl = levels[m.id] ?? 0;
    if (lvl > 0) for (const e of m.effects) if (e.kind === 'setup' && e.setup === s) n += setupAdds(e, lvl);
  }
  return n;
}

/** What the Pizzeria's upgrades do as a new run starts (Effect.RunStart), in the Pizzeria's order, once for each level. */
export function runStartActs(levels: MetaLevels): StartAct[] {
  const out: StartAct[] = [];
  for (const m of META) {
    const lvl = levels[m.id] ?? 0;
    for (let l = 1; l <= lvl; l++) for (const e of m.effects) if (e.kind === 'runStart') out.push(...e.does);
  }
  return out;
}

/** One-off goals. Each names the pizza it unlocks (its route is 'milestone'); the ones without a
 * pizza pay 50 Golden Crusts. Progress lives in milestoneProgress (game/Run.ts). */
export interface Milestone {
  id: string;
  name: string;
  pizza?: PizzaId;
}

export const MILESTONES: Milestone[] = [
  { id: 'firstWave3', name: 'Survive to wave 3', pizza: PizzaId.ChocoBerry },
  { id: 'feet150', name: 'Smack 150 feet', pizza: PizzaId.Smores },
  { id: 'wave10', name: 'Reach wave 10', pizza: PizzaId.ChicagoDeepDish },
  { id: 'bosses3', name: 'Beat 3 different bosses', pizza: PizzaId.DetroitRedTop },
  { id: 'feet600', name: 'Smack 600 feet', pizza: PizzaId.MacCheese },
  { id: 'act1', name: 'Beat wave 30', pizza: PizzaId.Carbonara },
  { id: 'bosses12', name: 'Beat 12 different bosses', pizza: PizzaId.CajunShrimp },
  { id: 'feet1500', name: 'Smack 1,500 feet', pizza: PizzaId.MallowMountain },
  { id: 'bosses18', name: 'Beat 18 different bosses', pizza: PizzaId.PumpkinSpice },
  { id: 'journey', name: `Finish the journey (wave ${JOURNEY_WAVES})`, pizza: PizzaId.TheGoldenPie },
  { id: 'allBosses', name: 'Beat all 24 bosses', pizza: PizzaId.UnicornDream },
  { id: 'hot30', name: 'Beat wave 30 on Hot', pizza: PizzaId.BlackTruffle },
  { id: 'extrahot30', name: 'Beat wave 30 on Extra Hot' },
  { id: 'inferno30', name: 'Beat wave 30 on Inferno', pizza: PizzaId.InfernoCalzone },
  // phase 3 milestone prizes (progress in milestoneProgress, records in save.pizzaGoals)
  { id: 'act1Lap', name: 'Beat wave 30', pizza: PizzaId.VictoryLap },
  { id: 'wave100', name: 'Reach wave 100', pizza: PizzaId.CenturyCrust },
  { id: 'perfect10', name: '10 perfect waves in a row', pizza: PizzaId.PerfectPie },
  { id: 'runs25', name: 'Play 25 runs', pizza: PizzaId.GoldenAnniversary },
  { id: 'peels100', name: 'Own 100 peels', pizza: PizzaId.PeelCollector },
  { id: 'untouched', name: 'Finish a run without losing a pizza', pizza: PizzaId.Untouchable },
  { id: 'fastWave', name: 'Clear a wave in under 8s', pizza: PizzaId.SpeedSlice },
  { id: 'night10', name: 'Play 10 runs after 10pm', pizza: PizzaId.NightShift },
  { id: 'surtr', name: 'Beat Surtr', pizza: PizzaId.RagnarokRoast },
  { id: 'hades', name: 'Beat Hades', pizza: PizzaId.OlympianFeast },
  // the pizza plan's route moves (docs/pizza-plan.md, step 1): eight Common Pizzeria pizzas became milestone prizes.
  { id: 'wave60', name: 'Reach wave 60', pizza: PizzaId.Stromboli },
  { id: 'soggyScorch', name: 'Defeat 150 feet that leave pizzas soggy or scorched', pizza: PizzaId.PizzaBianca },
  { id: 'pier25', name: 'Clear 25 waves at The Pier', pizza: PizzaId.SaffronLobster },
  { id: 'minis25', name: 'Beat 25 mini-bosses', pizza: PizzaId.LobsterThermidor },
  { id: 'pizzas40', name: 'Unlock 40 pizzas', pizza: PizzaId.WagyuTruffle },
  { id: 'feet3000', name: 'Defeat 3,000 feet', pizza: PizzaId.BoneMarrowBlackGarlic },
  { id: 'golden25', name: 'Catch 25 golden feet', pizza: PizzaId.GoldLeafMargherita },
  { id: 'events40', name: 'Deal with 40 wave events', pizza: PizzaId.FigProsciuttoRose },
  // the pizza plan's Epic milestones (docs/pizza-plan.md, section 11): six of the goals whose Rare pizzas moved off
  // milestones in step 1 passed to them, each made an Epic's goal (new ids, so a goal met under its old wording doesn't
  // count; records the save already keeps do, if they really meet the new one):
  //   Pizza Fritta's 'Reach wave 20' → Fenrir's Howl, on Hot or hotter; Quattro Stagioni's 'Reach wave 45' → Rainbow
  //   Bridge, as far as the Bifröst; Boss Slayer Supreme's 'Beat all 24 original bosses' → Skald's Saga, 32 different
  //   bosses; Okonomiyaki's 'Beat 6 different bosses' → Frostbite, on Hot or hotter; Combo King's 'Reach a 150 combo'
  //   → Surtr's Ember Crust, a 200 combo; Thousand-Foot Feast's 'Defeat 5,000 feet' → Serpent's Coil, 8,000 feet.
  // The seventh, Birthday Cake Pizza's 'Beat your first boss' ('firstBoss'), went to step 5's Silver Service as its own
  // feat under a new id (beat the Head Waiter, the first boss you meet, on Hot without losing a slice in its wave), so
  // nobody wins a Legendary for a goal met long ago. The old pizzas keep only their new routes.
  { id: 'hot20', name: 'Reach wave 20 on Hot or hotter', pizza: PizzaId.FenrirsHowl },
  { id: 'bifrost76', name: 'Reach the Bifröst (wave 76)', pizza: PizzaId.RainbowBridge },
  { id: 'bosses32', name: 'Beat 32 different bosses', pizza: PizzaId.SkaldsSaga },
  { id: 'hotBosses6', name: 'Beat 6 different bosses on Hot or hotter', pizza: PizzaId.Frostbite },
  { id: 'combo200', name: 'Reach a 200 combo', pizza: PizzaId.SurtrsEmberCrust },
  { id: 'feet8000', name: 'Defeat 8,000 feet', pizza: PizzaId.SerpentsCoil },
  // the pizza plan's Legendary milestones (docs/pizza-plan.md, section 12): a feat in the pizza's act, on Hot or hotter
  { id: 'waiterHot', name: 'Beat the Head Waiter on Hot or hotter without losing a slice', pizza: PizzaId.SilverService },
  { id: 'beachHot', name: 'Clear the Beach on Hot or hotter without losing a pizza', pizza: PizzaId.TidalTiki },
  // Act 4 (section 15): the draft's "beat the Kraken on Hot" (the Kraken is Act 5's) became Act 4's Old Town feat
  { id: 'pigeonHot', name: 'Beat the Pigeon King on Hot or hotter', pizza: PizzaId.PigeonKingsCatch },
  // Act 5 (section 16): the draft's "survive an avalanche wave on Hot" (the game has no avalanche wave, and the Yeti
  // is Act 6's) became Act 5's Rink feat: Milkshake Max, whose BRAIN FREEZE the pizza is
  { id: 'milkshakeHot', name: 'Beat Milkshake Max on Hot or hotter', pizza: PizzaId.BrainFreeze },
  // Act 7 (section 19): the Red Sole is Act 7's own, in the HYDRANT Bunker under the Doom Lab (wave 68), the mini-boss
  // Captain Pizzeria's peel brings in Ultoe's place; the draft's "beat the Red Sole" on Hot or hotter, as the others
  { id: 'redSoleHot', name: 'Beat the Red Sole on Hot or hotter (Captain Pizzeria’s nemesis, Act 7)', pizza: PizzaId.StarSpangledCrust },
  // Act 8 (section 20): the draft's "land 500 crits in Act 8", on Hot or hotter as every Legendary feat (section 5):
  // crits (smacks that crit) landed in Act 8's waves (71–80, on any endless loop too), never on a boss's Ghost echo,
  // counted across runs as they land (save.pizzaGoals.act8Crits)
  { id: 'act8Crits', name: 'Land 500 crits in Act 8 on Hot or hotter', pizza: PizzaId.HammerFeast },
  // Act 9 (section 21): the draft's "clear the Labyrinth on Hot", on Hot or hotter as every Legendary feat: the
  // Labyrinth's boss wave (Medusa) beaten, the stage played from its first wave (as Tidal Tiki's Beach); the Hot Gates,
  // standing in for it when King Leonidas is the run's peel, count for their own place, not this
  { id: 'labyrinthHot', name: 'Clear the Labyrinth on Hot or hotter', pizza: PizzaId.AriadnesThread },
  // Act 10 (section 22): the draft's "beat the Sole Proprietor on Hot", on Hot or hotter as every Legendary feat: his
  // first meeting, wave 95 in his office (the Oven Between Worlds' boss), beaten as his shift runs out (never a Ghost
  // echo of him)
  { id: 'solepropHot', name: 'Beat the Sole Proprietor on Hot or hotter', pizza: PizzaId.ProprietorsDeed },
];

export const MILESTONE_BY_PIZZA: Record<string, Milestone> = Object.fromEntries(MILESTONES.filter((m) => m.pizza).map((m) => [m.pizza!, m]));

