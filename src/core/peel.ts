// The peel: where it is and where the player is aiming it, its stun
// and slow, the slam's stamp, and its runner: the peel's ability and the toppings' procs as the peel bus sets them off
// (the effects' actions picking their feet from the field), the Peel Slam, the meter, Peel Roulette's choices and swaps,
// and Shape-Shift's borrowed abilities. Plain state and the game clock; the looks go to the view (GameLook), the thrown
// props and the acts' answer to a new ability through the host (GameHost).

import { H, W } from '../config';
import { ChargeFrom, GameEvent } from '../effects';
import type { ActionData } from '../effects/actions';
import type { AnyEvent } from '../effects/events';
import { styleFor, type LookData } from '../effects/looks';
import { Rule } from '../effects/rule';
import { markFoot, pickEnh } from '../effects/status';
import { forgetShields, nthFires, PEEL_SOURCES, shieldMaxFirst, shieldRoom, shieldTaken } from '../effects/shieldLevers';
import type { FootTargetData } from '../effects/targets';
import { PEEL_SLAM, abilityFor, abilityKey, usesMeter, type Ability } from '../game/abilities';
import { setNemesisPeel } from '../game/nemesis';
import { PeelCustom, PeelFlag, peelParts, type PeelCustomId, type PeelFlagId } from '../game/peelEffects';
import { PeelGroup, type PeelBusHost, type PeelSource } from '../game/peelBus';
import { PeelFx } from '../game/peelFxEvents';
import { tableRuleAt } from '../game/perkRules';
import { passiveBoost, setSlamMode } from '../game/slamMode';
import type { DamageOpts } from './combat';
import type { FootState } from './foot';
import type { Game } from './game';
import type { PizzaState } from './pizza';
import { pick, rng, shuffle } from './rng';
import { Trait } from '../effects/trait';
import { peelById, unlockedPeels } from '../data/peelDefs';

/** Where a peel moment goes off: the foot (and point) that set it off. */
export interface PeelCtx<F> {
  foot?: F;
  x?: number;
  y?: number;
}

/** A foot a meter ability's effects reached (for its visual): where it was, whether it's a boss, what reached it. */
export interface HitRec {
  x: number;
  y: number;
  big: boolean;
  fx: Set<ActionData['a'] | 'dmg'>;
}

/** A peel ability's hit is elemental when it's fiery, frosty or zapping (insulated feet take none of it). */
const elementOf = (vfx: Ability['vfx']): DamageOpts['element'] => (vfx === 'fire' || vfx === 'frost' || vfx === 'zap' ? vfx : undefined);

/** The least time between a timed ability saying its name over the peel, in seconds. */
const NAME_GAP = 2;

export class Peel<F extends FootState, P extends PizzaState> {
  private readonly g: Game<F, P>;
  /** Where the peel actually is: it trails the pointer while slowed, offset by magnets. */
  pos = { x: W / 2, y: H / 2 };
  /** Where the player is aiming it (the mouse, the pad, a lane): magnets and Act 9's charioteer pull it. */
  pointer = { x: W / 2, y: H / 2 };
  /** Seconds the peel is stunned (it can't smack) and slowed (it trails the pointer) for. */
  stunT = 0;
  slowT = 0;
  /** When the last slam or meter ability landed (the game clock's time). */
  lastSlam = -99;
  /** A fight that has taken the slam button for a moment (the Sole Proprietor Unbound's golden peel): pressed, it
   *  answers instead (true: it took the press; false: the slam goes ahead). */
  slamTaken: (() => boolean) | null = null;
  /** Fights watching every smack the player makes, landed or blocked (the Mirror Peel copies them). */
  readonly smackWatch = new Set<(x: number, y: number) => void>();
  /** The ability the peel bus was last set up for (every run's set-up sets it afresh: syncBus(true)). */
  private busFor: Ability | null | undefined = undefined;
  /** While a meter ability's effects run: the feet they reach (for its visual). */
  private hits: Map<F, HitRec> | null = null;
  /** When a timed or wave-start ability last said its name (the game clock's time). */
  private namedAt = -99;

