// Automatic-attack pizzas: perks that hit without a smack (burns, auras, cutters, meteors, meatballs).
// Each pizza's role is worked out from what its perk declares (src/data/itemRoles.ts) and npm run golden checks it's in
// this file; the registry (src/content/pizzaData.ts) lists every pizza in its order. Declaring one: see
// the Pizza builder, src/data/pizzaDefs.ts. Their toppings' pictures are drawn in src/content/art/toppings-*.ts; their card text is generated from
// what each declares, or written by hand in `text` (src/game/pizzaText.ts).

import { Custom, InPlay, Look } from '../../data/perkVocab';
import { Pizza, whole, type PizzaType } from '../../data/pizzaDefs';
import { Base, Crust, PizzaId, PizzaPerk, Route, Shape } from '../../data/pizzaNames';
import { Rarity } from '../../data/rarity';
import { ToppingArt } from '../../data/toppingArt';
import { Action, Area, Cond, Dps, Effect, Enh, Op, Outlives, Pick, Reset, Rule, Scope, Stat, Target, Unit } from '../../effects';

const { scale } = Unit;

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.Marinara, name: 'Marinara', perk: PizzaPerk.Garlic,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.Garlic, ToppingArt.Basil], crust: Crust('#d39646'), cost: 45, route: Route.Special, rarity: Rarity.Common,
    effects: [
      Effect.Rule(
        Rule.Aura,
        Enh(Unit.Amount(6), Unit.Amount(9)),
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
    id: PizzaId.Bolognese, name: 'Bolognese', perk: PizzaPerk.Meatball,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.6, toppings: [ToppingArt.Ragu, ToppingArt.Meatball, ToppingArt.Parmesan, ToppingArt.Basil], crust: Crust('#d0903e'), cost: 65, route: Route.Special, rarity: Rarity.Common,
    effects: [
      Effect.OnKill(Action.Custom(Custom.Meatball, { hit: Unit.Mult(1) })).Scope(Scope.Target),
    ],
  }),
  Pizza({
    id: PizzaId.ChorizoPepper, name: 'Chorizo & Pepper', perk: PizzaPerk.HoverFire,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.9, toppings: [ToppingArt.Chorizo, ToppingArt.RedPepper, ToppingArt.GreenPepper, ToppingArt.Onion], crust: Crust('#cc8a3a'), cost: 70, route: Route.Special, rarity: Rarity.Common,
    effects: [
      Effect.Aura(Action.Custom(Custom.ChorizoFlare, { after: Enh(Unit.Seconds(2), Unit.Seconds(1.3)), burn: Unit.Seconds(4), dps: Unit.Amount(10) })).Scope(Scope.Target).Only(Cond.All(Cond.Hovering, Cond.Burnable)),
    ],
  }),
  Pizza({
    id: PizzaId.BuffaloHot, name: 'Buffalo Hot', perk: PizzaPerk.BurnHits,
    shape: Shape.Round, base: Base.Tomato, cheese: 1, toppings: [ToppingArt.Chicken, ToppingArt.BlueCheese, ToppingArt.HotSauce], crust: Crust('#cf8a38'), cost: 120, route: Route.Special, rarity: Rarity.Rare,
    stats: (c) => [
      Effect.Stat(
        Stat.BurnDps,
        Op.Add(scale(Unit.Amount(4), c)),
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
  Pizza({
    id: PizzaId.InfernoCalzone, name: 'Inferno Calzone', perk: PizzaPerk.BurnAbove,
    shape: Shape.Calzone, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.InfernoCracks], crust: Crust('#b4582c'), cost: 580, route: Route.Milestone, rarity: Rarity.Rare,
    effects: [
      Effect.Aura(Action.Burn(Dps.Flat(6), Unit.Seconds(0.6), Target.InAura)).Scope(Scope.Target).Only(Cond.Over),
      Effect.Rule(Rule.Fireproof),
    ],
  }),
  Pizza({
    id: PizzaId.HauntedHawaiian, name: 'Haunted Hawaiian', perk: PizzaPerk.OrbitRing,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.7, toppings: [ToppingArt.Ham, ToppingArt.PineappleRing, ToppingArt.HauntedGlow], crust: Crust('#a8b890'), cost: 410, route: Route.Rare, rarity: Rarity.Rare, finish: { glow: 0x8aff9a, sparkle: true },
    effects: [
      Effect.EachFrame(Action.Custom(Custom.RingsTick, { rings: Enh(Unit.Count(1), Unit.Count(2)), hit: Unit.Mult(1), every: Unit.Seconds(0.6) })).Scope(Scope.Field).Outlives(Outlives.Props),
      Effect.WaveClose(Action.Custom(Custom.RingsDown)).Scope(Scope.Field).Outlives(Outlives.TidyUp),
    ],
  }),
  Pizza({
    id: PizzaId.DragonFruitFlambe, name: 'Dragon Fruit Flambé', perk: PizzaPerk.FireLane,
    shape: Shape.Round, base: Base.Pink, cheese: 0, toppings: [ToppingArt.DragonFruit, ToppingArt.FlambeFlames], crust: Crust('#c87a44'), cost: 900, route: Route.Rare, rarity: Rarity.Epic, finish: { glow: 0xff6a3a, sparkle: true },
    text: {
      plain: '10% of smacks breathe fire down a lane',
      enhanced: '15% of smacks breathe fire down a lane',
    },
    look: Look.For(Action.Area, Look.FireLane),
    effects: [
      Effect.OnSmack(
        Unit.Chance(10),
        Action.Area(Area.Column(Unit.Px(120), Cond.Hittable), Action.Damage(Unit.Mult(1), Target.Each), Action.Burn(Dps.Plain(Unit.Mult(0.5)), Unit.Seconds(3), Target.Each)),
      ).Scope(Scope.Sum),
    ],
  }),
  Pizza({
    id: PizzaId.MeteoriteMargherita, name: 'Meteorite Margherita', perk: PizzaPerk.Meteor,
    shape: Shape.Round, base: Base.Ink, cheese: 0.5, toppings: [ToppingArt.MeteorRock, ToppingArt.Mozzarella, ToppingArt.Basil], crust: Crust('#8a6040'), cost: 1050, route: Route.Rare, rarity: Rarity.Epic, finish: { glow: 0xff8a2a, sparkle: true },
    look: Look.For(Action.Custom, Look.Fired),
    effects: [
      Effect.Every(
        Unit.Seconds(15),
        Action.Custom(Custom.Meteor, { hit: Unit.Mult(3) }),
      ).At(Pick.Random(InPlay)).Reset(Reset.Wave),
    ],
  }),
  Pizza({
    id: PizzaId.VolcanoCalzone, name: 'Volcano Calzone', perk: PizzaPerk.Erupt,
    shape: Shape.Calzone, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.LavaVents], crust: Crust('#7a4a30'), cost: 1000, route: Route.Rare, rarity: Rarity.Epic, finish: { glow: 0xff5a1a, sparkle: true },
    effects: [
      Effect.OnDestroyed(Action.Custom(Custom.Erupt, { hit: Enh(Unit.Mult(10), Unit.Mult(15)) })).Scope(Scope.Own),
    ],
  }),
  Pizza({
    id: PizzaId.CometCalzone, name: 'Comet Calzone', perk: PizzaPerk.Comet,
    shape: Shape.Calzone, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.CometCalzone], crust: Crust('#b88a5a'), cost: 320, route: Route.Special, rarity: Rarity.Epic,
    effects: [
      Effect.Every(
        Unit.Seconds(12),
        Action.Custom(Custom.Comet, { hit: Unit.Mult(4) }),
      ).At(Pick.Toughest(InPlay)).Reset(Reset.Wave),
    ],
  }),
  Pizza({
    id: PizzaId.EmberShade, name: 'Ember Shade', perk: PizzaPerk.EmberTrail,
    shape: Shape.Round, base: Base.Ink, cheese: 0.15, toppings: [ToppingArt.ShadeSmoke, ToppingArt.EmberCoals, ToppingArt.Chili], crust: Crust('#4a3a3e'), cost: 760, route: Route.Pizzeria, rarity: Rarity.Epic,
    effects: [
      Effect.OnKill(Action.Custom(Custom.Embers, { max: Unit.Count(6) })).Only(Cond.NotEcho),
      Effect.EachFrame(Action.Custom(Custom.EmberTick, { dps: Enh(Unit.Amount(6), Unit.Amount(9)) })).Scope(Scope.Field).Outlives(Outlives.Props),
    ],
  }),
  Pizza({
    id: PizzaId.SurtrsEmberCrust, name: "Surtr's Ember Crust", perk: PizzaPerk.SurtrSpread,
    shape: Shape.Round, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.MuspelCoals, ToppingArt.SurtrBlade, ToppingArt.Chili], crust: Crust('#5a2a1a'), cost: 950, route: Route.Milestone, rarity: Rarity.Epic,
    effects: [
      Effect.OnKill(Action.Custom(Custom.SpreadFire, { max: Unit.Count(3), reach: Unit.Px(700) })).Only(Cond.All(Cond.NotEcho, Cond.Burning)),
    ],
  }),
];
