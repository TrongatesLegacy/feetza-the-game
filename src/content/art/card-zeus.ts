// Bolt from the Blue's card (Legendary: full art, layered, tilting). The concept gate's pick (run 5, "the mirror
// lake"): a mountain lake on a flawless day, not a cloud anywhere, the water so still it's a mirror: the peaks, the
// blue sky and a line of feet standing on stepping stones across it, each with its double upside down beneath it.
// Out of the clear blue, a bolt: it comes down on the toughest of them (Troll Feet, the nearest, the biggest) and
// meets its own reflection coming up out of the lake, so the strike is doubled; then it leaps stone to stone along the
// line (six struck: the topping's chain), each arc and its reflection, each foot jolted rigid; rings spread from every
// stone and break the mirror into wobbling bands, and the lake slowly settles back to glass.
//
// Far to near: the clear sky (1), the peaks and the far shore (0.8), the lake: the sky and the peaks reflected (0.6),
// the stones and feet with their reflections (0.45 … 0.3), the bolts (0.2). Live, the top drawing plays the water (its
// reflection in rows, slid by the ripples), the stones, the feet and their reflections, the bolts and the flash.
// Reduced motion: the still (the strike, the whole chain at once, its reflection in the glass).
//
// One loop, 5 s: glass; a pinprick flicker high in the blue; the strike and its reflection; the chain along the
// stones; the rings and the broken mirror; glass again.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { billows, bolt, strike } from '../../art/scene/fx';
import { SPLIT, glowFast } from '../../art/scene/kit';
import { type RippleSource, reflect, rippleField } from '../../art/scene/mirror';
import { crag, skyLight, wideSky } from '../../art/scene/world';
import { rimLit } from '../../art/scene/burn';
import { STANCES, drawFigure } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { H, W } from './cardSky';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('zeus');

/** The far shore's waterline: the lake from it down to the card's foot. */
const SHORE = 176;
const SKY = { horizon: SHORE, kind: 'clear' as const, light: [0.12, -0.9] as [number, number] };
const LT = skyLight({ x: 0, y: 0, w: W, h: SHORE }, SKY);
const LOOP = 5;
/** Look.Zap blue: the in-play bolt's colours, bluer. */
const BLUE = { glow: '#4c7af0', body: '#d0e2ff', core: '#ffffff' };

// ——— the stepping stones and the feet on them ———

interface Wader {
  id: string;
  /** Where the foot stands (its sole's contact on its stone) and its width. */
  x: number;
  y: number;
  w: number;
  /** Its turn in the chain (0: struck first). */
  n: number;
}
/** The line of stepping stones across the lake: the nearest (the troll) left of the middle, the rest going away to the
 *  right and curling back into the distance, each smaller. */
const WADERS: Wader[] = [
  { id: 'troll', x: 222, y: 270, w: 126, n: 0 },
  { id: 'bob', x: 392, y: 238, w: 74, n: 1 },
  { id: 'tina', x: 502, y: 212, w: 52, n: 2 },
  { id: 'harold', x: 428, y: 197, w: 40, n: 3 },
  { id: 'patty', x: 352, y: 189, w: 31, n: 4 },
  { id: 'baby', x: 300, y: 183, w: 25, n: 5 },
];
/** Where the bolt and the arcs land on each (its instep). */
const hitOf = (f: Wader): [number, number] => [f.x - f.w * 0.05, f.y - f.w * 0.62];
/** Each one's sprite box: the foot, its leg fading up into the air (the leg runs on past the box's top, so the fade has
 *  no edge in it), its stone under it. */
const boxOf = (f: Wader) => {
  const y = Math.round(f.y - f.w * 1.7);
  return { x: Math.round(f.x - f.w * 0.95), y, w: Math.round(f.w * 1.9), h: Math.round(f.y + f.w * 0.34 - y) };
};
/** Each stone's top (the foot stands on it) and its waterline below. */
const stoneLine = (f: Wader) => f.y + f.w * 0.22;

/** The stone a foot stands on: a flat slab of grey granite proud of the water, its top lit by the high sun, its wet
 *  sides dark, a line of wet along the water. */
