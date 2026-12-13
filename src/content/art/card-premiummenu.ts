// Premium Menu's card (Epic: a window, always moving): the jeweller's (the Epic gate, PM2). Inside a jeweller's
// window on a rainy night, low on the display's velvet, looking out through the glass: three menu cards stand on
// little turntables on the midnight velvet, each under its own spotlight, turning slowly like diamonds, a price tag on
// a thread by each with a big number on it; beyond the glass the street at night in the rain (the closed shops
// across the way, a lit window or two upstairs, a street lamp), the pavement outside wet and holding all of it, and
// the window's own light spilt out across it.
// Pedicure Patty has stopped outside: up on her toes, pressed to the glass, her toes squashed flat on it and a fog
// of her breath round them; each card turns to face her and glints, white, twice; she presses closer at each glint
// and the fog blooms, then she sinks back a little to look again.
//
// Far to near: the street (one ray cast: the facades across the way from their painted elevation, the road and
// pavements, the lamp's and the window's light on them, the wet ground holding the street and the sky), the glass's
// raindrops, the velvet and the turntables' plinths: painted once. Live: the rain, the ripples, the drips, the
// spotlights' beams, the cards, their glints, Patty and her reflection, the fog on the glass.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { type R, glowFast, groundShadow } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { fbm, pose, vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('premiummenu');

const W = 560;
const H = 300;
/** A card turns once a loop; three cards a third of a turn apart, so one faces out every third of the loop. */
const LOOP = 9;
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

// ——— the camera: low in the window, the eye at the origin ———

const F = 320;
const VX = 280;
const HZ = 150;
const sx = (u: number, z: number) => VX + (u * F) / z;
const sy = (y: number, z: number) => HZ - (y * F) / z;

/** The glass (z), the velvet's top, the pavement outside, the kerb, the road, the far kerb, the facades across. */
const GZ = 1.9;
const VEL = -0.55;
const PAVE = -0.9;
const KERB_Z = 5.2;
const ROAD = -1.02;
const FAR_Z = 11.6;
const FACADE = 13;

/** The street lamp outside on the left (its head), and the window's light spilling out. */
const LAMP: V3 = [-2.6, 2.1, 4.6];

// ——— the street, painted: the facades across the way ———

