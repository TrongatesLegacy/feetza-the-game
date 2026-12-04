// The core with no view: a `Game` whose look draws nothing and whose host answers from state, run in Node by
// npm run check's core test (scripts/core-node/test.mjs) and by the Node sim (`simNode`: scripts/sim/run.mjs --node,
// scripts/sim/node.mjs). No Phaser, no page, no canvas: anything the core still reaches for there fails the test.
//
// - Feet and pizzas are the core's own state (FootState, PizzaState) with no picture (`look` null).
// - Every Look is `nullLook()`: each call draws nothing and returns nothing. A view's hand-off (a field a beat leaves
//   for the view to fill) keeps the value the core last set.
// - The content's rules (the acts' feet, their act rules and the acts' hero moves: src/core/content.ts) run here as on
//   the scene; a view's hand-off they read (the chariot's hub, the goon's bomb) is answered from the foot's state.
// - The run's flow, the thrown props, the wave events and the peels' unlocks are the core's and run here as on the
//   scene. Their looks answer what the rules wait on: a first-time card is taken as seen at once, the ending plays at
//   once, the Signal fades and drifts on the game clock (the browser's on Phaser's time), Zombie Outbreak's turn needs
//   no look.
// - What the page does around the scene is kept as the page keeps it (NodePage): the shop's windows and ACT COMPLETE's
//   wait for the bot to press them, as the sim's bot presses the page's; the page's timers run on the sim's clock (the
//   NEW FOOT card's slow-down after the banner on screen), the scene's on its Phaser time (the peels earned a moment
//   after a wave clears); the scene's frame is played as its update plays it (nodeFrame). Every foot is shown and the
//   next stage's art always ready. What still differs from the browser is listed in .claude/plans/core-split.md.

import { FOOT_DISPLAY, FootState, type GuardLook, type GuardSnap } from './foot';
import { Game, type GameHost, type GameLook } from './game';
import { PizzaState } from './pizza';
import { heroKitHost, outbreakHost, perkKitArena, perkKitHost, runView, throwsHost, toppingKitHost } from './hosts';
import { Throws } from './throws';
import type { RunFlowLook, RunStart } from './runFlow';
import type { EventsLook } from './events';
import { ToppingKit } from './toppingKit';
import { ZombieOutbreak, type OutbreakLook } from './outbreak';
import { hasPeel, peelById } from '../data/peelDefs';
import { PizzaPerkKit } from './perkKit';
import { HeroDirector } from './heroMoves';
import { CORE_FOOT_FX, coreActs, coreContentFrame, coreContentHooks } from './content';
import type { LegendActs, LegendArena, LegendHost } from './legendHost';
import { Act1Legends } from './legends1';
import { Act2Legends } from './legends2';
import { Act3Legends } from './legends3';
import { Act4Legends } from './legends4';
import { Act5Legends } from './legends5';
import { Act6Legends } from './legends6';
import { Act7Legends } from './legends7';
import { Act8Legends } from './legends8';
import { Act9Legends } from './legends9';
import { Act10Legends } from './legends10';
import { Legends11 } from './legends11';
import { pizzaHooks } from './pizza';
import { rng } from './rng';
import { applyDevStart, playSim, simDefaults, simProfile, type SimHost, type SimOpts, type SimResult } from './bot';

// (the sim's defaults, for scripts/sim/run.mjs: an errored run's options, as a played one's)
export { simDefaults } from './bot';
import { footShape } from '../art/feetArt';
import { CX } from '../art/feetCommon';
import { styleFor } from '../art/style/registry';
import { Trait } from '../effects/trait';
import { typeHas } from '../data/footTraits';
import '../content/footKinds';
import '../content/style';
import type { HeatId } from '../data/difficulty';
import type { RunSnapshot } from '../game/snapshot';
import { HeroTracker } from '../game/heroGoals';
import { setRunHeat } from '../game/heatRules';
import { setNemesisPeel } from '../game/nemesis';
import { PeelBus } from '../game/peelBus';
import { setPerkWave } from '../data/perkWave';
import { seedCosmetic } from '../systems/cosmeticRandom';
import { phaseCardsMuted, save } from '../systems/save';


