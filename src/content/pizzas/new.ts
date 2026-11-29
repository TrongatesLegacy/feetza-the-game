// The 28 Feetza 2.0 pizzas. Toppings not in src/art/pizzaArt.ts or toppingsExtra.ts are drawn in
// src/content/art/toppings-new.ts. Their card text
// is generated from what each declares, or written by hand in `text` (src/game/pizzaText.ts).

import type { PizzaType } from '../../data/pizzas';
import { Pizza, whole } from '../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../data/pizzaNames';
import { ToppingArt } from '../../data/toppingArt';
import { Rarity } from '../../data/rarity';
import { Effect, Enh, Op, Rule, Stat, Unit } from '../../effects';
import { slamStunText } from '../../game/slamMode';

const { scale } = Unit;

export const pizzas: PizzaType[] = [
  // ——— Offence ———
  Pizza({
    id: PizzaId.Nduja, name: 'Nduja', perk: PizzaPerk.Splash,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.8, toppings: [ToppingArt.Basil, ToppingArt.Nduja], crust: Crust('#d4923e'), cost: 200, route: Route.Pizzeria, rarity: Rarity.Common,
    text: {
      plain: 'Smacks splash 4 dmg onto nearby feet',
      enhanced: 'Smacks splash 6 dmg onto nearby feet',
    },
    stats: (c) => [
      Effect.Stat(
        Stat.SplashDmg,
        Op.Add(scale(Unit.Amount(4), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.HotHoneyPepperoni, name: 'Hot Honey Pepperoni', perk: PizzaPerk.BigHurt,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Chili, ToppingArt.CupPepperoni, ToppingArt.HoneyDrizzle], crust: Crust('#cf8a3a'), cost: 180, route: Route.Pizzeria, rarity: Rarity.Common,
    text: {
      plain: '+15% damage to feet above half HP',
      enhanced: '+23% damage to feet above half HP',
    },
    stats: (c) => [
      Effect.Stat(
        Stat.BigHurt,
        Op.Add(scale(Unit.Percent(15), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Calabrese, name: 'Calabrese', perk: PizzaPerk.BossDmg,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.CalabreseSalami, ToppingArt.LongChili, ToppingArt.Oregano], crust: Crust('#c9843a'), cost: 410, route: Route.Pizzeria, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.BossDmg,
        Op.Add(scale(Unit.Percent(20), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Puttanesca, name: 'Puttanesca', perk: PizzaPerk.TenthCrit,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.Olive, ToppingArt.Anchovy, ToppingArt.Caper], crust: Crust('#d39646'), cost: 250, route: Route.Pizzeria, rarity: Rarity.Common,
    text: {
      plain: 'Every 10th smack is a guaranteed crit',
      enhanced: 'Every 7th smack is a guaranteed crit',
    },
    stats: () => [
      Effect.Stat(
        Stat.TenthCrit,
        Op.On(),
      ),
    ],
    effects: [
      Effect.Rule(
        Rule.TenthCrit,
        Enh(Unit.Count(10), Unit.Count(7)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PhillyCheesesteak, name: 'Philly Cheesesteak', perk: PizzaPerk.Cutter,
    shape: Shape.Round, base: Base.White, cheese: 0.5, toppings: [ToppingArt.GreenPepper, ToppingArt.Onion, ToppingArt.Provolone, ToppingArt.Steak], crust: Crust('#d29a4c'), cost: 500, route: Route.Pizzeria, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.Cutters,
        Op.Add(whole(c)),
      ),
    ],
  }),
  // ——— Defence ———
  Pizza({
    id: PizzaId.GrandmaSquare, name: 'Grandma Square', perk: PizzaPerk.NeighbourShield,
    shape: Shape.Square, base: Base.White, cheese: 0.9, toppings: [ToppingArt.Garlic, ToppingArt.Basil, ToppingArt.CrushedTomato], crust: Crust('#c4843a'), cost: 390, route: Route.Pizzeria, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(
        Rule.Guard,
        Enh(Unit.Count(0), Unit.Count(1)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Stromboli, name: 'Stromboli', perk: PizzaPerk.SturdyMulti,
    shape: Shape.Square, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.StromboliLoaf], crust: Crust('#c98a3e'), cost: 160, route: Route.Milestone, rarity: Rarity.Common,
    text: {
      plain: 'Immune to double and squash stomps',
      enhanced: 'Immune to multi-stomps; 15% stomp block',
    },
    effects: [
      Effect.Rule(
        Rule.ThickCrust,
        Enh(Unit.Chance(0), Unit.Chance(15)),
      ),
      Effect.Rule(Rule.Sturdy),
    ],
  }),
  Pizza({
    id: PizzaId.PizzaBianca, name: 'Pizza Bianca', perk: PizzaPerk.ImmuneEffects,
    shape: Shape.Round, base: Base.White, cheese: 0.55, toppings: [ToppingArt.Basil, ToppingArt.Ricotta, ToppingArt.Lemon], crust: Crust('#ddb064'), cost: 170, route: Route.Milestone, rarity: Rarity.Common,
    effects: [
      Effect.Rule(
        Rule.Immune,
        Enh(Unit.Count(0), Unit.Count(1)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.TarteFlambee, name: 'Tarte Flambée', perk: PizzaPerk.HeatAbove,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.CremeFraiche, ToppingArt.WhiteOnion, ToppingArt.Lardons, ToppingArt.Chives], crust: Crust('#e2b46a'), cost: 260, route: Route.Pizzeria, rarity: Rarity.Common,
    effects: [
      Effect.Rule(
        Rule.HoverAura,
        Enh(Unit.Amount(3), Unit.Amount(4.5)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.QuattroStagioni, name: 'Quattro Stagioni', perk: PizzaPerk.Rotate,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.6, toppings: [ToppingArt.Stagioni], crust: Crust('#d6973f'), cost: 570, route: Route.Rare, rarity: Rarity.Rare,
    text: {
      plain: 'Each wave: dmg, tips, regrow or shield',
      enhanced: 'Each wave: stronger dmg, tips, regrow or shield',
    },
    effects: [
      Effect.Rule(Rule.Seasons),
    ],
  }),
  // ——— Economy ———
  Pizza({
    id: PizzaId.NewYorkSlice, name: 'New York Slice', perk: PizzaPerk.QuickTips,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Grease, ToppingArt.Oregano, ToppingArt.Chili], crust: Crust('#d79a48'), cost: 145, route: Route.Special, rarity: Rarity.Rare,
    text: {
      plain: '+1 tip per smack within 1s of the last',
      enhanced: '+2 tips per smack within 1s of the last',
    },
    stats: (c) => [
      Effect.Stat(
        Stat.QuickTips,
        Op.Add(Unit.Amount(Math.round(c))),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.KebabPizza, name: 'Kebab Pizza', perk: PizzaPerk.CounterDiscount,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.7, toppings: [ToppingArt.Onion, ToppingArt.KebabMeat, ToppingArt.Pepperoncini, ToppingArt.GarlicSauce], crust: Crust('#d39646'), cost: 150, route: Route.Special, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.CounterDiscount,
        Op.Add(scale(Unit.Percent(15), c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.MacCheese, name: 'Mac & Cheese', perk: PizzaPerk.ExtraConsumable,
    shape: Shape.Round, base: Base.White, cheese: 1, toppings: [ToppingArt.Macaroni, ToppingArt.Breadcrumbs], crust: Crust('#d9a050'), cost: 460, route: Route.Milestone, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.ExtraConsumable,
        Op.Add(whole(c)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.FigGorgonzola, name: 'Fig & Gorgonzola', perk: PizzaPerk.CrustBonus,
    shape: Shape.Round, base: Base.White, cheese: 0.6, toppings: [ToppingArt.Arugula, ToppingArt.Gorgonzola, ToppingArt.Fig, ToppingArt.Balsamic], crust: Crust('#d4984a'), cost: 450, route: Route.Pizzeria, rarity: Rarity.Rare,
    text: {
      plain: '+15% Golden Crusts if on table at end',
      enhanced: '+23% Golden Crusts if on table at end',
    },
    stats: (c) => [
      Effect.Stat(
        Stat.CrustBonus,
        Op.Add(scale(Unit.Percent(15), c)),
      ),
    ],
    effects: [
      Effect.Rule(Rule.CrustEarner),
    ],
  }),
  Pizza({
    id: PizzaId.PizzaAlTaglio, name: 'Pizza al Taglio', perk: PizzaPerk.Refund,
    shape: Shape.Square, base: Base.Tomato, cheese: 0.55, toppings: [ToppingArt.Zucchini, ToppingArt.Mortadella, ToppingArt.Pistachio], crust: Crust('#d8a24e'), cost: 150, route: Route.Pizzeria, rarity: Rarity.Common,
    effects: [
      Effect.Rule(
        Rule.Refund,
        Enh(Unit.Percent(50), Unit.Percent(75)),
      ),
    ],
  }),
  // ——— Freshness and healing ———
  Pizza({
    id: PizzaId.PicklePie, name: 'Pickle Pie', perk: PizzaPerk.Preserve,
    shape: Shape.Round, base: Base.White, cheese: 0.9, toppings: [ToppingArt.Garlic, ToppingArt.Pickle, ToppingArt.Dill], crust: Crust('#d6a050'), cost: 190, route: Route.Pizzeria, rarity: Rarity.Common,
    effects: [
      Effect.Rule(
        Rule.Preserve,
        Enh(Unit.Mult(0.5), Unit.Mult(0.25)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PumpkinSpice, name: 'Pumpkin Spice', perk: PizzaPerk.NeverStale,
    shape: Shape.Round, base: Base.White, cheese: 0.5, toppings: [ToppingArt.Pumpkin, ToppingArt.Sage, ToppingArt.Pepita], crust: Crust('#c8803a'), cost: 530, route: Route.Milestone, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(Rule.NeverStale),
      Effect.Rule(
        Rule.BossFreshen,
        Enh(Unit.Count(1), Unit.Count(2)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PizzaFritta, name: 'Pizza Fritta', perk: PizzaPerk.StaleHeal,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.Basil, ToppingArt.FriedPuff, ToppingArt.Ricotta], crust: Crust('#e8a83a'), cost: 460, route: Route.Rare, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(
        Rule.StaleHeal,
        Enh(Unit.Count(2), Unit.Count(3)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Carbonara, name: 'Carbonara', perk: PizzaPerk.RiseOnce,
    shape: Shape.Round, base: Base.White, cheese: 0.7, toppings: [ToppingArt.Guanciale, ToppingArt.BlackPepper, ToppingArt.CarbonaraYolk], crust: Crust('#d8a052'), cost: 490, route: Route.Milestone, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(
        Rule.Rise,
        Enh(Unit.Count(3), Unit.Count(5)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Lahmacun, name: 'Lahmacun', perk: PizzaPerk.BossRegrow,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.Mince, ToppingArt.Parsley], crust: Crust('#dcaa60'), cost: 430, route: Route.Pizzeria, rarity: Rarity.Rare,
    text: {
      plain: '6 slices, all regrow after every boss',
      enhanced: '8 slices, all regrow after every boss',
      scene: [6, 8],
    },
    effects: [
      Effect.Rule(
        Rule.FewerSlices,
        Unit.Count(2),
        Unit.Count(4),
      ),
      Effect.Rule(
        Rule.EnhanceSlices,
        Unit.Count(2),
      ),
      Effect.Rule(Rule.BossRegrow),
    ],
  }),
  // ——— Control ———
  Pizza({
    id: PizzaId.Okonomiyaki, name: 'Okonomiyaki', perk: PizzaPerk.StunVuln,
    shape: Shape.Round, base: Base.Bbq, cheese: 0, toppings: [ToppingArt.MayoZigzag, ToppingArt.Aonori, ToppingArt.Bonito, ToppingArt.PickledGinger], crust: Crust('#e0b070'), cost: 520, route: Route.Rare, rarity: Rarity.Rare,
    text: {
      plain: 'Stunned feet nearby take +50% damage',
      enhanced: 'Stunned feet nearby take +75% damage',
    },
    stats: (c) => [
      Effect.Stat(
        Stat.StunVuln,
        Op.Add(scale(Unit.Percent(50), c)),
      ),
    ],
    effects: [
      Effect.Rule(
        Rule.StunnedDmg,
        Enh(Unit.Mult(1.5), Unit.Mult(1.75)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Tandoori, name: 'Tandoori', perk: PizzaPerk.MarkFirst,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.8, toppings: [ToppingArt.Onion, ToppingArt.TandooriChicken, ToppingArt.Raita, ToppingArt.Parsley], crust: Crust('#d39040'), cost: 230, route: Route.Pizzeria, rarity: Rarity.Common,
    effects: [
      Effect.Rule(
        Rule.MarkFirst,
        Enh(Unit.Mult(2), Unit.Mult(3)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Greek, name: 'Greek', perk: PizzaPerk.Disarm,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.7, toppings: [ToppingArt.Onion, ToppingArt.Feta, ToppingArt.Kalamata, ToppingArt.Oregano], crust: Crust('#d9a050'), cost: 155, route: Route.Special, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(
        Rule.Disarm,
        Enh(Unit.Seconds(3), Unit.Seconds(5)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.CajunShrimp, name: 'Cajun Shrimp', perk: PizzaPerk.SlamStun,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.GreenPepper, ToppingArt.Andouille, ToppingArt.CajunShrimp], crust: Crust('#c98238'), cost: 510, route: Route.Milestone, rarity: Rarity.Rare,
    text: {
      plain: () => slamStunText(),
      enhanced: () => slamStunText().replace('1.5s', '2.5s').replace('may stun', 'often stun'),
    },
    stats: () => [
      Effect.Stat(
        Stat.SlamStun,
        Op.On(),
      ),
    ],
    effects: [
      Effect.Rule(
        Rule.SlamStun,
        Enh(Unit.Seconds(1.5), Unit.Seconds(2.5)),
        Enh(Unit.Chance(25), Unit.Chance(40)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SalsicciaEFriarielli, name: 'Salsiccia e Friarielli', perk: PizzaPerk.MiniWeak,
    shape: Shape.Round, base: Base.White, cheese: 0.8, toppings: [ToppingArt.Sausage, ToppingArt.Friarielli, ToppingArt.Chili], crust: Crust('#d29342'), cost: 220, route: Route.Pizzeria, rarity: Rarity.Common,
    stats: (c) => [
      Effect.Stat(
        Stat.MiniWeak,
        Op.Add(scale(Unit.Percent(20), c)),
      ),
    ],
  }),
  // ——— Wild ———
  Pizza({
    id: PizzaId.MallowMountain, name: 'Mallow Mountain', perk: PizzaPerk.BounceTop,
    shape: Shape.Round, base: Base.Choc, cheese: 0, toppings: [ToppingArt.GrahamCrumb, ToppingArt.MarshMountain], crust: Crust('#b98a52'), cost: 180, route: Route.Milestone, rarity: Rarity.Common,
    effects: [
      Effect.Rule(
        Rule.BounceTop,
        Enh(Unit.Count(1), Unit.Count(2)),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.Napoletana, name: 'Napoletana', perk: PizzaPerk.PerkBoost,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.Basil, ToppingArt.Buffalo, ToppingArt.CherryTomato, ToppingArt.Leopard], crust: Crust('#e6b86c'), cost: 520, route: Route.Pizzeria, rarity: Rarity.Rare,
    effects: [
      Effect.Rule(
        Rule.Boost,
        Unit.Percent(5),
      ),
    ],
  }),
  Pizza({
    id: PizzaId.BirthdayCakePizza, name: 'Birthday Cake Pizza', perk: PizzaPerk.FreeTopping,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.Sprinkles, ToppingArt.FrostingRosette, ToppingArt.Candles], crust: Crust('#e4b478'), cost: 540, route: Route.Rare, rarity: Rarity.Rare,
    text: {
      plain: 'Every 5th wave: 1 free shop topping',
      enhanced: 'Every 3rd wave: 1 free shop topping',
      scene: [1],
    },
    stats: () => [
      Effect.Stat(
        Stat.FreeTopping,
        Op.On(),
      ),
    ],
    effects: [
      Effect.Rule(
        Rule.FreeEvery,
        Enh(Unit.Count(5), Unit.Count(3)),
      ),
    ],
  }),
];
