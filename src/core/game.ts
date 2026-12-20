// The game's core: the run, the table, the field and the wave, as plain state, with
// the rules that move them. No Phaser and no DOM. The scene (src/scenes/GameScene.ts) owns one `Game`, sends it the
// player's input and draws what it holds: the core tells it what to show through `GameLook`, and reaches what only
// the page has (the pictures it makes for feet and pizzas, the art's warming, real time, the page's windows) through
// `GameHost`.
//
// `F` and `P` are the feet and pizzas the view hands in (src/game/Foot.ts and Pizza.ts: the state with its picture);
// the core only ever uses them as `FootState` and `PizzaState`. Feet are made by the host (the picture is the view's).
//
// What's here (stage 5): waves, lanes and spawns (src/core/waves.ts, lanes.ts); smacks, damage, kills and stomps
// (src/core/combat.ts); the shop and the table (src/core/shop.ts); saves and snapshots (src/core/saves.ts); the peel,
// its runner and the Peel Slam (src/core/peel.ts); the stats (src/core/build.ts); what hits without a smack and each
// foot's upkeep (src/core/passives.ts); the kits' hosts (src/core/hosts.ts); the thrown props (src/core/throws.ts);
// the wave events (src/core/events.ts); the run's flow: its set-up, the cards' pauses, the acts' ends, the victory and
// the run's end (src/core/runFlow.ts); the bosses (src/core/bosses/) and the acts (src/core/acts/); and the world's
// step itself (`step`, `advance`).
//
// Rules for anything gameplay, new content included (the lint rules hold the first three):
// - Rules live in the core (src/core/, plain TypeScript: effects/core-is-plain); their looks in a view, told through a
//   Look or a fight's beats. A view never changes state.
// - Nothing a run depends on waits on Phaser's time: a flight, a lunge or a hit is a clock tween or timer
//   (g.clock.tween / after / timer; clockOf(scene) outside the core), the time is the clock's now(), and every-step
//   gameplay is part of the step or a clock ticker (effects/no-gameplay-in-tweens, effects/no-gameplay-in-timers).
// - Gameplay reads no picture: a clickable's place and hit shape are state the clock tweens, not an image's.
// - Randomness: gameplay from rng.play, in the same order every run; looks from crand()/cpick(), so a look never moves
//   a seeded run. A change that shifts seeded runs is its own deliberate commit, with the sim before and after.
// - The step is fixed at 60 a second; hit-stop freezes flights, lunges and deaths with the world; the game clock runs
//   on while the shop is open; the run timer is real time.

import type { BackdropId, LocationId } from '../art/backdrops';
import { setPerkWave, perkWave } from '../data/perkWave';
import { MOMENTUM, PEEL_HEATS } from '../data/difficulty';
import type { FootType } from '../data/feet';
import type { Ability } from '../game/abilities';
import type { PeelFxData, PeelFxId } from '../game/peelFxEvents';
import { persist, save } from '../systems/save';
import { checkPeelAchievements, grantShinyFoot, hasPeel, peelData, rollEventDrop, type PeelData } from '../data/peelDefs';
import { Rule } from '../effects/rule';
import { hasRule } from '../game/perkRules';
import { DmgTally } from '../game/dmgTally';
import { bestGoal, type HeroTracker } from '../game/heroGoals';
import { Momentum } from '../game/momentum';
import type { PeelBus } from '../game/peelBus';
import { Run, endlessPlus, locationFor, milestoneProgress, type WavePlan } from '../game/Run';
import { UPGRADES } from '../content/toppingData';
import { Rarity, UpgradeKind, kindOf } from '../data/upgrades';
import { MILESTONES, runStartActs } from '../data/meta';
import { pick, rng } from './rng';
import type { Deal } from '../game/shopDeals';
import type { EventId } from './waveEvents';
import { GameClock } from './clock';
import type { Clickable } from './clickables';
import { Combat, type DamageOpts } from './combat';
import { Shop, type PickWindowOpts, type SwapPickerOpts } from './shop';
import { Saves } from './saves';
import { Build } from './build';
import { Passives, type Aura, type Olive } from './passives';
import { Peel, type HitRec } from './peel';
import type { PizzaType } from '../data/pizzaDefs';
import type { PizzaRarity } from '../data/pizzaRarity';
import type { ShopPizza, ShopState } from '../ui/shopTypes';
import type { Upgrade } from '../data/upgrades';
import type { FootHooksOf, FootState } from './foot';
import type { HeroDirector } from './heroMoves';
import { Lanes } from './lanes';
import type { ZombieOutbreak } from './outbreak';
import type { PizzaPerkKit } from './perkKit';
import type { PizzaState } from './pizza';
import type { ToppingKit } from './toppingKit';
import type { Throws } from './throws';
import { Waves } from './waves';
import type { BossBeat } from './bosses/beats';
import { BossDirector } from './bosses/director';
import type { HeroFeetLook } from './heroFeet';
import { RunFlow, type RunFlowLook } from './runFlow';
import { WaveEvents, type EventsLook } from './events';

/** The effects layer's pictures (src/game/Fx.ts), as the rules name them. */
export interface FxLook {
  quip(x: number, y: number, msg: string, color?: string, size?: number, angle?: number): void;
  ring(x: number, y: number, color?: number, size?: number, squash?: number): void;
  puff(x: number, y: number, n?: number): void;
  impact(x: number, y: number, crit: boolean): void;
  number(x: number, y: number, value: number, kind?: 'normal' | 'crit' | 'burn' | 'zap' | 'heal' | 'coin'): void;
  party(x: number, y: number, n?: number): void;
  explosion(x: number, y: number, radius: number): void;
  splat(x: number, y: number, big?: boolean): void;
  glint(x: number, y: number, n?: number): void;
  healBurst(x: number, y: number): void;
  lightning(x0: number, y0: number, x1: number, y1: number): void;
  slice(key: string, x: number, y: number, scale: number): void;
}

/** What the view is told as the rules run: pictures, words, sounds and the HUD. Nothing here changes the state. Each
 *  is called where the scene used to draw it, so the view's cosmetic draws come in the order they always did. */
