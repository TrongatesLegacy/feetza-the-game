// Bird Feeder's card (Rare: a still and one idle beat; pick BF5 from the feet budget re-gate, the bird table; painted in
// Rare batch 35, 2026-12-17). The card brings more flyers, and a seagull that drops a crust, so: a garden bird table on
// a spring morning; the sparrows burst off it as a golden seagull lands, far too big for the table, which tips, the
// crust end of a pizza slice sliding off its low end. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the gull itself, molten gold, glowing from within; its
// light warms the table's top, the sparrows' near sides, the blossom and the hedge's crown round it. The low sun is just
// behind the table, half hidden by the hedge: it rims the gull's wings along their trailing edges and backlights the
// feather tips, and throws the table's and the post's shade towards us over the dewy lawn. The rest is a soft green
// shade: a hedge, the garden's trees in haze, a blossom bough at the top corners.
// The gull is painted pixel by pixel: its body, neck, head, bill and tail melted together as one form (the bill grown
// out of the face, closed, a gape line on its near side only), its wings feather by
// feather (coverts, secondaries, primaries spread as fingers), all of it molten gold (a gold mirror of the garden and
// the morning sky, hot seams glowing through, the sun's white-gold rim).
//
// Far to near: the garden in haze, the sun, the hedge, the lawn, the post (still); the far wing (a sprite); the tray (a
// sprite); the gull's body, legs and head (still, over the tray); the near wing (a sprite); the crust and the four
// sparrows (sprites). Live: the gull's wings beat once, hard, as it lands; the table tips further and wobbles back; the
// crust slides off and drops; the sparrows scatter. All loop under it (the ambient: loops never pause), blossom
// petals flutter down from the boughs either side and the sparrows hover on beating wings (blossomAmbient).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, bump, rareLive, spring } from '../../art/scene/rare';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#2a1404';

/** The light: the gull, molten gold (at its breast). */
const L = keyLight({ x: 298, y: 150, col: '#ffbe3c', reach: 230, dark: '#0c180e', fill: '#34503a', hot: '#fff2c4', rimCol: '#fff0b8' });
/** The low sun: just behind the table, its top over the hedge. */
const SUN = { x: 396, y: 192 };
/** The sun's direction as the gull's surface sees it (behind, low, to the right): a unit vector (x right, y down, z to us). */
const SUN_DIR: V3 = norm3([0.55, 0.35, -0.76]);
/** The hedge's top at x. */
const hedgeTop = (x: number): number => 178 + 7 * Math.sin(x * 0.021 + 0.4) + 4 * Math.sin(x * 0.067 + 2) + 6 * fbm(x * 0.05, 3.3, 3);
/** The hedge's foot (where the lawn starts). */
const HEDGE_FOOT = 262;

/** The table: its tray's middle (where the post holds it), its half-length, and how far it has tipped (rad; its left
 *  end down, where the gull's feet land). */
const TRAY = { x: 292, y: 238, hl: 88 };
const TILT = -0.19;
/** The post: its middle at the top, its half-width. */
const POST = { x: 296, y: 246, hw: 8 };

// ——— noise and colour ———

type RGB = [number, number, number];
type V3 = [number, number, number];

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
function norm3(v: V3): V3 {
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

// ——— the garden ———

/** The gull's light on a point of the garden (0…1): falling off with distance. */
const gullLight = (x: number, y: number): number => 1 / (1 + (Math.hypot(x - L.x, (y - L.y) * 1.2) / 110) ** 2);

/** The garden pixel by pixel: a soft green morning haze with the garden's far trees in it, the low sun's glow over the
 *  hedge; the hedge (small leaves in clumps, dark inside, their edges lit through where the sun is behind them, warmed
 *  by the gull near it); the lawn at its foot (dew, the sun's sheen, the table's shade coming towards us). */
function gardenPx(x: number, y: number, o: Float32Array): void {
  const sd = Math.hypot(x - SUN.x, (y - SUN.y) * 1.3);
  const sunK = Math.exp(-sd / 40) * 0.75;
  const sunWide = Math.exp(-sd / 150);
  const gl = gullLight(x, y);
  const ht = hedgeTop(x);
  let c: RGB;
  if (y < ht + 1) {
    // the haze: pale towards the sun, green above; the far trees soft masses in it
    c = lerp3(hex('#16261c'), hex('#34503a'), smooth(0, 180, y));
    c = lerp3(c, hex('#d8d8a0'), sunWide * 0.45);
    const tree = smooth(0.42, 0.62, fbm(x * 0.012, y * 0.016 + 4, 4) + (y - 90) * 0.0016);
    const treeC = lerp3(hex('#1c2c1e'), hex('#3a5434'), fbm(x * 0.05, y * 0.05, 3));
    c = lerp3(c, lerp3(treeC, hex('#c8cc98'), sunWide * 0.45), tree * (1 - sunK * 0.6));
    // light through the leaves high up (soft bokeh)
    const bok = smooth(0.8, 0.9, vnoise(x * 0.06 + 9, y * 0.06)) * smooth(160, 40, y) * 0.08;
    c = lerp3(c, hex('#f0ecc0'), bok);
    c = lerp3(c, hex('#fff6dc'), sunK * 0.85);
  } else if (y < HEDGE_FOOT) {
    // the hedge: leaf cells (a Voronoi of small leaves), clumps that bulge towards us
    const clump = fbm(x * 0.035, y * 0.04, 3);
    const lu = x / 4.2;
    const lv = y / 3.4;
    const iu = Math.floor(lu);
    const iv = Math.floor(lv);
    let d1 = 9;
    let d2 = 9;
    let id = 0;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const cx = iu + i + hash(iu + i, iv + j);
        const cy = iv + j + hash(iv + j + 31, iu + i);
        const dd = Math.hypot(lu - cx, lv - cy);
        if (dd < d1) {
          d2 = d1;
          d1 = dd;
          id = hash(iu + i + 7, iv + j + 3);
        } else if (dd < d2) d2 = dd;
      }
    }
    const edge = smooth(0.0, 0.3, d2 - d1);
    const depth = smooth(0.3, 0.75, clump);
    c = lerp3(hex('#0e1e10'), lerp3(hex('#2a4a22'), hex('#4e7a32'), id), depth * edge);
    // the top of the hedge lit through by the sun behind it (translucent yellow-green), fading down
    const top = smooth(26, 0, y - ht);
    const through = top * (0.25 + sunWide * 1.4) * (0.4 + 0.6 * id);
    c = lerp3(c, hex('#c8e070'), Math.min(0.85, through * (1 - edge * 0.4)));
    // the gull's warm light on the leaves facing it
    c = lerp3(c, hex('#e8b850'), Math.min(0.5, gl * 0.55 * depth * edge));
    // the sun's crown: a bright frizz right over it
    c = lerp3(c, hex('#fff2c0'), sunK * top * 0.9);
  } else {
    // the lawn: dew-wet, the sun's sheen coming towards us down the middle, the post's and tray's shade over it
    const t = (y - HEDGE_FOOT) / (H - HEDGE_FOOT);
    c = lerp3(hex('#233c1c'), hex('#3c5e28'), smooth(0, 1, t));
    const blade = vnoise(x * 0.9, y * 0.12);
    c = lerp3(c, hex('#6a8e3a'), smooth(0.55, 0.9, blade) * 0.5);
    const sheen = Math.exp(-Math.abs(x - SUN.x + (y - HEDGE_FOOT) * 0.5) / 60) * (1 - t * 0.5);
    c = lerp3(c, hex('#d8e098'), sheen * 0.4 * smooth(0.5, 0.9, blade));
    // the table's shade: from the post and the tray, thrown towards us and left (the sun behind, low, right)
    const sx = POST.x - (y - HEDGE_FOOT) * 0.55;
    const shade = 1 - smooth(10, 18, Math.abs(x - sx)) * 1;
    const trayShade = smooth(0, 6, y - HEDGE_FOOT) * (1 - smooth(70, 96, Math.abs(x - (TRAY.x - 26 - (y - HEDGE_FOOT) * 0.6)))) * smooth(40, 20, y - HEDGE_FOOT);
    c = c.map((v) => v * (1 - 0.45 * Math.max(shade, trayShade))) as RGB;
    // dew glints
    const dew = smooth(0.94, 0.98, hash(Math.floor(x / 2), Math.floor(y / 2)));
    c = lerp3(c, hex('#fff8e0'), dew * (0.3 + sheen));
  }
  // the gull's glow on everything near it
  c = [c[0] + 70 * gl * gl, c[1] + 46 * gl * gl, c[2] + 10 * gl * gl];
  o[0] = tone(c[0]);
  o[1] = tone(c[1]);
  o[2] = tone(c[2]);
  o[3] = 1;
}

/** One blossom: five petals round a gold heart, white flushed pink, lit on the side towards `lx, ly`. */
function blossom(ctx: Ctx, x: number, y: number, r: number, rot: number, warm: number): void {
  for (let i = 0; i < 5; i++) {
    const a = rot + (i / 5) * TAU;
    const px = x + Math.cos(a) * r * 0.62;
    const py = y + Math.sin(a) * r * 0.62;
    const g = ctx.createRadialGradient(x, y, 0, px, py, r * 0.75);
    g.addColorStop(0, '#e888a8');
    g.addColorStop(0.45, '#f6d6e0');
    g.addColorStop(1, warm > 0.3 ? '#fff0d8' : '#f4ecf0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, r * 0.55, r * 0.42, a, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#8a4a5a', 0.45);
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }
  ctx.fillStyle = '#c8901a';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.2, 0, TAU);
  ctx.fill();
  if (warm > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowAt(ctx, x, y, r * 1.2, '#ffb040', 0.35 * warm);
    ctx.restore();
  }
}

