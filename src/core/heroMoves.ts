// The heroes' signature moves and passives' rules, built on the hero kit
// (src/core/heroKit.ts) and the projectile system, in the core (plain state, the game clock, no Phaser). Each move is
// registered by the id its ability names (Action.Move(Move.X) in src/content/peels/heroes.ts), and each passive by its
// peel id. The game talks to all of this through HeroDirector. What they look and sound like is src/game/heroView.ts
// (HeroMovesLook below): this file decides who, when and how hard; the view only draws what it's told, from the plain
// state objects here (gameplay never reads a picture).
//
// The three big ones, built carefully:
// - Time Stone keeps a 5.5 s history (feet and pizzas, 10 times a second). Rewinding sends every foot that was on
//   screen back to where it was (feet that arrived since go back to the top), gives each pizza back the slices it
//   lost in that window (a pizza destroyed in it comes back), and never brings a beaten foot back.
// - Boom Tube opens a portal, takes the three front feet out of their lanes (puppets), pulls them in and defeats
//   them, so they pay their tips and free their lanes. Bosses are never swallowed: they take ×10.
// - Shape-Shift swaps the scene's ability (and the peel's look, on a separate texture) for 20 s, fires a meter
//   ability straight away, and swaps back when the transformation ends, the wave ends or the run ends. Hero peels
//   are never picked, so one transformation never starts inside another.
//
// Gameplay randomness is rng.play (src/core/rng.ts), cosmetic crand (the view's); gameplay timing is on the game clock or the kit's
// frame.

import { H, HOVER_Y, TABLE_Y, W } from '../config';
import type { ThrowData as ThrowFx } from '../effects/actions';
import { Action, Flight, Hit, Prop, Target, Unit } from '../effects';
import { NIGHT_PLACES } from '../data/nightStages';
import { MOVE_N, PASSIVE_N } from '../data/moveNums';
import type { Mult } from '../effects/units';
import type { FootMode, FootState } from './foot';
import { HeroKit, MOVES, PASSIVES, getRandom, registerMoves, registerPassives, shuffle, timed, volley, type DmgSource, type HeroHost, type HeroLooks, type MoveCtx, type Overlay, type Passive, type Transform } from './heroKit';
import type { PizzaState } from './pizza';
// the god peels' moves and passives register themselves (src/core/godMoves.ts)
import './godMoves';
import { rng } from './rng';
import { Trait } from '../effects/trait';

/** A ricochet's hits after its first: one for each bounce after it, each `x`. */
const ricochets = (bounces: number, x: number): [Mult, ...Mult[]] => Array.from({ length: bounces - 1 }, () => Unit.Mult(x)) as [Mult, ...Mult[]];

const RED = 0xff3a2a;
const GOLD = 0xffd23f;
const GREEN = 0x7dff9a;
const CYAN = 0x5fd8ff;
const PURPLE = 0xa77dff;
const PINK = 0xff7ad9;
const ORANGE = 0xff9f1c;
const WHITE = 0xffffff;

/** Night stages (and their bosses' arenas, and the nemesis places that stand in for them): Batpeel's signal shows
 * here; Moon Knife hits twice as hard; Midnight Slice marks every foot. One list, src/data/nightStages.ts, the same as
 * Moon Knife's unlock (NIGHT_STAGES), so the passive, the goal and the pizza agree. */
export const NIGHT = NIGHT_PLACES;
/** Outdoor stages: Stormy Weather brings rain. */
export const OUTDOOR = new Set(['rooftop', 'beach', 'oldtown', 'pier', 'slopes']);

// ——— the moves' plain state, for their view ———

/** A move that runs a while and is drawn every frame from its own clock (`t`, seconds since it started). */
export interface Timed {
  t: number;
}

/** Heat Vision: the two beams this frame (from the eyes to past the sweep's point), empty before they open. */
export interface HeatVision extends Timed {
  beams: { ex: number; ey: number; fx: number; fy: number; tx: number; ty: number }[];
}

/** A glow kept on a foot while a move holds it (the lasso's weak spot). */
export interface Held extends Timed {
  f: FootState;
}

/** A prop that follows the peel while a transformation runs (Iron Pan's plates, Wolverpeel's claws, the scarab). */
export interface Gear extends Timed {
  kind: 'plates' | 'claws' | 'shell';
}

/** Green Lampshade's giant construct: where it sweeps (x, which way, how far through the pass). */
export interface Construct extends Timed {
  x: number;
  ltr: boolean;
  u: number;
  sweeping: boolean;
}

/** A thing tweened across the screen on the game clock (Silver Slicer's board, Hawkcrust's dive, a coin, a disc, the
 *  gavel, the wasp, a squirrel). The rules read where it is from here, never from its picture. */
export interface Flier {
  x: number;
  y: number;
  /** For a picture that turns or tilts (the coin, the gavel, a disc). */
  angle: number;
  /** The way it goes (the board: left to right). */
  ltr: boolean;
  /** What it's going for, if a foot. */
  f: FootState | null;
  /** How far along its flight (a coin: 0 → 1, drawn from the tips counter to the foot by its view). */
  u: number;
}

/** I Am Crust's roots: the feet held. */
export interface Roots extends Timed {
  grabbed: FootState[];
}

/** Boom Tube's portal. */
export interface Portal extends Timed {
  x: number;
  y: number;
}

/** A transformation's own picture, kept by the view while it runs (Radar Sense, Binary Mode, Sidekick, Awesome Mix,
 *  Overload…). */
export interface Spell {
  /** Its transformation (the label, the colour). */
  r: Transform | null;
}

/** Ghost Roaster's stare at a foot. */
export interface Stare extends Timed {
  f: FootState;
}

/** What the heroes' rules tell their view (src/game/heroView.ts HeroMovesView draws it): each moment, with the plain
 *  state objects above. The view never writes them. */
