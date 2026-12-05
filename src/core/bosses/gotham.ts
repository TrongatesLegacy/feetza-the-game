// Batpeel's Gotham (a nemesis stage, src/game/nemesis.ts), in the core: Bunion
// (mini, wave 63) and the Jokester (wave 65), met only with Batpeel equipped. Each is a brain with the `Game` as its
// arena: its moves are timelines on the game clock, its props core clickables, its outcomes commands on the game; each
// moment it names is a beat (`BunionBeat`, `JokesterBeat` below) whose choreography is src/game/view/bosses/gotham.ts
// (with the act's comic print: speech bubbles and impact words, from src/game/view/acts/act7.ts). Shared helpers and heat
// scaling are src/core/bosses/kit.ts and nzkit.ts, the bin src/core/bosses/act2b.ts's; props are drawn in
// src/content/props/gotham.ts and the arenas in src/content/art/scene-bunion.ts and scene-jokester.ts, which hear the
// beats.
//
// Choices the spec left open (numbers are Regular; heat() scales them):
// - Bunion has three Venom vials (left, toe, right). Each fills in 12 s, staggered; a full one glows and takes
//   2 smacks to drain (he's winded: 1 s stun and a chunk of damage). Every full vial speeds him up 15%; with two
//   or more his stomps take a slice more. All three full: VENOM SURGE, a 2 s roar (drain a vial to stop it), then
//   he rampages across 2 pizzas and the vials empty. Phases: 1 on Mild, 2 on every other heat.
// - At half health he grabs a pizza: THE BREAK. Feet back off, a strain bar fills over 7 s and every smack on him
//   pushes it back; empty it and he lets go (stunned), fill it and the pizza loses half its slices (never its
//   last on Mild). After the break his vials fill twice as fast.
// - The Jokester's phases: JOKE'S ON YOU (boxes), LAUGHING GAS (gas and boxes), THE BIG TOP (both, Extra Hot and
//   up) and always last THE PUNCHLINE (the gauntlet); Mild skips the gas. Boxes: 2 every 9.6 s (3 in the Big
//   Top), half bombs. A bomb ticks for 4.8 s and takes 2 smacks to defuse, or it takes a slice. A gift opens by
//   itself after 2.6 s (a slice back, or a shield on a full pizza, and 5 tips); smack it and you break it.
// - Laughing gas: a cloud over a pizza's lane for 7 s (two clouds in the Big Top). Feet inside dance: they can't
//   be hit and move 40% slower. Two smacks on the cloud blow it away and leave them giggling (stunned 1.5 s).
// - The Punchline: he's guarded and the feet back off while a round of 4 trick props comes at you, about 2 s
//   apart: a jack-in-the-box (3 smacks before it springs), a cream pie at your peel (smack it back at him), wind-up
//   teeth that run at a pizza (2 smacks), a 10-ton weight (smack it before it lands) and a BANG! flag gun aimed at
//   your peel (1 smack or a 1 s peel stun). When the round is over his guard drops for 6.5 s, dizzy (2 s more and
//   a big hit if you beat every prop). Mild: 3 props, slower, never a pizza's last slice.
//
// One thing the view still decides, handed over as it always was (core-split debt): Bunion's vials ride his foot as
// drawn, its squash and stretch included (`Rig.sx`, `sy`: the picture's root scale, filled in by the view on the
// 'rigAim' beat each step), so where a vial is smacked follows his picture. A gift's bob and the wind-up teeth's walk
// are the core's, on the game clock.
//
// Gameplay randomness is rng.play (through the kit's `rnd`); the Jokester's lines are the core's cosmetic draws (rng.look, `say`);
// the view's cosmetic randomness is its own.

import { H, HOVER_Y, TABLE_Y, W } from '../../config';
import { BUNION_CONTACT, VIALS } from '../../content/art/gotham';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import { rng, say } from '../rng';
import { Bin } from './act2b';
import type { FightGame } from './beats';
import { type Brain, type PhaseCard, Every } from './brain';
import { type Prop, type PropState, type Takeover, bossMove, dropOn, heat, hitProp, mark, retreat, rnd, screenSplat, shield, takeLane, throwAtPeel } from './kit';
import { enterArena, hitSoft, leaveArena } from './nzkit';

type G = FightGame;
type Foot = FootState;
type Pizza = PizzaState;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** A boss's next boast (the view says when, and what: a cosmetic draw, as it always was). */
export interface Taunt {
  next: number;
}

/** Design point (x, y) on a foot's art → screen (props that ride on the foot), with its picture's scale. */
function onFoot(f: Foot, x: number, y: number, contactY: number, sx: number, sy: number): { x: number; y: number } {
  const s = f.type.scale;
  return { x: f.x + (x - 110) * s * sx, y: f.y + (y - contactY) * s * sy };
}

/** Gentle follow towards a point (bosses moved by hand). */
function glide(f: Foot, x: number, y: number, dt: number, k = 3): void {
  f.x += (x - f.x) * Math.min(1, dt * k);
  f.y += (y - f.y) * Math.min(1, dt * k);
}

// ——— BUNION (mini-boss, wave 63) ———

/** A Venom vial on his foot: how full, where it is (on his picture: see above), and its prop once full. */
export interface Vial {
  level: number;
  x: number;
  y: number;
  prop: Prop | null;
}

/** His picture's scale, handed over by the view (see above). */
export interface Rig {
  sx: number;
  sy: number;
}

/** VENOM SURGE's roar (its look's own numbers are the view's). */
export interface Surge {
  surge: true;
}

/** THE BREAK: the pizza he grabbed, the strain (0..1: it breaks at 1), and the next creak. */
export interface Strain<P = PizzaState> {
  p: P;
  v: number;
  hold: Takeover | null;
  end: () => void;
  tick: number;
}

export const VIAL_SCALE = 0.5;

