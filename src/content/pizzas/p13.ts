// The pizza plan's step 5, batch 6 (docs/pizza-plan.md, section 17): Act 6's Legendaries, from Cold and Dark's Slopes
// (the Lumberjack, the Yeti) and Cellar (the Poltergeist, the Phantom King), whose boss, the Phantom King, guards the
// Pizzeria's gate. The draft had one Act 6 Legendary (Hammy Ha) and five for Act 9, so two of Act 9's spare drafts
// moved here with their perks and routes, re-themed to Act 6 (section 17):
//   L27 Hammy Ha (Rare Find): its charge on the Slopes, Alpine speck glowing, then the HA! beam up its lane.
//   L26 The Witching Hour (Pizzeria; drafted as Hourglass of Kronos): the Phantom King's haunted clock in the Cellar,
//       rewinding a stomp once a wave.
//   L22 Yeti's Igloo (Pizzeria; drafted as Ambrosia): on boss waves the Yeti packs an igloo of snow round every pie.
// Their gates are in src/game/legendary.ts; their perks are declared in src/game/perkEffects.ts (ACT6) and run in
// src/game/pizzaLegends6.ts, their looks in src/game/legendView6.ts; their toppings are drawn in
// src/content/art/toppings-p13.ts; their auras and signatures in src/game/legendAuras6.ts.
// perkText must stay at 40 characters or fewer (one card line).
import type { PizzaType } from '../../data/pizzas';
import { Rarity } from '../../data/rarity';

export const pizzas: PizzaType[] = [
  {
    id: 'hammyha', name: 'Hammy Ha', perk: 'hammyBeam', perkText: 'Every 20s a HA! beam up its lane: ×6',
    shape: 'round', base: 'white', cheese: 0, toppings: ['kiMelt', 'speckRibbons', 'pinkOnionRings', 'hamSparks', 'kiOrb', 'chargeCrust'], crust: '#e2a860', cost: 2700, route: 'rare', rarity: Rarity.Legendary, act: 6,
  },
  {
    id: 'witchinghour', name: 'The Witching Hour', perk: 'stompRewind', perkText: 'Once a wave a stomp rewinds: slice back',
    shape: 'round', base: 'moon', cheese: 0, toppings: ['clockDial', 'ghostMozz', 'candleScamorza', 'sandCrumbs', 'cobwebCheese', 'clockCrust'], crust: '#b08a52', cost: 2900, route: 'pizzeria', rarity: Rarity.Legendary, act: 6,
  },
  {
    id: 'yetiigloo', name: "Yeti's Igloo", perk: 'bossIgloo', perkText: "Boss waves: each pie's igloo blocks 2",
    shape: 'round', base: 'white', cheese: 0, toppings: ['powderRicotta', 'pineSprigs', 'frostedBlueberries', 'yetiFur', 'iglooMozz', 'snowBlockCrust'], crust: '#dcb27a', cost: 2800, route: 'pizzeria', rarity: Rarity.Legendary, act: 6,
  },
];
