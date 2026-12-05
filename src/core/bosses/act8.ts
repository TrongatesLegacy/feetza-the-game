// The rest of Act 8 · Norse's fights (stages 15–16, waves 71–80), in the core:
// Fenrir's Paw (mini), Thrym the Frost King and Surtr. Jörmungandr (mini) is src/core/bosses/jormungandr.ts. Each is a
// brain with the `Game` as its arena: its moves are timelines on the game clock, its props core clickables, its
// outcomes commands on the game; each moment it names is a beat (`<Fight>Beat` below) whose choreography is
// src/game/view/bosses/act8.ts. Shared helpers and the heat's scaling are src/core/bosses/kit.ts, the lane falls and the
// bin src/core/bosses/act2b.ts's, the arena swap the nemesis kit's (src/core/bosses/nzkit.ts); this act's props are
// drawn in src/content/props/act8.ts.
// The mini-bosses take the stage over: their arena backdrop and music crossfade in when they arrive and the location
// comes back when they go down.
//
// One thing a picture still decides, handed over as it always was (core-split debt): the links Fenrir's chain
// drops fall onto the table on a Phaser tween of their state (`Fall.y`, in the view), and the links' hit spots follow
// it.
//
// Gameplay randomness is rng.play (through the kit's `rnd`), in the order it always drew; cosmetic randomness is the
// view's.

import { HOVER_Y } from '../../config';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import { rng } from '../rng';
import { Bin, laneFall } from './act2b';
import type { FightGame } from './beats';
import { type Brain, type PhaseCard, Every } from './brain';
import { type MarkHandle, type Prop, type PropState, heat, hitProp, mark, rnd, shield, takeLane } from './kit';
import { enterArena, leaveArena } from './nzkit';

type G = FightGame;
type Foot = FootState;
type Pizza = PizzaState;

// ——— Act helpers ———

export type Act8Beat<P = PizzaState> =
  /** A Mild-friendly hit that would have taken the last slice: the pizza hangs on. */
  { beat: 'hanging'; p: P };

const act = (g: G, e: Act8Beat) => g.look.boss('act8', e);

/** Gentle follow towards a point (bosses moved by hand). */
function glide(f: Foot, x: number, y: number, dt: number, k = 3): void {
  f.x += (x - f.x) * Math.min(1, dt * k);
  f.y += (y - f.y) * Math.min(1, dt * k);
}

const lanePizzas = (g: G) => [...g.alivePizzas()].sort((p, q) => p.x - q.x);

/** Y of the boss's ankle (where a chain or shackle sits). */
export const ankleOf = (f: Foot) => f.y - f.shape.footHeight * f.scale;

/** Hit a pizza, but with `spareLast` never take its last slice (a fallback that keeps a big miss from ending the run). */
function hitSoft(g: G, p: Pizza, n: number, label: string, color: string, spareLast: boolean): void {
  if (p.dead) return;
  const take = spareLast ? Math.min(n, p.slices - 1) : n;
  if (take <= 0) {
    act(g, { beat: 'hanging', p });
    return;
  }
  g.combat.hitPizza(p, take, label, color);
}

// ——— 29. FENRIR'S PAW (mini-boss) ———

/** Gleipnir as its picture reads it: where it's anchored, how strained (0..1 of a break), how many breaks, loose. */
export interface Chain<P = PizzaState> {
  anchorX: number;
  k: number;
  breaks: number;
  loose: boolean;
  /** The race's marker on the pizza it's about to pounce on (it follows the pizza). */
  race: { p: P; mark?: MarkHandle } | null;
}

/** A fallen link's drop onto the table: where it is (the view tweens it there, as it always did). */
export interface LinkFall {
  y: number;
  restY: number;
  i: number;
}

export type FenrirBeat<F = FootState, P = PizzaState> =
  /** The wolf is bound: the chain, its shackle and its pips go up; each step they're drawn; they go with the fight. */
  | { beat: 'bound'; ch: Chain<P>; f: F; ankleY: number }
  | { beat: 'chainTick'; ch: Chain<P>; f: F }
  | { beat: 'chainGone'; ch: Chain<P> }
  /** A smack strains the chain; a break (GLEIPNIR STRAINS!); loose (FENRIR IS LOOSE!, at its ankle); a link falls. */
  | { beat: 'strain' }
  | { beat: 'strained'; ch: Chain<P>; f: F; breaks: number; ankleY: number }
  | { beat: 'loose'; f: F; ankleY: number }
  | { beat: 'linkFall'; l: LinkFall }
  /** BOUND AGAIN!; the crouch before a pounce; knocked off it; the pounce lands; its claws freeze the perk. */
  | { beat: 'rebound'; f: F }
  | { beat: 'crouch'; f: F; p: P }
  | { beat: 'knockedOff'; f: F }
  | { beat: 'pounced'; p: P }
  | { beat: 'clawed' }
  | { beat: 'died'; f: F };

const fnBeat = (g: G, e: FenrirBeat) => g.look.boss('fenrir', e);

