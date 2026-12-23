// Shiny Radar's card (Rare: a still and one idle beat; the gate's SR5, the metal detector, with the pilot's re-check:
// the buried shiny foot's sparkle is the light; painted in Rare batch 10, 2026-12-15). The card doubles what a shiny foot
// is worth, so the detector finds one: a dark ploughed field at dusk, a metal detector's coil swept low over the furrows,
// and just past it a shiny foot buried in the soil, only its golden toes poking up through a heaved, cracked mound,
// blazing: its sparkle the one light, raking gold along the furrows. The detector's beep ring glows round its coil. No
// one holds it in the picture: its shaft runs out of the frame. Every few seconds it beeps: rings run out from the coil,
// the toes flare and a sparkle bursts.
//
// Lit with the kit's lighting pass (keyLight): the toes' sparkle is the light, white-gold, low on the ground; the field
// falls away from it into a violet-navy dusk, the last of the sunset low on the horizon the cool sky's only warmth. The
// field is ray-marched pixel by pixel as a height field in a real perspective (furrows running to the horizon, clods,
// stones, stubble, the heaved mound round the toes with its cracks), lit by the sparkle as a point light just over the
// soil, so every ridge catches gold on the side towards it and throws a long shadow away; the dusk sky lights the tops.
//
// Far to near: the sky and the hedgerow, the field (ray-marched), the light up through the cracks, the toes (the game's
// own foot, turned toes-up and buried) (still); the detector and its rings (a sprite). Live: the beep (rings, flare,
// sparkle; top); between beeps the detector sweeps (turned about its grip), and all loop the toes wink and dust rises
// in the shafts (the ambient: loops never pause).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { RARE_BUDGET, type RareAmbient, ambientMotes, bump, flash, rareLive, rise } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { pose, pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

// ——— the camera (world units; x right, y down, z away; the eye at the origin, HC over the field) ———

const CX = 270;
const HY = 50;
const FL = 500;
const HC = 0.62;
/** The toes: where they poke up through the soil (world x, z). */
const XS = 0.12;
const ZS = 1.95;
/** The sparkle's light, a little over the soil at the toes. */
const SPARK_W: [number, number, number] = [XS, HC - 0.16, ZS];
/** The furrows: their spacing and depth (world units). */
const FURROW = 0.42;
const DEPTH = 0.09;
/** The slab of heights a ray is marched down through, in this many levels. */
const AMAX = 0.2;
const LEVELS = 44;

const proj = (x: number, y: number, z: number): [number, number] => [CX + (FL * x) / z, HY + (FL * y) / z];
/** The toes' place on screen (the mound's top), and how big the foot is drawn (card units). */
const TOES = (() => {
  const [x, y] = proj(XS, HC - 0.075, ZS);
  return { x, y, w: 186 };
})();
/** The detector's coil: hovering just over the soil to the left of the toes (world), its radius. */
const COIL = { x: XS - 0.62, z: ZS - 0.12, h: 0.09, r: 0.29 };

/** The one light: the buried foot's sparkle, white-gold, low on the soil; the dusk a violet navy, the shade cool. */
const L = keyLight({ x: TOES.x, y: TOES.y - 14, col: '#ffcc50', reach: 240, dark: '#070612', fill: '#2e3668', hot: '#fffbe8', rimCol: '#ffe9a0' });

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
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const fbm = (x: number, y: number): number => vnoise(x, y) * 0.5 + vnoise(x * 2.03 + 5, y * 2.03 + 1) * 0.3 + vnoise(x * 4.1 + 3, y * 4.1 + 7) * 0.2;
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

// ——— the field's height ———

/** The mound heaved up round the toes: its height, and its cracks (0 none … 1 in one). */
function mound(x: number, z: number): number {
  const d = Math.hypot(x - XS, (z - ZS) * 1.15);
  return 0.075 * Math.exp(-((d / 0.28) ** 2));
}
function crackAt(x: number, z: number): number {
  const dx = x - XS;
  const dz = z - ZS;
  const d = Math.hypot(dx, dz * 1.15);
  if (d > 0.42 || d < 0.04) return 0;
  const ang = Math.atan2(dz, dx);
  // seven cracks radiating from the toes, wandering
  const k = (ang / TAU) * 7 + fbm(d * 6, ang * 2) * 0.9;
  const f = Math.abs(k - Math.round(k));
  const w = 0.07 * (1 - d / 0.42);
  return f < w ? (1 - f / w) * (1 - smooth(0.25, 0.42, d)) : 0;
}

/** The field's height over its base at (x, z): the furrows' ridges running away from us, clods, the mound; `full` adds
 *  the small clods and the cracks. */
function heightAt(x: number, z: number, full: boolean): number {
  // the ridges: a rounded crest every FURROW, a little wavering
  const u = x / FURROW + Math.sin(z * 1.3) * 0.12;
  const f = u - Math.floor(u);
  let a = DEPTH * (0.5 + 0.5 * Math.cos((f - 0.5) * TAU)) ** 1.4;
  // the plough's clods along them
  a += (fbm(x * 9, z * 5) - 0.5) * 0.03 * (0.4 + 0.6 * smooth(1.2, 2.2, z));
  // big turned clods near us, the plough's slices of earth lying over along the ridges
  const near = 1 - smooth(1.5, 2.4, z);
  if (near > 0) a += (Math.abs(vnoise(x * 6 + 3, z * 4) - 0.5) * 2 - 0.4) * 0.02 * near;
  if (full) a += (vnoise(x * 40, z * 30) - 0.5) * 0.012 * smooth(1.2, 2.2, z);
  // the mound round the toes, flattening the furrows there
  const m = mound(x, z);
  const mk = smooth(0.09, 0.0, Math.hypot(x - XS, (z - ZS) * 1.15) - 0.3);
  a = a * (1 - mk * 0.6) + m;
  if (full) a -= crackAt(x, z) * 0.02;
  return a;
}