export interface GameLook<F extends FootState, P extends PizzaState> {
  fx: FxLook;
  /** A quip over the table (Fx.quip). */
  quip(x: number, y: number, msg: string, color?: string, size?: number, angle?: number): void;
  sfx(key: string, opts?: { volume?: number; rate?: number; throttle?: number; jitter?: number }): void;
  /** A banner across the HUD; a `desc` keeps it up long enough to read. */
  banner(big: string, small: string, kind?: 'boss' | 'loc' | 'clear' | 'phase', desc?: string): void;
  shake(ms: number, intensity: number): void;
  flash(ms: number, r: number, g: number, b: number): void;
  rumble(strength: number, ms: number): void;
  toast(img: string | null, title: string, body: string): void;
  /** The boss bars: the main one (null: hidden) and the slim second one. */
  bossBar(f: F | null): void;
  bossBar2(f: F | null): void;
  /** The boss's current move and its answer, under the bar. */
  bossMove(name: string, info: string): void;
  /** A pizza's picture: redrawn, its perk line refreshed (it counts with the wave), its perk's moment, a wince. */
  redraw(p: P): void;
  perkLine(p: P): void;
  perkFired(p: P, o?: { quip?: boolean }): void;
  hurt(p: P): void;
  /** A foot's picture: tinted (a mark). */
  tint(f: F, color: number): void;
  /** A rare shiny turned up (its state is shiny already): it shines, and is called out a moment later. */
  shiny(f: F): void;
  /** A foot's ability called out (switch, hop, a shield broken…). */
  trait(f: F, trait: string): void;
  /** It got away (golden feet). */
  escaped(f: F): void;
  /** The wave's place: its backdrop (`was`: the one showing), music and ambience (`wasLoc`: the place playing). */
  location(n: number, bd: BackdropId, loc: LocationId, was: BackdropId | null, wasLoc: LocationId | null, immediate: boolean): void;
  /** A boss wave is coming (its music, the warning, the banner). */
  bossIncoming(id: string, band: boolean): void;
  /** A new place opens the wave (`act`: a new act). */
  newPlace(n: number, loc: LocationId, act: boolean): void;
  waveBanner(n: number, sub: string): void;
  /** The tutorial's first hint, a moment into wave 1. */
  tutorialHint(): void;
  /** Load the next wave's music and the fights' move sounds. */
  preload(n: number): void;
  /** A boss lands (its bar, the shake). */
  bossArrived(f: F): void;
  /** A mini-boss arrives (its sting, the bar). */
  miniArrived(f: F): void;
  /** A war band marches in. */
  warBand(boss: boolean): void;
  goldenFoot(p: P): void;
  /** Tips fly to the counter (`n`, from x, y). */
  tips(n: number, x: number, y: number): void;
  /** Slices grew back on `p` (`n`). */
  healed(p: P, n: number): void;
  /** A wave is clear: its sound, banner (`bonus` tips, `note`) and tips' flight. */
  waveCleared(boss: boolean, perfect: boolean, bonus: number, note: string): void;
  /** The tutorial is over. */
  tutorialDone(): void;
  /** A pizza went stale. */
  stale(p: P): void;
  /** A foot's picture flashes (a hit), loses its tint (a chill takes over), blushes where it was hit. */
  footFlash(f: F, color: number, ms: number): void;
  clearTint(f: F): void;
  blush(f: F, x: number, y: number): void;
  /** A raised guard shield took a smack (a silver tray rings by itself; any other shield flashes the foot). */
  guardBlocked(f: F): void;
  /** The smack's sounds. */
  slap(intensity?: number): void;
  critSmack(): void;
  /** A pizza's or a foot's portrait (for a toast). */
  portrait(kind: 'pizza' | 'foot', id: string): string;
  /** The scenery reacts to a stomp (strength 0…1). */
  tableImpact(x: number, y: number, k: number): void;
  /** A kill's tips fly to the counter. */
  killTips(f: F, coins: number, boss: boolean): void;
  /** A kill's words: JACKPOT for a golden foot, or now and then an OUCH (drawn from the view's own generator). */
  killCallout(f: F, boss: boolean, mini: boolean): void;
  /** Tips were taken from the counter (a Thief): it shows no more than there are. */
  tipsTaken(): void;
  /** A Sweaty Sock left a pizza soggy; a scorch took hold. */
  soggy(p: P): void;
  scorched(p: P): void;
  /** A pizza drops onto the table (bouncing in), or slides to its place in the layout (its x and scale are set). */
  pizzaArrives(p: P): void;
  layout(p: P, animate: boolean): void;
  /** The next stage's backdrop is built while the shop is up (`bd`: the one the next wave shows). */
  prepareStage(bd: BackdropId): void;
  /** The shop comes up: the run's controls step back (the music ducks, the tips show what's there). */
  shopEntered(): void;
  /** The shop's screen, its commands wired to the core's (Shop); drawn again with each change; closed; the run's
   *  controls back. */
  shopOpened(state: ShopState): void;
  shopChanged(state: ShopState): void;
  shopClosed(): void;
  shopLeft(): void;
  /** Pizzas cut down at once by a cost paid as a topping is bought (Sacrifice: RunAction.CutTo): a blade across each,
   *  the shop's table tiles too, and its sound. */
  cutDown(ps: P[]): void;
  /** Pizzas eaten and not rebaked crumble away as the shop is left (src/core/shop.ts crumble): Next Wave pressed, their
   *  tiles on the shop's table crack, break up and blow away (CRUMBLE_MS), then they're taken off and the shop closes. */
  crumbling(ps: P[]): void;
  /** Next Wave can't go yet (last pizza standing): the counter pulses. */
  nudgeCounter(): void;
  /** The shop's windows. */
  pickWindow(o: PickWindowOpts): void;
  rouletteWindow(o: { current: string; options: string[]; onPick: (id: string) => void }): void;
  slotsPrizeWindow(o: { u: Upgrade; lvl: string; desc: string; downside?: string | null; sell: number; onChoose: (choice: 'add' | 'sell') => void }): void;
  swapPicker(o: SwapPickerOpts): void;
  enhancePicker(o: { cost: number; pizzas: ShopPizza[]; onPick: (index: number) => void }): void;
  /** The Saffron Crown's picker: which pizza on the table to crown. */
  crownPicker(o: { pizzas: ShopPizza[]; onPick: (index: number) => void }): void;
  /** A counter pizza bought: its tier's moment at its card; a special unlocked for good (its toast, a moment later). */
  pizzaBought(id: string, rarity: PizzaRarity): void;
  pizzaUnlocked(id: string, name: string): void;
  /** A sale with The Appraiser (src/core/shop.ts sold): its moment, the loupe over what was sold and what it fetched
   *  (`pic`: a pizza's id; `carry`: levels now waiting for the next topping bought). */
  appraised(o: { name: string; price: number; pic: string | null; carry: number }): void;
  /** A pizza enhanced (its burst, ring, words, bounce and sting). */
  enhanced(p: P): void;
  /** A milestone reached: its toast (and a Legendary's reveal), or its crusts. */
  milestone(name: string, pizza: PizzaType | null): void;
  /** Golden Crusts fly to the counter (`n` of them, from x, y). */
  crusts(n: number, x: number, y: number): void;

