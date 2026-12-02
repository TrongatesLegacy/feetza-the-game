// A waiter's silver tray flung at a pizza: Waiter Walt's when it's knocked off him (src/game/acts/trattoria.ts), the
// Head Waiter's toss (src/core/bosses/act1a.ts). The tray is the shield piece itself (its picture as dented as it was:
// GuardSnap). It hangs at his side a moment (the tell: a red reticle and its shadow on the pizza), then tumbles down to
// it, face over underside. Smack it to bat it back at him (a chunk of damage, a short stun), or it clangs down on the
// pizza for a slice or more.
//
// The rules (docs/core-split-plan.md, stage 6): where it is, which face is up and how wide it's drawn (the smack's
// target and hit shape) step on the game clock; its picture is src/game/view/bosses/trayToss.ts, told through the
// 'tray' beats. It starts where the shield piece was drawn as it left him (guardAway's GuardSnap: a hand-off from the
// picture, as in stage 3).

import { easeOf } from '../clock';
import type { FootState, GuardSnap } from '../foot';
import type { PizzaState } from '../pizza';
import type { FightGame } from './beats';
import { mark } from './kit';

export interface TrayToss {
  /** Seconds it hangs at his side first (the tell), then its flight down to the pizza. */
  tell: number;
  flight: number;
  /** What it does him if it's batted back (damage, seconds stunned), and slices it takes if it lands. */
  bat: number;
  stun: number;
  slices: number;
  /** Its size against the shield piece's (it grows a little as it comes down towards the table's front). */
  grow?: number;
  /** Sounds: thrown, batted, landed. */
  sfx?: { toss?: string; bat?: string; land?: string };
  /** The shout as he throws it (none for a quiet one). */
  shout?: string;
  /** It's over: batted back into him (true) or landed or gone (false). */
  done?(batted: boolean): void;
}

export interface Flying {
  /** In the air (the tell included). */
  live(): boolean;
  /** Take it away now (the fight or the wave ended). */
  cancel(): void;
}

/** A tray in the air: what its picture is drawn from. */
export interface TrayState<F = FootState, P = PizzaState> {
  f: F;
  p: P;
  snap: GuardSnap;
  o: TrayToss;
  /** Where it is, its width's scale and the face showing (the smack's target and hit shape). */
  at: { x: number; y: number; sx: number; face: string };
  /** Seconds since it left him, and its tumble. */
  t: number;
  spin: number;
  /** The tell's progress (0…1), or the flight's. */
  k: number;
  /** The game time since the last tick. */
  dt: number;
  /** Batted back at him. */
  back: boolean;
  over: boolean;
}

export type TrayBeat<F = FootState, P = PizzaState> =
  | { beat: 'toss'; tr: TrayState<F, P> }
  /** A tick of the tell, the flight, or the way back. */
  | { beat: 'tell'; tr: TrayState<F, P> }
  | { beat: 'thrown'; tr: TrayState<F, P> }
  | { beat: 'fly'; tr: TrayState<F, P> }
  | { beat: 'back'; tr: TrayState<F, P> }
  | { beat: 'batted'; tr: TrayState<F, P> }
  /** Back into him, or down on the pizza (a clang the room hears). */
  | { beat: 'struck'; tr: TrayState<F, P> }
  | { beat: 'landed'; tr: TrayState<F, P> }
  /** Over (its shadow goes), then how its picture goes: clattering off, fading, or at once. */
  | { beat: 'over'; tr: TrayState<F, P> }
  | { beat: 'clatter'; tr: TrayState<F, P> }
  | { beat: 'fade'; tr: TrayState<F, P> }
  | { beat: 'gone'; tr: TrayState<F, P> }
  /** A tray with nowhere to go (no pizza, the wave over): it spins up and away whole (no rules: only a look). */
  | { beat: 'spinAway'; snap: GuardSnap; dir: number };

const show = (g: FightGame, e: TrayBeat) => g.look.boss('tray', e);
const backOut = easeOf('Back.Out');

/** A tray with nowhere to go spins away (a look). */
export function spinAway(g: FightGame, snap: GuardSnap, dir: number): void {
  show(g, { beat: 'spinAway', snap, dir });
}

