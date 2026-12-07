// The fights of Stages 7–9, in the core: Dough Boy, Nonna's Slipper, the Pigeon
// King, the Gargoyle, the Jellyfish Flip-Flop and Kraken Toes. Each is a brain with the `Game` as its arena: its moves
// are timelines on the game clock, its props core clickables, its outcomes commands on the game; each moment it names
// is a beat (`<Fight>Beat` below) whose choreography is src/game/view/bosses/act2a.ts. Shared helpers and the heat's
// scaling are src/core/bosses/kit.ts; the helpers below (the act's own drop, counter and ticker) are only used by these
// six. Props are drawn in src/content/props/act2a.ts.
//
// Gameplay randomness is rng.play (through the kit's `rnd` and the rng module's `shuffle`), in the order it always
// drew; cosmetic randomness is the view's.

import type { ClockTween } from '../clock';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import { rng, shuffle } from '../rng';
import type { FightGame } from './beats';
import { type Brain, Every } from './brain';
import { type Mark, type Prop, type PropState, type Takeover, heat, hitProp, laneOf, mark, retreat, rnd, shield, takeLane } from './kit';

type G = FightGame;
type Foot = FootState;
type Pizza = PizzaState;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ——— The act's shared helpers: a drop, a counter, a ticker ———

/** How a drop looks (the column's and the words' colours, where it starts, its sounds). */
export interface DropLook2 {
  scale?: number;
  tint?: number;
  color?: string;
  top?: number;
  startSfx?: [string, { throttle?: number }?];
  landSfx?: string;
}

/** A drop (the act's own dropOn): where it falls from and to, for how long, its look, and where it is now. */
export interface Drop2 {
  key: string;
  x: number;
  ty: number;
  top: number;
  warn: number;
  fall: number;
  look: DropLook2;
  /** Where it is (the smack's target). */
  at: { x: number; y: number };
  done: boolean;
  /** The reticle on the pizza (it goes with the drop). */
  ret: Mark;
}

/** A counter in the kit's badge style under a boss (the flock left, the cracks left), following `at`. */
export interface Counter {
  at: () => { x: number; y: number };
  caption: string;
  /** The number shown (-1: none yet). */
  n: number;
  live: boolean;
}

/** The act's shared moments. */
export type Act2aBeat =
  /** A drop: broadcast (the lit lane, the '!', the object wobbling at the top), falling, where it is, then its column
   *  and reticle gone; then smashed, landed, or gone (`fade`: it fades out). */
  | { beat: 'drop'; d: Drop2 }
  | { beat: 'dropFall'; d: Drop2 }
  | { beat: 'dropAt'; d: Drop2 }
  | { beat: 'dropDone'; d: Drop2 }
  | { beat: 'dropGone'; d: Drop2; fade: boolean }
  | { beat: 'dropSmashed'; d: Drop2 }
  | { beat: 'dropLanded'; d: Drop2 }
  /** A counter shown, its number changed (`first`: the first number, no bounce), and gone. */
  | { beat: 'count'; c: Counter }
  | { beat: 'countSet'; c: Counter; first: boolean }
  | { beat: 'countGone'; c: Counter };

const act = (g: G, e: Act2aBeat) => g.look.boss('act2a', e);

/** The kit's dropOn with a hook for what else a landing does (the Kraken's splash also costs freshness).
 * Broadcast first (reticle on the pizza, a lit lane, the object wobbling at the top), then a steady fall.
 * Smack it any time before it lands; if it lands, the pizza loses a slice and `onLand` runs. */
function drop(g: G, f: Foot, p: Pizza, key: string, sec: number, label: string, look: DropLook2 = {}, onLand?: () => void): void {
  const tx = p.x;
  const ty = p.surfaceY - 30;
  const warn = 0.9;
  const fall = sec + 1.1;
  const top = look.top ?? 240; // below the boss bar, which sits over the top of the screen
  const ret = mark(g, 'p_reticle', tx, ty, warn + fall, 0.75);
  // (where it is: state the smack reads, falling on the clock; the picture follows it)
  const d: Drop2 = { key, x: tx, ty, top, warn, fall, look, at: { x: tx, y: top }, done: false, ret: ret.m };
  act(g, { beat: 'drop', d });
  let fallTw: ClockTween | null = null;
  const finish = () => {
    d.done = true;
    act(g, { beat: 'dropDone', d });
  };
  g.clock.after(warn * 1000, () => {
    if (d.done) return;
    if (!f.alive || !g.inWave()) {
      finish();
      act(g, { beat: 'dropGone', d, fade: false });
      return;
    }
    act(g, { beat: 'dropFall', d });
    fallTw = g.clock.tween({
      targets: d.at,
      y: ty,
      duration: fall * 1000,
      ease: 'Linear',
      // the boss went down (or the wave ended) mid-fall: it goes too, instead of hanging over the pizza
      onUpdate: (tw) => {
        if (!d.done) act(g, { beat: 'dropAt', d });
        if (d.done || (f.alive && g.inWave())) return;
        finish();
        tw.stop();
        act(g, { beat: 'dropGone', d, fade: true });
      },
      onComplete: () => {
        if (d.done) return;
        finish();
        act(g, { beat: 'dropGone', d, fade: false });
        if (!f.alive || p.dead || !g.inWave()) return;
        act(g, { beat: 'dropLanded', d });
        g.combat.hitPizza(p, 1, label, look.color ?? '#ff8a6a');
        onLand?.();
      },
    });
  });
  g.addClickable({
    get x() {
      return d.at.x;
    },
    get y() {
      return d.at.y;
    },
    r: 120,
    priority: 2,
    contains: (x, y) => Math.abs(x - d.at.x) < 110 && Math.abs(y - d.at.y) < 140,
    alive: () => !d.done,
    hit: () => {
      if (d.done) return;
      finish();
      // (its fall stops where it was smacked)
      fallTw?.stop();
      act(g, { beat: 'dropSmashed', d });
    },
  });
  g.clock.after((warn + fall) * 1000 + 50, () => {
    if (!d.done) finish();
  });
}

/** Take a point of freshness (only when freshness is on; never below 1, so a hit can't make a pizza stale). */
function sour(g: G, p: Pizza): void {
  if (!p.freshOn || p.dead || p.fresh <= 1) return;
  p.setFresh(p.fresh - 1);
  krBeat(g, { beat: 'soured', p });
}

/** A counter in the kit's badge style (dark disc, cream ring, big number) with a small caption under it, following
 * `at`: the flock left, the cracks left. */
