// The god peels' signature moves and passives' rules (src/content/peels/gods.ts), plus the God Peel's, built on the
// hero kit (src/core/heroKit.ts), in the core (plain state, the game clock, no Phaser). Registered by move id and peel id, like the heroes in heroMoves.ts. What they look and sound like is
// src/game/godView.ts (GodMovesLook below), drawn from the plain state objects here.
//
// Every god passive goes through godPassives(), which adds two shared rules to its damage:
// - King of the Gods: wearing Zeus's look over another god peel gives it +10% damage.
// - Home ground: a Greek god deals +10% in the Labyrinth and Tartarus (Act 9). Act 9 scales an ability's
//   generic effects; the gods' moves are hand-built, so their bonus lives here.
//
// The Kratos Peel is the showpiece: a 30 s rage (Spartan Rage) with a flaming head, an ember stream, a fire
// ribbon trail, fire rings where smacks land and a flame countdown bar; and the Spinning Blade passive, chained
// blades that orbit the peel (one more each new act of the run, up to 5) and catch fire in the rage.
//
// Gameplay randomness is rng.play (src/core/rng.ts), cosmetic crand (the view's); gameplay timing is on the game clock or the kit's
// frame.

import { HOVER_Y, TABLE_Y, W } from '../config';
import { GOD_PEEL } from '../data/moveNames';
import { MOVE_N, PASSIVE_N } from '../data/moveNums';
import { actOf } from '../data/stages';
import { placeStats } from '../data/placeEffects';
import type { LocationId } from '../art/backdrops';
import type { ThrowData as ThrowFx } from '../effects/actions';
import { Action, Flight, Prop, Target, Unit } from '../effects';
import type { FootState } from './foot';
import { HeroKit, getRandom, registerMoves, registerPassives, shuffle, timed, type Passive } from './heroKit';
import { NIGHT, type Flier, type Spell, type Timed } from './heroMoves';
import type { PizzaState } from './pizza';
import { rng } from './rng';

const FIRE = 0xff6a1a;
const GOLD = 0xffd23f;

/** The Kratos Peel's orbiting blades this frame (drawn by the view; their hits are the rules'). */
export interface Blades {
  n: number;
  /** The first blade's angle round the peel. */
  ang: number;
  raging: boolean;
  /** The peel's place, the orbit's centre. */
  x: number;
  y: number;
  /** The orbit's radius. */
  r: number;
}

/** A pizza crowned, lit or blessed while a move runs (Queen's Decree, Radiance). */
export interface Blessed extends Timed {
  pies: PizzaState[];
}

/** Feet held by a move while it runs (Charm's hearts). */
export interface Spellbound extends Timed {
  feet: FootState[];
}

/** Poseidon's wave as it crosses: its face's x, which way it goes. */
export interface Wave extends Timed {
  x: number;
  dir: number;
}

/** Something that crosses the screen on the kit's frame (the Sun Chariot, the Golden Boar): where it is now. */
export interface Runner extends Timed {
  x: number;
  y: number;
  ltr: boolean;
}

/** Hephaestus's anvil (where it fell). */
export interface Anvil {
  x: number;
}

/** What the gods' rules tell their view (src/game/godView.ts GodMovesView draws it): each moment, with the plain
 *  state objects above and in heroMoves.ts. The view never writes them. */
export interface GodMovesLook {
  /** The run's peel is set (the God Peel's halo goes with it when it's another). */
  peelSet: (id: string) => void;
  /** A pizza restored (Hearth, Harvest, Golden Apples, Baldur): its heal burst. */
  healBurst: (p: PizzaState) => void;
  // the Kratos Peel
  spartaaa: () => void;
  rage: (s: Spell) => void;
  rageLoop: (s: Spell) => void;
  rageStep: (s: Spell, dt: number, left: number) => void;
  rageOff: (s: Spell, quiet: boolean) => void;
  fireSmack: (f: FootState, x: number, y: number) => void;
  blades: (b: Blades) => void;
  bladeHit: (x: number, y: number, raging: boolean) => void;
  bladesOff: () => void;
  bladeUp: (n: number) => void;
  // Zeus
  wrath: () => void;
  wrathBeat: () => void;
  wrathEnd: () => void;
  // Hera
  decree: (s: Blessed) => void;
  decreeStep: (s: Blessed) => void;
  decreeEnd: (s: Blessed) => void;
  decreed: (f: FootState, p: PizzaState) => void;
  // Poseidon
  earthshaker: (tri: Flier) => void;
  tridentAt: (tri: Flier) => void;
  tridentDown: (tri: Flier) => void;
  wave: (s: Wave) => void;
  waveStep: (s: Wave) => void;
  waveEnd: (s: Wave) => void;
  // Demeter
  harvest: (pies: readonly PizzaState[]) => void;
  bounty: (p: PizzaState) => void;
  // Athena
  aegis: (s: Timed) => void;
  aegisStep: (s: Timed) => void;
  aegisEnd: (s: Timed) => void;
  aegisBlock: (f: FootState) => void;
  /** Wisdom: the next shop's cards, rolled now (the view names the one that fits the build best). */
  athena: (ids: string[], owned: Record<string, number>) => void;
  // Apollo
  chariot: (s: Runner) => void;
  chariotStep: (s: Runner) => void;
  scorched: (f: FootState) => void;
  chariotEnd: (s: Runner) => void;
  sunArrow: (f: FootState) => void;
  // Artemis
  moon: (s: Timed) => void;
  moonStep: (s: Timed, prey: FootState | undefined) => void;
  moonEnd: (s: Timed) => void;
  moonshot: (f: FootState) => void;
  // Ares
  warCry: () => void;
  warRings: (pies: readonly PizzaState[]) => void;
  warStep: (pies: readonly PizzaState[]) => void;
  chomp: (p: PizzaState) => void;
  // Aphrodite
  charm: () => void;
  hearts: (s: Spellbound) => void;
  heartsStep: (s: Spellbound) => void;
  smitten: (f: FootState, dt: number) => void;
  heartsEnd: (s: Spellbound) => void;
  // Hephaestus
  forge: (a: Anvil) => void;
  forgeRing: (a: Anvil) => void;
  forgeSpark: (a: Anvil, f: FootState) => void;
  forgeStep: (a: Anvil) => void;
  forgeEnd: (a: Anvil) => void;
  // Hermes
  messenger: (s: Spell) => void;
  dart: (s: Spell, f: FootState) => void;
  messengerOff: (s: Spell) => void;
  // Dionysus
  revel: () => void;
  revelStep: (dt: number) => void;
  cheers: (p: PizzaState) => void;
  // Hestia
  hearth: () => void;
  hearthGlow: (p: PizzaState) => void;
  // Hades
  underworld: () => void;
  draggedDown: (f: FootState) => void;
  underworldHit: (f: FootState) => void;
  // Persephone
  spring: () => void;
  springBack: (p: PizzaState) => void;
  // Nike
  victoryWings: (s: Spell) => void;
  wingsStep: (s: Spell, now: number) => void;
  wingsOff: (s: Spell) => void;
  nikeGlint: (f: FootState) => void;
  // Nyx
  nightfall: () => void;
  nightfallOn: (s: Timed) => void;
  nightfallStep: (s: Timed) => void;
  nightfallEnd: (s: Timed) => void;
  // Odin
  allfather: (s: Timed) => void;
  allfatherStep: (s: Timed) => void;
  allfatherEnd: (s: Timed) => void;
  raven: (r: Flier, side: number) => void;
  ravenAt: (r: Flier) => void;
  ravenMark: (f: FootState) => void;
  ravenGone: (r: Flier) => void;
  spear: (sp: Flier) => void;
  spearAt: (sp: Flier) => void;
  spearHit: (sp: Flier, f: FootState) => void;
  runes: (live: readonly FootState[], now: number) => void;
  runesOff: () => void;
  weakPointHit: (x: number, y: number) => void;
  // Thor
  thunderGod: () => void;
  hammer: (s: Timed) => void;
  hammerStep: (s: Timed) => void;
  hammerDown: (s: Timed) => void;
  mjolnir: () => void;
  // Loki
  mischief: (s: Spell) => void;
  mischiefOn: (s: Spell) => void;
  mischiefStep: (s: Spell, now: number) => void;
  mischiefOff: (s: Spell) => void;
  wrongPeel: (f: FootState) => void;
  swapped: (f: FootState) => void;
  // Frigg
  foresight: (s: Spell) => void;
  foresightStep: (s: Spell, live: readonly FootState[]) => void;
  foresightEnd: (s: Spell) => void;
  foreseen: (f: FootState) => void;
  woven: (p: PizzaState) => void;
  // Freya
  falcon: (s: Spell) => void;
  falconOn: (s: Spell) => void;
  talons: (x: number, y: number) => void;
  talon: (x: number, y: number, o: FootState) => void;
  talonsDone: () => void;
  falconStep: (s: Spell, now: number) => void;
  falconOff: (s: Spell) => void;
  doubleGold: (f: FootState) => void;
  // Freyr
  boar: (s: Runner) => void;
  boarStep: (s: Runner) => void;
  gored: (f: FootState) => void;
  boarEnd: (s: Runner) => void;
  // Tyr
  oathOn: () => void;
  oathSworn: () => void;
  oathStep: (sworn: boolean) => void;
  oathOff: () => void;
  // Heimdall
  gjallarhorn: () => void;
  hornWard: (f: FootState, n: number) => void;
  watchman: (p: PizzaState) => void;
  // Baldur
  radiance: (s: Blessed) => void;
  radianceStep: (s: Blessed) => void;
  radianceEnd: (s: Blessed) => void;
  radiant: (f: FootState) => void;
  // Hel
  halfDeath: () => void;
  halved: (f: FootState) => void;
  // Njord
  seaWind: (s: Timed) => void;
  seaWindStep: (s: Timed, dt: number) => void;
  seaWindEnd: (s: Timed) => void;
  // Skadi
  frozenHit: () => void;
  // Idun
  apples: (first: boolean) => void;
  apple: (ap: Flier) => void;
  appleAt: (ap: Flier) => void;
  appleLanded: (ap: Flier, p: PizzaState) => void;
  // Bragi
  sagaStep: () => void;
  verse: (n: number) => void;
  // the God Peel
  divineFeast: () => void;
  feastStrike: () => void;
  feastHeal: (pies: readonly PizzaState[]) => void;
  halo: (now: number) => void;
  haloOff: () => void;
}

