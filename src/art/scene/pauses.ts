// The cards whose loops still pause (Tron: "all toppings animations should be seemlessly looping no pause"): the
// animation audit of 2026-12-22 measured them (scratchpad loopaudit/audit.md), and the loop audit (`npm run cardloop --
// sheet:loops --once`, src/devCardLoop.ts) measures every moving card's longest near-still run each time: under 0.2 %
// of its pixels changing from one 1/30 s frame to the next, for 0.3 s or more, is a pause. A card on this list only
// warns; one that pauses and isn't on it fails the audit, so no new card ships with a pause. Each entry is the run the
// audit measured (s). As the retrofit batches give each card its ambient (src/art/scene/rare.ts: rareLive's `ambient`),
// take it off: the loop audit says when a card on the list no longer pauses. The list only shrinks.
//
// A Rare with no ambient also fails `npm run check` (the content check: cardArtProblems, src/game/cardArt.ts) unless
// it's here: rareLive puts it at rest between its beats, frozen there by design, so that's known without measuring.

export const PAUSE_ALLOWED: Readonly<Record<string, number>> = {
  adrenaline: 2.7, // rare
  birdfeeder: 2.8, // rare
  bookmark: 3.6, // rare
  boomerang: 2.6, // rare
  bubblewrap: 3.0, // rare
  calzonebomb: 3.2, // rare
  cleaver: 3.0, // rare
  crowd: 2.6, // rare
  crustarmour: 3.0, // rare
  cutter: 2.8, // rare
  deliveryrush: 2.8, // rare
  donotdisturb: 3.3, // rare
  doorbell: 3.4, // rare
  double: 3.5, // rare
  doublecheese: 3.2, // rare
  dough: 2.8, // rare
  doughspinner: 2.6, // rare
  echo: 2.5, // rare
  extrashelf: 3.6, // rare
  foldover: 2.5, // rare
  freedelivery: 2.6, // rare
  freerefill: 3.4, // rare
  frenzy: 2.8, // rare
  fridge: 2.6, // rare
  frostnova: 2.6, // rare
  garlic: 2.0, // rare
  goldfever: 2.6, // rare
  haggler: 3.6, // rare
  harvest: 2.8, // rare
  headsman: 3.0, // rare
  lemon: 2.8, // rare
  magnetpeel: 2.8, // rare
  meatball: 2.6, // rare
  meatballbounce: 2.7, // rare
  mercy: 2.8, // rare
  olive: 3.2, // rare
  overcharged: 3.0, // rare
  pawnshop: 3.3, // rare
  pepperspray: 3.1, // rare
  pickrare: 3.7, // rare
  pizzabait: 2.6, // rare
  pizzacutter: 2.8, // rare
  ragepeel: 2.6, // rare
  ricochet: 3.8, // rare
  rollingcutter: 3.4, // rare
  rushorder: 3.4, // rare
  sauceflood: 2.8, // rare
  secondlook: 3.9, // rare
  sharp: 3.4, // rare
  shield: 3.1, // rare
  shinyradar: 3.4, // rare
  shock: 3.2, // rare
  siesta: 2.0, // rare
  sizzle: 3.4, // rare
  skeletonkey: 3.9, // rare
  spicemaster: 3.5, // rare
  stampede: 3.1, // rare
  stinkbomb: 2.6, // rare
  sturdy: 3.2, // rare
  thincrust: 3.5, // rare
  thunder: 2.8, // rare
  tipleech: 3.4, // rare
  tremor: 2.8, // rare
  wheel: 3.0, // rare
  zap: 3.0, // rare
  brutal: 0.3, // epic
  midnightsnack: 0.3, // epic
  volcano: 0.7, // epic
  wildfire: 0.87, // epic
  angel: 1.1, // legendary
  appraiser: 1.2, // legendary
  freeze: 0.33, // legendary
  herosummit: 0.6, // legendary
  lastslice: 0.8, // legendary
  midascurse: 0.33, // legendary
  warlord: 1.57, // legendary
  zeus: 0.8, // legendary
};
