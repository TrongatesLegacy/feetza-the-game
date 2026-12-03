// The comic heroes' nemesis mini-bosses (src/game/nemesis.ts), in the core (docs/core-split-plan.md, stage 6), each met
// only with its hero equipped: the Red Sole (Captain Pizzeria) and Venomnom (Spider-Pan) in place of Ultoe at wave 68,
// and the Cheetoe (Wonder Wedge) in place of Lex Lugtoe at wave 63. Each is a brain with the `Game` as its arena: its
// moves are timelines on the game clock, its props core clickables, its outcomes commands on the game; each moment it
// names is a beat (`RedSoleBeat`, `VenomnomBeat`, `CheetoeBeat` below) whose choreography is
// src/game/view/bosses/comics.ts (with the act's comic print: speech bubbles and impact words, from
// src/game/acts/act7.ts). Shared helpers are src/core/bosses/kit.ts and nzkit.ts, the bin src/core/bosses/act2b.ts's;
// props are in src/content/props/comics.ts and the arenas in src/content/art/scenes-comics.ts (and the live ones,
// scene-redsole.ts, scene-venomnom.ts and scene-cheetoe.ts, which hear the beats). Phases follow the heat: 1 on Mild, 2
// on Regular and Hot, 3 above.
//
// Choices the spec left open (numbers are Regular; heat() scales them):
// - The Red Sole: THE COSMIC CROUTON (every 8 s the cube floats over a lane and charges for 3.5 s; 3 smacks make its
//   beam backfire into him for 4% and a 1.5 s stun, or it vaporises a slice and freezes the pizza's perk for 4 s),
//   HAIL HYDRANT (every 16 s two hydrant turrets rise at the table's ends and spray their nearest pizza every 4.5 s
//   for a slice, until capped with 4 smacks; they rust shut after 18 s) and SKULL BLITZ (every 14 s he goose-steps
//   across up to 3 lanes, a 1.1 s heel-click before each stomp; 2 smacks on any stomp halt the march and stun him 2 s).
//   His arena hears 'cube' (x, y) and 'cubeEnd', 'backfire' (x, y), 'beam' (x), 'hydrant', 'capped' (x), 'goose' and
//   'stomp' (x).
// - Venomnom: WE ARE HUNGRY (every 7 s it drools, then its tongue lashes at a pizza over 1.3 s; smack the tongue to
//   cut it short for 2% and a stun, or it gulps a slice and heals 2%, not on Mild), SYMBIOTE SPREAD (every 12 s goo
//   binds a pizza: no perk, and a slice drained every 3.5 s until 4 smacks break it; two sonic emitters on the lab
//   wall take 3 smacks each to fire: the pulse dissolves all goo, stuns it 3 s and doubles the damage it takes for 4
//   s, and the emitter recharges for 12 s) and WE ARE VENOMNOM (a goo twin that shares its health; a sonic pulse
//   melts it back in). Its arena hears 'tongue' (x, y), 'bind' (x, y), 'splitOff' (x), 'pulse' (x, y) and 'emitter'
//   (i, mounted).
// - The Cheetoe: POUNCE (every 7 s she dashes over a pizza and crouches 1.2 s; 2 smacks spoil it, or she takes a
//   slice and leaves claw marks that take another in 4 s unless smacked twice), CLAW FRENZY (every 9 s three red
//   lines flash across the screen round your peel for 0.9 s, then her claws rake them: a 1 s peel stun if it's on a
//   line, and any of her own feet on them get hurt) and THE HUNT (every 18 s she vanishes into the leaves: four
//   bushes with eyes in them, hers amber and blinking, the rest green fireflies; smack hers in 6 s and she falls out
//   stunned for 2.5 s and 4%, or she ambushes a pizza for a slice). Her arena hears 'pounce' (x), 'frenzy', 'hunt',
//   'flush' (x, y), 'ambush' and 'huntEnd' (however the hunt ends).
//
// Things the view still decides, handed over as they always were (the plan doc's debt): the Cosmic Crouton bobs where
// it's hit on a Phaser tween of its place (`PropState.at`, on the 'cubeUp' beat), and Venomnom's tongue starts from its
// mouth as drawn, its squash and stretch included (`Lash.sx`, `sy`: the picture's root scale, filled in by the view on
// each step's 'tongueAim' beat).
//
// Gameplay randomness is rng.play (through the kit's `rnd`), in the order it always drew; cosmetic randomness is the
// view's.

import { NOM_MOUTH } from '../../content/art/comics';
import { VL } from '../../content/art/scenes-comics';
import { HOVER_Y, W } from '../../config';
import type { ClockTween } from '../clock';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import { rng, shuffle } from '../rng';
import { Bin } from './act2b';
import type { FightGame } from './beats';
import { type Brain, Every } from './brain';
import { type Prop, type PropState, heat, hitProp, hitWindup, rnd, twin, windup } from './kit';
import { SAFE_TOP, enterArena, entrance, hitSoft, leaveArena, once } from './nzkit';

type G = FightGame;
type Foot = FootState;
type Pizza = PizzaState;

/** The pizzas left to right. */
const lanePizzas = (g: G) => [...g.alivePizzas()].sort((p, q) => p.x - q.x);

/** A mini's next boast (the view says when, and which: a cosmetic draw, as it always was). */
export interface Taunt {
  next: number;
}

// ——— THE RED SOLE (mini-boss, wave 68, with Captain Pizzeria) ———

/** The Cosmic Crouton over a pizza's lane: where, how long, when it began, whether it still charges. */
export interface Cube<P = PizzaState> {
  p: P;
  x: number;
  y: number;
  sec: number;
  t0: number;
  live: boolean;
}