/** A blossom bough: a dark crooked branch with twigs, clusters of blossom and a few young leaves along it. */
function bough(ctx: Ctx, pts: [number, number][], seed: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // the branch, thick at its root, its top edge catching the sky
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const w = 7 * (1 - i / pts.length) + 1.6;
    ctx.strokeStyle = '#1e1410';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = rgba('#8a7a60', 0.6);
    ctx.lineWidth = w * 0.3;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - w * 0.3);
    ctx.lineTo(x1, y1 - w * 0.3);
    ctx.stroke();
  }
  // twigs and their clusters
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i];
    const h = hash(i, seed);
    const tw: [number, number] = [x + (h - 0.5) * 40, y + 12 + h * 18];
    ctx.strokeStyle = '#24180e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo((x + tw[0]) / 2 + 4, y + 4, tw[0], tw[1]);
    ctx.stroke();
    // young leaves
    for (let k = 0; k < 2; k++) {
      const a = 0.6 + k * 1.6 + h;
      ctx.fillStyle = k ? '#5a8a2a' : '#78a438';
      ctx.beginPath();
      ctx.ellipse(tw[0] + Math.cos(a) * 6, tw[1] + Math.sin(a) * 4, 5, 2, a, 0, TAU);
      ctx.fill();
    }
    const n = 3 + Math.floor(h * 3);
    for (let k = 0; k < n; k++) {
      const hk = hash(k + i * 9, seed + 5);
      const bx = (k % 2 ? tw[0] : x) + (hk - 0.5) * 18;
      const by = (k % 2 ? tw[1] : y) + (hash(k, i + seed) - 0.5) * 14;
      blossom(ctx, bx, by, 6 + hk * 3, hk * 3, gullLight(bx, by) * 1.6);
    }
  }
  ctx.restore();
}

/** Grass along the hedge's foot and in the lawn: tufts of blades, dark at their roots, their tips lit by the sun. */
function grass(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    const x = hash(i, 3) * W;
    const y = HEDGE_FOOT - 4 + hash(i, 7) * (H - HEDGE_FOOT + 8);
    const l = 6 + hash(i, 11) * 9 * (0.6 + (y - HEDGE_FOOT) / 40);
    const lean = (hash(i, 13) - 0.5) * 0.8;
    const sunK = Math.exp(-Math.abs(x - SUN.x) / 90);
    ctx.strokeStyle = hash(i, 17) > 0.5 ? '#2c4a1c' : '#3e6424';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * l * 0.3, y - l * 0.6, x + lean * l, y - l);
    ctx.stroke();
    if (sunK > 0.2 || hash(i, 19) > 0.7) {
      ctx.strokeStyle = rgba('#e8f0a0', 0.25 + sunK * 0.5);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x + lean * l * 0.5, y - l * 0.55);
      ctx.lineTo(x + lean * l, y - l);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ——— the table ———

/** Wood grain at a point (along u, across v): 0…1. */
const grain = (u: number, v: number, seed: number): number => {
  const w = v * 1.6 + fbm(u * 0.02 + seed, v * 0.3, 2) * 2.4 + Math.sin(u * 0.05 + seed) * 0.6;
  return 0.5 + 0.5 * Math.sin(w * 3.1) * (0.6 + 0.4 * vnoise(u * 0.3, v * 2));
};

/** The post pixel by pixel: a square post of weathered pine, its front face in the shade (the sun behind it), its left
 *  edge catching the sky, the gull's warm light high on it, lichen spots; its foot in the grass. */
function postPx(x: number, y: number, o: Float32Array): void {
  if (y < POST.y - 4) return;
  const dx = x - POST.x;
  const hw = POST.hw + (y - POST.y) * 0.02;
  if (Math.abs(dx) > hw + 0.6) return;
  const side = dx > hw * 0.35 ? 1 : 0;
  const g = grain(y * 2, dx * 0.3, 4);
  let c = lerp3(hex('#4a3826'), hex('#6a5238'), g);
  c = lerp3(c, hex('#8a8a70'), smooth(0.7, 0.85, fbm(x * 0.2, y * 0.06, 2)) * 0.35);
  const k = side ? 0.45 : 0.62;
  const warm = smooth(300, 246, y) * 0.9;
  let R = c[0] * k + 120 * warm * (1 - side * 0.6);
  let G = c[1] * k + 74 * warm * (1 - side * 0.6);
  let B = c[2] * k + 20 * warm * (1 - side * 0.6);
  // the sun's rim down its right edge (behind it)
  const rim = smooth(hw - 2, hw - 0.4, dx);
  R += 200 * rim;
  G += 180 * rim;
  B += 120 * rim;
  // the bracket's shadow under the tray
  const sh = smooth(POST.y + 16, POST.y, y) * 0.5;
  R *= 1 - sh;
  G *= 1 - sh;
  B *= 1 - sh;
  const ink = smooth(hw - 0.6, hw + 0.4, Math.abs(dx)) + (Math.abs(dx - hw * 0.35) < 0.5 ? 0.5 : 0);
  o[0] = tone(R * (1 - Math.min(1, ink)) + 30 * Math.min(1, ink));
  o[1] = tone(G * (1 - Math.min(1, ink)) + 18 * Math.min(1, ink));
  o[2] = tone(B * (1 - Math.min(1, ink)) + 8 * Math.min(1, ink));
  o[3] = 1 - smooth(hw + 0.2, hw + 0.6, Math.abs(dx));
}

/** The tray's frame (its own u along, v down; v 0 its top surface's front edge). */
const TCOS = Math.cos(TILT);
const TSIN = Math.sin(TILT);
const toTray = (x: number, y: number): [number, number] => {
  const dx = x - TRAY.x;
  const dy = y - TRAY.y;
  return [dx * TCOS + dy * TSIN, -dx * TSIN + dy * TCOS];
};
const fromTray = (u: number, v: number): [number, number] => [TRAY.x + u * TCOS - v * TSIN, TRAY.y + u * TSIN + v * TCOS];
/** The tray's top surface's depth (seen a little from above), its front face's height, its rim's height. */
const TOP_D = 24;
const FACE_H = 8;
const LIP = 4;

/** The tray pixel by pixel, in its tipped frame: the top surface (boards, seed scattered and sliding to the low end),
 *  its raised lip round the edge, the front face of its frame. The top is lit by the gull right over it, its front face
 *  in the shade with the sun's rim on its lower edge; the boards' ends at the low end splintered. */
function trayPx(x: number, y: number, o: Float32Array): void {
  const [u, v] = toTray(x, y);
  // the top surface runs from v −TOP_D (its back edge) to 0 (its front); its left and right ends are slanted a little
  // (seen from above and the right)
  const back = -TOP_D;
  const slant = (v - back) * 0.3;
  const uL = -TRAY.hl + slant;
  const uR = TRAY.hl - 6 + slant;
  if (v < back || v > FACE_H + 1) return;
  if (u < uL - 1.5 || u > uR + 7) return;
  let c: RGB;
  let lightK: number;
  let rim = 0;
  let a = 1;
  if (v < 0) {
    // the top: the back lip, then the boards
    if (u < uL || u > uR) {
      // the side lips' tops
      if (u < uL - 1 || u > uR + 1) return;
    }
    const lipBack = v < back + 2.5;
    const lipEnd = u < uL + 3 || u > uR - 3;
    const g = grain(u, v * 0.4, 2);
    c = lerp3(hex('#8a6a44'), hex('#b08a5c'), g);
    // board seams across the depth
    const seam = Math.abs(((v - back) / TOP_D) * 3 - Math.round(((v - back) / TOP_D) * 3)) < 0.06 ? 1 : 0;
    c = c.map((q) => q * (1 - seam * 0.5)) as RGB;
    lightK = 0.75 + 0.6 * gullLight(x, y) * 2;
    if (lipBack || lipEnd) {
      c = lerp3(c, hex('#6a4c2e'), 0.3);
      lightK *= 1.1;
    }
    // seed scattered on it, more down at the low end (sliding)
    const sd = hash(Math.floor(u / 2.2), Math.floor(v / 2.2) + 50);
    const dense = 0.6 + 0.35 * smooth(TRAY.hl, -TRAY.hl, u);
    if (sd > dense + 0.02 && !lipBack && !lipEnd) {
      const fu = (u / 2.2) % 1;
      const fv = (v / 2.2) % 1;
      const dd = Math.hypot((fu < 0 ? fu + 1 : fu) - 0.5, (fv < 0 ? fv + 1 : fv) - 0.5);
      if (dd < 0.38) {
        c = lerp3(hex('#e8d0a0'), hex('#5a3a20'), hash(Math.floor(u), Math.floor(v)) > 0.5 ? 0.15 : 0.75);
        if (dd < 0.15) rim = 0.3;
      }
    }
  } else {
    // the front face of the frame, end grain splintered at the low end
    if (u < uL - 1 || u > uR + 6) return;
    const g = grain(u, v, 7);
    c = lerp3(hex('#4a3420'), hex('#6a4c30'), g);
    lightK = 0.55 + 0.4 * gullLight(x, y);
    // its top edge catches the gull's light, its lower edge the sun's rim from behind
    rim = smooth(FACE_H - 2, FACE_H, v) * 0.8;
    lightK += smooth(1.5, 0, v) * 0.5;
    // the right end's face (turned away, darker)
    if (u > uR) {
      lightK *= 0.55;
      if (v > FACE_H - (u - uR) * 0.3) a = 0;
    }
  }
  const gl = gullLight(x, y);
  let R = c[0] * lightK + 90 * gl * (v < 0 ? 1 : 0.3);
  let G = c[1] * lightK * 0.95 + 56 * gl * (v < 0 ? 1 : 0.3);
  let B = c[2] * lightK * 0.8 + 14 * gl * (v < 0 ? 1 : 0.3);
  R += 230 * rim;
  G += 200 * rim;
  B += 130 * rim;
  // ink at the outline and between the top and the face
  const edgeDist = Math.min(Math.abs(v - back + LIP), Math.abs(v - FACE_H), Math.abs(u - uL + 1), Math.abs(u - uR - 6));
  let ink = 1 - smooth(0.2, 0.9, edgeDist);
  ink = Math.max(ink, 1 - smooth(0.1, 0.6, Math.abs(v)));
  o[0] = tone(R * (1 - ink) + 30 * ink);
  o[1] = tone(G * (1 - ink) + 16 * ink);
  o[2] = tone(B * (1 - ink) + 6 * ink);
  o[3] = a;
}

/** The tray's raised lip along its back edge and ends (a strip of wood standing up off the top), drawn over the top. */
function trayLip(ctx: Ctx): void {
  const back = -TOP_D;
  const p = new Path2D();
  const a = fromTray(-TRAY.hl + 0.3 * 0, back);
  const b = fromTray(TRAY.hl - 6 + 0, back);
  p.moveTo(a[0], a[1]);
  p.lineTo(b[0], b[1]);
  const b2 = fromTray(TRAY.hl - 6, back - LIP);
  const a2 = fromTray(-TRAY.hl, back - LIP);
  p.lineTo(b2[0], b2[1]);
  p.lineTo(a2[0], a2[1]);
  p.closePath();
  ctx.fillStyle = '#5a4028';
  ctx.fill(p);
  ctx.strokeStyle = rgba('#ffd890', 0.8);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(a2[0], a2[1]);
  ctx.lineTo(b2[0], b2[1]);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9;
  ctx.stroke(p);
}

