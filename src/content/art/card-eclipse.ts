// Total Eclipse's card (Legendary: full art, layered, tilting). The concept gate's pick (run 5, "the big-toe
// eclipse"): the eclipse *is* a foot. Looking up from a summer meadow at noon, a colossal foot, miles high, comes down
// out of the sky and its toes slide over the sun: the daylight drains to a violet dusk with a sunset all round the
// horizon, the stars come out, the corona flares round its toes in white fire, and the feet on the meadow's crest, who
// were hopping, freeze where they stand, stunned, stars circling over them (every foot hurt and stunned). Then the
// diamond ring blazes out from between two toes, and as the foot lifts away the day floods back.
//
// Far to near: the noon sky with its sun and clouds, the far hills (1), the meadow's slope and its crest (0.7), the
// giant foot (0.85: far, in the air), the feet on the crest (0.45). Live, the top drawing lays the night over the day
// (the eclipse's own sky, `totality`), the corona and the giant foot (its day and night looks, its rim of corona light)
// and the crowd (day and night looks, each hopping on its own beat or stunned). Reduced motion: the still (totality).
//
// One loop, 9 s: day, the giant foot coming down (its toes crossing the sun, the light failing), totality (the corona,
// the stars, the crowd stunned), the diamond ring as it slides, the foot lifting away, day.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, loopRate, twinkles } from '../../art/scene/cardLive';
import { dizzy } from '../../art/scene/fx';
import { SPLIT, glowFast } from '../../art/scene/kit';
import { eclipse } from '../../art/scene/space';
import { rimLit } from '../../art/scene/burn';
import { type Ground, farRidges, land, skyLight, wideSky } from '../../art/scene/world';
import { cloud } from '../../art/scene/sky';
import { STANCES, drawFigure } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn } from './cardBits';
import { H, W } from './cardSky';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('eclipse');

const HORIZON = 300;
const G: Ground = { horizon: HORIZON, vx: W / 2, foot: H, w: W };
const SKY = { horizon: HORIZON, kind: 'noon' as const, light: [0.5, -0.45] as [number, number], rows: 3, clouds: 0.8 };
const LT = skyLight({ x: 0, y: 0, w: W, h: HORIZON }, SKY);
/** The sun (where the sky's light puts it). */
const SUN = { x: Math.round(LT.x), y: Math.round(LT.y), r: 20 };
const LOOP = 9;
const w = (rate: number) => loopRate(LOOP, rate);

// ——— the meadow ———

/** The crest's line across the card: the meadow rises to it from the foot of the card, the sky beyond. */
const crestY = (x: number): number => 287 + 9 * ((x - 290) / 280) ** 2 + Math.sin(x * 0.031) * 1.6;

function crestPath(): Path2D {
  const p = new Path2D();
  p.moveTo(-10, H + 10);
  for (let x = -10; x <= W + 10; x += 4) p.lineTo(x, crestY(x));
  p.lineTo(W + 10, H + 10);
  p.closePath();
  return p;
}

/** The meadow's slope: grass lit from the high sun behind it (a bright edge along the crest, the slope towards us in
 *  the sky's blue shade), going darker and taller towards us, flowers in it, a few tall stems near. */