function counter(g: G, at: () => { x: number; y: number }, caption: string): { set(n: number): void; destroy(): void } {
  const c: Counter = { at, caption, n: -1, live: true };
  act(g, { beat: 'count', c });
  return {
    set: (n) => {
      if (!c.live || n === c.n) return;
      const first = c.n < 0;
      c.n = n;
      act(g, { beat: 'countSet', c, first });
    },
    destroy: () => {
      if (!c.live) return;
      c.live = false;
      act(g, { beat: 'countGone', c });
    },
  };
}

/** The pizza nearest the middle of the table. */
function middlePizza(g: G): Pizza | null {
  const ps = g.alivePizzas();
  if (!ps.length) return null;
  return ps.reduce((b, p) => (Math.abs(p.x - 960) < Math.abs(b.x - 960) ? p : b));
}

/** A step ticker on the game clock (keeps running while the boss is stunned or mid phase change). */
function ticker(g: G, fn: (dt: number) => boolean | void): ClockTween {
  let last = g.clock.now;
  const ev = g.clock.timer({
    delay: 16,
    loop: true,
    callback: () => {
      const now = g.clock.now;
      const dt = Math.min(0.05, now - last);
      last = now;
      if (fn(dt) === false) ev.remove();
    },
  });
  return ev;
}

// ——— 13. Dough Boy ———

export type DoughBoyBeat<F = FootState> =
  /** It swells and sparkles as it heals (`call`: the call-out under its sole, every other time). */
  { beat: 'rise'; f: F; call: boolean };

const dbBeat = (g: G, e: DoughBoyBeat) => g.look.boss('doughboy', e);

const doughboy = (): Brain<G> => {
  let since = 0;
  let puffT = 0;
  let riseN = 0;
  let next = 2.5;
  return {
    names: ['DOUGH BALLS', 'RISING'],
    info: ['Lobs dough balls onto the pizza below it · smack each ball as it falls', 'Rises back to health if you leave it alone · keep hitting it'],
    cards: [
      {
        what: 'It lobs golden dough balls onto the pizza below it',
        hit: 'Smack each dough ball before it lands',
        miss: 'That pizza loses a slice',
        show: [{ key: 'p_doughball', label: 'Dough ball', hits: 1 }],
      },
      {
        what: 'It swells and heals whenever you stop hitting it',
        hit: 'Keep hitting it, never give it a moment’s rest',
        miss: 'It rises back towards full health',
        show: [{ key: '@boss', label: 'Dough Boy' }],
      },
    ],
    update: (f, dt, g) => {
      since += dt;
      if (f.phase === 1) {
        next -= dt;
        const p = laneOf(g, f);
        if (next <= 0 && p) {
          next = heat(g).cooldown(3.6);
          // a golden, outlined ball that pops out just under his sole, so it's never lost against his cream body
          drop(g, f, p, 'p_doughball', 1.5, 'DOUGHED!', { scale: 0.8, tint: 0xffc46a, color: '#ffd9a0', startSfx: ['sfx_doughboy_ball'], landSfx: 'sfx_doughboy_splat', top: Math.max(300, Math.min(f.y + 80, p.surfaceY - 260)) });
        }
      }
      if (f.phase >= 2 && since > 1.5 && f.hp < f.maxHp) {
        f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.03 * dt);
        // visible: it swells like proving dough and sparkles green while it heals
        puffT -= dt;
        if (puffT <= 0) {
          puffT = 0.9;
          dbBeat(g, { beat: 'rise', f, call: (riseN++ & 1) === 0 });
        }
      }
    },
    onSmacked: () => {
      since = 0;
      return false;
    },
  };
};

// ——— 14. Nonna's Slipper ———

/** The rolling pin's run: its size, where it rolls and where it is (the picture's frames follow `rolled`). */
export interface RollPin {
  scale: number;
  cx: number;
  top: number;
  /** Where it is (its top edge's line: the prop follows it). */
  st: { y: number };
  /** Px of travel per frame of its turn. */
  perFrame: number;
}

/** A peel snatch: the spoon from her to the peel, and the tug of war (state the view draws each step). */
export interface Snatch<F = FootState> {
  f: F;
  /** Her hand (where the spoon's handle starts). */
  me: { x: number; y: number };
  /** The peel (the core's: the spoon drags it). */
  pp: { x: number; y: number };
  /** The pointer (the mouse): the view fills it in as the tug reads it (the player's input). */
  ptr: { x: number; y: number };
  /** The swing out to the peel (0..1, before its ease). */
  swing: number;
  /** The tug meter (0..1) and the time left (1..0). */
  fill: number;
  left: number;
  /** From her to the peel: the distance and its direction. */
  d: number;
  ux: number;
  uy: number;
  /** The game clock's time (the arrows' and the meter's flashing). */
  now: number;
  over: boolean;
}

export type NonnaBeat<F = FootState, P = PizzaState> =
  /** The rolling pin is coming: the call, the warning, a shake. */
  | { beat: 'pinWarn'; r: RollPin }
  /** Each smack squashes it (instead of the kit's tilt); it stopped (bouncing back up the table), or flattened every
   *  pizza (rolling off the front). */
  | { beat: 'pinHit'; r: RollPin; prop: PropState }
  | { beat: 'pinStopped'; r: RollPin; prop: PropState | null }
  | { beat: 'pinFlattened'; r: RollPin; prop: PropState | null }
  /** It starts to roll; its dust as it rolls. */
  | { beat: 'pinRolling' }
  | { beat: 'pinDust'; r: RollPin }
  | { beat: 'slippers' }
  /** The snatch: blocked by Oven Mitts; begun (its spoon, arrows and panel); the spoon swinging out; it hooked the
   *  peel; the pointer read (the view fills in `s.ptr`); the tug drawn; a smack while she has it; over (`fade`: the
   *  spoon lets go and springs back), then won or the peel thrown at a pizza (and where it lands). */
  | { beat: 'mitts'; f: F }
  | { beat: 'snatch'; s: Snatch<F> }
  | { beat: 'spoonSwing'; s: Snatch<F> }
  | { beat: 'spoonGrab'; s: Snatch<F> }
  | { beat: 'tugAim'; s: Snatch<F> }
  | { beat: 'tug'; s: Snatch<F> }
  | { beat: 'pullAway' }
  | { beat: 'snatchEnd'; s: Snatch<F>; fade: boolean }
  | { beat: 'gotBack'; s: Snatch<F> }
  | { beat: 'peelThrown'; s: Snatch<F>; p: P }
  | { beat: 'peelLanded'; p: P };

const noBeat = (g: G, e: NonnaBeat) => g.look.boss('nonna', e);

