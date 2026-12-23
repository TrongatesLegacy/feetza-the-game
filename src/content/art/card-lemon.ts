// Zesty Lemon's card (Rare: a still and one idle beat; pick ZL7 from the feet budget re-gate, the fizz; painted in Rare
// batch 32, 2026-12-17). The card gives a smack a chance to splash the feet round it, so: a tall glass of sparkling
// water in a café, a lemon slice plunging into it, a crown of splash thrown up over the rim and drops flying out onto
// the rims of the glasses beside it. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the low sun behind the glass, through the café's
// window: the drink glows lemon-yellow with it (the light comes through, not off it), the crown's walls and drops are
// rim-bright against the café's warm plum shade, the glass's walls are bright lines with dark bands inside them where
// the light can't get through. The glass, the drink and the café are painted pixel by pixel (the drink shows the window
// flipped through it, as a full glass does); the crown and the drops are crisp sheets and beads with rims.
//
// Far to near: the café (a window, the sun low in it, warm bokeh, the shade), the neighbouring glasses' rims, the glass
// and the drink with its streams of bubbles (still); the crown's back wall, the slice, the crown's front wall with its
// jets and drops (sprites). Live: the crown sinks back and the slice rocks up, then it plunges again: the crown
// springs up, drops are flung out, a flash where it went in. And all loop (the ambient) the fizz: the streams of
// bubbles rising from their points down the glass, swelling as they go and popping at the surface, the air under the
// slice trembling and lifting to it (the still's bubbles are a stillOnly sprite: live they rise).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, flash, rareLive } from '../../art/scene/rare';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, type CardSprite, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#1a0c10';

/** The glass: its middle, its rim's height and its outer half-width there (a little narrower towards the foot), the
 *  rim's depth (seen from a little above), the wall's thickness. */
const GX = 280;
const RIM = 124;
const RIM_RY = 12;
const WALL = 6;
const glassW = (y: number): number => 82 - (y - RIM) * 0.04;
/** The drink's surface: its middle's height and depth. */
const SURF = 138;
const SURF_RY = 10.5;
/** The sun low behind the glass (through the window), and the light: the drink, glowing with it. */
const SUN = { x: 316, y: 196, r: 15 };
const L = keyLight({ x: GX + 14, y: 170, col: '#ffd84a', reach: 230, dark: '#1a0c16', fill: '#5a4660', hot: '#fffbe0', rimCol: '#fff2b0' });
/** The crown: where the slice went in (on the surface), its base's half-widths, its top's half-widths and its height. */
const CR = { x: 292, y: SURF + 1, rx: 50, ry: 8.5, rxT: 78, ryT: 13, h: 60 };
/** The slice: its middle, its radius, its turn (its plane tipped towards us: ry/rx), half of it under the surface. */
const SL = { x: 298, y: 142, r: 48, rot: -0.82, tip: 0.6 };
/** The waterline across the slice, and how far the drink bends what's under it sideways. */
const WL = SURF + 2;
const BEND = 5;
/** The neighbouring glasses: their middles, rims' heights, half-widths (only their rims and tops show). */
const NEIGH = [
  { x: 46, y: 214, hw: 52, ry: 8, tint: [255, 190, 110] as RGB },
  { x: 520, y: 224, hw: 46, ry: 7, tint: [200, 230, 255] as RGB },
];

