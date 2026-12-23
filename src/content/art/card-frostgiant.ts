// Frost Giant's card (Legendary: full art, layered, tilting). The concept gate's pick (run 7, "the mountain wakes"): a
// frozen fjord at night under the northern lights, a line of feet hopping on the ice towards us. The mountain filling
// the far side of the fjord is the giant: two crevasses under its snowy brows open into burning blue eyes, snow
// sloughs off its brow, and the glacier's mouth below them breathes out: a white front of frost rolls down onto the ice
// and across it towards us, and as it passes each foot that foot freezes where it is, mid-hop, hanging in the air, rime
// crawling up it from the toes, icicles at its toes, until a row of ice statues hangs in a glittering mist (every foot
// frozen, and hurt). The eyes close; it's a mountain again; the ice cracks off them, they drop and hop on.
//
// Far to near: the night sky and the aurora (1; the aurora a sprite laid in light: it breathes and drifts), the
// mountain with its face (0.75), the fjord's ice (0.6), the feet (0.45 … 0.3, live), the frost (live). Reduced motion:
// the still (the eyes open, the row of frozen feet hanging in the mist).
//
// One loop, 9 s: hopping; the eyes open; the breath; the front crosses the ice, each freezing as it passes; the hold;
// the eyes close; the ice cracks, they drop, hopping again.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { fallingLive, loopRate } from '../../art/scene/cardLive';
import { billows } from '../../art/scene/fx';
import { SPLIT, glowFast } from '../../art/scene/kit';
import { aurora, skyFill, stars } from '../../art/scene/sky';
import { type Ground, groundShade, iceShader, massif } from '../../art/scene/world';
import { rimLit } from '../../art/scene/burn';
import { STANCES, drawFigure } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { H, W } from './cardSky';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('frostgiant');

const LOOP = 9;
const w = (rate: number) => loopRate(LOOP, rate);
/** The fjord's far shore: the mountain stands on it, the ice runs from it to the card's foot. */
const SHORE = 254;
const GROUND: Ground = { horizon: 238, vx: 286, foot: H, w: W };
/** The moon's light, off the frame at the top right, and the aurora's over everything. */
const MOON_COL = '#cfe2ff';
const AUR = '#8affc8';

// ——— the giant's face ———

/** Its eyes (each the middle of its crevasse) and how wide each is. */
const EYES: [number, number][] = [
  [212, 150],
  [352, 150],
];
const EYE_W = 34;
/** Its mouth: the glacier's cave under the eyes, and where its breath comes out. */
const MOUTH = { x: 282, y: 224, w: 118, h: 22 };

// ——— the feet ———

interface Hopper {
  id: string;
  /** Where it lands on the ice, its width. */
  x: number;
  y: number;
  w: number;
  /** Its hop's phase (radians) and its hops in a loop (a whole number). */
  ph: number;
  hops: number;
}
/** The line of feet hopping on the ice towards us, far to near. */
const FEET: Hopper[] = [
  { id: 'patty', x: 126, y: 268, w: 38, ph: 0.4, hops: 10 },
  { id: 'garlicgary', x: 452, y: 272, w: 42, ph: 1.7, hops: 9 },
  { id: 'tina', x: 190, y: 296, w: 60, ph: 2.6, hops: 9 },
  { id: 'clara', x: 410, y: 304, w: 66, ph: 0.9, hops: 8 },
  { id: 'bob', x: 300, y: 342, w: 88, ph: 2.1, hops: 8 },
];
/** A foot's picture's box round where it lands (its leg fading up off the top). */
const fbox = (f: Hopper) => ({ x: Math.round(f.x - f.w * 0.95), y: Math.round(f.y - f.w * 1.4), w: Math.round(f.w * 1.9), h: Math.round(f.w * 1.4 + f.w * 0.12) });

// ——— the timeline ———

const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const T = { open: 1.4, opened: 2.2, breath: 2.9, front0: 3.2, front1: 5.4, close: 6.2, closed: 6.9, crack: 7.05 };
/** How open its eyes are at t (0 shut … 1 wide), a little narrowed (a glare) while the breath goes out. */
const openAt = (t: number) => sstep(T.open, T.opened, t) * (1 - sstep(T.close, T.closed, t)) * (1 - 0.25 * sstep(3.2, 3.6, t) * (1 - sstep(4.6, 5.2, t)));
/** The frost front's depth on the ice at t: from the shore out to past the card's foot. */
const frontY = (t: number) => {
  const k = sstep(T.front0, T.front1, t);
  return SHORE + (H + 80 - SHORE) * k ** 1.8;
};
/** When the front reaches a foot. */
const freezeAt = (f: Hopper) => {
  // (solve frontY(t) = f.y by halving)
  let a = T.front0;
  let b = T.front1;
  for (let i = 0; i < 24; i++) {
    const m = (a + b) / 2;
    if (frontY(m) < f.y + f.w * 0.05) a = m;
    else b = m;
  }
  return a;
};
const FREEZE = FEET.map(freezeAt);
/** How high a foot is off the ice at t when it's hopping freely. */
const hopAt = (f: Hopper, t: number) => f.w * 0.55 * Math.abs(Math.sin((Math.PI * f.hops * t) / LOOP + f.ph));
/** When a foot cracks free (each a beat after the last, nearest first) and when it lands (the next landing of its hop
 *  after a short fall, so it carries on hopping without a jump). */
const crackAt = (i: number) => T.crack + (FEET.length - 1 - i) * 0.09;
const landAt = (f: Hopper, i: number) => {
  const per = LOOP / f.hops;
  const t0 = crackAt(i) + 0.22;
  // (the hop's zeros: sin(π hops t / LOOP + ph) = 0)
  const n = Math.ceil(((t0 * f.hops) / LOOP + f.ph / Math.PI) - 1e-6);
  return (n - f.ph / Math.PI) * per;
};
/** A foot at t: how high it is, how frozen (0…1, the rime up it from the toes), and how far its ice has cracked off. */
function footAt(f: Hopper, i: number, t: number): { lift: number; ice: number; shatter: number; coat?: number } {
  const tf = FREEZE[i];
  const tc = crackAt(i);
  const tl = landAt(f, i);
  if (t < tf || t >= tl) return { lift: hopAt(f, t), ice: 0, shatter: t >= tc && t < tc + 0.6 ? (t - tc) / 0.6 : 0 };
  const held = hopAt(f, tf);
  if (t < tc) return { lift: held, ice: sstep(tf, tf + 0.3, t), shatter: 0 };
  // (cracked free: it drops to the ice)
  const k = (t - tc) / (tl - tc);
  // (its coat of rime breaking up over a few frames as the shards fly, not gone in one)
  const coat = 1 - sat((t - tc) / 0.15);
  return { lift: held * (1 - k * k), ice: coat > 0 ? 1 : 0, shatter: (t - tc) / 0.6, coat };
}