export type BunionBeat<F = FootState, P = PizzaState> =
  /** His drop lands (a thud, a shockwave and his line). */
  | { beat: 'landed'; f: F }
  /** His vials' pictures, made; gone. Each step: the view hands over his picture's scale; the vials drawn where they
   *  are (`s`: their scale). */
  | { beat: 'vials'; vs: Vial[] }
  | { beat: 'vialGone'; v: Vial }
  | { beat: 'rigAim'; f: F; rig: Rig }
  | { beat: 'vialsAt'; vs: Vial[]; s: number }
  /** A vial full (PUMPED!; the Pit's tanks boil: `n` full); drained (the Pit's glow gutters: `n` full), its splash;
   *  GLUG! on him, and WINDED!. */
  | { beat: 'pump'; v: Vial }
  | { beat: 'pumped'; n: number }
  | { beat: 'drain'; n: number }
  | { beat: 'drained'; v: Vial }
  | { beat: 'glug'; v: Vial }
  | { beat: 'winded'; f: F }
  /** VENOM SURGE (the Pit strobes), his roar and swelling; over; SURGE STOPPED!. */
  | { beat: 'surge' }
  | { beat: 'surging'; f: F; s: Surge }
  | { beat: 'surgeEnd'; f: F; s: Surge }
  | { beat: 'surgeStopped'; f: F }
  /** The rampage: CRUNCH! on a pizza; VENOM SPENT (the Pit's glow sinks). */
  | { beat: 'smash'; p: P }
  | { beat: 'spent'; f: F }
  /** THE BREAK (the Pit's chains snap): the grab, its banner, the strain's bar and crack; planted; each creak; the
   *  bar each step; a smack on him; the bar gone; LET GO!; SNAP! and BROKEN; all gone at his death. */
  | { beat: 'break' }
  | { beat: 'grab' }
  | { beat: 'breakBanner'; f: F }
  | { beat: 'strain'; s: Strain<P> }
  | { beat: 'planted' }
  | { beat: 'creak'; f: F; s: Strain<P> }
  | { beat: 'strainAt'; f: F; s: Strain<P> }
  | { beat: 'strainHit'; f: F }
  | { beat: 'barGone'; s: Strain<P> }
  | { beat: 'letGo'; f: F; s: Strain<P> }
  | { beat: 'snap'; s: Strain<P> }
  | { beat: 'broken'; f: F; s: Strain<P> }
  | { beat: 'strainGone'; s: Strain<P> }
  /** His aura each step (green with two or more full vials); a Venom stomp; his boast; his death at the vials (`at`)
   *  (the slow motion is the core's). */
  | { beat: 'aura'; f: F; n: number }
  | { beat: 'venomStomp' }
  | { beat: 'taunt'; f: F; t: Taunt }
  | { beat: 'death'; f: F; at: { x: number; y: number }[] };

const bb = (g: G, e: BunionBeat) => g.look.boss('bunion', e);