/** The two brackets from the post up to the tray's underside (the near one), in the post's shade. */
function brackets(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'butt';
  for (const s of [-1, 1]) {
    const [x0, y0] = fromTray(s * 30, FACE_H);
    const x1 = POST.x + s * POST.hw;
    const y1 = POST.y + 26;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = s < 0 ? '#5a4430' : '#3e2e20';
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }
  ctx.restore();
}

function tray(ctx: Ctx): void {
  pixels(ctx, TRAY_BOX, trayPx, 2);
  trayLip(ctx);
}

/** The crust: the gull's dropped pizza, the crust end of a slice (the gull has had the point), lying on the tray's
 *  low end and tipping over it, its crust hanging off. Seen a little from above like the tray: a puffed, golden-brown
 *  crust, blistered, round the slice's outer end; inside it a red rim of sauce, then melted cheese (blistered gold,
 *  stringy at the bitten end) with two slices of pepperoni; the bite's scallops at its inner end; its near edge's
 *  thickness (pale dough) underneath. The gull's light warms its top. Drawn in its own frame: x from the crust (0) to
 *  the bite (41), y across (±20 at the crust), squashed across by the tray's depth and turned to its tilt.
 *  `CRUST` is its middle (it turns round it as it tumbles). */
const CRUST = { x: 212, y: 241, rot: TILT - 0.32, squash: 0.62 };
function crust(ctx: Ctx): void {
  const { x, y, rot, squash } = CRUST;
  /** the slice's half-width at x (a wedge narrowing to the bite) */
  const hw = (u: number): number => 20 - u * 0.36;
  const outline = new Path2D();
  outline.moveTo(1, -hw(1));
  outline.lineTo(39, -hw(39));
  // the bite: two scallops in from the point
  outline.quadraticCurveTo(33, -3.6, 36, -0.4);
  outline.quadraticCurveTo(32.5, 3.2, 40, hw(40));
  outline.lineTo(1, hw(1));
  // the crust's outer end, bowed out
  outline.quadraticCurveTo(-8, 0, 1, -hw(1));
  outline.closePath();
  /** the crust's inner edge (bowed out like its outer end, about 8 in) */
  const crustBand = new Path2D();
  crustBand.moveTo(1, -hw(1));
  crustBand.quadraticCurveTo(-8, 0, 1, hw(1));
  crustBand.lineTo(10, hw(10));
  crustBand.quadraticCurveTo(3, 0, 10, -hw(10));
  crustBand.closePath();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, squash);
  ctx.translate(-20, 0);
  ctx.lineJoin = 'round';
  // its thickness: the dough's near edge, under the top (pale, in shade)
  ctx.save();
  ctx.translate(0, 4.2);
  ctx.fillStyle = '#9a6a34';
  ctx.fill(outline);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke(outline);
  ctx.restore();
  // the top: sauce first, all over (it shows as a rim inside the crust and along the cut sides)
  ctx.fillStyle = '#b8281a';
  ctx.fill(outline);
  ctx.save();
  ctx.clip(outline);
  // the cheese, melted over the sauce, its edge wavy a little in from the crust and the sides
  const cheese = new Path2D();
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const u = 12 + t * 26;
    const yy = -hw(u) + 1.8 + Math.sin(i * 2.1) * 0.6;
    if (i === 0) cheese.moveTo(u, yy);
    else cheese.lineTo(u, yy);
  }
  cheese.lineTo(42, 0);
  for (let i = N; i >= 0; i--) {
    const t = i / N;
    const u = 12 + t * 26;
    cheese.lineTo(u, hw(u) - 1.8 - Math.sin(i * 1.7) * 0.6);
  }
  for (let i = 0; i <= 8; i++) {
    const yy = hw(12) - 1.8 - (i / 8) * (hw(12) * 2 - 3.6);
    cheese.lineTo(12.5 - 6 * (1 - (yy / hw(12)) ** 2) * 0.7 + Math.sin(i * 2.7) * 0.8, yy);
  }
  cheese.closePath();
  const cg = ctx.createLinearGradient(0, -20, 30, 20);
  cg.addColorStop(0, '#fff2b0');
  cg.addColorStop(0.5, '#ffd25a');
  cg.addColorStop(1, '#e8a030');
  ctx.fillStyle = cg;
  ctx.fill(cheese);
  // the cheese's browned blisters
  for (let i = 0; i < 6; i++) {
    const u = 15 + hash(i, 31) * 20;
    const v = (hash(i, 32) - 0.5) * hw(u) * 1.4;
    ctx.fillStyle = rgba('#c07020', 0.55);
    ctx.beginPath();
    ctx.ellipse(u, v, 1.6 + hash(i, 33), 1.2, 0, 0, TAU);
    ctx.fill();
  }
  // two slices of pepperoni: red, darker rims, cupped (lit on the far side of the cup), spots of fat
  for (const [px, py, r] of [[19, -6.5, 5.6], [28.5, 5, 4.6]] as const) {
    ctx.fillStyle = '#7a1408';
    ctx.beginPath();
    ctx.arc(px, py + 0.6, r, 0, TAU);
    ctx.fill();
    const pg = ctx.createRadialGradient(px - r * 0.3, py - r * 0.3, 0, px, py, r);
    pg.addColorStop(0, '#e0503a');
    pg.addColorStop(0.75, '#b82818');
    pg.addColorStop(1, '#8a1a0c');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.9, 0, TAU);
    ctx.fill();
    for (let j = 0; j < 3; j++) {
      ctx.fillStyle = rgba('#ff9a80', 0.5);
      ctx.beginPath();
      ctx.arc(px + (hash(j, px) - 0.5) * r, py + (hash(j, py + 9) - 0.5) * r, 0.7, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = rgba('#ffe0c0', 0.6);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.75, Math.PI * 1.1, Math.PI * 1.6);
    ctx.stroke();
  }
  // a string of cheese pulled at the bite
  ctx.strokeStyle = rgba('#fff0b0', 0.9);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(34.5, -1.5);
  ctx.quadraticCurveTo(38, -1, 40.5, 1.2);
  ctx.stroke();
  ctx.restore();
  // the crust: puffed, golden-brown, its ridge lit, darker where it meets the sauce, blistered
  const kg = ctx.createLinearGradient(-6, 0, 10, 0);
  kg.addColorStop(0, '#7a3a0c');
  kg.addColorStop(0.35, '#d08a34');
  kg.addColorStop(0.6, '#eab060');
  kg.addColorStop(1, '#94501a');
  ctx.fillStyle = kg;
  ctx.fill(crustBand);
  ctx.save();
  ctx.clip(crustBand);
  for (let i = 0; i < 7; i++) {
    const v = -16 + i * 5.3 + (hash(i, 41) - 0.5) * 2;
    const u = -2.5 + 4.5 * (v / 20) ** 2 + 4 + (hash(i, 42) - 0.5) * 2.5;
    ctx.fillStyle = rgba('#6a3008', 0.5);
    ctx.beginPath();
    ctx.ellipse(u, v, 1.5 + hash(i, 43) * 0.8, 1.9, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#fff0c8', 0.6);
    ctx.beginPath();
    ctx.ellipse(u - 0.5, v - 0.7, 0.8, 0.8, 0, 0, TAU);
    ctx.fill();
  }
  // the ridge's light
  ctx.strokeStyle = rgba('#fff4d0', 0.75);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(4, -hw(4) + 1.5);
  ctx.quadraticCurveTo(-3, 0, 4, hw(4) - 1.5);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.stroke(crustBand);
  ctx.stroke(outline);
  ctx.restore();
}

// ——— the gull ———

/** The head: its middle and size (the bill and eye hang off it). */
const HEAD = { x: 250, y: 108, r: 17 };
/** The gull's body in profile, facing left, landing (its head up and forward, its neck stretched, its tail fanned down
 *  behind): the outline's points, clockwise from the bill's base along the crown, the nape, the shoulders (where the
 *  wings grow), the back to the tail's root and back along the belly and breast to the chin; a Catmull-Rom curve
 *  through them. The tail's fan is feathers of its own. */
const OUTLINE: [number, number][] = [
  [233, 104],
  [237, 96],
  [247, 91],
  [258, 92],
  [266, 98],
  [270, 110],
  [276, 126],
  [290, 136],
  [304, 134],
  [322, 138],
  [340, 147],
  [358, 157],
  [374, 166],
  [378, 176],
  [356, 186],
  [328, 196],
  [302, 200],
  [281, 196],
  [267, 184],
  [259, 166],
  [253, 146],
  [247, 128],
  [240, 118],
  [234, 112],
];

function outlinePoly(): [number, number][] {
  const P = OUTLINE;
  const n = P.length;
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n];
    const p1 = P[i];
    const p2 = P[(i + 1) % n];
    const p3 = P[(i + 2) % n];
    for (let k = 0; k < 8; k++) {
      const t = k / 8;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}

/** The body's height field on a grid (made once a paint): the distance in from the outline, swelled to a pillow (a
 *  rounder dome on the head, a fuller breast); negative outside. Sampled bilinearly. */
