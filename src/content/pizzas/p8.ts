// The pizza plan's step 5, batch 1 (docs/pizza-plan.md, section 12): the first Legendaries, Act 1's three.
//   L1 Nonna's Masterpiece (Pizzeria): Nonna's dish at the Trattoria, her ladle swatting the first stomp each wave.
//   L2 Silver Service (Milestone): the Head Waiter's silver tray skimming the table.
//   L3 The First Bake (Chef's Special): Opening Night's first pie out of the wood oven.
// Their gates (the Pizzeria's act boss on Hot, the milestone's feat, the counter only in Act 1's stages) are in
// src/game/legendary.ts; their perks run in src/game/pizzaLegends.ts; their toppings are drawn in
// src/content/art/toppings-p8.ts; their auras and signatures in src/game/legendAuras.ts.
// Their card text is generated from what each declares, or written by hand in `text` (src/game/pizzaText.ts); it must fit
// the shop's table tiles and counter rows (npm run golden checks it).

import type { PizzaType } from '../../data/pizzas';
import { Pizza } from '../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../data/pizzaNames';
import { ToppingArt } from '../../data/toppingArt';
import { Rarity } from '../../data/rarity';
import { Cond, Effect, Guard, Outlives, Scope, Unit } from '../../effects';
import { Batable, C, Custom } from '../../data/perkVocab';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.NonnasMasterpiece, name: "Nonna's Masterpiece", perk: PizzaPerk.NonnaLadle,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.NonnaRagu, ToppingArt.FiorDiLatte, ToppingArt.ParmShavings, ToppingArt.Basil, ToppingArt.NonnaSpoon, ToppingArt.FlourDust], crust: Crust('#d8954a'), cost: 2400, route: Route.Pizzeria, rarity: Rarity.Legendary, act: 1,
    text: {
      plain: 'Once a wave the ladle blocks a stomp: ×5',
      enhanced: 'Twice a wave the ladle blocks a stomp ×5',
      scene: [5],
    },
    effects: [
      Effect.Defend(
        Guard.Early,
        C(Custom.Ladle),
        { scope: Scope.Field, when: Cond.All(Cond.Alive, Cond.Not(Cond.Haunted)) },
      ),
      Effect.WaveStart(
        C(Custom.LadleReady),
        { scope: Scope.Field, outlives: Outlives.TidyUp },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SilverService, name: 'Silver Service', perk: PizzaPerk.SilverTray,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.CremeSpiral, ToppingArt.SalmonRose, ToppingArt.CremeRosette, ToppingArt.CaviarPearls, ToppingArt.SilverLeaf, ToppingArt.Dill, ToppingArt.SilverCrust], crust: Crust('#c4914f'), cost: 2000, route: Route.Milestone, rarity: Rarity.Legendary, act: 1,
    text: {
      plain: 'Every 15s a tray bats all divers back up',
      enhanced: 'Every 10s a tray bats all divers back up',
    },
    effects: [
      Effect.Every(
        Unit.Seconds(15),
        C(Custom.Tray),
        { fireIf: Cond.AnyFoot(Cond.All(Batable, Cond.Down(Unit.Px(300)))) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.TheFirstBake, name: 'The First Bake', perk: PizzaPerk.FirstBake,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.OilPools, ToppingArt.SanMarzano, ToppingArt.FiorDiLatte, ToppingArt.Basil, ToppingArt.SeaSalt, ToppingArt.WheatSprig, ToppingArt.WoodfireCrust], crust: Crust('#e0a050'), cost: 650, route: Route.Special, rarity: Rarity.Legendary, act: 1,
    text: {
      plain: 'Fresh every wave; once, a slice over max',
      enhanced: 'Fresh each wave; once, 2 slices over max',
      scene: [2],
    },
    effects: [
      Effect.WaveClose(
        C(Custom.BakeFreshen),
        { scope: Scope.Field },
      ),
      Effect.WaveStart(
        C(Custom.FirstBake),
        { scope: Scope.Field },
      ),
    ],
  }),
];