  constructor(g: Game<F, P>) {
    this.g = g;
  }

  /** A fresh run (the peel's place and pointer carry over, as the scene's always did). */
  reset(): void {
    this.stunT = 0;
    this.slowT = 0;
    this.lastSlam = -99;
    this.namedAt = -99;
  }

  // ——— the peel's place ———

  /** The player aims (the mouse or a stick): the peel follows at once unless it's slowed. */
  aim(x: number, y: number): void {
    this.pointer.x = x;
    this.pointer.y = y;
    if (this.slowT <= 0) {
      this.pos.x = x;
      this.pos.y = y;
    }
  }

  /** The peel jumps straight there, pointer and all (a lane picked; the bots' aim). */
  moveTo(x: number, y: number): void {
    this.pointer.x = x;
    this.pointer.y = y;
    this.pos.x = x;
    this.pos.y = y;
  }

  /** A foot pinches or grabs the peel (Oven Mitts and Man of Steel shrug it off). */
  stun(sec: number, label: string): void {
    const g = this.g;
    if (g.kit.peelGuard()) {
      g.look.fx.quip(this.pos.x, this.pos.y - 80, 'OVEN MITTS!', '#ffd23f', 30);
      return;
    }
    // Superpeel's Man of Steel
    if (g.heroes.peelImmune()) {
      g.look.fx.quip(this.pos.x, this.pos.y - 80, 'MAN OF STEEL', '#7fb0ff', 30);
      return;
    }
    g.heroT.stunned = true;
    g.tracker.emit('peelStunned', {});
    this.stunT = Math.max(this.stunT, sec);
    g.look.fx.quip(this.pos.x, this.pos.y - 80, label, '#ffd23f', 34);
    g.look.peelTint(0x9a9a9a);
    g.look.rumble(0.5, 200);
  }

  /** The peel trails the pointer for a while (brain freeze, sticky kelp). */
  slow(sec: number): void {
    if (this.g.kit.peelGuard() || this.g.heroes.peelImmune()) return;
    this.slowT = Math.max(this.slowT, sec);
  }

  /** One step of the peel (real seconds: its stun and slow run in real time, not the world's): stunned, slowed
   *  (trailing the pointer) or free. */
  follow(real: number): void {
    if (this.stunT > 0) {
      this.stunT -= real;
      if (this.stunT <= 0) this.g.look.peelTint(null);
    }
    if (this.slowT > 0) {
      this.slowT -= real;
      this.pos.x += (this.pointer.x - this.pos.x) * Math.min(1, real * 2.5);
      this.pos.y += (this.pointer.y - this.pos.y) * Math.min(1, real * 2.5);
      this.g.look.peelTint(0xa8dcff);
      if (this.slowT <= 0 && this.stunT <= 0) this.g.look.peelTint(null);
    } else {
      this.pos.x = this.pointer.x;
      this.pos.y = this.pointer.y;
    }
  }

  // ——— the meter and the peel bus ———

  /** Charge the meter by a fraction (a timed passive comes round sooner instead). */
  charge(frac: number): void {
    const g = this.g;
    if (g.peelBus.charge(ChargeFrom.Meter, frac)) return;
    if (!g.ability || usesMeter(g.ability)) g.run.super = Math.min(1, g.run.super + frac);
  }

  /** The peel bus's view of the game: the perk kit's shared actions, the field, the run being on, the peel's flags and
   *  one-offs (Zombie Outbreak's moments). */
  busHost(): PeelBusHost {
    const g = this.g;
    const flags: Record<PeelFlagId, () => boolean> = {
      [PeelFlag.InWave]: () => g.waveActive && !g.over && !g.inUpgrade,
    };
    const custom: Record<PeelCustomId, (ev: AnyEvent) => void> = {
      [PeelCustom.ZombieTurn]: (ev) => {
        if ('x' in ev && 'foot' in ev) g.outbreak.smacked(ev.foot, ev.x);
      },
      [PeelCustom.ZombieHeal]: (ev) => {
        if ('foot' in ev && ev.foot) g.outbreak.killed(ev.foot);
      },
    };
    return Object.assign(Object.create(g.perkKit.actionHost()) as PeelBusHost, {
      feet: () => g.feet,
      live: () => !g.over && !g.inUpgrade,
      flag: (id: string) => flags[id as PeelFlagId](),
      custom: (id: string, fire: { ev: AnyEvent }) => void custom[id as PeelCustomId](fire.ev),
    });
  }

