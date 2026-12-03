// Momentum: automatic damage runs on the player's smacking (the rules are in src/data/difficulty.ts, MomentumHeat;
// the shared numbers in MOMENTUM, each heat's in its effects: momentumFloor, momentumDrain, momentumGrace). A hidden
// 0..1 per run: smacks that connect fill it, it holds for a grace after each, then drains to the heat's floor through
// the wave (held only while the player can't smack: a window open, the peel stunned). The scene multiplies every
// automatic hit by mult(); the HUD's PEEL SLAM button shows it as the furnace's fire, and the table's automatic
// attacks cool with it (glow()).

import { MOMENTUM } from '../data/difficulty';
import type { Stats } from '../data/upgrades';

/** The heat's momentum numbers (src/data/heatEffects.ts). */
type MomentumNums = Pick<Stats, 'momentumFloor' | 'momentumDrain' | 'momentumGrace'>;

export class Momentum {
  /** 0 (cold: automatic damage at the floor) .. 1 (hot: full strength). */
  value = 1;
  /** Seconds left before it starts to drain. */
  private hold = 0;

  /** `heat`: the run's heat's numbers (heatStats), read each time (the heat is set after the run is made; the sim may
   *  tune them: tuneHeat). */
  constructor(private heatOf: () => MomentumNums) {}

  private get heat(): MomentumNums {
    return this.heatOf();
  }

  /** What automatic damage is multiplied by right now: floor + (1 − floor) × momentum. */
  mult(): number {
    const f = this.heat.momentumFloor;
    return f + (1 - f) * this.value;
  }

  /** How hot the table's automatic attacks look (0.55 cold .. 1 hot): cheap visual cooling, never fully out. */
  glow(): number {
    return 0.55 + 0.45 * this.value;
  }

  /** A smack connected (or, with `full`, the Peel Slam or a charged ability went off). */
  hit(full = false): void {
    this.value = Math.min(1, this.value + (full ? MOMENTUM.slamGain : MOMENTUM.smackGain));
    this.hold = this.heat.momentumGrace;
  }

  /** A new wave: it carries over from where the last wave left it (an idle player starts the next wave cold); a
   * fresh grace only if it was still full. A new run starts full (the constructor). */
  reset(): void {
    this.hold = this.value >= 0.99 ? this.heat.momentumGrace : 0;
  }

  /** Real seconds of play. `drains`: there's a foot the player could be smacking (otherwise it holds as it is). */
  tick(dt: number, drains: boolean): void {
    if (!drains || this.value <= 0) return;
    if (this.hold > 0) {
      this.hold -= dt;
      if (this.hold > 0) return;
      dt = -this.hold;
      this.hold = 0;
    }
    this.value = Math.max(0, this.value - dt / Math.max(0.1, this.heat.momentumDrain));
  }
}