function stone(ctx: Ctx, r: () => number, f: Wader): void {
  const rx = f.w * 0.78;
  const top = f.y - f.w * 0.04;
  const wl = stoneLine(f);
  const pts: [number, number][] = [];
  // (its top face's rim, an irregular oval in perspective, then down its sides to the water)
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (i / 12) * Math.PI;
    const k = 1 + (r() - 0.5) * 0.12;
    pts.push([f.x + Math.cos(a) * rx * k, top + Math.sin(a) * rx * 0.2 * k]);
  }
  pts.push([f.x + rx * 1.02, wl - 2], [f.x + rx * 0.5, wl + 1], [f.x - rx * 0.4, wl + 1.5], [f.x - rx * 1.02, wl - 1]);
  crag(ctx, rng(f.x * 7 + 3), pts, { col: '#8a8f96', light: [-0.4, -1], lightCol: LT.col, wet: 0.5, facet: f.w * 0.22, edgeX: f.x + rx * 0.35 });
  // (its top face lit: a flat plane facing the sky)
  ctx.save();
  const g = ctx.createLinearGradient(0, top - rx * 0.2, 0, top + rx * 0.2);
  g.addColorStop(0, rgba('#e8eef4', 0.35));
  g.addColorStop(1, rgba('#e8eef4', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(f.x, top, rx * 0.95, rx * 0.19, 0, 0, Math.PI * 2);
  ctx.fill();
  // (wet where it meets the water: a dark band, a glint on its lip)
  ctx.fillStyle = rgba('#1a2430', 0.45);
  ctx.beginPath();
  ctx.ellipse(f.x, wl - 1, rx * 1.0, 3 + f.w * 0.02, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Each foot and its stone, painted apart for their sprites: the roster's own foot in the high sun (a warm key from the
 *  top left, the clear sky's blue in its shade and along its far edge), its shadows on its stone. */
/** (Live, the sprites' own decoded images: no copies.) */
type Img = CanvasImageSource & { width: number; height: number };
const waderCache = C.map<string, Img>();
const stoneCache = C.map<string, Img>();
/** A foot's stone on a canvas of its sprite box, with the foot's shadows on it. */
function stoneImg(f: Wader): Img {
  const got = stoneCache.get(f.id);
  if (got) return got;
  const b = boxOf(f);
  const [c, x] = makeCanvas(b.w, b.h);
  x.translate(-b.x, -b.y);
  stone(x, rng(f.n * 13 + 5), f);
  // the contact shadow
  const g = x.createRadialGradient(f.x + f.w * 0.06, f.y, 0, f.x + f.w * 0.06, f.y, f.w * 0.5);
  g.addColorStop(0, 'rgba(10,16,28,0.55)');
  g.addColorStop(1, 'rgba(10,16,28,0)');
  x.fillStyle = g;
  x.save();
  x.translate(f.x + f.w * 0.06, f.y);
  x.scale(1, 0.16);
  x.translate(-(f.x + f.w * 0.06), -f.y);
  x.fillRect(f.x - f.w, f.y - f.w, f.w * 2, f.w * 2);
  x.restore();
  // (and his shadow cast down to the right across the stone's top by the high sun on his left)
  const cs = x.createRadialGradient(f.x + f.w * 0.38, f.y + f.w * 0.04, 0, f.x + f.w * 0.38, f.y + f.w * 0.04, f.w * 0.55);
  cs.addColorStop(0, 'rgba(14,22,40,0.4)');
  cs.addColorStop(1, 'rgba(14,22,40,0)');
  x.fillStyle = cs;
  x.save();
  x.translate(f.x + f.w * 0.38, f.y + f.w * 0.04);
  x.scale(1, 0.2);
  x.translate(-(f.x + f.w * 0.38), -(f.y + f.w * 0.04));
  x.fillRect(f.x - f.w, f.y - f.w, f.w * 2.5, f.w * 2);
  x.restore();
  stoneCache.set(f.id, c);
  return c;
}

/** The foot alone on a canvas of its sprite box (it jumps off its stone when it's struck). */
function waderImg(f: Wader): Img {
  const got = waderCache.get(f.id);
  if (got) return got;
  const b = boxOf(f);
  const [fc, fx] = makeCanvas(b.w, b.h);
  fx.translate(-b.x, -b.y);
  drawFigure(fx, f.id, STANCES.rest, f.x, f.y, f.w, { leg: f.y + 40 });
  fx.setTransform(1, 0, 0, 1, 0, 0);
  // (the sky's blue in his shade, on his right; the sun's warmth on his left)
  fx.globalCompositeOperation = 'source-atop';
  const sg = fx.createLinearGradient(f.x - b.x - f.w * 0.5, 0, f.x - b.x + f.w * 0.55, 0);
  sg.addColorStop(0, 'rgba(255,236,200,0.12)');
  sg.addColorStop(0.5, 'rgba(255,236,200,0)');
  sg.addColorStop(1, 'rgba(40,80,150,0.45)');
  fx.fillStyle = sg;
  fx.fillRect(0, 0, b.w, b.h);
  // (his leg fading up out of the frame of his sprite)
  fx.globalCompositeOperation = 'destination-out';
  // (feathered across as well as up: the leg's sides go first, so no straight edge shows in the fade)
  const fade = b.h * 0.42;
  const [mk, mx] = makeCanvas(b.w, b.h);
  const hg = mx.createLinearGradient(f.x - b.x - f.w * 0.5, 0, f.x - b.x + f.w * 0.5, 0);
  hg.addColorStop(0, 'rgba(0,0,0,1)');
  hg.addColorStop(0.32, 'rgba(0,0,0,0.25)');
  hg.addColorStop(0.5, 'rgba(0,0,0,0)');
  hg.addColorStop(0.68, 'rgba(0,0,0,0.25)');
  hg.addColorStop(1, 'rgba(0,0,0,1)');
  mx.fillStyle = hg;
  mx.fillRect(0, 0, b.w, fade);
  const lg = mx.createLinearGradient(0, 0, 0, fade);
  lg.addColorStop(0, 'rgba(0,0,0,1)');
  lg.addColorStop(0.45, 'rgba(0,0,0,0.6)');
  lg.addColorStop(1, 'rgba(0,0,0,0)');
  mx.globalCompositeOperation = 'lighter';
  mx.fillStyle = lg;
  mx.fillRect(0, 0, b.w, fade);
  // (only within the fade's height: below it the foot is whole)
  mx.globalCompositeOperation = 'destination-in';
  const vg = mx.createLinearGradient(0, 0, 0, fade);
  vg.addColorStop(0, 'rgba(0,0,0,1)');
  vg.addColorStop(0.7, 'rgba(0,0,0,0.7)');
  vg.addColorStop(1, 'rgba(0,0,0,0)');
  mx.fillStyle = vg;
  mx.fillRect(0, 0, b.w, b.h);
  fx.drawImage(mk, 0, 0);
  const lit = rimLit(fc, [
    { from: [-0.6, -1], col: '#ffe8c0', w: 3, soft: 1.2, a: 0.9 },
    { from: [1, 0.2], col: '#9cc4ff', w: 2, soft: 1.2, a: 0.45 },
  ]);
  waderCache.set(f.id, lit);
  return lit;
}

// ——— the lake ———
/** How far above the card's top the sky is painted: the lake near us reflects the sky overhead, out of the frame. */
const OVER = 260;

/** The sky and the mountains as they are above the water, from OVER above the card's top down to the shore (painted
 *  once: the sky layer shows the part in the frame, the lake reflects all of it). */
const aboveCache = C.map<number, HTMLCanvasElement>();
/** `k` texels a unit: 2 for the sky's piece (painted once, at build time), 1 for the live lake's reflection (drawn in
 *  rows at a texel a unit or less: a quarter of the memory). */
function above(k = 2): HTMLCanvasElement {
  const got = aboveCache.get(k);
  if (got) return got;
  // (at twice the card's scale: the treeline and the crests stay crisp on a sharp screen, and in the reflection)
  const [c, x] = makeCanvas(W * k, (SHORE + OVER + 2) * k);
  x.scale(k, k);
  x.translate(0, OVER);
  wideSky(x, rng(11), { x: 0, y: -OVER, w: W, h: SHORE + OVER }, SKY);
  mountains(x, rng(23));
  aboveCache.set(k, c);
  return c;
}

/** The mountains round the lake, far to near: each a mass of rock (its outline over the shore), lit by the high sun
 *  from the left, its far faces in the clear sky's blue shade, paler and bluer the further it stands in the air. */
const RANGES: { pts: [number, number][]; edgeX: number; depth: number; snow: number }[] = [
  // the far massif behind, its snowfields high
  { pts: [[150, 176], [196, 120], [236, 92], [262, 76], [288, 58], [306, 46], [324, 56], [350, 66], [376, 84], [410, 96], [446, 120], [500, 176]], edgeX: 306, depth: 0.62, snow: 0.42 },
  // the peak on the left, the tallest, close enough for its rock to show
  { pts: [[-40, 176], [-20, 130], [10, 104], [40, 80], [66, 56], [88, 34], [104, 26], [122, 40], [146, 52], [170, 78], [196, 96], [222, 118], [262, 176]], edgeX: 104, depth: 0.42, snow: 0.36 },
  // the shoulder on the right running down to the water
  { pts: [[360, 176], [400, 132], [432, 108], [462, 86], [486, 72], [504, 66], [524, 74], [548, 90], [580, 104], [600, 176]], edgeX: 504, depth: 0.36, snow: 0.3 },
];

/** An outline made ragged: each edge broken into short steps knocked in and out (a crest's teeth and notches), more
 *  along the skyline than down at the shore. */
function ragged(pts: [number, number][], r: () => number, amp: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    const l = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.round(l / 5));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const high = Math.max(0, 1 - ((ay + (by - ay) * t) - 20) / (SHORE - 20));
      const j = k === 0 ? 0 : (r() - 0.5) * amp * (0.3 + high);
      out.push([ax + (bx - ax) * t - ((by - ay) / l) * j, ay + (by - ay) * t + ((bx - ax) / l) * j]);
    }
  }
  return out;
}

