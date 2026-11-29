import { bindClock, clockOf, tweenAliases } from '../core/clock';
import { Game, type GameHost, type GameLook } from '../core/game';
import { SUMMONED } from '../core/waves';
import type { Clickable } from '../core/clickables';
import { EVENT_CRUST_CAP, type DamageOpts } from '../core/combat';
import Phaser from 'phaser';
import { BACKDROPS, type ArenaId, type BackdropId } from '../art/backdrops';
import { BASE_SLICES, COMBO_BASE_WINDOW, H, MAX_PIZZAS, PIZZA_Y, W } from '../config';

import { MOMENTUM, PEEL_HEATS, heatRank, type HeatId } from '../data/difficulty';
import { FEET, FOOT_BY_ID, OUCH } from '../data/feet';
import { META, MILESTONES } from '../data/meta';
import { readSource, Source, type SourceKey } from '../effects/source';
import { GHOST_SOURCE, RUN_META, type PeelStats, type TableSeat } from '../game/Run';
import { Trick, applyAll, Effect as Eff, Op, Phase, Stat, Unit, type EffectData } from '../effects';
import { PIZZAS, PIZZA_BY_ID } from '../content/pizzaData';
import { setPerkWave } from '../data/perkWave';
import { buildView, topSrc, type BuildView, type Src, type TablePizza } from '../game/buildStats';
import { ACT_COUNT, BOSS_CREW, BOSS_MINION, MINI_ESCORT, JOURNEY_WAVES, actLabel, actName, actOf, actStartWave, waveInJourney } from '../data/stages';
import { Rarity, UpgradeKind, kindOf, procOf, type Stats } from '../data/upgrades';
import { ADDS_PIZZA, UPGRADES, UPGRADE_BY_ID } from '../content/toppingData';
import { hasChainLightning } from '../game/cardText';
import type { Arena } from '../game/arena';
import { evictFootArt, footPortraitURL, pizzaPortraitURL, setArtWarmBusy, textureURL, texturesInUse, warmFootArt } from '../game/assets';
import { BackdropView } from '../game/BackdropView';
import { packedReady, prepareLive, preparePacked, releaseLive } from '../game/liveBackdrop';
import { backdropPack, dropBackdropsExcept, prefetchPack } from '../game/packs';
import { BossDirector } from '../game/bosses';
import { PHASE_CARDS_OFF, phaseCardFor, phaseCardsOn, phaseSeenKey } from '../game/phaseCards';
import { eventName, startEvent, type EventId } from '../game/events';
import { Foot } from '../game/Foot';
import { Fx } from '../game/Fx';
import { Pizza, pizzaHooks } from '../game/Pizza';
import { footPic, footPics, pizzaPic } from '../game/view/pictures';
import { ALIVE_SFX, aliveHooks } from '../game/pizzaAlive';
import { Projectiles } from '../game/projectiles';
import { endlessPlus, LOCATION_AMBIENCE, LOCATION_MUSIC, milestoneProgress, backdropFor, bossMusic, isBossWave, isMiniWave, locationFor, loopOf, waveInStage, planWave, footPool, type WavePlan, bossFor, miniFor } from '../game/Run';
import type { RunSnapshot } from '../game/snapshot';
import { audio, bossSfx, heroSfx } from '../systems/audio';
import { setRunSmack } from '../game/smacks';
import { pad } from '../systems/gamepad';
import { nextLockedPizza, onSettingsChange, persist, save, updateSettings } from '../systems/save';
import { backdropsAnimated, peelsAnimated } from '../systems/graphics';
import type { RunSummary } from '../ui/shopTypes';
import { ui, fmtTime } from '../ui/ui';
import { PEELS, PEEL_BY_ID, abilityPeel, applyPeelLook, hasPeel, lookPeel, checkPeelAchievements, grantShinyFoot, peelCanvas, peelFootId, peelThumbURL, placePeelReady, peelTrail, rollEventDrop, titleCase, type PeelDef } from '../game/peels';
import { WAVES_PER_STAGE } from '../data/stages';
import { passiveBoost, setSlamMode } from '../game/slamMode';
import { setRunHeat } from '../game/heatRules';
import { evictShieldArt, shieldDefOf } from '../game/guardShield';
import { abilityFor, abilityKindLabel, partOf, usesMeter, type Ability } from '../game/abilities';
import { markFoot, pickEnh } from '../effects/status';
import type { ActionData } from '../effects/actions';
import type { FootTargetData } from '../effects/targets';
import { styleFor, type LookData } from '../effects/looks';
import { levelEffect } from '../effects/procLevel';
import { randomLineup } from './MenuScene';
import { ToppingKit } from '../core/toppingKit';
import { ToppingView } from '../game/toppingView';
import { loadKitState } from '../game/kitState';
import { dealCards, shopCardTotal, usualCards } from '../game/shopDeals';
import { pickWindow, rouletteWindow, slotsPrizeWindow } from '../ui/pickWindows';
import { abilityKey } from '../game/abilities';
import { legendGate, legendHeat } from '../game/legendary';
import { legendReveal } from '../ui/legendDeal';
import { PizzaPerkKit } from '../core/perkKit';
import { perkTextOf } from '../core/pizzaBorrow';
import { PERK_SFX, PerkView } from '../game/perkView';
import { LegendKit } from '../game/pizzaLegends';
import { contentFx } from '../game/contentFx';
import { evictLive, setLiveWarmBusy, styleLive, warmLive } from '../game/liveKit';
import { evictZombieArt } from '../game/zombieArt';
import { ZombieOutbreak } from '../core/outbreak';
import { OUTBREAK_SFX, OutbreakView } from '../game/outbreakView';
import { ECHO_IDS } from '../game/bosses/act2b';
import { agents as solepropAgents } from '../game/bosses/act10';
import '../content/styleLive';
import { playLook, type LookFx } from '../art/animatedLooks';
import { HeroDirector } from '../core/heroMoves';
import { HeroKitView, HeroMovesView } from '../game/heroView';
import { GodMovesView } from '../game/godView';
import { AbilityFx, type HitRec } from '../game/abilityFx';
import { PeelFx, PeelFxBus } from '../game/peelFxEvents';
import { PeelFlag, PeelCustom, peelParts, peelStatEffects, procEffects, type PeelCustomId, type PeelFlagId } from '../game/peelEffects';
import { PeelBus, PeelGroup, type PeelBusHost, type PeelSource } from '../game/peelBus';
import { ChargeFrom, GameEvent } from '../effects';
import type { AnyEvent } from '../effects/events';
import { Rule } from '../effects/rule';
import { hasRule, ruleOf, tableRule } from '../game/perkRules';
import type { HeroHost, HeroLooks } from '../core/heroKit';
import { HeroTracker, bestGoal, type RunView } from '../game/heroGoals';
import { maybeSignal, sightingChance, sightingDue } from '../game/sightings';
import { addCanvas } from '../game/assets';
import { heroFootDmg, heroFootStomp, heroFootTick } from '../game/heroFeet';
// ——— Act 10 · Finale: the buyout (src/game/finale.ts; its layers run from src/game/acts/act10.ts) and the ending (src/game/ending.ts) ———
import { finaleState } from '../game/finale';
import { finaleCast, playEnding } from '../game/ending';
// ——— Nemesis stages: a hero peel swaps a stage for its nemesis (src/game/nemesis.ts) ———
import { nemesisOf, setNemesisPeel } from '../game/nemesis';
import { HitboxOverlay, describeNear, record, smackLog } from '../game/smackLog';
import { cpick, crand } from '../systems/cosmeticRandom';
import { Route } from '../data/pizzaNames';

/** In `save.seenIntros`: the momentum tip has been shown (once per save). */
const MOMENTUM_TIP = 'tip:momentum';
/** The STATS tab's key for a topping proc's damage (a throwing peel's passive throw counts as the peel's ability). */
const procTag = (id: string): string => (id === 'peel:also' ? 'ability' : `proc:${id}`);
/** A peel ability's hit is elemental when it's fiery, frosty or zapping (insulated feet take none of it). */
const elementOf = (vfx: Ability['vfx']): DamageOpts['element'] => (vfx === 'fire' || vfx === 'frost' || vfx === 'zap' ? vfx : undefined);

export interface GameStart {
  lineup?: string[];
  heat?: HeatId;
  /** Dev only: start at wave 31 with a starter kit (the old Act 2 start; the new-run screen no longer offers it). */
  act2?: boolean;
  /** Dev only: start in the shop before `wave` with a starter kit sized for that wave (5 pizzas, toppings, tips). */
  kit?: boolean;
  /** Keep going past the journey's end (endless) instead of ending the run there. */
  endless?: boolean;
  /** Endless+: from wave 101 every place, boss and foot is shuffled (unlocked by beating wave 100). */
  endlessPlus?: boolean;
  /** Resume a saved run (or a dev scenario) in its shop. */
  snapshot?: RunSnapshot;
  /** Dev: jump straight to a boss or mini-boss, optionally at a health fraction. */
  boss?: { id: string; hp?: number };
  /** Dev: begin at this wave with this many tips. */
  wave?: number;
  tips?: number;
}

const FRESH_START = [10, 8, 6, 9, 7];

/** Feet a boss or mini-boss brings on from outside the wave's pool: the ones its fight is known to call up (the
 * Phantom King's echoes, the Sole Proprietor's collection agents), its crew or escort (BOSS_CREW, MINI_ESCORT) and
 * any seen this session. */
function bossSummons(boss: string): string[] {
  const known = boss === 'phantomking' ? ECHO_IDS : boss === 'soleprop' ? solepropAgents() : [];
  return [...known, ...(BOSS_CREW[boss] ?? []), ...(MINI_ESCORT[boss] ?? []), ...(SUMMONED.get(boss) ?? [])];
}

/** The world's fixed step: 60 a second (docs/core-split-plan.md, stage 2). */
const STEP_SEC = 1 / 60;
/** (a frame of exactly one step's time is one step, whatever its last bits) */
const STEP_EPS = 1e-7;

export class GameScene extends Phaser.Scene implements Arena {
  fx!: Fx;
  private backdrop!: BackdropView;
  private pizzaLayer!: Phaser.GameObjects.Container;
  underLayer!: Phaser.GameObjects.Container;
  overFeetLayer!: Phaser.GameObjects.Container;
  private shadowLayer!: Phaser.GameObjects.Container;
  private feetLayer!: Phaser.GameObjects.Container;
  fxLayer!: Phaser.GameObjects.Container;
  private cursorLayer!: Phaser.GameObjects.Container;
  private peel!: Phaser.GameObjects.Image;
  /** The equipped peel's trail colour (null: the Classic Peel has none) and whether it sparkles. */
  private peelTrailColor: number | null = null;
  /** The worn look's live effect (Zeus's lightning), if it has one (src/art/animatedLooks.ts). */
  private lookFx: LookFx | null = null;
  /** The peel whose look the cursor peel wears (its animation follows the graphics setting). */
  private lookId = 'classic';
  private peelShiny = false;
  /** Set on the victory screen at the journey's end, so the clock stops (endless picks it up again). */
  private timerStopped = false;
  /** Proc toppings owned this run (scaled by level), the peel's passive part last; their timers are on the peel bus. */
  /** The toppings' procs (at their levels) and the peel's passive part, as the peel's bus runs them. */
  private procs: { id: string; effects: EffectData[]; look: LookData }[] = [];
  /** The ability the peel bus was last set up for (every run's set-up sets it afresh: syncPeelBus(true)). */
  private peelBusFor: Ability | null | undefined = undefined;
  /** Thrown props (peel abilities and topping procs). */
  private throws!: Projectiles;
  /** What the abilities and procs did, for their visuals to play (src/game/peelFxEvents.ts): a fresh one with each
   *  run's AbilityFx (the scene is reused, its old listeners must go with the old run). */
  private peelFx!: PeelFxBus;
  /** The meter abilities' own visuals (src/game/abilityFx.ts). */
  private abilityFx!: AbilityFx;
  /** While a meter ability's effects run: the feet they reach (for its visual). */
  private abilityHits: Map<Foot, HitRec> | null = null;
  private lastPeelPos = { x: 0, y: 0 };
  private cutters: Phaser.GameObjects.Image[] = [];
  private cutterAngle = 0;
  private cutterCd = new WeakMap<Foot, number>();
  private garlicAuras: Phaser.GameObjects.Image[] = [];
  private grade!: Phaser.GameObjects.Rectangle;
  private director!: BossDirector;
  /** When each target was last live (sweepClickables drops ones dead for a long while). */
  private clickSeen = new WeakMap<Clickable, number>();
  private sweepT = 0;
  /** Drop targets that haven't been live for 60 s (a target can be dormant for a while and come back). */
  private sweepClickables(dt: number): void {
    this.sweepT += dt;
    if (this.sweepT < 2) return;
    this.sweepT = 0;
    this.core.clickables = this.core.clickables.filter((c) => {
      if (c.alive()) {
        this.clickSeen.set(c, this.nowT); // real-time: sweeping long-dead targets is housekeeping, not play
        return true;
      }
      return this.nowT - (this.clickSeen.get(c) ?? this.nowT) < 60; // real-time: sweeping long-dead targets is housekeeping, not play
    });
  }
  /** Dev: the hitbox overlay (src/game/smackLog.ts). */
  private hitboxes: HitboxOverlay | null = null;

  private start: GameStart = {};
  private oliveT = 0;
  private garlicT = 0;
  private tweensBound = false;
  /** Normal tween speed (the dev bot's time warp raises it). */
  tweenBase = 1;
  /** Save & Menu is on its way out of the run. */
  private leaving = false;
  private pointer = { x: W / 2, y: H / 2, touch: false, lastMove: 0 };
  /** Where the peel actually is: trails the pointer while slowed, offset by magnets. */
  private peelPos = { x: W / 2, y: H / 2 };
  private peelStunT = 0;
  private peelSlowT = 0;
  private lastSlam = -99;
  private displayCoins = 0;
  private nowT = 0;
  /** The frame's real time not yet stepped (under one fixed step). */
  private stepAcc = 0;
  /** Draw the feet between their last two steps (the sim turns it off: its pictures stay where the state is). */
  lerpFeet = true;
  private slamHinted = false;
  /** The shop's screen while it's up (its state is the core's: Shop.cur). */
  private shopEl: HTMLElement | null = null;
  private keyHandler = (e: KeyboardEvent) => this.onKey(e);
  private visHandler = () => {
    if (document.hidden && this.core.waveActive && !this.core.paused && !this.core.over && !this.core.inUpgrade) this.togglePause(true);
  };

  /** The game's core (src/core/game.ts): the run, the table, the field and the wave, and their rules. */
  readonly core: Game<Foot, Pizza>;

  constructor() {
    super('Game');
    this.core = new Game<Foot, Pizza>(this.gameHost(), this.gameLook());
  }

