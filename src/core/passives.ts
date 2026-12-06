// What hits and happens without a smack, every step: the orbiting
// cutters (round the peel), the olives (thrown from a pizza at the lowest foot, landing on the game clock), the garlic
// aura and Tarte Flambée's heat, burns, a guard shield snuffing them, stink, cheering, the pace a foot comes down at,
// regrowing slices; and each foot's own upkeep (`footTick`: magnets pulling the pointer, medics healing, Tandoori's
// mark). Plain state and the game clock; the pictures go to the view (GameLook), the content's and the acts' hero
// feet's own per-foot hooks through the host (GameHost).

import { traitNums } from '../data/footTraits';
import { Trait } from '../effects/trait';
import { Rule } from '../effects/rule';
import { hasRule, ruleAt } from '../game/perkRules';
import type { FootState } from './foot';
import type { Game } from './game';
import type { PizzaState } from './pizza';
import { pick, rng } from './rng';
import { heroFootTick } from './heroFeet';

/** An olive in flight (a clock tween moves it; its picture follows). */
export interface Olive {
  x: number;
  y: number;
  angle: number;
}

/** A garlic aura (or Tarte Flambée's heat) over a pizza: where it glows, and whether it's the hover heat. */
export interface Aura {
  x: number;
  y: number;
  heat: boolean;
}

export class Passives<F extends FootState, P extends PizzaState> {
  private readonly g: Game<F, P>;
  /** The orbiting cutters: how many there are (stats.cutters, as the stats were last worked out) and where the orbit
   *  is. Their timers carry over from run to run, as the scene's always did. */
  cutters = 0;
  private cutterAngle = 0;
  private cutterCd = new WeakMap<F, number>();
  private oliveT = 0;
  private garlicT = 0;

  constructor(g: Game<F, P>) {
    this.g = g;
  }

  reset(): void {
    this.cutters = 0;
    this.cutterCd = new WeakMap();
  }

  /** The cutters follow the stats. */
  syncCutters(): void {
    const n = this.g.run.stats.cutters;
    // (a count, as the pictures were added and taken away one at a time: any positive count, a fraction included)
    this.cutters = n > 0 ? Math.ceil(n) : 0;
    this.g.look.cutters(this.cutters);
  }

  /** Marinara's garlic aura (6 dmg/s) and Tarte Flambée's heat over a hovering foot (3), half as much again when
   *  enhanced, and more with any other strength (ruleAt). */
  private auraDps(p: P, hovering: boolean): number {
    const x = this.g.perkKit.beyond(p);
    return (ruleAt(p, Rule.Aura, x) ?? 0) + (hovering ? (ruleAt(p, Rule.HoverAura, x) ?? 0) : 0);
  }

  /** The auras' glow follows the table. */
  syncGarlic(): void {
    const g = this.g;
    const list: Aura[] = [];
    for (const p of g.alivePizzas()) {
      const dps = g.run.stats.garlicDps + this.auraDps(p, true);
      if (dps <= 0) continue;
      list.push({ x: p.x, y: p.surfaceY - 120, heat: hasRule(p, Rule.HoverAura) });
    }
    g.look.garlicAuras(list);
  }