/** A hydrant turret at one end of the table (`side`). */
export interface Turret {
  x: number;
  y: number;
  side: -1 | 1;
}

export type RedSoleBeat<F = FootState, P = PizzaState> =
  /** The cube floats over a lane (its column; the arena's cradle reaches for it); its bob (where it's hit: the view
   *  tweens its place, as it always did) and countdown; off (`cubeOff`), and gone (`cubeEnd`: the arena hears it). */
  | { beat: 'cube'; c: Cube<P> }
  | { beat: 'cubeUp'; c: Cube<P>; at: PropState['at'] }
  | { beat: 'cubeOff'; c: Cube<P> }
  | { beat: 'cubeEnd'; c: Cube<P> }
  /** Smacked: the beam backfires (the arena's cradle blows), straight into him (KZZAK!). */
  | { beat: 'backfire'; x: number; y: number }
  | { beat: 'kzzak'; c: Cube<P>; f: F }
  /** Not smacked: the beam lands on its pizza (the arena flashes blue), VAPORISED!. */
  | { beat: 'beam'; x: number }
  | { beat: 'beamed'; c: Cube<P> }
  /** HAIL HYDRANT! (the arena's mains shudder); a turret rises; it rattles before it sprays; it sprays a pizza; capped
   *  (the arena's pressure drops). */
  | { beat: 'hydrant'; f: F }
  | { beat: 'turret' }
  | { beat: 'turretUp'; t: Turret; prop: PropState }
  | { beat: 'rattle'; prop: PropState }
  | { beat: 'spray'; t: Turret; p: P }
  | { beat: 'capped'; x: number }
  /** SKULL BLITZ: MARCH!; each goose-step (the arena's banners); the stomp (`x`: the arena's), KRUNCH!; MARCH HALTED!. */
  | { beat: 'march'; f: F }
  | { beat: 'goose' }
  | { beat: 'stomp'; x: number }
  | { beat: 'krunch'; p: P }
  | { beat: 'halted'; f: F }
  /** His first words as he lands; his laugh on a new phase; his boast; his death (the slow motion is the core's). */
  | { beat: 'intro'; f: F }
  | { beat: 'laugh' }
  | { beat: 'taunt'; f: F; t: Taunt }
  | { beat: 'death'; f: F };

const rb = (g: G, e: RedSoleBeat) => g.look.boss('redsole', e);