  // ——— Arena (used by boss brains and wave events) ———
  get sc(): Phaser.Scene {
    return this;
  }
  now(): number {
    return this.core.clock.now;
  }
  allFeet(): Foot[] {
    return this.core.feet;
  }
  allPizzas(): Pizza[] {
    return this.core.pizzas;
  }
  alivePizzas(): Pizza[] {
    return this.core.alivePizzas();
  }
  peelPoint(): { x: number; y: number } {
    return this.peelPos;
  }
  spawnExtraBoss(id: string, x: number, y: number, hpFrac: number): Foot | null {
    return this.core.waves.spawnExtraBoss(id, x, y, hpFrac);
  }
  spawn(id: string, target?: Pizza | null, x?: number, o?: { offBoss?: boolean; free?: boolean }): Foot | null {
    return this.core.waves.spawn(id, target, x, o);
  }
  hitPizza(p: Pizza, slices: number, label: string, color = '#ff8a6a', o: { shield?: boolean } = {}): void {
    this.core.combat.hitPizza(p, slices, label, color, o);
  }
  stunPeel(sec: number, label: string): void {
    if (this.core.kit.peelGuard()) {
      this.fx.quip(this.peelPos.x, this.peelPos.y - 80, 'OVEN MITTS!', '#ffd23f', 30);
      return;
    }
    // Superpeel's Man of Steel
    if (this.core.heroes.peelImmune()) {
      this.fx.quip(this.peelPos.x, this.peelPos.y - 80, 'MAN OF STEEL', '#7fb0ff', 30);
      return;
    }
    this.core.heroT.stunned = true;
    this.core.tracker.emit('peelStunned', {});
    this.peelStunT = Math.max(this.peelStunT, sec);
    this.fx.quip(this.peelPos.x, this.peelPos.y - 80, label, '#ffd23f', 34);
    this.peel.setTint(0x9a9a9a);
    this.rumble(0.5, 200);
  }
  slowPeel(sec: number): void {
    if (this.core.kit.peelGuard() || this.core.heroes.peelImmune()) return;
    this.peelSlowT = Math.max(this.peelSlowT, sec);
  }
  peelGuarded(): boolean {
    return this.core.kit.peelGuard();
  }
  addClickable(c: Clickable): void {
    this.core.clickables.push(c);
    this.clickSeen.set(c, this.nowT); // real-time: sweeping long-dead targets is housekeeping, not play
  }
  banner(big: string, small: string, kind: 'boss' | 'loc' | 'clear' | 'phase' = 'boss', desc?: string): void {
    // phase banners explain the move, so they stay up long enough to read (longer on Mild)
    const ms = desc ? (this.core.run.heat === 'mild' ? 4800 : 3800) : undefined;
    ui.hud.banner(big, small, kind, desc, ms);
  }
  bossMove(f: Foot, name: string, info: string): void {
    if (f !== this.core.bossFoot && f !== this.core.miniFoot) return;
    ui.hud.setBossMove(name, info);
  }
  dramatic(sec: number): void {
    if (save.settings.reducedMotion) return;
    this.core.slowMo = Math.max(this.core.slowMo, sec);
  }
  quip(x: number, y: number, msg: string, color = '#ffffff', size = 40): void {
    this.fx.quip(x, y, msg, color, size);
  }
  sfx(key: string, opts?: { volume?: number; rate?: number; throttle?: number }): void {
    // Save & Menu tidies the bosses away: their death sounds stay quiet
    if (this.leaving) return;
    audio.sfx(key, opts);
  }
  shake(ms: number, intensity: number): void {
    // (the scenery reacts to the big moments whatever the shake setting)
    if (intensity >= 0.008) this.backdrop.impact(W / 2, 760, Math.min(1, intensity * 70));
    if (!save.settings.screenShake || save.settings.reducedMotion) return;
    this.cameras.main.shake(ms, intensity);
  }
  /** A soft full-screen flash (at most 45% opaque) that fades out, instead of the camera's full-white flash. */
  flash(ms: number, r: number, g: number, b: number): void {
    if (!save.settings.flashes || save.settings.reducedMotion) return;
    const o = this.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.GetColor(r, g, b)).setAlpha(0.45).setDepth(1000);
    this.tweens.add({ targets: o, alpha: 0, duration: Math.max(200, ms * 1.4), ease: 'Quad.Out', onComplete: () => o.destroy() });
  }
  rumble(strength: number, ms: number): void {
    pad.rumble(strength, ms);
  }
  hurry(mult: number, sec: number): void {
    this.core.hurry(mult, sec);
  }
  inWave(): boolean {
    return this.core.inWave();
  }

  hurrying(): boolean {
    return this.core.hurryT > 0;
  }
  cancelHurry(): void {
    this.core.hurryT = 0;
  }
  slammedAt(): number {
    return this.lastSlam;
  }
  order(p: Pizza, n: number): void {
    this.core.lanes.order(p, n);
  }
  possess(p: Pizza | null): void {
    if (!this.sys.isActive() && !this.sys.isPaused()) return;
    const old = this.core.possessedPizza;
    // (set first: the pizza let go is no longer haunted when it's redrawn)
    this.core.possessedPizza = p;
    if (old) {
      old.flags.possessed = false;
      old.redraw();
    }
    if (p) {
      p.flags.possessed = true;
      this.fx.quip(p.x, p.surfaceY - 170, `${p.type.name.toUpperCase()} IS POSSESSED`, '#c9a8ff', 38);
      p.hurt();
      // (its perk struck through: every perk it has is off while the Ghost is in it)
      p.redraw();
    }
    this.recompute();
  }
  layoutPizzas(animate = true): void {
    this.core.shop.layoutPizzas(animate);
  }
  possessed(): Pizza | null {
    return this.core.possessedPizza;
  }
  bossPhases(): number {
    return this.core.run.heatDef.bossPhases + (this.core.plan && this.core.plan.loop > 0 ? 1 : 0);
  }
  heatCount(): number {
    return this.core.run.heatDef.count;
  }
  heat(): HeatId {
    return this.core.run.heat;
  }
  lockLane(p: Pizza, on: boolean): void {
    this.core.lanes.lockLane(p, on);
  }
  retreat(on: boolean): void {
    this.core.lanes.retreat(on);
  }
  isRetreating(): boolean {
    return this.core.retreating;
  }
  heroWallUp(): boolean {
    return Number(this.core.heroes.k.wv.lineUntil ?? 0) > this.now();
  }
  setMinions(ids: string[] | null): void {
    this.core.minionPool = ids && ids.length ? ids : null;
  }
  pauseSpawns(on: boolean): void {
    this.core.spawnsPaused = on;
  }
  freezePerk(p: Pizza, sec: number): void {
    if (p.dead) return;
    const was = p.perkFrozen;
    p.freezePerk(sec);
    if (!was) {
      this.fx.quip(p.x, p.surfaceY - 120, 'PERK FROZEN!', '#a8dcff', 36);
      this.recompute();
    }
  }
  damageFoot(f: Foot, amount: number, label?: string): void {
    this.core.combat.damageFoot(f, amount, label);
  }

  // ——— The core's host and look (src/core/game.ts) ———
  /** What the core reaches that isn't in it yet: the bosses, the projectiles, the events' flyers, the content's hooks
   *  and the scene's own flow (later slices of stage 5 move them). */
  private gameHost(): GameHost<Foot, Pizza> {
    return {
      director: {
        attach: (f) => this.director.attach(f),
        afterDamage: (f, intro) => this.director.afterDamage(f, intro),
        phaseCount: (f) => this.director.phaseCount(f),
        moveOf: (f) => this.director.moveOf(f),
        onSmacked: (f, x, y, dmg) => this.director.onSmacked(f, x, y, dmg),
        brainOf: (f) => this.director.brainOf(f),
        pierces: (f) => this.director.pierces(f),
        onStomp: (f, p) => this.director.onStomp(f, p),
      },
      content: {
        parry: (f) => contentFx.parry(this, f),
        hit: (f, x, y, dealt, crit, source) => contentFx.hit(this, f, x, y, dealt, crit, source),
        spare: (f, source) => contentFx.spare(this, f, source),
        kill: (f) => contentFx.kill(this, f),
        steal: (f, n) => contentFx.steal(this, f, n),
        scorch: (f) => contentFx.scorch(this, f),
      },
      heroFootDmg: (f, smack) => heroFootDmg(f, smack),
      heroFootStomp: (f, p) => heroFootStomp(this, f, p),
      blindMiss: (f) => this.throws.blindMiss(f),
      stunPeel: (sec, label) => this.stunPeel(sec, label),
      slowPeel: (sec) => this.slowPeel(sec),
      possess: (p) => this.possess(p),
      rollDrop: (ev, x, y) => this.rollDrop(ev, x, y),
      gameOver: () => this.gameOver(),
      logSmack: (x, y, blocked, result) => this.logSmack(x, y, blocked, result),
      peelAchievements: () => this.peelToasts(checkPeelAchievements()),
      shinyPeel: (id) => {
        const g = grantShinyFoot(id);
        if (g) this.peelToasts([g]);
      },
      realNow: () => this.nowT, // real-time: the hero goals time the player, like the run timer
      makeFoot: (type, x, opts) => new Foot(this, this.feetLayer, this.shadowLayer, type, x, opts),
      shown: (f) => f.root.visible,
      footTick: (f, dt) => this.footTick(f, dt),
      recompute: () => this.recompute(),
      wave: (n) => contentFx.wave(this, n),
      sightingChance: (st) => sightingChance(st),
      sightingDue: (st, since) => sightingDue(st, since),
      signal: (n) => maybeSignal(this, backdropFor(n), () => this.peelToasts(checkPeelAchievements())),
      startWaveEvent: (id) => this.startWaveEvent(id),
      newFootCard: (type) => {
        const wait = ui.hud.newFoot(footPortraitURL(type.id), type, type.mini ? 'NEW MINI-BOSS' : 'NEW FOOT');
        // the slow-down lands when the card appears (it waits for any centre banner first)
        if (save.settings.slowNewCards && !save.settings.reducedMotion && (this.core.run.heat === 'mild' || this.core.run.heat === 'regular')) {
          window.setTimeout(() => {
            if (this.sys.isActive() && !this.core.over) this.core.slowMo = Math.max(this.core.slowMo, 0.6);
          }, wait);
        }
      },
      introCard: (id, after) => this.introCard(id, after),
      phaseCard: (f, after) => this.phaseCard(f, after),
      phaseBanner: (f, name, info) => this.phaseBanner(f, name, info),
      peelAchievementsSoon: () => this.time.delayedCall(1200, () => this.peelToasts(checkPeelAchievements())),
      placePeelNear: (where) => {
        if (!hasPeel(`place:${where}`) && (save.stageWaves[where] ?? 0) >= 6) void placePeelReady(`place:${where}`);
      },
      evictArt: (n) => this.evictArt(n),
      warmFeet: (n, plan) => this.warmFeet(n, plan),
      clearThrows: () => this.throws.clear(),
      victory: () => this.victory(),
      actComplete: (n) => this.actComplete(n),
      makePizza: (type, x, y, scale, slices) => new Pizza(this, this.pizzaLayer, type, x, y, scale, slices),
      takeBuyout: () => {
        const b = finaleState.buyout;
        finaleState.buyout = false;
        return b;
      },
      // (its one caller is Pizza Slots' reels stopping: the prize was paid as the pull was made)
      realTimer: (ms, fn) => void window.setTimeout(/* visual-only: the slot reels' reveal on the shop's screen */ fn, ms),
      stageReady: (bd, retry) => {
        if (bd === this.core.backdrop || this.packGaveUp === bd || packedReady(this, bd)) return true;
        if (this.packWait) return false;
        const el = this.shopEl!;
        const note = document.createElement('div');
        note.className = 'pack-wait';
        note.textContent = 'Loading the next stage…';
        note.style.cssText = 'position:absolute;left:50%;bottom:14px;transform:translateX(-50%);padding:6px 14px;border-radius:10px;background:#1d1422e6;color:#ffe9c7;font:600 15px Fredoka,system-ui,sans-serif;z-index:5;pointer-events:none';
        el.appendChild(note);
        this.packWait = true;
        void preparePacked(this, bd, 15000).then(() => {
          this.packWait = false;
          // (still not in after the wait: it's painted)
          this.packGaveUp = bd;
          note.remove();
          if (this.shopEl === el) retry();
        });
        return false;
      },
      rouletteOptions: (n) => this.rouletteOptions(n),
      swapPeel: (id) => this.swapPeel(id),
      saveRun: () => this.saveRun(),
    };
  }

  /** What the core tells the view: each moment drawn as the scene drew it, in the same order. */
  private gameLook(): GameLook<Foot, Pizza> {
    return {
      // (the effects layer is made with each run: looked up as it's used)
      fx: {
        quip: (x, y, msg, color, size, angle) => this.fx.quip(x, y, msg, color, size, angle),
        ring: (x, y, color, size, squash) => this.fx.ring(x, y, color, size, squash),
        puff: (x, y, n) => this.fx.puff(x, y, n),
        impact: (x, y, crit) => this.fx.impact(x, y, crit),
        number: (x, y, value, kind) => this.fx.number(x, y, value, kind),
        party: (x, y, n) => this.fx.party(x, y, n),
        explosion: (x, y, r) => this.fx.explosion(x, y, r),
        splat: (x, y, big) => this.fx.splat(x, y, big),
        glint: (x, y, n) => this.fx.glint(x, y, n),
        healBurst: (x, y) => this.fx.healBurst(x, y),
        lightning: (x0, y0, x1, y1) => this.fx.lightning(x0, y0, x1, y1),
        slice: (key, x, y, scale) => this.fx.slice(key, x, y, scale),
      },
      quip: (x, y, msg, color, size, angle) => this.fx.quip(x, y, msg, color, size, angle),
      sfx: (key, opts) => audio.sfx(key, opts),
      banner: (big, small, kind, desc) => this.banner(big, small, kind, desc),
      shake: (ms, k) => this.shake(ms, k),
      flash: (ms, r, g, b) => this.flash(ms, r, g, b),
      rumble: (k, ms) => this.rumble(k, ms),
      toast: (img, title, body) => ui.hud.toast(img, title, body),
      bossBar: (f) => (f ? ui.hud.setBoss(f.type.name, f.hp / f.maxHp, this.director.phaseCount(f), f.phase) : ui.hud.setBoss(null)),
      bossBar2: (f) => (f ? ui.hud.setBoss2(f.type.name, f.hp / f.maxHp, this.director.phaseCount(f), f.phase) : ui.hud.setBoss2(null)),
      bossMove: (name, info) => ui.hud.setBossMove(name, info),
      redraw: (p) => p.redraw(),
      perkLine: (p) => p.refreshPerkLine(),
      perkFired: (p, o) => p.perkFired(o),
      hurt: (p) => p.hurt(),
      tint: (f, c) => f.tint(c),
      shiny: (f) => {
        f.makeShiny();
        this.time.delayedCall(250, () => {
          if (!f.alive) return;
          this.fx.quip(f.x, Math.max(140, f.cy - 120), 'SHINY!', '#fff6c0', 46);
          this.fx.glint(f.cx, f.cy, 12);
          audio.sfx('sfx_levelup', { volume: 0.45, rate: 1.4 });
        });
      },
      trait: (f, trait) => this.onTrait(f, trait),
      escaped: (f) => {
        this.fx.quip(f.x, 260, 'IT GOT AWAY!', '#ffd23f', 46);
        audio.sfx('sfx_whoosh');
      },
      location: (n, bd, loc, was, wasLoc, immediate) => {
        // every stage's live layer follows the wave within the stage (its weather and light change across it)
        if (bd === was) this.backdrop.setWave(waveInStage(n));
        if (bd !== was) {
          const fade = was && !immediate ? 1600 : 0;
          this.backdrop.show(bd, fade, waveInStage(n));
          // pre-built frames decoded for any other backdrop (one that never showed, or parts its painters never asked
          // for) are let go: the next one is decoded again in the shop before it
          dropBackdropsExcept([bd]);
          this.tintGrade(BACKDROPS[bd].light, fade);
        }
        if (!isBossWave(n) && wasLoc !== loc) {
          // the stage left behind: free its live textures once it has faded out (the trattoria stays for the menu)
          if (wasLoc && wasLoc !== 'trattoria') this.time.delayedCall(2600, () => releaseLive(this, wasLoc));
          audio.music(this, LOCATION_MUSIC[loc], immediate ? 600 : 1800);
          audio.ambience(this, LOCATION_AMBIENCE[loc], immediate ? 800 : 2400);
        }
        ui.hud.setWave(n, BACKDROPS[bd].name);
      },
      bossIncoming: (id, band) => {
        audio.music(this, bossMusic(id as ArenaId), 1500);
        audio.sfx('sfx_warning');
        this.flash(400, 255, 40, 20);
        this.shake(600, 0.006);
        if (band) this.banner('BOSS INCOMING!', FOOT_BY_ID[id]?.name ?? 'BOSS', 'boss', 'His Persian war band marches in ahead of him · take out the Satrap first');
        else ui.hud.banner('BOSS INCOMING!', FOOT_BY_ID[id]?.name ?? 'BOSS', 'boss');
      },
      newPlace: (n, loc, act) => {
        if (act) ui.hud.banner(actName(actOf(n)).toUpperCase(), `Act ${actOf(n)} · ${BACKDROPS[loc].name}`, 'loc');
        else ui.hud.banner(BACKDROPS[loc].name, 'NEW LOCATION', 'loc');
        audio.sfx('sfx_levelup', { volume: 0.6 });
      },
      waveBanner: (n, sub) => ui.hud.banner(`WAVE ${n}`, sub),
      tutorialHint: () => this.time.delayedCall(1200, () => this.core.tutorial && ui.hud.tutorial(true)),
      preload: (n) => this.preloadNext(n),
      bossArrived: (f) => {
        this.shake(900, 0.01);
        this.rumble(1, 400);
        audio.sfx('sfx_stomp');
        ui.hud.setBoss(f.type.name, f.hp / f.maxHp, this.director.phaseCount(f), f.phase);
      },
      miniArrived: (f) => {
        audio.sfx('sfx_miniboss');
        audio.duck(0.75);
        this.time.delayedCall(1500, () => !this.core.paused && audio.duck(1));
        ui.hud.setBoss(f.type.name, 1, this.director.phaseCount(f));
      },
      warBand: (boss) => {
        // (in a boss wave the BOSS INCOMING banner has already called it out)
        if (!boss) this.banner('PERSIAN WAR BAND!', 'A Satrap leads the march: take it out first', 'loc');
        audio.sfx('sfx_warhorn', { volume: 0.7 });
      },
      goldenFoot: (p) => {
        audio.sfx('sfx_combo', { rate: 1.3 });
        this.fx.quip(p.x, 220, 'GOLDEN FOOT!', '#ffd23f', 50);
      },
      tips: (n, x, y) => {
        const flights = Math.min(n, 8);
        this.fx.coinFlight(x, y, flights, ui.hud.coinTarget(), () => {
          this.displayCoins = Math.min(this.core.run.coins, this.displayCoins + n / flights);
          audio.sfx('sfx_coin', { throttle: 40, jitter: 0.15 });
        });
        this.fx.number(x, y - 40, n, 'coin');
      },
      healed: (p, n) => {
        this.fx.healBurst(p.x, p.surfaceY - 20);
        this.fx.number(p.x, p.surfaceY - 60, n, 'heal');
        audio.sfx('sfx_heal', { throttle: 80 });
      },
      waveCleared: (boss, perfect, bonus, note) => {
        audio.sfx('sfx_levelup');
        ui.hud.banner(boss ? 'BOSS DEFEATED!' : perfect ? 'PERFECT!' : 'WAVE CLEAR!', `+${bonus} tips${note}`, 'clear');
        const target = ui.hud.coinTarget();
        this.fx.coinFlight(W / 2, 420, Math.min(12, bonus), target, () => {
          this.displayCoins = Math.min(this.core.run.coins, this.displayCoins + bonus / Math.min(12, bonus));
          audio.sfx('sfx_coin', { throttle: 30 });
        });
      },
      tutorialDone: () => ui.hud.tutorial(false),
      stale: (p) => {
        audio.sfx('sfx_stale');
        ui.hud.toast(pizzaPortraitURL(p.type.id), 'PIZZA WENT STALE', `${p.type.name}’s perk is off until you reheat it in the shop.`);
      },
      footFlash: (f, color, ms) => f.flash(color, ms),
      clearTint: (f) => f.clearTint(),
      blush: (f, px, py) => this.fx.blush(f.root, (px - f.x) / f.root.scaleX, (py - f.y) / f.root.scaleY),
      guardBlocked: (f) => {
        // (a silver tray rings and sparks on its own: a flash of the whole foot would wipe out the silver)
        if (shieldDefOf(f.type)?.material !== 'silver') f.flash(0x9ad8ff, 80);
      },
      slap: (k) => audio.slap(k),
      critSmack: () => audio.critSmack(),
      portrait: (kind, id) => (kind === 'pizza' ? pizzaPortraitURL(id) : footPortraitURL(id)),
      tableImpact: (x, y, k) => this.backdrop.impact(x, y, k),
      killTips: (f, coins, boss) => {
        const flights = Math.min(coins, boss ? 12 : 6);
        this.fx.coinFlight(f.cx, f.cy, flights, ui.hud.coinTarget(), () => {
          this.displayCoins = Math.min(this.core.run.coins, this.displayCoins + coins / flights);
          audio.sfx('sfx_coin', { throttle: 40, jitter: 0.15 });
        });
      },
      killCallout: (f, boss, mini) => {
        if (f.type.id === 'golden' || f.type.id === 'crusty') {
          this.fx.quip(f.x, f.cy - 120, 'JACKPOT!', '#ffd23f', 64);
          this.fx.party(f.cx, f.cy, 80);
          audio.sfx('sfx_levelup', { volume: 0.7 });
        } else if (crand() < (boss || mini ? 1 : 0.45)) {
          this.fx.quip(f.x + (crand() - 0.5) * 60, f.cy - 110, cpick(OUCH), '#ffffff', boss ? 80 : 46);
          audio.sfx('sfx_ouch', { throttle: 250, rate: f.type.scale < 0.8 ? 1.5 : f.type.scale > 1.5 ? 0.7 : 1, jitter: 0.12 });
        }
      },
      tipsTaken: () => (this.displayCoins = Math.min(this.displayCoins, this.core.run.coins)),
      soggy: (p) => {
        for (let i = 0; i < 4; i++) this.fx.sweatDrop(p.x + (crand() - 0.5) * 120, p.surfaceY - 20);
      },
      scorched: (p) => {
        for (let i = 0; i < 6; i++) this.fx.burn(p.x + (crand() - 0.5) * 140, p.surfaceY);
        this.fx.quip(p.x, p.surfaceY - 150, 'SCORCHED!', '#ff8a3d', 40);
      },
      pizzaArrives: (p) => {
        p.root.setScale(0).setY(PIZZA_Y - 200);
        this.tweens.add({ targets: p.root, scale: 1, y: PIZZA_Y, duration: 700, ease: 'Bounce.Out' });
      },
      layout: (p, animate) => p.v.layout(p.x, animate),
      prepareStage: (bd) => this.time.delayedCall(500, () => this.core.inUpgrade && void preparePacked(this, bd).then(() => this.core.inUpgrade && prepareLive(this, bd))),
      shopEntered: () => {
        ui.setPlaying(false);
        audio.duck(0.55);
        this.displayCoins = this.core.run.coins;
      },
      shopOpened: (state) => {
        const shop = this.core.shop;
        // (each command looked up as it's sent: the balance sim's bot wraps them)
        this.shopEl = ui.shop(state, {
          buy: (id) => shop.buy(id),
          reroll: () => shop.reroll(),
          heal: () => shop.heal(),
          slots: (pay) => shop.slots(pay),
          slotsTake: (c) => shop.slotsTake(c),
          rebake: (i) => shop.rebake(i),
          reheat: (i) => shop.reheat(i),
          healPizza: (i) => shop.healPizza(i),
          movePizza: (from, to) => shop.movePizza(from, to),
          reorder: (on) => shop.reorder(on),
          toppings: () => this.shopToppings(),
          buyPizza: (id) => shop.buyPizza(id),
          golden: (id) => shop.golden(id),
          next: () => shop.next(),
          pause: () => this.togglePause(),
        });
      },
      shopChanged: (state) => {
        ui.updateShop(this.shopEl!, state);
        ui.hud.setCoins(this.core.run.coins);
        ui.hud.setOwned(this.core.run.owned);
      },
      shopClosed: () => {
        ui.close(this.shopEl!);
        this.shopEl = null;
      },
      shopLeft: () => {
        ui.setPlaying(true);
        audio.duck(1);
      },
      nudgeCounter: () => ui.nudgeCounter(this.shopEl!),
      pickWindow: (o) => void pickWindow(o),
      rouletteWindow: (o) => void rouletteWindow(o),
      slotsPrizeWindow: (o) => void slotsPrizeWindow(o),
      swapPicker: (o) => void ui.swapPicker(o),
      enhancePicker: (o) => void ui.enhancePicker(o),
      pizzaBought: (id, rarity) => ui.pizzaBought(id, rarity),
      pizzaUnlocked: (id, name) => this.time.delayedCall(900, () => ui.hud.toast(pizzaPortraitURL(id), 'NEW PIZZA UNLOCKED', `${name} is on your menu for good`)),
      enhanced: (p) => {
        this.fx.healBurst(p.x, p.surfaceY - 20);
        this.fx.ring(p.x, p.surfaceY - 30, 0xffc93a, 2.4, 0.5);
        this.fx.quip(p.x, p.surfaceY - 160, 'ENHANCED!', '#ffd23f', 46);
        this.tweens.add({ targets: p.root, scale: { from: 1.12, to: 1 }, duration: 520, ease: 'Back.Out' });
        audio.sfx('sfx_levelup', { volume: 0.7 });
      },
      milestone: (name, pizza) => {
        // a Legendary won: its full-screen reveal (between waves: the milestones are checked as a wave clears)
        if (pizza?.rarity === Rarity.Legendary) legendReveal(pizza.id, `MILESTONE: ${name.toUpperCase()}`, 1600);
        if (pizza) ui.hud.toast(pizzaPortraitURL(pizza.id), `MILESTONE: ${name.toUpperCase()}`, `${pizza.name} unlocked for free!`);
        else ui.hud.toast(null, `MILESTONE: ${name.toUpperCase()}`, '+50 Golden Crusts');
        audio.sfx('sfx_levelup', { volume: 0.7 });
      },
    };
  }

  // ——— Lifecycle ———
  init(data: GameStart): void {
    this.start = data ?? {};
    this.core.guardStats = { blocked: 0, broken: 0, rearmed: 0, soaked: 0, deflected: 0, chipSteps: 0, slamSteps: 0, ttk: {}, stomps: {} };
  }

  create(): void {
    this.resetState();
    this.core.clock.clear();
    bindClock(this, this.core.clock);
    // a tween moved onto the game clock is still stopped the way any tween is: killing a target's tweens (a boss
    // cancelling its lunge, a prop smacked mid-flight) stops its clock tweens too, and isTweening sees them
    if (!this.tweensBound) {
      this.tweensBound = true;
      const tw = this.tweens;
      const kill = tw.killTweensOf.bind(tw);
      const busy = tw.isTweening.bind(tw);
      tw.killTweensOf = (t: object | object[]) => {
        this.core.clock.killTweensOf(t);
        // (and what a picture stands for: core/clock.ts aliasTweens)
        const all = Array.isArray(t) ? [...t] : [t];
        for (const o of [...all]) all.push(...tweenAliases(o));
        return kill(all.length === 1 ? all[0] : all);
      };
      tw.isTweening = (t: object) => this.core.clock.isTweening(t) || busy(t);
    }
    // (the scene is reused between runs: a wait for a backdrop from its pack never carries over)
    this.packWait = false;
    this.packGaveUp = null;
    this.core.run.heat = this.start.snapshot?.heat ?? this.start.heat ?? save.heat;
    setRunHeat(this.core.run.heat);
    this.registry.set('traitIcons', save.settings.traitIcons);
    const bg = this.add.container(0, 0);
    const ambient = this.add.container(0, 0);
    this.underLayer = this.add.container(0, 0);
    this.pizzaLayer = this.add.container(0, 0);
    this.shadowLayer = this.add.container(0, 0);
    this.feetLayer = this.add.container(0, 0);
    this.overFeetLayer = this.add.container(0, 0);
    this.fxLayer = this.add.container(0, 0);
    // scene-light colour grade: feet + pizzas pick up each location's lighting
    this.grade = this.add.rectangle(W / 2, H / 2, W, H, 0xffffff).setBlendMode(Phaser.BlendModes.MULTIPLY).setAlpha(0.28);
    this.children.moveBelow(this.grade, this.fxLayer);
    this.add.image(W / 2, H / 2, 'vignette').setDisplaySize(W, H);
    this.cursorLayer = this.add.container(0, 0);
    this.backdrop = new BackdropView(this, bg, ambient);
    this.fx = new Fx(this, this.fxLayer);
    this.throws = new Projectiles(this, this.fxLayer, this.fx, { peel: () => this.peel, peelPos: () => this.peelPos, feet: () => this.core.feet });
    this.director = new BossDirector(this);
    this.core.kit = new ToppingKit(this.kitHost(), new ToppingView({ sc: this, fx: this.fx, fxLayer: this.fxLayer, underLayer: this.underLayer, now: () => this.core.clock.now }));
    // (the core outbreak sees plain state; every foot and pizza it hands back is the scene's, with its picture)
    this.core.outbreak = new ZombieOutbreak(
      {
        feet: () => this.core.feet,
        alivePizzas: () => this.alivePizzas(),
        smack: () => this.core.run.stats.damage,
        damage: (f, x, kx, ky) => {
          const d = Math.hypot(f.cx - kx, f.cy - ky) || 1;
          this.core.combat.dealDamage(footPic(f), x, { source: 'ability', knock: 160 + 200 * Math.min(1, 120 / d), x: f.cx, y: f.cy });
        },
        kill: (f) => this.core.combat.killFoot(footPic(f), 'ability'),
        heal: (p, n) => {
          const was = p.slices;
          this.core.healPizza(pizzaPic(p), n);
          return p.slices - was;
        },
        heatRank: () => heatRank(this.core.run.heat),
        live: () => this.core.waveActive && !this.core.over && !this.core.inUpgrade,
        zombieDown: (f) => {
          save.zombieKills[f.type.id] = (save.zombieKills[f.type.id] ?? 0) + 1;
          this.peelToasts(checkPeelAchievements());
        },
      },
      new OutbreakView({ sc: this, fx: this.fx, fxLayer: this.fxLayer, underLayer: this.underLayer, alivePizzas: () => this.alivePizzas(), shake: (ms, k) => this.shake(ms, k), zombieOn: () => !!this.core.ability?.zombie }),
    );
    this.events.once('shutdown', () => this.core.outbreak.clear());
    // (the core kit sees plain state; every foot and pizza it hands back is the scene's, with its picture; its looks
    // are PerkView's, and the Legendaries' acts are built with their views by the LegendKit)
    const perkView = new PerkView(this);
    this.core.perkKit = new PizzaPerkKit(
      {
        allFeet: () => this.allFeet(),
        allPizzas: () => this.allPizzas(),
        alivePizzas: () => this.alivePizzas(),
        now: () => this.now(),
        clock: () => clockOf(this),
        possessed: () => this.possessed(),
        inWave: () => this.inWave(),
        dramatic: (sec) => this.dramatic(sec),
        addClickable: (c) => this.addClickable(c),
      },
      {
        run: () => this.core.run,
        dealDamage: (f, amount, source, knock, tag) => this.core.combat.dealDamage(footPic(f), amount, { source, knock, x: f.cx, y: f.cy, tag }),
        giveTips: (n, x, y) => this.core.giveTips(n, x, y),
        healPizza: (p, n) => this.core.healPizza(pizzaPic(p), n),
        // (Bifröst Rainbow's share of a stomp: as Pizza Party's shares land, with no foot)
        shareStomp: (p, n) => this.core.combat.applyStomp(pizzaPic(p), null, n, false),
        neighbours: (p) => this.core.neighbours(pizzaPic(p)),
        recompute: () => this.recompute(),
        addReroll: () => this.core.freeRerollsLeft++,
        toast: (id, title, body) => ui.hud.toast(pizzaPortraitURL(id), title, body),
        relane: (f) => this.core.lanes.relane(footPic(f)),
        kill: (f) => this.core.combat.killFoot(footPic(f), 'explode'),
      },
      perkView,
      (host) => new LegendKit(this, host),
    );
    this.events.once('shutdown', () => this.core.perkKit.clear());
    this.core.peelBus = new PeelBus(this.peelBusHost());
    contentFx.reset(this);
    // the run's ability peel brings its nemesis stage, if it has one (a resumed run's peel comes from its save);
    // a dev boss start of a nemesis boss brings its stage too, so it fights in its own arena
    const nmDev = this.start.boss ? nemesisOf(this.start.boss.id) : null;
    setNemesisPeel(nmDev ? nmDev.peels[0] : abilityPeel(this.start.snapshot?.peel).id);
    this.events.once('shutdown', () => setNemesisPeel(''));
    this.core.heroes = new HeroDirector(this.heroHost(), this.heroLooks());
    this.peelFx = new PeelFxBus();
    this.abilityFx = new AbilityFx({
      sc: this,
      fx: this.fx,
      events: this.peelFx,
      layer: this.fxLayer,
      under: this.underLayer,
      pizzas: () => this.alivePizzas(),
      bossFight: () => !!(this.core.bossFoot?.alive || this.core.miniFoot?.alive),
      now: () => this.core.clock.now,
      feet: () => this.core.feet.filter((f) => f.alive && !f.phased).map((f) => ({ x: f.cx, y: f.cy })),
      shake: (ms, k) => this.shake(ms, k),
      rumble: (k, ms) => this.rumble(k, ms),
    });
    this.core.tracker = new HeroTracker(
      () => this.runView(),
      () => this.peelToasts(checkPeelAchievements()),
    );
    // slices grown back (from anywhere) and pizzas back from the dead feed Demeter's and Persephone's goals
    pizzaHooks.healed = (_p, n) => this.core.tracker.emit('healed', { n });
    pizzaHooks.revived = (p, n) => {
      this.core.tracker.emit('revive', { onTable: () => !p.dead && this.core.pizzas.includes(p) });
      if (n) this.core.tracker.emit('healed', { n });
    };
    // the living pizzas' named effects (Epic) call out with a quip; their sounds load now
    aliveHooks.quip = (x, y, text, color, size, angle) => this.fx.quip(x, y, text, color, size, angle);
    // (the legendaries' signatures play over the table, lighter in a boss fight)
    aliveHooks.layer = () => this.fxLayer;
    aliveHooks.bossFight = () => !!(this.core.bossFoot?.alive || this.core.miniFoot?.alive);
    audio.preload(this, ALIVE_SFX);
    audio.preload(this, PERK_SFX);
    this.events.once('shutdown', () => {
      pizzaHooks.healed = undefined;
      pizzaHooks.revived = undefined;
      aliveHooks.quip = undefined;
      aliveHooks.layer = undefined;
      aliveHooks.bossFight = undefined;
    });
    finaleState.buyout = false;

    const snap = this.start.snapshot;
    if (snap) {
      this.restore(snap);
      this.core.perkKit.restored(this.core.pizzas);
      this.core.perkKit.lostLastWave = !!snap.lostLastWave;
      // (older saves don't have it: the waves already cleared stand in)
      this.core.perkKit.forgeWaves = snap.forgeWaves ?? this.core.run.wave;
      this.core.perkKit.legends.act1.baked = new Set(snap.legendBaked ?? []);
      this.core.perkKit.legends.act8.feastUsed = !!snap.legendFeast;
      this.core.perkKit.legends.act10.sliceUsed = !!snap.legendSlice;
      this.core.perkKit.legends.act10.markSpent();
      this.core.perkKit.legends.act8.restoreFeasts(this.core.pizzas, (snap.legendFeastWaiting ?? []) as Parameters<typeof this.core.perkKit.legends.act8.restoreFeasts>[1]);
      this.core.stageSeen = snap.stageSeen ?? -1;
      this.core.stageLost = !!snap.stageLost;
    }
    else {
      const slices = BASE_SLICES + (save.meta.pies ?? 0);
      const ids = this.start.act2 || this.start.kit ? randomLineup(5) : this.start.lineup?.length ? this.start.lineup : randomLineup(save.meta.table ? 4 : 3);
      ids.forEach((id, i) => this.core.shop.addPizza(id, slices, false, FRESH_START[i % FRESH_START.length]));
      this.core.shop.layoutPizzas(false);
    }

    // cursor peel
    // the equipped peel brings the ability; a worn look (if any) only changes how it looks
    const peelDef = abilityPeel(this.start.snapshot?.peel);
    const look = applyPeelLook(this, lookPeel(peelDef));
    // smacks sound like the look on the cursor
    setRunSmack(this, look.id);
    this.events.once('shutdown', () => setRunSmack(null, null));
    this.peelTrailColor = peelTrail(look);
    this.peelShiny = !!look.shiny;
    this.core.peelId = peelDef.id;
    this.core.heroes.setPeel(peelDef.id, peelTrail(peelDef) ?? 0xffd23f);
    audio.preload(this, heroSfx(peelDef.id.startsWith('hero:')));
    // every peel but the Classic brings its ability (runs saved with the old Peel Slam switch keep their choice)
    const wantAbility = this.start.snapshot?.ability ?? true;
    this.core.ability = wantAbility && peelDef.id !== 'classic' ? abilityFor(peelDef.id) : null;
    this.syncPeelBus(true);
    this.abilityFx.prepare(this.core.ability, peelDef.id);
    if (this.core.ability?.zombie) audio.preload(this, OUTBREAK_SFX);
    // slam-related toppings and perks reword (and work) for the ability in use; meter boosts are only
    // useless for passives with no timer or chance to speed up
    setSlamMode(this.core.ability);
    this.events.once('shutdown', () => {
      this.throws.clear(false);
      this.core.kit.destroy();
      this.core.heroes.shutdown();
      setSlamMode(undefined);
      setRunHeat(null);
      contentFx.reset(null);
      this.lookFx?.destroy();
      this.lookFx = null;
    });
    const t0 = this.core.ability?.kind;
    // 'tank': a passive with no meter or timer, so a full meter at the start of a wave does nothing
    this.core.run.slamless = { slam: false, meter: !!this.core.ability && (t0 === 'always' || t0 === 'wave' || t0 === 'stomp'), tank: !!this.core.ability && !usesMeter(this.core.ability) && t0 !== 'every' };
    ui.hud.setSlamLabel(this.core.ability ? this.core.ability.name : null, this.core.ability ? abilityKindLabel(this.core.ability) : null);
    this.peel = this.add.image(W / 2, H / 2, 'peel').setOrigin(0.5, 100 / 360).setScale(0.62).setAngle(-28).setAlpha(0.95);
    if (this.peelShiny && peelsAnimated()) this.peel.preFX?.addShine(0.6, 0.4, 3.5);
    this.cursorLayer.add(this.peel);
    this.setLookFx(look.id);
    // animated peels switched on or off (Settings → Graphics) mid-run: the cursor peel follows at once
    let peelAnim = peelsAnimated();
    const offSettings = onSettingsChange(() => {
      if (peelsAnimated() === peelAnim || !this.peel?.active) return;
      peelAnim = peelsAnimated();
      this.peel.preFX?.clear();
      if (this.peelShiny && peelAnim) this.peel.preFX?.addShine(0.6, 0.4, 3.5);
      this.setLookFx(this.lookId);
      this.lookFx?.setActive(this.peel.texture.key !== 'peel_shift');
    });
    this.events.once('shutdown', offSettings);

    if (!snap) {
      // meta perks at run start
      if (save.meta.headstart) {
        const rares = UPGRADES.filter((u) => u.rarity === Rarity.Rare && kindOf(u) === UpgradeKind.Permanent);
        this.core.run.owned[Phaser.Utils.Array.GetRandom(rares).id] = 1;
      }
      if (save.meta.preheat) this.core.run.super = 1;
      this.core.run.endless = !!this.start.endless;
      this.core.perkKit.runStart();
      endlessPlus.on = this.core.run.endless && !!this.start.endlessPlus;
      endlessPlus.seed = 1 + Math.floor(Math.random() * 1e6);
      if (this.start.act2 || this.start.kit) this.devKit(this.kitWave());
      if (this.start.tips) this.core.run.coins = this.start.tips;
    }
    // where every goal stands as the run begins, for the end-of-run summary
    if (!this.core.run.startPeels) this.beginRunGoals();
    this.recompute();
    this.core.syncPerkWave(this.core.run.wave + 1);
    this.events.once('shutdown', () => setPerkWave(null));
    this.core.heroT.firstWave = snap ? snap.wave + 1 : this.start.act2 || this.start.kit ? this.kitWave() : (this.start.wave ?? 1);
    this.core.heroT.coins = this.core.run.coins;
    this.core.tracker.emit('runStart', {});

    // input
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.movePointer(p));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.movePointer(p);
      this.smack(this.peelPos.x, this.peelPos.y);
    });
    window.addEventListener('keydown', this.keyHandler);
    document.addEventListener('visibilitychange', this.visHandler);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      // nothing may touch pizzas or feet after this: the scene's objects are being torn down
      this.core.possessedPizza = null;
      this.core.over = true;
      // no tidy: the scene's objects are going. A boss that overrode the smack or the slam on this
      // (reused) scene instance gets the real methods back all the same
      this.director.clear(false);
      const own = this as unknown as Record<string, unknown>;
      delete own.smack;
      delete own.peelSlam;
      for (const p of this.core.pizzas) p.destroy();
      this.core.pizzas = [];
      // (feet left on screen: their shield badges' own textures go with them)
      for (const f of this.core.feet) f.guardFx?.destroy();
      window.removeEventListener('keydown', this.keyHandler);
      document.removeEventListener('visibilitychange', this.visHandler);
      ui.hud.setBoss(null);
      ui.hud.tutorial(false);
      pad.onPlay = null;
    });

    // HUD
    ui.closeAll();
    ui.showHud(true);
    ui.setPlaying(true);
    ui.hud.onPause = () => this.togglePause();
    ui.hud.onSlam = () => this.peelSlam();
    ui.hud.setOwned(this.core.run.owned);
    ui.hud.setCoins(this.core.run.coins);
    this.displayCoins = this.core.run.coins;
    ui.hud.setScore(this.core.run.score);
    ui.hud.setBoss(null);
    audio.duck(1);
    this.cameras.main.fadeIn(500, 18, 10, 6);
    this.core.tutorial = !save.tutorialDone && !snap && !this.start.act2 && !this.start.kit;
    pad.onPlay = (ev) => this.padInput(ev);

    if (snap) {
      // resume in the shop of the wave that was cleared
      this.core.waves.showLocation(snap.wave, true);
      const rs = snap.shop;
      const cards = rs?.cards.map((id) => UPGRADE_BY_ID[id]).filter(Boolean);
      this.core.freeRerollsLeft = rs ? rs.freeRerolls : this.core.run.stats.freeRerolls;
      const keep = rs && cards?.length ? { cards, sold: new Set(rs.sold), free: rs.free, goldenBought: rs.goldenBought, lastStand: rs.lastStand } : undefined;
      // saved on the ACT COMPLETE (or endless victory) screen: back to it, then its shop
      if (snap.actPending && !rs) {
        // the victory screen was saved after the ending played: Continue goes straight back to it
        if (waveInJourney(snap.wave) === JOURNEY_WAVES) this.endingShown = true;
        this.core.clock.after(500, () => (waveInJourney(snap.wave) === JOURNEY_WAVES ? this.victory() : this.actComplete(snap.wave)));
      } else this.core.clock.after(500, () => this.core.shop.open(rs?.bossReward ?? isBossWave(snap.wave), keep, 'WELCOME BACK!'));
    } else if ((this.start.act2 || this.start.kit) && !this.start.boss) {
      const kw = this.kitWave();
      this.core.run.wave = kw - 1;
      this.core.waves.showLocation(kw, true);
      this.core.clock.after(600, () => this.core.shop.open(isBossWave(kw - 1), undefined, `${actName(actOf(kw)).toUpperCase()} · STOCK UP`));
    } else if (this.start.boss) {
      const id = this.start.boss.id;
      const t = FOOT_BY_ID[id];
      const wave = t?.minWave ?? 5;
      this.core.clock.after(700, () => this.core.waves.beginWave(wave, this.start.boss));
    } else {
      // the opening wave's feet start building now, in the moments before it begins (and the art the title screen
      // made that this stage won't use goes)
      this.evictArt(this.start.wave ?? 1);
      this.warmFeet(this.start.wave ?? 1);
      this.core.clock.after(700, () => this.core.waves.beginWave(this.start.wave ?? 1));
    }
  }

  private resetState(): void {
    this.core.reset();
    this.cutters = [];
    this.cutterCd = new WeakMap();
    this.garlicAuras = [];
    this.hitboxes = null;
    this.leaving = false;
    this.cardOk = null;
    this.cardQueue = [];
    this.displayCoins = 0;
    this.stepAcc = 0;
    this.slamHinted = false;
    this.peelStunT = 0;
    this.peelSlowT = 0;
    this.shopEl = null;
    // a restart reuses the scene: the last run's victory clock stop and end-of-act screen go with it
    this.timerStopped = false;
    this.actEl = null;
    this.tweens.timeScale = 1;
    // the rest of the per-run bookkeeping: the ending, the slam's stamp, and the shop a Continue
    // resumed into (the core's own: Game.reset)
    this.endingShown = false;
    this.lastSlam = -99;
    this.procs = [];
  }

  /** Dev starts: the wave a kit start begins at (31 for the old Act 2 start). */
  private kitWave(): number {
    return this.start.act2 ? 31 : Math.max(2, this.start.wave ?? 31);
  }

  /** Dev starter kit for a run begun at wave w: 5 pizzas (placed in create), about a topping per 3 waves
   * (epics from wave 30, legendaries from 60), and roughly the tips a run holds by then. The old Act 2 start: 6 at w = 31. */
  private devKit(w: number): void {
    this.core.run.act2Start = !!this.start.act2;
    const rarest = w >= 60 ? Rarity.Legendary : w >= 30 && !this.start.act2 ? Rarity.Epic : Rarity.Rare;
    const pool = UPGRADES.filter((u) => kindOf(u) === UpgradeKind.Permanent && Rarity.atMost(u.rarity, rarest));
    for (let i = 0; i < (this.start.act2 ? 6 : Math.round(w / 3)); i++) {
      const u = Phaser.Utils.Array.GetRandom(pool);
      this.core.run.owned[u.id] = Math.min(u.maxLevel, (this.core.run.owned[u.id] ?? 0) + 1);
    }
    this.core.run.coins = this.start.tips ?? Math.round(w * 14);
    this.core.run.pizzasBought = 2;
  }

  // ——— Run save ———
  private snapshot(): RunSnapshot {
    const r = this.core.run;
    return {
      version: 1,
      heat: r.heat,
      act2Start: r.act2Start,
      wave: r.wave,
      score: r.score,
      coins: r.coins,
      owned: { ...r.owned },
      cooldowns: { ...r.cooldowns },
      armed: [...r.armed],
      super: r.super,
      rerollCost: r.rerollCost,
      healCost: this.core.shop.healCost,
      reviveCost: 120,
      rebakes: this.core.shop.rebakes,
      reheatUses: r.reheatUses,
      bestCombo: r.bestCombo,
      feetSmacked: r.feetSmacked,
      bossesBeaten: [...r.bossesBeaten],
      firstKills: r.firstKills,
      slicesLost: r.slicesLost,
      lostLastWave: this.core.perkKit.lostLastWave,
      forgeWaves: this.core.perkKit.forgeWaves,
      legendBaked: [...this.core.perkKit.legends.act1.baked],
      legendFeast: this.core.perkKit.legends.act8.feastUsed,
      legendSlice: this.core.perkKit.legends.act10.sliceUsed,
      legendFeastWaiting: this.core.perkKit.legends.act8.feastsWaiting(this.core.pizzas),
      stageSeen: this.core.stageSeen,
      stageLost: this.core.stageLost,
      pizzasBought: r.pizzasBought,
      eventCrusts: r.eventCrusts,
      bankedCrusts: r.bankedCrusts,
      goldenUsed: { ...r.goldenUsed },
      goldenAt: { ...r.goldenAt },
      newUnlocks: [...r.newUnlocks],
      elapsed: r.elapsed,
      elapsedUs: r.elapsedUs,
      endless: r.endless,
      endlessPlus: endlessPlus.on ? endlessPlus.seed : 0,
      actFrom: r.actFrom,
      actPending: !!this.actEl && !this.core.shop.cur,
      secondChances: r.secondChances,
      enhanceUses: r.enhanceUses,
      bought: [...r.bought],
      unlockWhy: { ...r.unlockWhy },
      milestonesHit: [...r.milestonesHit],
      startPeels: r.startPeels ?? undefined,
      goalStart: { ...r.goalStart },
      kit: JSON.parse(JSON.stringify(r.kit)),
      pizzas: this.core.pizzas.map((p) => ({ id: p.type.id, slices: p.slices, max: p.maxSlices, fresh: p.fresh, dead: p.dead, flags: { ...p.flags, possessed: false, eaten: false } })),
      counter: this.core.shop.cur?.counter ?? this.core.shop.restored?.counter ?? [],
      bossBonusGiven: this.core.bossBonusGiven,
      peel: this.core.peelId,
      ability: !!this.core.ability,
      shop: this.core.shop.cur
        ? { cards: this.core.shop.cur.cards.map((u) => u.id), sold: [...this.core.shop.cur.sold], free: this.core.shop.cur.free, bossReward: this.core.shop.cur.bossReward, freeRerolls: this.core.freeRerollsLeft, goldenBought: this.core.shop.cur.goldenBought, lastStand: this.core.shop.cur.lastStand, boughtOut: this.core.shop.cur.boughtOut, slotsUsed: !!this.core.shop.cur.slots?.used, reorderPaid: !!this.core.shop.cur.reorderPaid }
        : this.core.shop.restored?.shop,
    };
  }

  private restore(s: RunSnapshot): void {
    const r = this.core.run;
    r.heat = s.heat;
    r.act2Start = s.act2Start;
    r.wave = s.wave;
    r.score = s.score;
    r.coins = s.coins;
    r.owned = { ...s.owned };
    r.cooldowns = { ...s.cooldowns };
    r.armed = [...s.armed];
    r.super = s.super;
    r.rerollCost = s.rerollCost;
    this.core.shop.healCost = s.healCost;
    // (saves from before per-pizza rebakes: the old climbing price shows whether one was bought)
    this.core.shop.rebakes = s.rebakes ?? (s.reviveCost > 120 ? 1 : 0);
    r.reheatUses = s.reheatUses;
    r.bestCombo = s.bestCombo;
    r.feetSmacked = s.feetSmacked;
    r.bossesBeaten = [...s.bossesBeaten];
    r.firstKills = s.firstKills;
    r.slicesLost = s.slicesLost;
    r.pizzasBought = s.pizzasBought;
    r.eventCrusts = s.eventCrusts;
    r.bankedCrusts = s.bankedCrusts ?? 0;
    r.goldenUsed = { ...s.goldenUsed };
    r.goldenAt = { ...(s.goldenAt ?? {}) };
    r.newUnlocks = [...s.newUnlocks];
    r.elapsedUs = s.elapsedUs ?? Math.round(s.elapsed * 1e6);
    r.elapsed = r.elapsedUs / 1e6;
    r.endless = s.endless ?? false;
    endlessPlus.on = !!s.endlessPlus;
    endlessPlus.seed = s.endlessPlus || 1;
    r.actFrom = s.actFrom ?? null;
    r.secondChances = s.secondChances;
    r.enhanceUses = s.enhanceUses ?? 0;
    // runs saved before the Toppings tab: what's owned was bought this run
    r.bought = s.bought ? [...s.bought] : Object.keys(s.owned);
    r.unlockWhy = { ...(s.unlockWhy ?? {}) };
    r.milestonesHit = [...(s.milestonesHit ?? [])];
    r.startPeels = s.startPeels ? [...s.startPeels] : null;
    r.goalStart = { ...(s.goalStart ?? {}) };
    r.kit = loadKitState(s.kit);
    this.core.bossBonusGiven = s.bossBonusGiven;
    this.core.shop.restored = { counter: s.counter, shop: s.shop };
    for (const ps of s.pizzas) {
      if (!PIZZA_BY_ID[ps.id]) continue;
      const p = this.core.shop.addPizza(ps.id, ps.max, false, ps.fresh, true);
      p.alive = p.alive.map((_, i) => i < ps.slices);
      p.dead = ps.dead || ps.slices === 0;
      p.flags = { ...(ps.flags ?? {}) };
      p.redraw();
    }
    this.core.shop.layoutPizzas(false);
  }

  private saveRun(): void {
    save.run = this.snapshot();
    persist();
  }

  /** Toppings owned that add chain lightning (counted in recompute, read by every goal event). */
  private chainToppings = 0;

  /** Work out the run's stats (into run.stats) through the modifier ledger (src/effects/ledger.ts): the build (the
   *  Pizzeria's upgrades, toppings, the table's perks), the peel's always-on stats, then the topping tricks, the
   *  Ghost's possession and the table-shaped perks on the capped build. run.ledger keeps what made each number. */
  private computeStats(): Stats {
    // Echo Slice copies what's beside it now (the table may have changed since the last time)
    this.core.perkKit.syncEchoes();
    const live = this.alivePizzas().filter((p) => p !== this.core.possessedPizza && p.perk);
    // an enhanced pizza's perk counts half as much again (and Mystery Meat's)
    const seats: TableSeat[] = live.map((p) => ({ perk: p.perk!, source: this.core.perkKit.srcOf(p), weight: 1 + (p.enhanced ? 0.5 : 0) + (ruleOf(p, Rule.Mystery) ?? 0) }));
    const enhanced = [...live.filter((p) => p.enhanced).map((p) => p.perk!), ...this.core.perkKit.bigPerks(live)];
    // always-on peel abilities (and a hero's always-on passive, its `also`) change stats before the caps
    const peel = this.core.ability;
    const peelStats: PeelStats[] = [{ source: Source.Peel, effects: peelStatEffects(peel) }];
    const L = this.core.run.buildLedger(seats, peelStats, enhanced);
    this.core.kit.modifiers(L, this.alivePizzas().length);
    // the Ghost's possession turns the haunted pizza's perk against you
    const inv = this.core.possessedPizza?.ownPerk;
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
    this.core.perkKit.modifiers(L, [this.core.possessedPizza]);
    return this.core.run.settle(L, this.core.perkKit.valueCtx());
  }

  private recompute(): void {
    this.chainToppings = Object.entries(this.core.run.owned).filter(([id, lvl]) => {
      const u = UPGRADE_BY_ID[id];
      return lvl > 0 && !!u && hasChainLightning(u);
    }).length;
    this.computeStats();
    for (const p of this.core.pizzas) {
      p.maxFresh = 10 + this.core.run.stats.freshBonus;
      if (p.fresh > p.maxFresh) p.setFresh(p.maxFresh);
    }
    this.procs = Object.entries(this.core.run.owned)
      .map(([id, lvl]) => ({ u: UPGRADE_BY_ID[id], lvl }))
      .map((x) => ({ ...x, proc: x.u && procOf(x.u) }))
      .filter((x) => x.proc && x.lvl > 0)
      .map((x) => ({ id: x.u.id, effects: x.proc!.effects.map((e) => levelEffect(e, x.lvl)), look: x.proc!.look }));
    // a throwing peel's passive throw runs like a proc
    const also = this.core.ability?.also;
    if (also?.effect) this.procs.push({ id: 'peel:also', effects: [
      also.effect,
    ], look: this.core.ability!.look });
    this.syncPeelBus(false);
    // (each keeps its timer while it's still owned)
    this.core.peelBus.set(PeelGroup.Procs, this.procs.map((pr): PeelSource => {
      const st = styleFor(pr.look, 'damage', { style: 'burst', colour: 0 });
      return {
        key: pr.id,
        effects: procEffects(pr.effects),
        run: (acts, fire) => this.runEffects(acts, this.peelAt(fire.ev, true), st.colour, st.style, false, procTag(pr.id), true, pr.look),
        k: () => 1,
      };
    }));
    this.syncCutters();
    this.syncGarlic();
    // toppings that only make sense sometimes (Peel Roulette, Head Chef)
    const throwing = (acts: readonly ActionData[]) => acts.some((e) => e.a === 'throw');
    this.core.run.env = {
      otherPeels: this.rouletteOptions(99).length,
      throws: !!this.core.ability && (throwing(this.core.ability.acts) || throwing(this.core.ability.also?.acts ?? [])) || this.procs.some((x) => x.effects.some((e) => 'actions' in e && throwing(e.actions))),
    };
  }

  /** What the topping kit may touch. */
  private kitHost(): ConstructorParameters<typeof ToppingKit>[0] {
    // (the core kit sees plain state; every foot and pizza it hands back is the scene's, with its picture)
    return {
      run: () => this.core.run,
      feet: () => this.core.feet,
      alivePizzas: () => this.alivePizzas(),
      peelPos: () => this.peelPos,
      now: () => this.core.clock.now,
      clock: () => this.core.clock,
      inWave: () => this.core.waveActive && !this.core.over && !this.core.inUpgrade,
      planSize: () => this.core.planSize,
      damage: (f, x, o) => this.core.combat.dealDamage(footPic(f), x * this.core.run.stats.damage, { source: o?.chain ? 'chain' : 'ability', knock: o?.knock ?? 80, quiet: o?.quiet, auto: true, tag: o?.tag ?? 'kit' }),
      hitFoot: (f, x, y) => this.core.combat.hitFoot(footPic(f), x, y),
      effects: (fx, ctx, color, vfx, tag) => this.runEffects(fx, ctx.foot ? { ...ctx, foot: footPic(ctx.foot) } : { x: ctx.x, y: ctx.y }, color, vfx, false, tag ?? 'kit', true),
      tips: (n, x, y) => this.core.giveTips(Math.round(n * this.core.run.heatDef.tips), x, y),
      heal: (p, n) => this.core.healPizza(pizzaPic(p), n),
      charge: (frac) => this.chargeMeter(frac),
      bankCrusts: (n, x, y) => {
        this.core.run.bank(n);
        persist();
        this.fx.coinFlight(x, y, Math.min(8, n * 2), ui.hud.coinTarget(), () => audio.sfx('sfx_coin', { throttle: 30 }));
      },
      addClickable: (c) => this.addClickable(c),
      recompute: () => this.recompute(),
      smackRadius: () => this.core.run.stats.radius,
    };
  }

  /** Charge the meter by a fraction (a timed passive comes round sooner instead). */
  private chargeMeter(frac: number): void {
    if (this.core.peelBus.charge(ChargeFrom.Meter, frac)) return;
    if (!this.core.ability || usesMeter(this.core.ability)) this.core.run.super = Math.min(1, this.core.run.super + frac);
  }

  /** The peel bus's view of the game: the perk kit's shared actions, the field, the run being on, the peel's flags and
   *  one-offs (Zombie Outbreak's moments). */
  private peelBusHost(): PeelBusHost {
    const flags: Record<PeelFlagId, () => boolean> = {
      [PeelFlag.InWave]: () => this.core.waveActive && !this.core.over && !this.core.inUpgrade,
    };
    const custom: Record<PeelCustomId, (ev: AnyEvent) => void> = {
      [PeelCustom.ZombieTurn]: (ev) => {
        if ('x' in ev && 'foot' in ev) this.core.outbreak.smacked(ev.foot, ev.x);
      },
      [PeelCustom.ZombieHeal]: (ev) => {
        if ('foot' in ev && ev.foot) this.core.outbreak.killed(ev.foot);
      },
    };
    return Object.assign(Object.create(this.core.perkKit.actionHost()) as PeelBusHost, {
      feet: () => this.core.feet,
      live: () => !this.core.over && !this.core.inUpgrade,
      flag: (id: string) => flags[id as PeelFlagId](),
      custom: (id: string, fire: { ev: AnyEvent }) => void custom[id as PeelCustomId](fire.ev),
    });
  }

  /** Put the peel's ability (and Zombie Outbreak's moments) on the peel bus when it's changed. `fresh`: a new peel or a
   *  borrowed ability starts its clock again; anything else (Act 9's home ground) keeps it. */
  private syncPeelBus(fresh: boolean): void {
    if (!fresh && this.peelBusFor === this.core.ability) return;
    this.peelBusFor = this.core.ability;
    const a = this.core.ability;
    const parts = a ? peelParts(a) : null;
    const boost = () => passiveBoost(this.core.run.stats.superGain);
    const peel: PeelSource[] = parts ? [{ key: 'peel', effects: parts.peel, run: (_fx, fire) => this.fireAbility(this.peelAt(fire.ev, false)), k: () => boost().chance, rate: () => boost().timer }] : [];
    const outbreak: PeelSource[] = parts?.outbreak.length ? [{ key: 'outbreak', effects: parts.outbreak, k: () => 1 }] : [];
    this.core.peelBus.set(PeelGroup.Peel, peel, fresh);
    this.core.peelBus.set(PeelGroup.Outbreak, outbreak, fresh);
  }

  /** Where a peel moment's ability goes off: a kill's where the foot fell, a smack's or a stomp's on its foot, a
   *  wave's over the table; a timer's from the peel (a proc's) or the whole field (the ability's). */
  private peelAt(ev: AnyEvent, proc: boolean): { foot?: Foot; x?: number; y?: number } {
    if ('byAbility' in ev) return { x: ev.x, y: ev.y };
    if ('foot' in ev && ev.foot) return { foot: footPic(ev.foot), x: ev.foot.cx, y: ev.foot.cy };
    if ('wave' in ev) return { x: W / 2, y: 520 };
    return proc ? { x: this.peelPos.x, y: this.peelPos.y } : {};
  }

  /** Peel Roulette's choices: unlocked peels with a different ability from the one in use, one per ability. */
  private rouletteOptions(n: number): string[] {
    const mine = abilityKey(this.core.peelId);
    const byKey = new Map<string, string[]>();
    for (const d of PEELS) {
      if (d.id === this.core.peelId || !hasPeel(d.id) || d.group === 'god') continue;
      const k = d.id === 'classic' ? 'classic' : abilityKey(d.id);
      if (k === mine) continue;
      byKey.set(k, [...(byKey.get(k) ?? []), d.id]);
    }
    const ids = [...byKey.values()].map((list) => Phaser.Utils.Array.GetRandom(list));
    return Phaser.Utils.Array.Shuffle(ids).slice(0, n);
  }

  /** Swap the run's peel (Peel Roulette): its ability, meter and slam button, and its look (a worn look stays on top). */
  private swapPeel(id: string): void {
    const def = PEEL_BY_ID[id];
    if (!def) return;
    this.core.peelId = id;
    // the new peel's nemesis (or none) from the next stage on, as a resumed run would see it
    setNemesisPeel(id);
    const look = applyPeelLook(this, lookPeel(def));
    setRunSmack(this, look.id);
    this.peelTrailColor = peelTrail(look);
    this.peelShiny = !!look.shiny;
    this.peel.setTexture('peel');
    this.peel.preFX?.clear();
    if (this.peelShiny && peelsAnimated()) this.peel.preFX?.addShine(0.6, 0.4, 3.5);
    this.setLookFx(look.id);
    // the hero passive (and its sounds) follow the new peel
    this.core.heroes.setPeel(id, peelTrail(def) ?? 0xffd23f);
    audio.preload(this, heroSfx(id.startsWith('hero:')));
    this.core.ability = id !== 'classic' ? abilityFor(id) : null;
    this.syncPeelBus(true);
    this.core.run.super = 0;
    this.abilityFx.prepare(this.core.ability, id);
    if (this.core.ability?.zombie) audio.preload(this, OUTBREAK_SFX);
    setSlamMode(this.core.ability);
    const t0 = this.core.ability?.kind;
    const passive = !!this.core.ability && !usesMeter(this.core.ability);
    this.core.run.slamless = { slam: false, meter: !!this.core.ability && (t0 === 'always' || t0 === 'wave' || t0 === 'stomp'), tank: passive && t0 !== 'every' };
    ui.hud.setSlamLabel(this.core.ability ? this.core.ability.name : null, this.core.ability ? abilityKindLabel(this.core.ability) : null);
    this.recompute();
    // Act 9's home ground follows the new peel (on for a Greek god, off for anyone else)
    contentFx.abilityChanged(this);
    this.fx.ring(W / 2, H / 2, this.core.ability?.color ?? 0xffd23f, 3, 1);
    ui.hud.toast(peelThumbURL(id, 96), 'PEEL ROULETTE', `${def.name} · ${this.core.ability ? this.core.ability.name : 'Peel Slam'} for the rest of the run`);
  }

  private tintGrade(hex: string, ms: number): void {
    const to = Phaser.Display.Color.HexStringToColor(hex);
    const from = Phaser.Display.Color.IntegerToColor(this.grade.fillColor);
    if (!ms) {
      this.grade.setFillStyle(to.color);
      return;
    }
    this.tweens.addCounter({
      from: 0,
      to: 100,
      duration: ms,
      onUpdate: (tw) => {
        const c = Phaser.Display.Color.Interpolate.ColorWithColor(from, to, 100, tw.getValue() ?? 0);
        this.grade.setFillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
      },
    });
  }

  private preloadNext(n: number): void {
    const next = n + 1;
    const keys: string[] = [];
    if (isBossWave(next)) keys.push(...bossMusic(backdropFor(next) as ArenaId));
    const nl = locationFor(next + (isBossWave(next) ? 1 : 0));
    keys.push(...LOCATION_MUSIC[nl], ...LOCATION_AMBIENCE[nl]);
    audio.preload(this, keys.filter((k) => audio.has(k)).slice(0, 4));
    // the next fight's move sounds (and this wave's, for runs that start mid-journey)
    for (const w of [n, next]) {
      const id = isBossWave(w) ? bossFor(w) : isMiniWave(w) ? miniFor(w) : null;
      if (id) audio.preload(this, bossSfx(id));
    }
  }

  private onTrait(ft: Foot, trait: string): void {
    if (trait === 'switch') {
      this.fx.quip(ft.x, ft.cy - 120, 'SWITCH!', '#39ff88', 38);
      audio.sfx('sfx_whoosh', { volume: 0.6, rate: 1.3 });
    } else if (trait === 'clumsy') {
      this.fx.quip(ft.x, ft.cy - 120, 'WHOOPS!', '#ffe14d', 38);
      this.fx.puff(ft.x, ft.y, 6);
      audio.sfx('sfx_boing', { volume: 0.5, rate: 1.2 });
    } else if (trait === 'hop') {
      this.fx.quip(ft.x, ft.cy - 120, 'BOING!', '#ffd23f', 38);
      audio.sfx('sfx_boing', { volume: 0.6, rate: 1.4 });
    } else if (trait === 'surface') {
      this.fx.puff(ft.x, ft.y, 10);
      this.fx.quip(ft.x, ft.cy - 120, 'SURPRISE!', '#f8dca0', 36);
    } else if (trait === 'guardBreak') {
      // (a silver tray isn't broken: it's knocked off whole)
      const tray = shieldDefOf(ft.type)?.material === 'silver';
      this.fx.quip(ft.x, ft.cy - 150, tray ? 'TRAY OFF!' : 'SHIELD BROKEN!', '#ffd23f', 40);
      this.shake(120, 0.004);
    } else if (trait === 'guardRearm') {
      // (a shield its fight hands back says so itself: the Head Waiter's delivered tray)
      if (!ft.guardManual) this.fx.quip(ft.x, ft.cy - 150, shieldDefOf(ft.type)?.material === 'silver' ? 'FRESH TRAY!' : 'NEW SHIELD!', '#9ad8ff', 34);
    }
  }

  /** Per-frame trait upkeep: magnets pull the peel, medics heal, Tandoori marks. */
  private footTick(f: Foot, dt: number): void {
    // a friendly zombie only keeps its looks moving (its magnet, medic and the rest are off while it's held)
    if (f.zombieHold) {
      styleLive(f, dt);
      return;
    }
    contentFx.footTick(this, f, dt);
    styleLive(f, dt);
    heroFootTick(this, f, dt);
    if (f.shiny && crand() < dt * 9) this.fx.glint(f.cx + (crand() - 0.5) * 90 * f.scale, f.cy + (crand() - 0.5) * 120 * f.scale);
    if (f.has('magnet') && (f.state === 'hover' || f.state === 'descend')) {
      const dx = f.cx - this.peelPos.x;
      const dy = f.cy - this.peelPos.y;
      const d = Math.hypot(dx, dy);
      if (d < 520 && d > 30) {
        this.pointer.x += (dx / d) * 70 * dt;
        this.pointer.y += (dy / d) * 70 * dt;
      }
    }
    if (f.has('medic') && Math.random() < dt * 2) {
      for (const o of this.core.feet) {
        if (o === f || !o.alive || o.isBossLike || Math.abs(o.x - f.x) > 320 || o.hp >= o.maxHp) continue;
        o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.06);
        this.fx.healBurst(o.cx, o.cy);
      }
    }
    const t = f.target;
    const mark = t && !t.dead ? ruleOf(t, Rule.MarkFirst) : undefined;
    if (t && mark && !t.flags.markedWave && !f.isBossLike) {
      t.flags.markedWave = true;
      f.brain.marked = mark;
      f.tint(0xffb070);
      this.fx.quip(f.x, f.cy - 130, mark >= 3 ? 'MARKED: TRIPLE DAMAGE' : 'MARKED: DOUBLE DAMAGE', '#ff8a3d', 32);
    }
  }

  private startWaveEvent(id: EventId): void {
    const est = this.core.run.stats;
    startEvent(this, id, {
      tips: (n, x, y) => this.core.giveTips(Math.round(n * this.core.run.heatDef.tips * (1 + est.eventTips)), x, y),
      flyerSec: est.flyerSec,
      chestLess: est.chestLess,
      sightingHits: est.sightingHits,
      // Second Look brings it back; hero goals count missed flyers
      missed: (ev) => {
        this.core.kit.eventMissed(ev);
        this.core.tracker.emit('eventMissed', { id: ev });
      },
      hurt: () => this.alivePizzas().some((p) => p.slices < p.maxSlices),
      heal: (n) => {
        const ps = [...this.alivePizzas()].sort((a, b) => a.slices / a.maxSlices - b.slices / b.maxSlices);
        if (ps[0]) this.core.healPizza(ps[0], n);
      },
      slam: (frac) => {
        if (this.core.peelBus.charge(ChargeFrom.Event, frac)) return;
        if (this.core.ability && !usesMeter(this.core.ability)) this.core.giveTips(15, W / 2, 300);
        else this.core.run.super = Math.min(1, this.core.run.super + frac);
      },
      crust: (n, x, y) => {
        const cap = Math.round(EVENT_CRUST_CAP * this.core.run.heatDef.crusts);
        const got = Math.max(0, Math.min(n, cap - this.core.run.eventCrusts));
        this.core.run.eventCrusts += got;
        this.core.run.bank(got);
        persist();
        if (got) this.fx.coinFlight(x, y, got * 3, ui.hud.coinTarget(), () => audio.sfx('sfx_coin', { throttle: 30 }));
        return got;
      },
      consumable: () => this.core.shop.freeConsumable(),
      spawnMimic: (x) => {
        const t = this.core.lanes.pickTarget(null);
        if (FOOT_BY_ID.mimic) {
          const m = this.core.waves.spawnFoot(FOOT_BY_ID.mimic, t, false, x);
          m.y = 500;
          m.setState('hover');
        }
      },
      done: (ev, x, y) => {
        this.core.tracker.emit('eventDone', { id: ev });
        save.eventsDone[ev] = (save.eventsDone[ev] ?? 0) + 1;
        this.rollDrop(ev, x, y);
        // Bird Feeder: a golden seagull brings an extra crust (outside the event cap)
        if (ev === 'seagull' && est.seagullCrust > 0) {
          this.core.run.bank(est.seagullCrust);
          this.fx.quip(x, y - 200, `BIRD FEEDER: +${est.seagullCrust} CRUST`, '#ffd23f', 34);
        }
        persist();
      },
      firstSighting: (ev) => {
        if (save.seenEvents.includes(ev)) return;
        save.seenEvents.push(ev);
        persist();
        ui.hud.toast(null, 'NEW EVENT', `${eventName(ev)}: smack it if you can spare the time`);
        this.introCard('events');
      },
    });
  }

  /** Roll an event's rare drop (the drop toppings make it likelier). */
  private rollDrop(ev: EventId, x = W / 2, y = 400): void {
    // drop toppings and Fig & Prosciutto Rose make drops likelier
    const roll = this.core.kit.dropRoll(ev);
    const dropMult = this.core.perkKit.eventDropMult();
    // shiny and ultra-rare drops only on Hot or hotter
    const drop = PEEL_HEATS.has(this.core.run.heat) ? rollEventDrop(ev, () => roll() / dropMult) : null;
    if (drop) {
      this.fx.glint(x, y, 30);
      this.fx.quip(x, y - 150, drop.drop!.chance < 0.01 ? 'ULTRA RARE DROP!' : 'SHINY DROP!', '#fff6c0', 50);
    }
    this.peelToasts([...(drop ? [drop] : []), ...checkPeelAchievements()]);
    persist();
  }

  /** The pre-built art packs (src/game/packs.ts): this act's now, the next act's quietly a few waves into this one
   * (Endless and Endless+ included: whatever the journey deals next). The shared pack's atlases come as they're
   * asked for (the lineup's pizzas, the everyday feet the warmer wants). */
  private prefetchPacks(n: number): void {
    const live = backdropsAnimated();
    const here = backdropPack(backdropFor(n));
    if (here) void prefetchPack(here, live, false);
    if (n - actStartWave(n) < 2) return;
    // the next act's first wave (acts needn't all be the same length)
    let w = n + 1;
    while (actOf(w) === actOf(n) && w < n + 40) w++;
    const next = backdropPack(backdropFor(w));
    if (next && next !== here) void prefetchPack(next, live);
  }

  /** Build the live art of the feet that can turn up in wave n in idle time, before they appear (the shop and the
   * wave's opening seconds): its boss and minion, its mini-boss, its queue (or the feet likeliest in it). */
  private warmFeet(n: number, plan?: WavePlan): void {
    this.prefetchPacks(n);
    const ids: string[] = [];
    // (the plan's own boss and mini-boss: the dev shortcut can put others in)
    if (isBossWave(n)) {
      const b = plan?.boss ?? bossFor(n);
      ids.push(b);
      if (BOSS_MINION[b]) ids.push(BOSS_MINION[b]);
    }
    const m = plan ? plan.mini : isMiniWave(n) ? miniFor(n) : null;
    if (m) ids.push(m, ...(MINI_ESCORT[m] ?? []));
    if (plan) ids.push(...plan.queue, ...(plan.golden ? ['golden'] : []));
    else {
      // no plan yet (it rolls the wave's randomness): the whole pool, newest feet first (they're the likeliest);
      // the shop has the idle time
      ids.push(...footPool(n).sort((a, b) => b.minWave - a.minWave).map((f) => f.id));
    }
    const busy = () => this.core.waveActive && !this.core.inUpgrade && this.sys.isActive();
    setLiveWarmBusy(busy);
    warmLive(this, ids, FOOT_BY_ID);
    // their still art first (feet not drawn yet: src/game/assets.ts), then the rest of the stage's: its mini-boss,
    // its boss and its minion, and every foot that can turn up before the stage ends
    const art = [...ids];
    const end = Math.ceil(n / WAVES_PER_STAGE) * WAVES_PER_STAGE;
    for (let w = n + 1; w <= end; w++) if (isMiniWave(w)) art.push(miniFor(w), ...bossSummons(miniFor(w)));
    if (end > n) art.push(bossFor(end), ...(BOSS_MINION[bossFor(end)] ? [BOSS_MINION[bossFor(end)]] : []));
    // (and what its boss was seen to summon: a foot from outside the pool)
    if (end > n) art.push(...bossSummons(bossFor(end)));
    if (isBossWave(n)) art.push(...bossSummons(plan?.boss ?? bossFor(n)));
    art.push(...footPool(end).map((f) => f.id));
    // the journey's last stage: the ending's parade too
    if (waveInJourney(n) > JOURNEY_WAVES - WAVES_PER_STAGE) art.push(...finaleCast());
    setArtWarmBusy(busy);
    warmFootArt(art);
  }

  /**
   * Memory: before a new stage, let go of the art (still textures and live layers) of feet that can't turn up in it
   * or the next one: other acts' themed feet, and bosses and mini-bosses (with their minions and what they were seen
   * to summon) of other stages, unless something on screen still shows them. Anything let go comes back through
   * ensureFootArt and warmLive (src/game/assets.ts, src/game/liveKit.ts) when it's warmed or spawned: from the art
   * cache, a decode rather than a redraw.
   */
  private evictArt(n: number): void {
    const t0 = performance.now(); // real-time: how long the eviction took (dev)
    const keep = new Set<string>();
    const start = (Math.ceil(n / WAVES_PER_STAGE) - 1) * WAVES_PER_STAGE + 1;
    for (let w = n; w < start + 2 * WAVES_PER_STAGE; w++) {
      for (const f of footPool(w)) keep.add(f.id);
      if (isMiniWave(w)) for (const id of [miniFor(w), ...bossSummons(miniFor(w))]) keep.add(id);
      if (!isBossWave(w)) continue;
      const b = bossFor(w);
      keep.add(b);
      if (BOSS_MINION[b]) keep.add(BOSS_MINION[b]);
      for (const id of bossSummons(b)) keep.add(id);
    }
    // feet that only come summoned or by event (the golden foot, the mimic, the Titans): small, and any wave may
    // bring one
    for (const f of FEET) if (!f.boss && !f.mini && !(f.weight > 0)) keep.add(f.id);
    if (waveInJourney(n) > JOURNEY_WAVES - WAVES_PER_STAGE) for (const id of finaleCast()) keep.add(id);
    for (const f of this.core.feet) keep.add(f.type.id);
    // the peel in hand and the look on the cursor (a living peel animates its foot's art)
    for (const pid of [this.core.peelId, this.lookId]) {
      const fid = peelFootId(pid);
      if (fid) keep.add(fid);
    }
    const inUse = texturesInUse(this.game);
    const still = evictFootArt(keep, inUse);
    const live = evictLive(this, keep, inUse);
    evictShieldArt(this, keep, inUse);
    // (zombie feet only last a Zombie Loafer fight: their art goes whatever the next stage brings)
    evictZombieArt(this, inUse);
    if (import.meta.env.DEV) ((window as unknown as { __evictions?: unknown[] }).__evictions ??= []).push({ wave: n, still, live, ms: Math.round(performance.now() - t0) }); // real-time: how long the eviction took (dev)
  }

  /** The STATS tab: the build worked out into numbers (src/game/buildStats.ts). */
  private statsView(): BuildView {
    const r = this.core.run;
    this.computeStats();
    // what made each number: the ledger's breakdown, its sources as "from" chips
    const peelDef = PEEL_BY_ID[this.core.peelId];
    const peelImg = peelDef ? peelThumbURL(this.core.peelId, 96) : '';
    const metas = META.filter((m) => (save.meta[m.id] ?? 0) > 0 && RUN_META.includes(m.id));
    const source = (id: SourceKey): Omit<Src, 'tone'> | null => {
      const s = readSource(id);
      switch (s.s) {
        case 'topping':
          return UPGRADE_BY_ID[s.id] ? topSrc(s.id, r.level(s.id)) : null;
        case 'pizza': {
          const p = this.core.perkKit.pizzaOf(id, this.allPizzas());
          return p ? { key: `pizza:${p.type.id}`, name: p.type.name, img: pizzaPortraitURL(p.type.id), tip: p.perkLine } : null;
        }
        case 'meta':
          return { key: 'meta', name: 'Pizzeria upgrades', icon: '🏪', tip: metas.map((m) => `${m.name} LV${save.meta[m.id]}`).join(' · ') };
        case 'peel':
          return { key: 'peel', name: peelDef?.name ?? this.core.ability?.name ?? 'Peel', img: peelImg };
        case 'ghost':
          return { key: 'ghost', name: 'The Ghost', icon: '👻', tip: `haunting ${this.core.possessedPizza?.type.name ?? 'a pizza'}: its perks are off, and its perk works against you` };
        default:
          return null;
      }
    };
    const wave = this.core.waveActive ? r.wave : r.wave + 1;
    const pizzas: TablePizza[] = this.core.pizzas.map((p) => ({
      id: p.type.id,
      name: p.type.name,
      perk: p.perk,
      possessed: p.haunted,
      // (an Echo Slice's line names the pizza it copies; here it spells the copied perk out too)
      line: hasRule(p, Rule.Echo) && p.perk && p.perk !== p.type.perk ? `${p.perkLine}: ${perkTextOf(p.perk, p.enhanced)}` : p.perkLine,
      enhanced: p.enhanced,
      stale: p.stale,
      frozen: p.perkFrozen,
      dead: p.dead,
      slices: p.slices,
      max: p.maxSlices - p.overSlices,
      pk: this.core.perkKit.pk(p),
      echo: hasRule(p, Rule.Echo),
      img: pizzaPortraitURL(p.type.id),
      now: p.perk ? this.core.perkKit.perkNow(p) : null,
    }));
    const hero = this.core.heroes.flatDmgMult();
    return buildView({
      stats: r.stats,
      breakdown: r.ledger!.resolved!.breakdown,
      source,
      owned: r.owned,
      procs: Object.entries(r.owned)
        .map(([id, lvl]) => ({ u: UPGRADE_BY_ID[id], lvl }))
        .map((x) => ({ ...x, proc: x.u && procOf(x.u) }))
        .filter((x) => x.proc && x.lvl > 0)
        .map((x) => ({ id: x.u.id, part: partOf(levelEffect(x.proc!.effects[0], x.lvl)), color: styleFor(x.proc!.look, 'damage', { style: 'burst', colour: 0 }).colour, lvl: x.lvl })),
      ability: this.core.ability,
      peel: { id: this.core.peelId, name: peelDef?.name ?? 'Classic Peel', img: peelImg },
      pizzas,
      heat: { name: r.heatDef.name, autoDmg: r.heatDef.autoDmg, momentumFloor: r.heatDef.momentum.floor, tips: r.heatDef.tips, freshness: r.heatDef.freshness, legend: legendHeat(r.heat) },
      wave,
      inWave: this.core.waveActive,
      bossWave: isBossWave(wave),
      shopCards: (() => {
        // (the total the deal reads: src/game/shopDeals.ts dealCards. What this shop dealt: cards are dealt as the
        // shop opens, so a change bought here counts from the next one)
        const sh = this.core.shop.cur;
        return { now: shopCardTotal(r), base: usualCards(), dealt: sh ? sh.cards.length : null };
      })(),
      extraDouble: this.core.perkKit.extraDouble(),
      lossTips: this.core.perkKit.lossTipsOn(),
      ghosts: this.core.perkKit.ghostCount(),
      forgeWaves: this.core.perkKit.forgeWaves,
      feastUsed: this.core.perkKit.legends.act8.feastUsed,
      sliceUsed: this.core.perkKit.legends.act10.sliceUsed,
      skaldBosses: this.core.perkKit.skaldBosses(),
      hero: { smack: hero.smack, all: hero.all, reach: this.core.heroes.reachMult(), crit: this.core.heroes.critAlways(), meter: this.core.heroes.meterMult() },
      waveMult: this.core.perkKit.waveDmgMult(wave),
      areaSmack: r.trick(Trick.AreaSmack) > 0 || this.core.kit.areaSmack(),
      c: (perk) => this.core.perkKit.c(perk),
      boost: this.core.perkKit.boost(),
      tally: this.core.tally,
      armed: r.armed,
      meter: r.super,
      clearBonus: Math.round((5 + wave * 2 + r.stats.coinsPerWave) * r.heatDef.tips),
      tex: (key) => textureURL(key),
    });
  }

  private shopToppings(): void {
    if (!this.core.shop.cur) return;
    ui.yourToppings(this.core.shop.yourToppings(), this.core.run.wave, () => this.statsView());
  }

  // ——— Pizza Slots: the counter's third slot when no Chef's Special turned up ———


  /** The next act's backdrop is being decoded from its pack while the shop waits (shopNext). */
  private packWait = false;
  private packGaveUp: BackdropId | null = null;

  // ——— Combat ———
  private movePointer(p: Phaser.Input.Pointer): void {
    this.pointer.x = p.worldX;
    this.pointer.y = p.worldY;
    this.pointer.touch = p.wasTouch;
    this.pointer.lastMove = this.nowT; // real-time: the pointer's last move (input)
    if (this.peelSlowT <= 0) {
      this.peelPos.x = p.worldX;
      this.peelPos.y = p.worldY;
    }
    pad.usedMouse();
  }

  /** Dev: log a smack (src/game/smackLog.ts) and mark it on the hitbox overlay. */
  private logSmack(x: number, y: number, blocked: string | undefined, result: string | undefined): void {
    if (!smackLog.on) return;
    record({
      t: Math.round(this.nowT * 1000) / 1000, // real-time: the smack log stamps real time
      wave: this.core.run.wave,
      pointer: [Math.round(this.pointer.x), Math.round(this.pointer.y)],
      peel: [Math.round(x), Math.round(y)],
      blocked,
      result,
      near: describeNear(this.core.clickables, x, y),
      feet: this.core.feet.filter((f) => f.alive && f.distanceTo(x, y) < 200).map((f) => ({ id: f.type.id, d: Math.round(f.distanceTo(x, y)) })),
      state: { slowT: Math.round(this.peelSlowT * 100) / 100, stunT: Math.round(this.peelStunT * 100) / 100, modal: ui.modalOpen },
    });
    this.hitboxes?.mark(x, y, !blocked && !!result && result !== 'miss');
  }

  private smack(x: number, y: number): void {
    if (this.core.over || this.core.paused || this.core.inUpgrade || ui.modalOpen) {
      this.logSmack(x, y, this.core.over ? 'over' : this.core.paused ? 'paused' : this.core.inUpgrade ? 'upgrade' : 'modal', undefined);
      return;
    }
    if (this.peelStunT > 0) {
      this.logSmack(x, y, 'peel stunned', undefined);
      this.fx.quip(x, y - 40, 'PEEL STUNNED', '#ffd23f', 28);
      return;
    }
    this.tweens.killTweensOf(this.peel);
    this.peel.setAngle(-62).setScale(this.peelScale() * 1.12);
    this.tweens.add({ targets: this.peel, angle: -28, scale: this.peelScale(), duration: 180, ease: 'Back.Out' });
    this.lookFx?.smack(x, y);
    this.core.combat.smack(x, y);
  }

  /** NEW PEEL toasts for freshly unlocked peels. */
  private peelToasts(list: PeelDef[]): void {
    for (const d of list) {
      ui.hud.toast(peelThumbURL(d.id, 96), d.shiny ? 'NEW SHINY PEEL!' : d.group === 'hero' ? 'NEW HERO PEEL!' : 'NEW PEEL', `${d.name} · equip it in the Peel Locker`);
      audio.sfx('sfx_levelup', { volume: 0.5, rate: d.shiny ? 1.5 : 1.2 });
    }
  }

  /** Start the worn look's live effect (or stop the last one). */
  private setLookFx(id: string): void {
    this.lookId = id;
    this.lookFx?.destroy();
    this.lookFx = playLook(id, { scene: this, layer: this.cursorLayer, peel: this.peel, reduced: () => save.settings.reducedMotion });
  }

  /** The equipped peel's trail (and sparkles for shiny peels) while it moves. */
  private peelTrailTick(): void {
    const { x, y } = this.peelPos;
    const moved = Math.hypot(x - this.lastPeelPos.x, y - this.lastPeelPos.y);
    this.lastPeelPos = { x, y };
    if (!this.peel.visible || save.settings.reducedMotion || moved < 8) return;
    if (this.peelTrailColor !== null && !this.lookFx?.ownTrail) this.fx.trail(x, y, this.peelTrailColor);
    if (this.peelShiny && crand() < 0.35) this.fx.glint(x + (crand() - 0.5) * 40, y + (crand() - 0.5) * 40);
  }

  // ——— Hero peels (src/core/heroMoves.ts) ———
  /** The slice of the scene the hero moves may use. */
  private heroHost(): HeroHost {
    return {
      peelPos: () => this.peelPos,
      feet: () => this.core.feet,
      live: () => this.core.feet.filter((f) => f.hittable && !f.phased),
      pizzas: () => this.core.pizzas,
      now: () => this.core.clock.now,
      clock: () => this.core.clock,
      stats: () => this.core.run.stats,
      wave: () => this.core.run.wave,
      heat: () => this.core.run.heat,
      location: () => this.core.location,
      backdrop: () => this.core.backdrop,
      inWave: () => this.core.waveActive && !this.core.over && !this.core.inUpgrade,
      hurt: (f, x, o) => this.core.combat.dealDamage(footPic(f), x * this.core.run.stats.damage, { source: o?.source ?? 'ability', knock: o?.knock ?? 120, x: f.cx, y: f.cy, quiet: o?.quiet, passive: this.core.heroes.passiveNow, hero: true }),
      kill: (f) => {
        f.wool = 0;
        this.core.combat.killFoot(footPic(f), 'ability');
      },
      tips: (n, x, y) => this.core.giveTips(n, x, y),
      coins: () => this.core.run.coins,
      spend: (n) => {
        if (this.core.run.coins < n) return false;
        this.core.run.coins -= n;
        this.displayCoins = Math.min(this.displayCoins, this.core.run.coins);
        return true;
      },
      heal: (p, n) => this.core.healPizza(pizzaPic(p), n),
      revive: (p, n) => {
        p.revive(n);
        this.fx.healBurst(p.x, p.surfaceY);
        this.recompute();
      },
      // (a throw a passive launched still counts as the passive's when it lands: Mjölnir's boomerang)
      throwAt: (e, feet, color, onHit) => {
        const passive = this.core.heroes.passiveNow;
        const hit =
          onHit ??
          ((f: Foot, x: number) => {
            if (x > 0) this.core.combat.dealDamage(f, x * this.core.run.stats.damage, { source: 'ability', knock: e.knock ?? 120, x: f.cx, y: f.cy, passive, hero: true });
            for (const r of e.on ?? []) this.applyAbilityEffect(r, { foot: f, x: f.cx, y: f.cy }, color, 'burst', undefined, false, undefined, passive);
          });
        this.throws.launch(e, [...footPics(feet)], color, (f, x) => this.core.heroes.asPassive(passive, () => hit(f, x)));
      },
      runFx: (fx, ctx, color) => this.runEffects(fx, ctx as { foot?: Foot; x?: number; y?: number }, color, 'burst', false, undefined, this.core.heroes.passiveNow),
      meter: () => this.core.run.super,
      setMeter: (v) => (this.core.run.super = v),
      combo: () => this.core.run.combo,
      owned: () => this.core.run.owned,
      waveLeft: () => (this.core.plan ? Math.min(1, (this.core.plan.queue.length + this.core.feet.filter((f) => f.alive && !f.isBossLike).length) / Math.max(1, this.core.planSize)) : 1),
      holdCombo: (sec) => (this.core.run.comboTimer = Math.min(COMBO_BASE_WINDOW + this.core.run.stats.comboBonus, Math.max(this.core.run.comboTimer, 0) + sec)),
      swapAbility: (id) => this.swapAbility(id),
      recompute: () => this.recompute(),
      peekWave: (n) => {
        const plan = { ...planWave(n, this.core.run.stats.luck, this.core.run.heat), n };
        this.core.heroT.plan = plan;
        return plan.queue.map((id) => FOOT_BY_ID[id]?.name ?? id);
      },
      peekShop: () => {
        if (isBossWave(this.core.run.wave)) return [];
        const tableFull = this.core.pizzas.length >= MAX_PIZZAS && !this.core.pizzas.some((p) => p.dead);
        // the same number of cards the shop itself will deal
        this.core.heroT.shop = dealCards(this.core.run, { exclude: tableFull ? [...ADDS_PIZZA] : [] });
        return this.core.heroT.shop.cards.map((u) => u.id);
      },
      ownedPeels: () => save.peels,
      skin: () => save.skin,
      bossesBeaten: () => save.bossesBeaten.length,
      pantheon: (id) => PEEL_BY_ID[id]?.pantheon,
    };
  }

  /** The hero kit's views (src/game/heroView.ts, godView.ts): what the moves look and sound like. */
  private heroLooks(): HeroLooks {
    const kit = new HeroKitView({
      scene: this,
      fx: this.fx,
      layers: { under: this.underLayer, pizzas: this.pizzaLayer, feet: this.feetLayer, fx: this.fxLayer, cursor: this.cursorLayer },
      peel: () => this.peel,
      peelPos: () => this.peelPos,
      peelScale: () => this.basePeelScale(),
      toast: (img, title, text) => ui.hud.toast(img, title, text),
      coinPos: () => ui.hud.coinTarget(),
      quip: (x, y, msg, color, size) => this.fx.quip(x, y, msg, color, size),
      shake: (ms, k) => this.shake(ms, k),
      flash: (ms, r, g, b) => this.flash(ms, r, g, b),
      rumble: (k, ms) => this.rumble(k, ms),
    });
    return { kit, heroes: new HeroMovesView(kit), gods: new GodMovesView(kit) };
  }

  /** What the goal trackers see of the run. */
  private runView(): RunView {
    return {
      wave: this.core.run.wave,
      firstWave: this.core.heroT.firstWave,
      heat: this.core.run.heat,
      location: this.core.location,
      backdrop: this.core.backdrop,
      peel: this.core.peelId,
      pizzasAlive: this.alivePizzas().length,
      owned: this.core.run.owned,
      chainToppings: this.chainToppings,
      bosses: this.core.heroT.bosses,
      pizzasLost: this.core.heroT.lost,
      victory: false,
      combo: this.core.run.combo,
      allFull: this.core.pizzas.length > 0 && this.core.pizzas.every((p) => !p.dead && p.slices >= p.maxSlices),
      stale: this.alivePizzas().some((p) => p.freshOn && p.stale),
      freshOn: this.core.run.heatDef.freshness > 0,
    };
  }

  /** Shape-Shift (Martian Mozzarella): play as another peel for a while (null: back to the hero). */
  private swapAbility(id: string | null): void {
    this.core.ability = id ? abilityFor(id) : abilityFor(this.core.peelId);
    if (this.core.ability.zombie) audio.preload(this, OUTBREAK_SFX);
    this.abilityFx.prepare(this.core.ability, id ?? this.core.peelId);
    if (id) {
      addCanvas(this, 'peel_shift', peelCanvas(id));
      this.peel.setTexture('peel_shift');
    } else this.peel.setTexture('peel');
    // the worn look's live effect rests while another peel's look is borrowed
    this.lookFx?.setActive(!id);
    setSlamMode(this.core.ability);
    ui.hud.setSlamLabel(this.core.ability.name, abilityKindLabel(this.core.ability));
    this.syncPeelBus(true);
    this.recompute();
    // Act 9's home ground: off for a borrowed ability, back on when the god returns
    contentFx.abilityChanged(this);
    // a borrowed meter ability goes off straight away
    // (the peel's bus only: a borrowed ability going off isn't the player's meter firing, so the pizzas don't answer)
    if (id && usesMeter(this.core.ability)) this.core.peelBus.emit(GameEvent.Slam, { auto: true }, [PeelGroup.Peel]);
  }

  /** Every frame: the hero kit, then the goal trackers (four times a second). */
  private heroUpdate(real: number): void {
    this.core.heroes.update(real);
    // tips earned (never spent) count towards Cat-Toe-Woman
    const dc = this.core.run.coins - this.core.heroT.coins;
    if (dc > 0 && !this.core.inUpgrade) this.core.tracker.tipsEarned(dc);
    this.core.heroT.coins = this.core.run.coins;
    this.core.heroT.tick += real;
    if (this.core.heroT.tick < 0.25 || !this.core.waveActive) return;
    this.core.heroT.tick = 0;
    this.core.tracker.emit('tick', { feet: this.core.feet, now: this.core.clock.now });
    bestGoal('crustPeak', save.crusts);
    // a foot knocked all the way back up to the top of its dive
    for (const f of this.core.feet) {
      if (!f.alive || f.isBossLike) continue;
      if (f.state !== 'descend') f.brain.topped = 0;
      else if (!f.brain.topped && f.y <= 112) {
        f.brain.topped = 1;
        this.core.tracker.emit('knockedTop', { foot: f });
      }
    }
  }

  // ——— Peel abilities ———
  /** Every frame of a wave: an automatic ability goes off when its meter's full (the meter is the scene's), then the
   *  peel bus's frame for the ability (its charged clock) and for the procs (their timers look at the field once). */
  private peelTick(dt: number): void {
    if (!this.core.waveActive) return;
    const a = this.core.ability;
    if (a?.kind === 'auto' && this.core.run.super >= 1 && this.core.feet.some((f) => f.hittable)) {
      this.core.run.super = 0;
      // (no momentum: it fires by itself, and kills by automatic damage charge the meter too, so an idle player's
      // toppings would keep refilling their own oven. Only a pressed slam or ability fills it, in peelSlam.)
      this.slamFired(true);
    }
    this.core.peelBus.emit(GameEvent.Tick, { dt }, [PeelGroup.Peel]);
    this.core.peelBus.emit(GameEvent.Tick, { dt, ready: this.core.feet.some((f) => f.hittable) }, [PeelGroup.Procs]);
  }

  private abilityTargets(t: FootTargetData, ctx: { foot?: Foot; x?: number; y?: number }): Foot[] {
    const live = this.core.feet.filter((f) => f.hittable && !f.phased);
    switch (t.to) {
      case 'all':
        return live;
      case 'peel':
        return live.filter((f) => f.distanceTo(this.peelPos.x, this.peelPos.y) <= t.r);
      case 'hit': {
        const x = ctx.foot?.cx ?? ctx.x ?? this.peelPos.x;
        const y = ctx.foot?.cy ?? ctx.y ?? this.peelPos.y;
        if (!t.r) return ctx.foot && ctx.foot.alive ? [ctx.foot] : live.filter((f) => f.distanceTo(x, y) <= 60).slice(0, 1);
        return live.filter((f) => f === ctx.foot || f.distanceTo(x, y) <= t.r!);
      }
      case 'random':
        return Phaser.Utils.Array.Shuffle([...live]).slice(0, t.n);
      case 'front':
        return [...live].sort((a, b) => b.y - a.y).slice(0, t.n);
      case 'toughest':
        return [...live].sort((a, b) => Number(b.isBossLike) - Number(a.isBossLike) || b.hp - a.hp).slice(0, t.n);
      case 'pizzas': {
        const ps = this.alivePizzas();
        return live.filter((f) => ps.some((p) => Math.hypot(f.cx - p.x, f.cy - (p.surfaceY - 80)) <= t.r));
      }
      case 'blast': {
        const picks =
          t.pick === 'front'
            ? [...live].sort((a, b) => b.y - a.y).slice(0, t.n)
            : t.pick === 'toughest'
              ? [...live].sort((a, b) => Number(b.isBossLike) - Number(a.isBossLike) || b.hp - a.hp).slice(0, t.n)
              : Phaser.Utils.Array.Shuffle([...live]).slice(0, t.n);
        const out = new Set<Foot>();
        for (const c of picks) {
          this.peelFx.emit(PeelFx.Blast, { x: c.cx, y: c.cy, r: t.r });
          for (const f of live) if (f.distanceTo(c.cx, c.cy) <= t.r) out.add(f);
        }
        if (picks.length) this.peelFx.emit(PeelFx.BlastSound, {});
        return [...out];
      }
    }
  }

  /** Run the peel's ability. ctx: the foot (and point) that set it off, for smack, kill and stomp triggers. */
  private fireAbility(ctx: { foot?: Foot; x?: number; y?: number } = {}): void {
    const a = this.core.ability;
    if (!a || this.core.over || this.core.inUpgrade) return;
    const st = this.core.run.stats;
    const color = a.color;
    const big = a.kind === 'active' || a.kind === 'auto';
    if (big) {
      this.core.heroT.abilityUsed = true;
      this.core.tracker.emit('ability', {});
    }
    if (big && !a.custom) {
      // its own visual (src/game/abilityFx.ts) plays once the effects below have picked their feet
      this.abilityHits = new Map();
      this.peelFx.emit(PeelFx.Named, { name: a.name, color, x: W / 2, y: 420, big: true });
      this.lastSlam = this.core.clock.now;
    } else if (big) {
      // hand-built moves stage their own moment
      this.lastSlam = this.core.clock.now;
    } else if (a.kind === 'every' || a.kind === 'wave') {
      this.peelFx.emit(PeelFx.Named, { name: a.name, color, x: ctx.x ?? this.peelPos.x, y: ctx.y ?? this.peelPos.y, big: false });
    }
    // (an ability that fires itself on a timer or a hit is passive: it glances off held shields like a topping)
    let hits: HitRec[] | null = null;
    try {
      this.runEffects(a.acts, ctx, color, a.vfx, true, undefined, !usesMeter(a), a.look);
      if (this.abilityHits) hits = [...this.abilityHits.values()];
    } finally {
      this.abilityHits = null;
    }
    if (hits) this.abilityFx.play(a, hits);
    // Freeze Frame and Cajun Shrimp work on a meter ability the way they do on the Peel Slam
    if (big && (st.freezeSlam || st.slamStun)) {
      for (const f of this.core.feet) {
        if (!f.alive || !f.hittable) continue;
        if (st.freezeSlam) {
          f.stun(3, true);
          this.peelFx.emit(PeelFx.Freeze, { foot: f });
        } else if (!f.isBossLike) f.stun(tableRule(this.core.run.enhancedPerks, Rule.SlamStun));
      }
      if (st.freezeSlam) this.peelFx.emit(PeelFx.SlamFreezeSound, {});
    }
  }

  /** The peel's runner (docs/effects-plan.md, "Procs and peel abilities"): a trigger's actions, picking their feet from
   *  the field; actions that share a target hit the same feet ("…then burn them"). */
  /** tag: where the STATS tab files the damage (a topping proc's own key; the peel's ability when unset). */
  /** passive: it fired by itself (a timed or on-hit ability, a topping proc, a hero's passive), so its hits glance off
   * held guard shields. look: the item's (an action kind's own look overrides colour and style). */
  private runEffects(fx: readonly ActionData[], ctx: { foot?: Foot; x?: number; y?: number }, color: number, vfx: Ability['vfx'], fromAbility = false, tag?: string, passive = false, look?: LookData): void {
    const cache = new Map<string, Foot[]>();
    for (const e of fx) {
      const st = look ? styleFor(look, e.a, { style: vfx, colour: color }) : { style: vfx, colour: color };
      this.applyAbilityEffect(e, ctx, st.colour, st.style, cache, fromAbility, tag, passive, look);
    }
  }

  private applyAbilityEffect(e: ActionData, ctx: { foot?: Foot; x?: number; y?: number }, color: number, vfx: Ability['vfx'], cache?: Map<string, Foot[]>, fromAbility = false, tag?: string, passive = false, look?: LookData): void {
    const st = this.core.run.stats;
    const targets = (t: FootTargetData): Foot[] => {
      const k = JSON.stringify(t);
      const hitList = cache?.get(k);
      const list = hitList ? hitList.filter((f) => f.alive && f.hittable) : this.abilityTargets(t, ctx);
      if (!hitList) cache?.set(k, list);
      // a meter ability's visual hits the feet its effects reach, where they are now
      if (this.abilityHits) {
        const kind = e.a === 'damage' ? 'dmg' : e.a;
        for (const f of list) {
          const r = this.abilityHits.get(f) ?? { x: f.cx, y: f.cy, big: f.isBossLike, fx: new Set() };
          r.fx.add(kind);
          this.abilityHits.set(f, r);
        }
      }
      return list;
    };
    // (what shows is the ability visuals' business: src/game/abilityFx.ts listens to PeelFx)
    const mark = (f: Foot) => this.peelFx.emit(PeelFx.Hit, { foot: f, vfx, color });
    switch (e.a) {
      case 'damage':
        for (const f of targets(e.at)) {
          mark(f);
          // (its element is gameplay: the item's theme, never a look given to one kind of action)
          this.core.combat.dealDamage(f, e.hit.m * st.damage, { source: 'ability', knock: e.knock ?? 120, x: f.cx, y: f.cy, auto: !fromAbility, tag, passive, element: elementOf(look?.style ?? vfx) });
          // a passive ability's hits pick up Freeze Frame (chill) and Cajun Shrimp (sometimes stun)
          if (fromAbility && f.alive && this.core.ability && !usesMeter(this.core.ability)) {
            if (st.freezeSlam) {
              f.slowT = Math.max(f.slowT, 2);
              f.slowPct = Math.max(f.slowPct, 0.4);
            }
            if (st.slamStun && !f.isBossLike && Math.random() < tableRule(this.core.run.enhancedPerks, Rule.SlamStun, 'b')) f.stun(1);
          }
        }
        break;
      case 'burn': {
        const sec = pickEnh(e.sec, false);
        const m = e.dps.d === 'smack' ? e.dps.m : e.dps.n;
        for (const f of targets(e.at)) {
          if (f.has('immuneBurn')) continue;
          this.peelFx.emit(PeelFx.Burn, { foot: f });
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
          if (freeze) this.peelFx.emit(PeelFx.Freeze, { foot: f });
        }
        if (freeze) this.peelFx.emit(PeelFx.FreezeSound, {});
        break;
      }
      case 'knock':
        for (const f of targets(e.at)) if (!f.isBossLike) f.knock(e.n);
        break;
      case 'mark':
        for (const f of targets(e.at)) {
          markFoot(f, e.mult, e.sec, this.core.clock.now);
          this.peelFx.emit(PeelFx.Mark, { foot: f, color });
        }
        break;
      case 'chain': {
        // (a held guard shield it jumps to takes that jump, worn down as by what fires by itself, and it goes on)
        const from = targets(e.at)[0];
        if (!from) break;
        let prev = from;
        const done = new Set<Foot>([from]);
        this.peelFx.emit(PeelFx.ChainSound, {});
        for (let i = 0; i < e.jumps; i++) {
          const next = this.core.feet
            .filter((o) => o.hittable && !done.has(o))
            .sort((a, b) => Math.hypot(a.cx - prev.cx, a.cy - prev.cy) - Math.hypot(b.cx - prev.cx, b.cy - prev.cy))[0];
          if (!next || Math.hypot(next.cx - prev.cx, next.cy - prev.cy) > 700) break;
          this.peelFx.emit(PeelFx.Chain, { x1: prev.cx, y1: prev.cy, x2: next.cx, y2: next.cy });
          this.core.combat.dealDamage(next, e.x * st.damage, { source: 'ability', tag, passive: passive || this.core.combat.guardBlocks(next), element: 'zap' });
          done.add(next);
          prev = next;
        }
        break;
      }
      case 'execute':
        for (const f of targets(e.at)) {
          if (f.isBossLike || !f.alive || f.shielded || f.hp / f.maxHp > e.below) continue;
          this.peelFx.emit(PeelFx.Finished, { foot: f });
          f.wool = 0;
          this.core.combat.killFoot(f, 'ability');
        }
        break;
      case 'heal': {
        const ps = this.alivePizzas();
        const list = e.to.to === 'everyPizza' ? ps : [...ps].sort((a, b) => a.slices / a.maxSlices - b.slices / b.maxSlices).slice(0, 1);
        for (const p of list) if (p.slices < p.maxSlices) this.core.healPizza(p, e.n);
        break;
      }
      case 'shield': {
        const ps = this.alivePizzas();
        const list = e.to.to === 'everyPizza' ? ps : [...ps].sort((a, b) => a.shieldCharges - b.shieldCharges || a.slices - b.slices).slice(0, 1);
        for (const p of list) {
          p.setShield(p.shieldCharges + e.n);
          this.peelFx.emit(PeelFx.Shield, { x: p.x, y: p.surfaceY - 40, color });
        }
        break;
      }
      case 'freshen': {
        const ps = this.alivePizzas().filter((p) => p.freshOn);
        const list = e.to.to === 'everyPizza' ? ps : [...ps].sort((a, b) => a.fresh - b.fresh).slice(0, 1);
        for (const p of list) p.setFresh(Math.min(p.maxFresh, p.fresh + e.n));
        break;
      }
      case 'tips':
        if (e.pay.p === 'fixed') this.core.giveTips(Math.round(e.pay.n * this.core.run.heatDef.tips), ctx.x ?? this.peelPos.x, ctx.y ?? this.peelPos.y);
        break;
      case 'throw':
        // Head Chef: one more prop with every throw
        this.throws.launch(e, this.core.kit.extraThrow(targets(e.at), this.core.feet), color, (f, x) => {
          if (x > 0) this.core.combat.dealDamage(f, x * st.damage, { source: 'ability', knock: e.knock ?? 120, x: f.cx, y: f.cy, tag, passive });
          for (const r of e.on ?? []) {
            const rs = look ? styleFor(look, r.a, { style: vfx, colour: color }) : { style: vfx, colour: color };
            this.applyAbilityEffect(r, { foot: f, x: f.cx, y: f.cy }, rs.colour, rs.style, undefined, fromAbility, tag, passive, look);
          }
        });
        break;
      case 'move':
        this.core.heroes.fire(e.id, ctx);
        break;
      default:
        // (the perks' runner's own: never in a peel's or a proc's actions)
        if (import.meta.env.DEV) console.error(`[peel] ${e.a} isn't the peel runner's (src/effects/actions.ts runAction)`);
        break;
    }
  }

  /** The peel's meter ability goes off (pressed, or by itself when its meter fills): the peel's bus runs it, then the
   *  pizzas answer it (Doom Gauntlet's shockwave). The Peel Slam's own answer comes as it lands (peelSlam). */
  private slamFired(auto: boolean): void {
    this.core.peelBus.emit(GameEvent.Slam, { auto }, [PeelGroup.Peel]);
    this.core.perkKit.slammed(auto);
  }

  private peelSlam(): void {
    if (this.core.run.super < 1 || !this.core.waveActive || this.core.over || this.core.paused || this.core.inUpgrade) return;
    if (this.core.ability) {
      // the peel's ability replaces the slam: only active ones are pressed
      if (this.core.ability.kind !== 'active') return;
      this.core.run.super = 0;
      this.core.momentum.hit(true);
      this.slamFired(false);
      return;
    }
    this.core.run.super = 0;
    this.core.momentum.hit(true);
    const st = this.core.run.stats;
    const big = this.add.image(-400, 560, 'peel').setScale(3.2).setAngle(-90).setOrigin(0.5, 100 / 360);
    this.fxLayer.add(big);
    audio.sfx('sfx_whoosh', { volume: 1, rate: 0.7 });
    this.tweens.add({ targets: big, x: W + 400, angle: -70, duration: 520, ease: 'Sine.InOut', onComplete: () => big.destroy() });
    this.abilityFx.classic(big);
    this.core.clock.after(230, () => {
      this.lastSlam = this.core.clock.now;
      // (the pizzas' answer to a slam, as it lands: Doom Gauntlet's shockwave)
      this.core.perkKit.slammed(false);
      audio.sfx('sfx_crit');
      audio.sfx('sfx_explosion', { volume: 0.8 });
      this.shake(420, 0.012);
      this.rumble(1, 350);
      this.flash(180, 255, 230, 160);
      for (const f of this.core.aliveFeet()) {
        if (f.phased) continue;
        this.fx.impact(f.cx, f.cy, true);
        this.core.combat.dealDamage(f, 60 + st.damage * 4, { source: 'slam', knock: 1100 });
        if (st.freezeSlam && f.alive) {
          f.stun(3, true);
          this.fx.frost(f.cx, f.cy);
        } else if (st.slamStun && f.alive && !f.isBossLike) f.stun(tableRule(this.core.run.enhancedPerks, Rule.SlamStun));
      }
      if (st.freezeSlam) audio.sfx('sfx_freeze');
      this.fx.quip(W / 2, 420, 'PEEL SLAM!', '#ffd23f', 90, -4);
    });
  }

  // ——— Passive weapons ———
  private peelScale(): number {
    return this.basePeelScale() * (this.core.heroes?.peelSize() ?? 1);
  }

  /** The peel's size from your smack reach (before a hero grows it). */
  private basePeelScale(): number {
    return 0.5 + (this.core.run.stats.radius - 26) / 130;
  }

  private syncCutters(): void {
    const n = this.core.run.stats.cutters;
    while (this.cutters.length < n) {
      const c = this.add.image(0, 0, 'cutter').setScale(0.8);
      this.cursorLayer.add(c);
      this.cutters.push(c);
    }
    while (this.cutters.length > n) this.cutters.pop()!.destroy();
  }

  /** Marinara's garlic aura (6 dmg/s) and Tarte Flambée's heat over a hovering foot (3), half as much again when enhanced. */
  private auraDps(p: Pizza, hovering: boolean): number {
    return (ruleOf(p, Rule.Aura) ?? 0) + (hovering ? (ruleOf(p, Rule.HoverAura) ?? 0) : 0);
  }

  private syncGarlic(): void {
    for (const g of this.garlicAuras) g.destroy();
    this.garlicAuras = [];
    for (const p of this.alivePizzas()) {
      const dps = this.core.run.stats.garlicDps + this.auraDps(p, true);
      if (dps <= 0) continue;
      const g = this.add.image(p.x, p.surfaceY - 120, 'glow').setTint(hasRule(p, Rule.HoverAura) ? 0xffa060 : 0xb8ff7a).setBlendMode(Phaser.BlendModes.ADD).setScale(2.2, 1.6).setAlpha(0.25);
      this.shadowLayer.add(g);
      this.garlicAuras.push(g);
    }
  }

  private passives(dt: number): void {
    const st = this.core.run.stats;
    // as momentum cools the automatic attacks look it: cutters spin slower and dim, auras fade, burns flicker less
    // (looks only: the orbit, and so the cutters' hit rate, is unchanged; their damage cools in dealDamage)
    const glow = this.core.momentum.glow();
    if (this.cutters.length) {
      this.cutterAngle += dt * 4.2;
      this.cutters.forEach((c, i) => {
        const a = this.cutterAngle + (i / this.cutters.length) * Math.PI * 2;
        const cx = this.peelPos.x + Math.cos(a) * 125;
        const cy = this.peelPos.y + Math.sin(a) * 85;
        c.setPosition(cx, cy).setRotation(c.rotation + dt * 18 * glow * glow).setAlpha(glow);
        for (const f of this.core.feet) {
          if (!f.hittable || f.distanceTo(cx, cy) > 30) continue;
          const cd = this.cutterCd.get(f) ?? 0;
          if (cd > this.core.clock.now) continue;
          this.cutterCd.set(f, this.core.clock.now + 0.35);
          this.core.combat.dealDamage(f, st.cutterDmg + st.damage * 0.4, { source: 'cutter', knock: 60, x: cx, y: cy });
          audio.sfx('sfx_slap_2', { volume: 0.35, rate: 1.6, throttle: 80 });
          this.fx.impact(cx, cy, false);
        }
      });
    }
    if (st.oliveRate > 0) {
      this.oliveT += dt;
      if (this.oliveT >= 1 / st.oliveRate) {
        this.oliveT = 0;
        const targets = this.core.feet.filter((f) => f.hittable && f.y > 150);
        const src = Phaser.Utils.Array.GetRandom(this.alivePizzas());
        if (targets.length && src) {
          const f = targets.sort((a, b) => b.y - a.y)[0];
          const o = this.add.image(src.x, src.surfaceY - 20, 'olive');
          this.fxLayer.add(o);
          audio.sfx('sfx_boing', { volume: 0.25, rate: 1.8, throttle: 100 });
          clockOf(this).tween({
            targets: o,
            x: f.cx,
            y: f.cy,
            angle: 720,
            duration: 300,
            ease: 'Quad.In',
            onComplete: () => {
              o.destroy();
              if (f.alive) {
                this.core.combat.dealDamage(f, st.oliveDmg + st.damage * 0.5, { source: 'olive', knock: 140 });
                this.fx.impact(f.cx, f.cy, false);
              }
            },
          });
        }
      }
    }
    this.garlicT += dt;
    const tickGarlic = this.garlicT >= 0.25;
    if (tickGarlic) this.garlicT = 0;
    const cheerers = this.core.feet.filter((c) => c.alive && c.has('cheer'));
    for (const c of cheerers) if (crand() < dt * 4) this.fx.party(c.cx, c.cy - 40, 2);
    for (const f of this.core.feet) {
      if (!f.alive) continue;
      f.cheer = cheerers.some((c) => c !== f && Math.abs(c.x - f.x) < 450) ? 0.2 : 0;
      if (!f.isBossLike) f.hurry = (this.core.hurryT > 0 ? this.core.hurryMult : 1) * this.core.kit.footPace(f);
      const t = f.target;
      f.slowAbove = t && !t.dead ? (ruleOf(t, Rule.SlowAbove) ?? 0) : 0;
      if (tickGarlic && t && !t.dead && f.y > t.surfaceY - 300 && Math.abs(f.x - t.x) < t.radius * 1.1) {
        const dps = st.garlicDps + this.auraDps(t, f.state === 'hover');
        if (dps > 0 && !f.phased) this.core.combat.dealDamage(f, dps * 0.25, { source: 'garlic', quiet: true });
      }
      // a held guard shield is burn-proof: it snuffs a burn out (one that caught while it was down included)
      if (f.burnT > 0 && f.alive && this.core.combat.guardBlocks(f)) {
        f.burnT = 0;
        f.burnAcc = 0;
        if (f.guardFx?.deflected()) this.fx.puff(f.cx, f.cy, 6);
      }
      if (f.burnT > 0 && f.alive) {
        f.burnAcc += f.burnDps * dt;
        if (crand() < dt * 14 * glow * glow) this.fx.burn(f.cx, f.cy + 20);
        if (f.burnAcc >= 4) {
          const d = f.burnAcc;
          f.burnAcc = 0;
          this.core.combat.dealDamage(f, d, { source: 'burn' });
        }
      }
      if (f.alive && f.has('stink') && t && !t.dead && (f.state === 'hover' || f.state === 'descend')) {
        f.stink += dt * 0.22;
        if (crand() < dt * 6) this.fx.stinkPuff(f.cx, f.cy + 40);
        if (f.stink >= 1) {
          f.stink = 0;
          this.fx.quip(t.x, t.surfaceY - 120, 'PEE-YEW!', '#b8e05a', 46);
          audio.sfx('sfx_squish', { rate: 0.7 });
          const removed = t.takeSlices(1, t.x);
          this.core.waveSlicesLost += removed.length;
          this.core.run.slicesLost += removed.length;
          if (t.dead) this.core.combat.pizzaDestroyed(t);
        }
      }
    }
    for (const g of this.garlicAuras) g.setAlpha((0.18 + Math.sin(this.nowT * 3) * 0.07) * glow); // real-time: the garlic aura's pulse (a look)
    for (const p of this.alivePizzas()) {
      const every = ruleOf(p, Rule.Regen);
      if (!every) continue;
      p.regenTimer += dt;
      if (p.regenTimer >= every) {
        p.regenTimer = 0;
        this.core.healPizza(p, 1);
        p.perkFired();
      }
    }
  }

  // ——— Controller ———
  private padInput(ev: { type: 'aim'; dx: number; dy: number } | { type: 'lane'; dir: number } | { type: 'smack' } | { type: 'slam' } | { type: 'pause' } | { type: 'mute' }): void {
    if (ev.type === 'pause') {
      if (this.core.paused) this.resume();
      else this.togglePause();
      return;
    }
    if (this.core.paused || this.core.over || this.core.inUpgrade || ui.modalOpen) return;
    if (ev.type === 'aim') {
      this.pointer.x = Phaser.Math.Clamp(this.pointer.x + ev.dx, 20, W - 20);
      this.pointer.y = Phaser.Math.Clamp(this.pointer.y + ev.dy, 20, H - 20);
      // aim assist: a gentle pull toward the nearest smackable foot
      const assist = save.settings.aimAssist;
      if (assist > 0) {
        const near = this.core.feet.filter((f) => f.hittable).map((f) => ({ f, d: Math.hypot(f.cx - this.pointer.x, f.cy - this.pointer.y) })).sort((a, b) => a.d - b.d)[0];
        if (near && near.d < 220) {
          this.pointer.x += (near.f.cx - this.pointer.x) * assist * 0.12;
          this.pointer.y += (near.f.cy - this.pointer.y) * assist * 0.12;
        }
      }
      this.pointer.lastMove = this.nowT; // real-time: the pointer's last move (input)
      this.pointer.touch = false;
      if (this.peelSlowT <= 0) Object.assign(this.peelPos, { x: this.pointer.x, y: this.pointer.y });
    } else if (ev.type === 'lane') {
      // lane mode: pick a pizza; Smack hits the lowest foot above it
      const ps = [...this.alivePizzas()].sort((a, b) => a.x - b.x);
      if (!ps.length) return;
      let i = ps.findIndex((p) => Math.abs(p.x - this.pointer.x) < 5);
      i = i < 0 ? Math.floor(ps.length / 2) : Phaser.Math.Clamp(i + ev.dir, 0, ps.length - 1);
      this.pointer.x = ps[i].x;
      this.pointer.y = ps[i].surfaceY - 200;
      Object.assign(this.peelPos, { x: this.pointer.x, y: this.pointer.y });
    } else if (ev.type === 'smack') {
      if (save.settings.aimScheme === 'lane') {
        const ps = [...this.alivePizzas()].sort((a, b) => Math.abs(a.x - this.pointer.x) - Math.abs(b.x - this.pointer.x));
        const lane = ps[0];
        const low = this.core.feet.filter((f) => f.hittable && lane && Math.abs(f.x - lane.x) < lane.radius * 1.2).sort((a, b) => b.y - a.y)[0];
        if (low) {
          Object.assign(this.peelPos, { x: low.cx, y: low.cy });
          this.smack(low.cx, low.cy);
          return;
        }
      }
      this.smack(this.peelPos.x, this.peelPos.y);
    } else if (ev.type === 'slam') this.peelSlam();
    else if (ev.type === 'mute') {
      updateSettings({ muted: !save.settings.muted });
      ui.hud.syncMute();
    }
  }

  // ——— Onboarding ———
  /** A first-time card; `after` runs once it's closed (or straight away if it isn't shown). */
  private introCard(id: 'kinds' | 'swap' | 'freshness' | 'phases' | 'mini' | 'events' | 'golden' | 'tiers' | 'rebake', after?: () => void): void {
    if (save.seenIntros.includes(id) || (id === 'freshness' && this.core.run.heatDef.freshness <= 0)) {
      after?.();
      return;
    }
    save.seenIntros.push(id);
    persist();
    // in the shop nothing is running: the card just opens over it
    if (this.core.inUpgrade) {
      ui.intro(id, () => after?.());
      return;
    }
    this.fightCard((closed) => {
      const el = ui.intro(id, () => {
        after?.();
        closed();
      });
      return () => el.querySelector<HTMLButtonElement>('.row .btn')?.click();
    });
  }

  /** The card pausing the fight (an intro card or a phase card): Esc presses its OK. */
  private cardOk: (() => void) | null = null;
  /** Cards waiting for the one on screen to close (a mini-boss and the boss changing phase on the same smack). */
  private cardQueue: (() => void)[] = [];

  /** Pause the fight for a card, one at a time. `open` shows it, calls `closed` once it's dismissed (after its own
   *  follow-up, so a card that leads to another keeps the fight paused) and returns a function that presses its OK. */
  private fightCard(open: (closed: () => void) => () => void): void {
    if (this.cardOk) {
      this.cardQueue.push(() => this.fightCard(open));
      return;
    }
    this.core.paused = true;
    this.scene.pause();
    audio.duck(0.45);
    let done = false;
    this.cardOk = () => {};
    this.cardOk = open(() => {
      if (done) return;
      done = true;
      this.cardOk = null;
      const next = this.cardQueue.shift();
      if (next) {
        next();
        if (this.cardOk) return;
      }
      if (this.core.over) return;
      this.core.paused = false;
      this.scene.resume();
      audio.duck(1);
    });
  }

  /** The run is ending with a card up (the last pizza fell on the same frame a phase card opened): forget the card
   *  and its queue, and let the scene run again, so the game over plays out. */
  private dropCards(): void {
    if (!this.cardOk && !this.cardQueue.length) return;
    this.cardOk = null;
    this.cardQueue = [];
    this.core.paused = false;
    if (this.scene.isPaused()) this.scene.resume();
    audio.duck(1);
  }

  /** A boss reached a new phase (Arena). The first time a player meets it, a card pauses the fight to show what
   *  to hit, then a short banner; after that (or with phase cards off), the explained banner. */
  phaseBanner(f: Foot, name: string, info: string): void {
    // (an extra of a boss changes phase quietly: its own bar shows it)
    if (f !== this.core.bossFoot && f !== this.core.miniFoot && f.brain.extraBoss) return;
    if (!this.phaseCard(f, () => f.alive && this.banner(`PHASE ${f.phase}`, name, 'phase'))) this.banner(`PHASE ${f.phase}`, name, 'phase', info);
  }

  /** Show this boss phase's card if the player hasn't seen it (and hasn't turned the cards off). `after` runs once
   *  it's closed. False (and `after` doesn't run) when there's no card to show. */
  private phaseCard(f: Foot, after: () => void): boolean {
    if (!phaseCardsOn() || this.core.over || !f.alive || (f !== this.core.bossFoot && f !== this.core.miniFoot)) return false;
    const id = f.type.id;
    const phase = f.phase;
    const key = phaseSeenKey(id, phase);
    if (save.seenIntros.includes(key)) return false;
    const card = phaseCardFor(id, phase, this.director.phaseCount(f), this.core.run.heat);
    if (!card) return false;
    this.fightCard((closed) => {
      // (a card waiting in line for a boss that has gone since: skip it, still unseen)
      if (!f.alive || this.core.over) {
        queueMicrotask(closed);
        return () => {};
      }
      if (!save.seenIntros.includes(key)) save.seenIntros.push(key);
      persist();
      const c = ui.phaseCard(card, (off) => {
        if (off && phaseCardsOn()) {
          save.seenIntros.push(PHASE_CARDS_OFF);
          persist();
        }
        after();
        closed();
      });
      return c.ok;
    });
    return true;
  }

  // ——— Frame ———
  /** One fixed step of the world: `real` seconds (1/60) of the frame's time, slowed by hit-stop, slow-mo and Speed
   *  Force into the world's `dt` (the step the feet, the perks, the fights and the game clock move on). */
  private worldStep(real: number): void {
    // (the lane caches are per step)
    this.core.frameNo++;
    for (const f of this.core.feet) f.beginStep();
    let scale = 1;
    if (this.core.hitStop > 0) {
      this.core.hitStop -= real;
      scale = 0.06;
    }
    if (this.core.slowMo > 0) {
      this.core.slowMo -= real;
      scale = Math.min(scale, 0.3);
      this.tweens.timeScale = 0.4 * this.tweenBase;
      if (this.core.slowMo <= 0) this.tweens.timeScale = this.tweenBase;
    }
    // Speed Force (The Flashfoot) slows the world, not the peel
    if (!this.core.paused && !this.core.inUpgrade) scale = Math.min(scale, this.core.heroes.worldScale());
    const dt = real * scale;
    if (!this.core.paused && !this.core.over) this.heroUpdate(real);
    // peel: stunned, slowed (trails the pointer) or free
    if (this.peelStunT > 0) {
      this.peelStunT -= real;
      if (this.peelStunT <= 0) this.peel.clearTint();
    }
    if (this.peelSlowT > 0) {
      this.peelSlowT -= real;
      this.peelPos.x += (this.pointer.x - this.peelPos.x) * Math.min(1, real * 2.5);
      this.peelPos.y += (this.pointer.y - this.peelPos.y) * Math.min(1, real * 2.5);
      this.peel.setTint(0xa8dcff);
      if (this.peelSlowT <= 0 && this.peelStunT <= 0) this.peel.clearTint();
    } else {
      this.peelPos.x = this.pointer.x;
      this.peelPos.y = this.pointer.y;
    }
    if (this.core.hurryT > 0) this.core.hurryT -= dt;
    // the game clock moves with the world (between waves and after the run too, so what's in the air lands or goes)
    if (!this.core.paused) this.core.clock.tick(dt);
    if (!this.core.paused && !this.core.over && !this.core.inUpgrade) {
      this.core.waves.spawnTick(dt);
      this.core.lanes.laneTick(dt);
      for (const p of this.core.pizzas) if (p.tickFreeze(dt)) this.recompute();
      for (const f of this.core.feet) if (f.alive) f.update(dt, 1);
      this.director.update(dt);
      this.core.feet = this.core.feet.filter((f) => f.state !== 'gone');
      this.feetLayer.sort('y');
      this.passives(dt);
      // the STATS tab's pace: real seconds with a foot on the table to smack
      let n = 0;
      if (this.core.waveActive) {
        for (const f of this.core.feet) if (f.hittable) n++;
        if (n) this.core.tally.tick(real, n);
      }
      // momentum drains through the whole wave unless the player can't smack (a window open, the peel stunned): it used
      // to hold whenever no foot was hittable and through every kill's hit-stop, and a stacked build kills so fast that
      // it barely ever drained. A gap with nothing on the table costs nothing (there's nothing for the toppings to hit),
      // and one smack when feet arrive brings it back.
      this.core.momentum.tick(real, this.core.waveActive && !this.core.over && !ui.modalOpen && this.peelStunT <= 0);
      this.momentumTip();
      this.core.perkKit.update(dt);
      this.peelTick(dt);
      this.throws.update(dt);
      this.core.outbreak.update(dt);
      if (this.core.waveActive) this.core.kit.tick(dt, real);
      if (this.core.run.combo > 0) {
        this.core.run.comboTimer -= dt;
        if (this.core.run.combo > 0 && this.core.run.comboTimer <= 0) this.core.run.combo = 0;
      }
      this.core.waves.checkWaveEnd();
    }
  }

  update(_time: number, deltaMs: number): void {
    // dev: the hitbox overlay draws every live target's hit area and recent smacks
    if (smackLog.overlay && !this.hitboxes) this.hitboxes = new HitboxOverlay(this);
    this.hitboxes?.draw(this.core.clickables);
    this.sweepClickables(Math.min(0.05, deltaMs / 1000));
    const real = Math.min(0.05, deltaMs / 1000);
    this.nowT += real;
    this.backdrop.update(real);
    contentFx.tick(this, real);
    pad.poll(real);
    ui.hud.setFps(this.game.loop.actualFps);
    // the run clock: real time (not slow-mo), and the scene doesn't update while paused or with the tab hidden
    if (!this.core.over && !this.timerStopped) {
      // kept in whole microseconds (the frame's timestamp has sub-millisecond precision), shown to the millisecond
      this.core.run.elapsedUs += Math.round(Math.min(250, deltaMs) * 1000);
      this.core.run.elapsed = this.core.run.elapsedUs / 1e6;
      ui.hud.setTime(this.core.run.elapsed);
    }
    // the world moves on whole fixed steps, 60 a second (docs/core-split-plan.md, stage 2: Tron's decision 1): the
    // frame's real time goes into the accumulator and comes out as steps, so every machine (and the sim) plays the
    // same steps whatever its frame rate. The feet are drawn between their last two steps.
    for (const f of this.core.feet) f.endBetween();
    this.stepAcc = Math.min(this.stepAcc + real, STEP_SEC * 4);
    while (this.stepAcc >= STEP_SEC - STEP_EPS) {
      this.stepAcc = Math.max(0, this.stepAcc - STEP_SEC);
      this.worldStep(STEP_SEC);
    }
    if (this.lerpFeet) {
      const k = Math.min(1, this.stepAcc / STEP_SEC);
      for (const f of this.core.feet) f.drawBetween(k);
    }
    const touchIdle = this.pointer.touch && this.nowT - this.pointer.lastMove > 0.5; // real-time: the pointer's last move (input)
    this.peel.setPosition(this.peelPos.x, this.peelPos.y).setVisible(!this.core.inUpgrade && !this.core.over && !touchIdle);
    this.lookFx?.tick(real);
    this.peelTrailTick();
    for (const p of this.core.pizzas) {
      let best: Foot | null = null;
      let threat = 0;
      for (const f of this.core.feet) {
        if (!f.alive || f.target !== p) continue;
        const t = Phaser.Math.Clamp((f.y - 300) / (p.surfaceY - 300), 0, 1);
        if (t > threat) {
          threat = t;
          best = f;
        }
      }
      p.update(real, best ? best.x : null, threat);
      if (threat > 0.75 && crand() < real * 2) this.fx.sweatDrop(p.x + (crand() - 0.5) * 60, p.surfaceY - 30);
    }
    // the tips counter fades while a foot is behind it
    ui.hud.setCoinFade(this.core.feet.some((f) => f.alive && f.x > 1460 && f.y < 520));
    // …and the NEW FOOT card (bottom-left) while one comes down over the left of the table
    // (and while a boss prop is down there, e.g. a grabbing hand or a dino)
    {
      const cr = this.game.canvas.getBoundingClientRect();
      ui.hud.setBossFade(cr.left + (this.peelPos.x / W) * cr.width, cr.top + (this.peelPos.y / H) * cr.height);
    }
    ui.hud.setNewFootFade(this.core.feet.some((f) => f.alive && f.x < 640 && f.y > 380) || this.core.clickables.some((c) => c.x < 700 && c.y > 380 && c.alive()));
    const r = this.core.run;
    ui.hud.setScore(r.score);
    if (this.displayCoins > r.coins) this.displayCoins = r.coins;
    ui.hud.setCoins(this.core.inUpgrade ? r.coins : Math.round(this.displayCoins));
    ui.hud.setCombo(r.combo, r.comboMult(), r.comboTimer / (COMBO_BASE_WINDOW + r.stats.comboBonus));
    const ab = this.core.ability;
    if (!ab || usesMeter(ab)) ui.hud.setSuper(r.super);
    else ui.hud.setSuper(this.core.peelBus.clockFill() ?? 0);
    ui.hud.setMomentum(this.core.momentum.value);
    if (ab && ab.kind !== 'active') this.slamHinted = true;
    if (r.super >= 1 && !this.slamHinted && this.core.waveActive) {
      this.slamHinted = true;
      ui.hud.toast(null, 'PEEL SLAM READY!', pad.active ? 'Press X to smack every foot at once' : 'Press SPACE or tap the SLAM button to smack every foot at once');
      audio.sfx('sfx_combo', { rate: 1.4 });
    }
  }

  /** The first time momentum runs low in a save (with automatic damage worth mentioning): a one-off tip. */
  private momentumTip(): void {
    if (this.core.momentum.value >= MOMENTUM.tipBelow || this.core.autoDealt < 100 || this.core.autoDealt < this.core.allDealt * 0.1) return;
    if (save.seenIntros.includes(MOMENTUM_TIP)) return;
    save.seenIntros.push(MOMENTUM_TIP);
    persist();
    ui.hud.toast(null, 'THE OVEN’S COOLING!', 'Your toppings cool off when you stop smacking. Keep swinging to keep the oven hot: smack every few seconds and they stay at full!');
    audio.sfx('sfx_combo', { rate: 0.8 });
  }

  // ——— Pause / game over ———
  private onKey(e: KeyboardEvent): void {
    const k = e.key.toLowerCase();
    pad.usedMouse();
    // a card pausing the fight: Esc (or P) presses its OK; nothing else reaches the game
    if (this.cardOk) {
      // (Enter on a focused button already presses that button)
      const onBtn = document.activeElement instanceof HTMLButtonElement && !!document.activeElement.closest('.screen');
      if (k === 'escape' || k === 'p' || (k === 'enter' && !onBtn)) {
        e.preventDefault();
        this.cardOk();
      }
      return;
    }
    if (k === 'escape' || k === 'p') {
      if (this.core.paused) this.resume();
      // in the shop, Esc opens the pause menu (unless something, like an intro card, is open over it)
      else if (!this.core.inUpgrade || ui.isTop(this.shopEl ?? this.actEl)) this.togglePause();
    } else if (k === ' ' || k === 'spacebar') {
      e.preventDefault();
      this.peelSlam();
    } else if (k === 'm') {
      updateSettings({ muted: !save.settings.muted });
      ui.hud.syncMute();
    }
  }

  private pauseEl: HTMLElement | null = null;

  private togglePause(force = false): void {
    if (this.core.over || (this.core.paused && !force)) return;
    // the shop and ACT COMPLETE can pause too (⚙ button or Esc), but only from the screen itself
    const inShop = this.core.inUpgrade;
    if (inShop && !this.core.shop.cur && !this.actEl) return;
    if (inShop && !ui.isTop(this.shopEl ?? this.actEl)) return;
    this.core.paused = true;
    this.scene.pause();
    ui.setPlaying(false);
    audio.duck(0.45);
    // leaving keeps the run: from the shop exactly as it is, mid-wave from the shop before this wave
    // (nothing is saved until wave 1 or the act's first wave is cleared)
    const canLeave = inShop || !!save.run;
    const leaveNote = this.actEl && !this.core.shop.cur
      ? 'Save & Menu keeps this run: Continue on the title screen brings you back here.'
      : inShop
      ? 'Save & Menu keeps this run: pick it up from this shop with Continue on the title screen.'
      : canLeave
        ? `Save & Menu keeps this run, but this wave starts over: Continue puts you back in the shop before wave ${this.core.run.wave}.`
        : 'Clear this wave to be able to save and leave. Quitting ends the run.';
    this.pauseEl = ui.pause({
      inShop,
      leaveNote,
      leave: canLeave ? () => this.leaveRun() : null,
      resume: () => this.resume(),
      toppings: () => ui.yourToppings(this.core.shop.yourToppings(), this.core.run.wave, () => this.statsView()),
      toppingCount: this.core.shop.yourToppings().filter((y) => y.back === null).length,
      settings: () => {
        if (this.pauseEl) ui.close(this.pauseEl);
        this.pauseEl = null;
        ui.settings(() => {
          this.registry.set('traitIcons', save.settings.traitIcons);
          for (const f of this.core.feet) f.syncIcons();
          this.core.paused = false;
          this.togglePause(true);
        }, true);
      },
      quit: () => {
        ui.closeAll();
        this.scene.resume();
        this.core.paused = false;
        this.gameOver(true);
      },
      backLabel: this.actEl && !this.core.shop.cur ? 'BACK' : undefined,
      act: actName(actOf(Math.max(1, this.core.run.wave))),
      wave: this.core.run.wave,
      score: this.core.run.score,
    });
  }

  private resume(): void {
    if (!this.core.paused) return;
    // close the pause menu (and settings) but never the shop under it
    ui.closeAll(this.core.inUpgrade ? (this.shopEl ?? this.actEl) : null);
    this.pauseEl = null;
    this.core.paused = false;
    this.scene.resume();
    ui.setPlaying(!this.core.inUpgrade);
    audio.duck(this.core.inUpgrade ? 0.55 : 1);
  }

  /** Back to the title screen without ending the run: Continue there picks it up from its last shop. */
  private leaveRun(): void {
    // the shop, or ACT COMPLETE (its clock has kept running since it was saved)
    if (this.core.inUpgrade && (this.core.shop.cur || this.actEl)) this.saveRun();
    this.dropCards();
    this.core.over = true;
    this.leaving = true;
    this.core.tracker.flush();
    this.core.waveActive = false;
    // the scene is still whole here, so the bosses tidy up properly: the Last Slice's smack and slam
    // overrides, pistons, statues, possession
    this.director.clear();
    this.throws.clear();
    this.core.kit.hide();
    this.core.inUpgrade = false;
    this.core.shop.cur = null;
    this.shopEl = null;
    ui.closeAll();
    ui.setPlaying(false);
    ui.hud.setBoss(null);
    ui.hud.tutorial(false);
    this.core.paused = false;
    this.scene.resume();
    audio.stop('music', 400);
    audio.duck(1);
    this.cameras.main.fadeOut(350, 18, 10, 6);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Menu'));
  }

  private secondChanceCost(): number {
    return 80 * 2 ** this.core.run.secondChances;
  }

  /** Replay the wave you lost with 3 pizzas at half slices. */
  private useSecondChance(): void {
    const cost = this.secondChanceCost();
    if (save.crusts < cost) return;
    save.crusts -= cost;
    this.core.run.secondChances++;
    persist();
    ui.closeAll();
    this.core.over = false;
    const dead = [...this.core.pizzas].sort((a, b) => b.maxSlices - a.maxSlices).slice(0, 3);
    for (const p of dead) {
      p.revive(Math.ceil(p.maxSlices / 2));
      p.setFresh(Math.max(p.fresh, 4));
    }
    for (const f of this.core.feet) if (f.alive) f.escape();
    this.director.clear();
    this.core.bossFoot = null;
    this.core.miniFoot = null;
    this.core.bossBar2 = null;
    this.core.clickables = [];
    this.possess(null);
    this.recompute();
    ui.setPlaying(true);
    audio.duck(1);
    ui.hud.banner('SECOND CHANCE', `Wave ${this.core.run.wave} again`, 'loc');
    const w = this.core.run.wave;
    this.core.clock.after(1800, () => this.core.waves.beginWave(w));
    const loc = locationFor(w);
    audio.music(this, isBossWave(w) ? bossMusic(backdropFor(w) as ArenaId) : LOCATION_MUSIC[loc], 800);
  }

  /** The finale's ending has played this run (the victory screen follows it). */
  private endingShown = false;

  /** The ACT COMPLETE (or endless victory) screen, while it's up: the pause menu works over it. */
  private actEl: HTMLElement | null = null;

  /** An act's last boss is down: celebrate, then keep going (to the boss shop) or bank the run. The clock keeps running, as in the shop. */
  private actComplete(n: number): void {
    if (this.core.over) return;
    this.core.inUpgrade = true;
    ui.setPlaying(false);
    audio.duck(0.55);
    audio.sting('music_act', 0.9);
    const r = this.core.run;
    const act = actOf(n);
    const from = r.actFrom ?? { wave: actStartWave(n), elapsed: 0, feet: 0, slices: 0 };
    const boss = FOOT_BY_ID[bossFor(n)];
    const next = actOf(n + 1);
    this.actEl = ui.actComplete({
      act,
      name: actName(act),
      acts: ACT_COUNT,
      loop: loopOf(n),
      kicker: boss ? `${titleCase(boss.name).toUpperCase()} DEFEATED` : 'ACT COMPLETE',
      time: fmtTime(r.elapsed - from.elapsed),
      feet: r.feetSmacked - from.feet,
      slices: r.slicesLost - from.slices,
      crusts: r.crustsEarned(this.core.figOnTable()),
      nextLabel: actLabel(next),
      keepGoing: () => {
        if (!this.actEl || this.core.paused) return;
        ui.close(this.actEl);
        this.actEl = null;
        this.core.shop.open(true);
      },
      bank: () => {
        if (!this.actEl || this.core.paused) return;
        this.actEl = null;
        this.gameOver(true, false, true);
      },
      pause: () => this.togglePause(),
    });
    this.saveRun();
  }

  /** The journey's end: the full victory. The clock stops; endless runs can keep going (the journey again, harder). */
  private victory(): void {
    if (this.core.over) return;
    this.core.inUpgrade = true;
    ui.setPlaying(false);
    const r = this.core.run;
    // the Sole Proprietor Unbound's fall plays the ending first (the first time through the journey)
    if (bossFor(r.wave) === 'soleunbound' && loopOf(r.wave) === 0 && !this.endingShown) {
      this.endingShown = true;
      this.timerStopped = true;
      playEnding(this, () => this.victory());
      return;
    }
    audio.stop('music', 600);
    this.time.delayedCall(300, () => audio.sting('music_victory', 1));
    this.timerStopped = true;
    const secs = r.elapsed;
    const finalBoss = FOOT_BY_ID[bossFor(r.wave)];
    const el = ui.victory({
      kicker: finalBoss ? `${titleCase(finalBoss.name).toUpperCase()} DEFEATED` : 'JOURNEY COMPLETE',
      acts: ACT_COUNT,
      score: r.score,
      time: fmtTime(secs),
      feet: r.feetSmacked,
      bosses: r.bossesBeaten.length,
      heat: r.heatDef.name,
      crusts: r.crustsEarned(this.core.figOnTable()),
      legend: this.endingShown,
      bank: () => {
        this.actEl = null;
        this.gameOver(true, true);
      },
      keepGoing: r.endless
        ? () => {
            // once only (a double click or pad press lands while the screen fades out)
            if (!this.actEl || this.core.paused) return;
            ui.close(el);
            this.actEl = null;
            this.timerStopped = false;
            this.core.shop.open(true, undefined, 'ENDLESS MODE · STOCK UP');
          }
        : null,
    });
    // endless: the run goes on, so it saves here and the pause menu works over the screen
    if (r.endless) {
      this.actEl = el;
      this.saveRun();
    }
  }

  /** Note the peels owned and every locked goal's progress as the run begins. */
  private beginRunGoals(): void {
    const r = this.core.run;
    r.startPeels = [...save.peels];
    r.goalStart = {};
    for (const d of PEELS) if (d.progress && !hasPeel(d.id)) r.goalStart[`peel:${d.id}`] = d.progress()[0];
    // (a goal whose pizza is yours already, by its other route, has nothing left to win)
    for (const m of MILESTONES) if (!save.milestones.includes(m.id) && !(m.pizza && save.unlockedPizzas.includes(m.pizza))) r.goalStart[`ms:${m.id}`] = milestoneProgress(m.id)[0];
  }

  /** Everything this run unlocked or moved closer, for the "Unlocked this run" screen. */
  private runSummary(crusts: number, victory: boolean): RunSummary {
    const r = this.core.run;
    const start = new Set(r.startPeels ?? save.peels);
    const peels = save.peels.filter((id) => !start.has(id) && PEEL_BY_ID[id]).map((id) => ({ id, name: PEEL_BY_ID[id].name, shiny: !!PEEL_BY_ID[id].shiny, how: PEEL_BY_ID[id].how }));
    const goals: RunSummary['goals'] = [];
    for (const d of PEELS) {
      const was = r.goalStart[`peel:${d.id}`];
      if (was === undefined || !d.progress || hasPeel(d.id)) continue;
      const [have, need] = d.progress();
      if (have > was) goals.push({ kind: 'peel', id: d.id, name: d.name, have, need });
    }
    for (const m of MILESTONES) {
      const was = r.goalStart[`ms:${m.id}`];
      if (was === undefined || save.milestones.includes(m.id) || (m.pizza && save.unlockedPizzas.includes(m.pizza))) continue;
      const [have, need] = milestoneProgress(m.id);
      const pz = m.pizza ? PIZZA_BY_ID[m.pizza] : null;
      // milestones without a pizza prize (crusts only) have no portrait, so they're left out of GETTING CLOSER
      if (have > was && pz) goals.push({ kind: 'pizza', id: pz.id, name: `${pz.name}: ${m.name}`, have, need });
    }
    // closest to done first
    goals.sort((a, b) => b.have / b.need - a.have / a.need);
    return {
      victory,
      crusts,
      pizzas: r.newUnlocks.filter((id) => PIZZA_BY_ID[id]).map((id) => ({ id, name: PIZZA_BY_ID[id].name, why: r.unlockWhy[id] ?? 'Unlocked' })),
      peels,
      milestones: r.milestonesHit.map((id) => MILESTONES.find((m) => m.id === id)).filter((m): m is (typeof MILESTONES)[number] => !!m).map((m) => ({ name: m.name, pizza: m.pizza ? PIZZA_BY_ID[m.pizza]?.name : undefined })),
      goals: goals.slice(0, 6),
    };
  }

  private gameOver(quit = false, victory = false, banked = false): void {
    if (this.core.over) return;
    this.dropCards();
    this.actEl = null;
    this.core.over = true;
    this.core.waveActive = false;
    this.throws.clear();
    this.core.kit.hide();
    this.core.inUpgrade = false;
    this.core.run.combo = 0;
    ui.closeAll();
    ui.setPlaying(false);
    ui.hud.setBoss(null);
    ui.hud.tutorial(false);
    this.director.clear();
    const r = this.core.run;
    if (!quit) {
      this.core.slowMo = 1.2;
      audio.stop('music', 600);
      audio.sfx('sfx_gameover');
      this.time.delayedCall(900, () => audio.sting('music_gameover', 0.9));
    } else audio.stop('music', 400);
    for (const f of this.core.aliveFeet()) this.core.clock.after(Math.random() * 600, () => f.alive && f.escape());
    const canSecond = !quit && !victory && !banked && this.core.run.heat !== 'inferno' && save.crusts >= this.secondChanceCost();
    const finish = () => {
      // the run really ends here, not before the Second Chance choice (taking it keeps the hero going)
      this.core.tracker.emit('runEnd', { victory });
      this.core.heroes.shutdown();
      // bosses and events were banked as they happened; the score and waves pay out now
      const crusts = r.crustsEarned(this.core.figOnTable());
      // records are per heat, by wave (to 100); the retired wave-31 starts (dev only now) don't write any
      const best = save.best[r.heat] ?? { score: 0, wave: 0 };
      const newBest = !r.act2Start && r.score > best.score;
      if (!r.act2Start) save.best[r.heat] = { score: Math.max(best.score, r.score), wave: Math.max(best.wave, r.wave) };
      save.crusts += r.endCrusts(this.core.figOnTable());
      save.runs++;
      this.core.perkKit.runEnd(victory);
      if (r.score > save.bestScore) save.bestScore = r.score;
      if (r.wave > save.bestWave) save.bestWave = r.wave;
      // the wave you went out on counts as reached (as it always has), so milestones come after the bests
      this.core.shop.checkMilestones();
      // peels earned on the last wave show on the summary
      checkPeelAchievements();
      save.tutorialDone = true;
      save.run = null;
      persist();
      return { crusts, newBest };
    };
    const secs = r.elapsed;
    // the end-of-run screens come up in real time (the run is over: nothing here is play)
    this.time.delayedCall(quit ? 200 : 2000, /* visual-only: the run summary and game-over screens (ui.gameOver is a DOM screen) */ () => {
      audio.duck(0.6);
      const restart = (data: GameStart) => {
        ui.closeAll();
        this.cameras.main.fadeOut(350, 18, 10, 6);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart(data));
      };
      const show = () => {
        const { crusts, newBest } = finish();
        // what this run unlocked comes first, then the run's stats
        ui.runSummary(this.runSummary(crusts, victory), () => stats(crusts, newBest));
      };
      const stats = (crusts: number, newBest: boolean) => {
        ui.gameOver({
          score: r.score,
          wave: r.wave,
          feet: r.feetSmacked,
          combo: r.bestCombo,
          bosses: r.bossesBeaten.length,
          crusts,
          newBest,
          heat: r.heatDef.name,
          location: BACKDROPS[backdropFor(Math.max(1, r.wave))].name,
          act: actName(actOf(Math.max(1, r.wave))),
          banked,
          secondChanceRun: r.secondChances > 0,
          time: fmtTime(secs),
          affordable: PIZZAS.filter((p) => p.route === Route.Pizzeria && !save.unlockedPizzas.includes(p.id) && p.cost <= save.crusts && legendGate(p).open)
            .sort((a, b) => a.cost - b.cost)
            .map((p) => p.id),
          next: nextLockedPizza(PIZZAS),
          victory,
          again: () => restart({ lineup: randomLineup(save.meta.table ? 4 : 3), heat: r.heat, endless: r.endless, endlessPlus: endlessPlus.on }),
          menu: () => {
            ui.closeAll();
            this.scene.start('Menu');
          },
          pizzeria: () => {
            ui.closeAll();
            ui.pizzeria(() => this.scene.start('Menu'));
          },
        });
      };
      if (canSecond) {
        ui.secondChance({
          wave: r.wave,
          cost: this.secondChanceCost(),
          bank: save.crusts,
          nextCost: this.secondChanceCost() * 2,
          use: () => this.useSecondChance(),
          decline: () => {
            ui.closeAll();
            show();
          },
        });
      } else show();
    });
  }
}