const nonna = (): Brain<G> => {
  let busy = false;
  let next = 2.5; // a moment after she lands
  let cycle = 0;
  let endRetreat: (() => void) | null = null;
  let pin: Prop | null = null;
  let lane: Takeover | null = null;
  /** Ends a running peel snatch quietly (the fight ended). */
  let stopSnatch: (() => void) | null = null;

  const done = (f: Foot, cool: number) => {
    endRetreat?.();
    endRetreat = null;
    lane?.release();
    lane = null;
    f.pinned = false;
    busy = false;
    next = cool;
  };

  // Phase 1: feet back off and a huge rolling pin rolls down the table. Stop it before it reaches the bottom.
  const rollingPin = (f: Foot, g: G) => {
    const h = heat(g);
    const ps = g.alivePizzas();
    if (!ps.length) return;
    busy = true;
    f.pinned = true;
    endRetreat = retreat(g);
    const left = Math.min(...ps.map((p) => p.x - p.radius));
    const right = Math.max(...ps.map((p) => p.x + p.radius));
    const scale = clamp((right - left + 240) / 1560, 0.6, 1.15);
    const cx = (left + right) / 2;
    const top = 250 + 110 * scale; // its top edge starts just under the boss bar's move line
    const bottom = Math.max(...ps.map((p) => p.surfaceY)) + 40;
    const warn = 1;
    const travel = h.windup(5);
    const st = { y: top };
    // six frames of the barrel turning: it visibly rolls as it comes down (and back up when knocked)
    const frames = ['p_rollpin', 'p_rollpin1', 'p_rollpin2', 'p_rollpin3', 'p_rollpin4', 'p_rollpin5'];
    const perFrame = 28 * scale; // px of travel per frame (a third of the barrel's turn over six frames)
    const r: RollPin = { scale, cx, top, st, perFrame };
    noBeat(g, { beat: 'pinWarn', r });
    let rolled = 0;
    let shown = 0;
    let back = 0; // knock-back still to apply, eased out over a few frames rather than snapping
    pin = hitProp(g, {
      key: 'p_rollpin',
      x: cx,
      y: top,
      scale,
      hits: h.hits(4),
      sec: warn + travel,
      follow: () => ({ x: cx, y: st.y }),
      contains: (x, y) => !!pin && Math.abs(x - pin.at.x) < 760 * scale && Math.abs(y - pin.at.y) < 110 * scale + 30,
      // the counter sits on the middle of the barrel (above it is the boss bar)
      badgeDy: 0,
      label: 'STOPPED!',
      // each smack knocks it back up the table a little, with a squash instead of the kit's tilt
      onHit: () => {
        if (!pin) return;
        noBeat(g, { beat: 'pinHit', r, prop: pin.p });
        back += 40;
      },
      onClear: () => {
        // it bounces back up the table and fades
        noBeat(g, { beat: 'pinStopped', r, prop: pin?.p ?? null });
        pin = null;
        done(f, h.cooldown(9));
      },
      onFail: () => {
        // it keeps rolling, right over the pizzas and off the front of the table
        noBeat(g, { beat: 'pinFlattened', r, prop: pin?.p ?? null });
        pin = null;
        if (f.alive && g.inWave()) for (const p of g.alivePizzas()) g.combat.hitPizza(p, h.slices(1), 'FLATTENED!', '#e0a868');
        done(f, h.cooldown(9));
      },
    });
    const speed = (bottom - top) / travel;
    let wait = warn;
    let rolling = false;
    let dust = 0;
    ticker(g, (dt) => {
      if (!pin || !pin.alive()) return false;
      if (back > 0) {
        const k = Math.min(back, back * dt * 14 + 1);
        back -= k;
        const was = st.y;
        st.y = Math.max(top, st.y - k);
        rolled -= was - st.y;
      }
      if (wait > 0) wait -= dt;
      else {
        if (!rolling) {
          rolling = true;
          noBeat(g, { beat: 'pinRolling' });
        }
        const was = st.y;
        st.y = Math.min(bottom, st.y + speed * dt);
        rolled += st.y - was;
        dust -= dt;
        if (dust <= 0) {
          dust = 0.25;
          noBeat(g, { beat: 'pinDust', r });
        }
      }
      const fr = ((Math.floor(rolled / perFrame) % 6) + 6) % 6;
      if (fr !== shown) {
        shown = fr;
        pin.setKey(frames[fr]);
      }
    });
  };

  // Phase 2: feet back off and big slippers rain down, one onto each pizza, staggered.
  const slippers = (f: Foot, g: G) => {
    const h = heat(g);
    const ps = shuffle([...g.alivePizzas()]);
    if (!ps.length) return;
    busy = true;
    f.pinned = true;
    endRetreat = retreat(g);
    noBeat(g, { beat: 'slippers' });
    const gap = h.windup(0.85);
    ps.forEach((p, i) => {
      g.clock.after(500 + i * gap * 1000, () => {
        if (!f.alive || !g.inWave() || p.dead) return;
        // starts under the boss bar's move line so the whole slipper is in view while it wobbles
        drop(g, f, p, 'p_bigslipper', 1.1, 'SLIPPERED!', { scale: 0.72, tint: 0xff9ad8, color: '#ff9ad8', top: 320, landSfx: 'sfx_nonna_slipper' });
      });
    });
    // the last slipper's warning and fall, then feet carry on
    g.clock.after((0.5 + (ps.length - 1) * gap + 0.9 + 2.2 + 0.4) * 1000, () => {
      if (busy) done(f, h.cooldown(9));
    });
  };

  // Phase 3: she moves to an edge lane and hooks your peel with her spoon. Pull away to get it back.
  const snatch = (f: Foot, g: G) => {
    const h = heat(g);
    const ps = [...g.alivePizzas()].sort((p, q) => p.x - q.x);
    if (!ps.length) return;
    const edge = rng.play() < 0.5 ? ps[0] : ps[ps.length - 1];
    // Oven Mitts: she can't get a grip on it
    if (g.kit.peelGuard()) {
      noBeat(g, { beat: 'mitts', f });
      done(f, h.cooldown(12));
      return;
    }
    busy = true;
    lane = takeLane(g, f, edge);
    endRetreat = retreat(g);
    const grabFor = Math.max(1.5, h.windup(1.8));
    const need = 1000 + 150 * h.rank; // px of movement away from her
    const pull = 240 + 30 * h.rank;
    const reach = 1.1; // she slides over to the edge lane
    const swing = 0.45; // the spoon swings out to the peel
    let t = 0;
    let fill = 0;
    let lastD = -1;
    let lastP = -1;
    let grabbedAt = -1;
    const hand = () => ({ x: f.x, y: f.cy + 30 });
    const s: Snatch = { f, me: hand(), pp: g.peel.pos, ptr: { x: 0, y: 0 }, swing: 0, fill: 0, left: 1, d: 0, ux: 1, uy: 0, now: g.clock.now, over: false };
    noBeat(g, { beat: 'snatch', s });
    const tidy = (fade = false) => {
      s.over = true;
      s.me = hand();
      noBeat(g, { beat: 'snatchEnd', s, fade });
    };
    stopSnatch = () => {
      if (!s.over) tidy();
    };
    const finish = (ok: boolean) => {
      if (s.over) return;
      tidy(true);
      stopSnatch = null;
      if (ok) {
        noBeat(g, { beat: 'gotBack', s });
        if (f.alive) f.stun(1.2);
      } else if (f.alive && g.inWave()) {
        // she flings the peel at a pizza
        const p = rnd(g.alivePizzas());
        g.peel.stun(0.7, 'THROWN!');
        if (p) {
          // (its flight: the view tweens the peel's picture beside it)
          noBeat(g, { beat: 'peelThrown', s, p });
          g.clock.tween({
            duration: 450,
            ease: 'Quad.In',
            onComplete: () => {
              if (!p.dead && g.inWave()) {
                noBeat(g, { beat: 'peelLanded', p });
                g.combat.hitPizza(p, h.slices(1), 'PEEL TOSSED!', '#ffd23f');
              }
            },
          });
        }
      }
      done(f, h.cooldown(18));
    };
    // while she has it, smacks do nothing (and say why)
    g.addClickable({ x: 0, y: 0, r: 0, priority: 9, contains: () => true, alive: () => grabbedAt >= 0 && !s.over, hit: () => noBeat(g, { beat: 'pullAway' }) });
    ticker(g, (dt) => {
      if (s.over) return false;
      if (!f.alive || !g.inWave()) {
        tidy();
        stopSnatch = null;
        return false;
      }
      t += dt;
      const me = hand();
      const pp = g.peel.pos;
      s.me = me;
      if (t < reach) return;
      if (t < reach + swing) {
        // the spoon swings out to where the peel is
        s.swing = (t - reach) / swing;
        noBeat(g, { beat: 'spoonSwing', s });
        return;
      }
      if (grabbedAt < 0) {
        grabbedAt = g.clock.now;
        noBeat(g, { beat: 'spoonGrab', s });
      }
      // a Peel Slam knocks her off it
      if (g.peel.lastSlam >= grabbedAt) {
        finish(true);
        return false;
      }
      // tug of war: she drags the peel towards her and the peel trails the mouse; every bit of mouse (or peel)
      // movement away from her fills the meter, so long drags and quick repeated yanks both work
      g.peel.slow(0.12);
      noBeat(g, { beat: 'tugAim', s });
      const dp = Math.hypot(s.ptr.x - me.x, s.ptr.y - me.y);
      const d = Math.hypot(pp.x - me.x, pp.y - me.y);
      if (lastD >= 0) fill += Math.max(0, dp - lastP, d - lastD) / need;
      fill = Math.max(0, fill - 0.12 * dt);
      lastP = dp;
      lastD = d;
      if (d > 170) {
        pp.x += ((me.x - pp.x) / d) * pull * dt;
        pp.y += ((me.y - pp.y) / d) * pull * dt;
      }
      const held = g.clock.now - grabbedAt;
      const left = Math.max(0, 1 - held / grabFor);
      s.d = d;
      s.ux = d ? (pp.x - me.x) / d : 1;
      s.uy = d ? (pp.y - me.y) / d : 0;
      s.fill = fill;
      s.left = left;
      s.now = g.clock.now;
      noBeat(g, { beat: 'tug', s });
      if (fill >= 1) {
        finish(true);
        return false;
      }
      if (held >= grabFor) {
        finish(false);
        return false;
      }
    });
  };

  return {
    names: ['ROLLING PIN', 'FLYING SLIPPERS', 'PEEL SNATCH'],
    info: [
      'Rolls a giant rolling pin down the table · smack it to stop it before it reaches the bottom',
      'Rains a big slipper onto every pizza · smack each one before it lands',
      'Hooks your peel with her spoon · pull the mouse away from her fast (or Peel Slam)',
    ],
    cards: [
      {
        what: 'Feet back off and a giant rolling pin rolls down the table',
        hit: 'Smack the rolling pin to stop it before it reaches the bottom',
        miss: 'It flattens every pizza: each one loses a slice',
        show: [{ key: 'p_rollpin', label: 'Rolling pin', hits: (h) => h.hits(4) }],
      },
      {
        what: 'Feet back off and a big slipper drops onto every pizza',
        hit: 'Smack each slipper before it lands',
        miss: 'That pizza loses a slice',
        show: [{ key: 'p_bigslipper', label: 'Slipper', hits: 1 }],
      },
      {
        what: 'She hooks your peel with her wooden spoon',
        hit: 'Pull the mouse away from her fast, or Peel Slam',
        miss: 'She flings your peel at a pizza: it loses a slice',
        show: [{ key: 'p_spoonbowl', label: 'Her spoon', watch: true }],
      },
    ],
    onPhase: () => {
      if (!busy) next = 2.5;
    },
    update: (f, dt, g) => {
      if (busy || !g.inWave()) return;
      next -= dt;
      if (next > 0) return;
      const moves = [rollingPin, slippers, snatch];
      const mv = f.phase <= 3 ? moves[f.phase - 1] : moves[cycle++ % 3];
      next = 2;
      mv(f, g);
    },
    onDeath: (f) => {
      pin?.destroy();
      pin = null;
      stopSnatch?.();
      stopSnatch = null;
      done(f, 0);
    },
  };
};