function mountains(ctx: Ctx, r: () => number): void {
  for (const m0 of RANGES) {
    const m = { ...m0, pts: ragged(m0.pts, r, 7) };
    crag(ctx, r, m.pts, { col: mix('#6e7c94', LT.air.color, 0.25 + m.depth * 0.5), light: [-0.6, -0.8], lightCol: LT.col, facet: 14, edgeX: m.edgeX, air: LT.air, depth: m.depth });
    // snow on its tops: down to a ragged snowline, lit white on the sun's side, blue in the shade, streaking down the
    // gullies below the line
    const path = new Path2D();
    m.pts.forEach(([px, py], i) => (i ? path.lineTo(px, py) : path.moveTo(px, py)));
    path.closePath();
    const top = Math.min(...m.pts.map((p) => p[1]));
    const line = top + (SHORE - top) * m.snow;
    ctx.save();
    ctx.clip(path);
    const snow = new Path2D();
    snow.moveTo(-50, top - 10);
    for (let x = -50; x <= W + 50; x += 6) snow.lineTo(x, line + Math.sin(x * 0.19) * 5 + Math.sin(x * 0.053) * 7 + (r() - 0.5) * 6);
    snow.lineTo(W + 50, top - 10);
    snow.closePath();
    const lit = mix('#ffffff', LT.air.color, m.depth * 0.5);
    const g = ctx.createLinearGradient(m.edgeX - 60, 0, m.edgeX + 60, 0);
    g.addColorStop(0, lit);
    g.addColorStop(0.5, mix(lit, '#a8c4e8', 0.3));
    g.addColorStop(0.52, mix('#7ea0cc', LT.air.color, m.depth * 0.4));
    g.addColorStop(1, mix('#6a8cbc', LT.air.color, m.depth * 0.4));
    ctx.fillStyle = g;
    // (laid on in light over the rock's facets, so the snowfield keeps the mountain's form)
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.9;
    ctx.fill(snow);
    // (streaks of snow down the gullies below the line)
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = lit;
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const x0 = m.pts[0][0] + r() * (m.pts[m.pts.length - 2][0] - m.pts[0][0]);
      const y0 = line - 2;
      const len = 6 + r() * 22;
      ctx.lineWidth = 1 + r() * 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + (x0 < m.edgeX ? -1 : 1) * len * 0.4, y0 + len);
      ctx.stroke();
    }
    // (its form: gullies running down from the crest, dark in their beds with a lit lip on the sun's side, and the air
    // thickening towards its foot)
    ctx.save();
    ctx.clip(path);
    for (let i = 0; i < 16; i++) {
      const x0 = m0.pts[1][0] + r() * (m0.pts[m0.pts.length - 2][0] - m0.pts[1][0]);
      const y0 = top + (SHORE - top) * (0.1 + r() * 0.3);
      const len = (SHORE - y0) * (0.4 + r() * 0.5);
      const lean = (x0 < m.edgeX ? -1 : 1) * len * (0.15 + r() * 0.2);
      ctx.strokeStyle = rgba(mix('#2a3448', LT.air.color, m.depth * 0.6), 0.35);
      ctx.lineWidth = 1.2 + r() * 1.8;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x0 + lean * 0.3, y0 + len * 0.5, x0 + lean, y0 + len);
      ctx.stroke();
      ctx.strokeStyle = rgba('#f0f4ff', 0.18);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x0 - 1.5, y0);
      ctx.quadraticCurveTo(x0 - 1.5 + lean * 0.3, y0 + len * 0.5, x0 - 1.5 + lean, y0 + len);
      ctx.stroke();
    }
    const air = ctx.createLinearGradient(0, top, 0, SHORE);
    air.addColorStop(0, rgba(LT.haze, 0.05));
    air.addColorStop(1, rgba(LT.haze, 0.25 + m.depth * 0.4));
    ctx.fillStyle = air;
    ctx.fillRect(0, top, W, SHORE - top);
    ctx.restore();
    ctx.restore();
  }
  // the air over the water: the mountains' feet lost in a bright haze
  const hz = ctx.createLinearGradient(0, SHORE - 60, 0, SHORE);
  hz.addColorStop(0, rgba(LT.haze, 0));
  hz.addColorStop(1, rgba(LT.haze, 0.6));
  ctx.fillStyle = hz;
  ctx.fillRect(0, SHORE - 60, W, 60);
  // the near shore: pines along the water in two rows, the far row in the air, each tree a dark spire lit on its sun
  // side, their tips ragged
  const base = SHORE;
  // (the forest's mass behind them, so no sky shows between the trunks: soft-topped, in the air's blue)
  const fm = ctx.createLinearGradient(0, base - 12, 0, base);
  fm.addColorStop(0, rgba(mix('#1e3428', LT.air.color, 0.45), 0));
  fm.addColorStop(0.4, mix('#1e3428', LT.air.color, 0.4));
  fm.addColorStop(1, '#16281e');
  ctx.fillStyle = fm;
  ctx.fillRect(0, base - 12, W, 13);
  // (a hair soft: at this distance a tree is a dab, not a cut-out)
  ctx.save();
  ctx.filter = 'blur(0.9px)';
  for (const [row, n, h0, col] of [
    [0, 70, 10, mix('#1e3428', LT.air.color, 0.35)],
    [1, 56, 16, '#14261c'],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const x = (i / n) * (W + 20) - 10 + (r() - 0.5) * 8;
      const h = h0 * (0.6 + r() * 0.8) * (1 + 0.4 * Math.sin(x * 0.02 + row));
      const w = h * 0.32;
      const y = base + row * 1.5;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x, y - h);
      for (let k = 1; k <= 4; k++) {
        const ty = y - h + (h * k) / 4;
        ctx.lineTo(x + (w * k) / 4 + 1, ty - 1);
        ctx.lineTo(x + (w * k) / 6, ty);
      }
      ctx.lineTo(x - w, y);
      for (let k = 4; k >= 1; k--) {
        const ty = y - h + (h * k) / 4;
        ctx.lineTo(x - (w * k) / 6, ty);
        ctx.lineTo(x - (w * k) / 4 - 1, ty - 1);
      }
      ctx.closePath();
      ctx.fill();
      // (its sunlit side)
      ctx.fillStyle = rgba('#8aa86a', row ? 0.28 : 0.18);
      ctx.beginPath();
      ctx.moveTo(x, y - h);
      ctx.lineTo(x - w, y);
      ctx.lineTo(x - w * 0.2, y);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  // the shore's own line: a strip of pale shingle where the trees meet the water
  ctx.fillStyle = rgba('#b8b4a4', 0.5);
  ctx.fillRect(0, base, W, 1.4);
}

