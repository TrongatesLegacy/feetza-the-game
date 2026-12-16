// The peels as data, and the rules that unlock them (the achievements, a shiny foot's, an event's rare drops): plain
// data and save state, which the core (src/core/) and Node use. Each peel's look is made by the view's makers
// (src/game/peels.ts: `buildPeelDefs(LOOKS)` builds the same list, in the same order, with its looks).
//
// - Feet: defeat N of a foot type (N scales with how common it is).
// - Bosses and mini-bosses: defeat it once.
// - Places: clear 10 waves in a location's stage.
// - Events: deal with N of a wave event.
// - Golden Crusts: bought in the locker (including the jewellery set).
// - Shiny feet: a rare shiny foot unlocks the shiny version of that foot's peel.
// - Event shinies: rare drops from wave events, with a few extremely rare jewels.
// - Acts: complete the act (beat its last boss), on any heat.
// - Zombified feet: defeat one zombified foot of that type (the Zombie Loafer's, or one a zombie peel made). Only
//   feet that can be zombified have one (zombifiableType: no bosses, boss fight pieces or undead).

import { BACKDROPS, type LocationId } from '../art/backdrops';
import type { PeelPattern, PeelShape } from '../art/peelArt';
import { FEET, zombifiableType, type FootType } from './feet';
import { ACTS, STAGES, WAVES_PER_ACT } from './stages';
import { GOD_PEEL } from './moveNames';
import type { PizzaType } from './pizzaDefs';
import { persist, save } from '../systems/save';
import { PIZZAS, PIZZA_BY_ID } from '../content/pizzaData';
import { UPGRADE_BY_ID } from '../content/toppingData';
import { HERO_PEELS, type HeroPeel, type HeroSub } from '../content/heroPeels';
import { goalProgress, heatHow } from '../game/heroGoals';
import { NEMESES, nemesisOf, nemesisWaves } from '../game/nemesis';
import type { EventId } from '../core/waveEvents';
import { rng } from '../core/rng';

export type PeelGroup = 'classic' | 'golden' | 'jewel' | 'foot' | 'boss' | 'place' | 'event' | 'pizza' | 'shinyFoot' | 'zombieFoot' | 'shinyEvent' | 'master' | 'act' | 'hero' | 'god';

/** A peel as data: what the rules and the locker's words need (its look is the view's: src/game/peels.ts PeelDef). */
export interface PeelData {
  id: string;
  name: string;
  group: PeelGroup;
  /** How it's unlocked, for the locker. */
  how: string;
  /** Extra detail on hover (a list too long for the unlock line). */
  tip?: string;
  /** Achievement progress, for peels that unlock themselves. */
  progress?: () => [number, number];
  /** Golden Crust price, for peels bought in the locker. */
  cost?: number;
  /** Event drop: which event and the chance per event dealt with. */
  drop?: { event: EventId; chance: number };
  /** Foot, boss, shiny and zombified foot peels: which foot. */
  foot?: string;
  /** A zombified foot peel: its art is the foot's, rotted (src/game/zombieArt.ts). */
  zombie?: boolean;
  shiny?: boolean;
  /** Extremely rare. */
  ultra?: boolean;
  /** Hero peels: their section in the HEROES tab. */
  sub?: HeroSub;
  /** God peels: their pantheon. */
  pantheon?: 'greek' | 'norse';
}

/** Cleared waves a pizza must sit on the table for its peel. */
export const PIZZA_WAVES = 20;
/** Wave to reach with a Crust peel equipped to master it. */
export const MASTER_WAVE = 60;

export interface Plain {
  shape: PeelShape;
  base: string;
  pattern: PeelPattern;
  pc: string;
  handle?: string;
  metal?: boolean;
  studs?: string;
  gem?: string;
  trail?: string;
}


