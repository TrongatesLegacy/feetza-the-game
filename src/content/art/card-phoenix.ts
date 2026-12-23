// Phoenix Oven's card (Legendary: full art, layered, tilting). The concept gate's pick (run 7, "the ash hatches"): the
// camera is down in the ashes of a campfire at night in a pine forest. In the middle of the pit a heap of grey ash in
// the shape of a foot (one just fell in it) glows in its cracks; the cracks widen and it breaks open like an eggshell,
// a phoenix chick of fire pushes out, and in a few beats it grows into a full blaze, wings opening wider than the pit;
// its burst flings flaming feathers onto the four feet standing round the fire, towering over us from down here, and
// their toes catch (a foot killed bursts into flame over the feet round it). The fire dies back, the bird sinks into
// the embers and the ash settles into a new foot-shaped heap.
//
// Far to near: the starry sky over the pines, seen from below (1), the feet round the pit, lit from below by the fire
// (0.5, live), the pit's ash and stones (0.35), the heap, the phoenix, the feathers and the embers (live). Reduced
// motion: the still (the burst: the bird's wings wide over the broken heap, the feathers flying, the toes alight).
//
// One loop, 8 s: embers breathe; the heap cracks; the hatch; the bird grows; the burst; it hangs, wings beating; it
// dies back into the embers; the heap settles.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, loopRate } from '../../art/scene/cardLive';
import { billows } from '../../art/scene/fx';
import { SPLIT, glowAt, glowFast } from '../../art/scene/kit';
import { fireWing } from '../../art/scene/divine';
import { flameShape } from '../../art/scene/props';
import { skyFill, stars } from '../../art/scene/sky';
import { charOf, crumbler, rimLit } from '../../art/scene/burn';
import { crag } from '../../art/scene/world';
import { STANCES, drawFigure } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { H, W } from './cardSky';
import { cardCache } from '../../art/scene/cardCache';

const C = cardCache('phoenix');

const LOOP = 8;
/** A rate (rad/s) moved to come round a whole number of times a loop. */
const lr = (rate: number) => loopRate(LOOP, rate);
/** Eye level: we're down in the ash, so the ground beyond the pit is at our eyes. */
const EYE = 362;
/** The heap of ash in the middle of the pit (its foot on the ash) and its size. */
const HEAP = { x: 282, y: 394, w: 124 };
/** Where the phoenix hangs at its full size, and its size then. */
const BIRD = { x: 282, y: 172 };
const FIRE: [string, string, string] = ['#d8301a', '#ff8a1c', '#ffe27a'];

// ——— the timeline ———

const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const T = { crack: 1.3, hatch: 2.3, grown: 3.7, burst: 3.9, fade: 6.1, settle: 6.6, gone: 7.0 };
/** The heap's crack glow (0…1), how far it's broken (0…1: the crumbler's progress) and how much of it is back. */
const heapAt = (t: number) => ({
  glow: Math.min(1, 0.35 + 0.65 * sstep(T.crack, T.hatch, t) * (1 - sstep(T.hatch + 0.2, T.hatch + 0.8, t)) + 0.15 * Math.sin((t / LOOP) * Math.PI * 2 * 4)),
  broken: sstep(T.hatch, T.hatch + 1.0, t),
  back: sstep(T.settle, LOOP, t),
});
/** The bird: how big (0…1), how high (0 at the heap … 1 where it hangs), how wide its wings (0 folded … 1 spread), its
 *  wingbeat, and how much of it is left as it dies back. */
const birdAt = (t: number) => {
  const born = sstep(T.hatch - 0.1, T.hatch + 0.3, t);
  const grow = sstep(T.hatch + 0.1, T.grown, t);
  const die = sstep(T.fade, T.gone, t);
  return {
    vis: born * (1 - die),
    size: 0.28 + 0.72 * grow,
    rise: grow * (1 - die * 0.6),
    spread: sstep(T.hatch + 0.5, T.grown, t) * 0.55 + sstep(T.grown, T.burst + 0.1, t) * 0.45,
    beat: Math.sin((t / LOOP) * Math.PI * 2 * 7) * (0.35 + 0.65 * sstep(T.burst, T.burst + 0.5, t)) * sstep(T.hatch, T.hatch + 0.6, t) * (1 - die),
    flash: sstep(T.grown - 0.1, T.burst, t) * (1 - sstep(T.burst, T.burst + 0.8, t)),
  };
};

// ——— the feet round the fire ———

interface Stander {
  id: string;
  x: number;
  y: number;
  w: number;
  /** Where the burning feather lands on it (on its toes, image fraction across). */
  toe: number;
}
/** The four round the pit: two near, towering, two further off; their soles at our eye level. */
const FEET: Stander[] = [
  { id: 'bob', x: 128, y: EYE + 4, w: 128, toe: 0.62 },
  { id: 'tina', x: 214, y: EYE - 8, w: 70, toe: 0.4 },
  { id: 'flipflop', x: 362, y: EYE - 8, w: 72, toe: 0.55 },
  { id: 'stan', x: 446, y: EYE + 4, w: 132, toe: 0.4 },
];
const fbox = (f: Stander) => ({ x: Math.round(f.x - f.w * 0.95), y: Math.round(f.y - f.w * 1.6), w: Math.round(f.w * 1.9), h: Math.round(f.w * 1.72) });