// ——— noise and colour ———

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
/** A soft shoulder for bright values (so a hot light rolls off to white rather than clipping). */
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…255, alpha 0…1); the result is laid over what's painted. `ss` samples a pixel ss × ss times (for fine edges). */
function pixels(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, px: (x: number, y: number, out: Float32Array) => void, ss = 1): void {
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
  const n = ss * ss;
  for (let j = 0; j < NJ; j++) {
    for (let i = 0; i < NI; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let s = 0; s < n; s++) {
        const x = (I0 + i + ((s % ss) + 0.5) / ss - m.e) / k;
        const y = (J0 + j + (Math.floor(s / ss) + 0.5) / ss - m.f) / k;
        out[3] = 0;
        px(x, y, out);
        const al = Math.min(1, Math.max(0, out[3]));
        if (al <= 0) continue;
        r += out[0] * al;
        g += out[1] * al;
        b += out[2] * al;
        a += al;
      }
      if (a <= 0) continue;
      const q = (j * NI + i) * 4;
      d[q] = r / a;
      d[q + 1] = g / a;
      d[q + 2] = b / a;
      d[q + 3] = (a / n) * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

// ——— the café ———

/** The café's bokeh: out-of-focus lights (x, y, radius, warmth 0 cool … 1 gold, strength). Outside the window: the
 *  street in the low sun; inside: a pendant lamp or two in the shade. */
const BOKEH: [number, number, number, number, number][] = [];
for (let i = 0; i < 16; i++) {
  const x = 170 + hash(i, 1) * 300;
  const y = 30 + hash(i, 2) * 180;
  BOKEH.push([x, y, 5 + hash(i, 3) * 8, 0.6 + hash(i, 4) * 0.4, 0.2 + hash(i, 5) * 0.35]);
}
BOKEH.push([40, 40, 18, 1, 0.5], [100, 18, 12, 0.9, 0.35], [520, 54, 16, 1, 0.45], [480, 24, 10, 0.8, 0.3], [130, 120, 9, 0.7, 0.25]);

/** Old bottles on the window's sill: x, width, height, glass colour. */
const BOTTLES: [number, number, number, string][] = [
  [172, 16, 46, '#3a7a3a'],
  [192, 12, 34, '#a8601a'],
  [398, 14, 40, '#7a8a3a'],
  [424, 18, 52, '#2a6a5a'],
  [446, 11, 30, '#b8781a'],
];

/** The café behind, as the eye sees it past the glass: a plum shade, the window's warm haze (its frame soft and dark),
 *  the sun low in it, gold bokeh through it. Plain colour (no alpha): the drink samples it, flipped. */
function cafe(x: number, y: number): RGB {
  const t = y / H;
  let c = lerp3(hex('#26131c'), hex('#170a12'), smooth(0.2, 1, t));
  // the window: a warm haze, brighter towards the sun, its frame and mullions soft and dark
  const win = smooth(150, 176, x) * (1 - smooth(452, 480, x)) * smooth(14, 36, y) * (1 - smooth(244, 270, y));
  const dsun = Math.hypot(x - SUN.x, (y - SUN.y) * 1.1);
  let w = lerp3(hex('#3a2026'), hex('#b87a40'), Math.exp(-dsun / 120));
  w = lerp3(w, hex('#7a5a6a'), smooth(0.5, 0.8, fbm(x * 0.01, y * 0.01, 3)) * 0.3);
  const mull = Math.max(1 - smooth(3, 9, Math.abs(x - 410)), 1 - smooth(3, 9, Math.abs(y - 72)) * smooth(150, 176, x) * (1 - smooth(452, 480, x)));
  w = lerp3(w, hex('#2a1418'), mull * 0.85);
  c = lerp3(c, w, win * 0.85);
  // the sun's glow over all of it, and the sun itself low in the window
  c = lerp3(c, hex('#ffb44a'), Math.exp(-dsun / 60) * 0.6);
  c = lerp3(c, hex('#ffe9a0'), Math.exp(-dsun / 26) * 0.8);
  c = lerp3(c, hex('#fffbe8'), 1 - smooth(SUN.r - 2, SUN.r + 2, dsun));
  // the window's sill (a dark ledge across its foot) and a row of old bottles on it, the sun coming through their
  // coloured glass, their edges lit
  const sill = smooth(242, 246, y) * (1 - smooth(258, 262, y)) * smooth(150, 170, x) * (1 - smooth(458, 478, x));
  c = lerp3(c, hex('#140810'), sill * 0.9);
  for (const [bx, bw, bh, col] of BOTTLES) {
    const top = 244 - bh;
    const neck = y < top + bh * 0.35;
    const hwB = neck ? bw * 0.22 : bw * 0.5;
    const shoulder = neck ? 0 : 1 - smooth(top + bh * 0.35, top + bh * 0.5, y);
    const hwS = hwB - shoulder * bw * 0.25;
    const dxb = Math.abs(x - bx);
    if (y < top || y > 245 || dxb > hwS + 1) continue;
    const inside = 1 - smooth(hwS - 0.8, hwS + 0.8, dxb);
    const lit = Math.exp(-Math.hypot(x - SUN.x, y - SUN.y) / 140);
    let bc = lerp3(hex(col), [255, 240, 200], smooth(0.5, 1, dxb / hwS) * 0.35);
    bc = bc.map((v) => v * (0.35 + 0.9 * lit)) as RGB;
    // an edge lit on the sun's side
    const rimB = smooth(0.7, 0.95, (x - bx) / hwS * Math.sign(SUN.x - bx)) * 0.6;
    bc = lerp3(bc, hex('#ffe8b0'), rimB * lit * 1.5);
    c = lerp3(c, bc, inside * 0.9);
  }
  // bokeh: soft discs with a brighter edge, gold in the window, dimmer outside it
  for (const [bx, by, br, warm, a] of BOKEH) {
    const d = Math.hypot(x - bx, y - by);
    if (d > br + 0.8) continue;
    const disc = 1 - smooth(br - 0.8, br + 0.8, d);
    const edge = smooth(br * 0.7, br, d) * 0.6;
    const col = lerp3(hex('#ff9a6a'), hex('#ffd98a'), warm);
    c = lerp3(c, col, disc * a * (0.6 + edge));
  }
  // the café's shade: a chair's back and a plant as soft dark shapes at the sides
  const chair = (1 - smooth(6, 14, Math.abs(x - 112 - (y - 150) * 0.1))) * smooth(120, 140, y);
  const leaves = smooth(0.55, 0.7, fbm(x * 0.03 + 7, y * 0.03, 3)) * smooth(470, 500, x) * (1 - smooth(130, 200, y));
  c = lerp3(c, hex('#120810'), Math.max(chair, leaves) * 0.8);
  return c;
}

function cafePx(x: number, y: number, o: Float32Array): void {
  const c = cafe(x, y);
  o[0] = tone(c[0]);
  o[1] = tone(c[1]);
  o[2] = tone(c[2]);
  o[3] = 1;
}

// ——— the glasses ———

/** A neighbouring glass, out of focus at the edge: its rim's ellipse and the top of its walls, the café through it a
 *  little flipped, its drink fading into the shade below; the sun catching its rim's far side. */
function neighbourPx(n: (typeof NEIGH)[number]): (x: number, y: number, o: Float32Array) => void {
  return (x, y, o) => {
    const dx = (x - n.x) / n.hw;
    if (Math.abs(dx) > 1.02) return;
    const nz = Math.sqrt(Math.max(0, 1 - dx * dx));
    const back = n.y - n.ry * nz;
    const front = n.y + n.ry * nz;
    if (y < back - 1.2) return;
    const fade = 1 - smooth(n.y + 26, n.y + 80, y);
    if (fade <= 0) return;
    let c = cafe(n.x - (x - n.x) * 0.5, y - 20);
    // the drink in it: amber or clear, darker away from the light
    const drink = smooth(n.y + 6, n.y + 12, y);
    c = lerp3(c, [(c[0] * n.tint[0]) / 255, (c[1] * n.tint[1]) / 255, (c[2] * n.tint[2]) / 255], 0.6 * drink);
    c = c.map((v) => v * (0.75 + 0.3 * nz)) as RGB;
    // its drink lit by the sun at its surface, the ripples where drops landed
    c = lerp3(c, [n.tint[0], n.tint[1] * 0.9, n.tint[2] * 0.6], drink * (1 - smooth(n.y + 8, n.y + 40, y)) * 0.35);
    // its walls: a bright line at each side, a darker band inside it
    const wall = smooth(0.86, 0.95, Math.abs(dx));
    c = lerp3(c, hex('#0e0608'), smooth(0.8, 0.88, Math.abs(dx)) * (1 - wall) * 0.5);
    c = lerp3(c, hex('#ffe6b0'), wall * 0.9);
    // the rim: a bright ring, the far side brightest against the window
    const rimD = Math.min(Math.abs(y - back), Math.abs(y - front));
    const rim = 1 - smooth(0.9, 2.2, rimD);
    c = lerp3(c, hex(y < n.y ? '#fff6d8' : '#f0d4a0'), rim * (y < n.y ? 1 : 0.8));
    o[0] = tone(c[0]);
    o[1] = tone(c[1]);
    o[2] = tone(c[2]);
    o[3] = fade * (1 - smooth(0.98, 1.02, Math.abs(dx))) * smooth(back - 1.2, back, y);
  };
}

/** The ice in the drink: each cube's middle, half-size and turn (the top one floating at the surface). */
const ICE: [number, number, number, number][] = [
  [236, 160, 17, 0.38],
  [244, 204, 16, -0.3],
  [330, 236, 15, 0.2],
];

/** An ice cube at (x, y), or null: its colour over the drink behind it (clearer, cooler, a frosted heart, its edges
 *  bright lines and dark ones where the light bends). */
function ice(x: number, y: number, behind: RGB): RGB | null {
  for (const [cx, cy, s, rot] of ICE) {
    const c = Math.cos(-rot);
    const sn = Math.sin(-rot);
    const lx = ((x - cx) * c - (y - cy) * sn) / s;
    const ly = ((x - cx) * sn + (y - cy) * c) / s;
    // a rounded square (a superellipse), its top face a thin band seen from a little above
    const d = Math.pow(Math.abs(lx) ** 5 + Math.abs(ly) ** 5, 0.2);
    if (d > 1.02) continue;
    const e = smooth(0.8, 0.98, d);
    let col = lerp3(behind, [behind[0] * 0.8 + 50, behind[1] * 0.85 + 52, behind[2] * 0.9 + 60], 0.7);
    // the frosted heart, cloudy white
    const frost = (1 - smooth(0.2, 0.6, d)) * smooth(0.35, 0.7, fbm(lx * 2 + cx, ly * 2, 3));
    col = lerp3(col, hex('#fbf6e8'), frost * 0.55);
    // its top face (lighter) and a crack
    col = lerp3(col, hex('#fff8dc'), smooth(-0.62, -0.75, ly) * 0.35);
    const crack = 1 - smooth(0.01, 0.04, Math.abs(ly - lx * 0.6 - 0.1));
    col = lerp3(col, hex('#ffffff'), crack * smooth(0.7, 0.3, d) * 0.6);
    // its edges: a dark line inside, a bright one at the very edge (lit from behind)
    col = lerp3(col, hex('#5a3a10'), e * (1 - smooth(0.96, 1, d)) * 0.6);
    col = lerp3(col, hex('#fffbe8'), smooth(0.95, 0.99, d) * 0.9);
    return col;
  }
  return null;
}

/** The drink's colour where the eye looks through it at (x, y): the window flipped and squeezed through the glass's
 *  lens, tinted pale lemon and glowing with the sun behind it (brightest at its height, a deeper lemon at the foot),
 *  dark bands just inside the walls (light that can't get through at a slant), a haze of fizz, the ice. `u` is across
 *  the glass, −1…1. */
function drink(x: number, y: number, u: number): RGB {
  const c0 = cafe(GX - (x - GX) * 0.45, y + (y - SUN.y) * 0.15);
  let c: RGB = [c0[0] * 1.25, c0[1] * 1.15, c0[2] * 0.55];
  // its own glow: lemon, from the sun through it
  const glow = Math.exp(-Math.hypot((x - SUN.x) * 0.8, y - SUN.y) / 90);
  const body = 0.5 + 0.5 * (1 - smooth(150, 320, y));
  c = [c[0] + 250 * (0.26 * body + 0.55 * glow), c[1] + 236 * (0.26 * body + 0.55 * glow), c[2] + 96 * (0.2 * body + 0.5 * glow)];
  // a deeper lemon towards the sides and the foot, where the light goes through more of it
  const deep = smooth(0.4, 0.92, Math.abs(u)) * 0.6 + smooth(200, 300, y) * 0.55;
  c = lerp3(c, [c[0] * 0.78, c[1] * 0.6, c[2] * 0.25], deep);
  const cube = ice(x, y, c);
  if (cube) c = cube;
  // the dark bands inside the walls
  const band = smooth(0.8, 0.9, Math.abs(u)) * (1 - smooth(0.93, 0.97, Math.abs(u)));
  c = lerp3(c, hex('#4a3008'), band * 0.7);
  // fizz: a fine haze of tiny bubbles, brighter in the light
  const fz = smooth(0.62, 0.8, vnoise(x * 0.9, y * 0.35 + x * 0.1));
  c = lerp3(c, hex('#fffbe8'), fz * 0.2 * (0.4 + glow));
  return c;
}

/** The glass pixel by pixel: the opening at the top (the back wall's inside, the drink's surface), the drink seen
 *  through the front wall, the air between the rim and the surface, the walls as bright lines with an ink edge, two
 *  reflections down the front (the café's door, cool and soft; a sharp warm one). */
function glassPx(x: number, y: number, o: Float32Array): void {
  const hw = glassW(y);
  const dx = x - GX;
  const u = dx / hw;
  if (Math.abs(u) > 1.03) return;
  const uc = Math.max(-1, Math.min(1, u));
  const nz = Math.sqrt(1 - uc * uc);
  const rimBack = RIM - RIM_RY * nz;
  const rimFront = RIM + RIM_RY * nz;
  if (y < rimBack - 1.5) return;
  const ihw = hw - WALL;
  const ui = Math.max(-1, Math.min(1, dx / ihw));
  const nzi = Math.sqrt(1 - ui * ui);
  const surfBack = SURF - SURF_RY * nzi;
  const surfFront = SURF + SURF_RY * nzi;
  let c: RGB;
  if (y < surfBack || (y > rimFront && y < surfFront)) {
    // air in the glass: the café through it, a faint cool tint
    const b = cafe(x + dx * 0.04, y);
    c = [b[0] * 0.92 + 6, b[1] * 0.95 + 8, b[2] + 12];
  } else if (y <= surfFront) {
    // the drink's surface from above: the lemon glow coming up through it, bright where it meets the walls
    c = drink(x, y + 20, ui);
    const men = smooth(0.82, 0.97, Math.abs(ui));
    c = lerp3(c, hex('#fff4c0'), 0.25 + men * 0.5);
    // the fizz breaking on it
    const pop = smooth(0.78, 0.9, vnoise(x * 0.5, y * 1.3));
    c = lerp3(c, hex('#fffbe8'), pop * 0.5);
  } else c = drink(x, y, u);
  // the walls: seen on their edge at the sides, a bright line with a dark one inside it; an ink line outside
  const wt = (Math.abs(dx) - ihw) / WALL;
  if (wt > -0.4) {
    const inner = (1 - smooth(0.05, 0.3, Math.abs(wt - 0.05))) * 0.7;
    const bright = smooth(0.25, 0.5, wt) * (1 - smooth(0.75, 0.92, wt));
    c = lerp3(c, hex('#2a1408'), inner);
    c = lerp3(c, hex('#fff4cc'), bright * (0.75 + 0.25 * smooth(220, 120, Math.abs(y - SUN.y))));
  }
  // a cool tint at the glass's edges (the café's shade in it)
  c = lerp3(c, hex('#9aa0d0'), smooth(0.86, 0.97, Math.abs(u)) * 0.25);
  // the front's reflections: a soft cool one at the left (a door in the shade), a crisp warm one at the right
  if (y > rimFront) {
    const r1 = Math.exp(-(((u + 0.55) / 0.09) ** 2)) * 0.2 + (1 - smooth(0.012, 0.035, Math.abs(u + 0.62))) * 0.85 * (1 - smooth(230, 300, y));
    const r2 = (1 - smooth(0.008, 0.03, Math.abs(u - 0.7))) * 0.75 * smooth(rimFront, rimFront + 30, y) * (1 - smooth(200, 300, y));
    const r3 = Math.exp(-(((u + 0.78) / 0.025) ** 2)) * 0.45 * (1 - smooth(150, 280, y));
    c = lerp3(c, hex('#d8d0f0'), r1 + r3);
    c = lerp3(c, hex('#fffbe8'), r2);
  }
  const ink = smooth(0.96, 1.0, Math.abs(u));
  c = lerp3(c, hex(INK), ink);
  o[0] = tone(c[0]);
  o[1] = tone(c[1]);
  o[2] = tone(c[2]);
  o[3] = (1 - smooth(1.0, 1.03, Math.abs(u))) * smooth(rimBack - 1.5, rimBack, y);
}

/** The rim: the glass's lip, a ring that catches the sun (its back half bright against the window, its front a
 *  thicker lip with an ink edge under it). `half` 'back' or 'front'. */
function rim(ctx: Ctx, half: 'back' | 'front'): void {
  const hw = glassW(RIM);
  const [a0, a1] = half === 'back' ? [Math.PI, TAU] : [0, Math.PI];
  ctx.save();
  ctx.lineCap = 'round';
  if (half === 'front') {
    ctx.strokeStyle = rgba(INK, 0.8);
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(GX, RIM + 0.8, hw - 0.5, RIM_RY, 0, a0, a1);
    ctx.stroke();
  }
  ctx.strokeStyle = half === 'back' ? rgba('#fff2c0', 0.85) : '#fff8dc';
  ctx.lineWidth = half === 'back' ? 1.6 : 2.2;
  ctx.beginPath();
  ctx.ellipse(GX, RIM, hw - 1, RIM_RY, 0, a0, a1);
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffd860', 0.35);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(GX, RIM, hw - 1, RIM_RY, 0, a0, a1);
  ctx.stroke();
  ctx.restore();
}

// ——— the bubbles ———

/** The streams of bubbles rising through the drink (from nucleation points down the glass), and the sheath of air the
 *  slice dragged down with it: each x, y, radius. */
const BUBBLES: [number, number, number][] = [];
/** The streams: where each rises from (x), how many bubbles the still caught in it, its drift as it rises. */
const STREAMS = [
  [GX - 46, 14, 0.4],
  [GX - 22, 10, -0.6],
  [GX + 8, 8, 0.3],
  [GX + 38, 12, -0.3],
  [GX - 56, 8, 0.2],
  [GX + 54, 9, 0.5],
] as const;
/** A stream's bubble at height y: its x and its radius before its own jitter (they swell as they rise). */
const streamX = (sx: number, drift: number, y: number): number => sx + Math.sin(y * 0.05 + sx) * 3 + drift * (300 - y) * 0.05;
const streamR = (y: number): number => 1.4 + (1 - y / 300) * 2.2;
for (const [sx, n, drift] of STREAMS) {
  let y = 296;
  for (let i = 0; i < n; i++) {
    const r = streamR(y) + hash(sx, i) * 1.2;
    BUBBLES.push([streamX(sx, drift, y), y, r]);
    y -= 9 + hash(i, sx) * 14 + r * 2;
    if (y < SURF + 30) break;
  }
}
// the slice's trail: a cloud of air under it
for (let i = 0; i < 26; i++) {
  const a = hash(i, 91) * TAU;
  const d = Math.sqrt(hash(i, 92)) * 30;
  BUBBLES.push([SL.x + 14 + Math.cos(a) * d * 0.8, SL.y + 52 + Math.sin(a) * d * 0.9 + hash(i, 93) * 10, 1.2 + hash(i, 94) * 3.4]);
}

/** A bubble in the drink: crisp, a dark ring where the light bends away, its lit far side, a hot glint. */
function bubble(ctx: Ctx, x: number, y: number, r: number, a = 1): void {
  ctx.fillStyle = rgba('#fff8d0', 0.22 * a);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#6a3a08', 0.75 * a);
  ctx.lineWidth = Math.max(0.6, r * 0.35);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.85, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fffbe8', 0.9 * a);
  ctx.lineWidth = Math.max(0.5, r * 0.25);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.8, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', a);
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y - r * 0.35, Math.max(0.45, r * 0.22), 0, TAU);
  ctx.fill();
}

/** The drink's region (for clipping what's in it): the inside of the glass below the surface's ellipse. */
function drinkPath(p: Path2D): void {
  const top = glassW(SURF) - WALL - 0.5;
  const bot = glassW(H + 10) - WALL - 0.5;
  p.moveTo(GX - top, SURF);
  p.ellipse(GX, SURF, top, SURF_RY, 0, Math.PI, 0, true);
  p.lineTo(GX + bot, H + 10);
  p.lineTo(GX - bot, H + 10);
  p.closePath();
}

// ——— the slice ———

/** The slice's local frame: a point on its face (radius-relative, its plane) to the card. */
function slicePt(lx: number, ly: number): [number, number] {
  const c = Math.cos(SL.rot);
  const s = Math.sin(SL.rot);
  const x = lx * SL.r;
  const y = ly * SL.r * SL.tip;
  return [SL.x + x * c - y * s, SL.y + x * s + y * c];
}

/** The lemon slice pixel by pixel: the rind (a ring of glossy yellow with pores, its cut edge showing on the side we
 *  see), the white pith, ten segments of pulp (juice sacs, glowing gold with the sun behind them, white membranes
 *  between), the white heart; the part under the surface greener and dimmer through the drink. */
function slicePx(x: number, y: number, o: Float32Array): void {
  const c = Math.cos(-SL.rot);
  const s = Math.sin(-SL.rot);
  // under the surface it's seen through the drink, bent: shifted a little, as a straw in a glass is
  const under = y > WL;
  const dx = x - SL.x - (under ? BEND : 0);
  const dy = y - SL.y;
  const lx = (dx * c - dy * s) / SL.r;
  // the rind's thickness: the face is offset a little, the edge band between the two ellipses
  const ly0 = (dx * s + dy * c) / (SL.r * SL.tip);
  const rr = Math.hypot(lx, ly0);
  const edgeOff = 0.1;
  const rrE = Math.hypot(lx, ly0 + edgeOff);
  let col: RGB;
  let a = 1;
  let glow = 0;
  if (rr > 1) {
    // the cut edge of the rind, seen past the face: a band of yellow peel, its pith inside, shaded
    if (rrE > 1 || ly0 < 0) return;
    const t = (1 - rrE) / 0.04;
    col = lerp3(hex('#c89a18'), hex('#f2e6b0'), smooth(0.3, 0.9, t));
    col = col.map((v) => v * 0.72) as RGB;
    a = 1 - smooth(0.995, 1.01, rrE);
  } else {
    const ang = Math.atan2(ly0, lx);
    if (rr > 0.9) {
      // the rind: glossy yellow, pores, a darker outer edge
      const t = (rr - 0.9) / 0.1;
      col = lerp3(hex('#ffd82a'), hex('#d8a010'), smooth(0.4, 1, t));
      col = lerp3(col, hex('#a87808'), smooth(0.6, 0.85, vnoise(ang * 40, t * 4)) * 0.4);
      glow = 0.35;
    } else if (rr > 0.79) {
      col = hex('#fbf6dc');
      glow = 0.6;
    } else {
      // ten segments: juice sacs (little teardrops along the radius), white membranes between, the white heart
      const seg = (ang / TAU) * 10;
      const f = seg - Math.floor(seg) - 0.5;
      const memb = 1 - smooth(0.045, 0.1, Math.abs(f) * (0.3 + rr));
      const heart = 1 - smooth(0.1, 0.16, rr);
      const sacs = vnoise(rr * 22, f * 8 + Math.floor(seg) * 3);
      col = lerp3(hex('#f8c020'), hex('#fff08a'), smooth(0.3, 0.8, sacs));
      // each segment deeper towards its outer end and along its membranes
      col = lerp3(col, hex('#d88a08'), (smooth(0.5, 0.8, rr) * 0.45 + smooth(0.25, 0.45, Math.abs(f)) * 0.3));
      col = lerp3(col, hex('#fffbe8'), Math.max(memb * smooth(0.12, 0.2, rr), heart) * 0.9);
      // a seed
      const sd = Math.hypot(lx - 0.28, ly0 - 0.2);
      if (sd < 0.08) col = lerp3(col, hex('#f6ecc4'), 1 - smooth(0.05, 0.08, sd));
      glow = 1 - memb * 0.5;
    }
  }
  // the sun behind it comes through the pulp: brighter on the side towards it, a glossy wet sheen
  const lit = 0.75 + 0.35 * (1 - smooth(-0.6, 0.8, lx * 0.6 + ly0 * 0.8));
  let R = col[0] * lit + 60 * glow;
  let G = col[1] * lit + 46 * glow;
  let B = col[2] * lit * 0.9;
  // under the surface: through the drink, washed towards its lemon and a little dimmer, the edge softer
  if (under) {
    R = R * 0.5 + 118;
    G = G * 0.5 + 108;
    B = B * 0.3 + 40;
  }
  const ink = smooth(0.985, 1.0, rr > 1 ? rrE : rr) * (rr > 1 ? 1 : smooth(0.9, 1, rr)) * (under ? 0.45 : 1);
  o[0] = tone(R * (1 - ink) + 40 * ink);
  o[1] = tone(G * (1 - ink) + 22 * ink);
  o[2] = tone(B * (1 - ink) + 6 * ink);
  o[3] = a * (1 - smooth(1.0, 1.015, Math.min(rr, rrE))) * (under ? 0.88 : 1);
}

/** The slice's box: its disc and a margin for the rind's ink and glint. */
const SLICE_BOX = { x: SL.x - SL.r - 6, y: SL.y - SL.r - 6, w: SL.r * 2 + 12, h: SL.r * 2 + 12 };

/** The slice: painted, its wet sheen along the rind on the sun's side, the waterline where it cuts the surface (a
 *  bright meniscus), drops running off its top. */
function slice(ctx: Ctx): void {
  pixels(ctx, SLICE_BOX, slicePx, 2);
  // the waterline: where its face cuts the surface (found along the row), a bright meniscus and a little ripple
  const c = Math.cos(-SL.rot);
  const sn = Math.sin(-SL.rot);
  let x0 = SL.x;
  let x1 = SL.x;
  for (let x = SL.x - SL.r - 4; x < SL.x + SL.r + 4; x += 0.5) {
    const lx = ((x - SL.x) * c - (WL - SL.y) * sn) / SL.r;
    const ly = ((x - SL.x) * sn + (WL - SL.y) * c) / (SL.r * SL.tip);
    if (Math.hypot(lx, ly) <= 1) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
    }
  }
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#6a4008', 0.55);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x0 - 4, WL + 1.6);
  ctx.quadraticCurveTo((x0 + x1) / 2, WL + 3, x1 + 6, WL + 1.6);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fffbe8', 0.95);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x0 - 6, WL);
  ctx.quadraticCurveTo((x0 + x1) / 2, WL - 2.5, x1 + 7, WL);
  ctx.stroke();
  // the wet rind's glint on the top
  ctx.strokeStyle = rgba('#ffffff', 0.85);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI * 0.85 + i * 0.07;
    const [x, y] = slicePt(Math.cos(a) * 0.95, Math.sin(a) * 0.95);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

// ——— the crown ———

/** The crown's jets: their angle round it, how far they rise above the wall's top, each one's drop. */
const JETS = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * TAU + 0.12 + (hash(i, 31) - 0.5) * 0.18;
  return { a, rise: 10 + hash(i, 32) * 14, drop: 2.6 + hash(i, 33) * 2.2, gap: i % 3 ? 0 : 5 + hash(i, 34) * 6 };
});