const bunion = (): Brain<G> => {
  const bin = new Bin();
  let started = false;
  let baseSpeed = 1;
  let broke = false;
  let breaking = false;
  let surging = false;
  let rampaging = false;
  let after = false;
  let quipT = 8;
  const vials: Vial[] = [];
  const rig: Rig = { sx: 1, sy: 1 };
  let strain: Strain | null = null;

  const full = () => vials.filter((v) => v.prop?.alive()).length;

  const place = (g: G, f: Foot) => {
    bb(g, { beat: 'rigAim', f, rig });
    const s = f.type.scale * rig.sx * VIAL_SCALE;
    vials.forEach((v, i) => {
      const at = onFoot(f, VIALS[i][0], VIALS[i][1], BUNION_CONTACT, rig.sx, rig.sy);
      v.x = at.x;
      v.y = at.y;
    });
    bb(g, { beat: 'vialsAt', vs: vials, s });
  };

  const drain = (g: G, f: Foot, v: Vial, winded: boolean) => {
    v.level = 0;
    v.prop?.clear();
    v.prop = null;
    // (the Pit, src/content/art/scene-bunion.ts, hears it: its Venom glow gutters)
    bb(g, { beat: 'drain', n: full() });
    bb(g, { beat: 'drained', v });
    if (winded && f.alive) {
      bb(g, { beat: 'glug', v });
      g.combat.damageFoot(f, f.maxHp * 0.03);
      if (f.alive && !breaking) {
        f.stun(1);
        bb(g, { beat: 'winded', f });
      }
    }
  };

  const fillUp = (g: G, f: Foot, v: Vial) => {
    const h = heat(g);
    bb(g, { beat: 'pump', v });
    bb(g, { beat: 'rigAim', f, rig });
    v.prop = hitProp(g, {
      key: 'p_gt_vial',
      x: v.x,
      y: v.y,
      scale: f.type.scale * rig.sx * VIAL_SCALE,
      hits: h.hits(2),
      r: 80,
      badgeDy: -110,
      hitSfx: 'sfx_bunion_tubehit',
      clearSfx: 'sfx_bunion_tubehit',
      label: 'DRAINED!',
      follow: () => (f.alive ? { x: v.x, y: v.y } : null),
      onClear: () => {
        v.prop = null;
        drain(g, f, v, true);
      },
    });
    const prop = v.prop;
    bin.add(() => prop.destroy());
    // the Pit's tanks boil hard, their glow flares and the tubes pulse
    bb(g, { beat: 'pumped', n: full() });
  };

  /** All three vials full: he roars, then rampages (unless a vial is drained first). */
  const surge = (g: G, f: Foot) => {
    const h = heat(g);
    surging = true;
    const s: Surge = { surge: true };
    bb(g, { beat: 'surge' });
    g.banner('VENOM SURGE!', 'Drain a vial to stop it', 'phase');
    bb(g, { beat: 'surging', f, s });
    g.clock.after(h.windup(2) * 1000, () => {
      surging = false;
      bb(g, { beat: 'surgeEnd', f, s });
      if (!f.alive || breaking || !g.inWave()) return;
      if (full() < 3) {
        bb(g, { beat: 'surgeStopped', f });
        f.stun(1.2);
        return;
      }
      rampage(g, f);
    });
  };

  const rampage = (g: G, f: Foot) => {
    const h = heat(g);
    rampaging = true;
    f.puppet = true;
    const order = [...g.alivePizzas()].sort(() => rng.play() - 0.5).slice(0, h.rank >= 2 ? 3 : 2);
    let i = 0;
    const done = () => {
      rampaging = false;
      f.puppet = false;
      // the Venom is spent
      for (const v of vials)
        if (v.prop?.alive() || v.level > 0) {
          v.prop?.destroy();
          v.prop = null;
          v.level = 0;
        }
      bb(g, { beat: 'spent', f });
    };
    const hop = () => {
      if (!f.alive || !g.inWave()) return done();
      const p = order[i++];
      if (!p || p.dead) {
        g.clock.tween({ targets: f, y: (f.hoverY ?? HOVER_Y) - 20, duration: 380, ease: 'Quad.Out', onComplete: done });
        return;
      }
      mark(g, 'p_reticle', p.x, p.surfaceY - 30, h.windup(0.6), 0.8);
      g.clock.tween({
        targets: f,
        x: p.x,
        y: (f.hoverY ?? HOVER_Y) - 70,
        duration: h.windup(340),
        ease: 'Sine.InOut',
        onComplete: () => {
          if (!f.alive) return done();
          g.clock.tween({
            targets: f,
            y: p.surfaceY + 4,
            duration: 200,
            ease: 'Quad.In',
            onComplete: () => {
              if (f.alive && !p.dead) {
                bb(g, { beat: 'smash', p });
                hitSoft(g, p, h.slices(1), 'VENOM SURGE!', '#7dff6a');
              }
              f.target = p;
              g.clock.after(160, hop);
            },
          });
        },
      });
    };
    hop();
  };

  const startBreak = (g: G, f: Foot) => {
    const p = [...g.alivePizzas()].sort((x, y) => y.slices - x.slices)[0];
    if (!p) return;
    broke = true;
    breaking = true;
    // whatever move he was in the middle of gives way to the grab
    g.clock.killTweensOf(f);
    f.shielded = false;
    for (const v of vials) v.prop?.destroy();
    for (const v of vials) v.prop = null;
    bb(g, { beat: 'break' });
    bb(g, { beat: 'grab' });
    bossMove(g, f, 'THE BREAK', 'He grabs a pizza to break it · Smack him again and again to make him let go');
    g.banner('THE BREAK!', 'Smack him to make him let go', 'phase');
    bb(g, { beat: 'breakBanner', f });
    const end = retreat(g);
    const hold = takeLane(g, f, p);
    f.puppet = true;
    const s: Strain = { p, v: 0.2, hold, end, tick: 0 };
    bb(g, { beat: 'strain', s });
    strain = s;
    // he plants himself on the pizza
    g.clock.tween({ targets: f, x: p.x, y: p.surfaceY - 30, duration: 500, ease: 'Quad.In', onComplete: () => bb(g, { beat: 'planted' }) });
  };

  const endBreak = (g: G, f: Foot, saved: boolean) => {
    if (!strain) return;
    const s = strain;
    strain = null;
    breaking = false;
    after = true;
    bb(g, { beat: 'barGone', s });
    s.hold?.release();
    s.end();
    if (saved) {
      bb(g, { beat: 'letGo', f, s });
      g.clock.tween({
        targets: f,
        y: (f.hoverY ?? HOVER_Y) - 20,
        duration: 420,
        ease: 'Back.Out',
        onComplete: () => {
          f.puppet = false;
          if (f.alive) f.stun(2);
        },
      });
    } else {
      const h = heat(g);
      bb(g, { beat: 'snap', s });
      const half = Math.ceil(s.p.slices / 2) + [0, 0, 0, 1, 1][h.rank];
      hitSoft(g, s.p, half, 'BROKEN!', '#ff6a4a');
      bb(g, { beat: 'broken', f, s });
      g.clock.tween({ targets: f, y: (f.hoverY ?? HOVER_Y) - 20, duration: 500, ease: 'Quad.Out', onComplete: () => (f.puppet = false) });
    }
    if (f.phase >= 2 || heat(g).rank === 0) bossMove(g, f, 'OVERDOSE', 'His vials fill twice as fast now · Keep draining them before all three fill');
  };

  return {
    names: ['VENOM', 'THE BREAK'],
    info: [
      'His Venom vials fill and make him faster and harder-hitting; all three full and he surges · Smack a glowing vial to drain it',
      'He grabs a pizza to break it, then his vials fill twice as fast · Smack him again and again to make him let go',
    ],
    cards: [
      {
        what: 'His three Venom vials fill up and glow, making him faster',
        hit: 'Smack a glowing vial to drain it and wind him',
        miss: 'All three full: he surges and stomps across your pizzas',
        show: [{ key: 'p_gt_vial', label: 'Venom vial', hits: (h) => h.hits(2) }],
      },
      {
        what: 'He grabs your fullest pizza and strains to break it',
        hit: 'Smack him again and again to make him let go',
        miss: 'It snaps: that pizza loses half its slices',
        show: [
          { key: '@boss', label: 'Him' },
          { key: 'p_gt_vial', label: 'Then: vials', hits: (h) => h.hits(2) },
        ],
      },
    ],
    // one phase on Mild, two on every other heat: the second starts with the break at half health
    phases: (g) => (g ? (heat(g).rank === 0 ? 1 : 2) : 0),
    update(f, dt, g) {
      const h = heat(g);
      if (!started) {
        started = true;
        baseSpeed = f.speedMul;
        enterArena(g, 'bunion', true);
        // a heavy drop from above: a thud, a shockwave and his line
        f.puppet = true;
        f.shielded = true;
        f.y = -440;
        g.clock.tween({
          targets: f,
          y: (f.hoverY ?? HOVER_Y) - 20,
          duration: 760,
          ease: 'Quad.In',
          onComplete: () => {
            if (!f.alive) return;
            bb(g, { beat: 'landed', f });
            g.clock.after(700, () => {
              f.puppet = false;
              f.shielded = false;
            });
          },
        });
        for (let i = 0; i < 3; i++) vials.push({ level: i * 0.3, x: 0, y: 0, prop: null });
        bb(g, { beat: 'vials', vs: vials });
        for (const v of vials) bin.add(() => bb(g, { beat: 'vialGone', v }));
      }
      // the break: a strain bar fills; smacks (onSmacked) push it back
      if (strain) {
        const sec = h.windup(6);
        strain.v += dt / sec;
        strain.tick -= dt;
        if (strain.tick <= 0) {
          strain.tick = 0.6;
          bb(g, { beat: 'creak', f, s: strain });
        }
        bb(g, { beat: 'strainAt', f, s: strain });
        if (strain.v >= 1) endBreak(g, f, false);
        return;
      }
      if (!broke && f.hp <= f.maxHp * 0.5 && !rampaging && !surging) {
        startBreak(g, f);
        return;
      }
      if (rampaging || surging) return;
      // vials fill one after another (twice as fast after the break)
      const fillSec = h.cooldown(after ? 6 : 12) / (h.rank === 0 ? 1 : 1);
      for (const v of vials) {
        if (v.prop) continue;
        v.level = Math.min(1, v.level + dt / fillSec);
        if (v.level >= 1) fillUp(g, f, v);
      }
      const n = full();
      f.speedMul = baseSpeed * (1 + 0.15 * n);
      bb(g, { beat: 'aura', f, n });
      if (n >= 3 && !f.puppet) surge(g, f);
      quipT -= dt;
      if (quipT <= 0) {
        // (the next one's due when the view says: a cosmetic draw, as it always was)
        const t: Taunt = { next: 11 };
        bb(g, { beat: 'taunt', f, t });
        quipT = t.next;
      }
    },
    upkeep(f, _dt, g) {
      if (vials.length) place(g, f);
      if (strain) f.puppet = true;
    },
    onSmacked(f, g) {
      if (strain) {
        const h = heat(g);
        strain.v -= h.rank === 0 ? 0.12 : 0.09;
        bb(g, { beat: 'strainHit', f });
        if (strain.v <= 0) endBreak(g, f, true);
        return false;
      }
      // smacks during the surge's roar also count against his guard: hit the vials to stop it
      return false;
    },
    onStomp(_f, p, g) {
      // two or more full vials: his stomps hit harder
      if (full() >= 2 && !p.dead) {
        bb(g, { beat: 'venomStomp' });
        hitSoft(g, p, 1, 'VENOM!', '#7dff6a');
      }
    },
    onDeath(f, g) {
      const at = vials.map((v) => ({ x: v.x, y: v.y }));
      if (strain) {
        bb(g, { beat: 'strainGone', s: strain });
        strain.hold?.release();
        strain.end();
        strain = null;
      }
      bin.flush();
      vials.length = 0;
      f.speedMul = baseSpeed;
      // the vials burst, he deflates and topples
      g.dramatic(1.1);
      bb(g, { beat: 'death', f, at });
      leaveArena(g);
    },
  };
};