/** A look that draws nothing: every member is a call that does nothing and returns nothing, and a member's members
 *  are the same (look.fx.quip). `over` gives the few that must answer something. */
export function nullLook<T extends object>(over: Partial<T> = {}): T {
  return new Proxy(over as T, {
    get: (t, k) => (k in t ? t[k as keyof T] : typeof k === 'symbol' || k === 'then' ? undefined : NOOP),
  });
}
const NOOP: unknown = new Proxy(function () {}, { get: (_t, k) => (typeof k === 'symbol' || k === 'then' ? undefined : NOOP), apply: () => undefined });

/** The Legendaries' acts with no looks (the view's LegendKit, src/game/pizzaLegends.ts, without its sprites). */
class NodeLegends implements LegendActs {
  readonly act1: Act1Legends;
  readonly act2: Act2Legends;
  readonly act3: Act3Legends;
  readonly act4: Act4Legends;
  readonly act5: Act5Legends;
  readonly act6: Act6Legends;
  readonly act7: Act7Legends;
  readonly act8: Act8Legends;
  readonly act9: Act9Legends;
  readonly act10: Act10Legends;
  readonly batch11: Legends11;
  constructor(field: LegendArena, host: LegendHost) {
    this.act1 = new Act1Legends(field, host, nullLook());
    this.act2 = new Act2Legends(field, host, nullLook());
    this.act3 = new Act3Legends(field, host, nullLook());
    this.act4 = new Act4Legends(field, host, nullLook());
    this.act5 = new Act5Legends(field, host, nullLook());
    this.act6 = new Act6Legends(field, host, nullLook());
    this.act7 = new Act7Legends(field, host, nullLook());
    this.act8 = new Act8Legends(field, host, nullLook());
    this.act9 = new Act9Legends(field, host, nullLook());
    this.act10 = new Act10Legends(field, host, nullLook());
    this.batch11 = new Legends11(field, host, nullLook());
  }
  private all() {
    return [this.act1, this.act2, this.act3, this.act4, this.act5, this.act6, this.act7, this.act8, this.act9, this.act10, this.batch11];
  }
  runStart(): void {
    for (const a of this.all()) a.runStart();
  }
  damageMult(): number {
    return this.act3.damageMult();
  }
  clear(): void {
    for (const a of this.all()) if ('clear' in a) a.clear();
  }
}

export type NodeGame = Game<FootState, PizzaState>;

export interface NodeStart {
  heat: HeatId;
  /** The table's pizzas (default: a random lineup, as a new run's). */
  lineup?: string[];
  /** The wave the run begins at (default 1). */
  wave?: number;
  /** A dev kit start at `wave` (the scene's ?kit start): five pizzas, a topping per 3 waves and the tips a run holds
   *  by then, the run opening in the shop before it. */
  kit?: boolean;
  /** The ability peel played (default the Classic): any peel, a hero's, a god's or a zombie peel too, unlocked for the
   *  run as the sim unlocks it (src/core/bot.ts simProfile). */
  peel?: string;
  /** Dev, as the sim's options: the table enhanced, and toppings owned from the start (by id and level; a one-use
   *  topping is armed). Applied once the run is under way (applyDevStart, src/core/bot.ts), where the sim applies them. */
  enhance?: boolean;
  toppings?: Record<string, number>;
  /** Keep going past the journey's end (endless), and Endless+ (every place, boss and foot shuffled from wave 101), as
   *  the new-run screen starts them. */
  endless?: boolean;
  endlessPlus?: boolean;
  /** A saved run resumed in its shop (its heat and its peel are the save's, as the scene resumes one). */
  snapshot?: RunSnapshot;
}

/** A guard foot's shield with no picture: a silver tray knocked off or thrown is handed to the core from where it
 *  rests on the foot (its style's box, at the foot's scale), not where the drawn rig holds it this frame (the
 *  view's GuardSnap: src/game/guardShield.ts). Its widths are the box's with the texture's padding. */