const alive = (k: HeroKit) => k.host.pizzas().filter((p) => !p.dead);
const now = (k: HeroKit) => k.host.now();
/** A per-wave timer: is this move still running? */
const on = (k: HeroKit, key: string) => Number(k.wv[key] ?? 0) > now(k);
const until = (k: HeroKit, key: string, sec: number) => (k.wv[key] = now(k) + sec);

/** Float a foot back up to the top (bosses are knocked back instead). */
function toTop(k: HeroKit, f: FootState, stun = 0, ms = 600): void {
  if (f.isBossLike) {
    f.knock(900);
    if (stun) k.stun(f, stun);
    return;
  }
  if (f.puppet) return;
  f.puppet = true;
  k.clock.tween({
    targets: f,
    y: HOVER_Y - 30,
    duration: ms,
    ease: 'Sine.Out',
    onComplete: () => {
      f.puppet = false;
      if (!f.alive) return;
      f.vy = 0;
      f.setState('hover');
      if (stun) k.stun(f, stun);
    },
  });
}

/** A pizza's fresh-and-full restore (Hearth, Golden Apples). */
function restore(k: HeroKit, p: PizzaState, slices = 99, fresh = true): void {
  k.host.heal(p, slices);
  if (fresh && p.freshOn) p.setFresh(p.maxFresh);
  k.gods.healBurst(p);
}

const weakest = (k: HeroKit) => [...alive(k)].sort((a, b) => a.slices / a.maxSlices - b.slices / b.maxSlices)[0];

const flier = (x: number, y: number, f: FootState | null = null): Flier => ({ x, y, angle: 0, ltr: true, f, u: 0 });

// ——— shared rules for every god ———
const isGreek = (k: HeroKit, id: string) => k.host.pantheon(id) === 'greek';
const isGod = (k: HeroKit, id: string) => !!k.host.pantheon(id);

/** King of the Gods and home ground, on top of a god's own damage rule. */
function godPassives(list: Record<string, Passive>): Record<string, Passive> {
  const out: Record<string, Passive> = {};
  for (const [id, p] of Object.entries(list)) {
    out[id] = {
      ...p,
      dmgMult: (k, f, source) => {
        let m = p.dmgMult?.(k, f, source) ?? 1;
        if (id !== 'hero:zeus' && k.host.skin() === 'hero:zeus' && isGod(k, id)) m *= PASSIVE_N.zeus.up;
        // (home ground: the place's effects, src/data/placeEffects.ts)
        const home = placeStats(k.host.location() as LocationId | null).homeGround;
        if (isGreek(k, id) && home > 0) m *= 1 + home;
        return m;
      },
    };
  }
  return out;
}

// ——— the Kratos Peel ———

/** The Spinning Blade: chained blades orbiting the peel. Each hits every foot it passes through, at most once per
 *  foot every 0.5 s. */
function blades(k: HeroKit, dt: number): void {
  const N = PASSIVE_N.kratos;
  const n = Math.min(N.most, Number(k.st.blades ?? 1));
  const raging = !!k.st.breaker;
  // one turn every 1.2 s; twice as fast in the rage
  const spin = ((Math.PI * 2) / 1.2) * (raging ? 2 : 1);
  const ang = (k.st.bladeA = Number(k.st.bladeA ?? 0) + spin * dt);
  const p = k.host.peelPos();
  const R = 120;
  const lastHit = bladeHits(k);
  k.gods.blades({ n, ang, raging, x: p.x, y: p.y, r: R });
  for (let i = 0; i < n; i++) {
    const a = ang + (i / n) * Math.PI * 2;
    const bx = p.x + Math.cos(a) * R;
    const by = p.y + Math.sin(a) * R;
    const tang = a + Math.PI / 2;
    // (a blade's hit can end the wave: the blades after it stop hitting)
    if (!k.host.inWave()) continue;
    for (const f of k.host.live()) {
      if (f.distanceTo(bx + Math.cos(tang) * 24, by + Math.sin(tang) * 24) > 46) continue;
      const t0 = lastHit.get(f) ?? -9;
      if (now(k) - t0 < N.every) continue;
      lastHit.set(f, now(k));
      k.host.hurt(f, N.hit, { knock: 90, quiet: false });
      if (raging) k.burn(f, 1, 2);
      k.gods.bladeHit(bx, by, raging);
    }
  }
}
const bladeMap = new WeakMap<HeroKit, WeakMap<FootState, number>>();
function bladeHits(k: HeroKit): WeakMap<FootState, number> {
  let m = bladeMap.get(k);
  if (!m) bladeMap.set(k, (m = new WeakMap()));
  return m;
}

