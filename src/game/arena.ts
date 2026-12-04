// The slice of the game scene that the acts, the wave events and the fights' choreography (src/game/view/bosses/)
// are allowed to use.

import type Phaser from 'phaser';
import type { Foot } from './Foot';
import type { Fx } from './Fx';
import type { Pizza } from './Pizza';
import type { HeatId } from '../data/difficulty';
import type { Clickable } from '../core/clickables';
import type { Game } from '../core/game';
import type { BackdropView } from './BackdropView';

export interface Arena {
  sc: Phaser.Scene;
  /** The game's core (src/core/game.ts): the run, the field and the wave, and their rules. The acts use it in place of
   *  the scene's private state (the fights are the core's own). */
  readonly core: Game<Foot, Pizza>;
  fx: Fx;
  /** The backdrop (the finale's layers slot in between its images and its light glows; a nemesis's arena swaps it). */
  readonly backdrop: BackdropView;
  /** The scene's colour grade follows a backdrop's light (hex), over ms. */
  tintGrade(hex: string, ms: number): void;
  /** The one-time "PEEL SLAM READY!" toast has nothing left to say (a screen's flag: Surtr's sword caption sets it). */
  slamHinted: boolean;
  /** Layer above the feet for projectiles, splats and markers. */
  fxLayer: Phaser.GameObjects.Container;
  /** Layer behind the pizzas (pistons, tentacles rising from the table). */
  underLayer: Phaser.GameObjects.Container;
  /** Layer over the feet but under the scene light and the fx layer: a boss's colossal prop that the other feet
   *  pass behind (Kronos's Titan head). */
  overFeetLayer: Phaser.GameObjects.Container;
  now(): number;
  allFeet(): Foot[];
  allPizzas(): Pizza[];
  alivePizzas(): Pizza[];
  peelPoint(): { x: number; y: number };
  /** A boss's summons. When a boss's body covers every lane on the table, summons share a covered lane rather than
   * wait (fights that ward or pin until their summons are cleared need them on the table); `offBoss` ones never do
   * and wait off screen until a lane frees. A `free` one takes no lane at all: the fight moves it by hand (puppet) and
   * places it itself (the Head Waiter's delivery waiters walk in from the side). */
  spawn(id: string, target?: Pizza | null, x?: number, o?: { offBoss?: boolean; free?: boolean }): Foot | null;
  /** A non-stomp ability hits a pizza: never blocked by shields, traps or thick crust. */
  /** A pizza loses slices to a move (not a stomp). `shield`: a stomp shield takes it first (a life), as a stomp. */
  hitPizza(p: Pizza, slices: number, label: string, color?: string, o?: { shield?: boolean }): void;
  /** Lock the peel (no smacks) for a moment. */
  stunPeel(sec: number, label: string): void;
  addClickable(c: Clickable): void;
  banner(big: string, small: string, kind?: 'boss' | 'loc' | 'clear' | 'phase', desc?: string): void;
  quip(x: number, y: number, msg: string, color?: string, size?: number): void;
  sfx(key: string, opts?: { volume?: number; rate?: number; throttle?: number }): void;
  shake(ms: number, intensity: number): void;
  flash(ms: number, r: number, g: number, b: number): void;
  rumble(strength: number, ms: number): void;
  /** True while a wave is being fought (false in the shop, after the last kill, or once the run is over). */
  inWave(): boolean;
  /** True for one frame after a Peel Slam lands. */
  slammedAt(): number;
  /** Heat: how many phases main bosses get (mini-bosses one fewer). */
  bossPhases(): number;
  /** Damage a boss directly (batted-back slippers, cracks). */
  damageFoot(f: Foot, amount: number, label?: string): void;
  /** The run's heat. */
  heat(): HeatId;
  isRetreating(): boolean;
  /** A hero's wall stands over the pizzas (King Leonidas's Hold the Line): feet can't get through to them. */
  heroWallUp(): boolean;
  /** Switch a pizza's perk off for `sec` (adds to a freeze already running). */
  freezePerk(p: Pizza, sec: number): void;
}
