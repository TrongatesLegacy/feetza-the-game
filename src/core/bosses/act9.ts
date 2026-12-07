// The fights of Act 9 · Greek myths (waves 81–90), in the core: the Minotaur (mini,
// wave 83), Medusa (85), Cerberus (mini, 88) and Hades and the Titans (90). Each is a brain with the `Game` as its
// arena: its moves are timelines on the game clock, its props core clickables, its outcomes commands on the game; each
// moment it names is a beat (`<Fight>Beat` below) whose choreography is src/game/view/bosses/act9.ts. Shared helpers
// and the heat's scaling are src/core/bosses/kit.ts, the bin src/core/bosses/act2b.ts's, the arena swap the nemesis
// kit's (src/core/bosses/nzkit.ts: Act 9's way, always crossfaded); this act's props are drawn in
// src/content/props/act9.ts, the feet in src/content/feet/act9.ts.
//
// The arenas of Cerberus and Hades (src/content/art/scene-cerberus.ts, scene-hades.ts) hear the fights' beats: the
// pack's howl and a paw's temper, a Titan rising and being sent back.
//
// Gameplay randomness is rng.play (through the kit's `rnd` and the rng module's `shuffle`), in the order it always
// drew; cosmetic randomness is the view's.

import { HOVER_Y, W } from '../../config';
import { heatStats } from '../../data/heatEffects';
import { save } from '../../systems/save';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import { rng, shuffle } from '../rng';
import { Bin } from './act2b';
import type { FightGame } from './beats';
import { type Brain, type PhaseCard, type PhaseShow, Every } from './brain';
import { type Prop, type PropState, type Takeover, dropOn, heat, hitProp, laneOf, mark, rnd, shield, takeLane, throwAtPeel } from './kit';
import { SAFE_TOP, enterArena, leaveArena, once } from './nzkit';

type G = FightGame;
type Foot = FootState;
type Pizza = PizzaState;

// ——— Act helpers ———

const lanePizzas = (g: G) => [...g.alivePizzas()].sort((p, q) => p.x - q.x);

