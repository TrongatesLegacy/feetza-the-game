// Peel abilities: every peel but the Classic has its own, used in place of the Peel Slam. Shiny peels share their base
// peel's ability. An ability is declared like any other item:
//
//   Ability(
//     'Neon Pulse',
//     [
//       Effect.Every(
//         Unit.Seconds(5),
//         Action.Damage(Unit.Mult(2.5), Target.All),
//         Action.Slow(Unit.Percent(30), Unit.Seconds(2), Target.All),
//       ),
//     ],
//     Look.Zap(Colour.Pink),
//   )
//
// - Its effects: its ability's trigger (Effect.Charged for a meter ability, Every, OnSmack, OnKill, OnStomp, WaveStart,
//   or always-on Effect.Stat lines), then any passive part (a throwing peel's throw, a hero's passive), which runs like
//   a topping's proc. The first effect is the ability (with an always-on ability, the stats it starts with); what
//   comes after is its passive part.
// - Its look: its colour and style (the element its hits show, its meter ability's big moment: src/game/abilityFx.ts).
// - Its words come from its effects (the 'full' register: src/effects/actionWords.ts). A hero's or a god's signature
//   move (and a passive that's code) can't be said with effects, so it's said with Says (src/game/says.ts): words with
//   {slots}, each slot one of the move's own numbers (src/data/moveNums.ts, the numbers its code reads); the generator
//   puts the line together and a declared passive part speaks for itself.
//
// Damage is in "smacks": ×1 is one smack at your current damage, so abilities grow with your toppings.
//
// Adding one (every new foot, boss, pizza, place and event gets a peel from buildDefs() in src/game/peels.ts, and
// npm run check fails on a peel with no entry here: src/devContentAudit.ts):
// - key it by the peel's id ('foot:x', 'boss:x', 'pizza:x', 'place:x', 'event:x'…); shiny peels share their base's.
// - At most one passive trigger. Every number in its unit, every target a Target.*, its look from the palette
//   (Look.Burst(Colour.Red), never a hex colour): the lint rules say so. Make it fit the thing it's from.
// - Only the Classic Peel has the Peel Slam. A hero's or a god's: Signature(name, Move.X, Unit.Mult(speed), look,
//   Says.Move(MOVE_N.x, '…').Passive(…), …passive); one with no button NoButton(name, Move.X, look, says). A zombified foot's peel is built from its
//   foot's ability plus the zombie perk, so a new zombifiable foot needs nothing more here.
// - The game reads what it needs from the declaration once (kind, seconds, chance, charge, colour…): never by name.
// - Stomp shields: no peel may make the table invincible. A grant's Count stays small, and anything that can fire
//   more than once a wave (a meter, a stomp, a timer, a kill) takes a lever that fits its idea (.claude/plans/
//   shield-cap.md): .Cap(Unit.Count(n)) a pizza each wave (its words say the cap), .Bare (only unshielded pizzas),
//   .EveryNth(Unit.Count(n)) (the slam button counts it; on the ability's own part only), or a slower meter (.Speed). A
//   wave's start already fires once a wave (shields start each wave afresh), so it needs none. The effects audit checks
//   the declared ones; a hand-built move's own shields (runFx) need their lever by hand (Shield of Liberty's .Cap).

import type { Stats } from '../data/upgrades';
import { slamPrompt } from '../systems/gamepad';
import { runHeatRank } from './heatRules';
import { FOOT_BY_ID, zombifiableType } from '../data/feet';
import { Action, Colour, Effect, Flight, Hit, Meter, Op, Prop, Stat, Target, Unit, effects, type ActionData, type EffectData, type LookData, type Vfx } from '../effects';
import type { StatData } from '../effects/stat';
import { styleFor } from '../effects/looks';
import { withField } from '../effects/chain';
import { joinPhrases, statPhrase, type Phrase } from '../effects/words';
import { Look } from '../data/perkVocab';
import { Move, type MoveId } from '../data/moveNames';
import type { Mult } from '../effects/units';
import { Says, fill, type Fits, type SaidPart, type SaysData } from './says';
import { MOVE_N, PASSIVE_N } from '../data/moveNums';

export type { Vfx } from '../effects';
export { throwCount } from '../effects/actionWords';

type NumStat = { [K in keyof Stats]: Stats[K] extends number ? K : never }[keyof Stats];
export type { NumStat };

/** What kind of ability it is: how it goes off. */
export type AbilityKind = 'active' | 'auto' | 'every' | 'smack' | 'kill' | 'stomp' | 'wave' | 'always';

/** One part of an ability (its own, or its passive part), as the game reads it. */
export interface AbilityPart {
  kind: AbilityKind;
  /** The trigger it's declared as (null: always-on stats only). */
  effect: EffectData | null;
  /** What it does when it goes off. */
  acts: ActionData[];
  /** A timed one's seconds. */
  seconds?: number;
  /** A smack's or a kill's chance. */
  chance?: number;
  /** Its always-on stats. */
  stats?: StatData[];
}

export interface Ability {
  name: string;
  /** What it declares: its ability, then its passive part. */
  effects: EffectData[];
  /** Its theme: its colour and style (and any action kind's own look). */
  look: LookData;
  // ——— read from the declaration (by Ability()) ———
  /** Its own part (its kind, actions and numbers are also on the ability itself). */
  own: AbilityPart;
  kind: AbilityKind;
  acts: ActionData[];
  seconds?: number;
  chance?: number;
  /** Its own trigger (null: always-on stats, or Zombie Outbreak, whose moments are the outbreak's). */
  main: EffectData | null;
  /** A second, passive part (the throwing peels keep their ability and add a throw), run like a topping's proc. */
  also?: AbilityPart;
  /** Its always-on stats (both parts'), on the ledger's Peel phase. */
  stats: StatData[];
  /** Meter speed for active and auto abilities (1: the usual speed; the Peel Slam's is PEEL_SLAM.charge). */
  charge: number;
  color: number;
  vfx: Vfx;
  /** Its words when they aren't its effects' alone (a signature's, from its Says): `{slam}` becomes the meter prompt. */
  desc?: string;
  /** A signature's structured words (src/game/says.ts), which make its desc. */
  says?: Says;
  /** A sentence after its effects' words (Also). */
  extra?: SaidPart;
  /** Hand-built peels (heroes: its ability is a Move) stage their own big moment, so the generic flash and shout are
   *  skipped. */
  custom?: boolean;
  /** Zombie Outbreak (the Zombie Toes peel, and every zombified foot peel on top of its foot's own ability): run by
   * src/core/outbreak.ts, its numbers in ZOMBIE_PERK. */
  zombie?: boolean;
  /** A hero with no button: his move goes off by itself, once a wave, when this many slices have gone this wave (the
   *  Incredible Bulk: 3; Effect.OnLosses). */
  losses?: number;
}

/** An ability's chains. */
export interface AbilityMods {
  /** A sentence after its effects' own words, for a part of it that's code (Spartan Sandals' late-wave boost): words
   *  with {slots} from its numbers' table (src/game/says.ts). */
  Also<N extends object, S extends string>(n: N, words: S & Fits<S, N>): Ability & AbilityMods;
}

/** A part from its trigger: its kind, its actions and numbers. */
export function partOf(e: EffectData): AbilityPart {
  switch (e.kind) {
    case 'charged':
      return { kind: e.meter === Meter.Auto ? 'auto' : 'active', effect: e, acts: e.actions };
    case 'every':
      return { kind: 'every', effect: e, acts: e.actions, seconds: e.seconds };
    case 'onSmack':
      return { kind: 'smack', effect: e, acts: e.actions, chance: e.chance };
    case 'onKill':
      return { kind: 'kill', effect: e, acts: e.actions, chance: e.chance };
    case 'onStomp':
      return { kind: 'stomp', effect: e, acts: e.actions };
    case 'waveStart':
      return { kind: 'wave', effect: e, acts: e.actions };
    case 'onLosses':
      return { kind: 'always', effect: e, acts: e.actions };
    case 'stat':
      return { kind: 'always', effect: null, acts: [] };
    default:
      throw new Error(`[abilities] an ability can't be a ${e.kind}`);
  }
}

const ABILITY_MODS: AbilityMods = {
  Also(this: Ability & AbilityMods, n, words) {
    return withField(this, 'extra', { words, n });
  },
};

/** A peel's ability: its name, what it declares (at least one effect), and its look. */
export function Ability(name: string, list: readonly [EffectData, ...EffectData[]], look: LookData): Ability & AbilityMods {
  const all = [...list];
  // the ability is its first effect (an always-on one: the stats it starts with); the rest is its passive part
  let n = 1;
  if (all[0].kind === 'stat') while (n < all.length && all[n].kind === 'stat') n++;
  const own = { ...partOf(all[0]), stats: all.slice(0, n).filter((e): e is StatData => e.kind === 'stat') };
  const rest = all.slice(n);
  const triggers = rest.filter((e) => e.kind !== 'stat');
  if (triggers.length > 1) throw new Error(`[abilities] ${name}: an ability has at most one passive part`);
  const also: AbilityPart | undefined = rest.length ? { ...(triggers[0] ? partOf(triggers[0]) : { kind: 'always', effect: null, acts: [] }), stats: rest.filter((e): e is StatData => e.kind === 'stat') } : undefined;
  const st = styleFor(look, 'damage', { style: 'burst', colour: Colour.Gold });
  const stats = all.filter((e): e is StatData => e.kind === 'stat');
  // (one Effect.Stat a stat: two would fold as two adds, not their sum)
  if (import.meta.env?.DEV && new Set(stats.map((e) => e.stat)).size !== stats.length) console.error(`[abilities] ${name} declares a stat twice: one Effect.Stat a stat`);
  const main = own.effect;
  const charge = main?.kind === 'charged' ? (main.speed ?? 1) : 1;
  const a: Ability = {
    name,
    effects: all,
    look,
    own,
    kind: own.kind,
    acts: own.acts,
    ...(own.seconds === undefined ? {} : { seconds: own.seconds }),
    ...(own.chance === undefined ? {} : { chance: own.chance }),
    main,
    ...(also ? { also } : {}),
    stats,
    charge,
    color: st.colour,
    vfx: st.style,
    ...(own.acts.some((x) => x.a === 'move') ? { custom: true } : {}),
    ...(main?.kind === 'onLosses' ? { losses: main.n } : {}),
  };
  return Object.assign(Object.create(ABILITY_MODS) as AbilityMods, a);
}

/** A hero's or a god's signature: its hand-built move on the meter (pressed when it's full), how fast the meter
 *  fills, its look, its words (Says: the move's words with its numbers, then its passive), and any passive part. */
export function Signature(name: string, move: MoveId, speed: Mult, look: LookData, says: Says, ...passive: EffectData[]): Ability {
  const a = Ability(
    name,
    [
      Effect.Charged(
        Meter.Press,
        Action.Move(move),
      ).Speed(speed),
      ...passive,
    ],
    look,
  );
  // (a quick meter says so)
  const lead = `Signature ({slam}${a.charge >= 1.5 ? ', a quick meter' : ''})`;
  return withField(withField(a, 'says', says), 'desc', saysText(a, says, lead));
}

/** A hero with no button (the Incredible Bulk): his move goes off by itself, once a wave, at the third slice lost. */
export function NoButton(name: string, move: MoveId, look: LookData, says: Says): Ability {
  const a = Ability(
    name,
    [
      Effect.OnLosses(
        Unit.Count(3),
        Action.Move(move),
      ),
    ],
    look,
  );
  return withField(withField(a, 'says', says), 'desc', saysText(a, says, `No button: lose ${a.losses} slices in one wave and`, ' Once a wave.'));
}

/** An ability's declared passive part in words (mid-sentence): its trigger's words, its always-on stats'. */
function passiveEffectWords(p: AbilityPart | undefined): string {
  if (!p) return '';
  const parts: string[] = [];
  if (p.effect) {
    // (after "Passive, Its Name:", a trigger's own colon reads as a comma: "25% of smacks, stun that foot…")
    const w = effects.describe(p.effect, 'full').replace(': ', ', ');
    parts.push(w.charAt(0).toLowerCase() + w.slice(1));
  }
  if (p.stats?.length) parts.push(statWords(p.stats));
  return parts.join(', and ');
}

/** A signature's line from its Says: the lead (the meter's prompt), the move's words, its passive (its words, its
 *  declared part's own words, or both), then any variant's parts. A lead ending in a word ("…and") runs straight on. */
function saysText(a: Ability, s: SaysData, lead: string, tail = ''): string {
  const move = fill(s.move);
  let out = /\w$/.test(lead) ? `${lead} ${move}.` : `${lead}: ${move}.`;
  const declared = passiveEffectWords(a.also);
  if (s.passive || declared) {
    const said = s.passive?.part ? fill(s.passive.part) : '';
    const words = said && declared ? `${said}, and ${declared}` : said || declared;
    out += ` Passive${s.passive?.name ? `, ${s.passive.name}` : ''}: ${words}.`;
  }
  out += tail;
  for (const x of s.after) out += ` ${x.label}: ${fill(x.part)}.`;
  return out;
}

/** Zombie Outbreak's own peel: all it does is the outbreak's (its smacks turn feet, its kills heal: declared in
 *  src/game/peelEffects.ts, run by src/core/outbreak.ts), so it declares nothing of its own. */
export function Outbreak(name: string, look: LookData): Ability {
  const st = styleFor(look, 'damage', { style: 'burst', colour: Colour.Gold });
  return { name, effects: [], look, own: { kind: 'always', effect: null, acts: [] }, kind: 'always', acts: [], main: null, stats: [], charge: 1, color: st.colour, vfx: st.style, zombie: true };
}

/** Zombie Outbreak's numbers (src/core/outbreak.ts). Damage in smacks. */
export const ZOMBIE_PERK = {
  /** Chance a kill heals a slice on your weakest pizza. */
  killHeal: 0.25,
  /** Chance a smack that lands on an ordinary foot turns it into a friendly zombie. */
  turn: 0.1,
  /** How long a zombie looks for a foot to bite (s), and how far it reaches (px, centre to centre: the next lane over). */
  hunt: 1,
  reach: 380,
  bite: 3,
  /** Its burst: damage and radius (its own lane and its neighbours'). */
  blast: 4,
  radius: 260,
  /** Zombies one smack can set off, the first included (a bitten foot that lives turns too). */
  links: 4,
  /** Slices it can heal in a wave, by heat rank (Mild … Inferno). */
  heals: [10, 9, 8, 7, 6],
};

export function isPassive(a: Ability): boolean {
  return a.kind !== 'active';
}

export function usesMeter(a: Ability): boolean {
  return a.kind === 'active' || a.kind === 'auto';
}

/** How often an ability's shield goes off when it's every n-th time (Action.Shield(…).EveryNth): its n, or 0. The slam
 *  button counts it (Run.nthCounts.peel). */
export function shieldNth(a: Ability): number {
  for (const x of a.acts) if (x.a === 'shield' && x.nth) return x.nth;
  return 0;
}

/** The Classic Peel's Peel Slam (src/core/peel.ts slam): `base + perDamage × smack damage` to every foot, knocked back
 *  `knock`, its meter filling at `charge` the usual speed (src/core/combat.ts). Its entry in ABILITIES (what Act 10 and
 *  a Shape-Shift back to the Classic read) says ×10 a smack: the same hit at the starting smack damage (10). The crust
 *  ladder (.claude/plans/crust-peel-ladder.md) slowed its meter to half speed and kept its hit: it graded A before, C
 *  now, and a slam that does nothing measures about the same as this one, so the hit stays for the early waves. */
export const PEEL_SLAM = { base: 60, perDamage: 4, knock: 1100, charge: 0.5 };

