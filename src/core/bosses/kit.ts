// The fights' shared kit in the core (docs/core-split-plan.md, stage 6): the heat's scaling, lane picks, the
// hit-counter props, markers, wind-ups, shields, twins and lane takeovers, as plain state and rules on the game clock.
// What they look like is src/game/view/bosses/kit.ts, told through the kit's beats (`KitBeat`, fight 'kit').
//
// The fights not moved yet keep src/game/bosses/kit.ts (the same helpers with their pictures inline) until their part
// of stage 6 moves them here.

import type { Clickable } from '../clickables';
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
  | { beat: 'markGone'; m: Mark }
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
  | { beat: 'lane'; p: P };

const kit = (g: FightGame, e: KitBeat) => g.look.boss('kit', e);

/** A marker that sits on the screen for `sec` (taken away early with `gone`). */
export function mark(g: FightGame, key: string, x: number, y: number, sec: number, scale = 1): { gone(): void } {
  const m: Mark = { key, x, y, sec, scale, gone: false };
  kit(g, { beat: 'mark', m });
  return {
    gone: () => {
      if (m.gone) return;
      m.gone = true;
      kit(g, { beat: 'markGone', m });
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