const fenrir = (): Brain<G> => {
  const bin = new Bin();
  let ready = false;
  let strain = 0;
  let breaks = 0;
  let loose = false;
  let anchorX = 0;
  let links: Prop[] = [];
  let vulnT = 0;
  // the race while it's loose: crouch over a pizza, pounce, spring to the next
  let race: { p: Pizza; t: number; stage: 'move' | 'crouch' | 'pounce' | 'rest'; hits: number; mark?: MarkHandle } | null = null;
  const ch: Chain = { anchorX: 0, k: 0, breaks: 0, loose: false, race: null };

  const perBreak = (g: G, f: Foot) => Math.max(3, [5, 4, 4, 3, 3][heat(g).rank] - (f.phase >= 2 ? 1 : 0));

  const setup = (f: Foot, g: G) => {
    ready = true;
    enterArena(g, 'fenrir', true);
    anchorX = f.x < 960 ? Math.min(1880, f.x + 560) : Math.max(40, f.x - 560);
    ch.anchorX = anchorX;
    fnBeat(g, { beat: 'bound', ch, f, ankleY: ankleOf(f) });
    bin.add(() => fnBeat(g, { beat: 'chainGone', ch }));
  };

  const goLoose = (f: Foot, g: G) => {
    loose = true;
    strain = 0;
    const h = heat(g);
    g.banner('FENRIR IS LOOSE!', 'Smack the fallen links to bind it again', 'phase');
    fnBeat(g, { beat: 'loose', f, ankleY: ankleOf(f) });
    f.puppet = true;
    f.setState('hover');
    // the links fall onto the table in front of the pizzas
    const n = [2, 3, 3, 4, 4][h.rank];
    const xs = Array.from({ length: n }, (_, i) => 330 + ((1620 - 330) * (i + 0.5)) / n + (rng.play() - 0.5) * 80);
    links = xs.map((x, i) => {
      const fall: LinkFall = { y: -120, restY: 1000 + (i % 2) * 18, i };
      fnBeat(g, { beat: 'linkFall', l: fall });
      const prop = hitProp(g, {
        key: 'p_chainlink',
        x,
        y: -120,
        scale: 0.8,
        hits: h.hits(1),
        r: 95,
        follow: () => ({ x, y: fall.y }),
        badgeDy: -70,
        label: 'LINKED!',
        hitSfx: 'sfx_fenrir_link',
        clearSfx: 'sfx_fenrir_link',
        onClear: () => {
          if (links.every((l) => !l.alive())) rebind(f, g);
        },
      });
      bin.add(() => prop.destroy());
      return prop;
    });
    race = null;
  };

  const rebind = (f: Foot, g: G) => {
    if (!loose || !f.alive) return;
    loose = false;
    breaks = 0;
    strain = 0;
    links = [];
    race?.mark?.gone();
    race = null;
    const h = heat(g);
    g.banner('BOUND AGAIN!', 'It’s stunned: hit it now', 'clear');
    fnBeat(g, { beat: 'rebound', f });
    f.puppet = false;
    f.vy = -200;
    f.setState('lift');
    f.stun(h.stun(3) + 0.6);
    f.vuln = 1.5;
    vulnT = 4;
  };

  const pickNext = (g: G, from: Pizza | null): Pizza | null => {
    const ps = g.alivePizzas().filter((p) => p !== from);
    return rnd(ps.length ? ps : g.alivePizzas()) ?? null;
  };

  return {
    names: ['GLEIPNIR', 'THE WOLF RUNS', 'RAGNARÖK HOWL'],
    info: [
      'Every smack strains the chain; at 3 breaks it gets loose and pounces lane to lane · smack the fallen links to bind it, then hit it while stunned',
      'Breaks free sooner, races faster and its claws freeze the perk it pounces on · bind it fast',
      'More links fall, each needs more hits · keep the links in sight',
    ],
    cards: [
      {
        what: 'Each smack strains Gleipnir; at 3 breaks the wolf runs loose',
        hit: 'Smack the fallen links to bind it, then hit it while stunned',
        miss: 'Loose, it pounces lane to lane, a slice off each pizza',
        show: [
          { key: 'p_chainlink', label: 'Fallen link', hits: (h) => h.hits(1) },
          { key: '@boss', label: 'Then the wolf' },
        ],
      },
      {
        what: 'It breaks free sooner and races faster',
        hit: 'Bind it fast: smack every fallen link',
        miss: 'Its claws freeze the perk of each pizza it pounces on',
        show: [
          { key: 'p_chainlink', label: 'Fallen link', hits: (h) => h.hits(1) },
          { key: '@boss', label: 'Then the wolf' },
        ],
      },
      {
        what: 'The Ragnarök howl: it breaks loose and pounces hard',
        hit: 'Keep the links in sight and bind it again',
        miss: 'Each pounce takes a slice and freezes that pizza’s perk',
        show: [
          { key: 'p_chainlink', label: 'Fallen link', hits: (h) => h.hits(1) },
          { key: '@boss', label: 'Then the wolf' },
        ],
      },
    ],
    upkeep: (f, dt, g) => {
      if (!ready) setup(f, g);
      ch.k = strain / perBreak(g, f);
      ch.breaks = breaks;
      ch.loose = loose;
      ch.race = race;
      fnBeat(g, { beat: 'chainTick', ch, f });
      if (vulnT > 0) {
        vulnT -= dt;
        if (vulnT <= 0) f.vuln = 1;
      }
    },
    update: (f, dt, g) => {
      if (!loose) return;
      const h = heat(g);
      if (f.stunT > 0) return;
      if (!race) {
        const p = pickNext(g, null);
        if (!p) return;
        race = { p, t: 0, stage: 'move', hits: 0 };
      }
      const r = race;
      if (r.p.dead) {
        r.mark?.gone();
        race = null;
        return;
      }
      r.t += dt;
      const hoverY = HOVER_Y - 30;
      if (r.stage === 'move') {
        // a fast lope over to the next pizza
        glide(f, r.p.x, hoverY, dt, 7);
        if (Math.abs(f.x - r.p.x) < 24 || r.t > 0.9) {
          r.stage = 'crouch';
          r.t = 0;
          r.mark = mark(g, 'p_reticle', r.p.x, r.p.surfaceY - 30, 3, 0.7);
          fnBeat(g, { beat: 'crouch', f, p: r.p });
        }
      } else if (r.stage === 'crouch') {
        glide(f, r.p.x, hoverY - 20, dt, 6);
        if (r.t > h.windup(f.phase >= 2 ? 0.8 : 1.05)) {
          r.stage = 'pounce';
          r.t = 0;
          r.mark?.gone();
          r.mark = undefined;
        }
      } else if (r.stage === 'pounce') {
        f.x = r.p.x;
        f.y = hoverY + (r.p.surfaceY + 4 - hoverY) * Math.min(1, r.t / 0.16);
        if (r.t >= 0.16) {
          r.stage = 'rest';
          r.t = 0;
          if (!r.p.dead && g.inWave()) {
            g.combat.hitPizza(r.p, 1, 'POUNCED!', '#d8d0f0');
            fnBeat(g, { beat: 'pounced', p: r.p });
            if (f.phase >= 2 && !r.p.dead) {
              g.freezePerk(r.p, h.stun(4));
              fnBeat(g, { beat: 'clawed' });
            }
          }
        }
      } else {
        glide(f, f.x, hoverY, dt, 5);
        if (r.t > h.cooldown(f.phase >= 2 ? 0.9 : 1.3)) {
          const next = pickNext(g, r.p);
          race = next ? { p: next, t: 0, stage: 'move', hits: 0 } : null;
        }
      }
    },
    onSmacked: (f, g) => {
      // loose: two smacks during the crouch knock the pounce off
      if (loose) {
        if (race?.stage === 'crouch') {
          race.hits++;
          if (race.hits >= 2) {
            race.mark?.gone();
            race.mark = undefined;
            race.stage = 'rest';
            race.t = 0;
            f.stun(0.8);
            fnBeat(g, { beat: 'knockedOff', f });
          }
        }
        return false;
      }
      strain++;
      fnBeat(g, { beat: 'strain' });
      if (strain >= perBreak(g, f)) {
        strain = 0;
        breaks++;
        fnBeat(g, { beat: 'strained', ch, f, breaks, ankleY: ankleOf(f) });
        if (breaks >= 3) goLoose(f, g);
      }
      return false;
    },
    onDeath: (f, g) => {
      race?.mark?.gone();
      race = null;
      bin.flush();
      if (!g.inWave()) return;
      g.dramatic(1);
      fnBeat(g, { beat: 'died', f });
      leaveArena(g);
    },
  };
};

