// Dried Oregano's card (Common: a still; painted in Common batch 8, the gate's DD1, the jar; finished in batch 11). The card fills the super meter
// faster, so the picture is a herb that charges like a battery: on a dark spice shelf a glass jar of dried oregano
// glows green from inside, its label a battery's wrap (a charge meter on it, its bars lit, a bolt), a little brass
// terminal on its lid, and a fizz of green sparks crackling off the lid. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the oregano's own green glow through the glass. It
// lights the shelf in a green pool, rims the spice tins either side on their jar-facing edges and the shelf above on
// its underside; the lid takes it from below and the sparks from above. The cupboard's dark is a violet-black, the counter-colour to the green.
//
// Far to near: the back boards of the spice cupboard; the shelf above (only its underside, at the top edge); the spice
// tins and the pepper mill along the shelf, dark; the shelf's top and front edge; the jar (traced pixel by pixel as a
// solid: the glass and the packed herb glowing through it, the label wrapped round it, the knurled lid, the terminal,
// every edge inked); the glow; the sparks. All still (a Common has no motion: the shop's pop on buy is shared code).
//
// Scale: the jar and its lid stand about 72% of the clear band's height, the sparks over it to about 90%.
//
// The cupboard's own cool (its far window, in the violet fill) is the counter-colour: the metal tins mirror it in a hard
// sheen and a tall streak, never the jar's green; their printed bands keep their warm colours. Paint about 0.6 s: the
// jar and each tin are measured only near their bounds, and `traceSolid` supersamples only at edges and sharp changes.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, addV, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#06100a';

// ——— the camera and the jar (world units: z up, y away from us; the shelf's top is z = 0) ———

const CAM = camera({ cx: 276, cy: 262, k: 560, pitch: (10 * Math.PI) / 180, dist: 9 });

/** The jar: its body's radius and height, the corner's rounding; the neck; the lid; the terminal on the lid. */
const R = 1.18;
const BH = 2.2;
const RR = 0.3;
const NR = 0.96;
const LID0 = 2.36;
const LID1 = 2.86;
const LR = 1.02;
const TR = 0.44;
const T1 = 3.24;
/** The label's band. */
const LZ0 = 0.5;
const LZ1 = 1.72;

/** A rounded cylinder (axis z, radius r, from z0 to z1, its edges rounded by rr) at a point relative to its axis. */
function rcyl(p: V3, r: number, z0: number, z1: number, rr: number): number {
  const q = Math.hypot(p[0], p[1]);
  const h = (z1 - z0) / 2;
  const dx = q - r + rr;
  const dz = Math.abs(p[2] - (z0 + z1) / 2) - h + rr;
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - rr;
}

/** The spice tins and the pepper mill along the shelf, either side and behind (x, y, radius, height, kind: 0 a tin,
 *  1 the mill). */
const TINS: [number, number, number, number, number][] = [
  [-3.1, 1.6, 0.62, 1.55, 0],
  [-2.05, 2.4, 0.55, 2.3, 1],
  [3.05, 1.5, 0.66, 1.35, 0],
  [4.15, 2.5, 0.5, 1.9, 0],
];

/** The parts' distances: 1 the glass (and the herb in it), 3 the lid, 4 the terminal, 6… the tins (their bodies 6 + 2i,
 *  their lids 7 + 2i). */
