// Waves and spawns: a wave's plan, its start and
// its feet coming in (the regular feet, the boss, the mini-boss and its escort, the golden foot, a boss's
// reinforcements, a fight's own summons), its events, and its end (the clear bonus, regrowth, freshness, the flow on
// to the shop). Plain state and the game clock; the looks go to the view (GameLook), the bosses' director and the
// scene's flow through the host (GameHost).

import { CROWN_ID } from './legends11';
import { APPRAISER_ID } from './appraiser';
import { W } from '../config';
import { FOOT_BY_ID, type FootType } from '../data/feet';
import { BOSS_MINION, JOURNEY_WAVES, STAGES, WAVES_PER_STAGE, actStartWave, isActEnd, isActStart, waveInJourney } from '../data/stages';
import { SHINY_FOOT_CHANCE, type HeatId } from '../data/difficulty';
import { ChargeFrom, GameEvent, Trick } from '../effects';
import { Rule } from '../effects/rule';
import { legendHeatOk } from '../game/legendary';
import { applyNemesis } from '../game/nemesis';
import { hasRule, ruleAt, ruleOf } from '../game/perkRules';
import { REROLL_BASE, backdropFor, escortArrival, escortOf, isBossWave, isMiniWave, locationFor, planWave } from '../game/Run';
import { guardHits, guardRearm } from '../game/heatRules';
import { markFootSeen, persist, save } from '../systems/save';
import type { FootState } from './foot';
import type { Game } from './game';
import type { PizzaState } from './pizza';
import { pick, rng } from './rng';
import { sightingChance, sightingDue } from './waveEvents';
import { Trait } from '../effects/trait';
import { typeHas, traitNums } from '../data/footTraits';

const EVENT_RATE: Record<HeatId, number> = { mild: 0.35, regular: 0.25, hot: 0.22, extrahot: 0.2, inferno: 0.18 };
/** How long a wave event can still be smacked after the wave ends (the shop waits for it). */
const EVENT_GRACE_MS = 4000;
/** Coins you have after clearing wave 1, at least: enough for a common topping (35 at wave 1). */
const WAVE1_MIN_COINS = 35;

/** The feet each boss was seen to summon this session (some come from outside the wave's pool: the Immortal Brute's
 * Immortals, Kronos's Hoplites): their art is kept and warmed with the boss's (GameScene.evictArt, warmFeet). */
export const SUMMONED = new Map<string, Set<string>>();

/** How many of its escort arrive with a mini-boss: 2 on Mild and in Act 1 (the Head Waiter and the Chimney Sweep come
 * early, on a small table), 2–4 otherwise. */
const escortCount = (heat: string, wave: number): number => (heat === 'mild' || waveInJourney(wave) <= 10 ? 2 : 2 + Math.floor(rng.play() * 3));

export class Waves<F extends FootState, P extends PizzaState> {
  private readonly g: Game<F, P>;

  constructor(g: Game<F, P>) {
    this.g = g;
  }

  /** The wave's place: its backdrop and its music (the view's), and the run's place and backdrop (state). */
  showLocation(n: number, immediate: boolean): void {
    const g = this.g;
    const bd = backdropFor(n);
    const loc = locationFor(n);
    g.look.location(n, bd, loc, g.backdrop, g.location, immediate);
    g.backdrop = bd;
    if (!isBossWave(n)) g.location = loc;
    g.host.wave(n);
  }