interface Grid {
  x0: number;
  y0: number;
  step: number;
  nx: number;
  ny: number;
  h: Float32Array;
}
const PILLOW = 20;
function bodyGrid(box: { x: number; y: number; w: number; h: number }): Grid {
  const poly = outlinePoly();
  const step = 0.5;
  const nx = Math.ceil(box.w / step) + 1;
  const ny = Math.ceil(box.h / step) + 1;
  const h = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x = box.x + i * step;
      const y = box.y + j * step;
      let inside = false;
      let d2 = 1e9;
      for (let k = 0, m = poly.length - 1; k < poly.length; m = k++) {
        const [ax, ay] = poly[m];
        const [bx, by] = poly[k];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
        const ex = bx - ax;
        const ey = by - ay;
        const t = sat(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1));
        const dx = x - ax - ex * t;
        const dy = y - ay - ey * t;
        d2 = Math.min(d2, dx * dx + dy * dy);
      }
      const d = Math.sqrt(d2);
      let v = -d;
      if (inside) {
        const q = Math.min(d, PILLOW) / PILLOW;
        v = PILLOW * Math.sqrt(1 - (1 - q) * (1 - q));
        // the head a rounder dome, the breast fuller
        const hd = Math.hypot(x - HEAD.x, (y - HEAD.y) * 1.15);
        v += 7 * Math.max(0, 1 - (hd / 17) ** 2);
        const bd = Math.hypot(x - 282, (y - 176) * 1.1);
        v += 8 * Math.max(0, 1 - (bd / 26) ** 2);
        v = Math.max(v, 0.001);
      }
      h[j * nx + i] = v;
    }
  }
  // smoothed (three box passes over the inside), so the distance field's creases don't show as ridges
  const tmp = new Float32Array(h.length);
  for (let pass = 0; pass < 3; pass++) {
    for (const [di, dj] of [
      [1, 0],
      [0, 1],
    ] as const) {
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          const q = j * nx + i;
          if (h[q] <= 0) {
            tmp[q] = h[q];
            continue;
          }
          let sum = 0;
          let c = 0;
          for (let k = -3; k <= 3; k++) {
            const ii = i + di * k;
            const jj = j + dj * k;
            if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
            sum += Math.max(0, h[jj * nx + ii]);
            c++;
          }
          tmp[q] = Math.max(0.001, sum / c);
        }
      }
      h.set(tmp);
    }
  }
  return { x0: box.x, y0: box.y, step, nx, ny, h };
}
function sampleGrid(g: Grid, x: number, y: number): number {
  const fx = (x - g.x0) / g.step;
  const fy = (y - g.y0) / g.step;
  const i = Math.max(0, Math.min(g.nx - 2, Math.floor(fx)));
  const j = Math.max(0, Math.min(g.ny - 2, Math.floor(fy)));
  const u = sat(fx - i);
  const v = sat(fy - j);
  const a = g.h[j * g.nx + i];
  const b = g.h[j * g.nx + i + 1];
  const c = g.h[(j + 1) * g.nx + i];
  const d = g.h[(j + 1) * g.nx + i + 1];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** The gold's ramp, dark to hot: deep amber in the shade, gold, yellow-white where it's hottest or catches the sky. */
const RAMP: [number, RGB][] = [
  [0, [34, 10, 0]],
  [0.2, [110, 44, 6]],
  [0.4, [196, 108, 14]],
  [0.58, [240, 166, 36]],
  [0.74, [255, 210, 84]],
  [0.88, [255, 240, 170]],
  [1, [255, 255, 240]],
];
function ramp(v: number): RGB {
  if (v <= 0) return RAMP[0][1];
  for (let i = 1; i < RAMP.length; i++) {
    if (v <= RAMP[i][0]) {
      const [a, ca] = RAMP[i - 1];
      const [b, cb] = RAMP[i];
      return lerp3(ca, cb, (v - a) / (b - a));
    }
  }
  return RAMP[RAMP.length - 1][1];
}

/** Molten gold under the garden's light at a normal: lit soft from the morning sky above, a gold mirror of it (the pale
 *  sky above, the dark garden below, the low sun behind), its own heat glowing through (`heat` 0…1), the sun's
 *  white-gold rim on the edges facing it; `shade` darkens it (tucked feathers, the far wing); `tint` (−1…1) moves it
 *  paler (the gull's white head and breast) or deeper (its darker back and wingtips). */
function gold(n: V3, heat: number, shade: number, tint: number, out: Float32Array): void {
  const nz = Math.max(0.05, n[2]);
  const r: V3 = [2 * nz * n[0], 2 * nz * n[1], 2 * nz * nz - 1];
  const sky = Math.max(0, -n[1] * 0.55 + nz * 0.45 - n[0] * 0.15);
  // the mirror: the bright sky above a crisp horizon, the dark garden just below it
  const mirror = smooth(0.08, -0.2, r[1]) - 0.5 * Math.exp(-((r[1] - 0.18) ** 2) / 0.01);
  const sr = Math.max(0, r[0] * SUN_DIR[0] + r[1] * SUN_DIR[1] + r[2] * SUN_DIR[2]);
  const spec = Math.pow(sr, 12) * 0.6 + Math.pow(Math.max(0, -r[1] * 0.7 + r[2] * 0.3 - r[0] * 0.3), 30) * 0.35;
  const n2 = Math.hypot(n[0], n[1]) || 1;
  const toSun = Math.max(0, (n[0] * SUN_DIR[0] + n[1] * SUN_DIR[1]) / (n2 * Math.hypot(SUN_DIR[0], SUN_DIR[1])));
  const rim = Math.pow(1 - nz, 2) * smooth(0.1, 0.8, toSun) * 1.3;
  let v = 0.12 + 0.36 * sky + 0.3 * mirror + 0.28 * heat + spec * 1.4 + tint * 0.12;
  v = v * (1 - shade) + rim;
  const c = ramp(v);
  // a little of the green garden in the reflections facing down
  const g = smooth(0.2, 0.8, r[1]) * 0.12 * (1 - heat);
  out[0] = tone(c[0] * (1 - g) + 40 * g);
  out[1] = tone(c[1] * (1 - g) + 70 * g);
  out[2] = tone(c[2] * (1 - g) + 30 * g);
}


/** Where the back's deeper gold (the gull's grey mantle) starts: above a line from the nape down to the tail. */
const mantle = (x: number, y: number): number => smooth(4, -4, y - (128 + (x - 280) * 0.42));

// ——— the bill: grown out of the head's outline (one silhouette with it), closed, a gape line on the near side only ———

/** The bill along its length: s 0 at its root on the face (x0) … 1 at its tip (x1, kept inside the gull's layer). */
const BILL = { x0: 237, x1: 201 };
const billS = (x: number): number => (BILL.x0 - x) / (BILL.x0 - BILL.x1);
/** The culmen (the bill's top edge) at s: running on from the forehead, curving down into the hook at the tip. */
const billTop = (s: number): number => 104.4 + 1.6 * s - 0.7 * (1 - s) ** 2 + 7.4 * Math.max(0, (s - 0.7) / 0.3) ** 2;
/** The bill's underside at s: the lower mandible thinning to the gonys' angle (its bulge), then the hook's underside
 *  overhanging its tip. */
function billBot(s: number): number {
  const lower = (q: number) => 116.6 - 3 * q + 0.7 * (1 - q) ** 2 + 2 * Math.exp(-(((q - 0.74) / 0.07) ** 2));
  return s <= 0.88 ? lower(s) : lower(0.88) + (115.4 - lower(0.88)) * ((s - 0.88) / 0.12);
}
/** The gape: the line between the mandibles, on the near side only (the bill's closed), from the mouth's corner back
 *  under the eye to where the hook closes over the lower mandible's tip. */
const billGape = (s: number): number => 111.2 + 1.2 * s;
const GAPE_END = 0.86;
/** The bill's height field: twice the distance in from its edge (so the silhouette's ink is a fine line round it, as
 *  the old bill's was), negative outside. */
function billH(x: number, y: number): number {
  const s = billS(x);
  if (s < -0.2 || x < BILL.x1 - 2) return -9;
  const q = Math.max(0, s);
  const d = Math.min(y - billTop(q), billBot(q) - y, (x - (BILL.x1 - 1.2)) * 0.9);
  return d > 0 ? 2 * d : d;
}
/** A smooth max (the bill and the head melted into one outline where they meet). */
const smax = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
};

/** The body, neck, head, bill and tail pixel by pixel from the outline's height field: one form in molten gold, the
 *  head, breast and belly paler (the gull's white), the back deeper (its grey mantle), small feather scallops over it, a
 *  slow ripple of the melt, the heat strongest in the breast; the bill grown out of the face, paler and smooth (no
 *  feathers), a ruby spot at its gonys and a gape line on its near side; an ink line of dark bronze at the silhouette
 *  only (none where the bill meets the face). */
