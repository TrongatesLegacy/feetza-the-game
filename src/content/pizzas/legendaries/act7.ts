// The pizza plan's step 5, batch 7 (docs/pizza-plan.md, section 19): Act 7's Legendaries, from the Comics act's
// Metropizza Rooftops (Lex Lugtoe, Doomstomp) and Doom Lab (Ultoe, Thanfoot), and the two nemesis variants of them
// that the act's heroes bring: Captain Pizzeria's Red Sole in the HYDRANT Bunker under the Doom Lab (wave 68), and
// Batpeel's Goth-Ham Rooftops in place of Metropizza (waves 61–65). All three fit Act 7 as drafted:
//   L16 Doom Gauntlet (Chef's Special): Doomstomp's gauntlet; whenever the peel's meter fires, a shockwave ×20.
//   L17 Star-Spangled Crust (Milestone: beat the Red Sole on Hot or hotter): Captain Pizzeria's shield, thrown by
//       your peel every 10 s, ricocheting between 5 feet.
//   L18 Midnight Slice (Rare Find): Goth-Ham's night; on night stages every foot is marked, ×1.5.
// Their gates are in src/game/legendary.ts; their perks are declared on each pizza below (their numbers: ACT7 in
// src/data/perkVocab.ts) and run in src/core/legends7.ts, their looks in src/game/legendView7.ts; their toppings are
// drawn in src/content/art/toppings-act7.ts; their auras and signatures in src/game/legendAuras7.ts.
// Their card text is written by hand in `text` (src/game/pizzaText.ts: a one-off and an aura read worse generated);
// it must fit the shop's table tiles and counter rows (npm run golden checks it).

import { Pizza, type PizzaType } from '../../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../../data/pizzaNames';
import { ToppingArt } from '../../../data/toppingArt';
import { Rarity } from '../../../data/rarity';
import { Action, Cond, Effect, Meter, Outlives, Pick, Scope, Target } from '../../../effects';
import { ACT7, Custom, FeetUp, Look, Markable, Ricochetable } from '../../../data/perkVocab';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.DoomGauntlet, name: 'Doom Gauntlet', perk: PizzaPerk.DoomShockwave,
    shape: Shape.Round, base: Base.Pesto, cheese: 0, toppings: [ToppingArt.DoomPesto, ToppingArt.ArmourSalami, ToppingArt.ReactorOlives, ToppingArt.KrackleCapers, ToppingArt.GauntletFist, ToppingArt.RivetCrust], crust: Crust('#8a7a5a'), cost: 780, route: Route.Special, rarity: Rarity.Legendary, act: 7,
    text: {
      plain: 'Your slam shockwaves every foot: ×20',
      enhanced: 'Your slam shockwaves every foot: ×30',
      scene: [ACT7.shock],
    },
    effects: [
      Effect.Charged(
        Meter.Press,
        Action.Custom(Custom.DoomShock),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.StarSpangledCrust, name: 'Star-Spangled Crust', perk: PizzaPerk.ShieldRicochet,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.StarRings, ToppingArt.PepperStripes, ToppingArt.SpangleStars, ToppingArt.ShieldStar, ToppingArt.StarCrust], crust: Crust('#d8a050'), cost: 2600, route: Route.Milestone, rarity: Rarity.Legendary, act: 7,
    text: {
      plain: 'Every 10s a shield ricochets 5 feet: ×3',
      enhanced: 'Every 7s a shield ricochets 5 feet: ×3',
      scene: [ACT7.shieldHits, ACT7.shieldHit],
    },
    effects: [
      Effect.Every(
        ACT7.shieldEvery,
        Action.Custom(Custom.ShieldThrow),
      ).At(Pick.Front(Ricochetable)).TicksWhile(Cond.AnyFoot(FeetUp)),
    ],
  }),
  Pizza({
    id: PizzaId.MidnightSlice, name: 'Midnight Slice', perk: PizzaPerk.NightMark,
    shape: Shape.Round, base: Base.Ink, cheese: 0, toppings: [ToppingArt.InkRain, ToppingArt.SearchBeam, ToppingArt.NightOlives, ToppingArt.RainPearls, ToppingArt.MoonBurrata, ToppingArt.SlateCrust], crust: Crust('#4a4458'), cost: 2800, route: Route.Rare, rarity: Rarity.Legendary, act: 7,
    text: {
      plain: 'Night stages: every foot marked, ×1.5',
      enhanced: 'Night stages: every foot marked, ×1.75',
      scene: [ACT7.nightMarkEnhanced],
    },
    look: Look.For(Action.Mark, Look.NightMark),
    effects: [
      Effect.WaveStart(Action.Custom(Custom.NightFall)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
      Effect.Aura(
        Action.Mark(ACT7.nightMark, ACT7.markHeld, Target.InAura),
      ).Scope(Scope.Table).Only(Cond.All(Cond.NightStage, Markable)),
    ],
  }),
];