/** A point on the crown's wall: round it at `a`, `s` up it (0 its base on the surface … 1 its top); the wall flares
 *  out as it rises. */
function crownPt(a: number, s: number): [number, number] {
  const rx = CR.rx + (CR.rxT - CR.rx) * (s * 0.6 + s * s * 0.4);
  const ry = CR.ry + (CR.ryT - CR.ry) * s;
  return [CR.x + Math.cos(a) * rx, CR.y + Math.sin(a) * ry - CR.h * s * (1 + 0.06 * Math.sin(a * 3 + 1))];
}

/** One half of the crown's wall (the back, behind the slice, or the front): a thin see-through sheet of lemon water,
 *  most solid where we see it edge-on at its sides, rim-bright along its top and its jets; streaks running up it. */
function crownWall(ctx: Ctx, half: 'back' | 'front'): void {
  const N = 48;
  const [a0, a1] = half === 'back' ? [Math.PI, TAU] : [0, Math.PI];
  const base: [number, number][] = [];
  const top: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const a = a0 + ((a1 - a0) * i) / N;
    base.push(crownPt(a, 0));
    // the top's edge: scalloped between the jets
    let dip = 0;
    for (const j of JETS) {
      const d = Math.atan2(Math.sin(a - j.a), Math.cos(a - j.a));
      dip = Math.max(dip, Math.exp(-((d / 0.12) ** 2)));
    }
    top.push(crownPt(a, 0.86 + 0.14 * dip));
  }
  const p = new Path2D();
  p.moveTo(base[0][0], base[0][1]);
  for (const q of base) p.lineTo(q[0], q[1]);
  for (let i = N; i >= 0; i--) p.lineTo(top[i][0], top[i][1]);
  p.closePath();
  const xL = CR.x - CR.rxT;
  const xR = CR.x + CR.rxT;
  const g = ctx.createLinearGradient(xL, 0, xR, 0);
  const fa = half === 'back' ? 0.75 : 1;
  g.addColorStop(0, rgba('#fff0a0', 0.92 * fa));
  g.addColorStop(0.1, rgba('#f8c838', 0.62 * fa));
  g.addColorStop(0.32, rgba('#f0b828', 0.15 * fa));
  g.addColorStop(0.68, rgba('#f0b828', 0.15 * fa));
  g.addColorStop(0.9, rgba('#f8c838', 0.65 * fa));
  g.addColorStop(1, rgba('#fff6c0', 0.95 * fa));
  ctx.save();
  ctx.fillStyle = g;
  ctx.fill(p);
  // streaks up the sheet, and the sun's light coming through it brighter at its top
  ctx.clip(p);
  ctx.lineCap = 'round';
  for (let i = 1; i < N; i += 2) {
    const a = a0 + ((a1 - a0) * i) / N;
    const [bx, by] = crownPt(a, 0.05);
    const [tx, ty] = crownPt(a, 0.95);
    ctx.strokeStyle = rgba(hash(i, half === 'back' ? 41 : 42) > 0.5 ? '#fffbe8' : '#c89018', 0.18 + 0.2 * hash(i, 43));
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(tx, ty);
    ctx.stroke();
  }
  const tg = ctx.createLinearGradient(0, CR.y - CR.h, 0, CR.y);
  tg.addColorStop(0, rgba('#fff6c8', 0.45));
  tg.addColorStop(0.5, rgba('#fff6c8', 0));
  ctx.fillStyle = tg;
  ctx.fillRect(xL - 4, CR.y - CR.h - 20, xR - xL + 8, CR.h + 24);
  // the sheet's thin spots (darker voids where it's about to tear) and highlights curving round it
  if (half === 'front') {
    for (let i = 0; i < 5; i++) {
      const a = 0.5 + i * 0.5 + hash(i, 61) * 0.2;
      const [hx, hy] = crownPt(a, 0.5 + hash(i, 62) * 0.3);
      ctx.fillStyle = rgba('#6a3c08', 0.22);
      ctx.beginPath();
      ctx.ellipse(hx, hy, 3 + hash(i, 63) * 3, 5 + hash(i, 64) * 4, 0, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = rgba('#ffffff', 0.7);
    ctx.lineWidth = 1.6;
    for (const [aa, ab, sh] of [
      [0.35, 0.8, 0.55],
      [2.3, 2.75, 0.6],
    ] as const) {
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const [hx, hy] = crownPt(aa + ((ab - aa) * i) / 8, sh + i * 0.02);
        if (i) ctx.lineTo(hx, hy);
        else ctx.moveTo(hx, hy);
      }
      ctx.stroke();
    }
  }
  // its foot in shade, where the sheet comes up thick out of the drink
  const bg = ctx.createLinearGradient(0, CR.y + CR.ry, 0, CR.y - 16);
  bg.addColorStop(0, rgba('#8a5008', 0.5));
  bg.addColorStop(1, rgba('#8a5008', 0));
  ctx.fillStyle = bg;
  ctx.fillRect(xL - 4, CR.y - 20, xR - xL + 8, 40);
  ctx.restore();
  // its edges: a thin ink line on the sides we see edge-on, the top rim-bright
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba(INK, half === 'back' ? 0.6 : 0.85);
  ctx.lineWidth = 1.2;
  for (const i of [0, N]) {
    ctx.beginPath();
    ctx.moveTo(base[i][0], base[i][1]);
    ctx.lineTo(top[i][0], top[i][1]);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffd84a', 0.4);
  ctx.lineWidth = 4;
  ctx.beginPath();
  top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = half === 'back' ? rgba('#fff6d0', 0.8) : '#fffbe8';
  ctx.lineWidth = half === 'back' ? 1.3 : 1.8;
  ctx.beginPath();
  top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.restore();
  // the jets on this half: tapered stalks off the top, each breaking into a drop
  for (const j of JETS) {
    const sa = Math.sin(j.a);
    if ((half === 'back') !== (sa < 0)) continue;
    const [x0, y0] = crownPt(j.a, 1);
    const ox = Math.cos(j.a) * 0.35;
    const x1 = x0 + ox * j.rise;
    const y1 = y0 - j.rise;
    // a rounded column of water, thicker at its root, its tip swelling into the bead it's about to let go of
    ctx.save();
    const jp = new Path2D();
    jp.moveTo(x0 - 4, y0 + 2);
    jp.quadraticCurveTo(x0 + ox * j.rise * 0.5 - 1.6, y0 - j.rise * 0.55, x1 - 1.6, y1);
    jp.arc(x1, y1, 1.8, Math.PI, 0);
    jp.quadraticCurveTo(x0 + ox * j.rise * 0.5 + 1.6, y0 - j.rise * 0.55, x0 + 4, y0 + 2);
    jp.closePath();
    const jg = ctx.createLinearGradient(x0 - 4, 0, x0 + 4, 0);
    jg.addColorStop(0, rgba('#fffbe8', 0.9));
    jg.addColorStop(0.5, rgba('#ffe070', half === 'back' ? 0.45 : 0.6));
    jg.addColorStop(1, rgba('#fffbe8', 0.9));
    ctx.fillStyle = jg;
    ctx.fill(jp);
    ctx.strokeStyle = rgba(INK, 0.6);
    ctx.lineWidth = 0.8;
    ctx.stroke(jp);
    ctx.restore();
    drop(ctx, x1 + ox * j.gap, y1 - j.gap - j.drop * 0.7, j.drop, half === 'back' ? 0.8 : 1);
  }
}

/** A drop of the lemon water: crisp, a dark rim where the light bends away from its edge, the sun focused low inside it
 *  (it's lit from behind), a white glint, a thin ink line. */
function drop(ctx: Ctx, x: number, y: number, r: number, a = 1, stretch = 1, ang = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(1, stretch);
  ctx.globalAlpha *= a;
  const g = ctx.createRadialGradient(0, r * 0.35, r * 0.05, 0, 0, r);
  g.addColorStop(0, '#fffbe0');
  g.addColorStop(0.35, '#ffe46a');
  g.addColorStop(0.75, '#d89818');
  g.addColorStop(1, '#6a3c08');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(0.6, r * 0.18);
  ctx.stroke();
  // the rim of light round its top (the sun behind it), the glint
  ctx.strokeStyle = rgba('#fffbe8', 0.9);
  ctx.lineWidth = Math.max(0.6, r * 0.22);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.8, -Math.PI * 0.95, -Math.PI * 0.45);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.3, -r * 0.32, Math.max(0.5, r * 0.2), 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The drops flung out of the crown: x, y, radius, stretch, turn (along its flight). */
const FLUNG: [number, number, number, number, number][] = [
  [198, 52, 6.8, 1.35, 0.5],
  [170, 76, 5.5, 1.3, 0.7],
  [216, 40, 4.2, 1.2, 0.3],
  [146, 108, 6.0, 1.4, 0.9],
  [394, 48, 6.2, 1.35, -0.5],
  [422, 74, 5.2, 1.3, -0.7],
  [446, 110, 5.8, 1.4, -0.9],
  [374, 36, 3.8, 1.2, -0.3],
  [262, 38, 3.2, 1.1, 0.1],
  [330, 32, 3.5, 1.1, -0.1],
];
/** The farthest drops, nearly down on the neighbours' rims (in the world: the crown's sprite stays small). */
const FAR_DROPS: [number, number, number, number, number][] = [
  [118, 150, 4, 1.35, 1.0],
  [92, 188, 3.2, 1.3, 1.1],
  [474, 154, 3.8, 1.35, -1.0],
  [494, 196, 3, 1.3, -1.1],
  [66, 176, 3.6, 1.3, 1.1],
  [536, 184, 3.4, 1.3, -1.1],
];
/** The crown's boxes (its back wall; its front wall; the drops flung out of it), each with room for the outermost
 *  jet's drop and its ink; and the glass's front rim, a sprite that stays still while the crown scales. */
const CROWN_B_BOX = { x: CR.x - CR.rxT - 12, y: 28, w: (CR.rxT + 12) * 2, h: CR.y - 22 };
const CROWN_F_BOX = { x: GX - glassW(RIM) - 4, y: 36, w: 396 - (GX - glassW(RIM) - 4), h: CR.y + CR.ry + 6 - 36 };
const FLUNG_BOX = { x: 132, y: 18, w: 328, h: 108 };
const RIM_F_BOX = { x: GX - glassW(RIM) - 4, y: RIM - 4, w: glassW(RIM) * 2 + 8, h: RIM_RY + 10 };
/** The baked drop the beat flings about. */
const BD = { x: 20, y: 20, r: 6 };


/** The splashes where drops land on the neighbours' rims: a bead sitting on the rim, a tiny coronet, a few specks. */
function landings(ctx: Ctx): void {
  for (const [x, y] of [
    [84, NEIGH[0].y - NEIGH[0].ry * 0.85],
    [30, NEIGH[0].y - NEIGH[0].ry * 0.6],
    [490, NEIGH[1].y - NEIGH[1].ry * 0.9],
  ] as const) {
    ctx.save();
    ctx.strokeStyle = rgba('#fff4c0', 0.95);
    ctx.lineWidth = 1.3;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(x + k * 2, y - 1);
      ctx.lineTo(x + k * 5.5, y - 8 - (2 - Math.abs(k)) * 3);
      ctx.stroke();
    }
    // a ring spreading on the rim's drink below it
    ctx.strokeStyle = rgba('#fff0c0', 0.6);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(x + 4, y + 10, 10, 2.2, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
    drop(ctx, x, y - 1.5, 4, 1, 0.75);
    drop(ctx, x + 6, y - 14, 2.2, 1, 1.2, -0.4);
  }
}

// ——— the picture ———

/** A pendant lamp hanging in the café's shade at the left, nearer than the window: a brass dome on its cord, its rim
 *  catching the sun from the right, a dim warm bulb under it. */
function lamp(ctx: Ctx): void {
  const x = 104;
  const y = 52;
  ctx.save();
  ctx.strokeStyle = '#0c0608';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, y - 18);
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x, y + 4, 34, '#ff9a40', 0.35);
  ctx.globalCompositeOperation = 'source-over';
  const p = new Path2D();
  p.moveTo(x - 5, y - 20);
  p.lineTo(x + 5, y - 20);
  p.bezierCurveTo(x + 8, y - 10, x + 26, y - 6, x + 28, y + 2);
  p.lineTo(x - 28, y + 2);
  p.bezierCurveTo(x - 26, y - 6, x - 8, y - 10, x - 5, y - 20);
  p.closePath();
  const g = ctx.createLinearGradient(x - 28, 0, x + 28, 0);
  g.addColorStop(0, '#1a0e0c');
  g.addColorStop(0.6, '#4a2c18');
  g.addColorStop(0.9, '#c08a4a');
  g.addColorStop(1, '#ffe0a0');
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke(p);
  ctx.fillStyle = '#ffe2a0';
  ctx.beginPath();
  ctx.ellipse(x, y + 3, 10, 3.5, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, cafePx);
  L.surround(ctx, 0.35);
  lamp(ctx);
  for (const n of NEIGH) pixels(ctx, { x: n.x - n.hw - 2, y: n.y - n.ry - 3, w: n.hw * 2 + 4, h: 90 }, neighbourPx(n), 2);
  landings(ctx);
  for (const [x, y, r, st, an] of FAR_DROPS) drop(ctx, x, y, r, 1, st, an);
  // the glow of the drink on the shade round the glass
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, GX + 10, 190, 170, '#a86a18', 0.35);
  ctx.restore();
  pixels(ctx, { x: GX - glassW(RIM) - 3, y: RIM - RIM_RY - 3, w: glassW(RIM) * 2 + 6, h: H - RIM + RIM_RY + 6 }, glassPx, 2);
  // where the slice went in: rings spreading on the surface round the crown's foot, a white-gold flash
  ctx.save();
  ctx.lineWidth = 1.2;
  for (const [k, a] of [
    [1.18, 0.75],
    [1.36, 0.45],
  ] as const) {
    ctx.strokeStyle = rgba('#fff4c0', a);
    ctx.beginPath();
    ctx.ellipse(CR.x, CR.y + 1, CR.rx * k, CR.ry * k, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, SL.x + 6, WL, 40, '#ffd84a', 0.5, 0.5);
  glowAt(ctx, SL.x + 6, WL, 14, '#fffbe8', 0.7, 0.5);
  ctx.restore();
  rim(ctx, 'back');
}

