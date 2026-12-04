// Bat Feet and Spider Socks (src/content/feet/heroes.ts): what they do, beyond their traits. Their looks are
// src/game/heroFeetView.ts, told through HeroFeetLook.
//
// - Bat Feet hang high with their wings folded, then swoop in bursts (the 'burst' and 'zigzag' traits). A smack
//   at the bottom of a swoop (when it hangs for a moment) does double damage; mid-swoop it does half.
// - Spider Socks drop in on a silk thread that runs up to the top of the screen. Smacking the thread cuts it:
//   the sock tumbles, stunned and hurt. When one lands, it webs the pizza: its perk stops for a few seconds.

import type { FootState } from './foot';
import type { Game } from './game';
import type { PizzaState } from './pizza';

/** How long a Spider Sock's web stops a pizza's perk (the spec's "−50% for 5 s", as half the time fully off). */
export const WEB_SEC = 2.5;

/** What the view is told (src/game/heroFeetView.ts). */
export interface HeroFeetLook {
  /** A Bat Foot's tell: its wings snap open just before a swoop. */
  batTell(f: FootState): void;
  /** A Spider Sock's silk, from `off` px beside its ankle up past the top of the screen (every step it hangs on it). */
  thread(f: FootState, off: number): void;
  /** Its silk was cut. */
  snipped(f: FootState): void;
  /** A Spider Sock's stomp webbed the pizza (its perk stopped for WEB_SEC). */
  webbed(p: PizzaState): void;
}

/** Damage multiplier for a hero foot (1 for everything else). */
export function heroFootDmg(f: FootState, smack: boolean): number {
  if (f.type.id !== 'batfeet' || !smack || f.state !== 'descend') return 1;
  return f.brain.batLow ? 2 : 0.5;
}

/** A hero foot's own per-step moment. */
export function heroFootTick<F extends FootState, P extends PizzaState>(g: Game<F, P>, f: F): void {
  if (f.type.id === 'batfeet') batTick(g, f);
  else if (f.type.id === 'spidersocks') spiderTick(g, f);
}

/** A hero foot's stomp landed. */
export function heroFootStomp<F extends FootState, P extends PizzaState>(g: Game<F, P>, f: F, p: P): void {
  if (f.type.id !== 'spidersocks' || p.dead) return;
  g.freezePerk(p, WEB_SEC);
  g.look.heroFeet.webbed(p);
}

function batTick<F extends FootState, P extends PizzaState>(g: Game<F, P>, f: F): void {
  // it hangs higher than other feet before it swoops
  if (f.hoverY === null && !f.isBossLike) f.hoverY = 210;
  // the bottom of a swoop: the burst has spent itself and it hangs for a beat
  f.brain.batLow = f.state === 'descend' && f.vy < 140 ? 1 : 0;
  // the tell: its wings snap open (a flash) just before each swoop
  if (f.state === 'hover' && f.stateT > f.hoverTime - 0.35 && !f.brain.batTold) {
    f.brain.batTold = 1;
    g.look.heroFeet.batTell(f);
  }
  if (f.state !== 'hover') f.brain.batTold = 0;
}

function spiderTick<F extends FootState, P extends PizzaState>(g: Game<F, P>, f: F): void {
  if (f.brain.cut) return;
  const off = f.shape.legWidth * f.scale * 0.45 + 26;
  if (!f.brain.silk) {
    f.brain.silk = 1;
    g.addClickable({
      get x() {
        return f.x + off;
      },
      get y() {
        return Math.max(40, f.y - f.shape.footHeight * f.scale - 200);
      },
      r: 40,
      contains: (x, y) => !f.brain.cut && f.alive && Math.abs(x - (f.x + off)) < 34 && y > 0 && y < f.y - f.shape.footHeight * f.scale * 0.6,
      alive: () => f.alive && !f.brain.cut && f.y > 40,
      hit: () => cut(g, f),
    });
  }
  g.look.heroFeet.thread(f, off);
}

function cut<F extends FootState, P extends PizzaState>(g: Game<F, P>, f: F): void {
  if (f.brain.cut || !f.alive) return;
  f.brain.cut = 1;
  g.look.heroFeet.snipped(f);
  g.combat.damageFoot(f, f.maxHp * 0.4, 'SNIP!');
  if (f.alive) {
    f.stun(1.2);
    f.knock(300);
  }
}
