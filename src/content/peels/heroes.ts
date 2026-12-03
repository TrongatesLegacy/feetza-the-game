// The 50 hero peels (Thor, number 10, comes with the Norse gods). Each one is a row: its name, how it unlocks
// (a HeroGoal, see src/game/heroGoals.ts), its head (src/art/heroHeads.ts) and its ability.
// Signature moves and custom passives are built by hand in src/core/heroMoves.ts, keyed by `move` and the peel id.
// Names are close parodies by design; every costume and emblem is our own.

import { NoButton, Signature, type Ability } from '../../game/abilities';
import { Action, Colour, Effect, Op, Stat, Target, Unit } from '../../effects';
import { Look } from '../../data/perkVocab';
import { Move } from '../../data/moveNames';
import type { HeroGoal } from '../../game/heroGoals';
import { heroLook, type HeroArt } from '../../art/heroHeads';
import type { HeroPeel } from '../heroPeels';
import { save } from '../../systems/save';
import { NO_N, Says } from '../../game/says';
import { MOVE_N, PASSIVE_N } from '../../data/moveNums';

interface Row {
  id: string;
  name: string;
  goal: HeroGoal;
  how: string;
  /** Extra detail for the locker's hover tooltip (kept out of the unlock line). */
  tip?: string;
  art: HeroArt;
  ability: Ability;
}

const sighting = (id: Extract<HeroGoal, { kind: 'sighting' }>['id']): HeroGoal => ({ kind: 'sighting', id, need: 3 });
const track = (key: string, need = 1): HeroGoal => ({ kind: 'track', key, need });