function bodyPx(g: Grid): (x: number, y: number, o: Float32Array) => void {
  return (x, y, o) => {
    const hb = billH(x, y);
    const h = smax(sampleGrid(g, x, y), hb, 3);
    if (h <= -0.8) return;
    const e = 0.7;
    const gx = (Math.max(0, sampleGrid(g, x + e, y)) - Math.max(0, sampleGrid(g, x - e, y))) / (2 * e);
    const gy = (Math.max(0, sampleGrid(g, x, y + e)) - Math.max(0, sampleGrid(g, x, y - e))) / (2 * e);
    // the bill's share: none behind the face, all of it past the root (the gold runs on unbroken from feathers to bill)
    const b = smooth(239, 233.5, x) * smooth(-0.8, 0.6, hb);
    // feathers: small scallops in rows following the body's slope (finer on the head; none on the bill)
    const fine = Math.hypot(x - HEAD.x, y - HEAD.y) < 22 ? 1.7 : 0.8;
    const sy = 0.12 * fine;
    const sx = 0.13 * fine;
    const row = Math.floor(y * sy - x * 0.04 * fine);
    const cu = x * sx + (row & 1) * 0.5;
    const cc = cu - Math.floor(cu) - 0.5;
    const fv = y * sy - x * 0.04 * fine - 0.55 * Math.sqrt(Math.max(0, 1 - 4 * cc * cc));
    const ff = fv - Math.floor(fv);
    const tip = 1 - (1 - smooth(0, 0.25, ff) * (1 - smooth(0.85, 1, ff))) * (1 - b);
    const rip = fbm(x * 0.05 + y * 0.02, y * 0.045, 3);
    const m = mantle(x, y) * (1 - b);
    const fk = 0.6 + 0.4 * m;
    let n = norm3([-gx * 0.95 + (rip - 0.5) * 0.12, -gy * 0.95 - (1 - tip) * 0.1 * fk, 1]);
    if (b > 0) {
      // the bill rounded across its depth (a horn's smooth curve, lit from above, its underside turned down)
      const s = Math.max(0, billS(x));
      const t = billTop(s);
      const v = Math.max(-1, Math.min(1, (y - (t + billBot(s)) / 2) / Math.max(0.8, (billBot(s) - t) / 2)));
      const nb = norm3([-0.12, v * 0.45 - 0.2, Math.sqrt(Math.max(0.05, 1 - v * v))]);
      n = norm3([n[0] + (nb[0] - n[0]) * b, n[1] + (nb[1] - n[1]) * b, n[2] + (nb[2] - n[2]) * b]);
    }
    // the tail's tip deeper (a bronze band)
    const tailTip = smooth(378, 398, x);
    // the belly's underside turned from the sky: deeper
    const belly = smooth(178, 198, y + (x - 300) * 0.25);
    const tint = (1.05 * (1 - m) - 0.25 * m - 1.2 * tailTip - 1.3 * belly) * (1 - b) + 0.95 * b;
    const core = Math.exp(-Math.hypot(x - 296, (y - 168) * 1.2) / 36);
    const seam = smooth(0.62, 0.68, rip) * (1 - smooth(0.68, 0.74, rip));
    const heat = Math.min(1, core * 0.32 + seam * 0.22 + 0.1) * (1 - b) + 0.32 * b;
    gold(n, heat, ((1 - tip) * 0.2 * fk + belly * 0.25) * (1 - b), tint, o);
    if (b > 0) {
      const s = billS(x);
      // the bill's own yellow-gold (a gull's), pale along the culmen, deeper towards the underside, over the gold's
      // mirror: the colour runs on from the face's gold over the root (b), never a line
      const q = Math.max(0, s);
      const t = billTop(q);
      const v = sat((y - t) / Math.max(1, billBot(q) - t));
      const by = v < 0.45 ? lerp3(hex('#fff0b0'), hex('#ffc840'), v / 0.45) : lerp3(hex('#ffc840'), hex('#c07a18'), (v - 0.45) / 0.55);
      const k = 0.7 * b;
      o[0] += (by[0] - o[0]) * k;
      o[1] += (by[1] - o[1]) * k;
      o[2] += (by[2] - o[2]) * k;
      // the red spot on the lower mandible at the gonys
      const sb = billBot(0.74);
      const spot = smooth(1, 0.6, Math.hypot(((s - 0.74) * (BILL.x0 - BILL.x1)) / 2.6, (y - (sb - 2.7)) / 1.3)) * b * smooth(1, 2.2, hb);
      o[0] += (216 - o[0]) * spot;
      o[1] += (30 - o[1]) * spot;
      o[2] += (20 - o[2]) * spot;
      // the gape: a fine dark line between the mandibles, near side only, in from the mouth's corner and out to where
      // the hook closes over the lower mandible's tip
      const gw = smooth(-0.15, 0.05, s) * smooth(GAPE_END, GAPE_END - 0.06, s);
      const gp = smooth(1, 0.4, Math.abs(y - billGape(Math.max(0, s)))) * gw * b;
      o[0] += (40 - o[0]) * gp;
      o[1] += (16 - o[1]) * gp;
      o[2] += (4 - o[2]) * gp;
    }
    const ink = 1 - smooth(-0.2, 2.2, h);
    o[0] = o[0] * (1 - ink) + 40 * ink;
    o[1] = o[1] * (1 - ink) + 16 * ink;
    o[2] = o[2] * (1 - ink) + 4 * ink;
    o[3] = smooth(-0.8, 0.2, h);
  };
}

/** One feather of a wing: its root, its direction (unit), its length and half-width, its bend, and what it is. */
interface Feather {
  rx: number;
  ry: number;
  dx: number;
  dy: number;
  len: number;
  hw: number;
  bend: number;
  /** 0 a covert, 1 a secondary, 2 a primary; `tipDark` the gull's dark wingtip (0…1), `mirror` its white spot. */
  kind: 0 | 1 | 2;
  tipDark: number;
  mirror: boolean;
}

/** A wing from its shoulder, wrist and tip (its leading edge on top, a curve through the three) and which way its
 *  feathers hang (`down`: +1 down-right of the span for the near wing, −1 the far wing's mirror). The feathers listed
 *  top first: the coverts in two rows along the leading edge, the secondaries hanging off the arm, the primaries fanned
 *  off the hand and swept back towards the tip, spread at their ends as fingers. */
interface Wing {
  s: [number, number];
  w: [number, number];
  t: [number, number];
  side: 1 | -1;
  scale: number;
  feathers: Feather[];
  /** The wing's surface normal (facing us, tipped as it's raised). */
  n: V3;
  /** How much darker it is (the far wing, turned from us). */
  shade: number;
}

function wingEdge(wg: Omit<Wing, 'feathers'>, u: number): { p: [number, number]; d: [number, number] } {
  // a quadratic through s, w, t (w at u = 0.5)
  const cx = 2 * wg.w[0] - (wg.s[0] + wg.t[0]) / 2;
  const cy = 2 * wg.w[1] - (wg.s[1] + wg.t[1]) / 2;
  const a = (1 - u) * (1 - u);
  const b = 2 * u * (1 - u);
  const c = u * u;
  const px = a * wg.s[0] + b * cx + c * wg.t[0];
  const py = a * wg.s[1] + b * cy + c * wg.t[1];
  const tx = 2 * (1 - u) * (cx - wg.s[0]) + 2 * u * (wg.t[0] - cx);
  const ty = 2 * (1 - u) * (cy - wg.s[1]) + 2 * u * (wg.t[1] - cy);
  const l = Math.hypot(tx, ty) || 1;
  return { p: [px, py], d: [tx / l, ty / l] };
}

function makeWing(o: Omit<Wing, 'feathers'>): Wing {
  const f: Feather[] = [];
  const sc = o.scale;
  /** the feathers hang at the span's perpendicular, turned down */
  const hang = (d: [number, number], back: number): [number, number] => {
    // perpendicular to the span, on the trailing side (down), swung `back` towards the tip
    let px = -d[1] * o.side;
    let py = d[0] * o.side;
    if (py < 0) {
      px = -px;
      py = -py;
    }
    const x = px * (1 - back) + d[0] * back;
    const y = py * (1 - back) + d[1] * back;
    const l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  };
  // lesser coverts: small, along the leading edge
  for (let i = 0; i < 13; i++) {
    const u = 0.02 + (i / 12) * 0.62;
    const { p, d } = wingEdge(o, u);
    const [hx, hy] = hang(d, 0.1);
    f.push({ rx: p[0] - hx * 2, ry: p[1] - hy * 2, dx: hx, dy: hy, len: 15 * sc, hw: 6.6 * sc, bend: 0.1, kind: 0, tipDark: 0, mirror: false });
  }
  // greater coverts: a second row
  for (let i = 0; i < 13; i++) {
    const u = 0.03 + (i / 12) * 0.62;
    const { p, d } = wingEdge(o, u);
    const [hx, hy] = hang(d, 0.12);
    f.push({ rx: p[0] + hx * 6 * sc, ry: p[1] + hy * 6 * sc, dx: hx, dy: hy, len: 22 * sc, hw: 7.4 * sc, bend: 0.15, kind: 0, tipDark: 0, mirror: false });
  }
  // secondaries: off the arm
  for (let i = 0; i < 11; i++) {
    const u = 0.02 + (i / 10) * 0.48;
    const { p, d } = wingEdge(o, u);
    const [hx, hy] = hang(d, 0.15 + i * 0.01);
    f.push({ rx: p[0] + hx * 8 * sc, ry: p[1] + hy * 8 * sc, dx: hx, dy: hy, len: (40 - i * 0.6) * sc, hw: 6.4 * sc, bend: 0.2, kind: 1, tipDark: 0, mirror: false });
  }
  // primaries: off the hand, swept back more towards the tip, the outer ones longest; the outer four dark-tipped
  for (let i = 0; i < 9; i++) {
    const u = 0.52 + (i / 8) * 0.47;
    const { p, d } = wingEdge(o, u);
    const [hx, hy] = hang(d, 0.2 + i * 0.075);
    f.push({ rx: p[0] + hx * 6 * sc, ry: p[1] + hy * 6 * sc, dx: hx, dy: hy, len: (48 + i * 5.5) * sc, hw: 6.6 * sc, bend: 0.25 + i * 0.03, kind: 2, tipDark: i >= 5 ? 0.75 + (i - 5) * 0.08 : 0, mirror: i >= 7 });
  }
  // a little unevenness: each feather turned and sized a touch its own way
  f.forEach((fe, i) => {
    const a = (hash(i, o.side + 5) - 0.5) * 0.09;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    [fe.dx, fe.dy] = [fe.dx * c - fe.dy * sn, fe.dx * sn + fe.dy * c];
    fe.len *= 0.92 + hash(i, o.side + 9) * 0.14;
  });
  return { ...o, feathers: f };
}

/** Where a point lies in a feather: t along (0 root … 1 tip) and s across (−1…1 inside), or null. */
function inFeather(fe: Feather, x: number, y: number): { t: number; s: number } | null {
  const px = x - fe.rx;
  const py = y - fe.ry;
  const t = (px * fe.dx + py * fe.dy) / fe.len;
  if (t < -0.02 || t > 1.02) return null;
  let s = -px * fe.dy + py * fe.dx;
  s -= fe.bend * fe.len * t * t * 0.3;
  // its width: full from near the root, rounded to a point at the tip
  const prof = Math.sqrt(sat(t / 0.08)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, t), 2.6)));
  const w = fe.hw * prof;
  if (w <= 0.05) return null;
  const sn = s / w;
  if (Math.abs(sn) > 1) return null;
  return { t, s: sn };
}

/** A wing pixel by pixel: the topmost feather under it, shaded across its vane (a bulge each side of the shaft), its
 *  barbs, its root tucked under the row over it, the shadow of the feather over it; molten gold, the trailing tips lit
 *  through by the sun behind (white-gold), the gull's dark tips a deeper bronze with their white mirrors. */