export interface HeroMovesLook {
  // Superpeel
  heatVision: (s: HeatVision) => void;
  heatVisionStep: (s: HeatVision) => void;
  heatVisionHit: (f: FootState) => void;
  /** Where a beam's sweep point is, after its hits. */
  heatVisionScorch: (x: number, y: number) => void;
  heatVisionEnd: (s: HeatVision) => void;
  // Batpeel
  lightsOut: () => void;
  wingBlast: (f: FootState) => void;
  // Wonder Wedge
  weakSpot: (s: Held) => void;
  weakSpotStep: (s: Held) => void;
  weakSpotEnd: (s: Held) => void;
  // The Flashfoot
  speedForce: (s: Spell) => void;
  speedForceStep: (s: Spell) => void;
  speedForceOff: (s: Spell) => void;
  // Aqua-Toe
  callDeep: (s: Timed) => void;
  callDeepStep: (s: Timed) => void;
  bite: (f: FootState) => void;
  callDeepEnd: (s: Timed) => void;
  // Green Lampshade
  construct: (s: Construct) => void;
  constructPass: () => void;
  constructStep: (s: Construct) => void;
  constructHit: (f: FootState) => void;
  constructEnd: (s: Construct) => void;
  // Spider-Pan
  web: (s: Timed) => void;
  webStep: (s: Timed) => void;
  stuck: (f: FootState) => void;
  webEnd: (s: Timed) => void;
  // the gear that follows the peel (Iron Pan, Wolverpeel, Blue Beetroot)
  gear: (s: Gear) => void;
  gearStep: (s: Gear) => void;
  gearOff: (s: Gear) => void;
  // Iron Pan
  repulsor: (x: number, y: number, f: FootState) => void;
  unibeam: (x: number) => void;
  // Captain Pizzeria
  shieldBounce: () => void;
  // Black Window
  ledger: () => void;
  ledgerMark: (f: FootState) => void;
  // Hawk-Eye-Talian
  quiver: () => void;
  trick: (f: FootState, label: string) => void;
  magnetZap: (f: FootState, o: FootState) => void;
  // Wolverpeel
  slash: (f: FootState) => void;
  bleeding: (feet: readonly FootState[], dt: number) => void;
  // Stormy Weather
  storm: () => void;
  thunder: () => void;
  // Cyclopizza
  optic: (s: Timed) => void;
  opticStep: (s: Timed) => void;
  opticScorch: (f: FootState) => void;
  opticEnd: (s: Timed) => void;
  // Black Pan-ther
  kinetic: (x: number) => void;
  // Doctor Strangeloaf
  rewind: (s: Timed) => void;
  rewindStep: (s: Timed) => void;
  rewindEnd: (s: Timed) => void;
  restored: (p: PizzaState, back: number) => void;
  // Scarlet Pitch
  hex: () => void;
  hexed: (f: FootState) => void;
  hexLabel: (f: FootState, label: string) => void;
  goldHex: (f: FootState) => void;
  // Dare-Dough
  radar: (s: Spell) => void;
  radarStep: (s: Spell, live: readonly FootState[], dt: number) => void;
  radarEnd: (s: Spell) => void;
  // Deadpeel
  maxEffort: (free: boolean) => void;
  coin: (c: Flier) => void;
  coinAt: (c: Flier) => void;
  coinHit: (c: Flier) => void;
  effortQuip: (i: number, free: boolean) => void;
  // Silver Slicer
  boardRun: () => void;
  board: (b: Flier) => void;
  boardAt: (b: Flier) => void;
  boardHit: (f: FootState) => void;
  boardGone: (b: Flier) => void;
  // I Am Crust
  crust: (s: Roots) => void;
  crustStep: (s: Roots) => void;
  crustEnd: (s: Roots) => void;
  // Rocket Rucola
  bigGun: (s: Spell) => void;
  bigGunShot: (s: Spell, i: number) => void;
  bigGunAway: (s: Spell) => void;
  // Star-Lard
  mixOn: (s: Spell) => void;
  mixBeat: () => void;
  mixNote: () => void;
  mixOff: (s: Spell) => void;
  // Captain Marvellous
  binaryOn: (s: Spell) => void;
  photon: (f: FootState) => void;
  binaryStep: () => void;
  binaryOff: (s: Spell) => void;
  // Shazamozza
  shazam: () => void;
  shazamStep: () => void;
  // Cy-Pork
  boomTube: (s: Portal) => void;
  boomTubeStep: (s: Portal) => void;
  boomTubeEnd: (s: Portal) => void;
  // Robin Pizza
  sidekick: (s: Spell) => void;
  sidekickStep: (s: Spell, dt: number) => void;
  sidekickHit: (s: Spell, f: FootState) => void;
  sidekickOff: (s: Spell) => void;
  // Martian Mozzarella
  /** The peel puffs into another (n: the puff's size). */
  shift: (n: number) => void;
  // Green Pepper Arrow
  boxingArrow: () => void;
  glove: (f: FootState) => void;
  outOfHere: (f: FootState) => void;
  // Plastic Pan
  stretchArm: (f: FootState) => void;
  // Hawkcrust
  dive: (d: Flier) => void;
  diveAt: (d: Flier) => void;
  diveHit: (f: FootState) => void;
  diveLand: (d: Flier) => void;
  // Blue Beetroot
  scarabShot: (x: number, y: number, f: FootState) => void;
  // Booster Gouda
  sponsored: (spent: number) => void;
  sponsorBeam: (x: number, y: number, f: FootState) => void;
  // Static Cling
  zap: (f: FootState, o: FootState) => void;
  zapped: () => void;
  overloadStep: () => void;
  // Zatanna Panna
  backwards: () => void;
  rewound: (f: FootState) => void;
  // Swamp Thin Crust
  bog: (s: Timed) => void;
  bogStep: (s: Timed, dt: number) => void;
  bogged: (f: FootState) => void;
  bogEnd: (s: Timed) => void;
  // Night Wings
  stick: (f: FootState, i: number) => void;
  // Ghost Roaster
  penance: (s: Stare, sliced: number) => void;
  penanceStep: (s: Stare) => void;
  penanceEnd: (s: Stare) => void;
  penanceHit: (f: FootState) => void;
  // Moon Knife
  crescents: () => void;
  disc: (d: Flier) => void;
  discStep: (d: Flier) => void;
  discHit: (f: FootState) => void;
  discGone: (d: Flier) => void;
  // She-Bulk
  objection: (g: Flier) => void;
  gavelAt: (g: Flier) => void;
  gavelDown: (g: Flier) => void;
  // Wasabi Wasp
  swarm: () => void;
  wasp: (w: Flier) => void;
  waspAt: (w: Flier) => void;
  sting: (f: FootState) => void;
  waspGone: (w: Flier) => void;
  // Gambeet
  cards: () => void;
  // Ice Cream Man
  ice: (s: Timed) => void;
  iceStep: (s: Timed) => void;
  slid: (f: FootState) => void;
  iceEnd: (s: Timed) => void;
  // Human Scorch
  flameStep: (patches: readonly { x: number; t: number }[], dt: number) => void;
  // Mr Elastic Cheese
  elastic: (s: Spell) => void;
  elasticHit: (s: Spell, f: FootState, n: number) => void;
  elasticEnd: (s: Spell) => void;
  // Squirrel Gourmet
  nutParade: () => void;
  squirrel: (s: Flier) => void;
  squirrelAt: (s: Flier) => void;
  squirrelMiss: (s: Flier) => void;
  squirrelHit: (s: Flier, f: FootState, hit: boolean) => void;
  // the Incredible Bulk
  bulkOn: () => void;
  bulkSmash: (f: FootState) => void;
  bulkOff: () => void;
  // ——— passives ———
  gadget: (name: 'smoke' | 'grapple' | 'gel') => void;
  gadgetUsed: (label: string) => void;
  gadgetOff: () => void;
  smoke: (f: FootState) => void;
  grapple: (f: FootState) => void;
  gel: (s: Held) => void;
  gelStep: (s: Held) => void;
  gelEnd: (s: Held, blast: boolean) => void;
  roped: (f: FootState) => void;
  ping: (f: FootState) => void;
  blur: (x: number, y: number, f: FootState) => void;
  blurDone: () => void;
  spiderSense: (live: readonly FootState[], now: number) => void;
  spiderSenseOff: () => void;
  ledgerClosed: (f: FootState) => void;
  meterBlock: () => void;
  mystic: (p: PizzaState) => void;
  shrinkRay: () => void;
  shrink: (x: number, y: number, f: FootState) => void;
  backFromDead: (p: PizzaState) => void;
  herald: (list: string[]) => void;
  goldenHeist: (f: FootState) => void;
  nineLives: (p: PizzaState, left: number) => void;
  fromTheFuture: (ids: string[]) => void;
  chains: () => void;
  chain: (x: number, y: number, f: FootState) => void;
}

/** Something that ticks for `sec` seconds and is drawn each frame by its view: `s.t` is kept, `step` (its look) is told
 *  each frame before the rules' own `tick`. */
function drawn<S extends Timed>(k: HeroKit, s: S, sec: number, step: (s: S) => void, tick: (dt: number, t: number) => void, stop: () => void): void {
  timed(
    k,
    sec,
    (dt, t) => {
      s.t = t;
      step(s);
      tick(dt, t);
    },
    stop,
  );
}

// ——— Time Stone's history ———
interface FrameRec {
  t: number;
  feet: Map<FootState, { x: number; y: number; vy: number; state: FootMode }>;
  pizzas: Map<PizzaState, { slices: number; dead: boolean }>;
}
const history = new WeakMap<HeroKit, FrameRec[]>();

function record(k: HeroKit): void {
  const list = history.get(k) ?? [];
  history.set(k, list);
  const now = k.host.now();
  if (list.length && now - list[list.length - 1].t < 0.1) return;
  const feet = new Map<FootState, { x: number; y: number; vy: number; state: FootMode }>();
  for (const f of k.host.feet()) if (f.alive) feet.set(f, { x: f.x, y: f.y, vy: f.vy, state: f.state });
  const pizzas = new Map<PizzaState, { slices: number; dead: boolean }>();
  for (const p of k.host.pizzas()) pizzas.set(p, { slices: p.slices, dead: p.dead });
  list.push({ t: now, feet, pizzas });
  while (list.length && now - list[0].t > 5.6) list.shift();
}

const flier = (x: number, y: number, f: FootState | null = null, ltr = true): Flier => ({ x, y, angle: 0, ltr, f, u: 0 });