// ——— the pictures ———

/** A foot as it hops: the roster's own foot front-on, its leg fading up into the dark, lit by the moon from the top
 *  right and the aurora overhead (its rim), the night's blue in its shade. */
const footCache = C.map<string, HTMLCanvasElement>();
function footImg(f: Hopper): HTMLCanvasElement {
  const got = footCache.get(f.id);
  if (got) return got;
  const b = fbox(f);
  const [c, x] = makeCanvas(b.w, b.h);
  x.translate(-b.x, -b.y);
  drawFigure(x, f.id, STANCES.rest, f.x, f.y, f.w, { leg: f.y + 40 });
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  // (the night over it: cool, its left side in the shade)
  const g = x.createLinearGradient(0, 0, b.w, 0);
  g.addColorStop(0, 'rgba(14,24,60,0.55)');
  g.addColorStop(0.6, 'rgba(30,50,96,0.3)');
  g.addColorStop(1, 'rgba(120,160,220,0.12)');
  x.fillStyle = g;
  x.fillRect(0, 0, b.w, b.h);
  // (its leg fading up into the dark, feathered across as well as up: its sides go first, so no edge shows)
  x.globalCompositeOperation = 'destination-out';
  const fade = b.h * 0.55;
  const [mk, mx] = makeCanvas(b.w, b.h);
  const hg = mx.createLinearGradient(f.x - b.x - f.w * 0.5, 0, f.x - b.x + f.w * 0.5, 0);
  hg.addColorStop(0, 'rgba(0,0,0,1)');
  hg.addColorStop(0.3, 'rgba(0,0,0,0.3)');
  hg.addColorStop(0.5, 'rgba(0,0,0,0)');
  hg.addColorStop(0.7, 'rgba(0,0,0,0.3)');
  hg.addColorStop(1, 'rgba(0,0,0,1)');
  mx.fillStyle = hg;
  mx.fillRect(0, 0, b.w, fade);
  const lg = mx.createLinearGradient(0, 0, 0, fade);
  lg.addColorStop(0, 'rgba(0,0,0,1)');
  lg.addColorStop(0.5, 'rgba(0,0,0,0.6)');
  lg.addColorStop(1, 'rgba(0,0,0,0)');
  mx.globalCompositeOperation = 'lighter';
  mx.fillStyle = lg;
  mx.fillRect(0, 0, b.w, fade);
  mx.globalCompositeOperation = 'destination-in';
  const vg = mx.createLinearGradient(0, 0, 0, fade);
  vg.addColorStop(0, 'rgba(0,0,0,1)');
  vg.addColorStop(0.7, 'rgba(0,0,0,0.7)');
  vg.addColorStop(1, 'rgba(0,0,0,0)');
  mx.fillStyle = vg;
  mx.fillRect(0, 0, b.w, b.h);
  x.drawImage(mk, 0, 0);
  const lit = rimLit(c, [
    { from: [0.5, -1], col: MOON_COL, w: 2.5, soft: 1.2, a: 0.8 },
    { from: [-0.3, -1], col: AUR, w: 2, soft: 1.2, a: 0.5 },
  ]);
  footCache.set(f.id, lit);
  return lit;
}

/** The same foot frozen: iced over pale blue, rime feathered on it, a shell of clear ice round it catching the light
 *  along its top, icicles hanging off its toes. */
const iceCache = C.map<string, HTMLCanvasElement>();
function iceImg(f: Hopper): HTMLCanvasElement {
  const got = iceCache.get(f.id);
  if (got) return got;
  const src = footImg(f);
  const pad = Math.ceil(f.w * 0.1);
  const [c, x] = makeCanvas(src.width, src.height);
  const r = rng(f.w * 17 + 3);
  // the foot inside, iced: its colours pale and blue
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = rgba('#cfeeff', 0.24);
  x.fillRect(0, 0, src.width, src.height);
  // rime: feathery strokes of white over it, thicker towards the toes
  x.lineCap = 'round';
  for (let i = 0; i < 14 + f.w * 0.25; i++) {
    const px = src.width * (0.25 + r() * 0.5);
    const py = src.height * (0.45 + r() ** 0.6 * 0.5);
    const len = f.w * (0.04 + r() * 0.08);
    const a = r() * Math.PI * 2;
    x.strokeStyle = rgba('#ffffff', 0.35 + r() * 0.4);
    x.lineWidth = Math.max(0.6, f.w * 0.012);
    for (const da of [0, Math.PI / 3, -Math.PI / 3]) {
      x.beginPath();
      x.moveTo(px - Math.cos(a + da) * len, py - Math.sin(a + da) * len);
      x.lineTo(px + Math.cos(a + da) * len, py + Math.sin(a + da) * len);
      x.stroke();
    }
  }
  x.globalCompositeOperation = 'source-over';
  // the casing: clear ice grown round it, hugging its shape a finger thick: its body faint in front of the foot, facets
  // across it catching the light, its edge bright
  const [sh, sx] = makeCanvas(src.width, src.height);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    sx.drawImage(src, Math.cos(a) * pad, Math.sin(a) * pad * 0.8 - pad * 0.2);
  }
  sx.globalCompositeOperation = 'source-in';
  const sg = sx.createLinearGradient(src.width * 0.8, 0, src.width * 0.2, src.height);
  sg.addColorStop(0, '#f0fbff');
  sg.addColorStop(0.5, '#9ad4f4');
  sg.addColorStop(1, '#3a7ab8');
  sx.fillStyle = sg;
  sx.fillRect(0, 0, src.width, src.height);
  // (facets: planes of light across it)
  sx.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 6; i++) {
    const y0 = src.height * (0.45 + r() * 0.5);
    const tilt = (r() - 0.5) * f.w * 0.8;
    sx.fillStyle = rgba(i % 2 ? '#ffffff' : '#1a4a86', 0.12 + r() * 0.12);
    sx.beginPath();
    sx.moveTo(0, y0);
    sx.lineTo(src.width, y0 + tilt);
    sx.lineTo(src.width, y0 + tilt + f.w * (0.05 + r() * 0.1));
    sx.lineTo(0, y0 + f.w * 0.08);
    sx.closePath();
    sx.fill();
  }
  x.globalCompositeOperation = 'destination-over';
  x.globalAlpha = 0.55;
  x.drawImage(sh, 0, 0);
  x.globalCompositeOperation = 'source-over';
  x.globalAlpha = 0.2;
  x.drawImage(sh, 0, 0);
  x.globalAlpha = 1;
  // the shell's lit edge along its top, a glint on it
  const lit = rimLit(c, [
    { from: [0.4, -1], col: '#ffffff', w: 2.5, soft: 1, a: 0.85 },
    { from: [-1, 0.2], col: '#6ab8ff', w: 2, soft: 1, a: 0.5 },
  ]) as HTMLCanvasElement;
  const lx = lit.getContext('2d')!;
  // icicles off its toes (its picture's foot is near the bottom: f.y in its box)
  const toeY = src.height - f.w * 0.12;
  for (let i = 0; i < 5; i++) {
    const ix = src.width / 2 + (i - 2) * f.w * 0.17 + (r() - 0.5) * f.w * 0.06;
    const len = f.w * (0.08 + r() * 0.1);
    const iw = f.w * 0.035;
    const g = lx.createLinearGradient(ix, toeY, ix, toeY + len);
    g.addColorStop(0, rgba('#e8f8ff', 0.9));
    g.addColorStop(1, rgba('#8acfff', 0.5));
    lx.fillStyle = g;
    lx.beginPath();
    lx.moveTo(ix - iw, toeY - 1);
    lx.lineTo(ix + iw, toeY - 1);
    lx.lineTo(ix + iw * 0.15, toeY + len);
    lx.closePath();
    lx.fill();
  }
  iceCache.set(f.id, lit);
  return lit;
}

