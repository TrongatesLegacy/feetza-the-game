// Pizza varieties. Each pizza on the table grants its perk while it still has slices left.

import { meterBoostText, slamStunText, superStartText } from '../game/slamMode';
import { CONTENT_PIZZAS } from '../content/pizzaData';
import { tunaText } from './perkWave';
import type { PizzaRarity } from './pizzaRarity';
import { Rarity } from './rarity';

export type Topping =
  | 'pepperoni'
  | 'mushroom'
  | 'olive'
  | 'greenPepper'
  | 'redPepper'
  | 'onion'
  | 'pineapple'
  | 'ham'
  | 'basil'
  | 'chili'
  | 'salami'
  | 'chicken'
  | 'bbq'
  | 'sausage'
  | 'bacon'
  | 'blueCheese'
  | 'parmesan'
  | 'truffle'
  | 'arugula'
  | 'strawberry'
  | 'chocolate'
  | 'goldLeaf'
  | 'tomato'
  | 'jalapeno'
  | 'mozzarella'
  | 'garlic'
  | 'artichoke'
  | 'prosciutto'
  | 'egg'
  | 'shrimp'
  | 'mussel'
  | 'squid'
  | 'lettuce'
  | 'nacho'
  | 'feta'
  | 'spinach'
  | 'marshmallow'
  | 'sprinkles'
  | 'potato'
  | 'rosemary'
  | 'hotSauce'
  | 'cheddar'
  | 'beef'
  | 'redStripes'
  | (string & {}); // Feetza 2.0 toppings, drawn in src/art/toppings2.ts

export type PizzaPerk =
  | 'damage'
  | 'coins'
  | 'stun'
  | 'explode'
  | 'regen'
  | 'shield'
  | 'burnStomper'
  | 'crit'
  | 'slices'
  | 'slowAbove'
  | 'thick'
  | 'super'
  | 'score'
  | 'luck'
  | 'garlic'
  | 'reroll'
  | 'healWeakest'
  | 'knockback'
  | 'burnHits'
  | 'combo'
  | 'slowHits'
  | 'double'
  | 'regenAll'
  | 'execute'
  | 'radius'
  | 'superStart'
  | 'coinsWave'
  | 'critDmg'
  // ——— Feetza 2.0 perks ———
  | 'splash' | 'bigHurt' | 'bossDmg' | 'tenthCrit' | 'cutter'
  | 'neighbourShield' | 'sturdyMulti' | 'immuneEffects' | 'heatAbove' | 'rotate'
  | 'quickTips' | 'counterDiscount' | 'extraConsumable' | 'crustBonus' | 'refund'
  | 'preserve' | 'neverStale' | 'staleHeal' | 'riseOnce' | 'bossRegrow'
  | 'stunVuln' | 'markFirst' | 'disarm' | 'slamStun' | 'miniWeak'
  | 'bounceTop' | 'perkBoost' | 'freeTopping'
  // ——— Phase 3 perks (run by src/game/pizzaPerks.ts) ———
  | 'tipsAbove' | 'nearDmg' | 'slowWait' | 'wave5Tips' | 'fullSpeed' | 'stompMeter' | 'meatball' | 'fastDmg'
  | 'bossShield' | 'hoverFire' | 'freshTips' | 'stickyStomp' | 'slipStomp' | 'neighbourRegrow' | 'honeyStomp'
  | 'fullBoss' | 'scoreAbove' | 'crustWaves' | 'phaseHeal' | 'firstFreeze' | 'killReroll' | 'varietyDmg'
  | 'shinyDouble' | 'bossTips' | 'miniDmg' | 'eventDrops' | 'knockAbove' | 'stompCooldown' | 'goldenDouble'
  | 'actStart' | 'slayer' | 'bigStart' | 'killSlices' | 'perfectTips' | 'burnAbove' | 'crustRun' | 'peelDmg'
  | 'comboLong' | 'firstBack' | 'smackSpeed' | 'nightDmg' | 'frostFire' | 'surviveOnce'
  | 'rainbow' | 'postBoss' | 'fireLane' | 'ghostPass' | 'mystery' | 'eventChance' | 'timeStop' | 'meteor'
  | 'erupt' | 'pinata' | 'orbitRing' | 'goldenDiscount' | 'treasure' | 'nonna'
  // ——— the pizza plan's step 3 (src/content/pizzas/p4.ts) ———
  | 'lossTips' | 'bluePlate' | 'fondueStick' | 'roofKnock' | 'stargazer' | 'killRush' | 'halfStomp' | 'undeadDmg'
  | 'waveTips' | 'kitchenSink' | 'stoneStomp' | 'danceBeat'
  // ——— the pizza plan's step 4, batch 1: the Epic Chef's Specials (src/content/pizzas/p5.ts) ———
  | 'inkSpray' | 'snowball' | 'pieSplat' | 'sandWall' | 'critQuake' | 'steamVent' | 'sootAbove' | 'comet' | 'ghostAlly'
  // ——— the pizza plan's step 4, batch 2: the Epic Pizzeria pizzas (src/content/pizzas/p6.ts) ———
  | 'forgeWaves' | 'gorgonGaze' | 'tripleBite' | 'mazeLost' | 'emberTrail' | 'sirenSong' | 'harpyGust' | 'goldenFleece' | 'whirlpool'
  // ——— the pizza plan's step 4, batch 3: the Epic milestones and Echo Slice (src/content/pizzas/p7.ts) ———
  | 'fenrirHowl' | 'bridgeLane' | 'skaldSaga' | 'frostbite' | 'surtrSpread' | 'serpentCoil' | 'echo'
  // ——— the pizza plan's step 5, batch 1: the first Legendaries, Act 1's (src/content/pizzas/p8.ts) ———
  | 'nonnaLadle' | 'silverTray' | 'firstBake'
  // ——— the pizza plan's step 5, batch 2: Act 2's Legendaries (src/content/pizzas/p9.ts) ———
  | 'bigTopCannon' | 'citadelWall' | 'tidalWash'
  // ——— the pizza plan's step 5, batch 3: Act 3's Legendaries (src/content/pizzas/p10.ts) ———
  | 'croutonPortal' | 'hearthRoar' | 'blackHole'
  // ——— the pizza plan's step 5, batch 4: Act 4's Legendaries (src/content/pizzas/p11.ts) ———
  | 'pigeonCatch' | 'doughRise' | 'stoneFirst'
  // ——— the pizza plan's step 5, batch 5: Act 5's Legendaries (src/content/pizzas/p12.ts) ———
  | 'queenGlide' | 'brainFreeze' | 'krakenHoard'
  // ——— the pizza plan's step 5, batch 6: Act 6's Legendaries (src/content/pizzas/p13.ts) ———
  | 'hammyBeam' | 'stompRewind' | 'bossIgloo';