// ——— the field, ray-marched ———

const SOIL: [RGB, RGB] = [hex('#7a563c'), hex('#2a1c16')];
const SKY_DIR = norm3([0.05, -0.75, 0.66]);
const SKY_COL: RGB = [0.5, 0.5, 0.86];
const GOLD: RGB = [1, 0.78, 0.36];

/** How much of the sparkle reaches (x, z) at height a: a short march towards it over the furrows. */
function sparkVis(x: number, a: number, z: number): number {
  const dx = SPARK_W[0] - x;
  const dy = HC - SPARK_W[1] - a;
  const dz = SPARK_W[2] - z;
  const l = Math.hypot(dx, dy, dz);
  const steps = 9;
  const span = Math.min(l, 0.5);
  let vis = 1;
  for (let i = 1; i <= steps; i++) {
    const s = (i / steps) * span;
    const qa = a + (dy / l) * s + 0.002;
    if (heightAt(x + (dx / l) * s, z + (dz / l) * s, false) > qa) vis -= 0.16;
  }
  return Math.max(0, vis);
}

/** One ray through screen (x, y): its colour into `out` (0…255) and a code for what it met. */
function fieldAt(x: number, y: number, out: RGB): number {
  const dy = (y - HY) / FL;
  const dx = (x - CX) / FL;
  if (dy <= 0.0005) {
    out[0] = out[1] = out[2] = 0;
    return 0;
  }
  let prevA = AMAX;
  let hitA = 0;
  let found = false;
  for (let s = 1; s <= LEVELS && !found; s++) {
    const a = AMAX * (1 - s / LEVELS) - 0.03;
    const t = (HC - a) / dy;
    if (heightAt(t * dx, t, false) + 0.008 >= a) {
      let lo = a;
      let hi = prevA;
      if (heightAt(t * dx, t, true) < a) {
        prevA = a;
        continue;
      }
      for (let b = 0; b < 6; b++) {
        const mid = (lo + hi) / 2;
        const tm = (HC - mid) / dy;
        if (heightAt(tm * dx, tm, true) >= mid) lo = mid;
        else hi = mid;
      }
      hitA = lo;
      found = true;
    }
    prevA = a;
  }
  const t = (HC - hitA) / dy;
  const X = t * dx;
  const Z = t;
  const e = 0.004;
  const gx = (heightAt(X + e, Z, true) - heightAt(X - e, Z, true)) / (2 * e);
  const gz = (heightAt(X, Z + e, true) - heightAt(X, Z - e, true)) / (2 * e);
  const n = norm3([-gx, -1, -gz]);
  // the soil: dark loam, the clods' tops drier and paler, stones, stubble, damp in the furrows' bottoms
  const crest = sat(hitA / DEPTH);
  let c = lerp3(SOIL[1], SOIL[0], sat(0.25 + crest * 0.6 + (fbm(X * 6, Z * 6) - 0.5) * 0.6));
  const st = vnoise(X * 26, Z * 26);
  let ks = 0.08;
  let p = 10;
  if (st > 0.86) {
    // a stone: pale, smooth, catching a glint
    c = lerp3(c, hex('#a89a88'), smooth(0.86, 0.92, st));
    ks = 0.7;
    p = 50;
  }
  const straw = vnoise(X * 60 + Z * 8, Z * 14);
  if (straw > 0.93 && st <= 0.86) c = lerp3(c, hex('#8a6a40'), 0.5);
  // the cracks in the mound: the light from the toes coming up through them
  const ck = crackAt(X, Z);
  // the sparkle's light: a point just over the soil at the toes, raking along the ridges, shadowed by them
  const P: [number, number, number] = [X, HC - hitA, Z];
  const lv: [number, number, number] = [SPARK_W[0] - P[0], SPARK_W[1] - P[1], SPARK_W[2] - P[2]];
  const dist = Math.hypot(...lv);
  const l = norm3(lv);
  const ndl = n[0] * l[0] + n[1] * l[1] + n[2] * l[2];
  const fall = 2.6 / (1 + (dist / 0.75) ** 1.6);
  const vis = dist < 0.25 ? 1 : sparkVis(X, hitA, Z);
  const diff = Math.max(0, ndl) * fall * vis;
  const v = norm3([-P[0], -P[1], -P[2]]);
  const hv = norm3([l[0] + v[0], l[1] + v[1], l[2] + v[2]]);
  const spec = Math.max(0, n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]) ** p * ks * fall * vis * 1.5;
  // the dusk sky on the tops, a cool ambient in the furrows
  const sky = Math.max(0, n[0] * SKY_DIR[0] + n[1] * SKY_DIR[1] + n[2] * SKY_DIR[2]) ** 3 * 0.9;
  const amb = 0.07 + crest * 0.05;
  let r = c[0] * (amb + sky * SKY_COL[0] + diff * GOLD[0]) + spec * 255;
  let g = c[1] * (amb + sky * SKY_COL[1] + diff * GOLD[1]) + spec * 235;
  let b = c[2] * (amb * 1.3 + sky * SKY_COL[2] + diff * GOLD[2]) + spec * 180;
  if (ck > 0) {
    const k = ck * (1 - smooth(0.1, 0.4, Math.hypot(X - XS, (Z - ZS) * 1.15)));
    r += 255 * k;
    g += 210 * k;
    b += 110 * k;
  }
  // the far field fading into the dusk haze
  const haze = smooth(4, 14, Z);
  r = r * (1 - haze) + 30 * haze;
  g = g * (1 - haze) + 22 * haze;
  b = b * (1 - haze) + 44 * haze;
  out[0] = tone(r);
  out[1] = tone(g);
  out[2] = tone(b);
  return (st > 0.86 ? 1 : 0) + (ck > 0 ? 2 : 0) + (crest > 0.6 ? 4 : 0);
}