// ——— the moves ———
registerMoves({
  // 1 · Superpeel
  heatVision: (k) => {
    const N = MOVE_N.heatVision;
    const L = k.heroes;
    const hit = new Set<FootState>();
    const ty = H * 0.3;
    const p0 = k.host.peelPos();
    const ltr = p0.x > W / 2;
    const s: HeatVision = { t: 0, beams: [] };
    // the eyes glow first: anticipation
    L.heatVision(s);
    timed(
      k,
      1.75,
      (_dt, t) => {
        s.t = t;
        s.beams = [];
        if (t < 0.5) return L.heatVisionStep(s);
        const p = k.host.peelPos();
        const u = Math.min(1, (t - 0.5) / 1.2);
        const sx = ltr ? -100 + (W + 200) * u : W + 100 - (W + 200) * u;
        for (const side of [-1, 1]) {
          const ex = p.x + side * 14;
          const ey = p.y - 12;
          const tx = sx + side * 50;
          // the beam runs on past its sweep point, to the edge of the screen
          const dx = tx - ex;
          const dy = ty - ey;
          const len = Math.hypot(dx, dy) || 1;
          const fx = ex + (dx / len) * 2400;
          const fy = ey + (dy / len) * 2400;
          s.beams.push({ ex, ey, fx, fy, tx, ty });
          for (const f of k.feetOnLine(ex, ey, fx, fy, 40)) {
            if (hit.has(f)) continue;
            hit.add(f);
            k.host.hurt(f, N.hit, { knock: 300 });
            if (f.alive) {
              k.stun(f, N.stun);
              k.burn(f, 1, 3);
            }
            L.heatVisionHit(f);
          }
          L.heatVisionScorch(tx, ty);
        }
        L.heatVisionStep(s);
      },
      () => L.heatVisionEnd(s),
    );
  },

  // 2 · Batpeel
  nightFalls: (k) => {
    const N = MOVE_N.nightFalls;
    let dark: Overlay | null = null;
    let throwT = 0;
    k.transform({
      label: 'NIGHT FALLS',
      sec: N.sec,
      color: GOLD,
      sfx: 'sfx_hero_nightfalls',
      start: () => {
        dark = k.overlay({ kind: 'dark', alpha: 0.84, spot: 250, color: 0x04050c }, 500);
        k.heroes.lightsOut();
      },
      tick: (dt) => {
        const p = k.host.peelPos();
        for (const f of k.host.live()) if (Math.hypot(f.cx - p.x, f.cy - p.y) > 250) k.slow(f, N.slow, 0.15);
        throwT += dt;
        if (throwT >= N.every) {
          throwT = 0;
          const pick = k.random(1);
          if (pick.length)
            k.host.throwAt(Action.Throw(Prop.Wingrang, Flight.Boomerang(Unit.Mult(N.back)), Unit.Mult(N.out), Target.Random(Unit.Count(1))), pick, GOLD, (f, x) => {
              k.host.hurt(f, x, { knock: 200 });
              // the wing-boomerang goes off as it hits: a small blast round the foot
              k.heroes.wingBlast(f);
              for (const o of k.host.live()) if (o !== f && Math.hypot(o.cx - f.cx, o.cy - f.cy) < 140) k.host.hurt(o, 1, { quiet: true });
            });
        }
      },
      end: () => dark?.end(600),
    });
  },

  // 3 · Wonder Wedge
  lasso: (k) => {
    const N = MOVE_N.lasso;
    const f = k.toughest(1)[0];
    if (!f) return;
    k.look.sfx('lasso', 1);
    k.host.throwAt(Action.Throw(Prop.Lasso, Flight.Stick(Unit.Seconds(N.sec)), Hit.None, Target.Random(Unit.Count(1))), [f], GOLD, (t) => {
      t.brain.lassoed = 1;
      t.brain.lassoStomp = 1;
      k.mark(t, N.mark, N.sec);
      // the weak spot glows for 6 s
      const s: Held = { t: 0, f: t };
      k.heroes.weakSpot(s);
      drawn(
        k,
        s,
        N.sec,
        (x) => k.heroes.weakSpotStep(x),
        () => {},
        () => {
          k.heroes.weakSpotEnd(s);
          t.brain.lassoed = 0;
        },
      );
    });
  },

  // 4 · The Flashfoot
  speedForce: (k) => {
    const N = MOVE_N.speedForce;
    let tint: Overlay | null = null;
    const s: Spell = { r: null };
    k.transform({
      label: 'SPEED FORCE',
      sec: N.sec,
      color: GOLD,
      shout: 'SPEED FORCE!',
      sfx: 'sfx_hero_speedforce',
      start: () => {
        k.mods.world = N.world;
        tint = k.overlay({ kind: 'tint', color: 0x9fc0ff, alpha: 0.22, blend: 'multiply' }, 200);
        s.r = k.running;
        k.heroes.speedForce(s);
      },
      tick: () => k.heroes.speedForceStep(s),
      end: () => {
        tint?.end(300);
        k.heroes.speedForceOff(s);
      },
    });
  },

  // 5 · Aqua-Toe
  callDeep: (k) => {
    const N = MOVE_N.callDeep;
    const L = k.heroes;
    k.look.sfx('calldeep', 1);
    const s: Timed = { t: 0 };
    L.callDeep(s);
    const bitten = new Map<FootState, number>();
    drawn(
      k,
      s,
      N.sec,
      (x) => L.callDeepStep(x),
      (_dt, t) => {
        for (const f of k.host.live()) {
          if (f.y < TABLE_Y - 40 || (bitten.get(f) ?? -9) > t - 1.2) continue;
          bitten.set(f, t);
          k.host.hurt(f, N.bite, { knock: 500 });
          L.bite(f);
        }
      },
      () => L.callDeepEnd(s),
    );
  },

  // 6 · Green Lampshade
  construct: (k) => {
    const L = k.heroes;
    k.look.sfx('construct', 1);
    const s: Construct = { t: 0, x: W / 2, ltr: true, u: 0, sweeping: false };
    L.construct(s);
    const hit = new Set<FootState>();
    let pass = 0;
    timed(
      k,
      1.9,
      (_dt, t) => {
        s.t = t;
        if (t < 0.5) return;
        const u = Math.min(1, ((t - 0.5) % 0.7) / 0.55);
        const p = Math.floor((t - 0.5) / 0.7);
        if (p !== pass) {
          pass = p;
          hit.clear();
          L.constructPass();
        }
        if (p > 1) return;
        const ltr = p === 0;
        const x = ltr ? -300 + (W + 600) * u : W + 300 - (W + 600) * u;
        s.x = x;
        s.ltr = ltr;
        s.u = u;
        s.sweeping = true;
        L.constructStep(s);
        for (const f of k.host.live()) {
          if (hit.has(f) || Math.abs(f.cx - x) > 140) continue;
          hit.add(f);
          k.host.hurt(f, MOVE_N.construct.hit, { knock: 900 });
          L.constructHit(f);
        }
      },
      () => L.constructEnd(s),
    );
  },

  // 7 · Spider-Pan
  webCeiling: (k) => {
    const N = MOVE_N.webCeiling;
    const L = k.heroes;
    k.look.sfx('webceiling', 1);
    const s: Timed = { t: 0 };
    L.web(s);
    const stuck = new Map<FootState, number>();
    drawn(
      k,
      s,
      N.sec,
      (x) => L.webStep(x),
      (_dt, t) => {
        for (const f of k.host.live()) {
          if (f.state !== 'descend' || f.y < 260 || f.y > 520 || (stuck.get(f) ?? -9) > t - 3) continue;
          stuck.set(f, t);
          f.brain.webbed = 1;
          k.stun(f, N.stick);
          k.slow(f, 0.4, 3);
          L.stuck(f);
          k.clock.after(N.stick * 1000, () => (f.brain.webbed = 0));
        }
      },
      () => L.webEnd(s),
    );
  },

  // 8 · Iron Pan
  suitUp: (k) => {
    const N = MOVE_N.suitUp;
    const L = k.heroes;
    let fire = 0;
    const plates: Gear = { t: 0, kind: 'plates' };
    L.gear(plates);
    k.transform({
      label: 'SUIT UP',
      sec: N.sec,
      color: ORANGE,
      shout: 'SUIT UP!',
      sfx: 'sfx_hero_suitup',
      tick: (dt) => {
        plates.t += dt;
        L.gearStep(plates);
        fire += dt;
        if (fire < N.every) return;
        fire = 0;
        const p = k.host.peelPos();
        const f = [...k.host.live()].sort((a, b) => Math.hypot(a.cx - p.x, a.cy - p.y) - Math.hypot(b.cx - p.x, b.cy - p.y))[0];
        if (!f) return;
        L.repulsor(p.x, p.y, f);
        k.host.hurt(f, N.hit, { knock: 300 });
      },
      end: () => {
        L.gearOff(plates);
        if (!k.host.inWave() || k.quietEnd) return;
        // the Unibeam: straight down the centre lane
        const x = W / 2;
        L.unibeam(x);
        for (const f of k.host.live()) if (Math.abs(f.cx - x) < 170) k.host.hurt(f, N.beam, { knock: 900 });
      },
    });
  },

  // 9 · Captain Pizzeria
  shieldBounce: (k) => {
    k.heroes.shieldBounce();
    const t = k.front(1);
    const N = MOVE_N.shieldBounce;
    if (t.length) k.host.throwAt(Action.Throw(Prop.StarShield, Flight.Ricochet(...ricochets(N.bounces, N.hit)), Unit.Mult(N.hit), Target.Random(Unit.Count(1))), t, 0x3a6ad8);
  },

  // 12 · Black Window
  redLedger: (k) => {
    k.heroes.ledger();
    const N = MOVE_N.redLedger;
    for (const f of k.toughest(N.feet)) {
      f.brain.ledger = 1;
      k.mark(f, N.mark, N.sec);
      k.heroes.ledgerMark(f);
    }
  },

  // 13 · Hawk-Eye-Talian
  trickQuiver: (k) => {
    k.heroes.quiver();
    const N = MOVE_N.trickQuiver;
    const tricks: [string, ThrowFx, ((f: FootState, x: number) => void) | undefined][] = [
      ['PIERCE', Action.Throw(Prop.Arrow, Flight.Pierce, Unit.Mult(N.pierce), Target.Random(Unit.Count(1))), undefined],
      ['BOOM', Action.Throw(Prop.Arrow, Flight.Explode(Unit.Px(160), Unit.Mult(1.5)), Unit.Mult(N.boom), Target.Random(Unit.Count(1))), undefined],
      ['NET', Action.Throw(Prop.Arrow, Flight.Stick(Unit.Seconds(N.net)), Unit.Mult(0.5), Target.Random(Unit.Count(1)), Action.Stun(Unit.Seconds(N.net), Target.Struck)), undefined],
      ['FREEZE', Action.Throw(Prop.Arrow, Flight.Straight, Unit.Mult(N.freeze), Target.Random(Unit.Count(1)), Action.Freeze(Unit.Seconds(N.frozen), Target.Struck)), undefined],
      [
        'MAGNET',
        Action.Throw(Prop.Arrow, Flight.Straight, Unit.Mult(N.magnet), Target.Random(Unit.Count(1))),
        (f, x) => {
          k.host.hurt(f, x);
          for (const o of k.host.live()) {
            if (o === f || Math.hypot(o.cx - f.cx, o.cy - f.cy) > 360 || o.isBossLike) continue;
            k.clock.tween({ targets: o, x: o.x + (f.x - o.x) * 0.5, duration: 260, ease: 'Quad.Out' });
            k.host.hurt(o, N.magnet, { quiet: true });
            k.heroes.magnetZap(f, o);
          }
        },
      ],
      ['SPLIT', Action.Throw(Prop.Arrow, Flight.Split, Unit.Mult(N.split), Target.Random(Unit.Count(1))), undefined],
    ];
    volley(k, tricks.length, 0.17, (i) => {
      const [label, e, on] = tricks[i];
      const pick = k.random(1);
      if (!pick.length) return;
      k.heroes.trick(pick[0], label);
      k.host.throwAt(e, pick, PURPLE, on);
    });
  },

  // 14 · Wolverpeel
  berserker: (k) => {
    const N = MOVE_N.berserker;
    const L = k.heroes;
    const claws: Gear = { t: 0, kind: 'claws' };
    L.gear(claws);
    k.transform({
      label: 'BERSERKER',
      sec: N.sec,
      color: WHITE,
      shout: 'BERSERKER!',
      sfx: 'sfx_hero_berserker',
      start: () => {
        k.onHit = (f) => {
          k.clock.after(70, () => {
            if (!f.alive) return;
            k.host.hurt(f, 1, { knock: 100 });
            L.slash(f);
          });
          if (f.alive && !f.native(Trait.ImmuneBurn)) {
            k.burn(f, N.bleed, N.bleedSec);
            f.brain.bleed = 1;
            k.clock.after(N.bleedSec * 1000, () => (f.brain.bleed = 0));
          }
        };
      },
      tick: (dt) => {
        claws.t += dt;
        L.gearStep(claws);
        L.bleeding(k.host.live(), dt);
      },
      end: () => L.gearOff(claws),
    });
  },

  // 15 · Stormy Weather
  stormFront: (k) => {
    k.heroes.storm();
    const sky = k.overlay({ kind: 'tint', color: 0x2a3a6a, alpha: 0.42, blend: 'multiply' }, 400);
    const rain = k.overlay({ kind: 'rain', alpha: 0.5 }, 400);
    const N = MOVE_N.stormFront;
    let beat = N.lead;
    // (a moment's lead, then a strike every second)
    timed(
      k,
      N.lead + N.sec,
      (dt, t) => {
        if (t < N.lead) return;
        beat += dt;
        if (beat < 1) return;
        beat = 0;
        for (const f of k.random(N.feet)) {
          k.look.strike(f.cx, f.cy, 0xd8f0ff);
          k.host.hurt(f, N.hit, { knock: 150 });
          if (f.alive) k.stun(f, 0.3);
        }
        k.heroes.thunder();
      },
      () => {
        sky.end(600);
        rain.end(600);
      },
    );
  },

  // 16 · Cyclopizza
  opticBlast: (k) => {
    const L = k.heroes;
    const s: Timed = { t: 0 };
    L.optic(s);
    const N = MOVE_N.opticBlast;
    let tickT = 0;
    drawn(
      k,
      s,
      N.sec,
      (x) => L.opticStep(x),
      (dt) => {
        const p = k.host.peelPos();
        tickT += dt;
        // (its damage a second, in ticks)
        if (tickT < 1 / N.ticks) return;
        tickT = 0;
        for (const f of k.host.live()) {
          if (f.cy > p.y || Math.abs(f.cx - p.x) > 60 + f.shape.halfWidth * f.scale * 0.6) continue;
          k.host.hurt(f, N.dps / N.ticks, { knock: 60, quiet: true });
          L.opticScorch(f);
        }
      },
      () => L.opticEnd(s),
    );
  },

  // 17 · Black Pan-ther
  kinetic: (k) => {
    const hits = Number(k.wv.hits ?? 0);
    const x = Math.min(MOVE_N.kinetic.most, MOVE_N.kinetic.per * hits);
    k.wv.hits = 0;
    k.heroes.kinetic(x);
    if (x <= 0) return;
    for (const f of k.host.live()) k.host.hurt(f, x, { knock: 600 });
  },

  // 18 · Doctor Strangeloaf
  timeStone: (k) => {
    const L = k.heroes;
    const list = history.get(k) ?? [];
    const now = k.host.now();
    // (the last N.back seconds, give or take a frame of the history's)
    const then = list.find((r) => now - r.t <= MOVE_N.timeStone.back + 0.05) ?? list[0];
    k.look.sfx('timestone', 1);
    k.look.shout('REWIND', 0x7dff9a, 96);
    const tint = k.overlay({ kind: 'tint', color: 0x7dff9a, alpha: 0.18, blend: 'add' }, 120);
    const lines = k.overlay({ kind: 'scanlines', color: 0x7dff9a, alpha: 1 }, 120);
    // a clock face spinning backwards
    const s: Timed = { t: 0 };
    L.rewind(s);
    drawn(
      k,
      s,
      0.9,
      (x) => L.rewindStep(x),
      () => {},
      () => {
        L.rewindEnd(s);
        tint.end(300);
        lines.end(300);
      },
    );
    if (!then) return;
    // feet go back to where they were (feet that arrived since go back up to the top)
    for (const f of k.host.feet()) {
      if (!f.alive || f.isBossLike || f.puppet) continue;
      const was = then.feet.get(f);
      const to = was ?? { x: f.x, y: HOVER_Y - 60, vy: 0, state: 'hover' as const };
      f.puppet = true;
      k.clock.tween({
        targets: f,
        x: to.x,
        y: Math.min(to.y, HOVER_Y + 40),
        duration: 650,
        ease: 'Sine.InOut',
        onComplete: () => {
          f.puppet = false;
          if (!f.alive) return;
          f.vy = 0;
          f.setState(to.state === 'descend' || to.state === 'stomp' || to.state === 'lift' ? 'hover' : to.state === 'enter' ? 'enter' : 'hover');
        },
      });
    }
    // pizzas get back what they lost in those 5 seconds
    for (const [p, was] of then.pizzas) {
      if (was.dead) continue;
      const back = was.slices - (p.dead ? 0 : p.slices);
      if (back <= 0) continue;
      if (p.dead) k.host.revive(p, back);
      else k.host.heal(p, back);
      L.restored(p, back);
    }
  },

  // 19 · Scarlet Pitch
  chaosHex: (k) => {
    const N = MOVE_N.chaosHex;
    const L = k.heroes;
    L.hex();
    const live = k.host.live();
    for (const f of live) {
      L.hexed(f);
      f.brain.hexed = 1;
      k.clock.after(6000, () => (f.brain.hexed = 0));
      if (f.isBossLike) {
        k.mark(f, N.mark, N.sec);
        continue;
      }
      const roll = Math.floor(rng.play() * 6);
      const label = ['SHRUNK', 'FROZEN', 'BURNING', 'MARKED', 'SWAPPED', 'GOLDEN'][roll];
      L.hexLabel(f, label);
      if (roll === 0) {
        const size = f.sizeMul;
        k.setSize(f, size * 0.65);
        k.mark(f, N.shrunk, N.sec);
        k.clock.after(6000, () => f.alive && k.setSize(f, size));
      } else if (roll === 1) k.stun(f, N.freeze, true);
      else if (roll === 2) k.burn(f, N.burn, 4);
      else if (roll === 3) k.mark(f, N.mark, N.sec);
      else if (roll === 4) {
        // swap heights (and moves) with another foot: lanes stay put
        const o = getRandom(live.filter((x) => x !== f && !x.isBossLike));
        if (o) {
          const [ay, as] = [f.y, f.state];
          const [by, bs] = [o.y, o.state];
          f.y = by;
          o.y = ay;
          if (bs === 'hover' || bs === 'descend') f.setState(bs);
          if (as === 'hover' || as === 'descend') o.setState(as);
        }
      } else {
        f.brain.goldHex = 1;
        L.goldHex(f);
      }
    }
  },

  // 20 · Ant-Pan
  giantSize: (k) => {
    const N = MOVE_N.giantSize;
    k.transform({
      label: 'GIANT-SIZE',
      sec: N.sec,
      color: RED,
      shout: 'GIANT-SIZE!',
      sfx: 'sfx_hero_giant',
      start: () => {
        k.mods.size = N.size;
        k.mods.reach = 2.5;
        k.mods.dmg = N.dmg;
        k.syncPeel(500);
        k.look.shake(400, 0.01);
      },
    });
  },

  // 21 · Dare-Dough
  radarSense: (k) => {
    let dark: Overlay | null = null;
    const s: Spell = { r: null };
    k.transform({
      label: 'RADAR SENSE',
      sec: MOVE_N.radarSense.sec,
      color: RED,
      sfx: 'sfx_hero_radar',
      start: () => {
        dark = k.overlay({ kind: 'tint', color: 0x080004, alpha: 0.86, below: 'feet' }, 300);
        k.mods.crit = true;
        s.r = k.running;
        k.heroes.radar(s);
      },
      tick: (dt) => k.heroes.radarStep(s, k.host.live(), dt),
      end: () => {
        dark?.end(300);
        k.heroes.radarEnd(s);
      },
    });
  },

  // 22 · Deadpeel
  maxEffort: (k) => {
    const L = k.heroes;
    const have = k.host.coins();
    const N = MOVE_N.maxEffort;
    let n = Math.min(have, Math.max(N.least, Math.min(N.most, Math.round(have * N.share))));
    const free = n <= 0;
    if (free) n = 5;
    else k.host.spend(n);
    L.maxEffort(free);
    volley(k, n, 0.06, (i) => {
      const f = k.random(1)[0];
      if (!f) return;
      const c = flier(0, 0, f);
      L.coin(c);
      k.clock.tween({
        targets: c,
        u: 1,
        angle: 720,
        duration: 380,
        ease: 'Quad.In',
        onUpdate: () => L.coinAt(c),
        onComplete: () => {
          L.coinHit(c);
          if (f.alive) k.host.hurt(f, N.hit, { knock: 80, quiet: i % 3 !== 0 });
        },
      });
      // a line every 14 coins (each stays up ~1.1 s), left and right of the peel in turn, so two never stack
      if (i % 14 === 0) L.effortQuip(i, free);
    });
  },

  // 23 · Silver Slicer
  cosmicBoard: (k) => {
    const L = k.heroes;
    L.boardRun();
    const rows = [260, 440, 620];
    rows.forEach((y, i) => {
      k.clock.after(i * 520, () => {
        if (!k.host.inWave()) return;
        const ltr = i % 2 === 0;
        const b = flier(ltr ? -200 : W + 200, y, null, ltr);
        L.board(b);
        const hit = new Set<FootState>();
        k.clock.tween({
          targets: b,
          x: ltr ? W + 200 : -200,
          duration: 520,
          ease: 'Sine.InOut',
          onUpdate: () => {
            L.boardAt(b);
            for (const f of k.host.live()) {
              if (hit.has(f) || Math.abs(f.cx - b.x) > 90 || Math.abs(f.cy - y) > 130) continue;
              hit.add(f);
              k.host.hurt(f, MOVE_N.cosmicBoard.hit, { knock: 500 });
              L.boardHit(f);
            }
          },
          onComplete: () => L.boardGone(b),
        });
      });
    });
  },

  // 24 · I Am Crust
  iAmCrust: (k) => {
    const L = k.heroes;
    const grabbed = k.front(MOVE_N.iAmCrust.feet);
    const s: Roots = { t: 0, grabbed };
    L.crust(s);
    for (const f of grabbed) {
      k.stun(f, MOVE_N.iAmCrust.sec);
      f.brain.rooted = 1;
    }
    drawn(
      k,
      s,
      3.4,
      (x) => L.crustStep(x),
      () => {},
      () => {
        for (const f of grabbed) f.brain.rooted = 0;
        L.crustEnd(s);
      },
    );
  },

  // 25 · Rocket Rucola
  bigGun: (k) => {
    const s: Spell = { r: null };
    k.heroes.bigGun(s);
    volley(k, MOVE_N.bigGun.rockets, 0.09, (i) => {
      k.heroes.bigGunShot(s, i);
      k.host.throwAt(Action.Throw(Prop.Rocket, Flight.Explode(Unit.Px(150), Unit.Mult(1)), Unit.Mult(MOVE_N.bigGun.hit), Target.Random(Unit.Count(1))), k.random(1), ORANGE);
    });
    k.clock.after(1100, () => k.heroes.bigGunAway(s));
  },

  // 26 · Star-Lard
  awesomeMix: (k) => {
    let scan: Overlay | null = null;
    const s: Spell = { r: null };
    let beat = 0;
    let n = 0;
    k.transform({
      label: 'AWESOME MIX',
      sec: MOVE_N.awesomeMix.sec,
      color: ORANGE,
      sfx: 'sfx_hero_tapeclick',
      start: () => {
        scan = k.overlay({ kind: 'scanlines', color: 0xff9f1c, alpha: 1 }, 300);
        s.r = k.running;
        k.heroes.mixOn(s);
      },
      tick: (dt, left) => {
        beat += dt;
        // every foot dances on the spot; bosses only every other bar
        for (const f of k.host.live()) {
          if (f.isBossLike && Math.floor(left / 2) % 2) continue;
          f.stunT = Math.max(f.stunT, 0.25);
        }
        if (beat < 0.5) return;
        beat = 0;
        n++;
        for (const f of k.host.live()) if (!f.isBossLike) k.clock.tween({ targets: f, y: f.y - 26, duration: 110, yoyo: true, ease: 'Quad.Out' });
        k.heroes.mixBeat();
        const t = k.random(1);
        if (t.length) k.host.throwAt(Action.Throw(Prop.Bolt, Flight.Straight, Unit.Mult(MOVE_N.awesomeMix.hit), Target.Random(Unit.Count(1))), t, ORANGE);
        if (n % 4 === 0) k.heroes.mixNote();
      },
      end: () => {
        scan?.end(400);
        k.heroes.mixOff(s);
      },
    });
  },

  // 27 · Captain Marvellous
  binaryMode: (k) => {
    const s: Spell = { r: null };
    k.transform({
      label: 'BINARY MODE',
      sec: MOVE_N.binaryMode.sec,
      color: GOLD,
      shout: 'BINARY MODE!',
      sfx: 'sfx_hero_binary',
      start: () => {
        k.mods.dmg = MOVE_N.binaryMode.dmg;
        s.r = k.running;
        k.heroes.binaryOn(s);
        k.onHit = (f) => {
          k.heroes.photon(f);
          for (const o of k.host.live()) if (o !== f && Math.hypot(o.cx - f.cx, o.cy - f.cy) < 140) k.host.hurt(o, 0.5, { quiet: true });
        };
      },
      tick: () => k.heroes.binaryStep(),
      end: () => k.heroes.binaryOff(s),
    });
  },

  // 28 · Shazamozza
  shazamozza: (k) => {
    k.heroes.shazam();
    k.transform({
      label: 'SHAZAMOZZA!',
      sec: MOVE_N.shazamozza.sec,
      color: GOLD,
      shout: 'SHAZAMOZZA!',
      sfx: 'sfx_hero_shazamozza',
      start: () => {
        k.mods.dmg = MOVE_N.shazamozza.dmg;
        k.mods.size = 2;
        k.mods.reach = 1.6;
        k.syncPeel(400);
      },
      tick: () => k.heroes.shazamStep(),
    });
  },

  // 29 · Cy-Pork
  boomTube: (k) => {
    const L = k.heroes;
    const px = W / 2;
    const py = 250;
    const s: Portal = { t: 0, x: px, y: py };
    L.boomTube(s);
    const victims = k.front(MOVE_N.boomTube.feet);
    drawn(
      k,
      s,
      1.6,
      (x) => L.boomTubeStep(x),
      () => {},
      () => L.boomTubeEnd(s),
    );
    for (const f of victims) {
      if (f.isBossLike) {
        k.clock.after(400, () => f.alive && k.host.hurt(f, MOVE_N.boomTube.boss, { knock: 400 }));
        continue;
      }
      if (f.puppet) continue;
      const size = f.sizeMul;
      f.puppet = true;
      k.clock.after(300, () => {
        if (!f.alive) return;
        k.clock.tween({
          targets: f,
          x: px,
          y: py + 60,
          duration: 600,
          ease: 'Quad.In',
          onUpdate: () => k.setSize(f, Math.max(0.15, f.sizeMul - 0.03), 0),
          onComplete: () => {
            f.puppet = false;
            if (f.alive) k.host.kill(f);
            // a foot that gets back up (revive) comes back out of the portal at its own size
            if (f.alive) k.setSize(f, size);
          },
        });
      });
    }
  },

  // 30 · Robin Pizza
  sidekick: (k) => {
    // a little copy of your own peel
    const s: Spell = { r: null };
    k.heroes.sidekick(s);
    k.transform({
      label: 'SIDEKICK',
      sec: MOVE_N.sidekick.sec,
      color: GOLD,
      shout: 'SIDEKICK!',
      sfx: 'sfx_hero_sidekick',
      start: () => {
        k.onHit = (f) => {
          k.clock.after(120, () => {
            if (!f.alive) return;
            k.heroes.sidekickHit(s, f);
            k.host.hurt(f, MOVE_N.sidekick.hit, { knock: 80 });
          });
        };
      },
      tick: (dt) => k.heroes.sidekickStep(s, dt),
      end: () => k.heroes.sidekickOff(s),
    });
  },

  // 31 · Cat-Toe-Woman
  heist: (k) => {
    let vig: Overlay | null = null;
    k.transform({
      label: 'HEIST',
      sec: MOVE_N.heist.sec,
      color: PURPLE,
      shout: 'HEIST!',
      sfx: 'sfx_hero_heist',
      start: () => {
        k.st.heist = true;
        vig = k.overlay({ kind: 'tint', color: 0x6a3aa8, alpha: 0.16, blend: 'multiply' }, 300);
      },
      end: () => {
        k.st.heist = false;
        vig?.end(400);
      },
    });
  },

  // 32 · Martian Mozzarella
  shapeShift: (k) => {
    const own = k.host.ownedPeels().filter((id) => !id.startsWith('hero:') && !id.startsWith('god:') && id !== 'classic');
    const pick = own.length ? (getRandom(own) as string) : 'classic';
    k.transform({
      label: 'SHAPE-SHIFT',
      sec: MOVE_N.shapeShift.sec,
      color: GREEN,
      shout: 'SHAPE-SHIFT!',
      sfx: 'sfx_hero_shift',
      start: () => {
        k.heroes.shift(16);
        k.host.swapAbility(pick);
      },
      end: () => {
        k.heroes.shift(12);
        k.host.swapAbility(null);
      },
    });
  },

  // 33 · Green Pepper Arrow
  boxingArrow: (k) => {
    const f = k.front(1)[0];
    if (!f) return;
    k.heroes.boxingArrow();
    k.host.throwAt(Action.Throw(Prop.Arrow, Flight.Straight, Hit.None, Target.Random(Unit.Count(1))), [f], GREEN, (t) => {
      k.heroes.glove(t);
      if (t.isBossLike || t.puppet) {
        k.host.hurt(t, MOVE_N.boxingArrow.boss, { knock: 1200 });
        return;
      }
      t.puppet = true;
      k.clock.tween({
        targets: t,
        y: -500,
        duration: 520,
        ease: 'Quad.Out',
        onComplete: () => {
          t.puppet = false;
          if (t.alive) k.host.kill(t);
        },
      });
      k.heroes.outOfHere(t);
    });
  },

  // 34 · Plastic Pan
  stretch: (k) => {
    k.transform({
      label: 'STRETCH',
      sec: MOVE_N.stretch.sec,
      color: GOLD,
      shout: 'STRETCH!',
      sfx: 'sfx_hero_stretch',
      start: () => {
        k.mods.reach = 60;
        k.st.stretch = true;
        k.onHit = (f) => k.heroes.stretchArm(f);
      },
      end: () => {
        k.st.stretch = false;
      },
    });
  },

  // 35 · Hawkcrust
  dive: (k) => {
    const live = k.host.live();
    if (!live.length) return;
    // the busiest lane
    let best = live[0].cx;
    let most = 0;
    for (const f of live) {
      const n = live.filter((o) => Math.abs(o.cx - f.cx) < 140).length;
      if (n > most) {
        most = n;
        best = f.cx;
      }
    }
    const d = flier(best, -260);
    k.heroes.dive(d);
    const hit = new Set<FootState>();
    k.clock.tween({
      targets: d,
      y: TABLE_Y - 60,
      duration: 380,
      ease: 'Quad.In',
      onUpdate: () => {
        k.heroes.diveAt(d);
        for (const f of k.host.live()) {
          if (hit.has(f) || Math.abs(f.cx - best) > 140 || f.cy > d.y + 40) continue;
          hit.add(f);
          k.host.hurt(f, MOVE_N.dive.hit, { knock: 700 });
          k.heroes.diveHit(f);
        }
      },
      onComplete: () => k.heroes.diveLand(d),
    });
  },

  // 36 · Blue Beetroot
  scarab: (k) => {
    const L = k.heroes;
    let fire = 0;
    const shell: Gear = { t: 0, kind: 'shell' };
    L.gear(shell);
    k.transform({
      label: 'SCARAB ARMOUR',
      sec: MOVE_N.scarab.sec,
      color: CYAN,
      shout: 'SCARAB!',
      sfx: 'sfx_hero_scarab',
      tick: (dt) => {
        shell.t += dt;
        L.gearStep(shell);
        fire += dt;
        if (fire < MOVE_N.scarab.every) return;
        fire = 0;
        const f = k.random(1)[0];
        if (!f) return;
        const p = k.host.peelPos();
        L.scarabShot(p.x, p.y, f);
        k.host.hurt(f, MOVE_N.scarab.hit, { knock: 200 });
      },
      end: () => L.gearOff(shell),
    });
  },

  // 37 · Booster Gouda
  sponsored: (k) => {
    const N = MOVE_N.sponsored;
    const spent = Math.min(N.tips, k.host.coins());
    k.host.spend(spent);
    const x = Math.max(N.least, (N.hit * spent) / N.tips);
    k.heroes.sponsored(spent);
    const p = k.host.peelPos();
    for (const f of k.host.live()) {
      k.heroes.sponsorBeam(p.x, p.y, f);
      k.host.hurt(f, x, { knock: 400 });
    }
    k.look.flash(0xffd23f, 160);
  },

  // 38 · Static Cling
  overload: (k) => {
    k.transform({
      label: 'OVERLOAD',
      sec: MOVE_N.overload.sec,
      color: CYAN,
      shout: 'OVERLOAD!',
      sfx: 'sfx_hero_overload',
      start: () => {
        k.onHit = (f) => {
          const near = k.host
            .live()
            .filter((o) => o !== f)
            .sort((a, b) => Math.hypot(a.cx - f.cx, a.cy - f.cy) - Math.hypot(b.cx - f.cx, b.cy - f.cy))
            .slice(0, MOVE_N.overload.feet);
          for (const o of near) {
            k.heroes.zap(f, o);
            k.host.hurt(o, MOVE_N.overload.hit, { quiet: true });
            o.brain.zapped = 1;
          }
          if (near.length) k.heroes.zapped();
        };
      },
      tick: () => k.heroes.overloadStep(),
    });
  },

  // 39 · Zatanna Panna
  backwards: (k) => {
    k.heroes.backwards();
    const tint = k.overlay({ kind: 'tint', color: 0x8a5ad8, alpha: 0.2, blend: 'add' }, 120);
    k.clock.after(700, () => tint.end(400));
    for (const f of k.host.live()) {
      k.heroes.rewound(f);
      if (f.isBossLike) {
        f.knock(900);
        k.stun(f, MOVE_N.backwards.stun);
        continue;
      }
      if (f.puppet) continue;
      f.puppet = true;
      k.clock.tween({
        targets: f,
        y: HOVER_Y - 30,
        duration: 600,
        ease: 'Sine.Out',
        onComplete: () => {
          f.puppet = false;
          if (!f.alive) return;
          f.vy = 0;
          f.setState('hover');
          k.stun(f, MOVE_N.backwards.stun);
        },
      });
    }
  },

  // 40 · Swamp Thin Crust
  bog: (k) => {
    const L = k.heroes;
    const s: Timed = { t: 0 };
    L.bog(s);
    const N = MOVE_N.bog;
    let tickT = 0;
    timed(
      k,
      N.sec,
      (dt, t) => {
        s.t = t;
        L.bogStep(s, dt);
        tickT += dt;
        if (tickT < N.every) return;
        tickT = 0;
        for (const f of k.host.live()) {
          k.slow(f, N.slow, 0.7);
          // (its damage a second, a tick's share)
          k.host.hurt(f, N.dps * N.every, { quiet: true });
          L.bogged(f);
        }
      },
      () => L.bogEnd(s),
    );
  },

  // 41 · Night Wings
  escrima: (k) => {
    k.transform({
      label: 'ESCRIMA',
      sec: MOVE_N.escrima.sec,
      color: 0x3a8aff,
      shout: 'ESCRIMA!',
      sfx: 'sfx_hero_escrima',
      start: () => {
        k.onHit = (f) => {
          // (the smack, then the rest of the combo)
          for (let i = 1; i < MOVE_N.escrima.hits; i++)
            k.clock.after(i * 90, () => {
              if (!f.alive) return;
              k.host.hurt(f, MOVE_N.escrima.hit, { knock: 120 });
              k.heroes.stick(f, i);
            });
        };
      },
    });
  },

  // 42 · Ghost Roaster
  penance: (k) => {
    const L = k.heroes;
    const f = k.toughest(1)[0];
    if (!f) return;
    const sliced = Number(f.brain.sliced ?? 0);
    const N = MOVE_N.penance;
    const x = Math.min(N.most, sliced ? N.per * sliced : N.none);
    const s: Stare = { t: 0, f };
    L.penance(s, sliced);
    drawn(
      k,
      s,
      1,
      (x) => L.penanceStep(x),
      () => {
        if (!f.alive) return;
        if (!f.isBossLike) f.stunT = Math.max(f.stunT, 0.2);
      },
      () => {
        L.penanceEnd(s);
        if (!f.alive) return;
        k.host.hurt(f, x, { knock: 300 });
        k.burn(f, 1.5, 3);
        L.penanceHit(f);
      },
    );
  },

  // 43 · Moon Knife
  crescentStorm: (k) => {
    const L = k.heroes;
    L.crescents();
    const p = k.host.peelPos();
    const N = MOVE_N.crescentStorm;
    for (let i = 0; i < N.darts; i++) {
      const a = -Math.PI + 0.12 + (i / (N.darts - 1)) * (Math.PI - 0.24);
      const d = flier(p.x, p.y - 20);
      L.disc(d);
      const hit = new Set<FootState>();
      const v = { x: Math.cos(a) * 1700, y: Math.sin(a) * 1700 };
      timed(
        k,
        1.4,
        (dt) => {
          d.x += v.x * dt;
          d.y += v.y * dt;
          d.angle += 900 * dt;
          L.discStep(d);
          for (const f of k.host.live()) {
            if (hit.has(f) || f.distanceTo(d.x, d.y) > 40) continue;
            hit.add(f);
            k.host.hurt(f, N.hit, { knock: 150 });
            L.discHit(f);
          }
        },
        () => L.discGone(d),
      );
    }
  },

  // 44 · She-Bulk
  objection: (k) => {
    const g = flier(W / 2 + 200, 120);
    g.angle = -50;
    k.heroes.objection(g);
    k.clock.tween({
      targets: g,
      angle: 10,
      y: 200,
      duration: 260,
      ease: 'Back.In',
      onUpdate: () => k.heroes.gavelAt(g),
      onComplete: () => {
        k.heroes.gavelDown(g);
        for (const f of k.host.live()) k.stun(f, MOVE_N.objection.freeze, true);
        const t = k.toughest(1)[0];
        if (t) k.host.hurt(t, MOVE_N.objection.hit, { knock: 400 });
      },
    });
  },

  // 45 · Wasabi Wasp
  stingSwarm: (k) => {
    k.heroes.swarm();
    const live = k.host.live();
    if (!live.length) return;
    const order = shuffle([...live]);
    const stops = Array.from({ length: MOVE_N.stingSwarm.stings }, (_, i) => order[i % order.length]);
    const p = k.host.peelPos();
    const w = flier(p.x, p.y);
    k.heroes.wasp(w);
    let i = 0;
    const next = (): void => {
      if (i >= stops.length || !k.host.inWave()) return k.heroes.waspGone(w);
      const f = stops[i++];
      w.f = f;
      k.clock.tween({
        targets: w,
        x: f.cx,
        y: f.cy,
        duration: 130,
        ease: 'Quad.InOut',
        onUpdate: () => k.heroes.waspAt(w),
        onComplete: () => {
          if (f.alive) {
            k.host.hurt(f, MOVE_N.stingSwarm.hit, { knock: 120 });
            if (f.alive) k.stun(f, 0.6);
            k.heroes.sting(f);
          }
          next();
        },
      });
    };
    next();
  },

  // 46 · Gambeet
  aceHigh: (k) => {
    k.heroes.cards();
    volley(k, MOVE_N.aceHigh.cards, 0.06, () => {
      const t = k.random(1);
      if (t.length) k.host.throwAt(Action.Throw(Prop.Card, Flight.Explode(Unit.Px(110), Unit.Mult(0.75)), Unit.Mult(MOVE_N.aceHigh.hit), Target.Random(Unit.Count(1))), t, PINK);
    });
  },

  // 47 · Ice Cream Man
  iceSlide: (k) => {
    const L = k.heroes;
    const s: Timed = { t: 0 };
    L.ice(s);
    let tickT = 0;
    drawn(
      k,
      s,
      MOVE_N.iceSlide.sec,
      (x) => L.iceStep(x),
      (dt) => {
        tickT += dt;
        if (tickT < 0.5) return;
        tickT = 0;
        for (const f of k.host.live()) {
          if ((f.state !== 'hover' && f.state !== 'enter') || f.isBossLike) continue;
          f.stateT = 0;
          k.clock.tween({ targets: f, x: f.x + (rng.play() < 0.5 ? -50 : 50), duration: 220, yoyo: true, ease: 'Sine.InOut' });
          k.host.hurt(f, MOVE_N.iceSlide.hit, { quiet: true });
          L.slid(f);
        }
      },
      () => L.iceEnd(s),
    );
  },

  // 48 · Human Scorch
  flameOn: (k) => {
    const patches: { x: number; t: number }[] = [];
    k.transform({
      label: 'FIRED UP',
      sec: MOVE_N.flameOn.sec,
      color: ORANGE,
      shout: 'FIRED UP!',
      sfx: 'sfx_hero_firedup',
      start: () => {
        k.onHit = (f) => {
          k.burn(f, MOVE_N.flameOn.burn, 3);
          patches.push({ x: f.cx, t: 4 });
        };
      },
      tick: (dt) => {
        for (const pt of patches) pt.t -= dt;
        k.heroes.flameStep(patches, dt);
        for (const pt of patches) for (const f of k.host.live()) if (Math.abs(f.cx - pt.x) < 110 && f.y > TABLE_Y - 120) k.burn(f, 1.5, 2);
        for (let i = patches.length - 1; i >= 0; i--) if (patches[i].t <= 0) patches.splice(i, 1);
      },
    });
  },

  // 49 · Mr Elastic Cheese
  stretchSmack: (k) => {
    const feet = [...k.host.live()].sort((a, b) => a.cx - b.cx);
    const s: Spell = { r: null };
    k.heroes.elastic(s);
    feet.forEach((f, i) => {
      for (const n of [0, 1])
        k.clock.after(i * 110 + n * 60, () => {
          if (!f.alive) return;
          k.heroes.elasticHit(s, f, n);
          k.host.hurt(f, MOVE_N.stretchSmack.hit, { knock: 300 });
        });
    });
    k.clock.after(feet.length * 110 + 200, () => k.heroes.elasticEnd(s));
  },

  // 50 · Squirrel Gourmet
  nutParade: (k) => {
    k.heroes.nutParade();
    for (let i = 0; i < MOVE_N.nutParade.squirrels; i++) {
      k.clock.after(i * 90, () => {
        if (!k.host.inWave()) return;
        const f = k.random(1)[0];
        const s = flier(-80, TABLE_Y - 10, f ?? null);
        k.heroes.squirrel(s);
        const tx = f ? f.cx : W + 100;
        k.clock.tween({
          targets: s,
          x: tx,
          duration: 300 + Math.abs(tx) * 0.35,
          ease: 'Linear',
          onUpdate: () => {
            s.y = TABLE_Y - 10 - Math.abs(Math.sin(s.x * 0.05)) * 18;
            k.heroes.squirrelAt(s);
          },
          onComplete: () => {
            if (!f || !f.alive) return k.heroes.squirrelMiss(s);
            k.clock.tween({
              targets: s,
              y: f.cy,
              duration: 220,
              ease: 'Quad.Out',
              onUpdate: () => k.heroes.squirrelAt(s),
              onComplete: () => {
                const hit = f.alive;
                if (hit) k.host.hurt(f, MOVE_N.nutParade.hit, { knock: 60, quiet: true });
                k.heroes.squirrelHit(s, f, hit);
              },
            });
          },
        });
      });
    }
  },
});

