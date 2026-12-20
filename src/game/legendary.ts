// The Legendary groundwork: what every Legendary shares, whatever its act.
//
// - Gates, by route (a Legendary keeps its one route, so it always feels earned): a Pizzeria Legendary is sold once its act's boss (the boss of the act's last stage) has been
//   beaten on Hot or hotter, and shows locked with the reason until then; a Milestone Legendary is won by its feat
//   (MILESTONES in src/data/meta.ts); a Chef's Special Legendary is only dealt at the counter in its act's stages, from
//   the act's second stage on (Act 1: from the wave 5 shop), at the Legendary odds (2 of the 100) and its Legendary tip price; a Rare Find Legendary can turn up on
//   the new-run screen once its act has been cleared on any heat.
// - Damage: every Legendary's damage goes through legendDmg(), set on Mild and scaled up with the heat in step with
//   the feet's health (×1 Mild … ×3.1 Inferno), so it hits as hard at every heat.
// - Its colours: each Legendary's look (LEGEND_LOOK), shared by its aura, its moments and its cards.
//
// Adding a Legendary (model: Act 10's, src/content/pizzas/legendaries/act10.ts, src/core/legends10.ts,
// src/game/legendView10.ts). npm run check fails if a part marked * is missing (src/devContentAudit.ts and the effects
// audit):
// - the pizza, as src/data/pizzaDefs.ts says, in its act's file with `act`* and its route (no limit at the table);
//   its numbers once in its act's table (ACTn, src/data/perkVocab.ts), read by its effects, its rules and its tile;
// - its rules in the core (src/core/legendsN.ts: plain state, the game clock, rng.play), its looks and sounds in a
//   view file of its own (src/game/legendViewN.ts), its one-offs as Custom ids the kit (src/game/pizzaLegends.ts) runs;
// - LEGEND_LOOK* (below); an aura* and a signature* (AURAS, SIGNATURES: src/game/legendAuras*.ts): the aura its own,
//   layered and always moving, round and under the pie (only the crust's edge between the pie and its face), dimmed
//   while stale or frozen; stomped, it flares, pulses over the table and plays its own sound (lighter in a boss fight);
//   its perk firing is a moment at screen level with its own sound and quip;
// - its STATS tile* (src/game/buildStats.ts: the Mild number and what it comes to on this heat);
// - its show-piece peel* (LEGEND_PEEL, src/content/art/legend-peels-*.ts: its aura on the peel and a smack in its
//   style) and its peel's ability (src/game/abilities.ts); a milestone one its MILESTONES entry* and its feat in
//   milestoneProgress (src/game/Run.ts);
// - borrowing: Arcobaleno never borrows a Legendary; a once-a-run perk goes in BORROW_SKIP (src/core/pizzaBorrow.ts:
//   Echo Slice skips it too).
// - Its props in a wave (ghosts, walls, a tray in flight) aren't saved with a run; counts it keeps go on the pizza.
// The gates, the counter's and the reveal's moments, the card borders and the odds come with `rarity` and `act`.

import type { HeatId } from '../data/difficulty';
import { heatStats } from '../data/heatEffects';
import { FOOT_BY_ID } from '../data/feet';
import type { PizzaType } from '../data/pizzaDefs';
import { STAGES, STAGES_PER_ACT, WAVES_PER_ACT, WAVES_PER_STAGE, actOf, waveInJourney } from '../data/stages';
import { save } from '../systems/save';
import { Rarity } from '../data/rarity';
import { Route } from '../data/pizzaNames';

/** A Legendary's damage multiplier on this heat (×1 on Mild): its damage is set on Mild and scales with the feet's
 *  health (Mild 0.7 … Inferno 2.2), so a ×5 hits as hard at every heat (×1, ≈1.43, ≈1.86, ≈2.43, ≈3.14). */
export function legendHeat(heat: HeatId): number {
  return heatStats(heat).heatHp / heatStats('mild').heatHp;
}

/** `mult` smacks of damage from a Legendary, scaled by heat: legendDmg(5, damage, heat) is its ×5. */
export function legendDmg(mult: number, smack: number, heat: HeatId): number {
  return mult * smack * legendHeat(heat);
}

/** The boss whose fall completes an act: the boss of its last stage (Act 1: Iron Heel). */
export function actBoss(act: number): string {
  return STAGES[Math.min(STAGES.length, act * STAGES_PER_ACT) - 1]?.boss ?? STAGES[STAGES.length - 1].boss;
}

