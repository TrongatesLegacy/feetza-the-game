// Kronos the Titan King (mini-boss, wave 88, Tartarus; met with the Kratos peel: src/game/nemesis.ts), in the core.
// His foot is src/content/feet/kratos.ts (art src/content/style/acts-f-3.ts, live
// art src/content/styleLive/acts-f.ts with his chains to the sky, src/game/skyChains.ts); this fight's own art is
// src/content/art/titanFight.ts. Zeus's fight and the rest of the Tartarus set are in src/core/bosses/zeus.ts. His
// arena, the Titans' Prison (src/content/art/scene-titanking.ts), answers his moves through his beats ('glass',
// 'devour', 'pullOn' / 'crumbleStop', 'shieldRoar'). The fight is a brain with the `Game` as its arena; each moment it
// names is a beat (`TitanBeat` below) whose choreography is src/game/view/bosses/titanking.ts. His head's DEVOUR is
// ./titanDevour.ts.
//
// Three phases on every heat (numbers are Regular; Mild is gentler, Hot and up harsher):
// - TIME EATER: every 11 s (14 once he's devouring) the great hourglass flips. Smash it (4 smacks) in 6 s, or he eats
//   the time: your peel slows for 4 s, every foot hurries ×1.35 and he heals 3% (not on Mild). Smashed, he's
//   stunned 1.8 s and takes 4% of his health. It keeps coming in phase 2 and in his shield (phase 3, part B).
// - DEVOUR (phase 2): every 13 s his one enormous stone Titan HEAD rises out of the lava pit behind a pizza (he claims
//   its lane and holds himself over at the far side), opens its mouth at the table's back edge and inhales: the pizza
//   slides back along the table into its mouth (./titanDevour.ts). Whack the head 6 times (Mild 4, Extra Hot and up 8)
//   in the 6.5 s (heat-scaled) from its first breath to the gulp and it chokes: the pizza springs back, he's stunned
//   2 s and takes 5% of his health (not through his forcefield). Too slow and it gulps half the pizza's slices (never
//   the last on Mild) and spits the rest back.
// - TITAN UNCHAINED (phase 3), part A, THE CHAIN PULL: the moment it starts no other feet come and those on the
//   table flee. He plants himself in the middle of the table and hauls on two of his sky chains for 30 s (Mild 40,
//   Hot 27, Extra Hot and up 24), no other moves, while Tartarus crumbles round him: the walls shake and crack, dust
//   falls, and every 3.5 s (heat-scaled) a rock breaks off the roof over a random pizza (its shadow grows on the
//   pizza ~2 s before it lands; 3 smacks break it in the air; landing it takes a slice, 2 from Extra Hot, never the
//   last on Mild). Each chain has a red-hot weak link in its middle: 25 smacks (Mild 16, Hot 28, Extra Hot and up 32)
//   snap it. He can't be hurt meanwhile. Both still whole when time runs out: he rips a chain out of the wall and
//   drags it along the table, crushing every pizza (the run ends the normal way, unless a perk brings pizzas back;
//   then the pull starts over with the links as damaged as they were).
// - Part B, THE SHIELD: both chains broken, he roars and raises a forcefield. He sits in the middle, untouchable;
//   only Skeleton Hoplites come; TIME EATER and DEVOUR come back. Every ~9 s a broken chain swings down beside him,
//   left and right in turn, a forged blade on its end. Smack the blade 5 times (Mild 4, Extra Hot and up 6) in the
//   4 s it hangs there and it's driven through the shield: 6% of his health, and the shield is down for 6 s (hit him
//   normally), then it comes back. Until he dies.
//
// Gameplay randomness is rng.play (through the kit's `rnd`), in the order it always drew; cosmetic randomness is the
// view's. Where a picture still decides a gameplay number (the pull chains are laid where his sky chains hang, with a
// cosmetic shake), the view hands it over on the beat, as it always did (core-split debt). A rock's place, its
// jitter and its breaking loose, is the core's.

import { H, W } from '../../config';
import { TF } from '../../content/art/titanFight';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import type { ClockTween } from '../clock';
import { rng } from '../rng';
import { Bin } from './act2b';
import type { FightGame } from './beats';
import { type Brain, Every } from './brain';
import { type PropState, bossMove, heat, hitProp, rnd } from './kit';
import { SAFE_TOP, enterArena, entrance, hitSoft, leaveArena, once } from './nzkit';
import { HEAD_HALF, HEAD_X, type Devour, startDevour } from './titanDevour';

type G = FightGame;
type Foot = FootState;
type Pizza = PizzaState;
export type Pt = [number, number];

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Where he plants himself for TITAN UNCHAINED (his sole). */
export const SEAT: Pt = [W / 2, 800];
/** The chains he hauls on are hauled out sideways to the walls, off the sides of the screen. */
export const PULL_ANCHOR = (s: number): Pt => [W / 2 + s * (W / 2 + 260), 320];
/** Each chain's weak link sits where the chain crosses this x (its middle on screen). */
export const WEAK_X = (s: number) => W / 2 + s * (W / 2 - 420);
/** The broken chains swing from here (above the screen) and hang with their blades beside him. */
const SWING_ANCHOR = (s: number): Pt => [W / 2 + s * 630, -420];
export const SWING_LEN = 1000;
/** The blade's length past the chain's end (its hilt is 14 units down its art). */
export const BLADE_LEN = (TF.blade.h - 14) * TF.blade.px;
/** His forcefield's radius and how far above his middle it's centred: sized to his foot (255 and 60 at scale 1.5). */
export const domeR = (f: Foot) => 255 * (f.type.scale / 1.5);
export const domeDy = (f: Foot) => 60 * (f.type.scale / 1.5);
/** Where he holds himself (phase 2) while his head is up: over at the far side of the table. */
const HELD_X = 430;
/** …and how low (his hover point: his sole sits just above the table's back edge). */
const HELD_Y = 690;

// ——— per-heat numbers (index: Mild, Regular, Hot, Extra Hot, Inferno) ———
const PULL_SEC = [40, 30, 27, 24, 24];
const WEAK_HP = [16, 25, 28, 32, 32];
export const HEAD_HITS = [4, 6, 6, 8, 8];
const BLADE_HITS = [4, 5, 5, 6, 6];
const BLADE_WINDOW = [5, 4, 4, 3.6, 3.4];
const SWING_EVERY = [11, 9, 8.5, 8, 7.5];
/** Seconds to pierce his raised shield before he slams the table (Mild … Inferno): about three blades' worth. */
export const SHIELD_WINDOW = [40, 32, 30, 28, 26];
/** A blade missed (it swung away untouched): the next one comes this soon. */
const MISS_NEXT = 2.5;
const HOPLITES = [2, 3, 3, 4, 4];

/** The Regular-normalised heat scaling: heat()'s tables put Regular at ×1.2 on cooldowns and wind-ups, so the
 * spec's Regular numbers go through these. */
const cool = (g: G, sec: number) => heat(g).cooldown(sec) / 1.2;
const wind = (g: G, sec: number) => heat(g).windup(sec) / 1.2;