  /** Put the peel's ability (and Zombie Outbreak's moments) on the peel bus when it's changed. `fresh`: a new peel or a
   *  borrowed ability starts its clock again; anything else (Act 9's home ground) keeps it. */
  syncBus(fresh: boolean): void {
    const g = this.g;
    if (!fresh && this.busFor === g.ability) return;
    this.busFor = g.ability;
    const a = g.ability;
    const parts = a ? peelParts(a) : null;
    const boost = () => passiveBoost(g.run.stats.superGain);
    const peel: PeelSource[] = parts ? [{ key: 'peel', effects: parts.peel, run: (_fx, fire) => this.fire(this.at(fire.ev, false)), k: () => boost().chance, rate: () => boost().timer }] : [];
    const outbreak: PeelSource[] = parts?.outbreak.length ? [{ key: 'outbreak', effects: parts.outbreak, k: () => 1 }] : [];
    g.peelBus.set(PeelGroup.Peel, peel, fresh);
    g.peelBus.set(PeelGroup.Outbreak, outbreak, fresh);
  }

  /** Where a peel moment's ability goes off: a kill's where the foot fell, a smack's or a stomp's on its foot, a
   *  wave's over the table; a timer's from the peel (a proc's) or the whole field (the ability's). */
  at(ev: AnyEvent, proc: boolean): PeelCtx<F> {
    if ('byAbility' in ev) return { x: ev.x, y: ev.y };
    if ('foot' in ev && ev.foot) return { foot: ev.foot as F, x: ev.foot.cx, y: ev.foot.cy };
    if ('wave' in ev) return { x: W / 2, y: 520 };
    return proc ? { x: this.pos.x, y: this.pos.y } : {};
  }

  /** Every step of a wave: an automatic ability goes off when its meter's full, then the peel bus's step for the
   *  ability (its charged clock) and for the procs (their timers look at the field once). */
  tick(dt: number): void {
    const g = this.g;
    if (!g.waveActive) return;
    const a = g.ability;
    if (a?.kind === 'auto' && g.run.super >= 1 && g.feet.some((f) => f.hittable)) {
      g.run.super = 0;
      // (no momentum: it fires by itself, and kills by automatic damage charge the meter too, so an idle player's
      // toppings would keep refilling their own oven. Only a pressed slam or ability fills it, in slam.)
      this.slamFired(true);
    }
    g.peelBus.emit(GameEvent.Tick, { dt }, [PeelGroup.Peel]);
    g.peelBus.emit(GameEvent.Tick, { dt, ready: g.feet.some((f) => f.hittable) }, [PeelGroup.Procs]);
  }

  // ——— the runner ———

