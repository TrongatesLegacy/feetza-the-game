// Smacks, damage, kills and stomps: what a smack
// reaches, how much a hit does (crits, shields, guards, armour, marks, the heat's automatic scaling), what a kill
// pays and sets off, a boss going down, and a stomp landing on a pizza through its defences. Plain state and the game
// clock; the looks go to the view (GameLook), the bosses' director and the content's hooks through
// the host (GameHost).

import { COMBO_BASE_WINDOW, W } from '../config';
import { PIZZA_BY_ID } from '../content/pizzaData';
import { PEEL_HEATS } from '../data/difficulty';
import { FOOT_BY_ID } from '../data/feet';
import { HEAT_UNLOCK_WAVE, actOf, isActEnd, waveInJourney } from '../data/stages';
import { GameEvent, Setup, Trait, Trick } from '../effects';
import { setupOf } from '../data/meta';
import { Rule } from '../effects/rule';
import { markOf } from '../effects/status';
import { guardAutoWear, slamSteps } from '../game/heatRules';
import { legendHeatOk } from '../game/legendary';
import { PEEL_SLAM } from '../game/abilities';
import { PeelGroup } from '../game/peelBus';
import { hasRule, ruleAt, ruleOf, tableRule } from '../game/perkRules';
import { DOUBLE_CAP } from '../game/Run';
import { persist, save } from '../systems/save';
import { labelOf } from './clickables';
import type { FootState } from './foot';
import type { Game } from './game';
import type { PizzaState } from './pizza';
import { pick, rng } from './rng';
import { heroFootDmg, heroFootStomp } from './heroFeet';

export interface DamageOpts {
  source: 'smack' | 'chain' | 'cutter' | 'olive' | 'slam' | 'explode' | 'garlic' | 'burn' | 'trap' | 'splash' | 'direct' | 'ability';
  canCrit?: boolean;
  knock?: number;
  x?: number;
  y?: number;
  quiet?: boolean;
  /** Damage a topping dealt on its own (a timed or triggered proc, the drone…): scaled by the heat's autoDmg. */
  auto?: boolean;
  /** Where the STATS tab's tally files it (a topping proc, a pizza perk, the drone…): the source when unset. */
  tag?: string;
  /** It fired by itself (a timed or on-hit peel ability, a hero's passive), not as the player's own move: it glances
   * off a held guard shield like automatic damage, without the heat's automatic scaling. */
  passive?: boolean;
  /** A hero's passive (src/core/heroMoves.ts). */
  hero?: boolean;
  /** Fire, frost or lightning (a peel ability's fiery, frosty or zapping hit): insulated feet take none of it. */
  element?: 'fire' | 'frost' | 'zap';
}

/** Damage sources that are always automatic: they hit without a smack (orbiting cutters, thrown toppings, the
 *  garlic aura, burns, traps). Smacks, the slam, the peel's ability and on-smack effects aren't. */
export const AUTO_SOURCES = new Set<DamageOpts['source']>(['cutter', 'olive', 'garlic', 'burn', 'trap']);
/** How much of a smack's knock-on damage (chains, splashes, blasts) a raised guard shield soaks counts against it (a step per base smack's worth). */
const GUARD_SOAK = 0.5;
/** Golden Crusts a run can earn from wave events and crusty feet (times the heat's crusts). */
export const EVENT_CRUST_CAP = 3;

export class Combat<F extends FootState, P extends PizzaState> {
  private readonly g: Game<F, P>;

  constructor(g: Game<F, P>) {
    this.g = g;
  }

  /** A smack at (x, y) that the scene let through (the run on, the peel free): the feet in reach, or a boss prop or
   *  wave event, or a miss. */
  smack(x: number, y: number): void {
    const r = this.g.run.stats.radius * this.g.heroes.reachMult();
    // Dare-Dough's Fearless: phasing feet can be hit too, but never a boss's own phasing (Jörmungandr
    // submerged, a boss mid-move): that's the fight's answer, not a ghost foot
    const fearless = this.g.heroes.fearless();
    const hits = this.g.feet
      .filter((f) => f.hittable || (fearless && f.alive && f.phased && f.y > -20 && !f.type.boss && !f.type.mini && !this.g.director.brainOf(f)))
      .map((f) => ({ f, d: f.distanceTo(x, y) }))
      .filter((o) => o.d <= r)
      .sort((a, b) => a.d - b.d);
    // boss props and wave events: a smack goes to them only when no foot is closer
    // (targets that aren't live right now are skipped, not dropped: many become live later — a head that's still
    // rising, a blade still swinging in, a piston that unlocks — and dropping them on the first smack while they
    // weren't live made them unclickable for good. Long-dead ones are swept in sweepClickables.)
    const click = this.g.clickables
      .filter((c) => c.alive())
      .map((c) => ({ c, d: c.contains ? (c.contains(x, y) ? 0 : 1) : Math.hypot(c.x - x, c.y - y) - c.r }))
      .filter((o) => o.d <= 0)
      .sort((a, b) => (b.c.priority ?? 0) - (a.c.priority ?? 0) || a.d - b.d)[0];
    if (click && (!hits.length || (click.c.priority ?? 0) >= 2 || hits[0].d > 18)) {
      this.g.host.logSmack(x, y, undefined, `target:${labelOf(click.c)}`);
      // (any target counts on purpose: a boss's prop or a wave event's target is the player swinging, so it keeps the
      // oven hot like a smack on a foot)
      this.g.momentum.hit();
      click.c.hit();
      return;
    }
    this.g.host.logSmack(x, y, undefined, hits.length ? `foot:${hits[0].f.type.id}` : 'miss');
    if (!hits.length) {
      this.g.tracker.emit('smack', { hits: 0, x, y });
      if (this.g.run.combo >= 3) this.g.look.fx.quip(x, y - 30, 'MISS', '#ffb0a0', 32, 0);
      this.g.run.combo = 0;
      this.g.look.fx.puff(x, y, 4);
      this.g.look.sfx('sfx_whoosh', { volume: 0.35, rate: 1.3, throttle: 60 });
      this.g.kit.onMiss(x, y);
      return;
    }
    if (this.g.tutorial) this.g.look.tutorialDone();
    // a smack that connects keeps automatic damage hot (blocked, parried or guarded too: the player is swinging)
    this.g.momentum.hit();
    // Bigger Peel (and The Last Slice) hit every foot in range
    const targets = this.g.heroes.smackHits(this.g.run.trick(Trick.AreaSmack) > 0 || this.g.kit.areaSmack() ? hits : hits.slice(0, 1));
    this.g.tracker.emit('smack', { hits: targets.length, x, y });
    if (this.g.waveActive) this.g.tally.wave.smacks++;
    // Pizza Romana's extra is worked out once a smack, and the total stays under the cap
    const double = Math.min(DOUBLE_CAP, this.g.run.stats.doubleChance + this.g.perkKit.extraDouble());
    let first: F | null = null;
    for (const { f } of targets) {
      if (this.hitFoot(f, x, y) && !first) first = f;
      if (rng.play() < double && f.alive) this.g.clock.after(90, () => f.alive && this.hitFoot(f, x + 12, y - 12));
    }
    // once a swing (Three-Headed Hound counts smacks, not the feet one hits)
    if (first) this.g.perkKit.swung(first);
  }

