// The fights' shared kit in the core (docs/core-split-plan.md, stage 6): the heat's scaling, lane picks, the
// hit-counter props, markers, wind-ups, shields, twins and lane takeovers, as plain state and rules on the game clock.
// What they look like is src/game/view/bosses/kit.ts, told through the kit's beats (`KitBeat`, fight 'kit').
//
// The fights not moved yet keep src/game/bosses/kit.ts (the same helpers with their pictures inline) until their part
// of stage 6 moves them here.

import type { Clickable } from '../clickables';
import type { ClockTween } from '../clock';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import { rng } from '../rng';
import type { FightGame } from './beats';
import { type HeatScale, heatScale } from './brain';

/** The heat's scaling table for the run being played (a fight's own numbers win where it has them). */
export function heat(g: FightGame): HeatScale {
  return heatScale(g.run.heat);
}

/** One of `a`, on the gameplay stream (undefined for none). */
export const rnd = <T>(a: T[]): T | undefined => a[Math.floor(rng.play() * a.length)];

/** The pizza in the boss's lane: the alive pizza nearest to it (drops stay in the boss's own lane). */
export function laneOf(g: FightGame, f: FootState): PizzaState | null {
  const ps = g.alivePizzas();
  if (!ps.length) return null;
  return ps.reduce((best, p) => (Math.abs(p.x - f.x) < Math.abs(best.x - f.x) ? p : best));
}

// ——— The kit's beats ———

/** A marker on the screen for `sec` (a reticle). */
export interface Mark {
  key: string;
  x: number;
  y: number;
  sec: number;
  scale: number;
  /** Taken away early (it goes on its own after `sec`). */
  gone: boolean;
}

/** A hit-counter prop's state: where it is, its hits, and the numbers its picture is drawn with. */
export interface PropState {
  /** Its texture (a fight may change it as it's hit: the bear trap's build stages). */
  key: string;
  /** Where it is: the smack's target. */
  at: { x: number; y: number };
  hits: number;
  left: number;
  live: boolean;
  scale: number;
  tint?: number;
  /** Under the pizzas instead of over the feet. */
  under: boolean;
  /** Its hit count's badge, this far above (or below) its centre. */
  badgeDy: number;
  /** Themed sounds for a hit and for the clearing hit (the kit's own by default). */
  hitSfx?: string;
  clearSfx?: string;
}

export type KitBeat<F = FootState, P = PizzaState> =
  | { beat: 'mark'; m: Mark }
  /** Taken away early (`fade`: it fades out). */
  | { beat: 'markGone'; m: Mark; fade: boolean }
  | { beat: 'prop'; p: PropState }
  /** It follows its state (a clock tick). */
  | { beat: 'propAt'; p: PropState }
  | { beat: 'propKey'; p: PropState }
  | { beat: 'propHit'; p: PropState }
  /** Gone: cleared (`label`: its quip), failed or taken away (faded), or dropped at once (`fade` false). */
  | { beat: 'propEnd'; p: PropState; fade: boolean; label?: string }
  /** A wind-up over a pizza: `label` shouted, the boss squashing for `sec`; and its end (landed or not). */
  | { beat: 'windup'; f: F; label: string; sec: number }
  | { beat: 'windupEnd'; f: F }
  | { beat: 'interrupted'; f: F }
  | { beat: 'shield'; f: F; on: boolean }
  /** A twin joined from above (it wears the boss's phase). */
  | { beat: 'twin'; f: F; t: F }
  /** A boss claimed a pizza's lanes. */
  | { beat: 'lane'; p: P }
  /** Every regular foot stands back. */
  | { beat: 'retreat' }
  /** Something falls on a marked pizza: broadcast (`warn` s), falling (`fall` s), where it is, then smashed, landed or
   *  gone (`fade`: it fades out). */
  | { beat: 'drop'; d: Drop }
  | { beat: 'dropFall'; d: Drop }
  | { beat: 'dropAt'; d: Drop }
  | { beat: 'dropDone'; d: Drop }
  | { beat: 'dropSmashed'; d: Drop }
  | { beat: 'dropLanded'; d: Drop }
  | { beat: 'dropGone'; d: Drop; fade: boolean }
  /** A projectile thrown at the peel: thrown, where it is (a clock tick), gone (landed or not), batted away. */
  | { beat: 'thrown'; t: Thrown }
  | { beat: 'thrownAt'; t: Thrown }
  | { beat: 'thrownGone'; t: Thrown }
  | { beat: 'thrownBatted'; t: Thrown }
  /** A splat on the screen: splatted, smacked (`left` hits to go), and gone by itself (`fade`). */
  | { beat: 'splat'; s: ScreenSplat }
  | { beat: 'splatHit'; s: ScreenSplat }
  | { beat: 'splatGone'; s: ScreenSplat };

