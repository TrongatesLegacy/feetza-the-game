// Jörmungandr, the world serpent (Act 8's Bifröst mini-boss, stage 16), in the core:
// a brain with the `Game` as its arena. His head rises out of the sea behind the table to bite a pizza (or rears back
// to breathe frost at one), dazed when it's smacked enough; a coil wraps a pizza and squeezes it (phase 2); he spits
// venom at the peel (phase 3). The head's place, pose and cycle are this fight's state; each moment it names is a beat
// (`JormBeat` below) whose choreography is src/game/view/bosses/jormungandr.ts, and his body is drawn by the view's rig
// (src/game/view/bosses/jormRig.ts; the art is src/content/art/jormungandr.ts).
//
// Two things a picture still decides, handed over as they always were (core-split debt): the rig is built a few
// textures a step and the fight waits for it (`ready`), and the head's hit shape is the head as drawn (`dist`: its
// skull, its swung jaw, its smacked-back snout).
//
// Gameplay randomness is rng.play (through the kit's `rnd`), in the order it always drew; cosmetic randomness is the
// view's.

import { HEAD_O, MOUTH_PT, headHit } from '../../content/art/jormungandr';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import { Bin } from './act2b';
import type { FightGame } from './beats';
import { type Brain, Every, heatScale } from './brain';
import { type Mark, heat, mark, rnd, throwAtPeel } from './kit';
import { enterArena, hitSoft, leaveArena } from './nzkit';

type G = FightGame;
type Foot = FootState;
type Pizza = PizzaState;

/** The head on screen: its scale. */
export const HEAD_S = 1.68;
/** The head's resting tilt (snout down towards the table). */
export const HEAD_TILT = 0.35;

/** Where the mouth is from the head's middle (screen px) for a head facing `face`, tilted by `tilt`, at extra scale
 * `scale`: so the brain can aim the bite and spit from the mouth. */
export function mouthOffset(face: number, tilt: number, scale = 1): [number, number] {
  const k = HEAD_S * scale;
  const side = face > 0 ? -1 : 1;
  const rot = -tilt * side;
  const dx = (MOUTH_PT[0] - HEAD_O.x) * k * side;
  const dy = (MOUTH_PT[1] - HEAD_O.y) * k;
  return [dx * Math.cos(rot) - dy * Math.sin(rot), dx * Math.sin(rot) + dy * Math.cos(rot)];
}

/** The tilt that points the snout from (x, y) at (tx, ty) for a head facing `face` (radians, + snout down). */
export function aimTilt(face: number, x: number, y: number, tx: number, ty: number): number {
  return Math.atan2(ty - y, Math.max(1, face * (tx - x)));
}

/** The back edge of the table, where the serpent's head surfaces from the sea. */
export const EDGE_Y = 772;
/** Where along the back edge the head can surface. */
const GAPS = [330, 760, 1160, 1590];
/** The frost breath: the head's wind-up (it rears back, frost gathering in its mouth) by heat, the blast's length, and
 * the seconds between breaths (heat-scaled by cooldown(); the first comes sooner). */
const FROST_UP = [3.6, 3.0, 2.6, 2.3, 2.0];
export const FROST_BLAST = 0.55;
/** How much further back from its pizza the head stands to breathe than to bite (times STRIKE_DX). */
const FROST_STANDOFF = 1.25;
const FROST_EVERY = 22;
const FROST_FIRST = 10;
/** Slices the frost breath takes, by heat (the bite takes 1; a shield takes a life instead, as from a stomp). */
const frostSlices = (rank: number) => [1, 2, 2, 3, 3][rank];
/** Game y the head's crown must stay below (the boss bar and its move line are above it). */
const HEAD_TOP_Y = 470;
/** Where the head stands when it's up (its middle, between the eyes and the nose), and where it waits under the sea. */
const HEAD_UP = 480;
const HEAD_DOWN = EDGE_Y + 420;
/** The tell: only the crown of the head breaks the surface. */
const HEAD_TELL = EDGE_Y + 100;
/** How far the head stands out in front of its gap (towards the way it faces) as it surfaces. */
const HEAD_FWD = 150;
/** Once up, how far back from its pizza the head poises (so the line it strikes along runs down through the pizza),
 * and how far in from the screen's edges it keeps (so its body, arching behind it, stays in view). */
const STRIKE_DX = 330;
/** The least the head stands off its pizza (times STRIKE_DX), however close the pizza behind it: any nearer and its
 * open jaws would touch the pizza it means to bite before it strikes. */