  /** Returns whether the smack landed (not parried, guarded or dodged). */
  hitFoot(f: F, x: number, y: number): boolean {
    const st = this.g.run.stats;
    const hpBefore = f.hp;
    // due to stomp within 0.3 s (Spider-Pan's goal)
    const lastMoment = f.state === 'descend' && (f.stompY - f.y) / Math.max(1, f.vy) < 0.3;
    if (f === this.g.bossFoot || f === this.g.miniFoot) this.g.heroT.bossSmacks++;
    this.dealDamage(f, st.damage, { source: 'smack', canCrit: true, knock: st.knockback, x, y });
    // smack abilities only when the smack landed (not parried, guarded or dodged)
    const landed = !f.alive || f.hp < hpBefore;
    // the peel's ability, the procs, Zombie Outbreak (it may turn the foot into a friendly zombie)
    if (landed) this.g.peelBus.emit(GameEvent.Smack, { foot: f, x }, undefined, true);
    if (landed) {
      this.g.kit.onSmackLanded(f, x, y);
      this.g.perkKit.smacked(f, x);
      this.g.tracker.emit('hit', { foot: f, lastMoment, x });
      this.g.heroes.hit(f, x, y);
      // (Spartan Sandals: a hit in an opening slams the shield back up)
      f.guardReact();
    }
    if (!f.alive) return landed;
    if (f.has(Trait.Pinch)) this.g.peel.stun(f.trait(Trait.Pinch).stun, 'PINCHED!');
    if (f.has(Trait.Sticky)) {
      this.g.peel.slow(f.trait(Trait.Sticky).slow);
      this.g.look.fx.quip(x, y - 70, 'STICKY!', '#7ad08a', 30);
    }
    if (f.has(Trait.Invisible)) f.reveal(f.trait(Trait.Invisible).reveal);
    // Marshmallow Mountain: the first smack each wave on a foot above it sends it back to the top
    const t = f.target;
    const bounces = t && !t.dead ? ruleOf(t, Rule.BounceTop) : undefined;
    if (t && bounces && Number(t.flags.bounced ?? 0) < bounces && !f.isBossLike) {
      t.flags.bounced = Number(t.flags.bounced ?? 0) + 1;
      f.y = 140;
      f.vy = 0;
      f.setState('hover');
      this.g.look.fx.quip(f.x, 220, 'BOUNCED TO THE TOP!', '#ffe0f0', 36);
      this.g.look.sfx('sfx_boing', { rate: 0.8 });
    }
    return landed;
  }