export const EVENT_LABEL: Record<EventId, [string, string]> = {
  balloon: ['Tip Balloon', 'Pop'],
  drone: ['Delivery Drone', 'Catch'],
  moth: ['Pepper Moth', 'Swat'],
  seagull: ['Golden Seagull', 'Smack'],
  chest: ['Pizza Box Chest', 'Open'],
  mimic: ['Mimic', 'Beat'],
  sighting: ['Hero Sighting', 'Catch'],
  // Act 9 · Greek myths
  charybdis: ['Charybdis', 'Close'],
};
export const EVENT_NEED: Record<EventId, number> = { balloon: 10, drone: 5, moth: 5, seagull: 2, chest: 5, mimic: 3, sighting: 3,
  // Act 9 · Greek myths
  charybdis: 3 };
/** Kills needed for a regular foot's peel: common feet need more, rare ones fewer. */
export function killsNeeded(f: FootType): number {
  const w = f.weight;
  if (w <= 0) return 3; // golden, crusty, mimic: special appearances
  if (w >= 6) return 50;
  if (w >= 5) return 35;
  if (w >= 4) return 25;
  if (w >= 3) return 15;
  return 10;
}

const PLURAL_EXCEPTIONS: Record<string, string> = {};
function plural(name: string, n: number): string {
  if (n === 1) return name;
  return PLURAL_EXCEPTIONS[name] ?? (/s$/i.test(name) ? name : `${name}s`);
}

const SMALL_WORDS = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to']);
/** Words that stay in capitals. */
const ACRONYMS = new Set(['UFO']);

/** 'THE HEAD WAITER' → 'Head Waiter', 'GHOST OF FEET PAST' → 'Ghost of Feet Past', 'UFO TOE' → 'UFO Toe'
 *  (boss names are stored in capitals). */
export function titleCase(name: string): string {
  if (name !== name.toUpperCase()) return name;
  return name
    .replace(/^THE /, '')
    .split(' ')
    .map((w, i) => {
      if (ACRONYMS.has(w)) return w;
      const lower = w.toLowerCase();
      if (i > 0 && SMALL_WORDS.has(lower)) return lower;
      return lower.replace(/(^|-)([a-z\u00e0-\u00fe])/g, (_, a: string, b: string) => a + b.toUpperCase());
    })
    .join(' ');
}

/** 'Iron Heel' → 'Iron Heel Peel', but 'Mirror Peel' stays as it is. */
/** Boss peels whose plain name would clash with another peel's (Zeus the boss vs the Zeus god peel). */
const BOSS_PEEL_NAME: Record<string, string> = { zeus: 'Storm Throne Zeus Peel' };

const peelName = (name: string) => (/\bPeel$/.test(name) ? name : `${name} Peel`);

/** Golden Crust peels (not shiny). */
export const GOLDEN: [string, string, number, Plain][] = [
  ['marble', 'Marble Slab', 900, { shape: 'square', base: '#efe9e2', pattern: 'marble', pc: '#7a7a8a', handle: '#c7ccd4' }],
  ['copper', 'Copper Pan', 400, { shape: 'round', base: '#c8743a', pattern: 'plain', pc: '#ffd2a8', metal: true, handle: '#3a2a20' }],
  ['neon', 'Neon Night', 600, { shape: 'paddle', base: '#1a1030', pattern: 'circuit', pc: '#3ae8ff', handle: '#ff4fa3' }],
  ['obsidian', 'Obsidian', 1200, { shape: 'oval', base: '#1d1a24', pattern: 'marble', pc: '#8a7ad8', metal: true, handle: '#2a2430' }],
];