/** A foot towering over us: the roster's own foot front-on, its leg rising into the dark, lit from below by the fire
 *  in the pit (a hot rim on the side towards it, the light up its front fading with height), the night's blue on its
 *  far side. */
const footCache = C.map<string, HTMLCanvasElement>();
function footImg(f: Stander): HTMLCanvasElement {
  const got = footCache.get(f.id);
  if (got) return got;
  const b = fbox(f);
  const [c, x] = makeCanvas(b.w, b.h);
  x.translate(-b.x, -b.y);
  drawFigure(x, f.id, STANCES.rest, f.x, f.y, f.w, { leg: f.y + 60 });
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  // (the night on it, darker up its leg; the fire's light up its front from below)
  // (the night on it: dark up its leg, the dark held down to its toes; the fire's light only low on its front)
  // (multiplied, so its own shading and colour stay under the night)
  const [m, mm] = makeCanvas(b.w, b.h);
  mm.drawImage(c, 0, 0);
  mm.globalCompositeOperation = 'source-in';
  const g = mm.createLinearGradient(0, 0, 0, b.h);
  g.addColorStop(0, '#141428');
  g.addColorStop(0.5, '#3a2c2e');
  g.addColorStop(0.85, '#7a5a5a');
  g.addColorStop(1, '#c88a6a');
  mm.fillStyle = g;
  mm.fillRect(0, 0, b.w, b.h);
  x.globalCompositeOperation = 'multiply';
  x.drawImage(m, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  const toFire = HEAP.x < f.x ? 0 : 1;
  const sg = x.createLinearGradient(b.w * toFire, 0, b.w * (1 - toFire), 0);
  sg.addColorStop(0, 'rgba(255,130,50,0.3)');
  sg.addColorStop(0.5, 'rgba(255,130,50,0)');
  sg.addColorStop(1, 'rgba(6,8,30,0.5)');
  x.fillStyle = sg;
  x.fillRect(0, 0, b.w, b.h);
  // (the fire's glow up its front from below)
  const fg = x.createRadialGradient(b.w / 2, b.h * 1.05, 0, b.w / 2, b.h * 1.05, f.w * 0.8);
  fg.addColorStop(0, 'rgba(255,150,60,0.2)');
  fg.addColorStop(1, 'rgba(255,150,60,0)');
  x.fillStyle = fg;
  x.fillRect(0, 0, b.w, b.h);
  // (its leg fading up into the night, feathered across as well as up: no edge shows)
  x.globalCompositeOperation = 'destination-out';
  const fade = b.h * 0.42;
  const [mk, mx] = makeCanvas(b.w, b.h);
  const hg = mx.createLinearGradient(b.w / 2 - f.w * 0.5, 0, b.w / 2 + f.w * 0.5, 0);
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
    { from: [HEAP.x < f.x ? -1 : 1, 0.6], col: '#ffa040', w: 5, soft: 1.4, a: 1 },
    { from: [0, 1], col: '#ff8a30', w: 3, soft: 1.4, a: 0.5 },
    { from: [HEAP.x < f.x ? 1 : -1, -0.5], col: '#6a7ab8', w: 2, soft: 1.2, a: 0.4 },
  ]) as HTMLCanvasElement;
  footCache.set(f.id, lit);
  return lit;
}

/** The heap: a foot of grey ash, its form slumped, its cracks glowing (its picture and its embers apart, to pulse). */
const heapCache = C.slot<{ ash: HTMLCanvasElement; embers: HTMLCanvasElement }>();
function heapImgs(): { ash: HTMLCanvasElement; embers: HTMLCanvasElement } {
  if (heapCache.v) return heapCache.v;
  const w = HEAP.w;
  const [c, x] = makeCanvas(w * 1.6, w * 1.3);
  drawFigure(x, 'bob', STANCES.stomp, w * 0.8, w * 1.22, w, { leg: w * 0.5 });
  // (its leg burnt away: it's only the foot)
  x.globalCompositeOperation = 'destination-out';
  const lg = x.createLinearGradient(0, 0, 0, w * 0.6);
  lg.addColorStop(0, 'rgba(0,0,0,1)');
  lg.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = lg;
  x.fillRect(0, 0, w * 1.6, w * 0.6);
  const ch = charOf(c, { cell: w * 0.12, light: [0, -1], col: '#3a3634', ember: '#ff7a20', form: 0.6, seed: 4 });
  // (ash, not char: grey, pale on top where it's settled)
  const [a, ax] = makeCanvas(c.width, c.height);
  ax.drawImage(ch.char, 0, 0);
  ax.globalCompositeOperation = 'source-atop';
  const ag = ax.createLinearGradient(0, 0, 0, c.height);
  ag.addColorStop(0, 'rgba(200,190,182,0.55)');
  ag.addColorStop(0.4, 'rgba(120,110,104,0.25)');
  ag.addColorStop(1, 'rgba(40,30,26,0.1)');
  ax.fillStyle = ag;
  ax.fillRect(0, 0, c.width, c.height);
  heapCache.v = { ash: a, embers: ch.embers as HTMLCanvasElement };
  return heapCache.v;
}
const heapBox = () => ({ x: HEAP.x - HEAP.w * 0.8, y: HEAP.y - HEAP.w * 1.22, w: HEAP.w * 1.6, h: HEAP.w * 1.3 });