  dealDamage(f: F, amount: number, o: DamageOpts): void {
    if (!f.alive) return;
    // a friendly zombie (Zombie Outbreak) takes nothing until it bursts
    if (f.zombieHold) return;
    // twins share one health bar: a hit on either one lands on the boss (unless this one is shielded)
    if (f.link && f.link.alive && f.link !== f) {
      if (f.shielded) {
        this.g.look.fx.quip(f.x, f.cy - 110, 'BLOCKED', '#c7ccd4', 32);
        this.g.look.sfx('sfx_kit_shieldblock', { throttle: 150 });
        return;
      }
      this.g.look.footFlash(f, 0xffffff, 70);
      this.dealDamage(f.link as F, amount, o);
      return;
    }
    const st = this.g.run.stats;
    const smack = o.source === 'smack';
    // Ghost echoes and King Honk's decoys pop in one hit and hurt nothing
    if (f.brain.decoy) {
      this.g.look.fx.puff(f.cx, f.cy, 14);
      this.g.look.fx.quip(f.x, f.cy - 110, 'DECOY!', '#b06bff', 40);
      this.g.look.sfx('sfx_boing', { rate: 1.5 });
      f.die();
      return;
    }
    // insulated boots (the delivery waiter's): burns, frost and lightning do nothing; a chain spends its jump on him
    // and goes on from there
    if (!smack && f.insulated && (o.element || o.source === 'burn' || o.source === 'chain')) {
      if (this.g.clock.now - Number(f.brain.insulT ?? -9) > 0.5) {
        f.brain.insulT = this.g.clock.now;
        this.g.look.fx.ring(o.x ?? f.cx, o.y ?? f.cy, 0xffd23f, 0.4, 0.5);
        if (!o.quiet) this.g.look.fx.quip(f.x, f.cy - 110, 'INSULATED!', '#ffd23f', 30);
      }
      return;
    }
    if (smack && f.glossy) {
      f.glossy = false;
      this.g.look.footFlash(f, 0xff9fd0, 90);
      f.knock(120);
      if (!this.g.host.content.slip(f)) {
        this.g.look.fx.quip(f.x, f.cy - 110, 'SLIPPED!', '#ff7ab8', 40);
        this.g.look.sfx('sfx_boing', { volume: 0.5, rate: 1.6 });
      }
      return;
    }
    if (smack && f.has(Trait.Parry) && f.parryReady && f.state === 'descend') {
      f.parryReady = false;
      this.g.look.footFlash(f, 0xd9a441, 90);
      this.g.look.fx.ring(o.x ?? f.cx, o.y ?? f.cy, 0xffd34d, 0.8, 1);
      this.g.look.fx.quip(f.x, f.cy - 110, 'PARRIED!', '#ffd34d', 42);
      if (!this.g.host.content.parry(f)) this.g.look.sfx('sfx_shield');
      return;
    }
    // a raised guard shield blocks the smack and cracks (its badge's pips show what it can still take); the last
    // one it can take shatters it (onTrait 'guardBreak'). Other damage and a hero's bypass go straight through.
    if (smack && f.guardUp && !this.g.heroes.ignoreShields()) {
      // (a silver tray rings and sparks on its own: a flash of the whole foot would wipe out the silver)
      this.g.look.guardBlocked(f);
      f.knock(80);
      this.g.guardStats.blocked++;
      // (no quip per crack: the badge's bar counts down, and quips piled up on quick smacks; one says it's nearly gone)
      if (!f.guardBlock() && f.guardHp === 1) this.g.look.fx.quip(f.x, f.cy - 110, 'ONE MORE!', '#9ad8ff', 30);
      return;
    }
    let dmg = amount;
    const auto = o.auto || AUTO_SOURCES.has(o.source);
    // topping damage that hits by itself is scaled down by the heat (autoDmg: 0.5 on Mild and Regular, 0.65 on Hot, 0.7 from Extra Hot), so
    // smacking stays the main damage; a peel's own ability and hero passives aren't (`passive` only matters to shields).
    // It also runs on momentum: full while the player keeps smacking, down to the heat's floor when they stop
    // (src/game/momentum.ts). The guard-shield wear below is worked out from this, so it cools too.
    if (auto) dmg *= this.g.run.heatStats.autoDmg * this.g.momentum.mult();
    // a raised guard shield takes the rest too (a hero's bypass still goes straight through). What fires by itself
    // (toppings, drones, procs, a peel's timed or on-hit ability, hero passives) and chain lightning only wear it down
    // at the heat's rate (guardAutoWear) and never take its last step: only the player's own blow smashes a held
    // shield. Burns glance off (a held shield is burn-proof). A Peel Slam or a meter ability's hit knocks a few steps
    // off (slamSteps); the rest of what a smack sets off (splashes, blasts) is soaked at half strength, a step for every base smack's worth. Whatever smashes it carries its
    // leftover through to the foot.
    if (!smack && this.guardBlocks(f)) {
      // (a chain's jump counts as automatic: it spends that jump on the shield and goes on from there)
      if (auto || o.passive || o.source === 'chain') {
        if (o.source === 'burn' || f.guardHp <= 1) return this.glance(f, o.x, o.y, o.quiet);
        const was = f.guardHp;
        const wear = dmg * guardAutoWear(this.g.run.heat);
        this.g.guardStats.soaked += wear;
        f.guardChip(wear, st.damage, 1);
        this.g.guardStats.chipSteps += was - f.guardHp;
        if (f.guardHp === was) f.guardFx?.deflected();
        return;
      }
      const was = f.guardHp;
      // (a passive or topping proc that goes through the ability path is automatic: it's soaked like the rest)
      if (o.source === 'slam' || o.source === 'ability') {
        const n = slamSteps(this.g.run.heat);
        const unused = f.guardKnock(n);
        this.g.guardStats.slamSteps += was - f.guardHp;
        if (unused <= 0) return;
        dmg *= unused / n;
      } else {
        this.g.guardStats.soaked += dmg * GUARD_SOAK;
        const carry = f.guardChip(dmg * GUARD_SOAK, st.damage);
        this.g.guardStats.chipSteps += was - f.guardHp;
        if (carry <= 0) return;
        dmg = carry;
      }
    }
    let crit = false;
    if (smack) {
      this.g.smackCount++;
      if (st.tenthCrit && this.g.smackCount % tableRule(this.g.run.enhancedPerks, Rule.TenthCrit) === 0) crit = true;
    }
    if (o.canCrit && (f.has(Trait.Tender) || this.g.heroes.critAlways() || (smack && this.g.kit.forceCrit(f)))) crit = true;
    else if (o.canCrit && rng.play() < st.critChance) crit = true;
    if (crit) dmg *= st.critMult;
    if (f.isBossLike && (smack || o.source === 'direct') && this.g.director.onSmacked(f, o.x ?? f.cx, o.y ?? f.cy, dmg)) {
      this.g.look.footFlash(f, 0xc7ccd4, 60);
      if (smack) this.g.look.slap(0.5);
      this.g.look.bossBar(f);
      return;
    }
    if (f.shielded && !(smack && this.g.heroes.ignoreShields())) {
      this.g.look.fx.quip(f.x, f.cy - 110, 'BLOCKED', '#c7ccd4', 32);
      this.g.look.sfx('sfx_kit_shieldblock', { throttle: 150 });
      return;
    }
    // hero passives and transformations (Binary Mode, Moonlit, I can do this all day…)
    dmg *= this.g.heroes.dmgMult(f, smack ? 'smack' : o.source === 'slam' || o.source === 'ability' ? 'ability' : o.source === 'chain' ? 'chain' : o.source === 'burn' ? 'burn' : o.source === 'direct' ? 'direct' : 'other');
    if (o.source === 'chain') this.g.tracker.emit('chainHit', {});
    // multipliers: overheats and marks, boss hunters, big-health hunters, stunned near Okonomiyaki
    dmg *= f.vuln * this.g.kit.dmgMult(f) * heroFootDmg(f, smack);
    // (Tandoori's mark at its strength; a fight's own mark, `true`, is ×2)
    if (f.brain.marked) dmg *= Math.max(2, Number(f.brain.marked));
    dmg *= markOf(f, this.g.clock.now);
    if (f.isBossLike) dmg *= 1 + st.bossDmg;
    if (f.hp > f.maxHp * 0.5) dmg *= 1 + st.bigHurt;
    if (f.stunT > 0) {
      const stunned = f.target && ruleAt(f.target, Rule.StunnedDmg, this.g.perkKit.beyond(f.target));
      if (stunned) dmg *= stunned;
    }
    dmg *= this.g.perkKit.damageMult(f, smack);
    let executed = false;
    if (smack && !f.isBossLike && st.execute > 0 && f.hp / f.maxHp <= st.execute) {
      executed = true;
      f.wool = 0;
    }
    if (smack && f.armor > 0 && this.g.heroes.breaksArmour()) {
      f.armor = 0;
      this.g.look.fx.quip(f.x + 60, f.cy - 60, 'ARMOUR BROKEN!', '#ffb040', 30);
    }
    const armourMult = o.source === 'burn' || o.source === 'garlic' || o.source === 'direct' ? 1 : 10 / (10 + Math.max(0, f.armor));
    let dealt = executed ? f.hp : dmg * armourMult;
    if (f.wool > 0) {
      const absorbed = Math.min(f.wool, dealt);
      f.wool -= absorbed;
      dealt -= absorbed;
      if (f.wool <= 0) this.g.look.fx.quip(f.x, f.cy - 110, 'WOOL GONE!', '#e9c46a', 38);
      else if (smack) this.g.look.fx.puff(o.x ?? f.cx, o.y ?? f.cy, 3);
    }
    // (the STATS tab's tally: what it took off, a killing blow's overkill left out)
    const took = Math.min(dealt, Math.max(0, f.hp));
    this.g.tally.add(o.tag ?? o.source, took);
    this.g.allDealt += took;
    if (auto) this.g.autoDealt += took;
    f.hp -= dealt;
    if (dealt > 0) f.regenHold = 2;
    // the player's own blow (a smack, the Peel Slam, a charged ability's hit), not what fires by itself: the Persian
    // Elephant's armour answers only these (src/core/acts/gods.ts)
    if (dealt > 0 && (smack || o.source === 'slam' || (o.source === 'ability' && !auto && !o.passive))) f.brain.blow = 1;
    if (smack && f.has(Trait.Crack) && f.armor > 0) {
      f.armor -= f.trait(Trait.Crack).strips;
      this.g.look.fx.quip(f.x + 60, f.cy - 60, 'CRACK!', '#c7ccd4', 30);
    }
    if (f.has(Trait.Bulk) && smack && f.bulk > 0) {
      f.armor -= f.bulk;
      f.bulk = 0;
    }
    if (f.has(Trait.Enrage) && !f.enraged && f.hp > 0 && f.hp < f.maxHp * f.trait(Trait.Enrage).below) {
      f.enraged = true;
      this.g.look.fx.quip(f.x, f.cy - 130, "NOW I'M ANGRY!", '#ff4d3d', 40);
      this.g.look.fx.puff(f.cx, f.cy - 60, 8);
    }
    f.hitOnce = true;
    const px = o.x ?? f.cx;
    const py = o.y ?? f.cy;
    if (!o.quiet && save.settings.damageNumbers) this.g.look.fx.number(px, py - 30, dealt, crit ? 'crit' : o.source === 'chain' ? 'zap' : o.source === 'burn' ? 'burn' : 'normal');

    if (smack) {
      this.g.look.footFlash(f, crit ? 0xffe066 : 0xffffff, crit ? 110 : 70);
      this.g.look.fx.impact(px, py, crit);
      this.g.look.blush(f, px, py);
      if (crit) {
        // T-Rex Ribs: a crit shakes the table
        this.g.perkKit.crit(f);
        // Hammer Feast's feat: crits landed in Act 8's waves on Hot or hotter (never on a boss's Ghost echo)
        if (actOf(this.g.run.wave) === 8 && !f.brain.echo && legendHeatOk(this.g.run.heat)) save.pizzaGoals.act8Crits = (save.pizzaGoals.act8Crits ?? 0) + 1;
        this.g.look.critSmack();
        this.g.hitStop = 0.07;
        this.g.look.shake(120, 0.004);
        this.g.look.rumble(0.35, 80);
      } else this.g.look.slap(0.8);
      if (o.knock) f.knock(o.knock * (crit ? 1.4 : 1) * this.g.perkKit.knockMult(f));
      this.g.run.combo++;
      this.g.run.bestCombo = Math.max(this.g.run.bestCombo, this.g.run.combo);
      this.g.run.comboTimer = COMBO_BASE_WINDOW + st.comboBonus;
      if (this.g.run.combo % 10 === 0) {
        this.g.look.sfx('sfx_combo', { rate: 1 + Math.min(0.6, this.g.run.combo / 100) });
        this.g.look.fx.quip(W / 2, 330, `${this.g.run.combo} COMBO!`, '#ffd23f', 56, 0);
      }
      this.g.run.super = Math.min(1, this.g.run.super + 0.018 * st.superGain * (this.g.ability ? this.g.ability.charge : PEEL_SLAM.charge) * this.g.heroes.meterMult());
      if (st.burnDps > 0 && !f.native(Trait.ImmuneBurn)) {
        f.burnFromAbility = false;
        f.burnT = 3;
        f.burnDps = Math.max(f.burnDps, st.burnDps);
        this.g.look.sfx('sfx_fire', { volume: 0.4, throttle: 300 });
      }
      if (st.slowPct > 0 && !f.native(Trait.ImmuneSlow)) {
        f.slowT = 2;
        f.slowPct = st.slowPct;
        this.g.look.clearTint(f);
      }
      if (st.stunChance > 0 && rng.play() < st.stunChance && f.alive && !f.isBossLike) {
        f.stun(1.2);
        this.g.look.fx.quip(f.x, f.cy - 100, 'TICKLED!', '#ffb3c7', 34);
      }
      if (st.chainChance > 0 && rng.play() < st.chainChance) this.chain(f, amount * st.chainDmg);
      if (st.splashDmg > 0) for (const q of this.g.feet) if (q !== f && q.hittable && Math.hypot(q.cx - f.cx, q.cy - f.cy) < 200) this.dealDamage(q, st.splashDmg, { source: 'splash', quiet: true });
      const disarm = f.target && ruleAt(f.target, Rule.Disarm, this.g.perkKit.beyond(f.target));
      if (disarm && !f.isBossLike) f.disarmT = disarm;
      if (f.hp > 0 && f.has(Trait.Dodge) && rng.play() < f.trait(Trait.Dodge).chance) f.dodge();
    } else if (o.source === 'slam' || o.source === 'trap' || o.source === 'olive' || o.source === 'cutter' || o.source === 'direct') {
      this.g.look.footFlash(f, 0xffffff, 60);
      if (o.knock) f.knock(o.knock);
    }
    this.g.host.content.hit(f, px, py, dealt, crit, o.source);
    if (f.isBossLike) {
      const phase = f.phase;
      this.g.director.afterDamage(f);
      if (f.phase > phase) this.g.kit.onPhase();
    }
    if (f.hp <= 0) this.killFoot(f, o.source);
    else if (f === this.g.bossFoot || f === this.g.miniFoot) this.g.look.bossBar(f);
    else if (f === this.g.bossBar2) this.g.look.bossBar2(f);
  }

