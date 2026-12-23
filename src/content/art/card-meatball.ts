// Meatball Mortar's card (Rare: a still and one idle beat; the feet budget re-gate's MM5, the pod; painted in Rare batch
// 28, 2026-12-17). The card lobs a meatball every few seconds that blasts the feet where it lands, so: in a Victorian
// glasshouse at night a giant squirting-cucumber pod has burst at its tip, hot red inside, and fired a meatball high in
// a spray of sauce, the meatball and its drops on a clear lobbing arc (the mortar); low on the same vine the next pod is
// swelling, its seams already glowing. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the pod's red-hot inside, at its torn mouth. It shines
// out through the skin near the tip and the cracks running back from it, lights the spray and the meatball from below,
// and the undersides of the big leaves round it; the glasshouse falls away to blue-green dark under its panes, the
// ironwork only a faint rim. The pod is painted pixel by pixel (a ribbed, warty tube round its axis, its skin lit from
// within), the meatball texel by texel as mince, every drop of the spray a crisp drop with an ink edge, a rim and a
// glint.
//
// Far to near: the glasshouse, the palms, the leaves behind, the vine and the next pod, the pod and its mouth, the
// leaves in front, the spray (still); the meatball (a sprite). Live: the meatball flies on out of the picture, the pod
// glows up and fires it again (top: the flash at the mouth, a fresh burst of drops, the next pod's seams).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { softly } from '../../art/scene/paint';
import { RARE_BUDGET, type RareAmbient, ambientMotes, flash, rareLive } from '../../art/scene/rare';
import { pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#06100e';

/** The pod's torn mouth (card units): where the meatball leaves, and the one light. */
const MO: [number, number] = [346, 142];
const L = keyLight({ x: MO[0], y: MO[1], col: '#ff3a16', reach: 230, dark: '#020d0e', fill: '#0e3a3c', hot: '#fff2c8', rimCol: '#ff9a60' });

/** The pod: its axis (towards the mouth), across it, half its length and its fattest half-width, and where along the
 *  axis (−1 the stalk … 1 the tip) it is torn open. */
const ANG = -0.62;
const UX = Math.cos(ANG);
const UY = Math.sin(ANG);
const VX = -UY;
const VY = UX;
const PA = 158;
const PB = 74;
const S_OPEN = 0.9;
const PC: [number, number] = [MO[0] - S_OPEN * PA * UX, MO[1] - S_OPEN * PA * UY];
/** The opening's half-depth along the axis (it tips towards us a little, so we see into it). */
const E_OPEN = 22;

/** The lob: the meatball's path from the mouth, P(t) = MO + V t + (0, G t² / 2); it is at t = 1 in the still. */
const V: [number, number] = [90, -300];
const G = 500;
const arc = (t: number): [number, number] => [MO[0] + V[0] * t, MO[1] + V[1] * t + (G * t * t) / 2];
const arcDir = (t: number): [number, number] => {
  const dx = V[0];
  const dy = V[1] + G * t;
  const l = Math.hypot(dx, dy);
  return [dx / l, dy / l];
};
const BALL = { x: arc(1)[0], y: arc(1)[1], r: 35 };

/** The next pod, low on the vine at the right, swelling. */
const NEXT = { x: 482, y: 236, a: 54, b: 29, ang: -0.62 };

// ——— noise ———

function hash(i: number, j: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function vnoise(x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, oct = 4): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let o = 0; o < oct; o++) {
    s += a * vnoise(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s / (1 - 0.5 ** oct);
}

const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
type RGB = [number, number, number];
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const norm3 = (v: [number, number, number]): [number, number, number] => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
/** A soft shoulder for bright values (so a hot light rolls off to white rather than clipping). */
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…255, alpha 0…1); the result is laid over what's painted. */
function pixels(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, px: (x: number, y: number, out: Float32Array) => void): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const I0 = Math.floor(m.e + box.x * k);
  const J0 = Math.floor(m.f + box.y * k);
  const NI = Math.ceil(box.w * k) + 2;
  const NJ = Math.ceil(box.h * k) + 2;
  const [cv, cx] = makeCanvas(NI, NJ);
  const img = cx.createImageData(NI, NJ);
  const d = img.data;
  const out = new Float32Array(4);
  for (let j = 0; j < NJ; j++) {
    const y = (J0 + j + 0.5 - m.f) / k;
    for (let i = 0; i < NI; i++) {
      const x = (I0 + i + 0.5 - m.e) / k;
      out[3] = 0;
      px(x, y, out);
      if (out[3] <= 0) continue;
      const q = (j * NI + i) * 4;
      d[q] = out[0];
      d[q + 1] = out[1];
      d[q + 2] = out[2];
      d[q + 3] = Math.min(1, out[3]) * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

/** The light reaching (x, y) from the burst (0…1): an inverse-square-ish falloff from the mouth. */
const glowAtPt = (x: number, y: number, reach = 150): number => 1 / (1 + (Math.hypot(x - MO[0], y - MO[1]) / reach) ** 2);

// ——— the glasshouse ———

/** The end of a palm house seen from inside: a fan of glazing bars radiating from below the picture, crossed by curved
 *  iron ribs; the panes deep blue-green with the night beyond, a little condensation; the ironwork nearly black, a
 *  faint rim on the edges that face the burst. */
const FAN: [number, number] = [292, 470];
const RIBS = [236, 300, 372, 452];
function glasshouse(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, (x, y, o) => {
    const dx = x - FAN[0];
    const dy = y - FAN[1];
    const rho = Math.hypot(dx, dy);
    const th = Math.atan2(dy, dx);
    // the night through the glass: blue-green, a touch lighter low down (a lit town's haze far off), mottled by the
    // condensation and the panes' own tints
    const pane = Math.floor(th / 0.105) * 7 + Math.floor(rho / 70);
    const tint = 0.88 + hash(pane, 3) * 0.24;
    const cond = 0.85 + 0.3 * fbm(x * 0.05, y * 0.07, 3);
    let r = (10 + 8 * (y / H)) * tint * cond;
    let g = (38 + 22 * (y / H)) * tint * cond;
    let b = (44 + 18 * (y / H)) * tint * cond;
    // a faint diagonal sheen on the glass
    const sheen = Math.max(0, Math.sin((x - y * 0.6) * 0.03 + hash(pane, 9) * 6)) ** 8 * 0.35;
    r += 10 * sheen;
    g += 28 * sheen;
    b += 30 * sheen;
    // the sky a little lighter behind the meatball (a haze over the town), so it stands off the glass
    const haze = Math.exp(-((x - 468) ** 2 + (y - 84) ** 2) / (2 * 70 * 70));
    r += 14 * haze;
    g += 34 * haze;
    b += 40 * haze;
    // stars, few and faint, through the upper panes
    if (hash(Math.floor(x), Math.floor(y)) > 0.9985 && y < 150) {
      r += 60;
      g += 80;
      b += 90;
    }
    // the ironwork: radial glazing bars, every pane, and the heavy curved ribs
    const bth = (((th / 0.105) % 1) + 1) % 1;
    const dBar = Math.min(bth, 1 - bth) * 0.105 * rho;
    let iron = 1 - smooth(1.1, 2.1, dBar);
    let side = Math.sign(bth - 0.5) * -1;
    for (const rr of RIBS) {
      const dr = Math.abs(rho - rr);
      const ir = 1 - smooth(2.4, 3.6, dr);
      if (ir > iron) {
        iron = ir;
        side = Math.sign(rr - rho);
      }
    }
    if (iron > 0) {
      // the iron, nearly black, with a faint rim: warm on the edge facing the burst, cool on the far one
      const lit = glowAtPt(x, y, 180);
      const tx = MO[0] - x;
      const ty = MO[1] - y;
      const facing = side * ((tx * -dx + ty * -dy) / ((Math.hypot(tx, ty) || 1) * (rho || 1)));
      const edge = smooth(0.35, 0.9, iron) * (1 - smooth(0.9, 1, iron));
      const warm = edge * smooth(-0.2, 0.6, facing) * (0.25 + 1.3 * lit);
      const cool = edge * 0.25;
      const ir: RGB = [6 + 140 * warm + 20 * cool, 12 + 40 * warm + 60 * cool, 14 + 20 * warm + 64 * cool];
      r = r * (1 - iron) + ir[0] * iron;
      g = g * (1 - iron) + ir[1] * iron;
      b = b * (1 - iron) + ir[2] * iron;
    }
    o[0] = r;
    o[1] = g;
    o[2] = b;
    o[3] = 1;
  });
}

/** The palms and ferns along the glass, far off: dark fronds against the panes, a faint cool rim. */
function palms(ctx: Ctx): void {
  const frond = (x0: number, y0: number, len: number, ang: number, bend: number, k: number) => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const a = ang + bend * t;
      const p = pts[i - 1] ?? [x0, y0];
      pts.push(i ? [p[0] + Math.cos(a) * len / 12, p[1] + Math.sin(a) * len / 12] : [x0, y0]);
    }
    ctx.strokeStyle = '#03100f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    // its leaflets, both sides, shorter to the tip
    ctx.fillStyle = '#041413';
    for (let i = 1; i < pts.length; i++) {
      const t = i / 12;
      const [x, y] = pts[i];
      const a = ang + bend * t;
      for (const s of [-1, 1]) {
        const la = a + s * (1.0 + 0.2 * hash(i, k));
        const ll = (1 - t * 0.7) * len * 0.32;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + Math.cos(la) * ll * 0.5 + Math.cos(a) * 4, y + Math.sin(la) * ll * 0.5 + 6, x + Math.cos(la + s * 0.5) * ll, y + Math.sin(la + s * 0.5) * ll + 8);
        ctx.quadraticCurveTo(x + Math.cos(la) * ll * 0.45, y + Math.sin(la) * ll * 0.45 + 2, x, y);
        ctx.fill();
      }
    }
  };
  // a palm at the left, its crown against the upper panes; ferns low at the right
  ctx.save();
  ctx.fillStyle = '#041211';
  ctx.beginPath();
  ctx.moveTo(52, 300);
  ctx.bezierCurveTo(58, 220, 66, 160, 72, 96);
  ctx.lineTo(80, 96);
  ctx.bezierCurveTo(76, 160, 72, 230, 70, 300);
  ctx.fill();
  for (let i = 0; i < 7; i++) frond(76, 98, 90 + hash(i, 1) * 40, -2.9 + i * 0.5, 0.8 - i * 0.12, i);
  for (let i = 0; i < 6; i++) frond(540, 250, 70 + hash(i, 2) * 30, -2.5 + i * 0.32, -0.7 + i * 0.05, i + 20);
  ctx.restore();
}

