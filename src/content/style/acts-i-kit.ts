// Shared helpers for batch I (the themed feet's last batch: src/content/style/acts-i-1.ts and acts-i-2.ts): a bird's
// or a beast's long toes (straight segments from root to tip, bulging at the joints), the webbing between them, scutes,
// reticulate scales, pointed feathers, and a marble's veins. Nothing here registers a foot.

import { LIGHT, type PathFn, ao, softFill, softStroke, spec } from '../../art/style/kit';
import { type Ctx, rgba, shade } from '../../art/util';
import { vgrad, within } from './roster-kit';

export type Opts = { live: boolean; emissive?: boolean; heat?: boolean };
export type P2 = [number, number];
export type Box = { x: number; y: number; w: number; h: number };

/** A long toe: its root (x0, y0) and tip (x1, y1), its width at each end. */
export interface LToe { x0: number; y0: number; x1: number; y1: number; w0: number; w1: number }

/** A point along a toe (u 0 root … 1 tip), its half width there (bulging at the joints by `knob`), and its normal. */
export function toeAt(t: LToe, u: number, knob = 0.1): { x: number; y: number; hw: number; nx: number; ny: number } {
  const dx = t.x1 - t.x0;
  const dy = t.y1 - t.y0;
  const l = Math.hypot(dx, dy) || 1;
  const bump = Math.pow(Math.sin(u * Math.PI * 2.5 + 0.4), 2) * knob;
  return { x: t.x0 + dx * u, y: t.y0 + dy * u, hw: ((t.w0 + (t.w1 - t.w0) * u) / 2) * (1 + bump), nx: -dy / l, ny: dx / l };
}

/** A toe's outline: its sides bulging at the joints, a round tip, its root running up `rootUp` under what it grows
 * from. */
export const ltoePath = (t: LToe, knob = 0.1, rootUp = 14): PathFn => (c) => {
  const n = 16;
  const left: P2[] = [];
  const right: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = toeAt(t, i / n, knob);
    left.push([a.x + a.nx * a.hw, a.y + a.ny * a.hw]);
    right.push([a.x - a.nx * a.hw, a.y - a.ny * a.hw]);
  }
  const tip = toeAt(t, 1, knob);
  const ang = Math.atan2(t.y1 - t.y0, t.x1 - t.x0);
  c.beginPath();
  c.moveTo(left[0][0], t.y0 - rootUp);
  left.forEach(([x, y]) => c.lineTo(x, y));
  c.arc(tip.x, tip.y, tip.hw, ang + Math.PI / 2, ang - Math.PI / 2, true);
  for (let i = n; i >= 0; i--) c.lineTo(right[i][0], right[i][1]);
  c.lineTo(right[0][0], t.y0 - rootUp);
  c.closePath();
};

/** The angle a toe points along. */
export const toeAng = (t: LToe): number => Math.atan2(t.y1 - t.y0, t.x1 - t.x0);

/** The web between two neighbouring toes (a left of b): from their roots down their facing edges to `reach` of their
 * length, its free edge sagging back up between them in a scallop (`sag`: how far up, design units). */
export const webPath = (a: LToe, b: LToe, reach = 0.82, sag = 22): PathFn => (c) => {
  const ea = (u: number): P2 => {
    const p = toeAt(a, u, 0);
    return [p.x - p.nx * p.hw * 0.7, p.y - p.ny * p.hw * 0.7];
  };
  const eb = (u: number): P2 => {
    const p = toeAt(b, u, 0);
    return [p.x + p.nx * p.hw * 0.7, p.y + p.ny * p.hw * 0.7];
  };
  const [ax, ay] = ea(reach);
  const [bx, by] = eb(reach);
  c.beginPath();
  c.moveTo(...ea(0));
  for (let i = 1; i <= 8; i++) c.lineTo(...ea((reach * i) / 8));
  c.quadraticCurveTo((ax + bx) / 2, Math.max(ay, by) - sag, bx, by);
  for (let i = 7; i >= 0; i--) c.lineTo(...eb((reach * i) / 8));
  c.closePath();
};

/** Scutes across a scaly part: transverse plates, each lit along its upper lip and shaded along its lower. */
export function scuteBand(g: Ctx, cx: number, cy: number, hw: number, ang: number, bow: number, skin: string, a = 1): void {
  g.save();
  g.translate(cx, cy);
  g.rotate(ang - Math.PI / 2);
  const arc = (c: Ctx, dy: number) => {
    c.moveTo(-hw, dy);
    c.quadraticCurveTo(0, dy + bow, hw, dy);
  };
  softStroke(g, (c) => arc(c, 2.5), rgba('#000000', 0.5 * a), 3, 1.4);
  softStroke(g, (c) => arc(c, -0.5), rgba(shade(skin, 0.5), 0.5 * a), 1.6, 0.6);
  g.restore();
}