function nodeGuard(f: FootState): GuardLook {
  const def = styleFor(f.type.id)?.shield;
  const snap = (): GuardSnap | null => {
    if (!def) return null;
    const w = def.box.w + 2 * SHIELD_PAD;
    return { key: '', back: '', x: f.x + (def.box.x + def.box.w / 2 - CX) * f.scale, y: f.y + (def.box.y + def.box.h / 2 - f.shape.footHeight) * f.scale, scale: f.scale, rot: 0, kw: w, bw: w };
  };
  return nullLook<GuardLook>({ away: snap, broke: () => (def?.material === 'silver' ? snap() : null), deflected: () => false, throwOff: () => null });
}
/** The shield texture's padding round its box (design px: src/game/guardShield.ts PAD). */
const SHIELD_PAD = 12;

// ——— the page around the scene ———

/** Where the page's clocks stand as a run starts, as the sim sets them (src/devSim.ts GameClock: a fresh page's first
 *  run): performance.now() and Date.now() from fixed numbers, moved on by the sim's steps. */
const PERF_BASE = 10_000_000;
const DATE_BASE = Date.UTC(2026, 0, 5, 12);

/** A window the run waits on, which the bot presses as the sim's bot presses the page's (src/devSim.ts clearWindows):
 *  a pick (a free pick, Peel Roulette, Pizza Slots' prize), the Saffron Crown's picker, the pizza swap, ACT COMPLETE's
 *  or the endless victory's Keep Going. `press` is false while it can't be pressed. */
interface NodeWindow {
  kind: 'pick' | 'crown' | 'swap' | 'act';
  press(): boolean;
}
/** The order the sim's bot looks for them in. */
const WINDOW_ORDER: NodeWindow['kind'][] = ['pick', 'crown', 'swap', 'act'];

/** What the page keeps around the scene, kept in Node as the page keeps it under the sim: the windows open, the
 *  page's timers on the sim's clock (src/devSim.ts GameClock: due after each step, earliest first), the scene's
 *  Phaser timers on its frames (Phaser's Clock: added this frame, counted from the next; due before the frame's
 *  update), the HUD's centre banner (the NEW FOOT card waits for it) and the scene's real seconds. */
export class NodePage {
  /** The scene's real seconds (its frames' time, each capped at 50 ms): the hero goals' and the sweeps' clock. */
  realSec = 0;
  /** The sim's clock: milliseconds since the run's page clock started. */
  ms = 0;
  windows: NodeWindow[] = [];
  /** The smack log (the sim's trace). */
  onSmack: ((x: number, y: number, blocked?: string, result?: string) => void) | null = null;
  private bannerUntil = 0;
  private timers: { id: number; at: number; fn: () => void }[] = [];
  private nextId = 1;
  private phaserNew: { elapsed: number; delay: number; fn: () => void; done: boolean }[] = [];
  private phaserOn: { elapsed: number; delay: number; fn: () => void; done: boolean }[] = [];
  /** performance.now() and Date.now() on the page. */
  perfNow(): number {
    return PERF_BASE + this.ms;
  }
  dateNow(): number {
    return DATE_BASE + this.ms;
  }
  /** The page's setTimeout. */
  setTimeout(fn: () => void, ms: number): void {
    this.timers.push({ id: this.nextId++, at: this.ms + Math.max(0, Number(ms) || 0), fn });
  }
  /** The sim's clock moves on a step; the timers that fell due run, earliest first. */
  advance(dt: number): void {
    this.ms += dt;
    for (let guard = 0; guard < 500; guard++) {
      let due: (typeof this.timers)[number] | null = null;
      for (const t of this.timers) if (t.at <= this.ms && (!due || t.at < due.at || (t.at === due.at && t.id < due.id))) due = t;
      if (!due) return;
      this.timers.splice(this.timers.indexOf(due), 1);
      due.fn();
    }
  }
  /** The scene's `this.time.delayedCall`. */
  delayedCall(ms: number, fn: () => void): void {
    this.phaserNew.push({ elapsed: 0, delay: ms, fn, done: false });
  }
  /** The scene's Phaser clock at the start of its frame: the timers added since the last frame join, then each moves on
   *  by the frame's delta and fires once it's due. */
  phaserStep(delta: number): void {
    this.phaserOn.push(...this.phaserNew.splice(0));
    for (const e of this.phaserOn) {
      if (e.done) continue;
      e.elapsed += delta;
      if (e.elapsed >= e.delay) {
        e.done = true;
        e.fn();
      }
    }
    this.phaserOn = this.phaserOn.filter((e) => !e.done);
  }
  /** A centre banner shows for `ms` (src/ui/ui.ts banner). */
  banner(ms = 2300): void {
    this.bannerUntil = this.perfNow() + ms;
  }
  /** How long a NEW FOOT card waits for the banner on screen (src/ui/ui.ts newFoot). */
  bannerWait(): number {
    return Math.max(0, this.bannerUntil - this.perfNow());
  }
  open(w: NodeWindow): void {
    this.windows.push(w);
  }
  close(w: NodeWindow): void {
    this.windows = this.windows.filter((x) => x !== w);
  }
  /** Press the first window the bot looks for: true if it pressed one. */
  press(): boolean {
    for (const kind of WINDOW_ORDER) {
      const w = this.windows.find((x) => x.kind === kind);
      if (w && w.press()) return true;
    }
    return false;
  }
  /** What's open, by the page's names for them (a stall's report). */
  names(): string[] {
    return this.windows.map((w) => ({ pick: 'pickwin', crown: 'swap2 crown2', swap: 'swap2', act: 'act' })[w.kind]);
  }
}