// ——— the leaves ———

interface Leaf {
  x: number;
  y: number;
  /** its radius, its turn (where its tip points), how it tilts to the light (its plane's normal) */
  R: number;
  rot: number;
  n: [number, number, number];
  /** the underside showing (paler, hairy, its veins raised), or the top (dark, glossy) */
  under: boolean;
  /** how far in front of the scene's plane it sits (towards us: + z) */
  z: number;
}

/** A cucumber leaf's lobes: each tip's angle from the leaf's tip and its length (the middle lobe longest). */
const LOBES: [number, number][] = [
  [0, 1],
  [-1.05, 0.9],
  [1.05, 0.9],
  [-2.05, 0.72],
  [2.05, 0.72],
];
/** A cucumber leaf's outline (ρ/R at α from its tip): five angular lobes with shallow sinuses, a notch at the stalk,
 *  the edge finely toothed. */
const leafEdge = (a: number): number => {
  let r = 0;
  for (const [la, len] of LOBES) {
    const t = Math.max(0, 1 - Math.abs(a - la) / 0.72);
    r = Math.max(r, len * (0.74 + 0.26 * t ** 1.2));
  }
  const notch = 1 - 0.7 * smooth(2.45, 3.14, Math.abs(a));
  const teeth = 1 - 0.04 * Math.abs(((a * 30) % 2) - 1);
  return Math.max(0.12, r * notch * teeth);
};

/** A leaf pixel by pixel: cupped, its main veins running from the stalk's joint to the lobes' tips, the fine ones
 *  branching off them; grooved on top, raised on the underside; lit by the burst on the side facing it (the undersides
 *  pale, glowing red), the rest in the cool dark, a rim on the edges that face the burst, an ink edge. */
function leafPx(lf: Leaf): (x: number, y: number, o: Float32Array) => void {
  const c = Math.cos(-lf.rot);
  const s = Math.sin(-lf.rot);
  const cr = Math.cos(lf.rot);
  const sr = Math.sin(lf.rot);
  const top: RGB = hex('#2a5626');
  const under: RGB = hex('#8eaa86');
  return (x, y, o) => {
    const dx = x - lf.x;
    const dy = y - lf.y;
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c;
    const rho = Math.hypot(lx, ly) / lf.R;
    const a = Math.atan2(ly, lx);
    const e = leafEdge(a);
    if (rho > e + 0.02) return;
    // the nearest main vein, and where the point is along and across it
    let best = 1e9;
    let along = 0;
    let across = 0;
    for (const [la] of LOBES) {
      const al = rho * Math.cos(a - la);
      const ac = rho * Math.sin(a - la);
      const d = al > 0 ? Math.abs(ac) : rho;
      if (d < best) {
        best = d;
        along = al;
        across = ac;
      }
    }
    const vw = (1.7 * (1 - rho * 0.8) + 0.5) / lf.R;
    const vein = (1 - smooth(vw * 0.6, vw * 1.3, best)) * smooth(0.03, 0.08, rho);
    // the fine veins: branching off the main one towards the edge, a net between
    const br = Math.abs(((along * 7 - Math.abs(across) * 6) % 1) + 1) % 1;
    const fine = (1 - smooth(0.04, 0.12, Math.min(br, 1 - br))) * smooth(0.02, 0.06, Math.abs(across)) * smooth(0.1, 0.3, rho) * 0.7;
    const net = (1 - smooth(0.03, 0.08, Math.abs(Math.sin(lx * 0.9) * Math.sin(ly * 0.9)))) * 0.15;
    // its form: cupped (the blade tilting out towards the edge), puckered between the veins, the edge curled
    const pucker = (fbm(lx * 0.09, ly * 0.09, 3) - 0.5) * 0.5;
    const cup = 0.5 * rho + 0.4 * smooth(e * 0.8, e, rho);
    const ox = (lx / (rho * lf.R || 1)) * cup;
    const oy = (ly / (rho * lf.R || 1)) * cup;
    const gx = ox + pucker * 0.6 + (lf.under ? -1 : 1) * Math.sign(across) * vein * 0.3;
    const gy = oy - pucker * 0.4;
    const n = norm3([lf.n[0] + (gx * cr - gy * sr) * 0.8, lf.n[1] + (gx * sr + gy * cr) * 0.8, lf.n[2]]);
    // the light from the burst (in front of the picture a little, so lit faces turn to us)
    const Lx = MO[0] - x;
    const Ly = MO[1] - y;
    const Lz = 40 - lf.z;
    const ll = Math.hypot(Lx, Ly, Lz);
    const fall = 1 / (1 + (ll / (lf.under ? 62 : 130)) ** 2);
    const nd = (n[0] * Lx + n[1] * Ly + n[2] * Lz) / ll;
    const dif = smooth(0, 0.5, nd) * (0.4 + 0.6 * nd) * fall;
    let col = lf.under ? under : top;
    // veins: grooved and darker on top, raised and paler on the underside
    col = lerp3(col, lf.under ? hex('#e4f0d4') : hex('#4e7e3a'), vein * 0.85 + fine * 0.5 + net);
    col = lerp3(col, lf.under ? hex('#7a9a70') : hex('#183616'), smooth(0.55, 0.9, fbm(lx * 0.06 + 7, ly * 0.06, 2)) * 0.35);
    // the edge curling: darker just inside it
    col = lerp3(col, hex('#102a12'), smooth(e * 0.82, e, rho) * 0.35);
    const amb = 0.13 + 0.12 * Math.max(0, -n[1]);
    const kd = lf.under ? 4.2 : 1.4;
    let R = col[0] * amb * 0.6 + col[0] * dif * kd;
    let Gc = col[1] * amb * 1.0 + col[1] * dif * kd * 0.38;
    let B = col[2] * amb * 1.15 + col[2] * dif * kd * 0.2;
    // a sheen on the lit top: a little gloss
    if (!lf.under) {
      const sp = Math.pow(Math.max(0, nd), 12) * fall * 0.9;
      R += 200 * sp;
      Gc += 120 * sp;
      B += 60 * sp;
    }
    // a rim on the edges facing the burst, and a cool one on the others
    const fx = Math.cos(a + lf.rot);
    const fy = Math.sin(a + lf.rot);
    const facing = (fx * Lx + fy * Ly) / (Math.hypot(Lx, Ly) || 1);
    const ink = smooth(e - 0.03, e - 0.004, rho);
    const band = smooth(e - 0.075, e - 0.035, rho) * (1 - ink);
    const rim = band * smooth(0.1, 0.8, facing) * (0.12 + fall * 2.6);
    const cool = band * smooth(0.2, -0.6, facing) * 0.3;
    R += 255 * rim + 20 * cool;
    Gc += 110 * rim + 90 * cool;
    B += 60 * rim + 90 * cool;
    o[0] = tone(R * (1 - ink) + 4 * ink);
    o[1] = tone(Gc * (1 - ink) + 12 * ink);
    o[2] = tone(B * (1 - ink) + 10 * ink);
    o[3] = 1 - smooth(e - 0.002, e + 0.015, rho);
  };
}
const leafBox = (lf: Leaf) => ({ x: lf.x - lf.R * 1.05, y: lf.y - lf.R * 1.05, w: lf.R * 2.1, h: lf.R * 2.1 });

