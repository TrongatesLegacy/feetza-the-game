// Permanent upgrades bought with Golden Crusts in the Pizzeria between runs.

import { JOURNEY_WAVES } from './stages';
import { PizzaId } from './pizzaNames';

export interface MetaUpgrade {
  id: string;
  name: string;
  icon: string;
  desc: string;
  costs: number[]; // cost per level
}

export const META: MetaUpgrade[] = [
  { id: 'wrists', name: 'Strong Wrists', icon: '💪', desc: '+8% smack damage per level', costs: [75, 150, 250, 400, 600] },
  { id: 'tips', name: 'Tip Culture', icon: '🪙', desc: '+10% tips per level', costs: [60, 125, 225, 350, 500] },
  { id: 'pies', name: 'Bigger Pies', icon: '🥧', desc: '+1 slice on every pizza per level', costs: [125, 300, 625] },
  { id: 'apron', name: 'Lucky Apron', icon: '🍀', desc: 'Better upgrade rarities', costs: [150, 350, 750] },
  { id: 'opinion', name: 'Second Opinion', icon: '🎲', desc: '+1 free reroll in every shop', costs: [200, 500] },
  { id: 'preheat', name: 'Pre-Heated Peel', icon: '🔥', desc: 'Start every run with a full meter (Peel Slam or ability)', costs: [250] },
  { id: 'headstart', name: 'Head Start', icon: '🚀', desc: 'Start each run with a rare topping', costs: [375] },
  { id: 'table', name: 'Extra Table Space', icon: '🍽️', desc: 'Start with 4 pizzas instead of 3', costs: [700] },
  { id: 'indecisive', name: 'Indecisive Chef', icon: '🤔', desc: '4 topping cards in every shop, not 3', costs: [1000] },
];

/** Prices before Feetza 2.0, kept so Reset refunds what veterans actually paid. */
export const META_COSTS_V1: Record<string, number[]> = {
  wrists: [30, 60, 100, 160, 240],
  tips: [25, 50, 90, 140, 200],
  pies: [50, 120, 250],
  apron: [60, 140, 300],
  opinion: [80, 200],
  preheat: [100],
  headstart: [150],
  table: [280],
  indecisive: [400],
};

export const META_BY_ID: Record<string, MetaUpgrade> = Object.fromEntries(META.map((m) => [m.id, m]));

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