  /** A raised guard shield in the way (a hero's bypass ignores it). */
  guardBlocks(f: F): boolean {
    return f.guardUp && !this.g.heroes.ignoreShields();
  }

  /** Automatic damage or a chain's jump glancing off a raised guard shield: it does nothing, with a light ting and a
   * small ring (throttled per shield). */
  glance(f: F, x?: number, y?: number, quiet?: boolean): void {
    this.g.guardStats.deflected++;
    if (f.guardFx?.deflected() && !quiet) this.g.look.fx.ring(x ?? f.cx, y ?? f.cy, 0x9ad8ff, 0.35, 0.5);
  }

  /** A smack's chain lightning: it jumps to the nearest feet in turn. A held guard shield takes one of its jumps (it
   * only wears the shield down) and the chain goes on from there. */
  chain(from: F, dmg: number): void {
    const targets = this.g.feet
      .filter((o) => o !== from && o.hittable)
      .map((o) => ({ o, d: Math.hypot(o.cx - from.cx, o.cy - from.cy) }))
      .filter((x) => x.d < 650)
      .sort((a, b) => a.d - b.d)
      .slice(0, this.g.run.stats.chainCount);
    if (!targets.length) return;
    this.g.look.sfx('sfx_zap', { throttle: 60 });
    let prev = from;
    for (const { o } of targets) {
      this.g.look.fx.lightning(prev.cx, prev.cy, o.cx, o.cy);
      this.dealDamage(o, dmg, { source: 'chain' });
      prev = o;
    }
  }

