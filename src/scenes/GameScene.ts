import { bindClock, tweenAliases } from '../core/clock';
import { Game, type GameHost, type GameLook } from '../core/game';
import { heroKitHost, outbreakHost, perkKitArena, perkKitHost, runView, throwsHost, toppingKitHost } from '../core/hosts';
import { rng } from '../core/rng';
import { Throws } from '../core/throws';
import type { Olive } from '../core/passives';
import { SUMMONED } from '../core/waves';
import type { Clickable } from '../core/clickables';
import Phaser from 'phaser';
import { BACKDROPS, type ArenaId, type BackdropId } from '../art/backdrops';
import { COMBO_BASE_WINDOW, H, PIZZA_Y, W } from '../config';

import { HEAT_BY_ID, type HeatId } from '../data/difficulty';
import { FEET, FOOT_BY_ID, OUCH } from '../data/feet';
import { META_BY_ID, MILESTONES, setupOf } from '../data/meta';
import { pizzeriaText } from '../game/shopText';
import { readSource, type SourceKey } from '../effects/source';
import { Setup, Trick } from '../effects';
import { PIZZAS, PIZZA_BY_ID } from '../content/pizzaData';
import { setPerkWave } from '../data/perkWave';
import { buildView, topSrc, type BuildView, type Src, type TablePizza } from '../game/buildStats';
import { ACT_COUNT, BOSS_CREW, BOSS_MINION, MINI_ESCORT, JOURNEY_WAVES, actLabel, actName, actOf, actStartWave, waveInJourney } from '../data/stages';
import { Rarity, procOf } from '../data/upgrades';
import { UPGRADE_BY_ID } from '../content/toppingData';
import type { Arena } from '../game/arena';
import { ensurePropSprites, evictFootArt, footPortraitURL, pizzaPortraitURL, setArtWarmBusy, textureURL, texturesInUse, warmFootArt } from '../game/assets';
import { BackdropView } from '../game/BackdropView';
import { packedReady, prepareLive, preparePacked, releaseLive } from '../game/liveBackdrop';
import { loadAhead, loadScenes, sceneIn, scenesReady, waveScenes } from '../game/sceneLoad';
import { backdropPack, dropBackdropsExcept, prefetchPack } from '../game/packs';
import { bossAttached, bossPhased } from '../game/view/bosses/director';
import { BossViews } from '../game/view/bosses';
import '../game/view/bosses/fights';
import { afterLayout, measureHudKeepOut } from '../game/hudKeepOut';
import { phaseCardFor } from '../game/phaseCards';
import { eventsLook } from '../game/events';
import { Foot } from '../game/Foot';
import { Fx } from '../game/Fx';
import { Pizza, pizzaHooks } from '../game/Pizza';
import { ALIVE_SFX, aliveHooks } from '../game/pizzaAlive';
import { Projectiles } from '../game/projectiles';
import { endlessPlus, LOCATION_AMBIENCE, LOCATION_MUSIC, milestoneProgress, backdropFor, bossMusic, isBossWave, isMiniWave, locationFor, loopOf, waveInStage, footPool, type WavePlan, bossFor, miniFor } from '../game/Run';
import type { RunFlowLook, RunStart } from '../core/runFlow';
import { audio, bossSfx, heroSfx } from '../systems/audio';
import { setRunSmack } from '../game/smacks';
import { pad } from '../systems/gamepad';
import { nextLockedPizza, onSettingsChange, persist, save, updateSettings } from '../systems/save';
import { backdropsAnimated, peelsAnimated } from '../systems/graphics';
import type { RunSummary } from '../ui/shopTypes';
import { ui, fmtTime, setSellPrices } from '../ui/ui';
import { PEELS, PEEL_BY_ID, abilityPeel, applyPeelLook, hasPeel, isGreekGod, lookPeel, checkPeelAchievements, peelCanvas, peelFootId, peelThumbURL, placePeelReady, peelTrail, titleCase } from '../game/peels';
import type { PeelData } from '../data/peelDefs';
import { WAVES_PER_STAGE } from '../data/stages';
import { setSlamMode } from '../game/slamMode';
import { setRunHeat } from '../game/heatRules';
import { evictShieldArt, shieldDefOf } from '../game/guardShield';
import { abilityKindLabel, partOf, shieldNth, usesMeter } from '../game/abilities';
import { styleFor } from '../effects/looks';
import { levelEffect } from '../effects/procLevel';
import { randomLineup } from '../core/shop';
import { ToppingKit } from '../core/toppingKit';
import { ToppingView } from '../game/toppingView';
import { shopCardTotal, usualCards } from '../game/shopDeals';
import { pickWindow, rouletteWindow, slotsPrizeWindow } from '../ui/pickWindows';
import { legendGate, legendHeat } from '../game/legendary';
import { legendReveal } from '../ui/legendDeal';
import { tableCut } from '../ui/tableCut';
import { CRUMBLE_SFX, tableCrumble } from '../ui/tableCrumble';
import { SELL_SFX } from '../game/sellPrice';
import { PizzaPerkKit } from '../core/perkKit';
import { perkTextOf } from '../core/pizzaBorrow';
import { PERK_SFX, PerkView } from '../game/perkView';
import { LegendKit } from '../game/pizzaLegends';
import { contentFx } from '../game/contentFx';
import { evictLive, setLiveWarmBusy, styleLive, warmLive } from '../game/liveKit';
import { evictZombieArt } from '../game/zombieArt';
import { ZombieOutbreak } from '../core/outbreak';
import { OUTBREAK_SFX, OutbreakView } from '../game/outbreakView';
import { ECHO_IDS } from '../core/bosses/act2b';
import { agents as solepropAgents } from '../core/bosses/act10';
import '../content/styleLive';
import { playLook, type LookFx } from '../art/animatedLooks';
import { HeroDirector } from '../core/heroMoves';
import { HeroKitView, HeroMovesView } from '../game/heroView';
import { GodMovesView } from '../game/godView';
import { AbilityFx } from '../game/abilityFx';
import { LegendMoments } from '../game/legendMoments';
import { PeelFxBus } from '../game/peelFxEvents';
import { PeelBus } from '../game/peelBus';
import { Rule } from '../effects/rule';
import { hasRule } from '../game/perkRules';
import type { HeroLooks } from '../core/heroKit';
import { HeroTracker } from '../game/heroGoals';
import { addCanvas } from '../game/assets';
import { heroFeetLook } from '../game/heroFeetView';
// ——— Act 10 · Finale: the buyout (src/core/bosses/act10.ts's finaleState; the layers, src/game/finale.ts, run from src/game/view/acts/act10.ts) and the ending (src/game/ending.ts) ———
import { finaleCast, playEnding } from '../game/ending';
// ——— Nemesis stages: a hero peel swaps a stage for its nemesis (src/game/nemesis.ts) ———
import { nemesisOf, setNemesisPeel } from '../game/nemesis';
import { HitboxOverlay, describeNear, record, smackLog } from '../game/smackLog';
import { cpick, crand } from '../systems/cosmeticRandom';
import { Route } from '../data/pizzaNames';