  beginWave(n: number, devBoss?: { id: string; hp?: number }): void {
    const g = this.g;
    if (g.over) return;
    g.run.wave = n;
    // Tidal Tiki's feat watches each stage from its first wave
    if ((n - 1) % WAVES_PER_STAGE === 0) {
      g.stageSeen = Math.floor((n - 1) / WAVES_PER_STAGE);
      g.stageLost = false;
    }
    g.syncPerkWave(n);
    g.tally.beginWave();
    // the act's stats count from its first wave (or from wherever this run joined it)
    const actFirst = actStartWave(n);
    if (!g.run.actFrom || g.run.actFrom.wave !== actFirst) {
      const r = g.run;
      r.actFrom = { wave: actFirst, elapsed: r.elapsed, feet: r.feetSmacked, slices: r.slicesLost };
    }
    // Herald (Silver Slicer) showed this wave's feet already: use that plan
    // (the dev boss shortcut plans the wave with its boss, so its crew comes too)
    const devBossId = devBoss && FOOT_BY_ID[devBoss.id]?.boss ? devBoss.id : undefined;
    const plan = g.heroT.plan && g.heroT.plan.n === n && !devBossId ? g.heroT.plan : planWave(n, g.run.stats.luck, g.run.heat, devBossId);
    g.plan = plan;
    g.heroT.plan = null;
    if (devBoss) {
      const t = FOOT_BY_ID[devBoss.id];
      if (t?.boss) plan.boss = devBoss.id;
      if (t?.mini) {
        plan.mini = devBoss.id;
        // dev shortcut: the mini-boss arrives straight away
        g.clock.after(1500, () => {
          if (g.miniSpawned) return;
          this.spawnMini(devBoss.id);
          if (devBoss.hp && g.miniFoot) {
            g.miniFoot.hp = Math.round(g.miniFoot.maxHp * devBoss.hp);
            g.director.afterDamage(g.miniFoot, true);
            g.look.bossBar(g.miniFoot);
          }
        });
      }
    }
    g.host.warmFeet(n, plan);
    // Vow of Focus: no golden feet
    if (g.run.stats.noGolden) plan.golden = false;
    g.planSize = plan.queue.length;
    g.spawnT = 1.2;
    g.goldenSpawned = false;
    g.miniSpawned = false;
    g.miniFoot = null;
    g.bossBar2 = null;
    g.waveSlicesLost = 0;
    g.orders.clear();
    g.lockedPizzas.clear();
    g.lanes.retreat(false);
    g.minionPool = null;
    g.spawnsPaused = false;
    this.thawPerks();
    g.freeRerollsLeft = g.run.stats.freeRerolls;
    // a reroll's price climbs within a shop and starts again at the next one (it compounded for the whole run: about
    // ten paid rerolls put it past a topping's price for good)
    g.run.rerollCost = REROLL_BASE;
    // the peel's wave-start abilities: heals, shields, tips
    g.peelBus.emit(GameEvent.WaveStart, { wave: g.run.wave });
    g.coinsAtWaveStart = g.run.coins;
    const st = g.run.stats;
    // Crust Armour: a shield more on every pizza in boss waves
    const armour = isBossWave(n) ? g.run.trick(Trick.CrustArmour) : 0;
    for (const p of g.alivePizzas()) {
      p.setShield(st.shields + armour + (ruleOf(p, Rule.ExtraShields) ?? 0));
      p.setTraps(st.traps);
      p.flags.markedWave = false;
      p.flags.bounced = 0;
      p.flags.grandma = false;
    }
    // Grandma Square guards both neighbours' first stomp each wave (enhanced: itself too)
    for (const p of g.alivePizzas()) if (hasRule(p, Rule.Guard)) for (const q of [...g.neighbours(p), ...(ruleOf(p, Rule.Guard) ? [p] : [])]) q.flags.grandma = true;
    g.perkKit.waveStart(n);
    // every wave starts with the oven hot, so its first seconds aren't punished
    g.momentum.reset();
    g.outbreak.wave();
    g.run.super = Math.max(g.run.super, st.superStart);
    // a passive on a timer gets its head start (S'mores, Pre-Heated Peel) as timer progress
    g.peelBus.charge(ChargeFrom.HeadStart, g.run.super);
    const boss = isBossWave(n);
    // event toppings change the odds and can bring a second event (Grand Parade, Second Look); Four-Leaf Clover
    // raises the rate; a hero sighting (Hero Hotline makes it likelier) is rolled first
    const evs = boss || isMiniWave(n) ? [] : g.kit.rollEvents(Math.min(0.9, EVENT_RATE[g.run.heat] * g.perkKit.eventRateMult()), sightingChance(g.run.stats), g.alivePizzas().some((p) => p.slices < p.maxSlices));
    // Hero Summit: a sighting every N waves, guaranteed (boss waves included)
    if (!evs.includes('sighting') && !g.run.stats.noEvents && sightingDue(g.run.stats, g.heroT.since)) evs.splice(0, evs.length, 'sighting', ...evs.slice(0, 1));
    g.heroT.since = evs.includes('sighting') ? 0 : g.heroT.since + 1;
    g.waveEvent = evs[0] ?? null;
    g.waveEvent2 = evs[1] ?? null;
    g.eventStarted = false;
    g.event2Started = false;
    g.kit.waveStart(n);
    g.heroT.wave = g.host.realNow();
    g.heroes.waveStart();
    g.tracker.emit('waveStart', { boss, mini: isMiniWave(n) });
    // Batpeel's Signal: sometimes, on night stages, partway through the wave
    g.clock.after(6000 + rng.play() * 8000, () => g.waveActive && g.events.signal(n));

    const loc = locationFor(n);
    const locChanged = g.location !== loc;
    this.showLocation(n, false);
    if (boss) {
      const id = plan.boss!;
      // (Xerxes's war band marches in ahead of him; see also his howTo)
      g.bannerShown(!!plan.band);
      g.look.bossIncoming(id, !!plan.band);
      g.bossPending = true;
      g.clock.after(2600, () => this.spawnBoss(id, devBoss?.hp));
      g.waveActive = true;
    } else {
      if (locChanged && n > 1) {
        // a new act opens with its name; any other new stage with the place's
        g.bannerShown();
        g.look.newPlace(n, loc, isActStart(n));
        g.clock.after(2300, () => {
          g.bannerShown();
          g.look.waveBanner(n, this.waveSubtitle(n));
        });
        g.clock.after(2300, () => (g.waveActive = true));
        g.look.preload(n);
        return;
      }
      g.bannerShown();
      g.look.waveBanner(n, this.waveSubtitle(n));
      g.waveActive = true;
      if (g.tutorial && n === 1) g.look.tutorialHint();
    }
    g.look.preload(n);
  }

