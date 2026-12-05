// The fights of Act 7 · Comics, in the core: Lex Lugtoe (mini, wave 63), Doomstomp
// (65), Ultoe (mini, 68) and Thanfoot (70). Each is a brain with the `Game` as its arena: its moves are timelines on the
// game clock, its props core clickables, its outcomes commands on the game; each moment it names is a beat
// (`<Fight>Beat` below) whose choreography is src/game/view/bosses/act7.ts (with the act's comic layer, its speech
// bubbles and impact words: src/game/view/acts/act7.ts). Shared helpers and the heat's scaling are src/core/bosses/kit.ts;
// this act's props are drawn in src/content/props/act7.ts.
//
// Choices the spec left open (numbers are Regular; heat() scales them):
// - Lex acquires one pizza every 10 s (two from phase 2). A cased pizza's perk is off for 5 s and feet leave its
//   lanes; the lock takes 3 smacks. On Extra Hot and up (phase 3) his armour is sealed while any case stands.
// - Doomstomp always has three phases, one per life, on every heat (the spec gives him 3 lives). Rampage every 9 s
//   (2–3 lane hops, 4 smacks interrupt it); Bone Quake from life 2 (spikes under 2–3 pizzas, 2 smacks each). On his
//   last life no blow but a Peel Slam or your peel's ability can finish him: he slumps, dazed, and smacks fill your
//   meter instead. If nothing has finished him 12 s later (9 s on Mild) five smacks will.
// - Ultoe uploads every 15 s into a drone body (12 s in phase 2, which also adds drones and blinks the real core off
//   for a moment after each jump). Drones are the fight's endless adds.
// - Thanfoot pulls a stone into the Infinity Sock every 9 s (faster each phase, and one at once on each new phase).
//   A socketed stone takes 3 smacks to knock out and gives him its power while it stays in. Six at once and he
//   snaps after a 3 s wind-up (knock one out to stop it): every pizza loses half its slices, and the sock empties.
//
// One thing a picture still decides, handed over as it always was (core-split debt): Thanfoot's sockets sit on
// his foot as drawn, its squashes and stretches included (`Sock.scale`, filled in by the view).
//
// Gameplay randomness is rng.play (through the kit's `rnd`); the words and numbers it only shows (Doomstomp's roar
// line and last-ditch words, Lex's price) are the core's cosmetic draws (rng.look, `say`); the view's are its own.

import { HOVER_Y, W } from '../../config';
import { SOCKETS } from '../../content/art/act7';
import { STONES } from '../../content/props/act7';
import { FOOT_BY_ID } from '../../data/feet';
import { usesMeter } from '../../game/abilities';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import { rng, say } from '../rng';
import { Bin } from './act2b';
import type { FightGame } from './beats';
import { type Brain, Every } from './brain';
import { type Prop, heat, hitProp, hitWindup, mark, retreat, rnd, shield, windup } from './kit';

type G = FightGame;
type Foot = FootState;
type Pizza = PizzaState;

// ——— The act's shared moments ———

export type Act7Beat<F = FootState> =
  /** A mini-boss brings its own music; the stage's comes back when it goes. */
  | { beat: 'miniMusic'; id: string }
  | { beat: 'stageMusic' }
  /** A boss drops in like a splash page and lands: a thud, a shockwave, an impact word and a line. */
  | { beat: 'slammed'; f: F; word: string; line: string; sfx: string }
  /** A death that lands: a flash, the boss bursting into pieces of its own colours, a last word (the slow motion is the
   *  core's: `g.dramatic`); then its last line, `ms` long. */
  | { beat: 'burst'; f: F; colours: number[]; word: string; sfx?: string }
  | { beat: 'lastLine'; f: F; line: string; dy: number; ms: number };

const act = (g: G, e: Act7Beat) => g.look.boss('act7', e);

/** A boss drops in from the top like a splash page: a thud, a shockwave, an impact word and a line. */
function slamEntrance(g: G, f: Foot, word: string, line: string, sfx: string): void {
  f.puppet = true;
  f.shielded = true;
  f.y = -420;
  f.x = f.target?.x ?? f.x;
  g.clock.tween({
    targets: f,
    y: (f.hoverY ?? HOVER_Y) - 20,
    duration: 700,
    ease: 'Quad.In',
    onComplete: () => {
      if (!f.alive) return;
      act(g, { beat: 'slammed', f, word, line, sfx });
      g.clock.after(600, () => {
        f.puppet = false;
        f.shielded = false;
      });
    },
  });
}

/** A death that lands: slow motion, a flash, the boss bursts into pieces of its own colours, a last word. */
function deathBurst(g: G, f: Foot, colours: number[], word: string, sfx?: string): void {
  g.dramatic(1.1);
  act(g, { beat: 'burst', f, colours, word, sfx });
}

/** Every alive foot of an id (the fight's own adds). */
const feetOf = (g: G, id: string) => g.feet.filter((o) => o.alive && o.type.id === id);

// ——— LEX LUGTOE (mini-boss, wave 63) ———

/** A pizza Lex bought: the glass case over it and the padlock (its prop). */
export interface Case<P = PizzaState> {
  p: P;
  lock: Prop | null;
  done: boolean;
}

/** What the price tags read: the going price, and the pizzas in cases. */
export interface Lex<P = PizzaState> {
  price: number;
  cases: Map<P, Case<P>>;
}

export type LexBeat<F = FootState, P = PizzaState> =
  /** He buys his way in (the tag gun, the coins). */
  | { beat: 'enter'; f: F }
  | { beat: 'coins'; f: F }
  /** Each step: the price tags over the pizzas follow them and read the price (SOLD on a cased one); his chatter. */
  | { beat: 'tags'; lx: Lex<P>; f: F; dt: number }
  /** SOLD stamped on a pizza; the case drops over it; broken open (KRASH!) or lifted away when its time is up. */
  | { beat: 'sold'; p: P }
  | { beat: 'caseDrop'; c: Case<P> }
  | { beat: 'caseBroken'; c: Case<P> }
  | { beat: 'caseLifted'; c: Case<P> }
  | { beat: 'sealed'; f: F }
  /** The tags fly off as coins and go. */
  | { beat: 'tagsGone'; lx: Lex<P> };