const MIN_STANDOFF = 0.35;
/** As it waits to strike: how far it sways, and how far further back it draws its head at the end of the wind-up (and
 * further still, rearing, for a frost breath). */
const SWAY_DX = 30;
const COCK_DX = 60;
const REAR_DX = 70;
const HEAD_X_MIN = 420;
const HEAD_X_MAX = 1500;

/** The head: where it is (its middle), the gap it rises from, and how it looks. */
export interface Head {
  x: number;
  y: number;
  gap: number;
  face: number;
  up: boolean;
  jaw: number;
  inhale: number;
  daze: number;
  scale: number;
  tilt: number;
  boil: number;
  frost: number;
  plunged: boolean;
}

/** Where the head is in its cycle: waiting under the sea, the tell, rising, up (poised to bite or breathe), dazed,
 *  biting, breathing frost, diving. */
export interface Cycle<P = PizzaState> {
  stage: 'wait' | 'tell' | 'rise' | 'up' | 'dazed' | 'bite' | 'breath' | 'dive';
  t: number;
  p: P | null;
  hits: number;
  venom: boolean;
  t0?: number;
  hx?: number;
  /** How much of its standoff the head keeps (reach), eased so a pizza lost or added mid wind-up never makes it jump. */
  k?: number;
  /** This surfacing is a frost breath, not a bite; its wind-up has begun; the blast has hit. */
  frost?: boolean;
  roared?: boolean;
  landed?: boolean;
  /** The bite's strike: where the head starts, its line (tilt), and where it ends with its mouth on the pizza. */
  strike?: { x: number; y: number; tilt: number; tx: number; ty: number };
}

/** The fight's state, as the view reads it: the head and its cycle; and what the view hands back (the rig is built:
 *  `ready`; the head's hit shape as drawn: `dist`). */
export interface Serpent<P = PizzaState> {
  H: Head;
  cycle: Cycle<P>;
  ready: boolean;
  dist: (px: number, py: number) => number;
}

/** A coil wrapped round a pizza (CONSTRICT): its pizza, and the seconds to its next squeeze. */
export interface Squeeze<P = PizzaState> {
  p: P;
  t: number;
}

export type JormBeat<F = FootState, P = PizzaState> =
  /** He rises (his rig is made; the foot's picture hides); and goes (the rig's death). */
  | { beat: 'rise'; f: F; sp: Serpent<P> }
  | { beat: 'rigGone'; sp: Serpent<P> }
  /** Each step: the rig builds its next textures (and says when it's `ready`); the head drawn where it is. */
  | { beat: 'build'; sp: Serpent<P> }
  | { beat: 'place'; sp: Serpent<P>; dt: number }
  /** The sea bubbles at the gap (HISSS); the head breaks the surface; it plunges back in; a dive's splash sound. */
  | { beat: 'hiss'; gap: number }
  | { beat: 'surface'; sp: Serpent<P> }
  | { beat: 'plunge'; sp: Serpent<P> }
  | { beat: 'dive'; volume: number }
  /** It eyes its pizza: a frost breath's icy reticle, or a bite's; the frost wind-up; the breath; the bite; a pizza
   *  bitten. */
  | { beat: 'frostMark'; m: Mark; p: P }
  | { beat: 'biteMark'; m: Mark }
  | { beat: 'frostWindup' }
  | { beat: 'breath'; sp: Serpent<P>; p: P }
  | { beat: 'bite' }
  | { beat: 'bitten' }
  /** The frost breath lands (its shake and frost); a pizza frozen (its rime); its rime, each step (`gone`: it melts
   *  away); thawed. */
  | { beat: 'frosted'; p: P }
  | { beat: 'rime'; p: P }
  | { beat: 'rimeAt'; p: P; gone: boolean }
  | { beat: 'thaw'; p: P }
  /** Venom spat at the peel, and landed on it. */
  | { beat: 'venom' }
  | { beat: 'venomed' }
  /** A smack on the head (it flashes, its snout knocked up); it recoils, dazed. */
  | { beat: 'headHit'; sp: Serpent<P> }
  | { beat: 'recoil'; sp: Serpent<P> }
  /** CONSTRICT: a coil wraps a pizza; it squeezes a slice off; it lets go (`quiet`: no RELEASED!). */
  | { beat: 'squeeze'; sq: Squeeze<P> }
  | { beat: 'squeezeAt'; sq: Squeeze<P> }
  | { beat: 'squeezed' }
  | { beat: 'released'; sq: Squeeze<P>; quiet: boolean }
  /** He's beaten (stone hide flies off the head if it's up). */
  | { beat: 'died'; sp: Serpent<P> };

