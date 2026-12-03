// King Leonidas's nemesis at the Hot Gates (src/game/nemesis.ts), in the core (docs/core-split-plan.md, stage 6): the
// Immortal Brute (mini, wave 83) and Xerxes (wave 85), met only with King Leonidas (or Leonidas, Hot Gates) equipped.
// Each is a brain with the `Game` as its arena: its moves are timelines on the game clock, its props core clickables,
// its outcomes commands on the game; each moment it names is a beat (`BruteBeat`, `XerxesBeat` below) whose
// choreography is src/game/view/bosses/leonidas.ts. Shared helpers are src/core/bosses/kit.ts and nzkit.ts, the bin
// src/core/bosses/act2b.ts's; props are in src/content/props/leonidas.ts and the arenas in
// src/content/art/scene-immortalbrute.ts (the Brute's) and scene-xerxes.ts (Xerxes's), which hear their beats. The
// horde's adds are the Persian army's own Immortal Sandals and the war elephants are Persian Elephant Feet.
//
// Choices the spec left open (numbers are Regular; heat() scales them):
// - The Immortal Brute: THE IMMORTAL HORDE (a war horn and 4 Immortal Sandals march in; while two or more stand he
//   can't be hurt (a DENIED! breaks it for 4 s, but he calls another Immortal every ~1.2 s he goes unhit); no new horde while any stand, and once the last falls he's open for a gap of 8 s,
//   7 s in phase 2, 6 s in phase 3, scaled by heat and a quarter shorter in NO RETREAT, before the next; he rises to
//   the top of a random lane and holds there, still, while the horde marches in and for as long as any stand), DEVOUR (every 12 s while the horde stands
//   he hooks an Immortal on his chain for 1.8 s: kill it first or he eats it for 6% of his health, 8% in phase 3,
//   more on hotter heats), BLADE ON A CHAIN (from phase 2, every 9 s he whirls his blade over a
//   pair of neighbouring pizzas for 2.6 s; 3 smacks snag the chain, stunning him 2 s for 5% of his health, or it slams
//   a slice off both) and NO RETREAT (phase 3: both, a quarter faster). 1 phase on Mild, 2 on Regular and Hot, 3 above.
// - Xerxes: ARROW STORM (the sky goes dark and volleys fall on 3 pizzas in turn; bat each away or it takes a slice),
//   WAR RHINO (every 11 s a rhino paws the ground at the top of a lane for 2.8 s; 3 smacks turn it, or it charges
//   down the lane for 2 slices and scatters the feet in its way) and WAR ELEPHANTS (every 18 s two Persian Elephant
//   Feet stomp in and a golden ward makes him untouchable while they stand, 14 s at most). Mild: arrows, elephants;
//   Regular and Hot: arrows, rhino, elephants; Extra Hot and up add THE GOD-KING (all three in turn, faster).
//
// One thing the view still decides, handed over as it always was (the plan doc's debt): the war rhino jolts where it's
// hit on a Phaser tween of its place (`PropState.at`, on the 'rhinoUp' beat).
//
// Gameplay randomness is rng.play (through the kit's `rnd`), in the order it always drew; cosmetic randomness is the
// view's.

import { HEAT_BY_ID } from '../../data/difficulty';
import { save } from '../../systems/save';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import { rng } from '../rng';
import { Bin } from './act2b';
import type { FightGame } from './beats';
import { type Brain, type PhaseCard, Every } from './brain';
import { type PropState, bossMove, dropOn, heat, hitProp, rnd, shield } from './kit';
import { SAFE_TOP, enterArena, entrance, hitSoft, leaveArena, once } from './nzkit';

type G = FightGame;
type Foot = FootState;

/** The pizzas left to right. */
const lanePizzas = (g: G) => [...g.alivePizzas()].sort((p, q) => p.x - q.x);

/** His next boast (the view says when, and what: a cosmetic draw, as it always was). */
export interface Taunt {
  next: number;
  /** The line the view picked (the arena hears it: a bribe glints the gold). */
  line?: string;
}

// ——— THE IMMORTAL BRUTE (mini-boss, wave 83) ———