// ——— 30. THRYM THE FROST KING (boss) ———

/** A pizza frozen solid: no perk, no healing, until the ice thaws or is smacked off. */
interface Ice {
  p: Pizza;
  t: number;
  prop: Prop;
  heal: Pizza['heal'];
}

/** A slot in the ice fortress's walls, from the table's outer edges in towards the middle, and its block. */
export interface Slot {
  x: number;
  side: -1 | 1;
  block: Prop | null;
}

/** A block locked into the sealed fortress's wall (no longer smackable on its own). */
export interface Wall {
  s: Slot;
}

/** The ice creeping from one pizza to its neighbour (0..1 of the way). */
export interface Spread<P = PizzaState> {
  from: P;
  to: P;
  st: { k: number };
}

export type ThrymBeat<F = FootState, P = PizzaState> =
  /** KNEEL BEFORE THE FROST KING!; a heal behind the sealed walls. */
  | { beat: 'enter' }
  | { beat: 'healed'; f: F; n: number }
  /** A pizza frozen solid (FROZEN SOLID!; its ice a little see-through); thawed (THAWED!); his stomp's frost ring. */
  | { beat: 'frozen'; p: P; prop: PropState }
  | { beat: 'thawed'; p: P }
  | { beat: 'stompFrost'; p: P }
  /** A block: frost runs to its slot, it grows, it cracks at the first hit, it's smashed; its crack goes with the
   *  fight (whatever block the slot holds then). */
  | { beat: 'frostRun'; s: Slot }
  | { beat: 'blockUp'; s: Slot }
  | { beat: 'blockHit'; s: Slot }
  | { beat: 'blockSmashed'; s: Slot }
  | { beat: 'crackGone'; s: Slot }
  /** THE FORTRESS IS SEALED!: each block locked into the wall, and the wall's block gone with the fight; the walls
   *  broken or melted (a slot cleared); THE KING IS EXPOSED!. */
  | { beat: 'sealed' }
  | { beat: 'walled'; w: Wall }
  | { beat: 'wallGone'; w: Wall }
  | { beat: 'slotCleared'; s: Slot }
  | { beat: 'exposed' }
  /** Hail: it falls; it lands on ice (THE ICE HOLDS!) or a pizza. */
  | { beat: 'hail' }
  | { beat: 'iceHolds'; p: P }
  | { beat: 'hailHit' }
  /** Fimbulwinter: the ice spreads (its line, drawn as it creeps), and ends. */
  | { beat: 'spread'; sp: Spread<P> }
  | { beat: 'spreadAt'; sp: Spread<P> }
  | { beat: 'spreadEnd'; sp: Spread<P> }
  | { beat: 'died'; f: F };

const thBeat = (g: G, e: ThrymBeat) => g.look.boss('thrym', e);