// ——— a chain's curve (the pull chains are laid by the view, where his sky chains hang: the curve is handed over) ———

/** Points along a curve, with their arc lengths. */
export interface Curve {
  pts: Pt[];
  cum: number[];
}

/** Points along a quadratic curve from p0 through control c to p1, laid out by arc length. */
export function curve(p0: Pt, c: Pt, p1: Pt, n = 24): Curve {
  const pts: Pt[] = [];
  const cum: number[] = [0];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    pts.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]]);
    if (i) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  return { pts, cum };
}

/** A curve's length. */
export const curveLength = (cv: Curve) => cv.cum[cv.cum.length - 1];

/** A point at arc length s along a laid curve, and the direction there. */
export function along(cv: Curve, s: number): { x: number; y: number; ang: number } {
  const { pts, cum } = cv;
  let i = 1;
  while (i < pts.length - 1 && cum[i] < s) i++;
  const a = pts[i - 1];
  const b = pts[i];
  const l = cum[i] - cum[i - 1] || 1;
  const t = clamp((s - cum[i - 1]) / l, 0, 1);
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}

/** Distance from a point to a laid curve. */
export function curveDist(cv: Curve, x: number, y: number): number {
  let d = Infinity;
  const { pts } = cv;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const l2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
    const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l2, 0, 1);
    d = Math.min(d, Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t));
  }
  return d;
}

// ——— the fight's state (what the view draws) ———

export type PartA = {
  part: 'A';
  /** Seconds left on the pull, and the full pull. */
  left: number;
  total: number;
  rockT: number;
  heaveT: number;
  heaveSide: number;
  failing: boolean;
};
export type PartB = { part: 'B'; shield: boolean; downT: number; swingT: number; nextSide: number; hopT: number; win: number };
export type P3 = { part: 'enter' } | PartA | PartB;

/** One of the two chains he hauls on (part A). */
export interface Pull {
  s: number;
  /** Where it's hauled to (it slides out to the wall as the pull begins). */
  anchor: Pt;
  hp: number;
  max: number;
  broken: boolean;
  /** Where the weak link is now: the view lays the chain each step and hands it over (`wx`, `wy`, `cv`). */
  wx: number;
  wy: number;
  cv: Curve;
  shake: number;
}

/** The great hourglass (TIME EATER). */
export interface Glass {
  x: number;
  y: number;
  t0: number;
  sec: number;
  done: boolean;
  prop: PropState | null;
}

/** A rock breaking off the roof (part A): its pizza, where it falls from and to, and where it is. */
export interface Rock<P = PizzaState> {
  p: P;
  /** Its x: the pizza's, jittered by the view (a cosmetic draw, as it always was: the 'rockAim' beat). */
  x: number;
  ty: number;
  top: number;
  warn: number;
  fall: number;
  at: { x: number; y: number };
  left: number;
  live: boolean;
}

/** The chain ripped out of the wall (the pull ran out): its chain, and its torn end. */
export interface Rip {
  p: Pull;
  /** Where its torn end is (a chunk of the wall on it). */
  e: { x: number; y: number };
  /** The table's line it drags along. */
  y0: number;
}

/** A broken chain swung down beside him (part B), its blade on its end. */
export interface Swing {
  s: number;
  anc: Pt;
  /** Its angle from straight down (+ swings towards +x), and how far the blows have pushed it in. */
  st: { th: number; push: number };
  /** Where it comes in from (and swings back out to). */
  out: number;
  phase: 'in' | 'hold' | 'pierce' | 'out' | 'done';
  holdT: number;
  left: number;
  /** The window it hangs there for, from when (game seconds). */
  win: number;
  t0: number;
}

/** Where a swinging chain's end is at angle th. */
export const swingPos = (w: Swing, th: number): Pt => [w.anc[0] + Math.sin(th) * SWING_LEN, w.anc[1] + Math.cos(th) * SWING_LEN];
/** The blade's tip and middle. */
export function swingTip(w: Swing): Pt {
  const [x, y] = swingPos(w, w.st.th);
  return [x + Math.sin(w.st.th) * BLADE_LEN, y + Math.cos(w.st.th) * BLADE_LEN];
}
export function swingMid(w: Swing): Pt {
  const [x, y] = swingPos(w, w.st.th);
  return [x + Math.sin(w.st.th) * BLADE_LEN * 0.5, y + Math.cos(w.st.th) * BLADE_LEN * 0.5];
}

/** His forcefield (part B), while it stands. */
export interface Dome {
  up: boolean;
}

/** The shield's green window ring (it's down): from when. */
export interface DownRing {
  t0: number;
}

/** What the view reads of the fight as it draws it. */
export interface Titan {
  p3: P3 | null;
  pulls: Pull[];
  dome: Dome | null;
  /** The fight's art is built (the view builds it a texture a step, and says so). */
  artReady: boolean;
}