  private targets(t: FootTargetData, ctx: PeelCtx<F>): F[] {
    const g = this.g;
    const live = g.feet.filter((f) => f.hittable && !f.phased);
    switch (t.to) {
      case 'all':
        return live;
      case 'peel':
        return live.filter((f) => f.distanceTo(this.pos.x, this.pos.y) <= t.r);
      case 'hit': {
        const x = ctx.foot?.cx ?? ctx.x ?? this.pos.x;
        const y = ctx.foot?.cy ?? ctx.y ?? this.pos.y;
        if (!t.r) return ctx.foot && ctx.foot.alive ? [ctx.foot] : live.filter((f) => f.distanceTo(x, y) <= 60).slice(0, 1);
        return live.filter((f) => f === ctx.foot || f.distanceTo(x, y) <= t.r!);
      }
      case 'random':
        return shuffle([...live]).slice(0, t.n);
      case 'front':
        return [...live].sort((a, b) => b.y - a.y).slice(0, t.n);
      case 'toughest':
        return [...live].sort((a, b) => Number(b.isBossLike) - Number(a.isBossLike) || b.hp - a.hp).slice(0, t.n);
      case 'pizzas': {
        const ps = g.alivePizzas();
        return live.filter((f) => ps.some((p) => Math.hypot(f.cx - p.x, f.cy - (p.surfaceY - 80)) <= t.r));
      }
      case 'blast': {
        const picks =
          t.pick === 'front'
            ? [...live].sort((a, b) => b.y - a.y).slice(0, t.n)
            : t.pick === 'toughest'
              ? [...live].sort((a, b) => Number(b.isBossLike) - Number(a.isBossLike) || b.hp - a.hp).slice(0, t.n)
              : shuffle([...live]).slice(0, t.n);
        const out = new Set<F>();
        for (const c of picks) {
          g.look.peelFx(PeelFx.Blast, { x: c.cx, y: c.cy, r: t.r });
          for (const f of live) if (f.distanceTo(c.cx, c.cy) <= t.r) out.add(f);
        }
        if (picks.length) g.look.peelFx(PeelFx.BlastSound, {});
        return [...out];
      }
    }
  }

  /** Run the peel's ability. ctx: the foot (and point) that set it off, for smack, kill and stomp triggers. */
  fire(ctx: PeelCtx<F> = {}): void {
    const g = this.g;
    const a = g.ability;
    if (!a || g.over || g.inUpgrade) return;
    const st = g.run.stats;
    const color = a.color;
    const big = a.kind === 'active' || a.kind === 'auto';
    if (big) {
      g.heroT.abilityUsed = true;
      g.tracker.emit('ability', {});
    }
    if (big && !a.custom) {
      // its own visual (src/game/abilityFx.ts) plays once the effects below have picked their feet
      this.hits = new Map();
      g.look.peelFx(PeelFx.Named, { name: a.name, color, x: W / 2, y: 420, big: true });
      this.lastSlam = g.clock.now;
    } else if (big) {
      // hand-built moves stage their own moment
      this.lastSlam = g.clock.now;
    } else if ((a.kind === 'every' || a.kind === 'wave') && g.clock.now - this.namedAt >= NAME_GAP) {
      // (a quick timer, Pearl Shell's, says its name at most every NAME_GAP seconds)
      this.namedAt = g.clock.now;
      g.look.peelFx(PeelFx.Named, { name: a.name, color, x: ctx.x ?? this.pos.x, y: ctx.y ?? this.pos.y, big: false });
    }
    // (an ability that fires itself on a timer or a hit is passive: it glances off held shields like a topping)
    let hits: HitRec[] | null = null;
    try {
      this.run(a.acts, ctx, color, a.vfx, true, undefined, !usesMeter(a), a.look);
      if (this.hits) hits = [...this.hits.values()];
    } finally {
      this.hits = null;
    }
    if (hits) g.look.abilityPlayed(a, hits);
    // Freeze Frame and Cajun Shrimp work on a meter ability the way they do on the Peel Slam
    if (big && (st.freezeSlam || st.slamStun)) {
      for (const f of g.feet) {
        if (!f.alive || !f.hittable) continue;
        if (st.freezeSlam) {
          f.stun(3, true);
          g.look.peelFx(PeelFx.Freeze, { foot: f });
        } else if (!f.isBossLike) f.stun(tableRuleAt(g.run.enhancedPerks, Rule.SlamStun, g.perkKit.tableBeyond(Rule.SlamStun)));
      }
      if (st.freezeSlam) g.look.peelFx(PeelFx.SlamFreezeSound, {});
    }
  }

  /** The peel's runner: a trigger's actions, picking their feet from
   *  the field; actions that share a target hit the same feet ("…then burn them"). tag: where the STATS tab files the
   *  damage (a topping proc's own key; the peel's ability when unset). passive: it fired by itself (a timed or on-hit
   *  ability, a topping proc, a hero's passive), so its hits glance off held guard shields. look: the item's (an
   *  action kind's own look overrides colour and style). */
  run(fx: readonly ActionData[], ctx: PeelCtx<F>, color: number, vfx: Ability['vfx'], fromAbility = false, tag?: string, passive = false, look?: LookData): void {
    const cache = new Map<string, F[]>();
    for (const e of fx) {
      const st = look ? styleFor(look, e.a, { style: vfx, colour: color }) : { style: vfx, colour: color };
      this.apply(e, ctx, st.colour, st.style, cache, fromAbility, tag, passive, look);
    }
  }