// ——— 15. The Pigeon King ———

export type PigeonKingBeat<F = FootState> =
  /** His flock is called (`n` pigeons); cleared (he's exposed); a smack on his ward (`nag`: the call-out, with the
   *  pigeons `left`). */
  | { beat: 'flock'; f: F; n: number }
  | { beat: 'exposed'; f: F }
  | { beat: 'warded'; f: F; nag: boolean; left: number };

const pkBeat = (g: G, e: PigeonKingBeat) => g.look.boss('pigeonking', e);

const pigeonking = (): Brain<G> => {
  const bomb = new Every(5, 2.5);
  let flock: Foot[] = [];
  let warded = false;
  let wardT = 0;
  let gap = 1.5;
  let nagT = 0;
  let count: ReturnType<typeof counter> | null = null;
  return {
    names: ['BIRD BOMB', 'FLOCK CALL'],
    info: ['Drops bombs on the pizza below it · smack them as they fall', 'Shielded while his flock is out · clear every pigeon, then hit him'],
    cards: [
      {
        what: 'He drops bird bombs on the pizza below him',
        hit: 'Smack each bomb as it falls',
        miss: 'That pizza loses a slice',
        show: [{ key: 'p_cream', label: 'Bird bomb', hits: 1 }],
      },
      {
        what: 'He calls a flock of pigeons and shields himself',
        hit: 'Clear every pigeon, then hit him while he’s exposed',
        miss: 'Smacks bounce off him while his flock is out',
        show: [
          { key: '@foot:pigeon', label: 'Pigeons' },
          { key: '@boss', label: 'Then him' },
        ],
      },
    ],
    update: (f, dt, g) => {
      nagT -= dt;
      if (f.phase === 1 && bomb.tick(dt)) {
        const p = laneOf(g, f);
        if (p) drop(g, f, p, 'p_cream', 1.5, 'SPLAT!', { scale: 0.3, color: '#ffffff', startSfx: ['sfx_pigeonking_coo', { throttle: 300 }], landSfx: 'sfx_pigeonking_splat' });
      }
      if (f.phase < 2) return;
      if (warded) {
        shield(g, f, true);
        flock = flock.filter((pg) => pg.alive);
        count?.set(flock.length);
        // a safety net: the ward never outlasts 25 s, even if a pigeon can't be reached
        wardT += dt;
        if (!flock.length || wardT > 25) {
          wardT = 0;
          warded = false;
          shield(g, f, false);
          g.minionPool = null;
          count?.destroy();
          count = null;
          gap = heat(g).cooldown(6);
          pkBeat(g, { beat: 'exposed', f });
        }
        return;
      }
      gap -= dt;
      if (gap > 0 || !g.inWave()) return;
      // Mild 4, Regular 5, one more per heat above
      const n = 4 + heat(g).rank;
      g.minionPool = ['pigeon'];
      flock = [];
      for (let i = 0; i < n; i++) {
        const pg = g.waves.spawn('pigeon', rnd(g.alivePizzas()) ?? null, f.x + (i - (n - 1) / 2) * 110);
        if (pg) {
          pg.y -= (i % 3) * 60;
          flock.push(pg);
        }
      }
      if (!flock.length) {
        g.minionPool = null;
        gap = 1;
        return;
      }
      warded = true;
      shield(g, f, true);
      pkBeat(g, { beat: 'flock', f, n: flock.length });
      // how many pigeons are left, under his sole for as long as the shield is up
      count = counter(g, () => ({ x: f.x, y: f.y + 60 }), 'PIGEONS LEFT');
      count.set(flock.length);
    },
    onSmacked: (f, g) => {
      if (!warded) return false;
      const nag = nagT <= 0;
      if (nag) nagT = 0.6;
      pkBeat(g, { beat: 'warded', f, nag, left: nag ? flock.filter((pg) => pg.alive).length : 0 });
      return true;
    },
    onDeath: (f, g) => {
      shield(g, f, false);
      g.minionPool = null;
      count?.destroy();
      count = null;
    },
  };
};

