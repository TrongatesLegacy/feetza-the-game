// A pizza's size on the table (docs/core-split-plan.md, stage 3): the numbers its hit shape, its surface and its
// stomps go by, shared with its art (src/art/pizzaArt.ts re-exports them).

import type { PizzaType } from '../data/pizzaDefs';

export const PIZZA_SIZE = 400; // top-down texture size
export const PIZZA_R = 188;
export const TILT = 0.5; // vertical squash for the table perspective
export const SIDE = 20; // crust thickness in top-down units
export const MAX_SIDE = 46;

export function sideFor(shape: PizzaType['shape']): number {
  return shape === 'deep' ? 46 : shape === 'square' ? 26 : shape === 'calzone' ? 30 : SIDE;
}
