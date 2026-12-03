// What the Legendaries' rules in the core (src/core/legends4.ts…legends10.ts) reach
// the game through: the field (LegendArena) and the kit's help (LegendHost: strengths, who grants a perk, a hit, a
// kill). Plain state only: feet and pizzas as FootState and PizzaState, the game clock; what's drawn is each act's
// Look (its view, src/game/legendView*.ts).

import type { PizzaPerk } from '../data/pizzaNames';
import type { ActionData } from '../effects';
import type { Run } from '../game/Run';
import type { GameClock } from './clock';
import type { FootState } from './foot';
import type { PizzaState } from './pizza';
import type { Act1Legends } from './legends1';
import type { Act2Legends } from './legends2';
import type { Act3Legends } from './legends3';
import type { Act4Legends } from './legends4';
import type { Act5Legends } from './legends5';
import type { Act6Legends } from './legends6';
import type { Act7Legends } from './legends7';
import type { Act8Legends } from './legends8';
import type { Act9Legends } from './legends9';
import type { Act10Legends } from './legends10';
import type { Legends11 } from './legends11';

/** The field the rules look at. */
export interface LegendArena {
  allFeet(): FootState[];
  allPizzas(): PizzaState[];
  /** The pizzas still on the table (not eaten). */
  alivePizzas(): PizzaState[];
  /** The game clock's time, in seconds. */
  now(): number;
  /** The game clock (gameplay that waits or moves over time). */
  clock(): GameClock;
  /** Where the player's peel is (its state: the pointer's place on the table, never its picture). */
  peelPoint(): { x: number; y: number };
}

/** What the Epics' kit lends the Legendaries. */
export interface LegendHost {
  run(): Run;
  /** Table-wide strength of a perk (enhanced counts 1.5; Napoletana's boost). */
  c(perk: PizzaPerk): number;
  /** The pizzas granting a perk now (not stale, frozen or possessed). */
  granting(perk: PizzaPerk): PizzaState[];
  /** One pizza's strength (1, 1.5 enhanced, Mystery Meat's, × Napoletana's boost). */
  pk(p: PizzaState): number;
  /** One pizza's strength beyond plain or enhanced (an Enh number grows by it: atStrength, src/effects/status.ts). */
  beyond(p: PizzaState): number;
  bossFight(): boolean;
  dealDamage(f: FootState, amount: number, source: 'explode' | 'olive' | 'cutter' | 'direct', knock?: number, tag?: string): void;
  recompute(): void;
  /** Give a pizza slices back (up to its maximum). */
  heal(p: PizzaState, n: number): void;
  /** A stomp's share lands on a pizza (Bifröst Rainbow's split): n slices off it as a shared stomp does, not a stomp
   *  of its own (its walls and shields don't meet it; nothing answers it as a stomp). */
  shareStomp(p: PizzaState, n: number): void;
  /** Defeat a foot outright (a portal, the black hole): a kill, paid and counted like any (as an 'explode' kill, so
   *  it never sets off Explode's chain blast). */
  kill(f: FootState): void;
  /** Run a shared action on a foot for a perk (Action.Damage with Hit.Legend: legendDmg), at strength k. */
  strike(f: FootState, perk: PizzaPerk, act: ActionData, k?: number): void;
}

/** The ten acts' Legendaries, as the perk kit (src/core/perkKit.ts) reaches them: each act's rules (with its view,
 *  built by src/game/pizzaLegends.ts), and the run and the scene going for all of them. */
export interface LegendActs {
  readonly act1: Act1Legends;
  readonly act2: Act2Legends;
  readonly act3: Act3Legends;
  readonly act4: Act4Legends;
  readonly act5: Act5Legends;
  readonly act6: Act6Legends;
  readonly act7: Act7Legends;
  readonly act8: Act8Legends;
  readonly act9: Act9Legends;
  readonly act10: Act10Legends;
  /** Batch 11's: The Séance (Act 6) and the Saffron Crown (a Legendary topping). */
  readonly batch11: Legends11;
  runStart(): void;
  /** Every hit's multiplier from the Legendaries now (Roar Roast's +30%). */
  damageMult(): number;
  clear(): void;
}