  killFoot(f: F, source: DamageOpts['source']): void {
    if (!f.alive) return;
    // (the balance sim: how long a guard foot lasts on screen)
    if (f.native(Trait.Guard) && !f.brain.decoy) (this.g.guardStats.ttk[f.type.id] ??= []).push(Math.round(f.fleeAge * 10) / 10);
    // King Honk's decoys are props: they pop without paying out (the cleanup after his death included)
    if (f.brain.decoy) {
      this.g.look.fx.puff(f.cx, f.cy, 12);
      f.die();
      return;
    }
    // content can spare a foot from a killing blow (Doomstomp's last life only ends with a signature move)
    if (this.g.host.content.spare(f, source)) return;
    if (f.has(Trait.Revive) && !f.reviveUsed) {
      f.revive();
      this.g.look.fx.quip(f.x, f.cy - 120, 'NOT DEAD YET!', '#7dff9a', 40);
      this.g.look.sfx('sfx_boing');
      return;
    }
    this.g.host.content.kill(f);
    const st = this.g.run.stats;
    const boss = !!f.type.boss;
    const mini = !!f.type.mini;
    if (!f.brain.echo) {
      this.g.tracker.emit('kill', { foot: f, source });
      this.g.heroes.kill(f);
    }
    this.g.run.feetSmacked++;
    if (this.g.waveActive) this.g.tally.wave.kills++;
    save.totalFeet++;
    // achievements count real feet only, never a Ghost echo
    if (!f.brain.echo) save.kills[f.type.id] = (save.kills[f.type.id] ?? 0) + 1;
    // a zombie foot (the Zombie Loafer's, or one a zombie peel made, burst ones included) counts towards its zombie peel
    if (f.zombified && !f.brain.echo) save.zombieKills[f.type.id] = (save.zombieKills[f.type.id] ?? 0) + 1;
    const midas = !boss && !mini && f.type.id !== 'golden' && rng.play() < st.goldenTouch;
    // Ghost echoes copy a boss's type but are a fraction of one: they pay a tenth; so does one of several of a boss
    // while another still stands (the last of them pays for the fight)
    const twin = boss || mini ? this.g.waves.bossTwin(f) : null;
    const echoCut = f.brain.echo || twin ? 0.1 : 1;
    const scoreGain = Math.round(f.type.score * (f.elite ? 2 : 1) * (midas ? 2 : 1) * echoCut * this.g.perkKit.scoreMult(f));
    this.addScore(scoreGain, true);
    // later waves bring far more feet, so each one pays a little less after wave 10 (×0.71 at 20, ×0.5 at 35)
    const taper = 1 / (1 + Math.max(0, this.g.run.wave - 10) / 25);
    let coins = Math.max(1, Math.round(f.type.coins * st.coinMult * (f.elite ? 2 : 1) * (midas ? 5 : 1) * this.g.run.heatStats.heatTips * echoCut * taper));
    if (f.type.id === 'mimic') coins *= 2;
    if (f.shiny) coins *= 3;
    coins = Math.max(1, Math.round(coins * this.g.perkKit.tipMult(f, midas, echoCut < 1)));
    // New York Slice: +1 tip per quick kill
    if (st.quickTips && this.g.clock.now - this.g.lastKillAt < 1) coins += st.quickTips;
    this.g.lastKillAt = this.g.clock.now;
    // a Thief gives back what it stole
    if (f.stolen) {
      coins += f.stolen;
      this.g.look.fx.quip(f.x, f.cy - 150, `+${f.stolen} RECOVERED`, '#ffd23f', 34);
    }
    this.g.run.coins += coins;
    this.g.look.killTips(f, coins, boss);
    // kills charge the Peel Slam, except kills by the slam itself (it would refill its own meter)
    // the slam and abilities never refill their own meter (their burns included)
    // (kills by automatic damage charge it on momentum too: fully while the player is smacking, at the heat's floor when
    // they've gone idle, so toppings can't fill the slam for an idle player)
    const autoKill = AUTO_SOURCES.has(source) ? this.g.momentum.mult() : 1;
    if (source !== 'slam' && source !== 'ability' && !(source === 'burn' && f.burnFromAbility)) this.g.run.super = Math.min(1, this.g.run.super + 0.05 * autoKill * st.superGain * (this.g.ability ? this.g.ability.charge : PEEL_SLAM.charge) * this.g.heroes.meterMult());
    // the peel's ability and the procs (never for the ability's own kill), Zombie Outbreak (a kill may heal a slice; its
    // own bites and bursts heal by their own rule)
    this.g.peelBus.emit(GameEvent.Kill, { foot: f, coins, echo: echoCut < 1, byAbility: source === 'ability', x: f.cx, y: f.cy });
    this.g.perkKit.killed(f, coins, echoCut < 1, source === 'ability');
    if (f.has(Trait.Crusty)) {
      const cap = Math.round(EVENT_CRUST_CAP * this.g.run.heatStats.heatCrusts);
      const got = Math.max(0, Math.min(1 + Math.floor(rng.play() * 3), cap - this.g.run.eventCrusts));
      this.g.run.eventCrusts += got;
      this.g.run.bank(got);
      persist();
      this.g.look.fx.quip(f.x, f.cy - 140, got ? `+${got} GOLDEN CRUST${got > 1 ? 'S' : ''}` : 'CRUST CAP REACHED', '#ffd23f', 42);
    }
    if (midas) {
      this.g.look.fx.quip(f.x, f.cy - 120, 'GOLDEN TOUCH!', '#ffd23f', 44);
      this.g.look.fx.party(f.cx, f.cy, 25);
    }
    // (the jackpot, or now and then an OUCH: the view's words, drawn from its own generator)
    this.g.look.killCallout(f, boss, mini);
    this.g.look.sfx('sfx_whoosh', { volume: 0.7, throttle: 50 });
    if (st.explodeDmg > 0 && source !== 'explode') this.g.clock.after(60, () => this.explode(f.cx, f.cy, st.explodeDmg));
    if (f.has(Trait.Split)) {
      // (its babies either side of it)
      for (let i = 0; i < f.trait(Trait.Split).babies; i++) {
        const dx = i % 2 ? 90 : -90;
        const t = this.g.lanes.pickTarget(f);
        const baby = this.g.waves.spawnFoot(FOOT_BY_ID.baby, t, false, f.x + dx);
        baby.y = Math.max(140, f.y - 100);
        baby.setState('hover');
      }
    }
    // echoes and decoys are boss-typed stand-ins: they never count as the boss going down
    if ((boss || mini) && !f.brain.echo && !f.brain.decoy) {
      if (twin) this.g.waves.bossHandOver(f, twin);
      else this.bossDown(f);
    }
    this.g.kit.onKill(f, (ev) => this.g.rollDrop(ev, f.cx, f.cy));
    if (f.shiny) {
      this.g.look.fx.glint(f.cx, f.cy, 24);
      this.g.look.fx.quip(f.x, f.cy - 170, 'SHINY DEFEATED!', '#fff6c0', 48);
      // shiny peels are a Hot-or-hotter prize
      if (PEEL_HEATS.has(this.g.run.heat)) this.g.shinyPeel(f.type.id);
    }
    this.g.earnPeels();
    f.die(boss);
  }

  explode(x: number, y: number, dmg: number): void {
    this.g.look.fx.explosion(x, y, 230);
    this.g.look.sfx('sfx_explosion', { throttle: 80, volume: 0.7 });
    this.g.look.shake(160, 0.004);
    for (const o of this.g.feet) if (o.hittable && Math.hypot(o.cx - x, o.cy - y) < 260) this.dealDamage(o, dmg, { source: 'explode', knock: 200 });
  }

  bossDown(f: F): void {
    const mini = !!f.type.mini;
    if (f === this.g.bossFoot) this.g.bossFoot = null;
    if (f === this.g.miniFoot) this.g.miniFoot = null;
    this.g.bossBar2 = null;
    this.g.look.bossBar(null);
    // the wave ends with the boss: no golden foot arrives afterwards
    if (!mini) this.g.goldenSpawned = true;
    this.g.run.bossesBeaten.push(f.type.id);
    if (!mini) this.g.heroT.bosses++;
    this.g.tracker.emit('bossDown', { foot: f, mini, secs: this.g.host.realNow() - this.g.heroT.boss, smacks: this.g.heroT.bossSmacks, slicesLost: this.g.waveSlicesLost, peelStunned: this.g.heroT.stunned, abilityUsed: this.g.heroT.abilityUsed });
    // boss peels (after Act 1) need the win on Hot or hotter
    if (PEEL_HEATS.has(this.g.run.heat) && !(save.bossesBeatenHot ??= []).includes(f.type.id)) save.bossesBeatenHot.push(f.type.id);
    // Silver Service's feat: the Head Waiter beaten on Hot or hotter without a slice lost in his wave
    if (f.type.id === 'headwaiter' && legendHeatOk(this.g.run.heat) && this.g.waveSlicesLost === 0) save.pizzaGoals.waiterHot = 1;
    // Pigeon King's Catch's feat: the Pigeon King beaten on Hot or hotter (the real one: never a Ghost echo)
    if (f.type.id === 'pigeonking' && !f.brain.echo && legendHeatOk(this.g.run.heat)) save.pizzaGoals.pigeonHot = 1;
    // Brain Freeze's feat: Milkshake Max beaten on Hot or hotter (the real one: never a Ghost echo)
    if (f.type.id === 'milkshake' && !f.brain.echo && legendHeatOk(this.g.run.heat)) save.pizzaGoals.milkshakeHot = 1;
    // Star-Spangled Crust's feat: the Red Sole beaten on Hot or hotter (Captain Pizzeria's nemesis; never a Ghost echo)
    if (f.type.id === 'redsole' && !f.brain.echo && legendHeatOk(this.g.run.heat)) save.pizzaGoals.redSoleHot = 1;
    // The Proprietor's Deed's feat: the Sole Proprietor beaten on Hot or hotter (wave 95: his shift seen out; never an echo)
    if (f.type.id === 'soleprop' && !f.brain.echo && legendHeatOk(this.g.run.heat)) save.pizzaGoals.solepropHot = 1;
    const firstKill = !save.bossesBeaten.includes(f.type.id);
    if (firstKill) {
      save.bossesBeaten.push(f.type.id);
      if (!mini) this.g.run.firstKills++;
    }
    // boss crusts go straight into the bank, where you can see them (and they're never lost)
    // (shown on the BOSS DEFEATED / MINI-BOSS DOWN banner)
    const crusts = this.g.run.bossCrusts(firstKill && !mini, this.g.figOnTable());
    this.g.run.bank(crusts);
    this.g.lastBossCrusts = crusts;
    persist();
    this.g.look.sfx('sfx_coin', { rate: 0.8 });
    if (firstKill && !mini) this.g.look.toast(this.g.look.portrait('foot', f.type.id), 'FIRST KILL', `${f.type.name}: +${crusts} Golden Crusts, banked`);
    if (mini) {
      // mini-boss loot: a pile of tips and a free consumable, no separate loot screen
      this.g.giveTips(Math.round(40 * this.g.run.heatStats.heatTips + this.g.run.wave * 2), f.cx, f.cy);
      this.g.shop.freeConsumable();
      this.g.look.fx.party(f.cx, f.cy, 60);
      this.g.look.sfx('sfx_levelup', { volume: 0.8 });
      this.g.banner('MINI-BOSS DOWN!', `${f.type.name} · +${crusts} Golden Crusts`, 'clear');
      return;
    }
    // the first boss of every run brings a new pizza to a small table: one past the table the run started with (3, or 4
    // with the Pizzeria's Extra Table Space, which would otherwise only have brought the 4th pizza forward)
    if (!this.g.bossBonusGiven && this.g.pizzas.length <= setupOf(save.meta, Setup.Pizzas)) {
      this.g.bossBonusGiven = true;
      const have = new Set(this.g.pizzas.map((p) => p.type.id));
      const pool = save.unlockedPizzas.filter((x) => !have.has(x) && PIZZA_BY_ID[x]);
      if (pool.length) {
        const id = pick(pool);
        this.g.clock.after(1600, () => !this.g.over && this.g.shop.placeNewPizza(id, `Boss bonus: ${PIZZA_BY_ID[id].name}`));
      }
    }
    // Lahmacun regrows every slice after a boss; Pumpkin Spice freshens the table
    for (const p of this.g.alivePizzas()) {
      if (hasRule(p, Rule.BossRegrow)) this.g.healPizza(p, p.maxSlices);
    }
    const freshen = this.g.alivePizzas().map((p) => ruleOf(p, Rule.BossFreshen) ?? 0);
    const fr = Math.max(0, ...freshen);
    if (fr > 0) for (const p of this.g.alivePizzas()) if (p.freshOn) p.setFresh(p.fresh + fr);
    this.g.possess(null);
    for (const p of this.g.pizzas) p.setLift(0);
    this.g.slowMo = 1.4;
    this.g.look.flash(300, 255, 240, 200);
    this.g.look.shake(900, 0.012);
    this.g.look.rumble(1, 600);
    this.g.look.fx.party(f.cx, f.cy, 140);
    this.g.look.fx.explosion(f.cx, f.cy, 380);
    this.g.look.sfx('sfx_explosion');
    this.g.look.sfx('sfx_crit');
    // the boss wave ends with its boss: the rest of its entourage flees
    if (this.g.plan) this.g.plan.queue = [];
    for (const o of this.g.aliveFeet()) if (o !== f) this.g.clock.after(400, () => o.alive && this.killFoot(o, 'slam'));
    // beating wave 30 unlocks the next heat; the act's last boss completes the act (ACT COMPLETE follows the wave)
    const w = this.g.run.wave;
    if (waveInJourney(w) === HEAT_UNLOCK_WAVE && !save.act1Cleared.includes(this.g.run.heat)) save.act1Cleared.push(this.g.run.heat);
    if (isActEnd(w) && !save.actsCleared.includes(actOf(w))) save.actsCleared.push(actOf(w));
    persist();
  }

