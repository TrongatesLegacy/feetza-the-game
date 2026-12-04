// Act 8 · Norse feet: what their traits can't say (the rules; their looks and voices are
// src/game/view/acts/act8.ts, told through the 'act8feet' beats).
// - Frost Giant Toes chill the pizzas beside them (their perks ice over while it's near).
// - Draugr Boots rise again once (the 'revive' trait), unless they were ever set burning.
// - Troll Feet follow your peel from pizza to pizza, and turn to stone in the sun-gap's light.
// - Valkyrie-Cursed Clogs always fly in as a pair, swooping down from the top.
// - Raven Talons, Skald Slippers, Dwarf-Forged Boots and Muspel Fire-Feet: their traits do the work too (flutter and
//   thief, cheer, guard, immuneBurn and scorch); here they get their voices and their trait moments (the raven's caw
//   as it steals, the skald's song while he rallies the feet round him, the scorch's roar; the dwarf's shield rings
//   with its own sounds: ShieldDef.sounds in src/content/style/acts-d-5.ts).
// - Wolf-Pup Paws, Berserker Boots and Shieldmaiden Sabatons: their traits do the work (swarm and woolly, rush and
//   enrage, parry); here they get their voices (arrival, hurt, death) and their trait moments (the litter's yips,
//   the berserker's rage, the shield's clang, which also tells its live layer to swing the shield).
// The Norse backdrops' wave of the stage is the act layer's (src/game/view/acts/act8.ts).
//
// The sun-gap's place is drawn on the page's Math.random (rng.page, as it always was: not the gameplay stream).

import { heatRank } from '../../data/difficulty';
import { rng } from '../rng';
import { FOOT_BY_ID } from '../../data/feet';
import { Trait } from '../../effects/trait';
import { persist, save } from '../../systems/save';
import type { FightGame } from '../bosses/beats';
import type { CoreFootFx } from '../content';
import type { DamageOpts } from '../combat';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import type { Run } from '../../game/Run';

/** The beam of sunlight through the clouds (its picture is the view's). One per run, alive while any troll is. */
export interface Sun {
  x: number;
  /** Where it's moving to next (it glows there first). */
  next: number | null;
  t: number;
  alpha: number;
  frame: number;
}

export type Act8FeetBeat<F = FootState, P = PizzaState> =
  | { beat: 'sfx'; key: string; o?: { volume?: number; rate?: number; throttle?: number } }
  /** A frost giant's chill reached a pizza (`fresh`: its perk just iced over), and its breath drifts. */
  | { beat: 'chill'; p: P; fresh: boolean; dt: number }
  | { beat: 'breath'; f: F; dt: number }
  | { beat: 'draugrBurned'; f: F }
  | { beat: 'draugrRose'; f: F }
  /** The sun-gap: it breaks through (`s` made), the clouds part over the next pizza, it's drawn this frame, it fades. */
  | { beat: 'sunUp'; s: Sun }
  | { beat: 'sunNext'; s: Sun }
  | { beat: 'sunDraw'; s: Sun; now: number; warn: number }
  | { beat: 'sunGone'; s: Sun }
  | { beat: 'stone'; f: F }
  | { beat: 'unstone'; f: F }
  | { beat: 'turned'; f: F; first: boolean }
  | { beat: 'sniff'; f: F }
  | { beat: 'valkyries'; f: F; side: number }
  | { beat: 'diving'; f: F; dt: number }
  | { beat: 'puff'; f: F; n: number }
  | { beat: 'rage'; f: F }
  | { beat: 'killFx'; f: F; kind: 'raven' | 'dwarf' | 'muspel' };

const beat = (g: FightGame, e: Act8FeetBeat) => g.look.boss('act8feet', e);
const sfx = (g: FightGame, key: string, o?: { volume?: number; rate?: number; throttle?: number }) => beat(g, { beat: 'sfx', key, o });

const onScreen = (f: FootState) => f.alive && !f.held && !f.pinned && f.y > 60 && (f.state === 'hover' || f.state === 'descend' || f.state === 'stomp');

// ——— Frost Giant Toes ———

/** How far its chill reaches (px either side): its own pizza and the ones beside it. */
const CHILL_R = 380;
/** Perks stay iced this long after it leaves. */
const CHILL_LINGER = 0.8;