/** The jewellery set: shiny, bought with Golden Crusts. */
export const JEWELS: [string, string, number, Plain][] = [
  ['silver', 'Sterling Silver', 800, { shape: 'round', base: '#c9cfd8', pattern: 'facets', pc: '#7a8494', metal: true, handle: '#e8edf2', studs: '#ffffff' }],
  ['gold', 'Solid Gold', 2000, { shape: 'spade', base: '#ffc93a', pattern: 'facets', pc: '#b07a10', metal: true, handle: '#ffd23f', studs: '#fff4b0' }],
  ['ruby', 'Ruby Crown', 2500, { shape: 'spade', base: '#c8102e', pattern: 'gems', pc: '#ffd23f', gem: '#ff4d6d', metal: true, handle: '#ffd23f', studs: '#ffd23f' }],
  ['sapphire', 'Sapphire Tide', 3000, { shape: 'oval', base: '#1f4fbf', pattern: 'gems', pc: '#e8edf2', gem: '#5fa8ff', metal: true, handle: '#c9cfd8', studs: '#e8edf2' }],
  ['emerald', 'Emerald Isle', 1500, { shape: 'square', base: '#128a4a', pattern: 'gems', pc: '#ffd23f', gem: '#5fe89a', metal: true, handle: '#ffd23f', studs: '#ffd23f' }],
  ['amethyst', 'Amethyst Dream', 2000, { shape: 'round', base: '#7a3ac8', pattern: 'facets', pc: '#e0c8ff', metal: true, handle: '#c9cfd8', studs: '#e0c8ff' }],
  ['pearl', 'Pearl Diver', 2000, { shape: 'oval', base: '#f4efe8', pattern: 'bubbles', pc: '#c8b8d8', metal: true, handle: '#e8e2d6', studs: '#ffffff' }],
  ['diamond', 'Chef’s Diamond', 5000, { shape: 'spade', base: '#d8f6ff', pattern: 'facets', pc: '#7ad0ff', metal: true, handle: '#e8edf2', studs: '#ffffff' }],
  ['sunstone', 'Sunstone Supreme', 20000, { shape: 'round', base: '#ffb02a', pattern: 'facets', pc: '#c8580c', metal: true, handle: '#ffd23f', studs: '#fff4b0' }],
];

/** The top of the crust ladder (.claude/plans/crust-peel-ladder.md): the dearest crust peel, the only one graded EX
 *  (scripts/peel-ranks/run.mjs). It has no mastered take: it's already the top, and a mastered one would sit above
 *  EX. */
export const CRUST_TOP = 'sunstone';

/** Event shinies: a common-ish shiny per event, plus extremely rare jewels. */
const EVENT_SHINY_CHANCE = 1 / 40;
export const ULTRA: [string, string, EventId, number, Plain][] = [
  ['rosegold', 'Rose Gold', 'balloon', 1 / 300, { shape: 'oval', base: '#e8a090', pattern: 'facets', pc: '#a85a50', metal: true, handle: '#f2c0b0', studs: '#ffe0d8' }],
  ['platinum', 'Platinum Prop', 'drone', 1 / 300, { shape: 'square', base: '#e4e8ee', pattern: 'circuit', pc: '#9aa7b8', metal: true, handle: '#ffffff', studs: '#ffffff' }],
  ['opal', 'Fire Opal', 'moth', 1 / 300, { shape: 'round', base: '#ff9a5a', pattern: 'marble', pc: '#5fd8ff', metal: true, handle: '#ffd2a8', studs: '#fff4e0' }],
  ['goldfeather', 'Golden Feather', 'seagull', 1 / 150, { shape: 'paddle', base: '#ffd23f', pattern: 'fur', pc: '#b07a10', metal: true, handle: '#ffd23f', studs: '#fff4b0' }],
  ['prism', 'Prismatic', 'seagull', 1 / 250, { shape: 'spade', base: '#ffffff', pattern: 'facets', pc: '#a77dff', metal: true, handle: '#e8edf2', studs: '#ffffff' }],
  ['blackdiamond', 'Black Diamond', 'mimic', 1 / 200, { shape: 'spade', base: '#24202c', pattern: 'facets', pc: '#9a8ad8', metal: true, handle: '#3a3444', studs: '#d8d0ff' }],
  ['crownjewel', 'Crown Jewel', 'chest', 1 / 400, { shape: 'spade', base: '#5a1a8a', pattern: 'gems', pc: '#ffd23f', gem: '#ff3d6e', metal: true, handle: '#ffd23f', studs: '#ffd23f' }],
  ['cosmic', 'Cosmic Crust', 'chest', 1 / 400, { shape: 'oval', base: '#120a3a', pattern: 'stars', pc: '#ffffff', handle: '#3a2a6a', studs: '#a77dff' }],
];