/** The lake's own colour laid over its reflection: deepening to a dark green-blue near us, where we look down into it
 *  (under the text); the reflection strongest far off, where we see the water at a grazing angle. */
function lakeTint(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, SHORE, 0, H);
  g.addColorStop(0, rgba('#1a3a5a', 0.08));
  g.addColorStop(0.35, rgba('#123048', 0.25));
  g.addColorStop(0.7, rgba('#0c2a34', 0.55));
  g.addColorStop(1, rgba('#08202a', 0.7));
  ctx.fillStyle = g;
  ctx.fillRect(0, SHORE, W, H - SHORE);
}

/** The lake at rest or ruffled: the sky and peaks reflected (rows slid by the ripples), its own colour over them. */
function lake(ctx: Ctx, wobble?: (y: number) => number, drift = 0, live = false): void {
  const water = { x: 0, y: SHORE, w: W, h: H - SHORE };
  // (the far sky beyond the frame's top reflects near us: the deep blue)
  ctx.fillStyle = '#183f86';
  ctx.fillRect(0, SHORE, W, H - SHORE);
  reflect(ctx, above(live ? 1 : 2), { x: -28, y: -OVER, w: W + 56, h: SHORE + OVER + 2 }, SHORE, { a: 0.92, wobble, clip: water, row: 3 });
  lakeTint(ctx);
  // the glass's own faint grain: long hairlines of the sky's light and the deep's shade, closer together towards the far
  // shore, drifting (`drift`, live) so the light on it is never quite still
  ctx.drawImage(glassGrain(), -40 + drift, SHORE, W + 80, H - SHORE);
}