/** The bubbles in the drink, and the air dragged down under the slice, as the still holds them (a stillOnly sprite:
 *  live they rise). */
function stillBubbles(ctx: Ctx): void {
  ctx.save();
  ctx.clip(new Path2D(drinkPathD()));
  for (const [x, y, r] of BUBBLES) bubble(ctx, x, y, r);
  ctx.restore();
}
const BUBBLE_BOX = { x: GX - glassW(SURF) - 2, y: SURF - SURF_RY - 2, w: glassW(SURF) * 2 + 4, h: H - SURF + SURF_RY + 2 };

/** drinkPath as a Path2D, made where it's used. */
function drinkPathD(): Path2D {
  const p = new Path2D();
  drinkPath(p);
  return p;
}

export const LEMON_CARD: CardSceneSpec = {
  id: 'lemon',
  frame: 'window',
  motion: 'idle',
  focus: { x: 292, y: 112, r: 104 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'bubbles', motion: 'sprite', stillOnly: true, box: BUBBLE_BOX, draw: (ctx) => stillBubbles(ctx) },
    { id: 'crownB', motion: 'sprite', box: CROWN_B_BOX, draw: (ctx) => crownWall(ctx, 'back') },
    { id: 'slice', motion: 'sprite', box: SLICE_BOX, draw: (ctx) => slice(ctx) },
    // the glass's front rim over the slice (the slice is in the glass), under the crown's front wall
    { id: 'rimF', motion: 'sprite', box: RIM_F_BOX, draw: (ctx) => rim(ctx, 'front') },
    { id: 'crownF', motion: 'sprite', box: CROWN_F_BOX, draw: (ctx) => crownWall(ctx, 'front') },
    { id: 'flung', motion: 'sprite', box: FLUNG_BOX, draw: (ctx) => FLUNG.forEach(([x, y, r, st, an]) => drop(ctx, x, y, r, 1, st, an)) },
    // the drop the beat flings about, baked once alone (only the beat draws it)
    { id: 'bdrop', motion: 'sprite', liveOnly: true, box: { x: BD.x - 9, y: BD.y - 12, w: 18, h: 24 }, draw: (ctx) => drop(ctx, BD.x, BD.y, BD.r, 1, 1.3) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.14, cool: 0.26, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.4),
};

