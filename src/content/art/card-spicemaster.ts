// Spice Master's card (Rare: a still and one idle beat; the gate's SM3, the chilli; painted in Rare batch 6,
// 2026-12-15). The card sets everything it hits burning harder, so the spice itself is the picture: out in a chilli
// field at dusk lies one huge chilli, fallen across the rows, glowing red-hot from inside, the grass under it scorched
// black. A trail of footprints is burnt into the meadow from the near corner up to it, charred to the sole with their
// edges still smouldering: somebody walked up to it barefoot, and the heat went with them. No foot is drawn; the
// prints tell it. Every few seconds the chilli throbs, a ring of heat runs out over the grass, the trail flares back
// up print by print and a few embers lift off it.
//
// Lit with the kit's lighting pass (keyLight): the chilli is the one light, red-orange; the field falls away into a
// bottle-green dark round it, the plants and grass rimmed in its colour; the dusk sky and a thin moon the cool fill.
// The chilli is modelled as a height field (a swept, tapering body with its lobes' grooves) and shaded pixel by pixel:
// its own glow strongest where it's thickest, a waxy skin with the sky's sheen and hot speculars along its back.
//
// Far to near: the sky, the hills and hedgerow, the rows of chilli plants, the meadow, the scorch, the prints, the
// chilli and its green cap and stalk, the heat over it, the near grass (all still). Live: the throb, the heat ring,
// the prints' flare and the embers (top).