/** BLADE ON A CHAIN: where it whirls, how long, when it began, whether it still whirls, and whose chain it's on. */
export interface Whirl<F = FootState> {
  f: F;
  x: number;
  y: number;
  sec: number;
  t0: number;
  live: boolean;
}

/** DEVOUR: the Immortal on his hook, how long it has and when it began. */
export interface Hook<F = FootState> {
  f: F;
  victim: F;
  sec: number;
  t0: number;
}

export type BruteBeat<F = FootState> =
  /** The war horn (the Goat Path's torch column surges); THE HORDE MARCHES!. */
  | { beat: 'horn'; f: F }
  | { beat: 'marches'; f: F }
  /** WHIRL! (the Goat Path's trees thrash at `w.x`); its chain drawn; the blade on it (it spins, with a countdown);
   *  done (snagged, slammed or the fight's over); snagged; CLEAVED! where it slams down. */
  | { beat: 'whirl'; w: Whirl<F> }
  | { beat: 'whirlUp'; w: Whirl<F> }
  | { beat: 'blade'; w: Whirl<F>; prop: PropState }
  | { beat: 'whirlEnd'; w: Whirl<F> }
  | { beat: 'snagged'; f: F }
  | { beat: 'cleave'; x: number; y: number }
  /** FEED ME! (a cold gust through the Goat Path); the hook on an Immortal (its chain and countdown); let go;
   *  swallowed (its puff and ring, then the gulp and DEVOURED!). */
  | { beat: 'feed'; f: F }
  | { beat: 'hook'; h: Hook<F> }
  | { beat: 'unhook'; h: Hook<F> }
  | { beat: 'gulp'; f: F; victim: F }
  | { beat: 'devoured'; f: F }
  /** DENIED! SHIELD DOWN!; an Immortal called out of the smoke (RISE!); HE'S OPEN!; his roar on a new phase. */
  | { beat: 'denied'; f: F }
  | { beat: 'rise'; f: F }
  | { beat: 'open'; f: F }
  | { beat: 'roar' }
  /** The horde breaks: he shatters (the slow motion is the core's: `g.dramatic`). */
  | { beat: 'death'; f: F };

const bb = (g: G, e: BruteBeat) => g.look.boss('immortalbrute', e);