const thrym = (): Brain<G> => {
  const bin = new Bin();
  let ready = false;
  const ices = new Map<Pizza, Ice>();
  // the fortress: wall slots from the table's outer edges in towards the middle
  let slots: Slot[] = [];
  const build = new Every(3, 3);
  const hail = new Every(4.5, 2);
  const spread = new Every(7, 5);
  let pause = 0;
  let sealed: { key: Prop; healT: number } | null = null;
  let vulnT = 0;

  const melt = (g: G, p: Pizza, quiet = false) => {
    const ice = ices.get(p);
    if (!ice) return;
    ices.delete(p);
    ice.prop.destroy();
    // give healing back (the instance override goes; the prototype's heal shows through)
    delete (p as unknown as { heal?: unknown }).heal;
    if (p.perkFrozenT > 0) p.perkFrozenT = 0.01;
    if (!quiet && !p.dead) thBeat(g, { beat: 'thawed', p });
  };

  const freezeSolid = (g: G, p: Pizza, sec: number) => {
    if (p.dead) return;
    const old = ices.get(p);
    if (old) {
      old.t = Math.max(old.t, sec);
      return;
    }
    const h = heat(g);
    g.freezePerk(p, Math.min(15, sec));
    const heal = p.heal;
    // frozen solid: it can't be healed while the ice holds
    (p as unknown as { heal: Pizza['heal'] }).heal = () => 0;
    const prop = hitProp(g, {
      key: 'p_icecase',
      x: p.x,
      y: p.surfaceY + 6,
      scale: (p.radius * 2.3) / 420,
      // 2 smacks (was 3): with blocks, hail and spreading ice all wanting smacks the fight ran 4–6 minutes
      hits: h.hits(2),
      follow: () => ({ x: p.x, y: p.surfaceY + 6 }),
      // only the front of the pizza: feet stomping on top of it still take the smack
      contains: (px, py) => Math.abs(px - p.x) < p.radius * 1.05 && py > p.surfaceY - 8 && py < p.surfaceY + p.radius * 0.75,
      badgeDy: 70,
      hitSfx: 'sfx_thrym_crack',
      clearSfx: 'sfx_thrym_thaw',
      onClear: () => melt(g, p),
    });
    ices.set(p, { p, t: sec, prop, heal });
    thBeat(g, { beat: 'frozen', p, prop: prop.p });
  };

  const layoutSlots = (g: G) => {
    const n = heat(g).rank === 0 ? 3 : 4;
    const L = 250;
    const R = 1670;
    const inner = 150;
    slots = [];
    for (let i = 0; i < n; i++) {
      const k = i / n;
      slots.push({ x: L + (960 - inner - L) * k + 20, side: -1, block: null });
      slots.push({ x: R - (R - 960 - inner) * k - 20, side: 1, block: null });
    }
  };

  const filled = (side: -1 | 1) => slots.filter((s) => s.side === side && s.block?.alive()).length;

  const BLOCK_Y = 1000;

  const addBlock = (f: Foot, g: G, side: -1 | 1) => {
    const slot = slots.find((s) => s.side === side && !s.block?.alive());
    if (!slot) return;
    const h = heat(g);
    // frost runs along the table edge to the slot, then the block grows
    thBeat(g, { beat: 'frostRun', s: slot });
    g.clock.after(450, () => {
      if (!f.alive || !g.inWave() || sealed) return;
      const block = hitProp(g, {
        key: 'p_iceblock',
        x: slot.x,
        y: BLOCK_Y,
        scale: 0.82,
        hits: h.hits(2),
        r: 80,
        badgeDy: -66,
        label: 'SMASHED!',
        hitSfx: 'sfx_thrym_crack',
        clearSfx: 'sfx_thrym_shatter',
        onHit: () => thBeat(g, { beat: 'blockHit', s: slot }),
        onClear: () => thBeat(g, { beat: 'blockSmashed', s: slot }),
      });
      slot.block = block;
      thBeat(g, { beat: 'blockUp', s: slot });
      bin.add(() => {
        block.destroy();
        thBeat(g, { beat: 'crackGone', s: slot });
      });
      // both walls reach the middle: the fortress is sealed
      if (slots.every((s) => s.block?.alive())) seal(f, g);
    });
  };

  const seal = (f: Foot, g: G) => {
    if (sealed) return;
    const h = heat(g);
    g.banner('THE FORTRESS IS SEALED!', 'Smash the keystone to break it', 'phase');
    thBeat(g, { beat: 'sealed' });
    // the blocks lock into a wall (no longer smackable one by one)
    for (const s of slots) {
      if (s.block) {
        s.block.destroy();
        const w: Wall = { s };
        thBeat(g, { beat: 'walled', w });
        s.block = null;
        bin.add(() => thBeat(g, { beat: 'wallGone', w }));
      }
    }
    for (const p of g.alivePizzas()) freezeSolid(g, p, 30);
    shield(g, f, true);
    const key = hitProp(g, {
      key: 'p_keystone',
      x: 960,
      y: 960,
      scale: 0.72,
      hits: h.hits(6),
      r: 110,
      badgeDy: -120,
      label: 'FORTRESS BROKEN!',
      hitSfx: 'sfx_thrym_keystone',
      clearSfx: 'sfx_thrym_shatter',
      onClear: () => unseal(f, g, true),
    });
    sealed = { key, healT: 0 };
    bin.add(() => key.destroy());
  };

  const unseal = (f: Foot, g: G, broken: boolean) => {
    if (!sealed) return;
    sealed = null;
    for (const s of slots) {
      thBeat(g, { beat: 'slotCleared', s });
      s.block?.destroy();
      s.block = null;
    }
    for (const p of [...ices.keys()]) melt(g, p, true);
    shield(g, f, false);
    pause = 4;
    if (!broken || !f.alive) return;
    const h = heat(g);
    thBeat(g, { beat: 'exposed' });
    f.stun(h.stun(2.5) + 0.5);
    f.vuln = 1.5;
    vulnT = 4;
  };

  return {
    names: ['FROST STOMP', 'HAILSTORM', 'FIMBULWINTER'],
    info: [
      'His stomp freezes a pizza solid (no perk, no healing) while he builds an ice fortress · smash the ice blocks before the walls meet, and smack the ice off a frozen pizza',
      'Hail falls on the pizzas that aren’t frozen · smack each shard as it falls',
      'The ice spreads from pizza to pizza and the walls grow two at a time · smack the ice off and keep the walls down',
    ],
    cards: [
      {
        what: 'His stomp freezes pizzas while he builds an ice fortress',
        hit: 'Smash the ice blocks before the walls meet',
        miss: 'Sealed in, he heals and every pizza freezes: smash the keystone',
        show: [
          { key: 'p_iceblock', label: 'Ice block', hits: (h) => h.hits(2) },
          { key: 'p_icecase', label: 'Frozen pizza', hits: (h) => h.hits(2) },
          { key: 'p_keystone', label: 'Keystone', hits: (h) => h.hits(6) },
        ],
      },
      {
        what: 'Hail falls on the pizzas that aren’t frozen',
        hit: 'Smack each hailstone before it lands',
        miss: 'Hail takes a slice from that pizza',
        show: [
          { key: 'p_hail', label: 'Hailstone', hits: 1 },
          { key: 'p_iceblock', label: 'Ice block', hits: (h) => h.hits(2) },
        ],
      },
      {
        what: 'The ice spreads and the walls grow two blocks at a time',
        hit: 'Smack the ice off pizzas and keep the walls down',
        miss: 'Frozen pizzas lose their perk and can’t be healed',
        show: [
          { key: 'p_icecase', label: 'Frozen pizza', hits: (h) => h.hits(2) },
          { key: 'p_iceblock', label: 'Ice block', hits: (h) => h.hits(2) },
          { key: 'p_hail', label: 'Hailstone', hits: 1 },
        ],
      },
    ],
    upkeep: (f, dt, g) => {
      if (!ready) {
        ready = true;
        layoutSlots(g);
        thBeat(g, { beat: 'enter' });
      }
      // the ice on frozen pizzas: keeps the perk off until it thaws
      for (const [p, ice] of ices) {
        if (p.dead) {
          melt(g, p, true);
          continue;
        }
        ice.t -= dt;
        if (p.perkFrozenT < 0.4) p.perkFrozenT = 0.4;
        if (ice.t <= 0 && !sealed) melt(g, p);
      }
      if (vulnT > 0) {
        vulnT -= dt;
        if (vulnT <= 0) f.vuln = 1;
      }
      // sealed in: he heals slowly behind the walls
      if (sealed && f.alive) {
        sealed.healT += dt;
        if (sealed.healT >= 1) {
          sealed.healT -= 1;
          const heal = Math.min(f.maxHp - f.hp, Math.round(f.maxHp * [0.006, 0.009, 0.01, 0.012, 0.014][heat(g).rank]));
          if (heal > 0) {
            f.hp += heal;
            thBeat(g, { beat: 'healed', f, n: heal });
          }
        }
      }
    },
    update: (f, dt, g) => {
      const h = heat(g);
      if (pause > 0) pause -= dt;

      // ——— the fortress: a block every few seconds (two at a time in Fimbulwinter) ———
      // (a block every 3.6 s on Regular, 4.7 s two at a time in Fimbulwinter; was 3.1 s and 4.1 s)
      build.every = h.cooldown(f.phase >= 3 ? 3.9 : 3);
      if (!sealed && pause <= 0 && build.tick(dt)) {
        const l = filled(-1);
        const r = filled(1);
        if (f.phase >= 3) {
          addBlock(f, g, -1);
          addBlock(f, g, 1);
        } else addBlock(f, g, l < r ? -1 : r < l ? 1 : rng.play() < 0.5 ? -1 : 1);
      }

      // ——— hailstorm: shards fall on pizzas that aren't frozen (ice shrugs them off) ———
      hail.every = h.cooldown(4.2);
      if (f.phase >= 2 && !sealed && hail.tick(dt)) {
        const p = rnd(g.alivePizzas().filter((q) => !ices.has(q))) ?? rnd(g.alivePizzas());
        if (p) {
          thBeat(g, { beat: 'hail' });
          laneFall(
            g,
            p,
            {
              key: 'p_hail',
              scale: 0.85,
              warn: h.windup(0.6),
              fall: h.windup(1.5),
              halfW: 75,
              halfH: 105,
              color: 0x9ad8ff,
              label: 'SHATTERED!',
              onLand: (q) => {
                if (ices.has(q)) {
                  thBeat(g, { beat: 'iceHolds', p: q });
                  return;
                }
                g.combat.hitPizza(q, h.slices(1), 'HAIL!', '#bfe8ff');
                thBeat(g, { beat: 'hailHit' });
              },
            },
            bin,
          );
        }
      }

      // ——— Fimbulwinter: the ice creeps to a neighbour ———
      spread.every = h.cooldown(7);
      if (f.phase >= 3 && !sealed && ices.size && spread.tick(dt)) {
        const from = rnd([...ices.keys()]);
        const ps = lanePizzas(g);
        const i = from ? ps.indexOf(from) : -1;
        const to = rnd([ps[i - 1], ps[i + 1]].filter((q): q is Pizza => !!q && !ices.has(q)));
        if (from && to) {
          const sp: Spread = { from, to, st: { k: 0 } };
          thBeat(g, { beat: 'spread', sp });
          g.clock.tween({
            targets: sp.st,
            k: 1,
            duration: 1400,
            onUpdate: () => thBeat(g, { beat: 'spreadAt', sp }),
            onComplete: () => {
              thBeat(g, { beat: 'spreadEnd', sp });
              if (f.alive && g.inWave() && !to.dead && ices.has(from)) freezeSolid(g, to, h.stun(7));
            },
          });
        }
      }
    },
    // his stomp freezes instead of taking slices: the stomp's slice loss is skipped once, right now
    onStomp: (_f, p, g) => {
      if (p.dead) return;
      freezeSolid(g, p, heat(g).stun(9));
      thBeat(g, { beat: 'stompFrost', p });
      const own = p as unknown as { takeSlices?: Pizza['takeSlices'] };
      own.takeSlices = () => {
        delete own.takeSlices;
        return [];
      };
      g.clock.after(0, () => delete own.takeSlices);
    },
    onDeath: (f, g) => {
      unseal(f, g, false);
      bin.flush();
      for (const p of [...ices.keys()]) melt(g, p, true);
      if (!g.inWave()) return;
      g.dramatic(1.4);
      thBeat(g, { beat: 'died', f });
    },
  };
};