const D: number[] = new Array(16).fill(9);
function parts(p: V3): void {
  // (the jar only near it, each tin only near it: past a bound, the bound's distance stands in)
  const jb = Math.max(Math.hypot(p[0], p[1]) - Math.max(R, LR) - 0.1, Math.abs(p[2] - T1 / 2) - T1 / 2 - 0.1);
  if (jb > 0.2) D[1] = D[3] = D[4] = jb;
  else jarParts(p);
  tinParts(p);
}
function jarParts(p: V3): void {
  const body = rcyl(p, R, 0, BH, RR);
  const neck = rcyl(p, NR, 1.6, LID0 + 0.05, 0.05);
  D[1] = Math.min(body, neck);
  D[3] = rcyl(p, LR, LID0, LID1, 0.07);
  D[4] = rcyl(p, TR, LID1 - 0.05, T1, 0.05);
}
function tinParts(p: V3): void {
  TINS.forEach(([x, y, r, h, kind], i) => {
    const l: V3 = [p[0] - x, p[1] - y, p[2]];
    const tb = Math.max(Math.hypot(l[0], l[1]) - r * 1.1, Math.abs(l[2] - h / 2) - h / 2 - 0.15);
    if (tb > 0.2) {
      D[6 + 2 * i] = D[7 + 2 * i] = tb;
      return;
    }
    if (kind === 1) {
      // the mill: a turned body that waists in, its cap a knob
      const q = Math.hypot(l[0], l[1]);
      const rz = r * (0.82 + 0.18 * Math.cos((l[2] / h) * TAU * 0.9));
      D[6 + 2 * i] = Math.max(q - rz, -l[2], l[2] - h * 0.86);
      // (the knob squashed across: its distance scaled back so it never overstates)
      D[7 + 2 * i] = (Math.hypot(q * 1.1, l[2] - h * 0.92) - r * 0.52) / 1.1;
    } else {
      D[6 + 2 * i] = rcyl(l, r, 0, h * 0.84, 0.05);
      D[7 + 2 * i] = rcyl(l, r * 1.04, h * 0.8, h, 0.04);
    }
  });
}
const IDS = [1, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13];
function sdf(p: V3): number {
  parts(p);
  let m = 9;
  for (const i of IDS) m = Math.min(m, D[i]);
  return m;
}
function partAt(p: V3): number {
  parts(p);
  let m = 9;
  let id = 0;
  for (const i of IDS) {
    if (D[i] < m) {
      m = D[i];
      id = i;
    }
  }
  // the label is the glass's middle band
  if (id === 1 && p[2] > LZ0 && p[2] < LZ1 && Math.hypot(p[0], p[1]) > R - 0.05) return 2;
  return id;
}

// ——— the light ———

/** The glow's heart: the jar's middle, on the card. */
const HEART = CAM.proj([0, 0, 1.3]);
const L = keyLight({ x: HEART[0], y: HEART[1], col: '#8aff3a', reach: 250, dark: '#0c0818', fill: '#2a2650', hot: '#f0ffd0', rimCol: '#c8ff80' });
const GLOW = hex('#9cff4a');
/** The cupboard's faint fill (the night through the kitchen window far off): a blue-violet, so the dark goes violet
 *  against the green and the tins keep a little of their warm colours. */
const FILL = hex('#4a4488');

/** The herb's glow on a point outside the jar (world units), falling off with distance from its axis, facing it. */
function glowOn(p: V3, n: V3): number {
  const c: V3 = [0, 0, Math.min(2.2, Math.max(0.3, p[2]))];
  const d: V3 = [c[0] - p[0], c[1] - p[1], c[2] - p[2]];
  const l = Math.hypot(d[0], d[1], d[2]);
  return (Math.max(0, (n[0] * d[0] + n[1] * d[1] + n[2] * d[2]) / l) * 2.2) / (0.6 + l * l * 0.5);
}

// ——— the label's art ———

/** The battery wrap, painted flat once: its ground, OREGANO across the top, the charge meter (a case, four bars lit,
 *  the fifth filling), a bolt; read back as colour with a flag for what glows. */
function labelArt(): { w: number; h: number; d: Uint8ClampedArray } {
  const w = 480;
  const h = 200;
  const [cv, cx] = makeCanvas(w, h);
  cx.fillStyle = '#16261a';
  cx.fillRect(0, 0, w, h);
  // the wrap's bands: a lime stripe top and bottom
  cx.fillStyle = '#7ad83a';
  cx.fillRect(0, 8, w, 8);
  cx.fillRect(0, h - 16, w, 8);
  cx.fillStyle = '#f4ead0';
  cx.font = 'bold 40px "Lilita One", "Fredoka", sans-serif';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.fillText('OREGANO', w / 2, 46);
  // the charge meter: a cream case with its terminal nub, five bars inside, four lit
  const mx = w / 2 - 110;
  const my = 82;
  const mw = 200;
  const mh = 74;
  cx.lineWidth = 8;
  cx.strokeStyle = '#f4ead0';
  cx.lineJoin = 'round';
  cx.beginPath();
  cx.roundRect(mx, my, mw, mh, 10);
  cx.stroke();
  cx.fillStyle = '#f4ead0';
  cx.beginPath();
  cx.roundRect(mx + mw + 4, my + mh / 2 - 15, 14, 30, 4);
  cx.fill();
  for (let i = 0; i < 5; i++) {
    cx.fillStyle = i < 4 ? '#a8ff4a' : '#3a5a2a';
    cx.beginPath();
    cx.roundRect(mx + 12 + i * 36.5, my + 12, 30, mh - 24, 4);
    cx.fill();
  }
  // the bolt over the meter's last bars
  cx.save();
  cx.translate(mx + mw - 32, my + mh / 2);
  cx.fillStyle = '#ffffff';
  cx.strokeStyle = '#16261a';
  cx.lineWidth = 6;
  cx.beginPath();
  cx.moveTo(6, -40);
  cx.lineTo(-16, 6);
  cx.lineTo(-2, 6);
  cx.lineTo(-10, 40);
  cx.lineTo(16, -8);
  cx.lineTo(2, -8);
  cx.closePath();
  cx.stroke();
  cx.fill();
  cx.restore();
  const d = cx.getImageData(0, 0, w, h).data;
  cv.width = cv.height = 0;
  return { w, h, d };
}