// ——— the sky and the mountain ———

function sky(ctx: Ctx, r: () => number): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: SHORE + 4 }, [
    [0, '#020612'],
    [0.45, '#06142a'],
    [0.8, '#0e2440'],
    [1, '#1a3452'],
  ]);
  stars(ctx, r, { x: 0, y: 0, w: W, h: SHORE * 0.8 }, 220, '#e6f0ff');
  // (the aurora's light on the air low down)
  const g = ctx.createLinearGradient(0, SHORE - 120, 0, SHORE);
  g.addColorStop(0, rgba('#1a6a5a', 0));
  g.addColorStop(1, rgba('#1a6a5a', 0.22));
  ctx.fillStyle = g;
  ctx.fillRect(0, SHORE - 120, W, 124);
}

/** The aurora: curtains over the mountain, the brightest low behind its shoulders. */
function northernLights(ctx: Ctx, r: () => number): void {
  aurora(ctx, r, { x: -20, y: 0, w: W + 40, h: 190 }, { curtains: 3, a: 1, tall: 0.7 });
}

/** The mountain's outline (the giant's head and shoulders). */
const MASSIF: [number, number][] = [
  [-30, SHORE + 2],
  [-30, 172],
  [0, 152],
  [30, 130],
  [52, 120],
  [70, 102],
  [88, 98],
  [110, 80],
  [136, 72],
  [160, 54],
  [182, 50],
  [204, 36],
  [226, 32],
  [248, 18],
  [268, 22],
  [284, 8],
  [300, 17],
  [318, 14],
  [340, 31],
  [362, 35],
  [388, 52],
  [410, 49],
  [432, 67],
  [458, 75],
  [486, 97],
  [506, 99],
  [530, 121],
  [560, 135],
  [600, 152],
  [600, SHORE + 2],
];

/** An outline made ragged: each edge broken into short steps knocked in and out. */
function ragged(pts: [number, number][], r: () => number, amp: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    const l = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.round(l / 5));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const j = k === 0 ? 0 : (r() - 0.5) * amp;
      out.push([ax + (bx - ax) * t - ((by - ay) / l) * j, ay + (by - ay) * t + ((bx - ax) / l) * j]);
    }
  }
  return out;
}

const pathOf = (pts: [number, number][]) => {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
};

/** The mountain: a massif of dark rock under snow, its face (brows, eye crevasses, a ridge for a nose, the glacier's
 *  cave for a mouth, the glacier spilling from it to the shore) carved into it, lit by the moon and the aurora. */