/** The host with no page: what the scene answers, answered from state (or as the scene does with nothing to show),
 *  its page's part by the NodePage. */
function nodeHost(gr: () => NodeGame, page: NodePage): GameHost<FootState, PizzaState> {
  const g = () => gr();
  return {
    // (the content's rules: src/core/content.ts)
    content: coreContentHooks(g),
    modalOpen: () => page.windows.length > 0,
    devError: (msg) => {
      throw new Error(msg);
    },
    possess: (p) => g().possess(p),
    logSmack: (x, y, blocked, result) => page.onSmack?.(x, y, blocked, result),
    realNow: () => page.realSec,
    makeFoot: (type, x, opts) => {
      const f = new FootState(type, x, { ...opts, displayScale: FOOT_DISPLAY, shape: footShape(type), clock: () => g().clock });
      if (typeHas(type, Trait.Guard)) f.guardFx = nodeGuard(f);
      return f;
    },
    shown: () => true,
    wave: (n) => coreActs.wave(g(), n),
    // (the card shows once the banner on screen has gone, and on Mild and Regular the fight slows as it does: the
    // page's timer, as the scene's)
    newFootCard: () => {
      const wait = page.bannerWait();
      const st = save.settings;
      if (st.slowNewCards && !st.reducedMotion && (g().run.heat === 'mild' || g().run.heat === 'regular')) {
        page.setTimeout(() => {
          if (!g().over) g().slowMo = Math.max(g().slowMo, 0.6);
        }, wait);
      }
    },
    // (the scene's are on its own timer, Phaser's)
    peelAchievementsSoon: () => page.delayedCall(1200, () => g().earnPeels()),
    placePeelNear: () => {},
    evictArt: () => {},
    warmFeet: () => {},
    makePizza: (type, x, y, scale, slices) => new PizzaState(type, x, y, scale, slices, () => g().clock),
    realTimer: (ms, fn) => page.setTimeout(fn, ms),
    stageReady: () => true,
  };
}

/** The phase banners' time on screen with an explanation (the scene's banner: longer on Mild). */
const explainedMs = (heat: HeatId) => (heat === 'mild' ? 4800 : 3800);

/** A new run's `Game` with no view, set up as the scene sets one up (src/scenes/GameScene.ts create) with the run's
 *  peel; its first wave begins 700 ms into the game clock. `page` keeps what the page around the scene keeps. */