// ——— Bulk: no button. Lose 3 slices in a wave and the peel turns green (his ability's Effect.OnLosses fires the move:
// src/game/peelEffects.ts). ———
registerMoves({ bulkSmash: (k) => bulkUp(k) });

function bulkUp(k: HeroKit): void {
  k.transform({
    label: 'GREEN RAGE',
    sec: MOVE_N.bulkSmash.sec,
    color: 0x7be04a,
    shout: 'GREEN RAGE!',
    sfx: 'sfx_hero_bulk',
    start: () => {
      k.mods.dmg = MOVE_N.bulkSmash.dmg;
      k.mods.size = 2;
      k.mods.reach = 1.5;
      k.heroes.bulkOn();
      k.syncPeel(400);
      k.onHit = (f) => {
        k.heroes.bulkSmash(f);
        for (const o of k.host.live()) if (o !== f && Math.hypot(o.cx - f.cx, o.cy - f.cy) < 220) k.host.hurt(o, 0.5, { knock: 300, quiet: true });
      };
    },
    end: () => k.heroes.bulkOff(),
  });
}

// ——— passives ———
const GADGETS = ['smoke', 'grapple', 'gel'] as const;

registerPassives({
  'hero:superpeel': { peelImmune: true },

  'hero:batpeel': {
    waveStart: (k) => {
      const g = getRandom(GADGETS) as (typeof GADGETS)[number];
      k.wv.gadget = GADGETS.indexOf(g);
      k.wv.used = false;
      k.wv.gelT = 0;
      k.heroes.gadget(g);
    },
    waveClear: (k) => k.heroes.gadgetOff(),
    tick: (k, dt) => {
      if (k.wv.used || k.wv.gadget === undefined) return;
      const use = (label: string) => {
        k.wv.used = true;
        k.heroes.gadgetUsed(label);
      };
      const live = k.host.live();
      if (k.wv.gadget === 0) {
        const diving = live.filter((f) => f.state === 'descend' && f.y > 480);
        if (diving.length < 2) return;
        use('SMOKE PELLET!');
        for (const f of diving) {
          k.heroes.smoke(f);
          k.stun(f, 2);
        }
      } else if (k.wv.gadget === 1) {
        const f = live.find((o) => o.state === 'descend' && !o.isBossLike && o.y > o.stompY - 140);
        if (!f) return;
        use('GRAPPLE!');
        k.heroes.grapple(f);
        f.knock(1500);
      } else {
        k.wv.gelT = Number(k.wv.gelT) + dt;
        const t = k.toughest(1)[0];
        if (Number(k.wv.gelT) < 4 || !t) return;
        use('GEL CHARGE!');
        const s: Held = { t: 0, f: t };
        k.heroes.gel(s);
        drawn(
          k,
          s,
          1.5,
          (x) => k.heroes.gelStep(x),
          () => {},
          () => {
            k.heroes.gelEnd(s, t.alive);
            if (!t.alive) return;
            k.host.hurt(t, PASSIVE_N.batpeel.gel, { knock: 700 });
          },
        );
      }
    },
  },

  'hero:wonderwedge': {
    stomp: (k, f) => {
      if (f.brain.lassoStomp) {
        f.brain.lassoStomp = 0;
        k.heroes.roped(f);
        f.knock(700);
        return true;
      }
      if (!f.isBossLike && rng.play() < PASSIVE_N.wonderwedge.glance) {
        k.heroes.ping(f);
        f.knock(600);
        return true;
      }
      return false;
    },
  },

  'hero:flashfoot': {
    tick: (k, dt) => {
      const N = PASSIVE_N.flashfoot;
      k.st.blur = Number(k.st.blur ?? 0) + dt;
      if (Number(k.st.blur) < N.every) return;
      const feet = k.front(N.feet);
      if (!feet.length) return;
      k.st.blur = 0;
      const p = k.host.peelPos();
      for (const f of feet) {
        k.heroes.blur(p.x, p.y, f);
        k.host.hurt(f, N.hit, { knock: 200 });
      }
      k.heroes.blurDone();
    },
  },

  'hero:aquatoe': { keepFresh: (k) => k.host.location() === 'pier' || k.host.location() === 'beach' },

  'hero:greenlampshade': {
    lost: (k, n) => {
      k.wv.lost = Number(k.wv.lost ?? 0) + n;
    },
    waveClear: (k) => {
      k.st.oath = k.wv.lost ? 0 : Math.min(PASSIVE_N.greenlampshade.most, Number(k.st.oath ?? 0) + 1);
    },
    meterMult: (k) => 1 + PASSIVE_N.greenlampshade.per * Number(k.st.oath ?? 0),
  },

  'hero:spiderpan': {
    // the tingle over a foot about to land: only a look
    tick: (k) => k.heroes.spiderSense(k.host.live(), k.host.now()),
    waveClear: (k) => k.heroes.spiderSenseOff(),
  },

  'hero:ironpan': {
    tick: (k) => {
      for (const f of k.host.live()) f.hitOnce = true;
    },
  },

  'hero:captainpizzeria': {
    dmgMult: (k) => (k.host.pizzas().some((p) => !p.dead && p.slices === PASSIVE_N.captainpizzeria.slices) ? PASSIVE_N.captainpizzeria.dmg : 1),
  },

  'hero:blackwindow': {
    hit: (k, f) => {
      if (!f.brain.ledger || !f.alive) return;
      f.brain.ledger = 0;
      k.stun(f, MOVE_N.redLedger.stun);
      k.heroes.ledgerClosed(f);
    },
  },

  'hero:stormyweather': {
    waveStart: (k) => {
      if (!OUTDOOR.has(k.host.location() ?? '')) return;
      k.overlay({ kind: 'rain', alpha: 0.28 }, 1200);
    },
    tick: (k) => {
      if (!OUTDOOR.has(k.host.location() ?? '')) return;
      for (const f of k.host.live()) k.slow(f, PASSIVE_N.stormyweather.slow, 0.3);
    },
  },

  'hero:blackpanther': {
    hit: (k) => {
      k.wv.hits = Number(k.wv.hits ?? 0) + 1;
    },
    blocked: (k, _f, shield) => {
      if (!shield) return;
      k.host.setMeter(Math.min(1, k.host.meter() + PASSIVE_N.blackpanther.meter));
      k.heroes.meterBlock();
    },
  },

  'hero:strangeloaf': {
    tick: (k) => record(k),
    waveStart: (k) => history.set(k, []),
    destroyed: (k, p) => {
      if (k.wv.mystic) return false;
      k.wv.mystic = true;
      k.host.revive(p, PASSIVE_N.strangeloaf.slices);
      k.heroes.mystic(p);
      return true;
    },
  },

  'hero:scarletpitch': {
    kill: (k, f) => {
      // (its own tips, and the rest of the hex's)
      if (f.brain.goldHex) k.host.tips(Math.max(1, f.type.coins * (MOVE_N.chaosHex.gold - 1)), f.cx, f.cy);
    },
  },

  'hero:antpan': {
    tick: (k, dt) => {
      const N = PASSIVE_N.antpan;
      k.st.ray = Number(k.st.ray ?? 0) + dt;
      if (Number(k.st.ray) < N.every) return;
      const feet = k.random(N.feet).filter((f) => !f.isBossLike);
      if (!feet.length) return;
      k.st.ray = 0;
      const p = k.host.peelPos();
      k.heroes.shrinkRay();
      for (const f of feet) {
        k.heroes.shrink(p.x, p.y, f);
        const size = f.sizeMul;
        k.setSize(f, size * 0.6);
        k.mark(f, N.mark, N.sec);
        k.clock.after(N.sec * 1000, () => f.alive && k.setSize(f, size));
      }
    },
  },

  'hero:daredough': {
    fearless: true,
    tick: (k) => {
      for (const f of k.host.feet()) if (f.alive && f.native(Trait.Invisible)) f.reveal(0.3);
    },
  },

  'hero:deadpeel': {
    // (a pizza waiting to come back doesn't crumble as the shop is left)
    keeps: (k, p) => ((k.st.regen as unknown as PizzaState[] | undefined) ?? []).includes(p),
    destroyed: (k, p) => {
      const q = (k.st.regen as unknown as PizzaState[] | undefined) ?? [];
      q.push(p);
      (k.st as Record<string, unknown>).regen = q;
      return false;
    },
    waveStart: (k) => {
      const q = (k.st.regen as unknown as PizzaState[] | undefined) ?? [];
      for (const p of q) {
        // a pizza swapped out in the shop isn't on the table any more
        if (!p.dead || !k.host.pizzas().includes(p)) continue;
        k.host.revive(p, PASSIVE_N.deadpeel.slices);
        k.heroes.backFromDead(p);
      }
      (k.st as Record<string, unknown>).regen = [];
    },
  },

  'hero:silverslicer': {
    waveClear: (k) => {
      const names = k.host.peekWave(k.host.wave() + 1);
      if (!names.length) return;
      const counts = new Map<string, number>();
      for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1);
      const list = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, c]) => (c > 1 ? `${c}× ${n}` : n));
      k.heroes.herald(list);
    },
  },

  'hero:rocketrucola': {
    kill: (k, f) => k.host.tips(PASSIVE_N.rocketrucola.tips, f.cx, f.cy),
  },

  'hero:cattoewoman': {
    kill: (k, f) => {
      if (!k.st.heist) return;
      k.host.tips(MOVE_N.heist.tips, f.cx, f.cy);
      // golden feet twice as often: an extra golden-touch roll at the same odds
      if (!f.isBossLike && rng.play() < Math.max(0.05, k.host.stats().goldenTouch)) {
        k.host.tips(Math.max(1, f.type.coins * 4), f.cx, f.cy);
        k.heroes.goldenHeist(f);
      }
    },
    slices: (k, p, n) => {
      const used = Number(k.st.lives ?? 0);
      if (n <= 0 || used >= PASSIVE_N.cattoewoman.lives) return n;
      k.st.lives = used + 1;
      k.heroes.nineLives(p, PASSIVE_N.cattoewoman.lives - 1 - used);
      return n - 1;
    },
  },

  'hero:martianmozzarella': { ignoreShields: true },

  'hero:boostergouda': {
    waveStart: (k) => {
      const cards = k.host.peekShop();
      if (cards.length) k.heroes.fromTheFuture(cards);
    },
  },

  'hero:ghostroaster': {
    tick: (k, dt) => {
      const N = PASSIVE_N.ghostroaster;
      k.st.chain = Number(k.st.chain ?? 0) + dt;
      if (Number(k.st.chain) < N.every) return;
      const feet = k.random(N.feet);
      if (!feet.length) return;
      k.st.chain = 0;
      const p = k.host.peelPos();
      k.heroes.chains();
      for (const f of feet) {
        k.heroes.chain(p.x, p.y, f);
        k.host.hurt(f, N.hit, { knock: 200 });
        k.burn(f, 1, 2);
      }
    },
  },

  'hero:moonknife': {
    dmgMult: (k) => (NIGHT.has(k.host.backdrop() ?? '') ? PASSIVE_N.moonknife.dmg : 1),
  },

  'hero:gambeet': { rerollDiscount: PASSIVE_N.gambeet.less },

  'hero:squirrelgourmet': {
    dmgMult: (k) => 1 + Math.min(PASSIVE_N.squirrelgourmet.most, PASSIVE_N.squirrelgourmet.per * k.host.bossesBeaten()),
  },
});