// ——— the shading ———

/** Cell noise: the distances to the nearest and the second nearest of one jittered point a unit cell, and the
 *  nearest's id. */
function cells(x: number, y: number): [number, number, number] {
  const i0 = Math.floor(x);
  const j0 = Math.floor(y);
  let f1 = 9;
  let f2 = 9;
  let id = 0;
  for (let j = j0 - 1; j <= j0 + 1; j++) {
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      const px = i + hash(i, j * 3 + 1);
      const py = j + hash(i * 5 + 2, j);
      const dd = Math.hypot(x - px, y - py);
      if (dd < f1) {
        f2 = f1;
        f1 = dd;
        id = i * 7919 + j;
      } else if (dd < f2) f2 = dd;
    }
  }
  return [f1, f2, id];
}

/** The packed herb seen through the glass: dark olive flakes with the green glow between them, brightest where we look
 *  straight in, dimmer towards the jar's edges and its shoulder; the glass over it (a dark thick edge, a crisp window
 *  stripe down its left, a line along the shoulder). */
function shadeGlass(p: V3, n: V3, d: V3): RGB {
  const view: V3 = [-d[0], -d[1], -d[2]];
  const nv = Math.max(0, dot(n, view));
  const ang = Math.atan2(p[1], p[0]);
  const z = p[2];
  // the flakes: torn leaf bits packed against the glass (a cell noise: each cell a flake with its own olive, their
  // edges dark) in two sizes, big torn leaves in drifts among the fine crumble
  const big = fbm(ang * 1.8 + 2, z * 1.8, 2) > 0.55;
  const fs = big ? 7.5 : 13;
  const [f1, f2, fid] = cells(ang * R * fs + 0.6 * fbm(ang * 4, z * 4, 2), z * fs);
  // the glow shows through only where the flakes lie loose (in drifts), so it reads as light deep in the herb
  const loose = smooth(0.42, 0.62, fbm(ang * 2.5 + 7, z * 2.5, 3));
  const crack = smooth(0.08, 0.0, f2 - f1) * (0.25 + 0.75 * loose);
  const edge = smooth(0.22, 0.06, f2 - f1);
  const tone = hash(fid, 7);
  let leaf = lerp3(hex('#22400c'), hex('#a0c04a'), tone ** 0.9);
  // a stem now and then: a darker, browner flake
  if (hash(fid, 13) > 0.9) leaf = hex('#4a4418');
  leaf = mul3(leaf, 1 - 0.35 * edge);
  // the glow inside, strong in the middle of the jar and fading into the dark at the top
  // (a hot core where we look straight in, falling off fast to the packed edges, darker at the foot and the shoulder)
  const core = (0.12 + 1.05 * nv ** 1.7) * (1 - 0.5 * smooth(1.5, 2.4, z)) * (0.5 + 0.5 * smooth(0, 0.55, z));
  leaf = mul3(leaf, 0.5 + 1.15 * core);
  // the whole mass lit from within (the flakes translucent at their thin edges), the cracks hot
  let c = add3(leaf, GLOW, 0.55 * core + 1.1 * core * crack);
  c = add3(c, hex('#f0ffc8'), 0.5 * core ** 2 * crack);
  // the heart of it white-hot yellow-green
  c = add3(c, hex('#f8ffd0'), 0.55 * core ** 3);
  // a few flakes lit from behind glow through, lime
  if (hash(fid, 11) > 0.82) c = add3(c, GLOW, 0.45 * core * (1 - edge));
  // the glass: its thick wall dark at the edge, a crisp window stripe on the left, a thinner one on the right
  c = lerp3(c, hex('#061a0c'), smooth(0.5, 0.12, nv) * 0.95);
  c = add3(c, hex('#d8ffaa'), 1.2 * smooth(0.14, 0.06, nv) * smooth(0.0, 0.05, nv));
  const r = reflect(d, n);
  const stripe = Math.exp(-(((ang + 2.0) / 0.09) ** 2)) * (1 - smooth(1.95, 2.25, z)) * smooth(0.06, 0.2, z);
  c = add3(c, hex('#ffffff'), 1.5 * stripe);
  // a bright rim along the shoulder's curve and the base's
  c = add3(c, hex('#e8ffc8'), 0.9 * smooth(0.55, 0.85, Math.abs(n[2])) * (1 - smooth(0.0, 0.25, nv - 0.35)));
  c = add3(c, hex('#e8ffd8'), 0.5 * Math.exp(-(((ang + 1.0) / 0.035) ** 2)) * smooth(0.2, 0.4, z) * (1 - smooth(1.9, 2.2, z)));
  // the shoulder's curve catches the sparks over the lid
  c = add3(c, hex('#e0ffb0'), 0.8 * Math.max(0, r[2]) ** 6 * smooth(1.85, 2.0, z));
  return c;
}