export interface PizzaType {
  id: string;
  name: string;
  perk: PizzaPerk;
  perkText: string;
  shape: 'round' | 'square' | 'calzone' | 'deep';
  base: 'tomato' | 'pesto' | 'bbq' | 'white' | 'choc' | 'saffron' | 'ink' | 'moon' | 'pink';
  cheese: number; // 0..1 cheese coverage
  toppings: Topping[];
  crust: string;
  /** Its price, inside its tier's band (src/data/pizzaRarity.ts): Golden Crusts for a Pizzeria pizza or a Rare Find
   *  (0 = starter), a Chef's Special's tips before wave scaling. Milestone prizes aren't sold; theirs only sorts. */
  cost: number;
  /** How a locked pizza is unlocked: bought at the shop counter as a Chef's Special (coins), bought
   * in the Pizzeria (crusts), won by its milestone (MILESTONES in data/meta.ts names it), or found
   * by luck on the new-run screen (bought there with crusts). Starters are 'pizzeria' at cost 0.
   * Common and Rare Pizzeria pizzas can also turn up, rarely, as a Chef's Special. */
  route: PizzaRoute;
  /** Its tier, by how strong its perk is (docs/pizza-plan.md): its frame, how often it's dealt and its prices. */
  rarity: PizzaRarity;
  /** A legendary's act (src/game/legendary.ts): a Chef's Special legendary only turns up in that act's stages, a
   *  Pizzeria one is sold once that act's boss is beaten on Hot or hotter, a Rare Find one is found once the act is
   *  cleared. */
  act?: number;
  /** Rare Finds' special finish: a coloured glow and sparkles on the table, and a see-through ghost. */
  finish?: { glow?: number; sparkle?: boolean; ghost?: boolean };
}

export type PizzaRoute = 'special' | 'pizzeria' | 'milestone' | 'rare';

