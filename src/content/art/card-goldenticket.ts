// Golden Ticket's card (Epic: a window, always moving): the wind (the Epic gate, GT1). Low on a wet city street early
// in the morning, looking down its canyon of old brick and stone buildings to the sun coming up at the end of it: fire
// escapes, awnings, windows catching the light, a yellow cab at the kerb, steam rising from a manhole, the whole street
// wet and holding the sky, the buildings and the sun's long streak.
// A golden ticket comes tumbling up the street on the wind towards us, glowing, the brightest thing there, a trail of
// sparkles behind it, newspapers and paper cups blowing along with it; three feet come hopping after it out of the
// haze, one behind another; as each catches up it lunges, toes spread, and the wind whips the ticket up out of reach
// over its toes, and the foot hops on past us, the next one already coming.
//
// Far to near: the street (one ray cast: the sky and the sun, the buildings' fronts laid on their walls from their
// painted elevations, the pavements and kerbs, the wet road with its markings and its reflections), the cab: painted
// once. Live: the steam, the papers, the feet and their reflections, the ticket and its trail.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { fbm, pose, vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('goldenticket');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ss = (a: number, b: number, x: number) => {
  const k = sat((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const bump = (t: number, a: number, b: number) => (t > a && t < b ? Math.sin(((t - a) / (b - a)) * Math.PI) : 0);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
type V3 = [number, number, number];
const mixV = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ——— the camera: the eye at the origin, low over the road ———

const F = 270;
const VX = 282;
const HZ = 142;
const sx = (u: number, z: number) => VX + (u * F) / z;
const sy = (y: number, z: number) => HZ - (y * F) / z;

// ——— the street ———

/** The road (its kerbs at ±KERB), the pavements' top, the buildings' fronts, how far it runs. */
const ROAD = -0.62;
const KERB = 2.5;
const PAVE = ROAD + 0.12;
const FRONT = 4.1;
const ZE = 70;
/** The sun, low at the end of the street. */
const SUN: V3 = (() => {
  const v: V3 = [-0.02, 0.075, 1];
  const n = Math.hypot(...v);
  return [v[0] / n, v[1] / n, v[2] / n];
})();

/** The buildings down each side: where each starts (z), its height, its style. */
interface Bldg {
  z0: number;
  z1: number;
  h: number;
  style: number;
}
const STYLES = 6;
function row(seed: number): Bldg[] {
  const out: Bldg[] = [];
  let z = 0;
  let i = 0;
  while (z < ZE) {
    const len = 3.2 + hash(seed + i * 3.7) * 2.6;
    out.push({ z0: z, z1: z + len, h: 7 + hash(seed + i * 5.3) * 6, style: Math.floor(hash(seed + i * 9.1) * STYLES) });
    z += len;
    i++;
  }
  return out;
}
const LEFT = row(11);
const RIGHT = row(29);

// ——— the buildings' fronts, painted flat ———

interface Elev {
  data: Uint8ClampedArray;
  w: number;
  h: number;
  k: number;
}
interface ElevSet {
  full: Elev;
  small: Elev;
}

const BRICK = ['#8a3a2a', '#c8b494', '#6a4a3a', '#a86a4a', '#d8cbb0', '#5a5a62'];
const AWN = ['#1e5a3a', '#a8241e', '#1e3a6a', '#d8a020', '#5a2a6a', '#2a2a2a'];

/** A building's front: brick or stone with courses, rows of sash windows (the sky in them, a few lit), cornices, a
 *  fire escape on some, a shop on the ground floor with its awning. 4 units wide, 13 tall (cut to its height). */
function buildingElev(style: number, k: number): ElevSet {
  const w = 4;
  const h = 13;
  const [c, x] = makeCanvas(w * k, h * k);
  x.scale(k, k);
  // (y up from the pavement: canvas y = h - y)
  const base = BRICK[style];
  const stone = style === 1 || style === 4;
  x.fillStyle = base;
  x.fillRect(0, 0, w, h);
  // texture: brick courses or stone blocks, a colour drift
  for (let yy = 0; yy < h; yy += stone ? 0.5 : 0.11) {
    x.fillStyle = rgba(stone ? '#7a6a50' : '#3a1a10', stone ? 0.35 : 0.22);
    x.fillRect(0, yy, w, stone ? 0.02 : 0.012);
  }
  for (let i = 0; i < 160; i++) {
    x.fillStyle = rgba(i % 2 ? '#ffffff' : '#000000', 0.04);
    x.fillRect(hash(style * 99 + i) * w, hash(style * 77 + i) * h, 0.3 + hash(i) * 0.6, 0.12);
  }
  const fy = (y: number) => h - y;
  // the ground floor: a shop, its window warm, a sign, an awning
  x.fillStyle = '#2a2420';
  x.fillRect(0.2, fy(2.3), w - 0.4, 2.3);
  const g = x.createLinearGradient(0, fy(2.1), 0, fy(0.2));
  g.addColorStop(0, '#f4c880');
  g.addColorStop(1, '#a86a3a');
  x.fillStyle = g;
  x.fillRect(0.35, fy(1.9), w - 1.6, 1.7);
  x.fillStyle = '#1a1614';
  x.fillRect(w - 1.1, fy(1.95), 0.7, 1.95);
  x.fillStyle = rgba('#3a2010', 0.5);
  for (let i = 0; i < 6; i++) x.fillRect(0.5 + i * 0.4, fy(1.0), 0.25, 0.5);
  // the awning: a striped slope out over the window
  x.fillStyle = AWN[style];
  x.fillRect(0.25, fy(2.6), w - 0.5, 0.45);
  x.fillStyle = rgba('#ffffff', 0.25);
  for (let i = 0; i < 12; i++) x.fillRect(0.25 + i * 0.3, fy(2.6), 0.15, 0.45);
  x.fillStyle = rgba('#000000', 0.35);
  x.fillRect(0.25, fy(2.18), w - 0.5, 0.05);
  // floors of sash windows
  const fire = style === 0 || style === 2 || style === 5;
  for (let fl = 0; fl < 9; fl++) {
    const y0 = 3.1 + fl * 1.15;
    for (let i = 0; i < 3; i++) {
      const wx = 0.45 + i * 1.15;
      const ww = 0.6;
      const wh = 0.8;
      // the sill and the lintel
      x.fillStyle = stone ? '#efe4cc' : '#d8ccb8';
      x.fillRect(wx - 0.06, fy(y0) , ww + 0.12, 0.07);
      x.fillRect(wx - 0.04, fy(y0 + wh + 0.1), ww + 0.08, 0.1);
      // the glass: the sky reflected, going warm low; now and then a lit room
      const lit = hash(style * 31 + fl * 7 + i) > 0.82;
      const gg = x.createLinearGradient(0, fy(y0 + wh), 0, fy(y0));
      if (lit) {
        gg.addColorStop(0, '#ffe2a8');
        gg.addColorStop(1, '#d8904a');
      } else {
        gg.addColorStop(0, '#9ab8d8');
        gg.addColorStop(0.5, '#4a5a78');
        gg.addColorStop(1, '#2a2a3a');
      }
      x.fillStyle = gg;
      x.fillRect(wx, fy(y0 + wh), ww, wh);
      // the sash bars, a blind half down in some
      x.fillStyle = '#e8e0d0';
      x.fillRect(wx, fy(y0 + wh / 2) - 0.02, ww, 0.04);
      x.fillRect(wx + ww / 2 - 0.015, fy(y0 + wh), 0.03, wh);
      if (!lit && hash(style * 13 + fl * 3 + i) > 0.6) {
        x.fillStyle = rgba('#e8dcc0', 0.85);
        x.fillRect(wx, fy(y0 + wh), ww, wh * (0.2 + hash(fl + i) * 0.4));
      }
    }
    // a band between floors on the stone ones
    if (stone && fl % 3 === 2) {
      x.fillStyle = rgba('#fff8e8', 0.4);
      x.fillRect(0, fy(y0 + 1.05), w, 0.06);
    }
    // the fire escape: a balcony at each floor, its railings, the ladder down to the next
    if (fire) {
      x.strokeStyle = '#141414';
      x.lineWidth = 0.035;
      const by = fy(y0 - 0.05);
      x.fillStyle = '#141414';
      x.fillRect(0.3, by, 2.6, 0.05);
      x.beginPath();
      x.moveTo(0.3, by - 0.42);
      x.lineTo(2.9, by - 0.42);
      for (let r2 = 0.3; r2 <= 2.9; r2 += 0.13) {
        x.moveTo(r2, by);
        x.lineTo(r2, by - 0.42);
      }
      // the stair down to the floor under
      const d = fl % 2 ? 1 : -1;
      x.moveTo(d > 0 ? 0.5 : 2.7, by + 0.05);
      x.lineTo(d > 0 ? 2.2 : 1.0, by + 1.15);
      x.stroke();
    }
  }
  // the cornice
  x.fillStyle = stone ? '#e8dcc4' : '#3a3434';
  return { full: grab(x, c, k), small: shrink(c, k, 4) };
}
function grab(x: Ctx, c: HTMLCanvasElement, k: number): Elev {
  return { data: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, k };
}
function shrink(c: HTMLCanvasElement, k: number, by: number): Elev {
  const [s, sx2] = makeCanvas(Math.ceil(c.width / by), Math.ceil(c.height / by));
  sx2.imageSmoothingQuality = 'high';
  sx2.drawImage(c, 0, 0, s.width, s.height);
  return { data: sx2.getImageData(0, 0, s.width, s.height).data, w: s.width, h: s.height, k: k / by };
}
function sample(e: Elev, s: number, v: number): V3 {
  const fx = Math.max(0, Math.min(e.w - 1.001, s * e.k - 0.5));
  const fy = Math.max(0, Math.min(e.h - 1.001, v * e.k - 0.5));
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = fx - ix;
  const ty = fy - iy;
  const d = e.data;
  const q = (iy * e.w + ix) * 4;
  const q2 = q + e.w * 4;
  const out: V3 = [0, 0, 0];
  for (let c = 0; c < 3; c++) out[c] = lerp(lerp(d[q + c], d[q + 4 + c], tx), lerp(d[q2 + c], d[q2 + 4 + c], tx), ty);
  return out;
}

// ——— the ray cast ———

interface Hit {
  kind: 'road' | 'pave' | 'kerb' | 'wall' | 'roof' | 'sky';
  u: number;
  y: number;
  z: number;
  b?: Bldg;
}

const bAt = (rowB: Bldg[], z: number) => rowB.find((b) => z >= b.z0 && z < b.z1) ?? rowB[rowB.length - 1];

function cast(o: V3, d: V3): Hit {
  let best: Hit = { kind: 'sky', u: 0, y: 0, z: 0 };
  let bt = 1e9;
  const take = (t: number, h: Hit) => {
    if (t > 1e-4 && t < bt) {
      bt = t;
      best = h;
    }
  };
  const at = (t: number): V3 => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
  if (d[1] < 0) {
    const t = (ROAD - o[1]) / d[1];
    const p = at(t);
    if (Math.abs(p[0]) <= KERB && p[2] < ZE) take(t, { kind: 'road', u: p[0], y: ROAD, z: p[2] });
    const t2 = (PAVE - o[1]) / d[1];
    const q = at(t2);
    if (Math.abs(q[0]) > KERB && Math.abs(q[0]) <= FRONT && q[2] < ZE) take(t2, { kind: 'pave', u: q[0], y: PAVE, z: q[2] });
  }
  for (const s of [-1, 1]) {
    if (d[0] * s > 0) {
      // the kerb's face
      const tk = (s * KERB - o[0]) / d[0];
      const pk = at(tk);
      if (pk[1] >= ROAD && pk[1] <= PAVE && pk[2] < ZE && Math.abs(o[0]) < KERB) take(tk, { kind: 'kerb', u: s * KERB, y: pk[1], z: pk[2] });
      // the fronts
      const t = (s * FRONT - o[0]) / d[0];
      const p = at(t);
      if (p[2] < ZE && p[1] >= PAVE) {
        const b = bAt(s < 0 ? LEFT : RIGHT, p[2]);
        if (p[1] <= b.h) take(t, { kind: 'wall', u: s * FRONT, y: p[1], z: p[2], b });
      }
    }
  }
  return best;
}

/** The morning sky along a direction: gold at the horizon round the sun, pale blue above, wisps of cloud lit from
 *  under. */
function sky(d: V3): V3 {
  const n = Math.hypot(...d);
  const e = d[1] / n;
  let col = mixV([255, 214, 150], [150, 190, 230], sat(e * 4) ** 0.7);
  col = mixV(col, [96, 146, 214], sat((e - 0.25) * 2));
  const k = 1 / Math.max(0.05, e);
  const cl = sat((fbm((d[0] / n) * k * 0.4 + 7, (d[2] / n) * k * 0.15, 4, 3) - 0.5) * 3) * sat(e * 6);
  col = mixV(col, [255, 226, 200], cl * 0.6);
  const sd = (d[0] * SUN[0] + d[1] * SUN[1] + d[2] * SUN[2]) / n;
  const g = Math.max(0, sd) ** 30 * 0.7 + Math.max(0, sd) ** 900 * 3;
  return [col[0] + 255 * g, col[1] + 230 * g, col[2] + 170 * g];
}

const ELEVS = C.slot<ElevSet[]>();

function shadeHit(h: Hit, o: V3, d: V3, E: ElevSet[]): V3 {
  if (h.kind === 'sky') return sky(d);
  const dist = Math.hypot(h.u - o[0], h.y - o[1], h.z - o[2]);
  const fw = dist / F;
  let col: V3;
  switch (h.kind) {
    case 'wall': {
      const b = h.b!;
      const left = h.u < 0;
      // (its front's own x: along the street, reading from the left as we see it)
      const along = left ? h.z - b.z0 : b.z1 - h.z;
      const s = (along / (b.z1 - b.z0)) * 4;
      const v = 13 - (h.y - PAVE);
      const e = fw * E[b.style].full.k > 1.5 ? E[b.style].small : E[b.style].full;
      col = sample(e, s, v);
      // the cornice and the top: a lit edge
      if (h.y > b.h - 0.35) col = left ? [86, 76, 70] : [236, 206, 160];
      // the light: the street in the morning shade, cool; the sun along the right side's upper floors, warm
      const sunk = left ? 0 : ss(b.h - 6 - (h.z - 6) * 0.08, b.h - 3, h.y);
      const shade: V3 = [0.62, 0.66, 0.8];
      const sun: V3 = [1.25, 1.05, 0.8];
      const k = mixV(shade, sun, sunk);
      col = [col[0] * k[0], col[1] * k[1], col[2] * k[2]];
      // the joins between buildings
      if (Math.min(h.z - b.z0, b.z1 - h.z) < 0.05 + fw) col = mixV(col, [40, 34, 34], 0.6);
      // occlusion at the pavement
      col = mixV(col, [30, 26, 30], Math.exp(-(h.y - PAVE) / 0.15) * 0.5);
      break;
    }
    case 'pave': {
      // paving slabs, a little wet, the kerb's lip
      const a = Math.abs(h.u);
      const su = (a - KERB) / 0.8;
      const sz = h.z / 0.8;
      const jt = Math.max(Math.abs(su - Math.round(su)), 0) < 0.03 + fw ? 1 : 0;
      const jz = Math.abs(sz - Math.round(sz)) < 0.03 + fw ? 1 : 0;
      const n = fbm(h.u * 3, h.z * 3, 3, 5) - 0.5;
      col = [118 + n * 30, 114 + n * 28, 112 + n * 26];
      col = mixV(col, [70, 66, 66], Math.max(jt, jz) * 0.5 * sat(1 - fw * 8));
      if (a - KERB < 0.12) col = [150, 146, 140];
      col = mixV(col, [40, 36, 40], Math.exp(-(FRONT - a) / 0.25) * 0.5);
      break;
    }
    case 'kerb':
      col = [92, 90, 92];
      break;
    case 'road':
      col = roadBase(h, fw);
      break;
    default:
      col = [0, 0, 0];
  }
  // the morning haze down the street: gold towards the sun
  const air = 1 - Math.exp(-dist / 28);
  return mixV(col, [255, 216, 164], air * 0.85);
}

/** The road's own colour: asphalt, its markings (the centre's double yellow, the lanes' white dashes, the crossing in
 *  front), a manhole. */
function roadBase(h: Hit, fw: number): V3 {
  const n = fbm(h.u * 4, h.z * 2, 4, 9) - 0.5;
  const grit = (vnoise(h.u * 50, h.z * 50, 2) - 0.5) * sat(1 - fw * 30);
  let col: V3 = [56 + n * 20 + grit * 20, 56 + n * 18 + grit * 18, 62 + n * 18 + grit * 18];
  const lw = 0.05 + fw * 0.6;
  // the centre's double yellow
  for (const c of [-0.07, 0.07]) if (Math.abs(h.u - c) < lw / 2 + 0.01) col = mixV(col, [214, 170, 40], 0.85 * sat(1 - fw * 10 + 0.3));
  // the lanes' dashes
  for (const c of [-1.3, 1.3]) if (Math.abs(h.u - c) < lw / 2 + 0.01 && (h.z / 3) % 1 < 0.5) col = mixV(col, [220, 220, 214], 0.8);
  // the crossing near us
  if (h.z > 2.2 && h.z < 3.4 && (h.u + 10) % 0.7 < 0.38) col = mixV(col, [222, 222, 216], 0.82 * (0.85 + n * 0.3));
  // a manhole
  const mh = Math.hypot(h.u - 0.9, (h.z - 6.5) * 1);
  if (mh < 0.42) col = mh > 0.39 ? [40, 38, 40] : mixV([70, 66, 64], [46, 44, 46], ((h.u * 8 + h.z * 8) % 1 > 0.5 ? 1 : 0) * 0.6);
  return col;
}

/** How wet the road is (1 a puddle): wet all over, puddles in the dips. */
const wetAt = (u: number, z: number) => 0.55 + 0.45 * ss(0.48, 0.6, fbm(u * 0.7 + 3, z * 0.35, 3, 17));

function streetPx(px: number, py: number, E: ElevSet[]): V3 {
  const d: V3 = [(px - VX) / F, (HZ - py) / F, 1];
  const o: V3 = [0, 0, 0];
  const h = cast(o, d);
  let col = shadeHit(h, o, d, E);
  if (h.kind === 'road' || h.kind === 'pave') {
    const wet = h.kind === 'road' ? wetAt(h.u, h.z) : 0.25;
    // the wet surface's mirror, its ripples and grit breaking it
    const wob = (vnoise(h.u * 6, h.z * 1.2, 4) - 0.5) * 0.02 * (1.4 - wet);
    const r: V3 = [d[0] + wob, -d[1], d[2]];
    const p: V3 = [h.u, h.y + 1e-4, h.z];
    const rh = cast(p, r);
    const refl = shadeHit(rh, p, r, E);
    const cosT = -d[1] / Math.hypot(...d);
    const fres = 0.25 + 0.75 * (1 - cosT) ** 5;
    const k = wet * (0.35 + fres * 0.65);
    col = mixV([col[0] * (1 - wet * 0.35), col[1] * (1 - wet * 0.35), col[2] * (1 - wet * 0.3)], refl, k);
    // the haze over it too
    const dist = Math.hypot(h.u, h.y, h.z);
    col = mixV(col, [255, 216, 164], (1 - Math.exp(-dist / 28)) * 0.5);
  }
  return col;
}

function street(ctx: Ctx): void {
  const E: ElevSet[] = [];
  for (let s = 0; s < STYLES; s++) E.push(buildingElev(s, 40));
  const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  const PW = Math.round(W * k);
  const PH = Math.round(H * k);
  const [c, cx] = makeCanvas(PW, PH);
  const img = cx.createImageData(PW, PH);
  for (let j = 0; j < PH; j++)
    for (let i = 0; i < PW; i++) {
      const y = (j + 0.5) / k;
      const x = (i + 0.5) / k;
      const fine = Math.abs(y - HZ) < 50 && Math.abs(x - VX) < 160;
      const m = fine ? 2 : 1;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let a = 0; a < m; a++)
        for (let bb = 0; bb < m; bb++) {
          const p = streetPx((i + (a + 0.5) / m) / k, (j + (bb + 0.5) / m) / k, E);
          r += p[0];
          g += p[1];
          b += p[2];
        }
      const q = (j * PW + i) * 4;
      const mm = m * m;
      img.data[q] = r / mm;
      img.data[q + 1] = g / mm;
      img.data[q + 2] = b / mm;
      img.data[q + 3] = 255;
    }
  cx.putImageData(img, 0, 0);
  ctx.drawImage(c, 0, 0, W, H);
  void ELEVS;
}

/** The sun's glow down the street: a bloom round it and a long soft streak in the wet under it. */
function sunGlow(ctx: Ctx): void {
  const x = sx(SUN[0] / SUN[2], 1);
  const y = sy(SUN[1] / SUN[2], 1);
  glowFast(ctx, x, y, 120, '#ffd890', 0.26);
  glowFast(ctx, x, y, 40, '#fff4d8', 0.3);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, HZ, 0, H);
  g.addColorStop(0, rgba('#ffd890', 0.24));
  g.addColorStop(1, rgba('#ffd890', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 4, HZ);
  ctx.lineTo(x + 4, HZ);
  ctx.lineTo(x + 60, H);
  ctx.lineTo(x - 50, H);
  ctx.fill();
  ctx.restore();
}

/** The yellow cab at the kerb on the left, a little way down: its body, the roof light, its windows holding the sky,
 *  its wheels, its shadow and its reflection in the wet. */
function cab(ctx: Ctx): void {
  const u = -1.9;
  const z0 = 7.2;
  const z1 = 10.2;
  const y0 = ROAD;
  // its near end (the boot) faces us; its side runs back along the kerb
  const back = (y: number, z: number, du = 0) => [sx(u + du, z), sy(y, z)] as [number, number];
  const hw = 0.42;
  // the side (seen a little, from inside the street)
  const side: [number, number][] = [back(y0 + 0.12, z0, hw), back(y0 + 0.12, z1, hw), back(y0 + 0.62, z1, hw), back(y0 + 0.62, z0, hw)];
  groundShadow(ctx, sx(u, (z0 + z1) / 2), sy(ROAD, (z0 + z1) / 2), (F / z0) * 0.6, 4, 0.5, '#101014');
  ctx.fillStyle = '#d8a018';
  ctx.beginPath();
  side.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.fill();
  // its windows along the side
  const win: [number, number][] = [back(y0 + 0.66, z0 + 0.5, hw), back(y0 + 0.66, z1 - 0.4, hw), back(y0 + 0.98, z1 - 0.7, hw), back(y0 + 0.98, z0 + 0.9, hw)];
  ctx.fillStyle = '#c8a888';
  ctx.beginPath();
  win.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.fill();
  // the back: a box face-on
  const bx0 = sx(u - hw, z0);
  const bx1 = sx(u + hw, z0);
  const by0 = sy(y0 + 0.62, z0);
  const by1 = sy(y0 + 0.1, z0);
  solid(ctx, (c) => c.roundRect(bx0, by0, bx1 - bx0, by1 - by0, 3), { x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 }, 'enamel', '#f2b81e', { line: 1, depth: 0.3 });
  // the rear window and the roof
  const rw0 = sx(u - hw * 0.8, z0 + 0.4);
  const rw1 = sx(u + hw * 0.8, z0 + 0.4);
  const ry0 = sy(y0 + 1.0, z0 + 0.6);
  const ry1 = sy(y0 + 0.64, z0 + 0.3);
  const rg = ctx.createLinearGradient(0, ry0, 0, ry1);
  rg.addColorStop(0, '#fff0d0');
  rg.addColorStop(1, '#6a5a58');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(rw0 + 4, ry0);
  ctx.lineTo(rw1 - 4, ry0);
  ctx.lineTo(bx1 - 2, ry1);
  ctx.lineTo(bx0 + 2, ry1);
  ctx.fill();
  ctx.fillStyle = '#e8a818';
  ctx.fillRect(rw0 + 2, ry0 - 3, rw1 - rw0 - 4, 3);
  // the roof sign
  ctx.fillStyle = '#fff8e0';
  ctx.fillRect((bx0 + bx1) / 2 - 7, ry0 - 9, 14, 6);
  ctx.fillStyle = '#2a2a2a';
  ctx.fillRect((bx0 + bx1) / 2 - 5, ry0 - 7.4, 10, 2.6);
  // the checker band and the tail lights, the plate, the bumper
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#1a1a1a' : '#f8f0d8';
    ctx.fillRect(bx0 + ((bx1 - bx0) * i) / 8, by0 + (by1 - by0) * 0.38, (bx1 - bx0) / 8, (by1 - by0) * 0.1);
  }
  for (const xx of [bx0 + 3, bx1 - 9]) {
    ctx.fillStyle = '#d82020';
    ctx.fillRect(xx, by0 + 3, 6, (by1 - by0) * 0.3);
    glowFast(ctx, xx + 3, by0 + 6, 10, '#ff3020', 0.35);
  }
  ctx.fillStyle = '#f0ece0';
  ctx.fillRect((bx0 + bx1) / 2 - 6, by1 - (by1 - by0) * 0.38, 12, 5);
  ctx.fillStyle = '#8a8a90';
  ctx.fillRect(bx0 - 1, by1 - 4, bx1 - bx0 + 2, 4);
  // the wheels
  ctx.fillStyle = '#121214';
  for (const xx of [bx0 + 2, bx1 - 9]) ctx.fillRect(xx, by1, 7, sy(ROAD, z0) - by1 + 1);
  // its reflection in the wet: the body upside down, dim
  ctx.save();
  ctx.globalAlpha = 0.3;
  ctx.translate(0, sy(ROAD, z0) * 2);
  ctx.scale(1, -1);
  ctx.fillStyle = '#c89018';
  ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
  ctx.restore();
}