/** The beat (0…1): the crown sinks back and the slice bobs up (to SINK), then the slice plunges again (PLUNGE): the
 *  crown springs up past its height and settles, drops flung out of it, a flash where it went in. */
const SINK = 0.32;
const PLUNGE = 0.42;
/** The beat's flung drops: each one's heading off the crown's rim, speed, size. */
const BURST = Array.from({ length: 9 }, (_, i) => {
  const side = i % 2 ? 1 : -1;
  return { a: -Math.PI / 2 + side * (0.35 + hash(i, 51) * 0.8), v: 70 + hash(i, 52) * 70, r: 2.4 + hash(i, 53) * 2.4 };
});

// ——— live: the fizz never stops (the ambient) ———

/** How much of a sprite covers a point on the card (0…1), from its baked image's alpha sampled once at a third of its
 *  size, taken back through its live placing (Stampede's coverOf). */
function coverOf(k: CardLive, id: string, s: CardSprite, step = 3): (x: number, y: number) => number {
  const { img, box } = k.image(id);
  const gw = Math.ceil(box.w / step);
  const gh = Math.ceil(box.h / step);
  let a: Uint8Array | null = null;
  return (x, y) => {
    if (!a) {
      const [c, g] = makeCanvas(gw, gh);
      g.drawImage(img, 0, 0, gw, gh);
      const d = g.getImageData(0, 0, gw, gh).data;
      c.width = c.height = 0;
      a = new Uint8Array(gw * gh);
      for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
    }
    const [px, py] = s.pivot;
    const dx = x - px - s.x;
    const dy = y - py - s.y;
    const cs = Math.cos(-s.rotation);
    const sn = Math.sin(-s.rotation);
    const lx = (dx * cs - dy * sn) / s.scaleX + px;
    const ly = (dx * sn + dy * cs) / s.scaleY + py;
    const gx = Math.floor((lx - box.x) / step);
    const gy = Math.floor((ly - box.y) / step);
    if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) return 0;
    return a[gy * gw + gx] / 255;
  };
}

