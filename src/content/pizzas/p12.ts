// The pizza plan's step 5, batch 5 (docs/pizza-plan.md, section 16): Act 5's Legendaries, from Sea and Skates' Pier
// (the Jellyfish Flip-Flop, the Kraken) and Rink (Milkshake Max, the Queen of the Rink), whose boss, the Queen, guards
// the Pizzeria's gate. Two of the draft's themes were Act 6's (the Yeti's slopes and the Cellar), so those two were
// re-themed to Act 5 with their perks and routes kept (section 16):
//   L13 Queen's Glide (Rare Find): the Queen of the Rink's glide, every smack skating on to the next foot in its lane.
//   L14 Brain Freeze (Milestone; drafted as Avalanche Pie): Milkshake Max's BRAIN FREEZE, every foot buried in it.
//   L15 Kraken's Hoard (Pizzeria; drafted as Cellar Reserve): the Kraken's treasure, growing each wave it's left alone.
// Their gates are in src/game/legendary.ts; their perks are declared in src/game/perkEffects.ts (ACT5) and run in
// src/game/pizzaLegends5.ts, their looks in src/game/legendView5.ts; their toppings are drawn in
// src/content/art/toppings-p12.ts; their auras and signatures in src/game/legendAuras5.ts.
// perkText must stay at 40 characters or fewer (one card line).
import type { PizzaType } from '../../data/pizzas';
import { Rarity } from '../../data/rarity';

export const pizzas: PizzaType[] = [
  {
    id: 'queensglide', name: "Queen's Glide", perk: 'queenGlide', perkText: 'Smacks glide on to the next foot: ×0.5',
    shape: 'round', base: 'white', cheese: 0, toppings: ['rinkIce', 'neonRibbons', 'starPeppers', 'sequinPeppercorns', 'mirrorBurrata', 'queenCrust'], crust: '#e4b46e', cost: 2600, route: 'rare', rarity: Rarity.Legendary, act: 5,
  },
  {
    id: 'brainfreeze', name: 'Brain Freeze', perk: 'brainFreeze', perkText: 'Once a wave, a pie at 3: all frozen 4s',
    shape: 'round', base: 'pink', cheese: 0, toppings: ['shakeSwirl', 'frostFlakes', 'whipRosettes', 'shakeCherry', 'candyStraw', 'frostRim'], crust: '#e8c08a', cost: 2500, route: 'milestone', rarity: Rarity.Legendary, act: 5,
  },
  {
    id: 'krakenshoard', name: "Kraken's Hoard", perk: 'krakenHoard', perkText: '+5% damage a wave unstomped (max 50%)',
    shape: 'round', base: 'ink', cheese: 0, toppings: ['inkSea', 'pearlMozz', 'blackMussel', 'krakenTentacle', 'doubloonPotato', 'pierCrust'], crust: '#b8854e', cost: 2800, route: 'pizzeria', rarity: Rarity.Legendary, act: 5,
  },
];