// ——— 31. JÖRMUNGANDR (mini-boss): src/core/bosses/jormungandr.ts ———

// ——— 32. SURTR THE FIRE GIANT (boss) ———

/** Phase names by how many phases this heat gives him: the sword is always the last. */
function surtrNames(n: number): string[] {
  const mid = ['THE BRIDGE BURNS', 'TWILIGHT OF THE GODS', 'TWILIGHT OF THE GODS'];
  return ['MUSPEL FIRE', ...mid.slice(0, Math.max(0, n - 2)), 'SWORD OF RAGNARÖK'];
}

const SURTR_INFO: Record<string, string> = {
  'MUSPEL FIRE': 'Sets a pizza alight (it loses a slice every 4 s) and hurls fireballs · smack out the flames and the fireballs as they fall',
  'THE BRIDGE BURNS': 'Fire runs along the bridge towards a pizza and sets it alight · smack the running flame before it gets there',
  'TWILIGHT OF THE GODS': 'Fire and fireballs come faster · keep the flames out',
  'SWORD OF RAGNARÖK': 'He raises his sword to sweep the table · fire your signature move (or Peel Slam) the moment the sword flashes',
};

/** Each phase's intro card, by phase name (as the names above, so the sword is always the last card). */
const SURTR_CARDS: Record<string, PhaseCard> = {
  'MUSPEL FIRE': {
    what: 'He sets a pizza alight and hurls fireballs',
    hit: 'Smack out the flames and each fireball as it falls',
    miss: 'A burning pizza loses a slice every 4 s; fireballs scorch one',
    show: [
      { key: 'p_pizzaflame', label: 'Flames', hits: (h) => h.hits(3) },
      { key: 'p_fireball', label: 'Fireball', hits: 1 },
    ],
  },
  'THE BRIDGE BURNS': {
    what: 'Fire runs along the bridge towards a pizza',
    hit: 'Stamp out the running flame before it gets there',
    miss: 'It sets that pizza alight too',
    show: [
      { key: 'p_fuse', label: 'Running flame', hits: 1 },
      { key: 'p_pizzaflame', label: 'Flames', hits: (h) => h.hits(3) },
      { key: 'p_fireball', label: 'Fireball', hits: 1 },
    ],
  },
  'TWILIGHT OF THE GODS': {
    what: 'Fire and fireballs come faster',
    hit: 'Keep the flames out and the fireballs off',
    miss: 'Burning pizzas lose a slice every 4 s',
    show: [
      { key: 'p_fireball', label: 'Fireball', hits: 1 },
      { key: 'p_fuse', label: 'Running flame', hits: 1 },
      { key: 'p_pizzaflame', label: 'Flames', hits: (h) => h.hits(3) },
    ],
  },
  'SWORD OF RAGNARÖK': {
    what: 'He raises his sword to sweep the whole table',
    hit: 'Fire your peel (or Peel Slam) the moment the sword flashes',
    miss: 'The sweep takes slices from every pizza',
    show: [
      { key: 'p_sword', label: 'Wait for the flash', watch: true },
      { key: 'p_pizzaflame', label: 'Flames', hits: (h) => h.hits(3) },
    ],
  },
};

