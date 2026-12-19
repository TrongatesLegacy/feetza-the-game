// Bully Smack's card (Common: a still; Common batch 12, the gate's BS1, the jogger). The card hits healthy feet harder,
// so the picture is the healthiest foot in the game getting smacked: on a running track's bend at dawn Pedicure Patty,
// a fitness tracker on her ankle and a terry sweatband up her shin, a gleam of health on her shin, has just taken a
// pizza peel's blade on her little toe from the side: a star burst at the hit, and over her her full green health bar,
// cracked through, its halves knocked apart.
//
// Lit with the kit's lighting pass (keyLight): the one light is the low sun behind us on the right, gold. It comes
// through a gap in the stands behind us, so it falls as a pool on the track round her and lights her from the front
// (a hard terminator down her far side, the dawn sky's cool rim on it); the rest of the track and the trees beyond are
// still in the dawn's cool shade, only the far crowns' tops catching the first gold. The peel is lit from the same side.
//
// Far to near: the dawn sky (blue high, the pink band low, the setting moon); the stand of trees (two rows of inked
// crowns, mist at their feet); the track's bend and the infield's grass (painted pixel by pixel in a real perspective:
// rubber granules, scuffed lane middles and worn patches, lane lines, the kerb, the dew, the sun's pool and her
// shadow); the foot (the game's roster foot, litFoot, her leg running out of the top of the frame) with her tracker
// and sweatband; the peel (traced pixel by pixel: a wooden blade and handle, its grain, its bevelled edges, the
// board's thickness); the star burst; the health bar. All still.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legTop, litFoot, shapedLeg, terminatorOn } from '../../art/scene/litFoot';
import { type Sample, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const INK = '#100a14';
/** Colours parsed once (the pixel loops ask for the same few thousands of times). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));

// ——— the ground's perspective (world: x right, z away from us, the ground at height 0, the eye EH over it) ———

/** The horizon's y (hidden behind the trees' base), the vanishing point's x and the focal length (card units). */
const HY = 140;
const VX = 280;
const FL = 520;
const EH = 1;

/** The foot: its sole's contact on the card and its width. */
const FOOT = { id: 'patty', x: 306, y: 248, w: 132 };
/** The foot's place on the ground. */
const FZ = (FL * EH) / (FOOT.y - HY);
const FX = ((FOOT.x - VX) * FZ) / FL;

/** The bend's centre and the lane lines' radii (the infield's kerb the first). */
const BEND = { x: 5.4, z: 7 };
const KERB = 4;
const LANE = 1.22;

/** The sun behind us on the right: its shadows run away from us and to the left. */
const SHADOW_DIR = (() => {
  const l = Math.hypot(-0.42, 1);
  return [-0.42 / l, 1 / l];
})();

const L = keyLight({ x: 470, y: 340, col: '#ffc060', reach: 380, dark: '#0a0812', fill: '#28306a', hot: '#fff2cc', rimCol: '#ffd890' });

// ——— the sky and the trees ———

/** The stand of trees: crowns in two rows (the far row higher and paler in the mist, the near row lower and darker),
 *  each a round leaf mass with a ragged edge; listed far to near, so the last that holds a point is the one in front. */
interface Crown {
  x: number;
  y: number;
  r: number;
  far: boolean;
}
const CROWNS: Crown[] = (() => {
  const out: Crown[] = [];
  for (let i = 0; i < 13; i++) out.push({ x: -30 + i * 48 + hash(i, 1) * 22, y: 62 + hash(i, 2) * 30, r: 30 + hash(i, 3) * 22, far: true });
  for (let i = 0; i < 10; i++) out.push({ x: -20 + i * 64 + hash(i, 4) * 26, y: 112 + hash(i, 5) * 10, r: 34 + hash(i, 6) * 16, far: false });
  return out;
})();
/** The crowns' ragged edge: leaf clumps bumping out of a round. */
const ragged = (c: Crown, a: number): number => c.r * (0.88 + 0.16 * fbm(Math.cos(a) * 2.2 + c.x * 0.05, Math.sin(a) * 2.2 + c.y * 0.05, 3));

/** Above this no crown reaches (its ragged edge stands out to 1.04 of its radius). */
const CROWN_TOP = Math.min(...CROWNS.map((c) => c.y - c.r * 1.05)) - 1;
/** The canopy's dark under the crowns, near the ground. */
const UNDER: Crown = { x: 0, y: 60, r: 80, far: false };

/** The crown in front at (x, y) and how far inside its edge the point is (card units), or null for the sky. */
function crownAt(x: number, y: number): [Crown, number, Crown | null] | null {
  let hit: Crown | null = null;
  let behind: Crown | null = null;
  let inside = 0;
  for (const c of CROWNS) {
    const dx = x - c.x;
    const dy = y - c.y;
    const d = Math.hypot(dx, dy);
    if (d > c.r * 1.05 && !(y > c.y && Math.abs(dx) < c.r * 0.95)) continue;
    // below its middle a crown runs on down into the canopy's dark (no round bottom)
    const e = y > c.y ? Math.min(ragged(c, Math.atan2(dy, dx)) - d, c.r * 0.95 - Math.abs(dx) + (y - c.y) * 0.4) : ragged(c, Math.atan2(dy, dx)) - d;
    const e2 = y > c.y ? Math.max(e, c.r * 0.9 - Math.abs(dx)) : e;
    if (e2 > 0) {
      behind = hit;
      hit = c;
      inside = e2;
    }
  }
  return hit ? [hit, inside, behind] : null;
}

function skyPx(x: number, y: number): RGB {
  // the western sky at dawn: deep blue high, the pink belt low over the trees
  const t = smooth(-10, 90, y);
  let c = lerp3(hx('#4a5cb0'), hx('#a898d4'), smooth(0, 0.45, t));
  c = lerp3(c, hx('#f8b0c0'), smooth(0.3, 0.7, t));
  c = lerp3(c, hx('#ffd4b4'), smooth(0.7, 1, t));
  // the setting moon, pale and cool
  const md = Math.hypot(x - 508, y - 24);
  c = lerp3(c, hx('#f4f0ff'), 1 - smooth(10.5, 12, md));
  c = add3(c, hx('#c0c0ff'), 0.35 * Math.exp(-md / 26) * smooth(11, 14, md));
  // a few thin clouds, lit pink from below
  const cl = smooth(0.58, 0.7, fbm(x * 0.01, y * 0.05, 4)) * smooth(10, 40, y) * (1 - smooth(70, 100, y));
  c = lerp3(c, hx('#f0b0c8'), cl * 0.55);
  return c;
}

function treesPx(x: number, y: number, c0: Crown, inside: number, behind: Crown | null): RGB {
  // the crown's leaf mass: a round form, lit faintly from the sky above, the leaves' clumps in its texture
  const nx = (x - c0.x) / c0.r;
  const ny = (y - c0.y) / c0.r;
  const n = fbm(x * 0.09, y * 0.09, 3);
  const up = smooth(0.2, -0.9, ny);
  let c = lerp3(hx('#0c161c'), hx('#22383a'), up * 0.7 + n * 0.35);
  if (c0.far) c = lerp3(c, hx('#4a4a78'), 0.32);
  // its top catching the first gold, on the side towards the sun (behind us on the right)
  const catchK = smooth(0.1, 0.8, -ny + nx * 0.25) * smooth(0.3, 0.7, n + 0.2) * smooth(12, 1, inside);
  c = lerp3(c, hx(c0.far ? '#f0a860' : '#b87848'), catchK * (c0.far ? 0.9 : 0.35));
  c = add3(c, hx('#ffe0a0'), smooth(1.6, 0.4, inside) * smooth(0, -0.4, ny) * 0.55);
  // the ink round its edge where it stands in front of another crown (the skyline's edge has the gold)
  if (behind && inside < 1.4) c = lerp3(c, hx('#06080c'), 0.75 * smooth(1.4, 0.5, inside));
  // the trunks and the dark under the canopy near the ground
  const trunk = smooth(0.9, 1, Math.abs(Math.sin(x * 0.13 + fbm(x * 0.02, 1, 2) * 4))) * smooth(112, 132, y);
  c = mul3(c, 1 - trunk * 0.55);
  c = mul3(c, 1 - smooth(100, 132, y) * 0.35);
  // a cool mist at their feet
  c = lerp3(c, hx('#5a5a8a'), smooth(124, 142, y) * 0.5);
  return c;
}

// ——— the track ———

function groundAt(x: number, y: number): [number, number] {
  const z = (FL * EH) / (y - HY);
  return [((x - VX) * z) / FL, z];
}

/** How much sun reaches the ground at (gx, gz): the pool through the stands' gap, less the foot's long shadow. */
function sunOn(gx: number, gz: number): number {
  const dx = gx - FX - 0.25;
  const dz = (gz - FZ - 0.4) * 0.55;
  const r = Math.hypot(dx, dz) + fbm(gx * 1.4, gz * 1.4, 2) * 0.5;
  let s = 1 - smooth(1.95, 2.3, r);
  // the foot's shadow: from its heel away up the track and to the left
  const px = gx - FX;
  const pz = gz - FZ - 0.05;
  const along = px * SHADOW_DIR[0] + pz * SHADOW_DIR[1];
  const across = Math.abs(px * SHADOW_DIR[1] - pz * SHADOW_DIR[0]);
  if (along > -0.15) {
    const half = 0.36 + along * 0.02 - smooth(0, 0.6, along) * 0.06;
    s *= 1 - (1 - smooth(half - 0.06, half + 0.08, across)) * smooth(-0.15, 0.05, along) * 0.88;
  }
  return s;
}

function trackPx(x: number, y: number): RGB {
  const [gx, gz] = groundAt(x, y);
  const r = Math.hypot(gx - BEND.x, gz - BEND.z);
  const fine = FL / gz; // card units a world unit, here: for the lines' anti-aliasing
  const grass = 1 - smooth(KERB - 0.5 / fine, KERB + 0.5 / fine, r);
  // the rubber: terracotta, its granules
  const g = hash(Math.floor(x * 1.3), Math.floor(y * 1.3));
  const far = smooth(HY + 70, HY + 12, y);
  let alb = lerp3(hx('#a8442a'), hx('#c45a34'), lerp(fbm(gx * 2.2, gz * 2.2, 3), 0.5, far));
  alb = mul3(alb, 1 + (g - 0.5) * 0.24 * smooth(50, 130, y - HY));
  // the lane lines: white paint, a little worn
  const lane = (r - KERB) / LANE;
  // the rubber's wear: paler scuffed strips down each lane's middle where the spikes run, darker worn patches along
  // the bend, spike holes near us
  const arc = Math.atan2(gz - BEND.z, gx - BEND.x) * r;
  const mid = lane - Math.floor(lane) - 0.5;
  const wearK = 1 - far * 0.55;
  alb = lerp3(alb, hx('#d88a62'), Math.exp(-(mid * mid) / 0.018) * 0.3 * smooth(0.45, 0.7, fbm(arc * 0.8, lane * 3, 3)) * wearK);
  alb = mul3(alb, 1 - 0.26 * smooth(0.56, 0.72, fbm(arc * 1.4 + 9, r * 4, 3)) * wearK);
  if (y > HY + 60 && hash(Math.floor(gx * 26), Math.floor(gz * 26)) > 0.965) alb = mul3(alb, 0.72);
  const dl = Math.abs(lane - Math.round(lane)) * LANE;
  const lineW = 0.05;
  // a pixel's footprint across the lines (world units): far off a line is thinner than a pixel, so it's drawn as its
  // share of the pixel rather than flickering into dashes
  const [ax, az] = groundAt(x, y + 1);
  const [bx, bz] = groundAt(x + 1, y);
  const pw = Math.max(Math.abs(Math.hypot(ax - BEND.x, az - BEND.z) - r), Math.abs(Math.hypot(bx - BEND.x, bz - BEND.z) - r), 1e-4);
  const cover = Math.min(1, Math.max(0, (lineW + pw / 2 - dl) / pw)) * Math.min(1, (2 * lineW) / pw) ** 0.55;
  const line = cover * (r > KERB + 0.3 ? 1 : 0) * (0.85 + 0.15 * fbm(gx * 8, gz * 8, 2));
  alb = lerp3(alb, hx('#f0ece4'), line);
  // the kerb: a white raised strip at the infield's edge
  const kerb = (1 - smooth(0.09 - 0.5 / fine, 0.09 + 0.5 / fine, Math.abs(r - KERB - 0.08))) * (1 - grass);
  alb = lerp3(alb, hx('#e8e4dc'), kerb);
  // the infield's grass, wet with dew
  const gn = fbm(gx * 6, gz * 6, 3);
  const grassC = lerp3(hx('#2a4a1c'), hx('#4a7a2a'), gn);
  alb = lerp3(alb, grassC, grass);
  // the light: the sun's gold in its pool, the sky's cool blue elsewhere
  const sun = sunOn(gx, gz);
  const gold = hx('#ffdcaa');
  const inSun: RGB = mul3([(alb[0] * gold[0]) / 255, (alb[1] * gold[1]) / 255, (alb[2] * gold[2]) / 255], 1.55);
  // in the shade: the rubber's red sunk into the dawn's blue, the paint a cool grey-blue
  const inShade = lerp3(mul3(alb, 0.5), hx('#3c3c70'), 0.45);
  let c = lerp3(inShade, inSun, sun);
  // the far track's sheen towards the pink sky (a dewy rubber), fading near
  c = add3(c, hx('#a87aa0'), smooth(HY + 40, HY, y) * 0.35 * (1 - grass));
  // dew sparkles on the grass in the sun
  if (grass > 0.5 && sun > 0.2) {
    const s = hash(Math.floor(x * 0.7), Math.floor(y * 0.9));
    if (s > 0.985) c = add3(c, hx('#ffffff'), (s - 0.985) * 60 * sun);
  }
  // the mist on the far track
  c = lerp3(c, hx('#6a6898'), smooth(HY + 30, HY, y) * 0.5);
  return c;
}

function worldPx(x: number, y: number, o: Float32Array): void {
  if (y >= HY + 2) {
    put(o, trackPx(x, y));
    return;
  }
  const t = y > CROWN_TOP ? crownAt(x, y) : null;
  if (t) put(o, treesPx(x, y, t[0], t[1], t[2]));
  else if (y > 128) put(o, treesPx(x, y, UNDER, 20, null));
  else put(o, skyPx(x, y));
}

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, worldPx);
  L.surround(ctx, 0.32);
  // the sun's pool on the track round the foot: warm, added
  L.pool(ctx, FOOT.x + 10, FOOT.y - 2, 210, 42, 0.5);
}