  // ——— the step ———
  /** A step begins: the foot's picture notes where it was (it's drawn between its last two steps). */
  footStep(f: F): void;
  /** Phaser's own tweens (looks only) slow with a slow-mo, and come back to pace. */
  slowTweens(on: boolean): void;
  /** The feet are drawn front to back. */
  sortFeet(): void;
  /** The momentum's run low with automatic damage worth mentioning: its one-off tip (once a save). */
  momentumTip(): void;
  /** A foot's live layer (its style's motion) moves on by `dt`; a shiny foot sparkles now and then. */
  styleLive(f: F, dt: number): void;
  shinyGlint(f: F, dt: number): void;

  // ——— the peel ———
  /** The cursor peel's tint: stunned grey, slowed ice blue (null: none). */
  peelTint(color: number | null): void;
  /** What a peel ability or a topping proc did (src/game/peelFxEvents.ts): the ability visuals play it. */
  peelFx<E extends PeelFxId>(ev: E, d: PeelFxData<F>[E]): void;
  /** A meter ability's own visual, over the feet its effects reached. */
  abilityPlayed(a: Ability, hits: HitRec[]): void;
  /** A topping's proc went off (its id, just before its actions run): a Legendary's moment at screen level
   *  (src/game/legendMoments.ts). A look only: it decides nothing. */
  procFired(id: string): void;
  /** The Peel Slam sweeps across (its picture and whoosh); it lands 230 ms later (its sounds, shake and flash). */
  peelSlam(): void;
  slamLands(): void;
  /** A foot frozen (frost). */
  frost(x: number, y: number): void;
  /** The ability in use is set (`peelId`: whose): its visuals made ready, Zombie Outbreak's sounds loaded. */
  abilityReady(a: Ability | null, peelId: string): void;
  /** The slam button's label: the ability's name and kind (null: the Peel Slam). */
  slamLabel(a: Ability | null): void;
  /** The peel's hero sounds (a hero peel's, or none). */
  heroSounds(peelId: string): void;
  /** The cursor peel takes the look of a new peel (Peel Roulette): its trail colour back (for the hero passive). */
  peelLook(peelId: string): number;
  /** Peel Roulette swapped the peel: its ring and toast. */
  peelSwapped(peelId: string, a: Ability | null): void;
  /** Shape-Shift borrows another peel's look (null: back to the peel's own). */
  borrowedLook(peelId: string | null): void;

  // ——— what hits without a smack ———
  /** The orbiting cutters: how many, and each one's place this step (its spin and glow follow momentum). */
  cutters(n: number): void;
  cutterAt(i: number, x: number, y: number, dt: number, glow: number): void;
  /** The garlic auras over the table, and their pulse. */
  garlicAuras(list: Aura[]): void;
  garlicPulse(glow: number): void;
  /** An olive thrown at a foot: where it is, and its landing. */
  olive(o: Olive): void;
  oliveAt(o: Olive): void;
  oliveLanded(o: Olive): void;
  /** A cheering foot's confetti, a burning foot's flames, a stinky foot's puffs (now and then, by the view's draw). */
  cheering(f: F, dt: number): void;
  burning(f: F, dt: number, glow: number): void;
  stinking(f: F, dt: number): void;

  // ——— the fights ———
  /** A fight's beat (src/core/bosses/beats.ts): its view plays the choreography (src/game/view/bosses/). */
  boss(fight: string, e: BossBeat): void;
  /** A boss's fight began (its picture's size is noted for the squashes). */
  bossAttached(f: F): void;
  /** A boss reached a new phase: its sound, flash, shake and rumble, the phase's aura, and (`transform`) its rearing
   *  up for the transform beat. */
  bossPhased(f: F, transform: boolean): void;
  /** Phase 3 and up: embers rise off the boss now and then (drawn from the view's own generator). */
  bossEmbers(f: F, dt: number): void;
  /** A pizza's perk was frozen by a move (it wasn't already). */
  perkFrozen(p: P): void;
  /** Bat Feet's and Spider Socks' looks (src/core/heroFeet.ts). */
  heroFeet: HeroFeetLook;
  /** New peels unlocked: their toasts. */
  peelsUnlocked(list: PeelData[]): void;
  /** A wave event's rare peel dropped at (x, y) (`ultra`: an extremely rare one). */
  peelDropped(x: number, y: number, ultra: boolean): void;
  /** The wave events' pictures (src/core/events.ts). */
  events: EventsLook<F>;
  /** The run's flow's screens and cards (src/core/runFlow.ts). */
  flow: RunFlowLook<F>;
}