// ——— 16. The Gargoyle ———

/** Where the Gargoyle's statue sits (contact y): well below its usual hover, so most of the statue is in plain
 * view under the boss bar (at 450 only its toes showed and every call-out above it was hidden). */
const STONE_Y = 600;
const CRACKS = 6;

export type GargoyleBeat<F = FootState> =
  | { beat: 'swoop' }
  /** Stone form: it turns to stone (its fissures drawn as it's cracked); a crack (`cracks` so far); broken; and its
   *  end (the stone's tint and fissures go). */
  | { beat: 'stone'; f: F }
  | { beat: 'crack'; f: F; cracks: number }
  | { beat: 'broken'; f: F }
  | { beat: 'stoneEnd'; f: F }
  /** A phase change leaving stone form behind (its puff). */
  | { beat: 'unstone'; f: F }
  /** The storm called (`n` little gargoyles), cleared (it's exposed), and a smack on its ward. */
  | { beat: 'storm'; f: F; n: number }
  | { beat: 'exposed'; f: F }
  | { beat: 'warded'; f: F; nag: boolean; left: number };

const gaBeat = (g: G, e: GargoyleBeat) => g.look.boss('gargoyle', e);

const gargoyle = (): Brain<G> => {
  let started = false;
  const swoop = new Every(3, 3);
  let stoneNext = 3;
  let stoneT = 0;
  let cracks = 0;
  let lane: Takeover | null = null;
  // the cracks-left counter (the statue's fissures are the view's, one more per crack)
  let count: ReturnType<typeof counter> | null = null;
  // phase 3+: it hides behind a flock of little gargoyles, can't be hurt until every one is gone,
  // then is exposed for a few seconds before calling the next (bigger at higher heats)
  let flock: Foot[] = [];
  let warded = false;
  let wardT = 0;
  let exposedT = 0;
  let nagT = 0;
  const flockSize = (f: Foot, g: G) => Math.ceil(3 * g.heatCount()) + (f.phase >= 4 ? 1 : 0);
  const under = (f: Foot) => () => ({ x: f.x, y: f.y + 60 });
  const dropCount = () => {
    count?.destroy();
    count = null;
  };
  const endStone = (f: Foot, g: G) => {
    stoneT = 0;
    f.shielded = false;
    f.brain.wasShielded = false;
    if (lane) f.puppet = false;
    lane?.release();
    lane = null;
    // (the tint comes off, then the counter and the fissures go)
    gaBeat(g, { beat: 'stoneEnd', f });
    dropCount();
  };
  const startStone = (f: Foot, g: G) => {
    stoneT = 5;
    cracks = 0;
    f.shielded = true;
    f.brain.wasShielded = true;
    gaBeat(g, { beat: 'stone', f });
    count = counter(g, under(f), 'CRACKS LEFT');
    count.set(CRACKS);
  };
  const callFlock = (f: Foot, g: G) => {
    flock = [];
    const n = flockSize(f, g);
    for (let i = 0; i < n; i++) {
      const o = g.waves.spawn('gargoylet', rnd(g.alivePizzas()) ?? null, f.x + (i - (n - 1) / 2) * 110);
      if (o) {
        o.y -= (i % 3) * 60;
        flock.push(o);
      }
    }
    if (!flock.length) {
      exposedT = 1; // nothing could spawn: try again shortly rather than every frame
      return;
    }
    warded = true;
    shield(g, f, true);
    dropCount();
    gaBeat(g, { beat: 'storm', f, n: flock.length });
    count = counter(g, under(f), 'GARGOYLES LEFT');
    count.set(flock.length);
  };
  return {
    names: ['SWOOP', 'STONE FORM', 'GARGOYLE STORM'],
    info: [
      'Swoops between pizzas while it hovers · strike when it settles over one',
      'Turns to stone over the middle pizza: smacks do no damage · crack it 6 times to break it and stun it',
      "Hides behind a flock of little gargoyles and can't be hurt · clear the flock, then hit it while it's exposed",
    ],
    cards: [
      {
        what: 'It swoops from pizza to pizza while it hovers',
        hit: 'Strike when it settles over a pizza',
        miss: 'It stomps the pizza it settles on',
        show: [{ key: '@boss', label: 'The Gargoyle' }],
      },
      {
        what: 'It turns to stone over the middle pizza',
        hit: 'Crack the statue 6 times to break it and stun it',
        miss: 'Smacks on the stone do no damage',
        show: [{ key: '@boss', label: 'Stone statue', hits: CRACKS, tint: 0x9fb2d0 }],
      },
      {
        what: 'It hides behind a flock of little gargoyles',
        hit: 'Clear every little gargoyle, then hit it while it’s exposed',
        miss: 'It can’t be hurt while the flock is out',
        show: [
          { key: '@foot:gargoylet', label: 'Little gargoyles' },
          { key: '@boss', label: 'Then it' },
        ],
      },
    ],
    onPhase: (f, phase, g) => {
      if (phase < 3) return;
      // leaving stone form behind
      endStone(f, g);
      if (phase === 3) exposedT = 0;
      gaBeat(g, { beat: 'unstone', f });
    },
    update: (f, dt, g) => {
      nagT -= dt;
      // the only other feet in this fight are pigeons
      if (!started) {
        started = true;
        g.minionPool = ['pigeon'];
      }
      if (!lane && swoop.tick(dt) && f.state === 'hover') {
        const p = rnd(g.alivePizzas().filter((q) => q !== f.target));
        if (p) {
          f.target = p;
          gaBeat(g, { beat: 'swoop' });
        }
      }
      if (stoneT > 0) {
        f.shielded = true;
        // the statue settles over the middle pizza, low enough to see (a held lane would park it off the top)
        if (lane) {
          f.x += (lane.p.x - f.x) * Math.min(1, dt * 3);
          f.y += (STONE_Y - f.y) * Math.min(1, dt * 3);
        }
        stoneT -= dt;
        if (stoneT <= 0) {
          endStone(f, g);
          stoneNext = heat(g).cooldown(7);
        }
      } else if (f.phase === 2 && g.inWave()) {
        stoneNext -= dt;
        if (stoneNext <= 0) {
          // a statue in the middle lane: it settles low over it and holds still
          lane = takeLane(g, f, middlePizza(g));
          if (!lane) {
            stoneNext = 1;
            return;
          }
          f.puppet = true;
          f.setState('hover');
          startStone(f, g);
        }
      }
      if (f.phase >= 3) {
        if (warded) {
          shield(g, f, true); // keep the ward through the transform beat
          flock = flock.filter((o) => o.alive);
          count?.set(flock.length);
          wardT += dt;
          if (!flock.length || wardT > 25) {
            wardT = 0;
            warded = false;
            shield(g, f, false);
            dropCount();
            exposedT = f.phase >= 4 ? 4 : 5;
            gaBeat(g, { beat: 'exposed', f });
          }
        } else if (exposedT > 0) {
          exposedT -= dt;
        } else if (g.inWave()) callFlock(f, g);
      }
    },
    onSmacked: (f, g) => {
      if (warded) {
        const nag = nagT <= 0;
        if (nag) nagT = 0.6;
        gaBeat(g, { beat: 'warded', f, nag, left: nag ? flock.filter((o) => o.alive).length : 0 });
        return true;
      }
      if (stoneT <= 0) return false;
      cracks++;
      count?.set(CRACKS - cracks);
      gaBeat(g, { beat: 'crack', f, cracks });
      if (cracks >= CRACKS) {
        endStone(f, g);
        stoneNext = heat(g).cooldown(7);
        f.stun(1.5);
        gaBeat(g, { beat: 'broken', f });
      }
      return true;
    },
    onDeath: (f, g) => {
      endStone(f, g);
      shield(g, f, false);
      g.minionPool = null;
    },
  };
};