/** Seconds the counter window stays open, by heat (Mild … Inferno). */
const WINDOW = [1.0, 0.72, 0.56, 0.46, 0.38];
/** Slices the sweep takes from every pizza, by heat; Mild and Regular never take the last one. */
const SWEEP = [1, 2, 2, 3, 3];

/** Where the sword rises: its hilt, in the middle of the table; the ring and rune sit on the blade. */
export const SWORD_X = 960;
export const SWORD_Y = 790;

/** A burning pizza: its flames (the prop) and the seconds to its next lost slice. */
export interface Burn {
  prop: Prop | null;
  t: number;
}

/** The sword of Ragnarök while it's up: raising (a ring closing on the rune) or its counter window open. */
export interface Sword {
  stage: 'raise' | 'window' | 'done';
  t: number;
  open: number;
  early: boolean;
  countered: boolean;
  lane: { release(): void } | null;
}

/** The bridge burning: a running flame heading for a pizza along the bridge (`x`), from `fromX`. */
export interface Fuse {
  fromX: number;
  y: number;
  st: { x: number };
}

export type SurtrBeat<F = FootState, P = PizzaState> =
  /** RAGNARÖK HAS COME!; THE FIRE GOES OUT!; the sword's roar as the last phase begins. */
  | { beat: 'enter' }
  | { beat: 'died'; f: F }
  | { beat: 'roar' }
  /** Embers gather on a pizza (its reticle, tinted); it's set alight (its glow, then ALIGHT!); a smack on its flames;
   *  each step it burns (its glow follows it); a burn takes a slice; doused (FLAMES OUT! when `loud`). */
  | { beat: 'embers'; p: P; m: MarkHandle['m'] }
  | { beat: 'glow'; b: Burn; p: P }
  | { beat: 'alight'; b: Burn; p: P }
  | { beat: 'flameHit'; p: P }
  | { beat: 'burnTick'; b: Burn; p: P; dt: number }
  | { beat: 'burnHit' }
  | { beat: 'doused'; b: Burn; p: P; loud: boolean }
  /** A fireball falls; it lands. */
  | { beat: 'fireball' }
  | { beat: 'scorched' }
  /** THE BRIDGE BURNS: the running flame (its trail as it runs); stamped out or arrived (the trail fades); gone with the
   *  fight. */
  | { beat: 'fuse'; fu: Fuse; p: P }
  | { beat: 'fuseAt'; fu: Fuse }
  | { beat: 'fuseEnd'; fu: Fuse; ms: number }
  | { beat: 'fuseGone'; fu: Fuse }
  /** THE SWORD RISES! (`how`: what the caption says to do; the rune shows for a peel that can't be fired); the ring
   *  closing each step (`k`); TOO EARLY!; the window opens (NOW!); open each step; parried (it shatters); gone; the
   *  sweep. */
  | { beat: 'swordUp'; s: Sword; pressable: boolean; how: string }
  | { beat: 'raising'; s: Sword; k: number }
  | { beat: 'tooEarly'; s: Sword }
  | { beat: 'window'; s: Sword }
  | { beat: 'windowOpen'; s: Sword }
  | { beat: 'parried'; s: Sword }
  | { beat: 'swordShatter'; s: Sword }
  | { beat: 'swordGone'; s: Sword }
  | { beat: 'sweep' };