/** The leaves behind the pod and its vine: a big one at the left, the burst lighting its right edge; one high over the
 *  pod whose underside the burst lights from below; one low at the right behind the next pod. */
const BACK_LEAVES: Leaf[] = [
  { x: 96, y: 150, R: 84, rot: -2.0, n: [0.3, -0.2, 0.93], under: false, z: -60 },
  { x: 236, y: 76, R: 60, rot: 2.4, n: [0.25, 0.8, 0.55], under: true, z: -10 },
  { x: 520, y: 250, R: 72, rot: -0.4, n: [-0.4, -0.35, 0.85], under: false, z: -50 },
];
/** The leaves in front: one whose underside curls up at the pod's right, lit red from the mouth; one low in the middle,
 *  cut by the bottom edge, in the dark. */
const FRONT_LEAVES: Leaf[] = [
  { x: 402, y: 236, R: 46, rot: 0.3, n: [-0.6, -0.5, 0.62], under: true, z: 30 },
  { x: 236, y: 300, R: 64, rot: -1.6, n: [0.3, -0.5, 0.8], under: false, z: 40 },
];

function leaves(ctx: Ctx, set: Leaf[]): void {
  for (const lf of set) pixels(ctx, leafBox(lf), leafPx(lf));
}

// ——— the vine ———

/** The vine: a thick, hairy stem up from the bed to the pod's stalk, a branch to the next pod, tendrils curling off. */
function vine(ctx: Ctx): void {
  const stalk: [number, number] = [PC[0] - PA * 0.9 * UX, PC[1] - PA * 0.9 * UY];
  const stem = (pts: [number, number][], w: number) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [lw, col] of [[w + 2.4, INK], [w, '#2e5428'], [w * 0.35, '#5a8a44']] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
      ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
      ctx.stroke();
    }
  };
  ctx.save();
  // the branch to the next pod, from under the big pod across the bed
  stem([[250, 310], [330, 280], [400, 262], [NEXT.x - NEXT.a * 0.8 * Math.cos(NEXT.ang), NEXT.y - NEXT.a * 0.8 * Math.sin(NEXT.ang)]], 7);
  // the main stem to the pod's stalk
  stem([[120, 312], [130, 296], stalk], 10);
  // tendrils: thin springs curling off the stems
  const tendril = (x: number, y: number, ang: number, len: number, turns: number) => {
    ctx.strokeStyle = '#4a7a3a';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    let px = x;
    let py = y;
    let a = ang;
    const n = 40;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      a += (t > 0.45 ? turns * TAU * 2.2 : 0.2) / n;
      const step = (len / n) * (t > 0.45 ? 1 - (t - 0.45) * 1.1 : 1);
      px += Math.cos(a) * step;
      py += Math.sin(a) * step;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  };
  tendril(360, 274, -1.6, 70, 1.2);
  tendril(424, 262, -1.2, 56, -1.1);
  tendril(138, 290, -2.4, 60, 1);
  ctx.restore();
}

// ——— the pods ———

/** The pod's half-width at s along it (−1 the stalk … 1 the tip): fat and blunt, a gherkin. */
const prof = (s: number): number => {
  const q = s < 0.08 ? (s - 0.08) / 1.08 : (s - 0.08) / 1.0;
  const a = Math.abs(q);
  return a >= 1 ? 0 : PB * Math.sqrt(1 - a ** 2.8);
};
const profSlope = (s: number): number => (prof(s + 0.01) - prof(s - 0.01)) / 0.02 / PA;

/** The cracks splitting the skin back from the torn mouth: where across it each runs (−1…1), how far back it reaches. */
const CRACKS: [number, number][] = [
  [-0.62, 0.38],
  [-0.12, 0.1],
  [0.3, 0.3],
  [0.7, 0.48],
];
/** (a zigzag: straight runs between kinks, as split skin tears) */
const crackW = (k: number, s: number): number => {
  const z = s * 9 + k * 1.7;
  const f = z - Math.floor(z);
  const kink = (hash(Math.floor(z), k + 30) - 0.5) * 0.16;
  const next = (hash(Math.floor(z) + 1, k + 30) - 0.5) * 0.16;
  return CRACKS[k][0] + kink + (next - kink) * f;
};

/** How far the mouth's far rim reaches up the axis at w across (the opening's ellipse, its torn edge jagged). */
const openAt = (w: number): number => {
  const e = Math.sqrt(Math.max(0, 1 - w * w));
  const jag = 1 + 0.25 * Math.abs(((w * 6.5 + 7) % 2) - 1);
  return S_OPEN + ((E_OPEN * e) / PA) * jag;
};

/** The pod pixel by pixel: a ribbed, warty tube round its axis; its skin a bristly grey-green; the burst inside it
 *  glowing out through the thin skin near the tip and the cracks; its upper side lit by the glow spilling from the
 *  mouth, a hard terminator, the far side in the cool dark with a teal rim from the panes. */