export function actBossName(act: number): string {
  const n = FOOT_BY_ID[actBoss(act)]?.name;
  if (!n) return 'the act’s boss';
  // (bosses' names are written in capitals: shown in a sentence, in title case, a leading "the" kept small)
  const t = n === n.toUpperCase() ? n.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_m, a: string, b: string) => a + b.toUpperCase()) : n;
  // (and the small words inside it: "Queen of the Rink")
  return t.replace(/ (Of|The|And|In)(?= )/g, (m) => m.toLowerCase()).replace(/^The /, 'the ');
}

/** A Legendary's gate right now: open, and when it's shut, why (shown on its locked card). */
export function legendGate(p: PizzaType): { open: boolean; why: string } {
  if (p.rarity !== Rarity.Legendary || !p.act) return { open: true, why: '' };
  const act = p.act;
  switch (p.route) {
    case Route.Pizzeria: {
      const open = (save.bossesBeatenHot ?? []).includes(actBoss(act));
      return { open, why: `Beat ${actBossName(act)} (Act ${act}’s boss) on Hot or hotter` };
    }
    case Route.Rare: {
      const open = save.actsCleared.includes(act);
      return { open, why: `Clear Act ${act} on any heat` };
    }
    case Route.Special:
      return { open: true, why: `Chef’s Special, rarely, in Act ${act}’s shops from wave ${(act - 1) * WAVES_PER_ACT + WAVES_PER_STAGE}` };
    default:
      return { open: true, why: '' };
  }
}

/** A Legendary topping's gate (the Saffron Crown: `act` on the topping): sold once its act's boss is beaten on Hot or
 *  hotter, as a Pizzeria Legendary's; the Toppings tab shows the reason while it's shut. */
export function legendToppingGate(u: { act?: number }): { open: boolean; why: string } {
  if (!u.act) return { open: true, why: '' };
  return { open: (save.bossesBeatenHot ?? []).includes(actBoss(u.act)), why: `Beat ${actBossName(u.act)} (Act ${u.act}’s boss) on Hot or hotter` };
}

/** Can the counter deal this Legendary Chef's Special in the shop after `wave`? Only in its act's stages (the shop's
 *  stages are the next wave's), from the act's second stage on: Act 1's in the shops after waves 5–9 (the wave 5 boss
 *  shop on), Act 2's after waves 15–19, and so on, on every endless loop too. */
export function legendSpecialOpen(p: PizzaType, wave: number): boolean {
  const next = wave + 1;
  return p.rarity === Rarity.Legendary && p.act === actOf(next) && (waveInJourney(next) - 1) % WAVES_PER_ACT >= WAVES_PER_STAGE;
}

/** Hot or hotter (the Legendaries' feats and the Pizzeria gate). */
export const legendHeatOk = (heat: HeatId): boolean => heat === 'hot' || heat === 'extrahot' || heat === 'inferno';

/** Each Legendary's colours: its aura's (col, col2), its confetti and its sting's light. */
export interface LegendLook {
  col: number;
  col2: number;
  /** CSS colours: the reveal's light and the card's glow. */
  css: string;
  css2: string;
  confetti: string[];
  /** Its title on the reveal, under its name. */
  line: string;
}