const redsole = (): Brain<G> => {
  const bin = new Bin();
  const start = once();
  const cubeT = new Every(8, 3);
  const turretT = new Every(16, 2);
  const blitzT = new Every(14, 4);
  let cubeUp = false;
  let turrets = 0;
  let blitzing = false;
  let quipT = 8;

  const cube = (f: Foot, g: G) => {
    const h = heat(g);
    const p = rnd(g.alivePizzas());
    if (!p) return;
    cubeUp = true;
    const x = p.x;
    const y = SAFE_TOP + 170;
    const sec = h.windup(3.5);
    const c: Cube = { p, x, y, sec, t0: g.clock.now, live: true };
    rb(g, { beat: 'cube', c });
    const done = () => {
      c.live = false;
      cubeUp = false;
      rb(g, { beat: 'cubeOff', c });
      forget();
    };
    const prop = hitProp(g, {
      key: 'p_cm_cube',
      x,
      y,
      scale: 0.6,
      hits: h.hits(3),
      r: 100,
      sec,
      badgeDy: -90,
      label: 'BACKFIRE!',
      hitSfx: 'sfx_redsole_cubehit',
      clearSfx: 'sfx_redsole_misfire',
      onClear: () => {
        done();
        if (!f.alive) return;
        rb(g, { beat: 'backfire', x, y });
        // the beam backfires straight into him
        rb(g, { beat: 'kzzak', c, f });
        g.combat.damageFoot(f, f.maxHp * 0.04);
        f.stun(h.stun(1.5));
      },
      onFail: () => {
        done();
        if (!g.inWave() || p.dead || !f.alive) return;
        rb(g, { beat: 'beam', x: p.x });
        rb(g, { beat: 'beamed', c });
        hitSoft(g, p, h.slices(1), 'VAPORISED!', '#5fb8ff');
        if (!p.dead) g.freezePerk(p, h.stun(4));
      },
    });
    // (its bob moves where it's hit: on Phaser's time still, as it always was; the view's)
    rb(g, { beat: 'cubeUp', c, at: prop.at });
    const forget = bin.add(() => {
      c.live = false;
      cubeUp = false;
      rb(g, { beat: 'cubeEnd', c });
      prop.destroy();
    });
  };

  const raiseTurrets = (f: Foot, g: G) => {
    const h = heat(g);
    rb(g, { beat: 'hydrant', f });
    for (const side of [-1, 1] as const) {
      const x = side < 0 ? 170 : W - 170;
      const y = 660;
      const t: Turret = { x, y, side };
      turrets++;
      rb(g, { beat: 'turret' });
      let live = true;
      let spray: ClockTween | null = null;
      const end = () => {
        if (!live) return;
        live = false;
        turrets--;
        spray?.remove();
        forget();
      };
      const prop = hitProp(g, {
        key: 'p_cm_turret',
        x,
        y,
        scale: 0.55,
        hits: h.hits(4),
        r: 100,
        sec: 18,
        badgeDy: -110,
        label: 'CAPPED!',
        hitSfx: 'sfx_redsole_cubehit',
        clearSfx: 'sfx_redsole_cap',
        onClear: () => {
          rb(g, { beat: 'capped', x });
          end();
        },
        onFail: end,
      });
      rb(g, { beat: 'turretUp', t, prop: prop.p });
      spray = g.clock.timer({
        delay: h.cooldown(4.5) * 1000,
        loop: true,
        callback: () => {
          if (!live || !g.inWave()) return;
          // a rattle first, then the jet arcs to the nearest pizza
          rb(g, { beat: 'rattle', prop: prop.p });
          g.clock.after(600, () => {
            if (!live || !g.inWave()) return;
            const p = [...g.alivePizzas()].sort((q, r) => Math.abs(q.x - x) - Math.abs(r.x - x))[0];
            if (!p) return;
            rb(g, { beat: 'spray', t, p });
            hitSoft(g, p, 1, 'SOAKED!', '#5fb8ff');
          });
        },
      });
      const forget = bin.add(() => {
        live = false;
        spray?.remove();
        prop.destroy();
      });
    }
  };

  const blitz = (f: Foot, g: G) => {
    const h = heat(g);
    const lanes = lanePizzas(g);
    if (!lanes.length) return;
    if (f.x > W / 2) lanes.reverse();
    const steps = lanes.slice(0, 3);
    blitzing = true;
    f.puppet = true;
    rb(g, { beat: 'march', f });
    const finish = (halted: boolean) => {
      if (!blitzing) return;
      blitzing = false;
      if (!f.alive) return;
      f.puppet = false;
      g.clock.tween({ targets: f, y: (f.hoverY ?? HOVER_Y) - 20, duration: 400 });
      if (halted) {
        f.stun(h.stun(2));
        rb(g, { beat: 'halted', f });
      }
    };
    bin.add(() => finish(false));
    const step = (i: number) => {
      const p = steps[i];
      if (!blitzing || !f.alive || !g.inWave()) return finish(false);
      if (!p || p.dead) return finish(false);
      g.clock.tween({
        targets: f,
        x: p.x,
        y: (f.hoverY ?? HOVER_Y) + 20,
        duration: 320,
        ease: 'Quad.InOut',
        onComplete: () => {
          if (!blitzing || !f.alive) return;
          rb(g, { beat: 'goose' });
          windup(g, f, h.windup(1.1), 'STOMP!', h.hits(2), () => {
            if (!blitzing) return;
            rb(g, { beat: 'stomp', x: p.x });
            g.clock.tween({ targets: f, y: p.surfaceY - 30, duration: 110, yoyo: true, ease: 'Quad.In' });
            rb(g, { beat: 'krunch', p });
            if (!p.dead) hitSoft(g, p, 1, 'STOMPED!', '#ff5a4a');
            g.clock.after(350, () => step(i + 1));
          });
          // a cancelled stomp halts the whole march
          const watch = g.clock.timer({
            delay: 50,
            loop: true,
            callback: () => {
              if (f.brain.windupCancelled) {
                watch.remove();
                finish(true);
              } else if (!f.brain.windup || !blitzing) watch.remove();
            },
          });
        },
      });
    };
    step(0);
  };

  return {
    names: ['THE COSMIC CROUTON', 'HAIL HYDRANT', 'SKULL BLITZ'],
    info: [
      'The Cosmic Crouton charges over a lane to blast a pizza · Smack the cube to make its beam backfire into him',
      'Hydrant turrets rise at the table’s ends and spray your pizzas · Cap each turret before it soaks them',
      'He goose-steps across the table, stomping lane after lane · Smack him twice as his heel clicks to halt the march',
    ],
    cards: [
      {
        what: 'The Cosmic Crouton floats over a lane and charges a beam',
        hit: 'Smack the cube to make its beam backfire into him',
        miss: 'The beam vaporises a slice and freezes that pizza’s perk',
        show: [{ key: 'p_cm_cube', label: 'Cosmic Crouton', hits: (h) => h.hits(3) }],
      },
      {
        what: 'Hydrant turrets rise at the table’s ends and spray pizzas',
        hit: 'Cap each turret before it soaks your pizzas',
        miss: 'Every spray takes a slice from the nearest pizza',
        show: [
          { key: 'p_cm_turret', label: 'Hydrant turret', hits: (h) => h.hits(4) },
          { key: 'p_cm_cube', label: 'Cosmic Crouton', hits: (h) => h.hits(3) },
        ],
      },
      {
        what: 'He goose-steps across the table, stomping lane after lane',
        hit: 'Smack him as his heel clicks to halt the march',
        miss: 'Each stomp lands on a pizza',
        show: [
          { key: '@boss', label: 'On the heel click', hits: (h) => h.hits(2) },
          { key: 'p_cm_turret', label: 'Hydrant turret', hits: (h) => h.hits(4) },
        ],
      },
    ],
    upkeep(f, _dt, g) {
      start(() => {
        enterArena(g, 'redsole');
        entrance(g, f, {
          sfx: 'sfx_redsole_enter',
          quip: 'HAIL HYDRANT!',
          color: '#ff5a4a',
          flash: [255, 90, 70],
          ring: 0xff3a2a,
          delay: 400,
          onLanded: () => rb(g, { beat: 'intro', f }),
        });
      });
      if (blitzing) f.puppet = true;
    },
    onPhase(_f, ph, g) {
      rb(g, { beat: 'laugh' });
      if (ph >= 2) turretT.t = 1.5;
      if (ph >= 3) blitzT.t = 3;
    },
    update(f, dt, g) {
      if (blitzing) return;
      const h = heat(g);
      cubeT.every = h.cooldown(8);
      if (!cubeUp && cubeT.tick(dt)) cube(f, g);
      if (f.phase >= 2) {
        turretT.every = h.cooldown(16);
        if (turrets === 0 && turretT.tick(dt)) raiseTurrets(f, g);
      }
      if (f.phase >= 3) {
        blitzT.every = h.cooldown(14);
        if (blitzT.tick(dt)) blitz(f, g);
      }
      quipT -= dt;
      if (quipT <= 0) {
        // (the next one's due when the view says: a cosmetic draw, as it always was)
        const t: Taunt = { next: 11 };
        rb(g, { beat: 'taunt', f, t });
        quipT = t.next;
      }
    },
    onSmacked(f, g) {
      hitWindup(g, f, 1.5);
      return false;
    },
    onDeath(f, g) {
      bin.flush();
      blitzing = false;
      g.dramatic(1);
      rb(g, { beat: 'death', f });
      leaveArena(g);
    },
  };
};