function podPx(x: number, y: number, o: Float32Array): void {
  const dx = x - PC[0];
  const dy = y - PC[1];
  const s = (dx * UX + dy * UY) / PA;
  const d = dx * VX + dy * VY;
  const r = prof(s);
  if (r <= 0.5) return;
  const w = d / r;
  if (Math.abs(w) > 1.02) return;
  if (s > openAt(Math.max(-1, Math.min(1, w)))) return;
  const wc = Math.max(-1, Math.min(1, w));
  const nz0 = Math.sqrt(Math.max(0, 1 - wc * wc));
  // round the tube: phi the angle round it (0 facing us)
  const phi = Math.asin(wc);
  // the ribs along it (ten, shallow) and the warts between, bristle-tipped
  const rib = Math.cos(phi * 10 + 0.6);
  const along = s * PA;
  // the warts: small domes in staggered rows round the tube (a gherkin's), each its own size
  const row = Math.floor(along / 10);
  const pc = phi / 0.24 + (row % 2) * 0.5;
  const col0 = Math.floor(pc);
  const jx = (hash(row, col0) - 0.5) * 3;
  const jy = (hash(col0, row + 77) - 0.5) * 0.3;
  const wdu = along - (row + 0.5) * 10 - jx;
  const wdv = (pc - col0 - 0.5 + jy) * 0.24 * r;
  const wr = 2.4 + hash(row + 5, col0) * 1.6;
  const wq = (wdu * wdu + wdv * wdv) / (wr * wr);
  const bump = hash(row + 9, col0 + 3) > 0.25 ? Math.max(0, 1 - wq) : 0;
  let nx = VX * wc;
  let ny = VY * wc;
  let nz = nz0;
  // the ribs tilt the normal round the tube, the profile along it
  const rs = -Math.sin(phi * 10 + 0.6) * 0.22;
  nx += VX * rs * nz0;
  ny += VY * rs * nz0;
  const sl = -profSlope(s) * 1.4;
  nx += UX * sl * nz0;
  ny += UY * sl * nz0;
  // the warts' slopes
  if (bump > 0) {
    const k = (0.9 * Math.sqrt(bump)) / wr;
    nx += (UX * wdu + VX * wdv) * k * nz0;
    ny += (UY * wdu + VY * wdv) * k * nz0;
  }
  const n = norm3([nx, ny, nz]);
  // the skin: grey-green, darker in the grooves, paler on the warts, mottled
  let col = lerp3(hex('#6f9450'), hex('#3c5e2c'), smooth(0.2, -0.9, rib) * 0.7);
  col = lerp3(col, hex('#a8c482'), smooth(0, 0.6, bump) * 0.45);
  col = lerp3(col, hex('#4a6a34'), smooth(0.45, 0.75, fbm(along * 0.04 + 9, phi * 3, 2)) * 0.35);
  // the light spilling from the mouth over the pod's top (a light just above and in front of the mouth)
  const Lx = MO[0] + 18 - x;
  const Ly = MO[1] - 34 - y;
  const Lz = 70;
  const ll = Math.hypot(Lx, Ly, Lz);
  const fall = 1 / (1 + (ll / 150) ** 2);
  const nd = (n[0] * Lx + n[1] * Ly + n[2] * Lz) / ll;
  // a hard terminator: lit or not, with a narrow ramp
  const dif = smooth(0.06, 0.24, nd) * (0.5 + 0.5 * nd) * fall;
  // the fill: cool blue-green from the panes above and behind
  const sky = Math.max(0, -n[1] * 0.7 + n[2] * 0.3);
  // the glow inside showing through the skin: strong near the mouth, along the cracks
  const near = Math.exp(-(S_OPEN - s) * 7);
  let crack = 0;
  let crackHalo = 0;
  for (let k = 0; k < CRACKS.length; k++) {
    const [, back] = CRACKS[k];
    if (s < back - 0.04) continue;
    const t = smooth(back - 0.04, back + 0.08, s);
    const dd = Math.abs(wc - crackW(k, s)) * r;
    const cw = 0.5 + 2.4 * sat((s - back) / (S_OPEN - back));
    crack = Math.max(crack, (1 - smooth(cw * 0.5, cw, dd)) * t);
    crackHalo = Math.max(crackHalo, Math.exp(-dd / (3 + 5 * t)) * t);
  }
  crack *= smooth(0.05, 0.3, nz0);
  const sss = Math.min(1, near * (0.45 + 0.55 * nz0) + crackHalo * 0.7);
  let R = col[0] * (0.12 + sky * 0.1) + col[0] * dif * 2.3;
  let Gc = col[1] * (0.2 + sky * 0.24) + col[1] * dif * 1.75;
  let B = col[2] * (0.24 + sky * 0.3) + col[2] * dif * 0.6;
  // shine on the skin's top (a little wet): the light's specular, hot
  const hx = Lx / ll;
  const hy = Ly / ll;
  const hz = Lz / ll + 1;
  const hn = Math.hypot(hx, hy, hz);
  const sp = Math.pow(Math.max(0, (n[0] * hx + n[1] * hy + n[2] * hz) / hn), 30) * fall * 2.2 * (0.6 + bump * 0.6);
  R += 255 * sp;
  Gc += 170 * sp;
  B += 110 * sp;
  // the glow through the skin
  R += 240 * sss;
  Gc += 40 * sss;
  B += 12 * sss;
  // the cracks: white-hot to orange at their cores
  R = R * (1 - crack) + 255 * crack;
  Gc = Gc * (1 - crack) + (150 + 80 * crack) * crack;
  B = B * (1 - crack) + 60 * crack;
  // the far side's teal rim (the panes' light) and the near side's red one (the burst's), at the silhouette
  const edge = smooth(0.72, 0.95, Math.abs(wc));
  const facing = Math.sign(wc) * ((VX * (MO[0] - x) + VY * (MO[1] - y)) / (Math.hypot(MO[0] - x, MO[1] - y) || 1));
  const warmRim = edge * smooth(-0.1, 0.6, facing) * (0.3 + 1.8 * fall);
  const coolRim = edge * smooth(0.2, -0.5, facing) * 0.85;
  R += 255 * warmRim + 30 * coolRim;
  Gc += 120 * warmRim + 110 * coolRim;
  B += 60 * warmRim + 110 * coolRim;
  // the ink line round it
  const ink = smooth(0.93, 1.0, Math.abs(w)) * (1 - warmRim * 0.4);
  o[0] = tone(R * (1 - ink) + 4 * ink);
  o[1] = tone(Gc * (1 - ink) + 10 * ink);
  o[2] = tone(B * (1 - ink) + 10 * ink);
  o[3] = 1 - smooth(1.0, 1.02, Math.abs(w));
}
const POD_BOX = { x: 40, y: 30, w: 360, h: 272 };

/** The pod's bristles: short pale hairs standing off the skin, thickest along the silhouette (where they catch the
 *  light), lit warm near the mouth. */
function bristles(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 150; i++) {
    const s = -0.95 + hash(i, 41) * (S_OPEN + 0.9);
    const w = (hash(i, 42) * 2 - 1) * (i % 3 === 0 ? 1 : 0.98);
    const side = i % 4 !== 0 ? Math.sign(w) || 1 : 0;
    const ww = side ? side * 1 : w;
    const r = prof(s);
    if (r < 4) continue;
    const bx = PC[0] + UX * s * PA + VX * ww * r;
    const by = PC[1] + UY * s * PA + VY * ww * r;
    if (by > 302) continue;
    // standing out along the surface's normal (on screen: across), leaning back towards the stalk
    const len = 2.5 + hash(i, 43) * 3.5;
    const ox = VX * Math.sign(ww || 1) * Math.abs(ww) - UX * 0.5;
    const oy = VY * Math.sign(ww || 1) * Math.abs(ww) - UY * 0.5;
    const ol = Math.hypot(ox, oy) || 1;
    const lit = glowAtPt(bx, by, 120);
    ctx.strokeStyle = rgba(lit > 0.35 ? '#ffd0a0' : '#b8d0a8', 0.35 + 0.55 * Math.max(lit, side ? 0.5 : 0.2));
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + (ox / ol) * len, by + (oy / ol) * len);
    ctx.stroke();
  }
  ctx.restore();
}

/** The torn mouth, seen a little from in front: the flaps of skin blown back from the rim (their insides pale pith lit
 *  red), the pale torn lip, and down inside it the red-hot flesh: the far wall lit white-gold at its heart, the near
 *  lip's shadow across it, sauce boiling up over the lip. */
