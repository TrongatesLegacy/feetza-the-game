// The core's random streams, each on a generator of its own (never the page's Math.random, which Phaser's particle
// emitters and random helpers draw from in the browser):
//
// - `play`, the gameplay stream: every gameplay roll and pick in the core draws from it, in the same order every run.
// - `look`, the core's own cosmetic stream: the words and shown numbers the core picks (a boss's line, Lex's price).
//   Nothing in play reads it, so a line never moves the gameplay stream on; it's apart from the view's own cosmetic
//   generator (src/systems/cosmeticRandom.ts: crand, cpick), which the core never draws from, so the core's draws come
//   in the same order with a view (the browser) or without one (Node).
//
// A run starts both from its seed (`start`, as the scene sets a run up: src/scenes/GameScene.ts create, Node's
// nodeGame): the seed pinned by the balance sim, the dev seed or the golden check (`pin`), or a fresh one. The same
// seed plays the same run in the browser and in Node (npm run sim:parity).

/** mulberry32 on `seed` (the dev seed's generator, src/dev.ts). */
function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seed for a run with none pinned (the page's own randomness: a player's runs differ). */
const freshSeed = (): number => (Math.random() * 4294967296) >>> 0;

let pinned: number | null = null;
let playGen = mulberry(freshSeed());
let lookGen = mulberry(freshSeed());

export const rng = {
  /** A number in [0, 1) from the gameplay stream. */
  play(): number {
    return playGen();
  },
  /** A number in [0, 1) from the core's cosmetic stream (words and shown numbers only: never play). */
  look(): number {
    return lookGen();
  },
  /** A run's streams start: from `seed`, else the pinned seed, else a fresh one. */
  start(seed: number | null = null): void {
    const s = seed ?? pinned ?? freshSeed();
    playGen = mulberry(s);
    lookGen = mulberry(s ^ 0x2545f491);
  },
  /** Dev (the balance sim, the dev seed, the golden check): every run from now on starts from `seed`; null: fresh
   *  seeds again. */
  pin(seed: number | null): void {
    pinned = seed === null ? null : seed >>> 0;
  },
};

/** One of `a`, drawn from the gameplay stream: Phaser's `Utils.Array.GetRandom` draw for draw (typed as Phaser types
 *  it; null when `a` is empty, as Phaser's is). */
export function pick<T>(a: readonly T[]): T {
  const v = a[Math.floor(rng.play() * a.length)];
  return (v === undefined ? null : v) as T;
}

/** One of `a`, drawn from the core's cosmetic stream (a line's words): undefined when `a` is empty. */
export function say<T>(a: readonly T[]): T | undefined {
  return a[Math.floor(rng.look() * a.length)];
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