// ——— VENOMNOM (mini-boss, wave 68, with Spider-Pan) ———

/** WE ARE HUNGRY: the tongue lashing at a pizza. `st.u` is how far out it is (0 at the mouth, 1 at the pizza); `at`
 *  where its tip is (the smack's target); `sx`, `sy` the foot's picture's scale (the view's, each step: see above). */
export interface Lash<F = FootState, P = PizzaState> {
  f: F;
  p: P;
  st: { u: number };
  at: { x: number; y: number };
  state: 'wait' | 'out' | 'back' | 'done';
  sx: number;
  sy: number;
}

/** A sonic emitter on the lab wall (its place is the arena's: VL.emitters). */
export interface EmitterSlot {
  prop: Prop | null;
  i: number;
}

export type VenomnomBeat<F = FootState, P = PizzaState> =
  /** HUNGRY…: the growl, its drool (the view's, from its mouth as drawn) and the tongue's picture; the drool stops. */
  | { beat: 'lash'; l: Lash<F, P> }
  | { beat: 'droolStop'; l: Lash<F, P> }
  /** Each step: the view hands over the picture's scale; the tongue drawn from the mouth `m` to its tip; hidden. */
  | { beat: 'tongueAim'; l: Lash<F, P> }
  | { beat: 'tongueDraw'; l: Lash<F, P>; m: { x: number; y: number } }
  | { beat: 'tongueHide'; l: Lash<F, P> }
  | { beat: 'tongueGone'; l: Lash<F, P> }
  /** It lashes out (the arena's tendrils twitch at `x`, `y`); it gulps; smacked (THWAP!). */
  | { beat: 'tongue'; x: number; y: number }
  | { beat: 'snatch' }
  | { beat: 'cut'; l: Lash<F, P> }
  /** Goo binds a pizza (the arena's goo surges at `x`, `y`), BOUND!; a slice drained. */
  | { beat: 'bind'; x: number; y: number }
  | { beat: 'bound'; p: P }
  | { beat: 'drain' }
  /** An emitter mounted or spent (the arena's lamp); its pulse (the arena's goo shrinks back), its rings, the copy
   *  melted back in, TOO LOUD! and the flash on him. */
  | { beat: 'emitter'; i: number; on: boolean }
  | { beat: 'pulse'; x: number; y: number }
  | { beat: 'pulsed'; x: number; y: number }
  | { beat: 'melt'; copy: F }
  | { beat: 'shriek'; f: F }
  | { beat: 'flashed'; f: F }
  | { beat: 'loud' }
  /** WE ARE VENOMNOM!, and the copy split off (the arena's lights stutter at `x`). */
  | { beat: 'split'; f: F }
  | { beat: 'splitOff'; x: number }
  /** Its landing's puffs and words; its growl on a new phase; its boast; its death (the slow motion is the core's). */
  | { beat: 'intro'; f: F }
  | { beat: 'growl' }
  | { beat: 'taunt'; f: F; t: Taunt }
  | { beat: 'death'; f: F };

const vb = (g: G, e: VenomnomBeat) => g.look.boss('venomnom', e);

/** Design point on a foot's art → screen, with the picture's scale (`sx`, `sy`). */
function onFoot(f: Foot, x: number, y: number, contactY: number, sx: number, sy: number): { x: number; y: number } {
  const s = f.type.scale;
  return { x: f.x + (x - 110) * s * sx, y: f.y + (y - contactY) * s * sy };
}

