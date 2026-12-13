// Buy One Get One's card (Epic: a window, always moving): the escalator (the Epic gate, BO2). Low at the foot of a
// mall's escalator, looking up it through the atrium: the glass roof and its steel ribs over everything with the
// morning sun slanting through it in shafts, two floors of shopfronts glowing down both sides (SOLE MATES, SOCK IT,
// TOE-TALLY: BUY 1 GET 1 FREE in their windows), the gallery's glass balustrades, a red BUY 1 GET 1 FREE banner hung
// over the escalator, a palm in a planter, and the polished floor holding the shops' light.
// Pedicure Patty hops on at the bottom and rides up; a step up, the next step's riser lights gold behind her, she
// crouches and springs up onto it: a free extra step, stamped +1 in gold on its riser as she lands. She rides on up,
// smaller and smaller, and steps off at the top into the gallery. Barefoot Bob does the same half a loop later.
//
// Far to near: the atrium (one ray cast: the roof and the sky through it, the walls' shopfronts, the galleries' slabs,
// soffits and glass, the floor with its reflections and the sun's shafts), the palm: painted once. Live: the steps
// (moving, a pitch a second), the balustrades and handrails over their edges, the riders, the banner, the gold.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { fbm, pose, vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('bogo');

const W = 560;
const H = 300;
const LOOP = 8;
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

// ——— the camera: the eye at the origin, the floor a unit under it, looking along z (a shifted lens: the horizon low,
// so the picture looks up the atrium with its verticals upright) ———

const F = 280;
const VX = 270;
const HZ = 185;
const sx = (u: number, z: number) => VX + (u * F) / z;
/** The eye's height (the floor is at -1). */
const EYE = 0.45;
const sy = (y: number, z: number) => HZ - ((y - EYE) * F) / z;

// ——— the atrium ———

const WL = -2.6;
const WR = 2.8;
const ZE = 16;
/** The galleries: their slabs' underside and top; the balconies' edges along the walls; the mezzanine's front. */
const GY0 = 2.6;
const GY1 = 3.04;
const BL = -1.5;
const BR = 1.7;
const MZ = 10.2;
/** The balustrades' glass up to its rail. */
const RAIL = 4.0;
/** The walls' cornice, the roof's eaves and ridge. */
const TOPW = 6.2;
const RIDGE_U = -0.15;
const RIDGE_Y = 7.9;
/** The bays along the side walls (z), and on the end wall (u). */
const BAYS_Z = [2.0, 5.5, 9.0, 12.5, 16];
const BAYS_U = [WL, 0.1, WR];

/** The sun: the way to it (from the upper left, a little ahead). */
const SUN: V3 = (() => {
  const v: V3 = [-0.32, 1, 0.18];
  const n = Math.hypot(...v);
  return [v[0] / n, v[1] / n, v[2] / n];
})();

// ——— the escalator: its steps' near edges at a (z = ZC + a), rising at 30° between its two flats ———

const UL = -0.95;
const UR = 0.75;
/** Where the riders stand: on the right (the left's for walking). */
const RU = 0.2;
const UC = (UL + UR) / 2;
const ZC = 2.4;
const SLOPE = 0.577;
/** The top comb (a), where the steps go under the landing. */
const TOP_A = 8.8;
const A0 = -3;
const DA = 0.02;
const HTAB = (() => {
  const n = Math.round(16 / DA);
  const t = new Float64Array(n + 1);
  let y = -1;
  t[0] = y;
  for (let i = 1; i <= n; i++) {
    const a = A0 + (i - 0.5) * DA;
    y += SLOPE * ss(0.15, 0.95, a) * (1 - ss(7.3, 8.1, a)) * DA;
    t[i] = y;
  }
  return t;
})();
/** The track's height at a. */
function hAt(a: number): number {
  const f = (a - A0) / DA;
  if (f <= 0) return HTAB[0];
  if (f >= HTAB.length - 1) return HTAB[HTAB.length - 1];
  const i = Math.floor(f);
  return lerp(HTAB[i], HTAB[i + 1], f - i);
}
/** A step's tread (its near edge at a), and the line through the noses. */
const tread = (a: number) => hAt(a + 0.5);
/** The top landing's level. */
const YT = hAt(20);

// ——— the riders ———

/** Who, and when each steps on (s). */
const RIDERS = [
  { id: 'patty', t0: 0 },
  { id: 'tony', t0: LOOP / 2 },
];
/** The riders are painted at their biggest (stepping on) and drawn smaller up the steps. */
const RIDE_W = 112;
const FOOT_U = 1.3;
/** Where the rider's step is when it steps on (a), and the moments of its free step. */
const S0 = 0.3;
const CROUCH = 0.5;
const HOP = 0.8;
const LAND = 1.15;
const OFF = TOP_A - 0.5 - S0 - 1;

// ——— the shopfronts: each bay's elevation, painted flat and laid on its wall by the ray cast ———

interface Elev {
  data: Uint8ClampedArray;
  w: number;
  h: number;
  /** Texels a unit. */
  k: number;
}

const SHOPS = [
  { name: 'SOLE MATES', sign: '#1e2a4a', ink: '#ffd86a', goods: 'shoes', poster: 'BUY 1 GET 1 FREE' },
  { name: 'SOCK IT', sign: '#5a1a2a', ink: '#ffe8f0', goods: 'socks', poster: '2 FOR 1' },
  { name: 'TOE-TALLY', sign: '#1a4a44', ink: '#bff8e8', goods: 'polish', poster: 'BUY 1 GET 1 FREE' },
  { name: 'SLICE', sign: '#7a2a10', ink: '#fff0c8', goods: 'pizza', poster: 'BOGO' },
  { name: 'LACE UP', sign: '#2a2a30', ink: '#ffffff', goods: 'shoes', poster: 'SALE' },
  { name: 'HEEL & CO', sign: '#3a1e4a', ink: '#f8d0ff', goods: 'shoes', poster: '2 FOR 1' },
  { name: 'ARCH', sign: '#18303a', ink: '#a8e8ff', goods: 'socks', poster: 'BUY 1 GET 1 FREE' },
  { name: 'PEDI SPA', sign: '#4a3a18', ink: '#fff4c0', goods: 'polish', poster: 'NEW' },
];

/** A shop's front, flat: its pilasters, its sign with the name lit, the window into the lit shop (shelves of goods, a
 *  poster on the glass), its doors; `upper` a gallery shop (a little smaller). w, h in units. */