/** The game's side of the heroes: one per run. */
export class HeroDirector {
  readonly k: HeroKit;
  private passive: Passive | null = null;
  /** True while the passive (or a per-smack hook) is running: its hits glance off held guard shields (GameScene). */
  passiveNow = false;

  constructor(host: HeroHost, looks: HeroLooks) {
    this.k = new HeroKit(host, looks);
  }

  /** The hero (or any peel) this run plays with. */
  setPeel(id: string, color: number): void {
    this.k.peelId = id;
    this.k.color = color;
    this.k.st = {};
    this.passive = PASSIVES[id] ?? null;
    this.k.gods.peelSet(id);
  }

  fire(id: string, ctx: MoveCtx): void {
    const m = MOVES[id];
    if (!m || !this.k.host.inWave()) return;
    m(this.k, ctx);
  }

  /** Run fn with passiveNow set when `on` (restored after). */
  asPassive<T>(on: boolean, fn: () => T): T {
    const was = this.passiveNow;
    this.passiveNow = was || on;
    try {
      return fn();
    } finally {
      this.passiveNow = was;
    }
  }

  update(dt: number): void {
    if (this.k.host.inWave()) this.asPassive(true, () => this.passive?.tick?.(this.k, dt));
    this.k.update(dt);
  }

  waveStart(): void {
    this.k.wv = {};
    this.asPassive(true, () => this.passive?.waveStart?.(this.k));
  }