interface Elev {
  data: Uint8ClampedArray;
  w: number;
  h: number;
  k: number;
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

/** The facades across the street, from u -12 to 12, the pavement up 8: shuttered shops at the bottom (a closed
 *  café's dark glass, a florist's shutter), upper floors' sash windows mostly dark, two or three lit warm, a curtain
 *  half drawn, stone and brick fronts, a cornice. Night colours. */
function facades(k: number): Elev {
  const w = 24;
  const h = 8;
  const [c, x] = makeCanvas(w * k, h * k);
  x.scale(k, k);
  const fy = (y: number) => h - y;
  const fronts = [
    { u0: 0, u1: 4.2, col: '#3a3440' },
    { u0: 4.2, u1: 8.6, col: '#4a3a34' },
    { u0: 8.6, u1: 12.4, col: '#34383e' },
    { u0: 12.4, u1: 16.6, col: '#463a3e' },
    { u0: 16.6, u1: 20.4, col: '#3a3a36' },
    { u0: 20.4, u1: 24, col: '#40343a' },
  ];
  for (const [i, f] of fronts.entries()) {
    x.fillStyle = f.col;
    x.fillRect(f.u0, 0, f.u1 - f.u0, h);
    // courses
    for (let y = 0; y < h; y += 0.14) {
      x.fillStyle = rgba('#000000', 0.12);
      x.fillRect(f.u0, y, f.u1 - f.u0, 0.012);
    }
    // the shop: a shutter or dark glass, its fascia
    x.fillStyle = '#1a181e';
    x.fillRect(f.u0 + 0.2, fy(2.2), f.u1 - f.u0 - 0.4, 2.2);
    if (i === 2 || i === 5) {
      // a café still open: its warm room through the glass, a striped blind, its lit sign
      const g = x.createLinearGradient(0, fy(2), 0, fy(0));
      g.addColorStop(0, '#ffd890');
      g.addColorStop(1, '#c86a2a');
      x.fillStyle = g;
      x.fillRect(f.u0 + 0.35, fy(2.0), f.u1 - f.u0 - 0.7, 1.9);
      x.fillStyle = rgba('#3a1a10', 0.5);
      for (let k = 0; k < 6; k++) x.fillRect(f.u0 + 0.6 + k * 0.55, fy(1.0), 0.3, 0.8);
      x.fillStyle = '#e8f0ff';
      x.fillRect(f.u0 + 0.8, fy(2.55), f.u1 - f.u0 - 1.6, 0.22);
    } else if (i % 2) {
      for (let y = 0.1; y < 2.1; y += 0.08) {
        x.fillStyle = rgba('#8a8a94', 0.25);
        x.fillRect(f.u0 + 0.3, fy(y), f.u1 - f.u0 - 0.6, 0.03);
      }
    } else {
      const g = x.createLinearGradient(0, fy(2), 0, fy(0));
      g.addColorStop(0, '#22283a');
      g.addColorStop(1, '#14141c');
      x.fillStyle = g;
      x.fillRect(f.u0 + 0.35, fy(2.0), f.u1 - f.u0 - 0.7, 1.9);
    }
    x.fillStyle = shade(f.col, -0.25);
    x.fillRect(f.u0 + 0.1, fy(2.65), f.u1 - f.u0 - 0.2, 0.42);
    // upper floors
    for (let fl = 0; fl < 3; fl++) {
      const y0 = 3.1 + fl * 1.6;
      const n = Math.max(2, Math.round((f.u1 - f.u0) / 1.4));
      for (let j = 0; j < n; j++) {
        const wx = f.u0 + ((j + 0.5) * (f.u1 - f.u0)) / n - 0.3;
        const lit = hash(i * 17 + fl * 5 + j) > 0.68;
        x.fillStyle = '#c8bca8';
        x.globalAlpha = 0.35;
        x.fillRect(wx - 0.06, fy(y0), 0.72, 0.06);
        x.globalAlpha = 1;
        const g = x.createLinearGradient(0, fy(y0 + 1.0), 0, fy(y0));
        if (lit) {
          g.addColorStop(0, '#ffd8a0');
          g.addColorStop(1, '#d88a4a');
        } else {
          g.addColorStop(0, '#2a3248');
          g.addColorStop(1, '#14161e');
        }
        x.fillStyle = g;
        x.fillRect(wx, fy(y0 + 1.0), 0.6, 1.0);
        if (lit && hash(i + fl + j * 3) > 0.4) {
          x.fillStyle = rgba('#8a2a2a', 0.7);
          x.fillRect(wx, fy(y0 + 1.0), 0.22, 1.0);
        }
        x.fillStyle = rgba('#000000', 0.5);
        x.fillRect(wx + 0.28, fy(y0 + 1.0), 0.04, 1.0);
      }
    }
    // the cornice
    x.fillStyle = rgba('#ffffff', 0.06);
    x.fillRect(f.u0, fy(7.7), f.u1 - f.u0, 0.12);
  }
  return { data: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, k };
}

// ——— the ray cast ———

interface Hit {
  kind: 'pave' | 'kerb' | 'road' | 'farpave' | 'facade' | 'sky';
  p: V3;
}

function cast(o: V3, d: V3): Hit {
  let bt = 1e9;
  let kind = 'sky' as Hit['kind'];
  const take = (t: number, k: Hit['kind']) => {
    if (t > 1e-4 && t < bt) {
      bt = t;
      kind = k;
    }
  };
  const at = (t: number): V3 => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
  if (d[1] < 0) {
    const t1 = (PAVE - o[1]) / d[1];
    const p1 = at(t1);
    if (p1[2] >= GZ - 0.01 && p1[2] < KERB_Z) take(t1, 'pave');
    if (p1[2] >= FAR_Z && p1[2] < FACADE) take(t1, 'farpave');
    const t2 = (ROAD - o[1]) / d[1];
    const p2 = at(t2);
    if (p2[2] >= KERB_Z && p2[2] < FAR_Z) take(t2, 'road');
  }
  if (d[2] > 0) {
    // the kerbs' faces
    const tk = (KERB_Z - o[2]) / d[2];
    const pk = at(tk);
    if (pk[1] <= PAVE && pk[1] >= ROAD) take(tk, 'kerb');
    const tf = (FAR_Z - o[2]) / d[2];
    const pf = at(tf);
    if (pf[1] <= PAVE && pf[1] >= ROAD) take(tf, 'kerb');
    const t = (FACADE - o[2]) / d[2];
    const p = at(t);
    if (p[1] >= PAVE && p[1] < PAVE + 8) take(t, 'facade');
  }
  return { kind, p: at(bt) };
}

/** The night sky over the roofs: low cloud lit orange-grey by the town. */
function sky(d: V3): V3 {
  const n = Math.hypot(...d);
  const e = d[1] / n;
  const cl = fbm(d[0] / n * 4 + 3, e * 6, 4, 5);
  return mixV([40, 36, 52], [22, 22, 34], sat(e * 2)).map((v, i) => v + (cl - 0.5) * [26, 20, 18][i]) as V3;
}

/** The light falling on a point on the ground: the lamp's (warm, falling off), the window's spill (cool white, a pool
 *  out in front of the glass), the town's dim glow. */
function lightAt(p: V3): V3 {
  const lx = p[0] - LAMP[0];
  const lz = p[2] - LAMP[2];
  const ld = lx * lx + lz * lz + (LAMP[1] - p[1]) ** 2;
  const lamp = 3.2 / ld;
  const spill = Math.exp(-(((p[2] - GZ) / 2.0) ** 2)) * sat(1 - Math.abs(p[0]) / 3.6) * 1.9;
  return [0.22 + lamp * 1.0 + spill * 1.0, 0.22 + lamp * 0.78 + spill * 0.98, 0.3 + lamp * 0.5 + spill * 1.0];
}

function shadeHit(h: Hit, d: V3, E: Elev): V3 {
  const [x, y, z] = h.p;
  let col: V3;
  switch (h.kind) {
    case 'sky':
      return sky(d);
    case 'facade': {
      col = sample(E, x + 12, PAVE + 8 - y);
      // the lamp's light up the fronts, low
      const l = 2.2 / ((x - LAMP[0]) ** 2 + (y - LAMP[1]) ** 2 + (FACADE - LAMP[2]) ** 2);
      col = [col[0] * (1 + l * 1.4), col[1] * (1 + l * 1.1), col[2] * (1 + l * 0.7)];
      break;
    }
    case 'pave':
    case 'farpave': {
      const n = fbm(x * 2, z * 2, 3, 4) - 0.5;
      const jx = Math.abs(((x + 20) / 0.9) % 1 - 0.5) > 0.47 ? 1 : 0;
      const jz = Math.abs(((z + 20) / 0.9) % 1 - 0.5) > 0.47 ? 1 : 0;
      col = [96 + n * 20, 94 + n * 18, 100 + n * 18];
      col = mixV(col, [50, 48, 54], Math.max(jx, jz) * 0.5);
      const l = lightAt(h.p);
      col = [col[0] * l[0], col[1] * l[1], col[2] * l[2]];
      break;
    }
    case 'kerb':
      col = mixV([120, 118, 120], [70, 68, 72], 0.4);
      col = [col[0] * 0.6, col[1] * 0.6, col[2] * 0.7];
      break;
    default: {
      const n = fbm(x * 3, z * 1.5, 4, 9) - 0.5;
      col = [44 + n * 14, 44 + n * 12, 50 + n * 12];
      // a white line along the far side
      if (Math.abs(z - (FAR_Z - 0.4)) < 0.05) col = [150, 150, 146];
      const l = lightAt(h.p);
      col = [col[0] * l[0], col[1] * l[1], col[2] * l[2]];
    }
  }
  // the rain's haze
  const dist = Math.hypot(...h.p);
  return mixV(col, [52, 50, 66], (1 - Math.exp(-dist / 22)) * 0.5);
}

function streetPx(px: number, py: number, E: Elev): V3 {
  const d: V3 = [(px - VX) / F, (HZ - py) / F, 1];
  const h = cast([0, 0, 0], d);
  let col = shadeHit(h, d, E);
  if (h.kind === 'pave' || h.kind === 'road' || h.kind === 'farpave') {
    // wet: puddles in the dips hold the street like a mirror, the rest a dull sheen
    const [x, , z] = h.p;
    const wet = 0.62 + 0.38 * ss(0.45, 0.55, fbm(x * 0.8 + 5, z * 0.6, 3, 13));
    const wob = (vnoise(x * 8, z * 3, 7) - 0.5) * 0.03 * (1.3 - wet);
    const r: V3 = [d[0] + wob, -d[1], d[2]];
    const rh = cast(h.p, r);
    let refl = shadeHit(rh, r, E);
    // the lamp's head in it, a long streak
    const lampDir = [LAMP[0] - h.p[0], LAMP[1] - h.p[1], LAMP[2] - h.p[2]];
    const ln = Math.hypot(...lampDir);
    const rn = Math.hypot(...r);
    const cos = (r[0] * lampDir[0] + r[1] * lampDir[1] + r[2] * lampDir[2]) / (ln * rn);
    const glint = Math.max(0, cos) ** 400 * 2.2;
    refl = [refl[0] + 255 * glint, refl[1] + 200 * glint, refl[2] + 120 * glint];
    const cosT = -d[1] / Math.hypot(...d);
    const fres = 0.3 + 0.7 * (1 - cosT) ** 5;
    const k = wet * (0.4 + fres * 0.6);
    col = mixV([col[0] * (1 - wet * 0.4), col[1] * (1 - wet * 0.4), col[2] * (1 - wet * 0.35)], refl, k);
  }
  return col;
}

function street(ctx: Ctx): void {
  const E = facades(24);
  const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  const PW = Math.round(W * k);
  const PH = Math.round(H * k);
  const [c, cx] = makeCanvas(PW, PH);
  const img = cx.createImageData(PW, PH);
  for (let j = 0; j < PH; j++)
    for (let i = 0; i < PW; i++) {
      const y = (j + 0.5) / k;
      const fine = Math.abs(y - HZ) < 30;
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
}

/** The street lamp: its post down to the pavement, its lantern, its glow in the rain. */
function lamp(ctx: Ctx): void {
  const [x, y] = [sx(LAMP[0], LAMP[2]), sy(LAMP[1], LAMP[2])];
  const [, yb] = [0, sy(PAVE, LAMP[2])];
  const pw = (0.06 * F) / LAMP[2];
  ctx.fillStyle = '#16161c';
  ctx.fillRect(x - pw / 2, y + 6, pw, yb - y - 6);
  ctx.fillRect(x - pw * 1.6, yb - 4, pw * 3.2, 4);
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 6);
  ctx.lineTo(x + 9, y - 6);
  ctx.lineTo(x + 6, y + 8);
  ctx.lineTo(x - 6, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe2b0';
  ctx.fillRect(x - 5, y - 3, 10, 9);
  glowFast(ctx, x, y + 2, 70, '#ffc880', 0.35);
  glowFast(ctx, x, y + 2, 22, '#fff0d0', 0.7);
}

// ——— the window: the glass's drops, the velvet, the plinths ———

/** Raindrops on the outside of the glass: beads that hold the light (bright on top, dark under), a few long runs. */
function drops(ctx: Ctx, r: R): void {
  for (let i = 0; i < 130; i++) {
    const x = r() * W;
    const y = r() * 250;
    const s = 0.8 + r() ** 3 * 3;
    ctx.fillStyle = rgba('#0a0a14', 0.25);
    ctx.beginPath();
    ctx.ellipse(x + s * 0.2, y + s * 0.3, s, s * 1.1, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#c8d0e8', 0.25);
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 1.1, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.7);
    ctx.fillRect(x - s * 0.4, y - s * 0.6, Math.max(0.6, s * 0.45), Math.max(0.6, s * 0.35));
  }
  // runs: a drop that's slid down, its trail
  for (let i = 0; i < 9; i++) {
    const x = r() * W;
    const y0 = r() * 120;
    const len = 30 + r() * 80;
    ctx.strokeStyle = rgba('#d8e0f0', 0.14);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.bezierCurveTo(x + 2, y0 + len * 0.3, x - 2, y0 + len * 0.6, x + 1, y0 + len);
    ctx.stroke();
  }
}

/** The glass itself: its faint sheen. */
function glass(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, rgba('#ffffff', 0.05));
  g.addColorStop(0.35, rgba('#ffffff', 0));
  g.addColorStop(0.6, rgba('#ffffff', 0.03));
  g.addColorStop(1, rgba('#ffffff', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** The velvet: the display's floor, midnight blue, from under us to the glass; its pile catching the spots in soft
 *  sheens, its folds; the brass strip along its front at the glass. */
function velvet(ctx: Ctx, r: R): void {
  const yg = sy(VEL, GZ);
  const g = ctx.createLinearGradient(0, yg, 0, H);
  g.addColorStop(0, '#1e2448');
  g.addColorStop(0.5, '#141834');
  g.addColorStop(1, '#0a0c1e');
  ctx.fillStyle = g;
  ctx.fillRect(0, yg, W, H - yg);
  // the pile: fine soft noise, folds running towards the glass
  for (let i = 0; i < 1400; i++) {
    const x = r() * W;
    const y = yg + r() * (H - yg);
    ctx.fillStyle = rgba(r() > 0.5 ? '#3a4a8a' : '#05060e', 0.12);
    ctx.fillRect(x, y, 1.2, 1.2);
  }
  for (let i = 0; i < 7; i++) {
    const x0 = (i + 0.5) * (W / 7);
    const gg = ctx.createLinearGradient(x0 - 30, 0, x0 + 30, 0);
    gg.addColorStop(0, rgba('#000000', 0));
    gg.addColorStop(0.5, rgba('#5a6ab8', 0.1));
    gg.addColorStop(1, rgba('#000000', 0));
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.moveTo(x0 - 6, yg);
    ctx.lineTo(x0 + 6, yg);
    ctx.lineTo(VX + (x0 - VX) * 2.4 + 40, H);
    ctx.lineTo(VX + (x0 - VX) * 2.4 - 40, H);
    ctx.closePath();
    ctx.fill();
  }
  // the brass strip at the glass, its shine
  ctx.fillStyle = '#8a6a2a';
  ctx.fillRect(0, yg - 2, W, 3);
  ctx.fillStyle = rgba('#fff0c8', 0.55);
  ctx.fillRect(0, yg - 2, W, 0.8);
}

/** The cards' stands: each a little black lacquer turntable on the velvet, a pool of its spot's light round it. */
interface Stand {
  u: number;
  z: number;
  h: number;
  ph: number;
  price: string;
}
const STANDS: Stand[] = [
  { u: -0.5, z: 1.1, h: 0.5, ph: 0, price: '4,800' },
  { u: 0.04, z: 1.55, h: 0.36, ph: 1 / 3, price: '12,500' },
  { u: 0.42, z: 1.15, h: 0.46, ph: 2 / 3, price: '950' },
];

function plinths(ctx: Ctx): void {
  for (const s of STANDS) {
    const x = sx(s.u, s.z);
    const y = sy(VEL, s.z);
    const rx = (0.17 * F) / s.z;
    // the spot's pool on the velvet
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y + 2, 0, x, y + 2, rx * 2.4);
    g.addColorStop(0, rgba('#c8d0ff', 0.28));
    g.addColorStop(1, rgba('#c8d0ff', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y + 2, rx * 2.4, rx * 0.7, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    groundShadow(ctx, x, y + 2, rx * 1.1, rx * 0.3, 0.6, '#02020a');
    // the turntable: a lacquered black drum, its top's rim shining
    const th = rx * 0.3;
    ctx.fillStyle = '#0c0c12';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.26, 0, 0, Math.PI);
    ctx.lineTo(x - rx, y - th);
    ctx.ellipse(x, y - th, rx, rx * 0.26, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    const sg = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
    sg.addColorStop(0, rgba('#ffffff', 0.05));
    sg.addColorStop(0.35, rgba('#ffffff', 0.35));
    sg.addColorStop(0.5, rgba('#ffffff', 0.05));
    sg.addColorStop(1, rgba('#ffffff', 0.12));
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.fillStyle = '#1a1a24';
    ctx.beginPath();
    ctx.ellipse(x, y - th, rx, rx * 0.26, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#e8ecff', 0.6);
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
}

/** The window's frame round the glass, from inside: dark polished mahogany posts at the sides with a brass bead, the
 *  head across the top, the spots' cans' reflections faint in the glass. */
function frame(ctx: Ctx): void {
  for (const [x0, x1, s] of [
    [0, 16, 1],
    [W - 16, W, -1],
  ] as [number, number, number][]) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, s > 0 ? '#1a0c0a' : '#4a2418');
    g.addColorStop(1, s > 0 ? '#4a2418' : '#1a0c0a');
    ctx.fillStyle = g;
    ctx.fillRect(x0, 0, x1 - x0, H);
    ctx.fillStyle = '#b8903a';
    ctx.fillRect(s > 0 ? x1 - 2 : x0, 0, 2, H);
    ctx.fillStyle = rgba('#fff0c0', 0.6);
    ctx.fillRect(s > 0 ? x1 - 1.5 : x0 + 0.5, 0, 0.6, H);
  }
  const g = ctx.createLinearGradient(0, 0, 0, 12);
  g.addColorStop(0, '#1a0c0a');
  g.addColorStop(1, '#3a1c12');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 12);
  ctx.fillStyle = '#b8903a';
  ctx.fillRect(0, 11, W, 2);
  // the spots' cans held faintly in the glass
  for (const s of STANDS) {
    const x = sx(s.u + 0.15, s.z * 1.2);
    glowFast(ctx, x, 24, 10, '#e8eeff', 0.25);
  }
}

function world(ctx: Ctx, r: R): void {
  street(ctx);
  lamp(ctx);
  drops(ctx, r);
  glass(ctx);
  velvet(ctx, r);
  plinths(ctx);
  frame(ctx);
}

// ——— the parts: the menu card's faces, its tag, Patty ———

/** A menu card's face (printed both sides): midnight lacquer, a fine silver border, PREMIUM over MENU in silver
 *  capitals, a pizza drawn in fine line in the middle with a diamond over it, a row of dots. */
function cardFace(): HTMLCanvasElement {
  const Wc = 120;
  const Hc = 170;
  const [c, x] = makeCanvas(Wc, Hc);
  const g = x.createLinearGradient(0, 0, Wc, Hc);
  g.addColorStop(0, '#3a2a6a');
  g.addColorStop(0.5, '#1e1440');
  g.addColorStop(1, '#120c28');
  x.fillStyle = g;
  x.beginPath();
  x.roundRect(0, 0, Wc, Hc, 6);
  x.fill();
  x.strokeStyle = '#e8ecf8';
  x.lineWidth = 2;
  x.beginPath();
  x.roundRect(6, 6, Wc - 12, Hc - 12, 4);
  x.stroke();
  x.lineWidth = 0.8;
  x.beginPath();
  x.roundRect(10, 10, Wc - 20, Hc - 20, 3);
  x.stroke();
  x.fillStyle = '#eef0fa';
  x.textAlign = 'center';
  x.font = 'bold 15px Georgia, "Times New Roman", serif';
  x.fillText('PREMIUM', Wc / 2, 34);
  x.font = 'bold 24px Georgia, "Times New Roman", serif';
  x.fillText('MENU', Wc / 2, 58);
  // the pizza in fine line, a diamond over it
  const cx = Wc / 2;
  const cy = 108;
  x.strokeStyle = '#e8ecf8';
  x.lineWidth = 1.4;
  x.beginPath();
  x.arc(cx, cy, 24, 0, TAU);
  x.stroke();
  x.beginPath();
  x.arc(cx, cy, 19, 0, TAU);
  x.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    x.beginPath();
    x.moveTo(cx + Math.cos(a) * 19, cy + Math.sin(a) * 19);
    x.lineTo(cx - Math.cos(a) * 19, cy - Math.sin(a) * 19);
    x.stroke();
  }
  // the diamond
  x.fillStyle = '#ffffff';
  x.beginPath();
  x.moveTo(cx - 12, cy - 30);
  x.lineTo(cx + 12, cy - 30);
  x.lineTo(cx + 18, cy - 24);
  x.lineTo(cx, cy - 6);
  x.lineTo(cx - 18, cy - 24);
  x.closePath();
  x.fill();
  x.strokeStyle = '#8a9ad8';
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(cx - 18, cy - 24);
  x.lineTo(cx + 18, cy - 24);
  x.moveTo(cx - 6, cy - 30);
  x.lineTo(cx - 9, cy - 24);
  x.lineTo(cx, cy - 6);
  x.lineTo(cx + 9, cy - 24);
  x.lineTo(cx + 6, cy - 30);
  x.stroke();
  for (let i = 0; i < 5; i++) {
    x.fillStyle = '#e8ecf8';
    x.beginPath();
    x.arc(cx - 24 + i * 12, 148, 1.6, 0, TAU);
    x.fill();
  }
  return c;
}

/** A price tag: a white card tag with a reinforced hole, a big black number, "tips" under it. */
function tagArt(price: string): HTMLCanvasElement {
  const [c, x] = makeCanvas(110, 56);
  x.fillStyle = '#f8f4ea';
  x.beginPath();
  x.moveTo(16, 2);
  x.lineTo(108, 2);
  x.lineTo(108, 54);
  x.lineTo(16, 54);
  x.lineTo(2, 28);
  x.closePath();
  x.fill();
  x.strokeStyle = '#b8b0a0';
  x.lineWidth = 1.2;
  x.stroke();
  x.fillStyle = '#c8c0b0';
  x.beginPath();
  x.arc(14, 28, 4.5, 0, TAU);
  x.fill();
  x.fillStyle = '#1a1414';
  x.beginPath();
  x.arc(14, 28, 2.5, 0, TAU);
  x.fill();
  x.fillStyle = '#141018';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = `bold ${price.length > 4 ? 26 : 30}px "Lilita One", sans-serif`;
  x.fillText(price, 63, 25);
  x.font = 'bold 11px "Lilita One", sans-serif';
  x.fillStyle = '#6a6070';
  x.fillText('TIPS', 63, 45);
  return c;
}

/** Patty's light: the window's white light on her from in front and below, the lamp's warm rim from the left, the
 *  night's blue on her far side. */
const WINDOW_LIGHT: FootLight = {
  key: { from: [0.1, 0.3], lit: '#ffffff', shade: '#5e5c7c' },
  wash: '#eef0ff',
  bounce: { col: '#8a90c8', a: 0.25, h: 0.35 },
  rims: [
    { from: [-1, -0.4], col: '#ffc880', a: 0.8, w: 2.4 },
    { from: [0.9, -0.3], col: '#8aa0e8', a: 0.45, w: 1.8 },
  ],
};

interface Parts {
  front: HTMLCanvasElement;
  tags: HTMLCanvasElement[];
  patty: LitFoot;
  col: HTMLCanvasElement;
}

const PATTY_W = 150;
const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const front = cardFace();
  const tags = STANDS.map((s) => tagArt(s.price));
  yield;
  const patty = legTop(yield* litFootSteps('patty', pose({ curl: 0.05, wiggle: [0.1, -0.05, 0.1, -0.05, 0.1] }), PATTY_W, { leg: 50, light: WINDOW_LIGHT }));
  yield;
  const col = legColumn(patty, { col: '#0a0a18', a: 0.55 }, 64);
  return (partsC.v = { front, tags, patty, col });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** A card's turn at `t` (radians; 0 and π face us and the glass, each side printed), lingering a little face-on. */
function turnOf(s: Stand, t: number): number {
  const k = ((t / LOOP + s.ph) % 1 + 1) % 1;
  // eased: lingers face-out (k near 0.5) and face-in (k near 0)
  return (k + Math.sin(k * TAU * 2) * 0.05) * TAU;
}

/** The glints: when a card faces the glass (its face to Patty) it flashes twice, white. Returns 0…1 for each. */
function glintsOf(s: Stand, t: number): [number, number] {
  const k = ((t / LOOP + s.ph) % 1 + 1) % 1;
  // (square on at k 0 and ½: each face in turn)
  const d = (((k * 2) % 1) + 0.5) % 1 - 0.5;
  return [bump(d, -0.07, 0.02), bump(d, 0.04, 0.13)];
}

/** A card on its stand: turning on its upright axis (squeezed by the cosine, its edge showing as it goes thin), its
 *  spot's light on it, its glints, its tag on a thread. */
function menuCard(ctx: Ctx, P: Parts, s: Stand, i: number, t: number, still?: number): void {
  const a = still ?? turnOf(s, t);
  const c = Math.cos(a);
  const x = sx(s.u, s.z);
  const yb = sy(VEL, s.z) - (0.05 * F) / s.z;
  const hh = (s.h * F) / s.z;
  const ww = hh * (120 / 170);
  // the tag first, hanging from the turntable's edge on its thread, a little sway
  const tg = P.tags[i];
  const sway = Math.sin((t / LOOP) * TAU * 2 + i) * 0.08;
  const tx = x + ww * 0.75;
  const ty = yb - hh * 0.12;
  const tw = ww * 0.95;
  const th = tw * (56 / 110);
  ctx.strokeStyle = rgba('#e8e0c8', 0.7);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(x + ww * 0.3, yb - hh * 0.55);
  ctx.quadraticCurveTo(tx - tw * 0.2, ty - th * 0.6, tx - tw * 0.38, ty);
  ctx.stroke();
  ctx.save();
  ctx.translate(tx, ty);
  ctx.rotate(0.12 + sway);
  ctx.fillStyle = rgba('#000000', 0.35);
  ctx.fillRect(-tw * 0.45 + 2, -th / 2 + 3, tw, th);
  ctx.drawImage(tg, -tw * 0.45, -th / 2, tw, th);
  ctx.restore();
  // the card (printed both sides), a thin bright edge as it turns side-on
  const face = P.front;
  const w = Math.max(3, ww * Math.abs(c));
  ctx.save();
  ctx.translate(x, yb);
  // its shadow on the turntable
  ctx.fillStyle = rgba('#000000', 0.4);
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.55 + 2, 2, 0, 0, TAU);
  ctx.fill();
  ctx.drawImage(face, -w / 2, -hh, w, hh);
  // its spot's light: brighter on the side turned to it, a sheen sweeping as it turns
  const sheen = Math.sin(a * 2) * 0.5 + 0.5;
  const g = ctx.createLinearGradient(-w / 2, -hh, w / 2, 0);
  g.addColorStop(0, rgba('#ffffff', 0.25 * sheen));
  g.addColorStop(0.5, rgba('#ffffff', 0.04));
  g.addColorStop(1, rgba('#000000', 0.25));
  ctx.fillStyle = g;
  ctx.fillRect(-w / 2, -hh, w, hh);
  // the edge: a white line when it's near side-on
  // its edge as it goes side-on: the card's thickness, lacquer with a silver lit edge
  const edge = sat(1 - Math.abs(c) * 5);
  if (edge > 0) {
    const tw = Math.max(3.5, hh * 0.05);
    ctx.globalAlpha = edge;
    ctx.fillStyle = '#2a1e50';
    ctx.fillRect(-tw / 2, -hh, tw, hh);
    ctx.fillStyle = rgba('#e8ecff', 0.7);
    ctx.fillRect(-tw / 2, -hh, tw * 0.35, hh);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // the glints as it faces the glass: white four-point stars at its top corner, then its bottom corner
  const [g1, g2] = glintsOf(s, t);
  for (const [gv, gx, gy] of [
    [g1, x - w * 0.42, yb - hh * 0.95],
    [g2, x + w * 0.4, yb - hh * 0.12],
  ] as [number, number, number][]) {
    if (gv <= 0) continue;
    star(ctx, gx, gy, (10 + 18 * gv) * (F / s.z / 220), gv);
    glowFast(ctx, gx, gy, ((34 * F) / s.z / 220) * (i === 1 ? 0.8 : 1.4), '#f0f4ff', 0.18 * gv);
  }
}

/** A white four-point glint, its glow. */
function star(ctx: Ctx, x: number, y: number, r: number, a: number): void {
  glowFast(ctx, x, y, r * 2.2, '#e8f0ff', 0.6 * a);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.2);
  ctx.fillStyle = rgba('#ffffff', a);
  for (let k = 0; k < 2; k++) {
    ctx.beginPath();
    ctx.moveTo(-r * 1.6, 0);
    ctx.quadraticCurveTo(0, -r * 0.12, r * 1.6, 0);
    ctx.quadraticCurveTo(0, r * 0.12, -r * 1.6, 0);
    ctx.fill();
    ctx.rotate(Math.PI / 2);
  }
  ctx.restore();
}

/** The spots' beams: soft cool-white cones down from above onto each stand (no gold), breathing a little. */
function beams(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [i, s] of STANDS.entries()) {
    const x = sx(s.u, s.z);
    const y = sy(VEL, s.z);
    const top = sx(s.u + 0.15, s.z);
    const br = 0.85 + 0.15 * Math.sin((t / LOOP) * TAU * 3 + i * 2);
    const g = ctx.createLinearGradient(0, 0, 0, y);
    g.addColorStop(0, rgba('#dfe6ff', 0.0));
    g.addColorStop(0.3, rgba('#dfe6ff', 0.07 * br));
    g.addColorStop(1, rgba('#dfe6ff', 0.12 * br));
    ctx.fillStyle = g;
    const w0 = (0.04 * F) / s.z;
    const w1 = (0.3 * F) / s.z;
    ctx.beginPath();
    ctx.moveTo(top - w0, -10);
    ctx.lineTo(top + w0, -10);
    ctx.lineTo(x + w1, y);
    ctx.lineTo(x - w1, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The rain outside: streaks falling past the window's light and the lamp (each a whole number of falls a loop), and
 *  rings opening in the puddles. */
function rain(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const z = GZ + 0.4 + hash(i * 3.1) * 7;
    const u = (hash(i * 5.7) - 0.5) * 2 * (z * 0.9);
    const falls = 4 + (i % 3);
    const k = ((t / LOOP) * falls + hash(i * 9.3)) % 1;
    const y = lerp(3.2, PAVE, k);
    const x0 = sx(u, z);
    const y0 = sy(y, z);
    const len = (0.35 * F) / z;
    // brighter in the light
    const lit = Math.exp(-(((z - GZ) / 1.4) ** 2)) * 0.8 + 3 / ((u - LAMP[0]) ** 2 + (z - LAMP[2]) ** 2 + 1);
    ctx.strokeStyle = rgba('#dfe6ff', Math.min(0.55, 0.12 + lit * 0.3));
    ctx.lineWidth = Math.max(0.5, 1.6 / z);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 - len * 0.08, y0 - len);
    ctx.stroke();
  }
  // ripples: rings in the wet, each opening and fading, a whole number a loop
  for (let i = 0; i < 14; i++) {
    const z = GZ + 0.3 + hash(i * 2.3) * 3.4;
    const u = (hash(i * 4.9) - 0.5) * 2 * z;
    const k = ((t / LOOP) * 3 + hash(i * 6.1)) % 1;
    const x = sx(u, z);
    const y = sy(PAVE, z);
    const r = (0.12 * F * k) / z;
    ctx.strokeStyle = rgba('#e8eeff', 0.35 * (1 - k));
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.22, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

/** Drips running down the glass, now and then (each a whole number of runs a loop). */
function drips(ctx: Ctx, t: number): void {
  for (let i = 0; i < 4; i++) {
    const k = ((t / LOOP) * (1 + (i % 2)) + hash(i * 3.7)) % 1;
    const x = 40 + hash(i * 8.1) * 480;
    const y = lerp(20, 240, ss(0, 1, k));
    const a = sat(k / 0.05) * sat((1 - k) / 0.1);
    ctx.strokeStyle = rgba('#e0e8ff', 0.18 * a);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y - 40);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = rgba('#ffffff', 0.6 * a);
    ctx.beginPath();
    ctx.ellipse(x, y, 1.6, 2.2, 0, 0, TAU);
    ctx.fill();
  }
}

// ——— Patty at the glass ———

const PATTY_U = 0.04;
const PATTY_Z = GZ + 0.12;
const PATTY_FU = 0.85;
/** How high she's up (in the foot's units at its painted size): enough to put her toes over the velvet's edge. */
const UP = 190;

/** How close she's pressed at `t`: each glint (a card facing her) draws her in; between, she sinks back a little. */
function pressOf(t: number): number {
  let p = 0;
  for (const s of STANDS) {
    const k = ((t / LOOP + s.ph) % 1 + 1) % 1;
    p = Math.max(p, bump(k, 0.42, 0.66));
  }
  return p;
}

function patty(ctx: Ctx, P: Parts, t: number): void {
  const press = pressOf(t);
  const w = (PATTY_FU * F) / PATTY_Z;
  const x = sx(PATTY_U, PATTY_Z);
  const y = sy(PAVE, PATTY_Z);
  // pressed: squashed flat against the glass (wider, shorter), up on her toes
  const st = { tilt: Math.sin((t / LOOP) * TAU) * 0.02, sx: 1 + press * 0.14, sy: 1 - press * 0.12, lift: UP - press * 14 };
  // her reflection in the wet below her (she's up off the ground: it's further down)
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.translate(0, y * 2);
  ctx.scale(1, -1);
  drawLitFoot(ctx, P.patty, { ...st, lift: -st.lift }, x, y, w, PATTY_W);
  ctx.restore();
  groundShadow(ctx, x, y + 1, w * 0.3, w * 0.04, 0.35, '#05050c');
  drawLegColumn(ctx, P.patty, P.col, st, x, y, w, y + 40, PATTY_W);
  drawLitFoot(ctx, P.patty, st, x, y, w, PATTY_W);
}

/** The fog of her breath on the glass round her toes, blooming as she presses in, and the toes' flat prints. */
function fog(ctx: Ctx, t: number): void {
  const press = pressOf(t);
  const w = (PATTY_FU * F) / PATTY_Z;
  const x = sx(PATTY_U, PATTY_Z);
  const y = sy(PAVE, PATTY_Z) - UP * (w / 220) - w * 0.06;
  // the breath's fog: a soft mist on the glass along the toes, blooming as she presses in
  for (let i = -3; i <= 3; i++) {
    glowFast(ctx, x + i * w * 0.11, y + w * 0.02 + Math.abs(i) * w * 0.012, w * (0.13 + press * 0.06), '#dfe4f0', 0.07 + press * 0.11);
  }
  // the toes' prints: small pale flattened pads where they touch
  for (let i = 0; i < 5; i++) {
    const px = x + (i - 2) * w * 0.15;
    const py = y + Math.abs(i - 2) * w * 0.012 + w * 0.03;
    ctx.fillStyle = rgba('#fff4f4', 0.08 + press * 0.16);
    ctx.beginPath();
    ctx.ellipse(px, py, w * (0.04 - Math.abs(i - 2) * 0.004), w * 0.018, 0, 0, TAU);
    ctx.fill();
  }
}

/** Sparkles drifting in the spots' light (each a whole number of drifts a loop). */
function sparkles(ctx: Ctx, t: number): void {
  for (let i = 0; i < 24; i++) {
    const s = STANDS[i % 3];
    const k = ((t / LOOP) * (1 + (i % 2)) + hash(i * 4.3)) % 1;
    const x = sx(s.u, s.z) + (hash(i * 6.1) - 0.5) * 60;
    const y = sy(VEL, s.z) - 10 - k * 90;
    const a = Math.sin(k * Math.PI) * (0.5 + 0.5 * Math.sin(k * TAU * 4 + i));
    if (a < 0.05) continue;
    star(ctx, x, y, 1.5 + hash(i) * 1.5, a * 0.8);
  }
}

/** The picture at `t`; `still` poses the cards' turns by hand for the shop's still. */
function scene(ctx: Ctx, P: Parts, t: number, still?: number[]): void {
  rain(ctx, t);
  // (the spots' beams under her: they're in front of the glass, but over her they'd wash her out)
  beams(ctx, t);
  patty(ctx, P, t);
  fog(ctx, t);
  drips(ctx, t);
  // the cards far to near
  const order = STANDS.map((s, i) => ({ s, i })).sort((a, b) => b.s.z - a.s.z);
  for (const { s, i } of order) menuCard(ctx, P, s, i, t, still?.[i]);
  sparkles(ctx, t);
}

/** The still: the middle card turned to her, its second glint, Patty pressed in. */
const STILL_T = LOOP * ((0.5425 - 1 / 3 + 1) % 1);
/** (The side cards turned a little, still showing their faces, the middle one square to the glass.) */
const STILL_TURNS = [0.45, Math.PI, -0.5];

export const PREMIUMMENU_CARD: CardSceneSpec = {
  id: 'premiummenu',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 150, r: 110 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T, STILL_TURNS) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#e8ecff', 0.04, { warm: '#ffc880', cool: '#3a4a9a', a: 0.16 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#06060e', 0.5),
};

registerCardScene(PREMIUMMENU_CARD, (k) => {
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
