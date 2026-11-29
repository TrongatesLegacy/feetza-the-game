// The core's random streams (docs/core-split-plan.md, "The target": rng.ts). `play` is the gameplay stream: every
// gameplay roll and pick in the core draws from it, never from Math.random directly. Looks draw from the view's own
// cosmetic generator (src/systems/cosmeticRandom.ts: crand, cpick), which the core never sees.
//
// For now `play` reads the page's Math.random at each draw: the balance sim and the golden check seed the run by
// replacing Math.random (src/devSim.ts, src/devGolden.ts), and a seeded run must keep every draw it had, in the same
// order. Stage 7 (the core in Node) gives the stream its own seed.

export const rng = {
  /** A number in [0, 1) from the gameplay stream. */
  play(): number {
    return Math.random();
  },
};

/** One of `a`, drawn from the gameplay stream: Phaser's `Utils.Array.GetRandom` draw for draw (typed as Phaser types
 *  it; null when `a` is empty, as Phaser's is). */
export function pick<T>(a: readonly T[]): T {
  const v = a[Math.floor(rng.play() * a.length)];
  return (v === undefined ? null : v) as T;
}

/** Shuffle `a` in place on the gameplay stream: Phaser's `Utils.Array.Shuffle` draw for draw. */
export function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng.play() * (i + 1));
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}