// ——— THE JOKESTER (boss, wave 65) ———

type Move = 'boxes' | 'gas' | 'both' | 'gauntlet';

const NAMES: Record<Move, [string, string]> = {
  boxes: ['JOKE\'S ON YOU', 'Joke boxes land on your pizzas: ticking bombs blow, gifts with bows give a slice or a shield · Smack the bombs, leave the gifts'],
  gas: ['LAUGHING GAS', 'Gas clouds over a lane make feet dance out of reach, and the boxes keep coming · Smack a cloud twice to blow it away'],
  both: ['THE BIG TOP', 'Three boxes at a time and two gas clouds · Defuse the bombs first, then clear the gas'],
  gauntlet: ['THE PUNCHLINE', 'Guarded, he sends a round of trick props at you · Beat each prop, then hit him while he\'s dizzy'],
};

const CARDS: Record<Move, PhaseCard> = {
  boxes: {
    what: 'He tosses joke boxes onto your pizzas: ticking bombs and gifts',
    hit: 'Smack the bombs to defuse them, and leave the gifts alone',
    miss: 'A bomb that blows takes a slice; a smacked gift breaks',
    show: [
      { key: 'p_gt_bomb', label: 'Bomb', hits: (h) => h.hits(2) },
      { key: 'p_gt_gift', label: 'Gift: leave it', watch: true },
    ],
  },
  gas: {
    what: 'Laughing gas over a lane makes the feet dance out of reach',
    hit: 'Smack a gas cloud twice to blow it away',
    miss: 'Dancing feet can’t be hit, and the bombs keep coming',
    show: [
      { key: 'p_gt_gas', label: 'Gas cloud', hits: 2 },
      { key: 'p_gt_bomb', label: 'Bomb', hits: (h) => h.hits(2) },
      { key: 'p_gt_gift', label: 'Gift: leave it', watch: true },
    ],
  },
  both: {
    what: 'Three joke boxes at a time and two gas clouds',
    hit: 'Defuse the bombs first, then clear the gas',
    miss: 'Each bomb that blows takes a slice',
    show: [
      { key: 'p_gt_bomb', label: 'Bomb', hits: (h) => h.hits(2) },
      { key: 'p_gt_gas', label: 'Gas cloud', hits: 2 },
      { key: 'p_gt_gift', label: 'Gift: leave it', watch: true },
    ],
  },
  gauntlet: {
    what: 'He hides behind his guard and sends a round of trick props',
    hit: 'Beat each prop, then hit him while he’s dizzy',
    miss: 'Slices lost, a stunned or slowed peel, and less time to hit him',
    show: [
      { key: 'p_gt_jack', label: 'Jack-in-the-box', hits: (h) => h.hits(3) },
      { key: 'p_gt_teeth', label: 'Wind-up teeth', hits: (h) => h.hits(2) },
      { key: 'p_gt_pie', label: 'Cream pie', hits: 1 },
    ],
  },
};

const PLAN: Record<number, Move[]> = {
  2: ['boxes', 'gauntlet'],
  3: ['boxes', 'gas', 'gauntlet'],
  4: ['boxes', 'gas', 'both', 'gauntlet'],
};

/** A laughing-gas cloud over a lane, and the feet dancing in it. */
export interface Cloud<F = FootState> {
  x: number;
  prop: Prop;
  dancers: Set<F>;
}

/** A joke box in flight to its pizza: where it is (`at`, its angle and scale for the picture), and whether it's gone. */
export interface Box {
  key: string;
  s: number;
  at: { x: number; y: number };
  t: number;
  gone: boolean;
}

/** A gift on a pizza: where it is (it bobs where it's hit, on the view's Phaser tween, as it always did). */
export interface Gift {
  box: Box;
  at: { x: number; y: number };
  done: boolean;
}

/** The wind-up teeth's place (they walk on the view's Phaser tween, as they always did). */
export interface Teeth {
  pos: { x: number; y: number };
  to: number;
  sec: number;
  left: boolean;
}