// ——— the foot ———

/** Patty in the low sun: gold on her front from behind us on the right, the dawn sky's cool rim down her left and over
 *  her top, the lit rubber's warm bounce under her; her leg runs on up out of the picture, darkening as it rises. */
const LIGHT: FootLight = {
  key: { from: [0.55, -0.25], lit: '#fff8e8', shade: '#8a7ab8' },
  wash: '#ffffff',
  bounce: { col: '#ff9a60', a: 0.28, h: 0.22 },
  rims: [
    { from: [-0.95, -0.25], col: '#c8b8ff', a: 1, w: 5.5 },
    { from: [0.9, 0.1], col: '#ffd890', a: 0.85, w: 3 },
  ],
};

/** Her ankle's height over her sole (card units), where the tracker sits; the sweatband's, up her shin. */
const ANKLE_Y = 124;
const SWEAT_Y = 150;

const STANCE = { tilt: 0.06, sx: STANCES.struck.sx, sy: STANCES.struck.sy, lift: 0 };
/** Her leg's length on up from the cut (card units): out of the top of the picture. */
const LEG = 300;

/** Her leg's half-width and centre at `ly` card units above her sole (local, before her lean), read off her canvas. */
function legSpan(f: LitFoot, ly: number): [number, number] {
  const row = Math.max(0, Math.round(f.oy - ly * f.k));
  const px = f.canvas.getContext('2d')!.getImageData(0, row, f.canvas.width, 1).data;
  let l = -1;
  let r = -1;
  for (let i = 0; i < f.canvas.width; i++) {
    if (px[i * 4 + 3] > 120) {
      if (l < 0) l = i;
      r = i;
    }
  }
  if (l < 0) return [0, 0];
  return [(r - l + 1) / 2 / f.k, ((l + r + 1) / 2 - f.ox) / f.k];
}

