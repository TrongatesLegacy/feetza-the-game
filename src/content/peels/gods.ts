// The god peels: 17 Greek gods plus the Kratos Peel (the GREEK GODS section), and 14 Norse gods with Thor (the
// NORSE GODS section). Each row: its name, how it unlocks (a HeroGoal, see src/game/heroGoals.ts), its head
// (src/art/godHeads.ts) and its ability. Signature moves and passives are built by hand in src/game/godMoves.ts,
// keyed by `move` and the peel id. Myth figures are public domain, so they keep their names; the looks are ours.

import { Signature, type Ability } from '../../game/abilities';
import { Action, Colour, Effect, Op, Stat, Target, Unit } from '../../effects';
import { Look } from '../../data/perkVocab';
import { Move } from '../../data/moveNames';
import type { HeroGoal } from '../../game/heroGoals';
import { godLook, kratosLook, type GodArt, type GreekSymbol, type NorseSymbol } from '../../art/godHeads';
import type { PeelLook } from '../../art/peelArt';
import type { HeroPeel, HeroSub } from '../heroPeels';
import { save } from '../../systems/save';

const S = '{slam}';
const track = (key: string, need = 1, when?: Extract<HeroGoal, { kind: 'track' }>['when']): HeroGoal => ({ kind: 'track', key, need, when });

interface Row {
  id: string;
  name: string;
  sub: Extract<HeroSub, 'greek' | 'norse'>;
  goal: HeroGoal;
  how: string;
  look: () => PeelLook;
  ability: Ability;
}

const greek = (id: string, symbol: GreekSymbol, color: string, extra: Partial<GodArt> = {}) => godLook(`hero:${id}`, { pantheon: 'greek', symbol, color, ...extra });
const norse = (id: string, symbol: NorseSymbol, color: string, extra: Partial<GodArt> = {}) => godLook(`hero:${id}`, { pantheon: 'norse', symbol, color, ...extra });
const hex = (c: string) => parseInt(c.slice(1), 16);

/** How many of these peels you own (Zeus and Odin need the rest of their pantheon). */
const owned = (ids: string[]) => ids.filter((id) => save.peels.includes(`hero:${id}`)).length;
const GREEK = ['kratos', 'hera', 'poseidon', 'demeter', 'athena', 'apollo', 'artemis', 'ares', 'aphrodite', 'hephaestus', 'hermes', 'dionysus', 'hestia', 'hades', 'persephone', 'nike', 'nyx'];
const NORSE = ['thor', 'loki', 'frigg', 'freya', 'freyr', 'tyr', 'heimdall', 'baldur', 'hel', 'njord', 'skadi', 'idun', 'bragi'];

const C = {
  zeus: '#9fd8ff', hera: '#5fd0c0', poseidon: '#3ab0e0', demeter: '#e8c040', athena: '#8aa8ff', apollo: '#ffb020',
  artemis: '#d8e4f0', ares: '#e0402a', aphrodite: '#ff7ab8', hephaestus: '#ff8a2a', hermes: '#7be0a0', dionysus: '#9a4ad0',
  hestia: '#ff9a3a', hades: '#7a5aff', persephone: '#ff5a7a', nike: '#ffd23f', nyx: '#a08aff',
  odin: '#7ab8ff', thor: '#9fd8ff', loki: '#7be04a', frigg: '#c8b0ff', freya: '#ffb0d8', freyr: '#ffd23f', tyr: '#ff6a4a',
  heimdall: '#ffe680', baldur: '#fff2a0', hel: '#a8f0d8', njord: '#5fd8ff', skadi: '#d8f6ff', idun: '#ffd23f', bragi: '#ffb070',
};

