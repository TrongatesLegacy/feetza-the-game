// Bubble Wrap's card (Rare: a still and one idle beat; the gate's BW3, the soap bubble, with the pilot's re-check: one
// foot below reaching up, not feet; a low sun through the bubble's skin, its iridescence the brightest thing; painted in
// Rare batch 11, 2026-12-15, finished in Rare batch 17: the gable behind the foot, the foot lit on our side). The card shields the weakest pizza at each wave's start, so a pizza is carried off out of
// harm's way: a big soap bubble drifts up over a town's low tiled roofs at sunset with a pizza safe inside it, and the
// one foot below, on tiptoe on the ridge, strains up after it and can't reach. Every few seconds the bubble wobbles.
//
// Lit with the kit's lighting pass (keyLight): the low sun is the light, sinking behind the far roofs just under the
// bubble's lower right, so it shines through the bubble's skin; the town falls away into a violet dusk. The bubble is
// shaded pixel by pixel as a thin soap film over a sphere: its thickness swirling and thinning towards the top (a dark
// film spot), the interference colours for that thickness and angle, the sky mirrored in it (bright at its rim, the
// warm horizon round its sides, the dark roofs in its bottom), a window highlight, and the sun's light scattering
// through the film round the side nearest the sun, blazing in rainbow there. The tiles are shaded pixel by pixel too
// (pantiles in courses, each course's lip shadowing the next, ridge caps with the sun along their tops). The foot is
// the game's Barefoot Bob, standing against the dark of the house behind's gable end (its face turned from the sun),
// lit on the side we see by the bubble and the sun (Rare batch 17: a foot needs a dark behind it), its far side split
// off by the kit's hard terminator, a gold rim towards the sun, a cool one down its far side, nails and deep creases.
//
// Far to near: the sky and sun, the far roofs, the gable, the foot, the near roof over his base, the pizza in the
// bubble (all still), the bubble's film (a sprite of light that adds). Live: the wobble (the film's sprite squashes;
// glints on the top layer).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot, terminatorOn } from '../../art/scene/litFoot';
import { RARE_BUDGET, type RareAmbient, bump, rareLive, spring, squash } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { pose, pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { type CardLive, type CardSprite, registerCardScene } from '../../game/cardArt';
import { pizzaSolid } from './cardBits';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

/** The bubble: its centre and radius (card units). */
const B = { x: 330, y: 124, r: 98 };
/** The sun, low behind the far roofs just under the bubble's lower right. */
const SUN = { x: 432, y: 210, r: 15 };
/** The near roof's ridge (the foot stands on it) and where that roof ends on the right (its verge). */
const RIDGE_Y = 244;
const VERGE_X = 292;
/** The foot: its sole on the ridge, its width, its lean towards the bubble. */
const FOOT = { x: 184, w: 130, tilt: 0.42 };

/** The one light: the low sun, peach-gold; the dusk a deep violet, the shade a cool blue. */
const L = keyLight({ x: SUN.x, y: SUN.y - 6, col: '#ffb45a', reach: 300, dark: '#120e26', fill: '#43508e', hot: '#fff6dc', rimCol: '#ffd89a' });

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
const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));

/** Paint a box pixel by pixel at up to 2 texels a unit: `px(x, y, out)` fills out with 0…255 and returns the alpha. */
function raster(ctx: Ctx, x0: number, y0: number, w: number, h: number, px: (x: number, y: number, out: RGB) => number): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const cw = Math.ceil(w * k);
  const chh = Math.ceil(h * k);
  const [cv, cg] = makeCanvas(cw, chh);
  const img = cg.createImageData(cw, chh);
  const d = img.data;
  const rgb: RGB = [0, 0, 0];
  for (let j = 0; j < chh; j++) {
    for (let i = 0; i < cw; i++) {
      const a = px(x0 + (i + 0.5) / k, y0 + (j + 0.5) / k, rgb);
      if (a <= 0) continue;
      const q = (j * cw + i) * 4;
      d[q] = tone(rgb[0]);
      d[q + 1] = tone(rgb[1]);
      d[q + 2] = tone(rgb[2]);
      d[q + 3] = a * 255;
    }
  }
  cg.putImageData(img, 0, 0);
  ctx.drawImage(cv, x0, y0, cw / k, chh / k);
  cv.width = cv.height = 0;
}

// ——— the sky ———

