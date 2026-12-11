// A foot's bones: the skeleton of any roster foot drawn front-on (style.figure's drawFigure), laid inside its own
// silhouette, for a foot burned to the bone (Dragon's Breath) or lit up by a shock so its bones show through (an X-ray
// flash: Thunder Peel). Front-on and a little from above, as the feet are: the shin's tibia and fibula, their ankle
// knobs either side of the talus, the heel bone behind; the instep's tarsals; the five metatarsals fanning down from
// them; each toe's phalanges, joined and short (they point at us), the big toe's two on the right (as the feet's art has
// it). Each bone a shaft flaring into its ends, shaded round from the top left, a hard line of light down its lit edge,
// a dark joint-gap round it.
//
// - `footBones(foot, base, w, o)`: the skeleton on a canvas the size of `foot` (the foot's own image: its silhouette
//   places the bones), `base` the contact's row (px), `w` the foot's width (px). `snap`: the shin snapped off ragged
//   above the ankle (a leg burned through); otherwise it runs up off the canvas's top.

import { type Ctx, makeCanvas } from '../util';

/** The silhouette's left and right edges, row by row (canvas px), for laying the bones inside it. */
function extents(c: HTMLCanvasElement): { l: number[]; r: number[] } {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  const l: number[] = [];
  const r: number[] = [];
  for (let j = 0; j < c.height; j++) {
    let a = -1;
    let b = -1;
    for (let i = 0; i < c.width; i++)
      if (d[(j * c.width + i) * 4 + 3] > 140) {
        if (a < 0) a = i;
        b = i;
      }
    l.push(a);
    r.push(b);
  }
  return { l, r };
}

/** A bone: a shaft from (x0, y0) to (x1, y1) flaring into its ends (r0 and r1 their half-widths, the shaft's waist
 *  `waist` of them), shaded round (lit from the top left, a hard line of light along its lit edge), a dark joint-gap
 *  round it. `lump` swells one side of an end (a malleolus, a bunion's head). */
function bone(x: Ctx, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, waist = 0.62, lump = 0): void {
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const len = Math.hypot(x1 - x0, y1 - y0);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  // its outline along the axis (t 0…1): flared end, waist, flared end; rounded caps beyond each end
  const half = (t: number) => {
    const r = r0 + (r1 - r0) * t;
    const w = 1 - (1 - waist) * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.08) / 0.84))) ** 0.8;
    return r * w;
  };
  const shape = (grow: number) => {
    const N = 14;
    x.beginPath();
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const h = half(t) + grow + (t > 0.85 ? lump * (t - 0.85) / 0.15 : 0);
      const px = x0 + ca * len * t + nx * h;
      const py = y0 + sa * len * t + ny * h;
      if (i) x.lineTo(px, py);
      else x.moveTo(px, py);
    }
    x.arc(x1, y1, r1 + grow, ang + Math.PI / 2, ang - Math.PI / 2, true);
    for (let i = N; i >= 0; i--) {
      const t = i / N;
      const h = half(t) + grow;
      x.lineTo(x0 + ca * len * t - nx * h, y0 + sa * len * t - ny * h);
    }
    x.arc(x0, y0, r0 + grow, ang - Math.PI / 2, ang + Math.PI / 2, true);
    x.closePath();
  };
  // the joint's gap round it, then the bone lit across its width
  shape(1.4);
  x.fillStyle = '#0c0605';
  x.fill();
  shape(0);
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  const rr = Math.max(r0, r1);
  // (the light from the top left: which side of the bone faces it)
  const side = nx * -0.7 + ny * -0.7 > 0 ? 1 : -1;
  const g = x.createLinearGradient(mx + nx * rr * side, my + ny * rr * side, mx - nx * rr * side, my - ny * rr * side);
  g.addColorStop(0, '#f2e6cc');
  g.addColorStop(0.35, '#c4ae90');
  g.addColorStop(0.8, '#6a5440');
  g.addColorStop(1, '#3a2a20');
  x.fillStyle = g;
  x.fill();
  // its ends a touch brighter (the knuckles' domes), a hard line of light down the lit edge
  for (const [px, py, pr] of [
    [x0, y0, r0],
    [x1, y1, r1],
  ]) {
    const kg = x.createRadialGradient(px - pr * 0.3, py - pr * 0.35, 0, px, py, pr * 1.1);
    kg.addColorStop(0, 'rgba(255,246,226,0.45)');
    kg.addColorStop(1, 'rgba(255,246,226,0)');
    x.fillStyle = kg;
    x.fillRect(px - pr * 1.2, py - pr * 1.2, pr * 2.4, pr * 2.4);
  }
  x.strokeStyle = 'rgba(255,240,214,0.55)';
  x.lineWidth = Math.max(0.8, rr * 0.16);
  x.beginPath();
  for (let i = 1; i < 14; i++) {
    const t = i / 14;
    const h = half(t) * 0.72 * side;
    const px = x0 + ca * len * t + nx * h;
    const py = y0 + sa * len * t + ny * h;
    if (i > 1) x.lineTo(px, py);
    else x.moveTo(px, py);
  }
  x.stroke();
}