// ——— the phoenix ———

const SPAN = 150;
/** A wing of flame (the right one: the left is it mirrored), painted once round its shoulder at (0, 0). */
const wingCache = C.slot<{ img: HTMLCanvasElement; ox: number; oy: number }>();
function wingImg(): { img: HTMLCanvasElement; ox: number; oy: number } {
  if (wingCache.v) return wingCache.v;
  const ox = SPAN * 0.25;
  const oy = SPAN * 1.25;
  const [c, x] = makeCanvas(SPAN * 1.95, SPAN * 1.85);
  fireWing(x, rng(7), ox, oy, SPAN, 1, 0.5, FIRE);
  // (flame along it: soft tongues licking back off its feathers' tips, and its glow, so it burns rather than sits)
  const r = rng(19);
  const [gl, gx] = makeCanvas(c.width, c.height);
  gx.filter = 'blur(6px)';
  gx.drawImage(c, 0, 0);
  x.save();
  x.globalCompositeOperation = 'destination-over';
  x.globalAlpha = 0.8;
  x.drawImage(gl, 0, 0);
  x.restore();
  for (let i = 0; i < 26; i++) {
    const u = i / 25;
    // (along the wing's trailing edge, from shoulder to tip: the wing rises at 0.5 rad)
    const a = -0.5 + u * 0.15;
    const d = SPAN * (0.2 + u * 1.35);
    const px = ox + Math.cos(a) * d + (r() - 0.5) * 10;
    const py = oy + Math.sin(a) * d + SPAN * 0.18 * (1 - u) + (r() - 0.5) * 10;
    x.save();
    x.globalAlpha = 0.7;
    x.translate(px, py);
    x.rotate(0.9 + u * 0.6);
    flameShape(x, 0, 0, 10 + (1 - u) * 6, 24 + r() * 18, FIRE, 0);
    x.restore();
  }
  wingCache.v = { img: c, ox, oy };
  return wingCache.v;
}

/** Its body, painted once round its middle at (0, 0): a bird of flame seen from below and in front, its breast a
 *  blaze of flame feathers, its head up with a hooked beak and a white-hot eye, a crest of three plumes. */
const bodyCache = C.slot<HTMLCanvasElement>();
const BODY = { w: 120, h: 190 };
function bodyImg(): HTMLCanvasElement {
  if (bodyCache.v) return bodyCache.v;
  const [c, x] = makeCanvas(BODY.w, BODY.h);
  x.translate(BODY.w / 2, BODY.h * 0.55);
  const body = new Path2D();
  body.moveTo(0, -78);
  body.bezierCurveTo(14, -78, 18, -62, 15, -48);
  body.bezierCurveTo(30, -34, 34, 0, 26, 26);
  body.bezierCurveTo(18, 52, 8, 70, 0, 80);
  body.bezierCurveTo(-8, 70, -18, 52, -26, 26);
  body.bezierCurveTo(-34, 0, -30, -34, -15, -48);
  body.bezierCurveTo(-18, -62, -14, -78, 0, -78);
  const g = x.createLinearGradient(0, 80, 0, -80);
  g.addColorStop(0, FIRE[0]);
  g.addColorStop(0.45, FIRE[1]);
  g.addColorStop(0.85, FIRE[2]);
  g.addColorStop(1, '#fff8e0');
  x.fillStyle = g;
  x.fill(body);
  x.save();
  x.clip(body);
  // the breast's flame feathers, overlapping scales of fire, long at its belly, small up its throat
  for (let row = 0; row < 5; row++)
    for (let i = -2; i <= 2; i++) {
      if (Math.abs(i) > 2 - Math.floor(row / 3)) continue;
      const fx = i * 13 + (row % 2) * 6 - 3;
      const fy = 70 - row * 22;
      x.globalAlpha = 0.55;
      flameShape(x, fx, fy, 18 - row * 1.5, 40 - row * 4, FIRE, i * 0.1);
    }
  x.globalAlpha = 1;
  const hg = x.createRadialGradient(0, -20, 2, 0, -20, 40);
  hg.addColorStop(0, rgba('#fffbe8', 0.75));
  hg.addColorStop(1, rgba('#fffbe8', 0));
  x.fillStyle = hg;
  x.fillRect(-40, -60, 80, 80);
  x.restore();
  // (no ink round it: its edge is fire, blurred into its own glow)
  x.save();
  x.globalCompositeOperation = 'destination-over';
  x.filter = 'blur(5px)';
  x.fillStyle = rgba(FIRE[1], 0.8);
  x.fill(body);
  x.restore();
  // the crest: three plumes off its head
  for (let i = -1; i <= 1; i++) {
    x.save();
    x.translate(i * 6, -74);
    x.rotate(i * 0.45);
    flameShape(x, 0, 0, 10, 34 - Math.abs(i) * 8, FIRE, 0);
    x.restore();
  }
  // the beak, hooked down, gold shading to amber at its tip, and the eyes white-hot either side of it
  const bg = x.createLinearGradient(0, -60, 0, -40);
  bg.addColorStop(0, '#fff2c0');
  bg.addColorStop(1, '#e8902a');
  x.fillStyle = bg;
  x.beginPath();
  x.moveTo(-5, -60);
  x.bezierCurveTo(-4, -52, -2, -45, 1, -41);
  x.bezierCurveTo(3, -46, 5, -53, 5, -60);
  x.quadraticCurveTo(0, -62, -5, -60);
  x.fill();
  for (const s of [-1, 1]) {
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.ellipse(s * 8, -63, 3.2, 2.2, s * 0.3, 0, Math.PI * 2);
    x.fill();
  }
  bodyCache.v = c;
  return c;
}

