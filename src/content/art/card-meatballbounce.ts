// Meatball Bounce's card (Rare: a still and one idle beat; pick MB4 from the feet budget re-gate, the pasta racks;
// painted in Rare batch 35, 2026-12-17). Every few seconds the card throws a meatball that bounces through three feet in
// turn, so: a pasta-maker's courtyard in a hill town at noon, spaghetti drying on a rack like harp strings, and a
// meatball bouncing off three strands in turn: the first two still twanging behind it, the third bowed round it as it
// strikes, its path a crisp arc of hops. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the meatball itself, glazed with hot sauce, ember-orange
// cracks glowing in its crust; its light warms the strands round it and the pole. The noon sun is high behind the rack:
// it lights the far wall's top and the eave, falls through the strands in thin shafts, rims the meatball's top gold and
// lays the strands' shadows over the sunlit flags. The rest of the courtyard is a cool blue shade.
//
// Far to near: the courtyard's wall and eave, a dim arched doorway, the flags, the rack's posts and pole, the strands
// (the two struck ones twanging), the arc of hops and its strikes (still); the third strand (a sprite, its bow swelling
// and springing back) and the meatball (a sprite). Live: the ball draws back a touch and strikes the strand again: it
// squashes, the strand bows wide and twangs, a flash, sauce flicks off.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, ambientMotes, bump, flash, rareLive, spring } from '../../art/scene/rare';
import { pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#120604';

/** The meatball: mid-bounce against the third strand (squashed a little across, against it). */
const BALL = { x: 296, y: 160, r: 68 };
const SQ = { x: 0.92, y: 1.07 };
/** The light: the meatball's hot glaze. */
const L = keyLight({ x: BALL.x, y: BALL.y, col: '#ff7a2a', reach: 220, dark: '#0a1020', fill: '#26344e', hot: '#ffe6b8', rimCol: '#ffc078' });
/** The noon sun: high behind the rack, a little to the right (its direction as a surface sees it: up, behind). */
const SUN_DIR: [number, number, number] = [0.25, -0.8, -0.55];
/** The rack's pole (the strands hang from it) and the floor's edge. */
const POLE_Y = 54;
const FLOOR_Y = 262;
/** The three struck strands: where they hang (x), where the ball struck them (y), and how far each still swings. */
const S1 = { x: 128, y: 208, amp: 6 };
const S2 = { x: 222, y: 198, amp: 9 };
/** The third: the ball's right side presses it out into a bow (its contact at the ball's edge). */
const S3 = { x: 330, bow: 30 };

// ——— noise and colour ———

type RGB = [number, number, number];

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
function hex(h: string): RGB {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function norm3(v: [number, number, number]): [number, number, number] {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
/** A soft shoulder for bright values (a hot light rolls off to white rather than clipping). */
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

/** The ball's light reaching (x, y), 0…1. */
const ballLight = (x: number, y: number): number => 1 / (1 + (Math.hypot(x - BALL.x, y - BALL.y) / 120) ** 2);

// ——— the courtyard ———

/** The courtyard pixel by pixel: the far wall's old ochre plaster (patched, cracked, stone showing through where it's
 *  fallen) in a cool blue shade, its top in the noon sun under the eave's shadow; a terracotta eave along the top; a dim
 *  arched doorway at the left; the flags at its foot, a band of sun across them striped by the strands' shadows. */
function courtyardPx(x: number, y: number, o: Float32Array): void {
  let c: RGB;
  const bl = ballLight(x, y);
  // the eave: a row of curved terracotta tiles' ends along the top
  const eave = 16 + 3 * Math.sin(x * 0.34);
  if (y < eave) {
    const tile = (x % 22) / 22;
    const round = Math.sin(tile * Math.PI);
    c = lerp3(hex('#7a3418'), hex('#e08a50'), round * smooth(0, eave, y + 4));
    c = lerp3(c, hex('#2a1008'), smooth(0.92, 1, tile) + smooth(0.08, 0, tile));
    // its lower lip in the sun
    c = lerp3(c, hex('#ffc890'), smooth(eave - 3, eave - 0.5, y) * 0.6);
  } else if (y < FLOOR_Y) {
    // the wall: plaster over stone
    const patch = fbm(x * 0.012, y * 0.014, 4);
    let base = lerp3(hex('#c8a070'), hex('#e0bc88'), patch);
    const fallen = smooth(0.62, 0.66, fbm(x * 0.02 + 7, y * 0.025, 3));
    if (fallen > 0) {
      // stone courses showing through
      const cy = Math.floor(y / 14);
      const cx = Math.floor((x + (cy & 1) * 13) / 26);
      const mortar = Math.min(Math.abs(y - cy * 14), Math.abs(((x + (cy & 1) * 13) % 26))) < 1.2 ? 1 : 0;
      const stone = lerp3(hex('#9a8466'), hex('#b8a07a'), hash(cx, cy));
      base = lerp3(base, lerp3(stone, hex('#5a4a3a'), mortar * 0.7), fallen);
    }
    base = lerp3(base, hex('#8a6a48'), smooth(0.55, 0.8, fbm(x * 0.08, y * 0.08, 2)) * 0.25);
    // a crack or two
    const crack = 1 - smooth(0, 1.2, Math.abs(x - 470 - 30 * fbm(y * 0.02, 3, 3) + y * 0.15));
    base = lerp3(base, hex('#4a3420'), crack * smooth(60, 120, y) * (1 - smooth(200, 240, y)) * 0.8);
    // the noon sun on its top, under the eave's shadow (a soft band), the rest in a cool blue shade
    const sunBand = smooth(eave + 14, eave + 6, y) * smooth(eave + 1, eave + 5, y);
    const sunLit = Math.max(sunBand, smooth(84, 50, y) * 0.9 * smooth(eave + 4, eave + 10, y));
    const shade = lerp3(hex('#2c3858'), hex('#46557a'), smooth(260, 60, y));
    c = [base[0] * (shade[0] / 255) * 1.3, base[1] * (shade[1] / 255) * 1.3, base[2] * (shade[2] / 255) * 1.3];
    c = lerp3(c, lerp3(base, hex('#fff0d0'), 0.25), sunLit);
    // the arched doorway: a dim interior
    const dx = (x - 92) / 40;
    const archTop = 128 - Math.sqrt(Math.max(0, 1 - dx * dx)) * 40;
    if (Math.abs(dx) < 1 && y > archTop) {
      const inner = lerp3(hex('#0c1018'), hex('#1a2030'), smooth(archTop, FLOOR_Y, y));
      const edge = 1 - smooth(0, 3, Math.min((1 - Math.abs(dx)) * 40, y - archTop));
      c = lerp3(inner, hex('#5a5048'), edge * 0.6);
    }
  } else {
    // the flags: grey-gold stones, a band of sun across them, the strands' thin shadows in it
    const fy = (y - FLOOR_Y) / (H - FLOOR_Y);
    const row = Math.floor(fy * 3);
    const cx = Math.floor((x + row * 23) / (46 + row * 10));
    let base = lerp3(hex('#8a7a62'), hex('#a89474'), hash(cx, row + 40));
    base = lerp3(base, hex('#5a4a38'), smooth(0.6, 0.8, fbm(x * 0.1, y * 0.2, 2)) * 0.3);
    const joint = Math.abs(fy * 3 - Math.round(fy * 3)) < 0.06 || (((x + row * 23) % (46 + row * 10)) + (46 + row * 10)) % (46 + row * 10) < 1.4;
    if (joint) base = lerp3(base, hex('#2a2018'), 0.7);
    const sun = smooth(0.15, 0.35, fy) * (1 - smooth(0.85, 1, fy));
    const strandShadow = smooth(0.55, 0.9, Math.abs(Math.sin((x + y * 0.4) * 0.42))) * 0.5;
    const shade = hex('#3a4868');
    const sh: RGB = [base[0] * (shade[0] / 255) * 1.2, base[1] * (shade[1] / 255) * 1.2, base[2] * (shade[2] / 255) * 1.2];
    c = lerp3(sh, lerp3(base, hex('#fff2d0'), 0.3), sun * (1 - strandShadow));
  }
  // the ball's warm light on what's near it
  c = [c[0] + 55 * bl * bl, c[1] + 24 * bl * bl, c[2] + 4 * bl * bl];
  o[0] = tone(c[0]);
  o[1] = tone(c[1]);
  o[2] = tone(c[2]);
  o[3] = 1;
}

/** The noon sun's shafts slanting down through the strands from the top right. */
function shafts(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x0, w, a] of [
    [420, 30, 0.2],
    [470, 18, 0.16],
    [250, 22, 0.12],
    [160, 14, 0.1],
  ] as const) {
    const g = ctx.createLinearGradient(x0, POLE_Y, x0 - 90, FLOOR_Y);
    g.addColorStop(0, rgba('#ffe8b0', a));
    g.addColorStop(1, rgba('#ffe8b0', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, POLE_Y);
    ctx.lineTo(x0 + w, POLE_Y);
    ctx.lineTo(x0 + w - 90, FLOOR_Y);
    ctx.lineTo(x0 - 90, FLOOR_Y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ——— the rack ———

/** The rack's frame: an A-frame of weathered wood at each side, the long pole across between them, its top in the sun,
 *  its underside warmed by the ball. */
function rack(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [x, s] of [
    [26, -1],
    [534, 1],
  ] as const) {
    for (const k of [-1, 1]) {
      const x1 = x + k * 18 + s * 4;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(x, POLE_Y - 6);
      ctx.lineTo(x1, FLOOR_Y + 22);
      ctx.stroke();
      const g = ctx.createLinearGradient(x - 4, 0, x + 4, 0);
      g.addColorStop(0, '#5a4430');
      g.addColorStop(0.5, '#7a5c3c');
      g.addColorStop(1, '#3a2a1c');
      ctx.strokeStyle = g;
      ctx.lineWidth = 6.5;
      ctx.stroke();
    }
    L.contact(ctx, x, FLOOR_Y + 24, 28, 4, 0.5);
  }
  // the pole
  const g = ctx.createLinearGradient(0, POLE_Y - 5, 0, POLE_Y + 5);
  g.addColorStop(0, '#fff0c8');
  g.addColorStop(0.3, '#b08a58');
  g.addColorStop(0.75, '#6a4a2a');
  g.addColorStop(1, '#a8582a');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(8, POLE_Y);
  ctx.lineTo(552, POLE_Y);
  ctx.stroke();
  ctx.strokeStyle = g;
  ctx.lineWidth = 9;
  ctx.stroke();
  // its grain
  ctx.strokeStyle = rgba('#3a2412', 0.4);
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 14; i++) {
    const x = 20 + hash(i, 5) * 520;
    ctx.beginPath();
    ctx.moveTo(x, POLE_Y - 2 + hash(i, 6) * 4);
    ctx.lineTo(x + 20 + hash(i, 7) * 30, POLE_Y - 2 + hash(i, 8) * 4);
    ctx.stroke();
  }
  ctx.restore();
}

/** A strand's path: from the pole down to its end, swaying a little, curling at its end; `bend(y)` pushes it sideways
 *  (a struck strand's bow or swing). */
function strandPts(x0: number, seed: number, bend: (y: number) => number): [number, number][] {
  const end = 226 + hash(seed, 3) * 34;
  const pts: [number, number][] = [];
  for (let y = POLE_Y + 3; y <= end; y += 4) {
    const t = (y - POLE_Y) / (end - POLE_Y);
    const sway = Math.sin(y * 0.018 + seed) * 1.6 * t;
    const curl = smooth(0.92, 1, t) * (hash(seed, 9) - 0.5) * 10;
    pts.push([x0 + sway + curl + bend(y), y]);
  }
  return pts;
}

/** One strand of spaghetti: a thin, slightly translucent semolina-gold line, its edges darker, a bright line down the
 *  side the sun comes through, warmed orange where the ball's light reaches it. */
function strand(ctx: Ctx, pts: [number, number][], w: number, alpha: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba('#3a2208', 0.4 * alpha);
  ctx.lineWidth = w + 0.9;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  // the body: one stroke, its colour down its length (semolina gold, warmed orange where the ball's light reaches)
  const y0 = pts[0][1];
  const y1 = pts[pts.length - 1][1];
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (let k = 0; k <= 6; k++) {
    const t = k / 6;
    const [px, py] = pts[Math.round(t * (pts.length - 1))];
    const bl = ballLight(px, py);
    const c = lerp3(lerp3(hex('#f4e0a8'), hex('#c8a46a'), t * 0.7), hex('#ffa050'), Math.min(0.8, bl * 1.4));
    g.addColorStop(t, `rgba(${Math.round(Math.min(255, c[0]))},${Math.round(Math.min(255, c[1]))},${Math.round(Math.min(255, c[2]))},${0.8 * alpha})`);
  }
  ctx.strokeStyle = g;
  ctx.lineWidth = w;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  // the sun through it: a fine bright line down its top half
  ctx.strokeStyle = rgba('#fffae0', 0.55 * alpha);
  ctx.lineWidth = w * 0.35;
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    if (y > 150) return;
    if (i) ctx.lineTo(x + w * 0.2, y);
    else ctx.moveTo(x + w * 0.2, y);
  });
  ctx.stroke();
  ctx.restore();
}

/** The strands along the pole (a back row, dimmer and thinner, then the front row), leaving out the three struck ones
 *  and the ball's place (they hang behind it). */
function strands(ctx: Ctx): void {
  const none = () => 0;
  for (const [layer, step, w, a] of [
    [0, 6, 1, 0.35],
    [1, 5, 1.35, 0.75],
  ] as const) {
    for (let x = 14 + layer * 13; x < 548; x += step) {
      // in hanks: bunches of strands with gaps between, where the wall shows
      const hank = (x + layer * 17) % 44;
      if (hank > 26) continue;
      const seed = Math.floor(x * 7 + layer * 1000);
      const xx = x + (hash(seed, 1) - 0.5) * 3;
      if (layer === 1 && [S1.x, S2.x, S3.x].some((s) => Math.abs(xx - s) < 6)) continue;
      strand(ctx, strandPts(xx, seed, none), w, a);
    }
  }
}

/** A struck strand still twanging: the strand and two ghosts of its swing either side (a standing wave, widest a little
 *  below where it was hit), little twang marks beside it. */
function twanging(ctx: Ctx, s: { x: number; y: number; amp: number }, seed: number): void {
  const shape = (y: number): number => Math.sin(Math.PI * sat((y - POLE_Y) / (FLOOR_Y - POLE_Y + 10)));
  // the blur of its swing: a soft lens of light between the two extremes
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#ffc070', 0.16);
  ctx.beginPath();
  const left = strandPts(s.x, seed, (y) => -s.amp * shape(y));
  const right = strandPts(s.x, seed, (y) => s.amp * shape(y)).reverse();
  [...left, ...right].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  for (const k of [-1, 1]) strand(ctx, strandPts(s.x, seed, (y) => k * s.amp * shape(y)), 2, 0.6);
  strand(ctx, strandPts(s.x, seed, () => 0), 2.6, 1);
  // the twang marks: short curved ticks either side at the swing's widest
  ctx.save();
  ctx.strokeStyle = rgba('#fff0c8', 0.8);
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.3;
  const ym = (POLE_Y + FLOOR_Y) / 2 + 10;
  for (const k of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const r = s.amp + 5 + i * 5;
      ctx.beginPath();
      ctx.arc(s.x, ym, r, k > 0 ? -0.35 : Math.PI - 0.35, k > 0 ? 0.35 : Math.PI + 0.35);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The third strand, bowed out round the ball's right side where it strikes (a smooth bow from the pole to the floor,
 *  sharpest at the contact), at `k` of its bow. */
const S3_CONTACT = BALL.y;
const s3Bend = (k: number) => (y: number): number => {
  const t = y < S3_CONTACT ? (y - POLE_Y) / (S3_CONTACT - POLE_Y) : 1 - (y - S3_CONTACT) / (FLOOR_Y - S3_CONTACT);
  // nearly straight runs to a rounded corner where it wraps the ball (a V pressed out by it)
  const tt = sat(t);
  return S3.bow * k * (tt - 0.18 * Math.pow(tt, 6));
};
function strand3(ctx: Ctx): void {
  // the ghosts of its swing, then the strand itself, brighter than the rest
  for (const g of [0.75, 1.18]) strand(ctx, strandPts(S3.x, 333, s3Bend(g)), 1.8, 0.35);
  const pts = strandPts(S3.x, 333, s3Bend(1));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffb060', 0.35);
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.restore();
  strand(ctx, pts, 3.2, 1);
  // its contact with the ball lit hot
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, S3.x + S3.bow, S3_CONTACT, 14, '#ffb060', 0.6);
  ctx.restore();
}

// ——— the arc of hops ———

/** The ball's path: in from the left, struck S1, hopped up and over, struck S2, hopped again, and now strikes S3 (the
 *  ball's centre at each, a quadratic hop between). */
const HOPS: [number, number][] = [
  [-30, 120],
  [S1.x - 14, S1.y],
  [S2.x - 14, S2.y],
  [BALL.x - 8, BALL.y + 6],
];
const PEAKS: [number, number][] = [
  [40, 140],
  [176, 112],
  [262, 104],
];
function hopPt(i: number, t: number): [number, number] {
  const [ax, ay] = HOPS[i];
  const [bx, by] = HOPS[i + 1];
  const [cx, cy] = PEAKS[i];
  const u = 1 - t;
  return [u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by];
}
/** The arc: a crisp bright line along the path with a soft warm glow under it, fading the older it is; little dashes of
 *  sauce flicked off at each strike; a burst of ticks at the two earlier strikes. */
function hops(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const age = (2 - i) / 2;
    for (const [w, col, a] of [
      [13, '#ff7a2a', 0.26],
      [5, '#ffd8a0', 0.9],
      [2, '#fffaf0', 1],
    ] as const) {
      ctx.strokeStyle = rgba(col, a * (1 - age * 0.55));
      ctx.lineWidth = w * (1 - age * 0.35);
      ctx.beginPath();
      for (let k = 0; k <= 24; k++) {
        const [x, y] = hopPt(i, k / 24);
        if (k) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
  // the earlier strikes: a burst of ticks at the strand, sauce flicked off
  for (const s of [S1, S2]) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowAt(ctx, s.x, s.y, 22, '#ff9a40', 0.5);
    ctx.restore();
    ctx.strokeStyle = rgba('#fff0c8', 0.9);
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + 0.2;
      ctx.beginPath();
      ctx.moveTo(s.x + Math.cos(a) * 8, s.y + Math.sin(a) * 8);
      ctx.lineTo(s.x + Math.cos(a) * 15, s.y + Math.sin(a) * 15);
      ctx.stroke();
    }
    for (let k = 0; k < 4; k++) drop(ctx, s.x - 6 - hash(k, s.x) * 18, s.y + 10 + hash(k, s.y) * 20, 1.4 + hash(k, 3) * 1.4);
  }
}

/** A drop of sauce: red, a dark rim, a glint. */
function drop(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.fillStyle = '#b8200c';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.6;
  ctx.stroke();
  ctx.fillStyle = rgba('#ffd8b0', 0.9);
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.3, 0, TAU);
  ctx.fill();
}