const venomnom = (): Brain<G> => {
  const bin = new Bin();
  const start = once();
  const tongueT = new Every(7, 3);
  const gooT = new Every(12, 3);
  const splitT = new Every(16, 2);
  let lashing = false;
  const goos = new Map<Pizza, { prop: Prop; end: () => void }>();
  let emitters: EmitterSlot[] = [];
  let copy: Foot | null = null;
  let vulnT = 0;
  let quipT = 8;

  const lash = (f: Foot, g: G) => {
    const h = heat(g);
    const p = [...g.alivePizzas()].sort((q, r) => Math.abs(q.x - f.x) - Math.abs(r.x - f.x))[rng.play() < 0.5 ? 0 : 1] ?? rnd(g.alivePizzas());
    if (!p) return;
    lashing = true;
    // (where the tongue's tip is: state the smack reads; the picture is drawn there)
    const l: Lash = { f, p, st: { u: 0 }, at: { x: 0, y: 0 }, state: 'wait', sx: 1, sy: 1 };
    const st = l.st;
    const at = l.at;
    vb(g, { beat: 'lash', l });
    bin.add(() => vb(g, { beat: 'droolStop', l }));
    const draw = () => {
      if (!f.alive || l.state === 'wait' || l.state === 'done') return void vb(g, { beat: 'tongueHide', l });
      vb(g, { beat: 'tongueAim', l });
      const m = onFoot(f, NOM_MOUTH.x, NOM_MOUTH.y, NOM_MOUTH.contact, l.sx, l.sy);
      at.x = m.x + (p.x - m.x) * st.u;
      at.y = m.y + (p.surfaceY - 40 - m.y) * st.u;
      vb(g, { beat: 'tongueDraw', l, m });
    };
    const ticker = g.clock.timer({ delay: 16, loop: true, callback: draw });
    const cleanup = () => {
      l.state = 'done';
      lashing = false;
      ticker.remove();
      vb(g, { beat: 'tongueGone', l });
    };
    const forget = bin.add(cleanup);
    const retract = (ms: number, after?: () => void) => {
      l.state = 'back';
      g.clock.killTweensOf(st);
      g.clock.tween({ targets: st, u: 0, duration: ms, ease: 'Quad.In', onComplete: () => (forget(), after?.()) });
    };
    g.clock.after(h.windup(1.1) * 1000, () => {
      if (l.state !== 'wait' || !f.alive || !g.inWave() || p.dead) return void forget();
      l.state = 'out';
      vb(g, { beat: 'tongue', x: p.x, y: p.surfaceY });
      g.clock.tween({
        targets: st,
        u: 1,
        duration: h.windup(1.3) * 1000,
        ease: 'Sine.In',
        onComplete: () => {
          if (l.state !== 'out') return;
          vb(g, { beat: 'snatch' });
          if (!p.dead) hitSoft(g, p, 1, 'GULP!', '#c8406a');
          if (f.alive && h.rank > 0) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.02);
          retract(300);
        },
      });
    });
    // smack the tongue to cut it short
    g.addClickable({
      get x() {
        return at.x;
      },
      get y() {
        return at.y;
      },
      r: 90,
      priority: 2,
      alive: () => l.state === 'out',
      hit: () => {
        if (l.state !== 'out') return;
        vb(g, { beat: 'cut', l });
        retract(160, () => {
          if (!f.alive) return;
          f.stun(h.stun(1));
          g.combat.damageFoot(f, f.maxHp * 0.02);
        });
      },
    });
  };

  const bind = (g: G) => {
    const h = heat(g);
    const p = rnd(g.alivePizzas().filter((q) => !goos.has(q)));
    if (!p) return;
    vb(g, { beat: 'bind', x: p.x, y: p.surfaceY });
    vb(g, { beat: 'bound', p });
    const drain = g.clock.timer({
      delay: h.cooldown(3.5) * 1000,
      loop: true,
      callback: () => {
        if (p.dead || !g.inWave()) return;
        vb(g, { beat: 'drain' });
        hitSoft(g, p, 1, 'DRAINED!', '#8a8aff');
      },
    });
    const perk = g.clock.timer({ delay: 2500, loop: true, callback: () => !p.dead && g.freezePerk(p, 3) });
    g.freezePerk(p, 3);
    const end = () => {
      drain.remove();
      perk.remove();
      goos.delete(p);
      forget();
    };
    const prop = hitProp(g, {
      key: 'p_cm_goo',
      x: p.x,
      y: p.surfaceY - 30,
      scale: 0.75,
      hits: h.hits(4),
      r: 130,
      badgeDy: -90,
      label: 'SHAKEN OFF!',
      hitSfx: 'sfx_venomnom_tendril',
      clearSfx: 'sfx_venomnom_tendril',
      onClear: end,
    });
    const forget = bin.add(() => {
      drain.remove();
      perk.remove();
      goos.delete(p);
      prop.destroy();
    });
    goos.set(p, { prop, end: () => (end(), prop.clear()) });
  };

  const placeEmitter = (f: Foot, g: G, i: number) => {
    const h = heat(g);
    const e = VL.emitters[i];
    const slot = emitters[i] ?? { prop: null, i };
    emitters[i] = slot;
    slot.prop = hitProp(g, {
      key: 'p_cm_emitter',
      x: e.x,
      y: e.y,
      scale: 0.75,
      hits: h.hits(3),
      r: 100,
      badgeDy: -110,
      label: 'SONIC PULSE!',
      hitSfx: 'sfx_kit_prophit',
      clearSfx: 'sfx_venomnom_sonic',
      onClear: () => {
        slot.prop = null;
        vb(g, { beat: 'emitter', i, on: false });
        pulse(f, g, e.x, e.y);
        // it recharges
        const again = g.clock.after(12000, () => f.alive && g.inWave() && placeEmitter(f, g, i));
        bin.add(() => again.remove());
      },
    });
    vb(g, { beat: 'emitter', i, on: true });
    bin.add(() => slot.prop?.destroy());
  };

  const pulse = (f: Foot, g: G, x: number, y: number) => {
    const h = heat(g);
    vb(g, { beat: 'pulse', x, y });
    // rings of sound across the screen
    vb(g, { beat: 'pulsed', x, y });
    for (const gg of [...goos.values()]) gg.end();
    if (copy?.alive) {
      vb(g, { beat: 'melt', copy });
      copy.die();
    }
    copy = null;
    if (!f.alive) return;
    vb(g, { beat: 'shriek', f });
    f.stun(h.stun(3));
    f.vuln = 2;
    vulnT = 4;
    vb(g, { beat: 'flashed', f });
  };

  const split = (f: Foot, g: G) => {
    if (copy?.alive) return;
    vb(g, { beat: 'split', f });
    const t = twin(g, f);
    if (t) {
      copy = t;
      vb(g, { beat: 'splitOff', x: f.x });
    }
  };

  return {
    names: ['WE ARE HUNGRY', 'SYMBIOTE SPREAD', 'WE ARE VENOMNOM'],
    info: [
      'It drools, then its tongue lashes out to gulp a slice · Smack the tongue before it reaches the pizza',
      'Goo binds a pizza and drains it · Break the goo, and smack a sonic emitter on the wall to make it shriek',
      'It splits into two that share one health bar · A sonic pulse melts the copy back in',
    ],
    cards: [
      {
        what: 'It drools, then its tongue lashes out at a pizza',
        hit: 'Smack the tongue before it reaches the pizza',
        miss: 'It gulps a slice and heals',
        show: [{ key: 'p_cm_tongue', label: 'Tongue', hits: 1 }],
      },
      {
        what: 'Goo binds a pizza: no perk, and it drains slices',
        hit: 'Break the goo, or fire a sonic emitter on the wall',
        miss: 'The bound pizza loses a slice every few seconds',
        show: [
          { key: 'p_cm_goo', label: 'Goo', hits: (h) => h.hits(4) },
          { key: 'p_cm_emitter', label: 'Sonic emitter', hits: (h) => h.hits(3) },
        ],
      },
      {
        what: 'It splits into two that share one health bar',
        hit: 'Fire a sonic emitter to melt the copy back in',
        miss: 'Two of it lash, drool and goo at once',
        show: [
          { key: 'p_cm_emitter', label: 'Sonic emitter', hits: (h) => h.hits(3) },
          { key: 'p_cm_goo', label: 'Goo', hits: (h) => h.hits(4) },
        ],
      },
    ],
    upkeep(f, dt, g) {
      if (f.brain.twin) return;
      start(() => {
        enterArena(g, 'venomnom');
        entrance(g, f, {
          sfx: 'sfx_venomnom_enter',
          quip: 'WE ARE HUNGRY.',
          color: '#b8b8ff',
          flash: [120, 100, 200],
          ring: 0x8a8aff,
          delay: 400,
          onLanded: () => vb(g, { beat: 'intro', f }),
        });
      });
      if (vulnT > 0) {
        vulnT -= dt;
        if (vulnT <= 0) f.vuln = 1;
      }
    },
    onPhase(f, ph, g) {
      if (f.brain.twin) return;
      vb(g, { beat: 'growl' });
      if (ph >= 2 && !emitters.length) {
        placeEmitter(f, g, 0);
        placeEmitter(f, g, 1);
        vb(g, { beat: 'loud' });
      }
      if (ph >= 3) splitT.t = 1;
    },
    update(f, dt, g) {
      // the twin just follows its own lane; the original runs the fight
      if (f.brain.twin) return;
      const h = heat(g);
      tongueT.every = h.cooldown(7);
      if (!lashing && tongueT.tick(dt)) lash(f, g);
      if (f.phase >= 2) {
        gooT.every = h.cooldown(12);
        if (goos.size < 2 && gooT.tick(dt)) bind(g);
      }
      if (f.phase >= 3) {
        splitT.every = h.cooldown(16);
        if (splitT.tick(dt)) split(f, g);
      }
      quipT -= dt;
      if (quipT <= 0) {
        // (the next one's due when the view says: a cosmetic draw, as it always was)
        const t: Taunt = { next: 11 };
        vb(g, { beat: 'taunt', f, t });
        quipT = t.next;
      }
    },
    onDeath(f, g) {
      if (f.brain.twin) return;
      bin.flush();
      emitters = [];
      if (copy?.alive) copy.die();
      copy = null;
      f.vuln = 1;
      g.dramatic(1);
      vb(g, { beat: 'death', f });
      leaveArena(g);
    },
  };
};