// ——— 17. Jellyfish Flip-Flop ———

export type JellyfishBeat<F = FootState> =
  /** Its halo (and the DON'T HIT sign) comes up as it charges or glows (`still`: it holds still to charge), and goes
   *  as it dims (`hit`: the HIT NOW call-out). */
  | { beat: 'glowOn'; f: F; still: boolean }
  | { beat: 'glowOff'; f: F; hit: boolean }
  /** Each step: how it looks (`t`: the seconds left of the mode). */
  | { beat: 'glowing'; f: F; mode: 'dim' | 'charge' | 'glow'; t: number; charge: number }
  /** A phase change: dim again, its tint off. */
  | { beat: 'phased'; f: F }
  /** Smacked while glowing: the peel is stung. */
  | { beat: 'sting'; f: F };

const jfBeat = (g: G, e: JellyfishBeat) => g.look.boss('jellyfish', e);

const jellyfish = (): Brain<G> => {
  // dim → (charge) → glow → dim. Phase 1 holds still from the charge to the end of the glow.
  let mode: 'dim' | 'charge' | 'glow' = 'dim';
  let t = 2;
  const CHARGE = 0.7;
  const still = (f: Foot) => f.phase === 1;
  return {
    names: ['GLOW', 'BRIGHT GLOW'],
    info: ['Stops and glows pink before it stings your peel · never hit it while it glows, strike when it dims', 'Keeps moving while it glows · wait for the dim, then strike'],
    cards: [
      {
        what: 'It stops still and glows pink, crackling',
        hit: 'Wait for it to dim, then strike',
        miss: 'Hit it while it glows and your peel is stung',
        show: [
          { key: '@boss', label: 'Dim: hit it' },
          { key: '@boss', label: 'Glowing', watch: true, tint: 0xff5ad0 },
        ],
      },
      {
        what: 'It keeps moving while it glows, and dims more briefly',
        hit: 'Wait for the dim, then strike fast',
        miss: 'Hit it while it glows and your peel is stung',
        show: [
          { key: '@boss', label: 'Dim: hit it' },
          { key: '@boss', label: 'Glowing', watch: true, tint: 0xff5ad0 },
        ],
      },
    ],
    update: (f, dt, g) => {
      t -= dt;
      if (mode === 'dim' && t <= 0 && (!still(f) || f.state === 'hover')) {
        mode = still(f) ? 'charge' : 'glow';
        t = still(f) ? CHARGE : 2.5;
        if (still(f)) f.puppet = true;
        jfBeat(g, { beat: 'glowOn', f, still: still(f) });
      } else if (mode === 'charge' && t <= 0) {
        mode = 'glow';
        t = 2;
      } else if (mode === 'glow' && t <= 0) {
        mode = 'dim';
        t = f.phase >= 2 ? 1.5 : 2;
        if (f.puppet && !Number(f.brain.transformT ?? 0)) f.puppet = false;
        // the all-clear, in the same green as every "hit it now" call-out
        jfBeat(g, { beat: 'glowOff', f, hit: f.alive });
      }
      f.brain.glowing = mode === 'glow';
      jfBeat(g, { beat: 'glowing', f, mode, t, charge: CHARGE });
    },
    onPhase: (f, _p, g) => {
      // Bright Glow doesn't hold still: drop any hold from phase 1 (a held foot skipped the transform beat)
      if (mode !== 'dim' && !Number(f.brain.transformT ?? 0)) f.puppet = false;
      mode = 'dim';
      t = 1;
      jfBeat(g, { beat: 'phased', f });
    },
    onSmacked: (f, g) => {
      if (!f.brain.glowing) return false;
      g.peel.stun(0.6, 'STUNG! Hit it when it dims');
      jfBeat(g, { beat: 'sting', f });
      return true;
    },
    onDeath: (f, g) => {
      f.brain.glowing = false;
      jfBeat(g, { beat: 'glowOff', f, hit: false });
    },
  };
};

