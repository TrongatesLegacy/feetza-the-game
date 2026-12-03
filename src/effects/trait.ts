// Effect.Trait: one of a foot's traits (armour that cracks, a dodge, splitting on death…), declared with its numbers.
// A foot type lists its traits by typed name (`traits: [Trait.Heavy, Trait.Zigzag]` in src/content/feet/); each
// trait's effect, with its numbers, is declared once in src/data/footTraits.ts, and applied to the foot type with
// Source.Foot(id) into its trait book (footTraits(type)). The core asks a foot for a trait by its typed name
// (FootState.has(Trait.Dodge): off while it's disarmed; FootState.native: its type's own) and reads the trait's
// numbers from the book (FootState.trait(Trait.Woolly).soak), never a number of its own. The trait's words (the
// new-foot card's chip, the Pizzapedia's, the howTo and the tell for a foot with none of its own) are its describe().
//
//   Effect.Trait(Trait.Woolly, { soak: Unit.Amount(15) })      Sheep Socks: absorbs the first 15 damage
//
// Adding one: its id and numbers in TraitNums, its words in TRAIT_DEFS, its declaration in src/data/footTraits.ts,
// then the core reads it where it acts.

import { Tag, type TagId } from './tags';
import { effectKind } from './kind';
import type { Amount, Chance, Count, Mult, Percent, Px, Rate, Seconds } from './units';

/** Each trait's numbers, by name (each in its unit). */
export interface TraitNums {
  /** Sidesteps when hit: the chance a smack makes it. */
  dodge: { chance: Chance };
  feint: Record<string, never>;
  /** Damages the pizza below while hovering: a slice each time its cloud fills (it fills at `rate` a second). */
  stink: { rate: Rate };
  /** Periodically intangible: out for `out` at the end of each cycle (a boss's cycle is longer). */
  phase: { cycle: Seconds; bossCycle: Seconds; out: Seconds };
  revive: Record<string, never>;
  /** Descends in rocket bursts: `burst` of each `cycle` at `fast` × its speed, the rest at `coast` ×. */
  burst: { cycle: Seconds; burst: Seconds; fast: Mult; coast: Mult };
  /** Weaves side to side: `weave` px each way (`laned` px for a foot sharing its pizza). */
  zigzag: { weave: Px; laned: Px };
  /** Leaves after a while: its first hover is `hover`, and it escapes after `after` on screen. */
  flee: { hover: Seconds; after: Seconds };
  immuneSlow: Record<string, never>;
  immuneBurn: Record<string, never>;
  /** Spawns in groups of `group`. */
  swarm: { group: Count };
  /** Recovers quickly from knockback (its dive's pull back down, px/s²). */
  flutter: { recover: Amount };
  wide: Record<string, never>;
  /** Splits into `babies` baby feet on death. */
  split: { babies: Count };
  /** Blinks to another pizza: at `rate` a second, after `after` of its hover. */
  teleport: { rate: Rate; after: Percent };
  /** Shrugs off knockback: takes `knock` × of it. */
  heavy: { knock: Mult };
  /** Huge knockback (`knock` ×), slow recovery. */
  floaty: { knock: Mult; recover: Amount };
  glossy: Record<string, never>;
  soggy: Record<string, never>;
  /** Barely hovers: `hover`. */
  rush: { hover: Seconds };
  /** Faster below `below` of its health. */
  enrage: { below: Percent };
  /** Each smack strips `strips` armour. */
  crack: { strips: Count };
  pierce: Record<string, never>;
  parry: Record<string, never>;
  /** Feet within `reach` px move `speed` faster. */
  cheer: { reach: Px; speed: Percent };
  /** Stomps again `after` into its stomp. */
  double: { after: Seconds };
  /** Regains `rate` of its health a second (a boss `boss`). */
  regen: { rate: Percent; boss: Percent };
  /** Changes pizza once, `at` of the way down its dive. */
  switch: { at: Percent };
  /** Trips back up at `rate` a second while diving. */
  clumsy: { rate: Rate };
  /** Absorbs the first `soak` damage. */
  woolly: { soak: Amount };
  tender: Record<string, never>;
  /** A stomped pizza burns another slice `after` later. */
  scorch: { after: Seconds };
  tiny: Record<string, never>;
  /** Unseen until it stomps; a smack shows it for `reveal`. */
  invisible: { reveal: Seconds };
  /** Pulls the aim toward it from within `reach` px, `pull` px a second. */
  magnet: { reach: Px; pull: Px };
  /** Hops to another pizza once, `at` of the way down. */
  hop: { at: Percent };
  guard: Record<string, never>;
  /** Gains an armour every `every` unhit, up to `most`. */
  bulk: { every: Seconds; most: Count };
  /** Steals `share` of the tips (at least `least`) when it stomps. */
  thief: { share: Percent; least: Amount };
  /** Stomps take `fresh` freshness instead of slices. */
  spoil: { fresh: Amount };
  tag: Record<string, never>;
  /** A smack on it stuns the peel for `stun`. */
  pinch: { stun: Seconds };
  /** Buried until `until` of its hover. */
  bury: { until: Percent };
  /** Heals the feet within `reach` px by `heal` of their health, at `rate` a second. */
  medic: { rate: Rate; reach: Px; heal: Percent };
  /** A smack on it slows the peel for `slow`. */
  sticky: { slow: Seconds };
  /** Sways `sway` px each way in its lane as it hovers. */
  roll: { sway: Px };
  /** Floats back up at `rate` a second once `at` of the way down its dive. */
  antigrav: { at: Percent; rate: Rate };
  crusty: Record<string, never>;
  mimic: Record<string, never>;
  insulated: Record<string, never>;
}
export type TraitId = keyof TraitNums;