  waveClear(): void {
    this.passive?.waveClear?.(this.k);
    this.k.clear();
  }

  /** The run is over or the scene is going: stop everything now. */
  shutdown(): void {
    this.k.clear(true);
    this.k.heroes.gadgetOff();
  }

  // ——— hooks the scene calls ———
  hit(f: FootState, x: number, y: number): void {
    // (what a smack sets off, a running move's per-smack hook included, is passive, as a chain is)
    this.asPassive(true, () => {
      this.k.onHit?.(f, x, y);
      this.passive?.hit?.(this.k, f, x, y);
    });
  }

  kill(f: FootState): void {
    this.asPassive(true, () => this.passive?.kill?.(this.k, f));
  }

  /** A foot is about to stomp: true stops it. */
  stomp(f: FootState, p: PizzaState): boolean {
    return !!this.passive?.stomp?.(this.k, f, p);
  }

  blocked(f: FootState, shield: boolean): void {
    this.passive?.blocked?.(this.k, f, shield);
  }

  slices(p: PizzaState, n: number): number {
    return this.passive?.slices ? this.passive.slices(this.k, p, n) : n;
  }

  /** Slices a foot took (Ghost Roaster's stare remembers them). */
  stomped(f: FootState | null, n: number): void {
    if (f && n > 0) f.brain.sliced = Number(f.brain.sliced ?? 0) + n;
    if (n > 0) this.passive?.lost?.(this.k, n);
  }