export type TitanBeat<F = FootState, P = PizzaState> =
  /** The fight's art: the view builds the next texture (and sets `tk.artReady` once it's all there). */
  | { beat: 'art'; tk: Titan }
  /** He has landed (sand and stone fly), and the Hoplites' live art is warmed. */
  | { beat: 'landedDust'; f: F }
  | { beat: 'warm' }
  /** TIME EATER: the hourglass flips (the arena's dial glints), it's up (it turns over, ticks, its sand ring drains),
   *  it's gone (its ticks and ring), smashed, or its sand ran out. */
  | { beat: 'glass'; gl: Glass }
  | { beat: 'glassUp'; gl: Glass }
  | { beat: 'glassEnd'; gl: Glass }
  | { beat: 'glassSmashed'; gl: Glass }
  | { beat: 'timeEaten'; gl: Glass }
  /** Behind his forcefield a blow only stuns him. */
  | { beat: 'shieldHolds'; f: F }
  /** His words: smashed hourglass, choked head, a roar. */
  | { beat: 'myTime'; f: F }
  | { beat: 'ptoo'; f: F }
  | { beat: 'roar' }
  /** DEVOUR: the head rises at x (the arena's lava surges there), and a foot in its lane is gone in a puff. */
  | { beat: 'devour'; x: number }
  | { beat: 'fled'; o: F }
  /** TITAN UNCHAINED: the fight's art all at once, the feet flee, he strides to his seat and calls out; each pull
   *  chain (the view lays it where his sky chain hangs, and hands back where it starts: `p.anchor`); the chains are
   *  his (his sky chains hidden); and gone. */
  | { beat: 'unchaining'; tk: Titan }
  | { beat: 'theyFlee' }
  | { beat: 'unchained'; f: F }
  | { beat: 'chain'; f: F; p: Pull }
  | { beat: 'chainsUp'; f: F; tk: Titan }
  | { beat: 'chainsGone'; tk: Titan }
  /** The pull begins: the weak links light up with their counters; its countdown; the walls crumble (the arena's sand
   *  pours: 'pullOn'); each step's count and laying of the chains (the view hands back each weak link's place). */
  | { beat: 'pullBegin'; tk: Titan }
  | { beat: 'pullTimer'; tk: Titan; title: string }
  | { beat: 'pullTimerGone'; tk: Titan }
  | { beat: 'pullTick'; tk: Titan; left: number; total: number }
  | { beat: 'pullOn'; tk: Titan }
  | { beat: 'crumble'; tk: Titan }
  | { beat: 'crumbleStop'; tk: Titan; fade: boolean }
  | { beat: 'chainsTick'; f: F; tk: Titan; dt: number }
  | { beat: 'hurryUp' }
  | { beat: 'heave'; p: Pull }
  /** A weak link hit, and snapped (`all`: both are). A blow on the chain away from its link. */
  | { beat: 'weakHit'; p: Pull }
  | { beat: 'snapped'; f: F; p: Pull; all: boolean }
  | { beat: 'clank'; p: Pull; say: boolean }
  /** A rock: aimed (the view jitters its x), cracking loose, falling (where it is, each step), hit (`held`: the blow
   *  holds it up a moment), over (`drop`: its picture goes with it), smashed, landed, or cleared away with the fight. */
  | { beat: 'rockAim'; r: Rock<P> }
  | { beat: 'rock'; r: Rock<P> }
  | { beat: 'rockFall'; r: Rock<P> }
  | { beat: 'rockAt'; r: Rock<P> }
  | { beat: 'rockHit'; r: Rock<P>; held: boolean }
  | { beat: 'rockEnd'; r: Rock<P>; drop: boolean }
  | { beat: 'rockSmashed'; r: Rock<P> }
  | { beat: 'rockLanded'; r: Rock<P>; tk: Titan }
  | { beat: 'rockGone'; r: Rock<P> }
  /** The pull ran out: he rips a chain out of the wall (its torn end whips down), drags it across the table (each
   *  step; a pizza crushed), and it's over; a perk brought pizzas back: AGAIN. */
  | { beat: 'rip'; f: F; rp: Rip; tk: Titan }
  | { beat: 'ripDrag'; rp: Rip }
  | { beat: 'ripAt'; rp: Rip; spark: boolean }
  | { beat: 'crushed'; p: P }
  | { beat: 'ripEnd'; rp: Rip }
  | { beat: 'again'; rp: Rip; tk: Titan }
  /** Part B: he roars (the arena's lake flares), shakes off the last chain, raises his shield (its countdown), drops
   *  it (pierced), its green window ring, the banner; it's gone. */
  | { beat: 'shieldRoar' }
  | { beat: 'unchainedRoar'; f: F }
  | { beat: 'shieldTimer'; tk: Titan }
  | { beat: 'shieldTimerGone'; tk: Titan }
  | { beat: 'shieldTick'; tk: Titan; left: number; total: number }
  | { beat: 'shieldUp'; f: F; d: Dome; made: boolean }
  | { beat: 'shieldBanner'; f: F; tk: Titan; info: string }
  | { beat: 'domeGone'; d: Dome }
  | { beat: 'shieldDown'; f: F; tk: Titan; d: Dome; at: Pt; ring: DownRing }
  | { beat: 'downRingGone'; ring: DownRing }
  | { beat: 'backSpartan'; f: F }
  /** The shield's window ran out: he slams the table (each pizza's blast as it's hit). */
  | { beat: 'slam'; f: F }
  | { beat: 'slamHit'; p: P }
  /** A chain blade: swinging in, where it is (each step), hanging (its counter and ring), hit, too slow, driven in,
   *  pierced, swinging out, gone. */
  | { beat: 'swing'; f: F; w: Swing }
  | { beat: 'swingAt'; w: Swing }
  | { beat: 'swingHold'; w: Swing }
  | { beat: 'bladeHit'; w: Swing }
  | { beat: 'tooSlow'; w: Swing }
  | { beat: 'pierceStart'; w: Swing }
  | { beat: 'pierced'; f: F; at: Pt }
  | { beat: 'swingOut'; w: Swing }
  | { beat: 'swingGone'; w: Swing }
  /** A smack he blocks (`msg`: a quip's due; `dome`: on his forcefield), or one while his head's up. */
  | { beat: 'blocked'; f: F; msg: string | null; d: Dome | null }
  | { beat: 'hitTheHead'; f: F }
  /** Now and then a boast (the view picks the words and when the next is due: `next`, as it always did). */
  | { beat: 'taunt'; f: F; next: number }
  /** He goes down: his chains drop away with him (and his sky chains ease), he crumbles. */
  | { beat: 'dying'; tk: Titan }
  | { beat: 'skyEased'; f: F; tk: Titan }
  | { beat: 'died'; f: F };

const tell = (g: G, e: TitanBeat) => g.look.boss('titanking', e);

export const PULL_INFO = 'He hauls on two chains and Tartarus crumbles · Smash the glowing link on each chain before time runs out, and break the falling rocks';
export const SHIELD_INFO = 'Shielded, he swings his broken chains in · Smack a chain’s blade until it pierces the shield, then hit him hard';

/** A head's DEVOUR in his fight: its timeline, and its pizza. */
interface Head {
  dev: Devour;
  p: Pizza;
  /** Break it off (the head sinks, the pizza goes back). */
  end: () => void;
}

export type TitanBrain = Brain<G> & { dev: Record<string, (f: Foot, g: G, n?: number) => void> };