/** A trait's words: its chip (the new-foot card, the Pizzapedia, the cuff's badge glyph is its first word), and the
 *  one-line answer and tell a foot with no hand-written ones gets. Each is worked out from the trait's numbers. */
interface TraitWords<T extends TraitId> {
  chip: (n: TraitNums[T]) => string;
  how?: (n: TraitNums[T]) => string;
  tell?: (n: TraitNums[T]) => string;
}

const same = (s: string) => () => s;
const GROUPS = ['none', 'ones', 'twos', 'threes', 'fours', 'fives'];

/** Every trait's words. */
export const TRAIT_DEFS: { [T in TraitId]: TraitWords<T> } = {
  dodge: { chip: same('🌀 Dodges smacks'), how: same('Smack again right after it sidesteps'), tell: same('It leans before it dodges') },
  feint: { chip: same('🩰 Fakes a stomp'), how: same('Wait out the fake dip, then smack'), tell: same('It dips halfway, then pulls up') },
  stink: { chip: same('💨 Stink cloud'), how: same('Smack it before the cloud builds'), tell: same('Green fumes gather below it') },
  phase: { chip: same('👻 Phases out'), how: same('Hit it while it is solid'), tell: same('It flickers before it fades out') },
  revive: { chip: same('🧟 Gets back up once'), how: same('Smack it twice: it gets back up once'), tell: same('It lies still, then springs up') },
  burst: { chip: same('🚀 Rocket bursts'), how: same('Hit it between rocket bursts'), tell: same('Flames flare before each burst') },
  zigzag: { chip: same('〰️ Zig-zags'), how: same('Aim at its middle path'), tell: same('It sways side to side') },
  flee: { chip: same('🏃 Escapes if ignored'), how: same('Smack it before it runs off'), tell: same('It hovers high and nervous') },
  immuneSlow: { chip: same('🧊 Immune to slows'), how: same('Burns and damage still work'), tell: same('Frost slides right off it') },
  immuneBurn: { chip: same('🔥 Immune to burns'), how: same('Slows and damage still work'), tell: same('Flames fizzle on it') },
  swarm: { chip: same('👶 Arrives in groups'), how: same('Use area smacks on the group'), tell: (n) => `They arrive in ${GROUPS[n.group] ?? `groups of ${n.group}`}` },
  flutter: { chip: same('🪽 Bounces back fast'), how: same('Keep hitting: it bounces back fast'), tell: same('It springs back after knockback') },
  wide: { chip: same('↔️ Squashes neighbours'), how: same('Stop it early: it squashes neighbours'), tell: same('Its huge sole shadows two pizzas') },
  split: { chip: same('✂️ Splits in two'), how: same('Be ready for the babies it drops'), tell: same('It wobbles when it is about to pop') },
  teleport: { chip: same('✨ Teleports'), how: same('Watch for where it reappears'), tell: same('A sparkle marks its next spot') },
  heavy: { chip: same('🪨 Resists knockback'), how: same('Damage it: knockback barely works'), tell: same('It barely moves when smacked') },
  floaty: { chip: same('🎈 Floats high when hit'), how: same('Knock it high, then finish it'), tell: same('It drifts up when hit') },
  glossy: { chip: same('💅 First smack slips off'), how: same('The first smack slips: hit twice'), tell: same('Its shine means the first hit slips') },
  soggy: { chip: same('💦 Leaves pizza soggy'), how: same('Stop it: the next stomp hits harder'), tell: same('It drips on the way down') },
  rush: { chip: same('⚡ Barely hovers'), how: same('React fast: it barely hovers'), tell: same('It drops almost at once') },
  enrage: { chip: same('😡 Enrages when hurt'), how: (n) => (n.below === 0.5 ? 'Finish it fast below half health' : `Finish it fast below ${Math.round(n.below * 100)}% health`), tell: same('Steam rises when it gets angry') },
  crack: { chip: same('🛡️ Armour cracks'), how: (n) => (n.strips === 1 ? 'Every smack strips its armour' : `Every smack strips ${n.strips} armour`), tell: same('Cracks spread with each hit') },
  pierce: { chip: same('📌 Pierces defences'), how: same('Shields will not stop it: smack it'), tell: same('Its heel is needle sharp') },
  parry: { chip: same('⚔️ Parries a smack'), how: same('Feint: its first smack is parried'), tell: same('It glints just before it parries') },
  cheer: { chip: same('🔔 Speeds up allies'), how: same('Take it out to slow the others'), tell: same('Confetti around nearby feet') },
  double: { chip: same('🦖 Double stomp'), how: same('Knock it off before the second stomp'), tell: same('It bounces for a second stomp') },
  regen: { chip: same('❤️‍🩹 Regenerates'), how: same('Burst it down before it heals'), tell: same('A green glow while it heals') },
  switch: { chip: same('🔀 Switches pizzas'), how: same('Watch it switch pizzas mid-dive'), tell: same('It turns as it changes targets') },
  clumsy: { chip: same('🤕 Clumsy'), how: same('Punish it when it trips'), tell: same('It wobbles before it trips') },
  woolly: { chip: (n) => `🧶 Absorbs ${n.soak} damage`, how: same('Its wool soaks the first hits'), tell: same('Thick wool on its sock') },
  tender: { chip: same('🔥 Every smack crits'), how: same('Every smack crits: easy points'), tell: same('Its skin is bright red') },
  scorch: { chip: same('♨️ Scorches pizza'), how: same('Stop it: its stomp burns an extra slice'), tell: same('Embers fall from its sole') },
  tiny: { chip: same('🎯 Tiny target') },
  invisible: { chip: same('👻 Invisible until it stomps'), how: same('Watch for its shadow on the pizza'), tell: same('Only its shadow shows') },
  magnet: { chip: same('🧲 Pulls your aim'), how: same('Fight the pull on your aim'), tell: same('Your peel drifts toward it') },
  hop: { chip: same('🦘 Hops between pizzas'), how: (n) => (n.at === 0.5 ? 'It hops pizzas halfway down' : `It hops pizzas ${Math.round(n.at * 100)}% of the way down`), tell: same('Its spring coils before the hop') },
  guard: {
    chip: same('🛡️ Shield: smack it off'),
    how: same(
      'Smash the shield (its badge’s bar is the smacks left; a Peel Slam takes several; what fires by itself, like toppings, drones, a peel’s passive throws and chain lightning, only wears it down slowly and can’t break it, a chain spends a jump on it, and it can’t burn while the shield is up), then hit it hard before it re-arms',
    ),
    tell: same('Its badge’s amber ring counts down to a new shield'),
  },
  bulk: { chip: same('💪 Bulks up if ignored'), how: same('Hit it early before it bulks up'), tell: same('It flexes when it gains armour') },
  thief: { chip: same('💰 Steals tips'), how: same('Smack it to get your tips back'), tell: same('It eyes your tip jar') },
  spoil: { chip: same('🪰 Spoils freshness'), how: same('Stop it: it spoils freshness'), tell: same('Flies buzz around it') },
  tag: { chip: same('🖍️ Tags a pizza'), how: same('Clear tagged pizzas fast'), tell: same('Fresh paint marks a pizza') },
  pinch: { chip: same('🦀 Pinches your peel'), how: same('Smack fast twice to break free'), tell: same('Its claws snap open') },
  bury: { chip: same('⏳ Buried in sand'), how: same('Wait for it to surface'), tell: same('The sand shifts before it pops up') },
  medic: { chip: same('🩹 Heals other feet'), how: same('Take it out first'), tell: same('Green crosses heal nearby feet') },
  sticky: { chip: same('🌿 Sticky: slows your peel'), how: same('Leave it for area damage'), tell: same('It drips with kelp') },
  roll: { chip: same('🎳 Rolls across the table'), how: same('Track it as it rolls across'), tell: same('It spins sideways first') },
  antigrav: { chip: same('🪐 Floats back up'), how: same('Hit it at the bottom of a dive'), tell: same('It floats back up mid-dive') },
  crusty: { chip: same('✨ Drops Golden Crusts'), how: same('Smack it before it escapes'), tell: same('It glitters like a golden crust') },
  mimic: { chip: same('🎭 A fake Golden Foot'), how: same('It is not a real Golden Foot'), tell: same('A sly grin gives it away') },
  insulated: { chip: same('🥾 No burns, frost or zaps'), how: same('Smack it: burns, frost, slows and lightning do nothing'), tell: same('Gleaming insulated boots with a bolt badge') },
};

