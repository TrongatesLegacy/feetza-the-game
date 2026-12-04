// The core's random streams. `play` is the gameplay stream: every
// gameplay roll and pick in the core draws from it, never from Math.random directly. Looks draw from the view's own
// cosmetic generator (src/systems/cosmeticRandom.ts: crand, cpick), which the core never sees.
//
// For now `play` reads the page's Math.random at each draw: the balance sim and the golden check seed the run by
// replacing Math.random (src/devSim.ts, src/devGolden.ts), and a seeded run must keep every draw it had, in the same
// order. In the browser the view's own draws on Math.random (Phaser's particle emitters and random helpers) come out of
// the same sequence, so the core in Node (no view) plays a seed differently: the sim's parity check gives the stream a
// generator of its own (`own`, SimOpts.stream 'own'); making that the game's shifts seeded runs (the parity pass).

/** The stream's own generator, when it has one (null: the page's Math.random); and the acts' draws' (`page`). */
let own: (() => number) | null = null;
let ownPage: (() => number) | null = null;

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

export const rng = {
  /** A number in [0, 1) from the gameplay stream. */
  play(): number {
    return own ? own() : Math.random();
  },
  /** A draw on the page's Math.random, not the gameplay stream: the acts' few that always were (the sun-gap's place,
   *  the satyr's hops, the Charybdis roll, a war band's centre lanes, the cavalry's other pizza, the goon's bomb's
   *  landing spot, the trunk's side, the Amazon Queen's extra glance), for the parity pass to judge. With the stream
   *  on its own generator (`own`), these are on one of their own too. */
  page(): number {
    return ownPage ? ownPage() : Math.random();
  },
  /** Dev (the sim's parity check): the gameplay stream on a generator of its own, seeded with `seed` (mulberry32, as
   *  the dev seed), apart from the page's Math.random, and the acts' page draws on another; null puts both back on
   *  Math.random. */
  own(seed: number | null): void {
    own = seed === null ? null : mulberry(seed);
    ownPage = seed === null ? null : mulberry(seed ^ 0x2545f491);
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
