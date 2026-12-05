// Act 4 · Kitchen and Old Town feet: what their traits can't say (the rules; their looks and voices are
// src/game/view/acts/act4.ts, told through the 'act4feet' beats). Their traits do the work: Meat Mallet Boots are heavy
// and crack, Oven Mitt Mitch is burn-proof and scorches, the Stinky Cheese Clogs stink, the Cobble Courier rushes and
// zigzags, Lamplighter Lou cheers. Here they get their voices (arrival, hurt, death) and their trait moments:
// - the mallet's armour cracking off smack by smack (its live layer shows the cracks from the brain's `armor0`), and
//   TENDERISED! when the last plate goes;
// - the mitt's sizzle as the stomped pizza singes;
// - the cheese's reek as its cloud spoils a slice;
// - the lamplighter lighting a lamp (a verse of light every LIGHT_EVERY s while a foot is within his cheer's reach:
//   the live layer flares his lantern when the brain's `lit` count changes).

import { traitNums } from '../../data/footTraits';
import { Trait } from '../../effects/trait';
import type { FightGame } from '../bosses/beats';
import type { CoreFootFx } from '../content';
import type { DamageOpts } from '../combat';
import type { FootState } from '../foot';

export type Act4FeetBeat<F = FootState> =
  | { beat: 'sfx'; key: string; o?: { volume?: number; rate?: number; throttle?: number } }
  /** A smack cracked a plate off the mallet's armour (`left` plates to go); its last one: TENDERISED! */
  | { beat: 'crack'; f: F; left: number }
  | { beat: 'tender'; f: F }
  /** The lamplighter lit a lamp: warm light spills over the feet near him. */
  | { beat: 'lamp'; f: F; reach: number }
  /** A death's own little moment (the mallet's clang to the floor, the mitt's smoke, the cheese's crumbs, the
   *  courier's parcel, the lantern going out). */
  | { beat: 'killFx'; f: F; kind: 'meatmallet' | 'ovenmitt' | 'cheeseclog' | 'courier' | 'lamplighter' };

const beat = (g: FightGame, e: Act4FeetBeat) => g.look.boss('act4feet', e);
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

// ——— Meat Mallet Boots ———

const meatmallet: CoreFootFx = {
  spawn: (g, f) => {
    // (the armour it came with: the live layer cracks its cap by how much is gone)
    f.brain.armor0 = Math.max(1, f.armor);
    f.brain.armorSeen = f.armor;
    sfx(g, 'sfx_meatmalletspawn', { volume: 0.8, throttle: 500 });
  },
  // the armour it has each step (a crest or a buff can give some back: the next crack is counted from there, and
  // TENDERISED! can ring again once it has armour to lose)
  tick: (_g, f) => {
    f.brain.armorSeen = f.armor;
    if (f.armor > 0) f.brain.tender = false;
  },
  hit: (g, f, dealt, source) => {
    // the crack trait strips its armour on a smack, just before this hook
    const seen = Number(f.brain.armorSeen ?? f.armor);
    if (f.armor < seen && f.hp > 0) {
      f.brain.armorSeen = f.armor;
      if (f.armor <= 0 && !f.brain.tender) {
        f.brain.tender = true;
        beat(g, { beat: 'tender', f });
        return;
      }
      beat(g, { beat: 'crack', f, left: f.armor });
    }
    hurt('sfx_meatmallethurt', 0.7)(g, f, dealt, source);
  },
  kill: (g, f) => {
    sfx(g, 'sfx_meatmalletdie', { throttle: 150 });
    beat(g, { beat: 'killFx', f, kind: 'meatmallet' });
  },
};

// ——— Oven Mitt Mitch ———

const ovenmitt: CoreFootFx = {
  spawn: (g) => sfx(g, 'sfx_ovenmittspawn', { volume: 0.8, throttle: 500 }),
  hit: hurt('sfx_ovenmitthurt', 0.7),
  // the stomped pizza singes a moment later: a pan's sizzle and a hiss of smoke
  scorch: (g) => {
    sfx(g, 'sfx_ovenmittscorch', { volume: 0.85, throttle: 300 });
    return true;
  },
  kill: (g, f) => {
    sfx(g, 'sfx_ovenmittdie', { throttle: 150 });
    beat(g, { beat: 'killFx', f, kind: 'ovenmitt' });
  },
};

// ——— Stinky Cheese Clogs ———

const cheeseclog: CoreFootFx = {
  spawn: (g) => sfx(g, 'sfx_cheeseclogspawn', { volume: 0.8, throttle: 500 }),
  hit: hurt('sfx_cheesecloghurt', 0.7),
  // its cloud filled over the pizza: a wet, ripe squelch and a buzz of flies
  stink: (g) => {
    sfx(g, 'sfx_cheeseclogstink', { volume: 0.85, throttle: 400 });
    return true;
  },
  kill: (g, f) => {
    sfx(g, 'sfx_cheeseclogdie', { throttle: 150 });
    beat(g, { beat: 'killFx', f, kind: 'cheeseclog' });
  },
};

// ——— Cobble Courier ———

const courier: CoreFootFx = {
  // its bell as it comes down the lane (rush and zigzag do the rest)
  spawn: (g) => sfx(g, 'sfx_courierspawn', { volume: 0.8, throttle: 600 }),
  hit: hurt('sfx_courierhurt', 0.65, 220),
  kill: (g, f) => {
    sfx(g, 'sfx_courierdie', { volume: 0.85, throttle: 150 });
    beat(g, { beat: 'killFx', f, kind: 'courier' });
  },
};

// ——— Lamplighter Lou ———

/** Seconds between his lamps while there's a foot within his cheer's reach to light the way for. */
export const LIGHT_EVERY = 7.5;

const lamplighter: CoreFootFx = {
  spawn: (g, f) => {
    sfx(g, 'sfx_lamplighterspawn', { volume: 0.8, throttle: 600 });
    f.brain.lit = 0;
    f.brain.litT = LIGHT_EVERY * 0.6;
  },
  tick: (g, f, dt) => {
    // (no lamps while he's disarmed: his cheer is off then)
    if (!g.inWave() || !f.has(Trait.Cheer)) return;
    f.brain.litT = Number(f.brain.litT ?? 0) + dt;
    if (Number(f.brain.litT) < LIGHT_EVERY) return;
    const reach = traitNums(Trait.Cheer).reach;
    // a lamp only when there's a foot near him to light the way for
    if (!g.feet.some((o) => o !== f && o.alive && Math.abs(o.x - f.x) < reach)) return;
    f.brain.litT = 0;
    f.brain.lit = Number(f.brain.lit ?? 0) + 1;
    beat(g, { beat: 'lamp', f, reach });
  },
  hit: hurt('sfx_lamplighterhurt', 0.7),
  kill: (g, f) => {
    sfx(g, 'sfx_lamplighterdie', { throttle: 150 });
    beat(g, { beat: 'killFx', f, kind: 'lamplighter' });
  },
};

export const footFx: Record<string, CoreFootFx> = {
  meatmallet,
  ovenmitt,
  cheeseclog,
  courier,
  lamplighter,
};
