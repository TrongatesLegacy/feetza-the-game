// The pizza plan's step 5, batch 3 (docs/pizza-plan.md, section 14): Act 3's Legendaries, from Out of This World's
// Alpine Lodge (Ice Skate Ivy, the Colossus) and Space (UFO Toe, the Cosmic Croc), whose boss, the Cosmic Croc, guards
// the Pizzeria's gate.
//   L7 Cosmic Crouton Supreme (Chef's Special): the Cosmic Croc's crouton moon, opening portals that take feet away.
//   L8 Roar Roast (Pizzeria): the Lodge's fireside roast, its hearth roaring up and stunning every foot.
//   L9 Black Olive Hole (Rare Find): Space's black hole, pulling every foot on the table towards it.
// Their gates are in src/game/legendary.ts; their perks run in src/game/pizzaLegends3.ts; their toppings are drawn in
// src/content/art/toppings-p10.ts; their auras and signatures in src/game/legendAuras3.ts.
// Their card text is generated from what each declares, or written by hand in `text` (src/game/pizzaText.ts); it must fit
// the shop's table tiles and counter rows (npm run golden checks it).

import type { PizzaType } from '../../data/pizzas';
import { Pizza } from '../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../data/pizzaNames';
import { ToppingArt } from '../../data/toppingArt';
import { Rarity } from '../../data/rarity';
import { Effect, HitStat, Outlives, Scope, Unit } from '../../effects';
import { By, C, Custom, Factor, PortalReady } from '../../data/perkVocab';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.CosmicCroutonSupreme, name: 'Cosmic Crouton Supreme', perk: PizzaPerk.CroutonPortal,
    shape: Shape.Round, base: Base.Ink, cheese: 0, toppings: [ToppingArt.NebulaSauce, ToppingArt.PlanetPepperoni, ToppingArt.CroutonCube, ToppingArt.CosmicParmesan, ToppingArt.CrocCrust], crust: Crust('#d89a50'), cost: 720, route: Route.Special, rarity: Rarity.Legendary, act: 3,
    text: {
      plain: '1% of smacks: portal a foot; bosses ×10',
      enhanced: '1.5% of smacks portal a foot; bosses ×10',
      scene: [10],
    },
    effects: [
      Effect.OnSmack(
        C(Custom.Portal),
        { chance: Unit.Chance(1), cap: Unit.Chance(5), when: PortalReady },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.RoarRoast, name: 'Roar Roast', perk: PizzaPerk.HearthRoar,
    shape: Shape.Round, base: Base.Bbq, cheese: 0, toppings: [ToppingArt.RoastGravy, ToppingArt.RoastBeef, ToppingArt.RoastPotato, ToppingArt.Lingonberry, ToppingArt.Rosemary, ToppingArt.HearthCrust], crust: Crust('#c47e3a'), cost: 2800, route: Route.Pizzeria, rarity: Rarity.Legendary, act: 3,
    text: {
      plain: 'Every 25s a roar stuns all 2s; +30% dmg',
      enhanced: 'Every 17s a roar stuns all 2s; +30% dmg',
      scene: [2, 17, 25, 30],
    },
    effects: [
      Effect.PerHit(
        HitStat.Damage,
        By(Factor.LegendRoar),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
      Effect.WaveClose(
        C(Custom.RoarEnd),
        { scope: Scope.Field, outlives: Outlives.TidyUp },
      ),
      Effect.OnSmack(
        C(Custom.RoarSparks),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
      Effect.EachFrame(
        C(Custom.Act3Timers),
        { scope: Scope.Field, outlives: Outlives.Follows },
      ),
      Effect.EachFrame(
        C(Custom.RippleStep),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.BlackOliveHole, name: 'Black Olive Hole', perk: PizzaPerk.BlackHole,
    shape: Shape.Round, base: Base.Ink, cheese: 0, toppings: [ToppingArt.AccretionSwirl, ToppingArt.StretchedOlive, ToppingArt.StarDust, ToppingArt.BlackOliveCore, ToppingArt.VoidCrust], crust: Crust('#b08048'), cost: 3000, route: Route.Rare, rarity: Rarity.Legendary, act: 3,
    text: {
      plain: 'Every 20s a black hole pulls in all feet',
      enhanced: 'Every 13s a black hole pulls in all feet',
      scene: [13, 20],
    },
    effects: [
      Effect.WaveClose(
        C(Custom.HoleEnd),
        { scope: Scope.Field, outlives: Outlives.TidyUp },
      ),
      Effect.EachFrame(
        C(Custom.HoleStep),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
    ],
  }),
];