const tone = (v: number): number => (v < 160 ? v : 255 - 95 * Math.exp(-(v - 160) / 95));

function field(ctx: Ctx): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const y0 = HY + 1;
  const w = Math.ceil(W * k);
  const h = Math.ceil((H - y0) * k);
  const [cv, cg] = makeCanvas(w, h);
  const img = cg.createImageData(w, h);
  const d = img.data;
  const rgb: RGB = [0, 0, 0];
  const code = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      code[j * w + i] = fieldAt((i + 0.5) / k, y0 + (j + 0.5) / k, rgb);
      const q = (j * w + i) * 4;
      d[q] = rgb[0];
      d[q + 1] = rgb[1];
      d[q + 2] = rgb[2];
      d[q + 3] = 255;
    }
  }
  // the edges (stones, cracks, crests) sampled again 2 × 2
  for (let j = 1; j < h - 1; j++) {
    for (let i = 1; i < w - 1; i++) {
      const c = code[j * w + i];
      if (c === code[j * w + i - 1] && c === code[j * w + i + 1] && c === code[(j - 1) * w + i] && c === code[(j + 1) * w + i]) continue;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let s = 0; s < 4; s++) {
        fieldAt((i + 0.25 + (s % 2) * 0.5) / k, y0 + (j + 0.25 + (s >> 1) * 0.5) / k, rgb);
        r += rgb[0];
        g += rgb[1];
        b += rgb[2];
      }
      const q = (j * w + i) * 4;
      d[q] = r / 4;
      d[q + 1] = g / 4;
      d[q + 2] = b / 4;
    }
  }
  cg.putImageData(img, 0, 0);
  ctx.drawImage(cv, 0, y0, W, H - y0);
  cv.width = cv.height = 0;
}

// ——— the dusk ———

function sky(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, HY + 4);
  g.addColorStop(0, '#0e1230');
  g.addColorStop(0.55, '#1e1a44');
  g.addColorStop(0.85, '#4a2a50');
  g.addColorStop(1, '#a0504a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HY + 4);
  for (let i = 0; i < 46; i++) {
    const x = hash(i, 3) * W;
    const y = hash(i, 4) * (HY - 30);
    ctx.fillStyle = rgba('#e8eeff', (0.2 + hash(i, 5) * 0.6) * (1 - y / HY));
    ctx.fillRect(x, y, 1.1, 1.1);
  }
  // a thin new moon, the cool fill
  ctx.fillStyle = '#dfe6ff';
  ctx.beginPath();
  ctx.arc(468, 30, 8, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#0c0e2a';
  ctx.beginPath();
  ctx.arc(472, 27, 7.6, 0, TAU);
  ctx.fill();
  glowAt(ctx, 466, 32, 30, '#8a9ae8', 0.2);
  // the last of the sunset low along the horizon, to the left
  glowAt(ctx, 120, HY + 6, 180, '#d06048', 0.25, 0.25);
}

/** The hedgerow along the field's far edge: a dark line of hedge and two trees against the sunset, an oak and a thorn. */
function hedgerow(ctx: Ctx): void {
  ctx.fillStyle = '#0c0a1a';
  ctx.beginPath();
  ctx.moveTo(0, HY + 2);
  for (let x = 0; x <= W; x += 3) ctx.lineTo(x, HY - 6 - fbm(x * 0.05, 1) * 10 - vnoise(x * 0.4, 2) * 3);
  ctx.lineTo(W, HY + 2);
  ctx.closePath();
  ctx.fill();
  // an oak: a broad crown on a short trunk
  ctx.fillRect(84, HY - 40, 4, 34);
  ctx.beginPath();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    const r = 22 + vnoise(i, 3) * 9;
    const ex = 86 + Math.cos(a) * r * 0.9;
    const ey = HY - 52 + Math.sin(a) * r * 0.55;
    ctx.moveTo(ex + 12, ey);
    ctx.ellipse(ex, ey, 12, 10, 0, 0, TAU);
  }
  ctx.fill();
  // a thin thorn tree further right
  ctx.beginPath();
  ctx.moveTo(398, HY - 8);
  ctx.lineTo(400, HY - 30);
  ctx.lineTo(392, HY - 42);
  ctx.moveTo(400, HY - 30);
  ctx.lineTo(410, HY - 44);
  ctx.strokeStyle = '#0c0a1a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(401, HY - 44, 16, 7, -0.1, 0, TAU);
  ctx.fill();
  // the sunset's thin rim along the hedge's top on the left
  ctx.strokeStyle = rgba('#e08060', 0.25);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= 260; x += 3) ctx.lineTo(x, HY - 6 - fbm(x * 0.05, 1) * 10 - vnoise(x * 0.4, 2) * 3);
  ctx.stroke();
}