// ——— 18. Kraken Toes ———

/** A tentacle grab: the pizza, its prop, which side it comes up on, and its sway (degrees, worked out on the clock as
 * the prop follows its base). */
export interface Tentacle<P = PizzaState> {
  p: P;
  prop: PropState;
  left: boolean;
  scale: number;
  /** Its sway (degrees), set each step. */
  angle: number;
  /** Its height now (the picture's rising and squeezing scale), read by the hit shape: the view hands it over (a
   *  picture's size, as the tray toss's width: stage 7's Node host answers it from state). */
  sy: () => number;
}

/** An ink squirt's blob: where it starts and lands, and how far along its arc it is. */
export interface Ink<P = PizzaState> {
  p: P;
  from: { x: number; y: number };
  tx: number;
  ty: number;
  /** 0..1 along the arc. */
  k: { t: number };
  ret: Mark;
}

export type KrakenBeat<F = FootState, P = PizzaState> =
  /** A splash cost the pizza a point of freshness. */
  | { beat: 'soured'; p: P }
  /** A tentacle grabs a pizza (the coil, then the tentacle rising behind it); swaying; squeezed by a smack; let go
   *  (freed) or yanked under (dragged); gone with the fight. */
  | { beat: 'grabbed'; p: P }
  | { beat: 'tentacle'; t: Tentacle<P> }
  | { beat: 'sway'; t: Tentacle<P> }
  | { beat: 'squeezed'; t: Tentacle<P> }
  | { beat: 'freed'; t: Tentacle<P> }
  | { beat: 'yanked'; t: Tentacle<P> }
  | { beat: 'dragged' }
  | { beat: 'tentacleGone'; t: Tentacle<P> }
  /** Ink: squirted, along its arc, its reticle gone, blocked, or landed (the pizza inked, its splat for `sec`). */
  | { beat: 'squirt'; f: F; i: Ink<P> }
  | { beat: 'inkAt'; i: Ink<P> }
  | { beat: 'inkEnd'; i: Ink<P> }
  | { beat: 'inkBlocked'; i: Ink<P> }
  | { beat: 'inkGone'; i: Ink<P> }
  | { beat: 'inked'; i: Ink<P> }
  | { beat: 'inkSplat'; i: Ink<P>; sec: number };

const krBeat = (g: G, e: KrakenBeat) => g.look.boss('kraken', e);

/** Math.Wrap, as Phaser's (the tentacle's picture kept its angle wrapped, and the hit shape read it back). */
const wrap = (v: number, min: number, max: number) => {
  const range = max - min;
  return min + ((((v - min) % range) + range) % range);
};
/** A picture's rotation (radians) for an angle in degrees, worked out as Phaser's `angle` setter does. */
const rotationOf = (deg: number) => wrap(wrap(deg, -180, 180) * (Math.PI / 180), -Math.PI, Math.PI);