const frostgiant: CoreFootFx = {
  tick: (g, f, dt) => {
    if (!onScreen(f)) return;
    for (const p of g.alivePizzas()) {
      if (Math.abs(p.x - f.x) > CHILL_R) continue;
      const fresh = !p.perkFrozen;
      if (fresh) g.freezePerk(p, CHILL_LINGER + 0.4);
      else if (p.perkFrozenT < CHILL_LINGER) p.perkFrozenT = CHILL_LINGER;
      beat(g, { beat: 'chill', p, fresh, dt });
    }
    beat(g, { beat: 'breath', f, dt });
  },
};

// ——— Draugr Boots ———

const draugr: CoreFootFx = {
  tick: (g, f) => {
    // a burning draugr stays in its grave
    if (f.burnT > 0 && !f.reviveUsed) {
      f.reviveUsed = true;
      f.brain.burned = true;
      beat(g, { beat: 'draugrBurned', f });
    }
    // it went down and got back up: grave-fire and earth
    if (f.reviveUsed && !f.brain.burned && !f.brain.rose) {
      f.brain.rose = true;
      beat(g, { beat: 'draugrRose', f });
    }
  },
};

// ——— Troll Feet and the sun-gap ———

const suns = new WeakMap<Run, Sun>();
/** Seconds between the beam's moves, and its half width at the table. */
const SUN_STAY = 7;
export const SUN_WARN = 1.6;
export const SUN_HALF = 150;

function pizzaXs(g: FightGame): number[] {
  return g
    .alivePizzas()
    .map((p) => p.x)
    .sort((x, y) => x - y);
}

function sunFor(g: FightGame): Sun {
  const have = suns.get(g.run);
  if (have) return have;
  const xs = pizzaXs(g);
  const x = xs.length ? xs[Math.floor(rng.page() * xs.length)] : 960;
  const s: Sun = { x, next: null, t: SUN_STAY, alpha: 0, frame: -1 };
  suns.set(g.run, s);
  beat(g, { beat: 'sunUp', s });
  // the first time ever: a card on what the beam does to trolls (src/ui/bits.ts, INTROS.sungap)
  g.flow.introCard('sungap');
  return s;
}

/** Update the beam once per step (every troll calls this; only the first call each step counts). */
function tickSun(g: FightGame, dt: number): Sun {
  const s = sunFor(g);
  const frame = Math.round(g.clock.now * 1000);
  if (s.frame === frame) return s;
  s.frame = frame;
  s.alpha = Math.min(1, s.alpha + dt * 1.2);
  s.t -= dt;
  if (s.next === null && s.t <= SUN_WARN) {
    // the clouds part over another pizza first
    const xs = pizzaXs(g).filter((x) => Math.abs(x - s.x) > 60);
    if (xs.length) {
      s.next = xs[Math.floor(rng.page() * xs.length)];
      beat(g, { beat: 'sunNext', s });
    } else s.t = SUN_STAY;
  }
  if (s.next !== null) {
    if (s.t <= 0) {
      // slide across
      s.x += (s.next - s.x) * Math.min(1, dt * 3.5);
      if (Math.abs(s.next - s.x) < 4) {
        s.x = s.next;
        s.next = null;
        s.t = SUN_STAY;
      }
    }
  } else {
    // keep it over its pizza if the table re-lays out
    const xs = pizzaXs(g);
    if (xs.length) {
      const near = xs.reduce((b, x) => (Math.abs(x - s.x) < Math.abs(b - s.x) ? x : b));
      s.x += (near - s.x) * Math.min(1, dt * 2);
    }
  }
  beat(g, { beat: 'sunDraw', s, now: g.clock.now, warn: SUN_WARN });
  return s;
}

/** Every frame: the beam fades out once the last troll is gone. */
export function frame(g: FightGame): void {
  const s = suns.get(g.run);
  if (!s) return;
  if (g.feet.some((o) => o.alive && o.type.id === 'troll')) return;
  suns.delete(g.run);
  beat(g, { beat: 'sunGone', s });
}

/** Move a hovering troll to a lane over pizza p (if one is free there). */
function relaneTo(g: FightGame, f: FootState, p: PizzaState): boolean {
  const before = f.target;
  if (!g.lanes.assignLane(f, p)) return false;
  f.laneKey = g.lanes.key;
  return f.target !== before;
}

/** In `save.seenIntros`: a troll has turned to stone in front of the player (its quip, once per save). */
const STONE_TIP = 'tip:trollstone';