// ——— THE CHEETOE (mini-boss, wave 63, with Wonder Wedge) ———

/** CLAW FRENZY's lines round the peel (x0, y0, x1, y1). */
export interface Claws {
  lines: [number, number, number, number][];
}

/** A bush in THE HUNT: hers (amber eyes) or fireflies. */
export interface Spot {
  x: number;
  y: number;
}

export type CheetoeBeat<F = FootState, P = PizzaState> =
  /** A dash: its sound, her afterimage each step, the puff where she left. */
  | { beat: 'dash' }
  | { beat: 'trail'; f: F }
  | { beat: 'dashed'; f: F; x0: number }
  /** The pounce lands (the arena's leaves at `x`), RRRAWR!; her claw marks; the crouch; SPOILED!. */
  | { beat: 'pounce'; x: number }
  | { beat: 'pounced'; p: P }
  | { beat: 'scratch' }
  | { beat: 'crouch' }
  | { beat: 'spoiled'; f: F }
  /** CLAW FRENZY: the red lines; gone; the rake (the arena's jungle shivers); each line raked. */
  | { beat: 'claws'; c: Claws }
  | { beat: 'clawsGone'; c: Claws }
  | { beat: 'frenzy' }
  | { beat: 'rake'; line: [number, number, number, number] }
  /** THE HUNT: into the leaves (the arena's moon clouds over), NOW YOU SEE ME…; a bush's blink; just fireflies; found
   *  (the arena's leaves burst at `x`, `y`), FOUND YOU!; the ambush (the arena's crowns thrash); over, however it
   *  ended (the arena's light returns). */
  | { beat: 'hunt' }
  | { beat: 'hide'; f: F }
  | { beat: 'blink'; prop: PropState; hers: boolean }
  | { beat: 'fireflies'; s: Spot }
  | { beat: 'flush'; x: number; y: number }
  | { beat: 'foundYou'; s: Spot }
  | { beat: 'ambush' }
  | { beat: 'huntEnd' }
  /** Her hiss on a new phase; her boast; her death (the slow motion is the core's). */
  | { beat: 'hiss' }
  | { beat: 'taunt'; f: F; t: Taunt }
  | { beat: 'death'; f: F };