/** A band round her leg at `ly` above her sole, `h` tall: the front half of a ring seen from a little below (its edges
 *  bow down at the front), lit round from the right. `fill(u, v)` its colour across (u −1…1) and up (v 0…1). */
function band(ctx: Ctx, f: LitFoot, ly: number, h: number, puff: number, fill: (u: number, v: number) => RGB): void {
  const [hw, cx] = legSpan(f, ly - h / 2);
  const r = hw + puff;
  const bow = 3.2;
  const x0 = Math.floor(cx - r - 1);
  const y0 = Math.floor(-ly - h - 1);
  const img = ctx.createImageData(Math.ceil(r * 2 + 3) * 2, Math.ceil(h + bow + 3) * 2);
  const S = 2;
  for (let j = 0; j < img.height; j++) {
    for (let i = 0; i < img.width; i++) {
      const x = x0 + (i + 0.5) / S;
      const y = y0 + (j + 0.5) / S;
      const u = (x - cx) / r;
      if (Math.abs(u) >= 1) continue;
      const c = Math.sqrt(1 - u * u);
      const top = -ly - h + bow * c;
      const bot = -ly + bow * c;
      const ink = 1.1;
      if (y < top - ink || y > bot + ink || Math.abs(u) > 1 - 0.3 / r) {
        continue;
      }
      const q = (j * img.width + i) * 4;
      const edge = y < top || y > bot || Math.abs(u) > 1 - 1.4 / r;
      if (edge) {
        img.data[q] = 16;
        img.data[q + 1] = 10;
        img.data[q + 2] = 20;
        img.data[q + 3] = 255;
        continue;
      }
      const v = (bot - y) / (bot - top);
      // round: lit from the right and in front, the left side in the dawn's cool shade
      const k = Math.max(0, u * 0.5 + c * 0.82);
      const base = fill(u, v);
      const lit: RGB = [255, 226, 176];
      const sh: RGB = [96, 92, 160];
      let col: RGB = [
        (base[0] * (sh[0] + (lit[0] - sh[0]) * k)) / 255,
        (base[1] * (sh[1] + (lit[1] - sh[1]) * k)) / 255,
        (base[2] * (sh[2] + (lit[2] - sh[2]) * k)) / 255,
      ];
      // its rolled top and bottom edges darken into the ring
      col = mul3(col, 0.72 + 0.28 * Math.sin(Math.PI * Math.min(1, Math.max(0, v))) ** 0.5);
      // the cool rim on its far left edge
      col = add3(col, hx('#a8a0ff'), smooth(-0.7, -0.95, u) * 0.5);
      img.data[q] = col[0];
      img.data[q + 1] = col[1];
      img.data[q + 2] = col[2];
      img.data[q + 3] = 255;
    }
  }
  const [cv, cc] = makeCanvas(img.width, img.height);
  cc.putImageData(img, 0, 0);
  ctx.drawImage(cv, x0, y0, img.width / S, img.height / S);
  cv.width = cv.height = 0;
}