function wingPx(wg: Wing): (x: number, y: number, o: Float32Array) => void {
  return (x, y, o) => {
    let cast = 0;
    let hit: { t: number; s: number } | null = null;
    let fe: Feather | null = null;
    for (const f of wg.feathers) {
      const r = inFeather(f, x, y);
      if (r) {
        hit = r;
        fe = f;
        break;
      }
      // the shadow just outside a feather over this one (thrown down along its hang)
      const px = x - f.rx - f.dx * 2.2;
      const py = y - f.ry - f.dy * 2.2;
      const t = (px * f.dx + py * f.dy) / f.len;
      if (t > 0 && t < 1) {
        const s = Math.abs(-px * f.dy + py * f.dx - f.bend * f.len * t * t * 0.3);
        const w = f.hw * Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.6)));
        if (s < w + 0.5) cast = Math.max(cast, 0.14);
      }
    }
    if (!hit || !fe) return;
    const { t, s } = hit;
    // the vane bulges either side of the shaft; the shaft a thin ridge
    const ax = -fe.dy;
    const ay = fe.dx;
    const bulge = s * 0.22;
    const shaft = 1 - smooth(0.04, 0.14, Math.abs(s));
    const barbs = Math.sin((t * fe.len * 1.4 + Math.abs(s) * fe.hw * 1.2) * 2.4) * 0.06 * (1 - shaft);
    // the wing's camber: tipped up towards its leading edge, falling away towards the trailing edge
    const chord = fe.kind === 0 ? t * 0.35 : 0.35 + t * 0.65;
    const camber = (chord - 0.4) * 0.7;
    const n = norm3([wg.n[0] + ax * bulge + fe.dx * (barbs + camber), wg.n[1] + ay * bulge + fe.dy * (barbs + camber), wg.n[2]]);
    // the root under the row above is dark; the tip lit through by the sun behind
    const root = smooth(0.2, 0, t) * 0.2;
    let tint = fe.kind === 0 ? -0.2 : 0.1;
    if (fe.tipDark > 0) tint -= 3 * smooth(0.45, 0.72, t) * fe.tipDark;
    const heat = 0.1 + (fe.kind === 0 ? 0.25 : 0.1) * (1 - t) + smooth(0.6, 0.75, fbm(x * 0.07, y * 0.07, 2)) * 0.25;
    gold(n, heat, Math.min(0.8, root + cast + wg.shade + shaft * -0.1), tint, o);
    // the trailing tips glow, lit through from behind
    const thru = smooth(0.6, 1, t) * (fe.kind === 0 ? 0.25 : 1) * (1 - fe.tipDark * 0.6) * (1 - wg.shade);
    o[0] = tone(o[0] + 120 * thru);
    o[1] = tone(o[1] + 104 * thru);
    o[2] = tone(o[2] + 70 * thru);
    // the white mirror near the dark tip
    if (fe.mirror) {
      // (soft: at full white it read as a detached tick at the small sizes)
      const m = (1 - smooth(0.25, 0.4, Math.hypot((t - 0.86) * 3.2, s * 0.9))) * 0.7;
      o[0] = o[0] * (1 - m) + 255 * m;
      o[1] = o[1] * (1 - m) + 246 * m;
      o[2] = o[2] * (1 - m) + 220 * m;
    }
    // the feather's edge inked
    const edge = smooth(0.78, 1, Math.abs(s)) + smooth(0.92, 1.02, t) * 0.6;
    const ink = Math.min(1, edge) * (fe.kind === 0 ? 0.35 : 0.55);
    o[0] = o[0] * (1 - ink) + 60 * ink;
    o[1] = o[1] * (1 - ink) + 28 * ink;
    o[2] = o[2] * (1 - ink) + 6 * ink;
    o[3] = 1 - smooth(0.96, 1.02, Math.abs(s));
  };
}

/** The near wing (the gull's left, to us): raised high up and out to the right. */
const NEAR = makeWing({ s: [322, 146], w: [374, 82], t: [446, 48], side: 1, scale: 0.92, n: norm3([0.05, 0.25, 1]), shade: 0 });
/** The far wing: raised up and out to the left, behind the head, a little smaller and turned away. */
const FAR = makeWing({ s: [296, 134], w: [258, 72], t: [208, 46], side: -1, scale: 0.8, n: norm3([-0.2, 0.2, 1]), shade: 0.22 });

/** The wing's shoulder covered: a smooth rounded leading edge (the marginal coverts) from the shoulder out past the
 *  wrist, over the coverts' roots. */
function leadingEdge(wg: Wing): (x: number, y: number, o: Float32Array) => void {
  return (x, y, o) => {
    let best = 1e9;
    let bu = 0;
    for (let i = 0; i <= 60; i++) {
      const u = (i / 60) * 0.78;
      const { p } = wingEdge(wg, u);
      const d = Math.hypot(x - p[0], y - p[1]);
      if (d < best) {
        best = d;
        bu = u;
      }
    }
    // thick at the root (the shoulder's feathers, growing out of the back), thinning to the wrist and on
    const r = (7.5 - bu * 6 + 9 * smooth(0.16, 0, bu)) * wg.scale;
    if (best > r) return;
    const { p, d } = wingEdge(wg, bu);
    // across the edge: a rounded tube
    const ax = -(y - p[1]) * d[0] + (x - p[0]) * d[1];
    const q = best / r;
    const nz = Math.sqrt(Math.max(0, 1 - q * q));
    const sgn = Math.sign(ax) || 1;
    const nx = d[1] * q * sgn;
    const ny = -d[0] * q * sgn;
    gold(norm3([nx + wg.n[0], ny + wg.n[1], nz + 0.3]), 0.3, wg.shade, 0, o);
    // the ink fades out at the root, so the shoulder grows out of the back rather than sitting on it
    const ink = smooth(0.8, 1, q) * 0.7 * smooth(0.04, 0.2, bu);
    o[0] = o[0] * (1 - ink) + 60 * ink;
    o[1] = o[1] * (1 - ink) + 28 * ink;
    o[2] = o[2] * (1 - ink) + 6 * ink;
    o[3] = 1 - smooth(0.92, 1, q);
  };
}

function wing(ctx: Ctx, wg: Wing, box: { x: number; y: number; w: number; h: number }): void {
  pixels(ctx, box, wingPx(wg), 2);
  pixels(ctx, box, leadingEdge(wg), 2);
  // the sun's rim along the trailing edge: a fine white-gold glow along the feather tips
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of wg.feathers) {
    if (f.kind === 0) continue;
    const tx = f.rx + f.dx * f.len * 0.96;
    const ty = f.ry + f.dy * f.len * 0.96;
    glowAt(ctx, tx, ty, 9 * wg.scale, '#ffe8a0', 0.4 * (1 - wg.shade) * (1 - f.tipDark * 0.5));
  }
  ctx.restore();
}

/** The eye (the bill is the body's, grown out of the face: bodyPx): a pale gold iris round a black pupil, a red ring, a
 *  glint, the brow's shadow over it. */