const troll: CoreFootFx = {
  spawn: (g) => void tickSun(g, 0),
  tick: (g, f, dt) => {
    const s = tickSun(g, dt);
    const stone = Number(f.brain.stone ?? 0);
    if (stone > 0) {
      f.brain.stone = stone - dt;
      beat(g, { beat: 'stone', f });
      if (stone - dt <= 0) {
        f.vuln = 1;
        f.brain.stoneCool = 2.5;
        beat(g, { beat: 'unstone', f });
      }
      return;
    }
    f.brain.stoneCool = Math.max(0, Number(f.brain.stoneCool ?? 0) - dt);
    if (!onScreen(f)) return;
    // trolls follow your peel: once per hover, it shuffles over to the pizza under the peel
    if (f.state === 'hover' && !f.brain.sniffed && f.stateT > 0.35 && f.stateT < f.hoverTime * 0.7) {
      const pp = g.peel.pos;
      const ps = g.alivePizzas();
      if (ps.length > 1 && pp.y > 150) {
        const want = ps.reduce((b, p) => (Math.abs(p.x - pp.x) < Math.abs(b.x - pp.x) ? p : b));
        if (want !== f.target && Math.abs(want.x - pp.x) < want.radius * 1.3) {
          f.brain.sniffed = true;
          if (relaneTo(g, f, want)) {
            f.stateT = Math.min(f.stateT, f.hoverTime * 0.4);
            beat(g, { beat: 'sniff', f });
          }
        }
      }
    }
    if (f.state === 'lift') f.brain.sniffed = false;
    // sunlight turns it to stone (stone takes double damage)
    if (Number(f.brain.stoneCool ?? 0) <= 0 && s.alpha > 0.6 && Math.abs(f.x - s.x) < SUN_HALF && (f.state === 'hover' || f.state === 'descend')) {
      const r = heatRank(g.run.heat);
      const sec = r === 0 ? 5 : r >= 3 ? 3.2 : 4;
      f.brain.stone = sec;
      f.stun(sec, true);
      f.vuln = 2;
      // the first troll ever turned: what stone means, once per save (a line under the first)
      const first = !save.seenIntros.includes(STONE_TIP);
      if (first) {
        save.seenIntros.push(STONE_TIP);
        persist();
      }
      beat(g, { beat: 'turned', f, first });
    }
  },
};

// ——— Valkyrie-Cursed Clogs ———

let partnering = false;

const valkyrie: CoreFootFx = {
  spawn: (g, f) => {
    // swoop in from high above, off to one side
    const side = f.x < 960 ? -1 : 1;
    f.y = -320;
    f.x += side * 260;
    if (partnering || f.brain.partner) return;
    beat(g, { beat: 'valkyries', f, side });
    // her partner flies in beside her, a beat behind
    const others = g.alivePizzas().filter((p) => p !== f.target);
    const p = others.length ? others.reduce((b, q) => (Math.abs(q.x - f.x) < Math.abs(b.x - f.x) ? q : b)) : f.target;
    partnering = true;
    try {
      const t = FOOT_BY_ID.valkyrie ? g.waves.spawn('valkyrie', p ?? null) : null;
      if (t) {
        t.brain.partner = true;
        t.y = -520;
      }
    } finally {
      partnering = false;
    }
  },
  // a trail of feathers while it dives in
  tick: (g, f, dt) => beat(g, { beat: 'diving', f, dt }),
};

// ——— Wolf-Pup Paws, Berserker Boots, Shieldmaiden Sabatons ———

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

const wolfpup: CoreFootFx = {
  // the litter arrives together: one chorus of yips for the three
  spawn: (g) => sfx(g, 'sfx_wolfpupyip', { volume: 0.85, throttle: 700 }),
  hit: hurt('sfx_wolfpuphurt', 0.65, 220),
  kill: (g, f) => {
    sfx(g, 'sfx_wolfpupdie', { volume: 0.8, throttle: 150 });
    beat(g, { beat: 'puff', f, n: 6 });
  },
};

const berserker: CoreFootFx = {
  spawn: (g) => sfx(g, 'sfx_berserkerspawn', { volume: 0.8, throttle: 500 }),
  hit: (g, f, dealt, source) => {
    // the moment it rages (the enrage trait set it just before this hook): a war roar, a red flash
    if (f.enraged && !f.brain.raged && f.hp > 0) {
      f.brain.raged = true;
      beat(g, { beat: 'rage', f });
      return;
    }
    hurt('sfx_berserkerhurt', 0.7)(g, f, dealt, source);
  },
  kill: (g) => sfx(g, 'sfx_berserkerdie', { throttle: 150 }),
};