  /** The banner's second line for wave n: the new feet, a mini-boss, the boss next, or how many feet. */
  waveSubtitle(n: number): string {
    const inLoop = ((n - 1) % JOURNEY_WAVES) + 1;
    const fresh = Object.values(FOOT_BY_ID).filter((f) => !f.boss && !f.mini && f.weight > 0 && f.minWave === inLoop);
    if (fresh.length) {
      const names = fresh.map((f) => f.name);
      return names.length > 2 ? `New: ${names.slice(0, 2).join(', ')} +${names.length - 2}` : `New: ${names.join(', ')}`;
    }
    if (isMiniWave(n)) return 'A mini-boss is coming…';
    if (isBossWave(n + 1)) return 'Boss next wave!';
    return `${this.g.plan!.queue.length} hungry feet`;
  }

  spawnBoss(id: string, hpFrac?: number): void {
    const g = this.g;
    if (g.over) return;
    const target = pick(g.alivePizzas());
    if (!target) {
      g.clock.after(500, () => this.spawnBoss(id, hpFrac));
      return;
    }
    g.bossPending = false;
    if (!FOOT_BY_ID[id]) return;
    const f = this.spawnFoot(FOOT_BY_ID[id], target, false);
    if (hpFrac) f.hp = Math.round(f.maxHp * hpFrac);
    g.bossFoot = f;
    g.bossSummonT = 4;
    g.heroT.boss = g.host.realNow();
    g.heroT.bossSmacks = 0;
    g.heroT.stunned = false;
    g.heroT.abilityUsed = false;
    g.director.attach(f);
    // phase 1 gets its own introduction: what the boss does first and how to answer it
    g.director.afterDamage(f, true);
    g.look.bossArrived(f);
    // the current phase gets its own introduction (after the first-time phases card, if that shows)
    const mv = g.director.moveOf(f);
    g.flow.introCard('phases', () => {
      if (mv && f.alive) g.flow.phaseBanner(f, mv.name, mv.info);
    });
  }