/** Terry towelling: white loops, a teal and a pink stripe. */
function terry(u: number, v: number): RGB {
  const loops = hash(Math.floor((u + 1) * 40), Math.floor(v * 9)) * 0.16;
  let c: RGB = mul3(hx('#f6f2ec'), 0.9 + loops);
  const st = Math.abs(v - 0.27) < 0.13 ? 1 : Math.abs(v - 0.73) < 0.13 ? 2 : 0;
  if (st === 1) c = mul3(hx('#1ab8b0'), 0.92 + loops);
  if (st === 2) c = mul3(hx('#ff4a8a'), 0.92 + loops);
  return c;
}

/** The tracker's strap: matt black rubber, faint ribs. */
function strap(u: number, v: number): RGB {
  return mul3(hx('#2a2a34'), 0.9 + 0.1 * Math.sin(u * 60) + 0.15 * v);
}

/** Its face at the front of her ankle: a glass screen, the heart and the pulse lit green on it. */
function trackerFace(ctx: Ctx, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.scale(1.25, 1.25);
  ctx.roundRect(-13, -8, 26, 16, 4);
  ctx.fillStyle = '#100a14';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-10.5, -5.5, 21, 11, 2.5);
  const g = ctx.createLinearGradient(0, -6, 0, 6);
  g.addColorStop(0, '#0a2a1a');
  g.addColorStop(1, '#04140c');
  ctx.fillStyle = g;
  ctx.fill();
  // the pulse
  ctx.strokeStyle = '#6aff8a';
  ctx.lineWidth = 1.3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-9, 1);
  ctx.lineTo(-4, 1);
  ctx.lineTo(-2, -3.5);
  ctx.lineTo(0.5, 4);
  ctx.lineTo(2.5, -1);
  ctx.lineTo(3.5, 1);
  ctx.lineTo(9, 1);
  ctx.stroke();
  // the glass's glint
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(-9, -5);
  ctx.lineTo(-3, -5);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  glowAt(ctx, x, y, 22, '#60ff80', 0.3);
}

