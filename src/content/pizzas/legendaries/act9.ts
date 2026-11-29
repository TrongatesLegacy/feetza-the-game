// The pizza plan's step 5, batch 9 (docs/pizza-plan.md, section 21): Act 9's Legendaries, from the Greek act's
// Labyrinth (the Minotaur, Medusa) and Tartarus (Cerberus, Hades). All three fit Act 9 as drafted:
//   L23 Gorgon's Last Look (Rare Find, once Act 9 is cleared on any heat): Medusa's head, whose look still turns to
//       stone after she's gone; feet that stomp it turn to stone for 5 s and take ×3 (stronger in kind than the Epic
//       Gorgon's Gaze: every stomp that lands, not the first foot a wave; and bosses carry the ×3 too).
//   L24 Ariadne's Thread (Milestone: clear the Labyrinth on Hot or hotter): the thread that led Theseus out of the
//       Minotaur's maze; feet that dive on it have a 50% chance to lose their way and wander off the table (a kill).
//   L25 Triple Crown (Chef's Special): Cerberus, the three-headed hound at Tartarus's gate; every 9 s his three
//       heads bark at three feet: stunned 2 s, hit ×4.
// Their gates are in src/game/legendary.ts; their perks are declared on each pizza below (their numbers: ACT9 in
// src/data/perkVocab.ts) and run in src/core/legends9.ts, their looks in src/game/legendView9.ts; their toppings are
// drawn in src/content/art/toppings-act9.ts; their auras and signatures in src/game/legendAuras9.ts.
// Their card text is written by hand in `text` (src/game/pizzaText.ts: one-offs read worse generated); it must fit
// the shop's table tiles and counter rows (npm run golden checks it).

import { Pizza, type PizzaType } from '../../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../../data/pizzaNames';
import { ToppingArt } from '../../../data/toppingArt';
import { Rarity } from '../../../data/rarity';
import { Action, Cond, Effect, Grow, HitStat, Outlives, Scope, Target } from '../../../effects';
import { ACT9, Barkable, Custom, Factor } from '../../../data/perkVocab';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.GorgonsLastLook, name: "Gorgon's Last Look", perk: PizzaPerk.LastLook,
    shape: Shape.Round, base: Base.Pesto, cheese: 0, toppings: [ToppingArt.TempleMarble, ToppingArt.ChilliSerpents, ToppingArt.StatueShards, ToppingArt.GorgonOlives, ToppingArt.Gorgoneion, ToppingArt.PetrifiedCrust], crust: Crust('#b8ab8c'), cost: 2900, route: Route.Rare, rarity: Rarity.Legendary, act: 9,
    text: {
      plain: 'Feet that stomp it: stone 5s, take ×3',
      enhanced: 'Feet that stomp it: stone 5s, take ×4',
      scene: [ACT9.lookFor, ACT9.look, ACT9.lookEnhanced],
    },
    effects: [
      Effect.OnStomp(
        Action.Stone(ACT9.lookFor, Target.Stomper()),
        Action.Custom(Custom.LastLook),
      ).Scope(Scope.Target),
      Effect.EachFrame(Action.Custom(Custom.LastLookTick)).Scope(Scope.Field).Outlives(Outlives.Props),
      Effect.PerHit(
        HitStat.Damage,
        Grow.By(Factor.LastLook),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.AriadnesThread, name: "Ariadne's Thread", perk: PizzaPerk.ThreadWander,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.LabyrinthSauce, ToppingArt.GoldenThread, ToppingArt.MinotaurBresaola, ToppingArt.HoneyFigs, ToppingArt.ThreadClew, ToppingArt.MeanderCrust], crust: Crust('#c8945a'), cost: 2700, route: Route.Milestone, rarity: Rarity.Legendary, act: 9,
    text: {
      plain: 'Dives on it: 50% wander off the table',
      enhanced: 'Dives on it: 75% wander off the table',
      scene: [ACT9.threadChance, ACT9.threadEnhanced],
    },
    effects: [
      Effect.EachFrame(Action.Custom(Custom.ThreadWatch)).Scope(Scope.Field),
    ],
  }),
  Pizza({
    id: PizzaId.TripleCrown, name: 'Triple Crown', perk: PizzaPerk.TripleBark,
    shape: Shape.Round, base: Base.Bbq, cheese: 0, toppings: [ToppingArt.TartarusSmoke, ToppingArt.HoundChillies, ToppingArt.ChainOnions, ToppingArt.PomegranateSeeds, ToppingArt.TripleCrowns, ToppingArt.BrimstoneCrust], crust: Crust('#8a5a3a'), cost: 800, route: Route.Special, rarity: Rarity.Legendary, act: 9,
    text: {
      plain: 'Every 9s 3 barks: stun 2s, ×4',
      enhanced: 'Every 6s 3 barks: stun 2s, ×4',
      scene: [ACT9.barkEvery, ACT9.barkEnhanced, ACT9.barkHeads, ACT9.barkStun, ACT9.bark],
    },
    effects: [
      Effect.Every(
        ACT9.barkEvery,
        Action.Custom(Custom.TripleBark),
      ).TicksWhile(Cond.AnyFoot(Barkable)),
    ],
  }),
];