// ——— the toes ———

/** The shiny foot's own light: white-gold from inside, warm gold in its shade, a hot rim (in the foot's own frame: it
 *  is drawn turned over, so its lower right is the picture's upper left). */
const SHINY: FootLight = {
  key: { from: [0.6, 0.75], lit: '#fff6d4', shade: '#7a4a14' },
  wash: '#ffd870',
  rims: [{ from: [0.7, 0.7], col: '#fff4c0', a: 1, w: 3.5 }, { from: [-0.9, -0.1], col: '#7a84d8', a: 0.7, w: 3 }],
};

/** How far the buried foot leans over in the mound (radians): its toes at a slant, the big toe highest. */
const TOE_TILT = 0.28;
/** How much of the foot shows above the soil (card units, from the tips down). */
const SHOW = 66;
/** The creases between its toes (x, y at the top of each, length) and a glint on each toe's shoulder (x, y, r). */
const CREASES: [number, number, number][] = (
  [
    [-49, -69, 40],
    [-15, -61, 38],
    [14, -43, 30],
    [45, -30, 24],
  ] as const
).map(([x, y, l]) => [TOES.x + x, TOES.y + y, l]);
const GLINTS: [number, number, number][] = (
  [
    [-91, -65, 7],
    [-42, -50, 4],
    [-11, -43, 4],
    [19, -25, 3.5],
    [49, -14, 3],
  ] as const
).map(([x, y, r]) => [TOES.x + x, TOES.y + y, r]);

/** The buried foot: the game's own (Barefoot Bob, shiny), turned toes-up and sunk in the mound so only its toes show,
 *  golden; the soil heaped round their base, the shine sweeping across them. */