/** A gleam of health: a four-point twinkle (on her shin's lit side). */
function twinkle(ctx: Ctx, x: number, y: number, r: number): void {
  glowAt(ctx, x, y, r * 2.2, '#fff4d0', 0.35);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r * 0.7, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r * 0.7, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

function foot(ctx: Ctx): void {
  const f = legTop(litFoot(FOOT.id, STANCES.struck.pose, FOOT.w, { leg: 100, light: LIGHT, res: 2 }));
  // the hard terminator down her far side, away from the sun
  sunLift(f.canvas);
  terminatorOn(f.canvas, { at: 0.62, depth: 0.5, shade: [0.5, 0.46, 0.86], lift: 0.55, far: 'left' });
  const col = shapedLeg(f, LEG, {
    key: 1,
    lit: '#ffd890',
    litA: 0.45,
    shade: '#2a2050',
    shadeA: 0.55,
    rim: { col: '#c8b8ff', a: 0.8 },
    dark: { col: '#1a1430', a: 0.55 },
    skin: { col: '#e8a878', a: 0.3 },
    calf: 0.16,
  });
  // her contact on the rubber: a firm dark core under her toes and ball, a softer spread
  L.contact(ctx, FOOT.x + 4, FOOT.y + 2, FOOT.w * 0.52, 9, 1);
  L.contact(ctx, FOOT.x + 2, FOOT.y + 1, FOOT.w * 0.4, 4.5, 1);
  L.contact(ctx, FOOT.x + 2, FOOT.y, FOOT.w * 0.3, 2.2, 1);
  drawLegColumn(ctx, f, col, STANCE, FOOT.x, FOOT.y, FOOT.w, LEG);
  // a bold ink outline: her silhouette stamped round her in ink, then her
  const [sc, sx] = makeCanvas(f.canvas.width, f.canvas.height);
  sx.drawImage(f.canvas, 0, 0);
  sx.globalCompositeOperation = 'source-in';
  sx.fillStyle = INK;
  sx.fillRect(0, 0, f.canvas.width, f.canvas.height);
  const inked: LitFoot = { ...f, canvas: sc };
  for (let a = 0; a < 12; a++) {
    drawLitFoot(ctx, inked, STANCE, FOOT.x + Math.cos((a / 12) * TAU) * 2.2, FOOT.y + Math.sin((a / 12) * TAU) * 2.2, FOOT.w);
  }
  sc.width = sc.height = 0;
  drawLitFoot(ctx, f, STANCE, FOOT.x, FOOT.y, FOOT.w);
  // her ankle's tracker and her shin's sweatband, in her lean
  ctx.save();
  ctx.translate(FOOT.x, FOOT.y);
  ctx.rotate(STANCE.tilt);
  ctx.scale(STANCE.sx, STANCE.sy);
  band(ctx, f, ANKLE_Y, 7, 1, strap);
  const [, acx] = legSpan(f, ANKLE_Y - 3.5);
  trackerFace(ctx, acx + 6, -ANKLE_Y + 2.5);
  band(ctx, f, SWEAT_Y, 18, 3, terry);
  ctx.restore();
  // a gleam of health off her shin's lit side
  twinkle(ctx, FOOT.x + 30, FOOT.y - 146, 8);
  twinkle(ctx, FOOT.x + 22, FOOT.y - 128, 4);
  col.width = col.height = 0;
  f.canvas.width = f.canvas.height = 0;
}

/** The low sun full on her front: her skin lifted and warmed towards gold, most on the side towards it (right). */
function sunLift(c: HTMLCanvasElement): void {
  const x = c.getContext('2d')!;
  const img = x.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let j = 0; j < c.height; j++) {
    let l = -1;
    let r = -1;
    for (let i = 0; i < c.width; i++) {
      if (d[(j * c.width + i) * 4 + 3] > 128) {
        if (l < 0) l = i;
        r = i;
      }
    }
    if (r - l < 4) continue;
    for (let i = l; i <= r; i++) {
      const q = (j * c.width + i) * 4;
      const t = (i - l) / (r - l);
      const k = 0.12 + 0.3 * smooth(0.35, 0.85, t);
      d[q] = Math.min(255, d[q] * (1 + k) + 18 * k);
      d[q + 1] = Math.min(255, d[q + 1] * (1 + k * 0.85) + 10 * k);
      d[q + 2] = Math.min(255, d[q + 2] * (1 + k * 0.5));
    }
  }
  x.putImageData(img, 0, 0);
}