function mouth(ctx: Ctx): void {
  ctx.save();
  ctx.translate(MO[0], MO[1]);
  ctx.rotate(ANG);
  // local: x along the axis (towards the tip), y across
  const R0 = prof(S_OPEN);
  const rimPath = (k: number, seed: number) => {
    const p = new Path2D();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * TAU;
      const jag = 1 + (i % 72 === 0 ? 0 : (hash(i, seed) - 0.5) * 0.12);
      const px = Math.cos(a) * E_OPEN * k * jag;
      const py = Math.sin(a) * R0 * k * jag;
      if (i) p.lineTo(px, py);
      else p.moveTo(px, py);
    }
    p.closePath();
    return p;
  };
  // the flaps blown back: ragged petals of skin from the rim, curling out and back down the pod; the far ones (on the
  // tip's side) show their pith lit by the burst, the near ones their green outside with a hot edge
  const flaps: [number, number, number][] = [
    [-2.2, 1.0, 30],
    [-1.6, 0.95, 40],
    [-0.9, 0.85, 34],
    [-0.2, 0.7, 28],
    [0.55, 0.8, 32],
    [1.3, 0.95, 40],
    [1.95, 1.0, 34],
  ];
  for (const [a, k, len] of flaps) {
    const bx = Math.cos(a) * E_OPEN * 0.96;
    const by = Math.sin(a) * R0 * 0.96;
    const out = Math.sign(by) || 1;
    const far = Math.cos(a) > 0;
    // the flap's tip: out from the axis, and blown back (−x) more the nearer it is
    const tipX = bx - len * (far ? 0.2 : 0.7) + Math.cos(a) * 10;
    const tipY = by + out * len * k;
    const half = 8 + len * 0.18;
    const p = new Path2D();
    p.moveTo(bx - half * 0.9, by - out * 2);
    p.quadraticCurveTo(bx - half * 0.6 + (tipX - bx) * 0.3, by + (tipY - by) * 0.6 - out * 2, tipX - 2, tipY);
    // a ragged tip
    p.lineTo(tipX + 2, tipY - out * 4);
    p.lineTo(tipX + 4, tipY + out * 1);
    p.quadraticCurveTo(bx + half * 0.7 + (tipX - bx) * 0.2, by + (tipY - by) * 0.45, bx + half * 0.9, by + out * 1);
    p.closePath();
    const g = ctx.createLinearGradient(bx, by, tipX, tipY);
    if (far) {
      g.addColorStop(0, '#fff0b8');
      g.addColorStop(0.3, '#ff8a48');
      g.addColorStop(0.75, '#c8301a');
      g.addColorStop(1, '#6a1008');
    } else {
      g.addColorStop(0, '#ff9a5a');
      g.addColorStop(0.25, '#8a8a3a');
      g.addColorStop(0.7, '#3c5e2c');
      g.addColorStop(1, '#1e3418');
    }
    ctx.fillStyle = g;
    ctx.fill(p);
    // its midrib, a crease down the flap
    ctx.strokeStyle = rgba(far ? '#8a1408' : '#16280f', 0.5);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + (tipX - bx) * 0.3, by + (tipY - by) * 0.6, tipX + 1, tipY - out * 1);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke(p);
  }
  // the torn lip: a pale ring of pith round the opening, lit pink from inside, with an ink edge
  const lip = rimPath(1.1, 5);
  const gl = ctx.createLinearGradient(-E_OPEN, 0, E_OPEN, 0);
  gl.addColorStop(0, '#ffb890');
  gl.addColorStop(1, '#fff0d8');
  ctx.fillStyle = gl;
  ctx.fill(lip);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke(lip);
  // the inside: the near wall dark, the far wall lit, the heart white-gold
  const hole = rimPath(0.97, 6);
  ctx.save();
  ctx.clip(hole);
  ctx.fillStyle = '#4a0604';
  ctx.fillRect(-E_OPEN * 2, -R0 * 2, E_OPEN * 4, R0 * 4);
  ctx.scale(E_OPEN / R0, 1);
  const gi = ctx.createRadialGradient(R0 * 0.2, 0, 2, R0 * 0.2, 0, R0 * 1.05);
  gi.addColorStop(0, '#fffdf0');
  gi.addColorStop(0.18, '#ffe89a');
  gi.addColorStop(0.42, '#ff9a3a');
  gi.addColorStop(0.7, '#e8300e');
  gi.addColorStop(1, rgba('#8e1008', 0));
  ctx.fillStyle = gi;
  ctx.fillRect(-R0 * 2, -R0 * 2, R0 * 4, R0 * 4);
  ctx.restore();
  ctx.save();
  ctx.clip(hole);
  // the near lip's shadow inside it: a dark crescent on the stalk's side
  const gs = ctx.createLinearGradient(-E_OPEN, 0, E_OPEN * 0.3, 0);
  gs.addColorStop(0, rgba('#1e0202', 0.95));
  gs.addColorStop(0.45, rgba('#3a0404', 0.5));
  gs.addColorStop(1, rgba('#3a0404', 0));
  ctx.fillStyle = gs;
  ctx.fillRect(-E_OPEN * 2, -R0 * 2, E_OPEN * 4, R0 * 4);
  // the sauce boiling in it: blisters with lit lips, round the heart
  for (let i = 0; i < 12; i++) {
    const a = hash(i, 61) * TAU;
    const rr = 0.4 + hash(i, 62) * 0.5;
    const bx = Math.cos(a) * E_OPEN * rr * 0.8 + E_OPEN * 0.15;
    const by = Math.sin(a) * R0 * rr * 0.85;
    const bs = 2.5 + hash(i, 63) * 3.5;
    ctx.fillStyle = rgba('#9a1008', 0.6);
    ctx.beginPath();
    ctx.ellipse(bx, by, bs * 0.55, bs, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffe6a8', 0.85);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(bx, by, bs * 0.55, bs, 0, Math.PI * 0.6, Math.PI * 1.4);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = rgba('#2a0402', 0.9);
  ctx.lineWidth = 1.3;
  ctx.stroke(hole);
  ctx.restore();
}

/** The burst's rays: a few hot spikes of light thrown out round the mouth (added), behind the spray. */
function rays(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 11; i++) {
    const a = ANG + (i / 11 - 0.5) * 2.6 + (hash(i, 51) - 0.5) * 0.15;
    const len = 50 + hash(i, 52) * 60;
    const w = 0.07 + hash(i, 53) * 0.05;
    const g = ctx.createLinearGradient(MO[0], MO[1], MO[0] + Math.cos(a) * len, MO[1] + Math.sin(a) * len);
    g.addColorStop(0, rgba('#ffd890', 0.55));
    g.addColorStop(0.5, rgba('#ff6a2a', 0.25));
    g.addColorStop(1, rgba('#ff3a16', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(MO[0], MO[1]);
    ctx.lineTo(MO[0] + Math.cos(a - w) * len, MO[1] + Math.sin(a - w) * len);
    ctx.lineTo(MO[0] + Math.cos(a + w) * len, MO[1] + Math.sin(a + w) * len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The next pod: smaller, plump and green, its skin taut, the first seams glowing red at its tip. */
function nextPod(ctx: Ctx): void {
  const { x, y, a, b, ang } = NEXT;
  const ux = Math.cos(ang);
  const uy = Math.sin(ang);
  const vx = -uy;
  const vy = ux;
  L.contact(ctx, x - ux * a * 0.2, y + b * 0.95, a * 0.8, 6, 0.5);
  pixels(ctx, { x: x - a - 6, y: y - a - 6, w: 2 * a + 12, h: 2 * a + 12 }, (px, py, o) => {
    const dx = px - x;
    const dy = py - y;
    const s = (dx * ux + dy * uy) / a;
    const d = dx * vx + dy * vy;
    const r = b * Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 2.4));
    if (r <= 0.5 || Math.abs(d) > r * 1.02) return;
    const w = Math.max(-1, Math.min(1, d / r));
    const phi = Math.asin(w);
    const nz = Math.sqrt(1 - w * w);
    const rib = Math.cos(phi * 8);
    const wart = smooth(0.62, 0.8, fbm(s * 9, phi * 7, 3));
    let col = lerp3(hex('#7aa25a'), hex('#40662e'), smooth(0.2, -0.9, rib) * 0.7);
    col = lerp3(col, hex('#b4d08c'), wart * 0.6);
    const n = norm3([vx * w + ux * s * 0.5 * nz, vy * w + uy * s * 0.5 * nz, nz]);
    const Lx = MO[0] - px;
    const Ly = MO[1] - py;
    const Lz = 60;
    const ll = Math.hypot(Lx, Ly, Lz);
    const fall = 1 / (1 + (ll / 150) ** 2);
    const nd = (n[0] * Lx + n[1] * Ly + n[2] * Lz) / ll;
    const dif = smooth(0.05, 0.3, nd) * (0.5 + 0.5 * nd) * fall;
    const sky = Math.max(0, -n[1] * 0.7 + n[2] * 0.3);
    // its tip starting to glow, a seam opening
    const tip = Math.exp(-(1 - s) * 5) * 0.55;
    const seam = (1 - smooth(0.6, 1.6, Math.abs(w + 0.15 + 0.05 * Math.sin(s * 18)) * r)) * smooth(0.35, 0.7, s) * smooth(0.1, 0.4, nz);
    let R = col[0] * (0.16 + sky * 0.14 + dif * 3);
    let Gc = col[1] * (0.22 + sky * 0.24 + dif * 1.4);
    let B = col[2] * (0.26 + sky * 0.3 + dif * 0.8);
    R += 240 * tip + 255 * seam;
    Gc += 50 * tip + 140 * seam;
    B += 15 * tip + 50 * seam;
    const edge = smooth(0.75, 0.97, Math.abs(w));
    R += 120 * edge * fall * 2;
    Gc += 40 * edge * fall * 2 + 50 * edge * 0.3;
    B += 30 * edge * 0.3 + 50 * edge * 0.3;
    const ink = smooth(0.93, 1, Math.abs(d / r));
    o[0] = tone(R * (1 - ink) + 4 * ink);
    o[1] = tone(Gc * (1 - ink) + 10 * ink);
    o[2] = tone(B * (1 - ink) + 10 * ink);
    o[3] = 1 - smooth(1, 1.02, Math.abs(d / r));
  });
  // a little glow off its seam
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x + ux * a * 0.75, y + uy * a * 0.75, 22, '#ff4a1a', 0.35);
  ctx.restore();
}

// ——— the spray ———

/** One drop of sauce: a crisp teardrop pointing along its flight, deep red, lit hot on the side facing the burst, an
 *  ink edge, a white glint. */
function drop(ctx: Ctx, x: number, y: number, r: number, dir: [number, number], stretch: number): void {
  const a = Math.atan2(dir[1], dir[0]);
  const lit = glowAtPt(x, y, 140);
  // the light's direction in the drop's own frame
  const tx = MO[0] - x;
  const ty = MO[1] - y;
  const tl = Math.hypot(tx, ty) || 1;
  const la = Math.atan2(ty / tl, tx / tl) - a;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  const p = new Path2D();
  p.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
  p.quadraticCurveTo(-r * stretch * 0.45, r * 0.75, -r * stretch, 0);
  p.quadraticCurveTo(-r * stretch * 0.45, -r * 0.75, 0, -r);
  p.closePath();
  const lx = Math.cos(la) * r;
  const ly = Math.sin(la) * r;
  const g = ctx.createLinearGradient(lx, ly, -lx, -ly);
  g.addColorStop(0, lit > 0.4 ? '#ffb060' : '#ff5a24');
  g.addColorStop(0.35, '#d8240c');
  g.addColorStop(1, '#4a0604');
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.strokeStyle = '#1e0302';
  ctx.lineWidth = Math.min(1.1, 0.35 + r * 0.14);
  ctx.stroke(p);
  // the rim on the lit side
  if (r > 1.6) {
    ctx.strokeStyle = rgba('#ffd29a', 0.5 + 0.5 * Math.min(1, lit * 2));
    ctx.lineWidth = Math.max(0.6, r * 0.22);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, la - 0.9, la + 0.9);
    ctx.stroke();
  }
  // the glint: up and towards us
  ctx.fillStyle = rgba('#ffffff', 0.92);
  ctx.beginPath();
  ctx.ellipse(r * 0.18, -r * 0.32, Math.max(0.5, r * 0.28), Math.max(0.4, r * 0.16), 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

interface Drop {
  x: number;
  y: number;
  r: number;
  dir: [number, number];
  st: number;
}

/** The spray, placed once: a fan of drops thrown out of the mouth, and a stream of them along the arc after the
 *  meatball, thinning and smaller towards it, a few shed round it. */
const SPRAY: Drop[] = (() => {
  const out: Drop[] = [];
  // the stream along the lob
  for (let i = 0; i < 26; i++) {
    const t = 0.12 + (i / 26) * 0.8 + (hash(i, 71) - 0.5) * 0.02;
    const [px, py] = arc(t);
    const dir = arcDir(t);
    const spread = (3 + 9 * t) * (hash(i, 72) - 0.5) * 2;
    const back = hash(i, 74) * 6;
    const r = (1.6 + hash(i, 73) * 2.6) * (1.2 - t * 0.5);
    out.push({ x: px - dir[1] * spread - dir[0] * back, y: py + dir[0] * spread - dir[1] * back, r, dir, st: 2.6 + hash(i, 75) * 2.4 });
  }
  // the fan out of the mouth: drops flung off the rim, wide of the arc
  for (let i = 0; i < 34; i++) {
    const a = ANG + (hash(i, 81) - 0.5) * 1.9;
    const dist = 22 + hash(i, 82) ** 0.7 * 70;
    const dir: [number, number] = [Math.cos(a), Math.sin(a) + dist * 0.004];
    const r = 1.2 + hash(i, 83) * 4.2 * (1 - dist / 110);
    out.push({ x: MO[0] + Math.cos(a) * dist, y: MO[1] + Math.sin(a) * dist + dist * dist * 0.003, r, dir, st: 1.5 + hash(i, 84) * 1.8 });
  }
  // the big blobs breaking off the jet, just out of the mouth
  for (let i = 0; i < 3; i++) {
    const t = 0.05 + i * 0.04;
    const [px, py] = arc(t);
    const dir = arcDir(t);
    const off = (hash(i, 91) - 0.5) * 10;
    out.push({ x: px - dir[1] * off, y: py + dir[0] * off, r: 4.2 - i * 0.4 + hash(i, 92) * 1.2, dir, st: 3 });
  }
  return out;
})();

/** The lob's trail: a tapered streak of thrown sauce along the arc, thin at the mouth and widening to the meatball
 *  (crisp-edged, see-through, a hot line down its middle), so the curve of the lob reads at a glance. */
function trail(ctx: Ctx): void {
  const N = 40;
  const t0 = 0.08;
  const t1 = 0.93;
  const side = (sgn: number) => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
      const t = t0 + ((t1 - t0) * i) / N;
      const [px, py] = arc(t);
      const [dx, dy] = arcDir(t);
      const w = 1.5 + 14 * ((t - t0) / (t1 - t0)) ** 1.3;
      pts.push([px - dy * w * sgn, py + dx * w * sgn]);
    }
    return pts;
  };
  const a = side(1);
  const b = side(-1).reverse();
  const p = new Path2D();
  [...a, ...b].forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  ctx.save();
  const [x0, y0] = arc(t0);
  const [x1, y1] = arc(t1);
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, rgba('#ff9a50', 0.7));
  g.addColorStop(1, rgba('#e8300e', 0.55));
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.strokeStyle = rgba('#ffb070', 0.55);
  ctx.lineWidth = 1;
  ctx.stroke(p);
  // its hot middle line and two speed lines
  ctx.lineCap = 'round';
  for (const [off, lw, col] of [[0, 1.6, rgba('#fff0d0', 0.75)], [6, 0.9, rgba('#ffe0c0', 0.45)], [-6, 0.9, rgba('#ffe0c0', 0.45)]] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const t = t0 + 0.1 + ((t1 - t0 - 0.1) * i) / N;
      const [px, py] = arc(t);
      const [dx, dy] = arcDir(t);
      const k = off * ((t - t0) / (t1 - t0));
      if (i) ctx.lineTo(px - dy * k, py + dx * k);
      else ctx.moveTo(px - dy * k, py + dx * k);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function spray(ctx: Ctx): void {
  trail(ctx);
  // far to near by size, so the big drops sit over the small
  for (const d of [...SPRAY].sort((a, b) => a.r - b.r)) drop(ctx, d.x, d.y, d.r, d.dir, d.st);
}

// ——— the meatball ———

/** The meatball, texel by texel: a rough browned ball of mince (lumps, crevices, flecks of herb), glazed with sauce,
 *  lit hot from below by the burst it has just left, the cool panes' light on its top, an ink edge; speed lines and a
 *  few drops trailing it down the arc. */
function meatball(ctx: Ctx): void {
  const { x, y, r } = BALL;
  const back = arcDir(1);
  // a warm halo off its burst-lit side, so it stands off the dark glass
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x - r * 0.35, y + r * 0.3, r * 1.7, '#ff5a24', 0.32);
  ctx.restore();
  // its trail: speed lines back along the arc
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    ctx.strokeStyle = rgba('#ffe2c0', 0.55 - Math.abs(i) * 0.2);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) {
      const t = 0.97 - k * 0.022;
      const [px, py] = arc(t);
      const d = arcDir(t);
      const ox = -d[1] * i * r * 0.55;
      const oy = d[0] * i * r * 0.55;
      if (k) ctx.lineTo(px + ox - back[0] * r * 0.9, py + oy - back[1] * r * 0.9);
      else ctx.moveTo(px + ox - back[0] * r * 0.9, py + oy - back[1] * r * 0.9);
    }
    ctx.stroke();
  }
  ctx.restore();
  const k = Math.min(3, pxPerUnit(ctx) * 1.5);
  const bw = Math.ceil(r * 2.2 * k);
  const [cv, cg] = makeCanvas(bw, bw);
  const img = cg.createImageData(bw, bw);
  const d = img.data;
  const ox = x - r * 1.1;
  const oy = y - r * 1.1;
  // the burst below and behind it (down-left), and the panes' cool light from above
  const KD = norm3([MO[0] - x, MO[1] - y, 30]);
  const SD = norm3([0.2, -0.9, 0.4]);
  for (let j2 = 0; j2 < bw; j2++) {
    for (let i2 = 0; i2 < bw; i2++) {
      const nx = (ox + (i2 + 0.5) / k - x) / r;
      const ny = (oy + (j2 + 0.5) / k - y) / r;
      const lumpR = 1 + 0.03 * Math.sin(Math.atan2(ny, nx) * 9 + 1) + 0.02 * Math.sin(Math.atan2(ny, nx) * 17);
      const q2 = (nx * nx + ny * ny) / (lumpR * lumpR);
      if (q2 > 1.04) continue;
      const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, q2)));
      const u = (nx / (0.35 + nz * 0.65)) * 3.6;
      const v = (ny / (0.35 + nz * 0.65)) * 3.6;
      const lump = vnoise(u * 1.6 + 3, v * 1.6 + 7) * 0.65 + vnoise(u * 3.4, v * 3.4) * 0.35;
      const e = 0.04;
      const gx = vnoise((u + e) * 1.6 + 3, v * 1.6 + 7) - vnoise((u - e) * 1.6 + 3, v * 1.6 + 7);
      const gy = vnoise(u * 1.6 + 3, (v + e) * 1.6 + 7) - vnoise(u * 1.6 + 3, (v - e) * 1.6 + 7);
      const n = norm3([nx - gx * 2.6, ny - gy * 2.6, nz]);
      const crev = 1 - smooth(0.28, 0.5, lump);
      let c = lerp3(hex('#a65a2c'), hex('#6a2c12'), sat(0.5 + ny * 0.5));
      c = lerp3(c, hex('#c87a44'), smooth(0.55, 0.8, lump) * 0.7);
      if (vnoise(u * 7, v * 7) > 0.8) c = lerp3(c, hex('#e8d0a0'), 0.5);
      if (vnoise(u * 6 + 9, v * 6) > 0.86) c = lerp3(c, hex('#2e5a1a'), 0.7);
      const sauce = sat(smooth(-0.1, 0.7, ny) * 0.7 + crev * 0.5);
      c = lerp3(c, hex('#b8220e'), sauce * 0.85);
      c = lerp3(c, hex('#1e0804'), crev * 0.55);
      const dk = Math.max(0, n[0] * KD[0] + n[1] * KD[1] + n[2] * KD[2]);
      const ds = Math.max(0, n[0] * SD[0] + n[1] * SD[1] + n[2] * SD[2]);
      // a hard terminator on the burst's side
      const key = smooth(0.05, 0.3, dk) * (0.6 + 0.6 * dk);
      const hv = norm3([KD[0], KD[1], KD[2] + 1]);
      const sp = Math.max(0, n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]) ** (18 + sauce * 30) * (0.4 + sauce * 1.0);
      const rim = smooth(0.62, 1, Math.sqrt(q2)) * smooth(0.0, 0.45, dk) * 1.5;
      const R = c[0] * (0.2 + ds * 0.25 + key * 1.6) + sp * 255 + rim * 255;
      const Gc = c[1] * (0.26 + ds * 0.4 + key * 1.0) + sp * 200 + rim * 120;
      const B = c[2] * (0.32 + ds * 0.55 + key * 0.6) + sp * 150 + rim * 50;
      const q = (j2 * bw + i2) * 4;
      // the ink line round it
      const ink = smooth(0.9, 0.99, Math.sqrt(q2));
      d[q] = tone(R * (1 - ink) + 20 * ink);
      d[q + 1] = tone(Gc * (1 - ink) + 6 * ink);
      d[q + 2] = tone(B * (1 - ink) + 4 * ink);
      d[q + 3] = q2 > 1 ? (255 * (1.04 - q2)) / 0.04 : 255;
    }
  }
  cg.putImageData(img, 0, 0);
  ctx.drawImage(cv, ox, oy, bw / k, bw / k);
  cv.width = cv.height = 0;
  // the hot glint of the burst on its wet sauce, low on the near side, and the panes' cool one on its top
  ctx.fillStyle = rgba('#fff4dc', 0.95);
  ctx.beginPath();
  ctx.ellipse(x - r * 0.42, y + r * 0.38, 4, 2, -0.7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#d8fff8', 0.7);
  ctx.beginPath();
  ctx.ellipse(x + r * 0.1, y - r * 0.6, 3.5, 1.4, 0.1, 0, TAU);
  ctx.fill();
  // drops shed round it
  for (let i = 0; i < 6; i++) {
    const a = Math.atan2(-back[1], -back[0]) + (hash(i, 101) - 0.5) * 2.2;
    const dd = r * (1.15 + hash(i, 102) * 0.6);
    drop(ctx, x + Math.cos(a) * dd, y + Math.sin(a) * dd, 1.4 + hash(i, 103) * 2, back, 1.8);
  }
}
/** The ball's box: it and the drops round it, and its speed lines back along the arc. */
const BALL_BOX = (() => {
  const xs: number[] = [BALL.x - BALL.r * 1.9, BALL.x + BALL.r * 1.9];
  const ys: number[] = [BALL.y - BALL.r * 1.9, BALL.y + BALL.r * 1.9];
  for (let t = 0.78; t <= 1; t += 0.02) {
    const [px, py] = arc(t);
    xs.push(px - BALL.r * 1.6, px + BALL.r);
    ys.push(py - BALL.r * 1.6, py + BALL.r * 1.6);
  }
  const x0 = Math.floor(Math.min(...xs));
  const y0 = Math.max(0, Math.floor(Math.min(...ys)));
  return { x: x0, y: y0, w: Math.ceil(Math.max(...xs)) - x0, h: Math.ceil(Math.max(...ys)) - y0 };
})();