function shadeLabel(p: V3, n: V3, d: V3, art: { w: number; h: number; d: Uint8ClampedArray }): RGB {
  const view: V3 = [-d[0], -d[1], -d[2]];
  const nv = Math.max(0, dot(n, view));
  const ang = Math.atan2(p[1], p[0]);
  // the art wraps the front, the plain wrap round the back
  const u = 0.5 + (ang + Math.PI / 2) / 2.5;
  const v = (LZ1 - p[2]) / (LZ1 - LZ0);
  let base: RGB = hex('#16261a');
  let glows = 0;
  if (u > 0 && u < 1) {
    const q = (Math.min(art.h - 1, Math.floor(v * art.h)) * art.w + Math.min(art.w - 1, Math.floor(u * art.w))) * 4;
    base = [art.d[q], art.d[q + 1], art.d[q + 2]];
    glows = base[1] > 150 && base[1] > base[0] + 50 ? 1 : 0;
  }
  // the wrap is lit by the shop's faint fill and the glow round its edges; the lit bars and stripes glow themselves
  const fill = 0.55 + 0.45 * nv;
  let c = mul3(base, fill * (glows ? 1.45 : 0.85));
  c = add3(c, GLOW, glows * 0.35);
  // its gloss: a crisp band down the left where it mirrors the room's last light
  c = add3(c, hex('#d8ffc0'), 0.35 * Math.exp(-(((ang + 2.15) / 0.06) ** 2)));
  // its edges in the glass's rim of glow
  c = add3(c, hex('#6aff3a'), 0.5 * smooth(0.3, 0.05, nv));
  // the paper's ends tucked: darker just inside the band's top and bottom
  c = mul3(c, 1 - 0.3 * smooth(LZ0 + 0.05, LZ0, p[2]) - 0.3 * smooth(LZ1 - 0.05, LZ1, p[2]));
  return c;
}