/** The content's own hooks into a hit, a kill and a stomp (src/game/contentFx.ts: the acts' looks and rules). */
export interface ContentHooks<F> {
  /** A parried smack: true if the content played its own sound. */
  parry(f: F): boolean;
  hit(f: F, x: number, y: number, dealt: number, crit: boolean, source: DamageOpts['source']): void;
  /** True: the content spares the foot from a killing blow. */
  spare(f: F, source: DamageOpts['source']): boolean;
  kill(f: F): void;
  steal(f: F, n: number): boolean;
  scorch(f: F): boolean;
  /** Its stink cloud filled and spoiled a slice (the 'stink' trait): true if the content played its own sound. */
  stink(f: F): boolean;
  /** Its medic patched up `n` feet near it (the 'medic' trait). */
  medic(f: F, n: number): void;
  /** A smack slipped off its polish (the 'glossy' trait): true if the content played its own sound and words. */
  slip(f: F): boolean;
  /** It tripped on the way down (the 'clumsy' trait): true if the content played its own sound and words. */
  trip(f: F): boolean;
  /** It's been held as a friendly zombie (its own moments stop: a charge or a pull it had going is dropped). */
  zombieHeld(f: F): void;
  /** A foot's own per-step moment (the acts' rules and looks). */
  footTick(f: F, dt: number): void;
  /** The peel's ability changed (Act 9's home ground follows it). */
  abilityChanged(): void;
}

/** What the core reaches that only the page has: the feet's and pizzas' pictures (made with their state), the content's
 *  looks' hooks, the art's warming and packs, real time and the page's windows.
 *  Each is named for what it does; Node answers each from state (src/core/node.ts). */
export interface GameHost<F extends FootState, P extends PizzaState> {
  content: ContentHooks<F>;
  /** A window is open over the game (the player can't smack). */
  modalOpen(): boolean;
  /** Dev: a rule that can't happen happened. */
  devError(msg: string): void;
  /** A pizza possessed (null: let go), unless the scene has gone. */
  possess(p: P | null): void;
  /** Dev: the smack log and the hitbox overlay (src/game/smackLog.ts). */
  logSmack(x: number, y: number, blocked: string | undefined, result: string | undefined): void;
  /** The page's real seconds: the hero goals time the player, like the run timer (never gameplay's clock). */
  realNow(): number;
  /** A foot with its picture, in the scene's layers. */
  makeFoot(type: FootType, x: number, opts: { hpMult: number; speedMult: number; elite: boolean; hooks: FootHooksOf<F, P> }): F;
  /** The content's hooks for a wave's place (src/game/contentFx.ts). */
  wave(n: number): void;
  /** The first sighting of a foot: its NEW FOOT card, shown in `wait` ms (once the banner on screen has gone). */
  newFootCard(type: FootType, wait: number): void;
  /** The next place peel's window painted ahead of its unlock. */
  placePeelNear(where: string): void;
  /** The stage's art: let go of what the next stage won't use, warm what it will. */
  evictArt(n: number): void;
  warmFeet(n: number, plan?: WavePlan): void;
  /** A pizza with its picture, in the scene's pizza layer. */
  makePizza(type: PizzaType, x: number, y: number, scale: number, slices: number): P;
  /** Run `fn` after `ms` of real time (the scene may be paused behind the shop). */
  realTimer(ms: number, fn: () => void): void;
  /** The next stage's backdrop is ready from its pack (or has been given up on); false: it's waiting, with a note, and
   *  calls `retry` once it's in. */
  stageReady(bd: BackdropId, retry: () => void): boolean;
}

/** The world's fixed step: 60 a second. */
const STEP_SEC = 1 / 60;
/** (a frame of exactly one step's time is one step, whatever its last bits) */
const STEP_EPS = 1e-7;

/** The hero goals' bookkeeping (src/game/heroGoals.ts): when the wave and the boss fight began, smacks on the boss, a
 *  stunned peel, the plan and shop a hero showed early (Herald, From the Future). */
export function freshHeroT() {
  return { wave: 0, boss: 0, bossSmacks: 0, stunned: false, tick: 0, coins: 0, firstWave: 0, since: 0, bosses: 0, lost: 0, abilityUsed: false, plan: null as (WavePlan & { n: number }) | null, shop: null as Deal | null };
}

/** Guard shields this run: smacks blocked, shields broken, new ones raised (the balance sim reads it). */
export function freshGuardStats() {
  return { blocked: 0, broken: 0, rearmed: 0, soaked: 0, deflected: 0, chipSteps: 0, slamSteps: 0, ttk: {} as Record<string, number[]>, stomps: {} as Record<string, number> };
}

/** A centre banner's seconds on screen (src/ui/ui.ts banner), and with an explanation (longer on Mild). */
const BANNER_SEC = 2.3;
const bannerExplainedSec = (heat: string) => (heat === 'mild' ? 4.8 : 3.8);

export class Game<F extends FootState, P extends PizzaState> {
  readonly host: GameHost<F, P>;
  readonly look: GameLook<F, P>;
  /** The game clock: the world's time, which gameplay that waits or moves over time runs on (src/core/clock.ts). */
  readonly clock = new GameClock();
  readonly lanes: Lanes<F, P>;
  readonly waves: Waves<F, P>;
  readonly combat: Combat<F, P>;
  readonly shop: Shop<F, P>;
  readonly saves: Saves<F, P>;
  readonly peel: Peel<F, P>;
  readonly build: Build<F, P>;
  readonly passives: Passives<F, P>;
  /** The bosses' director: every fight on the field (src/core/bosses/director.ts). */
  readonly director: BossDirector<F, P>;
  /** The run's flow: its set-up and opening, the cards' pauses, the acts' ends, the victory and the run's end. */
  readonly flow: RunFlow<F, P>;
  /** The wave events: the flyers, the chests, the sightings, Charybdis and the Signal. */
  readonly events: WaveEvents<F, P>;

  run!: Run;
  pizzas: P[] = [];
  feet: F[] = [];
  /** Boss props and wave events a smack can hit (src/core/clickables.ts). */
  clickables: Clickable[] = [];