function eye(ctx: Ctx): void {
  // the eye
  const ex = HEAD.x - HEAD.r * 0.5;
  const ey = HEAD.y - HEAD.r * 0.2;
  ctx.fillStyle = '#e0301a';
  ctx.beginPath();
  ctx.arc(ex, ey, 4.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff2b0';
  ctx.beginPath();
  ctx.arc(ex, ey, 3.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#0a0604';
  ctx.beginPath();
  ctx.arc(ex - 0.4, ey, 1.8, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ex - 1.2, ey - 1.1, 0.8, 0, TAU);
  ctx.fill();
  // the brow's shadow over it (the gull's frown)
  ctx.strokeStyle = rgba('#6a3a08', 0.7);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(ex - 6, ey - 4.2);
  ctx.quadraticCurveTo(ex, ey - 6.4, ex + 6, ey - 4.6);
  ctx.stroke();
}

/** How flat the tray's top is seen (its depth on the screen against its real depth: the table seen a little from
 *  above). A foot laid on the top is squashed by this across the board. */
const TRAY_DEPTH = 0.5;

/** A leg standing on the tray: the shank (tarsus) down from the belly to the foot, and the webbed foot laid flat on
 *  the boards in the tray's own plane and tilt: three toes spread forward (the gull faces left: −u along the tray),
 *  the near and far toes fanned across the board (foreshortened), the webs between them scalloped, claws at their
 *  tips, the toes' knuckles a little raised, the foot's near edge showing its thickness. `foot` is where the shank
 *  meets the board, in the tray's frame (u along it, v its depth: −TOP_D at the back, 0 the front). */
function legAndFoot(ctx: Ctx, hip: [number, number], foot: [number, number]): void {
  const [fu, fv] = foot;
  const at = fromTray(fu, fv);
  /** a point on the board `along` forward of the foot and `across` towards us (real units, foreshortened) */
  const onBoard = (along: number, across: number): [number, number] => fromTray(fu - along, fv + across * TRAY_DEPTH);
  const toes = [-0.62, 0, 0.62].map((phi, i) => {
    const len = i === 1 ? 20 : 17;
    return onBoard(Math.cos(phi) * len, Math.sin(phi) * len);
  });
  const heel = onBoard(-2.6, 0);
  const web = new Path2D();
  const start = onBoard(0, -3);
  web.moveTo(heel[0], heel[1]);
  web.lineTo(start[0], start[1]);
  web.lineTo(toes[0][0], toes[0][1]);
  // the webs' trailing edges, scalloped back between the toes
  for (let i = 0; i < 2; i++) {
    const m = onBoard(Math.cos((i - 0.5) * 0.62) * 12.5, Math.sin((i - 0.5) * 0.62) * 12.5);
    web.quadraticCurveTo(m[0], m[1], toes[i + 1][0], toes[i + 1][1]);
  }
  const end = onBoard(0, 3);
  web.lineTo(end[0], end[1]);
  web.closePath();
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // the foot's thickness along its near edge (seen from a little above: a sliver under it, in the shade)
  ctx.save();
  ctx.translate(0, 1.4);
  ctx.fillStyle = '#8a3c0c';
  ctx.fill(web);
  ctx.restore();
  // the web: orange-gold, lit by the gull from above and behind it, deeper towards the toes' tips
  const g = ctx.createLinearGradient(at[0], at[1], toes[1][0], toes[1][1]);
  g.addColorStop(0, '#ffc050');
  g.addColorStop(1, '#ec8a28');
  ctx.fillStyle = g;
  ctx.fill(web);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9;
  ctx.stroke(web);
  // the toes: raised ridges along the web from the foot to the claws, lit along their tops
  for (const [tx, ty] of toes) {
    ctx.strokeStyle = '#b85a14';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(at[0], at[1]);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffe0a0', 0.75);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(at[0], at[1] - 0.6);
    ctx.lineTo(tx, ty - 0.6);
    ctx.stroke();
    // a claw, gripping the board
    ctx.fillStyle = '#2a1404';
    ctx.beginPath();
    ctx.ellipse(tx - 1, ty + 0.2, 1.6, 0.8, TILT, 0, TAU);
    ctx.fill();
  }
  // the shank: down from the belly to the foot, a little forward of plumb (the weight on it), swelling at the joint
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(hip[0], hip[1]);
  ctx.lineTo(at[0], at[1] - 1);
  ctx.stroke();
  ctx.strokeStyle = '#e8962a';
  ctx.lineWidth = 4.2;
  ctx.stroke();
  ctx.fillStyle = '#e8962a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(at[0], at[1] - 0.6, 3.3, 2.2, TILT, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff0b0', 0.8);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(hip[0] - 1, hip[1]);
  ctx.lineTo(at[0] - 1, at[1] - 2);
  ctx.stroke();
  ctx.restore();
}

/** The tail: seven feathers fanned from the rump, down and back, the same length so its end is near square. */
const TAIL: Wing = {
  s: [366, 172],
  w: [366, 172],
  t: [366, 172],
  side: 1,
  scale: 1,
  n: norm3([0.1, 0.35, 1]),
  shade: 0.05,
  feathers: Array.from({ length: 7 }, (_, i): Feather => {
    const a = 0.12 + (i - 3) * 0.09;
    const off = (i - 3) * 2.2;
    return { rx: 362 - Math.sin(a) * off, ry: 172 + Math.cos(a) * off, dx: Math.cos(a), dy: Math.sin(a), len: 38 - Math.abs(i - 3) * 0.8, hw: 6.4, bend: 0.05, kind: 1, tipDark: 0, mirror: false };
  }).reverse(),
};

/** Where the gull's feet stand on the tray (its frame: u along, v the depth), the far foot and the near. */
const FEET: [number, number][] = [[-5, -15], [15, -6]];

function gullBody(ctx: Ctx): void {
  // the feet's contact on the tray (under them), and the gull's warm light bouncing off it
  for (const [u, v] of FEET) {
    const [x, y] = fromTray(u - 8, v + 5);
    L.contact(ctx, x, y, 14, 3.4, 0.9);
    // (and a firm core right under the web, in the board's tilt: the weight on it)
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(TILT);
    ctx.scale(1.25, 0.42);
    const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, 13);
    sg.addColorStop(0, rgba('#2a1404', 0.7));
    sg.addColorStop(0.6, rgba('#2a1404', 0.4));
    sg.addColorStop(1, rgba('#2a1404', 0));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // the legs (under the belly), standing on the boards: the far one first
  legAndFoot(ctx, [298, 194], FEET[0]);
  legAndFoot(ctx, [314, 196], FEET[1]);
  // the tail: a short fan of feathers, squared at its end, under the body's rump
  pixels(ctx, { x: 352, y: 150, w: 64, h: 52 }, wingPx(TAIL), 2);
  pixels(ctx, { x: BILL.x1 - 2, y: GULL_BOX.y, w: GULL_BOX.x + GULL_BOX.w - BILL.x1 + 2, h: GULL_BOX.h }, bodyPx(bodyGrid(GULL_BOX)), 2);
  eye(ctx);
}

// ——— the sparrows ———

/** A house sparrow in flight, bursting off: a plump brown body streaked dark, a grey crown, a chestnut nape, a pale
 *  cheek, a black bib, a short stout bill; its wings up or down (`flap` −1 down … 1 up), a pale wing-bar; the side
 *  facing the gull warmed gold. Drawn at (x, y), `s` its size (1: about 26 units nose to tail), heading `ang`. */
function sparrow(ctx: Ctx, x: number, y: number, s: number, ang: number, flap: number): void {
  const [lx, ly] = L.towards(x, y);
  // (a bird heading left is drawn mirrored, never turned past the vertical: turned, it would fly on its back. Its
  // frame's x still runs along its heading, and its back stays up.)
  const m = Math.cos(ang) < 0 ? -1 : 1;
  const turn = m < 0 ? Math.PI - ang : ang;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(m, 1);
  ctx.rotate(turn);
  ctx.scale(s, s);
  // the turned light: L's direction in the bird's frame
  const c = Math.cos(-turn);
  const sn = Math.sin(-turn);
  const llx = m * lx * c - ly * sn;
  const lly = m * lx * sn + ly * c;
  const wingF = (up: boolean, far: boolean) => {
    const k = far ? 0.75 : 1;
    const dir = up ? -1 : 1;
    const lift = (0.6 + 0.4 * flap * (up ? 1 : -1)) * k;
    const p = new Path2D();
    p.moveTo(-2, -2);
    p.quadraticCurveTo(-4, dir * 10 * lift, -10, dir * 17 * lift);
    // the primaries' ends
    p.lineTo(-6, dir * 18 * lift);
    p.lineTo(-3, dir * 15 * lift);
    p.lineTo(0, dir * 16 * lift);
    p.lineTo(2, dir * 12 * lift);
    p.quadraticCurveTo(5, dir * 5 * lift, 4, -1);
    p.closePath();
    return p;
  };
  const up = flap > 0;
  // far wing behind
  const fw = wingF(up, true);
  ctx.save();
  ctx.translate(2, -1);
  ctx.fillStyle = '#4a2e18';
  ctx.fill(fw);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.8 / s;
  ctx.stroke(fw);
  ctx.restore();
  // the tail
  ctx.fillStyle = '#5a3a20';
  ctx.beginPath();
  ctx.moveTo(-8, -1);
  ctx.lineTo(-18, -3);
  ctx.lineTo(-18.5, 1.5);
  ctx.lineTo(-8, 2.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.8 / s;
  ctx.stroke();
  // the body: buff below, brown streaked above, lit towards the gull
  const g = ctx.createLinearGradient(-llx * 8, -lly * 8, llx * 8, lly * 8);
  g.addColorStop(0, '#5a3c22');
  g.addColorStop(0.55, '#a87a4a');
  g.addColorStop(1, '#f0c470');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 9.5, 6, 0, 0, TAU);
  ctx.fill();
  // the pale belly
  ctx.fillStyle = rgba('#f4e6c8', 0.85);
  ctx.beginPath();
  ctx.ellipse(1, 3, 7.5, 3.2, 0, 0, TAU);
  ctx.fill();
  // streaks on the back
  ctx.strokeStyle = rgba('#2a1608', 0.7);
  ctx.lineWidth = 0.9 / s;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-6 + i * 3, -4.5);
    ctx.lineTo(-3 + i * 3, -2.5);
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9 / s;
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 9.5, 6, 0, 0, TAU);
  ctx.stroke();
  // the head: grey crown, chestnut nape, pale cheek, black bib
  ctx.fillStyle = '#7a5032';
  ctx.beginPath();
  ctx.arc(8.5, -2.5, 5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8a8a86';
  ctx.beginPath();
  ctx.arc(9, -4, 3.6, Math.PI, TAU);
  ctx.fill();
  ctx.fillStyle = '#e0d8c8';
  ctx.beginPath();
  ctx.ellipse(9.6, -1.4, 2.6, 1.6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#141010';
  ctx.beginPath();
  ctx.ellipse(10.5, 1.6, 2.2, 2, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9 / s;
  ctx.beginPath();
  ctx.arc(8.5, -2.5, 5, 0, TAU);
  ctx.stroke();
  // the bill and eye
  ctx.fillStyle = '#2a2420';
  ctx.beginPath();
  ctx.moveTo(13, -3.4);
  ctx.lineTo(16.5, -2.2);
  ctx.lineTo(13, -1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0a0606';
  ctx.beginPath();
  ctx.arc(10.6, -3.4, 1.1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(10.9, -3.7, 0.4, 0, TAU);
  ctx.fill();
  // the near wing, over the body: brown, dark-centred feathers, a pale bar, its lit edge
  const nw = wingF(up, false);
  const wg = ctx.createLinearGradient(0, 0, -6, up ? -16 : 16);
  wg.addColorStop(0, '#8a5a30');
  wg.addColorStop(0.6, '#6a4224');
  wg.addColorStop(1, '#3a2412');
  ctx.fillStyle = wg;
  ctx.fill(nw);
  ctx.strokeStyle = rgba('#e8d8b8', 0.8);
  ctx.lineWidth = 1 / s;
  ctx.beginPath();
  ctx.moveTo(-3, up ? -6 : 6);
  ctx.lineTo(2.5, up ? -5 : 5);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9 / s;
  ctx.stroke(nw);
  ctx.restore();
  // its near side warmed by the gull: a gold rim
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x + lx * 7 * s, y + ly * 5 * s, 10 * s, '#ffc050', 0.6 * gullLight(x, y) + 0.25);
  ctx.restore();
}

/** The sparrows bursting off the table: where each is, its size, heading, wings, and which way it flies on. */
const SPARROWS: { x: number; y: number; s: number; ang: number; flap: number; go: [number, number] }[] = [
  { x: 182, y: 168, s: 1.3, ang: -2.6, flap: 1, go: [-1, -0.5] },
  { x: 430, y: 228, s: 1.2, ang: -0.35, flap: -0.6, go: [1, -0.2] },
  { x: 420, y: 176, s: 1.1, ang: -0.7, flap: 0.8, go: [0.9, -0.6] },
  { x: 368, y: 276, s: 1.15, ang: 0.4, flap: -0.8, go: [1, 0.3] },
];
const SP_BOX = (i: number) => {
  const p = SPARROWS[i];
  const r = 20 * p.s;
  return { x: p.x - r, y: p.y - r, w: r * 2, h: r * 2 };
};

// ——— the picture ———

const GULL_BOX = { x: 228, y: 86, w: 156, h: 118 };
// (each wing's box holds the whole wing, feather tip to feather tip and the sun's rim on them: the outer primaries
// reach far past the leading edge's tip (the near wing's outer ones are 85 units long), so a box drawn round the
// leading edge cut them square. The sprite turns as a whole in the beat, so the box needs only the wing at rest.)
const NEAR_BOX = { x: 306, y: 42, w: 238, h: 122 };
const FAR_BOX = { x: 130, y: 41, w: 180, h: 107 };
const TRAY_BOX = { x: 196, y: 196, w: 196, h: 70 };
const TRAY_SPRITE = { x: 194, y: 194, w: 200, h: 74 };
const CRUST_BOX = { x: 170, y: 208, w: 78, h: 62 };

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, gardenPx);
  grass(ctx);
  // blossom boughs at the top corners
  bough(ctx, [[-10, 86], [30, 62], [70, 50], [110, 30], [150, 22], [186, 6]], 3);
  bough(ctx, [[574, 70], [540, 54], [506, 34], [480, 14], [462, -4]], 9);
  L.surround(ctx, 0.7);
  // the sun's own glow over the hedge, and the gull's
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, SUN.x, SUN.y, 90, '#ffe8b0', 0.4);
  glowAt(ctx, SUN.x, SUN.y, 30, '#fff4d8', 0.4);
  ctx.restore();
  L.bloom(ctx, 0.5, 90);
  // the gull's own glow over the garden behind it as it lands
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, 290, 166, 60, '#fff0c0', 0.35);
  ctx.restore();
  // the post and its foot in the grass, its contact
  L.contact(ctx, POST.x - 4, 298, 18, 5, 0.6);
  pixels(ctx, { x: POST.x - 14, y: POST.y - 4, w: 28, h: H - POST.y + 4 }, postPx);
  brackets(ctx);
}