  spawnMini(id: string): void {
    const g = this.g;
    const t = FOOT_BY_ID[id];
    if (!t) {
      g.miniSpawned = true;
      return;
    }
    const target = g.lanes.pickTarget(null);
    if (!target) return;
    g.miniSpawned = true;
    const f = this.spawnFoot(t, target, false);
    f.maxHp = f.hp = Math.round(f.maxHp * (1 - g.run.stats.miniWeak));
    g.miniFoot = f;
    // its escort comes with it (in place of the next feet queued, so the wave's size stays the same), and the rest
    // of the wave leans its way. They're ordinary wave feet, not summons: a Zombie Loafer or a zombie peel can turn
    // them. As many as the table has room for come in now; the rest head the queue.
    const escort = escortOf(id);
    const plan = g.plan;
    if (escort && plan) {
      const come = escortArrival(plan.queue, escort, escortCount(g.run.heat, g.run.wave));
      const room = Math.max(0, plan.maxAlive - g.aliveFeet().length);
      for (const e of come.slice(0, room)) this.spawnFoot(e, g.lanes.pickTarget(null));
      plan.queue.unshift(...come.slice(room).flatMap((e) => (typeHas(e, Trait.Swarm) ? Array.from({ length: traitNums(Trait.Swarm).group }, () => e.id) : [e.id])));
    }
    g.heroT.boss = g.host.realNow();
    g.heroT.bossSmacks = 0;
    g.heroT.stunned = false;
    g.heroT.abilityUsed = false;
    g.director.attach(f);
    g.look.miniArrived(f);
    const mv = g.director.moveOf(f);
    g.flow.introCard('mini', () => {
      // its first phase's card (the first time), then a short banner; or the banner that explains the move
      if (mv && f.alive) {
        if (!g.flow.phaseCard(f, () => f.alive && g.banner('MINI-BOSS!', `${t.name} · ${mv.name}`, 'boss'))) g.banner('MINI-BOSS!', `${t.name} · ${mv.name}`, 'boss', mv.info);
      } else g.banner('MINI-BOSS!', t.name, 'boss');
    });
  }

  spawnFoot(type: FootType, target: PizzaState | null, allowElite = true, x?: number, free = false): F {
    const g = this.g;
    const plan = g.plan!;
    // what a boss summons is kept (and warmed) with it from then on (evictArt, warmFeet)
    if (!type.boss && !type.mini)
      for (const b of g.feet) if (b.alive && (b.type.boss || b.type.mini) && b.type.id !== type.id) {
        let set = SUMMONED.get(b.type.id);
        if (!set) SUMMONED.set(b.type.id, (set = new Set()));
        set.add(type.id);
      }
    const elite = allowElite && !type.boss && !type.mini && type.id !== 'golden' && rng.play() < plan.eliteChance;
    const hpMult = (type.boss || type.mini ? plan.bossHpMult : plan.hpMult) * g.run.stats.footHp;
    const f = g.host.makeFoot(type, x ?? target?.x ?? W / 2, {
      hpMult,
      speedMult: plan.speedMult * g.run.stats.speedMult,
      elite,
      hooks: {
        onStomp: (ft) => g.combat.onStomp(ft),
        pickTarget: (ft) => g.lanes.pickTarget(ft),
        onEscape: (ft) => g.look.escaped(ft),
        canDescend: (ft) => g.lanes.laneFor(ft),
        relane: (ft) => g.lanes.relane(ft),
        onTrait: (ft, trait) => {
          if (trait === 'guardBreak') g.guardStats.broken++;
          else if (trait === 'guardRearm') g.guardStats.rearmed++;
          // (a foot that trips in its own way says so itself)
          if (trait === 'clumsy' && g.host.content.trip(ft)) return;
          g.look.trait(ft, trait);
        },
        onTick: (ft, dt) => g.passives.footTick(ft, dt),
      },
    });
    f.target = target;
    f.setHoverMul(g.run.heatStats.hoverMul);
    // a guard foot's shield takes more blocked smacks on hotter heats, and is replaced sooner once broken
    f.guardMax = f.guardHp = guardHits(g.run.heat, type);
    f.guardRearmAfter = guardRearm(g.run.heat);
    g.feet.push(f);
    // regular feet each take their own lane (or wait off screen until one frees up); a fight's free walker takes none
    if (free) f.brain.free = true;
    else if (!type.boss && !type.mini) {
      g.lanes.assignLane(f, target);
      f.laneKey = g.lanes.key;
      if (x === undefined && f.laneX !== null) f.x = f.laneX;
      if (f.held) f.y = -260;
    }
    if (g.retreating && !f.isBossLike) f.pinned = true;
    // a rare shiny: any regular foot, never a boss, mini-boss or a boss's stand-in
    if (!type.boss && !type.mini && !g.tutorial && (rng.play() < g.kit.shinyChance(SHINY_FOOT_CHANCE * g.perkKit.shinyMult()) * g.shinyBoost || g.kit.forceShiny())) {
      // (shiny is the foot's state: its kill pays triple and unlocks its peel; the look makes it shine)
      f.shiny = true;
      g.look.shiny(f);
      g.kit.shinySpawned();
    }
    // first sighting: a NEW FOOT card with its ability and how to beat it
    if (markFootSeen(type.id) && !type.boss) g.newFootCard(type);
    return f;
  }