export function nodeGame(o: NodeStart, page: NodePage = new NodePage()): NodeGame {
  let game: NodeGame | null = null;
  const gg = () => game!;
  const opened = (kind: NodeWindow['kind'], press: (close: () => void) => boolean) => {
    const w: NodeWindow = { kind, press: () => press(() => page.close(w)) };
    page.open(w);
  };
  const look = nullLook<GameLook<FootState, PizzaState>>({
    portrait: () => '',
    peelLook: () => 0xffd23f,
    // (the centre banners the NEW FOOT card waits for: the core's, as the scene shows them)
    banner: (_big, _small, _kind, desc) => page.banner(desc ? explainedMs(gg().run.heat) : undefined),
    bossIncoming: (_id, band) => page.banner(band ? explainedMs(gg().run.heat) : undefined),
    newPlace: () => page.banner(),
    waveBanner: () => page.banner(),
    waveCleared: () => page.banner(),
    warBand: (boss) => void (!boss && page.banner()),
    // (the shop's windows wait for the bot: it presses the first card or tile, or the button as the window offers it)
    pickWindow: (w) =>
      opened('pick', (close) => {
        close();
        w.onPick(w.options[0].u.id);
        return true;
      }),
    rouletteWindow: (w) =>
      opened('pick', (close) => {
        close();
        w.onPick(w.options[0]);
        return true;
      }),
    // (Pizza Slots' prize: ADD IT, as the page's bot presses it)
    slotsPrizeWindow: (w) =>
      opened('pick', (close) => {
        close();
        w.onChoose('add');
        return true;
      }),
    crownPicker: (w) => {
      const picked = w.pizzas.findIndex((p) => !p.dead);
      opened('crown', (close) => {
        if (picked < 0) return true;
        close();
        w.onPick(picked);
        return true;
      });
    },
    // (a new plate when there's room, else the first eaten or stale pizza, else the first: the window's own pick)
    swapPicker: (w) => {
      const first = w.current.findIndex((p) => p.dead || p.stale);
      const picked = w.canAdd ? -1 : first >= 0 ? first : w.current.length ? 0 : -1;
      opened('swap', (close) => {
        close();
        w.onChoose(picked);
        return true;
      });
    },
    // (the run's flow with no page: a card is taken as seen at once, a phase card never shows (they're muted, as in
    // the sim), the ending plays at once; ACT COMPLETE's and the endless victory's Keep Going wait for the bot, the
    // run's end closes every window)
    // (the Signal's fade and drift, which the browser runs on Phaser's time: here on the game clock, as long)
    events: nullLook<EventsLook<FootState>>({
      signalIn: (sg) => {
        const { x } = sg.at;
        const st = { t: 0 };
        game!.clock.tween({
          targets: st,
          t: 1,
          duration: 6000,
          onUpdate: () => {
            const ms = st.t * 6000;
            sg.at.x = x + 40 * st.t;
            sg.at.alpha = ms < 900 ? (0.75 * ms) / 900 : ms < 5100 ? 0.75 : (0.75 * (6000 - ms)) / 900;
          },
        });
      },
    }),
    flow: nullLook<RunFlowLook<FootState>>({
      intro: (_id, closed) => {
        closed();
        return () => {};
      },
      phaseCard: () => null,
      ending: (done) => done(),
      actComplete: () =>
        opened('act', (close) => {
          const g = gg();
          if (!g.inUpgrade || g.shop.cur) return false;
          if (g.paused) return true;
          close();
          g.flow.keepGoing();
          return true;
        }),
      victory: () => {
        if (!gg().run.endless) return;
        opened('act', (close) => {
          const g = gg();
          if (!g.inUpgrade || g.shop.cur) return false;
          if (g.paused) return true;
          close();
          g.flow.keepGoingEndless();
          return true;
        });
      },
      over: () => void (page.windows = []),
    }),
  });
  const g: NodeGame = new Game<FootState, PizzaState>(nodeHost(gg, page), look);
  game = g;
  // (the sim's save: a player past the tutorial who has seen the first-time cards, phase cards muted: src/dev.ts
  // skipIntros)
  phaseCardsMuted.on = true;
  save.tutorialDone = true;
  save.seenIntros = [...new Set([...save.seenIntros, 'shop', 'kinds', 'swap', 'freshness', 'phases', 'mini', 'events', 'golden', 'tiers', 'rebake', 'sungap'])];
  g.reset();
  g.clock.clear();
  const heat = o.snapshot?.heat ?? o.heat;
  g.run.heat = heat;
  setRunHeat(heat);
  g.director.clear(false);
  g.kit = new ToppingKit(toppingKitHost(g), nullLook());
  // (a foot's turn needs no look built here)
  g.outbreak = new ZombieOutbreak(outbreakHost(g), nullLook<OutbreakLook>({ turn: () => true }));
  g.perkKit = new PizzaPerkKit(perkKitArena(g), perkKitHost(g), nullLook(), (host) => {
    const field: LegendArena = { allFeet: () => g.feet, allPizzas: () => g.pizzas, alivePizzas: () => g.alivePizzas(), now: () => g.clock.now, clock: () => g.clock, peelPoint: () => g.peel.pos };
    return new NodeLegends(field, host);
  });
  g.throws = new Throws(throwsHost(g), nullLook());
  g.peelBus = new PeelBus(g.peel.busHost());
  // the run's peel (unlocked for it, as the sim does; a resumed run's is its save's), and the nemesis stage it brings
  const chosen = o.peel && peelById(o.peel) ? o.peel : 'classic';
  if (chosen !== 'classic' && !save.peels.includes(chosen)) save.peels.push(chosen);
  save.peel = chosen;
  const saved = o.snapshot?.peel;
  const peel = saved && peelById(saved) && hasPeel(saved) ? saved : chosen;
  setNemesisPeel(peel);
  g.heroes = new HeroDirector(heroKitHost(g), { kit: nullLook(), heroes: nullLook(), gods: nullLook() });
  g.tracker = new HeroTracker(
    () => runView(g),
    () => g.earnPeels(),
  );
  pizzaHooks.healed = (_p, n) => g.tracker.emit('healed', { n });
  pizzaHooks.revived = (p, n) => {
    g.tracker.emit('revive', { onTable: () => !p.dead && g.pizzas.includes(p) });
    if (n) g.tracker.emit('healed', { n });
  };
  const start: RunStart = { heat: o.heat, lineup: o.lineup, kit: o.kit, wave: o.wave, endless: o.endless, endlessPlus: o.endlessPlus, snapshot: o.snapshot };
  g.flow.table(start);
  // (its trail colour is its look's: Node's is the Classic's gold, a look only)
  g.peel.begin(peel, 0xffd23f, o.snapshot?.ability ?? true);
  g.flow.begin(start);
  g.flow.open(start);
  return g;
}