import { CARD_LINE, type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type R, glowAt, glowFast, solid } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { RARE_BUDGET, bump, rareLive, rise } from '../../art/scene/rare';
import { skyFill, stars } from '../../art/scene/sky';
import { pxPerUnit, vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const LEAF_INK = '#0c2410';
/** The horizon, and the point the field's rows run back to. */
const HY = 64;
const VP = { x: 290, y: HY - 4 };

/** The chilli: its spine (a cubic from the curled tip to the shoulder's centre) and its widest radius. */
const SPINE: [number, number][] = [[64, 92], [90, 214], [262, 190], [404, 136]];
const RMAX = 66;
/** The one light: the chilli itself, red-orange, its heart in the body's thick middle. */
const L = keyLight({ x: 252, y: 160, col: '#ff4a14', reach: 290, dark: '#03100c', fill: '#28406e', hot: '#ffd890' });
/** The dusk: a thin moon at the top left, a cool rim on the far sides of things. */
const MOON = { x: 70, y: 30, col: '#8aa8ff', a: 0.45, reach: 520, rim: 0.7, rimW: 2.5 };

/** The footprints, oldest (nearest us) first: where each sits, its size across, which foot. */
const PRINTS: { x: number; y: number; s: number; flip: boolean }[] = [
  { x: 84, y: 262, s: 108, flip: false },
  { x: 166, y: 252, s: 92, flip: true },
  { x: 228, y: 240, s: 76, flip: false },
  { x: 282, y: 230, s: 62, flip: true },
];
/** The way the toes point: up the trail and away from us, steeper than the trail itself so each print reads as a
 *  foot at card size (heel near us, toes towards the chilli). */
const WALK = -0.95;
/** Where the chilli rests on the ground (the heat ring's centre, its scorch and contact shadow). */
const RING = { x: 250, y: 226 };

type P = Path2D | CanvasRenderingContext2D;

// ——— the chilli's body ———

/** The spine at t (0 the tip … 1 the shoulder) and its tangent. */
function spineAt(t: number): [number, number, number, number] {
  const [p0, p1, p2, p3] = SPINE;
  const u = 1 - t;
  const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
  const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
  const dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
  const dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
  const l = Math.hypot(dx, dy) || 1;
  return [x, y, dx / l, dy / l];
}
/** Its radius at t: a sharp tip swelling to the shoulder, rounding off a little at the very end. */
function radiusAt(t: number): number {
  const end = t > 0.9 ? 1 - 0.1 * ((t - 0.9) / 0.1) ** 2 : 1;
  return RMAX * Math.pow(t, 0.62) * end;
}

/** Where its green cap sits on the shoulder's end, and how far it's turned from the way it was drawn (the spine's
 *  direction there, against the -0.25 the cap's shapes face). */
const CAP = (() => {
  const [x, y, tx, ty] = spineAt(1);
  const r = radiusAt(1) * 0.8;
  return { x: x + tx * r, y: y + ty * r, turn: Math.atan2(ty, tx) + 0.25 };
})();

/** The chilli's samples (spine points and radii), painted once. */
const SAMPLES = (() => {
  const n = 260;
  const out: { x: number; y: number; tx: number; ty: number; r: number; t: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [x, y, tx, ty] = spineAt(t);
    out.push({ x, y, tx, ty, r: radiusAt(t), t });
  }
  return out;
})();
const BODY_BOX = (() => {
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (const s of SAMPLES) {
    x0 = Math.min(x0, s.x - s.r);
    y0 = Math.min(y0, s.y - s.r);
    x1 = Math.max(x1, s.x + s.r);
    y1 = Math.max(y1, s.y + s.r);
  }
  return { x: Math.floor(x0 - 4), y: Math.floor(y0 - 4), w: Math.ceil(x1 - x0 + 8), h: Math.ceil(y1 - y0 + 8) };
})();

/** Its glow from inside, from the thin dark skin at its edges to the hot heart: a ramp of [at, colour]. */
const GLOW: [number, [number, number, number]][] = [
  [0, [40, 2, 6]],
  [0.22, [120, 8, 10]],
  [0.45, [196, 26, 12]],
  [0.66, [246, 70, 18]],
  [0.84, [255, 136, 44]],
  [1, [255, 214, 120]],
];
function ramp(v: number): [number, number, number] {
  if (v <= 0) return GLOW[0][1];
  for (let i = 1; i < GLOW.length; i++) {
    const [a, ca] = GLOW[i - 1];
    const [b, cb] = GLOW[i];
    if (v <= b) {
      const k = (v - a) / (b - a);
      return [ca[0] + (cb[0] - ca[0]) * k, ca[1] + (cb[1] - ca[1]) * k, ca[2] + (cb[2] - ca[2]) * k];
    }
  }
  return GLOW[GLOW.length - 1][1];
}

/** The chilli's body, modelled and lit pixel by pixel: a union of spheres along the spine (so it's a swept, tapering
 *  solid), two shallow grooves running its length where its lobes meet, a few soft dents; lit by its own glow (deep
 *  red at the silhouette, orange-gold in the thick middle), the dusk sky's sheen on its back and hot speculars broken
 *  up by the wax; inked round its edge. */
function body(ctx: Ctx): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const b = BODY_BOX;
  const w = Math.ceil(b.w * k);
  const h = Math.ceil(b.h * k);
  const hf = new Float32Array(w * h);
  const ef = new Float32Array(w * h);
  const tf = new Float32Array(w * h);
  const vf = new Float32Array(w * h);
  for (let j = 0; j < h; j++) {
    const y = b.y + (j + 0.5) / k;
    for (let i = 0; i < w; i++) {
      const x = b.x + (i + 0.5) / k;
      let best = 0;
      let e = -1e9;
      let bi = -1;
      for (let s = 0; s < SAMPLES.length; s++) {
        const S = SAMPLES[s];
        const dx = x - S.x;
        const dy = y - S.y;
        if (Math.abs(dx) > S.r + 2 || Math.abs(dy) > S.r + 2) continue;
        const d2 = dx * dx + dy * dy;
        const ee = S.r - Math.sqrt(d2);
        if (ee > e) e = ee;
        if (d2 < S.r * S.r) {
          const hh = Math.sqrt(S.r * S.r - d2);
          if (hh > best) {
            best = hh;
            bi = s;
          }
        }
      }
      const p = j * w + i;
      ef[p] = e;
      if (bi >= 0) {
        const S = SAMPLES[bi];
        // across the body (-1 its upper edge … 1 its lower), for the grooves
        const v = ((x - S.x) * -S.ty + (y - S.y) * S.tx) / (S.r || 1);
        const groove = 0.07 * Math.exp(-(((v + 0.3) / 0.09) ** 2)) + 0.05 * Math.exp(-(((v - 0.42) / 0.1) ** 2));
        const dent = 0.025 * vnoise(S.t * 9, v * 2.2, 31);
        // the skin puckers into fine wrinkles where it gathers under the cap
        const pucker = S.t > 0.8 ? 0.035 * ((S.t - 0.8) / 0.2) * (0.5 + 0.5 * Math.sin(v * 15 + vnoise(S.t * 20, v * 3, 5) * 3)) : 0;
        // fine dimples in the skin and long shallow wrinkles running with it
        const dimple = 0.01 * vnoise(x * 0.2, y * 0.2, 41);
        const wrinkle = 0.005 * Math.sin(v * 26 + vnoise(S.t * 14, v * 4, 17) * 4);
        hf[p] = best * (1 - groove * (0.4 + S.t * 0.6) - dent - pucker - dimple - wrinkle);
        tf[p] = S.t;
        vf[p] = v;
      }
    }
  }
  const [cv, cg] = makeCanvas(w, h);
  const img = cg.createImageData(w, h);
  const d = img.data;
  // the sky's light (from up and left) for the sheen and the speculars; the half-vector with us looking straight on
  const sl = [-0.38, -0.82, 0.43];
  const hl = Math.hypot(sl[0], sl[1], sl[2] + 1);
  const H3 = [sl[0] / hl, sl[1] / hl, (sl[2] + 1) / hl];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const p = j * w + i;
      const e = ef[p];
      const cover = Math.max(0, Math.min(1, e * k + 0.5));
      if (cover <= 0) continue;
      const hh = hf[p];
      const hx = (hf[j * w + Math.min(w - 1, i + 1)] - hf[j * w + Math.max(0, i - 1)]) * 0.5 * k;
      const hy = (hf[Math.min(h - 1, j + 1) * w + i] - hf[Math.max(0, j - 1) * w + i]) * 0.5 * k;
      const nl = Math.hypot(hx, hy, 1);
      const nx = -hx / nl;
      const ny = -hy / nl;
      const nz = 1 / nl;
      const t = tf[p];
      const x = b.x + (i + 0.5) / k;
      const y = b.y + (j + 0.5) / k;
      // its own glow: thickest brightest, the thin tip a translucent orange, the far end under the cap a little darker
      const thick = Math.min(1, hh / (radiusAt(Math.max(0.05, t)) || 1));
      const tipLift = t < 0.25 ? (0.25 - t) * 1.1 : 0;
      const capDim = t > 0.86 ? (t - 0.86) * 1.6 : 0;
      let g = Math.pow(thick, 0.62) * (0.82 + 0.18 * Math.sin(Math.PI * Math.min(1, t * 1.25))) + tipLift - capDim;
      // the side towards the sky a touch lighter, the belly towards the ground darker (it's a solid, not a lamp)
      g *= 0.8 + 0.3 * Math.max(-1, Math.min(1, -ny * 0.9 - nx * 0.2));
      // the wax: a slow mottle in the skin
      g *= 0.94 + 0.1 * vnoise(x * 0.09, y * 0.09, 7);
      // the belly's core shadow: a darker crease of red running along its underside
      g *= 1 - 0.28 * Math.exp(-(((vf[p] - 0.6) / 0.16) ** 2));
      let [r, gg, bb] = ramp(Math.max(0, Math.min(1, g)));
      // the glow coming through the thin skin just inside the silhouette: a warm translucent rim
      const sss = Math.exp(-(((thick - 0.22) / 0.1) ** 2)) * 0.32 * (1 + 0.9 * Math.max(0, -ny));
      r += (255 - r) * sss;
      gg += (96 - gg) * sss;
      bb += (24 - bb) * sss;
      // the dusk's sheen on its back, cool, and the hot speculars along it, broken by the wax
      const nh = Math.max(0, nx * H3[0] + ny * H3[1] + nz * H3[2]);
      const sheen = Math.pow(nh, 6) * 0.28;
      const wn = vnoise(x * 0.03 + y * 0.02, y * 0.1 - x * 0.008, 13);
      const wax = 0.05 + 0.95 * Math.max(0, Math.min(1, (wn - 0.42) * 3.2));
      const spec = Math.pow(nh, 46) * 0.85 * wax;
      r += (150 - r * 0.4) * sheen + 255 * spec;
      gg += (140 - gg * 0.4) * sheen + 222 * spec;
      bb += (230 - bb * 0.2) * sheen + 170 * spec;
      // the light under it: the glow bounced off the scorched ground onto its belly, warm
      const under = Math.max(0, ny) * 0.25 * (1 - thick);
      r += 255 * under * 0.4;
      gg += 120 * under * 0.4;
      // ink round the silhouette
      if (e < 1.8) {
        const q = 1 - Math.max(0, e) / 1.8;
        r += (34 - r) * q;
        gg += (3 - gg) * q;
        bb += (6 - bb) * q;
      }
      d[p * 4] = r > 255 ? 255 : r;
      d[p * 4 + 1] = gg > 255 ? 255 : gg;
      d[p * 4 + 2] = bb > 255 ? 255 : bb;
      d[p * 4 + 3] = cover * 255;
    }
  }
  cg.putImageData(img, 0, 0);
  ctx.drawImage(cv, b.x, b.y, w / k, h / k);
  // the groove lines, inked lightly where the lobes meet (on the lit back they catch a hairline of light)
  for (const [v, a] of [[-0.3, 0.42], [0.42, 0.3]] as const) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath();
    let first = true;
    for (let s = 40; s < SAMPLES.length - 22; s += 3) {
      const S = SAMPLES[s];
      const x = S.x - S.ty * v * S.r;
      const y = S.y + S.tx * v * S.r;
      if (first) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      first = false;
    }
    ctx.strokeStyle = rgba('#3a0204', a);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }
}