const shieldmaiden: CoreFootFx = {
  spawn: (g) => sfx(g, 'sfx_shieldmaidenspawn', { volume: 0.75, throttle: 500 }),
  hit: hurt('sfx_shieldmaidenhurt', 0.7),
  parry: (g, f) => {
    // the live layer swings the shield out when this count changes (src/content/styleLive/act8a.ts)
    f.brain.parries = Number(f.brain.parries ?? 0) + 1;
    sfx(g, 'sfx_shieldmaidenparry');
    return true;
  },
  kill: (g) => sfx(g, 'sfx_shieldmaidendie', { throttle: 150 }),
};

// ——— Raven Talons, Skald Slippers, Dwarf-Forged Boots, Muspel Fire-Feet ———

const raven: CoreFootFx = {
  spawn: (g) => sfx(g, 'sfx_ravencaw', { volume: 0.8, throttle: 600 }),
  hit: hurt('sfx_ravenhurt', 0.65, 240),
  // its stomp swipes tips: a gloating caw over the clink of coin
  steal: (g) => {
    sfx(g, 'sfx_ravensteal', { throttle: 300 });
    return true;
  },
  kill: (g, f) => {
    sfx(g, 'sfx_ravendie', { volume: 0.85, throttle: 150 });
    beat(g, { beat: 'killFx', f, kind: 'raven' });
  },
};

/** How far the skald's song carries (the cheer trait's reach: src/core/passives.ts). */
const SONG_REACH = 450;
/** Seconds between his verses while there's a foot near him to rally. */
const SONG_EVERY = 7.5;

const skald: CoreFootFx = {
  spawn: (g, f) => {
    sfx(g, 'sfx_skaldsong', { volume: 0.8, throttle: 1200 });
    // (the live layer bursts runes off the strings when this count changes: src/content/styleLive/act8b.ts)
    f.brain.sang = 1;
    f.brain.songT = 0;
  },
  tick: (g, f, dt) => {
    // (no song while he's disarmed: his cheer is off then, Foot.has)
    if (!g.inWave() || !f.has(Trait.Cheer)) return;
    f.brain.songT = Number(f.brain.songT ?? 0) + dt;
    if (Number(f.brain.songT) < SONG_EVERY) return;
    // a verse only when there's someone near him to hear it
    if (!g.feet.some((o) => o !== f && o.alive && Math.abs(o.x - f.x) < SONG_REACH)) return;
    f.brain.songT = 0;
    f.brain.sang = Number(f.brain.sang ?? 0) + 1;
    sfx(g, 'sfx_skaldrally', { volume: 0.75, throttle: 2500 });
  },
  hit: hurt('sfx_skaldhurt', 0.7),
  kill: (g) => sfx(g, 'sfx_skalddie', { throttle: 150 }),
};

const dwarfboot: CoreFootFx = {
  spawn: (g) => sfx(g, 'sfx_dwarfspawn', { volume: 0.8, throttle: 500 }),
  hit: hurt('sfx_dwarfhurt', 0.7),
  kill: (g, f) => {
    sfx(g, 'sfx_dwarfdie', { throttle: 150 });
    beat(g, { beat: 'killFx', f, kind: 'dwarf' });
  },
};

const muspel: CoreFootFx = {
  spawn: (g) => sfx(g, 'sfx_muspelspawn', { volume: 0.8, throttle: 600 }),
  hit: hurt('sfx_muspelhurt', 0.7),
  // the stomped pizza bursts into flame a moment later
  scorch: (g) => {
    sfx(g, 'sfx_muspelscorch', { volume: 0.85, throttle: 300 });
    return true;
  },
  kill: (g, f) => {
    sfx(g, 'sfx_muspeldie', { throttle: 150 });
    beat(g, { beat: 'killFx', f, kind: 'muspel' });
  },
};

export const footFx: Record<string, CoreFootFx> = {
  frostgiant,
  draugr,
  troll,
  valkyrie,
  wolfpup,
  berserker,
  shieldmaiden,
  raven,
  skald,
  dwarfboot,
  muspel,
};
