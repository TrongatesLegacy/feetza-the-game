// The themed feet's last batch (src/content/feet/extras.ts): what their traits can't say (the rules; their looks and
// voices are src/game/view/acts/extras.ts, told through the 'extras' beats). Their traits do the work: Raptor Claws
// swarm and rush, Seagull Feet swarm and flutter, Penguin Paddlers swarm and trip, Petrified Feet are heavy and
// glossy, Shade Slippers phase. Here they get their voices (arrival, hurt, death) and their trait moments:
// - a gull flapping straight back after a smack (flutter): a burst of feathers and a flap;
// - a penguin tripping on the way down (clumsy): it flails and paddles back up (in place of the stock WHOOPS!);
// - a smack skidding off the marble (glossy): a clack of stone and a chip of marble (in place of the stock SLIPPED!);
// - a shade fading out (phase): a whisper as it goes, once a cycle.

import type { FightGame } from '../bosses/beats';
import type { CoreFootFx } from '../content';
import type { DamageOpts } from '../combat';
import type { FootState } from '../foot';

export type ExtrasBeat<F = FootState> =
  | { beat: 'sfx'; key: string; o?: { volume?: number; rate?: number; throttle?: number } }
  /** A gull flaps straight back up after a smack. */
  | { beat: 'flap'; f: F }
  /** A penguin trips on the way down and paddles back up. */
  | { beat: 'trip'; f: F }
  /** A smack skids off a petrified foot's polish. */
  | { beat: 'slip'; f: F }
  /** A shade fades out (it comes back on its own). */
  | { beat: 'fade'; f: F }
  /** A death's own little moment. */
  | { beat: 'killFx'; f: F; kind: 'raptor' | 'gull' | 'penguin' | 'petrified' | 'shade' };

const beat = (g: FightGame, e: ExtrasBeat) => g.look.boss('extras', e);
const sfx = (g: FightGame, key: string, o?: { volume?: number; rate?: number; throttle?: number }) => beat(g, { beat: 'sfx', key, o });

/** Hits a foot voices: your smacks, slams, abilities and direct hits (not burn, garlic, splash or chain ticks, which
 * land several times a second). */
const VOICED = new Set(['smack', 'slam', 'ability', 'direct']);

/** A foot's hurt sound on a hit that didn't kill it (the killing blow gets its death sound instead). */
const hurt =
  (key: string, volume = 0.7, gap = 260) =>
  (g: FightGame, f: FootState, _dealt: number, source: DamageOpts['source']) => {
    if (f.hp <= 0 || !VOICED.has(String(source))) return;
    sfx(g, key, { volume, throttle: gap });
  };

const dies = (key: string, kind: Extract<ExtrasBeat, { beat: 'killFx' }>['kind'], volume = 1) => (g: FightGame, f: FootState) => {
  sfx(g, key, { volume, throttle: 150 });
  beat(g, { beat: 'killFx', f, kind });
};

// ——— Raptor Claws ———

const raptor: CoreFootFx = {
  // the pack runs in together: one shriek and a clatter of claws for the three
  spawn: (g) => sfx(g, 'sfx_raptorspawn', { volume: 0.8, throttle: 700 }),
  hit: hurt('sfx_raptorhurt', 0.6, 220),
  kill: dies('sfx_raptordie', 'raptor', 0.8),
};

// ——— Seagull Feet ———

const gull: CoreFootFx = {
  spawn: (g) => sfx(g, 'sfx_gullspawn', { volume: 0.8, throttle: 700 }),
  // a smack knocks it back and it flaps straight back (the flutter trait): a squawk and a flurry of wings
  hit: (g, f, dealt, source) => {
    hurt('sfx_gullhurt', 0.6, 220)(g, f, dealt, source);
    // (only when the smack sends it flying: not mid-stomp or while it's stunned)
    if (f.hp > 0 && source === 'smack' && f.state !== 'stomp' && f.stunT <= 0 && g.clock.now - Number(f.brain.flapT ?? -9) > 0.6) {
      f.brain.flapT = g.clock.now;
      beat(g, { beat: 'flap', f });
    }
  },
  kill: dies('sfx_gulldie', 'gull', 0.8),
};

// ——— Penguin Paddlers ———

const penguin: CoreFootFx = {
  spawn: (g) => sfx(g, 'sfx_penguinspawn', { volume: 0.8, throttle: 700 }),
  // it tripped on the way down (the clumsy trait bounced it back up): its own flail and squawk
  trip: (g, f) => {
    beat(g, { beat: 'trip', f });
    return true;
  },
  hit: hurt('sfx_penguinhurt', 0.6, 220),
  kill: dies('sfx_penguindie', 'penguin', 0.8),
};

// ——— Petrified Feet ———

const petrified: CoreFootFx = {
  spawn: (g) => sfx(g, 'sfx_petrifiedspawn', { volume: 0.8, throttle: 500 }),
  // the first smack skids off the polish (the glossy trait): a clack of stone, a chip of marble
  slip: (g, f) => {
    beat(g, { beat: 'slip', f });
    return true;
  },
  hit: hurt('sfx_petrifiedhurt', 0.7),
  kill: dies('sfx_petrifieddie', 'petrified'),
};

// ——— Shade Slippers ———

const shade: CoreFootFx = {
  spawn: (g, f) => {
    f.brain.wasPhased = false;
    sfx(g, 'sfx_shadespawn', { volume: 0.8, throttle: 500 });
  },
  // its phase fades it out on a cycle (src/core/foot.ts): a whisper as it goes, once a cycle
  tick: (g, f) => {
    const was = !!f.brain.wasPhased;
    if (f.phased === was) return;
    f.brain.wasPhased = f.phased;
    // (not while it waits off screen for a lane)
    if (f.phased && !f.held && f.y > 0) beat(g, { beat: 'fade', f });
  },
  hit: hurt('sfx_shadehurt', 0.7),
  kill: dies('sfx_shadedie', 'shade'),
};

export const footFx: Record<string, CoreFootFx> = {
  raptor,
  gull,
  penguin,
  petrified,
  shade,
};
