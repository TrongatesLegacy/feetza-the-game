// A fork of lightning for the place peels under a storm (Old Town, Goth-Ham), from Old Town's own painter.

import { type PlaceState } from '../../art/peelPlaceDefs';
import type { Ctx } from '../../art/util';
import { BOLT, boltFrame } from '../art/scene-oldtown';
import { glow } from './_kit';

/** A fork of lightning from the scene's own painter, its frame faded out at its edges (no hard box round it). */
const bolts = new Map<number, HTMLCanvasElement>();
function boltCanvas(i: number): HTMLCanvasElement {
  let c = bolts.get(i);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = BOLT.w;
  c.height = BOLT.h;
  const x = c.getContext('2d')!;
  boltFrame(x, BOLT.w, BOLT.h, i);
  x.globalCompositeOperation = 'destination-in';
  const gx = x.createLinearGradient(0, 0, BOLT.w, 0);
  gx.addColorStop(0, 'rgba(0,0,0,0)');
  gx.addColorStop(0.2, 'rgba(0,0,0,1)');
  gx.addColorStop(0.8, 'rgba(0,0,0,1)');
  gx.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gx;
  x.fillRect(0, 0, BOLT.w, BOLT.h);
  const gy = x.createLinearGradient(0, 0, 0, BOLT.h);
  gy.addColorStop(0, 'rgba(0,0,0,0)');
  gy.addColorStop(0.08, 'rgba(0,0,0,1)');
  gy.addColorStop(0.85, 'rgba(0,0,0,1)');
  gy.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gy;
  x.fillRect(0, 0, BOLT.w, BOLT.h);
  bolts.set(i, c);
  return c;
}

/** A strike: a bright first stroke, a dip, a return stroke, the glow dying in the cloud (0 when it's over). */
const strike = (t: number): number => (t < 0.08 ? 1 : t < 0.16 ? 0.3 : t < 0.26 ? 0.85 : Math.max(0, 1 - (t - 0.26) / 0.6) * 0.5);

export function drawBolt(g: Ctx, s: PlaceState, x: number, y: number): void {
  const a = strike(s.sm);
  if (a <= 0.01) return;
  glow(g, x, y + 140, 320, '#c8d4ff', 0.6 * a, 0.7);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = a;
  g.drawImage(boltCanvas((s.mem.bolt ?? 0) % BOLT.n), x - BOLT.w / 2, y);
  g.restore();
}
