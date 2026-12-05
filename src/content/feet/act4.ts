// Act 4 · Kitchen and Old Town (waves 31–40): the act's own new feet, who take over the jobs the everyday cast did
// there (Act 4 is its own feet only: EVERYDAY_WEIGHT in src/game/Run.ts). The act's older feet (Thief Theo, Fruit Fly
// Fiona, Dough Toes, Pigeon Toes, Chimney Charlie, Rainy Ray) are in roster.ts.
// Art: src/content/style/acts-g-1.ts (Kitchen) and acts-g-2.ts (Old Town); life in play: src/content/styleLive/act4.ts;
// voices and trait moments: src/core/acts/act4.ts (looks: src/game/view/acts/act4.ts).

import type { FootType } from '../../data/feet';
import { Trait } from '../../effects/trait';

export const feet: FootType[] = [
  // ——— Kitchen ———
  {
    id: 'meatmallet',
    name: 'Meat Mallet Boots',
    desc: "A butcher's steel-capped work boot whose toe is a meat tenderiser's studded head. Smacks barely shift it, but every one cracks a little more of its armour off.",
    hp: 62, speed: 0.7, armor: 4, stompDmg: 1, coins: 15, score: 460, scale: 1.12, minWave: 31, weight: 3,
    traits: [Trait.Heavy, Trait.Crack],
    home: 'kitchen',
    howTo: 'Knockback barely moves it, so keep smacking: each smack strips an armour plate, and once it is TENDERISED every hit lands in full',
    tell: 'Its steel cap cracks a little more with every smack, and rings TENDERISED! when the last of its armour goes',
    quips: ['TENDERISE!', 'PRIME CUTS ONLY!', 'WHACK WHACK WHACK!'],
    art: { kind: 'boot', skin: '#e0b090', primary: '#6a2a22', secondary: '#aab0b8', leg: 'jeans', legColor: '#3a3e4a', legAccent: '#2a5a9a' },
  },
  {
    id: 'ovenmitt',
    name: 'Oven Mitt Mitch',
    desc: 'Wears an oven mitt fresh off the hot pan, scorched and smoking. Burns do nothing to it, and a moment after its stomp the pizza singes for another slice.',
    hp: 48, speed: 0.92, armor: 2, stompDmg: 1, coins: 13, score: 410, scale: 1.02, minWave: 32, weight: 4,
    traits: [Trait.ImmuneBurn, Trait.Scorch],
    home: 'kitchen',
    howTo: 'Burns fizzle on it: smack it and slow it instead, and stop it before it stomps, or the pizza singes for a second slice',
    tell: 'Smoke curls off its scorched mitt, and its char glows red as it drops',
    quips: ['HOT HOT HOT!', 'MIND THE PAN!', 'FRESH OUT THE OVEN!'],
    art: { kind: 'slipper', skin: '#e8b898', primary: '#c8302a', secondary: '#f4efe4', leg: 'jeans', legColor: '#eeeae2' },
  },
  {
    id: 'cheeseclog',
    name: 'Stinky Cheese Clogs',
    desc: 'A clog carved out of a wheel of very ripe cheese, sticky orange rind and all. It reeks: hover it over a pizza and the stink spoils a slice.',
    hp: 38, speed: 0.9, armor: 1, stompDmg: 1, coins: 12, score: 390, scale: 1.02, minWave: 31, weight: 3,
    traits: [Trait.Stink],
    home: 'kitchen',
    howTo: 'Smack it the moment it starts hovering: the stink cloud builds over the pizza below and costs a slice each time it fills',
    tell: 'Green fumes and a fly or two gather under it as the stink builds',
    quips: ['PEE-YEW!', 'AGED TO PERFECTION!', 'SAY CHEESE!'],
    art: { kind: 'slipper', skin: '#e8b898', primary: '#f2c84a', secondary: '#d8742a', leg: 'jeans', legColor: '#6a7a3a' },
  },
  // ——— Old Town ———
  {
    id: 'courier',
    name: 'Cobble Courier',
    desc: "The old town's fastest delivery runner, a parcel strapped to his shoe. He weaves down the lanes and barely stops before he stomps.",
    hp: 30, speed: 1.35, armor: 0, stompDmg: 1, coins: 11, score: 350, scale: 0.95, minWave: 31, weight: 4,
    traits: [Trait.Rush, Trait.Zigzag],
    home: 'oldtown',
    howTo: 'Aim at the middle of his weave and smack as soon as he starts down: he barely hovers',
    tell: 'His bell rings as he comes, and he sways side to side down the lane',
    quips: ['COMING THROUGH!', 'SIGN HERE!', 'PARCEL FOR PIZZA!'],
    art: { kind: 'sneaker', skin: '#d89a6c', primary: '#b8322a', secondary: '#f2e6c8', leg: 'jeans', legColor: '#2a3a5a' },
  },
  {
    id: 'lamplighter',
    name: 'Lamplighter Lou',
    desc: 'Lights the old town lamps at dusk, his lantern swinging at his boot. Every foot near his light takes heart and moves faster.',
    hp: 52, speed: 0.92, armor: 1, stompDmg: 1, coins: 13, score: 430, scale: 1.02, minWave: 36, weight: 4,
    traits: [Trait.Cheer],
    home: 'oldtown',
    howTo: 'Take him out first: while his lantern is lit, every foot near him moves faster',
    tell: 'His lantern flares and warm light spills round the feet near him when he lights a lamp',
    quips: ['LET THERE BE LIGHT!', 'EVENING, ALL!', 'LAMPS ARE LIT!'],
    art: { kind: 'boot', skin: '#e0b090', primary: '#1e1c22', secondary: '#c89a3a', leg: 'suit', legColor: '#2a2a30' },
  },
];
