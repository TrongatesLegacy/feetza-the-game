// The pizzas' registry: every pizza, in the game's order. An ordinary pizza is declared in its role's file in
// src/content/pizzas/ (damage, auto, control, economy, sustain, peel, shop, events, borrowers), a Legendary in its
// act's, src/content/pizzas/legendaries/act1.ts to act10.ts (src/data/itemRoles.ts works the role out from what the
// pizza declares, and npm run golden checks it's in that file). Their types, builder and helpers are in
// src/data/pizzaDefs.ts, their typed names in src/data/pizzaNames.ts.
//
// A new pizza: declare it in its file (docs/pizza-plan.md, section 18), and add its id at the end of PIZZA_ORDER.

import { inOrder } from '../data/itemOrder';
import type { PizzaType } from '../data/pizzaDefs';
import { PizzaId, type PizzaPerk } from '../data/pizzaNames';
import { traceData } from '../game/packTrace';
import { pizzaCardText } from '../game/pizzaText';

/** A file in the folder that doesn't export its list. */
const missing = (k: string): never => {
  throw new Error(`[pizzas] src/content/${k.slice(2)} exports no \`pizzas\` list`);
};

const mods = import.meta.glob<{ pizzas: PizzaType[] }>('./pizzas/**/*.ts', { eager: true });

/** Every pizza's id, in the order the game has always had them: the deals, the Pizzeria's lists, seeded runs and the
 *  golden builds depend on it (it isn't the files' order). A new pizza goes at the end. */
