// The core with no view: a `Game` whose look draws nothing and whose host answers from state, run in Node by
// npm run check's core test (scripts/core-node/test.mjs) and, at stage 8, by the Node sim. No Phaser, no page, no
// canvas: anything the core still reaches for there fails the test.
//
// - Feet and pizzas are the core's own state (FootState, PizzaState) with no picture (`look` null).
// - Every Look is `nullLook()`: each call draws nothing and returns nothing. A view's hand-off (a field a beat leaves
//   for the view to fill) keeps the value the core last set.
// - The content's rules (the acts' feet, their act rules and the acts' hero moves: src/core/content.ts) run here as on
//   the scene; a view's hand-off they read (the chariot's hub, the goon's bomb) is answered from the foot's state.
// - The run's flow, the thrown props, the wave events and the peels' unlocks are the core's and run here as on the
//   scene. Their looks answer what the rules wait on: a first-time card is taken as seen at once, the ending plays at
//   once, the Signal fades and drifts on the game clock (the browser's on Phaser's time), Zombie Outbreak's turn needs
//   no look; ACT COMPLETE's Keep Going is the bot's to press.
// - The host's calls the page answers are answered from state: no windows, the real-time timers at once, every foot
//   shown, the next stage's art always ready. What still differs from the browser is listed in
//   .claude/plans/core-split.md.

import { FOOT_DISPLAY, FootState, type GuardLook, type GuardSnap } from './foot';
import { Game, type GameHost, type GameLook } from './game';
import { PizzaState } from './pizza';
import { heroKitHost, outbreakHost, perkKitArena, perkKitHost, runView, throwsHost, toppingKitHost } from './hosts';
import { Throws } from './throws';
import type { RunFlowLook, RunStart } from './runFlow';
import type { EventsLook } from './events';
import { ToppingKit } from './toppingKit';
import { ZombieOutbreak, type OutbreakLook } from './outbreak';
import { peelById } from '../data/peelDefs';
import { UPGRADE_BY_ID } from '../content/toppingData';
import { UpgradeKind, kindOf } from '../data/upgrades';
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
import { footShape } from '../art/feetArt';
import { CX } from '../art/feetCommon';
import { styleFor } from '../art/style/registry';
import { Trait } from '../effects/trait';
import { typeHas } from '../data/footTraits';
import '../content/footKinds';
import '../content/style';
import type { HeatId } from '../data/difficulty';
import { HeroTracker } from '../game/heroGoals';
import { setRunHeat } from '../game/heatRules';
import { setNemesisPeel } from '../game/nemesis';
import { PeelBus } from '../game/peelBus';
import { setPerkWave } from '../data/perkWave';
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
   *  run as the sim unlocks it (src/devSim.ts setProfile). */
  peel?: string;
  /** Dev, as the sim's options: the table enhanced, and toppings owned from the start (by id and level; a one-use
   *  topping is armed). Applied once the run is under way (applyDevStart), where the sim applies them. */
  enhance?: boolean;
  toppings?: Record<string, number>;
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

/** The host with no page: what the scene answers, answered from state (or as the scene does with nothing to show). */
function nodeHost(gr: () => NodeGame, real: () => number): GameHost<FootState, PizzaState> {
  const g = () => gr();
  return {
    // (the content's rules: src/core/content.ts)
    content: coreContentHooks(g),
    modalOpen: () => false,
    devError: (msg) => {
      throw new Error(msg);
    },
    possess: (p) => g().possess(p),
    logSmack: () => {},
    realNow: real,
    makeFoot: (type, x, opts) => {
      const f = new FootState(type, x, { ...opts, displayScale: FOOT_DISPLAY, shape: footShape(type), clock: () => g().clock });
      if (typeHas(type, Trait.Guard)) f.guardFx = nodeGuard(f);
      return f;
    },
    shown: () => true,
    wave: (n) => coreActs.wave(g(), n),
    newFootCard: () => {},
    // (the scene's are on its own timer, Phaser's)
    peelAchievementsSoon: () => void g().clock.after(1200, () => g().earnPeels()),
    placePeelNear: () => {},
    evictArt: () => {},
    warmFeet: () => {},
    makePizza: (type, x, y, scale, slices) => new PizzaState(type, x, y, scale, slices, () => g().clock),
    realTimer: (_ms, fn) => fn(),
    stageReady: () => true,
  };
}

/** A new run's `Game` with no view, set up as the scene sets one up (src/scenes/GameScene.ts create) with the classic
 *  peel; its first wave begins 700 ms into the game clock. `real()` is the run's real seconds (the hero goals' timing). */