const titanking = (): TitanBrain => {
  const bin = new Bin();
  const start = once();
  const hourT = new Every(11, 3.5);
  const devourT = new Every(13, 3);
  let glass: { prop: { destroy(): void }; x: number; end: () => void } | null = null;
  let bite: Head | null = null;
  let quipT = 9;
  let landed = false;
  /** Our own damage (a spat-out pizza, a pierce): let it through the shield and his invulnerability. */
  let letThrough = false;
  const tk: Titan = { p3: null, pulls: [], dome: null, artReady: false };
  const pulls = tk.pulls;
  let wantP3 = false;
  let spawnsHeld = false;
  let hopT = 3;
  let swing: { end: (quiet?: boolean) => void } | null = null;
  /** The walls are crumbling (part A), and the pull's countdown and the shield's are up. */
  let crumbling = false;
  let shieldUi = false;
  let blockQuipAt = 0;

  const hurt = (f: Foot, g: G, frac: number) => {
    if (!f.alive) return;
    const was = f.shielded;
    letThrough = true;
    f.shielded = false;
    g.combat.damageFoot(f, f.maxHp * frac);
    letThrough = false;
    if (f.alive && Number(f.brain.transformT ?? 0) <= 0) f.shielded = was;
  };
  /** His forcefield is up (the shield part of TITAN UNCHAINED): only a pierced shield lets damage through. */
  const domeUp = () => tk.p3?.part === 'B' && tk.p3.shield;

  // ——— TIME EATER ———
  const flipGlass = (f: Foot, g: G) => {
    const h = heat(g);
    const sec = h.windup(6);
    // beside him, on the side with room (in the middle of the table, either side)
    const side = f.x < W / 2 - 40 ? 1 : f.x > W / 2 + 40 ? -1 : rng.play() < 0.5 ? -1 : 1;
    const x = clamp(f.x + side * 420, 240, W - 240);
    const y = SAFE_TOP + 190;
    const gl: Glass = { x, y, t0: 0, sec, done: false, prop: null };
    // (the arena's great dial glints: its moons light up gold)
    tell(g, { beat: 'glass', gl });
    gl.t0 = g.clock.now;
    const prop = hitProp(g, {
      key: 'p_nz_hourglass',
      x,
      y,
      scale: 0.72,
      hits: h.hits(4),
      // (the whole timer ring, radius 140, counts)
      r: 160,
      sec,
      badgeDy: -140,
      label: 'TIME SHATTERED!',
      hitSfx: 'sfx_titanking_jawhit',
      clearSfx: 'sfx_titanking_shatter',
      onClear: () => {
        finish();
        tell(g, { beat: 'glassSmashed', gl });
        if (!f.alive) return;
        f.stun(h.stun(1.8));
        // (behind his forcefield he's only stunned: no damage gets through the dome)
        if (domeUp()) tell(g, { beat: 'shieldHolds', f });
        else hurt(f, g, 0.04);
        tell(g, { beat: 'myTime', f });
      },
      onFail: () => {
        finish();
        if (!g.inWave() || !f.alive) return;
        const s = h.stun(4);
        g.peel.slow(s);
        g.hurry(1.35, s);
        tell(g, { beat: 'timeEaten', gl });
        if (h.rank > 0) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.03);
      },
    });
    gl.prop = prop.p;
    // it flips over as it arrives, then ticks; a ring of sand counts the time down
    tell(g, { beat: 'glassUp', gl });
    const forget = bin.add(() => {
      gl.done = true;
      tell(g, { beat: 'glassEnd', gl });
      prop.destroy();
      glass = null;
    });
    const finish = () => {
      gl.done = true;
      tell(g, { beat: 'glassEnd', gl });
      forget();
      glass = null;
    };
    glass = { prop, x, end: forget };
  };

  // ——— DEVOUR: his Titan head rises out of the lava behind a pizza and inhales it (./titanDevour.ts) ———
  /** `pullSec` (dev only: the trailer) sets the pull's length, from the first breath to the gulp, in place of the heat's. */
  const startBite = (f: Foot, g: G, pullSec?: number) => {
    const h = heat(g);
    const ps = g.alivePizzas();
    // not under the hourglass; in his shield, not in the middle (he sits there)
    // (the head is ~1200 px wide: keep it clear of an hourglass that's already up)
    let pool = ps.filter((q) => !glass || Math.abs(HEAD_X(q.x) - glass.x) > HEAD_HALF + 120);
    if (tk.p3) pool = pool.filter((q) => Math.abs(q.x - SEAT[0]) > 280);
    const p = rnd(pool.length ? pool : ps);
    if (!p) return;
    // (the arena's lava surges and boils where the head comes up)
    tell(g, { beat: 'devour', x: HEAD_X(p.x) });
    // he claims its lane (not the last pizza's: other feet must still be able to reach it)
    const claim = ps.length > 1;
    if (claim) g.lanes.lockLane(p, true);
    // his head owns that lane: any foot already in it is gone in a puff (and none are sent there while it's up)
    for (const o of g.feet)
      if (o !== f && o.alive && !o.isBossLike && (o.target === p || Math.abs((o.laneX ?? o.x) - p.x) < 170)) {
        tell(g, { beat: 'fled', o });
        o.die();
      }
    // in phase 2 he holds back at the top of the far side while his head does the eating
    const held = !tk.p3;
    const prevLane = f.laneX;
    const prevHover = f.hoverY;
    if (held) {
      f.pinned = true;
      f.laneX = p.x > W / 2 ? HELD_X : W - HELD_X;
      // (held low enough that the whole of his big foot shows, shackle and all, under the HUD)
      f.hoverY = HELD_Y;
    }
    let unlist = () => {};
    const b: Head = {
      p,
      end: () => b.dev.abort(),
      dev: startDevour(g, {
        p,
        boss: f,
        hits: HEAD_HITS[h.rank],
        sec: pullSec ?? wind(g, 6.5),
        take: () => (h.rank === 0 ? Math.min(Math.ceil(p.slices / 2) + h.slices(0), p.slices - 1) : Math.ceil(p.slices / 2) + h.slices(0)),
        onChoked: () => {
          if (!f.alive) return;
          f.stun(h.stun(2));
          // (behind his forcefield he's only stunned: no damage gets through the dome)
          if (domeUp()) tell(g, { beat: 'shieldHolds', f });
          else hurt(f, g, 0.05);
          tell(g, { beat: 'ptoo', f });
        },
        onGulp: (n) => hitSoft(g, p, n, 'DEVOURED!', '#ff8a6a'),
        onDone: () => {
          unlist();
          if (bite === b) bite = null;
          if (claim) g.lanes.lockLane(p, false);
          if (held && f.alive) {
            f.pinned = false;
            f.laneX = prevLane;
            f.hoverY = prevHover;
          }
        },
      }),
    };
    bite = b;
    unlist = bin.add(() => b.end());
  };

  // ——— TITAN UNCHAINED, part A: the chain pull ———
  const enterP3 = (f: Foot, g: G) => {
    tk.p3 = { part: 'enter' };
    tell(g, { beat: 'unchaining', tk });
    bite?.end();
    glass?.end();
    f.target = null;
    f.pinned = false;
    f.puppet = true;
    f.brain.wasShielded = true;
    f.shielded = true;
    // every other foot flees the Titan; none come while he's unchained
    let fled = 0;
    for (const o of g.feet)
      if (o !== f && o.alive && !o.isBossLike) {
        tell(g, { beat: 'fled', o });
        o.die();
        fled++;
      }
    if (fled) tell(g, { beat: 'theyFlee' });
    // he strides to the middle of the table and plants himself
    g.clock.killTweensOf(f);
    g.clock.tween({ targets: f, x: SEAT[0], y: SEAT[1], duration: 1300, ease: 'Sine.InOut' });
    tell(g, { beat: 'unchained', f });
    // his two front sky chains: the fight draws them from here on (his live art's are hidden)
    for (const s of [-1, 1]) {
      const hp = WEAK_HP[heat(g).rank];
      // (they start where his sky chains hang, straight up out of the screen: the view says where that is)
      const pull: Pull = { s, anchor: [0, 0], hp, max: hp, broken: false, wx: 0, wy: 0, cv: { pts: [[0, 0], [0, 0]], cum: [0, 0] }, shake: 0 };
      tell(g, { beat: 'chain', f, p: pull });
      pulls.push(pull);
      // …and they're hauled out to the sides
      const to = PULL_ANCHOR(s);
      const st = { x: pull.anchor[0], y: pull.anchor[1] };
      g.clock.tween({ targets: st, x: to[0], y: to[1], duration: 1300, ease: 'Quad.InOut', onUpdate: () => ((pull.anchor[0] = st.x), (pull.anchor[1] = st.y)) });
    }
    tell(g, { beat: 'chainsUp', f, tk });
    bin.add(() => {
      tell(g, { beat: 'chainsGone', tk });
      pulls.length = 0;
    });
    g.clock.after(1400, () => f.alive && tk.p3?.part === 'enter' && beginPull(f, g));
  };

  const beginPull = (f: Foot, g: G) => {
    const h = heat(g);
    const total = PULL_SEC[h.rank];
    tk.p3 = { part: 'A', left: total, total, rockT: 2, heaveT: 0.4, heaveSide: -1, failing: false };
    bossMove(g, f, 'THE CHAIN PULL', PULL_INFO);
    // the weak links light up, with their counters
    tell(g, { beat: 'pullBegin', tk });
    startCrumble(g);
    pullTimer(g, 'BREAK THE CHAINS');
    bin.add(() => tell(g, { beat: 'pullTimerGone', tk }));
    if (!pullsHit) wirePulls(f, g);
  };

  /** The pull's countdown (a stone tablet under the boss bar). */
  const pullTimer = (g: G, title: string) => tell(g, { beat: 'pullTimer', tk, title });

  /** The smacks on the chains: the weak link counts down, anywhere else on the chain just clanks. */
  let pullsHit = false;
  const wirePulls = (f: Foot, g: G) => {
    pullsHit = true;
    for (const p of pulls) {
      g.addClickable({
        get x() {
          return p.wx;
        },
        get y() {
          return p.wy;
        },
        r: 105,
        priority: 2,
        alive: () => !p.broken && tk.p3?.part === 'A' && !tk.p3.failing,
        hit: () => hitWeak(f, g, p),
      });
      let clankAt = 0;
      g.addClickable({
        get x() {
          return along(p.cv, 0.5 * curveLength(p.cv)).x;
        },
        get y() {
          return along(p.cv, 0.5 * curveLength(p.cv)).y;
        },
        r: 0,
        priority: 1,
        contains: (x, y) => curveDist(p.cv, x, y) < 44,
        alive: () => !p.broken && tk.p3?.part === 'A' && !tk.p3.failing,
        hit: () => {
          p.shake = Math.max(p.shake, 0.4);
          const say = g.clock.now - clankAt > 1.2;
          if (say) clankAt = g.clock.now;
          tell(g, { beat: 'clank', p, say });
        },
      });
    }
  };

  const hitWeak = (f: Foot, g: G, p: Pull) => {
    if (p.broken || tk.p3?.part !== 'A' || tk.p3.failing) return;
    p.hp--;
    p.shake = 1;
    tell(g, { beat: 'weakHit', p });
    if (p.hp > 0) return;
    breakChain(f, g, p);
  };

  const breakChain = (f: Foot, g: G, p: Pull) => {
    p.broken = true;
    const all = pulls.every((q) => q.broken);
    // the far end whips away into the wall; the near end swings down and dangles from his shackle
    tell(g, { beat: 'snapped', f, p, all });
    // he lurches as it gives
    g.clock.killTweensOf(f);
    g.clock.tween({ targets: f, x: SEAT[0] - p.s * 46, duration: 160, yoyo: true, ease: 'Quad.Out', onComplete: () => (f.x = SEAT[0]) });
    if (all) g.clock.after(700, () => f.alive && beginShield(f, g));
  };

  // ——— the walls crumble ———
  const startCrumble = (g: G) => {
    if (crumbling) return;
    crumbling = true;
    // (the arena's sand pours thick and stones rain out of the dark while he hauls)
    tell(g, { beat: 'pullOn', tk });
    tell(g, { beat: 'crumble', tk });
    bin.add(() => stopCrumble(g, false));
  };
  const stopCrumble = (g: G, fade: boolean) => {
    if (!crumbling) return;
    crumbling = false;
    tell(g, { beat: 'crumbleStop', tk, fade });
  };

  // ——— the rocks ———
  const dropRock = (g: G) => {
    const p = rnd(g.alivePizzas());
    if (!p) return;
    const h = heat(g);
    // (it comes down a little either side of the pizza's middle)
    const r: Rock = { p, x: p.x + (rng.play() * 2 - 1) * 40, ty: p.surfaceY - 46, top: 0, warn: 0.7, fall: 2.1 * wind(g, 1), at: { x: 0, y: 0 }, left: 0, live: true };
    tell(g, { beat: 'rockAim', r });
    const x = r.x;
    // it cracks loose out of the roof's dark just under the HUD band, a hot rim round it
    r.top = x > 440 && x < 1480 ? 300 : 210;
    // (where it is: state the smack reads; the picture follows it)
    r.at = { x, y: r.top - 90 };
    // its shadow on the pizza grows and darkens as it comes; it breaks loose (wobbling down out of the roof, on the game
    // clock: where the smack finds it)
    tell(g, { beat: 'rock', r });
    g.clock.tween({ targets: r.at, y: r.top, duration: r.warn * 1000, ease: 'Back.Out', onUpdate: () => tell(g, { beat: 'rockAt', r }) });
    // 2 hits (1 on Mild, 3 from Extra Hot); each one holds it in the air a moment
    r.left = h.rank === 0 ? 1 : h.rank >= 3 ? 3 : 2;
    let fallTw: ClockTween | null = null;
    const end = (drop: boolean) => {
      r.live = false;
      g.clock.killTweensOf(r.at);
      tell(g, { beat: 'rockEnd', r, drop });
      forget();
    };
    const forget = bin.add(() => {
      if (!r.live) return;
      r.live = false;
      tell(g, { beat: 'rockGone', r });
    });
    // then it drops
    g.clock.after(r.warn * 1000, () => {
      if (!r.live) return;
      tell(g, { beat: 'rockFall', r });
      fallTw = g.clock.tween({
        targets: r.at,
        y: r.ty,
        duration: r.fall * 1000,
        ease: 'Quad.In',
        onUpdate: () => tell(g, { beat: 'rockAt', r }),
        onComplete: () => {
          if (!r.live) return;
          end(true);
          if (!g.inWave()) return;
          tell(g, { beat: 'rockLanded', r, tk });
          if (p.dead) return;
          if (h.rank === 0) hitSoft(g, p, 1, 'CRUSHED!', '#ff8a6a');
          else g.combat.hitPizza(p, h.rank >= 3 ? 2 : 1, 'CRUSHED!', '#ff8a6a');
        },
      });
    });
    const at = r.at;
    g.addClickable({
      get x() {
        return at.x;
      },
      get y() {
        return at.y;
      },
      r: 0,
      priority: 2,
      label: 'falling rock',
      // a generous target: it's moving, and it's the point of the moment
      contains: (px, py) => Math.abs(px - at.x) < 150 && Math.abs(py - at.y) < 160,
      alive: () => r.live,
      hit: () => {
        if (!r.live) return;
        r.left--;
        // the blow holds it up for a moment (the fall tween owns its y, so pause it rather than nudge it)
        const held = r.left > 0 && !!fallTw?.isPlaying();
        tell(g, { beat: 'rockHit', r, held });
        if (r.left > 0) {
          if (held) {
            fallTw?.pause();
            g.clock.after(450, () => r.live && fallTw?.resume());
          }
          return;
        }
        end(false);
        tell(g, { beat: 'rockSmashed', r });
      },
    });
  };

  // ——— the pull runs out: he rips a chain out of the wall and drags it across the table ———
  const failPull = (f: Foot, g: G) => {
    const s3 = tk.p3;
    if (s3?.part !== 'A') return;
    s3.failing = true;
    tell(g, { beat: 'pullTimerGone', tk });
    const p = pulls.find((q) => !q.broken && q.s < 0) ?? pulls.find((q) => !q.broken);
    if (!p) return;
    g.dramatic(0.5);
    // the anchor tears out of the wall; the ripped end (a chunk of the wall still on it) whips down off the side, then
    // drags along the table, left to right
    const rp: Rip = { p, e: { x: p.anchor[0], y: p.anchor[1] }, y0: H - 70 };
    const e = rp.e;
    g.banner('TIME’S UP!', 'The Titan rips his chain from the wall', 'boss');
    tell(g, { beat: 'rip', f, rp, tk });
    const sx = p.s < 0 ? -200 : W + 200;
    const sx1 = p.s < 0 ? W + 260 : -260;
    const forget = bin.add(() => tell(g, { beat: 'ripEnd', rp }));
    g.clock.tween({
      targets: e,
      x: sx,
      y: rp.y0,
      duration: 700,
      delay: 500,
      ease: 'Quad.In',
      onComplete: () => {
        if (!g.inWave()) return;
        tell(g, { beat: 'ripDrag', rp });
        const hitDone = new Set<Pizza>();
        let sparkT = 0;
        let lastX = e.x;
        g.clock.tween({
          targets: e,
          x: sx1,
          duration: 2600,
          ease: 'Linear',
          onUpdate: () => {
            sparkT++;
            tell(g, { beat: 'ripAt', rp, spark: sparkT % 3 === 0 });
            // (everything between last frame's x and this one's: a hitch can't skip a pizza)
            const lo = Math.min(lastX, e.x) - 1;
            const hi = Math.max(lastX, e.x) + 1;
            lastX = e.x;
            for (const q of g.alivePizzas()) {
              if (hitDone.has(q) || q.x + q.radius * 0.6 < lo || q.x - q.radius * 0.6 > hi) continue;
              hitDone.add(q);
              tell(g, { beat: 'crushed', p: q });
              g.combat.hitPizza(q, q.slices, 'CRUSHED!', '#ff4a2a');
            }
          },
          onComplete: () => {
            forget();
            g.clock.after(2600, () => {
              // a perk brought pizzas back: he takes up the chain and pulls again
              const a3 = tk.p3;
              if (!f.alive || !g.inWave() || !g.alivePizzas().length || a3?.part !== 'A') return;
              tell(g, { beat: 'again', rp, tk });
              a3.failing = false;
              a3.left = a3.total;
              a3.rockT = 2.5;
              pullTimer(g, 'BREAK THE CHAINS');
            });
          },
        });
      },
    });
  };

  // ——— part B: the shield ———
  const beginShield = (f: Foot, g: G) => {
    if (tk.p3?.part !== 'A') return;
    tell(g, { beat: 'pullTimerGone', tk });
    stopCrumble(g, true);
    tk.p3 = { part: 'B', shield: false, downT: 0, swingT: 4, nextSide: rng.play() < 0.5 ? -1 : 1, hopT: 2.5, win: 0 };
    // the screen moment: he shakes, roars, the whole pit shakes with him (and the arena's lava flares)
    tell(g, { beat: 'shieldRoar' });
    g.dramatic(0.8);
    tell(g, { beat: 'unchainedRoar', f });
    const x0 = SEAT[0];
    g.clock.killTweensOf(f);
    g.clock.tween({ targets: f, x: { from: x0 - 14, to: x0 + 14 }, duration: 60, yoyo: true, repeat: 9, onComplete: () => (f.x = x0) });
    g.clock.after(1000, () => {
      if (!f.alive || tk.p3?.part !== 'B') return;
      // the dome forms first (the moment to see), then the banner says what to do about it
      raiseShield(f, g);
      bossMove(g, f, 'THE TITAN’S SHIELD', SHIELD_INFO);
      tell(g, { beat: 'shieldBanner', f, tk, info: SHIELD_INFO });
      g.clock.after(1100, () => f.alive && tk.p3?.part === 'B' && g.banner('UNCHAINED!', 'He raises his shield', 'phase', SHIELD_INFO));
      hourT.t = 6;
      devourT.t = 9;
    });
  };

  const raiseShield = (f: Foot, g: G) => {
    const s3 = tk.p3;
    if (s3?.part !== 'B') return;
    s3.shield = true;
    s3.win = SHIELD_WINDOW[heat(g).rank];
    tell(g, { beat: 'shieldTimerGone', tk });
    shieldUi = true;
    tell(g, { beat: 'shieldTimer', tk });
    bin.add(() => {
      tell(g, { beat: 'shieldTimerGone', tk });
      shieldUi = false;
    });
    f.shielded = true;
    f.brain.wasShielded = true;
    let made = false;
    if (!tk.dome) {
      made = true;
      const d: Dome = { up: false };
      tk.dome = d;
      bin.add(() => {
        tell(g, { beat: 'domeGone', d });
        tk.dome = null;
      });
    }
    const d = tk.dome;
    d.up = true;
    tell(g, { beat: 'shieldUp', f, d, made });
  };

  const dropShield = (f: Foot, g: G, at: Pt) => {
    const s3 = tk.p3;
    const d = tk.dome;
    if (s3?.part !== 'B' || !d) return;
    s3.shield = false;
    s3.downT = 6;
    f.shielded = false;
    f.brain.wasShielded = false;
    d.up = false;
    // it shatters out from where the blade went in; the window: a ring round him counts it down
    const ring: DownRing = { t0: g.clock.now };
    tell(g, { beat: 'shieldDown', f, tk, d, at, ring });
    const forget = bin.add(() => tell(g, { beat: 'downRingGone', ring }));
    g.clock.after(6000, forget);
  };

  /** A broken chain swings down beside him, a blade on its end. */
  const swingChain = (f: Foot, g: G, s: number) => {
    const h = heat(g);
    // the angle from straight down (+ swings towards +x); it comes in from off the side
    const OUT = -s * 1.45;
    const w: Swing = { s, anc: SWING_ANCHOR(s), st: { th: OUT, push: 0 }, out: OUT, phase: 'in', holdT: 0, left: BLADE_HITS[h.rank], win: 0, t0: 0 };
    const st = w.st;
    const ev = g.clock.timer({
      delay: 16,
      loop: true,
      callback: () => {
        if (w.phase === 'hold') {
          w.holdT += 0.016;
          // hanging there, swaying, nudged further in by each blow
          st.th = st.push + Math.sin(w.holdT * 2.6) * 0.05 * Math.exp(-w.holdT * 0.5) + Math.sin(w.holdT * 1.3) * 0.012;
        }
        tell(g, { beat: 'swingAt', w });
      },
    });
    tell(g, { beat: 'swing', f, w });
    g.clock.tween({
      targets: st,
      th: s * 0.1,
      duration: 900,
      ease: 'Sine.Out',
      onComplete: () => {
        if (w.phase !== 'in') return;
        w.phase = 'hold';
        w.holdT = 0;
        st.push = 0;
        w.win = BLADE_WINDOW[h.rank];
        w.t0 = g.clock.now;
        tell(g, { beat: 'swingHold', w });
        g.clock.after(w.win * 1000, () => {
          if (w.phase !== 'hold') return;
          tell(g, { beat: 'tooSlow', w });
          // missed: another comes round soon, so a miss doesn't cost the whole window
          if (tk.p3?.part === 'B') tk.p3.swingT = Math.min(tk.p3.swingT, MISS_NEXT);
          out();
        });
      },
    });
    const out = () => {
      if (w.phase === 'done') return;
      w.phase = 'out';
      tell(g, { beat: 'swingOut', w });
      g.clock.tween({ targets: st, th: OUT, duration: 800, ease: 'Sine.In', onComplete: () => finish() });
    };
    let finished = false;
    const finish = (quiet = false) => {
      if (finished) return;
      finished = true;
      w.phase = 'done';
      ev.remove();
      tell(g, { beat: 'swingGone', w });
      g.clock.killTweensOf(st);
      if (swing === me) swing = null;
      if (!quiet) unlist();
    };
    const unlist = bin.add(() => finish(true));
    const me = { end: (quiet?: boolean) => finish(quiet) };
    swing = me;
    g.addClickable({
      get x() {
        return swingMid(w)[0];
      },
      get y() {
        return swingMid(w)[1];
      },
      label: 'chain blade',
      // the whole timer ring and a margin round it (a swinging target: the ring is what you aim at)
      r: 150,
      priority: 3,
      alive: () => w.phase === 'hold',
      hit: () => {
        if (w.phase !== 'hold') return;
        w.left--;
        tell(g, { beat: 'bladeHit', w });
        // each blow drives it a little closer to the shield
        st.push += s * 0.035;
        if (w.left > 0) return;
        pierce();
      },
    });
    const pierce = () => {
      w.phase = 'pierce';
      tell(g, { beat: 'pierceStart', w });
      // it swings hard into the shield, point first
      const into = Math.asin(clamp((f.x - s * 150 - w.anc[0]) / (SWING_LEN + BLADE_LEN * 0.6), -0.9, 0.9));
      g.clock.tween({
        targets: st,
        th: into,
        duration: 200,
        ease: 'Quad.In',
        onComplete: () => {
          const at = swingTip(w);
          tell(g, { beat: 'pierced', f, at });
          g.dramatic(0.35);
          if (f.alive) {
            hurt(f, g, 0.06);
            dropShield(f, g, at);
          }
          // it's stuck for a moment, then wrenched back out
          g.clock.after(650, () => w.phase === 'pierce' && out());
        },
      });
    };
  };

  const brain: TitanBrain = {
    // dev hooks for scripted playtests (window.F, the boss lab, the trailer): force a move or a branch now
    dev: {
      /** n: the pull's length in seconds (the trailer's quicker pull); the heat's without it. */
      devour: (f, g, n) => !bite && startBite(f, g, n),
      glass: (f, g) => !glass && flipGlass(f, g),
      rock: (_f, g) => dropRock(g),
      /** Knock n hits off each weak link (all of them with no n). */
      weak: (f, g, n) => {
        for (const p of pulls) for (let i = 0, m = n ?? p.hp; i < m && !p.broken; i++) hitWeak(f, g, p);
      },
      timeUp: () => {
        if (tk.p3?.part === 'A') tk.p3.left = Math.min(tk.p3.left, 0.05);
      },
      swing: (f, g) => {
        if (tk.p3?.part === 'B' && !swing) swingChain(f, g, tk.p3.nextSide);
      },
    },
    names: ['TIME EATER', 'DEVOUR', 'TITAN UNCHAINED'],
    info: [
      'The great hourglass flips: if its sand runs out he eats the time, slowing your peel and hurrying every foot · Smash the hourglass',
      'His giant Titan head rises out of the lava and inhales a pizza · Whack the head before it inhales the pizza!',
      PULL_INFO,
    ],
    cards: [
      {
        what: 'The great hourglass flips over beside him',
        hit: 'Smash the hourglass before its sand runs out',
        miss: 'He eats the time: your peel slows and every foot hurries',
        show: [{ key: 'p_nz_hourglass', label: 'Hourglass', hits: (h) => h.hits(4) }],
      },
      {
        what: 'His giant Titan head rises out of the lava and inhales a pizza',
        hit: 'Whack the head until it chokes and lets the pizza go',
        miss: 'He gulps half of that pizza’s slices',
        show: [{ key: 'tk_bighead', label: 'Titan head', hits: (h) => HEAD_HITS[h.rank] }],
      },
      {
        what: 'He hauls on two chains and Tartarus crumbles',
        hit: 'Snap the red-hot link on each chain, and break falling rocks',
        miss: 'Time runs out: he drags a chain across every pizza',
        show: [
          { key: 'tk_weak0', label: 'Red-hot link', hits: (h) => WEAK_HP[h.rank] },
          { key: 'tk_rock0', label: 'Falling rock', hits: (h) => (h.rank === 0 ? 1 : h.rank >= 3 ? 3 : 2) },
          { key: 'tk_blade', label: 'Then: chain blade', hits: (h) => BLADE_HITS[h.rank] },
        ],
      },
    ],
    // three phases on every heat: the chain pull and his shield are the climax
    phases: () => 3,
    upkeep(f, dt, g) {
      start(() => {
        enterArena(g, 'titanking');
        entrance(g, f, {
          sfx: 'sfx_titanking_enter',
          quip: 'THE AGE OF TITANS RETURNS!',
          color: '#ffd27a',
          flash: [255, 200, 120],
          ring: 0xffd27a,
          delay: 400,
          ms: 900,
          onLanded: () => {
            landed = true;
            tell(g, { beat: 'landedDust', f });
          },
        });
      });
      // the fight's art, a texture a step (it's big)
      if (!tk.artReady) tell(g, { beat: 'art', tk });
      // his own fight: the wave's feet never come, only his Skeleton Hoplites (and none while his head is up)
      if (!spawnsHeld) {
        spawnsHeld = true;
        g.spawnsPaused = true;
        // build the Hoplites' live art now, in idle time, so the first one doesn't build on its spawn frame
        tell(g, { beat: 'warm' });
      }
      if (!tk.p3 && landed) {
        hopT -= dt;
        if (hopT <= 0) {
          hopT = cool(g, 4);
          const n = g.feet.filter((o) => o.alive && o.type.id === 'hoplite').length;
          // (never in a lane his body covers, not even over the last pizza: they'd hide behind him and pop out in
          // front as they dive; with no lane free they wait off screen, and still count towards the cap)
          if (!bite?.dev.pulling && n < HOPLITES[heat(g).rank]) g.waves.spawn('hoplite', rnd(g.alivePizzas().filter((q) => q !== bite?.p)) ?? null, undefined, { offBoss: true });
        }
      }
      if (wantP3 && landed && !tk.p3) enterP3(f, g);
      const s3 = tk.p3;
      if (!s3) return;
      // he holds his seat in the middle of the table
      f.puppet = true;
      if (s3.part === 'enter') return;
      if (s3.part === 'A') updatePull(f, dt, g, s3);
      else updateShield(f, dt, g, s3);
      updateChains(f, dt, g);
    },
    onPhase(f, ph, g) {
      // a new phase drops what he's holding (the transform beat would let go of him anyway)
      bite?.end();
      tell(g, { beat: 'roar' });
      if (ph === 2) devourT.t = 4;
      if (ph >= 3 && !wantP3) {
        wantP3 = true;
        g.spawnsPaused = true;
        glass?.end();
        void f;
      }
    },
    update(f, dt, g) {
      const h = heat(g);
      // the chain pull is all he does
      if (tk.p3 && tk.p3.part !== 'B') return;
      // (only while it's pulling: the head sinking away doesn't hold up his other moves)
      if (bite?.dev.pulling) return;
      hourT.every = h.cooldown(f.phase >= 2 ? 14 : 11);
      if (!glass && hourT.tick(dt)) {
        // (not over his head as it sinks away: it flips the moment the head is gone)
        if (bite) hourT.t = 0.5;
        else flipGlass(f, g);
      }
      if (f.phase >= 2) {
        devourT.every = h.cooldown(13);
        // (not while a broken chain hangs beside him: one thing to whack at a time there)
        if (!swing && !bite && devourT.tick(dt)) startBite(f, g);
      }
      quipT -= dt;
      if (quipT <= 0) {
        const e: TitanBeat = { beat: 'taunt', f, next: 11 };
        tell(g, e);
        quipT = e.next;
      }
    },
    onSmacked(f, g) {
      if (letThrough) return false;
      const t = g.clock.now;
      const s3 = tk.p3;
      // (in part B, before the shield first rises he's still untouchable)
      if (s3 && (s3.part !== 'B' || s3.shield || s3.downT <= 0)) {
        let msg: string | null = null;
        if (t - blockQuipAt > 1.4) {
          blockQuipAt = t;
          msg = s3.part === 'B' ? 'HIS SHIELD! PIERCE IT!' : 'BREAK HIS CHAINS!';
        }
        tell(g, { beat: 'blocked', f, msg, d: s3.part === 'B' ? tk.dome : null });
        return true;
      }
      if (bite?.dev.pulling && t - blockQuipAt > 1.4) {
        blockQuipAt = t;
        tell(g, { beat: 'hitTheHead', f });
      }
      return false;
    },
    onDeath(f, g) {
      g.spawnsPaused = false;
      if (shieldUi) {
        shieldUi = false;
        tell(g, { beat: 'shieldTimerGone', tk });
      }
      stopCrumble(g, true);
      // his broken chains drop away with him
      tell(g, { beat: 'dying', tk });
      bin.flush();
      tell(g, { beat: 'skyEased', f, tk });
      // the run was lost under him (the scene clears the field): no victory crumble
      if (!g.alivePizzas().length) return;
      // the Titan king crumbles: stone shards, a flood of golden sand and his chains falling away
      g.dramatic(1);
      tell(g, { beat: 'died', f });
      leaveArena(g);
    },
  };
  return brain;

  // ——— the pull, step by step ———
  function updatePull(f: Foot, dt: number, g: G, s: PartA): void {
    if (!s.failing) {
      s.left -= dt;
      tell(g, { beat: 'pullTick', tk, left: s.left, total: s.total });
      // rocks break off the roof
      s.rockT -= dt;
      if (s.rockT <= 0) {
        s.rockT = Math.max(2.8, cool(g, 3.5));
        dropRock(g);
      }
      if (s.left <= 10 && s.left + dt > 10) tell(g, { beat: 'hurryUp' });
      if (s.left <= 0) failPull(f, g);
    }
    // he heaves on one chain, then the other
    s.heaveT -= dt;
    if (s.heaveT <= 0 && !s.failing) {
      s.heaveT = 1.6;
      s.heaveSide = -s.heaveSide;
      const p = pulls.find((q) => q.s === s.heaveSide && !q.broken) ?? pulls.find((q) => !q.broken);
      if (p) {
        p.shake = Math.max(p.shake, 0.7);
        tell(g, { beat: 'heave', p });
        g.clock.killTweensOf(f);
        g.clock.tween({ targets: f, x: SEAT[0] + p.s * 22, duration: 520, yoyo: true, ease: 'Sine.InOut', onComplete: () => (f.x = SEAT[0]) });
      }
    }
  }

  /** The shield window ran out: he brings both fists down on the table. A slice off every pizza (never the last on
   * Mild), a big shake, and a fresh window. */
  function titanSlam(f: Foot, g: G): void {
    const h = heat(g);
    tell(g, { beat: 'slam', f });
    for (const p of g.alivePizzas()) {
      tell(g, { beat: 'slamHit', p });
      if (h.rank === 0) hitSoft(g, p, 1, 'SLAMMED!', '#ff8a6a');
      else g.combat.hitPizza(p, 1, 'SLAMMED!', '#ff8a6a');
    }
  }

  function updateShield(f: Foot, dt: number, g: G, s: PartB): void {
    const h = heat(g);
    if (!s.shield && s.downT > 0) {
      s.downT -= dt;
      if (s.downT <= 0 && f.alive) {
        tell(g, { beat: 'backSpartan', f });
        raiseShield(f, g);
      }
    }
    // only his Skeleton Hoplites march in now
    s.hopT -= dt;
    if (s.hopT <= 0) {
      s.hopT = cool(g, 4);
      const n = g.feet.filter((o) => o.alive && o.type.id === 'hoplite').length;
      if (!bite?.dev.pulling && n < HOPLITES[h.rank]) g.waves.spawn('hoplite', rnd(g.alivePizzas().filter((q) => q !== bite?.p)) ?? null, undefined, { offBoss: true });
    }
    // the shield's window: it counts down while it's up (held while his head is up, the one thing to hit then);
    // run out and he slams the table, then the window starts again
    if (s.shield) {
      if (!bite?.dev.pulling) s.win -= dt;
      if (shieldUi) tell(g, { beat: 'shieldTick', tk, left: Math.max(0, s.win), total: SHIELD_WINDOW[h.rank] });
      if (s.win <= 0) {
        s.win = SHIELD_WINDOW[h.rank];
        titanSlam(f, g);
      }
    } else if (shieldUi) {
      shieldUi = false;
      tell(g, { beat: 'shieldTimerGone', tk });
    }
    // a broken chain swings in, left and right in turn (not while his head is up, and not with his shield down)
    if (!swing && !bite && s.shield) {
      s.swingT -= dt;
      if (s.swingT <= 0) {
        s.swingT = SWING_EVERY[h.rank];
        swingChain(f, g, s.nextSide);
        s.nextSide = -s.nextSide;
      }
    }
  }

  /** The pull chains' shake settles; the view lays them (and the broken stubs) every step, and hands each weak link's
   *  place back. */
  function updateChains(f: Foot, dt: number, g: G): void {
    for (const p of pulls) p.shake = Math.max(0, p.shake - dt * 2.5);
    tell(g, { beat: 'chainsTick', f, tk, dt });
  }
};

export const TITAN: Record<string, () => Brain<G>> = { titanking };