const ROWS: Row[] = [
  // ——— GREEK GODS ———
  {
    id: 'zeus', name: 'Zeus', sub: 'greek',
    goal: { kind: 'value', read: () => owned(GREEK), need: GREEK.length },
    how: 'King of Olympus: unlock every other Greek god peel (all 17, the Kratos Peel included).',
    look: greek('zeus', 'bolt', C.zeus),
    ability: Signature('Wrath of Olympus', Move.WrathOlympus, Unit.Mult(0.8), Look.Burst(Colour.Thunder), `Signature (${S}): the sky splits, and for 3 s thunderbolts rain on every foot (×6 each, chaining to 2 more for ×2) while the screen flashes white with each strike. Passive, King of the Gods: wear Zeus’s look over any other god peel and its numbers go up 10%.`),
  },
  {
    id: 'kratos', name: 'Kratos Peel', sub: 'greek',
    // the best wave reached on Extra Hot or Inferno (the Persian-kills goal is King Leonidas's now: src/content/peels/leonidas.ts)
    goal: { kind: 'value', read: () => Math.max(save.best.extrahot?.wave ?? 0, save.best.inferno?.wave ?? 0), need: 100 },
    how: 'The Journey of Blood: reach wave 100 on Extra Hot (Inferno counts too).',
    look: kratosLook,
    ability: Signature('Spartan Rage', Move.Spartaaa, Unit.Mult(0.7), Look.Burst(Colour.Flame), `Signature (${S}): a bestial war roar, then 30 s of Spartan Rage. Smacks deal +100% damage and every smack hits all feet within 160 px (the rest take normal damage), burns them all (1.5×/s for 3 s), knocks them back hard and breaks shields and armour. The meter doesn’t fill while the rage lasts. Passive, Spinning Blade: a chained blade orbits your peel (×1 to every foot it passes, at most every 0.5 s a foot). While enraged it catches fire and spins twice as fast. One more blade at the start of each new act in the run, up to 5.`),
  },
  {
    id: 'hera', name: 'Hera', sub: 'greek',
    goal: track('aliveThirty'),
    how: 'Queen of the gods: keep every pizza alive for 30 waves in one run.',
    look: greek('hera', 'peacock', C.hera),
    ability: Signature('Queen’s Decree', Move.QueensDecree, Unit.Mult(0.95), Look.Burst(Colour.Teal), `Signature (${S}): every pizza is crowned for 15 s. The first stomp on each is turned back onto the foot (×5). Passive, Jealous Eye: a foot that stomps a crowned pizza is marked (×1.5 damage taken for 4 s).`),
  },
  {
    id: 'poseidon', name: 'Poseidon', sub: 'greek',
    goal: track('pierBeach'),
    how: 'Lord of the sea: clear The Pier and Shack Attack Beach Bar (beat their bosses) in one run.',
    look: greek('poseidon', 'trident', C.poseidon),
    ability: Signature('Earthshaker', Move.Earthshaker, Unit.Mult(0.9), Look.Burst(Colour.Ocean), `Signature (${S}): the trident strikes the table and a wall of water rises and sweeps across it: ×7 to every foot, a big knockback and 50% slow for 4 s. Passive, Sea Legs: +50% knockback.`, Effect.Stat(
      Stat.Knockback,
      Op.Add(Unit.Px(130)),
    )),
  },
  {
    id: 'demeter', name: 'Demeter', sub: 'greek',
    goal: track('regrow50'),
    how: 'Goddess of the harvest: regrow 50 slices in one run, counting every heal and the slices a pizza comes back with.',
    look: greek('demeter', 'wheat', C.demeter),
    ability: Signature('Harvest', Move.Harvest, Unit.Mult(1), Look.Burst(Colour.Wheat), `Signature (${S}): wheat bursts up between the pizzas. Every pizza regrows 2 slices and its freshness refills. Passive, Bounty: when a wave is cleared, a 15% chance of a free slice on your weakest pizza.`),
  },
  {
    id: 'athena', name: 'Athena', sub: 'greek',
    goal: track('frugal30'),
    how: 'Goddess of wisdom: reach wave 30 (from wave 1) owning no more than 5 toppings.',
    look: greek('athena', 'owl', C.athena),
    ability: Signature('Aegis', Move.Aegis, Unit.Mult(0.9), Look.Burst(Colour.Hydrangea), `Signature (${S}): the owl shield covers the whole table for 8 s. Nothing can stomp, so you can smack freely. Passive, Wisdom: when the shop opens, Athena points out the card that helps your build most.`),
  },
  {
    id: 'apollo', name: 'Apollo', sub: 'greek',
    goal: track('day20'),
    how: 'God of the sun: reach wave 20 in a run played in daylight, 7am to 7pm your local time.',
    look: greek('apollo', 'lyre', C.apollo),
    ability: Signature('Sun Chariot', Move.SunChariot, Unit.Mult(0.9), Look.Burst(Colour.Sunflower), `Signature (${S}): a blazing chariot drives across the sky. Every foot it passes is set alight (2×/s for 4 s). Passive, Muse: every 10th smack fires a sun arrow at a random foot (×3).`),
  },
  {
    id: 'artemis', name: 'Artemis', sub: 'greek',
    goal: track('oneSmack', 250),
    how: 'Goddess of the hunt: defeat 250 feet with a single smack each.',
    look: greek('artemis', 'bow', C.artemis),
    ability: Signature('Hunter’s Moon', Move.HuntersMoon, Unit.Mult(0.9), Look.Burst(Colour.Mist), `Signature (${S}): a silver moon rises. For 12 s every smack on the toughest foot is a crit. Passive, Huntress: every 4 s a silver arrow flies at the toughest foot (×3).`),
  },
  {
    id: 'ares', name: 'Ares', sub: 'greek',
    goal: track('hundredWave'),
    how: 'God of war: defeat 100 feet in one wave.',
    look: greek('ares', 'helmet', C.ares),
    ability: Signature('War Cry', Move.WarCry, Unit.Mult(0.9), Look.Burst(Colour.Crimson), `Signature (${S}): a bronze horn blares and you and every pizza go to war for 15 s: +50% damage, and a pizza bites any foot that stomps it (×3). Passive, Bloodlust: +2% damage for every foot defeated in the last 10 s.`),
  },
  {
    id: 'aphrodite', name: 'Aphrodite', sub: 'greek',
    goal: track('combo100'),
    how: 'Goddess of love: reach a 100 combo.',
    look: greek('aphrodite', 'shell', C.aphrodite),
    ability: Signature('Charm', Move.Charm, Unit.Mult(0.9), Look.Burst(Colour.Blush), `Signature (${S}): hearts float over every foot. For 6 s they’re smitten: they stop and wander back up the screen (bosses are only slowed). Passive, Beauty: +15% tips.`, Effect.Stat(
      Stat.CoinMult,
      Op.Add(Unit.Percent(15)),
    )),
  },
  {
    id: 'hephaestus', name: 'Hephaestus', sub: 'greek',
    goal: track('colossusNoSlices'),
    how: 'Smith of the gods: beat the Colossus without losing a slice.',
    look: greek('hephaestus', 'anvil', C.hephaestus),
    ability: Signature('Forge', Move.Forge, Unit.Mult(0.85), Look.Burst(Colour.Pumpkin), `Signature (${S}): an anvil drops onto the table. For 20 s every smack also hammers the anvil, firing sparks at 2 feet (×1 each). Passive, Smith: your peel can’t be stunned, slowed or snatched, and +2 smack damage.`, Effect.Stat(
      Stat.Damage,
      Op.Add(Unit.Amount(2)),
    )),
  },
  {
    id: 'hermes', name: 'Hermes', sub: 'greek',
    goal: track('tenSecWave', 10),
    how: 'Messenger of the gods: clear 10 waves in under 10 seconds each.',
    look: greek('hermes', 'caduceus', C.hermes),
    ability: Signature('Messenger', Move.Messenger, Unit.Mult(0.9), Look.Burst(Colour.Mint), `Signature (${S}): winged sandals. For 10 s a winged peel darts to each foot in turn and smacks it (×1.5, about 4 a second). Passive, Swift: a quarter of your smacks land twice, and +15% tips.`, Effect.Stat(
      Stat.DoubleChance,
      Op.Add(Unit.Chance(25)),
    ), Effect.Stat(
      Stat.CoinMult,
      Op.Add(Unit.Percent(15)),
    )),
  },
  {
    id: 'dionysus', name: 'Dionysus', sub: 'greek',
    goal: track('fivePizzaWaves', 25),
    how: 'God of the feast: clear 25 waves with 5 pizzas on the table.',
    look: greek('dionysus', 'grapes', C.dionysus),
    ability: Signature('Revel', Move.Revel, Unit.Mult(0.9), Look.Burst(Colour.Grape), `Signature (${S}): a party breaks out. For 10 s feet stagger about (50% slower), and every foot that falls over grows a slice back on your weakest pizza. Passive, Wine-Dark: every pizza on the table gets +1 slice at the start of each wave.`),
  },
  {
    id: 'hestia', name: 'Hestia', sub: 'greek',
    goal: { kind: 'value', read: () => save.runs, need: 25 },
    how: 'Keeper of the hearth: play 25 runs.',
    look: greek('hestia', 'hearth', C.hestia),
    ability: Signature('Hearth', Move.Hearth, Unit.Mult(1.1), Look.Burst(Colour.Apricot), `Signature (${S}): a warm glow fills the table. Every pizza’s slices and freshness are fully restored. Passive, Keeper of the Flame: freshness never drops below half.`),
  },
  {
    id: 'hades', name: 'Hades', sub: 'greek',
    goal: { kind: 'value', read: () => (save.bossesBeaten.includes('hades') ? 1 : 0), need: 1 },
    how: 'Lord of the underworld: beat Hades in Tartarus (wave 90).',
    look: greek('hades', 'bident', C.hades, { base: '#d8d2e0' }),
    ability: Signature('Underworld', Move.Underworld, Unit.Mult(0.9), Look.Burst(Colour.Indigo), `Signature (${S}): the floor cracks open. Every foot under 30% health is dragged down to the underworld, and the rest take ×5. Passive, Ferryman: every foot defeated pays 1 extra tip.`),
  },
  {
    id: 'persephone', name: 'Persephone', sub: 'greek',
    goal: track('reviveBoss'),
    how: 'Queen of two worlds: bring a pizza back from the dead (any revive), then beat the next boss with it still on the table.',
    look: greek('persephone', 'pomegranate', C.persephone),
    ability: Signature('Spring Returns', Move.SpringReturns, Unit.Mult(1), Look.Burst(Colour.Rose), `Signature (${S}): flowers bloom across the table. Once a run, a destroyed pizza comes back on full slices; any other time (or with nothing to bring back), every pizza regrows a slice. Passive, Two Seasons: alternate waves give +10% damage or +10% tips.`),
  },
  {
    id: 'nike', name: 'Nike', sub: 'greek',
    goal: track('wins', 10),
    how: 'Goddess of victory: win 10 runs.',
    look: greek('nike', 'wings', C.nike),
    ability: Signature('Victory Wings', Move.VictoryWings, Unit.Mult(0.9), Look.Burst(Colour.Gold), `Signature (${S}): golden wings unfold. For 12 s every kill keeps your combo going longer (+1.5 s on the combo timer) and pays +1 tip. Passive, Winning Streak: +5% damage for every boss beaten this run.`),
  },
  {
    id: 'nyx', name: 'Nyx', sub: 'greek',
    goal: track('night20'),
    how: 'Goddess of the night: reach wave 20 in a run played between midnight and 4am, your local time.',
    look: greek('nyx', 'veil', C.nyx, { base: '#d8d4e8' }),
    ability: Signature('Nightfall', Move.Nightfall, Unit.Mult(0.9), Look.Burst(Colour.Dusk), `Signature (${S}): total darkness for 5 s; only your peel glows. Every foot is stunned and marked (×1.5 damage taken for 6 s). Passive, Night Owl: +20% damage on night stages.`),
  },

  // ——— NORSE GODS ———
  {
    id: 'odin', name: 'Odin', sub: 'norse',
    goal: { kind: 'value', read: () => owned(NORSE), need: NORSE.length, when: { weekday: [3] } },
    how: 'The Allfather: unlock every other Norse god peel (all 13), then come back on a Wednesday (Woden’s day).',
    look: norse('odin', 'eye', C.odin),
    ability: Signature('Allfather', Move.Allfather, Unit.Mult(0.85), Look.Burst(Colour.Cornflower), `Signature (${S}): his single eye opens over the table. Two ravens fly out and mark every foot (×2 damage taken for 8 s), then Gungnir strikes the 4 toughest (×6). Passive, Wisdom of Mimir: every foot shows its weak point (its toes); a smack there deals +25%.`),
  },
  {
    id: 'thor', name: 'Thor', sub: 'norse',
    goal: track('threeBosses', 1, { weekday: [4] }),
    how: 'God of thunder: on a Thursday (Thor’s day), beat 3 bosses in one run.',
    look: norse('thor', 'hammer', C.thor),
    ability: Signature('Thunder God', Move.ThunderGod, Unit.Mult(0.85), Look.Burst(Colour.Thunder), `Signature (${S}): the sky darkens and the hammer is raised; lightning strikes every foot (×6) and chains on for 3 jumps (×2). Passive, Mjölnir: every 7 s the hammer is thrown as a boomerang (×4 out, ×4 back). Only you can lift it, so your peel can’t be snatched or stunned.`),
  },
  {
    id: 'loki', name: 'Loki', sub: 'norse',
    goal: { kind: 'secret', id: 'loki', need: 1 },
    how: 'Secret: someone shifty very rarely peeks out from behind the chalkboard on the title screen, just for a moment. Smack him.',
    look: norse('loki', 'serpent', C.loki, { base: '#7a5a3a' }),
    ability: Signature('Mischief', Move.Mischief, Unit.Mult(0.9), Look.Burst(Colour.Green), `Signature (${S}): 3 decoy peels appear. For 10 s the feet lose track of which one is real, and 30% of their stomps miss. Passive, Trickster: every few seconds two diving feet swap places.`),
  },
  {
    id: 'frigg', name: 'Frigg', sub: 'norse',
    goal: track('tenClean', 1, { weekday: [5] }),
    how: 'Queen of Asgard: on a Friday (Frigg’s day), lose no slices for 10 waves in a row.',
    look: norse('frigg', 'spindle', C.frigg),
    ability: Signature('Foresight', Move.Foresight, Unit.Mult(0.85), Look.Burst(Colour.Heather), `Signature (${S}): for 15 s every stomp shows a ghost of where it will land, and those stomps are blocked. Passive, Weaver: the first stomp on each pizza each wave is blocked.`),
  },
  {
    id: 'freya', name: 'Freya', sub: 'norse',
    goal: track('goldenKills', 25),
    how: 'Lady of gold: catch 25 golden feet.',
    look: norse('freya', 'falcon', C.freya),
    ability: Signature('Falcon Cloak', Move.FalconCloak, Unit.Mult(0.9), Look.Burst(Colour.Candy), `Signature (${S}): you become a falcon for 10 s. Every smack is a diving strike that also hits the 2 feet nearest it (×1 each). Passive, Love and Gold: +10% tips, and golden feet pay double.`, Effect.Stat(
      Stat.CoinMult,
      Op.Add(Unit.Percent(10)),
    )),
  },
  {
    id: 'freyr', name: 'Freyr', sub: 'norse',
    goal: track('stageFull'),
    how: 'Lord of plenty: end a stage with every pizza on the table at full slices.',
    look: norse('freyr', 'boar', C.freyr),
    ability: Signature('Golden Boar', Move.GoldenBoar, Unit.Mult(0.9), Look.Burst(Colour.Gold), `Signature (${S}): a shining boar charges across the table (×6 to every foot in its way), leaving gold coins behind (+2 tips each foot it hits). Passive, Harvest Sun: +1 slice on your weakest pizza each wave.`, Effect.WaveStart(Action.Heal(Unit.Count(1), Target.WeakestPizza))),
  },
  {
    id: 'tyr', name: 'Tyr', sub: 'norse',
    goal: track('threeBossesNoAbility', 1, { weekday: [2] }),
    how: 'God of law: on a Tuesday (Tyr’s day), with any peel but the Classic, beat 3 bosses in one run without using its ability.',
    look: norse('tyr', 'sword', C.tyr),
    ability: Signature('Oath of Tyr', Move.OathTyr, Unit.Mult(0.85), Look.Burst(Colour.Coral), `Signature (${S}): you sacrifice the peel’s hand: for 5 s your smacks can’t hit anything. Then for 15 s every hit deals ×3. Passive, Lawgiver: +25% damage to bosses and mini-bosses.`),
  },
  {
    id: 'heimdall', name: 'Heimdall', sub: 'norse',
    goal: track('shieldBlocks', 100),
    how: 'Watchman of the gods: block 100 stomps with stomp shields.',
    look: norse('heimdall', 'horn', C.heimdall),
    ability: Signature('Gjallarhorn', Move.Gjallarhorn, Unit.Mult(0.9), Look.Burst(Colour.Butter), `Signature (${S}): a horn blast. Every foot on screen is pushed back to the top, and the next 3 stomps are blocked. Passive, Watchman: a ring flashes on a pizza just before a stomp lands on it.`),
  },
  {
    id: 'baldur', name: 'Baldur', sub: 'norse',
    goal: track('fullRun30'),
    how: 'The shining god: finish a run of 30 waves or more with every pizza on the table at full slices.',
    look: norse('baldur', 'sun', C.baldur, { base: '#b08a58' }),
    ability: Signature('Radiance', Move.Radiance, Unit.Mult(0.85), Look.Burst(Colour.Halo), `Signature (${S}): a pillar of light. For 10 s nothing can hurt your pizzas. Passive, Beloved: your weakest pizza regrows a slice every 6 s.`),
  },
  {
    id: 'hel', name: 'Hel', sub: 'norse',
    goal: track('loaferNoSlices'),
    how: 'Queen of the dead: beat the Zombie Loafer without losing a slice.',
    look: norse('hel', 'halfskull', C.hel, { base: '#6e5a48' }),
    ability: Signature('Half-Death', Move.HalfDeath, Unit.Mult(0.9), Look.Burst(Colour.Wraith), `Signature (${S}): half the screen goes grey. Every foot loses half its health (bosses take ×8 instead). Passive, Queen of the Dead: undead feet (zombies, mummies, ghosts, skeletons) take ×2.`),
  },
  {
    id: 'njord', name: 'Njord', sub: 'norse',
    goal: track('pierClears', 10),
    how: 'God of the sea wind: clear The Pier (beat its boss) 10 times.',
    look: norse('njord', 'ship', C.njord),
    ability: Signature('Sea Wind', Move.SeaWind, Unit.Mult(0.9), Look.Burst(Colour.Cyan), `Signature (${S}): a gale blows across the table for 8 s. Feet are pushed back up and can’t dive (bosses are slowed). Passive, Fair Winds: event flyers stay 1.5 s longer.`, Effect.Stat(
      Stat.FlyerSec,
      Op.Add(Unit.Seconds(1.5)),
    )),
  },
  {
    id: 'skadi', name: 'Skadi', sub: 'norse',
    goal: { kind: 'track', key: 'hotSlopes', need: 1, minHeat: 'hot' },
    how: 'Huntress of the mountains: clear Ski Slopes (beat the Yeti) on Hot or hotter.',
    look: norse('skadi', 'snowflake', C.skadi, { base: '#8a6a4e' }),
    ability: Signature('Winter Hunt', Move.WinterHunt, Unit.Mult(0.9), Look.Burst(Colour.Ice), `Signature (${S}): snow falls. For 10 s every smack freezes the foot for 2 s. Passive, Mountain Born: +20% damage at Alpine Lodge and Ski Slopes.`),
  },
  {
    id: 'idun', name: 'Idun', sub: 'norse',
    goal: track('freshRun'),
    how: 'Keeper of the golden apples: play a run of at least 10 waves (with freshness on) without a pizza ever going stale.',
    look: norse('idun', 'apple', C.idun),
    ability: Signature('Golden Apples', Move.GoldenApples, Unit.Mult(1), Look.Burst(Colour.Gold), `Signature (${S}): golden apples fall onto every pizza. Once a run, slices and freshness are fully restored; after that the tree is bare and each pizza gets 1 slice. Passive, Youth: pizzas never go stale.`),
  },
  {
    id: 'bragi', name: 'Bragi', sub: 'norse',
    goal: track('combo200'),
    how: 'God of poetry: reach a 200 combo.',
    look: norse('bragi', 'harp', C.bragi),
    ability: Signature('Saga', Move.Saga, Unit.Mult(0.9), Look.Burst(Colour.Caramel), `Signature (${S}): a bard sings your run. For 15 s your damage grows with your combo: +5% for every 10, with no cap. Passive, Skald: every 10-combo plays a verse, +10% damage until the combo breaks (up to +50%).`),
  },
];

export const GOD_COLOR: Record<string, number> = Object.fromEntries(Object.entries(C).map(([k, v]) => [`hero:${k}`, hex(v)]));
// Kratos burns orange
GOD_COLOR['hero:kratos'] = 0xff6a1a;

export const peels: HeroPeel[] = ROWS.map((r) => ({
  id: `hero:${r.id}`,
  name: r.name,
  sub: r.sub,
  pantheon: r.sub,
  goal: r.goal,
  how: r.how,
  look: r.look,
  ability: r.ability,
}));