function mountain(ctx: Ctx, r: () => number): void {
  const out = ragged(MASSIF, r, 4);
  massif(ctx, { x: 0, y: 0, w: W, h: SHORE + 4 }, {
    outline: out,
    height: faceHeight,
    rough: 12,
    grain: 46,
    light: [0.55, -0.7, 0.55],
    lightCol: MOON_COL,
    sky: '#3a5a8a',
    rock: '#3e4a62',
    snow: '#f2f8ff',
    snowy: 0.6,
    bare: (x, y) => {
      // (no snow in the eye crevasses, the mouth's cave or under the brows' lips)
      let b = 0;
      for (const [ex, ey] of EYES) b = Math.max(b, 1 - sstep(0.5, 0.9, Math.hypot((x - ex) / (EYE_W + 4), (y - ey - 2) / 9)));
      b = Math.max(b, 1 - sstep(0.7, 1.1, Math.hypot((x - MOUTH.x) / (MOUTH.w * 0.55), (y - MOUTH.y + 2) / 14)));
      return b;
    },
    foot: SHORE,
    air: '#1c3656',
    seed: 13,
  });
  // the brows' snow: a cornice heaped along each crest, overhanging a little, lit by the moon on top, blue under its lip
  for (const [ax, ay, bx, by] of [
    [160, 122, 262, 134],
    [404, 122, 302, 134],
  ]) {
    ctx.save();
    ctx.lineCap = 'round';
    // (the shade under the brow lifted by the snow's bounce: blue rock, not black)
    ctx.filter = 'blur(3px)';
    ctx.strokeStyle = rgba('#40588a', 0.6);
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(ax, ay + 10);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 6, bx, by + 10);
    ctx.stroke();
    ctx.filter = 'blur(1.2px)';
    ctx.strokeStyle = rgba('#5a7ab8', 0.55);
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(ax, ay + 4);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 - 1, bx, by + 4);
    ctx.stroke();
    ctx.strokeStyle = rgba('#eef6ff', 0.9);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 - 5, bx, by);
    ctx.stroke();
    ctx.filter = 'none';
    ctx.strokeStyle = rgba('#ffffff', 0.7);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ax + (bx - ax) * 0.1, ay - 2.5);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 - 7.5, bx - (bx - ax) * 0.1, by - 2.5);
    ctx.stroke();
    ctx.restore();
  }
  // the eyes shut: crevasses, dark slits with a cold glimmer deep in them
  for (const [ex, ey] of EYES) {
    ctx.save();
    ctx.strokeStyle = '#03060c';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - EYE_W, ey + 1);
    ctx.quadraticCurveTo(ex, ey + 5, ex + EYE_W, ey + 1);
    ctx.stroke();
    ctx.strokeStyle = rgba('#5ac8ff', 0.3);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
  // the mouth: the glacier's cave, a dark crescent with blue ice deep in it and icicles hanging in it like teeth
  ctx.save();
  const m = new Path2D();
  m.moveTo(MOUTH.x - MOUTH.w / 2, MOUTH.y - 4);
  m.quadraticCurveTo(MOUTH.x, MOUTH.y - 12, MOUTH.x + MOUTH.w / 2, MOUTH.y - 4);
  m.quadraticCurveTo(MOUTH.x, MOUTH.y + MOUTH.h, MOUTH.x - MOUTH.w / 2, MOUTH.y - 4);
  ctx.filter = 'blur(0.6px)';
  ctx.fillStyle = '#04070e';
  ctx.fill(m);
  ctx.filter = 'none';
  ctx.clip(m);
  const ig = ctx.createLinearGradient(0, MOUTH.y - 10, 0, MOUTH.y + MOUTH.h);
  ig.addColorStop(0, rgba('#1a4a7a', 0));
  ig.addColorStop(1, rgba('#3a8ad0', 0.45));
  ctx.fillStyle = ig;
  ctx.fill(m);
  for (let i = 0; i < 9; i++) {
    const ix = MOUTH.x - MOUTH.w * 0.4 + (i / 8) * MOUTH.w * 0.8 + (r() - 0.5) * 6;
    const top = MOUTH.y - 10 + Math.abs(ix - MOUTH.x) * 0.08;
    ctx.globalAlpha = 0.6;
    const len = 3 + r() * 6;
    const g = ctx.createLinearGradient(0, top, 0, top + len);
    g.addColorStop(0, rgba('#e8f6ff', 0.9));
    g.addColorStop(1, rgba('#7ab8e8', 0.6));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(ix - 2.2, top);
    ctx.lineTo(ix + 2.2, top);
    ctx.lineTo(ix + 0.3, top + len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // the glacier: a tongue of blue ice spilling from the mouth to the shore, crevasses across it, lit on the moon's side
  const gl = new Path2D();
  gl.moveTo(MOUTH.x - 40, MOUTH.y + 7);
  gl.bezierCurveTo(MOUTH.x - 50, MOUTH.y + 20, MOUTH.x - 80, SHORE - 6, MOUTH.x - 110, SHORE + 2);
  gl.lineTo(MOUTH.x + 110, SHORE + 2);
  gl.bezierCurveTo(MOUTH.x + 80, SHORE - 6, MOUTH.x + 50, MOUTH.y + 20, MOUTH.x + 40, MOUTH.y + 7);
  gl.closePath();
  ctx.save();
  const gg = ctx.createLinearGradient(MOUTH.x - 110, 0, MOUTH.x + 110, 0);
  gg.addColorStop(0, '#3a5c8e');
  gg.addColorStop(0.45, '#7aa8d8');
  gg.addColorStop(0.7, '#b8dcf6');
  gg.addColorStop(1, '#dceefc');
  ctx.fillStyle = gg;
  ctx.globalAlpha = 0.92;
  ctx.fill(gl);
  ctx.globalAlpha = 1;
  ctx.clip(gl);
  for (let i = 0; i < 8; i++) {
    const y = MOUTH.y + 11 + i * 3.4 + i * i * 0.08;
    const half = 40 + ((y - MOUTH.y) / (SHORE - MOUTH.y)) ** 1.4 * 72;
    ctx.beginPath();
    for (let x = MOUTH.x - half; x <= MOUTH.x + half; x += 6) {
      const yy = y + Math.sin(x * 0.17 + i * 1.3) * 1.3 + ((x - MOUTH.x) / half) ** 2 * 2;
      if (x === MOUTH.x - half) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.strokeStyle = rgba('#10264a', 0.5);
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.translate(0, -0.9);
    ctx.strokeStyle = rgba('#f4fbff', 0.4);
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.translate(0, 0.9);
  }
  ctx.restore();
  // the aurora's green on the snow's tops
  ctx.save();
  ctx.clip(pathOf(out));
  const ag = ctx.createLinearGradient(0, 0, 0, 140);
  ag.addColorStop(0, rgba(AUR, 0.22));
  ag.addColorStop(1, rgba(AUR, 0));
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = ag;
  ctx.fillRect(0, 0, W, 140);
  ctx.restore();
  // the shore: a rim of broken ice and snow where the mountain meets the fjord
  for (let i = 0; i < 90; i++) {
    const x = r() * W;
    const w = 3 + r() * 8;
    ctx.fillStyle = rgba(r() < 0.5 ? '#cfe2f6' : '#4a668e', 0.6);
    ctx.fillRect(x, SHORE - 1 - r() * 3, w, 1.4 + r() * 1.8);
  }
}

/** The giant in the rock: how far each point of the mountain stands out towards us. Its bulk (a broad dome, falling
 *  away to its outline), the brows over the eyes, the hollows the eyes sit in, the ridge of its nose, its cheeks, the
 *  cave of its mouth. */
const yTopAt = (x: number) => {
  for (let i = 0; i < MASSIF.length - 1; i++) {
    const [ax, ay] = MASSIF[i];
    const [bx, by] = MASSIF[i + 1];
    if (x >= Math.min(ax, bx) && x <= Math.max(ax, bx) && ay < SHORE && by < SHORE) return ay + ((by - ay) * (x - ax)) / (bx - ax || 1);
  }
  return 160;
};
const gauss = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);
/** A ridge along a segment (its height falling off across it). */
const ridgeAlong = (x: number, y: number, ax: number, ay: number, bx: number, by: number, w: number) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  const d = Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
  return Math.exp(-((d / w) ** 2)) * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.85));
};
function faceHeight(x: number, y: number): number {
  const dx = (x - 282) / 330;
  let h = 150 * (1 - dx * dx) * sstep(yTopAt(x) - 4, yTopAt(x) + 120, y);
  // the spurs: sharp ridges running down from the summits to the shore, each a pair of planes (one in the moon's
  // light, one in shade), snow lying on their upper faces
  for (const [ax, ay, bx, by, a, w] of SPURS) h += a * spur(x, y, ax, ay, bx, by, w);
  // the brows: sharp ridges angled down to the middle, overhanging the eyes, snow along their tops
  h += 22 * spur(x, y, 160, 122, 262, 134, 11);
  h += 22 * spur(x, y, 404, 122, 302, 134, 11);
  // the eyes' hollows under them
  for (const [ex, ey] of EYES) h -= 30 * gauss(x, y, ex, ey + 2, 48, 18);
  // the nose: a ridge down between them, broadening
  h += 40 * ridgeAlong(x, y, 282, 126, 282, 206, 12 + Math.max(0, y - 150) * 0.12);
  // the cheeks: two great rounded buttresses
  h += 36 * gauss(x, y, 170, 204, 70, 34) + 36 * gauss(x, y, 394, 204, 70, 34);
  // the mouth's cave and the trough the glacier runs down from it
  h -= 50 * gauss(x, y, MOUTH.x, MOUTH.y, MOUTH.w * 0.5, 12);
  h -= 16 * gauss(x, y, MOUTH.x, (MOUTH.y + SHORE) / 2, 90, 26);
  return h;
}