  destroyed(p: PizzaState): boolean {
    return !!this.passive?.destroyed?.(this.k, p);
  }

  /** Does the passive bring this lost pizza back next wave (so it doesn't crumble as the shop is left)? */
  keeps(p: PizzaState): boolean {
    return !!this.passive?.keeps?.(this.k, p);
  }

  dmgMult(f: FootState, source: DmgSource): number {
    const m = this.passive?.dmgMult?.(this.k, f, source) ?? 1;
    return m * (source === 'smack' ? this.k.mods.dmg : 1);
  }

  critAlways(): boolean {
    return this.k.mods.crit;
  }

  /** The STATS tab: the passive's multiplier on every hit (none of them looks at the foot) and the smack's own. */
  flatDmgMult(): { all: number; smack: number } {
    let all = 1;
    // (a few gods' passives do look at the foot: Tyr's and Hel's. Those have no flat part to show.)
    try {
      all = this.passive?.dmgMult?.(this.k, undefined as unknown as FootState, 'other') ?? 1;
    } catch {
      all = 1;
    }
    return { all: Number.isFinite(all) ? all : 1, smack: this.k.mods.dmg };
  }

  worldScale(): number {
    return this.k.mods.world;
  }

  peelSize(): number {
    return this.k.mods.size;
  }

  reachMult(): number {
    return this.k.mods.reach;
  }

  /** Stretch: a smack only ever takes the nearest foot. */
  smackHits<T>(hits: T[]): T[] {
    return this.k.st.stretch ? hits.slice(0, 1) : hits;
  }

  meterMult(): number {
    if (this.k.transforming) return 0;
    return this.passive?.meterMult?.(this.k) ?? 1;
  }

  peelImmune(): boolean {
    return !!this.passive?.peelImmune;
  }

  ignoreShields(): boolean {
    return !!this.passive?.ignoreShields || !!this.k.st.breaker;
  }

  /** The Kratos Peel's rage: smacks break armour. */
  breaksArmour(): boolean {
    return !!this.k.st.breaker;
  }

  fearless(): boolean {
    return !!this.passive?.fearless;
  }

  keepFresh(): boolean {
    return !!this.passive?.keepFresh?.(this.k);
  }

  rerollDiscount(): number {
    return this.passive?.rerollDiscount ?? 0;
  }
}