/** The faint grain of still water (a canvas the water's size, painted once): hairlines across it in perspective. */
const grainCache = C.slot<HTMLCanvasElement>();
function glassGrain(): HTMLCanvasElement {
  if (grainCache.v) return grainCache.v;
  const w = W + 80;
  const h = H - SHORE;
  const [c, x] = makeCanvas(w, h);
  const r = rng(41);
  for (let i = 0; i < 260; i++) {
    // (perspective: most of them near the far shore)
    const d = r() ** 2.2;
    const y = d * h;
    const len = 20 + d * 160 + r() * 60;
    const x0 = r() * w;
    x.strokeStyle = r() < 0.55 ? rgba('#d8e8ff', 0.05 + d * 0.06) : rgba('#06142a', 0.06 + d * 0.08);
    x.lineWidth = 0.5 + d * 1.6;
    x.beginPath();
    x.moveTo(x0, y);
    x.lineTo(x0 + len, y + (r() - 0.5) * 0.6);
    x.stroke();
  }
  grainCache.v = c;
  return c;
}

/** Each foot's double in the water under its stone. */
function waderReflections(ctx: Ctx, wobble?: (y: number) => number, jolt?: (f: Wader) => Jolt): void {
  for (const f of [...WADERS].sort((a, b) => a.y - b.y)) {
    const b = boxOf(f);
    reflect(ctx, stoneImg(f), b, stoneLine(f), { a: 0.6, wobble, row: 2 });
    reflect(ctx, waderImg(f), joltBox(f, jolt ? jolt(f) : NO_JOLT), stoneLine(f), { a: 0.6, wobble, row: 2 });
  }
}

/** A foot's jump when it's struck: lifted off its stone, stretched rigid going up, squashed landing. */
interface Jolt {
  lift: number;
  sy: number;
}
const NO_JOLT: Jolt = { lift: 0, sy: 1 };
/** Where a foot's sprite goes when it jolts (stretched about its sole, lifted). */
function joltBox(f: Wader, j: Jolt): { x: number; y: number; w: number; h: number } {
  const b = boxOf(f);
  const sx = 1 / Math.sqrt(j.sy);
  return { x: f.x + (b.x - f.x) * sx, y: f.y - j.lift + (b.y - f.y) * j.sy, w: b.w * sx, h: b.h * j.sy };
}

// ——— the bolts ———

/** The bolt out of the blue: from a pinprick high in the clear sky straight down onto the troll, and its reflection
 *  coming up out of the lake to meet it at his stone. */
const SKY_PT: [number, number] = [196, -10];
function skyBolt(ctx: Ctx, r: () => number, a: number): void {
  const f = WADERS[0];
  const [hx, hy] = hitOf(f);
  ctx.save();
  ctx.globalAlpha *= a;
  bolt(ctx, r, SKY_PT[0], SKY_PT[1], hx, hy, { w: 6, forks: 3, amp: 20, col: BLUE });
  strike(ctx, r, hx, hy, 14, BLUE);
  ctx.restore();
}

/** An arc leaping from one foot to the next, low over the water. */
function arc(ctx: Ctx, r: () => number, a: Wader, b: Wader, k: number): void {
  const [ax, ay] = hitOf(a);
  const [bx, by] = hitOf(b);
  ctx.save();
  ctx.globalAlpha *= k;
  bolt(ctx, r, ax, ay, bx, by, { w: 2.6 + b.w * 0.02, forks: 1, amp: 18, glow: 0.8, col: BLUE });
  strike(ctx, r, bx, by, 4 + b.w * 0.08, BLUE);
  ctx.restore();
}

/** The chain's order: who leaps to whom. */
const CHAIN = [...WADERS].sort((a, b) => a.n - b.n);

/** Everything lit by the strike: the sky bolt at `sa`, each arc at its strength (each its own stream of jags, so the
 *  lake's double is the same lightning). `mirror`: their doubles in the lake instead, each flipped about the water
 *  under it (the sky bolt about the troll's stone, an arc about its two stones'), dimmer, kept to the water. */
