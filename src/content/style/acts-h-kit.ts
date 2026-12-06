// Shared helpers for batch H (Act 7's new feet: src/content/style/acts-h-1.ts and acts-h-2.ts): shoe outlines, the one
// light's wash over a silhouette, laces, and glassy facets for the obsidian. Nothing here registers a foot.

import { LIGHT, type PathFn, softStroke } from '../../art/style/kit';
import type { Material } from '../../art/style/materials';
import { eyelet } from '../../art/style/details';
import { type Ctx, rgba, shade } from '../../art/util';
import { CX } from './roster-kit';

export type Opts = { live: boolean; emissive?: boolean; heat?: boolean };
export type P2 = [number, number];

const M = (m: Material) => m;
/** Materials of their own: obsidian (black volcanic glass, hard reflections), armour plate (dull alien alloy), satin. */
export const HMAT = {
  obsidian: M({ name: 'Obsidian', base: '#16141c', shadowTint: '#04030a', ramp: 0.9, form: 0.5, bevel: 0.65, rim: 0.9, tex: 'grain', texA: 0.05, specA: 0.9, specSize: 0.1 }),
  alloy: M({ name: 'Alloy', base: '#6a6458', shadowTint: '#141008', ramp: 0.85, form: 0.6, bevel: 0.55, rim: 0.55, tex: 'brushed', texA: 0.16, specA: 0.45, specSize: 0.14 }),
  satin: M({ name: 'Satin', base: '#a8aebc', shadowTint: '#1a1a30', ramp: 0.9, form: 0.5, bevel: 0.45, rim: 0.7, tex: 'grain', texA: 0.08, specA: 0.55, specSize: 0.16 }),
  felt: M({ name: 'Felt', base: '#2f8a3a', shadowTint: '#08200c', ramp: 0.6, form: 0.55, bevel: 0.25, rim: 0.4, tex: 'grain', texA: 0.4, texScale: 1.3, specA: 0.05, specSize: 0.3 }),
};

/** A shoe's outline: collar half width `tw` at the top, `bw` at the ball (y `by`), its toe at `toe` (lifted by flex). */
export const shoePath = (tw: number, bw: number, by: number, toe: number, flex: number, top = -6): PathFn => (c) => {
  const b = toe - flex * 6;
  c.beginPath();
  c.moveTo(CX - tw, top);
  c.bezierCurveTo(CX - tw - 4, top + 56, CX - bw + 2, by - 70, CX - bw, by);
  c.bezierCurveTo(CX - bw - 1, b - 16, CX - bw * 0.58, b + 1, CX, b);
  c.bezierCurveTo(CX + bw * 0.58, b + 1, CX + bw + 2, b - 16, CX + bw + 1, by);
  c.bezierCurveTo(CX + bw, by - 70, CX + tw + 4, top + 56, CX + tw, top);
  c.closePath();
};

/** The same outline moved down and squeezed a little: the sole showing under it. */
export const under = (path: PathFn, dy: number, sx = 0.98): PathFn => (c) => {
  c.save();
  c.translate(CX, 0);
  c.scale(sx, 1);
  c.translate(-CX, dy);
  path(c);
  c.restore();
};

/** The one light over a whole silhouette: the top left catches it, the bottom right falls away. */
export function lightWash(g: Ctx, box: { x: number; y: number; w: number; h: number }, key = 0.12, dark = 0.36, tint = '#08060e'): void {
  const fl = g.createLinearGradient(CX - 100, 0, CX + 110, 240);
  fl.addColorStop(0, rgba(LIGHT.key, key));
  fl.addColorStop(0.45, rgba(LIGHT.key, 0));
  fl.addColorStop(1, rgba(tint, dark));
  g.fillStyle = fl;
  g.fillRect(box.x, box.y, box.w, box.h);
}

/** Laces crossing between pairs of eyelets at the given heights, half spacing dx(i). */
export function laces(g: Ctx, ys: number[], dx: (i: number) => number, col: string, w = 3.4, metal = '#e8dcc0'): void {
  ys.forEach((y, i) => {
    for (const s of [-1, 1]) eyelet(g, CX + s * dx(i), y, 3.6, metal);
    if (i === ys.length - 1) return;
    const y2 = ys[i + 1];
    for (const s of [-1, 1]) {
      const ax = CX + s * dx(i);
      const bx = CX - s * dx(i + 1);
      softStroke(g, (c) => { c.moveTo(ax, y + 2); c.lineTo(bx, y2 + 2); }, rgba('#0a0406', 0.45), w + 1.6, 2);
      g.save();
      g.lineCap = 'round';
      g.strokeStyle = s < 0 ? col : shade(col, -0.12);
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(ax, y);
      g.lineTo(bx, y2);
      g.stroke();
      g.strokeStyle = rgba('#ffffff', 0.5);
      g.lineWidth = w * 0.35;
      g.beginPath();
      g.moveTo(ax - 0.8, y - 0.8);
      g.lineTo(bx - 0.8, y2 - 0.8);
      g.stroke();
      g.restore();
    }
  });
}

/** A flat facet of glass: filled with a tone, a lit edge on its top-left side and a dark one on its bottom right. */
export function facet(g: Ctx, pts: P2[], tone: string, lit = 0.5, dark = 0.5): void {
  g.fillStyle = tone;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
  g.save();
  g.lineJoin = 'round';
  const cx = pts.reduce((n, p) => n + p[0], 0) / pts.length;
  const cy = pts.reduce((n, p) => n + p[1], 0) / pts.length;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    // an edge facing the light (its outward normal towards the top left, LIGHT.dir) catches it
    let nx = by - ay;
    let ny = -(bx - ax);
    if (nx * ((ax + bx) / 2 - cx) + ny * ((ay + by) / 2 - cy) < 0) [nx, ny] = [-nx, -ny];
    const facing = (nx * LIGHT.dir[0] + ny * LIGHT.dir[1]) / (Math.hypot(nx, ny) || 1);
    g.strokeStyle = facing > 0 ? rgba('#e8e0ff', lit * Math.min(1, facing + 0.2)) : rgba('#000000', dark * Math.min(1, -facing + 0.2));
    g.lineWidth = facing > 0 ? 1.4 : 1.8;
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(bx, by);
    g.stroke();
  }
  g.restore();
}