// ——— the peel ———

/** The peel's axis: from its handle's end off the left edge to its blade's tip at the toes. */
const PEEL = { x0: -40, y0: 212, x1: 268, y1: 234 };
const PA = Math.atan2(PEEL.y1 - PEEL.y0, PEEL.x1 - PEEL.x0);
const PC = Math.cos(PA);
const PS = Math.sin(PA);
const PLEN = Math.hypot(PEEL.x1 - PEEL.x0, PEEL.y1 - PEEL.y0);
/** Along the axis (from the tip back): the blade's length, its half-height, the shoulder's length; the handle's radius. */
const BLADE_L = 104;
const BLADE_H = 44;
const SHOULDER = 34;
const HANDLE_R = 6.5;
const KEY_DIR: [number, number, number] = (() => {
  const v = [0.45, -0.35, 0.82];
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
})();

/** The peel's 2D distance (negative inside) and its part (1 the blade, 2 the handle) at a point of its own frame (u back
 *  from the tip, v across). */
function peelD(u: number, v: number): [number, number] {
  // the blade: a slab with a rounded front edge, narrowing to the handle at its shoulder
  const bu = u - BLADE_L / 2;
  let half = BLADE_H;
  if (u > BLADE_L - SHOULDER) half = BLADE_H - (BLADE_H - HANDLE_R * 1.3) * smooth(BLADE_L - SHOULDER, BLADE_L + 8, u);
  // the front edge: a shallow round
  const front = u < 10 ? 10 - Math.sqrt(Math.max(0, 100 - (Math.min(Math.abs(v), BLADE_H) / BLADE_H) ** 2 * 100 * 0.9)) : 0;
  const dBlade = Math.max(Math.abs(v) - half, Math.abs(bu) - BLADE_L / 2 - 8, front - u);
  const dHandle = Math.max(Math.abs(v) - HANDLE_R, BLADE_L - 4 - u);
  return dBlade < dHandle ? [dBlade, 1] : [dHandle, 2];
}