/** One hot point of light on the shoulder's back, where the skin turns most squarely to the sky. */
function shine(ctx: Ctx): void {
  const [x, y, tx, ty] = spineAt(0.8);
  const r = radiusAt(0.8);
  // the normal on the back (up and a little left of the spine)
  const sx = x + ty * r * 0.55;
  const sy = y - tx * r * 0.55;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, sx, sy, 16, '#ffd8a0', 0.5, 0.55);
  ctx.translate(sx, sy);
  ctx.rotate(Math.atan2(ty, tx));
  ctx.fillStyle = rgba('#fff4e0', 0.85);
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 2.6, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ——— the cap and the stalk ———

/** The chilli's green cap over the shoulder's end (a crown of sepals curling back over the red) and its stalk, hooked
 *  up and over; lit from below by the chilli's glow, rimmed by it, cool on top from the sky. */
function cap(ctx: Ctx): void {
  const { x, y } = CAP;
  const sepals = (p: P) => {
    // a cup of five sepals, their points lying back along the shoulder
    p.moveTo(x + 14, y - 40);
    p.quadraticCurveTo(x - 6, y - 50, x - 22, y - 42);
    p.quadraticCurveTo(x - 30, y - 50, x - 50, y - 44);
    p.quadraticCurveTo(x - 30, y - 34, x - 30, y - 22);
    p.quadraticCurveTo(x - 46, y - 18, x - 60, y - 6);
    p.quadraticCurveTo(x - 38, y - 2, x - 30, y + 8);
    p.quadraticCurveTo(x - 42, y + 18, x - 50, y + 34);
    p.quadraticCurveTo(x - 26, y + 26, x - 16, y + 34);
    p.quadraticCurveTo(x - 4, y + 44, x + 12, y + 40);
    p.quadraticCurveTo(x + 22, y + 22, x + 22, y);
    p.quadraticCurveTo(x + 24, y - 22, x + 14, y - 40);
    p.closePath();
  };
  const stalk = (p: P) => {
    p.moveTo(x + 4, y - 16);
    p.bezierCurveTo(x + 26, y - 34, x + 30, y - 76, x + 10, y - 104);
    p.lineTo(x + 2, y - 112);
    p.lineTo(x - 8, y - 102);
    p.bezierCurveTo(x + 12, y - 78, x + 8, y - 40, x - 8, y - 22);
    p.closePath();
  };
  const box = { x: x - 66, y: y - 120, w: 100, h: 170 };
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(CAP.turn);
  ctx.scale(0.86, 0.86);
  ctx.translate(-x, -y);
  L.cast(ctx, sepals, [x - 10, y], 6, 6, 0.4);
  L.lit(ctx, box, (c) => {
    solid(c, sepals, { x: x - 60, y: y - 50, w: 84, h: 94 }, 'rubber', '#4a8a30', { line: CARD_LINE * 0.7, ink: LEAF_INK });
    // each sepal's midrib and the cup's wrinkles where it grips the fruit
    c.strokeStyle = rgba('#1a3a10', 0.6);
    c.lineWidth = 1.3;
    c.beginPath();
    for (const [ex, ey] of [[-46, -42], [-56, -6], [-46, 30], [-4, 40], [-18, -44]] as const) {
      c.moveTo(x + 6, y - 2);
      c.quadraticCurveTo(x + ex * 0.5, y + ey * 0.4 - 4, x + ex * 0.86, y + ey * 0.86);
    }
    c.stroke();
    c.strokeStyle = rgba('#b8e090', 0.35);
    c.lineWidth = 1;
    c.beginPath();
    for (const [ex, ey] of [[-46, -42], [-18, -44]] as const) {
      c.moveTo(x + 6, y - 4);
      c.quadraticCurveTo(x + ex * 0.5, y + ey * 0.4 - 6, x + ex * 0.84, y + ey * 0.84 - 1);
    }
    c.stroke();
    // the stalk: ridged, its cut end pale and fibrous
    solid(c, stalk, { x: x - 10, y: y - 114, w: 40, h: 100 }, 'rubber', '#5a8a34', { line: CARD_LINE * 0.7, ink: LEAF_INK });
    c.strokeStyle = rgba('#2a4a18', 0.55);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x + 2, y - 22);
    c.bezierCurveTo(x + 18, y - 40, x + 20, y - 76, x + 2, y - 104);
    c.stroke();
    c.fillStyle = '#c8d8a0';
    c.beginPath();
    c.ellipse(x - 3, y - 107, 6.5, 3.2, -0.7, 0, TAU);
    c.fill();
    c.strokeStyle = LEAF_INK;
    c.lineWidth = CARD_LINE * 0.6;
    c.stroke();
    c.fillStyle = rgba('#7a9a50', 0.8);
    c.beginPath();
    c.ellipse(x - 3, y - 107, 3, 1.4, -0.7, 0, TAU);
    c.fill();
  }, { a: 1.25, reach: 220, rim: 1, rimW: 3.5, shadeK: 0.95, also: [{ ...MOON, a: 0.5 }] });
  // the chilli's red light up under the sepals' edges (the fruit glows through where they lie on it)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ff6a20', 0.5);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 50, y + 34);
  ctx.quadraticCurveTo(x - 26, y + 26, x - 16, y + 34);
  ctx.moveTo(x - 60, y - 6);
  ctx.quadraticCurveTo(x - 38, y - 2, x - 30, y + 8);
  ctx.stroke();
  ctx.restore();
  // a wet glint on the stalk's top and the cup's
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#e8ffd0', 0.55);
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 14, y - 40);
  ctx.bezierCurveTo(x + 22, y - 56, x + 22, y - 76, x + 10, y - 96);
  ctx.moveTo(x - 4, y - 44);
  ctx.quadraticCurveTo(x - 14, y - 47, x - 22, y - 43);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