function bolts(ctx: Ctx, seed: number, sa: number, arcs: number[], mirror = false): void {
  // (a point is reflected straight down in the water under it, as far below the surface as it is above: the surface's
  // line runs from one end's stone to the other's, so the flip is sheared along it)
  const piece = (x0: number, l0: number, x1: number, l1: number, paint: () => void) => {
    if (!mirror) return paint();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, SHORE, W, H - SHORE);
    ctx.clip();
    ctx.globalAlpha *= 0.55;
    const s = x1 === x0 ? 0 : (l1 - l0) / (x1 - x0);
    ctx.transform(1, 2 * s, 0, -1, 0, 2 * (l0 - s * x0));
    paint();
    ctx.restore();
  };
  if (sa > 0) piece(0, stoneLine(CHAIN[0]), 1, stoneLine(CHAIN[0]), () => skyBolt(ctx, rng(seed * 31), sa));
  for (let i = 1; i < CHAIN.length; i++) {
    const a = CHAIN[i - 1];
    const b = CHAIN[i];
    if (arcs[i] > 0) piece(hitOf(a)[0], stoneLine(a), hitOf(b)[0], stoneLine(b), () => arc(ctx, rng(seed * 31 + i), a, b, arcs[i]));
  }
}

// ——— the still: the strike and the whole chain at once, doubled in the glass ———