function shadeLid(id: number, p: V3, n0: V3, d: V3): RGB {
  const view: V3 = [-d[0], -d[1], -d[2]];
  const ang = Math.atan2(p[1], p[0]);
  // the knurled side: fine vertical ridges bend the normal
  let n = n0;
  if (id === 3 && Math.abs(n0[2]) < 0.6) n = norm(addV(n0, [-Math.sin(ang), Math.cos(ang), 0], 0.35 * Math.sin(ang * 90)));
  const r = reflect(d, n);
  // brushed steel (the lid) or brass (the terminal): the dark room in it, the glow below its lower edge, the sparks over
  // its top
  const metal: RGB = id === 4 ? hex('#d8a040') : hex('#8a96a0');
  let c: RGB = mul3(metal, 0.18);
  c = add3(c, mul3([metal[0] * GLOW[0], metal[1] * GLOW[1], metal[2] * GLOW[2]], 1 / 255), 1.3 * smooth(-0.05, -0.6, r[2]) + 0.5 * smooth(0.2, -0.3, n[2]) * smooth(LID0 + 0.25, LID0, p[2]));
  c = add3(c, hex('#e8ffc0'), 1.1 * smooth(0.6, 0.95, r[2]));
  c = add3(c, hex('#f8fff0'), 1.4 * Math.max(0, dot(r, norm([-0.5, -0.6, 0.6]))) ** 30);
  const nv = Math.max(0, dot(n, view));
  c = add3(c, hex('#9aff5a'), 0.35 * (1 - nv) ** 3);
  if (id === 3 && n0[2] > 0.6) {
    // its top: a turned face, rings in the steel
    c = mul3(c, 0.9 + 0.2 * Math.sin(Math.hypot(p[0], p[1]) * 40));
  }
  if (id === 3 && Math.abs(n0[2]) < 0.6) {
    // the knurling in steps of light and dark, a brushed highlight band down its left like the glass's stripe
    c = mul3(c, 0.72 + 0.4 * (Math.sin(ang * 90) > 0 ? 1 : 0));
    c = add3(c, hex('#f0fff0'), 0.9 * Math.exp(-(((ang + 2.0) / 0.1) ** 2)));
  }
  // the top edge's roll: a bright green rim where it turns up to the sparks
  if (id === 3) c = add3(c, hex('#c8ff80'), 1.1 * smooth(0.35, 0.6, n0[2]) * (1 - smooth(0.8, 0.95, n0[2])));
  // the brass terminal: its own warm body, a hot spark-lit cap
  if (id === 4) c = add3(c, hex('#c07a20'), 0.55 + 0.4 * Math.max(0, n0[2]));
  return c;
}

/** A tin or the mill: dark, its painted label a muted colour, rimmed green on the side facing the jar. */
function shadeTin(id: number, p: V3, n: V3, d: V3): RGB {
  const i = Math.floor((id - 6) / 2);
  const lid = (id - 6) % 2 === 1;
  const [x, y, , h, kind] = TINS[i];
  const view: V3 = [-d[0], -d[1], -d[2]];
  const nv = Math.max(0, dot(n, view));
  let alb: RGB;
  if (kind === 1) alb = lid ? hex('#6a3a20') : hex('#8a4a28');
  else if (lid) alb = hex('#a08050');
  else {
    // a band of colour round the tin's middle (paprika, turmeric, a blue), dark tin above and below
    const band = p[2] > h * 0.22 && p[2] < h * 0.62;
    alb = band ? hex(['#c8341e', '#e09a1a', '#b8481a', '#c02848'][i]) : hex('#8a6a48');
  }
  // the cupboard's warm fill on their fronts (their own warm colours against the green), dark to the far side
  let c = mul3([(alb[0] * FILL[0]) / 255, (alb[1] * FILL[1]) / 255, (alb[2] * FILL[2]) / 255], 0.55 + 0.45 * nv);
  // the printed bands keep their own warm colour (paprika, turmeric, rose): the card's warm against the lime
  if (!lid && kind === 0 && p[2] > h * 0.22 && p[2] < h * 0.62) c = add3(c, alb, 0.32 * (0.4 + 0.6 * nv));
  // the mill's varnish: a hard highlight down its body and on its knob, a dark core on its far side
  if (kind === 1) {
    c = add3(c, hex('#ffe8c8'), 0.8 * Math.max(0, dot(reflect(d, n), norm([0.5, -1, 0.7]))) ** 16);
    c = mul3(c, 0.55 + 0.45 * smooth(-0.6, 0.2, n[0]));
  }
  // the top lip catches the glow
  if (n[2] > 0.5) c = add3(c, hex('#b8ff7a'), 0.5 * glowOn(p, n));
  c = add3(c, [(alb[0] * GLOW[0]) / 200, (alb[1] * GLOW[1]) / 200, (alb[2] * GLOW[2]) / 200], 0.7 * glowOn(p, n));
  // the glow's rim on the edge facing the jar
  const to = norm([-x, -y, 0]);
  c = add3(c, hex('#9aff5a'), 0.9 * (1 - nv) ** 2.5 * Math.max(0, n[0] * to[0] + n[1] * to[1]));
  // metal tins take a hard sheen of the cupboard's cool violet (the window far off), never the jar's green: their own
  // cool against its lime
  if (kind === 0) {
    const rr = reflect(d, n);
    c = add3(c, hex('#c8c0ff'), 0.9 * Math.max(0, dot(rr, norm([-0.2 * Math.sign(x), -1, 0.9]))) ** 8);
    // a tall cool streak down each tin (a cylinder mirrors the window along its height), on its side away from the jar
    const sa = Math.atan2(n[1], n[0]) - Math.atan2(-1, 0.55 * Math.sign(x));
    c = add3(c, hex('#e0dcff'), 0.95 * Math.exp(-((Math.atan2(Math.sin(sa), Math.cos(sa)) / 0.07) ** 2)) * (1 - Math.abs(n[2])));
    c = add3(c, hex('#8a80e0'), 0.55 * (1 - nv) ** 2 * Math.max(0, -(n[0] * to[0] + n[1] * to[1])));
  }
  return c;
}