const immortalbrute = (): Brain<G> => {
  const bin = new Bin();
  const start = once();
  /** Seconds until the next horde (it only runs while no Immortal stands); the first comes 1.5 s in. */
  let gapT = 1.5;
  const bladeT = new Every(9, 3);
  let horde: Foot[] = [];
  /** DENIED!: seconds his shield stays down, and how long he's gone unhit meanwhile (he calls an Immortal if too long). */
  let exposedT = 0;
  let idleT = 0;
  let lastHp = 0;
  let whirling = false;
  /** Immortals were standing last frame (so the moment the last one falls opens the gap). */
  let held = false;
  /** Seconds he stays at the top of the lane he summoned from. */
  let pauseT = 0;
  /** DEVOUR: seconds to the next Immortal he hooks and eats, and the one on the hook now. */
  let devourT = 6;
  let hooked: { victim: Foot; end: () => void } | null = null;
  /** Every Immortal on the table: the horde and the ones that stepped back out of the smoke. */
  const standing = (g: G) => g.feet.filter((o) => o.alive && o.type.id === 'immortal').length;

  const march = (f: Foot, g: G) => {
    const h = heat(g);
    bb(g, { beat: 'horn', f });
    bb(g, { beat: 'marches', f });
    const n = f.phase >= 2 ? h.adds(2) : h.adds(3);
    // he rises to the top of a lane and holds there, horn up, while they march in
    const ps = g.alivePizzas();
    const lane = rnd(ps.filter((p) => p !== f.target)) ?? rnd(ps);
    if (lane) {
      f.target = lane;
      f.laneX = null;
    }
    f.pinned = true;
    pauseT = 1.6 + n * 0.35;
    for (let i = 0; i < n; i++) {
      g.clock.after(i * 350, () => {
        if (!f.alive || !g.inWave()) return;
        const t = g.waves.spawn('immortal', rnd(g.alivePizzas()) ?? null);
        if (t) horde.push(t);
      });
    }
  };

  const whirl = (f: Foot, g: G) => {
    const h = heat(g);
    const ps = lanePizzas(g);
    if (!ps.length) return;
    const i = Math.floor(rng.play() * Math.max(1, ps.length - 1));
    const pair = ps.slice(i, i + 2);
    const x = pair.reduce((s, p) => s + p.x, 0) / pair.length;
    const y = SAFE_TOP + 200;
    const sec = h.windup(f.phase >= 3 ? 2.1 : 2.6);
    const w: Whirl = { f, x, y, sec, t0: g.clock.now, live: true };
    whirling = true;
    bb(g, { beat: 'whirl', w });
    bb(g, { beat: 'whirlUp', w });
    const prop = hitProp(g, {
      key: 'p_lx_blade',
      x,
      y,
      scale: 0.55,
      hits: h.hits(3),
      r: 110,
      sec,
      badgeDy: -100,
      label: 'SNAGGED!',
      hitSfx: 'sfx_immortalbrute_snag',
      clearSfx: 'sfx_immortalbrute_snag',
      onClear: () => {
        end();
        if (!f.alive) return;
        f.stun(h.stun(2));
        g.combat.damageFoot(f, f.maxHp * 0.05);
        bb(g, { beat: 'snagged', f });
      },
      onFail: () => {
        end();
        if (!g.inWave() || !f.alive) return;
        bb(g, { beat: 'cleave', x, y: pair[0].surfaceY - 30 });
        for (const p of pair) if (!p.dead) hitSoft(g, p, 1, 'CLEAVED!', '#c9c4bc');
      },
    });
    bb(g, { beat: 'blade', w, prop: prop.p });
    const end = () => {
      w.live = false;
      whirling = false;
      bb(g, { beat: 'whirlEnd', w });
      forget();
    };
    const forget = bin.add(() => {
      w.live = false;
      whirling = false;
      bb(g, { beat: 'whirlEnd', w });
      prop.destroy();
    });
  };

  // DEVOUR: now and then he hooks one of his own Immortals on his chain and drags it in; kill it first, or he
  // eats it and heals (a little more on hotter heats, more again in NO RETREAT)
  const devour = (f: Foot, g: G) => {
    const h = heat(g);
    const victim = rnd(g.feet.filter((o) => o.alive && o.type.id === 'immortal'));
    if (!victim) return;
    const sec = h.windup(1.8);
    const hk: Hook = { f, victim, sec, t0: g.clock.now };
    bb(g, { beat: 'feed', f });
    victim.brain.hooked = 1;
    bb(g, { beat: 'hook', h: hk });
    const end = () => {
      bb(g, { beat: 'unhook', h: hk });
      if (victim.alive) victim.brain.hooked = 0;
      hooked = null;
      forget();
    };
    const forget = bin.add(() => bb(g, { beat: 'unhook', h: hk }));
    hooked = { victim, end };
    g.clock.after(sec * 1000, () => {
      if (!hooked || hooked.victim !== victim) return;
      end();
      if (!f.alive || !g.inWave()) return;
      if (!victim.alive) return;
      // dragged in and swallowed: it doesn't step back out of the smoke
      victim.brain.returned = 1;
      bb(g, { beat: 'gulp', f, victim });
      victim.die();
      const heal = (f.maxHp * (f.phase >= 3 ? 0.08 : 0.06)) / h.cooldown(1);
      f.hp = Math.min(f.maxHp, f.hp + heal);
      bb(g, { beat: 'devoured', f });
    });
  };

  return {
    names: ['THE IMMORTAL HORDE', 'BLADE ON A CHAIN', 'NO RETREAT'],
    info: [
      'Waves of Immortals march in, and he can’t be hurt while two or more stand · Beat his Immortals, then hit him',
      'He whirls his blade on a chain over two pizzas · Smack the blade to snag the chain before it slams down',
      'The horde and the blade both come faster · Thin the horde and snag every whirl',
    ],
    cards: [
      {
        what: 'Immortals march in and guard him while two or more stand',
        hit: 'Beat his Immortals, then hit him while he’s open',
        miss: 'He hooks an Immortal you leave standing and eats it to heal',
        show: [
          { key: '@foot:immortal', label: 'Immortal' },
          { key: '@boss', label: 'Him, once open' },
        ],
      },
      {
        what: 'He whirls his blade on a chain over two pizzas',
        hit: 'Smack the blade to snag the chain before it slams down',
        miss: 'It slams down and both pizzas lose a slice',
        show: [
          { key: 'p_lx_blade', label: 'Whirling blade', hits: (h) => h.hits(3) },
          { key: '@foot:immortal', label: 'Immortal' },
        ],
      },
      {
        what: 'The horde and the whirling blade both come faster',
        hit: 'Thin the horde, then snag every whirl',
        miss: 'Both pizzas under the blade lose a slice',
        show: [
          { key: 'p_lx_blade', label: 'Whirling blade', hits: (h) => h.hits(3) },
          { key: '@foot:immortal', label: 'Immortal' },
          { key: '@boss', label: 'Him, once open' },
        ],
      },
    ],
    upkeep(f, dt, g) {
      start(() => {
        // while he stands, the only feet that come are his own Immortals
        g.spawnsPaused = true;
        enterArena(g, 'immortalbrute');
        entrance(g, f, { sfx: 'sfx_immortalbrute_enter', quip: 'NO ONE LEAVES THE PASS.', color: '#e8e4dc', flash: [255, 150, 90], ring: 0xc9c4bc, delay: 400, ms: 800 });
      });
      horde = horde.filter((o) => o.alive);
      // he holds the top of his lane, still, while the horde marches in and for as long as any Immortal stands;
      // only once they're all down does he come for the pizzas
      if (pauseT > 0) pauseT -= dt;
      const hold = pauseT > 0 || standing(g) > 0;
      if (hold !== f.pinned) f.pinned = hold;
      // killed it before he could reel it in
      if (hooked && !hooked.victim.alive) {
        hooked.end();
        // DENIED!: his shield breaks for 4 s. He stays put and roars, and every few seconds he goes unhit (by a
        // smack or an ability) he calls another Immortal out of the smoke
        bb(g, { beat: 'denied', f });
        exposedT = 4;
        idleT = 0;
        lastHp = f.hp;
      }
      if (exposedT > 0) {
        exposedT -= dt;
        if (f.hp < lastHp) idleT = 0;
        else idleT += dt;
        lastHp = f.hp;
        if (idleT >= heat(g).cooldown(1.2) && exposedT > 0) {
          idleT = 0;
          const t = g.waves.spawn('immortal', rnd(g.alivePizzas()) ?? null);
          if (t) {
            horde.push(t);
            bb(g, { beat: 'rise', f });
          }
        }
      }
      // the horde guards him while two or more of them stand (no time limit), unless a DENIED! broke the shield
      const want = horde.length >= 2 && exposedT <= 0;
      if (want !== f.shielded && !f.puppet) shield(g, f, want);
    },
    onPhase(_f, ph, g) {
      bb(g, { beat: 'roar' });
      if (ph >= 2) bladeT.t = 2;
    },
    update(f, dt, g) {
      const h = heat(g);
      const fast = f.phase >= 3 ? 0.75 : 1;
      // no new horde while any Immortal stands; once the last falls, a gap in which he's open to smacks
      // (longer on milder heats and in his first phase), then the war horn
      const up = standing(g) > 0;
      if (up) held = true;
      else if (held) {
        held = false;
        gapT = h.cooldown((f.phase >= 3 ? 6 : f.phase >= 2 ? 7 : 8) * fast);
        bb(g, { beat: 'open', f });
      }
      // DEVOUR, while the horde stands (not while he's whirling or holding the lane)
      if (up && !hooked && !whirling && pauseT <= 0) {
        devourT -= dt;
        if (devourT <= 0) {
          devourT = h.cooldown(12 * fast);
          devour(f, g);
        }
      }
      if (!up) {
        gapT -= dt;
        if (gapT <= 0) {
          // long enough for the horde to step in (one every 0.35 s); if none could, the horn sounds again
          gapT = 3;
          march(f, g);
        }
      }
      // his blade only comes once the horde is down
      if (f.phase >= 2 && !whirling && !up) {
        bladeT.every = h.cooldown(9 * fast);
        if (bladeT.tick(dt)) whirl(f, g);
      }
    },
    onDeath(f, g) {
      hooked = null;
      g.spawnsPaused = false;
      bin.flush();
      for (const o of horde) if (o.alive) o.die();
      horde = [];
      g.dramatic(1);
      bb(g, { beat: 'death', f });
      leaveArena(g);
    },
  };
};