function shopElev(shop: (typeof SHOPS)[number], w: number, h: number, k: number, upper: boolean, seed: number): Elev {
  const [c, x] = makeCanvas(Math.round(w * k), Math.round(h * k));
  const PW = c.width;
  const PH = c.height;
  x.scale(k, k);
  const r = (() => {
    let s = seed * 9301 + 49297;
    return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  })();
  // the cladding: pale warm stone, faint courses
  x.fillStyle = '#d8d0c2';
  x.fillRect(0, 0, w, h);
  x.fillStyle = rgba('#b8ae9e', 0.5);
  for (let y = 0.6; y < h; y += 0.6) x.fillRect(0, y, w, 0.012);
  const pil = 0.16;
  const signH = upper ? 0.46 : 0.56;
  const top = upper ? 0.3 : 0.5;
  const sx0 = pil;
  const sw = w - pil * 2;
  // the sign
  x.fillStyle = shop.sign;
  x.fillRect(sx0, top, sw, signH);
  x.fillStyle = rgba('#ffffff', 0.12);
  x.fillRect(sx0, top, sw, 0.03);
  x.font = `700 ${signH * 0.62}px Fredoka, sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.shadowColor = rgba(shop.ink, 0.9);
  x.shadowBlur = 0.18;
  x.fillStyle = shop.ink;
  x.fillText(shop.name, sx0 + sw / 2, top + signH * 0.54, sw * 0.86);
  x.shadowBlur = 0;
  // the window: the lit shop inside
  const gy0 = top + signH + 0.08;
  const gy1 = h - 0.14;
  const gx0 = sx0 + 0.04;
  const gw = sw - 0.08;
  const g = x.createLinearGradient(0, gy0, 0, gy1);
  g.addColorStop(0, '#fff2d6');
  g.addColorStop(0.5, '#f4d8a8');
  g.addColorStop(1, '#c89a68');
  x.fillStyle = g;
  x.fillRect(gx0, gy0, gw, gy1 - gy0);
  // its back wall's light: pools under the spots
  for (let i = 0; i < 4; i++) {
    const cx = gx0 + gw * (0.12 + i * 0.25);
    const pg = x.createRadialGradient(cx, gy0 + 0.1, 0, cx, gy0 + 0.1, 0.9);
    pg.addColorStop(0, rgba('#ffffff', 0.55));
    pg.addColorStop(1, rgba('#ffffff', 0));
    x.fillStyle = pg;
    x.fillRect(cx - 0.9, gy0, 1.8, 1.2);
  }
  // shelves with goods
  const shelves = upper ? [0.45, 0.95] : [0.55, 1.1, 1.65];
  for (const sh of shelves) {
    const y = gy0 + sh;
    if (y > gy1 - 0.4) continue;
    x.fillStyle = '#8a6a48';
    x.fillRect(gx0 + 0.1, y, gw - 0.2, 0.05);
    x.fillStyle = rgba('#3a2414', 0.3);
    x.fillRect(gx0 + 0.1, y + 0.05, gw - 0.2, 0.06);
    for (let px = gx0 + 0.2; px < gx0 + gw - 0.25; px += 0.24 + r() * 0.08) {
      const hue = ['#e84a3a', '#3a7ae8', '#f8d040', '#40c080', '#f0f0f0', '#e870b0', '#2a2a30'][Math.floor(r() * 7)];
      x.fillStyle = hue;
      x.beginPath();
      if (shop.goods === 'shoes') {
        // a trainer side on: a sole and a rounded upper
        x.ellipse(px + 0.08, y - 0.06, 0.1, 0.06, 0, Math.PI, TAU);
        x.fill();
        x.fillStyle = '#f8f4ec';
        x.fillRect(px - 0.02, y - 0.02, 0.21, 0.025);
      } else if (shop.goods === 'socks') {
        x.fillRect(px, y - 0.28, 0.07, 0.22);
        x.ellipse(px + 0.07, y - 0.07, 0.07, 0.04, 0, 0, TAU);
        x.fill();
        x.fillStyle = rgba('#ffffff', 0.6);
        x.fillRect(px, y - 0.24, 0.07, 0.02);
      } else if (shop.goods === 'polish') {
        x.fillRect(px, y - 0.12, 0.07, 0.11);
        x.fillStyle = '#2a2a2a';
        x.fillRect(px + 0.015, y - 0.2, 0.04, 0.08);
      } else {
        // pizzas on stands
        x.fillStyle = '#e8b050';
        x.ellipse(px + 0.08, y - 0.05, 0.1, 0.04, 0, 0, TAU);
        x.fill();
        x.fillStyle = '#c83a20';
        x.beginPath();
        x.arc(px + 0.05, y - 0.06, 0.018, 0, TAU);
        x.arc(px + 0.11, y - 0.05, 0.018, 0, TAU);
        x.fill();
      }
    }
  }
  // a display table in front with a few things on it, and a shopper or two inside, dark against the light
  x.fillStyle = '#6a4a30';
  x.fillRect(gx0 + gw * 0.18, gy1 - 0.42, gw * 0.3, 0.06);
  x.fillStyle = rgba('#4a3020', 0.6);
  x.fillRect(gx0 + gw * 0.2, gy1 - 0.36, gw * 0.03, 0.36);
  x.fillRect(gx0 + gw * 0.45, gy1 - 0.36, gw * 0.03, 0.36);
  // the glass: mullions, the doors, a sheen
  x.fillStyle = '#5a5a60';
  x.fillRect(gx0, gy0, gw, 0.04);
  x.fillRect(gx0, gy1 - 0.04, gw, 0.04);
  const doors = gx0 + gw * 0.62;
  for (const mx of [gx0, gx0 + gw * 0.31, doors, doors + gw * 0.17, gx0 + gw - 0.04]) x.fillRect(mx, gy0, 0.04, gy1 - gy0);
  x.fillStyle = '#c8c8d0';
  x.fillRect(doors + gw * 0.07, gy0 + (gy1 - gy0) * 0.45, 0.02, 0.3);
  x.fillRect(doors + gw * 0.1, gy0 + (gy1 - gy0) * 0.45, 0.02, 0.3);
  x.fillStyle = rgba('#ffffff', 0.12);
  x.beginPath();
  x.moveTo(gx0 + gw * 0.05, gy1);
  x.lineTo(gx0 + gw * 0.25, gy0);
  x.lineTo(gx0 + gw * 0.33, gy0);
  x.lineTo(gx0 + gw * 0.13, gy1);
  x.fill();
  // the poster on the glass
  const pw = Math.min(gw * 0.26, 0.9);
  const ph = pw * 1.25;
  const ppx = gx0 + gw * 0.04;
  const ppy = gy0 + 0.18;
  x.fillStyle = '#e8262a';
  x.fillRect(ppx, ppy, pw, ph);
  x.fillStyle = '#fff6e0';
  x.font = `800 ${pw * 0.3}px Fredoka, sans-serif`;
  x.textAlign = 'center';
  const words = shop.poster.split(' ');
  const lines = words.length >= 4 ? [`${words[0]} ${words[1]}`, `${words[2]} ${words[3]}`, words.slice(4).join(' ')] : [shop.poster];
  lines.forEach((ln, i) => x.fillText(ln, ppx + pw / 2, ppy + ph * ((i + 0.6) / (lines.length + 0.2)), pw * 0.9));
  // the kick plate
  x.fillStyle = '#3a3a40';
  x.fillRect(sx0, gy1, sw, h - gy1);
  // the pilasters: the cladding's edges in shade
  x.fillStyle = rgba('#8a8070', 0.4);
  x.fillRect(0, 0, 0.03, h);
  x.fillRect(w - 0.03, 0, 0.03, h);
  return { data: x.getImageData(0, 0, PW, PH).data, w: PW, h: PH, k };
}

/** A texel of an elevation (bilinear), at (s, v) units from its top left. */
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
  kind: 'floor' | 'wallL' | 'wallR' | 'end' | 'soffit' | 'edge' | 'roof' | 'gable' | 'sky';
  u: number;
  y: number;
  z: number;
  /** Glass the ray passed through first (the balustrades'): how much, and a rail it crossed. */
  glass: number;
}

/** The roof over (u, z): its height, or the eaves where the walls end. */
const roofY = (u: number) => (u < RIDGE_U ? TOPW + ((u - WL) / (RIDGE_U - WL)) * (RIDGE_Y - TOPW) : RIDGE_Y - ((u - RIDGE_U) / (WR - RIDGE_U)) * (RIDGE_Y - TOPW));

/** Is a point on a gallery's slab footprint (the balconies along the walls, the mezzanine at the end)? */
const onSlab = (u: number, z: number) => u <= BL || u >= BR || z >= MZ;

function cast(o: V3, d: V3): Hit {
  let best: Hit = { kind: 'sky', u: 0, y: 0, z: 0, glass: 0 };
  let bt = 1e9;
  let glassT = 1e9;
  const take = (t: number, h: Omit<Hit, 'glass'>) => {
    if (t > 1e-4 && t < bt) {
      bt = t;
      best = { ...h, glass: 0 };
    }
  };
  const at = (t: number): V3 => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
  // the floor
  if (d[1] < 0) {
    const t = (-1 - o[1]) / d[1];
    const p = at(t);
    if (p[0] >= WL && p[0] <= WR && p[2] <= ZE) take(t, { kind: 'floor', u: p[0], y: -1, z: p[2] });
  }
  // the walls
  if (d[0] < 0) {
    const t = (WL - o[0]) / d[0];
    const p = at(t);
    if (p[1] >= -1 && p[1] <= TOPW && p[2] <= ZE) take(t, { kind: 'wallL', u: WL, y: p[1], z: p[2] });
  }
  if (d[0] > 0) {
    const t = (WR - o[0]) / d[0];
    const p = at(t);
    if (p[1] >= -1 && p[1] <= TOPW && p[2] <= ZE) take(t, { kind: 'wallR', u: WR, y: p[1], z: p[2] });
  }
  if (d[2] > 0) {
    const t = (ZE - o[2]) / d[2];
    const p = at(t);
    if (p[0] >= WL && p[0] <= WR) {
      if (p[1] <= TOPW) take(t, { kind: 'end', u: p[0], y: p[1], z: ZE });
      else if (p[1] <= roofY(p[0])) take(t, { kind: 'gable', u: p[0], y: p[1], z: ZE });
    }
  }
  // the galleries' undersides and edges
  if (d[1] !== 0) {
    const t = (GY0 - o[1]) / d[1];
    const p = at(t);
    if (p[0] >= WL && p[0] <= WR && p[2] <= ZE && onSlab(p[0], p[2])) take(t, { kind: 'soffit', u: p[0], y: GY0, z: p[2] });
  }
  for (const [axis, at0] of [
    [0, BL],
    [0, BR],
    [2, MZ],
  ] as const) {
    if (d[axis] === 0) continue;
    const t = (at0 - o[axis]) / d[axis];
    const p = at(t);
    const inSpan = axis === 0 ? p[2] <= MZ : p[0] >= BL && p[0] <= BR;
    if (!inSpan) continue;
    if (p[1] >= GY0 && p[1] <= GY1) take(t, { kind: 'edge', u: p[0], y: p[1], z: p[2] });
    else if (p[1] > GY1 && p[1] <= RAIL + 0.08 && t > 1e-4) {
      // the balustrade's glass (seen through), its rail on top (taken as an edge)
      const opening = axis === 2 && p[0] > UL - 0.15 && p[0] < UR + 0.15;
      if (opening) continue;
      if (p[1] > RAIL - 0.06) take(t, { kind: 'edge', u: p[0], y: p[1], z: p[2] });
      else glassT = Math.min(glassT, t);
    }
  }
  // the roof (ribs and glass: the sky beyond)
  if (d[1] > 0) {
    for (const side of [0, 1]) {
      // a plane through the ridge and an eave: y = a + b u
      const b = side === 0 ? (RIDGE_Y - TOPW) / (RIDGE_U - WL) : -(RIDGE_Y - TOPW) / (WR - RIDGE_U);
      const a = side === 0 ? TOPW - b * WL : TOPW - b * WR;
      const den = d[1] - b * d[0];
      if (Math.abs(den) < 1e-6) continue;
      const t = (a + b * o[0] - o[1]) / den;
      const p = at(t);
      if ((side === 0 ? p[0] >= WL && p[0] <= RIDGE_U : p[0] >= RIDGE_U && p[0] <= WR) && p[2] <= ZE) take(t, { kind: 'roof', u: p[0], y: p[1], z: p[2] });
    }
  }
  best.glass = glassT < bt ? 1 : 0;
  return best;
}

/** The sky through the glass, along a direction. */
function sky(d: V3): V3 {
  const n = Math.hypot(...d);
  const e = d[1] / n;
  let col = mixV([176, 212, 242], [62, 128, 214], sat(e * 1.3) ** 0.8);
  // fair-weather clouds on a ceiling
  const k = 1 / Math.max(0.15, e);
  const cu = (d[0] / n) * k * 0.6;
  const cz = (d[2] / n) * k * 0.6;
  const cl = sat((fbm(cu * 1.4 + 3, cz * 1.4, 4, 7) - 0.48) * 3.2);
  col = mixV(col, [252, 252, 250], cl * 0.85);
  // the sun's glow
  const sd = (d[0] * SUN[0] + d[1] * SUN[1] + d[2] * SUN[2]) / n;
  const g = Math.max(0, sd) ** 24 * 0.8 + Math.max(0, sd) ** 400 * 2;
  return [col[0] + 255 * g, col[1] + 240 * g, col[2] + 210 * g];
}

/** Is a rib of the roof at (u, z)? 1 on a rafter (across, every unit), a purlin (along the slope), the ridge. */
function ribAt(u: number, z: number, fw: number): number {
  const rz = Math.abs(z - Math.round(z));
  const slopeU = u < RIDGE_U ? (u - WL) / (RIDGE_U - WL) : (WR - u) / (WR - RIDGE_U);
  const rp = Math.abs(slopeU * 4 - Math.round(slopeU * 4)) / 4;
  const wR = 0.05 + fw;
  const wP = 0.02 + fw;
  return Math.max(sat((wR - rz) / Math.max(1e-3, fw) + 0.5) * (rz < wR ? 1 : 0), rp < wP / 2.5 ? 1 : 0, Math.abs(u - RIDGE_U) < 0.06 + fw ? 1 : 0);
}

/** Is a point in the sun? (Through the roof's glass, not under a rib or a gallery, not behind a wall.) */
function sunlit(p: V3): number {
  // where the way to the sun leaves through the roof
  for (let i = 0; i < 2; i++) {
    const b = i === 0 ? (RIDGE_Y - TOPW) / (RIDGE_U - WL) : -(RIDGE_Y - TOPW) / (WR - RIDGE_U);
    const a = i === 0 ? TOPW - b * WL : TOPW - b * WR;
    const den = SUN[1] - b * SUN[0];
    const t = (a + b * p[0] - p[1]) / den;
    if (t <= 0) continue;
    const q: V3 = [p[0] + SUN[0] * t, p[1] + SUN[1] * t, p[2] + SUN[2] * t];
    if (i === 0 ? q[0] < WL || q[0] > RIDGE_U : q[0] < RIDGE_U || q[0] > WR) continue;
    if (q[2] > ZE) return 0;
    // a gallery's slab on the way?
    if (p[1] < GY0) {
      const ts = (GY0 - p[1]) / SUN[1];
      const s: V3 = [p[0] + SUN[0] * ts, GY0, p[2] + SUN[2] * ts];
      if (s[0] >= WL && s[0] <= WR && onSlab(s[0], s[2])) return 0;
    }
    return 1 - ribAt(q[0], q[2], 0.01) * 0.9;
  }
  return 0;
}

/** Which bay of a side wall (z) or the end wall (u), and where in it. */
function bayOf(xs: readonly number[], v: number): [number, number, number] {
  for (let i = 0; i < xs.length - 1; i++) if (v >= xs[i] && v <= xs[i + 1]) return [i, v - xs[i], xs[i + 1] - xs[i]];
  return [0, 0, 1];
}

/** A wall's colour at a hit: its shops, the slab's shade on the lower floor, the cornice. `fw` the footprint. */
function wallCol(h: Hit, E: Elev[][], fw: number): V3 {
  const side = h.kind === 'wallL' ? 0 : h.kind === 'wallR' ? 1 : 2;
  const along = side === 2 ? h.u : h.z;
  const [bi, s0, bw] = bayOf(side === 2 ? BAYS_U : BAYS_Z, along);
  const s = side === 1 ? bw - s0 : s0;
  if (h.y > 5.6) {
    // the cornice: pale, lit from the roof
    const k = 0.92 - sat((h.y - 5.6) / 0.6) * 0.1;
    return [220 * k, 214 * k, 204 * k];
  }
  if (h.y > GY0 && h.y < GY1 + 0.02) return [200, 196, 190];
  const upper = h.y >= GY1;
  const e = E[side][bi * 2 + (upper ? 1 : 0)];
  const v = upper ? 5.6 - h.y : GY0 - h.y;
  let col = sample(e, s, v);
  if (fw * e.k > 1.6) {
    // (far: a second tap to soften it)
    const c2 = sample(e, s + fw * 0.5, v + fw * 0.5);
    col = mixV(col, c2, 0.5);
  }
  return col;
}

/** The colour seen along a ray (no reflections: what a reflection shows). */
function shadeHit(h: Hit, o: V3, d: V3, E: Elev[][]): V3 {
  const dist = Math.hypot(h.u - o[0], h.y - o[1], h.z - o[2]);
  const fw = dist / F;
  let col: V3;
  switch (h.kind) {
    case 'sky':
      return sky(d);
    case 'roof':
    case 'gable': {
      const rib = h.kind === 'roof' ? ribAt(h.u, h.z, fw) : Math.max(Math.abs(h.u - Math.round(h.u * 2) / 2) < 0.03 + fw ? 1 : 0, 0);
      const through = sky(d);
      // the glass's own tint and a sheen, the ribs white steel lit from above, darker underneath
      const glassC = mixV(through, [210, 230, 236], 0.12);
      const ribC: V3 = [150, 158, 172];
      col = mixV(glassC, ribC, rib);
      break;
    }
    case 'wallL':
    case 'wallR':
    case 'end': {
      col = wallCol(h, E, fw);
      // the shade under the galleries on the lower floor (the windows' own light carries it)
      if (h.y < GY0) {
        const lum = (col[0] + col[1] + col[2]) / 765;
        const lit = lum > 0.72 ? 1 : 0.62 + (h.y + 1) * 0.02;
        col = [col[0] * lit, col[1] * lit, col[2] * lit];
      }
      // the sun on the right wall's upper floor
      if (h.kind === 'wallR' || h.kind === 'end') {
        const sl = sunlit([h.u - (h.kind === 'wallR' ? 0.01 : 0), h.y, h.z - (h.kind === 'end' ? 0.01 : 0)]);
        const nd = h.kind === 'wallR' ? -SUN[0] : -SUN[2];
        if (nd > 0) col = [col[0] * (1 + sl * nd * 0.35), col[1] * (1 + sl * nd * 0.3), col[2] * (1 + sl * nd * 0.2)];
      }
      break;
    }
    case 'soffit': {
      // pale panels in shade, downlights in rows
      const n = vnoise(h.u * 3, h.z * 3, 3) * 10;
      col = [150 + n, 148 + n, 150 + n];
      const du = h.u < BL ? h.u - (WL + BL) / 2 : h.u > BR ? h.u - (WR + BR) / 2 : (Math.abs(h.u - Math.round(h.u * 0.8) / 0.8) * 1) / 1;
      const dz = h.z - Math.round(h.z / 1.4) * 1.4;
      const lamp = Math.exp(-((du * du + dz * dz) / 0.004)) * 3 + Math.exp(-((du * du + dz * dz) / 0.06)) * 0.4;
      col = [col[0] + 255 * lamp, col[1] + 244 * lamp, col[2] + 220 * lamp];
      break;
    }
    case 'edge': {
      // the slabs' white fascia (lit from the roof), the rails' steel
      if (h.y > RAIL - 0.08) col = [214, 218, 224];
      else {
        const k = 0.85 + (h.y - GY0) / (GY1 - GY0) * 0.15;
        col = [236 * k, 232 * k, 226 * k];
        // a line of light along it
        if (h.y < GY0 + 0.06) col = [255, 250, 236];
      }
      break;
    }
    case 'floor':
      col = floorBase(h, fw);
      break;
  }
  // the balustrades' glass the ray went through: a cool tint, a little lighter
  if (h.glass) col = mixV(col, [200, 228, 234], 0.18);
  // the air: light and hazy towards the far end
  const air = sat((dist - 4) / 24) * 0.35;
  return mixV(col, [236, 232, 226], air);
}

/** The floor's own colour: big pale tiles, a faint speckle (terrazzo), thin joints. */
function floorBase(h: Hit, fw: number): V3 {
  const su = h.u / 1.2;
  const sz = h.z / 1.2;
  const fu = su - Math.floor(su);
  const fz = sz - Math.floor(sz);
  const s = fw / 1.2;
  const j = Math.max(sat((0.008 - Math.min(fu, 1 - fu)) / Math.max(0.004, s) + 0.5), sat((0.008 - Math.min(fz, 1 - fz)) / Math.max(0.004, s) + 0.5)) * sat(1 - s * 2);
  const n = fbm(h.u * 2, h.z * 2, 3, 41) - 0.5;
  const tile = vnoise(Math.floor(su) * 3.1, Math.floor(sz) * 2.3, 5) - 0.5;
  const sp = sat((vnoise(h.u * 40, h.z * 40, 9) - 0.82) * 8) * sat(1 - fw * 30);
  let col: V3 = [214 + n * 14 + tile * 8, 206 + n * 12 + tile * 7, 196 + n * 10 + tile * 6];
  col = mixV(col, [150, 140, 128], sp * 0.4);
  return mixV(col, [130, 124, 116], j * 0.7);
}

function atriumPx(px: number, py: number, E: Elev[][]): V3 {
  const d: V3 = [(px - VX) / F, (HZ - py) / F, 1];
  const o: V3 = [0, EYE, 0];
  const h = cast(o, d);
  let col = shadeHit(h, o, d, E);
  if (h.kind === 'floor') {
    // polished: the room held in it, mirrored, a little blurred by the polish; the sun's patches
    const r: V3 = [d[0], -d[1], d[2]];
    const p: V3 = [h.u, -1 + 1e-4, h.z];
    const rh = cast(p, r);
    const refl = shadeHit(rh, p, r, E);
    const fres = 0.32 + 0.4 * sat(1 - (-d[1] / Math.hypot(...d)) * 3);
    col = mixV(col, refl, fres * 0.6);
    const sl = sunlit([h.u, -1, h.z]);
    col = [col[0] * (1 + sl * 0.42), col[1] * (1 + sl * 0.38), col[2] * (1 + sl * 0.28)];
    // the escalator's shadow and its foot's occlusion on the floor round it
    const ao = Math.exp(-(((h.u - UC) / 1.1) ** 2)) * sat(1 - (h.z - 1.4) / 2) * 0.15;
    col = [col[0] * (1 - ao), col[1] * (1 - ao), col[2] * (1 - ao)];
  }
  return col;
}

/** The sun's shafts in the air: a march along each ray (at half the picture's size, then laid on soft). */
function shafts(ctx: Ctx): void {
  const S = 2;
  const PW = Math.ceil(W / S);
  const PH = Math.ceil(H / S);
  const [c, x] = makeCanvas(PW, PH);
  const img = x.createImageData(PW, PH);
  for (let j = 0; j < PH; j++)
    for (let i = 0; i < PW; i++) {
      const d: V3 = [(i * S + 1 - VX) / F, (HZ - j * S - 1) / F, 1];
      const h = cast([0, EYE, 0], d);
      const tMax = h.kind === 'sky' ? 16 : Math.min(18, h.z);
      let acc = 0;
      const N = 14;
      const jit = hash(i * 7.1 + j * 13.3);
      for (let k = 0; k < N; k++) {
        const t = 0.8 + ((k + jit) / N) * (tMax - 0.8);
        const p: V3 = [d[0] * t, EYE + d[1] * t, t];
        if (p[1] > roofY(p[0])) break;
        acc += sunlit(p);
      }
      const a = (acc / N) * Math.min(1, tMax / 10);
      const q = (j * PW + i) * 4;
      img.data[q] = 255;
      img.data[q + 1] = 246;
      img.data[q + 2] = 222;
      img.data[q + 3] = Math.round(255 * Math.min(1, a * 0.85));
    }
  x.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.filter = 'blur(1.5px)';
  ctx.drawImage(c, 0, 0, W, H);
  ctx.filter = 'none';
  ctx.restore();
}

function atrium(ctx: Ctx): void {
  const E: Elev[][] = [[], [], []];
  let n = 0;
  for (let side = 0; side < 3; side++) {
    const xs = side === 2 ? BAYS_U : BAYS_Z;
    for (let b = 0; b < xs.length - 1; b++)
      for (const upper of [false, true]) {
        const shop = SHOPS[(n * 3 + side) % SHOPS.length];
        const bw = xs[b + 1] - xs[b];
        const k = side === 2 || upper || b > 1 ? 36 : 64;
        E[side].push(shopElev(shop, bw, upper ? 5.6 - GY1 : GY0 + 1, k, upper, n + 1));
        n++;
      }
  }
  const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  const PW = Math.round(W * k);
  const PH = Math.round(H * k);
  const [c, cx] = makeCanvas(PW, PH);
  const img = cx.createImageData(PW, PH);
  for (let j = 0; j < PH; j++)
    for (let i = 0; i < PW; i++) {
      const x = (i + 0.5) / k;
      const y = (j + 0.5) / k;
      // two samples each way where the picture is fine (far off, round the horizon and above it), one elsewhere
      const fine = y < HZ + 30 && Math.abs(x - VX) < 240;
      const m = fine ? 2 : 1;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let a = 0; a < m; a++)
        for (let bb = 0; bb < m; bb++) {
          const p = atriumPx((i + (a + 0.5) / m) / k, (j + (bb + 0.5) / m) / k, E);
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

/** The palm in its planter on the right, in front of the shops: a ringed trunk leaning out of a white drum, a crown
 *  of arching fronds, each a spine with its leaflets hanging off it, lit from the roof (the upper left). */
function palm(ctx: Ctx, r: R): void {
  const u = 2.15;
  const z = 3.4;
  const x = sx(u, z);
  const y = sy(-1, z);
  const s = F / z;
  // its shadow on the floor, the sun's way (to the right and towards us)
  groundShadow(ctx, x + s * 0.3, y + 2, s * 0.55, s * 0.09, 0.4, '#3a3028');
  // the planter: a white drum with a dark rim and the soil
  const pw = s * 0.6;
  const ph = s * 0.46;
  solid(ctx, (c) => c.roundRect(x - pw / 2, y - ph, pw, ph, s * 0.05), { x: x - pw / 2, y: y - ph, w: pw, h: ph }, 'plastic', '#ece8e0', { line: 1.2, depth: 0.1 });
  ctx.fillStyle = '#4a3a30';
  ctx.beginPath();
  ctx.ellipse(x, y - ph, pw / 2 - 1, pw * 0.07, 0, 0, TAU);
  ctx.fill();
  // the trunk: a curve up and over to the left, ringed with old leaf scars, lit on its left
  const base: [number, number] = [x, y - ph];
  const crown: [number, number] = [x - s * 0.3, y - ph - s * 1.95];
  const at = (k: number): [number, number] => [lerp(base[0], crown[0], k * k) + Math.sin(k * Math.PI) * s * 0.1, lerp(base[1], crown[1], k)];
  for (let i = 0; i < 26; i++) {
    const k0 = i / 26;
    const k1 = (i + 1) / 26;
    const [ax, ay] = at(k0);
    const [bx, by] = at(k1);
    const wd = s * lerp(0.12, 0.075, k0);
    const g = ctx.createLinearGradient(ax - wd, 0, ax + wd, 0);
    g.addColorStop(0, '#d8b884');
    g.addColorStop(0.4, '#a8845a');
    g.addColorStop(1, '#5a4430');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(ax - wd, ay);
    ctx.lineTo(bx - wd * 0.96, by - 0.5);
    ctx.lineTo(bx + wd * 0.96, by - 0.5);
    ctx.lineTo(ax + wd, ay);
    ctx.fill();
    // a ring
    ctx.strokeStyle = rgba('#3a2a1a', 0.55);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(bx, by, wd * 0.95, wd * 0.25, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
  }
  // the fronds: back ones first (darker), arching out and drooping, leaflets on both sides of the spine
  const N = 13;
  const fr = Array.from({ length: N }, (_, i) => ({ ang: -Math.PI / 2 + ((i + 0.5) / N - 0.5) * 4.0 + (r() - 0.5) * 0.25, len: s * (0.95 + r() * 0.4), back: i % 2 === 0 }));
  fr.sort((a, b) => Number(b.back) - Number(a.back));
  for (const f of fr) {
    const pts: [number, number][] = [];
    const side = Math.cos(f.ang);
    for (let k = 0; k <= 16; k++) {
      const q = k / 16;
      pts.push([crown[0] + Math.cos(f.ang) * f.len * q, crown[1] + Math.sin(f.ang) * f.len * q * 0.8 + q * q * f.len * 0.55]);
    }
    const lit = sat(0.55 - side * 0.35 + (f.ang < -Math.PI / 2 ? 0.1 : 0)) * (f.back ? 0.65 : 1);
    for (let k = 1; k < pts.length; k++) {
      const [ax, ay] = pts[k - 1];
      const [bx, by] = pts[k];
      const dx = bx - ax;
      const dy = by - ay;
      const dl = Math.hypot(dx, dy) || 1;
      const nx = -dy / dl;
      const ny = dx / dl;
      const q = k / pts.length;
      const ll = s * 0.26 * Math.sin(Math.min(1, q * 1.4) * Math.PI * 0.85 + 0.15) * (1 - q * 0.4);
      for (const sg of [-1, 1]) {
        // a leaflet: a thin blade from the spine, swept forward and hanging
        const tipx = ax + nx * ll * sg + dx * 1.4;
        const tipy = ay + ny * ll * sg + dy * 1.4 + ll * 0.55;
        const top = sg * ny < 0;
        ctx.fillStyle = mix('#1e4024', '#6aa44a', sat(lit * 0.85 + (top ? 0.14 : -0.12)));
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(ax + nx * ll * sg * 0.5 + dx, ay + ny * ll * sg * 0.5 + dy - ll * 0.05, tipx, tipy);
        ctx.quadraticCurveTo(ax + nx * ll * sg * 0.45 + dx * 1.6, ay + ny * ll * sg * 0.45 + dy * 1.6 + ll * 0.1, bx, by);
        ctx.fill();
      }
    }
    ctx.strokeStyle = f.back ? '#3a5a22' : '#6a8a3a';
    ctx.lineWidth = Math.max(1, s * 0.018);
    ctx.beginPath();
    pts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.stroke();
  }
}

function world(ctx: Ctx, r: R): void {
  atrium(ctx);
  shafts(ctx);
  palm(ctx, r);
}

// ——— the escalator's parts ———

/** A riser's face: cleated aluminium, lit at its top, the comb's teeth at its foot (stretched to each riser). */
function riserTile(): HTMLCanvasElement {
  const [c, x] = makeCanvas(120, 40);
  const g = x.createLinearGradient(0, 0, 0, 40);
  g.addColorStop(0, '#c8ccd2');
  g.addColorStop(0.5, '#8e949c');
  g.addColorStop(1, '#5a5e66');
  x.fillStyle = g;
  x.fillRect(0, 0, 120, 40);
  for (let i = 0; i < 120; i += 3) {
    x.fillStyle = rgba('#2a2e36', 0.45);
    x.fillRect(i, 0, 1, 40);
    x.fillStyle = rgba('#ffffff', 0.18);
    x.fillRect(i + 1, 0, 1, 40);
  }
  // the light along it from the shops (warm on the right), the side cleats' shade
  const s = x.createLinearGradient(0, 0, 120, 0);
  s.addColorStop(0, rgba('#1a1e2a', 0.3));
  s.addColorStop(0.15, rgba('#1a1e2a', 0));
  s.addColorStop(0.8, rgba('#ffd8a0', 0.06));
  s.addColorStop(1, rgba('#1a1e2a', 0.3));
  x.fillStyle = s;
  x.fillRect(0, 0, 120, 40);
  return c;
}

/** The balustrades either side, their skirts and handrails, and the landing's lip at the top: painted once, drawn over
 *  the steps' ends. */
const BALU = { x: 60, y: 40, w: 440, h: 260 };
/** (soft glass and steel: painted at under a texel a unit) */
const BALU_RES = 0.75;
function balustrades(ctx: Ctx): void {
  const N = (p: number) => tread(p);
  const P0 = -1.5;
  const P1 = TOP_A + 0.9;
  const pts = (u: number, dy: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let p = P0; p <= P1 + 1e-6; p += 0.1) out.push([sx(u, ZC + p), sy(N(p) + dy, ZC + p)]);
    return out;
  };
  const band = (u: number, y0: number, y1: number): Path2D => {
    const a = pts(u, y1);
    const b = pts(u, y0).reverse();
    const path = new Path2D();
    [...a, ...b].forEach(([px, py], i) => (i ? path.lineTo(px, py) : path.moveTo(px, py)));
    path.closePath();
    return path;
  };
  for (const side of [0, 1]) {
    const ub = side === 0 ? UL - 0.05 : UR + 0.05;
    // the skirt: polished steel beside the steps, catching the light in streaks
    const sk = band(ub, -0.06, 0.16);
    ctx.fillStyle = side === 0 ? '#9aa2ac' : '#7a828c';
    ctx.fill(sk);
    ctx.save();
    ctx.clip(sk);
    for (let p = P0; p < P1; p += 0.7) {
      const xx = sx(ub, ZC + p);
      ctx.fillStyle = rgba('#ffffff', 0.25);
      ctx.fillRect(xx - 2, 0, 3, H);
    }
    ctx.restore();
    ctx.strokeStyle = rgba('#2a2e36', 0.6);
    ctx.lineWidth = 1;
    ctx.stroke(sk);
    // the glass: very faint, its panels' joints, light along its top and its foot, the room in it
    const gl = band(ub, 0.16, 1.0);
    ctx.fillStyle = rgba('#d8f0f4', 0.1);
    ctx.fill(gl);
    ctx.save();
    ctx.clip(gl);
    for (let p = P0; p < P1; p += 0.05) {
      const xx = sx(ub, ZC + p);
      const a = (vnoise(p * 1.5, side * 9, 4) - 0.5) * 0.16 + 0.04;
      if (a <= 0) continue;
      ctx.fillStyle = rgba('#ffffff', a);
      ctx.fillRect(xx, 0, Math.max(1, (F / (ZC + p) ** 2) * 0.05), H);
    }
    ctx.restore();
    for (let p = 0.3; p < P1; p += 1.4) {
      const z = ZC + p;
      ctx.strokeStyle = rgba('#e8f8ff', 0.5);
      ctx.lineWidth = Math.max(0.8, (F / z) * 0.012);
      ctx.beginPath();
      ctx.moveTo(sx(ub, z), sy(N(p) + 0.16, z));
      ctx.lineTo(sx(ub, z), sy(N(p) + 1.0, z));
      ctx.stroke();
    }
    // the handrail: black rubber, a cool sheen along its top, the lit strip under it glowing on the glass
    const hr = band(ub, 1.0, 1.07);
    ctx.fillStyle = '#1c1c24';
    ctx.fill(hr);
    for (const [dy, col, a, lw] of [
      [1.062, '#dce8ff', 0.75, 1.4],
      [1.045, '#8a96b0', 0.45, 2.2],
      [1.008, '#000000', 0.5, 1],
    ] as const) {
      ctx.strokeStyle = rgba(col, a);
      ctx.lineWidth = lw;
      ctx.beginPath();
      pts(ub, dy).forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
    }
    const led = band(ub, 0.86, 1.0);
    const lg = ctx.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, rgba('#e8f4ff', 0.35));
    lg.addColorStop(1, rgba('#e8f4ff', 0.2));
    ctx.fillStyle = lg;
    ctx.fill(led);
    // the newels: the handrail curling down round each end (a half circle in its own plane, towards us at the foot
    // and away at the top)
    for (const [p0, dir] of [
      [P1, 1],
    ] as const) {
      const yc = N(p0) + 0.6;
      ctx.strokeStyle = '#16161c';
      ctx.lineCap = 'round';
      for (let k = 0; k < 16; k++) {
        const th0 = Math.PI / 2 - (k / 16) * Math.PI;
        const th1 = Math.PI / 2 - ((k + 1) / 16) * Math.PI;
        const z0 = ZC + p0 + dir * 0.45 * Math.cos(th0);
        const z1 = ZC + p0 + dir * 0.45 * Math.cos(th1);
        ctx.lineWidth = Math.max(2, (F / Math.min(z0, z1)) * 0.1);
        ctx.beginPath();
        ctx.moveTo(sx(ub, z0), sy(yc + 0.45 * Math.sin(th0), z0));
        ctx.lineTo(sx(ub, z1), sy(yc + 0.45 * Math.sin(th1), z1));
        ctx.stroke();
      }
    }
  }
  // the landing's comb plate at the top: a steel lip across the steps, its light line
  const zt = ZC + TOP_A;
  ctx.fillStyle = '#b8bec8';
  ctx.fillRect(sx(UL - 0.05, zt), sy(YT, zt) - 2.2, sx(UR + 0.05, zt) - sx(UL - 0.05, zt), 2.6);
  ctx.fillStyle = rgba('#fff2c8', 0.8);
  ctx.fillRect(sx(UL, zt), sy(YT, zt) - 2.4, sx(UR, zt) - sx(UL, zt), 0.8);
}

// ——— the banner ———

const BAN = { u0: -2.15, u1: -0.15, y0: 2.75, y1: 4.0, z: 6.2 };
function bannerArt(): HTMLCanvasElement {
  const w = (sx(BAN.u1, BAN.z) - sx(BAN.u0, BAN.z)) * 2;
  const h = ((BAN.y1 - BAN.y0) * F * 2) / BAN.z;
  const [c, x] = makeCanvas(w + 4, h + 4);
  x.translate(2, 2);
  // red cloth with a gold border, hung on a rod, a little wave across it
  const g = x.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#a8141a');
  g.addColorStop(0.3, '#e0262a');
  g.addColorStop(0.55, '#c81c22');
  g.addColorStop(0.8, '#e8302e');
  g.addColorStop(1, '#a8141a');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  x.strokeStyle = '#ffd040';
  x.lineWidth = h * 0.05;
  x.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
  x.fillStyle = '#fff6e0';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = `800 ${h * 0.34}px Fredoka, sans-serif`;
  x.fillText('BUY 1 GET 1', w / 2, h * 0.36, w * 0.86);
  x.fillStyle = '#ffd040';
  x.font = `800 ${h * 0.3}px Fredoka, sans-serif`;
  x.fillText('FREE!', w / 2, h * 0.72, w * 0.6);
  // the rod
  x.fillStyle = '#5a5a62';
  x.fillRect(-2, -2, w + 4, h * 0.06);
  return c;
}

// ——— the parts ———

/** The light on the riders: the roof's daylight from above and the left, the shops' warmth on their right, the steel's
 *  cool bounce from below. */
const DAY: FootLight = {
  key: { from: [-0.45, -0.9], lit: '#ffffff', shade: '#9a98b4' },
  wash: '#fffcf8',
  bounce: { col: '#b0b8c8', a: 0.22, h: 0.3 },
  rims: [
    { from: [0.85, -0.3], col: '#ffd8a0', a: 0.75, w: 2.4 },
    { from: [-0.7, -0.6], col: '#ffffff', a: 0.45, w: 1.6 },
  ],
};

interface Parts {
  riders: LitFoot[];
  cols: HTMLCanvasElement[];
  riser: HTMLCanvasElement;
  balu: HTMLCanvasElement;
  banner: HTMLCanvasElement;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const riders: LitFoot[] = [];
  const cols: HTMLCanvasElement[] = [];
  for (const f of RIDERS) {
    const lf = legTop(yield* litFootSteps(f.id, pose({ curl: 0.12, wiggle: [0.15, -0.1, 0.12, -0.1, 0.15] }), RIDE_W, { leg: 50, light: DAY }));
    riders.push(lf);
    yield;
    cols.push(roundLeg(legColumn(lf, { col: '#3a3a4a', a: 0.3 }, 64)));
    yield;
  }
  const riser = riserTile();
  yield;
  const [balu, bx] = makeCanvas(BALU.w * BALU_RES, BALU.h * BALU_RES);
  bx.scale(BALU_RES, BALU_RES);
  bx.translate(-BALU.x, -BALU.y);
  balustrades(bx);
  yield;
  const banner = bannerArt();
  return (partsC.v = { riders, cols, riser, balu, banner });
}
/** A leg's column rounded: daylight down its left side, the shops' warmth on its right edge. */
function roundLeg(c: HTMLCanvasElement): HTMLCanvasElement {
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(c.width * 0.3, 0, c.width * 0.7, 0);
  g.addColorStop(0, rgba('#ffffff', 0.35));
  g.addColorStop(0.15, rgba('#ffffff', 0.1));
  g.addColorStop(0.45, rgba('#000000', 0));
  g.addColorStop(0.8, rgba('#2a2a40', 0.25));
  g.addColorStop(1, rgba('#ffc890', 0.3));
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

/** A rider's local time (s since it stepped on), from -0.6 (hopping in) to LOOP - 0.6. */
const local = (t: number, t0: number) => ((((t - t0 + 0.6) % LOOP) + LOOP) % LOOP) - 0.6;

interface RiderState {
  /** Its sole's place in the world. */
  u: number;
  y: number;
  z: number;
  stance: { tilt: number; sx: number; sy: number; lift: number };
  alpha: number;
  /** The near edge of its step (a), if it's on one, and the step it won (the +1's riser), and the gold's strength. */
  step: number | null;
  plus: number | null;
  gold: number;
  /** The +1's stamp: 0 before it lands, then its age (s). */
  stamp: number;
}

function riderAt(tau: number): RiderState {
  const st = { tilt: 0, sx: 1, sy: 1, lift: 0 };
  // its step's near edge, riding a unit a second, a step further once it's hopped
  const won = tau >= LAND ? 1 : 0;
  const a = S0 + tau + won;
  if (tau > OFF) {
    // stepping off at the top and away into the gallery
    const k = sat((tau - OFF) / (LOOP - 0.6 - OFF));
    const z = ZC + TOP_A + k * 1.2;
    const hop = Math.abs(Math.sin(k * Math.PI));
    return { u: RU, y: YT, z, stance: { ...st, lift: hop * 50 }, alpha: sat(1 - k), step: null, plus: null, gold: 0, stamp: tau - LAND };
  }
  let z = ZC + a + 0.5;
  let y = tread(a);
  // the free step: the crouch, the spring (an arc from its step to the next), the landing's squash
  const cr = ss(CROUCH, HOP, tau) * (1 - ss(HOP, HOP + 0.08, tau));
  if (tau >= HOP && tau < LAND) {
    const k = (tau - HOP) / (LAND - HOP);
    const a0 = S0 + tau;
    z = ZC + a0 + 0.5 + ss(0, 1, k);
    y = lerp(tread(a0), tread(a0 + 1), ss(0, 1, k));
    st.lift = Math.sin(k * Math.PI) * 240;
    st.sy = 1 + Math.sin(k * Math.PI) * 0.1;
    st.sx = 1 - Math.sin(k * Math.PI) * 0.06;
    st.tilt = Math.sin(k * TAU) * 0.04;
  }
  const land = bump(tau, LAND - 0.02, LAND + 0.3);
  st.sy *= 1 - cr * 0.14 - land * 0.16;
  st.sx *= 1 + cr * 0.08 + land * 0.12;
  // riding: a little sway, toes wiggling
  st.tilt += Math.sin(tau * 2.6) * 0.02;
  const gold = Math.max(ss(CROUCH - 0.2, HOP, tau) * (1 - ss(LAND + 0.4, 6, tau)), 0);
  // (rising into the picture from under it)
  return { u: RU, y, z, stance: st, alpha: sat((tau + 0.6) / 0.35), step: tau < HOP ? S0 + tau : a, plus: tau < LAND ? S0 + tau + 1 : a, gold, stamp: tau >= LAND ? tau - LAND : 0 };
}

/** The steps: from the top down, each its tread (where it's below the eye) and its riser; the gold riser and its +1. */
function steps(ctx: Ctx, P: Parts, t: number, rs: RiderState[]): void {
  // (in step with the riders: their steps' edges are S0 past a whole number at their start)
  const off = (((t + S0) % 1) + 1) % 1;
  for (let i = Math.ceil(TOP_A) + 1; i >= -1; i--) {
    const a = i + off - 1;
    if (a > TOP_A || a + 1 < -0.7) continue;
    const z0 = ZC + Math.max(a, -0.7);
    const z1 = ZC + a + 1;
    const y = tread(a);
    const x0 = sx(UL - 0.03, z0);
    const x1 = sx(UR + 0.03, z0);
    // the tread, seen from above where it's below the eye: grooves running back, a yellow edge at its nose and sides
    if (y < EYE - 0.02) {
      const q = [
        [sx(UL - 0.03, z1), sy(y, z1)],
        [sx(UR + 0.03, z1), sy(y, z1)],
        [x1, sy(y, z0)],
        [x0, sy(y, z0)],
      ];
      ctx.fillStyle = '#9ea4ac';
      ctx.beginPath();
      q.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.fill();
      ctx.strokeStyle = rgba('#3a3e46', 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let u = UL + 0.04; u < UR; u += 0.05) {
        ctx.moveTo(sx(u, z0), sy(y, z0));
        ctx.lineTo(sx(u, z1), sy(y, z1));
      }
      ctx.stroke();
      ctx.fillStyle = '#f2c62a';
      const yn = sy(y, z0);
      ctx.fillRect(x0, yn - Math.max(1.5, (F / z0) * 0.04), x1 - x0, Math.max(1.5, (F / z0) * 0.04));
      for (const [ua, ub] of [
        [UL - 0.03, UL + 0.03],
        [UR - 0.03, UR + 0.03],
      ]) {
        ctx.beginPath();
        ctx.moveTo(sx(ua, z0), yn);
        ctx.lineTo(sx(ub, z0), yn);
        ctx.lineTo(sx(ub, z1), sy(y, z1));
        ctx.lineTo(sx(ua, z1), sy(y, z1));
        ctx.fill();
      }
    }
    // the riser: up from the tread before it
    const yb = tread(a - 1);
    if (y - yb > 0.01 && a > -0.7) {
      const top = sy(y, z0);
      const bot = sy(yb, z0);
      ctx.drawImage(P.riser, x0, top, x1 - x0, bot - top);
      // its foot in the shade of the tread before it, the yellow nose along its top
      const g = ctx.createLinearGradient(0, bot - (bot - top) * 0.3, 0, bot);
      g.addColorStop(0, rgba('#1a1c22', 0));
      g.addColorStop(1, rgba('#1a1c22', 0.5));
      ctx.fillStyle = g;
      ctx.fillRect(x0, bot - (bot - top) * 0.3, x1 - x0, (bot - top) * 0.3);
      ctx.fillStyle = '#f2c62a';
      ctx.fillRect(x0, top, x1 - x0, Math.max(1.2, (F / z0) * 0.035));
      // the won step: its riser gold, stamped +1
      for (const r of rs) {
        if (r.plus === null || Math.abs(r.plus - a) > 0.05 || r.gold <= 0) continue;
        goldRiser(ctx, x0, x1, top, bot, r.gold, r.stamp, z0);
      }
    }
  }
}

/** The won step's riser lit gold, its +1 stamped on as the rider lands (a flash, the stamp settling). */
function goldRiser(ctx: Ctx, x0: number, x1: number, top: number, bot: number, gold: number, stamp: number, z: number): void {
  const w = x1 - x0;
  const h = bot - top;
  ctx.save();
  ctx.fillStyle = rgba('#ffb820', 0.4 * gold);
  ctx.fillRect(x0, top, w, h);
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, rgba('#fff0a0', 0.35 * gold));
  g.addColorStop(1, rgba('#ff9a20', 0.1 * gold));
  ctx.fillStyle = g;
  ctx.fillRect(x0, top, w, h);
  glowFast(ctx, (x0 + x1) / 2, (top + bot) / 2, w * 0.7, '#ffcc40', 0.3 * gold);
  // its spill down onto the step in front, and its nose's edge lit white-gold
  glowFast(ctx, (x0 + x1) / 2, bot + h * 0.4, w * 0.55, '#ffb830', 0.35 * gold);
  ctx.restore();
  ctx.fillStyle = rgba('#fffbe0', 0.9 * gold);
  ctx.fillRect(x0, top, w, Math.max(1.5, h * 0.07));
  ctx.fillStyle = rgba('#ffe070', 0.7 * gold);
  ctx.fillRect(x0, top - 1, 2, h + 1);
  ctx.fillRect(x1 - 2, top - 1, 2, h + 1);
  if (stamp > 0) {
    const pop = 1 + Math.exp(-stamp * 9) * 0.6;
    const fs = Math.min(h * 1.05, w * 0.5) * pop * (1 + 0.06 * Math.sin(stamp * 6));
    ctx.save();
    ctx.translate((x0 + x1) / 2, (top + bot) / 2 + fs * 0.04);
    ctx.font = `800 ${fs}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.5, fs * 0.14);
    ctx.strokeStyle = rgba('#7a3a04', gold);
    ctx.strokeText('+1', 0, 0);
    ctx.fillStyle = rgba('#fff6c8', gold);
    ctx.fillText('+1', 0, 0);
    ctx.restore();
    // the stamp's flash
    const fl = Math.exp(-stamp * 7);
    if (fl > 0.02) glowFast(ctx, (x0 + x1) / 2, (top + bot) / 2, w * (0.6 + (1 - fl) * 0.8), '#fff4c0', fl);
  }
  void z;
}