export const BIRDFEEDER_CARD: CardSceneSpec = {
  id: 'birdfeeder',
  frame: 'window',
  motion: 'idle',
  focus: { x: 304, y: 150, r: 112 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'far', motion: 'sprite', box: FAR_BOX, draw: (ctx) => wing(ctx, FAR, FAR_BOX) },
    { id: 'tray', motion: 'sprite', box: TRAY_SPRITE, draw: (ctx) => tray(ctx) },
    { id: 'gull', box: { x: 200, y: 86, w: 216, h: 153 }, draw: (ctx) => {
      gullBody(ctx);
    } },
    { id: 'near', motion: 'sprite', box: NEAR_BOX, draw: (ctx) => wing(ctx, NEAR, NEAR_BOX) },
    { id: 'crust', motion: 'sprite', box: CRUST_BOX, draw: (ctx) => crust(ctx) },
    ...SPARROWS.map((p, i) => ({ id: `sp${i}`, motion: 'sprite' as const, box: SP_BOX(i), draw: (ctx: Ctx) => sparrow(ctx, p.x, p.y, p.s, p.ang, p.flap) })),
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.14, cool: 0.22, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.6, 0.35),
};

// ——— live: blossom falling, the sparrows on the wing (the ambient) ———

/** The boughs' lower edge at x (where a petal lets go): along the left bough, or the right. */
function boughY(x: number): number {
  const pts: [number, number][] = x < W / 2 ? [[-10, 86], [30, 62], [70, 50], [110, 30], [150, 22]] : [[462, -4], [480, 14], [506, 34], [540, 54], [574, 70]];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    if ((x - x0) * (x - x1) <= 0) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0) + 14;
  }
  return pts[pts.length - 1][1] + 14;
}

/** One petal: a little cupped oval, blush pink at its base, white at its lip; `flip` its face turning (−1…1). */
function petal(ctx: Ctx, x: number, y: number, r: number, rot: number, flip: number, warm: number, a: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, flip);
  ctx.globalAlpha = a;
  const g = ctx.createLinearGradient(-r, 0, r, 0);
  g.addColorStop(0, '#e48aa6');
  g.addColorStop(0.5, '#f8dce4');
  g.addColorStop(1, warm > 0.3 ? '#fff0d4' : '#f6eef2');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.62, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#8a4a5a', 0.4);
  ctx.lineWidth = 0.5;
  ctx.stroke();
  ctx.restore();
  if (warm > 0.05) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y, r * 2.2, '#ffb040', 0.3 * warm * a);
    ctx.restore();
  }
}

/** The ambient, a function of the loop's phase p (whole cycles a loop): blossom petals letting go of the two boughs and
 *  fluttering down to the lawn either side of the table (never across the gull or the sparrows, and hidden behind a
 *  wing whose beat sweeps across one), tumbling
 *  and swaying, warmed by the gull's light as they pass near it; and the four sparrows beating their wings as they hover
 *  round the table (a quick flutter and a bob, each its own), the beat's burst riding on top. */
function blossomAmbient(k: CardLive): RareAmbient {
  const n = k.calm ? 6 : 18;
  const petals = Array.from({ length: n }, (_, i) => {
    const left = i % 3 !== 2;
    // (clear of the wings at rest; the near wing's downstroke sweeps its tip across the right-hand ones: hidden())
    const x0 = left ? 6 + hash(i, 71) * 104 : 518 + hash(i, 71) * 40;
    return {
      x0,
      y0: boughY(x0),
      f0: hash(i, 72),
      c: hash(i, 73) < 0.3 ? 2 : 1,
      drift: (left ? -1 : 1) * (4 + hash(i, 74) * 10),
      sway: 2 + Math.floor(hash(i, 75) * 3),
      amp: 3 + hash(i, 76) * 4,
      spin: 3 + Math.floor(hash(i, 77) * 4),
      ph: hash(i, 78) * TAU,
      r: 2.2 + hash(i, 79) * 1.2,
    };
  });
  const sps = SPARROWS.map((_, i) => k.sprite(`sp${i}`));
  const nearS = k.sprite('near');
  const farS = k.sprite('far');
  /** How much of a petal (at x, y, radius r) a wing hides as it beats (0…1): the petals fall behind the gull, and the
   *  near wing's downstroke sweeps its tip past the right-hand ones near the card's edge. The point turned back into the
   *  wing at rest (its sprite turns round its shoulder), nine samples over the petal and a little round it (so it's gone
   *  before it reaches the feathers' rim glow, and fades out over a few steps rather than popping). */
  const hidden = (x: number, y: number, r: number): number => {
    let n = 0;
    for (const [wg, s] of [[NEAR, nearS], [FAR, farS]] as const) {
      if (!s.rotation) continue;
      const c = Math.cos(-s.rotation);
      const sn = Math.sin(-s.rotation);
      const e = r + 2.5;
      for (const [ox, oy] of [[0, 0], [e, 0], [-e, 0], [0, e], [0, -e], [e * 0.7, e * 0.7], [-e * 0.7, e * 0.7], [e * 0.7, -e * 0.7], [-e * 0.7, -e * 0.7]]) {
        const dx = x + ox - wg.s[0];
        const dy = y + oy - wg.s[1];
        const X = wg.s[0] + dx * c - dy * sn;
        const Y = wg.s[1] + dx * sn + dy * c;
        if (wg.feathers.some((f) => inFeather(f, X, Y))) n++;
      }
    }
    return Math.min(1, n / 9);
  };
  /** Each sparrow's wingbeats (whole cycles a loop: about four a second) and its bob. */
  const wing = SPARROWS.map((_, i) => ({ beats: 19 + i * 2, bob: 2 + (i % 2), ph: i * 1.7 }));
  return {
    update(p) {
      for (let i = 0; i < sps.length; i++) {
        const w = wing[i];
        // (the body lifts a little on each downstroke)
        const wb = Math.sin(TAU * w.beats * p + w.ph);
        sps[i].y += 1.6 * Math.sin(TAU * w.bob * p + w.ph) - 0.5 * wb;
        sps[i].scaleY *= 1 + 0.045 * wb;
      }
    },
    draw(ctx, p) {
      for (const q of petals) {
        const f = (q.f0 + q.c * p) % 1;
        const y = q.y0 + f * (H + 12 - q.y0);
        const x = q.x0 + q.drift * f + Math.sin(TAU * q.sway * p + q.ph) * q.amp;
        const c = Math.cos(TAU * q.spin * p + q.ph);
        const flip = Math.sign(c || 1) * Math.max(0.25, Math.abs(c));
        // (in at nothing as it lets go of the bough)
        const a = Math.min(1, f * 10) * (1 - hidden(x, y, q.r));
        if (a <= 0) continue;
        petal(ctx, x, y, q.r, q.ph + Math.sin(TAU * q.sway * p) * 0.8, flip, gullLight(x, y) * 1.4, a);
      }
    },
  };
}

/** The beat (0…1): the wings beat down hard and back up (the landing), the table tips further and wobbles back, the
 *  crust slides off and drops, the sparrows scatter, fading as they go; crust and sparrows fade back in at rest. */
registerCardScene(
  BIRDFEEDER_CARD,
  rareLive({
    loop: 5,
    at: 1,
    dur: 2.2,
    sprites: { near: 1, far: 1, tray: 1, crust: 1, sp0: 1, sp1: 1, sp2: 1, sp3: 1 },
    setup(k) {
      const near = k.sprite('near');
      const far = k.sprite('far');
      const trayS = k.sprite('tray');
      const crustS = k.sprite('crust');
      const sps = SPARROWS.map((_, i) => k.sprite(`sp${i}`));
      near.pivot = NEAR.s;
      far.pivot = FAR.s;
      trayS.pivot = [POST.x, POST.y];
      crustS.pivot = [CRUST.x, CRUST.y];
      /** the wingbeat: a hard downstroke, up past rest, a smaller second, settling */
      const beat = (u: number): number => smooth(0, 0.06, u) * Math.sin(u * 2 * TAU) * (1 - u) ** 1.3;
      return {
        beat(u) {
          const w = beat(u);
          near.rotation = 0.32 * w;
          far.rotation = -0.27 * w;
          trayS.rotation = -0.09 * bump(u, 0.22) + 0.03 * spring(sat((u - 0.22) / 0.78), 3);
          // the pizza crust slides off and tumbles down, then fades back in at rest
          const q = sat(u / 0.6);
          crustS.x = -26 * q * q;
          crustS.y = 70 * q * q;
          crustS.rotation = -2.6 * q * q;
          crustS.alpha = u < 0.62 ? 1 - smooth(0.38, 0.62, u) : smooth(0.72, 1, u);
          if (u >= 0.62) {
            // (the next one settles into place as it fades in, sliding down the tipped tray a little)
            const settle = 1 - smooth(0.72, 1, u);
            crustS.x = 7 * settle;
            crustS.y = -1.6 * settle;
            crustS.rotation = 0;
          }
          for (let i = 0; i < SPARROWS.length; i++) {
            const p = SPARROWS[i];
            const s = sps[i];
            const fly = smooth(0, 0.7, u);
            if (u < 0.7) {
              s.x = p.go[0] * 60 * fly;
              s.y = p.go[1] * 60 * fly;
              s.scaleY = 1 + 0.25 * Math.sin(u * 40 + i) * smooth(0, 0.08, u);
              s.alpha = 1 - smooth(0.4, 0.7, u);
            } else {
              s.x = s.y = 0;
              s.scaleY = 1;
              s.alpha = smooth(0.8, 1, u);
            }
          }
        },
        draw(ctx, u) {
          // the landing's flare off the gull at the downstroke
          const f = smooth(0, 0.04, u) * sat(1 - u / 0.35);
          if (f > 0) glowFast(ctx, 300, 160, 120, '#ffd060', 0.35 * f);
        },
      };
    },
    ambient: blossomAmbient,
  }),
);