/** Every trait's name, typed: Trait.Heavy is 'heavy'. */
export const Trait = Object.fromEntries(Object.keys(TRAIT_DEFS).map((k) => [k[0].toUpperCase() + k.slice(1), k])) as {
  readonly [K in TraitId as Capitalize<K>]: K;
};

export interface TraitData<T extends TraitId = TraitId> {
  readonly kind: 'trait';
  trait: T;
  n: TraitNums[T];
}

/** A foot type's traits as applied (Source.Foot(id)): each trait's declaration, by its name. */
export type TraitBook = Map<TraitId, TraitData>;

/** Where a trait's effect is applied: its foot type's book. */
export interface TraitCtx {
  book: TraitBook;
}

const make = <T extends TraitId>(trait: T, n: TraitNums[T]): TraitData<T> => ({ kind: 'trait', trait, n });

/** Which part of a trait's words. */
export type TraitWordsId = 'chip' | 'how' | 'tell';

/** A trait's words from its declaration (its chip unless it says; '' when it has none of that part). */
export function traitWords<T extends TraitId>(e: TraitData<T>, which: TraitWordsId = 'chip'): string {
  const d = TRAIT_DEFS[e.trait] as TraitWords<T>;
  return d[which]?.(e.n) ?? '';
}

export const TraitEffect = effectKind('trait', make, {
  // (the foot type's book: the core reads it by the trait's name)
  apply: (e, ctx) => {
    if (ctx.traits) ctx.traits.book.set(e.trait, e as TraitData);
  },
  describe: (e) => traitWords(e),
  scale: (e) => e,
  tags: (e): TagId[] => [Tag.Trait(e.trait)],
  quiet: true,
});