/** The mountain's spurs: from (ax, ay) down to (bx, by), how high and how wide. */
const SPURS: [number, number, number, number, number, number][] = [
  [284, 8, 284, 112, 26, 44],
  [248, 18, 118, 150, 34, 34],
  [204, 36, 56, 172, 30, 30],
  [160, 54, 14, 206, 28, 28],
  [110, 80, -24, 214, 26, 26],
  [318, 14, 446, 150, 34, 34],
  [388, 52, 522, 172, 30, 30],
  [410, 49, 566, 204, 28, 28],
  [458, 75, 604, 222, 26, 26],
  [150, 126, 104, 252, 26, 30],
  [416, 126, 466, 252, 26, 30],
  [56, 172, 34, 252, 22, 26],
  [522, 172, 540, 252, 22, 26],
];
/** A ridge along a segment with a sharp crest (its height falling off linearly to each side: two planes), dying away
 *  at its lower end. */
function spur(x: number, y: number, ax: number, ay: number, bx: number, by: number, w: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  const d = Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
  return Math.max(0, 1 - d / w) * (1 - t * 0.6);
}

/** The fjord's ice, from the shore to the card's foot: clear black ice with its cracks and drifts, the aurora and the
 *  mountain's snow faintly in it, calm under the text. */
function ice(ctx: Ctx, r: () => number): void {
  groundShade(ctx, { x: 0, y: SHORE - 2, w: W, h: H - SHORE + 2 }, GROUND, { color: '#2a4a66', far: 0.7 }, iceShader({ seed: 4, quiet: 260, sky: '#1e4a5a' }));
  // the mountain and the lights in the black ice: laid back upside down about the shore, blurred (ice isn't glass),
  // fading as we look down into it
  const [rc, rx] = makeCanvas(W, H - SHORE);
  rx.filter = 'blur(2.5px)';
  rx.translate(0, SHORE);
  rx.scale(1, -1);
  rx.drawImage(skyCanvas(), 0, 0);
  rx.globalCompositeOperation = 'lighter';
  rx.drawImage(auroraCanvas(), 0, 0);
  rx.globalCompositeOperation = 'source-over';
  rx.drawImage(mountainCanvas(), 0, 0);
  rx.setTransform(1, 0, 0, 1, 0, 0);
  rx.filter = 'none';
  rx.globalCompositeOperation = 'destination-in';
  const fg = rx.createLinearGradient(0, 0, 0, H - SHORE);
  fg.addColorStop(0, 'rgba(0,0,0,0.34)');
  fg.addColorStop(0.3, 'rgba(0,0,0,0.1)');
  fg.addColorStop(0.6, 'rgba(0,0,0,0)');
  rx.fillStyle = fg;
  rx.fillRect(0, 0, W, H - SHORE);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(rc, 0, SHORE);
  ctx.restore();
  // the aurora's light lying on the ice in long vertical smears under it (a glancing reflection)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 18; i++) {
    const x = r() * W;
    const w = 8 + r() * 26;
    const g = ctx.createLinearGradient(0, SHORE, 0, SHORE + 70 + r() * 90);
    g.addColorStop(0, rgba(AUR, 0.1 + r() * 0.08));
    g.addColorStop(1, rgba(AUR, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - w / 2, SHORE, w, 170);
  }
  ctx.restore();
  // the shore's shadow on the ice under the mountain
  const sg = ctx.createLinearGradient(0, SHORE, 0, SHORE + 18);
  sg.addColorStop(0, rgba('#020610', 0.55));
  sg.addColorStop(1, rgba('#020610', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(0, SHORE, W, 18);
}

/** The sky (with the aurora in it) and the mountain, each painted once: their layers show them, the ice reflects them. */
const skyC = C.slot<HTMLCanvasElement>();
const mountainC = C.slot<HTMLCanvasElement>();
function skyCanvas(): HTMLCanvasElement {
  if (skyC.v) return skyC.v;
  const [c, x] = makeCanvas(W, SHORE + 4);
  sky(x, rng(7));
  skyC.v = c;
  return c;
}
const auroraC = C.slot<HTMLCanvasElement>();
function auroraCanvas(): HTMLCanvasElement {
  if (auroraC.v) return auroraC.v;
  const [c, x] = makeCanvas(W, 200);
  northernLights(x, rng(5));
  auroraC.v = c;
  return c;
}
function mountainCanvas(): HTMLCanvasElement {
  if (mountainC.v) return mountainC.v;
  const [c, x] = makeCanvas(W, SHORE + 6);
  mountain(x, rng(13));
  mountainC.v = c;
  return c;
}

// ——— the live parts ———

/** The giant's eyes at openness o (0…1): burning cold almonds in their crevasses, their light on the hollows and the
 *  brows over them. */
function eyes(ctx: Ctx, o: number, flick: number): void {
  if (o <= 0.01) return;
  for (const [s, [ex, ey]] of [
    [-1, EYES[0]],
    [1, EYES[1]],
  ] as const) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, ex, ey, 70 * (0.6 + o * 0.4), '#2a8aff', 0.45 * o);
    glowFast(ctx, ex, ey - 16, 40, '#8ad8ff', 0.25 * o);
    ctx.restore();
    // the eye: its top lid angled down to the middle (a glare), white-hot to blue
    const h = 12 * o;
    const p = new Path2D();
    p.moveTo(ex - EYE_W, ey + 1);
    p.bezierCurveTo(ex - EYE_W * 0.4, ey - h * (s < 0 ? 0.7 : 1.3), ex + EYE_W * 0.4, ey - h * (s < 0 ? 1.3 : 0.7), ex + EYE_W, ey + 1);
    p.quadraticCurveTo(ex, ey + 3 + h * 0.45, ex - EYE_W, ey + 1);
    const g = ctx.createRadialGradient(ex, ey - h * 0.2, 0, ex, ey, EYE_W);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.3, '#d8f6ff');
    g.addColorStop(0.75, '#4ab8ff');
    g.addColorStop(1, '#1a5ad0');
    ctx.save();
    ctx.globalAlpha *= Math.min(1, o * 1.6);
    ctx.fillStyle = g;
    ctx.fill(p);
    // (a hard white core, flickering a hair)
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, ex, ey - h * 0.1, 10 + flick * 2, '#ffffff', 0.7 * o);
    ctx.restore();
  }
}