/** The jack-in-the-box he springs out of. */
export interface JackBox {
  jack: true;
}

export type JokesterBeat<F = FootState, P = PizzaState> =
  /** A joke box tossed (each step of its flight), landed on its pizza; gone. */
  | { beat: 'toss'; b: Box }
  | { beat: 'tossAt'; b: Box }
  | { beat: 'tossLanded'; b: Box }
  | { beat: 'tossGone'; b: Box }
  /** A bomb armed (its prop takes over the picture; its ticking); done; KA-BOOM! (the funhouse's face flares at `x`). */
  | { beat: 'bomb'; b: Box }
  | { beat: 'bombDone'; b: Box }
  | { beat: 'boom'; x: number }
  | { beat: 'boomed'; p: P }
  /** A gift sitting (its bob: the view tweens its place, as it always did); done; YOU BROKE IT!; opened, A SLICE
   *  BACK! or A SHIELD!; gone at the fight's end. */
  | { beat: 'gift'; gf: Gift }
  /** It bobbed (its `at`). */
  | { beat: 'giftAt'; gf: Gift }
  | { beat: 'giftDone'; gf: Gift }
  | { beat: 'giftBroke'; gf: Gift }
  | { beat: 'giftOpened'; gf: Gift }
  | { beat: 'giftSlice'; p: P }
  | { beat: 'giftShield'; p: P }
  | { beat: 'giftGone'; gf: Gift }
  /** PRESENTS! (his words, a gameplay draw as they always were). */
  | { beat: 'boxes'; f: F; line: string }
  /** SMELL THE FLOWER! (his lapel flower swells for `ms`); a cloud up (its prop drawn hazy and swelling); a foot
   *  starts dancing in it, dances each step, stops; HEE HEE!; the giggles. */
  | { beat: 'gas'; f: F; ms: number }
  | { beat: 'cloud'; prop: PropState }
  | { beat: 'danceIn'; d: F }
  | { beat: 'dance'; d: F; dt: number }
  | { beat: 'danceOut'; d: F }
  | { beat: 'heeHee'; d: F }
  | { beat: 'giggle' }
  /** THE PUNCHLINE: his words; the jack-in-the-box (its crank), sprung (BOING!); the cream pie (CATCH!), splatted on
   *  the screen, batted back at him; the teeth (their chatter and walk), stopped, CHOMP!; the BANG! gun aimed (`flip`)
   *  and fired. */
  | { beat: 'punchline'; f: F; line: string }
  | { beat: 'jackIn' }
  | { beat: 'jack'; prop: PropState }
  | { beat: 'jackSprung'; x: number; y: number }
  | { beat: 'pie'; f: F }
  | { beat: 'pieSplat' }
  | { beat: 'pieBack'; f: F; from: { x: number; y: number } }
  | { beat: 'teeth'; t: Teeth; prop: PropState }
  | { beat: 'teethStop'; t: Teeth }
  | { beat: 'teethGone'; t: Teeth }
  | { beat: 'chomp'; p: P }
  | { beat: 'gunUp' }
  | { beat: 'gun'; prop: PropState; flip: boolean }
  | { beat: 'bang'; x: number; y: number; right: boolean; flip: boolean }
  /** The round over: FLAWLESS! (KAPOW!) or HE'S DIZZY!, his stars (they follow him each step), the stars gone, dizzy no
   *  more (AGAIN! AGAIN!). */
  | { beat: 'dizzy'; flawless: boolean }
  | { beat: 'kapow'; f: F }
  | { beat: 'stars'; f: F; windowT: number }
  | { beat: 'starsAt'; f: F }
  | { beat: 'starsGone' }
  | { beat: 'again'; f: F }
  /** His entrance: hidden, the jack-in-the-box lands; it springs (the funhouse goes wild: `phase`), SURPRISE!, WHY
   *  SO SOLEMN?; the box gone. A new phase (his laugh in the gauntlet). */
  | { beat: 'hidden'; f: F; box: JackBox }
  | { beat: 'spring'; box: JackBox }
  | { beat: 'phase'; phase: number }
  | { beat: 'sprung'; box: JackBox }
  | { beat: 'surprise'; f: F }
  | { beat: 'solemn'; f: F }
  | { beat: 'boxGone'; box: JackBox }
  | { beat: 'laugh' }
  /** His boast; his death (the slow motion is the core's). */
  | { beat: 'taunt'; f: F; t: Taunt }
  | { beat: 'death'; f: F };

const jb = (g: G, e: JokesterBeat) => g.look.boss('jokester', e);

