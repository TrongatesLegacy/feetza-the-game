// A fight's move as a script on the game clock (docs/core-split-plan.md, "The bosses: the hardest part"): the boss's
// motion, its waits and its outcomes, one after another, so a move reads in order and no step of it can run on
// Phaser's time.
//
//   move(g, f).to({ y: p.surfaceY + 4 }, 220, 'Quad.In').if(() => f.alive).do(land).go();
//   move(g, f).hop({ x: p.x, y: 300 }, 200).wait(160).hit(p, 1, 'CRUSHED!').do(next).go();
//
// Each step starts as the one before it ends (a tween added as the last one completes starts on the clock's next
// tick, as a chain of onComplete callbacks always did), so a fight moved onto the script keeps every step where it
// was. A step's `delay` is the clock tween's own (a wait folded into the tween, as `delay:` was), not a step of its
// own. `.if()` ends the script there when its test fails; `.stop()` ends it from outside (the fight's over).
// The beats the view plays (a landing's squash, an impact word) are told from `.do()` steps.

import type { ClockTween, Ease } from '../clock';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import type { FightGame } from './beats';

type Step = (next: () => void) => ClockTween | null;

export class Move {
  private readonly g: FightGame;
  /** What `.to()` and `.hop()` move (the boss, a prop's state). */
  private readonly target: object;
  private readonly steps: Step[] = [];
  private i = 0;
  private live: ClockTween | null = null;
  private stopped = false;
  private started = false;

  // (no parameter properties: Node runs the core with its types stripped)
  constructor(g: FightGame, target: object) {
    this.g = g;
    this.target = target;
  }

  /** Tween the target's numbers (`{ y: 400 }`) over `ms` of game time; `props` may be a function, worked out as the
   *  step starts (where something is by then). */
  to(props: Record<string, number> | (() => Record<string, number>), ms: number, ease: string | Ease = 'Linear', o: { delay?: number } = {}): this {
    this.steps.push((next) => this.g.clock.tween({ targets: this.target, ...(typeof props === 'function' ? props() : props), duration: ms, ease, delay: o.delay, onComplete: next }));
    return this;
  }

  /** Move the target to (x, y) over `ms`. */
  hop(to: { x: number; y: number }, ms: number, ease: string | Ease = 'Quad.Out', o: { delay?: number } = {}): this {
    return this.to({ x: to.x, y: to.y }, ms, ease, o);
  }

  /** Wait `ms` of game time. */
  wait(ms: number): this {
    this.steps.push((next) => this.g.clock.after(ms, next));
    return this;
  }

  /** Run `fn` (an outcome, a beat for the view), then go on at once. */
  do(fn: () => void): this {
    this.steps.push((next) => {
      fn();
      next();
      return null;
    });
    return this;
  }

  /** Go on only if `test` passes; otherwise the script ends here. */
  if(test: () => boolean): this {
    this.steps.push((next) => {
      if (test()) next();
      else this.stopped = true;
      return null;
    });
    return this;
  }

  /** The pizza loses `slices` to the move (unless it's gone already). */
  hit(p: PizzaState, slices: number, label: string, color?: string): this {
    return this.do(() => {
      if (!p.dead) this.g.combat.hitPizza(p, slices, label, color);
    });
  }

  /** Start it (once). */
  go(): this {
    if (this.started) return this;
    this.started = true;
    this.run();
    return this;
  }

  /** End it where it is: the step under way stops, and nothing after it runs. */
  stop(): void {
    this.stopped = true;
    this.live?.stop();
    this.live = null;
  }

  /** It's still going. */
  running(): boolean {
    return this.started && !this.stopped && this.i < this.steps.length;
  }

  private run(): void {
    this.live = null;
    if (this.stopped || this.i >= this.steps.length) return;
    const step = this.steps[this.i++];
    // (a step that goes straight on has already started the next one: only a timed step is the one under way)
    const tw = step(() => this.run());
    if (tw) this.live = tw;
  }
}

/** A move script for a boss (or anything a fight moves: a prop's state). */
export function move(g: FightGame, f: FootState | object): Move {
  return new Move(g, f);
}