// ——— the picture ———

function world(ctx: Ctx): void {
  glasshouse(ctx);
  palms(ctx);
  L.surround(ctx, 0.6);
  leaves(ctx, BACK_LEAVES);
  vine(ctx);
  nextPod(ctx);
  // the pod's shadow on the leaves behind it, thrown away from the burst (down and left)
  softly(ctx, { x: 40, y: 80, w: 360, h: 230 }, (c) => {
    c.fillStyle = rgba('#000806', 0.55);
    c.translate(-16, 16);
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const s = -1 + (i / 40) * (S_OPEN + 1);
      const r = prof(s);
      const px = PC[0] + UX * s * PA - VX * r;
      const py = PC[1] + UY * s * PA - VY * r;
      if (i) c.lineTo(px, py);
      else c.moveTo(px, py);
    }
    for (let i = 40; i >= 0; i--) {
      const s = -1 + (i / 40) * (S_OPEN + 1);
      const r = prof(s);
      c.lineTo(PC[0] + UX * s * PA + VX * r, PC[1] + UY * s * PA + VY * r);
    }
    c.closePath();
    c.fill();
  }, 0.25);
  pixels(ctx, POD_BOX, podPx);
  bristles(ctx);
  mouth(ctx);
  leaves(ctx, FRONT_LEAVES);
  // the burst's glow, under the spray so the drops keep their edges
  L.bloom(ctx, 0.55, 70);
  rays(ctx);
  spray(ctx);
  // the hot heart of the mouth over everything near it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, MO[0] - UX * 4, MO[1] - UY * 4, 26, '#fff0c0', 0.7);
  ctx.restore();
}