function world(ctx: Ctx, r: R): void {
  street(ctx);
  sunGlow(ctx);
  cab(ctx);
  void r;
}

// ——— the parts ———

/** The light on the feet: the sun behind them down the street (a hot gold rim), the sky's cool from above, the wet
 *  road's bounce. */
const MORNING: FootLight = {
  key: { from: [-0.4, -0.9], lit: '#f8f4f4', shade: '#686284' },
  wash: '#fff4ec',
  bounce: { col: '#b8a898', a: 0.22, h: 0.3 },
  rims: [
    { from: [0.1, -1], col: '#ffd890', a: 0.85, w: 2.6 },
    { from: [0.8, -0.4], col: '#ffe0a0', a: 0.55, w: 1.8 },
    { from: [-0.8, -0.4], col: '#ffe8c0', a: 0.4, w: 1.4 },
  ],
};

/** The chasers: who, their lane across the road. */
const CHASERS = [
  { id: 'bob', u: -1.0 },
  { id: 'tina', u: 1.0 },
  { id: 'clara', u: -0.35 },
];
/** They're painted at their biggest (going past us). */
const RUN_W = 150;
const FOOT_U = 1.05;

interface Parts {
  feet: LitFoot[];
  cols: HTMLCanvasElement[];
  ticket: HTMLCanvasElement;
  paper: HTMLCanvasElement;
  cup: HTMLCanvasElement;
}