function inkW(a: number, b: number): number {
  const hero = (i: number): boolean => i >= 1 && i <= 4;
  if (!a || !b) return hero(a || b) ? 3.8 : 2.8;
  if (hero(a) && hero(b)) return 1.6;
  if (hero(a) || hero(b)) return 2.6;
  return 1.3;
}

function paintJar(ctx: Ctx): void {
  const art = labelArt();
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 4, 16, 0.003, 100);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    const id = partAt(p);
    const n = normalAt(sdf, p);
    let c: RGB;
    if (id === 1) c = shadeGlass(p, n, d);
    else if (id === 2) c = shadeLabel(p, n, d, art);
    else if (id === 3 || id === 4) c = shadeLid(id, p, n, d);
    else c = shadeTin(id, p, n, d);
    return { id, c };
  };
  traceSolid(ctx, { x: 0, y: 20, w: W, h: 262 }, 2, sample, inkW, hex(INK), 90);
}

// ——— the cupboard ———

const SHELF_BACK = CAM.proj([0, 3.2, 0])[1];
const SHELF_FRONT = CAM.proj([0, -1.6, 0])[1];
/** The shelf above: its underside's front edge on the card. */
const UPPER = 22;

/** Wood (a warm albedo) under the jar's green light and the cupboard's faint violet fill: lit near the jar, its own warm
 *  brown in between, violet in the dark. */
function woodLit(alb: RGB, g: number): RGB {
  return [alb[0] * (FILL[0] / 255 + (GLOW[0] / 255) * g), alb[1] * (FILL[1] / 255 + (GLOW[1] / 255) * g), alb[2] * (FILL[2] / 255 + (GLOW[2] / 255) * g)];
}