const cb = (g: G, e: CheetoeBeat) => g.look.boss('cheetoe', e);

/** The nearest point on segment a→b to (px, py). */
function nearest(x0: number, y0: number, x1: number, y1: number, px: number, py: number): { x: number; y: number } {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1)));
  return { x: x0 + dx * t, y: y0 + dy * t };
}

/** The distance between two points (Phaser's Distance.BetweenPoints, written out). */
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
};

const cheetoe = (): Brain<G> => {
  const bin = new Bin();
  const start = once();
  const pounceT = new Every(7, 3);
  const clawT = new Every(9, 4);
  const huntT = new Every(18, 3);
  let busy = false;
  let quipT = 8;

  /** Dash to over a pizza, leaving afterimage puffs. */
  const dashTo = (f: Foot, g: G, x: number, then: () => void) => {
    cb(g, { beat: 'dash' });
    const x0 = f.x;
    g.clock.tween({
      targets: f,
      x,
      duration: 260,
      ease: 'Quad.InOut',
      onUpdate: () => cb(g, { beat: 'trail', f }),
      onComplete: () => {
        cb(g, { beat: 'dashed', f, x0 });
        then();
      },
    });
  };

  const pounce = (f: Foot, g: G, ambush = false) => {
    const h = heat(g);
    const p = rnd(g.alivePizzas());
    if (!p) return;
    busy = true;
    f.puppet = true;
    const finish = () => {
      busy = false;
      if (!f.alive) return;
      f.puppet = false;
      g.clock.tween({ targets: f, y: (f.hoverY ?? HOVER_Y) - 20, duration: 300 });
    };
    const forget = bin.add(finish);
    const land = () => {
      cb(g, { beat: 'pounce', x: p.x });
      g.clock.tween({ targets: f, y: p.surfaceY - 20, duration: 120, yoyo: true, ease: 'Quad.In' });
      cb(g, { beat: 'pounced', p });
      if (!p.dead) hitSoft(g, p, 1, 'POUNCED!', '#f0a040');
      // claw marks: smack them twice or they take another slice
      if (!p.dead) {
        cb(g, { beat: 'scratch' });
        const sc = hitProp(g, {
          key: 'p_cm_scratch',
          x: p.x,
          y: p.surfaceY - 20,
          scale: 0.55,
          hits: h.hits(2),
          r: 110,
          sec: h.windup(4),
          badgeDy: -80,
          label: 'PATCHED UP!',
          hitSfx: 'sfx_kit_prophit',
          onFail: () => {
            if (!p.dead && g.inWave()) hitSoft(g, p, 1, 'SHREDDED!', '#e0402a');
          },
        });
        bin.add(() => sc.destroy());
      }
      g.clock.after(300, () => (forget(), finish()));
    };
    dashTo(f, g, p.x, () => {
      if (!f.alive || !g.inWave()) return void forget();
      if (ambush) return land();
      // the crouch: tail lashing, eyes glowing, a low growl
      cb(g, { beat: 'crouch' });
      g.clock.tween({ targets: f, y: (f.hoverY ?? HOVER_Y) + 30, duration: 300 });
      windup(g, f, h.windup(1.2), 'POUNCE!', h.hits(2), land);
      const watch = g.clock.timer({
        delay: 50,
        loop: true,
        callback: () => {
          if (f.brain.windupCancelled) {
            watch.remove();
            cb(g, { beat: 'spoiled', f });
            forget();
            finish();
          } else if (!f.brain.windup) watch.remove();
        },
      });
    });
  };

  const claws = (f: Foot, g: G) => {
    const h = heat(g);
    const pp = g.peel.pos;
    const lines: [number, number, number, number][] = [];
    const ang = (rng.play() - 0.5) * 1.2;
    for (let k = -1; k <= 1; k++) {
      const ox = pp.x + k * 110 + (rng.play() - 0.5) * 60;
      const oy = pp.y + (rng.play() - 0.5) * 60;
      const dx = Math.cos(ang + Math.PI / 2) * 600;
      const dy = Math.sin(ang + Math.PI / 2) * 600;
      lines.push([ox - dx, oy - dy, ox + dx, oy + dy]);
    }
    const c: Claws = { lines };
    cb(g, { beat: 'claws', c });
    const forget = bin.add(() => cb(g, { beat: 'clawsGone', c }));
    g.clock.after(h.windup(0.9) * 1000, () => {
      forget();
      if (!g.inWave() || !f.alive) return;
      cb(g, { beat: 'frenzy' });
      let hitPeel = false;
      lines.forEach((line, i) =>
        g.clock.after(i * 90, () => {
          const [x0, y0, x1, y1] = line;
          cb(g, { beat: 'rake', line });
          // her own feet on the line get raked too
          for (const o of g.feet) {
            if (!o.alive || o === f || o.isBossLike) continue;
            if (dist({ x: o.cx, y: o.cy }, nearest(x0, y0, x1, y1, o.cx, o.cy)) < 60) g.combat.damageFoot(o, 40);
          }
          const p = g.peel.pos;
          if (!hitPeel && dist(p, nearest(x0, y0, x1, y1, p.x, p.y)) < 70) {
            hitPeel = true;
            g.peel.stun(h.stun(1), 'SLASHED!');
          }
        }),
      );
    });
  };

  const hunt = (f: Foot, g: G) => {
    const h = heat(g);
    busy = true;
    f.puppet = true;
    f.shielded = true;
    cb(g, { beat: 'hunt' });
    cb(g, { beat: 'hide', f });
    g.clock.tween({ targets: f, y: -500, duration: 420, ease: 'Quad.In' });
    const spots: Spot[] = shuffle([260, 700, 1220, 1660]).map((x, i) => ({ x: x + (rng.play() - 0.5) * 80, y: SAFE_TOP + 140 + (i % 2) * 140 }));
    const real = Math.floor(rng.play() * spots.length);
    const props: Prop[] = [];
    let over = false;
    const end = (found: boolean, at?: Spot) => {
      if (over) return;
      over = true;
      for (const q of props) q.destroy();
      forget();
      if (!f.alive) return;
      if (found && at) {
        cb(g, { beat: 'flush', x: at.x, y: at.y });
        f.x = at.x;
        g.clock.tween({ targets: f, y: (f.hoverY ?? HOVER_Y) - 20, duration: 360, ease: 'Bounce.Out' });
        f.shielded = false;
        f.puppet = false;
        busy = false;
        f.stun(h.stun(2.5));
        g.combat.damageFoot(f, f.maxHp * 0.04);
        cb(g, { beat: 'foundYou', s: at });
      } else {
        // the ambush: she drops on a pizza from the leaves
        f.shielded = false;
        f.y = -200;
        busy = false;
        cb(g, { beat: 'ambush' });
        pounce(f, g, true);
      }
    };
    const forget = bin.add(() => {
      over = true;
      for (const q of props) q.destroy();
      f.shielded = false;
      f.puppet = false;
      busy = false;
      cb(g, { beat: 'huntEnd' });
    });
    spots.forEach((s, i) => {
      const hers = i === real;
      const q = hitProp(g, {
        key: hers ? 'p_cm_eyes' : 'p_cm_fireflies',
        x: s.x,
        y: s.y,
        scale: 1,
        hits: 1,
        r: 90,
        sec: i === real ? h.windup(6) : undefined,
        badgeDy: -70,
        hitSfx: 'sfx_cheetoe_rustle',
        clearSfx: hers ? 'sfx_cheetoe_flush' : 'sfx_cheetoe_rustle',
        onClear: () => {
          if (hers) end(true, s);
          else cb(g, { beat: 'fireflies', s });
        },
        onFail: () => end(false),
      });
      // her eyes blink slowly; the fireflies' flicker fast
      cb(g, { beat: 'blink', prop: q.p, hers });
      props.push(q);
    });
  };

  return {
    names: ['POUNCE', 'CLAW FRENZY', 'THE HUNT'],
    info: [
      'She dashes over a pizza and crouches to pounce · Smack her twice while she crouches, then smack away her claw marks',
      'Red lines flash round your peel before her claws rake them · Move your peel off the lines',
      'She hides in the leaves among the fireflies · Smack the amber eyes, not the green ones',
    ],
    cards: [
      {
        what: 'She dashes over a pizza and crouches to pounce',
        hit: 'Smack her while she crouches, then smack away claw marks',
        miss: 'She takes a slice, and her claw marks take another',
        show: [
          { key: '@boss', label: 'While she crouches', hits: (h) => h.hits(2) },
          { key: 'p_cm_scratch', label: 'Claw marks', hits: (h) => h.hits(2) },
        ],
      },
      {
        what: 'Red lines flash round your peel, then her claws rake them',
        hit: 'Move your peel off the red lines',
        miss: 'Caught on a line: your peel is stunned for a second',
        icon: '🐾',
      },
      {
        what: 'She hides in the leaves among the fireflies',
        hit: 'Smack her amber eyes, not the green fireflies',
        miss: 'She ambushes a pizza for a slice',
        show: [
          { key: 'p_cm_eyes', label: 'Her amber eyes', hits: 1 },
          { key: 'p_cm_fireflies', label: 'Just fireflies', watch: true },
        ],
      },
    ],
    upkeep(f, _dt, g) {
      start(() => {
        enterArena(g, 'cheetoe');
        entrance(g, f, {
          sfx: 'sfx_cheetoe_enter',
          quip: 'HERE, KITTY KITTY? I THINK NOT.',
          color: '#f0a040',
          flash: [255, 190, 90],
          ring: 0xf0a040,
          delay: 300,
          ms: 520,
        });
      });
      if (busy) f.puppet = true;
    },
    onPhase(_f, ph, g) {
      cb(g, { beat: 'hiss' });
      if (ph >= 2) clawT.t = 2;
      if (ph >= 3) huntT.t = 2.5;
    },
    update(f, dt, g) {
      if (busy) return;
      const h = heat(g);
      pounceT.every = h.cooldown(7);
      if (pounceT.tick(dt)) return pounce(f, g);
      if (f.phase >= 2) {
        clawT.every = h.cooldown(9);
        if (clawT.tick(dt)) claws(f, g);
      }
      if (f.phase >= 3) {
        huntT.every = h.cooldown(18);
        if (huntT.tick(dt)) hunt(f, g);
      }
      quipT -= dt;
      if (quipT <= 0) {
        // (the next one's due when the view says: a cosmetic draw, as it always was)
        const t: Taunt = { next: 11 };
        cb(g, { beat: 'taunt', f, t });
        quipT = t.next;
      }
    },
    onSmacked(f, g) {
      hitWindup(g, f, 1.5);
      return false;
    },
    onDeath(f, g) {
      bin.flush();
      busy = false;
      g.dramatic(1);
      cb(g, { beat: 'death', f });
      leaveArena(g);
    },
  };
};

export const COMICS: Record<string, () => Brain<G>> = { redsole, venomnom, cheetoe };