export const MEATBALL_CARD: CardSceneSpec = {
  id: 'meatball',
  frame: 'window',
  motion: 'idle',
  focus: { x: 384, y: 118, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'ball', motion: 'sprite', box: BALL_BOX, draw: (ctx) => meatball(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.1, cool: 0.34, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.42),
};

/** The beat (0…1): the meatball flies on out of the picture (to 0.2), the pod glows up (to LAUNCH), fires: a flash, a
 *  burst of drops, the meatball out of the mouth and up the arc to where the still holds it. */
const LAUNCH = 0.42;

// ——— the ambient: what keeps moving between the shots (loops never pause) ———

/** A wisp of steam: pale, its underside warmed by the pod's red light. */
function wisp(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  if (a <= 0.005 || r <= 0) return;
  const g = ctx.createRadialGradient(x, y + r * 0.35, 0, x, y, r);
  g.addColorStop(0, rgba('#ffd0b8', a));
  g.addColorStop(0.5, rgba('#b88a80', a * 0.55));
  g.addColorStop(1, rgba('#4a5a5c', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** Steam curling up out of the pod's torn mouth (the hot inside in the cool night air), each wisp once or twice a loop. */
const MOUTH_STEAM = Array.from({ length: 10 }, (_, i) => ({ c: 1 + (i % 2), ph: hash(i, 121), dx: (hash(i, 122) - 0.5) * 18, lean: -6 + hash(i, 123) * 22, r: 6 + hash(i, 124) * 5, sway: 1 + (i % 3) }));
/** Steam off the hot meatball at the top of its lob, trailing up off its crown. */
const BALL_STEAM = Array.from({ length: 6 }, (_, i) => ({ c: 2, ph: i / 6 + hash(i, 125) * 0.05, dx: (hash(i, 126) - 0.5) * 30, r: 5 + hash(i, 127) * 4 }));

/** The ambient: the pod's red-hot mouth breathes, the next pod's seams glow and fade as it swells, steam curls up out
 *  of the mouth and off the meatball, the meatball turns a little and hangs at the top of its lob, and a few cool motes
 *  drift in the haze over the town behind it. The shot rides on top. */
function meatballAmbient(k: CardLive): RareAmbient {
  const ball = k.sprite('ball');
  ball.pivot = [BALL.x, BALL.y];
  const ms = k.calm ? MOUTH_STEAM.slice(0, 4) : MOUTH_STEAM;
  const bs = k.calm ? BALL_STEAM.slice(0, 3) : BALL_STEAM;
  const motes = ambientMotes({
    box: { x: 380, y: 10, w: 176, h: 200 },
    n: 22,
    down: true,
    cross: 1,
    size: [0.7, 1.4],
    col: '#cfeff0',
    a: 0.7,
    // in the haze behind the ball, and never over the ball (it's in front)
    lit: (x, y) => (Math.hypot(x - BALL.x - ball.x, y - BALL.y - ball.y) < BALL.r * ball.scaleX + 4 ? 0 : 0.35 + Math.exp(-((x - 468) ** 2 + (y - 84) ** 2) / (2 * 80 * 80))),
    calm: k.calm,
  });
  return {
    update(p) {
      // turning a little (the shot never turns it) and hanging at the top of its lob (on top of the shot's flight)
      ball.rotation = 0.07 * Math.sin(TAU * p + 0.4);
      ball.y += 1.8 * Math.sin(TAU * 2 * p + 1.2);
    },
    draw(ctx, p) {
      motes.draw?.(ctx, p, -1);
      ctx.save();
      // the mouth breathing, the next pod's seams
      const br = 0.5 + 0.5 * Math.sin(TAU * 3 * p) * (0.7 + 0.3 * Math.sin(TAU * p + 0.8));
      glowFast(ctx, MO[0], MO[1], 64, '#ff4a1a', 0.1 + 0.16 * br);
      glowFast(ctx, MO[0] - UX * 4, MO[1] - UY * 4, 20, '#fff0c0', 0.12 * br);
      const sw = 0.5 + 0.5 * Math.sin(TAU * 2 * p + 2.1);
      glowFast(ctx, NEXT.x + Math.cos(NEXT.ang) * NEXT.a * 0.7, NEXT.y + Math.sin(NEXT.ang) * NEXT.a * 0.7, 26, '#ff4a1a', 0.08 + 0.18 * sw);
      // steam out of the mouth
      for (const s of ms) {
        const q = (((p * s.c + s.ph) % 1) + 1) % 1;
        const x = MO[0] + s.dx + s.lean * q + Math.sin(TAU * (s.sway * p + s.ph)) * 4 * q;
        const y = MO[1] - 10 - q * 80;
        wisp(ctx, x, y, s.r * (0.8 + 1.9 * q), 0.6 * Math.min(1, q / 0.15) * (1 - q) ** 1.1);
      }
      // steam off the ball, riding it (gone with it while it's out of the picture)
      if (ball.alpha > 0.01) {
        const cx = BALL.x + ball.x;
        const cy = BALL.y + ball.y;
        const sc = ball.scaleX;
        for (const s of bs) {
          const q = (((p * s.c + s.ph) % 1) + 1) % 1;
          const x = cx + s.dx * sc * (1 - q * 0.4) + q * 6;
          const y = cy - BALL.r * sc * 0.75 - q * 46;
          wisp(ctx, x, y, s.r * (0.8 + 1.8 * q), 0.55 * ball.alpha * Math.min(1, q / 0.2) * (1 - q) ** 1.3);
        }
      }
      ctx.restore();
    },
  };
}

/** A few drops of the fresh burst, placed once (their direction off the arc, speed, size). */
const BURST = Array.from({ length: 14 }, (_, i) => ({ a: ANG + (hash(i, 111) - 0.5) * 1.4, v: 60 + hash(i, 112) * 90, r: 1.5 + hash(i, 113) * 2.8 }));

registerCardScene(
  MEATBALL_CARD,
  rareLive({
    loop: 5,
    at: 1.2,
    dur: 2.4,
    sprites: { ball: 1 },
    ambient: meatballAmbient,
    setup(k) {
      const ball = k.sprite('ball');
      let u0 = -1;
      const place = (t: number) => {
        const [px, py] = arc(t);
        ball.x = px - BALL.x;
        ball.y = py - BALL.y;
      };
      return {
        beat(u) {
          u0 = u;
          if (u < 0.2) {
            // on along the arc and away out of the picture
            place(1 + (u / 0.2) * 1.1);
            ball.alpha = 1;
            ball.scaleX = ball.scaleY = 1;
          } else if (u < LAUNCH) {
            ball.alpha = 0;
          } else {
            const p = (u - LAUNCH) / (1 - LAUNCH);
            // up out of the mouth, slowing towards the top of its lob
            const t = 1 - (1 - p) ** 1.6;
            place(t);
            ball.alpha = Math.min(1, p / 0.06);
            ball.scaleX = ball.scaleY = 0.7 + 0.3 * Math.min(1, p / 0.25);
          }
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the pod glowing up before it fires
          const charge = smooth(0.15, LAUNCH, u) * (1 - smooth(LAUNCH, LAUNCH + 0.03, u));
          const f = flash(u - LAUNCH, 0.3);
          if (charge > 0) glowFast(ctx, MO[0], MO[1], 70 + 40 * charge, '#ff4a1a', 0.55 * charge);
          if (f > 0) {
            glowFast(ctx, MO[0], MO[1], 150, '#ff6a2a', 0.6 * f);
            glowFast(ctx, MO[0], MO[1], 50, '#fff4d0', 0.9 * f);
          }
          // the fresh burst of drops, flung from the mouth and falling
          if (u > LAUNCH) {
            const tt = (u - LAUNCH) * 2.4;
            if (tt < 1) {
              ctx.save();
              for (const b of BURST) {
                const x = MO[0] + Math.cos(b.a) * b.v * tt;
                const y = MO[1] + Math.sin(b.a) * b.v * tt + 120 * tt * tt;
                ctx.globalAlpha = 1 - tt;
                drop(ctx, x, y, b.r, [Math.cos(b.a), Math.sin(b.a) + 2.4 * tt], 2);
              }
              ctx.restore();
            }
          }
          // the next pod's seams pulsing as it swells
          const nb = Math.sin(Math.min(1, u * 1.2) * Math.PI);
          if (nb > 1e-3) glowFast(ctx, NEXT.x + Math.cos(NEXT.ang) * NEXT.a * 0.7, NEXT.y + Math.sin(NEXT.ang) * NEXT.a * 0.7, 30, '#ff4a1a', 0.4 * nb);
        },
      };
    },
  }),
);