/** Scutes down a toe, bowed towards its tip, and pebbled scales along its sides; its volume lit on the near side. */
export function paintScalyToe(g: Ctx, t: LToe, path: PathFn, skin: string, r: () => number, o: { scutes?: number; pebbles?: number; knob?: number; lit?: boolean } = {}): void {
  const ang = toeAng(t);
  within(g, path, () => {
    const a0 = toeAt(t, 0.5, o.knob ?? 0.1);
    const gr = g.createLinearGradient(a0.x + a0.nx * a0.hw, a0.y + a0.ny * a0.hw, a0.x - a0.nx * a0.hw, a0.y - a0.ny * a0.hw);
    const lit = o.lit ?? t.x1 <= t.x0 + 1;
    gr.addColorStop(0, rgba(lit ? LIGHT.key : '#000000', lit ? 0.16 : 0.32));
    gr.addColorStop(0.5, rgba('#000000', 0));
    gr.addColorStop(1, rgba(lit ? '#000000' : LIGHT.key, lit ? 0.38 : 0.1));
    g.fillStyle = gr;
    g.fillRect(Math.min(t.x0, t.x1) - 40, Math.min(t.y0, t.y1) - 30, Math.abs(t.x1 - t.x0) + 80, Math.abs(t.y1 - t.y0) + 60);
    const n = o.scutes ?? 6;
    for (let k = 0; k < n; k++) {
      const at = toeAt(t, 0.1 + (k * 0.8) / n, o.knob ?? 0.1);
      scuteBand(g, at.x, at.y, at.hw * 1.05, ang, 6, skin);
    }
    for (let k = 0; k < (o.pebbles ?? 16); k++) {
      const at = toeAt(t, 0.1 + r() * 0.8, o.knob ?? 0.1);
      const side = r() < 0.5 ? -1 : 1;
      const px = at.x + at.nx * at.hw * 0.8 * side;
      const py = at.y + at.ny * at.hw * 0.8 * side;
      ao(g, px + 0.8, py + 1, 2.4, 1.8, 0.35, 0, '#000000');
      g.fillStyle = rgba(shade(skin, 0.3), 0.35);
      g.beginPath();
      g.arc(px - 0.4, py - 0.5, 1.3, 0, Math.PI * 2);
      g.fill();
    }
    spec(g, a0.x - 3, a0.y - 2, 4, 12, 0.28, ang - Math.PI / 2, LIGHT.key);
  });
}

/** Reticulate scales over an area (a bird's shank): a net of small rounded polygons, each with a lit top-left lip. */
export function reticulate(g: Ctx, box: Box, skin: string, r: () => number, size = 9, a = 1): void {
  for (let y = box.y; y < box.y + box.h; y += size * 0.85) {
    const off = (Math.round((y - box.y) / (size * 0.85)) % 2) * size * 0.5;
    for (let x = box.x - size + off; x < box.x + box.w + size; x += size) {
      const cx = x + (r() - 0.5) * size * 0.25;
      const cy = y + (r() - 0.5) * size * 0.25;
      const rr = size * (0.36 + r() * 0.08);
      g.strokeStyle = rgba('#000000', 0.22 * a);
      g.lineWidth = 1.1;
      g.beginPath();
      g.ellipse(cx + 0.6, cy + 0.8, rr, rr * 0.82, 0, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = rgba(shade(skin, 0.45), 0.3 * a);
      g.lineWidth = 0.9;
      g.beginPath();
      g.ellipse(cx - 0.4, cy - 0.5, rr * 0.8, rr * 0.66, 0, Math.PI * 1.05, Math.PI * 1.75);
      g.stroke();
    }
  }
}

/** A pointed feather from its root at (x, y) along `ang` (π/2 = down), len long and w wide. */
export const featherPath = (x: number, y: number, ang: number, len: number, w: number): PathFn => (c) => {
  c.save();
  c.translate(x, y);
  c.rotate(ang - Math.PI / 2);
  c.beginPath();
  c.moveTo(-w * 0.34, 0);
  c.bezierCurveTo(-w * 0.62, len * 0.32, -w * 0.46, len * 0.8, 0, len);
  c.bezierCurveTo(w * 0.46, len * 0.8, w * 0.62, len * 0.32, w * 0.34, 0);
  c.closePath();
  c.restore();
};

/** Paint a feather (inside a silhouette): its base colour darker at the root, a tip colour (black wing tips, a white
 * spot, a dark bar), its shaft and a few barbs, lit along its top-left edge; it casts a soft shadow on what's under it. */
export function paintFeather(g: Ctx, x: number, y: number, ang: number, len: number, w: number, base: string, o: { tip?: string; tipAt?: number; bars?: string; shaft?: string; shadow?: number } = {}): void {
  const p = featherPath(x, y, ang, len, w);
  softFill(g, featherPath(x + 1.5, y + 2.5, ang, len, w), rgba('#000000', o.shadow ?? 0.35), 2.5);
  within(g, p, () => {
    g.save();
    g.translate(x, y);
    g.rotate(ang - Math.PI / 2);
    g.fillStyle = vgrad(g, 0, len, [[0, shade(base, -0.22)], [0.55, base], [1, shade(base, 0.08)]]);
    g.fillRect(-w, -2, w * 2, len + 4);
    if (o.tip) {
      const at = o.tipAt ?? 0.62;
      g.fillStyle = vgrad(g, len * at - 2, len * at + 4, [[0, rgba(o.tip, 0)], [1, o.tip]]);
      g.fillRect(-w, len * at - 2, w * 2, len);
    }
    if (o.bars) {
      g.strokeStyle = rgba(o.bars, 0.55);
      g.lineWidth = Math.max(1.4, len * 0.07);
      for (const f of [0.3, 0.55, 0.8]) {
        g.beginPath();
        g.moveTo(-w * 0.6, len * f);
        g.quadraticCurveTo(0, len * (f + 0.06), w * 0.6, len * f);
        g.stroke();
      }
    }
    // lit along its near edge, shaded along its far one
    const sg = g.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
    sg.addColorStop(0, rgba(LIGHT.key, 0.22));
    sg.addColorStop(0.5, rgba(LIGHT.key, 0));
    sg.addColorStop(1, rgba('#000000', 0.25));
    g.fillStyle = sg;
    g.fillRect(-w, 0, w * 2, len);
    // the shaft and a few barbs
    g.strokeStyle = rgba(o.shaft ?? shade(base, 0.3), 0.55);
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, 1);
    g.quadraticCurveTo(w * 0.05, len * 0.6, 0, len * 0.94);
    g.stroke();
    g.strokeStyle = rgba('#000000', 0.14);
    for (let i = 1; i < 5; i++) {
      const yy = (len * i) / 5;
      g.beginPath();
      g.moveTo(0, yy - 3);
      g.lineTo(-w * 0.4, yy + 2);
      g.moveTo(0, yy - 3);
      g.lineTo(w * 0.4, yy + 2);
      g.stroke();
    }
    g.restore();
  });
}

