// The toppings' registry: every topping, in the game's order. Each is declared in its role's file in
// src/content/toppings/ (damage, auto, control, economy, sustain, peel, shop, events, tradeoffs: src/data/itemRoles.ts
// works the role out from its effects, and npm run golden checks it's in that file). Their type, prices and helpers
// are in src/data/upgrades.ts; their builders in src/data/toppingDefs.ts.
//
// A new topping: declare it in its role's file, and add its id at the end of TOPPING_ORDER.

import { inOrder } from '../data/itemOrder';
import { OnPick } from '../data/itemKinds';
import { onPickOf, type Upgrade } from '../data/upgrades';
import type { DealRuleId, EffectData, PriceId, TrickId } from '../effects';

/** A file in the folder that doesn't export its list. */
const missing = (k: string): never => {
  throw new Error(`[toppings] src/content/${k.slice(2)} exports no \`toppings\` list`);
};

const mods = import.meta.glob<{ toppings: Upgrade[] }>('./toppings/*.ts', { eager: true });

/** Every topping's id, in the order the game has always had them: the shop deals from it, so seeded runs and the
 *  golden builds depend on it (it isn't the files' order). A new topping goes at the end. */
export const TOPPING_ORDER: readonly string[] = [
  'heavy', 'peel', 'crit', 'chili', 'freezer', 'tips', 'combo', 'spring', 'oregano', 'oven', 'proof', 'fridge',
  'leftovers', 'dough', 'zap', 'cutter', 'garlic', 'shield', 'tickle', 'double', 'sturdy', 'olive', 'mercy',
  'siesta', 'pineapple', 'trap', 'brutal', 'hotoven', 'lucky', 'reroll', 'helping', 'angel', 'freeze', 'midas',
  'rolling', 'salt', 'basil', 'napkin', 'whisk', 'oil', 'icecubes', 'tipcup', 'streak', 'showboat', 'handle', 'grip',
  'dried', 'slayer', 'bully', 'crumbs', 'knots', 'pearls', 'pepcount', 'lunchrush', 'shaker', 'flour', 'grinder',
  'saucesplash', 'crustedge', 'parmsnow', 'chilioil', 'frisbee', 'orderbell', 'boxlid', 'spatula', 'anchovy',
  'cheeseburst', 'warmplates', 'scoop', 'stretch', 'sesame', 'rocket', 'wheel', 'magnetpeel', 'sharp', 'crowd',
  'sizzle', 'harvest', 'spicerack', 'echo', 'cleaver', 'meatball', 'calzonebomb', 'fireball', 'frostnova', 'shock',
  'stinkbomb', 'sauceflood', 'thunder', 'boomerang', 'greasefire', 'ricochet', 'pepperspray', 'tremor', 'tipstorm',
  'bookmark', 'shards', 'bubblewrap', 'stampede', 'lemon', 'sawblades', 'berserker', 'critmass', 'guillotine',
  'hydra', 'radiant', 'bossbane', 'overtime', 'chainreaction', 'inferno', 'meteor', 'blizzard', 'storm',
  'firecracker', 'shockwave', 'acid', 'gravitybomb', 'mortar', 'cascade', 'hail', 'goldrain', 'tornado',
  'spikedplates', 'volcano', 'handofdough', 'michelin', 'excalibur', 'feast', 'goldengod', 'apocalypse', 'mjolnir',
  'eclipse', 'singularity', 'phoenix', 'doomsday', 'zeus', 'frostgiant', 'dragon', 'blackhole', 'supernova',
  'glasspeel', 'greedy', 'castiron', 'sugarhigh', 'gambler', 'fastfood', 'overproofed', 'ghostpepper', 'cheapcheese',
  'bigswing', 'ragepeel', 'tipleech', 'adrenaline', 'thincrust', 'headsman', 'spicemaster', 'overcharged', 'frenzy',
  'pizzabait', 'goldfever', 'glasscannon', 'bloodmoon', 'overdrive', 'wildfire', 'stormcaller', 'butcher',
  'titangrip', 'feastfamine', 'boomtown', 'nosleep', 'devilsdeal', 'allin', 'godspeed', 'midascurse', 'oblivion',
  'sacrifice', 'phoenixpact', 'warlord', 'overclock', 'apex', 'rubberneck', 'tipmagnet', 'slowflyers', 'luckypenny',
  'earplugs', 'birdfeeder', 'skeletonkey', 'shinyradar', 'secondlook', 'donotdisturb', 'eventhorizon', 'treasuremap',
  'shinyhunter', 'herohotline', 'tunnelvision', 'grandparade', 'mimicwhisperer', 'rainbowroad', 'herosummit',
  'vowfocus', 'pickcommon', 'anchovytoss', 'crustbumper', 'sparenapkin', 'tiedlaces', 'pickrare', 'meatballbounce',
  'pizzacutter', 'deliveryrush', 'foldover', 'pickepic', 'calzonecannon', 'ovenmitts', 'tipinterest', 'mozzweb',
  'picklegendary', 'peelroulette', 'headchef', 'secondoven', 'pizzaparty', 'couponclipper', 'bulkbuy', 'happyhour',
  'dayold', 'discountbin', 'freedelivery', 'extrashelf', 'haggler', 'freerefill', 'rushorder', 'bogo',
  'goldenticket', 'chefsfav', 'clearance', 'premiummenu', 'freelunch', 'ownersdiscount', 'bottomless', 'stockroom',
  'exclusivemenu', 'napkinninja', 'extracrispy', 'pizzastone', 'garlicdip', 'crustcrumbs', 'rollingcutter',
  'doublecheese', 'doorbell', 'doughspinner', 'crustarmour', 'pizzadrone', 'woodfired', 'echochamber', 'partypopper',
  'midnightsnack', 'lastslice', 'sixthsense', 'fulltank', 'coldfeet', 'infiniteoven', 'saffroncrown',
  'graveyardshift', 'midnightoil', 'yardsale', 'pawnshop', 'tradein', 'appraiser',
];