/** A shuffled copy of `xs`, on the gameplay stream. */
const shuffled = <T>(xs: T[]): T[] => shuffle([...xs]);

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** How an entrance lands (the view's words, colours and sounds for it). */
export interface Landing {
  sfx: string;
  quip: string;
  color: string;
  flash: [number, number, number];
}

/** A death that lands: the boss bursting into pieces of itself (the view's), tinted and burst in a colour. */
export interface Shatter {
  tint?: number;
  burst?: number;
  n?: number;
  sfx?: string;
}

export type Act9Beat<F = FootState> =
  /** The boss lands from its entrance (its crash, its words). */
  | { beat: 'landed'; f: F; look: Landing }
  /** A death that lands: the boss (or a paw) bursts into pieces of itself (the slow motion is the core's:
   *  `g.dramatic`). */
  | { beat: 'shatter'; f: F; o: Shatter };

const act = (g: G, e: Act9Beat) => g.look.boss('act9', e);

/** The boss's entrance: it drops in from above, lands with a crash, and can't be hurt until it has landed. */
function entrance(g: G, f: Foot, o: Landing & { delay?: number; onLanded?: () => void }): void {
  f.puppet = true;
  const was = f.shielded;
  f.shielded = true;
  const hy = (f.hoverY ?? HOVER_Y) - 20;
  f.y = -460;
  g.clock.tween({
    targets: f,
    y: hy,
    delay: o.delay ?? 250,
    duration: 650,
    ease: 'Quad.In',
    onComplete: () => {
      if (!f.alive) return;
      act(g, { beat: 'landed', f, look: { sfx: o.sfx, quip: o.quip, color: o.color, flash: o.flash } });
      g.clock.after(450, () => {
        f.puppet = false;
        f.shielded = was;
        o.onLanded?.();
      });
    },
  });
}

/** A death that lands: a slow-mo beat, a flash, and the boss bursting into pieces of itself. */
function shatter(g: G, f: Foot, o: Shatter = {}): void {
  g.dramatic(0.9);
  act(g, { beat: 'shatter', f, o });
}

// ——— 25. THE MINOTAUR (mini-boss, wave 83) ———
// The table becomes a maze: stone walls stand behind some pizzas (feet can't get at them, and nor can
// he). He only charges where the maze is open. Smacking him while he paws the ground sends him blind
// into a wall instead. The walls shift every phase.

/** Where a maze wall's foot stands: just behind its pizza, on the table. */
export const WALL_Y = 812;
const WALL_TOP = WALL_Y - 205;

/** A maze wall behind a pizza, and the cracks a blind charge has put in it. */
export interface Wall<P = PizzaState> {
  p: P;
  crack: number;
}

/** A charge's pawing over a pizza: its lane glows for `sec` before he goes. */
export interface Charge<P = PizzaState> {
  p: P;
  sec: number;
}

export type MinotaurBeat<F = FootState, P = PizzaState> =
  /** A wall rises behind its pizza (after `delay` ms), sinks, and follows its pizza each step. */
  | { beat: 'raised'; w: Wall<P>; delay: number }
  | { beat: 'sunk'; w: Wall<P> }
  | { beat: 'wallAt'; w: Wall<P> }
  | { beat: 'shifted' }
  /** SNORT… (AGAIN!): its lane glows, it paws the ground; the pawing stops; the glow goes. */
  | { beat: 'paw'; f: F; c: Charge<P>; quick: boolean }
  | { beat: 'pawEnd'; f: F; c: Charge<P> }
  | { beat: 'glowEnd'; c: Charge<P> }
  /** Horns down: the charge, the gore. */
  | { beat: 'rush' }
  | { beat: 'gored'; p: P }
  /** CHARGING BLIND!, into a wall (or the table's edge): WHAM! HIT IT NOW!. */
  | { beat: 'blind'; f: F }
  | { beat: 'crashed'; tx: number; w: Wall<P> | null }
  /** A smack counting down the snort. */
  | { beat: 'snortLeft'; f: F; left: number }
  | { beat: 'bellow' };

const miBeat = (g: G, e: MinotaurBeat) => g.look.boss('minotaur', e);

const minotaur = (): Brain<G> => {
  const bin = new Bin();
  const start = once();
  const walls = new Map<Pizza, Wall>();
  const next = new Every(5.5, 3.5);
  let lane: Takeover | null = null;
  let busy = false;
  /** Charges left in this run (2 in phase 2, 3 in phase 3). */
  let run = 0;

  const raise = (g: G, p: Pizza, delay: number) => {
    const w: Wall = { p, crack: 0 };
    miBeat(g, { beat: 'raised', w, delay });
    walls.set(p, w);
    g.lanes.lockLane(p, true);
  };
  const sink = (g: G, w: Wall) => {
    walls.delete(w.p);
    g.lanes.lockLane(w.p, false);
    miBeat(g, { beat: 'sunk', w });
  };
  /** New walls behind about half the pizzas, never all of them, never the same set twice running. */
  const shift = (g: G) => {
    const ps = lanePizzas(g);
    const was = new Set(walls.keys());
    for (const w of [...walls.values()]) sink(g, w);
    if (ps.length < 2) return;
    const n = Math.max(1, Math.floor(ps.length / 2));
    let pick = shuffled(ps).slice(0, n);
    for (let tries = 0; tries < 6 && pick.every((p) => was.has(p)) && was.size === n; tries++) pick = shuffled(ps).slice(0, n);
    pick.forEach((p, i) => raise(g, p, 300 + i * 120));
    miBeat(g, { beat: 'shifted' });
  };

  const open = (g: G) => lanePizzas(g).filter((p) => !walls.has(p));

  /** Paw the ground over an open pizza, then charge it. */
  const charge = (f: Foot, g: G, quick: boolean) => {
    const h = heat(g);
    const target = rnd(open(g)) ?? rnd(g.alivePizzas());
    if (!target) return;
    lane?.release();
    lane = takeLane(g, f, target);
    if (!lane) return;
    busy = true;
    const sec = h.windup(quick ? 1.0 : 1.7);
    const need = h.hits(quick ? 2 : 3);
    f.brain.snort = need;
    const c: Charge = { p: target, sec };
    miBeat(g, { beat: 'paw', f, c, quick });
    const undo = bin.add(() => miBeat(g, { beat: 'glowEnd', c }));
    g.clock.after(sec * 1000, () => {
      miBeat(g, { beat: 'pawEnd', f, c });
      undo();
      if (!f.alive || !g.inWave()) return;
      const blind = Number(f.brain.snort ?? 0) <= 0;
      f.brain.snort = 0;
      if (blind) return crash(f, g);
      rush(f, g, target);
    });
  };

  /** Horns down, straight down the lane. */
  const rush = (f: Foot, g: G, p: Pizza) => {
    const h = heat(g);
    f.puppet = true;
    miBeat(g, { beat: 'rush' });
    const y0 = f.y;
    g.clock.tween({
      targets: f,
      y: p.surfaceY + 4,
      duration: 300,
      ease: 'Quad.In',
      onComplete: () => {
        if (!f.alive) return;
        miBeat(g, { beat: 'gored', p });
        if (!p.dead && g.inWave()) g.combat.hitPizza(p, h.slices(1), 'GORED!', '#ff6a4a');
        g.clock.tween({ targets: f, y: y0, duration: 520, delay: 200, ease: 'Quad.Out', onComplete: () => afterCharge(f, g) });
      },
    });
  };

  /** Interrupted: it charges blind and slams into the nearest wall (or the table edge, if there are none). */
  const crash = (f: Foot, g: G) => {
    const w = [...walls.values()].sort((u, v) => Math.abs(u.p.x - f.x) - Math.abs(v.p.x - f.x))[0];
    f.puppet = true;
    const x0 = f.x;
    const y0 = f.y;
    const tx = w ? w.p.x : f.x;
    miBeat(g, { beat: 'blind', f });
    g.clock.tween({
      targets: f,
      x: tx,
      y: WALL_TOP + 10,
      duration: 340,
      ease: 'Quad.In',
      onComplete: () => {
        if (!f.alive) return;
        if (w) w.crack++;
        miBeat(g, { beat: 'crashed', tx, w: w ?? null });
        // dazed and soft for a moment
        const h = heat(g);
        f.vuln = 1.5;
        g.clock.after(h.stun(3) * 1000 + 600, () => (f.vuln = 1));
        g.clock.tween({
          targets: f,
          x: x0,
          y: y0,
          duration: 500,
          delay: 250,
          ease: 'Quad.Out',
          onComplete: () => {
            f.puppet = false;
            f.stun(heat(g).stun(3));
            run = 0;
            busy = false;
            next.t = next.every;
          },
        });
      },
    });
  };

  const afterCharge = (f: Foot, g: G) => {
    f.puppet = false;
    run = Math.max(0, run - 1);
    if (run > 0 && f.alive && g.inWave()) {
      // the next charge of the run comes quickly; in phase 3 the walls slide between charges
      if (f.phase >= 3) shift(g);
      g.clock.after(450, () => f.alive && g.inWave() && charge(f, g, true));
      return;
    }
    busy = false;
    next.t = next.every;
  };

  return {
    names: ['THE MAZE', 'THE MAZE SHIFTS', 'BULL RUN'],
    info: [
      'It charges down an open lane of the maze · pizzas behind a wall are safe; smack it while it paws the ground and it rams a wall',
      'The walls slide to new places and it charges twice in a row · watch which lanes are open',
      'Three charges in a row, and the walls move between them · interrupt the snort to stun it',
    ],
    cards: [
      {
        what: 'It paws the ground, then charges down an open lane',
        hit: 'Smack it while it snorts: it charges blind into a wall',
        miss: 'It gores the pizza at the end of the lane',
        show: [{ key: '@boss', label: 'While it snorts', hits: (h) => h.hits(3) }],
      },
      {
        what: 'The maze walls slide and it charges twice in a row',
        hit: 'Interrupt the snort, and watch which lanes are open',
        miss: 'Pizzas in open lanes get gored',
        show: [
          { key: '@boss', label: 'While it snorts', hits: (h) => h.hits(3) },
          { key: 'p9_wall', label: 'Walls guard pizzas', watch: true },
        ],
      },
      {
        what: 'Three charges in a row, the walls moving between them',
        hit: 'Smack it mid-snort to send it crashing into a wall',
        miss: 'Each charge gores a pizza',
        show: [
          { key: '@boss', label: 'While it snorts', hits: (h) => h.hits(3) },
          { key: 'p9_wall', label: 'Walls guard pizzas', watch: true },
        ],
      },
    ],
    upkeep: (f, _dt, g) => {
      start(() => {
        const h = heat(g);
        next.every = h.cooldown(5.5);
        enterArena(g, 'minotaur', true);
        entrance(g, f, { sfx: 'sfx_minotaur_bellow', quip: 'MOOOOO!', color: '#ff8a6a', flash: [255, 120, 60], onLanded: () => shift(g) });
        bin.add(() => {
          for (const w of [...walls.values()]) sink(g, w);
          lane?.release();
          lane = null;
        });
      });
      // walls follow their pizzas (the table can re-lay out); a wall on a lost pizza sinks
      for (const w of [...walls.values()]) {
        if (w.p.dead) sink(g, w);
        else miBeat(g, { beat: 'wallAt', w });
      }
      // never every pizza walled in
      if (walls.size && !open(g).length) sink(g, [...walls.values()][0]);
    },
    onPhase: (_f, _ph, g) => {
      miBeat(g, { beat: 'bellow' });
      shift(g);
      if (!busy) next.t = Math.min(next.t, 2.5);
    },
    update: (f, dt, g) => {
      if (busy || f.puppet) return;
      // between charges it holds the top of a lane (it never stomps: its charge is its only attack)
      if (!lane) lane = takeLane(g, f, rnd(open(g)));
      if (next.tick(dt)) {
        run = f.phase >= 3 ? 3 : f.phase >= 2 ? 2 : 1;
        charge(f, g, false);
      }
    },
    onSmacked: (f, g) => {
      const left = Number(f.brain.snort ?? 0);
      if (left > 0) {
        f.brain.snort = left - 1;
        if (left - 1 > 0) miBeat(g, { beat: 'snortLeft', f, left: left - 1 });
      }
      return false;
    },
    onDeath: (f, g) => {
      bin.flush();
      shatter(g, f, { burst: 0xffb070 });
      g.clock.after(1200, () => leaveArena(g));
    },
  };
};

// ——— 26. MEDUSA (boss, wave 85) ———
// Stone gaze: every 12 s her eyes glow and she turns a pizza to stone (one at a time, never the last one
// standing). A statue has no perk; every stomp on it cracks it, and it crumbles for good at 3 cracks
// (4 on Mild, 2 on Hot and up). While her eyes glow a mirror shield appears: only her reflection can be
// hurt then, and 3 reflection hits break the curse on the newest statue. From phase 2 the stare also
// catches the peel (no smacks for 2 s). Snakes slither out as adds throughout.

/** A pizza turned to stone: its cracks, the cracks it can take, and when it was turned. */
export interface Statue<P = PizzaState> {
  p: P;
  cracks: number;
  need: number;
  at: number;
}

/** Every pizza turned to stone (one fight at a time: cleared as a fight starts). */
const statues = new Map<Pizza, Statue>();

/** Medusa's eyes, as fractions of the foot's half width (x) and height (y) above the sole (art: src/content/art/act9.ts). */
export const MEDUSA_EYES = [
  { x: -0.29, y: 0.55 },
  { x: 0.29, y: 0.55 },
];

/** The mirror shield while it's up: where it stands and the hits on her reflection. */
export interface Mirror<F = FootState> {
  f: F;
  x: number;
  y: number;
  hits: number;
}

/** The stare: the pizzas her green cone sweeps to, for `sec`. */
export interface Stare<F = FootState, P = PizzaState> {
  f: F;
  targets: P[];
  sec: number;
}

export type MedusaBeat<F = FootState, P = PizzaState> =
  /** Her eyes: glows over the art's two eyes; how bright they go (`on`: 1 staring, 0.15 dim). */
  | { beat: 'eyes'; f: F }
  | { beat: 'eyesOn'; f: F; on: number }
  /** A pizza turns to stone (the stone and its cracks laid on it; then the words); a statue's stone goes (`cured`:
   *  CURSE BROKEN!); a stomp cracks it (dust; CRACK! N LEFT at `stage` 1–3); it crumbles. */
  | { beat: 'stoneUp'; s: Statue<P> }
  | { beat: 'petrified'; p: P }
  | { beat: 'stoneDown'; s: Statue<P> }
  | { beat: 'cured'; p: P }
  | { beat: 'stoneDust'; p: P }
  | { beat: 'cracked'; s: Statue<P>; stage: number }
  | { beat: 'crumbled' }
  /** The mirror: up (HIT HER REFLECTION!), hit, her flash (and N/3), gone; BLINDED BY HER OWN STARE! with no statue. */
  | { beat: 'mirror'; m: Mirror<F> }
  | { beat: 'mirrorHit'; m: Mirror<F> }
  | { beat: 'mirrorFlash'; m: Mirror<F> }
  | { beat: 'mirrorGone'; m: Mirror<F> }
  | { beat: 'blinded'; m: Mirror<F> }
  /** LOOK AT ME… (LOOK AWAY… from phase 2); the cone drawn until it stops, or goes with the fight; STONED! sounds. */
  | { beat: 'stare'; f: F }
  | { beat: 'cone'; c: Stare<F, P> }
  | { beat: 'coneStop'; c: Stare<F, P> }
  | { beat: 'coneGone'; c: Stare<F, P> }
  | { beat: 'gazed' }
  /** The snakes hiss (from her hair, or striking); ONLY HER REFLECTION!; she turns to stone herself. */
  | { beat: 'hiss' }
  | { beat: 'onlyReflection'; f: F }
  | { beat: 'stoned'; f: F };

const meBeat = (g: G, e: MedusaBeat) => g.look.boss('medusa', e);

function petrify(g: G, p: Pizza): void {
  const r = heat(g).rank;
  const need = r === 0 ? 4 : r >= 2 ? 2 : 3;
  const s: Statue = { p, cracks: 0, need, at: g.clock.now };
  // the stone sits on the pizza itself (under its face and label), sized to its crust
  meBeat(g, { beat: 'stoneUp', s });
  // the statue has no perk while it stands (cured, the perk comes straight back)
  p.perkFrozenT = 1e6;
  g.build.recompute();
  statues.set(p, s);
  // a statue takes no slices from a stomp: it cracks instead (the instance override goes when it's freed)
  (p as unknown as { takeSlices: Pizza['takeSlices'] }).takeSlices = () => {
    const st = statues.get(p);
    if (st) crackStatue(g, st);
    return [];
  };
  meBeat(g, { beat: 'petrified', p });
}

function freeStatue(g: G, s: Statue, cured: boolean): void {
  statues.delete(s.p);
  delete (s.p as unknown as { takeSlices?: unknown }).takeSlices;
  meBeat(g, { beat: 'stoneDown', s });
  s.p.perkFrozenT = 0;
  g.build.recompute();
  if (cured && !s.p.dead) meBeat(g, { beat: 'cured', p: s.p });
}

function crackStatue(g: G, s: Statue): void {
  s.cracks++;
  const p = s.p;
  meBeat(g, { beat: 'stoneDust', p });
  if (s.cracks >= s.need) {
    freeStatue(g, s, false);
    meBeat(g, { beat: 'crumbled' });
    g.combat.hitPizza(p, p.slices, 'CRUMBLED!', '#d8d8c8');
    return;
  }
  meBeat(g, { beat: 'cracked', s, stage: Math.min(3, Math.ceil((s.cracks / s.need) * 3)) });
}

const medusa = (): Brain<G> => {
  const bin = new Bin();
  const start = once();
  const gaze = new Every(12, 6);
  const strike = new Every(7, 4);
  let glowing = false;
  /** Mirror state while it's up. */
  let mirror: (Mirror & { end: () => void }) | null = null;
  let reflecting = false;
  let lane: Takeover | null = null;

  const showMirror = (f: Foot, g: G, sec: number) => {
    mirror?.end();
    const x = f.x < W / 2 ? 1480 : 440;
    const y = 470;
    const m: Mirror = { f, x, y, hits: 0 };
    meBeat(g, { beat: 'mirror', m });
    let live = true;
    const end = () => {
      if (!live) return;
      live = false;
      mirror = null;
      meBeat(g, { beat: 'mirrorGone', m });
    };
    const forget = bin.add(end);
    g.clock.after(sec * 1000, forget);
    const mm = Object.assign(m, { end: forget });
    mirror = mm;
    g.addClickable({
      x,
      y,
      r: 140,
      priority: 2,
      alive: () => live,
      hit: () => {
        if (!live || !f.alive) return;
        const cur = mirror!;
        cur.hits++;
        meBeat(g, { beat: 'mirrorHit', m: cur });
        // the reflection hit lands on Medusa herself
        reflecting = true;
        g.combat.damageFoot(f, g.run.stats.damage * 1.5);
        reflecting = false;
        meBeat(g, { beat: 'mirrorFlash', m: cur });
        if (cur.hits < 3) return;
        // three hits: the newest statue is freed and the mirror's work is done
        const newest = [...statues.values()].sort((s, t) => t.at - s.at)[0];
        if (newest) freeStatue(g, newest, true);
        else meBeat(g, { beat: 'blinded', m: cur });
        f.stun(heat(g).stun(1.5));
        cur.end();
      },
    });
  };

  /** The stare: eyes glow, a green cone sweeps to a pizza (and catches the peel from phase 2), then stone. */
  const stare = (f: Foot, g: G) => {
    const h = heat(g);
    const free = g.alivePizzas().filter((p) => !statues.has(p));
    // never the last one standing: at least one pizza always stays flesh and crust
    const n = f.phase >= 4 && free.length >= 3 ? 2 : 1;
    if (free.length < 2) return;
    const targets = shuffled(free).slice(0, Math.min(n, free.length - 1));
    const sec = h.windup(1.8);
    glowing = true;
    lane?.release();
    lane = takeLane(g, f, targets[0]);
    // she leans in low over the table so her glowing eyes are in plain view
    f.hoverY = 640;
    meBeat(g, { beat: 'stare', f });
    showMirror(f, g, sec + 4);
    const c: Stare = { f, targets, sec };
    meBeat(g, { beat: 'cone', c });
    const forget = bin.add(() => meBeat(g, { beat: 'coneGone', c }));
    const eye = () => ({ x: f.x, y: f.y - f.shape.footHeight * f.scale * MEDUSA_EYES[0].y });
    const inCone = (px: number, py: number, p: Pizza) => {
      const e = eye();
      const tx = p.x - e.x;
      const ty = p.surfaceY - e.y;
      const len = Math.hypot(tx, ty) || 1;
      const k = ((px - e.x) * tx + (py - e.y) * ty) / (len * len);
      if (k < 0 || k > 1.15) return false;
      const d = Math.abs((px - e.x) * ty - (py - e.y) * tx) / len;
      return d < 40 + 130 * k;
    };
    g.clock.after(sec * 1000, () => {
      meBeat(g, { beat: 'coneStop', c });
      forget();
      glowing = false;
      f.hoverY = null;
      meBeat(g, { beat: 'eyesOn', f, on: 0.15 });
      lane?.release();
      lane = null;
      if (!f.alive || !g.inWave()) return;
      for (const p of targets) {
        if (p.dead || statues.has(p)) continue;
        // one more check: never stone the last pizza that isn't already stone
        if (g.alivePizzas().filter((q) => !statues.has(q)).length < 2) break;
        if (f.phase >= 2) {
          const pp = g.peel.pos;
          if (inCone(pp.x, pp.y, p)) {
            g.peel.stun(2, 'STONED!');
            meBeat(g, { beat: 'gazed' });
          }
        }
        petrify(g, p);
      }
    });
  };

  return {
    names: ['STONE GAZE', 'GORGON GLARE', 'SNAKE STRIKE', 'TWIN GAZE'],
    info: [
      'Every 12 s her stare turns a pizza to stone: no perk, and stomps crack it until it crumbles · while her eyes glow, smack her reflection in the mirror: 3 hits free the newest statue',
      'Her stare now catches the peel too (no smacks for 2 s), and more snakes slither out · keep the peel out of the green stare',
      'The snakes in her hair strike at the pizzas · smack each snake head before it bites',
      'She turns two pizzas to stone at once · use the mirror to free them',
    ],
    cards: [
      {
        what: 'Her stare turns a pizza to stone: no perk, and it cracks',
        hit: 'While her eyes glow, smack her reflection in the mirror',
        miss: 'Stomps crack the stone pizza until it crumbles',
        show: [
          { key: 'p9_mirror', label: 'Mirror', hits: 3 },
          { key: 'p9_stone', label: 'Stone pizza', watch: true },
          // (her crew, BOSS_CREW: the heroes who met her eye)
          { key: '@foot:petrified', label: 'Petrified Feet', crew: true },
        ],
      },
      {
        what: 'Her green stare now catches the peel too',
        hit: 'Keep the peel out of the stare; smack the snakes',
        miss: 'Caught in the stare: no smacks for 2 seconds',
        show: [
          { key: 'p9_mirror', label: 'Mirror', hits: 3 },
          { key: '@foot:gorgonsnake', label: 'Snakes', hits: 1 },
        ],
      },
      {
        what: 'The snakes in her hair strike down at the pizzas',
        hit: 'Smack each snake head before it bites',
        miss: 'A bite takes a slice',
        show: [{ key: 'p9_snakehead', label: 'Snake head', hits: 1 }],
      },
      {
        what: 'She turns two pizzas to stone at once',
        hit: 'Use the mirror: 3 hits on her reflection free a statue',
        miss: 'Stone pizzas lose their perks and crumble',
        show: [
          { key: 'p9_mirror', label: 'Mirror', hits: 3 },
          { key: 'p9_stone', label: 'Stone pizzas', watch: true },
        ],
      },
    ],
    upkeep: (f, _dt, g) => {
      start(() => {
        // statues left by a run that ended mid-fight (Play Again, Save & Menu) belong to pizzas that are gone
        statues.clear();
        // her eyes: glows over the art's two eyes, dim until she stares
        meBeat(g, { beat: 'eyes', f });
        entrance(g, f, { sfx: 'sfx_medusa_hiss', quip: 'LOOK AT ME…', color: '#9dff6a', flash: [120, 255, 120] });
        bin.add(() => {
          mirror?.end();
          lane?.release();
          lane = null;
          for (const s of [...statues.values()]) freeStatue(g, s, true);
        });
      });
    },
    onPhase: (f, ph, g) => {
      if (ph === 2) {
        // the snakes pour out of her hair
        meBeat(g, { beat: 'hiss' });
        for (let i = 0; i < heat(g).adds(1); i++) g.clock.after(300 * i, () => f.alive && g.waves.spawn('gorgonsnake'));
      }
      if (ph === 3) strike.t = 2;
    },
    update: (f, dt, g) => {
      const h = heat(g);
      if (!glowing && gaze.tick(dt)) stare(f, g);
      if (f.phase >= 3 && !glowing && strike.tick(dt)) {
        strike.every = h.cooldown(7);
        const free = shuffled(g.alivePizzas().filter((p) => !statues.has(p))).slice(0, 2);
        meBeat(g, { beat: 'hiss' });
        free.forEach((p, i) =>
          g.clock.after(i * 350, () => {
            if (!f.alive || p.dead) return;
            dropOn(g, f, p, 'p9_snakehead', h.windup(1.5), 'BITTEN!', { scale: 0.75, color: '#9dff6a', fallSfx: 'sfx_medusa_hiss', landSfx: 'sfx_squish' });
          }),
        );
      }
    },
    // while her eyes glow (and the mirror is up) only her reflection can be hurt
    onSmacked: (f, g) => {
      if (reflecting) return false;
      if (mirror) {
        meBeat(g, { beat: 'onlyReflection', f });
        return true;
      }
      return false;
    },
    onDeath: (f, g) => {
      bin.flush();
      // she catches her own eye: turns to stone, then shatters
      meBeat(g, { beat: 'stoned', f });
      shatter(g, f, { tint: 0xb8b6ac, burst: 0x9dff6a, sfx: 'sfx_medusa_crumble' });
    },
  };
};

// ——— 27. CERBERUS (mini-boss, wave 88) ———
// Three paws at once, one health bar. Each paw has a temper: fire (fireballs at pizzas), ice (ice shards at
// the peel) and poison (puddles that spoil a pizza). Each paw holds its own third of the bar; beat one and
// the other two go wild.

export type Temper = 'fire' | 'ice' | 'poison';

interface Head {
  t: Foot;
  temper: Temper;
  share: number;
  every: Every;
  wild: boolean;
  down: boolean;
}

/** A paw's share of the bar, as its bar draws it. */
export interface Share<F = FootState> {
  t: F;
  temper: Temper;
  share: number;
}

export type CerberusBeat<F = FootState> =
  /** The boss is the shared health bar: it waits off screen (hidden; its shadow too, each step). */
  | { beat: 'hidden'; f: F }
  | { beat: 'shadowOff'; f: F }
  /** A paw joins (its temper's aura and badge), and lands with its bark. */
  | { beat: 'head'; t: F; temper: Temper }
  | { beat: 'barked'; t: F; temper: Temper }
  /** The three share bars, one over each paw (`full`: a third of the boss's health), each step; gone with the fight. */
  | { beat: 'bars'; f: F; heads: Share<F>[]; full: number }
  | { beat: 'barsGone'; f: F }
  /** A paw's tell (it flares and growls), then its temper (the arena's tripod roars: scene-cerberus.ts hears it) and
   *  what it throws; FROZEN PEEL! at the peel. */
  | { beat: 'growl'; t: F; temper: Temper }
  | { beat: 'temper'; temper: Temper }
  | { beat: 'threw'; temper: Temper }
  | { beat: 'frozenPeel'; x: number; y: number }
  /** A paw beaten (FIRE PAW DOWN!); the others GONE WILD!; THE PACK HOWLS! (the arena answers: scene-cerberus.ts);
   *  its own howl at a phase and as it goes down. */
  | { beat: 'pawDown'; t: F; temper: Temper }
  | { beat: 'wild'; t: F }
  | { beat: 'howl' }
  | { beat: 'phaseHowl' }
  | { beat: 'lastHowl' };

const ceBeat = (g: G, e: CerberusBeat) => g.look.boss('cerberus', e);

/** Each temper's burst colour (its look's; the paws' shatters burst in it). */
export const TEMPER_COLOR: Record<Temper, number> = { fire: 0xff5a2a, ice: 0x5fc8ff, poison: 0x7be04a };

const cerberus = (): Brain<G> => {
  const bin = new Bin();
  const start = once();
  const heads: Head[] = [];
  let lastHead: Head | null = null;
  let prevHp = 0;
  const howl = new Every(11, 6);
  let bars = false;
  let ready = false;

  const alive = () => heads.filter((h) => !h.down);

  const spawnHead = (f: Foot, g: G, p: Pizza | null, temper: Temper, delay: number): void => {
    const t = g.waves.spawn(f.type.id, p, p?.x);
    if (!t) return;
    t.link = f;
    t.brain.twin = true;
    t.maxHp = f.maxHp;
    t.hp = f.hp;
    t.speedMul = f.speedMul * 0.85;
    // three paws at once: each one waits a little longer before it dives than a lone boss would
    t.setHoverMul(t.hoverMul * 1.35);
    ceBeat(g, { beat: 'head', t, temper });
    const hd: Head = { t, temper, share: f.maxHp / 3, every: new Every(6, 2 + heads.length * 2), wild: false, down: false };
    heads.push(hd);
    // each paw drops in with its own bark
    t.puppet = true;
    t.y = -460;
    g.clock.tween({
      targets: t,
      y: (t.hoverY ?? HOVER_Y) - 20,
      delay,
      duration: 560,
      ease: 'Quad.In',
      onComplete: () => {
        ceBeat(g, { beat: 'barked', t, temper });
        t.puppet = false;
      },
    });
  };

  /** One paw's temper. */
  const useTemper = (hd: Head, f: Foot, g: G) => {
    const h = heat(g);
    const t = hd.t;
    if (!t.alive || t.stunT > 0) return;
    // tell: the paw flares in its colour and growls
    ceBeat(g, { beat: 'growl', t, temper: hd.temper });
    g.clock.after(650, () => {
      if (!t.alive || !f.alive || !g.inWave()) return;
      // (the arena's tripod of this temper roars: scene-cerberus.ts hears it)
      ceBeat(g, { beat: 'temper', temper: hd.temper });
      const p = (t.target && !t.target.dead ? t.target : null) ?? laneOf(g, t);
      if (hd.temper === 'fire') {
        if (!p) return;
        ceBeat(g, { beat: 'threw', temper: 'fire' });
        dropOn(g, t, p, 'p9_fireball', h.windup(hd.wild ? 1.1 : 1.4), 'SCORCHED!', { scale: 0.8, color: '#ff8a5a', landSfx: 'sfx_explosion' });
      } else if (hd.temper === 'ice') {
        ceBeat(g, { beat: 'threw', temper: 'ice' });
        throwAtPeel(
          g,
          'p9_iceshard',
          { x: t.x, y: t.cy },
          h.windup(hd.wild ? 1.2 : 1.5),
          () => {
            g.peel.slow(h.stun(3));
            const pp = g.peel.pos;
            ceBeat(g, { beat: 'frozenPeel', x: pp.x, y: pp.y });
          },
          () => f.alive && g.combat.damageFoot(f, Math.round(f.maxHp * 0.02), 'BATTED BACK!'),
          4,
          { scale: 0.75 },
        );
      } else {
        if (!p) return;
        ceBeat(g, { beat: 'threw', temper: 'poison' });
        const fresh = p.freshOn;
        hitProp(g, {
          key: 'p9_poison',
          x: p.x,
          y: p.surfaceY - 24,
          scale: 0.85,
          hits: h.hits(2),
          r: 120,
          sec: h.windup(hd.wild ? 3 : 3.6),
          badgeDy: -70,
          label: 'CLEANED UP!',
          follow: () => (p.dead ? null : { x: p.x, y: p.surfaceY - 24 }),
          onFail: () => {
            if (p.dead || !g.inWave()) return;
            g.combat.hitPizza(p, 1, 'POISONED!', '#a8f07a');
            if (fresh && !p.dead) p.setFresh(p.fresh - 2);
          },
        });
      }
    });
  };

  const beaten = (hd: Head, g: G) => {
    hd.down = true;
    const t = hd.t;
    ceBeat(g, { beat: 'pawDown', t, temper: hd.temper });
    if (t.alive) {
      shatter(g, t, { burst: TEMPER_COLOR[hd.temper], n: 6 });
      t.die(true);
    }
    // the other two go wild
    for (const o of alive()) {
      o.wild = true;
      o.t.hurry = 1.45;
      o.every.every *= 0.6;
      o.every.t = Math.min(o.every.t, 1.5);
      ceBeat(g, { beat: 'wild', t: o.t });
    }
  };

  return {
    names: ['THREE TEMPERS', 'PACK HOWL', 'HELLHOUND'],
    info: [
      'Three paws share one health bar, each with its own share and temper: fire hurls fireballs, ice throws shards at the peel, poison spoils a pizza · beat one paw and the other two go wild',
      'Every 11 s the pack howls and every paw uses its temper at once · bat the shards and smash the fireballs',
      'The paws are faster and angrier · finish one paw at a time',
    ],
    cards: [
      {
        what: 'Three paws share one health bar: fire, ice and poison',
        hit: 'Beat one paw at a time, and stop what each one throws',
        miss: 'Fireballs and poison take slices; ice slows your peel',
        show: [
          { key: 'p9_fireball', label: 'Fireball', hits: 1 },
          { key: 'p9_iceshard', label: 'Ice shard', hits: 1 },
          { key: 'p9_poison', label: 'Poison', hits: (h) => h.hits(2) },
        ],
      },
      {
        what: 'The pack howls and every paw uses its temper at once',
        hit: 'Bat the shards and smash the fireballs and poison',
        miss: 'Everything lands at once: slices lost, peel slowed',
        show: [
          { key: 'p9_fireball', label: 'Fireball', hits: 1 },
          { key: 'p9_iceshard', label: 'Ice shard', hits: 1 },
          { key: 'p9_poison', label: 'Poison', hits: (h) => h.hits(2) },
        ],
      },
      {
        what: 'The paws get faster and angrier',
        hit: 'Finish one paw at a time; keep stopping their throws',
        miss: 'Beaten paws make the others go wild',
        show: [
          { key: '@boss', label: 'One paw at a time' },
          { key: 'p9_fireball', label: 'Fireball', hits: 1 },
          { key: 'p9_iceshard', label: 'Ice shard', hits: 1 },
        ],
      },
    ],
    upkeep: (f, _dt, g) => {
      start(() => {
        // the boss itself is the shared health bar: it waits off screen while its three paws fight
        f.hidden = true;
        ceBeat(g, { beat: 'hidden', f });
        enterArena(g, 'cerberus', true);
        const ps = shuffled(lanePizzas(g));
        const tempers: Temper[] = ['fire', 'ice', 'poison'];
        tempers.forEach((tp, i) => spawnHead(f, g, ps[i % Math.max(1, ps.length)] ?? null, tp, 250 + i * 380));
        prevHp = f.hp;
        bars = true;
        const h = heat(g);
        for (const hd of heads) hd.every.every = h.cooldown(6);
        howl.every = h.cooldown(11);
        ready = true;
        bin.add(() => {
          ceBeat(g, { beat: 'barsGone', f });
          bars = false;
          for (const hd of heads) if (hd.t.alive) hd.t.die(true);
        });
      });
      f.puppet = true;
      f.y = -600;
      ceBeat(g, { beat: 'shadowOff', f });
      if (!ready) return;
      // each paw's share of the bar follows the damage dealt near it (other hits are shared out)
      const lost = prevHp - f.hp;
      prevHp = f.hp;
      if (lost > 0) {
        const live = alive();
        const who = lastHead && !lastHead.down ? [lastHead] : live;
        let left = lost;
        for (const hd of who) hd.share -= left / who.length;
        left = 0;
        // overflow from a beaten paw goes to the others
        for (const hd of live) {
          if (hd.share <= 0 && alive().length > 1) {
            const over = -hd.share;
            hd.share = 0;
            beaten(hd, g);
            const rest = alive();
            for (const o of rest) o.share -= over / rest.length;
          }
        }
        lastHead = null;
      } else if (lost < 0) {
        for (const hd of alive()) hd.share -= lost / alive().length;
      }
      // the three share bars, one over each paw, in its temper's colour
      if (bars) ceBeat(g, { beat: 'bars', f, heads: alive().map((hd) => ({ t: hd.t, temper: hd.temper, share: hd.share })), full: f.maxHp / 3 });
      // a paw that left the field somehow is replaced from above, so the fight can always finish
      for (const hd of alive()) if (!hd.t.alive) beaten(hd, g);
    },
    onPhase: (_f, ph, g) => {
      if (ph >= 2) howl.t = 2;
      if (ph >= 3) for (const hd of alive()) hd.t.hurry = Math.max(hd.t.hurry, 1.25);
      ceBeat(g, { beat: 'phaseHowl' });
    },
    update: (f, dt, g) => {
      if (!ready) return;
      for (const hd of alive()) if (hd.every.tick(dt)) useTemper(hd, f, g);
      if (f.phase >= 2 && howl.tick(dt)) {
        // (the arena answers: its fires flare, the doors shudder; scene-cerberus.ts hears it)
        ceBeat(g, { beat: 'howl' });
        alive().forEach((hd, i) => {
          hd.every.t = hd.every.every;
          g.clock.after(400 + i * 380, () => f.alive && !hd.down && useTemper(hd, f, g));
        });
      }
    },
    onSmacked: (_f, _g, x, y) => {
      // which paw took it: the nearest one to the smack
      const live = alive().filter((hd) => hd.t.alive);
      lastHead = live.sort((p, q) => Math.hypot(p.t.cx - x, p.t.cy - y) - Math.hypot(q.t.cx - x, q.t.cy - y))[0] ?? null;
      return false;
    },
    onDeath: (_f, g) => {
      for (const hd of alive()) if (hd.t.alive) shatter(g, hd.t, { burst: TEMPER_COLOR[hd.temper], n: 6 });
      ceBeat(g, { beat: 'lastHowl' });
      bin.flush();
      g.clock.after(1200, () => leaveArena(g));
    },
  };
};

// ——— 28. HADES AND THE TITANS (boss, wave 90) ———
// Phase by phase Hades frees a Titan and hides behind it: Kronos slows time, Atlas tilts the table so the
// pizzas slide, Hyperion burns. Beat each Titan to send it back (Hades can't be hurt meanwhile), then hurt
// Hades to the next phase. The last phase is Hades himself, whose shadows steal slices.

export type Titan = 'kronos' | 'atlas' | 'hyperion';

/** Which Titan each phase frees, by how many phases the heat gives him (the last phase is always Hades). */
const TITANS_FOR: Record<number, (Titan | null)[]> = {
  1: [null],
  2: ['kronos', null],
  3: ['kronos', 'atlas', null],
  4: ['kronos', 'atlas', 'hyperion', null],
};
const TITAN_INFO: Record<Titan | 'hades', [string, string]> = {
  kronos: ['KRONOS RISES', 'Hades hides behind Kronos, whose hourglass slows your peel · smash the hourglass, then beat Kronos to send him back'],
  atlas: ['ATLAS RISES', 'Atlas lifts one end of the table and the pizzas slide into his stomp · smack his hand under the table to drop it level, then beat him'],
  hyperion: ['HYPERION RISES', 'Hyperion sets pizzas alight with solar flares · smack out the flames, then beat him to send him back'],
  hades: ['LORD OF THE DEAD', 'Hades himself: shadows creep out of the floor to steal slices · smack each shadow before it drags a slice back to him'],
};
/** Each phase's card (src/ui/phaseCard.ts), in the plan's order. */
const TITAN_CARD: Record<Titan | 'hades', PhaseCard> = {
  kronos: {
    what: 'Hades hides behind Kronos, whose hourglass flips over',
    hit: 'Smash the hourglass, then beat Kronos to send him back',
    miss: 'Sand runs out: your peel slows and every foot hurries',
    show: [
      { key: 'p9_hourglass', label: 'Hourglass', hits: (h) => h.hits(3) },
      { key: '@foot:kronos', label: 'Then beat Kronos' },
    ],
  },
  atlas: {
    what: 'Atlas lifts one end of the table and the pizzas slide',
    hit: 'Smack his hand under the table to drop it level',
    miss: 'The lowest pizza slides into his stomp',
    show: [
      { key: 'p9_atlashand', label: 'His hand', hits: (h) => h.hits(3) },
      { key: '@foot:atlas', label: 'Then beat Atlas' },
    ],
  },
  hyperion: {
    what: 'Hyperion sets pizzas alight with solar flares',
    hit: 'Smack out the flames, then beat Hyperion',
    miss: 'A burning pizza loses a slice every 4 seconds',
    show: [
      { key: 'p9_flare', label: 'Flames', hits: (h) => h.hits(3) },
      { key: '@foot:hyperion', label: 'Then beat Hyperion' },
    ],
  },
  hades: {
    what: 'Hades himself: shadows creep out to steal slices',
    hit: 'Smack each shadow hand before it drags a slice away',
    miss: 'He eats the slice and heals',
    show: [{ key: 'p9_shadowhand', label: 'Shadow hand', hits: (h) => h.hits(2) }],
  },
};

/** A Titan's health, as a share of Hades's. */
const TITAN_HP = [0.1, 0.12, 0.13, 0.14, 0.15];

/** On the fight's first card, whichever phase that is: the shades of his crew (BOSS_CREW), drifting up with his
 *  skeletons. */
const HADES_CREW: PhaseShow = { key: '@foot:shade', label: 'Shade Slippers', crew: true };

function hadesPlan(phases: number): { order: (Titan | null)[]; names: string[]; info: string[]; cards: PhaseCard[] } {
  const order = TITANS_FOR[Math.max(1, Math.min(4, phases))];
  const cards = order.map((t, i) => {
    const c = TITAN_CARD[t ?? 'hades'];
    return i === 0 ? { ...c, show: [...(c.show ?? []), HADES_CREW] } : c;
  });
  return { order, names: order.map((t) => TITAN_INFO[t ?? 'hades'][0]), info: order.map((t) => TITAN_INFO[t ?? 'hades'][1]), cards };
}

/** The rift a Titan climbs out of (its chains snap on the way). */
export interface Rift {
  x: number;
}

/** Kronos's hourglass ticking while its sand runs. */
export interface Ticks {
  sec: number;
}

/** Atlas's tilt: the low end (`side`) and how long the lean takes. */
export interface Tilt {
  side: number;
  sec: number;
}

/** A pizza Hyperion set alight (its flames flicker until they're out). */
export interface Burn<P = PizzaState> {
  p: P;
}

/** A shadow pooled under a pizza, and the slice it drags back to him while it holds one. */
export interface Shadow<P = PizzaState> {
  p: P;
  from: { x: number; y: number };
  /** Where the slice it holds is (while it holds one). */
  at: { x: number; y: number };
}

export type HadesBeat<F = FootState, P = PizzaState> =
  /** The underworld dims as he arrives. */
  | { beat: 'dark' }
  /** A Titan rises: the rift opens and the chains holding it strain (the arena's chasm flares: scene-hades.ts hears
   *  it), the ground shakes; the chains snap away; the rift goes (no Titan came), or closes behind a Titan sent
   *  back; KRONOS IS FREE!. */
  | { beat: 'titanRise'; rift: Rift; kind: Titan }
  | { beat: 'riseShake' }
  | { beat: 'chainsOff'; rift: Rift }
  | { beat: 'riftGone'; rift: Rift }
  | { beat: 'riftClose'; rift: Rift }
  | { beat: 'titanFree'; t: F; kind: Titan; x: number }
  /** SENT BACK TO TARTARUS! (the arena's chasm dims: scene-hades.ts hears it); HIT HADES!; EVERY SLICE ENDS UP WITH
   *  ME. */
  | { beat: 'banished'; t: F; kind: Titan }
  | { beat: 'hitHades'; f: F }
  | { beat: 'hadesOut'; f: F }
  /** Kronos: TICK… TOCK… and the ticking (stopped with the sand); the glass flips; TIME SLOWS! at the peel. */
  | { beat: 'ticks'; k: F; tk: Ticks }
  | { beat: 'ticksOff'; tk: Ticks }
  | { beat: 'glassFlip'; prop: PropState }
  | { beat: 'timeSlows'; x: number; y: number }
  /** Atlas: THE TABLE TILTS! (the lean starts; stopped), the pizzas slide (each rolls to its new place over `ms`), the
   *  slide into his stomp, level again. */
  | { beat: 'tilt'; tl: Tilt }
  | { beat: 'leanStop'; tl: Tilt }
  | { beat: 'slide' }
  | { beat: 'roll'; p: P; ms: number }
  | { beat: 'stomped' }
  | { beat: 'level' }
  /** Hyperion: the flare's flash, SOLAR FLARE!, the pizza ablaze, its flames (out with the fire), each burn. */
  | { beat: 'flare'; k: F }
  | { beat: 'flareAt'; p: P }
  | { beat: 'ablaze'; b: Burn<P> }
  | { beat: 'flamesOff'; b: Burn<P> }
  | { beat: 'burnTick'; p: P }
  /** Hades: a shadow pools under a pizza, grabs a slice (it shows from then on, carried each tick), lets go, ends;
   *  SLICE BACK!; HE FEEDS!. */
  | { beat: 'shadow'; s: Shadow<P> }
  | { beat: 'grab' }
  | { beat: 'sliceUp'; s: Shadow<P> }
  | { beat: 'sliceAt'; s: Shadow<P> }
  | { beat: 'shadowEnd'; s: Shadow<P> }
  | { beat: 'sliceBack'; p: P }
  | { beat: 'feeds'; f: F }
  /** His death: burns, the shatter's pieces (the act's look) and the souls he held drifting free. */
  | { beat: 'died'; f: F };

const haBeat = (g: G, e: HadesBeat) => g.look.boss('hades', e);

const hades = (): Brain<G> => {
  const bin = new Bin();
  const start = once();
  // the heat picked for this run (the first tick re-checks it with the arena, before any phase change)
  const plan = hadesPlan(heatStats(save.heat).bossPhases);
  let order = plan.order;
  let titan: { f: Foot; kind: Titan; bin: Bin; rift: Rift } | null = null;
  let hold: Takeover | null = null;
  const move = new Every(9, 4);
  const shadows = new Every(6, 3);
  let shadowsOut = 0;
  const burning = new Set<Pizza>();
  let tilted = false;

  const brain: Brain<G> = {
    names: plan.names,
    info: plan.info,
    cards: plan.cards,
    setPhases: (n) => {
      const p2 = hadesPlan(n);
      order = p2.order;
      brain.names.splice(0, brain.names.length, ...p2.names);
      brain.info.splice(0, brain.info.length, ...p2.info);
      brain.cards?.splice(0, brain.cards.length, ...p2.cards);
    },
    upkeep: (f, dt, g) => {
      start(() => {
        brain.setPhases!(g.bossPhases());
        haBeat(g, { beat: 'dark' });
        entrance(g, f, { sfx: 'sfx_hades_toll', quip: 'WELCOME TO THE UNDERWORLD.', color: '#8fd8ff', flash: [80, 160, 255], delay: 500, onLanded: () => g.clock.after(900, () => f.alive && phaseStart(f, g, 1)) });
        bin.add(() => {
          banishTitan(f, g, false);
          hold?.release();
          hold = null;
          if (tilted) level(g);
        });
      });
      if (titan) {
        if (!titan.f.alive) banishTitan(f, g, true);
        else titanTick(f, dt, g);
      }
      // down to the pizza he's holding: let its lane go, or the Titan (and every other foot) could never reach the
      // table while he hides behind his shield, and the fight would never end
      if (hold && !g.alivePizzas().some((p) => p !== hold!.p)) {
        hold.release();
        hold = null;
      }
    },
    onPhase: (f, ph, g) => {
      // a big hit can end a Titan phase early only by beating the Titan; the next phase frees the next one
      if (titan) banishTitan(f, g, true);
      g.clock.after(900, () => f.alive && phaseStart(f, g, ph));
    },
    update: (f, dt, g) => {
      // (a second time round the journey adds a phase past the plan: that one is Hades too)
      if ((order[f.phase - 1] ?? null) !== null || titan) return;
      // Lord of the Dead: shadows creep out to steal slices
      const h = heat(g);
      shadows.every = h.cooldown(6);
      if (shadowsOut < (h.rank >= 2 ? 3 : 2) && shadows.tick(dt)) shadow(f, g);
    },
    onDeath: (f, g) => {
      bin.flush();
      g.dramatic(0.9);
      haBeat(g, { beat: 'died', f });
    },
  };

  /** Phase N: free its Titan (Hades hides behind it), or, in the last phase, come out himself. */
  const phaseStart = (f: Foot, g: G, ph: number) => {
    const kind = order[ph - 1] ?? null;
    if (!kind) {
      hold?.release();
      hold = null;
      shield(g, f, false);
      haBeat(g, { beat: 'hadesOut', f });
      shadows.t = 2;
      return;
    }
    raiseTitan(f, g, kind);
  };

  const raiseTitan = (f: Foot, g: G, kind: Titan) => {
    const h = heat(g);
    shield(g, f, true);
    hold?.release();
    // (with one pizza left he doesn't claim its lane: the Titan has to be able to reach it)
    hold = g.alivePizzas().length > 1 ? takeLane(g, f) : null;
    const others = g.alivePizzas().filter((p) => p !== hold?.p);
    const p = rnd(others) ?? rnd(g.alivePizzas()) ?? null;
    const x = p?.x ?? W / 2;
    // the floor cracks open and the chains holding the Titan snap
    const rift: Rift = { x };
    // (the arena answers: the chasm behind the throne flares, its chains strain; scene-hades.ts hears it)
    haBeat(g, { beat: 'titanRise', rift, kind });
    haBeat(g, { beat: 'riseShake' });
    // (the phase banner already names the Titan: no second banner over the action)
    g.clock.after(700, () => {
      haBeat(g, { beat: 'chainsOff', rift });
      if (!f.alive || !g.inWave()) {
        haBeat(g, { beat: 'riftGone', rift });
        return;
      }
      const t = g.waves.spawn(kind, p);
      if (!t) {
        haBeat(g, { beat: 'riftGone', rift });
        shield(g, f, false);
        return;
      }
      t.maxHp = t.hp = Math.round(f.maxHp * TITAN_HP[h.rank]);
      haBeat(g, { beat: 'titanFree', t, kind, x });
      titan = { f: t, kind, bin: new Bin(), rift };
      move.every = h.cooldown(kind === 'atlas' ? 10 : kind === 'hyperion' ? 8 : 9);
      move.t = 3.5;
    });
  };

  const banishTitan = (f: Foot, g: G, beaten: boolean) => {
    if (!titan) return;
    const tt = titan;
    titan = null;
    tt.bin.flush();
    for (const p of [...burning]) burning.delete(p);
    if (tilted) level(g);
    haBeat(g, { beat: 'riftClose', rift: tt.rift });
    if (tt.f.alive) tt.f.die();
    if (!beaten || !f.alive) return;
    // (the arena's chasm dims and its soul-fires gutter: scene-hades.ts hears it)
    haBeat(g, { beat: 'banished', t: tt.f, kind: tt.kind });
    // Hades is out in the open until the next phase
    shield(g, f, false);
    hold?.release();
    hold = null;
    haBeat(g, { beat: 'hitHades', f });
  };

  const titanTick = (f: Foot, dt: number, g: G) => {
    const tt = titan!;
    if (move.tick(dt) && tt.f.alive && tt.f.stunT <= 0) {
      if (tt.kind === 'kronos') hourglass(f, g, tt);
      else if (tt.kind === 'atlas') tilt(f, g, tt);
      else flare(f, g, tt);
    }
  };

  // Kronos: the hourglass flips; smash it before the sand runs out or time slows for you (and speeds up for them)
  const hourglass = (_f: Foot, g: G, tt: NonNullable<typeof titan>) => {
    const h = heat(g);
    const k = tt.f;
    const sec = h.windup(2.4);
    const tk: Ticks = { sec };
    haBeat(g, { beat: 'ticks', k, tk });
    const forgetTicks = tt.bin.add(() => haBeat(g, { beat: 'ticksOff', tk }));
    const prop = hitProp(g, {
      key: 'p9_hourglass',
      x: k.x,
      y: SAFE_TOP + 140,
      scale: 0.8,
      hits: h.hits(3),
      r: 110,
      sec,
      badgeDy: -110,
      label: 'SHATTERED!',
      clearSfx: 'sfx_hades_shatter',
      follow: () => (k.alive ? { x: clamp(k.x + (k.x < W / 2 ? 170 : -170), 150, W - 150), y: Math.max(SAFE_TOP + 140, k.cy - 40) } : null),
      onClear: () => {
        forgetTicks();
        if (k.alive) k.stun(h.stun(1.5));
      },
      onFail: () => {
        forgetTicks();
        if (!g.inWave()) return;
        const s = h.stun(4);
        g.peel.slow(s);
        g.hurry(1.3, s);
        const pp = g.peel.pos;
        haBeat(g, { beat: 'timeSlows', x: pp.x, y: pp.y });
      },
    });
    tt.bin.add(() => prop.destroy());
    haBeat(g, { beat: 'glassFlip', prop: prop.p });
  };

  // Atlas: one end of the table lifts and the pizzas slide towards his stomp at the other end
  const tilt = (_f: Foot, g: G, tt: NonNullable<typeof titan>) => {
    const h = heat(g);
    const side = rng.play() < 0.5 ? -1 : 1; // the low end
    const sec = h.windup(2.6);
    tilted = true;
    const tl: Tilt = { side, sec };
    haBeat(g, { beat: 'tilt', tl });
    // the pizzas start to slide towards the low end, the far ones furthest
    g.clock.after(sec * 400, () => {
      if (!tilted) return;
      haBeat(g, { beat: 'slide' });
      for (const p of g.alivePizzas()) {
        const d = side > 0 ? W - 160 - p.x : p.x - 160;
        p.x = p.x + side * Math.min(150, Math.max(0, d) * 0.3);
        haBeat(g, { beat: 'roll', p, ms: sec * 600 });
      }
    });
    const hand = hitProp(g, {
      key: 'p9_atlashand',
      x: side > 0 ? 190 : W - 190,
      y: 960,
      scale: 0.9,
      hits: h.hits(3),
      r: 120,
      sec,
      badgeDy: -110,
      label: 'LEVEL!',
      onClear: () => {
        haBeat(g, { beat: 'leanStop', tl });
        level(g);
        if (tt.f.alive) tt.f.stun(h.stun(2));
      },
      onFail: () => {
        haBeat(g, { beat: 'leanStop', tl });
        if (!g.inWave()) return level(g);
        const low = lanePizzas(g)[side > 0 ? g.alivePizzas().length - 1 : 0];
        haBeat(g, { beat: 'stomped' });
        if (low) g.combat.hitPizza(low, h.slices(1), 'SLID INTO HIS STOMP!', '#9ad8ff');
        g.clock.after(700, () => level(g));
      },
    });
    tt.bin.add(() => hand.destroy());
  };

  const level = (g: G) => {
    tilted = false;
    haBeat(g, { beat: 'level' });
    g.shop.layoutPizzas();
  };

  // Hyperion: a solar flare sets a pizza alight; it loses a slice every 4 s until you smack the flames out
  const flare = (_f: Foot, g: G, tt: NonNullable<typeof titan>) => {
    const h = heat(g);
    const k = tt.f;
    if (burning.size >= 2) return;
    const p = rnd(g.alivePizzas().filter((q) => !burning.has(q)));
    if (!p) return;
    haBeat(g, { beat: 'flare', k });
    mark(g, 'p_reticle', p.x, p.surfaceY - 30, 1.1, 0.6);
    haBeat(g, { beat: 'flareAt', p });
    g.clock.after(1100, () => {
      if (!titan || titan !== tt || p.dead || !g.inWave()) return;
      burning.add(p);
      const b: Burn = { p };
      const burn = g.clock.timer({
        delay: 4000,
        loop: true,
        callback: () => {
          if (p.dead || !g.inWave()) return done();
          haBeat(g, { beat: 'burnTick', p });
          g.combat.hitPizza(p, 1, 'BURNING!', '#ffb040');
        },
      });
      haBeat(g, { beat: 'ablaze', b });
      let prop: Prop | null = null;
      const done = () => {
        burn.remove();
        haBeat(g, { beat: 'flamesOff', b });
        burning.delete(p);
        prop?.destroy();
      };
      prop = hitProp(g, {
        key: 'p9_flare',
        x: p.x,
        y: p.surfaceY - 40,
        scale: 0.8,
        hits: h.hits(3),
        r: 120,
        badgeDy: -90,
        label: 'FLAMES OUT!',
        clearSfx: 'sfx_hades_douse',
        follow: () => (p.dead ? null : { x: p.x, y: p.surfaceY - 40 }),
        onClear: () => {
          prop = null;
          done();
        },
      });
      tt.bin.add(done);
    });
  };

  // Hades: a shadow pools under a pizza, grabs a slice and drags it back to him. Smack it to make it let go.
  const shadow = (f: Foot, g: G) => {
    const h = heat(g);
    const p = rnd(g.alivePizzas().filter((q) => q.slices > 0));
    if (!p) return;
    shadowsOut++;
    const from = { x: p.x, y: p.surfaceY - 60 };
    const s: Shadow = { p, from, at: { x: from.x, y: from.y } };
    haBeat(g, { beat: 'shadow', s });
    const tell = h.windup(1.5);
    const drag = h.windup(2.8);
    let t = 0;
    let holding = false;
    let ended = false;
    const pos = () => {
      if (t < tell) return { x: from.x, y: from.y + 40 * (1 - Math.min(1, t / 0.4)) };
      const k = clamp((t - tell) / drag, 0, 1);
      const e = Math.pow(k, 1.3);
      return { x: from.x + (f.x - from.x) * e, y: from.y + (f.cy - from.y) * e - Math.sin(k * Math.PI) * 90 };
    };
    const end = () => {
      if (ended) return;
      ended = true;
      shadowsOut = Math.max(0, shadowsOut - 1);
      ev.remove();
      haBeat(g, { beat: 'shadowEnd', s });
    };
    const forget = bin.add(() => {
      end();
      hand.destroy();
    });
    const hand = hitProp(g, {
      key: 'p9_shadowhand',
      x: from.x,
      y: from.y,
      scale: 0.8,
      hits: h.hits(2),
      r: 105,
      badgeDy: -100,
      label: 'LET GO!',
      follow: () => (ended ? null : pos()),
      onClear: () => {
        // it drops what it was carrying, which flies home
        if (holding && !p.dead) {
          p.heal(1);
          haBeat(g, { beat: 'sliceBack', p });
        }
        forget();
      },
    });
    const ev = g.clock.timer({
      delay: 16,
      loop: true,
      callback: () => {
        t += 0.016;
        if (!holding && t >= tell) {
          if (p.dead || !g.inWave()) {
            forget();
            return;
          }
          holding = true;
          haBeat(g, { beat: 'grab' });
          g.combat.hitPizza(p, 1, 'SNATCHED BY A SHADOW!', '#b8a8ff');
          haBeat(g, { beat: 'sliceUp', s });
        }
        if (holding) {
          const at = pos();
          s.at.x = at.x;
          s.at.y = at.y;
          haBeat(g, { beat: 'sliceAt', s });
        }
        if (t >= tell + drag) {
          // it made it back: Hades feeds on the slice
          if (f.alive && g.inWave()) {
            f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.02);
            haBeat(g, { beat: 'feeds', f });
          }
          forget();
        }
      },
    });
  };

  return brain;
};

export const ACT9: Record<string, () => Brain<G>> = { minotaur, medusa, cerberus, hades };