// ——— XERXES (boss, wave 85) ———

type XMove = 'arrows' | 'rhino' | 'elephants' | 'godking';

const XINFO: Record<XMove, [string, string]> = {
  arrows: ['ARROW STORM', 'The sky goes dark and volleys of arrows fall on your pizzas · Smack each volley away before it lands'],
  rhino: ['WAR RHINO', 'A war rhino paws the ground at the top of a lane, then charges · Smack it until it turns'],
  elephants: ['WAR ELEPHANTS', 'War elephants stomp in and a golden ward guards him while they stand · Beat the elephants, then hit him'],
  godking: ['THE GOD-KING', 'Arrows, the rhino and the elephants in turn, faster · Answer each one as it comes'],
};

const XPLAN: Record<number, XMove[]> = {
  2: ['arrows', 'elephants'],
  3: ['arrows', 'rhino', 'elephants'],
  4: ['arrows', 'rhino', 'elephants', 'godking'],
};
const xplan = (n: number): XMove[] => XPLAN[Math.max(2, Math.min(4, n))];

const XCARDS: Record<XMove, PhaseCard> = {
  arrows: {
    what: 'The sky goes dark and arrow volleys fall on your pizzas',
    hit: 'Smack each volley away before it lands',
    miss: 'Every volley that lands takes a slice',
    show: [{ key: 'p_lx_volley', label: 'Arrow volley', hits: 1 }],
  },
  rhino: {
    what: 'A war rhino paws the ground at the top of a lane',
    hit: 'Smack the rhino until it turns and runs',
    miss: 'It charges down the lane and tramples that pizza for 2 slices',
    show: [{ key: 'p_lx_rhino', label: 'War rhino', hits: (h) => h.hits(3) }],
  },
  elephants: {
    what: 'War elephants stomp in and a golden ward guards him',
    hit: 'Beat the elephants, then hit him',
    miss: 'He can’t be hurt while they stand, for up to 14 seconds',
    show: [
      { key: '@foot:elephant', label: 'War elephant' },
      { key: '@boss', label: 'Him, once open' },
    ],
  },
  godking: {
    what: 'Arrows, the rhino and the elephants take turns, faster',
    hit: 'Answer each one as it comes',
    miss: 'Lost slices from volleys and charges, and a warded god-king',
    show: [
      { key: 'p_lx_volley', label: 'Arrow volley', hits: 1 },
      { key: 'p_lx_rhino', label: 'War rhino', hits: (h) => h.hits(3) },
      { key: '@foot:elephant', label: 'War elephant' },
    ],
  },
};