  // the kits (core already: src/core/), made by the scene with their views
  perkKit!: PizzaPerkKit;
  kit!: ToppingKit;
  outbreak!: ZombieOutbreak;
  /** Thrown props (src/core/throws.ts), made with their view. */
  throws!: Throws<F>;
  heroes!: HeroDirector;
  /** The peel's trigger bus (src/game/peelBus.ts): its ability, the procs and Zombie Outbreak. */
  peelBus!: PeelBus;
  /** Hero and god goals (src/game/heroGoals.ts). */
  tracker!: HeroTracker;
  /** Damage dealt by source, the time feet were on the table and smacks landed (the STATS tab). */
  tally = new DmgTally();
  /** Momentum: automatic damage runs on the player's smacking (src/game/momentum.ts). */
  momentum = new Momentum(() => this.run.heatStats);
  heroT = freshHeroT();
  guardStats = freshGuardStats();

  // ——— the wave ———
  plan: WavePlan | null = null;
  planSize = 0;
  spawnT = 0;
  waveActive = false;
  bossPending = false;
  bossFoot: F | null = null;
  miniFoot: F | null = null;
  /** A second boss of the same fight (spawnExtraBoss): the slim second health bar follows it. */
  bossBar2: F | null = null;
  miniSpawned = false;
  bossSummonT = 0;
  goldenSpawned = false;
  waveEvent: EventId | null = null;
  eventStarted = false;
  /** Grand Parade (or Second Look's comeback): a second event later in the wave. */
  waveEvent2: EventId | null = null;
  event2Started = false;
  waveSlicesLost = 0;
  /** Tidal Tiki's feat: the stage (its index on the journey, endless loops counted) seen from its first wave this run,
   *  and whether a pizza has been lost in it. */
  stageSeen = -1;
  stageLost = false;
  /** Crusts banked for the boss this wave, for the BOSS DEFEATED banner. */
  lastBossCrusts = 0;
  coinsAtWaveStart = 0;
  coinsAtLastClear = 0;
  /** Tips earned in each wave (wave clear bonus included), for balance tooling. */
  tipLog: { wave: number; earned: number; spent: number }[] = [];
  /** Rerolls the shop gives free (set as each wave begins). */
  freeRerollsLeft = 0;
  /** The first run of a save: wave 1's hints (no shiny feet meanwhile). */
  tutorial = false;
  /** The peel this run is played with (prestige goals count it). */
  peelId = 'classic';
  /** Dev: multiplies the shiny-foot chance. */
  shinyBoost = 1;
  /** The place and backdrop the run is in (they drive the fights' and heroes' rules: Act 9's home ground, the
   *  Batpeel's night stages). */
  location: LocationId | null = null;
  backdrop: BackdropId | null = null;
  /** Dev (the effects audit): a place to try in placeNow's stead. */
  placeTry: LocationId | null = null;
  /** The place whose rules count now, in the run's ledger and on STATS: the wave in play's, or in the shop the next
   *  wave's (as the rules read it: locationFor). */
  placeNow(): LocationId {
    return this.placeTry ?? locationFor(this.waveActive ? this.run.wave : this.run.wave + 1);
  }

  // ——— the field ———
  /** Short-Order Shoe: the pizzas the next feet go for. */
  orders = new Map<P, number>();
  /** Pizzas a boss has claimed for a move: no regular foot may use their lanes. */
  lockedPizzas = new Set<P>();
  /** True while a boss set-piece has every foot pulled back to the top. */
  retreating = false;
  /** While set, the only regular feet that spawn (a boss's own kind). */
  minionPool: string[] | null = null;
  /** A boss has stopped the wave's own feet coming in (Arena.pauseSpawns). */
  spawnsPaused = false;
  hurryT = 0;
  hurryMult = 1;
  private haunting: P | null = null;
  /** Step counter: lanes and boss-blocked lanes are worked out once per step. */
  frameNo = 0;

  // ——— the peel and the world's pace ———
  /** The peel's ability, when it replaces the Peel Slam this run (null: the Peel Slam). */
  ability: Ability | null = null;
  /** A crit's hit-stop and a slow-mo: seconds left (the world's step slows while they run). */
  hitStop = 0;
  slowMo = 0;
  /** When the centre banner on screen goes (the page's real seconds, host.realNow()): the NEW FOOT card waits for it.
   *  Every centre banner is the core's (`banner`, `bannerShown`), the ones a fight shows on its beats too. */
  bannerUntil = 0;

  // ——— combat's counters ———
  smackCount = 0;
  lastKillAt = -9;
  /** Automatic and all damage dealt this run (whether the momentum tip is worth showing). */
  autoDealt = 0;
  allDealt = 0;
  /** The first boss of the run has brought its bonus pizza. */
  bossBonusGiven = false;

  // ——— the run's flow ———
  over = false;
  paused = false;
  inUpgrade = false;
  /** The run timer's stopped (the victory screen at the journey's end: endless picks it up again). */
  timerStopped = false;
  /** The frame's real time not yet stepped (under one fixed step). */
  private stepAcc = 0;
  /** When each target was last live (sweepClickables drops ones dead for a long while), in real seconds. */
  private clickSeen = new WeakMap<Clickable, number>();
  private sweepT = 0;

  constructor(host: GameHost<F, P>, look: GameLook<F, P>) {
    this.host = host;
    this.look = look;
    this.lanes = new Lanes(this);
    this.waves = new Waves(this);
    this.combat = new Combat(this);
    this.shop = new Shop(this);
    this.saves = new Saves(this);
    this.peel = new Peel(this);
    this.build = new Build(this);
    this.passives = new Passives(this);
    this.director = new BossDirector(this);
    this.flow = new RunFlow(this);
    this.events = new WaveEvents(this);
  }

