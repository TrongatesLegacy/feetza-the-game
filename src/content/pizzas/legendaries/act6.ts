// The pizza plan's step 5, batch 6: Act 6's Legendaries, from Cold and Dark's Slopes
// (the Lumberjack, the Yeti) and Cellar (the Poltergeist, the Phantom King), whose boss, the Phantom King, guards the
// Pizzeria's gate. The draft had one Act 6 Legendary (Hammy Ha) and five for Act 9, so two of Act 9's spare drafts
// moved here with their perks and routes, re-themed to Act 6 (section 17):
//   L27 Hammy Ha (Rare Find): its charge on the Slopes, Alpine speck glowing, then the HA! beam up its lane.
//   L26 The Witching Hour (Pizzeria; drafted as Hourglass of Kronos): the Phantom King's haunted clock in the Cellar,
//       rewinding a stomp once a wave.
//   L22 Yeti's Igloo (Pizzeria; drafted as Ambrosia): on boss waves the Yeti packs an igloo of snow round every pie.
//   L31 The Séance (Chef's Special; batch 11, Act 6's open slot): a séance at the Crypt's table; it channels the
//       spirit of the pizza at the head of the table, the leftmost it can copy, its perk 25% stronger (its rules:
//       src/core/legends11.ts, its looks src/game/legendView11.ts, its toppings src/content/art/toppings-legends11.ts,
//       its aura and signature src/game/legendAuras11.ts).
// Their gates are in src/game/legendary.ts; their perks are declared on each pizza below (their numbers: ACT6 in src/data/perkVocab.ts) and run in
// src/core/legends6.ts, their looks in src/game/legendView6.ts; their toppings are drawn in
// src/content/art/toppings-p13.ts; their auras and signatures in src/game/legendAuras6.ts.
// Their card text is generated from what each declares, or written by hand in `text` (src/game/pizzaText.ts); it must fit
// the shop's table tiles and counter rows (npm run golden checks it).

import { Pizza, type PizzaType } from '../../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../../data/pizzaNames';
import { ToppingArt } from '../../../data/toppingArt';
import { Rarity } from '../../../data/rarity';
import { Action, Cond, Effect, Guard, Outlives, Pick, Rule, Scope } from '../../../effects';
import { ACT6, Beamable, Custom, FeetUp } from '../../../data/perkVocab';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.HammyHa, name: 'Hammy Ha', perk: PizzaPerk.HammyBeam,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.KiMelt, ToppingArt.SpeckRibbons, ToppingArt.PinkOnionRings, ToppingArt.HamSparks, ToppingArt.KiOrb, ToppingArt.ChargeCrust], crust: Crust('#e2a860'), cost: 2700, route: Route.Rare, rarity: Rarity.Legendary, act: 6,
    text: {
      plain: 'Every 20s a HA! beam up its lane: ×6',
      enhanced: 'Every 13s a HA! beam up its lane: ×6',
      scene: [ACT6.beam],
    },
    effects: [
      Effect.Every(
        ACT6.beamEvery,
        Action.Custom(Custom.HammyCharge),
      ).At(Pick.Front(Beamable)).TicksWhile(Cond.AnyFoot(FeetUp)),
      Effect.WaveClose(Action.Custom(Custom.HammyDown)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
    ],
  }),
  Pizza({
    id: PizzaId.TheWitchingHour, name: 'The Witching Hour', perk: PizzaPerk.StompRewind,
    shape: Shape.Round, base: Base.Moon, cheese: 0, toppings: [ToppingArt.ClockDial, ToppingArt.GhostMozz, ToppingArt.CandleScamorza, ToppingArt.SandCrumbs, ToppingArt.CobwebCheese, ToppingArt.ClockCrust], crust: Crust('#b08a52'), cost: 2900, route: Route.Pizzeria, rarity: Rarity.Legendary, act: 6,
    text: {
      plain: 'Once a wave a stomp rewinds: slice back',
      enhanced: 'Twice a wave a stomp rewinds: slice back',
    },
    effects: [
      Effect.WaveStart(Action.Custom(Custom.RewindReady)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
      Effect.OnStomp(Action.Custom(Custom.Rewind)).Scope(Scope.Field).Only(Cond.Not(Cond.Haunted)).EvenIfDown,
    ],
  }),
  Pizza({
    id: PizzaId.YetisIgloo, name: "Yeti's Igloo", perk: PizzaPerk.BossIgloo,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.PowderRicotta, ToppingArt.PineSprigs, ToppingArt.FrostedBlueberries, ToppingArt.YetiFur, ToppingArt.IglooMozz, ToppingArt.SnowBlockCrust], crust: Crust('#dcb27a'), cost: 2800, route: Route.Pizzeria, rarity: Rarity.Legendary, act: 6,
    text: {
      plain: "Boss waves: each pie's igloo blocks 2",
      enhanced: "Boss waves: each pie's igloo blocks 3",
      scene: [ACT6.igloo],
    },
    effects: [
      Effect.WaveStart(Action.Custom(Custom.IglooUp)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
      Effect.Defend(
        Guard.Wall,
        Action.Custom(Custom.IglooWall),
      ).Scope(Scope.Field).Only(Cond.Not(Cond.Haunted)).Outlives(Outlives.Props),
      Effect.EachFrame(Action.Custom(Custom.IglooTick)).Scope(Scope.Field).Outlives(Outlives.Props),
      Effect.WaveClose(Action.Custom(Custom.IglooDown)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
    ],
  }),
  // The Séance (batch 11). What it channels: the leftmost pizza on the table it can copy, looking along from the left
  // (never itself or another Séance, never an Echo Slice, a dead, stale, frozen or possessed pie, a Mystery Meat not
  // yet revealed, or a perk Echo Slice won't copy: ECHO_SKIP, the once-a-run saves (The First Bake, Valhalla Feast,
  // The Very First Slice's last stand), the perks set up as a pie is placed and the other borrowers, Oven Between
  // Worlds among them). Its copy is its own (a second copy of that perk, doing what two of that pizza would), at its
  // own strength × 1.25: plain it copies the plain perk, enhanced the enhanced one. It re-channels the moment the
  // table changes, mid-wave too (a loss, a pie going stale or coming back, a swap or a move): its moment plays each
  // time (src/core/legends11.ts). Arcobaleno and the Oven never borrow it, Echo Slice never copies it.
  Pizza({
    id: PizzaId.Seance, name: 'The Séance', perk: PizzaPerk.Seance,
    shape: Shape.Round, base: Base.Ink, cheese: 0, toppings: [ToppingArt.CandleSauce, ToppingArt.EctoMozzarella, ToppingArt.WickGarlic, ToppingArt.SpiritBasil, ToppingArt.Planchette, ToppingArt.OuijaCrust], crust: Crust('#a8683a'), cost: 770, route: Route.Special, rarity: Rarity.Legendary, act: 6,
    text: {
      plain: "Copies the leftmost pizza's perk, +25%",
      enhanced: 'Copies the leftmost perk, enhanced, +25%',
      scene: [ACT6.seance],
    },
    effects: [
      Effect.Rule(
        Rule.Seance,
        ACT6.seance,
      ),
      // (its séance as each wave starts: a look, the channel is the rule's)
      Effect.WaveStart(Action.Custom(Custom.SeanceCall)).Scope(Scope.Own),
    ],
  }),
];