const lxBeat = (g: G, e: LexBeat) => g.look.boss('lexlugtoe', e);

const lexlugtoe = (): Brain<G> => {
  const bin = new Bin();
  let started = false;
  const acquire = new Every(10, 5);
  const cases = new Map<Pizza, Case>();
  const lx: Lex = { price: 1, cases };
  let priceT = 0;
  let sealed = false;

  const release = (g: G, c: Case, broken: boolean) => {
    if (c.done) return;
    c.done = true;
    cases.delete(c.p);
    g.lanes.lockLane(c.p, false);
    c.lock?.destroy();
    if (broken) {
      // the glass bursts: the perk comes straight back
      if (c.p.perkFrozen) c.p.perkFrozenT = 0.001;
      lxBeat(g, { beat: 'caseBroken', c });
    } else {
      // time's up: the case lifts away (the perk's freeze runs out on its own)
      lxBeat(g, { beat: 'caseLifted', c });
    }
  };

  const acquirePizza = (g: G, f: Foot, p: Pizza) => {
    const h = heat(g);
    lxBeat(g, { beat: 'sold', p });
    // the tell: SOLD, then the case drops 0.8 s later (on Mild a little later)
    const dropIn = h.windup(0.8);
    mark(g, 'p_reticle', p.x, p.surfaceY - 30, dropIn, 0.7);
    g.clock.after(dropIn * 1000, () => {
      if (!f.alive || p.dead || cases.has(p) || !g.inWave()) return;
      const c: Case = { p, lock: null, done: false };
      lxBeat(g, { beat: 'caseDrop', c });
      const sec = 5;
      g.freezePerk(p, sec);
      g.lanes.lockLane(p, true);
      c.lock = hitProp(g, {
        key: 'p_a7_lock',
        x: p.x,
        y: p.surfaceY - 40,
        scale: 0.7,
        hits: h.hits(3),
        r: 80,
        sec,
        badgeDy: -86,
        hitSfx: 'sfx_lexlugtoe_lock',
        clearSfx: 'sfx_lexlugtoe_shatter',
        label: 'BUST IT OPEN!',
        follow: () => ({ x: p.x, y: p.surfaceY - 40 }),
        onClear: () => release(g, c, true),
        onFail: () => release(g, c, false),
      });
      cases.set(p, c);
      bin.add(() => release(g, c, false));
    });
  };

  return {
    names: ['HOSTILE TAKEOVER', 'MERGER', 'MONOPOLY'],
    info: [
      'He buys a pizza every few seconds and locks it in a glass case (perk off, feet go elsewhere) · Smack the lock to break the case',
      'Two pizzas at a time now · Break the locks fast, one after the other',
      'His armour is sealed while any case stands · Break every case, then hit him',
    ],
    cards: [
      {
        what: 'He buys a pizza and drops a glass case over it',
        hit: 'Smack the padlock to break the case open',
        miss: 'That pizza’s perk stays off until the case lifts',
        show: [
          { key: 'p_a7_lock', label: 'Padlock', hits: (h) => h.hits(3) },
          { key: 'p_a7_case', label: 'Glass case', watch: true },
        ],
      },
      {
        what: 'He buys two pizzas at a time now',
        hit: 'Break each padlock fast, one after the other',
        miss: 'Two pizzas lose their perks at once',
        show: [
          { key: 'p_a7_lock', label: 'Padlock', hits: (h) => h.hits(3) },
          { key: 'p_a7_case', label: 'Glass case', watch: true },
        ],
      },
      {
        what: 'His armour is sealed while any case stands',
        hit: 'Break every case, then hit him',
        miss: 'Your smacks bounce off him while a case is up',
        show: [
          { key: 'p_a7_lock', label: 'Padlock', hits: (h) => h.hits(3) },
          { key: '@boss', label: 'Then him' },
        ],
      },
    ],
    update(f, dt, g) {
      const h = heat(g);
      if (!started) {
        started = true;
        act(g, { beat: 'miniMusic', id: 'lexlugtoe' });
        lxBeat(g, { beat: 'enter', f });
        slamEntrance(g, f, 'KA-CHING!', 'EVERYTHING HAS A PRICE.', 'sfx_lexlugtoe_cash');
        // a shower of coins as he buys his way in
        lxBeat(g, { beat: 'coins', f });
      }
      lxBeat(g, { beat: 'tags', lx, f, dt });
      priceT += dt;
      if (priceT > 3) {
        priceT = 0;
        lx.price += 1 + Math.floor(rng.look() * 3);
      }
      acquire.every = h.cooldown(f.phase >= 2 ? 9 : 10);
      if (acquire.tick(dt) && g.inWave()) {
        const free = g.alivePizzas().filter((p) => !cases.has(p));
        // never the last pizza standing (that would leave nothing to defend)
        if (free.length > 1) {
          const n = Math.min(free.length - 1, f.phase >= 2 ? 2 : 1);
          const pick = [...free].sort(() => rng.play() - 0.5).slice(0, n);
          pick.forEach((p, i) => g.clock.after(i * 350, () => f.alive && acquirePizza(g, f, p)));
        }
      }
      // phase 3: his armour seals while any case stands
      if (f.phase >= 3) {
        const want = cases.size > 0;
        if (want !== sealed) {
          sealed = want;
          shield(g, f, want);
          if (want) lxBeat(g, { beat: 'sealed', f });
        }
      }
    },
    onDeath(f, g) {
      bin.flush();
      lxBeat(g, { beat: 'tagsGone', lx });
      if (sealed) shield(g, f, false);
      deathBurst(g, f, [0x2f8a4a, 0x7a3fb0, 0xffd23f, 0xefc0a0], 'BANKRUPT!', 'sfx_lexlugtoe_shatter');
      act(g, { beat: 'lastLine', f, line: 'MY... PORTFOLIO...', dy: 140, ms: 1800 });
      act(g, { beat: 'stageMusic' });
    },
  };
};