  /** A boss's summons (Arena.spawn): they jump the queue for a lane, and are fight pieces (never zombified). */
  spawn(id: string, target?: PizzaState | null, x?: number, o?: { offBoss?: boolean; free?: boolean }): F | null {
    const g = this.g;
    const t = FOOT_BY_ID[id];
    if (!t || !g.plan) return null;
    const f = this.spawnFoot(t, o?.free ? (target ?? null) : (target ?? g.lanes.pickTarget(null)), false, x, !!o?.free);
    // a boss's own summons (flocks, waiters, blacksmiths) jump the queue for a lane
    f.brain.summoned = true;
    if (o?.offBoss) f.brain.offBoss = true;
    // …and are fight pieces: never zombified (src/core/zombify.ts canZombify)
    f.brain.bossSummon = true;
    if (f.held) g.lanes.bumpForSummon(f);
    return f;
  }

  /** Another of a boss already in the fight (Arena.spawnExtraBoss): its own brain, phases and a second health bar. */
  spawnExtraBoss(id: string, x: number, y: number, hpFrac: number): F | null {
    const g = this.g;
    const t = FOOT_BY_ID[id];
    if (!t || !g.plan) return null;
    const f = this.spawnFoot(t, g.lanes.pickTarget(null), false, x);
    f.maxHp = f.hp = Math.max(1, Math.round(f.maxHp * (1 - g.run.stats.miniWeak) * hpFrac));
    f.y = y;
    f.setState('hover');
    f.brain.extraBoss = true;
    g.director.attach(f);
    if (!g.bossBar2) g.bossBar2 = f;
    if (f === g.bossBar2) g.look.bossBar2(f);
    return f;
  }

  /** Another boss of this one's kind still standing (only fights that add more of their boss: spawnExtraBoss). */
  bossTwin(f: F): F | null {
    return this.g.feet.find((o) => o !== f && o.alive && o.type.id === f.type.id && !o.brain.echo && !o.brain.decoy && (!!o.brain.extraBoss || !!f.brain.extraBoss)) ?? null;
  }

  /** One of several of a fight's boss went down with another still standing: the fight carries on, the survivor
   *  takes the main bar, and the banner, loot and cleanup wait for the last of them. */
  bossHandOver(f: F, twin: F): void {
    const g = this.g;
    if (f === g.bossFoot) g.bossFoot = twin;
    if (f === g.miniFoot) g.miniFoot = twin;
    if (f === g.bossBar2 || twin === g.bossBar2) g.bossBar2 = g.feet.find((o) => o !== f && o !== twin && o.alive && o.type.id === f.type.id && !!o.brain.extraBoss) ?? null;
    const main = g.bossFoot ?? g.miniFoot;
    if (main) g.look.bossBar(main);
    g.look.bossBar2(g.bossBar2);
    if (main) {
      const mv = g.director.moveOf(main);
      if (mv) g.look.bossMove(mv.name, mv.info);
    }
  }