  /** A fresh run (the scene is reused between runs). The clock is cleared by the scene as it binds it. */
  reset(): void {
    this.run = new Run();
    this.flow.reset();
    this.events.reset();
    this.tally = new DmgTally();
    this.momentum = new Momentum(() => this.run.heatStats);
    this.tipLog = [];
    this.pizzas = [];
    this.feet = [];
    this.clickables = [];
    this.plan = null;
    this.waveActive = false;
    this.bossPending = false;
    this.bossFoot = null;
    this.miniFoot = null;
    this.bossBar2 = null;
    this.over = false;
    this.paused = false;
    this.inUpgrade = false;
    this.location = null;
    this.backdrop = null;
    this.possessedPizza = null;
    this.orders = new Map();
    this.lockedPizzas = new Set();
    this.retreating = false;
    this.minionPool = null;
    this.spawnsPaused = false;
    this.hurryT = 0;
    this.heroT = freshHeroT();
    this.guardStats = freshGuardStats();
    this.waveEvent = null;
    this.waveEvent2 = null;
    this.eventStarted = false;
    this.event2Started = false;
    this.goldenSpawned = false;
    this.miniSpawned = false;
    this.waveSlicesLost = 0;
    this.stageSeen = -1;
    this.stageLost = false;
    this.hitStop = 0;
    this.slowMo = 0;
    this.bannerUntil = 0;
    this.smackCount = 0;
    this.lastKillAt = -9;
    this.autoDealt = 0;
    this.allDealt = 0;
    this.bossBonusGiven = false;
    this.timerStopped = false;
    this.stepAcc = 0;
    this.lanes.reset();
    this.shop.reset();
    this.peel.reset();
    this.build.reset();
    this.passives.reset();
  }

  /** A new run's start (not a resumed one): the Pizzeria's run-start upgrades, endless or not, the perks' own start,
   *  and a dev start's kit (`kit`: the wave it begins at; `act2`: the old Act 2 start) or tips. */
  begin(o: { endless: boolean; endlessPlus: boolean; kit: number | null; act2: boolean; tips?: number }): void {
    const run = this.run;
    // the Pizzeria's run-start upgrades (Effect.RunStart: Pre-Heated Peel's full meter, Head Start's topping)
    for (const a of runStartActs(save.meta)) {
      if (a.a === 'meter') run.super = Math.min(1, run.super + a.add);
      else {
        const pool = UPGRADES.filter((u) => u.rarity === a.rarity && kindOf(u) === UpgradeKind.Permanent && !u.lateMenu);
        run.owned[pick(pool).id] = 1;
      }
    }
    run.endless = o.endless;
    this.perkKit.runStart();
    endlessPlus.on = run.endless && o.endlessPlus;
    endlessPlus.seed = 1 + Math.floor(rng.play() * 1e6);
    if (o.kit !== null) this.devKit(o.kit, o.act2, o.tips);
    if (o.tips) run.coins = o.tips;
  }

  /** Dev starter kit for a run begun at wave w: 5 pizzas (placed by the view), the toppings a played run has bought by
   *  then and roughly the tips it holds. A played run (the balance sim, Mild to Hot) buys about one and a half cards a
   *  wave, a little over half of them Common, a quarter Rare, an eighth Epic and the odd Legendary (its first Epics
   *  by wave 10, Legendaries by 20): the kit deals as many, in those shares. (It dealt a topping per 3 waves, a
   *  quarter of a played run's, Common or Rare until wave 30: kit starts lost bosses that played runs beat, T-Rex
   *  Toes at wave 20 6 times in 8.) The old Act 2 start: 6, Common or Rare, at w = 31. */
  private devKit(w: number, act2: boolean, tips: number | undefined): void {
    const run = this.run;
    run.act2Start = act2;
    // (never a Late Menu topping: a played run can't have one before wave 60, and the pools stay as they were)
    const permanent = (keep: (r: Rarity) => boolean) => UPGRADES.filter((u) => kindOf(u) === UpgradeKind.Permanent && !u.lateMenu && keep(u.rarity));
    const give = (u: (typeof UPGRADES)[number]) => (run.owned[u.id] = Math.min(u.maxLevel, (run.owned[u.id] ?? 0) + 1));
    if (act2) {
      const pool = permanent((r) => Rarity.atMost(r, Rarity.Rare));
      for (let i = 0; i < 6; i++) give(pick(pool));
    } else {
      const tiers = [Rarity.Common, Rarity.Rare, Rarity.Epic, Rarity.Legendary];
      const pools = tiers.map((t) => permanent((r) => r === t));
      // (the shares: Common 55, Rare 28, Epic 13, Legendary 4; none rarer than wave w deals)
      const shares = [55, 28, w >= 10 ? 13 : 0, w >= 20 ? 4 : 0];
      const total = shares.reduce((s, x) => s + x, 0);
      for (let i = 0; i < Math.round(w * 1.5); i++) {
        let roll = rng.play() * total;
        const tier = shares.findIndex((s) => (roll -= s) < 0);
        give(pick(pools[Math.max(0, tier)]));
      }
    }
    run.coins = tips ?? Math.round(w * 14);
    run.pizzasBought = 2;
  }

  // ——— the step ———

  /** The frame's real seconds go into the accumulator and come out as whole fixed steps, 60 a second,
   *  so every machine (and the sim) plays the same steps
   *  whatever its frame rate. Returns how far the world is into its next step (0…1: the feet are drawn between). */
  advance(real: number): number {
    this.stepAcc = Math.min(this.stepAcc + real, STEP_SEC * 4);
    while (this.stepAcc >= STEP_SEC - STEP_EPS) {
      this.stepAcc = Math.max(0, this.stepAcc - STEP_SEC);
      this.step(STEP_SEC);
    }
    return Math.min(1, this.stepAcc / STEP_SEC);
  }