function backPx(x: number, y: number, o: Float32Array): void {
  const dx = x - HEART[0];
  if (y < UPPER) {
    // the shelf above: its underside, lit from below near the jar, its front edge's dark line
    const g = 1.4 * Math.exp(-((dx / 170) ** 2)) * smooth(4, UPPER, y);
    let c = woodLit(mul3(hex('#8a5a40'), 0.85 + 0.3 * fbm(x * 0.03, y * 0.4, 2)), g);
    if (y > UPPER - 2) c = mul3(c, 0.25);
    put(o, c);
    return;
  }
  if (y < SHELF_BACK) {
    // the cupboard's back boards: dark stained pine, vertical, each with its grain; their seams dark, the lip on the
    // jar's side of each seam lit; brightest in a band behind the jar, falling off up and away
    const bw = 44;
    const bx = (x + 12) / bw;
    const bi = Math.floor(bx);
    const f = bx - bi;
    let alb = lerp3(hex('#6a4430'), hex('#7a5038'), hash(bi, 5));
    alb = mul3(alb, 0.78 + 0.4 * fbm(x * 0.18 + bi * 3, y * 0.012, 3));
    const dd = Math.hypot(dx, (y - HEART[1]) * 1.1);
    let g = 0.95 * Math.exp(-((dd / 125) ** 2)) + 0.12 * Math.exp(-((dd / 260) ** 2));
    // the shadow under the shelf above
    g *= 1 - 0.6 * smooth(UPPER + 30, UPPER, y);
    let c = woodLit(alb, g);
    // the boards' grain: fine dark lines down each board, wandering
    const gl = (x + 12) / 7 + 1.6 * fbm(bi * 5.3, y * 0.015, 2);
    const gf = gl - Math.floor(gl);
    c = mul3(c, 1 - 0.3 * smooth(0, 0.12, gf) * smooth(0.36, 0.2, gf));
    const facing = (bi * bw - 12 < HEART[0]) === f > 0.5;
    if (f < 0.035 || f > 0.965) c = mul3(c, 0.3);
    else if (f < 0.07 && !facing) c = add3(c, GLOW, 0.35 * g);
    else if (f > 0.93 && facing) c = add3(c, GLOW, 0.35 * g);
    put(o, c);
    return;
  }
  if (y < SHELF_FRONT) {
    // the shelf's top: old waxed wood, its grain across, the glow's pool on it round the jar with a crisp edge
    const z = (y - SHELF_BACK) / (SHELF_FRONT - SHELF_BACK);
    const alb = mul3(hex('#7a5038'), 0.7 + 0.5 * fbm(x * 0.012, (y - SHELF_BACK) * 0.8 / (0.4 + z), 3));
    const pe = Math.hypot(dx / (128 + 30 * z), (y - SHELF_BACK - (SHELF_FRONT - SHELF_BACK) * 0.6) / 16);
    const g = 0.15 + 1.6 * (1 - smooth(0.86, 0.96, pe)) + 0.35 * Math.exp(-((dx / 200) ** 2));
    let c = woodLit(alb, g);
    // its grain across, fine dark lines bunching with the perspective
    const gl = ((y - SHELF_BACK) * 0.7) / (0.4 + z) + 2.2 * fbm(x * 0.006 + 3, y * 0.03, 2);
    const gf = gl - Math.floor(gl);
    c = mul3(c, 1 - 0.35 * smooth(0, 0.1, gf) * smooth(0.3, 0.15, gf));
    put(o, c);
    return;
  }
  // the shelf's front edge: a lit lip (its green line), then the board's face, warm wood in the dark
  const t = (y - SHELF_FRONT) / (H - SHELF_FRONT);
  const alb = mul3(hex('#8a5838'), 0.8 + 0.3 * fbm(x * 0.05, y * 0.3, 2));
  let c = woodLit(alb, (0.9 * Math.exp(-((dx / 200) ** 2)) + 0.2) * (1 - smooth(0, 1, t) * 0.7));
  if (y < SHELF_FRONT + 1.8) c = add3(c, hex('#c8ff90'), 0.7 * Math.exp(-((dx / 200) ** 2)));
  // the plank's face: its grain along it
  const fg = (y - SHELF_FRONT) / 2.6 + 1.8 * fbm(x * 0.006 + 8, y * 0.05, 2);
  const ff = fg - Math.floor(fg);
  c = mul3(c, 1 - 0.3 * smooth(0, 0.12, ff) * smooth(0.36, 0.2, ff));
  put(o, c);
}

/** The jar's and the tins' contacts on the shelf (the jar's glow pool round its foot, a tight dark line under it). */
function shadows(ctx: Ctx): void {
  const [jx, jy] = CAM.proj([0, 0, 0]);
  ctx.save();
  ctx.fillStyle = rgba('#020a04', 0.92);
  ctx.beginPath();
  ctx.ellipse(jx, jy + 1.5, 86, 7.5, 0, 0, TAU);
  ctx.fill();
  for (const [x, y, r] of TINS) {
    const [tx, ty] = CAM.proj([x, y, 0]);
    const k = CAM.proj([x + r, y, 0])[0] - tx;
    // each tin's shadow thrown away from the jar
    ctx.fillStyle = rgba('#020a04', 0.85);
    ctx.beginPath();
    ctx.ellipse(tx + Math.sign(x) * k * 0.6, ty + 1, k * 1.5, 4.5, 0, 0, TAU);
    ctx.fill();
    L.contact(ctx, tx, ty + 0.5, k * 1.05, 2.4, 1);
  }
  ctx.restore();
}

// ——— the glow and the sparks ———

/** The glow round the jar: a green haze and bloom (added), strongest round its middle. */
function glow(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, HEART[0], HEART[1], 230, '#4aff2a', 0.09, 0.9);
  ctx.restore();
}