/** The run's module-level state let go (the scene's shutdown). */
export function endNodeGame(g: NodeGame): void {
  g.over = true;
  coreActs.reset(g);
  g.director.clear(false);
  g.perkKit.clear();
  g.outbreak.clear();
  g.kit.destroy();
  g.heroes.shutdown();
  pizzaHooks.healed = undefined;
  pizzaHooks.revived = undefined;
  setRunHeat(null);
  setPerkWave(null);
  setNemesisPeel('');
}

/** One frame of the scene with no view, as its update plays it (src/scenes/GameScene.ts update): the targets swept,
 *  the scene's real seconds, the content's watchers, the run timer, then the world's fixed steps. */
export function nodeFrame(g: NodeGame, page: NodePage, deltaMs: number): void {
  const real = Math.min(0.05, deltaMs / 1000);
  g.sweepClickables(real);
  page.realSec += real;
  coreContentFrame(g, real);
  g.timeRun(deltaMs);
  g.advance(real);
}

export interface NodeRun extends NodeStart {
  /** Play until this wave is cleared (or the run ends). */
  waves: number;
  /** The bot smacks every `rate` ms of game time (default 260, the sim's). */
  rate?: number;
  /** Give up after this much game time (default 40 minutes). */
  maxMs?: number;
}

export interface NodeResult {
  outcome: 'reached' | 'dead' | 'stalled';
  /** Each wave cleared: when (game ms), the tips, slices and pizzas left, the feet smacked down so far. */
  waves: { wave: number; ms: number; coins: number; slices: number; pizzas: number; smacked: number }[];
  /** The bosses and mini-bosses met. */
  bosses: string[];
  /** The feet met whose rules are the content's (src/core/content.ts: the acts' feet). */
  content: string[];
  steps: number;
  /** The peel played, the toppings owned when the run is under way (levels, after the dev start) and the pizzas
   *  enhanced then. */
  peel: string;
  toppings: number;
  enhanced: number;
  /** A hash of the field every second of game time (each foot's place, health and state, the tips): two runs that
   *  differ anywhere along the way differ here. */
  digest: number;
}

/** The world's step, as the sim plays it (1000/60 ms). */
const DT_MS = 1000 / 60;

/** The core test's smack (the sim's, src/core/bot.ts, at full accuracy, with no random draws): a prop worth
 *  smacking, else the lowest foot it can hurt (a raised guard last); the slam once it's full. */