// ——— DOOMSTOMP (boss, wave 65) ———

/** Doomstomp's last-life state, shared with its spare hook (src/core/acts/act7.ts). */
interface DoomLife {
  dazed: boolean;
  dazedT: number;
  lastDitch: number;
  allow: boolean;
  onDaze: () => void;
}
const doom = new WeakMap<Foot, DoomLife>();

/** Can this blow finish Doomstomp? On his last life only a Peel Slam or the peel's ability can (see the header). */
export function doomSpare(g: G, f: Foot, source: string): boolean {
  const st = doom.get(f);
  if (!st || st.allow) return false;
  const ab = g.ability;
  const signature = source === 'slam' || (source === 'ability' && (!ab || !usesMeter(ab) || g.clock.now - g.peel.lastSlam < 1.5));
  if (signature) return false;
  // he stays up on a sliver of health (any signature blow finishes him)
  f.hp = 1;
  if (!st.dazed) st.onDaze();
  return true;
}

export type DoomBeat<F = FootState, P = PizzaState> =
  /** RAMPAGE: his roar and red rage; the roar's line (drawn on the gameplay stream, as it always was); the rage's end. */
  | { beat: 'rampage'; f: F }
  | { beat: 'roarLine'; f: F; line: string }
  | { beat: 'calm'; f: F }
  /** A rampage stomp lands on a pizza (THOOM!). */
  | { beat: 'thoom'; p: P }
  /** BONE QUAKE: the call; a spike bursting up; a spike impaling its pizza (SHUNK!). */
  | { beat: 'quake'; f: F }
  | { beat: 'spike' }
  | { beat: 'shunk'; p: P }
  /** A life lost: K.O.!, flattened and seeing stars (the phase change's own squash stopped first, as it always was:
   *  the scene's tween manager); his line; back up bigger (the stars go, the squash is stopped again, his picture
   *  grows to his new size); his aura back. */
  | { beat: 'ko'; f: F }
  | { beat: 'koEnd'; f: F }
  | { beat: 'rise'; f: F }
  | { beat: 'risen'; f: F; last: boolean }
  | { beat: 'aura'; f: F }
  /** His last life: dazed (FINISH IT!), seeing stars, the nudges on screen, LAST-DITCH!, a last-ditch blow's word, a smack
   *  charging the meter. */
  | { beat: 'dazed'; f: F }
  | { beat: 'dazedStars'; f: F }
  | { beat: 'dazedTick'; f: F }
  | { beat: 'nudge'; f: F }
  | { beat: 'lastDitch' }
  | { beat: 'lastDitchHit'; f: F; word: string }
  | { beat: 'charged'; f: F }
  | { beat: 'starsGone'; f: F };

const dmBeat = (g: G, e: DoomBeat) => g.look.boss('doomstomp', e);