// ——— the field ———

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: HY + 8 }, [[0, '#070a22'], [0.45, '#18184a'], [0.8, '#33386a'], [1, '#4a5e78']], 0.05);
  stars(ctx, r, { x: 0, y: 0, w: W, h: HY - 12 }, 50, '#e8eeff');
  // the last of the day, low along the horizon on the left, cool
  const hg = ctx.createRadialGradient(40, HY, 0, 40, HY, 260);
  hg.addColorStop(0, rgba('#7aa0b0', 0.35));
  hg.addColorStop(1, rgba('#7aa0b0', 0));
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, W, HY + 8);
  // a thin moon
  ctx.save();
  glowAt(ctx, MOON.x, MOON.y, 30, '#a8c0ff', 0.3);
  ctx.fillStyle = '#eef2ff';
  ctx.beginPath();
  ctx.arc(MOON.x, MOON.y, 9, Math.PI * 0.1, Math.PI * 1.35);
  ctx.arc(MOON.x + 4, MOON.y - 3, 8.4, Math.PI * 1.22, Math.PI * 0.2, true);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Two folds of far hills and a hedgerow of round trees along the horizon, the chilli's glow on the near ones. */
function far(ctx: Ctx, r: R): void {
  const hill = (pts: [number, number][], col: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, HY + 2);
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.lineTo(W, HY + 2);
    ctx.closePath();
    ctx.fill();
  };
  hill([[0, HY - 20], [90, HY - 30], [180, HY - 20], [280, HY - 26], [380, HY - 16], [470, HY - 32], [560, HY - 24]], '#1c2a48');
  hill([[0, HY - 8], [120, HY - 16], [230, HY - 8], [330, HY - 12], [440, HY - 6], [560, HY - 14]], '#14223a');
  // the hedgerow: round crowns and a few poplars, dark against the sky
  ctx.fillStyle = '#0c1a1c';
  for (let x = -10; x < W + 10; x += 9 + r() * 12) {
    const rr = 4 + r() * 7;
    ctx.beginPath();
    ctx.arc(x, HY - rr * 0.5 + 2, rr, 0, TAU);
    ctx.fill();
  }
  for (const px of [58, 76, 420, 528]) {
    ctx.beginPath();
    ctx.ellipse(px, HY - 16, 5, 20, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillRect(0, HY - 4, W, 7);
  // the sky's cool edge on the crowns' tops
  ctx.strokeStyle = rgba('#6a88b0', 0.25);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, HY - 6);
  ctx.lineTo(W, HY - 6);
  ctx.stroke();
}

/** The meadow: a deep green painted surface, grass blades in perspective (short and fine far off, long near us), the
 *  chilli plants' rows running back to the hedge. */
function meadow(c: Ctx, r: R): void {
  surface(c, r, { x: 0, y: HY, w: W, h: H - HY }, '#2a5a2c', { vary: 0.5, cells: 6, strokes: 1.1, strokeAng: 0, warm: '#4a6a24', cool: '#123a34', mottle: 0.5, seed: 21 });
  // the grass: blades getting longer towards us
  const cols = ['#3a7a34', '#2a6a30', '#4a8a3a', '#225a2a', '#5a9440', '#1e4a28'];
  for (let i = 0; i < 2600; i++) {
    const z = r() ** 0.8;
    const y = HY + 4 + z * (H - HY);
    const x = r() * W;
    const len = 1.5 + z * z * 16;
    const lean = (r() - 0.5) * 0.7;
    c.strokeStyle = cols[Math.floor(r() * cols.length)];
    c.globalAlpha = 0.55 + r() * 0.4;
    c.lineWidth = 0.5 + z * 1.4;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + lean * len * 0.3, y - len * 0.6, x + lean * len, y - len);
    c.stroke();
  }
  c.globalAlpha = 1;
  // the rows of chilli plants running back to the hedge (the near meadow left open where the trail comes in)
  for (let row = -6; row <= 6; row++) {
    const xb = VP.x + row * 116;
    for (let s = 0.05; s < 1.2; s *= 1.18) {
      const x = VP.x + (xb - VP.x) * s + (r() - 0.5) * 4 * s;
      const y = VP.y + (H + 30 - VP.y) * s;
      if (y < HY + 2 || y > H + 12 || (x > 0 && x < 320 && y > 200)) continue;
      plant(c, r, x, y, 5 + s * 70);
    }
  }
}

/** A chilli plant: a bush of long pointed leaves from one stem, each with its midrib and a lit edge, and a pod or two
 *  hanging under them. */