function peelSample(x: number, y: number): Sample | null {
  const dx = x - PEEL.x1;
  const dy = y - PEEL.y1;
  const u = -(dx * PC + dy * PS);
  const v = -dx * PS + dy * PC;
  if (u < -4 || u > PLEN + 60) return null;
  const [d, id] = peelD(u, v);
  if (d > 0) return null;
  let n: [number, number, number];
  let base: RGB;
  if (id === 1) {
    // the blade's face, bevelled down to its edges; its top edge's thickness showing as a lit strip
    const bevel = smooth(0, 5, -d);
    const gx = -peelD(u, v + 0.6)[0] + peelD(u, v - 0.6)[0];
    const gu = -peelD(u + 0.6, v)[0] + peelD(u - 0.6, v)[0];
    const k = (1 - bevel) * 0.9;
    // the normal in card space: the gradient rotated back from the peel's frame
    const nx = (-gu * PC - gx * PS) * k;
    const ny = (-gu * PS + gx * PC) * k;
    const l = Math.hypot(nx, ny, 1);
    n = [nx / l, ny / l, 1 / l];
    const grain = fbm(u * 0.02, v * 0.35, 4);
    const ring = 0.5 + 0.5 * Math.sin(v * 0.9 + grain * 9 + u * 0.01);
    base = lerp3(hx('#c08442'), hx('#ecc080'), 0.55 * grain + 0.15 * ring);
    // the grain's figure: a few long darker lines wandering along the board
    const fig = Math.abs(Math.sin(v * 0.32 + fbm(u * 0.01, v * 0.05, 3) * 7));
    base = mul3(base, 1 - 0.24 * smooth(0.14, 0, fig));
    // scorch at the tip, from the oven
    base = lerp3(base, hx('#5a3418'), smooth(14, 0, u) * 0.35 * (0.5 + fbm(v * 0.2, u * 0.2, 2)));
    // its thickness along the lower edge: the board's end grain, turned down out of the sun
    if (v > 0 && -d < 3.4 && u > 2) {
      base = mul3(lerp3(base, hx('#8a5426'), 0.5), 0.8);
      n = [-PS * 0.85, PC * 0.85, 0.5];
    }
  } else {
    // the handle: a round dowel, darker
    const t = v / HANDLE_R;
    n = [-t * PS, t * PC, Math.sqrt(Math.max(0, 1 - t * t))];
    const l = Math.hypot(n[0], n[1], n[2]);
    n = [n[0] / l, n[1] / l, n[2] / l];
    const grain = fbm(u * 0.03, v * 0.6, 3);
    base = lerp3(hx('#8a4e26'), hx('#b06a34'), grain);
  }
  const diff = Math.max(0, n[0] * KEY_DIR[0] + n[1] * KEY_DIR[1] + n[2] * KEY_DIR[2]);
  const sunK = smooth(40, 200, x); // the sun's pool reaches its blade, not its handle off in the shade
  const light: RGB = lerp3(hx('#5a5aa0'), hx('#ffe2a8'), sunK);
  let c: RGB = [(base[0] * (0.28 + diff * 0.95 * light[0] / 255)), base[1] * (0.28 + diff * 0.95 * light[1] / 255), base[2] * (0.3 + diff * 0.95 * light[2] / 255)];
  // a hard glint along the bevel facing the sun
  const h = n[0] * 0.4 - n[1] * 0.5 + n[2] * 0.76;
  c = add3(c, hx('#fff0c8'), Math.pow(Math.max(0, h), 40) * 0.8 * sunK);
  // the cool sky rim on its edge away from the sun
  c = add3(c, hx('#8a8aff'), smooth(-0.2, -0.7, n[0]) * 0.4);
  // the sun's rim along its top edge (the bevel turned up, towards the light behind us) and its underside in shade
  const upEdge = n[0] * PS - n[1] * PC;
  c = add3(c, hx('#ffd890'), smooth(0.25, 0.6, upEdge) * 0.75 * sunK);
  c = mul3(c, 1 - smooth(0.25, 0.6, -upEdge) * 0.3);
  return { id, c };
}

function peel(ctx: Ctx): void {
  // its speed: crisp streaks trailing its blade's top and bottom edges, along its swing
  ctx.save();
  ctx.lineCap = 'round';
  for (const [o, u0, len, a] of [
    [-BLADE_H - 8, 40, 90, 0.75],
    [-BLADE_H + 6, 70, 70, 0.5],
    [BLADE_H + 8, 46, 84, 0.7],
    [BLADE_H - 6, 74, 60, 0.45],
  ] as const) {
    const bx = PEEL.x1 - PC * u0 - PS * o;
    const by = PEEL.y1 - PS * u0 + PC * o;
    ctx.strokeStyle = rgba('#fff4dc', a);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - PC * len, by - PS * len);
    ctx.stroke();
  }
  ctx.restore();
  traceSolid(
    ctx,
    { x: 0, y: 160, w: 290, h: 140 },
    2,
    peelSample,
    (a, b) => (a === 0 || b === 0 ? 3 : 1.4),
    hex(INK),
    80,
  );
}

// ——— the hit ———

const HIT = { x: 262, y: 214 };

function star(ctx: Ctx, x: number, y: number, r: number, n: number, inner: number, rot: number): void {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i / (n * 2)) * TAU;
    const rr = i % 2 ? r * inner : r * (0.85 + 0.3 * hash(i, n));
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

