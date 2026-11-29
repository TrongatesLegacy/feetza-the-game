// The pizza plan's step 4, batch 2 (docs/pizza-plan.md): the 9 Epic Pizzeria pizzas (E10–E18), each inspired by Act 9's
// myths and its bosses. Bought with Golden Crusts in the Pizzeria (the Epic crust band); per step 1, Epic Pizzeria
// pizzas are never dealt as Pizzeria Specials on the counter. Their perks run in src/game/pizzaPerks.ts; their new
// toppings are drawn in src/content/art/toppings-p6.ts from each boss's art.
// Their card text is generated from what each declares, or written by hand in `text` (src/game/pizzaText.ts); it must fit
// the shop's table tiles and counter rows (npm run golden checks it).

import type { PizzaType } from '../../data/pizzas';
import { Pizza } from '../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../data/pizzaNames';
import { ToppingArt } from '../../data/toppingArt';
import { Rarity } from '../../data/rarity';
import { Action, Cond, Effect, Enh, Grow, HitStat, Nth, Outlives, Scope, Unit } from '../../effects';
import { By, C, Custom, Factor, FeetOn } from '../../data/perkVocab';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.ColossusForge, name: 'Colossus Forge', perk: PizzaPerk.ForgeWaves,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.12, toppings: [ToppingArt.ForgeGlow, ToppingArt.BronzePlates, ToppingArt.Chili], crust: Crust('#a8683a'), cost: 950, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: '+1% damage per wave survived (max 40%)',
      enhanced: '+1.5% damage a wave survived (max 60%)',
      scene: [1, 1.5, 40, 60],
    },
    effects: [
      Effect.WaveStart(
        Action.Later(Unit.Seconds(2.5), C(Custom.ForgeStrike)),
        { scope: Scope.Each },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.GorgonsGaze, name: "Gorgon's Gaze", perk: PizzaPerk.GorgonGaze,
    shape: Shape.Round, base: Base.Pesto, cheese: 0.3, toppings: [ToppingArt.StoneMozz, ToppingArt.GorgonSnake, ToppingArt.Olive, ToppingArt.Basil], crust: Crust('#b8a888'), cost: 880, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: 'First foot above each wave: stone 3s, ×2',
      enhanced: 'First foot above each wave: stone 5s, ×2',
      scene: [2, 3, 5],
    },
    effects: [
      Effect.EachFrame(
        C(Custom.GorgonTick),
        { scope: Scope.Field },
      ),
      Effect.EachFrame(
        C(Custom.GorgonStone),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
      Effect.PerHit(
        HitStat.Damage,
        By(Factor.Stone),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.ThreeHeadedHound, name: 'Three-Headed Hound', perk: PizzaPerk.TripleBite,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.ThreeTempers, ToppingArt.Meatball], crust: Crust('#8a4a2a'), cost: 1000, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: 'Every 3rd smack hits three times',
      enhanced: 'Every 2nd smack hits three times',
    },
    effects: [
      Effect.OnSwing(
        C(Custom.TripleBite),
        { scope: Scope.Each, nth: Nth(Enh(Unit.Count(3), Unit.Count(2)), 'biteN'), when: Cond.Alive },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.LabyrinthLasagne, name: 'Labyrinth Lasagne', perk: PizzaPerk.MazeLost,
    shape: Shape.Square, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.MazeLasagne, ToppingArt.Parmesan], crust: Crust('#c8903e'), cost: 820, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: 'Stompers get lost: 2s late, a new lane',
      enhanced: 'Stompers get lost: 3s late, a new lane',
      scene: [2, 3],
    },
    effects: [
      Effect.OnStomp(
        C(Custom.Lose),
        { scope: Scope.Target, when: Cond.All(Cond.Not(Cond.Boss), Cond.Not(Cond.Puppet), Cond.Not(Cond.Free)) },
      ),
      Effect.EachFrame(
        C(Custom.MazeTick),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.EmberShade, name: 'Ember Shade', perk: PizzaPerk.EmberTrail,
    shape: Shape.Round, base: Base.Ink, cheese: 0.15, toppings: [ToppingArt.ShadeSmoke, ToppingArt.EmberCoals, ToppingArt.Chili], crust: Crust('#4a3a3e'), cost: 760, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: 'Kills leave embers: next foot burns 6/s',
      enhanced: 'Kills leave embers: next foot burns 9/s',
      scene: [6, 9],
    },
    effects: [
      Effect.OnKill(
        C(Custom.Embers),
        { when: Cond.NotEcho },
      ),
      Effect.EachFrame(
        C(Custom.EmberTick),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SirensSong, name: "Siren's Song", perk: PizzaPerk.SirenSong,
    shape: Shape.Round, base: Base.White, cheese: 0.3, toppings: [ToppingArt.SirenScales, ToppingArt.Shrimp, ToppingArt.Pearl], crust: Crust('#d8b890'), cost: 1050, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: 'Every 25s a song freezes every foot 1.5s',
      enhanced: 'Every 17s a song freezes every foot 1.5s',
      scene: [1.5],
    },
    effects: [
      Effect.Every(
        Unit.Seconds(25),
        C(Custom.SirenSong),
        { tickIf: FeetOn, fireIf: FeetOn },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.HarpyFeatherPie, name: 'Harpy Feather Pie', perk: PizzaPerk.HarpyGust,
    shape: Shape.Round, base: Base.Bbq, cheese: 0.45, toppings: [ToppingArt.FriedChicken, ToppingArt.HarpyFeather, ToppingArt.Chili], crust: Crust('#b87a40'), cost: 720, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: 'Every 5s feet above are blown 100px up',
      enhanced: 'Every 5s feet above are blown 150px up',
      scene: [5, 100, 150],
    },
    effects: [
      Effect.WaveStart(
        C(Custom.HarpyReset),
        { scope: Scope.Field, outlives: Outlives.TidyUp },
      ),
      Effect.EachFrame(
        C(Custom.HarpyTick),
        { scope: Scope.Field },
      ),
      Effect.EachFrame(
        C(Custom.HarpyBlown),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.GoldenFleece, name: 'Golden Fleece', perk: PizzaPerk.GoldenFleece,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.FleeceCurls, ToppingArt.GoldLeaf, ToppingArt.Rosemary], crust: Crust('#e0b050'), cost: 780, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: 'Bosses and mini-bosses drop +50% tips',
      enhanced: 'Bosses and mini-bosses drop +75% tips',
    },
    effects: [
      Effect.OnKill(
        C(Custom.Fleece),
        { when: Cond.All(Cond.Boss, Cond.NotEcho) },
      ),
      Effect.PerHit(
        HitStat.Tips,
        Grow.Add(Unit.Percent(50)),
        { when: Cond.Boss },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.CharybdisSwirl, name: 'Charybdis Swirl', perk: PizzaPerk.Whirlpool,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.WhirlSauce, ToppingArt.Mussel, ToppingArt.Squid], crust: Crust('#c89a68'), cost: 900, route: Route.Pizzeria, rarity: Rarity.Epic,
    text: {
      plain: '10% of smacks: a whirlpool stuns 1.5s',
      enhanced: '15% of smacks: a whirlpool stuns 1.5s',
      scene: [1.5],
    },
    effects: [
      Effect.OnSmack(
        C(Custom.Whirlpool),
        { when: Cond.Alive, chance: Unit.Chance(10), cap: Unit.Chance(40) },
      ),
      Effect.EachFrame(
        C(Custom.WhirlTick),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
    ],
  }),
];
