// Event Horizon's card (Epic: a window, always moving): the jack-in-the-box line (the Epic gate, EH2). Inside a toy
// factory in the daytime, low beside a conveyor belt that runs straight away from us down the hall to a hatch in the
// far wall under a bulb-lit EVENTS sign: tall factory windows down the left wall letting the sun in across the hall in
// shafts, red trusses and a row of enamel lamps overhead, a polished floor with yellow safety lines.
// Jack-in-the-boxes come down the belt towards us out of the hatch, one every beat, each its own toy colour with a big
// question mark on it and its crank turning. Argyle Arthur stands on the inspection step at the front: as each box
// reaches him its lid flies open and out springs a wave event on its spring (a seagull with a crust, a mimic pizza box
// snapping, a caped hero, a balloon, a moth), wobbling; he jolts back, leans in, looks it over and nods; it ducks back
// in, the lid snaps shut, a green tick is stamped on it and the next one is already coming.
//
// Far to near: the hall (one ray cast: the walls from their painted elevations, the windows with the sky through them,
// the sun's patches on the floor and the far wall, the floor holding the windows in it), the trusses, the belt's frame,
// the step, the sun's shafts: painted once. Live: the belt's cleats and rollers, the sign's bulbs, the lamps, the
// boxes, their lids, springs and figures, Arthur, the motes.
//
// The seagull is the card's own (gullUp, the wave event's look): one outline, its body, neck and head a tube round one
// spine, the bill growing out of its face in profile (Tron's drawing rule, 2026-12-22).

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { fbm, pose, vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba, shade } from '../../art/util';
import { balloon, moth, pizzaBox } from '../../art/eventArt';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('eventhorizon');

const W = 560;
const H = 300;
/** One box a beat; five figures, so five beats a loop. */
const BEAT = 1.6;
const LOOP = BEAT * 5;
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

// ——— the camera: the eye at the origin, a little above the belt, left of it ———

const F = 400;
const VX = 236;
const HZ = 96;
const sx = (u: number, z: number) => VX + (u * F) / z;
const sy = (y: number, z: number) => HZ - (y * F) / z;

// ——— the hall ———

const FLOOR = -2.4;
const CEIL = 2.2;
/** The top of the walls' red dado. */
const DADO = FLOOR + 1.15;
const WL = -3.1;
const WR = 3.6;
const ZB = 15;
/** The windows down the left wall: z from, z to (y from WIN0 to WIN1). */
const WIN0 = -0.7;
const WIN1 = 1.8;
const WINS: [number, number][] = [0, 1, 2, 3, 4].map((k) => [0.6 + k * 2.9, 0.6 + k * 2.9 + 2.0]);
/** The way to the sun: in from the left, high, a little from behind. */
const SUN: V3 = (() => {
  const v: V3 = [-0.75, 0.62, 0.3];
  const n = Math.hypot(...v);
  return [v[0] / n, v[1] / n, v[2] / n];
})();

// ——— the belt and the step ———

const BU = 0.62;
const BW = 0.62;
const BY = -1.4;
const BZ0 = 2.2;
/** The inspection step on the right of the belt, at the belt's height. */
const STEP_U0 = BU + BW + 0.12;
const STEP_U1 = STEP_U0 + 1.3;
const STEP_Z1 = 6.4;
/** The lamps hang over the belt's right edge and the step (clear of the sign over the hatch). */
const LAMP_U = BU + 1.0;

// ——— the boxes ———

const BOX = 0.8;
/** Where a box is when it pops (z of its middle), and how far the belt carries it a beat. */
const ZPOP = 4.0;
const PITCH = 1.6;
/** Its beat: the pop, the figure's ducking back in, the lid shut, the tick. */
const DUCK = 1.15;
const SHUT = 1.32;
const TICK = 1.36;
const BOX_COLS = ['#e8402a', '#2a7ad8', '#f2b81e', '#3aa64a', '#9a4ad0'];

// ——— Arthur ———

const ARTHUR_U = STEP_U0 + 0.26;
const ARTHUR_Z = 3.3;
const FOOT_U = 0.95;
const FOOT_W = 140;

// ——— the hall, painted flat: the walls' elevations ———

interface Elev {
  data: Uint8ClampedArray;
  w: number;
  h: number;
  k: number;
}