/** A projectile thrown at the peel (throwAtPeel): its look, and where it is. */
export interface Thrown {
  key: string;
  at: { x: number; y: number };
  scale: number;
  tint?: number;
  /** Its spin (radians a step, scaled by 0.016). */
  spin: number;
  done: boolean;
}

/** A splat on the screen (screenSplat): where, and the hits it still takes. */
export interface ScreenSplat {
  key: string;
  x: number;
  y: number;
  left: number;
  label: string;
}

/** A drop (dropOn): where it falls from and to, how long, and how it looks. */
export interface Drop {
  key: string;
  x: number;
  ty: number;
  top: number;
  warn: number;
  fall: number;
  look: DropLook;
  /** Where it is (the smack's target). */
  at: { x: number; y: number };
  done: boolean;
}

export interface DropLook {
  scale?: number;
  tint?: number;
  color?: string;
  fallSfx?: string;
  landSfx?: string;
}

const kit = (g: FightGame, e: KitBeat) => g.look.boss('kit', e);

/** A marker on the screen, taken away early with `gone` (faded out with `gone(true)`). */
export interface MarkHandle {
  readonly m: Mark;
  gone(fade?: boolean): void;
}

/** A marker that sits on the screen for `sec` (taken away early with `gone`). */
export function mark(g: FightGame, key: string, x: number, y: number, sec: number, scale = 1): MarkHandle {
  const m: Mark = { key, x, y, sec, scale, gone: false };
  kit(g, { beat: 'mark', m });
  return {
    m,
    gone: (fade = false) => {
      if (m.gone) return;
      m.gone = true;
      kit(g, { beat: 'markGone', m, fade });
    },
  };
}

// ——— Hit-counter props ———

export interface Prop {
  readonly p: PropState;
  /** Where it is: the smack's target (state). Move this: the picture is drawn here every tick. */
  at: { x: number; y: number };
  /** Hits still needed. */
  left(): number;
  alive(): boolean;
  /** A new texture for it (its look changes as it's hit). */
  setKey(key: string): void;
  /** Remove it as cleared (no onFail). */
  clear(): void;
  /** Remove it quietly (the fight ended). */
  destroy(): void;
}

export interface PropOpts {
  key: string;
  x: number;
  y: number;
  scale?: number;
  tint?: number;
  /** Hits to clear it. */
  hits: number;
  /** Hit radius (px), or a custom shape. */
  r?: number;
  contains?: (x: number, y: number) => boolean;
  /** Seconds before it fails on its own (calls onFail). Omit for no time limit. */
  sec?: number;
  /** Where it should be each tick (it follows a moving thing). Return null to stop following. */
  follow?: () => { x: number; y: number } | null;
  /** Under the pizzas instead of over the feet. */
  under?: boolean;
  onHit?: (left: number) => void;
  onClear?: () => void;
  onFail?: () => void;
  /** Quip when it's cleared. */
  label?: string;
  /** Badge offset from the prop's centre. */
  badgeDy?: number;
  /** Themed sounds for a hit and for the clearing hit (default: the kit's prop hit and clear). */
  hitSfx?: string;
  clearSfx?: string;
}

/** A whackable thing with a visible count of hits left. It fails into `onFail` if `sec` runs out first. */
export function hitProp(g: FightGame, o: PropOpts): Prop {
  const p: PropState = { key: o.key, at: { x: o.x, y: o.y }, hits: o.hits, left: o.hits, live: true, scale: o.scale ?? 1, tint: o.tint, under: !!o.under, badgeDy: o.badgeDy ?? -80, hitSfx: o.hitSfx, clearSfx: o.clearSfx };
  const at = p.at;
  kit(g, { beat: 'prop', p });
  const ticker = g.clock.timer({
    delay: 16,
    loop: true,
    callback: () => {
      if (!p.live) return;
      const to = o.follow?.();
      if (to) {
        at.x = to.x;
        at.y = to.y;
      }
      kit(g, { beat: 'propAt', p });
    },
  });
  const end = (fade: boolean, label?: string) => {
    p.live = false;
    ticker.remove();
    kit(g, { beat: 'propEnd', p, fade, label });
  };
  const timer =
    o.sec !== undefined
      ? g.clock.after(o.sec * 1000, () => {
          if (!p.live) return;
          end(true);
          o.onFail?.();
        })
      : null;
  const c: Clickable = {
    get x() {
      return at.x;
    },
    get y() {
      return at.y;
    },
    label: o.key.replace(/^p_(nz_)?/, ''),
    r: o.r ?? 90,
    priority: 2,
    contains: o.contains,
    alive: () => p.live,
    hit: () => {
      if (!p.live) return;
      p.left--;
      kit(g, { beat: 'propHit', p });
      o.onHit?.(p.left);
      if (p.left <= 0) {
        timer?.remove();
        end(true, o.label);
        o.onClear?.();
      }
    },
  };
  g.addClickable(c);
  return {
    p,
    at,
    left: () => p.left,
    alive: () => p.live,
    setKey: (key) => {
      p.key = key;
      kit(g, { beat: 'propKey', p });
    },
    clear: () => {
      if (!p.live) return;
      timer?.remove();
      end(true);
    },
    destroy: () => {
      if (!p.live) return;
      timer?.remove();
      end(false);
    },
  };
}