/** The phoenix at its moment: its glow, its tail of fire streaming down into the pit, its wings (open by `spread`,
 *  beating), its body. */
function phoenix(ctx: Ctx, b: ReturnType<typeof birdAt>, puffs: HTMLCanvasElement[], t: number, floor: boolean): void {
  if (b.vis <= 0.01) return;
  const x = BIRD.x;
  const y = HEAP.y - 60 + (BIRD.y - (HEAP.y - 60)) * b.rise;
  const s = b.size;
  ctx.save();
  ctx.globalAlpha *= b.vis;
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x, y, 170 * s, '#ff7a1a', 0.5 + b.flash * 0.4);
  // (its light on the pit, the ash and the stones under it)
  if (floor) glowFast(ctx, x, EYE + 20, 230 * s, '#ff8a3a', 0.28 + b.flash * 0.2);
  glowFast(ctx, x, y - 20 * s, 70 * s, '#ffe8a0', 0.4 + b.flash * 0.5);
  // its tail: billows of fire streaming down from it into the pit
  for (let i = 0; i < 9; i++) {
    const u = (((t * 1.25 + i / 9) % 1) + 1) % 1;
    const ty = y + 40 * s + u * (HEAP.y - y - 20 * s + 20);
    const tx = x + Math.sin(i * 2.3 + t * lr(3)) * 10 * (1 - u) * s;
    const ts = (46 - u * 20) * s;
    ctx.globalAlpha = b.vis * (1 - u) * 0.7;
    ctx.drawImage(puffs[i % puffs.length], tx - ts / 2, ty - ts / 2, ts, ts);
  }
  ctx.restore();
  // the wings, from its shoulders: folded (swept up and in) to spread wide, and beating
  const w = wingImg();
  const ang = -0.9 * (1 - b.spread) + b.beat * 0.34 - 0.05;
  const ws = s * (0.45 + 0.55 * b.spread);
  ctx.save();
  ctx.globalAlpha *= b.vis;
  for (const side of [1, -1]) {
    ctx.save();
    ctx.translate(x + side * 10 * s, y - 34 * s);
    ctx.scale(side * ws, ws * (1 - Math.abs(b.beat) * 0.08));
    ctx.rotate(ang);
    ctx.drawImage(w.img, -w.ox, -w.oy);
    ctx.restore();
  }
  const bi = bodyImg();
  ctx.drawImage(bi, x - (BODY.w * s) / 2, y - BODY.h * 0.55 * s, BODY.w * s, BODY.h * s);
  // (the burst: a white flash off it)
  if (b.flash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, y - 10, 120, '#fff4d0', 0.6 * b.flash);
  }
  ctx.restore();
}

// ——— the burst's feathers and the burning toes ———

/** Each foot's burning feather: flung off the bird at the burst, arcing down onto its toes; then its toes burn. */
const toeAt = (f: Stander): [number, number] => [f.x + (f.toe - 0.5) * f.w * 0.9, f.y - f.w * 0.12];
function feathers(ctx: Ctx, t: number): void {
  const k = sstep(T.burst, T.burst + 0.55, t);
  if (k <= 0 || k >= 1) return;
  for (const f of FEET)
    for (let j = 0; j < 3; j++) {
      const [tx0, ty] = toeAt(f);
      const tx = tx0 + (j - 1) * f.w * 0.16;
      const kk = sat(k * 1.15 - j * 0.07);
      if (kk <= 0 || kk >= 1) continue;
      const x = BIRD.x + (tx - BIRD.x) * kk;
      const y = BIRD.y + (ty - BIRD.y) * kk - Math.sin(Math.PI * kk) * (60 + j * 20);
      // (its trail of sparks behind it)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let s = 1; s <= 4; s++) {
        const ks = Math.max(0, kk - s * 0.05);
        glowFast(ctx, BIRD.x + (tx - BIRD.x) * ks, BIRD.y + (ty - BIRD.y) * ks - Math.sin(Math.PI * ks) * (60 + j * 20), 7 - s, '#ffb040', 0.5 - s * 0.1);
      }
      glowFast(ctx, x, y, 20, '#ffb040', 0.7);
      ctx.restore();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(ty - BIRD.y, tx - BIRD.x) + kk * 4 + j);
      flameShape(ctx, 0, 0, 12, 32, FIRE, 0);
      ctx.restore();
    }
}
/** Flames licking up off a foot's toes (k: how much it burns, 0…1), flickering by t. */
function toesAlight(ctx: Ctx, f: Stander, k: number, t: number): void {
  if (k <= 0) return;
  const [tx, ty] = toeAt(f);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, tx, ty - f.w * 0.15, f.w * 0.6, '#ff8a2a', 0.6 * k);
  ctx.restore();
  for (let i = 0; i < 4; i++) {
    const fl = 0.75 + 0.25 * Math.sin(t * lr(17) + i * 2.1);
    flameShape(ctx, tx + (i - 1.5) * f.w * 0.09, ty + 2, f.w * 0.09, f.w * 0.46 * k * fl, FIRE, Math.sin(t * lr(5) + i) * 0.2);
  }
}

