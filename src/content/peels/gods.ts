// The god peels: 17 Greek gods plus the Kratos Peel (the GREEK GODS section), and 14 Norse gods with Thor (the
// NORSE GODS section). Each row: its name, how it unlocks (a HeroGoal, see src/game/heroGoals.ts), its head
// (src/art/godHeads.ts) and its ability. Signature moves and passives are built by hand in src/core/godMoves.ts,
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
import { NO_N, Says } from '../../game/says';
import { MOVE_N, PASSIVE_N } from '../../data/moveNums';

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
    ability: Signature('Wrath of Olympus', Move.WrathOlympus, Unit.Mult(0.8), Look.Burst(Colour.Thunder), Says.Move(MOVE_N.wrathOlympus, 'the sky splits, and for {sec} thunderbolts rain on every foot ({hit} each, chaining to {jumps} more for {chain}) while the screen flashes white with each strike').Passive('King of the Gods', PASSIVE_N.zeus, 'wear Zeus’s look over any other god peel and its damage is {up}')),
  },
  {
    id: 'kratos', name: 'Kratos Peel', sub: 'greek',
    // the best wave reached on Extra Hot or Inferno (the Persian-kills goal is King Leonidas's now: src/content/peels/leonidas.ts)
    goal: { kind: 'value', read: () => Math.max(save.best.extrahot?.wave ?? 0, save.best.inferno?.wave ?? 0), need: 100 },
    how: 'The Journey of Blood: reach wave 100 on Extra Hot (Inferno counts too).',
    look: kratosLook,
    ability: Signature('Spartan Rage', Move.Spartaaa, Unit.Mult(0.7), Look.Burst(Colour.Flame), Says.Move(MOVE_N.spartaaa, 'a bestial war roar, then {sec} of Spartan Rage. Smacks deal {dmg} damage and every smack hits all feet within {reach} (the rest take normal damage), burns them all ({burn} for {burnSec}), knocks them back hard and breaks shields and armour. The meter doesn’t fill while the rage lasts').Passive('Spinning Blade', PASSIVE_N.kratos, 'a chained blade orbits your peel ({hit} to every foot it passes, at most every {every} a foot). While enraged it catches fire and spins twice as fast. One more blade at the start of each new act in the run, up to {most}')),
  },
  {
    id: 'hera', name: 'Hera', sub: 'greek',
    goal: track('aliveThirty'),
    how: 'Queen of the gods: keep every pizza alive for 30 waves in one run.',
    look: greek('hera', 'peacock', C.hera),
    ability: Signature('Queen’s Decree', Move.QueensDecree, Unit.Mult(0.95), Look.Burst(Colour.Teal), Says.Move(MOVE_N.queensDecree, 'every pizza is crowned for {sec}. The first stomp on each is turned back onto the foot ({back})').Passive('Jealous Eye', PASSIVE_N.hera, 'a foot that stomps a crowned pizza is marked ({mark} damage taken for {sec})')),
  },
  {
    id: 'poseidon', name: 'Poseidon', sub: 'greek',
    goal: track('pierBeach'),
    how: 'Lord of the sea: clear The Pier and Shack Attack Beach Bar (beat their bosses) in one run.',
    look: greek('poseidon', 'trident', C.poseidon),
    ability: Signature('Earthshaker', Move.Earthshaker, Unit.Mult(0.9), Look.Burst(Colour.Ocean), Says.Move(MOVE_N.earthshaker, 'the trident strikes the table and a wall of water rises and sweeps across it: {hit} to every foot, a big knockback and {slow} slow for {sec}').Passive('Sea Legs'), Effect.Stat(
      Stat.Knockback,
      Op.Add(Unit.Px(130)),
    )),
  },
  {
    id: 'demeter', name: 'Demeter', sub: 'greek',
    goal: track('regrow50'),
    how: 'Goddess of the harvest: regrow 50 slices in one run, counting every heal and the slices a pizza comes back with.',
    look: greek('demeter', 'wheat', C.demeter),
    ability: Signature('Harvest', Move.Harvest, Unit.Mult(1), Look.Burst(Colour.Wheat), Says.Move(MOVE_N.harvest, 'wheat bursts up between the pizzas. Every pizza regrows {slices} slices and its freshness refills').Passive('Bounty', PASSIVE_N.demeter, 'when a wave is cleared, a {chance} chance of a free slice on your weakest pizza')),
  },
  {
    id: 'athena', name: 'Athena', sub: 'greek',
    goal: track('frugal30'),
    how: 'Goddess of wisdom: reach wave 30 (from wave 1) owning no more than 5 toppings.',
    look: greek('athena', 'owl', C.athena),
    ability: Signature('Aegis', Move.Aegis, Unit.Mult(0.9), Look.Burst(Colour.Hydrangea), Says.Move(MOVE_N.aegis, 'the owl shield covers the whole table for {sec}. Nothing can stomp, so you can smack freely').Passive('Wisdom', NO_N, 'when the shop opens, Athena points out the card that helps your build most')),
  },
  {
    id: 'apollo', name: 'Apollo', sub: 'greek',
    goal: track('day20'),
    how: 'God of the sun: reach wave 20 in a run played in daylight, 7am to 7pm your local time.',
    look: greek('apollo', 'lyre', C.apollo),
    ability: Signature('Sun Chariot', Move.SunChariot, Unit.Mult(0.9), Look.Burst(Colour.Sunflower), Says.Move(MOVE_N.sunChariot, 'a blazing chariot drives across the sky. Every foot it passes is set alight ({burn} for {sec})').Passive('Muse', PASSIVE_N.apollo, 'every {nth}th smack fires a sun arrow at a random foot ({hit})')),
  },
  {
    id: 'artemis', name: 'Artemis', sub: 'greek',
    goal: track('oneSmack', 250),
    how: 'Goddess of the hunt: defeat 250 feet with a single smack each.',
    look: greek('artemis', 'bow', C.artemis),
    ability: Signature('Hunter’s Moon', Move.HuntersMoon, Unit.Mult(0.9), Look.Burst(Colour.Mist), Says.Move(MOVE_N.huntersMoon, 'a silver moon rises. For {sec} every smack on the toughest foot is a crit').Passive('Huntress', PASSIVE_N.artemis, 'every {every} a silver arrow flies at the toughest foot ({hit})')),
  },
  {
    id: 'ares', name: 'Ares', sub: 'greek',
    goal: track('hundredWave'),
    how: 'God of war: defeat 100 feet in one wave.',
    look: greek('ares', 'helmet', C.ares),
    ability: Signature('War Cry', Move.WarCry, Unit.Mult(0.9), Look.Burst(Colour.Crimson), Says.Move(MOVE_N.warCry, 'a bronze horn blares and you and every pizza go to war for {sec}: {dmg} damage, and a pizza bites any foot that stomps it ({bite})').Passive('Bloodlust', PASSIVE_N.ares, '+{per} damage for every foot defeated in the last {window}')),
  },
  {
    id: 'aphrodite', name: 'Aphrodite', sub: 'greek',
    goal: track('combo100'),
    how: 'Goddess of love: reach a 100 combo.',
    look: greek('aphrodite', 'shell', C.aphrodite),
    ability: Signature('Charm', Move.Charm, Unit.Mult(0.9), Look.Burst(Colour.Blush), Says.Move(MOVE_N.charm, 'hearts float over every foot. For {sec} they’re smitten: they stop and wander back up the screen (bosses are only slowed)').Passive('Beauty'), Effect.Stat(
      Stat.CoinMult,
      Op.Add(Unit.Percent(15)),
    )),
  },
  {
    id: 'hephaestus', name: 'Hephaestus', sub: 'greek',
    goal: track('colossusNoSlices'),
    how: 'Smith of the gods: beat the Colossus without losing a slice.',
    look: greek('hephaestus', 'anvil', C.hephaestus),
    ability: Signature('Forge', Move.Forge, Unit.Mult(0.85), Look.Burst(Colour.Pumpkin), Says.Move(MOVE_N.forge, 'an anvil drops onto the table. For {sec} every smack also hammers the anvil, firing sparks at {feet} feet ({hit} each)').Passive('Smith', NO_N, 'your peel can’t be stunned, slowed or snatched'), Effect.Stat(
      Stat.Damage,
      Op.Add(Unit.Amount(2)),
    )),
  },
  {
    id: 'hermes', name: 'Hermes', sub: 'greek',
    goal: track('tenSecWave', 10),
    how: 'Messenger of the gods: clear 10 waves in under 10 seconds each.',
    look: greek('hermes', 'caduceus', C.hermes),
    ability: Signature('Messenger', Move.Messenger, Unit.Mult(0.9), Look.Burst(Colour.Mint), Says.Move(MOVE_N.messenger, 'winged sandals. For {sec} a winged peel darts to each foot in turn and smacks it ({hit}, one every {gap})').Passive('Swift'), Effect.Stat(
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
    ability: Signature('Revel', Move.Revel, Unit.Mult(0.9), Look.Burst(Colour.Grape), Says.Move(MOVE_N.revel, 'a party breaks out. For {sec} feet stagger about ({slow} slower), and every foot that falls over grows a slice back on your weakest pizza').Passive('Wine-Dark', PASSIVE_N.dionysus, 'every pizza on the table gets +{slices} slice at the start of each wave')),
  },
  {
    id: 'hestia', name: 'Hestia', sub: 'greek',
    goal: { kind: 'value', read: () => save.runs, need: 25 },
    how: 'Keeper of the hearth: play 25 runs.',
    look: greek('hestia', 'hearth', C.hestia),
    ability: Signature('Hearth', Move.Hearth, Unit.Mult(1.1), Look.Burst(Colour.Apricot), Says.Move(MOVE_N.hearth, 'a warm glow fills the table. Every pizza’s slices and freshness are fully restored').Passive('Keeper of the Flame', NO_N, 'freshness never drops below half')),
  },
  {
    id: 'hades', name: 'Hades', sub: 'greek',
    goal: { kind: 'value', read: () => (save.bossesBeaten.includes('hades') ? 1 : 0), need: 1 },
    how: 'Lord of the underworld: beat Hades in Tartarus (wave 90).',
    look: greek('hades', 'bident', C.hades, { base: '#d8d2e0' }),
    ability: Signature('Underworld', Move.Underworld, Unit.Mult(0.9), Look.Burst(Colour.Indigo), Says.Move(MOVE_N.underworld, 'the floor cracks open. Every foot under {below} health is dragged down to the underworld, and the rest take {hit}').Passive('Ferryman', PASSIVE_N.hades, 'every foot defeated pays {tips} extra tip')),
  },
  {
    id: 'persephone', name: 'Persephone', sub: 'greek',
    goal: track('reviveBoss'),
    how: 'Queen of two worlds: bring a pizza back from the dead (any revive), then beat the next boss with it still on the table.',
    look: greek('persephone', 'pomegranate', C.persephone),
    ability: Signature('Spring Returns', Move.SpringReturns, Unit.Mult(1), Look.Burst(Colour.Rose), Says.Move(MOVE_N.springReturns, 'flowers bloom across the table. Once a run, a destroyed pizza comes back on full slices; any other time (or with nothing to bring back), every pizza regrows a slice').Passive('Two Seasons', PASSIVE_N.persephone, 'alternate waves give {dmg} damage or +{tips} tips')),
  },
  {
    id: 'nike', name: 'Nike', sub: 'greek',
    goal: track('wins', 10),
    how: 'Goddess of victory: win 10 runs.',
    look: greek('nike', 'wings', C.nike),
    ability: Signature('Victory Wings', Move.VictoryWings, Unit.Mult(0.9), Look.Burst(Colour.Gold), Says.Move(MOVE_N.victoryWings, 'golden wings unfold. For {sec} every kill keeps your combo going longer (+{combo} on the combo timer) and pays +{tips} tip').Passive('Winning Streak', PASSIVE_N.nike, '+{per} damage for every boss beaten this run')),
  },
  {
    id: 'nyx', name: 'Nyx', sub: 'greek',
    goal: track('night20'),
    how: 'Goddess of the night: reach wave 20 in a run played between midnight and 4am, your local time.',
    look: greek('nyx', 'veil', C.nyx, { base: '#d8d4e8' }),
    ability: Signature('Nightfall', Move.Nightfall, Unit.Mult(0.9), Look.Burst(Colour.Dusk), Says.Move(MOVE_N.nightfall, 'total darkness for {sec}; only your peel glows. Every foot is stunned and marked ({mark} damage taken for {markSec})').Passive('Night Owl', PASSIVE_N.nyx, '{dmg} damage on night stages')),
  },

  // ——— NORSE GODS ———
  {
    id: 'odin', name: 'Odin', sub: 'norse',
    goal: { kind: 'value', read: () => owned(NORSE), need: NORSE.length, when: { weekday: [3] } },
    how: 'The Allfather: unlock every other Norse god peel (all 13), then come back on a Wednesday (Woden’s day).',
    look: norse('odin', 'eye', C.odin),
    ability: Signature('Allfather', Move.Allfather, Unit.Mult(0.85), Look.Burst(Colour.Cornflower), Says.Move(MOVE_N.allfather, 'his single eye opens over the table. Two ravens fly out and mark every foot ({mark} damage taken for {sec}), then Gungnir strikes the {feet} toughest ({hit})').Passive('Wisdom of Mimir', PASSIVE_N.odin, 'every foot shows its weak point (its toes); a smack there deals an extra {bonus}')),
  },
  {
    id: 'thor', name: 'Thor', sub: 'norse',
    goal: track('threeBosses', 1, { weekday: [4] }),
    how: 'God of thunder: on a Thursday (Thor’s day), beat 3 bosses in one run.',
    look: norse('thor', 'hammer', C.thor),
    ability: Signature('Thunder God', Move.ThunderGod, Unit.Mult(0.85), Look.Burst(Colour.Thunder), Says.Move(MOVE_N.thunderGod, 'the sky darkens and the hammer is raised; lightning strikes every foot ({hit}) and chains on for {jumps} jumps ({chain})').Passive('Mjölnir', PASSIVE_N.thor, 'every {every} the hammer is thrown as a boomerang ({out} out, {back} back). Only you can lift it, so your peel can’t be snatched or stunned')),
  },
  {
    id: 'loki', name: 'Loki', sub: 'norse',
    goal: { kind: 'secret', id: 'loki', need: 1 },
    how: 'Secret: someone shifty very rarely peeks out from behind the chalkboard on the title screen, just for a moment. Smack him.',
    look: norse('loki', 'serpent', C.loki, { base: '#7a5a3a' }),
    ability: Signature('Mischief', Move.Mischief, Unit.Mult(0.9), Look.Burst(Colour.Green), Says.Move(MOVE_N.mischief, 'three decoy peels appear. For {sec} the feet lose track of which one is real, and {miss} of their stomps miss').Passive('Trickster', PASSIVE_N.loki, 'every {every} two diving feet swap places')),
  },
  {
    id: 'frigg', name: 'Frigg', sub: 'norse',
    goal: track('tenClean', 1, { weekday: [5] }),
    how: 'Queen of Asgard: on a Friday (Frigg’s day), lose no slices for 10 waves in a row.',
    look: norse('frigg', 'spindle', C.frigg),
    ability: Signature('Foresight', Move.Foresight, Unit.Mult(0.85), Look.Burst(Colour.Heather), Says.Move(MOVE_N.foresight, 'for {sec} every stomp shows a ghost of where it will land, and those stomps are blocked').Passive('Weaver', NO_N, 'the first stomp on each pizza each wave is blocked')),
  },
  {
    id: 'freya', name: 'Freya', sub: 'norse',
    goal: track('goldenKills', 25),
    how: 'Lady of gold: catch 25 golden feet.',
    look: norse('freya', 'falcon', C.freya),
    ability: Signature('Falcon Cloak', Move.FalconCloak, Unit.Mult(0.9), Look.Burst(Colour.Candy), Says.Move(MOVE_N.falconCloak, 'you become a falcon for {sec}. Every smack is a diving strike that also hits the {feet} feet nearest it ({hit} each)').Passive('Love and Gold', NO_N, 'golden feet pay double'), Effect.Stat(
      Stat.CoinMult,
      Op.Add(Unit.Percent(10)),
    )),
  },
  {
    id: 'freyr', name: 'Freyr', sub: 'norse',
    goal: track('stageFull'),
    how: 'Lord of plenty: end a stage with every pizza on the table at full slices.',
    look: norse('freyr', 'boar', C.freyr),
    ability: Signature('Golden Boar', Move.GoldenBoar, Unit.Mult(0.9), Look.Burst(Colour.Gold), Says.Move(MOVE_N.goldenBoar, 'a shining boar charges across the table ({hit} to every foot in its way), leaving gold coins behind (+{tips} tips each foot it hits)').Passive('Harvest Sun'), Effect.WaveStart(Action.Heal(Unit.Count(1), Target.WeakestPizza))),
  },
  {
    id: 'tyr', name: 'Tyr', sub: 'norse',
    goal: track('threeBossesNoAbility', 1, { weekday: [2] }),
    how: 'God of law: on a Tuesday (Tyr’s day), with any peel but the Classic, beat 3 bosses in one run without using its ability.',
    look: norse('tyr', 'sword', C.tyr),
    ability: Signature('Oath of Tyr', Move.OathTyr, Unit.Mult(0.85), Look.Burst(Colour.Coral), Says.Move(MOVE_N.oathTyr, 'you sacrifice the peel’s hand: for {lost} your smacks can’t hit anything. Then for {after} every hit deals {dmg}').Passive('Lawgiver', PASSIVE_N.tyr, '{dmg} damage to bosses and mini-bosses')),
  },
  {
    id: 'heimdall', name: 'Heimdall', sub: 'norse',
    goal: track('shieldBlocks', 100),
    how: 'Watchman of the gods: block 100 stomps with stomp shields.',
    look: norse('heimdall', 'horn', C.heimdall),
    ability: Signature('Gjallarhorn', Move.Gjallarhorn, Unit.Mult(0.9), Look.Burst(Colour.Butter), Says.Move(MOVE_N.gjallarhorn, 'a horn blast. Every foot on screen is pushed back to the top, and the next {stomps} stomps are blocked').Passive('Watchman', PASSIVE_N.heimdall, 'a ring flashes on a pizza {before} before a stomp lands on it')),
  },
  {
    id: 'baldur', name: 'Baldur', sub: 'norse',
    goal: track('fullRun30'),
    how: 'The shining god: finish a run of 30 waves or more with every pizza on the table at full slices.',
    look: norse('baldur', 'sun', C.baldur, { base: '#b08a58' }),
    ability: Signature('Radiance', Move.Radiance, Unit.Mult(0.85), Look.Burst(Colour.Halo), Says.Move(MOVE_N.radiance, 'a pillar of light. For {sec} nothing can hurt your pizzas').Passive('Beloved', PASSIVE_N.baldur, 'your weakest pizza regrows a slice every {every}')),
  },
  {
    id: 'hel', name: 'Hel', sub: 'norse',
    goal: track('loaferNoSlices'),
    how: 'Queen of the dead: beat the Zombie Loafer without losing a slice.',
    look: norse('hel', 'halfskull', C.hel, { base: '#6e5a48' }),
    ability: Signature('Half-Death', Move.HalfDeath, Unit.Mult(0.9), Look.Burst(Colour.Wraith), Says.Move(MOVE_N.halfDeath, 'half the screen goes grey. Every foot loses {share} of its health (bosses take {boss} instead)').Passive('Queen of the Dead', PASSIVE_N.hel, 'undead feet (zombies, mummies, ghosts, skeletons) take {dmg}')),
  },
  {
    id: 'njord', name: 'Njord', sub: 'norse',
    goal: track('pierClears', 10),
    how: 'God of the sea wind: clear The Pier (beat its boss) 10 times.',
    look: norse('njord', 'ship', C.njord),
    ability: Signature('Sea Wind', Move.SeaWind, Unit.Mult(0.9), Look.Burst(Colour.Cyan), Says.Move(MOVE_N.seaWind, 'a gale blows across the table for {sec}. Feet are pushed back up and can’t dive (bosses are slowed)').Passive('Fair Winds'), Effect.Stat(
      Stat.FlyerSec,
      Op.Add(Unit.Seconds(1.5)),
    )),
  },
  {
    id: 'skadi', name: 'Skadi', sub: 'norse',
    goal: { kind: 'track', key: 'hotSlopes', need: 1, minHeat: 'hot' },
    how: 'Huntress of the mountains: clear Ski Slopes (beat the Yeti) on Hot or hotter.',
    look: norse('skadi', 'snowflake', C.skadi, { base: '#8a6a4e' }),
    ability: Signature('Winter Hunt', Move.WinterHunt, Unit.Mult(0.9), Look.Burst(Colour.Ice), Says.Move(MOVE_N.winterHunt, 'snow falls. For {sec} every smack freezes the foot for {freeze}').Passive('Mountain Born', PASSIVE_N.skadi, '{dmg} damage at Alpine Lodge and Ski Slopes')),
  },
  {
    id: 'idun', name: 'Idun', sub: 'norse',
    goal: track('freshRun'),
    how: 'Keeper of the golden apples: play a run of at least 10 waves (with freshness on) without a pizza ever going stale.',
    look: norse('idun', 'apple', C.idun),
    ability: Signature('Golden Apples', Move.GoldenApples, Unit.Mult(1), Look.Burst(Colour.Gold), Says.Move(MOVE_N.goldenApples, 'golden apples fall onto every pizza. Once a run, slices and freshness are fully restored; after that the tree is bare and each pizza gets {slices} slice').Passive('Youth', NO_N, 'pizzas never go stale')),
  },
  {
    id: 'bragi', name: 'Bragi', sub: 'norse',
    goal: track('combo200'),
    how: 'God of poetry: reach a 200 combo.',
    look: norse('bragi', 'harp', C.bragi),
    ability: Signature('Saga', Move.Saga, Unit.Mult(0.9), Look.Burst(Colour.Caramel), Says.Move(MOVE_N.saga, 'a bard sings your run. For {sec} your damage grows with your combo: +{per} for every {combo}, with no cap').Passive('Skald', PASSIVE_N.bragi, 'every {combo}-combo plays a verse, +{per} damage until the combo breaks (up to +{most})')),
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