export function nodeGame(o: NodeStart, real: () => number): NodeGame {
  let game: NodeGame | null = null;
  const look = nullLook<GameLook<FootState, PizzaState>>({
    portrait: () => '',
    peelLook: () => 0xffd23f,
    // (the shop's one window the bot meets: a pizza bought with the table full goes on a new plate, or over the
    // first lost one)
    swapPicker: (w) => w.onChoose(w.canAdd ? -1 : Math.max(0, w.current.findIndex((p) => p.dead))),
    // (the run's flow with no page: a card is taken as seen at once, a phase card never shows (they're muted, as in
    // the sim), the ending plays at once; ACT COMPLETE's and the victory's screens wait for the bot, the run's end
    // shows nothing)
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
    }),
  });
  const g: NodeGame = new Game<FootState, PizzaState>(
    nodeHost(() => game!, real),
    look,
  );
  game = g;
  // (the sim's save: a player past the tutorial who has seen the first-time cards, phase cards muted)
  phaseCardsMuted.on = true;
  save.tutorialDone = true;
  save.seenIntros = ['shop', 'kinds', 'swap', 'freshness', 'phases', 'mini', 'events', 'golden'];
  g.reset();
  g.clock.clear();
  g.run.heat = o.heat;
  setRunHeat(o.heat);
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
  // the run's peel (unlocked for it, as the sim does), and the nemesis stage it brings
  const peel = o.peel && peelById(o.peel) ? o.peel : 'classic';
  if (peel !== 'classic' && !save.peels.includes(peel)) save.peels.push(peel);
  save.peel = peel;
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
  const start: RunStart = { heat: o.heat, lineup: o.lineup, kit: o.kit, wave: o.wave };
  g.flow.table(start);
  // (its trail colour is its look's: Node's is the Classic's gold, a look only)
  g.peel.begin(peel, 0xffd23f, true);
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

/** The bot's smack (the sim's, src/devSim.ts, at full accuracy): a prop worth smacking, else the lowest foot it can
 *  hurt (a raised guard last); the slam once it's full. */
function botSmack(g: NodeGame): void {
  const prop = g.clickables.find((c) => c.alive() && (c.priority ?? 0) >= 2);
  const ts = g.feet.filter((f) => f.hittable).sort((a, b) => b.y - a.y);
  const t = ts.find((f) => !f.shielded && !f.guardUp) ?? ts.find((f) => !f.shielded) ?? ts[0];
  const at = prop ? { x: prop.x, y: prop.y } : t ? { x: t.cx, y: t.cy } : null;
  if (at && !g.over && !g.paused && !g.inUpgrade && g.peel.stunT <= 0) {
    g.peel.moveTo(at.x, at.y);
    g.combat.smack(at.x, at.y);
    g.peel.smacked(at.x, at.y);
  }
  if (g.run.super >= 1) g.peel.press();
}

/** The sim's dev start (src/devSim.ts), once the run is under way (its first wave begun, or its kit's shop open):
 *  the table enhanced and the toppings given. */
export function applyDevStart(g: NodeGame, o: Pick<NodeStart, 'enhance' | 'toppings'>): void {
  if (o.enhance) {
    for (const p of g.pizzas) p.flags.enhanced = true;
    g.build.recompute();
  }
  if (o.toppings && Object.keys(o.toppings).length) {
    for (const [id, lvl] of Object.entries(o.toppings)) {
      const u = UPGRADE_BY_ID[id];
      if (!u) continue;
      if (kindOf(u) === UpgradeKind.Consumable) g.run.armed.push(id);
      else g.run.owned[id] = lvl;
    }
    g.build.recompute();
  }
}

/** Play a run with no view: the world stepped at 60 a second, the bot smacking, the shop left at once. */
export function playNode(o: NodeRun): NodeResult {
  let realSec = 0;
  const g = nodeGame(o, () => realSec);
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
      g.timeRun(DT_MS);
      coreContentFrame(g, DT_MS / 1000);
      g.advance(DT_MS / 1000);
      realSec += DT_MS / 1000;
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
      if (g.flow.actUp && !g.shop.cur) g.flow.keepGoing();
      else if (g.inUpgrade && g.shop.cur) {
        // (last pizza standing: the counter's free pizza first)
        if (g.shop.lastStandOpen() && g.shop.cur.counter.length) g.shop.buyPizza(g.shop.cur.counter[0].id);
        g.shop.next();
      }
      else if (g.waveActive) botSmack(g);
    }
  } finally {
    endNodeGame(g);
  }
  return out;
}