// ——— the moves ———
registerMoves({
  // ——— the Kratos Peel ———
  spartaaa: (k) => {
    const G = k.gods;
    const s: Spell = { r: null };
    // the shout: the text slams on, the camera shakes, the music ducks
    G.spartaaa();
    const N = MOVE_N.spartaaa;
    k.transform({
      label: 'ENRAGED',
      sec: N.sec,
      color: FIRE,
      sfx: 'sfx_hero_spartanrage',
      endSfx: 'sfx_hero_ragehiss',
      start: () => {
        k.mods.dmg = N.dmg;
        k.st.breaker = true;
        s.r = k.running;
        G.rage(s);
        k.clock.after(900, () => {
          if (!k.running || k.running.label !== 'ENRAGED') return;
          G.rageLoop(s);
        });
        k.onHit = (f, x, y) => {
          // every enraged smack: the aimed foot took the boosted hit; the ones round it take a normal one
          G.fireSmack(f, x, y);
          k.burn(f, N.burn, N.burnSec);
          if (f.alive) f.knock(600);
          for (const o of k.host.live()) {
            if (o === f || o.distanceTo(x, y) > N.reach) continue;
            k.host.hurt(o, 1, { knock: 600, quiet: true });
            if (o.alive) k.burn(o, N.burn, N.burnSec);
          }
          k.look.shake(90, 0.005);
        };
      },
      tick: (dt, left) => G.rageStep(s, dt, left),
      end: () => {
        k.st.breaker = false;
        G.rageOff(s, k.quietEnd);
      },
    });
  },

  // ——— Greek gods ———
  wrathOlympus: (k) => {
    const G = k.gods;
    G.wrath();
    const sky = k.overlay({ kind: 'tint', color: 0x2a3a6a, alpha: 0.4, blend: 'multiply' }, 250);
    const N = MOVE_N.wrathOlympus;
    let beat = 0;
    const struck = new Set<FootState>();
    timed(
      k,
      N.sec,
      (dt) => {
        beat -= dt;
        if (beat > 0) return;
        beat = 0.22;
        // a few bolts each beat, until every foot has been struck (then they keep coming)
        const pool = k.host.live();
        const fresh = pool.filter((f) => !struck.has(f));
        const pick = shuffle(fresh.length ? fresh : pool).slice(0, 3);
        for (const f of pick) {
          struck.add(f);
          k.look.strike(f.cx, f.cy, 0xd8f0ff);
          k.host.hurt(f, N.hit, { knock: 260 });
          k.host.runFx([Action.Chain(Unit.Mult(N.chain), Unit.Count(N.jumps), Target.Struck)], { foot: f, x: f.cx, y: f.cy }, 0x9fd8ff);
        }
        if (pick.length) G.wrathBeat();
      },
      () => {
        sky.end(500);
        G.wrathEnd();
      },
    );
  },

  queensDecree: (k) => {
    const s: Blessed = { t: 0, pies: [] };
    until(k, 'decree', MOVE_N.queensDecree.sec);
    for (const p of alive(k)) {
      p.flags.heraFirst = true;
      s.pies.push(p);
    }
    k.gods.decree(s);
    timed(
      k,
      MOVE_N.queensDecree.sec,
      (_dt, t) => {
        s.t = t;
        k.gods.decreeStep(s);
      },
      () => {
        for (const p of s.pies) p.flags.heraFirst = false;
        k.gods.decreeEnd(s);
      },
    );
  },

  earthshaker: (k) => {
    const G = k.gods;
    const p0 = k.host.peelPos();
    const tri = flier(p0.x, -120);
    G.earthshaker(tri);
    k.clock.tween({
      targets: tri,
      y: TABLE_Y - 60,
      duration: 260,
      ease: 'Quad.In',
      onUpdate: () => G.tridentAt(tri),
      onComplete: () => {
        G.tridentDown(tri);
        // a wall of water sweeps across from the trident's side
        const ltr = tri.x < W / 2;
        const hit = new Set<FootState>();
        const dir = ltr ? 1 : -1;
        const s: Wave = { t: 0, x: ltr ? -200 : W + 200, dir };
        G.wave(s);
        timed(
          k,
          1.3,
          (dt, t) => {
            const prevX = s.x;
            s.x += dir * (W + 400) * (dt / 1.3);
            s.t = t;
            G.waveStep(s);
            // everything the wave's face swept this frame (between where it was and where it is now, and the foot's
            // width): checking only ±90 px of the face each frame let feet slip through on a long frame or as they moved
            const lo = Math.min(prevX, s.x) - 140;
            const hi = Math.max(prevX, s.x) + 140;
            for (const f of k.host.live()) {
              if (hit.has(f) || f.cx < lo || f.cx > hi) continue;
              hit.add(f);
              k.host.hurt(f, MOVE_N.earthshaker.hit, { knock: 1200 });
              if (f.alive) k.slow(f, MOVE_N.earthshaker.slow, MOVE_N.earthshaker.sec);
            }
          },
          () => {
            G.waveEnd(s);
            // the wave has crossed the whole table: anything still standing it hasn't touched (a foot that dodged
            // sideways through it, or came down from above as it passed) is caught in its wash
            for (const f of k.host.live()) {
              if (hit.has(f)) continue;
              hit.add(f);
              k.host.hurt(f, MOVE_N.earthshaker.hit, { knock: 1200 });
              if (f.alive) k.slow(f, MOVE_N.earthshaker.slow, MOVE_N.earthshaker.sec);
            }
          },
        );
      },
    });
  },

  harvest: (k) => {
    const pz = alive(k).sort((a, b) => a.x - b.x);
    // wheat bursts up between (and either side of) the pizzas
    k.gods.harvest(pz);
    for (const p of pz) restore(k, p, MOVE_N.harvest.slices, true);
  },

  aegis: (k) => {
    until(k, 'aegis', MOVE_N.aegis.sec);
    const s: Timed = { t: 0 };
    k.gods.aegis(s);
    timed(
      k,
      MOVE_N.aegis.sec,
      (_dt, t) => {
        s.t = t;
        k.gods.aegisStep(s);
      },
      () => k.gods.aegisEnd(s),
    );
  },

  sunChariot: (k) => {
    const G = k.gods;
    const ltr = rng.play() < 0.5;
    const s: Runner = { t: 0, x: ltr ? -300 : W + 300, y: 190, ltr };
    G.chariot(s);
    const sky = k.overlay({ kind: 'tint', color: 0xffb020, alpha: 0.18, blend: 'add' }, 300);
    const hit = new Set<FootState>();
    timed(
      k,
      2.4,
      (_dt, t) => {
        const u = t / 2.4;
        s.t = t;
        s.x = ltr ? -300 + (W + 600) * u : W + 300 - (W + 600) * u;
        s.y = 190 + Math.sin(t * 9) * 8;
        G.chariotStep(s);
        // the sun's heat rains down in a band below it
        for (const f of k.host.live()) {
          if (hit.has(f) || Math.abs(f.cx - s.x) > 110) continue;
          hit.add(f);
          k.burn(f, MOVE_N.sunChariot.burn, MOVE_N.sunChariot.sec);
          G.scorched(f);
          k.host.hurt(f, 0.5, { knock: 120, quiet: true });
        }
      },
      () => {
        G.chariotEnd(s);
        sky.end(400);
      },
    );
  },

  huntersMoon: (k) => {
    until(k, 'moon', MOVE_N.huntersMoon.sec);
    const s: Timed = { t: 0 };
    k.gods.moon(s);
    const tint = k.overlay({ kind: 'tint', color: 0x3a4a7a, alpha: 0.25, blend: 'multiply' }, 400);
    timed(
      k,
      MOVE_N.huntersMoon.sec,
      (_dt, t) => {
        s.t = t;
        // the prey: a silver ring round the toughest foot
        k.gods.moonStep(s, k.toughest(1)[0]);
      },
      () => {
        k.gods.moonEnd(s);
        tint.end(500);
      },
    );
  },

  warCry: (k) => {
    k.gods.warCry();
    k.transform({
      label: 'WAR',
      sec: MOVE_N.warCry.sec,
      color: 0xe0402a,
      shout: 'WAR CRY!',
      start: () => {
        k.mods.dmg = MOVE_N.warCry.dmg;
        until(k, 'war', MOVE_N.warCry.sec);
        k.gods.warRings(alive(k));
      },
      tick: () => k.gods.warStep(alive(k)),
      end: () => (k.wv.war = 0),
    });
  },

  charm: (k) => {
    const G = k.gods;
    G.charm();
    const pink = k.overlay({ kind: 'tint', color: 0xff7ab8, alpha: 0.14, blend: 'add' }, 200);
    const s: Spellbound = { t: 0, feet: [] };
    for (const f of k.host.live()) {
      s.feet.push(f);
      f.brain.charmed = 1;
      if (f.isBossLike) k.slow(f, 0.5, MOVE_N.charm.sec);
    }
    G.hearts(s);
    timed(
      k,
      MOVE_N.charm.sec,
      (dt, t) => {
        s.t = t;
        G.heartsStep(s);
        for (const f of s.feet) {
          if (!f.alive || f.isBossLike || f.puppet) continue;
          // smitten: they drift dreamily back up the screen
          k.stun(f, 0.2);
          f.y = Math.max(HOVER_Y - 30, f.y - 110 * dt);
          f.x += Math.sin(t * 2 + f.cx) * 30 * dt;
          G.smitten(f, dt);
        }
      },
      () => {
        pink.end(400);
        for (const f of s.feet) {
          f.brain.charmed = 0;
          if (f.alive && !f.isBossLike && (f.state === 'descend' || f.state === 'hover')) f.setState('hover');
        }
        G.heartsEnd(s);
      },
    );
  },

  forge: (k) => {
    const G = k.gods;
    const p0 = k.host.peelPos();
    const a: Anvil = { x: Math.max(200, Math.min(W - 200, p0.x)) };
    G.forge(a);
    k.transform({
      label: 'FORGE',
      sec: MOVE_N.forge.sec,
      color: 0xff8a2a,
      shout: 'FORGE!',
      start: () => {
        k.onHit = () => {
          // the anvil rings: sparks fly off it at two feet
          G.forgeRing(a);
          const pick = k.random(MOVE_N.forge.feet);
          for (const f of pick) {
            G.forgeSpark(a, f);
            k.host.hurt(f, MOVE_N.forge.hit, { knock: 150, quiet: true });
          }
        };
      },
      tick: () => G.forgeStep(a),
      end: () => G.forgeEnd(a),
    });
  },

  messenger: (k) => {
    const G = k.gods;
    const s: Spell = { r: null };
    G.messenger(s);
    let gap = 0;
    k.transform({
      label: 'MESSENGER',
      sec: MOVE_N.messenger.sec,
      color: 0x7be0a0,
      shout: 'MESSENGER!',
      sfx: 'sfx_hero_messenger',
      tick: (dt) => {
        gap -= dt;
        if (gap > 0) return;
        gap = MOVE_N.messenger.gap;
        const live = k.host.live();
        if (!live.length) return;
        // in turn: the foot it smacked longest ago
        const f = live.sort((a, b) => Number(a.brain.hermesT ?? 0) - Number(b.brain.hermesT ?? 0))[0];
        f.brain.hermesT = now(k);
        G.dart(s, f);
        k.host.hurt(f, MOVE_N.messenger.hit, { knock: 200 });
      },
      end: () => G.messengerOff(s),
    });
  },

  revel: (k) => {
    k.gods.revel();
    until(k, 'revel', MOVE_N.revel.sec);
    const tint = k.overlay({ kind: 'tint', color: 0x9a4ad0, alpha: 0.14, blend: 'add' }, 300);
    timed(
      k,
      MOVE_N.revel.sec,
      (dt, t) => {
        for (const f of k.host.live()) {
          k.slow(f, MOVE_N.revel.slow, 0.2);
          // they stagger about like they've had one too many
          if (!f.isBossLike && !f.puppet) f.x += Math.sin(t * 3 + f.cy * 0.01) * 70 * dt;
        }
        k.gods.revelStep(dt);
      },
      () => tint.end(400),
    );
  },

  hearth: (k) => {
    k.gods.hearth();
    const warm = k.overlay({ kind: 'tint', color: 0xff9a3a, alpha: 0.2, blend: 'add' }, 400);
    k.clock.after(1400, () => warm.end(800));
    for (const p of alive(k)) {
      restore(k, p, 99, true);
      k.gods.hearthGlow(p);
    }
  },

  underworld: (k) => {
    k.gods.underworld();
    const tint = k.overlay({ kind: 'tint', color: 0x2a1a4a, alpha: 0.35, blend: 'multiply' }, 200);
    k.clock.after(1300, () => tint.end(600));
    for (const f of k.host.live()) {
      if (!f.isBossLike && f.hp / f.maxHp < MOVE_N.underworld.below) {
        // dragged down: ghostly hands pull it under
        k.gods.draggedDown(f);
        k.host.kill(f);
      } else {
        k.host.hurt(f, MOVE_N.underworld.hit, { knock: 300 });
        k.gods.underworldHit(f);
      }
    }
  },

  springReturns: (k) => {
    k.gods.spring();
    const dead = k.host.pizzas().filter((p) => p.dead);
    if (dead.length && !k.st.spring) {
      // once a run: a destroyed pizza comes back on full slices
      k.st.spring = true;
      const p = dead[0];
      k.host.revive(p, p.maxSlices);
      k.gods.springBack(p);
    } else for (const p of alive(k)) restore(k, p, 1, false);
  },

  victoryWings: (k) => {
    const s: Spell = { r: null };
    k.transform({
      label: 'VICTORY',
      sec: MOVE_N.victoryWings.sec,
      color: 0xffd23f,
      shout: 'VICTORY WINGS!',
      sfx: 'sfx_hero_wings',
      start: () => {
        until(k, 'nike', MOVE_N.victoryWings.sec);
        s.r = k.running;
        k.gods.victoryWings(s);
      },
      tick: () => k.gods.wingsStep(s, now(k)),
      end: () => {
        k.wv.nike = 0;
        k.gods.wingsOff(s);
      },
    });
  },

  nightfall: (k) => {
    k.gods.nightfall();
    const dark = k.overlay({ kind: 'dark', alpha: 0.95, spot: 110, color: 0x02020a }, 250);
    const s: Timed = { t: 0 };
    const N = MOVE_N.nightfall;
    for (const f of k.host.live()) {
      k.stun(f, N.sec);
      k.mark(f, N.mark, N.markSec);
    }
    // stars in the dark, and a glow round the peel
    k.gods.nightfallOn(s);
    timed(
      k,
      N.sec,
      (_dt, t) => {
        s.t = t;
        k.gods.nightfallStep(s);
      },
      () => {
        dark.end(500);
        k.gods.nightfallEnd(s);
      },
    );
  },

  // ——— Norse gods ———
  allfather: (k) => {
    const G = k.gods;
    const dim = k.overlay({ kind: 'tint', color: 0x1a2a4a, alpha: 0.35, blend: 'multiply' }, 300);
    // the single eye opens over the table
    const s: Timed = { t: 0 };
    G.allfather(s);
    timed(
      k,
      3.2,
      (_dt, t) => {
        s.t = t;
        G.allfatherStep(s);
      },
      () => {
        dim.end(500);
        G.allfatherEnd(s);
      },
    );
    // two ravens fly out and mark every foot
    k.clock.after(600, () => {
      if (!k.host.inWave()) return;
      const live = k.host.live();
      [0, 1].forEach((side) => {
        const r = flier(W / 2, 200);
        G.raven(r, side);
        const mine = live.filter((_f, i) => i % 2 === side).sort((a, b) => a.cx - b.cx);
        const path = [...mine.map((f) => ({ x: f.cx, y: f.cy - 60, f })), { x: side ? W + 200 : -200, y: 120, f: null as FootState | null }];
        let i = 0;
        const hop = (): void => {
          const pt = path[i++];
          if (!pt) return G.ravenGone(r);
          k.clock.tween({
            targets: r,
            x: pt.x,
            y: pt.y,
            duration: 220,
            ease: 'Sine.InOut',
            onUpdate: () => G.ravenAt(r),
            onComplete: () => {
              if (pt.f?.alive) {
                k.mark(pt.f, MOVE_N.allfather.mark, MOVE_N.allfather.sec);
                G.ravenMark(pt.f);
              }
              hop();
            },
          });
        };
        hop();
      });
    });
    // then Gungnir strikes the 4 toughest
    k.clock.after(1900, () => {
      if (!k.host.inWave()) return;
      for (const [i, f] of k.toughest(MOVE_N.allfather.feet).entries()) {
        k.clock.after(i * 160, () => {
          if (!f.alive) return;
          const sp = flier(f.cx, -200, f);
          G.spear(sp);
          k.clock.tween({
            targets: sp,
            y: f.cy - 40,
            duration: 160,
            ease: 'Quad.In',
            onUpdate: () => G.spearAt(sp),
            onComplete: () => {
              k.host.hurt(f, MOVE_N.allfather.hit, { knock: 500 });
              G.spearHit(sp, f);
            },
          });
        });
      }
    });
  },

  thunderGod: (k) => {
    const G = k.gods;
    G.thunderGod();
    const sky = k.overlay({ kind: 'tint', color: 0x1a2440, alpha: 0.5, blend: 'multiply' }, 300);
    // the hammer is raised over the peel, crackling
    const s: Timed = { t: 0 };
    G.hammer(s);
    timed(
      k,
      0.9,
      (_dt, t) => {
        s.t = t;
        G.hammerStep(s);
      },
      () => {
        G.hammerDown(s);
        for (const f of k.host.live()) {
          k.look.strike(f.cx, f.cy, 0xd8f0ff);
          k.host.hurt(f, MOVE_N.thunderGod.hit, { knock: 400 });
          k.host.runFx([Action.Chain(Unit.Mult(MOVE_N.thunderGod.chain), Unit.Count(MOVE_N.thunderGod.jumps), Target.Struck)], { foot: f, x: f.cx, y: f.cy }, 0x9fd8ff);
        }
        k.clock.after(700, () => sky.end(500));
      },
    );
  },

  mischief: (k) => {
    const s: Spell = { r: null };
    k.gods.mischief(s);
    k.transform({
      label: 'MISCHIEF',
      sec: MOVE_N.mischief.sec,
      color: 0x7be04a,
      shout: 'MISCHIEF!',
      start: () => {
        until(k, 'loki', MOVE_N.mischief.sec);
        s.r = k.running;
        k.gods.mischiefOn(s);
      },
      tick: () => k.gods.mischiefStep(s, now(k)),
      end: () => {
        k.wv.loki = 0;
        k.gods.mischiefOff(s);
      },
    });
  },

  foresight: (k) => {
    const s: Spell = { r: null };
    k.gods.foresight(s);
    const tint = k.overlay({ kind: 'tint', color: 0xc8b0ff, alpha: 0.1, blend: 'add' }, 300);
    k.transform({
      label: 'FORESIGHT',
      sec: MOVE_N.foresight.sec,
      color: 0xc8b0ff,
      shout: 'FORESIGHT!',
      sfx: 'sfx_hero_foresight',
      start: () => until(k, 'frigg', MOVE_N.foresight.sec),
      // a ghost of each stomp, a second before it lands
      tick: () => k.gods.foresightStep(s, k.host.live()),
      end: () => {
        k.wv.frigg = 0;
        k.gods.foresightEnd(s);
        tint.end(400);
      },
    });
  },

  falconCloak: (k) => {
    const G = k.gods;
    const s: Spell = { r: null };
    G.falcon(s);
    k.transform({
      label: 'FALCON CLOAK',
      sec: MOVE_N.falconCloak.sec,
      color: 0xffb0d8,
      shout: 'FALCON CLOAK!',
      sfx: 'sfx_hero_falcon',
      start: () => {
        G.falconOn(s);
        k.onHit = (f, x, y) => {
          // a diving strike: talons rake the two feet nearest it too
          G.talons(x, y);
          const near = k.host
            .live()
            .filter((o) => o !== f)
            .sort((a, b) => a.distanceTo(x, y) - b.distanceTo(x, y))
            .slice(0, MOVE_N.falconCloak.feet);
          for (const o of near) {
            G.talon(x, y, o);
            k.host.hurt(o, MOVE_N.falconCloak.hit, { knock: 220, quiet: true });
          }
          G.talonsDone();
        };
      },
      tick: () => G.falconStep(s, now(k)),
      end: () => G.falconOff(s),
    });
  },

  goldenBoar: (k) => {
    const G = k.gods;
    const ltr = k.host.peelPos().x > W / 2;
    const y = TABLE_Y - 140;
    const s: Runner = { t: 0, x: ltr ? -200 : W + 200, y, ltr };
    G.boar(s);
    const hit = new Set<FootState>();
    timed(
      k,
      1.6,
      (_dt, t) => {
        const u = t / 1.6;
        s.t = t;
        s.x = ltr ? -200 + (W + 400) * u : W + 200 - (W + 400) * u;
        s.y = y + Math.abs(Math.sin(t * 14)) * -14;
        G.boarStep(s);
        for (const f of k.host.live()) {
          if (hit.has(f) || Math.abs(f.cx - s.x) > 100 || f.cy < y - 320) continue;
          hit.add(f);
          k.host.hurt(f, MOVE_N.goldenBoar.hit, { knock: 900 });
          // gold coins tumble out behind it
          k.host.tips(MOVE_N.goldenBoar.tips, f.cx, f.cy);
          G.gored(f);
        }
      },
      () => G.boarEnd(s),
    );
  },

  oathTyr: (k) => {
    const N = MOVE_N.oathTyr;
    let phase = 0;
    k.transform({
      label: 'OATH OF TYR',
      sec: N.lost + N.after,
      color: 0xff6a4a,
      shout: 'OATH OF TYR!',
      sfx: 'sfx_hero_oath',
      start: () => {
        // the sacrifice: your smacks can't reach anything for 5 s
        k.mods.reach = 0.0001;
        k.gods.oathOn();
      },
      tick: (_dt, left) => {
        if (phase === 0 && left <= N.after) {
          phase = 1;
          k.mods.reach = 1;
          k.mods.dmg = N.dmg;
          k.gods.oathSworn();
        }
        k.gods.oathStep(phase > 0);
      },
      end: () => k.gods.oathOff(),
    });
  },

  gjallarhorn: (k) => {
    k.gods.gjallarhorn();
    for (const f of k.host.live()) toTop(k, f, 0.6);
    k.wv.horn = MOVE_N.gjallarhorn.stomps;
  },

  radiance: (k) => {
    until(k, 'baldur', MOVE_N.radiance.sec);
    const s: Blessed = { t: 0, pies: [] };
    k.gods.radiance(s);
    const warm = k.overlay({ kind: 'tint', color: 0xfff2a0, alpha: 0.12, blend: 'add' }, 300);
    timed(
      k,
      MOVE_N.radiance.sec,
      (_dt, t) => {
        s.t = t;
        // a pillar of light over every pizza
        s.pies = alive(k);
        k.gods.radianceStep(s);
      },
      () => {
        k.gods.radianceEnd(s);
        warm.end(400);
      },
    );
  },

  halfDeath: (k) => {
    k.gods.halfDeath();
    for (const f of k.host.live()) {
      if (f.isBossLike) {
        k.host.hurt(f, MOVE_N.halfDeath.boss, { knock: 200 });
        continue;
      }
      // half its health, gone: it can't die of it
      f.hp = Math.max(1, f.hp * MOVE_N.halfDeath.share);
      k.gods.halved(f);
    }
  },

  seaWind: (k) => {
    const s: Timed = { t: 0 };
    k.gods.seaWind(s);
    timed(
      k,
      MOVE_N.seaWind.sec,
      (dt, t) => {
        s.t = t;
        k.gods.seaWindStep(s, dt);
        for (const f of k.host.live()) {
          if (f.isBossLike) {
            k.slow(f, 0.5, 0.2);
            continue;
          }
          if (f.puppet) continue;
          // pushed back up, and held off the dive
          if (f.state === 'descend') {
            f.vy = Math.min(f.vy, 0);
            f.y = Math.max(HOVER_Y - 20, f.y - 380 * dt);
            if (f.y <= HOVER_Y) f.setState('hover');
          } else if (f.state === 'hover') k.stun(f, 0.15);
        }
      },
      () => k.gods.seaWindEnd(s),
    );
  },

  winterHunt: (k) => {
    const snow = k.overlay({ kind: 'rain', alpha: 0.55, color: 0xffffff }, 300);
    k.transform({
      label: 'WINTER HUNT',
      sec: MOVE_N.winterHunt.sec,
      color: 0xd8f6ff,
      shout: 'WINTER HUNT!',
      sfx: 'sfx_hero_winterhunt',
      start: () => {
        k.onHit = (f) => {
          if (!f.alive) return;
          k.stun(f, MOVE_N.winterHunt.freeze, true);
          k.gods.frozenHit();
        };
      },
      end: () => snow.end(500),
    });
  },

  goldenApples: (k) => {
    const first = !k.st.apples;
    k.gods.apples(first);
    k.st.apples = true;
    for (const [i, p] of alive(k).entries()) {
      const ap = flier(p.x, -80);
      k.gods.apple(ap);
      k.clock.tween({
        targets: ap,
        y: p.surfaceY - 50,
        angle: 360,
        duration: 600,
        delay: i * 120,
        ease: 'Bounce.Out',
        onUpdate: () => k.gods.appleAt(ap),
        onComplete: () => {
          // once a run, everything comes back; after that a slice each
          restore(k, p, first ? 99 : MOVE_N.goldenApples.slices, first);
          k.gods.appleLanded(ap, p);
        },
      });
    }
  },

  saga: (k) => {
    k.transform({
      label: 'SAGA',
      sec: MOVE_N.saga.sec,
      color: 0xffb070,
      shout: 'THE SAGA BEGINS!',
      sfx: 'sfx_hero_saga',
      start: () => until(k, 'saga', MOVE_N.saga.sec),
      // music notes drift off the peel
      tick: () => k.gods.sagaStep(),
      end: () => (k.wv.saga = 0),
    });
  },

  // ——— the God Peel ———
  divineFeast: (k) => {
    k.gods.divineFeast();
    const light = k.overlay({ kind: 'tint', color: 0xfff2a0, alpha: 0.5, blend: 'add' }, 150);
    k.clock.after(500, () => light.end(900));
    // a great golden peel sweeps down from the heavens
    k.clock.after(360, () => {
      if (!k.host.inWave()) return;
      k.gods.feastStrike();
      const N = MOVE_N.divineFeast;
      k.host.runFx(
        [
          Action.Damage(Unit.Mult(N.hit), Target.All).Knock(Unit.Amount(1200)),
          Action.Stun(Unit.Seconds(N.stun), Target.All),
          Action.Burn(Unit.Mult(N.burn), Unit.Seconds(N.burnSec), Target.All),
        ],
        {},
        GOLD,
      );
      for (const f of k.host.live()) k.look.strike(f.cx, f.cy, 0xfff2a0);
    });
    // then the feast: a slice and tips every time, and the two shields once a wave (a fast meter used to stack them
    // up without end)
    k.clock.after(1100, () => {
      if (!k.host.inWave()) return;
      const shields = !k.wv.feastShields;
      k.wv.feastShields = 1;
      k.host.runFx([...(shields ? [Action.Shield(Unit.Count(MOVE_N.divineFeast.shields), Target.EveryPizza)] : []), Action.Heal(Unit.Count(1), Target.EveryPizza), Action.Tips(Unit.Amount(MOVE_N.divineFeast.tips))], {}, GOLD);
      k.gods.feastHeal(alive(k));
    });
  },
});