  apply(e: ActionData, ctx: PeelCtx<F>, color: number, vfx: Ability['vfx'], cache?: Map<string, F[]>, fromAbility = false, tag?: string, passive = false, look?: LookData): void {
    const g = this.g;
    const st = g.run.stats;
    const targets = (t: FootTargetData): F[] => {
      const k = JSON.stringify(t);
      const hitList = cache?.get(k);
      const list = hitList ? hitList.filter((f) => f.alive && f.hittable) : this.targets(t, ctx);
      if (!hitList) cache?.set(k, list);
      // a meter ability's visual hits the feet its effects reach, where they are now
      if (this.hits) {
        const kind = e.a === 'damage' ? 'dmg' : e.a;
        for (const f of list) {
          const r = this.hits.get(f) ?? { x: f.cx, y: f.cy, big: f.isBossLike, fx: new Set() };
          r.fx.add(kind);
          this.hits.set(f, r);
        }
      }
      return list;
    };
    // (what shows is the ability visuals' business: src/game/abilityFx.ts listens to PeelFx)
    const mark = (f: F) => g.look.peelFx(PeelFx.Hit, { foot: f, vfx, color });
    switch (e.a) {
      case 'damage':
        for (const f of targets(e.at)) {
          mark(f);
          // (its element is gameplay: the item's theme, never a look given to one kind of action)
          g.combat.dealDamage(f, e.hit.m * st.damage, { source: 'ability', knock: e.knock ?? 120, x: f.cx, y: f.cy, auto: !fromAbility, tag, passive, element: elementOf(look?.style ?? vfx) });
          // a passive ability's hits pick up Freeze Frame (chill) and Cajun Shrimp (sometimes stun)
          if (fromAbility && f.alive && g.ability && !usesMeter(g.ability)) {
            if (st.freezeSlam) {
              f.slowT = Math.max(f.slowT, 2);
              f.slowPct = Math.max(f.slowPct, 0.4);
            }
            if (st.slamStun && !f.isBossLike && rng.play() < tableRuleAt(g.run.enhancedPerks, Rule.SlamStun, g.perkKit.tableBeyond(Rule.SlamStun), 'b')) f.stun(1);
          }
        }
        break;
      case 'burn': {
        const sec = pickEnh(e.sec, false);
        const m = e.dps.d === 'smack' ? e.dps.m : e.dps.n;
        for (const f of targets(e.at)) {
          if (f.has(Trait.ImmuneBurn)) continue;
          g.look.peelFx(PeelFx.Burn, { foot: f });
          f.burnFromAbility = true;
          f.burnT = Math.max(f.burnT, sec);
          f.burnDps = Math.max(f.burnDps, m * st.damage);
        }
        break;
      }
      case 'slow': {
        const sec = pickEnh(e.sec, false);
        for (const f of targets(e.at)) {
          f.slowT = Math.max(f.slowT, sec);
          f.slowPct = Math.max(f.slowPct, e.pct);
        }
        break;
      }
      case 'stun':
      case 'freeze': {
        const sec = pickEnh(e.sec, false);
        const freeze = e.a === 'freeze';
        for (const f of targets(e.at)) {
          // bosses shrug off half of it
          f.stun(f.isBossLike ? sec / 2 : sec, freeze);
          if (freeze) g.look.peelFx(PeelFx.Freeze, { foot: f });
        }
        if (freeze) g.look.peelFx(PeelFx.FreezeSound, {});
        break;
      }
      case 'knock':
        for (const f of targets(e.at)) if (!f.isBossLike) f.knock(e.n);
        break;
      case 'mark':
        for (const f of targets(e.at)) {
          markFoot(f, e.mult, e.sec, g.clock.now);
          g.look.peelFx(PeelFx.Mark, { foot: f, color });
        }
        break;
      case 'chain': {
        // (a held guard shield it jumps to takes that jump, worn down as by what fires by itself, and it goes on)
        const from = targets(e.at)[0];
        if (!from) break;
        let prev = from;
        const done = new Set<F>([from]);
        g.look.peelFx(PeelFx.ChainSound, {});
        for (let i = 0; i < e.jumps; i++) {
          const next = g.feet
            .filter((o) => o.hittable && !done.has(o))
            .sort((a, b) => Math.hypot(a.cx - prev.cx, a.cy - prev.cy) - Math.hypot(b.cx - prev.cx, b.cy - prev.cy))[0];
          if (!next || Math.hypot(next.cx - prev.cx, next.cy - prev.cy) > 700) break;
          g.look.peelFx(PeelFx.Chain, { x1: prev.cx, y1: prev.cy, x2: next.cx, y2: next.cy });
          g.combat.dealDamage(next, e.x * st.damage, { source: 'ability', tag, passive: passive || g.combat.guardBlocks(next), element: 'zap' });
          done.add(next);
          prev = next;
        }
        break;
      }
      case 'execute':
        for (const f of targets(e.at)) {
          if (f.isBossLike || !f.alive || f.shielded || f.hp / f.maxHp > e.below) continue;
          g.look.peelFx(PeelFx.Finished, { foot: f });
          f.wool = 0;
          g.combat.killFoot(f, 'ability');
        }
        break;
      case 'heal': {
        const ps = g.alivePizzas();
        const list = e.to.to === 'everyPizza' ? ps : [...ps].sort((a, b) => a.slices / a.maxSlices - b.slices / b.maxSlices).slice(0, 1);
        for (const p of list) if (p.slices < p.maxSlices) g.healPizza(p, e.n);
        break;
      }
      case 'shield': {
        // (the levers that keep a peel's shields from piling up, src/effects/actions.ts ShieldData: counted, they're
        // the ability's or the proc's own, by its tag)
        const src = tag ?? 'peel';
        if (!nthFires(g.run.nthCounts, src, e.nth)) break;
        const weakest = (list: P[]) => [...list].sort((a, b) => a.shieldCharges - b.shieldCharges || a.slices - b.slices).slice(0, 1);
        const ps = g.alivePizzas().filter((p) => !e.bare || p.shieldCharges === 0);
        // a cap: what each pizza has had from it this wave (in its saved flags: src/effects/shieldLevers.ts)
        const wave = g.run.wave;
        const room = (p: P) => shieldRoom(p.flags, src, wave, e);
        const open = ps.filter((p) => room(p) > 0);
        // (the pizzas it passes over: capped before this grant)
        const capped = ps.filter((p) => room(p) === 0);
        const list = e.to.to === 'everyPizza' ? open : weakest(open);
        for (const p of list) {
          const n = room(p);
          p.setShield(p.shieldCharges + n);
          if (e.cap !== undefined) shieldTaken(p.flags, src, wave, n);
          g.look.peelFx(PeelFx.Shield, { x: p.x, y: p.surfaceY - 40, color });
        }
        // a capped grant with nowhere left to go fizzles: MAX on the pizzas it passed over, once a wave each
        for (const p of e.to.to === 'everyPizza' ? capped : list.length ? [] : weakest(capped)) if (shieldMaxFirst(p.flags, src, wave)) g.look.peelFx(PeelFx.ShieldMax, { x: p.x, y: p.surfaceY - 40 });
        break;
      }
      case 'freshen': {
        const ps = g.alivePizzas().filter((p) => p.freshOn);
        const list = e.to.to === 'everyPizza' ? ps : [...ps].sort((a, b) => a.fresh - b.fresh).slice(0, 1);
        for (const p of list) p.setFresh(Math.min(p.maxFresh, p.fresh + e.n));
        break;
      }
      case 'tips':
        if (e.pay.p === 'fixed') g.giveTips(Math.round(e.pay.n * g.run.heatStats.heatTips), ctx.x ?? this.pos.x, ctx.y ?? this.pos.y);
        break;
      case 'throw':
        // Head Chef: one more prop with every throw
        g.throws.launch(e, g.kit.extraThrow(targets(e.at), g.feet) as F[], color, (f, x) => {
          if (x > 0) g.combat.dealDamage(f, x * st.damage, { source: 'ability', knock: e.knock ?? 120, x: f.cx, y: f.cy, tag, passive });
          for (const r of e.on ?? []) {
            const rs = look ? styleFor(look, r.a, { style: vfx, colour: color }) : { style: vfx, colour: color };
            this.apply(r, { foot: f, x: f.cx, y: f.cy }, rs.colour, rs.style, undefined, fromAbility, tag, passive, look);
          }
        });
        break;
      case 'move':
        g.heroes.fire(e.id, ctx);
        break;
      default:
        // (the perks' runner's own: never in a peel's or a proc's actions)
        g.host.devError(`[peel] ${e.a} isn't the peel runner's (src/effects/actions.ts runAction)`);
        break;
    }
  }