/** Something falls onto a marked pizza in the boss's lane. It's broadcast first: a reticle on the pizza,
 * a glowing column down the lane, and the object appearing at the top and wobbling for a moment.
 * Then it falls slowly at a steady speed. Smack it any time before it lands; if it lands, the pizza loses a slice. */
export function dropOn(g: FightGame, f: FootState, p: PizzaState, key: string, sec: number, label: string, look: DropLook = {}): void {
  const tx = p.x;
  const ty = p.surfaceY - 30;
  const warn = 0.9;
  const fall = sec + 1.1;
  const top = 90;
  mark(g, 'p_reticle', tx, ty, warn + fall, 0.75);
  // (where it is: state the smack reads, falling on the clock; the picture follows it)
  const d: Drop = { key, x: tx, ty, top, warn, fall, look, at: { x: tx, y: top }, done: false };
  kit(g, { beat: 'drop', d });
  let fallTw: ClockTween | null = null;
  const finish = () => {
    d.done = true;
    kit(g, { beat: 'dropDone', d });
  };
  g.clock.after(warn * 1000, () => {
    if (d.done) return;
    if (!f.alive || !g.inWave()) {
      finish();
      kit(g, { beat: 'dropGone', d, fade: false });
      return;
    }
    kit(g, { beat: 'dropFall', d });
    fallTw = g.clock.tween({
      targets: d.at,
      y: ty,
      duration: fall * 1000,
      ease: 'Linear',
      // the boss went down (or the wave ended) mid-fall: it goes too, instead of hanging over the pizza
      onUpdate: (tw) => {
        if (!d.done) kit(g, { beat: 'dropAt', d });
        if (d.done || (f.alive && g.inWave())) return;
        finish();
        tw.stop();
        kit(g, { beat: 'dropGone', d, fade: true });
      },
      onComplete: () => {
        if (d.done) return;
        finish();
        kit(g, { beat: 'dropGone', d, fade: false });
        if (!f.alive || p.dead) return;
        kit(g, { beat: 'dropLanded', d });
        g.combat.hitPizza(p, 1, label, look.color ?? '#ff8a6a');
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
    // a forgiving box around the falling object: taller than wide, since it's moving down
    contains: (x, y) => Math.abs(x - d.at.x) < 110 && Math.abs(y - d.at.y) < 140,
    alive: () => !d.done,
    hit: () => {
      if (d.done) return;
      finish();
      // (its fall stops where it was smacked)
      fallTw?.stop();
      kit(g, { beat: 'dropSmashed', d });
    },
  });
  // the wave ending (or the boss going down) clears it
  g.clock.after((warn + fall) * 1000 + 50, () => {
    if (!d.done) finish();
  });
}

// ——— Projectiles and splats ———

/** A slow projectile thrown at the peel. Smack it to bat it away; let it land and it hits the peel. */
export function throwAtPeel(g: FightGame, key: string, from: { x: number; y: number }, sec: number, onLand: () => void, onSmack: () => void, spin = 6, look: { scale?: number; tint?: number } = {}): void {
  const to = { ...g.peel.pos };
  // (where it is: state the smack reads; the picture follows it)
  const at = { x: from.x, y: from.y };
  const t: Thrown = { key, at, scale: look.scale ?? 1, tint: look.tint, spin, done: false };
  kit(g, { beat: 'thrown', t });
  const st = { t: 0 };
  g.clock.tween({
    targets: st,
    t: 1,
    duration: sec * 1000,
    ease: 'Sine.In',
    onUpdate: () => {
      const k = st.t;
      at.x = from.x + (to.x - from.x) * k;
      at.y = from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * 160;
      kit(g, { beat: 'thrownAt', t });
    },
    onComplete: () => {
      if (t.done) return;
      t.done = true;
      kit(g, { beat: 'thrownGone', t });
      const p = g.peel.pos;
      if (g.inWave() && Math.hypot(p.x - to.x, p.y - to.y) < 220) onLand();
    },
  });
  g.addClickable({
    get x() {
      return at.x;
    },
    get y() {
      return at.y;
    },
    r: 70,
    priority: 2,
    alive: () => !t.done,
    hit: () => {
      if (t.done) return;
      t.done = true;
      kit(g, { beat: 'thrownBatted', t });
      onSmack();
    },
  });
}

/** A splat on the screen that hides what's behind it until smacked `hits` times. */
export function screenSplat(g: FightGame, key: string, x: number, y: number, hits: number, label: string): void {
  const s: ScreenSplat = { key, x, y, left: hits, label };
  kit(g, { beat: 'splat', s });
  g.addClickable({
    x,
    y,
    r: 230,
    priority: 1,
    alive: () => s.left > 0,
    hit: () => {
      s.left--;
      kit(g, { beat: 'splatHit', s });
    },
  });
  g.clock.after(9000, () => {
    if (s.left > 0) {
      s.left = 0;
      kit(g, { beat: 'splatGone', s });
    }
  });
}

// ——— Retreat ———

/** Every regular foot backs off to the top and waits; no new feet arrive. Returns the function that ends it. */
export function retreat(g: FightGame): () => void {
  g.lanes.retreat(true);
  kit(g, { beat: 'retreat' });
  let done = false;
  return () => {
    if (done) return;
    done = true;
    g.lanes.retreat(false);
  };
}

/** The boss's current move and its answer, under the boss bar (the main boss's or the mini-boss's). */
export function bossMove(g: FightGame, f: FootState, name: string, info: string): void {
  if (f !== g.bossFoot && f !== g.miniFoot) return;
  g.look.bossMove(name, info);
}

// ——— Wind-ups ———

/** A wind-up over a pizza: smack the boss `need` times before it lands to cancel. */
export function windup(g: FightGame, f: FootState, sec: number, label: string, need: number, land: () => void): void {
  f.brain.windup = need;
  f.brain.windupCancelled = false;
  kit(g, { beat: 'windup', f, label, sec });
  g.clock.after(sec * 1000, () => {
    kit(g, { beat: 'windupEnd', f });
    const cancelled = !!f.brain.windupCancelled;
    f.brain.windup = 0;
    if (!f.alive || cancelled) return;
    land();
  });
}

/** Called from onSmacked: counts a hit against an active wind-up. Returns true if it just got cancelled. */
export function hitWindup(g: FightGame, f: FootState, stun = 1.5): boolean {
  const left = Number(f.brain.windup ?? 0);
  if (left <= 0) return false;
  f.brain.windup = left - 1;
  if (left - 1 <= 0) {
    f.brain.windupCancelled = true;
    kit(g, { beat: 'interrupted', f });
    f.stun(stun);
    return true;
  }
  return false;
}

// ——— Shields ———

/** A visible force field: the boss takes no damage while it's up (smacks show BLOCKED). */
export function shield(g: FightGame, f: FootState, on: boolean): void {
  f.shielded = on;
  // survive the phase-change beat, which restores the shield state from before it
  f.brain.wasShielded = on;
  kit(g, { beat: 'shield', f, on });
}

// ——— Twins ———

/** A second copy of the boss that shares its health bar (every hit lands on `f`). It joins from above
 * another pizza. The brain moves both; kill it in onDeath with `twin.die()`. */
export function twin(g: FightGame, f: FootState): FootState | null {
  const others = g.alivePizzas().filter((p) => p !== f.target);
  const p = rnd(others) ?? f.target;
  const t = g.waves.spawn(f.type.id, p ?? null, p?.x);
  if (!t) return null;
  t.link = f;
  t.brain.twin = true;
  t.maxHp = f.maxHp;
  t.hp = f.hp;
  t.phase = f.phase;
  t.speedMul = f.speedMul;
  t.y = -300;
  kit(g, { beat: 'twin', f, t });
  return t;
}

// ——— Lane takeover ———

export interface Takeover {
  p: PizzaState;
  /** Give the lane back: the boss carries on as normal and feet may use the lane again. */
  release(): void;
}

/** The boss claims a pizza's lanes and holds still over them, just above its usual hover height: regular
 * feet move out and none come in until `release()`. The boss doesn't dive while it holds the lane. */
export function takeLane(g: FightGame, f: FootState, p?: PizzaState | null): Takeover | null {
  const pick = p && !p.dead ? p : rnd(g.alivePizzas());
  if (!pick) return null;
  f.target = pick;
  f.pinned = true;
  g.lanes.lockLane(pick, true);
  kit(g, { beat: 'lane', p: pick });
  let done = false;
  return {
    p: pick,
    release: () => {
      if (done) return;
      done = true;
      g.lanes.lockLane(pick, false);
      f.pinned = false;
    },
  };
}