  spawnTick(dt: number): void {
    const g = this.g;
    const plan = g.plan;
    if (!plan || !g.waveActive) return;
    g.spawnT -= dt;
    const alive = g.aliveFeet().length;
    if (g.spawnT <= 0 && plan.queue.length && alive < plan.maxAlive && !g.retreating && !g.spawnsPaused && g.lanes.hasFreeLane()) {
      // a Persian war band (Act 9): called out as it arrives, and it marches in close together
      const band = plan.band;
      const inBand = !!band && plan.queue.length <= band.at && plan.queue.length > band.at - band.size;
      // (in a boss wave the BOSS INCOMING banner has already called it out)
      if (band && plan.queue.length === band.at && !g.minionPool) {
        if (!plan.boss) g.bannerShown();
        g.look.warBand(!!plan.boss);
      }
      let id = plan.queue.shift()!;
      // during some boss fights the only feet are the boss's own kind
      if (g.minionPool) id = pick(g.minionPool);
      const type = FOOT_BY_ID[id];
      if (typeHas(type, Trait.Swarm)) {
        let extra = 0;
        while (plan.queue[0] === id && extra < traitNums(Trait.Swarm).group - 1) {
          plan.queue.shift();
          extra++;
        }
        for (let i = 0; i <= extra; i++) {
          const baby = this.spawnFoot(type, g.lanes.pickTarget(null));
          baby.y -= i * 90;
        }
      } else {
        const f = this.spawnFoot(type, g.lanes.pickTarget(null));
        // war band feet take their places in the formation (src/core/acts/persians.ts)
        if (inBand && !g.minionPool) f.brain.band = true;
      }
      g.spawnT = plan.interval * (0.7 + rng.play() * 0.6) * (g.bossFoot ? 2.2 : 1) * (inBand ? 0.6 : 1);
    }
    // mini-boss arrives partway through wave 3 of each stage
    if (plan.mini && !g.miniSpawned && plan.queue.length <= g.planSize * 0.55) this.spawnMini(plan.mini);
    // wave event
    if (g.waveEvent && !g.eventStarted && plan.queue.length <= g.planSize * 0.7) {
      g.eventStarted = true;
      g.events.start(g.waveEvent);
    }
    if (g.waveEvent2 && !g.event2Started && plan.queue.length <= g.planSize * 0.35) {
      g.event2Started = true;
      g.events.start(g.waveEvent2);
    }
    // golden foot bonus
    if (plan.golden && !g.goldenSpawned && plan.queue.length < 6) {
      g.goldenSpawned = true;
      const t = g.lanes.pickTarget(null);
      if (t) {
        const gf = this.spawnFoot(FOOT_BY_ID.golden, t, false);
        // it gets a lane straight away (a hovering foot waits instead), so it isn't announced off screen
        gf.brain.summoned = true;
        if (gf.held) g.lanes.bumpForSummon(gf);
        g.look.goldenFoot(t);
      }
    }
    // boss summons reinforcements
    const boss = g.bossFoot;
    if (boss && boss.alive) {
      g.bossSummonT -= dt;
      if (g.bossSummonT <= 0 && alive < plan.maxAlive + 1 && !g.retreating && !g.spawnsPaused && g.lanes.hasFreeLane()) {
        // (the heat's gap: Mild 13 s, Regular 10 s, the hotter heats 6.5 s)
        g.bossSummonT = boss.brain.summonFast ? 3.2 : g.run.heatStats.summonGap;
        const minion = g.minionPool ? pick(g.minionPool) : (BOSS_MINION[boss.type.id] ?? 'bob');
        const t = g.lanes.pickTarget(null);
        if (t && FOOT_BY_ID[minion]) this.spawnFoot(FOOT_BY_ID[minion], t, false);
      }
    }
  }

  /** Boss perk freezes end with the wave. */
  thawPerks(): void {
    let any = false;
    for (const p of this.g.pizzas) if (p.perkFrozenT > 0 && p.tickFreeze(p.perkFrozenT)) any = true;
    if (any) this.g.build.recompute();
  }

  checkWaveEnd(): void {
    const g = this.g;
    if (!g.waveActive || g.bossPending || !g.plan) return;
    if (g.plan.queue.length) return;
    if (g.plan.mini && !g.miniSpawned) return;
    if (g.aliveFeet().length) return;
    if (g.plan.golden && !g.goldenSpawned) return;
    this.waveClear();
  }