/** Rows of feathers over an area, from the bottom row up so each upper row overlaps the one below: [x, y, ang, len, w]
 * for each, fanning outwards from the middle. */
export function featherRows(r: () => number, rows: number, top: number, bottom: number, hw0: number, hw1: number, len: [number, number], w: [number, number], fan = 0.5): [number, number, number, number, number][][] {
  const out: [number, number, number, number, number][][] = [];
  for (let j = 0; j < rows; j++) {
    const u = rows === 1 ? 1 : j / (rows - 1);
    const y = bottom - (bottom - top) * u;
    const hw = hw1 + (hw0 - hw1) * u;
    const n = Math.max(2, Math.round((hw * 2) / (w[0] * 0.8)));
    const row: [number, number, number, number, number][] = [];
    for (let i = 0; i < n; i++) {
      const v = (i + (j % 2) * 0.5) / (n - 0.5);
      const x = -hw + v * hw * 2;
      const side = x / Math.max(1, hw);
      row.push([x + (r() - 0.5) * 3, y + side * side * 5, Math.PI / 2 - side * fan, len[0] + r() * (len[1] - len[0]), w[0] + r() * (w[1] - w[0])]);
    }
    out.push(row);
  }
  return out;
}

/** Marble veining over an area: long wandering grey veins, a few finer branches, and a faint cloud. */
export function marbleVeins(g: Ctx, box: Box, r: () => number, vein: string, n = 6, a = 1): void {
  for (let k = 0; k < n; k++) {
    let x = box.x + r() * box.w;
    let y = box.y + r() * box.h * 0.3;
    let ang = Math.PI * (0.3 + r() * 0.4);
    const pts: P2[] = [[x, y]];
    for (let i = 0; i < 14; i++) {
      ang += (r() - 0.5) * 0.7;
      const step = 10 + r() * 12;
      x += Math.cos(ang) * step;
      y += Math.sin(ang) * step;
      pts.push([x, y]);
    }
    const draw = (c: Ctx) => {
      c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    };
    softStroke(g, draw, rgba(vein, 0.18 * a), 5 + r() * 4, 3);
    softStroke(g, draw, rgba(vein, 0.5 * a), 1.6 + r() * 1.6, 0.6);
    // a branch off it
    const at = pts[3 + Math.floor(r() * 6)];
    let bx = at[0];
    let by = at[1];
    let ba = ang + (r() < 0.5 ? 0.8 : -0.8);
    const bp: P2[] = [[bx, by]];
    for (let i = 0; i < 5; i++) {
      ba += (r() - 0.5) * 0.6;
      bx += Math.cos(ba) * 9;
      by += Math.sin(ba) * 9;
      bp.push([bx, by]);
    }
    softStroke(g, (c) => { c.moveTo(bp[0][0], bp[0][1]); for (const [px, py] of bp.slice(1)) c.lineTo(px, py); }, rgba(vein, 0.32 * a), 0.7, 0.3);
  }
}