// ——— passives ———

/** Throws the Pantheon passive borrows from the throwing peels, at ×2. */
const PANTHEON: ThrowFx[] = [
  Action.Throw(Prop.Tomato, Flight.Bounce(Unit.Mult(3), Unit.Mult(2)), Unit.Mult(4), Target.Random(Unit.Count(1))),
  Action.Throw(Prop.Plate, Flight.Ricochet(Unit.Mult(4), Unit.Mult(4)), Unit.Mult(4), Target.Random(Unit.Count(1))),
  Action.Throw(Prop.Cannonball, Flight.Explode(Unit.Px(160), Unit.Mult(2)), Unit.Mult(6), Target.Random(Unit.Count(1))).Knock(Unit.Amount(900)),
  Action.Throw(Prop.Wingrang, Flight.Boomerang(Unit.Mult(4)), Unit.Mult(4), Target.Random(Unit.Count(1))),
  Action.Throw(Prop.Football, Flight.Ricochet(Unit.Mult(3)), Unit.Mult(6), Target.Random(Unit.Count(1))),
  Action.Throw(Prop.Pineapple, Flight.Roll(Unit.Px(90)), Unit.Mult(3), Target.Random(Unit.Count(1))),
  Action.Throw(Prop.Coconut, Flight.Lob, Unit.Mult(6), Target.Random(Unit.Count(1))),
  Action.Throw(Prop.Bowling, Flight.Roll(Unit.Px(100)), Unit.Mult(6), Target.Random(Unit.Count(1))).Knock(Unit.Amount(700)),
  Action.Throw(Prop.StarShield, Flight.Ricochet(Unit.Mult(4), Unit.Mult(4)), Unit.Mult(4), Target.Random(Unit.Count(1))),
  Action.Throw(Prop.Rocket, Flight.Explode(Unit.Px(140), Unit.Mult(2)), Unit.Mult(6), Target.Random(Unit.Count(1))),
  Action.Throw(Prop.Card, Flight.Explode(Unit.Px(120), Unit.Mult(1)), Unit.Mult(3), Target.Random(Unit.Count(1))),
  Action.Throw(Prop.Duck, Flight.Lob, Unit.Mult(2), Target.Random(Unit.Count(1)), Action.Stun(Unit.Seconds(1), Target.Struck)),
  Action.Throw(Prop.Hammer, Flight.Boomerang(Unit.Mult(4)), Unit.Mult(4), Target.Random(Unit.Count(1))),
];