function plant(c: Ctx, r: R, x: number, y: number, s: number): void {
  c.fillStyle = rgba('#04100a', 0.4);
  c.beginPath();
  c.ellipse(x, y, s * 0.4, s * 0.08, 0, 0, TAU);
  c.fill();
  const n = s < 8 ? 5 : 11;
  const greens = ['#2a7a30', '#3a8c36', '#46a040', '#226a2a'];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + ((i / (n - 1)) - 0.5) * 2.6 + (r() - 0.5) * 0.3;
    const len = s * (0.36 + r() * 0.22) * (1 - Math.abs(Math.cos(a)) * 0.15);
    const bx = x + (r() - 0.5) * s * 0.12;
    const by = y - s * 0.12 - r() * s * 0.2;
    const tx = bx + Math.cos(a) * len;
    const ty = by + Math.sin(a) * len * 0.85;
    const nx = -Math.sin(a) * len * 0.34;
    const ny = Math.cos(a) * len * 0.34;
    const mx = (bx + tx) / 2;
    const my = (by + ty) / 2;
    c.fillStyle = greens[Math.floor(r() * greens.length)];
    c.beginPath();
    c.moveTo(bx, by);
    c.quadraticCurveTo(mx + nx, my + ny, tx, ty);
    c.quadraticCurveTo(mx - nx, my - ny, bx, by);
    c.fill();
    if (s > 8) {
      c.strokeStyle = rgba('#0a2a10', 0.6);
      c.lineWidth = Math.max(0.5, s * 0.012);
      c.stroke();
      c.strokeStyle = rgba('#9ad070', 0.6);
      c.beginPath();
      c.moveTo(bx, by);
      c.quadraticCurveTo(mx - nx * 0.9, my - ny * 0.9, tx, ty);
      c.stroke();
      c.strokeStyle = rgba('#0e3a14', 0.55);
      c.beginPath();
      c.moveTo(bx, by);
      c.lineTo(mx + (tx - mx) * 0.6, my + (ty - my) * 0.6);
      c.stroke();
    }
  }
  if (s > 10) {
    for (let i = 0; i < 1 + (r() < 0.5 ? 1 : 0); i++) {
      const px = x + (r() - 0.5) * s * 0.5;
      const py = y - s * (0.16 + r() * 0.14);
      const len = s * 0.2;
      c.strokeStyle = '#4a0606';
      c.lineCap = 'round';
      c.lineWidth = Math.max(1.4, s * 0.075);
      c.beginPath();
      c.moveTo(px, py);
      c.quadraticCurveTo(px + len * 0.3, py + len * 0.6, px - len * 0.15, py + len);
      c.stroke();
      c.strokeStyle = '#c8200e';
      c.lineWidth = Math.max(1, s * 0.055);
      c.stroke();
      c.strokeStyle = rgba('#ffd0b0', 0.7);
      c.lineWidth = Math.max(0.5, s * 0.015);
      c.beginPath();
      c.moveTo(px - s * 0.008, py + len * 0.15);
      c.quadraticCurveTo(px + len * 0.2, py + len * 0.5, px - len * 0.05, py + len * 0.8);
      c.stroke();
    }
  }
}

/** The scorched ground under the chilli: a black burn with glowing specks in it, singed straw-brown grass round it. */
function scorch(ctx: Ctx, r: R): void {
  const cx = RING.x;
  const cy = RING.y - 6;
  // singed grass, brown, round the burn
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 230);
  g.addColorStop(0, rgba('#3a1a08', 0.85));
  g.addColorStop(0.55, rgba('#5a3a14', 0.4));
  g.addColorStop(1, rgba('#5a3a14', 0));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.22);
  ctx.translate(-cx, -cy);
  ctx.fillStyle = g;
  ctx.fillRect(cx - 230, cy - 230, 460, 460);
  // the burn itself, black
  const b = ctx.createRadialGradient(cx, cy, 0, cx, cy, 190);
  b.addColorStop(0, rgba('#060202', 0.95));
  b.addColorStop(0.7, rgba('#0a0404', 0.8));
  b.addColorStop(1, rgba('#0a0404', 0));
  ctx.fillStyle = b;
  ctx.fillRect(cx - 190, cy - 190, 380, 380);
  ctx.restore();
  // the lit ground in front: straw flecks of singed grass and a few dark cracks in the baked soil
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 320; i++) {
    const x = r() * W;
    const y = 214 + r() ** 0.8 * (H - 214);
    const len = 2 + ((y - 214) / (H - 214)) * 7;
    const a = -1.2 - r() * 0.8;
    ctx.strokeStyle = rgba(r() < 0.7 ? '#e8bc68' : '#6a3a14', 0.2 + r() * 0.3);
    ctx.lineWidth = 0.6 + r() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len * 0.6);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#1a0804', 0.45);
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 9; i++) {
    let x = 40 + r() * 480;
    let y = 236 + r() * 56;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 4; j++) {
      x += (r() - 0.5) * 30;
      y += (r() - 0.5) * 6;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // embers in the burn: glowing specks, hotter nearer the chilli
  for (let i = 0; i < 70; i++) {
    const a = r() * TAU;
    const d = Math.sqrt(r());
    const x = cx + Math.cos(a) * d * 200;
    const y = cy + Math.sin(a) * d * 40 + 6;
    const hot = 1 - d;
    ctx.fillStyle = hot > 0.5 ? '#ffc060' : '#ff5a1a';
    ctx.globalAlpha = 0.4 + hot * 0.6;
    ctx.fillRect(x, y, 1.2 + r() * 1.5, 1 + r());
  }
  ctx.restore();
}

/** One footprint burnt into the grass, `s` across, in perspective, the toes pointing up the trail: the grass round it
 *  scorched flat in a straw ring, the sole and toes charred black with ash and cracks in them, a dull ember still in
 *  the heel, the ball and the big toe, a wisp of smoke.
 *  `warm` 0 the oldest … 1 the newest, by the chilli. */