/** The golden ticket: gold foil card, a scalloped edge, GOLDEN TICKET in red-brown, a star; painted big once. */
function ticketArt(): HTMLCanvasElement {
  const w = 120;
  const h = 60;
  const [c, x] = makeCanvas(w + 8, h + 8);
  x.translate(4, 4);
  const path = new Path2D();
  // a ticket: notched at its ends
  path.moveTo(6, 0);
  path.lineTo(w - 6, 0);
  path.arc(w, h / 2, 9, -Math.PI / 2 - 0.9, Math.PI / 2 + 0.9, true);
  path.lineTo(w - 6, h);
  path.lineTo(6, h);
  path.arc(0, h / 2, 9, Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9, true);
  path.closePath();
  const g = x.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#fff2a8');
  g.addColorStop(0.25, '#f2c040');
  g.addColorStop(0.5, '#fff6c0');
  g.addColorStop(0.75, '#d89a20');
  g.addColorStop(1, '#ffe080');
  x.fillStyle = g;
  x.fill(path);
  x.strokeStyle = '#8a5004';
  x.lineWidth = 2;
  x.stroke(path);
  // its border and its perforation
  x.strokeStyle = rgba('#a86a10', 0.8);
  x.lineWidth = 1.2;
  x.strokeRect(12, 6, w - 24, h - 12);
  x.setLineDash([2, 3]);
  x.beginPath();
  x.moveTo(w - 30, 4);
  x.lineTo(w - 30, h - 4);
  x.stroke();
  x.setLineDash([]);
  x.fillStyle = '#7a2a08';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '800 15px Fredoka, sans-serif';
  x.fillText('GOLDEN', (w - 30) / 2 + 4, h * 0.36);
  x.fillText('TICKET', (w - 30) / 2 + 4, h * 0.68);
  // a star on the stub
  x.fillStyle = '#b8400a';
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * TAU;
    const rr = i % 2 ? 4 : 9;
    x.lineTo(w - 15 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr);
  }
  x.fill();
  return c;
}