// ——— the world ———

/** The night over the pines, seen from down in the ash: stars, the milky way, the fire's glow on the smoke. */
function sky(ctx: Ctx, r: () => number): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: EYE + 10 }, [
    [0, '#03040c'],
    [0.5, '#0a0c22'],
    [0.85, '#1e1628'],
    [1, '#3a1e1a'],
  ]);
  stars(ctx, r, { x: 0, y: 0, w: W, h: EYE * 0.8 }, 240, '#eef0ff');
  // the smoke going up off the fire, lit orange low down, lost in the dark high up
  const smoke = billows('#4a3a3a', true);
  for (let i = 0; i < 26; i++) {
    const u = i / 26;
    const y = EYE - 20 - u * 380;
    const x = HEAP.x + Math.sin(u * 5 + 1) * 30 * u + (r() - 0.5) * 20;
    const s = 50 + u * 160;
    ctx.globalAlpha = 0.1 * (1 - u * 0.7);
    ctx.drawImage(smoke[i % smoke.length], x - s / 2, y - s / 2, s, s);
  }
  ctx.globalAlpha = 1;
  glowAt(ctx, HEAP.x, EYE, 260, '#ff6a20', 0.35, 0.5);
}

/** The pines round the clearing, seen from below: each a dark spire, its trunk going up out of the ground at our eye
 *  level, leaning in towards the middle of the sky (we're looking up), its boughs drooping in tiers; the near ones'
 *  trunks and lowest boughs lit by the fire. */
const PINES: { x: number; w: number; h: number; d: number }[] = [
  { x: 210, w: 40, h: 190, d: 0.85 },
  { x: 356, w: 44, h: 210, d: 0.85 },
  { x: 150, w: 70, h: 300, d: 0.65 },
  { x: 420, w: 76, h: 320, d: 0.65 },
  { x: 40, w: 120, h: 420, d: 0.4 },
  { x: 528, w: 124, h: 440, d: 0.4 },
];
function pines(ctx: Ctx, r: () => number): void {
  for (const p of PINES) {
    const base = EYE + 6 - (1 - p.d) * 4;
    // (leaning in: its top towards the sky's middle)
    const lean = (HEAP.x - p.x) * 0.18 * (1 - p.d);
    const top: [number, number] = [p.x + lean, base - p.h];
    // (the far ones paler, in the smoke's haze)
    const col = mix(mix('#0a1210', '#1a2436', p.d * 0.7), '#2a2434', p.d > 0.7 ? 0.35 : 0);
    // the trunk
    ctx.strokeStyle = mix('#140c0a', '#1a1e2a', p.d);
    ctx.lineWidth = p.w * 0.12;
    ctx.beginPath();
    ctx.moveTo(p.x, base);
    ctx.lineTo(top[0], top[1]);
    ctx.stroke();
    // the boughs: tiers drooping from the trunk, wider low down
    const tiers = 9;
    for (let i = 0; i < tiers; i++) {
      const u = i / (tiers - 1);
      const cy = base - p.h * (0.12 + 0.88 * u);
      const cx = p.x + lean * (0.12 + 0.88 * u);
      const half = p.w * (1 - u * 0.85) * (0.9 + r() * 0.2);
      const droop = p.w * 0.22 * (1 - u * 0.5);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(cx, cy - p.h * 0.08);
      ctx.quadraticCurveTo(cx - half * 0.4, cy - droop * 0.2, cx - half, cy + droop);
      for (let k = 0; k < 5; k++) ctx.lineTo(cx - half + (k + 0.5) * half * 0.4, cy + droop * (0.7 + r() * 0.3));
      ctx.quadraticCurveTo(cx + half * 0.4, cy - droop * 0.2, cx, cy - p.h * 0.08);
      ctx.fill();
      // (the fire's light under the lowest boughs, on the side towards it)
      const lit = (1 - u) ** 2.2 * (1 - p.d * 0.5);
      if (lit > 0.05) {
        const s = HEAP.x < p.x ? -1 : 1;
        ctx.fillStyle = rgba('#ff8a3a', 0.35 * lit);
        ctx.beginPath();
        ctx.moveTo(cx, cy + droop * 0.2);
        ctx.quadraticCurveTo(cx + s * half * 0.5, cy + droop * 0.6, cx + s * half, cy + droop);
        ctx.lineTo(cx + s * half * 0.6, cy + droop * 0.95);
        ctx.closePath();
        ctx.fill();
      }
    }
    // (the trunk's side towards the fire lit, low down)
    const s = HEAP.x < p.x ? -1 : 1;
    const tg = ctx.createLinearGradient(0, base, 0, base - p.h * 0.4);
    tg.addColorStop(0, rgba('#ff9a4a', 0.6 * (1 - p.d * 0.5)));
    tg.addColorStop(1, rgba('#ff9a4a', 0));
    ctx.strokeStyle = tg;
    ctx.lineWidth = p.w * 0.04;
    ctx.beginPath();
    ctx.moveTo(p.x + s * p.w * 0.04, base);
    ctx.lineTo(p.x + s * p.w * 0.04 + lean * 0.4, base - p.h * 0.4);
    ctx.stroke();

  }
  // the forest floor beyond the pit at our eye level: a dark band, the fire's light on it near the pit
  const fg = ctx.createLinearGradient(0, EYE - 6, 0, EYE + 14);
  fg.addColorStop(0, rgba('#0c0a0c', 0));
  fg.addColorStop(0.4, '#120c0c');
  fg.addColorStop(1, '#1a100c');
  ctx.fillStyle = fg;
  ctx.fillRect(0, EYE - 6, W, 22);
}