const doomstomp = (): Brain<G> => {
  const bin = new Bin();
  let started = false;
  let busy = false;
  const rampage = new Every(9, 5);
  const quake = new Every(11, 7);
  let ko = false;
  const st: DoomLife = { dazed: false, dazedT: 0, lastDitch: 0, allow: false, onDaze: () => {} };

  const stopMoves = (f: Foot) => {
    busy = false;
    f.puppet = false;
    bin.flush();
  };

  const doRampage = (g: G, f: Foot) => {
    const h = heat(g);
    busy = true;
    // the roar line waits for the RAMPAGE! callout to clear (they sat on top of each other)
    dmBeat(g, { beat: 'rampage', f });
    g.clock.after(1100, () => {
      if (f.alive) dmBeat(g, { beat: 'roarLine', f, line: say(['DOOMSTOMP SMASH!', 'RAAAARGH!', 'MORE PIZZA FOR DOOMSTOMP!'])! });
    });
    // the tell: he paws the table (spikes glow red); 4 smacks stop the charge
    windup(g, f, h.windup(1.6), 'RAMPAGE!', h.hits(4), () => {
      const hops = f.phase >= 2 ? 3 : 2;
      const order = [...g.alivePizzas()].sort(() => rng.play() - 0.5).slice(0, hops);
      let i = 0;
      f.puppet = true;
      const hop = () => {
        if (!f.alive || !g.inWave() || ko || st.dazed) {
          busy = false;
          f.puppet = false;
          return;
        }
        const p = order[i++];
        if (!p || p.dead) {
          // back up to hover over the last pizza
          g.clock.tween({
            targets: f,
            y: (f.hoverY ?? HOVER_Y) - 20,
            duration: 380,
            ease: 'Quad.Out',
            onComplete: () => {
              busy = false;
              f.puppet = false;
            },
          });
          return;
        }
        mark(g, 'p_reticle', p.x, p.surfaceY - 30, 0.55 * (h.rank === 0 ? 1.3 : 1), 0.8);
        g.clock.tween({
          targets: f,
          x: p.x,
          y: (f.hoverY ?? HOVER_Y) - 60,
          duration: 300 * (h.rank === 0 ? 1.3 : 1),
          ease: 'Sine.InOut',
          onComplete: () => {
            if (!f.alive || ko || st.dazed) return hop();
            g.clock.tween({
              targets: f,
              y: p.surfaceY + 4,
              duration: 200,
              ease: 'Quad.In',
              onComplete: () => {
                if (f.alive && !p.dead && !ko && !st.dazed) {
                  dmBeat(g, { beat: 'thoom', p });
                  g.combat.hitPizza(p, h.slices(1), 'RAMPAGED!', '#ff6a4a');
                }
                f.target = p;
                g.clock.after(140, hop);
              },
            });
          },
        });
      };
      hop();
    });
    g.clock.after(h.windup(1.6) * 1000 + 20, () => {
      dmBeat(g, { beat: 'calm', f });
      if (f.brain.windupCancelled) busy = false;
    });
  };

  const doQuake = (g: G, f: Foot) => {
    const h = heat(g);
    busy = true;
    dmBeat(g, { beat: 'quake', f });
    const n = Math.min(g.alivePizzas().length, f.phase >= 3 ? 3 : 2);
    const picks = [...g.alivePizzas()].sort(() => rng.play() - 0.5).slice(0, n);
    for (const p of picks) {
      const warn = h.windup(0.9);
      mark(g, 'p_reticle', p.x, p.surfaceY - 20, warn, 0.8);
      // cracks open under the pizza first, then the spike bursts up behind it
      g.clock.after(warn * 1000, () => {
        if (!f.alive || p.dead || !g.inWave()) return;
        dmBeat(g, { beat: 'spike' });
        const prop = hitProp(g, {
          key: 'p_a7_spike',
          x: p.x + p.radius * 0.55,
          y: p.surfaceY - 110,
          scale: 0.9,
          hits: h.hits(2),
          r: 90,
          sec: h.windup(2.6),
          badgeDy: -10,
          hitSfx: 'sfx_doomstomp_bonebreak',
          clearSfx: 'sfx_doomstomp_bonebreak',
          label: 'SNAPPED!',
          follow: () => ({ x: p.x + p.radius * 0.55, y: p.surfaceY - 110 }),
          onFail: () => {
            if (!p.dead && f.alive) {
              dmBeat(g, { beat: 'shunk', p });
              g.combat.hitPizza(p, h.slices(1), 'IMPALED!', '#efe6cf');
            }
          },
        });
        bin.add(() => prop.destroy());
      });
    }
    g.clock.after(800, () => (busy = false));
  };

  /** A life lost: he keels over, stays down for a count, then gets up bigger. */
  const knockOut = (g: G, f: Foot) => {
    ko = true;
    stopMoves(f);
    f.puppet = true;
    f.shielded = true;
    const end = retreat(g);
    const baseY = (f.hoverY ?? HOVER_Y) - 20;
    // flattened like a pancake on the table, seeing stars
    // (this replaces the phase change's own grow-and-settle, so its tween is stopped first)
    dmBeat(g, { beat: 'ko', f });
    g.clock.tween({ targets: f, y: baseY + 260, duration: 420, ease: 'Bounce.Out' });
    g.clock.after(2500, () => {
      dmBeat(g, { beat: 'koEnd', f });
      end();
      if (!f.alive) return;
      dmBeat(g, { beat: 'rise', f });
      g.clock.tween({ targets: f, y: baseY, duration: 380, ease: 'Back.Out' });
      // he comes back bigger and tougher every time (his picture grows up from the squash)
      f.sizeMul = f.sizeMul * 1.12;
      f.armor += 1;
      dmBeat(g, { beat: 'risen', f, last: f.phase >= 3 });
      g.clock.after(420, () => {
        ko = false;
        f.puppet = false;
        f.shielded = false;
        dmBeat(g, { beat: 'aura', f });
      });
    });
  };

  return {
    names: ['RAMPAGE', 'BONE QUAKE', 'LAST LIFE'],
    info: [
      'He paws the table, then rampages across 2 pizzas · Smack him 4 times while he paws to stop it',
      'Back bigger: bone spikes burst up behind pizzas · Smack each spike before it strikes',
      'Bigger again, and only your signature move can finish him · Smack him to fill your meter, then Peel Slam (or fire your peel ability)',
    ],
    cards: [
      {
        what: 'He paws the table, then rampages across the pizzas',
        hit: 'Smack him while he paws to stop the charge',
        miss: 'He stomps across 2 pizzas, a slice off each',
        show: [{ key: '@boss', label: 'While he paws', hits: (h) => h.hits(4) }],
      },
      {
        what: 'Back bigger: bone spikes burst up behind pizzas',
        hit: 'Snap each spike before it strikes',
        miss: 'The spike impales that pizza: it loses a slice',
        show: [
          { key: 'p_a7_spike', label: 'Bone spike', hits: (h) => h.hits(2) },
          { key: '@boss', label: 'While he paws', hits: (h) => h.hits(4) },
        ],
      },
      {
        what: 'His last life: only your signature move can finish him',
        hit: 'Smack him to fill your meter, then Peel Slam',
        miss: 'He stays up, dazed, until you use it (or five smacks later)',
        show: [
          { key: '@boss', label: 'Then Peel Slam' },
          { key: 'p_a7_spike', label: 'Bone spike', hits: (h) => h.hits(2) },
        ],
      },
    ],
    update(f, dt, g) {
      const h = heat(g);
      if (!started) {
        started = true;
        // one phase per life on every heat
        g.director.setPhaseCount(f, 3);
        doom.set(f, st);
        st.onDaze = () => {
          st.dazed = true;
          st.dazedT = 0;
          stopMoves(f);
          f.puppet = true;
          g.banner('FINISH IT!', 'Peel Slam or your peel ability', 'phase', 'He only goes down to your signature move · Smack him to fill the meter, then use it');
          dmBeat(g, { beat: 'dazed', f });
          g.clock.tween({ targets: f, y: (f.hoverY ?? HOVER_Y) + 120, duration: 500, ease: 'Bounce.Out' });
          dmBeat(g, { beat: 'dazedStars', f });
        };
        slamEntrance(g, f, 'DOOOM!', 'DOOMSTOMP SMASH PUNY PIZZA!', 'sfx_doomstomp_stomp');
      }
      if (st.dazed) {
        st.dazedT += dt;
        dmBeat(g, { beat: 'dazedTick', f });
        // a gentle nudge on screen until it's done
        if (Math.floor(st.dazedT * 0.25) !== Math.floor((st.dazedT - dt) * 0.25)) dmBeat(g, { beat: 'nudge', f });
        const limit = h.rank === 0 ? 9 : 12;
        if (st.dazedT > limit && !st.lastDitch) {
          st.lastDitch = 5;
          g.banner('LAST-DITCH!', 'Five smacks will do it', 'phase', 'Your peel has no finisher ready · Smack him five times to finish him');
          dmBeat(g, { beat: 'lastDitch' });
        }
        return;
      }
      if (ko || busy || f.puppet) return;
      rampage.every = h.cooldown(f.phase >= 3 ? 7.5 : 9);
      quake.every = h.cooldown(f.phase >= 3 ? 9.5 : 11);
      if (f.phase >= 2 && quake.tick(dt)) doQuake(g, f);
      else if (rampage.tick(dt)) doRampage(g, f);
    },
    upkeep(f) {
      // the phase-change beat lets go of the boss after a second; a knockout or a daze holds on longer
      if (ko || st.dazed) {
        f.puppet = true;
        if (ko) f.shielded = true;
      }
    },
    onPhase(f, phase, g) {
      if (phase >= 2 && phase <= 3) knockOut(g, f);
    },
    onSmacked(f, g) {
      if (st.allow) return false;
      if (st.dazed) {
        if (st.lastDitch > 0) {
          st.lastDitch--;
          dmBeat(g, { beat: 'lastDitchHit', f, word: say(['POW!', 'BAM!', 'WHAM!'])! });
          if (st.lastDitch <= 0) {
            st.allow = true;
            g.combat.damageFoot(f, f.hp + 1000);
          }
          return true;
        }
        // smacks can't finish him, but they charge your meter
        const r = g.run;
        r.super = Math.min(1, r.super + 0.07);
        dmBeat(g, { beat: 'charged', f });
        return true;
      }
      if (ko) return true;
      hitWindup(g, f, 1.2);
      return false;
    },
    onDeath(f, g) {
      stopMoves(f);
      dmBeat(g, { beat: 'starsGone', f });
      doom.delete(f);
      deathBurst(g, f, [0x5d6b4a, 0xefe6cf, 0x8a9a7a, 0xff6a4a], 'KRA-KOOM!', 'sfx_doomstomp_ko');
      act(g, { beat: 'lastLine', f, line: 'DOOMSTOMP... WILL... RETURN...', dy: 160, ms: 2000 });
    },
  };
};