function stillMoment(ctx: Ctx): void {
  lake(ctx);
  waderReflections(ctx);
  const arcs = CHAIN.map(() => 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  bolts(ctx, 5, 1, arcs, true);
  ctx.restore();
  for (const f of [...WADERS].sort((a, b) => a.y - b.y)) {
    const b = boxOf(f);
    ctx.drawImage(stoneImg(f), b.x, b.y, b.w, b.h);
    ctx.drawImage(waderImg(f), b.x, b.y, b.w, b.h);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  bolts(ctx, 5, 1, arcs);
  ctx.restore();
}

// ——— the card ———

export const ZEUS_CARD: CardSceneSpec = {
  id: 'zeus',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 240, y: 190, r: 100 },
  textures: ['stone'],
  budget: 5.75 * 1048576,
  layers: [
    {
      id: 'sky',
      depth: 1,
      box: { x: 0, y: 0, w: W, h: SHORE + 2 },
      draw(ctx) {
        ctx.drawImage(above(), 0, -OVER, W, SHORE + OVER + 2);
      },
    },
    {
      // the lake, the stones and feet with their doubles, the strike (live, the top drawing plays all of it)
      id: 'moment', stillOnly: true,
      depth: 0.45,
      motion: 'sprite',
      box: { x: 0, y: 60, w: W, h: H - 60 },
      draw(ctx) {
        stillMoment(ctx);
      },
    },
    ...WADERS.flatMap((f) => [
      { id: `s-${f.id}`, depth: 0.45, motion: 'sprite' as const, liveOnly: true, box: boxOf(f), draw: (ctx: Ctx) => ctx.drawImage(stoneImg(f), boxOf(f).x, boxOf(f).y) },
      { id: `w-${f.id}`, depth: 0.45, motion: 'sprite' as const, liveOnly: true, box: boxOf(f), draw: (ctx: Ctx) => ctx.drawImage(waderImg(f), boxOf(f).x, boxOf(f).y) },
    ]),
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#c8dcff', 0.05, { ...SPLIT, warm: mix(SPLIT.warm, '#fff0d8', 0.4) }),
  shade: cardVignette({ frame: 'full' }, 0.4, '#04101e', 0.5),
};

/** Cat's-paws: a breath of breeze crossing the lake all the time, one patch at a time, only on open water clear of
 *  the feet's doubles (the far water on the left, behind the troll, and the near water on the right below Bob's and
 *  Tina's): where it passes the mirror goes matte and shivers into fine ripples (the sky's light and the deep's shade
 *  in short hairlines, quivering), then smooths to glass behind it. Each crosses once a loop, the two half a loop
 *  apart, swelling in and dying away at their ends. */
const PAWS = [
  { y: SHORE + 40, w: 130, h: 9, ph: 0, x0: -80, x1: 170 },
  { y: SHORE + 300, w: 130, h: 20, ph: 0.5, x0: W + 80, x1: 340 },
];
function catsPaws(ctx: Ctx, u: number): void {
  ctx.save();
  for (const [pi, P] of PAWS.entries()) {
    const v = (u + P.ph) % 1;
    const life = Math.sin(Math.PI * v);
    if (life < 0.02) continue;
    const cx = P.x0 + (P.x1 - P.x0) * v;
    // (the matte: the sky's softer blue where the glass is broken up, an ellipse fading out at its rim)
    const g = ctx.createRadialGradient(cx, P.y, 0, cx, P.y, P.w / 2);
    g.addColorStop(0, rgba('#6f97d2', 0.36 * life));
    g.addColorStop(1, rgba('#6f97d2', 0));
    ctx.save();
    ctx.translate(cx, P.y);
    ctx.scale(1, P.h / (P.w / 2));
    ctx.translate(-cx, -P.y);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, P.y, P.w / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // (its ripples: short hairlines across it, light and dark, each quivering on the breeze)
    ctx.lineWidth = 0.8 + P.h * 0.04;
    for (let i = 0; i < 60; i++) {
      const a = hash(i, 40 + pi) * Math.PI * 2;
      const d = Math.sqrt(hash(i, 50 + pi));
      const x = cx + Math.cos(a) * d * P.w * 0.5;
      const y = P.y + Math.sin(a) * d * P.h;
      const k = (1 - d) * life;
      const q = Math.sin(Math.PI * 2 * (u * 15 + hash(i, 60 + pi)));
      const len = (3 + hash(i, 70 + pi) * 7) * (P.h / 10);
      ctx.strokeStyle = i % 2 ? rgba('#e8f2ff', 0.7 * k * (0.5 + 0.5 * q)) : rgba('#0c2448', 0.5 * k * (0.5 - 0.5 * q));
      ctx.beginPath();
      ctx.moveTo(x - len / 2, y + q * 0.6);
      ctx.lineTo(x + len / 2, y - q * 0.6);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** When things happen (seconds in the loop). */
const T = {
  /** The tell: a pinprick flickering high in the blue, growing; the air charging (sparks crawling on the troll's toes,
   *  glints of static on the water round his stone). */
  tell: 1.25,
  /** The strike. */
  strike: 2.0,
  /** Each hop of the chain after the last. */
  hop: 0.08,
  /** How long an arc burns. */
  burn: 0.24,
};

/** A number of its own (0…1) for i and a key. */
const hash = (i: number, k: number) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

registerCardScene(ZEUS_CARD, (k) => {
  const moment = k.sprite('moment');
  moment.visible = k.calm;
  for (const f of WADERS) {
    waderCache.set(f.id, k.image(`w-${f.id}`).img as Img);
    stoneCache.set(f.id, k.image(`s-${f.id}`).img as Img);
  }
  const smoke = billows('#c8d4e4', true);
  /** When each is struck (s). */
  const hitAt = (f: Wader) => T.strike + f.n * T.hop;
  // the drops each strike throws up off the water round its stone: where they fall back (and ring), and when
  const drops = WADERS.flatMap((f) =>
    Array.from({ length: f.n === 0 ? 7 : 3 }, (_, i) => {
      const a = hash(i, f.n + 1) * Math.PI * 2;
      const d = f.w * (0.9 + hash(i, f.n + 7) * 0.9);
      return { f, x: f.x + Math.cos(a) * d, y: stoneLine(f) + 3 + Math.sin(a) * d * 0.17, up: f.w * (0.5 + hash(i, f.n + 3) * 0.6), t0: hitAt(f), fly: 0.38 + hash(i, f.n + 5) * 0.3 };
    }),
  );
  const sources: RippleSource[] = [
    ...WADERS.map((f) => ({ x: f.x, y: stoneLine(f) + 2, t0: hitAt(f), r: 120 + f.w * 1.6, life: 2.55, amp: 4 + f.w * 0.06 })),
    // (and a slow ring spreading off the troll's stone a beat later, the biggest)
    { x: WADERS[0].x, y: stoneLine(WADERS[0]) + 2, t0: T.strike + 0.35, r: 420, life: 2.6, amp: 5 },
    // (the drops falling back, each a small ring)
    ...drops.map((d) => ({ x: d.x, y: d.y, t0: d.t0 + d.fly, r: 18 + d.f.w * 0.3, life: 1.1, amp: 1 })),
  ];
  let t = 0;
  return {
    loop: LOOP,
    update(_dt, tt) {
      moment.visible = k.calm;
      t = ((tt % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      const u = t / LOOP;
      const field = rippleField(sources, t, { light: '#dfeeff', shade: '#0a1c38' });
      // (a cat's-paw of breeze crossing the far water, and the faintest breath on the rest)
      const paw = SHORE + 8 + u * 150;
      const pawA = Math.sin(u * Math.PI) * 1.4;
      const breeze = (y: number) => Math.sin(y * 0.3 + u * Math.PI * 2 * 3) * (0.25 * ((y - SHORE) / (H - SHORE)) + pawA * Math.max(0, 1 - Math.abs(y - paw) / 14));
      const wob = (y: number) => field.wobble(y) + breeze(y);
      // how each foot jolts when it's struck: knocked up off its stone stretched rigid, dropping back squashed, a shiver
      const jolt = (f: Wader): Jolt => {
        const d = t - hitAt(f);
        if (d < 0 || d > 0.8) return NO_JOLT;
        const up = d < 0.1 ? Math.sin((d / 0.1) * Math.PI * 0.5) : Math.max(0, 1 - ((d - 0.1) / 0.3) ** 2);
        const land = d > 0.4 && d < 0.6 ? Math.sin(((d - 0.4) / 0.2) * Math.PI) : 0;
        return { lift: up * f.w * 0.3 + Math.sin(d * 90) * Math.max(0, 1 - d / 0.8) * f.w * 0.014, sy: 1 + up * 0.1 - land * 0.09 };
      };
      // the sky bolt's and each arc's strength now: a flash, a flicker, out
      const flick = (d: number, len: number) => (d < 0 || d > len ? 0 : d < 0.04 ? 1 : (0.55 + 0.45 * Math.sin(d * 120)) * (1 - (d - 0.04) / (len - 0.04)));
      const sa = flick(t - T.strike, 0.36);
      const arcs = CHAIN.map((f, i) => (i === 0 ? 0 : flick(t - hitAt(f), T.burn)));
      const seed = Math.floor(t * 18);
      const charge = t > T.tell && t < T.strike ? (t - T.tell) / (T.strike - T.tell) : 0;
      ctx.save();
      ctx.translate(...k.shift(0.45));
      // ——— the lake and the doubles in it
      lake(ctx, wob, Math.sin(u * Math.PI * 2) * 14, true);
      // (the feet's doubles only rock when a ring is spreading: calm, each is laid down whole)
      waderReflections(ctx, field.calm ? undefined : wob, jolt);
      field.rings(ctx);
      // glints: the sky's light caught on the glass's faint swell, twinkling here and there over the far water
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 30; i++) {
        const tw = Math.max(0, Math.sin(Math.PI * 2 * (u * (2 + (i % 4)) + hash(i, 21)))) ** 10;
        if (tw < 0.05) continue;
        // (the far water's, and more on the open water clear of the feet's doubles: left of the troll's stone and
        // its double, and down on the right below Bob's and Tina's)
        const left = i % 2 === 0;
        const gx = i < 16 ? 20 + hash(i, 22) * (W - 40) : left ? 12 + hash(i, 22) * 100 : 330 + hash(i, 22) * 210;
        const gy = i < 16 ? SHORE + 6 + hash(i, 23) ** 1.6 * 110 : left ? SHORE + 70 + hash(i, 23) * 300 : 400 + hash(i, 23) * 170;
        const s = Math.min(5, 1.5 + (gy - SHORE) * 0.03);
        glowFast(ctx, gx, gy, s * 3, '#eef6ff', 0.5 * tw);
        ctx.strokeStyle = rgba('#ffffff', 0.7 * tw);
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(gx - s * 2.2, gy);
        ctx.lineTo(gx + s * 2.2, gy);
        ctx.stroke();
      }
      ctx.restore();
      catsPaws(ctx, u);
      // the lightning's double in the lake
      if (sa > 0 || arcs.some((a) => a > 0)) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        bolts(ctx, seed, sa, arcs, true);
        ctx.restore();
      }
      // (the charge before it: glints of static flickering on the water round the troll's stone)
      if (charge > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const f = WADERS[0];
        for (let i = 0; i < 10; i++) {
          const on = hash(i, Math.floor(t * 24)) < charge * 0.7;
          if (!on) continue;
          const a = hash(i, 3) * Math.PI * 2;
          const d = f.w * (0.8 + hash(i, 4) * 0.8);
          glowFast(ctx, f.x + Math.cos(a) * d, stoneLine(f) + 4 + Math.sin(a) * d * 0.17, 4, '#cfe0ff', 0.7 * charge);
        }
        ctx.restore();
      }
      // ——— the stones, and the feet on them (each jumping when it's struck, lit blue as it is)
      for (const f of [...WADERS].sort((a, b) => a.y - b.y)) {
        const b = boxOf(f);
        ctx.drawImage(stoneImg(f), b.x, b.y, b.w, b.h);
        const jb = joltBox(f, jolt(f));
        const img = waderImg(f);
        ctx.drawImage(img, jb.x, jb.y, jb.w, jb.h);
        const hit = f.n === 0 ? sa : arcs[f.n];
        if (hit > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = hit * 0.16;
          ctx.drawImage(img, jb.x, jb.y, jb.w, jb.h);
          ctx.restore();
        }
        // (smoking after: a thin wisp off his toes, drifting up and away)
        const sd = t - hitAt(f) - 0.15;
        if (sd > 0 && sd < 2.2) {
          const [hx, hy] = hitOf(f);
          for (let i = 0; i < 3; i++) {
            const p = (sd / 2.2 + i / 3) % 1;
            const rad = f.w * (0.12 + p * 0.3);
            ctx.globalAlpha = 0.22 * Math.sin(p * Math.PI) * (1 - sd / 2.2);
            ctx.drawImage(smoke[(i + f.n) % smoke.length], hx + p * f.w * 0.25 - rad, hy - p * f.w * 0.9 - rad, rad * 2, rad * 2);
          }
          ctx.globalAlpha = 1;
        }
      }
      // the drops thrown up off the water, falling back
      ctx.fillStyle = rgba('#e4f0ff', 0.8);
      for (const d of drops) {
        const p = (t - d.t0) / d.fly;
        if (p <= 0 || p >= 1) continue;
        const x = d.f.x + (d.x - d.f.x) * p;
        const y = stoneLine(d.f) + (d.y - stoneLine(d.f)) * p - Math.sin(p * Math.PI) * d.up;
        ctx.fillRect(x - 0.8, y - 1.2, 1.6, 2.4);
      }
      ctx.restore();
      // ——— the bolts, and the flash over everything
      ctx.save();
      ctx.translate(...k.shift(0.2));
      if (charge > 0) {
        // (the tell: a pinprick flickering high in the clear blue, growing; sparks crawling on the troll's toes)
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fl = 0.5 + 0.5 * Math.abs(Math.sin(t * 47));
        glowFast(ctx, SKY_PT[0], 12, 6 + charge * 18, '#e0ecff', (0.3 + 0.6 * charge) * fl);
        const f = WADERS[0];
        for (let i = 0; i < 6; i++) {
          if (hash(i, Math.floor(t * 20) + 9) > charge) continue;
          const sx = f.x + (hash(i, 11) - 0.5) * f.w * 0.8;
          const sy = f.y - f.w * (0.05 + hash(i, 12) * 0.35);
          glowFast(ctx, sx, sy, 3 + charge * 3, '#bcd4ff', 0.8 * charge);
        }
        ctx.restore();
      }
      if (sa > 0 || arcs.some((a) => a > 0)) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        bolts(ctx, seed, sa, arcs);
        ctx.restore();
      }
      ctx.restore();
      const flash = sa * 0.5 + Math.max(...arcs) * 0.12;
      if (flash > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rgba('#a8c8ff', flash * 0.35);
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    },
  };
});