/** The breath: billows of frost pouring out of the mouth and down the glacier (k: 0…1 through it). */
function breath(ctx: Ctx, puffs: HTMLCanvasElement[], k: number): void {
  if (k <= 0 || k >= 1) return;
  const N = 14;
  for (let i = 0; i < N; i++) {
    // (each billow's own path: out of the mouth, down and spreading)
    const u = (k * 1.6 - i * 0.06 + 1) % 1;
    if (u <= 0) continue;
    const side = ((i * 7) % 5) / 4 - 0.5;
    const x = MOUTH.x + side * (20 + u * 160);
    const y = MOUTH.y + u * (SHORE - MOUTH.y + 14);
    const s = 26 + u * 74;
    const a = Math.sin(Math.PI * u) * Math.sin(Math.PI * k) * 0.9;
    ctx.globalAlpha = a;
    ctx.drawImage(puffs[i % puffs.length], x - s / 2, y - s / 2, s, s * 0.8);
  }
  ctx.globalAlpha = 1;
}

/** The front of frost rolling across the ice at y (and the mist and rime it leaves behind it, `after` 0…1 how much is
 *  left), seen in perspective: big near, small far. */
function front(ctx: Ctx, puffs: HTMLCanvasElement[], y: number, a: number, after: number, t: number): void {
  // behind it: the ice rimed white, a mist lying over it
  if (after > 0) {
    const yb = Math.min(H, y);
    const g = ctx.createLinearGradient(0, SHORE, 0, yb);
    g.addColorStop(0, rgba('#e8f6ff', 0.32 * after));
    g.addColorStop(0.7, rgba('#e8f6ff', 0.2 * after));
    g.addColorStop(1, rgba('#e8f6ff', 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, SHORE, W, yb - SHORE);
  }
  // (no cut-off once its crest is past the card's foot: its body still lies over the near ice, and goes as it fades)
  if (a <= 0) return;
  // the front: a wave of white rolling across the card, its crest bright, billows of frost and snow thrown up off it
  // and curling over (each turns over on itself as it goes)
  const z = (H - GROUND.horizon) / Math.max(4, y - GROUND.horizon);
  const s = Math.max(30, 240 / z);
  // (its body: a band of frost behind the crest)
  const bg = ctx.createLinearGradient(0, y - s * 0.9, 0, y + s * 0.4);
  bg.addColorStop(0, rgba('#f4fbff', 0));
  bg.addColorStop(0.55, rgba('#f4fbff', 0.3 * a));
  bg.addColorStop(0.75, rgba('#ffffff', 0.6 * a));
  bg.addColorStop(1, rgba('#ffffff', 0));
  ctx.fillStyle = bg;
  ctx.fillRect(0, y - s * 0.9, W, s * 1.3);
  const n = Math.ceil(W / (s * 0.4)) + 2;
  for (let i = 0; i < n; i++) {
    const x = -s * 0.4 + i * s * 0.4 + ((i * 37) % 11) * 0.8;
    const roll = Math.sin(t * w(6) + i * 1.7);
    const ss = s * (0.85 + (0.35 * ((i * 13) % 7)) / 6);
    ctx.globalAlpha = a * (0.42 + 0.18 * roll);
    ctx.drawImage(puffs[i % puffs.length], x - ss / 2, y - ss * 0.8 + roll * s * 0.05, ss, ss * 0.8);
    // (spray thrown up ahead of it)
    ctx.globalAlpha = a * 0.35;
    const sp = ss * 0.35;
    ctx.drawImage(puffs[(i + 2) % puffs.length], x - sp / 2 + roll * 4, y - ss * 1.05 - Math.abs(roll) * s * 0.12, sp, sp * 0.8);
  }
  ctx.globalAlpha = 1;
  // (its crest glittering: ice crystals catching the moon, here and there along it)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const x = (i * 71 + ((i * i * 13) % 37)) % W;
    const tw = Math.max(0, Math.sin(t * w(9) + i * 2.1));
    glowFast(ctx, x, y - s * 0.3 - ((i * 7) % 5) * s * 0.06, 2 + s * 0.04, '#ffffff', 0.6 * a * tw);
  }
  ctx.restore();
}

/** A foot at its moment: its shadow on the ice, the foot (frozen from the toes up as far as `ice` says), its ice
 *  cracking off in shards. */