function toes(ctx: Ctx): void {
  const f = litFoot('bob', pose({ curl: -0.55, wiggle: [0.8, -0.5, 0.55, -0.5, 0.75] }), TOES.w, { leg: 40, light: SHINY });
  const tipY = TOES.y - SHOW + 6;
  // drawn on its own so its shading stays on the gold
  const k = Math.min(2, pxPerUnit(ctx));
  const ox = TOES.x - TOES.w;
  const [cv, fg] = makeCanvas(TOES.w * 2 * k, (TOES.y + 2) * k);
  fg.setTransform(k, 0, 0, k, -ox * k, 0);
  // (turned over about the sole's line: the toes up, the rest of it down in the earth)
  drawLitFoot(fg, f, { tilt: Math.PI + TOE_TILT, sx: 1, sy: 1, lift: 0 }, TOES.x, tipY, TOES.w);
  fg.globalCompositeOperation = 'source-atop';
  // its form: the light from the sparkle over its upper left, deep amber falling away to the lower right
  const dg = fg.createLinearGradient(TOES.x - 80, tipY - 10, TOES.x + 70, TOES.y);
  dg.addColorStop(0, rgba('#ffe27a', 0.35));
  dg.addColorStop(0.45, rgba('#e8901e', 0));
  dg.addColorStop(1, rgba('#7a2c06', 0.6));
  fg.fillStyle = dg;
  fg.fillRect(ox, 0, TOES.w * 2, TOES.y + 2);
  // a paler, cooler gold on the big toe, warmer and deeper on the little ones
  glowFast(fg, TOES.x - 72, TOES.y - 60, 44, '#fff2b0', 0.3);
  glowFast(fg, TOES.x + 48, TOES.y - 18, 40, '#ff8a20', 0.25);
  // the creases between the toes, running down into the foot
  for (const [x, y, len] of CREASES) {
    const cg = fg.createLinearGradient(x, y, x - 0.28 * len, y + len);
    cg.addColorStop(0, rgba('#5a2004', 0.85));
    cg.addColorStop(1, rgba('#5a2004', 0));
    fg.strokeStyle = cg;
    fg.lineWidth = 2.2;
    fg.beginPath();
    fg.moveTo(x, y);
    fg.quadraticCurveTo(x - 0.1 * len, y + len * 0.5, x - 0.28 * len, y + len);
    fg.stroke();
  }
  // down in the earth: dark where the soil closes round them
  const bg = fg.createLinearGradient(0, TOES.y - 22, 0, TOES.y + 2);
  bg.addColorStop(0, rgba('#3a1404', 0));
  bg.addColorStop(0.6, rgba('#3a1404', 0.55));
  bg.addColorStop(1, rgba('#1a0a04', 0.95));
  fg.fillStyle = bg;
  fg.fillRect(ox, TOES.y - 22, TOES.w * 2, 24);
  // the shine sweeping across the gold, and a hot glint on each toe's shoulder
  const sg = fg.createLinearGradient(TOES.x - 50, tipY - 10, TOES.x + 30, tipY + 40);
  sg.addColorStop(0.35, rgba('#ffffff', 0));
  sg.addColorStop(0.5, rgba('#fffbe8', 0.45));
  sg.addColorStop(0.62, rgba('#ffffff', 0));
  fg.fillStyle = sg;
  fg.fillRect(ox, tipY - 20, TOES.w * 2, SHOW + 30);
  // a hot rim round the little toes' upper left edges, to stand them off the soil
  for (const [x, y, r] of [
    [TOES.x + 30, TOES.y - 26, 15],
    [TOES.x + 60, TOES.y - 14, 13],
  ] as const) {
    fg.strokeStyle = rgba('#fff4c0', 0.7);
    fg.lineWidth = 1.6;
    fg.beginPath();
    fg.arc(x, y, r - 1, Math.PI * 1.0, Math.PI * 1.45);
    fg.stroke();
  }
  for (const [x, y, r] of GLINTS) {
    glowFast(fg, x, y, r * 1.4, '#fff4c8', 0.5);
    fg.fillStyle = rgba('#ffffff', 0.9);
    fg.beginPath();
    fg.ellipse(x, y, r * 0.32, r * 0.6, -0.5, 0, TAU);
    fg.fill();
  }
  fg.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, ox, 0, cv.width / k, cv.height / k);
  cv.width = cv.height = 0;
  // the earth heaved up round their base: a ragged lip of broken soil, clods piled highest in the middle, their tops
  // lit gold by the toes over them, their faces towards us dark, a few crumbs rolling down
  const lip = (x: number) => TOES.y + 6 - 13 * Math.exp(-(((x - TOES.x) / (TOES.w * 0.42)) ** 2)) + (vnoise(x * 0.25, 3) - 0.5) * 5;
  ctx.beginPath();
  ctx.moveTo(TOES.x - TOES.w * 0.9, TOES.y + 30);
  for (let x = TOES.x - TOES.w * 0.9; x <= TOES.x + TOES.w * 0.9; x += 2) ctx.lineTo(x, lip(x) + 18 * smooth(TOES.w * 0.45, TOES.w * 0.9, Math.abs(x - TOES.x)));
  ctx.lineTo(TOES.x + TOES.w * 0.9, TOES.y + 30);
  ctx.closePath();
  const mg = ctx.createLinearGradient(0, TOES.y - 8, 0, TOES.y + 30);
  mg.addColorStop(0, '#8a5a34');
  mg.addColorStop(0.3, '#3a2418');
  mg.addColorStop(0.75, rgba('#1a100c', 0.85));
  mg.addColorStop(1, rgba('#1a100c', 0));
  ctx.fillStyle = mg;
  ctx.fill();
  // the dark collar where the soil closes round the toes
  ctx.strokeStyle = rgba('#1a0f08', 0.9);
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let x = TOES.x - TOES.w * 0.55; x <= TOES.x + TOES.w * 0.55; x += 2) {
    if (x === TOES.x - TOES.w * 0.55) ctx.moveTo(x, lip(x) - 1);
    else ctx.lineTo(x, lip(x) - 1);
  }
  ctx.stroke();
  const clods: [number, number, number][] = [];
  for (let i = 0; i < 32; i++) {
    const u = hash(i, 7) * 2 - 1;
    const x = TOES.x + u * TOES.w * 0.75;
    const y = lip(x) - 2 + hash(i, 8) * 18 + Math.abs(u) * 10;
    clods.push([x, y, 4 + hash(i, 9) * 7 * (1 - Math.abs(u) * 0.5)]);
  }
  // and a few big ones lying against the toes' bases
  for (const [dx, dy, r] of [
    [-62, 0, 11],
    [-8, 3, 9],
    [36, 1, 10],
  ] as const)
    clods.push([TOES.x + dx, lip(TOES.x + dx) + dy, r]);
  clods.sort((p, q) => p[1] - q[1]);
  for (const [i, [x, y, r]] of clods.entries()) {
    const near = Math.exp(-(((x - TOES.x) / (TOES.w * 0.6)) ** 2));
    // its contact shadow on the soil
    ctx.fillStyle = rgba('#0a0604', 0.55);
    ctx.beginPath();
    ctx.ellipse(x + r * 0.2, y + r * 0.75, r * 1.3, r * 0.4, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    const nv = 8;
    for (let v = 0; v < nv; v++) {
      const a = (v / nv) * TAU + hash(i, 11);
      const rr = r * (0.6 + hash(i * 9 + v, 12) * 0.6);
      if (v) ctx.lineTo(x + Math.cos(a) * rr * 1.2, y + Math.sin(a) * rr * 0.7);
      else ctx.moveTo(x + Math.cos(a) * rr * 1.2, y + Math.sin(a) * rr * 0.7);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(x, y - r, x, y + r);
    g.addColorStop(0, mix('#6a4428', '#ffc860', near * 0.85));
    g.addColorStop(0.4, '#4a3020');
    g.addColorStop(1, '#120a08');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba('#0a0606', 0.6);
    ctx.lineWidth = 0.6;
    ctx.stroke();
  }
  // earth spilt up between the toes and crumbs on their tops, each with a gold-lit top
  for (let i = 0; i < 11; i++) {
    const onTop = i >= 8;
    const x = TOES.x + (hash(i, 81) - 0.5) * TOES.w * (onTop ? 0.75 : 0.85);
    const y = onTop ? tipY + 14 + hash(i, 82) * 24 : lip(x) - 1 - hash(i, 82) * 6;
    const r = onTop ? 1 + hash(i, 83) * 1.2 : 4 + hash(i, 83) * 5;
    ctx.fillStyle = rgba('#140c08', 0.5);
    ctx.beginPath();
    ctx.ellipse(x + 1, y + r * 0.6, r * 1.1, r * 0.4, 0, 0, TAU);
    ctx.fill();
    const g = ctx.createLinearGradient(x, y - r, x, y + r);
    g.addColorStop(0, '#d8a050');
    g.addColorStop(0.45, '#4a2e1c');
    g.addColorStop(1, '#1a100a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.15, r * 0.85, hash(i, 84) * 3, 0, TAU);
    ctx.fill();
  }
}

/** The light coming up out of the ground round the toes: soft shafts and a haze of glowing dust. */
function shafts(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 11; i++) {
    const x = TOES.x + (i - 5) * 11 + (hash(i, 21) - 0.5) * 8;
    const top = TOES.y - 70 - hash(i, 22) * 80;
    const g = ctx.createLinearGradient(0, TOES.y - 20, 0, top);
    g.addColorStop(0, rgba('#ffd870', 0.16 + hash(i, 23) * 0.1));
    g.addColorStop(1, rgba('#ffd870', 0));
    ctx.fillStyle = g;
    const lean = (i - 5) * 7;
    const wd = 2 + hash(i, 24) * 5;
    ctx.beginPath();
    ctx.moveTo(x - wd * 0.5, TOES.y - 20);
    ctx.lineTo(x + wd * 0.5, TOES.y - 20);
    ctx.lineTo(x + lean + wd * 1.6, top);
    ctx.lineTo(x + lean - wd * 1.6, top);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 30; i++) {
    const x = TOES.x + (hash(i, 31) - 0.5) * 170;
    const y = TOES.y - hash(i, 32) * 130;
    ctx.fillStyle = rgba('#fff0b0', 0.5 + hash(i, 33) * 0.5);
    ctx.fillRect(x, y, 1.3, 1.3);
  }
  ctx.restore();
}

// ——— the detector ———

/** The coil's rim on screen: a point at angle `a` round it (on its plane, `h` over the soil). */
function coilPt(a: number, r = COIL.r, h = COIL.h): [number, number] {
  return proj(COIL.x + Math.cos(a) * r, HC - h, COIL.z + Math.sin(a) * r);
}

/** The shaft: from the coil's yoke, curving up and out of the frame at the top left (screen). */
const SHAFT = (() => {
  const s = coilPt(Math.PI * 0.5, COIL.r * 0.3, COIL.h + 0.02);
  return { s, mid: [s[0] - 60, s[1] - 70] as [number, number], top: [-20, 10] as [number, number] };
})();
/** The control box on the shaft (screen), 0.62 of the way up it. */
const BOX: [number, number] = (() => {
  const t = 0.62;
  const { s, mid, top } = SHAFT;
  return [(1 - t) ** 2 * s[0] + 2 * (1 - t) * t * mid[0] + t * t * top[0], (1 - t) ** 2 * s[1] + 2 * (1 - t) * t * mid[1] + t * t * top[1]];
})();

/** The metal detector: its round coil swept low over the furrows (a black ring round a yellow plate, its open middle
 *  showing the soil), its stem and the shaft running up out of the frame on the left, the control box with its green
 *  screen on the shaft; rimmed gold by the sparkle on its right, the dusk on its top. Its shadow on the soil. */
function detector(ctx: Ctx): void {
  // its shadow on the soil, thrown away from the sparkle
  ctx.save();
  ctx.fillStyle = rgba('#05040a', 0.55);
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * TAU;
    const [x, y] = proj(COIL.x - 0.08 + Math.cos(a) * COIL.r * 1.05, HC, COIL.z + 0.06 + Math.sin(a) * COIL.r * 1.05);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.fill();
  ctx.restore();
  // the coil: a flat ring with thickness, its underside dark, its top cool, the rim towards the toes gold
  const ring = (r: number, h: number) => {
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const [x, y] = coilPt((i / 48) * TAU, r, h);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
  };
  // the side band
  ring(COIL.r, COIL.h - 0.03);
  ctx.fillStyle = '#0e0c12';
  ctx.fill();
  // the top: a black ring, the inner plate yellow
  ring(COIL.r, COIL.h);
  const [cx, cy] = coilPt(0, 0);
  const tg = ctx.createLinearGradient(cx - 70, cy, cx + 70, cy);
  tg.addColorStop(0, '#1a1a24');
  tg.addColorStop(0.7, '#2a2630');
  tg.addColorStop(1, '#6a5030');
  ctx.fillStyle = tg;
  ctx.fill();
  ring(COIL.r * 0.78, COIL.h);
  const pg = ctx.createLinearGradient(cx - 60, cy, cx + 60, cy);
  pg.addColorStop(0, '#6a5a20');
  pg.addColorStop(0.65, '#c8a830');
  pg.addColorStop(1, '#ffe070');
  ctx.fillStyle = pg;
  ctx.fill();
  // its open middle: the soil through it
  ring(COIL.r * 0.42, COIL.h);
  ctx.fillStyle = '#1a120e';
  ctx.fill();
  ctx.strokeStyle = rgba('#0a0808', 0.8);
  ctx.lineWidth = 1;
  ctx.stroke();
  // rims: gold along its right-hand edge (towards the toes), the dusk's violet on its far edge
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#ffd880', 0.95);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const [x, y] = coilPt(-0.9 + (i / 16) * 1.8, COIL.r, COIL.h - 0.01);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = rgba('#8a90d8', 0.55);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const [x, y] = coilPt(Math.PI * 0.6 + (i / 16) * 1.6, COIL.r, COIL.h);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  // its stem: a yoke from the coil's back up into the shaft
  const { s: [sx, sy], mid, top } = SHAFT;
  // the shaft: a black tube, its lit edge gold, up and out of the frame on the left
  for (const [wd, col] of [[7, '#0c0b10'], [3, '#2a2834']] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = wd;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(mid[0], mid[1], top[0], top[1]);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#ffd070', 0.75);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(sx + 3, sy - 1);
  ctx.quadraticCurveTo(mid[0] + 3, mid[1] + 1, top[0] + 3, top[1] + 2);
  ctx.stroke();
  // the yoke's fork on the coil
  ctx.fillStyle = '#121016';
  ctx.beginPath();
  ctx.ellipse(sx, sy - 2, 9, 5, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#ffd070', 0.6);
  ctx.lineWidth = 1;
  ctx.stroke();
  // the control box on the shaft: a black case, its little screen lit green with a signal bar full, a red light
  ctx.save();
  ctx.translate(BOX[0], BOX[1]);
  ctx.rotate(0.55);
  ctx.fillStyle = '#141218';
  ctx.beginPath();
  ctx.roundRect(-20, -12, 40, 24, 4);
  ctx.fill();
  ctx.strokeStyle = rgba('#ffd070', 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(20, -8);
  ctx.lineTo(20, 8);
  ctx.stroke();
  ctx.fillStyle = '#1a3a24';
  ctx.fillRect(-14, -7, 20, 12);
  ctx.fillStyle = '#7aff9a';
  for (let i = 0; i < 6; i++) ctx.fillRect(-12 + i * 3, 3 - i * 1.4, 2, 1.5 + i * 1.4);
  glowFast(ctx, -4, -1, 16, '#5aff8a', 0.35);
  ctx.fillStyle = '#ff4a3a';
  ctx.beginPath();
  ctx.arc(12, -4, 2, 0, TAU);
  ctx.fill();
  glowFast(ctx, 12, -4, 6, '#ff4a3a', 0.6);
  ctx.restore();
}

/** The rings' height in the world, just over the soil. */
const RING_Y = HC - 0.04;

/** The beep ring in the still: a pale green ring on the soil round the coil, as its signal runs out to the toes. */
function ringOnSoil(ctx: Ctx, r: number, a: number, col = '#9affc0'): void {
  ctx.save();
  ctx.strokeStyle = rgba(col, a);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 56; i++) {
    const t = (i / 56) * TAU;
    // (proj inlined: this runs every frame of the beat)
    const z = COIL.z + Math.sin(t) * r;
    const x = CX + (FL * (COIL.x + Math.cos(t) * r)) / z;
    const y = HY + (FL * RING_Y) / z;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

function world(ctx: Ctx): void {
  sky(ctx);
  hedgerow(ctx);
  field(ctx);
  // the sparkle's warm bounce over the near soil
  glowAt(ctx, TOES.x - 20, TOES.y + 56, 220, '#ff9a30', 0.27);
  shafts(ctx);
  L.surround(ctx, 0.7);
  L.bloom(ctx, 0.3, 70);
  // the soil dark behind the little toes, so they stand off it
  glowAt(ctx, TOES.x + 58, TOES.y - 22, 46, '#0a0604', 0.45);
  toes(ctx);
  // the sparkle on the toes: a star and glints
  twinkle(ctx, TOES.x - 30, TOES.y - 86, 30, 1);
  twinkle(ctx, TOES.x + 52, TOES.y - 34, 14, 0.85, 0.4);
  twinkle(ctx, TOES.x + 8, TOES.y - 62, 9, 0.7, 0.2);
}

/** The mound and the toes on screen (the beep rings on the soil pass behind them). */
function moundPath(p: Path2D | Ctx): void {
  p.moveTo(TOES.x - 108, TOES.y - 130);
  p.lineTo(TOES.x + 120, TOES.y - 130);
  p.lineTo(TOES.x + 120, TOES.y + 10);
  p.lineTo(TOES.x, TOES.y + 14);
  p.lineTo(TOES.x - 70, TOES.y + 16);
  p.lineTo(TOES.x - 108, TOES.y);
  p.closePath();
}

/** Where the shaft leaves the frame (its left edge): the sweep turns the detector round it, the hand out of the
 *  picture. */
const GRIP: [number, number] = (() => {
  const { s, mid, top } = SHAFT;
  let t = 1;
  for (let i = 0; i <= 200; i++) {
    t = i / 200;
    if ((1 - t) ** 2 * s[0] + 2 * (1 - t) * t * mid[0] + t * t * top[0] <= 0) break;
  }
  return [0, (1 - t) ** 2 * s[1] + 2 * (1 - t) * t * mid[1] + t * t * top[1]];
})();

/** The detector's sprite: its beep rings on the soil round the coil (behind the mound and the toes), then the
 *  detector itself, so the rings go where the coil goes as it sweeps. */
function sweeper(ctx: Ctx): void {
  ctx.save();
  const clip = new Path2D();
  clip.rect(0, 0, W, H);
  moundPath(clip);
  ctx.clip(clip, 'evenodd');
  ringOnSoil(ctx, COIL.r * 1.55, 0.35);
  ringOnSoil(ctx, COIL.r * 2.2, 0.18);
  // (falling away from the sparkle into the dusk as the world's surround takes them, as they did painted on the soil)
  ctx.globalCompositeOperation = 'destination-in';
  const g = ctx.createRadialGradient(L.x, L.y, 60, L.x, L.y, 300);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,0.4)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  detector(ctx);
}

/** The box the detector's sprite covers: the shaft from the frame's edge, the coil, its shadow and its rings. */
const DET_BOX = { x: 0, y: 0, w: 318, h: H };

export const SHINYRADAR_CARD: CardSceneSpec = {
  id: 'shinyradar',
  frame: 'window',
  motion: 'idle',
  focus: { x: TOES.x - 40, y: TOES.y - 20, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'det', motion: 'sprite', box: DET_BOX, draw: (ctx) => sweeper(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2 }),
  shade: L.shade({ w: W, h: H }, 0.38, 0.3),
};

/** The beat's length (s): its ramps at the edges are 0.1 s of it. */
const DUR = 1.6;
/** The loop (s) and the beat's start in it. */
const LOOP = 5;
const AT = 1.5;

/** The sweep's turn of the detector (radians, about the grip) at the loop's phase p: from the end of one beep to the
 *  start of the next it swings the coil to and fro over the furrows, two sweeps each way, easing in from the beep and
 *  slowing to a stop over the find for the next; still through the beep itself. */
function sweepAt(p: number): number {
  const s = (((p * LOOP - (AT + DUR)) % LOOP) + LOOP) % LOOP / (LOOP - DUR);
  if (s >= 1) return 0;
  const env = rise(s, 0.2) * rise(1 - s, 0.22);
  const v = Math.sin(TAU * 2 * s) * env;
  // (wider out to the left, over the open furrows, than in towards the mound, which the coil never reaches)
  return v > 0 ? -0.02 * v : -0.1 * v;
}

/** The ambient (all loop, under the beat): the detector sweeping over the furrows between its beeps (its sprite turned
 *  about the grip, the rings going with the coil), the gold sparkle winking on the toes' shoulders, and glowing dust
 *  rising up through the light shafts over them. */
function radarAmbient(k: CardLive): RareAmbient {
  const det = k.sprite('det');
  det.pivot = GRIP;
  const dust = ambientMotes({
    box: { x: TOES.x - 100, y: TOES.y - 175, w: 200, h: 95 },
    n: 26,
    cross: 1,
    size: [0.8, 1.6],
    col: '#fff0b0',
    a: 1,
    // (lit in the shafts over the toes, never over the toes themselves)
    lit: (x, y) => sat(1 - Math.abs(x - TOES.x) / 100) * (1 - sat((y - (TOES.y - 118)) / 8)),
    calm: k.calm,
  });
  return {
    update(p) {
      det.rotation = sweepAt(p);
    },
    draw(ctx, p, u) {
      dust.draw?.(ctx, p, u);
      // the toes' shoulders winking, each on its own beat of the loop
      GLINTS.forEach(([x, y, r], i) => {
        const a = Math.max(0, Math.sin(TAU * ((2 + (i % 2)) * p + i * 0.29))) ** 4;
        if (a < 0.02) return;
        twinkle(ctx, x, y, r * (1.6 + 1.4 * a), a * 0.9, i * 0.4, '#fffbe8');
      });
    },
  };
}

registerCardScene(
  SHINYRADAR_CARD,
  rareLive({
    loop: LOOP,
    at: AT,
    dur: DUR,
    sprites: { det: 1 },
    ambient: radarAmbient,
    setup() {
      return {
        beat() {},
        draw(ctx, u) {
          // BEEP: rings run out over the soil from the coil to the toes, the toes flare and a sparkle bursts
          for (let i = 0; i < 3; i++) {
            const v = (u - i * 0.12) / 0.6;
            if (v <= 0 || v >= 1) continue;
            ringOnSoil(ctx, COIL.r * (1.1 + v * 2.6), 0.75 * (1 - v) * rise(v, 0.1), '#b8ffd0');
          }
          const f = bump(u, 0.4);
          glowFast(ctx, TOES.x - 24, TOES.y - 108, 70, '#ffc040', 0.22 * f);
          glowFast(ctx, TOES.x - 24, TOES.y - 108, 26, '#fffbe0', 0.6 * f);
          const s = flash(Math.max(0, u - 0.35), 0.5);
          if (s > 0) {
            twinkle(ctx, TOES.x - 24, TOES.y - 108, 24 + 26 * s, s, u * 2);
            twinkle(ctx, TOES.x + 44, TOES.y - 84, 14 * s, s, u * 3);
            twinkle(ctx, TOES.x - 84, TOES.y - 96, 10 * s, s, u);
          }
          // the box's screen blinks
          glowFast(ctx, BOX[0], BOX[1], 22, '#5aff8a', 0.4 * flash(u, 0.3, 0.1 / DUR));
        },
      };
    },
  }),
);