const jokester = (): Brain<G> => {
  const bin = new Bin();
  let started = false;
  let plan: Move[] = PLAN[4];
  const boxT = new Every(9.6, 4);
  const gasT = new Every(10, 3);
  const clouds: Cloud[] = [];
  let quipT = 7;
  // the gauntlet
  let gauntlet = false;
  let round: { left: number; fails: number; endRetreat: () => void } | null = null;
  let windowT = 0;
  let nextRound = 0;
  /** His dizzy stars are up (their picture follows him). */
  let stars = false;

  const names = Object.values(NAMES).map((n) => n[0]);
  const info = Object.values(NAMES).map((n) => n[1]);
  const cards = (Object.keys(NAMES) as Move[]).map((m) => CARDS[m]);
  const move = (f: Foot): Move => plan[Math.min(plan.length, f.phase) - 1] ?? 'boxes';
  const setPlan = (n: number) => {
    plan = PLAN[Math.max(2, Math.min(4, n))];
    names.splice(0, names.length, ...plan.map((m) => NAMES[m][0]));
    info.splice(0, info.length, ...plan.map((m) => NAMES[m][1]));
    cards.splice(0, cards.length, ...plan.map((m) => CARDS[m]));
  };

  // ——— joke boxes ———
  const toss = (g: G, f: Foot, p: Pizza, bomb: boolean) => {
    const key = bomb ? 'p_gt_bomb' : 'p_gt_gift';
    const s = (p.radius * 1.15) / 200;
    const from = { x: f.x, y: f.cy };
    const b: Box = { key, s, at: { ...from }, t: 0, gone: false };
    jb(g, { beat: 'toss', b });
    const to = { x: p.x, y: p.surfaceY - p.radius * 0.45 };
    const st = { t: 0 };
    const kill = () => {
      b.gone = true;
      jb(g, { beat: 'tossGone', b });
    };
    bin.add(() => !b.gone && kill());
    g.clock.tween({
      targets: st,
      t: 1,
      duration: 700,
      onUpdate: () => {
        b.t = st.t;
        b.at.x = from.x + (to.x - from.x) * st.t;
        b.at.y = from.y + (to.y - from.y) * st.t - Math.sin(st.t * Math.PI) * 260;
        jb(g, { beat: 'tossAt', b });
      },
      onComplete: () => {
        if (b.gone) return;
        if (!f.alive || p.dead || !g.inWave()) return kill();
        jb(g, { beat: 'tossLanded', b });
        if (bomb) armBomb(g, f, p, b);
        else armGift(g, p, b);
      },
    });
  };

  const armBomb = (g: G, f: Foot, p: Pizza, b: Box) => {
    const h = heat(g);
    const sec = h.windup(4);
    jb(g, { beat: 'bomb', b });
    const prop = hitProp(g, {
      key: 'p_gt_bomb',
      x: b.at.x,
      y: b.at.y,
      scale: b.s,
      hits: h.hits(2),
      r: 90,
      sec,
      badgeDy: -100,
      hitSfx: 'sfx_kit_prophit',
      clearSfx: 'sfx_jokester_defuse',
      label: 'DEFUSED!',
      follow: () => (p.dead ? null : { x: p.x, y: p.surfaceY - p.radius * 0.45 }),
      onClear: () => {
        cleanup();
      },
      onFail: () => {
        cleanup();
        if (!f.alive || p.dead) return;
        // (Ha-Ha Funhouse, src/content/art/scene-jokester.ts, hears it: the face's eyes flare, the laugh box lights)
        jb(g, { beat: 'boom', x: p.x });
        jb(g, { beat: 'boomed', p });
        hitSoft(g, p, h.slices(1), 'GOTCHA!', '#ff4a6a');
      },
    });
    const cleanup = () => jb(g, { beat: 'bombDone', b });
    bin.add(() => {
      prop.destroy();
      cleanup();
    });
  };

  const armGift = (g: G, p: Pizza, b: Box) => {
    // (where it is: state the smack reads; the picture follows it)
    const gf: Gift = { box: b, at: { x: b.at.x, y: b.at.y }, done: false };
    const at = gf.at;
    jb(g, { beat: 'gift', gf });
    // it bobs (where it's hit: on the game clock)
    const bob = g.clock.tween({ targets: at, y: at.y - 10, duration: 400, yoyo: true, repeat: -1, ease: 'Sine.InOut', onUpdate: () => jb(g, { beat: 'giftAt', gf }) });
    const finish = () => {
      gf.done = true;
      bob.stop();
      jb(g, { beat: 'giftDone', gf });
    };
    g.addClickable({
      get x() {
        return at.x;
      },
      get y() {
        return at.y;
      },
      r: 80,
      priority: 2,
      // (its picture is gone only once it's done)
      alive: () => !gf.done,
      hit: () => {
        if (gf.done) return;
        finish();
        // smacked: the gift breaks and the treat is lost
        jb(g, { beat: 'giftBroke', gf });
      },
    });
    g.clock.after(2600, () => {
      if (gf.done) return;
      finish();
      jb(g, { beat: 'giftOpened', gf });
      if (p.dead) return;
      if (p.slices < p.maxSlices) {
        p.heal(1);
        jb(g, { beat: 'giftSlice', p });
      } else {
        p.setShield(p.shieldCharges + 1);
        jb(g, { beat: 'giftShield', p });
      }
      g.giveTips(5, p.x, p.surfaceY - 60);
    });
    bin.add(() => {
      if (!gf.done) finish();
      jb(g, { beat: 'giftGone', gf });
    });
  };

  const boxes = (g: G, f: Foot, n: number) => {
    const ps = [...g.alivePizzas()].sort(() => rng.play() - 0.5).slice(0, n);
    if (!ps.length) return;
    const line = say(['PRESENTS!', 'I GOT YOU SOMETHING!', 'OPEN IT! OPEN IT!', 'GUESS WHICH ONE!'])!;
    jb(g, { beat: 'boxes', f, line });
    // at least one bomb, at least one gift when there are two or more
    const bombs = ps.map((_, i) => (ps.length === 1 ? true : i === 0 ? true : i === 1 ? false : rng.play() < 0.5));
    bombs.sort(() => rng.play() - 0.5);
    ps.forEach((p, i) => g.clock.after(i * 260, () => f.alive && g.inWave() && toss(g, f, p, bombs[i])));
  };

  // ——— laughing gas ———
  const gas = (g: G, f: Foot, n: number) => {
    const h = heat(g);
    const free = g.alivePizzas().filter((p) => !clouds.some((c) => Math.abs(c.x - p.x) < 200));
    const ps = [...free].sort(() => rng.play() - 0.5).slice(0, n);
    if (!ps.length) return;
    // the tell: his lapel flower swells and hisses
    jb(g, { beat: 'gas', f, ms: h.windup(800) });
    for (const p of ps) {
      mark(g, 'p_reticle', p.x, p.surfaceY - 30, h.windup(0.8), 0.7);
      g.clock.after(h.windup(800), () => {
        if (!f.alive || !g.inWave()) return;
        const x = p.x;
        const y = 520;
        const dancers = new Set<Foot>();
        const prop = hitProp(g, {
          key: 'p_gt_gas',
          x,
          y,
          scale: 1.15,
          hits: 2,
          r: 170,
          sec: 7,
          badgeDy: -150,
          contains: (px, py) => Math.abs(px - x) < 190 && py > y - 160 && py < y + 180,
          hitSfx: 'sfx_jokester_clear',
          clearSfx: 'sfx_jokester_clear',
          label: 'CLEARED!',
          onClear: () => endCloud(g, c, true),
          onFail: () => endCloud(g, c, false),
        });
        jb(g, { beat: 'cloud', prop: prop.p });
        const c: Cloud = { x, prop, dancers };
        clouds.push(c);
        bin.add(() => {
          prop.destroy();
          endCloud(g, c, false);
        });
      });
    }
  };

  const unDance = (g: G, d: Foot) => {
    d.phased = false;
    d.brain.dancing = false;
    jb(g, { beat: 'danceOut', d });
  };

  const endCloud = (g: G, c: Cloud, cleared: boolean) => {
    const i = clouds.indexOf(c);
    if (i < 0) return;
    clouds.splice(i, 1);
    for (const d of c.dancers) {
      if (!d.alive) continue;
      unDance(g, d);
      if (cleared) {
        d.stun(1.5);
        jb(g, { beat: 'heeHee', d });
      }
    }
    if (cleared) jb(g, { beat: 'giggle' });
    c.dancers.clear();
  };

  const danceTick = (g: G, dt: number) => {
    for (const c of clouds) {
      for (const d of g.feet) {
        if (!d.alive || d.isBossLike) continue;
        const inside = Math.abs(d.cx - c.x) < 180 && d.y > 160;
        if (inside && !c.dancers.has(d) && !d.brain.dancing) {
          c.dancers.add(d);
          d.brain.dancing = true;
          jb(g, { beat: 'danceIn', d });
        } else if (!inside && c.dancers.has(d)) {
          c.dancers.delete(d);
          unDance(g, d);
        }
      }
      for (const d of c.dancers) {
        if (!d.alive) continue;
        // dancing: out of reach, slower, bouncing to the beat
        d.phased = true;
        d.slowT = Math.max(d.slowT, 0.2);
        d.slowPct = Math.max(d.slowPct, 0.4);
        jb(g, { beat: 'dance', d, dt });
      }
    }
  };

  // ——— the gauntlet ———
  type Trick = (g: G, f: Foot, done: (ok: boolean) => void) => void;

  const jack: Trick = (g, _f, done) => {
    const h = heat(g);
    const p = rnd(g.alivePizzas());
    if (!p) return done(true);
    const x = p.x + p.radius * 0.6;
    const y = p.surfaceY - 90;
    jb(g, { beat: 'jackIn' });
    const prop = hitProp(g, {
      key: 'p_gt_jack',
      x,
      y,
      scale: 0.7,
      hits: h.hits(3),
      r: 90,
      sec: h.windup(3.4),
      badgeDy: -90,
      label: 'SHUSHED!',
      onClear: () => done(true),
      onFail: () => {
        jb(g, { beat: 'jackSprung', x, y });
        hitSoft(g, p, heat(g).slices(1), 'SURPRISE!', '#ffd23f');
        done(false);
      },
    });
    // the crank turns as it winds up
    jb(g, { beat: 'jack', prop: prop.p });
    bin.add(() => prop.destroy());
  };

  const pie: Trick = (g, f, done) => {
    const h = heat(g);
    jb(g, { beat: 'pie', f });
    throwAtPeel(
      g,
      'p_gt_pie',
      { x: f.x, y: f.cy },
      h.windup(1.8),
      () => {
        jb(g, { beat: 'pieSplat' });
        const p = g.peel.pos;
        screenSplat(g, 'p_gt_cream', clamp(p.x, 300, W - 300), clamp(p.y, 300, H - 300), 3, 'WIPED!');
        g.peel.slow(h.stun(1.2));
        done(false);
      },
      () => {
        // batted back: it flies home and splats him
        jb(g, { beat: 'pieBack', f, from: { x: g.peel.pos.x, y: g.peel.pos.y } });
        done(true);
      },
      8,
      { scale: 0.8 },
    );
  };

  const teeth: Trick = (g, _f, done) => {
    const h = heat(g);
    const p = rnd(g.alivePizzas());
    if (!p) return done(true);
    const left = p.x > W / 2;
    const pos = { x: left ? -80 : W + 80, y: p.surfaceY + 20 };
    const sec = h.windup(3.2);
    const t: Teeth = { pos, to: p.x + (left ? -p.radius * 0.7 : p.radius * 0.7), sec, left };
    const prop = hitProp(g, {
      key: 'p_gt_teeth',
      x: pos.x,
      y: pos.y,
      scale: 0.75,
      hits: h.hits(2),
      r: 80,
      sec,
      badgeDy: -80,
      label: 'WOUND DOWN!',
      follow: () => pos,
      onClear: () => {
        mover.stop();
        jb(g, { beat: 'teethGone', t });
        done(true);
      },
      onFail: () => {
        jb(g, { beat: 'teethStop', t });
        if (!p.dead) {
          jb(g, { beat: 'chomp', p });
          hitSoft(g, p, 1, 'CHOMPED!', '#ff7a9a');
        }
        done(false);
      },
    });
    // they walk to their pizza (on the game clock: where the smack finds them)
    const mover = g.clock.tween({ targets: pos, x: t.to, duration: sec * 1000, ease: 'Linear' });
    jb(g, { beat: 'teeth', t, prop: prop.p });
    bin.add(() => {
      mover.stop();
      jb(g, { beat: 'teethGone', t });
      prop.destroy();
    });
  };

  const weight: Trick = (g, f, done) => {
    const h = heat(g);
    const p = rnd(g.alivePizzas());
    if (!p) return done(true);
    const before = p.slices;
    const sec = h.windup(1.6);
    dropOn(g, f, p, 'p_gt_weight', sec, 'SQUASHED!', { scale: 0.75, color: '#c9cfd8', fallSfx: 'sfx_jokester_weight', landSfx: 'sfx_jokester_thud' });
    // dropOn reports nothing back: the pizza keeping its slices means it was smacked in time
    g.clock.after((0.9 + sec + 1.1) * 1000 + 120, () => done(p.dead ? false : p.slices >= before));
  };

  const gun: Trick = (g, _f, done) => {
    const h = heat(g);
    const pp = g.peel.pos;
    const x = clamp(pp.x + (pp.x > W / 2 ? -280 : 280), 160, W - 160);
    const y = clamp(pp.y - 60, 300, TABLE_Y - 80);
    jb(g, { beat: 'gunUp' });
    const prop = hitProp(g, {
      key: 'p_gt_gun',
      x,
      y,
      scale: 0.8,
      hits: h.hits(1),
      r: 90,
      sec: h.windup(1.8),
      badgeDy: -80,
      label: 'DISARMED!',
      onClear: () => done(true),
      onFail: () => {
        jb(g, { beat: 'bang', x, y, right: pp.x > x, flip: pp.x < x });
        g.peel.stun(h.stun(1.2), 'BANG!');
        done(false);
      },
    });
    jb(g, { beat: 'gun', prop: prop.p, flip: !(pp.x < x) });
    bin.add(() => prop.destroy());
  };

  const TRICKS: Trick[] = [jack, pie, teeth, weight, gun];

  const startRound = (g: G, f: Foot) => {
    const h = heat(g);
    const n = [3, 4, 4, 5, 5][h.rank];
    const list = [...TRICKS].sort(() => rng.play() - 0.5);
    while (list.length < n) list.push(rnd(TRICKS)!);
    shield(g, f, true);
    const endRetreat = retreat(g);
    round = { left: n, fails: 0, endRetreat };
    const line = say(['HERE COMES THE PUNCHLINE!', 'TRICK OR TREAT? TRICK!', 'AND FOR MY NEXT TRICK…'])!;
    jb(g, { beat: 'punchline', f, line });
    list.slice(0, n).forEach((trick, i) =>
      g.clock.after(800 + i * h.windup(2.2) * 1000, () => {
        if (!f.alive || !g.inWave() || !round) return;
        trick(g, f, (ok) => {
          if (!round) return;
          if (!ok) round.fails++;
          round.left--;
          if (round.left <= 0) openWindow(g, f);
        });
      }),
    );
  };

  const openWindow = (g: G, f: Foot) => {
    if (!round) return;
    const flawless = round.fails === 0;
    round.endRetreat();
    round = null;
    if (!f.alive) return;
    const h = heat(g);
    windowT = (h.rank === 0 ? 8 : 6.5) + (flawless ? 2 : 0);
    shield(g, f, false);
    g.banner(flawless ? 'FLAWLESS!' : 'HE\'S DIZZY!', 'Hit him now', 'phase');
    jb(g, { beat: 'dizzy', flawless });
    if (flawless) {
      jb(g, { beat: 'kapow', f });
      g.combat.damageFoot(f, f.maxHp * 0.04);
    }
    stars = true;
    jb(g, { beat: 'stars', f, windowT });
  };

  const endGauntlet = (g: G, f: Foot) => {
    gauntlet = false;
    if (round) {
      round.endRetreat();
      round = null;
    }
    stars = false;
    jb(g, { beat: 'starsGone' });
    if (f.shielded) shield(g, f, false);
  };

  return {
    names,
    info,
    cards,
    setPhases: setPlan,
    update(f, dt, g) {
      const h = heat(g);
      if (!started) {
        started = true;
        const n = g.director.phaseCount(f);
        // the banners follow this heat's plan (the gauntlet is always last)
        setPlan(n);
        bossMove(g, f, names[f.phase - 1] ?? names[0], info[f.phase - 1] ?? info[0]);
        // the entrance: a jack-in-the-box lands, winds up and he springs out of it
        f.puppet = true;
        f.shielded = true;
        f.x = W / 2;
        f.y = TABLE_Y + 120;
        const box: JackBox = { jack: true };
        f.hidden = true;
        jb(g, { beat: 'hidden', f, box });
        g.clock.after(2000, () => {
          jb(g, { beat: 'spring', box });
          jb(g, { beat: 'phase', phase: 1 });
          jb(g, { beat: 'sprung', box });
          if (!f.alive) return;
          f.hidden = false;
          jb(g, { beat: 'surprise', f });
          g.clock.tween({
            targets: f,
            y: (f.hoverY ?? HOVER_Y) - 20,
            duration: 700,
            ease: 'Back.Out',
            onComplete: () => {
              f.puppet = false;
              f.shielded = false;
            },
          });
          jb(g, { beat: 'solemn', f });
        });
        bin.add(() => jb(g, { beat: 'boxGone', box }));
        return;
      }
      danceTick(g, dt);
      if (stars) jb(g, { beat: 'starsAt', f });
      const m = move(f);
      if (m === 'gauntlet') {
        if (!gauntlet) {
          gauntlet = true;
          nextRound = 1.2;
          // the old tricks clear away for the finale
          for (const c of [...clouds]) {
            c.prop.destroy();
            endCloud(g, c, false);
          }
        }
        // he holds centre stage while the props come, and sinks lower while he's dizzy
        f.puppet = true;
        if (windowT > 0) {
          windowT -= dt;
          glide(f, W / 2, 610, dt, 2);
          if (windowT <= 0) {
            stars = false;
            jb(g, { beat: 'starsGone' });
            nextRound = 1;
            jb(g, { beat: 'again', f });
          }
          return;
        }
        glide(f, W / 2, 520, dt, 2);
        if (!round) {
          nextRound -= dt;
          if (nextRound <= 0) startRound(g, f);
        }
        return;
      }
      const n = m === 'both' ? 3 : 2;
      boxT.every = h.cooldown(m === 'both' ? 8.5 : 8);
      if (boxT.tick(dt) && g.inWave()) boxes(g, f, n);
      if (m === 'gas' || m === 'both') {
        gasT.every = h.cooldown(m === 'both' ? 9 : 10);
        if (gasT.tick(dt) && g.inWave()) gas(g, f, m === 'both' ? 2 : 1);
      }
      quipT -= dt;
      if (quipT <= 0) {
        // (the next one's due when the view says: a cosmetic draw, as it always was)
        const t: Taunt = { next: 10 };
        jb(g, { beat: 'taunt', f, t });
        quipT = t.next;
      }
    },
    upkeep(f) {
      if (gauntlet) f.puppet = true;
    },
    onPhase(f, phase, g) {
      // the transform beat restores the shield state; the gauntlet sets its own
      if (move(f) === 'gauntlet') jb(g, { beat: 'laugh' });
      // the funhouse goes wild: its bulbs strobe, the carousel lurches, the coaster car is sent round
      jb(g, { beat: 'phase', phase });
    },
    onDeath(f, g) {
      for (const c of [...clouds]) endCloud(g, c, false);
      bin.flush();
      endGauntlet(g, f);
      for (const d of g.feet) if (d.brain.dancing) unDance(g, d);
      // he laughs himself to pieces: cards, confetti and a BANG! flag
      g.dramatic(1.2);
      jb(g, { beat: 'death', f });
    },
  };
};

export const GOTHAM: Record<string, () => Brain<G>> = { bunion, jokester };