// ——— the meatball ———

/** The meatball, texel by texel, squashed against the strand: a rough browned ball of mince (lumps, crevices, flecks of
 *  herb and onion) under a hot glossy glaze of sauce, ember-orange cracks glowing in its crust (its own heat, the
 *  light); the noon sun's gold rim along its top from behind; a sheen of the sky; an ink edge. */
function meatball(ctx: Ctx): void {
  const { x, y, r } = BALL;
  L.contact(ctx, x + r * 0.9, y + 4, 6, r * 0.5, 0.35);
  const k = Math.min(3, pxPerUnit(ctx) * 1.5);
  const bw = Math.ceil(r * 2.3 * k);
  const [cv, cg] = makeCanvas(bw, bw);
  const img = cg.createImageData(bw, bw);
  const d = img.data;
  const ox = x - r * 1.15;
  const oy = y - r * 1.15;
  const SD = norm3(SUN_DIR);
  const KEY = norm3([-0.45, -0.55, 0.7]);
  for (let j2 = 0; j2 < bw; j2++) {
    for (let i2 = 0; i2 < bw; i2++) {
      const nx = (ox + (i2 + 0.5) / k - x) / (r * SQ.x);
      const ny = (oy + (j2 + 0.5) / k - y) / (r * SQ.y);
      const ang = Math.atan2(ny, nx);
      const lumpR = 1 + 0.018 * Math.sin(ang * 7 + 1) + 0.01 * Math.sin(ang * 13);
      const q2 = (nx * nx + ny * ny) / (lumpR * lumpR);
      if (q2 > 1.04) continue;
      const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, q2)));
      const u = (nx / (0.35 + nz * 0.65)) * 3.4;
      const v = (ny / (0.35 + nz * 0.65)) * 3.4;
      const lump = vnoise(u * 1.6 + 3, v * 1.6 + 7) * 0.65 + vnoise(u * 3.4, v * 3.4) * 0.35;
      const e = 0.04;
      const gx = vnoise((u + e) * 1.6 + 3, v * 1.6 + 7) - vnoise((u - e) * 1.6 + 3, v * 1.6 + 7);
      const gy = vnoise(u * 1.6 + 3, (v + e) * 1.6 + 7) - vnoise(u * 1.6 + 3, (v - e) * 1.6 + 7);
      const n = norm3([nx - gx * 2.6, ny - gy * 2.6, nz]);
      const crev = 1 - smooth(0.28, 0.5, lump);
      let c = lerp3(hex('#a65a2c'), hex('#6a2c12'), sat(0.5 + ny * 0.5));
      c = lerp3(c, hex('#c87a44'), smooth(0.55, 0.8, lump) * 0.7);
      if (vnoise(u * 4, v * 4) > 0.86) c = lerp3(c, hex('#d8b890'), 0.3);
      // matte patches of browned mince showing through the glaze
      const matte = smooth(0.6, 0.75, vnoise(u * 1.1 + 40, v * 1.1));
      if (vnoise(u * 6 + 9, v * 6) > 0.86) c = lerp3(c, hex('#2e5a1a'), 0.7);
      // the glaze: sauce over most of it, pooled in the crevices
      const sauce = sat(0.45 + smooth(-0.4, 0.6, ny) * 0.35 + crev * 0.4 - matte * 0.6);
      c = lerp3(c, hex('#b8220e'), sauce * 0.75);
      // its own heat: the cracks glow ember-orange, brightest towards the middle (deepest heat)
      const crackLine = 1 - smooth(0.0, 0.035, Math.abs(vnoise(u * 1.5 + 11, v * 1.5) - 0.5));
      const ember = (crackLine * smooth(0.45, 0.8, crev + 0.3) * 0.7 + crev * 0.12) * smooth(0.3, 0.8, nz);
      // light: a warm front fill (its own glow off the strands and the wall), the sun's rim from behind and above
      // a key from up and to the left (the bright sky over the courtyard), a hard terminator, the shade side warm
      const kd = n[0] * KEY[0] + n[1] * KEY[1] + n[2] * KEY[2];
      const front = 0.22 + smooth(-0.05, 0.25, kd) * (0.55 + 0.5 * kd) + 0.12 * Math.max(0, n[1]);
      const sd = n[0] * SD[0] + n[1] * SD[1] + n[2] * SD[2];
      const rim = smooth(0.8, 0.99, Math.sqrt(q2)) * smooth(0.0, 0.5, sd + 0.3) * smooth(0, -0.7, ny) * 1.5;
      // a sheen of the bright sky on its wet top, and a hot glint
      const hv = norm3([-0.3, -0.7, 1]);
      const sp = Math.max(0, n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]) ** (20 + sauce * 30) * (0.5 + sauce * 1.1);
      let R = c[0] * front * 1.25 + sp * 255 + rim * 255;
      let G = c[1] * front * 1.05 + sp * 220 + rim * 200;
      let B = c[2] * front * 0.9 + sp * 180 + rim * 110;
      R += 255 * ember * 1.1;
      G += 140 * ember * 1.1;
      B += 30 * ember;
      const q = (j2 * bw + i2) * 4;
      const ink = smooth(0.95, 1.0, Math.sqrt(q2));
      d[q] = tone(R * (1 - ink) + 30 * ink);
      d[q + 1] = tone(G * (1 - ink) + 8 * ink);
      d[q + 2] = tone(B * (1 - ink) + 4 * ink);
      d[q + 3] = q2 > 1 ? (255 * (1.04 - q2)) / 0.04 : 255;
    }
  }
  cg.putImageData(img, 0, 0);
  ctx.drawImage(cv, ox, oy, bw / k, bw / k);
  cv.width = cv.height = 0;
  // the hot glint on its glaze, up and to the left, and a second smaller one
  ctx.fillStyle = rgba('#fffaf0', 0.7);
  ctx.beginPath();
  ctx.ellipse(x - r * 0.34, y - r * 0.5, 5, 2, -0.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#fff0d8', 0.7);
  ctx.beginPath();
  ctx.ellipse(x - r * 0.55, y - r * 0.28, 2.2, 1.2, -0.9, 0, TAU);
  ctx.fill();
  // sauce flicked off its right side by the strike
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + i * 0.45 + (hash(i, 7) - 0.5) * 0.3;
    const dd = r * (1.18 + hash(i, 8) * 0.35);
    drop(ctx, x + Math.cos(a) * dd * 1.02 + 6, y + Math.sin(a) * dd, 1.6 + hash(i, 9) * 1.8);
  }
}