/** The sky gone dark for an arrow storm (its picture is the view's). */
export interface Dark {
  dark: true;
}

/** A war rhino pawing at the top of a pizza's lane: where, how long, when it began, whether it still paws. */
export interface Rhino<P = PizzaState> {
  p: P;
  x: number;
  y: number;
  sec: number;
  t0: number;
  live: boolean;
}

export type XerxesBeat<F = FootState, P = PizzaState> =
  /** MY ARROWS WILL BLOT OUT THE SUN! (the pavilion's sky fills with volleys); the sky goes dark, and comes back. */
  | { beat: 'arrows'; f: F }
  | { beat: 'dark'; d: Dark }
  | { beat: 'darkGone'; d: Dark }
  /** A rhino paws (its lane's column; the pavilion feels it, `power` 0.35); its countdown and its jolt (where it's
   *  hit: the view tweens its place, as it always did); done; turned (it bolts off); its charge (the pavilion shakes,
   *  `power` 1), down the lane (`ms`), trampling the pizza, and off the bottom. */
  | { beat: 'rhino'; r: Rhino<P>; power: number }
  | { beat: 'rhinoUp'; r: Rhino<P>; prop: PropState }
  | { beat: 'rhinoEnd'; r: Rhino<P> }
  | { beat: 'turned'; r: Rhino<P> }
  | { beat: 'charge'; r: Rhino<P>; power: number }
  | { beat: 'chargeGo'; r: Rhino<P>; ms: number }
  | { beat: 'trampled'; r: Rhino<P> }
  | { beat: 'rhinoOff'; r: Rhino<P> }
  /** BRING THE ELEPHANTS! (the pavilion shakes to their footfalls; his guard's sound a moment later). */
  | { beat: 'elephants'; f: F }
  /** The golden ward up while they stand, following him each step, and down. */
  | { beat: 'wardUp'; f: F }
  | { beat: 'wardAt'; f: F }
  | { beat: 'wardDown'; f: F }
  /** I AM GENEROUS.: a bribe (the pavilion's gold glints), and the confetti. */
  | { beat: 'bribe' }
  | { beat: 'generous'; f: F }
  /** His laugh on a new phase; his boast, when it's due (a bribe glints the gold too). */
  | { beat: 'laugh' }
  | { beat: 'taunt'; f: F; t: Taunt }
  /** A god-king bleeds: he shatters (the slow motion is the core's: `g.dramatic`). */
  | { beat: 'death'; f: F };