  step(dt: number): void {
    const g = this.g;
    const st = g.run.stats;
    // as momentum cools the automatic attacks look it: cutters spin slower and dim, auras fade, burns flicker less
    // (looks only: the orbit, and so the cutters' hit rate, is unchanged; their damage cools in dealDamage)
    const glow = g.momentum.glow();
    if (this.cutters) {
      this.cutterAngle += dt * 4.2;
      const pos = g.peel.pos;
      for (let i = 0; i < this.cutters; i++) {
        const a = this.cutterAngle + (i / this.cutters) * Math.PI * 2;
        const cx = pos.x + Math.cos(a) * 125;
        const cy = pos.y + Math.sin(a) * 85;
        g.look.cutterAt(i, cx, cy, dt, glow);
        for (const f of g.feet) {
          if (!f.hittable || f.distanceTo(cx, cy) > 30) continue;
          const cd = this.cutterCd.get(f) ?? 0;
          if (cd > g.clock.now) continue;
          this.cutterCd.set(f, g.clock.now + 0.35);
          g.combat.dealDamage(f, st.cutterDmg + st.damage * 0.4, { source: 'cutter', knock: 60, x: cx, y: cy });
          g.look.sfx('sfx_slap_2', { volume: 0.35, rate: 1.6, throttle: 80 });
          g.look.fx.impact(cx, cy, false);
        }
      }
    }
    if (st.oliveRate > 0) {
      this.oliveT += dt;
      if (this.oliveT >= 1 / st.oliveRate) {
        this.oliveT = 0;
        const targets = g.feet.filter((f) => f.hittable && f.y > 150);
        const src = pick(g.alivePizzas());
        if (targets.length && src) {
          const f = targets.sort((a, b) => b.y - a.y)[0];
          const o: Olive = { x: src.x, y: src.surfaceY - 20, angle: 0 };
          g.look.olive(o);
          g.look.sfx('sfx_boing', { volume: 0.25, rate: 1.8, throttle: 100 });
          g.clock.tween({
            targets: o,
            x: f.cx,
            y: f.cy,
            angle: 720,
            duration: 300,
            ease: 'Quad.In',
            onUpdate: () => g.look.oliveAt(o),
            onComplete: () => {
              g.look.oliveLanded(o);
              if (f.alive) {
                g.combat.dealDamage(f, st.oliveDmg + st.damage * 0.5, { source: 'olive', knock: 140 });
                g.look.fx.impact(f.cx, f.cy, false);
              }
            },
          });
        }
      }
    }
    this.garlicT += dt;
    const tickGarlic = this.garlicT >= 0.25;
    if (tickGarlic) this.garlicT = 0;
    const cheerers = g.feet.filter((c) => c.alive && c.has(Trait.Cheer));
    const cheer = traitNums(Trait.Cheer);
    for (const c of cheerers) g.look.cheering(c, dt);
    for (const f of g.feet) {
      if (!f.alive) continue;
      f.cheer = cheerers.some((c) => c !== f && Math.abs(c.x - f.x) < cheer.reach) ? cheer.speed : 0;
      if (!f.isBossLike) f.hurry = (g.hurryT > 0 ? g.hurryMult : 1) * g.kit.footPace(f);
      const t = f.target as P | null;
      f.slowAbove = t && !t.dead ? (ruleAt(t, Rule.SlowAbove, g.perkKit.beyond(t)) ?? 0) : 0;
      if (tickGarlic && t && !t.dead && f.y > t.surfaceY - 300 && Math.abs(f.x - t.x) < t.radius * 1.1) {
        const dps = st.garlicDps + this.auraDps(t, f.state === 'hover');
        if (dps > 0 && !f.phased) g.combat.dealDamage(f, dps * 0.25, { source: 'garlic', quiet: true });
      }
      // a held guard shield is burn-proof: it snuffs a burn out (one that caught while it was down included)
      if (f.burnT > 0 && f.alive && g.combat.guardBlocks(f)) {
        f.burnT = 0;
        f.burnAcc = 0;
        if (f.guardFx?.deflected()) g.look.fx.puff(f.cx, f.cy, 6);
      }
      if (f.burnT > 0 && f.alive) {
        f.burnAcc += f.burnDps * dt;
        g.look.burning(f, dt, glow);
        if (f.burnAcc >= 4) {
          const d = f.burnAcc;
          f.burnAcc = 0;
          g.combat.dealDamage(f, d, { source: 'burn' });
        }
      }
      if (f.alive && f.has(Trait.Stink) && t && !t.dead && (f.state === 'hover' || f.state === 'descend')) {
        f.stink += dt * f.trait(Trait.Stink).rate;
        g.look.stinking(f, dt);
        if (f.stink >= 1) {
          f.stink = 0;
          g.look.fx.quip(t.x, t.surfaceY - 120, 'PEE-YEW!', '#b8e05a', 46);
          if (!g.host.content.stink(f)) g.look.sfx('sfx_squish', { rate: 0.7 });
          const removed = t.takeSlices(1, t.x);
          g.waveSlicesLost += removed.length;
          g.run.slicesLost += removed.length;
          if (t.dead) g.combat.pizzaDestroyed(t);
        }
      }
    }
    g.look.garlicPulse(glow);
    for (const p of g.alivePizzas()) {
      const every = ruleAt(p, Rule.Regen, g.perkKit.beyond(p));
      if (!every) continue;
      p.regenTimer += dt;
      if (p.regenTimer >= every) {
        p.regenTimer = 0;
        g.healPizza(p, 1);
        g.look.perkFired(p);
      }
    }
  }

  /** A foot's own upkeep each step: magnets pull the peel, medics heal, Tandoori marks (and the content's, the acts'
   *  hero feet's and the live art's own per-foot moments). */
  footTick(f: F, dt: number): void {
    const g = this.g;
    // a friendly zombie only keeps its looks moving (its magnet, medic and the rest are off while it's held)
    if (f.zombieHold) {
      // (once as the hold starts: the content drops what it had going, a charge or a pull)
      if (!f.brain.zombieHeldTold) {
        f.brain.zombieHeldTold = true;
        g.host.content.zombieHeld(f);
      }
      g.look.styleLive(f, dt);
      return;
    }
    f.brain.zombieHeldTold = false;
    g.host.content.footTick(f, dt);
    g.look.styleLive(f, dt);
    heroFootTick(g, f);
    if (f.shiny) g.look.shinyGlint(f, dt);
    if (f.has(Trait.Magnet) && (f.state === 'hover' || f.state === 'descend')) {
      const mag = f.trait(Trait.Magnet);
      const pos = g.peel.pos;
      const dx = f.cx - pos.x;
      const dy = f.cy - pos.y;
      const d = Math.hypot(dx, dy);
      if (d < mag.reach && d > 30) {
        g.peel.pointer.x += (dx / d) * mag.pull * dt;
        g.peel.pointer.y += (dy / d) * mag.pull * dt;
      }
    }
    if (f.has(Trait.Medic) && rng.play() < dt * f.trait(Trait.Medic).rate) {
      const med = f.trait(Trait.Medic);
      let n = 0;
      for (const o of g.feet) {
        if (o === f || !o.alive || o.isBossLike || Math.abs(o.x - f.x) > med.reach || o.hp >= o.maxHp) continue;
        o.hp = Math.min(o.maxHp, o.hp + o.maxHp * med.heal);
        g.look.fx.healBurst(o.cx, o.cy);
        n++;
      }
      if (n) g.host.content.medic(f, n);
    }
    const t = f.target as P | null;
    const mark = t && !t.dead ? ruleAt(t, Rule.MarkFirst, g.perkKit.beyond(t)) : undefined;
    if (t && mark && !t.flags.markedWave && !f.isBossLike) {
      t.flags.markedWave = true;
      f.brain.marked = mark;
      g.look.tint(f, 0xffb070);
      g.look.fx.quip(f.x, f.cy - 130, mark === 3 ? 'MARKED: TRIPLE DAMAGE' : mark === 2 ? 'MARKED: DOUBLE DAMAGE' : `MARKED: ×${Math.round(mark * 100) / 100} DAMAGE`, '#ff8a3d', 32);
    }
  }
}