function hopper(ctx: Ctx, f: Hopper, img: HTMLCanvasElement, iced: HTMLCanvasElement, s: { lift: number; ice: number; shatter: number; coat?: number }): void {
  const b = fbox(f);
  // its reflection in the black ice under it, faint and blurred
  const kr = 1 / (1 + s.lift / (f.w * 0.5));
  ctx.save();
  ctx.globalAlpha *= 0.16 * kr;
  ctx.translate(0, (f.y + f.w * 0.12) * 1.7);
  ctx.scale(1, -0.7);
  ctx.drawImage(s.ice > 0.5 ? iced : img, f.x - b.w / 2, f.y + f.w * 0.12 - b.h - s.lift, b.w, b.h);
  ctx.restore();
  // its shadow on the ice, smaller and fainter the higher it is
  const k = kr;
  ctx.fillStyle = rgba('#020814', 0.45 * k);
  ctx.beginPath();
  ctx.ellipse(f.x + f.w * 0.05, f.y + f.w * 0.04, f.w * 0.5 * k, f.w * 0.09 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  // (a little squash as it lands)
  const sq = s.ice > 0 ? 1 : 1 - 0.1 * (1 - Math.min(1, s.lift / (f.w * 0.08)));
  const dh = b.h * sq;
  const dy = f.y + f.w * 0.12 - dh - s.lift;
  const dw = b.w / Math.sqrt(sq);
  ctx.drawImage(img, f.x - dw / 2, dy, dw, dh);
  if (s.ice > 0) {
    // (the rime from the toes up: the iced picture's lower rows)
    const rows = img.height * Math.min(1, s.ice * 1.05);
    const al = ctx.globalAlpha;
    ctx.globalAlpha = al * (s.coat ?? 1);
    ctx.drawImage(iced, 0, img.height - rows, img.width, rows, f.x - dw / 2, dy + dh * (1 - rows / img.height), dw, (dh * rows) / img.height);
    ctx.globalAlpha = al;
  }
  if (s.shatter > 0 && s.shatter < 1) {
    // its shell in shards: flung out and falling, turning, fading
    const sz = f.w * 0.07;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + i;
      const v = f.w * (0.5 + ((i * 7) % 5) * 0.12);
      ctx.save();
      ctx.globalAlpha *= 1 - s.shatter;
      ctx.translate(f.x + Math.cos(a) * v * s.shatter, dy + dh * 0.6 + Math.sin(a) * v * 0.5 * s.shatter + f.w * 1.2 * s.shatter * s.shatter);
      ctx.rotate(s.shatter * 6 + i);
      ctx.fillStyle = '#d8f2ff';
      ctx.beginPath();
      ctx.moveTo(-sz, -sz * 0.4);
      ctx.lineTo(sz * 0.8, -sz * 0.6);
      ctx.lineTo(sz * 0.2, sz);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

/** Snow falling softly over everything. */
const flake = (c: CanvasRenderingContext2D, s: number) => {
  c.fillStyle = 'rgba(236,246,255,0.8)';
  c.fillRect(-s / 2, -s / 2, s, s);
};

// ——— the still ———

/** The still: the eyes open, the front gone by, every foot frozen where it was, hanging in the mist. */
function stillMoment(ctx: Ctx): void {
  eyes(ctx, 0.9, 0);
  front(ctx, [], 430, 0, 0.75, 0);
  FEET.forEach((f, i) => hopper(ctx, f, footImg(f), iceImg(f), { lift: hopAt(f, FREEZE[i]), ice: 1, shatter: 0 }));
}

// ——— the card ———

export const FROSTGIANT_CARD: CardSceneSpec = {
  id: 'frostgiant',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 282, y: 190, r: 110 },
  budget: 5.5 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'sky', depth: 1, box: { x: 0, y: 0, w: W, h: SHORE + 4 }, draw: (ctx) => ctx.drawImage(skyCanvas(), 0, 0) },
    { id: 'aurora', depth: 0.95, motion: 'sprite', blend: 'lighter', box: { x: 0, y: 0, w: W, h: 200 }, draw: (ctx) => ctx.drawImage(auroraCanvas(), 0, 0) },
    { id: 'mountain', depth: 0.75, box: { x: 0, y: 0, w: W, h: SHORE + 6 }, draw: (ctx) => ctx.drawImage(mountainCanvas(), 0, 0) },
    { id: 'ice', depth: 0.6, box: { x: 0, y: SHORE - 2, w: W, h: H - SHORE + 2 }, draw: (ctx, r) => ice(ctx, r) },
    {
      // the still's moment (reduced motion; live, the top drawing plays it)
      id: 'moment', stillOnly: true,
      depth: 0.45,
      motion: 'sprite',
      box: { x: 0, y: 60, w: W, h: 380 },
      draw: (ctx) => stillMoment(ctx),
    },
    ...FEET.flatMap((f) => [
      { id: `f-${f.id}`, depth: 0.45, motion: 'sprite' as const, liveOnly: true, box: { x: 0, y: 0, w: fbox(f).w, h: fbox(f).h }, draw: (ctx: Ctx) => ctx.drawImage(footImg(f), 0, 0) },
      { id: `i-${f.id}`, depth: 0.45, motion: 'sprite' as const, liveOnly: true, box: { x: 0, y: 0, w: fbox(f).w, h: fbox(f).h }, draw: (ctx: Ctx) => ctx.drawImage(iceImg(f), 0, 0) },
    ]),
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#5a8ac8', 0.05, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.5, '#02040c', 0.45),
};

/** A canvas of a sprite's image. */
function canvasOf(img: CanvasImageSource, w0: number, h0: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(w0, h0);
  x.drawImage(img, 0, 0, w0, h0);
  return c;
}

// ——— the cold's own life between the beats (live only) ———

/** Where the wind tears snow off the giant's crest: peaks and brows along its skyline (x, y, how big). */
const DRIFTS: [number, number, number][] = [
  [160, 56, 0.7],
  [206, 38, 0.85],
  [250, 20, 1],
  [286, 10, 1.1],
  [320, 16, 1],
  [364, 37, 0.85],
  [412, 51, 0.75],
  [458, 77, 0.6],
];
const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Spindrift: the night wind tearing snow off the giant's crest in long plumes streaming away to the right and up,
 *  white in the moonlight against the dark sky: each plume a run of streaks drawn out along the wind, bright where it
 *  leaves the ridge and thinning to nothing (each streak a lane coming round whole each loop: no join). */
function spindrift(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  DRIFTS.forEach(([x0, y0, big], j) => {
    const gust = 0.7 + 0.3 * Math.sin(t * w((Math.PI * 2) / LOOP) + j * 1.3);
    const N = 9;
    for (let i = 0; i < N; i++) {
      const turns = j % 3 === 1 ? 2 : 1;
      const u = (((t / LOOP) * turns + i / N + hash(j) * 0.5) % 1 + 1) % 1;
      const len = (90 + big * 80) * gust;
      const x = x0 - 4 + u * len;
      const y = y0 + 4 - u * (16 + big * 12) + Math.sin(u * 7 + i + j) * 2.5;
      const a = Math.min(1, u * 5) * (1 - u) ** 1.3 * big * gust;
      const rx = (6 + u * 26) * big;
      const ry = (1.6 + u * 5) * big;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.18);
      ctx.scale(1, ry / rx);
      // (the plume's body: a soft streak of blown snow; its core: the moon on the densest of it)
      glowFast(ctx, 0, 0, rx, '#dcecff', 0.62 * a);
      glowFast(ctx, -rx * 0.2, 0, rx * 0.45, '#ffffff', 0.5 * a * (1 - u));
      ctx.restore();
    }
    // (fine crystals flung off with it, glinting)
    for (let i = 0; i < 6; i++) {
      const u = (((t / LOOP) * 2 + i / 6 + hash(j + 9)) % 1 + 1) % 1;
      const x = x0 + u * (100 + big * 80);
      const y = y0 + 2 - u * 22 + Math.sin(u * 11 + i) * 4;
      const tw = 0.5 + 0.5 * Math.sin(t * w(13 + i) + i + j);
      const k = Math.sin(Math.PI * u) * tw * big;
      glowFast(ctx, x, y, 3, '#ffffff', k * 0.8);
      ctx.fillStyle = rgba('#ffffff', Math.min(1, k));
      ctx.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
    }
  });
  ctx.restore();
}