  addScore(base: number, combo: boolean): void {
    const st = this.g.run.stats;
    this.g.run.score += Math.round(base * st.scoreMult * (combo ? this.g.run.comboMult() : 1));
  }

  onStomp(f: F): void {
    const p = f.target as P | null;
    if (!p || p.dead) return;
    if (f.native(Trait.Guard)) this.g.guardStats.stomps[f.type.id] = (this.g.guardStats.stomps[f.type.id] ?? 0) + 1;
    const st = this.g.run.stats;
    if (f.type.stompDmg <= 0) return;
    if (this.g.throws.blindMiss(f)) return;
    const blocked = (shield: boolean) => {
      this.g.heroes.blocked(f, shield);
      this.g.tracker.emit('stomp', { foot: f, blocked: shield ? 'shield' : 'other' });
    };
    // the early defences (piercing stomps too): the cream pie's slip, Pizza Fantasma's ghost pass, Oyster
    // Rockefeller's shell, Nonna's ladle
    if (this.g.perkKit.preStomp(f, p)) {
      blocked(false);
      return;
    }
    if (this.g.run.combo >= 5) this.g.look.fx.quip(W / 2, 200, 'COMBO LOST', '#ff8a6a', 40, 0);
    this.g.run.combo = 0;
    this.g.look.rumble(f.isBossLike ? 0.8 : 0.3, f.isBossLike ? 250 : 90);
    this.g.look.tableImpact(p.x, p.surfaceY, f.isBossLike ? 1 : 0.45);
    this.g.director.onStomp(f, p);
    // hero passives can stop a stomp (Bracers, the Lasso of Truth)
    if (this.g.heroes.stomp(f, p)) {
      this.g.tracker.emit('stomp', { foot: f, blocked: 'other' });
      return;
    }
    this.g.peelBus.emit(GameEvent.Stomp, { foot: f, pizza: p }, undefined, true);
    // Graffiti Gina tags the pizza; the next foot on it stomps twice as hard
    let tagged = false;
    if (p.flags.tagged && !f.has(Trait.Tag)) {
      tagged = true;
      p.flags.tagged = false;
    }
    if (f.has(Trait.Tag)) {
      p.flags.tagged = true;
      this.g.look.fx.quip(p.x, p.surfaceY - 150, 'TAGGED!', '#ff4fd8', 40);
    }
    // a Thief swipes tips
    if (f.has(Trait.Thief)) {
      const th = f.trait(Trait.Thief);
      const n = Math.min(this.g.run.coins, Math.max(th.least, Math.round(this.g.run.coins * th.share)));
      if (n > 0) {
        this.g.run.coins -= n;
        this.g.look.tipsTaken();
        f.stolen += n;
        this.g.look.fx.quip(f.x, f.cy - 130, `-${n} TIPS STOLEN!`, '#ffd23f', 38);
        if (!this.g.host.content.steal(f, n)) this.g.look.sfx('sfx_steal');
      }
    }
    // Fruit Fly Fiona spoils freshness instead of eating slices
    if (f.has(Trait.Spoil) && p.freshOn) {
      const spoils = f.trait(Trait.Spoil).fresh;
      p.setFresh(p.fresh - spoils);
      this.g.look.fx.quip(p.x, p.surfaceY - 140, `SPOILED: -${spoils} FRESH`, '#a0c060', 36);
      if (p.stale) this.g.build.recompute();
      return;
    }
    // defences (piercing stomps go straight through)
    const pierce = f.has(Trait.Pierce) || this.g.director.pierces(f);
    if (pierce && (p.traps > 0 || p.shieldCharges > 0 || p.flags.grandma || Number(p.flags.igloo ?? 0) > 0)) this.g.look.fx.quip(f.x, p.surfaceY - 150, 'PIERCED!', '#ff4d6d', 40);
    // Pizza Stone: the middle pizza's first stomp each wave
    // the walls: Granite Crust (once a wave the stomp turns to stone), then Phantom Waltz's friendly ghost,
    // Sandcastle Sundae's sand wall, Sandcastle Citadel's
    if (!pierce && this.g.perkKit.wallStomp(f, p)) {
      blocked(false);
      return;
    }
    if (!pierce && this.g.kit.stoneBlock(p)) {
      f.knock(700);
      blocked(false);
      return;
    }
    if (p.traps > 0 && !pierce) {
      p.setTraps(p.traps - 1);
      this.g.look.fx.quip(f.x, p.surfaceY - 120, 'SNAP!', '#ffd23f', 64);
      this.g.look.sfx('sfx_crit');
      this.g.look.sfx('sfx_shield', { volume: 0.6 });
      this.dealDamage(f, 100, { source: 'trap' });
      if (f.alive) f.stun(1.5);
      this.g.look.shake(150, 0.005);
      blocked(false);
      return;
    }
    if (p.flags.grandma && !pierce) {
      p.flags.grandma = false;
      this.g.look.fx.ring(p.x, p.surfaceY - 30, 0xffb070, 2, 0.45);
      this.g.look.fx.quip(f.x, p.surfaceY - 130, "GRANDMA'S GOT YOU!", '#ffb070', 40);
      this.g.look.sfx('sfx_shield');
      f.knock(650);
      blocked(false);
      return;
    }
    if (p.shieldCharges > 0 && !pierce) {
      p.setShield(p.shieldCharges - 1);
      // the force field takes the stomp: a ripple from the impact and a flash of the dome
      this.g.look.fx.ring(f.x, p.surfaceY - 60, 0x7fe8ff, 2.4, 0.5);
      this.g.look.fx.ring(p.x, p.surfaceY - 30, 0xc8f6ff, 1.6, 0.35);
      this.g.look.fx.quip(f.x, p.surfaceY - 130, p.shieldCharges > 0 ? 'BLOCKED!' : 'SHIELD BROKEN!', '#8ff0ff', 48);
      this.g.look.sfx('sfx_shield');
      if (hasRule(p, Rule.ShieldGlow)) this.g.look.perkFired(p, { quip: false });
      f.knock(700);
      blocked(true);
      return;
    }
    if (!pierce && rng.play() < st.shrugChance) {
      this.g.look.fx.quip(f.x, p.surfaceY - 130, 'SHRUGGED IT OFF!', '#ffffff', 40);
      this.g.look.sfx('sfx_boing', { volume: 0.7 });
      f.knock(500);
      blocked(false);
      return;
    }
    const big = f.isBossLike || f.type.stompDmg >= 2;
    // Sicilian's thick crust (enhanced 45%); an enhanced Stromboli blocks 15% too
    const thick = ruleAt(p, Rule.ThickCrust, this.g.perkKit.beyond(p));
    if (!pierce && thick && rng.play() < thick) {
      this.g.look.fx.quip(f.x, p.surfaceY - 130, 'THICK CRUST!', '#e0a050', 40);
      this.g.look.sfx('sfx_boing', { volume: 0.6, rate: 0.8 });
      this.g.look.perkFired(p, { quip: false });
      f.knock(450);
      blocked(false);
      return;
    }
    // Stromboli shrugs off the second half of double stomps
    if (hasRule(p, Rule.Sturdy) && f.has(Trait.Double) && f.brain.stompedOnce) {
      this.g.look.fx.quip(f.x, p.surfaceY - 130, 'STROMBOLI HOLDS!', '#e0a050', 36);
      this.g.look.perkFired(p, { quip: false });
      f.brain.stompedOnce = false;
      return;
    }
    if (f.has(Trait.Double)) f.brain.stompedOnce = !f.brain.stompedOnce;
    let dmg = (f.stompDmg ?? f.type.stompDmg) + (f.elite ? 1 : 0) + (f.type.id === 'mimic' ? 1 : 0);
    dmg = Math.max(1, dmg);
    if (tagged) {
      dmg *= 2;
      this.g.look.fx.quip(p.x, p.surfaceY - 170, 'TAG HIT: DOUBLE!', '#ff4fd8', 38);
    }
    if (p.soggy) {
      dmg++;
      p.soggy = false;
      this.g.look.fx.quip(p.x, p.surfaceY - 150, 'SOGGY!', '#8fd3ff', 38);
    }
    // Raclette Run's first stomp each wave takes only half a slice
    dmg = this.g.perkKit.stompDmg(f, p, dmg);
    if (dmg <= 0) this.g.look.fx.splat(p.x + (f.x - p.x) * 0.5, p.surfaceY, false);
    this.g.tracker.emit('stomp', { foot: f, blocked: null });
    const had = p.slices;
    this.applyStomp(p, f, dmg, big);
    // (the slices it took from this pizza: The Witching Hour rewinds them)
    const took = Math.max(0, had - p.slices);
    heroFootStomp(this.g, f, p);
    // Pizza Bianca (enhanced: its neighbours too)
    // Inferno Calzone is fireproof
    const immune = hasRule(p, Rule.Immune) || this.g.neighbours(p).some((q) => !!ruleOf(q, Rule.Immune));
    const fireproof = immune || hasRule(p, Rule.Fireproof);
    if (f.has(Trait.Soggy) && !p.dead && !immune) {
      p.soggy = true;
      this.g.look.soggy(p);
    }
    if (f.has(Trait.Scorch) && !fireproof) {
      this.g.clock.after(f.trait(Trait.Scorch).after * 1000, () => {
        if (p.dead || this.g.over || !this.g.waveActive) return;
        this.g.look.scorched(p);
        if (!this.g.host.content.scorch(f)) this.g.look.sfx('sfx_fire', { volume: 0.6 });
        const removed = p.takeSlices(1, p.x);
        this.g.waveSlicesLost += removed.length;
        this.g.run.slicesLost += removed.length;
        if (p.dead) this.pizzaDestroyed(p);
      });
    }
    if (f.type.boss) for (const q of this.g.alivePizzas()) if (q !== p) this.g.look.hurt(q);
    if (f.has(Trait.Wide)) {
      for (const q of this.g.neighbours(p)) {
        if (hasRule(q, Rule.Sturdy)) {
          this.g.look.fx.quip(q.x, q.surfaceY - 130, 'STROMBOLI HOLDS!', '#e0a050', 32);
          continue;
        }
        this.g.clock.after(80, () => this.applyStomp(q, f, 1, false));
      }
    }
    // the possessed Diavola sets your own pizza alight
    if (p === this.g.possessedPizza && hasRule(p, Rule.HauntedFire)) this.g.clock.after(600, () => !p.dead && this.hitPizza(p, 1, 'CURSED FIRE!', '#c9a8ff'));
    // retaliation
    const burns = p !== this.g.possessedPizza ? ruleAt(p, Rule.StompBurn, this.g.perkKit.beyond(p)) : undefined;
    if (!f.native(Trait.ImmuneBurn) && (burns || st.stompBurn > 0)) {
      f.burnT = 4;
      f.burnDps = Math.max(f.burnDps, (burns ?? 0) + st.stompBurn);
      this.g.look.fx.quip(f.x, f.cy - 100, 'HOT HOT HOT!', '#ff8a3d', 38);
      this.g.look.sfx('sfx_fire', { volume: 0.6 });
      if (burns) this.g.look.perkFired(p, { quip: false });
    }
    this.g.perkKit.afterStomp(f, p, took);
  }