const kraken = (): Brain<G> => {
  let next = 3;
  let busy = false;
  let turn = 0;
  const props: { prop: Prop; p: Pizza; t: Tentacle }[] = [];

  const grab = (f: Foot, g: G) => {
    const h = heat(g);
    const p = rnd(g.alivePizzas().filter((q) => !q.flags.grabbed));
    if (!p) return;
    busy = true;
    p.flags.grabbed = true;
    // feet clear out of its lanes: the lock moves hovering feet, and any already diving get swatted back up
    g.lanes.lockLane(p, true);
    for (const o of g.feet) if (o.alive && !o.isBossLike && o.target === p && (o.state === 'descend' || o.state === 'stomp')) o.knock(700);
    const k = p.radius / 154; // drawn for a 154 px pizza
    const scale = 0.95 * k;
    // it comes up from behind the pizza on its outer side (so it never covers the next pizza) and curls over it
    const left = p.x < 960;
    const baseX = p.x + (left ? -1 : 1) * p.radius * 0.62;
    const baseY = p.y + 30; // hidden behind the plate
    krBeat(g, { beat: 'grabbed', p });
    const release = () => {
      p.flags.grabbed = false;
      g.lanes.lockLane(p, false);
      busy = false;
      next = h.cooldown(f.phase >= 3 ? 4 : 6);
      const i = props.findIndex((o) => o.prop === prop);
      if (i >= 0) props.splice(i, 1);
    };
    // the whole tentacle is whackable (un-rotate the click into the tentacle's frame and test its box), and so is the
    // coil
    const inside = (x: number, y: number) => {
      const s = t.sy() || scale;
      const r = -rotationOf(t.angle);
      const dx = x - prop.at.x;
      const dy = y - prop.at.y;
      const lx = dx * Math.cos(r) - dy * Math.sin(r);
      const ly = dx * Math.sin(r) + dy * Math.cos(r);
      if (Math.abs(lx) < 150 * s && ly < 20 && ly > -800 * s) return true;
      const ex = (x - p.x) / (p.radius * 1.4);
      const ey = (y - p.y) / (p.radius * 0.95);
      return y > p.y - 20 && ex * ex + ey * ey < 1;
    };
    // a slow sway from its base, driven here so a smack's wobble can't fight it
    const t0 = g.clock.now;
    // (its sway starts square; the prop's first follow sets it)
    let t: Tentacle;
    const prop: Prop = hitProp(g, {
      key: 'p_bigtentacle',
      x: baseX,
      y: baseY,
      scale,
      under: true,
      hits: h.hits(3),
      sec: h.windup(4),
      contains: inside,
      follow: () => {
        if (prop) {
          t.angle = Math.sin((g.clock.now - t0) * 3.2) * 4;
          krBeat(g, { beat: 'sway', t });
        }
        return { x: baseX, y: baseY };
      },
      // the counter sits on the middle of the tentacle
      badgeDy: -330,
      label: 'FREED!',
      clearSfx: 'sfx_kit_propclear',
      onHit: () => {
        // a squeeze instead of the kit's tilt: it flinches down into itself (stood square until its next sway)
        t.angle = 0;
        krBeat(g, { beat: 'squeezed', t });
      },
      onClear: () => {
        release();
        // it lets go and sinks back down behind the table
        krBeat(g, { beat: 'freed', t });
      },
      onFail: () => {
        release();
        // it yanks hard: the tentacle snaps down and the coil tightens before it lets go
        krBeat(g, { beat: 'yanked', t });
        if (f.alive && g.inWave() && !p.dead) {
          krBeat(g, { beat: 'dragged' });
          g.combat.hitPizza(p, h.slices(2), 'DRAGGED UNDER!', '#d9a0ff');
        }
      },
    });
    t = { p, prop: prop.p, left, scale, angle: 0, sy: () => 0 };
    // the art leans right (mirrored on the left so the tip always curls over the pizza); it rises out from behind the
    // pizza
    krBeat(g, { beat: 'tentacle', t });
    props.push({ prop, p, t });
  };

  const ink = (f: Foot, g: G) => {
    const h = heat(g);
    const p = rnd(g.alivePizzas().filter((q) => !q.perkFrozen)) ?? rnd(g.alivePizzas());
    if (!p) return;
    busy = true;
    const tx = p.x;
    const ty = p.surfaceY - 10;
    const ret = mark(g, 'p_reticle', tx, ty, h.windup(1.3) + 0.2, 0.75);
    // squirted from under its toes (from its middle it was lost against its own purple)
    const from = { x: f.x, y: Math.max(300, f.y - 20) };
    const i: Ink = { p, from, tx, ty, k: { t: 0 }, ret: ret.m };
    krBeat(g, { beat: 'squirt', f, i });
    // (where the blob is: state the smack reads; the picture follows it)
    const bat = { x: from.x, y: from.y };
    let blocked = false;
    let landed = false;
    const end = () => {
      busy = false;
      next = h.cooldown(f.phase >= 3 ? 4 : 6);
      krBeat(g, { beat: 'inkEnd', i });
    };
    const pos = (t: number) => ({ x: from.x + (tx - from.x) * t, y: from.y + (ty - from.y) * t - Math.sin(t * Math.PI) * 160 });
    // a slow arc down to the pizza; smack the blob on the way to block it
    const k = i.k;
    const flight = g.clock.tween({
      targets: k,
      t: 1,
      duration: h.windup(1.3) * 1000,
      ease: 'Sine.In',
      onUpdate: () => {
        const at = pos(k.t);
        bat.x = at.x;
        bat.y = at.y;
        krBeat(g, { beat: 'inkAt', i });
      },
      onComplete: () => {
        if (blocked) return;
        landed = true;
        krBeat(g, { beat: 'inkGone', i });
        end();
        if (!f.alive || !g.inWave() || p.dead) return;
        const sec = h.stun(6);
        krBeat(g, { beat: 'inked', i });
        sour(g, p);
        g.freezePerk(p, sec);
        // the ink splashes onto the pizza and fades as the freeze wears off
        krBeat(g, { beat: 'inkSplat', i, sec });
      },
    });
    g.addClickable({
      get x() {
        return bat.x;
      },
      get y() {
        return bat.y;
      },
      r: 90,
      priority: 2,
      alive: () => !blocked && !landed,
      hit: () => {
        blocked = true;
        flight.stop();
        krBeat(g, { beat: 'inkBlocked', i });
        end();
      },
    });
  };

  return {
    names: ['SPLASH', 'TENTACLE GRAB', 'INK CLOUD'],
    info: [
      'Hurls water at the pizza below it · smack the splash before it lands',
      'A tentacle grabs a pizza to drag it under · smack the tentacle anywhere to free it',
      'Squirts ink onto a pizza, freezing its perk · smack the ink blob before it lands',
    ],
    cards: [
      {
        what: 'It hurls water at the pizza below it',
        hit: 'Smack each splash before it lands',
        miss: 'That pizza loses a slice and some freshness',
        show: [
          { key: 'p_snowball', label: 'Splash', hits: 1, tint: 0x5ab8ff },
          // (its crew, BOSS_CREW: the gulls follow it in off the pier)
          { key: '@foot:gull', label: 'Seagull Feet', crew: true },
        ],
      },
      {
        what: 'A huge tentacle grabs a pizza to drag it under',
        hit: 'Smack the tentacle anywhere to free the pizza',
        miss: 'It drags the pizza under: it loses 2 slices or more',
        show: [{ key: 'p_bigtentacle', label: 'Tentacle', hits: (h) => h.hits(3) }],
      },
      {
        what: 'Tentacle grabs and ink squirts take turns',
        hit: 'Smack the ink blob in the air, and free grabbed pizzas',
        miss: 'Ink freezes that pizza’s perk for a while',
        show: [
          { key: 'p_inkblob', label: 'Ink blob', hits: 1 },
          { key: 'p_bigtentacle', label: 'Tentacle', hits: (h) => h.hits(3) },
        ],
      },
    ],
    onPhase: () => {
      if (!busy) next = 2.5;
    },
    update: (f, dt, g) => {
      if (busy || !g.inWave()) return;
      next -= dt;
      if (next > 0) return;
      const h = heat(g);
      if (f.phase === 1) {
        next = h.cooldown(3.8);
        const p = laneOf(g, f);
        if (p) drop(g, f, p, 'p_snowball', 1.6, 'SPLASH!', { scale: 0.7, tint: 0x5ab8ff, color: '#7fd0ff', landSfx: 'sfx_kraken_splash' }, () => sour(g, p));
        return;
      }
      next = 1;
      // phase 3 on: grabs and ink take turns, never both at once
      if (f.phase >= 3 && turn++ % 2 === 1) ink(f, g);
      else grab(f, g);
    },
    onDeath: (_f, g) => {
      for (const { prop, p, t } of props) {
        prop.destroy();
        krBeat(g, { beat: 'tentacleGone', t });
        p.flags.grabbed = false;
        g.lanes.lockLane(p, false);
      }
      props.length = 0;
    },
  };
};

export const ACT2A: Record<string, () => Brain<G>> = { doughboy, nonna, pigeonking, gargoyle, jellyfish, kraken };
