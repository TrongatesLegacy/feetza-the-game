// The run's stats: the build worked out into run.stats through the
// modifier ledger (src/effects/ledger.ts), and everything that follows from them as they change: the pizzas'
// freshness caps, the toppings' procs on the peel bus (at their levels, the peel's passive part last), the orbiting
// cutters and garlic auras, and what the shop's situational toppings need to know.

import { UPGRADE_BY_ID } from '../content/toppingData';
import { procOf, type Stats } from '../data/upgrades';
import { applyAll, Effect as Eff, Op, Phase, Stat, Unit, type EffectData } from '../effects';
import type { ActionData } from '../effects/actions';
import { styleFor, type LookData } from '../effects/looks';
import { levelEffect } from '../effects/procLevel';
import { Source } from '../effects/source';
import { hasChainLightning } from '../game/cardText';
import { PeelGroup, type PeelSource } from '../game/peelBus';
import { peelStatEffects, procEffects } from '../game/peelEffects';
import { GHOST_SOURCE, type PeelStats, type TableSeat } from '../game/Run';
import type { FootState } from './foot';
import type { Game } from './game';
import type { PizzaState } from './pizza';

/** The STATS tab's key for a topping proc's damage (a throwing peel's passive throw counts as the peel's ability). */
const procTag = (id: string): string => (id === 'peel:also' ? 'ability' : `proc:${id}`);

export class Build<F extends FootState, P extends PizzaState> {
  private readonly g: Game<F, P>;
  /** Toppings owned that add chain lightning (counted in recompute, read by every goal event). */
  chainToppings = 0;
  /** The toppings' procs (at their levels) and the peel's passive part, as the peel's bus runs them. */
  procs: { id: string; effects: EffectData[]; look: LookData }[] = [];

  constructor(g: Game<F, P>) {
    this.g = g;
  }

  reset(): void {
    this.procs = [];
  }

  /** Work out the run's stats (into run.stats) through the modifier ledger (src/effects/ledger.ts): the build (the
   *  Pizzeria's upgrades, toppings, the table's perks), the peel's always-on stats, then the topping tricks, the
   *  Ghost's possession and the table-shaped perks on the capped build. run.ledger keeps what made each number. */
  compute(): Stats {
    const g = this.g;
    // Echo Slice copies what's beside it now (the table may have changed since the last time)
    g.perkKit.syncEchoes();
    const live = g.alivePizzas().filter((p) => p !== g.possessedPizza && p.perk);
    // an enhanced pizza's perk counts half as much again (and Mystery Meat's; a Séance's copy and a crowned pie more:
    // its weight, src/core/perkKit.ts)
    const seats: TableSeat[] = live.map((p) => ({ perk: p.perk!, source: g.perkKit.srcOf(p), weight: g.perkKit.weight(p) }));
    const enhanced = [...live.filter((p) => p.enhanced).map((p) => p.perk!), ...g.perkKit.bigPerks(live)];
    // always-on peel abilities (and a hero's always-on passive, its `also`) change stats before the caps
    const peel = g.ability;
    const peelStats: PeelStats[] = [{ source: Source.Peel, effects: peelStatEffects(peel) }];
    // (the place's rules: the wave in play's place, or in the shop the next wave's)
    const L = g.run.buildLedger(seats, peelStats, enhanced, g.placeNow());
    // (each pizza's line reads its strength with Napoletana's boost: Kitchen Sink's pick)
    const boost = g.perkKit.boost();
    for (const p of g.pizzas) p.boost = boost;
    g.kit.modifiers(L, g.alivePizzas().length);
    // the Ghost's possession turns the haunted pizza's perk against you
    const inv = g.possessedPizza?.ownPerk;
    if (inv) {
      const ghost = (list: EffectData[]) => applyAll(list, { ledger: L, source: GHOST_SOURCE, phase: Phase.Haunt });
      if (inv === 'coins' || inv === 'luck' || inv === 'coinsWave' || inv === 'quickTips') ghost([
        Eff.Stat(
          Stat.CoinMult,
          Op.Sub(Unit.Percent(20)),
        ),
        Eff.Stat(
          Stat.CoinMult,
          Op.AtLeast(Unit.Mult(0.2)),
        ),
      ]);
      else if (inv === 'damage' || inv === 'critDmg' || inv === 'bigHurt' || inv === 'bossDmg') ghost([
        Eff.Stat(
          Stat.Damage,
          Op.Mul(Unit.Mult(0.9)),
        ),
      ]);
      else if (inv === 'crit') ghost([
        Eff.Stat(
          Stat.CritChance,
          Op.Sub(Unit.Chance(6)),
        ),
        Eff.Stat(
          Stat.CritChance,
          Op.AtLeast(Unit.Chance(0)),
        ),
      ]);
      else ghost([
        Eff.Stat(
          Stat.Damage,
          Op.Mul(Unit.Mult(0.95)),
        ),
      ]);
    }
    g.perkKit.modifiers(L, [g.possessedPizza]);
    return g.run.settle(L, g.perkKit.valueCtx());
  }

  /** The stats worked out again, and everything that hangs on them. */
  recompute(): void {
    const g = this.g;
    this.chainToppings = Object.entries(g.run.owned).filter(([id, lvl]) => {
      const u = UPGRADE_BY_ID[id];
      return lvl > 0 && !!u && hasChainLightning(u);
    }).length;
    this.compute();
    for (const p of g.pizzas) {
      p.maxFresh = 10 + g.run.stats.freshBonus;
      if (p.fresh > p.maxFresh) p.setFresh(p.maxFresh);
    }
    this.procs = Object.entries(g.run.owned)
      .map(([id, lvl]) => ({ u: UPGRADE_BY_ID[id], lvl }))
      .map((x) => ({ ...x, proc: x.u && procOf(x.u) }))
      .filter((x) => x.proc && x.lvl > 0)
      .map((x) => ({ id: x.u.id, effects: x.proc!.effects.map((e) => levelEffect(e, x.lvl)), look: x.proc!.look }));
    // a throwing peel's passive throw runs like a proc
    const also = g.ability?.also;
    if (also?.effect) this.procs.push({ id: 'peel:also', effects: [
      also.effect,
    ], look: g.ability!.look });
    g.peel.syncBus(false);
    // (each keeps its timer while it's still owned)
    g.peelBus.set(PeelGroup.Procs, this.procs.map((pr): PeelSource => {
      const st = styleFor(pr.look, 'damage', { style: 'burst', colour: 0 });
      return {
        key: pr.id,
        effects: procEffects(pr.effects),
        run: (acts, fire) => {
          g.look.procFired(pr.id);
          g.peel.run(acts, g.peel.at(fire.ev, true), st.colour, st.style, false, procTag(pr.id), true, pr.look);
        },
        k: () => 1,
      };
    }));
    g.passives.syncCutters();
    g.passives.syncGarlic();
    // toppings that only make sense sometimes (Peel Roulette, Head Chef)
    const throwing = (acts: readonly ActionData[]) => acts.some((e) => e.a === 'throw');
    g.run.env = {
      otherPeels: g.peel.rouletteOptions(99).length,
      throws: !!g.ability && (throwing(g.ability.acts) || throwing(g.ability.also?.acts ?? [])) || this.procs.some((x) => x.effects.some((e) => 'actions' in e && throwing(e.actions))),
    };
  }
}