  applyStomp(p: P, f: F | null, dmg: number, big: boolean): void {
    if (p.dead) return;
    // trade-off toppings: a foot's stomp can take an extra slice
    if (f && dmg > 0 && rng.play() < this.g.run.stats.stompExtra) {
      dmg += 1;
      this.g.look.fx.quip(p.x, p.surfaceY - 190, '+1 SLICE!', '#ff6b6b', 30);
    }
    // Nine Lives (Cat-Toe-Woman) saves a slice now and then
    if (f && dmg > 0) dmg = this.g.heroes.slices(p, dmg);
    if (dmg <= 0) return;
    // Pizza Party: the stomp is shared out with the neighbours
    const shares = f ? this.g.kit.share(p, dmg, this.g.neighbours(p)) : null;
    if (shares) {
      this.g.look.fx.splat(p.x + (f!.x - p.x) * 0.5, p.surfaceY, big);
      this.g.look.fx.quip(p.x, p.surfaceY - 200, 'PIZZA PARTY: SHARED!', '#ff7ad9', 30);
      for (const [q, n] of shares) if (n > 0) this.applyStomp(q, null, n, big && q === p);
      return;
    }
    const removed = p.takeSlices(dmg, f?.x ?? p.x);
    this.g.kit.noteLoss(p, removed.length);
    this.g.waveSlicesLost += removed.length;
    this.g.run.slicesLost += removed.length;
    this.g.heroes.stomped(f, removed.length);
    // (the Incredible Bulk counts them: his rage is the peel's Effect.OnLosses)
    if (removed.length > 0) this.g.peelBus.emit(GameEvent.Losses, { n: removed.length }, [PeelGroup.Peel]);
    if (removed.length) this.g.tracker.emit('slices', { n: removed.length });
    const y = p.surfaceY;
    this.g.look.fx.splat(p.x + ((f?.x ?? p.x) - p.x) * 0.5, y, big);
    for (let i = 0; i < removed.length; i++) this.g.look.fx.slice(`slice_${p.type.id}`, p.x, y - 10, p.scale * 0.9);
    this.g.look.sfx('sfx_squish', { throttle: 60 });
    if (big) {
      this.g.look.sfx('sfx_stomp', { throttle: 120 });
      this.g.look.shake(f?.type.boss ? 420 : 220, f?.type.boss ? 0.014 : 0.007);
    } else this.g.look.shake(140, 0.004);
    this.g.look.fx.number(p.x, y - 90, removed.length, 'normal');
    // Emergency Dough: a pizza down to its last slice regains 3, once
    if (!p.dead && p.slices === 1 && this.g.run.armedTrick(Trick.LastDough)) {
      this.g.run.consume(this.g.run.armedTrick(Trick.LastDough)!);
      this.g.clock.after(300, () => {
        this.g.healPizza(p, 3);
        this.g.look.fx.quip(p.x, p.surfaceY - 160, 'EMERGENCY DOUGH!', '#f6e6c4', 42);
      });
    }
    if (p.dead) this.pizzaDestroyed(p);
  }