const suBeat = (g: G, e: SurtrBeat) => g.look.boss('surtr', e);

const surtr = (): Brain<G> => {
  const bin = new Bin();
  let ready = false;
  let n = 4;
  const burning = new Map<Pizza, Burn>();
  const fireball = new Every(4, 2.5);
  const fuse = new Every(8, 4);
  const swordT = new Every(12, 4);
  let sword: Sword | null = null;
  let vulnT = 0;

  const douse = (g: G, p: Pizza, quiet = false) => {
    const b = burning.get(p);
    if (!b) return;
    burning.delete(p);
    b.prop?.destroy();
    suBeat(g, { beat: 'doused', b, p, loud: !quiet && !p.dead });
  };

  const ignite = (g: G, p: Pizza) => {
    if (p.dead || burning.has(p)) return;
    const h = heat(g);
    const b: Burn = { prop: null, t: 4 };
    suBeat(g, { beat: 'glow', b, p });
    const prop = hitProp(g, {
      key: 'p_pizzaflame',
      x: p.x,
      y: p.surfaceY + 10,
      scale: (p.radius * 2.1) / 360,
      hits: h.hits(3),
      follow: () => ({ x: p.x, y: p.surfaceY - 20 }),
      contains: (px, py) => Math.abs(px - p.x) < p.radius * 1.05 && py > p.surfaceY - 150 && py < p.surfaceY + p.radius * 0.7,
      badgeDy: -150,
      hitSfx: 'sfx_surtr_douse',
      clearSfx: 'sfx_surtr_douse',
      onHit: () => suBeat(g, { beat: 'flameHit', p }),
      onClear: () => douse(g, p),
    });
    b.prop = prop;
    burning.set(p, b);
    suBeat(g, { beat: 'alight', b, p });
    bin.add(() => douse(g, p, true));
  };

  /** Each phase sets one pizza alight (the one with the most slices, so it has the most to lose). */
  const lightOne = (f: Foot, g: G) => {
    const ps = g.alivePizzas().filter((p) => !burning.has(p));
    if (!ps.length) return;
    const p = ps.reduce((b, q) => (q.slices > b.slices ? q : b));
    // embers gather first
    const m = mark(g, 'p_reticle', p.x, p.surfaceY - 30, 0.9, 0.75);
    suBeat(g, { beat: 'embers', p, m: m.m });
    g.clock.after(900, () => f.alive && g.inWave() && ignite(g, p));
  };

  const finishSword = (g: G) => {
    for (const o of g.feet) if (o.type.id === 'surtr') o.brain.swordWindow = false;
    if (!sword) return;
    const s = sword;
    sword = null;
    s.lane?.release();
    suBeat(g, { beat: 'swordGone', s });
  };

  const startSword = (f: Foot, g: G) => {
    const h = heat(g);
    const lane = takeLane(g, f, lanePizzas(g)[Math.floor(lanePizzas(g).length / 2)] ?? null);
    // the sword rises up through the target circle, so the flash and the ring are one tell
    const s: Sword = { stage: 'raise', t: h.windup(2.2), open: 0, early: false, countered: false, lane };
    sword = s;
    bin.add(() => finishSword(g));
    // the runes charge the peel, so the counter is always in hand (abilities that fire themselves can't
    // be timed: those peels strike the rune instead)
    const t = g.ability?.kind;
    const pressable = !g.ability || t === 'active';
    const charged = pressable && g.run.super < 1;
    if (charged) g.run.super = 1;
    const how = !pressable ? 'STRIKE THE RUNE WHEN THE SWORD FLASHES' : charged ? 'THE RUNES CHARGE YOUR PEEL: FIRE IT ON THE FLASH' : 'FIRE YOUR PEEL ON THE FLASH';
    suBeat(g, { beat: 'swordUp', s, pressable, how });
    // passive peels: the rune can be struck only while the window is open
    g.addClickable({
      x: SWORD_X,
      y: SWORD_Y - 190,
      r: 110,
      priority: 3,
      alive: () => sword === s && s.stage === 'window' && !pressable,
      hit: () => {
        if (sword === s) counter(f, g);
      },
    });
  };

  const counter = (f: Foot, g: G) => {
    if (!sword || sword.countered) return;
    sword.countered = true;
    const h = heat(g);
    g.banner('PARRIED!', 'The sword shatters', 'clear');
    suBeat(g, { beat: 'parried', s: sword });
    g.dramatic(0.8);
    suBeat(g, { beat: 'swordShatter', s: sword });
    finishSword(g);
    if (f.alive) {
      g.combat.damageFoot(f, Math.round(f.maxHp * 0.06), 'SWORD BROKEN!');
      f.stun(h.stun(3) + 0.5);
      f.vuln = 1.5;
      vulnT = 4;
    }
  };

  const sweep = (f: Foot, g: G) => {
    const h = heat(g);
    suBeat(g, { beat: 'sweep' });
    const spare = h.rank <= 1;
    lanePizzas(g).forEach((p, i) => g.clock.after(80 + i * 110, () => f.alive && g.inWave() && hitSoft(g, p, SWEEP[h.rank], 'SWEPT!', '#ff7a1a', spare)));
  };

  return {
    get names() {
      return surtrNames(n);
    },
    get info() {
      return surtrNames(n).map((k) => SURTR_INFO[k]);
    },
    get cards() {
      return surtrNames(n).map((k) => SURTR_CARDS[k]);
    },
    setPhases: (k) => {
      n = k;
    },
    onPhase: (f, ph, g) => {
      n = g.bossPhases();
      // each phase sets another pizza alight
      lightOne(f, g);
      if (ph === n) {
        // the first raise waits for the phase banner to go, so the banner never sits over the ring
        swordT.t = heat(g).rank === 0 ? 5.2 : 4.2;
        suBeat(g, { beat: 'roar' });
      }
    },
    upkeep: (f, dt, g) => {
      if (!ready) {
        ready = true;
        n = g.bossPhases();
        suBeat(g, { beat: 'enter' });
        g.clock.after(1200, () => f.alive && lightOne(f, g));
      }
      if (vulnT > 0) {
        vulnT -= dt;
        if (vulnT <= 0) f.vuln = 1;
      }
      // burning pizzas lose a slice every 4 s until the flames are smacked out (Mild spares the last one)
      for (const [p, b] of burning) {
        if (p.dead) {
          douse(g, p, true);
          continue;
        }
        suBeat(g, { beat: 'burnTick', b, p, dt });
        b.t -= dt;
        if (b.t <= 0) {
          b.t = 4;
          hitSoft(g, p, 1, 'BURNING!', '#ff8a3d', heat(g).rank === 0);
          suBeat(g, { beat: 'burnHit' });
        }
      }
      // the sword's ring and its window run even if he's stunned mid-raise
      if (sword) {
        const s = sword;
        s.t -= dt;
        const h = heat(g);
        if (s.stage === 'raise') {
          // a ring closes on the target circle: when it lands, the sword flashes and the window opens
          const total = h.windup(2.2);
          const k = Math.max(0, Math.min(1, 1 - s.t / total));
          suBeat(g, { beat: 'raising', s, k });
          // fired too soon: the meter's spent and the sweep comes anyway
          if (g.clock.now - g.peel.lastSlam < 0.05 && !s.early && s.t < total - 0.2) {
            s.early = true;
            suBeat(g, { beat: 'tooEarly', s });
          }
          if (s.t <= 0) {
            s.stage = 'window';
            s.t = WINDOW[h.rank];
            // the window is open (the dev bot and tests read this)
            f.brain.swordWindow = true;
            s.open = g.clock.now;
            suBeat(g, { beat: 'window', s });
          }
        } else if (s.stage === 'window') {
          suBeat(g, { beat: 'windowOpen', s });
          if (!s.early && g.peel.lastSlam >= s.open - 0.02) counter(f, g);
          else if (s.t <= 0) {
            s.stage = 'done';
            finishSword(g);
            if (f.alive && g.inWave()) sweep(f, g);
          }
        }
      }
    },
    update: (f, dt, g) => {
      const h = heat(g);
      // fireballs: all phases (slower once the sword's out)
      // (phase 1: every 5 s, was 4: with a pizza already burning, Regular tables ran dry before phase 2)
      fireball.every = h.cooldown(f.phase >= n ? 6 : f.phase >= 3 ? 3.2 : 5);
      if (!sword && fireball.tick(dt)) {
        const p = rnd(g.alivePizzas());
        if (p) {
          suBeat(g, { beat: 'fireball' });
          laneFall(
            g,
            p,
            {
              key: 'p_fireball',
              scale: 0.8,
              warn: h.windup(0.6),
              fall: h.windup(1.5),
              halfW: 75,
              halfH: 100,
              spin: 0,
              color: 0xff7a1a,
              label: 'PUT OUT!',
              onLand: (q) => {
                g.combat.hitPizza(q, h.slices(1), 'SCORCHED!', '#ff8a3d');
                suBeat(g, { beat: 'scorched' });
              },
            },
            bin,
          );
        }
      }
      // the bridge burns: a running flame heads for a pizza (middle phases)
      fuse.every = h.cooldown(f.phase >= 3 && f.phase < n ? 6.5 : 8);
      if (f.phase >= 2 && f.phase < n && fuse.tick(dt)) {
        const p = rnd(g.alivePizzas().filter((q) => !burning.has(q)));
        if (p) {
          const fromX = p.x < 960 ? -60 : 1980;
          const st = { x: fromX };
          const speed = [240, 300, 340, 380, 420][h.rank];
          const dur = (Math.abs(p.x - fromX) / speed) * 1000;
          const y = 760;
          let done = false;
          const fu: Fuse = { fromX, y, st };
          suBeat(g, { beat: 'fuse', fu, p });
          const tw = g.clock.tween({
            targets: st,
            x: p.x,
            duration: dur,
            onUpdate: () => suBeat(g, { beat: 'fuseAt', fu }),
            onComplete: () => {
              if (done) return;
              done = true;
              prop.destroy();
              suBeat(g, { beat: 'fuseEnd', fu, ms: 400 });
              if (f.alive && g.inWave() && !p.dead) ignite(g, p);
            },
          });
          const prop = hitProp(g, {
            key: 'p_fuse',
            x: fromX,
            y,
            scale: 0.8,
            hits: 1,
            r: 85,
            follow: () => ({ x: st.x, y: y - 10 }),
            badgeDy: -80,
            label: 'STAMPED OUT!',
            clearSfx: 'sfx_surtr_douse',
            onClear: () => {
              done = true;
              tw.remove();
              suBeat(g, { beat: 'fuseEnd', fu, ms: 300 });
            },
          });
          bin.add(() => {
            done = true;
            tw.remove();
            prop.destroy();
            suBeat(g, { beat: 'fuseGone', fu });
          });
        }
      }
      // the sword: last phase
      swordT.every = h.cooldown(12);
      if (f.phase >= n && !sword && swordT.tick(dt)) startSword(f, g);
    },
    onDeath: (f, g) => {
      finishSword(g);
      bin.flush();
      for (const p of [...burning.keys()]) douse(g, p, true);
      if (!g.inWave()) return;
      g.dramatic(1.5);
      suBeat(g, { beat: 'died', f });
    },
  };
};

export const ACT8: Record<string, () => Brain<G>> = { fenrir, thrym, surtr };