  /** One fixed step of the world: `real` seconds (1/60) of the frame's time, slowed by hit-stop, slow-mo and Speed
   *  Force into the world's `dt` (the step the feet, the perks, the fights and the game clock move on). */
  step(real: number): void {
    // (the lane caches are per step)
    this.frameNo++;
    for (const f of this.feet) this.look.footStep(f);
    let scale = 1;
    if (this.hitStop > 0) {
      this.hitStop -= real;
      scale = 0.06;
    }
    if (this.slowMo > 0) {
      this.slowMo -= real;
      scale = Math.min(scale, 0.3);
      this.look.slowTweens(true);
      if (this.slowMo <= 0) this.look.slowTweens(false);
    }
    // Speed Force (The Flashfoot) slows the world, not the peel
    if (!this.paused && !this.inUpgrade) scale = Math.min(scale, this.heroes.worldScale());
    const dt = real * scale;
    if (!this.paused && !this.over) this.heroStep(real);
    this.peel.follow(real);
    if (this.hurryT > 0) this.hurryT -= dt;
    // the game clock moves with the world (between waves and after the run too, so what's in the air lands or goes)
    if (!this.paused) this.clock.tick(dt);
    if (!this.paused && !this.over && !this.inUpgrade) {
      this.waves.spawnTick(dt);
      this.lanes.laneTick(dt);
      for (const p of this.pizzas) if (p.tickFreeze(dt)) this.build.recompute();
      for (const f of this.feet) if (f.alive) f.update(dt, 1);
      this.director.update(dt);
      this.feet = this.feet.filter((f) => f.state !== 'gone');
      this.look.sortFeet();
      this.passives.step(dt);
      // the STATS tab's pace: real seconds with a foot on the table to smack
      let n = 0;
      if (this.waveActive) {
        for (const f of this.feet) if (f.hittable) n++;
        if (n) this.tally.tick(real, n);
      }
      // momentum drains through the whole wave unless the player can't smack (a window open, the peel stunned): it used
      // to hold whenever no foot was hittable and through every kill's hit-stop, and a stacked build kills so fast that
      // it barely ever drained. A gap with nothing on the table costs nothing (there's nothing for the toppings to hit),
      // and one smack when feet arrive brings it back.
      this.momentum.tick(real, this.waveActive && !this.over && !this.host.modalOpen() && this.peel.stunT <= 0);
      // the first time momentum runs low in a save (with automatic damage worth mentioning): a one-off tip
      if (this.momentum.value < MOMENTUM.tipBelow && this.autoDealt >= 100 && this.autoDealt >= this.allDealt * 0.1) this.look.momentumTip();
      this.perkKit.update(dt);
      this.peel.tick(dt);
      this.throws.update(dt);
      this.outbreak.update(dt);
      if (this.waveActive) this.kit.tick(dt, real);
      if (this.run.combo > 0) {
        this.run.comboTimer -= dt;
        if (this.run.combo > 0 && this.run.comboTimer <= 0) this.run.combo = 0;
      }
      this.waves.checkWaveEnd();
    }
  }

  /** Every step: the hero kit, then the goal trackers (four times a second). */
  private heroStep(real: number): void {
    this.heroes.update(real);
    // tips earned (never spent) count towards Cat-Toe-Woman
    const dc = this.run.coins - this.heroT.coins;
    if (dc > 0 && !this.inUpgrade) this.tracker.tipsEarned(dc);
    this.heroT.coins = this.run.coins;
    this.heroT.tick += real;
    if (this.heroT.tick < 0.25 || !this.waveActive) return;
    this.heroT.tick = 0;
    this.tracker.emit('tick', { feet: this.feet, now: this.clock.now });
    bestGoal('crustPeak', save.crusts);
    // a foot knocked all the way back up to the top of its dive
    for (const f of this.feet) {
      if (!f.alive || f.isBossLike) continue;
      if (f.state !== 'descend') f.brain.topped = 0;
      else if (!f.brain.topped && f.y <= 112) {
        f.brain.topped = 1;
        this.tracker.emit('knockedTop', { foot: f });
      }
    }
  }

  /** The run timer: real time (not slow-mo), kept in whole microseconds (a frame's timestamp has sub-millisecond
   *  precision). The scene doesn't update while paused or with the tab hidden, so neither does it. */
  timeRun(deltaMs: number): void {
    if (this.over || this.timerStopped) return;
    this.run.elapsedUs += Math.round(Math.min(250, deltaMs) * 1000);
    this.run.elapsed = this.run.elapsedUs / 1e6;
  }

  /** The run's over: every foot still standing leaves the table over the next 0.6 s. */
  feetLeave(): void {
    for (const f of this.aliveFeet()) this.clock.after(rng.play() * 600, () => f.alive && f.escape());
  }

  /** A target a smack can hit (a boss prop, a wave event, a kit's pot). */
  addClickable(c: Clickable): void {
    this.clickables.push(c);
    this.clickSeen.set(c, this.host.realNow()); // real-time: sweeping long-dead targets is housekeeping, not play
  }

  /** Drop targets that haven't been live for 60 s (a target can be dormant for a while and come back): every two real
   *  seconds, each frame's real time `dt`. */
  sweepClickables(dt: number): void {
    this.sweepT += dt;
    if (this.sweepT < 2) return;
    this.sweepT = 0;
    const now = this.host.realNow(); // real-time: sweeping long-dead targets is housekeeping, not play
    this.clickables = this.clickables.filter((c) => {
      if (c.alive()) {
        this.clickSeen.set(c, now);
        return true;
      }
      return now - (this.clickSeen.get(c) ?? now) < 60;
    });
  }

  /** A moment of slow motion (a boss's big move, Volcano Calzone's eruption), unless motion is reduced. */
  dramatic(sec: number): void {
    if (save.settings.reducedMotion) return;
    this.slowMo = Math.max(this.slowMo, sec);
  }

  /** The Ghost takes a pizza, or lets go (null): its perks are off while it's in it, and turned against you. */
  possess(p: P | null): void {
    const old = this.possessedPizza;
    // (set first: the pizza let go is no longer haunted when it's redrawn)
    this.possessedPizza = p;
    if (old) {
      old.flags.possessed = false;
      this.look.redraw(old);
    }
    if (p) {
      p.flags.possessed = true;
      this.look.fx.quip(p.x, p.surfaceY - 170, `${p.type.name.toUpperCase()} IS POSSESSED`, '#c9a8ff', 38);
      this.look.hurt(p);
      // (its perk struck through: every perk it has is off while the Ghost is in it)
      this.look.redraw(p);
    }
    this.build.recompute();
  }