/** The skeleton of the foot on `foot` (its silhouette places the bones): see the header. */
export function footBones(foot: HTMLCanvasElement, base: number, w: number, o: { snap?: boolean } = {}): HTMLCanvasElement {
  const { l, r } = extents(foot);
  const [c, x] = makeCanvas(foot.width, foot.height);
  const s = w / 150;
  const row = (y: number) => {
    const j = Math.max(0, Math.min(l.length - 1, Math.round(y)));
    return [l[j], r[j]] as const;
  };
  const [tl, tr] = row(base - 14 * s);
  const tw = tr - tl;
  const ankleY = base - 120 * s;
  const instepY = base - 82 * s;
  const [al, ar] = row(ankleY);
  const ac = (al + ar) / 2 + 3 * s;
  const aw = ar - al;
  // the shin, snapped off ragged where the leg burned through: the fibula (thin, the little toe's side, its knob lower),
  // the tibia (thick, tapering down to its knob on the big toe's side)
  const snap = o.snap ? ankleY - 74 * s : -20 * s;
  bone(x, ac - aw * 0.2, snap + 22 * s, ac - aw * 0.31, ankleY + 10 * s, 3.6 * s, 7 * s, 0.6);
  bone(x, ac + aw * 0.0, snap, ac + aw * 0.11, ankleY - 2 * s, 13 * s, 16 * s, 0.6, 6 * s);
  if (o.snap) {
  x.save();
  x.globalCompositeOperation = 'destination-out';
  x.beginPath();
  x.moveTo(0, 0);
  x.lineTo(foot.width, 0);
  const jag = [0.1, 0.9, 0.3, 1.4, 0.2, 1.1, 0.5, 1.6, 0.4, 0.8, 0.2];
  for (let i = 0; i <= 10; i++) x.lineTo(ac + aw * (0.45 - i * 0.09), snap + 4 * s + jag[i] * 9 * s);
  x.lineTo(0, snap);
  x.closePath();
  x.fillStyle = '#000';
  x.fill();
  x.restore();
  }
  // the talus: the ankle's dome between them
  bone(x, ac - aw * 0.16, ankleY + 10 * s, ac + aw * 0.2, ankleY + 8 * s, 12 * s, 12 * s, 0.9);
  // the heel bone behind the ankle (its back and underside showing past the talus on the outside)
  bone(x, ac - aw * 0.34, ankleY + 18 * s, ac - aw * 0.05, ankleY + 30 * s, 13 * s, 12 * s, 0.85);
  // the tarsals across the instep: the cuboid on the outside, the navicular, the three cuneiforms in front of it,
  // packed into one mass
  bone(x, ac - aw * 0.36, instepY - 2 * s, ac - aw * 0.26, instepY + 10 * s, 11 * s, 10 * s, 0.95);
  bone(x, ac - aw * 0.02, instepY - 12 * s, ac + aw * 0.22, instepY - 8 * s, 11 * s, 11 * s, 0.95);
  for (const [u, a] of [
    [-0.1, -0.3],
    [0.08, 0],
    [0.26, 0.3],
  ])
    bone(x, ac + aw * u, instepY + 4 * s, ac + aw * u + a * 6 * s, instepY + 14 * s, 7 * s, 6.5 * s, 0.92);
  // the toes: where each one's tip is, its size, how many bones, where its metatarsal starts on the tarsals
  const toes = [
    { u: 0.1, r: 6.5, n: 3, from: -0.3 },
    { u: 0.29, r: 7, n: 3, from: -0.17 },
    { u: 0.47, r: 7.5, n: 3, from: -0.04 },
    { u: 0.65, r: 8, n: 3, from: 0.1 },
    { u: 0.87, r: 11, n: 2, from: 0.26 },
  ];
  for (const t of toes) {
    const tx = tl + tw * t.u;
    const k = t.r / 8;
    // the metatarsal: from the tarsals down and forward, fanning out to the toe's root (its head the ball of the foot)
    const hx = tx + (ac - tx) * 0.08;
    const hy = base - 24 * s * k;
    bone(x, ac + aw * t.from, instepY + 14 * s, hx, hy, 4.4 * s * k, 6.4 * s * k, 0.55);
    // the phalanges, joined and short (they point at us): the last one the tip at the ground
    const seg = t.n === 2 ? [[hy + 6 * s * k, base - 9 * s * k, 6.4, 6], [base - 8 * s * k, base - 3 * s * k, 6.2, 6.6]] : [[hy + 5 * s * k, base - 12 * s * k, 5, 4.6], [base - 11 * s * k, base - 7 * s * k, 4.4, 4.2], [base - 6 * s * k, base - 2 * s * k, 4.2, 4.8]];
    for (const [y0, y1, r0, r1] of seg) bone(x, tx, y0, tx, y1, r0 * s * k, r1 * s * k, 0.72);
  }
  return c;
}
