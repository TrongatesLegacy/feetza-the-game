// The pizza plan's step 4, batch 1 (docs/pizza-plan.md): the 9 Epic Chef's Specials (E1–E9), each inspired by a boss.
// Dealt at the shop counter as an Epic Chef's Special from wave 5; bought with tips, they're yours for good. Their perks
// run in src/game/pizzaPerks.ts; their new toppings are drawn in src/content/art/toppings-p5.ts from each boss's art.
// Their card text is generated from what each declares, or written by hand in `text` (src/game/pizzaText.ts); it must fit
// the shop's table tiles and counter rows (npm run golden checks it).

import type { PizzaType } from '../../data/pizzas';
import { Pizza } from '../../data/pizzaDefs';
import { PizzaId, PizzaPerk, Shape, Base, Route, Crust } from '../../data/pizzaNames';
import { ToppingArt } from '../../data/toppingArt';
import { Rarity } from '../../data/rarity';
import { Action, Ally, Cond, Effect, Enh, Grow, Guard, HitStat, Nth, Outlives, Pick, Reset, Scope, Unit } from '../../effects';
import { C, Custom, F, Flag, InPlay, Standing } from '../../data/perkVocab';

export const pizzas: PizzaType[] = [
  Pizza({
    id: PizzaId.SquidInkNero, name: 'Squid Ink Nero', perk: PizzaPerk.InkSpray,
    shape: Shape.Round, base: Base.Ink, cheese: 0.1, toppings: [ToppingArt.InkPool, ToppingArt.Squid, ToppingArt.InkTentacle, ToppingArt.Lemon, ToppingArt.Parsley], crust: Crust('#3a2a3e'), cost: 260, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: 'Smacks spray ink: feet wander for 1.5s',
      enhanced: 'Smacks spray ink: feet wander for 2.5s',
      scene: [1.5, 2.5],
    },
    effects: [
      Effect.OnSmack(
        C(Custom.InkSpray),
        { scope: Scope.Sum, when: Cond.Alive },
      ),
      Effect.EachFrame(
        C(Custom.InkTick),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SnowballPie, name: 'Snowball Pie', perk: PizzaPerk.Snowball,
    shape: Shape.Round, base: Base.White, cheese: 0.2, toppings: [ToppingArt.Snowball, ToppingArt.Rosemary, ToppingArt.WhiteOnion, ToppingArt.FrostRim], crust: Crust('#dcc8a8'), cost: 230, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: 'Every 8th smack: a snowball freezes 2s',
      enhanced: 'Every 5th smack: a snowball freezes 2s',
      scene: [2],
    },
    effects: [
      Effect.OnSmack(
        C(Custom.Snowball),
        { scope: Scope.Each, nth: Nth(Enh(Unit.Count(8), Unit.Count(5)), 'snowN') },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.CreamPieSupreme, name: 'Cream Pie Supreme', perk: PizzaPerk.PieSplat,
    shape: Shape.Round, base: Base.Pink, cheese: 0, toppings: [ToppingArt.CreamSplats, ToppingArt.Strawberry, ToppingArt.MiniCreamPie, ToppingArt.Sprinkles], crust: Crust('#d9a050'), cost: 220, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: 'Kills leave a pie splat: next foot slips',
      enhanced: 'Kills leave a pie splat: slips for 1.5s',
      scene: [1.5],
    },
    effects: [
      Effect.OnKill(C(Custom.PieSplat)),
      Effect.Defend(
        Guard.Early,
        C(Custom.Slip),
        { scope: Scope.Field, when: Cond.Not(Cond.Pierces), outlives: Outlives.Props },
      ),
      Effect.WaveClose(
        C(Custom.EpicsAway),
        { scope: Scope.Field, outlives: Outlives.TidyUp },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SandcastleSundae, name: 'Sandcastle Sundae', perk: PizzaPerk.SandWall,
    shape: Shape.Round, base: Base.White, cheese: 0, toppings: [ToppingArt.BeachSand, ToppingArt.Sandcastle, ToppingArt.SeaShell, ToppingArt.Strawberry], crust: Crust('#e0b068'), cost: 250, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: 'A sand wall blocks 2 stomps each wave',
      enhanced: 'A sand wall blocks 3 stomps each wave',
      scene: [2, 3],
    },
    effects: [
      Effect.WaveStart(
        C(Custom.SandUp),
        { scope: Scope.Field, outlives: Outlives.TidyUp },
      ),
      Effect.Defend(
        Guard.Wall,
        C(Custom.SandWall),
        { scope: Scope.Field, when: Cond.Not(Cond.Haunted), outlives: Outlives.Props },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.TRexRibs, name: 'T-Rex Ribs', perk: PizzaPerk.CritQuake,
    shape: Shape.Round, base: Base.Bbq, cheese: 0.25, toppings: [ToppingArt.DinoPrints, ToppingArt.RibBone, ToppingArt.Onion, ToppingArt.SpringOnion], crust: Crust('#b8702e'), cost: 240, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: 'Crits shake the table: +10% dmg for 3s',
      enhanced: 'Crits shake the table: +15% dmg for 3s',
      scene: [3],
    },
    effects: [
      Effect.OnCrit(C(Custom.Quake)),
      Effect.PerHit(
        HitStat.Damage,
        Grow.Mul(Unit.Percent(10)),
        { when: F(Flag.Quaking) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.SteamBunPie, name: 'Steam Bun Pie', perk: PizzaPerk.SteamVent,
    shape: Shape.Round, base: Base.Bbq, cheese: 0.1, toppings: [ToppingArt.BaoBun, ToppingArt.CarrotGear, ToppingArt.SpringOnion, ToppingArt.Chili], crust: Crust('#d8b07a'), cost: 270, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: 'Every 20s steam blows diving feet back',
      enhanced: 'Every 13s steam blows diving feet back',
    },
    effects: [
      Effect.Every(
        Unit.Seconds(20),
        C(Custom.SteamVents),
        { fireIf: Cond.AnyFoot(Cond.All(Standing, Cond.Diving, Cond.Down(Unit.Px(300)))) },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.ChimneySootPie, name: 'Chimney Soot Pie', perk: PizzaPerk.SootAbove,
    shape: Shape.Round, base: Base.Tomato, cheese: 0.15, toppings: [ToppingArt.BrickChorizo, ToppingArt.BlackPepper, ToppingArt.SootDust], crust: Crust('#6a4a36'), cost: 210, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: 'Feet above it are lost in soot for 2s',
      enhanced: 'Feet above it are lost in soot for 3s',
      scene: [2, 3],
    },
    effects: [
      Effect.EachFrame(
        C(Custom.SootTick),
        { scope: Scope.Field },
      ),
      Effect.EachFrame(
        C(Custom.SootCloud),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.CometCalzone, name: 'Comet Calzone', perk: PizzaPerk.Comet,
    shape: Shape.Calzone, base: Base.Tomato, cheese: 0, toppings: [ToppingArt.CometCalzone], crust: Crust('#b88a5a'), cost: 320, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: 'Every 12s a comet hits the toughest ×4',
      enhanced: 'Every 8s a comet hits the toughest ×4',
      scene: [4],
    },
    effects: [
      Effect.Every(
        Unit.Seconds(12),
        C(Custom.Comet),
        { at: Pick.Toughest(InPlay), reset: Reset.Wave },
      ),
    ],
  }),
  Pizza({
    id: PizzaId.PhantomWaltz, name: 'Phantom Waltz', perk: PizzaPerk.GhostAlly,
    shape: Shape.Round, base: Base.White, cheese: 0.35, toppings: [ToppingArt.GhostMozz, ToppingArt.GhostRose, ToppingArt.BlackGarlic], crust: Crust('#c8b8c8'), cost: 300, route: Route.Special, rarity: Rarity.Epic,
    text: {
      plain: '15% of kills: a ghost blocks one stomp',
      enhanced: '22% of kills: a ghost blocks one stomp',
      scene: [22],
    },
    effects: [
      Effect.OnKill(
        Action.Summon(Ally.FriendlyGhost),
        { chance: Unit.Chance(15), cap: Unit.Chance(60) },
      ),
      Effect.WaveOpen(
        C(Custom.GhostsBack),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
      Effect.Defend(
        Guard.Wall,
        C(Custom.GhostGuard),
        { scope: Scope.Field, when: Cond.Not(Cond.Haunted), outlives: Outlives.Props },
      ),
      Effect.EachFrame(
        C(Custom.GhostTick),
        { scope: Scope.Field, outlives: Outlives.Props },
      ),
    ],
  }),
];
