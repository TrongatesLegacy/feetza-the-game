// The foot roster. Every foot has gameplay stats, traits and art parameters.

import { CONTENT_FEET } from '../content/feetData';
import { TRAIT_DEFS, Trait, traitWords, type TraitId } from '../effects/trait';
import { TRAITS } from './footTraits';

/** A foot's trait, by its typed name (Trait.Heavy): each declared as an effect in src/data/footTraits.ts. */
export type FootTrait = TraitId;

export type FootKind =
  | 'bare'
  | 'sock'
  | 'toesock'
  | 'sneaker'
  | 'boot'
  | 'clown'
  | 'ballet'
  | 'skate'
  | 'flipper'
  | 'robot'
  | 'flipflop'
  | 'cowboy'
  | 'bigfoot'
  | 'heel'
  | 'slipper'
  | 'roller'
  | 'sandal'
  | 'clog'
  | 'wellie'
  | 'moonboot'
  | 'knight'
  | 'elf'
  | 'peg'
  | 'dino'
  | 'alien'
  | 'mummy'
  | 'cast'
  | 'dadsandal'
  | 'tap'
  | 'platform'
  | 'cleat'
  | 'webbed'
  // Feetza 2.0 kinds are drawn by the extra-kind modules (see src/art/feetKinds*.ts)
  | (string & {});

export type LegKind =
  | 'skin'
  | 'jeans'
  | 'sock'
  | 'tights'
  | 'clown'
  | 'robot'
  | 'fur'
  | 'boot'
  | 'ribbon'
  | 'suit'
  | 'armor'
  | 'bandage'
  | 'cast'
  | 'scales'
  | 'wood'
  | 'puffy'
  /** Polished chrome (legColor is the light, legAccent the dark): the Immortal Sandals. */
  | 'chrome'
  /** Dark iron (legColor): the Immortal Brute. */
  | 'iron';

export interface FootArt {
  kind: FootKind;
  skin: string;
  nails?: string; // polish colour (undefined = natural)
  hair?: boolean;
  primary?: string; // shoe/sock main colour
  secondary?: string; // accent colour
  leg: LegKind;
  legColor?: string;
  legAccent?: string;
  ghost?: boolean;
  lava?: boolean;
  gold?: boolean;
  zombie?: boolean;
  stink?: boolean;
  chubby?: boolean;
  steelToe?: boolean;
  tattoo?: boolean;
  bandaids?: boolean;
  argyle?: boolean;
  toeRing?: boolean;
  sunburn?: boolean;
  frost?: boolean;
  /** Free-form art parameters for Feetza 2.0 kinds. */
  extra?: Record<string, string | number | boolean>;
}

export interface FootType {
  id: string;
  name: string;
  desc: string;
  hp: number;
  speed: number;
  armor: number;
  stompDmg: number;
  coins: number;
  score: number;
  scale: number;
  /** The scale its hit shapes are sized at, when it differs from how big it is drawn (FootState.hitScale; default its
   *  scale): the Colossus is drawn smaller than he is hit, so the art fits the screen and the fight plays as it did. */
  hitScale?: number;
  minWave: number;
  weight: number;
  traits: FootTrait[];
  art: FootArt;
  boss?: boolean;
  /** Mini-bosses arrive partway through a wave and have 2 phases. */
  mini?: boolean;
  /** Home location id (spawns ~3x as often there). */
  home?: string;
  /** Pizzapedia: one-line answer to the foot's ability. */
  howTo?: string;
  /** Pizzapedia: the visible tell before its ability fires. */
  tell?: string;
  quips?: string[];
  /** Undead or not-quite-alive (ghosts, zombies, mummies, skeletons, the Immortals' smoke, a stone imp): it can never
   * be zombified, so it has no zombified peel (zombifiableType). */
  undead?: boolean;
  /** Only ever a boss's fight piece (the Colossus's blacksmith, the Gargoyle's imps, Hades's Titans): never zombified,
   * and no zombified peel. (Any foot a boss brain spawns mid-fight is marked at run time too: Foot.brain.bossSummon.) */
  summoned?: boolean;
  /** One of the Persian army (Act 9): the Kratos Peel counts their defeats, and a Satrap's Slipper armours them. */
  persian?: boolean;
  /** A guard shield that lowers and raises on a beat (without one it stays up until it's smashed): up for up[0]…up[1]
   * s, down for `down` s, a warning `warn` s (default 0.6) before each drop. With `react`, a hit while it's down
   * slams it straight back up for react × up[0] s. */
  guard?: { up: [number, number]; down: number; warn?: number; react?: number };
  /** Blocked smacks its guard shield takes, Mild … Inferno, in place of the heat's usual (guardHits): a light guard
   * (Waiter Walt's tray). */
  guardHits?: [number, number, number, number, number];
}