  waveClear(): void {
    const g = this.g;
    g.waveActive = false;
    g.tally.endWave(g.run.wave);
    g.throws.clear();
    g.heroes.waveClear();
    g.tracker.emit('waveClear', { boss: isBossWave(g.run.wave), mini: isMiniWave(g.run.wave), secs: g.host.realNow() - g.heroT.wave, slicesLost: g.waveSlicesLost, stageEnd: isBossWave(g.run.wave) });
    g.lockedPizzas.clear();
    g.lanes.retreat(false);
    g.minionPool = null;
    g.spawnsPaused = false;
    this.thawPerks();
    const n = g.run.wave;
    const stage = STAGES[Math.floor((n - 1) / WAVES_PER_STAGE) % STAGES.length];
    // a nemesis stage counts for its own place, not the one it stands in for
    const where = stage ? applyNemesis(stage).location : null;
    if (where) save.stageWaves[where] = (save.stageWaves[where] ?? 0) + 1;
    // its place peel is near: have its window painted (or read from the art cache) in idle moments, so the unlock's
    // toast is a quick draw
    if (where) g.host.placePeelNear(where);
    // Tidal Tiki's feat: the Beach cleared (its boss wave) on Hot or hotter, played from its first wave without losing
    // a pizza
    if (where === 'beach' && isBossWave(n) && legendHeatOk(g.run.heat) && g.stageSeen === Math.floor((n - 1) / WAVES_PER_STAGE) && !g.stageLost) save.pizzaGoals.beachHot = 1;
    // Ariadne's Thread's feat: the Labyrinth cleared (its boss wave, Medusa) on Hot or hotter, played from its first wave
    if (where === 'labyrinth' && isBossWave(n) && legendHeatOk(g.run.heat) && g.stageSeen === Math.floor((n - 1) / WAVES_PER_STAGE)) save.pizzaGoals.labyrinthHot = 1;
    for (const p of g.alivePizzas()) save.pizzaWaves[p.type.id] = (save.pizzaWaves[p.type.id] ?? 0) + 1;
    // (the Saffron Crown's peel: waves cleared with a crowned pizza on the table, under the topping's id)
    if (g.alivePizzas().some((p) => p.flags.crowned)) save.pizzaWaves[CROWN_ID] = (save.pizzaWaves[CROWN_ID] ?? 0) + 1;
    // (The Appraiser's peel: waves cleared with a pizza wearing its seal)
    if (g.alivePizzas().some((p) => p.flags.appraised)) save.pizzaWaves[APPRAISER_ID] = (save.pizzaWaves[APPRAISER_ID] ?? 0) + 1;
    const eqId = g.peelId;
    save.peelBest[eqId] = Math.max(save.peelBest[eqId] ?? 0, n);
    // new peels unlocked (their toasts) a moment after the clear, on the game clock
    g.clock.after(1200, () => g.earnPeels());
    const boss = isBossWave(n);
    if (g.tutorial) {
      g.tutorial = false;
      save.tutorialDone = true;
      g.look.tutorialDone();
    }
    g.run.combo = 0;
    // wave events (a chest that dropped right at the end) stay clickable for a moment; boss props go
    g.clickables = g.clickables.filter((c) => c.event && c.alive());
    const perfect = g.waveSlicesLost === 0;
    let bonus = Math.round((5 + n * 2 + g.run.stats.coinsPerWave) * (perfect ? 1.5 : 1) * g.run.heatStats.heatTips);
    // the first shop should always offer a real choice: wave 1 tops you up to the price of a common topping
    if (n === 1) bonus = Math.max(bonus, WAVE1_MIN_COINS - g.run.coins);
    g.run.coins += bonus;
    g.tipLog.push({ wave: n, earned: g.run.coins - g.coinsAtWaveStart, spent: Math.max(0, g.coinsAtLastClear - g.coinsAtWaveStart) });
    g.coinsAtLastClear = g.run.coins;
    if (perfect) g.combat.addScore(500 * n, false);
    g.kit.waveEnd(boss);
    const crustNote = boss && g.lastBossCrusts ? ` · +${g.lastBossCrusts} Golden Crusts` : perfect ? ' · no slices lost' : '';
    g.lastBossCrusts = 0;
    g.bannerShown();
    g.look.waveCleared(boss, perfect, bonus, crustNote);
    // regrowth
    const st = g.run.stats;
    for (const p of g.alivePizzas()) {
      const amt = st.regenPerWave + st.regenAll;
      if (amt > 0) g.healPizza(p, amt);
    }
    // (Spinach & Feta's and the Calzone's moments: the heals are theirs)
    if (st.regenAll > 0) for (const p of g.alivePizzas()) if (hasRule(p, Rule.RegrowGlow)) g.look.perkFired(p);
    for (let i = 0; i < st.healWeakest; i++) {
      const weakest = [...g.alivePizzas()].sort((a, b) => a.slices / a.maxSlices - b.slices / b.maxSlices)[0];
      if (weakest) g.healPizza(weakest, 1);
    }
    if (st.healWeakest > 0) for (const p of g.alivePizzas()) if (hasRule(p, Rule.WeakestGlow)) g.look.perkFired(p);
    // Aqua-Toe's Tidal Calm: no pizza goes stale at the seaside
    if (!g.heroes.keepFresh()) this.tickFreshness();
    g.perkKit.waveClear(n, perfect, g.run.coins - g.coinsAtWaveStart);
    // Tuna & Sweetcorn has paid for this wave: its text counts the next one now
    g.syncPerkWave(n + 1);
    // Quattro Stagioni turns to its next season
    for (const p of g.alivePizzas()) if (hasRule(p, Rule.Seasons)) {
      p.flags.season = (Number(p.flags.season ?? 0) + 1) % 4;
      g.look.redraw(p);
    }
    g.build.recompute();
    const best = save.best[g.run.heat] ?? { score: 0, wave: 0 };
    if (!g.run.act2Start && n > best.wave) save.best[g.run.heat] = { ...best, wave: n };
    if (n > save.bestWave) save.bestWave = n;
    persist();
    g.shop.checkMilestones();
    // the journey's end is the full victory (endless can keep going from it); every other act ends on ACT COMPLETE
    if (boss && waveInJourney(n) === JOURNEY_WAVES) {
      g.clock.after(2400, () => g.flow.victory());
      return;
    }
    if (boss && isActEnd(n)) {
      g.clock.after(2400, () => g.flow.actComplete(n));
      return;
    }
    this.afterEvents(boss ? 2400 : 1700, () => g.shop.open(boss));
  }