// ——— ULTOE (mini-boss, wave 68) ———

export type UltoeBeat<F = FootState> =
  /** He boots up out of a data glitch (his core on, his art faded out), a flicker of it (`k` of 12), and ONLINE!. */
  | { beat: 'enter'; f: F }
  | { beat: 'boot'; f: F; k: number }
  /** Each step: his chatter. */
  | { beat: 'chatter'; f: F; dt: number }
  /** A drone joins (it wears his phase). */
  | { beat: 'drone'; d: F; f: F }
  /** UPLOADING: the bar fills over him for `sec`; and goes. */
  | { beat: 'upload'; f: F; sec: number; up: object }
  | { beat: 'uploadEnd'; up: object }
  /** Every body glitches at once; the host's body goes (before it dies); his old body powers down into a drone (`shell`). */
  | { beat: 'glitch'; all: F[] }
  | { beat: 'hostGone'; host: F }
  | { beat: 'shell'; d: F; f: F }
  /** His first jump: he wears a drone's body from now on (its texture; his picture to his new size). */
  | { beat: 'body'; f: F; host: F; k: number }
  /** He's in his new body (his core on it; `off`: FIREWALL blinks it off); the core's back on. */
  | { beat: 'jumped'; f: F; off: boolean }
  | { beat: 'coreOn'; f: F }
  /** VIRUS: a drone flashes a fake core. */
  | { beat: 'fake'; d: F }
  /** A new phase: the drones wear it. */
  | { beat: 'phased'; ds: F[]; phase: number }
  /** He crashes: each drone powers down with him (before it dies). */
  | { beat: 'crash' }
  | { beat: 'droneDown'; d: F };

const ulBeat = (g: G, e: UltoeBeat) => g.look.boss('ultoe', e);