/** Pizza peels that aren't a pizza's own (group 'pizza', crafted 'pizza'): a Legendary topping's peel shows a pie
 *  wearing it, with its show-piece. By peel id: the pie it shows and its LEGEND_PEEL key. */
export const PEEL_PIE: Record<string, { pizza: string; legend: string; wears?: string }> = {
  // the Saffron Crown (batch 11): a Margherita crowned with saffron
  'topping:saffroncrown': { pizza: 'margherita', legend: 'saffroncrown' },
  // The Appraiser (selling run 2): a Margherita under its loupe, its seal on the crust (the pie it values most wears it)
  'topping:appraiser': { pizza: 'margherita', legend: 'appraiser', wears: 'The Appraiser’s seal' },
};

/** The makers of each kind of peel's look (the view's: src/game/peels.ts; none in Node). */
export interface PeelLooks<L> {
  classic(): L;
  golden(id: string, p: Plain): L;
  jewel(id: string, p: Plain): L;
  foot(f: FootType, shiny: boolean): L;
  zombie(f: FootType): L;
  place(loc: LocationId): L;
  event(ev: EventId, shiny: boolean): L;
  act(n: number): L;
  master(base: L, id: string): L;
  pizza(pz: PizzaType, legend?: string): L;
  ultra(id: string, jewel: string, p: Plain): L;
  hero(hp: HeroPeel): L;
  god(): L;
}

/** Every peel, built from the content: a new foot, boss, pizza, place or event gets its peel here without being listed.
 *  What it still needs by hand:
 *  - its ability in ABILITIES (src/game/abilities.ts): npm run check fails without one (src/devContentAudit.ts);
 *  - a place its PLACE_LOOK, an event its EVENT_LABEL, EVENT_NEED and EVENT_LOOK (Records: they won't compile
 *    without); a new peel group its own ability, unlock and look in the game's style;
 *  - a sensible unlock goal and a thumbnail centred on the handle with nothing cut off: check both in the Peel Locker
 *    (?dev, 🔓 Peels).
 *  Peel looks: the head is the thing itself (the foot, the hero, the god's symbol, the event, the place's object or a
 *  shaped scene), with no frame; only the act trophies keep a medallion. Motion is gated by Settings → Graphics
 *  "animated peels" and draws from crand(). A zombifiable foot gets its `zombie:` peel here automatically. */