function grab(c: HTMLCanvasElement, k: number): Elev {
  return { data: c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, k };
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

/** A wall: `len` along it, from the floor to the ceiling. The dado in toy red under a white rail, above it pale mint
 *  plaster (its trowel marks), on the right wall big painted stars and stripes in the toy colours. */
function wallElev(len: number, right: boolean, k: number): Elev {
  const h = CEIL - FLOOR;
  const [c, x] = makeCanvas(Math.ceil(len * k), Math.ceil(h * k));
  x.scale(k, k);
  const fy = (y: number) => CEIL - y;
  x.fillStyle = right ? '#f6e6b4' : '#f2e8d4';
  x.fillRect(0, 0, len, h);
  for (let i = 0; i < 260; i++) {
    x.fillStyle = rgba(i % 2 ? '#ffffff' : '#5a7a6a', 0.05);
    x.beginPath();
    x.ellipse(hash(i * 3.1 + (right ? 9 : 0)) * len, hash(i * 7.7) * h, 0.3 + hash(i) * 0.5, 0.08, hash(i * 1.3) * 3, 0, TAU);
    x.fill();
  }
  // the dado: toy red panels, a white rail over it, a dark skirting
  x.fillStyle = '#c8382a';
  x.fillRect(0, fy(DADO), len, DADO - FLOOR);
  for (let z = 0; z < len; z += 1.2) {
    x.fillStyle = rgba('#7a1a12', 0.35);
    x.fillRect(z, fy(DADO), 0.03, DADO - FLOOR);
    x.fillStyle = rgba('#ffffff', 0.12);
    x.fillRect(z + 0.03, fy(DADO), 0.02, DADO - FLOOR);
  }
  x.fillStyle = '#f4efe2';
  x.fillRect(0, fy(DADO + 0.13), len, 0.13);
  x.fillStyle = rgba('#000000', 0.2);
  x.fillRect(0, fy(DADO), len, 0.03);
  x.fillStyle = '#2a2a30';
  x.fillRect(0, fy(FLOOR + 0.14), len, 0.14);
  if (right) {
    // painted toys' colours: a band of stripes, big stars
    const cols = ['#f2b81e', '#2a7ad8', '#e8402a', '#3aa64a'];
    for (let i = 0; i < cols.length; i++) {
      x.fillStyle = cols[i];
      x.fillRect(0, fy(0.1 + i * 0.14), len, 0.1);
    }
    for (let s = 0; s < len / 3; s++) {
      const cx = 1.4 + s * 3;
      const cy = fy(1.15);
      x.fillStyle = cols[s % cols.length];
      x.beginPath();
      for (let p = 0; p < 10; p++) {
        const r = p % 2 ? 0.26 : 0.6;
        const a = -Math.PI / 2 + (p * Math.PI) / 5;
        x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      x.closePath();
      x.fill();
    }
  } else {
    // the windows' frames: steel, a grid of panes (the glass itself is cast, not painted)
    for (const [z0, z1] of WINS) {
      x.fillStyle = '#e8eee8';
      x.fillRect(z0 - 0.12, fy(WIN1 + 0.12), z1 - z0 + 0.24, WIN1 - WIN0 + 0.24);
      x.fillStyle = '#b8c4c0';
      x.fillRect(z0 - 0.14, fy(WIN0 - 0.02), z1 - z0 + 0.28, 0.1);
    }
  }
  return grab(c, 1);
}

// ——— the ray cast ———

interface Hit {
  kind: 'floor' | 'left' | 'right' | 'back' | 'ceil' | 'glass';
  p: V3;
}

function cast(o: V3, d: V3): Hit {
  let bt = 1e9;
  let kind = 'back' as Hit['kind'];
  const take = (t: number, k: Hit['kind']) => {
    if (t > 1e-4 && t < bt) {
      bt = t;
      kind = k;
    }
  };
  if (d[1] < 0) take((FLOOR - o[1]) / d[1], 'floor');
  if (d[1] > 0) take((CEIL - o[1]) / d[1], 'ceil');
  if (d[0] < 0) take((WL - o[0]) / d[0], 'left');
  if (d[0] > 0) take((WR - o[0]) / d[0], 'right');
  if (d[2] > 0) take((ZB - o[2]) / d[2], 'back');
  const p: V3 = [o[0] + d[0] * bt, o[1] + d[1] * bt, o[2] + d[2] * bt];
  if (kind === 'left' && inWindow(p[1], p[2])) kind = 'glass';
  return { kind, p };
}

const inWindow = (y: number, z: number) => y > WIN0 && y < WIN1 && WINS.some(([a, b]) => z > a && z < b);
/** A window's steel glazing bars (a grid of panes). */
function bars(y: number, z: number, fw: number): number {
  const w = WINS.find(([a, b]) => z > a && z < b);
  if (!w) return 0;
  const pz = ((z - w[0]) / 0.5) % 1;
  const py = ((y - WIN0) / 0.42) % 1;
  const lw = 0.05 + fw * 2;
  return Math.max(pz < lw || pz > 1 - lw ? 1 : 0, py < lw * 0.8 || py > 1 - lw * 0.8 ? 1 : 0);
}

/** Whether the sun reaches a point: back along the sun's way to the left wall, through a window. */
function sunlit(p: V3): number {
  if (SUN[0] >= 0) return 0;
  const t = (WL - p[0]) / SUN[0];
  const y = p[1] + SUN[1] * t;
  const z = p[2] + SUN[2] * t;
  if (!inWindow(y, z)) return 0;
  // the glazing bars' shadows, soft
  return 1 - bars(y, z, 0.02) * 0.75;
}

/** The sky out of the windows: bright pale blue, a cloud or two, the sun's own glare. */
function skyOut(d: V3): V3 {
  const n = Math.hypot(...d);
  const e = d[1] / n;
  let col = mixV([226, 238, 246], [140, 186, 236], sat(e * 1.6 + 0.3));
  const cl = sat((fbm(d[2] / n * 3 + 2, e * 4, 3, 7) - 0.48) * 4);
  col = mixV(col, [255, 255, 255], cl * 0.7);
  const sd = (d[0] * SUN[0] + d[1] * SUN[1] + d[2] * SUN[2]) / n;
  const g = Math.max(0, sd) ** 40 * 0.6;
  return [col[0] + 255 * g, col[1] + 240 * g, col[2] + 200 * g];
}

function shadeHit(h: Hit, d: V3, E: { left: Elev; right: Elev }, fw: number, depth = 0): V3 {
  const [x, y, z] = h.p;
  let col: V3;
  let sun = 0;
  switch (h.kind) {
    case 'glass': {
      col = skyOut(d);
      if (bars(y, z, fw) > 0) col = [72, 82, 84];
      return col;
    }
    case 'left':
      col = sample(E.left, z, CEIL - y);
      break;
    case 'right':
      col = sample(E.right, ZB - z, CEIL - y);
      sun = sunlit(h.p);
      break;
    case 'back': {
      // the far wall: painted blue brick
      const by = ((y - FLOOR) / 0.16) % 1;
      const bx = ((x + (Math.floor((y - FLOOR) / 0.16) % 2) * 0.17) / 0.34) % 1;
      const mortar = by < 0.1 || bx < 0.05 ? 1 : 0;
      const n = vnoise(x * 6, y * 6, 3) - 0.5;
      col = mixV([148 + n * 20, 186 + n * 18, 214 + n * 16], [200, 214, 222], mortar * sat(1 - fw * 40) * 0.6);
      if (y < DADO) col = [92, 112, 132];
      sun = sunlit(h.p);
      break;
    }
    case 'ceil': {
      // the roof's underside: white boards between the trusses, skylights' glow down its middle
      const n = vnoise(x * 2, z * 2, 2) - 0.5;
      col = [214 + n * 10, 220 + n * 10, 222 + n * 10];
      const board = ((x + 10) / 0.3) % 1 < 0.06 + fw * 3 ? 1 : 0;
      col = mixV(col, [160, 168, 172], board * 0.5);
      const sky = Math.abs(x - 0.3) < 0.7 && (z % 3) > 0.6 && (z % 3) < 2.4;
      if (sky) col = mixV([236, 246, 255], [255, 255, 255], 0.5);
      break;
    }
    default: {
      // the floor: polished pale concrete, its trowel clouds, saw-cut joints, the yellow safety lines along the belt
      const n = fbm(x * 0.9, z * 0.5, 4, 3) - 0.5;
      const g = (vnoise(x * 40, z * 40, 2) - 0.5) * sat(1 - fw * 30);
      col = [178 + n * 14 + g * 10, 174 + n * 13 + g * 10, 168 + n * 12 + g * 9];
      const jz = Math.abs(((z / 2.4) % 1) - 0.5) > 0.5 - (0.006 + fw * 0.8) ? 1 : 0;
      const jx = Math.abs((((x + 10) / 2.4) % 1) - 0.5) > 0.5 - (0.006 + fw * 0.8) ? 1 : 0;
      col = mixV(col, [110, 104, 100], Math.max(jz, jx) * 0.55);
      for (const e of [BU - BW - 0.55, STEP_U1 + 0.25]) {
        if (Math.abs(x - e) < 0.07 + fw * 0.5) {
          const hatch = ((z * 2 + x * 2) % 1) < 0.5;
          col = hatch ? [236, 186, 30] : [40, 36, 34];
        }
      }
      sun = sunlit(h.p);
      break;
    }
  }
  // the light: the hall's daylight (cool from the windows' side), warm where the sun falls
  const dist = Math.hypot(...h.p);
  const amb: V3 = h.kind === 'left' ? [0.66, 0.72, 0.8] : [0.86, 0.86, 0.9];
  const k = mixV(amb, [1.32, 1.18, 0.96], sun);
  col = [col[0] * k[0], col[1] * k[1], col[2] * k[2]];
  // the floor: the windows held in its polish
  if (h.kind === 'floor' && depth === 0) {
    const r: V3 = [d[0], -d[1], d[2]];
    const rh = cast(h.p, r);
    if (rh.kind === 'glass' || rh.kind === 'left' || rh.kind === 'back') {
      const rc = shadeHit(rh, r, E, fw, 1);
      const cosT = -d[1] / Math.hypot(...d);
      const fres = 0.06 + 0.35 * (1 - cosT) ** 4;
      col = mixV(col, rc, fres * (rh.kind === 'glass' ? 1 : 0.6));
    }
  }
  // the air of the hall: a pale haze far off
  const air = 1 - Math.exp(-dist / 30);
  return mixV(col, [226, 232, 230], air * 0.3);
}

function hallPx(px: number, py: number, E: { left: Elev; right: Elev }): V3 {
  const d: V3 = [(px - VX) / F, (HZ - py) / F, 1];
  const h = cast([0, 0, 0], d);
  const fw = Math.hypot(...h.p) / F;
  return shadeHit(h, d, E, fw);
}

function hall(ctx: Ctx): void {
  const E = { left: wallElev(ZB, false, 40), right: wallElev(ZB, true, 40) };
  const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  const PW = Math.round(W * k);
  const PH = Math.round(H * k);
  const [c, cx] = makeCanvas(PW, PH);
  const img = cx.createImageData(PW, PH);
  for (let j = 0; j < PH; j++)
    for (let i = 0; i < PW; i++) {
      const y = (j + 0.5) / k;
      const x = (i + 0.5) / k;
      const fine = Math.abs(y - HZ) < 40 && Math.abs(x - VX) < 120;
      const m = fine ? 2 : 1;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let a = 0; a < m; a++)
        for (let bb = 0; bb < m; bb++) {
          const p = hallPx((i + (a + 0.5) / m) / k, (j + (bb + 0.5) / m) / k, E);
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
}

// ——— the hall's steel: the trusses overhead, the belt's frame, the step, the hatch and its sign ———

const poly = (ctx: Ctx, pts: [number, number][]) => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
};
const P3 = (u: number, y: number, z: number): [number, number] => [sx(u, z), sy(y, z)];

/** A beam between two points in the hall: a band `t` units thick, its lit face and its shade. */
function beam3(ctx: Ctx, a: V3, b: V3, t: number, col: string): void {
  const [x0, y0] = P3(...a);
  const [x1, y1] = P3(...b);
  const w0 = (t * F) / a[2];
  const w1 = (t * F) / b[2];
  const nx = -(y1 - y0);
  const ny = x1 - x0;
  const nl = Math.hypot(nx, ny) || 1;
  const ux = nx / nl;
  const uy = ny / nl;
  poly(ctx, [
    [x0 - (ux * w0) / 2, y0 - (uy * w0) / 2],
    [x1 - (ux * w1) / 2, y1 - (uy * w1) / 2],
    [x1 + (ux * w1) / 2, y1 + (uy * w1) / 2],
    [x0 + (ux * w0) / 2, y0 + (uy * w0) / 2],
  ]);
  ctx.fillStyle = col;
  ctx.fill();
  // its lit edge (the side towards the windows) and its shaded one
  ctx.strokeStyle = rgba('#ffffff', 0.25);
  ctx.lineWidth = Math.max(0.5, Math.min(w0, w1) * 0.18);
  ctx.beginPath();
  ctx.moveTo(x0 - (ux * w0) / 2, y0 - (uy * w0) / 2);
  ctx.lineTo(x1 - (ux * w1) / 2, y1 - (uy * w1) / 2);
  ctx.stroke();
}

/** The roof's trusses across the hall: red steel, a bottom chord, a top chord and the zigzag web between. */
function trusses(ctx: Ctx): void {
  const yb = CEIL - 0.75;
  for (let z = 2.2; z < ZB; z += 2.4) {
    const col = shade('#c8382a', -Math.min(0.3, z / 60));
    beam3(ctx, [WL, yb, z], [WR, yb, z], 0.12, col);
    beam3(ctx, [WL, CEIL - 0.05, z], [WR, CEIL - 0.05, z], 0.1, col);
    for (let u = WL; u < WR - 0.1; u += 0.8) {
      beam3(ctx, [u, yb, z], [u + 0.4, CEIL - 0.05, z], 0.06, shade(col, -0.1));
      beam3(ctx, [u + 0.4, CEIL - 0.05, z], [u + 0.8, yb, z], 0.06, shade(col, -0.1));
    }
  }
  // a purlin down the middle, carrying the lamps' cable
  beam3(ctx, [LAMP_U, CEIL - 0.75, 1.2], [LAMP_U, CEIL - 0.75, ZB], 0.08, '#8a2a20');
}

/** The belt's frame: its two side rails (yellow-painted steel channel with a lip) from the hatch to under us, their
 *  legs down to the floor, the dark rubber belt's static gloss (its moving cleats are drawn live). */
function beltFrame(ctx: Ctx): void {
  const u0 = BU - BW;
  const u1 = BU + BW;
  // the belt's surface, receding: dark rubber, its sheen from the windows
  poly(ctx, [P3(u0, BY, ZB), P3(u1, BY, ZB), P3(u1, BY, BZ0), P3(u0, BY, BZ0)]);
  const g = ctx.createLinearGradient(0, HZ, 0, H);
  g.addColorStop(0, '#5a5e66');
  g.addColorStop(0.3, '#3a3c44');
  g.addColorStop(1, '#24242a');
  ctx.fillStyle = g;
  ctx.fill();
  // the sheen of the windows along it: a soft band down its left
  ctx.save();
  poly(ctx, [P3(u0, BY, ZB), P3(u1, BY, ZB), P3(u1, BY, BZ0), P3(u0, BY, BZ0)]);
  ctx.clip();
  const sh = ctx.createLinearGradient(sx(u0, 2), 0, sx(u1, 2), 0);
  sh.addColorStop(0, rgba('#e8f0ff', 0.18));
  sh.addColorStop(0.4, rgba('#e8f0ff', 0.04));
  sh.addColorStop(1, rgba('#000000', 0.1));
  ctx.fillStyle = sh;
  ctx.fillRect(0, HZ, W, H - HZ);
  ctx.restore();
  // the legs under the rails, down to the floor, and their shade
  for (let z = 1.6; z < ZB - 0.5; z += 1.8) {
    for (const u of [u0 - 0.05, u1 + 0.05]) {
      const [xa, ya] = P3(u, BY - 0.2, z);
      const [, yb] = P3(u, FLOOR, z);
      const w = (0.07 * F) / z;
      ctx.fillStyle = '#4a4a52';
      ctx.fillRect(xa - w / 2, ya, w, yb - ya);
      ctx.fillStyle = rgba('#ffffff', 0.15);
      ctx.fillRect(xa - w / 2, ya, w * 0.3, yb - ya);
    }
  }
  // the side rails: their outer face and their top lip, yellow
  for (const [u, s] of [
    [u0, -1],
    [u1, 1],
  ] as [number, number][]) {
    const ue = u + s * 0.08;
    // outer face (seen on the left rail: we're left of it)
    poly(ctx, [P3(ue, BY + 0.06, ZB), P3(ue, BY + 0.06, BZ0), P3(ue, BY - 0.2, BZ0), P3(ue, BY - 0.2, ZB)]);
    const fg = ctx.createLinearGradient(0, sy(BY + 0.06, 1.5), 0, sy(BY - 0.2, 1.5));
    fg.addColorStop(0, s < 0 ? '#f4c42a' : '#c89a18');
    fg.addColorStop(1, s < 0 ? '#b8880e' : '#8a6a10');
    ctx.fillStyle = fg;
    ctx.fill();
    // the lip, a lit top edge
    poly(ctx, [P3(u, BY + 0.06, ZB), P3(ue, BY + 0.06, ZB), P3(ue, BY + 0.06, BZ0), P3(u, BY + 0.06, BZ0)]);
    ctx.fillStyle = '#ffe070';
    ctx.fill();
    // its inner face down to the belt
    poly(ctx, [P3(u, BY + 0.06, ZB), P3(u, BY + 0.06, BZ0), P3(u, BY, BZ0), P3(u, BY, ZB)]);
    ctx.fillStyle = s < 0 ? '#8a6a10' : '#e8b424';
    ctx.fill();
    // bolts along the outer face
    for (let z = 1; z < ZB; z += 0.6) {
      const [bx, by] = P3(ue, BY - 0.07, z);
      const r = (0.018 * F) / z;
      if (r < 0.4) continue;
      ctx.fillStyle = rgba('#5a4008', 0.7);
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, TAU);
      ctx.fill();
    }
  }
}

/** The inspection step on the right of the belt: grey diamond plate, a yellow-and-black edge, its shade on the floor;
 *  a little post with the tick lamp (lit live). */
function step(ctx: Ctx): void {
  const y = BY;
  // its front face to the floor
  poly(ctx, [P3(STEP_U0, y, BZ0), P3(STEP_U1, y, BZ0), P3(STEP_U1, FLOOR, BZ0), P3(STEP_U0, FLOOR, BZ0)]);
  ctx.fillStyle = '#5a5e66';
  ctx.fill();
  // the left face (towards the belt; we're left of it)
  poly(ctx, [P3(STEP_U0, y, STEP_Z1), P3(STEP_U0, y, BZ0), P3(STEP_U0, FLOOR, BZ0), P3(STEP_U0, FLOOR, STEP_Z1)]);
  ctx.fillStyle = '#6a6e78';
  ctx.fill();
  // the top: diamond plate
  poly(ctx, [P3(STEP_U0, y, STEP_Z1), P3(STEP_U1, y, STEP_Z1), P3(STEP_U1, y, BZ0), P3(STEP_U0, y, BZ0)]);
  const g = ctx.createLinearGradient(0, sy(y, STEP_Z1), 0, sy(y, BZ0));
  g.addColorStop(0, '#a8aeb8');
  g.addColorStop(1, '#7a808a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let z = BZ0; z < STEP_Z1; z += 0.09)
    for (let u = STEP_U0; u < STEP_U1; u += 0.09) {
      const off = (Math.round((z - BZ0) / 0.09) % 2) * 0.045;
      const [px, py] = P3(u + off, y, z);
      const r = (0.025 * F) / z;
      ctx.fillStyle = rgba('#ffffff', 0.25);
      ctx.fillRect(px - r, py - r * 0.15, r * 2, r * 0.3);
      ctx.fillStyle = rgba('#2a2e36', 0.25);
      ctx.fillRect(px - r, py + r * 0.15, r * 2, r * 0.2);
    }
  ctx.restore();
  // the hazard edge along its left
  for (let z = BZ0; z < STEP_Z1; z += 0.18) {
    poly(ctx, [P3(STEP_U0, y, z + 0.09), P3(STEP_U0 + 0.08, y, z + 0.09), P3(STEP_U0 + 0.08, y, z), P3(STEP_U0, y, z)]);
    ctx.fillStyle = Math.round(z / 0.18) % 2 ? '#f2c21e' : '#1e1e22';
    ctx.fill();
  }
  // the tick lamp's post, at the step's back left
  const [px, py] = P3(STEP_U0 + 0.2, y, 5.6);
  const [, pt] = P3(STEP_U0 + 0.2, y + 0.95, 5.6);
  const pw = (0.05 * F) / 5.6;
  ctx.fillStyle = '#3a3e46';
  ctx.fillRect(px - pw / 2, pt, pw, py - pt);
  ctx.fillStyle = rgba('#ffffff', 0.2);
  ctx.fillRect(px - pw / 2, pt, pw * 0.3, py - pt);
  groundShadow(ctx, px, py, pw * 2, pw * 0.5, 0.4, '#1a1a20');
}

/** The hatch in the far wall the belt comes out of: its dark mouth, a yellow steel frame, strip curtains the boxes come
 *  out under, the EVENTS sign's board high over it (its bulbs live). */
function hatch(ctx: Ctx): void {
  const z = ZB;
  const u0 = BU - BW - 0.25;
  const u1 = BU + BW + 0.25;
  const y0 = BY - 0.25;
  const y1 = BY + 1.1;
  // the frame
  poly(ctx, [P3(u0 - 0.12, y1 + 0.12, z), P3(u1 + 0.12, y1 + 0.12, z), P3(u1 + 0.12, y0, z), P3(u0 - 0.12, y0, z)]);
  ctx.fillStyle = '#f2c21e';
  ctx.fill();
  // the mouth
  poly(ctx, [P3(u0, y1, z), P3(u1, y1, z), P3(u1, y0, z), P3(u0, y0, z)]);
  const g = ctx.createLinearGradient(0, sy(y1, z), 0, sy(y0, z));
  g.addColorStop(0, '#16141c');
  g.addColorStop(1, '#2e2a34');
  ctx.fillStyle = g;
  ctx.fill();
  // strip curtains: translucent strips with a sheen
  for (let u = u0 + 0.05; u < u1; u += 0.13) {
    const [a, b] = P3(u, y1, z);
    const [, c] = P3(u, y0 + 0.45, z);
    ctx.fillStyle = rgba('#b8d0d8', 0.22);
    ctx.fillRect(a, b, (0.1 * F) / z, c - b);
    ctx.fillStyle = rgba('#ffffff', 0.25);
    ctx.fillRect(a, b, (0.015 * F) / z, c - b);
  }
  // the sign's board over it
  const [bx0, by0] = P3(BU - 1.6, CEIL - 0.25, z);
  const [bx1, by1] = P3(BU + 1.6, CEIL - 1.0, z);
  ctx.fillStyle = '#2a1e3a';
  ctx.beginPath();
  ctx.roundRect(bx0, by0, bx1 - bx0, by1 - by0, 3);
  ctx.fill();
  ctx.strokeStyle = '#f2c21e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** The sign's bulbs: the letters of EVENTS in bulbs, lit, and a chase of bulbs round the board's edge. */
const SIGN = (() => {
  const z = ZB;
  const [x0, y0] = P3(BU - 1.6, CEIL - 0.25, z);
  const [x1, yb] = P3(BU + 1.6, CEIL - 1.0, z);
  return { x0, y0, x1, y1: yb };
})();
function signBulbs(ctx: Ctx, t: number): void {
  const { x0, y0, x1, y1 } = SIGN;
  ctx.save();
  // the letters, as glowing type (bulbs at this distance read as a lit word)
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2 + 0.5;
  const fs = (y1 - y0) * 0.72;
  ctx.font = `bold ${fs}px "Lilita One", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  glowFast(ctx, cx, cy, (x1 - x0) * 0.6, '#ffcf60', 0.3);
  ctx.fillStyle = '#ffe9a0';
  ctx.fillText('EVENTS', cx, cy);
  // the chase round the edge: a bulb every few px, every third one lit, stepping on 9 times a beat (45 a loop, a whole number of threes)
  const per = (x1 - x0) * 2 + (y1 - y0) * 2;
  const n = Math.round(per / 4);
  const step = Math.floor((t / BEAT) * 9 + 0.5) % 3;
  for (let i = 0; i < n; i++) {
    let d = (i / n) * per;
    let x: number;
    let y: number;
    if (d < x1 - x0) [x, y] = [x0 + d, y0];
    else if ((d -= x1 - x0) < y1 - y0) [x, y] = [x1, y0 + d];
    else if ((d -= y1 - y0) < x1 - x0) [x, y] = [x1 - d, y1];
    else [x, y] = [x0, y1 - (d - (x1 - x0))];
    const on = i % 3 === step;
    ctx.fillStyle = on ? '#fff6c8' : '#8a6a30';
    ctx.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
  }
  ctx.restore();
}

/** The sun's shafts across the hall from the windows: a raymarch at half size through where the sun reaches. */
function shafts(ctx: Ctx): void {
  const S = 2;
  const PW = Math.ceil(W / S);
  const PH = Math.ceil(H / S);
  const [c, x] = makeCanvas(PW, PH);
  const img = x.createImageData(PW, PH);
  for (let j = 0; j < PH; j++)
    for (let i = 0; i < PW; i++) {
      const d: V3 = [(i * S + 1 - VX) / F, (HZ - j * S - 1) / F, 1];
      const h = cast([0, 0, 0], d);
      const tMax = Math.min(20, h.p[2]);
      let acc = 0;
      const N = 16;
      const jit = hash(i * 7.1 + j * 13.3);
      for (let k = 0; k < N; k++) {
        const t = 0.6 + ((k + jit) / N) * (tMax - 0.6);
        acc += sunlit([d[0] * t, d[1] * t, d[2] * t]);
      }
      const a = (acc / N) * Math.min(1, tMax / 8);
      const q = (j * PW + i) * 4;
      img.data[q] = 255;
      img.data[q + 1] = 244;
      img.data[q + 2] = 214;
      img.data[q + 3] = Math.round(255 * Math.min(1, a * 0.7));
    }
  x.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.filter = 'blur(1.5px)';
  ctx.drawImage(c, 0, 0, W, H);
  ctx.filter = 'none';
  ctx.restore();
}

function world(ctx: Ctx, _r: R): void {
  hall(ctx);
  trusses(ctx);
  hatch(ctx);
  beltFrame(ctx);
  step(ctx);
  shafts(ctx);
}

// ——— the parts: the boxes' faces, the figures, Arthur ———

/** A box's front: its toy colour in a raised panel, a bevelled edge, a big cream question mark, rivets at its corners;
 *  painted square, squeezed onto the face. */
function boxFace(col: string): HTMLCanvasElement {
  const [c, x] = makeCanvas(80, 80);
  x.scale(80 / 128, 80 / 128);
  const S = 128;
  const g = x.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, shade(col, 0.18));
  g.addColorStop(1, shade(col, -0.18));
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  // the bevel: a light top-left edge, a dark bottom-right one
  x.fillStyle = rgba('#ffffff', 0.35);
  x.fillRect(0, 0, S, 6);
  x.fillRect(0, 0, 6, S);
  x.fillStyle = rgba('#000000', 0.3);
  x.fillRect(0, S - 6, S, 6);
  x.fillRect(S - 6, 0, 6, S);
  // the inset panel
  x.fillStyle = rgba('#000000', 0.18);
  x.beginPath();
  x.roundRect(16, 18, S - 30, S - 30, 10);
  x.fill();
  x.fillStyle = shade(col, 0.06);
  x.beginPath();
  x.roundRect(14, 14, S - 30, S - 30, 10);
  x.fill();
  // the question mark, cream with an ink edge and a shine
  x.font = 'bold 84px "Lilita One", sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.lineWidth = 7;
  x.strokeStyle = '#2a1810';
  x.strokeText('?', S / 2, S / 2 + 4);
  x.fillStyle = '#fff6e0';
  x.fillText('?', S / 2, S / 2 + 4);
  x.fillStyle = rgba('#ffffff', 0.5);
  x.beginPath();
  x.ellipse(S / 2 - 10, S / 2 - 22, 6, 3, -0.5, 0, TAU);
  x.fill();
  // rivets
  for (const [rx, ry] of [
    [9, 9],
    [S - 9, 9],
    [9, S - 9],
    [S - 9, S - 9],
  ]) {
    x.fillStyle = '#e8e0c8';
    x.beginPath();
    x.arc(rx, ry, 3.2, 0, TAU);
    x.fill();
    x.fillStyle = rgba('#ffffff', 0.8);
    x.fillRect(rx - 1.5, ry - 1.5, 1.2, 1.2);
  }
  return c;
}

/** A figure: its picture, how wide it stands (units), where its spring meets it (in the picture, 0…1). */
interface Fig {
  img: HTMLCanvasElement;
  w: number;
  ax: number;
  ay: number;
}

/** Light an event's flat sprite into the hall: the windows' daylight from the upper left, its shade to the lower right,
 *  a warm bounce up from the belt. */
function litSprite(src0: HTMLCanvasElement): HTMLCanvasElement {
  // (kept at three quarters: the size it's seen at)
  const [src, sx0] = makeCanvas(Math.round(src0.width * 0.75), Math.round(src0.height * 0.75));
  sx0.imageSmoothingQuality = 'high';
  sx0.drawImage(src0, 0, 0, src.width, src.height);
  const [c, x] = makeCanvas(src.width, src.height);
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, 0, src.width, src.height);
  g.addColorStop(0, rgba('#fffaf0', 0.22));
  g.addColorStop(0.45, rgba('#ffffff', 0));
  g.addColorStop(1, rgba('#2a2a4a', 0.32));
  x.fillStyle = g;
  x.fillRect(0, 0, src.width, src.height);
  const b = x.createLinearGradient(0, src.height, 0, src.height * 0.6);
  b.addColorStop(0, rgba('#ffcf80', 0.18));
  b.addColorStop(1, rgba('#ffcf80', 0));
  x.fillStyle = b;
  x.fillRect(0, 0, src.width, src.height);
  return c;
}

/** The caped hero (the game's hero sighting) as a jack-in-the-box toy: a pizza hero's top half on the spring, one fist
 *  punched up, the other on its hip, its red cape flaring out behind, a domino mask, the gold slice on its chest. Ink
 *  outlines and shines, the events' own style. */
function heroUp(): HTMLCanvasElement {
  const [c, x] = makeCanvas(170, 230);
  const INK = '#2a1810';
  const ink = (lw = 4) => {
    x.lineWidth = lw;
    x.strokeStyle = INK;
    x.lineJoin = 'round';
    x.stroke();
  };
  const lin = (x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) => {
    const g = x.createLinearGradient(x0, y0, x1, y1);
    for (const [o, col] of stops) g.addColorStop(o, col);
    return g;
  };
  // the cape: out wide behind, a wavy hem, its lining darker
  x.beginPath();
  x.moveTo(62, 100);
  x.bezierCurveTo(30, 130, 14, 180, 8, 222);
  x.quadraticCurveTo(30, 210, 48, 224);
  x.quadraticCurveTo(70, 210, 88, 226);
  x.quadraticCurveTo(108, 210, 128, 224);
  x.quadraticCurveTo(146, 210, 162, 220);
  x.bezierCurveTo(156, 180, 140, 130, 108, 100);
  x.closePath();
  x.fillStyle = lin(0, 100, 170, 220, [[0, '#ff5a4a'], [0.5, '#e0242f'], [1, '#8a1018']]);
  x.fill();
  ink();
  x.beginPath();
  x.moveTo(70, 120);
  x.quadraticCurveTo(48, 170, 40, 214);
  x.moveTo(100, 120);
  x.quadraticCurveTo(122, 170, 132, 214);
  x.lineWidth = 2.5;
  x.strokeStyle = 'rgba(80,0,10,0.5)';
  x.stroke();
  // the raised arm: up from the right shoulder, a red glove's fist
  x.beginPath();
  x.moveTo(104, 112);
  x.quadraticCurveTo(122, 80, 124, 44);
  x.lineTo(140, 46);
  x.quadraticCurveTo(140, 88, 118, 128);
  x.closePath();
  x.fillStyle = lin(104, 0, 140, 0, [[0, '#4a86f0'], [1, '#1a3c9a']]);
  x.fill();
  ink();
  x.beginPath();
  x.roundRect(116, 18, 30, 32, 10);
  x.fillStyle = lin(0, 18, 0, 50, [[0, '#ff6a5a'], [1, '#b81820']]);
  x.fill();
  ink();
  x.beginPath();
  x.ellipse(124, 26, 5, 3, -0.4, 0, TAU);
  x.fillStyle = 'rgba(255,255,255,0.6)';
  x.fill();
  // the torso: blue, the gold slice on its chest, a yellow belt where the spring takes it
  x.beginPath();
  x.moveTo(58, 104);
  x.quadraticCurveTo(85, 94, 112, 104);
  x.quadraticCurveTo(118, 140, 108, 176);
  x.lineTo(62, 176);
  x.quadraticCurveTo(52, 140, 58, 104);
  x.closePath();
  x.fillStyle = lin(50, 0, 120, 0, [[0, '#5a96ff'], [0.5, '#2a5fd0'], [1, '#183a8a']]);
  x.fill();
  ink();
  // the other arm on its hip
  x.beginPath();
  x.moveTo(62, 110);
  x.quadraticCurveTo(38, 128, 46, 152);
  x.quadraticCurveTo(54, 160, 64, 152);
  x.quadraticCurveTo(58, 136, 70, 124);
  x.closePath();
  x.fillStyle = lin(40, 0, 70, 0, [[0, '#4a86f0'], [1, '#1a3c9a']]);
  x.fill();
  ink(3.5);
  x.beginPath();
  x.arc(52, 152, 9, 0, TAU);
  x.fillStyle = '#d8242a';
  x.fill();
  ink(3);
  // the slice
  x.beginPath();
  x.moveTo(70, 120);
  x.quadraticCurveTo(85, 114, 100, 120);
  x.lineTo(85, 150);
  x.closePath();
  x.fillStyle = lin(0, 114, 0, 150, [[0, '#ffe680'], [1, '#e8a81a']]);
  x.fill();
  ink(3);
  for (const [px, py] of [
    [80, 124],
    [90, 127],
    [85, 137],
  ]) {
    x.beginPath();
    x.arc(px, py, 3, 0, TAU);
    x.fillStyle = '#d8402a';
    x.fill();
  }
  x.beginPath();
  x.roundRect(60, 166, 50, 10, 3);
  x.fillStyle = '#ffd23f';
  x.fill();
  ink(3);
  // the head: round, a quiff, the blue domino mask, white eyes, a grin
  x.beginPath();
  x.arc(85, 72, 30, 0, TAU);
  x.fillStyle = (() => {
    const g = x.createRadialGradient(76, 60, 4, 85, 72, 32);
    g.addColorStop(0, '#ffe2c8');
    g.addColorStop(0.7, '#f4b88e');
    g.addColorStop(1, '#c8845a');
    return g;
  })();
  x.fill();
  ink();
  x.beginPath();
  x.moveTo(58, 62);
  x.quadraticCurveTo(62, 36, 88, 40);
  x.quadraticCurveTo(104, 30, 112, 48);
  x.quadraticCurveTo(104, 46, 98, 52);
  x.quadraticCurveTo(80, 44, 60, 66);
  x.closePath();
  x.fillStyle = '#2a1e1a';
  x.fill();
  ink(3);
  x.beginPath();
  x.ellipse(85, 68, 24, 9, 0, 0, TAU);
  x.fillStyle = '#1a3c9a';
  x.fill();
  ink(3);
  for (const ex of [75, 95]) {
    x.beginPath();
    x.ellipse(ex, 68, 5.5, 4, 0, 0, TAU);
    x.fillStyle = '#ffffff';
    x.fill();
  }
  x.beginPath();
  x.arc(85, 82, 10, 0.25, Math.PI - 0.25);
  ink(3);
  x.beginPath();
  x.ellipse(74, 52, 8, 4, -0.5, 0, TAU);
  x.fillStyle = 'rgba(255,255,255,0.45)';
  x.fill();
  return c;
}

/** The seagull with its crust (the wave event's, at the event sprite's size and placing), one outline (Tron's drawing
 *  rule, 2026-12-22): its body, neck and head a tube round one spine (the tail, the body, the neck rising in an S into
 *  the back of the head, the face), painted as the union of discs along it: their ink a size larger first, then their
 *  fill, so the ink runs only round the outside and nothing crosses a join. The bill grows out of the face (its ink
 *  under the head's fill, so only its outer edges are inked): closed, in profile, the near side only (one gape line,
 *  the gull's red spot), the crust held in its tip. The wings rise behind, their roots under the body. */
function gullUp(): HTMLCanvasElement {
  const [c, x] = makeCanvas(220, 130);
  const INK_G = '#2a1810';
  const ink = (lw: number) => {
    x.lineWidth = lw;
    x.strokeStyle = INK_G;
    x.lineJoin = 'round';
    x.stroke();
  };
  // the wings, raised behind
  x.beginPath();
  x.moveTo(106, 70);
  x.bezierCurveTo(80, 20, 40, 18, 6, 34);
  x.bezierCurveTo(40, 40, 66, 56, 92, 80);
  x.closePath();
  x.moveTo(114, 66);
  x.bezierCurveTo(140, 18, 178, 16, 212, 30);
  x.bezierCurveTo(178, 38, 150, 54, 124, 78);
  x.closePath();
  const wg = x.createLinearGradient(0, 18, 0, 80);
  wg.addColorStop(0, '#ffffff');
  wg.addColorStop(1, '#c8d2dc');
  x.fillStyle = wg;
  x.fill();
  ink(4);
  x.beginPath();
  x.moveTo(6, 34);
  x.bezierCurveTo(24, 30, 34, 30, 44, 34);
  x.moveTo(212, 30);
  x.bezierCurveTo(194, 27, 184, 27, 174, 31);
  x.lineWidth = 7;
  x.strokeStyle = '#3a3e44';
  x.stroke();
  // the spine: tail, body, the neck rising in an S into the back of the head, the face (x, y, radius)
  const keys: [number, number, number][] = [
    [80, 87, 4],
    [91, 85, 10],
    [107, 81, 20],
    [123, 77, 19],
    [133, 71, 13.5],
    [137, 64, 11],
    [143, 58.5, 14.5],
    [150, 60, 11.5],
    [155, 63, 7],
  ];
  const pts: [number, number, number][] = [];
  const cr = (a: number, b: number, c2: number, d: number, t: number) =>
    0.5 * (2 * b + (c2 - a) * t + (2 * a - 5 * b + 4 * c2 - d) * t * t + (3 * b - a - 3 * c2 + d) * t * t * t);
  for (let i = 0; i < keys.length - 1; i++) {
    const [a, b, c2, d] = [keys[Math.max(0, i - 1)], keys[i], keys[i + 1], keys[Math.min(keys.length - 1, i + 2)]];
    for (let j = 0; j < 12; j++) {
      const t = j / 12;
      pts.push([cr(a[0], b[0], c2[0], d[0], t), cr(a[1], b[1], c2[1], d[1], t), cr(a[2], b[2], c2[2], d[2], t)]);
    }
  }
  pts.push(keys[keys.length - 1]);
  const discs = (grow: number) => {
    x.beginPath();
    for (const [px, py, r] of pts) {
      x.moveTo(px + r + grow, py);
      x.arc(px, py, r + grow, 0, TAU);
    }
  };
  // the bill: closed, in profile (its near side only), a little hooked at the tip
  const bill = new Path2D();
  bill.moveTo(150, 57.5);
  bill.quadraticCurveTo(163, 59, 169.5, 65);
  bill.quadraticCurveTo(171.5, 69, 168.5, 71.2);
  bill.quadraticCurveTo(167.5, 69.2, 166, 70.6);
  bill.quadraticCurveTo(159, 71.6, 151, 70);
  bill.closePath();
  // ink first (the body's a size larger, the bill's edge), then the fills over it
  x.fillStyle = INK_G;
  discs(2);
  x.fill();
  x.lineWidth = 4;
  x.strokeStyle = INK_G;
  x.lineJoin = 'round';
  x.stroke(bill);
  const bg = x.createLinearGradient(150, 58, 150, 71);
  bg.addColorStop(0, '#ffd060');
  bg.addColorStop(1, '#f09a1e');
  x.fillStyle = bg;
  x.fill(bill);
  const fg = x.createLinearGradient(0, 46, 0, 106);
  fg.addColorStop(0, '#ffffff');
  fg.addColorStop(0.65, '#f2f4f6');
  fg.addColorStop(1, '#c4ccd6');
  x.fillStyle = fg;
  discs(0);
  x.fill();
  // a soft grey under the breast and down the back (one form, shaded)
  x.save();
  discs(0);
  x.clip();
  const sh = x.createRadialGradient(118, 70, 8, 112, 84, 34);
  sh.addColorStop(0, 'rgba(160,172,186,0)');
  sh.addColorStop(1, 'rgba(160,172,186,0.2)');
  x.fillStyle = sh;
  x.fillRect(70, 40, 100, 70);
  x.restore();
  // the gape (the bill's one line, near side only) and the red spot on the lower mandible
  x.beginPath();
  x.moveTo(153, 65.2);
  x.quadraticCurveTo(160, 66, 167.5, 68);
  ink(1.6);
  x.beginPath();
  x.ellipse(163.5, 68.6, 1.8, 1.3, 0.2, 0, TAU);
  x.fillStyle = '#d8301e';
  x.fill();
  // the eye
  x.beginPath();
  x.arc(147, 56, 3, 0, TAU);
  x.fillStyle = INK_G;
  x.fill();
  x.beginPath();
  x.arc(146, 55, 1, 0, TAU);
  x.fillStyle = '#ffffff';
  x.fill();
  // the golden crust held in the bill's tip
  x.beginPath();
  x.moveTo(164, 70);
  x.lineTo(188, 62);
  x.lineTo(180, 88);
  x.closePath();
  x.fillStyle = '#ffd23f';
  x.fill();
  ink(3);
  x.beginPath();
  x.ellipse(176, 70, 3, 6, 0, 0, TAU);
  x.fillStyle = 'rgba(255,255,255,0.8)';
  x.fill();
  return c;
}

function figures(): Fig[] {
  return [
    { img: litSprite(gullUp()), w: 1.25, ax: 0.51, ay: 0.72 },
    { img: litSprite(pizzaBox(0.3, true)), w: 1.05, ax: 0.5, ay: 0.95 },
    { img: litSprite(heroUp()), w: 0.78, ax: 0.5, ay: 0.77 },
    { img: litSprite(balloon()), w: 0.62, ax: 0.5, ay: 0.66 },
    { img: litSprite(moth()), w: 0.95, ax: 0.5, ay: 0.72 },
  ];
}

/** Arthur's light: the windows' daylight from the left, a warm fill from the lamps above, the belt's bounce. */
const HALL: FootLight = {
  key: { from: [-0.7, -0.6], lit: '#ffffff', shade: '#767490' },
  wash: '#fffcf6',
  bounce: { col: '#c8b8a0', a: 0.2, h: 0.3 },
  rims: [
    { from: [-0.9, -0.3], col: '#fff6e0', a: 0.9, w: 2.6 },
    { from: [0.6, -0.8], col: '#ffd8a0', a: 0.4, w: 1.6 },
  ],
};

interface Parts {
  faces: HTMLCanvasElement[];
  figs: Fig[];
  arthur: LitFoot;
  col: HTMLCanvasElement;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const faces = BOX_COLS.map(boxFace);
  yield;
  const figs: Fig[] = [];
  for (const f of figures()) figs.push(f);
  yield;
  const arthur = legTop(yield* litFootSteps('arthur', pose({ curl: 0.1, wiggle: [0.2, -0.1, 0.15, -0.1, 0.2] }), FOOT_W, { leg: 50, light: HALL }));
  yield;
  const col = legColumn(arthur, { col: '#2a2a3a', a: 0.3 }, 64);
  return (partsC.v = { faces, figs, arthur, col });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** The belt's cleats: ribs across it every 0.3, moving towards us with the boxes. */
function cleats(ctx: Ctx, t: number): void {
  const v = PITCH / BEAT;
  const CL = PITCH / 4;
  const off = (t * v) % CL;
  ctx.save();
  for (let z = ZB - CL + off - CL * Math.ceil((ZB - BZ0) / CL); z < ZB; z += CL) {
    if (z < BZ0 + 0.02) continue;
    const [x0, y] = P3(BU - BW, BY, z);
    const [x1] = P3(BU + BW, BY, z);
    const lw = Math.max(0.4, (0.03 * F) / z);
    ctx.fillStyle = rgba('#9a9ea8', 0.75 * sat(1 - z / 16));
    ctx.fillRect(x0, y - lw, x1 - x0, lw);
    ctx.fillStyle = rgba('#111116', 0.5 * sat(1 - z / 16));
    ctx.fillRect(x0, y, x1 - x0, lw * 0.8);
  }
  ctx.restore();
}

interface BoxState {
  n: number;
  z: number;
  tau: number;
}
/** The boxes on the belt now, far to near: box `n` pops at ZPOP when t = n·BEAT (its figure the n-th of five). */
function boxesAt(t: number): BoxState[] {
  const out: BoxState[] = [];
  const a = t / BEAT;
  for (let n = Math.floor(a) - 2; n <= Math.floor(a) + 9; n++) {
    const tau = (a - n) * BEAT;
    const z = ZPOP - (a - n) * PITCH;
    if (z > ZB + 0.3 || z < BZ0) continue;
    out.push({ n, z, tau });
  }
  return out.sort((p, q) => q.z - p.z);
}

/** The spring's stretch (0 in the box, 1 at full height): out with an overshoot and a wobble, back in at DUCK. */
function springAt(tau: number): number {
  if (tau < 0) return 0;
  const out = 1 - Math.exp(-tau * 5) * Math.cos(tau * 16);
  return out * (1 - ss(DUCK - 0.12, SHUT - 0.04, tau));
}
/** The lid's angle open (radians back from shut). */
const lidAt = (tau: number) => (tau < 0 ? 0 : 2.0 * ss(0, 0.1, tau) * (1 - ss(DUCK + 0.02, SHUT, tau)) + bump(tau, SHUT, SHUT + 0.12) * 0.12);

function box(ctx: Ctx, P: Parts, b: BoxState): void {
  const fi = ((b.n % 5) + 5) % 5;
  const col = BOX_COLS[fi];
  const u0 = BU - BOX / 2;
  const u1 = BU + BOX / 2;
  const zf = b.z - BOX / 2;
  const zb = b.z + BOX / 2;
  const y0 = BY;
  const y1 = BY + BOX;
  // (a little hop on the belt as it pops: the box jumps with the spring's kick)
  const kick = bump(b.tau, 0, 0.18) * 0.04;
  const Y0 = y0 + kick;
  const Y1 = y1 + kick;
  // (fading in out of the hatch's dark)
  const dark = sat((b.z - (ZB - 1.2)) / 1.2);
  const zc = Math.max(zf, 0.35);
  // its shadow on the belt
  const [shx, shy] = P3(BU + 0.05, BY, b.z - 0.05);
  groundShadow(ctx, shx, shy, (BOX * 0.62 * F) / b.z, ((0.05 * F) / b.z) * 1.4, 0.55, '#0a0a10');
  {
    // the tight dark where its foot meets the belt
    const [ax, ay] = P3(u0 - 0.02, BY, zf);
    const [bx] = P3(u1 + 0.04, BY, zf);
    const h = Math.max(1, (0.02 * F) / zf);
    ctx.fillStyle = rgba('#050508', 0.6);
    ctx.fillRect(ax, ay - h * 0.3, bx - ax, h * 1.3);
  }
  // the left side (we're left of it): its colour in the shade, the crank's hub and the crank turning
  poly(ctx, [P3(u0, Y1, zb), P3(u0, Y1, zc), P3(u0, Y0, zc), P3(u0, Y0, zb)]);
  ctx.fillStyle = shade(col, -0.28);
  ctx.fill();
  {
    const zm = Math.max(b.z, 0.6);
    const [hx, hy] = P3(u0 - 0.01, BY + BOX * 0.5 + kick, zm);
    const r = (0.07 * F) / zm;
    const a = (b.tau / BEAT) * TAU * 2;
    ctx.strokeStyle = '#c8ccd4';
    ctx.lineWidth = Math.max(0.6, r * 0.45);
    ctx.lineCap = 'round';
    const ex = hx + Math.cos(a) * r * 2.4 * 0.45;
    const ey = hy + Math.sin(a) * r * 2.4;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.fillStyle = '#f4f0e8';
    ctx.beginPath();
    ctx.arc(ex, ey, r * 0.55, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#9aa0aa';
    ctx.beginPath();
    ctx.arc(hx, hy, r * 0.6, 0, TAU);
    ctx.fill();
  }
  // the top (below the eye, so seen): the open mouth when the lid's up
  const lid = lidAt(b.tau);
  poly(ctx, [P3(u0, Y1, zb), P3(u1, Y1, zb), P3(u1, Y1, zf), P3(u0, Y1, zf)]);
  ctx.fillStyle = lid > 0.05 ? '#1e1418' : shade(col, 0.12);
  ctx.fill();
  // the front
  if (zf > 0.3) {
    const [fx0, fy0] = P3(u0, Y1, zf);
    const [fx1, fy1] = P3(u1, Y0, zf);
    ctx.drawImage(P.faces[fi], fx0, fy0, fx1 - fx0, fy1 - fy0);
    // the tick: stamped on as the lid shuts, green, popping in
    if (b.tau > TICK) {
      const k = b.tau - TICK;
      const s = (1 + bump(k, 0, 0.2) * 0.5) * (fx1 - fx0) * 0.27;
      const cx = fx1 - (fx1 - fx0) * 0.17;
      const cy = fy0 + (fy1 - fy0) * 0.18;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.15);
      ctx.fillStyle = '#2aa64a';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(0.8, s * 0.12);
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.62, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, s * 0.2);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, 0);
      ctx.lineTo(-s * 0.06, s * 0.24);
      ctx.lineTo(s * 0.32, -s * 0.24);
      ctx.stroke();
      if (k < 0.3) glowFast(ctx, 0, 0, s * 1.4, '#80ff90', 0.5 * (1 - k / 0.3));
      ctx.restore();
    }
  }
  // the lid: hinged at the back edge, swinging up and back; its underside when open, its top when nearly shut
  if (lid > 0.01) {
    const ca = Math.cos(lid);
    const sa = Math.sin(lid);
    const fz = zb - BOX * ca;
    const fy = Y1 + BOX * sa;
    poly(ctx, [P3(u0, Y1, zb), P3(u1, Y1, zb), P3(u1, fy, fz), P3(u0, fy, fz)]);
    ctx.fillStyle = lid > 1.2 ? shade(col, -0.2) : shade(col, 0.1);
    ctx.fill();
    ctx.strokeStyle = rgba('#000000', 0.35);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    // its underside's cream lining, a border of its colour round it
    if (lid > 1.2) {
      const m = 0.12;
      const fz2 = zb - BOX * (1 - m) * ca;
      const fy2 = Y1 + BOX * (1 - m) * sa;
      const fz1 = zb - BOX * m * ca;
      const fy1 = Y1 + BOX * m * sa;
      poly(ctx, [P3(u0 + m * BOX, fy1, fz1), P3(u1 - m * BOX, fy1, fz1), P3(u1 - m * BOX, fy2, fz2), P3(u0 + m * BOX, fy2, fz2)]);
      ctx.fillStyle = '#e8dcc0';
      ctx.fill();
    }
  } else {
    // shut: the lid's lip, a lit line along the front top edge
    const [lx0, ly] = P3(u0, Y1, zf);
    const [lx1] = P3(u1, Y1, zf);
    ctx.fillStyle = rgba('#ffffff', 0.35);
    ctx.fillRect(lx0, ly - 0.5, lx1 - lx0, 1);
  }
  // the spring and the figure, out of the mouth
  const ext = springAt(b.tau);
  if (ext > 0.01) {
    const fig = P.figs[fi];
    const [mx, my] = P3(BU, Y1, b.z);
    const sH = (0.58 * ext * F) / b.z;
    const fw = (fig.w * F) / b.z;
    const fh = fw * (fig.img.height / fig.img.width);
    const wob = Math.exp(-b.tau * 3) * Math.sin(b.tau * 13) * 0.3 * (b.tau < DUCK ? 1 : 0);
    const tx = mx + Math.sin(wob) * sH;
    const ty = my - Math.cos(wob) * sH;
    // the coil: a zigzag of bright steel, its dark side behind
    const turns = 7;
    const rr = (0.1 * F) / b.z;
    ctx.lineCap = 'round';
    for (const [c, lw, dx] of [
      ['#3a3e46', 0.05, 0.6],
      ['#e8ecf2', 0.028, -0.2],
    ] as [string, number, number][]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = Math.max(0.8, (lw * F) / b.z);
      ctx.beginPath();
      for (let i = 0; i <= turns * 8; i++) {
        const k = i / (turns * 8);
        const px = lerp(mx, tx, k) + Math.sin(k * turns * TAU) * rr + dx;
        const py = lerp(my, ty, k) + Math.cos(k * turns * TAU) * rr * 0.25;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
    // the figure on top, its anchor on the spring's end, rocking with it, squashing as it lands at the top
    const sq = 1 + Math.exp(-b.tau * 6) * Math.sin(b.tau * 16) * 0.12;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(wob * 0.8);
    ctx.scale(1 / Math.sqrt(sq), sq);
    ctx.drawImage(fig.img, -fw * fig.ax, -fh * fig.ay, fw, fh);
    ctx.restore();
    // the box's front lip over the spring's foot (the mouth's front edge)
    ctx.fillStyle = shade(col, 0.15);
    const [lx0, ly] = P3(u0, Y1, zf);
    const [lx1] = P3(u1, Y1, zf);
    ctx.fillRect(lx0, ly - Math.max(1, (0.03 * F) / zf), lx1 - lx0, Math.max(1, (0.03 * F) / zf));
  }
  // the hatch's dark on it as it comes out
  if (dark > 0) {
    const [ax, ay] = P3(u0 - 0.05, Y1 + 0.1, zf);
    const [bx, by] = P3(u1 + 0.05, Y0 - 0.02, zf);
    ctx.fillStyle = rgba('#16141c', dark * 0.85);
    ctx.fillRect(ax, ay, bx - ax, by - ay);
  }
}

/** Arthur at a beat's time `tau` past the pop: leaning in as it comes, jolting back at the pop, then leaning in to look
 *  and nodding twice, settling. */
function arthurStance(tau: number): { tilt: number; sx: number; sy: number; lift: number } {
  const lean = ss(-0.6, -0.05, tau) * (1 - ss(0, 0.06, tau)) + ss(0.35, 0.6, tau) * (1 - ss(0.84, 0.98, tau));
  const jolt = bump(tau, 0, 0.32);
  const nod = bump(tau, 0.6, 0.76) + bump(tau, 0.78, 0.94);
  const land = bump(tau, 0.3, 0.45);
  return {
    tilt: -lean * 0.2 + jolt * 0.2 - nod * 0.08,
    sx: 1 + land * 0.12 + nod * 0.08 - jolt * 0.06,
    sy: 1 - land * 0.14 - nod * 0.14 + jolt * 0.12,
    lift: jolt * 28,
  };
}

function arthur(ctx: Ctx, P: Parts, t: number): void {
  // (his beat runs from 0.6 s before the pop to 1.0 s after it: every term is at rest at both ends)
  const tau = ((((t + 0.6) % BEAT) + BEAT) % BEAT) - 0.6;
  const st = arthurStance(tau);
  const w = (FOOT_U * F) / ARTHUR_Z;
  const x = sx(ARTHUR_U, ARTHUR_Z);
  const y = sy(BY, ARTHUR_Z);
  const up = Math.min(1, st.lift / 40);
  groundShadow(ctx, x - w * 0.06, y + 1, w * 0.5 * (1 - up * 0.3), Math.max(1.2, w * 0.07), 0.6 * (1 - up * 0.5), '#14141c');
  groundShadow(ctx, x - w * 0.04, y + 1, w * 0.32, Math.max(1, w * 0.035), 0.5 * (1 - up), '#08080c');
  drawLegColumn(ctx, P.arthur, P.col, st, x, y, w, y + 20, FOOT_W);
  drawLitFoot(ctx, P.arthur, st, x, y, w, FOOT_W);
}

/** The tick lamp's depth (on its post at the back of the step). */
const TICK_Z = 5.6;
/** The tick lamp on its post: green as each box is passed. */
function tickLamp(ctx: Ctx, t: number): void {
  const tau = (((t - TICK) % BEAT) + BEAT) % BEAT;
  const on = Math.exp(-tau * 2.5);
  const [x, y] = P3(STEP_U0 + 0.2, BY + 0.98, TICK_Z);
  const r = (0.11 * F) / TICK_Z;
  ctx.fillStyle = on > 0.05 ? `rgb(${Math.round(60 + 100 * on)}, ${Math.round(140 + 115 * on)}, ${Math.round(70 + 80 * on)})` : '#2a5a32';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.6);
  ctx.fillRect(x - r * 0.45, y - r * 0.5, r * 0.4, r * 0.3);
  if (on > 0.02) glowFast(ctx, x, y, r * 7, '#70ff80', 0.7 * on);
}

/** The lamps over the belt: enamel domes on their cables, their bulbs' glow, a slow sway. */
function lamps(ctx: Ctx, t: number): void {
  const cols = ['#e8402a', '#f2b81e', '#2a7ad8'];
  for (let i = 4; i >= 0; i--) {
    const z = 2.6 + i * 2.4;
    const sw = Math.sin((t / LOOP) * TAU + i * 1.3) * 0.03;
    const [cx, cy0] = P3(LAMP_U, CEIL - 0.75, z);
    const [lx, ly] = P3(LAMP_U + sw, CEIL - 1.35, z);
    const r = (0.26 * F) / z;
    ctx.strokeStyle = '#2a2a30';
    ctx.lineWidth = Math.max(0.5, (0.015 * F) / z);
    ctx.beginPath();
    ctx.moveTo(cx, cy0);
    ctx.lineTo(lx, ly - r * 0.6);
    ctx.stroke();
    // the dome
    const col = cols[i % 3];
    ctx.beginPath();
    ctx.moveTo(lx - r, ly);
    ctx.quadraticCurveTo(lx - r * 0.9, ly - r * 0.75, lx, ly - r * 0.75);
    ctx.quadraticCurveTo(lx + r * 0.9, ly - r * 0.75, lx + r, ly);
    ctx.closePath();
    const g = ctx.createLinearGradient(lx - r, 0, lx + r, 0);
    g.addColorStop(0, shade(col, 0.35));
    g.addColorStop(0.5, col);
    g.addColorStop(1, shade(col, -0.35));
    ctx.fillStyle = g;
    ctx.fill();
    // its rim and the bulb under it
    ctx.fillStyle = '#fff4d0';
    ctx.beginPath();
    ctx.ellipse(lx, ly, r, r * 0.18, 0, 0, TAU);
    ctx.fill();
    glowFast(ctx, lx, ly + r * 0.2, r * 3, '#ffe0a0', 0.35);
  }
}

/** Dust in the sun's shafts: motes drifting through, each a whole number of trips a loop. */
function motes(ctx: Ctx, t: number): void {
  for (let i = 0; i < 26; i++) {
    const k = ((t / LOOP) * (1 + (i % 2)) + hash(i * 3.3)) % 1;
    const z = 2.5 + hash(i * 5.1) * 9;
    const u = -2.4 + hash(i * 7.7) * 4 + k * 0.8;
    const y = 0.2 + hash(i * 9.1) * 2.2 - k * 0.6;
    const lit = sunlit([u, y, z]);
    if (lit < 0.3) continue;
    const [x, yy] = P3(u, y, z);
    const a = Math.sin(k * Math.PI) * 0.7 * lit;
    ctx.fillStyle = rgba('#fffaf0', a);
    const s = Math.max(0.7, 6 / z);
    ctx.fillRect(x - s / 2, yy - s / 2, s, s);
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  lamps(ctx, t);
  signBulbs(ctx, t);
  cleats(ctx, t);
  const bs = boxesAt(t);
  // far to near; the tick lamp (on its post at the back of the step) and Arthur in among them by their depth, so a
  // box's figure near us is in front of the lamp
  let drawn = false;
  let lamp = false;
  for (const b of bs) {
    if (!lamp && b.z < TICK_Z) {
      tickLamp(ctx, t);
      lamp = true;
    }
    if (!drawn && b.z < ARTHUR_Z) {
      arthur(ctx, P, t);
      drawn = true;
    }
    box(ctx, P, b);
  }
  if (!lamp) tickLamp(ctx, t);
  if (!drawn) arthur(ctx, P, t);
  motes(ctx, t);
}

/** The still: the seagull just out of its box, wobbling, Arthur jolted back. */
const STILL_T = 0.3;

export const EVENTHORIZON_CARD: CardSceneSpec = {
  id: 'eventhorizon',
  frame: 'window',
  motion: 'moving',
  focus: { x: 330, y: 130, r: 110 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fffaf0', 0.03, { warm: '#ffd8a0', cool: '#5a8ab8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.22, '#141018', 0.5),
};

registerCardScene(EVENTHORIZON_CARD, (k) => {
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