const ultoe = (): Brain<G> => {
  const bin = new Bin();
  let started = false;
  const upload = new Every(15, 6);
  let uploading = false;
  let coreOffT = 0;
  let inDrone = false;
  let fakeT = 2;

  const drones = (g: G) => feetOf(g, 'ultodrone').filter((d) => !d.brain.dying);

  const keepDrones = (g: G, f: Foot, want: number) => {
    const have = drones(g).length;
    for (let i = have; i < want; i++) {
      const d = g.waves.spawn('ultodrone', rnd(g.alivePizzas().filter((p) => p !== f.target)) ?? null);
      if (!d) break;
      ulBeat(g, { beat: 'drone', d, f });
    }
  };

  const doUpload = (g: G, f: Foot) => {
    const h = heat(g);
    uploading = true;
    const sec = h.windup(2);
    // the tell: an UPLOADING bar fills over him
    const up = {};
    ulBeat(g, { beat: 'upload', f, sec, up });
    // (the bar goes with the fight: when he died mid-upload its tick kept writing to the destroyed label, which threw
    // inside Phaser's update and froze the game)
    const kill = bin.add(() => ulBeat(g, { beat: 'uploadEnd', up }));
    g.clock.after(sec * 1000, () => {
      kill();
      uploading = false;
      if (!f.alive || !g.inWave()) return;
      keepDrones(g, f, h.adds(2));
      const pool = drones(g).filter((d) => d.hittable && d.y > 120);
      const host = rnd(pool);
      // every body glitches at once
      ulBeat(g, { beat: 'glitch', all: [f, ...drones(g)] });
      if (!host) return;
      // Ultoe jumps into the host's body; his old body powers down into a fresh drone
      const old = { x: f.x, y: f.y, target: f.target };
      f.x = host.x;
      f.y = host.y;
      f.target = host.target;
      f.setState('hover');
      host.brain.dying = true;
      host.hidden = true;
      ulBeat(g, { beat: 'hostGone', host });
      host.die();
      const shell = g.waves.spawn('ultodrone', old.target ?? null, old.x);
      if (shell) {
        shell.y = old.y;
        ulBeat(g, { beat: 'shell', d: shell, f });
      }
      if (!inDrone) {
        // from now on he wears a drone body: same art and size, only the core gives him away
        inDrone = true;
        const droneType = FOOT_BY_ID.ultodrone;
        const k = droneType.scale / f.type.scale;
        f.sizeMul = k;
        ulBeat(g, { beat: 'body', f, host, k });
      }
      if (f.phase >= 2) {
        // FIREWALL: the real core blinks off for a moment after the jump
        coreOffT = h.rank === 0 ? 0.6 : 1.2;
      }
      ulBeat(g, { beat: 'jumped', f, off: f.phase >= 2 });
    });
  };

  return {
    names: ['UPLOAD', 'FIREWALL', 'VIRUS'],
    info: [
      'Every few seconds he uploads into a drone body · Watch the glowing red core: that one is Ultoe',
      'Faster uploads, more drones, and the core blinks off right after a jump · Keep your eye on where he lands',
      'Drones flash fake red cores · The real core never flickers: hit the steady one',
    ],
    cards: [
      {
        what: 'He uploads himself into a drone body every few seconds',
        hit: 'Hit the body with the glowing red core: that one is Ultoe',
        miss: 'Smacking the wrong drone doesn’t hurt him',
        show: [
          { key: 'glow', label: 'Red core', tint: 0xff2a2a },
          { key: '@foot:ultodrone', label: 'Drones', watch: true },
        ],
      },
      {
        what: 'Faster uploads, more drones, and the core blinks off',
        hit: 'Watch where he lands, then hit the core when it’s back',
        miss: 'Lose track of him and the drones keep stomping',
        show: [
          { key: 'glow', label: 'Red core', tint: 0xff2a2a },
          { key: '@foot:ultodrone', label: 'Drones', watch: true },
        ],
      },
      {
        what: 'Drones flash fake red cores',
        hit: 'The real core never flickers: hit the steady one',
        miss: 'Chase a fake and Ultoe takes no damage',
        show: [
          { key: 'glow', label: 'Steady core', tint: 0xff2a2a },
          { key: '@foot:ultodrone', label: 'Fake flicker', watch: true },
        ],
      },
    ],
    update(f, dt, g) {
      const h = heat(g);
      if (!started) {
        started = true;
        act(g, { beat: 'miniMusic', id: 'ultoe' });
        g.minionPool = ['ultodrone'];
        // he boots up out of a data glitch
        f.puppet = true;
        ulBeat(g, { beat: 'enter', f });
        let k = 0;
        const ev = g.clock.timer({
          delay: 80,
          repeat: 12,
          callback: () => {
            k++;
            if (k >= 12) f.puppet = false;
            ulBeat(g, { beat: 'boot', f, k });
          },
        });
        bin.add(() => ev.remove());
      }
      if (coreOffT > 0) {
        coreOffT -= dt;
        if (coreOffT <= 0) ulBeat(g, { beat: 'coreOn', f });
      }
      // VIRUS: drones flash fake red cores now and then (a short, ragged flicker; the real one is steady)
      if (f.phase >= 3) {
        fakeT -= dt;
        if (fakeT <= 0) {
          fakeT = h.cooldown(2.2);
          const d = rnd(drones(g));
          if (d) ulBeat(g, { beat: 'fake', d });
        }
      }
      ulBeat(g, { beat: 'chatter', f, dt });
      keepDrones(g, f, Math.max(1, h.adds(2) - 1));
      upload.every = h.cooldown(f.phase >= 2 ? 12 : 15);
      if (!uploading && upload.tick(dt)) doUpload(g, f);
    },
    onPhase(_f, phase, g) {
      if (phase >= 2) ulBeat(g, { beat: 'phased', ds: drones(g), phase });
    },
    onDeath(f, g) {
      bin.flush();
      g.minionPool = null;
      ulBeat(g, { beat: 'crash' });
      // every drone powers down with him
      for (const d of drones(g)) {
        d.brain.dying = true;
        ulBeat(g, { beat: 'droneDown', d });
        d.die();
      }
      deathBurst(g, f, [0xc9d0da, 0xff3a3a, 0x7a2230, 0x5a6270], 'SYSTEM CRASH!');
      act(g, { beat: 'stageMusic' });
    },
  };
};

// ——— THANFOOT (boss, wave 70) ———

/** What each stone gives him while it's in the sock (called out as it clicks in). */
export const STONE_POWER: Record<string, string> = {
  power: 'POWER: his stomps take an extra slice',
  space: 'SPACE: he blinks between pizzas',
  reality: 'REALITY: a pizza\'s perk winks out',
  soul: 'SOUL: he heals',
  time: 'TIME: your peel drags',
  mind: 'MIND: the other feet hurry',
};

/** What the sock's sockets ride: the foot's drawn size, its squash and stretch included (the view hands it over). */
export interface Sock {
  scale: () => { sx: number; sy: number };
}

/** A stone streaking in from the sky to its socket: where it is, its size and spin (tweened on the clock). */
export interface Comet {
  i: number;
  x: number;
  y: number;
  scale: number;
  angle: number;
}

/** The Snap's wind-up (its glow). */
export interface Snap {
  sec: number;
}

export type ThanfootBeat<F = FootState, P = PizzaState> =
  /** The sock's drawn size is handed over (his foot as drawn). */
  | { beat: 'sock'; f: F; sk: Sock }
  /** He steps out of a portal (fading in as he comes: `k`), and arrives. */
  | { beat: 'portal'; f: F }
  | { beat: 'portalAt'; f: F; k: number }
  | { beat: 'arrived'; f: F }
  | { beat: 'chatter'; f: F; dt: number }
  /** A stone streaks in (its trail as it flies), and goes (in its socket, or not); it clicks in at `at`; its power
   *  called out; knocked out (it flies off at `at`: PLINK!), and called out. */
  | { beat: 'comet'; f: F; cm: Comet }
  | { beat: 'cometAt'; cm: Comet }
  | { beat: 'cometGone'; cm: Comet }
  | { beat: 'socketed'; i: number; at: { x: number; y: number } }
  | { beat: 'power'; f: F; i: number }
  | { beat: 'plink'; i: number; at: { x: number; y: number } }
  | { beat: 'knocked'; i: number }
  /** THE SNAP: the wind-up (I AM INEVITABLE, the sock blazing for `sec`), stopped (SNAP STOPPED!), its glow gone, the
   *  snap itself, and the dust off each halved pizza. */
  | { beat: 'snapWind'; f: F; sn: Snap }
  | { beat: 'snapStopped' }
  | { beat: 'snapCancelled'; sn: Snap }
  | { beat: 'snapGlowGone'; sn: Snap }
  | { beat: 'snap' }
  | { beat: 'snapWord' }
  | { beat: 'dust'; p: P }
  /** The stones' powers: SPACE's blink (from where he was to where he is), REALITY's flicker, SOUL's healing glow,
   *  TIME's drag on the peel, POWER's extra slice. */
  | { beat: 'blink'; f: F; from: { x: number; y: number } }
  | { beat: 'reality' }
  | { beat: 'soul'; f: F; dt: number }
  | { beat: 'timeSlow' }
  | { beat: 'powerStomp' };

