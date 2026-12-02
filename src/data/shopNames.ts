// The Pizzeria's upgrades and the Golden Menu's items, by typed name (a leaf module: the effects' sources and the
// shop's types read it while the declarations, src/data/meta.ts and src/data/goldenMenu.ts, load). The strings
// underneath are the ids saves already keep (save.meta, save.metaSpent, a run's goldenUsed and goldenAt).

/** A Pizzeria upgrade (src/data/meta.ts META). */
export const MetaId = {
  Wrists: 'wrists',
  Tips: 'tips',
  Pies: 'pies',
  Apron: 'apron',
  Opinion: 'opinion',
  Preheat: 'preheat',
  HeadStart: 'headstart',
  Table: 'table',
  Indecisive: 'indecisive',
} as const;
export type MetaId = (typeof MetaId)[keyof typeof MetaId];

/** A Golden Menu item (src/data/goldenMenu.ts GOLDEN_MENU). */
export const GoldenId = {
  Rebake: 'rebake',
  Enhance: 'enhance',
  Reroll: 'reroll',
  Topping: 'topping',
  Fresh: 'fresh',
} as const;
export type GoldenId = (typeof GoldenId)[keyof typeof GoldenId];