/** The ambient (all loop, under the beat): the fizz. Each stream's bubbles rise from its point low in the glass,
 *  swelling and wobbling as they go, and pop at the surface; the air the slice dragged down trembles under it, a bubble
 *  now and then lifting off to it. Clipped to the drink, and kept off the slice and the crown's front wall (in front of
 *  them, as the still has them, they'd pass through). A function of the loop's phase p only, so the loop is seamless. */
function lemonAmbient(k: CardLive): RareAmbient {
  const sl = k.sprite('slice');
  const cf = k.sprite('crownF');
  const onSlice = coverOf(k, 'slice', sl, 2);
  const onCrown = coverOf(k, 'crownF', cf);
  const clip = new Path2D(drinkPathD());
  const TOP = SURF + 14;
  const BOT = 298;
  const streams = STREAMS.flatMap(([sx, n, drift], si) => {
    // each stream's bubbles a loop: its rate (whole crossings a loop) and its count
    const c = 2 + (si % 2);
    const m = k.calm ? Math.ceil(n / 3) : n;
    return Array.from({ length: m }, (_, i) => ({ sx, drift, f0: i / m + hash(si, i + 40) * (0.5 / m), c, j: hash(i, sx) * 1.2, ph: hash(si, i + 60) * TAU }));
  });
  const trail = Array.from({ length: k.calm ? 9 : 26 }, (_, i) => {
    const a = hash(i, 91) * TAU;
    const d = Math.sqrt(hash(i, 92)) * 30;
    return { x: SL.x + 14 + Math.cos(a) * d * 0.8, y: SL.y + 52 + Math.sin(a) * d * 0.9 + hash(i, 93) * 10, r: 1.2 + hash(i, 94) * 3.4, ph: hash(i, 95) * TAU, w: 2 + Math.floor(hash(i, 96) * 3), lift: hash(i, 97) < 0.35, h: 14 + hash(i, 98) * 16 };
  });
  return {
    draw(ctx, p) {
      ctx.save();
      ctx.clip(clip);
      const put = (x: number, y: number, r: number, a: number) => {
        const c = a * (1 - onSlice(x, y)) * (1 - onCrown(x, y));
        if (c > 0.03) bubble(ctx, x, y, r, c);
      };
      for (const b of streams) {
        const f = (b.f0 + b.c * p) % 1;
        const y = BOT - f * (BOT - TOP);
        // (born small at its point, swelling as it rises; gone in a blink at the surface: a pop, faded over a few frames)
        const r = (streamR(y) + b.j) * Math.min(1, f / 0.12);
        const a = Math.min(1, f / 0.05) * Math.min(1, (1 - f) / 0.06);
        put(streamX(b.sx, b.drift, y) + Math.sin(TAU * 3 * p + b.ph) * 0.8 * f, y, r, a);
      }
      // the air under the slice: trembling, some lifting off up to it and coming round
      for (const t of trail) {
        if (t.lift) {
          const f = (hash(t.w, 7) + p * t.w) % 1;
          put(t.x + Math.sin(TAU * 2 * p + t.ph) * 1.5, t.y - f * t.h, t.r * (0.8 + 0.2 * f), Math.sin(Math.PI * f));
        } else {
          put(t.x + Math.sin(TAU * t.w * p + t.ph) * 0.9, t.y + Math.cos(TAU * t.w * p + t.ph * 1.3) * 0.9, t.r, 1);
        }
      }
      ctx.restore();
    },
  };
}