const tell = (g: G, e: JormBeat) => g.look.boss('jormungandr', e);

const jormungandr = (): Brain<G> => {
  const bin = new Bin();
  let ready = false;
  // the head: where it is (its middle), the gap it rises from, and how it looks
  const H: Head = { x: 960, y: HEAD_DOWN, gap: 960, face: -1, up: false, jaw: 0, inhale: 0, daze: 0, scale: 1, tilt: HEAD_TILT, boil: 0, frost: 0, plunged: true };
  const sp: Serpent = { H, cycle: { stage: 'wait', t: 2.2, p: null, hits: 0, venom: false }, ready: false, dist: () => 1e6 };
  /** Where the head stands over its gap (in front of its neck). */
  const homeX = () => H.gap + H.face * HEAD_FWD;
  let lastGap = -1;
  let squeeze: Squeeze | null = null;
  const constrict = new Every(9, 6);
  /** The frost breath: seconds to the next one (it waits for a surfacing), and the pizzas it has frozen. */
  let frostCd: number | null = null;
  const frozen = new Set<Pizza>();

  const need = (g: G) => [2, 3, 3, 4, 4][heat(g).rank];

  /** How much of its usual standoff the head keeps behind pizza `p` (facing `face`): with another pizza behind that
   * one, the head (its sway and wind-up included) comes no further back than halfway to it, so it never sits over the
   * pizza next to the one it means to bite; with none there (an end of the table) it keeps all of it. However close
   * that pizza is, it keeps at least MIN_STANDOFF of STRIKE_DX off its own (eased with the rest: cycle.k). */
  const reach = (g: G, p: Pizza, frost: boolean): number => {
    const gap = Math.min(...g.alivePizzas().map((q) => H.face * (p.x - q.x)).filter((d) => d > 0));
    const standoff = frost ? FROST_STANDOFF : 1;
    const most = STRIKE_DX * standoff + SWAY_DX + COCK_DX + (frost ? REAR_DX : 0);
    return Math.max(MIN_STANDOFF / standoff, Math.min(1, gap / 2 / most));
  };

  /** Pizzas the frost breath may still target: alive and not frozen already (by him or anything else). */
  const unfrozen = (g: G) => g.alivePizzas().filter((p) => !frozen.has(p) && !p.perkFrozen);

  /** The breath lands: a stomp shield takes a life first; then the pizza freezes for the rest of the fight. */
  const frostHit = (g: G, p: Pizza) => {
    if (p.dead || !g.inWave()) return;
    const h = heat(g);
    const shielded = p.shieldCharges;
    g.combat.hitPizza(p, frostSlices(h.rank), 'FROZEN! PERK OFF', '#bfe8ff', { shield: true });
    tell(g, { beat: 'frosted', p });
    // (a shield that stood up to it keeps the frost off too)
    if (p.dead || frozen.has(p) || p.shieldCharges < shielded) return;
    // (frozen here rather than through the game's freezePerk: the hit's one line says it, not a second quip over it)
    if (p.removed) return;
    p.freezePerk(15);
    p.holdFreeze();
    g.build.recompute();
    // the rime on the pizza itself (under its face and label), sized to its crust
    tell(g, { beat: 'rime', p });
    frozen.add(p);
  };

  /** Thaw what he froze (he's beaten, or the wave is over): the perks come back, the rime melts away. */
  const thawAll = (g: G) => {
    for (const p of frozen) {
      if (p.perkFrozenT > 0) p.perkFrozenT = 0.01;
      tell(g, { beat: 'thaw', p });
    }
    frozen.clear();
  };

  const setup = (f: Foot, g: G) => {
    ready = true;
    enterArena(g, 'jormungandr', true);
    f.puppet = true;
    f.phased = true;
    f.x = 960;
    f.y = EDGE_Y + 200;
    // (the rig is the view's; the foot's hit area is the head as drawn: its skull, or its jaw as far as it's dropped)
    tell(g, { beat: 'rise', f, sp });
    (f as unknown as { distanceTo: Foot['distanceTo'] }).distanceTo = (px, py) => sp.dist(px, py);
    bin.add(() => tell(g, { beat: 'rigGone', sp }));
    bin.add(() => thawAll(g));
  };

  /** Put the head (and the foot's hit box) at H. */
  const place = (f: Foot, dt: number, g: G) => {
    tell(g, { beat: 'place', sp, dt });
    const fh = f.shape.footHeight * f.scale;
    f.x = H.x;
    f.y = H.y + fh * 0.5;
  };

  const releaseSqueeze = (g: G, quiet = false) => {
    if (!squeeze) return;
    const s = squeeze;
    squeeze = null;
    tell(g, { beat: 'released', sq: s, quiet });
  };

  const recoil = (f: Foot, g: G) => {
    tell(g, { beat: 'recoil', sp });
    releaseSqueeze(g);
    // reeling, it stays up for a moment before it dives: a window to pile on hits (without it the head took only
    // 2–4 smacks a surfacing and the fight ran three or four minutes)
    const t = [2, 1.6, 1.4, 1.2, 1][heat(g).rank];
    sp.cycle = { stage: 'dazed', t, t0: t, hx: H.x, p: null, hits: 0, venom: true };
    f.stun(0.4);
  };

  /** Ease v towards target at rate k (per second). */
  const ease = (v: number, target: number, k: number, dt: number) => v + (target - v) * Math.min(1, dt * k);

  return {
    names: ['THE WORLD SERPENT', 'CONSTRICT', 'VENOM'],
    info: [
      'Its head rises from the sea to bite a pizza, or rears back to breathe frost at one · smack the head before it bites or breathes',
      'A coil wraps a pizza and squeezes a slice off every few seconds · make the head recoil to free it',
      'It spits venom at your peel while it’s up · bat the venom away',
    ],
    cards: [
      {
        what: 'Its head rises from the sea to bite a pizza, or rears back to breathe frost at one',
        hit: 'Smack the head before it bites or breathes',
        miss: (id) => {
          const n = frostSlices(heatScale(id).rank);
          return `The bite takes a slice; the frost breath takes ${n} ${n === 1 ? 'slice' : 'slices'} and freezes the pizza’s perk till he’s beaten (a shield blocks it)`;
        },
        show: [
          { key: 'p_serpenthead', label: 'Its head', hits: (h) => [2, 3, 3, 4, 4][h.rank] },
          { key: 'p_frozenpizza', label: 'Frozen pizza', watch: true },
        ],
      },
      {
        what: 'A coil wraps a pizza and squeezes slices off it',
        hit: 'Make the head recoil to set the pizza free',
        miss: 'The wrapped pizza loses a slice every few seconds',
        show: [
          { key: 'p_serpenthead', label: 'Its head', hits: (h) => [2, 3, 3, 4, 4][h.rank] },
          { key: 'p_constrict', label: 'Wrapped coil', watch: true },
        ],
      },
      {
        what: 'It spits venom at your peel while its head is up',
        hit: 'Bat the venom back at it, then smack the head',
        miss: 'Venom slows your peel for a moment',
        show: [
          { key: 'p_venom', label: 'Venom', hits: 1 },
          { key: 'p_serpenthead', label: 'Its head', hits: (h) => [2, 3, 3, 4, 4][h.rank] },
        ],
      },
    ],
    upkeep: (f, dt, g) => {
      if (!ready) setup(f, g);
      // its art is painted over the fight's first steps
      tell(g, { beat: 'build', sp });
      place(f, dt, g);
      // a frozen pizza thawed by something else (the wave's end) or eaten: its rime goes
      for (const p of [...frozen])
        if (p.dead || !p.perkFrozen || p.removed) {
          frozen.delete(p);
          // (an eaten pizza lets go of the freeze he held, so one brought back comes back thawed)
          if (p.dead && p.perkFrozenT > 0) p.perkFrozenT = 0.01;
          tell(g, { beat: 'rimeAt', p, gone: true });
        } else tell(g, { beat: 'rimeAt', p, gone: false });
      // squeezed pizza loses a slice every few seconds (Mild never takes its last)
      if (squeeze) {
        const s = squeeze;
        if (s.p.dead) releaseSqueeze(g, true);
        else {
          tell(g, { beat: 'squeezeAt', sq: s });
          s.t -= dt;
          if (s.t <= 0) {
            const h = heat(g);
            s.t = h.rank === 0 ? 4 : h.rank >= 3 ? 2.6 : 3.2;
            hitSoft(g, s.p, 1, 'SQUEEZED!', '#7dffb0');
            tell(g, { beat: 'squeezed' });
          }
        }
      }
    },
    update: (f, dt, g) => {
      // (nothing happens until its art is ready)
      if (!sp.ready) return;
      const h = heat(g);
      const c = sp.cycle;
      c.t -= dt;
      frostCd ??= h.cooldown(FROST_FIRST);
      frostCd -= dt;
      const now = g.clock.now;
      // the head's look eases towards what each stage wants
      let jaw = 0;
      let inhale = 0;
      let daze = 0;
      let scale = 1;
      let boil = 0;
      let tilt = HEAD_TILT;
      let tiltRate = 6;
      if (c.stage === 'wait' && c.t <= 0) {
        // bubbles at the next gap, then the head rises there
        const choices = GAPS.filter((_g, i) => i !== lastGap);
        const gap = rnd(choices) ?? 960;
        lastGap = GAPS.indexOf(gap);
        H.gap = gap;
        // its frost breath is ready: this time it comes up to breathe at a pizza it hasn't frozen (never the same one
        // twice; with every pizza frozen it only bites)
        const cold = frostCd <= 0 ? unfrozen(g) : [];
        c.frost = cold.length > 0;
        // it turns towards the pizza nearest its gap (the one it will bite, or breathe on)
        const near = (c.frost ? cold : g.alivePizzas()).reduce<Pizza | null>((b, p) => (!b || Math.abs(p.x - gap) < Math.abs(b.x - gap) ? p : b), null);
        H.face = near && near.x > gap ? 1 : -1;
        // (if poising on that side of it would put the head, or the body arching behind it, off the screen, it comes
        // at the pizza from the other side)
        if (near && Math.abs(near.x - H.face * STRIKE_DX - (HEAD_X_MIN + HEAD_X_MAX) / 2) > (HEAD_X_MAX - HEAD_X_MIN) / 2) H.face = -H.face;
        H.x = homeX();
        H.y = HEAD_DOWN;
        c.stage = 'tell';
        c.t = h.windup(0.9);
        c.t0 = c.t;
        tell(g, { beat: 'hiss', gap });
      } else if (c.stage === 'tell') {
        // the sea boils at the gap and the crown of its head breaks the surface
        const u = 1 - c.t / (c.t0 ?? 1);
        boil = Math.min(1, u * 2);
        // (snout up, the way it will burst out)
        tilt = -0.35;
        H.y = ease(H.y, HEAD_TELL + Math.sin(now * 20) * 3, 6, dt);
        H.x = homeX() + Math.sin(now * 13) * 3;
        if (c.t <= 0) {
          c.stage = 'rise';
          c.t = 0.45;
          f.phased = false;
          H.plunged = false;
          tell(g, { beat: 'surface', sp });
        }
      } else if (c.stage === 'rise') {
        // it bursts up out of the sea, water pouring off it
        H.y = ease(H.y, HEAD_UP, 9, dt);
        boil = 0.6;
        jaw = 0.12;
        tilt = -0.15;
        if (c.t <= 0) {
          c.stage = 'up';
          H.up = true;
          c.hits = 0;
          // a frost breath: at the nearest pizza it hasn't frozen (if one is still left), with a longer wind-up
          const cold = c.frost ? unfrozen(g) : [];
          if (!cold.length) c.frost = false;
          c.roared = false;
          c.landed = false;
          c.t = c.frost ? FROST_UP[h.rank] : [3.2, 2.6, 2.2, 1.9, 1.7][h.rank];
          c.t0 = c.t;
          // it eyes the nearest pizza: that's the one it'll bite (or breathe on)
          const ps = c.frost ? cold : g.alivePizzas();
          c.p = ps.length ? ps.reduce((b, p) => (Math.abs(p.x - H.gap) < Math.abs(b.x - H.gap) ? p : b)) : null;
          if (c.p && c.frost) {
            // (the next breath is a while off whether this one lands or he's made to recoil first)
            frostCd = h.cooldown(FROST_EVERY);
            // the telegraph: an icy reticle on the pizza and frost creeping round its plate
            tell(g, { beat: 'frostMark', m: mark(g, 'p_reticle', c.p.x, c.p.surfaceY - 30, c.t + FROST_BLAST, 0.8).m, p: c.p });
          } else if (c.p) tell(g, { beat: 'biteMark', m: mark(g, 'p_reticle', c.p.x, c.p.surfaceY - 30, c.t, 0.7).m });
          // phase 3: venom at the peel
          if (f.phase >= 3 && !c.venom) {
            c.venom = true;
            g.clock.after(500, () => {
              if (!f.alive || sp.cycle.stage !== 'up') return;
              tell(g, { beat: 'venom' });
              const [mx, my] = mouthOffset(H.face, H.tilt, H.scale);
              throwAtPeel(
                g,
                'p_venom',
                { x: H.x + mx, y: H.y + my },
                1.2,
                () => {
                  g.peel.slow(h.stun(2.2));
                  tell(g, { beat: 'venomed' });
                },
                () => g.combat.damageFoot(f, Math.round(f.maxHp * 0.02), 'BATTED BACK!'),
                8,
                { scale: 0.75 },
              );
            });
          }
        }
      } else if (c.stage === 'up') {
        // poised over the curve of its neck, swaying, its snout aimed down at the pizza it means to bite; at the end it
        // draws a deep breath and cocks its head back (still aimed), its jaws gaping wide
        // (a frost breath's wind-up is longer: he rears back, jaws parting, frost gathering in his mouth)
        const breath = c.frost ? Math.min(1.8, (c.t0 ?? 1) * 0.65) : Math.min(0.8, (c.t0 ?? 1) * 0.4);
        const u = Math.max(0, 1 - c.t / breath);
        inhale = u;
        jaw = c.frost ? 0.08 + Math.pow(u, 1.2) * 0.5 : 0.08 + Math.pow(u, 1.4) * 0.68;
        scale = 1 + u * 0.04;
        if (c.frost) {
          H.frost = u;
          if (u > 0 && !c.roared) {
            c.roared = true;
            tell(g, { beat: 'frostWindup' });
          }
        }
        // (from where it surfaced it glides back and up from its pizza, its body swimming round behind it, until the
        // line it will strike along runs down through the pizza; it keeps its aim on it as it sways)
        // (for a frost breath it stands further off, so the blast has a way to go across the table; either way, with a
        // pizza behind its own it keeps short of that one: reach)
        const kNow = c.p && !c.p.dead ? reach(g, c.p, !!c.frost) : 1;
        const k = (c.k = ease(c.k ?? kNow, kNow, 3, dt));
        const want = c.p && !c.p.dead ? Math.max(HEAD_X_MIN, Math.min(HEAD_X_MAX, c.p.x - H.face * STRIKE_DX * (c.frost ? FROST_STANDOFF : 1) * k)) : homeX();
        c.hx = ease(c.hx ?? H.x, want, 3, dt);
        // (rearing back for a frost breath: further back from the pizza and its snout raised, but never so high its
        // crown reaches the boss bar)
        const rear = c.frost ? u : 0;
        H.x = c.hx + (Math.sin(now * 2.6) * SWAY_DX * (1 - u * 0.7) - H.face * u * (COCK_DX + rear * REAR_DX)) * k;
        H.y = Math.max(HEAD_TOP_Y, HEAD_UP + Math.sin(now * 3.3) * 10 - u * 30 - rear * 10);
        const [amx, amy] = mouthOffset(H.face, H.tilt, H.scale);
        const aim = c.p && !c.p.dead ? Math.max(0.35, Math.min(1.1, aimTilt(H.face, H.x + amx, H.y + amy, c.p.x, c.p.surfaceY))) : HEAD_TILT;
        tilt = aim - rear * 0.3 + Math.sin(now * 2.1) * 0.03 * (1 - rear);
        if (c.t <= 0) {
          if (!c.p || c.p.dead || !g.inWave()) {
            sp.cycle = { stage: 'dive', t: 0.3, p: null, hits: 0, venom: false };
            return;
          }
          if (c.frost) {
            // the blast: from his mouth down onto the pizza, the frost spent
            const [mx, my] = mouthOffset(H.face, aim, H.scale);
            c.strike = { x: H.x, y: H.y, tilt: aim, tx: H.x + mx, ty: H.y + my };
            c.stage = 'breath';
            c.t = FROST_BLAST;
            tell(g, { beat: 'breath', sp, p: c.p });
            return;
          }
          // it strikes along the line from its mouth to the pizza, the neck uncoiling behind it
          const [mx, my] = mouthOffset(H.face, H.tilt, H.scale);
          const st = Math.max(0.3, Math.min(1, aimTilt(H.face, H.x + mx, H.y + my, c.p.x, c.p.surfaceY - 20)));
          const [ex, ey] = mouthOffset(H.face, st, 1.06);
          c.strike = { x: H.x, y: H.y, tilt: st, tx: c.p.x - ex, ty: c.p.surfaceY - 20 - ey };
          c.stage = 'bite';
          c.t = 0.22;
          tell(g, { beat: 'bite' });
        }
      } else if (c.stage === 'breath') {
        // jaws wide, the frost pouring out of him down onto the pizza; it lands a moment in and he dives after
        const p = c.p!;
        const s = c.strike!;
        const u = 1 - c.t / FROST_BLAST;
        jaw = 0.95;
        tilt = s.tilt + Math.sin(now * 30) * 0.015;
        tiltRate = 20;
        scale = 1.04;
        // (the blast pushes his head back a little)
        H.x = s.x - H.face * 18 * Math.sin(Math.min(1, u * 2) * Math.PI * 0.5);
        H.y = s.y;
        H.frost = Math.max(0, 1 - u * 3);
        if (!c.landed && u > 0.2) {
          c.landed = true;
          frostHit(g, p);
        }
        if (c.t <= 0) {
          sp.cycle = { stage: 'dive', t: 0.3, p: null, hits: 0, venom: false };
          tell(g, { beat: 'dive', volume: 0.7 });
        }
      } else if (c.stage === 'dazed') {
        // reeling: it wobbles where it is, eyes rolling, the head sagging, the jaw slack; then dives
        daze = 1;
        jaw = 0.42 + Math.sin(now * 5) * 0.07;
        // (the smack throws its head back and up, the neck kinking back behind it; then it sags)
        const jolt = Math.exp(-5 * ((c.t0 ?? c.t) - c.t));
        tilt += 0.15 - 0.55 * jolt + Math.sin(now * 4.2) * 0.1;
        tiltRate = 14;
        H.x = (c.hx ?? homeX()) - H.face * 90 * jolt + Math.sin(now * 9) * 20;
        H.y = HEAD_UP + 70 - 80 * jolt + Math.sin(now * 7) * 10;
        if (c.t <= 0) {
          sp.cycle = { stage: 'dive', t: 0.3, p: null, hits: 0, venom: false };
          tell(g, { beat: 'dive', volume: 1 });
        }
      } else if (c.stage === 'bite') {
        // the strike: along its line, faster and faster, jaws flung wide, snapping shut on the pizza
        const p = c.p!;
        const u = Math.min(1, 1 - c.t / 0.22);
        jaw = u < 0.7 ? 1 : Math.max(0, 1 - (u - 0.7) / 0.25);
        scale = 1 + u * 0.06;
        inhale = 0.6;
        const s = c.strike!;
        const e = Math.min(1, u / 0.75) ** 2;
        H.x = s.x + (s.tx - s.x) * e;
        H.y = s.y + (s.ty - s.y) * e;
        tilt = s.tilt;
        tiltRate = 30;
        if (c.t <= 0) {
          if (!p.dead && g.inWave()) {
            g.combat.hitPizza(p, 1, 'BITTEN!', '#7dffb0');
            tell(g, { beat: 'bitten' });
          }
          sp.cycle = { stage: 'dive', t: 0.3, p: null, hits: 0, venom: false };
          tell(g, { beat: 'dive', volume: 0.7 });
        }
      } else if (c.stage === 'dive') {
        // it pulls back up from the table, then plunges into its gap with a splash
        H.up = false;
        if (c.t > 0) {
          H.x = ease(H.x, Math.max(HEAD_X_MIN - 100, Math.min(HEAD_X_MAX + 100, homeX())), 8, dt);
          H.y = ease(H.y, Math.min(H.y, HEAD_UP + 40), 12, dt);
          tilt = 0.25;
        } else {
          // snout first into the sea in front of its gap, the neck arching over after it
          H.x = ease(H.x, H.gap + H.face * 120, 6, dt);
          tilt = 1.25;
          if (!H.plunged) {
            H.plunged = true;
            tell(g, { beat: 'plunge', sp });
          }
          H.y = ease(H.y, HEAD_DOWN, 6, dt);
          if (H.y > EDGE_Y + 260) {
            f.phased = true;
            sp.cycle = { stage: 'wait', t: h.cooldown(1.6), p: null, hits: 0, venom: false };
          }
        }
      }
      H.jaw = ease(H.jaw, jaw, sp.cycle.stage === 'bite' ? 40 : 10, dt);
      H.inhale = ease(H.inhale, inhale, 8, dt);
      H.daze = ease(H.daze, daze, 6, dt);
      H.scale = ease(H.scale, scale, 12, dt);
      H.tilt = ease(H.tilt, tilt, tiltRate, dt);
      H.boil = ease(H.boil, boil, 4, dt);
      if (c.stage !== 'breath' && !(c.stage === 'up' && c.frost)) H.frost = ease(H.frost, 0, 8, dt);

      // ——— Constrict: a coil wraps a pizza until the head recoils ———
      constrict.every = h.cooldown(10);
      if (f.phase >= 2 && !squeeze && constrict.tick(dt)) {
        const p = rnd(g.alivePizzas());
        if (p) {
          const sq: Squeeze = { p, t: 1.4 };
          squeeze = sq;
          tell(g, { beat: 'squeeze', sq });
          bin.add(() => releaseSqueeze(g, true));
        }
      }
    },
    onSmacked: (f, g) => {
      const c = sp.cycle;
      // only the head counts, and only while it's up
      if (!H.up && c.stage !== 'bite' && c.stage !== 'breath' && c.stage !== 'dazed') return true;
      tell(g, { beat: 'headHit', sp });
      c.hits++;
      if (c.stage === 'up' && c.hits >= need(g)) recoil(f, g);
      return false;
    },
    onDeath: (_f, g) => {
      releaseSqueeze(g, true);
      // beaten, his frost lets go of the pizzas
      thawAll(g);
      if (g.inWave()) {
        g.dramatic(1.2);
        tell(g, { beat: 'died', sp });
      }
      bin.flush();
      leaveArena(g);
    },
  };
};