/** The fizz off the lid: forked green sparks crackling out from its rim and the terminal (a lime body, a white core),
 *  crisp dots flung out. */
function sparks(ctx: Ctx): void {
  const top = CAM.proj([0, 0, T1]);
  const rimL = CAM.proj([-LR, 0, LID1]);
  const rimR = CAM.proj([LR, 0, LID1]);
  const bolt = (x0: number, y0: number, ang: number, len: number, seed: number, w: number): void => {
    const pts: [number, number][] = [[x0, y0]];
    let x = x0;
    let y = y0;
    const n = 6;
    for (let i = 1; i <= n; i++) {
      // a zigzag: each step kinks hard the other way, so it reads as a spark and never as a twig
      const a = ang + (i % 2 ? 0.75 : -0.75) * (0.6 + 0.6 * hash(seed, i));
      x += Math.cos(a) * (len / n);
      y += Math.sin(a) * (len / n);
      pts.push([x, y]);
    }
    const path = (): void => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (const [px, py] of pts) ctx.lineTo(px, py);
    };
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // a glow round it (added), then its ink, its lime body and its white core
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#5aff2a', 0.28);
    ctx.lineWidth = w * 3.4;
    path();
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = rgba('#0a2a0e', 0.95);
    ctx.lineWidth = w + 3.2;
    path();
    ctx.stroke();
    ctx.strokeStyle = '#7aff3a';
    ctx.lineWidth = w;
    path();
    ctx.stroke();
    ctx.strokeStyle = '#fbfff0';
    ctx.lineWidth = w * 0.6;
    path();
    ctx.stroke();
    // a fork off its middle
    const [mx, my] = pts[3];
    const fa = ang + (hash(seed, 9) > 0.5 ? 0.8 : -0.8);
    ctx.strokeStyle = '#7aff3a';
    ctx.lineWidth = w * 0.6;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + Math.cos(fa) * len * 0.22, my + Math.sin(fa) * len * 0.22);
    ctx.lineTo(mx + Math.cos(fa - 0.4) * len * 0.36, my + Math.sin(fa - 0.4) * len * 0.36);
    ctx.stroke();
  };
  ctx.save();
  bolt(top[0] + 1, top[1] - 3, -1.62, 22, 1, 6.6);
  bolt(top[0] - 8, top[1] - 1, -2.55, 44, 2, 6.2);
  bolt(top[0] + 10, top[1] - 1, -0.6, 44, 3, 6.2);
  bolt(rimL[0] + 4, rimL[1] - 2, -2.95, 50, 4, 6);
  bolt(rimR[0] - 4, rimR[1] - 2, -0.2, 50, 5, 6);
  // a burst at the terminal where they spring from
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, top[0], top[1] - 3, 34, '#c8ff7a', 0.6, 0.8);
  ctx.restore();
  // flung sparks: crisp dots and little stars
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI * (0.08 + 0.84 * hash(i, 31));
    const r = 30 + 30 * hash(i, 32);
    const x = top[0] + Math.cos(a) * r * 1.35;
    const y = top[1] + 6 + Math.sin(a) * r * 0.75;
    const s = 1.6 + 2.2 * hash(i, 33);
    ctx.fillStyle = rgba('#0a2a0e', 0.85);
    ctx.beginPath();
    ctx.arc(x, y, s + 1.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = hash(i, 34) > 0.5 ? '#c8ff7a' : '#7aff3a';
    ctx.beginPath();
    ctx.arc(x, y, s, 0, TAU);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, top[0], top[1] - 14, 80, '#6aff3a', 0.3, 0.8);
  ctx.restore();
}

// ——— the layers ———

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
  L.surround(ctx, 0.95);
  shadows(ctx);
}

export const DRIED_CARD: CardSceneSpec = {
  id: 'dried',
  frame: 'window',
  motion: 'still',
  focus: { x: 276, y: 150, r: 104 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'jar', draw: (ctx) => paintJar(ctx) },
    { id: 'glow', draw: (ctx) => glow(ctx) },
    { id: 'sparks', draw: (ctx) => sparks(ctx) },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.15, cool: 0.3, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.6, 0.42),
};

registerCardScene(DRIED_CARD);