registerCardScene(
  LEMON_CARD,
  rareLive({
    loop: 5,
    at: 1.2,
    dur: 2.2,
    sprites: { crownB: 1, rimF: 1, crownF: 1, slice: 1, flung: 1 },
    setup(k) {
      const cb = k.sprite('crownB');
      const cf = k.sprite('crownF');
      const sl = k.sprite('slice');
      const fl = k.sprite('flung');
      cb.pivot = [CR.x, CR.y];
      sl.pivot = [SL.x, WL];
      cf.pivot = [CR.x, CR.y];
      const bd = k.image('bdrop');
      return {
        beat(u) {
          let h: number;
          let rock: number;
          if (u < SINK) {
            const p = smooth(0, 1, u / SINK);
            h = 1 - 0.55 * p;
            rock = -0.14 * p;
          } else if (u < PLUNGE) {
            const p = (u - SINK) / (PLUNGE - SINK);
            h = 0.45 - 0.1 * p;
            rock = -0.14 + 0.24 * p * p;
          } else {
            const q = (u - PLUNGE) / (1 - PLUNGE);
            // springing up past its height and settling
            h = 1 + 0.25 * Math.sin(Math.min(1, q * 3) * Math.PI * 0.5) * Math.exp(-q * 3) * (1 - q) - 0.65 * Math.exp(-q * 14);
            rock = 0.1 * Math.exp(-q * 5) * Math.cos(q * 9) * (1 - q);
          }
          cb.scaleY = cf.scaleY = h;
          cb.alpha = cf.alpha = sat(0.4 + h);
          // the still's flung drops: gone as the crown sinks, back as the beat's own burst lands
          fl.alpha = u < SINK ? 1 - smooth(0, 0.5, u / SINK) : smooth(PLUNGE + 0.3, 1, u);
          // the slice rocks about its waterline: tipping back as it bobs, then driven in again
          sl.rotation = rock;
          sl.y = rock * 30;
        },
        draw(ctx, u) {
          const f = flash(u - PLUNGE, 0.25);
          if (f > 0) {
            glowFast(ctx, CR.x, CR.y - 6, 60, '#ffd84a', 0.55 * f);
            glowFast(ctx, CR.x, CR.y - 4, 18, '#fffbe8', 0.7 * f);
          }
          const t = (u - PLUNGE) / 0.5;
          if (t > 0 && t < 1) {
            ctx.save();
            ctx.globalAlpha = 1 - t * t;
            for (const b of BURST) {
              const x = CR.x + Math.cos(b.a) * (CR.rxT * 0.8 + b.v * t);
              const yy = CR.y - CR.h * 0.8 + Math.sin(b.a) * b.v * t + 120 * t * t;
              const s = b.r / BD.r;
              ctx.drawImage(bd.img, x + (bd.box.x - BD.x) * s, yy + (bd.box.y - BD.y) * s, bd.box.w * s, bd.box.h * s);
            }
            ctx.restore();
          }
        },
      };
    },
    ambient: lemonAmbient,
  }),
);