/** Every topping, in TOPPING_ORDER. */
export const UPGRADES: Upgrade[] = inOrder(
  'topping',
  TOPPING_ORDER,
  Object.keys(mods)
    .sort()
    .flatMap((k) => mods[k].toppings ?? missing(k)),
);

export const UPGRADE_BY_ID: Record<string, Upgrade> = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

/** What a keyed effect is keyed by: a scene trick, a shop price rule or a deal rule. */
export type DeclKey = `trick:${TrickId}` | `shopPrice:${PriceId}` | `deal:${DealRuleId}`;
const keyOf = (e: EffectData): DeclKey | null =>
  e.kind === 'trick' ? `trick:${e.trick}` : e.kind === 'shopPrice' ? `shopPrice:${e.rule}` : e.kind === 'deal' ? `deal:${e.rule}` : null;
/** Which toppings declare each keyed effect: worked out once from the declarations, so
 *  the game asks for the trick or the rule (Run.trick, Run.shopPrice, Run.deal) and never names a topping. */
const DECLARED = new Map<DeclKey, { id: string; e: EffectData }[]>();
for (const u of UPGRADES)
  for (const e of u.effects ?? []) {
    const k = keyOf(e);
    if (k) DECLARED.set(k, [...(DECLARED.get(k) ?? []), { id: u.id, e }]);
  }
/** The toppings declaring a keyed effect, with the effect each declares. */
export function declaring(k: DeclKey): readonly { id: string; e: EffectData }[] {
  return DECLARED.get(k) ?? [];
}

/** The toppings that put a pizza on the table when picked (Effect.OnPick(OnPick.ExtraPizza)): kept out of a deal while
 *  the table is full. */
export const ADDS_PIZZA: readonly string[] = UPGRADES.filter((u) => onPickOf(u) === OnPick.ExtraPizza).map((u) => u.id);