function print(ctx: Ctx, r: R, x: number, y: number, s: number, flip: boolean, warm: number): void {
  const sole = new Path2D();
  sole.ellipse(0, s * 0.36, s * 0.17, s * 0.19, 0, 0, TAU);
  sole.ellipse(s * 0.02, -s * 0.06, s * 0.25, s * 0.22, 0, 0, TAU);
  sole.moveTo(-s * 0.15, s * 0.36);
  sole.quadraticCurveTo(-s * 0.2, s * 0.14, -s * 0.22, -s * 0.06);
  sole.lineTo(s * 0.12, -s * 0.02);
  sole.lineTo(s * 0.08, s * 0.38);
  sole.closePath();
  const toes: [number, number, number][] = [
    [s * 0.18, -s * 0.4, s * 0.09],
    [s * 0.02, -s * 0.45, s * 0.066],
    [-s * 0.1, -s * 0.43, s * 0.06],
    [-s * 0.2, -s * 0.37, s * 0.052],
    [-s * 0.27, -s * 0.28, s * 0.045],
  ];
  const shape = (c: Ctx, grow: number) => {
    c.beginPath();
    for (const [tx, ty, tr] of toes) {
      c.moveTo(tx + tr + grow, ty);
      c.arc(tx, ty, tr + grow, 0, TAU);
    }
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.62);
  ctx.rotate(WALK + Math.PI / 2);
  if (flip) ctx.scale(-1, 1);
  // the grass round it scorched flat: a wide straw-pale ring, browner and burnt at its inner edge
  const ring = (k: number, grow: number, col: string, a: number) => {
    ctx.fillStyle = rgba(col, a);
    ctx.save();
    ctx.scale(k, k * 0.96);
    ctx.fill(sole);
    shape(ctx, grow);
    ctx.fill();
    ctx.restore();
  };
  ring(1.34, 3.4, '#e0bc6a', 0.62);
  ring(1.2, 2.2, '#9a7034', 0.55);
  ring(1.1, 1.4, '#3a200c', 0.85);
  // flattened stalks fanned out from the print in the singed ring
  ctx.strokeStyle = rgba('#c09a50', 0.45);
  ctx.lineWidth = Math.max(0.6, s * 0.012);
  ctx.beginPath();
  for (let i = 0; i < 18; i++) {
    const a = r() * TAU;
    const r0 = s * (0.3 + r() * 0.06);
    ctx.moveTo(Math.cos(a) * r0 * 0.8, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r0 * 1.1, Math.sin(a) * r0 * 1.25);
  }
  ctx.stroke();
  // the char, near black
  ctx.fillStyle = '#0a0604';
  ctx.fill(sole);
  shape(ctx, 0);
  ctx.fill();
  // a thin line of ember still alive round its edge, which keeps the toes apart from the sole
  ctx.strokeStyle = rgba('#ff8a30', 0.75);
  ctx.lineWidth = Math.max(0.7, s * 0.011);
  ctx.stroke(sole);
  shape(ctx, 0);
  ctx.stroke();
  // ash and cracks in it, and a dull ember still alive in the heel, the ball and the big toe
  ctx.save();
  ctx.clip(sole);
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = rgba(r() < 0.6 ? '#5a5048' : '#2a1c14', 0.5 + r() * 0.4);
    ctx.beginPath();
    ctx.ellipse((r() - 0.5) * s * 0.4, (r() - 0.4) * s * 0.8, s * (0.02 + r() * 0.04), s * (0.01 + r() * 0.03), r() * 3, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = rgba('#7a6a60', 0.55);
  ctx.lineWidth = Math.max(0.6, s * 0.014);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    let cx = (r() - 0.5) * s * 0.3;
    let cy = (r() - 0.3) * s * 0.7;
    ctx.moveTo(cx, cy);
    for (let j = 0; j < 3; j++) {
      cx += (r() - 0.5) * s * 0.14;
      cy += (r() - 0.5) * s * 0.14;
      ctx.lineTo(cx, cy);
    }
  }
  ctx.stroke();
  ctx.restore();
  const emberA = 0.45 + warm * 0.45;
  for (const [ex, ey, er] of [[0, s * 0.36, s * 0.12], [s * 0.02, -s * 0.08, s * 0.14]] as const) {
    const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, er);
    g.addColorStop(0, rgba('#e0501a', emberA));
    g.addColorStop(0.5, rgba('#a0200c', emberA * 0.6));
    g.addColorStop(1, rgba('#a0200c', 0));
    ctx.fillStyle = g;
    ctx.fillRect(ex - er, ey - er, er * 2, er * 2);
  }
  const [bx, by, br] = toes[0];
  ctx.fillStyle = rgba('#c83a12', emberA * 0.8);
  ctx.beginPath();
  ctx.arc(bx, by, br * 0.5, 0, TAU);
  ctx.fill();
  ctx.restore();
  // a little of that ember's light on the grass (its wisps of smoke are the still's own layer: live they rise)
  glowAt(ctx, x, y, s * 0.5, '#d0401a', 0.12 + warm * 0.18, 0.6);
  // (the wisps' draws, kept so the rest of the still's grass is as it was)
  r();
  r();
}

/** A print's two wisps of smoke in the still (live they rise off it: spiceAmbient). */
function printWisps(ctx: Ctx, x: number, y: number, s: number, warm: number, seed: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const sx = x + (h01(seed, i) - 0.5) * s * 0.4;
    const top = y - s * (0.9 + warm * 0.3);
    const g = ctx.createLinearGradient(0, y, 0, top);
    g.addColorStop(0, rgba('#b0a0a8', 0.22));
    g.addColorStop(1, rgba('#b0a0a8', 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = 0.8 + s * 0.035;
    ctx.beginPath();
    ctx.moveTo(sx, y - 2);
    ctx.bezierCurveTo(sx - s * 0.3, y - s * 0.3, sx + s * 0.35, y - s * 0.55, sx - s * 0.1, top);
    ctx.stroke();
  }
  ctx.restore();
}

/** A few embers lifting off the chilli's back (the still's own layer: live they rise, spiceAmbient). With `draw` false
 *  it only takes its draws from `r`, so the world after it is as it was. */
function heat(ctx: Ctx, r: R, draw = true): void {
  if (!draw) {
    for (let i = 0; i < 16; i++) {
      r();
      r();
      r();
      r();
    }
    return;
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) {
    const x = 160 + r() * 320;
    const y = 30 + r() * 80;
    const s = 0.8 + r() * 1.4;
    glowAt(ctx, x, y, 5 + s * 3, '#ff6a1a', 0.35);
    ctx.fillStyle = r() < 0.4 ? '#ffe0a0' : '#ffa040';
    ctx.fillRect(x - s / 2, y - s / 2, s, s);
  }
  ctx.restore();
}

/** The near grass, tufts along the bottom edge, dark and rimmed in the chilli's red. */
function nearGrass(ctx: Ctx, r: R): void {
  L.lit(ctx, { x: 0, y: 240, w: W, h: 60 }, (c) => {
    for (let i = 0; i < 70; i++) {
      const x = r() * W;
      if (x > 70 && x < 320 && r() < 0.8) continue;
      const y = H + 4;
      const len = 14 + r() * 34;
      const lean = (r() - 0.5) * 0.9;
      c.strokeStyle = ['#1e4a22', '#2a5a28', '#183a1c'][Math.floor(r() * 3)];
      c.lineWidth = 1.6 + r() * 1.6;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + lean * len * 0.3, y - len * 0.6, x + lean * len, y - len);
      c.stroke();
    }
  }, { a: 1, rim: 0.9, rimW: 2, shadeK: 0.6 });
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  L.lit(ctx, { x: 0, y: HY, w: W, h: H - HY }, (c) => meadow(c, r), { a: 1.4, reach: 320, rim: 1, rimW: 2.2, shadeK: 0.9, also: [{ ...MOON, a: 0.2, rim: 0 }, { x: W / 2, y: -260, col: '#4a9a5a', a: 1, reach: 760 }] });
  // (the hedge over the meadow's top edge)
  far(ctx, r);
  L.surround(ctx, 0.85);
  scorch(ctx, r);
  // the glow behind the chilli and its light on the meadow
  L.bloom(ctx, 0.7, 120);
  L.pool(ctx, RING.x, RING.y + 14, 300, 86, 0.6);
  // (and on down the trail towards us)
  L.pool(ctx, 150, 268, 190, 50, 0.35);
  PRINTS.forEach((p, i) => print(ctx, r, p.x, p.y, p.s, p.flip, i / (PRINTS.length - 1)));
  // the chilli, resting on its belly
  L.contact(ctx, RING.x, RING.y - 2, 170, 12, 1);
  L.contact(ctx, RING.x + 10, RING.y - 5, 120, 5, 1);
  L.contact(ctx, RING.x + 10, RING.y - 6, 90, 3, 1);
  // the chilli's own light warming the shadow's front edge
  glowAt(ctx, RING.x, RING.y + 6, 150, '#ff6a20', 0.22, 0.12);
  body(ctx);
  shine(ctx);
  cap(ctx);
  heat(ctx, r, false);
  nearGrass(ctx, r);
}