  // ——— the slam ———

  /** The peel's meter ability goes off (pressed, or by itself when its meter fills): the peel's bus runs it, then the
   *  pizzas answer it (Doom Gauntlet's shockwave). The Peel Slam's own answer comes as it lands (slam). */
  slamFired(auto: boolean): void {
    this.g.peelBus.emit(GameEvent.Slam, { auto }, [PeelGroup.Peel]);
    this.g.perkKit.slammed(auto);
  }

  /** The player smacked at (x, y), whether or not it landed: the fights watching hear it. */
  smacked(x: number, y: number): void {
    for (const fn of [...this.smackWatch]) fn(x, y);
  }

  /** The player presses the slam button: a fight that has taken it answers, otherwise the slam. */
  press(): void {
    if (this.slamTaken?.()) return;
    this.slam();
  }

  /** The player presses the slam: the peel's meter ability, or the Peel Slam (the Classic's) once the meter's full. */
  slam(): void {
    const g = this.g;
    if (g.run.super < 1 || !g.waveActive || g.over || g.paused || g.inUpgrade) return;
    if (g.ability) {
      // the peel's ability replaces the slam: only active ones are pressed
      if (g.ability.kind !== 'active') return;
      g.run.super = 0;
      g.momentum.hit(true);
      this.slamFired(false);
      return;
    }
    g.run.super = 0;
    g.momentum.hit(true);
    const st = g.run.stats;
    g.look.peelSlam();
    g.clock.after(230, () => {
      this.lastSlam = g.clock.now;
      // (the pizzas' answer to a slam, as it lands: Doom Gauntlet's shockwave)
      g.perkKit.slammed(false);
      g.look.slamLands();
      for (const f of g.aliveFeet()) {
        if (f.phased) continue;
        g.look.fx.impact(f.cx, f.cy, true);
        g.combat.dealDamage(f, PEEL_SLAM.base + st.damage * PEEL_SLAM.perDamage, { source: 'slam', knock: PEEL_SLAM.knock });
        if (st.freezeSlam && f.alive) {
          f.stun(3, true);
          g.look.frost(f.cx, f.cy);
        } else if (st.slamStun && f.alive && !f.isBossLike) f.stun(tableRuleAt(g.run.enhancedPerks, Rule.SlamStun, g.perkKit.tableBeyond(Rule.SlamStun)));
      }
      if (st.freezeSlam) g.look.sfx('sfx_freeze');
      g.look.fx.quip(W / 2, 420, 'PEEL SLAM!', '#ffd23f', 90, -4);
    });
  }