export const LEGEND_LOOK: Record<string, LegendLook> = {
  nonnasmasterpiece: { col: 0xff8a3a, col2: 0xfff0d8, css: '#ff9a4a', css2: '#ffe6c0', confetti: ['#d8321e', '#3f9a3a', '#fff6e2', '#ffb070', '#ffd23f'], line: 'From Trattoria Nonna, Act 1' },
  silverservice: { col: 0xcfe0f4, col2: 0xffffff, css: '#d8e6f6', css2: '#ffffff', confetti: ['#e8f0fa', '#9fb4cc', '#ffffff', '#ffd23f', '#1c2430'], line: 'The Head Waiter’s, Act 1' },
  firstbake: { col: 0xffc23a, col2: 0xfff0b0, css: '#ffc23a', css2: '#fff2c0', confetti: ['#ffc23a', '#fff2c0', '#e0a050', '#d8321e', '#ffffff'], line: 'Opening Night’s first pie, Act 1' },
  // Act 2 (batch 2): King Honk's circus, Sandcastle Sam's fortress, the Beach's tide
  bigtoppie: { col: 0xff4a5a, col2: 0xfff2b0, css: '#ff5a68', css2: '#fff2b0', confetti: ['#e2322a', '#ffd23f', '#2a7ae0', '#ffffff', '#3fc060', '#ff6ab0'], line: 'King Honk’s circus, Act 2' },
  sandcastlecitadel: { col: 0xf2c070, col2: 0xfff4d8, css: '#f2c070', css2: '#fff2d0', confetti: ['#e4b468', '#fff0c8', '#e2322a', '#2a7ae0', '#ffffff'], line: 'Sandcastle Sam’s fortress, Act 2' },
  tidaltiki: { col: 0x3ad0d8, col2: 0xe8fff8, css: '#4ad8e0', css2: '#e8fffa', confetti: ['#1a9ab8', '#5ad8d8', '#ffffff', '#e8306a', '#ffc83a', '#3fa040'], line: 'The Beach’s tide, Act 2' },
  // Act 3 (batch 3): the Cosmic Croc's crouton moon, the Alpine Lodge's roaring hearth, Space's black hole
  cosmiccrouton: { col: 0x8a7cff, col2: 0xffe2a0, css: '#9a8cff', css2: '#ffe2a0', confetti: ['#2b3d8f', '#7df9ff', '#ffd27a', '#b07cff', '#ffffff'], line: 'The Cosmic Croc’s moon, Act 3' },
  roarroast: { col: 0xff6a1a, col2: 0xffe0a0, css: '#ff7a2a', css2: '#ffe2b0', confetti: ['#ff6a1a', '#ffc23a', '#8a2a12', '#fff0d0', '#3a6a2a'], line: 'The Alpine Lodge’s hearth, Act 3' },
  blackolivehole: { col: 0xffa64a, col2: 0xd8c8ff, css: '#ffb060', css2: '#e0d4ff', confetti: ['#140a24', '#ffb060', '#fff2d8', '#7a5cff', '#ff6a3a'], line: 'From the depths of Space, Act 3' },
  // Act 4 (batch 4): the Pigeon King's pigeon over Old Town's lamplit piazza, the Dough Boy's dough rising again, the
  // Gargoyle's cathedral in stone and stained glass
  pigeoncatch: { col: 0xffb85a, col2: 0xc8ccf0, css: '#ffbe6a', css2: '#dfe2ff', confetti: ['#8e93ab', '#5fc89a', '#9462d2', '#ffc83a', '#ffffff'], line: 'The Pigeon King’s own pigeon, Act 4' },
  secondrise: { col: 0xffd08a, col2: 0xfff6e0, css: '#ffd08a', css2: '#fff6e0', confetti: ['#f6e2b8', '#e8bf7a', '#ffffff', '#3f9a2e', '#c22f1c'], line: 'The Dough Boy’s kitchen, Act 4' },
  cathedralcrust: { col: 0xb48aff, col2: 0xffe6a0, css: '#c0a0ff', css2: '#ffe6a0', confetti: ['#e0344c', '#3a6ae0', '#f6c23a', '#34b06a', '#bdb3a0'], line: 'The Gargoyle’s cathedral, Act 4' },
  // Act 5 (batch 5): the Queen of the Rink's neon glide, Milkshake Max's brain freeze, the Kraken's hoard under the Pier
  queensglide: { col: 0xff4fb0, col2: 0x7ff6ff, css: '#ff5ab8', css2: '#a8f8ff', confetti: ['#ff3fa4', '#39f3ff', '#ffd23f', '#b43cff', '#ffffff'], line: 'The Queen of the Rink’s, Act 5' },
  brainfreeze: { col: 0xff9cc0, col2: 0xd8ecff, css: '#ff9cc0', css2: '#e0f0ff', confetti: ['#ff9cc0', '#ffffff', '#e5242f', '#bfe0ff', '#ffd6e4'], line: 'Milkshake Max’s brain freeze, Act 5' },
  krakenshoard: { col: 0xffc83a, col2: 0xb07ae8, css: '#ffc83a', css2: '#d0a8ff', confetti: ['#ffc83a', '#8a4fb8', '#ffffff', '#2ad08a', '#e0244c'], line: 'The Kraken’s hoard, under the Pier, Act 5' },
  // Act 6 (batch 6): Hammy Ha's charge on the Slopes, the Phantom King's haunted clock in the Cellar, the Yeti's igloo
  hammyha: { col: 0xff6fb4, col2: 0xffd23f, css: '#ff7ab8', css2: '#ffe27a', confetti: ['#ff6fb4', '#ffd23f', '#ffffff', '#e8457e', '#fff0c0'], line: 'Charged up on the Slopes, Act 6' },
  witchinghour: { col: 0x9ad8ff, col2: 0xffd27a, css: '#a8e0ff', css2: '#ffe0a0', confetti: ['#9ad8ff', '#ffd27a', '#e8f6ff', '#6a5ab8', '#ffffff'], line: 'The Ghost of Feet Past’s clock, in the Cellar, Act 6' },
  yetiigloo: { col: 0xbfe6ff, col2: 0xffffff, css: '#c8ecff', css2: '#ffffff', confetti: ['#ffffff', '#bfe6ff', '#8ab8dc', '#e6f2fb', '#5a8ab0'], line: 'The Yeti’s igloo, on the Slopes, Act 6' },
  // Act 7 (batch 7): Doomstomp's gauntlet, Captain Pizzeria's shield, Goth-Ham's midnight
  doomgauntlet: { col: 0x6dff7a, col2: 0x2ed65a, css: '#7dff8a', css2: '#c4ffc8', confetti: ['#6dff7a', '#2ed65a', '#c4d2d0', '#1e6a3a', '#e6ffe0'], line: 'Doomstomp’s gauntlet, Metropizza, Act 7' },
  starspangled: { col: 0xd8283a, col2: 0x6a8aff, css: '#ff5a6a', css2: '#a8bcff', confetti: ['#d8283a', '#f6f2ea', '#2a4ab8', '#ffd23f', '#ffffff'], line: 'Captain Pizzeria’s shield, the Doom Lab, Act 7' },
  // Act 8 (batch 8): the Bifröst's rainbow, Thor's lightning at Thrym's feast, Valhalla's golden mead
  bifrostrainbow: { col: 0x9ae0ff, col2: 0xff8ad8, css: '#a8e6ff', css2: '#ffb0e4', confetti: ['#ff4a4a', '#ff9a2a', '#ffe04a', '#4ad86a', '#4aa8ff', '#6a5aff', '#c46aff'], line: 'The Bifröst, Heimdall’s bridge, Act 8' },
  hammerfeast: { col: 0x6ac8ff, col2: 0xe8f6ff, css: '#7ad0ff', css2: '#e0f4ff', confetti: ['#6ac8ff', '#e8f6ff', '#2a5ab8', '#ffe27a', '#b8c8d8'], line: 'Thor’s hammer, at Thrym’s feast in Jotunheim, Act 8' },
  valhallafeast: { col: 0xffc23a, col2: 0xfff0b8, css: '#ffc84a', css2: '#fff0c0', confetti: ['#ffc23a', '#fff0b8', '#c8782a', '#8a2a1a', '#ffffff'], line: 'The feast of the fallen, Valhalla, Act 8' },
  // Act 9 (batch 9): Medusa's last look in the Labyrinth, Ariadne's golden thread, Cerberus at Tartarus's gate
  gorgonlastlook: { col: 0x9dff6a, col2: 0xd8d2c0, css: '#a8ff7a', css2: '#e6e0d0', confetti: ['#9dff6a', '#d8d2c0', '#3a6a2a', '#c8a050', '#f4f0e6'], line: 'Medusa’s head, the Labyrinth, Act 9' },
  ariadnethread: { col: 0xffcf4a, col2: 0xffeeb0, css: '#ffd35a', css2: '#fff0c0', confetti: ['#ffcf4a', '#fff0c0', '#a8322a', '#2a4a8a', '#f2e2c0'], line: 'Ariadne’s thread, out of the Labyrinth, Act 9' },
  triplecrown: { col: 0xff6a2a, col2: 0xffc070, css: '#ff7a3a', css2: '#ffc890', confetti: ['#ff6a2a', '#5ad0ff', '#8aff5a', '#2a1a2a', '#ffc070'], line: 'Cerberus, at the gate of Tartarus, Act 9' },
  // Act 10 (batch 10): the Sole Proprietor's deed in his office, the Oven between the worlds, the First Pizzeria's dawn
  proprietorsdeed: { col: 0xffd23f, col2: 0x8a6ad8, css: '#ffd84a', css2: '#c8b8ff', confetti: ['#ffd23f', '#fff3b0', '#2a1f4a', '#8a6ad8', '#b0202a'], line: 'The Sole Proprietor’s deed, the Oven Between Worlds, Act 10' },
  ovenbetweenworlds: { col: 0x9a6aff, col2: 0xff9a3a, css: '#b08aff', css2: '#ffb070', confetti: ['#8a5aff', '#ff4ad8', '#4ae8ff', '#ff9a3a', '#f4eaff'], line: 'The great oven, between every world, Act 10' },
  veryfirstslice: { col: 0xffb04a, col2: 0xfff0c8, css: '#ffc060', css2: '#fff2d0', confetti: ['#ffd27a', '#ff8a3a', '#ff5a4a', '#fff4d8', '#2e8a2e'], line: 'The first pizza of all, the First Pizzeria, Act 10' },
  // batch 11: the Séance at the Crypt's table by candlelight (Act 6); the Saffron Crown (a Legendary topping)
  seance: { col: 0x8affc8, col2: 0xffcf6a, css: '#8affc8', css2: '#ffd98a', confetti: ['#8affc8', '#ffcf6a', '#5a3018', '#efe4c8', '#3a1a3a'], line: 'A séance in the Crypt, Act 6' },
  saffroncrown: { col: 0xffb020, col2: 0xff5a1a, css: '#ffbe3a', css2: '#ff8a5a', confetti: ['#ffb020', '#b8180a', '#8a5ad8', '#ffe68a', '#ffffff'], line: 'The red gold, a Legendary topping' },
  midnightslice: { col: 0xa88aff, col2: 0xfff2b8, css: '#b8a0ff', css2: '#fff2c0', confetti: ['#a88aff', '#fff2b8', '#1a1838', '#c8d8ff', '#ffffff'], line: 'Midnight over Goth-Ham, Act 7' },
  // selling run 2: The Appraiser (a Legendary topping, Act 10's): its loupe's brass and the jade of its glass
  // the Legendary toppings' moments in a wave (src/game/legendMoments.ts): Total Eclipse's violet dusk and its corona,
  // Pizzapocalypse's burning sky, Thunder Peel's storm
  eclipse: { col: 0x9a6aff, col2: 0xfff2d0, css: '#b09aff', css2: '#fff2d0', confetti: ['#9a6aff', '#fff2d0', '#2a1a5a', '#ffd27a', '#ffffff'], line: 'Total Eclipse, a Legendary topping' },
  apocalypse: { col: 0xff5a1a, col2: 0xffc870, css: '#ff6a2a', css2: '#ffd08a', confetti: ['#ff5a1a', '#ffc870', '#8a1a0a', '#2a1a1a', '#fff0c0'], line: 'Pizzapocalypse, a Legendary topping' },
  mjolnir: { col: 0x4ac8ff, col2: 0xe8f8ff, css: '#6ad4ff', css2: '#e4f6ff', confetti: ['#4ac8ff', '#e8f8ff', '#2a4a8a', '#ffe27a', '#ffffff'], line: 'Thunder Peel, a Legendary topping' },
  // and the other eight: Singularity's sunset sand round its violet point, Black Hole's burning disc in the dark, Frost
  // Giant's ice and its aurora, Doomsday Crust's snowfield at noon, Dragon's Breath's red fire, Bolt from the Blue's
  // clear sky, Phoenix Oven's gold flame, Supernova's dawn gold
  singularity: { col: 0xf0b04a, col2: 0xc8a8ff, css: '#f4bc5a', css2: '#d4baff', confetti: ['#f0b04a', '#c8a8ff', '#3a1a4a', '#ffe2a0', '#ffffff'], line: 'Singularity, a Legendary topping' },
  blackhole: { col: 0xff8a3a, col2: 0x8a6aff, css: '#ff9a4a', css2: '#a890ff', confetti: ['#ff8a3a', '#8a6aff', '#0e0818', '#ffe0a0', '#ffffff'], line: 'Black Hole, a Legendary topping' },
  frostgiant: { col: 0x8ae4ff, col2: 0x7affc8, css: '#9ae8ff', css2: '#9affd4', confetti: ['#8ae4ff', '#7affc8', '#e8f8ff', '#2a4a7a', '#ffffff'], line: 'Frost Giant, a Legendary topping' },
  doomsday: { col: 0xd0e4ff, col2: 0xff5a4a, css: '#d8e8ff', css2: '#ff7a6a', confetti: ['#d0e4ff', '#ffffff', '#ff5a4a', '#2a3a5a', '#8aa8d0'], line: 'Doomsday Crust, a Legendary topping' },
  dragon: { col: 0xff3a1a, col2: 0xffa030, css: '#ff5a3a', css2: '#ffb850', confetti: ['#ff3a1a', '#ffa030', '#2a0a0a', '#ffe08a', '#6a1a0a'], line: 'Dragon’s Breath, a Legendary topping' },
  zeus: { col: 0x3a8cff, col2: 0xfff4c0, css: '#5a9cff', css2: '#fff4c8', confetti: ['#3a8cff', '#fff4c0', '#a8d0ff', '#1a3a7a', '#ffffff'], line: 'Bolt from the Blue, a Legendary topping' },
  phoenix: { col: 0xffa020, col2: 0xfff0a0, css: '#ffb030', css2: '#fff2b0', confetti: ['#ffa020', '#fff0a0', '#ff5a1a', '#3a1a0a', '#ffffff'], line: 'Phoenix Oven, a Legendary topping' },
  supernova: { col: 0xffd24a, col2: 0xfff8e0, css: '#ffd85a', css2: '#fff8e4', confetti: ['#ffd24a', '#fff8e0', '#c89a2a', '#8a6aa8', '#ffffff'], line: 'Supernova, a Legendary topping' },
  // and the topping kit's eight: Pizza Angel's copper and gold leaves, Cold Feet's frost and the dawn over the city,
  // Head Chef's big top red and cream, The Last Slice's bleached noon and red mesas, Pizza Party's party pink and
  // castle blue, Rainbow Road's washed sky and pot of gold, Second Oven's lacquer red and gold, Sixth Sense's red flare
  // and the cat's amber-green
  angel: { col: 0xe8883a, col2: 0xffe08a, css: '#f09a4a', css2: '#ffe49a', confetti: ['#d8782a', '#f0b040', '#b0501e', '#ffd27a', '#fff6e0'], line: 'Pizza Angel, a Legendary topping' },
  coldfeet: { col: 0x8ad8ff, col2: 0xffc0a8, css: '#9adcff', css2: '#ffc8b0', confetti: ['#8ad8ff', '#ffc0a8', '#eaf8ff', '#5a7aa8', '#ffffff'], line: 'Cold Feet, a Legendary topping' },
  headchef: { col: 0xff3a4a, col2: 0xfff0c8, css: '#ff5a66', css2: '#fff2d0', confetti: ['#ff3a4a', '#fff0c8', '#ffc83a', '#5ab8ff', '#2a1810'], line: 'Head Chef, a Legendary topping' },
  lastslice: { col: 0xfff0b0, col2: 0xff7a3a, css: '#fff2b8', css2: '#ff8a4a', confetti: ['#fff0b0', '#ff7a3a', '#c8a064', '#8a3a1a', '#ffffff'], line: 'The Last Slice, a Legendary topping' },
  pizzaparty: { col: 0xff6ad0, col2: 0x6ad0ff, css: '#ff7ad6', css2: '#7ad6ff', confetti: ['#ff5ab4', '#5ac8ff', '#ffd84a', '#7ae07a', '#b08aff'], line: 'Pizza Party, a Legendary topping' },
  rainbowroad: { col: 0x7ae8ff, col2: 0xffe070, css: '#8aecff', css2: '#ffe680', confetti: ['#ff6a6a', '#ffb040', '#ffe060', '#7ae07a', '#6ac8ff', '#b08aff'], line: 'Rainbow Road, a Legendary topping' },
  secondoven: { col: 0xe8322a, col2: 0xffd060, css: '#f04a3a', css2: '#ffd670', confetti: ['#e8322a', '#ffd060', '#fff2d8', '#2a3a6a', '#ffffff'], line: 'Second Oven, a Legendary topping' },
  sixthsense: { col: 0xff3030, col2: 0xc8e040, css: '#ff4a4a', css2: '#d4e85a', confetti: ['#ff3030', '#c8e040', '#ff8a3a', '#1a2a3a', '#ffffff'], line: 'Sixth Sense, a Legendary topping' },
  appraiser: { col: 0xf2c25a, col2: 0x6ae0b8, css: '#f2c25a', css2: '#a8f0d4', confetti: ['#f2c25a', '#6ae0b8', '#fff2c0', '#7a5210', '#1e4a3e'], line: 'The Appraiser’s loupe, a Legendary topping of Act 10' },
};

const GOLD: LegendLook = { col: 0xffc83a, col2: 0xfff2a0, css: '#ffc83a', css2: '#fff2a0', confetti: ['#ffc83a', '#fff2a0', '#d08a08', '#ffffff'], line: 'Legendary' };

export function legendLook(id: string): LegendLook {
  return LEGEND_LOOK[id] ?? GOLD;
}