/** Mist lying on the ice: low banks of frost-mist drifting slowly across the fjord round the feet, the "glittering
 *  mist" the statues hang in, there all loop and thicker while they hang frozen (lanes whole each loop). */
function iceMist(ctx: Ctx, puffs: HTMLCanvasElement[], t: number, near: boolean): void {
  const hold = sstep(T.front1 - 0.6, T.front1, t) * (1 - sstep(T.crack - 0.2, T.crack + 0.4, t));
  for (let i = 0; i < 14; i++) {
    const u = (((t / LOOP) + i / 14 + hash(i + 30) * 0.07) % 1 + 1) % 1;
    const y = 262 + hash(i + 31) * 110;
    // (the far banks behind the feet, the near ones in front of them: the feet hang in it)
    if (y >= 292 !== near) continue;
    const d = (y - 250) / 130;
    const x = -80 + u * (W + 160) + (hash(i + 32) - 0.5) * 40;
    const s = 90 + d * 120;
    const a = Math.sin(Math.PI * u) * (0.1 + 0.16 * hold);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.drawImage(puffs[i % puffs.length], x - s / 2, y - s * 0.16, s, s * 0.32);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a * 0.5;
    ctx.drawImage(puffs[i % puffs.length], x - s / 2, y - s * 0.16, s, s * 0.32);
    ctx.restore();
  }
}

/** Diamond dust: ice crystals hanging in the air over the fjord, turning and catching the moon and the aurora, a few
 *  at a time (whole turns a loop). */
function diamondDust(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 54; i++) {
    const turns = 1 + Math.floor(hash(i + 50) * 2);
    const u = (((t / LOOP) * turns + hash(i + 51)) % 1 + 1) % 1;
    const x = hash(i + 52) * W + Math.sin(u * Math.PI * 2 + i) * 10 + (u - 0.5) * 30;
    const y = 120 + hash(i + 53) * 330 + (u - 0.5) * 24;
    const spin = Math.floor(3 + hash(i + 54) * 5);
    const tw = Math.max(0, Math.sin(t * w((Math.PI * 2 * spin) / LOOP) + i * 2.1)) ** 4;
    const a = Math.sin(Math.PI * u) * (0.25 + 0.75 * tw);
    const col = i % 4 ? '#e6f4ff' : AUR;
    glowFast(ctx, x, y, 2.5 + tw * 5, col, a);
    if (tw > 0.5) {
      // (a star of light as it flashes)
      ctx.strokeStyle = rgba('#ffffff', (tw - 0.5) * a);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x - 5 * tw, y);
      ctx.lineTo(x + 5 * tw, y);
      ctx.moveTo(x, y - 5 * tw);
      ctx.lineTo(x, y + 5 * tw);
      ctx.stroke();
    }
  }
  ctx.restore();
}

registerCardScene(FROSTGIANT_CARD, (k) => {
  const moment = k.sprite('moment');
  const aur = k.sprite('aurora');
  moment.visible = k.calm;
  const fImg = FEET.map((f) => canvasOf(k.image(`f-${f.id}`).img, fbox(f).w, fbox(f).h));
  const iImg = FEET.map((f) => canvasOf(k.image(`i-${f.id}`).img, fbox(f).w, fbox(f).h));
  const puffs = billows('#e6f4ff', true);
  const snow = fallingLive({ box: { x: 0, y: -10, w: W, h: H + 10 }, n: 40, v: [14, 30], size: [1.2, 2.6], draw: flake });
  let t = 0;
  return {
    loop: LOOP,
    update(dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
      // the aurora breathing and drifting
      aur.alpha = 0.8 + 0.2 * Math.sin((t / LOOP) * Math.PI * 2 * 2);
      aur.x = Math.sin((t / LOOP) * Math.PI * 2) * 6;
      snow.update(dt, k.calm);
    },
    draw(ctx) {
      if (k.calm) return;
      const o = openAt(t);
      ctx.save();
      ctx.translate(...k.shift(0.75));
      eyes(ctx, o, Math.sin(t * w(23)));
      spindrift(ctx, t);
      // (snow sloughing off the brows as they open)
      const slough = sstep(T.open, T.opened + 0.4, t) * (1 - sstep(T.opened + 0.2, T.opened + 1.2, t));
      if (slough > 0) {
        for (const [ex, ey] of EYES)
          for (let i = 0; i < 4; i++) {
            const u = sstep(T.open + i * 0.1, T.opened + 0.8 + i * 0.1, t);
            ctx.globalAlpha = slough * 0.7;
            const s = 12 + u * 20;
            ctx.drawImage(puffs[i], ex - 40 + i * 24 - s / 2, ey - 34 + u * 70, s, s * 0.8);
          }
        ctx.globalAlpha = 1;
      }
      breath(ctx, puffs, sstep(T.breath, T.breath + 0.1, t) * (1 - sstep(T.front1 - 0.6, T.front1, t)) > 0 ? (t - T.breath) / (T.front1 - T.breath) : 0);
      ctx.restore();
      // the frost on the ice, and its front
      ctx.save();
      ctx.translate(...k.shift(0.55));
      const after = sstep(T.front0, T.front0 + 0.4, t) * (1 - sstep(T.crack - 0.4, T.crack + 0.9, t));
      front(ctx, puffs, frontY(t), sstep(T.front0, T.front0 + 0.2, t) * (1 - sstep(T.front1 - 0.3, T.front1, t)), after, t);
      ctx.restore();
      // the feet, far to near
      ctx.save();
      ctx.translate(...k.shift(0.4));
      iceMist(ctx, puffs, t, false);
      FEET.forEach((f, i) => hopper(ctx, f, fImg[i], iImg[i], footAt(f, i, t)));
      iceMist(ctx, puffs, t, true);
      // (the mist glittering round them while they hang frozen)
      const hold = sstep(T.front1 - 0.6, T.front1, t) * (1 - sstep(T.crack - 0.2, T.crack + 0.3, t));
      if (hold > 0) {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 26; i++) {
          const x = (i * 97) % W;
          const y = 250 + ((i * 61) % 140);
          const tw = Math.max(0, Math.sin(t * 5 + i * 2.3));
          glowFast(ctx, x, y, 3, '#ffffff', tw * hold * 0.6);
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      diamondDust(ctx, t);
      ctx.restore();
      snow.draw(ctx, t);
    },
  };
});