export const JORM: Record<string, () => Brain<G>> = { jormungandr };

/** The view's hand-off answered with no view (the core in Node, src/core/node.ts): the rig is ready at once (there are
 *  no textures to paint), and the head's hit shape is the head where the view's rig (src/game/view/bosses/jormRig.ts:
 *  headContains, headDistance) puts it: the pose the 'place' beat hands it each step (the skull and jaw at H, turned by
 *  its tilt and a smack's kick), hidden by the sea at the waterline while it's masked; nothing before the first.
 *  Without it the fight never began in Node (the sim stalled at wave 78). */
export function headlessSerpent(): (e: JormBeat) => void {
  interface Pose {
    x: number;
    y: number;
    face: number;
    scale: number;
    jaw: number;
    shown: boolean;
    masked: boolean;
    rot: number;
  }
  const kicks = new WeakMap<Serpent, number>();
  const poses = new WeakMap<Serpent, Pose>();
  const local = (p: Pose | undefined, px: number, py: number): [number, number] | null => {
    if (!p || !p.shown) return null;
    const k = HEAD_S * p.scale;
    const c = Math.cos(-p.rot);
    const s = Math.sin(-p.rot);
    const dx = px - p.x;
    const dy = py - p.y;
    const lx = (dx * c - dy * s) / k;
    const ly = (dx * s + dy * c) / k;
    return [HEAD_O.x + (p.face > 0 ? -lx : lx), HEAD_O.y + ly];
  };
  const contains = (p: Pose | undefined, px: number, py: number) => {
    const l = local(p, px, py);
    if (!l || !p) return false;
    if (p.masked && py > EDGE_Y - 4) return false;
    return headHit(l[0], l[1], p.jaw);
  };
  return (e) => {
    if (e.beat === 'rise') {
      const sp = e.sp;
      sp.dist = (px, py) => {
        const p = poses.get(sp);
        if (contains(p, px, py)) return 0;
        const l = local(p, px, py);
        if (!l || !p) return 1e6;
        const k = HEAD_S * p.scale;
        const ex = (l[0] - 410) / 380;
        const ey = (l[1] - (290 + p.jaw * 110)) / (170 + p.jaw * 110);
        return Math.max(1, (Math.hypot(ex, ey) - 1) * 200 * k);
      };
    } else if (e.beat === 'build') e.sp.ready = true;
    else if (e.beat === 'headHit') kicks.set(e.sp, 0);
    else if (e.beat === 'place') {
      // (as the view's place and the rig's update: the pose as it stands now, and a smack knocks the snout up, swinging
      // back on its neck)
      const { H, cycle } = e.sp;
      const st = cycle.stage;
      let t = kicks.get(e.sp) ?? -1;
      let kick = 0;
      if (t >= 0) {
        t += e.dt;
        kick = Math.exp(-5 * t) * Math.cos(11 * t);
        if (t > 1.2) t = -1;
        kicks.set(e.sp, t);
      }
      const side = H.face > 0 ? -1 : 1;
      poses.set(e.sp, {
        x: H.x,
        y: H.y,
        face: H.face,
        scale: H.scale,
        jaw: H.jaw,
        shown: H.up || st === 'tell' || st === 'rise' || st === 'dive' || st === 'bite' || st === 'dazed',
        masked: st === 'tell' || st === 'rise' || (st === 'dive' && H.plunged) || st === 'wait',
        rot: -(H.tilt - 0.24 * kick) * side,
      });
    }
  };
}