  pizzaDestroyed(p: P): void {
    // Mystic Shield (Doctor Strangeloaf): once a wave, a pizza is saved
    if (this.g.heroes.destroyed(p) && !p.dead) {
      this.g.build.recompute();
      return;
    }
    // Olympian Feast stays standing; Untouchable brings the first loss back; Volcano Calzone erupts
    const kit = this.g.perkKit.destroyed(p);
    if (kit === 'survive') {
      this.g.build.recompute();
      return;
    }
    this.g.heroT.lost++;
    this.g.stageLost = true;
    this.g.tracker.emit('pizzaLost', {});
    this.g.look.fx.puff(p.x, p.surfaceY, 14);
    this.g.look.fx.splat(p.x, p.surfaceY, true);
    this.g.look.fx.quip(p.x, p.surfaceY - 160, `${p.type.name.toUpperCase()} IS TOAST!`, '#ff6a4d', 40, 0);
    this.g.look.sfx('sfx_boing', { rate: 0.7 });
    p.setShield(0);
    p.setTraps(0);
    // (a possessed pizza's perks are off to the end: Carbonara doesn't rise from the Ghost's hold)
    const haunted = p.haunted;
    if (p === this.g.possessedPizza) {
      this.g.possess(null);
    }
    let rises = kit === 'rise';
    if (rises) this.g.look.toast(this.g.look.portrait('pizza', p.type.id), 'UNTOUCHABLE', `${p.type.name} comes back in a moment`);
    else if (this.g.run.armedTrick(Trick.GuardianAngel)) {
      const angel = this.g.run.armedTrick(Trick.GuardianAngel)!;
      this.g.run.consume(angel);
      this.g.kit.fired(Trick.GuardianAngel, angel);
      rises = true;
      this.g.clock.after(1100, () => {
        p.revive(4);
        this.g.look.fx.healBurst(p.x, p.surfaceY);
        this.g.look.fx.quip(p.x, p.surfaceY - 160, 'PIZZA ANGEL!', '#ffffff', 52);
        this.g.look.sfx('sfx_heal');
        this.g.build.recompute();
      });
    } else if (hasRule(p, Rule.Rise) && !p.flags.rose && !haunted) {
      p.flags.rose = true;
      rises = true;
      this.g.clock.after(1100, () => {
        p.revive(ruleOf(p, Rule.Rise) ?? 1);
        this.g.look.fx.healBurst(p.x, p.surfaceY);
        this.g.look.fx.quip(p.x, p.surfaceY - 160, 'CARBONARA RISES!', '#fff6c0', 48);
        this.g.look.sfx('sfx_heal');
        this.g.build.recompute();
      });
    } else this.g.look.toast(null, 'PERK LOST', `${p.type.name}: ${p.type.perkText}`);
    this.g.build.recompute();
    // Second Oven: once a run, losing the last pizza brings every pizza back on 3 slices
    if (!this.g.alivePizzas().length && !rises && this.g.kit.secondOven()) {
      rises = true;
      this.g.clock.after(1100, () => {
        for (const q of this.g.pizzas) {
          q.revive(Math.min(3, q.maxSlices));
          this.g.look.fx.healBurst(q.x, q.surfaceY);
        }
        this.g.look.fx.quip(W / 2, 420, 'SECOND OVEN!', '#ff9f1c', 70, -3);
        this.g.look.flash(250, 255, 160, 60);
        this.g.look.sfx('sfx_heal');
        this.g.look.sfx('sfx_levelup', { volume: 0.7 });
        this.g.build.recompute();
      });
    }
    // The Last Slice: down to one pizza (its moment)
    if (!rises && this.g.alivePizzas().length === 1) this.g.kit.lastOne();
    if (!this.g.alivePizzas().length && !rises) {
      this.g.clock.after(1300, () => {
        // The Very First Slice: once a run the table survives the loss that would end it (after everything else)
        if (!this.g.alivePizzas().length && !this.g.perkKit.legends.act10.lastStand()) this.g.flow.gameOver();
      });
    }
  }

  hitPizza(p: P, slices: number, label: string, color = '#ff8a6a', o: { shield?: boolean } = {}): void {
    if (p.dead || this.g.over) return;
    // a hit a stomp shield stands up to (a chariot's chip): it takes a shield life first, like a stomp
    if (o.shield && p.shieldCharges > 0) {
      p.setShield(p.shieldCharges - 1);
      this.g.look.fx.ring(p.x, p.surfaceY - 30, 0xc8f6ff, 1.6, 0.35);
      this.g.look.fx.quip(p.x, p.surfaceY - 150, p.shieldCharges > 0 ? 'BLOCKED!' : 'SHIELD BROKEN!', '#8ff0ff', 40);
      this.g.look.sfx('sfx_shield', { throttle: 80 });
      if (hasRule(p, Rule.ShieldGlow)) this.g.look.perkFired(p, { quip: false });
      return;
    }
    this.g.look.fx.quip(p.x, p.surfaceY - 150, label, color, 40);
    this.applyStomp(p, null, slices, true);
  }

  damageFoot(f: F, amount: number, label?: string): void {
    if (label) this.g.look.fx.quip(f.x, f.cy - 130, label, '#7dff9a', 40);
    this.dealDamage(f, amount, { source: 'direct', x: f.cx, y: f.cy });
  }
}