export const SPICEMASTER_CARD: CardSceneSpec = {
  id: 'spicemaster',
  frame: 'window',
  motion: 'idle',
  focus: { x: 250, y: 185, r: 150 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    // the prints' wisps of smoke and the embers over the chilli as the still holds them (live they rise: spiceAmbient)
    {
      id: 'smoulder',
      motion: 'sprite',
      stillOnly: true,
      box: { x: 0, y: 20, w: 500, h: 260 },
      draw: (ctx, r) => {
        ctx.save();
        ctx.clip(OUTSIDE, 'evenodd');
        PRINTS.forEach((p, i) => printWisps(ctx, p.x, p.y, p.s, i / (PRINTS.length - 1), i));
        ctx.restore();
        heat(ctx, r);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2 }),
  shade: L.shade({ w: W, h: H }, 0.5),
};

/** The beat's length (s): its ramps at the edges are 0.1 s of it. */
const DUR = 2;

/** A fixed hash of (i, j) in 0…1 (the ambient never draws crand). */
function h01(i: number, j: number): number {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** A wisp's stroke: faint at its root, fading out at its top, in soft bands that run up it as `ph` grows (a whole
 *  band each 1 of `ph`, so whole numbers a loop come round seamlessly). */
function wispGrad(ctx: Ctx, y0: number, y1: number, col: string, a: number, ph: number, nb = 3): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (let j = 0; j <= 16; j++) {
    const o = j / 16;
    const env = sat(o / 0.15) * (1 - o) ** 1.2;
    const band = 0.5 + 0.5 * (0.5 + 0.5 * Math.cos(TAU * (o * nb - ph)));
    g.addColorStop(o, rgba(col, a * env * band));
  }
  return g;
}

/** The chilli's outline (its top edge out along the spine, its belly back), and everything outside it (even-odd with
 *  the card): the prints' smoke rises behind the chilli, so it's drawn only outside it. */
const OUTSIDE = (() => {
  const top: [number, number][] = [];
  const bot: [number, number][] = [];
  for (const q of SAMPLES) {
    // (the normal that points up the card, and the one down)
    const [nx, ny] = q.tx > 0 ? [q.ty, -q.tx] : [-q.ty, q.tx];
    top.push([q.x + nx * q.r, q.y + ny * q.r]);
    bot.push([q.x - nx * q.r, q.y - ny * q.r]);
  }
  const p = new Path2D();
  p.rect(-20, -20, W + 40, H + 40);
  [...top, ...bot.reverse()].forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
})();

/** A point on the chilli's back at t along it (a little in from its top edge), where an ember lifts off. */
function backAt(t: number): [number, number] {
  const [x, y, tx, ty] = spineAt(t);
  const [nx, ny] = tx > 0 ? [ty, -tx] : [-ty, tx];
  const r = radiusAt(t) * 0.86;
  return [x + nx * r, y + ny * r];
}

/** A print's smouldering embers on the card: its heel and its ball (the print's own frame, as `print` lays it). */
function printEmbers(p: (typeof PRINTS)[number]): [number, number][] {
  const a = WALK + Math.PI / 2;
  const c = Math.cos(a);
  const sn = Math.sin(a);
  return ([[0, p.s * 0.36], [p.s * 0.02, -p.s * 0.08]] as const).map(([lx0, ly]) => {
    const lx = p.flip ? -lx0 : lx0;
    return [p.x + lx * c - ly * sn, p.y + (lx * sn + ly * c) * 0.62];
  });
}

/** The ambient (all loop, under the beat): embers lifting off the chilli's back all the time, wobbling up into the dusk
 *  and cooling as they go; the heat over its back rippling up; the prints still smouldering, their embers breathing and
 *  their smoke rising and curling (behind the chilli); and the chilli's own glow breathing. */
