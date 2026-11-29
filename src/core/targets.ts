// Who a thrown prop or a kit's trick may pick (docs/core-split-plan.md, stage 4): plain state, for the core's kits and
// the peel's projectiles (src/game/projectiles.ts) alike.

import { H, W } from '../config';
import type { FootState } from './foot';

/** A visible foot a prop can hit: not held off-screen, shielded, phased or mid-transformation. */
export function throwable(f: FootState): boolean {
  return (
    f.alive && f.hittable && !f.phased && !f.held && !f.pinned && !f.shielded && !(Number(f.brain.transformT ?? 0) > 0) && f.x > 10 && f.x < W - 10 && f.cy > 30 && f.cy < H - 20
  );
}