function testSmack(g: NodeGame): void {
  const prop = g.clickables.find((c) => c.alive() && (c.priority ?? 0) >= 2);
  const ts = g.feet.filter((f) => f.hittable).sort((a, b) => b.y - a.y);
  const t = ts.find((f) => !f.shielded && !f.guardUp) ?? ts.find((f) => !f.shielded) ?? ts[0];
  const at = prop ? { x: prop.x, y: prop.y } : t ? { x: t.cx, y: t.cy } : null;
  if (at) {
    g.peel.moveTo(at.x, at.y);
    nodeSmack(g, at.x, at.y);
  }
  if (g.run.super >= 1) g.peel.press();
}

/** The player's smack, as the scene takes it (src/scenes/GameScene.ts smack): it lands unless the run's over, paused,
 *  in the shop, behind a window or with the peel stunned; a fight watching the smacks hears it either way. */
function nodeSmack(g: NodeGame, x: number, y: number): void {
  if (!g.over && !g.paused && !g.inUpgrade && !g.host.modalOpen() && g.peel.stunT <= 0) g.combat.smack(x, y);
  g.peel.smacked(x, y);
}

/** Play a run with no view (the core test, scripts/core-node/test.mjs): the world stepped at 60 a second, the test's
 *  bot smacking at full accuracy, the shop left at once. */
export function playNode(o: NodeRun): NodeResult {
  const page = new NodePage();
  const g = nodeGame(o, page);
  const rate = o.rate ?? 260;
  const maxMs = o.maxMs ?? 40 * 60_000;
  const out: NodeResult = { outcome: 'stalled', waves: [], bosses: [], content: [], steps: 0, peel: g.peelId, toppings: 0, enhanced: 0, digest: 0 };
  let ms = 0;
  let actMs = 0;
  // (a kit start opens in the shop after the wave before its own: that one wasn't played)
  let cleared = g.run.wave;
  let started = false;
  try {
    while (ms < maxMs) {
      if (!started && (g.waveActive || g.inUpgrade)) {
        started = true;
        applyDevStart(g, o);
        out.toppings = Object.values(g.run.owned).reduce((n, v) => n + v, 0) + g.run.armed.length;
        out.enhanced = g.pizzas.filter((p) => p.flags.enhanced).length;
      }
      page.phaserStep(DT_MS);
      nodeFrame(g, page, DT_MS);
      page.advance(DT_MS);
      ms += DT_MS;
      actMs += DT_MS;
      out.steps++;
      if (out.steps % 60 === 0) {
        let h = out.digest ^ Math.round(g.run.coins);
        for (const f of g.feet) for (const v of [f.x, f.y, f.hp * 10, f.state.length]) h = Math.imul(h ^ Math.round(v), 0x01000193) >>> 0;
        out.digest = h;
      }
      for (const f of g.feet) {
        const list = f.isBossLike || f.type.mini ? out.bosses : CORE_FOOT_FX[f.type.id] ? out.content : null;
        if (list && !list.includes(f.type.id)) list.push(f.type.id);
      }
      if (g.over) {
        out.outcome = 'dead';
        break;
      }
      if (g.inUpgrade && cleared < g.run.wave) {
        cleared = g.run.wave;
        const live = g.alivePizzas();
        out.waves.push({ wave: cleared, ms: Math.round(ms), coins: Math.round(g.run.coins), slices: live.reduce((n, p) => n + p.slices, 0), pizzas: live.length, smacked: g.run.feetSmacked });
        if (cleared >= o.waves) {
          out.outcome = 'reached';
          break;
        }
      }
      if (actMs < rate) continue;
      actMs = 0;
      if (page.press()) continue;
      if (g.inUpgrade && g.shop.cur) {
        // (last pizza standing: the counter's free pizza first)
        if (g.shop.lastStandOpen() && g.shop.cur.counter.length) g.shop.buyPizza(g.shop.cur.counter[0].id);
        else g.shop.next();
      } else if (g.waveActive) testSmack(g);
    }
  } finally {
    endNodeGame(g);
  }
  return out;
}

// ——— the sim in Node ———