/** In `save.seenIntros`: the momentum tip has been shown (once per save). */
const MOMENTUM_TIP = 'tip:momentum';

/** How a run starts (src/core/runFlow.ts). */
export type GameStart = RunStart;

/** Feet a boss or mini-boss brings on from outside the wave's pool: the ones its fight is known to call up (the
 * Phantom King's echoes, the Sole Proprietor's collection agents), its crew or escort (BOSS_CREW, MINI_ESCORT) and
 * any seen this session. */
function bossSummons(boss: string): string[] {
  const known = boss === 'phantomking' ? ECHO_IDS : boss === 'soleprop' ? solepropAgents() : [];
  return [...known, ...(BOSS_CREW[boss] ?? []), ...(MINI_ESCORT[boss] ?? []), ...(SUMMONED.get(boss) ?? [])];
}

export class GameScene extends Phaser.Scene implements Arena {
  fx!: Fx;
  /** The backdrop and its live layer (the Arena's: the finale's layers slot into it). */
  backdrop!: BackdropView;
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
  /** Thrown props (peel abilities and topping procs). */
  /** What the abilities and procs did, for their visuals to play (src/game/peelFxEvents.ts): a fresh one with each
   *  run's AbilityFx (the scene is reused, its old listeners must go with the old run). */
  private peelFx!: PeelFxBus;
  /** The meter abilities' own visuals (src/game/abilityFx.ts). */
  private abilityFx!: AbilityFx;
  /** The Legendary toppings' moments in a wave (src/game/legendMoments.ts; F.legendMoment fires one). */
  legendMoments!: LegendMoments;
  private lastPeelPos = { x: 0, y: 0 };
  /** The orbiting cutters' and the garlic auras' pictures (their places are the core's: src/core/passives.ts). */
  private cutters: Phaser.GameObjects.Image[] = [];
  private garlicAuras: Phaser.GameObjects.Image[] = [];
  /** The olives in flight, by their state. */
  private olives = new Map<Olive, Phaser.GameObjects.Image>();
  private grade!: Phaser.GameObjects.Rectangle;
  /** The fights' choreography: it plays their beats (src/game/view/bosses/), and live backdrops listen to it. */
  readonly bossViews = new BossViews(this);
  /** Dev: the hitbox overlay (src/game/smackLog.ts). */
  private hitboxes: HitboxOverlay | null = null;