const SKIN = {
  pale: '#f6d3bf',
  light: '#efc0a0',
  tan: '#d99a6c',
  brown: '#a86b45',
  dark: '#6e4329',
};

export const FEET: FootType[] = [
  {
    id: 'bob',
    name: 'Barefoot Bob',
    desc: 'The classic. Hasn\'t worn shoes since 1997 and won\'t start now.',
    hp: 24, speed: 1, armor: 0, stompDmg: 1, coins: 2, score: 100, scale: 1, minWave: 1, weight: 10,
    traits: [],
    howTo: 'A couple of smacks does it: hit him while he hovers, before the dive',
    tell: 'Wiggles his toes, then drops straight down on the pizza below',
    art: { kind: 'bare', skin: SKIN.light, leg: 'jeans', legColor: '#3d5a8a' },
  },
  {
    id: 'patty',
    name: 'Pedicure Patty',
    desc: 'Fresh coat of polish. Very fast. Very rude. The wet polish makes your first smack slip right off.',
    hp: 18, speed: 1.25, armor: 0, stompDmg: 1, coins: 3, score: 120, scale: 0.95, minWave: 1, weight: 7,
    traits: [Trait.Glossy],
    art: { kind: 'bare', skin: SKIN.tan, nails: '#ff3d7f', leg: 'skin' },
  },
  {
    id: 'sock',
    name: 'Sweaty Sock',
    desc: 'Worn three days straight. Leaves pizzas soggy, so the next stomp hits harder.',
    hp: 32, speed: 0.85, armor: 0, stompDmg: 1, coins: 3, score: 120, scale: 1, minWave: 2, weight: 7,
    traits: [Trait.Soggy],
    art: { kind: 'sock', skin: SKIN.light, primary: '#f4f1ea', secondary: '#d8343f', leg: 'sock', legColor: '#f4f1ea' },
  },
  {
    id: 'baby',
    name: 'Baby Toes',
    desc: 'Tiny. Chubby. Arrives with siblings. One smack does it.',
    hp: 8, speed: 1.5, armor: 0, stompDmg: 1, coins: 1, score: 60, scale: 0.6, minWave: 2, weight: 5,
    traits: [Trait.Swarm],
    art: { kind: 'bare', skin: '#ffd2c2', chubby: true, leg: 'skin' },
  },
  {
    id: 'flipflop',
    name: 'Flip-Flop Phil',
    desc: 'Beach-bodied and in a hurry. Barely hovers before diving in.',
    hp: 18, speed: 1.4, armor: 0, stompDmg: 1, coins: 3, score: 130, scale: 1, minWave: 3, weight: 6,
    traits: [Trait.Rush],
    art: { kind: 'flipflop', skin: SKIN.brown, primary: '#18b5c9', secondary: '#ffcc33', leg: 'skin' },
  },
  {
    id: 'tina',
    name: 'Toe-Sock Tina',
    desc: 'Five toes, five colours. Sidesteps when smacked.',
    hp: 26, speed: 1.05, armor: 0, stompDmg: 1, coins: 4, score: 150, scale: 1, minWave: 3, weight: 5,
    traits: [Trait.Dodge],
    art: { kind: 'toesock', skin: SKIN.pale, leg: 'sock', primary: '#7b5cff', secondary: '#ffd23f', legColor: '#7b5cff' },
  },
  {
    id: 'harold',
    name: 'Hairy Harold',
    desc: 'More carpet than foot. All that fluff cushions your knockback.',
    hp: 48, speed: 0.8, armor: 1, stompDmg: 1, coins: 4, score: 160, scale: 1.08, minWave: 4, weight: 5,
    traits: [Trait.Heavy],
    art: { kind: 'bare', skin: SKIN.tan, hair: true, leg: 'skin' },
  },
  {
    id: 'sneaker',
    name: 'Sneaker Steve',
    desc: 'Limited-edition kicks. Gets furious (and faster) once you knock it below half health.',
    hp: 40, speed: 1.05, armor: 2, stompDmg: 1, coins: 4, score: 160, scale: 1, minWave: 4, weight: 6,
    traits: [Trait.Enrage],
    art: { kind: 'sneaker', skin: SKIN.light, primary: '#ff5a36', secondary: '#ffffff', leg: 'jeans', legColor: '#2b2f3a' },
  },
  {
    id: 'stan',
    name: 'Stinky Stan',
    desc: 'You can smell him from here. Hovering stink spoils the pizza below.',
    hp: 34, speed: 0.9, armor: 0, stompDmg: 1, coins: 5, score: 170, scale: 1, minWave: 5, weight: 4,
    traits: [Trait.Stink],
    art: { kind: 'bare', skin: '#d6c38f', stink: true, nails: '#7a8a3a', leg: 'suit', legColor: '#6b5a3e' },
  },
  {
    id: 'bella',
    name: 'Ballerina Bella',
    desc: 'En pointe and full of tricks. Fakes a stomp, then strikes.',
    hp: 26, speed: 1.2, armor: 0, stompDmg: 1, coins: 5, score: 180, scale: 0.95, minWave: 5, weight: 4,
    traits: [Trait.Feint],
    art: { kind: 'ballet', skin: SKIN.pale, primary: '#ffb3c7', secondary: '#ff7aa2', leg: 'ribbon' },
  },
  {
    id: 'boot',
    name: 'Steel-Toe Stomper',
    desc: 'Work boot with a steel cap. Heavy armour that cracks a little with every smack.',
    hp: 70, speed: 0.75, armor: 5, stompDmg: 2, coins: 7, score: 240, scale: 1.1, minWave: 6, weight: 4,
    traits: [Trait.Crack],
    art: { kind: 'boot', skin: SKIN.light, primary: '#8a5a2b', secondary: '#c7ccd4', steelToe: true, leg: 'jeans', legColor: '#4a6aa0' },
  },
  {
    id: 'cowboy',
    name: 'Cowboy Cal',
    desc: 'Yee-haw. Weaves left and right on the way down.',
    hp: 36, speed: 1, armor: 2, stompDmg: 1, coins: 5, score: 190, scale: 1.02, minWave: 6, weight: 4,
    traits: [Trait.Zigzag],
    art: { kind: 'cowboy', skin: SKIN.light, primary: '#a0552a', secondary: '#f2c14e', leg: 'boot', legColor: '#41598a' },
  },
  {
    id: 'skate',
    name: 'Ice Queen',
    desc: 'Glides in on a razor blade. Cold-blooded: immune to slows.',
    // (a 1-slice stomp, was 2, wherever she turns up: the fastest feet of their act, slow-proof, and stomping 2; Ice
    // Skate Ivy's crew is nothing but Ice Queens, and her wave 23 cost more slices than T-Rex Toes' boss wave before it
    // (kit starts: 22 on Regular, 33 on Hot, against 11 at the other early mini-bosses), most of them theirs)
    hp: 30, speed: 1.35, armor: 1, stompDmg: 1, coins: 6, score: 200, scale: 1, minWave: 21, weight: 3,
    traits: [Trait.ImmuneSlow],
    home: 'lodge',
    art: { kind: 'skate', skin: SKIN.pale, primary: '#f7f9fc', secondary: '#9fd8ff', leg: 'tights', legColor: '#bfe6ff' },
  },
  {
    id: 'flipper',
    name: 'Scuba Sam',
    desc: 'Flaps right back after a smack. Smells faintly of pool.',
    hp: 34, speed: 1.05, armor: 0, stompDmg: 1, coins: 5, score: 190, scale: 1.05, minWave: 41, weight: 3,
    traits: [Trait.Flutter],
    home: 'pier',
    art: { kind: 'flipper', skin: SKIN.tan, primary: '#1fc8a6', secondary: '#0b6f73', leg: 'suit', legColor: '#1d2633' },
  },
  {
    id: 'clown',
    name: 'Honk-a-Toe',
    desc: 'Enormous shoe. So wide it squashes the neighbouring pizzas too.',
    hp: 80, speed: 0.7, armor: 0, stompDmg: 1, coins: 9, score: 260, scale: 1.15, minWave: 8, weight: 3,
    traits: [Trait.Wide],
    art: { kind: 'clown', skin: SKIN.pale, primary: '#e5242f', secondary: '#ffd400', leg: 'clown', legColor: '#2fa3ff', legAccent: '#ffd400' },
  },
  {
    id: 'ghost',
    undead: true,
    name: 'Phantom Foot',
    desc: 'Half there. Flickers out of reality, so time your smacks.',
    hp: 30, speed: 1.05, armor: 0, stompDmg: 1, coins: 7, score: 230, scale: 1, minWave: 56, weight: 3,
    traits: [Trait.Phase],
    home: 'cellar',
    art: { kind: 'bare', skin: '#cfe9ff', ghost: true, nails: '#8fc7ff', leg: 'skin' },
  },
  {
    id: 'zombie',
    undead: true,
    name: 'Zombie Toes',
    desc: 'Undead and unbothered. Gets back up once after being smacked down.',
    hp: 36, speed: 0.85, armor: 0, stompDmg: 1, coins: 7, score: 230, scale: 1.02, minWave: 56, weight: 3,
    traits: [Trait.Revive],
    home: 'cellar',
    art: { kind: 'bare', skin: '#9fb98a', zombie: true, nails: '#3b3b2f', leg: 'jeans', legColor: '#5b5d4a' },
  },
  {
    id: 'robo',
    name: 'Robo-Stomp 3000',
    desc: 'Rocket-assisted. Descends in sudden bursts. Thick plating.',
    hp: 60, speed: 0.9, armor: 4, stompDmg: 2, coins: 9, score: 280, scale: 1.08, minWave: 11, weight: 3,
    traits: [Trait.Burst, Trait.ImmuneBurn],
    art: { kind: 'robot', skin: '#9aa7b5', primary: '#c3cdd8', secondary: '#33e1ff', leg: 'robot', legColor: '#c3cdd8' },
  },
  {
    id: 'lava',
    name: 'Magma Toes',
    desc: 'Molten rock with an attitude. Immune to burns; its stomps leave pizzas smouldering.',
    hp: 50, speed: 0.95, armor: 2, stompDmg: 2, coins: 9, score: 280, scale: 1.05, minWave: 12, weight: 2,
    traits: [Trait.ImmuneBurn, Trait.Scorch],
    art: { kind: 'bare', skin: '#3a2a26', lava: true, leg: 'skin' },
  },
  {
    id: 'mitosis',
    name: 'Double Trouble',
    desc: 'Smack it and it splits into a pair of baby feet.',
    hp: 40, speed: 0.9, armor: 0, stompDmg: 1, coins: 6, score: 220, scale: 1.1, minWave: 9, weight: 2,
    traits: [Trait.Split],
    art: { kind: 'bare', skin: '#ffb8d9', nails: '#8a3cff', chubby: true, leg: 'tights', legColor: '#ff8fc4' },
  },
  {
    id: 'sasha',
    name: 'Stiletto Sasha',
    desc: 'Sharp heels, sharper toes. Pierces cheese shields and mousetraps; skewers two slices.',
    hp: 22, speed: 1.3, armor: 0, stompDmg: 2, coins: 5, score: 180, scale: 0.95, minWave: 4, weight: 4,
    traits: [Trait.Pierce],
    art: { kind: 'heel', skin: SKIN.light, primary: '#d0103a', secondary: '#ffd9e2', leg: 'tights', legColor: '#3a2a2a' },
  },
  {
    id: 'bunny',
    name: 'Bunny Slipper',
    desc: 'Fluffy, adorable, and absolutely here to ruin dinner.',
    hp: 38, speed: 0.8, armor: 1, stompDmg: 1, coins: 4, score: 150, scale: 1.05, minWave: 2, weight: 5,
    traits: [Trait.Floaty],
    art: { kind: 'slipper', skin: SKIN.pale, primary: '#fff3f7', secondary: '#ffa3c4', leg: 'suit', legColor: '#6a7fd0' },
  },
  {
    id: 'rita',
    name: 'Roller Rita',
    desc: 'Rolls in from the 80s. Weaves left and right at speed.',
    hp: 24, speed: 1.35, armor: 1, stompDmg: 1, coins: 5, score: 180, scale: 1, minWave: 5, weight: 4,
    traits: [Trait.Zigzag],
    art: { kind: 'roller', skin: SKIN.tan, primary: '#ffffff', secondary: '#ff4fa3', leg: 'tights', legColor: '#36d6c3' },
  },
  {
    id: 'gus',
    name: 'Gladiator Gus',
    desc: 'Strapped in for battle. Parries the first smack of every dive.',
    hp: 40, speed: 0.95, armor: 3, stompDmg: 1, coins: 5, score: 180, scale: 1.05, minWave: 6, weight: 4,
    traits: [Trait.Parry],
    art: { kind: 'sandal', skin: SKIN.brown, primary: '#7a4a22', secondary: '#d9a441', leg: 'skin' },
  },
  {
    id: 'clyde',
    name: 'Clog Clyde',
    desc: 'Rubber clog, ventilated for comfort. Bounces off smacks.',
    hp: 30, speed: 1.05, armor: 0, stompDmg: 1, coins: 4, score: 150, scale: 1.02, minWave: 3, weight: 5,
    traits: [Trait.Flutter],
    art: { kind: 'clog', skin: SKIN.light, primary: '#7bd14a', secondary: '#ffd23f', leg: 'jeans', legColor: '#8a7a5a' },
  },
  {
    id: 'wendy',
    name: 'Wellie Wendy',
    desc: 'Fresh from a puddle. Heavy rubber boot, hard to knock back.',
    hp: 44, speed: 0.85, armor: 2, stompDmg: 1, coins: 5, score: 170, scale: 1.05, minWave: 4, weight: 4,
    traits: [Trait.Heavy],
    art: { kind: 'wellie', skin: SKIN.pale, primary: '#ffd000', secondary: '#1b1b1b', leg: 'boot', legColor: '#3d5a8a' },
  },
  {
    id: 'moe',
    name: 'Moon Boot Mo',
    desc: 'Low gravity. Smacks send it sky-high, but it comes down hard.',
    hp: 46, speed: 0.75, armor: 1, stompDmg: 2, coins: 6, score: 200, scale: 1.1, minWave: 21, weight: 3,
    traits: [Trait.Floaty, Trait.ImmuneSlow],
    home: 'space',
    art: { kind: 'moonboot', skin: SKIN.pale, primary: '#f2f5fa', secondary: '#ff5a36', leg: 'puffy', legColor: '#f2f5fa', legAccent: '#ff5a36' },
  },
  {
    id: 'stompalot',
    name: 'Sir Stompalot',
    desc: 'Clad in full plate. Barely notices weak smacks.',
    hp: 60, speed: 0.7, armor: 8, stompDmg: 2, coins: 8, score: 260, scale: 1.08, minWave: 10, weight: 3,
    traits: [Trait.Heavy],
    art: { kind: 'knight', skin: SKIN.light, primary: '#b9c2cc', secondary: '#c8a24a', leg: 'armor', legColor: '#b9c2cc' },
  },
  {
    id: 'jingle',
    name: 'Jingle Toes',
    desc: 'Curly-toed and festive. Its jingle cheers nearby feet into moving faster.',
    hp: 20, speed: 1.45, armor: 0, stompDmg: 1, coins: 5, score: 170, scale: 0.95, minWave: 21, weight: 4,
    traits: [Trait.Cheer],
    home: 'lodge',
    art: { kind: 'elf', skin: SKIN.pale, primary: '#1f9a4a', secondary: '#d81f2a', leg: 'tights', legColor: '#d81f2a', legAccent: '#ffffff' },
  },
  {
    id: 'pete',
    name: 'Peg-Leg Pete',
    desc: 'Arr! A wooden peg makes a tiny target but a mighty jab.',
    hp: 30, speed: 1.1, armor: 2, stompDmg: 2, coins: 6, score: 200, scale: 1, minWave: 41, weight: 3,
    traits: [Trait.Tiny],
    howTo: 'Aim right at the peg: it\'s a tiny target, and it shrugs off weak hits with its armour',
    tell: 'The peg taps twice on the table edge before it jabs',
    home: 'pier',
    art: { kind: 'peg', skin: SKIN.tan, primary: '#8a5a32', secondary: '#c9a25a', leg: 'suit', legColor: '#3a2a4a' },
  },
  {
    id: 'dino',
    name: 'Dino Stomper',
    desc: 'Scaly, clawed and 65 million years hungry. Stomps twice before lifting off.',
    hp: 64, speed: 0.8, armor: 2, stompDmg: 1, coins: 8, score: 240, scale: 1.12, minWave: 16, weight: 3,
    traits: [Trait.Double],
    home: 'diner',
    art: { kind: 'dino', skin: '#5fae4a', primary: '#5fae4a', secondary: '#f2d36b', leg: 'scales', legColor: '#5fae4a' },
  },
  {
    id: 'xeno',
    name: 'Xeno Toes',
    desc: 'Three toes, zero manners. Teleports between pizzas.',
    hp: 32, speed: 1.05, armor: 0, stompDmg: 1, coins: 7, score: 230, scale: 1, minWave: 26, weight: 3,
    traits: [Trait.Teleport],
    home: 'space',
    art: { kind: 'alien', skin: '#9b6bff', primary: '#9b6bff', secondary: '#7dffb0', leg: 'skin' },
  },
  {
    id: 'mummy',
    undead: true,
    name: 'Mummy Toes',
    desc: 'Wrapped for eternity. Unwraps itself and comes back once.',
    hp: 34, speed: 0.85, armor: 1, stompDmg: 1, coins: 7, score: 230, scale: 1.02, minWave: 56, weight: 3,
    traits: [Trait.Revive],
    home: 'cellar',
    art: { kind: 'mummy', skin: '#e9dcb8', primary: '#e9dcb8', secondary: '#8a7d5c', leg: 'bandage' },
  },
  {
    id: 'bill',
    name: 'Broken Bill',
    desc: 'Covered in signatures. The plaster cast is basically armour.',
    hp: 50, speed: 0.7, armor: 4, stompDmg: 1, coins: 6, score: 200, scale: 1.05, minWave: 7, weight: 3,
    traits: [Trait.Heavy],
    art: { kind: 'cast', skin: SKIN.light, primary: '#f5f2ea', secondary: '#3a6ad0', leg: 'cast', legColor: '#f5f2ea' },
  },
  {
    id: 'dad',
    name: 'Socks & Sandals Dad',
    desc: 'A crime against fashion. So comfortable it slowly heals between smacks.',
    hp: 42, speed: 0.85, armor: 2, stompDmg: 1, coins: 5, score: 180, scale: 1.05, minWave: 5, weight: 4,
    traits: [Trait.Regen],
    art: { kind: 'dadsandal', skin: SKIN.light, primary: '#5a3a22', secondary: '#f4f1ea', leg: 'sock', legColor: '#f4f1ea', legAccent: '#8aa0c8' },
  },
  {
    id: 'tappy',
    name: 'Tappy Tom',
    desc: 'Shuffle-ball-change! Tap-dances down in sudden bursts.',
    hp: 28, speed: 1.05, armor: 1, stompDmg: 1, coins: 5, score: 190, scale: 1, minWave: 8, weight: 3,
    traits: [Trait.Burst],
    art: { kind: 'tap', skin: SKIN.light, primary: '#141414', secondary: '#d9dde3', leg: 'suit', legColor: '#1a1a24' },
  },
  {
    id: 'disco',
    name: 'Disco Dee',
    desc: 'Platform soles and glitter. Struts in with a sidestep.',
    hp: 30, speed: 1.1, armor: 1, stompDmg: 2, coins: 6, score: 210, scale: 1, minWave: 46, weight: 3,
    traits: [Trait.Dodge],
    home: 'rink',
    art: { kind: 'platform', skin: SKIN.dark, primary: '#c13cff', secondary: '#ffe14d', leg: 'jeans', legColor: '#f2f2f2' },
  },
  {
    id: 'striker',
    name: 'Striker Sid',
    desc: 'Studded boots and a killer instinct. Lightning fast; switches pizzas mid-dive.',
    hp: 26, speed: 1.55, armor: 1, stompDmg: 1, coins: 6, score: 200, scale: 1, minWave: 6, weight: 3,
    traits: [Trait.Switch],
    art: { kind: 'cleat', skin: SKIN.brown, primary: '#1b1b1b', secondary: '#39ff88', leg: 'sock', legColor: '#f2f2f2', legAccent: '#1b1b1b' },
  },
  {
    id: 'quack',
    name: 'Quackfoot',
    desc: 'Webbed and waddling. Flaps back up after every smack.',
    hp: 26, speed: 1.1, armor: 0, stompDmg: 1, coins: 4, score: 160, scale: 0.95, minWave: 3, weight: 4,
    traits: [Trait.Flutter],
    art: { kind: 'webbed', skin: '#ff9f1c', primary: '#ff9f1c', secondary: '#c96a00', leg: 'scales', legColor: '#ffb84d' },
  },
  {
    id: 'wally',
    name: 'Werewolf Wally',
    desc: 'Only comes out at dinner time. Shaggy, clawed and quick.',
    hp: 40, speed: 1.2, armor: 1, stompDmg: 1, coins: 6, score: 210, scale: 1.05, minWave: 51, weight: 3,
    traits: [Trait.Zigzag],
    home: 'cellar',
    art: { kind: 'bigfoot', skin: '#4a4a52', primary: '#7a7a86', secondary: '#2b2b30', leg: 'fur', hair: true },
  },
  {
    id: 'tony',
    name: 'Tattoo Tony',
    desc: 'Inked from ankle to toe. "MOM" is on the big one. Gets angry and faster when hurt.',
    hp: 30, speed: 1.05, armor: 1, stompDmg: 1, coins: 4, score: 150, scale: 1.02, minWave: 3, weight: 5,
    traits: [Trait.Enrage],
    art: { kind: 'bare', skin: SKIN.light, tattoo: true, toeRing: true, leg: 'jeans', legColor: '#1d1d22' },
  },
  {
    id: 'clara',
    name: 'Clumsy Clara',
    desc: 'Stubbed every toe on every table. Sometimes trips over nothing and stumbles back up.',
    hp: 22, speed: 1.15, armor: 0, stompDmg: 1, coins: 3, score: 120, scale: 0.95, minWave: 2, weight: 6,
    traits: [Trait.Clumsy],
    art: { kind: 'bare', skin: SKIN.pale, bandaids: true, nails: '#5fd3ff', leg: 'tights', legColor: '#ffe14d' },
  },
  {
    id: 'arthur',
    name: 'Argyle Arthur',
    desc: 'A gentleman\'s sock. The thick wool soaks up the first 15 damage.',
    hp: 30, speed: 0.95, armor: 0, stompDmg: 1, coins: 4, score: 140, scale: 1, minWave: 3, weight: 5,
    traits: [Trait.Woolly],
    art: { kind: 'sock', skin: SKIN.light, argyle: true, primary: '#2f4a7a', secondary: '#e9c46a', leg: 'sock', legColor: '#2f4a7a' },
  },
  {
    id: 'sue',
    name: 'Sunburnt Sue',
    desc: 'Fell asleep on the beach. Do NOT touch. (Touch it: every smack is a critical hit.)',
    hp: 20, speed: 1.2, armor: 0, stompDmg: 1, coins: 4, score: 140, scale: 0.98, minWave: 4, weight: 4,
    traits: [Trait.Tender],
    art: { kind: 'flipflop', skin: '#f0846a', sunburn: true, primary: '#ff3d7f', secondary: '#ffffff', leg: 'skin' },
  },
  {
    id: 'fred',
    name: 'Frosty Fred',
    desc: 'Walked here through a blizzard. Icy toes shrug off slows.',
    hp: 34, speed: 1, armor: 1, stompDmg: 1, coins: 5, score: 180, scale: 1, minWave: 51, weight: 3,
    traits: [Trait.ImmuneSlow],
    home: 'slopes',
    art: { kind: 'bare', skin: '#b9dcff', frost: true, nails: '#e8f6ff', leg: 'puffy', legColor: '#3a6ad0', legAccent: '#ffffff' },
  },
  {
    id: 'golden',
    name: 'Golden Foot',
    desc: 'A rare treasure. Smack it before it escapes for a pile of tips.',
    hp: 40, speed: 0.6, armor: 0, stompDmg: 0, coins: 40, score: 600, scale: 0.95, minWave: 3, weight: 0,
    traits: [Trait.Flee],
    art: { kind: 'bare', skin: '#f7c948', gold: true, leg: 'skin' },
  },
  // ——— Bosses ———
  {
    id: 'bigfoot',
    name: 'BIGFOOT',
    desc: 'Boss. Legendary. Hairy. Every stomp rattles the whole table and summons Baby Toes. Brings his furry, feathery friends from the woods.',
    hp: 700, speed: 0.55, armor: 2, stompDmg: 2, coins: 60, score: 5000, scale: 2.2, minWave: 5, weight: 0,
    traits: [Trait.ImmuneSlow],
    boss: true,
    art: { kind: 'bigfoot', skin: '#5b3a24', primary: '#7a5233', secondary: '#2b1a10', leg: 'fur', hair: true },
  },
  {
    id: 'ironheel',
    name: 'THE IRON HEEL',
    desc: 'Boss. A foundry-forged mega boot that fires rocket stomps. Brings a crew of steel toes, robots and rooftop runners.',
    hp: 1300, speed: 0.6, armor: 6, stompDmg: 2, coins: 90, score: 8000, scale: 2.2, minWave: 10, weight: 0,
    traits: [Trait.Burst, Trait.ImmuneBurn],
    boss: true,
    art: { kind: 'robot', skin: '#5f6670', primary: '#b33a3a', secondary: '#ffb02e', leg: 'robot' },
  },
  {
    id: 'clownking',
    name: 'KING HONK',
    desc: 'Boss. The clown shoe to end all clown shoes. Squashes the whole table. Brings his circus troupe.',
    howTo: 'Decoys pop in one hit: test each lane, then pile on the real one',
    tell: 'Leaps off screen, then three shoes drop back in a random order',
    hp: 1900, speed: 0.6, armor: 3, stompDmg: 2, coins: 120, score: 12000, scale: 2.2, minWave: 15, weight: 0,
    traits: [Trait.Wide, Trait.Zigzag],
    boss: true,
    art: { kind: 'clown', skin: SKIN.pale, primary: '#8a2be2', secondary: '#39ff88', leg: 'clown', legColor: '#ff3d7f', legAccent: '#39ff88' },
  },
  {
    id: 'trex',
    name: 'T-REX TOES',
    desc: 'Boss. A prehistoric mega-stomp. Shrugs off knockback entirely. Only his dinos and a pack of Raptor Claws come with him.',
    howTo: 'Whack each baby dino, and thin out his crew: he eats them to heal, less each time',
    // (2000, was 2600: at wave 20 his fight was the journey's first wall: 17 slices lost on Regular, 5 of 36 Hot
    // runs ended there, and 3 of a casual player's 8 Mild losses; at 2200 he still ended 8 of the 31 Hot runs that
    // reached him)
    hp: 2000, speed: 0.6, armor: 4, stompDmg: 2, coins: 150, score: 16000, scale: 2.2, minWave: 20, weight: 0,
    traits: [Trait.Heavy, Trait.ImmuneSlow],
    boss: true,
    art: { kind: 'dino', skin: '#4a7a3a', primary: '#4a7a3a', secondary: '#ffcc33', leg: 'scales', legColor: '#4a7a3a' },
  },
  {
    id: 'colossus',
    name: 'THE COLOSSUS',
    desc: 'Boss. A towering hollow iron boot, one smooth riveted iron shell, with a furnace burning in its toe. Brings his knights and gladiators.',
    howTo: 'When his toe slit opens, smack it shut before the heat beam sears a pizza (a stun while it glows snuffs it): while it\'s open, every smack hits him in full',
    tell: 'He rears back and the slit in his toe glows white-hot',
    // (armour 3, was 10: his shell's plates are his armour now, set by his fight: 4 down to 2, then 2, then none but the
    // blacksmiths' fresh plates, and nothing while his slit is open. At 10 he was the top wall at every heat)
    // (scale 1.65, was 2.2: at 2.2 he stood 650 px tall and hung with the top of his boot off the screen; he is still
    // hit, takes room and hovers at 2.2, hitScale, so the fight plays as it did)
    hp: 3200, speed: 0.55, armor: 3, stompDmg: 2, coins: 180, score: 20000, scale: 1.65, hitScale: 2.2, minWave: 25, weight: 0,
    traits: [Trait.Heavy, Trait.Burst],
    boss: true,
    art: { kind: 'knight', skin: SKIN.light, primary: '#6d7480', secondary: '#ffcf3a', leg: 'armor', legColor: '#6d7480' },
  },
  {
    id: 'phantomking',
    name: 'GHOST OF FEET PAST',
    desc: 'The final boss. Haunts the whole table, phasing in and out between stomps. Brings the spookiest feet in the cellar.',
    home: 'cellar',
    howTo: 'Hit it while solid; Peel Slam breaks possession',
    tell: 'It fades out for a moment before it vanishes',
    hp: 6800, speed: 0.65, armor: 3, stompDmg: 3, coins: 320, score: 40000, scale: 2.2, minWave: 60, weight: 0,
    traits: [Trait.Phase, Trait.Teleport],
    boss: true,
    // (a ghost: undead, so Hel's ×2 and Cellar Mushroom Medley's +10% go by the flag, not its name)
    undead: true,
    art: { kind: 'bare', skin: '#cfe9ff', ghost: true, nails: '#8fc7ff', leg: 'skin' },
  },
];