export function buildPeelDefs<L>(L: PeelLooks<L>): (PeelData & { look: L })[] {
  const defs: (PeelData & { look: L })[] = [];
  defs.push({
    id: 'classic',
    name: 'Classic Peel',
    group: 'classic',
    how: 'The one you started with.',
    look: L.classic(),
  });
  for (const [id, name, cost, p] of GOLDEN) defs.push({ id, name, group: 'golden', how: `Buy for ${cost.toLocaleString()} Golden Crusts.`, cost, look: L.golden(id, p) });
  for (const [id, name, cost, p] of JEWELS) defs.push({ id, name, group: 'jewel', how: `Buy for ${cost.toLocaleString()} Golden Crusts.`, cost, shiny: true, look: L.jewel(id, p) });
  const feet = FEET.filter((f) => !f.boss && !f.mini);
  for (const f of feet) {
    const need = killsNeeded(f);
    defs.push({
      id: `foot:${f.id}`,
      name: peelName(f.name),
      group: 'foot',
      how: `Defeat ${need} ${plural(f.name, need)}.`,
      progress: () => [Math.min(need, save.kills[f.id] ?? 0), need],
      foot: f.id,
      look: L.foot(f, false),
    });
  }
  for (const f of FEET.filter((x) => x.boss || x.mini)) {
    // a nemesis boss only turns up with its hero's peel equipped (src/game/nemesis.ts)
    const nm = nemesisOf(f.id);
    const nmAt = nm ? ` It only turns up at wave ${f.mini ? nemesisWaves(nm).mini : nemesisWaves(nm).boss} with ${nm.hero} equipped.` : '';
    defs.push({
      id: `boss:${f.id}`,
      name: BOSS_PEEL_NAME[f.id] ?? peelName(titleCase(f.name)),
      group: 'boss',
      // Act 1's bosses count on any heat; every later boss's peel needs the win on Hot or hotter
      how: `Defeat ${f.mini ? 'the mini-boss' : 'the boss'} ${titleCase(f.name)}${ACT1_BOSSES.has(f.id) ? '' : ' on Hot or hotter'}.${nmAt}`,
      progress: () => [(ACT1_BOSSES.has(f.id) ? save.bossesBeaten : save.bossesBeatenHot ?? []).includes(f.id) ? 1 : 0, 1],
      foot: f.id,
      look: L.foot(f, false),
    });
  }
  STAGES.forEach((st, i) => {
    if (st.dev) return;
    const name = placeName(st.location);
    defs.push({
      id: `place:${st.location}`,
      name: `${name} Peel`,
      group: 'place',
      how: `Clear 10 waves at ${name} (stage ${i + 1}, boss wave included).`,
      progress: () => [Math.min(10, save.stageWaves[st.location] ?? 0), 10],
      look: L.place(st.location),
    });
  });
  // nemesis places: they take over a stage only while their hero's peel is equipped
  for (const nm of NEMESES) {
    if (!nm.location) continue;
    const loc = nm.location;
    const name = placeName(loc);
    const w = nemesisWaves(nm);
    defs.push({
      id: `place:${loc}`,
      name: `${name} Peel`,
      group: 'place',
      how: `Clear 10 waves at ${name} (boss wave included). It only appears with ${nm.hero} equipped, in place of stage ${nm.stage + 1} (waves ${w.first}–${w.boss}).`,
      progress: () => [Math.min(10, save.stageWaves[loc] ?? 0), 10],
      look: L.place(loc),
    });
  }
  for (const ev of Object.keys(EVENT_LABEL) as EventId[]) {
    const [label, verb] = EVENT_LABEL[ev];
    const need = EVENT_NEED[ev];
    defs.push({
      id: `event:${ev}`,
      name: `${label} Peel`,
      group: 'event',
      how: `${verb} ${need} ${plural(label, need)}${ev === 'mimic' ? ' before they open' : ''}.`,
      progress: () => [Math.min(need, save.eventsDone[ev] ?? 0), need],
      look: L.event(ev, false),
    });
  }
  // one for completing each act, on any heat (acts 7–10 are named ahead of their stages)
  ACTS.forEach((a, i) => {
    const n = i + 1;
    defs.push({
      id: `act:${n}`,
      name: `${a.name} Peel`,
      group: 'act',
      how: `Complete Act ${n}, ${a.name}: beat the boss of wave ${n * WAVES_PER_ACT}, on any heat.`,
      progress: () => [save.actsCleared.includes(n) ? 1 : 0, 1],
      look: L.act(n),
    });
  });
  // prestige: reach wave 60 with a Classic, Golden Crust or jewellery peel to master it
  // (not the top of the ladder, CRUST_TOP: it's already above every mastered peel)
  for (const base of defs.filter((d) => (d.group === 'classic' || d.group === 'golden' || d.group === 'jewel') && d.id !== CRUST_TOP)) {
    defs.push({
      id: `master:${base.id}`,
      name: `Mastered ${base.name.replace(/ Peel$/, '')}`,
      group: 'master',
      how: `Reach wave ${MASTER_WAVE} with ${base.name} equipped.`,
      progress: () => [Math.min(MASTER_WAVE, save.peelBest[base.id] ?? 0), MASTER_WAVE],
      shiny: true,
      look: L.master(base.look, `master:${base.id}`),
    });
  }
  for (const pz of PIZZAS) {
    defs.push({
      id: `pizza:${pz.id}`,
      name: `${pz.name} Peel`,
      group: 'pizza',
      how: `Clear ${PIZZA_WAVES} waves with ${pz.name} on the table.`,
      progress: () => [Math.min(PIZZA_WAVES, save.pizzaWaves[pz.id] ?? 0), PIZZA_WAVES],
      look: L.pizza(pz),
    });
  }
  // a Legendary topping's peel (batch 11's Saffron Crown): with the pizza peels, its pie wearing the topping; won by
  // clearing waves with a pizza crowned (save.pizzaWaves under the topping's id, counted by src/core/waves.ts)
  for (const [id, pp] of Object.entries(PEEL_PIE)) {
    const u = UPGRADE_BY_ID[id.slice(id.indexOf(':') + 1)];
    const pz = PIZZA_BY_ID[pp.pizza];
    if (!u || !pz) continue;
    defs.push({
      id,
      name: `${u.name} Peel`,
      group: 'pizza',
      how: `Clear ${PIZZA_WAVES} waves with a pizza wearing ${pp.wears ?? `the ${u.name}`} (a Legendary topping).`,
      progress: () => [Math.min(PIZZA_WAVES, save.pizzaWaves[u.id] ?? 0), PIZZA_WAVES],
      look: L.pizza(pz, pp.legend),
    });
  }
  for (const f of feet) {
    defs.push({
      id: `shiny:${f.id}`,
      name: `Shiny ${f.name} Peel`,
      group: 'shinyFoot',
      how: `Defeat a shiny ${f.name} on Hot or hotter. Any foot has a rare chance to turn up shiny.`,
      foot: f.id,
      shiny: true,
      look: L.foot(f, true),
    });
  }
  // zombified feet: one for every foot that can be zombified, for defeating one zombified foot of its kind
  for (const f of feet.filter(zombifiableType)) {
    defs.push({
      id: `zombie:${f.id}`,
      name: `Zombie ${f.name} Peel`,
      group: 'zombieFoot',
      how: `Defeat a zombified ${f.name}: one the Zombie Loafer bit, or one you turned with a zombie peel (when it bursts, that counts).`,
      progress: () => [Math.min(1, save.zombieKills?.[f.id] ?? 0), 1],
      foot: f.id,
      zombie: true,
      look: L.zombie(f),
    });
  }
  for (const ev of Object.keys(EVENT_LABEL) as EventId[]) {
    const [label, verb] = EVENT_LABEL[ev];
    defs.push({
      id: `shinyev:${ev}`,
      name: `Shiny ${label} Peel`,
      group: 'shinyEvent',
      how: `A rare drop on Hot or hotter: ${verb.toLowerCase()} a ${label} (about 1 in 40).`,
      drop: { event: ev, chance: EVENT_SHINY_CHANCE },
      shiny: true,
      look: L.event(ev, true),
    });
  }
  for (const [id, name, ev, chance, p] of ULTRA) {
    const [label, verb] = EVENT_LABEL[ev];
    defs.push({
      id: `ultra:${id}`,
      name,
      group: 'shinyEvent',
      how: `Extremely rare, on Hot or hotter: ${verb.toLowerCase()} a ${label} (about 1 in ${Math.round(1 / chance)}).`,
      drop: { event: ev, chance },
      shiny: true,
      ultra: true,
      look: L.ultra(`ultra:${id}`, id, p),
    });
  }
  // heroes and gods (src/content/peels/): a goal each, or a crust price
  for (const hp of HERO_PEELS) {
    const g = hp.goal;
    defs.push({
      id: hp.id,
      name: hp.name,
      group: 'hero',
      sub: hp.sub,
      pantheon: hp.pantheon,
      how: heatHow(hp.how, g),
      tip: hp.tip,
      cost: g.kind === 'crusts' ? g.cost : undefined,
      progress: g.kind === 'crusts' ? undefined : () => goalProgress(g),
      look: L.hero(hp),
    });
  }
  // the God Peel: the final trophy, for owning every other peel (shinies and the ultra-rare jewels included).
  // No crust price, and Peel Roulette never deals it.
  defs.push({
    id: GOD_PEEL,
    name: 'Peel of the Pizza Gods',
    group: 'god',
    how: 'The final trophy: own every other peel, the shinies and the ultra-rare jewels included.',
    progress: () => {
      const others = peelData().filter((d) => d.id !== GOD_PEEL);
      return [others.filter((d) => hasPeel(d.id)).length, others.length];
    },
    shiny: true,
    look: L.god(),
  });
  return defs;
}