/** Ability per peel type (shiny peels use their base type's key). */
export const ABILITIES: Record<string, Ability> = {
  // ——— Classic, Golden Crust and jewellery ———
  classic: Ability(
    'Peel Slam',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(10), Target.All).Knock(Unit.Amount(1100)),
      ).Speed(Unit.Mult(PEEL_SLAM.charge)),
    ],
    Look.Slam(Colour.Gold),
  ),
  marble: Ability(
    'Marble Run',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(1.5), Target.All).Knock(Unit.Amount(300)),
        Action.Stun(Unit.Seconds(0.5), Target.All),
      ).Speed(Unit.Mult(0.5)),
    ],
    Look.Burst(Colour.White),
  ),
  copper: Ability(
    'Copper Conductor',
    [
      Effect.OnSmack(
        Unit.Chance(10),
        Action.Chain(Unit.Mult(1), Unit.Count(2), Target.Smacked()),
      ),
    ],
    Look.Zap(Colour.Orange),
  ),
  neon: Ability(
    'Neon Pulse',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Damage(Unit.Mult(1.5), Target.All),
        Action.Slow(Unit.Percent(20), Unit.Seconds(1.5), Target.All),
      ),
    ],
    Look.Zap(Colour.Pink),
  ),
  obsidian: Ability(
    'Obsidian Edge',
    [
      Effect.Stat(
        Stat.CritChance,
        Op.Add(Unit.Chance(9)),
      ),
      Effect.Stat(
        Stat.CritMult,
        Op.Add(Unit.Percent(90)),
      ),
    ],
    Look.Burst(Colour.Purple),
  ),
  silver: Ability(
    'Silver Lining',
    [
      Effect.WaveStart(
        Action.Shield(Unit.Count(1), Target.WeakestPizza),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
        Action.Tips(Unit.Amount(5)),
      ),
    ],
    Look.Heal(Colour.White),
  ),
  gold: Ability(
    'Midas Slam',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(6), Target.All).Knock(Unit.Amount(800)),
        Action.Tips(Unit.Amount(25)),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  ruby: Ability(
    'Ruby Rage',
    [
      Effect.OnKill(
        Action.Damage(Unit.Mult(40), Target.Killed(Unit.Px(600))),
        Action.Burn(Unit.Mult(10), Unit.Seconds(5), Target.Killed(Unit.Px(600))),
      ),
    ],
    Look.Fire(Colour.Red),
  ),
  sapphire: Ability(
    'Sapphire Tide',
    [
      Effect.Charged(
        Meter.Auto,
        Action.Damage(Unit.Mult(12), Target.All).Knock(Unit.Amount(900)),
        Action.Slow(Unit.Percent(50), Unit.Seconds(5), Target.All),
      ).Speed(Unit.Mult(1.25)),
    ],
    Look.Wind(Colour.Blue),
  ),
  emerald: Ability(
    'Emerald Grove',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
        Action.Damage(Unit.Mult(5), Target.NearPizzas(Unit.Px(260))),
      ),
    ],
    Look.Heal(Colour.Green),
  ),
  amethyst: Ability(
    'Amethyst Hex',
    [
      Effect.Charged(
        Meter.Press,
        Action.Mark(Unit.Mult(2.5), Unit.Seconds(8), Target.All),
        Action.Damage(Unit.Mult(6), Target.All),
      ).Speed(Unit.Mult(1.2)),
    ],
    Look.Zap(Colour.Purple),
  ),
  // (a pearl grows back on every pizza that's lost its shield, up to 3 a wave, and the oyster's nacre mends the weakest:
  // cover through an ordinary wave, never a pile, and a long boss wave wears through it. It had 20 shields a pizza
  // at each wave's start: .claude/plans/shield-cap.md)
  pearl: Ability(
    'Pearl Shell',
    [
      Effect.Every(
        Unit.Seconds(0.5),
        Action.Shield(Unit.Count(1), Target.EveryPizza).Bare.Cap(Unit.Count(3)),
      ),
      Effect.Every(
        Unit.Seconds(2),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Heal(Colour.White),
  ),
  diamond: Ability(
    'Diamond Storm',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(30), Target.All).Knock(Unit.Amount(1200)),
        Action.Stun(Unit.Seconds(6), Target.All),
      ).Speed(Unit.Mult(3)),
    ],
    Look.Slam(Colour.Cyan),
  ),
  // the top of the crust ladder (20,000 crusts): the only crust peel graded EX
  sunstone: Ability(
    'Supreme Sunrise',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(24), Target.All).Knock(Unit.Amount(1200)),
        Action.Stun(Unit.Seconds(3), Target.All),
        Action.Burn(Unit.Mult(1.5), Unit.Seconds(3), Target.All),
        Action.Shield(Unit.Count(1), Target.EveryPizza).Cap(Unit.Count(3)),
        Action.Tips(Unit.Amount(60)),
      ).Speed(Unit.Mult(2)),
    ],
    Look.Fire(Colour.Orange),
  ),

  // ——— Mastered (prestige): takes on the Crust peels ———
  // (each a stronger take on its base, graded one above it (.claude/plans/peel-strength.md): a D base's mastered is C,
  // a C's B, a B's A, an A's S, and an S base's sits high in S (Diamond's at the top of S, never EX: Sunstone Supreme,
  // the top of the ladder, is the only crust EX). Retuned after the crust ladder buffed the bases.)
  'master:classic': Ability(
    'Grand Peel Slam',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(11), Target.All).Knock(Unit.Amount(1150)),
        Action.Stun(Unit.Seconds(0.3), Target.All),
      ).Speed(Unit.Mult(0.5)),
    ],
    Look.Slam(Colour.Gold),
  ),
  'master:marble': Ability(
    'Marble Avalanche',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(2.5), Target.All).Knock(Unit.Amount(450)),
        Action.Stun(Unit.Seconds(1), Target.All),
      ).Speed(Unit.Mult(0.65)),
    ],
    Look.Burst(Colour.White),
  ),
  'master:copper': Ability(
    'Tesla Coil',
    [
      Effect.OnSmack(
        Unit.Chance(40),
        Action.Chain(Unit.Mult(1.5), Unit.Count(5), Target.Smacked()),
      ),
    ],
    Look.Zap(Colour.Orange),
  ),
  'master:neon': Ability(
    'Neon Rave',
    [
      Effect.Every(
        Unit.Seconds(6.5),
        Action.Damage(Unit.Mult(1.6), Target.All),
        Action.Slow(Unit.Percent(20), Unit.Seconds(1.5), Target.All),
      ),
    ],
    Look.Zap(Colour.Pink),
  ),
  'master:obsidian': Ability(
    'Volcanic Glass',
    [
      Effect.Stat(
        Stat.CritChance,
        Op.Add(Unit.Chance(14)),
      ),
      Effect.Stat(
        Stat.CritMult,
        Op.Add(Unit.Percent(140)),
      ),
    ],
    Look.Burst(Colour.Purple),
  ),
  'master:silver': Ability(
    'Silver Service',
    [
      Effect.WaveStart(
        Action.Shield(Unit.Count(2), Target.WeakestPizza),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
        Action.Tips(Unit.Amount(15)),
      ),
    ],
    Look.Heal(Colour.White),
  ),
  'master:gold': Ability(
    'King Midas',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(13), Target.All).Knock(Unit.Amount(1100)),
        Action.Tips(Unit.Amount(90)),
      ).Speed(Unit.Mult(1.1)),
    ],
    Look.Gold(Colour.Gold),
  ),
  'master:ruby': Ability(
    'Heart of Fire',
    [
      Effect.OnKill(
        Action.Damage(Unit.Mult(60), Target.Killed(Unit.Px(700))),
        Action.Burn(Unit.Mult(15), Unit.Seconds(6), Target.Killed(Unit.Px(700))),
      ),
    ],
    Look.Fire(Colour.Red),
  ),
  'master:sapphire': Ability(
    'Tidal Wave',
    [
      Effect.Charged(
        Meter.Auto,
        Action.Damage(Unit.Mult(15), Target.All).Knock(Unit.Amount(1300)),
        Action.Slow(Unit.Percent(60), Unit.Seconds(6), Target.All),
      ).Speed(Unit.Mult(1.4)),
    ],
    Look.Wind(Colour.Blue),
  ),
  'master:emerald': Ability(
    'Evergreen',
    [
      Effect.Every(
        Unit.Seconds(4),
        Action.Heal(Unit.Count(1), Target.EveryPizza),
        Action.Damage(Unit.Mult(14), Target.NearPizzas(Unit.Px(320))),
      ),
    ],
    Look.Heal(Colour.Green),
  ),
  'master:amethyst': Ability(
    'Grand Hex',
    [
      Effect.Charged(
        Meter.Press,
        Action.Mark(Unit.Mult(3), Unit.Seconds(10), Target.All),
        Action.Damage(Unit.Mult(8), Target.All),
      ).Speed(Unit.Mult(1.4)),
    ],
    Look.Zap(Colour.Purple),
  ),
  // (Pearl Shell's grow-back shield, up to 6 a pizza each wave against its 3, and the nacre mends every pizza)
  'master:pearl': Ability(
    'Oyster Fortress',
    [
      Effect.Every(
        Unit.Seconds(0.5),
        Action.Shield(Unit.Count(1), Target.EveryPizza).Bare.Cap(Unit.Count(6)),
      ),
      Effect.Every(
        Unit.Seconds(1.5),
        Action.Heal(Unit.Count(1), Target.EveryPizza),
      ),
    ],
    Look.Heal(Colour.White),
  ),
  'master:diamond': Ability(
    'Forever',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(36), Target.All).Knock(Unit.Amount(1400)),
        Action.Stun(Unit.Seconds(7), Target.All),
      ).Speed(Unit.Mult(3.5)),
    ],
    Look.Slam(Colour.Cyan),
  ),

  // ——— Ultra-rare event jewels ———
  'ultra:rosegold': Ability(
    'Rose Gold Bloom',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Damage(Unit.Mult(3), Target.Random(Unit.Count(3))),
        Action.Tips(Unit.Amount(3)),
      ),
    ],
    Look.Gold(Colour.Pink),
  ),
  'ultra:platinum': Ability(
    'Platinum Drones',
    [
      Effect.Every(
        Unit.Seconds(2.5),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(1))),
        Action.Chain(Unit.Mult(1), Unit.Count(2), Target.Front(Unit.Count(1))),
      ),
    ],
    Look.Zap(Colour.White),
  ),
  'ultra:opal': Ability(
    'Fire Opal',
    [
      Effect.OnSmack(
        Unit.Chance(35),
        Action.Burn(Unit.Mult(1.4), Unit.Seconds(4), Target.Smacked(Unit.Px(160))),
        Action.Slow(Unit.Percent(25), Unit.Seconds(2), Target.Smacked(Unit.Px(160))),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'ultra:goldfeather': Ability(
    'Golden Flock',
    [
      Effect.Every(
        Unit.Seconds(4),
        Action.Damage(Unit.Mult(3), Target.Random(Unit.Count(4))),
        Action.Tips(Unit.Amount(2)),
      ),
    ],
    Look.Rain(Colour.Gold),
  ),
  'ultra:prism': Ability(
    'Prism Break',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(12), Target.All).Knock(Unit.Amount(1000)),
        Action.Mark(Unit.Mult(1.6), Unit.Seconds(6), Target.All),
        Action.Stun(Unit.Seconds(1.5), Target.All),
      ).Speed(Unit.Mult(0.95)),
    ],
    Look.Slam(Colour.White),
  ),
  'ultra:blackdiamond': Ability(
    'Black Diamond',
    [
      Effect.Stat(
        Stat.CritChance,
        Op.Add(Unit.Chance(15)),
      ),
      Effect.Stat(
        Stat.CritMult,
        Op.Add(Unit.Percent(150)),
      ),
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(2)),
      ),
    ],
    Look.Burst(Colour.Purple),
  ),
  'ultra:crownjewel': Ability(
    'Crown Jewels',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(10), Target.All).Knock(Unit.Amount(1000)),
        Action.Shield(Unit.Count(1), Target.EveryPizza).Cap(Unit.Count(3)),
        Action.Tips(Unit.Amount(50)),
      ).Speed(Unit.Mult(0.95)),
    ],
    Look.Gold(Colour.Gold),
  ),
  'ultra:cosmic': Ability(
    'Big Bang',
    [
      Effect.Charged(
        Meter.Auto,
        Action.Damage(Unit.Mult(14), Target.All).Knock(Unit.Amount(1300)),
        Action.Stun(Unit.Seconds(2), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Slam(Colour.Purple),
  ),

  // ——— Places ———
  'place:trattoria': Ability(
    'House Special',
    [
      Effect.WaveStart(
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
        Action.Tips(Unit.Amount(6)),
      ),
    ],
    Look.Heal(Colour.Red),
  ),
  'place:rooftop': Ability(
    'Rooftop Lights',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Damage(Unit.Mult(3), Target.Random(Unit.Count(3))),
        Action.Stun(Unit.Seconds(1), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Zap(Colour.Gold),
  ),
  'place:beach': Ability(
    'Rogue Wave',
    [
      Effect.Charged(
        Meter.Press,
        Action.Knock(Unit.Amount(1400), Target.All),
        Action.Damage(Unit.Mult(5), Target.All),
        Action.Slow(Unit.Percent(40), Unit.Seconds(3), Target.All),
      ),
    ],
    Look.Wind(Colour.Cyan),
  ),
  'place:diner': Ability(
    'Jukebox Hit',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(7), Target.All),
        Action.Stun(Unit.Seconds(2.5), Target.All),
      ),
    ],
    Look.Zap(Colour.Pink),
  ),
  'place:lodge': Ability(
    'Cabin Fever',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Freeze(Unit.Seconds(2), Target.Front(Unit.Count(2))),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(2))),
      ),
    ],
    Look.Frost(Colour.Cyan),
  ),
  'place:space': Ability(
    'Zero-G',
    [
      Effect.Charged(
        Meter.Press,
        Action.Knock(Unit.Amount(1600), Target.All),
        Action.Stun(Unit.Seconds(3), Target.All),
      ).Speed(Unit.Mult(1.1)),
    ],
    Look.Wind(Colour.Purple),
  ),
  'place:kitchen': Ability(
    'Mise en Place',
    [
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(2)),
      ),
      Effect.Stat(
        Stat.Radius,
        Op.Add(Unit.Px(4)),
      ),
    ],
    Look.Burst(Colour.White),
  ),
  'place:oldtown': Ability(
    'Bell Toll',
    [
      Effect.Every(
        Unit.Seconds(9),
        Action.Damage(Unit.Mult(4), Target.All),
        Action.Stun(Unit.Seconds(0.8), Target.All),
      ),
    ],
    Look.Burst(Colour.Brown),
  ),
  'place:pier': Ability(
    'Sea Spray',
    [
      Effect.OnSmack(
        Unit.Chance(30),
        Action.Slow(Unit.Percent(35), Unit.Seconds(3), Target.Smacked(Unit.Px(200))),
        Action.Damage(Unit.Mult(0.8), Target.Smacked(Unit.Px(200))),
      ),
    ],
    Look.Wind(Colour.Cyan),
  ),
  'place:rink': Ability(
    'Spin Out',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(6), Target.All),
        Action.Stun(Unit.Seconds(2), Target.All),
        Action.Knock(Unit.Amount(800), Target.All),
      ),
    ],
    Look.Wind(Colour.Pink),
  ),
  'place:slopes': Ability(
    'Whiteout',
    [
      Effect.Charged(
        Meter.Auto,
        Action.Freeze(Unit.Seconds(3), Target.All),
      ),
    ],
    Look.Frost(Colour.White),
  ),
  'place:cellar': Ability(
    'Dark Cellar',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(4), Target.Toughest(Unit.Count(1))),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(4), Target.Toughest(Unit.Count(1))),
      ),
    ],
    Look.Ink(Colour.Purple),
  ),

  // ——— Acts: one for completing each act ———
  'act:1': Ability(
    'Grand Opening',
    [
      Effect.WaveStart(
        Action.Tips(Unit.Amount(12)),
        Action.Shield(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Gold(Colour.Red),
  ),
  'act:2': Ability(
    'Heatwave',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.Random(Unit.Count(3))),
        Action.Slow(Unit.Percent(20), Unit.Seconds(3), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'act:3': Ability(
    'Orbit',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Knock(Unit.Amount(1000), Target.Front(Unit.Count(2))),
        Action.Slow(Unit.Percent(40), Unit.Seconds(3), Target.Front(Unit.Count(2))),
      ),
    ],
    Look.Wind(Colour.Purple),
  ),
  'act:4': Ability(
    'Comfort Food',
    [
      Effect.WaveStart(
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
        Action.Freshen(Unit.Count(1), Target.EveryPizza),
      ),
    ],
    Look.Heal(Colour.Dough),
  ),
  'act:5': Ability(
    'Riptide',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Slow(Unit.Percent(35), Unit.Seconds(2.5), Target.Smacked(Unit.Px(160))),
        Action.Knock(Unit.Amount(500), Target.Smacked(Unit.Px(160))),
      ),
    ],
    Look.Wind(Colour.Cyan),
  ),
  'act:6': Ability(
    'Long Night',
    [
      Effect.OnKill(
        Unit.Chance(35),
        Action.Freeze(Unit.Seconds(1.2), Target.Killed(Unit.Px(170))),
        Action.Damage(Unit.Mult(1), Target.Killed(Unit.Px(170))),
      ),
    ],
    Look.Frost(Colour.Blue),
  ),
  'act:7': Ability(
    'KRAK!',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(8), Target.All).Knock(Unit.Amount(1000)),
        Action.Stun(Unit.Seconds(1.5), Target.All),
      ),
    ],
    Look.Slam(Colour.Gold),
  ),
  'act:8': Ability(
    'Thunderclap',
    [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Chain(Unit.Mult(1.3), Unit.Count(4), Target.Smacked()),
      ),
    ],
    Look.Zap(Colour.Cyan),
  ),
  'act:9': Ability(
    'Heroic Labours',
    [
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(2)),
      ),
      Effect.Stat(
        Stat.BossDmg,
        Op.Add(Unit.Percent(15)),
      ),
    ],
    Look.Burst(Colour.White),
  ),
  'act:10': Ability(
    'Curtain Call',
    [
      Effect.Charged(
        Meter.Auto,
        Action.Damage(Unit.Mult(12), Target.All).Knock(Unit.Amount(1200)),
        Action.Stun(Unit.Seconds(2), Target.All),
        Action.Tips(Unit.Amount(20)),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Gold(Colour.Gold),
  ),

  // ——— Wave events ———
  'event:balloon': Ability(
    'Pop!',
    [
      Effect.OnKill(
        Unit.Chance(35),
        Action.Damage(Unit.Mult(1.5), Target.Killed(Unit.Px(200))),
        Action.Tips(Unit.Amount(1)),
      ),
    ],
    Look.Burst(Colour.Red),
  ),
  'event:drone': Ability(
    'Air Support',
    [
      Effect.Every(
        Unit.Seconds(3),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(1))),
      ),
    ],
    Look.Zap(Colour.Cyan),
  ),
  'event:moth': Ability(
    'Moth Flame',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Burn(Unit.Mult(1.2), Unit.Seconds(3), Target.Smacked(Unit.Px(150))),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'event:seagull': Ability(
    'Dive-Bomb',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(4), Target.Random(Unit.Count(2))),
        Action.Knock(Unit.Amount(500), Target.Random(Unit.Count(2))),
      ),
    ],
    Look.Rain(Colour.Gold),
  ),
  'event:chest': Ability(
    'Treasure Trove',
    [
      Effect.WaveStart(Action.Tips(Unit.Amount(25))),
    ],
    Look.Gold(Colour.Gold),
  ),
  'event:mimic': Ability(
    'Gotcha!',
    [
      Effect.OnStomp(
        Action.Damage(Unit.Mult(5), Target.Stomper()),
        Action.Stun(Unit.Seconds(1.5), Target.Stomper()),
      ),
    ],
    Look.Burst(Colour.Brown),
  ),
  'event:sighting': Ability(
    'Hero Cameo',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Throw(Prop.StarShield, Flight.Ricochet(Unit.Mult(2), Unit.Mult(2)), Unit.Mult(2), Target.Random(Unit.Count(1))),
      ),
    ],
    Look.Burst(Colour.Blue),
  ),

  // ——— Bosses and mini-bosses ———
  'boss:bigfoot': Ability(
    'Big Stomp',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(10), Target.All).Knock(Unit.Amount(1300)),
        Action.Stun(Unit.Seconds(0.8), Target.All),
      ).Speed(Unit.Mult(0.95)),
    ],
    Look.Slam(Colour.Brown),
  ),
  'boss:ironheel': Ability(
    'Piston Barrage',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(6), Target.Random(Unit.Count(6))),
        Action.Damage(Unit.Mult(4), Target.All),
      ),
    ],
    Look.Rain(Colour.Orange),
  ),
  'boss:clownking': Ability(
    'Pie Face',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Throw(Prop.CreamPie, Flight.Stick(Unit.Seconds(2)), Unit.Mult(2), Target.Random(Unit.Count(2)), Action.Stun(Unit.Seconds(2), Target.Struck)).Blinds(Unit.Seconds(3)),
      ),
    ],
    Look.Burst(Colour.Pink),
  ),
  'boss:trex': Ability(
    'Extinction Roar',
    [
      Effect.Charged(
        Meter.Press,
        Action.Knock(Unit.Amount(1500), Target.All),
        Action.Damage(Unit.Mult(7), Target.All),
        Action.Slow(Unit.Percent(30), Unit.Seconds(4), Target.All),
      ),
    ],
    Look.Wind(Colour.Green),
  ),
  // (his furnace beam: a heat beam across the table that hits every foot and leaves them burning; it was the
  // Earthquake, a stamp and a stun, before the Colossus was remade as an iron boot with a furnace in his toe)
  'boss:colossus': Ability(
    'Furnace Blast',
    [
      Effect.Charged(
        Meter.Auto,
        Action.Damage(Unit.Mult(9), Target.All),
        Action.Burn(Unit.Mult(2), Unit.Seconds(4), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Fire(Colour.Orange),
  ),
  'boss:phantomking': Ability(
    'Possession',
    [
      Effect.Charged(
        Meter.Press,
        Action.Mark(Unit.Mult(2.2), Unit.Seconds(8), Target.All),
        Action.Damage(Unit.Mult(3), Target.All),
      ),
    ],
    Look.Ink(Colour.Purple),
  ),
  'boss:cosmiccroc': Ability(
    'Meteor Shower',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(8), Target.Random(Unit.Count(5))),
        Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.Random(Unit.Count(5))),
      ),
    ],
    Look.Rain(Colour.Orange),
  ),
  'boss:nonna': Ability(
    'Nonna\'s Slipper',
    [
      Effect.Every(
        Unit.Seconds(4),
        Action.Damage(Unit.Mult(4), Target.Toughest(Unit.Count(1))),
        Action.Stun(Unit.Seconds(1), Target.Toughest(Unit.Count(1))),
      ),
    ],
    Look.Burst(Colour.Red),
  ),
  'boss:gargoyle': Ability(
    'Stone Skin',
    [
      Effect.WaveStart(Action.Shield(Unit.Count(2), Target.EveryPizza)),
    ],
    Look.Heal(Colour.Silver),
  ),
  'boss:kraken': Ability(
    'Ink Burst',
    [
      Effect.Charged(
        Meter.Press,
        Action.Slow(Unit.Percent(60), Unit.Seconds(6), Target.All),
        Action.Damage(Unit.Mult(5), Target.All),
      ),
    ],
    Look.Ink(Colour.Purple),
  ),
  'boss:rinkqueen': Ability(
    'Triple Axel',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(5), Target.All),
        Action.Damage(Unit.Mult(5), Target.All),
        Action.Knock(Unit.Amount(900), Target.All),
      ),
    ],
    Look.Wind(Colour.Pink),
  ),
  'boss:yeti': Ability(
    'Avalanche',
    [
      Effect.Charged(
        Meter.Press,
        Action.Freeze(Unit.Seconds(3.5), Target.All),
        Action.Damage(Unit.Mult(6), Target.All),
      ),
    ],
    Look.Frost(Colour.White),
  ),
  'boss:headwaiter': Ability(
    'Silver Platter',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Damage(Unit.Mult(1.2), Target.Smacked(Unit.Px(140))),
        Action.Stun(Unit.Seconds(1.2), Target.Smacked()),
        Action.Tips(Unit.Amount(1)),
      ),
    ],
    Look.Burst(Colour.White),
  ),
  'boss:sweep': Ability(
    'Clean Sweep',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Knock(Unit.Amount(900), Target.Front(Unit.Count(4))),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(4))),
      ),
    ],
    Look.Wind(Colour.Brown),
  ),
  'boss:sandcastle': Ability(
    'Moat',
    [
      Effect.WaveStart(
        Action.Shield(Unit.Count(1), Target.EveryPizza),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Heal(Colour.Gold),
  ),
  'boss:shortorder': Ability(
    'Order Up!',
    [
      Effect.OnKill(
        Unit.Chance(40),
        Action.Damage(Unit.Mult(2), Target.Killed(Unit.Px(160))),
        Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.Killed(Unit.Px(160))),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'boss:iceskate': Ability(
    'Black Ice',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Freeze(Unit.Seconds(1.5), Target.Smacked(Unit.Px(140))),
      ),
    ],
    Look.Frost(Colour.Cyan),
  ),
  'boss:ufotoe': Ability(
    'Tractor Beam',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Knock(Unit.Amount(1200), Target.Front(Unit.Count(2))),
        Action.Stun(Unit.Seconds(1.5), Target.Front(Unit.Count(2))),
      ),
    ],
    Look.Zap(Colour.Green),
  ),
  'boss:doughboy': Ability(
    'Rising Dough',
    [
      Effect.Stat(
        Stat.RegenPerWave,
        Op.Add(Unit.PerWave(1)),
      ),
      Effect.Stat(
        Stat.ShrugChance,
        Op.Add(Unit.Chance(8)),
      ),
    ],
    Look.Heal(Colour.Dough),
  ),
  'boss:pigeonking': Ability(
    'Pigeon Army',
    [
      Effect.Every(
        Unit.Seconds(3.5),
        Action.Damage(Unit.Mult(2), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Rain(Colour.Pigeon),
  ),
  'boss:jellyfish': Ability(
    'Sting',
    [
      Effect.OnSmack(
        Unit.Chance(30),
        Action.Stun(Unit.Seconds(1), Target.Smacked(Unit.Px(150))),
        Action.Damage(Unit.Mult(0.8), Target.Smacked(Unit.Px(150))),
      ),
    ],
    Look.Zap(Colour.Pink),
  ),
  'boss:milkshake': Ability(
    'Brain Freeze',
    [
      Effect.Charged(
        Meter.Press,
        Action.Freeze(Unit.Seconds(3), Target.All),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(5), Target.All),
      ),
    ],
    Look.Frost(Colour.Pink),
  ),
  'boss:lumberjack': Ability(
    'Timber!',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(14), Target.Front(Unit.Count(3))).Knock(Unit.Amount(900)),
      ),
    ],
    Look.Slam(Colour.Brown),
  ),
  'boss:poltergeist': Ability(
    'Grave Shove',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Knock(Unit.Amount(800), Target.Random(Unit.Count(3))),
        Action.Damage(Unit.Mult(2.5), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Ink(Colour.Purple),
  ),

  // ——— The God Peel (src/game/peels.ts): its move and passive are in src/core/godMoves.ts ———
  'god:pizzagods': Signature(
    'Divine Feast',
    Move.DivineFeast,
    Unit.Mult(0.8),
    Look.Gold(Colour.Gold),
    Says.Move(MOVE_N.divineFeast, 'a golden peel sweeps down from the heavens. Every foot takes {hit}, is stunned for {stun} and burns ({burn} for {burnSec}); then every pizza gets a slice back (and {shields} shields, the first time each wave), and you get +{tips} tips').Passive('Pantheon', PASSIVE_N.pizzagods, 'every {every} it throws a projectile borrowed at random from the throwing peels, at double strength'),
  ),

  // ——— Feet ———
  'foot:bob': Ability(
    'Barefoot Basics',
    [
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(2)),
      ),
      Effect.Every(
        Unit.Seconds(5),
        Action.Throw(Prop.Toenail, Flight.Pierce, Unit.Mult(1.5), Target.Front(Unit.Count(1))),
      ),
    ],
    Look.Burst(Colour.Skin),
  ),
  'foot:patty': Ability(
    'Fresh Polish',
    [
      Effect.Stat(
        Stat.CritChance,
        Op.Add(Unit.Chance(8)),
      ),
      Effect.Every(
        Unit.Seconds(6),
        Action.Throw(Prop.Polish, Flight.Stick(Unit.Seconds(4)), Unit.Mult(1), Target.Toughest(Unit.Count(1)), Action.Mark(Unit.Mult(1.5), Unit.Seconds(4), Target.Struck)),
      ),
    ],
    Look.Burst(Colour.Pink),
  ),
  'foot:sock': Ability(
    'Soggy Socks',
    [
      Effect.OnSmack(
        Unit.Chance(30),
        Action.Slow(Unit.Percent(35), Unit.Seconds(2.5), Target.Smacked(Unit.Px(130))),
      ),
    ],
    Look.Wind(Colour.Cotton),
  ),
  'foot:baby': Ability(
    'Tiny Tantrum',
    [
      Effect.Every(
        Unit.Seconds(4),
        Action.Throw(Prop.Rattle, Flight.Bounce(Unit.Mult(1.5)), Unit.Mult(1.5), Target.Random(Unit.Count(2))),
      ),
    ],
    Look.Burst(Colour.Pink),
  ),
  'foot:flipflop': Ability(
    'Flip-Flop Slap',
    [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Damage(Unit.Mult(1), Target.Smacked()),
        Action.Damage(Unit.Mult(1), Target.Smacked()),
      ),
    ],
    Look.Burst(Colour.Cyan),
  ),
  'foot:tina': Ability(
    'Little Piggies',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(1.4), Target.Random(Unit.Count(5))),
      ),
    ],
    Look.Rain(Colour.Pink),
  ),
  'foot:harold': Ability(
    'Hair Trigger',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.Smacked(Unit.Px(140))),
      ),
    ],
    Look.Fire(Colour.Brown),
  ),
  'foot:sneaker': Ability(
    'Fresh Kicks',
    [
      Effect.OnKill(
        Unit.Chance(30),
        Action.Damage(Unit.Mult(1.5), Target.Killed(Unit.Px(160))),
      ),
    ],
    Look.Burst(Colour.Red),
  ),
  'foot:stan': Ability(
    'Stink Cloud',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Damage(Unit.Mult(2), Target.NearPeel(Unit.Px(260))),
        Action.Slow(Unit.Percent(25), Unit.Seconds(2), Target.NearPeel(Unit.Px(260))),
      ),
    ],
    Look.Ink(Colour.Green),
  ),
  'foot:bella': Ability(
    'Pirouette',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(6), Target.All),
        Action.Knock(Unit.Amount(900), Target.All),
      ),
    ],
    Look.Wind(Colour.Pink),
  ),
  'foot:boot': Ability(
    'Steel Toe',
    [
      Effect.Stat(
        Stat.Knockback,
        Op.Add(Unit.Px(120)),
      ),
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(1)),
      ),
    ],
    Look.Burst(Colour.Gunmetal),
  ),
  'foot:cowboy': Ability(
    'Lasso',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Throw(Prop.Lasso, Flight.Bounce(Hit.None), Hit.None, Target.Front(Unit.Count(1)), Action.Stun(Unit.Seconds(2), Target.Struck)).Ties(Unit.Seconds(2)),
      ),
    ],
    Look.Wind(Colour.Brown),
  ),
  'foot:skate': Ability(
    'Cold Shoulder',
    [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Freeze(Unit.Seconds(1.2), Target.Smacked()),
      ),
    ],
    Look.Frost(Colour.Cyan),
  ),
  'foot:flipper': Ability(
    'Bubble Net',
    [
      Effect.Charged(
        Meter.Press,
        Action.Slow(Unit.Percent(50), Unit.Seconds(5), Target.All),
        Action.Damage(Unit.Mult(4), Target.All),
      ),
    ],
    Look.Wind(Colour.Cyan),
  ),
  'foot:clown': Ability(
    'Honk!',
    [
      Effect.Charged(
        Meter.Press,
        Action.Stun(Unit.Seconds(3), Target.All),
      ).Speed(Unit.Mult(1.1)),
    ],
    Look.Burst(Colour.Pink),
  ),
  'foot:ghost': Ability(
    'Spooky',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Mark(Unit.Mult(1.6), Unit.Seconds(4), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Ink(Colour.Purple),
  ),
  // Zombie Outbreak: all of it is the zombie perk (src/core/outbreak.ts), so no effects of its own
  'foot:zombie': Outbreak('Zombie Outbreak', Look.Ink(Colour.Green)),
  'foot:robo': Ability(
    'Laser Grid',
    [
      Effect.Every(
        Unit.Seconds(4),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Zap(Colour.Red),
  ),
  'foot:lava': Ability(
    'Magma Trail',
    [
      Effect.OnSmack(
        Unit.Chance(35),
        Action.Burn(Unit.Mult(1.5), Unit.Seconds(3), Target.Smacked(Unit.Px(120))),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'foot:mitosis': Ability(
    'Seeing Double',
    [
      Effect.Stat(
        Stat.DoubleChance,
        Op.Add(Unit.Chance(12)),
      ),
    ],
    Look.Burst(Colour.Green),
  ),
  'foot:sasha': Ability(
    'Stiletto',
    [
      Effect.OnSmack(
        Unit.Chance(35),
        Action.Execute(Unit.Percent(30), Target.Smacked()),
      ),
    ],
    Look.Burst(Colour.Red),
  ),
  'foot:bunny': Ability(
    'Hop Along',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Knock(Unit.Amount(900), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Wind(Colour.Pink),
  ),
  'foot:rita': Ability(
    'Roller Disco',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(5), Target.All),
        Action.Slow(Unit.Percent(30), Unit.Seconds(4), Target.All),
        Action.Tips(Unit.Amount(10)),
      ),
    ],
    Look.Wind(Colour.Pink),
  ),
  'foot:gus': Ability(
    'Shield Wall',
    [
      Effect.WaveStart(Action.Shield(Unit.Count(2), Target.WeakestPizza)),
    ],
    Look.Heal(Colour.Gold),
  ),
  'foot:clyde': Ability(
    'Clog Dance',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Damage(Unit.Mult(2.5), Target.NearPeel(Unit.Px(240))),
        Action.Stun(Unit.Seconds(0.6), Target.NearPeel(Unit.Px(240))),
      ),
    ],
    Look.Burst(Colour.Brown),
  ),
  'foot:wendy': Ability(
    'Puddle Jump',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Slow(Unit.Percent(40), Unit.Seconds(2), Target.Smacked(Unit.Px(160))),
        Action.Knock(Unit.Amount(400), Target.Smacked(Unit.Px(160))),
      ),
    ],
    Look.Wind(Colour.Gold),
  ),
  'foot:moe': Ability(
    'Moonwalk',
    [
      Effect.Charged(
        Meter.Press,
        Action.Knock(Unit.Amount(1600), Target.All),
        Action.Damage(Unit.Mult(4), Target.All),
      ).Speed(Unit.Mult(1.1)),
    ],
    Look.Wind(Colour.White),
  ),
  'foot:stompalot': Ability(
    'Knight Charge',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(10), Target.Front(Unit.Count(4))).Knock(Unit.Amount(1000)),
      ),
    ],
    Look.Slam(Colour.Gunmetal),
  ),
  'foot:jingle': Ability(
    'Jingle Bells',
    [
      Effect.WaveStart(
        Action.Tips(Unit.Amount(12)),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Gold(Colour.Green),
  ),
  'foot:pete': Ability(
    'Walk the Plank',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Throw(Prop.Cannonball, Flight.Explode(Unit.Px(160), Unit.Mult(2)), Unit.Mult(6), Target.Toughest(Unit.Count(1))).Knock(Unit.Amount(1000)),
      ),
    ],
    Look.Burst(Colour.Brown),
  ),
  'foot:dino': Ability(
    'Jurassic Stomp',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(8), Target.All),
        Action.Stun(Unit.Seconds(1), Target.All),
      ),
    ],
    Look.Slam(Colour.Green),
  ),
  'foot:xeno': Ability(
    'Abduction',
    [
      Effect.Every(
        Unit.Seconds(9),
        Action.Damage(Unit.Mult(8), Target.Front(Unit.Count(1))),
        Action.Knock(Unit.Amount(1400), Target.Front(Unit.Count(1))),
      ),
    ],
    Look.Zap(Colour.Green),
  ),
  'foot:mummy': Ability(
    'Wrapped Up',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Stun(Unit.Seconds(1.5), Target.Smacked()),
      ),
    ],
    Look.Burst(Colour.Linen),
  ),
  'foot:bill': Ability(
    'Plaster Cast',
    [
      Effect.Stat(
        Stat.ShrugChance,
        Op.Add(Unit.Chance(10)),
      ),
    ],
    Look.Heal(Colour.White),
  ),
  'foot:dad': Ability(
    'Dad Joke',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Stun(Unit.Seconds(1.5), Target.All),
      ),
    ],
    Look.Burst(Colour.Khaki),
  ),
  'foot:tappy': Ability(
    'Tap Routine',
    [
      Effect.Every(
        Unit.Seconds(2),
        Action.Damage(Unit.Mult(1.2), Target.NearPeel(Unit.Px(180))),
      ),
    ],
    Look.Burst(Colour.Gold),
  ),
  'foot:disco': Ability(
    'Disco Fever',
    [
      Effect.Charged(
        Meter.Press,
        Action.Stun(Unit.Seconds(2), Target.All),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(5), Target.All),
      ),
    ],
    Look.Zap(Colour.Pink),
  ),
  'foot:striker': Ability(
    'Penalty Kick',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Throw(Prop.Football, Flight.Ricochet(Unit.Mult(2.5)), Unit.Mult(5), Target.Front(Unit.Count(1))).Knock(Unit.Amount(1300)),
      ),
    ],
    Look.Burst(Colour.White),
  ),
  'foot:quack': Ability(
    'Duck and Cover',
    [
      Effect.OnStomp(Action.Shield(Unit.Count(1), Target.WeakestPizza).EveryNth(Unit.Count(2))),
      Effect.Every(
        Unit.Seconds(6),
        Action.Throw(Prop.Duck, Flight.Lob, Unit.Mult(1), Target.Random(Unit.Count(1)), Action.Stun(Unit.Seconds(1), Target.Struck)),
      ),
    ],
    Look.Heal(Colour.Gold),
  ),
  'foot:wally': Ability(
    'Full Moon',
    [
      Effect.OnKill(
        Unit.Chance(30),
        Action.Damage(Unit.Mult(2.5), Target.Killed(Unit.Px(200))),
      ),
    ],
    Look.Burst(Colour.Brown),
  ),
  'foot:tony': Ability(
    'Tough Ink',
    [
      Effect.Stat(
        Stat.BigHurt,
        Op.Add(Unit.Percent(25)),
      ),
    ],
    Look.Burst(Colour.Blue),
  ),
  'foot:clara': Ability(
    'Fumble',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Throw(Prop.Clutter, Flight.Lob, Unit.Mult(3), Target.Random(Unit.Count(2))).Knock(Unit.Amount(600)),
      ),
    ],
    Look.Burst(Colour.Pink),
  ),
  'foot:arthur': Ability(
    'Argyle Armour',
    [
      Effect.WaveStart(Action.Shield(Unit.Count(1), Target.EveryPizza)),
    ],
    Look.Heal(Colour.Purple),
  ),
  'foot:sue': Ability(
    'Sunburn',
    [
      Effect.OnSmack(
        Unit.Chance(30),
        Action.Burn(Unit.Mult(1.3), Unit.Seconds(4), Target.Smacked()),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'foot:fred': Ability(
    'Frostbite',
    [
      Effect.OnSmack(
        Unit.Chance(30),
        Action.Slow(Unit.Percent(50), Unit.Seconds(3), Target.Smacked(Unit.Px(140))),
      ),
    ],
    Look.Frost(Colour.Cyan),
  ),
  'foot:golden': Ability(
    'Gold Rush',
    [
      Effect.Stat(
        Stat.CoinMult,
        Op.Add(Unit.Percent(25)),
      ),
      Effect.Stat(
        Stat.GoldenTouch,
        Op.Add(Unit.Chance(3)),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'foot:waiter': Ability(
    'Table Service',
    [
      Effect.Every(
        Unit.Seconds(10),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
      ),
      Effect.Every(
        Unit.Seconds(7),
        Action.Throw(Prop.Plate, Flight.Ricochet(Unit.Mult(2), Unit.Mult(2)), Unit.Mult(2), Target.Random(Unit.Count(1))),
      ),
    ],
    Look.Heal(Colour.White),
  ),
  // Delivery Del (the Head Waiter's runner): a covered dish flung like the Head Waiter's tray, out to the toughest foot
  // and back like a batted tray (plain hits: nothing elemental, as his boots shrug that off)
  'foot:deliverywaiter': Ability(
    'Room Service',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Throw(Prop.Cloche, Flight.Boomerang(Unit.Mult(2)), Unit.Mult(4), Target.Toughest(Unit.Count(1))),
      ),
    ],
    Look.Burst(Colour.White),
  ),
  'foot:garlicgary': Ability(
    'Garlic Aura',
    [
      Effect.Stat(
        Stat.GarlicDps,
        Op.Add(Unit.Amount(8)),
      ),
    ],
    Look.Ink(Colour.Green),
  ),
  'foot:espresso': Ability(
    'Double Shot',
    [
      Effect.Stat(
        Stat.SuperGain,
        Op.Add(Unit.Percent(40)),
      ),
      Effect.Stat(
        Stat.DoubleChance,
        Op.Add(Unit.Chance(5)),
      ),
    ],
    Look.Burst(Colour.Brown),
  ),
  'foot:saucysal': Ability(
    'Sauce Splash',
    [
      Effect.OnKill(
        Unit.Chance(40),
        Action.Damage(Unit.Mult(1.6), Target.Killed(Unit.Px(170))),
        Action.Slow(Unit.Percent(25), Unit.Seconds(2), Target.Killed(Unit.Px(170))),
      ),
    ],
    Look.Burst(Colour.Red),
  ),
  'foot:antenna': Ability(
    'Signal Boost',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Chain(Unit.Mult(1.5), Unit.Count(4), Target.Random(Unit.Count(1))),
      ),
    ],
    Look.Zap(Colour.Cyan),
  ),
  'foot:parkour': Ability(
    'Free Running',
    [
      Effect.Stat(
        Stat.Radius,
        Op.Add(Unit.Px(8)),
      ),
    ],
    Look.Wind(Colour.Orange),
  ),
  'foot:sandy': Ability(
    'Sand Trap',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Slow(Unit.Percent(50), Unit.Seconds(3), Target.NearPizzas(Unit.Px(220))),
        Action.Damage(Unit.Mult(1.5), Target.NearPizzas(Unit.Px(220))),
      ),
    ],
    Look.Wind(Colour.Gold),
  ),
  'foot:seaweed': Ability(
    'Tangled',
    [
      Effect.OnSmack(
        Unit.Chance(30),
        Action.Slow(Unit.Percent(60), Unit.Seconds(2), Target.Smacked(Unit.Px(140))),
        Action.Damage(Unit.Mult(0.8), Target.Smacked(Unit.Px(140))),
      ),
    ],
    Look.Ink(Colour.Green),
  ),
  'foot:coconut': Ability(
    'Coconut Drop',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Throw(Prop.Coconut, Flight.Lob, Unit.Mult(4), Target.Random(Unit.Count(1)), Action.Stun(Unit.Seconds(1.2), Target.Struck)),
      ),
    ],
    Look.Burst(Colour.Brown),
  ),
  'foot:tidepool': Ability(
    'Rock Pool',
    [
      Effect.WaveStart(Action.Heal(Unit.Count(1), Target.EveryPizza)),
    ],
    Look.Heal(Colour.Cyan),
  ),
  'foot:riot': Ability(
    'Riot Shield',
    [
      Effect.OnStomp(
        Action.Damage(Unit.Mult(3), Target.Stomper()),
        Action.Knock(Unit.Amount(1000), Target.Stomper()),
      ),
    ],
    Look.Burst(Colour.Gunmetal),
  ),
  'foot:waffle': Ability(
    'Waffle Iron',
    [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Damage(Unit.Mult(1.5), Target.Smacked()),
        Action.Mark(Unit.Mult(1.3), Unit.Seconds(3), Target.Smacked()),
      ),
    ],
    Look.Burst(Colour.Gold),
  ),
  'foot:ketchup': Ability(
    'Ketchup Squirt',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(2))),
        Action.Slow(Unit.Percent(30), Unit.Seconds(2), Target.Front(Unit.Count(2))),
      ),
    ],
    Look.Ink(Colour.Red),
  ),
  'foot:frycook': Ability(
    'Deep Fryer',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Burn(Unit.Mult(1.5), Unit.Seconds(4), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'foot:moose': Ability(
    'Antler Charge',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(9), Target.Front(Unit.Count(4))).Knock(Unit.Amount(1200)),
      ),
    ],
    Look.Slam(Colour.Brown),
  ),
  'foot:hottub': Ability(
    'Hot Tub Time',
    [
      Effect.WaveStart(
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
        Action.Freshen(Unit.Count(1), Target.EveryPizza),
      ),
    ],
    Look.Heal(Colour.Cyan),
  ),
  'foot:fireside': Ability(
    'Campfire',
    [
      Effect.Stat(
        Stat.BurnDps,
        Op.Add(Unit.Amount(6)),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'foot:magnet': Ability(
    'Magnetic Field',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(2), Target.NearPeel(Unit.Px(300))),
        Action.Slow(Unit.Percent(50), Unit.Seconds(2), Target.NearPeel(Unit.Px(300))),
      ),
    ],
    Look.Zap(Colour.Red),
  ),
  'foot:gravity': Ability(
    'Gravity Well',
    [
      Effect.Charged(
        Meter.Press,
        Action.Stun(Unit.Seconds(2), Target.All),
        Action.Damage(Unit.Mult(4), Target.All),
        Action.Slow(Unit.Percent(30), Unit.Seconds(3), Target.All),
      ),
    ],
    Look.Wind(Colour.Purple),
  ),
  'foot:alienal': Ability(
    'Probe',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Mark(Unit.Mult(1.8), Unit.Seconds(5), Target.Toughest(Unit.Count(2))),
      ),
    ],
    Look.Zap(Colour.Green),
  ),
  'foot:robosock': Ability(
    'Overclock',
    [
      Effect.Stat(
        Stat.ChainChance,
        Op.Add(Unit.Chance(12)),
      ),
    ],
    Look.Zap(Colour.Cyan),
  ),
  'foot:comet': Ability(
    'Comet Tail',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(9), Target.Random(Unit.Count(4))),
        Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.Random(Unit.Count(4))),
      ),
    ],
    Look.Rain(Colour.Orange),
  ),
  'foot:rover': Ability(
    'Survey Laser',
    [
      Effect.Every(
        Unit.Seconds(4),
        Action.Damage(Unit.Mult(2.5), Target.Toughest(Unit.Count(1))),
      ),
    ],
    Look.Zap(Colour.Red),
  ),
  'foot:starlight': Ability(
    'Star Wish',
    [
      Effect.OnKill(
        Unit.Chance(30),
        Action.Tips(Unit.Amount(2)),
        Action.Damage(Unit.Mult(1), Target.Random(Unit.Count(2))),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'foot:thief': Ability(
    'Pickpocket',
    [
      Effect.OnSmack(
        Unit.Chance(15),
        Action.Tips(Unit.Amount(1)),
      ),
      Effect.Every(
        Unit.Seconds(5),
        Action.Throw(Prop.Coin, Flight.Straight, Unit.Mult(2), Target.Random(Unit.Count(1)), Action.Tips(Unit.Amount(2))),
      ),
    ],
    Look.Gold(Colour.Purple),
  ),
  'foot:fruitfly': Ability(
    'Swarm',
    [
      Effect.Every(
        Unit.Seconds(3),
        Action.Damage(Unit.Mult(1), Target.Random(Unit.Count(5))),
      ),
    ],
    Look.Rain(Colour.Green),
  ),
  'foot:doughtoes': Ability(
    'Proving Drawer',
    [
      Effect.Stat(
        Stat.RegenPerWave,
        Op.Add(Unit.PerWave(1)),
      ),
      Effect.Every(
        Unit.Seconds(6),
        Action.Throw(Prop.Dough, Flight.Stick(Unit.Seconds(3)), Unit.Mult(1), Target.Front(Unit.Count(1)), Action.Slow(Unit.Percent(40), Unit.Seconds(3), Target.Struck)),
      ),
    ],
    Look.Heal(Colour.Dough),
  ),
  'foot:pigeon': Ability(
    'Pigeon Dive',
    [
      Effect.Every(
        Unit.Seconds(4),
        Action.Damage(Unit.Mult(2.5), Target.Front(Unit.Count(1))),
      ),
    ],
    Look.Rain(Colour.Pigeon),
  ),
  'foot:chimney': Ability(
    'Chimney Drop',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Damage(Unit.Mult(3), Target.Random(Unit.Count(2))),
        Action.Stun(Unit.Seconds(1), Target.Random(Unit.Count(2))),
      ),
    ],
    Look.Rain(Colour.Brown),
  ),
  'foot:rainy': Ability(
    'Downpour',
    [
      Effect.Charged(
        Meter.Press,
        Action.Slow(Unit.Percent(50), Unit.Seconds(6), Target.All),
        Action.Damage(Unit.Mult(3), Target.All),
      ),
    ],
    Look.Rain(Colour.Blue),
  ),
  // Act 4's own new feet (src/content/feet/act4.ts)
  // a smack now and then tenderises the foot: it takes more from everything for a while, and the mallet comes down again
  'foot:meatmallet': Ability(
    'Tenderiser',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(4), Target.Smacked()),
        Action.Damage(Unit.Mult(1.5), Target.Smacked()),
      ),
    ],
    Look.Slam(Colour.Silver),
  ),
  // the hot pan comes out of the oven: the toughest foot is set burning and two others singed
  'foot:ovenmitt': Ability(
    'Hot Pan',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Burn(Unit.Mult(2.5), Unit.Seconds(4), Target.Toughest(Unit.Count(1))),
        Action.Burn(Unit.Mult(1.2), Unit.Seconds(3), Target.Random(Unit.Count(2))),
      ),
    ],
    Look.Fire(Colour.Scarlet),
  ),
  // the reek rolls over the whole table: every foot staggers, slowed, and the front ones gag
  'foot:cheeseclog': Ability(
    'Ripe Rind',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Slow(Unit.Percent(35), Unit.Seconds(3), Target.All),
        Action.Stun(Unit.Seconds(0.6), Target.Front(Unit.Count(2))),
      ),
    ],
    Look.Ink(Colour.Lime),
  ),
  // a kill may bring a delivery: tips for the table, and the next parcel lands on another foot
  'foot:courier': Ability(
    'Express Delivery',
    [
      Effect.OnKill(
        Unit.Chance(35),
        Action.Tips(Unit.Amount(2)),
        Action.Damage(Unit.Mult(1.5), Target.Random(Unit.Count(1))),
      ),
    ],
    Look.Wind(Colour.Tawny),
  ),
  // he lights the lamps: every foot shows up in the light and takes more, and the front two are dazzled
  'foot:lamplighter': Ability(
    'Lamps Are Lit',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Mark(Unit.Mult(1.3), Unit.Seconds(4), Target.All),
        Action.Stun(Unit.Seconds(0.6), Target.Front(Unit.Count(2))),
      ),
    ],
    Look.Gold(Colour.Amber),
  ),
  // Act 7's own new feet (src/content/feet/act7.ts)
  // a red blur round the table: four quick hits on four feet, faster than the eye can follow
  'foot:speedster': Ability(
    'Red Blur',
    [
      Effect.Every(
        Unit.Seconds(4),
        Action.Damage(Unit.Mult(1.2), Target.Random(Unit.Count(4))),
      ),
    ],
    Look.Wind(Colour.Crimson),
  ),
  // the sidekick's satchel of plasters: your weakest pizza is patched up now and then
  'foot:sidekick': Ability(
    'Patch Job',
    [
      Effect.Every(
        Unit.Seconds(12),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Heal(Colour.Green),
  ),
  // a smack sets the pack on: now and then three more feet are clawed
  'foot:outrunner': Ability(
    'Pour In',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Damage(Unit.Mult(1), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Wind(Colour.Ash),
  ),
  // a volley from the blaster: bolts at two feet on a steady beat
  'foot:chitoeri': Ability(
    'Blaster Volley',
    [
      Effect.Every(
        Unit.Seconds(4),
        Action.Throw(Prop.Bolt, Flight.Straight, Unit.Mult(1.6), Target.Random(Unit.Count(2))),
      ),
    ],
    Look.Zap(Colour.Cyan),
  ),
  // its mind takes hold of the front of the crowd: thrown back up and held a moment
  'foot:ebonytoe': Ability(
    'Telekinesis',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Knock(Unit.Amount(900), Target.Front(Unit.Count(3))),
        Action.Stun(Unit.Seconds(0.8), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Ink(Colour.Violet),
  ),
  // the brute's hammer: a smack now and then comes down twice as hard, and dazes
  'foot:obsidian': Ability(
    'Glass Hammer',
    [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Damage(Unit.Mult(2.5), Target.Smacked()),
        Action.Stun(Unit.Seconds(1), Target.Smacked()),
      ),
    ],
    Look.Slam(Colour.Void),
  ),
  // the themed feet's last batch (src/content/feet/extras.ts)
  // the pack picks out the biggest foot: the killing claw strikes it, and two more are nipped
  'foot:raptor': Ability(
    'Sickle Claw',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(2.5), Target.Toughest(Unit.Count(1))),
        Action.Damage(Unit.Mult(1), Target.Random(Unit.Count(2))),
      ),
    ],
    Look.Wind(Colour.Tawny),
  ),
  // the flock dive-bombs the front of the crowd, and now and then a kill drops a chip (a tip)
  'foot:gull': Ability(
    'Squabble',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(1.5), Target.Front(Unit.Count(3))),
        Action.Knock(Unit.Amount(500), Target.Front(Unit.Count(3))),
      ),
      Effect.OnKill(
        Unit.Chance(20),
        Action.Tips(Unit.Amount(1)),
      ),
    ],
    Look.Rain(Colour.White),
  ),
  // the flock belly-slides along the front: the feet there are bowled and slip about
  'foot:penguin': Ability(
    'Belly Slide',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Damage(Unit.Mult(1.5), Target.Front(Unit.Count(3))),
        Action.Slow(Unit.Percent(35), Unit.Seconds(2.5), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Frost(Colour.Ice),
  ),
  // the gorgon's curse in your peel: now and then a smack sets the foot like stone, frozen and brittle
  'foot:petrified': Ability(
    'Marble Curse',
    [
      Effect.OnSmack(
        Unit.Chance(15),
        Action.Freeze(Unit.Seconds(1.5), Target.Smacked()),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(3), Target.Smacked()),
      ),
    ],
    Look.Slam(Colour.Stone),
  ),
  // a smack passes straight through, on into the feet beyond (a chain); the dead pay their coin now and then
  'foot:shade': Ability(
    'Pass Through',
    [
      Effect.OnSmack(
        Unit.Chance(30),
        Action.Chain(Unit.Mult(1.25), Unit.Count(3), Target.Smacked()),
      ),
      Effect.OnKill(
        Unit.Chance(20),
        Action.Tips(Unit.Amount(1)),
      ),
    ],
    Look.Ink(Colour.Wraith),
  ),
  'foot:gymbro': Ability(
    'Gains',
    [
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(3)),
      ),
      Effect.Every(
        Unit.Seconds(8),
        Action.Throw(Prop.Dumbbell, Flight.Lob, Unit.Mult(4), Target.Toughest(Unit.Count(1)), Action.Stun(Unit.Seconds(1.2), Target.Struck)),
      ),
    ],
    Look.Burst(Colour.Red),
  ),
  'foot:crabby': Ability(
    'Pinch',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Stun(Unit.Seconds(1), Target.Smacked()),
        Action.Damage(Unit.Mult(0.8), Target.Smacked()),
      ),
    ],
    Look.Burst(Colour.Red),
  ),
  'foot:lifeguard': Ability(
    'Rescue',
    [
      Effect.OnStomp(Action.Heal(Unit.Count(1), Target.WeakestPizza)),
      Effect.Every(
        Unit.Seconds(8),
        Action.Throw(Prop.Ring, Flight.Stick(Unit.Seconds(3)), Hit.None, Target.Front(Unit.Count(1)), Action.Slow(Unit.Percent(50), Unit.Seconds(3), Target.Struck)),
      ),
    ],
    Look.Heal(Colour.Red),
  ),
  'foot:surfsully': Ability(
    'Hang Ten',
    [
      Effect.Charged(
        Meter.Press,
        Action.Knock(Unit.Amount(1300), Target.All),
        Action.Damage(Unit.Mult(5), Target.All),
      ),
    ],
    Look.Wind(Colour.Cyan),
  ),
  'foot:pogo': Ability(
    'Boing!',
    [
      Effect.OnSmack(
        Unit.Chance(30),
        Action.Knock(Unit.Amount(700), Target.Smacked(Unit.Px(150))),
      ),
    ],
    Look.Wind(Colour.Pink),
  ),
  'foot:graffiti': Ability(
    'Tagged',
    [
      Effect.OnSmack(
        Unit.Chance(30),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(4), Target.Smacked()),
      ),
    ],
    Look.Ink(Colour.Pink),
  ),
  'foot:bowling': Ability(
    'Strike!',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Throw(Prop.Bowling, Flight.Roll(Unit.Px(100)), Unit.Mult(4), Target.Front(Unit.Count(1))).Knock(Unit.Amount(700)),
      ),
    ],
    Look.Burst(Colour.Blue),
  ),
  'foot:jukebox': Ability(
    'Drop the Beat',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Damage(Unit.Mult(3), Target.All),
      ),
    ],
    Look.Zap(Colour.Pink),
  ),
  'foot:skateboard': Ability(
    'Kickflip',
    [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Throw(Prop.Skateboard, Flight.Ricochet(Unit.Mult(2)), Unit.Mult(2), Target.Smacked()),
      ),
    ],
    Look.Burst(Colour.Orange),
  ),
  'foot:snowshoe': Ability(
    'Snowdrift',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Slow(Unit.Percent(45), Unit.Seconds(3), Target.All),
      ),
    ],
    Look.Frost(Colour.White),
  ),
  'foot:hiking': Ability(
    'Trailblazer',
    [
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(1)),
      ),
      Effect.Stat(
        Stat.BossDmg,
        Op.Add(Unit.Percent(15)),
      ),
    ],
    Look.Burst(Colour.Brown),
  ),
  'foot:skier': Ability(
    'Downhill',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(7), Target.Front(Unit.Count(5))).Knock(Unit.Amount(1000)),
        Action.Slow(Unit.Percent(30), Unit.Seconds(3), Target.All),
      ),
    ],
    Look.Wind(Colour.White),
  ),
  'foot:mime': Ability(
    'Invisible Wall',
    [
      Effect.WaveStart(Action.Shield(Unit.Count(3), Target.WeakestPizza)),
    ],
    Look.Heal(Colour.White),
  ),
  'foot:neon': Ability(
    'Glow Up',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Mark(Unit.Mult(1.4), Unit.Seconds(4), Target.All),
      ),
    ],
    Look.Zap(Colour.Pink),
  ),
  'foot:crusty': Ability(
    'Crust Lust',
    [
      Effect.OnKill(
        Unit.Chance(8),
        Action.Tips(Unit.Amount(5)),
      ),
      Effect.OnKill(
        Unit.Chance(30),
        Action.Throw(Prop.Crust, Flight.Lob, Unit.Mult(3), Target.Random(Unit.Count(1))),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'foot:mimic': Ability(
    'Surprise!',
    [
      Effect.OnKill(
        Unit.Chance(25),
        Action.Damage(Unit.Mult(3), Target.Killed(Unit.Px(220))),
      ),
    ],
    Look.Burst(Colour.Brown),
  ),
  'foot:blacksmith': Ability(
    'Anvil Drop',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Damage(Unit.Mult(4), Target.Toughest(Unit.Count(1))),
        Action.Stun(Unit.Seconds(1), Target.Toughest(Unit.Count(1))),
      ),
    ],
    Look.Rain(Colour.Iron),
  ),
  'foot:gargoylet': Ability(
    'Petrify',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Stun(Unit.Seconds(1.2), Target.Smacked()),
        Action.Mark(Unit.Mult(1.3), Unit.Seconds(3), Target.Smacked()),
      ),
    ],
    Look.Burst(Colour.Stone),
  ),
  'foot:batfeet': Ability(
    'Night Swoop',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(1))),
        Action.Stun(Unit.Seconds(1), Target.Front(Unit.Count(1))),
      ),
    ],
    Look.Rain(Colour.Purple),
  ),
  'foot:spidersocks': Ability(
    'Web Shot',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Slow(Unit.Percent(60), Unit.Seconds(2.5), Target.Smacked()),
      ),
    ],
    Look.Ink(Colour.White),
  ),
  // the Kratos Peel's feet (src/content/feet/gods.ts)
  'foot:elephant': Ability(
    'Elephant Stomp',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Damage(Unit.Mult(3), Target.Front(Unit.Count(3))).Knock(Unit.Amount(1100)),
      ),
    ],
    Look.Slam(Colour.Ash),
  ),
  // its late-wave +25% is a passive in src/core/godMoves.ts
  'foot:spartan': Ability(
    'Phalanx',
    [
      Effect.WaveStart(Action.Shield(Unit.Count(1), Target.WeakestPizza)),
    ],
    Look.Heal(Colour.Bronze),
  ).Also(PASSIVE_N.spartan, 'when only {left} of the wave’s feet are left, {dmg} damage'),
  // the Persian army (src/content/feet/persians.ts)
  'foot:immortal': Ability(
    'Ten Thousand',
    [
      Effect.OnKill(
        Unit.Chance(25),
        Action.Damage(Unit.Mult(2.5), Target.Front(Unit.Count(1))),
        Action.Mark(Unit.Mult(1.3), Unit.Seconds(3), Target.Front(Unit.Count(1))),
      ),
    ],
    Look.Ink(Colour.Plum),
  ),
  'foot:archer': Ability(
    'Arrow Storm',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Throw(Prop.Arrow, Flight.Straight, Unit.Mult(1.5), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Rain(Colour.Amber),
  ),
  'foot:cavalry': Ability(
    'Cavalry Charge',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Damage(Unit.Mult(2.5), Target.Front(Unit.Count(3))).Knock(Unit.Amount(900)),
        Action.Stun(Unit.Seconds(0.6), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Wind(Colour.Leather),
  ),
  'foot:chariot': Ability(
    'Scythed Wheel',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Throw(Prop.WheelCutter, Flight.Roll(Unit.Px(100)), Unit.Mult(3), Target.Front(Unit.Count(1))),
      ),
    ],
    Look.Burst(Colour.Bronze),
  ),
  'foot:satrap': Ability(
    'Royal Treasury',
    [
      Effect.Stat(
        Stat.CoinMult,
        Op.Add(Unit.Percent(12)),
      ),
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(1)),
      ),
    ],
    Look.Gold(Colour.Coin),
  ),

  // ——— Pizzas ———
  'pizza:margherita': Ability(
    'Classic Crust',
    [
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(1.5)),
      ),
      Effect.Every(
        Unit.Seconds(6),
        Action.Throw(Prop.Tomato, Flight.Bounce(Unit.Mult(1.5), Unit.Mult(1)), Unit.Mult(2), Target.Random(Unit.Count(1))),
      ),
    ],
    Look.Burst(Colour.Red),
  ),
  'pizza:pepperoni': Ability(
    'Pepperoni Rain',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(2), Target.Random(Unit.Count(4))),
      ),
    ],
    Look.Rain(Colour.Red),
  ),
  'pizza:funghi': Ability(
    'Spore Cloud',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Stun(Unit.Seconds(1.2), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Ink(Colour.Brown),
  ),
  'pizza:hawaiian': Ability(
    'Pineapple Express',
    [
      Effect.OnKill(
        Unit.Chance(30),
        Action.Damage(Unit.Mult(2.5), Target.Killed(Unit.Px(200))),
      ),
      Effect.Every(
        Unit.Seconds(7),
        Action.Throw(Prop.Pineapple, Flight.Roll(Unit.Px(90)), Unit.Mult(1.5), Target.Front(Unit.Count(1))),
      ),
    ],
    Look.Burst(Colour.Gold),
  ),
  'pizza:veggie': Ability(
    'Garden Patch',
    [
      Effect.WaveStart(Action.Heal(Unit.Count(1), Target.EveryPizza)),
    ],
    Look.Heal(Colour.Green),
  ),
  'pizza:formaggi': Ability(
    'Cheese Pull',
    [
      Effect.OnSmack(
        Unit.Chance(30),
        Action.Slow(Unit.Percent(40), Unit.Seconds(3), Target.Smacked(Unit.Px(150))),
      ),
    ],
    Look.Wind(Colour.Gold),
  ),
  'pizza:diavola': Ability(
    'Devil’s Heat',
    [
      Effect.OnSmack(
        Unit.Chance(35),
        Action.Burn(Unit.Mult(1.5), Unit.Seconds(3), Target.Smacked()),
      ),
    ],
    Look.Fire(Colour.Red),
  ),
  'pizza:bbq': Ability(
    'Smokehouse',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Burn(Unit.Mult(1), Unit.Seconds(4), Target.All),
      ),
    ],
    Look.Fire(Colour.Brown),
  ),
  'pizza:meat': Ability(
    'Meat Sweats',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(8), Target.All).Knock(Unit.Amount(1000)),
        Action.Burn(Unit.Mult(0.6), Unit.Seconds(3), Target.All),
      ),
    ],
    Look.Slam(Colour.Red),
  ),
  'pizza:pesto': Ability(
    'Basil Breeze',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Slow(Unit.Percent(30), Unit.Seconds(3), Target.All),
      ),
    ],
    Look.Wind(Colour.Green),
  ),
  'pizza:sicilian': Ability(
    'Square Deal',
    [
      Effect.Stat(
        Stat.Radius,
        Op.Add(Unit.Px(5)),
      ),
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(1)),
      ),
      Effect.Every(
        Unit.Seconds(5),
        Action.Throw(Prop.Square, Flight.Straight, Unit.Mult(1.5), Target.Random(Unit.Count(2))),
      ),
    ],
    Look.Burst(Colour.Gold),
  ),
  'pizza:dessert': Ability(
    'Sugar Rush',
    [
      Effect.Stat(
        Stat.SuperGain,
        Op.Add(Unit.Percent(35)),
      ),
    ],
    Look.Burst(Colour.Pink),
  ),
  'pizza:truffle': Ability(
    'Truffle Hunt',
    [
      Effect.OnKill(
        Unit.Chance(30),
        Action.Damage(Unit.Mult(1.2), Target.Killed(Unit.Px(160))),
        Action.Tips(Unit.Amount(3)),
      ),
    ],
    Look.Gold(Colour.Brown),
  ),
  'pizza:marinara': Ability(
    'Red Sea',
    [
      Effect.Charged(
        Meter.Press,
        Action.Knock(Unit.Amount(1200), Target.All),
        Action.Slow(Unit.Percent(40), Unit.Seconds(4), Target.All),
      ),
    ],
    Look.Wind(Colour.Red),
  ),
  'pizza:capricciosa': Ability(
    'Capriccio',
    [
      Effect.Every(
        Unit.Seconds(4),
        Action.Damage(Unit.Mult(2), Target.Random(Unit.Count(2))),
        Action.Stun(Unit.Seconds(0.8), Target.Random(Unit.Count(1))),
      ),
    ],
    Look.Burst(Colour.Green),
  ),
  'pizza:calzone': Ability(
    'Folded Over',
    [
      Effect.OnStomp(
        Action.Damage(Unit.Mult(4), Target.Stomper()),
        Action.Shield(Unit.Count(1), Target.WeakestPizza).EveryNth(Unit.Count(2)),
      ),
    ],
    Look.Burst(Colour.Gold),
  ),
  'pizza:prosciutto': Ability(
    'Rocket Salad',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(4), Target.Front(Unit.Count(1))),
      ),
    ],
    Look.Zap(Colour.Green),
  ),
  'pizza:buffalo': Ability(
    'Buffalo Stampede',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(7), Target.Front(Unit.Count(6))).Knock(Unit.Amount(1200)),
      ),
    ],
    Look.Slam(Colour.Orange),
  ),
  'pizza:breakfast': Ability(
    'Early Bird',
    [
      Effect.WaveStart(
        Action.Shield(Unit.Count(1), Target.EveryPizza),
        Action.Tips(Unit.Amount(8)),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'pizza:seafood': Ability(
    'Fresh Catch',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Slow(Unit.Percent(40), Unit.Seconds(3), Target.Random(Unit.Count(3))),
        Action.Damage(Unit.Mult(2), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Wind(Colour.Cyan),
  ),
  'pizza:taco': Ability(
    'Taco Tuesday',
    [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Damage(Unit.Mult(1), Target.Smacked(Unit.Px(150))),
        Action.Burn(Unit.Mult(0.8), Unit.Seconds(2), Target.Smacked(Unit.Px(150))),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'pizza:spinach': Ability(
    'Iron Leaves',
    [
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(1)),
      ),
      Effect.Stat(
        Stat.Knockback,
        Op.Add(Unit.Px(80)),
      ),
      Effect.Every(
        Unit.Seconds(6),
        Action.Throw(Prop.Spinach, Flight.Lob, Unit.Mult(2), Target.Front(Unit.Count(1))).Knock(Unit.Amount(1300)),
      ),
    ],
    Look.Burst(Colour.Green),
  ),
  'pizza:detroit': Ability(
    'Motor City',
    [
      Effect.Every(
        Unit.Seconds(3),
        Action.Damage(Unit.Mult(1.5), Target.Front(Unit.Count(2))),
      ),
    ],
    Look.Zap(Colour.Red),
  ),
  'pizza:deepdish': Ability(
    'Deep Defence',
    [
      Effect.WaveStart(
        Action.Shield(Unit.Count(1), Target.EveryPizza),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Heal(Colour.Gold),
  ),
  'pizza:smores': Ability(
    'Campfire Treat',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Burn(Unit.Mult(1.2), Unit.Seconds(4), Target.Random(Unit.Count(3))),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Fire(Colour.Brown),
  ),
  'pizza:bianca': Ability(
    'Rosemary Roast',
    [
      Effect.Stat(
        Stat.BurnDps,
        Op.Add(Unit.Amount(4)),
      ),
      Effect.Stat(
        Stat.CritChance,
        Op.Add(Unit.Chance(3)),
      ),
    ],
    Look.Fire(Colour.White),
  ),
  'pizza:unicorn': Ability(
    'Rainbow Blast',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(8), Target.All),
        Action.Stun(Unit.Seconds(1.5), Target.All),
        Action.Tips(Unit.Amount(15)),
      ),
    ],
    Look.Gold(Colour.Pink),
  ),
  'pizza:golden': Ability(
    'Golden Pie',
    [
      Effect.Stat(
        Stat.GoldenTouch,
        Op.Add(Unit.Chance(5)),
      ),
      Effect.Stat(
        Stat.CoinMult,
        Op.Add(Unit.Percent(15)),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'pizza:nduja': Ability(
    'Spicy Spread',
    [
      Effect.OnKill(
        Unit.Chance(40),
        Action.Burn(Unit.Mult(1.5), Unit.Seconds(3), Target.Killed(Unit.Px(200))),
      ),
    ],
    Look.Fire(Colour.Red),
  ),
  'pizza:hothoney': Ability(
    'Sweet Heat',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.Smacked()),
        Action.Tips(Unit.Amount(1)),
      ),
    ],
    Look.Fire(Colour.Gold),
  ),
  'pizza:calabrese': Ability(
    'Chilli Kick',
    [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Damage(Unit.Mult(1.5), Target.Smacked(Unit.Px(140))),
        Action.Burn(Unit.Mult(0.8), Unit.Seconds(2), Target.Smacked(Unit.Px(140))),
      ),
    ],
    Look.Fire(Colour.Red),
  ),
  'pizza:puttanesca': Ability(
    'Olive Volley',
    [
      Effect.Every(
        Unit.Seconds(3),
        Action.Throw(Prop.Olive, Flight.Pierce, Unit.Mult(1.5), Target.Random(Unit.Count(2))),
      ),
    ],
    Look.Burst(Colour.Green),
  ),
  'pizza:philly': Ability(
    'Steak Sizzle',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Damage(Unit.Mult(2.5), Target.NearPeel(Unit.Px(260))),
        Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.NearPeel(Unit.Px(260))),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'pizza:grandma': Ability(
    'Grandma’s Love',
    [
      Effect.WaveStart(
        Action.Heal(Unit.Count(1), Target.EveryPizza),
        Action.Freshen(Unit.Count(1), Target.EveryPizza),
      ),
    ],
    Look.Heal(Colour.Pink),
  ),
  'pizza:stromboli': Ability(
    'Rolled Up',
    [
      Effect.Charged(
        Meter.Press,
        Action.Stun(Unit.Seconds(3), Target.Front(Unit.Count(5))),
        Action.Damage(Unit.Mult(5), Target.Front(Unit.Count(5))),
      ),
    ],
    Look.Burst(Colour.Gold),
  ),
  'pizza:whitepie': Ability(
    'White Out',
    [
      Effect.Charged(
        Meter.Press,
        Action.Freeze(Unit.Seconds(2.5), Target.All),
      ),
    ],
    Look.Frost(Colour.White),
  ),
  'pizza:flambee': Ability(
    'Flambé!',
    [
      Effect.Charged(
        Meter.Press,
        Action.Burn(Unit.Mult(2), Unit.Seconds(5), Target.All),
        Action.Damage(Unit.Mult(4), Target.All),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'pizza:stagioni': Ability(
    'Four Seasons',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Damage(Unit.Mult(2), Target.All),
        Action.Slow(Unit.Percent(30), Unit.Seconds(2), Target.All),
        Action.Burn(Unit.Mult(0.6), Unit.Seconds(2), Target.All),
      ),
    ],
    Look.Wind(Colour.Green),
  ),
  'pizza:nyslice': Ability(
    'Quick Fold',
    [
      Effect.Stat(
        Stat.QuickTips,
        Op.Add(Unit.Amount(1)),
      ),
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(1)),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'pizza:kebab': Ability(
    'Skewered',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Damage(Unit.Mult(1), Target.Smacked()),
        Action.Chain(Unit.Mult(1), Unit.Count(2), Target.Smacked()),
      ),
    ],
    Look.Zap(Colour.Brown),
  ),
  'pizza:maccheese': Ability(
    'Comfort Food',
    [
      Effect.OnStomp(
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
        Action.Freshen(Unit.Count(1), Target.StalestPizza),
      ),
    ],
    Look.Heal(Colour.Gold),
  ),
  'pizza:fig': Ability(
    'Fine Dining',
    [
      Effect.Stat(
        Stat.CoinMult,
        Op.Add(Unit.Percent(20)),
      ),
      Effect.Stat(
        Stat.ScoreMult,
        Op.Add(Unit.Percent(10)),
      ),
    ],
    Look.Gold(Colour.Purple),
  ),
  // (selling run 2, Tron 2026-12-16: Pizza al Taglio, sold by the slice, sells at full price, whatever the heat: its
  // strike every 4 s retired; src/core/shop.ts pizzaSellPrice)
  'pizza:taglio': Ability(
    'Sold by the Slice',
    [
      Effect.Stat(
        Stat.TaglioSell,
        Op.On(),
      ),
    ],
    Look.Burst(Colour.Red),
  ),
  'pizza:pickle': Ability(
    'Sour Face',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Stun(Unit.Seconds(1), Target.Smacked(Unit.Px(130))),
      ),
    ],
    Look.Ink(Colour.Green),
  ),
  'pizza:pumpkin': Ability(
    'Spice Storm',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.All),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'pizza:fritta': Ability(
    'Hot Oil',
    [
      Effect.OnStomp(
        Action.Burn(Unit.Mult(2), Unit.Seconds(4), Target.Stomper()),
        Action.Damage(Unit.Mult(2), Target.Stomper()),
      ),
    ],
    Look.Fire(Colour.Gold),
  ),
  'pizza:carbonara': Ability(
    'Cracked Pepper',
    [
      Effect.Stat(
        Stat.CritChance,
        Op.Add(Unit.Chance(6)),
      ),
      Effect.Stat(
        Stat.CritMult,
        Op.Add(Unit.Percent(50)),
      ),
      Effect.Every(
        Unit.Seconds(7),
        Action.Throw(Prop.Grenade, Flight.Explode(Unit.Px(170), Unit.Mult(1)), Unit.Mult(1), Target.Random(Unit.Count(1)), Action.Stun(Unit.Seconds(1), Target.Struck)),
      ),
    ],
    Look.Burst(Colour.White),
  ),
  'pizza:lahmacun': Ability(
    'Flatbread Fling',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Throw(Prop.Flatbread, Flight.Boomerang(Unit.Mult(3)), Unit.Mult(3), Target.Random(Unit.Count(1))).Knock(Unit.Amount(600)),
      ),
    ],
    Look.Burst(Colour.Red),
  ),
  'pizza:okonomiyaki': Ability(
    'Bonito Dance',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Stun(Unit.Seconds(1), Target.Smacked()),
        Action.Mark(Unit.Mult(1.3), Unit.Seconds(3), Target.Smacked()),
      ),
    ],
    Look.Burst(Colour.Brown),
  ),
  'pizza:tandoori': Ability(
    'Tandoor Heat',
    [
      Effect.Stat(
        Stat.BurnDps,
        Op.Add(Unit.Amount(5)),
      ),
      Effect.Stat(
        Stat.BigHurt,
        Op.Add(Unit.Percent(10)),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'pizza:greek': Ability(
    'Olympian',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(9), Target.All),
        Action.Chain(Unit.Mult(2), Unit.Count(4), Target.Random(Unit.Count(1))),
      ),
    ],
    Look.Zap(Colour.Blue),
  ),
  'pizza:cajun': Ability(
    'Cajun Kick',
    [
      Effect.OnKill(
        Unit.Chance(35),
        Action.Damage(Unit.Mult(2), Target.Killed(Unit.Px(180))),
        Action.Burn(Unit.Mult(1), Unit.Seconds(2), Target.Killed(Unit.Px(180))),
      ),
    ],
    Look.Fire(Colour.Red),
  ),
  'pizza:salsiccia': Ability(
    'Bitter Greens',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(4), Target.Front(Unit.Count(2))),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(2))),
      ),
    ],
    Look.Ink(Colour.Green),
  ),
  'pizza:marshmallow': Ability(
    'Marshmallow Bounce',
    [
      Effect.OnStomp(
        Action.Knock(Unit.Amount(1300), Target.Stomper()),
        Action.Shield(Unit.Count(1), Target.WeakestPizza).EveryNth(Unit.Count(2)),
      ),
    ],
    Look.Wind(Colour.Pink),
  ),
  'pizza:napoletana': Ability(
    'Wood-Fired',
    [
      Effect.Charged(
        Meter.Press,
        Action.Burn(Unit.Mult(2.5), Unit.Seconds(4), Target.All),
        Action.Damage(Unit.Mult(5), Target.All),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'pizza:birthday': Ability(
    'Party Time',
    [
      Effect.WaveStart(
        Action.Tips(Unit.Amount(15)),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Gold(Colour.Pink),
  ),
  // ——— Phase 3 pizzas ———
  'pizza:pugliese': Ability(
    'Heel of the Boot',
    [
      Effect.OnKill(
        Unit.Chance(30),
        Action.Damage(Unit.Mult(1.5), Target.Killed(Unit.Px(170))),
        Action.Tips(Unit.Amount(2)),
      ),
    ],
    Look.Burst(Colour.Gold),
  ),
  'pizza:hammushroom': Ability(
    'Button Bash',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Damage(Unit.Mult(1.2), Target.Smacked(Unit.Px(140))),
        Action.Stun(Unit.Seconds(0.6), Target.Smacked()),
      ),
    ],
    Look.Burst(Colour.Brown),
  ),
  'pizza:chickenpesto': Ability(
    'Pesto Pool',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Slow(Unit.Percent(45), Unit.Seconds(3), Target.Front(Unit.Count(3))),
        Action.Damage(Unit.Mult(1.5), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Wind(Colour.Green),
  ),
  'pizza:tunasweetcorn': Ability(
    'Corn Popper',
    [
      Effect.Every(
        Unit.Seconds(4),
        Action.Damage(Unit.Mult(1.8), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Rain(Colour.Gold),
  ),
  'pizza:romana': Ability(
    'Roman Rush',
    [
      Effect.Stat(
        Stat.DoubleChance,
        Op.Add(Unit.Chance(8)),
      ),
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(0.5)),
      ),
    ],
    Look.Burst(Colour.Red),
  ),
  'pizza:garlicbread': Ability(
    'Garlic Butter',
    [
      Effect.WaveStart(
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
        Action.Freshen(Unit.Count(1), Target.EveryPizza),
      ),
    ],
    Look.Heal(Colour.Gold),
  ),
  'pizza:bolognese': Ability(
    'Meatball Bowl',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(6), Target.Front(Unit.Count(5))).Knock(Unit.Amount(900)),
        Action.Stun(Unit.Seconds(1.5), Target.Front(Unit.Count(5))),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Slam(Colour.Red),
  ),
  'pizza:jerk': Ability(
    'Scotch Bonnet',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Burn(Unit.Mult(1.4), Unit.Seconds(3), Target.Smacked(Unit.Px(150))),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'pizza:bufala': Ability(
    'Buffalo Guard',
    [
      Effect.WaveStart(
        Action.Shield(Unit.Count(1), Target.WeakestPizza),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Heal(Colour.White),
  ),
  'pizza:chorizo': Ability(
    'Paprika Flare',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Burn(Unit.Mult(1.2), Unit.Seconds(3), Target.Front(Unit.Count(3))),
        Action.Damage(Unit.Mult(1), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Fire(Colour.Red),
  ),
  'pizza:mediterranean': Ability(
    'Sun-Dried',
    [
      Effect.Stat(
        Stat.CoinMult,
        Op.Add(Unit.Percent(12)),
      ),
      Effect.Stat(
        Stat.FreshBonus,
        Op.Add(Unit.Amount(1)),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'pizza:sloppyjoe': Ability(
    'Sloppy Seconds',
    [
      Effect.OnStomp(
        Action.Slow(Unit.Percent(60), Unit.Seconds(4), Target.Stomper(Unit.Px(220))),
        Action.Damage(Unit.Mult(3), Target.Stomper()),
      ),
    ],
    Look.Ink(Colour.Brown),
  ),
  'pizza:pomodori': Ability(
    'Tomato Toss',
    [
      Effect.Every(
        Unit.Seconds(4),
        Action.Damage(Unit.Mult(1.5), Target.Random(Unit.Count(4))),
      ),
    ],
    Look.Rain(Colour.Red),
  ),
  'pizza:veggiesupreme': Ability(
    'Harvest',
    [
      Effect.WaveStart(Action.Heal(Unit.Count(1), Target.EveryPizza)),
    ],
    Look.Heal(Colour.Green),
  ),
  'pizza:honeychicken': Ability(
    'Honey Trap',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Slow(Unit.Percent(40), Unit.Seconds(3), Target.Smacked()),
        Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.Smacked()),
      ),
    ],
    Look.Fire(Colour.Gold),
  ),
  'pizza:saffronlobster': Ability(
    'Saffron Storm',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(8), Target.All),
        Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.All),
      ),
    ],
    Look.Fire(Colour.Gold),
  ),
  'pizza:wagyu': Ability(
    'Marbled',
    [
      Effect.Stat(
        Stat.ScoreMult,
        Op.Add(Unit.Percent(20)),
      ),
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(1)),
      ),
    ],
    Look.Burst(Colour.Red),
  ),
  'pizza:caviar': Ability(
    'Black Pearls',
    [
      Effect.OnKill(
        Unit.Chance(30),
        Action.Damage(Unit.Mult(2), Target.Killed(Unit.Px(180))),
        Action.Tips(Unit.Amount(4)),
      ),
    ],
    Look.Gold(Colour.Purple),
  ),
  'pizza:burrata': Ability(
    'Creamy Centre',
    [
      Effect.OnStomp(
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
        Action.Shield(Unit.Count(1), Target.WeakestPizza).Cap(Unit.Count(2)),
      ),
    ],
    Look.Heal(Colour.White),
  ),
  'pizza:salmon': Ability(
    'Cold Smoke',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Freeze(Unit.Seconds(1.8), Target.Front(Unit.Count(3))),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Frost(Colour.Cyan),
  ),
  'pizza:duck': Ability(
    'Orange Glaze',
    [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Damage(Unit.Mult(1.2), Target.Smacked(Unit.Px(150))),
        Action.Tips(Unit.Amount(1)),
      ),
    ],
    Look.Gold(Colour.Orange),
  ),
  'pizza:napolidoc': Ability(
    'Denominazione',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(9), Target.All).Knock(Unit.Amount(800)),
      ),
    ],
    Look.Slam(Colour.Red),
  ),
  'pizza:porcini': Ability(
    'Forest Floor',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(4), Target.Toughest(Unit.Count(2))),
        Action.Damage(Unit.Mult(2), Target.Toughest(Unit.Count(2))),
      ),
    ],
    Look.Ink(Colour.Brown),
  ),
  'pizza:champagne': Ability(
    'Pop the Cork',
    [
      Effect.WaveStart(
        Action.Tips(Unit.Amount(12)),
        Action.Shield(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'pizza:thermidor': Ability(
    'Claw Snap',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(3), Target.Toughest(Unit.Count(1))),
        Action.Stun(Unit.Seconds(1), Target.Toughest(Unit.Count(1))),
      ),
    ],
    Look.Zap(Colour.Red),
  ),
  'pizza:figrose': Ability(
    'Bed of Roses',
    [
      Effect.OnKill(
        Unit.Chance(30),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
        Action.Damage(Unit.Mult(1.2), Target.Killed(Unit.Px(160))),
      ),
    ],
    Look.Heal(Colour.Pink),
  ),
  'pizza:marrow': Ability(
    'Bone Crunch',
    [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Damage(Unit.Mult(2), Target.Smacked()),
        Action.Knock(Unit.Amount(900), Target.Smacked()),
      ),
    ],
    Look.Burst(Colour.White),
  ),
  'pizza:oyster': Ability(
    'Pearl Shell',
    [
      Effect.WaveStart(Action.Shield(Unit.Count(1), Target.EveryPizza)),
    ],
    Look.Heal(Colour.Cyan),
  ),
  'pizza:goldmargherita': Ability(
    'Gilded Peel',
    [
      Effect.Stat(
        Stat.GoldenTouch,
        Op.Add(Unit.Chance(6)),
      ),
      Effect.Stat(
        Stat.CoinMult,
        Op.Add(Unit.Percent(10)),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'pizza:victorylap': Ability(
    'Lap of Honour',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(3))).Knock(Unit.Amount(500)),
      ),
    ],
    Look.Wind(Colour.Gold),
  ),
  'pizza:slayer': Ability(
    'Giant Killer',
    [
      Effect.Every(
        Unit.Seconds(4),
        Action.Damage(Unit.Mult(3.5), Target.Toughest(Unit.Count(1))),
      ),
    ],
    Look.Zap(Colour.Red),
  ),
  'pizza:century': Ability(
    'Hundred Up',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(10), Target.All),
        Action.Heal(Unit.Count(2), Target.EveryPizza),
      ).Speed(Unit.Mult(0.85)),
    ],
    Look.Slam(Colour.Gold),
  ),
  'pizza:thousand': Ability(
    'Feast Mode',
    [
      Effect.OnKill(
        Unit.Chance(35),
        Action.Damage(Unit.Mult(1.5), Target.Killed(Unit.Px(200))),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Burst(Colour.Red),
  ),
  'pizza:perfectpie': Ability(
    'Flawless',
    [
      Effect.WaveStart(
        Action.Shield(Unit.Count(1), Target.EveryPizza),
        Action.Tips(Unit.Amount(6)),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'pizza:infernocalzone': Ability(
    'Inferno',
    [
      Effect.Charged(
        Meter.Press,
        Action.Burn(Unit.Mult(3), Unit.Seconds(5), Target.All),
        Action.Damage(Unit.Mult(4), Target.All),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'pizza:anniversary': Ability(
    'Golden Years',
    [
      Effect.Stat(
        Stat.CrustBonus,
        Op.Add(Unit.Percent(8)),
      ),
      Effect.Stat(
        Stat.CoinMult,
        Op.Add(Unit.Percent(10)),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'pizza:peelcollector': Ability(
    'Peel Parade',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(1.5), Target.Random(Unit.Count(5))),
      ),
    ],
    Look.Rain(Colour.Brown),
  ),
  'pizza:comboking': Ability(
    'Royal Combo',
    [
      Effect.Stat(
        Stat.ComboBonus,
        Op.Add(Unit.Seconds(1)),
      ),
      Effect.Stat(
        Stat.ScoreMult,
        Op.Add(Unit.Percent(15)),
      ),
    ],
    Look.Gold(Colour.Purple),
  ),
  'pizza:untouchable': Ability(
    'Hands Off',
    [
      Effect.OnStomp(
        Action.Knock(Unit.Amount(1400), Target.Stomper()),
        Action.Shield(Unit.Count(1), Target.WeakestPizza).EveryNth(Unit.Count(2)),
      ),
    ],
    Look.Wind(Colour.White),
  ),
  'pizza:speedslice': Ability(
    'Lightning Slice',
    [
      Effect.OnSmack(
        Unit.Chance(30),
        Action.Chain(Unit.Mult(1.2), Unit.Count(3), Target.Smacked()),
      ),
    ],
    Look.Zap(Colour.Gold),
  ),
  'pizza:nightshift': Ability(
    'Lights Out',
    [
      Effect.Charged(
        Meter.Press,
        Action.Stun(Unit.Seconds(2.5), Target.All),
        Action.Damage(Unit.Mult(6), Target.All),
      ),
    ],
    Look.Ink(Colour.Blue),
  ),
  'pizza:ragnarok': Ability(
    'Fire and Ice',
    [
      Effect.Charged(
        Meter.Press,
        Action.Freeze(Unit.Seconds(2), Target.All),
        Action.Burn(Unit.Mult(2.5), Unit.Seconds(4), Target.All),
        Action.Damage(Unit.Mult(5), Target.All),
      ),
    ],
    Look.Frost(Colour.Orange),
  ),
  'pizza:olympian': Ability(
    'Feast of the Gods',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(8), Target.All),
        Action.Chain(Unit.Mult(2), Unit.Count(5), Target.Random(Unit.Count(1))),
        Action.Heal(Unit.Count(1), Target.EveryPizza),
      ),
    ],
    Look.Zap(Colour.Blue),
  ),
  'pizza:arcobaleno': Ability(
    'Over the Rainbow',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Damage(Unit.Mult(2), Target.Random(Unit.Count(3))),
        Action.Slow(Unit.Percent(30), Unit.Seconds(2), Target.Random(Unit.Count(3))),
        Action.Burn(Unit.Mult(0.8), Unit.Seconds(2), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Gold(Colour.Pink),
  ),
  'pizza:mooncheese': Ability(
    'Moonbeam',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(3), Target.Toughest(Unit.Count(1))),
        Action.Stun(Unit.Seconds(1.2), Target.Toughest(Unit.Count(1))),
      ),
    ],
    Look.Zap(Colour.Cyan),
  ),
  'pizza:dragonfruit': Ability(
    'Dragon’s Breath',
    [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Damage(Unit.Mult(1.5), Target.Smacked(Unit.Px(220))),
        Action.Burn(Unit.Mult(1.5), Unit.Seconds(3), Target.Smacked(Unit.Px(220))),
      ),
    ],
    Look.Fire(Colour.Pink),
  ),
  'pizza:fantasma': Ability(
    'Boo!',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Stun(Unit.Seconds(1.5), Target.Front(Unit.Count(4))),
        Action.Knock(Unit.Amount(800), Target.Front(Unit.Count(4))),
      ),
    ],
    Look.Ink(Colour.Cyan),
  ),
  'pizza:mysterymeat': Ability(
    'Mystery Box',
    [
      Effect.WaveStart(
        Action.Tips(Unit.Amount(10)),
        Action.Shield(Unit.Count(1), Target.WeakestPizza),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Gold(Colour.Purple),
  ),
  'pizza:clover': Ability(
    'Lucky Strike',
    [
      Effect.OnKill(
        Unit.Chance(25),
        Action.Tips(Unit.Amount(5)),
        Action.Damage(Unit.Mult(1.5), Target.Killed(Unit.Px(160))),
      ),
    ],
    Look.Gold(Colour.Green),
  ),
  'pizza:tikka': Ability(
    'Time Out',
    [
      Effect.Charged(
        Meter.Press,
        Action.Freeze(Unit.Seconds(3.5), Target.All),
        Action.Damage(Unit.Mult(5), Target.All),
      ),
    ],
    Look.Frost(Colour.Cyan),
  ),
  'pizza:meteorite': Ability(
    'Meteor Shower',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Damage(Unit.Mult(3), Target.Blast(Unit.Count(2), Unit.Px(160))),
      ),
    ],
    Look.Rain(Colour.Orange),
  ),
  'pizza:volcano': Ability(
    'Eruption',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(11), Target.All).Knock(Unit.Amount(1000)),
        Action.Burn(Unit.Mult(2), Unit.Seconds(4), Target.All),
      ).Speed(Unit.Mult(0.8)),
    ],
    Look.Fire(Colour.Red),
  ),
  'pizza:pinata': Ability(
    'Sweet Smash',
    [
      Effect.OnKill(
        Unit.Chance(30),
        Action.Tips(Unit.Amount(4)),
        Action.Damage(Unit.Mult(1.5), Target.Killed(Unit.Px(180))),
      ),
    ],
    Look.Gold(Colour.Pink),
  ),
  'pizza:haunted': Ability(
    'Ghost Ring',
    [
      Effect.Every(
        Unit.Seconds(4),
        Action.Damage(Unit.Mult(2), Target.NearPeel(Unit.Px(260))),
        Action.Slow(Unit.Percent(30), Unit.Seconds(2), Target.NearPeel(Unit.Px(260))),
      ),
    ],
    Look.Ink(Colour.Green),
  ),
  'pizza:royalwedding': Ability(
    'Royal Toast',
    [
      Effect.WaveStart(
        Action.Tips(Unit.Amount(10)),
        Action.Heal(Unit.Count(1), Target.EveryPizza),
      ),
    ],
    Look.Gold(Colour.Pink),
  ),
  'pizza:pirate': Ability(
    'Cannonade',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(3), Target.BlastFront(Unit.Count(1), Unit.Px(220))),
      ),
    ],
    Look.Burst(Colour.Gold),
  ),
  'pizza:nonnasecret': Ability(
    'Nonna’s Hug',
    [
      Effect.WaveStart(
        Action.Heal(Unit.Count(2), Target.WeakestPizza),
        Action.Freshen(Unit.Count(1), Target.StalestPizza),
      ),
    ],
    Look.Heal(Colour.Pink),
  ),
  // the pizza plan's step 3
  'pizza:seasidefritto': Ability(
    'High Tide',
    [
      Effect.Charged(
        Meter.Press,
        Action.Knock(Unit.Amount(1200), Target.All),
        Action.Damage(Unit.Mult(5), Target.All),
      ).Speed(Unit.Mult(0.95)),
    ],
    Look.Wind(Colour.Cyan),
  ),
  'pizza:blueplate': Ability(
    'Daily Special',
    [
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(1)),
      ),
      Effect.Stat(
        Stat.CoinMult,
        Op.Add(Unit.Percent(8)),
      ),
    ],
    Look.Gold(Colour.Blue),
  ),
  'pizza:lodgefondue': Ability(
    'Fondue Dip',
    [
      Effect.OnStomp(
        Action.Slow(Unit.Percent(50), Unit.Seconds(3), Target.Stomper(Unit.Px(200))),
        Action.Stun(Unit.Seconds(0.6), Target.Stomper()),
      ),
    ],
    Look.Ink(Colour.Gold),
  ),
  'pizza:rooftoprosemary': Ability(
    'Rooftop Breeze',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Knock(Unit.Amount(900), Target.Front(Unit.Count(3))),
        Action.Damage(Unit.Mult(1.5), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Wind(Colour.Green),
  ),
  'pizza:stargazer': Ability(
    'Shooting Stars',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(3), Target.Blast(Unit.Count(3), Unit.Px(150))),
        Action.Mark(Unit.Mult(1.3), Unit.Seconds(3), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Rain(Colour.Blue),
  ),
  'pizza:rinkpretzel': Ability(
    'Slapshot',
    [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Damage(Unit.Mult(1.5), Target.Smacked(Unit.Px(140))),
        Action.Knock(Unit.Amount(700), Target.Smacked()),
      ),
    ],
    Look.Burst(Colour.Cyan),
  ),
  'pizza:raclette': Ability(
    'Scrape and Melt',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Slow(Unit.Percent(50), Unit.Seconds(3), Target.Front(Unit.Count(3))),
        Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Fire(Colour.Gold),
  ),
  'pizza:cellarmushroom': Ability(
    'Cellar Spores',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Mark(Unit.Mult(1.4), Unit.Seconds(4), Target.Random(Unit.Count(3))),
        Action.Damage(Unit.Mult(1.5), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Ink(Colour.Brown),
  ),
  'pizza:oldtowntarte': Ability(
    'Market Day',
    [
      Effect.WaveStart(
        Action.Tips(Unit.Amount(8)),
        Action.Freshen(Unit.Count(1), Target.EveryPizza),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'pizza:kitchensink': Ability(
    'Everything but the Sink',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Throw(Prop.Clutter, Flight.Ricochet(Unit.Mult(1), Unit.Mult(1)), Unit.Mult(1.5), Target.Random(Unit.Count(1))),
      ),
    ],
    Look.Burst(Colour.Orange),
  ),
  'pizza:granite': Ability(
    'Stone Skin',
    [
      Effect.Charged(
        Meter.Press,
        Action.Freeze(Unit.Seconds(2), Target.All),
        Action.Shield(Unit.Count(1), Target.EveryPizza).EveryNth(Unit.Count(2)),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Burst(Colour.Granite),
  ),
  'pizza:discodiner': Ability(
    'Saturday Night',
    [
      Effect.Charged(
        Meter.Press,
        Action.Slow(Unit.Percent(40), Unit.Seconds(4), Target.All),
        Action.Damage(Unit.Mult(5), Target.All),
        Action.Stun(Unit.Seconds(0.5), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Burst(Colour.Pink),
  ),
  // the pizza plan's step 4, batch 1: the Epic Chef's Specials, each from its boss
  'pizza:squidinknero': Ability(
    'Ink Cloud',
    [
      Effect.Charged(
        Meter.Press,
        Action.Slow(Unit.Percent(50), Unit.Seconds(4), Target.All),
        Action.Mark(Unit.Mult(1.4), Unit.Seconds(4), Target.All),
        Action.Damage(Unit.Mult(4), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Ink(Colour.Purple),
  ),
  'pizza:snowballpie': Ability(
    'Snowball Fight',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Freeze(Unit.Seconds(1.5), Target.Random(Unit.Count(2))),
        Action.Damage(Unit.Mult(1.5), Target.Random(Unit.Count(2))),
      ),
    ],
    Look.Frost(Colour.Cyan),
  ),
  'pizza:creampie': Ability(
    'Pie in the Face',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Throw(Prop.CreamPie, Flight.Lob, Unit.Mult(2.5), Target.Front(Unit.Count(1)), Action.Stun(Unit.Seconds(1.2), Target.Struck)),
      ),
    ],
    Look.Burst(Colour.White),
  ),
  'pizza:sandcastlesundae': Ability(
    'Sand Rampart',
    [
      Effect.Charged(
        Meter.Press,
        Action.Shield(Unit.Count(1), Target.EveryPizza).Bare,
        Action.Knock(Unit.Amount(1100), Target.All),
        Action.Damage(Unit.Mult(4), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Burst(Colour.Gold),
  ),
  'pizza:trexribs': Ability(
    'Big Stomp',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(7), Target.All).Knock(Unit.Amount(900)),
        Action.Stun(Unit.Seconds(1.5), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Slam(Colour.Orange),
  ),
  'pizza:steambun': Ability(
    'Pressure Release',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Knock(Unit.Amount(1100), Target.Front(Unit.Count(3))),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Wind(Colour.White),
  ),
  'pizza:chimneysoot': Ability(
    'Soot Cloud',
    [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Stun(Unit.Seconds(0.8), Target.Smacked(Unit.Px(150))),
        Action.Mark(Unit.Mult(1.3), Unit.Seconds(3), Target.Smacked(Unit.Px(150))),
      ),
    ],
    Look.Ink(Colour.Brown),
  ),
  'pizza:cometcalzone': Ability(
    'Comet Tail',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(6), Target.BlastToughest(Unit.Count(3), Unit.Px(170))),
        Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Rain(Colour.Blue),
  ),
  'pizza:phantomwaltz': Ability(
    'Last Waltz',
    [
      Effect.OnKill(
        Unit.Chance(30),
        Action.Stun(Unit.Seconds(1), Target.Killed(Unit.Px(200))),
        Action.Damage(Unit.Mult(1.5), Target.Killed(Unit.Px(200))),
      ),
    ],
    Look.Ink(Colour.Purple),
  ),
  // the pizza plan's step 4, batch 2: the Epic Pizzeria pizzas, from Act 9's myths
  'pizza:colossusforge': Ability(
    'Bronze Hammer',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(7), Target.BlastToughest(Unit.Count(3), Unit.Px(200))).Knock(Unit.Amount(900)),
        Action.Stun(Unit.Seconds(1.2), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Slam(Colour.Orange),
  ),
  'pizza:gorgonsgaze': Ability(
    'Petrifying Glare',
    [
      Effect.Charged(
        Meter.Press,
        Action.Freeze(Unit.Seconds(2.5), Target.All),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(4), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Frost(Colour.Gorgon),
  ),
  'pizza:threeheaded': Ability(
    'Three Heads Bite',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Damage(Unit.Mult(2), Target.Random(Unit.Count(3))),
        Action.Burn(Unit.Mult(0.8), Unit.Seconds(2), Target.Random(Unit.Count(1))),
      ),
    ],
    Look.Fire(Colour.Red),
  ),
  'pizza:labyrinthlasagne': Ability(
    'Dead End',
    [
      Effect.OnStomp(
        Action.Stun(Unit.Seconds(1.5), Target.Stomper()),
        Action.Mark(Unit.Mult(1.4), Unit.Seconds(3), Target.Stomper()),
      ),
    ],
    Look.Ink(Colour.Brown),
  ),
  'pizza:embershade': Ability(
    'Embers of Hades',
    [
      Effect.OnKill(
        Unit.Chance(35),
        Action.Burn(Unit.Mult(1.5), Unit.Seconds(4), Target.Killed(Unit.Px(200))),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'pizza:sirenssong': Ability(
    'Sirens\' Chorus',
    [
      Effect.Charged(
        Meter.Press,
        Action.Stun(Unit.Seconds(2), Target.All),
        Action.Mark(Unit.Mult(1.3), Unit.Seconds(4), Target.All),
        Action.Damage(Unit.Mult(3), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Wind(Colour.Cyan),
  ),
  'pizza:harpyfeather': Ability(
    'Harpy Swoop',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Knock(Unit.Amount(1100), Target.Front(Unit.Count(3))),
        Action.Damage(Unit.Mult(1.5), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Wind(Colour.Purple),
  ),
  'pizza:goldenfleece': Ability(
    'Fleece of Gold',
    [
      Effect.Stat(
        Stat.CoinMult,
        Op.Add(Unit.Percent(10)),
      ),
      Effect.Stat(
        Stat.BossDmg,
        Op.Add(Unit.Percent(10)),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'pizza:charybdisswirl': Ability(
    'Maelstrom',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(5), Target.All).Knock(Unit.Amount(600)),
        Action.Slow(Unit.Percent(50), Unit.Seconds(3), Target.All),
        Action.Stun(Unit.Seconds(1), Target.BlastFront(Unit.Count(2), Unit.Px(240))),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Wind(Colour.Cyan),
  ),
  // the pizza plan's step 4, batch 3: the Epic milestones, from Act 8's Norse bosses, and
  // the Epic Rare Find Echo Slice (the Echo Phantom)
  'pizza:fenrirshowl': Ability(
    'Fenrir Unbound',
    [
      Effect.Charged(
        Meter.Press,
        Action.Knock(Unit.Amount(1600), Target.All),
        Action.Stun(Unit.Seconds(1.2), Target.All),
        Action.Damage(Unit.Mult(5), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Wind(Colour.Iron),
  ),
  'pizza:rainbowbridge': Ability(
    'Bifröst Opens',
    [
      Effect.Charged(
        Meter.Press,
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(5), Target.All),
        Action.Damage(Unit.Mult(5), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Zap(Colour.Pink),
  ),
  'pizza:skaldssaga': Ability(
    'Saga of Heroes',
    [
      Effect.Stat(
        Stat.BossDmg,
        Op.Add(Unit.Percent(20)),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'pizza:frostbite': Ability(
    'Rime of Thrym',
    [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Slow(Unit.Percent(40), Unit.Seconds(2), Target.Smacked(Unit.Px(160))),
        Action.Mark(Unit.Mult(1.25), Unit.Seconds(2), Target.Smacked(Unit.Px(160))),
      ),
    ],
    Look.Frost(Colour.Cyan),
  ),
  'pizza:surtrsember': Ability(
    'Sword of Surtr',
    [
      Effect.Charged(
        Meter.Press,
        Action.Burn(Unit.Mult(2.5), Unit.Seconds(5), Target.All),
        Action.Damage(Unit.Mult(6), Target.BlastToughest(Unit.Count(2), Unit.Px(220))).Knock(Unit.Amount(900)),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Fire(Colour.Orange),
  ),
  'pizza:serpentscoil': Ability(
    'Coils of the Deep',
    [
      Effect.OnStomp(
        Action.Stun(Unit.Seconds(2.5), Target.Stomper()),
        Action.Damage(Unit.Mult(2), Target.Stomper()),
      ),
    ],
    Look.Ink(Colour.Green),
  ),
  'pizza:echoslice': Ability(
    'Echo Smack',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Damage(Unit.Mult(1), Target.Smacked()),
        Action.Damage(Unit.Mult(0.6), Target.Random(Unit.Count(1))),
      ),
    ],
    Look.Ink(Colour.Spectral),
  ),
  // the pizza plan's step 5, batch 1: the first Legendaries (src/content/pizzas/legendaries/act1.ts), Act 1's
  'pizza:nonnasmasterpiece': Ability(
    'Nonna\'s Wooden Ladle',
    [
      Effect.Charged(
        Meter.Press,
        Action.Knock(Unit.Amount(1500), Target.All),
        Action.Damage(Unit.Mult(7), Target.All),
        Action.Stun(Unit.Seconds(1.5), Target.All),
        Action.Heal(Unit.Count(1), Target.EveryPizza),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Slam(Colour.Marmalade),
  ),
  'pizza:silverservice': Ability(
    'Tray Service',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Knock(Unit.Amount(1300), Target.Front(Unit.Count(3))),
        Action.Damage(Unit.Mult(2.5), Target.Front(Unit.Count(3))),
        Action.Stun(Unit.Seconds(0.8), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Wind(Colour.Porcelain),
  ),
  'pizza:firstbake': Ability(
    'Fresh from the Oven',
    [
      Effect.Charged(
        Meter.Press,
        Action.Freshen(Unit.Count(10), Target.EveryPizza),
        Action.Burn(Unit.Mult(3), Unit.Seconds(4), Target.All),
        Action.Damage(Unit.Mult(5), Target.All),
        Action.Heal(Unit.Count(1), Target.EveryPizza),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Fire(Colour.Saffron),
  ),
  // the pizza plan's step 5, batch 2: Act 2's Legendaries (src/content/pizzas/legendaries/act2.ts)
  'pizza:bigtoppie': Ability(
    'Big Top Finale',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(8), Target.Toughest(Unit.Count(2))),
        Action.Stun(Unit.Seconds(1.2), Target.All),
        Action.Mark(Unit.Mult(1.3), Unit.Seconds(4), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Burst(Colour.Cherry),
  ),
  'pizza:sandcastlecitadel': Ability(
    'Raise the Walls',
    [
      Effect.OnStomp(
        Action.Knock(Unit.Amount(1300), Target.Stomper()),
        Action.Stun(Unit.Seconds(1.5), Target.Stomper()),
        Action.Damage(Unit.Mult(3), Target.Stomper()),
        Action.Shield(Unit.Count(1), Target.WeakestPizza).EveryNth(Unit.Count(2)),
      ),
    ],
    Look.Slam(Colour.Sand),
  ),
  'pizza:tidaltiki': Ability(
    'High Tide',
    [
      Effect.Charged(
        Meter.Press,
        Action.Knock(Unit.Amount(1600), Target.All),
        Action.Damage(Unit.Mult(4), Target.All),
        Action.Slow(Unit.Percent(35), Unit.Seconds(3), Target.All),
        Action.Heal(Unit.Count(1), Target.EveryPizza),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Wind(Colour.Lagoon),
  ),
  // the pizza plan's step 5, batch 3: Act 3's Legendaries (src/content/pizzas/legendaries/act3.ts)
  'pizza:cosmiccrouton': Ability(
    'Crouton Rift',
    [
      Effect.Charged(
        Meter.Press,
        Action.Execute(Unit.Percent(25), Target.All),
        Action.Damage(Unit.Mult(6), Target.Toughest(Unit.Count(2))),
        Action.Mark(Unit.Mult(1.4), Unit.Seconds(4), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Zap(Colour.Cosmic),
  ),
  'pizza:roarroast': Ability(
    'Hearth Roar',
    [
      Effect.Every(
        Unit.Seconds(10),
        Action.Stun(Unit.Seconds(1.2), Target.All),
        Action.Mark(Unit.Mult(1.3), Unit.Seconds(3), Target.All),
      ),
    ],
    Look.Fire(Colour.Tangerine),
  ),
  'pizza:blackolivehole': Ability(
    'Event Horizon',
    [
      Effect.Charged(
        Meter.Press,
        Action.Execute(Unit.Percent(30), Target.All),
        Action.Damage(Unit.Mult(5), Target.All),
        Action.Stun(Unit.Seconds(1.5), Target.All),
      ).Speed(Unit.Mult(0.85)),
    ],
    Look.Slam(Colour.Butterscotch),
  ),
  // the pizza plan's step 5, batch 4: Act 4's Legendaries (src/content/pizzas/legendaries/act4.ts)
  'pizza:pigeoncatch': Ability(
    'Flock Call',
    [
      Effect.Charged(
        Meter.Press,
        Action.Execute(Unit.Percent(35), Target.Front(Unit.Count(3))),
        Action.Damage(Unit.Mult(3), Target.Front(Unit.Count(3))),
        Action.Knock(Unit.Amount(1500), Target.All),
        Action.Stun(Unit.Seconds(1), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Wind(Colour.Pewter),
  ),
  'pizza:secondrise': Ability(
    'Rising Dough',
    [
      Effect.OnKill(
        Unit.Chance(35),
        Action.Damage(Unit.Mult(2.5), Target.Killed(Unit.Px(260))),
        Action.Slow(Unit.Percent(30), Unit.Seconds(2), Target.Killed(Unit.Px(260))),
      ),
    ],
    Look.Heal(Colour.Biscuit),
  ),
  'pizza:cathedralcrust': Ability(
    'Cathedral Bell',
    [
      Effect.Charged(
        Meter.Press,
        Action.Stun(Unit.Seconds(2), Target.All),
        Action.Damage(Unit.Mult(4), Target.All),
        Action.Shield(Unit.Count(1), Target.EveryPizza).EveryNth(Unit.Count(2)),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Slam(Colour.Lilac),
  ),
  // the pizza plan's step 5, batch 5: Act 5's Legendaries (src/content/pizzas/legendaries/act5.ts)
  'pizza:queensglide': Ability(
    'Mirror Ball',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(3), Target.All),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(4), Target.All),
        Action.Stun(Unit.Seconds(1), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Zap(Colour.Fuchsia),
  ),
  'pizza:brainfreeze': Ability(
    'Milkshake Avalanche',
    [
      Effect.Charged(
        Meter.Press,
        Action.Freeze(Unit.Seconds(2.5), Target.All),
        Action.Damage(Unit.Mult(3), Target.All),
        Action.Slow(Unit.Percent(30), Unit.Seconds(3), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Frost(Colour.Strawberry),
  ),
  'pizza:krakenshoard': Ability(
    'Tentacle Swat',
    [
      Effect.Every(
        Unit.Seconds(9),
        Action.Damage(Unit.Mult(4), Target.Front(Unit.Count(2))),
        Action.Knock(Unit.Amount(900), Target.Front(Unit.Count(2))),
        Action.Tips(Unit.Amount(3)),
      ),
    ],
    Look.Ink(Colour.Mauve),
  ),
  // the pizza plan's step 5, batch 6: Act 6's Legendaries (src/content/pizzas/legendaries/act6.ts)
  'pizza:hammyha': Ability(
    'Kame Hammy Ha',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(6), Target.Front(Unit.Count(3))),
        Action.Knock(Unit.Amount(1600), Target.Front(Unit.Count(3))),
        Action.Stun(Unit.Seconds(1), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Zap(Colour.Bubblegum),
  ),
  'pizza:witchinghour': Ability(
    'Turn Back the Clock',
    [
      Effect.Charged(
        Meter.Press,
        Action.Heal(Unit.Count(1), Target.EveryPizza),
        Action.Knock(Unit.Amount(1400), Target.All),
        Action.Stun(Unit.Seconds(1.5), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Heal(Colour.Moonlight),
  ),
  'pizza:yetiigloo': Ability(
    'Snow Fort',
    [
      Effect.WaveStart(
        Action.Shield(Unit.Count(2), Target.EveryPizza),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Frost(Colour.Frost),
  ),
  // the pizza plan's step 5, batch 7: Act 7's Legendaries (src/content/pizzas/legendaries/act7.ts)
  'pizza:doomgauntlet': Ability(
    'Doom Shockwave',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(7), Target.All),
        Action.Knock(Unit.Amount(1100), Target.All),
        Action.Stun(Unit.Seconds(1), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Zap(Colour.Lime),
  ),
  'pizza:starspangled': Ability(
    'Shield Ricochet',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Throw(Prop.StarShield, Flight.Ricochet(Unit.Mult(2.5), Unit.Mult(2.5), Unit.Mult(2.5), Unit.Mult(2.5)), Unit.Mult(2.5), Target.Front(Unit.Count(1))),
      ),
    ],
    Look.Burst(Colour.Crimson),
  ),
  'pizza:midnightslice': Ability(
    'Midnight Watch',
    [
      Effect.Charged(
        Meter.Press,
        Action.Mark(Unit.Mult(2), Unit.Seconds(6), Target.All),
        Action.Damage(Unit.Mult(2), Target.All),
        Action.Slow(Unit.Percent(30), Unit.Seconds(3), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Ink(Colour.Indigo),
  ),

  // the pizza plan's step 5, batch 8: Act 8's Legendaries (src/content/pizzas/legendaries/act8.ts)
  'pizza:bifrostrainbow': Ability(
    'Bifröst Span',
    [
      Effect.Charged(
        Meter.Press,
        Action.Shield(Unit.Count(1), Target.EveryPizza).Cap(Unit.Count(2)),
        Action.Heal(Unit.Count(1), Target.EveryPizza),
        Action.Damage(Unit.Mult(3), Target.All),
        Action.Slow(Unit.Percent(30), Unit.Seconds(2), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Burst(Colour.Periwinkle),
  ),
  'pizza:hammerfeast': Ability(
    'Thunder at the Feast',
    [
      Effect.OnSmack(
        Unit.Chance(10),
        Action.Chain(Unit.Mult(3), Unit.Count(5), Target.Smacked()),
        Action.Stun(Unit.Seconds(0.5), Target.Smacked()),
      ),
    ],
    Look.Zap(Colour.Thunder),
  ),
  'pizza:valhallafeast': Ability(
    'Hall of the Slain',
    [
      Effect.WaveStart(
        Action.Heal(Unit.Count(2), Target.WeakestPizza),
        Action.Freshen(Unit.Count(2), Target.EveryPizza),
      ),
    ],
    Look.Heal(Colour.Gold),
  ),

  // the pizza plan's step 5, batch 9: Act 9's Legendaries (src/content/pizzas/legendaries/act9.ts)
  'pizza:gorgonlastlook': Ability(
    "Medusa's Head",
    [
      Effect.Charged(
        Meter.Press,
        Action.Stun(Unit.Seconds(3), Target.All),
        Action.Mark(Unit.Mult(2), Unit.Seconds(5), Target.All),
        Action.Damage(Unit.Mult(2), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Burst(Colour.Gorgon),
  ),
  'pizza:ariadnethread': Ability(
    'Out of the Maze',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Knock(Unit.Amount(900), Target.Front(Unit.Count(1))),
        Action.Stun(Unit.Seconds(1.5), Target.Front(Unit.Count(1))),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'pizza:triplecrown': Ability(
    'Hound of Hades',
    [
      Effect.OnSmack(
        Unit.Chance(12),
        Action.Damage(Unit.Mult(3), Target.Smacked(Unit.Px(160))),
        Action.Stun(Unit.Seconds(1), Target.Smacked(Unit.Px(160))),
      ),
    ],
    Look.Fire(Colour.Ember),
  ),

  // the pizza plan's step 5, batch 10: Act 10's Legendaries (src/content/pizzas/legendaries/act10.ts)
  'pizza:proprietorsdeed': Ability(
    'Collection Day',
    [
      Effect.Every(
        Unit.Seconds(9),
        Action.Damage(Unit.Mult(2.5), Target.Toughest(Unit.Count(1))),
        Action.Tips(Unit.Amount(6)),
      ),
    ],
    Look.Gold(Colour.Coin),
  ),
  'pizza:ovenbetweenworlds': Ability(
    'Between Worlds',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(4), Target.All).Knock(Unit.Amount(900)),
        Action.Stun(Unit.Seconds(1.5), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Burst(Colour.Violet),
  ),
  'pizza:veryfirstslice': Ability(
    'First Light',
    [
      Effect.WaveStart(
        Action.Heal(Unit.Count(1), Target.EveryPizza),
        Action.Shield(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Heal(Colour.Amber),
  ),

  // batch 11: The Séance (src/content/pizzas/legendaries/act6.ts): the planchette moves and the spirits answer, the two
  // feet furthest down hit and held back as if by cold hands
  'pizza:seance': Ability(
    'Spirit Board',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Damage(Unit.Mult(2.5), Target.Toughest(Unit.Count(2))),
        Action.Slow(Unit.Percent(35), Unit.Seconds(2.5), Target.Toughest(Unit.Count(2))),
      ),
    ],
    Look.Ink(Colour.Spectral),
  ),
  // batch 11: the Saffron Crown's peel (a Legendary topping's: src/game/peels.ts): the red gold, a smack now and then
  // landing gilded, harder and paying a little
  'topping:saffroncrown': Ability(
    'Red Gold',
    [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Damage(Unit.Mult(1.5), Target.Smacked(Unit.Px(140))),
        Action.Tips(Unit.Amount(3)),
      ),
    ],
    Look.Gold(Colour.Amber),
  ),
  // selling run 2: The Appraiser's peel (a Legendary topping's): its loupe sizes up the toughest foot now and then (it
  // takes more damage for a while) and the valuation pays a few tips
  'topping:appraiser': Ability(
    'Valuation',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(4), Target.Toughest(Unit.Count(1))),
        Action.Tips(Unit.Amount(4)),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),

  // ——— Act 7 · Comics: places, bosses and villain feet ———
  'place:metropizza': Ability(
    'Searchlight',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Mark(Unit.Mult(1.6), Unit.Seconds(4), Target.Toughest(Unit.Count(2))),
        Action.Damage(Unit.Mult(2), Target.Toughest(Unit.Count(2))),
      ),
    ],
    Look.Zap(Colour.Gold),
  ),
  'place:doomlab': Ability(
    'Mad Science',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Chain(Unit.Mult(1.4), Unit.Count(4), Target.Random(Unit.Count(1))),
        Action.Slow(Unit.Percent(30), Unit.Seconds(2), Target.All),
      ),
    ],
    Look.Zap(Colour.Green),
  ),
  'boss:lexlugtoe': Ability(
    'Hostile Takeover',
    [
      Effect.OnKill(
        Unit.Chance(35),
        Action.Tips(Unit.Amount(3)),
        Action.Damage(Unit.Mult(1.5), Target.Killed(Unit.Px(170))),
      ),
    ],
    Look.Gold(Colour.Green),
  ),
  'boss:doomstomp': Ability(
    'Comeback',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(11), Target.All).Knock(Unit.Amount(1200)),
        Action.Stun(Unit.Seconds(1), Target.All),
      ).Speed(Unit.Mult(0.95)),
    ],
    Look.Slam(Colour.Moss),
  ),
  'boss:ultoe': Ability(
    'Upload',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(2), Target.Random(Unit.Count(4))),
        Action.Mark(Unit.Mult(1.3), Unit.Seconds(3), Target.Random(Unit.Count(4))),
      ),
    ],
    Look.Zap(Colour.Red),
  ),
  'boss:thanfoot': Ability(
    'The Snap',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(6), Target.All),
        Action.Execute(Unit.Percent(50), Target.All),
      ).Speed(Unit.Mult(0.85)),
    ],
    Look.Slam(Colour.Purple),
  ),
  'foot:henchman': Ability(
    'Gang Up',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Damage(Unit.Mult(1), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Burst(Colour.Red),
  ),
  'foot:jetpack': Ability(
    'Afterburner',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Burn(Unit.Mult(1.2), Unit.Seconds(3), Target.Front(Unit.Count(2))),
        Action.Knock(Unit.Amount(600), Target.Front(Unit.Count(2))),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'foot:goon': Ability(
    'Hired Muscle',
    [
      Effect.Stat(
        Stat.Knockback,
        Op.Add(Unit.Px(100)),
      ),
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(1)),
      ),
      Effect.Every(
        Unit.Seconds(7),
        Action.Throw(Prop.Grenade, Flight.Explode(Unit.Px(170), Unit.Mult(1.5)), Unit.Mult(3), Target.Random(Unit.Count(1))),
      ),
    ],
    Look.Burst(Colour.Gold),
  ),
  'foot:ultodrone': Ability(
    'Drone Swarm',
    [
      Effect.Every(
        Unit.Seconds(3),
        Action.Damage(Unit.Mult(1), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Zap(Colour.Cyan),
  ),

  // ——— Act 8 · Norse: places, bosses and feet ———
  'place:jotunheim': Ability(
    'Land of Giants',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Freeze(Unit.Seconds(2), Target.Front(Unit.Count(2))),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(4), Target.Front(Unit.Count(2))),
      ),
    ],
    Look.Frost(Colour.Cyan),
  ),
  'place:bifrost': Ability(
    'Rainbow Bridge',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(8), Target.All).Knock(Unit.Amount(900)),
        Action.Stun(Unit.Seconds(1.5), Target.All),
        Action.Tips(Unit.Amount(8)),
      ),
    ],
    Look.Burst(Colour.Gold),
  ),
  'boss:fenrir': Ability(
    'Gleipnir Snaps',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(7), Target.Front(Unit.Count(5))).Knock(Unit.Amount(1000)),
        Action.Stun(Unit.Seconds(1.2), Target.Front(Unit.Count(5))),
      ),
    ],
    Look.Slam(Colour.Iron),
  ),
  'boss:thrym': Ability(
    'Frost King',
    [
      Effect.Charged(
        Meter.Press,
        Action.Freeze(Unit.Seconds(4), Target.All),
        Action.Mark(Unit.Mult(1.6), Unit.Seconds(5), Target.All),
      ),
    ],
    Look.Frost(Colour.Cyan),
  ),
  'boss:jormungandr': Ability(
    'World Serpent',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Damage(Unit.Mult(3), Target.Random(Unit.Count(3))),
        Action.Slow(Unit.Percent(50), Unit.Seconds(3), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Ink(Colour.Green),
  ),
  'boss:surtr': Ability(
    'Ragnarök',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(12), Target.All).Knock(Unit.Amount(1200)),
        Action.Burn(Unit.Mult(2), Unit.Seconds(5), Target.All),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Fire(Colour.Orange),
  ),
  'foot:frostgiant': Ability(
    'Giant\'s Chill',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Freeze(Unit.Seconds(1.5), Target.Smacked(Unit.Px(170))),
        Action.Damage(Unit.Mult(1), Target.Smacked(Unit.Px(170))),
      ),
    ],
    Look.Frost(Colour.Cyan),
  ),
  'foot:draugr': Ability(
    'Barrow Blaze',
    [
      Effect.OnKill(
        Unit.Chance(30),
        Action.Burn(Unit.Mult(1.5), Unit.Seconds(3), Target.Killed(Unit.Px(200))),
        Action.Damage(Unit.Mult(1.5), Target.Killed(Unit.Px(200))),
      ),
    ],
    Look.Fire(Colour.Green),
  ),
  'foot:troll': Ability(
    'Sunlight',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Stun(Unit.Seconds(2.5), Target.Toughest(Unit.Count(1))),
        Action.Mark(Unit.Mult(2), Unit.Seconds(3), Target.Toughest(Unit.Count(1))),
      ),
    ],
    Look.Burst(Colour.Gold),
  ),
  'foot:valkyrie': Ability(
    'Ride of the Valkyries',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(2.5), Target.Random(Unit.Count(2))),
        Action.Knock(Unit.Amount(600), Target.Random(Unit.Count(2))),
      ),
    ],
    Look.Rain(Colour.White),
  ),
  // a kill sets the litter on three more feet, nipping and slowing them
  'foot:wolfpup': Ability(
    'Pack Hunt',
    [
      Effect.OnKill(
        Unit.Chance(35),
        Action.Damage(Unit.Mult(1.5), Target.Random(Unit.Count(3))),
        Action.Slow(Unit.Percent(30), Unit.Seconds(2), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Wind(Colour.Iron),
  ),
  // a pizza hit sends you berserk: the foot that did it and its neighbours take the fury
  'foot:berserker': Ability(
    'Berserkergang',
    [
      Effect.OnStomp(
        Action.Damage(Unit.Mult(3), Target.Stomper(Unit.Px(200))).Knock(Unit.Amount(700)),
        Action.Stun(Unit.Seconds(0.8), Target.Stomper(Unit.Px(200))),
      ),
    ],
    Look.Fire(Colour.Red),
  ),
  // a shield for your weakest pizza and a shove for the front feet, on a steady beat (the skjaldborg: the shield wall)
  'foot:shieldmaiden': Ability(
    'Skjaldborg',
    [
      Effect.Every(
        Unit.Seconds(9),
        Action.Shield(Unit.Count(1), Target.WeakestPizza).Bare,
        Action.Knock(Unit.Amount(650), Target.Front(Unit.Count(2))),
      ),
    ],
    Look.Heal(Colour.Navy),
  ),
  // thought and memory: the ravens mark the two front feet and dive on them; a kill may bring back a stolen tip
  'foot:raven': Ability(
    'Huginn and Muninn',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Mark(Unit.Mult(1.4), Unit.Seconds(3), Target.Front(Unit.Count(2))),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(2))),
      ),
      Effect.OnKill(
        Unit.Chance(25),
        Action.Tips(Unit.Amount(2)),
      ),
    ],
    Look.Wind(Colour.Raven),
  ),
  // the saga sings the front feet's doom: they take more from everything for a while
  'foot:skald': Ability(
    'Saga of Doom',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(4), Target.Front(Unit.Count(3))),
        Action.Damage(Unit.Mult(1), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  // a stomp on your table and the rune-ward answers: a shield on your weakest pizza, and the stomper hammered and dazed
  'foot:dwarfboot': Ability(
    'Rune-Forged',
    [
      Effect.OnStomp(
        Action.Shield(Unit.Count(1), Target.WeakestPizza).EveryNth(Unit.Count(2)),
        Action.Damage(Unit.Mult(2.5), Target.Stomper(Unit.Px(160))),
        Action.Stun(Unit.Seconds(0.8), Target.Stomper(Unit.Px(160))),
      ),
    ],
    Look.Heal(Colour.Brass),
  ),
  // the fire of Muspelheim rolls over the front feet, burning them and driving them back
  'foot:muspel': Ability(
    'Fire of Muspelheim',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Burn(Unit.Mult(2), Unit.Seconds(4), Target.Front(Unit.Count(3))),
        Action.Knock(Unit.Amount(400), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),

  // ——— Act 9 · Greek myths: its place, event, feet, Titans and bosses ———
  'place:labyrinth': Ability(
    'Dead End',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Stun(Unit.Seconds(1.5), Target.Front(Unit.Count(3))),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Burst(Colour.Brown),
  ),
  'place:tartarus': Ability(
    'River Styx',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Slow(Unit.Percent(40), Unit.Seconds(3), Target.Smacked(Unit.Px(180))),
        Action.Mark(Unit.Mult(1.3), Unit.Seconds(3), Target.Smacked(Unit.Px(180))),
      ),
    ],
    Look.Ink(Colour.Cyan),
  ),
  'event:charybdis': Ability(
    'Whirlpool',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(6), Target.All),
        Action.Slow(Unit.Percent(50), Unit.Seconds(4), Target.All),
        Action.Stun(Unit.Seconds(1), Target.All),
      ),
    ],
    Look.Wind(Colour.Cyan),
  ),
  'foot:satyr': Ability(
    'Panic',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Stun(Unit.Seconds(1.2), Target.Smacked(Unit.Px(150))),
      ),
    ],
    Look.Burst(Colour.Green),
  ),
  'foot:cyclops': Ability(
    'One Eye Open',
    [
      Effect.Stat(
        Stat.CritChance,
        Op.Add(Unit.Chance(10)),
      ),
    ],
    Look.Burst(Colour.Red),
  ),
  'foot:harpy': Ability(
    'Snatch and Grab',
    [
      Effect.OnKill(
        Unit.Chance(30),
        Action.Tips(Unit.Amount(3)),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'foot:titantoes': Ability(
    'Titan Stomp',
    [
      Effect.Charged(
        Meter.Auto,
        Action.Damage(Unit.Mult(11), Target.All).Knock(Unit.Amount(1300)),
        Action.Stun(Unit.Seconds(1.2), Target.All),
      ).Speed(Unit.Mult(0.85)),
    ],
    Look.Slam(Colour.Brown),
  ),
  'foot:hoplite': Ability(
    'Phalanx',
    [
      Effect.WaveStart(
        Action.Shield(Unit.Count(1), Target.EveryPizza),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Heal(Colour.Bronze),
  ),
  'foot:siren': Ability(
    'Siren Song',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Stun(Unit.Seconds(1.2), Target.All),
        Action.Mark(Unit.Mult(1.3), Unit.Seconds(3), Target.All),
      ),
    ],
    Look.Wind(Colour.Cyan),
  ),
  'foot:gorgonsnake': Ability(
    'Venom',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Burn(Unit.Mult(1), Unit.Seconds(3), Target.Smacked()),
      ),
    ],
    Look.Ink(Colour.Green),
  ),
  'foot:kronos': Ability(
    'Time Stop',
    [
      Effect.Charged(
        Meter.Press,
        Action.Stun(Unit.Seconds(4), Target.All),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(4), Target.All),
      ).Speed(Unit.Mult(1.05)),
    ],
    Look.Zap(Colour.OldGold),
  ),
  'foot:atlas': Ability(
    'Weight of the World',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Damage(Unit.Mult(5), Target.Toughest(Unit.Count(1))).Knock(Unit.Amount(900)),
        Action.Stun(Unit.Seconds(1.5), Target.Toughest(Unit.Count(1))),
      ),
    ],
    Look.Burst(Colour.Blue),
  ),
  'foot:hyperion': Ability(
    'Solar Flare',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Burn(Unit.Mult(2), Unit.Seconds(3), Target.Random(Unit.Count(3))),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'boss:minotaur': Ability(
    'Bull Rush',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(7), Target.Front(Unit.Count(4))).Knock(Unit.Amount(1300)),
        Action.Stun(Unit.Seconds(1.5), Target.Front(Unit.Count(4))),
      ),
    ],
    Look.Wind(Colour.Brown),
  ),
  'boss:medusa': Ability(
    'Stone Gaze',
    [
      Effect.Charged(
        Meter.Press,
        Action.Freeze(Unit.Seconds(3), Target.All),
        Action.Mark(Unit.Mult(1.6), Unit.Seconds(5), Target.All),
      ),
    ],
    Look.Frost(Colour.Gorgon),
  ),
  'boss:cerberus': Ability(
    'Three Tempers',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Burn(Unit.Mult(1.5), Unit.Seconds(3), Target.Front(Unit.Count(1))),
        Action.Freeze(Unit.Seconds(1.5), Target.Toughest(Unit.Count(1))),
        Action.Slow(Unit.Percent(50), Unit.Seconds(3), Target.Random(Unit.Count(2))),
        Action.Damage(Unit.Mult(2), Target.Random(Unit.Count(2))),
      ),
    ],
    Look.Fire(Colour.Red),
  ),
  'boss:hades': Ability(
    'Shadow Grasp',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Execute(Unit.Percent(30), Target.Front(Unit.Count(2))),
        Action.Damage(Unit.Mult(2.5), Target.Front(Unit.Count(2))),
      ),
    ],
    Look.Ink(Colour.Purple),
  ),

  // ——— Act 10 · Finale: places, echoes and the four finale fights ———
  'place:oven': Ability(
    'Memory Lane',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Damage(Unit.Mult(3), Target.Random(Unit.Count(3))),
        Action.Stun(Unit.Seconds(1.2), Target.Random(Unit.Count(3))),
        Action.Tips(Unit.Amount(2)),
      ),
    ],
    Look.Zap(Colour.Purple),
  ),
  'place:firstpizzeria': Ability(
    'First Fire',
    [
      Effect.WaveStart(
        Action.Freshen(Unit.Count(2), Target.EveryPizza),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
        Action.Shield(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Fire(Colour.Orange),
  ),
  'foot:echobot': Ability(
    'Glitch Step',
    [
      Effect.OnSmack(
        Unit.Chance(25),
        Action.Stun(Unit.Seconds(1), Target.Smacked()),
        Action.Chain(Unit.Mult(1), Unit.Count(2), Target.Smacked()),
      ),
    ],
    Look.Zap(Colour.Electric),
  ),
  'foot:echoghost': Ability(
    'Phase Out',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Slow(Unit.Percent(50), Unit.Seconds(3), Target.Front(Unit.Count(2))),
        Action.Damage(Unit.Mult(2), Target.Front(Unit.Count(2))),
      ),
    ],
    Look.Ink(Colour.Spectral),
  ),
  'foot:echocowboy': Ability(
    'Low Gravity',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Knock(Unit.Amount(1300), Target.Front(Unit.Count(2))),
        Action.Slow(Unit.Percent(40), Unit.Seconds(3), Target.Front(Unit.Count(2))),
      ),
    ],
    Look.Wind(Colour.Spectral),
  ),
  'foot:echoclown': Ability(
    'Jousting Honk',
    [
      Effect.OnKill(
        Unit.Chance(35),
        Action.Knock(Unit.Amount(1100), Target.Killed(Unit.Px(200))),
        Action.Damage(Unit.Mult(2), Target.Killed(Unit.Px(200))),
      ),
    ],
    Look.Burst(Colour.Red),
  ),
  'foot:echodino': Ability(
    'Phalanx Claw',
    [
      Effect.OnSmack(
        Unit.Chance(20),
        Action.Damage(Unit.Mult(2), Target.Smacked(Unit.Px(160))),
        Action.Stun(Unit.Seconds(0.8), Target.Smacked(Unit.Px(160))),
      ),
    ],
    Look.Burst(Colour.Orchid),
  ),
  'boss:mirrorpeel': Ability(
    'Reflection',
    [
      Effect.OnStomp(
        Action.Damage(Unit.Mult(5), Target.Stomper()),
        Action.Mark(Unit.Mult(1.6), Unit.Seconds(4), Target.Stomper()),
      ),
    ],
    Look.Zap(Colour.Purple),
  ),
  // (the economy's EX (.claude/plans/peel-strength.md): every foot he sent pays a fixed buyout, so the tips are big
  // early and a modest share late, where a wave's tips are thousands; he buys, so the shop is cheaper and better. Waves
  // 80-90 on Extra Hot earned about 22% more tips than the average peel, under King Midas's; the discount isn't in that
  // count, so the late-game tip sink (.claude/plans/late-game.md) should look at his banked tips too)
  // (selling run 2: the merchant's peel sells too; its discount lowers what you paid, so no money loop, and it never
  // lets a sale pay more than you paid: only The Appraiser does)
  'boss:soleprop': Ability(
    'Hostile Takeover',
    [
      Effect.OnKill(Action.Tips(Unit.Amount(9))),
      Effect.Stat(
        Stat.ShopDiscount,
        Op.Add(Unit.Percent(25)),
      ),
      Effect.Stat(
        Stat.GuaranteedEpic,
        Op.Add(Unit.Count(1)),
      ),
      Effect.Stat(
        Stat.SellRate,
        Op.Add(Unit.Percent(25)),
      ),
    ],
    Look.Gold(Colour.Gold),
  ),
  'boss:ghostfuture': Ability(
    'Foresight',
    [
      Effect.OnSmack(
        Unit.Chance(30),
        Action.Damage(Unit.Mult(1.5), Target.Random(Unit.Count(1))),
        Action.Stun(Unit.Seconds(1), Target.Random(Unit.Count(1))),
      ),
    ],
    Look.Frost(Colour.Frost),
  ),
  'boss:soleunbound': Ability(
    'Every Peel at Once',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(14), Target.All).Knock(Unit.Amount(1300)),
        Action.Burn(Unit.Mult(1.5), Unit.Seconds(4), Target.All),
        Action.Freeze(Unit.Seconds(1.5), Target.All),
        Action.Tips(Unit.Amount(25)),
      ).Speed(Unit.Mult(0.85)),
    ],
    Look.Slam(Colour.Gold),
  ),

  // ——— Nemesis stages: Batpeel's Gotham (src/game/nemesis.ts; the Dark Kneader is in src/content/peels/nemesis.ts) ———
  'place:gotham': Ability(
    'Rooftop Vigil',
    [
      Effect.Every(
        Unit.Seconds(7),
        Action.Slow(Unit.Percent(30), Unit.Seconds(3), Target.All),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(4), Target.Toughest(Unit.Count(1))),
        Action.Stun(Unit.Seconds(1), Target.Toughest(Unit.Count(1))),
      ),
    ],
    Look.Ink(Colour.Blue),
  ),
  'boss:bunion': Ability(
    'Venom',
    [
      Effect.Stat(
        Stat.Damage,
        Op.Add(Unit.Amount(2)),
      ),
      Effect.Stat(
        Stat.Knockback,
        Op.Add(Unit.Px(80)),
      ),
      Effect.Every(
        Unit.Seconds(9),
        Action.Damage(Unit.Mult(5), Target.Toughest(Unit.Count(1))).Knock(Unit.Amount(1200)),
        Action.Stun(Unit.Seconds(1.5), Target.Toughest(Unit.Count(1))),
      ),
    ],
    Look.Burst(Colour.Green),
  ),
  'boss:jokester': Ability(
    'Last Laugh',
    [
      Effect.Charged(
        Meter.Press,
        Action.Stun(Unit.Seconds(2.5), Target.All),
        Action.Damage(Unit.Mult(5), Target.All),
        Action.Tips(Unit.Amount(10)),
      ),
      Effect.Every(
        Unit.Seconds(6),
        Action.Throw(Prop.Card, Flight.Explode(Unit.Px(150), Unit.Mult(1)), Unit.Mult(2), Target.Random(Unit.Count(1))),
      ),
    ],
    Look.Gold(Colour.Lime),
  ),

  // ——— Nemesis bosses: Kratos in Tartarus (src/core/bosses/titanking.ts, zeus.ts) ———
  'boss:titanking': Ability(
    'Time Eater',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Slow(Unit.Percent(45), Unit.Seconds(3), Target.All),
        Action.Stun(Unit.Seconds(1), Target.Toughest(Unit.Count(1))),
      ),
      Effect.OnKill(
        Unit.Chance(20),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Frost(Colour.Gold),
  ),
  'boss:zeus': Ability(
    'King of the Sky',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(7), Target.All).Knock(Unit.Amount(400)),
        Action.Stun(Unit.Seconds(1.5), Target.All),
        Action.Shield(Unit.Count(1), Target.EveryPizza).Bare,
      ).Speed(Unit.Mult(0.9)),
      Effect.Every(
        Unit.Seconds(7),
        Action.Throw(Prop.Bolt, Flight.Straight, Unit.Mult(3), Target.Toughest(Unit.Count(1))),
      ),
    ],
    Look.Zap(Colour.Thunder),
  ),
  // ——— Nemesis bosses: the comic heroes' minis (src/core/bosses/comics.ts) ———
  'boss:redsole': Ability(
    'Cosmic Crouton',
    [
      Effect.Every(
        Unit.Seconds(9),
        Action.Damage(Unit.Mult(4), Target.Random(Unit.Count(1))).Knock(Unit.Amount(300)),
        Action.Stun(Unit.Seconds(1.5), Target.Random(Unit.Count(1))),
      ),
      Effect.OnKill(
        Unit.Chance(20),
        Action.Tips(Unit.Amount(2)),
      ),
    ],
    Look.Zap(Colour.Azure),
  ),
  'boss:venomnom': Ability(
    'We Are Hungry',
    [
      Effect.OnSmack(
        Unit.Chance(15),
        Action.Slow(Unit.Percent(50), Unit.Seconds(2.5), Target.Smacked()),
        Action.Damage(Unit.Mult(1), Target.Smacked(Unit.Px(120))),
      ),
      Effect.Every(
        Unit.Seconds(10),
        Action.Heal(Unit.Count(1), Target.WeakestPizza),
      ),
    ],
    Look.Ink(Colour.Periwinkle),
  ),
  'boss:cheetoe': Ability(
    'Pounce',
    [
      Effect.Every(
        Unit.Seconds(5),
        Action.Damage(Unit.Mult(3), Target.Front(Unit.Count(1))).Knock(Unit.Amount(400)),
        Action.Stun(Unit.Seconds(1), Target.Front(Unit.Count(1))),
      ),
      Effect.Stat(
        Stat.Radius,
        Op.Add(Unit.Px(6)),
      ),
    ],
    Look.Wind(Colour.Tawny),
  ),
  // ——— Nemesis: King Leonidas at the Hot Gates (src/core/bosses/leonidas.ts) ———
  'place:hotgates': Ability(
    'This Is Where We Hold',
    [
      Effect.Every(
        Unit.Seconds(8),
        Action.Knock(Unit.Amount(260), Target.Front(Unit.Count(3))),
        Action.Stun(Unit.Seconds(1), Target.Front(Unit.Count(3))),
        Action.Damage(Unit.Mult(1.5), Target.Front(Unit.Count(3))),
      ),
    ],
    Look.Burst(Colour.Bronze),
  ),
  'boss:immortalbrute': Ability(
    'Blade on a Chain',
    [
      Effect.Every(
        Unit.Seconds(6),
        Action.Damage(Unit.Mult(3), Target.Front(Unit.Count(2))).Knock(Unit.Amount(300)),
        Action.Burn(Unit.Mult(1), Unit.Seconds(2), Target.Front(Unit.Count(2))),
      ),
      Effect.OnKill(
        Unit.Chance(15),
        Action.Shield(Unit.Count(1), Target.WeakestPizza).Cap(Unit.Count(1)),
      ),
    ],
    Look.Wind(Colour.Iron),
  ),
  'boss:xerxes': Ability(
    'Arrows Blot Out the Sun',
    [
      Effect.Charged(
        Meter.Press,
        Action.Damage(Unit.Mult(5), Target.All).Knock(Unit.Amount(200)),
        Action.Mark(Unit.Mult(1.5), Unit.Seconds(6), Target.All),
        Action.Tips(Unit.Amount(15)),
      ).Speed(Unit.Mult(0.9)),
    ],
    Look.Gold(Colour.Gold),
  ),

  // ——— Event shinies use their event's ability (see abilityKey) ———
};

// ——— Zombified foot peels (src/game/peels.ts, group zombieFoot): each keeps its foot peel's own ability and adds
// Zombie Outbreak on top. Built from the foot peels, so a new foot's zombified peel comes with its ability. ———
for (const k of Object.keys(ABILITIES)) {
  const ft = FOOT_BY_ID[k.slice(5)];
  // (only feet that can be zombified: no bosses, boss fight pieces or undead)
  if (!k.startsWith('foot:') || !ft || !zombifiableType(ft)) continue;
  const base = ABILITIES[k];
  ABILITIES[`zombie:${k.slice(5)}`] = { ...base, name: `Zombie ${base.name}`, zombie: true };
}

/** Shiny peels use their base type's ability. */
export function abilityKey(peelId: string): string {
  if (peelId.startsWith('shiny:')) return `foot:${peelId.slice(6)}`;
  if (peelId.startsWith('shinyev:')) return `event:${peelId.slice(8)}`;
  return peelId;
}

export function abilityFor(peelId: string): Ability {
  return ABILITIES[abilityKey(peelId)] ?? ABILITIES.classic;
}

/** Peels with no ability of their own (they'd fall back to the Classic's Peel Slam). Every peel but the
 * Classic needs one: a new foot, boss, pizza, location or event gets its peel automatically, but its
 * ability is written by hand in ABILITIES. The dev build reports these at boot. */
export function peelsWithoutAbility(ids: string[]): string[] {
  return ids.filter((id) => id !== 'classic' && !ABILITIES[abilityKey(id)]);
}

// ——— plain-English descriptions (the effects' own words: src/effects/actionWords.ts, 'full') ———
const fmtX = (x: number) => `${Number.isInteger(x) ? x : x.toFixed(1)}×`;

/** An always-on part's stats, in words ("+10% crit chance, +100% crit damage"). */
function statWords(stats: readonly StatData[]): string {
  // (a lone stat's fuller line, unless it has a colon of its own: one after "Always on:" is enough)
  const line = joinPhrases(stats.map((s) => statPhrase(s, 1)).filter((p): p is Phrase => !!p).map((p) => (p.alone?.includes(':') ? { ...p, alone: undefined } : p)));
  // (mid-sentence, after "Always on:")
  return line.charAt(0).toLowerCase() + line.slice(1);
}

/** A part in words: "Every 5s: hit every foot…", "Always on: +2 smack damage". */
function partWords(p: AbilityPart): string {
  if (!p.effect || p.effect.kind === 'onLosses') return `Always on: ${statWords(p.stats ?? [])}`;
  return effects.describe(p.effect, 'full').replace(/\{slam\}/g, slamPrompt());
}

/** Zombie Outbreak, in words (the heal cap is the current heat's). */
export function zombiePerkText(): string {
  const z = ZOMBIE_PERK;
  const pct = (p: number) => `${Math.round(p * 100)}%`;
  return (
    `Zombie Outbreak: ${pct(z.killHeal)} of kills heal a slice on your weakest pizza. ${pct(z.turn)} of smacks turn an ordinary foot into a friendly zombie: ` +
    `it holds still and can't be hurt, bites a foot up to a lane away for ${fmtX(z.bite)}, then bursts for ${fmtX(z.blast)} on the feet around it. ` +
    `A bitten foot that lives turns too (${z.links} zombies at most), and a bite or burst that kills heals a slice. Up to ${z.heals[Math.max(0, Math.min(4, runHeatRank()))]} slices a wave on this heat.`
  );
}

/** "Every 5s: hit 4 random feet for 2× smack damage." */
export function describeAbility(a: Ability): string {
  if (!a.zombie) return describeOwn(a);
  // (the Zombie Toes peel is all perk; a zombified foot peel has its foot's ability, then the perk)
  const own = a.effects.length || a.desc ? describeOwn(a) : '';
  return own ? `${own} ${zombiePerkShort()}` : zombiePerkText();
}

/** Zombie Outbreak in brief, after a zombified foot peel's own ability (the Zombie Toes peel spells it out). */
export function zombiePerkShort(): string {
  const z = ZOMBIE_PERK;
  const pct = (p: number) => `${Math.round(p * 100)}%`;
  return `Plus Zombie Outbreak: ${pct(z.killHeal)} of kills heal a slice, and ${pct(z.turn)} of smacks turn a foot into a friendly zombie that bites (${fmtX(z.bite)}) and bursts (${fmtX(z.blast)}); its kills heal too (up to ${z.heals[Math.max(0, Math.min(4, runHeatRank()))]} slices a wave).`;
}

function describeOwn(a: Ability): string {
  if (a.desc) return a.desc.replace(/\{slam\}/g, slamPrompt());
  const main = `${partWords(a.own)}.`;
  const out = a.also ? `${main} ${partWords(a.also)}.` : main;
  if (!a.extra) return out;
  const more = fill(a.extra);
  return `${out} ${more.charAt(0).toUpperCase()}${more.slice(1)}.`;
}

export function abilityKindLabel(a: Ability): string {
  if (a.kind === 'active') return 'ACTIVE';
  if (a.kind === 'auto') return 'AUTO';
  return 'PASSIVE';
}

/** The style and colour one of an ability's actions shows with (its own look for its kind, or the ability's). */
export function abilityStyle(a: Ability, kind: ActionData['a']): { style: Vfx; colour: number } {
  return styleFor(a.look, kind, { style: a.vfx, colour: a.color });
}