const thBeat = (g: G, e: ThanfootBeat) => g.look.boss('thanfoot', e);

/** A stone's tint (its hex colour as a number). */
export const stoneColour = (i: number): number => parseInt(STONES[i].color.slice(1), 16);

const thanfoot = (): Brain<G> => {
  const bin = new Bin();
  let started = false;
  const collect = new Every(9, 5);
  /** What's in each socket (a stone's prop, or a stand-in for one on its way in), or null. */
  const sock: ({ destroy(): void } | null)[] = [null, null, null, null, null, null];
  const sk: Sock = { scale: () => ({ sx: 1, sy: 1 }) };
  let snapping = false;
  let snapCancel: (() => void) | null = null;
  const timers: Record<string, number> = { space: 4, reality: 5, time: 6, mind: 0 };

  const has = (id: string) => sock[STONES.findIndex((s) => s.id === id)] !== null;
  const count = () => sock.filter(Boolean).length;
  /** A socket (its design point on his foot's art, src/content/art/act7.ts SOCKETS; the sock's contact line is at
   *  282) → screen: it rides the foot as drawn. */
  const socketAt = (f: Foot, i: number) => {
    const s = f.type.scale;
    const { sx, sy } = sk.scale();
    return { x: f.x + (SOCKETS[i][0] - 110) * s * sx, y: f.y + (SOCKETS[i][1] - 282) * s * sy };
  };

  const knockOut = (g: G, i: number) => {
    sock[i] = null;
    thBeat(g, { beat: 'knocked', i });
    if (snapping) {
      snapping = false;
      snapCancel?.();
      g.banner('SNAP STOPPED!', 'One stone short', 'clear');
      thBeat(g, { beat: 'snapStopped' });
    }
  };

  const fillSocket = (g: G, f: Foot, i: number, fast = false) => {
    const h = heat(g);
    const s = STONES[i];
    const at = socketAt(f, i);
    // the tell: the stone streaks in from the sky before it clicks into the sock
    const cm: Comet = { i, x: i < 3 ? -60 : W + 60, y: 160, scale: 0.9, angle: 0 };
    thBeat(g, { beat: 'comet', f, cm });
    // (a stand-in, never smacked)
    sock[i] = { destroy: () => thBeat(g, { beat: 'cometGone', cm }) };
    const fly = fast ? 0.5 : h.windup(1.1);
    g.clock.tween({
      targets: cm,
      x: { getEnd: () => socketAt(f, i).x },
      y: { getEnd: () => socketAt(f, i).y },
      scale: 0.62,
      angle: 360,
      duration: fly * 1000,
      ease: 'Quad.In',
      onUpdate: () => thBeat(g, { beat: 'cometAt', cm }),
      onComplete: () => {
        thBeat(g, { beat: 'cometGone', cm });
        if (!f.alive || !g.inWave()) {
          sock[i] = null;
          return;
        }
        thBeat(g, { beat: 'socketed', i, at });
        const prop = hitProp(g, {
          key: `p_a7_stone_${s.id}`,
          x: socketAt(f, i).x,
          y: socketAt(f, i).y,
          scale: 0.62,
          hits: h.hits(3),
          r: 46,
          badgeDy: i === 2 || i === 3 ? -62 : -52,
          hitSfx: 'sfx_thanfoot_stonehit',
          clearSfx: 'sfx_thanfoot_stoneout',
          label: 'KNOCKED OUT!',
          follow: () => (f.alive ? socketAt(f, i) : null),
          onClear: () => {
            // the stone flies off and shatters (he can pull it back in later)
            thBeat(g, { beat: 'plink', i, at: socketAt(f, i) });
            knockOut(g, i);
          },
        });
        sock[i] = prop;
        bin.add(() => prop.destroy());
        thBeat(g, { beat: 'power', f, i });
        if (count() >= 6) startSnap(g, f);
      },
    });
  };

  const nextStone = (): number => {
    for (let i = 0; i < 6; i++) if (!sock[i]) return i;
    return -1;
  };

  const startSnap = (g: G, f: Foot) => {
    if (snapping) return;
    const h = heat(g);
    snapping = true;
    const sec = h.windup(3);
    // the sock blazes and the screen darkens towards the snap
    const sn: Snap = { sec };
    g.banner('THE SNAP!', 'Knock out a stone to stop it', 'phase', 'All six stones are in · Knock any one out before he snaps');
    thBeat(g, { beat: 'snapWind', f, sn });
    const ev = g.clock.after(sec * 1000, () => {
      thBeat(g, { beat: 'snapGlowGone', sn });
      if (!snapping || !f.alive || !g.inWave()) return;
      snapping = false;
      thBeat(g, { beat: 'snap' });
      g.dramatic(1);
      thBeat(g, { beat: 'snapWord' });
      // perfectly balanced: every pizza loses half its slices (never its last)
      for (const p of g.alivePizzas()) {
        const lose = Math.floor(p.slices / 2);
        if (lose > 0) g.combat.hitPizza(p, lose, 'HALVED!', '#d8b0ff');
        thBeat(g, { beat: 'dust', p });
      }
      // the stones are spent: the sock empties
      for (let i = 0; i < 6; i++) {
        sock[i]?.destroy();
        sock[i] = null;
      }
    });
    snapCancel = () => {
      ev.remove();
      thBeat(g, { beat: 'snapCancelled', sn });
    };
    bin.add(() => snapCancel?.());
  };

  return {
    names: ['THE INFINITY SOCK', 'INEVITABLE', 'PERFECTLY BALANCED', 'DREAD IT'],
    info: [
      'He pulls stones into his sock; each one gives him a power · Smack the stones out of the sock (all six in = the Snap)',
      'Stones come faster, and one arrives straight away · Keep the sock under six: knock out the newest first',
      'Two stones at once each time now · Clear the sock; if the Snap winds up, knock out any stone',
      'Everything faster · Keep the sock empty and finish him',
    ],
    cards: [
      {
        what: 'He pulls stones into his sock, and each one gives him a power',
        hit: 'Smack each stone out of the sock',
        miss: 'All six in and he snaps: every pizza loses half its slices',
        show: [
          { key: 'p_a7_stone_power', label: 'Power Stone', hits: (h) => h.hits(3) },
          { key: 'p_a7_stone_time', label: 'Time Stone', hits: (h) => h.hits(3) },
          { key: 'p_a7_stone_soul', label: 'Soul Stone', hits: (h) => h.hits(3) },
        ],
      },
      {
        what: 'Stones come faster, and one arrives straight away',
        hit: 'Keep the sock under six: knock out the newest first',
        miss: 'Each stone left in powers him up until you knock it out',
        show: [
          { key: 'p_a7_stone_space', label: 'Space Stone', hits: (h) => h.hits(3) },
          { key: 'p_a7_stone_reality', label: 'Reality Stone', hits: (h) => h.hits(3) },
        ],
      },
      {
        what: 'Two stones fly in at once each time now',
        hit: 'Clear the sock; if the Snap winds up, knock any stone out',
        miss: 'The Snap halves every pizza’s slices',
        show: [
          { key: 'p_a7_stone_mind', label: 'Mind Stone', hits: (h) => h.hits(3) },
          { key: 'p_a7_stone_power', label: 'Power Stone', hits: (h) => h.hits(3) },
        ],
      },
      {
        what: 'Everything comes faster',
        hit: 'Keep the sock empty and finish him',
        miss: 'Six stones in and he snaps: every pizza loses half',
        show: [
          { key: 'p_a7_stone_soul', label: 'Stones', hits: (h) => h.hits(3) },
          { key: '@boss', label: 'Thanfoot' },
        ],
      },
    ],
    update(f, dt, g) {
      const h = heat(g);
      if (!started) {
        started = true;
        thBeat(g, { beat: 'sock', f, sk });
        // he steps out of a portal
        f.puppet = true;
        f.shielded = true;
        thBeat(g, { beat: 'portal', f });
        g.clock.tween({
          targets: f,
          y: { from: (f.hoverY ?? HOVER_Y) - 200, to: (f.hoverY ?? HOVER_Y) - 20 },
          duration: 900,
          ease: 'Sine.Out',
          onUpdate: (tw) => thBeat(g, { beat: 'portalAt', f, k: tw.progress }),
          onComplete: () => {
            f.puppet = false;
            f.shielded = false;
            thBeat(g, { beat: 'arrived', f });
          },
        });
      }
      thBeat(g, { beat: 'chatter', f, dt });
      collect.every = h.cooldown(9 * [1, 1, 0.85, 0.75, 0.7][Math.min(4, f.phase)]);
      if (!snapping && collect.tick(dt) && g.inWave()) {
        const n = f.phase >= 3 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const i = nextStone();
          if (i >= 0) g.clock.after(k * 400, () => f.alive && !sock[i] && fillSocket(g, f, i));
        }
      }
      // stone powers, while each stone stays in the sock
      if (has('space')) {
        timers.space -= dt;
        if (timers.space <= 0 && !f.puppet) {
          timers.space = h.cooldown(7);
          const to = rnd(g.alivePizzas().filter((p) => p !== f.target));
          if (to) {
            const from = { x: f.cx, y: f.cy };
            f.target = to;
            f.x = to.x;
            thBeat(g, { beat: 'blink', f, from });
          }
        }
      }
      if (has('reality')) {
        timers.reality -= dt;
        if (timers.reality <= 0) {
          timers.reality = h.cooldown(8);
          const p = rnd(g.alivePizzas());
          if (p) {
            thBeat(g, { beat: 'reality' });
            g.freezePerk(p, h.stun(4));
          }
        }
      }
      if (has('soul') && f.hp < f.maxHp) {
        f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.004 * dt * (h.rank + 1) * 0.5);
        thBeat(g, { beat: 'soul', f, dt });
      }
      if (has('time')) {
        timers.time -= dt;
        if (timers.time <= 0) {
          timers.time = h.cooldown(9);
          g.peel.slow(h.stun(1.8));
          thBeat(g, { beat: 'timeSlow' });
        }
      }
      if (has('mind') && !(g.hurryT > 0)) g.hurry(1.18, 1.5);
    },
    onPhase(f, phase, g) {
      // one stone per phase: each new phase starts by pulling one in at once
      if (phase >= 2) {
        const i = nextStone();
        if (i >= 0) g.clock.after(1200, () => f.alive && !sock[i] && fillSocket(g, f, i, true));
      }
    },
    onStomp(_f, p, g) {
      if (has('power') && !p.dead) {
        thBeat(g, { beat: 'powerStomp' });
        g.combat.hitPizza(p, 1, 'POWER!', '#b04dff');
      }
    },
    onDeath(f, g) {
      bin.flush();
      for (let i = 0; i < 6; i++) sock[i] = null;
      g.hurryT = 0;
      deathBurst(g, f, [0x8a5fb0, 0xe3b23c, ...STONES.map((_s, i) => stoneColour(i))], 'KRA-KOOM!', 'sfx_thanfoot_snap');
      act(g, { beat: 'lastLine', f, line: 'I... AM... INEVITA—', dy: 160, ms: 2000 });
    },
  };
};

export const ACT7: Record<string, () => Brain<G>> = { lexlugtoe, doomstomp, ultoe, thanfoot };