/** mulberry32 on the seed: the gameplay stream the sim plays (src/dev.ts seed, as F.startGame seeds it). */
function seeded(n: number): () => number {
  let a = n >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** What the Node sim can't play as the Chrome sim plays it: a reason to refuse the run, or null. */
export function simNodeRefuses(o: SimOpts): string | null {
  if (o.profile && o.profile !== 'fresh' && o.profile !== 'veteran') return `profile '${o.profile}' (fresh or veteran)`;
  if (o.bot && !['full', 'light', 'idle'].includes(o.bot)) return `bot '${o.bot}' (full, light or idle)`;
  if (o.shop && o.shop !== 'rarity' && o.shop !== 'auto') return `shop '${o.shop}' (rarity or auto)`;
  if (!(Number(o.dt ?? 1) > 0)) return `dt ${o.dt}`;
  if (o.stream && o.stream !== 'page' && o.stream !== 'own') return `stream '${o.stream}' (page or own)`;
  return null;
}

/** One run of the balance sim in Node: the same bot and the same result as the Chrome sim's (src/core/bot.ts), the
 *  core stepped as the scene steps it, the page's clocks (performance.now(), Date) on the sim's own, the gameplay and
 *  the cosmetic streams seeded as the sim seeds them. Each run wants a fresh copy of the modules (their state: the
 *  save, the run's heat…): scripts/sim/node.mjs imports the bundle anew for each. */
export async function simNode(o: SimOpts): Promise<SimResult> {
  const refused = simNodeRefuses(o);
  if (refused) throw new Error(`the Node sim can't play ${refused}`);
  const opts = simDefaults(o);
  const realPerf = performance.now.bind(performance);
  const RealDate = Date;
  const realRandom = Math.random;
  const page = new NodePage();
  simProfile(opts);
  seedCosmetic(opts.seed);
  // the page's clocks on the sim's (src/devSim.ts GameClock install): performance.now(), Date.now() and new Date()
  performance.now = () => page.perfNow();
  const SimDate = function (this: unknown, ...args: unknown[]) {
    if (!new.target) return new RealDate(page.dateNow()).toString();
    return Reflect.construct(RealDate, args.length ? args : [page.dateNow()], new.target) as Date;
  } as unknown as DateConstructor;
  Object.setPrototypeOf(SimDate, RealDate);
  (SimDate as unknown as { prototype: Date }).prototype = RealDate.prototype;
  SimDate.now = () => page.dateNow();
  globalThis.Date = SimDate;
  // (F.startGame's seed; and the parity check's own stream)
  Math.random = seeded(opts.seed);
  if (opts.stream === 'own') rng.own(opts.seed);
  let g: NodeGame | null = null;
  const start: NodeStart = { heat: opts.heat, peel: opts.peel, ...(opts.from ? { wave: opts.from, kit: true } : opts.lineup?.length ? { lineup: opts.lineup } : {}) };
  const host: SimHost = {
    core: () => g,
    step: () => {
      // (the scene is made on its first step, as the page's is)
      g ??= nodeGame(start, page);
      page.phaserStep(opts.dt);
      nodeFrame(g, page, opts.dt);
      page.advance(opts.dt);
    },
    clearWindows: () => page.press(),
    screen: () => {
      if (!g) return 'other';
      if (g.over) return 'game over';
      if (page.windows.some((w) => w.kind === 'pick')) return 'pick window';
      if (page.windows.some((w) => w.kind === 'swap' || w.kind === 'crown')) return 'pizza swap';
      if (g.inUpgrade && g.shop.cur) return 'shop';
      if (g.inUpgrade && page.windows.some((w) => w.kind === 'act')) return 'act end';
      if (g.inUpgrade) return 'between waves';
      if (g.waveActive) return 'wave';
      return 'other';
    },
    windows: () => page.names(),
    smack: (x, y) => nodeSmack(g!, x, y),
    slam: () => g!.peel.press(),
    yieldNow: () => Promise.resolve(),
    errors: () => [],
    realNow: realPerf,
    traceSmacks: (fn) => void (page.onSmack = fn),
  };
  try {
    return await playSim(host, opts);
  } finally {
    if (g) endNodeGame(g);
    performance.now = realPerf;
    globalThis.Date = RealDate;
    Math.random = realRandom;
    rng.own(null);
  }
}