function meadow(ctx: Ctx, r: () => number): void {
  const p = crestPath();
  ctx.save();
  ctx.clip(p);
  const g = ctx.createLinearGradient(0, 280, 0, H);
  g.addColorStop(0, '#7ea43a');
  g.addColorStop(0.12, '#56802c');
  g.addColorStop(0.45, '#2e5220');
  g.addColorStop(1, '#14281a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 270, W, H - 270);
  // patches: clover darker, sunlit tussocks lighter, drifting across the slope
  for (let i = 0; i < 90; i++) {
    const y = 290 + r() ** 1.3 * (H - 290);
    const x = r() * W;
    const s = 10 + (y - 280) * 0.35 * (0.5 + r());
    ctx.fillStyle = rgba(r() < 0.5 ? '#1e3a14' : '#6a9a34', 0.12 + r() * 0.12);
    ctx.beginPath();
    ctx.ellipse(x, y, s * 1.6, s * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // blades: short and fine near the crest, longer and broader towards us, each lit on its tip from behind
  ctx.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const y = 286 + r() ** 1.7 * (H - 286);
    const x = r() * (W + 20) - 10;
    const near = (y - 286) / (H - 286);
    const len = 3 + near * 26 * (0.6 + r() * 0.8);
    const lean = (r() - 0.45) * len * 0.5;
    const dark = mix('#1a3412', '#3e6a22', r());
    ctx.strokeStyle = rgba(dark, 0.55 + near * 0.3);
    ctx.lineWidth = 0.6 + near * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * 0.3, y - len * 0.6, x + lean, y - len);
    ctx.stroke();
    if (r() < 0.35) {
      ctx.strokeStyle = rgba('#d8f08a', 0.35 * (1 - near * 0.6));
      ctx.lineWidth = 0.5 + near * 0.6;
      ctx.beginPath();
      ctx.moveTo(x + lean * 0.7, y - len * 0.7);
      ctx.lineTo(x + lean, y - len);
      ctx.stroke();
    }
  }
  // flowers: buttercups and daisies, smaller towards the crest
  for (let i = 0; i < 160; i++) {
    const y = 292 + r() ** 1.4 * (H - 300);
    const x = r() * W;
    const s = 0.8 + ((y - 290) / (H - 290)) * 3.2;
    ctx.fillStyle = r() < 0.6 ? '#f4d23a' : '#f6f2e4';
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // the crest: its edge of grass against the sky, backlit by the sun (a bright line of light along the tops)
  ctx.save();
  ctx.lineCap = 'round';
  for (let x = -6; x < W + 6; x += 1.6) {
    const y = crestY(x) + 1;
    const len = 3 + r() * 5;
    const lean = (r() - 0.5) * 3;
    ctx.strokeStyle = '#4e7426';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y + 2);
    ctx.lineTo(x + lean, y - len);
    ctx.stroke();
    ctx.strokeStyle = rgba('#fff4c0', 0.55);
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(x + lean * 0.6, y - len * 0.6);
    ctx.lineTo(x + lean, y - len);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the crowd on the crest ———

/** The feet on the crest: each one's roster id, where it stands (x; its contact on the crest) and its width. */
const CROWD = [
  { id: 'tina', x: 44, w: 44, dy: 2 },
  { id: 'bob', x: 112, w: 58, dy: 5 },
  { id: 'patty', x: 168, w: 40, dy: -1 },
  { id: 'baby', x: 226, w: 34, dy: 0 },
  { id: 'harold', x: 352, w: 60, dy: 6 },
  { id: 'clara', x: 424, w: 42, dy: 0 },
  { id: 'garlicgary', x: 502, w: 50, dy: 3 },
].map((f) => ({ ...f, y: crestY(f.x) + 3 + f.dy }));
/** A crowd foot's sprite box (its leg fading up). */
const crowdBox = (f: (typeof CROWD)[number]) => ({ x: f.x - f.w * 0.75, y: f.y - f.w * 1.75, w: f.w * 1.5, h: f.w * 1.85 });

/** One foot of the crowd, looking up: by day backlit by the high sun (a bright rim over its top, its front in the
 *  sky's cool shade); in the eclipse a dark shape caught by the violet and the sunset round the horizon. */
function crowdFoot(ctx: Ctx, f: (typeof CROWD)[number], night: boolean): void {
  const b = crowdBox(f);
  const [c, x] = makeCanvas(Math.ceil(b.w * 2), Math.ceil(b.h * 2));
  x.scale(2, 2);
  x.translate(-b.x, -b.y);
  footIn(x, f.id, STANCES.awe, f.x, f.y, f.w, (g) => {
    g.fillStyle = night ? 'rgba(34,26,84,0.62)' : 'rgba(70,100,150,0.22)';
    g.fillRect(b.x, b.y, b.w, b.h);
  }, { leg: 70, rim: night ? { from: [0, 1], col: '#e88a6a', a: 0.7, w: 2, soft: 1 } : { from: [0, -1], col: '#fff2c4', a: 0.95, w: 3, soft: 1 } });
  // the leg fades up into the sky
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'destination-out';
  const g = x.createLinearGradient(0, 0, 0, c.height * 0.4);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height * 0.4);
  ctx.drawImage(c, b.x, b.y, b.w, b.h);
}

// ——— the giant foot ———

/** The giant foot where it stops over the sun: its toes' contact line (x, y) and its width; Bob, miles high. */
const GIANT = { x: 300, y: 196, w: 330 };
/** Its sprites' box: the foot and its leg up off the top of the card. */
const GB = { x: GIANT.x - Math.round(GIANT.w * 0.62), y: -30, w: Math.round(GIANT.w * 1.24), h: GIANT.y + 16 + 30 };

const giantCache = C.slot<HTMLCanvasElement>();
/** The giant foot itself, unlit (its silhouette and its own detail), on a canvas of GB at 1 px a unit. */
function giantRaw(): HTMLCanvasElement {
  if (giantCache.v) return giantCache.v;
  const [c, x] = makeCanvas(GB.w, GB.h);
  x.translate(-GB.x, -GB.y);
  drawFigure(x, 'bob', STANCES.rest, GIANT.x, GIANT.y, GIANT.w, { leg: 120 });
  giantCache.v = c;
  return c;
}

/** The giant foot by day: Bob himself (his skin, his toes, his nails, his own shading), the sun behind him so his
 *  front is in his own shade and takes the sky's cool blue, the air between taking a little more of him the higher up
 *  he is; the sun shining through his skin's thin edges (a warm glow round his outline), his toes' undersides catching
 *  the meadow's green. In the eclipse: dark, the violet of the corona and the sunset round the horizon in his skin,
 *  a thin cold rim all round him. */
function giantLook(night: boolean): HTMLCanvasElement {
  const raw = giantRaw();
  const [c, x] = makeCanvas(GB.w, GB.h);
  x.drawImage(raw, 0, 0);
  // (his toes' row: the lower part of him, where his form shows most)
  const toeTop = GIANT.y - GIANT.w * 0.32 - GB.y;
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = night ? '#8070b8' : '#b4bcdc';
  x.fillRect(0, 0, GB.w, GB.h);
  x.globalCompositeOperation = 'source-atop';
  const ag = x.createLinearGradient(0, 0, 0, GB.h);
  if (night) {
    ag.addColorStop(0, 'rgba(10,10,30,0.8)');
    ag.addColorStop(toeTop / GB.h, 'rgba(22,16,50,0.5)');
    ag.addColorStop(1, 'rgba(40,26,60,0.3)');
  } else {
    ag.addColorStop(0, 'rgba(118,154,208,0.62)');
    ag.addColorStop(toeTop / GB.h, 'rgba(100,130,186,0.2)');
    ag.addColorStop(1, 'rgba(90,116,170,0.08)');
  }
  x.fillStyle = ag;
  x.fillRect(0, 0, GB.w, GB.h);
  if (!night) {
    // the meadow's green bounced up under its toes
    const bg = x.createLinearGradient(0, GB.h - 50, 0, GB.h);
    bg.addColorStop(0, 'rgba(120,170,90,0)');
    bg.addColorStop(1, 'rgba(120,170,90,0.2)');
    x.fillStyle = bg;
    x.fillRect(0, 0, GB.w, GB.h);
  }
  // (kept to its silhouette: the multiply painted the whole canvas)
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(raw, 0, 0);
  x.globalCompositeOperation = 'source-over';
  return night
    ? rimLit(c, [
        { from: [0, -1], col: '#a08cf0', w: 4, soft: 2, a: 0.7 },
        { from: [0, 1], col: '#e0907a', w: 4, soft: 2, a: 0.6 },
        { from: [-1, 0], col: '#a08cf0', w: 3, soft: 2, a: 0.5 },
        { from: [1, 0], col: '#a08cf0', w: 3, soft: 2, a: 0.5 },
      ])
    : rimLit(c, [
        { from: [0.1, -1], col: '#fff2d0', w: 4, soft: 2, a: 0.75 },
        { from: [-1, 0.2], col: '#ff9a7a', w: 3, soft: 2, a: 0.45 },
        { from: [1, 0.2], col: '#ff9a7a', w: 3, soft: 2, a: 0.45 },
      ]);
}

/** Clouds drifting across the giant's shin (in front of him: he's miles up, standing in the weather), lit by the sun
 *  over them; on a canvas of the card's top. */
const WB = { x: 0, y: 0, w: W, h: 100 };
function shinClouds(ctx: Ctx): void {
  const r = rng(61);
  for (const [cx, cy, cw, ch] of [
    [150, 52, 200, 40],
    [410, 66, 220, 34],
    [300, 26, 160, 26],
  ])
    cloud(ctx, r, cx, cy, cw, ch, { lit: '#ffffff', body: '#d4e0ee', shadow: '#8aa0c0', sunX: SUN.x, sunY: SUN.y - 60, kind: 'cumulus', rim: 0.5, depth: 0.25, air: LT.air, a: 0.92, wisp: 0.6 });
}

/** The corona's light round the giant foot's edge where it covers the sun (lighter), at totality. */
function giantRim(): HTMLCanvasElement {
  const raw = giantRaw();
  const [e, ex] = makeCanvas(GB.w, GB.h);
  // its edge: the silhouette less itself shrunk (eroded by moving it each way)
  ex.drawImage(raw, 0, 0);
  ex.globalCompositeOperation = 'destination-out';
  const [er, erx] = makeCanvas(GB.w, GB.h);
  erx.drawImage(raw, 0, 0);
  erx.globalCompositeOperation = 'destination-in';
  for (const [dx, dy] of [
    [3, 0],
    [-3, 0],
    [0, 3],
    [0, -3],
    [2, 2],
    [-2, -2],
    [2, -2],
    [-2, 2],
  ])
    erx.drawImage(raw, dx, dy);
  ex.drawImage(er, 0, 0);
  // white-violet, strongest near the sun, fading along the outline away from it
  ex.globalCompositeOperation = 'source-in';
  const sx = SUN.x - GB.x;
  const sy = SUN.y - GB.y;
  const g = ex.createRadialGradient(sx, sy, 0, sx, sy, 190);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(230,220,255,0.85)');
  g.addColorStop(0.6, 'rgba(180,150,255,0.35)');
  g.addColorStop(1, 'rgba(160,130,255,0)');
  ex.fillStyle = g;
  ex.fillRect(0, 0, GB.w, GB.h);
  // softened into a glow just outside and inside the edge
  const [c, x] = makeCanvas(GB.w, GB.h);
  x.filter = 'blur(3px)';
  x.drawImage(e, 0, 0);
  x.filter = 'blur(1px)';
  x.drawImage(e, 0, 0);
  x.filter = 'none';
  x.drawImage(e, 0, 0);
  return c;
}

/** The corona's box (lighter): round the sun. */
const CB = { x: SUN.x - SUN.r * 7, y: SUN.y - SUN.r * 7, w: SUN.r * 14, h: SUN.r * 14 };

/** Where the diamond ring's bead shows: the sun's limb in the gap between two toes as the foot slides on. */
const BEAD = { x: 279, y: 179 };

/** The night of the eclipse over the card: its own sky above the crest (stars, the sunset all round the horizon) and
 *  the meadow darkened (on a canvas of the card). */
function nightSky(ctx: Ctx, r: () => number): void {
  ctx.save();
  const sky = new Path2D();
  sky.moveTo(-10, -10);
  sky.lineTo(W + 10, -10);
  for (let x = W + 10; x >= -10; x -= 4) sky.lineTo(x, crestY(x) + 1);
  sky.closePath();
  ctx.save();
  ctx.clip(sky);
  wideSky(ctx, r, { x: 0, y: 0, w: W, h: HORIZON }, { horizon: HORIZON, kind: 'totality', light: [0.5, -0.45] });
  // Venus and Jupiter out beside it
  glowFast(ctx, SUN.x - 150, SUN.y + 40, 6, '#fff6e8', 0.9);
  glowFast(ctx, SUN.x + 170, SUN.y - 70, 5, '#ffe8c8', 0.8);
  ctx.restore();
  ctx.clip(crestPath());
  const g = ctx.createLinearGradient(0, 280, 0, H);
  g.addColorStop(0, 'rgba(60,40,96,0.5)');
  g.addColorStop(0.3, 'rgba(30,24,70,0.6)');
  g.addColorStop(1, 'rgba(8,6,22,0.78)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 270, W, H - 270);
  ctx.restore();
}

// ——— the timeline ———

const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** The story at u (0…1 round the loop): how far down the giant foot is and its slide, how dark, the crowd's stun, the
 *  diamond ring. */
function at(u: number): { down: number; dx: number; dy: number; dark: number; stun: number; bead: number; corona: number } {
  const down = sstep(0.06, 0.36, u) * (1 - sstep(0.74, 0.97, u));
  // (it comes down from the upper left, slides on a little at the end of totality, and goes up and away to the right)
  const slide = sstep(0.6, 0.72, u) * 16;
  const dx = u < 0.5 ? -110 * (1 - down) : slide + 120 * (1 - down);
  const dy = -300 * (1 - down) ** 1.4;
  const dark = sstep(0.24, 0.38, u) * (1 - sstep(0.68, 0.84, u));
  const corona = sstep(0.34, 0.4, u) * (1 - sstep(0.66, 0.72, u));
  const stun = sstep(0.36, 0.4, u) * (1 - sstep(0.74, 0.8, u));
  const bead = Math.exp(-(((u - 0.685) / 0.025) ** 2));
  return { down, dx, dy, dark, stun, bead, corona };
}

// ——— the card ———

/** The dizzy stars over the stunned crowd, still (the still's; live they circle). */
const DIZZY = { x: 0, y: 170, w: W, h: 110 };
const dizzyOver = (ctx: Ctx, f: (typeof CROWD)[number], ph: number) => {
  const y = f.y - f.w * 1.25;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, f.x, y, f.w * 0.6, '#ffcc40', 0.12 * ctx.globalAlpha);
  ctx.restore();
  dizzy(ctx, f.x, y, f.w * 0.6, 3, ph, '#ffe680');
};

// The still is totality: the night, the corona, the giant foot dark with its rim of light, the crowd stunned. Live,
// the day's looks (liveOnly) cross-fade with them as the light fails and comes back.
export const ECLIPSE_CARD: CardSceneSpec = {
  id: 'eclipse',
  frame: 'full',
  motion: 'tilt',
  focus: { x: SUN.x, y: 186, r: 100 },
  budget: 6.25 * 1048576,
  layers: [
    {
      id: 'sky',
      depth: 1,
      box: { x: 0, y: 0, w: W, h: HORIZON + 12 },
      draw(ctx, r) {
        wideSky(ctx, r, { x: 0, y: 0, w: W, h: HORIZON }, SKY);
        farRidges(ctx, r, 0, W, { horizon: HORIZON, kind: 'hills', n: 3, h: 26, col: '#3a5a3a', air: LT.air, light: [LT.x, LT.y], lightCol: LT.col });
      },
    },
    {
      id: 'meadow',
      depth: 0.7,
      box: { x: 0, y: 270, w: W, h: H - 270 },
      draw(ctx, r) {
        land(ctx, r, { x: 0, y: HORIZON - 4, w: W, h: 30 }, G, { kind: 'plains', col: '#5a8a34', air: LT.air, light: [LT.x, LT.y], lightCol: LT.col, seed: 4 });
        meadow(ctx, r);
      },
    },
    { id: 'night', depth: 0.9, motion: 'sprite', box: { x: 0, y: 0, w: W, h: H }, draw: (ctx, r) => nightSky(ctx, r) },
    { id: 'corona', depth: 0.85, motion: 'sprite', blend: 'lighter', box: CB, draw: (ctx) => eclipse(ctx, rng(5), SUN.x, SUN.y, SUN.r, { corona: '#ece4ff', part: 'corona' }) },
    // (the night's look under the day's: the day's fades off it, so he's never see-through between)
    { id: 'giantNight', depth: 0.85, motion: 'sprite', box: GB, draw: (ctx) => ctx.drawImage(giantLook(true), GB.x, GB.y) },
    { id: 'giantDay', depth: 0.85, motion: 'sprite', liveOnly: true, box: GB, draw: (ctx) => ctx.drawImage(giantLook(false), GB.x, GB.y) },
    { id: 'giantRim', depth: 0.85, motion: 'sprite', blend: 'lighter', box: GB, draw: (ctx) => ctx.drawImage(giantRim(), GB.x, GB.y) },
    { id: 'clouds', depth: 0.8, motion: 'sprite', liveOnly: true, box: WB, draw: (ctx) => shinClouds(ctx) },
    ...CROWD.flatMap((f, i) => [
      { id: `night${i}`, depth: 0.45, motion: 'sprite' as const, box: crowdBox(f), draw: (ctx: Ctx) => crowdFoot(ctx, f, true) },
      { id: `day${i}`, depth: 0.45, motion: 'sprite' as const, liveOnly: true, box: crowdBox(f), draw: (ctx: Ctx) => crowdFoot(ctx, f, false) },
    ]),
    { id: 'dizzy', stillOnly: true, depth: 0.45, motion: 'sprite', box: DIZZY, draw: (ctx) => CROWD.forEach((f, i) => dizzyOver(ctx, f, i * 1.3)) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#fff0d8', 0.03, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.38, '#0a0814', 0.5),
};

registerCardScene(ECLIPSE_CARD, (k) => {
  const night = k.sprite('night');
  const corona = k.sprite('corona');
  const giant = ['giantDay', 'giantNight', 'giantRim'].map((id) => k.sprite(id));
  const [gDay, gNight, gRim] = giant;
  const dz = k.sprite('dizzy');
  const clouds = k.sprite('clouds');
  const crowd = CROWD.map((f, i) => {
    const day = k.sprite(`day${i}`);
    const nt = k.sprite(`night${i}`);
    for (const s of [day, nt]) s.pivot = [f.x, f.y];
    return { f, day, nt, beat: 2 + (i % 3), ph: (i * 0.37) % 1 };
  });
  const fx = liveAll(twinkles({ x: BEAD.x, y: BEAD.y, rx: 20, ry: 20, every: [0.15, 0.3], col: '#ffffff' }));
  let u = 0;
  let s = at(0.5);
  /** Every sprite where the story has it at t. */
  const pose = (t: number) => {
    // reduced motion: the still (totality)
    u = k.calm ? 0.5 : (((t / LOOP) % 1) + 1) % 1;
      s = at(u);
      night.alpha = s.dark;
      corona.alpha = s.corona * (k.calm ? 1 : 0.85 + 0.15 * Math.sin(t * w(2)));
      // (it settles as it arrives, a dip and back, and sways a little on its leg while it stands over the sun)
      const settle = Math.sin(sat((u - 0.3) / 0.14) * Math.PI) * 7;
      const sway = k.calm ? 0 : Math.sin(t * w(0.7)) * 0.012 * s.down;
      for (const g of giant) {
        g.x = s.dx;
        g.y = s.dy + settle;
        g.pivot = [GIANT.x, -260];
        g.rotation = sway;
      }
      gDay.alpha = 1 - s.dark;
      gNight.alpha = 1;
      gRim.alpha = s.corona;
      // the clouds drifting over his shin, gone grey in the dark
      clouds.x = Math.sin(u * Math.PI * 2) * 18;
      clouds.alpha = 1 - s.dark * 0.8;
      dz.visible = k.calm;
      for (const c of crowd) {
        const ph = (u * c.beat + c.ph) % 1;
        const hop = Math.abs(Math.sin(ph * Math.PI)) * c.f.w * 0.22 * (1 - s.stun);
        // stunned: a dazed wobble on its contact
        const wob = k.calm ? 0 : s.stun * Math.sin(t * w(3) + c.ph * 6) * 0.06;
        for (const sp of [c.day, c.nt]) {
          sp.y = -hop;
          sp.rotation = wob;
        }
        c.day.alpha = 1 - s.dark;
        c.nt.alpha = 1;
      }
  };
  pose(0);
  return {
    loop: LOOP,
    update(dt, t) {
      fx.update(dt, k.calm);
      pose(t);
    },
    draw(ctx, t) {
      if (k.calm) return;
      // the dizzy stars circling the stunned
      if (s.stun > 0.02) {
        ctx.save();
        ctx.translate(...k.shift(0.45));
        ctx.globalAlpha = s.stun;
        CROWD.forEach((f, i) => dizzyOver(ctx, f, t * w(1.5) + i * 1.3));
        ctx.restore();
      }
      // the diamond ring: the last bead of sun blazing between two toes, its rays
      if (s.bead > 0.01) {
        ctx.save();
        ctx.translate(...k.shift(0.85));
        ctx.globalCompositeOperation = 'lighter';
        glowFast(ctx, BEAD.x, BEAD.y, 90 * s.bead, '#e8e0ff', 0.6 * s.bead);
        glowFast(ctx, BEAD.x, BEAD.y, 22, '#ffffff', s.bead);
        ctx.strokeStyle = rgba('#ffffff', 0.7 * s.bead);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = i * (Math.PI / 4) + 0.2;
          const l = (i % 2 ? 40 : 70) * s.bead;
          ctx.moveTo(BEAD.x - Math.cos(a) * l, BEAD.y - Math.sin(a) * l);
          ctx.lineTo(BEAD.x + Math.cos(a) * l, BEAD.y + Math.sin(a) * l);
        }
        ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = s.bead;
        fx.draw(ctx, t);
        ctx.restore();
      }
    },
  };
});