  private start: GameStart = {};
  private tweensBound = false;
  /** Normal tween speed (the dev bot's time warp raises it). */
  tweenBase = 1;
  /** Save & Menu is on its way out of the run. */
  private leaving = false;
  /** The pointer's last press was a touch, and when it last moved (where it aims is the core's: Peel.pointer). */
  private touch = { on: false, lastMove: 0 };
  private displayCoins = 0;
  private nowT = 0;
  /** The ending's skip while it plays (the balance sim's bot presses it: src/devSim.ts clearWindows). */
  skipEnding: (() => void) | null = null;
  /** Draw the feet between their last two steps (the sim turns it off: its pictures stay where the state is). */
  lerpFeet = true;
  /** The one-time "PEEL SLAM READY!" toast has nothing left to say (a screen's flag: Surtr's sword caption sets it). */
  slamHinted = false;
  /** Seconds until the HUD's corner buttons are measured again (src/game/hudKeepOut.ts). */
  private keepOutT = 0;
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
    return this.core.peel.pos;
  }
  spawn(id: string, target?: Pizza | null, x?: number, o?: { offBoss?: boolean; free?: boolean }): Foot | null {
    return this.core.waves.spawn(id, target, x, o);
  }
  hitPizza(p: Pizza, slices: number, label: string, color = '#ff8a6a', o: { shield?: boolean } = {}): void {
    this.core.combat.hitPizza(p, slices, label, color, o);
  }
  stunPeel(sec: number, label: string): void {
    this.core.peel.stun(sec, label);
  }
  addClickable(c: Clickable): void {
    this.core.addClickable(c);
  }
  banner(big: string, small: string, kind: 'boss' | 'loc' | 'clear' | 'phase' = 'boss', desc?: string): void {
    // phase banners explain the move, so they stay up long enough to read (longer on Mild)
    const ms = desc ? (this.core.run.heat === 'mild' ? 4800 : 3800) : undefined;
    ui.hud.banner(big, small, kind, desc, ms);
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
  inWave(): boolean {
    return this.core.inWave();
  }

  slammedAt(): number {
    return this.core.peel.lastSlam;
  }
  possess(p: Pizza | null): void {
    // (a fight's timer after the scene has gone)
    if (!this.sys.isActive() && !this.sys.isPaused()) return;
    this.core.possess(p);
  }
  layoutPizzas(animate = true): void {
    this.core.shop.layoutPizzas(animate);
  }
  bossPhases(): number {
    return this.core.bossPhases();
  }
  heat(): HeatId {
    return this.core.run.heat;
  }
  isRetreating(): boolean {
    return this.core.retreating;
  }
  heroWallUp(): boolean {
    return Number(this.core.heroes.k.wv.lineUntil ?? 0) > this.now();
  }
  freezePerk(p: Pizza, sec: number): void {
    this.core.freezePerk(p, sec);
  }
  damageFoot(f: Foot, amount: number, label?: string): void {
    this.core.combat.damageFoot(f, amount, label);
  }

  // ——— The core's host and look (src/core/game.ts) ———
  /** What the core reaches that only the page has: the pictures, the content's hooks, the art, real time. */
  private gameHost(): GameHost<Foot, Pizza> {
    return {
      content: {
        parry: (f) => contentFx.parry(this, f),
        hit: (f, x, y, dealt, crit, source) => contentFx.hit(this, f, x, y, dealt, crit, source),
        spare: (f, source) => contentFx.spare(this, f, source),
        kill: (f) => contentFx.kill(this, f),
        steal: (f, n) => contentFx.steal(this, f, n),
        scorch: (f) => contentFx.scorch(this, f),
        stink: (f) => contentFx.stink(this, f),
        medic: (f, n) => contentFx.medic(this, f, n),
        slip: (f) => contentFx.slip(this, f),
        trip: (f) => contentFx.trip(this, f),
        zombieHeld: (f) => contentFx.zombieHeld(this, f),
        footTick: (f, dt) => contentFx.footTick(this, f, dt),
        abilityChanged: () => contentFx.abilityChanged(this),
      },
      modalOpen: () => ui.modalOpen,
      devError: (msg) => {
        if (import.meta.env.DEV) console.error(msg);
      },
      possess: (p) => this.possess(p),
      logSmack: (x, y, blocked, result) => this.logSmack(x, y, blocked, result),
      realNow: () => this.nowT, // real-time: the hero goals time the player, like the run timer
      makeFoot: (type, x, opts) => new Foot(this, this.feetLayer, this.shadowLayer, type, x, opts),
      wave: (n) => contentFx.wave(this, n),
      // (the card waits for the centre banner on screen to go: the core says how long, and slows the fight as it shows)
      newFootCard: (type, wait) => ui.hud.newFoot(footPortraitURL(type.id), type, type.mini ? 'NEW MINI-BOSS' : 'NEW FOOT', wait),
      placePeelNear: (where) => {
        if (!hasPeel(`place:${where}`) && (save.stageWaves[where] ?? 0) >= 6) void placePeelReady(`place:${where}`);
      },
      evictArt: (n) => this.evictArt(n),
      warmFeet: (n, plan) => this.warmFeet(n, plan),
      makePizza: (type, x, y, scale, slices) => new Pizza(this, this.pizzaLayer, type, x, y, scale, slices),
      // (its one caller is Pizza Slots' reels stopping: the prize was paid as the pull was made)
      realTimer: (ms, fn) => void window.setTimeout(/* visual-only: the slot reels' reveal on the shop's screen */ fn, ms),
      stageReady: (bd, retry) => {
        // the next wave's scenes (their code, loaded from the shop a stage ahead: src/game/sceneLoad.ts), and the next
        // stage's backdrop decoded from its pack
        const code = this.sceneGaveUp === bd ? [] : waveScenes(this.core.run.wave + 1).filter((id) => !sceneIn(id));
        if (!code.length && (bd === this.core.backdrop || this.packGaveUp === bd || packedReady(this, bd))) return true;
        if (this.packWait) return false;
        const el = this.shopEl!;
        const note = document.createElement('div');
        note.className = 'pack-wait';
        note.textContent = 'Loading the next stage…';
        note.style.cssText = 'position:absolute;left:50%;bottom:14px;transform:translateX(-50%);padding:6px 14px;border-radius:10px;background:#1d1422e6;color:#ffe9c7;font:600 15px Fredoka,system-ui,sans-serif;z-index:5;pointer-events:none';
        el.appendChild(note);
        this.packWait = true;
        void scenesReady(code, 15000)
          .then((ok) => {
            // (still not in after the wait: the backdrop before it stays on until it comes, src/game/BackdropView.ts)
            if (!ok) this.sceneGaveUp = bd;
            return preparePacked(this, bd, 15000);
          })
          .then(() => {
            this.packWait = false;
            // (its pack still not in after the wait: it's painted)
            this.packGaveUp = bd;
            note.remove();
            if (this.shopEl === el) retry();
          });
        return false;
      },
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
      bossBar: (f) => (f ? ui.hud.setBoss(f.type.name, f.hp / f.maxHp, this.core.director.phaseCount(f), f.phase) : ui.hud.setBoss(null)),
      bossBar2: (f) => (f ? ui.hud.setBoss2(f.type.name, f.hp / f.maxHp, this.core.director.phaseCount(f), f.phase) : ui.hud.setBoss2(null)),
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
        // (a run's first wave: its stage's scenes and the next's, loading from now; the shop asks after every wave)
        if (!was) void loadAhead(n);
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
        ui.hud.setBoss(f.type.name, f.hp / f.maxHp, this.core.director.phaseCount(f), f.phase);
      },
      miniArrived: (f) => {
        audio.sfx('sfx_miniboss');
        audio.duck(0.75);
        this.time.delayedCall(1500, () => !this.core.paused && audio.duck(1));
        ui.hud.setBoss(f.type.name, 1, this.core.director.phaseCount(f));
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
      prepareStage: (bd) =>
        this.time.delayedCall(500, () => this.core.inUpgrade && void Promise.all([preparePacked(this, bd), loadScenes([bd])]).then(() => this.core.inUpgrade && prepareLive(this, bd))),
      shopEntered: () => {
        // the scenes of this stage and the next (their code), from now: in long before they show
        void loadAhead(this.core.run.wave + 1);
        ui.setPlaying(false);
        audio.duck(0.55);
        this.displayCoins = this.core.run.coins;
      },
      shopOpened: (state) => {
        const shop = this.core.shop;
        // a pizza eaten: its crumble's sounds ready in case it's left that way
        if (state.table.some((p) => p.dead)) audio.preload(this, CRUMBLE_SFX);
        // (a sale's till)
        audio.preload(this, [SELL_SFX]);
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
          sellPizza: (i) => shop.sellPizza(i),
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
        this.legendMoments.waveStart([...Object.keys(this.core.run.owned), ...this.core.run.armed]);
      },
      crumbling: (ps) => tableCrumble(this.shopEl, ps.map((p) => ({ place: this.core.pizzas.indexOf(p), crust: p.type.crust }))),
      cutDown: (ps) => {
        // (the shop's tiles, before it redraws them; the table behind it too)
        tableCut(this.shopEl, ps.map((p) => this.core.pizzas.indexOf(p)));
        for (const p of ps) this.fx.impact(p.x, p.surfaceY - 20, true);
        audio.sfx('sfx_hero_slash', { volume: 0.85 });
        audio.sfx('sfx_phantomking_curse', { volume: 0.45 });
      },
      nudgeCounter: () => ui.nudgeCounter(this.shopEl!),
      pickWindow: (o) => void pickWindow(o),
      rouletteWindow: (o) => void rouletteWindow(o),
      slotsPrizeWindow: (o) => void slotsPrizeWindow(o),
      swapPicker: (o) => void ui.swapPicker(o),
      enhancePicker: (o) => void ui.enhancePicker(o),
      crownPicker: (o) => void ui.crownPicker(o),
      pizzaBought: (id, rarity) => ui.pizzaBought(id, rarity),
      appraised: (o) => ui.appraised(o),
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
      crusts: (n, x, y) => this.fx.coinFlight(x, y, n, ui.hud.coinTarget(), () => audio.sfx('sfx_coin', { throttle: 30 })),
      // ——— the step ———
      footStep: (f) => f.beginStep(),
      slowTweens: (on) => (this.tweens.timeScale = on ? 0.4 * this.tweenBase : this.tweenBase),
      sortFeet: () => this.feetLayer.sort('y'),
      momentumTip: () => {
        if (save.seenIntros.includes(MOMENTUM_TIP)) return;
        save.seenIntros.push(MOMENTUM_TIP);
        persist();
        ui.hud.toast(null, 'THE OVEN’S COOLING!', 'Your toppings cool off when you stop smacking. Keep swinging to keep the oven hot: smack every few seconds and they stay at full!');
        audio.sfx('sfx_combo', { rate: 0.8 });
      },
      styleLive: (f, dt) => styleLive(f, dt),
      shinyGlint: (f, dt) => {
        if (crand() < dt * 9) this.fx.glint(f.cx + (crand() - 0.5) * 90 * f.scale, f.cy + (crand() - 0.5) * 120 * f.scale);
      },
      // ——— the peel ———
      peelTint: (c) => (c === null ? this.peel.clearTint() : this.peel.setTint(c)),
      peelFx: (ev, d) => this.peelFx.emit(ev, d),
      abilityPlayed: (a, hits) => this.abilityFx.play(a, hits),
      procFired: (id) => this.legendMoments.proc(id),
      peelSlam: () => {
        const big = this.add.image(-400, 560, 'peel').setScale(3.2).setAngle(-90).setOrigin(0.5, 100 / 360);
        this.fxLayer.add(big);
        audio.sfx('sfx_whoosh', { volume: 1, rate: 0.7 });
        this.tweens.add({ targets: big, x: W + 400, angle: -70, duration: 520, ease: 'Sine.InOut', onComplete: () => big.destroy() });
        this.abilityFx.classic(big);
      },
      slamLands: () => {
        audio.sfx('sfx_crit');
        audio.sfx('sfx_explosion', { volume: 0.8 });
        this.shake(420, 0.012);
        this.rumble(1, 350);
        this.flash(180, 255, 230, 160);
      },
      frost: (x, y) => this.fx.frost(x, y),
      abilityReady: (a, peelId) => {
        this.abilityFx.prepare(a, peelId);
        if (a?.zombie) audio.preload(this, OUTBREAK_SFX);
      },
      slamLabel: (a) => ui.hud.setSlamLabel(a ? a.name : null, a ? abilityKindLabel(a) : null),
      heroSounds: (id) => audio.preload(this, heroSfx(id.startsWith('hero:'))),
      peelLook: (id) => {
        const def = PEEL_BY_ID[id];
        const look = applyPeelLook(this, lookPeel(def), () => this.peel?.setTexture('peel'));
        setRunSmack(this, look.id);
        this.peelTrailColor = peelTrail(look);
        this.peelShiny = !!look.shiny;
        this.peel.setTexture('peel');
        this.peel.preFX?.clear();
        if (this.peelShiny && peelsAnimated()) this.peel.preFX?.addShine(0.6, 0.4, 3.5);
        this.setLookFx(look.id);
        return peelTrail(def) ?? 0xffd23f;
      },
      peelSwapped: (id, a) => {
        this.fx.ring(W / 2, H / 2, a?.color ?? 0xffd23f, 3, 1);
        ui.hud.toast(peelThumbURL(id, 96), 'PEEL ROULETTE', `${PEEL_BY_ID[id].name} · ${a ? a.name : 'Peel Slam'} for the rest of the run`);
      },
      borrowedLook: (id) => {
        if (id) {
          addCanvas(this, 'peel_shift', peelCanvas(id));
          this.peel.setTexture('peel_shift');
        } else this.peel.setTexture('peel');
        // the worn look's live effect rests while another peel's look is borrowed
        this.lookFx?.setActive(!id);
      },
      // ——— what hits without a smack ———
      cutters: (n) => {
        while (this.cutters.length < n) {
          const c = this.add.image(0, 0, 'cutter').setScale(0.8);
          this.cursorLayer.add(c);
          this.cutters.push(c);
        }
        while (this.cutters.length > n) this.cutters.pop()!.destroy();
      },
      cutterAt: (i, x, y, dt, glow) => {
        const c = this.cutters[i];
        c?.setPosition(x, y).setRotation(c.rotation + dt * 18 * glow * glow).setAlpha(glow);
      },
      garlicAuras: (list) => {
        for (const g of this.garlicAuras) g.destroy();
        this.garlicAuras = list.map((a) => {
          const g = this.add.image(a.x, a.y, 'glow').setTint(a.heat ? 0xffa060 : 0xb8ff7a).setBlendMode(Phaser.BlendModes.ADD).setScale(2.2, 1.6).setAlpha(0.25);
          this.shadowLayer.add(g);
          return g;
        });
      },
      garlicPulse: (glow) => {
        for (const g of this.garlicAuras) g.setAlpha((0.18 + Math.sin(this.nowT * 3) * 0.07) * glow); // real-time: the garlic aura's pulse (a look)
      },
      olive: (o) => {
        const img = this.add.image(o.x, o.y, 'olive');
        this.fxLayer.add(img);
        this.olives.set(o, img);
      },
      oliveAt: (o) => this.olives.get(o)?.setPosition(o.x, o.y).setAngle(o.angle),
      oliveLanded: (o) => {
        this.olives.get(o)?.destroy();
        this.olives.delete(o);
      },
      cheering: (f, dt) => {
        if (crand() < dt * 4) this.fx.party(f.cx, f.cy - 40, 2);
      },
      burning: (f, dt, glow) => {
        if (crand() < dt * 14 * glow * glow) this.fx.burn(f.cx, f.cy + 20);
      },
      stinking: (f, dt) => {
        if (crand() < dt * 6) this.fx.stinkPuff(f.cx, f.cy + 40);
      },
      boss: (fight, e) => this.bossViews.play(fight, e),
      bossAttached: (f) => bossAttached(f),
      bossPhased: (f, transform) => bossPhased(this, f, transform),
      bossEmbers: (f, dt) => {
        if (f.root.visible && crand() < dt * 6) this.fx.burn(f.x + (crand() - 0.5) * 120 * f.scale, f.cy + (crand() - 0.5) * 80 * f.scale);
      },
      perkFrozen: (p) => this.fx.quip(p.x, p.surfaceY - 120, 'PERK FROZEN!', '#a8dcff', 36),
      heroFeet: heroFeetLook(this),
      events: eventsLook(this),
      peelsUnlocked: (list) => this.peelToasts(list),
      peelDropped: (x, y, ultra) => {
        this.fx.glint(x, y, 30);
        this.fx.quip(x, y - 150, ultra ? 'ULTRA RARE DROP!' : 'SHINY DROP!', '#fff6c0', 50);
      },
      flow: this.flowLook(),
    };
  }

  // ——— Lifecycle ———
  init(data: GameStart): void {
    this.start = data ?? {};
    this.core.guardStats = { blocked: 0, broken: 0, rearmed: 0, soaked: 0, deflected: 0, chipSteps: 0, slamSteps: 0, ttk: {}, stomps: {} };
  }

  create(): void {
    // the props a run shows (loading since the splash; the menu waits for them): made now if they aren't in, as on a
    // dev page's run
    ensurePropSprites();
    // the run's random streams start (from the dev seed or the sim's, if one is pinned: src/core/rng.ts)
    rng.start();
    this.skipEnding = null;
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
    this.sceneGaveUp = null;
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
    // (the Legendary toppings' moments: over the feet and the effects, under the cursor peel)
    const momentLayer = this.add.container(0, 0);
    this.cursorLayer = this.add.container(0, 0);
    this.backdrop = new BackdropView(this, bg, ambient);
    // (a backdrop whose scene came late: the room's light follows it in)
    this.backdrop.onLate = (id) => this.tintGrade(BACKDROPS[id].light, 600);
    this.fx = new Fx(this, this.fxLayer);
    this.core.throws = new Throws(throwsHost(this.core), new Projectiles(this, this.fxLayer, this.fx, { peel: () => this.peel, peelPos: () => this.core.peel.pos }));
    this.core.director.clear(false);
    // (the kits are the core's, made with their views here; their hosts are the core's: src/core/hosts.ts)
    this.core.kit = new ToppingKit(toppingKitHost(this.core), new ToppingView({ sc: this, fx: this.fx, fxLayer: this.fxLayer, underLayer: this.underLayer, now: () => this.core.clock.now, legend: (id) => this.legendMoments.proc(id) }));
    this.core.outbreak = new ZombieOutbreak(
      outbreakHost(this.core),
      new OutbreakView({ sc: this, fx: this.fx, fxLayer: this.fxLayer, underLayer: this.underLayer, alivePizzas: () => this.alivePizzas(), shake: (ms, k) => this.shake(ms, k), zombieOn: () => !!this.core.ability?.zombie }),
    );
    this.events.once('shutdown', () => this.core.outbreak.clear());
    // (its looks are PerkView's, and the Legendaries' acts are built with their views by the LegendKit)
    const perkView = new PerkView(this);
    this.core.perkKit = new PizzaPerkKit(perkKitArena(this.core), perkKitHost(this.core), perkView, (host) => new LegendKit(this, host));
    this.events.once('shutdown', () => this.core.perkKit.clear());
    this.core.peelBus = new PeelBus(this.core.peel.busHost());
    contentFx.reset(this);
    // the run's ability peel brings its nemesis stage, if it has one (a resumed run's peel comes from its save);
    // a dev boss start of a nemesis boss brings its stage too, so it fights in its own arena
    const nmDev = this.start.boss ? nemesisOf(this.start.boss.id) : null;
    setNemesisPeel(nmDev ? nmDev.peels[0] : abilityPeel(this.start.snapshot?.peel).id);
    this.events.once('shutdown', () => setNemesisPeel(''));
    this.core.heroes = new HeroDirector(heroKitHost(this.core), this.heroLooks());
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
    this.legendMoments = new LegendMoments({
      sc: this,
      layer: momentLayer,
      now: () => this.core.clock.now,
      live: () => this.core.waveActive && !this.core.over && !this.core.paused && !this.core.inUpgrade && !ui.modalOpen,
      bossFight: () => !!(this.core.bossFoot?.alive || this.core.miniFoot?.alive),
      shake: (ms, k) => this.shake(ms, k),
    });
    this.core.tracker = new HeroTracker(
      () => runView(this.core),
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
    this.core.flow.table(this.start);
    this.legendMoments.waveStart([...Object.keys(this.core.run.owned), ...this.core.run.armed]);

    // cursor peel
    // the equipped peel brings the ability; a worn look (if any) only changes how it looks
    const peelDef = abilityPeel(this.start.snapshot?.peel);
    const look = applyPeelLook(this, lookPeel(peelDef), () => this.peel?.setTexture('peel'));
    // smacks sound like the look on the cursor
    setRunSmack(this, look.id);
    this.events.once('shutdown', () => setRunSmack(null, null));
    // the STATS pop-up's sell prices: a topping or a pizza of yours, while the shop is open
    setSellPrices((key) => {
      const shop = this.core.shop;
      if (!shop.cur) return null;
      const [kind, id] = key.split(':');
      if (kind === 'top') return shop.toppingSellPrice(id);
      const p = kind === 'pizza' ? this.core.pizzas.find((q) => q.type.id === id && !q.dead) : undefined;
      return p ? shop.pizzaSellPrice(p) : null;
    });
    this.events.once('shutdown', () => setSellPrices(null));
    this.peelTrailColor = peelTrail(look);
    this.peelShiny = !!look.shiny;
    // the run's peel and its ability (runs saved with the old Peel Slam switch keep their choice)
    this.core.peel.begin(peelDef.id, peelTrail(peelDef) ?? 0xffd23f, this.start.snapshot?.ability ?? true);
    this.events.once('shutdown', () => {
      this.core.throws.clear(false);
      this.core.kit.destroy();
      this.core.heroes.shutdown();
      setSlamMode(undefined);
      setRunHeat(null);
      contentFx.reset(null);
      this.lookFx?.destroy();
      this.lookFx = null;
    });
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

    this.core.flow.begin(this.start);
    this.events.once('shutdown', () => setPerkWave(null));

    // input
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.movePointer(p));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.movePointer(p);
      this.smack(this.core.peel.pos.x, this.core.peel.pos.y);
    });
    window.addEventListener('keydown', this.keyHandler);
    document.addEventListener('visibilitychange', this.visHandler);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      // nothing may touch pizzas or feet after this: the scene's objects are being torn down
      this.core.possessedPizza = null;
      this.core.over = true;
      // no tidy: the scene's objects are going. A fight that took the slam button or watched the smacks lets go of
      // them all the same (the core lives on with this reused scene instance)
      this.core.director.clear(false);
      this.core.peel.slamTaken = null;
      this.core.peel.smackWatch.clear();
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
    pad.onPlay = (ev) => this.padInput(ev);

    this.core.flow.open(this.start);
  }

  private resetState(): void {
    this.core.reset();
    this.cutters = [];
    this.garlicAuras = [];
    this.olives = new Map();
    this.hitboxes = null;
    this.leaving = false;
    this.displayCoins = 0;
    this.slamHinted = false;
    this.shopEl = null;
    // a restart reuses the scene: the last run's end-of-act screen goes with it (and its victory clock stop: the core's)
    this.actEl = null;
    this.tweens.timeScale = 1;
  }

  tintGrade(hex: string, ms: number): void {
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
    this.core.build.compute();
    // what made each number: the ledger's breakdown, its sources as "from" chips
    const peelDef = PEEL_BY_ID[this.core.peelId];
    const peelImg = peelDef ? peelThumbURL(this.core.peelId, 96) : '';
    const source = (id: SourceKey): Omit<Src, 'tone'> | null => {
      const s = readSource(id);
      switch (s.s) {
        case 'topping':
          return UPGRADE_BY_ID[s.id] ? topSrc(s.id, r.level(s.id)) : null;
        case 'pizza': {
          const p = this.core.perkKit.pizzaOf(id, this.allPizzas());
          return p ? { key: `pizza:${p.type.id}`, name: p.type.name, img: pizzaPortraitURL(p.type.id), tip: p.perkLine } : null;
        }
        case 'meta': {
          // (a Pizzeria upgrade: its own chip, its level and its line)
          const m = META_BY_ID[s.id];
          return m ? { key: id, name: m.name, icon: m.icon, tip: `Pizzeria upgrade, LV${save.meta[m.id] ?? 0}: ${pizzeriaText(m)}` } : null;
        }
        case 'peel':
          return { key: 'peel', name: peelDef?.name ?? this.core.ability?.name ?? 'Peel', img: peelImg };
        case 'heat': {
          const h = HEAT_BY_ID[s.id];
          return h ? { key: id, name: h.name, icon: '🌶️'.repeat(h.chilis), tip: `${h.name}: ${h.desc}` } : null;
        }
        case 'place':
          return { key: id, name: BACKDROPS[s.id]?.name ?? s.id, icon: '📍', tip: `What ${BACKDROPS[s.id]?.name ?? 'this place'} changes about play` };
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
      line: (hasRule(p, Rule.Echo) || hasRule(p, Rule.Seance)) && p.perk && p.perk !== p.type.perk ? `${p.perkLine}: ${perkTextOf(p.perk, p.enhanced)}` : p.perkLine,
      enhanced: p.enhanced,
      stale: p.stale,
      frozen: p.perkFrozen,
      dead: p.dead,
      slices: p.slices,
      max: p.maxSlices - p.overSlices,
      pk: this.core.perkKit.pk(p),
      x: this.core.perkKit.beyond(p),
      echo: hasRule(p, Rule.Echo),
      seance: hasRule(p, Rule.Seance),
      crowned: !!p.flags.crowned,
      appraised: !!p.flags.appraised,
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
      peel: { id: this.core.peelId, name: peelDef?.name ?? 'Classic Peel', img: peelImg, greek: isGreekGod(peelDef) },
      pizzas,
      heat: { id: r.heat, name: r.heatDef.name, desc: r.heatDef.desc, legend: legendHeat(r.heat) },
      // (the place of the wave in play, or the next one's in the shop: the same place the run's ledger holds)
      place: { id: this.core.placeNow(), name: BACKDROPS[this.core.placeNow()]?.name ?? this.core.placeNow() },
      wave,
      inWave: this.core.waveActive,
      bossWave: isBossWave(wave),
      shopCards: (() => {
        // (the total the deal reads: src/game/shopDeals.ts dealCards. What this shop dealt: cards are dealt as the
        // shop opens, so a change bought here counts from the next one)
        const sh = this.core.shop.cur;
        return { now: shopCardTotal(r), base: usualCards(), dealt: sh ? sh.cards.length : null };
      })(),
      carry: r.kit.shop.carry,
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
      clearBonus: Math.round((5 + wave * 2 + r.stats.coinsPerWave) * r.heatStats.heatTips),
      tex: (key) => textureURL(key),
    });
  }

  private shopToppings(): void {
    if (!this.core.shop.cur) return;
    // (in the shop: a topping sold from it, and the list as it is after)
    const shop = this.core.shop;
    ui.yourToppings(shop.yourToppings(), this.core.run.wave, () => this.statsView(), 'toppings', (id) => {
      shop.sellTopping(id);
      return shop.yourToppings();
    });
  }

  // ——— Pizza Slots: the counter's third slot when no Chef's Special turned up ———

  /** The next act's backdrop is being decoded from its pack while the shop waits (shopNext). */
  private packWait = false;
  private packGaveUp: BackdropId | null = null;
  /** The next wave's scene whose code didn't come in the shop's wait (the backdrop before it stays until it does). */
  private sceneGaveUp: BackdropId | null = null;

  // ——— Combat ———
  private movePointer(p: Phaser.Input.Pointer): void {
    this.core.peel.aim(p.worldX, p.worldY);
    this.touch.on = p.wasTouch;
    this.touch.lastMove = this.nowT; // real-time: the pointer's last move (input)
    pad.usedMouse();
  }

  /** Dev: log a smack (src/game/smackLog.ts) and mark it on the hitbox overlay. */
  private logSmack(x: number, y: number, blocked: string | undefined, result: string | undefined): void {
    if (!smackLog.on) return;
    record({
      t: Math.round(this.nowT * 1000) / 1000, // real-time: the smack log stamps real time
      wave: this.core.run.wave,
      pointer: [Math.round(this.core.peel.pointer.x), Math.round(this.core.peel.pointer.y)],
      peel: [Math.round(x), Math.round(y)],
      blocked,
      result,
      near: describeNear(this.core.clickables, x, y),
      feet: this.core.feet.filter((f) => f.alive && f.distanceTo(x, y) < 200).map((f) => ({ id: f.type.id, d: Math.round(f.distanceTo(x, y)) })),
      state: { slowT: Math.round(this.core.peel.slowT * 100) / 100, stunT: Math.round(this.core.peel.stunT * 100) / 100, modal: ui.modalOpen },
    });
    this.hitboxes?.mark(x, y, !blocked && !!result && result !== 'miss');
  }

  private smack(x: number, y: number): void {
    this.smackAt(x, y);
    // (a fight watching the player's smacks hears every one, landed or blocked: the Mirror Peel copies them)
    this.core.peel.smacked(x, y);
  }

  private smackAt(x: number, y: number): void {
    if (this.core.over || this.core.paused || this.core.inUpgrade || ui.modalOpen) {
      this.logSmack(x, y, this.core.over ? 'over' : this.core.paused ? 'paused' : this.core.inUpgrade ? 'upgrade' : 'modal', undefined);
      return;
    }
    if (this.core.peel.stunT > 0) {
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
  private peelToasts(list: PeelData[]): void {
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
    const { x, y } = this.core.peel.pos;
    const moved = Math.hypot(x - this.lastPeelPos.x, y - this.lastPeelPos.y);
    this.lastPeelPos = { x, y };
    if (!this.peel.visible || save.settings.reducedMotion || moved < 8) return;
    if (this.peelTrailColor !== null && !this.lookFx?.ownTrail) this.fx.trail(x, y, this.peelTrailColor);
    if (this.peelShiny && crand() < 0.35) this.fx.glint(x + (crand() - 0.5) * 40, y + (crand() - 0.5) * 40);
  }

  // ——— Hero peels (src/core/heroMoves.ts) ———
  /** The hero kit's views (src/game/heroView.ts, godView.ts): what the moves look and sound like. */
  private heroLooks(): HeroLooks {
    const kit = new HeroKitView({
      scene: this,
      fx: this.fx,
      layers: { under: this.underLayer, pizzas: this.pizzaLayer, feet: this.feetLayer, fx: this.fxLayer, cursor: this.cursorLayer },
      peel: () => this.peel,
      peelPos: () => this.core.peel.pos,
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

  // ——— The peel ———
  /** The player presses the slam (the Peel Slam, or the peel's meter ability). A fight may take it over (Act 10). */
  private peelSlam(): void {
    this.core.peel.press();
  }

  private peelScale(): number {
    return this.basePeelScale() * (this.core.heroes?.peelSize() ?? 1);
  }

  /** The peel's size from your smack reach (before a hero grows it). */
  private basePeelScale(): number {
    return 0.5 + (this.core.run.stats.radius - 26) / 130;
  }

  // ——— Controller ———
  private padInput(ev: { type: 'aim'; dx: number; dy: number } | { type: 'lane'; dir: number } | { type: 'smack' } | { type: 'slam' } | { type: 'pause' } | { type: 'mute' }): void {
    if (ev.type === 'pause') {
      if (this.core.paused) this.resume();
      else this.togglePause();
      return;
    }
    if (this.core.paused || this.core.over || this.core.inUpgrade || ui.modalOpen) return;
    const peel = this.core.peel;
    const ptr = peel.pointer;
    if (ev.type === 'aim') {
      let x = Phaser.Math.Clamp(ptr.x + ev.dx, 20, W - 20);
      let y = Phaser.Math.Clamp(ptr.y + ev.dy, 20, H - 20);
      // aim assist: a gentle pull toward the nearest smackable foot
      const assist = save.settings.aimAssist;
      if (assist > 0) {
        const near = this.core.feet.filter((f) => f.hittable).map((f) => ({ f, d: Math.hypot(f.cx - x, f.cy - y) })).sort((a, b) => a.d - b.d)[0];
        if (near && near.d < 220) {
          x += (near.f.cx - x) * assist * 0.12;
          y += (near.f.cy - y) * assist * 0.12;
        }
      }
      this.touch.lastMove = this.nowT; // real-time: the pointer's last move (input)
      this.touch.on = false;
      peel.aim(x, y);
    } else if (ev.type === 'lane') {
      // lane mode: pick a pizza; Smack hits the lowest foot above it
      const ps = [...this.alivePizzas()].sort((a, b) => a.x - b.x);
      if (!ps.length) return;
      let i = ps.findIndex((p) => Math.abs(p.x - ptr.x) < 5);
      i = i < 0 ? Math.floor(ps.length / 2) : Phaser.Math.Clamp(i + ev.dir, 0, ps.length - 1);
      peel.moveTo(ps[i].x, ps[i].surfaceY - 200);
    } else if (ev.type === 'smack') {
      if (save.settings.aimScheme === 'lane') {
        const ps = [...this.alivePizzas()].sort((a, b) => Math.abs(a.x - ptr.x) - Math.abs(b.x - ptr.x));
        const lane = ps[0];
        const low = this.core.feet.filter((f) => f.hittable && lane && Math.abs(f.x - lane.x) < lane.radius * 1.2).sort((a, b) => b.y - a.y)[0];
        if (low) {
          // (the peel jumps to the foot; the pointer stays on its lane)
          Object.assign(peel.pos, { x: low.cx, y: low.cy });
          this.smack(low.cx, low.cy);
          return;
        }
      }
      this.smack(peel.pos.x, peel.pos.y);
    } else if (ev.type === 'slam') this.peelSlam();
    else if (ev.type === 'mute') {
      updateSettings({ muted: !save.settings.muted });
      ui.hud.syncMute();
    }
  }

  // ——— The run's flow's looks (its rules: src/core/runFlow.ts) ———
  /** The cards, the run's ends and its screens, drawn as the scene drew them; their buttons call the flow back. */
  private flowLook(): RunFlowLook<Foot> {
    return {
      cardPause: (on) => {
        if (on) {
          this.scene.pause();
          audio.duck(0.45);
          return;
        }
        if (this.scene.isPaused()) this.scene.resume();
        audio.duck(1);
      },
      intro: (id, closed) => {
        const el = ui.intro(id, closed);
        return () => el.querySelector<HTMLButtonElement>('.row .btn')?.click();
      },
      phaseCard: (f, phases, heat) => {
        const card = phaseCardFor(f.type.id, f.phase, phases, heat);
        return card ? (done) => ui.phaseCard(card, done).ok : null;
      },
      actComplete: (n) => this.actComplete(n),
      ending: (done) => {
        ui.setPlaying(false);
        playEnding(this, () => {
          this.skipEnding = null;
          done();
        }, { skip: (s) => (this.skipEnding = s) });
      },
      victory: (legend) => this.victory(legend),
      over: (quit) => {
        this.actEl = null;
        ui.closeAll();
        ui.setPlaying(false);
        ui.hud.setBoss(null);
        ui.hud.tutorial(false);
        if (!quit) {
          audio.stop('music', 600);
          audio.sfx('sfx_gameover');
          this.time.delayedCall(900, () => audio.sting('music_gameover', 0.9));
        } else audio.stop('music', 400);
      },
      overScreens: (o) => this.overScreens(o),
      secondChance: (w, phase) => {
        if (phase === 'closing') {
          ui.closeAll();
          return;
        }
        ui.setPlaying(true);
        audio.duck(1);
        ui.hud.banner('SECOND CHANCE', `Wave ${w} again`, 'loc');
        const loc = locationFor(w);
        audio.music(this, isBossWave(w) ? bossMusic(backdropFor(w) as ArenaId) : LOCATION_MUSIC[loc], 800);
      },
    };
  }

  // ——— Frame ———
  update(_time: number, deltaMs: number): void {
    // dev: the hitbox overlay draws every live target's hit area and recent smacks
    if (smackLog.overlay && !this.hitboxes) this.hitboxes = new HitboxOverlay(this);
    this.hitboxes?.draw(this.core.clickables);
    this.core.sweepClickables(Math.min(0.05, deltaMs / 1000));
    const real = Math.min(0.05, deltaMs / 1000);
    this.nowT += real;
    // the HUD's corner buttons in game space (the table's name and perk lines keep clear of them): measured a few
    // times a second, which follows a resize, a rotated phone and the HUD hiding in the shop
    this.keepOutT -= real;
    if (this.keepOutT <= 0) {
      this.keepOutT = 0.4;
      // (read after the browser's own layout of the frame, never forcing one: src/game/hudKeepOut.ts's afterLayout)
      const canvas = this.game.canvas;
      afterLayout('hud', () => measureHudKeepOut(canvas, ui.hud.root.querySelectorAll('.bl > button, .slam')));
    }
    this.backdrop.update(real);
    contentFx.tick(this, real);
    pad.poll(real);
    ui.hud.setFps(this.game.loop.actualFps);
    // the run clock (the core's: real time, shown to the millisecond)
    this.core.timeRun(deltaMs);
    if (!this.core.over && !this.core.timerStopped) ui.hud.setTime(this.core.run.elapsed);
    // the world moves on whole fixed steps (the core's: Game.advance); the feet are drawn between their last two
    for (const f of this.core.feet) f.endBetween();
    const k = this.core.advance(real);
    if (this.lerpFeet) for (const f of this.core.feet) f.drawBetween(k);
    const touchIdle = this.touch.on && this.nowT - this.touch.lastMove > 0.5; // real-time: the pointer's last move (input)
    this.peel.setPosition(this.core.peel.pos.x, this.core.peel.pos.y).setVisible(!this.core.inUpgrade && !this.core.over && !touchIdle);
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
      ui.hud.setBossFade(cr.left + (this.core.peel.pos.x / W) * cr.width, cr.top + (this.core.peel.pos.y / H) * cr.height);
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
    // (an ability that shields every n-th time: its count over the slam button)
    const nth = ab ? shieldNth(ab) : 0;
    ui.hud.setNth(nth, nth ? (r.nthCounts.peel ?? 0) : 0);
    ui.hud.setMomentum(this.core.momentum.value);
    if (ab && ab.kind !== 'active') this.slamHinted = true;
    if (r.super >= 1 && !this.slamHinted && this.core.waveActive) {
      this.slamHinted = true;
      ui.hud.toast(null, 'PEEL SLAM READY!', pad.active ? 'Press X to smack every foot at once' : 'Press SPACE or tap the SLAM button to smack every foot at once');
      audio.sfx('sfx_combo', { rate: 1.4 });
    }
  }

  // ——— Pause / game over ———
  private onKey(e: KeyboardEvent): void {
    const k = e.key.toLowerCase();
    pad.usedMouse();
    // a card pausing the fight: Esc (or P) presses its OK; nothing else reaches the game
    const cardOk = this.core.flow.cardOk;
    if (cardOk) {
      // (Enter on a focused button already presses that button)
      const onBtn = document.activeElement instanceof HTMLButtonElement && !!document.activeElement.closest('.screen');
      if (k === 'escape' || k === 'p' || (k === 'enter' && !onBtn)) {
        e.preventDefault();
        cardOk();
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
        this.core.flow.gameOver({ quit: true });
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
    if (this.core.inUpgrade && (this.core.shop.cur || this.actEl)) this.core.saves.save();
    this.core.flow.dropCards();
    this.core.over = true;
    this.leaving = true;
    this.core.tracker.flush();
    this.core.waveActive = false;
    // the scene is still whole here, so the bosses tidy up properly: the Last Slice's smack and slam
    // overrides, pistons, statues, possession
    this.core.director.clear();
    this.core.throws.clear();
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

  /** The ACT COMPLETE (or endless victory) screen, while it's up: the pause menu works over it. */
  private actEl: HTMLElement | null = null;

  /** ACT COMPLETE's screen: keep going (to the boss shop) or bank the run. */
  private actComplete(n: number): void {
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
        this.core.flow.keepGoing();
      },
      bank: () => {
        if (!this.actEl || this.core.paused) return;
        this.actEl = null;
        this.core.flow.bank();
      },
      pause: () => this.togglePause(),
    });
  }

  /** The journey's victory screen (`legend`: the ending played first). Endless runs can keep going. */
  private victory(legend: boolean): void {
    ui.setPlaying(false);
    const r = this.core.run;
    audio.stop('music', 600);
    this.time.delayedCall(300, () => audio.sting('music_victory', 1));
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
      legend,
      bank: () => {
        this.actEl = null;
        this.core.flow.bankVictory();
      },
      keepGoing: r.endless
        ? () => {
            // once only (a double click or pad press lands while the screen fades out)
            if (!this.actEl || this.core.paused) return;
            ui.close(el);
            this.actEl = null;
            this.core.flow.keepGoingEndless();
          }
        : null,
    });
    // endless: the pause menu works over the screen
    if (r.endless) this.actEl = el;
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

  /** The end-of-run screens (the run's end is the core's: RunFlow.gameOver), in real time: the run is over. */
  private overScreens({ quit, victory, banked, canSecond }: { quit: boolean; victory: boolean; banked: boolean; canSecond: boolean }): void {
    const r = this.core.run;
    const finish = () => this.core.flow.finish(victory);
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
          again: () => restart({ lineup: randomLineup(setupOf(save.meta, Setup.Pizzas)), heat: r.heat, endless: r.endless, endlessPlus: endlessPlus.on }),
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
          cost: this.core.flow.secondChanceCost(),
          bank: save.crusts,
          nextCost: this.core.flow.secondChanceCost() * 2,
          use: () => void this.core.flow.secondChance(),
          decline: () => {
            ui.closeAll();
            show();
          },
        });
      } else show();
    });
  }
}
