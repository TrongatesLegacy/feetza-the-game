// Every backdrop's name and subtitle, and the scene file that paints it (src/content/art/scene-<file>.ts). Boot has
// these for every place and arena (the Pizzapedia, the peels' names, the HUD) though it loads only the Trattoria's
// scene: the rest load an act at a time (src/game/sceneLoad.ts), and each scene's info, once in, fills its BACKDROPS
// entry (src/art/backdrops.ts). A new backdrop gets a row here, its name and subtitle as its scene's info has them:
// the content check (src/devContentAudit.ts) holds the two together, and every row to a scene file that registers it.

import type { BackdropId } from './backdrops';

export interface BackdropName {
  name: string;
  subtitle: string;
  /** Its scene file: src/content/art/scene-<file>.ts. */
  file: string;
}

const n = (name: string, subtitle: string, file: string): BackdropName => ({ name, subtitle, file });

export const BACKDROP_NAMES: Record<BackdropId, BackdropName> = {
  // ——— the journey's places ———
  trattoria: n('Trattoria Nonna', 'Waves 1–4', 'trattoria'),
  rooftop: n('Rooftop Slice', 'Waves 6–9', 'rooftop'),
  beach: n('Shack Attack Beach Bar', 'Waves 11–14', 'beach'),
  diner: n("Neon Diner '86", 'Waves 16–19', 'diner'),
  lodge: n('Alpine Lodge', 'Waves 21–24', 'lodge'),
  space: n('Orbital Pizzeria', 'Waves 26–29', 'space'),
  kitchen: n("Nonna's Kitchen", 'Waves 31–34', 'kitchen'),
  oldtown: n('Old Town Rooftops', 'Waves 36–39', 'oldtown'),
  pier: n('The Pier', 'Waves 41–44', 'pier'),
  rink: n('Roller Rink', 'Waves 46–49', 'rink'),
  slopes: n('Ski Slopes', 'Waves 51–54', 'slopes'),
  cellar: n('Haunted Cellar', 'Waves 56–59', 'cellar'),
  metropizza: n('Metropizza Rooftops', 'Waves 61–64', 'metropizza'),
  doomlab: n('The Doom Lab', 'Waves 66–69', 'doomlab'),
  jotunheim: n('Jotunheim Ice Fields', 'Waves 71–74', 'jotunheim'),
  bifrost: n('Bifröst Bridge', 'Waves 76–79', 'bifrost'),
  labyrinth: n('The Labyrinth', 'Waves 81–84', 'labyrinth'),
  tartarus: n('Tartarus', 'Waves 86–89', 'tartarus'),
  oven: n('The Oven Between Worlds', 'Waves 91–94', 'oven'),
  firstpizzeria: n('The First Pizzeria', 'Waves 96–99', 'firstpizzeria'),
  // ——— nemesis places ———
  gotham: n('Goth-Ham Rooftops', 'Waves 61–64 · with Batpeel', 'gotham'),
  hotgates: n('The Hot Gates', 'Waves 81–84 · with King Leonidas', 'hotgates'),
  // ——— the arenas ———
  bigfoot: n('Moonlit Woods', 'Boss: BIGFOOT', 'woods'),
  ironheel: n('The Foundry', 'Boss: THE IRON HEEL', 'foundry'),
  clownking: n('Big Top', 'Boss: KING HONK', 'clownking'),
  trex: n('Lost Valley', 'Boss: T-REX TOES', 'valley'),
  colossus: n('Hall of Kings', 'Boss: THE COLOSSUS', 'hall'),
  phantomking: n('The Crypt', 'Boss: GHOST OF FEET PAST', 'phantomking'),
  cosmiccroc: n('Moon Crater', 'Boss: COSMIC CROC', 'cosmiccroc'),
  nonna: n("Nonna's Pantry", "Boss: NONNA'S SLIPPER", 'nonna'),
  gargoyle: n('Bell Tower', 'Boss: THE GARGOYLE', 'gargoyle'),
  kraken: n('Shipwreck', 'Boss: KRAKEN TOES', 'kraken'),
  rinkqueen: n('Skate Bowl', 'Boss: QUEEN OF THE RINK', 'rinkqueen'),
  yeti: n('Summit', 'Boss: THE YETI SKI BOOT', 'yeti'),
  doomstomp: n('Downtown Ruins', 'Boss: DOOMSTOMP', 'doomstomp'),
  thanfoot: n("Titan's Throne", 'Boss: THANFOOT', 'thanfoot'),
  thrym: n("Thrym's Hall", 'Boss: THRYM THE FROST KING', 'thrym'),
  surtr: n('The Burning Bridge', 'Boss: SURTR THE FIRE GIANT', 'surtr'),
  fenrir: n('Lyngvi Isle', "Mini-boss: FENRIR'S PAW", 'fenrir'),
  jormungandr: n('Edge of the World', 'Mini-boss: JÖRMUNGANDR', 'jormungandr'),
  minotaur: n('The Heart of the Maze', 'Boss: THE MINOTAUR', 'minotaur'),
  medusa: n("Medusa's Garden", 'Boss: MEDUSA', 'medusa'),
  cerberus: n('The Gates of Hades', 'Boss: CERBERUS', 'cerberus'),
  hades: n('Throne of the Underworld', 'Boss: HADES', 'hades'),
  soleprop: n("The Proprietor's Office", 'Wave 95', 'soleprop'),
  soleunbound: n('The Dawn of Time', 'Wave 100', 'soleunbound'),
  // ——— the nemesis arenas ———
  bunion: n('The Pit', 'Mini-boss: BUNION', 'bunion'),
  jokester: n('Ha-Ha Funhouse', 'Boss: THE JOKESTER', 'jokester'),
  titanking: n('The Titans’ Prison', 'Mini-boss: KRONOS THE TITAN KING', 'titanking'),
  zeus: n('The Storm Throne', 'Boss: ZEUS', 'zeus'),
  redsole: n('The HYDRANT Bunker', 'Mini-boss: THE RED SOLE', 'redsole'),
  venomnom: n('The Symbiote Lab', 'Mini-boss: VENOMNOM', 'venomnom'),
  cheetoe: n('The Night Conservatory', 'Mini-boss: THE CHEETOE', 'cheetoe'),
  immortalbrute: n('The Goat Path', 'Mini-boss: THE IMMORTAL BRUTE', 'immortalbrute'),
  xerxes: n('The God-King’s Pavilion', 'Boss: XERXES', 'xerxes'),
};