/** Fling the tray in `snap` from foot `f` at pizza `p`. */
export function tossTray(g: FightGame, f: FootState, snap: GuardSnap, p: PizzaState, o: TrayToss): Flying {
  const tr: TrayState = { f, p, snap, o, at: { x: snap.x, y: snap.y, sx: snap.scale, face: snap.key }, t: 0, spin: 0, k: 0, dt: 0, back: false, over: false };
  const at = tr.at;
  const drawnW = () => Math.abs(at.sx * (at.face === snap.key ? snap.kw : snap.bw));
  show(g, { beat: 'toss', tr });
  const reticle = mark(g, 'p_reticle', p.x, p.surfaceY - 30, o.tell + o.flight + 0.3, 0.95);
  // (during the tell it slips straight down off him: see the tell below)
  const sx0 = snap.x - f.x;
  const sy0 = snap.y - f.y;
  let from = { x: snap.x, y: snap.y };
  const grow = o.grow ?? 1.15;
  const finish = (batted: boolean) => {
    if (tr.over) return;
    tr.over = true;
    tick.remove();
    show(g, { beat: 'over', tr });
    reticle.gone();
    o.done?.(batted);
  };
  let last = g.clock.now;
  const tick = g.clock.timer({
    delay: 16,
    loop: true,
    callback: () => {
      // (the game clock's time since the last tick: the tray flies at the world's pace)
      const now = g.clock.now;
      const dt = Math.min(0.05, now - last);
      last = now;
      tr.dt = dt;
      if (tr.over) return;
      if (!g.inWave()) {
        finish(false);
        show(g, { beat: 'fade', tr });
        return;
      }
      tr.t += dt;
      if (tr.back) {
        // it spins back up into him, fast, and clangs off
        tr.spin += dt * 16;
        at.face = Math.cos(tr.spin) >= 0 ? snap.key : snap.back;
        if (!f.alive) {
          // he's gone: it sails on off the top
          at.y -= 900 * dt;
          show(g, { beat: 'back', tr });
          if (at.y < -200) {
            finish(false);
            show(g, { beat: 'gone', tr });
          }
          return;
        }
        at.x += (f.x - at.x) * Math.min(1, dt * 7);
        at.y += (f.cy - at.y) * Math.min(1, dt * 7);
        show(g, { beat: 'back', tr });
        if (Math.hypot(f.x - at.x, f.cy - at.y) < 60) {
          show(g, { beat: 'struck', tr });
          finish(true);
          show(g, { beat: 'clatter', tr });
          g.combat.damageFoot(f, o.bat, 'RETURN TO SENDER!');
          if (o.stun > 0 && f.alive) f.stun(o.stun);
        }
        return;
      }
      if (tr.t < o.tell) {
        // he went down before he could throw it: it clatters away
        if (!f.alive) {
          finish(false);
          show(g, { beat: 'clatter', tr });
          return;
        }
        // the tell: knocked loose, it slips straight down off him a little and teeters there, wobbling harder, before it
        // drops (no swing out to the side first)
        tr.k = tr.t / o.tell;
        const e = backOut(Math.min(1, tr.k * 1.4));
        const slip = f.shape.footHeight * f.scale * 0.12;
        at.x = f.x + sx0;
        at.y = f.y + sy0 + slip * e;
        show(g, { beat: 'tell', tr });
        from = { x: at.x, y: at.y };
        // it's off: the shout goes up from the tray
        if (tr.t + dt >= o.tell) show(g, { beat: 'thrown', tr });
        return;
      }
      // the flight: down the lane to the pizza, tumbling face over underside
      const k = Math.min(1, (tr.t - o.tell) / o.flight);
      tr.k = k;
      tr.spin += dt * 6;
      const c = Math.cos(tr.spin);
      at.sx = snap.scale * (1 + (grow - 1) * k);
      at.face = c >= 0 ? snap.key : snap.back;
      const ty = p.surfaceY - 30;
      at.x = from.x + (p.x - from.x) * k;
      at.y = from.y + (ty - from.y) * k - Math.sin(k * Math.PI) * 60;
      show(g, { beat: 'fly', tr });
      if (k >= 1) {
        show(g, { beat: 'landed', tr });
        finish(false);
        show(g, { beat: 'clatter', tr });
        if (!p.dead) g.combat.hitPizza(p, o.slices, 'TRAYED!');
      }
    },
  });
  g.addClickable({
    get x() {
      return at.x;
    },
    get y() {
      return at.y;
    },
    r: Math.max(80, 110 * snap.scale),
    priority: 2,
    label: 'tray',
    contains: (x, y) => Math.abs(x - at.x) < Math.max(90, drawnW() * 0.6) && Math.abs(y - at.y) < Math.max(70, drawnW() * 0.35),
    alive: () => !tr.over && !tr.back,
    hit: () => {
      if (tr.over || tr.back) return;
      tr.back = true;
      reticle.gone();
      show(g, { beat: 'batted', tr });
    },
  });
  return {
    live: () => !tr.over,
    cancel: () => {
      if (tr.over) return;
      finish(false);
      show(g, { beat: 'fade', tr });
    },
  };
}