/** A sheet of newspaper: grey columns of print, a headline, a photo. */
function paperArt(): HTMLCanvasElement {
  const [c, x] = makeCanvas(60, 44);
  x.fillStyle = '#e8e2d4';
  x.fillRect(0, 0, 60, 44);
  x.fillStyle = '#2a2a2a';
  x.fillRect(4, 3, 52, 5);
  for (let col = 0; col < 3; col++)
    for (let ln = 0; ln < 9; ln++) {
      x.fillStyle = rgba('#3a3a3a', 0.55);
      x.fillRect(4 + col * 18, 12 + ln * 3.4, 15, 1.4);
    }
  x.fillStyle = '#8a8a8a';
  x.fillRect(24, 12, 14, 12);
  x.strokeStyle = rgba('#8a8070', 0.6);
  x.beginPath();
  x.moveTo(30, 0);
  x.lineTo(30, 44);
  x.stroke();
  return c;
}

/** A paper coffee cup on its side: white with a brown sleeve, its lid. */
function cupArt(): HTMLCanvasElement {
  const [c, x] = makeCanvas(30, 20);
  const g = x.createLinearGradient(0, 0, 0, 20);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#a8a49c');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(2, 3);
  x.lineTo(26, 1);
  x.lineTo(26, 19);
  x.lineTo(2, 17);
  x.fill();
  x.fillStyle = '#8a5a30';
  x.fillRect(9, 3, 9, 14.5);
  x.fillStyle = '#2a2a2a';
  x.fillRect(25, 0, 4, 20);
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const feet: LitFoot[] = [];
  const cols: HTMLCanvasElement[] = [];
  for (const f of CHASERS) {
    const lf = legTop(yield* litFootSteps(f.id, pose({ curl: 0.1, wiggle: [0.25, -0.1, 0.2, -0.1, 0.25] }), RUN_W, { leg: 50, light: MORNING }));
    feet.push(lf);
    yield;
    cols.push(roundLeg(legColumn(lf, { col: '#2a2430', a: 0.45 }, 64)));
    yield;
  }
  const ticket = ticketArt();
  yield;
  return (partsC.v = { feet, cols, ticket, paper: paperArt(), cup: cupArt() });
}
/** A leg's column rounded: the sun's gold down its right edge, its left in the cool shade. */
function roundLeg(c: HTMLCanvasElement): HTMLCanvasElement {
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(c.width * 0.3, 0, c.width * 0.7, 0);
  g.addColorStop(0, rgba('#202436', 0.35));
  g.addColorStop(0.3, rgba('#000000', 0));
  g.addColorStop(0.8, rgba('#ffd890', 0.12));
  g.addColorStop(1, rgba('#ffd890', 0.5));
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return c;
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** When each chaser lunges (s into its run), and how long its run is (a whole loop: one behind another). */
const LUNGE = 4.3;
/** How high the lunge leaps (at RUN_W). */
const LUNGE_LIFT = 110;
/** A chaser `s` seconds into its run: its depth (out of the haze to past us), its lane, its hop. */
function chaserAt(i: number, s: number): { z: number; u: number; stance: { tilt: number; sx: number; sy: number; lift: number }; alpha: number } {
  const k = s / LOOP;
  // coming fast out of the haze, slowing as it closes on the ticket, the lunge, then on past us
  const iz = lerp(1 / 13, 1 / 3.2, ss(0, LUNGE / LOOP, k) * 0.6 + (k / (LUNGE / LOOP)) * 0.4 * (k < LUNGE / LOOP ? 1 : 0) + (k >= LUNGE / LOOP ? 0.4 : 0));
  let z = 1 / iz;
  if (s > LUNGE) z = lerp(3.2, 1.0, ((s - LUNGE) / (LOOP - LUNGE)) ** 1.3);
  const lane = CHASERS[i].u;
  const u = lane * (1 - ss(LUNGE - 1.2, LUNGE, s) * 0.3) + (s > LUNGE ? (i === 1 ? 1 : -1) * ((s - LUNGE) / (LOOP - LUNGE)) * 1.4 : 0);
  // a hop every 0.4 s, bigger near; the lunge a long leap up at the ticket with the toes spread
  const hop = Math.abs(Math.sin((s / 0.4) * Math.PI)) * 70;
  const lg = bump(s, LUNGE - 0.15, LUNGE + 0.55);
  const pre = bump(s, LUNGE - 0.4, LUNGE - 0.12);
  const land = bump(s, LUNGE + 0.5, LUNGE + 0.75);
  return {
    z,
    u,
    stance: { tilt: Math.sin((s / 0.8) * TAU) * 0.06 + ss(LUNGE - 1.4, LUNGE - 0.2, s) * (1 - lg) * (CHASERS[i].u > 0 ? 0.1 : -0.1) + lg * (CHASERS[i].u > 0 ? 0.18 : -0.18), sx: 1 + pre * 0.12 + land * 0.12 - lg * 0.06, sy: 1 - pre * 0.16 - land * 0.14 + lg * 0.12, lift: hop * (1 - lg) + lg * LUNGE_LIFT },
    alpha: sat(s / 0.3) * sat((LOOP - s) / 0.25),
  };
}
const runOf = (i: number, t: number) => (((t - (i * LOOP) / 3) % LOOP) + LOOP) % LOOP;

/** The ticket: tumbling on the wind just ahead of the chasers, swirling in loops; at each lunge it's whipped up and
 *  over the toes and comes back down the far side. Screen place, size, turn, flip. */
function ticketAt(t: number): { x: number; y: number; s: number; rot: number; flip: number } {
  const P = LOOP / 3;
  const p = (t % P) / P;
  // (the lunge of the chaser due now: when its run is at LUNGE)
  const lp = (((LUNGE % P) / P) + 1) % 1;
  const d = ((p - lp + 1.5) % 1) - 0.5;
  const whip = Math.exp(-((d / 0.12) ** 2));
  // whipped away from the side the lunging foot comes from (its lane), and up out of reach
  const j = ((Math.round((t - LUNGE) / P) % 3) + 3) % 3;
  const away = CHASERS[j].u < 0 ? 1 : -1;
  const base = { x: 290 + Math.sin(p * TAU) * 60 + Math.sin(p * TAU * 2) * 18, y: 178 + Math.cos(p * TAU) * 12 + Math.sin(p * TAU * 3) * 6 };
  const ang = d * TAU * 1.2;
  return {
    x: base.x + Math.sin(ang) * 30 * whip + away * 70 * whip,
    y: base.y - whip * 70 + Math.cos(ang) * 10 * whip,
    s: 1 + Math.sin(p * TAU * 2) * 0.06 + whip * 0.1,
    rot: Math.sin(p * TAU) * 0.35 + d * 3 * whip,
    flip: Math.cos((t / LOOP) * TAU * 3 + whip * 3),
  };
}

function drawTicket(ctx: Ctx, P: Parts, tk: ReturnType<typeof ticketAt>, a = 1): void {
  const w = 124 * tk.s;
  const h = 62 * tk.s;
  ctx.save();
  ctx.globalAlpha = a;
  // a warm dark halo first, so it holds its own against the sun's glare; then its gold light
  glowFast(ctx, tk.x, tk.y + 4, w * 0.75, '#3a2008', 0.4 * a);
  glowFast(ctx, tk.x, tk.y, w * 1.1, '#ffd060', 0.4 * a);
  glowFast(ctx, tk.x, tk.y, w * 0.6, '#fff4c0', 0.32 * a);
  ctx.translate(tk.x, tk.y);
  ctx.rotate(tk.rot);
  // it turns over on the wind but always shows its face: never edge-on
  ctx.scale(1, 0.42 + 0.58 * Math.abs(tk.flip));
  ctx.drawImage(P.ticket, -w / 2 - 3, -h / 2 - 3, w + 6, h + 6);
  // a sheen across it as it turns
  const sh = (tk.flip + 1) / 2;
  ctx.fillStyle = rgba('#ffffff', 0.35 * Math.max(0, 1 - Math.abs(sh - 0.5) * 3));
  ctx.fillRect(-w / 2 + w * sh * 0.8, -h / 2, w * 0.18, h);
  ctx.restore();
}

/** The sparkle trail behind the ticket: where it was a moment ago. */
function trail(ctx: Ctx, t: number, at?: { x: number; y: number }): void {
  // (for the still, the path moved so it ends at the posed ticket)
  const now = ticketAt(t);
  const ox = at ? at.x - now.x : 0;
  const oy = at ? at.y - now.y : 0;
  const pts: { x: number; y: number }[] = [];
  for (let k = 0; k <= 22; k++) {
    const q = ticketAt((((t - k * 0.04) % LOOP) + LOOP) % LOOP);
    pts.push({ x: q.x + ox, y: q.y + oy });
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  // the ribbon of gold light it leaves on the wind, thinning out behind it
  for (let k = 1; k <= 22; k++) {
    const a = (1 - k / 23) ** 1.4;
    ctx.strokeStyle = rgba('#ffc840', 0.5 * a);
    ctx.lineWidth = 12 * a + 1.5;
    ctx.beginPath();
    ctx.moveTo(pts[k - 1].x, pts[k - 1].y);
    ctx.lineTo(pts[k].x, pts[k].y);
    ctx.stroke();
  }
  // and sparks shed off it, twinkling
  for (let k = 2; k <= 22; k += 2) {
    const p = pts[k];
    const a = (1 - k / 23) * 0.9;
    const jx = Math.sin((t / LOOP) * TAU * 17 + k * 2.1) * (3 + k * 0.6);
    const jy = Math.cos((t / LOOP) * TAU * 13 + k * 3.7) * (3 + k * 0.6);
    const tw = 0.6 + 0.4 * Math.sin((t / LOOP) * TAU * 12 + k);
    glowFast(ctx, p.x + jx, p.y + jy, 7, '#fff0a0', a * tw);
    const r = (2 + (1 - k / 23) * 4) * tw;
    ctx.fillStyle = rgba('#fffbe8', a);
    ctx.fillRect(p.x + jx - r, p.y + jy - 0.6, r * 2, 1.2);
    ctx.fillRect(p.x + jx - 0.6, p.y + jy - r, 1.2, r * 2);
  }
  ctx.restore();
}

/** A chaser: its shadow and its reflection in the wet, its leg up out of the picture, the foot. */
function chaser(ctx: Ctx, P: Parts, i: number, s: number): void {
  const c = chaserAt(i, s);
  const w = (FOOT_U * F) / c.z;
  const x = sx(c.u, c.z);
  const y = sy(ROAD, c.z);
  ctx.globalAlpha = c.alpha;
  // its reflection: the foot upside down under its sole, dim and broken a little
  ctx.save();
  ctx.globalAlpha = c.alpha * 0.15;
  ctx.translate(0, y * 2);
  ctx.scale(1, -1);
  drawLitFoot(ctx, P.feet[i], { ...c.stance, lift: -c.stance.lift }, x, y, w, RUN_W);
  ctx.restore();
  ctx.globalAlpha = c.alpha;
  const lift = c.stance.lift / LUNGE_LIFT;
  groundShadow(ctx, x, y + 1, w * 0.5 * (1 - lift * 0.5), Math.max(1.5, w * 0.07), 0.7 * (1 - lift * 0.7), '#141018');
  drawLegColumn(ctx, P.feet[i], P.cols[i], c.stance, x, y, w, y + 20, RUN_W);
  drawLitFoot(ctx, P.feet[i], c.stance, x, y, w, RUN_W);
  ctx.globalAlpha = 1;
}

/** Steam out of the manhole and a vent in the left kerb, rising and leaning with the wind, lit gold from behind. */
const VENTS = [
  { u: 0.9, z: 6.5, y: ROAD, n: 22, a: 0.3, lean: 1 },
  { u: -2.55, z: 5.2, y: ROAD, n: 22, a: 0.32, lean: -0.6 },
];
function steam(ctx: Ctx, t: number): void {
  for (const [v, vent] of VENTS.entries()) {
    const x0 = sx(vent.u, vent.z);
    const y0 = sy(vent.y, vent.z);
    const k = 6.5 / vent.z;
    for (let i = 0; i < vent.n; i++) {
      const ph = ((t / LOOP) * 3 + i / vent.n + v * 0.37) % 1;
      // each puff curls off sideways as it rises and spreads thin: a column of vapour, not a light
      const curl = Math.sin(ph * 7 + i * 1.9) * (6 + ph * 22);
      const x = x0 + (ph * 60 * vent.lean + curl) * k;
      const y = y0 - ph * 130 * k;
      const r = (7 + ph * 30) * k;
      const a = sat(ph / 0.15) * (1 - ph) * vent.a;
      glowFast(ctx, x, y, r, '#c8beba', a);
    }
  }
}

/** Newspapers and cups blowing up the street towards us, tumbling (each a whole number of trips a loop). */
const LITTER = [
  { kind: 'paper', u: -1.4, ph: 0.0, trips: 1 },
  { kind: 'paper', u: 1.6, ph: 0.45, trips: 1 },
  { kind: 'cup', u: 0.9, ph: 0.2, trips: 2 },
  { kind: 'paper', u: 0.2, ph: 0.72, trips: 1 },
  { kind: 'cup', u: -0.9, ph: 0.6, trips: 1 },
  { kind: 'paper', u: -0.6, ph: 0.3, trips: 1 },
  { kind: 'paper', u: 1.1, ph: 0.88, trips: 1 },
];
/** (`clear`: for the still, a span of x kept free so the feet and the ticket stay clear.) */
function litter(ctx: Ctx, P: Parts, t: number, near: boolean, clear?: [number, number]): void {
  for (const [i, l] of LITTER.entries()) {
    const k = ((t / LOOP) * l.trips + l.ph) % 1;
    const z = 1 / lerp(1 / 26, 1 / 1.3, k ** 1.5);
    if ((z < 3.4) !== near) continue;
    const s = F / z;
    const flutter = Math.sin(k * TAU * 5 * l.trips + i) * 0.5;
    const x = sx(l.u + Math.sin(k * TAU * 2 + i) * 0.4, z);
    const lift = l.kind === 'paper' ? (0.25 + Math.abs(Math.sin(k * TAU * 3 + i)) * 0.6) : Math.abs(Math.sin(k * TAU * 6)) * 0.12;
    const y = sy(ROAD + lift, z);
    if (clear && x > clear[0] && x < clear[1]) continue;
    const img = l.kind === 'paper' ? P.paper : P.cup;
    const w = (l.kind === 'paper' ? 0.48 : 0.26) * s;
    const h = w * (img.height / img.width);
    ctx.globalAlpha = sat(k / 0.1) * sat((1 - k) / 0.1);
    groundShadow(ctx, x, sy(ROAD, z), w * 0.4, Math.max(0.6, w * 0.05), 0.3, '#141018');
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(l.kind === 'paper' ? flutter + k * 8 : k * TAU * 6 * l.trips);
    ctx.scale(1, l.kind === 'paper' ? Math.max(0.15, Math.abs(Math.cos(k * TAU * 4 + i))) : 1);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

/** Gusts: streaks of wind across the street, carrying towards us. */
function gusts(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const k = ((t / LOOP) * 2 + i / 9) % 1;
    const z = 1 / lerp(1 / 18, 1 / 1.6, k);
    const u = (hash(i * 4.1) - 0.5) * 4;
    const y = (hash(i * 6.3) - 0.2) * 1.2;
    const x0 = sx(u, z);
    const y0 = sy(y, z);
    const len = 30 + 400 / z;
    ctx.strokeStyle = rgba('#fff6e0', 0.18 * Math.sin(k * Math.PI));
    ctx.lineWidth = 0.8 + 3 / z;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + len * 0.5, y0 - len * 0.12, x0 + len, y0 + len * 0.02 * Math.sin(i));
    ctx.stroke();
  }
  ctx.restore();
}

/** The picture at `t`; `still` instead poses the shop's still by hand: where each chaser is in its run, and the ticket. */
function scene(ctx: Ctx, P: Parts, t: number, still?: { runs: number[]; tk: ReturnType<typeof ticketAt> }): void {
  steam(ctx, t);
  litter(ctx, P, t, false);
  gusts(ctx, t);
  const runs = CHASERS.map((_, i) => still?.runs[i] ?? runOf(i, t));
  const order = CHASERS.map((_, i) => ({ i, z: chaserAt(i, runs[i]).z })).sort((a, b) => b.z - a.z);
  const tk = still?.tk ?? ticketAt(t);
  // the ticket's gold in the wet under everything; the feet; the ticket always just ahead of them, over them all
  ticketReflection(ctx, P, tk);
  for (const { i } of order) chaser(ctx, P, i, runs[i]);
  litter(ctx, P, t, true, still ? [150, 420] : undefined);
  trail(ctx, t, still ? tk : undefined);
  drawTicket(ctx, P, tk);
}

/** The ticket's gold held in the wet under it. */
function ticketReflection(ctx: Ctx, P: Parts, tk: ReturnType<typeof ticketAt>): void {
  // the wet under it: a little below it when it flies low and near
  const yr = Math.max(sy(ROAD, 2.7), tk.y + 46);
  const y = yr + (yr - tk.y) * 0.9;
  // its gold pooled on the asphalt, flat
  ctx.save();
  ctx.translate(tk.x, yr);
  ctx.scale(1, 0.28);
  glowFast(ctx, 0, 0, 90, '#ffc850', 0.4);
  ctx.restore();
  if (y > H + 30) return;
  glowFast(ctx, tk.x, y, 50, '#ffc850', 0.3);
  drawTicket(ctx, P, { ...tk, y, flip: -tk.flip * 0.7 }, 0.25);
}

const STILL_T = 2.2;
/** The still: Tina crouched on the right about to spring, Bob coming up on the left, Clara further back, and the
 *  ticket tumbling just ahead of Tina's toes, out of reach. */
const STILL = { runs: [2.8, 4.0, 1.6], tk: { x: 276, y: 204, s: 1.12, rot: -0.16, flip: 0.92 } };

export const GOLDENTICKET_CARD: CardSceneSpec = {
  id: 'goldenticket',
  frame: 'window',
  motion: 'moving',
  focus: { x: 285, y: 150, r: 110 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T, STILL) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0dc', 0.04, { warm: '#ffc880', cool: '#4a5a8a', a: 0.16 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#100c10', 0.5),
};

registerCardScene(GOLDENTICKET_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* partsSteps();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      scene(ctx, partsAt(), t);
    },
  };
});