function sky(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, 214);
  g.addColorStop(0, '#1c2458');
  g.addColorStop(0.35, '#3a3a7a');
  g.addColorStop(0.62, '#8a5a8a');
  g.addColorStop(0.82, '#e08a70');
  g.addColorStop(1, '#ffc27a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 214);
  // the sun's glow over the horizon, wide and low
  glowAt(ctx, SUN.x, SUN.y, 330, '#ff9a50', 0.4, 0.45);
  glowAt(ctx, SUN.x, SUN.y, 140, '#ffd08a', 0.4, 0.6);
  // thin clouds lit from under by the sun, pink-gold on their bellies, violet on top
  for (let i = 0; i < 9; i++) {
    const cx = 30 + hash(i, 1) * 520;
    const cy = 40 + hash(i, 2) * 110;
    const cw = 60 + hash(i, 3) * 120;
    const near = Math.exp(-(((cx - SUN.x) / 260) ** 2));
    ctx.save();
    ctx.translate(cx, cy);
    for (let p = 0; p < 7; p++) {
      const px = (hash(i * 7 + p, 4) - 0.5) * cw;
      const py = (hash(i * 7 + p, 5) - 0.5) * 6;
      const pr = cw * (0.12 + hash(i * 7 + p, 6) * 0.1);
      const cg = ctx.createLinearGradient(0, py - pr * 0.35, 0, py + pr * 0.35);
      cg.addColorStop(0, rgba('#6a5a9a', 0.35));
      cg.addColorStop(0.6, rgba(mix('#d07a8a', '#ffc080', near), 0.45 + near * 0.2));
      cg.addColorStop(1, rgba('#ffe0a0', 0.5 * (0.4 + near)));
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(px, py, pr, pr * 0.3, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  // the first stars, high up
  for (let i = 0; i < 26; i++) {
    const x = hash(i, 13) * W;
    const y = hash(i, 14) * 60;
    ctx.fillStyle = rgba('#f0f0ff', (0.25 + hash(i, 15) * 0.5) * (1 - y / 70));
    ctx.fillRect(x, y, 1.1, 1.1);
  }
  // the sun, a soft white-gold disc
  const sg = ctx.createRadialGradient(SUN.x, SUN.y, 0, SUN.x, SUN.y, SUN.r);
  sg.addColorStop(0, '#fffbea');
  sg.addColorStop(0.7, '#fff0c0');
  sg.addColorStop(1, '#ffd890');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(SUN.x, SUN.y, SUN.r, 0, TAU);
  ctx.fill();
}

// ——— the roofs ———

/** A far roofline: gables and chimneys in silhouette against the sunset, hazy, a gold line along their ridges. */
function farRoofs(ctx: Ctx, base: number, seed: number, col: string, rimA: number, scale: number): void {
  const pts: [number, number][] = [[0, H]];
  let x = -10;
  let i = 0;
  const chimneys: [number, number, number][] = [];
  while (x < W + 20) {
    const w = (36 + hash(i, seed) * 50) * scale;
    const peak = (10 + hash(i, seed + 1) * 16) * scale;
    const y = base - hash(i, seed + 2) * 10 * scale;
    const hip = Math.min(w * 0.3, peak * 1.2);
    pts.push([x, y], [x + hip, y - peak], [x + w - hip, y - peak], [x + w, y]);
    if (hash(i, seed + 3) > 0.5) chimneys.push([x + w * (0.25 + hash(i, seed + 4) * 0.5), y - peak * 0.6, scale]);
    x += w;
    i++;
  }
  pts.push([W, H]);
  ctx.fillStyle = col;
  ctx.beginPath();
  for (const [px, py] of pts) ctx.lineTo(px, py);
  ctx.closePath();
  ctx.fill();
  for (const [cx, cy, s] of chimneys) {
    ctx.fillRect(cx - 3 * s, cy - 13 * s, 6 * s, 14 * s);
    ctx.fillRect(cx - 4 * s, cy - 14 * s, 8 * s, 2 * s);
  }
  // the sun along the ridges, strongest nearest it
  ctx.save();
  ctx.lineWidth = 1.2;
  for (let p = 1; p < pts.length - 2; p++) {
    const [ax, ay] = pts[p];
    const [bx, by] = pts[p + 1];
    const near = Math.exp(-((((ax + bx) / 2 - SUN.x) / 170) ** 2));
    ctx.strokeStyle = rgba('#ffcf8a', rimA * (0.3 + near * 0.7));
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  ctx.restore();
}

interface TileFace {
  x0: number;
  x1: number;
  /** The face's top edge (its ridge) and bottom edge (its eave) at x. */
  top: (x: number) => number;
  bot: (x: number) => number;
  /** A tile's width and how many courses down the face. */
  period: number;
  courses: number;
  /** How far off it is (0 near … 1 far): hazier and flatter. */
  far: number;
  seed: number;
  /** The face seen sloping down towards us: its tiles' columns fanning out from x = fan as they come nearer. */
  fan?: number;
}

const TERRA: RGB[] = [hex('#c0623a'), hex('#a8502e'), hex('#d0784a'), hex('#9a4a30'), hex('#b86a3e')];

/** A tiled roof face pixel by pixel: pantiles in courses, each a rounded channel catching the sky on its crest and the
 *  sun on its flank towards it, each course's lip throwing a dark line on the next, tiles of a few clays, lichen. */
function tileFace(ctx: Ctx, f: TileFace): void {
  let y0 = H;
  let y1 = 0;
  for (let x = f.x0; x <= f.x1; x += 4) {
    y0 = Math.min(y0, f.top(x));
    y1 = Math.max(y1, f.bot(x));
  }
  const haze = hex('#7a6a9a');
  raster(ctx, f.x0, Math.floor(y0), f.x1 - f.x0, Math.ceil(y1 - y0) + 1, (x, y, out) => {
    const t = f.top(x);
    const b = f.bot(x);
    if (y < t || y > b) return 0;
    const v = (y - t) / (b - t);
    // the courses get taller towards us (the face foreshortened)
    const cv = v ** 0.85 * f.courses;
    const c = Math.floor(cv);
    const fv = cv - c;
    const uu = (f.fan === undefined ? (x - f.x0) / f.period : (x - f.fan) / (f.period * (0.7 + 0.6 * v))) + (hash(c, f.seed) - 0.5) * 0.08;
    const col = Math.floor(uu);
    const fu = uu - col;
    // the channel's cross-section: a rounded crest; its slope sideways
    const s = Math.cos((fu - 0.5) * TAU);
    const crest = 0.5 + 0.5 * s;
    const side = -Math.sin((fu - 0.5) * TAU);
    const clay = TERRA[Math.floor(hash(col, c * 7 + f.seed) * TERRA.length)];
    const old = vnoise(x * 0.15, y * 0.3) * 0.5 + hash(col * 3, c) * 0.5;
    // light: the sky from above on the crests, the sun on the flanks facing it (it's behind and to the right)
    const sunNear = Math.exp(-(((x - SUN.x) / 300) ** 2));
    const skyK = 0.32 + crest * 0.38;
    const sunK = Math.max(0, side) * crest ** 0.5 * (0.5 + sunNear) * (1 - v * 0.5) * 0.55;
    // the lip of the course above: a dark line at the course's top, its own lip lit along the bottom
    const lip = smooth(0.0, 0.16, fv);
    const edge = smooth(0.82, 0.97, fv) * (1 - smooth(0.97, 1, fv));
    let k = skyK * (0.4 + lip * 0.6) + edge * 0.4 * crest;
    // the sky's sheen along each channel's crest
    k += crest ** 6 * 0.22 * (1 - f.far) * lip;
    // the course above overhangs: a scalloped shadow under each tile's rounded end
    k *= 0.3 + 0.7 * smooth(0.0, 0.26 * (0.35 + 0.65 * crest), fv);
    // weathering: broad patches of darker and paler clay
    k *= 0.78 + 0.44 * fbm(x * 0.03 + f.seed, y * 0.06);
    // between channels: the dark gutter
    k *= 0.55 + 0.45 * smooth(0.0, 0.35, crest);
    let r = clay[0] * k + 255 * sunK * 0.95;
    let g = clay[1] * k + 190 * sunK * 0.95;
    let bb = clay[2] * k + 110 * sunK * 0.95;
    // the cool sky in the shade
    bb += 26 * (1 - crest) * (1 - sunK);
    g += 6 * (1 - crest);
    // lichen and soot on the older tiles
    if (old > 0.72) {
      const m = smooth(0.72, 0.8, old) * 0.5;
      r = r * (1 - m) + 150 * k * m;
      g = g * (1 - m) + 150 * k * m;
      bb = bb * (1 - m) + 90 * k * m;
    }
    const grit = (vnoise(x * 1.7, y * 1.7) - 0.5) * 18 * (1 - f.far);
    r += grit;
    g += grit * 0.8;
    bb += grit * 0.7;
    out[0] = r * (1 - f.far) + haze[0] * f.far * 0.8;
    out[1] = g * (1 - f.far) + haze[1] * f.far * 0.8;
    out[2] = bb * (1 - f.far) + haze[2] * f.far * 0.8;
    return 1;
  });
}

/** Ridge caps along a ridge: half-round tiles end to end, their tops caught by the sun behind, their faces in shade. */
function ridgeCaps(ctx: Ctx, x0: number, x1: number, y: (x: number) => number, len: number, th: number, bright: number): void {
  raster(ctx, x0, Math.min(y(x0), y(x1)) - th - 1, x1 - x0, Math.abs(y(x1) - y(x0)) + th + 4, (x, yy, out) => {
    const top = y(x) - th;
    if (yy < top || yy > y(x) + 1.5) return 0;
    const v = (yy - top) / (th + 1.5);
    const u = ((x - x0) / len) % 1;
    // each cap swells to its lower end, overlapping the next
    const bulge = 0.6 + 0.4 * u;
    const up = 1 - v;
    const near = Math.exp(-(((x - SUN.x) / 260) ** 2));
    const rim = smooth(0.55, 0.95, up) * bright * (0.55 + near * 0.6);
    const k = 0.3 + up * 0.35 * bulge;
    const seam = u < 0.08 ? 0.45 : 1;
    out[0] = (176 * k + 255 * rim) * seam;
    out[1] = (90 * k + 200 * rim) * seam;
    out[2] = (64 * k + 130 * rim) * seam + 18 * (1 - rim);
    return 1;
  });
}

/** A house's wall under its eave: old plaster in the shade (cool, mottled), the eave's shadow along its top, a shuttered
 *  window with a warm lamp lit behind it. */
function wall(ctx: Ctx, x0: number, x1: number, top: number, win: [number, number][], tint: number): void {
  raster(ctx, x0, top, x1 - x0, H - top, (x, y, out) => {
    const n = fbm(x * 0.1, y * 0.1);
    let k = 0.24 + n * 0.1 + (vnoise(x * 0.8, y * 0.8) - 0.5) * 0.05;
    // the eave's shadow
    k *= 0.45 + 0.55 * smooth(top, top + 12, y);
    out[0] = (190 - tint * 30) * k;
    out[1] = 150 * k;
    out[2] = (170 + tint * 30) * k;
    // the sunset's warm light along the wall's sunward edge
    const rim = smooth(x1 - 5, x1, x) * (x1 < SUN.x + 60 ? 1 : 0.4);
    out[0] += 220 * rim * 0.5;
    out[1] += 150 * rim * 0.5;
    out[2] += 90 * rim * 0.5;
    return 1;
  });
  for (const [wx, wy] of win) {
    // the reveal, the lit pane with its glazing bars, the shutters
    ctx.fillStyle = '#1a1424';
    ctx.fillRect(wx - 9, wy - 13, 18, 26);
    const g = ctx.createLinearGradient(0, wy - 11, 0, wy + 11);
    g.addColorStop(0, '#ffb860');
    g.addColorStop(1, '#c86a30');
    ctx.fillStyle = g;
    ctx.fillRect(wx - 7, wy - 11, 14, 22);
    ctx.fillStyle = '#3a2420';
    ctx.fillRect(wx - 0.7, wy - 11, 1.4, 22);
    ctx.fillRect(wx - 7, wy - 1, 14, 1.4);
    for (const sx of [-1, 1]) {
      const shx = wx + sx * 14;
      ctx.fillStyle = '#2a4a58';
      ctx.fillRect(shx - 4.5, wy - 13, 9, 26);
      ctx.fillStyle = rgba('#0a1018', 0.5);
      for (let i = 0; i < 6; i++) ctx.fillRect(shx - 4, wy - 11 + i * 4, 8, 1);
    }
    ctx.fillStyle = '#4a3a3a';
    ctx.fillRect(wx - 11, wy + 13, 22, 3);
    glowAt(ctx, wx, wy, 26, '#ffa050', 0.25);
  }
}

/** A hipped roof face: flat along its ridge, sloping down at both ends to its eave; tiled, its ridge capped. */
function hipRoof(ctx: Ctx, x0: number, x1: number, ridge: number, eave: number, seed: number, far: number, period: number, courses: number): void {
  const hip = (eave - ridge) * 0.9;
  const top = (x: number) => Math.max(ridge, eave - Math.min(x - x0, x1 - x) / hip * (eave - ridge));
  tileFace(ctx, { x0, x1, top, bot: () => eave, period, courses, far, seed });
  ridgeCaps(ctx, x0 + hip, x1 - hip, () => ridge, 9, 4, 0.95);
  // the eave: a dark gutter line, its lip catching the light
  ctx.fillStyle = '#1a1220';
  ctx.fillRect(x0, eave - 1, x1 - x0, 3);
  ctx.fillStyle = rgba('#ffc890', 0.35);
  ctx.fillRect(x0, eave - 1.5, x1 - x0, 0.8);
}

/** The roofs: far rooflines in the sunset haze, a middle row of houses past the near roof's end (their tiled roofs,
 *  chimneys, plaster walls and lit windows), the near roof the foot stands on (its tiled face down past the bottom
 *  edge, its ridge caps, its verge). */
function roofs(ctx: Ctx): void {
  farRoofs(ctx, 214, 30, '#5a4672', 0.8, 0.8);
  farRoofs(ctx, 228, 40, '#3e3058', 0.7, 1);
  // the evening haze between the far roofs and the middle row
  const hz = ctx.createLinearGradient(0, 200, 0, 250);
  hz.addColorStop(0, rgba('#c07a8a', 0));
  hz.addColorStop(0.5, rgba('#c07a8a', 0.28));
  hz.addColorStop(1, rgba('#c07a8a', 0));
  ctx.fillStyle = hz;
  ctx.fillRect(0, 200, W, 50);
  // the middle row: two houses on the right, a third behind the near roof on the left
  wall(ctx, 318, 468, 252, [[352, 276], [432, 276]], 0);
  hipRoof(ctx, 310, 476, 222, 254, 7, 0.3, 10, 6);
  wall(ctx, 462, 570, 262, [[510, 288]], 1);
  hipRoof(ctx, 456, 584, 238, 264, 9, 0.3, 10, 5);
  hipRoof(ctx, -20, 160, 226, 250, 11, 0.4, 9, 5);
  chimney(ctx, 448, 224, 1);
  chimney(ctx, 530, 240, 0.9);
  // the tall gable end just behind the near roof, its face turned from the sun: the dark the foot stands against
  gable(ctx);
  // the foot, behind the near roof's ridge (its face and caps drawn over his base)
  foot(ctx);
  // the near roof: its tiled face from the ridge down past the bottom edge, ending at the verge over the street
  tileFace(ctx, { x0: -4, x1: VERGE_X, top: () => RIDGE_Y, bot: () => H + 2, period: 19, courses: 3, far: 0, seed: 3, fan: 150 });
  dormer(ctx, 238, 262);
  // the verge: the roof's end, a dark barge board, its top lit
  ctx.fillStyle = '#20141a';
  ctx.fillRect(VERGE_X - 3, RIDGE_Y - 2, 6, H - RIDGE_Y + 4);
  ctx.fillStyle = rgba('#ffc27a', 0.75);
  ctx.fillRect(VERGE_X + 2, RIDGE_Y - 2, 1.4, 40);
  ridgeCaps(ctx, -4, VERGE_X + 3, () => RIDGE_Y, 16, 9, 1);
  // a near chimney on the near roof at the left, its pots against the sky
  chimney(ctx, 46, RIDGE_Y - 4, 2.1);
  aerial(ctx, 46, RIDGE_Y - 4 - 30 * 2.1 - 13 * 2.1);
}

/** The gable end. */
const GABLE = { x0: 34, x1: 262, eave: 176, peak: 70, px: 148 };

/** The tall gable end of the house behind the near roof: old plaster in its own shade (the sun is behind it), cool
 *  violet and mottled, darkest low down, a round attic vent under the peak; its barge boards dark, the sun along the
 *  top of the slope towards it, the tiles' ends along both slopes; a thin warm rim down its sunward corner. The foot
 *  reaches up in front of it, so the foot's lit side stands on a dark ground. */
function gable(ctx: Ctx): void {
  const { x0, x1, eave, peak, px } = GABLE;
  const roofY = (x: number) => (x < px ? eave - ((x - x0) / (px - x0)) * (eave - peak) : eave - ((x1 - x) / (x1 - px)) * (eave - peak));
  raster(ctx, x0, peak, x1 - x0, H - peak, (x, y, out) => {
    if (y < roofY(x)) return 0;
    const n = fbm(x * 0.07, y * 0.07);
    let k = 0.3 + n * 0.12 + (vnoise(x * 0.9, y * 0.9) - 0.5) * 0.06;
    // the plaster's patches: a few broad stains and a patched render
    k *= 0.85 + 0.3 * smooth(0.55, 0.75, fbm(x * 0.02 + 9, y * 0.03));
    // the sky's cool light from above, fading down the wall; the eave's shadow under the slopes
    k *= 0.75 + 0.35 * smooth(eave + 60, peak, y);
    k *= 0.5 + 0.5 * smooth(0, 10, y - roofY(x));
    out[0] = 150 * k;
    out[1] = 132 * k;
    out[2] = 210 * k;
    // the sun's warm edge down its sunward corner
    const rim = smooth(x1 - 4, x1, x);
    out[0] += 230 * rim * 0.55;
    out[1] += 150 * rim * 0.55;
    out[2] += 90 * rim * 0.55;
    return 1;
  });
  // the render's hairline cracks, and stone quoins up its sunward corner, their edges caught warm
  ctx.save();
  ctx.strokeStyle = rgba('#0c0814', 0.55);
  ctx.lineWidth = 0.8;
  for (const [cx, cy, n] of [
    [70, 196, 5],
    [222, 150, 4],
    [118, 222, 4],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    let x = cx;
    let y = cy;
    for (let i = 0; i < n; i++) {
      x += (hash(cx, i) - 0.4) * 10;
      y += 4 + hash(cy, i) * 6;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i * 13 + eave - 4 < H; i++) {
    const qy = eave - 4 + i * 13;
    const qw = i % 2 ? 12 : 20;
    ctx.fillStyle = rgba('#3a3250', 0.9);
    ctx.fillRect(x1 - qw, qy, qw, 11.5);
    ctx.fillStyle = rgba('#ffc890', 0.45);
    ctx.fillRect(x1 - qw, qy, qw, 1);
    ctx.fillRect(x1 - 1.2, qy, 1.2, 11.5);
  }
  ctx.restore();
  // the attic vent: a round louvred hole under the peak
  const vy = peak + 34;
  ctx.fillStyle = '#120c1c';
  ctx.beginPath();
  ctx.arc(px, vy, 9, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#5a4a78', 0.8);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = rgba('#3a2e50', 0.9);
  for (let i = -2; i <= 2; i++) ctx.fillRect(px - 7.5, vy + i * 3.2 - 0.6, 15, 1.2);
  // the barge boards and the tiles' ends over them, overhanging the wall
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#140c16';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x0 - 10, eave + 5);
  ctx.lineTo(px, peak - 2);
  ctx.lineTo(x1 + 10, eave + 5);
  ctx.stroke();
  for (const [ax, bx, sgn] of [
    [x0 - 10, px, -1],
    [px, x1 + 10, 1],
  ] as const) {
    const n = Math.round(Math.abs(bx - ax) / 9);
    for (let i = 0; i <= n; i++) {
      const tx = ax + ((bx - ax) * i) / n;
      const ty = (sgn < 0 ? eave + 5 - ((tx - (x0 - 10)) / (px - x0 + 10)) * (eave + 7 - peak) : peak - 2 + ((tx - px) / (x1 + 10 - px)) * (eave + 7 - peak)) - 4;
      const sun = sgn > 0 ? 1 : 0.25;
      ctx.fillStyle = '#3a1e1c';
      ctx.beginPath();
      ctx.ellipse(tx, ty, 4.6, 3, 0, Math.PI, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#ffc890', 0.25 + 0.5 * sun);
      ctx.beginPath();
      ctx.ellipse(tx + 1, ty - 2, 2.6, 1, 0, 0, TAU);
      ctx.fill();
    }
  }
  // the sun along the top of the slope towards it
  ctx.strokeStyle = rgba('#ffcf8a', 0.85);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(px + 2, peak - 9);
  ctx.lineTo(x1 + 12, eave - 2);
  ctx.stroke();
  ctx.restore();
}

/** A dormer on the near roof's face: a little gabled front of plaster with a lit window and a tiled hood, its sides
 *  in shade, its contact on the tiles. */
function dormer(ctx: Ctx, x: number, top: number): void {
  const w = 50;
  // its shadow on the tiles beside it, thrown towards us and left (the sun is behind and right)
  ctx.fillStyle = rgba('#140c18', 0.5);
  ctx.beginPath();
  ctx.moveTo(x - w / 2, top);
  ctx.lineTo(x - w / 2 - 12, top + 10);
  ctx.lineTo(x - w / 2 - 12, H);
  ctx.lineTo(x - w / 2, H);
  ctx.closePath();
  ctx.fill();
  wall(ctx, x - w / 2, x + w / 2, top, [[x, top + 22]], 0.5);
  // the hood: a small gable of tiles over it
  const peak = top - 16;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 5, top + 2);
  ctx.lineTo(x, peak);
  ctx.lineTo(x + w / 2 + 5, top + 2);
  ctx.closePath();
  ctx.clip();
  tileFace(ctx, { x0: x - w / 2 - 5, x1: x + w / 2 + 5, top: () => peak, bot: () => top + 2, period: 8, courses: 3, far: 0.1, seed: 21 });
  ctx.restore();
  // its barge boards: dark, the sunward one lit along its top
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#24161c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 6, top + 3);
  ctx.lineTo(x, peak - 1);
  ctx.lineTo(x + w / 2 + 6, top + 3);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffc890', 0.8);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x + 1, peak - 2.5);
  ctx.lineTo(x + w / 2 + 6, top + 1.5);
  ctx.stroke();
}

/** A TV aerial on a chimney: a mast and its rods, dark against the sky, the sun along their right edges. */
function aerial(ctx: Ctx, x: number, y: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1a1220';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 6);
  ctx.lineTo(x + 6, y - 44);
  for (let i = 0; i < 5; i++) {
    const yy = y - 40 + i * 6;
    const hw = 16 - i * 2.4;
    ctx.moveTo(x + 6 - hw, yy);
    ctx.lineTo(x + 6 + hw, yy);
  }
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffd090', 0.55);
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(x + 6.8, y + 6);
  ctx.lineTo(x + 6.8, y - 44);
  ctx.stroke();
  ctx.restore();
}

/** A brick chimney stack with two clay pots, its face in shade, its sunward edge rimmed. */
function chimney(ctx: Ctx, x: number, base: number, s: number): void {
  const w = 22 * s;
  const h = 30 * s;
  raster(ctx, x - w / 2, base - h, w, h, (px, py, out) => {
    const row = Math.floor((py - (base - h)) / (3.4 * s));
    const bx = (px - (x - w / 2) + (row % 2) * 4 * s) / (8 * s);
    const mortar = (py - (base - h)) / (3.4 * s) - row < 0.18 || bx - Math.floor(bx) < 0.08;
    const brick = 0.85 + hash(Math.floor(bx), row) * 0.3;
    const u = (px - (x - w / 2)) / w;
    const k = (mortar ? 0.2 : 0.3 * brick) * (0.8 + u * 0.3);
    const rim = smooth(0.82, 1, u);
    out[0] = 170 * k + 255 * rim * 0.75;
    out[1] = 90 * k + 180 * rim * 0.75;
    out[2] = 80 * k + 100 * rim * 0.75 + 14;
    return 1;
  });
  // the capping and the pots
  ctx.fillStyle = '#3a2a2e';
  ctx.fillRect(x - w / 2 - 2 * s, base - h - 3 * s, w + 4 * s, 3.5 * s);
  for (const dx of [-5, 5]) {
    const px = x + dx * s;
    const pg = ctx.createLinearGradient(px - 3.5 * s, 0, px + 3.5 * s, 0);
    pg.addColorStop(0, '#5a2a1e');
    pg.addColorStop(0.7, '#8a4028');
    pg.addColorStop(1, '#ffb070');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(px - 3.4 * s, base - h - 3 * s);
    ctx.lineTo(px - 2.6 * s, base - h - 12 * s);
    ctx.lineTo(px + 2.6 * s, base - h - 12 * s);
    ctx.lineTo(px + 3.4 * s, base - h - 3 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a1410';
    ctx.fillRect(px - 3.2 * s, base - h - 13.4 * s, 6.4 * s, 1.8 * s);
  }
  ctx.fillStyle = rgba('#ffd090', 0.8);
  ctx.fillRect(x + w / 2 + 1 * s, base - h - 3 * s, 1, 3.5 * s);
}

// ——— the pizza and the bubble ———

/** The pizza riding in the bubble, tilted a little, lit from behind by the sun: its near side in the sky's cool light,
 *  its crust's edge towards the sun rimmed gold. */
function pizza(ctx: Ctx): void {
  const box = { x: B.x - 86, y: B.y - 40, w: 172, h: 112 };
  L.lit(ctx, box, (c) => pizzaSolid(c, 'pepperoni', B.x - 2, B.y + 12, 150, 0.46, { rot: -0.08, thick: 0.09, under: '#ff9a50', underA: 0.45 }), { rim: 1, rimW: 3.5, shadeK: 1.35, a: 1 });
}

/** The film's thickness (nm) at a point on the bubble's face (nx, ny in −1…1): thin at the top (a dark spot), thicker
 *  draining to the bottom, swirled. */
function thickness(nx: number, ny: number): number {
  const wx = nx * 2.2 + 0.9 * Math.sin(ny * 3.4 + nx * 1.7);
  const wy = ny * 2.2 + 0.9 * Math.cos(nx * 2.9 - ny * 1.3);
  const sw = fbm(wx + 3, wy + 7);
  return 150 + 520 * ((0.5 + 0.5 * ny) ** 0.9) + 520 * (sw - 0.5);
}

/** A thin soap film's reflectance at one wavelength (nm): sin² of its phase. */
const film = (d: number, cosT: number, lam: number): number => {
  const s = Math.sin((TAU * 1.33 * d * cosT) / lam);
  return s * s;
};

const SUN_DIR = (() => {
  const v = [0.28, -0.1, 0.96];
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
})();

/** The bubble's film: light only (it adds over what's behind it). The sky mirrored in it through its interference
 *  colours, brighter to its rim, the sun's light scattering through it on the side nearest the sun, a window highlight,
 *  a thin bright rim. */
function bubbleFilm(ctx: Ctx, cx: number, cy: number, R: number, gain = 1): void {
  const pad = 6;
  const sunS = [(SUN.x - cx) / R, (SUN.y - cy) / R];
  raster(ctx, cx - R - pad, cy - R - pad, (R + pad) * 2, (R + pad) * 2, (x, y, out) => {
    const nx = (x - cx) / R;
    const ny = (y - cy) / R;
    const rr = nx * nx + ny * ny;
    if (rr > 1.0) {
      // a faint halo just outside its rim on the sun's side
      const d = Math.sqrt(rr) - 1;
      if (d > pad / R) return 0;
      const sd = Math.hypot(nx - sunS[0], ny - sunS[1]);
      const h = Math.exp(-d * R * 0.5) * Math.exp(-((sd / 0.7) ** 2)) * 0.5 * gain;
      out[0] = 255 * h;
      out[1] = 220 * h;
      out[2] = 170 * h;
      return h > 0.004 ? 1 : 0;
    }
    const nz = Math.sqrt(1 - rr);
    const r = Math.sqrt(rr);
    const cosT = Math.sqrt(1 - (rr / (1.33 * 1.33)));
    const d = thickness(nx, ny);
    let ir = film(d, cosT, 640);
    let ig = film(d, cosT, 535);
    let ib = film(d, cosT, 455);
    // (a touch more saturated, as a cartoon film)
    const m = (ir + ig + ib) / 3;
    ir = sat(m + (ir - m) * 1.75);
    ig = sat(m + (ig - m) * 1.75);
    ib = sat(m + (ib - m) * 1.75);
    // the reflected ray (x right, y down, z away from us): what the film mirrors
    const rx = 2 * nz * nx;
    const ry = 2 * nz * ny;
    const rz = 2 * nz * nz - 1;
    // the sky: the warm horizon round its sides, the dusk overhead, dark roofs below
    let env: number;
    let er: number;
    let eg: number;
    let eb: number;
    if (ry < 0.08) {
      const up = sat(-ry);
      env = 0.95 - up * 0.55;
      er = 1 - up * 0.45;
      eg = 0.72 - up * 0.2;
      eb = 0.55 + up * 0.35;
    } else {
      env = 0.22;
      er = 0.7;
      eg = 0.45;
      eb = 0.5;
    }
    // the sun mirrored on the far side (the rays going away from us, towards it)
    const sd = rx * SUN_DIR[0] + ry * SUN_DIR[1] + rz * SUN_DIR[2];
    env += Math.max(0, sd) ** 8 * 0.7;
    // the film's reflectance: weak face-on, strong to the rim
    const F = 0.05 + 0.95 * (1 - nz) ** 1.9;
    // (face-on it mirrors the dusk behind us, darker than the sunset ahead)
    env *= 0.4 + 0.6 * sat((rz + 1) / 1.3);
    // the sun's light through the film near it: forward scatter, in the film's colours
    const sdist = Math.hypot(nx - sunS[0], ny - sunS[1]);
    const fwd = Math.exp(-((sdist / 0.7) ** 2)) * (0.3 + 0.7 * r ** 2) * 0.62;
    let cr = ir * (F * env * er * 1.9 + fwd) + 0.03;
    let cg = ig * (F * env * eg * 1.9 + fwd * 0.92) + 0.03;
    let cb = ib * (F * env * eb * 1.9 + fwd * 0.8) + 0.04;
    // a few vivid swirl lines where the bands crowd together
    // the highlight: a soft crescent along the rim up and to the left (the sky behind us), and a bright dot inside it
    const ang = Math.atan2(ny, nx);
    const da = Math.atan2(Math.sin(ang + 2.3), Math.cos(ang + 2.3));
    const win = smooth(0.62, 0.74, r) * smooth(0.93, 0.85, r) * smooth(0.62, 0.2, Math.abs(da)) * 0.75 + Math.exp(-((Math.hypot(nx + 0.38, ny + 0.5) / 0.09) ** 2)) * 0.95;
    // a small bright catch-light low on the right, the sun's own
    const catchL = Math.exp(-((Math.hypot(nx - 0.5, ny - 0.56) / 0.07) ** 2)) * 0.9;
    // the rim: a thin bright line, rainbow-tinted
    const rim = smooth(0.94, 0.995, r) * (1 - smooth(0.995, 1.0, r) * 0.3);
    cr += win * 0.95 + catchL + rim * (0.35 + ir * 0.5);
    cg += win * 0.93 + catchL * 0.95 + rim * (0.32 + ig * 0.5);
    cb += win * 0.9 + catchL * 0.85 + rim * (0.35 + ib * 0.5);
    out[0] = cr * 255 * gain;
    out[1] = cg * 255 * gain;
    out[2] = cb * 255 * gain;
    return 1;
  });
}

/** The bubble's sprite box (card units). */
const BUB_PAD = 8;
const BUB_BOX = { x: B.x - B.r - BUB_PAD, y: B.y - B.r - BUB_PAD, w: (B.r + BUB_PAD) * 2, h: (B.r + BUB_PAD) * 2 };

/** The point on the bubble's skin nearest his toes. */
const SHIELD: [number, number] = [B.x - B.r * 0.97, B.y + B.r * 0.25];

/** Two little bubbles trailing the big one down and left. */
const SMALL: [number, number, number][] = [
  [276, 222, 10],
  [296, 242, 5.5],
  [470, 70, 9],
  [492, 46, 5],
];

// ——— the foot ———

/** The foot's light, in its own frame (it is drawn turned over, toes up, so its lower left is the picture's upper
 *  right): the sky's and the warm roofs' light on its front, the sun behind to the right rimming its right side gold, a
 *  cool rim from the dusk on its left. */
const SUNSET: FootLight = {
  key: { from: [-0.35, 0.6], lit: '#ffe4c8', shade: '#463870' },
  wash: '#f8e0d4',
  rims: [
    { from: [-0.95, 0.2], col: '#ffd890', a: 1, w: 6 },
    { from: [0.85, 0.35], col: '#a8b4ff', a: 0.7, w: 3 },
  ],
};

/** The creases between his toes (x, y at the top of each, length) and a glint on each toe's sunward shoulder (x, y, r),
 *  from his toes' places as drawn (card units off the foot's x and the ridge). */
const CREASES: [number, number, number][] = (
  [
    [-33, -111, 22],
    [-8, -99, 20],
    [12, -84, 18],
    [29, -69, 14],
  ] as const
).map(([x, y, l]) => [FOOT.x + x, RIDGE_Y + y, l]);
/** A nail on each toe (x, y at its middle, the toe's radius), just inside its tip. */
const NAILS: [number, number, number][] = (
  [
    [-44, -117, 12],
    [-18, -101, 9],
    [4, -93, 8.5],
    [22, -77, 7.5],
    [37, -64, 6.5],
  ] as const
).map(([x, y, r]) => [FOOT.x + x, RIDGE_Y + y, r]);
const GLINTS: [number, number, number][] = (
  [
    [-42, -124, 5],
    [-15, -108, 4],
    [6, -99, 4],
    [24, -83, 3.5],
    [40, -69, 3],
  ] as const
).map(([x, y, r]) => [FOOT.x + x, RIDGE_Y + y, r]);

/** How much of the foot shows over the ridge (card units, from its toes' tips down). */
const SHOW = 100;

/** The foot: the game's Barefoot Bob reaching up from behind the near roof's ridge, toes first, spread and straining
 *  after the bubble, his leg hidden behind the roof. Drawn on its own canvas so its shading stays on the skin: the
 *  front's warm light, a crease between each toe, a glint on each, dark where the ridge hides him. */
function foot(ctx: Ctx): void {
  // (at 2 texels a unit whatever the card's own resolution, so the nails and creases stay crisp at card size)
  const k = 2;
  const f = litFoot('bob', pose({ curl: -0.6, wiggle: [0.7, -0.4, 0.5, -0.5, 0.8] }), FOOT.w, { leg: 40, light: SUNSET, res: k });
  const tipY = RIDGE_Y - SHOW;
  const ox = FOOT.x - FOOT.w;
  const [cv, fg] = makeCanvas(FOOT.w * 2 * k, (RIDGE_Y + 4) * k);
  fg.setTransform(k, 0, 0, k, -ox * k, 0);
  // (turned over about the sole's line: the toes up, the rest of him down behind the roof)
  drawLitFoot(fg, f, { tilt: Math.PI + FOOT.tilt, sx: 1, sy: 1, lift: 0 }, FOOT.x, tipY, FOOT.w);
  fg.globalCompositeOperation = 'source-atop';
  // the front's light: warm on the upper right towards the bubble and the sun, falling off to the lower left (the
  // terminator below makes the split)
  const dg = fg.createLinearGradient(FOOT.x + 50, tipY + 10, FOOT.x - 50, RIDGE_Y - 20);
  dg.addColorStop(0, rgba('#ffe4b4', 0.45));
  dg.addColorStop(0.5, rgba('#ffffff', 0));
  dg.addColorStop(1, rgba('#2a1e58', 0.4));
  fg.fillStyle = dg;
  fg.fillRect(ox, 0, FOOT.w * 2, RIDGE_Y + 4);
  // a warmer skin in the roofs' bounce, the toes' tips catching the sky
  fg.fillStyle = rgba('#d0663a', 0.22);
  fg.fillRect(ox, 0, FOOT.w * 2, RIDGE_Y + 4);
  // the creases between his toes, running down into the foot, deep at the gap and fading
  for (const [x, y, len] of CREASES) {
    const cg = fg.createLinearGradient(x, y, x - 0.42 * len * 1.3, y + len * 1.3);
    cg.addColorStop(0, rgba('#1a0610', 1));
    cg.addColorStop(0.6, rgba('#3a1418', 0.7));
    cg.addColorStop(1, rgba('#3a1418', 0));
    fg.strokeStyle = cg;
    fg.lineWidth = 2.8;
    fg.beginPath();
    fg.moveTo(x, y);
    fg.quadraticCurveTo(x - 0.15 * len, y + len * 0.65, x - 0.42 * len * 1.3, y + len * 1.3);
    fg.stroke();
  }
  // a nail on each toe, over its tip towards us: pale, glossy, a darker cuticle line round its root
  for (const [x, y, r] of NAILS) {
    fg.save();
    fg.translate(x, y);
    fg.rotate(FOOT.tilt);
    const ng = fg.createLinearGradient(0, -r * 0.5, 0, r * 0.5);
    ng.addColorStop(0, '#ffd2c0');
    ng.addColorStop(1, '#d88874');
    fg.fillStyle = ng;
    fg.beginPath();
    fg.ellipse(0, 0, r * 0.62, r * 0.5, 0, 0, TAU);
    fg.fill();
    fg.strokeStyle = rgba('#5a2228', 0.9);
    fg.lineWidth = 0.8;
    fg.beginPath();
    fg.ellipse(0, 0, r * 0.62, r * 0.5, 0, 0.1, Math.PI - 0.1);
    fg.stroke();
    fg.fillStyle = rgba('#ffffff', 0.85);
    fg.beginPath();
    fg.ellipse(r * 0.22, -r * 0.18, r * 0.2, r * 0.1, -0.4, 0, TAU);
    fg.fill();
    fg.restore();
  }
  // a glint on each toe's sunward shoulder
  for (const [x, y, r] of GLINTS) {
    glowFast(fg, x, y, r * 1.8, '#ffe0a8', 0.6);
    fg.fillStyle = rgba('#ffffff', 0.95);
    fg.beginPath();
    fg.ellipse(x, y, r * 0.35, r * 0.6, 0.5, 0, TAU);
    fg.fill();
  }
  // dark where the ridge closes over him
  const bg = fg.createLinearGradient(0, RIDGE_Y - 18, 0, RIDGE_Y - 7);
  bg.addColorStop(0, rgba('#1a1030', 0));
  bg.addColorStop(0.55, rgba('#1a1030', 0.6));
  bg.addColorStop(1, rgba('#0a0410', 0.97));
  fg.fillStyle = bg;
  fg.fillRect(ox, RIDGE_Y - 18, FOOT.w * 2, 22);
  fg.setTransform(1, 0, 0, 1, 0, 0);
  // the hard terminator: his far side (left, away from the bubble and the sun) a flat cool violet
  terminatorOn(cv, { far: 'left', at: 0.55, soft: 0.06, depth: 0.64, shade: [0.4, 0.36, 0.8], lift: 0.22 });
  // the sun's rim, thick and gold, down his sunward edge (the toes' upper right sides): his silhouette with a copy of
  // itself, shifted away from the sun, cut out of it, leaving a crescent along that edge
  const [e, ex] = makeCanvas(cv.width, cv.height);
  ex.drawImage(cv, 0, 0);
  ex.globalCompositeOperation = 'destination-out';
  ex.drawImage(cv, -4.2 * k, 2.4 * k);
  ex.globalCompositeOperation = 'source-in';
  const eg = ex.createLinearGradient(0, (RIDGE_Y - 20) * k, 0, tipY * k);
  eg.addColorStop(0, rgba('#ffb060', 0.6));
  eg.addColorStop(1, '#fff0c0');
  ex.fillStyle = eg;
  ex.fillRect(0, 0, e.width, e.height);
  fg.globalCompositeOperation = 'lighter';
  fg.filter = `blur(${(0.6 * k).toFixed(2)}px)`;
  fg.drawImage(e, 0, 0);
  fg.filter = 'none';
  // and the dusk's cool rim down his far side, against the dark gable
  ex.globalCompositeOperation = 'source-over';
  ex.clearRect(0, 0, e.width, e.height);
  ex.drawImage(cv, 0, 0);
  ex.globalCompositeOperation = 'destination-out';
  ex.drawImage(cv, 2.2 * k, 0.6 * k);
  ex.globalCompositeOperation = 'source-in';
  ex.fillStyle = rgba('#c4bcff', 0.95);
  ex.fillRect(0, 0, e.width, e.height);
  fg.globalCompositeOperation = 'source-atop';
  fg.drawImage(e, 0, 0);
  fg.globalCompositeOperation = 'source-over';
  e.width = e.height = 0;
  // his ink line, as the game draws its feet
  ctx.save();
  ctx.filter = 'drop-shadow(0px 0px 0.7px #160a18) drop-shadow(0px 0px 0.7px #160a18)';
  ctx.drawImage(cv, ox, 0, cv.width / k, cv.height / k);
  ctx.restore();
  cv.width = cv.height = 0;
  // straining: effort strokes off his toes, towards the bubble
  ctx.save();
  ctx.strokeStyle = rgba('#fff0d8', 0.75);
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (const [x, y, a] of [
    [FOOT.x + 30, tipY - 4, -0.9],
    [FOOT.x + 40, tipY + 6, -0.55],
    [FOOT.x + 46, tipY + 18, -0.25],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10);
    ctx.stroke();
  }
  ctx.restore();
}

function world(ctx: Ctx): void {
  sky(ctx);
  roofs(ctx);
  L.surround(ctx, 0.55);
  L.bloom(ctx, 0.16, 50);
  // the bubble's lower inside: the dark roofs mirrored in its bottom, a soft shadow under the pizza, so it sits in a
  // sphere and not on a disc
  ctx.save();
  ctx.beginPath();
  ctx.arc(B.x, B.y, B.r - 1, 0, TAU);
  ctx.clip();
  const lo = ctx.createRadialGradient(B.x - 10, B.y - 30, B.r * 0.7, B.x, B.y - 10, B.r * 1.18);
  lo.addColorStop(0, rgba('#1a1030', 0));
  lo.addColorStop(1, rgba('#1a1030', 0.5));
  ctx.fillStyle = lo;
  ctx.fillRect(B.x - B.r, B.y, B.r * 2, B.r);
  ctx.filter = 'blur(6px)';
  ctx.fillStyle = rgba('#1a0c20', 0.35);
  ctx.beginPath();
  ctx.ellipse(B.x + 4, B.y + 58, 58, 10, -0.08, 0, TAU);
  ctx.fill();
  ctx.restore();
  pizza(ctx);
  // the pizza mirrored faintly in the bubble's lower skin, upside down
  ctx.save();
  ctx.beginPath();
  ctx.arc(B.x, B.y, B.r - 2, 0, TAU);
  ctx.clip();
  ctx.globalAlpha = 0.16;
  ctx.translate(0, B.y + B.r * 0.74);
  ctx.scale(0.8, -0.35);
  ctx.translate(-B.x * 0.25, -(B.y + 14));
  pizzaSolid(ctx, 'pepperoni', B.x * 1.25, B.y + 14, 138, 0.46, { rot: -0.08, thick: 0.08 });
  ctx.restore();
  // (the shield's rings and the little bubbles are the still-only 'smalls' sprite: live they ripple and drift)
}

/** The still's shield rings by his toes and its little bubbles (live: bubbleAmbient). Light that adds. */
function smalls(ctx: Ctx): void {
  // where his toes strain nearest the bubble its skin shimmers and rings: the shield holding him off
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const [sx, sy] = SHIELD;
  for (const [rr, col, a] of [
    [9, '#fff0b0', 0.95],
    [16, '#a8e0ff', 0.7],
    [24, '#ff9ad8', 0.55],
  ] as const) {
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(sx, sy, rr, -1.6, 1.1);
    ctx.stroke();
  }
  ctx.restore();
  twinkle(ctx, sx - 2, sy, 12, 0.95, 0.3);
  // the little bubbles, painted with the big one's film
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, r] of SMALL) bubbleFilm(ctx, x, y, r, 0.9);
  ctx.restore();
}

/** The still-only sprite's box: the shield's rings and the little bubbles. */
const SMALLS_BOX = { x: 200, y: 30, w: 310, h: 232 };

export const BUBBLEWRAP_CARD: CardSceneSpec = {
  id: 'bubblewrap',
  frame: 'window',
  motion: 'idle',
  focus: { x: 306, y: 150, r: 130 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    // the shield's rings and the little bubbles as the still holds them (live they ripple out and drift up)
    { id: 'smalls', motion: 'sprite', stillOnly: true, blend: 'lighter', box: SMALLS_BOX, draw: (ctx) => smalls(ctx) },
    { id: 'bubble', motion: 'sprite', box: BUB_BOX, blend: 'lighter', draw: (ctx) => bubbleFilm(ctx, B.x, B.y, B.r) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.18 }),
  shade: L.shade({ w: W, h: H }, 0.42, 0.32),
};

// ——— the ambient: the film alive all loop ———

/** Apply a sprite's placing (its pivot, offset, turn and scale) to the context, so what's drawn next rides it. */
function onSprite(ctx: Ctx, sp: CardSprite): void {
  ctx.translate(sp.pivot[0] + sp.x, sp.pivot[1] + sp.y);
  ctx.rotate(sp.rotation);
  ctx.scale(sp.scaleX, sp.scaleY);
  ctx.translate(-sp.pivot[0], -sp.pivot[1]);
}

/** The film's swirling colour bands: each an arc round the bubble at its own radius (a share of B.r), width, length
 *  (radians), turns a loop (signed) and colour. */
const SWIRLS: { r: number; w: number; len: number; n: number; ph: number; col: string }[] = [
  { r: 0.9, w: 10, len: 1.6, n: 1, ph: 0.0, col: '#ff6ad0' },
  { r: 0.84, w: 12, len: 1.3, n: -1, ph: 0.35, col: '#60e0ff' },
  { r: 0.93, w: 7, len: 1.1, n: 2, ph: 0.6, col: '#a0ff80' },
  { r: 0.78, w: 13, len: 1.0, n: -2, ph: 0.15, col: '#ffd060' },
  { r: 0.88, w: 9, len: 1.4, n: 1, ph: 0.8, col: '#b080ff' },
];

/** The little bubbles drifting up the dusk on the right (each crossing once a loop, swaying, its own size), and the two
 *  trailing the big one bobbing where they are. */
const DRIFT = [
  { x: 470, r: 8, ph: 0.0, sway: 9 },
  { x: 508, r: 6, ph: 0.33, sway: 6 },
  { x: 462, r: 7, ph: 0.66, sway: 7 },
];

/** A little soap bubble at (x, y), radius r: a faint skin, a rainbow rim turning (`turn`), a window glint. Light. */
function littleBubble(ctx: Ctx, x: number, y: number, r: number, turn: number, a: number): void {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a;
  const fill = ctx.createRadialGradient(x, y, r * 0.5, x, y, r);
  fill.addColorStop(0, rgba('#ffe0f0', 0.02));
  fill.addColorStop(1, rgba('#ffe0c0', 0.22));
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  const cg = ctx.createConicGradient(turn, x, y);
  cg.addColorStop(0, rgba('#ff70c0', 0.8));
  cg.addColorStop(0.25, rgba('#ffd070', 0.7));
  cg.addColorStop(0.5, rgba('#70e0ff', 0.8));
  cg.addColorStop(0.75, rgba('#a0ff90', 0.6));
  cg.addColorStop(1, rgba('#ff70c0', 0.8));
  ctx.strokeStyle = cg;
  ctx.lineWidth = Math.max(0.9, r * 0.16);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.94, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.85);
  ctx.beginPath();
  ctx.ellipse(x - r * 0.38, y - r * 0.42, r * 0.2, r * 0.12, -0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The ambient (all loop, under the beat): colour swirling round the big bubble's film, bands of it sliding round
 *  under its skin each its own way (riding its wobble); the shield's rings rippling out from where his toes strain
 *  nearest; the little bubbles trailing it bobbing, and more drifting up the dusk on the right. Whole cycles a loop. */
function bubbleAmbient(k: CardLive): RareAmbient {
  const bub = k.sprite('bubble');
  const swirls = k.calm ? SWIRLS.slice(0, 3) : SWIRLS;
  return {
    draw(ctx, p) {
      // the swirl: under the skin, faded towards the middle so the pizza stays clear
      ctx.save();
      onSprite(ctx, bub);
      ctx.beginPath();
      ctx.arc(B.x, B.y, B.r - 1.5, 0, TAU);
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      for (const sw of swirls) {
        const a0 = TAU * (sw.n * p + sw.ph) + 0.25 * Math.sin(TAU * (2 * p + sw.ph));
        const cg = ctx.createConicGradient(a0, B.x, B.y);
        const f = sw.len / TAU;
        cg.addColorStop(0, rgba(sw.col, 0));
        cg.addColorStop(f * 0.5, rgba(sw.col, 0.27));
        cg.addColorStop(f, rgba(sw.col, 0));
        cg.addColorStop(1, rgba(sw.col, 0));
        ctx.strokeStyle = cg;
        ctx.lineWidth = sw.w;
        ctx.beginPath();
        ctx.arc(B.x, B.y, B.r * (sw.r + 0.03 * Math.sin(TAU * (3 * p + sw.ph))), 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
      // the shield's rings rippling out from his toes' nearest point, three at a time
      const [sx, sy] = SHIELD;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = 1.9;
      const cols = ['#fff0b0', '#a8e0ff', '#ff9ad8'];
      for (let i = 0; i < 3; i++) {
        const q = (i / 3 + 2 * p) % 1;
        const rr = 6 + q * 22;
        const a = 0.95 * Math.min(1, q / 0.15) * (1 - q) ** 1.2;
        ctx.strokeStyle = rgba(cols[(i + Math.floor(2 * p + i / 3)) % 3], a);
        ctx.beginPath();
        ctx.arc(sx, sy, rr, -1.6, 1.1);
        ctx.stroke();
      }
      ctx.restore();
      twinkle(ctx, sx - 2, sy, 10 + 3 * Math.sin(TAU * 4 * p), 0.85 + 0.15 * Math.sin(TAU * 4 * p), 0.3 + 0.2 * Math.sin(TAU * p));
      // the two trailing the big one, bobbing
      SMALL.slice(0, 2).forEach(([x, y, r], i) => {
        littleBubble(ctx, x + Math.sin(TAU * (p + i * 0.4)) * 2, y + Math.sin(TAU * (2 * p + i * 0.3)) * 2.5, r, TAU * (p + i * 0.5), 0.9);
      });
      // the ones drifting up the dusk on the right: in at the roofs, out at the top
      for (const d of DRIFT) {
        const q = (d.ph + p) % 1;
        const y = 182 - q * 202;
        const x = d.x + Math.sin(TAU * (2 * p + d.ph)) * d.sway;
        const a = Math.min(1, q / 0.15, (1 - q) / 0.15);
        littleBubble(ctx, x, y, d.r, TAU * (-p + d.ph), a);
      }
    },
  };
}

registerCardScene(
  BUBBLEWRAP_CARD,
  rareLive({
    loop: 5,
    at: 1.2,
    dur: 2,
    sprites: { bubble: 1 },
    ambient: bubbleAmbient,
    setup(k) {
      const s = k.sprite('bubble');
      return {
        beat(u) {
          // a soft wobble: squashed and stretched, ringing down, a little lift
          squash(s, spring(u, 5, 0.1), 0.1);
          s.y = -4 * bump(u, 0.3);
        },
        draw(ctx, u) {
          // the window highlight glints as it wobbles
          const g = bump(u, 0.25);
          twinkle(ctx, B.x - 48, B.y - 58, 16 * g, g, u * 2);
          glowFast(ctx, B.x + 54, B.y + 62, 36, '#ffd8a0', 0.25 * g);
        },
      };
    },
  }),
);