export const PIZZAS: PizzaType[] = [
  {
    id: 'margherita', name: 'Margherita', perk: 'damage', perkText: '+10% smack damage',
    shape: 'round', base: 'tomato', cheese: 0.55, toppings: ['mozzarella', 'basil'], crust: '#d9963f', cost: 0, route: 'pizzeria', rarity: Rarity.Common,
  },
  {
    id: 'pepperoni', name: 'Pepperoni', perk: 'coins', perkText: '+20% tips from feet',
    shape: 'round', base: 'tomato', cheese: 1, toppings: ['pepperoni'], crust: '#d48f3c', cost: 0, route: 'pizzeria', rarity: Rarity.Common,
  },
  {
    id: 'funghi', name: 'Funghi', perk: 'stun', perkText: '+8% chance to stun feet',
    shape: 'round', base: 'tomato', cheese: 1, toppings: ['mushroom'], crust: '#d29342', cost: 0, route: 'pizzeria', rarity: Rarity.Common,
  },
  {
    id: 'hawaiian', name: 'Hawaiian', perk: 'explode', perkText: 'Smacked-down feet explode (15 dmg)',
    shape: 'round', base: 'tomato', cheese: 1, toppings: ['ham', 'pineapple'], crust: '#dc9a48', cost: 40, route: 'special', rarity: Rarity.Common,
  },
  {
    id: 'veggie', name: 'Garden Veggie', perk: 'regen', perkText: 'Regrows a slice every 20s',
    shape: 'round', base: 'tomato', cheese: 0.9, toppings: ['greenPepper', 'redPepper', 'onion', 'olive', 'tomato'], crust: '#d39646', cost: 90, route: 'special', rarity: Rarity.Rare,
  },
  {
    id: 'formaggi', name: 'Quattro Formaggi', perk: 'shield', perkText: 'Blocks the first stomp each wave',
    shape: 'round', base: 'white', cheese: 1, toppings: ['blueCheese', 'parmesan', 'mozzarella'], crust: '#dca050', cost: 50, route: 'special', rarity: Rarity.Common,
  },
  {
    id: 'diavola', name: 'Diavola', perk: 'burnStomper', perkText: 'Feet that stomp it catch fire',
    shape: 'round', base: 'tomato', cheese: 0.9, toppings: ['salami', 'chili', 'jalapeno'], crust: '#cf8a38', cost: 65, route: 'special', rarity: Rarity.Common,
  },
  {
    id: 'bbq', name: 'BBQ Chicken', perk: 'crit', perkText: '+6% critical smack chance',
    shape: 'round', base: 'bbq', cheese: 1, toppings: ['chicken', 'onion', 'bbq'], crust: '#c9843a', cost: 75, route: 'special', rarity: Rarity.Common,
  },
  {
    id: 'meat', name: 'Meat Feast', perk: 'slices', perkText: 'Extra hearty: 12 slices instead of 8',
    shape: 'round', base: 'tomato', cheese: 1, toppings: ['pepperoni', 'sausage', 'bacon', 'ham'], crust: '#c88038', cost: 125, route: 'special', rarity: Rarity.Rare,
  },
  {
    id: 'pesto', name: 'Pesto Genovese', perk: 'slowAbove', perkText: 'Feet above it move 25% slower',
    shape: 'round', base: 'pesto', cheese: 0.7, toppings: ['tomato', 'mozzarella', 'basil'], crust: '#d9a050', cost: 350, route: 'pizzeria', rarity: Rarity.Rare,
  },
  {
    id: 'sicilian', name: 'Sicilian Square', perk: 'thick', perkText: 'Thick crust: 30% chance to block a stomp',
    shape: 'square', base: 'tomato', cheese: 0.85, toppings: ['basil', 'parmesan'], crust: '#c98a3e', cost: 370, route: 'pizzeria', rarity: Rarity.Rare,
  },
  {
    id: 'dessert', name: 'Choco-Berry', perk: 'super', get perkText() { return meterBoostText(35); },
    shape: 'round', base: 'choc', cheese: 0, toppings: ['strawberry', 'chocolate'], crust: '#c8874a', cost: 350, route: 'milestone', rarity: Rarity.Rare,
  },
  {
    id: 'truffle', name: 'Black Truffle', perk: 'score', perkText: '+25% score',
    shape: 'round', base: 'white', cheese: 0.9, toppings: ['truffle', 'arugula', 'parmesan'], crust: '#d79c52', cost: 150, route: 'milestone', rarity: Rarity.Common,
  },
  {
    id: 'marinara', name: 'Marinara', perk: 'garlic', perkText: 'Garlic aura: feet above it take 6 dmg/s',
    shape: 'round', base: 'tomato', cheese: 0, toppings: ['garlic', 'basil'], crust: '#d39646', cost: 45, route: 'special', rarity: Rarity.Common,
  },
  {
    id: 'capricciosa', name: 'Capricciosa', perk: 'reroll', perkText: '+1 free upgrade reroll each wave',
    shape: 'round', base: 'tomato', cheese: 0.9, toppings: ['ham', 'mushroom', 'artichoke', 'olive'], crust: '#d6973f', cost: 95, route: 'special', rarity: Rarity.Rare,
  },
  {
    id: 'calzone', name: 'Calzone', perk: 'healWeakest', perkText: 'Patches the weakest pizza by 1 slice each wave',
    shape: 'calzone', base: 'tomato', cheese: 0, toppings: [], crust: '#d99a48', cost: 100, route: 'special', rarity: Rarity.Rare,
  },
  {
    id: 'prosciutto', name: 'Prosciutto e Rucola', perk: 'knockback', perkText: '+35% smack knockback',
    shape: 'round', base: 'tomato', cheese: 0.8, toppings: ['prosciutto', 'arugula', 'parmesan'], crust: '#d7a050', cost: 75, route: 'special', rarity: Rarity.Common,
  },
  {
    id: 'buffalo', name: 'Buffalo Hot', perk: 'burnHits', perkText: 'Smacks set feet on fire (4 dmg/s)',
    shape: 'round', base: 'tomato', cheese: 1, toppings: ['chicken', 'blueCheese', 'hotSauce'], crust: '#cf8a38', cost: 120, route: 'special', rarity: Rarity.Rare,
  },
  {
    id: 'breakfast', name: 'Breakfast Club', perk: 'combo', perkText: 'Combos last 0.6s longer',
    shape: 'round', base: 'white', cheese: 0.9, toppings: ['bacon', 'egg', 'cheddar'], crust: '#d79c4a', cost: 80, route: 'special', rarity: Rarity.Common,
  },
  {
    id: 'seafood', name: 'Frutti di Mare', perk: 'slowHits', perkText: 'Smacks chill feet (-20% speed)',
    shape: 'round', base: 'tomato', cheese: 0.5, toppings: ['shrimp', 'mussel', 'squid', 'basil'], crust: '#d39646', cost: 130, route: 'special', rarity: Rarity.Rare,
  },
  {
    id: 'taco', name: 'Taco Fiesta', perk: 'double', perkText: '10% chance to smack twice',
    shape: 'round', base: 'tomato', cheese: 1, toppings: ['beef', 'cheddar', 'lettuce', 'tomato', 'nacho'], crust: '#d8a245', cost: 135, route: 'special', rarity: Rarity.Rare,
  },
  {
    id: 'spinach', name: 'Spinach & Feta', perk: 'regenAll', perkText: 'Every pizza regrows 1 slice each wave',
    shape: 'round', base: 'white', cheese: 0.7, toppings: ['spinach', 'feta', 'garlic'], crust: '#d9a050', cost: 275, route: 'special', rarity: Rarity.Epic,
  },
  {
    id: 'detroit', name: 'Detroit Red Top', perk: 'execute', perkText: 'Feet under 12% HP are smacked out instantly',
    shape: 'square', base: 'white', cheese: 1, toppings: ['pepperoni', 'redStripes'], crust: '#b8742c', cost: 370, route: 'milestone', rarity: Rarity.Rare,
  },
  {
    id: 'deepdish', name: 'Chicago Deep Dish', perk: 'radius', perkText: '+20% smack area',
    shape: 'deep', base: 'tomato', cheese: 0, toppings: ['sausage', 'parmesan', 'basil'], crust: '#c88a3e', cost: 400, route: 'milestone', rarity: Rarity.Rare,
  },
  {
    id: 'smores', name: 'S\'mores', perk: 'superStart', get perkText() { return superStartText(40); },
    shape: 'round', base: 'choc', cheese: 0, toppings: ['marshmallow', 'chocolate'], crust: '#b97a3e', cost: 420, route: 'milestone', rarity: Rarity.Rare,
  },
  {
    id: 'bianca', name: 'Patate e Rosmarino', perk: 'coinsWave', perkText: '+8 tips for every wave cleared',
    shape: 'round', base: 'white', cheese: 0.6, toppings: ['potato', 'rosemary', 'parmesan'], crust: '#dca355', cost: 160, route: 'pizzeria', rarity: Rarity.Common,
  },
  {
    id: 'unicorn', name: 'Unicorn Dream', perk: 'critDmg', perkText: '+60% critical smack damage',
    shape: 'round', base: 'white', cheese: 0, toppings: ['marshmallow', 'sprinkles', 'strawberry'], crust: '#e0a86a', cost: 440, route: 'milestone', rarity: Rarity.Rare,
  },
  {
    id: 'golden', name: 'The Golden Pie', perk: 'luck', perkText: 'Better upgrade rarity & +15% tips',
    shape: 'round', base: 'tomato', cheese: 1, toppings: ['pepperoni', 'goldLeaf', 'basil'], crust: '#e0a83e', cost: 700, route: 'milestone', rarity: Rarity.Epic,
  },
];