  // ——— the peel's ability changing ———

  /** The run's ability is set (a new run, a swap): the slam's wording and the meter's role follow it. */
  private abilitySet(id: string): void {
    const g = this.g;
    g.look.abilityReady(g.ability, id);
    setSlamMode(g.ability);
  }

  /** Whether this run's ability leaves the slam, the meter or a full meter at a wave's start with nothing to do. */
  private slamless(passive: boolean): void {
    const g = this.g;
    const t0 = g.ability?.kind;
    // 'tank': a passive with no meter or timer, so a full meter at the start of a wave does nothing
    g.run.slamless = { slam: false, meter: !!g.ability && (t0 === 'always' || t0 === 'wave' || t0 === 'stomp'), tank: passive && t0 !== 'every' };
    g.look.slamLabel(g.ability);
  }

  /** The run's peel and ability as it begins (`wantAbility`: runs saved with the old Peel Slam switch keep their
   *  choice). Every peel but the Classic brings its ability. */
  begin(peelId: string, trail: number, wantAbility: boolean): void {
    const g = this.g;
    g.peelId = peelId;
    g.heroes.setPeel(peelId, trail);
    g.look.heroSounds(peelId);
    g.ability = wantAbility && peelId !== 'classic' ? abilityFor(peelId) : null;
    this.syncBus(true);
    // slam-related toppings and perks reword (and work) for the ability in use; meter boosts are only useless for
    // passives with no timer or chance to speed up
    this.abilitySet(peelId);
    this.slamless(!!g.ability && !usesMeter(g.ability));
  }