const xb = (g: G, e: XerxesBeat) => g.look.boss('xerxes', e);

const xerxes = (): Brain<G> => {
  const bin = new Bin();
  const start = once();
  let order = xplan(HEAT_BY_ID[save.heat]?.bossPhases ?? 3);
  const names = order.map((m) => XINFO[m][0]);
  const info = order.map((m) => XINFO[m][1]);
  const cards = order.map((m) => XCARDS[m]);
  const moveT = new Every(12, 2);
  let ready = false;
  let elephants: Foot[] = [];
  let wardFor = 0;
  /** The golden ward is up (its picture follows him). */
  let warded = false;
  let cycle = 0;
  let quipT = 9;

  const arrows = (f: Foot, g: G) => {
    const h = heat(g);
    xb(g, { beat: 'arrows', f });
    // the sky goes dark
    const d: Dark = { dark: true };
    xb(g, { beat: 'dark', d });
    bin.add(() => xb(g, { beat: 'darkGone', d }));
    const n = h.adds(2);
    for (let i = 0; i < n; i++) {
      g.clock.after(700 + i * 900, () => {
        const p = rnd(g.alivePizzas());
        if (!p || !f.alive || !g.inWave()) return;
        dropOn(g, f, p, 'p_lx_volley', h.windup(1.1), 'ARROWED!', { scale: 0.55, color: '#ffd23f', tint: 0xffffff, fallSfx: 'sfx_xerxes_volley' });
      });
    }
  };

  const rhino = (f: Foot, g: G) => {
    const h = heat(g);
    const p = rnd(g.alivePizzas());
    if (!p) return;
    const x = p.x;
    const y = SAFE_TOP + 130;
    const sec = h.windup(2.8);
    const r: Rhino = { p, x, y, sec, t0: g.clock.now, live: true };
    xb(g, { beat: 'rhino', r, power: 0.35 });
    const prop = hitProp(g, {
      key: 'p_lx_rhino',
      x,
      y,
      scale: 0.6,
      hits: h.hits(3),
      r: 110,
      sec,
      badgeDy: -110,
      label: 'TURNED!',
      hitSfx: 'sfx_kit_prophit',
      clearSfx: 'sfx_xerxes_turn',
      onClear: () => {
        end();
        // it bolts off the way it came
        xb(g, { beat: 'turned', r });
        if (f.alive) f.stun(h.stun(1));
      },
      onFail: () => {
        end();
        if (!g.inWave()) return;
        xb(g, { beat: 'charge', r, power: 1 });
        xb(g, { beat: 'chargeGo', r, ms: 380 });
        // the charge: down the lane, scattering the feet in its way, through the pizza and off the bottom
        for (const o of g.feet) if (o.alive && !o.isBossLike && Math.abs(o.x - x) < 120) o.knock(520);
        const st = { t: 0 };
        g.clock.tween({
          targets: st,
          t: 1,
          duration: 380,
          ease: 'Quad.In',
          onComplete: () => {
            xb(g, { beat: 'trampled', r });
            if (!p.dead) hitSoft(g, p, h.slices(2), 'TRAMPLED!', '#ff5a3a');
            xb(g, { beat: 'rhinoOff', r });
          },
        });
      },
    });
    // (its jolt moves where it's hit: on Phaser's time still, as it always was; the view's)
    xb(g, { beat: 'rhinoUp', r, prop: prop.p });
    const end = () => {
      r.live = false;
      xb(g, { beat: 'rhinoEnd', r });
      forget();
    };
    const forget = bin.add(() => {
      r.live = false;
      xb(g, { beat: 'rhinoEnd', r });
      prop.destroy();
    });
  };

  const callElephants = (f: Foot, g: G) => {
    const h = heat(g);
    xb(g, { beat: 'elephants', f });
    const n = h.rank >= 3 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      g.clock.after(i * 500, () => {
        if (!f.alive || !g.inWave()) return;
        const t = g.waves.spawn('elephant', rnd(g.alivePizzas()) ?? null);
        if (t) elephants.push(t);
      });
    }
    wardFor = 14;
  };

  const special = (f: Foot, g: G, m: XMove) => {
    if (m === 'arrows') arrows(f, g);
    else if (m === 'rhino') rhino(f, g);
    else if (m === 'elephants') callElephants(f, g);
    else {
      const seq: XMove[] = ['arrows', 'rhino', 'elephants'];
      special(f, g, seq[cycle++ % 3]);
    }
  };

  return {
    names,
    info,
    cards,
    upkeep(f, dt, g) {
      start(() => {
        order = xplan(g.bossPhases());
        names.splice(0, names.length, ...order.map((m) => XINFO[m][0]));
        info.splice(0, info.length, ...order.map((m) => XINFO[m][1]));
        cards.splice(0, cards.length, ...order.map((m) => XCARDS[m]));
        bossMove(g, f, names[0], info[0]);
        enterArena(g, 'xerxes');
        entrance(g, f, {
          sfx: 'sfx_xerxes_enter',
          quip: 'I AM GENEROUS.',
          color: '#ffd23f',
          flash: [255, 210, 120],
          ring: 0xffd23f,
          delay: 500,
          ms: 900,
          onLanded: () => {
            // (I AM GENEROUS.: the pavilion's gold glints)
            xb(g, { beat: 'bribe' });
            xb(g, { beat: 'generous', f });
            g.clock.after(900, () => (ready = true));
          },
        });
      });
      // the war elephants' golden ward
      elephants = elephants.filter((o) => o.alive);
      wardFor = Math.max(0, wardFor - dt);
      const guarded = elephants.length > 0 && wardFor > 0;
      if (guarded !== f.shielded && !f.puppet) shield(g, f, guarded);
      if (guarded && !warded) {
        warded = true;
        xb(g, { beat: 'wardUp', f });
      } else if (!guarded && warded) {
        warded = false;
        xb(g, { beat: 'wardDown', f });
      }
      if (warded) xb(g, { beat: 'wardAt', f });
    },
    onPhase(_f, _ph, g) {
      xb(g, { beat: 'laugh' });
      moveT.t = 2;
    },
    update(f, dt, g) {
      if (!ready) return;
      const h = heat(g);
      const m = order[Math.min(order.length, f.phase) - 1] ?? 'godking';
      moveT.every = h.cooldown(m === 'godking' ? 7 : m === 'elephants' ? 18 : m === 'rhino' ? 11 : 12);
      if (moveT.tick(dt)) special(f, g, m);
      quipT -= dt;
      if (quipT <= 0) {
        // (the next one's due when the view says: a cosmetic draw, as it always was)
        const t: Taunt = { next: 12 };
        xb(g, { beat: 'taunt', f, t });
        quipT = t.next;
      }
    },
    onDeath(f, g) {
      bin.flush();
      for (const o of elephants) if (o.alive) o.die();
      elephants = [];
      warded = false;
      g.dramatic(1);
      xb(g, { beat: 'death', f });
    },
  };
};

export const LEONIDAS: Record<string, () => Brain<G>> = { immortalbrute, xerxes };