export const PIZZA_ORDER: readonly PizzaId[] = [
  PizzaId.Margherita, PizzaId.Pepperoni, PizzaId.Funghi, PizzaId.Hawaiian, PizzaId.GardenVeggie,
  PizzaId.QuattroFormaggi, PizzaId.Diavola, PizzaId.BBQChicken, PizzaId.MeatFeast, PizzaId.PestoGenovese,
  PizzaId.SicilianSquare, PizzaId.ChocoBerry, PizzaId.BlackTruffle, PizzaId.Marinara, PizzaId.Capricciosa,
  PizzaId.Calzone, PizzaId.ProsciuttoERucola, PizzaId.BuffaloHot, PizzaId.BreakfastClub, PizzaId.FruttiDiMare,
  PizzaId.TacoFiesta, PizzaId.SpinachFeta, PizzaId.DetroitRedTop, PizzaId.ChicagoDeepDish, PizzaId.Smores,
  PizzaId.PatateERosmarino, PizzaId.UnicornDream, PizzaId.TheGoldenPie, PizzaId.Nduja, PizzaId.HotHoneyPepperoni,
  PizzaId.Calabrese, PizzaId.Puttanesca, PizzaId.PhillyCheesesteak, PizzaId.GrandmaSquare, PizzaId.Stromboli,
  PizzaId.PizzaBianca, PizzaId.TarteFlambee, PizzaId.QuattroStagioni, PizzaId.NewYorkSlice, PizzaId.KebabPizza,
  PizzaId.MacCheese, PizzaId.FigGorgonzola, PizzaId.PizzaAlTaglio, PizzaId.PicklePie, PizzaId.PumpkinSpice,
  PizzaId.PizzaFritta, PizzaId.Carbonara, PizzaId.Lahmacun, PizzaId.Okonomiyaki, PizzaId.Tandoori, PizzaId.Greek,
  PizzaId.CajunShrimp, PizzaId.SalsicciaEFriarielli, PizzaId.MallowMountain, PizzaId.Napoletana,
  PizzaId.BirthdayCakePizza, PizzaId.CosmicCroutonSupreme, PizzaId.RoarRoast, PizzaId.BlackOliveHole,
  PizzaId.PigeonKingsCatch, PizzaId.SecondRise, PizzaId.CathedralCrust, PizzaId.QueensGlide, PizzaId.BrainFreeze,
  PizzaId.KrakensHoard, PizzaId.HammyHa, PizzaId.TheWitchingHour, PizzaId.YetisIgloo, PizzaId.Pugliese,
  PizzaId.HamMushroom, PizzaId.ChickenPesto, PizzaId.TunaSweetcorn, PizzaId.PizzaRomana, PizzaId.GarlicBreadPizza,
  PizzaId.Bolognese, PizzaId.JerkChicken, PizzaId.Bufala, PizzaId.ChorizoPepper, PizzaId.Mediterranean,
  PizzaId.SloppyJoe, PizzaId.QuattroPomodori, PizzaId.VeggieSupreme, PizzaId.HotHoneyChicken, PizzaId.SaffronLobster,
  PizzaId.WagyuTruffle, PizzaId.CaviarBianca, PizzaId.BurrataHeirloom, PizzaId.SmokedSalmonDill,
  PizzaId.DuckALOrange, PizzaId.NapoliDOC, PizzaId.PorciniTartufata, PizzaId.ChampagneBrunch,
  PizzaId.LobsterThermidor, PizzaId.FigProsciuttoRose, PizzaId.BoneMarrowBlackGarlic, PizzaId.OysterRockefeller,
  PizzaId.GoldLeafMargherita, PizzaId.VictoryLap, PizzaId.BossSlayerSupreme, PizzaId.CenturyCrust,
  PizzaId.ThousandFootFeast, PizzaId.PerfectPie, PizzaId.InfernoCalzone, PizzaId.GoldenAnniversary,
  PizzaId.PeelCollector, PizzaId.ComboKing, PizzaId.Untouchable, PizzaId.SpeedSlice, PizzaId.NightShift,
  PizzaId.RagnarokRoast, PizzaId.OlympianFeast, PizzaId.Arcobaleno, PizzaId.MoonCheese, PizzaId.DragonFruitFlambe,
  PizzaId.PizzaFantasma, PizzaId.MysteryMeat, PizzaId.FourLeafClover, PizzaId.TikkaTimeMachine,
  PizzaId.MeteoriteMargherita, PizzaId.VolcanoCalzone, PizzaId.PizzaPinata, PizzaId.HauntedHawaiian,
  PizzaId.RoyalWedding, PizzaId.PiratesTreasure, PizzaId.NonnasSecret, PizzaId.SeasideFritto,
  PizzaId.BluePlateSpecial, PizzaId.LodgeFonduePie, PizzaId.RooftopRosemary, PizzaId.StargazerCalzone,
  PizzaId.RinksidePretzelPie, PizzaId.RacletteRun, PizzaId.CellarMushroomMedley, PizzaId.OldTownTarte,
  PizzaId.KitchenSink, PizzaId.GraniteCrust, PizzaId.DiscoDinerPie, PizzaId.SquidInkNero, PizzaId.SnowballPie,
  PizzaId.CreamPieSupreme, PizzaId.SandcastleSundae, PizzaId.TRexRibs, PizzaId.SteamBunPie, PizzaId.ChimneySootPie,
  PizzaId.CometCalzone, PizzaId.PhantomWaltz, PizzaId.ColossusForge, PizzaId.GorgonsGaze, PizzaId.ThreeHeadedHound,
  PizzaId.LabyrinthLasagne, PizzaId.EmberShade, PizzaId.SirensSong, PizzaId.HarpyFeatherPie, PizzaId.GoldenFleece,
  PizzaId.CharybdisSwirl, PizzaId.FenrirsHowl, PizzaId.RainbowBridge, PizzaId.SkaldsSaga, PizzaId.Frostbite,
  PizzaId.SurtrsEmberCrust, PizzaId.SerpentsCoil, PizzaId.EchoSlice, PizzaId.NonnasMasterpiece,
  PizzaId.SilverService, PizzaId.TheFirstBake, PizzaId.BigTopPie, PizzaId.SandcastleCitadel, PizzaId.TidalTiki,
  PizzaId.DoomGauntlet, PizzaId.StarSpangledCrust, PizzaId.MidnightSlice,
  PizzaId.BifrostRainbow, PizzaId.HammerFeast, PizzaId.ValhallaFeast,
  PizzaId.GorgonsLastLook, PizzaId.AriadnesThread, PizzaId.TripleCrown,
  PizzaId.ProprietorsDeed, PizzaId.OvenBetweenWorlds, PizzaId.VeryFirstSlice,
];

/** Every pizza, in PIZZA_ORDER. */
export const PIZZAS: PizzaType[] = inOrder(
  'pizza',
  PIZZA_ORDER,
  Object.keys(mods)
    .sort()
    .flatMap((k) => traceData('src/content', k, mods[k].pizzas ?? missing(k))),
);

export const PIZZA_BY_ID: Record<string, PizzaType> = Object.fromEntries(PIZZAS.map((p) => [p.id, p]));
/** Each perk's pizza (every perk is one pizza's). */
export const PIZZA_BY_PERK: Record<PizzaPerk, PizzaType> = Object.fromEntries(PIZZAS.map((p) => [p.perk, p])) as Record<PizzaPerk, PizzaType>;

/** A perk's enhanced text (Enhance a Pizza: each perk's stronger version, from its declarations at strength 1.5 or
 *  its enhanced value, or its override). */
export function enhancedText(perk: PizzaPerk): string {
  return pizzaCardText(PIZZA_BY_PERK[perk]).enhanced;
}