function hit(ctx: Ctx): void {
  glowAt(ctx, HIT.x, HIT.y, 70, '#ffd070', 0.45);
  ctx.save();
  ctx.lineJoin = 'round';
  star(ctx, HIT.x, HIT.y, 30, 9, 0.4, -0.2);
  ctx.fillStyle = '#ff9a2a';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  star(ctx, HIT.x, HIT.y, 20, 9, 0.45, -0.05);
  ctx.fillStyle = '#ffe050';
  ctx.fill();
  star(ctx, HIT.x, HIT.y, 11, 7, 0.5, 0.2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  // sparks flying off
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const a = -2.9 + i * 0.5 + hash(i, 3) * 0.2;
    const r0 = 34 + hash(i, 4) * 6;
    const r1 = r0 + 10 + hash(i, 5) * 12;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(HIT.x + Math.cos(a) * r0, HIT.y + Math.sin(a) * r0);
    ctx.lineTo(HIT.x + Math.cos(a) * r1, HIT.y + Math.sin(a) * r1);
    ctx.stroke();
    ctx.strokeStyle = '#fff0b0';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the health bar ———

const BAR = { x: 232, y: 54, w: 186, h: 24 };
/** Where the crack runs down through it. */
const CRACK_X = 306;

function barPath(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
}

function bar(ctx: Ctx): void {
  const { x, y, w, h } = BAR;
  // its dark case, the full green fill, a hard highlight along its top, ticks
  const half = (side: 0 | 1): void => {
    ctx.save();
    ctx.beginPath();
    const cr = [
      [CRACK_X + 2, y - 6],
      [CRACK_X - 4, y + 5],
      [CRACK_X + 3, y + 11],
      [CRACK_X - 3, y + 18],
      [CRACK_X + 1, y + h + 6],
    ];
    if (side === 0) {
      ctx.moveTo(x - 10, y - 10);
      for (const [cx, cy] of cr) ctx.lineTo(cx, cy);
      ctx.lineTo(x - 10, y + h + 10);
    } else {
      ctx.moveTo(x + w + 10, y - 10);
      for (const [cx, cy] of cr) ctx.lineTo(cx, cy);
      ctx.lineTo(x + w + 10, y + h + 10);
    }
    ctx.closePath();
    ctx.clip();
    if (side === 0) {
      ctx.translate(-5, 2);
      ctx.rotate(-0.04);
    } else {
      ctx.translate(5, -1.5);
      ctx.rotate(0.035);
    }
    barPath(ctx, x - 1.5, y - 1.5, w + 3, h + 3);
    ctx.fillStyle = INK;
    ctx.fill();
    barPath(ctx, x + 4, y + 4, w - 8, h - 8);
    const g = ctx.createLinearGradient(0, y + 4, 0, y + h - 4);
    g.addColorStop(0, '#b8ff7a');
    g.addColorStop(0.35, '#4ae04a');
    g.addColorStop(1, '#1a8a2a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.roundRect(x + 10, y + 6, w - 20, 3, 1.5);
    ctx.fill();
    // its lower edge in shade, the sun's warm catch along its top
    ctx.fillStyle = 'rgba(6,40,20,0.35)';
    ctx.beginPath();
    ctx.roundRect(x + 6, y + h - 9, w - 12, 4, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(10,40,10,0.35)';
    for (let i = 1; i < 10; i++) ctx.fillRect(x + 4 + ((w - 8) * i) / 10 - 0.75, y + 9, 1.5, h - 13);
    ctx.restore();
  };
  ctx.save();
  glowAt(ctx, x + w / 2, y + h / 2, 110, '#60ff80', 0.18, 0.3);
  half(0);
  half(1);
  // the gap between the halves, dark, and the crack's white flash down its edge
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(CRACK_X + 2, y - 2);
  ctx.lineTo(CRACK_X - 4, y + 5);
  ctx.lineTo(CRACK_X + 3, y + 11);
  ctx.lineTo(CRACK_X - 3, y + 18);
  ctx.stroke();
  // chips flying off it
  for (const [cx, cy, s, a] of [
    [CRACK_X - 10, y - 12, 5, 0.4],
    [CRACK_X + 12, y - 16, 4, 1.2],
    [CRACK_X + 1, y - 22, 3, 0.8],
    [CRACK_X + 4, y + h + 12, 4.5, 2],
    [CRACK_X - 12, y + h + 8, 3, 1.4],
  ] as const) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = INK;
    ctx.fillRect(-s - 1, -s - 1, s * 2 + 2, s * 2 + 2);
    ctx.fillStyle = '#6aee5a';
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.restore();
  }
  // its heart, big enough to read in the list
  const hx = x - 6;
  const hy = y + h / 2;
  ctx.translate(hx, hy);
  ctx.scale(1.45, 1.45);
  ctx.translate(-hx, -hy);
  ctx.beginPath();
  ctx.moveTo(hx, hy + 11);
  ctx.bezierCurveTo(hx - 16, hy, hx - 12, hy - 13, hx, hy - 5);
  ctx.bezierCurveTo(hx + 12, hy - 13, hx + 16, hy, hx, hy + 11);
  const hg = ctx.createLinearGradient(hx - 10, hy - 10, hx + 8, hy + 10);
  hg.addColorStop(0, '#ff8a9a');
  hg.addColorStop(0.45, '#ff3a5a');
  hg.addColorStop(1, '#a8142e');
  ctx.fillStyle = hg;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.ellipse(hx - 6, hy - 4, 3, 2, -0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export const BULLY_CARD: CardSceneSpec = {
  id: 'bully',
  frame: 'window',
  motion: 'still',
  focus: { x: 290, y: 156, r: 118 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'foot', draw: (ctx) => foot(ctx) },
    { id: 'peel', draw: (ctx) => peel(ctx) },
    {
      id: 'fx',
      draw: (ctx) => {
        hit(ctx);
        bar(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2, cool: 0.3, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.55),
};

registerCardScene(BULLY_CARD);
