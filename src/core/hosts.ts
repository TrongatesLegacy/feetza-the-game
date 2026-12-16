// The kits' hosts and arenas: what the topping kit, the pizza
// perks' kit, Zombie Outbreak, the hero and god kits and the goal trackers see of the game, provided by the `Game`. The
// view makes each kit with its look and hands it the host from here. Every foot and pizza a kit hands back is the
// view's own (`F`, `P`: the state with its picture), so the casts below only give back the type the kit forgot.

import { COMBO_BASE_WINDOW, MAX_PIZZAS } from '../config';
import { ADDS_PIZZA } from '../content/toppingData';
import { heatRank } from '../data/difficulty';
import { FOOT_BY_ID } from '../data/feet';
import { isBossWave, planWave } from '../game/Run';
import type { RunView } from '../game/heroGoals';
import { dealCards } from '../game/shopDeals';
import { persist, save } from '../systems/save';
import { peelPantheon } from '../data/peelDefs';
import type { FootState } from './foot';
import type { Game } from './game';
import type { HeroHost } from './heroKit';
import type { OutbreakHost } from './outbreak';
import type { PerkArena, PerkHost } from './perkKit';
import type { PizzaState } from './pizza';
import type { KitHost } from './toppingKit';
import type { ThrowsHost } from './throws';

/** What the topping kit may touch. */
export function toppingKitHost<F extends FootState, P extends PizzaState>(g: Game<F, P>): KitHost {
  return {
    run: () => g.run,
    feet: () => g.feet,
    alivePizzas: () => g.alivePizzas(),
    peelPos: () => g.peel.pos,
    now: () => g.clock.now,
    clock: () => g.clock,
    inWave: () => g.waveActive && !g.over && !g.inUpgrade,
    planSize: () => g.planSize,
    damage: (f, x, o) => g.combat.dealDamage(f as F, x * g.run.stats.damage, { source: o?.chain ? 'chain' : 'ability', knock: o?.knock ?? 80, quiet: o?.quiet, auto: true, tag: o?.tag ?? 'kit' }),
    hitFoot: (f, x, y) => g.combat.hitFoot(f as F, x, y),
    effects: (fx, ctx, color, vfx, tag) => g.peel.run(fx, ctx.foot ? { ...ctx, foot: ctx.foot as F } : { x: ctx.x, y: ctx.y }, color, vfx, false, tag ?? 'kit', true),
    tips: (n, x, y) => g.giveTips(Math.round(n * g.run.heatStats.heatTips), x, y),
    heal: (p, n) => g.healPizza(p as P, n),
    charge: (frac) => g.peel.charge(frac),
    bankCrusts: (n, x, y) => {
      g.run.bank(n);
      persist();
      g.look.crusts(Math.min(8, n * 2), x, y);
    },
    addClickable: (c) => g.addClickable(c),
    recompute: () => g.build.recompute(),
    smackRadius: () => g.run.stats.radius,
  };
}

/** What Zombie Outbreak may touch (its friendly zombies, their bites and bursts). */
export function outbreakHost<F extends FootState, P extends PizzaState>(g: Game<F, P>): OutbreakHost {
  return {
    feet: () => g.feet,
    alivePizzas: () => g.alivePizzas(),
    smack: () => g.run.stats.damage,
    damage: (f, x, kx, ky) => {
      const d = Math.hypot(f.cx - kx, f.cy - ky) || 1;
      g.combat.dealDamage(f as F, x, { source: 'ability', knock: 160 + 200 * Math.min(1, 120 / d), x: f.cx, y: f.cy });
    },
    kill: (f) => g.combat.killFoot(f as F, 'ability'),
    heal: (p, n) => {
      const was = p.slices;
      g.healPizza(p as P, n);
      return p.slices - was;
    },
    heatRank: () => heatRank(g.run.heat),
    live: () => g.waveActive && !g.over && !g.inUpgrade,
    zombieDown: (f) => {
      save.zombieKills[f.type.id] = (save.zombieKills[f.type.id] ?? 0) + 1;
      g.earnPeels();
    },
  };
}

/** The pizza perks' kit's arena: the field, the clock, the Ghost's pizza, the world's pace and the props it adds. */
export function perkKitArena<F extends FootState, P extends PizzaState>(g: Game<F, P>): PerkArena {
  return {
    allFeet: () => g.feet,
    allPizzas: () => g.pizzas,
    alivePizzas: () => g.alivePizzas(),
    now: () => g.clock.now,
    clock: () => g.clock,
    possessed: () => g.possessedPizza,
    inWave: () => g.inWave(),
    dramatic: (sec) => g.dramatic(sec),
    banner: (big, small, kind) => g.banner(big, small, kind),
    addClickable: (c) => g.addClickable(c),
  };
}

/** What the pizza perks' kit may touch. */
export function perkKitHost<F extends FootState, P extends PizzaState>(g: Game<F, P>): PerkHost {
  return {
    run: () => g.run,
    dealDamage: (f, amount, source, knock, tag) => g.combat.dealDamage(f as F, amount, { source, knock, x: f.cx, y: f.cy, tag }),
    giveTips: (n, x, y) => g.giveTips(n, x, y),
    healPizza: (p, n) => g.healPizza(p as P, n),
    // (Bifröst Rainbow's share of a stomp: as Pizza Party's shares land, with no foot)
    shareStomp: (p, n) => g.combat.applyStomp(p as P, null, n, false),
    neighbours: (p) => g.neighbours(p as P),
    recompute: () => g.build.recompute(),
    addReroll: () => g.freeRerollsLeft++,
    toast: (id, title, body) => g.look.toast(g.look.portrait('pizza', id), title, body),
    relane: (f) => g.lanes.relane(f as F),
    kill: (f) => g.combat.killFoot(f as F, 'explode'),
  };
}