FEET.push(...CONTENT_FEET);

export const FOOT_BY_ID: Record<string, FootType> = Object.fromEntries(FEET.map((f) => [f.id, f]));
export const BOSS_ORDER = ['bigfoot', 'ironheel', 'clownking', 'trex', 'colossus', 'phantomking'];

/** Short labels for the Pizzapedia and callouts: each trait's chip, from its effect (src/data/footTraits.ts). */
export const TRAIT_INFO = Object.fromEntries((Object.keys(TRAIT_DEFS) as TraitId[]).map((t) => [t, traitWords(TRAITS[t])])) as Record<FootTrait, string>;

export const OUCH = [
  'OUCH!', 'YOWCH!', 'EEK!', 'OOF!', 'MY TOE!', 'NOT THE TOES!', 'HEY!', 'RUDE!', 'AIEEE!', 'OWIE!', 'BONK!', 'YIKES!',
];

export function howToFor(f: FootType): string | undefined {
  return f.howTo ?? f.traits.map((t) => traitWords(TRAITS[t], 'how')).find(Boolean);
}

export function tellFor(f: FootType): string | undefined {
  return f.tell ?? f.traits.map((t) => traitWords(TRAITS[t], 'tell')).find(Boolean);
}

/** Can feet of this type ever be zombified (by the Zombie Loafer's bite or the zombie peels)? Only ordinary, living
 * feet: never a boss or mini-boss, a boss's fight piece (`summoned`) or the undead. Each such type has a zombified
 * peel (src/game/peels.ts). A foot a boss spawned mid-fight is ruled out at run time as well (canZombify). */
export function zombifiableType(f: FootType): boolean {
  return !f.boss && !f.mini && !f.undead && !f.summoned;
}