  /** Peel Roulette's choices: unlocked peels with a different ability from the one in use, one per ability. */
  rouletteOptions(n: number): string[] {
    const g = this.g;
    const mine = abilityKey(g.peelId);
    const byKey = new Map<string, string[]>();
    for (const id of unlockedPeels()) {
      if (id === g.peelId) continue;
      const k = id === 'classic' ? 'classic' : abilityKey(id);
      if (k === mine) continue;
      byKey.set(k, [...(byKey.get(k) ?? []), id]);
    }
    const ids = [...byKey.values()].map((list) => pick(list));
    return shuffle(ids).slice(0, n);
  }

  /** Swap the run's peel (Peel Roulette): its ability, meter and slam button, and its look (a worn look stays on top). */
  swapPeel(id: string): void {
    const g = this.g;
    if (!peelById(id)) return;
    g.peelId = id;
    // the new peel's nemesis (or none) from the next stage on, as a resumed run would see it
    setNemesisPeel(id);
    const trail = g.look.peelLook(id);
    // the hero passive (and its sounds) follow the new peel
    g.heroes.setPeel(id, trail);
    g.look.heroSounds(id);
    g.ability = id !== 'classic' ? abilityFor(id) : null;
    this.syncBus(true);
    g.run.super = 0;
    this.shieldsAfresh();
    this.abilitySet(id);
    this.slamless(!!g.ability && !usesMeter(g.ability));
    g.build.recompute();
    // Act 9's home ground follows the new peel (on for a Greek god, off for anyone else)
    g.host.content.abilityChanged();
    g.look.peelSwapped(id, g.ability);
  }

  /** A new ability's shield levers start afresh: its every-n-th counts and its caps this wave (src/effects/shieldLevers.ts). */
  private shieldsAfresh(): void {
    const g = this.g;
    for (const src of PEEL_SOURCES) {
      delete g.run.nthCounts[src];
      for (const p of g.pizzas) forgetShields(p.flags, src);
    }
  }

  /** Shape-Shift (Martian Mozzarella): play as another peel for a while (null: back to the hero). */
  swapAbility(id: string | null): void {
    const g = this.g;
    g.ability = id ? abilityFor(id) : abilityFor(g.peelId);
    this.shieldsAfresh();
    g.look.abilityReady(g.ability, id ?? g.peelId);
    g.look.borrowedLook(id);
    setSlamMode(g.ability);
    g.look.slamLabel(g.ability);
    this.syncBus(true);
    g.build.recompute();
    // Act 9's home ground: off for a borrowed ability, back on when the god returns
    g.host.content.abilityChanged();
    // a borrowed meter ability goes off straight away
    // (the peel's bus only: a borrowed ability going off isn't the player's meter firing, so the pizzas don't answer)
    if (id && usesMeter(g.ability)) g.peelBus.emit(GameEvent.Slam, { auto: true }, [PeelGroup.Peel]);
  }
}