/** Act 1's bosses and mini-bosses: their peels count on any heat (the rest need Hot or hotter). */
const ACT1_BOSSES = new Set(STAGES.filter((_st, i) => i * 5 < WAVES_PER_ACT).flatMap((st) => [st.boss as string, st.mini as string]));



/** A place's name (a place whose art module isn't loaded, in Node, goes by its id: its peel's name is only words). */
function placeName(loc: LocationId): string {
  return (BACKDROPS as Partial<Record<LocationId, { name: string }>>)[loc]?.name ?? loc;
}

let data: PeelData[] | null = null;
let byId: Record<string, PeelData> = {};

/** The view's peels (src/game/peels.ts PEELS: the same list, with looks) stand for the data where they're built. */
export function setPeelData(list: PeelData[]): void {
  data = list;
  byId = Object.fromEntries(list.map((p) => [p.id, p]));
}

/** Every peel as data, in the locker's order (built when first wanted, with no looks, where the view's aren't). */
export function peelData(): PeelData[] {
  if (!data)
    setPeelData(
      buildPeelDefs<null>({
        classic: () => null,
        golden: () => null,
        jewel: () => null,
        foot: () => null,
        zombie: () => null,
        place: () => null,
        event: () => null,
        act: () => null,
        master: () => null,
        pizza: () => null,
        ultra: () => null,
        hero: () => null,
        god: () => null,
      }),
    );
  return data!;
}

