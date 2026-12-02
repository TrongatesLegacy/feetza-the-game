// The Pizzeria's prices before Feetza 2.0, kept so Reset refunds what veterans actually paid (src/systems/save.ts).
// A leaf: the save reads it without loading the upgrades' declarations (src/data/meta.ts) and the effects with them.

export const META_COSTS_V1: Record<string, number[]> = {
  wrists: [30, 60, 100, 160, 240],
  tips: [25, 50, 90, 140, 200],
  pies: [50, 120, 250],
  apron: [60, 140, 300],
  opinion: [80, 200],
  preheat: [100],
  headstart: [150],
  table: [280],
  indecisive: [400],
};
