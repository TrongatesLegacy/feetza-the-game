// The themed feet's last batch: the swarms and the bosses' crew extras, each at home in its own act. Raptor Claws run
// with the T-Rex in the Diner (Act 2), Seagull Feet squabble off the Pier (Act 5), Penguin Paddlers waddle down the
// Slopes (Act 6), and in Act 9 Medusa's Petrified Feet stand in the Labyrinth and Hades's Shade Slippers drift through
// Tartarus. Their traits do the work: raptors swarm and rush, gulls swarm and flutter, penguins swarm and trip
// (clumsy), the petrified are heavy and polished (glossy), the shades phase in and out. The petrified (stone now) and the shades
// (the dead) are undead: never zombified.
// Art: src/content/style/acts-i-1.ts (raptor, gull, penguin) and acts-i-2.ts (petrified, shade); life in play:
// src/content/styleLive/extras.ts; voices and trait moments: src/core/acts/extras.ts (looks: src/game/view/acts/extras.ts).
// Crews: src/data/stages.ts (BOSS_CREW).

import type { FootType } from '../../data/feet';
import { Trait } from '../../effects/trait';

export const feet: FootType[] = [
  // ——— Act 2 · the Diner (the T-Rex's pack) ———
  {
    id: 'raptor',
    name: 'Raptor Claws',
    desc: 'Lean, striped, three-toed feet with a killing claw held high off the ground. They hunt in packs of three, and barely stop before they dive.',
    hp: 16, speed: 1.45, armor: 0, stompDmg: 1, coins: 3, score: 150, scale: 0.66, minWave: 17, weight: 4,
    traits: [Trait.Swarm, Trait.Rush],
    home: 'diner',
    howTo: 'A pack of three that barely hovers: smack the lowest one first, one smack each',
    tell: 'A clatter of claws and a shriek as the pack runs in',
    quips: ['KRAAK!', 'SKREE-EE!', 'HUNT! HUNT!'],
    art: { kind: 'dino', skin: '#c08a4a', nails: '#2a2420', primary: '#4a3220', secondary: '#e8c890', leg: 'scales', legColor: '#a8743a' },
  },
  // ——— Act 5 · the Pier ———
  {
    id: 'gull',
    name: 'Seagull Feet',
    desc: 'Pink webbed feet off a squabbling flock of seagulls, a stolen chip clamped in its toes. Three at a time, and smacks barely shift them: they flap straight back.',
    hp: 18, speed: 1.35, armor: 0, stompDmg: 1, coins: 6, score: 220, scale: 0.66, minWave: 41, weight: 5,
    traits: [Trait.Swarm, Trait.Flutter],
    home: 'pier',
    howTo: 'They flap straight back after a smack: keep hitting the same gull until it drops, then the next',
    tell: 'A screech and a flurry of white feathers as the flock wheels in',
    quips: ['SQUAWK!', 'GIMME CHIPS!', 'HA-HA-HA-HAAA!'],
    art: { kind: 'r_pigeon', skin: '#e8907a', nails: '#3a2a28', primary: '#f2f0ea', secondary: '#a8b0bc', leg: 'scales', legColor: '#e08a76' },
  },
  // ——— Act 6 · the Slopes ———
  {
    id: 'penguin',
    name: 'Penguin Paddlers',
    desc: 'Stubby black webbed feet under a waddling flock of three in knitted scarves. Not graceful: they trip on the way down and paddle back up.',
    hp: 24, speed: 1.0, armor: 0, stompDmg: 1, coins: 7, score: 240, scale: 0.68, minWave: 51, weight: 4,
    traits: [Trait.Swarm, Trait.Clumsy],
    home: 'slopes',
    howTo: 'They trip on the way down and flail back up: smack them while they’re off balance',
    tell: 'WHOOPS! and a flail of flippers as one trips and bobs back up',
    quips: ['WADDLE WADDLE!', 'WHOOPS!', 'BRRR!'],
    art: { kind: 'bare', skin: '#55525e', nails: '#1c1c22', primary: '#1c1c24', secondary: '#d8343f', leg: 'fur', legColor: '#24242c', legAccent: '#f4f2ec' },
  },
  // ——— Act 9 · the Labyrinth (Medusa's stone) ———
  {
    id: 'petrified',
    // (a statue now, not quite alive: never zombified, as the Gargoyle's stone imps)
    undead: true,
    name: 'Petrified Feet',
    desc: 'A hero who looked Medusa in the eye, now polished marble from the sandal straps down. Slow and hard to shift, and so smooth your first smack slips right off.',
    hp: 88, speed: 0.55, armor: 3, stompDmg: 1, coins: 20, score: 620, scale: 1.18, minWave: 82, weight: 3,
    traits: [Trait.Heavy, Trait.Glossy],
    home: 'labyrinth',
    howTo: 'Your first smack slips off the polish: hit it twice, and start early, because knockback barely moves it',
    tell: 'Its polish gleams; the first smack skids off with a clack of stone',
    quips: ['...', 'CRK.', 'I SHOULD NOT HAVE LOOKED.'],
    art: { kind: 'bare', skin: '#e8e4dc', nails: '#d8d2c8', primary: '#e8e4dc', secondary: '#7a8a6a', leg: 'skin', legColor: '#dedad2' },
  },
  // ——— Act 9 · Tartarus (Hades's dead) ———
  {
    id: 'shade',
    undead: true,
    name: 'Shade Slippers',
    desc: 'The slippers of the restless dead, drifting up out of Tartarus in a trail of grey smoke, a ferryman’s coin still on the toe. Half the time they’re barely there.',
    hp: 46, speed: 1.0, armor: 0, stompDmg: 1, coins: 18, score: 560, scale: 1.0, minWave: 86, weight: 4,
    traits: [Trait.Phase],
    home: 'tartarus',
    howTo: 'Smacks pass straight through while it fades: wait for it to turn solid, then hit it',
    tell: 'Its smoke thins and it flickers before it fades out',
    quips: ['REMEMBER ME...', 'SO COLD...', 'THE FERRY WAITS.'],
    art: { kind: 'slipper', skin: '#9aa8b8', primary: '#5a6478', secondary: '#c9a24a', leg: 'tights', legColor: '#3a4252', ghost: true },
  },
];