// ——— the picture ———

const BALL_BOX = { x: BALL.x - BALL.r * 1.45, y: BALL.y - BALL.r * 1.45, w: BALL.r * 3.2, h: BALL.r * 2.9 };
const S3_BOX = { x: S3.x - 14, y: POLE_Y, w: S3.bow * 1.25 + 34, h: FLOOR_Y - POLE_Y + 4 };

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, courtyardPx);
  shafts(ctx);
  L.surround(ctx, 0.55);
  rack(ctx);
  strands(ctx);
  twanging(ctx, S1, 11);
  twanging(ctx, S2, 22);
  L.bloom(ctx, 0.35, 70);
  // the meatball's own heat glowing out over the strands (here, so the ball's box doesn't clip it)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, BALL.x, BALL.y, BALL.r * 1.9, '#ff6a20', 0.35);
  ctx.restore();
  hops(ctx);
}

export const MEATBALLBOUNCE_CARD: CardSceneSpec = {
  id: 'meatballbounce',
  frame: 'window',
  motion: 'idle',
  focus: { x: 286, y: 160, r: 112 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'ball', motion: 'sprite', box: BALL_BOX, draw: (ctx) => meatball(ctx) },
    { id: 'str3', motion: 'sprite', box: S3_BOX, draw: (ctx) => strand3(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.1, cool: 0.38, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.4),
};

/** The beat (0…1): the ball eases back off the strand (the bow relaxing), then strikes it again (HIT): it squashes, the
 *  strand bows wide and twangs back and forth, a flash at the contact, drops of sauce flick off; the ball settles back
 *  against the bow (the still). */
const HIT = 0.32;
// ——— the ambient: what keeps moving between the strikes (loops never pause) ———

const LOOP = 4.5;
/** The noon sun's shafts (as `shafts` draws them): how lit a point is by them, soft at their edges. */
const SHAFTS: [number, number, number][] = [
  [420, 30, 0.2],
  [470, 18, 0.16],
  [250, 22, 0.12],
  [160, 14, 0.1],
];
function inShafts(x: number, y: number): number {
  let l = 0;
  const f = (y - POLE_Y) / (FLOOR_Y - POLE_Y);
  if (f < 0 || f > 1) return 0;
  for (const [x0, w, a] of SHAFTS) {
    const xs = x0 - 90 * f;
    const d = Math.min(x - xs, xs + w - x);
    l = Math.max(l, smooth(-3, 4, d) * (a / 0.2) * (1 - f * 0.7));
  }
  return l;
}
/** The steam off the hot meatball: wisps born on its top, rising and swelling, swaying, gone below the pole. */
const STEAM = Array.from({ length: 13 }, (_, i) => ({ c: 1 + (i % 2), ph: hash(i, 51), a: -2.5 + hash(i, 52) * 1.7, sway: 1 + (i % 3), amp: 5 + hash(i, 53) * 7, r: 9 + hash(i, 54) * 7, rise: 62 + hash(i, 55) * 30 }));

/** The twang marks (as `twanging` draws them) still running out from S1 and S2: a pair of short arcs either side of
 *  each strand, born at its swing's edge and running out a little way, fading; three a loop each, staggered. */
function twangRings(ctx: Ctx, p: number): void {
  const ym = (POLE_Y + FLOOR_Y) / 2 + 10;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.3;
  for (const [j, s] of [S1, S2].entries()) {
    for (let i = 0; i < 3; i++) {
      const q = (((p * 3 + i / 3 + j * 0.17) % 1) + 1) % 1;
      const a = Math.sin(Math.PI * q) * (1 - q) * 1.4 * 0.75;
      if (a < 0.01) continue;
      const r = s.amp + 4 + q * 20;
      ctx.strokeStyle = rgba('#fff0c8', Math.min(0.85, a));
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(s.x, ym, r, k > 0 ? -0.3 : Math.PI - 0.3, k > 0 ? 0.3 : Math.PI + 0.3);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/** The ambient: steam keeps rising off the hot meatball, its ember cracks breathe, the bowed strand keeps shivering
 *  where it's still ringing, and dust drifts down the noon sun's shafts behind. The strike rides on top. */
function meatballAmbient(k: CardLive): RareAmbient {
  const ball = k.sprite('ball');
  const str = k.sprite('str3');
  const dust = ambientMotes({
    box: { x: 60, y: POLE_Y + 6, w: 440, h: FLOOR_Y - POLE_Y - 20 },
    n: 70,
    down: true,
    cross: 1,
    size: [1.1, 2.1],
    col: '#fff4d0',
    a: 1,
    // in the shafts, and behind the ball (never over it)
    lit: (x, y) => (Math.hypot(x - BALL.x, y - BALL.y) < BALL.r + 6 ? 0 : Math.min(1, inShafts(x, y) * 1.6)),
    calm: k.calm,
  });
  const steam = k.calm ? STEAM.slice(0, 5) : STEAM;
  let bx = 0;
  let sx = 1;
  let sy = 1;
  return {
    update(p) {
      bx = ball.x;
      sx = ball.scaleX;
      sy = ball.scaleY;
      // the bow still ringing a little (on top of the beat's own bow), dying into the strike and back
      str.scaleX *= 1 + 0.08 * Math.sin(TAU * 9 * p) * (0.6 + 0.4 * Math.sin(TAU * 2 * p + 1));
    },
    draw(ctx, p) {
      dust.draw?.(ctx, p, -1);
      // the ember cracks breathing (clipped to the ball)
      const br = 0.5 + 0.5 * Math.sin(TAU * 3 * p - 1.2);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(BALL.x + bx, BALL.y, BALL.r * SQ.x * 0.98 * sx, BALL.r * SQ.y * 0.98 * sy, 0, 0, TAU);
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, BALL.x + bx - 6, BALL.y + 8, BALL.r * 1.05, '#ff5a10', 0.4 * br);
      ctx.restore();
      // the twangs: rings of ticks still running out from the two struck strands, fading as they go
      twangRings(ctx, p);
      // the steam (pale, over the strands behind)
      ctx.save();
      for (const w of steam) {
        const q = (((p * w.c + w.ph) % 1) + 1) % 1;
        const sx0 = BALL.x + bx * (1 - q) + Math.cos(w.a) * BALL.r * SQ.x * 0.9;
        const sy0 = BALL.y + Math.sin(w.a) * BALL.r * SQ.y * 0.9;
        const y = sy0 - w.rise * q - 6;
        const x = sx0 + Math.sin(TAU * w.sway * p + w.ph * TAU) * w.amp * q + 8 * q;
        const a = Math.sin(Math.PI * q) ** 1.5 * smooth(POLE_Y - 4, POLE_Y + 22, y) * 0.5;
        if (a < 0.005) continue;
        glowFast(ctx, x, y, w.r * (0.8 + 1.4 * q), '#fffaf2', a);
      }
      ctx.restore();
    },
  };
}

registerCardScene(
  MEATBALLBOUNCE_CARD,
  rareLive({
    loop: LOOP,
    at: 1,
    dur: 1.8,
    sprites: { ball: 1, str3: 1 },
    ambient: meatballAmbient,
    setup(k) {
      const ball = k.sprite('ball');
      const str = k.sprite('str3');
      ball.pivot = [BALL.x, BALL.y];
      str.pivot = [S3.x, S3_CONTACT];
      return {
        beat(u) {
          const back = u < HIT ? bump(u / HIT, 0.6) : 0;
          const ring = u >= HIT ? spring((u - HIT) / (1 - HIT), 4, 0.04) : 0;
          ball.x = -16 * back + 6 * Math.max(0, ring);
          // squashed against the strand on the strike, round as it draws back
          const sq = 0.08 * back - 0.18 * Math.max(0, ring);
          ball.scaleX = 1 + sq;
          ball.scaleY = 1 - sq * 0.8;
          // the bow: relaxing as the ball draws off, then thrown wide and ringing
          str.scaleX = Math.max(0.85, 1 - 0.7 * back + 1.1 * ring);
        },
        draw(ctx, u) {
          const f = flash(u - HIT, 0.22);
          if (f > 0) {
            glowFast(ctx, S3.x + S3.bow, S3_CONTACT, 66, '#ffb060', 0.85 * f);
            glowFast(ctx, S3.x + S3.bow, S3_CONTACT, 14, '#fffbe8', 0.8 * f);
          }
          // drops flicked off the strike
          const q = (u - HIT) / 0.5;
          if (q > 0 && q < 1) {
            ctx.save();
            ctx.globalAlpha = 1 - q * q;
            for (let i = 0; i < 4; i++) {
              const a = -1.1 + i * 0.5;
              drop(ctx, S3.x + S3.bow + Math.cos(a) * (8 + 60 * q), S3_CONTACT + Math.sin(a) * (8 + 50 * q) + 60 * q * q, 2 + hash(i, 4));
            }
            ctx.restore();
          }
        },
      };
    },
  }),
);