  /** The Ghost's pizza: kept in step with the pizza's own `haunted`, so its perks are off however it's set or cleared
   *  (PizzaState.perk). */
  get possessedPizza(): P | null {
    return this.haunting;
  }
  set possessedPizza(p: P | null) {
    if (this.haunting) this.haunting.haunted = false;
    this.haunting = p;
    if (p) p.haunted = true;
  }

  alivePizzas(): P[] {
    // pizzas the Sole Proprietor Unbound has eaten are off the table (and their perks with them) until he lets them go
    return this.pizzas.filter((p) => !p.dead && !p.flags.eaten);
  }

  aliveFeet(): F[] {
    return this.feet.filter((f) => f.alive);
  }

  neighbours(p: P): P[] {
    const sorted = [...this.pizzas].sort((a, b) => a.x - b.x);
    const i = sorted.indexOf(p);
    return [sorted[i - 1], sorted[i + 1]].filter((q): q is P => !!q && !q.dead);
  }

  /** A wave is being fought (Arena.inWave). */
  inWave(): boolean {
    return this.waveActive && !this.over;
  }

  /** Perk texts that count with the wave (Tuna & Sweetcorn) follow the wave the next payout is for. */
  syncPerkWave(n: number): void {
    if (perkWave() === n) return;
    setPerkWave(n);
    for (const p of this.pizzas) this.look.perkLine(p);
  }

  giveTips(n: number, x: number, y: number): void {
    if (n <= 0) return;
    this.run.coins += n;
    this.look.tips(n, x, y);
  }

  healPizza(p: P, n: number): void {
    const healed = p.heal(n);
    if (healed) this.look.healed(p, healed);
  }

  // ——— the centre banners and the NEW FOOT card ———

  /** A centre banner (the look draws it), with its time on screen (bannerShown). */
  banner(big: string, small: string, kind: 'boss' | 'loc' | 'clear' | 'phase' = 'boss', desc?: string): void {
    this.bannerShown(!!desc);
    this.look.banner(big, small, kind, desc);
  }

  /** A centre banner shows (the core's own: a wave's, a place's, a boss's incoming…): on screen 2.3 s, or with an
   *  explanation long enough to read (3.8 s, 4.8 on Mild: the scene's banner shows it as long). */
  bannerShown(explained = false): void {
    this.bannerUntil = this.host.realNow() + (explained ? bannerExplainedSec(this.run.heat) : BANNER_SEC);
  }

  /** The first sighting of a foot: its NEW FOOT card shows once the banner on screen has gone, and on Mild and Regular
   *  the fight slows as it does (on the game clock: the wait is the banner's real time, so a hit-stop meanwhile
   *  delays the slow-down a little; the browser and Node alike). */
  newFootCard(type: FootType): void {
    const wait = Math.round(Math.max(0, this.bannerUntil - this.host.realNow()) * 1000);
    this.host.newFootCard(type, wait);
    const st = save.settings;
    if (st.slowNewCards && !st.reducedMotion && (this.run.heat === 'mild' || this.run.heat === 'regular')) {
      this.clock.after(wait, () => {
        if (!this.over) this.slowMo = Math.max(this.slowMo, 0.6);
      });
    }
  }

  // ——— the peels' unlocks (src/data/peelDefs.ts) ———

  /** Unlock every peel whose goal is met (`toasts`: tell the player). */
  earnPeels(toasts = true): void {
    const got = checkPeelAchievements();
    if (toasts) this.look.peelsUnlocked(got);
  }

  /** A shiny foot defeated: its shiny peel. */
  shinyPeel(footId: string): void {
    const d = grantShinyFoot(footId);
    if (d) this.look.peelsUnlocked([d]);
  }

  /** Roll a wave event's rare drop (the drop toppings make it likelier; shiny and ultra-rare drops only on Hot or
   *  hotter), and the peels its doing earned. */
  rollDrop(ev: EventId, x: number, y: number): void {
    const roll = this.kit.dropRoll(ev);
    const dropMult = this.perkKit.eventDropMult();
    const drop = PEEL_HEATS.has(this.run.heat) ? rollEventDrop(ev, () => roll() / dropMult) : null;
    if (drop) this.look.peelDropped(x, y, drop.drop!.chance < 0.01);
    this.look.peelsUnlocked([...(drop ? [drop] : []), ...checkPeelAchievements()]);
    persist();
  }

  /** Note the peels owned and every locked goal's progress as the run begins (the end-of-run summary's). */
  beginRunGoals(): void {
    const r = this.run;
    r.startPeels = [...save.peels];
    r.goalStart = {};
    for (const d of peelData()) if (d.progress && !hasPeel(d.id)) r.goalStart[`peel:${d.id}`] = d.progress()[0];
    // (a goal whose pizza is yours already, by its other route, has nothing left to win)
    for (const m of MILESTONES) if (!save.milestones.includes(m.id) && !(m.pizza && save.unlockedPizzas.includes(m.pizza))) r.goalStart[`ms:${m.id}`] = milestoneProgress(m.id)[0];
  }

  /** Fig & Prosciutto Rose is on the table (it earns Golden Crusts). */
  figOnTable(): boolean {
    return this.alivePizzas().some((p) => hasRule(p, Rule.CrustEarner));
  }

  /** Heat: how many phases main bosses get (mini-bosses one fewer); the endless loops add one. */
  bossPhases(): number {
    return this.run.heatStats.bossPhases + (this.plan && this.plan.loop > 0 ? 1 : 0);
  }

  /** The heat's foot-count multiplier (Mild 0.8 … Inferno 1.45): scales boss summons. */
  heatCount(): number {
    return this.run.heatStats.heatCount;
  }

  /** Switch a pizza's perk off for `sec` (adds to a freeze already running). */
  freezePerk(p: P, sec: number): void {
    if (p.dead) return;
    const was = p.perkFrozen;
    p.freezePerk(sec);
    if (!was) {
      this.look.perkFrozen(p);
      this.build.recompute();
    }
  }

  hurry(mult: number, sec: number): void {
    this.hurryMult = mult;
    this.hurryT = sec;
  }
}