/** A rider: its shadow on its step, its leg on up out of the picture, the foot. */
function rider(ctx: Ctx, P: Parts, i: number, s: RiderState): void {
  const w = (FOOT_U * F) / s.z;
  const x = sx(s.u, s.z);
  const y = sy(s.y, s.z);
  ctx.globalAlpha = s.alpha;
  // its shadow on the tread (seen where the tread is below the eye) or the shade it casts down its riser
  // (smaller and fainter as it leaves the step)
  const up = Math.min(1, s.stance.lift / 240);
  groundShadow(ctx, x + w * 0.05, y + 1, w * 0.5 * (1 - up * 0.4), Math.max(1.2, w * 0.07), 0.7 * (1 - up * 0.6), '#14161c');
  groundShadow(ctx, x + w * 0.03, y + 1, w * 0.3 * (1 - up * 0.4), Math.max(1, w * 0.035), 0.55 * (1 - up), '#08090c');
  drawLegColumn(ctx, P.riders[i], P.cols[i], s.stance, x, y, w, y + 10, RIDE_W);
  drawLitFoot(ctx, P.riders[i], s.stance, x, y, w, RIDE_W);
  // the gold step's light up its toes
  if (s.stamp > 0 && s.gold > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, y, 0, y - w * 0.45);
    g.addColorStop(0, rgba('#ffb830', 0.4 * s.gold));
    g.addColorStop(1, rgba('#ffb830', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y - w * 0.15, w * 0.5, w * 0.3, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** The gold of the free step: sparkles round the rider as it lands, a +1 floating up off it. */
function bonusFx(ctx: Ctx, s: RiderState, tau: number): void {
  const w = (FOOT_U * F) / s.z;
  const x = sx(s.u, s.z);
  const y = sy(s.y, s.z);
  // the glow behind it as the step lights (before the hop)
  const pre = ss(CROUCH - 0.2, HOP, tau) * (1 - ss(HOP, LAND, tau));
  if (pre > 0) glowFast(ctx, x, y - w * 0.2, w * 0.9, '#ffc840', 0.35 * pre);
  // the trail of the spring
  if (tau > HOP && tau < LAND + 0.2) {
    for (let k = 0; k < 8; k++) {
      const q = hash(k * 3.7);
      const age = (tau - HOP) - k * 0.03;
      if (age < 0) continue;
      const px = x + (q - 0.5) * w * 0.9;
      const py = y - w * 0.2 + age * 60 * (0.6 + q);
      glowFast(ctx, px, py, 5, '#fff0a0', 0.9 * sat(1 - age / 0.5));
    }
  }
  const d = tau - LAND;
  if (d > 0 && d < 1.6) {
    // a ring of sparkles out round its toes, a +1 rising off it
    for (let k = 0; k < 12; k++) {
      const ang = (k / 12) * TAU + 0.3;
      const rr = w * (0.3 + d * 1.1);
      const a = sat(1 - d / 0.8);
      if (a <= 0) continue;
      const px = x + Math.cos(ang) * rr;
      const py = y - w * 0.1 + Math.sin(ang) * rr * 0.35;
      star(ctx, px, py, 3 + 3 * a, a);
    }
  }
}

/** A four-point sparkle. */
function star(ctx: Ctx, x: number, y: number, s: number, a: number): void {
  glowFast(ctx, x, y, s * 2.2, '#ffe080', 0.5 * a);
  ctx.fillStyle = rgba('#fffbe0', a);
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x + s * 0.22, y - s * 0.22);
  ctx.lineTo(x + s, y);
  ctx.lineTo(x + s * 0.22, y + s * 0.22);
  ctx.lineTo(x, y + s);
  ctx.lineTo(x - s * 0.22, y + s * 0.22);
  ctx.lineTo(x - s, y);
  ctx.lineTo(x - s * 0.22, y - s * 0.22);
  ctx.closePath();
  ctx.fill();
}

/** The banner on its wires, swaying a little. */
function banner(ctx: Ctx, P: Parts, t: number): void {
  const x0 = sx(BAN.u0, BAN.z);
  const x1 = sx(BAN.u1, BAN.z);
  const y0 = sy(BAN.y1, BAN.z);
  const y1 = sy(BAN.y0, BAN.z);
  const sw = Math.sin((t / LOOP) * TAU * 2) * 0.02;
  ctx.save();
  // its wires up to the roof
  ctx.strokeStyle = rgba('#2a2a30', 0.9);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x0 + 4, y0);
  ctx.lineTo(x0 + 8, 0);
  ctx.moveTo(x1 - 4, y0);
  ctx.lineTo(x1 - 8, 0);
  ctx.stroke();
  ctx.translate((x0 + x1) / 2, y0);
  ctx.rotate(sw);
  // its shade on the cloth's lower edge, then the cloth
  ctx.drawImage(P.banner, -(x1 - x0) / 2 - 1, -1, x1 - x0 + 2, y1 - y0 + 2);
  ctx.restore();
}

/** Glints running up the handrails (they move with the steps). */
function railGlints(ctx: Ctx, t: number): void {
  for (const ub of [UL - 0.05, UR + 0.05])
    for (let k = 0; k < 4; k++) {
      const p = ((k * 2 + t) % LOOP) + 1;
      const z = ZC + p;
      if (z < 1.2) continue;
      const x = sx(ub, z);
      const y = sy(tread(p) + 1.09, z);
      if (y < 0 || y > H) continue;
      glowFast(ctx, x, y, Math.max(3, 30 / z), '#e8f2ff', 0.45 * sat((TOP_A + 0.6 - p) / 1.5) * sat((p - 1) / 1.2));
    }
}

/** Motes in the sun's shafts (whole loops of their drift). */
function motes(ctx: Ctx, t: number): void {
  for (let i = 0; i < 26; i++) {
    const bx = 180 + hash(i * 3.1) * 340;
    const by = 20 + hash(i * 5.7) * 220;
    const ph = hash(i * 9.3);
    const x = bx + Math.sin((t / LOOP) * TAU + ph * TAU) * 8;
    const y = ((by - (t / LOOP) * 240 + 480) % 240) + 20;
    const a = 0.25 + 0.25 * Math.sin((t / LOOP) * TAU * 3 + ph * TAU);
    if (a <= 0) continue;
    ctx.fillStyle = rgba('#fff6dc', a);
    ctx.fillRect(x, y, 1.2, 1.2);
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  const taus = RIDERS.map((r) => local(t, r.t0));
  const rs = taus.map((tau) => riderAt(tau));
  steps(ctx, P, t, rs);
  ctx.drawImage(P.balu, BALU.x, BALU.y, BALU.w, BALU.h);
  railGlints(ctx, t);
  // the riders far to near, the banner at its depth among them
  const order = rs.map((s, i) => ({ i, z: s.z })).sort((a, b) => b.z - a.z);
  let banned = false;
  for (const { i, z } of order) {
    if (!banned && z < BAN.z) {
      banner(ctx, P, t);
      banned = true;
    }
    rider(ctx, P, i, rs[i]);
    bonusFx(ctx, rs[i], taus[i]);
  }
  if (!banned) banner(ctx, P, t);
  motes(ctx, t);
}

const STILL_T = LAND + 0.18;

export const BOGO_CARD: CardSceneSpec = {
  id: 'bogo',
  frame: 'window',
  motion: 'moving',
  focus: { x: 285, y: 160, r: 110 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff8ee', 0.03, { warm: '#ffd8a0', cool: '#5a7ab8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.22, '#1a1620', 0.55),
};

registerCardScene(BOGO_CARD, (k) => {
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