/** The pit from inside: its ring of stones round us at eye level (their faces to the fire lit), the ash we're in
 *  running from them down to the card's foot in soft drifts, embers glowing in it here and there, calm under the text. */
function pit(ctx: Ctx, r: () => number): void {
  // the ash
  const g = ctx.createLinearGradient(0, EYE, 0, H);
  g.addColorStop(0, '#5a4c46');
  g.addColorStop(0.15, '#3e3430');
  g.addColorStop(1, '#16100e');
  ctx.fillStyle = g;
  ctx.fillRect(0, EYE + 4, W, H - EYE);
  // (its drifts: soft ridges lit by the fire on their far slopes)
  for (let i = 0; i < 40; i++) {
    const y = EYE + 10 + (r() ** 1.6) * (H - EYE - 10);
    const near = (y - EYE) / (H - EYE);
    const x = r() * W;
    const w = 40 + near * 260 + r() * 80;
    const h = 2 + near * 16;
    const dg = ctx.createRadialGradient(x, y, 0, x, y, w / 2);
    dg.addColorStop(0, rgba('#c8a890', 0.16 * (1 - near * 0.6)));
    dg.addColorStop(1, rgba('#c8a890', 0));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, h / (w / 2));
    ctx.translate(-x, -y);
    ctx.fillStyle = dg;
    ctx.fillRect(x - w / 2, y - w / 2, w, w);
    ctx.restore();
  }
  // the fire's light on the ash round the heap, falling away into the dark near us
  glowAt(ctx, HEAP.x, EYE + 40, 300, '#ff7a30', 0.3, 0.5);
  // embers in the ash, more near the fire's heart
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) {
    const y = EYE + 6 + r() ** 2 * 160;
    const x = HEAP.x + (r() - 0.5) * (120 + (y - EYE) * 3);
    glowFast(ctx, x, y, 2 + r() * 4, r() < 0.3 ? '#ffb040' : '#d84a1a', 0.3 + r() * 0.4);
  }
  ctx.restore();
  // the ring of stones at our eye level, the near ones big, their inner faces lit by the fire
  for (let i = 0; i < 14; i++) {
    const u = (i + 0.5) / 14;
    const x = u * W + (r() - 0.5) * 16;
    const near = Math.abs(u - 0.5) * 2;
    const w = 30 + near * 50 + r() * 14;
    const h = w * (0.45 + r() * 0.15);
    const y = EYE + 6 + near * 12;
    const pts: [number, number][] = [];
    for (let k = 0; k <= 10; k++) {
      const a = Math.PI + (k / 10) * Math.PI;
      pts.push([x + Math.cos(a) * w * 0.5 * (0.9 + r() * 0.2), y + Math.sin(a) * h * (0.9 + r() * 0.2)]);
    }
    pts.push([x + w * 0.5, y + h * 0.2], [x - w * 0.5, y + h * 0.2]);
    crag(ctx, r, pts, { col: '#3a3634', light: [HEAP.x - x, -0.6], lightCol: '#ffa050', facet: w * 0.25, edgeX: x + (HEAP.x < x ? -w * 0.1 : w * 0.1) });
    // (soot on its top, ash at its foot)
    ctx.fillStyle = rgba('#7a6a62', 0.5);
    ctx.beginPath();
    ctx.ellipse(x, y + h * 0.18, w * 0.6, h * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The heap at its moment: whole and glowing in its cracks, breaking open (the crumbler), or settling back. */
function heap(ctx: Ctx, h: ReturnType<typeof heapAt>, crumble: { draw(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, k: number): void } | null): void {
  const { ash, embers } = heapImgs();
  const b = heapBox();
  if (h.back <= 0 && h.broken > 0 && h.broken < 1 && crumble) crumble.draw(ctx, b, h.broken);
  else if (h.broken <= 0 || h.back > 0) {
    const a = h.back > 0 ? Math.min(1, h.back * 2) : 1;
    // (settling back: rising out of the ash from the bottom)
    const rows = ash.height * (h.back > 0 ? h.back : 1);
    ctx.save();
    ctx.globalAlpha *= a;
    if (rows < ash.height) {
      // (its broken edge: jagged, as a shell breaks)
      const cut = b.y + b.h - (b.h * rows) / ash.height;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y + b.h + 2);
      for (let i = 0; i <= 14; i++) ctx.lineTo(b.x + (b.w * i) / 14, cut + (i % 2 ? 9 : -3) + ((i * 7) % 5) * 1.5);
      ctx.lineTo(b.x + b.w, b.y + b.h + 2);
      ctx.closePath();
      ctx.clip();
    }
    ctx.drawImage(ash, 0, ash.height - rows, ash.width, rows, b.x, b.y + b.h - (b.h * rows) / ash.height, b.w, (b.h * rows) / ash.height);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= h.glow;
    ctx.drawImage(embers, 0, ash.height - rows, ash.width, rows, b.x, b.y + b.h - (b.h * rows) / ash.height, b.w, (b.h * rows) / ash.height);
    ctx.restore();
  }
  // its glow on the ash round it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, HEAP.x, HEAP.y - 10, 90, '#ff6a20', 0.25 + h.glow * 0.25);
  ctx.restore();
}

/** A foot round the fire, flinching when its toes catch (k: 0…1), its shadow thrown up behind it by the fire. */
function stander(ctx: Ctx, f: Stander, img: HTMLCanvasElement, burn: number, jolt: number, t: number): void {
  const b = fbox(f);
  const lift = jolt * f.w * 0.12;
  const sq = 1 + jolt * 0.06;
  ctx.drawImage(img, f.x - (b.w / sq) / 2, b.y - lift + b.h * (1 - sq), b.w / sq, b.h * sq);
  toesAlight(ctx, { ...f, y: f.y - lift }, burn, t);
}

// ——— the still ———

function stillMoment(ctx: Ctx): void {
  const t = T.burst + 0.45;
  const puffs = billows('#ff9a3a');
  FEET.forEach((f) => stander(ctx, f, footImg(f), 0.7, 0.6, t));
  phoenix(ctx, { ...birdAt(t), flash: 0.25, beat: 0 }, puffs, t, false);
  // the feathers caught in the air on their way
  for (const f of FEET) {
    const [tx, ty] = toeAt(f);
    const k = 0.7;
    const x = BIRD.x + (tx - BIRD.x) * k;
    const y = BIRD.y + (ty - BIRD.y) * k - Math.sin(Math.PI * k) * 60;
    flameShape(ctx, x, y, 10, 26, FIRE, 0);
  }
}

// ——— the fire's life between the beats (live only) ———

/** How bright the pit burns now (0…1): the embers' own breathing, a flicker on top (whole turns a loop). */
const flick = (t: number) => 0.5 + 0.28 * Math.sin(t * lr(7.3)) + 0.16 * Math.sin(t * lr(13.4) + 1.3) + 0.06 * Math.sin(t * lr(23) + 2.2);

/** The smoke off the heap: puffs rising out of the pit all loop, swelling and leaning as they climb, lit orange low
 *  down by the embers under them and lost in the dark high up (each a lane coming round once a loop: no join). */
function smoke(ctx: Ctx, t: number, puffs: HTMLCanvasElement[]): void {
  const N = 12;
  for (let i = 0; i < N; i++) {
    const u = ((t / LOOP + i / N) % 1 + 1) % 1;
    const y = HEAP.y - 120 - u * 290;
    const x = HEAP.x + Math.sin(u * 4.6 + i * 1.7) * 14 * (0.3 + u) + u * u * 34;
    const s = 60 + u * 150;
    const a = Math.sin(Math.PI * Math.min(1, u * 1.6)) * (1 - u) ** 0.6;
    const img = puffs[i % puffs.length];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(u * 1.4 + i);
    ctx.globalAlpha = 0.34 * a;
    ctx.drawImage(img, -s / 2, -s / 2, s, s);
    // (lit from below by the pit, less as it climbs)
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.45 * a * (1 - u) ** 1.6 * (0.6 + 0.6 * flick(t));
    ctx.drawImage(img, -s / 2, -s / 2, s, s);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** Sparks spat up off the embers all loop: each climbing its own lane, wavering, burning out as it goes. */
function sparksUp(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const r = rng(91);
  for (let i = 0; i < 26; i++) {
    const turns = 1 + Math.floor(r() * 3);
    const ph = r();
    const x0 = HEAP.x + (r() - 0.5) * 90;
    const hgt = 120 + r() * 200;
    const lean = (r() - 0.5) * 50;
    const wob = 4 + r() * 8;
    const u = (((t / LOOP) * turns + ph) % 1 + 1) % 1;
    const x = x0 + lean * u + Math.sin(u * 9 + i) * wob * u;
    const y = HEAP.y - 30 - u * hgt;
    const a = Math.min(1, u * 8) * (1 - u) ** 1.3;
    glowFast(ctx, x, y, 6, '#ff8a2a', 0.45 * a);
    ctx.fillStyle = rgba(u < 0.4 ? '#fff0b0' : '#ffb050', a);
    ctx.fillRect(x - 0.9, y - 1.6, 1.8, 3.2);
  }
  ctx.restore();
}

/** The fire's light flickering on the pit and the feet round it, warmest low down. */
function firelight(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const f = flick(t);
  glowFast(ctx, HEAP.x, HEAP.y - 20, 300, '#ff6a1c', 0.07 + 0.11 * f);
  glowFast(ctx, HEAP.x, HEAP.y - 10, 130, '#ffa040', 0.04 + 0.08 * f);
  ctx.restore();
}

// ——— the card ———

export const PHOENIX_CARD: CardSceneSpec = {
  id: 'phoenix',
  frame: 'full',
  motion: 'tilt',
  focus: { x: BIRD.x, y: 186, r: 106 },
  budget: 5.75 * 1048576,
  textures: ['stone'],
  layers: [
    { id: 'sky', depth: 1, box: { x: 0, y: 0, w: W, h: EYE + 20 }, draw: (ctx, r) => sky(ctx, r) },
    { id: 'pines', depth: 0.8, box: { x: 0, y: 0, w: W, h: EYE + 20 }, draw: (ctx, r) => pines(ctx, r) },
    {
      // the still's moment (reduced motion; live, the top drawing plays it)
      id: 'moment', stillOnly: true,
      depth: 0.5,
      motion: 'sprite',
      box: { x: 0, y: 0, w: W, h: EYE + 40 },
      draw: (ctx) => stillMoment(ctx),
    },
    {
      id: 'pit',
      depth: 0.35,
      box: { x: 0, y: EYE - 30, w: W, h: H - EYE + 30 },
      draw: (ctx, r) => {
        pit(ctx, r);
      },
    },
    { id: 'heapStill', stillOnly: true, depth: 0.3, motion: 'sprite', box: { x: 130, y: EYE - 140, w: 304, h: 250 }, draw: (ctx) => heap(ctx, { glow: 0.9, broken: 1, back: 0.62 }, null) },
    ...FEET.map((f) => ({ id: `f-${f.id}`, depth: 0.5, motion: 'sprite' as const, liveOnly: true, box: { x: 0, y: 0, w: fbox(f).w, h: fbox(f).h }, draw: (ctx: Ctx) => ctx.drawImage(footImg(f), 0, 0) })),
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ff9a4a', 0.04, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.5, '#060204', 0.45),
};

/** A canvas of a sprite's image. */
function canvasOf(img: CanvasImageSource, w0: number, h0: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(w0, h0);
  x.drawImage(img, 0, 0, w0, h0);
  return c;
}

registerCardScene(PHOENIX_CARD, (k) => {
  const moment = k.sprite('moment');
  const heapStill = k.sprite('heapStill');
  moment.visible = k.calm;
  heapStill.visible = k.calm;
  const fImg = FEET.map((f) => canvasOf(k.image(`f-${f.id}`).img, fbox(f).w, fbox(f).h));
  const puffs = billows('#ff9a3a');
  const crumble = crumbler(heapImgs().ash, { cell: 6, wind: [0, -60], from: [0, -1], ember: '#ff8a2a', embers: 0.3, seed: 3 });
  const embers = embersLive({ x: HEAP.x, y: HEAP.y - 10, w: 80, h: 300, n: 22, wind: 6 });
  const smokeImgs = billows('#4a3a3a', true);
  let t = 0;
  return {
    loop: LOOP,
    update(dt, time) {
      moment.visible = k.calm;
      heapStill.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
      embers.update(dt, k.calm);
    },
    draw(ctx) {
      if (k.calm) return;
      // the feet round the fire, their toes catching after the burst
      const burn = sstep(T.burst + 0.45, T.burst + 0.75, t) * (1 - sstep(T.fade + 0.2, T.gone + 0.4, t));
      const jolt = sstep(T.burst + 0.45, T.burst + 0.6, t) * (1 - sstep(T.burst + 0.8, T.burst + 1.6, t));
      ctx.save();
      ctx.translate(...k.shift(0.5));
      FEET.forEach((f, i) => stander(ctx, f, fImg[i], burn, jolt, t));
      ctx.restore();
      ctx.save();
      ctx.translate(...k.shift(0.3));
      smoke(ctx, t, smokeImgs);
      heap(ctx, heapAt(t), crumble);
      phoenix(ctx, birdAt(t), puffs, t, true);
      feathers(ctx, t);
      embers.draw(ctx, t);
      sparksUp(ctx, t);
      firelight(ctx, t);
      ctx.restore();
    },
  };
});