/** The slice of the game the hero and god moves may use. */
export function heroKitHost<F extends FootState, P extends PizzaState>(g: Game<F, P>): HeroHost {
  return {
    peelPos: () => g.peel.pos,
    feet: () => g.feet,
    live: () => g.feet.filter((f) => f.hittable && !f.phased),
    pizzas: () => g.pizzas,
    now: () => g.clock.now,
    clock: () => g.clock,
    stats: () => g.run.stats,
    wave: () => g.run.wave,
    heat: () => g.run.heat,
    location: () => g.location,
    backdrop: () => g.backdrop,
    inWave: () => g.waveActive && !g.over && !g.inUpgrade,
    hurt: (f, x, o) => g.combat.dealDamage(f as F, x * g.run.stats.damage, { source: o?.source ?? 'ability', knock: o?.knock ?? 120, x: f.cx, y: f.cy, quiet: o?.quiet, passive: g.heroes.passiveNow, hero: true }),
    kill: (f) => {
      f.wool = 0;
      g.combat.killFoot(f as F, 'ability');
    },
    tips: (n, x, y) => g.giveTips(n, x, y),
    coins: () => g.run.coins,
    spend: (n) => {
      if (g.run.coins < n) return false;
      g.run.coins -= n;
      g.look.tipsTaken();
      return true;
    },
    heal: (p, n) => g.healPizza(p as P, n),
    revive: (p, n) => {
      p.revive(n);
      g.look.fx.healBurst(p.x, p.surfaceY);
      g.build.recompute();
    },
    // (a throw a passive launched still counts as the passive's when it lands: Mjölnir's boomerang)
    throwAt: (e, feet, color, onHit) => {
      const passive = g.heroes.passiveNow;
      const hit =
        onHit ??
        ((f: F, x: number) => {
          if (x > 0) g.combat.dealDamage(f, x * g.run.stats.damage, { source: 'ability', knock: e.knock ?? 120, x: f.cx, y: f.cy, passive, hero: true });
          for (const r of e.on ?? []) g.peel.apply(r, { foot: f, x: f.cx, y: f.cy }, color, 'burst', undefined, false, undefined, passive);
        });
      g.throws.launch(e, [...(feet as F[])], color, (f, x) => g.heroes.asPassive(passive, () => hit(f, x)));
    },
    runFx: (fx, ctx, color) => g.peel.run(fx, ctx as { foot?: F; x?: number; y?: number }, color, 'burst', false, undefined, g.heroes.passiveNow),
    meter: () => g.run.super,
    setMeter: (v) => (g.run.super = v),
    combo: () => g.run.combo,
    owned: () => g.run.owned,
    waveLeft: () => (g.plan ? Math.min(1, (g.plan.queue.length + g.feet.filter((f) => f.alive && !f.isBossLike).length) / Math.max(1, g.planSize)) : 1),
    holdCombo: (sec) => (g.run.comboTimer = Math.min(COMBO_BASE_WINDOW + g.run.stats.comboBonus, Math.max(g.run.comboTimer, 0) + sec)),
    swapAbility: (id) => g.peel.swapAbility(id),
    recompute: () => g.build.recompute(),
    peekWave: (n) => {
      const plan = { ...planWave(n, g.run.stats.luck, g.run.heat), n };
      g.heroT.plan = plan;
      return plan.queue.map((id) => FOOT_BY_ID[id]?.name ?? id);
    },
    peekShop: () => {
      if (isBossWave(g.run.wave)) return [];
      const tableFull = g.pizzas.length >= MAX_PIZZAS && !g.pizzas.some((p) => p.dead);
      // the same number of cards the shop itself will deal
      g.heroT.shop = dealCards(g.run, { exclude: tableFull ? [...ADDS_PIZZA] : [] });
      return g.heroT.shop.cards.map((u) => u.id);
    },
    ownedPeels: () => save.peels,
    skin: () => save.skin,
    bossesBeaten: () => save.bossesBeaten.length,
    pantheon: (id) => peelPantheon(id),
  };
}

/** What the thrown props see: the peel they leave and the feet they may pick. */
export function throwsHost<F extends FootState, P extends PizzaState>(g: Game<F, P>): ThrowsHost<F> {
  return { peelPos: () => g.peel.pos, feet: () => g.feet };
}

/** What the goal trackers see of the run. */
export function runView<F extends FootState, P extends PizzaState>(g: Game<F, P>): RunView {
  return {
    wave: g.run.wave,
    firstWave: g.heroT.firstWave,
    heat: g.run.heat,
    location: g.location,
    backdrop: g.backdrop,
    peel: g.peelId,
    pizzasAlive: g.alivePizzas().length,
    owned: g.run.owned,
    soldTops: g.run.kit.soldTops,
    chainToppings: g.build.chainToppings,
    bosses: g.heroT.bosses,
    pizzasLost: g.heroT.lost,
    victory: false,
    combo: g.run.combo,
    allFull: g.pizzas.length > 0 && g.pizzas.every((p) => !p.dead && p.slices >= p.maxSlices),
    stale: g.alivePizzas().some((p) => p.freshOn && p.stale),
    freshOn: g.run.heatStats.freshDrain > 0,
  };
}