/** A peel by id (undefined: there's none). */
export function peelById(id: string): PeelData | undefined {
  peelData();
  return byId[id];
}

export function hasPeel(id: string): boolean {
  return id === 'classic' || save.peels.includes(id);
}

/** A god peel's pantheon (Act 9's home ground reads 'greek'). */
export function peelPantheon(id: string): 'greek' | 'norse' | undefined {
  return peelById(id)?.pantheon;
}

/** The peels unlocked that Peel Roulette may deal (every unlocked peel but the gods'), in the locker's order. */
export function unlockedPeels(): string[] {
  return peelData().filter((d) => hasPeel(d.id) && d.group !== 'god').map((d) => d.id);
}

function grant(id: string): PeelData | null {
  if (hasPeel(id) || !peelById(id)) return null;
  save.peels.push(id);
  if (!save.peelsNew.includes(id)) save.peelsNew.push(id);
  // the God Peel equips itself, and its reveal plays at the next calm moment (1: due, 2: seen)
  if (id === GOD_PEEL) {
    save.peel = id;
    save.skin = '';
    if (!save.goals.godReveal) save.goals.godReveal = 1;
  }
  return peelById(id) ?? null;
}

/** Unlock every achievement peel whose goal is met; returns the new ones. */
export function checkPeelAchievements(): PeelData[] {
  const out: PeelData[] = [];
  for (const d of peelData()) {
    if (!d.progress || hasPeel(d.id)) continue;
    const [have, need] = d.progress();
    if (have >= need) {
      const g = grant(d.id);
      if (g) out.push(g);
    }
  }
  if (out.length) persist();
  return out;
}

/** A shiny foot went down: unlock its shiny peel. */
export function grantShinyFoot(footId: string): PeelData | null {
  const g = grant(`shiny:${footId}`);
  if (g) persist();
  return g;
}

/** An event was dealt with: roll its drops (one at most, rarest first). */
export function rollEventDrop(ev: EventId, roll: () => number = rng.play): PeelData | null {
  const drops = peelData().filter((d) => d.drop?.event === ev).sort((a, b) => a.drop!.chance - b.drop!.chance);
  for (const d of drops) {
    if (roll() < d.drop!.chance) {
      if (hasPeel(d.id)) continue;
      const g = grant(d.id);
      if (g) persist();
      return g;
    }
  }
  return null;
}