  /** After `ms`, run `then`, but give any wave event still on the table (a chest that dropped as the wave ended,
   *  a flyer still crossing) up to EVENT_GRACE_MS more to be smacked first. */
  afterEvents(ms: number, then: () => void): void {
    const g = this.g;
    const t0 = g.clock.now;
    const wait = () => {
      const live = g.clickables.some((c) => c.event && c.alive());
      if (live && g.clock.now - t0 < (ms + EVENT_GRACE_MS) / 1000 && !g.over) {
        g.clock.after(200, wait);
        return;
      }
      g.clickables = g.clickables.filter((c) => !c.event);
      then();
    };
    g.clock.after(ms, wait);
  }

  /** Each wave every pizza loses a little freshness (the heat's drain, and any Stat.FreshLoss on top); one that runs
   * out goes stale: it stays on the table with its slices (the feet still stomp it), but its perk is off until it's
   * reheated in the shop (Tron, 2026-11-28: it used to be lost like a stomped pizza, which read as a death nobody could
   * explain). */
  tickFreshness(): void {
    const g = this.g;
    const drainBase = g.run.heatStats.freshDrain;
    if (drainBase <= 0) return;
    let anyLow = false;
    let anyStale = false;
    for (const p of g.alivePizzas()) {
      if (!p.freshOn) continue;
      // (the strongest Pickle Pie beside it)
      let drain = drainBase * Math.min(1, ...g.neighbours(p).map((q) => ruleAt(q, Rule.Preserve, g.perkKit.beyond(q)) ?? 1));
      // fractional drain (Inferno 1.5x, Pickle Pie 0.5x) accumulates
      const acc = Number(p.flags.freshAcc ?? 0) + drain;
      drain = Math.floor(acc);
      p.flags.freshAcc = acc - drain;
      // Sacrifice's extra staling (Stat.FreshLoss): whole freshness on top of the heat's, never halved by a Pickle Pie
      drain += g.run.stats.freshLoss;
      if (!drain) continue;
      const before = p.fresh;
      p.setFresh(p.fresh - drain);
      if (p.fresh <= 3 && p.fresh > 0) anyLow = true;
      if (before > 0 && p.fresh <= 0) {
        const box = g.run.armedTrick(Trick.Leftovers);
        if (box) {
          g.run.consume(box);
          p.setFresh(4);
          g.look.quip(p.x, p.surfaceY - 150, 'LEFTOVERS BOX: +4 FRESH', '#7dff9a', 34);
          continue;
        }
        g.look.stale(p);
        // Pizza Fritta's last act: it heals the others as it goes
        const staleHeal = ruleOf(p, Rule.StaleHeal);
        if (staleHeal && !p.flags.staleHealed && !p.haunted) {
          p.flags.staleHealed = true;
          const n = staleHeal;
          for (const q of g.alivePizzas()) if (q !== p) g.healPizza(q, n);
          g.look.quip(p.x, p.surfaceY - 170, `PIZZA FRITTA: +${n} SLICES FOR ALL`, '#7dff9a', 34);
        }
        // gone stale: it stays, its perk off (PizzaState.perk), its look stale (the shop shows it from its freshness)
        g.look.quip(p.x, p.surfaceY - 130, 'STALE!', '#cfe0a8', 40);
        g.look.redraw(p);
        anyStale = true;
      }
    }
    if (anyStale) g.build.recompute();
    if (anyLow || anyStale) g.flow.introCard('freshness');
  }
}