const ROWS: Row[] = [
  {
    id: 'superpeel',
    name: 'Superpeel',
    goal: sighting('bird'),
    how: 'Is it a bird? Is it a pizza? Catch the caped flyby 3 times: it streaks across the top on rare waves. Smack it twice.',
    art: { suit: '#2a5fd0', suit2: '#2350b8', cape: '#e0242f', skin: '#f2c8a6', mask: 'open', eyes: 'friendly', hair: '#2a1d1a', hairStyle: 'quiff', emblem: 'star4', emblemColor: '#ffd23f', emblemBg: '#e0242f', extras: ['belt'], trail: '#e0242f', handle: '#c8102e', fine: true },
    ability: Signature('Heat Vision', Move.HeatVision, Unit.Mult(0.8), Look.Burst(Colour.Red), Says.Move(MOVE_N.heatVision, 'the peel’s eyes glow, then two red beams sweep across the top third of the screen: {hit} to every foot they touch, a {stun} stun and a burn').Passive('Man of Steel', NO_N, 'your peel can’t be stunned, frozen, slowed or snatched')),
  },
  {
    id: 'batpeel',
    name: 'Batpeel',
    goal: { kind: 'secret', id: 'signal', need: 3 },
    how: 'The Signal: on night stages, a winged shape sometimes lights up the clouds for a few seconds. Smack it 3 times.',
    art: { suit: '#3a3d4c', suit2: '#2b2d3a', cape: '#1d1f2b', skin: '#e8c4a0', mask: 'cowl', maskColor: '#2b2d3a', eyes: 'slits', ears: 'bat', emblem: 'nightSlice', emblemColor: '#ffd23f', emblemBg: '#2b2d3a', extras: ['utilityBelt'], trail: '#ffd23f', handle: '#2b2d3a', fine: true },
    ability: Signature('Night Falls', Move.NightFalls, Unit.Mult(0.8), Look.Burst(Colour.Gold), Says.Move(MOVE_N.nightFalls, 'the lights go out for {sec}. A spotlight follows your peel, feet in the dark move {slow} slower, and an exploding wing-boomerang flies every {every} ({out} out, {back} back, a blast as it lands)').Passive('Utility Belt', PASSIVE_N.batpeel, 'every wave hands you one gadget that fires itself when it’s needed: a smoke pellet (stuns the diving feet), a grapple (yanks the front foot back up) or a gel charge ({gel} on the toughest foot)')),
  },
  {
    id: 'wonderwedge',
    name: 'Wonder Wedge',
    goal: track('threeCleanBosses'),
    how: 'Amazon Trial: beat 3 bosses in one run without losing a single slice in any of their waves.',
    art: { suit: '#c8102e', suit2: '#1f3fbf', skin: '#e6b48c', mask: 'open', eyes: 'friendly', hair: '#1d1410', hairStyle: 'long', extras: ['tiara', 'bracers'], emblem: 'laurel', emblemColor: '#ffd23f', emblemBg: '#c8102e', trail: '#ffd23f', handle: '#ffd23f' },
    ability: Signature('Lasso of Truth', Move.Lasso, Unit.Mult(1.2), Look.Burst(Colour.Gold), Says.Move(MOVE_N.lasso, 'a golden lasso ropes the toughest foot. Its next stomp is cancelled and its weak spot glows: {mark} damage there for {sec}').Passive('Bracers', PASSIVE_N.wonderwedge, '{glance} of stomps glance off with a ping')),
  },
  {
    id: 'flashfoot',
    name: 'The Flashfoot',
    goal: track('fastWave'),
    how: 'Fastest peel alive: clear a wave in under 8 seconds.',
    art: { suit: '#d8202a', mask: 'full', maskColor: '#d8202a', eyes: 'white', ears: 'boltWings', earColor: '#ffd23f', emblem: 'chevrons', emblemColor: '#ffd23f', emblemBg: '#a8121a', skin: '#efc0a0', extras: ['chin'], trail: '#ffd23f', handle: '#ffd23f' },
    ability: Signature('Speed Force', Move.SpeedForce, Unit.Mult(0.85), Look.Burst(Colour.Gold), Says.Move(MOVE_N.speedForce, 'the world slows to {world} for {sec} while your peel moves at full speed, leaving a lightning trail').Passive('Blur', PASSIVE_N.flashfoot, 'every {every} a blur hits the {feet} front feet ({hit})')),
  },
  {
    id: 'aquatoe',
    name: 'Aqua-Toe',
    goal: track('gullStreak', 10),
    how: 'King of the seas: deal with 10 Golden Seagulls in a row without letting one get away.',
    art: { suit: '#ff8a1c', suit2: '#2f9a4a', pattern: 'scales', patternColor: '#ffd23f', skin: '#e8b890', mask: 'open', eyes: 'friendly', hair: '#e8b23a', hairStyle: 'mane', emblem: 'wave', emblemColor: '#5fd8ff', emblemBg: '#1f6a8a', trail: '#5fd8ff', handle: '#2f9a4a' },
    ability: Signature('Call of the Deep', Move.CallDeep, Unit.Mult(0.9), Look.Burst(Colour.Cyan), Says.Move(MOVE_N.callDeep, 'shark fins circle under the table for {sec} and bite any foot that dips low ({bite})').Passive('Tidal Calm', NO_N, 'pizzas never go stale at The Pier or Shack Attack Beach Bar')),
  },
  {
    id: 'greenlampshade',
    name: 'Green Lampshade',
    goal: sighting('comet'),
    how: 'In brightest day: catch the green comet sighting 3 times.',
    art: { suit: '#1f9a4a', suit2: '#1a1d22', skin: '#efc0a0', mask: 'domino', maskColor: '#1f9a4a', eyes: 'white', hair: '#5a3a22', hairStyle: 'short', emblem: 'lampshade', emblemColor: '#7dff9a', emblemBg: '#1a1d22', glow: '#7dff9a', trail: '#7dff9a', handle: '#1f9a4a' },
    ability: Signature('Construct', Move.Construct, Unit.Mult(0.9), Look.Burst(Colour.Green), Says.Move(MOVE_N.construct, 'a giant glowing green peel takes shape and sweeps the table twice ({hit} each sweep, knockback)').Passive('Oath', PASSIVE_N.greenlampshade, 'the meter fills {per} faster for each wave in a row you lose no slices (up to {most} waves)')),
  },
  {
    id: 'spiderpan',
    name: 'Spider-Pan',
    goal: track('lastMoment', 25),
    how: 'With great timing: smack 25 feet in the last 0.3 seconds before they stomp.',
    art: { suit: '#d8202a', pattern: 'web', patternColor: '#1a1418', mask: 'full', maskColor: '#d8202a', eyes: 'bigWhite', emblem: 'sliceSpider', emblemColor: '#1a1418', trail: '#d8202a', handle: '#2a4ab8' },
    ability: Signature('Web Ceiling', Move.WebCeiling, Unit.Mult(0.9), Look.Burst(Colour.Red), Says.Move(MOVE_N.webCeiling, 'webs span the top of the screen for {sec}. Every foot that drops through them sticks for {stick}').Passive('Spider-Sense', PASSIVE_N.spiderpan, 'a foot’s outline tingles {before} before it stomps')),
  },
  {
    id: 'ironpan',
    name: 'Iron Pan',
    goal: track('ironheelUnstunned'),
    how: 'Better armour: beat the Iron Heel without your peel ever being stunned.',
    art: { shape: 'square', suit: '#b81d24', mask: 'faceplate', maskColor: '#e8b23a', eyes: 'glowSlits', eyeColor: '#d8f6ff', emblem: 'core', emblemColor: '#9ff0ff', emblemBg: '#7a1218', metal: true, extras: ['rivets'], trail: '#ffd23f', handle: '#e8b23a' },
    ability: Signature('Suit Up', Move.SuitUp, Unit.Mult(0.75), Look.Burst(Colour.Orange), Says.Move(MOVE_N.suitUp, 'armour plates snap onto the peel for {sec}. Auto repulsors fire at the nearest foot every {every} ({hit}), and the suit ends with a Unibeam down the centre lane ({beam})').Passive('HUD', NO_N, 'every foot shows a health bar')),
  },
  {
    id: 'captainpizzeria',
    name: 'Captain Pizzeria',
    goal: track('shieldBlocks', 50),
    how: 'Shield up: block 50 stomps with stomp shields.',
    art: { suit: '#2a4ab8', skin: '#efc0a0', mask: 'helmet', maskColor: '#2a4ab8', eyes: 'friendly', ears: 'smallWings', earColor: '#f4f1ea', emblem: 'pizzaShield', emblemColor: '#f4f1ea', emblemBg: '#c8102e', extras: ['chin'], trail: '#f4f1ea', handle: '#c8102e' },
    ability: Signature('Shield Bounce', Move.ShieldBounce, Unit.Mult(1.1), Look.Burst(Colour.Blue), Says.Move(MOVE_N.shieldBounce, 'the star shield ricochets round the screen, hitting {bounces} times ({hit} each)').Passive('I can do this all day', PASSIVE_N.captainpizzeria, '{dmg} damage while any pizza is on {slices} slice')),
  },
  {
    id: 'incrediblebulk',
    name: 'The Incredible Bulk',
    goal: track('bulkWave10'),
    how: 'Don’t make him angry: lose 10 slices in one wave and still clear it.',
    art: { suit: '#5fb84a', suit2: '#6a3a9a', mask: 'none', eyes: 'angry', hair: '#1d1a14', hairStyle: 'messy', extras: ['grimace', 'torn'], pattern: 'cracks', patternColor: '#3a7a2a', trail: '#7be04a', handle: '#6a3a9a' },
    ability: NoButton('Bulk Smash', Move.BulkSmash, Look.Burst(Colour.Green), Says.Move(MOVE_N.bulkSmash, 'the peel turns green, doubles in size and smashes for {sec} ({dmg} damage, and every smack sends out a quake ring)')),
  },
  {
    id: 'blackwindow',
    name: 'Black Window',
    goal: track('highWave'),
    how: 'Nobody gets close: clear a wave without a single foot reaching the bottom half of the screen.',
    art: { suit: '#1d1a24', skin: '#f2c8a6', mask: 'open', eyes: 'sly', hair: '#c8341a', hairStyle: 'bob', emblem: 'window', emblemColor: '#e0242f', emblemBg: '#1d1a24', metal: true, trail: '#e0242f', handle: '#1d1a24' },
    ability: Signature('Red Ledger', Move.RedLedger, Unit.Mult(1.1), Look.Burst(Colour.Red), Says.Move(MOVE_N.redLedger, 'marks the {feet} toughest feet in red. Each takes {mark} for {sec} and is stunned for {stun} when next hit').Passive('Widow’s Bite'), Effect.OnSmack(
      Unit.Chance(25),
      Action.Stun(Unit.Seconds(1.5), Target.Smacked()),
    )),
  },
  {
    id: 'hawkeyetalian',
    name: 'Hawk-Eye-Talian',
    goal: track('tripleHits', 50),
    how: 'Trick shot (a wider smack helps): hit 3 feet with one smack, 50 times.',
    art: { suit: '#5a2a7a', skin: '#efc0a0', mask: 'domino', maskColor: '#3a1a5a', eyes: 'squint', hair: '#c89a5a', hairStyle: 'short', ears: 'fletching', earColor: '#7a4a9a', emblem: 'target', emblemColor: '#ffd23f', emblemBg: '#5a2a7a', trail: '#a77dff', handle: '#3a1a5a' },
    ability: Signature('Trick Quiver', Move.TrickQuiver, Unit.Mult(1.1), Look.Burst(Colour.Purple), Says.Move(MOVE_N.trickQuiver, 'six arrows in a row, each a different trick: pierce ({pierce} through a line), explode ({boom} and a blast), net (a {net} stun), freeze ({freeze} and a {frozen} freeze), magnet (pulls feet together, {magnet} each) and split (three {split} pieces)').Passive('Never Misses'), Effect.Stat(
      Stat.Radius,
      Op.Add(Unit.Px(20)),
    )),
  },
  {
    id: 'wolverpeel',
    name: 'Wolverpeel',
    goal: track('comeback'),
    how: 'Hardest to kill: get down to one pizza, then come back and win the run.',
    art: { suit: '#f2c230', mask: 'cowl', maskColor: '#2a4a9a', skin: '#e0a880', eyes: 'angry', ears: 'fins', earColor: '#2a4a9a', hair: '#2a1d14', hairStyle: 'sideburns', emblem: 'claws', emblemColor: '#d8dde4', emblemBg: '#f2c230', trail: '#d8dde4', handle: '#2a4a9a' },
    ability: Signature('Berserker', Move.Berserker, Unit.Mult(0.85), Look.Burst(Colour.White), Says.Move(MOVE_N.berserker, 'three claws pop out for {sec}. Every smack hits twice and makes the foot bleed ({bleed} for {bleedSec})').Passive('Healing Factor'), Effect.Stat(
      Stat.RegenPerWave,
      Op.Add(Unit.PerWave(1)),
    )),
  },
  {
    id: 'stormyweather',
    name: 'Stormy Weather',
    goal: track('rainyKill'),
    how: 'Weather witch: smack down Rainy Ray while his downpour is falling, as he hovers over his pizza.',
    art: { suit: '#1a1d2a', skin: '#8a5a3a', mask: 'open', eyes: 'glow', eyeColor: '#f4f8ff', hair: '#f4f4f8', hairStyle: 'long', emblem: 'cloudBolt', emblemColor: '#f4f8ff', emblemBg: '#3a4a7a', extras: ['tiara'], trail: '#c8e0ff', handle: '#3a4a7a' },
    ability: Signature('Storm Front', Move.StormFront, Unit.Mult(0.9), Look.Burst(Colour.Cyan), Says.Move(MOVE_N.stormFront, 'the sky turns, and for {sec} lightning hits {feet} random feet every second ({hit} each)').Passive('Weather Eye', PASSIVE_N.stormyweather, 'outdoor stages get a light rain that slows every foot by {slow}')),
  },
  {
    id: 'cyclopizza',
    name: 'Cyclopizza',
    goal: sighting('visor'),
    how: 'Eyes on the prize: catch the visor glint sighting 3 times.',
    art: { suit: '#1f2f6a', suit2: '#f2c230', skin: '#efc0a0', mask: 'visorBand', maskColor: '#3a3d4c', eyes: 'visor', eyeColor: '#ff2a2a', hair: '#5a3a22', hairStyle: 'short', emblem: 'eye', emblemColor: '#ff2a2a', emblemBg: '#f2c230', trail: '#ff4a3a', handle: '#1f2f6a' },
    ability: Signature('Optic Blast', Move.OpticBlast, Unit.Mult(1), Look.Burst(Colour.Red), Says.Move(MOVE_N.opticBlast, 'the visor opens, and for {sec} a red beam shoots up from your peel and follows wherever you aim ({dps} a second)').Passive('Visor'), Effect.Stat(
      Stat.CritChance,
      Op.Add(Unit.Chance(10)),
    )),
  },
  {
    id: 'blackpanther',
    name: 'Black Pan-ther',
    goal: track('act2Run'),
    how: 'King’s journey: clear waves 31 to 60 (Acts 4 to 6) in one run.',
    art: { suit: '#1d1a24', pattern: 'plates', patternColor: '#4a4458', mask: 'full', maskColor: '#1d1a24', eyes: 'slits', ears: 'cat', earColor: '#1d1a24', emblem: 'fangs', emblemColor: '#c9b8ff', emblemBg: '#1d1a24', metal: true, glow: '#a77dff', trail: '#a77dff', handle: '#3a3444' },
    ability: Signature('Kinetic Release', Move.Kinetic, Unit.Mult(1), Look.Burst(Colour.Purple), Says.Move(MOVE_N.kinetic, 'every hit you’ve landed this wave is released at once as a purple shockwave: {per} for each hit, up to {most}, to every foot').Passive('Vibranium', PASSIVE_N.blackpanther, 'a stomp blocked by a shield charges the meter {meter}')),
  },
  {
    id: 'strangeloaf',
    name: 'Doctor Strangeloaf',
    goal: { kind: 'value', read: () => bestWave(), need: 60 },
    how: 'Master of the mystic oven: reach wave 60 on any heat.',
    art: { suit: '#1f3a8a', skin: '#efc0a0', mask: 'open', eyes: 'stern', hair: '#2a1d14', hairStyle: 'swept', extras: ['highCollar', 'goatee'], cape: '#c8102e', emblem: 'amulet', emblemColor: '#7dff9a', emblemBg: '#e8b23a', trail: '#7dff9a', handle: '#c8102e' },
    ability: Signature('Time Stone', Move.TimeStone, Unit.Mult(1), Look.Burst(Colour.Green), Says.Move(MOVE_N.timeStone, 'rewinds the last {back}. Pizzas get back the slices they lost in that time, and every foot goes back to where it was (the feet you beat stay beaten)').Passive('Mystic Shield', PASSIVE_N.strangeloaf, 'once a wave, a pizza is saved from destruction (it stays on {slices} slice)')),
  },
  {
    id: 'scarletpitch',
    name: 'Scarlet Pitch',
    goal: track('fiveStatuses'),
    how: 'Reality bends: have 5 different status effects on feet at once (burn, slow, stun, freeze, mark and more).',
    tip: 'Burn, slow, stun, freeze, mark, shrink, bleed, web, hex, root and lasso all count.',
    art: { suit: '#b0102e', skin: '#f2c8a6', mask: 'open', eyes: 'glow', eyeColor: '#ff7ad9', hair: '#7a1a2a', hairStyle: 'long', extras: ['crownSpikes'], emblem: 'hex', emblemColor: '#ff7ad9', emblemBg: '#6a0a1a', glow: '#ff4a8a', trail: '#ff4a8a', handle: '#b0102e' },
    ability: Signature('Chaos Hex', Move.ChaosHex, Unit.Mult(1), Look.Burst(Colour.Pink), Says.Move(MOVE_N.chaosHex, 'every foot gets a random hex: shrink ({shrunk} damage taken), freeze ({freeze}), burn ({burn}), mark ({mark} for {sec}), swap places with another foot, or turn gold (pays {gold} tips). Bosses only get marked')),
  },
  {
    id: 'antpan',
    name: 'Ant-Pan',
    goal: track('quickMini21'),
    how: 'Small but mighty: beat a mini-boss from Act 3 onwards (wave 21 or later) in 25 smacks or fewer.',
    art: { suit: '#c8202a', suit2: '#1a1a1e', mask: 'helmet', maskColor: '#9aa3ad', eyes: 'lenses', eyeColor: '#ff6a5a', ears: 'antennae', earColor: '#3a3d4c', emblem: 'arrowsInOut', emblemColor: '#f4f1ea', emblemBg: '#c8202a', metal: true, trail: '#ff6a5a', handle: '#1a1a1e' },
    ability: Signature('Giant-Size', Move.GiantSize, Unit.Mult(0.85), Look.Burst(Colour.Red), Says.Move(MOVE_N.giantSize, 'the peel grows to {size} its size for {sec}: huge reach and {dmg} damage').Passive('Shrink Ray', PASSIVE_N.antpan, 'every {every}, {feet} feet shrink and take {mark} for {sec}')),
  },
  {
    id: 'daredough',
    name: 'Dare-Dough',
    goal: track('cleanCellar'),
    how: 'Fearless in the dark: clear a Haunted Cellar wave without missing a single smack.',
    art: { suit: '#8a1a1e', mask: 'full', maskColor: '#8a1a1e', skin: '#e0a880', eyes: 'none', ears: 'horns', earColor: '#8a1a1e', emblem: 'doubleD', emblemColor: '#1d1410', emblemBg: '#8a1a1e', extras: ['chin'], trail: '#ff3a3a', handle: '#5a0a10' },
    ability: Signature('Radar Sense', Move.RadarSense, Unit.Mult(0.9), Look.Burst(Colour.Red), Says.Move(MOVE_N.radarSense, 'the screen goes dark for {sec} with every foot in red outline, and every hit is a crit').Passive('Fearless', NO_N, 'ghost, phasing and invisible feet can always be hit (and always be seen)')),
  },
  {
    id: 'deadpeel',
    name: 'Deadpeel',
    goal: track('pizzasLost', 50),
    how: 'Can’t stay dead (he’d tell you it’s the fun way): lose 50 pizzas in total.',
    art: { suit: '#c8102e', pattern: 'seams', patternColor: '#7a0a14', mask: 'full', maskColor: '#c8102e', eyes: 'patches', extras: ['katanas'], emblem: 'cutter', emblemColor: '#1a1418', emblemBg: '#c8102e', trail: '#c8102e', handle: '#1a1418' },
    ability: Signature('Maximum Effort', Move.MaxEffort, Unit.Mult(1), Look.Burst(Colour.Red), Says.Move(MOVE_N.maxEffort, 'grabs the tips counter off the screen and throws the coins at feet: {share} of your tips (at least {least}, at most {most}), {hit} a coin. He quips the whole time').Passive('Regenerating', PASSIVE_N.deadpeel, 'a destroyed pizza comes back next wave on {slices} slices')),
  },
  {
    id: 'silverslicer',
    name: 'Silver Slicer',
    goal: { kind: 'track', key: 'hotSpace', need: 1, minHeat: 'hot' },
    how: 'Herald of the cosmos: clear Orbital Pizzeria (beat the Cosmic Croc) on Hot or hotter.',
    art: { suit: '#c9cfd8', mask: 'none', eyes: 'glow', eyeColor: '#ffffff', metal: true, pattern: 'chrome', patternColor: '#ffffff', emblem: 'fin', emblemColor: '#e8edf2', emblemBg: '#7a8494', trail: '#e8edf2', handle: '#9aa3ad', glow: '#d8f6ff' },
    ability: Signature('Cosmic Board', Move.CosmicBoard, Unit.Mult(1), Look.Burst(Colour.White), Says.Move(MOVE_N.cosmicBoard, 'surfs across the screen three times, through every foot in the way ({hit} each pass)').Passive('Herald', NO_N, 'shows the next wave’s feet before it starts')),
  },
  {
    id: 'iamcrust',
    name: 'I Am Crust',
    goal: track('fiveThroughStage'),
    how: 'I am Crust: keep 5 pizzas alive through a whole stage.',
    art: { suit: '#8a5a32', suit2: '#6a4224', pattern: 'bark', patternColor: '#4a2a14', mask: 'none', eyes: 'happy', ears: 'leaves', earColor: '#5fb84a', extras: ['smile'], emblem: 'leaf', emblemColor: '#7be04a', emblemBg: '#6a4224', trail: '#7be04a', handle: '#6a4224' },
    ability: Signature('I Am Crust', Move.IAmCrust, Unit.Mult(1), Look.Burst(Colour.Green), Says.Move(MOVE_N.iAmCrust, 'I am Crust: roots burst up and hold the {feet} front feet for {sec}').Passive(null), Effect.WaveStart(Action.Shield(Unit.Count(1), Target.EveryPizza))),
  },
  {
    id: 'rocketrucola',
    name: 'Rocket Rucola',
    goal: { kind: 'crusts', cost: 2500 },
    how: 'Buy for 2,500 Golden Crusts. He’ll take cash. He’ll take anything.',
    art: { suit: '#8a8f98', suit2: '#ff8a1c', pattern: 'fur', patternColor: '#5a5f68', mask: 'raccoon', maskColor: '#2a2a30', eyes: 'sly', ears: 'round', earColor: '#6a6f78', extras: ['snoutNose'], emblem: 'rocket', emblemColor: '#f4f1ea', emblemBg: '#ff8a1c', trail: '#ff9f1c', handle: '#ff8a1c' },
    ability: Signature('Big Gun', Move.BigGun, Unit.Mult(1), Look.Burst(Colour.Orange), Says.Move(MOVE_N.bigGun, 'a ridiculous barrage of {rockets} rockets ({hit} each, and they explode)').Passive('Scavenger', PASSIVE_N.rocketrucola, '+{tips} tip a kill')),
  },
  {
    id: 'starlard',
    name: 'Star-Lard',
    goal: sighting('cassette'),
    how: 'Legendary outlaw: catch the cassette ship sighting 3 times.',
    art: { suit: '#8a3a22', mask: 'visorBug', maskColor: '#5a5f68', eyes: 'bugVisor', eyeColor: '#ff3a3a', extras: ['headphones'], emblem: 'cassette', emblemColor: '#ff9f1c', emblemBg: '#3a2a22', metal: true, trail: '#ff9f1c', handle: '#5a2a1a' },
    ability: Signature('Awesome Mix', Move.AwesomeMix, Unit.Mult(0.65), Look.Burst(Colour.Orange), Says.Move(MOVE_N.awesomeMix, 'the music switches to a retro tape for {sec}. Every foot dances on the spot (stunned; bosses half the time) while blasters fire on every beat ({hit})').Passive('Moonwalk'), Effect.Stat(
      Stat.DoubleChance,
      Op.Add(Unit.Chance(10)),
    )),
  },
  {
    id: 'captainmarvellous',
    name: 'Captain Marvellous',
    goal: track('crocNoSlices'),
    how: 'Higher, further, faster: beat the Cosmic Croc without losing a slice.',
    art: { suit: '#c8102e', suit2: '#1f3a8a', skin: '#f2c8a6', mask: 'open', eyes: 'glow', eyeColor: '#ffe680', hair: '#f2d070', hairStyle: 'mohawk', emblem: 'sunburst', emblemColor: '#ffd23f', emblemBg: '#1f3a8a', glow: '#ffd23f', trail: '#ffd23f', handle: '#ffd23f' },
    ability: Signature('Binary Mode', Move.BinaryMode, Unit.Mult(0.85), Look.Burst(Colour.Gold), Says.Move(MOVE_N.binaryMode, 'glows gold for {sec}: {dmg} damage, and every smack sets off a photon blast around it').Passive('Cosmic'), Effect.Stat(
      Stat.SuperGain,
      Op.Add(Unit.Percent(20)),
    )),
  },
  {
    id: 'shazamozza',
    name: 'Shazamozza',
    goal: sighting('kid'),
    how: 'Say the magic word: catch the lightning kid sighting 3 times.',
    art: { suit: '#c8102e', cape: '#f4f1ea', capeTrim: '#ffd23f', skin: '#efc0a0', mask: 'open', eyes: 'friendly', hair: '#1d1410', hairStyle: 'short', emblem: 'sliceBolt', emblemColor: '#ffd23f', emblemBg: '#c8102e', extras: ['belt'], trail: '#ffd23f', handle: '#ffd23f' },
    ability: Signature('SHAZAMOZZA!', Move.Shazamozza, Unit.Mult(0.85), Look.Burst(Colour.Gold), Says.Move(MOVE_N.shazamozza, 'a shout and a lightning strike on the peel turn it into the grown-up hero for {sec}: {dmg} damage at twice the size')),
  },
  {
    id: 'cypork',
    name: 'Cy-Pork',
    goal: track('chainBoss'),
    how: 'Fully upgraded: beat a boss with 3 chain-lightning toppings.',
    art: { suit: '#f2a8a0', pattern: 'halfMetal', patternColor: '#9aa3ad', mask: 'none', eyes: 'cyber', eyeColor: '#ff2a2a', extras: ['snout'], emblem: 'circuit', emblemColor: '#ff3a3a', emblemBg: '#5a5f68', trail: '#ff3a3a', handle: '#5a5f68' },
    ability: Signature('Boom Tube', Move.BoomTube, Unit.Mult(1), Look.Burst(Colour.Cyan), Says.Move(MOVE_N.boomTube, 'opens a portal that swallows the {feet} front feet whole: they’re gone, and you get their tips (a boss takes {boss} instead)').Passive('Interface', NO_N, 'every diving foot shows its stomp timer')),
  },
  {
    id: 'robinpizza',
    name: 'Robin Pizza',
    goal: { kind: 'partner', peel: 'hero:batpeel', waves: 10 },
    how: 'Partner: own Batpeel, then clear 10 waves with it equipped.',
    art: { suit: '#c8202a', suit2: '#2f8a3a', cape: '#ffd23f', skin: '#efc0a0', mask: 'domino', maskColor: '#1a1418', eyes: 'white', hair: '#1a1418', hairStyle: 'short', emblem: 'sliceBadge', emblemColor: '#c8202a', emblemBg: '#ffd23f', trail: '#ffd23f', handle: '#2f8a3a' },
    ability: Signature('Sidekick', Move.Sidekick, Unit.Mult(0.9), Look.Burst(Colour.Gold), Says.Move(MOVE_N.sidekick, 'a little partner peel follows yours for {sec}, copying every smack at {hit}').Passive('Acrobat'), Effect.Stat(
      Stat.Radius,
      Op.Add(Unit.Px(4)),
    )),
  },
  {
    id: 'cattoewoman',
    name: 'Cat-Toe-Woman',
    goal: { kind: 'track', key: 'tipsRun', need: 1 },
    how: 'The big score: earn 5,000 tips in one run.',
    art: { suit: '#1a1820', mask: 'cowl', maskColor: '#1a1820', skin: '#f2c8a6', eyes: 'sly', ears: 'cat', earColor: '#1a1820', extras: ['goggles', 'whiskers'], emblem: 'paw', emblemColor: '#c9a8ff', emblemBg: '#1a1820', metal: true, trail: '#c9a8ff', handle: '#1a1820' },
    ability: Signature('Heist', Move.Heist, Unit.Mult(0.9), Look.Burst(Colour.Purple), Says.Move(MOVE_N.heist, 'for {sec} every kill pays +{tips} tips, and golden feet turn up twice as often').Passive('Nine Lives', PASSIVE_N.cattoewoman, 'the first {lives} slices you’d lose each run are saved (one each)')),
  },
  {
    id: 'martianmozzarella',
    name: 'Martian Mozzarella',
    goal: sighting('saucer'),
    how: 'Not from around here: catch the green saucer sighting 3 times.',
    art: { suit: '#3a9a4a', mask: 'none', eyes: 'martian', eyeColor: '#ff3a2a', extras: ['brow', 'collarGem'], cape: '#1f3a8a', emblem: 'gem', emblemColor: '#ff3a2a', emblemBg: '#3a9a4a', trail: '#7be04a', handle: '#1f3a8a' },
    ability: Signature('Shape-Shift', Move.ShapeShift, Unit.Mult(0.9), Look.Burst(Colour.Green), Says.Move(MOVE_N.shapeShift, 'becomes another peel you own for {sec} and uses its ability (meter abilities fire straight away)').Passive('Phasing', NO_N, 'smacks pass through shields')),
  },
  {
    id: 'greenpepperarrow',
    name: 'Green Pepper Arrow',
    goal: track('knockTop', 250),
    how: 'Out of here: knock 250 feet right back up to the top of the screen.',
    art: { suit: '#3a8a2a', mask: 'hood', maskColor: '#2f7a22', skin: '#efc0a0', eyes: 'squint', extras: ['goatee'], hair: '#c8a050', emblem: 'arrowUp', emblemColor: '#f4f1ea', emblemBg: '#2f7a22', trail: '#7be04a', handle: '#5a3a22' },
    ability: Signature('Boxing-Glove Arrow', Move.BoxingArrow, Unit.Mult(1.6), Look.Burst(Colour.Green), Says.Move(MOVE_N.boxingArrow, 'a boxing-glove arrow knocks the front foot right off the top of the screen. It doesn’t come back this wave (you get its tips). A boss takes {boss} instead')),
  },
  {
    id: 'plasticpan',
    name: 'Plastic Pan',
    goal: track('edges', 20),
    how: 'Long reach: smack feet at both edges of the screen within 1 second, 20 times.',
    art: { shape: 'oval', suit: '#c8202a', suit2: '#ffd23f', mask: 'goggles', maskColor: '#1a1418', eyes: 'goggleDark', extras: ['stretchBands'], emblem: 'spring', emblemColor: '#1a1418', emblemBg: '#ffd23f', skin: '#efc0a0', trail: '#ffd23f', handle: '#c8202a' },
    ability: Signature('Stretch', Move.Stretch, Unit.Mult(0.9), Look.Burst(Colour.Gold), Says.Move(MOVE_N.stretch, 'for {sec} the peel stretches to reach any foot on screen: every smack hits the foot nearest your aim, wherever it is').Passive('Rubbery'), Effect.Stat(
      Stat.Radius,
      Op.Add(Unit.Px(8)),
    )),
  },
  {
    id: 'hawkcrust',
    name: 'Hawkcrust',
    goal: { kind: 'value', read: () => (savedBosses().includes('pigeonking') ? 1 : 0), need: 1 },
    how: 'Ruler of the skies: beat the Pigeon King.',
    art: { suit: '#c8902a', mask: 'beakHelm', maskColor: '#e8b23a', skin: '#e0a880', eyes: 'stern', ears: 'wings', earColor: '#c8a070', emblem: 'feather', emblemColor: '#8a5a22', emblemBg: '#f2d070', metal: true, trail: '#ffd23f', handle: '#8a5a22' },
    ability: Signature('Dive', Move.Dive, Unit.Mult(1.2), Look.Burst(Colour.Gold), Says.Move(MOVE_N.dive, 'the peel dives from the top of the screen down the busiest lane ({hit} to everything in it)')),
  },
  {
    id: 'bluebeetroot',
    name: 'Blue Beetroot',
    goal: { kind: 'crusts', cost: 2000 },
    how: 'Buy for 2,000 Golden Crusts.',
    art: { suit: '#2a5ad8', pattern: 'plates', patternColor: '#1a1d3a', mask: 'full', maskColor: '#1a1d3a', eyes: 'bugGlossy', eyeColor: '#5fd8ff', emblem: 'scarab', emblemColor: '#9ff0ff', emblemBg: '#1a1d3a', metal: true, trail: '#5fd8ff', handle: '#1a1d3a' },
    ability: Signature('Scarab Armour', Move.Scarab, Unit.Mult(0.9), Look.Burst(Colour.Cyan), Says.Move(MOVE_N.scarab, 'the scarab wraps the peel for {sec} of auto blasts (a {hit} bolt at a random foot every {every})')),
  },
  {
    id: 'boostergouda',
    name: 'Booster Gouda',
    goal: { kind: 'value', read: () => crustPeak(), need: 500 },
    how: 'Sponsored by the future: have 500 Golden Crusts banked at once.',
    art: { suit: '#2a4ab8', suit2: '#f2c230', mask: 'goggles', maskColor: '#f2c230', eyes: 'starVisor', eyeColor: '#2a4ab8', skin: '#f2c8a6', hair: '#f2d070', hairStyle: 'quiff', emblem: 'cheese', emblemColor: '#ffd23f', emblemBg: '#2a4ab8', metal: true, trail: '#ffd23f', handle: '#ffd23f' },
    ability: Signature('Sponsored', Move.Sponsored, Unit.Mult(1.1), Look.Burst(Colour.Gold), Says.Move(MOVE_N.sponsored, 'spends {tips} tips on a gold beam through every foot ({hit}; with fewer tips it’s weaker, never below {least})').Passive('From the Future', NO_N, 'shows the next shop’s toppings as the wave starts')),
  },
  {
    id: 'staticcling',
    name: 'Static Cling',
    goal: track('chainZaps', 500),
    how: 'Fully charged: zap 500 feet with chain lightning.',
    art: { suit: '#2a2d3a', suit2: '#2a5ad8', pattern: 'bolts', patternColor: '#ffd23f', mask: 'domino', maskColor: '#ffd23f', skin: '#8a5a3a', eyes: 'white', extras: ['cap'], emblem: 'plug', emblemColor: '#ffd23f', emblemBg: '#2a5ad8', trail: '#5fd8ff', handle: '#2a5ad8' },
    ability: Signature('Overload', Move.Overload, Unit.Mult(0.9), Look.Burst(Colour.Cyan), Says.Move(MOVE_N.overload, 'the peel crackles for {sec}; every smack arcs to {feet} more feet ({hit} each)')),
  },
  {
    id: 'zatannapanna',
    name: 'Zatanna Panna',
    goal: sighting('tophat'),
    how: 'And for my next trick: catch the top hat sighting 3 times.',
    art: { suit: '#1a1820', pattern: 'fishnet', patternColor: '#5a5868', skin: '#f2c8a6', mask: 'open', eyes: 'lashes', hair: '#1a1418', hairStyle: 'long', extras: ['topHat', 'bowtie'], emblem: 'wand', emblemColor: '#f4f1ea', emblemBg: '#1a1820', trail: '#e0c8ff', handle: '#1a1820' },
    ability: Signature('!sdrawkcaB', Move.Backwards, Unit.Mult(1), Look.Burst(Colour.Purple), Says.Move(MOVE_N.backwards, 'everything runs backwards: every foot floats back up to the top and is stunned for {stun}')),
  },
  {
    id: 'swampthincrust',
    name: 'Swamp Thin Crust',
    goal: track('beachUntouched'),
    how: 'Guardian of the green: clear a wave at Shack Attack Beach Bar without a foot ever touching a pizza.',
    art: { suit: '#4a7a2a', suit2: '#3a5a22', pattern: 'vines', patternColor: '#2a4a14', mask: 'none', eyes: 'glow', eyeColor: '#ff3a2a', ears: 'roots', earColor: '#3a5a22', extras: ['moss'], emblem: 'mushroom', emblemColor: '#e04a3a', emblemBg: '#3a5a22', trail: '#7be04a', handle: '#3a5a22' },
    ability: Signature('Bog', Move.Bog, Unit.Mult(0.9), Look.Burst(Colour.Green), Says.Move(MOVE_N.bog, 'the table turns to swamp for {sec}; feet sink into it ({slow} slower, {dps} a second)').Passive('Regrowth'), Effect.Stat(
      Stat.RegenPerWave,
      Op.Add(Unit.PerWave(1)),
    )),
  },
  {
    id: 'nightwings',
    name: 'Night Wings',
    goal: { kind: 'partner', peel: 'hero:robinpizza', waves: 10 },
    how: 'Partner: own Robin Pizza, then clear 10 waves with it equipped.',
    art: { suit: '#1a1a22', skin: '#efc0a0', mask: 'domino', maskColor: '#1a1a22', eyes: 'white', hair: '#1a1418', hairStyle: 'swept', emblem: 'sticks', emblemColor: '#3a8aff', emblemBg: '#1a1a22', trail: '#3a8aff', handle: '#1a1a22' },
    ability: Signature('Escrima', Move.Escrima, Unit.Mult(0.9), Look.Burst(Colour.Blue), Says.Move(MOVE_N.escrima, 'for {sec} every smack is a {hits}-hit combo (the smack, then {hit} a hit, with a little knockback)')),
  },
  {
    id: 'ghostroaster',
    name: 'Ghost Roaster',
    goal: track('fastBoss20'),
    how: 'Ride fast: beat a boss from wave 20 onwards in under 60 seconds.',
    art: { suit: '#2a2420', pattern: 'embers', patternColor: '#ff7a1a', mask: 'none', eyes: 'ember', eyeColor: '#ffb030', ears: 'flames', earColor: '#ff7a1a', extras: ['chain'], emblem: 'flame', emblemColor: '#ff9a2a', emblemBg: '#2a2420', glow: '#ff7a1a', trail: '#ff7a1a', handle: '#1a1410' },
    ability: Signature('Penance Stare', Move.Penance, Unit.Mult(1.1), Look.Burst(Colour.Orange), Says.Move(MOVE_N.penance, 'stares down the toughest foot. It takes {per} for every slice it has ever stomped ({none} if it hasn’t, at most {most})').Passive('Hellfire Chain', PASSIVE_N.ghostroaster, 'every {every}, a flaming chain whips {feet} feet ({hit} and a burn)')),
  },
  {
    id: 'moonknife',
    name: 'Moon Knife',
    goal: track('nightBosses'),
    how: 'By the light of the moon: beat 2 bosses on night stages in one run.',
    tip: 'Night stages: Alpine Lodge, Orbital Pizzeria, Old Town Rooftops, Haunted Cellar, Metropizza Rooftops, Jotunheim Ice Fields, Tartarus and The First Pizzeria.',
    art: { suit: '#e8e8ee', pattern: 'wraps', patternColor: '#b8b8c8', mask: 'hood', maskColor: '#f4f4f8', eyes: 'glow', eyeColor: '#d8f0ff', emblem: 'crescent', emblemColor: '#c9cfd8', emblemBg: '#3a3d4c', cape: '#e8e8ee', trail: '#d8f0ff', handle: '#3a3d4c' },
    ability: Signature('Crescent Storm', Move.CrescentStorm, Unit.Mult(1), Look.Burst(Colour.White), Says.Move(MOVE_N.crescentStorm, '{darts} crescent darts fan out across the screen, through every foot in their way ({hit} each)').Passive('Moonlit', PASSIVE_N.moonknife, '{dmg} damage on night stages')),
  },
  {
    id: 'shebulk',
    name: 'She-Bulk',
    goal: track('threeBossesNoLoss'),
    how: 'Case closed: beat 3 bosses in one run without losing a pizza.',
    art: { suit: '#5fb84a', suit2: '#f4f1ea', mask: 'none', eyes: 'sly', hair: '#1d1a14', hairStyle: 'long', extras: ['lawCollar'], emblem: 'gavel', emblemColor: '#8a5a32', emblemBg: '#6a3a9a', trail: '#7be04a', handle: '#6a3a9a' },
    ability: Signature('Objection!', Move.Objection, Unit.Mult(1), Look.Burst(Colour.Green), Says.Move(MOVE_N.objection, 'a gavel slams down: every foot freezes for {freeze} and the toughest takes {hit}').Passive(null), Effect.Stat(
      Stat.Damage,
      Op.Add(Unit.Amount(3)),
    )),
  },
  {
    id: 'wasabiwasp',
    name: 'Wasabi Wasp',
    goal: track('killStreak'),
    how: 'Float and sting: defeat 20 feet in a row without missing a smack.',
    art: { suit: '#f2c230', pattern: 'stripes', patternColor: '#1a1418', mask: 'visorBand', maskColor: '#1a1418', eyes: 'visor', eyeColor: '#7be04a', ears: 'waspWings', earColor: '#d8f6ff', extras: ['antennaeSmall'], emblem: 'wasabiLeaf', emblemColor: '#7be04a', emblemBg: '#1a1418', trail: '#7be04a', handle: '#1a1418' },
    ability: Signature('Sting Swarm', Move.StingSwarm, Unit.Mult(1.1), Look.Burst(Colour.Green), Says.Move(MOVE_N.stingSwarm, 'shrinks down and flits between {stings} feet, stinging each ({hit} and a short stun)')),
  },
  {
    id: 'gambeet',
    name: 'Gambeet',
    goal: track('gambles'),
    how: 'Feeling lucky: win 3 shop gambles in one run, where a reroll deals an epic or legendary topping.',
    art: { suit: '#7a2a4a', skin: '#efc0a0', mask: 'cowl', maskColor: '#c8407a', eyes: 'redOnBlack', hair: '#5a3a22', hairStyle: 'messy', extras: ['coatCollar'], emblem: 'spade', emblemColor: '#ff3d6e', emblemBg: '#1a1418', trail: '#ff3d6e', handle: '#5a3a22' },
    ability: Signature('Ace High', Move.AceHigh, Unit.Mult(1), Look.Burst(Colour.Pink), Says.Move(MOVE_N.aceHigh, 'throws the whole deck: {cards} exploding cards ({hit} each, and a blast)').Passive('Gambler', PASSIVE_N.gambeet, 'shop rerolls cost {less} less')),
  },
  {
    id: 'icecreamman',
    name: 'Ice Cream Man',
    goal: track('frozenAtOnce'),
    how: 'Cold as ice: have 8 feet frozen at once.',
    art: { suit: '#a8dcff', pattern: 'frost', patternColor: '#ffffff', mask: 'none', eyes: 'glow', eyeColor: '#ffffff', extras: ['softServe'], emblem: 'snowflake', emblemColor: '#ffffff', emblemBg: '#5a9ad0', glow: '#d8f6ff', metal: true, trail: '#d8f6ff', handle: '#5a9ad0' },
    ability: Signature('Ice Slide', Move.IceSlide, Unit.Mult(0.85), Look.Burst(Colour.Cyan), Says.Move(MOVE_N.iceSlide, 'ices the top lane for {sec}. Hovering feet slide about on it and can’t start their dives, and the ice nips them ({hit} each slip)')),
  },
  {
    id: 'humanscorch',
    name: 'Human Scorch',
    goal: track('burningAtOnce'),
    how: 'Too hot to handle: have 6 feet burning at the same time.',
    art: { suit: '#ff6a1a', pattern: 'flames', patternColor: '#ffd23f', mask: 'none', eyes: 'glow', eyeColor: '#fff6c0', ears: 'flames', earColor: '#ffb030', emblem: 'flameRing', emblemColor: '#fff6c0', emblemBg: '#c8301a', glow: '#ff9a2a', trail: '#ff9a2a', handle: '#5a1a0a' },
    ability: Signature('Flame On!', Move.FlameOn, Unit.Mult(0.85), Look.Burst(Colour.Orange), Says.Move(MOVE_N.flameOn, 'a shout, and the peel ignites for {sec}. Every smack burns ({burn}) and leaves fire on the table that burns feet that come down there')),
  },
  {
    id: 'mrelasticcheese',
    name: 'Mr Elastic Cheese',
    goal: { kind: 'crusts', cost: 3000 },
    how: 'Buy for 3,000 Golden Crusts.',
    art: { shape: 'oval', suit: '#2a4ab8', suit2: '#1a1d3a', skin: '#efc0a0', mask: 'open', eyes: 'stern', hair: '#3a2a22', hairStyle: 'temples', emblem: 'cheeseString', emblemColor: '#ffd23f', emblemBg: '#1a1d3a', extras: ['stretchBands'], trail: '#5fa8ff', handle: '#1a1d3a' },
    ability: Signature('Stretch Smack', Move.StretchSmack, Unit.Mult(0.9), Look.Burst(Colour.Blue), Says.Move(MOVE_N.stretchSmack, 'stretches right across the table and smacks every foot twice ({hit} each)')),
  },
  {
    id: 'squirrelgourmet',
    name: 'Squirrel Gourmet',
    goal: sighting('squirrels'),
    how: 'Nuts about pizza: catch the squirrel parade sighting 3 times.',
    art: { suit: '#a8642a', suit2: '#f2dcb0', mask: 'none', eyes: 'happy', ears: 'squirrel', earColor: '#a8642a', extras: ['buckTeeth', 'tail', 'chefHat'], emblem: 'acorn', emblemColor: '#8a5a22', emblemBg: '#f2dcb0', trail: '#d88a3a', handle: '#6a3a1a' },
    ability: Signature('Nut Parade', Move.NutParade, Unit.Mult(1), Look.Burst(Colour.Brown), Says.Move(MOVE_N.nutParade, '{squirrels} squirrels scamper across the table, each nibbling a foot ({hit} each)').Passive('Unbeatable', PASSIVE_N.squirrelgourmet, '+{per} damage for every boss you’ve ever beaten (up to +{most})')),
  },
];

// save data reads for the 'value' goals
function bestWave(): number {
  return save.bestWave;
}
function savedBosses(): string[] {
  return save.bossesBeaten;
}
function crustPeak(): number {
  return Math.max(save.crusts, save.goals.crustPeak ?? 0);
}

export const peels: HeroPeel[] = ROWS.map((r) => ({
  id: `hero:${r.id}`,
  name: r.name,
  sub: 'heroes',
  goal: r.goal,
  how: r.how,
  tip: r.tip,
  look: heroLook(`hero:${r.id}`, r.art),
  ability: r.ability,
}));

/** Each hero's art, by id (the variants in ./variants.ts restyle their base hero's). */
export const HERO_ART: Record<string, HeroArt> = Object.fromEntries(ROWS.map((r) => [r.id, r.art]));