PIZZAS.push(...CONTENT_PIZZAS);

export const PIZZA_BY_ID: Record<string, PizzaType> = Object.fromEntries(PIZZAS.map((p) => [p.id, p]));

/** Enhance a Pizza: each perk's stronger version. Perks with numbers are about +50% (Run.recompute
 * counts an enhanced pizza as 1.5 of its perk); the rest get an upgraded effect, handled where the
 * perk is (GameScene). Every perk needs an entry, so a new perk can't ship without its enhanced one. */
export const ENHANCED_PERK: Record<PizzaPerk, string | (() => string)> = {
  damage: '+15% smack damage',
  coins: '+30% tips from feet',
  stun: '+12% chance to stun feet',
  explode: 'Smacked-down feet explode (23 dmg)',
  regen: 'Regrows a slice every 13s',
  shield: 'Blocks the first 2 stomps each wave',
  burnStomper: 'Feet that stomp it burn 50% hotter',
  crit: '+9% critical smack chance',
  slices: 'Extra hearty: 14 slices instead of 8',
  slowAbove: 'Feet above it move 38% slower',
  thick: 'Thick crust: 45% chance to block a stomp',
  super: () => meterBoostText(53),
  score: '+38% score',
  luck: 'Better upgrade rarity & +23% tips',
  garlic: 'Garlic aura: feet above it take 9 dmg/s',
  reroll: '+2 free upgrade rerolls each wave',
  healWeakest: 'Patches the weakest pizza by 2 slices each wave',
  knockback: '+53% smack knockback',
  burnHits: 'Smacks set feet on fire (6 dmg/s)',
  combo: 'Combos last 0.9s longer',
  slowHits: 'Smacks chill feet (-30% speed)',
  double: '15% chance to smack twice',
  regenAll: 'Every pizza regrows 2 slices each wave',
  execute: 'Feet under 18% HP are smacked out instantly',
  radius: '+30% smack area',
  superStart: () => superStartText(60),
  coinsWave: '+12 tips for every wave cleared',
  critDmg: '+90% critical smack damage',
  splash: 'Smacks splash 6 dmg onto nearby feet',
  bigHurt: '+23% damage to feet above half HP',
  bossDmg: '+30% damage to bosses and mini-bosses',
  tenthCrit: 'Every 7th smack is a guaranteed crit',
  cutter: '+2 orbiting cutters',
  neighbourShield: 'It and neighbours block 1st stomp',
  sturdyMulti: 'Immune to multi-stomps; 15% stomp block',
  immuneEffects: 'It and neighbours resist soggy, scorch',
  heatAbove: 'Feet hovering above burn (4.5 dmg/s)',
  rotate: 'Each wave: stronger dmg, tips, regrow or shield',
  quickTips: '+2 tips per smack within 1s of the last',
  counterDiscount: 'Pizza counter prices -23%',
  extraConsumable: '+2 consumable cards offered each wave',
  crustBonus: '+23% Golden Crusts if on table at end',
  refund: 'Refunds 75% of its price when swapped',
  preserve: 'Neighbours go stale a quarter as fast',
  neverStale: 'Never stale; bosses +2 freshness to all',
  staleHeal: 'When it goes stale, heals every other pizza 3 slices',
  riseOnce: 'Rises once with 5 slices when destroyed',
  bossRegrow: '8 slices, all regrow after every boss',
  stunVuln: 'Stunned feet nearby take +75% damage',
  markFirst: '1st attacker each wave takes 3x damage',
  disarm: 'Smacked feet above lose trait for 5s',
  slamStun: () => slamStunText().replace('1.5s', '2.5s').replace('may stun', 'often stun'),
  miniWeak: 'Mini-bosses spawn with 30% less health',
  bounceTop: "First 2 smacks above it each wave: to top",
  perkBoost: "Every other pizza's perk is 8% stronger",
  freeTopping: 'Every 3rd wave: 1 free shop topping',
  // Phase 3
  tipsAbove: '+2 tips for every foot defeated above it',
  nearDmg: 'Smacks near it deal +15% damage',
  slowWait: 'Hovering feet slow 15% more per second',
  wave5Tips: () => tunaText(true),
  fullSpeed: 'Smacks 15% faster with all slices left',
  stompMeter: 'Stomps on it charge your meter 8%',
  meatball: 'Kills above it roll a meatball (×1.5)',
  fastDmg: '+23% damage to fast feet',
  bossShield: '+2 shields at the start of boss waves',
  hoverFire: 'Feet hovering over 1.3s catch fire',
  freshTips: "+15% tips while it's fully fresh",
  stickyStomp: 'Stompers get sticky (60% slow, 3s)',
  slipStomp: 'Its stomper slips (0.8s stun)',
  neighbourRegrow: 'Neighbours regrow a slice every 2 waves',
  honeyStomp: 'Hot honey: 60% slow, burns 1.5×/s',
  fullBoss: 'Bosses take +23% damage at full slices',
  scoreAbove: '+45% score from feet above it',
  crustWaves: '+1 Golden Crust per 7 waves it survives',
  phaseHeal: 'Heals 2 slices when a boss changes phase',
  firstFreeze: "Each wave's first stomper freezes for 3s",
  killReroll: 'Every 7 kills above it: a free reroll',
  varietyDmg: '+8% damage per different pizza out',
  shinyDouble: 'Shiny feet three times as likely',
  bossTips: '+30% tips on boss waves',
  miniDmg: 'Mini-bosses take +38% damage',
  eventDrops: 'Event peel drops 38% more likely',
  knockAbove: '+60% knockback above it',
  stompCooldown: "Can't be stomped twice within 3s",
  goldenDouble: 'Golden feet pay triple tips',
  actStart: "+15% dmg & tips on an act's first wave",
  slayer: '+30% damage to bosses',
  bigStart: 'Starts every run with 12 slices',
  killSlices: 'Every 70 kills: +1 slice on every pizza',
  perfectTips: '+75% tips on perfect waves',
  burnAbove: 'Feet above it burn 50% hotter; fireproof',
  crustRun: '+15% Golden Crusts if on table at end',
  peelDmg: '+1.5% damage for every 10 peels you own',
  comboLong: 'Combos last 2.5 times as long',
  firstBack: 'First pizza lost comes back fully baked',
  smackSpeed: 'Smacks 23% faster',
  nightDmg: '+30% damage on night stages',
  frostFire: 'Stompers frozen 2s, then burned hotter',
  surviveOnce: 'Once a run, it survives on 3 slices',
  rainbow: 'Each wave: borrows an enhanced perk',
  postBoss: '×2.5 damage the wave after a boss',
  fireLane: '15% of smacks breathe fire down a lane',
  ghostPass: '38% of stomps on it pass right through',
  mystery: 'A random huge perk, revealed on wave 1',
  eventChance: 'Wave events 38% more likely',
  timeStop: 'Each wave starts with feet frozen 4.5s',
  meteor: 'Every 10s a meteor hits a foot (×3)',
  erupt: 'Its last slice lost: erupts, ×15 to all',
  pinata: 'Kills above it: 30% burst into tips',
  orbitRing: 'Two ghost pineapple rings orbit it (×1)',
  goldenDiscount: 'Golden Menu items cost 38% less',
  treasure: "A richer chest on each stage's wave 4",
  nonna: 'Twice per act, fully heals every pizza',
  // the pizza plan's step 3
  lossTips: '+18% tips the wave after a slice is lost',
  bluePlate: '+8% smack damage and +8% tips',
  fondueStick: 'Feet that stomp it stick for 0.5s',
  roofKnock: '+12% knockback on feet above it',
  stargazer: '+5% crit chance, +15% crit damage',
  killRush: 'Smacks 8% faster for 3s after a kill',
  halfStomp: 'First 2 stomps each wave: half a slice',
  undeadDmg: '+15% damage to ghosts and the undead',
  waveTips: '+9 tips at the start of every wave',
  kitchenSink: 'Each wave: +8% damage, tips or crit',
  stoneStomp: 'Once a wave a stomp turns to stone: 1.5s',
  danceBeat: 'Every 20s a dance beat slows feet 30%',
  // the pizza plan's step 4, batch 1
  inkSpray: 'Smacks spray ink: feet wander for 2.5s',
  snowball: 'Every 5th smack: a snowball freezes 2s',
  pieSplat: 'Kills leave a pie splat: slips for 1.5s',
  sandWall: 'A sand wall blocks 3 stomps each wave',
  critQuake: 'Crits shake the table: +15% dmg for 3s',
  steamVent: 'Every 13s steam blows diving feet back',
  sootAbove: 'Feet above it are lost in soot for 3s',
  comet: 'Every 8s a comet hits the toughest ×4',
  ghostAlly: '22% of kills: a ghost blocks one stomp',
  // the pizza plan's step 4, batch 2
  forgeWaves: '+1.5% damage a wave survived (max 60%)',
  gorgonGaze: 'First foot above each wave: stone 5s, ×2',
  tripleBite: 'Every 2nd smack hits three times',
  mazeLost: 'Stompers get lost: 3s late, a new lane',
  emberTrail: 'Kills leave embers: next foot burns 9/s',
  sirenSong: 'Every 17s a song freezes every foot 1.5s',
  harpyGust: 'Every 5s feet above are blown 150px up',
  goldenFleece: 'Bosses and mini-bosses drop +75% tips',
  whirlpool: '15% of smacks: a whirlpool stuns 1.5s',
  // the pizza plan's step 4, batch 3
  fenrirHowl: 'Pizza lost: all feet flee, stunned 1s',
  bridgeLane: 'Each wave a lane is bridged: +60% damage',
  skaldSaga: '+4.5% damage per boss beaten this run',
  frostbite: 'Chilled or frozen feet take +38% damage',
  surtrSpread: 'Burning kills spread fire to 2 feet',
  serpentCoil: 'First diver each wave: coiled 4.5s',
  echo: 'Copies the perk beside it, enhanced',
  // the pizza plan's step 5, batch 1: the first Legendaries
  nonnaLadle: 'Twice a wave the ladle blocks a stomp ×5',
  silverTray: 'Every 10s a tray bats all divers back up',
  firstBake: 'Fresh each wave; once, 2 slices over max',
  // the pizza plan's step 5, batch 2: Act 2's Legendaries
  bigTopCannon: 'Cannon pie ×8 every 13s; all feet laugh',
  citadelWall: 'Each wave the citadel blocks 4 stomps',
  tidalWash: 'Every 3rd wave: feet washed up, +1 slice',
  // the pizza plan's step 5, batch 3: Act 3's Legendaries
  croutonPortal: '1.5% of smacks portal a foot; bosses ×10',
  hearthRoar: 'Every 17s a roar stuns all 2s; +30% dmg',
  blackHole: 'Every 13s a black hole pulls in all feet',
  // the pizza plan's step 5, batch 4: Act 4's Legendaries
  pigeonCatch: 'Every 7s a pigeon carries off a diver',
  doughRise: 'Beaten feet rise 6s as dough: bite ×0.75',
  stoneFirst: "Every pie's first 2 stomps a wave: stone",
  // the pizza plan's step 5, batch 5: Act 5's Legendaries
  queenGlide: 'Smacks glide on to the next foot: ×0.75',
  brainFreeze: 'Once a wave, a pie at 3: all frozen 6s',
  krakenHoard: '+7.5% damage a wave unstomped (max 75%)',
  // the pizza plan's step 5, batch 6: Act 6's Legendaries
  hammyBeam: 'Every 13s a HA! beam up its lane: ×6',
  stompRewind: 'Twice a wave a stomp rewinds: slice back',
  bossIgloo: "Boss waves: each pie's igloo blocks 3",
};

/** A perk's enhanced text. */
export function enhancedText(perk: PizzaPerk): string {
  const t = ENHANCED_PERK[perk];
  return typeof t === 'function' ? t() : t;
}

/** Quattro Stagioni's seasons: the perk it grants each wave, with its plain and enhanced text. */
export const SEASONS: PizzaPerk[] = ['damage', 'coins', 'regen', 'shield'];