/** Undead by the foot's own flag (FootType.undead: the ghosts, zombies, mummies, skeletons, hoplites, draugr…), never
 *  its name. */
const isUndead = (f: FootState) => !!f.type.undead;

/** Odin's weak point: the toes, at the bottom of the foot. */
export function weakPoint(f: FootState): [number, number] {
  return [f.x, f.y - 30 * f.scale];
}

registerPassives(
  godPassives({
    'hero:zeus': {},

    'hero:kratos': {
      waveStart: (k) => {
        // one more blade at the start of each new act in the run, up to 5
        const act = actOf(k.host.wave());
        if (k.st.bladeAct === undefined) k.st.bladeAct = act;
        else if (act !== Number(k.st.bladeAct)) {
          k.st.bladeAct = act;
          const n = Math.min(PASSIVE_N.kratos.most, Number(k.st.blades ?? 1) + 1);
          if (n > Number(k.st.blades ?? 1)) {
            k.st.blades = n;
            k.gods.bladeUp(n);
          }
        }
        k.st.blades ??= 1;
      },
      tick: (k, dt) => blades(k, dt),
      waveClear: (k) => k.gods.bladesOff(),
    },

    'hero:hera': {
      stomp: (k, f, p) => {
        if (!on(k, 'decree')) return false;
        // Jealous Eye: whoever stomps a crowned pizza is marked
        k.mark(f, PASSIVE_N.hera.mark, PASSIVE_N.hera.sec);
        if (!p.flags.heraFirst) return false;
        p.flags.heraFirst = false;
        k.gods.decreed(f, p);
        k.host.hurt(f, MOVE_N.queensDecree.back, { knock: 900 });
        return true;
      },
    },

    'hero:poseidon': {},

    'hero:demeter': {
      waveClear: (k) => {
        if (rng.play() >= PASSIVE_N.demeter.chance) return;
        const p = weakest(k);
        if (!p || p.slices >= p.maxSlices) return;
        k.host.heal(p, 1);
        k.gods.bounty(p);
      },
    },

    'hero:athena': {
      waveClear: (k) => {
        // Wisdom: roll the next shop's cards now and point out the strongest one
        const ids = k.host.peekShop();
        if (!ids.length) return;
        k.gods.athena(ids, k.host.owned());
      },
      stomp: (k, f) => {
        if (!on(k, 'aegis')) return false;
        k.gods.aegisBlock(f);
        f.knock(800);
        return true;
      },
    },

    'hero:apollo': {
      hit: (k, _f) => {
        const n = (k.st.muse = Number(k.st.muse ?? 0) + 1);
        if (n % PASSIVE_N.apollo.nth) return;
        const pick = k.random(1);
        if (pick.length)
          k.host.throwAt(Action.Throw(Prop.Arrow, Flight.Straight, Unit.Mult(PASSIVE_N.apollo.hit), Target.Random(Unit.Count(1))), pick, 0xffb020, (f, x) => {
            k.host.hurt(f, x, { knock: 300 });
            k.burn(f, 1, 2);
            k.gods.sunArrow(f);
          });
      },
    },

    'hero:artemis': {
      tick: (k, dt) => {
        k.st.hunt = Number(k.st.hunt ?? 0) + dt;
        if (Number(k.st.hunt) < PASSIVE_N.artemis.every) return;
        k.st.hunt = 0;
        const t = k.toughest(1);
        if (t.length) k.host.throwAt(Action.Throw(Prop.Arrow, Flight.Straight, Unit.Mult(PASSIVE_N.artemis.hit), Target.Random(Unit.Count(1))), t, 0xd8e4f0);
      },
      dmgMult: (k, f, source) => {
        // Hunter's Moon: every smack on the toughest foot is a crit
        if (source !== 'smack' || !on(k, 'moon') || k.toughest(1)[0] !== f) return 1;
        k.gods.moonshot(f);
        return k.host.stats().critMult;
      },
    },

    'hero:ares': {
      kill: (k) => {
        const list = ((k.st.ares as string) ?? '')
          .split(',')
          .filter(Boolean)
          .map(Number)
          .filter((t) => now(k) - t < PASSIVE_N.ares.window);
        list.push(now(k));
        k.st.ares = list.slice(-40).join(',');
      },
      dmgMult: (k) => {
        const n = ((k.st.ares as string) ?? '')
          .split(',')
          .filter(Boolean)
          .map(Number)
          .filter((t) => now(k) - t < PASSIVE_N.ares.window).length;
        return 1 + PASSIVE_N.ares.per * n;
      },
      stomp: (k, f, p) => {
        // War Cry: a pizza bites back (the stomp still lands)
        if (!on(k, 'war')) return false;
        k.host.hurt(f, MOVE_N.warCry.bite, { knock: 400 });
        k.gods.chomp(p);
        return false;
      },
    },

    'hero:aphrodite': {},

    'hero:hephaestus': { peelImmune: true },

    'hero:hermes': {},

    'hero:dionysus': {
      waveStart: (k) => {
        for (const p of alive(k)) if (p.slices < p.maxSlices) k.host.heal(p, PASSIVE_N.dionysus.slices);
      },
      kill: (k) => {
        if (!on(k, 'revel')) return;
        const p = weakest(k);
        if (p && p.slices < p.maxSlices) {
          k.host.heal(p, 1);
          k.gods.cheers(p);
        }
      },
    },

    'hero:hestia': {
      waveStart: (k) => {
        // Keeper of the Flame: freshness never sits below half
        for (const p of alive(k)) if (p.freshOn && p.fresh < Math.ceil(p.maxFresh / 2)) p.setFresh(Math.ceil(p.maxFresh / 2));
      },
      waveClear: (k) => {
        for (const p of alive(k)) if (p.freshOn && p.fresh < Math.ceil(p.maxFresh / 2)) p.setFresh(Math.ceil(p.maxFresh / 2));
      },
    },

    'hero:hades': {
      kill: (k, f) => k.host.tips(PASSIVE_N.hades.tips, f.cx, f.cy),
    },

    'hero:persephone': {
      // Two Seasons: even waves are summer (+10% damage), odd waves are winter (+10% tips)
      dmgMult: (k) => (k.host.wave() % 2 === 0 ? PASSIVE_N.persephone.dmg : 1),
      kill: (k, f) => {
        if (k.host.wave() % 2 === 1) k.host.tips(Math.max(1, Math.round(f.type.coins * PASSIVE_N.persephone.tips)), f.cx, f.cy);
      },
    },

    'hero:nike': {
      kill: (k, f) => {
        if (f.type.boss) k.st.nike = Number(k.st.nike ?? 0) + 1;
        if (!on(k, 'nike')) return;
        // after the kill's own bookkeeping, so the combo it extends is the one still running
        k.clock.after(0, () => k.host.holdCombo(MOVE_N.victoryWings.combo));
        k.host.tips(MOVE_N.victoryWings.tips, f.cx, f.cy);
        k.gods.nikeGlint(f);
      },
      dmgMult: (k) => 1 + PASSIVE_N.nike.per * Number(k.st.nike ?? 0),
    },

    'hero:nyx': {
      dmgMult: (k) => (NIGHT.has(k.host.backdrop() ?? '') ? PASSIVE_N.nyx.dmg : 1),
    },

    'hero:odin': {
      // Wisdom of Mimir: a rune glows on every foot's weak point (its toes): only a look
      tick: (k) => k.gods.runes(k.host.live(), now(k)),
      waveClear: (k) => k.gods.runesOff(),
      hit: (k, f, x, y) => {
        const [wx, wy] = weakPoint(f);
        if (!f.alive || Math.hypot(x - wx, y - wy) > 60) return;
        k.host.hurt(f, PASSIVE_N.odin.bonus, { knock: 0, quiet: true });
        k.gods.weakPointHit(wx, wy);
      },
    },

    'hero:thor': {
      peelImmune: true,
      tick: (k, dt) => {
        k.st.mjolnir = Number(k.st.mjolnir ?? 0) + dt;
        if (Number(k.st.mjolnir) < PASSIVE_N.thor.every) return;
        k.st.mjolnir = 0;
        const pick = k.toughest(1);
        if (!pick.length) return;
        k.gods.mjolnir();
        k.host.throwAt(Action.Throw(Prop.Hammer, Flight.Boomerang(Unit.Mult(PASSIVE_N.thor.back)), Unit.Mult(PASSIVE_N.thor.out), Target.Random(Unit.Count(1))), pick, 0x9fd8ff, (f, x) => {
          k.host.hurt(f, x, { knock: 500 });
          k.look.strike(f.cx, f.cy, 0xd8f0ff);
        });
      },
    },

    'hero:loki': {
      stomp: (k, f) => {
        if (!on(k, 'loki') || f.isBossLike || rng.play() >= MOVE_N.mischief.miss) return false;
        k.gods.wrongPeel(f);
        f.knock(600);
        return true;
      },
      tick: (k, dt) => {
        // Trickster: now and then two diving feet swap places
        k.st.trick = Number(k.st.trick ?? 0) + dt;
        if (Number(k.st.trick) < PASSIVE_N.loki.every) return;
        k.st.trick = 0;
        const div = k.host.live().filter((f) => !f.isBossLike && !f.puppet && (f.state === 'descend' || f.state === 'hover'));
        if (div.length < 2) return;
        const [a, b] = shuffle(div);
        const [ay, as] = [a.y, a.state];
        const [by, bs] = [b.y, b.state];
        a.y = by;
        b.y = ay;
        a.setState(bs);
        b.setState(as);
        for (const f of [a, b]) k.gods.swapped(f);
      },
    },

    'hero:frigg': {
      waveStart: (k) => {
        for (const p of k.host.pizzas()) p.flags.weaver = false;
      },
      stomp: (k, f, p) => {
        if (on(k, 'frigg')) {
          k.gods.foreseen(f);
          f.knock(700);
          return true;
        }
        // Weaver: the first stomp on each pizza each wave
        if (p.flags.weaver) return false;
        p.flags.weaver = true;
        k.gods.woven(p);
        f.knock(600);
        return true;
      },
    },

    'hero:freya': {
      kill: (k, f) => {
        if (f.type.id !== 'golden') return;
        k.host.tips(f.type.coins, f.cx, f.cy);
        k.gods.doubleGold(f);
      },
    },

    'hero:freyr': {},

    'hero:tyr': {
      dmgMult: (_k, f) => (f.isBossLike ? PASSIVE_N.tyr.dmg : 1),
    },

    'hero:heimdall': {
      stomp: (k, f) => {
        const n = Number(k.wv.horn ?? 0);
        if (n <= 0) return false;
        k.wv.horn = n - 1;
        k.gods.hornWard(f, n);
        f.knock(700);
        return true;
      },
      tick: (k) => {
        // Watchman: a ring on the pizza just before a stomp lands
        for (const f of k.host.live()) {
          if (f.state !== 'descend' || !f.target || f.brain.watched) continue;
          const eta = (f.stompY - f.y) / Math.max(1, f.vy);
          if (eta > PASSIVE_N.heimdall.before) continue;
          f.brain.watched = 1;
          k.gods.watchman(f.target);
        }
        for (const f of k.host.live()) if (f.state !== 'descend') f.brain.watched = 0;
      },
    },

    'hero:baldur': {
      tick: (k, dt) => {
        k.st.beloved = Number(k.st.beloved ?? 0) + dt;
        if (Number(k.st.beloved) < PASSIVE_N.baldur.every) return;
        k.st.beloved = 0;
        const p = weakest(k);
        if (p && p.slices < p.maxSlices) {
          k.host.heal(p, 1);
          k.gods.healBurst(p);
        }
      },
      stomp: (k, f) => {
        if (!on(k, 'baldur')) return false;
        k.gods.radiant(f);
        f.knock(700);
        return true;
      },
      slices: (k, _p, n) => (on(k, 'baldur') ? 0 : n),
    },

    'hero:hel': {
      dmgMult: (_k, f) => (isUndead(f) ? PASSIVE_N.hel.dmg : 1),
    },

    'hero:njord': {},

    'hero:skadi': {
      dmgMult: (k) => (['lodge', 'slopes'].includes(k.host.location() ?? '') ? PASSIVE_N.skadi.dmg : 1),
    },

    'hero:idun': {
      keepFresh: () => true,
    },

    'hero:bragi': {
      tick: (k) => {
        // Skald: a verse at every 10-combo
        const c = k.host.combo();
        const verses = Math.floor(c / PASSIVE_N.bragi.combo);
        if (c === 0) k.st.verses = 0;
        if (verses > Number(k.st.verses ?? 0)) {
          k.st.verses = verses;
          if (verses <= 5) k.gods.verse(verses);
        }
      },
      dmgMult: (k) => {
        const c = k.host.combo();
        const B = PASSIVE_N.bragi;
        let m = 1 + Math.min(B.most, B.per * Math.floor(c / B.combo));
        // Saga: +5% for every 10 of the combo, no cap
        if (on(k, 'saga')) m *= 1 + MOVE_N.saga.per * Math.floor(c / MOVE_N.saga.combo);
        return m;
      },
    },
  }),
);

// Spartan Sandals' foot peel (and its shiny): +25% damage once only a quarter of the wave's feet are left
const phalanx: Passive = { dmgMult: (k) => (k.host.inWave() && k.host.waveLeft() <= PASSIVE_N.spartan.left ? PASSIVE_N.spartan.dmg : 1) };

// the God Peel's passive isn't a god's: it skips the shared god rules
registerPassives({
  'foot:spartan': phalanx,
  'shiny:spartan': phalanx,
  [GOD_PEEL]: {
    tick: (k, dt) => {
      // a slowly turning halo over the peel, and a golden ember trail
      k.gods.halo(now(k));
      // Pantheon: every 3 s, a throw borrowed from the throwing peels, at ×2
      k.st.pantheon = Number(k.st.pantheon ?? 0) + dt;
      if (Number(k.st.pantheon) < PASSIVE_N.pizzagods.every) return;
      k.st.pantheon = 0;
      const e = getRandom(PANTHEON) as ThrowFx;
      const pick = k.random(1);
      if (pick.length) k.host.throwAt(e, pick, GOLD);
    },
    waveClear: (k) => k.gods.haloOff(),
  },
});