function spiceAmbient(k: CardLive) {
  const NE = k.calm ? 12 : 34;
  const embers = Array.from({ length: NE }, (_, i) => {
    const t = 0.3 + h01(i, 1) * 0.55;
    const [x, y] = backAt(t);
    return {
      x,
      y,
      c: 1 + Math.floor(h01(i, 2) * 2),
      ph: h01(i, 3),
      up: 64 + h01(i, 4) * 64,
      drift: (h01(i, 5) - 0.4) * 24,
      sway: 3 + h01(i, 6) * 6,
      sw: 2 + Math.floor(h01(i, 7) * 3),
      s: 1.6 + h01(i, 8) * 1.4,
      hot: h01(i, 9),
    };
  });
  // the heat's ripples over the chilli's back: faint lines of shimmer lifting off it and wavering as they rise
  const NR = k.calm ? 3 : 6;
  const ripples = Array.from({ length: NR }, (_, i) => ({ ph: i / NR + 0.07 * h01(i, 21), t0: 0.36 + h01(i, 22) * 0.12, t1: 0.7 + h01(i, 23) * 0.15 }));
  // the prints' smoke: two wisps a print, each a curl rising off it, its dashes running up it
  const wisps = PRINTS.flatMap((p, i) => [0, 1].map((j) => ({ p, warm: i / (PRINTS.length - 1), sx: p.x + (h01(i, j) - 0.5) * p.s * 0.4, ph: h01(i * 2 + j, 31) })));
  const smoulder = PRINTS.flatMap((p, i) => printEmbers(p).map(([x, y], j) => ({ x, y, s: p.s, warm: i / (PRINTS.length - 1), ph: h01(i * 2 + j, 41) })));
  return {
    draw(ctx: Ctx, p: number) {
      // the chilli's glow breathing (two slow swells a loop)
      glowFast(ctx, L.x, L.y, 240, '#ff4a14', 0.07 + 0.05 * Math.sin(TAU * 2 * p));
      // the prints' embers, each breathing on its own
      for (const e of smoulder) {
        const b = 0.5 + 0.5 * Math.sin(TAU * (3 * p + e.ph));
        glowFast(ctx, e.x, e.y, e.s * 0.2, '#ff6a1a', (0.16 + 0.2 * e.warm) * b);
      }
      // their smoke, behind the chilli
      ctx.save();
      ctx.clip(OUTSIDE, 'evenodd');
      ctx.lineCap = 'round';
      for (const w of wisps) {
        const { y, s } = w.p;
        const top = y - s * (0.9 + w.warm * 0.3);
        const sw = Math.sin(TAU * (p + w.ph)) * s * 0.12;
        ctx.strokeStyle = wispGrad(ctx, y, top, '#b0a0a8', 0.7, 3 * p + w.ph);
        ctx.lineWidth = 1.2 + s * 0.05;
        ctx.beginPath();
        ctx.moveTo(w.sx, y - 2);
        ctx.bezierCurveTo(w.sx - s * 0.3 + sw, y - s * 0.3, w.sx + s * 0.35 - sw, y - s * 0.55, w.sx - s * 0.1 + sw * 1.4, top);
        ctx.stroke();
      }
      ctx.restore();
      // the heat rippling up off its back
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const q of ripples) {
        const f = (p * 2 + q.ph) % 1;
        const a = Math.sin(Math.PI * f) ** 1.5 * 0.2;
        if (a < 0.004) continue;
        ctx.strokeStyle = rgba('#ff9a50', a);
        ctx.lineWidth = 3 - 1.2 * f;
        ctx.beginPath();
        for (let j = 0; j <= 16; j++) {
          const t = q.t0 + ((q.t1 - q.t0) * j) / 16;
          const [bx, by] = backAt(t);
          const x = bx + Math.sin(TAU * (2 * p + j * 0.09)) * 2;
          const y = by - 6 - f * 46 + Math.sin(j * 1.3 + TAU * (3 * p + q.ph)) * (1.5 + f * 3);
          if (j) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
      // the embers lifting off it
      ctx.save();
      for (const e of embers) {
        const f = (e.ph + e.c * p) % 1;
        // (full on for most of the way up, so it shows against the dark sky, fading out at the top)
        const a = sat(f / 0.08) * sat((1 - f) / 0.4);
        if (a < 0.01) continue;
        const x = e.x + e.drift * f + Math.sin(TAU * (e.sw * p + e.ph)) * e.sway * f;
        const y = e.y - e.up * f;
        const hot = 1 - f * (0.6 + 0.4 * e.hot);
        glowFast(ctx, x, y, 3 + e.s * 2.4, '#ff5a14', 0.6 * a);
        ctx.fillStyle = rgba(mix('#ff7a2a', '#fff0c8', hot), a);
        ctx.beginPath();
        ctx.arc(x, y, e.s * 0.5, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    },
  };
}

registerCardScene(
  SPICEMASTER_CARD,
  rareLive({
    loop: 5.5,
    at: 1.8,
    dur: DUR,
    ambient: spiceAmbient,
    setup() {
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the chilli throbs
          const f = bump(u, 0.22);
          glowFast(ctx, L.x, L.y, 260, '#ff4a14', 0.32 * f);
          glowFast(ctx, L.x, L.y + 6, 110, '#ffb060', 0.28 * f);
          // a ring of heat runs out over the grass
          const v = Math.min(1, u / 0.7);
          if (v < 1) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            // (its near half only: the far half is behind the chilli)
            const rx = 150 + v * 140;
            const ry = 12 + v * 40;
            const fade = (1 - v) ** 1.5 * rise(u, 0.1 / DUR);
            ctx.beginPath();
            ctx.ellipse(RING.x, RING.y - 4, rx, ry, 0, 0, Math.PI);
            ctx.strokeStyle = rgba('#ff5a14', 0.7 * fade);
            ctx.lineWidth = 14 * (1 - v) + 4;
            ctx.stroke();
            ctx.strokeStyle = rgba('#ffc060', 0.8 * fade);
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.restore();
          }
          // the trail flares back up, from the chilli out to the oldest print
          for (let i = PRINTS.length - 1; i >= 0; i--) {
            const p = PRINTS[i];
            const g = bump(Math.max(0, Math.min(1, (u - 0.12 - (PRINTS.length - 1 - i) * 0.09) / 0.42)), 0.3);
            if (g > 0) {
              glowFast(ctx, p.x, p.y, p.s * 1.1, '#ff6a1a', 0.8 * g);
              glowFast(ctx, p.x, p.y, p.s * 0.45, '#ffd080', 0.7 * g);
            }
          }
          // embers lift off its back
          for (let i = 0; i < 7; i++) {
            const w = (u - i * 0.06) / 0.6;
            if (w <= 0 || w >= 1) continue;
            const x = 172 + i * 40 + Math.sin(w * 5 + i) * 10;
            const y = 118 - (i % 3) * 14 - w * 90;
            const a = bump(w, 0.2);
            glowFast(ctx, x, y, 9, '#ff7a2a', 0.6 * a);
            ctx.fillStyle = rgba(mix('#ffa040', '#ffe8b0', (i % 2) * 0.6), a);
            ctx.fillRect(x - 1.1, y - 1.1, 2.2, 2.2);
          }
        },
      };
    },
  }),
);
